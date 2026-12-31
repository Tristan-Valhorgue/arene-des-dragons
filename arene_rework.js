/* Arène des Dragons — Refonte complète de l'Arène 5v5 (window.AreneRework).
   - 5v5 uniquement partout (fini le 3v3)
   - Deux modes clairs : "Partie Classée" et "Partie Privée"
   - Adversaires de toutes forces (du débutant au Grand Maître), jouées par l'ordinateur : l'écran le dit
   - Rangs (Bronze → Légende) avec récompenses quotidiennes par Rang réclamables tous les jours
   - Intégré avec TeamUI (barre 5 emplacements + éditeur plein écran) et Arene3D */
(function () {
  'use strict';

  let EV = null;
  const _ = c => { try { return EV ? EV(c) : null; } catch (e) { return null; } };
  let cssDone = false;

  const DAILY_BATTLES = window.Limites ? Limites.max('defi') : 5;
  const arImg = (k, cls = 'sm') => `<img class="rpg-ic ${cls}" src="${k.startsWith('shop:') ? `img/${/^(chest_bois|chest_argent|chest_or|chest_legende|chest_magique|forge_caisse|forge_maitre|forge_recyclage|frag_0|gems_320|rel_tome|gold_500)$/.test(k.slice(5))?'icons/sh_'+k.slice(5)+'.webp?v=296':'shop/'+k.slice(5)+'.webp'}` : `img/icons/${k}.webp?v=296`}" alt="" loading="lazy" draggable="false">`;
  const rkImg = (r, cls = 'sm') => arImg(`rank_${r.id}`, cls);

  const RANKS = [
    { id: 'bronze',   n: 'Bronze',       ico: 'Bronze',       col: '#cd7f32', min: 0,    lv: 14, rew: { gold: 500,  gems: 4,  pearl: 8,  medal: 4, chest: '' } },
    { id: 'argent',   n: 'Argent',       ico: 'Argent',       col: '#cbd5e1', min: 1100, lv: 24, rew: { gold: 800,  gems: 6,  pearl: 12, medal: 6, chest: '' } },
    { id: 'or',       n: 'Or',           ico: 'Or',           col: '#fbbf24', min: 1300, lv: 36, rew: { gold: 1200, gems: 9,  pearl: 18, medal: 8, chest: 'bois' } },
    { id: 'platine',  n: 'Platine',      ico: 'Platine',      col: '#38bdf8', min: 1550, lv: 48, rew: { gold: 1800, gems: 12, pearl: 25, medal: 10, chest: 'bois' } },
    { id: 'diamant',  n: 'Diamant',      ico: 'Diamant',      col: '#818cf8', min: 1850, lv: 60, rew: { gold: 2500, gems: 16, pearl: 34, medal: 12, chest: 'argent' } },
    { id: 'maitre',   n: 'Maître',       ico: 'Maître',       col: '#c084fc', min: 2200, lv: 72, rew: { gold: 3400, gems: 22, pearl: 45, medal: 14,  chest: 'argent' } },
    { id: 'grand',    n: 'Grand Maître', ico: 'Grand Maître', col: '#f97316', min: 2600, lv: 82, rew: { gold: 4400, gems: 28, pearl: 55, medal: 16,  chest: 'or' } },
    { id: 'legende',  n: 'Légende',      ico: 'Légende',      col: '#fde047', min: 3100, lv: 90, rew: { gold: 5500, gems: 35, pearl: 68, medal: 20,  chest: 'or' } }
  ];

  // 36 adversaires joués par l'ordinateur : [nom, score]. Un seul score par nom, le même dans la liste des adversaires et au classement
  const ROSTER = [
    ['Aurelia', 3340], ['DracoV', 3180], ['NéoFire', 3040], ['Viktor', 2920], ['Lyra', 2810], ['Soraia', 2710],
    ['Kaelen', 2540], ['Dorian', 2460], ['Kira_Sol', 2380], ['ZéphyrX', 2240], ['Théo_Drk', 2160], ['Orphée', 2080],
    ['Nora_V', 2010], ['Marek', 1940], ['Alya', 1880], ['Elina', 1820], ['Bastien', 1755], ['Ronan', 1690],
    ['Yuna', 1635], ['Chloé97', 1580], ['Méline', 1520], ['Vexis', 1460], ['Sasha', 1405], ['Maëlys', 1350],
    ['Valen', 1295], ['Tarik', 1240], ['Noémie', 1195], ['Soren', 1150], ['Jules_K', 1105], ['Inès_L', 1060],
    ['Léna_G', 1020], ['Lucas_F', 980], ['Matteo', 945], ['Camille', 910], ['Clara_S', 875], ['Enzo_88', 840]
  ];

  const st = {
    mode: 'classee',     // 'classee' | 'privee'
    sub: 'defis',        // 'defis' | 'classement' | 'recompenses'
    opps: null,
    board: null,
    privCode: '',
    lien: '',            // dernier code de lien d'invitation déjà repris
    msg: ''
  };

  const CSS = `
.ar-wrap{max-width:980px;margin:0 auto;padding:12px 14px 36px;color:#f5f0ff;font-family:Inter,system-ui,sans-serif}
.ar-wrap *{box-sizing:border-box}
.ar-modes{display:flex;gap:10px;margin:10px 0 14px;flex-wrap:wrap}
.ar-mode{flex:1 1 200px;padding:12px 18px;border-radius:14px;border:1.5px solid rgba(255,255,255,.18);
  background:rgba(16,10,34,.82);color:#dfd6f8;font:800 15px Inter,sans-serif;cursor:pointer;text-align:center;
  transition:transform .14s,border-color .14s,background .14s}
.ar-modes .ar-mode{flex:1 1 0;min-width:0;padding:11px 6px}
.ar-modes [data-cl="mode:classee"]{border-color:#82bdea9c;background:linear-gradient(145deg,#193956,#1a1835);color:#cdf0ff}
@media(max-width:680px){.ar-modes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}.ar-modes .ar-mode{font-size:13px;padding:8px 4px}.ar-modes .ar-mode small{font-size:10px}}
.ar-mode:hover{border-color:rgba(255,209,102,.6);transform:translateY(-1px)}
.ar-mode.on{background:linear-gradient(155deg,rgba(255,209,102,.22),rgba(124,58,237,.22));border-color:#ffd166;color:#ffd166;
  box-shadow:0 6px 24px rgba(255,209,102,.22)}
.ar-mode small{display:block;font-size:11.5px;font-weight:600;color:#cfc5eb;margin-top:2px}

.ar-hero{display:grid;grid-template-columns:1.25fr 1fr;gap:12px;margin-bottom:14px}
@media(max-width:740px){.ar-hero{grid-template-columns:1fr}}
.ar-card{padding:15px 17px;border-radius:16px;background:linear-gradient(155deg,rgba(22,14,48,.90),rgba(12,8,26,.94));
  border:1.5px solid rgba(255,209,102,.32);box-shadow:0 10px 30px rgba(0,0,0,.45)}
.ar-rk{display:flex;align-items:center;gap:14px}
.ar-rk-ico{width:64px;height:64px;border-radius:16px;display:grid;place-items:center;overflow:hidden;flex:none;
  background:radial-gradient(circle,color-mix(in srgb,var(--rc,#fbbf24) 32%,#120a24),#0b0618);
  border:2px solid var(--rc,#fbbf24);box-shadow:0 0 20px color-mix(in srgb,var(--rc,#fbbf24) 40%,transparent)}
.ar-rk-ico img{width:100%;height:100%;object-fit:cover;display:block;border-radius:0;box-shadow:none}
.ar-daily-rew span{display:inline-flex;align-items:center;gap:5px}
.ar-rk-info h3{margin:0;font:400 24px/1.05 Anton,Impact,sans-serif;color:var(--rc,#fbbf24);letter-spacing:.4px}
.ar-rk-info p{margin:4px 0 0;font-size:12.5px;color:#d6cef0}
.ar-prog{height:8px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden;margin-top:8px}
.ar-prog i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--rc,#fbbf24),#fff3c4)}

.ar-daily{display:flex;flex-direction:column;justify-content:space-between;gap:10px}
.ar-daily-h{display:flex;align-items:center;justify-content:space-between;gap:8px}
.ar-daily-h b{font-size:14px;color:#ffd166}
.ar-daily-rew{display:flex;flex-wrap:wrap;gap:6px;font-size:12px;font-weight:700}
.ar-daily-rew span{padding:4px 9px;border-radius:99px;background:rgba(255,255,255,.08);color:#fff}
.ar-claim{width:100%;padding:10px 14px;border:none;border-radius:11px;font:800 13.5px Inter,sans-serif;cursor:pointer;
  background:linear-gradient(180deg,#ffe596,#f5b224);color:#1a1033;box-shadow:0 5px 18px rgba(245,178,36,.4)}
.ar-claim:disabled{background:rgba(255,255,255,.1);color:#9ca3af;box-shadow:none;cursor:default}

.ar-tabs{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:12px 0 10px}
.ar-tab-g{display:flex;gap:6px;flex-wrap:wrap}
.ar-tab{padding:7px 14px;border-radius:99px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);
  color:#dfd6f8;font:700 12.5px Inter,sans-serif;cursor:pointer}
.ar-tab.on{background:rgba(255,209,102,.2);border-color:#ffd166;color:#ffd166}

.ar-note{margin:0 0 10px;font-size:13px;line-height:1.4;color:#d9d0f2}
.ar-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:11px}
.ar-opp{display:flex;flex-direction:column;gap:9px;padding:13px 14px;border-radius:15px;
  background:linear-gradient(155deg,rgba(24,16,50,.88),rgba(13,9,28,.92));
  border:1.5px solid rgba(255,255,255,.13);transition:border-color .14s,transform .14s}
.ar-opp:hover{border-color:rgba(255,209,102,.55);transform:translateY(-2px)}
.ar-opp-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
.ar-opp-name{display:flex;align-items:center;gap:7px;min-width:0}
.ar-opp-name b{font-size:15px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ar-rk-tag{padding:2px 8px;border-radius:99px;font-size:10.5px;font-weight:800;border:1px solid var(--rc,#fbbf24);
  color:var(--rc,#fbbf24);background:rgba(10,6,24,.7);white-space:nowrap}
.ar-opp-meta{display:flex;align-items:center;justify-content:space-between;font-size:12px;color:#cfc5eb}
.ar-opp-meta .pow{font-weight:800;color:#ffd166}
.ar-opp-team{display:grid;grid-template-columns:repeat(5,1fr);gap:5px}
.ar-opp-d{display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 2px;border-radius:9px;background:rgba(255,255,255,.05)}
.ar-opp-d .por{width:38px;height:38px;border-radius:8px;margin:0}
.ar-opp-d small{font-size:9.5px;color:#c9bfe4;font-weight:700}
.ar-opp-ft{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:2px}
.ar-pts{font-size:11.5px;font-weight:800;color:#7cf2a3}
.ar-pts em{font-style:normal;color:#ff8a8a;margin-left:6px}
.ar-go{padding:8px 16px;border:none;border-radius:10px;font:800 12.5px Inter,sans-serif;cursor:pointer;
  background:linear-gradient(180deg,#ffe596,#f5b224);color:#1a1033}
.ar-go:enabled:hover{filter:brightness(1.07)}
.ar-go:disabled{background:#332c42;color:#ddd5ec;cursor:default;box-shadow:none}
.ar-opp-ft{flex-wrap:wrap}

.ar-lb{list-style:none;margin:0;padding:0;display:grid;gap:7px}
.ar-lb li{display:grid;grid-template-columns:42px 1fr auto auto;align-items:center;gap:10px;padding:9px 13px;border-radius:12px;
  background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09)}
.ar-lb li.me{background:linear-gradient(90deg,rgba(255,209,102,.18),rgba(124,58,237,.16));border-color:#ffd166}
.ar-lb .num{font:900 15px Inter,sans-serif;color:#ffd166;text-align:center}
.ar-lb .who b{font-size:14px;color:#fff;margin-right:8px}
.ar-lb .who small{font-size:11.5px;color:#b8aed6}
.ar-lb .pts{font:800 14px Inter,sans-serif;color:#ffd166}
.ar-rk-info .ar-next{color:#fff1cd;font-weight:700}.ar-lb .who{min-width:0;overflow-wrap:anywhere}
@media(max-width:520px){.ar-lb li{grid-template-columns:30px minmax(0,1fr) auto;gap:4px 8px;padding:8px}.ar-lb .ar-rk-tag{grid-column:2/-1;justify-self:start}.ar-lb .pts{grid-column:3;grid-row:1}.ar-lb .who b{margin:0}}

.ar-rew-tbl{display:grid;gap:8px}
.ar-rew-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 14px;border-radius:12px;
  background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1)}
.ar-rew-row.cur{border-color:#ffd166;background:rgba(255,209,102,.12)}

.ar-priv{display:grid;gap:14px}
.ar-priv-box{padding:18px 20px;border-radius:16px;background:linear-gradient(155deg,rgba(24,14,52,.90),rgba(12,8,28,.94));
  border:1.5px solid rgba(192,132,252,.45)}
.ar-priv-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px}
.ar-inp{padding:10px 14px;border-radius:10px;border:1.5px solid rgba(255,255,255,.22);background:rgba(8,5,20,.85);
  color:#fff;font:800 15px ui-monospace,Consolas,monospace;letter-spacing:.18em;text-transform:uppercase;width:155px;text-align:center}
.ar-msg{padding:9px 13px;border-radius:11px;background:rgba(124,242,163,.14);border:1px solid rgba(124,242,163,.45);
  color:#c2ffd6;font-size:13px;font-weight:700;margin-bottom:10px}
.ar-msg.mal{background:rgba(255,107,107,.13);border-color:rgba(255,107,107,.5);color:#ffd0d0}
`;

  function injectCSS() {
    if (cssDone) return;
    cssDone = true;
    const s = document.createElement('style');
    s.id = 'arene-rework-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function todayKey() {
    const d = new Date();
    const p2 = n => (n < 10 ? '0' : '') + n;
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  }

  function ensureAR() {
    const SV = _('SV');
    if (!SV) return { pts: 1000, w: 0, l: 0, streak: 0, daily: '' };
    if (!SV.ar || typeof SV.ar !== 'object') {
      SV.ar = { pts: 1000, w: 0, l: 0, streak: 0, daily: '' };
    }
    return SV.ar;
  }

  function rankOf(pts) {
    let cur = RANKS[0];
    for (const r of RANKS) if (pts >= r.min) cur = r;
    return cur;
  }
  function nextRankOf(pts) {
    for (const r of RANKS) if (r.min > pts) return r;
    return null;
  }

  function myTeam5() {
    const SV = _('SV'), byId = _('byId'), pOwn = _('pOwn');
    if (!SV || !byId) return [];
    let t = (SV.pvp5 || SV.team || []).filter(id => SV.owned[id] && byId(id)).slice(0, 5);
    if (t.length < 5) {
      const extra = Object.keys(SV.owned).filter(id => byId(id) && !t.includes(id)).sort((a, b) => pOwn(b) - pOwn(a));
      while (t.length < 5 && extra.length) t.push(extra.shift());
    }
    return t;
  }

  function applyTeam5(chosen) {
    const SV = _('SV'), byId = _('byId');
    const clean = (chosen || []).filter(id => SV.owned[id] && byId(id)).slice(0, 5);
    if (!clean.length) return;
    SV.pvp5 = clean;
    SV.pvpf = 5;
    _('save')();
    _('render')();
  }

  function openTeamEditor() {
    if (window.TeamUI) {
      TeamUI.ouvrir({
        title: 'Mon équipe d’Arène (5 contre 5)',
        list: myTeam5(),
        max: 5,
        onApply: applyTeam5
      });
    }
  }

  function playablePool() {
    const R = _('R') || [];
    return R.filter(c => !c.npc && !c.x);
  }

  /* Génère une équipe 5v5 réaliste à un niveau cible */
  function buildSquadAtLevel(targetLvl, stars, gearPct, seed, forceMax) {
    const rawPool = playablePool();
    const pool = forceMax ? rawPool.filter(c => c.rar === 'L' || c.rar === 'E') : rawPool;
    if (!pool.length) return [];
    let s = (seed >>> 0) || 12345;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const chosen = [];
    const copy = pool.slice();
    // Favorise des dragons variés et cohérents avec le niveau (légendaires surtout à haut niveau / Max)
    copy.sort((a, b) => {
      const ra = a.rar === 'L' ? (targetLvl >= 35 ? 0 : 2) : (forceMax ? 1 : 0);
      const rb = b.rar === 'L' ? (targetLvl >= 35 ? 0 : 2) : (forceMax ? 1 : 0);
      return (ra - rb) || (rnd() - 0.5);
    });
    for (let i = 0; i < copy.length && chosen.length < 5; i++) chosen.push(copy[i]);
    return chosen.map((c, i) => {
      const lv = forceMax ? 90 : Math.max(5, Math.min(90, Math.round(targetLvl + (rnd() - 0.5) * 6)));
      const stCount = forceMax ? 5 : Math.max(0, Math.min(5, Math.round(stars + (rnd() - 0.4) * 1.5)));
      const g = gearPct > 0 ? {
        atk: Math.round(gearPct * (forceMax ? (0.95 + rnd() * 0.2) : (0.8 + rnd() * 0.4))),
        hp: Math.round(gearPct * (forceMax ? (0.95 + rnd() * 0.2) : (0.8 + rnd() * 0.4))),
        spd: Math.round(gearPct * 0.35),
        def: Math.round(gearPct * 0.45)
      } : 0;
      const ml = forceMax ? 7 : Math.max(1, Math.min(7, 1 + Math.floor(lv / 13)));
      return { id: c.id, l: lv, s: stCount, g, m: [ml, ml, ml, ml], k: 500 + i };
    });
  }

  function squadPower(specs) {
    const byId = _('byId'), power = _('power');
    if (!byId || !power) return 0;
    return specs.reduce((acc, sp) => {
      const c = byId(sp.id);
      if (!c) return acc;
      let p = power(c, sp.l, sp.s || 0);
      if (sp.g) p = Math.round(p * (1 + ((sp.g.atk || 0) + (sp.g.hp || 0)) / 240));
      return acc + p;
    }, 0);
  }

  function battlesLeft() {
    const ar = ensureAR(), td = todayKey();
    if (!ar.bDay || td > ar.bDay) { ar.bDay = td; ar.bUsed = 0; }
    return Math.max(0, DAILY_BATTLES - (ar.bUsed | 0));
  }
  function playedToday() {
    const ar = ensureAR(), td = todayKey();
    return ar.bDay === td && (ar.bUsed | 0) >= 1;
  }
  function dailyReady() {
    const ar = ensureAR();
    return (!ar.daily || todayKey() > ar.daily) && playedToday();
  }

  /* Génère 6 adversaires de TOUTES FORCES ancrés sur le rang réel (empêche le farm de bots bas niveau en haut rang) */
  function genOpponents() {
    const SV = _('SV'), ar = ensureAR(), team = myTeam5();
    const myAvgLv = team.length
      ? Math.round(team.reduce((a, id) => a + (SV.owned[id] ? SV.owned[id].l : 10), 0) / team.length)
      : 15;
    const myPts = ar.pts | 0;
    const myRk = rankOf(myPts);
    const baseLv = Math.max(myRk.lv || 14, Math.round((myAvgLv + (myRk.lv || 14)) / 2));

    const profiles = [
      { tag: 'Accessible',   lv: Math.max(8, Math.round(baseLv * 0.80)),     st: 1, gear: 10,  ptsOff: -120, win: 12, lose: -28 },
      { tag: 'Modéré',       lv: Math.max(10, Math.round(baseLv * 0.90)),    st: 2, gear: 16,  ptsOff: -45,  win: 16, lose: -24 },
      { tag: 'Équilibré',    lv: Math.min(90, baseLv),                       st: 3, gear: 24,  ptsOff: 15,   win: 22, lose: -22 },
      { tag: 'Sérieux',      lv: Math.min(90, Math.round(baseLv * 1.08) + 2),st: 4, gear: 36,  ptsOff: 95,   win: 26, lose: -20 },
      { tag: 'Coriace',      lv: Math.min(90, Math.round(baseLv * 1.18) + 4),st: 5, gear: 52,  ptsOff: 190,  win: 30, lose: -18 },
      { tag: 'Élite',        lv: Math.min(90, Math.max(baseLv + 10, 74)),    st: 5, gear: 68,  ptsOff: 280,  win: 34, lose: -16 },
      { tag: 'Champion MAX', lv: 90,                                         st: 5, gear: 88,  ptsOff: 360,  win: 36, lose: -15, max: 1 },
      { tag: 'Légende MAX',  lv: 90,                                         st: 5, gear: 110, ptsOff: 460,  win: 40, lose: -14, max: 1 }
    ];

    const libres = ROSTER.slice(), choisis = [];
    for (const pr of profiles.slice().reverse()) {   // les « MAX » d'abord : ils demandent un score d'au moins 2800
      const vise = myPts + pr.ptsOff, ok = pr.max ? libres.filter(n => n[1] >= 2800) : libres;
      const n = ok.slice().sort((a, b) => Math.abs(a[1] - vise) - Math.abs(b[1] - vise))[Math.floor(Math.random() * 3)];
      libres.splice(libres.indexOf(n), 1); choisis.push(n);
    }
    choisis.sort((a, b) => a[1] - b[1]);

    st.opps = profiles.map((pr, i) => {
      const pts = choisis[i][1];
      const rk = rankOf(pts);
      const specs = buildSquadAtLevel(pr.lv, pr.st, pr.gear, (Date.now() + i * 7919) | 0, !!pr.max);
      return {
        name: choisis[i][0],
        pts,
        rank: rk,
        tag: pr.tag,
        specs,
        pow: squadPower(specs),
        winPts: pr.win,
        losePts: pr.lose
      };
    });
  }

  /* Classement d'entraînement : les scores fixes de ROSTER et le joueur, placé d'après ses vrais points */
  function getLeaderboard() {
    const SV = _('SV'), ar = ensureAR(), myName = (SV.name || 'Toi').slice(0, 16);
    const rows = ROSTER.map(([name, pts]) => ({ name, pts, me: false, rank: rankOf(pts) }));
    rows.push({ name: myName, pts: ar.pts | 0, me: true, rank: rankOf(ar.pts | 0) });
    rows.sort((a, b) => b.pts - a.pts);
    return rows;
  }

  function claimDailyRankReward() {
    const SV = _('SV'), ar = ensureAR(), today = todayKey();
    if (ar.daily && today <= ar.daily) return;
    if (!playedToday()) { st.mal = st.msg = 'Joue au moins 1 défi solo aujourd’hui pour débloquer ta récompense quotidienne !'; _('render')(); return; }
    const rk = rankOf(ar.pts | 0);
    const rw = rk.rew;
    ar.daily = today;
    SV.gold += rw.gold;
    SV.gems += rw.gems;
    SV.pearl += rw.pearl;
    SV.medal += rw.medal;
    if (rw.chest && SV.chests) SV.chests[rw.chest] = (SV.chests[rw.chest] | 0) + 1;
    _('save')();
    try { if (!(window.SonMoment && SonMoment.joue('recompense'))) _('sfx')('lvl'); } catch (e) { }
    const chestTxt = rw.chest ? ` + 1 Coffre ${rw.chest}` : '';
    st.msg = `Récompense quotidienne (${rk.n}) reçue : +${rw.gold} or, +${rw.gems} gemmes, +${rw.pearl} perles, +${rw.medal} médailles${chestTxt} !`;
    _('render')();
  }

  function startRankedFight(oppIdx) {
    const opp = st.opps && st.opps[oppIdx];
    const teamIds = myTeam5();
    if (!opp || !teamIds.length) return;
    if (battlesLeft() <= 0) {
      st.mal = st.msg = `Tu as utilisé tes ${DAILY_BATTLES} défis solo aujourd’hui ! Reviens demain.`;
      return _('render')();
    }
    const ar = ensureAR();
    ar.bUsed = (ar.bUsed | 0) + 1;
    st.msg = '';
    _('save')();
    const SV = _('SV'), gearB = _('gearB'), envs = Object.keys(_('ENVS') || { plaine: 1 });
    const mySpecs = teamIds.map((id, i) => ({
      id, l: SV.owned[id].l, s: SV.owned[id].s || 0, g: gearB(id), k: i
    }));
    const env = window.Colisee ? 'colisee' : (envs[Math.floor(Math.random() * envs.length)] || 'cieux');
    const myName = (SV.name || 'Toi').slice(0, 16);
    _('beginBattle')('solo', [mySpecs, opp.specs], env, [myName, opp.name], {
      kind: 'arena5',
      arenaOpp: opp
    });
    const G = _('G');
    G.log = [`<b>Défis solo 5 contre 5</b> — ${myName} vs ${opp.name} (${opp.rank.n} · ${opp.pts} pts)`];
    _('render')();
  }

  /* points en plus à partir de la 3e victoire d'affilée (s : série, victoire comprise) */
  const bonusSerie = s => s >= 3 ? Math.min(6, (s - 2) * 2) : 0;

  function fin(win) {
    const G = _('G'), SV = _('SV'), ar = ensureAR();
    if (!G || G.kind !== 'arena5' || G.arRew) return;
    const opp = G.arenaOpp || { winPts: 25, losePts: -15, name: 'Adversaire' };
    const oldRk = rankOf(ar.pts | 0);
    let delta = win ? opp.winPts : opp.losePts;
    if (win) {
      ar.w = (ar.w | 0) + 1;
      ar.streak = (ar.streak | 0) + 1;
      delta += bonusSerie(ar.streak);
      const gold = 220 + oldRk.min * 0.12 | 0;
      const medal = 2 + Math.floor(oldRk.min / 500);
      SV.gold += gold;
      SV.medal += medal;
      G.arRew = { win: true, delta, gold, medal, streak: ar.streak };
    } else {
      ar.l = (ar.l | 0) + 1;
      ar.streak = 0;
      const medal = 0;
      G.arRew = { win: false, delta, gold: 0, medal, streak: 0 };
    }
    ar.pts = Math.max(0, (ar.pts | 0) + delta);
    const newRk = rankOf(ar.pts);
    G.arRew.oldRk = oldRk;
    G.arRew.newRk = newRk;
    G.arRew.promoted = newRk.min > oldRk.min;
    st.opps = null; // Nouveaux adversaires au retour
    _('save')();
    try { _('qct')('pvp'); } catch (e) { }
  }

  /* combat classé quitté avant la fin (appelé par leave() d'index.html) : une défaite sans médaille */
  function quitte() {
    const G = _('G'), ar = ensureAR();
    if (!G || G.kind !== 'arena5' || G.over || G.arRew) return;
    const opp = G.arenaOpp || { losePts: -15, name: 'l’adversaire' }, avant = ar.pts | 0;
    ar.pts = Math.max(0, avant + opp.losePts);
    ar.l = (ar.l | 0) + 1;
    ar.streak = 0;
    G.arRew = { win: false, delta: ar.pts - avant, quitte: true };
    st.opps = null;
    st.mode = 'classee';
    st.mal = st.msg = `Combat quitté contre ${opp.name} : il compte comme une défaite (${ar.pts - avant} pts).`;
    _('save')();
  }

  function finBox() {
    const G = _('G'), r = G && G.arRew;
    if (!r) return '';
    const ar = ensureAR();
    return `<div class="endbox ${r.win ? 't0' : 't1'}">
      <h2>${r.win ? `${arImg('qg_tri', 'md')} Victoire en Arène 5 contre 5 !` : `${arImg('qg_pvp', 'md')} Défaite en Arène 5 contre 5`}</h2>
      <p class="sub">${rkImg(r.newRk, 'md')} <b>${r.newRk.n}</b> · <b>${ar.pts} pts</b> (${r.delta >= 0 ? '+' : ''}${r.delta} pts)${r.streak >= 3 ? ` · Série ×${r.streak}` : ''}</p>
      ${r.promoted ? `<p style="color:#ffd166;font-weight:800;margin:6px 0">Promotion au rang ${rkImg(r.newRk, 'sm')} ${r.newRk.n} ! Tes récompenses quotidiennes augmentent !</p>` : ''}
      <p class="rew">${r.gold ? `${arImg('res_gold', 'xs')} +${r.gold} or · ` : ''}${r.medal?`${arImg('res_medal', 'xs')} +${r.medal} médailles d’arène`:'Aucune médaille en cas de défaite.'}</p>
      <div class="rowb"><button class="btn big" data-go="pvp">Retour à l’Arène</button></div>
    </div>`;
  }

  function rewBadges(rw) {
    const out = [
      `<span>${arImg('res_gold', 'xs')} ${rw.gold.toLocaleString('fr-FR')} or</span>`,
      `<span>${arImg('res_gem', 'xs')} ${rw.gems} gemmes</span>`,
      `<span>${arImg('res_pearl', 'xs')} ${rw.pearl} perles</span>`,
      `<span>${arImg('res_medal', 'xs')} ${rw.medal} méd.</span>`
    ];
    if (rw.chest) out.push(`<span>${arImg('shop:chest_' + rw.chest, 'xs')} 1 Coffre ${rw.chest}</span>`);
    return out.join('');
  }

  function vue() {
    injectCSS();
    const SV = _('SV'), S = _('S'), nav = _('nav'), esc = _('esc'), byId = _('byId'), pic = _('pic');
    if (!SV || !nav) return '';
    // Si on est déjà dans une salle privée active (Duel en direct), on affiche la vue Duel en 5v5 !
    /* v247 : salle privée ouverte (attente de l'ami, ou entre deux manches) : on rend la main à l'écran d'origine,
       qui affiche le code de la partie, le lien d'invitation, « Annuler » et l'état de la liaison */
    if (S.pvp) return (window.Duel && Duel.vue && Duel.vue()) || '';

    /* lien d'invitation (?c=CODE, rangé dans S.pcode) : on ouvre « Partie Privée » avec le code, une seule fois */
    if (S.pcode && S.pcode !== st.lien) { st.lien = S.pcode; st.mode = 'privee'; st.privCode = String(S.pcode); st.msg = ''; }

    const ar = ensureAR();
    const rk = rankOf(ar.pts | 0);
    const nxt = nextRankOf(ar.pts | 0);
    const wins = ar.w | 0, losses = ar.l | 0, total = wins + losses;
    const pct = nxt ? Math.max(0, Math.min(99, Math.floor((ar.pts - rk.min) * 100 / Math.max(1, nxt.min - rk.min)))) : 100;
    const today = todayKey();
    const canClaim = !ar.daily || today > ar.daily;
    const team = myTeam5();
    const duelTxt = (window.Duel && Duel.texte) ? Duel.texte() : '', duelBad = !!(window.Duel && Duel.enErreur && Duel.enErreur());

    if (!st.opps) genOpponents();

    const teamBar = window.TeamUI
      ? TeamUI.barre(team, 5, { key: 'arena' })
      : '';

    let body = '';
    if (st.mode === 'classee') {
      let inner = '';
      if (st.sub === 'defis') {
        const bLeft = battlesLeft();
        inner = `<p class="ar-note"><b>Défis solo :</b> ces équipes sont jouées par l’ordinateur. Tes points, ton rang et tes récompenses comptent vraiment. Quitter = défaite, et le combat du jour est utilisé.</p><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:13px;font-weight:700;color:#d9d0f2">
          <span>${arImg('qg_pvp', 'xs')} Défis restants aujourd’hui : <b style="color:${bLeft > 0 ? '#ffd166' : '#ff6b6b'}">${bLeft} / ${DAILY_BATTLES}</b></span>
          <span style="opacity:.78">Réinitialisation chaque jour à minuit</span>
        </div><div class="ar-grid">${st.opps.map((o, i) => `
          <div class="ar-opp">
            <div class="ar-opp-top">
              <div class="ar-opp-name"><b>${esc(o.name)}</b></div>
              <span class="ar-rk-tag" style="--rc:${o.rank.col}">${rkImg(o.rank, 'xs')} ${o.rank.n} · ${o.pts} pts</span>
            </div>
            <div class="ar-opp-meta"><span>${o.tag} · 5 contre 5</span><span class="pow">${arImg('qg_camp', 'xs')} ${o.pow.toLocaleString('fr-FR')}</span></div>
            <div class="ar-opp-team">${o.specs.map(sp => {
              const c = byId(sp.id);
              return c ? `<div class="ar-opp-d">${pic(c)}<small>n.${sp.l}</small></div>` : '';
            }).join('')}</div>
            <div class="ar-opp-ft">
              <span class="ar-pts">+${o.winPts + bonusSerie((ar.streak | 0) + 1)} pts <em>${o.losePts} pts</em></span>
              <button type="button" class="ar-go" data-ar="fight:${i}"${team.length && bLeft ? '' : ' disabled'}>${!bLeft ? "Défis épuisés" : !team.length ? "Équipe requise" : "Combattre à 5 contre 5"}</button>
            </div>
          </div>`).join('')}</div>`;
      } else if (st.sub === 'classement') {
        const rows = getLeaderboard();
        const place = rows.findIndex(r => r.me) + 1;
        inner = `<p class="ar-note"><b>Tu es ${place === 1 ? '1er' : place + 'e'} sur ${rows.length}.</b> Classement d’entraînement : les autres dresseurs sont joués par l’ordinateur et leur score ne change pas.</p><ol class="ar-lb">${rows.map((r, i) => `
          <li class="${r.me ? 'me' : ''}">
            <span class="num">#${i + 1}</span>
            <div class="who"><b>${esc(r.name)}${r.me && r.name !== 'Toi' ? ' (Toi)' : ''}</b></div>
            <span class="ar-rk-tag" style="--rc:${r.rank.col}">${rkImg(r.rank, 'xs')} ${r.rank.n}</span>
            <span class="pts">${r.pts} pts</span>
          </li>`).join('')}</ol>`;
      } else {
        inner = `<div class="ar-rew-tbl">${RANKS.map(r => `
          <div class="ar-rew-row${r.id === rk.id ? ' cur' : ''}">
            <div style="display:flex;align-items:center;gap:8px">${rkImg(r, 'lg')}<div><b style="color:${r.col};font-size:15px">${r.n}</b> <small style="color:#b8aed6">(${r.min}+ pts)</small></div></div>
            <div class="ar-daily-rew">${rewBadges(r.rew)}</div>
          </div>`).join('')}</div>`;
      }

      body = `
        <div class="ar-hero">
          <div class="ar-card ar-rk" style="--rc:${rk.col}">
            <div class="ar-rk-ico">${rkImg(rk, 'hero')}</div>
            <div class="ar-rk-info" style="flex:1;min-width:0">
              <h3>${rk.n} · ${ar.pts} pts</h3>
              <p>${wins} V · ${losses} D${total ? ' · ' + Math.round(100 * wins / total) + ' % de victoires' : ''}${ar.streak >= 2 ? ` · Série ×${ar.streak}` : ''}</p>
              <p class="ar-next">${nxt ? `${rkImg(nxt, 'xs')} ${nxt.n} à ${nxt.min} pts · encore ${nxt.min - ar.pts} pt${nxt.min - ar.pts > 1 ? 's' : ''}` : 'Rang maximal atteint'}</p>
              <div class="ar-prog" role="progressbar" aria-label="Progression du rang solo" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
            </div>
          </div>
          <div class="ar-card ar-daily">
            <div class="ar-daily-h"><b>${arImg('dock_cadeau', 'sm')} Récompense quotidienne (${rkImg(rk, 'xs')} ${rk.n})</b></div>
            <div class="ar-daily-rew">${rewBadges(rk.rew)}</div>
            <button type="button" class="ar-claim" data-ar="claim"${dailyReady() ? '' : ' disabled'}>${!canClaim ? '✓ Déjà récupérée aujourd’hui — reviens demain !' : playedToday() ? `Réclamer ma récompense (${rk.n})` : 'Joue un défi solo pour débloquer le gain'}</button>
          </div>
        </div>
        ${st.msg ? `<div class="ar-msg${st.mal === st.msg ? ' mal' : ''}">${esc(st.msg)}</div>` : ''}
        ${teamBar}
        <div class="ar-tabs">
          <div class="ar-tab-g">
            <button type="button" class="ar-tab${st.sub === 'defis' ? ' on' : ''}" data-ar="sub:defis">${arImg('qg_pvp', 'xs')} Adversaires à 5 contre 5</button>
            <button type="button" class="ar-tab${st.sub === 'classement' ? ' on' : ''}" data-ar="sub:classement">${arImg('qg_tri', 'xs')} Classement</button>
            <button type="button" class="ar-tab${st.sub === 'recompenses' ? ' on' : ''}" data-ar="sub:recompenses">${arImg('dock_cadeau', 'xs')} Récompenses par rang</button>
          </div>
          ${st.sub === 'defis' ? '<button type="button" class="ar-tab" data-ar="refresh">Nouveaux adversaires</button>' : ''}
        </div>
        ${inner}`;
    } else {
      body = `
        ${teamBar}
        <div class="ar-priv">
          <div class="ar-priv-box">
            <h3 style="margin:0 0 6px;color:#ffd166;font-size:18px"><i class="pic pic-cad"></i> Partie Privée à 5 contre 5, en direct</h3>
            <p style="margin:0;font-size:13px;color:#d6cef0">Affronte un ami en temps réel en <b>5 contre 5</b> : crée une salle et partage le code à 5 lettres, ou entre le code reçu.</p>
            <div class="ar-priv-row">
              <label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700">Ton pseudo <input id="pn" class="ar-inp" style="width:190px;text-transform:none;letter-spacing:0" maxlength="16" autocomplete="off" placeholder="${esc(_('nomMoi()') || 'Joueur')}" value="${esc(S.pname != null && window.nomNet(S.pname) === (SV.name || '') ? S.pname : SV.name || '')}"></label>
            </div>
            <div class="ar-priv-row">
              <button type="button" class="btn big" data-ar="priv-create">Créer une partie privée (5 contre 5)</button>
              <input id="ar-priv-code" class="ar-inp" maxlength="5" autocomplete="off" placeholder="CODE" value="${esc(st.privCode)}">
              <button type="button" class="btn ghost" data-ar="priv-join">Rejoindre</button>
            </div>
            ${st.codeMsg ? `<p class="sub bad" role="alert" style="margin:10px 0 0">${st.codeMsg}</p>` : duelTxt ? `<p class="sub${duelBad ? ' bad' : ''}" style="margin:10px 0 0">${duelTxt}</p>` : ''}
          </div>
          <div class="ar-priv-box">
            <h3 style="margin:0 0 6px;color:#ffd166;font-size:18px">Duel local, sur le même écran</h3>
            <p style="margin:0;font-size:13px;color:#d6cef0">Deux joueurs sur le même appareil : chacun choisit ses dragons (tous au niveau 10), puis vous jouez à tour de rôle.</p>
            <div class="ar-priv-row">
              <button type="button" class="btn" data-go="duel">Lancer un duel sur cet écran</button>
            </div>
          </div>
        </div>`;
    }

    return nav('Arène') + `<main class="ar-wrap">
      <div class="ar-modes">
        <button type="button" class="ar-mode${st.mode === 'classee' ? ' on' : ''}" data-ar="mode:classee">${arImg('qg_tri', 'md')} Défis solo<small>5 contre 5 · récompense du jour</small></button>
        ${window.Classement?.active ? `<button type="button" class="ar-mode" data-cl="mode:classee">${arImg('qg_tri', 'md')} Classé en ligne<small>3 ou 5 dragons · défenses jouées par l’IA</small></button>
        <button type="button" class="ar-mode" data-cl="mode:entrainement">${arImg('qg_pvp','md')} Entraînement<small>Gratuit · sans enjeu</small></button>` : ''}
        <button type="button" class="ar-mode${st.mode === 'privee' ? ' on' : ''}" data-ar="mode:privee">${arImg('qg_pvp', 'md')} Partie Privée<small>5 contre 5 en direct contre un ami, avec un code</small></button>
      </div>
      ${body}
    </main>`;
  }

  /* pseudo de la partie privée (champ « pn » de cet onglet et de l'écran d'attente) */
  let pnT = 0;
  function pseudoTape(v) {
    const S = _('S'), SV = _('SV'); if (!S || !SV) return;
    S.pname = v; const n = window.nomNet(v);
    if (n === SV.name) return;
    SV.name = n; clearTimeout(pnT);
    pnT = setTimeout(() => {
      _('save')();
      const P = _('S').pvp;
      if (P && P.code && (P.state === 'wait' || P.state === 'play' || P.state === 'fin')) _('netSet')({ n: _('nomMoi()') || 'Joueur' });
    }, 300);
  }

  function bindEvents() {
    document.addEventListener('click', e => {
      // Intercepte TeamUI sur la clé 'arena'
      const to = e.target.closest && e.target.closest('[data-tui-open="arena"]');
      if (to) { e.stopPropagation(); return openTeamEditor(); }
      const tb = e.target.closest && e.target.closest('[data-tui-best="arena"]');
      if (tb) {
        e.stopPropagation();
        if (window.TeamUI) applyTeam5(TeamUI.bestIds(5));
        return;
      }

      const b = e.target.closest && e.target.closest('[data-ar]');
      if (!b) return;
      const val = b.getAttribute('data-ar') || '';
      const [a, arg] = val.split(':');
      try { _('sfx')('ui'); } catch (er) { }
      if (a === 'mode') { st.mode = arg === 'privee' ? 'privee' : 'classee'; st.msg = st.codeMsg = ''; return _('render')(); }
      if (a === 'sub') { st.sub = arg || 'defis'; return _('render')(); }
      if (a === 'refresh') { genOpponents(); st.msg = ''; return _('render')(); }
      if (a === 'claim') { return claimDailyRankReward(); }
      if (a === 'fight') { return startRankedFight(+arg || 0); }
      if (a === 'priv-create') {
        st.codeMsg = '';
        const SV = _('SV');
        SV.pvpf = 5;
        SV.pvp5 = myTeam5();
        _('save')();
        if (window.Duel && Duel.dispo && Duel.dispo()) return Duel.creer(5);
        return _('pvpJoin')(_('pcode')(), true, 5);
      }
      if (a === 'priv-join') {
        const inp = document.getElementById('ar-priv-code');
        const code = ((inp ? inp.value : st.privCode) || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
        if (code.length < 4) { st.privCode = code; st.codeMsg = 'Tape d’abord le code de la partie : ton adversaire le voit sur son écran.'; _('render')(); const i2 = document.getElementById('ar-priv-code'); if (i2) i2.focus(); const m2 = document.querySelector('.ar-priv-box .bad'); let vu2 = false; if (m2) { m2.scrollIntoView({ block: 'nearest' }); const r2 = m2.getBoundingClientRect(); vu2 = r2.height > 0 && r2.top >= -1 && r2.left >= -1 && r2.bottom <= innerHeight + 1 && r2.right <= innerWidth + 1; } /* v296 : le message est déjà sous le bouton ; la bulle (posée sur le champ du code) ne sert que s'il est hors de l'écran ; 1 px de tolérance : téléphone debout, le message est collé au bord (-0,19 px) */ if (!vu2 && window.EnergieReliques) EnergieReliques.showToast('Tape d’abord le code de la partie.'); return; }
        st.codeMsg = '';
        st.privCode = code;
        const SV = _('SV');
        SV.pvpf = 5;
        SV.pvp5 = myTeam5();
        _('save')();
        if (window.Duel && Duel.dispo && Duel.dispo() && code.length === 5) return Duel.rejoindre(code);
        if (code.length === 4 && _('NET').kind === 'srv' && _('peerCharge()')) _('NET').kind = 'p2p';
        return _('pvpJoin')(code, false, 5);
      }
    });
    document.addEventListener('input', e => {
      if (e.target && e.target.id === 'pn') pseudoTape(e.target.value);
      if (e.target && e.target.id === 'ar-priv-code') {
        st.privCode = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
        if (e.target.value !== st.privCode) e.target.value = st.privCode;
      }
    });
  }

  function init(ev) {
    EV = ev;
    try {   /* v296 : le colisée pour tout combat d'Arène (classé : kind 'arena5' ; partie privée : mode 'pvp') */
      const bb0 = _('beginBattle');
      if (typeof bb0 === 'function' && !bb0.__colisee) {
        const bb = function (mode, teams, env, names, extra) {
          if (window.Colisee && (mode === 'pvp' || (extra && extra.kind === 'arena5'))) env = 'colisee';
          return bb0.call(this, mode, teams, env, names, extra);
        };
        bb.__colisee = 1; _('f=>{beginBattle=f}')(bb);
      }
    } catch (e) { }
    injectCSS();
    bindEvents();
  }

  window.AreneRework = { init, vue, fin, finBox, quitte, oublie: () => { st.msg = st.codeMsg = ''; }, openTeamEditor, applyTeam5, dailyReady, battlesLeft, RANKS };
})();
