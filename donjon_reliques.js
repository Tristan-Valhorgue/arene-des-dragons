/* Arène des Dragons — Reliques Exclusives des 10 Boss du Donjon (v175).
   - 10 Reliques uniques droppées uniquement sur chacun des 10 Boss du Donjon (garantie au 1er kill + améliorable Tier I -> II -> III).
   - Équipables sur n'importe quel dragon du joueur (1 relique par dragon, 1 dragon par relique) via la modale "Reliques du Donjon".
   - Bonus de stats réels + passifs de combat actifs (résurrection, renvoi, poison, dispel crit, régénération, brûlure, jauge départ, esquive, vol de vie, +25 % Ultime). */
(function () {
  'use strict';
  let EV = null;
  const _ = c => EV ? EV(c) : null;

  const relImg = (id, cls = 'lg') => `<img class="rpg-ic ${cls}" src="img/icons/${id}.webp?v=296" alt="" loading="lazy" draggable="false">`;

  const RELICS = [
    { id: 'rel_valkor',    boss: 'dj_valkor',    ico: relImg('rel_valkor', 'sm'),    col: '#c084fc', n: 'Phylactère de Valkor',    stat: { atkP: 0.15 }, d: '+{15} % ATQ · Dans le Donjon, 1 fois par combat : revient à la vie avec {35} % de ses PV et +50 % de jauge de tour.' },
    { id: 'rel_glaciaris', boss: 'dj_glaciaris', ico: relImg('rel_glaciaris', 'sm'), col: '#38bdf8', n: 'Carapace de Glaciaris',   stat: { defP: 0.18 }, d: '+{18} % DÉF · Dans le Donjon, après le tour de chaque ennemi : 55 % de chances de lui infliger {28} % de l’ATQ du porteur et −10 % de jauge de tour.' },
    { id: 'rel_mycora',    boss: 'dj_mycora',    ico: relImg('rel_mycora', 'sm'),    col: '#4ade80', n: 'Spore-Mère de Mycora',    stat: { hpP:  0.15 }, d: '+{15} % PV · Dans le Donjon, à la fin du tour du porteur : 50 % de chances d’empoisonner le premier ennemi encore debout (2 tours) ; le porteur inflige +{20} % de dégâts aux ennemis empoisonnés.' },
    { id: 'rel_malefor',   boss: 'dj_malefor',   ico: relImg('rel_malefor', 'sm'),   col: '#ffd166', n: 'Lame de Maléfor',         stat: { crit: 0.12 }, d: '+{12} % Crit · Dans le Donjon, à la fin du tour du porteur : 35 % de chances de retirer les bonus et la Protection du premier ennemi encore debout, et de gagner +15 % de jauge de tour.' },
    { id: 'rel_thalassor', boss: 'dj_thalassor', ico: relImg('rel_thalassor', 'sm'), col: '#2dd4bf', n: 'Écaille de Thalassor',    stat: { hpP:  0.14 }, d: '+{14} % PV · Dans le Donjon, à la fin de chaque tour du porteur : il récupère {7} % de ses PV max.' },
    { id: 'rel_vulkrag',   boss: 'dj_vulkrag',   ico: relImg('rel_vulkrag', 'sm'),   col: '#ff6a2a', n: 'Cœur de Vulkrag',         stat: { atkP: 0.18 }, d: '+{18} % ATQ · Dans le Donjon, à la fin du tour du porteur : 50 % de chances de brûler le premier ennemi encore debout (2 tours) ; le porteur inflige +{18} % de dégâts aux ennemis brûlés.' },
    { id: 'rel_chronovex', boss: 'dj_chronovex', ico: relImg('rel_chronovex', 'sm'), col: '#818cf8', n: 'Sablier de Chronovex',    stat: { spd:  14   }, d: '+{14e} VIT · Démarre le combat avec +{30e} % jauge de tour et +{15e} énergie.' },
    { id: 'rel_nyxaroth',  boss: 'dj_nyxaroth',  ico: relImg('rel_nyxaroth', 'sm'),  col: '#a855f7', n: 'Voile de Nyxaroth',       stat: { evade: 0.10 }, d: '+{10} % Esquive (45 % au plus) · Dans le Donjon : les coups critiques du porteur infligent +{20} % de dégâts, et chaque esquive lui donne +{15e} % de jauge de tour.' },
    { id: 'rel_sylvanok',  boss: 'dj_sylvanok',  ico: relImg('rel_sylvanok', 'sm'),  col: '#22c55e', n: 'Graine de Sylvanok',      stat: { hpP:  0.16 }, d: '+{16} % PV · Dans le Donjon, à la fin de chaque tour du porteur : il récupère {6} % de ses PV max.' },
    { id: 'rel_abysmalis', boss: 'dj_abysmalis', ico: relImg('rel_abysmalis', 'sm'), col: '#ff3a6a', n: 'Couronne d’Abysmalis',    stat: { atkP: 0.15, hpP: 0.15, spd: 10 }, d: '+{15} % ATQ et PV · +{10e} VIT · Dans le Donjon : l’ultime du porteur inflige +{25} % de dégâts.' }
  ];

  const byId = id => RELICS.find(r => r.id === id) || null;
  const byBoss = bid => RELICS.find(r => r.boss === bid) || null;

  function ensureSV() {
    const SV = _('SV');
    if (!SV) return { own: {}, eq: {} };
    if (!SV.djRel || typeof SV.djRel !== 'object') SV.djRel = { own: {}, eq: {} };
    if (!SV.djRel.own) SV.djRel.own = {}; // { rel_id: tier (1..3) }
    if (!SV.djRel.eq) SV.djRel.eq = {};   // { dragon_id: rel_id }
    return SV.djRel;
  }

  function tierMul(tier) { return tier >= 3 ? 1.5 : tier === 2 ? 1.25 : 1.0; }
  /* description au Tier donné : {n} grandit avec le Tier, {ne} aussi mais arrondi à l'entier comme dans le combat ; les autres chiffres sont fixes */
  const texte = (r, tier) => r.d.replace(/\{(\d+)(e?)\}/g, (m, n, e) => { const v = n * tierMul(tier); return e ? Math.round(v) : v.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) });

  /* Attribution d'une Relique après victoire sur un Boss du Donjon */
  function grantFromBoss(bossId, djTier, first) {
    const rel = byBoss(bossId);
    if (!rel) return null;
    const st = ensureSV();
    const cur = st.own[rel.id] | 0;
    const dropTier = Math.max(1, Math.min(3, djTier | 0));
    // Garanti au 1er kill ou si on passe à un Tier supérieur ; 30 % en farm pour upgrade
    if (first || cur < dropTier || (cur < 3 && Math.random() < 0.30)) {
      const nextTier = Math.min(3, Math.max(cur, dropTier));
      if (nextTier > cur || cur === 0) {
        st.own[rel.id] = nextTier;
        try { if (window.DonjonAudio) DonjonAudio.sfx('relic'); } catch (e) { }
        return { rel, tier: nextTier, upgraded: cur > 0 };
      }
    }
    return null;
  }

  /* Application des stats + effets de départ en combat sur tous les dragons alliés */
  function onBattleStart(G) {
    if (!G || !G.units || G.mode === 'pvp' || G.gcoop) return;
    const st = ensureSV();
    G.units.filter(u => u.team === 0 && !u.dead).forEach(u => {
      if (u._rel) return;
      const rid = st.eq[u.tpl.id];
      if (!rid || !st.own[rid]) return;
      const rel = byId(rid);
      if (!rel) return;
      const tier = st.own[rid] | 0;
      const mul = tierMul(tier);
      u._rel = { id: rid, tier, mul, revived: 0 };
      const s = rel.stat || {};
      if (s.hpP) { const add = Math.round(u.max * s.hpP * mul); u.max += add; u.hp += add; }
      if (s.atkP) u.atk = Math.round(u.atk * (1 + s.atkP * mul));
      if (s.defP || s.spd || s.crit || s.evade) {
        const clone = Object.create(u.tpl);
        if (s.defP) clone.def = Math.round((u.tpl.def || 40) * (1 + s.defP * mul));
        if (s.spd) clone.spd = Math.round((u.tpl.spd || 100) + s.spd * mul);
        if (s.crit) clone.crit = Math.min(0.85, (u.tpl.crit || 0.1) + s.crit * mul);
        if (s.evade) clone.evade = Math.min(0.45, (u.tpl.evade || 0) + s.evade * mul);
        u.tpl = clone;
      }
      if (rid === 'rel_chronovex') {
        u.tm = Math.min(95, (u.tm || 0) + Math.round(30 * mul));
        u.en = Math.min(100, (u.en || 0) + Math.round(15 * mul));
      }
    });
  }

  /* Effets passifs en fin de tour (régénération Thalassor, résurrection Valkor, vol de vie Sylvanok, poison/brûlure, etc.) */
  function onEndTurn(actor) {
    const G = _('G');
    if (!G || G.over || !G.units || G.mode === 'pvp' || G.gcoop) return;
    const heal = _('heal'), addEff = _('addEff'), pop = _('pop'), log = _('log'), dmg = _('dmg'), dispel = _('dispel');

    // 1. Vérifier résurrection du Phylactère de Valkor si un porteur vient de tomber !
    G.units.filter(u => u.team === 0 && u.dead && u._rel && u._rel.id === 'rel_valkor' && !u._rel.revived).forEach(u => {
      u._rel.revived = 1;
      u.dead = false;
      u.hp = Math.max(1, Math.round(u.max * Math.min(0.60, 0.35 * u._rel.mul)));
      u.tm = Math.min(95, (u.tm || 0) + 50);
      u.eff = [];
      if (u.m && u.m.outer) u.m.outer.visible = true;
      pop(u, '💀 PHYLACTÈRE !', 'heal');
      log(`<b style="color:#c084fc">💀 Le Phylactère de Valkor ressuscite ${u.tpl.name} !</b>`);
      try { if (window.DonjonAudio) DonjonAudio.sfx('revive'); } catch (e) { }
    });

    if (!actor || actor.dead) return;
    // 2. Effets quand un porteur allié agit
    if (actor.team === 0 && actor._rel) {
      const rid = actor._rel.id, mul = actor._rel.mul;
      const foes = G.units.filter(x => x.team === 1 && !x.dead);
      const tgt = foes[0];
      if (rid === 'rel_thalassor') {
        heal(actor, 0.07 * mul);
      } else if (rid === 'rel_mycora' && tgt && Math.random() < 0.5) {
        addEff(tgt, 'scandal', 2);
      } else if (rid === 'rel_vulkrag' && tgt && Math.random() < 0.5) {
        addEff(tgt, 'burn', 2);
      } else if (rid === 'rel_sylvanok') {
        heal(actor, 0.06 * mul);
      } else if (rid === 'rel_malefor' && tgt && Math.random() < 0.35) {
        dispel(tgt); actor.tm = Math.min(95, (actor.tm || 0) + 15);
      }
    }
    // 3. Carapace de Glaciaris : renvoie une partie des dégâts quand un ennemi frappe
    if (actor.team === 1 && !actor.dead) {
      const refl = G.units.find(u => u.team === 0 && !u.dead && u._rel && u._rel.id === 'rel_glaciaris');
      if (refl && Math.random() < 0.55) {
        dmg(actor, Math.round(refl.atk * 0.28 * refl._rel.mul), false, 'carapace');
        actor.tm = Math.max(0, (actor.tm || 0) - 10);
      }
    }
  }

  /* Effets au moment d'un coup (v262). Dans le Donjon seulement, comme les autres effets spéciaux (COUP_PARTOUT = true
     pour les ouvrir à tous les combats contre l'ordinateur). Appelé par hit() d'index.html quand l'attaquant porte une
     relique : renvoie le multiplicateur de dégâts de ce coup. Aucun tirage au sort ici. Chiffres du Tier I, × mul ensuite. */
  const COUP_PARTOUT = false;
  const COUP = { ult: 0.25, poison: 0.20, brulure: 0.18, critique: 0.20, jauge: 15 };
  function ici(G) { return !!G && !G.over && G.mode !== 'pvp' && !G.gcoop && (COUP_PARTOUT || G.kind === 'dj'); }
  function coup(u, t, crit) {
    try {
      const G = _('G');
      if (!ici(G) || !u || !u._rel || !t || u.team !== 0) return 1;
      const rid = u._rel.id, mul = u._rel.mul || 1, has = _('has');
      if (rid === 'rel_abysmalis') return G.inUlt && G.active === u ? 1 + COUP.ult * mul : 1;
      if (rid === 'rel_mycora') return has(t, 'scandal') ? 1 + COUP.poison * mul : 1;
      if (rid === 'rel_vulkrag') return has(t, 'burn') ? 1 + COUP.brulure * mul : 1;
      if (rid === 'rel_nyxaroth') return crit ? 1 + COUP.critique * mul : 1;
    } catch (e) { }
    return 1;
  }
  /* Voile de Nyxaroth : chaque esquive du porteur lui donne de la jauge de tour */
  function esquive(t) {
    try {
      const G = _('G');
      if (!ici(G) || !t || t.dead || !t._rel || t._rel.id !== 'rel_nyxaroth') return;
      t.tm = Math.min(95, (t.tm || 0) + Math.round(COUP.jauge * (t._rel.mul || 1)));
      _('log')(`<b style="color:#a855f7">🗡️ Voile de Nyxaroth</b> : ${t.tpl.name} gagne de la jauge de tour.`);
    } catch (e) { }
  }

  /* ==================== MODALE D'ÉQUIPEMENT DES RELIQUES ==================== */
  function injectCSS() {
    if (document.getElementById('djrel-css')) return;
    const s = document.createElement('style');
    s.id = 'djrel-css';
    s.textContent = `
.djrel-btn{display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:999px;cursor:pointer;
  background:linear-gradient(135deg,rgba(255,209,102,.22),rgba(168,85,247,.25));border:1.5px solid rgba(255,209,102,.65);
  color:#fff6dc;font:800 12px Inter,system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.4)}
.djrel-btn:hover{transform:scale(1.04)}
.djrel-ov{position:fixed;inset:0;z-index:99990;background:rgba(7,4,18,.82);backdrop-filter:blur(7px);display:flex;align-items:center;justify-content:center;padding:16px}
.djrel-box{width:min(860px,100%);max-height:88vh;overflow:auto;background:linear-gradient(180deg,#1a1033,#0e081f);border:1.5px solid rgba(255,209,102,.5);
  border-radius:18px;padding:18px 20px;color:#f4eeff;box-shadow:0 20px 60px rgba(0,0,0,.75);font-family:Inter,system-ui,sans-serif}
html.rot .djrel-box{max-height:calc(var(--zh)*.88)}
.djrel-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
.djrel-top h2{margin:0;font:400 24px Anton,sans-serif;color:#ffd166;letter-spacing:.4px}
.djrel-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(245px,1fr));gap:10px}
.djrel-card{padding:11px 12px;border-radius:13px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.12);display:flex;flex-direction:column;gap:6px}
.djrel-card.own{border-color:color-mix(in srgb,var(--rc,#ffd166) 65%,transparent);background:color-mix(in srgb,var(--rc,#ffd166) 8%,rgba(18,10,36,.85))}
.djrel-card.lock{opacity:.58}
.djrel-hd{display:flex;align-items:center;gap:8px}
.djrel-ico{width:46px;height:46px;flex:none;display:flex;align-items:center;justify-content:center;border-radius:11px;overflow:hidden;background:rgba(0,0,0,.45);border:1.5px solid color-mix(in srgb,var(--rc,#ffd166) 65%,rgba(255,255,255,.2));box-shadow:0 3px 10px rgba(0,0,0,.5)}
.djrel-ico img{width:100%;height:100%;object-fit:cover;display:block;border-radius:0;box-shadow:none}
.djrel-nm{font:800 13px/1.2 Inter,sans-serif;color:#fff}
.djrel-sub{font:700 10.5px Inter,sans-serif;color:var(--rc,#ffd166)}
.djrel-desc{font-size:11.5px;line-height:1.35;color:#d9d0f0}
.djrel-sel{width:100%;padding:6px 8px;border-radius:8px;background:#130b26;color:#fff;border:1px solid rgba(255,255,255,.2);font:700 11.5px Inter,sans-serif}
.djrel-tag{margin-top:4px;padding:4px 8px;border-radius:8px;font-size:10.8px;background:rgba(255,209,102,.10);border:1px solid rgba(255,209,102,.38);color:#ffefc2}
`;
    document.head.appendChild(s);
  }

  function openModal() {
    injectCSS();
    const old = document.getElementById('djrel-ov');
    if (old) old.remove();
    const st = ensureSV(), SV = _('SV'), byDragon = _('byId');
    const ownedDragons = Object.keys((SV && SV.owned) || {}).map(id => byDragon(id)).filter(Boolean);
    const ownedCount = Object.keys(st.own).length;

    const cards = RELICS.map(r => {
      const tier = st.own[r.id] | 0;
      const holderId = Object.keys(st.eq).find(did => st.eq[did] === r.id) || '';
      const opts = `<option value="">— Non équipée —</option>` + ownedDragons.map(d =>
        `<option value="${d.id}"${holderId === d.id ? ' selected' : ''}>${d.name}</option>`
      ).join('');
      const bTpl = byDragon(r.boss);
      return `<div class="djrel-card ${tier ? 'own' : 'lock'}" style="--rc:${r.col}">
        <div class="djrel-hd">
          <div class="djrel-ico">${relImg(r.id, 'lg')}</div>
          <div>
            <div class="djrel-nm">${r.n}</div>
            <div class="djrel-sub">${tier ? `Débloquée · Tier ${'I'.repeat(tier)} (×${String(tierMul(tier)).replace('.', ',')})` : `Butin : ${r.boss === 'dj_abysmalis' ? 'Écho d’Abysmalis' : bTpl ? bTpl.name.split(',')[0] : r.boss}`}</div>
          </div>
        </div>
        <div class="djrel-desc">${texte(r, tier)}</div>
        ${tier ? `<select class="djrel-sel" data-relid="${r.id}">${opts}</select>` : ''}
      </div>`;
    }).join('');

    const ov = document.createElement('div');
    ov.id = 'djrel-ov'; ov.className = 'djrel-ov';
    ov.innerHTML = `<div class="djrel-box">
      <div class="djrel-top">
        <h2>${relImg('rel_abysmalis', 'md')} Reliques du Donjon (${ownedCount}/10)</h2>
        <button class="btn ghost" type="button" id="djrel-x">Fermer</button>
      </div>
      <p style="margin:0 0 12px;font-size:12.5px;color:#cfc4eb">Chaque boss du Donjon donne sa <b>relique unique</b> à ta première victoire ; le battre aux étages 11 à 20, puis 21 à 30, la fait passer au Tier II, puis III (×1,25 puis ×1,5 ; chaque carte montre les chiffres de ton Tier, ou du Tier I si tu ne l’as pas encore). Une relique par dragon : ses bonus de statistiques comptent dans tous tes combats contre l’ordinateur, son effet spécial seulement dans le Donjon.</p>
      <div class="djrel-grid">${cards}</div>
    </div>`;
    ov.querySelector('#djrel-x').onclick = () => ov.remove();
    ov.onclick = e => { if (e.target === ov) ov.remove(); };
    ov.querySelectorAll('.djrel-sel').forEach(sel => {
      sel.onchange = () => {
        const rid = sel.dataset.relid, did = sel.value;
        // Retirer cette relique de tout autre dragon
        Object.keys(st.eq).forEach(k => { if (st.eq[k] === rid) delete st.eq[k]; });
        if (did) st.eq[did] = rid;
        _('save')();
        openModal();
      };
    });
    document.body.appendChild(ov);
  }

  function badgeHtml(bossId) {
    const r = byBoss(bossId);
    if (!r) return '';
    const st = ensureSV(), t = st.own[r.id] | 0;
    return `<div class="djrel-tag">${r.ico} <b>Relique : ${r.n}</b> ${t ? `(Obtenue · Tier ${'I'.repeat(t)})` : '(garantie à la 1re victoire)'} — ${texte(r, t)}</div>`;
  }

  function buttonHtml() {
    const st = ensureSV();
    const n = Object.keys(st.own).length;
    return `<button class="djrel-btn" type="button" onclick="window.DonjonReliques&&DonjonReliques.openModal()">${relImg('rel_abysmalis', 'xs')} Reliques (${n}/10)</button>`;
  }

  function init(ev) {
    EV = ev;
    injectCSS();
  }

  window.DonjonReliques = { init, RELICS, byId, byBoss, grantFromBoss, onBattleStart, onEndTurn, coup, esquive, COUP, openModal, badgeHtml, buttonHtml };
})();
