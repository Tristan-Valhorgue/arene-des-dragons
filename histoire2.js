/* Arène des Dragons — « Histoire à deux : La Voleuse de Voix » (window.Histoire2). Lot 1 : chapitre 1.
   Écran du mode (S.screen 'h2'), données des chapitres (CH), fiches des dragons, Lien du Sceau et difficulté adaptée,
   départ des combats (beginBattle('solo', …, {kind:'h2'})), règles du mode dans le combat (coups à la mesure de la
   cible, plafond par action, ciblage équitable, Sire Bâillon et ses Cloches), récompenses, sauvegarde SV.h2, Chroniques.
   Le réseau et les étapes sont dans coop.js (window.Coop) ; les cinématiques dans histoire2_scenes.js (window.H2Scenes).
   Branché par index.html (patch h2lot1) : Histoire2.init(eval) au démarrage, Histoire2.apres() après chaque rendu.
   Hasard des règles : RND() du combat seulement (mêmes tirages sur les deux appareils). Le choix des ennemis (Math.random)
   est fait par UN seul appareil (l'hôte, ou seul) puis transmis. Tous les chiffres : à valider par le propriétaire. */
(() => {
  'use strict';
  let EV = null;
  const _ = n => EV(n);
  const H2V = 4;                         // +1 à chaque changement de règle du mode (deux versions différentes ne jouent pas ensemble)
                                         // 3 : équipes de 6 (3 + 3 à deux, 6 seul) ; le 2 est pris par le chantier du chapitre 2 (lot2)
                                         // 4 : chapitre au nouveau gabarit (5 combats, scènes, l'Ordre du Silence, Frère Pianissimo)
  /* tailles d'équipe (demande du propriétaire, 15/12 : « seul 5/6 dragons, à deux 3 chacun ») */
  const TAILLE = { net: 3, solo: 6, max: 6, soloMin: 2 };
  const OR = '#ffd166', VIOLET = '#b48cff';

  /* ---------- difficulté (§5 de la SPEC ; chapitre 1 réglé par la mini-simulation du lot 1) ---------- */
  const K = {
    kpv: [2.15, 1.12],       // PV ennemis : kpv[0] × kpv[1]^(c−1)
    katq: [1.00, 1.07],      // (très sensible pour les équipes sans soigneur : 1,2 → 42 % de victoires en « seul, 6 moyens », 1,0 → 83 % ; presque sans effet sur les équipes à soigneurs, A et B)      // ATQ ennemie : katq[0] × katq[1]^(c−1)
    eh: [2.6, 0.2],          // PV du boss : eh[0] + eh[1] × c (champ eh de l'unité) ; 4,8 au 1er essai : boss à 230 actions ; 2,6 (correction 1) : 8 à 15 actions du boss
    ppvMax: 0.80,            // PV ennemis : au moins 0,80 × la force du plus fort dragon (équipe déséquilibrée)
    cloche: 0.6,             // PV d'une Cloche muette : ×0,6 d'un ennemi normal
    lien: [0.85, 3],          // Lien : au moins 0,6 × la moyenne, au plus ×3
    mesure: [0.2, 5],        // coups à la mesure de la cible : borne
    cap: 0.30, capUlt: 0.45, capBoss: 0.40, // plafond par action (part des PV max) ; capBoss : attaques du boss hors attaque chargée
    aide: [0.08, 0.76],      // aide après 2 défaites de suite : −8 % par défaite, 0,76 au plus bas
    maitrise: [0, 0.7],      // [PV ennemis, ATQ ennemie] (correction finale : la maîtrise ne gonfle plus les PV, combat plus court) : force × (1 + maitrise × (niveau moyen des capacités − 1))
    etoile: 0.05,            // force × (1 + etoile × étoiles) en plus de statMul (pouvoirs d'étoiles)
    vit: [0.75, 2],          // VIT ennemie = 0,75 × VIT d'équipement moyenne + 2 × c
    bossAtq: 1.60,           // ATQ de toute la vague du boss (chef + Cloches)
    miniAtq: 1.50,
    troupe: { pv: 2.0, atq: 1.6, gpv: 1.3, gatq: 1.2 },   // l'Ordre dans les vagues ordinaires (g… : 1re vague d'un combat de boss, plus légère : le boss doit rester le gros morceau) (hors chef et sa garde) : plus solide et plus mordant (combats de 2 à 3 min qui coûtent de la vie)           // ATQ de la vague du mini-boss (escorte, Diapason)
    ehMini: [4.0, 0.2],     // PV du mini-boss : ehMini[0] + ehMini[1] × c
    solo: 0.64,
    soloG: 0.8,              // seul : gardes du boss (1re vague) encore un peu moins solides (hors équipe au maximum)
              // PV ennemis en partie seule (6 dragons pilotés par une seule personne)
    fort: { pv: 1.6, atq: 0.5, boss: -0.25, mini: -0.35, vit: 30 },   // équipe très montée (N = (moyenne capacités/étoiles)^fortExp, de 0 à 1) : PV × (1 + pv × N) (boss / mini : × (1 + boss × N), moins de PV car il joue bien plus vite), ATQ × (1 + atq × N), VIT + vit × N
    fortExp: 2,
    fortMax: 0.35,           // à deux : N = N de l'équipe + fortMax × (N du joueur le plus fort − N de l'équipe) (1 : tout sur le plus fort → un 90 max + un 10 perdait 3 fois sur 4)
    frExp: 0.5,              // coups du boss × dz^frExp (équipe très montée : coups plus lourds)
    bossFortB: 0.52,         // pareil pour le boss (le mini-boss garde bossFort) : deux joueurs au maximum gagnaient 85 % dont 4 fois sur 20 sans danger
    bossFort: 0.5,           // boss : plus rapide pour les équipes très montées (capacités et étoiles) : vit ÷ (1 + bossFort × moyenne des deux, de 0 à 1)
    // taille d'équipe (équipes de 6) : f = dragons « utiles » / ref (un dragon bien plus faible que la moyenne compte pour sa part, au moins min) ;
    // ennemis par vague = ⌊ne × f + 0,3⌋ (2 à nmax) ; Cloches = ⌊na × f + 0,3⌋ ; PV du boss × (vrai nombre de dragons / ref)^bossF
    taille: { ref: 5, ne: 4, na: 2, nmax: 5, bossF: 0.7, bossFp: 0.2, min: 0.25, vitE: 0 },   // bossFp et vitE : partie SEULE à 2 à 4 dragons seulement (à deux en 3 + 1 : 65 % → 40 % avec, donc sans)   // min : un dragon très faible (nouveau joueur) compte au moins pour un quart de place
    duo: { n: 3.5, nf: 0.5, pv: 2.0, vit: 35 },   // à deux, équipe de 6 (au moins 3,5 dragons « utiles »), ou seul avec une équipe très montée (N ≥ nf) : PV et vitesse de l'Ordre ordinaire
    equip: 1                 // poids de l'équipement dans la force estimée (1 = tel quel)
  };
  /* ---------- l'Ordre du Silence : la troupe de Sourdine (ennemis propres au mode) ----------
     Chaque sorte = un modèle déjà publié (models/ennemis_aaa/ ou mob_* de mobs_campagne.js), distingué par son nom, sa taille
     et une teinte (matériaux du modèle construit, jamais les fichiers .glb), et UNE particularité faite avec les effets du jeu.
     Si un jour models/histoire2/<cle>.glb existe (modèles commandés à Antigravity), mettre son identifiant dans « id » suffit.
     Champs : id (modèle), nom, role (affiché), part (particularité, une ligne), taille, teinte {c couleur, k part, e lueur},
     pv / atq (× sur les PV / l'ATQ calculés), vit (+ vitesse), basic / special (attaques : m = dégâts, t = cible, eff = effet
     posé [clé, tours], soin {p, tous, eff}, prot {p, tous}, self [[clé, tours]], cd, a = animation du jeu, d = description).
     instr : instrument d'un boss (frappé par l'autre moitié de l'équipe, il libère les dragons rendus muets). */
  const VIO = ['#9b7bff', '#ffffff'], GRI = ['#c8c2dc', '#7a6aa8'];
  const ORDRE = {
    etouffeur: { id: 'ogre', nom: 'Étouffeur', role: 'Cogneur', taille: 1.05, teinte: { c: '#4a3d66', k: .5, e: '#1c1030' }, pv: 1.1,
      part: 'Frappe fort et baisse la défense (DÉF−) : à abattre en premier.',
      basic: { n: 'Poing feutré', m: 1, a: ['claw', { c: VIO }], d: '100 % de dégâts.' },
      special: { n: 'Oreiller de plomb', cd: 3, m: 1.6, eff: ['defDown', 2], a: ['charge', { c: VIO }], d: '160 % de dégâts et DÉF− (2 tours).' } },
    chuchoteur: { id: 'chamane', nom: 'Chuchoteur', role: 'Gêneur', taille: 1.3, teinte: { c: '#6d5a9a', k: .45, e: '#26124a' },
      part: 'Rend un dragon MUET : il ne peut plus que frapper (attaque de base).',
      basic: { n: 'Murmure', m: .9, a: ['beam', { c: GRI }], d: '90 % de dégâts.' },
      special: { n: 'Chut !', cd: 3, m: .7, eff: ['muet', 2], a: ['bolt', { c: VIO }], d: '70 % de dégâts et MUET (2 tours) : la cible ne peut plus que frapper.' } },
    bouche: { id: 'pretresse', nom: 'Bouche-Cousue', role: 'Soigneuse', taille: 1, teinte: { c: '#7c6e98', k: .4, e: '#2a2040' }, pv: .95,
      part: 'Soigne le plus blessé de son camp : à faire taire vite.',
      basic: { n: 'Coup d’aiguille', m: .85, a: ['bolt', { c: GRI }], d: '85 % de dégâts.' },
      special: { n: 'Point de suture', cd: 3, t: 'allAllies', soin: { p: .24, eff: ['regen', 2] }, a: ['bloom', { c: ['#c8b8ff', '#ffffff'] }],
        d: 'Soigne l’allié le plus blessé de 24 % de ses PV et lui donne RÉGÉN (2 tours).' } },
    rempart: { id: 'chevalier', nom: 'Rempart Feutré', role: 'Protecteur', taille: .9, teinte: { c: '#3e3a52', k: .5, e: '#141020' }, pv: 1.25, atq: .85,
      part: 'PROVOC : il force vos coups ciblés sur lui. Frappez de zone ou abattez-le.',
      basic: { n: 'Coup de bouclier', m: .85, prot: { p: .06 }, a: ['claw', { c: GRI }], d: '85 % de dégâts, et une protection de 6 % pour lui.' },
      special: { n: 'Mur de feutre', cd: 3, t: 'self', self: [['taunt', 2], ['defUp', 2]], a: ['aura', { c: GRI }], d: 'PROVOC et DÉF+ (2 tours) sur lui.' } },
    pasvelours: { id: 'assassin', nom: 'Pas-de-Velours', role: 'Tireur', taille: 1.3, teinte: { c: '#2e2840', k: .45, e: '#3a1460' }, pv: .9, atq: 1.12, vit: 14,
      part: 'Très rapide, coups lourds sur une seule cible.',
      basic: { n: 'Dague muette', m: 1.05, a: ['claw', { c: VIO }], d: '105 % de dégâts.' },
      special: { n: 'Dans le dos', cd: 3, m: 1.7, a: ['charge', { c: ['#3a1460', '#ffffff'] }], d: '170 % de dégâts sur une cible.' } },
    brodeuse: { id: 'sorciere', nom: 'Brodeuse de Silence', role: 'Gêneuse', taille: 1, teinte: { c: '#5a4a78', k: .45, e: '#301848' },
      part: 'POISON et ATQ− : ses fils empoisonnent et affaiblissent.',
      basic: { n: 'Fil d’ombre', m: .95, a: ['beam', { c: ['#7a3dff', '#d8c8ff'] }], d: '95 % de dégâts.' },
      special: { n: 'Broderie muette', cd: 3, m: 1.1, eff: ['scandal', 2], eff2: ['offDown', 2], a: ['proj', { c: ['#7a3dff', '#d8c8ff'] }], d: '110 % de dégâts, POISON et ATQ− (2 tours).' } },
    garde: { id: 'golem', nom: 'Garde-Bocaux', role: 'Protecteur', taille: .95, teinte: { c: '#565068', k: .45, e: '#201a30' }, pv: 1.2, atq: .85,
      part: 'Protège TOUS ses alliés (12 % de leurs PV) : le faire tomber tôt.',
      basic: { n: 'Coup de couvercle', m: .9, a: ['claw', { c: GRI }], d: '90 % de dégâts.' },
      special: { n: 'Couvercle', cd: 3, t: 'allAllies', prot: { p: .12, tous: 1 }, a: ['aura', { c: GRI }], d: 'Protection de 12 % des PV à tous ses alliés.' } },
    bailleur: { id: 'troll', nom: 'Grand Bâilleur', role: 'Cogneur de zone', taille: 1.05, teinte: { c: '#6a6a88', k: .45, e: '#1a1a30' }, pv: 1.1,
      part: 'Son bâillement touche toute l’équipe et donne ATQ−.',
      basic: { n: 'Coup de pantoufle', m: .9, a: ['claw', { c: GRI }], d: '90 % de dégâts.' },
      special: { n: 'Bâillement contagieux', cd: 3, t: 'allEnemies', m: .6, eff: ['offDown', 1], a: ['aoeWave', { c: GRI }], d: '60 % de dégâts à tous et ATQ− (1 tour).' } },
    hibou: { id: 'mob_chouette_polaire', nom: 'Hibou du Silence', role: 'Tireur de zone', taille: 1, teinte: { c: '#4a4070', k: .55, e: '#2a1050' }, pv: .9, vit: 8,
      part: 'Vol plané : frappe toute l’équipe, sans un bruit.',
      basic: { n: 'Serres muettes', m: 1, a: ['claw', { c: VIO }], d: '100 % de dégâts.' },
      special: { n: 'Vol plané', cd: 3, t: 'allEnemies', m: .65, a: ['aoeRain', { c: VIO }], d: '65 % de dégâts à tous.' } },
    /* instruments des boss : frappés par l'AUTRE moitié de l'équipe, ils libèrent les dragons rendus muets */
    cloche: { id: 'mob_oeil_abime', nom: 'Cloche muette', role: 'Instrument', instr: 1, taille: 1, teinte: { c: '#5a5870', k: .5, e: '#3a2060' },
      part: 'Frappez-la avec l’AUTRE moitié de l’équipe : elle libère les dragons bâillonnés. Elle revient au bout de 6 tours du boss, ou dès le Bâillon suivant s’il n’en reste aucune.',
      basic: { n: 'Battant sourd', m: .9, a: ['beam', { c: GRI }], d: '90 % de dégâts.' },
      special: { n: 'Onde muette', cd: 3, t: 'allEnemies', m: .5, a: ['aoeWave', { c: GRI }], d: '50 % de dégâts à tous.' } },
    diapason: { id: 'sentinelle', nom: 'Diapason de pierre', role: 'Instrument', instr: 1, taille: .85, teinte: { c: '#b89a4a', k: .45, e: '#3a2a08' }, atq: .8,
      part: 'Frappez-le avec l’AUTRE moitié de l’équipe : il libère le dragon rendu muet. Il revient au bout de 5 tours du chef, ou dès le « Pianissimo ! » suivant.',
      basic: { n: 'La note tenue', m: .85, a: ['beam', { c: ['#ffd166', '#ffffff'] }], d: '85 % de dégâts.' } }
  };
  /* personnages nommés (Chroniques) */
  const PERSOS = {
    clairon: { nom: 'Clairon', role: 'Héraut de l’Arène', part: 'Annonce tout, très fort. Depuis ce soir, il parle avec des pancartes.' },
    sourdine: { nom: 'Sourdine', role: 'La Voleuse de Voix', part: 'Elle ne crie jamais. Elle range les voix dans des bocaux.' },
    pianissimo: { nom: 'Frère Pianissimo', role: 'Mini-boss · chef de chœur de l’Ordre', part: 'Rend MUET le plus fort des dragons d’une moitié. L’autre moitié le libère en frappant son Diapason.' },
    baillon: { nom: 'Sire Bâillon', role: 'Boss · chevalier sans bouche', part: 'Bâillonne la moitié de l’équipe, charge le Glas du Silence. Une Cloche muette frappée libère les bâillonnés.' }
  };
  /* répliques en combat (bandeau court, une par vague au plus) */
  const REPL = {
    etouffeur: ['Dodo, tout le monde.', 'On baisse le son.'],
    chuchoteur: ['Psst… tais-toi.', 'Un mot de plus et je le garde.'],
    bouche: ['Mmh-mmh !', 'Mmmh. Mmh !'],
    rempart: ['Silence dans les rangs.', 'On ne passe pas. Doucement.'],
    pasvelours: ['Vous ne m’avez pas entendu venir.', 'Trop tard. Je suis déjà là.'],
    brodeuse: ['Un point, deux points… plus un bruit.', 'Je vous brode une jolie muselière.'],
    garde: ['Pas touche aux bocaux !', 'Ce bocal est complet.'],
    bailleur: ['Aaaaah… pardon. Aaaaah…', 'Vous ne trouvez pas qu’il est tard ?'],
    hibou: ['… hou.', '…'],
    pianissimo: { entree: ['Mes enfants… on accorde ses griffes. Un, deux, et… silence.'], ph2: ['Tutti… NON ! Pas tutti !'], fin: ['Decrescendo…'] },
    baillon: { entree: ['« … »|Pancarte de Clairon : IL A SORTI L’ÉPÉE. C’EST MAUVAIS SIGNE.'], ph2: ['« …!!! »|Pancarte de Clairon : LÀ, IL EST FÂCHÉ.'], fin: ['« … »|Il pose un genou à terre.'] }
  };
  /* ---------- chapitres ----------
     Gabarit de TOUS les chapitres (essais/histoire2/lot_eq/GABARIT.md) : ouverture → combat 1 → courte scène → combat 2 →
     scène du milieu → MINI-BOSS → courte scène → combat 4 → scène d'avant-boss → BOSS (2 vagues) → fin.
     etapes : l'ordre exact (t 's' scène / 'c' combat ; cb = numéro du combat, ou de la scène : 0 ouverture, 9 fin, 11 à 14
     les scènes après les combats 1 à 4). Le menu lit Histoire2.etapes(n). */
  const CH = [
    { n: 1, titre: 'La cloche qui ne sonne plus', decor: 'nuit', coffre: 'argent',
      combats: [
        { nom: 'Les portes de l’Arène', sorte: 'combat', vagues: [['pasvelours', 'etouffeur', 'chuchoteur', 'rempart', 'etouffeur']] },
        { nom: 'Les gradins muets', sorte: 'combat', pv: .95, vagues: [['brodeuse', 'etouffeur', 'bouche', 'bailleur', 'pasvelours']] },
        { nom: 'Frère Pianissimo', sorte: 'mini', fin: 'Frère Pianissimo lâche sa baguette. Le Diapason se tait.', vagues: [], chef: { b: 'pianissimo' }, adds: { tr: 'diapason', n: 1 }, escorte: ['pasvelours', 'hibou', 'chuchoteur'] },
        { nom: 'Le chemin de ronde', sorte: 'combat', pv: 1.1, vagues: [['garde', 'bailleur', 'brodeuse', 'hibou', 'chuchoteur']] },
        { nom: 'Sire Bâillon', sorte: 'boss', boss: 1, fin: 'Sire Bâillon pose son épée. La cloche du Sceau tremble…', vagues: [['rempart', 'etouffeur', 'bouche', 'pasvelours', 'hibou']],
          chef: { b: 'baillon' }, adds: { tr: 'cloche' } }
      ],
      etapes: [
        { id: 'ouv', t: 's', cb: 0, sorte: 'scene', titre: 'Ouverture', sc: 'h2_c1_debut' },
        { id: 'c1', t: 'c', cb: 1 },
        { id: 's1', t: 's', cb: 11, sorte: 'scene', titre: 'L’Ordre du Silence', sc: 'h2_c1_s1' },
        { id: 'c2', t: 'c', cb: 2 },
        { id: 's2', t: 's', cb: 12, sorte: 'scene', titre: 'La grande cloche', sc: 'h2_c1_s2' },
        { id: 'c3', t: 'c', cb: 3 },
        { id: 's3', t: 's', cb: 13, sorte: 'scene', titre: 'La liste', sc: 'h2_c1_s3' },
        { id: 'c4', t: 'c', cb: 4 },
        { id: 's4', t: 's', cb: 14, sorte: 'scene', titre: 'Sourdine', sc: 'h2_c1_s4' },
        { id: 'c5', t: 'c', cb: 5 },
        { id: 'fin', t: 's', cb: 9, sorte: 'scene', titre: 'Fin du chapitre', sc: 'h2_c1_fin' }
      ],
      /* Chroniques : une entrée par étape finie (texte + fiches des personnages et ennemis rencontrés) */
      chron: {
        ouv: { titre: 'L’Arène s’est tue', fiches: ['p:clairon', 'p:sourdine'],
          texte: 'Mille ans que le Sceau des Fondateurs veille sous l’Arène : chaque soir, sa cloche le tient éveillé et ouvre les combats. Ce soir, deux Lieurs entrent ensemble, une première. Au milieu de son annonce, Clairon perd sa voix : Sourdine, la Voleuse de Voix, l’a rangée dans un bocal. Elle a dit qu’elle avait « besoin de deux ».' },
        c1: { titre: 'L’Ordre du Silence', fiches: ['rempart', 'etouffeur', 'chuchoteur', 'pasvelours'],
          texte: 'Les serviteurs de Sourdine, une secte fanatique née du chaos, portent du feutre, marchent sans bruit et détestent la musique. Ils se disent « l’Ordre du Silence ». Ils ne parlent qu’en chuchotant, et ils frappent beaucoup plus fort qu’ils ne parlent.' },
        c2: { titre: 'Les gradins muets', fiches: ['brodeuse', 'bouche', 'bailleur'],
          texte: 'Dans les gradins, l’Ordre a cousu des bouches, brodé des muselières et fait bâiller la foule jusqu’à ce qu’elle s’endorme. Personne n’a crié : personne ne pouvait.' },
        s2: { titre: 'La grande cloche', fiches: [],
          texte: 'La cloche du Sceau ne sonne plus : quelqu’un a bourré son battant de feutre. Sans elle, les combats ne s’ouvrent plus et le Sceau s’endort. Et un Sceau qui dort, ça s’ouvre.' },
        c3: { titre: 'Frère Pianissimo', fiches: ['p:pianissimo', 'diapason', 'hibou'],
          texte: 'Le chef de chœur de l’Ordre fait chanter ses moines… sans un son. Il dirige avec une baguette et un diapason de pierre. Il garde l’escalier du clocher et ne supporte que les nuances très, très douces.' },
        s3: { titre: 'La liste de Sourdine', fiches: [],
          texte: 'Dans la manche de Frère Pianissimo, une liste : « Voix à ramasser : Clairon. La cloche. Les deux Lieurs. » Sourdine ne vole pas au hasard. Elle fait ses courses.' },
        c4: { titre: 'Le chemin de ronde', fiches: ['garde'],
          texte: 'Sur le chemin de ronde, les Garde-Bocaux surveillent des rangées de bocaux. Dans chacun, une voix qui tape contre le verre.' },
        s4: { titre: 'Sourdine, en personne', fiches: [],
          texte: 'Sourdine est venue chercher la voix de la cloche, l’a glissée sous sa cape et s’est envolée. Elle a laissé derrière elle son chevalier le plus fidèle.' },
        c5: { titre: 'Sire Bâillon', fiches: ['p:baillon', 'cloche'],
          texte: 'Un chevalier sans bouche, qui bâillonne ceux qui parlent trop. Ses Cloches muettes sonnent sans bruit ; frappées par la bonne main, elles rendent la voix. On dit qu’il parlait beaucoup, avant.' },
        fin: { titre: 'La cloche sonne faux', fiches: [],
          texte: 'Sans sa voix, la cloche n’avait plus que celle des Lieurs. À deux, ils ont fait plus de bruit que l’Arène entière, et le battant, débarrassé de son feutre, a sonné, un peu faux. Sourdine a fui vers le port avec la voix de Clairon et celle de la cloche. La suite au chapitre 2.' }
      } }
  ];
  /* étapes d'un chapitre (pour le menu) : {i, id, t, cb, sorte 'scene' | 'combat' | 'mini' | 'boss', titre} */
  function etapes(n) {
    const ch = CH[n - 1]; if (!ch) return [];
    return ch.etapes.map((e, i) => { const cb = e.t === 'c' ? ch.combats[e.cb - 1] : null; return { i, id: e.id, t: e.t, cb: e.cb, sorte: cb ? cb.sorte : e.sorte, titre: cb ? cb.nom : e.titre, sc: e.sc || '' } });
  }
  const idxEtape = e => { const ch = e && CH[e.ch - 1]; return ch ? ch.etapes.findIndex(x => x.t === e.t && x.cb === e.cb) : -1 };
  const etapeA = (n, i) => { const ch = CH[n - 1], x = ch && ch.etapes[clamp(i | 0, 0, ch.etapes.length - 1)]; return x ? { t: x.t, ch: n, cb: x.cb } : null };
  const NCH = 6;   // chapitres annoncés (les suivants arrivent aux prochains lots)
  const TITRES_PROCHAINS = ['La Criée des voix volées', 'La forêt qui chuchote', 'Les cris gelés', 'La forge du Silence', 'Les deux portes'];

  /* ---------- outils ---------- */
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const r3 = x => Math.round(x * 1000) / 1000;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const Co = () => window.Coop, CC = () => window.Coop.C;
  /* « de Bruno » / « d’Alice » (élision devant une voyelle ; le nom peut être déjà en HTML) */
  const de = n => (/^[aeiouyàâäéèêëîïôöùûüœæ]/i.test(String(n == null ? '' : n).replace(/^(<[^>]*>)+/, '')) ? 'd’' : 'de ') + n;
  const LIEUR2 = 'Élio';                 // nom du 2e Lieur en partie seule (pas un nom de dragon du jeu)
  function hash(txt) { let h = 2166136261; for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619) } return (h >>> 0).toString(36) }
  /* v296 : grandeur AFFICHÉE de ces ennemis (clé d'ORDRE ou de BOSS). Ne pas toucher aux « taille » d'ORDRE et de BOSS :
     elles entrent dans empreinte(), et deux versions du jeu ne pourraient plus jouer ensemble. */
  const TAILLE_VUE = { rempart: 1.5, pianissimo: 1.04 };
  let EMP = '';
  function empreinte() {
    if (EMP) return EMP;
    const byId = _('byId'), ids = {};
    Object.keys(ORDRE).forEach(k => ids[ORDRE[k].id] = 1); Object.keys(BOSS).forEach(k => ids[BOSS[k].id] = 1);
    const ab = a => a ? [a.n, a.t, a.cd, a.m, a.eff, a.ec, a.aoe, a.ally, a.shield] : 0;
    const mobs = Object.keys(ids).sort().map(i => { const c = byId(i) || {}; return [i, c.rar, c.el, c.hp, c.atk, c.def, c.spd, c.crit, c.evade, ab(c.basic), ab(c.special), ab(c.ult)] });
    return (EMP = hash(JSON.stringify([H2V, K, CH.map(c => [c.combats, c.etapes]), ORDRE, mobs, BOSS])));
  }
  function mem() {
    const SV = _('SV');
    let h = SV.h2;
    if (!h || typeof h !== 'object') h = SV.h2 = { v: 2, c: 1, w: {}, vu: {}, ch: {}, ds: {}, j: { d: '', n: 0 }, r: '', t: {} };
    ['w', 'vu', 'ch', 'ds', 't'].forEach(k => { if (!h[k] || typeof h[k] !== 'object') h[k] = {} });
    if (!h.j || typeof h.j !== 'object') h.j = { d: '', n: 0 };
    if (!(h.c >= 1)) h.c = 1;
    if ((h.v | 0) < 2) migre(h);
    return h;
  }
  /* sauvegarde du lot 1 (3 combats, le 3e = Sire Bâillon) → nouveau gabarit (5 combats, le 5e = Sire Bâillon).
     Chapitre fini = toujours fini (tous les combats et toutes les scènes comptés, Chroniques comprises) ;
     en cours : combats 1 et 2 gardés (même numéro), l'ancien « 1.3 » (boss pas battu) oublié ; reprise à la 1re étape pas faite. */
  function migre(h) {
    const fini = !!(h.w['1.3'] || h.vu.h2_c1_fin || (h.c | 0) >= 2);
    if (fini) {
      CH[0].combats.forEach((c, i) => h.w['1.' + (i + 1)] = 1);
      CH[0].etapes.forEach(e => { if (e.sc) h.vu[e.sc] = 1 });
      h.c = Math.max(h.c | 0, 2); h.pos = { ch: 1, i: 0 };
    } else {
      delete h.w['1.3']; delete h.pos;
      // en cours : les nouvelles scènes placées AVANT le dernier combat gagné comptent comme vues (on ne rejoue rien de gagné)
      const L = CH[0].etapes; let der = -1; L.forEach((e, i) => { if (e.t === 'c' && h.w['1.' + e.cb]) der = i });
      L.forEach((e, i) => { if (e.t === 's' && i < der && e.sc) h.vu[e.sc] = 1 });
    }
    h.ds = {}; h.v = 2;
  }
  /* étape faite ? (scène vue, combat gagné) ; reprise = 1re étape pas faite (chapitre fini : là où on s'est arrêté en le rejouant) */
  function faite(n, x) { const h = mem(); return x.t === 's' ? !!h.vu[x.sc] : !!h.w[n + '.' + x.cb] }
  function chapFini(n) { const ch = CH[n - 1]; return !!ch && ch.etapes.every(x => faite(n, x)) }
  function reprise(n) {
    const ch = CH[n - 1], h = mem(); if (!ch) return 0;
    if (!chapFini(n)) { const i = ch.etapes.findIndex(x => !faite(n, x)); return i < 0 ? 0 : i }
    return h.pos && h.pos.ch === n && h.pos.i > 0 && h.pos.i < ch.etapes.length ? h.pos.i : 0;
  }
  function avance(e) { const i = idxEtape(e); if (i < 0) return; const h = mem(), L = CH[e.ch - 1].etapes; h.pos = { ch: e.ch, i: i + 1 >= L.length ? 0 : i + 1 } }
  const niveauCompte = () => { try { return window.Compte && Compte.niveau ? Compte.niveau(_('SV').cx).n : 1 } catch (e) { return 1 } };
  const ouvert = () => { try { return !window.Debloc || !!Debloc.ok('h2') } catch (e) { return true } };
  const jour = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() };

  /* ---------- équipes choisies ---------- */
  function possedes() { const SV = _('SV'), byId = _('byId'); return Object.keys(SV.owned).filter(id => byId(id) && !byId(id).npc) }
  function eqNet() { const h = mem(), own = possedes(); h.eq = (Array.isArray(h.eq) ? h.eq : []).filter(id => own.includes(id)).slice(0, TAILLE.net); return h.eq }
  function eqSolo() { const h = mem(), own = possedes(); h.eqs = (Array.isArray(h.eqs) ? h.eqs : []).filter(id => own.includes(id)).slice(0, TAILLE.solo); return h.eqs }
  /* nombre de dragons demandé : à deux 3 (ou tous ceux qu'on a, 1 au moins) ; seul 6 (ou tous, 2 au moins) */
  const besoinNet = () => Math.max(1, Math.min(TAILLE.net, possedes().length));
  const besoinSolo = () => Math.max(TAILLE.soloMin, Math.min(TAILLE.solo, possedes().length));
  /* seul : moitié « Haut » = la 1re moitié (elle reçoit le dragon en trop), « Bas » = le reste */
  const moitie = n => Math.ceil(n / 2);
  /* fiche = id~niveau~étoiles~atk~hp~spd~def~k~b.s.u.p (k = 100 × joueur + place) */
  function fiches(who, ids) {
    const SV = _('SV'), gearB = _('gearB'), r = v => Math.round((+v || 0) * 10) / 10;
    ids = (ids || (who === 's' ? eqSolo() : eqNet())).filter(id => SV.owned[id]);
    const haut = moitie(ids.length);
    return ids.map((id, i) => {
      const o = SV.owned[id]; let g = null; try { g = gearB(id) } catch (e) { } g = g || {};
      const own = who === 's' ? (i < haut ? 0 : 1) : who, m = (SV.cap && SV.cap[id]) || [];
      return [id, o.l | 0 || 1, o.s | 0, r(g.atk), r(g.hp), r(g.spd), r(g.def), own * 100 + i, [0, 1, 2, 3].map(j => clamp(m[j] | 0 || 1, 1, 5)).join('.')].join('~');
    }).join(',');
  }
  /* relit des fiches (bornes du jeu : MAXLVL, GMAX) */
  function lit(str) {
    const byId = _('byId'), MAXLVL = _('MAXLVL'), GMAX = _('GMAX'), out = [], vu = {};
    const n = (v, lo, hi) => { v = +v; return v === v && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo }, d = v => Math.round(v * 10) / 10;
    const par = [0, 0];   // 3 dragons au plus par joueur (ou par moitié en partie seule)
    String(str || '').slice(0, 4000).split(',').forEach(e => {
      const a = e.split('~'), id = a[0], c = byId(id), k = Math.round(n(a[7], 0, 199)), j = k >= 100 ? 1 : 0;
      if (!c || c.npc || c.mob || vu[k] || out.length >= TAILLE.max || par[j] >= TAILLE.net) return; vu[k] = 1; par[j]++;
      const g = { atk: d(n(a[3], 0, GMAX.atk)), hp: d(n(a[4], 0, GMAX.hp)), spd: d(n(a[5], 0, GMAX.spd)), def: d(n(a[6], 0, GMAX.def)) };
      const m = String(a[8] || '').split('.').map(v => Math.round(n(v, 1, 5))); while (m.length < 4) m.push(1);
      out.push({ id, l: Math.round(n(a[1], 1, MAXLVL)), s: Math.round(n(a[2], 0, 5)), g, k, m: m.slice(0, 4) });
    });
    return out;
  }

  /* ---------- difficulté adaptée : calculée UNE fois (hôte ou seul), envoyée dans dx ---------- */
  function force(f) {
    const c = _('byId')(f.id), sm = _('statMul')(c, f.l, f.s), g = f.g || {};
    // capacités : effet surtout aux derniers niveaux (courbe mm^1,5 / 2 : 0 → 0, 1 → 0,5, 4 → 4) ; avant : linéaire (niveau 2 = +70 % d'ATQ ennemie, trop)
    const mt = Array.isArray(K.maitrise) ? K.maitrise : [K.maitrise, K.maitrise], mm0 = (f.m[0] + f.m[1] + f.m[2] + f.m[3]) / 4 - 1, mm = Math.pow(Math.max(0, mm0), 1.5) / 2, et = 1 + K.etoile * (f.s | 0);
    const q = K.equip, F = sm * (1 + q * (g.atk || 0) / 100) * (1 + mt[0] * mm) * et, T = sm * (1 + q * (g.hp || 0) / 100) * (100 + c.def + q * (g.def || 0)) / (100 + c.def) * (1 + mt[1] * mm) * et;
    return { F, T, P: Math.sqrt(F * T) };
  }
  function enDefaite(cle) { const h = mem(); return Math.max(h.ds[cle] | 0, (CC() && CC().dsS && CC().dsS[cle]) | 0) }
  /* dx = graine;fiches+lien;P_atq;vagues;aide */
  function reglage(e, eqStr, deux) {
    const ch = CH[e.ch - 1], cb = ch.combats[e.cb - 1], c = e.ch, byId = _('byId'), statMul = _('statMul');
    const eq = lit(eqStr); if (!eq.length) return '';
    const fs = eq.map(force), moy = fs.reduce((a, x) => a + x.P, 0) / fs.length;
    const L = fs.map(x => { const P2 = Math.min(Math.max(x.P, K.lien[0] * moy), K.lien[1] * x.P); return r3(Math.max(1, P2 / x.P)) });
    const F2 = fs.map((x, i) => x.F * L[i]), T2 = fs.map((x, i) => x.T * L[i]);
    const Ppv = Math.max(F2.reduce((a, x) => a + x, 0) / F2.length, K.ppvMax * Math.max(...F2));
    const Patq = Math.exp(T2.reduce((a, x) => a + Math.log(x), 0) / T2.length);
    const solo = !deux && Co() && CC().solo;
    const aide = Math.max(K.aide[1], 1 - K.aide[0] * Math.max(0, enDefaite(e.ch + '.' + e.cb) - 1));
    const kpv = K.kpv[0] * Math.pow(K.kpv[1], c - 1) * (solo ? K.solo : 1), katq = K.katq[0] * Math.pow(K.katq[1], c - 1);
    const lv = clamp(Math.round(eq.reduce((a, x) => a + x.l, 0) / eq.length) + (c - 1), 1, _('MAXLVL'));
    const spd0 = K.vit[0] * eq.reduce((a, x) => a + (x.g.spd || 0), 0) / eq.length + K.vit[1] * c;
    // taille d'équipe (SPEC §5.5, refait pour 6 dragons) : f = dragons / 5 ; 5 ennemis au plus (places du camp ennemi)
    // taille « utile » : un dragon bien plus faible que la moyenne (nouveau joueur, même avec le Lien) compte pour une part
    // équipe très montée (capacités 5, 5 étoiles : le calcul de force les sous-estime, shields et pouvoirs d'étoiles) : N de 0 à 1
    // à deux : N du joueur le PLUS fort (un joueur au maximum porte son partenaire : la moyenne rendait le combat gratuit)
    const nfDe = g => { const mm = g.reduce((a, x) => a + ((x.m[0] + x.m[1] + x.m[2] + x.m[3]) / 4 - 1) / 4, 0) / g.length, st = g.reduce((a, x) => a + (x.s | 0) / 5, 0) / g.length; return Math.pow((mm + st) / 2, K.fortExp) };   // exposant : seules les équipes vraiment au maximum sont visées (6 moyens : N ≈ 0,1)
    const NF0 = nfDe(eq), NF = deux ? NF0 + (Math.max(...[0, 1].map(j => eq.filter(x => Math.floor(x.k / 100) === j)).filter(g => g.length).map(nfDe)) - NF0) * K.fortMax : NF0;
    // un joueur au maximum compte tous les dragons de l'équipe comme « utiles » (il porte les faibles) : nU → nombre réel quand N → 1
    const P2 = fs.map((x, i) => x.P * L[i]), mP2 = P2.reduce((a, x) => a + x, 0) / P2.length, nU0 = P2.reduce((a, x) => a + Math.max(K.taille.min, Math.min(1, x / mP2)), 0), nU = nU0 + (eq.length - nU0) * NF;
    const T5 = K.taille, f0 = nU / T5.ref, nE = clamp(Math.floor(T5.ne * f0 + .3), 2, T5.nmax), nA = clamp(Math.floor(T5.na * f0 + .3), 1, T5.nmax - 1);
    const nB = (eq.length + nU) / 2, f = Math.pow(nB / T5.ref, nB < T5.ref && !deux ? T5.bossFp : T5.bossF);   // PV du chef : entre le vrai nombre de dragons et les « utiles » (un partenaire très faible n'allonge plus le combat) ; petite équipe (2 à 4) : bossFp, le chef garde plus de PV (sinon 6 actions du chef)   // PV du boss : sur le nombre réel de dragons (un joueur fort porte son partenaire)
    // à deux avec une équipe complète (deux Lieurs, deux soigneurs souvent) : l'Ordre ordinaire plus solide et plus rapide (sinon combats gratuits)
    const kS = solo ? (K.solo + (1 - K.solo) * NF) / K.solo : 1;   // seul avec une équipe au maximum : pas d'aide aux PV
    const duo = deux ? eq.length >= 6 && nU >= K.duo.n : NF >= K.duo.nf, spd = Math.round(spd0 + (K.fort.vit || 0) * NF + (duo ? K.duo.vit : 0));
    // un ennemi : clé de l'Ordre (ORDRE) ou d'un boss (o.b) → « id:niveau:hx:ax:vit:eh:boss:rôle:dz:troupe »
    const ennemi = (cle, o) => {
      o = o || {}; const T = o.b ? null : ORDRE[cle], id = o.b ? BOSS[o.b].id : T.id, ce = byId(id), me = statMul(ce, lv, 0), ga = o.boss ? (o.mini ? K.miniAtq : K.bossAtq) : 1;
      let hx = Ppv * kpv * kS * aide / me * (cb.pv || 1) * (o.mul || 1) * (T && T.pv || 1) * (o.boss ? 1 : (o.garde ? K.troupe.gpv * (solo ? K.soloG + (1 - K.soloG) * NF : 1) : K.troupe.pv) * (duo ? K.duo.pv : 1)) * (1 + (o.dz ? (o.mini ? K.fort.mini : K.fort.boss) : K.fort.pv) * NF), ax = Ppv ? Patq * katq * aide / me * ga * (T && T.atq || 1) * (o.boss ? 1 : o.garde ? K.troupe.gatq : K.troupe.atq) * (1 + K.fort.atq * NF) : 1;
      return [id, lv, r3(hx), r3(ax), spd + (T && T.vit || 0), o.eh ? r3(o.eh) : 0, o.b || '', T && T.instr ? 'cloche' : '', o.dz || 1, o.b ? '' : cle].join(':');
    };
    const vagues = cb.vagues.map(v => v.slice(0, nE).map(k => ennemi(k, { garde: !!cb.chef })));
    if (cb.chef) {
      // équipe très montée (capacités 5, 5 étoiles) : le boss joue plus souvent (dz, voir BOSS / bossVit)
      const mini = cb.sorte === 'mini', dz = r3(1 + (mini ? K.bossFort : K.bossFortB) * NF), eh = mini ? K.ehMini[0] + K.ehMini[1] * c : K.eh[0] + K.eh[1] * c;
      const v2 = [ennemi('', { b: cb.chef.b, eh, mul: f, boss: 1, mini, dz })];
      const na = cb.adds.n || nA;
      for (let i = 0; i < na; i++) v2.push(ennemi(cb.adds.tr, { mul: K.cloche, boss: 1, mini }));
      (cb.escorte || []).slice(0, Math.max(mini && eq.length <= 3 ? 1 : 0, nE - 1 - na)).forEach((k, i) => v2.push(ennemi(k, nE - 1 - na <= i ? { garde: 1, mul: 0.6 } : {})));   // petite équipe : le mini-boss garde au moins un garde (sinon combat sans danger)   // escorte : l'Ordre au complet (comme un combat ordinaire)
      vagues.push(v2);
    }
    const seed = (Math.random() * 1e9) | 0;
    const team = eq.map((x, i) => [x.id, x.l, x.s, x.g.atk, x.g.hp, x.g.spd, x.g.def, x.k, x.m.join('.'), L[i], r3(T2[i])].join('~')).join(',');
    return [seed, team, r3(Patq), vagues.map(v => v.join(',')).join('/'), r3(aide), deux ? 1 : 0].join(';');
  }
  function lireDx(dx) {
    const a = String(dx || '').split(';'); if (a.length < 6) return null;
    const team = a[1].split(',').map(e => { const b = e.split('~'), f = lit(b.slice(0, 9).join('~'))[0]; if (!f) return null; f.hx = clamp(+b[9] || 1, 1, 3); f.T = +b[10] || 1; return f }).filter(Boolean);
    const waves = a[3].split('/').map(v => v.split(',').map(e => { const b = e.split(':'); return { id: b[0], l: clamp(+b[1] | 0, 1, 120), hx: +b[2] || 1, ax: +b[3] || 1, spd: +b[4] || 0, eh: +b[5] || 0, b: BOSS[b[6]] ? b[6] : '', role: b[7] || '', dz: clamp(+b[8] || 1, 1, 2), tr: ORDRE[b[9]] ? b[9] : '' } }));
    return { seed: +a[0] >>> 0, team, Patq: +a[2] || 1, waves, aide: +a[4] || 1, deux: a[5] === '1' };
  }
  const dxMoi = (dx, moi) => { const P = lireDx(dx); return !!P && P.team.some(f => Math.floor(f.k / 100) === moi) };

  /* ---------- étapes d'un chapitre : dans l'ordre de CH[].etapes (défaite : on rejoue le même combat) ---------- */
  function etapeSuivante(e, win) {
    if (!e || e.t === 'l') return null;
    const L = CH[e.ch - 1] && CH[e.ch - 1].etapes, i = idxEtape(e);
    if (!L || i < 0) return null;
    if (e.t === 'c') { if (win == null) return null; if (!win) return { t: 'c', ch: e.ch, cb: e.cb } }
    const nx = L[i + 1];
    return nx ? { t: nx.t, ch: e.ch, cb: nx.cb } : { t: 'l', ch: 0, cb: 0 };
  }
  /* noms des deux Lieurs (hôte, invité) vus d'ici */
  function noms() {
    const SV = _('SV'), C = CC(), me = (SV.name || 'Toi').slice(0, 16), pp = C.pp, autre = pp && pp.n ? String(pp.n).slice(0, 16) : '';
    if (C.solo || !autre) return C.solo ? [me, LIEUR2] : C.moi === 0 ? [me, autre || 'Lieur du Bas'] : [autre || 'Lieur du Haut', me];
    return C.moi === 0 ? [me, autre] : [autre, me];
  }
  /* ---------- cinématiques ---------- */
  function scene(e, fini) {
    const S = _('S'), h = mem(), ch = CH[e.ch - 1], x = ch.etapes[idxEtape(e)] || {}, id = x.sc || '', f = window.H2Scenes && H2Scenes[id];
    let appele = false;
    const ok = () => { if (appele) return; appele = true; if (id) h.vu[id] = 1; avance(e); try { if (window.Histoire) Histoire.page('h2-voleuse') } catch (er) { } pagesChron(); _('save')(); const G = _('G'); if (!(G && G.kind === 'h2' && !G.over)) S.screen = 'h2'; fini() };
    if (_('G')) _('leave')('h2'); else { S.screen = 'h2'; _('render')() }
    const off = (_('SV').hist && _('SV').hist.off) || (h.vu[id] && !S.h2revoir);
    if (!f || !window.Histoire || off) return setTimeout(ok, 30);
    const n = noms(), C = CC();
    let A = '', B = '';
    const ids = C.solo ? eqSolo() : [];
    if (C.solo) { A = ids[0]; B = ids[moitie(ids.length)] || ids[1] || ids[0] }
    else { const mine = eqNet(), pp = C.pp, autre = pp && pp.fx ? String(pp.fx).split(',').map(x => x.split('~')[0]) : []; A = C.moi === 0 ? mine[0] : autre[0]; B = C.moi === 0 ? autre[0] : mine[0]; A = A || B; B = B || A }
    const sc = f({ A, B, lieur: n[0], lieur2: n[1], moi: C.moi, solo: !!C.solo });
    try { Promise.resolve(Histoire.jouer(sc, { ensuite: ok, decor: ch.decor })).then(r => { if (r === false) ok() }, ok) } catch (er) { ok() }
  }

  /* ---------- départ d'un combat (les deux appareils, à partir de dx) ---------- */
  function combat(e, dx, o) {
    const P = lireDx(dx); if (!P) return;
    const SV = _('SV'), ch = CH[e.ch - 1], cb = ch.combats[e.cb - 1], h = mem();
    const team = P.team.map(f => ({ id: f.id, l: f.l, s: f.s, g: f.g.atk || f.g.hp || f.g.spd || f.g.def ? f.g : 0, m: f.m, k: f.k, hx: f.hx, ax: f.hx, h2: { own: Math.floor(f.k / 100), T: r3(f.T) } }));
    const waves = P.waves.map((w, wi) => w.map((x, i) => ({ id: x.id, l: x.l, s: 0, hx: x.hx, ax: x.ax, k: wi * 10 + i, g: x.spd ? { atk: 0, hp: 0, spd: x.spd, def: 0 } : 0,
      boss: x.eh > 0, eh: x.eh > 0 ? x.eh : undefined, h2: { role: x.role, b: x.b, dz: x.dz, tr: x.tr, nom: x.b ? BOSS[x.b].nom : x.tr ? ORDRE[x.tr].nom : '' } })));
    const chef = cb.chef && BOSS[cb.chef.b], caps = cb.chef ? (cb.vagues.length ? ['Les gardes ' + de(chef.nom), chef.titre] : [chef.titre]) : [cb.nom];
    const n = noms();
    const go = () => {
      _('beginBattle')('solo', [team, waves[0]], ch.decor, ['Les Lieurs', 'L’Ordre du Silence'], {
        kind: 'h2', waves, wave: 0, xd: { caps, quote: '' }, rnd: _('rng')(P.seed),
        coop: { moi: o.moi, seul: o.seul, deux: o.deux || P.deux ? 1 : 0, auto: !!h.au, n: o.n, host: o.host },
        h2: { ch: e.ch, cb: e.cb, cle: e.ch + '.' + e.cb, noms: n, boss: cb.sorte === 'boss', sorte: cb.sorte || 'combat', nb: ch.combats.length }, h2Patq: P.Patq, h2vise: 0, h2bv: 0, h2bt: 0, h2rw: {}, rc: 0, rcai: 0
      });
      const G = _('G'); if (!G) return;
      const sorte = cb.sorte === 'mini' ? 'Mini-boss · ' : cb.sorte === 'boss' ? 'Boss · ' : '';
      G.log = [`<b>Chapitre ${e.ch} · ${sorte}${esc(cb.nom)}</b> — ${G.waves.length > 1 ? 'phase 1/' + G.waves.length + ' : ' : ''}${esc(caps[0] === cb.nom ? 'combat ' + e.cb + '/' + ch.combats.length : caps[0])}${P.aide < 1 ? ' · aide du Sceau : ennemis −' + Math.round((1 - P.aide) * 100) + ' %' : ''}`];
      if (_('V')) { const g = G; setTimeout(() => { if (_('G') === g) _('banner')(cb.nom, 1, 'Chapitre ' + e.ch + ' · ' + (cb.sorte === 'mini' ? 'mini-boss' : cb.sorte === 'boss' ? 'boss' : 'combat ' + e.cb + '/' + ch.combats.length)) }, 500) }
      if (Co()) Co().set({ au: h.au ? 1 : 0 });
      _('render')();
    };
    // modèles 3D des ennemis : préchargés, puis 6 s au plus pour arriver (sinon le jeu dessinerait un modèle de secours).
    // L'attente ne change rien aux règles : les actions passent par le réseau dans l'ordre, la graine est la même.
    const V = _('V');
    try { _('b3Pre')('mob'); _('b3Pre')('enn') } catch (er) { }
    if (!V) return go();
    const ids = {}; P.waves.forEach(w => w.forEach(x => ids[x.id] = 1));
    const OKm = _('B3OK'), b3K = _('b3K'), byId = _('byId'), att = Object.keys(ids).filter(i => b3K(byId(i)) && OKm[i] !== 1), t0 = Date.now();
    // depuis la v137 les ennemis 3D (liste B3ENN) se chargent un par un : on demande ceux de CE combat pendant l'attente
    // (sans cela les 6 s passaient pour rien, puis le combat partait avec des dessins provisoires)
    att.forEach(i => { try { const c = byId(i); if (b3K(c) === 'enn') _('b3Pre')('enn', c) } catch (er) { } });
    if (!att.length) return go();
    const S = _('S'); S.h2charge = 1; _('render')();
    const t = setInterval(() => { if (att.every(i => OKm[i] === 1) || Date.now() - t0 > 6000) { clearInterval(t); S.h2charge = 0; go() } }, 200);
  }

  /* ---------- l'IA du mode (hôte ou seul ; aussi l'Auto des dragons de chacun) ---------- */
  function iaJoue(u) {
    const G = _('G'); if (!G || G.over || u.dead || G.active !== u) return;
    G.asel = null;
    const R = Math.random, al = _('allies')(u), targets = _('targets'), elemMul = _('elemMul');
    const kit = u.team === 1 && u.h2boss && BOSS[u.h2boss];
    if (kit) return bossJoue(u, kit, R);
    let k = u.en >= 100 && u.tpl.ult && !(u.team === 1 && u.h2tr) && u.tpl.ult !== u.tpl.basic ? 'ult' : u.cd === 0 && u.tpl.special && R() < .65 ? 'special' : u.tpl.special2 && !(u.cd2 > 0) && R() < .75 ? 'special2' : u.cd === 0 && u.tpl.special ? 'special' : 'basic';
    if (!u.tpl[k]) k = 'basic';
    const hurt = al.some(a => a.hp / a.max < .8);
    if (k !== 'basic' && u.tpl[k].t === 'allAllies' && !hurt && /Soigne/.test(u.tpl[k].d || '') && !/Protection|jauge|ATQ/.test(u.tpl[k].d || '')) k = 'basic';
    const ty = u.tpl[k].t; let t = u;
    if (ty === 'enemy') {
      let vs = targets(u, k);
      if (u.team === 1) { const g = G.h2vise | 0, w = vs.filter(x => x.own === g); if (w.length) vs = w }   // ciblage équitable
      const sc = x => elemMul(u.tpl.el, x.tpl.el) * 1.5 - x.hp / x.max + R() * .6; t = vs.slice().sort((a, b) => sc(b) - sc(a))[0] || targets(u, k)[0];
    } else if (ty === 'ally') t = al.slice().sort((a, b) => b.atk - a.atk)[0] || u;
    if (window.Pouvoirs) { const z = Pouvoirs.ia(u, k, t); k = z[0]; t = z[1] }
    Co().publie(u, k, t, false);
    _('use')(k, t);
  }
  /* l'IA d'un boss du mode : Glas s'il est chargé ; sinon Écho (2e phase), Balayage, ou Lame sur une cible */
  function bossJoue(u, kit, R) {
    const G = _('G'), T = u.tpl, targets = _('targets'), elemMul = _('elemMul'), foes = _('foes')(u);
    let k = 'basic';
    if (G.h2glas && G.h2glas.pret && T.ult) k = 'ult';
    else if (u.h2ph2 && T.special2 && !(u.cd2 > 0) && R() < .6) k = 'special2';
    else if (T.special && !(u.cd > 0) && foes.length > 1 && R() < .55) k = 'special';
    let t = u;
    if (T[k].t === 'enemy') {
      let vs = targets(u, k); const g = G.h2vise | 0, w = vs.filter(x => x.own === g); if (w.length) vs = w;
      const sc = x => elemMul(T.el, x.tpl.el) * 1.2 - x.hp / x.max + R() * .5; t = vs.slice().sort((a, b) => sc(b) - sc(a))[0] || targets(u, k)[0];
    }
    Co().publie(u, k, t, false);
    _('use')(k, t);
  }
  /* qui joue à la main ? (isAI d'index.html, en h2) */
  function isAI(u) {
    const G = _('G'), C = CC();
    if (u.team === 1 || u.h2ia) return true;
    if (C.solo) return !!(G && G.coop && G.coop.auto);
    if (u.own !== C.moi) return C.seul ? !!(G && G.coop && G.coop.auto) : true;   // partenaire parti : tu reprends ses dragons
    return !!(G && G.coop && G.coop.auto);
  }
  function auto() {
    const G = _('G'), h = mem(); if (!G || !G.coop) return;
    G.coop.auto = !G.coop.auto; h.au = G.coop.auto ? 1 : 0; _('save')(); Co().set({ au: h.au });
    const u = G.active;
    if (G.coop.auto && u && !G.busy && !G.over && u.team === 0 && !Co().attend(u)) { G.busy = true; G.sel = null; _('render')(); return _('later')(() => _('aiTurn')(u), 300) }
    _('render')();
  }

  /* ---------- règles du mode pendant le combat ---------- */
  const enH2 = () => { const G = _('G'); return G && G.kind === 'h2' ? G : null };
  /* équipe de 6 (mode histoire seulement) : places 0, 1, 2 devant et 3, 4 au fond comme d'habitude, + une 3e place au
     fond, dans le prolongement des places 3 et 4 (même écart). Ajoutée à la fin du tableau SLOT d'index.html au 1er
     combat à 6 (les places 0 à 5 ne bougent pas ; un autre fichier qui ajoute aussi une place n'est pas gêné). */
  const PLACE6 = [9.45, -2.9];
  function place6() {
    const SL = _('SLOT'), p = [PLACE6[0] * _('ARX'), PLACE6[1] * _('ARZ')];
    let i = SL.findIndex((s, j) => j > 5 && s && Math.abs(s[0] - p[0]) < 1e-6 && Math.abs(s[1] - p[1]) < 1e-6);
    if (i < 0) { SL.push(p); i = SL.length - 1 }
    return i;
  }
  /* ---------- étiquettes de vie (nom + barre + PV) : jamais l'une sur l'autre, ni sous le journal ou les barres ----------
     Mode histoire seulement (11 unités : les fiches du rang du fond se touchaient). À chaque image, juste après
     placeLabels0 d'index.html et AVANT Effets.place (qui lit les fiches là où elles sont posées) : on relit la place que
     le jeu vient d'écrire (même format de transform, donc effets.js suit), puis on écarte doucement les fiches qui se
     recouvrent (de côté de préférence, d'une fiche au plus) et on sort celles qui passent sous un panneau fixe.
     Tout est fait dans le repère du jeu (ZW × ZH, téléphone tourné compris). Tailles et panneaux relus 4 fois par seconde.
     Le navigateur relit « translate(-50%,0) » en « translate(-50%, 0px) » : les deux formes sont acceptées. */
  const RXL = /translate\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px\s*\)\s*translate\(\s*-50%\s*,\s*(0|0px|-100%)\s*\)(?:\s*scale\(\s*([\d.]+)\s*\))?/;
  const ETQ = { marge: 3, tours: 14, mesure: 250, dxMax: 1.4, dyMax: 3, cible: 12 };   // dyMax 3 : au téléphone, quand la caméra se décale, une fiche doit pouvoir descendre sous tout le journal
  let etqT = 0, etqO = [], etqH = 0;
  function etiquettes(G) {
    const w = _('ZW'), h = _('ZH'), ROT = _('ROT'), now = Date.now(), M = ETQ.marge;
    const jeu = r => ROT ? { l: r.top, r: r.bottom, t: h - r.right, b: h - r.left } : { l: r.left, r: r.right, t: r.top, b: r.bottom };
    const vis = e => e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > .3;
    if (now - etqT > ETQ.mesure) {
      etqT = now; etqO = []; etqH = 0;
      const app = document.getElementById('app'); if (!app) return;
      const hd = app.querySelector('header.top');
      if (vis(hd)) for (const c of hd.children) { if (!c.getClientRects().length) continue; const q = jeu(c.getBoundingClientRect()); if (q.b - q.t > 2 && q.r - q.l > 2) etqH = Math.max(etqH, q.b) }
      const lg = app.querySelector('.logbox');
      if (vis(lg) && lg.textContent.trim()) {   // le journal : seulement ses lignes affichées (la liste peut être plus haute que le texte vu)
        let q = null; for (const li of lg.children) { if (!li.getClientRects().length || getComputedStyle(li).display === 'none') continue; const r = jeu(li.getBoundingClientRect()); if (r.b - r.t < 2) continue; q = q ? { l: Math.min(q.l, r.l), r: Math.max(q.r, r.r), t: Math.min(q.t, r.t), b: Math.max(q.b, r.b) } : r }
        if (q) { const b = jeu(lg.getBoundingClientRect()); etqO.push({ l: b.l, r: b.r, t: b.t, b: Math.min(b.b, q.b + 6) }) }
      }
      ['footer.act', '.h2bandeau', '.tobtn', '.topan'].forEach(s => { const e = app.querySelector(s) || document.querySelector(s); if (vis(e)) { const q = jeu(e.getBoundingClientRect()); if (q.b - q.t > 2 && q.r - q.l > 2) etqO.push(q) } });
      for (const u of G.units) { const el = u.el; if (el) { el._h2w = el.offsetWidth; el._h2h = el.offsetHeight } }
    }
    const L = [];
    for (const u of G.units) {
      const el = u.el;
      if (el && u.h2boss && BOSS[u.h2boss] && BOSS[u.h2boss].court) { const b = el.querySelector('.row b'), t = b && b.lastChild, c = BOSS[u.h2boss].court; if (t && t.nodeType === 3 && t.data !== c) t.data = c }   // étiquette du chef : nom court (sinon « Sire … »)
      if (!el || !u.m || !el._h2w || el.classList.contains('giant')) continue;
      const m = RXL.exec(el.style.transform || ''); if (!m) continue;
      const W = el._h2w, H = el._h2h, k = m[4] ? +m[4] : 1, a0 = m[3] !== '-100%', X = +m[1], Y = +m[2];
      const cy = a0 ? Y + H / 2 : Y - H / 2, hs = H * k / 2, ws = W * k / 2, sel = el.classList.contains('sel') ? ETQ.cible : 0;
      L.push({ el, m, X, Y, a0, k, W, H, x: X, y: cy, x0: X, y0: cy, ws, hs, sel, act: el.classList.contains('active') });
    }
    const top = etqH + M, bot = h - M;
    const box = i => ({ l: i.x - i.ws, r: i.x + i.ws, t: i.y - i.hs - i.sel, b: i.y + i.hs });
    const borne = i => {
      i.x = clamp(i.x, i.x0 - ETQ.dxMax * 2 * i.ws, i.x0 + ETQ.dxMax * 2 * i.ws); i.y = clamp(i.y, i.y0 - ETQ.dyMax * 2 * i.hs, i.y0 + ETQ.dyMax * 2 * i.hs);
      i.x = clamp(i.x, M + i.ws, w - M - i.ws); i.y = clamp(i.y, top + i.hs + i.sel, bot - i.hs);
    };
    L.forEach(borne);                // dans l'écran, sous la barre du haut
    for (let it = 0; it < ETQ.tours; it++) {
      let bouge = 0;
      for (const i of L) {           // panneaux fixes : on sort par le plus court chemin (vers le bas sous le journal, vers le haut au-dessus de la barre d'actions)
        for (const o of etqO) {
          const b = box(i); if (b.r <= o.l || b.l >= o.r || b.b <= o.t || b.t >= o.b) continue;
          const c = [[0, o.b + M - b.t], [0, o.t - M - b.b], [o.l - M - b.r, 0], [o.r + M - b.l, 0]].map(([dx, dy]) => [dx, dy, Math.abs(dx) * 1.15 + Math.abs(dy)]).sort((p, q) => p[2] - q[2]);
          for (const [dx, dy] of c) { const nx = i.x + dx, ny = i.y + dy; if (nx - i.ws < M || nx + i.ws > w - M || ny - i.hs - i.sel < top - .5 || ny + i.hs > bot + .5) continue; i.x = nx; i.y = ny; bouge = 1; break }
          borne(i);
        }
      }
      for (let p = 0; p < L.length; p++) for (let q = p + 1; q < L.length; q++) {   // deux fiches : on les écarte chacune de moitié
        const A = L[p], B = L[q], a = box(A), b = box(B);
        const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l) + M, oy = Math.min(a.b, b.b) - Math.max(a.t, b.t) + M;
        if (ox <= M || oy <= M) continue;
        bouge = 1;
        if (ox <= oy * 1.4) { const s = A.x < B.x || (A.x === B.x && p < q) ? 1 : -1; A.x -= s * ox / 2; B.x += s * ox / 2 }
        else { const s = A.y < B.y || (A.y === B.y && p < q) ? 1 : -1; A.y -= s * oy / 2; B.y += s * oy / 2 }
        borne(A); borne(B);
      }
      if (!bouge) break;
    }
    etiquettes.der = { O: etqO, H: etqH, L: L.map(i => ({ id: i.el.dataset.uid, x0: Math.round(i.x0), y0: Math.round(i.y0), x: Math.round(i.x), y: Math.round(i.y), ws: Math.round(i.ws), hs: Math.round(i.hs) })) };   // pour les contrôles
    for (const i of L) {
      if (Math.abs(i.x - i.x0) < .05 && Math.abs(i.y - i.y0) < .05) continue;
      const Y = i.a0 ? i.y - i.H / 2 : i.y + i.H / 2;
      i.el.style.transform = i.el.style.transform.replace(RXL, `translate(${i.x.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,${i.a0 ? '0' : '-100%'})${i.m[4] ? ' scale(' + i.m[4] + ')' : ''}`);
    }
  }
  /* ---------- boss du mode : un vrai danger (retours du propriétaire, 15/12 : « le sire baillon juste il tank il fais aucun
     dégat, on se fais chier rajoute des attaques et de la vitesse ») ----------
     Un boss = une entrée de BOSS (clé = champ b du chef dans CH). Pour chaque attaque :
       fr   = part des PV MAX de la cible retirée (coups « à la mesure de la cible » : vaut à tout niveau) ;
       zone = touche tous les dragons ; n2 = touche les n2 dragons les plus abîmés ; ph2 = seulement en 2e phase ;
       a    = animation existante du jeu (A / U d'index.html) ; eff / ec = effet posé et sa durée.
     vit  = nombre d'actions des joueurs (vivants, à l'apparition du boss) pour UNE action du boss, avec 6 dragons
            (× √(6 / dragons) avec moins de dragons ; ÷ dz pour une équipe très montée, voir K.bossFort) ; vit2 en 2e phase ;
     ph   = 2e phase sous ph × PV max ; muet = Bâillon tous les « muet » tours du boss (0 = jamais) ;
     glas = l'attaque chargée (ult) est annoncée tous les « glas » tours du boss et tombe à son tour suivant ; si les
            joueurs lui retirent « brise » × ses PV max entre l'annonce et le coup, elle ne fait que moitié ;
     cloche = tours du boss avant qu'une Cloche muette tuée revienne (si aucun instrument n'est debout au moment du
              Bâillon, le chef en relève un tout de suite : la consigne « frappe une Cloche » reste toujours possible).
     Les choix (quelle attaque, quelle cible) sont faits par l'IA de l'hôte et transmis ; tout le reste est calculé
     pareil sur les deux appareils (aucun hasard). */
  const BOSS = {
    /* mini-boss du chapitre 1 : la mécanique du boss « en petit » (UN dragon muet, libéré par un coup de l'autre moitié sur le Diapason) */
    pianissimo: {
      id: 'necro', nom: 'Frère Pianissimo', court: 'Pianissimo', titre: 'Frère Pianissimo et son Diapason', taille: 1.3, teinte: { c: '#5b3f8c', k: .5, e: '#3a1466' },
      vit: 2.0, vit2: 1.7, ph: 0.5, muet: 3, muetUn: 1, muetN: 3, cloche: 5, instr: 'le Diapason de pierre', muetNom: 'Pianissimo !',
      basic: { n: 'Coup de baguette', fr: 0.26, a: ['bolt', { c: ['#ffd166', '#ffffff'] }],
        d: 'Coup de baguette sur un dragon : environ un quart de ses PV.' },
      special: { n: 'Crescendo à l’envers', fr: 0.15, zone: 1, cd: 2, a: ['aoeWave', { c: ['#9b7bff', '#ffd166'] }],
        d: 'Onde de silence sur tous les dragons : environ 15 % de leurs PV.' },
      special2: { n: 'Staccato', fr: 0.21, n2: 2, eff: 'defDown', ec: 2, cd: 2, ph2: 1, a: ['beam', { c: ['#ffd166', '#9b7bff'] }],
        d: '2e phase : frappe les 2 dragons les plus abîmés (environ 21 % de leurs PV) et DÉF− (2 tours).' }
    },
    baillon: {
      id: 'mob_chevalier_neant', nom: 'Sire Bâillon', court: 'Bâillon', titre: 'Sire Bâillon et ses Cloches muettes', taille: 1.8, teinte: { c: '#3a3050', k: .35, e: '#2a0a50' },
      instr: 'une Cloche muette', muetNom: 'Bâillon',
      vit: 2.2, vit2: 1.6, ph: 0.5, muet: 4, glas: 5, brise: 0.12, cloche: 6, frx: 0.9,   // frx : coups × dz^frx contre une équipe très montée (K.frExp sinon)
      basic: { n: 'Lame du Silence', fr: 0.30, eff: 'defDown', ec: 2, a: ['charge', { c: ['#9438ff', '#ffffff'] }],
        d: 'Coup d’épée sur un dragon : environ 30 % de ses PV, et DÉF− (2 tours).' },
      special: { n: 'Balayage de l’Abîme', fr: 0.18, zone: 1, cd: 2, a: ['aoeWave', { c: ['#7a3dff', '#d8c8ff'] }],
        d: 'Balayage sur tous les dragons : environ 18 % de leurs PV.' },
      special2: { n: 'Écho brisé', fr: 0.25, n2: 2, eff: 'offDown', ec: 2, cd: 2, ph2: 1, a: ['beam', { c: ['#c22eff', '#ffffff'] }],
        d: '2e phase : frappe les 2 dragons les plus abîmés (environ 25 % de leurs PV) et ATQ− (2 tours).' },
      ult: { n: 'Glas du Silence', fr: 0.36, zone: 1, a: ['quake', { c: ['#9438ff', '#ffd166'] }],
        d: 'Annoncé un tour avant : environ 36 % des PV de tous les dragons. Retirez-lui environ 12 % de ses PV pendant la charge pour la briser (moitié des dégâts).' }
    }
  };
  /* le gabarit du boss : attaques du kit à la place de celles du modèle (le modèle 3D et les icônes ne changent pas) */
  function bossTpl(tpl, kit) {
    const t = Object.create(tpl), has = _('has');
    ['basic', 'special', 'special2', 'ult'].forEach(k => {
      const A = kit[k]; if (!A) { t[k] = null; return }
      t[k] = { n: A.n, d: A.d, cd: A.cd || 0, t: A.zone || A.n2 ? 'allEnemies' : 'enemy', a: A.a, h2k: k,
        f: (u, c) => {
          const G = enH2(), foes = _('foes'), hit = _('hit'), addEff = _('addEff');
          let L = A.zone ? foes(u) : A.n2 ? foes(u).slice().sort((p, q) => p.hp / p.max - q.hp / q.max || (p.uid < q.uid ? -1 : 1)).slice(0, A.n2) : [c];
          let m = 1;
          if (k === 'ult' && G && G.h2glas) { if (G.h2glas.hp0 - u.hp >= kit.brise * u.max) { m = 0.5; _('log')(`La charge de ${_('N')(u)} a été brisée : le Glas ne frappe qu’à moitié !`) } G.h2glas = null }
          L.forEach(x => {
            if (!x || x.dead) return;
            if (G) G.h2fr = A.fr * m * Math.pow(u.h2dz || 1, kit.frx != null ? kit.frx : K.frExp);   // équipe très montée : coups un peu plus lourds (et boss plus rapide, voir bossVit)
            const r = hit(u, x, 1);
            if (G) G.h2fr = 0;
            if (r && r.ok && A.eff && !x.dead) addEff(x, A.eff, A.ec || 2);
          });
        } };
    });
    // pas d'ultime : la barre d'actions du jeu lit tpl.ult sans test → la case reprend l'attaque de base
    if (!t.ult) t.ult = t.basic;
    return t;
  }
  /* le gabarit d'un ennemi de l'Ordre : nom et attaques de la troupe (ORDRE) à la place de celles du modèle
     (le modèle 3D ne change pas ; pas d'ultime : l'Ordre frappe souvent, sans coup de grâce) */
  function troupeTpl(tpl, T) {
    const t = Object.create(tpl); t.name = T.nom; t.ult = null; t.special2 = null; t.h2part = T.part;
    ['basic', 'special'].forEach(k => {
      const A = T[k]; if (!A) { t[k] = k === 'basic' ? tpl.basic : null; return }
      t[k] = { n: A.n, d: A.d, cd: A.cd || 0, t: A.t || 'enemy', a: A.a, h2k: k, f: (u, c) => {
        const foes = _('foes'), allies = _('allies'), hit = _('hit'), addEff = _('addEff'), heal = _('heal'), shield = _('shield');
        const ty = A.t || 'enemy';
        if (ty === 'enemy' || ty === 'allEnemies') (ty === 'allEnemies' ? foes(u) : [c]).forEach(x => {
          if (!x || x.dead) return; const r = hit(u, x, A.m || 1);
          if (r && r.ok && !x.dead) { if (A.eff) addEff(x, A.eff[0], A.eff[1]); if (A.eff2) addEff(x, A.eff2[0], A.eff2[1]) }
        });
        if (A.soin) { const al = allies(u); (A.soin.tous ? al : [al.slice().sort((p, q) => p.hp / p.max - q.hp / q.max || (p.uid < q.uid ? -1 : 1))[0]]).forEach(x => { if (!x) return; heal(x, A.soin.p); if (A.soin.eff) addEff(x, A.soin.eff[0], A.soin.eff[1]) }) }
        if (A.prot) (A.prot.tous ? allies(u) : [u]).forEach(x => shield(x, A.prot.p));
        if (A.self) A.self.forEach(e => addEff(u, e[0], e[1]));
      } };
    });
    // sans ultime ni spéciale : la barre d'actions du jeu lit ces cases sans test → elles reprennent l'attaque de base
    t.ult = t.basic; if (!t.special) t.special = t.basic;
    return t;
  }
  /* teinte : chaque matériau du modèle (déjà propre à cette unité) tiré vers la couleur de la troupe, avec une lueur ;
     les modèles .glb arrivent un peu après la construction : on réessaie quelques fois */
  /* réglages AFFICHÉS en plus pour un modèle à image (km = part de la couleur, em = lueur) : jamais dans ORDRE ni BOSS (empreinte) */
  const TEINTE_VUE = new Map([[ORDRE.bailleur.teinte, { km: .7, em: .13 }]]);
  const HAB = { baillon: 1 };
  function teinter(m, T) {
    const TH = window.THREE; if (!TH || !m || !T) return;
    const c = new TH.Color(T.c), e = T.e ? new TH.Color(T.e) : null, X = TEINTE_VUE.get(T) || {}; let n = 0;
    let tmp = 0, suite = 0;
    const go = () => {
      // v143 d'index.html : tant que le fichier .glb d'un ennemi n'est pas arrivé, un dessin en code provisoire (m.b3tmp) tient
      // sa place et SES matériaux sont dans m.mats ; quand le fichier arrive ils sont retirés et ceux du modèle les remplacent.
      // On teint donc le provisoire, puis on repasse jusqu'à l'arrivée du vrai modèle (tant qu'il est dans la scène).
      if (m.b3tmp) { tmp = 1; if ((m.outer && m.outer.parent) || n++ < 40) setTimeout(go, 300) }
      else if (tmp) { tmp = 0; suite = 6 }   // le vrai modèle vient d'arriver : quelques passes de plus (.glb en plusieurs morceaux)
      const L = m.mats; if (!L || !L.length) { if (!m.b3tmp && ++n < 40) setTimeout(go, 250); return }
      L.forEach(mt => {
        if (!mt || mt.__h2t) return; mt.__h2t = 1;
        if (mt.color) mt.color.lerp(c, mt.map && X.km ? X.km : (T.k || .45));
        if (mt.map && X.em && mt.emissive) { mt.emissive.copy(c).multiplyScalar(X.em); mt.emissiveIntensity = 1; mt.userData = mt.userData || {}; mt.userData.e = mt.emissive.clone() } else
        if (e && mt.emissive) { mt.emissive.lerp(e, .6); if (mt.emissiveIntensity != null && mt.emissiveIntensity < .6) mt.emissiveIntensity = .6; mt.userData = mt.userData || {}; mt.userData.e = mt.emissive.clone() }
        mt.needsUpdate = true;
      });
      if (m.b3tmp) return;
      if (suite > 0) { suite--; setTimeout(go, 400) }
      else if (m.titanGlb && n < 40 && L.length < 2) { n++; setTimeout(go, 400) }   // .glb en plusieurs morceaux : on repasse
    };
    go();
  }
  /* vitesse du boss : la somme des vitesses des dragons vivants / vit (le boss joue une fois toutes les « vit » actions) */
  function bossVit(G, kit, ph2, dz) {
    const L = G.units.filter(x => x.team === 0 && !x.dead), s = L.reduce((a, x) => a + (+x.tpl.spd || 100), 0);
    // taille de l'équipe au départ (morts compris : un dragon K.O. ne rend pas le boss plus rapide) ; vitE < 0 : contre une petite équipe le boss joue un peu plus souvent
    return Math.max(60, Math.round(s * (dz || 1) / ((ph2 ? kit.vit2 : kit.vit) * Math.pow(TAILLE.max / Math.max(1, G.units.filter(x => x.team === 0).length), CC() && CC().solo ? K.taille.vitE : 0))));
  }
  /* réplique en combat : une ligne dans le journal + un bandeau court (texte « réplique|sous-titre » possible) */
  function dire(u, txt, delai) {
    const G = enH2(); if (!G || !txt) return;
    const p = String(txt).split('|'), nom = (u && u.tpl && u.tpl.name) || '';
    _('log')(`<i>${esc(nom)} : ${esc(p[0])}${p[1] ? ' — ' + esc(p[1]) : ''}</i>`);
    if (_('V')) setTimeout(() => { if (_('G') === G) { try { _('banner')(p[0], 1, p[1] || nom) } catch (er) { } } }, delai || 0);
  }
  const ligne = (L, n) => Array.isArray(L) && L.length ? L[Math.abs(n | 0) % L.length] : '';
  /* début du tour d'une unité (Dragons2.tour) : répliques ; boss et mini-boss (instruments, 2e phase, attaque chargée, muets) */
  function tour(u) {
    const G = enH2(); if (!G) return;
    // une réplique par vague : le 1er ennemi de l'Ordre qui agit (boss : son entrée)
    const rw = G.h2rw || (G.h2rw = {}), w = G.wave | 0;
    if (u.team === 1 && !rw[w]) {
      const R = REPL[u.h2boss || u.h2tr], chef = G.units.some(x => x.team === 1 && x.h2boss);
      if (u.h2boss && R) { rw[w] = 1; dire(u, ligne(R.entree, 0), 700) }
      else if (R && !chef) { rw[w] = 1; dire(u, ligne(R, (G.h2.cb | 0) + w), 300) }
    }
    if (!u.h2boss) return;
    const kit = BOSS[u.h2boss] || {}, V = _('V'), N = _('N');
    // affichage seulement : les bandeaux du jeu se posent tous au même endroit et durent 1,5 s → ceux d'un même tour du chef
    // (rage, réplique, Glas annoncé, Bâillon) passent l'un après l'autre ; classe « h2ban » : titre plus petit, jamais plus large que l'écran
    let apres = 0;
    const pose = (t, sub) => {
      const d = apres; apres += 1600;
      const f = () => { try { if (_('G') !== G) return; _('banner')(t, 1, sub); const e = document.getElementById('fx').lastElementChild; if (e && e.classList.contains('cast')) e.classList.add('h2ban') } catch (er) { } };
      if (d) setTimeout(f, d); else f();
    };
    G.h2bt = (G.h2bt | 0) + 1;
    // les instruments tués (Cloches, Diapason) reviennent au bout de « cloche » tours du chef (même unité, 50 % des PV)
    const releve = c => {
      Object.assign(c, { dead: false, hp: Math.max(1, Math.round(c.max * .5)), eff: [], sh: 0, tm: 0, en: 0, cd: 0, cd2: c.v2 ? 9999 : 0, h2mort: null });
      c.fell = 0; if (V && c.m) { try { _('rm')(c.m.outer); c.m = _('buildChar')(c) } catch (er) { } }
      _('pop')(c, 'DE RETOUR', 'heal');
    };
    G.units.forEach(c => {
      if (c.h2role !== 'cloche' || c.team !== 1) return;
      if (!c.dead) { c.h2mort = null; return }
      if (c.h2mort == null) { c.h2mort = G.h2bt; return }
      if (G.h2bt - c.h2mort >= (kit.cloche || 4)) { releve(c); _('log')(`${N(c)} se remet à ${kit.muetUn ? 'vibrer' : 'sonner'} (${Math.round(c.max * .5)} PV).`) }
    });
    // 2e phase : plus rapide, nouvelle attaque
    if (kit.ph && !u.h2ph2 && u.hp < kit.ph * u.max) {
      u.h2ph2 = 1; u.tpl.spd = bossVit(G, kit, 1, u.h2dz);
      _('log')(`<b>${N(u)} entre dans une rage muette</b> : il frappe plus souvent et lance <i>${esc(kit.special2 ? kit.special2.n : '')}</i>.`);
      _('pop')(u, 'RAGE MUETTE', 'debuff');
      if (V) pose('Rage muette', esc(u.tpl.name) + ' frappe plus vite');
      const R = REPL[u.h2boss]; if (R) { dire(u, ligne(R.ph2, 0), apres || 1600); apres += 1600 }
    }
    // l'attaque chargée : annoncée à un tour, frappe au suivant
    if (G.h2glas) { G.h2glas.pret = 1; u.en = Math.max(u.en || 0, 100) }   // le Glas part sans attendre l'énergie : même valeur sur les deux écrans (l'invité refuse un 'ult' sous 100)
    else if (kit.glas && kit.ult && G.h2bt % kit.glas === kit.glas - 1) {
      G.h2glas = { hp0: u.hp, pret: 0 };
      _('log')(`<b>${N(u)} lève son épée : le ${esc(kit.ult.n)} tombe à son prochain tour !</b> ${CC().solo ? 'Retire' : 'Retirez'}-lui ${Math.round(kit.brise * 100)} % de ses PV avant son tour pour briser la charge.`);
      _('pop')(u, 'CHARGE…', 'debuff');
      if (V) pose(kit.ult.n + ' en approche', (CC().solo ? 'Retire' : 'Retirez') + '-lui ' + Math.round(kit.brise * 100) + ' % de ses PV : le Glas ne fera que moitié');
    }
    const g = G.h2bv | 0;
    if (!kit.muet || G.h2bt % kit.muet !== 0) return;
    G.h2bv = 1 - g;
    let vis = G.units.filter(x => x.team === 0 && !x.dead && x.own === g && !x.h2ia), grp = g;
    if (!vis.length) { grp = 1 - g; vis = G.units.filter(x => x.team === 0 && !x.dead && x.own === grp && !x.h2ia) }
    if (!vis.length) return;
    // mini-boss : UN seul dragon, le plus fort de la moitié visée (ATQ, puis ordre des unités : même choix sur les deux écrans)
    if (kit.muetUn) vis = [vis.slice().sort((p, q) => q.atk - p.atk || (p.uid < q.uid ? -1 : 1))[0]];
    // aucun instrument debout au moment du Bâillon (en Auto les Cloches tombent vite) : le chef en relève UN tout de suite,
    // AVANT de rendre muet — sinon la consigne « frappe une Cloche muette » ne peut pas être suivie avant le retour des
    // Cloches (relecture d'image n° 3). Choix sans tirage, le même sur les deux écrans : la plus anciennement tombée
    // (h2mort, posé ci-dessus pour toutes les mortes), puis l'ordre des unités.
    const ins = G.units.filter(c => c.h2role === 'cloche' && c.team === 1);
    if (ins.length && ins.every(c => c.dead)) {
      const c = ins.slice().sort((p, q) => (p.h2mort | 0) - (q.h2mort | 0) || (p.uid < q.uid ? -1 : 1))[0];
      releve(c); _('log')(`${N(u)} fait signe : ${N(c)} se remet à ${kit.muetUn ? 'vibrer' : 'sonner'} (${Math.round(c.max * .5)} PV).`);
    }
    const nMuet = kit.muetN || 2;
    vis.forEach(x => _('addEff')(x, 'muet', nMuet));
    G.h2muet = grp;
    const nm = G.h2.noms[grp] || '', solo = CC().solo, instr = kit.instr || 'une Cloche muette';
    const parti = !solo && CC().seul ? ' avec un dragon ' + de(esc(G.h2.noms[1 - grp] || 'l’autre Lieur')) : '';   // partenaire parti : c'est toi qui joues ses dragons (affichage seulement)
    // quelqu'un peut-il libérer ? (un instrument debout ET un dragon vivant de l'autre moitié) ; sinon le texte ne le demande pas
    const peut = ins.some(c => !c.dead) && G.units.some(x => x.team === 0 && !x.dead && x.own === 1 - grp);
    const sansAide = 'plus personne ' + (solo ? 'dans la moitié ' + (grp ? 'Haut' : 'Bas') : 'chez ' + esc(G.h2.noms[1 - grp] || 'l’autre Lieur')) + ' pour frapper ' + instr;
    const cible = kit.muetUn ? N(vis[0]) + ' ' + (solo ? '(moitié ' + (grp ? 'Bas' : 'Haut') + ')' : de('<b>' + esc(nm) + '</b>')) : solo ? 'la moitié <b>' + (grp ? 'Bas' : 'Haut') + '</b>' : 'les dragons ' + de('<b>' + esc(nm) + '</b>');
    _('log')(`${N(u)} lance <b>${esc(kit.muetNom || 'Bâillon')}</b> sur ${cible} : MUET. ${!peut ? 'Le silence dure ' + nMuet + ' tours : ' + sansAide : solo ? 'Frappe ' + instr + ' avec un dragon de l’autre moitié' : parti ? 'Frappe ' + instr + parti : 'L’autre Lieur ' + (kit.muetUn ? 'le' : 'les') + ' libère en frappant ' + instr}.`);
    vis.forEach(x => _('pop')(x, kit.muetUn ? 'MUET' : 'BÂILLONNÉ', 'debuff'));
    try { _('sfx')('debuff') } catch (er) { }
    son(kit.muetUn ? 'chut' : 'baillon');
    if (V) {
      const lib = solo && kit.muetUn ? esc(vis[0].tpl.name) + ' (moitié ' + (grp ? 'Bas' : 'Haut') + ') est muet : frappe ' + instr + ' avec la moitié ' + (grp ? 'Haut' : 'Bas') : solo ? 'Moitié ' + (grp ? 'Bas' : 'Haut') + ' muette : frappe ' + instr + ' avec la moitié ' + (grp ? 'Haut' : 'Bas') : (kit.muetUn ? esc(nm) + ' a un dragon muet : ' : 'Dragons ' + de(esc(nm)) + ' bâillonnés : ') + (parti ? 'frappe ' + instr + parti : esc(G.h2.noms[1 - grp] || 'l’autre Lieur') + ', frappe ' + instr + ' pour ' + (kit.muetUn ? 'le' : 'les') + ' libérer');
      const lib0 = (solo ? (kit.muetUn ? esc(vis[0].tpl.name) + ' (moitié ' + (grp ? 'Bas' : 'Haut') + ') muet' : 'Moitié ' + (grp ? 'Bas' : 'Haut') + ' muette') : kit.muetUn ? esc(nm) + ' a un dragon muet' : 'Dragons ' + de(esc(nm)) + ' bâillonnés') + ' ' + nMuet + ' tours : plus personne pour ' + (kit.muetUn ? 'le' : 'les') + ' libérer';
      pose(kit.muetNom || 'Bâillon !', peut ? lib : lib0);
      if (!kit.muetUn) fx('sireBaillonFrappe', u, vis[0]);
    }
  }
  /* bruitages et gestes d'Antigravity (histoire_coop_fx.js / histoire_coop_son.js) : purement visuels ou sonores, jamais sans le son
     du jeu, jamais d'erreur qui remonte ; s'ils manquent, rien ne change */
  function son(id) { try { if (_('SV').snd && window.HistoireCoopSon && HistoireCoopSon.sfx) HistoireCoopSon.sfx(id) } catch (e) { } }
  function fx(f, a, b) { try { if (_('V') && window.HistoireCoopFX && typeof HistoireCoopFX[f] === 'function') { const p = HistoireCoopFX[f](a, b); if (p && p.catch) p.catch(() => { }) } } catch (e) { } }
  /* après chaque action (endTurn) : ciblage équitable, instruments frappés, chef vaincu */
  function apresAction(u) {
    const G = enH2(); if (!G) return;
    const l = G.h2last; G.h2last = null; const cl = G.h2cl; G.h2cl = null;
    // chef vaincu : sa dernière réplique (une fois)
    G.units.forEach(b => { if (b.h2boss && b.dead && !b.h2dit) { b.h2dit = 1; const R = REPL[b.h2boss]; if (R) dire(b, ligne(R.fin, 0)) } });
    if (!l || l.u !== u) return;
    const ab = u.tpl[l.k], ty = ab && ab.t;
    if (u.team === 1 && l.t && l.t.team === 0 && ty === 'enemy') G.h2vise = 1 - (G.h2vise | 0);
    if (cl && G.h2muet != null && cl.own !== G.h2muet) {
      const vis = G.units.filter(x => x.team === 0 && !x.dead && x.own === G.h2muet);
      let n = 0; vis.forEach(x => { const a = x.eff.length; x.eff = x.eff.filter(e => e.k !== 'muet'); if (x.eff.length !== a) { n++; _('pop')(x, 'LIBÉRÉ', 'buff') } });
      if (n) {
        _('log')(`${_('N')(cl.u)} résonne : ${n > 1 ? 'les dragons ' + de('<b>' + esc(G.h2.noms[G.h2muet] || '') + '</b>') + ' retrouvent leur voix' : 'le dragon retrouve sa voix'} !`);
        son('cloche_muette'); fx('clocheMuetteOnde', cl.u, vis);
      }
      G.h2muet = null;
    }
  }
  /* dans hit(), juste avant dmg : coups à la mesure de la cible + plafond par action */
  function partage(pa0, ctx, u, t, d) {
    const G = enH2(); if (!G || !u || !t || u.team === t.team || d <= 0) return pa0.call(ctx, u, t, d);
    if (u.team === 1 && t.team === 0 && !t.h2ia && G.h2fr && u.h2boss) {   // attaque du boss : part des PV max de la cible (voir BOSS)
      const has = _('has'); d = Math.max(1, Math.round(t.max * G.h2fr * (has(t, 'defUp') ? .65 : 1) * (has(t, 'defDown') ? 1.2 : 1) * (_('elemMul')(u.tpl.el, t.tpl.el) > 1 ? 1.15 : 1)));
    } else if (u.team === 1 && t.team === 0 && !t.h2ia && G.h2Patq && t.h2T) d = Math.max(1, Math.round(d * clamp(t.h2T / G.h2Patq, K.mesure[0], K.mesure[1])));
    if (u.team === 0 && t.h2role === 'cloche' && u.own != null) G.h2cl = { own: u.own, u: t };
    let r = pa0.call(ctx, u, t, d);
    if (t.team === 0 && !t.h2ia) {
      const cap = (G.inUlt && u.boss ? K.capUlt : u.h2boss ? K.capBoss : K.cap) * t.max, P = G.h2pris || (G.h2pris = {}), p = P[t.uid] || 0;
      r = Math.max(0, Math.min(r, Math.round(cap - p))); P[t.uid] = p + r;
    }
    return r;
  }

  /* ---------- fin de combat : récompenses (chacun chez soi) ---------- */
  function fin(win) {
    const G = _('G'), SV = _('SV'), h = mem(), x = G.h2, cle = x.cle, c = x.ch, cb = CH[c - 1].combats[x.cb - 1];
    if (Co()) { CC().res = { n: G.coop.n, win }; if (!win) { CC().dsS = CC().dsS || {}; CC().dsS[cle] = (CC().dsS[cle] | 0) + 1 } else if (CC().dsS) CC().dsS[cle] = 0 }
    if (window.__h2sim) { G.rew = win ? { gold: 0 } : { lost: true }; return }
    if (!win) { h.ds[cle] = (h.ds[cle] | 0) + 1; G.rew = { lost: true }; _('save')(); return }
    h.ds[cle] = 0;
    const deja = !!h.w[cle]; h.w[cle] = 1; avance({ t: 'c', ch: c, cb: x.cb });
    // récompenses réparties sur les 5 combats (total du chapitre ≈ 1,3 × celui du lot 1, à 3 combats ; plafond +50 %)
    const n = niveauCompte(), sorte = cb.sorte || 'combat', m = 1 + .15 * (c - 1);
    let gold = sorte === 'boss' ? Math.min(6000, (300 + 60 * n) * m) : sorte === 'mini' ? (180 + 35 * n) * m : (72 + 15 * n) * m;
    let xp = sorte === 'boss' ? 40 + 10 * c : sorte === 'mini' ? 30 + 5 * c : 15 + 3 * c;
    if (G.coop.deux) gold *= 1.2;
    const rw = { first: !deja, deux: !!G.coop.deux };
    if (deja) {
      if (h.j.d !== jour()) { h.j.d = jour(); h.j.n = 0 }
      if (h.j.n >= (window.Limites ? Limites.max('h2') : 10)) { gold = 0; xp = 0; rw.plafond = 1 } else { h.j.n++; gold *= .25; xp *= .25; rw.rejoue = 1 }
    }
    rw.gold = Math.round(gold); rw.cxp = Math.round(xp);
    if (sorte === 'mini' && !deja) { rw.gems = 10 + 5 * c; SV.gems += rw.gems }   // petit bonus : 1re victoire sur le mini-boss
    if (sorte === 'boss' && !deja) { rw.gems = 20 + 10 * c; rw.chest = CH[c - 1].coffre; SV.gems += rw.gems; SV.chests[rw.chest] = (SV.chests[rw.chest] | 0) + 1 }
    if (sorte === 'boss') h.c = Math.max(h.c | 0, Math.min(7, c + 1));
    h.r = CC().moi === 0 ? 'haut' : 'bas';
    SV.gold += rw.gold; G.rew = rw; pagesChron(); _('save')();
  }
  /* où on en est dans le chapitre, pour la fenêtre de fin (« Combat 2 sur 5 gagné · prochain : le mini-boss ») + parcours compact.
     Utilisé par finBox (sans butin.js) et glissé dans l'écran de butin.js (endBox, voir init) : butin.js ne garde de finBox que
     le titre, l'histoire et les boutons. */
  function ouFin(G) {
    const r = G.rew || {}, x = G.h2, ch = CH[x.ch - 1], cb = ch && ch.combats[x.cb - 1]; if (!cb) return '';
    const L = etapes(x.ch), ic = idxEtape({ ch: x.ch, t: 'c', cb: x.cb }), nb = ch.combats.length; if (ic < 0) return '';
    const nx = L.find((y, j) => j > ic && y.t === 'c'), quoi = cb.sorte === 'boss' ? `Boss vaincu (combat ${x.cb} sur ${nb})` : cb.sorte === 'mini' ? `Mini-boss vaincu (combat ${x.cb} sur ${nb})` : `Combat ${x.cb} sur ${nb} gagné`;
    const ligne = r.lost ? `Combat ${x.cb} sur ${nb} : on le rejoue` : `${quoi} · prochain : ${nx ? libGo(nx) : 'la fin du chapitre'}`;
    const P = { n: x.ch, L, ici: r.lost ? ic : ic + 1 < L.length ? ic + 1 : -1, ok: L.map((y, j) => j < ic || (j === ic && !r.lost)) };
    return `<div class="h2fv"><p>${esc(ligne)}</p>${parcoursHtml(P, { mini: 1 })}</div>`;
  }
  function finBox() {
    const G = _('G'), r = G.rew || {}, C = CC(), x = G.h2, ch = CH[x.ch - 1], cb = ch.combats[x.cb - 1], pp = C.pp, autre = pp && pp.n ? esc(pp.n) : 'ton partenaire';
    const enLigne = C.on && !C.seul, attendre = C.et && C.pr >= C.et.n && enLigne && !(pp && +pp.pr >= C.et.n);
    const curLt = _('curLt'), CHS = _('CH');
    let boutons;
    if (C.et && C.et.n > G.coop.n && C.on && !C.seul && C.et.t !== 'l') boutons = `<span class="h2att">${esc(C.msg || 'Combat en cours chez ' + autre + ' : tu entres au prochain.')}</span><button class="btn big" data-x="h2:ecran">OK</button><button class="btn ghost" data-x="h2:quitter">Quitter la partie</button>`;
    else if (!C.et || C.et.n !== G.coop.n) boutons = `<button class="btn big" data-x="h2:quitter">Retour</button>`;
    else if (attendre) boutons = `<span class="h2att">En attente ${de(autre)}…</span><button class="btn ghost" data-x="h2:quitter">Quitter la partie</button>`;
    else boutons = `<button class="btn big" data-x="h2:pret">${r.lost ? 'Réessayer' : 'Continuer'}</button><button class="btn ghost" data-x="h2:quitter">Quitter la partie</button>`;
    // l'état du partenaire est DANS la rangée de boutons : l'écran de butin (butin.js) garde la fenêtre en mémoire, seule cette rangée est remise à jour (voir endBox)
    const etat = enLigne && pp ? (pp.pr >= (C.et && C.et.n) ? `<span class="h2ok">${autre} : prêt(e) ✓</span>` : '') : '';
    const ou = ouFin(G);
    if (r.lost) return `<div class="endbox t1"><h2>Défaite</h2><p>${cb.chef ? esc(cb.nom) : 'L’Ordre du Silence'} a gagné cette fois. ${C.solo ? 'Réessaie' : 'Réessayez'} : le Sceau aide un peu plus à chaque défaite de suite (à partir de la 2e).${cb.chef && cb.chef.b === 'baillon' ? ' Quand une moitié de l’équipe est bâillonnée, l’autre la libère en frappant une Cloche muette.' : ''}</p>${ou}<div class="rowb">${etat}${boutons}</div></div>`;
    const lt = [];
    if (r.gold) lt.push(curLt(r.gold, '', 'or'));
    if (r.gems) lt.push(curLt(r.gems, 'gm', 'gemmes', .12));
    if (r.chest && CHS[r.chest]) lt.push(`<div class="lt new" style="animation-delay:.3s"><span class="chest sm" style="--c:${CHS[r.chest].c}"><i></i></span><span><b>${CHS[r.chest].n}</b></span></div>`);
    const note = r.plafond ? '<p class="sub">Plus de récompense aujourd’hui pour les combats rejoués (' + (window.Limites ? Limites.max('h2') : 10) + ' par jour).</p>' : r.gems && !r.chest ? '<p class="sub">Première victoire sur le mini-boss : gemmes en bonus.</p>' : r.rejoue ? '<p class="sub">Combat déjà gagné : 25 % de la récompense.</p>' : r.deux ? '<p class="sub">À deux : +20 % d’or.</p>' : '';
    return `<div class="endbox t0"><h2>Victoire</h2>${ou}${cb.fin ? '<p class="story">' + esc(cb.fin) + '</p>' : ''}<div class="loot">${lt.join('')}</div>${note}<div class="rowb">${etat}${boutons}</div></div>`;
  }

  /* ---------- l'écran du mode ---------- */
  const S0 = () => _('S');
  function pick(attr, list, max) { try { return _('teamPick')(attr, list, max) } catch (e) { return '' } }
  function vignettes(ids, coul) { const byId = _('byId'), pic = _('pic'); return ids.map(id => { const c = byId(id); return c ? `<span class="h2v" style="--o:${coul}" title="${esc(c.name)}">${pic(c)}<small>${esc(c.name)}</small></span>` : '' }).join('') }

  /* ---------- menu : chapitres, parcours « Tu es ici », Chroniques ----------
     Demande du propriétaire (15/12) : « améliore le menu, qu'on vois a quel partie du chapitre on est ».
     Le parcours lit etapes(n) (l'ordre exact du chapitre) : un nouveau chapitre s'affiche sans rien changer ici.
     Pictogrammes dessinés (SVG, même trait que debloc.js), pas d'émoji. */
  const SVGI = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const ICO = {
    scene: SVGI('<path d="M3 5.5c3-1.2 6-1 9 1.3v13c-3-2.2-6-2.5-9-1.3z"/><path d="M21 5.5c-3-1.2-6-1-9 1.3v13c3-2.2 6-2.5 9-1.3z"/>'),
    combat: SVGI('<path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6M16 16l4 4M19 21l2-2"/><path d="M14.5 6.5L18 3h3v3l-3.5 3.5"/><path d="M5 14l4 4M7 17l-3 3M3 19l2 2"/>'),
    mini: SVGI('<path d="M8.5 20v2h7v-2"/><path d="M16 20a2 2 0 0 0 1.6-3.2 8 8 0 1 0-11.2 0A2 2 0 0 0 8 20z"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/>'),
    boss: SVGI('<path d="M3 7.5l4.6 4L12 4l4.4 7.5L21 7.5 19 18H5z"/><path d="M5 21.5h14"/>'),
    fin: SVGI('<path d="M5 22V3"/><path d="M5 4h13l-2.5 4.5L18 13H5"/>'),
    ok: SVGI('<path d="M5 12.5l4.5 4.5L19 7"/>'),
    lock: SVGI('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    coffre: SVGI('<path d="M3 11h18v9H3z"/><path d="M3 11a9 6 0 0 1 18 0"/><path d="M10.5 13h3v3.5h-3z"/>'),
    duo: SVGI('<circle cx="8" cy="8" r="3.2"/><circle cx="16.5" cy="9" r="2.8"/><path d="M2.5 20a5.5 5.5 0 0 1 11 0M13.5 20a4.5 4.5 0 0 1 8.5-1.5"/>'),
    cle: SVGI('<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>'),
    seul: SVGI('<circle cx="12" cy="8" r="3.6"/><path d="M5 21a7 7 0 0 1 14 0"/>'),
    x: SVGI('<path d="M6 6l12 12M18 6L6 18"/>')
  };
  const sorteDe = x => x.id === 'fin' ? 'fin' : x.sorte === 'boss' ? 'boss' : x.sorte === 'mini' ? 'mini' : x.t === 'c' ? 'combat' : 'scene';
  /* sous la pastille (ordinateur) ; en toutes lettres (« Tu es ici ») ; dans le bouton principal (« Continuer : … ») */
  const libCourt = x => x.id === 'fin' ? 'Fin' : x.id === 'ouv' ? 'Début' : x.sorte === 'boss' ? 'Boss' : x.sorte === 'mini' ? 'Mini-boss' : x.t === 'c' ? 'Combat ' + x.cb : 'Scène';
  const libLong = x => x.sorte === 'boss' ? 'Boss : ' + x.titre : x.sorte === 'mini' ? 'Mini-boss : ' + x.titre : x.t === 'c' ? 'Combat ' + x.cb + ' : ' + x.titre : x.id === 'fin' || x.id === 'ouv' ? x.titre : 'Scène : ' + x.titre;
  const libGo = x => x.sorte === 'boss' ? 'le boss' : x.sorte === 'mini' ? 'le mini-boss' : x.t === 'c' ? 'combat ' + x.cb : x.id === 'fin' ? 'la fin du chapitre' : 'scène « ' + x.titre + ' »';
  const gagnes = n => { const h = mem(), ch = CH[n - 1]; return ch ? ch.combats.filter((c, i) => h.w[n + '.' + (i + 1)]).length : 0 };
  const coffreOk = n => { const ch = CH[n - 1], h = mem(); if (!ch) return false; const i = ch.combats.findIndex(c => c.sorte === 'boss'); return i >= 0 && !!h.w[n + '.' + (i + 1)] };
  const coffreInfo = n => { try { const c = CH[n - 1] && _('CH')[CH[n - 1].coffre]; return c ? { c: c.c, n: c.n } : { c: OR, n: 'Coffre' } } catch (e) { return { c: OR, n: 'Coffre' } } };
  /* chapitre choisi : celui qu'on a touché, sinon le premier sorti pas fini, sinon le dernier sorti */
  function chapChoisi() { const v = S0().h2chv | 0; if (CH[v - 1]) return v; const c = CH.find(c => !chapFini(c.n)); return c ? c.n : CH.length }
  /* position d'après MA sauvegarde : étapes faites, étape de reprise (-1 = chapitre fini, rien en cours) */
  function posPropre(n) {
    const L = etapes(n), h = mem(); if (!L.length) return null;
    const rej = !!(h.pos && h.pos.ch === n && h.pos.i > 0 && h.pos.i < L.length), fini = chapFini(n);
    return { n, L, ici: fini && !rej ? -1 : reprise(n), ok: L.map(x => faite(n, x)), fini };
  }
  /* position de l'hôte, envoyée à l'invité au salon (clé de présence ps = « chapitre:étape:faites ») */
  function posTxt(n) { const P = posPropre(n || chapChoisi()); return P ? P.n + ':' + P.ici + ':' + P.ok.map(b => b ? 1 : 0).join('') : null }
  const lirePs = s => { const m = /^(\d+):(-?\d+):([01]{0,40})$/.exec(String(s || '')); return m ? { ch: +m[1], i: +m[2], b: m[3] } : null };
  /* position affichée : pendant une partie, l'étape en cours (la même sur les deux écrans, invité rechargé compris) ;
     invité au salon : celle de l'hôte (c'est lui qui lance) ; sinon, ma sauvegarde */
  function pos(n) {
    const C = CC(), e = C && C.et;
    if (e && e.t !== 'l' && (C.on || C.solo) && (!n || e.ch === n)) { const i = idxEtape(e), L = etapes(e.ch); if (i >= 0) return { n: e.ch, L, ici: i, ok: L.map((x, j) => j < i), run: 1 } }
    if (C && C.on && !C.host && C.pp) {
      const p = lirePs(C.pp.ps);
      if (p && CH[p.ch - 1] && (!n || p.ch === n)) { const L = etapes(p.ch); return { n: p.ch, L, ici: p.i < L.length ? p.i : -1, ok: L.map((x, j) => p.b[j] === '1'), fini: p.i < 0, hote: 1 } }
    }
    return posPropre(n || chapChoisi());
  }
  function parcoursHtml(P, o) {
    o = o || {}; if (!P) return '';
    const li = P.L.map((x, j) => {
      const s = j === P.ici ? 'ici' : P.ok[j] ? 'ok' : 'av', k = sorteDe(x);
      return `<li class="h2pa k-${k} ${s}" data-s="${s === 'ici' ? 'I' : s === 'ok' ? 'V' : '-'}" title="${esc(libLong(x))}${s === 'ok' ? ' (fait)' : ''}"><i>${ICO[k]}${s === 'ok' ? `<em>${ICO.ok}</em>` : ''}</i>${o.mini ? '' : `<span>${esc(libCourt(x))}</span>`}</li>`;
    }).join('');
    return `<ol class="h2pc${o.mini ? ' h2mi' : ''}" aria-label="Étapes du chapitre ${P.n}">${li}</ol>`;
  }
  function iciHtml(P, o) {
    o = o || {}; if (!P) return '';
    const x = P.L[P.ici];
    if (!x) return `<p class="h2ici fini">${ICO.ok}<b>Chapitre ${P.n} terminé${coffreOk(P.n) && !P.hote ? ' · ' + esc(coffreInfo(P.n).n.toLowerCase()) + ' obtenu' : ''}</b>${o.suite ? `<small>${o.suite}</small>` : ''}</p>`;
    return `<p class="h2ici k-${sorteDe(x)}"><span class="h2tu">${o.lib || 'Tu es ici'}</span><b>${esc(libLong(x))}</b>${o.suite ? `<small>${o.suite}</small>` : ''}</p>`;
  }
  /* bloc du chapitre : titre, état, parcours, « Tu es ici » (o.mini : version compacte, pour le salon et les attentes) */
  function chapPanel(P, o) {
    o = o || {}; if (!P) return '';
    const ch = CH[P.n - 1], nb = ch.combats.length, ga = P.L.filter((x, j) => x.t === 'c' && P.ok[j]).length;
    const etat = P.ici < 0 ? `<span class="h2et ok">${ICO.ok}Terminé</span>` : P.ok.some(Boolean) ? `<span class="h2et">${ga} / ${nb} combats</span>` : `<span class="h2et nv">${nb} combats, dont un mini-boss et le boss</span>`;
    return `<section class="h2box h2chap${o.mini ? ' h2mi' : ''}"><div class="h2chh"><h3><small>Chapitre ${P.n}</small>${esc(ch.titre)}</h3>${etat}${o.qui || ''}</div>${parcoursHtml(P, o)}${iciHtml(P, o)}${o.bas || ''}</section>`;
  }
  /* les 6 chapitres en cartes : terminé (coche + coffre obtenu), en cours (« 3 / 5 combats »), prochain, pas encore sorti */
  function chapitres() {
    const sel = chapChoisi(); let html = '';
    for (let n = 1; n <= NCH; n++) {
      const ch = CH[n - 1];
      if (!ch) { html += `<div class="h2ch lock"><b>Chapitre ${n}</b><span>${esc(TITRES_PROCHAINS[n - 2] || '')}</span><small>${ICO.lock}À venir</small></div>`; continue }
      const fini = chapFini(n), ga = gagnes(n), nb = ch.combats.length, libre = n === 1 || chapFini(n - 1), cf = coffreInfo(n);
      const et = fini ? `<small class="ok">${ICO.ok}Terminé${coffreOk(n) ? `<span class="h2cf" style="color:${cf.c}" title="${esc(cf.n)} obtenu">${ICO.coffre}</span>` : ''}</small>`
        : ga || reprise(n) > 0 ? `<small class="cours">En cours · ${ga} / ${nb} combats</small>`
        : libre ? `<small class="cours">${n === 1 ? 'À commencer' : 'Prochain'}</small>` : `<small>${ICO.lock}Verrouillé</small>`;
      html += `<button class="h2ch${n === sel ? ' on' : ''}${libre ? '' : ' lock'}" data-x="h2:chv:${n}"${libre ? '' : ' disabled'}><b>Chapitre ${n}</b><span>${esc(ch.titre)}</span>${et}</button>`;
    }
    return `<div class="h2chs">${html}</div>`;
  }
  /* bouton principal : il dit exactement ce qui va se passer (reprise à la 1re étape pas faite, ou là où on s'est arrêté en rejouant) */
  function boutonsGo(ok, n) {
    n = n || chapChoisi(); const P = posPropre(n); if (!P) return '';
    const i = P.ici, dis = ok ? '' : ' disabled';
    const lib = i > 0 ? 'Continuer : ' + libGo(P.L[i]) : i < 0 ? 'Rejouer le chapitre ' + n : 'Commencer le chapitre ' + n;
    return `<button class="btn big h2go" data-x="h2:go:${n}"${dis}>${esc(lib)}</button>${i > 0 ? `<button class="btn ghost" data-x="h2:go0:${n}"${dis}>Recommencer le chapitre</button>` : ''}`;
  }
  /* Chroniques du mode : une page par étape finie, les personnages et l'Ordre du Silence rencontrés (fenêtre à onglets) */
  function chronListe() { const L = []; CH.forEach(ch => ch.etapes.forEach(x => { const c = ch.chron && ch.chron[x.id]; if (c) L.push({ id: 'h2-c' + ch.n + '-' + x.id, n: ch.n, c, ok: faite(ch.n, x) }) })); return L }
  const fiche = k => k.slice(0, 2) === 'p:' ? PERSOS[k.slice(2)] : ORDRE[k];
  function chronBouton() { const L = chronListe(), ok = L.filter(x => x.ok).length; return `<button class="btn ghost h2cb" data-x="h2:chron">${ICO.scene}<span>Chroniques</span><small>${ok}/${L.length}</small></button>` }
  function chronHtml() {
    const S = S0(); if (!S.h2chr) return '';
    const L = chronListe(), vus = {}; L.forEach(x => { if (x.ok) x.c.fiches.forEach(k => vus[k] = 1) });
    const PK = Object.keys(PERSOS), OK = Object.keys(ORDRE), t = ['recit', 'persos', 'ordre'].includes(S.h2cht) ? S.h2cht : 'recit';
    const nb = a => a.filter(Boolean).length;
    const og = (k, lib, n, m) => `<button class="h2og${t === k ? ' on' : ''}" data-x="h2:cht:${k}">${lib}<small>${n}/${m}</small></button>`;
    const inconnu = `<div class="h2fi lock">${ICO.lock}<b>???</b><span>Pas encore rencontré.</span></div>`;
    const att = a => a ? `<span class="h2at"><b>${esc(a.n)}</b> : ${esc(a.d || '')}</span>` : '';
    let corps = '', ch0 = 0;
    if (t === 'persos') corps = `<div class="h2fis">${PK.map(k => { const p = PERSOS[k]; return vus['p:' + k] ? `<div class="h2fi"><b>${esc(p.nom)}</b><small>${esc(p.role)}</small><span>${esc(p.part)}</span></div>` : inconnu }).join('')}</div>`;
    else if (t === 'ordre') corps = `<p class="sub h2cx">Les serviteurs de Sourdine. Chaque sorte a sa particularité : bon à savoir avant le combat.</p><div class="h2fis">${OK.map(k => { const p = ORDRE[k]; return vus[k] ? `<div class="h2fi en"><b>${esc(p.nom)}</b><small>${esc(p.role)}</small><span>${esc(p.part)}</span>${att(p.special)}</div>` : inconnu }).join('')}</div>`;
    else corps = L.map((x, j) => { const h = x.n !== ch0 ? `<h5>Chapitre ${x.n} · ${esc(CH[x.n - 1].titre)}</h5>` : ''; ch0 = x.n; return h + (x.ok ? `<article class="h2pg1"><h4><small>${j + 1}</small>${esc(x.c.titre)}</h4><p>${esc(x.c.texte)}</p></article>` : `<article class="h2pg1 lock"><h4><small>${j + 1}</small>${ICO.lock}Page à découvrir en jouant</h4></article>`) }).join('');
    return `<div class="h2cm"><div class="h2cmb" role="dialog" aria-label="Chroniques"><div class="h2cmh"><h3>${ICO.scene}Chroniques</h3><nav>${og('recit', 'Récit', nb(L.map(x => x.ok)), L.length)}${og('persos', 'Personnages', nb(PK.map(k => vus['p:' + k])), PK.length)}${og('ordre', 'L’Ordre du Silence', nb(OK.map(k => vus[k])), OK.length)}</nav><button class="btn ghost h2fx" data-x="h2:chron" aria-label="Fermer" title="Fermer">${ICO.x}</button></div><div class="h2cmc">${corps}</div></div></div>`;
  }
  /* les mêmes pages dans les Chroniques du jeu (onglet Histoire) : ajoutées au démarrage, ouvertes quand l'étape est finie */
  function pagesChron() { try { if (!window.Histoire || !Histoire.page) return; chronListe().forEach(x => { if (x.ok) Histoire.page(x.id) }) } catch (e) { } }

  function vue() {
    const S = S0(), SV = _('SV'), C = CC(), h = mem(), nav = _('nav'), D = window.Duel ? Duel.etat : {};
    try { _('b3Pre')('mob') } catch (e) { }
    if (_('SV').debl && _('SV').debl.h2 === 1) { SV.debl.h2 = 2; _('save')() }
    let corps = '';
    const msg = [C.err, C.msg, (S.h2net && !C.on && D.bad && D.msg) ? D.msg + (/deux joueurs/.test(D.msg) ? ' Si tu étais dans cette partie (autre appareil, navigation privée), ta place y est encore réservée : demande à ton partenaire de quitter la partie et d’en créer une nouvelle.' : '') : ''].filter(Boolean).map(m => `<p class="h2msg">${esc(m)}</p>`).join('');
    const enCours = (C.on || C.solo) && C.et && C.et.t !== 'l', accueil = !(S.h2net && !C.on) && !enCours && !(C.on || C.solo);
    if (S.h2net && !C.on) {
      corps = `<section class="h2box"><p>${D.bad ? '' : 'Connexion au serveur du jeu…'}</p><div class="rowb"><button class="btn ghost" data-x="h2:annuler">Annuler</button></div></section>`;
    } else if (enCours) {
      const e = C.et, pp = C.pp, autre = pp && pp.n ? esc(pp.n) : 'ton partenaire';
      const txt = e.t === 's' ? (C.pr >= e.n ? (C.on && !C.seul ? `Cinématique terminée. En attente ${de(autre)}…` : 'Un instant…') : 'Cinématique…')
        : C.pr >= e.n ? `En attente ${de(autre)}…` : esc(C.msg || 'Le combat se prépare…');
      const bas = `<p class="h2txt">${S.h2charge ? 'Les ennemis arrivent…' : txt}</p><div class="rowb">${e.t === 's' && C.pr < e.n && !(window.Histoire && Histoire._H && Histoire._H.on) ? '<button class="btn" data-x="h2:revoirsc">Voir la cinématique</button>' : ''}<button class="btn ghost" data-x="h2:quitter">Quitter la partie</button></div>`;
      corps = chapPanel(pos(e.ch), { mini: 1, lib: 'En ce moment', bas });
    } else if (C.on || C.solo) corps = salonHtml();
    else corps = accueilHtml();
    const pseudo = accueil ? `<label class="h2l">Ton pseudo <input id="h2n" class="h2in" maxlength="16" value="${esc(SV.name || '')}" placeholder="Lieur"></label>` : '';
    return nav('Histoire à deux') + `<main class="pg h2pg"><div class="h2tete"><div class="h2tt"><h2>La Voleuse de Voix</h2><p class="sub">À jouer à deux, chacun sur son appareil, ou seul.</p></div><div class="h2tr">${pseudo}${chronBouton()}</div></div>${msg}${corps}${chronHtml()}</main>`;
  }
  function accueilHtml() {
    const S = S0(), lock = !ouvert(), lvl = (window.Debloc && Debloc.seuils && Debloc.seuils.h2) || 5;
    const code = (S.h2code || '').toUpperCase(), P = pos();
    const suite = P && P.ici < 0 ? 'Tu peux le rejouer, seul ou à deux.' : P && P.ici > 0 ? 'Crée une partie ou joue seul pour continuer.' : '';
    const verrou = lock ? `<small class="h2lock">${ICO.lock}Au niveau de compte ${lvl}</small>` : '';
    return `${chapitres()}${chapPanel(P, { suite })}
    <section class="h2box h2modes"><div class="h2cols">
      <div class="h2col"><h3>${ICO.duo}Créer une partie à deux</h3><p class="sub"><b>3 dragons chacun</b>, 6 dans l’équipe. Tu reçois un code à envoyer.</p>
       <button class="btn big" data-x="h2:creer"${lock ? ' disabled' : ''}>Créer</button>${verrou}</div>
      <div class="h2col"><h3>${ICO.cle}Rejoindre</h3><p class="sub">Tape le code reçu (5 lettres). Possible à tout niveau.</p>
       <div class="h2row"><input id="h2c" class="h2in code" maxlength="5" value="${esc(code)}" placeholder="CODE" autocomplete="off"><button class="btn big" data-x="h2:rejoindre">Rejoindre</button></div></div>
      <div class="h2col"><h3>${ICO.seul}Jouer seul</h3><p class="sub"><b>6 dragons</b> : 3 « Haut » pour toi, 3 « Bas » pour ${LIEUR2}, ton 2e Lieur.</p>
       <button class="btn big" data-x="h2:seul"${lock ? ' disabled' : ''}>Jouer seul</button>${verrou}</div>
     </div></section>`;
  }
  function salonHtml() {
    const C = CC(), SV = _('SV'), D = window.Duel ? Duel.etat : {}, pp = C.pp, h = mem();
    if (C.solo) {
      const L = eqSolo(), nb = besoinSolo(), assez = possedes().length >= TAILLE.soloMin, ok = assez && L.length >= nb, mh = moitie(L.length), P = pos();
      const manque = !assez ? `<p class="h2msg">Il te faut au moins ${TAILLE.soloMin} dragons pour jouer seul.</p>`
        : L.length < nb ? `<p class="h2att">Choisis encore ${nb - L.length} dragon${nb - L.length > 1 ? 's' : ''} (${L.length}/${nb}).</p>` : '';
      return `${chapPanel(P, { mini: 1, lib: P && P.ici > 0 ? 'On reprend à' : 'On commence par' })}<section class="h2box"><h3>Ton équipe : ${nb} dragons</h3><p class="sub">${moitie(nb) > 1 ? 'Les ' + moitie(nb) + ' premiers sont' : 'Le premier est'} ta moitié « Haut » (or), ${nb - moitie(nb) > 1 ? 'les ' + (nb - moitie(nb)) + ' suivants' : 'le suivant'} la moitié « Bas » (violet), jouée pour ${LIEUR2}, ton 2e Lieur.</p>
        <div class="h2eq"><div><b style="color:${OR}">Haut</b> ${vignettes(L.slice(0, mh), OR)}</div><div><b style="color:${VIOLET}">Bas</b> ${vignettes(L.slice(mh), VIOLET)}</div></div>
        <div class="rowb h2gob">${boutonsGo(ok, P && P.n)}<label class="h2rv"><input type="checkbox" data-x="h2:revoir"${S0().h2revoir ? ' checked' : ''}> Revoir les cinématiques</label><button class="btn ghost" data-x="h2:quitter">Retour</button></div>
        ${manque}${pick('data-h2p', L, TAILLE.solo)}</section>`;
    }
    const la = !!(D.pair && D.la), autre = pp && pp.n ? esc(pp.n) : '', L = eqNet();
    const sesIds = pp && pp.fx ? String(pp.fx).split(',').map(x => x.split('~')[0]).filter(Boolean) : [];
    const max = TAILLE.net, nb = besoinNet(), monOk = !!(_('NET').me.ok), sonOk = !!(pp && pp.ok && la), trop = L.length + sesIds.length > TAILLE.max;
    const lien = location.origin + location.pathname + '?h2=' + C.code;
    const statut = pp && D.pair && pp.hv == null ? (C.host ? 'Connexion de ton partenaire…' : 'Connexion à l’hôte…') : !pp || !D.pair ? (C.host ? 'En attente de ton partenaire…' : 'Connexion à l’hôte…') : !la ? `${autre} se reconnecte…` : sonOk ? `${autre} : prêt(e) ✓` : `${autre} choisit ses dragons…`;
    const coul = C.moi === 0 ? OR : VIOLET, coulA = C.moi === 0 ? VIOLET : OR;
    // qui est prêt (les deux pastilles, dans l'ordre Haut / Bas)
    const pret = (nm, c, okk, att) => `<span class="h2pr${okk ? ' ok' : ''}" style="--o:${c}">${okk ? ICO.ok : ''}<b>${nm}</b><small>${okk ? 'prêt(e)' : att}</small></span>`;
    const moi = pret('Toi', coul, monOk, 'choisit'), lui = pret(autre || '…', coulA, sonOk, pp && D.pair ? (la ? 'choisit' : 'se reconnecte') : 'attendu');
    const qui = `<span class="h2qui">${C.moi === 0 ? moi + lui : lui + moi}</span>`;
    const P = pos(), lib = !P || P.ici < 0 ? '' : P.ici > 0 ? 'On reprend à' : 'On commence par';
    const deQui = !C.host && autre ? `Partie ${de(autre)} : c’est l’hôte qui lance` : '';
    return `${chapPanel(P, { mini: 1, qui, lib, suite: deQui })}<section class="h2box">
      <div class="h2code">${C.host ? `<span>Code de la partie</span><b>${esc(C.code)}</b><button class="btn ghost" data-x="h2:inviter">Copier le lien</button>` : `<span>Partie ${de(autre || 'l’hôte')}</span><b>${esc(C.code)}</b>`}<p class="h2stat${sonOk ? ' ok' : ''}">${statut}</p></div>
      ${S0().h2inv ? `<p class="sub">${esc(S0().h2inv)}</p>` : ''}
      <div class="h2eq"><div><b style="color:${coul}">Toi : ${C.moi === 0 ? 'Lieur du Haut' : 'Lieur du Bas'}</b> ${vignettes(L, coul)}</div>${sesIds.length ? `<div><b style="color:${coulA}">${autre}</b> ${vignettes(sesIds, coulA)}</div>` : ''}</div>
      <h3>Tes dragons : ${nb} (${nb + (sesIds.length && sonOk ? sesIds.length : TAILLE.net)} en tout dans l’équipe)</h3>
      ${!monOk && L.length < nb ? `<p class="h2att">Choisis encore ${nb - L.length} dragon${nb - L.length > 1 ? 's' : ''} (${L.length}/${nb}).</p>` : ''}
      <div class="rowb h2gob">${monOk ? `<button class="btn ghost" data-x="h2:pasPret">Changer</button>` : `<button class="btn big" data-x="h2:ok"${L.length >= nb ? '' : ' disabled'}>Prêt</button>`}
       ${C.host ? boutonsGo(monOk && sonOk && !trop, P && P.n) : `<span class="h2att">${monOk ? 'L’hôte lance le chapitre.' : ''}</span>`}
       ${trop ? '<span class="h2att">6 dragons au plus : l’un de vous en retire un.</span>' : ''}
       <label class="h2rv"><input type="checkbox" data-x="h2:revoir"${S0().h2revoir ? ' checked' : ''}> Revoir les cinématiques</label>
       <button class="btn ghost" data-x="h2:quitter">Quitter la partie</button></div>
      ${pick('data-h2p', L, max)}
      <p class="sub">Lien d’invitation : <code>${esc(lien)}</code></p></section>`;
  }
  /* ---------- commandes (data-x="h2:…") ---------- */
  function nom() { const i = document.getElementById('h2n'), SV = _('SV'); if (i) { const v = i.value.trim().slice(0, 16); if (v && v !== SV.name) { SV.name = v; _('save')() } } }
  function x(a, b) {
    const S = S0(), C = CC(), render = _('render');
    if (a !== 'revoir') { C.err = '' }
    if (a === 'creer') { nom(); if (!ouvert()) return render(); return Co().creer() }
    if (a === 'rejoindre') { nom(); const i = document.getElementById('h2c'); const code = (i ? i.value : S.h2code || ''); S.h2code = code; return Co().rejoindre(code) }
    if (a === 'seul') { if (!ouvert()) return render(); Co().seulDebut(); return render() }
    if (a === 'ecran') { S.screen = 'h2'; if (_('G')) return _('leave')('h2'); return render() }   // fin de combat lue : retour à l'écran du mode, sans quitter la partie
    if (a === 'annuler' || a === 'quitter') { Co().quitter(true); C.msg = ''; S.h2inv = ''; if (_('G')) return _('leave')('h2'); S.screen = 'h2'; return render() }
    if (a === 'ok') { if (eqNet().length < besoinNet()) return render(); Co().set({ fx: fiches(C.moi), ok: 1 }); return render() }
    if (a === 'pasPret') { Co().set({ ok: 0 }); return render() }
    if (a === 'go' || a === 'go0') {
      const n = CH[(+b | 0) - 1] ? +b | 0 : chapChoisi(), i = a === 'go0' ? 0 : reprise(n);
      if (C.solo) { if (possedes().length < TAILLE.soloMin || eqSolo().length < besoinSolo()) return render(); C.eq = ''; return Co().commencer(n, etapeA(n, i)) }
      return Co().commencer(n, etapeA(n, i));
    }
    if (a === 'chv') { const n = +b | 0; if (CH[n - 1] && (n === 1 || chapFini(n - 1)) && !(C.on && !C.host)) { S.h2chv = n; if (C.on && C.host) Co().set({ ps: posTxt(n) }) } return render() }
    if (a === 'chron') { S.h2chr = !S.h2chr; return render() }
    if (a === 'cht') { S.h2cht = b; return render() }
    if (a === 'pret') return Co().pret();
    if (a === 'seulfin') return Co().finirSeul();
    if (a === 'revoir') { S.h2revoir = !S.h2revoir; return render() }
    if (a === 'revoirsc') { const e = C.et; if (e && e.t === 's') { C.fait[e.n] = 0; Co().lancer && Co().lancer() } return render() }
    if (a === 'inviter') {
      const u = location.origin + location.pathname + '?h2=' + C.code, ok = () => { S.h2inv = 'Lien copié : colle-le dans un message.'; render() };
      if (navigator.share) navigator.share({ title: 'Arène des Dragons — Histoire à deux', text: 'Rejoins mon Histoire à deux, code ' + C.code, url: u }).catch(() => { });
      else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(ok, () => { S.h2inv = u; render() }); else { S.h2inv = u; render() }
      return;
    }
    return render();
  }
  /* choix d'un dragon dans l'écran (data-h2p) */
  function choisir(id) {
    const C = CC(); if (!C.solo && _('NET').me.ok) return;
    const h = mem(), L = (C.solo ? eqSolo() : eqNet()).slice(), i = L.indexOf(id);
    const max = C.solo ? TAILLE.solo : TAILLE.net;
    if (i >= 0) L.splice(i, 1); else if (L.length < max) L.push(id); else L[L.length - 1] = id;
    if (C.solo) h.eqs = L; else h.eq = L; _('save')();
    if (!C.solo) Co().set({ fx: fiches(C.moi), ok: 0 });
    _('render')();
  }

  /* ---------- combat : bandeau, Auto, attente, bordures ---------- */
  function decoreCombat(h, G) {
    const C = CC(), u = G.active, x = G.h2, n = x.noms || [];
    // étiquette courte de la barre du haut (« Ch. 1 · 3/5 », pictogramme du mini-boss / boss) : une seule ligne, boss compris
    const nb = CH[x.ch - 1].combats.length, court = _('SHORT')(), ph = G.waves && G.waves.length > 1 ? (court ? ` · P${G.wave + 1}` : ` · phase ${G.wave + 1}/${G.waves.length}`) : '';
    h = h.replace(/<span class="phz">Phase \d+\/\d+<\/span>/, '');
    const so = x.sorte === 'mini' ? (court ? ICO.mini : ` · ${ICO.mini}Mini-boss`) : x.sorte === 'boss' ? (court ? ICO.boss : ` · ${ICO.boss}Boss`) : '';
    const ttl = `Histoire à deux · chapitre ${x.ch} · combat ${x.cb} sur ${nb}${x.sorte === 'mini' ? ' (mini-boss)' : x.sorte === 'boss' ? ' (boss)' : ''}${G.waves && G.waves.length > 1 ? ' · phase ' + (G.wave + 1) + ' sur ' + G.waves.length : ''}`;
    h = h.replace(/<span class="phz stgt">[^<]*<\/span>/, () => `<span class="phz stgt h2tag${x.sorte === 'boss' ? ' b' : x.sorte === 'mini' ? ' m' : ''}" title="${ttl}">Ch.${court ? '' : ' '}${x.ch} · ${x.cb}/${nb}${so}${ph}</span>`);
    if (u && !G.over) {
      const qui = u.team === 0 ? `Tour ${de(`<b style="color:${u.own === 1 ? VIOLET : OR}">${esc(n[u.own] || '')}</b>`)} : ` : '<b class="c1">Ennemi</b> : ';
      h = h.replace(/Au tour de <b class="c\d">[^<]*<\/b> · /, qui);
    }
    h = h.replace(/<button class="btn[^"]*" data-act="auto"[^>]*>[^<]*<\/button>/, `<button class="btn ${G.coop.auto ? '' : 'ghost'}" data-act="auto" title="L’ordinateur joue TES dragons (pas ceux de ton partenaire)">${_('SHORT')() ? 'Auto' : 'Auto : ' + (G.coop.auto ? 'activé' : 'désactivé')}</button>`);
    let hint = '';
    const pp = C.pp, D = window.Duel ? Duel.etat : {}, autre = pp && pp.n ? esc(pp.n) : 'ton partenaire';
    if (G.desync) hint = `Les deux écrans ne sont plus d’accord. <button class="btn" data-x="h2:seulfin">Finir seul</button>`;
    else if (u && !G.over && u.team === 0 && !C.solo && u.own !== C.moi && !C.seul) hint = (D.pair && !D.la) ? `${autre} se reconnecte… On attend son retour.` : `Tour ${de(autre)} : on attend son choix…`;
    else if (u && !G.over && u.team === 0 && C.seul && !C.solo && u.own !== C.moi) hint = G.coop.auto ? 'Ton partenaire est parti : ses dragons jouent en Auto avec les tiens.' : 'Ton partenaire est parti : tu joues aussi ses dragons.';
    else if (u && !G.over && u.team === 1 && G.waitNet) hint = 'L’ennemi joue…';
    // attente du réseau trop longue (partenaire en veille, liaison perdue) : on peut finir seul
    // (pendant le tour normal du partenaire, qui peut réfléchir : 90 s ; liaison qui flanche ou ennemi attendu de l'hôte : 30 s)
    const lim = u && u.team === 0 && !(D.pair && !D.la) ? 90000 : 30000;
    if (hint && !G.desync && G.waitNet && !G.over && C.on && !C.seul && G.h2wT && Date.now() - G.h2wT > lim) hint += ` <button class="btn ghost" data-x="h2:seulfin">Finir seul</button>`;
    if (hint) h = h.replace(/<p class="hint">[\s\S]*?<\/p>/, `<p class="hint">${hint}</p>`);
    if (C.msg && C.seul && !G.over) h = h.replace('<ol class="logbox">', `<p class="h2bandeau">${esc(C.msg)}</p><ol class="logbox">`);
    return h;
  }
  function apres() {
    try {
      const S = S0(), app = _('app'); if (!app) return;
      if (S.screen === 'battle') {
        const G = enH2(); if (!G) return;
        G.units.forEach(u => { if (u.team !== 0 || u.own == null) return; const el = app.querySelector(`.lb[data-uid="${u.uid}"]`); if (el) el.classList.add('h2o' + u.own) });
        return;
      }
      if (S.screen === 'home' && (ouvert() || ((_('SV').h2 || {}).w || {})['1.1']) && !app.querySelector('.h2home')) {
        const flat = app.querySelector('.menu [data-go="camp"]');
        if (flat) flat.insertAdjacentHTML('afterend', `<button class="mbtn h2home" data-go="h2"><b>Histoire à deux</b><span>La Voleuse de Voix · à deux ou seul</span></button>`);
      }
    } catch (e) { console.warn('Histoire2 :', e) }
  }

  const CSS = `
html.abv.h2-encombat .act .ab.abv>.abn{word-break:normal;overflow-wrap:normal;hyphens:auto;-webkit-hyphens:auto;font-size:10px;line-height:1.1}
html.abv.h2-encombat.short .act .ab.abv>.abn{font-size:7.5px;inset:1px;padding:1px}
/* bandeaux des chefs (rage, Glas annoncé, Bâillon) : jamais plus larges que l'écran (téléphone), titre centré sous sa consigne */
#fx .cast.h2ban{width:max-content;max-width:94vw;white-space:normal;text-align:center;line-height:1.04}
#fx .cast.ult.h2ban{font-size:clamp(26px,calc(var(--vw)*5.2),64px)}
html.h2-encombat .bt-team{flex-wrap:nowrap;gap:3px}html.h2-encombat .bt-p{width:36px}html.h2-encombat .bt-p .por{width:34px;height:34px}html.h2-encombat .bt-p small{font-size:10px}html.h2-encombat.short .bt-team{gap:5px}html.h2-encombat.short .bt-p{width:32px}html.h2-encombat.short .bt-p .por{width:30px;height:30px}html.h2-encombat.short .bt-p small{font-size:8px}
.h2pg{max-width:1060px;margin:0 auto;padding:0 14px 40px}
.h2tete h2{margin:6px 0 2px;font:400 clamp(26px,4.4vw,40px)/1.1 Anton,Impact,sans-serif;color:${OR};letter-spacing:.02em}
.h2msg{background:rgba(255,120,90,.13);border:1px solid rgba(255,140,110,.5);border-radius:10px;padding:8px 12px;margin:8px 0;font-weight:700}
.h2box{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:12px 16px;margin:10px 0}
.h2box h3{margin:6px 0}
.h2chs{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:10px 0}
.h2ch{display:flex;flex-direction:column;gap:2px;border-radius:12px;padding:8px 10px;border:1px solid rgba(255,209,102,.5);background:linear-gradient(160deg,rgba(255,209,102,.14),rgba(180,140,255,.1))}
.h2ch b{color:${OR}}.h2ch small{opacity:.8}.h2ch.lock{opacity:.5;border-color:rgba(255,255,255,.15);background:rgba(255,255,255,.03)}.h2ch.lock b{color:#ddd}
.h2cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin-top:8px}
.h2col{display:flex;flex-direction:column;gap:6px;align-items:flex-start;background:rgba(0,0,0,.18);border-radius:12px;padding:10px 12px}
.h2col h3{margin:0}.h2col .sub{margin:0}.h2lock{opacity:.75}
.h2l{display:flex;align-items:center;gap:8px;font-weight:700}
.h2in{font:inherit;font-weight:700;background:rgba(0,0,0,.35);color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:10px;padding:8px 10px;min-height:40px;max-width:220px}
.h2in.code{text-transform:uppercase;letter-spacing:.25em;width:130px}
.h2row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.h2code{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.h2code b{font:400 34px/1 Anton,Impact,sans-serif;letter-spacing:.18em;color:${OR}}
.h2stat{font-weight:800}.h2stat.ok{color:#7cf2a3}.h2ok{color:#7cf2a3;font-weight:800}.h2att{font-weight:700;opacity:.9}
.h2eq{display:flex;flex-direction:column;gap:6px;margin:6px 0}.h2eq>div{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.h2v{display:inline-flex;align-items:center;gap:4px;border:2px solid var(--o);border-radius:10px;padding:2px 6px 2px 2px;background:rgba(0,0,0,.25)}
.h2v .por,.h2v img{width:34px;height:34px}.h2v small{font-weight:700}
.h2rv{display:inline-flex;align-items:center;gap:6px;font-size:14px;opacity:.9;margin:0 12px}
.h2box code{font-size:12px;word-break:break-all;opacity:.8}
.lb.h2o0::before,.lb.h2o1::before{content:'';position:absolute;left:-2px;top:3px;bottom:3px;width:5px;border-radius:3px;background:${OR};box-shadow:0 0 6px ${OR};pointer-events:none}
.lb.h2o1::before{background:${VIOLET};box-shadow:0 0 6px ${VIOLET}}
.h2bandeau{position:fixed;left:50%;top:58px;transform:translateX(-50%);z-index:30;background:rgba(40,20,70,.92);border:1px solid ${VIOLET};border-radius:999px;padding:4px 14px;font-weight:700;font-size:13px;pointer-events:none;max-width:92vw;text-align:center}
.h2flot{position:fixed;z-index:6;left:max(12px,var(--sl,0px));top:calc(64px + env(safe-area-inset-top,0px));display:flex;flex-direction:column;align-items:flex-start;gap:1px;
 font:inherit;color:#fff;cursor:pointer;border-radius:14px;padding:8px 14px;border:2px solid ${OR};background:linear-gradient(135deg,rgba(90,60,10,.9),rgba(60,30,110,.9));box-shadow:0 0 16px rgba(255,209,102,.45)}
.h2flot b{font:400 18px/1.1 Anton,Impact,sans-serif;letter-spacing:.03em;color:${OR}}.h2flot small{font-size:12px;opacity:.9}
html.short .h2flot{top:calc(50px + env(safe-area-inset-top,0px));padding:5px 10px}html.short .h2flot b{font-size:15px}html.short .h2flot small{display:none}
.hs.h2-pancarte .hs-carte h2{transform:rotate(-3deg);background:#d9b77c;-webkit-background-clip:border-box;background-clip:border-box;color:#2b1a08;-webkit-text-fill-color:#2b1a08;filter:none;
 font-family:'Segoe Print','Bradley Hand','Comic Sans MS',cursive;padding:.55em 1.1em;border-radius:6px;box-shadow:0 10px 30px rgba(0,0,0,.6),inset 0 0 0 3px #8a6a3a;letter-spacing:.02em;max-width:88vw;animation:none}
.hs.h2-pancarte .hs-carte p{font-style:italic;color:#e8d8b8}
/* téléphone couché (correction 2) : l'écran du mode tient sans défiler jusqu'aux boutons Créer / Rejoindre / Jouer seul */
html.short .h2pg{padding-bottom:10px}
html.short .h2tete h2{font-size:20px;margin:0}
html.short .h2tete .sub{display:none}
html.short .h2msg{padding:4px 10px;margin:4px 0;font-size:13px}
html.short .h2chs{display:flex;overflow-x:auto;gap:6px;margin:4px 0;scrollbar-width:none}
html.short .h2ch{flex:none;flex-direction:row;align-items:baseline;gap:6px;padding:3px 8px;border-radius:8px;font-size:12px}
html.short .h2ch.lock span{display:none}
html.short .h2ch small{font-size:11px}
html.short .h2box{padding:6px 10px;margin:4px 0}
html.short .h2box>.h2l .h2in{min-height:30px;padding:3px 8px}
html.short .h2cols{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:4px}
html.short .h2col{padding:6px 8px;gap:4px}
html.short .h2col h3{font-size:15px}
html.short .h2col .sub{font-size:11.5px;line-height:1.25}
html.short .h2col .btn{min-height:36px;padding:5px 14px}
html.short .h2in.code{width:92px;min-height:36px;padding:4px 8px;letter-spacing:.15em}
html.short .h2row{gap:6px}
.h2fis{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px;margin:4px 0}
.h2fi{display:flex;flex-direction:column;gap:1px;border-left:3px solid ${VIOLET};background:rgba(255,255,255,.04);border-radius:6px;padding:4px 8px}
.h2fi small{opacity:.75}.h2fi span{font-size:13px;line-height:1.3}
/* ---------- menu (15/12) : en-tête, cartes des chapitres, parcours « Tu es ici », Chroniques ---------- */
.h2lock svg{width:14px;height:14px;flex:none}
.h2tete{display:flex;align-items:center;justify-content:space-between;gap:12px}
.h2tt{min-width:0;flex:0 1 auto}.h2tt .sub{margin:0}
.h2tr{display:flex;align-items:center;gap:10px;flex:none}
.h2tr .h2in{min-height:36px;padding:5px 10px;width:170px}
button.h2cb{display:inline-flex;align-items:center;gap:7px}button.h2cb svg{width:18px;height:18px;color:${OR}}button.h2cb small{font-weight:800;opacity:.75}
.h2chs{grid-template-columns:repeat(6,minmax(0,1fr))}
.h2ch{font:inherit;color:#fff;text-align:left;cursor:pointer;min-width:0}
.h2ch:not(.lock):hover{border-color:${OR}}
.h2ch.on{border:2px solid ${OR};box-shadow:0 0 14px rgba(255,209,102,.35);padding:7px 9px}
.h2ch span{font-size:13.5px;line-height:1.25}
.h2ch small{display:flex;align-items:center;gap:4px;font-size:12px;font-weight:700}
.h2ch small svg{width:13px;height:13px}
.h2ch small.ok{color:#7cf2a3;opacity:1}.h2ch small.cours{color:${OR};opacity:1}
.h2cf{display:inline-flex;margin-left:2px}.h2ch small .h2cf svg{width:16px;height:16px}
.h2ch.lock{cursor:default}
.h2chap{padding:10px 16px 12px;background:linear-gradient(160deg,rgba(255,209,102,.08),rgba(180,140,255,.08) 60%,rgba(255,255,255,.03))}
.h2chh{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
.h2chh h3{margin:0;display:flex;align-items:baseline;gap:8px;font-size:18px}
.h2chh h3 small{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:${OR}}
.h2et{display:inline-flex;align-items:center;gap:4px;font-size:12.5px;font-weight:800;padding:1px 9px;border-radius:999px;background:rgba(255,209,102,.14);color:${OR}}
.h2et.ok{background:rgba(124,242,163,.14);color:#7cf2a3}.h2et.nv{background:rgba(255,255,255,.07);color:#cfc8e6}.h2et svg{width:13px;height:13px}
/* parcours : une pastille par étape, reliées par un trait (doré quand l'étape est faite) */
.h2pc{list-style:none;display:flex;margin:10px 0 2px;padding:0}
.h2pa{flex:1 1 0;min-width:0;position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;--t:46px;--d:34px}
.h2pa::before{content:'';position:absolute;top:calc(var(--t) / 2 - 2px);left:-50%;width:100%;height:4px;border-radius:2px;background:rgba(255,255,255,.14);z-index:0}
.h2pa:first-child::before{display:none}
.h2pa.ok::before,.h2pa.ici::before{background:linear-gradient(90deg,${OR},#e0b04a)}
.h2pa>i{position:relative;z-index:1;height:var(--t);display:flex;align-items:center;justify-content:center;font-style:normal}
.h2pa>i>svg{box-sizing:border-box;width:var(--d);height:var(--d);padding:calc(var(--d) * .2);border-radius:50%;border:2px solid rgba(255,255,255,.28);background:#221a3a;color:#8f88a8;stroke-width:2.4}
.h2pa.k-scene,.h2pa.k-fin{--d:28px}
.h2pa.k-mini{--d:40px}.h2pa.k-boss{--d:46px}
.h2pa.k-mini>i>svg{border-color:rgba(180,140,255,.75);color:#c9b3ff;background:#2c2050}
.h2pa.k-boss>i>svg{border:3px solid rgba(255,107,139,.8);color:#ff8fa8;background:#3a1630;box-shadow:0 0 12px rgba(255,90,130,.35)}
.h2pa.ok>i>svg{border-color:${OR};background:#4a3a14;color:${OR}}
.h2pa.ici>i>svg{border-color:#fff;background:${OR};color:#1a1030;box-shadow:0 0 0 4px rgba(255,209,102,.3),0 0 18px rgba(255,209,102,.8);animation:h2pul 1.6s ease-in-out infinite}
.h2pa.k-boss.ici>i>svg{background:#ff8fa8;box-shadow:0 0 0 4px rgba(255,107,139,.35),0 0 20px rgba(255,107,139,.9)}
.h2pa.k-mini.ici>i>svg{background:#c9b3ff}
.h2pa.av>i>svg{opacity:.72}
.h2pa em{position:absolute;right:calc(50% - var(--d) / 2 - 5px);bottom:calc(var(--t) / 2 - var(--d) / 2 - 4px);width:16px;height:16px;border-radius:50%;background:#2fbf6a;color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 2px #1a1030}
.h2pa em svg{width:11px;height:11px;stroke-width:3.4}
.h2pa>span{font-size:11.5px;font-weight:700;opacity:.7;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.h2pa.ici>span{opacity:1;color:${OR}}.h2pa.k-boss>span{color:#ff9fb4;opacity:.9}.h2pa.k-mini>span{color:#d6c6ff;opacity:.9}
@keyframes h2pul{50%{transform:scale(1.08)}}
.h2pc.h2mi{margin:6px 0 0}.h2pc.h2mi .h2pa{--t:34px;--d:26px}.h2pc.h2mi .h2pa.k-scene,.h2pc.h2mi .h2pa.k-fin{--d:22px}.h2pc.h2mi .h2pa.k-mini{--d:30px}.h2pc.h2mi .h2pa.k-boss{--d:34px}.h2pc.h2mi .h2pa>i>svg{padding:calc(var(--d) * .17)}
.h2pc.h2mi .h2pa::before{height:3px;top:calc(var(--t) / 2 - 1.5px)}
.h2pc.h2mi .h2pa em{width:12px;height:12px}.h2pc.h2mi .h2pa em svg{width:9px;height:9px}
.h2pc.h2mi .h2pa.ici>i>svg{box-shadow:0 0 0 3px rgba(255,209,102,.3),0 0 10px rgba(255,209,102,.8)}
.h2ici{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;margin:6px 0 0;text-align:center}
.h2ici b{font-size:17px}.h2ici small{flex-basis:100%;opacity:.75;font-size:13px}
.h2tu{font-size:11.5px;font-weight:900;letter-spacing:.06em;text-transform:uppercase;padding:2px 9px;border-radius:999px;background:${OR};color:#1a1030}
.h2ici.k-boss .h2tu{background:#ff8fa8}.h2ici.k-mini .h2tu{background:#c9b3ff}
.h2ici.fini{color:#7cf2a3}.h2ici.fini svg{width:20px;height:20px}
.h2chap.h2mi{padding:7px 14px 9px}.h2chap.h2mi .h2chh h3{font-size:16px}.h2chap.h2mi .h2ici{margin-top:4px}.h2chap.h2mi .h2ici b{font-size:15px}
.h2txt{text-align:center;font-weight:700;margin:8px 0 4px}.h2pg .h2chap .rowb{justify-content:center}
.h2qui{display:inline-flex;gap:6px;margin-left:auto}
.h2pr{display:inline-flex;align-items:center;gap:4px;border:2px solid var(--o);border-radius:999px;padding:1px 9px;font-size:12.5px;background:rgba(0,0,0,.25);opacity:.8}
.h2pr.ok{opacity:1;background:rgba(124,242,163,.12)}.h2pr svg{width:13px;height:13px;color:#7cf2a3}.h2pr small{opacity:.8}
.h2code .h2stat{margin:0}
.h2modes h3{display:flex;align-items:center;gap:7px}.h2modes h3 svg{width:20px;height:20px;color:${OR}}.h2modes .sub b{color:#fff}
.h2lock{display:inline-flex;align-items:center;gap:4px}
.h2gob{align-items:center}
/* fenêtre de fin de combat : où on en est */
.h2fv{margin:2px auto 8px;max-width:420px}.h2fv p{margin:0;font-weight:800;color:${OR};font-size:14px}
.h2fv .h2pc.h2mi{margin-top:2px}
/* barre du haut en combat : une seule ligne */
.phz.h2tag{white-space:nowrap;display:inline-flex;align-items:center;gap:3px;vertical-align:middle}
.phz.h2tag svg{width:13px;height:13px;flex:none}.phz.h2tag.b{border-color:#ff8fa8;color:#ffb3c4}.phz.h2tag.m{border-color:#c9b3ff;color:#ddd0ff}
/* Chroniques : fenêtre à onglets (Récit, Personnages, l'Ordre du Silence) */
.h2cm{position:fixed;inset:0;z-index:60;background:rgba(6,3,16,.78);display:flex;align-items:center;justify-content:center;padding:14px}
.h2cmb{width:min(900px,100%);max-height:100%;display:flex;flex-direction:column;background:linear-gradient(170deg,#241a40,#140e26);border:1px solid rgba(255,209,102,.45);border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.6);overflow:hidden}
.h2cmh{display:flex;align-items:center;gap:12px;padding:10px 12px 8px 16px;border-bottom:1px solid rgba(255,255,255,.1);flex-wrap:wrap}
.h2cmh h3{margin:0;display:flex;align-items:center;gap:8px;font:400 22px/1 Anton,Impact,sans-serif;color:${OR};letter-spacing:.03em}.h2cmh h3 svg{width:22px;height:22px}
.h2cmh nav{display:flex;gap:6px;flex-wrap:wrap;flex:1}
.h2og{font:inherit;font-weight:800;font-size:13.5px;color:#fff;cursor:pointer;border-radius:999px;padding:5px 12px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.05);display:inline-flex;gap:6px;align-items:center}
.h2og small{opacity:.7}.h2og.on{background:${OR};color:#1a1030;border-color:${OR}}
.h2fx{min-height:36px;min-width:36px;padding:0;display:inline-flex;align-items:center;justify-content:center}.h2fx svg{width:18px;height:18px}
.h2cmc{overflow-y:auto;padding:10px 16px 16px;-webkit-overflow-scrolling:touch}
.h2cmc h5{margin:4px 0 6px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:${OR}}
.h2pg1{background:rgba(0,0,0,.22);border-left:3px solid ${OR};border-radius:8px;padding:6px 12px;margin:0 0 7px}
.h2pg1 h4{margin:0;display:flex;align-items:center;gap:8px;font-size:15px}.h2pg1 h4 small{font-size:11px;opacity:.6;min-width:14px}.h2pg1 p{margin:.3em 0 .1em;line-height:1.45;font-size:14px}
.h2pg1.lock{border-left-color:rgba(255,255,255,.2);opacity:.55;padding:4px 12px}.h2pg1.lock h4{font-size:13px;font-weight:600}.h2pg1 h4 svg{width:14px;height:14px}
.h2fi.lock{opacity:.45;border-left-color:rgba(255,255,255,.25);flex-direction:row;align-items:center;gap:6px}.h2fi.lock svg{width:14px;height:14px}
.h2fi.en{border-left-color:#ff8fa8}.h2fi b{color:${OR}}.h2at{font-size:12.5px;opacity:.9;margin-top:2px}.h2at b{color:#d6c6ff}
.h2cx{margin:0 0 6px}
/* téléphone couché : tout l'écran du mode tient sans défiler (812 × 375) */
html.short .h2tete{flex-wrap:nowrap;align-items:center;margin:2px 0}
html.short .h2tr{flex-wrap:nowrap;gap:6px}
html.short .h2tr .h2l{font-size:12px}html.short .h2tr .h2in{min-height:30px;width:120px;padding:2px 8px}
html.short button.h2cb{min-height:30px;padding:3px 10px;font-size:13px}
html.short .h2chs{display:flex}
html.short .h2ch{padding:3px 8px}html.short .h2ch.on{padding:2px 7px}
html.short .h2ch span{display:none}html.short .h2ch small{font-size:11px}
html.short .h2chap{padding:5px 12px 6px}
html.short .h2chh h3{font-size:14.5px}html.short .h2chh h3 small{font-size:10.5px}
html.short .h2et{font-size:11px;padding:0 7px}
html.short .h2pc{margin:4px 0 0}
html.short .h2pa{--t:34px;--d:26px}html.short .h2pa.k-scene,html.short .h2pa.k-fin{--d:21px}html.short .h2pa.k-mini{--d:30px}html.short .h2pa.k-boss{--d:34px}
html.short .h2pa>span{display:none}
html.short .h2pc.h2mi .h2pa{--t:28px;--d:22px}html.short .h2pc.h2mi .h2pa.k-scene,html.short .h2pc.h2mi .h2pa.k-fin{--d:18px}html.short .h2pc.h2mi .h2pa.k-mini{--d:25px}html.short .h2pc.h2mi .h2pa.k-boss{--d:28px}
html.short .h2pa em{width:12px;height:12px}html.short .h2pa em svg{width:9px;height:9px}
html.short .h2ici{margin-top:2px;gap:6px}html.short .h2ici b{font-size:13.5px}html.short .h2ici small{font-size:11.5px}html.short .h2tu{font-size:10px;padding:1px 7px}
html.short .h2chap.h2mi .h2ici b{font-size:13px}
html.short .h2modes h3 svg{width:16px;height:16px}
html.short .h2pr{font-size:11px;padding:0 7px}
html.short .h2fv{margin:0 auto 4px}html.short .h2fv p{font-size:12px}
html.short .h2cm{padding:6px}
html.short .h2cmh{padding:5px 8px 5px 12px;gap:8px}html.short .h2cmh h3{font-size:17px}html.short .h2og{font-size:12px;padding:3px 9px}html.short .h2fx{min-height:30px;min-width:30px}
html.short .h2cmc{padding:6px 12px 10px}html.short .h2pg1 p,html.short .h2fi span{font-size:12px}html.short .h2pg1 h4{font-size:13px}`;

  /* ---------- Chroniques ---------- */
  function chroniques() {
    try {
      if (!window.Histoire || !Histoire.ajouter || !window.H2Scenes) return;
      const SV = _('SV'), t = (SV.team || []).filter(id => SV.owned[id]), ctx = { A: t[0], B: t[1] || t[0], lieur: SV.name || 'Lieur', lieur2: LIEUR2, moi: 0, solo: true };
      const scenes = {}; CH.forEach(ch => ch.etapes.forEach(x => { const id = x.sc; if (!id || !H2Scenes[id]) return; const s = H2Scenes[id](ctx); scenes[id] = { titre: s.titre, musique: s.musique, plans: s.plans } }));
      const pages = [{ id: 'h2-voleuse', titre: 'La Voleuse de Voix', debloque: 'manuel',
        texte: 'Sourdine, une ombre qui ne supporte plus le bruit, vole les voix : celle de Clairon d’abord, le soir où deux Lieurs entrent ensemble dans l’Arène. Puis la cloche du Sceau s’est tue. Pour la faire sonner de nouveau, il faut deux voix qui jouent ensemble.' }];
      chronListe().forEach(({ id, c }) => { const f = c.fiches.map(fiche).filter(Boolean); pages.push({ id, titre: 'Voleuse de Voix · ' + c.titre, debloque: 'manuel', texte: c.texte + (f.length ? ' Rencontrés : ' + f.map(p => p.nom + ' (' + p.role[0].toLowerCase() + p.role.slice(1) + ') — ' + p.part).join(' ') : '') }) });
      Histoire.ajouter({ scenes, pages });
      setTimeout(pagesChron, 1500);
    } catch (e) { console.warn('Histoire2 (Chroniques) :', e) }
  }

  /* ---------- branchement (eval d'index.html) ---------- */
  function init(ev) {
    EV = ev;
    if (!document.getElementById('h2-css')) { const s = document.createElement('style'); s.id = 'h2-css'; s.textContent = CSS; document.head.appendChild(s) }
    if (window.Coop) Coop.init(ev);
    const w = (n, f) => { const o = ev(n); ev('f=>{' + n + '=f}')(f(o)); };
    w('mkUnit', mk0 => function (x, team, slot) {
      // 6e dragon de l'équipe des joueurs : place 5 de slotsFor = le centre (place des géants, entre les deux rangs) depuis
      // que slotsFor donne jusqu'à 10 places (v141) ; avant, slot undefined → dans les deux cas, 3e place du fond (place6)
      if (team === 0 && x && x.h2 && !x.giant && (slot == null || slot === 5) && enH2()) slot = place6();
      const u = mk0(x, team, slot);
      if (x && x.h2) {
        const q = x.h2; if (q.dz) u.h2dz = q.dz; if (q.own != null) u.own = q.own; if (q.T) u.h2T = q.T; if (q.role) u.h2role = q.role; if (q.b) u.h2boss = q.b; if (q.nom) u.tpl = Object.assign(Object.create(u.tpl), { name: q.nom });
        const kit = q.b && BOSS[q.b], G = enH2(), T = q.tr && ORDRE[q.tr];
        if (kit && G) { u.tpl = bossTpl(u.tpl, kit); u.tpl.spd = bossVit(G, kit, 0, u.h2dz); u.cd = 1; u.sc = TAILLE_VUE[q.b] || kit.taille || 0; u.h2teinte = kit.teinte }   // vrai danger : son kit, sa vitesse (Balayage pas au 1er tour)
        if (T && G) { u.h2tr = q.tr; u.tpl = troupeTpl(u.tpl, T); u.sc = TAILLE_VUE[q.tr] || T.taille || 0; u.h2teinte = T.teinte; u.cd = T.special ? 1 : 0 }   // compétence pas au 1er tour
      }
      return u;
    });
    // teinte des ennemis du mode (matériaux propres à cette unité) et gestes d'Antigravity sur Sire Bâillon
    w('buildChar', bc0 => function (u) {
      const m = bc0(u);
      if (u && u.h2teinte && enH2()) { try { teinter(m, u.h2teinte) } catch (e) { } }
      if (u && u.h2boss === 'baillon' && enH2() && HAB.baillon) setTimeout(() => { try { if (u.m === m && !u.dead && window.HistoireCoopFX && HistoireCoopFX.habillerBaillon) HistoireCoopFX.habillerBaillon(u) } catch (e) { } }, 0);
      return m;
    });
    // étiquettes de vie du mode histoire (voir etiquettes) ; les autres modes : placeLabels d'origine, inchangé
    w('placeLabels', pl0 => function () {
      const G = enH2(), hc = document.documentElement.classList; if (hc.contains('h2-encombat') !== !!G) hc.toggle('h2-encombat', !!G);   // drapeau de <html> : nom à part (« h2cb » = bouton Chroniques)   // noms d'attaques sans icône : coupés entre les mots (mode histoire seulement)
      if (!G || !_('V')) return pl0();
      _('placeLabels0')();
      try { etiquettes(G) } catch (e) { if (!etiquettes.err) { etiquettes.err = 1; console.warn('Histoire2 (étiquettes) :', e) } }
      if (window.Effets) Effets.place();
    });
    w('aiTurn', ai0 => function (u) {
      const G = enH2(); if (!G) return ai0(u);
      if (G.over || G.active !== u) return;
      if (Co().attend(u)) { G.busy = true; G.waitNet = true; G.h2wT = Date.now(); _('render')(); return Co().pump() }
      if (u.team === 0 && !isAI(u)) { G.busy = false; G.sel = null; _('autoTarget')(u); return _('render')() }
      iaJoue(u);
    });
    w('doAct', da0 => function (k, t) {
      const G = enH2(); if (!G) return da0(k, t);
      const u = G.active; if (!u || G.over || Co().attend(u) || isAI(u)) return;
      if (window.Jauge && Jauge.choix(k, t)) return;
      Co().publie(u, k, t, true); _('use')(k, t);
    });
    w('use', use0 => function (k, t) { const G = enH2(); if (G) G.h2last = { u: G.active, k, t }; return use0(k, t) });
    w('endTurn', et0 => function (u) { if (enH2()) { try { apresAction(u) } catch (e) { console.warn('Histoire2 :', e) } } return et0(u) });
    w('finish2', f0 => function () { const G = enH2(); if (G) { if (G.winner === 0) try { _('qct')('win') } catch (e) { } return fin(G.winner === 0) } return f0() });
    w('endBox2', b0 => function () { return enH2() ? finBox() : b0() });
    w('endBox', e0 => function () {
      let h = e0(); const G = enH2(); if (!G) return h;
      h = h.replace(/Épreuve · mission \d+/, `Histoire à deux · chapitre ${G.h2.ch} · combat ${G.h2.cb}/${CH[G.h2.ch - 1].combats.length}`);
      if (h.indexOf('class="h2fv"') < 0 && h.indexOf('<div class="bt-gains">') >= 0) { try { const ou = ouFin(G); h = h.replace('<div class="bt-gains">', () => '<div class="bt-gains">' + ou) } catch (e) { console.warn('Histoire2 :', e) } }
      // butin.js fige la fenêtre de fin au 1er affichage (boutons compris) : on remet à jour la rangée de boutons
      // (partenaire prêt, attente, invité revenu pendant que l'hôte joue déjà l'étape suivante…)
      try {
        const f = finBox(), i = f.lastIndexOf('<div class="rowb">'), cur = i < 0 ? '' : f.slice(i, f.indexOf('</div>', i) + 6);
        if (G.h2act == null) G.h2act = cur;
        else if (cur && cur !== G.h2act && h.indexOf(G.h2act) >= 0) h = h.replace(G.h2act, () => cur);
      } catch (e) { console.warn('Histoire2 :', e) }
      return h;
    });
    w('vBattle', v0 => function () { let h = v0(); const G = enH2(); if (G) { try { h = decoreCombat(h, G) } catch (e) { console.warn('Histoire2 :', e) } } return h });
    w('leave', l0 => function (to) {
      const G = _('G'), S = S0();
      if (G && G.kind === 'h2' && to !== 'battle') {
        if (to === 'camp') to = 'h2';
        if (!G.over) Co().quitter(true);       // abandon en plein combat : le partenaire finit seul
      }
      if ((to === 'pvp' || to === 'duel') && S.h2net) Co().quitter(true);
      return l0(to);
    });
    w('X', x0 => function (v) { if (typeof v === 'string' && v.slice(0, 3) === 'h2:') { const p = v.split(':'); return x(p[1], p[2]) } return x0(v) });
    w('pvpJoin', pj0 => function (code, host, f) { if (S0().h2net) return Co().join(code, host, f); return pj0(code, host, f) });
    w('netChanged', nc0 => function () {
      const S = S0();
      if (S.h2net) { try { Co().change() } catch (e) { console.warn('Coop :', e) } return }
      // arène : un code d'Histoire à deux est refusé tout de suite
      const P = S.pvp, d = window.Duel ? Duel.etat : null;
      if (P && P.state === 'wait' && d && d.pair && d.pair.mo === 'h2') { try { Duel.quitter() } catch (e) { } S.pvp = null; S.toast = 'Ce code est une Histoire à deux : ouvre « Histoire à deux » pour le rejoindre.'; if (S.screen === 'pvp') _('render')(); return }
      return nc0();
    });
    const D2 = window.Dragons2;
    if (D2) {
      const tr0 = D2.tour, la0 = D2.lance, pa0 = D2.partage;
      D2.tour = function (u) { if (enH2()) { try { tour(u) } catch (e) { console.warn('Histoire2 :', e) } } return tr0.apply(this, arguments) };
      D2.lance = function (u, k) { const G = enH2(); if (G) G.h2pris = {}; return la0.apply(this, arguments) };
      D2.partage = function (u, t, d) { return partage(pa0, this, u, t, d) };
    }
    document.addEventListener('click', e => {
      const b = e.target && e.target.closest && e.target.closest('[data-h2p]'); if (!b || b.disabled) return;
      e.preventDefault(); e.stopPropagation(); try { _('sfx')('ui') } catch (er) { } choisir(b.dataset.h2p);
    }, true);
    document.addEventListener('input', e => { const t = e.target; if (t && t.id === 'h2c') { const v = t.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5); S0().h2code = v; if (t.value !== v) t.value = v } }, true);
    // pancartes de Clairon : classe posée sur #hs pendant le plan
    setInterval(() => { const H = window.Histoire && Histoire._H, el = document.getElementById('hs'); if (!el || !H) return; const p = H.on && H.sc && H.sc.plans && H.sc.plans[H.i]; el.classList.toggle('h2-pancarte', !!(p && p.pancarte)) }, 120);
    // lien d'invitation ?h2=CODE : écran du mode, code prêt à rejoindre (permis à tout niveau)
    try { const q = (new URLSearchParams(location.search).get('h2') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5); if (q.length === 5) { const S = S0(); S.h2code = q; S.screen = 'h2' } } catch (e) { }
    chroniques();
  }

  window.Histoire2 = { init, vue, x, apres, auto, isAI, iaJoue, fiches, lit, reglage, lireDx, dxMoi, etapeSuivante, scene, combat, fin, finBox, empreinte,
    etapes, idxEtape, etapeA, reprise, chapFini, posTxt, pos, ORDRE, PERSOS, REPL,
    H2V, K, CH, TAILLE, BOSS, get _ev() { return EV }, get _etq() { return etiquettes.der } };
})();
