/* Arène des Dragons — Guilde : état, sauvegarde, serveur de guilde, Campagne (2 à 5 joueurs, 15 étapes) et Raid (1 à 5 joueurs, 6 lieux, 3 difficultés).
   Autour : guilde_groupe.js (liaison, groupes, invitations), guilde_ecrans.js (écrans), guilde_champ.js (champs de bataille),
   guilde_guerre.js (première phase du Raid), guilde_boutique.js (jetons). Ici : les combats à plusieurs, tour par tour, et leur butin. */
(function () {
  'use strict';
  let EV = null;
  const _ = c => EV(c);

  const CSS = `
.gr-bilan{width:100%;margin:10px auto;font:600 clamp(11px,2.7vw,13px)/1.4 Inter,sans-serif;border-collapse:collapse;font-variant-numeric:tabular-nums}
.gr-bilan caption{padding:4px;color:#eee0bd}.gr-bilan th,.gr-bilan td{padding:4px 2px;border-bottom:1px solid #ffffff24}
.gr-bilan th:first-child{text-align:left;overflow-wrap:anywhere;max-width:22vw}.gr-bilan thead{color:#ffd690;background:#120d235e}
.raid-finale.gr-victoire{border-color:var(--teinte);padding-left:clamp(72px,11vh,96px);min-height:96px;text-shadow:0 2px 6px #000}
.gr-victoire i{position:absolute;left:10px;top:calc(50% - 27px);width:54px;height:54px}
.gr-victoire .por{width:100%;height:100%;overflow:hidden;box-shadow:0 0 0 2px var(--teinte),0 0 22px var(--teinte)}
.gr-victoire span{color:var(--teinte);font-weight:700}
@media(prefers-reduced-motion:no-preference){.gr-victoire i{animation:var(--chute) 1.35s .35s ease-in both}}
@keyframes gr_r_volcan{55%{transform:scale(.88)}82%{opacity:1}to{transform:scale(2.5);opacity:0}}
@keyframes gr_r_abysse{45%{transform:translate(18px,-12px) rotate(25deg)}to{transform:translate(-28px,90px) rotate(-95deg);opacity:0}}
@keyframes gr_r_valkor{50%{transform:translateY(8px)}to{transform:translateY(-85px) scale(.5);opacity:0}}
@keyframes gr_r_glaciaris{45%,65%{transform:translateX(-4px)}55%,75%{transform:translateX(4px)}to{transform:scale(1.7,.04);opacity:0}}
@keyframes gr_r_neant{to{transform:rotate(-450deg) scale(0);opacity:0}}
@keyframes gr_r_abysmalis{55%{transform:rotateY(180deg)}to{transform:rotateY(450deg) scaleY(2);opacity:0}}
/* Barre % Boss & Tour Coop en combat manuel */
.gld-bossbar{position:fixed;bottom:calc(126px + var(--sb,0px));left:50%;transform:translateX(-50%);z-index:12;width:min(440px,calc(100vw - 24px));
  padding:6px 12px;border-radius:12px;background:rgba(12,7,26,.88);border:1.5px solid rgba(255,209,102,.55);color:#fff6ec;font-family:Inter,sans-serif;pointer-events:none;box-shadow:0 6px 20px rgba(0,0,0,.55)}
@media(max-width:720px){html.short .gld-bossbar{padding:2px 9px}html.short .gld-bossbar .gld-bb-top{margin:0}html.short .gld-bossbar .gld-bb-track,html.short .gld-bossbar .gld-bb-marks{display:none}}
.gld-bb-top{display:flex;justify-content:space-between;align-items:center;font:800 11.5px Inter,sans-serif;margin-bottom:4px}
.gld-bb-top em{font-style:normal;color:#ffd166}
.gld-bb-track{position:relative;height:8px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden}
.gld-bb-fill{height:100%;background:linear-gradient(90deg,#f59e0b,#ef4444,#a855f7);transition:width .25s}
.gld-bb-marks{display:flex;justify-content:space-between;margin-top:3px;font:700 9.5px Inter,sans-serif;color:rgba(235,228,255,.55)}
.gld-bb-marks span.hit{color:#7cf2a3}
.gld-turn-banner{position:fixed;bottom:calc(182px + var(--sb,0px));left:50%;transform:translateX(-50%);z-index:13;padding:6px 14px;border-radius:99px;
  background:rgba(88,28,135,.92);border:1.5px solid #d8b4fe;color:#fff;font:800 12px Inter,sans-serif;display:flex;align-items:center;gap:8px}
`;

  /* ==================== 3 DIFFICULTÉS ==================== */
  const TIERS = [
    {
      id: 1, name: 'Éveillé (I)', col: '#fbbf24',
      sub: 'boss redoutable',
      lvOff: 3, p1Hp: 1.0, p1Atk: 1.05, p1Extra: 0,
      bossGh: 14, bossAtk: 1.45, rageStep: 0.14, rewMul: 1.0, gearTier: 2
    },
    {
      id: 2, name: 'Cataclysme (II)', col: '#f97316',
      sub: 'boss terrible',
      lvOff: 5, p1Hp: 1.2, p1Atk: 1.2, p1Extra: 1,
      bossGh: 20, bossAtk: 1.58, rageStep: 0.15, rewMul: 1.75, gearTier: 3
    },
    {
      id: 3, name: 'Cauchemar (III)', col: '#ef4444',
      sub: 'boss impitoyable',
      lvOff: 12, p1Hp: 1.85, p1Atk: 1.85, p1Extra: 4,
      bossGh: 52, bossAtk: 2.35, rageStep: 0.24, rewMul: 2.8, gearTier: 3
    }
  ];

  const PCT_TIERS = [
    { min: 100, name: 'Vaincu', col: '#ffd166', mul: 1.15, chest: true, gear: true, craft: 2 },
    { min: 75,  name: 'Palier Platine', col: '#67e8f9', mul: 0.88, chest: false, gear: true, craft: 2 },
    { min: 50,  name: 'Palier Or', col: '#fbbf24', mul: 0.65, chest: false, gear: false, craft: 1 },
    { min: 25,  name: 'Palier Argent', col: '#cbd5e1', mul: 0.42, chest: false, gear: false, craft: 1 },
    { min: 10,  name: 'Palier Bronze', col: '#d97706', mul: 0.22, chest: false, gear: false, craft: 0 }
  ];

  const RAIDS = [
    {
      id: 'r_volcan', name: 'Bastion du Magma', sub: 'L’armée des cendres garde Kaldera et ses deux lieutenants.', env: 'volcan',
      waves: [['orque', 'gobelin', 'hyene', 'bandit', 'orque', 'salamandre'], ['troll', 'berserker', 'forban', 'sorciere', 'troll', 'ogre']],
      extraFoes: ['berserker', 'troll', 'sorciere', 'ogre', 'orquechef'],
      boss: 'kaldera', bossName: 'Kaldera · Colosse du Magma',
      bossGuards: ['berserker', 'sorciere'],
      rew: { gold: 1350, pearl: 34, medal: 44, steel: 40 }
    },
    {
      id: 'r_abysse', name: 'Citadelle des Abysses', sub: 'La garde des profondeurs protège Léviathan.', env: 'plage',
      waves: [['forban', 'harpon', 'crocodile', 'forban', 'corbeau', 'sarn'], ['givreux', 'troll', 'harpon', 'mage', 'givreux', 'crocodile']],
      extraFoes: ['givreux', 'mage', 'crocodile', 'troll', 'harpon'],
      boss: 'leviathan', bossName: 'Léviathan · Souverain des Abysses',
      bossGuards: ['givreux', 'mage'],
      rew: { gold: 1750, pearl: 45, medal: 58, steel: 50 }
    },
    {
      id: 'r_valkor', name: 'Catacombes de Valkor', sub: 'Une légion de squelettes se relève autour de Valkor.', env: 'nuit',
      waves: [['squelette', 'squelette', 'necro', 'chauvesouris', 'assassin', 'squelette'], ['necro', 'chevalier', 'squelette', 'sorciere', 'assassin', 'sentinelle']],
      extraFoes: ['necro', 'chevalier', 'squelette', 'assassin', 'sentinelle'],
      boss: 'dj_valkor', bossName: 'Valkor · Roi Nécromancien',
      bossGuards: ['squelette', 'necro', 'squelette'],
      rew: { gold: 2100, pearl: 54, medal: 70, steel: 58 }
    },
    {
      id: 'r_glaciaris', name: 'Banquise de Glaciaris', sub: 'La meute des glaces veille sur Glaciaris.', env: 'glacier',
      waves: [['givreux', 'loup', 'yeti', 'harpon', 'givreux', 'ours'], ['yeti', 'givreux', 'mage', 'mammouth', 'givreux', 'troll']],
      extraFoes: ['yeti', 'mammouth', 'givreux', 'mage', 'troll'],
      boss: 'dj_glaciaris', bossName: 'Glaciaris · Sentinelle du Puits',
      bossGuards: ['yeti', 'givreux'],
      rew: { gold: 2350, pearl: 60, medal: 78, steel: 64 }
    },
    {
      id: 'r_neant', name: 'Trône du Roi Damné', sub: 'La légion d’ombre tient les marches du trône de Nihil.', env: 'nuit',
      waves: [['squelette', 'assassin', 'chauvesouris', 'mage', 'squelette', 'panthere'], ['chevalier', 'sentinelle', 'necro', 'panthere', 'chevalier', 'assassin']],
      extraFoes: ['chevalier', 'necro', 'sentinelle', 'assassin', 'paladin'],
      boss: 'nihil', bossName: 'Nihil · Roi Damné',
      bossGuards: ['chevalier', 'necro', 'assassin'],
      rew: { gold: 2650, pearl: 68, medal: 88, steel: 72 }
    },
    {
      id: 'r_abysmalis', name: 'Abîme d’Abysmalis', sub: 'La garde impériale barre la route de l’Abîme.', env: 'nuit',
      waves: [['paladin', 'assassin', 'necro', 'sentinelle', 'chevalier', 'mage'], ['sentinelle', 'paladin', 'necro', 'manticore', 'chevalier', 'assassin']],
      extraFoes: ['paladin', 'sentinelle', 'necro', 'manticore', 'chevalier'],
      boss: 'dj_abysmalis', bossName: 'Écho d’Abysmalis · Reflet de l’Empereur',
      bossGuards: ['sentinelle', 'necro', 'paladin'],
      rew: { gold: 3200, pearl: 84, medal: 110, steel: 88 }
    }
  ];

  // Le compteur de tours du boss et les unités sont déjà transmis dans la photo de combat.
  const RITES = {
    r_volcan: { technique: 'Éruption', conseil: 'Tous les 3 tours, la lave retire 6 % des PV max à chacun. Protégez le groupe.', teinte: '#ff9860', chute: 'Le cœur de lave éclate.', cycle: 3 },
    r_abysse: { technique: 'Ressac', conseil: 'Tous les 2 tours, la marée vole jusqu’à 15 d’énergie par dragon. Lancez vos ultimes.', teinte: '#69e4ff', chute: 'Le courant emporte Léviathan.', cycle: 2 },
    r_valkor: { technique: 'Pacte des os', conseil: 'Chaque garde vivant rend 1 % de vie à Valkor par tour. Éliminez les gardes.', teinte: '#90f7bb', chute: 'Les âmes captives s’envolent.' },
    r_glaciaris: { technique: 'Prison de givre', conseil: 'À chaque tour, le dragon le plus proche de jouer perd 35 de jauge. Accélérez vos dragons.', teinte: '#aadaff', chute: 'La banquise se fend.' },
    r_neant: { technique: 'Éclipse', conseil: 'Tous les 2 tours, Nihil efface les boucliers des dragons. Préférez les soins.', teinte: '#dcabff', chute: 'La couronne sombre dans le néant.', cycle: 2 },
    r_abysmalis: { technique: 'Sceau impérial', conseil: 'Sous 50 % de vie, le boss gagne 5 % de bouclier par garde vivant, une seule fois.', teinte: '#ffc86b', chute: 'Le dernier sceau se brise.' }
  };
  RAIDS.forEach(r => Object.assign(r, RITES[r.id]));

  /* ==================== CAMPAGNE DE GUILDE (3 CHAPITRES · 15 ÉTAPES) ==================== */
  const CAMP_COOP = [
    {
      ch: 1, title: 'Chapitre I — La Brèche des Cendres', env: 'volcan',
      desc: 'Repoussez ensemble les légions de cendre jusqu’à Kaldera.',
      stages: [
        { id: 1, n: 'Avant-poste de lave', lvOff: 0, waves: [['orque', 'gobelin', 'hyene', 'bandit', 'orque', 'gobelin']], rew: { gold: 550, steel: 16, medal: 15 } },
        { id: 2, n: 'Pont de basalte', lvOff: 1, waves: [['orque', 'bandit', 'sorciere', 'hyene', 'orque'], ['troll', 'forban', 'gobelin', 'sorciere', 'bandit']], rew: { gold: 650, steel: 20, medal: 18 } },
        { id: 3, n: 'Forges embrasées', lvOff: 2, waves: [['troll', 'berserker', 'sorciere', 'orque', 'forban', 'hyene']], rew: { gold: 780, pearl: 12, steel: 22, medal: 22 } },
        { id: 4, n: 'Garde de cendre', lvOff: 3, waves: [['berserker', 'troll', 'sorciere', 'forban', 'orque'], ['berserker', 'troll', 'mage', 'sorciere', 'chevalier']], rew: { gold: 920, pearl: 16, steel: 26, medal: 26 } },
        { id: 5, n: 'Boss : Kaldera', lvOff: 4, boss: true, waves: [['troll', 'berserker', 'sorciere', 'orque', 'forban'], [{ id: 'kaldera', giant: true, gh: 7, ax: .95 }]], rew: { gold: 1500, pearl: 30, steel: 40, medal: 45, chest: 1 } }
      ]
    },
    {
      ch: 2, title: 'Chapitre II — Le Siège de la Banquise', env: 'glacier',
      desc: 'Traversez les tempêtes de givre et brisez le siège de Léviathan.',
      stages: [
        { id: 6, n: 'Rive gelée', lvOff: 4, waves: [['givreux', 'harpon', 'crocodile', 'corbeau', 'forban', 'givreux']], rew: { gold: 950, steel: 26, medal: 25 } },
        { id: 7, n: 'Faille polaire', lvOff: 5, waves: [['givreux', 'mage', 'harpon', 'troll', 'corbeau'], ['givreux', 'crocodile', 'mage', 'berserker', 'harpon']], rew: { gold: 1100, pearl: 18, steel: 30, medal: 30 } },
        { id: 8, n: 'Bastion de glace', lvOff: 6, waves: [['troll', 'givreux', 'mage', 'sentinelle', 'harpon', 'crocodile']], rew: { gold: 1250, pearl: 22, steel: 34, medal: 34 } },
        { id: 9, n: 'Garde abyssale', lvOff: 7, waves: [['givreux', 'sentinelle', 'mage', 'troll', 'harpon'], ['chevalier', 'givreux', 'mage', 'troll', 'sentinelle']], rew: { gold: 1400, pearl: 26, steel: 38, medal: 38 } },
        { id: 10, n: 'Boss : Léviathan', lvOff: 8, boss: true, waves: [['givreux', 'sentinelle', 'mage', 'troll', 'harpon'], [{ id: 'leviathan', giant: true, gh: 13, ax: 1.75 }]], rew: { gold: 2100, pearl: 42, steel: 54, medal: 60, chest: 1 } }
      ]
    },
    {
      ch: 3, title: 'Chapitre III — La Citadelle de la Brume', env: 'nuit',
      desc: 'Entrez dans la citadelle et renversez Nihil, le Roi Damné.',
      stages: [
        { id: 11, n: 'Portes d’obsidienne', lvOff: 8, waves: [['squelette', 'assassin', 'necro', 'chauvesouris', 'chevalier', 'mage']], rew: { gold: 1500, pearl: 26, steel: 40, medal: 42 } },
        { id: 12, n: 'Allée des spectres', lvOff: 9, waves: [['assassin', 'necro', 'panthere', 'chevalier', 'squelette'], ['sentinelle', 'necro', 'assassin', 'mage', 'chevalier']], rew: { gold: 1700, pearl: 32, steel: 46, medal: 48 } },
        { id: 13, n: 'Sanctuaire brisé', lvOff: 10, waves: [['chevalier', 'sentinelle', 'necro', 'assassin', 'panthere', 'mage']], rew: { gold: 1900, pearl: 36, steel: 52, medal: 55 } },
        { id: 14, n: 'Légion de l’Abîme', lvOff: 11, waves: [['chevalier', 'sentinelle', 'necro', 'panthere', 'assassin'], ['chevalier', 'sentinelle', 'necro', 'mage', 'berserker', 'assassin']], rew: { gold: 2150, pearl: 42, steel: 58, medal: 62 } },
        { id: 15, n: 'Boss Final : Nihil', lvOff: 12, boss: true, waves: [['chevalier', 'sentinelle', 'necro', 'assassin', 'mage'], [{ id: 'nihil', giant: true, gh: 8.5, ax: 0.88 }]], rew: { gold: 3200, pearl: 70, steel: 85, medal: 95, chest: 1 } }
      ]
    }
  ];

  const MISSIONS = [
    { id: 'm1', t: 'Livrer un Raid', goal: 1, rew: { gold: 600, pearl: 15 } },
    { id: 'm2', t: 'Entamer un boss de Raid à 25 %', goal: 1, rew: { gold: 1200, pearl: 30, gems: 30 } },
    { id: 'm3', t: 'Terrasser 15 ennemis en Raid', goal: 15, rew: { steel: 45, medal: 25 } },
    { id: 'm4', t: 'Gagner 2 étapes de Campagne', goal: 2, rew: { gold: 1000, pearl: 25, medal: 35 } }
  ];

  const RECHARGE = 30000;

  const st = {
    tab: 'hub', raidIdx: 0, tierIdx: 0, campSel: 0, note: '', noteBad: 0,
    hubBuilt: false, hubSig: '', hubModels: [], hubOrbs: [],
    srv: { v: undefined, t: 0, busy: 0, err: '', qui: '' },
    f: {}, pend: 0, conf: { kick: '', leave: 0 }, act: 0
  };

  /* ==================== COMBAT À PLUSIEURS, PAR PLACES (Campagne, et boss du Raid) ====================
     Chaque écran calcule le même combat (même graine, mêmes équipes). Un tour = un rang dans une seule liste numérotée, tenue par
     le serveur : un coup n'est joué, chez tout le monde et chez son auteur aussi, qu'une fois rangé dans cette liste. Deux coups
     pour le même tour : le serveur en garde un, tout le monde joue celui-là. Rien à défaire, rien de perdu, rien en double.
       - chacun choisit les coups de ses dragons ; le meneur (le chef, ou la plus petite place qui suit le combat) choisit ceux des
         ennemis et des absents ; un joueur présent qui ne joue pas : au bout de 45 s le meneur joue CE tour pour lui ;
       - le choix de l'ordinateur ne touche jamais au hasard du combat (RND), sinon les écrans divergeraient ;
       - chaque coup porte l'empreinte du combat (chk) vue par son auteur. Désaccord, long retard ou page rechargée : on demande au
         meneur une photo du combat (vie, effets, jauges, hasard) et on repart de là. Personne n'est bloqué.
     Un coup : « <unité><b|s|d|u><cible>~<empreinte>[_<allié qui assiste>] ». */
  const L2K = { b: 'basic', s: 'special', d: 'special2', u: 'ult' }, K2L = { basic: 'b', special: 's', special2: 'd', ult: 'u' };
  const RX = /^(\d+)([bsdu])(\d+)~([0-9a-z-]+)$/i;
  const REGL = { tour: 45000, compte: 15000, retard: 5, photo: 6000, essais: 3, seul: 20000 };   // ms, sauf retard (tours) et essais
  const GR = () => window.Groupe && Groupe._;
  const enReseau = G => !!(G && G.gcoop && !G.gcoop.seul);
  const monTour = u => { const G = _('G'); return u.team === 0 && (u.gOwn | 0) === G.gcoop.moi && !_('SV').auto };
  const poseRND = f => _('(f=>{RND=f})')(f);

  /* mes dragons, en texte : « id~niveau~étoiles~atq~pv~vit~déf~maîtrises », cinq au plus, dans l'ordre choisi */
  function mySpecsStr() {
    const SV = _('SV'), gm = ensureSave(), byId = _('byId'), gearB = _('gearB');
    const r1 = x => Math.round((+x || 0) * 10) / 10;
    return gm.t.filter(id => SV.owned[id] && byId(id)).slice(0, 5).map(id => {
      const o = SV.owned[id]; let g = null; try { g = gearB(id) } catch (e) { } g = g || {};
      const mArr = (window.Maitrise && Maitrise.niveaux) ? Maitrise.niveaux(id) : [1, 1, 1, 1];
      return [id, o.l | 0 || 1, o.s | 0, r1(g.atk), r1(g.hp), r1(g.spd), r1(g.def), mArr.join('')].join('~');
    }).join(',');
  }
  const mesSpecs = n => Groupe._.lire(mySpecsStr(), n || 5, 0);

  /* hasard du combat : même suite sur tous les écrans, et une position qu'on peut lire et reposer (photo) */
  function hasard(seed) { const f = () => { f.s = (Math.imul(f.s, 1664525) + 1013904223) >>> 0; return f.s / 4294967296 }; f.s = (seed >>> 0) || 1; return f }

  function attend(u) {
    const G = _('G'); if (!G || !G.gcoop) return false;
    const N = G.gcoop; if (N.rang !== G.gi) { N.rang = G.gi; N.depuis = Date.now(); N.choix = 0 }
    G.names[0] = N.seul ? 'Toi' : u.team ? 'Le groupe' : (u.gOwn | 0) === N.moi ? 'Toi' : N.noms[u.gOwn | 0] || 'Allié';
    if (N.c.L[G.gi] !== undefined) return true;
    if (N.seul) return false;
    if (N.veut || prisEnPhoto(G)) return true;
    return !monTour(u);
  }
  function isAI(u) {
    const G = _('G');
    if (!G || (G.kind !== 'raid' && G.kind !== 'gcamp')) return false;
    if (u.team === 1) return true;
    if (enReseau(G)) return G.waitNet || (u.gOwn | 0) !== G.gcoop.moi || !!_('SV').auto;
    return !!_('SV').auto;
  }
  function coupTexte(G, u, k, t) { return G.units.indexOf(u) + K2L[k] + G.units.indexOf(t || u) + '~' + _('chk')() + (window.Jauge ? Jauge.code() : '') }
  /* le joueur a choisi : le coup part au serveur et sera joué à son retour (vrai = ne pas le jouer tout de suite) */
  function publie(u, k, t) {
    const G = _('G'); if (!enReseau(G)) return false;
    const N = G.gcoop, e = coupTexte(G, u, k, t); G.busy = true; G.waitNet = true; G.sel = null; N.choix = 1;
    GR().propose(N.c, G.gi, e); _('render')(); return true;
  }
  /* l'ordinateur choisit, sans toucher au hasard du combat */
  function choisit(G, u) {
    const r = _('RND'), ok = _('relOk'); let k = 'basic', t = null; G.asel = null; poseRND(Math.random);
    try { const z = _('relChoix')(u); k = z[0]; t = z[1] } catch (e) { console.warn('guilde : choix', e) } finally { poseRND(r) }
    if (!ok(u, k, t)) { k = 'basic'; t = _('targets')(u, 'basic')[0] || u }
    GR().propose(G.gcoop.c, G.gi, coupTexte(G, u, k, t));
  }
  /* appelé par aiTurn (bouton Auto pressé pendant mon tour) : vrai = on s'en occupe */
  function ia(u) { const G = _('G'); if (!enReseau(G)) return false; G.busy = true; G.waitNet = true; pump(); return true }

  /* fait avancer le combat s'il est au repos (début d'un tour, rien de joué) */
  function pump() {
    const G = _('G'); if (!G || !G.gcoop) return suiteRaid();
    if (G.over || G.waving || !G.active || G.active.dead || !(G.waitNet || !G.busy)) return;
    const N = G.gcoop, u = G.active, R = GR(); if (G.gi !== N.rang) return;
    if (!N.seul && N.veut && recale(G)) return;
    const e = N.c.L[G.gi];
    if (e !== undefined) {
      if (!N.seul && !N.sansPhoto && N.c.L.length - G.gi >= REGL.retard) { demande(G, 0); return }
      return joue(G, u, e);
    }
    if (N.seul) { if (G.waitNet) rendLaMain(G, u); return }
    if (prisEnPhoto(G)) return;
    if (!G.waitNet || N.choix) return;
    const o = u.team ? -1 : u.gOwn | 0, m = R.meneur(N.c, o), mien = o === N.moi;
    let d = -1;
    if (mien) { if (_('SV').auto) d = 450; else return rendLaMain(G, u) }
    else if (m === N.moi) d = o < 0 || !R.actif(o, N.c) ? 650 : Date.now() - N.depuis > REGL.tour ? 0 : -1;
    if (d < 0) return;
    N.choix = 1; const n = G.gi;
    setTimeout(() => { if (_('G') === G && !G.over && G.gi === n && G.active === u && N.rang === n && N.c.L[n] === undefined && !N.seul) { try { choisit(G, u) } catch (e) { console.error('guilde : ordinateur', e); N.choix = 0 } } }, _('V') ? d / _('speed') : d / 4);
  }
  /* le tour redevient jouable ici : à moi, ou à l'ordinateur de cet écran si je finis seul */
  function rendLaMain(G, u) {
    G.waitNet = false;
    if (G.gcoop.seul && isAI(u)) { G.busy = true; _('render')(); return _('later')(() => _('aiTurn')(u), 450) }
    G.busy = false; G.sel = null; _('autoTarget')(u); _('render')();
  }
  function joue(G, u, e) {
    const N = G.gcoop, ok = _('relOk'), a = window.Jauge ? Jauge.lire(e) : e, m = RX.exec(a); if (G.asel && (G.asel.dead || G.asel.team !== u.team)) G.asel = null; let k = m && L2K[m[2].toLowerCase()], t = m && G.units[+m[3]];
    const bon = !!(m && G.units[+m[1]] === u && k && t && ok(u, k, t));
    if (!bon || m[4] !== _('chk')()) {
      N.ecarts = (N.ecarts | 0) + 1;
      if (!N.seul && repond(G) !== N.moi) return demande(G, 1);          // je ne suis pas la référence : je me recale
      if (!bon) { G.asel = null; k = 'basic'; t = _('targets')(u, 'basic')[0] || u }   // la référence remplace un coup impossible
    }
    const o = u.team ? -1 : u.gOwn | 0, qui = N.c.I[G.gi];
    if (o >= 0 && !N.seul && qui >= 0 && qui !== o) _('log')(o === N.moi ? 'L’ordinateur a joué ce tour à ta place.' : `L’ordinateur joue pour ${_('esc')(N.noms[o] || 'ton allié')}.`);
    if (window.Jauge) Jauge.ferme();
    G.gi++; G.waitNet = false; G.busy = true; G.sel = null; _('use')(k, t);
  }

  /* ---------- photo du combat : pour se recaler ---------- */
  const SAUT = { m: 1, el: 1, tpl: 1, uid: 1, team: 1, slot: 1, hurt: 1, dodge: 1, fell: 1, gOwn: 1, lvl: 1, giant: 1, boss: 1, sc: 1, st: 1, lbx: 1, _lbp: 1, cutS: 1 };
  function plat(v, U, p) {
    if (v === null || typeof v === 'boolean' || typeof v === 'string') return v; if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    if (typeof v !== 'object' || p > 4) return undefined; const i = U.indexOf(v); if (i >= 0) return { $: i };
    if (Array.isArray(v)) return v.map(x => { const y = plat(x, U, p + 1); return y === undefined ? null : y });
    if (Object.getPrototypeOf(v) !== Object.prototype) return undefined;
    const o = {}; for (const k in v) { const y = plat(v[k], U, p + 1); if (y !== undefined) o[k] = y } return o;
  }
  function relief(v, U) { if (!v || typeof v !== 'object') return v; if (Array.isArray(v)) return v.map(x => relief(x, U)); if (typeof v.$ === 'number') return U[v.$] || null; const o = {}; for (const k in v) o[k] = relief(v[k], U); return o }
  function photo(G) {
    const U = G.units, r = _('RND');
    return JSON.stringify({ w: G.wave | 0, t: G.turn, t0: G.t0 | 0, r: r.s, a: U.indexOf(G.active), b: (G.xd && G.xd.bossTurns) | 0, o: G.over ? G.winner : -1,
      u: U.map(u => { const o = {}; for (const k of Object.keys(u)) if (!SAUT[k]) { const v = plat(u[k], U, 0); if (v !== undefined) o[k] = v } return o }) });
  }
  /* qui fait référence : le meneur s'il n'est pas lui-même en train de se recaler, sinon le suivant */
  function repond(G) {
    const N = G.gcoop, R = GR(), g = R.D.g; if (!g) return N.moi; const veut = i => i === N.moi ? !!N.veut : !!(R.D.p[i] || {}).rq, m = R.meneur(N.c);
    if (m >= 0 && !veut(m)) return m; const o = g.pl.find(z => R.actif(z.i, N.c) && !veut(z.i)); return o ? o.i : N.moi;
  }
  /* un allié a demandé une photo et je suis au repos : je la publie (jamais bloquant : rend toujours faux) */
  function prisEnPhoto(G) {
    const R = GR(), N = G.gcoop; if (!R || !R.D.g || N.veut) return false; let q = 0;
    for (const i in R.D.p) { const s = String(R.D.p[i].rq || '').split(':'); if (+s[0] === N.c.run && +s[1] <= G.gi) q = 1 }
    if (!q) { if (R.D.moiP.sn) R.pose({ sn: null }); return false }
    if (repond(G) !== N.moi || N.photoA === G.gi) return false; N.photoA = G.gi;
    const s = N.c.run + ':' + G.gi + ':' + photo(G); N.photoL = s.length; if (s.length < 7000) R.pose({ sn: s }); return false;
  }
  function demande(G, force) {
    const N = G.gcoop; N.veut = { n: G.gi, t: Date.now(), k: ((N.veut && N.veut.k) | 0) + 1, force: force || (N.veut && N.veut.force) || 0 }; G.busy = true; G.waitNet = true;
    GR().pose({ rq: N.c.run + ':' + G.gi }); try { _('render')() } catch (e) { }
  }
  function cesse(G) { G.gcoop.veut = null; GR().pose({ rq: null }) }
  /* photo venue de l'appareil d'un allié : tout est contrôlé AVANT d'y toucher. Un seul morceau douteux (texte avec des balises, nombre
     impossible, effet inconnu, liste géante, champ interdit) et la photo entière est ignorée : on attend la suivante, ou on finit seul. */
  const CLEF = /^(?!(?:__proto__|constructor|prototype)$)[\w$-]{1,40}$/, TEXTE = /^[^<>&"'`\\\u0000-\u001f]{0,80}$/, NOMBRES = ['hp', 'max', 'atk', 'tm', 'en', 'cd', 'sh'];
  function sain(v, p) {
    if (v === null || typeof v === 'boolean') return true; if (typeof v === 'number') return Math.abs(v) <= 1e9; if (typeof v === 'string') return TEXTE.test(v);
    if (typeof v !== 'object' || p > 6) return false; if (Array.isArray(v)) return v.length <= 80 && v.every(x => sain(x, p + 1));
    const k = Object.keys(v); return k.length <= 80 && k.every(x => CLEF.test(x) && sain(v[x], p + 1));
  }
  function defaut(G, o) {
    const EFF = _('EFF'), ent = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
    if (!o || typeof o !== 'object' || !Array.isArray(o.u) || !o.u.length || o.u.length > 40 || !ent(o.w, 0, G.waves.length - 1) || !Number.isFinite(o.r) || !ent(o.t, 0, 1e6)) return 'forme';
    if (!(o.o >= 0) && !(ent(o.a, 0, o.u.length - 1) && o.u[o.a] && !o.u[o.a].dead)) return 'tour';
    const ici = o.w === G.wave && o.u.length === G.units.length;
    for (let i = 0; i < o.u.length; i++) {
      const q = o.u[i], u = ici ? G.units[i] : {}; if (!q || typeof q !== 'object' || Array.isArray(q) || !sain(q, 0)) return 'unité ' + i;
      if (!NOMBRES.every(k => typeof q[k] === 'number') || !(q.max > 0) || q.hp > q.max * 1.01 || !!q.dead !== !(q.hp > 0)) return 'vie ' + i;
      if (!Array.isArray(q.eff) || !q.eff.every(e => e && Object.prototype.hasOwnProperty.call(EFF, e.k) && ent(e.n, -9, 99))) return 'effet ' + i;
      for (const k in q) if (typeof u[k] === 'function' || (u[k] != null && q[k] != null && typeof u[k] === 'number' && typeof q[k] !== 'number' && typeof q[k] !== 'boolean')) return 'champ ' + k;
    }
    return '';
  }
  function saine(G, s) { const o = JSON.parse(s.j), d = defaut(G, o); if (d) { const N = G.gcoop; (N.faux = N.faux || {})[s.i] = s.x; throw new Error('refusée, ' + d) } return o }
  /* vrai = on attend encore la photo */
  function recale(G) {
    const N = G.gcoop, R = GR(), v = N.veut; let s = null;
    for (const i in R.D.p) { const x = R.D.p[i].sn; if (typeof x === 'string') { const p = x.split(':', 2); if (+p[0] === N.c.run && +p[1] >= v.n && +p[1] <= N.c.L.length && x !== (N.faux || {})[i]) s = { i, x, n: +p[1], j: x.slice(p[0].length + p[1].length + 2) } } }
    if (s) { try { const o = saine(G, s); cesse(G); if (pose(G, o, s.n)) { N.recales = (N.recales | 0) + 1; (N.faux = N.faux || {})[s.i] = s.x; N.memeN = N.memeT === s.n ? N.memeN + 1 : 1; N.memeT = s.n; if (N.memeN > 4) finirSeul('Ton écran ne suit plus celui du groupe : tu termines ce combat ici.'); return true } } catch (e) { console.warn('guilde : photo', e) } N.veut = v }
    if (Date.now() - v.t < REGL.photo) return true;
    if (v.k < REGL.essais) { demande(G, v.force); return true }
    cesse(G); if (v.force) { finirSeul('Ton écran ne suit plus celui du groupe : tu termines ce combat ici.'); return true }
    N.sansPhoto = 1; return false;                                       // simple retard : on rejoue la liste coup par coup
  }
  function pose(G, o, n) {
    const V = _('V'), N = G.gcoop, bc = _('buildChar'), rm = _('rm');
    if (!o || !Array.isArray(o.u) || !(o.w >= 0 && o.w < G.waves.length) || typeof o.r !== 'number') return false;
    if (o.w !== G.wave || o.u.length !== G.units.length) {
      const eux = G.units.filter(u => u.team === 0), S = G.waves[o.w]; if (eux.length + S.length !== o.u.length) return false;
      G.units.forEach(u => { if (u.team === 1 && u.m) rm(u.m.outer) }); G.units = eux; G.wave = o.w;
      const sl = _('slotsBySize')(S); S.map((x, i) => _('mkUnit')(x, 1, sl[i])).forEach(u => G.units.push(u));
    }
    const U = G.units;
    U.forEach((u, i) => {
      const q = o.u[i]; Object.keys(u).forEach(k => { if (!SAUT[k] && !(k in q) && typeof u[k] !== 'function' && plat(u[k], U, 0) !== undefined) delete u[k] });
      for (const k in q) if (!SAUT[k] && k !== '__proto__') u[k] = relief(q[k], U); if (!Array.isArray(u.eff)) u.eff = [];
      if (V) {
        if (!u.dead && (!u.m || u.fell)) { if (u.m) rm(u.m.outer); u.m = bc(u); u.fell = 0 }
        if (u.dead) { u.fell = 1; if (u.m) { u.m.inner.visible = u.m.blob.visible = u.m.base.visible = u.m.bub.visible = u.m.halo.visible = false } }
      } else u.fell = u.dead ? 1 : 0;
    });
    _('RND').s = o.r >>> 0; G.turn = o.t | 0; G.t0 = o.t0 | 0; if (G.xd) G.xd.bossTurns = o.b | 0; G.active = U[o.a] || null; G.gi = n; N.rang = -1; G.sel = null; G.asel = null; G.tg = {};
    _('log')('Tu as rattrapé le combat.');
    if (o.o >= 0 || !G.active) { G.active = G.active || U[0]; _('checkEnd')(); return true }
    G.busy = true; G.waitNet = true; if (!attend(G.active)) rendLaMain(G, G.active); else { _('render')(); setTimeout(pump, 0) }
    return true;
  }

  /* ---------- plus de liaison, ou plus d'accord : ce combat se finit ici, avec toute l'équipe ---------- */
  function finirSeul(pourquoi) {
    const G = _('G'), N = G && G.gcoop; if (!N || N.seul) return; N.seul = 1; N.veut = null; N.c.att = null; N.c.parti = 0; N.c.fini = 1;
    const R = GR(); if (R && R.D.c === N.c) { R.pose({ rq: null, cr: null, ab: N.c.run }) }
    _('log')(pourquoi || 'Tu termines ce combat seul, avec tous les dragons du groupe.');
    if (!G.over && G.active && G.waitNet) { N.choix = 0; pump() } _('render')();
  }
  function isSpeedLocked() { const G = _('G'); if (G ? enReseau(G) : phaseA && !phaseA.seul) { const c = G ? G.gcoop.c : phaseA.c; return GR().meneur(c) !== c.moi } return false }
  function syncSpeed(v) { const G = _('G'), sp = +v === 3 ? 3 : +v === 2 ? 2 : 1; if ((enReseau(G) || phaseA) && !isSpeedLocked()) GR().pose({ sp }) }

  /* ---------- deux fois par seconde : délais, vitesse, présence, fin ---------- */
  function tic() {
    const R = GR(); if (!R) return; const D = R.D, c = D.c, G = _('G'), S = _('S');
    if (soloA && !(phaseA && phaseA.solo) && !(G && G.kind === 'raid' && !G.over)) { soloA = 0; R.seul(0) }
    if (c && !c.mort) {
      const dedans = (G && G.gcoop && G.gcoop.c === c && S.screen === 'battle') || (phaseA && phaseA.c === c);
      if (c.lance && !dedans && !c.parti && !(G && G.gcoop && G.gcoop.c === c && G.gcoop.seul)) { c.parti = 1; if (!c.fini) R.pose({ cr: null, ab: c.run, rq: null, sn: null }); else R.pose({ cr: null, sp: null }) ; R.maj() }
      if (c.parti && !c.fini && !phaseA && c.d.k === 'raid' && D.g && D.g.moi === D.g.chef && D.g.cb && !(c.relais && Date.now() - c.relais < 5000)) for (const i in D.p) {
        const s = String((D.p[i] || {}).dx || ''), k = s.indexOf(':'); if (k > 0 && +s.slice(0, k) === c.run) { c.relais = Date.now(); c.suite = 0; R.phase(c, Object.assign({}, c.d, { k: 'boss', s: ((c.d.s >>> 0) ^ 0x5a5a5a) >>> 0, dx: s.slice(k + 1) })); break }
      }
      if (D.g && D.g.moi === D.g.chef && D.g.cb) {                      // le chef ferme le combat : le sien est fini, ou celui de quelqu'un, ou plus personne n'y est
        const fi = D.g.pl.some(o => o.i !== c.moi && (D.p[o.i] || {}).fi === c.run), vivant = D.g.pl.some(o => R.actif(o.i, c));
        if (D.moiP.fi === c.run || (c.parti && (fi || !vivant))) R.finit(c);
      }
    }
    if (phaseA) {                                                        // bataille du Raid : ordres de chacun, vitesse et avance de celui qui mène
      const A = phaseA, W = window.Guerre; if (A.c && !A.seul && W && W.partage && W.actif()) {
        const m = R.meneur(A.c); W.mene(m === A.c.moi); R.pose({ gw: A.c.run + ':' + W.partage() });
        if (R.L.lien !== 'ok') { const b = W._b && W._b(); if (b) b.pousse = 1 }   // coupé : à l'allure normale, sans suivre ce que je savais des autres
        else A.c.places.forEach((i, k) => { if (i === A.c.moi) return; const s = String((D.p[i] || {}).gw || ''), j = s.indexOf(':'); if (j > 0 && +s.slice(0, j) === A.c.run) W.suit(k, s.slice(j + 1), i === m) });
      }
      return suiteRaid();
    }
    if (!enReseau(G) || S.screen !== 'battle') return;
    const N = G.gcoop, m = R.meneur(N.c), sp = m === N.moi ? 0 : (D.p[m] || {}).sp;
    if (G.over) { if (D.c === N.c && D.moiP.fi !== N.c.run) R.pose({ fi: N.c.run }); if (D.moiP.sn || Object.keys(D.p).some(i => D.p[i].rq)) prisEnPhoto(G); return }
    if (m === N.moi) R.pose({ sp: _('speed') }); else if (sp && sp !== _('speed')) { _('speed=' + (+sp === 3 ? 3 : +sp === 2 ? 2 : 1)); _('render')() }
    if (N.veut || G.waitNet || (!G.busy && (N.c.L[G.gi] !== undefined || prisEnPhoto(G)))) pump();
    dessineTour(G);
  }
  /* ce qu'on attend. Une pastille au-dessus de la barre pour ce qui me concerne (compte à rebours, coupure, rattrapage) ;
     dans la barre du bas, à la place du conseil, pendant le tour d'un allié */
  const releve = N => { const m = GR().meneur(N.c, N.moi); return m >= 0 && m !== N.moi };   // un autre écran jouerait-il ce tour à ma place ?
  function pastille(G) {
    if (!enReseau(G) || G.over || !G.active) return ''; const N = G.gcoop, u = G.active, L = GR().L, n = Date.now(), r = REGL.tour - (n - N.depuis);
    if (L.lien !== 'ok' && L.bloc === 'ailleurs') return 'Ton compte joue sur un autre appareil <button class="btn ghost" data-x="gld:gReprendre">Reprendre ici</button>';
    if (L.lien !== 'ok') return `Connexion coupée : on se reconnecte${n - (L.coupe || n) > REGL.seul ? ' <button class="btn ghost" data-x="gld:seul">Finir seul</button>' : '…'}`;
    if (N.veut) return 'Tu rattrapes le combat…';
    return !G.busy && !u.team && (u.gOwn | 0) === N.moi && r < REGL.compte && releve(N) ? `À toi de jouer : ${Math.max(0, Math.ceil(r / 1000))} s` : '';
  }
  function phrase(G) {
    if (!enReseau(G) || G.over || !G.active) return ''; const N = G.gcoop, u = G.active, R = GR(), o = u.gOwn | 0, at = Date.now() - N.depuis;
    if (u.team) return G.waitNet && at > 6000 ? 'On attend les autres écrans…' : 'L’adversaire joue…'; if (o === N.moi) return _('SV').auto ? 'Mode auto : l’ordinateur joue tes dragons.' : '…';
    const nom = _('esc')(N.noms[o] || 'Ton allié'); if (!R.actif(o, N.c)) return `${nom} est absent : l’ordinateur joue à sa place.`;
    return `${nom} choisit son attaque${G.waitNet && at > REGL.tour - REGL.compte ? ' : ' + Math.max(0, Math.ceil((REGL.tour - at) / 1000)) + ' s' : '…'}`;
  }
  const conseil = G => enReseau(G) ? `<span id="gld-dit">${phrase(G)}</span>` : '';
  function dessineTour(G) {
    const m = (id, t) => { const e = document.getElementById(id); if (e && e.dataset.t !== t) { e.dataset.t = t; e.innerHTML = t; if (id === 'gld-tour') e.style.display = t ? '' : 'none' } };
    m('gld-tour', pastille(G)); m('gld-dit', phrase(G));
  }

  /* ==================== lot qg 19/12 : matières du Bastion de Guilde ====================
     Avant : colonnes = cylindres brun foncé sans relief coiffés d'une boîte, portail = deux boîtes + une boîte dorée,
     « losanges » unis flottants, disque violet uni. Maintenant : même plan, même nombre d'objets, mais colonnes galbées
     (base, fût, chapiteau) en pierre appareillée (les textures de pierre de l'accueil, QG3D.matiere()), piles du portail
     talutées, linteau de pierre, cristaux à facettes qui prennent la lumière, portail en tourbillon. */
  let PORTAIL_TEX = null;
  function portailTex() {
    if (PORTAIL_TEX) return PORTAIL_TEX;
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
    const g = x.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
    g.addColorStop(0, 'rgba(255,236,255,1)'); g.addColorStop(0.16, 'rgba(206,150,255,.96)'); g.addColorStop(0.5, 'rgba(118,52,206,.84)'); g.addColorStop(0.84, 'rgba(58,22,120,.6)'); g.addColorStop(1, 'rgba(40,12,90,0)');
    x.fillStyle = g; x.fillRect(0, 0, N, N);
    x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
    for (let k = 0; k < 5; k++) {
      x.beginPath();
      for (let i = 0; i <= 60; i++) { const f = i / 60, a = k * 1.2566 + f * 4.4, r = 6 + f * f * N * 0.45, px = N / 2 + Math.cos(a) * r, py = N / 2 + Math.sin(a) * r; if (i) x.lineTo(px, py); else x.moveTo(px, py); }
      x.strokeStyle = 'rgba(226,186,255,.2)'; x.lineWidth = 8; x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 2.5; x.stroke();
    }
    PORTAIL_TEX = new THREE.CanvasTexture(c); PORTAIL_TEX.encoding = THREE.sRGBEncoding;
    return PORTAIL_TEX;
  }
  // multiplie les UV d'une géométrie (les textures de pierre attendent 0,38 par mètre) ; i0..i1 = sommets concernés
  function uvK(g, ku, kv, i0, i1) {
    const u = g.attributes.uv; for (let i = i0 || 0, n = i1 || u.count; i < n; i++) u.setXY(i, u.getX(i) * ku, u.getY(i) * kv);
    return g;
  }

  /* ==================== BASTION DE GUILDE 3D (MAP 3D D'ACCUEIL) ==================== */
  function buildGuildHub3D() {
    const V = _('V'), T3 = _('T3'), byId = _('byId'), buildModel = _('buildModel');
    if (!V || !T3) return;
    const dr = window.GuildeEcrans ? GuildeEcrans.dragonsCour() : ensureSave().t.map(id => ({ id, s: 0, j: 0 }));
    const sig = dr.map(d => d.id + '~' + d.s + '~' + d.j).join(',');
    if (st.hubBuilt && st.hubSig === sig && T3.view && T3.view.children.length > 0) return;
    st.hubBuilt = true; st.hubSig = sig || '-'; st.hubModels = []; st.hubOrbs = [];

    _('viewClear')('cieux');
    const view = T3.view, rk = _('rockMaps')(), muet = () => { };
    const pose = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.raycast = muet; view.add(o); return o };
    const mm = window.QG3D && QG3D.matiere ? QG3D.matiere().mur : null;   // pierre appareillée de l'accueil
    const floor = pose(new THREE.CylinderGeometry(24, 26, 1.4, 48), new THREE.MeshStandardMaterial({ color: '#423956', map: rk.col, normalMap: rk.nrm, roughness: 0.82, metalness: 0.12 }), 0, -0.7, 0); floor.receiveShadow = true;
    const trimMat = new THREE.MeshStandardMaterial({ color: '#a27a30', roughness: 0.42, metalness: 0.7 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: mm ? '#6b6680' : '#2b223d', map: mm ? mm.col : rk.col, normalMap: mm ? mm.nrm : null, roughness: 0.86 });
    // estrade plus sombre que les dragons ; l'anneau lumineux qui tournait au sol est retiré
    const daisMat = mm ? new THREE.MeshStandardMaterial({ color: '#4b4562', map: mm.col, normalMap: mm.nrm, roughness: 0.84 }) : stoneMat;
    const daisGeo = new THREE.CylinderGeometry(7.6, 8.4, 0.45, 40); uvK(daisGeo, 9, 0.2, 0, 82); uvK(daisGeo, 2.6, 2.6, 82);
    pose(daisGeo, daisMat, 0, 0.22, 0).receiveShadow = true;
    pose(new THREE.TorusGeometry(8.0, 0.13, 10, 56), trimMat, 0, 0.42, 0).rotation.x = Math.PI / 2;

    // 6 colonnes en arc arrière (jamais devant la caméra)
    const colGeo = new THREE.LatheGeometry([[1.22, -4.6], [1.22, -4.02], [0.98, -3.78], [0.84, -3.4], [0.7, 3.45], [0.86, 3.92], [1.14, 4.22], [1.14, 4.6]].map(p => new THREE.Vector2(p[0], p[1])), 12);
    { const u = colGeo.attributes.uv, p = colGeo.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), (p.getY(i) + 4.6) * 0.2); }
    const capGeo = new THREE.CylinderGeometry(1.36, 1.16, 0.5, 12);
    const orbGeo = new THREE.OctahedronGeometry(0.6, 0); orbGeo.scale(1, 1.6, 1); orbGeo.computeVertexNormals();
    const orbCols = ['#ff7b3a', '#ffd166', '#60a5fa', '#c084fc'];
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.92 + (i / 5) * (Math.PI * 0.84), rx = Math.cos(a) * 18.5, rz = Math.sin(a) * 18.5;
      if (Math.abs(rx) < 6.5 && rz < -14) continue;   // le portail reste dégagé
      pose(colGeo, stoneMat, rx, 4.6, rz); pose(capGeo, trimMat, rx, 9.3, rz);
      const orb = pose(orbGeo, new THREE.MeshStandardMaterial({ color: orbCols[i % 4], emissive: orbCols[i % 4], emissiveIntensity: 0.4, roughness: 0.22, metalness: 0.1, flatShading: true }), rx, 10.7, rz);
      st.hubOrbs.push({ m: orb, y0: 10.7, ph: i * 0.9 });
    }
    // arche du portail
    const pileGeo = uvK(new THREE.CylinderGeometry(1.42, 1.78, 11.5, 4, 1), 2, 2.3).toNonIndexed(); pileGeo.rotateY(Math.PI / 4); pileGeo.computeVertexNormals();
    pose(pileGeo, stoneMat, -4.6, 5.75, -18.2); pose(pileGeo, stoneMat, 4.6, 5.75, -18.2);
    pose(uvK(new THREE.BoxGeometry(12.6, 2.0, 2.9), 2.5, 0.4), stoneMat, 0, 11.8, -18.2);
    const portal = pose(new THREE.CircleGeometry(4.2, 32), new THREE.MeshBasicMaterial({ toneMapped: false, color: '#c9b8e0', map: portailTex(), transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }), 0, 5.8, -18.2);
    st.hubOrbs.push({ m: portal, y0: 5.8, ph: 0.4, portal: true });

    // les dragons du groupe (dix au plus), un rang devant et un rang derrière, regroupés par joueur
    const n = dr.length, av = n > 5 ? Math.ceil(n / 2) : n, ec = n > 5 ? 3.0 : 3.1;
    dr.forEach((d, i) => {
      const c = byId(d.id); if (!c || !c.look) return;
      const m = buildModel(c.look, 0, n > 5 ? 0.86 : 0.98); m.base.visible = false;
      const der = i >= av, k = der ? i - av : i, nb = der ? n - av : av, u = k - (nb - 1) / 2;
      m.outer.position.set(u * ec, 0.45, (der ? -3.6 : 2.4) - Math.abs(u) * (n > 5 ? 0.9 : 1.15));
      m.outer.rotation.y = -u * 0.13; view.add(m.outer);
      st.hubModels.push({ m, ph: i * 1.1 });
    });
    const cam = T3.camera; cam.fov = 48; cam.clearViewOffset(); cam.updateProjectionMatrix();
  }

  function hubFrame(t, dt) {
    const T3 = _('T3'), c = T3.camera, V = _('V');
    if (!V) return;
    if (t - (st.hubVu || 0) > 0.5 || t < st.hubVu) { st.hubVu = t; buildGuildHub3D(); }   // le groupe a pu changer
    if (!st.hubBuilt || !T3.view || !T3.view.children.length) { st.hubSig = ''; buildGuildHub3D(); }
    _('stepFx')(t, dt);
    // la largeur laissée libre entre les deux colonnes commande le recul : les dragons ne passent pas dessous
    const h = window.innerHeight < window.innerWidth ? window.innerWidth / window.innerHeight : window.innerHeight / window.innerWidth;
    const ang = Math.sin(t * 0.12) * 0.2, dist = Math.min(32, Math.max(25, 25 * 1.9 / h)), haut = 8.6;
    const mi = window.GuildeEcrans && GuildeEcrans.milieu ? GuildeEcrans.milieu() : 0, px = -mi * 2 * Math.tan(c.fov * Math.PI / 360) * h * dist;   // les deux colonnes n'ont pas la même largeur
    c.position.set(Math.sin(ang) * dist + Math.cos(ang) * px, haut, Math.cos(ang) * dist - Math.sin(ang) * px);
    c.lookAt(Math.cos(ang) * px, 3.2, -2.5 - Math.sin(ang) * px);
    st.hubOrbs.forEach(o => {
      if (o.portal) { o.m.rotation.z = t * 0.5; o.m.scale.setScalar(0.96 + Math.sin(t * 2.4) * 0.05); }
      else { o.m.position.y = o.y0 + Math.sin(t * 2.0 + o.ph) * 0.35; o.m.rotation.y = t * 1.1 + o.ph; }
    });
    st.hubModels.forEach(o => { try { _('idleAnim')(o.m, t + o.ph, c.position) } catch (e) { } });
    _('draw')(c);
  }

  /* ==================== SAUVEGARDE LOCALE ==================== */
  const gImg = k => `<img class="gld-ico rpg-ic xs" src="img/icons/${k}.webp?v=296" alt="" draggable="false">`;
  const GICO = {
    hub: gImg('qg_sanctuaire'),
    raid: gImg('qg_pvp'),
    camp: gImg('qg_camp'),
    shop: gImg('qg_shop'),
    guild: gImg('qg_guilde'),
    tok: gImg('res_guild_tok')
  };
  function gldToday() {
    const d = new Date(), p2 = n => (n < 10 ? '0' : '') + n;
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  }
  function gldLvlInfo(gxp) {
    const x = Math.max(0, gxp | 0);
    const lv = Math.min(20, 1 + Math.floor(Math.sqrt(x / 80)));
    const curReq = (lv - 1) * (lv - 1) * 80, nxtReq = lv >= 20 ? curReq : lv * lv * 80;
    const pct = lv >= 20 ? 100 : Math.min(100, Math.round(((x - curReq) / Math.max(1, nxtReq - curReq)) * 100));
    return { lv, x, nxtReq, pct, statPct: (lv - 1) * 2, goldPct: (lv - 1) * 3 };
  }
  function ensureSave() {
    const SV = _('SV'), byId = _('byId'), pOwn = _('pOwn');
    if (SV.guild) {
      const m = (SV.guild.m && typeof SV.guild.m === 'object') ? SV.guild.m : {};
      SV.guildM = { m1: m.m1 | 0, m2: m.m2 | 0, m3: m.m3 | 0, m4: 0, cl: Object.assign({}, m.cl || {}), t: [], best: {}, camp: 0, tokens: 0, gxp: 0, donDay: '', donGoldDay: '', shopDay: '', shopBought: {} };
      SV.guild = null;
      try { _('save')() } catch (e) { }
    }
    if (!SV.guildM || typeof SV.guildM !== 'object' || Array.isArray(SV.guildM)) SV.guildM = { m1: 0, m2: 0, m3: 0, m4: 0, cl: {}, t: [], best: {}, camp: 0, tokens: 0, gxp: 0, donDay: '', donGoldDay: '', shopDay: '', shopBought: {} };
    const gm = SV.guildM;
    if (!gm.cl || typeof gm.cl !== 'object') gm.cl = {};
    if (!Array.isArray(gm.t)) gm.t = [];
    if (!gm.best || typeof gm.best !== 'object' || Array.isArray(gm.best)) gm.best = {};
    if (!(typeof gm.camp === 'number' && gm.camp >= 0)) gm.camp = 0;
    if (!(typeof gm.tokens === 'number' && gm.tokens >= 0)) gm.tokens = 0;
    if (typeof gm.gxp !== 'number') gm.gxp = 0;
    if (!Array.isArray(gm.px)) gm.px = [];
    if (!Array.isArray(gm.cw) || gm.cwc !== gm.camp) {                    // partie d'avant : toutes les étapes ouvertes comptent comme gagnées
      const w = Array.isArray(gm.cw) ? gm.cw.filter(i => i > 0 && i < 100) : []; for (let i = 1; i <= Math.min(99, gm.camp | 0); i++) if (!w.includes(i)) w.push(i);
      gm.cw = w; gm.cwc = gm.camp;
    }
    const td = gldToday();
    if (gm.shopDay !== td) { gm.shopDay = td; gm.shopBought = {}; gm.shopPicks = null; }
    if (!gm.shopBought || typeof gm.shopBought !== 'object') gm.shopBought = {};
    if (window.GuildeEcrans) GuildeEcrans.missionsSave(gm);   // missions du jour et de la semaine
    gm.t = gm.t.filter(id => SV.owned && SV.owned[id] && byId(id)).slice(0, 5);
    if (gm.t.length < 5 && SV.owned) {
      (SV.team || []).forEach(id => { if (gm.t.length < 5 && SV.owned[id] && byId(id) && !gm.t.includes(id)) gm.t.push(id) });
      Object.keys(SV.owned).filter(id => byId(id) && !gm.t.includes(id)).sort((a, b) => pOwn(b) - pOwn(a))
        .forEach(id => { if (gm.t.length < 5) gm.t.push(id) });
    }
    return gm;
  }
  /* déjà fait ce jour-là : une horloge reculée ne redonne rien, une date absurde (plus de 8 jours d'avance) est oubliée */
  const faitLe = (d, td) => typeof d === 'string' && d >= td && Date.parse(d) - Date.parse(td) <= 8 * 864e5;
  /* un combat de groupe (graine du lancement, la même pour la bataille et le boss) ne se compte et ne se paie qu'une fois, même après un retour */
  const cleDe = c => c && c.d ? (((c.d.k === 'boss' ? c.d.s ^ 0x5a5a5a : c.d.s) >>> 0) + (c.d.k === 'camp' ? 'c' : 'r')) : '';
  function marque(gm, k) { if (!k) return true; if (gm.px.includes(k)) return false; gm.px = gm.px.concat(k).slice(-24); return true }
  const _paye = c => { const k = cleDe(c); return !!k && ensureSave().px.includes('b' + k) };
  function ready() {
    if (!EV) return 0;
    try {
      if (!enLigne()) return 0;
      if (st.srv.v && !st.srv.v.guilde) return 0;
      return window.GuildeEcrans ? GuildeEcrans.pret(ensureSave()) : 0;
    } catch (e) { return 0; }
  }
  const dansGuilde = () => !!(st.srv.v && st.srv.v.guilde) || !!(window.Groupe && Groupe._.D.g);
  // m1 = Raid livré, m2 = boss entamé à 25 % ou plus, m3 = ennemis terrassés en Raid, m4 = étape de Campagne gagnée
  function prog(k, n = 1) {
    if (!dansGuilde()) return;
    const gm = ensureSave();
    gm[k] = (gm[k] || 0) + n;
    if (window.GuildeEcrans) GuildeEcrans.compte(gm, k, n);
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
    if (!S || S.screen !== 'guilde' || (window.Guerre && Guerre.actif())) return;
    st.pend = 0;
    if (window.GuildeEcrans) GuildeEcrans.maj(); else _('render')();   // seules les zones qui changent, la saisie reste
  }
  function garder(d) {
    if (!d || typeof d !== 'object' || !('guilde' in d)) return;
    st.srv.v = d; st.srv.t = Date.now(); st.srv.err = '';
  }
  function verifierQui() {
    const n = monNom().toLowerCase();
    if (st.srv.qui !== n) { st.srv = { v: undefined, t: 0, busy: 0, err: '', qui: n }; st.conf = { kick: '', leave: 0 } }
  }
  function charger(force) {
    if (!enLigne() || st.srv.busy) return;
    if (!force && st.srv.t && Date.now() - st.srv.t < RECHARGE) return;
    const qui = st.srv.qui;
    st.srv.busy = 1; st.srv.t = Date.now();
    C().appel('GET', '/api/guilde').then(d => {
      if (st.srv.qui !== qui) return;
      garder(d);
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
    }, er => {
      if (st.srv.qui !== qui) return;
      if (er && er.st === 401) st.srv.err = 'session';
      if (er && er.code === 'pas_de_guilde') { st.srv.t = 0; charger(true) }
      if (er && (er.st === 404 || er.st === 405) && !er.msg) st.srv.err = 'absent';
      st.note = msgDe(er); st.noteBad = 1;
    }).then(() => { st.act = 0; try { _('sfx')('ui') } catch (e) { } redessiner() });
  }

  function membres() { const v = st.srv.v; return (v && v.guilde && Array.isArray(v.membres)) ? v.membres : [] }
  function moi() { const v = st.srv.v; return (v && v.moi) || { nom: monNom(), role: 'membre' } }

  /* ==================== IMAGE : BATAILLE DU RAID, OU BASTION ==================== */
  function frame(t, dt) {
    if (window.Guerre && Guerre.actif()) { st.hubBuilt = false; st.hubSig = ''; return Guerre.frame(t, dt); }   // la bataille du Raid : guilde_guerre.js
    return hubFrame(t, dt);
  }
  function updateHud() { }

  /* ==================== LANCEMENT : CAMPAGNE, RAID (BATAILLE PUIS BOSS) ==================== */
  /* force des ennemis selon le nombre de dragons alliés au départ : [vie, attaque]. Mesuré en combats automatiques
     (essais/guilde2/reseau/banc.py pour la Campagne, integration/banc_raid.py pour le Raid entier). Entre deux lignes : ligne droite ; au-delà : la dernière. */
  const FORCE = {
    camp: { 2: [.60, .75], 3: [.85, .95], 5: [1.3, 1.2] },
    raid: { 5: [.62, .84], 10: [1.32, 1.15] },
    chef: { r_volcan: [.9, .92], r_abysse: [1.13, 1.05], r_valkor: [.63, .54], r_glaciaris: [.65, .6], r_neant: [.64, .56], r_abysmalis: [.46, .345] },   // les six chefs n'ont pas la même force à vie égale
    chef3: { r_volcan: [.82, .92], r_abysse: [.84, .93], r_glaciaris: [1.25, 1.1], r_neant: [.67, .85] }   // v362, Cauchemar seulement : chaque boss reste tout juste battable par une très bonne équipe
  };
  function force(mode, n) {
    const T = FORCE[mode], K = Object.keys(T).map(Number).sort((a, b) => a - b); if (n <= K[0]) return T[K[0]]; if (n >= K[K.length - 1]) return T[K[K.length - 1]];
    let i = 0; while (K[i + 1] < n) i++; const f = (n - K[i]) / (K[i + 1] - K[i]); return [0, 1].map(j => +(T[K[i]][j] + (T[K[i + 1]][j] - T[K[i]][j]) * f).toFixed(3));
  }
  /* v362 (« les raids sont trop simples, rends-les 50 fois plus durs ») : jusqu'ici les ennemis ne suivaient que le NIVEAU de l'équipe, jamais son équipement.
     frappe, tient = ce que l'équipe gagne en dégâts et en résistance grâce à l'équipement et à la maîtrise (1 et 1 sans rien). Vie des ennemis × frappe^DUR[0], attaque × tient^DUR[1] :
     environ 50 fois la force d'avant pour une équipe au maximum, 6 fois pour une équipe moyenne, rien de plus pour des dragons sans équipement (mesures : essais/v362/raid/MESURES.md). Tous les joueurs d'un groupe ont les mêmes fiches (o.specs), donc les mêmes ennemis. */
  const DUR = [2.1, 1.15], SUITE = 5;   // SUITE : le boss joue au plus tard après 5 tours de dragons
  function puissance(specs) {
    let f = 0, t = 0; const n = Math.max(1, specs.length);
    specs.forEach(s => { const g = s.g || {}, m = (s.m || [1]).reduce((a, x) => a + (+x || 1), 0) / (s.m || [1]).length - 1; f += (1 + (+g.atk || 0) / 100) * (1 + m * .05); t += (1 + (+g.hp || 0) / 100) * (1 + (+g.def || 0) / 100) });
    return [f / n, t / n];
  }
  // [vie ×, attaque ×, soins et protections du boss ×] : ses soins se comptent en % de sa vie, donc ramenés à ce que l'équipe peut lui enlever (sinon Nihil se soignait plus vite qu'on ne le blessait)
  const durcit = specs => { const p = puissance(specs).map(x => Math.max(1, x)); return [Math.pow(p[0], DUR[0]), Math.pow(p[1], DUR[1]), Math.pow(p[0], 1 - DUR[0])].map(x => +x.toFixed(3)) };
  let phaseA = null, soloA = 0;                                           // phaseA : la bataille du Raid (1re phase) en cours

  /* le serveur annonce un combat : tout le monde le démarre, chef compris. revient = page rechargée ou combat quitté : on propose */
  function _combat(c, revient) {
    const d = c.d, R = GR(), g = R.D.g, noms = {}; g.pl.forEach(o => { noms[o.i] = o.n });
    c.noms = noms; c.places = String(d.o || '').split('.').map(Number).filter((p, i, l) => p >= 0 && p < 10 && l.indexOf(p) === i && noms[p] !== undefined);
    c.nb = c.places.length; if (revient) { c.parti = 1; c.lance = 1; if (R.D.moiP.fi !== c.run) R.pose({ ab: c.run, cr: null }); return }
    demarre(c);
  }
  function _retour() { const c = GR().D.c; if (!c || c.mort || c.fini || _paye(c)) return; c.parti = 0; demarre(c) }
  /* ferme cinématique, scène d'Histoire, ouverture et fenêtre d'achat, sans lancer ce qu'elles devaient lancer après */
  function degage() {
    const fais = z => { try { z() } catch (e) { console.warn('guilde : écran', e) } };
    fais(() => document.querySelectorAll('dialog,.cp-confirm').forEach(z => { if (z.open && z.close) z.close(); z.remove() }));
    fais(() => { const z = document.querySelectorAll('#abyss-opening button'); if (z.length) z[z.length - 1].click() });
    fais(() => { if (window.CineAAA && CineAAA.coupe) CineAAA.coupe() });
    fais(() => { if (window.VolcanCine && VolcanCine.isPlaying()) VolcanCine.stop(false) });
    /* fenêtres posées par-dessus le jeu, qu'un changement d'écran ne ferme pas : Mode Histoire, cadeau du jour, nouveau dragon, reliques, niveau gagné, énergie, lieu débloqué, boutique, butin, étoile */
    fais(() => { for (const s of ['#onb-hist-close', '#onb-daily-close', '#dd-ov .dd-skipall', '#dd-ov .dd-next', '#djrel-x', '.niv-ov', '#exSimOk', '.en2-ov', '.dbov', '.bs-ov']) { const z = document.querySelector(s); if (z) z.click() } const z = document.getElementById('sfx-shop-ov'); if (z) z.remove() });
    fais(() => { if (window.Butin && Butin.fermer) Butin.fermer() });
    fais(() => { if (window.Etoiles && Etoiles._finir) Etoiles._finir() });
    fais(() => { const H = window.Histoire && Histoire._H; if (H && H.on && H.o) { H.o.ensuite = () => { }; const z = document.querySelector('.hs .hs-skip'); if (z) z.click() } });
  }
  /* vrai pendant un combat de groupe (bataille du Raid comprise) : aucun autre combat ne doit prendre sa place */
  const pris = () => { const G = _('G'); return !!(phaseA && phaseA.c || G && G.gcoop && !G.over) };
  function demarre(c) {
    const d = c.d, R = GR(), ok = c.places.length > 0 && c.places.includes(c.moi); c.lance = 1;
    try {
      const S = _('S'), G = _('G'); if (window.TeamUI) TeamUI.fermer(); S.modal = null; degage();
      if (phaseA && phaseA.c !== c && !(d.k === 'boss')) arreteA();
      if (G && S.screen === 'battle') _('leave')('guilde'); else if (S.screen !== 'guilde') _('leave')('guilde');
      if (!ok) throw new Error('places');
      const specs = [].concat.apply([], c.places.map(p => R.lire(d['f' + p], 5, p))); if (!specs.length || specs.length > 10) throw new Error('dragons');
      R.pose({ cr: c.run, ab: null, fi: null, ok: null, dx: null, rq: null, sn: null, sp: null });
      const o = { c, specs, seed: d.s >>> 0 };
      if (d.k === 'camp') campagne(o, d.et | 0); else if (d.k === 'raid') bataille(o, d.ri | 0, d.ti | 0); else if (d.k === 'boss') { if (phaseA) { phaseA.dx = phaseA.dx || String(d.dx || ''); compteFoule(phaseA) } arreteA(); boss(o, d.ri | 0, d.ti | 0, String(d.dx || '')) } else throw new Error('phase');
    } catch (e) { console.error('guilde : lancement', e); c.parti = 1; R.pose({ cr: null, ab: c.run }); st.note = 'Ce combat n’a pas pu démarrer sur ton écran.'; st.noteBad = 1; try { _('render')() } catch (z) { } }
    R.maj();
  }
  function _coupe(c) {                                                    // groupe perdu (serveur relancé, exclu, combat fermé) : personne ne reste bloqué
    const G = _('G'); if (phaseA && phaseA.c === c) { phaseA.seul = 1; try { window.Guerre && Guerre.mene(true) } catch (e) { } return suiteRaid() }
    if (G && G.gcoop && G.gcoop.c === c && !G.over) finirSeul('Le groupe n’existe plus : tu termines ce combat seul, avec tous ses dragons.');
  }
  const gcoop = o => o.c ? { c: o.c, moi: o.c.moi, noms: o.c.noms, nb: o.c.nb, rang: -1, depuis: Date.now(), choix: 0 } : null;
  const noms = o => o.c ? o.c.places.map(p => _('esc')(o.c.noms[p])).join(', ') : '';
  const moyenne = s => s.reduce((a, x) => a + x.l, 0) / Math.max(1, s.length);
  function engage(o, waves, env, titre, plus) {
    _('beginBattle')('solo', [o.specs, waves[0]], env, ['Toi', titre], Object.assign({ gcoop: gcoop(o), gi: 0, rnd: hasard(o.seed), waves, wave: 0, stage: 0 }, plus));
    const G = _('G'); G.units.forEach((u, i) => { if (u.team === 0 && o.specs[i]) u.gOwn = o.specs[i].gOwn | 0 }); return G;
  }
  function annonce(a, b) { if (!_('V')) return; const g = _('G'); setTimeout(() => { if (_('G') === g) _('banner')(a, 1, b) }, 450) }

  /* ---------- Campagne : de 2 à 5 joueurs, 5 dragons en tout ---------- */
  function findCampStage(stageId) {
    for (const ch of CAMP_COOP) for (const s of ch.stages) if (s.id === stageId) return { ch, stg: s };
    return null;
  }
  function campagne(o, stageId) {
    const f = findCampStage(stageId); if (!f) throw new Error('étape'); const { ch, stg } = f, byId = _('byId'), n = o.specs.length, fo = force('camp', n);
    const foeLv = Math.max(4, Math.max(5, Math.round(moyenne(o.specs))) + stg.lvOff);
    const waves = stg.waves.map(w => w.map((x, i) => {
      const y = typeof x === 'string' ? { id: byId(x) ? x : 'orque', l: foeLv, s: Math.min(4, ch.ch), k: i } : Object.assign({ l: foeLv + 2, s: ch.ch + 1, k: 900 + i }, x);
      y.hx = +((y.hx || 1) * fo[0]).toFixed(3); y.ax = +((y.ax || 1) * fo[1]).toFixed(3); return y;
    }));
    const caps = waves.map((w, i) => i === waves.length - 1 && stg.boss ? stg.n : `Vague ${i + 1}`);
    const G = engage(o, waves, ch.env, 'La Brume', { kind: 'gcamp', xd: { ch, stg, caps } });
    G.log = [`<b>Campagne de guilde, étape ${stg.id} : ${stg.n}</b> (${n} dragons${o.c ? ', avec ' + noms(o) : ''}).`];
    annonce(`ÉTAPE ${stg.id} · ${stg.n}`, ch.title.replace(' — ', ' · ')); _('render')();
  }

  /* ---------- Raid, 1re phase : la bataille (window.Guerre). Même calcul partout ; seul le chef publie le résultat ---------- */
  const niveauRaid = (o, tier) => Math.max(5, Math.max(6, Math.round(moyenne(o.specs))) + tier.lvOff);
  function bataille(o, ri, ti) {
    const def = RAIDS[ri], tier = TIERS[ti]; if (!def || !tier) throw new Error('raid'); arreteA();
    const niveau = niveauRaid(o, tier), P = o.c ? o.c.places : [0], moi = o.c ? o.c.moi : 0; const A = phaseA = { c: o.c || null, solo: !o.c, seul: !o.c, o, ri, ti, dx: '', t: Date.now(), m3: ensureSave().m3 | 0 };
    st.raidIdx = ri; st.tierIdx = ti; st.tab = 'raid'; if (marque(ensureSave(), o.c ? 'l' + cleDe(o.c) : '')) prog('m1', 1); _('save')();
    const fin = dx => { if (phaseA !== A || A.dx) return; A.dx = String(dx || ''); if (!A.solo) GR().pose({ dx: o.c.run + ':' + A.dx }); suiteRaid() };
    if (window.Guerre && Guerre.lancer) {
      Guerre.lancer({ raid: def, tier, raidIdx: ri, tierIdx: ti, seed: o.seed, niveau, chefIci: !o.c || GR().D.g.chef === moi,
        joueurs: P.map(p => ({ nom: o.c ? o.c.noms[p] : (monNom() || 'Toi'), moi: p === moi, dragons: o.specs.filter(x => (x.gOwn | 0) === p) })), fin, quitter: () => { if (phaseA === A) { arreteA(); _('render')() } } });
      _('render')();
    } else setTimeout(() => fin(dxDefaut(o, niveau)), 60);                // sans la bataille : on passe droit au boss
  }
  function dxDefaut(o, lv) { const r = hasard(o.seed); return `${lv}|${o.specs.length}|` + o.specs.map((s, i) => `${i}~${Math.round(65 + r() * 30)}~${Math.round(20 + r() * 40)}`).join(',') }
  function arreteA() { if (!phaseA) return; if (phaseA.c) GR().pose({ gw: null }); phaseA = null; try { if (window.Guerre && Guerre.arreter && Guerre.actif()) Guerre.arreter() } catch (e) { console.error('Guerre', e) } }
  /* le résultat de la bataille est là : le chef lance le boss pour tous ; seul (ou groupe perdu), je le lance ici */
  function suiteRaid() {
    const A = phaseA; if (!A) return; const R = GR();
    if (A.solo || A.seul) { if (A.dx && !A.parti) { A.parti = 1; compteFoule(A); arreteA(); bossDe(A) } return }
    if (A.dx && R.L.lien !== 'ok') { A.att = A.att || Date.now(); if (Date.now() - Math.max(A.att, R.L.coupe || 0) > REGL.seul) { A.c.seulA = 1; return _coupe(A.c) } }
    const g = R.D.g;
    // Un lien encore ouvert peut masquer un chef figé ou une transition jamais confirmée.
    // Laisser le temps au chef de finir sa bataille tant que son compteur avance.
    if (A.dx) {
      const horloge = g && g.chef !== g.moi ? String((R.D.p[g.chef] || {}).gw || '').split(':')[1] : '';
      if (!A.attBoss || horloge !== A.horloge) { A.attBoss = Date.now(); A.horloge = horloge }
      if (Date.now() - A.attBoss > 2 * REGL.seul) { A.c.seulA = 1; return _coupe(A.c) }
    }
    if (!g || g.moi !== g.chef || A.envoi && Date.now() - A.envoi < 5000) return; let dx = A.dx;
    if (!dx && (document.hidden || Date.now() - A.t > 240000)) for (const i in R.D.p) { const s = String(R.D.p[i].dx || ''), k = s.indexOf(':'); if (k > 0 && +s.slice(0, k) === A.c.run) { dx = s.slice(k + 1); break } }   // ma page est cachée : le résultat d'un allié (même calcul)
    if (!dx) return; A.envoi = Date.now(); A.c.suite = 0;
    R.phase(A.c, Object.assign({}, A.c.d, { k: 'boss', s: (A.o.seed ^ 0x5a5a5a) >>> 0, dx }));
  }
  function compteFoule(A) {
    const gm = ensureSave(), l = String(A.dx).split('|')[2];
    if (!l || (gm.m3 | 0) !== A.m3 || !marque(gm, A.c ? 'f' + cleDe(A.c) : '')) return;
    prog('m3', RAIDS[A.ri].waves.reduce((a, w) => a + w.length, 0) + TIERS[A.ti].p1Extra);
    _('save')();
  }
  function bossDe(A) { boss(Object.assign({}, A.o, { seed: (A.o.seed ^ 0x5a5a5a) >>> 0 }), A.ri, A.ti, A.dx); if (A.c) finirSeul('Le groupe ne répond plus : tu termines ce Raid seul, avec tous ses dragons.') }

  /* ---------- Raid, 2e phase : le boss ---------- */
  // résultat de la bataille : « niveau|total|rang~pv%~énergie,… » (rang dans la liste de tous les dragons mis bout à bout)
  function boss(o, ri, ti, dx) {
    const def = RAIDS[ri], tier = TIERS[ti]; if (!def || !tier) throw new Error('raid'); const byId = _('byId'), p = String(dx).split('|'), vus = {};
    const lv = Math.max(5, Math.min(120, +p[0] || niveauRaid(o, tier))), total = o.specs.length, fc = FORCE.chef[def.id] || [1, 1], du = durcit(o.specs), f3 = tier.id === 3 && FORCE.chef3[def.id] || [1, 1], fo = force('raid', total).map((f, i) => f * fc[i] * f3[i] * du[i]);
    st.raidIdx = ri; st.tierIdx = ti; st.tab = 'raid'; st.hubBuilt = false;
    const specs = String(p[2] || '').split(',').map(e => { const a = e.split('~'), i = /^\d+$/.test(a[0]) ? +a[0] : -1, b = o.specs[i]; if (!b || vus[i]) return null; vus[i] = 1; return Object.assign({}, b, { hp0: Math.max(.15, Math.min(1, (+a[1] || 100) / 100)), en0: Math.max(0, Math.min(100, +a[2] || 0)) }) }).filter(Boolean);
    if (!specs.length) {
      const miens = o.specs.filter(s => !o.c || (s.gOwn | 0) === o.c.moi).length;
      st.note = `Raid perdu avant ${def.bossName.split(' · ')[0]} · Aucun survivant sur ${total}${o.c ? ' · Tes dragons 0/' + miens : ''}. Essaie l’ordre Tenir pour protéger la ligne.`; st.noteBad = 1;
      if (o.c) { o.c.parti = 1; GR().pose({ fi: o.c.run, cr: null }) } if (soloA) { soloA = 0; GR() && GR().seul(0) } return _('render')();
    }
    const gardes = (def.bossGuards || ['chevalier', 'mage']).filter(id => !!byId(id)).map((id, i) => ({
      id, l: Math.max(8, lv - 1), ch: true, hx: +((1.25 + tier.id * .3) * fo[0]).toFixed(2), ax: +(tier.bossAtk * .72 * fo[1]).toFixed(2), k: 950 + i
    }));
    const vague = [{ id: def.boss, l: lv + 3, giant: true, gh: +(tier.bossGh * 1.25 * fo[0]).toFixed(2), ax: +(tier.bossAtk * 1.08 * fo[1]).toFixed(2), k: 999 }].concat(gardes);
    const G = engage(Object.assign({}, o, { specs }), [vague], window.Champ && Champ.salle ? 'guerre#' + def.id : def.env, def.bossName.split(' · ')[0], { kind: 'raid', xd: { def, tier, totalInit: total, startSurv: specs.length, bossTurns: 0 } });
    G.xd.effectifs = o.specs.map(s => s.gOwn | 0); G.units.forEach(u => { if (u.team === 1 && u.giant) u.soinK = du[2] });
    G.log = [`<b>${def.technique}</b> · ${def.conseil}`, `<b>${def.bossName}</b> (${tier.name}). ${specs.length} dragons sur ${total} ont survécu à la bataille${o.c ? ', avec ' + noms(o) : ''}. Butin dès 10 % de dégâts. Pour vaincre, éliminez aussi les gardes.`];
    annonce(def.bossName.split(' · ')[0].toUpperCase(), `${tier.name} · ${specs.length} dragons`); _('render')();
  }
  /* Raid seul : mes dragons, aucun réseau, aucun allié inventé */
  function raidSeul(c) {
    const specs = mesSpecs(Groupe.quota('raid', 1)[0]); if (!specs.length) { st.note = 'Choisis au moins un dragon.'; st.noteBad = 1; return _('render')() }
    soloA = 1; if (GR()) GR().seul(1);
    bataille({ c: null, specs, seed: (Math.random() * 1e9) | 0 }, c ? c.raid : st.raidIdx, c ? c.tier : st.tierIdx);
  }

  /* ==================== FIN DE COMBAT : BUTIN ==================== */
  function bossPct(G) {
    if (!G || !G.units) return 0;
    const boss = G.units.find(u => u.team === 1 && u.giant) || G.units.find(u => u.team === 1);
    if (!boss || !boss.max) return G.winner === 0 ? 100 : 0;
    if (boss.dead || boss.hp <= 0) return G.winner === 0 ? 100 : 99;
    return Math.min(99, Math.max(0, Math.round((1 - boss.hp / boss.max) * 100)));
  }

  // L'aperçu utilise le groupe actuel, le versement utilise l'effectif au départ.
  const multiplicateur = n => window.Groupe && Groupe.BONUS[n] || 1;
  // Verser seulement la différence des paliers. Arrondir les deux bornes
  // séparément donne le même total pour une victoire directe ou progressive.
  function primeRaid(def, tier, avant, apres, coopMul) {
    const borne = pct => PCT_TIERS.find(p => pct >= p.min)?.mul || 0;
    const gain = base => Math.max(0, Math.round(base * borne(apres)) - Math.round(base * borne(avant)));
    return {
      medal: gain(def.rew.medal * .25 * tier.rewMul * coopMul),
      tokens: gain(110 * tier.rewMul * coopMul)
    };
  }
  function butinCamp(stg, first, coopMul, goldPct, compte) {
    if (!compte && !first && !Economie.reprises(_('SV'),'gcamp')) return {entr:1,gold:0,pearl:0,steel:0,medal:0,tokens:0,chest:0};
    const k = (first ? 1 : 0.45) * coopMul;
    return {
      gold: Math.round((stg.rew.gold || 0) * k * (1 + goldPct / 100)), pearl: Math.round((stg.rew.pearl || 0) * k),
      steel: Math.round((stg.rew.steel || 0) * k), medal: first ? Math.round((stg.rew.medal || 0) * k / 3) : 0,
      tokens: first ? Math.round(95 * coopMul) : 0, chest: first && stg.rew.chest ? 1 : 0
    };
  }

  function fin(win) {
    const G = _('G'), SV = _('SV'), gm = ensureSave();
    if (!G || G.rew || (G.kind !== 'gcamp' && G.kind !== 'raid')) return;
    SV.chests = SV.chests || {};
    const cle = G.gcoop ? cleDe(G.gcoop.c) : '', payer = () => marque(gm, cle && 'b' + cle);
    if (cle && gm.px.includes('b' + cle)) { G.rew = { deja: 1, win: !!win }; return }
    const coopMul = multiplicateur(G.gcoop ? G.gcoop.nb : 1), bonus = Math.round((coopMul - 1) * 100);   // joueurs présents au départ
    const glv = gldLvlInfo(gm.gxp);
    const goldMul = 1 + glv.goldPct / 100;
    if (G.kind === 'gcamp') {
      const { stg } = G.xd;
      if (win) {
        const first = !gm.cw.includes(stg.id), plein = !window.Limites || Limites.prend('gcamp', first); payer();   // plein : faux = entraînement (limites.js)
        const rw = {
          gcamp: 1, first, stageId: stg.id, title: stg.n, bonus,
          ...(plein ? butinCamp(stg, first, coopMul, glv.goldPct, 1) : { gold: 0, pearl: 0, steel: 0, medal: 0, tokens: 0, chest: 0, entr: 1 })
        };
        SV.gold += rw.gold; SV.pearl += rw.pearl; SV.steel += rw.steel; SV.medal = (SV.medal | 0) + rw.medal;
        gm.tokens = (gm.tokens | 0) + rw.tokens; gm.gxp = (gm.gxp | 0) + (first ? 65 : 0);
        if (rw.chest) SV.chests.or = (SV.chests.or | 0) + 1;
        if (first) gm.cw.push(stg.id);
        // Une aide en avance compte pour cette étape uniquement. Rejoindre la suite
        // déjà gagnée devient possible quand le dernier trou est comblé.
        while (gm.cw.includes(gm.camp + 1)) gm.camp++;
        gm.cwc = gm.camp;
        rw.nextStage = first && gm.camp >= stg.id ? gm.camp + 1 : stg.id + 1;
        prog('m4', 1);
        G.rew = rw;
      } else {
        G.rew = { gcamp: 1, lost: true, stageId: stg.id, title: stg.n };
      }
      _('save')();
      return;
    }

    const { def, tier, totalInit } = G.xd;
    const pct = win ? 100 : bossPct(G);
    const deadNow = G.units.filter(u => u.team === 0 && u.dead).length + (totalInit - G.xd.startSurv);
    const key = def.id + '_t' + tier.id;
    const prevBest = gm.best[key] | 0;
    if (pct > prevBest) gm.best[key] = pct;

    const pal = PCT_TIERS.find(p => pct >= p.min) || null;
    if (pct >= 25) prog('m2', 1);

    if (pal) {
      payer();
      // Chaque tranche du record est payée une seule fois par boss et difficulté.
      const avant=PCT_TIERS.find(p=>prevBest>=p.min);
      const gain=Math.max(0,pal.mul-(avant?.mul||0));
      // v336 : un nouveau palier est toujours payé ; sinon une reprise donne 20 % des ressources, un nombre de fois par jour (limites.js), et chaque joueur du groupe a son propre compteur.
      const plein = !window.Limites || Limites.prend('raid', gain > 0), m = plein ? tier.rewMul * (gain || pal.mul * .2) * coopMul : 0;
      const {medal,tokens:toks}=primeRaid(def,tier,prevBest,pct,coopMul);
      const rw = {
        raid: 1, win: !!win, pct, prevBest, newRec: pct > prevBest, bonus, neuf: gain > 0, entr: plein ? 0 : 1,
        pal, deadNow, totalInit, tierName: tier.name, bossName: def.bossName,
        gold: Math.round(def.rew.gold * m * goldMul), pearl: Math.round(def.rew.pearl * m),
        medal, steel: Math.round(def.rew.steel * m),
        tokens: toks,
        gear: pal.gear && !avant?.gear ? _('rollGear')(tier.gearTier, [11, 10]) : null,
        chest: pal.chest && !avant?.chest ? 1 : 0
      };
      SV.gold += rw.gold; SV.pearl += rw.pearl; SV.medal = (SV.medal | 0) + rw.medal; SV.steel += rw.steel;
      gm.tokens = (gm.tokens | 0) + toks; gm.gxp = (gm.gxp | 0) + Math.round(50 * tier.rewMul * gain);
      if (rw.chest) SV.chests.or = (SV.chests.or | 0) + 1;
      const morceaux=Math.max(0,pal.craft-(avant?.craft||0));
      if (morceaux && window.Rangs && Rangs.coffreLoot) {
        const mo = {}; for (let i = 0; i < morceaux; i++) (Rangs.coffreLoot(pct >= 75 ? 'legende' : 'or') || []).forEach(p => { (mo[p.p] = mo[p.p] || { p: p.p, nom: p.nom, n: 0 }).n += p.n });
        rw.mo = Object.values(mo);
      }
      const accomplis=RAIDS.filter(r=>(gm.best[r.id+'_t'+tier.id]||0)>=100).length;
      rw.bilan=accomplis+'/'+RAIDS.length+' boss vaincus · '+(gain?'Nouveau palier':!plein?'Entraînement sans butin':'Reprise · 20 % des ressources ordinaires');
      if(win&&prevBest<100&&accomplis===RAIDS.length){
        SV.chests.magique=(SV.chests.magique||0)+1;
        rw.bilan+=' · Série complète · +1 coffre mythique';
      }
      G.rew = rw;
    } else {
      G.rew = { raid: 1, win: false, lost: true, pct, prevBest, deadNow, totalInit, tierName: tier.name, bossName: def.bossName };
    }
    _('save')();
  }

  // Superpose le mouvement du boss à la chute commune, sans minuterie ni état de jeu supplémentaire.
  function chute3D(G, u, p, e) {
    if (!u.dead || u.team !== 1 || !u.m || !G.xd || !G.xd.def) return;
    const m = u.m, o = m.inner, arc = Math.sin(Math.PI * p), h = m.size * arc;
    switch (G.xd.def.id) {
      case 'r_volcan':
        // Effondrement par à-coups, le poids du colosse écrase ses appuis.
        o.position.y += h * (.12 * Math.abs(Math.sin(p * 15)) - .19);
        o.rotation.z += .11 * arc * Math.sin(24 * p);
        break;
      case 'r_abysse':
        // La vague le soulève et le renverse de l'autre côté.
        o.position.y += .76 * h;
        o.rotation.z = -1.44 * e - .46 * arc;
        break;
      case 'r_valkor':
        o.position.y += h * .48;
        o.rotation.z += Math.PI * 2 * p * p;
        m.armL.rotation.x -= arc * 1.4;
        m.armR.rotation.x -= arc * 1.4;
        break;
      case 'r_glaciaris': {
        // Immobilité puis rupture soudaine de la glace.
        const rupture = Math.max(0, (p - .67) / .33);
        o.rotation.z = arc * .042 * Math.sin(p * 52) + 1.42 * rupture * rupture;
        break;
      }
      case 'r_neant':
        // La silhouette se contracte en spirale.
        o.rotation.z -= Math.PI * 2 * e;
        o.scale.setScalar(1 - .86 * e);
        break;
      case 'r_abysmalis':
        // Dernier déploiement des ailes, puis chute sur les genoux.
        m.wingR.rotation.z += .95 * arc;
        m.wingL.rotation.z = -m.wingR.rotation.z;
        m.head.rotation.x -= .8 * arc;
        o.position.y += .4 * h * Math.cos(Math.PI * p);
        o.rotation.z *= e;
        break;
    }
  }

  function bilanRaid(G) {
    const { effectifs, startSurv, totalInit, bossTurns } = G.xd, N = G.gcoop;
    const equipe = G.units.filter(u => u.team === 0);
    const places = N ? N.c.places : [0];
    const lignes = places.map(p => {
      const miens = equipe.filter(u => !N || u.gOwn === p);
      const nom = !N || p === N.moi ? 'Toi' : _('esc')(N.noms[p]);
      const debut = effectifs ? effectifs.filter(i => !N || i === p).length : miens.length;
      const actifs = miens.filter(u => !u.dead).length;
      return `<tr><th scope="row">${nom}</th><td>${debut}</td><td>${miens.length}</td><td>${actifs}</td><td>${miens.reduce((s,u) => s + (u.toursRaid|0), 0)}</td></tr>`;
    });
    const morts = G.units.filter(u => u.team === 1 && !u.giant && u.dead).length;
    return `<table class="gr-bilan"><caption>${startSurv}/${totalInit} au combat final · ${morts} garde${morts === 1 ? '' : 's'} à terre · ${bossTurns} tour${bossTurns === 1 ? '' : 's'} du boss</caption>
      <thead><tr><th>Équipe</th><th>Départ</th><th>Boss</th><th>Fin</th><th>Tours finis</th></tr></thead><tbody>${lignes.join('')}</tbody></table>`;
  }

  function finBox() {
    const G = _('G'), r = G.rew || {}, esc = _('esc'), gr = GR() && GR().D.g;
    const next = r.gcamp && !r.lost && (r.nextStage || r.stageId + 1) <= etapeMax() && (!gr || gr.moi === gr.chef);
    const bas = `<div class="rowb">${next ? `<button class="btn big" data-x="gld:suivant">Suivant · Étape ${r.nextStage || r.stageId + 1}</button>` : ''}<button class="btn ${next?'ghost':'big'}" data-go="guilde">${gr ? 'Retour au groupe' : 'Retour à la guilde'}</button><button class="btn ghost" data-go="home">Accueil</button></div>`;
    const bonus = r.bonus && !r.entr ? ` · <b style="color:#7cf2a3">Bonus de groupe +${r.bonus} %</b>` : '';
    const jet = r.tokens ? `<div class="lt new"><span style="width:36px;display:grid;place-items:center">${GICO.tok.replace('<img ', '<img style="width:36px;height:36px;vertical-align:0" ')}</span><span><b>+${r.tokens} jetons de guilde</b><small>Pour la Boutique de guilde</small></span></div>` : '';
    const nm = (r.mo || []).reduce((a, p) => a + p.n, 0), mor = nm ? `<div class="lt new"><span style="flex:none;width:36px;display:grid;place-items:center">${Rangs.ico(r.mo[0].p, 34)}</span><span><b>+${nm} ${nm > 1 ? 'morceaux' : 'morceau'}</b><small>${r.mo.map(p => `${esc(p.nom)} ×${p.n}`).join(' · ')}</small></span></div>` : '';
    const limite = window.Limites ? Limites.ligne(G) : '';
    const cof = s => r.chest ? `<div class="lt new"><span class="chest sm" style="--c:#ffd166"><i></i></span><span><b>1 coffre d’or</b><small>${s}</small></span></div>` : '';
    const butin = jet + (r.gold ? _('curLt')(r.gold, '', 'or') : '') + (r.pearl ? _('curLt')(r.pearl, 'pe', 'perles', .1) : '') + (r.medal ? _('curLt')(r.medal, 'md', 'médailles', .15) : '') + (r.steel ? _('curLt')(r.steel, 'st', 'acier', .2) : '');
    if (r.deja) return `<div class="endbox t${r.win ? 0 : 1}"><h2>Combat terminé</h2><p>Tu as déjà reçu le butin de ce combat.</p>${bas}</div>`;
    if (r.gcamp) {
      if (r.lost) return `<div class="endbox t1"><h2>Étape ${r.stageId} perdue</h2><p>${esc(r.title.replace(/^Boss( Final)? : /, ''))} tient toujours. Changez d’équipe selon les éléments adverses, ou renforcez vos dragons.</p>${bas}</div>`;
      return `<div class="endbox t0"><h2>Étape ${r.stageId} gagnée</h2><p class="story">${esc(r.title)}${r.first ? ' · première victoire' : r.entr ? ' · entraînement sans butin' : ' · jetons et médailles déjà reçus'}${bonus}</p><div class="loot hloot">${butin}${cof('Boss du chapitre')}</div>${limite}${bas}</div>`;
    }
    const perdus = `${r.deadNow} dragon${r.deadNow > 1 ? 's' : ''} perdu${r.deadNow > 1 ? 's' : ''} sur ${r.totalInit}`;
    const def = G.xd.def, bilan = bilanRaid(G);
    if (!r.pal) return `<div class="endbox t1"><h2>Raid perdu</h2><p>${esc(r.bossName)} (${esc(r.tierName)}) n’a perdu que ${r.pct} % de sa vie. Le butin commence à <b>10 %</b> (${perdus}).</p>${bilan}<p>${def.conseil}</p>${bas}</div>`;
    const scene = r.win ? `<div class="raid-finale gr-victoire" style="--raid:url(img/guilde/${def.id}.webp);--teinte:${def.teinte};--chute:gr_${def.id}"><i aria-hidden="true">${_('pic')(_('byId')(def.boss))}</i><strong>${esc(r.bossName)}</strong><span>${def.chute}</span></div>` : '';
    const garde = !r.win && G.units.some(u => u.team === 1 && u.giant && u.dead);
    return `<div class="endbox t0">${scene}<h2>${r.win ? 'Boss vaincu' : `Raid terminé · ${r.pct} %`}</h2><p class="story"><b style="color:${r.pal.col}">${r.pal.name}</b> · ${esc(r.tierName)} · ${perdus}${r.newRec ? ' · <b>nouveau record</b>' : ''}${bonus}</p>${limite}${garde ? '<p>Les gardes ont tenu. Éliminez-les aussi pour atteindre 100 %.</p>' : ''}${bilan}<p class="rew">${r.bilan||''}</p><div class="loot hloot">${butin}${r.gear ? _('gearLt')(r.gear, .25) : ''}${mor}${cof('Boss vaincu')}</div>${bas}</div>`;
  }

  function decoreCombat(html, G) {
    if (!G || (G.kind !== 'raid' && G.kind !== 'gcamp') || G.over) return html;
    let extra = '';
    if (G.kind === 'raid' && G.xd && G.xd.tier) {
      const pct = bossPct(G);
      const pal = PCT_TIERS.find(p => pct >= p.min);
      const marks = [10, 25, 50, 75, 100].map(m => `<span class="${pct >= m ? 'hit' : ''}">${m} %</span>`).join('');
      const def = G.xd.def, chef = G.units.find(x => x.giant && x.team === 1 && !x.dead);
      const delai = def.cycle ? ' · ' + (def.cycle - G.xd.bossTurns % def.cycle) + ' t' : '';
      const alerte = !chef ? 'Finissez les gardes' : chef.sceauRaid ? 'Sceau utilisé' : def.technique + delai;
      extra += `<div class="gld-bossbar">
        <div class="gld-bb-top"><b style="color:${def.teinte}">${alerte}</b><em>${pct} % · ${pal ? pal.name : window.Limites && Limites.reste('raid') < 1 && (ensureSave().best[G.xd.def.id + '_t' + G.xd.tier.id] | 0) >= 10 ? 'entraînement' : 'butin dès 10 %'}</em></div>
        <div class="gld-bb-track"><div class="gld-bb-fill" style="width:${pct}%"></div></div>
        <div class="gld-bb-marks">${marks}</div>
      </div>`;
    }
    if (enReseau(G)) { const t = pastille(G); extra += `<div id="gld-tour" class="gld-turn-banner bas" role="status"${t ? '' : ' style="display:none"'}>${t}</div>` }
    return html + extra;
  }

  function riteRaid(G, boss, u) {
    const { def, bossTurns } = G.xd;
    const gardes = G.units.filter(x => x.team === 1 && x !== boss && !x.dead).length;
    if (def.id === 'r_abysmalis') {
      if (boss.sceauRaid || boss.hp * 2 > boss.max) return;
      boss.sceauRaid = 1;
      boss.sh += Math.round(boss.max * .05 * gardes);
      _('pop')(boss, gardes ? '+' + gardes * 5 + ' % BOUCLIER' : 'SCEAU BRISÉ', 'buff');
      return;
    }
    if (u !== boss || (def.cycle && bossTurns % def.cycle)) return;
    const dragons = G.units.filter(x => !x.team && !x.dead);
    if (!dragons.length) return;
    switch (def.id) {
      case 'r_volcan':
        for (const d of dragons) {
          // La lave respecte le bouclier et laisse au moins 1 PV, sans court-circuiter les règles de mort.
          const brut = Math.round(d.max * .06), absorbe = Math.min(d.sh, brut);
          d.sh -= absorbe;
          const perte = Math.min(d.hp - 1, brut - absorbe);
          d.hp -= perte;
          if (perte) _('pop')(d, '−' + perte, 'dmg');
        }
        break;
      case 'r_abysse': {
        const vol = dragons.reduce((s, d) => { const n = Math.min(d.en, 15); d.en -= n; return s + n }, 0);
        boss.en = Math.min(100, boss.en + vol);
        break;
      }
      case 'r_valkor': {
        const soin = Math.min(boss.max - boss.hp, Math.round(boss.max * gardes / 100));
        if (!soin) return;
        boss.hp += soin;
        _('pop')(boss, '+' + soin, 'heal');
        break;
      }
      case 'r_glaciaris': {
        const cible = dragons.reduce((a, b) => a.tm >= b.tm ? a : b);
        cible.tm = Math.max(0, cible.tm - 35);
        _('pop')(cible, 'GIVRE', 'debuff');
        break;
      }
      case 'r_neant':
        dragons.forEach(d => { d.sh = 0 });
        break;
      default: return;
    }
    _('log')(`<b>${def.technique}</b> · ${def.conseil}`);
    _('pop')(boss, def.technique.toUpperCase(), 'info');
  }

  function onBossEndTurn(u) {
    const G = _('G');
    if (!G || G.kind !== 'raid' || !u || G.over) return;
    if (!u.team) u.toursRaid = (u.toursRaid | 0) + 1;
    const boss = G.units.find(x => x.team === 1 && x.giant && !x.dead);
    if (!boss) return;
    if (u === boss) G.xd.bossTurns = (G.xd.bossTurns | 0) + 1;
    riteRaid(G, boss, u);
    // le boss gagne 10 de jauge de tour après chaque tour d'un dragon allié : il joue autant que l'équipe est nombreuse
    if (u === boss) boss.suite = 0;
    if (u.team === 0) {
      // v362 : sans cette limite, une équipe bien choisie jouait 44 tours de suite et le boss aucun
      boss.suite = (boss.suite | 0) + 1;
      boss.tm = boss.suite >= SUITE ? 999 : Math.min(98, (boss.tm || 0) + 10);
      return;
    }
    if (u !== boss) return;
    if (G.xd.bossTurns % 4 === 0) {
      const step = (G.xd.tier && G.xd.tier.rageStep) || 0.15;
      u.atk *= (1 + step);
      u.en = Math.min(100, u.en + 40);
      try {
        _('pop')(u, `FUREUR +${Math.round(step * 100)} % ATQ`, 'debuff');
        _('log')(`<b>Fureur !</b> ${u.tpl.name} gagne +${Math.round(step * 100)} % d’ATQ et 40 d’énergie.`);
      } catch (e) { }
    }
  }

  /* ==================== ÉQUIPE, ÉCRAN, BOUTONS ==================== */
  const jjmm = sec => { try { const d = new Date((+sec || 0) * 1000); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) } catch (e) { return '?' } };


  /* mes dragons : cinq gardés dans l'ordre ; en groupe seuls les premiers jouent (quota de ma place) */
  const monQuota = () => { const R = GR(), g = R && R.D.g; return g ? R.quotaDe(g, g.moi) : 5 };
  function appliquerEquipe(chosen) {
    const gm = ensureSave(), SV = _('SV'), byId = _('byId'), n = monQuota();
    const bon = (chosen || []).filter((id, i, l) => SV.owned[id] && byId(id) && l.indexOf(id) === i).slice(0, n);
    if (!bon.length) return;
    gm.t = n < 5 ? bon.concat(gm.t.filter(id => !bon.includes(id))).slice(0, 5) : bon;
    st.hubSig = '';
    _('save')();
    if (window.Groupe) Groupe._.equipe();
    try { _('sfx')('ui'); } catch (e) { }
    _('render')();
  }
  function ouvrirEquipe() {
    const gm = ensureSave(), n = monQuota(); if (!window.TeamUI) return;
    TeamUI.ouvrir({ title: n < 5 ? (n > 1 ? `Tes ${n} dragons dans ce groupe` : 'Ton dragon dans ce groupe') : 'Mon équipe de Guilde', list: gm.t.slice(0, n), max: n, onApply: appliquerEquipe });
  }
  /* ce que le groupe demande à cet écran */
  const etapeMax = () => Math.min(CAMP_COOP.reduce((a, c) => a + c.stages.length, 0), (ensureSave().camp | 0) + 1);
  const _cible = mode => mode === 'raid' ? { raid: st.raidIdx | 0, tier: st.tierIdx | 0 } : { etape: Math.max(1, Math.min(etapeMax(), st.campSel || etapeMax())) };
  function _ouvre(mode) { st.tab = mode === 'raid' ? 'raid' : 'camp'; try { if (window.TeamUI) TeamUI.fermer() } catch (e) { } _('S').modal = null; degage(); _('leave')('guilde') }
  const regles = () => [FORCE, CAMP_COOP, TIERS, DUR, SUITE, RAIDS.map(r => [r.id, r.boss, r.bossGuards, r.waves, r.technique, r.cycle])];


  function vue() {
    if (window.Guerre && Guerre.actif()) return Guerre.vue();

    const SV = _('SV'), esc = _('esc'), pic = _('pic'), byId = _('byId'), GE = window.GuildeEcrans;
    if (!GE) return '<div style="position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,88%);padding:18px 20px;border-radius:14px;background:rgba(18,14,34,.92);border:1px solid rgba(255,255,255,.18);pointer-events:auto"><h3 style="margin:0 0 6px">La Guilde n’a pas fini de se charger</h3><p style="margin:0 0 12px">Vérifie ta connexion, puis recharge la page.</p><button class="btn big" data-go="home">Accueil</button></div>';
    GE.avantVue();
    verifierQui();
    const rend = h => {
      if (!st.carte) { const i = st.carte = new Image(); i.fetchPriority = 'high'; i.src = 'img/guilde/carte.webp' }
      h = h.replace(/<img (?!fetch)/g, '<img fetchpriority="high" '); if (!st.poll) st.html = h; return h;
    };
    if (!enLigne()) return rend(GE.horsLigne());
    if (!st.poll || Date.now() - st.srv.t > 90000) charger(false);
    const v = st.srv.v;
    if (v === undefined) return rend(GE.attente(st.srv.err, st.srv.busy));
    if (!v.guilde) return rend(GE.sansGuilde());
    const gm = ensureSave();
    let panelHtml = '';
    if (st.tab === 'hub') {
      panelHtml = GE.bastion();
    } else if (st.tab === 'camp') {
      panelHtml = GE.campagne();
    } else if (st.tab === 'raid') {
      panelHtml = GE.raid();
    } else if (st.tab === 'shop') {
      panelHtml = GE.tresor();
    } else {
      panelHtml = GE.membres();
    }
    return rend(GE.cadre(panelHtml));
  }

  function copier(t) {
    const ok = () => { st.note = `Code ${t} copié !`; st.noteBad = 0; _('render')() };
    const secours = () => {
      try {
        const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(ta); ta.select(); const r = document.execCommand('copy'); ta.remove();
        if (r) return ok();
      } catch (e) { }
      st.note = `Code : ${t}`; st.noteBad = 0; _('render')();
    };
    try { if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t).then(ok, secours) } catch (e) { }
    secours();
  }

  function x(a, b) {
    const SV = _('SV');
    if (a === 'suivant') {
      const G = _('G'), r = G && G.rew, gr = GR() && GR().D.g;
      if (!r || !r.gcamp || r.lost || (r.nextStage || r.stageId + 1) > etapeMax() || (gr && gr.moi !== gr.chef)) return;
      st.campSel = r.nextStage || r.stageId + 1;
      if (gr) {
        const net = GR();
        if (gr.cb && G.gcoop && net.D.c === G.gcoop.c) {
          net.pose({ fi: G.gcoop.c.run });
          net.finit(G.gcoop.c);
        }
        Groupe.x('gCible', String(st.campSel));
      }
      return _ouvre('camp');
    }
    if (a !== 'kick') st.conf.kick = '';
    if (a !== 'leave') st.conf.leave = 0;
    if (window.GuildeEcrans && GuildeEcrans.x(a, b)) return;
    if (a === 'create') {
      const nom = (document.getElementById('gld-name')?.value || st.f['gld-name'] || '').trim();
      const sigle = (document.getElementById('gld-tag')?.value || st.f['gld-tag'] || '').trim().toUpperCase();
      if (nom.length < 3 || nom.length > 20) { st.note = 'Le nom de guilde doit faire 3 à 20 caractères.'; st.noteBad = 1; return _('render')() }
      if (!/^[A-Z0-9]{2,4}$/.test(sigle)) { st.note = 'Le sigle doit faire 2 à 4 lettres ou chiffres.'; st.noteBad = 1; return _('render')() }
      return agir('POST', '/api/guildes', { nom, sigle }, d => { st.f['gld-name'] = ''; st.f['gld-tag'] = ''; st.tab = 'hub'; return `Guilde « ${d.guilde.nom} » créée ! Code : ${d.guilde.code}.` });
    }
    if (a === 'joinCode') {
      const raw = (document.getElementById('gld-code')?.value || st.f['gld-code'] || '');
      const code = raw.toUpperCase().replace(/[\s-]+/g, '');
      if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) { st.note = 'Un code d’invitation fait 6 caractères.'; st.noteBad = 1; return _('render')() }
      return agir('POST', '/api/guildes/rejoindre', { code }, d => { st.f['gld-code'] = ''; st.tab = 'hub'; return `Tu as rejoint « ${d.guilde.nom} » !` });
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
    if (a === 'newcode') return agir('POST', '/api/guilde/code', {}, d => `Nouveau code : ${d.guilde.code}.`);
    if (a === 'refresh') { charger(true); return _('render')() }
    if (a === 'copy') { const v = st.srv.v; if (v && v.guilde) copier(v.guilde.code); return }
    if (/^g[A-Z]/.test(a)) return Groupe.x(a, b);   // groupe, invitations : guilde_groupe.js
    if (a === 'seul') return finirSeul();
    if (a === 'goRaid') {   // v361 : le film du boss (une fois), puis la bataille
      if (st.film) return; const r = RAIDS[st.raidIdx], ici = () => _('S').screen === 'guilde' && !phaseA && !(GR() && GR().D.g);
      const f = r && ici() && mesSpecs(Groupe.quota('raid', 1)[0]).length && window.FilmMoment && FilmMoment.raid ? FilmMoment.raid(r.id, ici) : null;
      if (!f) return raidSeul();
      st.film = 1; return f.catch(() => {}).then(() => { st.film = 0; if (ici() && RAIDS[st.raidIdx] === r) raidSeul() });
    }
    if (a === 'buy') return window.GuildeBoutique && GuildeBoutique.x(b);
    if (a === 'gw') { if (b === 'vit' && isSpeedLocked()) return; Guerre.x(b); if (b === 'vit') syncSpeed(Guerre.vitesse()); if (phaseA && phaseA.c) tic(); return; }
    // réclamer, offrandes, onglets : guilde_ecrans.js
  }

  /* actif() : écran Guilde en 3D (Bastion ou bataille du Raid) */
  function actif() { return _('S').screen === 'guilde' && !!_('V'); }
  function apres() {
    if (window.GuildeEcrans) GuildeEcrans.apres();
    const S = _('S');
    if (S && S.screen !== 'guilde') {
      if (window.Guerre && Guerre.actif()) Guerre.arreter();
      st.hubBuilt = false;
      if (phaseA) arreteA();                                              // j'ai quitté la bataille du Raid
    }
  }

  function init(ev) {
    EV = ev;
    if (window.GuildeEcrans) GuildeEcrans.init({ _, st, TIERS, RAIDS, CAMP_COOP, MISSIONS, gldToday, gldLvlInfo, multiplicateur, butinCamp, primeRaid, ensureSave, ready, membres, moi, memeNom, monNom, dansGuilde, jjmm, x: (a, b) => window.Guilde.x(a, b) });
    if (!document.getElementById('gld-css')) {
      const s = document.createElement('style'); s.id = 'gld-css'; s.textContent = CSS; document.head.appendChild(s);
    }
    document.addEventListener('input', e => {
      const t = e.target;
      if (t && t.classList && t.classList.contains('gld-inp') && t.id) {
        if (t.id === 'gld-live-code') {
          const v = t.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
          st.f[t.id] = v;
          if (t.value !== v) t.value = v;
        } else {
          st.f[t.id] = t.value;
        }
      }
    }, true);
    document.addEventListener('focusout', e => {
      const t = e.target; if (!st.pend || !t || !t.classList || !t.classList.contains('gld-inp')) return;
      setTimeout(() => { if (st.pend) redessiner() }, 400);
    }, true);
    Object.assign(REGL, window.__guilde || {});
    if (window.Groupe) Groupe.init(ev);
    setInterval(() => { try { tic() } catch (e) { console.error('guilde', e) } }, 500);
  }

  window.Guilde = {
    nivInfo: gldLvlInfo,
    missions: () => MISSIONS, cour: () => ({ modeles: st.hubModels.length }),
    init, vue, x, actif, frame, apres, fin, finBox, ready,
    isAI, attend, publie, pump, ia, conseil, decoreCombat, onBossEndTurn, chute3D,
    _combat, _coupe, _retour, _paye, faitLe, pris, _raidSeul: raidSeul, _cible, _ouvre, _copier: copier, specs: mySpecsStr, redessine: redessiner, regles, etapeMax, force,
    _force: FORCE, _essai: (mode, o, a, b) => mode === 'camp' ? campagne(o, a) : boss(o, a, b, o.dx), prog,
    ouvrirEquipe, appliquerEquipe, isSpeedLocked, syncSpeed,
    _photo: photo, _defaut: defaut, _etat: () => st, _phase: () => phaseA, TIERS, RAIDS, CAMP_COOP
  };
})();
