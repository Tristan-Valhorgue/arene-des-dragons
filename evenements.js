/* Arène des Dragons — Événements & Épreuves Cycliques (window.Evenements).
   - Rotations automatiques sur cycles variés (5j, 6j, 7j, 10j, 12j) avec compte à rebours réel.
   - 3 catégories : Ressources (Or, Équipements), Éclats Élémentaires (5 éléments), Épreuves Légendaires (5 éléments).
   - Restriction d'équipe par élément (ex. équipe Eau pour les éclats du Légendaire Eau contre ennemis Feu).
   - 6 à 7 paliers de puissance exponentielle + récompenses exponentielles + bonus 1re victoire.
   - Système 1★ / 2★ / 3★ (3★ = victoire sans perdre aucun dragon) -> débloque la Simulation instantanée ! */
(function () {
  'use strict';
  let EV = null;
  const _ = c => EV(c);
  const st = { tab: 'all', sel: null, tier: 0, simLoot: null, toast: '' };

  const EL_META = {
    feu:     { n: 'Feu',     ico: '🔥', c: '#ff7043', env: 'volcan',  vs: 'nature' },
    eau:     { n: 'Eau',     ico: '💧', c: '#38bdf8', env: 'glacier', vs: 'feu' },
    nature:  { n: 'Nature',  ico: '🌿', c: '#4ade80', env: 'foret',   vs: 'eau' },
    lumiere: { n: 'Lumière', ico: '✨', c: '#ffd166', env: 'cieux',   vs: 'ombre' },
    ombre:   { n: 'Ombre',   ico: '🌑', c: '#c084fc', env: 'nuit',    vs: 'lumiere' }
  };

  /* 12 Épreuves cycliques (calibrées pour avoir toujours plusieurs événements actifs chaque jour) */
  const EVENTS = [
    // --- RESSOURCES ---
    {
      id: 'or', cat: 'res', name: 'Trésor Draconique', sub: 'Pluie d’or exponentielle',
      ico: '🪙', col: '#ffd166', cycle: 5, active: 2, offset: 0, tries: 3, tiers: 6,
      reqEl: null, foeEl: 'mix', env: 'cieux', kind: 'gold'
    },
    {
      id: 'equip', cat: 'res', name: 'Forge Ancestrale', sub: 'Équipements rares & acier',
      ico: '⚒️', col: '#94a3b8', cycle: 7, active: 3, offset: 1, tries: 3, tiers: 6,
      reqEl: null, foeEl: 'feu', env: 'volcan', kind: 'gear'
    },
    // --- ÉCLATS ÉLÉMENTAIRES (1 par élément, 6 paliers) ---
    {
      id: 'sh_feu', cat: 'el', name: 'Creuset de Flammes', sub: 'Éclats de dragons Feu',
      ico: '🔥', col: '#ff7043', cycle: 5, active: 2, offset: 0, tries: 3, tiers: 6,
      reqEl: 'feu', foeEl: 'nature', env: 'volcan', kind: 'el_shards'
    },
    {
      id: 'sh_eau', cat: 'el', name: 'Marées Abyssales', sub: 'Éclats de dragons Eau',
      ico: '💧', col: '#38bdf8', cycle: 5, active: 2, offset: 2, tries: 3, tiers: 6,
      reqEl: 'eau', foeEl: 'feu', env: 'glacier', kind: 'el_shards'
    },
    {
      id: 'sh_nat', cat: 'el', name: 'Sanctuaire Sauvage', sub: 'Éclats de dragons Nature',
      ico: '🌿', col: '#4ade80', cycle: 6, active: 2, offset: 1, tries: 3, tiers: 6,
      reqEl: 'nature', foeEl: 'eau', env: 'foret', kind: 'el_shards'
    },
    {
      id: 'sh_lum', cat: 'el', name: 'Zénith Solaire', sub: 'Éclats de dragons Lumière',
      ico: '✨', col: '#ffd166', cycle: 6, active: 2, offset: 3, tries: 3, tiers: 6,
      reqEl: 'lumiere', foeEl: 'ombre', env: 'cieux', kind: 'el_shards'
    },
    {
      id: 'sh_omb', cat: 'el', name: 'Faille du Néant', sub: 'Éclats de dragons Ombre',
      ico: '🌑', col: '#c084fc', cycle: 7, active: 3, offset: 0, tries: 3, tiers: 6,
      reqEl: 'ombre', foeEl: 'lumiere', env: 'nuit', kind: 'el_shards'
    },
    // --- ÉPREUVES LÉGENDAIRES ÉLÉMENTAIRES (1 par élément, 7 paliers exponentiels) ---
    {
      id: 'leg_feu', cat: 'leg', name: 'Éveil de Kaldera', sub: 'Éclats Légendaire Feu · Kaldera',
      ico: '🌋', col: '#ff5722', cycle: 10, active: 3, offset: 0, tries: 3, tiers: 7,
      reqEl: 'feu', foeEl: 'nature', env: 'volcan', kind: 'leg_shards', legId: 'kaldera'
    },
    {
      id: 'leg_eau', cat: 'leg', name: 'Appel du Léviathan', sub: 'Éclats Légendaire Eau · Léviathan',
      ico: '🌊', col: '#0ea5e9', cycle: 10, active: 3, offset: 2, tries: 3, tiers: 7,
      reqEl: 'eau', foeEl: 'feu', env: 'glacier', kind: 'leg_shards', legId: 'leviathan'
    },
    {
      id: 'leg_nat', cat: 'leg', name: 'Cœur de Gaïa', sub: 'Éclats Légendaire Nature · Gaïa',
      ico: '🌳', col: '#22c55e', cycle: 10, active: 3, offset: 4, tries: 3, tiers: 7,
      reqEl: 'nature', foeEl: 'eau', env: 'foret', kind: 'leg_shards', legId: 'gaia'
    },
    {
      id: 'leg_lum', cat: 'leg', name: 'Couronne de Céleste', sub: 'Éclats Légendaire Lumière · Céleste',
      ico: '☀️', col: '#facc15', cycle: 12, active: 3, offset: 6, tries: 3, tiers: 7,
      reqEl: 'lumiere', foeEl: 'ombre', env: 'cieux', kind: 'leg_shards', legId: 'celeste'
    },
    {
      id: 'leg_omb', cat: 'leg', name: 'Trône d’Érèbe', sub: 'Éclats Légendaire Ombre · Érèbe',
      ico: '👑', col: '#a855f7', cycle: 12, active: 3, offset: 8, tries: 3, tiers: 7,
      reqEl: 'ombre', foeEl: 'lumiere', env: 'nuit', kind: 'leg_shards', legId: 'erebe'
    }
  ];

  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  // Niveaux ennemis exponentiels par palier (0..6)
  const TIER_LVL = [14, 28, 48, 76, 114, 165, 230];
  const TIER_GOLD = [3500, 9000, 21000, 45000, 92000, 180000, 320000];
  const TIER_STEEL = [60, 140, 280, 520, 900, 1500, 2400];
  const TIER_SHARDS = [6, 10, 15, 22, 30, 42, 56];
  const TIER_LEG = [4, 7, 11, 16, 23, 32, 45];

  /* ---------- calendrier & cycles ---------- */
  function cycleInfo(ev) {
    const dayMs = 86400000;
    const now = Date.now();
    // Ancre fixe pour synchroniser les rotations de façon stable
    const epochDay = Math.floor(now / dayMs) - 20790 + (ev.offset || 0);
    const mod = ((epochDay % ev.cycle) + ev.cycle) % ev.cycle;
    const cycleId = Math.floor((epochDay - mod) / ev.cycle);
    const open = mod < ev.active;
    const dayFrac = (now % dayMs) / dayMs;
    const remDays = open ? (ev.active - mod - dayFrac) : (ev.cycle - mod - dayFrac);
    const remSec = Math.max(60, Math.floor(remDays * 86400));
    const d = Math.floor(remSec / 86400), h = Math.floor((remSec % 86400) / 3600);
    const remTxt = d > 0 ? `${d}j ${h}h` : `${Math.max(1, h)}h`;
    return { open, cycleId, remTxt };
  }

  function activeCount() {
    return EVENTS.filter(e => cycleInfo(e).open).length;
  }

  /* ---------- sauvegarde SV.evt ---------- */
  function db() {
    const SV = _('SV');
    if (!SV.evt || typeof SV.evt !== 'object') SV.evt = {};
    if (!SV.evt.stars) SV.evt.stars = {};
    if (!SV.evt.first) SV.evt.first = {};
    if (!SV.evt.tries) SV.evt.tries = {};
    if (!SV.evt.teams) SV.evt.teams = {};
    return SV.evt;
  }
  const tKey = (evId, tIdx) => `${evId}:${tIdx}`;
  const getStars = (evId, tIdx) => db().stars[tKey(evId, tIdx)] | 0;
  const isFirst = (evId, tIdx) => !db().first[tKey(evId, tIdx)];
  function triesLeft(ev) {
    const ci = cycleInfo(ev);
    const used = db().tries[`${ev.id}:${ci.cycleId}`] | 0;
    return Math.max(0, ev.tries - used);
  }
  function useTry(ev) {
    const ci = cycleInfo(ev), k = `${ev.id}:${ci.cycleId}`;
    db().tries[k] = (db().tries[k] | 0) + 1;
  }

  /* ---------- équipes & restrictions d'élément ---------- */
  function eligibleIds(reqEl) {
    const SV = _('SV'), byId = _('byId'), pOwn = _('pOwn');
    return Object.keys(SV.owned || {})
      .filter(id => { const c = byId(id); return c && !c.npc && (!reqEl || c.el === reqEl); })
      .sort((a, b) => pOwn(b) - pOwn(a));
  }

  function getTeam(ev) {
    const elig = eligibleIds(ev.reqEl);
    const k = ev.reqEl || 'any';
    const saved = (db().teams[k] || []).filter(id => elig.includes(id));
    if (saved.length) return saved.slice(0, 5);
    return elig.slice(0, 5);
  }

  function toggleMember(ev, id) {
    const k = ev.reqEl || 'any';
    const cur = getTeam(ev).slice();
    const idx = cur.indexOf(id);
    if (idx >= 0) cur.splice(idx, 1);
    else if (cur.length < 5) cur.push(id);
    db().teams[k] = cur;
    _('save')();
    _('render')();
  }

  /* ---------- construction des ennemis & récompenses ---------- */
  function buildFoes(ev, tIdx) {
    const R = _('R'), byId = _('byId');
    const L = TIER_LVL[tIdx] || 20;
    const pool = R.filter(c => !c.npc && !c.x && (ev.foeEl === 'mix' || c.el === ev.foeEl));
    const fallback = R.filter(c => !c.npc && !c.x);
    const src = pool.length >= 3 ? pool : fallback;
    const bossPool = src.filter(c => c.rar === 'L' || c.rar === 'E');
    const boss = bossPool[tIdx % Math.max(1, bossPool.length)] || src[0];
    const count = tIdx === 0 ? 3 : tIdx <= 2 ? 4 : 5;
    const list = [];
    for (let i = 0; i < count; i++) {
      const c = i === 0 ? boss : src[(tIdx * 3 + i * 2) % src.length];
      list.push({
        id: c.id,
        l: i === 0 ? Math.round(L * 1.08) : L,
        s: Math.min(6, Math.floor(tIdx / 1.3) + (i === 0 ? 1 : 0)),
        boss: i === 0 && tIdx >= 2 ? 1 : 0,
        hm: i === 0 ? (1.15 + tIdx * 0.12) : (0.92 + tIdx * 0.05),
        am: 0.85 + tIdx * 0.08
      });
    }
    return list;
  }

  function tierRewardPreview(ev, tIdx) {
    const first = isFirst(ev.id, tIdx);
    const mult = first ? 1.5 : 1;
    if (ev.kind === 'gold') {
      return { gold: Math.round(TIER_GOLD[tIdx] * mult), gems: first ? (5 + tIdx * 4) : 0, steel: 0, gearN: 0, shards: 0, legShards: 0 };
    }
    if (ev.kind === 'gear') {
      return { gold: Math.round((1200 + tIdx * 1800) * mult), steel: Math.round(TIER_STEEL[tIdx] * mult), gearN: tIdx >= 4 ? 3 : tIdx >= 2 ? 2 : 1, gems: first ? (5 + tIdx * 3) : 0, shards: 0, legShards: 0 };
    }
    if (ev.kind === 'el_shards') {
      return { gold: Math.round((1500 + tIdx * 2200) * mult), shards: Math.round(TIER_SHARDS[tIdx] * mult), gems: first ? (6 + tIdx * 3) : 0, steel: 0, gearN: 0, legShards: 0 };
    }
    return { gold: Math.round((2500 + tIdx * 3500) * mult), legShards: Math.round(TIER_LEG[tIdx] * mult), gems: first ? (10 + tIdx * 5) : (tIdx >= 4 ? 5 : 0), steel: 0, gearN: 0, shards: 0 };
  }

  function grantReward(ev, tIdx) {
    const SV = _('SV'), R = _('R'), addSh = _('addSh'), modTire = _('modTire');
    const first = isFirst(ev.id, tIdx);
    const pv = tierRewardPreview(ev, tIdx);
    const loot = { gold: pv.gold, gems: pv.gems, steel: pv.steel, gears: [], shList: [], first };

    if (pv.gold) SV.gold = (SV.gold | 0) + pv.gold;
    if (pv.gems) SV.gems = (SV.gems | 0) + pv.gems;
    if (pv.steel) SV.steel = (SV.steel | 0) + pv.steel;

    if (pv.gearN > 0 && typeof modTire === 'function') {
      for (let i = 0; i < pv.gearN; i++) {
        const g = modTire('dj', first, Math.min(3, Math.floor(tIdx / 2) + 1), [11, 10]);
        if (g) loot.gears.push(g);
      }
    }

    if (pv.shards > 0) {
      const pool = R.filter(c => !c.npc && !c.x && c.el === ev.reqEl);
      const picks = tIdx >= 3 ? 3 : 2;
      let rem = pv.shards;
      for (let i = 0; i < picks && pool.length; i++) {
        const c = pool[Math.floor(Math.random() * pool.length)];
        const qty = i === picks - 1 ? rem : Math.max(2, Math.floor(rem / (picks - i)));
        rem -= qty;
        addSh(c.id, qty);
        const ex = loot.shList.find(x => x.id === c.id);
        if (ex) ex.n += qty; else loot.shList.push({ id: c.id, n: qty });
      }
    }

    if (pv.legShards > 0 && ev.legId) {
      addSh(ev.legId, pv.legShards);
      loot.shList.push({ id: ev.legId, n: pv.legShards });
    }

    if (first) db().first[tKey(ev.id, tIdx)] = 1;
    return loot;
  }

  /* ---------- combat & simulation ---------- */
  function launch(evId, tIdx) {
    const ev = EVENTS.find(e => e.id === evId);
    if (!ev) return;
    if (!cycleInfo(ev).open) { st.toast = 'Cette épreuve n’est pas active aujourd’hui.'; return _('render')(); }
    if (triesLeft(ev) <= 0) { st.toast = 'Plus d’essais sur ce cycle ! Reviens au prochain cycle.'; return _('render')(); }
    const team = getTeam(ev);
    if (!team.length) { st.toast = `Il te faut au moins 1 dragon ${ev.reqEl ? EL_META[ev.reqEl].n : ''} !`; return _('render')(); }

    const foes = buildFoes(ev, tIdx);
    const SV = _('SV'), gearB = _('gearB'), beginBattle = _('beginBattle'), G = () => _('G');
    const myTeam = team.map(id => ({ id, l: SV.owned[id].l, s: SV.owned[id].s, g: gearB(id) }));
    beginBattle('solo', [myTeam, foes], ev.env || 'cieux', [SV.name || 'Toi', ev.name], {
      kind: 'evt', evtId: ev.id, evtTier: tIdx,
      waves: [foes], wave: 0, stage: 0,
      title: `${ev.name} · Palier ${ROMAN[tIdx]}`
    });
    const g = G();
    if (g) g.log = [`<b>${ev.name} — Palier ${ROMAN[tIdx]}</b> (niv. ${TIER_LVL[tIdx]})`];
    _('render')();
  }

  function simulate(evId, tIdx, times) {
    const ev = EVENTS.find(e => e.id === evId);
    if (!ev) return;
    if (!cycleInfo(ev).open) { st.toast = 'Épreuve inactive.'; return _('render')(); }
    if (getStars(ev.id, tIdx) < 3) { st.toast = 'Obtiens 3★ (victoire sans perdre de dragon) pour simuler !'; return _('render')(); }
    const avail = triesLeft(ev);
    if (avail <= 0) { st.toast = 'Plus d’essais sur ce cycle !'; return _('render')(); }
    const count = Math.max(1, Math.min(avail, times | 0 || 1));

    const agg = { gold: 0, gems: 0, steel: 0, gears: [], shList: [], first: false, count };
    for (let k = 0; k < count; k++) {
      useTry(ev);
      const l = grantReward(ev, tIdx);
      agg.gold += l.gold || 0;
      agg.gems += l.gems || 0;
      agg.steel += l.steel || 0;
      if (l.first) agg.first = true;
      (l.gears || []).forEach(g => agg.gears.push(g));
      (l.shList || []).forEach(s => {
        const ex = agg.shList.find(x => x.id === s.id);
        if (ex) ex.n += s.n; else agg.shList.push({ id: s.id, n: s.n });
      });
    }
    st.simLoot = { ev, tIdx, loot: agg, count };
    try { _('sfx')('chest'); } catch (e) { }
    _('save')();
    _('render')();
  }

  function fin(win) {
    const G = _('G'), save = _('save');
    const ev = EVENTS.find(e => e.id === G.evtId);
    const tIdx = G.evtTier | 0;
    if (!win || !ev) {
      G.rew = { lost: true, ev, tIdx };
      return save();
    }
    const dead = G.units.filter(u => u.team === 0 && u.dead).length;
    const stars = dead === 0 ? 3 : dead === 1 ? 2 : 1;
    const k = tKey(ev.id, tIdx);
    const prevS = db().stars[k] | 0;
    if (stars > prevS) db().stars[k] = stars;
    useTry(ev);
    const loot = grantReward(ev, tIdx);
    G.rew = { lost: false, ev, tIdx, stars, new3: stars === 3 && prevS < 3, loot };
    save();
  }

  function lootHtml(loot) {
    const byId = _('byId'), pic = _('pic'), curLt = _('curLt'), gearLt = _('gearLt');
    let h = '';
    if (loot.gold) h += curLt(loot.gold, '', 'or');
    if (loot.gems) h += curLt(loot.gems, '', 'gemmes', .08);
    if (loot.steel) h += curLt(loot.steel, 'st', 'acier', .14);
    (loot.gears || []).forEach((g, i) => { h += gearLt(g, .2 + i * .06); });
    (loot.shList || []).forEach((s, i) => {
      const c = byId(s.id);
      if (c) h += `<div class="lt new" style="animation-delay:${(.24 + i * .07).toFixed(2)}s">${pic(c)}<span><b>+${s.n} éclats de ${c.name}</b><small>${c.rar === 'L' ? 'Dragon Légendaire' : 'Éclats élémentaires'}</small></span></div>`;
    });
    return h;
  }

  function finBox() {
    const G = _('G'), r = G.rew || {}, ev = r.ev;
    if (r.lost) {
      return `<div class="endbox t1"><h2>Défaite</h2><p>Améliore ton équipe${ev && ev.reqEl ? ' ' + EL_META[ev.reqEl].n : ''} ou tente un palier inférieur.</p>
        <div class="rowb"><button class="btn big" data-x="evt:go:${ev ? ev.id : ''}:${r.tIdx | 0}">Réessayer</button><button class="btn ghost" data-go="evt">Événements</button></div></div>`;
    }
    const stStr = '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars);
    return `<div class="endbox t0">
      <h2>Victoire · ${stStr}</h2>
      <p>${ev ? ev.name : ''} — Palier ${ROMAN[r.tIdx | 0]}${r.new3 ? ' · <b style="color:#ffd166">Simulation débloquée !</b>' : ''}</p>
      <div class="loot">${lootHtml(r.loot || {})}</div>
      <div class="rowb">
        ${ev && triesLeft(ev) > 0 && r.stars === 3 ? `<button class="btn" data-x="evt:sim:${ev.id}:${r.tIdx | 0}">⚡ Simuler (${triesLeft(ev)})</button>` : ''}
        ${ev && r.tIdx + 1 < ev.tiers && triesLeft(ev) > 0 ? `<button class="btn big" data-x="evt:go:${ev.id}:${r.tIdx + 1}">Palier ${ROMAN[r.tIdx + 1]}</button>` : ''}
        <button class="btn ghost" data-go="evt">Événements</button>
      </div>
    </div>`;
  }

  /* ---------- styles dédiés (carrousel horizontal de grandes affiches portrait) ---------- */
  const CSS = `
.evt-pg{max-width:1360px;margin:0 auto;padding:12px 18px 34px}
.evt-tabs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}
.evt-rail-wrap{position:relative;margin:0 -6px;padding:0 6px}
.evt-rail{display:flex;flex-wrap:nowrap;gap:18px;overflow-x:auto;overflow-y:visible;padding:10px 6px 20px;scroll-snap-type:x mandatory;scroll-behavior:smooth;-webkit-overflow-scrolling:touch}
.evt-rail::-webkit-scrollbar{height:8px}
.evt-nav-btn{position:absolute;top:50%;transform:translateY(-50%);z-index:6;width:44px;height:44px;border-radius:50%;border:1.5px solid rgba(255,209,102,.6);background:rgba(14,9,30,.86);color:#ffd166;font-size:24px;line-height:1;display:grid;place-items:center;cursor:pointer;backdrop-filter:blur(8px);box-shadow:0 8px 24px rgba(0,0,0,.6);transition:transform .14s,background .14s,border-color .14s}
.evt-nav-btn:hover{transform:translateY(-50%) scale(1.08);background:rgba(36,24,68,.95);border-color:#ffd166}
.evt-nav-btn.l{left:4px}.evt-nav-btn.r{right:4px}
.evt-card{position:relative;flex:0 0 clamp(265px,27vw,315px);min-height:430px;display:flex;flex-direction:column;justify-content:space-between;padding:0;border-radius:22px;overflow:hidden;text-align:left;cursor:pointer;scroll-snap-align:start;background:linear-gradient(175deg,rgba(36,24,72,.94),rgba(14,9,32,.98));border:1.5px solid color-mix(in srgb,var(--ec,#ffd166) 45%,rgba(255,255,255,.15));box-shadow:0 14px 34px rgba(0,0,0,.48),inset 0 1px 0 rgba(255,255,255,.18);transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease}
.evt-card:hover{transform:translateY(-6px) scale(1.015);border-color:var(--ec,#ffd166);box-shadow:0 22px 44px rgba(0,0,0,.58),0 0 30px color-mix(in srgb,var(--ec,#ffd166) 32%,transparent)}
.evt-card.closed{opacity:.66;filter:saturate(.6)}
.evt-hero{position:relative;height:185px;display:grid;place-items:center;overflow:hidden;background:radial-gradient(circle at 50% 35%,color-mix(in srgb,var(--ec,#ffd166) 42%,transparent),rgba(14,9,32,.95) 78%)}
.evt-hero::after{content:"";position:absolute;inset:auto 0 0 0;height:68px;background:linear-gradient(transparent,rgba(16,10,36,.98))}
.evt-hero-top{position:absolute;top:10px;left:10px;right:10px;display:flex;justify-content:space-between;gap:6px;z-index:2}
.evt-hero-art{position:relative;z-index:1;width:112px;height:112px;display:grid;place-items:center;font-size:62px;border-radius:50%;background:radial-gradient(circle at 35% 28%,rgba(255,255,255,.32),color-mix(in srgb,var(--ec,#ffd166) 55%,rgba(12,8,24,.8)));box-shadow:0 0 34px color-mix(in srgb,var(--ec,#ffd166) 55%,transparent),0 8px 20px rgba(0,0,0,.5)}
.evt-hero-art .por{width:112px;height:112px;box-shadow:0 0 0 3px var(--ec,#ffd166),0 0 28px color-mix(in srgb,var(--ec,#ffd166) 60%,transparent)}
.evt-body{flex:1;display:flex;flex-direction:column;gap:10px;padding:12px 16px 16px}
.evt-body h3{margin:0;font:400 24px/1.05 Anton,Impact,sans-serif;color:#fff;letter-spacing:.02em}
.evt-body .evt-sub{margin:2px 0 0;font-size:13px;color:var(--muted)}
.evt-meta{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:11.5px;font-weight:700}
.evt-pill{padding:3px 9px;border-radius:99px;background:rgba(10,6,24,.72);border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(6px)}
.evt-pill.open{background:rgba(20,68,42,.82);border-color:rgba(56,229,140,.65);color:#7cf2a3}
.evt-pill.wait{background:rgba(16,12,30,.82);color:#c2b8de}
.evt-pill.req{background:color-mix(in srgb,var(--ec,#ffd166) 22%,rgba(14,9,30,.75));border-color:var(--ec,#ffd166);color:#fff}
.evt-prog{display:grid;gap:6px;font-size:12px;font-weight:700;color:#e5dcf8;padding:8px 11px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09)}
.evt-prog-row{display:flex;justify-content:space-between;align-items:center}
.evt-prog b{color:#ffd166}
.evt-pbar{height:5px;border-radius:99px;background:rgba(0,0,0,.45);overflow:hidden}
.evt-pbar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--ec,#ffd166),#ffe694)}
.evt-card-rew{display:flex;flex-wrap:wrap;gap:5px}
.evt-card-rew span{font-size:11.5px;font-weight:800;padding:4px 8px;border-radius:9px;background:rgba(255,209,102,.12);border:1px solid rgba(255,209,102,.32);color:#ffe79e}
.evt-card-rew span.sim{background:rgba(56,229,140,.14);border-color:rgba(56,229,140,.45);color:#7cf2a3}
.evt-dots{display:inline-flex;gap:4px;align-items:center;margin-right:4px}
.evt-dots i{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.22)}
.evt-dots i.on{background:#7cf2a3;box-shadow:0 0 6px #7cf2a3}
.evt-cta{margin-top:auto;width:100%;padding:11px 14px;border-radius:13px;text-align:center;font-weight:800;font-size:14px;background:linear-gradient(180deg,#ffe28a,#f2b233);color:#1c1004;box-shadow:0 6px 16px rgba(255,190,60,.25)}
.evt-card.closed .evt-cta{background:rgba(255,255,255,.1);color:#e2d9f8;box-shadow:none}
.evt-banner{display:flex;flex-wrap:wrap;align-items:center;gap:14px;justify-content:space-between;padding:16px 18px;border-radius:20px;margin-bottom:16px;background:linear-gradient(135deg,color-mix(in srgb,var(--ec,#ffd166) 24%,rgba(28,18,58,.94)),rgba(14,9,32,.96));border:1.5px solid color-mix(in srgb,var(--ec,#ffd166) 50%,rgba(255,255,255,.16));box-shadow:0 12px 32px rgba(0,0,0,.4)}
.evt-b-left{display:flex;align-items:center;gap:14px}
.evt-b-art{width:64px;height:64px;border-radius:18px;display:grid;place-items:center;font-size:34px;flex:none;background:radial-gradient(circle at 30% 25%,rgba(255,255,255,.35),var(--ec,#ffd166) 72%);box-shadow:0 6px 20px rgba(0,0,0,.45)}
.evt-b-art .por{width:64px;height:64px;box-shadow:0 0 0 2.5px var(--ec,#ffd166)}
.evt-b-left h2{margin:0;font:400 28px/1.05 Anton,Impact,sans-serif;color:#fff}
.evt-b-left p{margin:3px 0 0;font-size:13px;color:var(--muted)}
.evt-tries-box{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:14px;background:rgba(10,6,24,.65);border:1px solid rgba(255,255,255,.15)}
.evt-tries-box b{display:block;font-size:16px;color:#ffd166;line-height:1.1}
.evt-tries-box small{display:block;font-size:11px;color:var(--muted)}
.evt-detail{display:grid;grid-template-columns:minmax(0,330px) minmax(0,1fr);gap:16px;align-items:start}
.evt-tiers{display:grid;gap:8px}
.evt-tier{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 14px;border-radius:14px;cursor:pointer;text-align:left;background:rgba(255,255,255,.06);border:1.5px solid rgba(255,255,255,.12);transition:.14s}
.evt-tier:hover{border-color:rgba(255,209,102,.55)}
.evt-tier.on{background:linear-gradient(135deg,rgba(255,209,102,.2),rgba(199,125,255,.12));border-color:#ffd166;box-shadow:0 0 18px rgba(255,209,102,.22)}
.evt-tier b{display:block;font-size:15px}
.evt-tier small{display:block;font-size:12px;color:var(--muted)}
.evt-tier-r{text-align:right;flex:none}
.evt-simtag{display:inline-block;margin-top:2px;font-size:10px;font-weight:800;padding:1px 6px;border-radius:99px;background:rgba(56,229,140,.18);border:1px solid rgba(56,229,140,.5);color:#7cf2a3}
.evt-stars{display:block;font-size:14px;color:#ffd166;letter-spacing:1px}
.evt-box{padding:20px;border-radius:20px;background:linear-gradient(160deg,rgba(32,22,64,.92),rgba(14,9,32,.96));border:1.5px solid rgba(255,255,255,.14);display:grid;gap:16px;box-shadow:0 12px 32px rgba(0,0,0,.38)}
.evt-rewgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(155px,1fr));gap:10px}
.evt-rewcard{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:linear-gradient(155deg,rgba(255,209,102,.14),rgba(255,255,255,.04));border:1px solid rgba(255,209,102,.38)}
.evt-rewcard .ri{font-size:24px;line-height:1;flex:none}
.evt-rewcard .por{width:38px;height:38px;flex:none}
.evt-rewcard b{display:block;font-size:15px;color:#ffe699;line-height:1.15}
.evt-rewcard small{display:block;font-size:11.5px;color:var(--muted)}
.evt-first-tag{display:inline-block;margin-left:8px;padding:2px 9px;border-radius:99px;font-size:11px;font-weight:800;background:linear-gradient(90deg,#ffe28a,#ffae34);color:#1c1004;vertical-align:middle}
.evt-picks{display:flex;flex-wrap:wrap;gap:8px}
.evt-pk{display:grid;justify-items:center;gap:3px;width:82px;padding:7px 4px;border-radius:12px;border:1.5px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);cursor:pointer;opacity:.55;font-size:11.5px;transition:.14s}
.evt-pk.on{opacity:1;border-color:#ffd166;background:rgba(255,209,102,.14)}
.evt-pk .por{width:48px;height:48px}
.evt-simpanel{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;border-radius:16px;background:rgba(255,255,255,.05);border:1.5px solid rgba(255,255,255,.14)}
.evt-simpanel.rdy{background:linear-gradient(135deg,rgba(56,229,140,.14),rgba(255,209,102,.08));border-color:rgba(56,229,140,.5)}
.evt-simpanel b{display:block;font-size:14.5px;color:#fff}
.evt-simpanel small{display:block;font-size:12px;color:var(--muted)}
.evt-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
@media(max-width:860px){.evt-detail{grid-template-columns:1fr}.evt-nav-btn{display:none}.evt-card{flex:0 0 265px;min-height:400px}}
`;

  /* ---------- rendu de l'écran Événements ---------- */
  function vue() {
    const nav = _('nav'), pic = _('pic'), byId = _('byId'), SV = _('SV'), pOwn = _('pOwn');
    if (st.sel) return vueDetail();

    const list = EVENTS.filter(e => st.tab === 'all' || e.cat === st.tab)
      .sort((a, b) => (cycleInfo(b).open ? 1 : 0) - (cycleInfo(a).open ? 1 : 0));

    const cards = list.map(ev => {
      const ci = cycleInfo(ev);
      const req = ev.reqEl ? EL_META[ev.reqEl] : null;
      const foe = ev.foeEl !== 'mix' ? EL_META[ev.foeEl] : null;
      const tr = triesLeft(ev);
      const legC = ev.legId ? byId(ev.legId) : null;
      let totStars = 0, simReady = 0;
      for (let i = 0; i < ev.tiers; i++) { const s = getStars(ev.id, i); totStars += s; if (s === 3) simReady++; }
      const maxStars = ev.tiers * 3;
      const pct = Math.round((totStars / maxStars) * 100);
      const dots = Array.from({ length: ev.tries }, (_, i) => `<i class="${i < tr ? 'on' : ''}"></i>`).join('');
      const maxIdx = ev.tiers - 1;
      const rewSummary = ev.kind === 'gold'
        ? `🪙 ${TIER_GOLD[0].toLocaleString('fr-FR')} → ${TIER_GOLD[maxIdx].toLocaleString('fr-FR')} or`
        : ev.kind === 'gear'
          ? `🛡️ 1–3 équipements · ⚙️ ${TIER_STEEL[maxIdx]} acier`
          : ev.kind === 'el_shards'
            ? `✨ ${TIER_SHARDS[0]} → ${TIER_SHARDS[maxIdx]} éclats ${req ? req.n : ''}`
            : `👑 ${TIER_LEG[0]} → ${TIER_LEG[maxIdx]} éclats ${legC ? legC.name : 'Légendaire'}`;
      return `<button class="evt-card${ci.open ? '' : ' closed'}" style="--ec:${ev.col}" data-x="evt:open:${ev.id}">
        <div class="evt-hero">
          <div class="evt-hero-top">
            <span class="evt-pill ${ci.open ? 'open' : 'wait'}">${ci.open ? `● Actif · ${ci.remTxt}` : `⏳ ${ci.remTxt}`}</span>
            ${ci.open ? `<span class="evt-pill"><span class="evt-dots">${dots}</span>${tr}/${ev.tries}</span>` : `<span class="evt-pill">Cycle ${ev.cycle}j</span>`}
          </div>
          <div class="evt-hero-art">${legC ? pic(legC) : ev.ico}</div>
        </div>
        <div class="evt-body">
          <div>
            <h3>${ev.name}</h3>
            <p class="evt-sub">${ev.sub}</p>
          </div>
          <div class="evt-card-rew">
            <span>${rewSummary}</span>
            ${simReady > 0 ? `<span class="sim">⚡ Sim ×${simReady}</span>` : ''}
          </div>
          <div class="evt-meta">
            ${req ? `<span class="evt-pill req">Équipe : ${req.ico} ${req.n}</span>` : `<span class="evt-pill">Équipe libre</span>`}
            ${foe ? `<span class="evt-pill">vs ${foe.ico} ${foe.n}</span>` : `<span class="evt-pill">vs Mixte</span>`}
          </div>
          <div class="evt-prog">
            <div class="evt-prog-row"><span>${ev.tiers} paliers · Cycle ${ev.cycle}j</span><b>★ ${totStars}/${maxStars}</b></div>
            <div class="evt-pbar"><i style="width:${pct}%"></i></div>
          </div>
          <div class="evt-cta">${ci.open ? (tr > 0 ? `⚔️ Jouer (${tr} essai${tr > 1 ? 's' : ''})` : 'Essais épuisés (voir)') : 'Voir les paliers'}</div>
        </div>
      </button>`;
    }).join('');

    return nav('Événements') + `<main class="evt-pg">
      <p class="lead" style="margin:4px 0 12px">Fais défiler de gauche à droite pour choisir ton épreuve. Finis un palier <b>★★★ sans perdre aucun dragon</b> pour débloquer la <b>⚡ Simulation</b> !</p>
      ${st.toast ? `<p class="note bad">${st.toast}</p>` : ''}
      <div class="evt-tabs">
        <button class="chip${st.tab === 'all' ? ' on' : ''}" data-x="evt:tab:all">Tous (${EVENTS.length})</button>
        <button class="chip${st.tab === 'res' ? ' on' : ''}" data-x="evt:tab:res">🪙 Or & Équipements</button>
        <button class="chip${st.tab === 'el' ? ' on' : ''}" data-x="evt:tab:el">🔥 Éclats Élémentaires</button>
        <button class="chip${st.tab === 'leg' ? ' on' : ''}" data-x="evt:tab:leg">👑 Épreuves Légendaires</button>
      </div>
      <div class="evt-rail-wrap">
        <button class="evt-nav-btn l" data-x="evt:scroll:-1" aria-label="Défiler à gauche">‹</button>
        <div id="evt-rail" class="evt-rail" onwheel="if(Math.abs(event.deltaY)>Math.abs(event.deltaX)){this.scrollLeft+=event.deltaY;event.preventDefault();}">${cards}</div>
        <button class="evt-nav-btn r" data-x="evt:scroll:1" aria-label="Défiler à droite">›</button>
      </div>
    </main>`;
  }

  function vueDetail() {
    const nav = _('nav'), pic = _('pic'), byId = _('byId'), SV = _('SV'), pOwn = _('pOwn');
    const ev = EVENTS.find(e => e.id === st.sel);
    if (!ev) { st.sel = null; return vue(); }
    const ci = cycleInfo(ev);
    const tIdx = Math.max(0, Math.min(ev.tiers - 1, st.tier | 0));
    const tr = triesLeft(ev);
    const stars = getStars(ev.id, tIdx);
    const pv = tierRewardPreview(ev, tIdx);
    const first = isFirst(ev.id, tIdx);
    const req = ev.reqEl ? EL_META[ev.reqEl] : null;
    const foe = ev.foeEl !== 'mix' ? EL_META[ev.foeEl] : null;
    const elig = eligibleIds(ev.reqEl);
    const team = getTeam(ev);
    const foes = buildFoes(ev, tIdx);
    const teamPwr = team.reduce((a, id) => a + pOwn(id), 0);

    const legC = ev.legId ? byId(ev.legId) : null;
    const dots = Array.from({ length: ev.tries }, (_, i) => `<i class="${i < tr ? 'on' : ''}"></i>`).join('');

    const tiersHtml = Array.from({ length: ev.tiers }, (_, i) => {
      const s = getStars(ev.id, i);
      const stTxt = s ? ('★'.repeat(s) + '☆'.repeat(3 - s)) : '☆☆☆';
      const tpv = tierRewardPreview(ev, i);
      const miniRew = ev.kind === 'gold' ? `+${tpv.gold.toLocaleString('fr-FR')} or`
        : ev.kind === 'gear' ? `${tpv.gearN} équip. · ${tpv.steel} acier`
          : ev.kind === 'el_shards' ? `+${tpv.shards} éclats`
            : `+${tpv.legShards} éclats`;
      return `<button class="evt-tier${i === tIdx ? ' on' : ''}" data-x="evt:tier:${i}">
        <div><b>Palier ${ROMAN[i]}</b><small>Niv. ${TIER_LVL[i]} · ${miniRew}</small></div>
        <div class="evt-tier-r"><span class="evt-stars">${stTxt}</span>${s === 3 ? '<span class="evt-simtag">⚡ SIM</span>' : ''}</div>
      </button>`;
    }).join('');

    const rewCards = [];
    if (pv.legShards) {
      rewCards.push(`<div class="evt-rewcard">${legC ? pic(legC) : '<span class="ri">👑</span>'}<div><b>+${pv.legShards} éclats</b><small>${legC ? legC.name + ' (Lég.)' : 'Légendaire'}</small></div></div>`);
    }
    if (pv.shards) {
      rewCards.push(`<div class="evt-rewcard"><span class="ri">${req ? req.ico : '✨'}</span><div><b>+${pv.shards} éclats</b><small>Dragons ${req ? req.n : ''}</small></div></div>`);
    }
    if (pv.gearN) {
      rewCards.push(`<div class="evt-rewcard"><span class="ri">🛡️</span><div><b>+${pv.gearN} équipement${pv.gearN > 1 ? 's' : ''}</b><small>Rareté palier ${ROMAN[tIdx]}</small></div></div>`);
    }
    if (pv.gold) {
      rewCards.push(`<div class="evt-rewcard"><span class="ri">🪙</span><div><b>+${pv.gold.toLocaleString('fr-FR')} or</b><small>Pièces d’or</small></div></div>`);
    }
    if (pv.steel) {
      rewCards.push(`<div class="evt-rewcard"><span class="ri">⚙️</span><div><b>+${pv.steel} acier</b><small>Pour la forge</small></div></div>`);
    }
    if (pv.gems) {
      rewCards.push(`<div class="evt-rewcard"><span class="ri">💎</span><div><b>+${pv.gems} gemmes</b><small>${first ? 'Bonus 1re victoire' : 'Bonus palier'}</small></div></div>`);
    }

    const foesHtml = foes.map(f => {
      const c = byId(f.id);
      return c ? `<div class="foe${f.boss ? ' big' : ''}">${pic(c)}<b>${c.name}</b><small>Niv. ${f.l}</small></div>` : '';
    }).join('');

    const picksHtml = elig.length ? elig.slice(0, 18).map(id => {
      const c = byId(id), on = team.includes(id), o = SV.owned[id];
      return `<button class="evt-pk${on ? ' on' : ''}" data-x="evt:pick:${id}">${pic(c)}<b>${c.name}</b><small>Niv. ${o.l}</small></button>`;
    }).join('') : `<p class="note bad">Tu ne possèdes encore aucun dragon ${req ? req.n : ''}.</p>`;

    let simOverlay = '';
    if (st.simLoot) {
      const sc = st.simLoot.count || 1;
      simOverlay = `<div class="end on"><div class="endbox t0">
        <h2>⚡ Simulation ×${sc} réussie</h2>
        <p>${st.simLoot.ev.name} — Palier ${ROMAN[st.simLoot.tIdx]} · <b>${triesLeft(ev)}/${ev.tries} essais restants</b></p>
        <div class="loot">${lootHtml(st.simLoot.loot)}</div>
        <div class="rowb">
          ${triesLeft(ev) > 0 ? `<button class="btn" data-x="evt:sim:${ev.id}:${tIdx}:1">⚡ Simuler encore (${triesLeft(ev)})</button>` : ''}
          <button class="btn big" data-x="evt:closeSim">Fermer</button>
        </div>
      </div></div>`;
    }

    return nav(ev.name) + `<main class="evt-pg">
      <div style="margin-bottom:12px"><button class="btn ghost" data-x="evt:back">← Toutes les épreuves</button></div>
      <div class="evt-banner" style="--ec:${ev.col}">
        <div class="evt-b-left">
          <div class="evt-b-art">${legC ? pic(legC) : ev.ico}</div>
          <div>
            <h2>${ev.name}</h2>
            <p>${ev.sub}</p>
            <div class="evt-meta" style="margin-top:6px">
              <span class="evt-pill ${ci.open ? 'open' : 'wait'}">${ci.open ? `● Actif · ${ci.remTxt}` : `⏳ Revient dans ${ci.remTxt}`}</span>
              ${req ? `<span class="evt-pill req" style="--ec:${ev.col}">Équipe : ${req.ico} ${req.n}</span>` : `<span class="evt-pill">Équipe libre</span>`}
              ${foe ? `<span class="evt-pill">vs ${foe.ico} ${foe.n}</span>` : ''}
            </div>
          </div>
        </div>
        <div class="evt-tries-box">
          <span class="evt-dots">${dots}</span>
          <div><b>${tr} / ${ev.tries} essais</b><small>Restants sur ce cycle (${ev.cycle}j)</small></div>
        </div>
      </div>
      ${st.toast ? `<p class="note bad">${st.toast}</p>` : ''}
      <div class="evt-detail">
        <div class="evt-tiers">${tiersHtml}</div>
        <div class="evt-box">
          <div>
            <h3 style="margin:0 0 10px">Récompenses — Palier ${ROMAN[tIdx]}${first ? '<span class="evt-first-tag">+50 % 1RE VICTOIRE</span>' : ''}</h3>
            <div class="evt-rewgrid">${rewCards.join('')}</div>
          </div>
          <div class="evt-simpanel${stars === 3 ? ' rdy' : ''}">
            <div>
              <b>${stars === 3 ? '⚡ Simulation débloquée (★★★)' : '🔒 Simulation verrouillée'}</b>
              <small>${stars === 3 ? `Récupère instantanément les récompenses · ${tr}/${ev.tries} essais restants` : 'Termine ce palier sans perdre aucun dragon (3★) pour débloquer la simulation'}</small>
            </div>
            <div class="evt-actions">
              <button class="btn${stars === 3 ? '' : ' ghost'}" data-x="evt:sim:${ev.id}:${tIdx}:1"${ci.open && tr > 0 && stars === 3 ? '' : ' disabled'}>⚡ Simuler ×1</button>
              ${stars === 3 && tr > 1 && ci.open ? `<button class="btn" data-x="evt:sim:${ev.id}:${tIdx}:${tr}">⚡ Tout simuler (×${tr})</button>` : ''}
            </div>
          </div>
          <div>
            <h3 style="margin:0 0 8px">Adversaires (niv. ${TIER_LVL[tIdx]})</h3>
            <div class="foes">${foesHtml}</div>
          </div>
          <div>
            <h3 style="margin:0 0 8px">Ton équipe ${req ? req.n : ''} (${team.length}/5 · puissance ${teamPwr.toLocaleString('fr-FR')})</h3>
            <div class="evt-picks">${picksHtml}</div>
          </div>
          <div class="evt-actions">
            <button class="btn big" data-x="evt:go:${ev.id}:${tIdx}"${ci.open && tr > 0 && team.length ? '' : ' disabled'}>⚔️ Combattre · Palier ${ROMAN[tIdx]} (${tr}/${ev.tries})</button>
          </div>
        </div>
      </div>
      ${simOverlay}
    </main>`;
  }

  function x(rest) {
    st.toast = '';
    const p = rest.split(':'), a = p[0];
    if (a === 'tab') { st.tab = p[1] || 'all'; return _('render')(); }
    if (a === 'open') { st.sel = p[1]; st.tier = 0; st.simLoot = null; return _('render')(); }
    if (a === 'back') { st.sel = null; st.simLoot = null; return _('render')(); }
    if (a === 'tier') { st.tier = parseInt(p[1], 10) || 0; return _('render')(); }
    if (a === 'pick') { const ev = EVENTS.find(e => e.id === st.sel); if (ev) toggleMember(ev, p[1]); return; }
    if (a === 'go') return launch(p[1], parseInt(p[2], 10) || 0);
    if (a === 'sim') return simulate(p[1], parseInt(p[2], 10) || 0, parseInt(p[3], 10) || 1);
    if (a === 'closeSim') { st.simLoot = null; return _('render')(); }
    if (a === 'scroll') {
      const rail = document.getElementById('evt-rail');
      if (rail) rail.scrollBy({ left: (parseInt(p[1], 10) || 1) * 320, behavior: 'smooth' });
      return;
    }
  }

  function init(ev) {
    EV = ev;
    if (!document.getElementById('evt-css')) {
      const s = document.createElement('style'); s.id = 'evt-css'; s.textContent = CSS; document.head.appendChild(s);
    }
  }

  window.Evenements = { init, vue, x, fin, finBox, activeCount, EVENTS };
})();
