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

  /* ---------- Vraies icônes SVG vectorielles stylées (multicouches + dégradés) ---------- */
  const SVG_ICO = {
    gold: `<svg viewBox="0 0 48 48" fill="none"><defs><radialGradient id="eg1" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#fff6c4"/><stop offset="45%" stop-color="#ffd166"/><stop offset="100%" stop-color="#b86b08"/></radialGradient></defs><circle cx="24" cy="24" r="20" fill="url(#eg1)" stroke="#ffe8a3" stroke-width="2.5"/><circle cx="24" cy="24" r="14.5" stroke="#8a4b00" stroke-width="1.6" stroke-dasharray="3 2" opacity=".65"/><path d="M24 12l3.8 7.6 8.2 1.2-6 5.8 1.4 8.2L24 31l-7.4 3.8 1.4-8.2-6-5.8 8.2-1.2z" fill="#fff3b0" stroke="#995200" stroke-width="1.4"/></svg>`,
    gear: `<svg viewBox="0 0 48 48" fill="none"><defs><linearGradient id="efg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e2e8f0"/><stop offset="55%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#475569"/></linearGradient><linearGradient id="efh" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffd166"/><stop offset="100%" stop-color="#ff6b35"/></linearGradient></defs><path d="M9 28h30c-1 6-6 9-12 9h-6c-6 0-11-3-12-9z" fill="url(#efg)" stroke="#f8fafc" stroke-width="2"/><path d="M15 37l-3 5h24l-3-5" fill="#64748b" stroke="#cbd5e1" stroke-width="1.8"/><path d="M29 10l9 9-4 4-9-9z" fill="url(#efh)" stroke="#fff3c4" stroke-width="1.8"/><path d="M26 16L14 28" stroke="#ffd166" stroke-width="4" stroke-linecap="round"/></svg>`,
    feu: `<svg viewBox="0 0 48 48" fill="none"><defs><linearGradient id="ef1" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="#d92626"/><stop offset="50%" stop-color="#ff7043"/><stop offset="100%" stop-color="#ffe066"/></linearGradient></defs><path d="M24 5c4 8 13 13 13 24a13 13 0 0 1-26 0c0-6 3-11 7-15 0 4 2 6 4 6-1-5 0-10 2-15z" fill="url(#ef1)" stroke="#ffd89b" stroke-width="2"/><path d="M24 21c2 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" fill="#fff3b0"/></svg>`,
    eau: `<svg viewBox="0 0 48 48" fill="none"><defs><linearGradient id="ew1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e0f7ff"/><stop offset="45%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0369a1"/></linearGradient></defs><path d="M24 5C18 14 10 22 10 30a14 14 0 0 0 28 0c0-8-8-16-14-25z" fill="url(#ew1)" stroke="#bae6fd" stroke-width="2"/><path d="M17 31a7 7 0 0 0 7 7" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".85"/><circle cx="19" cy="23" r="2.2" fill="#fff" opacity=".75"/></svg>`,
    nature: `<svg viewBox="0 0 48 48" fill="none"><defs><linearGradient id="en1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#bbf7d0"/><stop offset="45%" stop-color="#4ade80"/><stop offset="100%" stop-color="#15803d"/></linearGradient></defs><path d="M38 9C22 9 10 18 10 35c0 2 .3 3 .8 4 17 0 27.2-10 27.2-30z" fill="url(#en1)" stroke="#dcfce7" stroke-width="2"/><path d="M11 38L31 18" stroke="#ecfdf5" stroke-width="2.4" stroke-linecap="round"/><path d="M19 30v-7M24 25h7" stroke="#ecfdf5" stroke-width="2" stroke-linecap="round"/></svg>`,
    lumiere: `<svg viewBox="0 0 48 48" fill="none"><defs><radialGradient id="el1" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#ffe066"/><stop offset="100%" stop-color="#f59e0b"/></radialGradient></defs><path d="M24 3l4.5 14.5L43 22l-14.5 4.5L24 41l-4.5-14.5L5 22l14.5-4.5z" fill="url(#el1)" stroke="#fff9db" stroke-width="1.8"/><path d="M11 11l7 4-4 7-3-11zM37 11l-7 4 4 7 3-11zM11 37l7-4-4-7-3 11zM37 37l-7-4 4-7 3 11z" fill="#ffd166" opacity=".85"/></svg>`,
    ombre: `<svg viewBox="0 0 48 48" fill="none"><defs><linearGradient id="eo1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e9d5ff"/><stop offset="50%" stop-color="#a855f7"/><stop offset="100%" stop-color="#3b0764"/></linearGradient></defs><path d="M31 8a17 17 0 1 0 9 29A14 14 0 0 1 31 8z" fill="url(#eo1)" stroke="#f3e8ff" stroke-width="2"/><circle cx="32" cy="17" r="3" fill="#ffd166"/><path d="M38 11l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#e9d5ff"/></svg>`,
    crown: `<svg viewBox="0 0 48 48" fill="none"><defs><linearGradient id="ecr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff4b8"/><stop offset="55%" stop-color="#ffd166"/><stop offset="100%" stop-color="#c27803"/></linearGradient></defs><path d="M6 34L10 14l9 9 5-12 5 12 9-9 4 20H6z" fill="url(#ecr)" stroke="#fff7d6" stroke-width="2" stroke-linejoin="round"/><rect x="8" y="35" width="32" height="5" rx="2.5" fill="#d97706" stroke="#ffe8a3" stroke-width="1.5"/><circle cx="24" cy="25" r="3" fill="#ff4d6d"/><circle cx="14" cy="27" r="2.2" fill="#38bdf8"/><circle cx="34" cy="27" r="2.2" fill="#38bdf8"/></svg>`,
    gem: `<svg viewBox="0 0 48 48" fill="none"><defs><linearGradient id="egm" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e0f7ff"/><stop offset="45%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#1d4ed8"/></linearGradient></defs><path d="M14 9h20l9 11-19 22L5 20l9-11z" fill="url(#egm)" stroke="#bae6fd" stroke-width="2" stroke-linejoin="round"/><path d="M5 20h38M14 9l5 11 5 22 5-22 5-11" stroke="#e0f2fe" stroke-width="1.5" opacity=".75"/></svg>`,
    steel: `<svg viewBox="0 0 48 48" fill="none"><defs><linearGradient id="est" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f1f5f9"/><stop offset="55%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#334155"/></linearGradient></defs><circle cx="24" cy="24" r="14" fill="url(#est)" stroke="#e2e8f0" stroke-width="2.5"/><circle cx="24" cy="24" r="6" fill="#0f172a" stroke="#cbd5e1" stroke-width="2"/><path d="M24 4v6M24 38v6M4 24h6M38 24h6M10 10l4 4M34 34l4 4M38 10l-4 4M14 34l-4 4" stroke="#e2e8f0" stroke-width="3.6" stroke-linecap="round"/></svg>`,
    shield: `<svg viewBox="0 0 48 48" fill="none"><defs><linearGradient id="esh" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e9d5ff"/><stop offset="50%" stop-color="#8b5cf6"/><stop offset="100%" stop-color="#312e81"/></linearGradient></defs><path d="M24 5l16 6v12c0 10.5-6.8 17.5-16 20-9.2-2.5-16-9.5-16-20V11l16-6z" fill="url(#esh)" stroke="#ffd166" stroke-width="2.4"/><path d="M24 13v20M16 21h16" stroke="#fff3c4" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    sim: `<svg viewBox="0 0 48 48" fill="none"><defs><linearGradient id="esm" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#bbf7d0"/><stop offset="50%" stop-color="#38e58c"/><stop offset="100%" stop-color="#059669"/></linearGradient></defs><path d="M27 5L10 27h12l-3 16 19-23H26l1-15z" fill="url(#esm)" stroke="#ecfdf5" stroke-width="2" stroke-linejoin="round"/></svg>`,
    sword: `<svg viewBox="0 0 48 48" fill="none"><path d="M10 38L36 12l4-4-4 4M12 12l26 26" stroke="#ffe28a" stroke-width="3.4" stroke-linecap="round"/><path d="M33 8h7v7M15 8H8v7" stroke="#ffd166" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 31l5 5M36 31l-5 5" stroke="#ff9f43" stroke-width="3" stroke-linecap="round"/></svg>`,
    shards_all: `<svg viewBox="0 0 48 48" fill="none"><path d="M24 4l9 14-5 24-4 2-4-2-5-24 9-14z" fill="#ffd166" stroke="#fff7d6" stroke-width="2" stroke-linejoin="round"/><path d="M12 14l6 10-3 16-6-2-2-14 5-10z" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.8" stroke-linejoin="round"/><path d="M36 14l5 10-2 14-6 2-3-16 6-10z" fill="#ff7043" stroke="#ffedd5" stroke-width="1.8" stroke-linejoin="round"/><path d="M24 8v32" stroke="#fff" stroke-width="1.5" opacity=".65"/></svg>`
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
      ico: 'gold', art: 'img/evt_or.jpg', col: '#ffd166', cycle: 5, active: 2, offset: 0, tries: 3, tiers: 6,
      reqEl: null, foeEl: 'mix', env: 'cieux', kind: 'gold'
    },
    {
      id: 'equip', cat: 'res', name: 'Forge Ancestrale', sub: 'Équipements rares & acier',
      ico: 'gear', art: 'img/evt_forge.jpg', col: '#ff9f43', cycle: 7, active: 3, offset: 1, tries: 3, tiers: 6,
      reqEl: null, foeEl: 'feu', env: 'volcan', kind: 'gear'
    },
    // --- ÉCLATS ÉLÉMENTAIRES (1 par élément, 6 paliers) ---
    {
      id: 'sh_feu', cat: 'el', name: 'Creuset de Flammes', sub: 'Éclats de dragons Feu',
      ico: 'feu', art: 'img/dragons/pyroclaste-bd.webp', col: '#ff7043', cycle: 5, active: 2, offset: 0, tries: 3, tiers: 6,
      reqEl: 'feu', foeEl: 'nature', env: 'volcan', kind: 'el_shards'
    },
    {
      id: 'sh_eau', cat: 'el', name: 'Marées Abyssales', sub: 'Éclats de dragons Eau',
      ico: 'eau', art: 'img/dragons/givrelame-bd.webp', col: '#38bdf8', cycle: 5, active: 2, offset: 2, tries: 3, tiers: 6,
      reqEl: 'eau', foeEl: 'feu', env: 'glacier', kind: 'el_shards'
    },
    {
      id: 'sh_nat', cat: 'el', name: 'Sanctuaire Sauvage', sub: 'Éclats de dragons Nature',
      ico: 'nature', art: 'img/dragons/sylve-bd.webp', col: '#4ade80', cycle: 6, active: 2, offset: 1, tries: 3, tiers: 6,
      reqEl: 'nature', foeEl: 'eau', env: 'foret', kind: 'el_shards'
    },
    {
      id: 'sh_lum', cat: 'el', name: 'Zénith Solaire', sub: 'Éclats de dragons Lumière',
      ico: 'lumiere', art: 'img/dragons/prisme-bd.webp', col: '#ffd166', cycle: 6, active: 2, offset: 3, tries: 3, tiers: 6,
      reqEl: 'lumiere', foeEl: 'ombre', env: 'cieux', kind: 'el_shards'
    },
    {
      id: 'sh_omb', cat: 'el', name: 'Faille de l’Abîme', sub: 'Éclats de dragons Ombre',
      ico: 'ombre', art: 'img/dragons/nocturne-bd.webp', col: '#c084fc', cycle: 7, active: 3, offset: 0, tries: 3, tiers: 6,
      reqEl: 'ombre', foeEl: 'lumiere', env: 'nuit', kind: 'el_shards'
    },
    // --- ÉPREUVES LÉGENDAIRES ÉLÉMENTAIRES (1 par élément, 7 paliers exponentiels) ---
    {
      id: 'leg_feu', cat: 'leg', name: 'Éveil de Kaldera', sub: 'Éclats Légendaire Feu · Kaldera',
      ico: 'feu', art: 'img/dragons/kaldera-bd.webp', col: '#ff5722', cycle: 10, active: 3, offset: 0, tries: 3, tiers: 7,
      reqEl: 'feu', foeEl: 'nature', env: 'volcan', kind: 'leg_shards', legId: 'kaldera'
    },
    {
      id: 'leg_eau', cat: 'leg', name: 'Appel du Léviathan', sub: 'Éclats Légendaire Eau · Léviathan',
      ico: 'eau', art: 'img/dragons/leviathan-bd.webp', col: '#0ea5e9', cycle: 10, active: 3, offset: 2, tries: 3, tiers: 7,
      reqEl: 'eau', foeEl: 'feu', env: 'glacier', kind: 'leg_shards', legId: 'leviathan'
    },
    {
      id: 'leg_nat', cat: 'leg', name: 'Cœur de Gaïa', sub: 'Éclats Légendaire Nature · Gaïa',
      ico: 'nature', art: 'img/dragons/gaia-bd.webp', col: '#22c55e', cycle: 10, active: 3, offset: 4, tries: 3, tiers: 7,
      reqEl: 'nature', foeEl: 'eau', env: 'foret', kind: 'leg_shards', legId: 'gaia'
    },
    {
      id: 'leg_lum', cat: 'leg', name: 'Couronne de Céleste', sub: 'Éclats Légendaire Lumière · Céleste',
      ico: 'lumiere', art: 'img/dragons/celeste-bd.webp', col: '#facc15', cycle: 12, active: 3, offset: 6, tries: 3, tiers: 7,
      reqEl: 'lumiere', foeEl: 'ombre', env: 'cieux', kind: 'leg_shards', legId: 'celeste'
    },
    {
      id: 'leg_omb', cat: 'leg', name: 'Trône d’Érèbe', sub: 'Éclats Légendaire Ombre · Érèbe',
      ico: 'ombre', art: 'img/dragons/erebe-bd.webp', col: '#a855f7', cycle: 12, active: 3, offset: 8, tries: 3, tiers: 7,
      reqEl: 'ombre', foeEl: 'lumiere', env: 'nuit', kind: 'leg_shards', legId: 'erebe'
    }
  ];

  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  // Niveaux ennemis exponentiels réalistes (calibrés sur MAXLVL = 90)
  const TIER_LVL = [12, 24, 38, 54, 70, 82, 92];
  const TIER_GOLD = [1200, 2500, 4800, 8500, 14000, 22000, 32000];
  const TIER_STEEL = [60, 130, 250, 450, 750, 1200, 1900];
  const TIER_SHARDS = [6, 10, 15, 22, 30, 40, 52];
  const TIER_LEG = [4, 7, 10, 15, 21, 28, 38];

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
  function buildFoes(ev, tIdx) {
    const R = _('R'), byId = _('byId');
    const L = TIER_LVL[tIdx] || 20;
    const pool = R.filter(c => !c.npc && !c.x && (ev.foeEl === 'mix' || c.el === ev.foeEl));
    const fallback = R.filter(c => !c.npc && !c.x);
    const src = pool.length >= 3 ? pool : fallback;
    const bossPool = src.filter(c => c.rar === 'L' || c.rar === 'E');
    const boss = bossPool[tIdx % Math.max(1, bossPool.length)] || src[0];
    const count = tIdx === 0 ? 3 : tIdx <= 2 ? 4 : 5;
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
        hm: i === 0 ? (1.05 + tIdx * 0.09) : (0.90 + tIdx * 0.04),
        am: 0.85 + tIdx * 0.06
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
    return { gold: Math.round((900 + tIdx * 900) * mult), legShards: Math.round(TIER_LEG[tIdx] * mult), gems: first ? (4 + tIdx * 2) : 0, steel: 0, gearN: 0, shards: 0 };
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
    st.sel = ev.id;
    st.tier = tIdx;
    st.simLoot = { ev, tIdx, loot: agg, count };
    try { _('sfx')('chest'); } catch (e) { }
    _('save')();
    if (_('S').screen === 'battle') return _('leave')('evt');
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
    if (loot.gems) h += curLt(loot.gems, 'gm', 'gemmes', .08);
    if (loot.steel) h += curLt(loot.steel, 'st', 'acier', .14);
    (loot.gears || []).forEach((g, i) => { h += gearLt(g, .2 + i * .06); });
    (loot.shList || []).forEach((s, i) => {
      const c = byId(s.id);
      if (c) h += `<div class="lt new" style="animation-delay:${(.24 + i * .07).toFixed(2)}s">${pic(c)}<span><b>+${s.n} éclats ${window.deNom ? deNom(c.name) : 'de ' + c.name}</b><small>${c.rar === 'L' ? 'Dragon Légendaire' : 'Éclats élémentaires'}</small></span></div>`;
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
        ${ev && triesLeft(ev) > 0 && r.stars === 3 ? `<button class="btn" data-x="evt:sim:${ev.id}:${r.tIdx | 0}:1">⚡ Simuler ×1 (${triesLeft(ev)})</button>` : ''}
        ${ev && r.tIdx + 1 < ev.tiers && triesLeft(ev) > 0 ? `<button class="btn big" data-x="evt:go:${ev.id}:${r.tIdx + 1}">Palier ${ROMAN[r.tIdx + 1]}</button>` : ''}
        <button class="btn ghost" data-go="evt">Événements</button>
      </div>
    </div>`;
  }

  /* ---------- styles dédiés (carrousel horizontal de grandes affiches portrait) ---------- */
  const CSS = `
.eico{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;flex:none;vertical-align:-3px}
.eico svg{width:100%;height:100%;display:block;filter:drop-shadow(0 2px 4px rgba(0,0,0,.45))}
.eico.md{width:24px;height:24px;vertical-align:-5px}
.eico.lg{width:44px;height:44px}
.eico.xl{width:84px;height:84px}
.evt-pg{max-width:1440px;margin:0 auto;padding:14px 20px 40px}
.evt-tabs{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:16px}
.evt-tabs .chip{display:inline-flex;align-items:center;gap:7px;font-size:14.5px;padding:10px 18px}
.evt-rail-wrap{position:relative;margin:0 -6px;padding:0 6px}
.evt-rail{display:flex;flex-wrap:nowrap;gap:22px;overflow-x:auto;overflow-y:visible;padding:12px 8px 24px;scroll-snap-type:x mandatory;scroll-behavior:smooth;-webkit-overflow-scrolling:touch}
.evt-rail::-webkit-scrollbar{height:9px}
.evt-nav-btn{position:absolute;top:50%;transform:translateY(-50%);z-index:6;width:52px;height:52px;border-radius:50%;border:2px solid rgba(255,209,102,.68);background:rgba(14,9,30,.9);color:#ffd166;font-size:28px;line-height:1;display:grid;place-items:center;cursor:pointer;backdrop-filter:blur(10px);box-shadow:0 10px 28px rgba(0,0,0,.65);transition:transform .14s,background .14s,border-color .14s}
.evt-nav-btn:hover{transform:translateY(-50%) scale(1.08);background:rgba(36,24,68,.96);border-color:#ffd166}
.evt-nav-btn.l{left:4px}.evt-nav-btn.r{right:4px}
.evt-card{position:relative;flex:0 0 clamp(300px,31vw,360px);min-height:495px;display:flex;flex-direction:column;justify-content:space-between;padding:0;border-radius:24px;overflow:hidden;text-align:left;cursor:pointer;scroll-snap-align:start;background:linear-gradient(175deg,rgba(36,24,72,.94),rgba(14,9,32,.98));border:2px solid color-mix(in srgb,var(--ec,#ffd166) 48%,rgba(255,255,255,.16));box-shadow:0 16px 38px rgba(0,0,0,.52),inset 0 1px 0 rgba(255,255,255,.2);transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease}
.evt-card:hover{transform:translateY(-7px) scale(1.015);border-color:var(--ec,#ffd166);box-shadow:0 24px 48px rgba(0,0,0,.62),0 0 34px color-mix(in srgb,var(--ec,#ffd166) 36%,transparent)}
.evt-card.closed{opacity:.66;filter:saturate(.6)}
.evt-hero{position:relative;height:230px;overflow:hidden;background:radial-gradient(circle at 50% 35%,color-mix(in srgb,var(--ec,#ffd166) 46%,transparent),rgba(14,9,32,.95) 78%)}
.evt-hero-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 24%;transition:transform .35s ease;filter:saturate(1.12) contrast(1.04)}
.evt-card:hover .evt-hero-img{transform:scale(1.07)}
.evt-hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,6,22,.36) 0%,transparent 35%,rgba(16,10,36,.65) 76%,rgba(16,10,36,1) 100%);pointer-events:none;z-index:1}
.evt-hero-top{position:absolute;top:12px;left:12px;right:12px;display:flex;justify-content:space-between;gap:8px;z-index:3}
.evt-hero-emblem{position:absolute;right:12px;bottom:10px;z-index:3;width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:rgba(12,8,28,.82);border:1.5px solid var(--ec,#ffd166);backdrop-filter:blur(8px);box-shadow:0 6px 16px rgba(0,0,0,.55),0 0 16px color-mix(in srgb,var(--ec,#ffd166) 45%,transparent)}
.evt-body{flex:1;display:flex;flex-direction:column;gap:12px;padding:14px 18px 18px}
.evt-body h3{margin:0;font:400 28px/1.05 Anton,Impact,sans-serif;color:#fff;letter-spacing:.02em}
.evt-body .evt-sub{margin:3px 0 0;font-size:14px;color:var(--muted)}
.evt-meta{display:flex;flex-wrap:wrap;gap:7px;align-items:center;font-size:12.5px;font-weight:700}
.evt-pill{display:inline-flex;align-items:center;gap:5px;padding:4px 11px;border-radius:99px;background:rgba(10,6,24,.76);border:1px solid rgba(255,255,255,.18);backdrop-filter:blur(6px)}
.evt-pill.open{background:rgba(20,68,42,.85);border-color:rgba(56,229,140,.68);color:#7cf2a3}
.evt-pill.wait{background:rgba(16,12,30,.84);color:#c2b8de}
.evt-pill.req{background:color-mix(in srgb,var(--ec,#ffd166) 24%,rgba(14,9,30,.78));border-color:var(--ec,#ffd166);color:#fff}
.evt-prog{display:grid;gap:7px;font-size:13.5px;font-weight:700;color:#e5dcf8;padding:10px 13px;border-radius:13px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1)}
.evt-prog-row{display:flex;justify-content:space-between;align-items:center}
.evt-prog b{color:#ffd166}
.evt-pbar{height:6px;border-radius:99px;background:rgba(0,0,0,.48);overflow:hidden}
.evt-pbar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--ec,#ffd166),#ffe694)}
.evt-card-rew{display:flex;flex-wrap:wrap;gap:6px}
.evt-card-rew > span{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:800;padding:6px 10px;border-radius:10px;background:rgba(255,209,102,.13);border:1px solid rgba(255,209,102,.36);color:#ffe79e}
.evt-card-rew > span.sim{background:rgba(56,229,140,.15);border-color:rgba(56,229,140,.48);color:#7cf2a3}
.evt-dots{display:inline-flex;gap:5px;align-items:center;margin-right:4px}
.evt-dots i{width:9px;height:9px;border-radius:50%;background:rgba(255,255,255,.22)}
.evt-dots i.on{background:#7cf2a3;box-shadow:0 0 8px #7cf2a3}
.evt-cta{margin-top:auto;width:100%;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:13px 16px;border-radius:14px;text-align:center;font-weight:800;font-size:15.5px;background:linear-gradient(180deg,#ffe28a,#f2b233);color:#1c1004;box-shadow:0 6px 18px rgba(255,190,60,.28)}
.evt-card.closed .evt-cta{background:rgba(255,255,255,.1);color:#e2d9f8;box-shadow:none}
.evt-banner{display:flex;flex-wrap:wrap;align-items:center;gap:16px;justify-content:space-between;padding:20px 22px;border-radius:22px;margin-bottom:18px;background:linear-gradient(135deg,color-mix(in srgb,var(--ec,#ffd166) 26%,rgba(28,18,58,.94)),rgba(14,9,32,.96));border:1.5px solid color-mix(in srgb,var(--ec,#ffd166) 55%,rgba(255,255,255,.16));box-shadow:0 14px 36px rgba(0,0,0,.44)}
.evt-b-left{display:flex;align-items:center;gap:16px}
.evt-b-art{width:84px;height:84px;border-radius:20px;overflow:hidden;display:grid;place-items:center;flex:none;background:radial-gradient(circle at 30% 25%,rgba(255,255,255,.35),var(--ec,#ffd166) 72%);border:2px solid var(--ec,#ffd166);box-shadow:0 8px 24px rgba(0,0,0,.48)}
.evt-b-art img{width:100%;height:100%;object-fit:cover;object-position:50% 24%;display:block}
.evt-b-left h2{margin:0;font:400 34px/1.05 Anton,Impact,sans-serif;color:#fff}
.evt-b-left p{margin:4px 0 0;font-size:14.5px;color:var(--muted)}
.evt-tries-box{display:flex;align-items:center;gap:12px;padding:12px 18px;border-radius:16px;background:rgba(10,6,24,.7);border:1.5px solid rgba(255,209,102,.32)}
.evt-tries-box b{display:block;font-size:19px;color:#ffd166;line-height:1.1}
.evt-tries-box small{display:block;font-size:12px;color:var(--muted)}
.evt-detail{display:grid;grid-template-columns:minmax(0,365px) minmax(0,1fr);gap:18px;align-items:start}
.evt-tiers{display:grid;gap:9px}
.evt-tier{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;border-radius:16px;cursor:pointer;text-align:left;background:rgba(255,255,255,.06);border:1.5px solid rgba(255,255,255,.12);transition:.14s}
.evt-tier:hover{border-color:rgba(255,209,102,.55)}
.evt-tier.on{background:linear-gradient(135deg,rgba(255,209,102,.22),rgba(199,125,255,.14));border-color:#ffd166;box-shadow:0 0 22px rgba(255,209,102,.24)}
.evt-tier b{display:block;font-size:17px}
.evt-tier small{display:block;font-size:13px;color:var(--muted);margin-top:2px}
.evt-tier-r{text-align:right;flex:none}
.evt-simtag{display:inline-flex;align-items:center;gap:3px;margin-top:3px;font-size:11px;font-weight:800;padding:2px 8px;border-radius:99px;background:rgba(56,229,140,.18);border:1px solid rgba(56,229,140,.52);color:#7cf2a3}
.evt-stars{display:block;font-size:17px;color:#ffd166;letter-spacing:1.5px}
.evt-box{padding:22px;border-radius:22px;background:linear-gradient(160deg,rgba(32,22,64,.92),rgba(14,9,32,.96));border:1.5px solid rgba(255,255,255,.14);display:grid;gap:18px;box-shadow:0 14px 36px rgba(0,0,0,.4)}
.evt-rewgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(185px,1fr));gap:12px}
.evt-rewcard{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;background:linear-gradient(155deg,rgba(255,209,102,.16),rgba(255,255,255,.04));border:1.5px solid rgba(255,209,102,.42);box-shadow:0 6px 16px rgba(0,0,0,.28)}
.evt-rewcard .ri-box{width:46px;height:46px;border-radius:13px;display:grid;place-items:center;flex:none;background:rgba(10,6,24,.55);border:1px solid rgba(255,255,255,.15)}
.evt-rewcard .por{width:46px;height:46px;flex:none}
.evt-rewcard b{display:block;font-size:17.5px;color:#ffe699;line-height:1.15}
.evt-rewcard small{display:block;font-size:12.5px;color:var(--muted);margin-top:1px}
.evt-first-tag{display:inline-block;margin-left:10px;padding:3px 11px;border-radius:99px;font-size:12px;font-weight:800;background:linear-gradient(90deg,#ffe28a,#ffae34);color:#1c1004;vertical-align:middle}
.evt-team-hd{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}
.evt-team-tools{display:flex;gap:6px}
.evt-team-tools .btn{min-height:34px;padding:5px 12px;font-size:12.5px}
.evt-slots{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin-bottom:12px}
.evt-slot{position:relative;display:grid;justify-items:center;gap:4px;padding:10px 6px 8px;border-radius:14px;background:rgba(255,255,255,.05);border:1.5px dashed rgba(255,255,255,.2);text-align:center}
.evt-slot.filled{border-style:solid;border-color:rgba(255,209,102,.45);background:linear-gradient(165deg,rgba(42,28,78,.85),rgba(18,12,40,.9))}
.evt-slot.lead{border-color:#ffd166;background:linear-gradient(165deg,rgba(255,209,102,.22),rgba(32,20,62,.95));box-shadow:0 0 18px rgba(255,209,102,.28)}
.evt-slot .por{width:56px;height:56px}
.evt-slot b{font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.evt-slot small{font-size:11px;color:var(--muted)}
.evt-lead-tag{position:absolute;top:-9px;left:50%;transform:translateX(-50%);padding:2px 8px;border-radius:99px;font:800 10px/1.2 Inter,sans-serif;background:linear-gradient(90deg,#ffe28a,#ffae34);color:#1c1004;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.5)}
.evt-slot-acts{display:flex;gap:4px;margin-top:2px}
.evt-slot-btn{border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#fff;border-radius:7px;padding:4px 8px;min-height:28px;font-size:11px;font-weight:700;cursor:pointer}
.evt-slot-btn:hover{border-color:#ffd166;background:rgba(255,209,102,.2);color:#ffd166}
.evt-slot-btn.rm:hover{border-color:#ff6b6b;background:rgba(255,107,107,.22);color:#ff9e9e}
.evt-picks{display:flex;flex-wrap:wrap;gap:9px}
.evt-pk{position:relative;display:grid;justify-items:center;gap:4px;width:92px;padding:9px 5px;border-radius:14px;border:1.5px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);cursor:pointer;opacity:.62;font-size:12px;transition:.14s}
.evt-pk:hover{opacity:1;border-color:rgba(255,209,102,.55)}
.evt-pk.on{opacity:1;border-color:#ffd166;background:rgba(255,209,102,.14);box-shadow:0 0 14px rgba(255,209,102,.18)}
.evt-pk .por{width:54px;height:54px}
.evt-pk-ord{position:absolute;top:5px;right:5px;min-width:19px;height:19px;padding:0 5px;border-radius:99px;background:#ffd166;color:#1c1004;font:800 10.5px/19px Inter,sans-serif;text-align:center}
@media(max-width:600px){.evt-slots{grid-template-columns:repeat(3,minmax(0,1fr))}}
.evt-simpanel{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;padding:16px 18px;border-radius:18px;background:rgba(255,255,255,.05);border:1.5px solid rgba(255,255,255,.14)}
.evt-simpanel.rdy{background:linear-gradient(135deg,rgba(56,229,140,.16),rgba(255,209,102,.09));border-color:rgba(56,229,140,.55)}
.evt-simpanel b{display:flex;align-items:center;gap:7px;font-size:16px;color:#fff}
.evt-simpanel small{display:block;font-size:13px;color:var(--muted);margin-top:2px}
.evt-actions{display:flex;flex-wrap:wrap;gap:12px;align-items:center}
.evt-actions .btn{display:inline-flex;align-items:center;gap:8px}
@media(max-width:860px){.evt-detail{grid-template-columns:1fr}.evt-nav-btn{display:none}.evt-card{flex:0 0 285px;min-height:420px}}
.short .evt-card{flex:0 0 265px;min-height:300px}.short .evt-hero{height:115px}.short .evt-body{padding:10px 12px 12px;gap:6px}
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
        ? `${ico('gold')} ${TIER_GOLD[0].toLocaleString('fr-FR')} → ${TIER_GOLD[maxIdx].toLocaleString('fr-FR')} or`
        : ev.kind === 'gear'
          ? `${ico('shield')} 1–3 équipements · ${ico('steel')} ${TIER_STEEL[maxIdx]}`
          : ev.kind === 'el_shards'
            ? `${shardIco(ev.reqEl)} ${TIER_SHARDS[0]} → ${TIER_SHARDS[maxIdx]} éclats ${req ? req.n : ''}`
            : `${ico('crown')} ${TIER_LEG[0]} → ${TIER_LEG[maxIdx]} éclats ${legC ? legC.name : 'Légendaire'}`;
      return `<button class="evt-card${ci.open ? '' : ' closed'}" style="--ec:${ev.col}" data-x="evt:open:${ev.id}">
        <div class="evt-hero">
          <img class="evt-hero-img" src="${ev.art}" alt="" loading="lazy">
          <div class="evt-hero-top">
            <span class="evt-pill ${ci.open ? 'open' : 'wait'}">${ci.open ? `● Actif · ${ci.remTxt}` : `⏳ ${ci.remTxt}`}</span>
            ${ci.open ? `<span class="evt-pill"><span class="evt-dots">${dots}</span>${tr}/${ev.tries}</span>` : `<span class="evt-pill">Cycle ${ev.cycle}j</span>`}
          </div>
          <div class="evt-hero-emblem">${ev.cat === 'leg' ? ico('crown', 'eico md') : ev.cat === 'el' ? shardIco(ev.reqEl, 'eico md') : ico(ev.ico, 'eico md')}</div>
        </div>
        <div class="evt-body">
          <div>
            <h3>${ev.name}</h3>
            <p class="evt-sub">${ev.sub}</p>
          </div>
          <div class="evt-card-rew">
            <span>${rewSummary}</span>
            ${simReady > 0 ? `<span class="sim">${ico('sim')} Sim ×${simReady}</span>` : ''}
          </div>
          <div class="evt-meta">
            ${req ? `<span class="evt-pill req">Équipe : ${ico(req.ico)} ${req.n}</span>` : `<span class="evt-pill">Équipe libre</span>`}
            ${foe ? `<span class="evt-pill">vs ${ico(foe.ico)} ${foe.n}</span>` : `<span class="evt-pill">vs Mixte</span>`}
          </div>
          <div class="evt-prog">
            <div class="evt-prog-row"><span>${ev.tiers} paliers · Cycle ${ev.cycle}j</span><b>★ ${totStars}/${maxStars}</b></div>
            <div class="evt-pbar"><i style="width:${pct}%"></i></div>
          </div>
          <div class="evt-cta">${ci.open ? (tr > 0 ? `${ico('sword')} Jouer (${tr} essai${tr > 1 ? 's' : ''})` : 'Essais épuisés (voir)') : 'Voir les paliers'}</div>
        </div>
      </button>`;
    }).join('');

    return nav('Événements') + `<main class="evt-pg">
      <p class="lead" style="margin:4px 0 14px">Fais défiler de gauche à droite pour choisir ton épreuve. Finis un palier <b>★★★ sans perdre aucun dragon</b> pour débloquer la <b>Simulation</b> !</p>
      ${st.toast ? `<p class="note bad">${st.toast}</p>` : ''}
      <div class="evt-tabs">
        <button class="chip${st.tab === 'all' ? ' on' : ''}" data-x="evt:tab:all">Tous (${EVENTS.length})</button>
        <button class="chip${st.tab === 'res' ? ' on' : ''}" data-x="evt:tab:res">${ico('gold')} Or & Équipements</button>
        <button class="chip${st.tab === 'el' ? ' on' : ''}" data-x="evt:tab:el">${ico('shards_all')} Éclats Élémentaires</button>
        <button class="chip${st.tab === 'leg' ? ' on' : ''}" data-x="evt:tab:leg">${ico('crown')} Épreuves Légendaires</button>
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
      rewCards.push(`<div class="evt-rewcard">${legC ? pic(legC) : `<span class="ri-box">${ico('crown', 'eico md')}</span>`}<div><b>+${pv.legShards} éclats</b><small>${legC ? legC.name + ' (Lég.)' : 'Légendaire'}</small></div></div>`);
    }
    if (pv.shards) {
      rewCards.push(`<div class="evt-rewcard"><span class="ri-box">${shardIco(ev.reqEl, 'eico md')}</span><div><b>+${pv.shards} éclats</b><small>Dragons ${req ? req.n : ''}</small></div></div>`);
    }
    if (pv.gearN) {
      rewCards.push(`<div class="evt-rewcard"><span class="ri-box">${ico('shield', 'eico md')}</span><div><b>+${pv.gearN} équipement${pv.gearN > 1 ? 's' : ''}</b><small>Rareté palier ${ROMAN[tIdx]}</small></div></div>`);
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
        return `<div class="evt-slot${idx === 0 ? ' lead' : ''}">${idx === 0 ? '<span class="evt-lead-tag">👑 CHEF</span>' : ''}<div style="width:56px;height:56px;border-radius:50%;border:2px dashed rgba(255,255,255,.18);display:grid;place-items:center;color:rgba(255,255,255,.3);font-weight:800">#${idx + 1}</div><small>Vide</small></div>`;
      }
      const c = byId(id), o = SV.owned[id];
      return `<div class="evt-slot filled${idx === 0 ? ' lead' : ''}">
        ${idx === 0 ? '<span class="evt-lead-tag">👑 CHEF</span>' : ''}
        ${pic(c)}
        <b>${c.name}</b>
        <small>Niv. ${o.l}</small>
        <div class="evt-slot-acts">
          ${idx > 0 ? `<button type="button" class="evt-slot-btn" data-x="evt:lead:${id}" title="Nommer Chef">👑 Chef</button>` : ''}
          <button type="button" class="evt-slot-btn rm" data-x="evt:pick:${id}" title="Retirer">✕</button>
        </div>
      </div>`;
    }).join('');

    const campBar = (window.Camps && Camps.barre && team.length) ? Camps.barre('evt', team) : '';

    const picksHtml = elig.length ? elig.map(id => {
      const c = byId(id), pos = team.indexOf(id), on = pos >= 0, o = SV.owned[id];
      return `<button class="evt-pk${on ? ' on' : ''}" data-x="evt:pick:${id}">${on ? `<span class="evt-pk-ord">${pos === 0 ? '👑' : (pos + 1)}</span>` : ''}${pic(c)}<b>${c.name}</b><small>Niv. ${o.l}</small></button>`;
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
          <div class="evt-b-art"><img src="${ev.art}" alt=""></div>
          <div>
            <h2>${ev.name}</h2>
            <p>${ev.sub}</p>
            <div class="evt-meta" style="margin-top:7px">
              <span class="evt-pill ${ci.open ? 'open' : 'wait'}">${ci.open ? `● Actif · ${ci.remTxt}` : `⏳ Revient dans ${ci.remTxt}`}</span>
              ${req ? `<span class="evt-pill req" style="--ec:${ev.col}">Équipe : ${ico(req.ico)} ${req.n}</span>` : `<span class="evt-pill">Équipe libre</span>`}
              ${foe ? `<span class="evt-pill">vs ${ico(foe.ico)} ${foe.n}</span>` : ''}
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
              <b>${stars === 3 ? `${ico('sim', 'eico md')} Simulation débloquée (★★★)` : '🔒 Simulation verrouillée'}</b>
              <small>${stars === 3 ? `Récupère instantanément les récompenses · ${tr}/${ev.tries} essais restants` : 'Termine ce palier sans perdre aucun dragon (3★) pour débloquer la simulation'}</small>
            </div>
            <div class="evt-actions">
              <button class="btn${stars === 3 ? '' : ' ghost'}" data-x="evt:sim:${ev.id}:${tIdx}:1"${ci.open && tr > 0 && stars === 3 ? '' : ' disabled'}>${ico('sim')} Simuler ×1</button>
              ${stars === 3 && tr > 1 && ci.open ? `<button class="btn" data-x="evt:sim:${ev.id}:${tIdx}:${tr}">${ico('sim')} Tout simuler (×${tr})</button>` : ''}
            </div>
          </div>
          <div>
            <h3 style="margin:0 0 8px">Adversaires (niv. ${TIER_LVL[tIdx]})</h3>
            <div class="foes">${foesHtml}</div>
          </div>
          <div>
            <div class="evt-team-hd">
              <h3 style="margin:0">Ton équipe ${req ? req.n : ''} (${team.length}/5 · puissance ${teamPwr.toLocaleString('fr-FR')})</h3>
              <div class="evt-team-tools">
                <button type="button" class="btn ghost" data-x="evt:best">⚡ Meilleurs</button>
                <button type="button" class="btn ghost" data-x="evt:clear">🗑️ Vider</button>
              </div>
            </div>
            ${campBar}
            <div class="evt-slots">${slotsHtml}</div>
            <div class="evt-picks">${picksHtml}</div>
          </div>
          <div class="evt-actions">
            <button class="btn big" data-x="evt:go:${ev.id}:${tIdx}"${ci.open && tr > 0 && team.length ? '' : ' disabled'}>${ico('sword')} Combattre · Palier ${ROMAN[tIdx]} (${tr}/${ev.tries})</button>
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
    if (a === 'lead') { const ev = EVENTS.find(e => e.id === st.sel); if (ev) makeLeader(ev, p[1]); return; }
    if (a === 'best') { const ev = EVENTS.find(e => e.id === st.sel); if (ev) autoBest(ev); return; }
    if (a === 'clear') { const ev = EVENTS.find(e => e.id === st.sel); if (ev) clearTeam(ev); return; }
    if (a === 'go') return launch(p[1], parseInt(p[2], 10) || 0);
    if (a === 'sim') return simulate(p[1], parseInt(p[2], 10) || 0, parseInt(p[3], 10) || 1);
    if (a === 'closeSim') { st.simLoot = null; return _('render')(); }
    if (a === 'scroll') {
      const rail = document.getElementById('evt-rail');
      if (rail) rail.scrollBy({ left: (parseInt(p[1], 10) || 1) * 370, behavior: 'smooth' });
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
