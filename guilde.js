/* Arène des Dragons — Guilde, Campagne Coop (15 étapes) & Raid Coop 3D (3 Tiers · Map 10× · Boss en direct 10 dragons · Récompenses au %).
   Fichier autonome : sans lui, index.html fonctionne normalement.
   Les guildes sont gardées sur le serveur du jeu (routes /api/guilde…), liées au COMPTE (window.Compte : enLigne, appel).
   Le salon Coop en direct (2 joueurs, chacun joue ses 5 dragons en temps réel) réutilise Duel / NET sans toucher au serveur. */
(function () {
  'use strict';
  let EV = null;
  const _ = c => EV(c);

  const CSS = `
.gld-pg{padding:10px 14px 32px;max-width:980px;margin:0 auto;color:#f5f0ff}
.gld-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 12px}
.gld-hero{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;background:linear-gradient(135deg,rgba(44,30,82,.85),rgba(18,13,36,.92));border:1.5px solid rgba(255,209,102,.38);margin-bottom:12px;flex-wrap:wrap}
.gld-crest{width:52px;height:52px;border-radius:14px;background:linear-gradient(145deg,#ffd166,#b86b14);color:#1b102c;font:900 18px/52px Inter,sans-serif;text-align:center;flex:none;box-shadow:0 4px 16px rgba(255,179,71,.35)}
.gld-hero h2{margin:0;font-size:18px;color:#fff6dc}.gld-hero p{margin:3px 0 0;font-size:12px;color:rgba(235,228,255,.78)}
.gld-hero .gld-hx{flex:1 1 200px;min-width:0}
.gld-code{font:900 15px/1 ui-monospace,Consolas,monospace;letter-spacing:.12em;color:#ffd166}
.gld-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-bottom:12px}
.gld-card{padding:12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12)}
.gld-card h3{margin:0 0 6px;font-size:14.5px;color:#ffd166}
.gld-card p{margin:0 0 8px;font-size:12.5px;color:rgba(235,228,255,.82)}
.gld-inp{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(10,6,22,.7);color:#fff;font:600 13px Inter,sans-serif;margin-bottom:8px}
.gld-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:11px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);margin-bottom:6px}
.gld-row.on{border-color:#ffd166;background:rgba(255,209,102,.12)}
.gld-row b{font-size:13px}.gld-row small{display:block;font-size:11px;color:rgba(230,222,255,.72)}
.gld-row .gld-act{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.gld-warn{padding:8px 12px;border-radius:11px;background:rgba(255,90,95,.14);border:1px solid rgba(255,90,95,.45);font-size:12.5px;margin:0 0 10px}
.gld-info{padding:8px 12px;border-radius:11px;background:rgba(110,180,255,.10);border:1px solid rgba(110,180,255,.35);font-size:12.5px;margin:0 0 10px}
.gld-mbar{height:7px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden;margin:5px 0}
.gld-mbar i{display:block;height:100%;background:linear-gradient(90deg,#ffd166,#7cf2a3)}

/* Salon Coop en Direct */
.gld-live{padding:11px 14px;border-radius:14px;margin-bottom:12px;background:linear-gradient(135deg,rgba(124,58,237,.22),rgba(20,12,44,.9));border:1.5px solid rgba(167,139,250,.5)}
.gld-live-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.gld-live-top b{font-size:14px;color:#e9d5ff}
.gld-live-badge{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;font:800 11px Inter,sans-serif;background:rgba(124,242,163,.16);border:1px solid #7cf2a3;color:#b8ffd0}
.gld-live-badge.wait{background:rgba(255,209,102,.15);border-color:#ffd166;color:#ffe699}
.gld-live-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px}
.gld-live-bar .gld-inp{width:130px;margin:0;text-transform:uppercase;letter-spacing:.12em;text-align:center}

/* Tiers & Raids */
.gld-tiers{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px}
.gld-tbtn{padding:10px;border-radius:12px;border:1.5px solid rgba(255,255,255,.14);background:rgba(18,12,34,.75);color:#fff;text-align:left;cursor:pointer}
.gld-tbtn.on{border-color:var(--tc,#ffd166);background:color-mix(in srgb,var(--tc,#ffd166) 16%,rgba(18,12,34,.85));box-shadow:0 0 16px color-mix(in srgb,var(--tc,#ffd166) 28%,transparent)}
.gld-tbtn b{display:block;font-size:13px;color:var(--tc,#ffd166)}
.gld-tbtn small{display:block;font-size:11px;color:rgba(235,228,255,.8);margin-top:2px;line-height:1.3}
.gld-bosses{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin-bottom:12px}
.gld-bcard{padding:11px;border-radius:13px;border:1.5px solid rgba(255,255,255,.14);background:rgba(20,14,38,.76);cursor:pointer;text-align:left;color:#fff}
.gld-bcard.on{border-color:#ffd166;background:rgba(255,209,102,.14)}
.gld-bcard b{display:block;font-size:14px;color:#ffd166}.gld-bcard small{display:block;font-size:11px;color:rgba(235,228,255,.8);margin-top:2px}
.gld-best{display:inline-block;margin-top:5px;padding:2px 8px;border-radius:999px;background:rgba(124,242,163,.15);border:1px solid rgba(124,242,163,.4);color:#9bf7be;font:800 10.5px Inter,sans-serif}
.gld-milestones{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 12px}
.gld-ms{flex:1 1 90px;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.12);text-align:center;font-size:11px}
.gld-ms b{display:block;color:#ffd166;font-size:12px}

/* Campagne Coop de Guilde */
.gld-ch{margin-bottom:14px;padding:12px 14px;border-radius:15px;background:rgba(20,13,40,.75);border:1.5px solid rgba(255,255,255,.12)}
.gld-ch-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap}
.gld-ch-h b{font-size:15px;color:#ffd166}
.gld-ch-h small{font-size:11.5px;color:#d6ccf0}
.gld-stages{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px}
.gld-st{padding:10px;border-radius:12px;border:1.5px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:#fff;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:3px}
.gld-st.cur{border-color:#ffd166;background:rgba(255,209,102,.13);box-shadow:0 0 14px rgba(255,209,102,.2)}
.gld-st.done{border-color:#5fbf4e;background:rgba(95,191,78,.1)}
.gld-st.lock{opacity:.45;cursor:default}
.gld-st b{font-size:12.5px;color:#fff6dc}.gld-st small{font-size:10.5px;color:#cfc5eb}
.gld-st em{font-style:normal;font-size:10.5px;font-weight:800;color:#ffd166;margin-top:2px}

/* HUD du Raid Auto 3D (Grande Map 10x) */
.raid-hud{position:fixed;inset:0;pointer-events:none;z-index:8;font-family:Inter,system-ui,sans-serif}
.raid-top{position:fixed;top:calc(6px + var(--st,0px));left:calc(8px + var(--sl,0px));right:calc(8px + var(--sr,0px));display:flex;align-items:center;justify-content:space-between;gap:8px;pointer-events:auto;flex-wrap:wrap}
.raid-pill{padding:6px 13px;border-radius:99px;background:rgba(12,8,26,.86);border:1.5px solid rgba(255,209,102,.55);color:#fff6dc;font:800 12px/1.2 Inter,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.5)}
.raid-pill small{color:#7cf2a3;font-weight:700;margin-left:6px}
.raid-tools{display:flex;gap:6px;flex-wrap:wrap}
.raid-bot{position:fixed;left:calc(8px + var(--sl,0px));right:calc(8px + var(--sr,0px));bottom:calc(8px + var(--sb,0px));display:flex;align-items:flex-end;justify-content:space-between;gap:8px;pointer-events:none;flex-wrap:wrap}
.raid-teams{display:flex;flex-direction:column;gap:5px;pointer-events:auto}
.raid-team{display:flex;gap:5px;flex-wrap:wrap}
.raid-u{width:64px;padding:4px 5px;border-radius:10px;background:rgba(12,8,26,.85);border:1px solid rgba(110,180,255,.5);color:#fff;font-size:10px;text-align:center}
.raid-u.ally{border-color:rgba(124,242,163,.55)}
.raid-u.ko{opacity:.38;filter:grayscale(1);border-color:rgba(255,90,95,.5)}
.raid-u b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10px}
.raid-u i{display:block;height:4px;border-radius:99px;background:rgba(255,255,255,.16);overflow:hidden;margin-top:3px}
.raid-u i em{display:block;height:100%;background:#5eead4}
.raid-u.ally i em{background:#86efac}
.raid-u.ko i em{background:#ff5a5f}
.raid-log{max-width:290px;padding:7px 11px;border-radius:10px;background:rgba(12,8,26,.82);border:1px solid rgba(255,255,255,.16);font-size:11.5px;color:#efe9ff;line-height:1.32}

/* Barre % Boss & Tour Coop en combat manuel (placée proprement au-dessus de la barre d'actions, zéro chevauchement) */
.gld-bossbar{position:fixed;bottom:calc(126px + var(--sb,0px));left:50%;transform:translateX(-50%);z-index:12;width:min(440px,calc(100vw - 24px));
  padding:6px 12px;border-radius:12px;background:rgba(12,7,26,.88);border:1.5px solid rgba(255,209,102,.55);color:#fff6ec;font-family:Inter,sans-serif;pointer-events:none;box-shadow:0 6px 20px rgba(0,0,0,.55)}
.gld-bb-top{display:flex;justify-content:space-between;align-items:center;font:800 11.5px Inter,sans-serif;margin-bottom:4px}
.gld-bb-top em{font-style:normal;color:#ffd166}
.gld-bb-track{position:relative;height:8px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden}
.gld-bb-fill{height:100%;background:linear-gradient(90deg,#f59e0b,#ef4444,#a855f7);transition:width .25s}
.gld-bb-marks{display:flex;justify-content:space-between;margin-top:3px;font:700 9.5px Inter,sans-serif;color:rgba(235,228,255,.55)}
.gld-bb-marks span.hit{color:#7cf2a3}
.gld-turn-banner{position:fixed;bottom:calc(182px + var(--sb,0px));left:50%;transform:translateX(-50%);z-index:13;padding:6px 14px;border-radius:99px;
  background:rgba(88,28,135,.92);border:1.5px solid #d8b4fe;color:#fff;font:800 12px Inter,sans-serif;display:flex;align-items:center;gap:8px}
@media(max-width:600px){.gld-tiers{grid-template-columns:1fr}}
`;

  /* ==================== 3 TIERS DE DIFFICULTÉ (BOSS SUPER DURS) ==================== */
  const TIERS = [
    {
      id: 1, name: 'Tier I — Éveillé', col: '#fbbf24',
      sub: 'Boss très solide · pertes probables · 100 % difficile',
      lvOff: 3, p1Hp: 1.0, p1Atk: 1.05, p1Extra: 0,
      bossGh: 14, bossAtk: 1.45, rageStep: 0.14, rewMul: 1.0, gearTier: 2
    },
    {
      id: 2, name: 'Tier II — Cataclysme', col: '#f97316',
      sub: 'Boss brutal · normal de tomber entre 30 % et 65 %',
      lvOff: 7, p1Hp: 1.4, p1Atk: 1.42, p1Extra: 2,
      bossGh: 28, bossAtk: 1.85, rageStep: 0.18, rewMul: 1.75, gearTier: 3
    },
    {
      id: 3, name: 'Tier III — Cauchemar', col: '#ef4444',
      sub: 'Boss impitoyable · survie extrême · récompenses massives au %',
      lvOff: 12, p1Hp: 1.85, p1Atk: 1.85, p1Extra: 4,
      bossGh: 52, bossAtk: 2.35, rageStep: 0.24, rewMul: 2.8, gearTier: 3
    }
  ];

  /* Paliers de récompenses au % de dégâts infligés au Boss */
  const PCT_TIERS = [
    { min: 100, name: 'VAINCU (100 %)', col: '#ffd166', mul: 1.15, chest: true, gear: true, craft: 2 },
    { min: 75,  name: 'Palier Platine (75 %+)', col: '#67e8f9', mul: 0.88, chest: false, gear: true, craft: 2 },
    { min: 50,  name: 'Palier Or (50 %+)', col: '#fbbf24', mul: 0.65, chest: false, gear: false, craft: 1 },
    { min: 25,  name: 'Palier Argent (25 %+)', col: '#cbd5e1', mul: 0.42, chest: false, gear: false, craft: 1 },
    { min: 10,  name: 'Palier Bronze (10 %+)', col: '#d97706', mul: 0.22, chest: false, gear: false, craft: 0 }
  ];

  const RAIDS = [
    {
      id: 'r_volcan', name: 'Bastion du Magma', sub: 'Armée de cendres · Boss Géant Kaldera', env: 'volcan',
      waves: [['orque', 'gobelin', 'hyene', 'bandit', 'orque'], ['troll', 'berserker', 'forban', 'sorciere', 'troll']],
      extraFoes: ['berserker', 'troll', 'sorciere', 'orque'],
      boss: 'kaldera', bossName: 'Kaldera · Colosse du Magma',
      rew: { gold: 1200, pearl: 30, medal: 40, steel: 36 }
    },
    {
      id: 'r_abysse', name: 'Citadelle des Abysses', sub: 'Garde abyssale · Boss Géant Léviathan', env: 'plage',
      waves: [['forban', 'harpon', 'crocodile', 'forban', 'corbeau'], ['givreux', 'troll', 'harpon', 'mage', 'givreux']],
      extraFoes: ['givreux', 'mage', 'crocodile', 'troll'],
      boss: 'leviathan', bossName: 'Léviathan · Souverain des Abysses',
      rew: { gold: 1650, pearl: 42, medal: 55, steel: 48 }
    },
    {
      id: 'r_neant', name: 'Trône du Néant', sub: 'Légion d’ombres · Boss Géant Nihil', env: 'nuit',
      waves: [['squelette', 'assassin', 'chauvesouris', 'mage', 'squelette'], ['chevalier', 'sentinelle', 'necro', 'panthere', 'chevalier']],
      extraFoes: ['chevalier', 'necro', 'sentinelle', 'assassin'],
      boss: 'nihil', bossName: 'Nihil · Seigneur du Néant',
      rew: { gold: 2300, pearl: 60, medal: 80, steel: 64 }
    }
  ];

  /* ==================== CAMPAGNE COOP DE GUILDE (3 CHAPITRES · 15 ÉTAPES) ==================== */
  const CAMP_COOP = [
    {
      ch: 1, title: 'Chapitre I — La Brèche des Cendres', env: 'volcan',
      desc: 'Unissez vos 10 dragons pour repousser les légions volcaniques jusqu’à Kaldera.',
      stages: [
        { id: 1, n: 'Avant-poste de lave', lvOff: 0, waves: [['orque', 'gobelin', 'hyene', 'bandit', 'orque', 'gobelin']], rew: { gold: 550, steel: 16, medal: 15 } },
        { id: 2, n: 'Pont de basalte', lvOff: 1, waves: [['orque', 'bandit', 'sorciere', 'hyene', 'orque'], ['troll', 'forban', 'gobelin', 'sorciere', 'bandit']], rew: { gold: 650, steel: 20, medal: 18 } },
        { id: 3, n: 'Forges embrasées', lvOff: 2, waves: [['troll', 'berserker', 'sorciere', 'orque', 'forban', 'hyene']], rew: { gold: 780, pearl: 12, steel: 22, medal: 22 } },
        { id: 4, n: 'Garde de cendre', lvOff: 3, waves: [['berserker', 'troll', 'sorciere', 'forban', 'orque'], ['berserker', 'troll', 'mage', 'sorciere', 'chevalier']], rew: { gold: 920, pearl: 16, steel: 26, medal: 26 } },
        { id: 5, n: 'Boss : Kaldera', lvOff: 4, boss: true, waves: [['troll', 'berserker', 'sorciere', 'orque', 'forban'], [{ id: 'kaldera', giant: true, gh: 9.5, ax: 1.35 }]], rew: { gold: 1500, pearl: 30, steel: 40, medal: 45, chest: 1 } }
      ]
    },
    {
      ch: 2, title: 'Chapitre II — Le Siège de la Banquise', env: 'glacier',
      desc: 'Affrontez les tempêtes de givre et les colosses glacés avec votre escouade combinée.',
      stages: [
        { id: 6, n: 'Rive gelée', lvOff: 4, waves: [['givreux', 'harpon', 'crocodile', 'corbeau', 'forban', 'givreux']], rew: { gold: 950, steel: 26, medal: 25 } },
        { id: 7, n: 'Faille polaire', lvOff: 5, waves: [['givreux', 'mage', 'harpon', 'troll', 'corbeau'], ['givreux', 'crocodile', 'mage', 'berserker', 'harpon']], rew: { gold: 1100, pearl: 18, steel: 30, medal: 30 } },
        { id: 8, n: 'Bastion de glace', lvOff: 6, waves: [['troll', 'givreux', 'mage', 'sentinelle', 'harpon', 'crocodile']], rew: { gold: 1250, pearl: 22, steel: 34, medal: 34 } },
        { id: 9, n: 'Garde abyssale', lvOff: 7, waves: [['givreux', 'sentinelle', 'mage', 'troll', 'harpon'], ['chevalier', 'givreux', 'mage', 'troll', 'sentinelle']], rew: { gold: 1400, pearl: 26, steel: 38, medal: 38 } },
        { id: 10, n: 'Boss : Léviathan', lvOff: 8, boss: true, waves: [['givreux', 'sentinelle', 'mage', 'troll', 'harpon'], [{ id: 'leviathan', giant: true, gh: 13.5, ax: 1.55 }]], rew: { gold: 2100, pearl: 42, steel: 54, medal: 60, chest: 1 } }
      ]
    },
    {
      ch: 3, title: 'Chapitre III — La Citadelle du Voile', env: 'nuit',
      desc: 'Assaut coopératif ultime au cœur du Néant. Coordination et endurance indispensables.',
      stages: [
        { id: 11, n: 'Portes d’obsidienne', lvOff: 8, waves: [['squelette', 'assassin', 'necro', 'chauvesouris', 'chevalier', 'mage']], rew: { gold: 1500, pearl: 26, steel: 40, medal: 42 } },
        { id: 12, n: 'Allée des spectres', lvOff: 9, waves: [['assassin', 'necro', 'panthere', 'chevalier', 'squelette'], ['sentinelle', 'necro', 'assassin', 'mage', 'chevalier']], rew: { gold: 1700, pearl: 32, steel: 46, medal: 48 } },
        { id: 13, n: 'Sanctuaire brisé', lvOff: 10, waves: [['chevalier', 'sentinelle', 'necro', 'assassin', 'panthere', 'mage']], rew: { gold: 1900, pearl: 36, steel: 52, medal: 55 } },
        { id: 14, n: 'Légion du Néant', lvOff: 11, waves: [['chevalier', 'sentinelle', 'necro', 'panthere', 'assassin'], ['chevalier', 'sentinelle', 'necro', 'mage', 'berserker', 'assassin']], rew: { gold: 2150, pearl: 42, steel: 58, medal: 62 } },
        { id: 15, n: 'Boss Final : Nihil', lvOff: 12, boss: true, waves: [['chevalier', 'sentinelle', 'necro', 'assassin', 'mage'], [{ id: 'nihil', giant: true, gh: 19.0, ax: 1.75 }]], rew: { gold: 3200, pearl: 70, steel: 85, medal: 95, chest: 1 } }
      ]
    }
  ];

  const MISSIONS = [
    { id: 'm1', t: 'Lancer 1 Raid coop avec un allié', goal: 1, rew: { gold: 600, pearl: 15 } },
    { id: 'm2', t: 'Infliger au moins 25 % à un Boss de Raid (ou le vaincre)', goal: 1, rew: { gold: 1200, pearl: 30, gems: 30 } },
    { id: 'm3', t: 'Terrasser 15 ennemis sur la Grande Arène 3D', goal: 15, rew: { steel: 45, medal: 25 } },
    { id: 'm4', t: 'Réussir 2 étapes de Campagne Coop de Guilde', goal: 2, rew: { gold: 1000, pearl: 25, medal: 35 } }
  ];

  const MERCENAIRE = { nom: 'Mercenaire', ids: ['brasero', 'givrelame', 'sylve', 'rocaille', 'fulgur'], s: 2 };
  const RECHARGE = 30000;

  const st = {
    tab: 'raid', raidIdx: 0, tierIdx: 0, allyNom: '', note: '', noteBad: 0, active: false, raid: null,
    srv: { v: undefined, t: 0, busy: 0, err: '', qui: '' },
    f: {}, pend: 0, conf: { kick: '', leave: 0 }, envoye: '', rate: '', pret: 0, pretMsg: '', act: 0,
    camWide: true
  };

  /* ==================== SALON COOP EN DIRECT (2 JOUEURS SUR DUEL / NET) ==================== */
  const L2K = { b: 'basic', s: 'special', d: 'special2', u: 'ult' };
  const K2L = { basic: 'b', special: 's', special2: 'd', ult: 'u' };
  const RX = /^(\d+)([bsdu])(\d+)~([0-9a-z]{3})(?:_(\d+))?$/;

  const GC = {
    on: 0, host: 0, moi: 0, code: '', seul: 0, pp: null,
    runId: 0, launched: 0, a: [], ai: [], err: '', msg: ''
  };

  function gcSet(p) { if (GC.on) try { _('netSet')(p) } catch (e) { } }
  function gcPair() {
    if (!GC.on) return null;
    const D = window.Duel ? Duel.etat : null;
    if (D && D.pair && D.pair.mo === 'gld') return D.pair;
    const NET = _('NET');
    const found = (NET && NET.peers || []).find(x => x.p && x.p.mo === 'gld' && x.p.c === GC.code);
    return found ? found.p : GC.pp;
  }
  const gcDeux = () => !!(GC.on && !GC.seul && gcPair() && gcPair().gfx);
  const gcLocal = () => !GC.on || !!GC.seul;

  function mySpecsStr() {
    const SV = _('SV'), gm = ensureSave(), byId = _('byId'), gearB = _('gearB');
    let ids = gm.t.filter(id => SV.owned[id] && byId(id)).slice(0, 5);
    if (!ids.length) ids = (SV.team || []).filter(id => SV.owned[id] && byId(id)).slice(0, 5);
    const r1 = x => Math.round((+x || 0) * 10) / 10;
    return ids.map((id, i) => {
      const o = SV.owned[id]; let g = null; try { g = gearB(id) } catch (e) { } g = g || {};
      return [id, o.l | 0 || 1, o.s | 0, r1(g.atk), r1(g.hp), r1(g.spd), r1(g.def), i].join('~');
    }).join(',');
  }
  function parseSpecsStr(str, ownFlag) {
    const byId = _('byId'), out = [];
    String(str || '').split(',').filter(Boolean).slice(0, 5).forEach((e, i) => {
      const a = e.split('~'), id = a[0], c = byId(id);
      if (!c) return;
      const g = { atk: +a[3] || 0, hp: +a[4] || 0, spd: +a[5] || 0, def: +a[6] || 0 };
      out.push({ id, l: Math.max(1, +a[1] || 1), s: Math.max(0, +a[2] || 0), g: (g.atk || g.hp || g.spd || g.def) ? g : 0, k: ownFlag * 100 + i, gOwn: ownFlag });
    });
    return out;
  }

  function gcCreate() {
    if (!window.Duel || !Duel.dispo()) { GC.err = 'Serveur temps réel indisponible : tu peux jouer avec les dragons prêtés par ta guilde.'; return _('render')() }
    gcQuit(true);
    const S = _('S'); S.gldNet = 1; window.__nop2p = true; GC.err = ''; GC.msg = '';
    Duel.creer(5);
  }
  function gcJoinCode(code) {
    code = String(code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
    if (code.length !== 5) { GC.err = 'Le code du salon coop fait 5 lettres.'; return _('render')() }
    if (!window.Duel || !Duel.dispo()) { GC.err = 'Serveur temps réel indisponible.'; return _('render')() }
    gcQuit(true);
    const S = _('S'); S.gldNet = 1; window.__nop2p = true; GC.err = ''; GC.msg = '';
    Duel.rejoindre(code);
  }
  function gcQuit(silent) {
    const S = _('S'), was = GC.on || S.gldNet;
    if (was) { try { if (window.Duel) Duel.quitter() } catch (e) { } }
    S.gldNet = 0; window.__nop2p = false;
    if (was) {
      const N = _('NET');
      ['mo', 'c', 'h', 'n', 'gfx', 'gcmd', 'ga', 'gai'].forEach(k => { if (N && N.me) delete N.me[k] });
    }
    Object.assign(GC, { on: 0, host: 0, moi: 0, code: '', seul: 0, pp: null, runId: 0, launched: 0, a: [], ai: [], msg: '' });
    if (!silent) _('render')();
  }
  function onJoin(code, host) {
    const S = _('S'), SV = _('SV');
    Object.assign(GC, { on: 1, host: host ? 1 : 0, moi: host ? 0 : 1, code, seul: 0, pp: null, runId: 0, launched: 0, a: [], ai: [], err: '', msg: '' });
    gcSet({ mo: 'gld', c: code, h: host ? 1 : 0, n: (SV.name || monNom() || 'Lieur').slice(0, 16), gfx: mySpecsStr(), gcmd: null, ga: '', gai: '' });
    S.screen = 'guilde';
    _('render')();
    onNet();
  }
  function onNet() {
    if (!GC.on) return;
    const p = gcPair();
    if (p) GC.pp = p;
    // Invité : écoute la commande de lancement envoyée par l'hôte (Raid ou Campagne Coop)
    if (!GC.host && p && p.gcmd) {
      try {
        const cmd = JSON.parse(p.gcmd);
        if (cmd && cmd.runId && cmd.runId !== GC.launched) {
          GC.launched = cmd.runId;
          GC.runId = cmd.runId;
          GC.a = []; GC.ai = []; GC.seul = 0;
          gcSet({ ga: cmd.runId + '#', gai: null });
          if (cmd.kind === 'raid') {
            st.raidIdx = cmd.raidIdx | 0;
            st.tierIdx = cmd.tierIdx | 0;
            startRaidAuto(cmd);
          } else if (cmd.kind === 'gcamp') {
            startCampStage(cmd.stageId, cmd);
          }
          return;
        }
      } catch (e) { }
    }
    pump();
    const S = _('S');
    if (S && S.screen === 'guilde' && !st.active) _('render')();
  }

  function attend(u) {
    const G = _('G');
    if (!G || !G.gcoop || gcLocal()) return false;
    if (u.team === 0) return (u.gOwn | 0) !== GC.moi;
    return !GC.host;
  }
  function isAI(u) {
    const G = _('G');
    if (!G || (G.kind !== 'raid' && G.kind !== 'gcamp')) return false;
    if (u.team === 1) return true;
    if (G.gcoop && !gcLocal()) {
      if ((u.gOwn | 0) !== GC.moi) return true; // géré via attend() / pump()
      return !!_('SV').auto;
    }
    return !!_('SV').auto;
  }
  function publie(u, k, t) {
    const G = _('G');
    if (!G || !G.gcoop || gcLocal()) return;
    const entry = G.units.indexOf(u) + K2L[k] + G.units.indexOf(t || u) + '~' + _('chk')();
    if (u.team === 1) {
      if (!GC.host) return;
      GC.ai.push(entry);
      gcSet({ gai: GC.runId + '#' + GC.ai.join('.') });
    } else {
      GC.a.push(entry);
      gcSet({ ga: GC.runId + '#' + GC.a.join('.') });
    }
  }
  function readActList(s, runId) {
    s = String(s || '');
    const i = s.indexOf('#');
    if (i < 0 || +s.slice(0, i) !== runId) return [];
    return s.slice(i + 1).split('.').filter(Boolean);
  }
  function pump() {
    const G = _('G');
    if (!G || !G.gcoop || !G.waitNet || G.over) return;
    const u = G.active; if (!u) return;
    if (!attend(u)) { G.waitNet = false; return _('aiTurn')(u) }
    const p = gcPair(); if (!p) return;
    const isFoe = u.team === 1;
    const list = readActList(isFoe ? p.gai : p.ga, GC.runId);
    const idx = isFoe ? (G.grcai | 0) : (G.grc | 0);
    const a = list[idx];
    if (!a) return;
    const m = RX.exec(a);
    const k = m && L2K[m[2]], t = m && G.units[+m[3]];
    if (!m || !k || +m[1] !== G.units.indexOf(u) || !t || t.dead) {
      GC.seul = 1; G.waitNet = false; _('render')(); return _('aiTurn')(u);
    }
    if (isFoe) G.grcai = idx + 1; else G.grc = idx + 1;
    G.waitNet = false;
    _('use')(k, t);
  }
  function finirSeul() {
    GC.seul = 1;
    const G = _('G');
    if (G && G.gcoop) {
      G.waitNet = false;
      if (G.active && G.active.team === 0 && !G.over) {
        G.busy = false; G.sel = null; _('autoTarget')(G.active);
      } else if (G.active && G.active.team === 1 && !G.over) {
        _('aiTurn')(G.active);
      }
      _('render')();
    }
  }

  /* ==================== SAUVEGARDE LOCALE (MISSIONS, RECORDS %, CAMPAGNE COOP) ==================== */
  function ensureSave() {
    const SV = _('SV');
    if (SV.guild) {
      const m = (SV.guild.m && typeof SV.guild.m === 'object') ? SV.guild.m : {};
      SV.guildM = { m1: m.m1 | 0, m2: m.m2 | 0, m3: m.m3 | 0, m4: 0, cl: Object.assign({}, m.cl || {}), t: [], best: {}, camp: 0 };
      SV.guild = null;
      try { _('save')() } catch (e) { }
    }
    if (!SV.guildM || typeof SV.guildM !== 'object') SV.guildM = { m1: 0, m2: 0, m3: 0, m4: 0, cl: {}, t: [], best: {}, camp: 0 };
    const gm = SV.guildM;
    if (!gm.cl || typeof gm.cl !== 'object') gm.cl = {};
    if (!Array.isArray(gm.t)) gm.t = [];
    if (!gm.best || typeof gm.best !== 'object') gm.best = {};
    if (typeof gm.camp !== 'number') gm.camp = 0;
    return gm;
  }
  const dansGuilde = () => !!(st.srv.v && st.srv.v.guilde);
  function prog(k, n = 1) {
    if (!dansGuilde()) return;
    const gm = ensureSave();
    gm[k] = (gm[k] || 0) + n;
  }
  function validIds(ids) {
    const byId = _('byId');
    return (ids || []).filter(id => !!byId(id));
  }

  /* ==================== LIAISON SERVEUR GUILDE ==================== */
  const C = () => window.Compte || null;
  const aLApi = () => { const c = C(); return !!(c && typeof c.appel === 'function' && typeof c.enLigne === 'function') };
  const enLigne = () => { try { return aLApi() && !!C().enLigne() } catch (e) { return false } };
  const monNom = () => { try { const s = C() && C().session(); return s ? s.nom : '' } catch (e) { return '' } };
  const memeNom = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();

  const MSG = {
    reseau: 'Serveur injoignable : vérifie ta connexion et réessaie.',
    hors: 'Il faut être connecté à ton compte en ligne.',
    session: 'Session expirée : reconnecte-toi.',
    trop_de_requetes: 'Trop de requêtes : patiente un peu.'
  };
  function msgDe(er) {
    if (!er) return 'Échec inattendu : réessaie.';
    if (MSG[er.code]) return MSG[er.code];
    if (er.msg) return er.msg;
    if (er.st >= 500) return 'Le serveur a un souci : réessaie dans un moment.';
    return 'Échec inattendu : réessaie.';
  }
  const injoignable = er => !!er && (er.code === 'reseau' || er.code === 'hors' || er.st >= 500 || er.st === 429);

  function redessiner() {
    let S; try { S = _('S') } catch (e) { return }
    if (!S || S.screen !== 'guilde' || st.active) return;
    const a = document.activeElement;
    if (a && a.classList && a.classList.contains('gld-inp')) { st.pend = 1; return }
    st.pend = 0; _('render')();
  }
  function garder(d) {
    if (!d || typeof d !== 'object' || !('guilde' in d)) return;
    st.srv.v = d; st.srv.t = Date.now(); st.srv.err = '';
    if (!d.guilde) { st.envoye = ''; st.allyNom = '' }
  }
  function verifierQui() {
    const n = monNom().toLowerCase();
    if (st.srv.qui !== n) { st.srv = { v: undefined, t: 0, busy: 0, err: '', qui: n }; st.envoye = ''; st.rate = ''; st.allyNom = ''; st.conf = { kick: '', leave: 0 } }
  }
  function charger(force) {
    if (!enLigne() || st.srv.busy) return;
    if (!force && st.srv.t && Date.now() - st.srv.t < RECHARGE) return;
    const qui = st.srv.qui;
    st.srv.busy = 1; st.srv.t = Date.now();
    C().appel('GET', '/api/guilde').then(d => {
      if (st.srv.qui !== qui) return;
      garder(d);
      if (dansGuilde()) preter(false);
    }, er => {
      if (st.srv.qui !== qui) return;
      if (er && er.st === 401) st.srv.err = 'session';
      else if (er && (er.st === 404 || er.st === 405)) st.srv.err = 'absent';
      else st.srv.err = injoignable(er) ? 'injoignable' : (er && er.code) || 'injoignable';
    }).then(() => { if (st.srv.qui === qui) st.srv.busy = 0; redessiner() });
  }
  function agir(meth, chemin, corps, ok) {
    if (st.act) return;
    if (!enLigne()) { st.note = MSG.hors; st.noteBad = 1; return _('render')() }
    st.act = 1; _('render')();
    const qui = st.srv.qui;
    C().appel(meth, chemin, corps).then(d => {
      if (st.srv.qui !== qui) return;
      garder(d);
      st.note = typeof ok === 'function' ? ok(d) : ok; st.noteBad = 0;
      if (dansGuilde()) preter(false);
    }, er => {
      if (st.srv.qui !== qui) return;
      if (er && er.st === 401) st.srv.err = 'session';
      if (er && er.code === 'pas_de_guilde') { st.srv.t = 0; charger(true) }
      if (er && (er.st === 404 || er.st === 405) && !er.msg) st.srv.err = 'absent';
      st.note = msgDe(er); st.noteBad = 1;
    }).then(() => { st.act = 0; try { _('sfx')('ui') } catch (e) { } redessiner() });
  }

  function idsPret() {
    const SV = _('SV'), pOwn = _('pOwn'), gm = ensureSave();
    const ids = [];
    gm.t.concat(SV.team || []).forEach(id => { if (SV.owned[id] && ids.indexOf(id) < 0 && ids.length < 5) ids.push(id) });
    if (ids.length < 5) Object.keys(SV.owned).filter(id => ids.indexOf(id) < 0 && !!_('byId')(id)).sort((a, b) => pOwn(b) - pOwn(a)).forEach(id => { if (ids.length < 5) ids.push(id) });
    return ids.length === 5 ? ids : null;
  }
  function specsPret(ids) {
    const r1 = x => Math.round((+x || 0) * 10) / 10;
    return _('tspec')(ids).map(s => {
      const o = { id: s.id, l: s.l | 0, s: s.s | 0 }, g = s.g || {};
      const gg = { atk: r1(g.atk), hp: r1(g.hp), spd: r1(g.spd), def: r1(g.def) };
      if (gg.atk || gg.hp || gg.spd || gg.def) o.g = gg;
      return o;
    });
  }
  function niveauCompte() {
    try { const n = C().niveau(_('SV').cx).n; return n >= 1 && n <= 100 ? n : null } catch (e) { return null }
  }
  function preter(force) {
    if (!enLigne() || !dansGuilde() || st.pret) return;
    const ids = idsPret();
    if (!ids) { st.pretMsg = 'Il te faut 5 dragons pour prêter une équipe à ta guilde.'; return }
    const corps = { equipe: specsPret(ids), niveau: niveauCompte() }, txt = JSON.stringify(corps);
    if (!force && (txt === st.envoye || txt === st.rate)) return;
    const qui = st.srv.qui;
    st.pret = 1;
    C().appel('PUT', '/api/guilde/equipe', corps).then(d => {
      if (st.srv.qui !== qui) return;
      st.envoye = txt; st.rate = ''; st.pretMsg = ''; garder(d);
    }, er => {
      if (st.srv.qui !== qui) return;
      st.rate = txt;
      if (er && er.st === 401) st.srv.err = 'session';
      else if (er && er.code === 'pas_de_guilde') { st.srv.t = 0; setTimeout(() => charger(true), 0) }
      st.pretMsg = 'Équipe non prêtée : ' + msgDe(er);
    }).then(() => { st.pret = 0; redessiner() });
  }
  let tPret = 0;
  function preterBientot() {
    clearTimeout(tPret);
    tPret = setTimeout(() => { tPret = 0; if (!st.active) preter(false) }, 1500);
  }

  function membres() { const v = st.srv.v; return (v && v.guilde && Array.isArray(v.membres)) ? v.membres : [] }
  function moi() { const v = st.srv.v; return (v && v.moi) || { nom: monNom(), role: 'membre' } }
  function allies() {
    const me = moi().nom;
    return membres().filter(m => !memeNom(m.nom, me) && Array.isArray(m.equipe) && m.equipe.length);
  }
  function allieChoisi() {
    const l = allies();
    return l.find(m => memeNom(m.nom, st.allyNom)) || l[0] || null;
  }

  /* Résout les 2 équipes (5 hôte + 5 coéquipière) : soit salon live, soit guilde prêtée, soit mercenaire */
  function buildSquads(remoteCmd) {
    const SV = _('SV'), gm = ensureSave(), byId = _('byId');
    let myIds = gm.t.filter(id => SV.owned[id] && byId(id)).slice(0, 5);
    if (!myIds.length) myIds = (SV.team || []).filter(id => SV.owned[id] && byId(id)).slice(0, 5);
    if (remoteCmd && remoteCmd.p0 && remoteCmd.p1) {
      return {
        live: true,
        p0: parseSpecsStr(remoteCmd.p0, 0),
        p1: parseSpecsStr(remoteCmd.p1, 1),
        p0Name: remoteCmd.n0 || 'Hôte',
        p1Name: remoteCmd.n1 || 'Coéquipière',
        seed: remoteCmd.seed || 12345
      };
    }
    if (gcDeux()) {
      const pair = gcPair();
      const p0Str = GC.host ? mySpecsStr() : pair.gfx;
      const p1Str = GC.host ? pair.gfx : mySpecsStr();
      const myN = (SV.name || monNom() || 'Toi').slice(0, 16);
      const paN = (pair.n || 'Coéquipière').slice(0, 16);
      return {
        live: true,
        p0Str, p1Str,
        p0: parseSpecsStr(p0Str, 0),
        p1: parseSpecsStr(p1Str, 1),
        p0Name: GC.host ? myN : paN,
        p1Name: GC.host ? paN : myN,
        seed: (Math.random() * 1e9) | 0
      };
    }
    const ally = allieChoisi();
    const p0 = _('tspec')(myIds).map((s, i) => Object.assign({}, s, { k: i, gOwn: 0 }));
    const avgLv = p0.length ? Math.max(4, Math.round(p0.reduce((a, s) => a + s.l, 0) / p0.length)) : 10;
    const p1 = ally
      ? ally.equipe.filter(s => s && byId(s.id)).slice(0, 5).map((s, i) => ({ id: s.id, l: Math.max(1, s.l | 0), s: Math.max(0, s.s | 0), g: s.g || 0, k: 100 + i, gOwn: 1 }))
      : validIds(MERCENAIRE.ids).slice(0, 5).map((id, i) => ({ id, l: avgLv, s: MERCENAIRE.s, k: 100 + i, gOwn: 1 }));
    return {
      live: false,
      mercenaire: !ally,
      p0, p1,
      p0Name: (SV.name || monNom() || 'Toi').slice(0, 16),
      p1Name: ally ? ally.nom : 'Mercenaire',
      seed: (Math.random() * 1e9) | 0
    };
  }

  /* ==================== PHASE 1 RAID : ARÈNE 3D GÉANTE (10× PLUS GRANDE = 120 × 70) ==================== */
  function seededRng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }

  function startRaidAuto(remoteCmd) {
    if (!remoteCmd && !gcDeux()) {
      st.note = 'Il faut être connecté en direct avec ta coéquipière dans le Salon Coop pour lancer un Raid !';
      st.noteBad = 1;
      _('render')();
      return;
    }
    const raidDef = RAIDS[st.raidIdx] || RAIDS[0];
    const tierDef = TIERS[st.tierIdx] || TIERS[0];
    const sq = buildSquads(remoteCmd);
    if (!sq.p0.length) { st.note = 'Choisis au moins 1 dragon pour le Raid.'; st.noteBad = 1; _('render')(); return; }

    // Si on est hôte dans un salon live, on diffuse l'ordre de lancement à la coéquipière !
    if (sq.live && GC.host && !remoteCmd) {
      GC.runId = (Date.now() % 1000000) | 0;
      GC.launched = GC.runId;
      GC.a = []; GC.ai = [];
      const cmd = {
        kind: 'raid', runId: GC.runId, raidIdx: st.raidIdx, tierIdx: st.tierIdx,
        p0: sq.p0Str, p1: sq.p1Str, n0: sq.p0Name, n1: sq.p1Name, seed: sq.seed
      };
      gcSet({ gcmd: JSON.stringify(cmd), ga: GC.runId + '#', gai: GC.runId + '#' });
    }

    preter(false);
    if (!sq.mercenaire) prog('m1', 1);
    _('save')();

    const byId = _('byId'), statMul = _('statMul'), buildModel = _('buildModel'), T3 = _('T3'), V = _('V');
    const rng = seededRng(sq.seed);
    const allPl = sq.p0.concat(sq.p1);
    const avgLv = Math.max(6, Math.round(allPl.reduce((a, x) => a + x.l, 0) / allPl.length));
    const foeLv = Math.max(5, avgLv + tierDef.lvOff);

    const mkUnit = (spec, side, idx, owner) => {
      const c = byId(spec.id);
      const mul = statMul(c, spec.l, spec.s || 0);
      const maxHp = Math.round(c.hp * mul * (side === 0 ? 1.05 : 0.85 * tierDef.p1Hp));
      const atk = Math.round(c.atk * mul * (side === 0 ? 1.0 : 0.78 * tierDef.p1Atk));
      return {
        id: spec.id, spec, tpl: c, side, idx, owner, gOwn: spec.gOwn | 0,
        lv: spec.l, s: spec.s || 0, hp: maxHp, max: maxHp, atk,
        cd: 0.35 + rng() * 0.85, dead: false, m: null,
        pos: new THREE.Vector3(), home: new THREE.Vector3(), targetPos: new THREE.Vector3(), en: 0
      };
    };

    const p0Units = sq.p0.map((s, i) => mkUnit(s, 0, i, 'p0'));
    const p1Units = sq.p1.map((s, i) => mkUnit(s, 0, i + 5, 'p1'));
    const baseFoes = raidDef.waves[0].concat(raidDef.waves[1]).concat((raidDef.extraFoes || []).slice(0, tierDef.p1Extra));
    const foeUnits = baseFoes.filter(id => !!byId(id)).map((id, i) => mkUnit({ id, l: foeLv, s: tierDef.id }, 1, i, 'foe'));

    st.raid = {
      def: raidDef, tier: tierDef, sq, rng,
      lv: foeLv, speed: 1,
      p0Units, p1Units,
      allies: p0Units.concat(p1Units),
      foes: foeUnits,
      projs: [],
      log: `Phase 1 (Grande Arène 10×) · ${tierDef.name} : ${p0Units.length + p1Units.length} dragons vs ${foeUnits.length} ennemis !`,
      done: false, timer: 0
    };
    st.active = true;

    if (V) {
      _('viewClear')(raidDef.env);
      const view = T3.view;
      const rk = _('rockMaps')();
      // ARÈNE 10× PLUS GRANDE : 120 × 70 (surface 8400 u² vs 680 u² auparavant !)
      const plat = new THREE.Mesh(
        new THREE.BoxGeometry(120, 1.4, 70),
        new THREE.MeshStandardMaterial({ color: '#453d54', map: rk.col, normalMap: rk.nrm, roughness: 0.86 })
      );
      plat.position.set(0, -0.7, 0); plat.receiveShadow = true; view.add(plat);

      // Bordure monumentale + anneau runique central géant
      const rimMat = new THREE.MeshStandardMaterial({ color: '#292238', roughness: 0.75, metalness: 0.25 });
      const glowCol = raidDef.env === 'volcan' ? '#ff6a2a' : raidDef.env === 'plage' ? '#38bdf8' : '#a855f7';
      const glowMat = new THREE.MeshBasicMaterial({ toneMapped: false, color: glowCol, transparent: true, opacity: 0.55 });
      [[0, -35.8, 122, 1.6], [0, 35.8, 122, 1.6], [-60.8, 0, 1.6, 73], [60.8, 0, 1.6, 73]].forEach(([x, z, w, d]) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, d), rimMat);
        b.position.set(x, 0.3, z); view.add(b);
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(15.2, 16.4, 64), glowMat);
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; view.add(ring);
      const midLine = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 66), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.35 }));
      midLine.rotation.x = -Math.PI / 2; midLine.position.y = 0.04; view.add(midLine);

      // 12 Piliers monumentaux avec flammes/cristaux autour de l'arène géante
      const pilGeo = new THREE.CylinderGeometry(1.15, 1.55, 11, 8);
      const orbGeo = new THREE.OctahedronGeometry(1.4, 0);
      for (let i = 0; i < 6; i++) {
        const x = -46 + i * 18.4;
        [-31.5, 31.5].forEach(z => {
          const p = new THREE.Mesh(pilGeo, rimMat);
          p.position.set(x, 5.5, z); view.add(p);
          const o = new THREE.Mesh(orbGeo, glowMat);
          o.position.set(x, 12.2, z); view.add(o);
        });
      }

      // Déploiement des 10 dragons alliés sur le flanc Ouest (x = -26 à -44, z = -22 à +22)
      st.raid.allies.forEach((u, i) => {
        const isP0 = u.owner === 'p0', idx = isP0 ? i : i - p0Units.length;
        const x = isP0 ? -26 - (idx % 2) * 5 : -40 - (idx % 2) * 5;
        const z = (idx - 2) * 10.5;
        const m = buildModel(u.tpl.look, 0, 1.35);
        m.base.visible = false;
        m.outer.position.set(x, 0, z);
        m.outer.rotation.y = Math.PI / 2;
        view.add(m.outer);
        u.m = m; u.pos.set(x, 0, z); u.home.set(x, 0, z);
      });

      // Déploiement des défenseurs ennemis sur le flanc Est (x = +24 à +46, z = -24 à +24)
      st.raid.foes.forEach((u, i) => {
        const col = Math.floor(i / 5), row = i % 5;
        const x = 24 + col * 10.5;
        const z = (row - 2) * 10.5 + (col % 2 ? 3.5 : 0);
        const m = buildModel(u.tpl.look, 1, 1.35);
        m.base.visible = false;
        m.outer.position.set(x, 0, z);
        m.outer.rotation.y = -Math.PI / 2;
        view.add(m.outer);
        u.m = m; u.pos.set(x, 0, z); u.home.set(x, 0, z);
      });

      const c = T3.camera;
      c.fov = 50; c.clearViewOffset(); c.updateProjectionMatrix();
    }

    _('render')();
  }

  function spawnProj(from, to, col) {
    const T3 = _('T3'), V = _('V');
    if (!V || !st.raid) return;
    const sp = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 10, 10),
      new THREE.MeshBasicMaterial({ toneMapped: false, color: col })
    );
    sp.position.copy(from).add(new THREE.Vector3(0, 2.2, 0));
    T3.view.add(sp);
    st.raid.projs.push({ m: sp, a: sp.position.clone(), b: to.clone().add(new THREE.Vector3(0, 2.0, 0)), p: 0, col });
  }

  function frame(t, dt) {
    const R = st.raid;
    if (!st.active || !R) return;
    const T3 = _('T3'), c = T3.camera, V = _('V');
    const step = Math.min(0.08, (dt / 1000) * R.speed);
    R.timer += step;

    const aliveA = R.allies.filter(u => !u.dead);
    const aliveF = R.foes.filter(u => !u.dead);

    if (V) {
      _('stepFx')(t, dt);
      const ang = Math.sin(t * 0.14) * 0.22;
      const dist = st.camWide ? 72 : 42;
      const height = st.camWide ? 38 : 21;
      c.position.set(Math.sin(ang) * dist, height, Math.cos(ang) * dist + 6);
      c.lookAt(0, 2.0, 0);

      R.allies.concat(R.foes).forEach((u, i) => {
        if (!u.m) return;
        if (u.dead) {
          u.m.outer.position.y = Math.max(-2.6, u.m.outer.position.y - step * 3.2);
          u.m.outer.rotation.z = Math.min(Math.PI / 2, u.m.outer.rotation.z + step * 3.5);
          return;
        }
        // Déplacement dynamique vers l'ennemi le plus proche sur la grande arène 120×70 !
        const pool = u.side === 0 ? aliveF : aliveA;
        if (pool.length) {
          let best = pool[0], bd = 1e9;
          for (const e of pool) {
            const d = u.pos.distanceToSquared(e.pos);
            if (d < bd) { bd = d; best = e; }
          }
          const dir = best.pos.clone().sub(u.pos);
          const distTo = dir.length();
          if (distTo > 9.5) {
            dir.normalize().multiplyScalar(step * 12.5);
            u.pos.add(dir);
            u.pos.x = Math.max(-54, Math.min(54, u.pos.x));
            u.pos.z = Math.max(-29, Math.min(29, u.pos.z));
          }
          u.m.outer.rotation.y = Math.atan2(best.pos.x - u.pos.x, best.pos.z - u.pos.z);
        }
        _('idleAnim')(u.m, t + i * 0.7, c.position);
        u.m.outer.position.lerp(u.pos, Math.min(1, step * 7));
      });

      for (let i = R.projs.length - 1; i >= 0; i--) {
        const pr = R.projs[i];
        pr.p += step * 2.5;
        pr.m.position.lerpVectors(pr.a, pr.b, Math.min(1, pr.p));
        pr.m.position.y += Math.sin(Math.min(1, pr.p) * Math.PI) * 3.5;
        if (pr.p >= 1) {
          _('burstAt')(pr.b, pr.col, 10, 1);
          T3.view.remove(pr.m);
          R.projs.splice(i, 1);
        }
      }
      _('draw')(c);
    }

    if (R.done) return;

    if (!aliveF.length || !aliveA.length) {
      R.done = true;
      setTimeout(() => launchManualPhase(), 950);
      return;
    }

    const ELS = _('ELS');
    let dirty = false;
    aliveA.concat(aliveF).forEach(u => {
      u.cd -= step;
      if (u.cd > 0) return;
      u.cd = 0.7 + R.rng() * 0.6;
      const pool = u.side === 0 ? aliveF.filter(x => !x.dead) : aliveA.filter(x => !x.dead);
      if (!pool.length) return;
      // Cible l'ennemi le plus proche
      let tgt = pool[0], bd = 1e9;
      for (const e of pool) {
        const d = u.pos.distanceToSquared(e.pos);
        if (d < bd) { bd = d; tgt = e; }
      }
      const dmg = Math.max(15, Math.round(u.atk * (0.85 + R.rng() * 0.35)));
      tgt.hp = Math.max(0, tgt.hp - dmg);
      u.en = Math.min(100, u.en + 18);
      if (u.m) u.m.outer.position.lerp(tgt.pos, 0.22);
      spawnProj(u.pos, tgt.pos, (ELS[u.tpl.el] && ELS[u.tpl.el].c) || '#ffd166');
      if (tgt.hp <= 0 && !tgt.dead) {
        tgt.dead = true;
        if (tgt.side === 1) { prog('m3', 1); R.log = `${u.tpl.name} terrasse ${tgt.tpl.name} !` }
        else R.log = `💀 ${tgt.tpl.name} (${tgt.owner === 'p0' ? R.sq.p0Name : R.sq.p1Name}) est tombé !`;
        dirty = true;
      }
    });

    if (dirty || Math.floor(R.timer * 3) !== Math.floor((R.timer - step) * 3)) updateHud();
  }

  function updateHud() {
    const R = st.raid; if (!R) return;
    const el = document.getElementById('raid-live'); if (!el) return;
    const aliveA = R.allies.filter(u => !u.dead).length;
    const aliveF = R.foes.filter(u => !u.dead).length;
    el.innerHTML = raidHudInner(R, aliveA, aliveF);
  }

  function raidHudInner(R, aliveA, aliveF) {
    const esc = _('esc');
    const card = u => `<div class="raid-u${u.owner === 'p1' ? ' ally' : ''}${u.dead ? ' ko' : ''}"><b>${u.tpl.name}</b><i><em style="width:${Math.round(u.hp / u.max * 100)}%"></em></i></div>`;
    return `<div class="raid-top">
      <div class="raid-pill">GRANDE ARÈNE 10× · ${R.def.name} · <span style="color:${R.tier.col}">${R.tier.name}</span> <small>${aliveA}/${R.allies.length} alliés · ${aliveF} ennemis</small></div>
      <div class="raid-tools">
        <button class="btn ghost" data-x="gld:cam">${st.camWide ? 'Caméra Proche' : 'Caméra Géante'}</button>
        <button class="btn ghost" data-x="gld:spd">×${R.speed}</button>
        <button class="btn" data-x="gld:skip">Phase Boss →</button>
        <button class="btn ghost" data-x="gld:abort">Quitter</button>
      </div>
    </div>
    <div class="raid-bot">
      <div class="raid-teams">
        <div class="raid-team">${R.p0Units.map(card).join('')}</div>
        <div class="raid-team">${R.p1Units.map(card).join('')}</div>
      </div>
      <div class="raid-log">${esc(R.log)}</div>
    </div>`;
  }

  /* ==================== PHASE 2 RAID : BOSS GÉANT EN DIRECT (TOUS LES SURVIVANTS = JUSQU'À 10 DRAGONS) ==================== */
  function launchManualPhase() {
    const R = st.raid; if (!R) return;
    st.active = false;
    const beginBattle = _('beginBattle'), esc = _('esc');
    const survivors = R.allies.filter(u => !u.dead);
    const totalInit = R.allies.length;
    st.raid = null;

    // Si toute l'escouade (les 10 dragons) a péri dès la Phase 1 !
    if (!survivors.length) {
      st.note = `Défaite dès la Phase 1 (${R.tier.name}) : vos ${totalInit} dragons ont tous péri avant d’atteindre ${R.def.bossName} !`;
      st.noteBad = 1;
      _('render')();
      return;
    }

    // TOUS les dragons survivants des DEUX joueuses entrent ensemble contre le Boss géant !
    const playerSpecs = survivors.map((u, idx) => Object.assign({}, u.spec, {
      hp0: Math.max(0.15, u.hp / u.max),
      en0: Math.min(100, u.en),
      k: u.gOwn * 100 + idx,
      gOwn: u.gOwn
    }));

    const bossWave = [{
      id: R.def.boss,
      l: R.lv + 2,
      giant: true,
      gh: R.tier.bossGh,
      ax: R.tier.bossAtk,
      k: 999
    }];

    beginBattle('solo', [playerSpecs, bossWave], R.def.env, [`${R.sq.p0Name} & ${R.sq.p1Name}`, R.def.bossName], {
      kind: 'raid',
      gcoop: R.sq.live ? { runId: GC.runId, p0Name: R.sq.p0Name, p1Name: R.sq.p1Name } : null,
      rnd: R.sq.live ? seededRng(R.sq.seed ^ 0x5a5a5a) : null,
      waves: [bossWave],
      wave: 0,
      stage: 0,
      xd: {
        def: R.def, tier: R.tier, sq: R.sq,
        totalInit, startSurv: survivors.length, bossTurns: 0
      }
    });

    const G = _('G');
    // Tag chaque unité alliée avec son propriétaire (0 = hôte, 1 = coéquipière)
    G.units.forEach((u, i) => {
      if (u.team === 0 && playerSpecs[i]) u.gOwn = playerSpecs[i].gOwn | 0;
    });
    G.log = [`<b>PHASE BOSS — ${R.def.bossName} (${R.tier.name})</b> · ${survivors.length}/${totalInit} dragons survivants (${esc(R.sq.p0Name)} + ${esc(R.sq.p1Name)}). Récompenses au % dès 10 % !`];
    if (_('V')) {
      const g = G;
      setTimeout(() => { if (_('G') === g) _('banner')(`${R.tier.name.toUpperCase()}`, 1, `${R.def.bossName} · ${survivors.length} dragons`) }, 450);
    }
    _('render')();
  }

  /* ==================== CAMPAGNE COOP DE GUILDE (LANCEMENT D'UNE ÉTAPE 1..15) ==================== */
  function findCampStage(stageId) {
    for (const ch of CAMP_COOP) {
      for (const s of ch.stages) if (s.id === stageId) return { ch, stg: s };
    }
    return null;
  }

  function startCampStage(stageId, remoteCmd) {
    if (!remoteCmd && !gcDeux()) {
      st.note = 'Il faut être connecté en direct avec ta coéquipière dans le Salon Coop pour lancer la Campagne Coop !';
      st.noteBad = 1;
      _('render')();
      return;
    }
    const found = findCampStage(stageId);
    if (!found) return;
    const { ch, stg } = found;
    const sq = buildSquads(remoteCmd);
    if (!sq.p0.length) { st.note = 'Choisis au moins 1 dragon pour la Campagne Coop.'; st.noteBad = 1; _('render')(); return; }

    if (sq.live && GC.host && !remoteCmd) {
      GC.runId = (Date.now() % 1000000) | 0;
      GC.launched = GC.runId;
      GC.a = []; GC.ai = [];
      const cmd = {
        kind: 'gcamp', runId: GC.runId, stageId,
        p0: sq.p0Str, p1: sq.p1Str, n0: sq.p0Name, n1: sq.p1Name, seed: sq.seed
      };
      gcSet({ gcmd: JSON.stringify(cmd), ga: GC.runId + '#', gai: GC.runId + '#' });
    }

    const byId = _('byId');
    const combinedSpecs = sq.p0.concat(sq.p1).slice(0, 10);
    const avgLv = Math.max(5, Math.round(combinedSpecs.reduce((a, x) => a + x.l, 0) / combinedSpecs.length));
    const foeLv = Math.max(4, avgLv + stg.lvOff);
    const waves = stg.waves.map(w => w.map((x, i) => {
      if (typeof x === 'string') return { id: byId(x) ? x : 'orque', l: foeLv, s: Math.min(4, ch.ch), k: i };
      return Object.assign({ l: foeLv + 2, s: ch.ch + 1, k: 900 + i }, x);
    }));
    const caps = waves.map((_, i) => i === waves.length - 1 && stg.boss ? stg.n : `Vague ${i + 1}`);

    _('beginBattle')('solo', [combinedSpecs, waves[0]], ch.env, [`${sq.p0Name} & ${sq.p1Name}`, ch.title], {
      kind: 'gcamp',
      gcoop: sq.live ? { runId: GC.runId, p0Name: sq.p0Name, p1Name: sq.p1Name } : null,
      rnd: sq.live ? seededRng(sq.seed) : null,
      waves, wave: 0, stage: 0,
      xd: { ch, stg, sq, caps }
    });

    const G = _('G');
    G.units.forEach((u, i) => {
      if (u.team === 0 && combinedSpecs[i]) u.gOwn = combinedSpecs[i].gOwn | 0;
    });
    G.log = [`<b>Campagne Coop · Étape ${stg.id}/15 — ${stg.n}</b> (${combinedSpecs.length} dragons : ${sq.p0Name} + ${sq.p1Name}).`];
    if (_('V')) {
      const g = G;
      setTimeout(() => { if (_('G') === g) _('banner')(`ÉTAPE ${stg.id} · ${stg.n}`, 1, ch.title) }, 450);
    }
    _('render')();
  }

  /* ==================== FIN DE COMBAT : RÉCOMPENSES AU % (RAID) & CAMPAGNE COOP ==================== */
  function bossPct(G) {
    if (!G || !G.units) return 0;
    const boss = G.units.find(u => u.team === 1 && u.giant) || G.units.find(u => u.team === 1);
    if (!boss || !boss.max) return G.winner === 0 ? 100 : 0;
    if (boss.dead || boss.hp <= 0) return 100;
    return Math.min(99, Math.max(0, Math.round((1 - boss.hp / boss.max) * 100)));
  }

  function fin(win) {
    const G = _('G'), SV = _('SV'), gm = ensureSave();
    if (G.kind === 'gcamp') {
      const { stg } = G.xd;
      if (win) {
        const first = (gm.camp | 0) < stg.id;
        const k = first ? 1 : 0.45;
        const rw = {
          gcamp: 1, first, stageId: stg.id, title: stg.n,
          gold: Math.round((stg.rew.gold || 0) * k),
          pearl: Math.round((stg.rew.pearl || 0) * k),
          steel: Math.round((stg.rew.steel || 0) * k),
          medal: Math.round((stg.rew.medal || 0) * k),
          chest: first && stg.rew.chest ? 1 : 0
        };
        SV.gold += rw.gold; SV.pearl += rw.pearl; SV.steel += rw.steel; SV.medal = (SV.medal | 0) + rw.medal;
        if (rw.chest) SV.chests.or = (SV.chests.or | 0) + 1;
        if (first) gm.camp = stg.id;
        prog('m4', 1);
        G.rew = rw;
      } else {
        G.rew = { gcamp: 1, lost: true, stageId: stg.id, title: stg.n };
      }
      _('save')();
      return;
    }

    // RAID : récompenses au % même en cas de défaite !
    const { def, tier, totalInit } = G.xd;
    const pct = win ? 100 : bossPct(G);
    const deadNow = G.units.filter(u => u.team === 0 && u.dead).length + (totalInit - G.xd.startSurv);
    const key = def.id + '_t' + tier.id;
    const prevBest = gm.best[key] | 0;
    if (pct > prevBest) gm.best[key] = pct;

    const pal = PCT_TIERS.find(p => pct >= p.min) || null;
    if (pct >= 25) prog('m2', 1);

    if (pal) {
      const m = tier.rewMul * pal.mul;
      const rw = {
        raid: 1, win: !!win, pct, prevBest, newRec: pct > prevBest,
        pal, deadNow, totalInit, tierName: tier.name, bossName: def.bossName,
        gold: Math.round(def.rew.gold * m),
        pearl: Math.round(def.rew.pearl * m),
        medal: Math.round(def.rew.medal * m),
        steel: Math.round(def.rew.steel * m),
        gear: pal.gear ? _('rollGear')(tier.gearTier, [11, 10]) : null,
        chest: pal.chest ? 1 : 0,
        craft: []
      };
      SV.gold += rw.gold; SV.pearl += rw.pearl; SV.medal = (SV.medal | 0) + rw.medal; SV.steel += rw.steel;
      if (rw.chest) SV.chests.or = (SV.chests.or | 0) + 1;
      if (pal.craft && window.Rangs && Rangs.coffreLoot) {
        for (let i = 0; i < pal.craft; i++) rw.craft = rw.craft.concat(Rangs.coffreLoot(pct >= 75 ? 'legende' : 'or') || []);
      }
      G.rew = rw;
    } else {
      G.rew = { raid: 1, win: false, lost: true, pct, prevBest, deadNow, totalInit, tierName: tier.name, bossName: def.bossName };
    }
    _('save')();
  }

  function finBox() {
    const G = _('G'), r = G.rew || {}, esc = _('esc');
    if (r.gcamp) {
      if (r.lost) {
        return `<div class="endbox t1"><h2>Étape ${r.stageId} échouée</h2><p>${esc(r.title)} a repoussé votre escouade coopérative. Renforcez vos dragons ou ajustez votre composition.</p><div class="rowb"><button class="btn big" data-go="guilde">Campagne Coop</button><button class="btn ghost" data-go="home">QG</button></div></div>`;
      }
      return `<div class="endbox t0"><h2>Étape ${r.stageId} réussie !</h2><p class="story">${esc(r.title)} ${r.first ? '— Première victoire coopérative !' : '— Victoire (rejouée)'}</p>
        <div class="loot">${r.gold ? _('curLt')(r.gold, '', 'or') : ''}${r.pearl ? _('curLt')(r.pearl, 'pe', 'perles', .1) : ''}${r.medal ? _('curLt')(r.medal, 'md', 'médailles', .15) : ''}${r.steel ? _('curLt')(r.steel, 'st', 'acier', .2) : ''}${r.chest ? `<div class="lt new"><span class="chest sm" style="--c:#ffd166"><i></i></span><span><b>1 Coffre d’or</b><small>Boss de Chapitre Coop</small></span></div>` : ''}</div>
        <div class="rowb"><button class="btn big" data-go="guilde">Suite de la Campagne Coop</button><button class="btn ghost" data-go="home">QG</button></div></div>`;
    }

    // RAID : affichage du % de dégâts, des dragons perdus, du palier atteint et du butin au % !
    const head = r.win ? 'Boss de Raid Vaincu (100 %) !' : r.pal ? `Raid terminé · ${r.pct} % infligés` : `Écrasés par le Boss (${r.pct} %)`;
    const cls = r.win ? 't0' : r.pal ? 't0' : 't1';
    const palLine = r.pal
      ? `<p class="story"><b style="color:${r.pal.col}">${r.pal.name}</b> · ${esc(r.tierName)} · ${r.deadNow}/${r.totalInit} dragons perdus${r.newRec ? ' · <b>Nouveau record !</b>' : ''}</p>`
      : `<p>${esc(r.bossName)} (${esc(r.tierName)}) vous a écrasés avant les 10 %. Il faut au moins <b>10 %</b> de dégâts pour décrocher le palier Bronze (${r.deadNow}/${r.totalInit} dragons perdus).</p>`;
    const lootHtml = r.pal
      ? `<div class="loot">${_('curLt')(r.gold, '', 'or')}${_('curLt')(r.pearl, 'pe', 'perles', .1)}${_('curLt')(r.medal, 'md', 'médailles', .15)}${_('curLt')(r.steel, 'st', 'acier', .2)}${r.gear ? _('gearLt')(r.gear, .25) : ''}${r.chest ? `<div class="lt new"><span class="chest sm" style="--c:#ffd166"><i></i></span><span><b>1 Coffre d’or</b><small>Bonus Boss 100 %</small></span></div>` : ''}</div>`
      : '';
    return `<div class="endbox ${cls}"><h2>${head}</h2>${palLine}${lootHtml}<div class="rowb"><button class="btn big" data-go="guilde">Retour Guilde & Raid</button><button class="btn ghost" data-go="home">QG</button></div></div>`;
  }

  /* Décoration du HUD de combat manuel (barre % Boss en direct + bandeau tour de la coéquipière) */
  function decoreCombat(html, G) {
    if (!G || (G.kind !== 'raid' && G.kind !== 'gcamp') || G.over) return html;
    let extra = '';
    if (G.kind === 'raid' && G.xd && G.xd.tier) {
      const pct = bossPct(G);
      const pal = PCT_TIERS.find(p => pct >= p.min);
      const marks = [10, 25, 50, 75, 100].map(m => `<span class="${pct >= m ? 'hit' : ''}">${m}%</span>`).join('');
      extra += `<div class="gld-bossbar">
        <div class="gld-bb-top"><span>${G.xd.def.bossName} · <b style="color:${G.xd.tier.col}">${G.xd.tier.name}</b></span><em>${pct} % · ${pal ? pal.name : 'Objectif 10 %'}</em></div>
        <div class="gld-bb-track"><div class="gld-bb-fill" style="width:${pct}%"></div></div>
        <div class="gld-bb-marks">${marks}</div>
      </div>`;
    }
    if (G.gcoop && !gcLocal() && G.active && G.active.team === 0) {
      const isMine = (G.active.gOwn | 0) === GC.moi;
      const who = (G.active.gOwn | 0) === 0 ? G.gcoop.p0Name : G.gcoop.p1Name;
      extra += `<div class="gld-turn-banner">${isMine ? `✦ À toi : ${G.active.tpl.name}` : `⏳ Tour de ${who} (${G.active.tpl.name})…`}${!isMine ? '<button class="btn ghost" style="padding:3px 9px;font-size:11px" data-x="gld:seul">Finir seul</button>' : ''}</div>`;
    }
    return html + extra;
  }

  /* Fureur de Raid : tous les 4 tours du Boss, il monte en puissance et claque une onde de choc (fait perdre des dragons !) */
  function onBossEndTurn(u) {
    const G = _('G');
    if (!G || G.kind !== 'raid' || !u || u.team !== 1 || !u.giant || u.dead || G.over) return;
    G.xd.bossTurns = (G.xd.bossTurns | 0) + 1;
    if (G.xd.bossTurns % 4 === 0) {
      const step = (G.xd.tier && G.xd.tier.rageStep) || 0.15;
      u.atk *= (1 + step);
      u.en = Math.min(100, u.en + 40);
      try {
        _('pop')(u, `FUREUR +${Math.round(step * 100)}% ATQ`, 'debuff');
        _('log')(`<b>Fureur de Raid !</b> ${u.tpl.name} gagne +${Math.round(step * 100)} % d’ATQ et +40 énergie !`);
      } catch (e) { }
    }
  }

  /* ==================== VUE GUILDE (4 ONGLETS : RAID · CAMPAGNE COOP · MISSIONS · MEMBRES) ==================== */
  const jjmm = sec => { try { const d = new Date((+sec || 0) * 1000); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) } catch (e) { return '?' } };
  function equipeTxt(eq) {
    const byId = _('byId'), esc = _('esc');
    if (!Array.isArray(eq) || !eq.length) return 'n’a pas encore prêté d’équipe';
    return eq.map(s => { const c = s && byId(s.id); return c ? `${esc(c.name)} niv. ${s.l | 0} ${s.s | 0}★` : 'dragon inconnu' }).join(' · ');
  }

  function liveBoxHtml() {
    const esc = _('esc'), byId = _('byId');
    const pair = gcPair();
    const err = GC.err ? `<p class="gld-warn" style="margin:6px 0 0">${esc(GC.err)}</p>` : '';
    if (GC.on) {
      const connected = !!(pair && pair.gfx);
      const pairDragons = connected
        ? parseSpecsStr(pair.gfx, 1).map(s => { const c = byId(s.id); return c ? `${esc(c.name)} niv.${s.l}` : s.id; }).join(' · ')
        : '';
      return `<div class="gld-live">
        <div class="gld-live-top">
          <b>⚡ Salon Coop en Direct · Code <span class="gld-code">${esc(GC.code)}</span></b>
          <span class="gld-live-badge${connected ? '' : ' wait'}">${connected ? `✓ Connecté avec ${esc(pair.n || 'Coéquipière')}` : 'En attente de ta coéquipière…'}</span>
        </div>
        <p style="margin:5px 0 0;font-size:12px;color:#dfd5ff">${connected
          ? (GC.host ? `Vous êtes prêts ! Équipe de ${esc(pair.n || 'ta coéquipière')} : <b>${pairDragons}</b>. Lance le Raid ou la Campagne Coop !` : `Connecté au salon de ${esc(pair.n || 'l’hôte')} (${pairDragons}). Attends que l’hôte lance le combat !`)
          : 'Envoie ce code à 5 lettres à ta coéquipière : dès qu’elle rejoint le salon dans sa Guilde, vous pourrez lancer ensemble.'}</p>
        <div class="gld-live-bar">
          <button class="btn ghost" data-x="gld:copyLive">Copier le code</button>
          <button class="btn ghost" data-x="gld:leaveLive">Quitter le salon</button>
        </div>${err}
      </div>`;
    }
    return `<div class="gld-live">
      <div class="gld-live-top">
        <b>⚡ Salon Coop en Direct obligatoire (5 + 5 = 10 dragons)</b>
        <span class="gld-live-badge wait">🔒 Coéquipière requise en direct</span>
      </div>
      <p style="margin:5px 0 0;font-size:12px;color:#dfd5ff">Crée un salon Coop et envoie le code à ta coéquipière (ou entre son code à 5 lettres) pour lancer un Raid ou la Campagne Coop ensemble.</p>
      <div class="gld-live-bar">
        <button class="btn" data-x="gld:createLive">Créer un salon Coop</button>
        <input id="gld-live-code" class="gld-inp" maxlength="5" autocomplete="off" placeholder="CODE (5)" value="${esc(st.f['gld-live-code'] || '')}">
        <button class="btn ghost" data-x="gld:joinLive">Rejoindre</button>
      </div>${err}
    </div>`;
  }

  function vue() {
    if (st.active && st.raid) {
      const R = st.raid;
      return `<div class="raid-hud" id="raid-live">${raidHudInner(R, R.allies.filter(u => !u.dead).length, R.foes.filter(u => !u.dead).length)}</div>`;
    }

    const SV = _('SV'), nav = _('nav'), esc = _('esc'), pic = _('pic'), byId = _('byId'), pOwn = _('pOwn');
    const gm = ensureSave();
    verifierQui();
    const note = st.note ? `<p class="toast"${st.noteBad ? ' style="background:rgba(255,90,95,.22)"' : ''}>${esc(st.note)}</p>` : '';
    st.note = ''; st.noteBad = 0;
    const val = id => esc(st.f[id] || '');
    const page = h => nav('Guilde') + `<main class="gld-pg">${note}${h}</main>`;

    if (!enLigne()) {
      if (C() && !aLApi()) return page(`<div class="gld-card"><h3>Guildes en ligne</h3><p>Les guildes en ligne demandent une version plus récente du jeu : recharge la page.</p></div>`);
      const sesOk = !!monNom();
      const exp = st.srv.err === 'session' ? '<p class="gld-warn">Session expirée : reconnecte-toi.</p>' : '';
      return page(`${exp}<div class="gld-card"><h3>Guildes en ligne</h3>
        <p>Les guildes se jouent en ligne : connecte-toi à ton compte pour créer une guilde ou rejoindre celle d’un ami.</p>
        ${sesOk ? '<p>Ton compte n’est pas encore relié au serveur sur cet appareil : ouvre l’écran du compte et retape ton mot de passe.</p>' : ''}
        <div class="rowb l"><button class="btn big" data-go="compte">${sesOk ? 'Mon compte' : 'Se connecter'}</button></div></div>`);
    }

    charger(false);
    const v = st.srv.v, err = st.srv.err;
    if (v === undefined) {
      if (err === 'absent') return page(`<div class="gld-card"><h3>Guildes en ligne</h3><p>Les guildes en ligne arrivent bientôt sur le serveur.</p></div>`);
      if (err) return page(`<p class="gld-warn">${err === 'session' ? 'Session expirée : reconnecte-toi.' : 'Serveur injoignable : impossible de charger ta guilde.'}</p>
        <div class="rowb l"><button class="btn" data-x="gld:refresh"${st.srv.busy ? ' disabled' : ''}>Réessayer</button></div>`);
      return page(`<div class="gld-card"><p>Chargement de ta guilde…</p></div>`);
    }
    if (v.guilde) preterBientot();
    const bandeau = err ? `<p class="gld-warn">Serveur injoignable : la liste n’est peut-être pas à jour.</p>` : '';
    const occ = st.act ? ' disabled' : '';

    if (!v.guilde) {
      return page(`${bandeau}
        <div class="gld-grid">
          <div class="gld-card">
            <h3>Créer une Guilde</h3>
            <input id="gld-name" class="gld-inp" maxlength="20" autocomplete="off" placeholder="Nom : 3 à 20 caractères (ex : Gardiens du Feu)" value="${val('gld-name')}">
            <input id="gld-tag" class="gld-inp" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="Sigle : 2 à 4 lettres ou chiffres (ex : FEU)" value="${val('gld-tag')}">
            <button class="btn big" data-x="gld:create"${occ}>Créer ma Guilde</button>
          </div>
          <div class="gld-card">
            <h3>Rejoindre avec un code</h3>
            <p>Demande le code d’invitation (6 caractères) à un membre de la guilde.</p>
            <input id="gld-code" class="gld-inp" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code d’invitation (ex : K7MQ2X)" value="${val('gld-code')}">
            <button class="btn big" data-x="gld:joinCode"${occ}>Rejoindre</button>
          </div>
        </div>
        <p class="gld-info">Ton nom de compte (« ${esc(monNom())} ») sera visible des membres de ta guilde.</p>`);
    }

    const g = v.guilde, me = moi(), chef = me.role === 'chef', mb = membres();
    const myTeam = gm.t = gm.t.filter(id => SV.owned[id]).slice(0, 5);
    const al = allies(), ally = allieChoisi();
    if (ally) st.allyNom = ally.nom;
    const canLaunch = gcDeux() && GC.host && myTeam.length > 0;
    const isGuestWait = GC.on && !GC.host;
    let body = '';

    if (st.tab === 'raid') {
      const curRaid = RAIDS[st.raidIdx] || RAIDS[0];
      const curTier = TIERS[st.tierIdx] || TIERS[0];
      const bestPct = gm.best[curRaid.id + '_t' + curTier.id] | 0;
      const launchLabel = isGuestWait
        ? 'En attente que l’hôte lance le Raid…'
        : !gcDeux()
          ? '🔒 Connecte ta coéquipière dans le Salon Coop pour lancer'
          : `⚔ Lancer le Raid en Direct · ${curTier.name}${bestPct ? ` (Record ${bestPct}%)` : ''}`;
      body = `${liveBoxHtml()}
        <p class="story"><b>Raid Coop 3D en Direct (Map 10× & Boss au %) :</b> Phase 1 en <b>auto sur la Grande Arène 3D (10× plus grande)</b> avec vos 10 dragons, puis <b>Phase 2 en direct contre le Boss</b> avec <b>TOUS vos dragons survivants</b>. Les Boss sont extrêmement durs : perdre des dragons est normal et tu gagnes des <b>récompenses au % dès 10 %</b> !</p>
        <h3>1. Choisis le Tier de difficulté</h3>
        <div class="gld-tiers">${TIERS.map((t, i) => `<button class="gld-tbtn${st.tierIdx === i ? ' on' : ''}" style="--tc:${t.col}" data-x="gld:tier:${i}"><b>${t.name}</b><small>${t.sub}</small><small>Butin ×${t.rewMul}</small></button>`).join('')}</div>
        <h3>2. Choisis le Boss de Raid</h3>
        <div class="gld-bosses">${RAIDS.map((r, i) => {
          const bp = gm.best[r.id + '_t' + curTier.id] | 0;
          return `<button class="gld-bcard${st.raidIdx === i ? ' on' : ''}" data-x="gld:rb:${i}"><b>${r.name}</b><small>${r.sub}</small><small>Base 100 % : ${Math.round(r.rew.gold * curTier.rewMul)} or · ${Math.round(r.rew.pearl * curTier.rewMul)} perles</small>${bp ? `<span class="gld-best">Record ${curTier.id === 1 ? 'T1' : curTier.id === 2 ? 'T2' : 'T3'} : ${bp} %</span>` : ''}</button>`;
        }).join('')}</div>
        <div class="gld-milestones">
          <div class="gld-ms"><b>10 %+</b>Bronze (22 %)</div>
          <div class="gld-ms"><b>25 %+</b>Argent (42 %)</div>
          <div class="gld-ms"><b>50 %+</b>Or (65 % + Craft)</div>
          <div class="gld-ms"><b>75 %+</b>Platine (88 % + Mod)</div>
          <div class="gld-ms"><b>100 %</b>Vaincu (+ Coffre d’or)</div>
        </div>
        <h3>3. Tes 5 dragons de Raid <small>(${myTeam.length}/5)</small></h3>
        <div class="pick">${Object.keys(SV.owned).filter(id => !!byId(id)).sort((a, b) => pOwn(b) - pOwn(a)).map(id => {
          const c = byId(id), on = myTeam.includes(id);
          return `<button class="pk${on ? ' on' : ''}" data-x="gld:pk:${id}"${!on && myTeam.length >= 5 ? ' disabled' : ''}>${pic(c)}<b>${c.name}</b><small>Niv. ${SV.owned[id].l} · ${SV.owned[id].s}★</small></button>`;
        }).join('')}</div>
        <div class="rowb"><button class="btn big" data-x="gld:goRaid"${canLaunch ? '' : ' disabled'}>${launchLabel}</button></div>`;
    } else if (st.tab === 'camp') {
      const doneN = gm.camp | 0;
      body = `${liveBoxHtml()}
        <p class="story"><b>Campagne Coop de Guilde (${doneN}/15 étapes) :</b> 3 chapitres à parcourir <b>en direct avec ta coéquipière (5 + 5 = 10 dragons)</b>. Chaque Boss de chapitre offre <b>1 Coffre d’or</b> !${!gcDeux() ? ' <b>Connecte ta coéquipière dans le Salon Coop ci-dessus pour débloquer le lancement.</b>' : ''}</p>
        ${CAMP_COOP.map(ch => `<div class="gld-ch">
          <div class="gld-ch-h"><b>${ch.title}</b><small>${ch.desc}</small></div>
          <div class="gld-stages">${ch.stages.map(s => {
            const done = doneN >= s.id, cur = doneN + 1 === s.id, lock = s.id > doneN + 1;
            const cls = done ? 'done' : cur ? 'cur' : 'lock';
            return `<button class="gld-st ${cls}" data-x="gld:camp:${s.id}"${lock || !canLaunch ? ' disabled' : ''}>
              <b>${s.id}. ${s.n}</b>
              <small>${s.waves.length} vague${s.waves.length > 1 ? 's' : ''} · ${s.boss ? 'Boss de Chapitre' : 'Assaut Coop'}</small>
              <em>${done ? 'Terminé ✓ (Rejouer)' : lock ? 'Verrouillé' : !gcDeux() ? '🔒 Salon Coop requis' : `+${s.rew.gold} or${s.rew.chest ? ' + Coffre d’or' : ''}`}</em>
            </button>`;
          }).join('')}</div>
        </div>`).join('')}
        <h3>Tes 5 dragons pour la Campagne Coop <small>(${myTeam.length}/5)</small></h3>
        <div class="pick">${Object.keys(SV.owned).filter(id => !!byId(id)).sort((a, b) => pOwn(b) - pOwn(a)).map(id => {
          const c = byId(id), on = myTeam.includes(id);
          return `<button class="pk${on ? ' on' : ''}" data-x="gld:pk:${id}"${!on && myTeam.length >= 5 ? ' disabled' : ''}>${pic(c)}<b>${c.name}</b><small>Niv. ${SV.owned[id].l} · ${SV.owned[id].s}★</small></button>`;
        }).join('')}</div>`;
    } else if (st.tab === 'missions') {
      body = MISSIONS.map(ms => {
        const cur = Math.min(ms.goal, gm[ms.id] || 0), done = cur >= ms.goal, cl = !!(gm.cl && gm.cl[ms.id]);
        const rTxt = Object.entries(ms.rew).map(([k, v]) => `+${v} ${k === 'gold' ? 'or' : k === 'pearl' ? 'perles' : k === 'gems' ? 'gemmes' : k === 'steel' ? 'acier' : 'médailles'}`).join(' · ');
        return `<div class="gld-card" style="margin-bottom:8px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <div><b>${ms.t}</b><small style="display:block;color:rgba(235,228,255,.72)">${cur}/${ms.goal} · ${rTxt}</small></div>
            <button class="btn${done && !cl ? ' big' : ' ghost'}" data-x="gld:claim:${ms.id}"${done && !cl ? '' : ' disabled'}>${cl ? 'Récupéré' : done ? 'Récupérer' : 'En cours'}</button>
          </div>
          <div class="gld-mbar"><i style="width:${Math.round(cur / ms.goal * 100)}%"></i></div>
        </div>`;
      }).join('');
    } else {
      const tri = mb.slice().sort((a, b) => (memeNom(b.nom, me.nom) ? 1 : 0) - (memeNom(a.nom, me.nom) ? 1 : 0));
      body = tri.map(m => {
        const soi = memeNom(m.nom, me.nom), conf = memeNom(st.conf.kick, m.nom);
        const btn = chef && !soi ? `<div class="gld-act"><button class="btn${conf ? '' : ' ghost'}" data-x="gld:kick:${esc(m.nom)}"${occ}>${conf ? 'Confirmer le renvoi' : 'Renvoyer'}</button></div>` : '';
        return `<div class="gld-row${soi ? ' on' : ''}"><div><b>${esc(m.nom)}${soi ? ' (toi)' : ''}</b><small>${m.role === 'chef' ? 'Chef' : 'Membre'}${m.niveau ? ` · Niv. de compte ${m.niveau | 0}` : ''} · arrivé le ${jjmm(m.rejoint)}</small><small>${equipeTxt(m.equipe)}</small></div>${btn}</div>`;
      }).join('') +
        `<div class="rowb" style="margin-top:12px">${chef ? `<button class="btn ghost" data-x="gld:newcode"${occ}>Changer le code d’invitation</button>` : ''}<button class="btn${st.conf.leave ? '' : ' ghost'}" data-x="gld:leave"${occ}>${st.conf.leave ? 'Confirmer : quitter la guilde' : 'Quitter la guilde'}</button></div>`;
    }

    return page(`${bandeau}
      <div class="gld-hero">
        <div class="gld-crest">${esc(g.sigle)}</div>
        <div class="gld-hx"><h2>${esc(g.nom)}</h2><p>Code d’invitation : <span class="gld-code">${esc(g.code)}</span> · ${mb.length} / ${(g.max | 0) || 20} membres · tu es ${chef ? 'chef' : 'membre'}</p></div>
        <div class="gld-act" style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn ghost" data-x="gld:copy">Copier le code</button><button class="btn ghost" data-x="gld:refresh"${st.srv.busy ? ' disabled' : ''}>${st.srv.busy ? 'Chargement…' : 'Rafraîchir'}</button></div>
      </div>
      <div class="gld-tabs">
        <button class="chip${st.tab === 'raid' ? ' on' : ''}" data-x="gld:tab:raid">⚔ Raid 3D (3 Tiers)</button>
        <button class="chip${st.tab === 'camp' ? ' on' : ''}" data-x="gld:tab:camp">🗺 Campagne Coop (${gm.camp | 0}/15)</button>
        <button class="chip${st.tab === 'missions' ? ' on' : ''}" data-x="gld:tab:missions">Missions</button>
        <button class="chip${st.tab === 'members' ? ' on' : ''}" data-x="gld:tab:members">Membres (${mb.length})</button>
      </div>
      ${body}`);
  }

  function copier(t) {
    const ok = () => { st.note = `Code ${t} copié : envoie-le à ta coéquipière.`; st.noteBad = 0; _('render')() };
    const secours = () => {
      try {
        const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(ta); ta.select(); const r = document.execCommand('copy'); ta.remove();
        if (r) return ok();
      } catch (e) { }
      st.note = `Copie impossible ici : note le code ${t}.`; st.noteBad = 1; _('render')();
    };
    try { if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t).then(ok, secours) } catch (e) { }
    secours();
  }

  function x(a, b) {
    const SV = _('SV');
    if (a !== 'kick') st.conf.kick = '';
    if (a !== 'leave') st.conf.leave = 0;
    if (a === 'create') {
      const nom = (st.f['gld-name'] || '').trim(), sigle = (st.f['gld-tag'] || '').trim().toUpperCase();
      if (nom.length < 3 || nom.length > 20) { st.note = 'Le nom de guilde doit faire 3 à 20 caractères.'; st.noteBad = 1; return _('render')() }
      if (!/^[A-Z0-9]{2,4}$/.test(sigle)) { st.note = 'Le sigle doit faire 2 à 4 lettres ou chiffres, sans accent.'; st.noteBad = 1; return _('render')() }
      return agir('POST', '/api/guildes', { nom, sigle }, d => { st.f['gld-name'] = ''; st.f['gld-tag'] = ''; st.tab = 'raid'; return `Guilde « ${d.guilde.nom} » créée ! Code d’invitation : ${d.guilde.code}.` });
    }
    if (a === 'joinCode') {
      const code = (st.f['gld-code'] || '').toUpperCase().replace(/[\s-]+/g, '');
      if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) { st.note = 'Un code d’invitation fait 6 caractères (lettres et chiffres).'; st.noteBad = 1; return _('render')() }
      return agir('POST', '/api/guildes/rejoindre', { code }, d => { st.f['gld-code'] = ''; st.tab = 'raid'; return `Tu as rejoint « ${d.guilde.nom} » !` });
    }
    if (a === 'leave') {
      if (!st.conf.leave) { st.conf.leave = 1; return _('render')() }
      st.conf.leave = 0;
      return agir('POST', '/api/guilde/quitter', {}, 'Tu as quitté ta guilde.');
    }
    if (a === 'kick') {
      if (!memeNom(st.conf.kick, b)) { st.conf.kick = b; return _('render')() }
      st.conf.kick = '';
      return agir('POST', '/api/guilde/renvoyer', { nom: b }, `${b} a été renvoyé de la guilde.`);
    }
    if (a === 'newcode') return agir('POST', '/api/guilde/code', {}, d => `Nouveau code d’invitation : ${d.guilde.code}.`);
    if (a === 'refresh') { st.rate = ''; charger(true); return _('render')() }
    if (a === 'copy') { const v = st.srv.v; if (v && v.guilde) copier(v.guilde.code); return }
    if (a === 'createLive') return gcCreate();
    if (a === 'joinLive') return gcJoinCode(st.f['gld-live-code'] || '');
    if (a === 'leaveLive') return gcQuit(false);
    if (a === 'copyLive') { if (GC.code) copier(GC.code); return }
    if (a === 'seul') return finirSeul();
    if (a === 'tab') { st.tab = b; return _('render')(); }
    if (a === 'tier') { st.tierIdx = Math.max(0, Math.min(2, +b || 0)); return _('render')(); }
    if (a === 'rb') { st.raidIdx = +b || 0; return _('render')(); }
    if (a === 'ally') { st.allyNom = b || ''; return _('render')(); }
    if (a === 'pk') {
      const gm = ensureSave(), t = gm.t; const i = t.indexOf(b);
      if (i >= 0) t.splice(i, 1); else if (t.length < 5 && SV.owned[b]) t.push(b);
      if (GC.on) gcSet({ gfx: mySpecsStr() });
      _('save')(); return _('render')();
    }
    if (a === 'goRaid') return startRaidAuto();
    if (a === 'camp') return startCampStage(+b || 1);
    if (a === 'cam') { st.camWide = !st.camWide; return updateHud(); }
    if (a === 'spd' && st.raid) { st.raid.speed = st.raid.speed === 1 ? 2 : st.raid.speed === 2 ? 3 : 1; return updateHud(); }
    if (a === 'skip' && st.raid) {
      // Résolution accélérée réaliste de la fin de Phase 1 (avec dégâts réels proportionnels au Tier !)
      const R = st.raid;
      R.foes.forEach(f => {
        if (!f.dead) {
          const aliveA = R.allies.filter(u => !u.dead);
          if (aliveA.length) {
            const tgt = aliveA[Math.floor(R.rng() * aliveA.length)];
            tgt.hp = Math.max(0, tgt.hp - Math.round(f.atk * 1.15));
            if (tgt.hp <= 0) tgt.dead = true;
          }
          f.dead = true; f.hp = 0; prog('m3', 1);
        }
      });
      R.done = true;
      return launchManualPhase();
    }
    if (a === 'abort') { st.active = false; st.raid = null; return _('render')(); }
    if (a === 'claim') {
      const gm = ensureSave(), ms = MISSIONS.find(m => m.id === b);
      if (!dansGuilde() || !ms || (gm[ms.id] || 0) < ms.goal || gm.cl[ms.id]) return;
      gm.cl[ms.id] = 1;
      if (ms.rew.gold) SV.gold += ms.rew.gold;
      if (ms.rew.pearl) SV.pearl += ms.rew.pearl;
      if (ms.rew.gems) SV.gems += ms.rew.gems;
      if (ms.rew.steel) SV.steel += ms.rew.steel;
      if (ms.rew.medal) SV.medal = (SV.medal | 0) + ms.rew.medal;
      st.note = 'Récompense de mission coop récupérée !';
      _('sfx')('lvl'); _('save')(); return _('render')();
    }
  }

  function actif() { return st.active && !!st.raid && _('S').screen === 'guilde'; }
  function apres() { if (!actif() && st.active) { st.active = false; st.raid = null; } }

  function init(ev) {
    EV = ev;
    if (!document.getElementById('gld-css')) {
      const s = document.createElement('style'); s.id = 'gld-css'; s.textContent = CSS; document.head.appendChild(s);
    }
    document.addEventListener('input', e => {
      const t = e.target; if (t && t.classList && t.classList.contains('gld-inp') && t.id) st.f[t.id] = t.value;
    }, true);
    document.addEventListener('focusout', e => {
      const t = e.target; if (!st.pend || !t || !t.classList || !t.classList.contains('gld-inp')) return;
      setTimeout(() => { if (st.pend) redessiner() }, 400);
    }, true);
    setInterval(() => { try { if (GC.on) onNet() } catch (e) { } }, 1000);
    addEventListener('pagehide', () => { try { if (GC.on && window.Duel) Duel.quitter() } catch (e) { } });
  }

  window.Guilde = {
    init, vue, x, actif, frame, apres, fin, finBox,
    isAI, attend, publie, pump, onJoin, onNet, decoreCombat, onBossEndTurn,
    _etat: () => st, _gc: () => GC, TIERS, RAIDS, CAMP_COOP
  };
})();
