/* Arène des Dragons — Événements & Épreuves Cycliques (window.Evenements).
   - Rotations automatiques sur cycles variés (5j, 6j, 7j, 10j, 12j) avec compte à rebours réel.
   - 3 catégories : Ressources (Or, Équipements), Éclats Élémentaires (5 éléments), Épreuves Légendaires (5 éléments).
   - Restriction d'équipe par élément (ex. équipe Eau pour les éclats du Légendaire Eau contre ennemis Feu).
   - 6 à 7 paliers de puissance exponentielle + récompenses exponentielles + bonus 1re victoire.
   - Système 1★ / 2★ / 3★ (3★ = victoire sans perdre aucun dragon) -> débloque la Simulation instantanée ! */
(function () {
  'use strict';
  let EV = null;
  const calendrier = window.SaisonsEvenements;
  const _ = c => EV(c);
  const st = { tab: 'all', sel: null, tier: 0, simLoot: null, toast: '' };

  /* ---------- Icônes RPG peintes (img/icons/ & img/shop/) ---------- */
  const eImg = p => `<img class="rpg-ic" style="width:100%;height:100%;border-radius:inherit;vertical-align:0" src="${p}" alt="" loading="lazy" draggable="false">`;
  const SVG_ICO = {
    gold: eImg('img/icons/res_gold.webp?v=296'),
    gear: eImg('img/icons/sh_forge_caisse.webp?v=296'),
    feu: eImg('img/icons/el_feu.webp?v=296'),
    eau: eImg('img/icons/el_eau.webp?v=296'),
    nature: eImg('img/icons/el_nature.webp?v=296'),
    lumiere: eImg('img/icons/el_lumiere.webp?v=296'),
    ombre: eImg('img/icons/el_ombre.webp?v=296'),
    crown: eImg('img/icons/rank_legende.webp?v=296'),
    gem: eImg('img/icons/res_gem.webp?v=296'),
    steel: eImg('img/icons/res_steel.webp?v=296'),
    shield: eImg('img/icons/gear_ecailles.webp?v=296'),
    sim: eImg('img/icons/res_en_camp.webp?v=296'),
    sword: eImg('img/icons/qg_camp.webp?v=296'),
    shards_all: eImg('img/icons/sh_frag_0.webp?v=296')
  };
  const SHARD_PAL = {
    feu:     ['#ff7043', '#ffd166', '#9a1c1c', '#ffedd5'],
    eau:     ['#38bdf8', '#a5f3fc', '#075985', '#e0f2fe'],
    nature:  ['#4ade80', '#bbf7d0', '#166534', '#dcfce7'],
    lumiere: ['#ffd166', '#fff7cc', '#b45309', '#fef9c3'],
    ombre:   ['#c084fc', '#f5d0fe', '#581c87', '#f3e8ff']
  };
  const shardIco = (el, cls = 'eico') => {
    const p = SHARD_PAL[el] || SHARD_PAL.lumiere;
    return `<span class="${cls}"><svg viewBox="0 0 48 48" fill="none"><path d="M12 16l5 9-2 15-6-2-2-13 5-9z" fill="${p[2]}" stroke="${p[3]}" stroke-width="1.6" stroke-linejoin="round"/><path d="M36 16l5 9-2 13-6 2-2-15 5-9z" fill="${p[2]}" stroke="${p[3]}" stroke-width="1.6" stroke-linejoin="round"/><path d="M24 4l10 14-5 24-5 2-5-2-5-24 10-14z" fill="${p[0]}" stroke="${p[3]}" stroke-width="2" stroke-linejoin="round"/><path d="M24 4l10 14-10 6-10-6 10-14z" fill="${p[1]}" opacity=".75"/><path d="M24 8v34" stroke="#fff" stroke-width="1.5" opacity=".6"/></svg></span>`;
  };
  const ico = (k, cls = 'eico') => `<span class="${cls}">${SVG_ICO[k] || SVG_ICO.crown}</span>`;

  const EL_META = {
    feu:     { n: 'Feu',     ico: 'feu',     c: '#ff7043', env: 'volcan',  vs: 'nature' },
    eau:     { n: 'Eau',     ico: 'eau',     c: '#38bdf8', env: 'glacier', vs: 'feu' },
    nature:  { n: 'Nature',  ico: 'nature',  c: '#4ade80', env: 'foret',   vs: 'eau' },
    lumiere: { n: 'Lumière', ico: 'lumiere', c: '#ffd166', env: 'cieux',   vs: 'ombre' },
    ombre:   { n: 'Ombre',   ico: 'ombre',   c: '#c084fc', env: 'nuit',    vs: 'lumiere' }
  };

  /* 12 Épreuves cycliques (calibrées pour avoir toujours plusieurs événements actifs chaque jour) */
  const EVENTS = [
    // --- RESSOURCES ---
    {
      id: 'or', cat: 'res', name: 'Trésor Draconique', sub: 'Pluie d’or exponentielle',
      ico: 'gold', art: 'img/evt_or.webp', col: '#ffd166', cycle: 5, active: 2, offset: 0, tries: 3, tiers: 6,
      reqEl: null, foeEl: 'mix', env: 'cieux', kind: 'gold'
    },
    {
      id: 'equip', cat: 'res', name: 'Forge Ancestrale', sub: 'Modules rares & acier',
      ico: 'gear', art: 'img/evt_forge.webp', col: '#ff9f43', cycle: 7, active: 3, offset: 1, tries: 3, tiers: 6,
      reqEl: null, foeEl: 'feu', env: 'volcan', kind: 'gear'
    },
    // --- ÉCLATS ÉLÉMENTAIRES (1 par élément, 6 paliers) ---
    {
      id: 'sh_feu', cat: 'el', name: 'Creuset de Flammes', sub: 'Éclats de dragons Feu',
      ico: 'feu', art: 'img/evenements/sh_feu.webp', col: '#ff7043', cycle: 5, active: 2, offset: 0, tries: 3, tiers: 6,
      reqEl: 'feu', foeEl: 'nature', env: 'volcan', kind: 'el_shards'
    },
    {
      id: 'sh_eau', cat: 'el', name: 'Marées Abyssales', sub: 'Éclats de dragons Eau',
      ico: 'eau', art: 'img/evenements/sh_eau.webp', col: '#38bdf8', cycle: 5, active: 2, offset: 2, tries: 3, tiers: 6,
      reqEl: 'eau', foeEl: 'feu', env: 'glacier', kind: 'el_shards'
    },
    {
      id: 'sh_nat', cat: 'el', name: 'Sanctuaire Sauvage', sub: 'Éclats de dragons Nature',
      ico: 'nature', art: 'img/evenements/sh_nat.webp', col: '#4ade80', cycle: 6, active: 2, offset: 1, tries: 3, tiers: 6,
      reqEl: 'nature', foeEl: 'eau', env: 'foret', kind: 'el_shards'
    },
    {
      id: 'sh_lum', cat: 'el', name: 'Zénith Solaire', sub: 'Éclats de dragons Lumière',
      ico: 'lumiere', art: 'img/evenements/sh_lum.webp', col: '#ffd166', cycle: 6, active: 2, offset: 3, tries: 3, tiers: 6,
      reqEl: 'lumiere', foeEl: 'ombre', env: 'cieux', kind: 'el_shards'
    },
    {
      id: 'sh_omb', cat: 'el', name: 'Faille de l’Abîme', sub: 'Éclats de dragons Ombre',
      ico: 'ombre', art: 'img/evenements/sh_omb.webp', col: '#c084fc', cycle: 7, active: 3, offset: 0, tries: 3, tiers: 6,
      reqEl: 'ombre', foeEl: 'lumiere', env: 'nuit', kind: 'el_shards'
    },
    // --- ÉPREUVES LÉGENDAIRES ÉLÉMENTAIRES (1 par élément, 7 paliers exponentiels) ---
    {
      id: 'leg_feu', cat: 'leg', name: 'Éveil de Kaldera', sub: 'Éclats légendaires de Feu · Kaldera',
      ico: 'feu', art: 'img/evenements/leg_feu.webp', col: '#ff5722', cycle: 10, active: 3, offset: 0, tries: 3, tiers: 7,
      reqEl: 'feu', foeEl: 'nature', env: 'volcan', kind: 'leg_shards', legId: 'kaldera'
    },
    {
      id: 'leg_eau', cat: 'leg', name: 'Appel du Léviathan', sub: 'Éclats légendaires d’Eau · Léviathan',
      ico: 'eau', art: 'img/evenements/leg_eau.webp', col: '#0ea5e9', cycle: 10, active: 3, offset: 2, tries: 3, tiers: 7,
      reqEl: 'eau', foeEl: 'feu', env: 'glacier', kind: 'leg_shards', legId: 'leviathan'
    },
    {
      id: 'leg_nat', cat: 'leg', name: 'Cœur de Gaïa', sub: 'Éclats légendaires de Nature · Gaïa',
      ico: 'nature', art: 'img/evenements/leg_nat.webp', col: '#22c55e', cycle: 10, active: 3, offset: 4, tries: 3, tiers: 7,
      reqEl: 'nature', foeEl: 'eau', env: 'foret', kind: 'leg_shards', legId: 'gaia'
    },
    {
      id: 'leg_lum', cat: 'leg', name: 'Couronne de Céleste', sub: 'Éclats légendaires de Lumière · Céleste',
      ico: 'lumiere', art: 'img/evenements/leg_lum.webp', col: '#facc15', cycle: 12, active: 3, offset: 6, tries: 3, tiers: 7,
      reqEl: 'lumiere', foeEl: 'ombre', env: 'cieux', kind: 'leg_shards', legId: 'celeste', bonusId: 'solarion'
    },
    {
      id: 'leg_omb', cat: 'leg', name: 'Trône d’Érèbe', sub: 'Éclats légendaires d’Ombre · Érèbe',
      ico: 'ombre', art: 'img/evenements/leg_omb.webp', col: '#a855f7', cycle: 12, active: 3, offset: 8, tries: 3, tiers: 7,
      reqEl: 'ombre', foeEl: 'lumiere', env: 'nuit', kind: 'leg_shards', legId: 'erebe', bonusId: 'noxar'
    }
  ];

  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  // Niveaux ennemis exponentiels réalistes (calibrés sur MAXLVL = 90)
  const TIER_LVL = [12, 24, 38, 54, 70, 82, 92];
  const TIER_GOLD = [1200, 2500, 4800, 8500, 14000, 22000, 32000];
  const TIER_STEEL = [60, 130, 250, 450, 750, 1200, 1900];
  const TIER_SHARDS = [6, 10, 15, 22, 30, 40, 52];
  const TIER_LEG = [4, 7, 10, 15, 21, 28, 38];
  const BONUS_TIER = 3, BONUS_SHARDS = 2; // Palier IV, y compris en simulation et sans majoration de première victoire.
  const SHARD_NOTE = '<small class="evt-sh-note">Au-delà de ta limite du jour, récupère le surplus dans <b>Mes dragons</b>.</small>';

  /* ---------- calendrier & cycles ---------- */
  function cycleInfo(ev) {
    const dayMs = 86400000;
    const now = Date.now();
    // Journée de lancement (18 déc. 2026) : tous les événements ouverts pour fêter la sortie, puis rotation auto !
    const isLaunchDay = new Date(now).toISOString().slice(0, 10) === '2026-12-18';
    // Ancre fixe pour synchroniser les rotations de façon stable
    const epochDay = Math.floor(now / dayMs) - 20790 + (ev.offset || 0);
    const mod = ((epochDay % ev.cycle) + ev.cycle) % ev.cycle;
    const cycleId = Math.floor((epochDay - mod) / ev.cycle);
    const open = isLaunchDay || (mod < ev.active);
    const dayFrac = (now % dayMs) / dayMs;
    const remDays = isLaunchDay && mod >= ev.active ? (1 - dayFrac) : (open ? (ev.active - mod - dayFrac) : (ev.cycle - mod - dayFrac));
    const remSec = Math.max(60, Math.floor(remDays * 86400));
    const d = Math.floor(remSec / 86400), h = Math.floor((remSec % 86400) / 3600);
    const remTxt = d > 0 ? `${d}j ${h}h` : `${Math.max(1, h)}h`;
    return { open, cycleId, remTxt, remSec };
  }

  /* La pastille se base sur les niveaux des dragons admis, plafonnés côté joueur (ennemis de niv. 92 au VII). */
  const nFoes = tIdx => tIdx === 0 ? 3 : tIdx <= 2 ? 4 : 5;
  function palierOk(ev) {
    const SV = _('SV'), byId = _('byId'), own = SV.owned || {}, maxLvl = _('MAXLVL');
    const lv = Object.keys(own).filter(id => { const c = byId(id); return c && !c.npc && (!ev.reqEl || c.el === ev.reqEl); })
      .map(id => own[id].l | 0).sort((a, b) => b - a);
    let r = -1;
    for (let i = 0; i < ev.tiers; i++) if ((lv[nFoes(i) - 1] | 0) >= Math.min(maxLvl, TIER_LVL[i])) r = i;
    return r;
  }
  /* ce qui est neuf dans une épreuve : son cycle en cours + ce palier ; null = rien à y gagner pour l'instant */
  function neuf(ev) {
    const ci = cycleInfo(ev);
    if (!ci.open || triesLeft(ev) <= 0) return null;
    const p = Math.min(palierOk(ev),dernierOuvert(ev));
    return p < 0 ? null : `${ci.cycleId}:${p}`;
  }
  const aVoir = ev => { const n = neuf(ev); return n && (db().vu || {})[ev.id] !== n ? n : null; };
  /* pastille de l'accueil : épreuves nouvelles et à sa portée, pas encore vues */
  function activeCount() {
    try { return EVENTS.filter(aVoir).length + calendrier.nouveaux(); } catch (e) { return 0; }
  }
  /* l'écran a été ouvert : la pastille s'efface */
  function marqueVu() {
    try {
      const L = EVENTS.map(ev => [ev.id, aVoir(ev)]).filter(a => a[1]);
      if (!calendrier.nouveaux(true) && !L.length) return;
      const d = db(); if (!d.vu || typeof d.vu !== 'object') d.vu = {};
      L.forEach(a => { d.vu[a[0]] = a[1]; });
      _('save')();
    } catch (e) { }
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
  // Un palier gagné reste acquis aux rotations suivantes, y compris les anciens records.
  function dernierOuvert(ev) {
    for (let i = ev.tiers - 1; i >= 0; i--) {
      if (getStars(ev.id,i) > 0) return Math.min(i + 1,ev.tiers - 1);
    }
    return 0;
  }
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
    const brut = db().teams[k];
    if (brut && !brut.length) return [];
    const saved = (brut || []).filter(id => elig.includes(id));
    if (saved.length) return saved.slice(0, 5);
    return elig.slice(0, 5);
  }

  function toggleMember(ev, id) {
    const k = ev.reqEl || 'any';
    const cur = getTeam(ev).slice();
    const idx = cur.indexOf(id);
    if (idx >= 0) cur.splice(idx, 1);
    else if (cur.length < 5) cur.push(id);
    else { if (window.EnergieReliques) EnergieReliques.showToast('Ton équipe est complète : retire d’abord un dragon.'); return; }
    db().teams[k] = cur;
    _('save')();
    _('render')();
  }

  function makeLeader(ev, id) {
    const k = ev.reqEl || 'any';
    const cur = getTeam(ev).filter(x => x !== id);
    cur.unshift(id);
    db().teams[k] = cur.slice(0, 5);
    try { _('sfx')('ui'); } catch (e) { }
    _('save')();
    _('render')();
  }

  function autoBest(ev) {
    const k = ev.reqEl || 'any';
    db().teams[k] = eligibleIds(ev.reqEl).slice(0, 5);
    try { _('sfx')('ui'); } catch (e) { }
    _('save')();
    _('render')();
  }

  function clearTeam(ev) {
    const k = ev.reqEl || 'any';
    db().teams[k] = [];
    try { _('sfx')('ui'); } catch (e) { }
    _('save')();
    _('render')();
  }

  /* ---------- construction des ennemis & récompenses ---------- */
  // PV et ATQ en pourcentage, vitesse et énergie en points. mkUnit applique déjà les bonus de base des boss.
  function foeBonus(ev, tIdx) {
    const legendary = ev.cat === 'leg';
    return {
      hp: tIdx * (legendary ? 16 : 12),
      atk: tIdx * (legendary ? 10 : 8),
      speed: Math.max(0, tIdx - 3) * (legendary ? 12 : 8),
      bossEnergy: Math.max(0, tIdx - 2) * 15
    };
  }

  function buildFoes(ev, tIdx, bonus = foeBonus(ev, tIdx)) {
    const R = _('R'), L = TIER_LVL[tIdx];
    const pool = R.filter(c => !c.npc && !c.x && (ev.foeEl === 'mix' || c.el === ev.foeEl));
    const fallback = R.filter(c => !c.npc && !c.x);
    const src = pool.length >= 3 ? pool : fallback;
    const bossPool = src.filter(c => c.rar === 'L' || c.rar === 'E');
    const boss = bossPool[tIdx % Math.max(1, bossPool.length)] || src[0];
    const count = nFoes(tIdx);
    const list = [], used = new Set();
    for (let i = 0; i < count; i++) {
      let c = i === 0 ? boss : src[(tIdx * 3 + i * 2) % src.length];
      if (used.has(c.id)) {
        const alt = src.find(x => !used.has(x.id));
        if (alt) c = alt;
      }
      used.add(c.id);
      list.push({
        id: c.id,
        k: i + 1,
        l: i === 0 ? Math.min(98, Math.round(L * 1.05)) : L,
        s: Math.min(5, Math.floor(tIdx / 1.4) + (i === 0 ? 1 : 0)),
        boss: i === 0 && tIdx >= 2 ? 1 : 0,
        hx: 1 + bonus.hp / 100,
        ax: 1 + bonus.atk / 100,
        g: bonus.speed ? { hp: 0, atk: 0, def: 0, spd: bonus.speed } : 0,
        en0: i === 0 ? bonus.bossEnergy : 0
      });
    }
    return list;
  }

  function tierRewardPreview(ev, tIdx) {
    const first = isFirst(ev.id, tIdx);
    const mult = first ? 1.25 : 1;
    if (ev.kind === 'gold') {
      return { gold: Math.round(TIER_GOLD[tIdx] * mult), gems: first ? (2 + tIdx) : 0, steel: 0, gearN: 0, shards: 0, legShards: 0 };
    }
    if (ev.kind === 'gear') {
      return { gold: Math.round((500 + tIdx * 550) * mult), steel: Math.round(TIER_STEEL[tIdx] * mult), gearN: tIdx >= 4 ? 3 : tIdx >= 2 ? 2 : 1, gems: first ? (2 + tIdx) : 0, shards: 0, legShards: 0 };
    }
    if (ev.kind === 'el_shards') {
      return { gold: Math.round((600 + tIdx * 650) * mult), shards: Math.round(TIER_SHARDS[tIdx] * mult), gems: first ? (3 + tIdx) : 0, steel: 0, gearN: 0, legShards: 0 };
    }
    const bonusShards = ev.bonusId && tIdx >= BONUS_TIER ? BONUS_SHARDS : 0;
    return { gold: Math.round((900 + tIdx * 900) * mult), legShards: Math.round(TIER_LEG[tIdx] * mult), bonusShards, gems: first ? (4 + tIdx * 2) : 0, steel: 0, gearN: 0, shards: 0 };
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
    if (pv.bonusShards) {
      addSh(ev.bonusId, pv.bonusShards);
      loot.shList.push({ id: ev.bonusId, n: pv.bonusShards });
    }

    if (first) db().first[tKey(ev.id, tIdx)] = 1;
    return loot;
  }

  /* ---------- combat & simulation ---------- */
  function launch(evId, tIdx) {
    const ev = EVENTS.find(e => e.id === evId);
    if (!ev || !Number.isInteger(tIdx) || tIdx < 0 || tIdx >= ev.tiers) return;
    if (tIdx > dernierOuvert(ev)) { st.toast = 'Gagne d’abord le palier précédent.'; return _('render')(); }
    if (!cycleInfo(ev).open) { st.toast = 'Cette épreuve n’est pas active aujourd’hui.'; return _('render')(); }
    if (triesLeft(ev) <= 0) { st.toast = 'Tous les gains du cycle ont été obtenus. Reviens au prochain cycle.'; return _('render')(); }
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
    if (!ev || !Number.isInteger(tIdx) || tIdx < 0 || tIdx >= ev.tiers) return;
    if (tIdx > dernierOuvert(ev)) { st.toast = 'Gagne d’abord le palier précédent.'; return _('render')(); }
    if (!cycleInfo(ev).open) { st.toast = 'Épreuve inactive.'; return _('render')(); }
    if (getStars(ev.id, tIdx) < 3) { st.toast = 'Obtiens 3★ (victoire sans perdre de dragon) pour simuler !'; return _('render')(); }
    const avail = triesLeft(ev);
    if (avail <= 0) { st.toast = 'Tous les gains du cycle ont été obtenus.'; return _('render')(); }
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
    st.sel = ev.id;
    st.tier = tIdx;
    st.simLoot = { ev, tIdx, loot: agg, count };
    try { if (!(window.SonMoment && SonMoment.joue('recompense'))) _('sfx')('chest'); } catch (e) { }
    _('save')();
    if (_('S').screen === 'battle') return _('leave')('evt');
    _('render')();
  }

  function fin(win) {
    const G = _('G'), save = _('save');
    if (!G || G.rew) return;
    if (G.saison) return calendrier.fin(G,win);
    const ev = EVENTS.find(e => e.id === G.evtId);
    const tIdx = G.evtTier | 0;
    if (!win || !ev) {
      G.rew = { lost: true, ev, tIdx };
      return save();
    }
    if (triesLeft(ev) <= 0 || tIdx < 0 || tIdx > dernierOuvert(ev)) {
      G.rew = { entrainement: true, ev, tIdx };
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
    if (loot.gems) h += curLt(loot.gems, 'gm', 'gemmes', .08);
    if (loot.steel) h += curLt(loot.steel, 'st', 'acier', .14);
    (loot.gears || []).forEach((g, i) => { h += gearLt(g, .2 + i * .06); });
    (loot.shList || []).forEach((s, i) => {
      const c = byId(s.id);
      if (c) h += `<div class="lt new" style="animation-delay:${(.24 + i * .07).toFixed(2)}s">${pic(c)}<span><b>+${s.n} éclats ${window.deNom ? deNom(c.name) : 'de ' + c.name}</b><small>${c.rar === 'L' ? 'Dragon Légendaire' : 'Éclats élémentaires'}</small></span></div>`;
    });
    return `<div class="loot">${h}</div>${loot.shList && loot.shList.length ? SHARD_NOTE : ''}`;
  }

  function finBox() {
    const G = _('G'), r = G.rew || {}, ev = r.ev;
    if (G.saison) return calendrier.finBox(G);
    if (r.entrainement) return '<div class="endbox t0"><h2>Combat terminé</h2><p>Ce palier ne donne plus de butin pour ce cycle.</p><button class="btn" data-go="evt">Événements</button></div>';
    if (r.lost) {
      return `<div class="endbox t1"><h2>Défaite</h2><p>Améliore ton équipe${ev && ev.reqEl ? ' ' + EL_META[ev.reqEl].n : ''} ou tente un palier inférieur.</p>
        <div class="rowb"><button class="btn big" data-x="evt:go:${ev ? ev.id : ''}:${r.tIdx | 0}">Réessayer</button><button class="btn ghost" data-go="evt">Événements</button></div></div>`;
    }
    const stStr = '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars);
    return `<div class="endbox t0">
      <h2>Victoire · ${stStr}</h2>
      <p>${ev ? ev.name : ''} — Palier ${ROMAN[r.tIdx | 0]}${r.new3 ? ' · <b style="color:#ffd166">Simulation débloquée !</b>' : ''}</p>
      ${lootHtml(r.loot || {})}
      <div class="rowb">
        ${ev && triesLeft(ev) > 0 && r.stars === 3 ? `<button class="btn" data-x="evt:sim:${ev.id}:${r.tIdx | 0}:1">${ico('sim')} Simuler ×1 (${triesLeft(ev)})</button>` : ''}
        ${ev && r.tIdx + 1 < ev.tiers && triesLeft(ev) > 0 ? `<button class="btn big" data-x="evt:go:${ev.id}:${r.tIdx + 1}">Palier ${ROMAN[r.tIdx + 1]}</button>` : ''}
        <button class="btn ghost" data-go="evt">Événements</button>
      </div>
    </div>`;
  }

  /* Affiches et navigation des événements */
  const emblemes = {
    all:'M12 2l3 6 7 4-7 4-3 6-3-6-7-4 7-4z M12 9l2 3-2 3-2-3z',
    saison:'M4 5h16v16H4z M4 10h16 M8 3v4m8-4v4 M8 14h2m4 0h2m-8 3h2',
    res:'M3 9l3-4h12l3 4v10H3z M3 11h7m4 0h7 M10 10h4v4h-4z M7 5v5m10-5v5',
    el:'M5 8l7-6 7 6-7 14z M5 8h14 M12 2L9 8l3 14 3-14z',
    leg:'M3 6l5 5 4-8 4 8 5-5-2 11H5z M6 20h12 M12 12v2',
    temps:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2',
    suite:'M3 12h17 M14 5l7 7-7 7',
    defis:'M3 3l5 1 12 13-3 3L4 8z M21 3l-5 1-3 4m-5 5-4 4 3 3 4-5 M14 19l5-5M5 14l5 5M18 18l3 3M6 18l-3 3',
    garde:'M12 2l8 3v7q0 6-8 10-8-4-8-10V5z M12 6v11 M8 10h8',
    cadenas:'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3 M12 14v3',
    ok:'M4 12l5 5L20 6'
  };
  const signe = id => `<svg class="ev-signe" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${emblemes[id]}"/></svg>`;
  const image = (ev,charge=false) => `<img class="ev-art" src="${ev.art}" alt="" decoding="async" draggable="false" ${charge?'fetchpriority="high"':'loading="lazy"'}>`;
  const iconeLot = src => `<img class="ev-lot" src="img/icons/${src}.webp" alt="" loading="lazy">`;
  const portrait = c => c.npc ? _('pic')(c) : `<span class="por r${c.rar}"><img src="${_('ppU')(c.id)}" loading="lazy" alt="" draggable="false"></span>`;
  const temps = texte => `<span class="ev-temps">${signe('temps')}${texte}</span>`;
  const positions={s_fournaise:'63% 45%',s_siege:'55% 28%',s_naufrage:'51% 33%',s_marche:'53% 40%',
    s_foret:'67% 39%',s_tempete:'78% 36%',s_abys:'57% 35%',s_eclipse:'50% 46%',
    s_miroirs:'64% 30%',s_guerre:'59% 24%',or:'65% 65%',equip:'60% 48%',leg_lum:'64% 10%'};
  const couleurs = e => `--ec:${e.col};--cadrage:${positions[e.id]||'64% 32%'}`;
  const affiche = (e,extra='') => `data-x="evt:${e.cat==='saison'?'saison:ouvrir':'open'}:${e.id}" class="ev-affiche ${e.cat==='saison'?'cal-carte ':''}${extra}" style="${couleurs(e)}"`;
  const progression = n => `<span class="ev-marques" aria-label="${n} paliers remportés sur 3">${[0,1,2].map(j=>`<i class="${j<n?'acquis':''}"></i>`).join('')}${n}/3</span>`;
  const recrues = a => a.ids.length
    ? `<span class="ev-recrues"><span>${a.ids.map(id=>portrait(_('byId')(id))).join('')}</span><span>${a.requis} requis</span></span>`
    : `<span class="ev-recrues">${signe('ok')}Défi accompli</span>`;
  const titres={abys:['Le Retour','d’Abysmalis'],eclipse:['L’Éclipse','des cinq clans'],
    miroirs:['Le Temple','des miroirs'],guerre:['La Guerre','des anciens']};
  function une(a){
    const e=a.e, titre=titres[e.cle];
    return `<button ${affiche(e,'ev-une')}>
      ${image(e,true)}
      <span class="ev-incruste"><span class="ev-sur">${signe('leg')} Défi du mois</span>${temps(a.quand)}</span>
      <span class="ev-principal"><span class="ev-grandnom">${titre[0]} <strong>${titre[1]}</strong></span>
        <span class="ev-accroche">${a.accroche}</span>
        <span class="ev-prime">${iconeLot(a.icone)}<span><span>${a.legende}</span>${a.prime}</span></span>
      </span>
      <span class="ev-bas"><span class="ev-entrer">${a.atteint===3?'Voir le bilan':'Voir le défi'} ${signe('suite')}</span>
        ${recrues(a)}${progression(a.atteint)}</span>
    </button>`;
  }
  function semaine(a){
    const e=a.e;
    return `<button ${affiche(e,'ev-semaine')}>
      ${image(e)}
      <span class="ev-incruste"><span class="ev-sur">${signe(e.cle==='siege'?'garde':'defis')}<span>Hebdo · </span>${a.genre}</span>${temps(a.quand)}</span>
      <span class="ev-titre">${e.name}</span>
      ${recrues(a)}
      <span class="ev-bas">${iconeLot(a.icone)}<span><span class="ev-pour">${a.legende}</span>${a.prime}</span>${progression(a.atteint)}${signe('suite')}</span>
    </button>`;
  }
  function aVenir(a){
    const e=a.e;
    return `<button ${affiche(e,'closed ev-vignette')}>
      ${image(e)}
      <span class="ev-incruste">${temps(a.quand)}<span class="ev-format">${e.mensuel?'Mensuel':'Hebdo'}</span></span>
      <span class="ev-titre">${e.name}</span>
      <span class="ev-bas">${recrues(a)}${signe('suite')}</span>
    </button>`;
  }
  function classique(ev,ci){
    const tr=triesLeft(ev), req=EL_META[ev.reqEl];
    let etoiles=0, sim=0;
    for(let i=0;i<ev.tiers;i++){const n=getStars(ev.id,i);etoiles+=n;if(n===3)sim++}
    const maxi=ev.tiers-1;
    const gain=ev.kind==='gold'?`${ico('gold')} ${TIER_GOLD[0].toLocaleString('fr-FR')} – ${TIER_GOLD[maxi].toLocaleString('fr-FR')} or`:
      ev.kind==='gear'?`${ico('shield')} 1 à 3 modules et acier`:
      ev.kind==='el_shards'?`${shardIco(ev.reqEl)} ${TIER_SHARDS[0]} – ${TIER_SHARDS[maxi]} éclats`:
      `${ico('crown')} ${TIER_LEG[0]} – ${TIER_LEG[maxi]} éclats`;
    const reste=tr?tr+' gain'+(tr>1?'s':''):'Gains épuisés';
    return `<button ${affiche(ev,'ev-vignette'+(ci.open?'':' closed'))}>
      ${image(ev)}
      <span class="ev-incruste">${temps((ci.open?'Reste ':'Dans ')+ci.remTxt)}
        <span class="ev-format">${ci.open?reste:ev.tiers+' paliers'}</span></span>
      <span class="ev-clan">${req?ico(req.ico)+' '+req.n:'Équipe libre'}${ev.cat==='leg'?' · Légendaire':''}</span>
      <span class="ev-titre">${ev.name}</span>
      <span class="ev-bas"><span>${gain}</span><span class="ev-etoiles">${sim?ico('sim'):''}★ ${etoiles}/${ev.tiers*3}</span></span>
    </button>`;
  }
  const intitule = (nom,info='') => `<div class="ev-rubrique"><h2>${nom}</h2><i></i>${info?`<span>${info}</span>`:''}</div>`;
  const onglets = {all:'Tous',saison:'Calendrier',res:'Ressources',el:'Éléments',leg:'Légendaires'};
  function vue(){
    marqueVu();
    if(st.sel)return calendrier.selection()?calendrier.vue():vueDetail();
    const saison=st.tab==='all'||st.tab==='saison'?calendrier.cartes():[];
    const vedette=saison.find(a=>a.ouvert&&a.e.mensuel);
    const hebdo=saison.filter(a=>a.ouvert&&!a.e.mensuel);
    const suite=saison.filter(a=>!a.ouvert);
    const autres=EVENTS.filter(e=>st.tab==='all'||e.cat===st.tab).map(e=>({e,ci:cycleInfo(e)}))
      .sort((a,b)=>a.ci.remSec-b.ci.remSec);
    const directs=autres.filter(a=>a.ci.open);
    const prochains=autres.filter(a=>!a.ci.open);
    const grille = (items,carte)=>{
      const n=items.length;
      const style=n===1?' ev-solo':n===2?' ev-duo':n===5||n%3===0?' ev-trio':'';
      return `<div class="ev-grille${style}">${items.map(carte).join('')}</div>`;
    };
    const liste = items=>grille(items,a=>classique(a.e,a.ci));
    return _('nav')('Événements')+`<main class="evt-pg ev-galerie">
      <nav class="ev-tabs" aria-label="Catégories d’événements">${Object.entries(onglets).map(([k,t])=>
        `<button data-x="evt:tab:${k}" aria-pressed="${st.tab===k}">${signe(k)}${t}</button>`).join('')}</nav>
      ${st.toast?`<p class="note bad">${_('esc')(st.toast)}</p>`:''}
      ${vedette?`<section class="ev-affiches" aria-label="Les défis du mois et de la semaine">${une(vedette)}${hebdo.map(semaine).join('')}</section>`:''}
      ${directs.length?intitule('Épreuves en cours',directs.length+' ouverte'+(directs.length>1?'s':''))+liste(directs):''}
      ${suite.length?intitule('Prochains défis','Lundi et 1ᵉʳ du mois · UTC')+grille(suite,aVenir):''}
      ${prochains.length?intitule('Épreuves à venir')+liste(prochains):''}
    </main>`;
  }

  // Un seul retour, au même emplacement et vers le même filtre.
  function entete(e,periode,texte,notes){
    const navigation=_('nav')('Événements').replace('data-go="home">← Menu','data-x="evt:back">← Retour');
    return navigation+`<main class="evt-pg ev-dossier ${e.cat==='saison'?'cal-detail':'ev-classique'}" style="${couleurs(e)}">
      <section class="ev-panorama">
        ${image(e,true)}
        <div class="ev-legende">
          <div class="ev-sur">${signe(e.cat)}${periode}</div>
          <h1>${e.name}</h1>
          <p>${texte}</p>
          <div class="ev-infos">${notes}</div>
        </div>
      </section>`;
  }

  function vueDetail() {
    const pic = portrait, byId = _('byId'), SV = _('SV'), pOwn = _('pOwn');
    const ev = EVENTS.find(e => e.id === st.sel);
    if (!ev) { st.sel = null; return vue(); }
    const ci = cycleInfo(ev);
    const tIdx = Math.max(0, Math.min(ev.tiers - 1, st.tier | 0));
    const tr = triesLeft(ev);
    const stars = getStars(ev.id, tIdx), accessible = dernierOuvert(ev);
    const pv = tierRewardPreview(ev, tIdx);
    const first = isFirst(ev.id, tIdx);
    const req = ev.reqEl ? EL_META[ev.reqEl] : null;
    const foe = ev.foeEl !== 'mix' ? EL_META[ev.foeEl] : null;
    const elig = eligibleIds(ev.reqEl);
    const team = getTeam(ev);
    const bonus = foeBonus(ev, tIdx);
    const foes = buildFoes(ev, tIdx, bonus);
    const teamPwr = team.reduce((a, id) => a + pOwn(id), 0);

    const legC = ev.legId ? byId(ev.legId) : null;
    const bonusC = ev.bonusId ? byId(ev.bonusId) : null;

    const tiersHtml = Array.from({ length: ev.tiers }, (_, i) => {
      const s = getStars(ev.id, i);
      const stTxt = s ? ('★'.repeat(s) + '☆'.repeat(3 - s)) : '☆☆☆';
      const tpv = tierRewardPreview(ev, i);
      const miniRew = ev.kind === 'gold' ? `+${tpv.gold.toLocaleString('fr-FR')} or`
        : ev.kind === 'gear' ? `${tpv.gearN} module${tpv.gearN > 1 ? 's' : ''} · ${tpv.steel} acier`
          : ev.kind === 'el_shards' ? `+${tpv.shards} éclats`
            : `+${tpv.legShards} éclats${tpv.bonusShards && bonusC ? ` · +${tpv.bonusShards} ${bonusC.name}` : ''}`;
      return `<button class="evt-tier${i === tIdx ? ' on' : ''}" aria-pressed="${i===tIdx}" data-x="evt:tier:${i}">
        <div><b>Palier ${ROMAN[i]}</b><small>Niv. ${TIER_LVL[i]} · ${miniRew}</small></div>
        <div class="evt-tier-r"><span class="evt-stars">${stTxt}</span>${i > accessible ? '<span class="evt-simtag">Verrouillé</span>' : s === 3 ? '<span class="evt-simtag dispo">Simulable</span>' : ''}</div>
      </button>`;
    }).join('');

    const rewCards = [];
    if (pv.legShards) {
      rewCards.push(`<div class="evt-rewcard">${legC ? pic(legC) : `<span class="ri-box">${ico('crown', 'eico md')}</span>`}<div><b>+${pv.legShards} éclats</b><small>${legC ? legC.name + ' (Lég.)' : 'Légendaire'}</small></div></div>`);
    }
    if (pv.bonusShards && bonusC) {
      rewCards.push(`<div class="evt-rewcard">${pic(bonusC)}<div><b>+${pv.bonusShards} éclats</b><small>${bonusC.name} · bonus fixe</small></div></div>`);
    }
    if (pv.shards) {
      rewCards.push(`<div class="evt-rewcard"><span class="ri-box">${shardIco(ev.reqEl, 'eico md')}</span><div><b>+${pv.shards} éclats</b><small>Dragons ${req ? req.n : ''}</small></div></div>`);
    }
    if (pv.gearN) {
      rewCards.push(`<div class="evt-rewcard"><span class="ri-box">${ico('shield', 'eico md')}</span><div><b>+${pv.gearN} module${pv.gearN > 1 ? 's' : ''}</b><small>Rareté palier ${ROMAN[tIdx]}</small></div></div>`);
    }
    if (pv.gold) {
      rewCards.push(`<div class="evt-rewcard"><span class="ri-box">${ico('gold', 'eico md')}</span><div><b>+${pv.gold.toLocaleString('fr-FR')} or</b><small>Pièces d’or</small></div></div>`);
    }
    if (pv.steel) {
      rewCards.push(`<div class="evt-rewcard"><span class="ri-box">${ico('steel', 'eico md')}</span><div><b>+${pv.steel} acier</b><small>Pour la forge</small></div></div>`);
    }
    if (pv.gems) {
      rewCards.push(`<div class="evt-rewcard"><span class="ri-box">${ico('gem', 'eico md')}</span><div><b>+${pv.gems} gemmes</b><small>${first ? 'Bonus 1re victoire' : 'Bonus palier'}</small></div></div>`);
    }

    const foesHtml = foes.map(f => {
      const c = byId(f.id);
      return c ? `<div class="foe${f.boss ? ' big' : ''}">${pic(c)}<b>${c.name}</b><small>Niv. ${f.l}</small></div>` : '';
    }).join('');

    const slotsHtml = Array.from({ length: 5 }, (_, idx) => {
      const id = team[idx];
      if (!id) {
        return `<div class="evt-slot${idx === 0 ? ' lead' : ''}">${idx === 0 ? '<span class="evt-lead-tag">CHEF</span>' : ''}<div style="width:56px;height:56px;border-radius:50%;border:2px dashed rgba(255,255,255,.18);display:grid;place-items:center;color:rgba(255,255,255,.3);font-weight:800">#${idx + 1}</div><small>Vide</small></div>`;
      }
      const c = byId(id), o = SV.owned[id];
      return `<div class="evt-slot filled${idx === 0 ? ' lead' : ''}">
        ${idx === 0 ? '<span class="evt-lead-tag">CHEF</span>' : ''}
        ${pic(c)}
        <b>${c.name}</b>
        <small>Niv. ${o.l}</small>
        <div class="evt-slot-acts">
          ${idx > 0 ? `<button type="button" class="evt-slot-btn" data-x="evt:lead:${id}" title="Nommer Chef">Chef</button>` : ''}
          <button type="button" class="evt-slot-btn rm" data-x="evt:pick:${id}" title="Retirer">✕</button>
        </div>
      </div>`;
    }).join('');

    const campBar = (window.Camps && Camps.barre && team.length) ? Camps.barre('evt', team) : '';

    const picksHtml = elig.length ? elig.map(id => {
      const c = byId(id), pos = team.indexOf(id), on = pos >= 0, o = SV.owned[id];
      return `<button class="evt-pk${on ? ' on' : ''}" data-x="evt:pick:${id}">${on ? `<span class="evt-pk-ord">${pos === 0 ? 'Chef' : (pos + 1)}</span>` : ''}${pic(c)}<b>${c.name}</b><small>Niv. ${o.l}</small></button>`;
    }).join('') : `<p class="note bad">Tu ne possèdes encore aucun dragon ${req ? req.n : ''}.</p>`;

    let simOverlay = '';
    if (st.simLoot) {
      const sc = st.simLoot.count || 1;
      simOverlay = `<div class="end on"><div class="endbox t0">
        <h2>Simulation ×${sc} réussie</h2>
        <p>${st.simLoot.ev.name} — Palier ${ROMAN[st.simLoot.tIdx]} · <b>${triesLeft(ev)}/${ev.tries} gains restants</b></p>
        ${lootHtml(st.simLoot.loot)}
        <div class="rowb">
          ${triesLeft(ev) > 0 ? `<button class="btn" data-x="evt:sim:${ev.id}:${tIdx}:1">${ico('sim')} Simuler encore (${triesLeft(ev)})</button>` : ''}
          <button class="btn big" data-x="evt:closeSim">Fermer</button>
        </div>
      </div></div>`;
    }

    const periode=onglets[ev.cat]+' · '+(ci.open?'Encore ':'De retour dans ')+ci.remTxt;
    const regle=(req?'Équipe '+req.n:'Équipe libre')+' contre '+(foe?'le clan '+foe.n:'tous les éléments')+'.';
    const annonce=`<span>${tr}/${ev.tries} gains restants</span><span>Défaite gratuite</span>`;
    return entete(ev,periode,regle+' '+ev.sub.replace(' · ',' · ')+'.',annonce)+`
      ${st.toast ? `<p class="note bad">${st.toast}</p>` : ''}
      <div class="evt-detail">
        <div class="evt-tiers"><h2>Paliers</h2>${tiersHtml}</div>
        <div class="evt-box">
          <div>
            <h2>Butin du palier ${ROMAN[tIdx]}${first ? '<span class="evt-first-tag">1ʳᵉ victoire · +25 % inclus</span>' : ''}</h2>
            <div class="evt-rewgrid">${rewCards.join('')}</div>
            ${pv.shards || pv.legShards ? SHARD_NOTE : ''}
          </div>
          <div class="evt-simpanel${stars === 3 ? ' rdy' : ''}">
            <div>
              <b>${stars === 3 ? `${ico('sim', 'eico md')} Simulation débloquée (★★★)` : '<i class="pic pic-cad"></i> Simulation verrouillée'}</b>
              <small>${stars === 3 ? `Récupère instantanément les récompenses · ${tr}/${ev.tries} gains restants` : 'Termine ce palier sans perdre aucun dragon (3★) pour débloquer la simulation'}</small>
            </div>
            <div class="evt-actions">
              <button class="btn${stars === 3 ? '' : ' ghost'}" data-x="evt:sim:${ev.id}:${tIdx}:1"${ci.open && tr > 0 && stars === 3 ? '' : ' disabled'}>${ico('sim')} Simuler ×1</button>
              ${stars === 3 && tr > 1 && ci.open ? `<button class="btn" data-x="evt:sim:${ev.id}:${tIdx}:${tr}">${ico('sim')} Tout simuler (×${tr})</button>` : ''}
            </div>
          </div>
          <div>
            <h2>Adversaires · niv. ${TIER_LVL[tIdx]}</h2>
            ${tIdx > 0 ? `<div class="evt-meta" style="margin-bottom:8px">
              <span class="evt-pill">PV +${bonus.hp} % · ATQ +${bonus.atk} %${bonus.speed ? ` · VIT +${bonus.speed}` : ''}</span>
              ${bonus.bossEnergy ? `<span class="evt-pill">Énergie initiale du boss · ${bonus.bossEnergy}/100</span>` : ''}
            </div>` : ''}
            <div class="foes">${foesHtml}</div>
          </div>
          <div>
            <div class="evt-team-hd">
              <h2>Mon équipe ${req ? req.n : ''} · ${team.length}/5</h2>
              <div class="evt-team-tools">
                <button type="button" class="btn ghost" data-x="evt:best"><img class="rpg-ic xs" src="img/icons/res_en_camp.webp?v=296" alt="" draggable="false"> Meilleurs</button>
                <button type="button" class="btn ghost" data-x="evt:clear">Vider</button>
              </div>
            </div>
            ${campBar}
            <div class="evt-slots">${slotsHtml}</div>
            <div class="evt-picks" data-lineup="${team.join(',')}">${picksHtml}</div>
          </div>
        </div>
      </div>
      <footer class="cal-action" aria-live="polite">
        <span>${!ci.open?'De retour dans '+ci.remTxt:!tr?'Gains épuisés pour ce cycle':tIdx>accessible?'Gagne le palier '+ROMAN[tIdx-1]+' pour continuer.':!team.length?'Sélectionne un dragon.':'Puissance · '+teamPwr.toLocaleString('fr-FR')}</span>
        <button class="btn big" data-x="evt:go:${ev.id}:${tIdx}"${tIdx <= accessible && ci.open && tr > 0 && team.length ? '' : ' disabled'}>${signe('defis')} Combattre · ${ROMAN[tIdx]}</button>
      </footer>
      ${simOverlay}
    </main>`;
  }

  function x(rest) {
    st.toast = '';
    const p = rest.split(':'), a = p[0];
    if (!st.sel && (a === 'open' || (a === 'saison' && p[1] === 'ouvrir'))) {
      st.position = [document.getElementById('app')?.scrollTop||0,window.scrollY||0];
    }
    if (a === 'saison') return calendrier.x(p.slice(1));
    if (calendrier.selection() && a !== 'back') {
      if (a === 'lead') return calendrier.x(['chef',p[1]]);
      return;
    }
    if (a === 'tab' && Object.hasOwn(onglets,p[1])) {
      st.tab=p[1]; st.position=null; _('render')(); _('scTop')();
      document.querySelector('.ev-tabs [aria-pressed=true]')?.focus({preventScroll:true});
      return;
    }
    if (a === 'open') { const ev = EVENTS.find(e => e.id === p[1]); if (!ev) return;
      st.sel = ev.id; st.tier = dernierOuvert(ev); st.simLoot = null; _('render')(); return _('scTop')(); }
    if (a === 'back') {
      const precedent=st.sel, [y,haut]=st.position||[0,0];
      st.sel = null; st.simLoot = null; st.position=null; _('render')();
      const app=document.getElementById('app');
      if(app)app.scrollTop=y;
      window.scrollTo(0,haut);
      if(precedent)app?.querySelector(`.ev-affiche[data-x$=":${precedent}"]`)?.focus({preventScroll:true});
      return;
    }
    if (a === 'tier') { st.tier = parseInt(p[1], 10) || 0; return _('render')(); }
    if (a === 'pick') { const ev = EVENTS.find(e => e.id === st.sel); if (ev) toggleMember(ev, p[1]); return; }
    if (a === 'lead') { const ev = EVENTS.find(e => e.id === st.sel); if (ev) makeLeader(ev, p[1]); return; }
    if (a === 'best') { const ev = EVENTS.find(e => e.id === st.sel); if (ev) autoBest(ev); return; }
    if (a === 'clear') { const ev = EVENTS.find(e => e.id === st.sel); if (ev) clearTeam(ev); return; }
    if (a === 'go') return launch(p[1], parseInt(p[2], 10) || 0);
    if (a === 'sim') return simulate(p[1], parseInt(p[2], 10) || 0, parseInt(p[3], 10) || 1);
    if (a === 'closeSim') { st.simLoot = null; return _('render')(); }
  }

  function init(ev) {
    EV = ev;
    calendrier.init(ev,st,{portrait,signe,iconeLot,couleurs,image,entete});
  }

  window.Evenements = { applyRoster(ids){
    if (calendrier.selection()) return calendrier.appliquer(ids);
    const ev=EVENTS.find(e=>e.id===st.sel);if(!ev)return;
    const allowed=eligibleIds(ev.reqEl);
    db().teams[ev.reqEl||'any']=[...new Set(ids)].filter(id=>allowed.includes(id)).slice(0,5);
    _('save')();_('render')();
  }, init, vue, x, fin, finBox, activeCount, EVENTS: [...EVENTS,...calendrier.defis] };
})();
