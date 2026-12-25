/* Arène des Dragons — camps, capacités de chef, capacités uniques et missions de camp.
   Fichier séparé : le jeu marche sans lui (chaque accroche de index.html est gardée par window.Camps).
   Conception lisible : graphisme/camps.json. Tous les chiffres sont dans les tables du haut.
   Règle d'or pour l'arène en ligne : rien ici ne tire au hasard en dehors de B.rnd() (le hasard du combat,
   partagé et semé à l'identique sur les deux appareils), et tout ce qui est fait au départ d'un combat ne dépend
   que des équipes échangées (ordre compris). */
(function () {
  'use strict';
  let B = null;                        // pont vers le code du jeu (installé par Camps.init)

  /* ---------- 1. les camps (un par élément) ---------- */
  const ORDRE = ['feu', 'eau', 'nature', 'lumiere', 'ombre'];
  const IDX = { feu: 0, eau: 1, nature: 2, lumiere: 3, ombre: 4 };   // index des créatures CRE / ELI du jeu
  const CAMPS = {
    feu: { n: 'Clan du Brasier', c: 'Brasier', du: 'du Brasier', devise: 'Ce qui brûle ne recule pas.', champ: 'pyrrhos',
      ico: 'M12 6.5c.6 2 2.6 3 2.6 5.6a2.6 2.6 0 0 1-5.2 0c0-1.3.6-2 1.3-2.6 0 1.2.6 1.9 1.3 1.9-.6-1.9 0-3.3 0-4.9z' },
    eau: { n: 'Clan des Marées', c: 'Marées', du: 'des Marées', devise: 'La vague revient toujours.', champ: 'nerys',
      ico: 'M7 13.2c1.2-1.6 2.4-1.6 3.6 0s2.4 1.6 3.6 0 2.4-1.6 3.6 0M7 16c1.2-1.6 2.4-1.6 3.6 0s2.4 1.6 3.6 0 1.2-.8 1.8-.8M10 10.4c.3-2 2.2-3.2 4.2-2.6-1.3.6-1.4 1.9-.2 2.6' },
    nature: { n: 'Clan de la Forêt', c: 'Forêt', du: 'de la Forêt', devise: 'Les racines tiennent la montagne.', champ: 'sylvaris',
      ico: 'M8 16.5c0-5 3-8 8.5-8.6-.6 5.6-3.6 8.6-8.5 8.6zM8 16.5l5-5' },
    lumiere: { n: 'Clan de l’Aube', c: 'Aube', du: 'de l’Aube', devise: 'Le premier rayon ouvre la bataille.', champ: 'astrae',
      ico: 'M6.5 15.5h11M8.8 15.5a3.2 3.2 0 0 1 6.4 0M12 8.6v1.6M8.4 10.2l1 1M15.6 10.2l-1 1' },
    ombre: { n: 'Clan de la Nuit', c: 'Nuit', du: 'de la Nuit', devise: 'Rien ne se perd dans le noir.', champ: 'nihil',
      ico: 'M13.6 7.6a4.4 4.4 0 1 0 3.2 7.4 5 5 0 0 1-3.2-7.4zM16 8l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z' }
  };
  const BOUCLIER = 'M12 3l7 2.6v5.2c0 4.4-3 7.9-7 9.7-4-1.8-7-5.3-7-9.7V5.6z';
  const COURONNE = '<svg class="cpc" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 18h17l-1.4-9.5-4.3 3.8L12 6.3l-2.8 6-4.3-3.8z" fill="#ffd166" stroke="#7a4a00" stroke-width="1.2" stroke-linejoin="round"/></svg>';

  /* ---------- 2. capacités de chef ----------
     fx : effets pour un dragon du camp du chef (k = 1) ; les autres camps reçoivent k = AUTRES (0 pour un champion).
     Sortes : atk, hp, spd (en part), crit, ls (en part des dégâts), en (énergie), tm (jauge), sh (Protection, part des PV),
     eff (buff de départ, e = nom, v = tours ; camp du chef seulement), tour (soin par tour), red (dégâts subis en moins),
     vs (bonus contre un état : burn, scandal = poison, stun, bas = cible sous 50 % de PV), ren (renaissance une fois),
     mort (quand un allié tombe : ATQ+ 2 tours et v % de jauge ; camp du chef seulement), kill (jauge quand il terrasse),
     kh (soin de toute l'équipe du camp quand l'un d'eux terrasse ; camp du chef seulement).
     pure : effets en plus quand l'équipe compte au moins 3 dragons, tous du camp du chef (foes = sur les adversaires).
     PALIERS (11/12) : p2 et p3 = effets NOUVEAUX qui s'ajoutent, débloqués par les étoiles du chef (ETOILES_PALIER).
     Ils ne valent que pour le camp du chef (sauf chefs tous types : toute l'équipe). Nouvelles sortes :
     foeEff (effet sur les adversaires au départ), foeTm (jauge des adversaires au départ), crEn (énergie à chaque critique),
     ultEn (quand un dragon du camp lance son ultime, les autres du camp gagnent de l'énergie), mi (Protection la 1re fois
     qu'un dragon passe sous 50 % de PV), tourEn (énergie au début de chaque tour), kSh (Protection quand il terrasse),
     evade (esquive), immun (RESSOUDÉ au départ : ni Fracture ni ÉTOURDI), fau (seuil du coup fatal relevé).
     tous : chef pour tous les types (k = 1 pour tout le monde, chiffres plus faibles). mix : récompense une équipe mélangée. */
  const AUTRES = 0.5, PURE_MIN = 3;
  const ETOILES_PALIER = [0, 2, 4];     // étoiles du chef pour les paliers I, II, III (0★ existe)
  const PALIER_EN_LIGNE = 3;            // duel local et duel en ligne : tous les paliers pour tout le monde (rien à transmettre)
  const CHEFS = {
    brasero: { n: 'Meneur de braise', d: 'ATQ +12 %.', a: 'ATQ +6 %', fx: [{ k: 'atk', v: .12 }],
      p2: { d: 'Chaque coup critique donne 5 d’énergie.', fx: [{ k: 'crEn', v: 5 }] },
      p3: { d: 'Quand l’un lance son ultime, les autres gagnent 8 d’énergie.', fx: [{ k: 'ultEn', v: 8 }] } },
    ignis: { n: 'Renaissance', d: 'Le premier dragon du Brasier qui tombe renaît aussitôt avec 20 % de ses PV (une fois par combat).', a: 'rien', seul: 1, fx: [{ k: 'ren', v: .2 }],
      p2: { d: 'Récupèrent 1 % de leurs PV à chaque tour.', fx: [{ k: 'tour', v: .01 }] },
      p3: { d: 'Les adversaires commencent sous BRÛLURE (1 tour).', fx: [{ k: 'foeEff', e: 'burn', v: 1 }] } },
    ignivar: { n: 'Forge commune', d: '+20 d’énergie au départ et +10 % de chances de critique.', a: '+10 d’énergie, +5 % de critique', fx: [{ k: 'en', v: 20 }, { k: 'crit', v: .10 }],
      p2: { d: '+3 d’énergie au début de chaque tour.', fx: [{ k: 'tourEn', v: 3 }] },
      p3: { d: 'Commencent avec une Protection de 6 % de leurs PV.', fx: [{ k: 'sh', v: .06 }] } },
    pyrrhos: { n: 'Terre brûlée', d: '+25 % de dégâts contre les cibles sous BRÛLURE. Équipe pure : les adversaires commencent sous BRÛLURE (1 tour).', a: 'rien', champ: 1, fx: [{ k: 'vs', e: 'burn', v: .25 }], pure: [{ k: 'foes', e: 'burn', v: 1 }],
      p2: { d: 'Quand l’un terrasse un adversaire : +20 % de jauge.', fx: [{ k: 'kill', v: 20 }] },
      p3: { d: 'Le premier qui tombe renaît avec 25 % de ses PV (une fois par combat).', fx: [{ k: 'ren', v: .25 }] } },
    maelstrom: { n: 'Houle', d: 'Vitesse +5 %.', a: 'vitesse +2,5 %', fx: [{ k: 'spd', v: .05 }],
      p2: { d: 'Les adversaires commencent avec −10 % de jauge.', fx: [{ k: 'foeTm', v: -10 }] },
      p3: { d: 'Quand un allié tombe : ATQ+ (2 tours) et 20 % de jauge.', fx: [{ k: 'mort', v: 20 }] } },
    abysse: { n: 'Eaux voraces', d: 'Se soignent de 15 % des dégâts qu’ils infligent.', a: '7,5 %', fx: [{ k: 'ls', v: .15 }],
      p2: { d: '+15 % de dégâts contre les cibles sous 50 % de PV.', fx: [{ k: 'vs', e: 'bas', v: .15 }] },
      p3: { d: 'Quand l’un terrasse un adversaire : Protection de 10 %.', fx: [{ k: 'kSh', v: .10 }] } },
    thalassa: { n: 'Rempart des marées', d: 'Dégâts subis −15 %.', a: '−7,5 %', fx: [{ k: 'red', v: .15 }],
      p2: { d: 'La 1re fois sous 50 % de PV : Protection de 12 %.', fx: [{ k: 'mi', v: .12 }] },
      p3: { d: 'Commencent avec MIROIR (1 tour).', fx: [{ k: 'eff', e: 'miroir', v: 1 }] } },
    nerys: { n: 'Temps suspendu', d: '+15 % de jauge de tour au départ.', a: 'rien', champ: 1, fx: [{ k: 'tm', v: 15 }],
      p2: { d: 'Les adversaires commencent avec −15 % de jauge.', fx: [{ k: 'foeTm', v: -15 }] },
      p3: { d: 'Les adversaires commencent avec ATQ− (1 tour).', fx: [{ k: 'foeEff', e: 'offDown', v: 1 }] } },
    sylve: { n: 'Clairière', d: 'Récupèrent 3 % de leurs PV au début de chacun de leurs tours.', a: '1,5 %', fx: [{ k: 'tour', v: .03 }],
      p2: { d: 'La 1re fois sous 50 % de PV : Protection de 10 %.', fx: [{ k: 'mi', v: .10 }] },
      p3: { d: 'Commencent avec RÉGÉN (2 tours).', fx: [{ k: 'eff', e: 'regen', v: 2 }] } },
    sequoia: { n: 'Futaie', d: 'PV max +20 %.', a: 'PV max +10 %', fx: [{ k: 'hp', v: .20 }],
      p2: { d: 'Commencent RESSOUDÉS (2 tours) : ni Fracture ni ÉTOURDI.', fx: [{ k: 'immun', v: 2 }] },
      p3: { d: 'La 1re fois sous 50 % de PV : Protection de 12 %.', fx: [{ k: 'mi', v: .12 }] } },
    gaia: { n: 'Éveil', d: 'Commencent avec RÉGÉN (2 tours) et ATQ +10 %.', a: 'ATQ +5 %, pas de RÉGÉN', fx: [{ k: 'eff', e: 'regen', v: 2 }, { k: 'atk', v: .10 }],
      p2: { d: 'Récupèrent 2 % de leurs PV à chaque tour.', fx: [{ k: 'tour', v: .02 }] },
      p3: { d: 'Quand l’un lance son ultime, les autres gagnent 12 d’énergie.', fx: [{ k: 'ultEn', v: 12 }] } },
    sylvaris: { n: 'Canopée venimeuse', d: '+25 % de dégâts contre les cibles sous POISON. Quand un dragon de la Forêt terrasse un adversaire, toute l’équipe de la Forêt récupère 8 % de ses PV.', a: 'rien', champ: 1, fx: [{ k: 'vs', e: 'scandal', v: .25 }, { k: 'kh', v: .08 }],
      p2: { d: 'Les adversaires commencent sous POISON (1 tour).', fx: [{ k: 'foeEff', e: 'scandal', v: 1 }] },
      p3: { d: 'Quand l’un terrasse un adversaire : +20 % de jauge.', fx: [{ k: 'kill', v: 20 }] } },
    lueur: { n: 'Lanterne', d: '+25 d’énergie au départ.', a: '+12 d’énergie', fx: [{ k: 'en', v: 25 }],
      p2: { d: '+6 % d’esquive.', fx: [{ k: 'evade', v: .06 }] },
      p3: { d: 'Quand l’un lance son ultime, les autres gagnent 12 d’énergie.', fx: [{ k: 'ultEn', v: 12 }] } },
    aurore: { n: 'Aube nouvelle', d: '+25 % de jauge de tour au départ.', a: '+12 % de jauge', fx: [{ k: 'tm', v: 25 }],
      p2: { d: 'Commencent avec DÉF+ (1 tour).', fx: [{ k: 'eff', e: 'defUp', v: 1 }] },
      p3: { d: '+4 d’énergie au début de chaque tour.', fx: [{ k: 'tourEn', v: 4 }] } },
    solarion: { n: 'Serment de lumière', d: 'Commencent avec une Protection de 15 % de leurs PV et DÉF+ (1 tour).', a: 'Protection de 7 %, pas de DÉF+', fx: [{ k: 'sh', v: .15 }, { k: 'eff', e: 'defUp', v: 1 }],
      p2: { d: 'La 1re fois sous 50 % de PV : Protection de 10 %.', fx: [{ k: 'mi', v: .10 }] },
      p3: { d: 'Commencent avec SURSIS (1 tour) : ils ne peuvent pas tomber.', fx: [{ k: 'eff', e: 'sursis', v: 1 }] } },
    astrae: { n: 'Constellation', d: 'ATQ +7 %. Équipe pure : +25 d’énergie au départ.', a: 'rien', champ: 1, fx: [{ k: 'atk', v: .07 }], pure: [{ k: 'en', v: 25 }],
      p2: { d: 'Commencent RESSOUDÉS (2 tours) : ni Fracture ni ÉTOURDI.', fx: [{ k: 'immun', v: 2 }] },
      p3: { d: 'Quand l’une lance son ultime, les autres gagnent 15 d’énergie.', fx: [{ k: 'ultEn', v: 15 }] } },
    suie: { n: 'Curée nocturne', d: 'Quand un dragon de la Nuit terrasse un adversaire, il gagne 25 % de jauge de tour.', a: '12 % de jauge', fx: [{ k: 'kill', v: 25 }],
      p2: { d: '+6 % d’esquive.', fx: [{ k: 'evade', v: .06 }] },
      p3: { d: 'Chaque coup critique donne 8 d’énergie.', fx: [{ k: 'crEn', v: 8 }] } },
    ossuaire: { n: 'Exécution', d: 'ATQ +10 %, et +25 % de dégâts contre les cibles sous 50 % de PV.', a: 'ATQ +5 % et +12 %', fx: [{ k: 'atk', v: .10 }, { k: 'vs', e: 'bas', v: .25 }],
      p2: { d: 'Leurs coups fatals achèvent 5 % plus haut.', fx: [{ k: 'fau', v: .05 }] },
      p3: { d: 'Les adversaires commencent MARQUÉS (1 tour).', fx: [{ k: 'foeEff', e: 'marque', v: 1 }] } },
    erebe: { n: 'Deuil des ombres', d: 'Quand un allié tombe, les dragons de la Nuit encore debout gagnent ATQ+ (2 tours) et 20 % de jauge.', a: 'rien', seul: 1, fx: [{ k: 'mort', v: 20 }],
      p2: { d: 'Se soignent de 8 % des dégâts qu’ils infligent.', fx: [{ k: 'ls', v: .08 }] },
      p3: { d: 'Les adversaires commencent avec ATQ− (1 tour).', fx: [{ k: 'foeEff', e: 'offDown', v: 1 }] } },
    nihil: { n: 'Néant affamé', d: 'ATQ +20 % et se soignent de 10 % des dégâts qu’ils infligent.', a: 'rien', champ: 1, fx: [{ k: 'atk', v: .20 }, { k: 'ls', v: .10 }],
      p2: { d: 'Les adversaires commencent avec −15 % de jauge.', fx: [{ k: 'foeTm', v: -15 }] },
      p3: { d: 'Les adversaires commencent avec DÉF− (1 tour).', fx: [{ k: 'foeEff', e: 'defDown', v: 1 }] } },
    /* 12/12 : chefs parmi les dix des coffres */
    calcine: { n: 'Braise rageuse', d: '+20 % de dégâts contre les cibles sous 50 % de PV.', a: '+10 % contre les cibles sous 50 %', fx: [{ k: 'vs', e: 'bas', v: .20 }],
      p2: { d: 'Quand l’un terrasse un adversaire : +15 % de jauge.', fx: [{ k: 'kill', v: 15 }] },
      p3: { d: 'La 1re fois sous 50 % de PV : Protection de 10 %.', fx: [{ k: 'mi', v: .10 }] } },
    thalweg: { n: 'Lit du fleuve', d: 'Dégâts subis −8 %.', a: '−4 %', fx: [{ k: 'red', v: .08 }],
      p2: { d: 'Commencent avec une Protection de 8 % de leurs PV.', fx: [{ k: 'sh', v: .08 }] },
      p3: { d: 'Récupèrent 1 % de leurs PV à chaque tour.', fx: [{ k: 'tour', v: .01 }] } },
    simulacre: { n: 'Faux visages', d: 'Vitesse +6 %.', a: 'vitesse +3 %', fx: [{ k: 'spd', v: .06 }],
      p2: { d: 'Les adversaires commencent avec ATQ− (1 tour).', fx: [{ k: 'foeEff', e: 'offDown', v: 1 }] },
      p3: { d: 'Chaque coup critique donne 6 d’énergie.', fx: [{ k: 'crEn', v: 6 }] } },
    /* chefs tous types : toute l'équipe, quel que soit l'élément, chiffres plus faibles */
    bruine: { n: 'Petite pluie', tous: 1, d: 'Tous : PV max +6 %.', a: '', fx: [{ k: 'hp', v: .06 }],
      p2: { d: 'Tous récupèrent 1,5 % de leurs PV à chaque tour.', fx: [{ k: 'tour', v: .015 }] },
      p3: { d: 'Tous : la 1re fois sous 50 % de PV, Protection de 8 %.', fx: [{ k: 'mi', v: .08 }] } },
    fulgur: { n: 'Avant-garde', tous: 1, d: 'Tous : vitesse +4 %.', a: '', fx: [{ k: 'spd', v: .04 }],
      p2: { d: 'Tous : +10 d’énergie au départ.', fx: [{ k: 'en', v: 10 }] },
      p3: { d: 'Tous : +5 % d’esquive.', fx: [{ k: 'evade', v: .05 }] } },
    orfeo: { n: 'Rempart d’or', tous: 1, d: 'Tous : PV max +10 % et dégâts subis −6 %.', a: '', fx: [{ k: 'hp', v: .10 }, { k: 'red', v: .06 }],
      p2: { d: 'Tous commencent avec une Protection de 10 % de leurs PV.', fx: [{ k: 'sh', v: .10 }] },
      p3: { d: 'Quand l’un lance son ultime, les autres gagnent 8 d’énergie.', fx: [{ k: 'ultEn', v: 8 }] } },
    celeste: { n: 'Ciel ouvert', tous: 1, d: 'Tous : dégâts subis −6 %.', a: '', fx: [{ k: 'red', v: .06 }],
      p2: { d: 'Tous : +10 d’énergie au départ.', fx: [{ k: 'en', v: 10 }] },
      p3: { d: 'Tous : la 1re fois sous 50 % de PV, Protection de 8 %.', fx: [{ k: 'mi', v: .08 }] } },
    /* chef des 5 éléments : actif dès qu'il y a 1 dragon de chaque élément (Feu, Eau, Nature, Lumière, Ombre) */
    prisme: { n: 'Harmonie des 5 Éléments', mix: 1, cinq: 1, d: 'Avec 1 dragon de chaque élément (5 éléments) : tous +20 % ATQ, +20 % PV et +10 % Vitesse.', a: '', fx: [{ k: 'atk', v: .20, cinqEl: 1 }, { k: 'hp', v: .20, cinqEl: 1 }, { k: 'spd', v: .10, cinqEl: 1 }],
      p2: { d: 'Avec les 5 éléments : tous +25 d’énergie au départ et Protection de 12 %.', fx: [{ k: 'en', v: 25, cinqEl: 1 }, { k: 'sh', v: .12, cinqEl: 1 }] },
      p3: { d: 'Avec les 5 éléments : tous +15 % de critique et +8 % d’esquive.', fx: [{ k: 'crit', v: .15, cinqEl: 1 }, { k: 'evade', v: .08, cinqEl: 1 }] } }
  };
  const palierDe = (g, lead, t) => (window.Camps.palTest && window.Camps.palTest[t]) ? window.Camps.palTest[t] : (g.mode === 'duel' || g.mode === 'pvp') ? PALIER_EN_LIGNE : 1 + ETOILES_PALIER.filter((s, i) => i && (lead.st | 0) >= s).length;
  const palierSv = id => { const o = B.SV.owned && B.SV.owned[id]; return o ? 1 + ETOILES_PALIER.filter((s, i) => i && (o.s | 0) >= s).length : 1 };
  const chefFx = (ch, p) => [ch.fx].concat(p >= 2 && ch.p2 ? [ch.p2.fx] : [], p >= 3 && ch.p3 ? [ch.p3.fx] : []);
  const chefD = (ch, p) => [ch.d].concat(p >= 2 && ch.p2 ? [ch.p2.d] : [], p >= 3 && ch.p3 ? [ch.p3.d] : []).join(' ');
  const ROMAIN = ['I', 'II', 'III'];
  function paliersHtml(ch, p, cls) {
    return `<ol class="cppl${cls ? ' ' + cls : ''}">${[ch.d, ch.p2 && ch.p2.d, ch.p3 && ch.p3.d].map((d, i) => d ? `<li class="${i < p ? 'on' : 'off'}"><b>${ROMAIN[i]}</b> ${esc(d)}${i < p ? '' : ` <i>débloqué à ${ETOILES_PALIER[i]}★</i>`}</li>` : '').join('')}</ol>`;
  }

  /* ---------- 3. capacités uniques (remplacent le passif du dragon ; les autres dragons gardent le leur) ----------
     set / del : champs du dragon modifiés ; cp : crochets appelés par le moteur via Camps
     (atq/def = multiplicateurs de dégâts, auraAtq/auraDef = effet d'un dragon sur ses alliés, hit = après un coup porté,
     hurt = après un coup reçu, esq = après une esquive, kill = après avoir terrassé, seve, sauve). */
  const UNIQ = {
    brasero: { d: '+15 % de chances de critique. Ses coups critiques infligent BRÛLURE (1 tour).',
      cp: { hit(u, t, d, crit) { if (crit && !t.dead) B.addEff(t, 'burn', 1) } } },
    scorie: { d: 'Chaque esquive lui donne 20 % de jauge de tour.',
      cp: { esq(t) { B.tm(t, 20, 1); B.pop(t, 'BRAISE VIVE', 'buff') } } },
    pyroclaste: { d: 'Quand on le frappe, 35 % de chance d’infliger BRÛLURE (2 tours) à l’attaquant.', del: ['thorns'],
      cp: { hurt(t, u) { if (B.rnd() < .35) B.addEff(u, 'burn', 2) } } },
    ignis: { d: 'Récupère 6 % de ses PV au début de chacun de ses tours, 12 % s’il est sous 30 % de PV.',
      onTurn: u => B.heal(u, u.hp < u.max * .3 ? .12 : .06) },
    kaldera: { d: '+25 % de dégâts contre les cibles sous BRÛLURE. Tant qu’il est debout, ses alliés du Brasier y gagnent aussi +10 %.',
      cp: { auraAtq(s, u, t) { return s !== u && u.tpl.el === 'feu' && B.has(t, 'burn') ? 1.1 : 1 } } },
    ignivar: { d: 'Commence avec 20 % de jauge. Au début de chacun de ses tours, ses autres alliés du Brasier gagnent 10 d’énergie.',
      onTurn: u => B.allies(u).forEach(a => a !== u && a.tpl.el === 'feu' && B.en(a, 10, 1)) },
    pyrrhos: { d: 'Commence avec 15 % de jauge. Quand il terrasse un adversaire : ATQ+ (2 tours) et 25 % de jauge.',
      cp: { kill(u) { B.addEff(u, 'offUp', 2); B.tm(u, 25, 1) } } },
    maelstrom: { d: 'Quand un allié tombe : ATQ+ (2 tours) et 50 % de jauge ; +30 d’énergie si cet allié était des Marées.',
      onAllyDeath: (u, d) => { B.addEff(u, 'offUp', 2); B.tm(u, 50); if (d && d.tpl.el === 'eau') B.en(u, 30) } },
    bruine: { d: 'Au début de chacun de ses tours, soigne de 5 % l’allié le plus blessé (elle comprise).',
      onTurn: u => { const a = B.allies(u).slice().sort((x, y) => x.hp / x.max - y.hp / y.max)[0]; if (a) B.heal(a, .05) } },
    givrelame: { d: 'Commence avec 30 % de jauge. +35 % de dégâts contre les cibles ÉTOURDIES.',
      cp: { atq(u, t) { return B.has(t, 'stun') ? 1.35 : 1 } } },
    corail: { d: 'Commence avec une Protection de 15 % de ses PV ; ses alliés des Marées commencent avec 6 %.',
      onStart: u => { B.shield(u, .15); B.allies(u).forEach(a => a !== u && a.tpl.el === 'eau' && B.shield(a, .06)) } },
    abysse: { d: 'Se soigne de 20 % des dégâts infligés ; ce qui dépasse ses PV max devient une Protection (25 % de ses PV au plus).', del: ['ls'],
      cp: { hit(u, t, d) { if (u.dead) return; const v = Math.round(d * .2), manque = u.max - u.hp; if (manque > 0) B.heal(u, Math.min(v, manque) / u.max); const reste = v - Math.max(0, manque); if (reste > 0 && u.sh < u.max * .25) { u.sh = Math.min(Math.round(u.max * .25), u.sh + reste) } } } },
    leviathan: { d: 'Commence avec 20 % de jauge. Chacun de ses coups retire 10 % de jauge de tour à la cible.',
      cp: { hit(u, t) { if (!t.dead) B.tm(t, -10, 1) } } },
    thalassa: { d: 'Ne peut pas être étourdie. Subit 15 % de dégâts en moins tant qu’elle a plus de 50 % de PV.',
      cp: { def(t) { return t.hp > t.max * .5 ? .85 : 1 } } },
    nerys: { d: 'Commence avec 20 % de jauge. Gagne 15 % de jauge pour chaque cible ÉTOURDIE qu’elle frappe.',
      cp: { hit(u, t) { if (B.has(t, 'stun') && !u.dead) { B.tm(u, 15, 1); B.pop(u, 'EAU DORMANTE', 'buff') } } } },
    sylve: { d: 'Quand un allié passe sous 30 % de PV après un coup, il reçoit RÉGÉN (2 tours) ; une fois par allié et par combat.', del: ['onTurn'],
      cp: { seve: 1 } },
    rocaille: { d: 'Commence avec PROVOC (1 tour). Subit 20 % de dégâts en moins tant qu’il a PROVOC.',
      cp: { def(t) { return B.has(t, 'taunt') ? .8 : 1 } } },
    ronce: null,
    mycelia: { d: 'Au début de chacun de ses tours, les adversaires sous POISON perdent 15 % de jauge de tour.', del: ['vsPoison'],
      onTurn: u => { let n = 0; B.foes(u).forEach(f => { if (B.has(f, 'scandal')) { B.tm(f, -15, 1); n++ } }); if (n) B.pop(u, 'MYCOTOXINE', 'buff') } },
    sequoia: { d: 'Immunisé contre ÉTOURDI. Tant qu’il est debout, ses alliés de la Forêt subissent 10 % de dégâts en moins.',
      cp: { auraDef(s, t) { return s !== t && t.tpl.el === 'nature' ? .9 : 1 } } },
    gaia: null,
    yggra: { d: 'Ne peut pas être étourdie. Une fois par combat, un allié qui devrait tomber reste à 1 PV et récupère 20 % de ses PV.',
      cp: { sauve: 1 } },
    sylvaris: { d: 'Commence avec 15 % de jauge. +10 % de dégâts par malus sur la cible (+40 % au plus).',
      cp: { atq(u, t) { return 1 + Math.min(.4, .1 * t.eff.filter(e => !B.EFF[e.k].buff).length) } } },
    lueur: { d: 'Chaque esquive donne 10 d’énergie à tous ses alliés.',
      cp: { esq(t) { B.allies(t).forEach(a => B.en(a, 10, 1)); B.pop(t, 'VOL STATIONNAIRE', 'buff') } } },
    fulgur: { d: 'Après une esquive, riposte à 60 % de dégâts.',
      cp: { esq(t, u) { const g = B.G; if (g.cp && !g.cp.rip && u && !u.dead && !t.dead && u.team !== t.team) { g.cp.rip = 1; B.pop(t, 'RIPOSTE', 'buff'); try { B.hit(t, u, .6) } finally { g.cp.rip = 0 } } } } },
    prisme: { d: '+20 % de chances de critique. Chaque critique lui donne 10 d’énergie.',
      cp: { hit(u, t, d, crit) { if (crit && !u.dead) B.en(u, 10, 1) } } },
    orfeo: null,
    aurore: { d: 'Commence avec 25 % de jauge. À son premier tour, ses autres alliés gagnent 15 % de jauge.',
      onTurn: u => { if (u.cpA) return; u.cpA = 1; B.allies(u).forEach(a => a !== u && B.tm(a, 15, 1)); B.pop(u, 'PREMIER RAYON', 'buff') } },
    celeste: null,
    solarion: { d: 'Ne peut pas être étourdi. Quand un allié tombe, gagne PROVOC et DÉF+ (2 tours).',
      onAllyDeath: u => { B.addEff(u, 'taunt', 2); B.addEff(u, 'defUp', 2) } },
    aurea: { d: 'Commence avec 30 % de jauge et 30 d’énergie.',
      onStart: u => B.en(u, 30) },
    astrae: { d: 'Commence avec 25 % de jauge. Tant qu’elle est debout, ses alliés de l’Aube ne peuvent pas être étourdis.',
      cp: { aube: 1 } },
    suie: { d: 'Après une esquive, son coup suivant inflige +50 % de dégâts.',
      cp: { esq(t) { t.cpSur = 1 }, atq(u) { if (u.cpSur) { u.cpSur = 0; B.pop(u, 'SURPRISE', 'buff'); return 1.5 } return 1 } } },
    miasme: null,
    nocturne: { d: 'Commence avec 20 % de jauge. +15 % de dégâts contre les cibles sous ATQ− ou DÉF−.',
      cp: { atq(u, t) { return B.has(t, 'offDown') || B.has(t, 'defDown') ? 1.15 : 1 } } },
    ossuaire: { d: 'Immunisé contre ÉTOURDI. Quand il terrasse un adversaire : +25 d’énergie, et +10 à ses alliés de la Nuit.',
      cp: { kill(u) { B.en(u, 25, 1); B.allies(u).forEach(a => a !== u && a.tpl.el === 'ombre' && B.en(a, 10, 1)); B.pop(u, 'SANS PEUR', 'buff') } } },
    erebe: { d: 'Se soigne de 25 % des dégâts infligés. Chaque adversaire terrassé lui donne +10 % d’ATQ pour le combat (+30 % au plus).',
      cp: { kill(u) { const n = u.cpE || 0; if (n >= 3) return; u.atk = u.atk / (1 + .1 * n) * (1 + .1 * (n + 1)); u.cpE = n + 1; B.pop(u, 'DÉVOREUR +' + (10 * (n + 1)) + '%', 'buff') } } },
    noxar: { d: '+40 % de dégâts contre les cibles sous 30 % de PV. Récupère 15 % de ses PV quand il terrasse un adversaire.', del: ['ls'],
      cp: { atq(u, t) { return t.hp < t.max * .3 ? 1.4 : 1 }, kill(u) { B.heal(u, .15) } } },
    umbrielle: { d: 'Commence avec 15 % de jauge. Au début de chacun de ses tours, l’adversaire qui a la plus forte attaque reçoit ATQ− (1 tour).',
      onTurn: u => { const f = B.foes(u).slice().sort((a, b) => b.atk - a.atk)[0]; if (f) B.addEff(f, 'offDown', 1) } },
    nihil: null
  };

  /* ---------- 4. missions de camp (prolongent les épreuves légendaires : tableau TRI du jeu) ---------- */
  const PALIERS = [{ st: 1, lv: 8, w: ['nn', 'ncn'], medal: 30 }, { st: 2, lv: 12, w: ['mmmm', 'nen'], medal: 40 },
    { st: 2, lv: 16, w: ['ccn', 'nen'], medal: 50 }, { st: 3, lv: 20, w: ['nn', 'G'], medal: 70 }];
  const NIHIL_ETOILES = [3, 3, 3, 4, 4];      // avant : 3, 3, 4, 4, 5 (l'équipe est désormais limitée à la Nuit)
  const ECLATS_DEJA = 20;                     // champion déjà possédé : éclats au premier succès du dernier palier
  const MISSIONS = [
    { id: 'pyrrhos', cp: 'feu', t: 'L’Épreuve du Brasier', env: 'volcan', gh: 5, q: '« Montre-moi un feu qui ne s’éteint pas. »',
      i: 'Pyrrhos ne se lie qu’au Clan du Brasier. Quatre paliers où seuls les dragons de feu peuvent entrer, chacun plus exigeant : chaque dragon aligné doit être à 5★ et au niveau demandé.',
      o: 'Pyrrhos s’incline au milieu des cendres. « Ton feu tient. Le mien brûlera à côté. » Il rejoint ta réserve.',
      m: [['Les braises', 'Les gardiens du cratère éprouvent tes flammes.'], ['La coulée', 'Une nuée surgit du cratère, puis son gardien.'], ['Les forges ardentes', 'Deux champions du volcan, puis un vétéran.'], ['Face au Ravageur', 'Pyrrhos descend lui-même dans l’arène.']] },
    { id: 'nerys', cp: 'eau', t: 'L’Épreuve des Marées', env: 'plage', gh: 5, q: '« La mer garde ce qu’elle prend. »',
      i: 'Nérys ne répond qu’au Clan des Marées. Quatre paliers où seuls les dragons d’eau peuvent entrer, chacun plus exigeant : chaque dragon aligné doit être à 5★ et au niveau demandé.',
      o: 'Nérys referme les yeux et la marée se calme. « Tu sais attendre. Je viendrai. » Elle rejoint ta réserve.',
      m: [['Le reflux', 'Les gardiens de la grève testent ta patience.'], ['Les brisants', 'Une vague de petites bêtes, puis ce qui les pousse.'], ['La fosse', 'Deux champions remontent des profondeurs.'], ['Face à la Dame des abysses', 'Nérys sort de l’eau, immense.']] },
    { id: 'sylvaris', cp: 'nature', t: 'L’Épreuve de la Forêt', env: 'foret', gh: 5, q: '« La forêt ne pardonne pas aux pressés. »',
      i: 'Sylvaris ne suit que le Clan de la Forêt. Quatre paliers où seuls les dragons de nature peuvent entrer, chacun plus exigeant : chaque dragon aligné doit être à 5★ et au niveau demandé.',
      o: 'Sylvaris replie ses crocs. « Tes racines sont profondes. Je pousserai avec toi. » Il rejoint ta réserve.',
      m: [['La lisière', 'Les guetteurs des sous-bois t’attendent.'], ['Les ronciers', 'Une nuée sort des buissons, puis son gardien.'], ['La canopée', 'Deux champions tombent des arbres.'], ['Face au Venin', 'Sylvaris se déroule entre les troncs.']] }
  ];

  /* ---------- outils ---------- */
  const campOf = c => c && !c.npc ? c.el : null;
  const esc = s => String(s).replace(/[&<>"]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));
  const emb = (el, cls) => { const K = CAMPS[el], E = B.ELS[el]; if (!K) return ''; return `<span class="cpe${cls ? ' ' + cls : ''}" title="${esc(K.n)}" style="--e:${E.c};--b:${E.bg}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${BOUCLIER}" fill="var(--b)" stroke="var(--e)" stroke-width="1.4"/><path d="${K.ico}" fill="none" stroke="var(--e)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>` };
  const tplOf = u => { if (!u.cpT) { u.tpl = Object.create(u.tpl); u.cpT = 1 } return u.tpl };
  const cx = u => u.cx || (u.cx = { vs: {} });
  const isChamp = id => ORDRE.some(k => CAMPS[k].champ === id);
  const triIdx = id => B.TRI.findIndex(T => T.id === id);

  /* crochets par dragon (onTurn / onAllyDeath) pour les effets de chef qui se déclenchent */
  function crochets(u) {
    const T = tplOf(u); if (T.cpW) return; T.cpW = 1;
    const bt = T.onTurn, bd = T.onAllyDeath;
    T.onTurn = function (x) { if (bt) bt(x); const c = x.cx; if (c && c.tour && !x.dead) B.heal(x, c.tour); if (c && c.tourEn && !x.dead) B.en(x, c.tourEn, 1) };
    T.onAllyDeath = function (a, d) { if (bd) bd(a, d); const c = a.cx; if (c && c.mort && !a.dead) { B.addEff(a, 'offUp', 2); B.tm(a, c.mort, 1) } };
  }
  function applique(u, f, k) {
    switch (f.k) {
      case 'atk': u.atk *= 1 + f.v * k; break;
      case 'hp': { const r = u.hp / u.max; u.max = Math.round(u.max * (1 + f.v * k)); u.hp = Math.max(1, Math.round(u.max * r)); break }
      case 'spd': { const T = tplOf(u); T.spd = Math.round(Object.getPrototypeOf(T).spd * (1 + f.v * k)); break }
      case 'crit': { const T = tplOf(u); T.crit = (Object.getPrototypeOf(T).crit ?? .1) + f.v * k; break }
      case 'ls': { const T = tplOf(u); T.ls = (Object.getPrototypeOf(T).ls || 0) + f.v * k; break }
      case 'en': u.en = Math.min(100, u.en + Math.round(f.v * k)); break;
      case 'tm': u.tm += f.v * k; break;
      case 'sh': u.sh += Math.round(u.max * f.v * k); break;
      case 'eff': if (k === 1 && B.EFF[f.e]) B.addEff(u, f.e, f.v); break;
      case 'tourEn': cx(u).tourEn = (cx(u).tourEn || 0) + f.v * k; crochets(u); break;
      case 'crEn': cx(u).crEn = (cx(u).crEn || 0) + f.v * k; break;
      case 'mi': cx(u).mi = Math.max(cx(u).mi || 0, f.v * k); break;
      case 'kSh': cx(u).kSh = (cx(u).kSh || 0) + f.v * k; break;
      case 'fau': cx(u).fau = (cx(u).fau || 0) + f.v * k; break;
      case 'evade': { const T = tplOf(u); T.evade = (Object.getPrototypeOf(T).evade || 0) + f.v * k; break }
      case 'immun': if (window.Pouvoirs) { u.pvSoude = Math.max(u.pvSoude || 0, f.v); u.pvSoudeF = 0 } break;
      case 'tour': cx(u).tour = (cx(u).tour || 0) + f.v * k; crochets(u); break;
      case 'red': cx(u).red = 1 - (1 - (cx(u).red || 0)) * (1 - f.v * k); break;
      case 'vs': cx(u).vs[f.e] = (cx(u).vs[f.e] || 0) + f.v * k; break;
      case 'ren': if (k === 1) cx(u).ren = f.v; break;
      case 'mort': if (k === 1) { cx(u).mort = f.v; crochets(u) } break;
      case 'kill': cx(u).kill = (cx(u).kill || 0) + f.v * k; break;
    }
  }

  /* ---------- moteur : départ du combat ---------- */
  function depart(g) {
    g.cp = { ren: {}, sauve: {}, kh: {}, ue: {}, chef: [null, null], rip: 0 };
    /* les adversaires PNJ n'ont pas de chef ; arène classée : la défense a son chef (paliers selon ses étoiles, transmises par le serveur) */
    const chefsPour = (g.mode === 'duel' || g.mode === 'pvp' || g.mode === 'rank') ? [0, 1] : [0];
    for (const t of [0, 1]) {
      const us = g.units.filter(u => u.team === t);
      if (!us.length) continue;
      /* aura d'Astraé : ses alliés de l'Aube ne peuvent pas être étourdis tant qu'elle est debout */
      const ast = us.find(u => u.tpl.id === 'astrae' && u.tpl.cp && u.tpl.cp.aube);
      if (ast) us.forEach(u => { if (u === ast || u.tpl.el !== 'lumiere') return; const T = tplOf(u), base = Object.getPrototypeOf(T).stunImmune; Object.defineProperty(T, 'stunImmune', { get() { return base || !ast.dead }, configurable: true }) });
      if (!chefsPour.includes(t) || window.Camps.sansChef === t) continue;      // sansChef : essais d'équilibre seulement
      const lead = us[0], ch = CHEFS[lead.tpl.id];
      if (!ch || lead.giant) continue;
      const camp = lead.tpl.el, pure = us.length >= PURE_MIN && us.every(u => u.tpl.el === camp), pal = palierDe(g, lead, t);
      const nEl = new Set(us.map(u => u.tpl.el)).size, diff = us.length >= 3 && nEl === us.length;
      const foes = () => g.units.filter(u => u.team !== t);
      g.cp.chef[t] = { id: lead.tpl.id, camp, pure, pal, nEl };
      chefFx(ch, pal).forEach((fx, i) => {
        us.forEach(u => {
          const k = ch.tous || ch.mix ? 1 : u.tpl.el === camp ? 1 : (i || ch.champ || ch.seul) ? 0 : AUTRES; if (!k) return;
          fx.forEach(f => {
            if (f.k === 'kh') { if (k === 1) g.cp.kh[t] = { camp, v: f.v }; return }
            if (f.k === 'ultEn') { g.cp.ue[t] = { camp: ch.tous || ch.mix ? null : camp, v: f.v }; return }
            if (f.k === 'foeEff' || f.k === 'foeTm') return;
            if (f.tousDiff && !diff) return;
            if (f.cinqEl && nEl < 5) return;
            applique(u, f, f.parEl ? k * nEl : k);
          });
        });
        fx.forEach(f => {
          if (f.k === 'foeEff' && B.EFF[f.e]) foes().forEach(u => B.addEff(u, f.e, f.v));
          if (f.k === 'foeTm') foes().forEach(u => { u.tm = Math.max(0, u.tm + f.v) });
        });
      });
      if (pure && ch.pure) ch.pure.forEach(f => {
        if (f.k === 'foes') foes().forEach(u => B.addEff(u, f.e, f.v));
        else us.forEach(u => applique(u, f, 1));
      });
    }
    if (g.kind === 'tri') { const T = B.TRI[g.ti]; if (T && T.cp) g.cpTri = { id: T.id, owned: !!B.SV.owned[T.id], first: (B.SV.tr[T.id] || 0) <= g.tmi, last: g.tmi === T.m.length - 1 } }
    annonceChefs(g);
  }
  /* rappel discret à l'écran + ligne du journal */
  /* v296 : le bandeau du chef attend la fin des titres du début, et s'efface le temps qu'un titre passe sur lui */
  const CHEF_ATT = { debut: 1200, pas: 150, calme: 1250, max: 11000, lu: 4200, vie: 9000 };
  const surBandeau = (e, b) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top < b.bottom + 6 && r.bottom > b.top - 6 && r.left < b.right && r.right > b.left };
  const sousTitre = box => { const b = box.getBoundingClientRect(); return [...document.querySelectorAll('#fx .cast')].some(e => surBandeau(e, b) && +getComputedStyle(e).opacity > .05 /* un titre déjà éteint reste 0,5 s dans la page : il ne compte plus */) };
  function annonceChefs(g) {
    const L = g.cp.chef.map((c, t) => { if (!c) return ''; const ch = CHEFS[c.id], K = CAMPS[c.camp], nm = B.byId(c.id).name; return `<div class="cpan t${t}">${COURONNE}${emb(c.camp)}<span class="cpx"><b>${esc(nm)} · ${esc(ch.n)} <i class="cppal">palier ${ROMAIN[c.pal - 1]}</i></b><small>${esc(chefD(ch, c.pal))}${ch.tous ? ' (tous les dragons)' : ch.mix ? ` (${c.nEl} élément${c.nEl > 1 ? 's' : ''})` : ch.champ || ch.seul ? ' (' + esc(K.c) + ' seulement)' : ''}${c.pure ? ' · équipe pure' : ''}</small></span></div>` }).filter(Boolean);
    if (!L.length) return;
    setTimeout(() => {
      const G = B.G; if (G !== g) return;
      g.cp.chef.forEach((c, t) => { if (c) g.log.push(`${COURONNE} Chef ${t ? 'adverse' : ''} : <b class="c${t}">${esc(B.byId(c.id).name)}</b> — <i>${esc(CHEFS[c.id].n)}</i> (palier ${ROMAIN[c.pal - 1]}).`) });
      const montre = () => {
        if (B.G !== g || g.over) return;
        let box = document.getElementById('cpann'); if (box) box.remove();
        box = document.createElement('div'); box.id = 'cpann'; box.innerHTML = L.join(''); document.body.appendChild(box);
        const t0 = performance.now(); let t1 = t0, lu = 0, neuf = -1e9, mo = null;
        /* un titre qui arrive sur le bandeau le cache à l'instant même (sans attendre le relevé suivant) */
        try { const fx = document.getElementById('fx'); if (fx && window.MutationObserver) { mo = new MutationObserver(M => { try { const b = box.getBoundingClientRect(); if (M.some(m => [...m.addedNodes].some(e => e.nodeType === 1 && e.matches('.cast') && surBandeau(e, b)))) { box.classList.add('sous'); neuf = performance.now() } } catch (er) { } }); mo.observe(fx, { childList: true, subtree: true }) } } catch (er) { }
        const fin = () => { clearInterval(garde); if (mo) mo.disconnect() };
        const garde = setInterval(() => { if (!box.isConnected) return fin(); const t = performance.now(); if (!box.classList.contains('sous')) lu += t - t1; t1 = t;
          if (lu >= CHEF_ATT.lu || t - t0 >= CHEF_ATT.vie) { fin(); box.classList.add('out'); setTimeout(() => box.remove(), 800); return }
          if (t - neuf < 250) return; /* le titre tout neuf est encore transparent : on ne rouvre pas le bandeau sous lui */
          let s = false; try { s = sousTitre(box) } catch (er) { } box.classList.toggle('sous', s) }, 100); try { box.classList.toggle('sous', sousTitre(box)) } catch (er) { }
      };
      /* v295 : Caverne : après le titre (jusqu'à 2 s), et après l'annonce de la règle quand elle passe aussi en grand titre (téléphone) */
      const calme = (n, c) => { if (B.G !== g || g.over) return; c = document.querySelector('#fx .cast') ? 0 : c + 1; if (c * CHEF_ATT.pas >= CHEF_ATT.calme || n * CHEF_ATT.pas >= CHEF_ATT.max) return montre(); setTimeout(calme, CHEF_ATT.pas, n + 1, c) };
      if (g.cav) setTimeout(calme, CHEF_ATT.debut, 0, 0); else montre();
    }, 0);
  }

  /* ---------- moteur : pendant le combat ---------- */
  function mul(u, t) {
    let m = window.Pouvoirs ? Pouvoirs.mul(u, t) : 1; const cu = u.tpl.cp, ct = t.tpl.cp;
    if (cu && cu.atq) m *= cu.atq(u, t);
    for (const a of B.allies(u)) { const c = a.tpl.cp; if (c && c.auraAtq) m *= c.auraAtq(a, u, t) }
    const x = u.cx;
    if (x && x.vs) { const v = x.vs; if (v.burn && B.has(t, 'burn')) m *= 1 + v.burn; if (v.scandal && B.has(t, 'scandal')) m *= 1 + v.scandal; if (v.stun && B.has(t, 'stun')) m *= 1 + v.stun; if (v.bas && t.hp < t.max * .5) m *= 1 + v.bas }
    if (ct && ct.def) m *= ct.def(t, u);
    for (const a of B.allies(t)) { const c = a.tpl.cp; if (c && c.auraDef) m *= c.auraDef(a, t, u) }
    if (t.cx && t.cx.red) m *= 1 - t.cx.red;
    return m;
  }
  function apres(u, t, dealt, crit) {
    const g = B.G, cu = u.tpl.cp, ct = t.tpl.cp;
    if (cu && cu.hit) cu.hit(u, t, dealt, crit);
    if (!t.dead && !u.dead && ct && ct.hurt && u.team !== t.team) ct.hurt(t, u, dealt);
    if (crit && !u.dead && u.cx && u.cx.crEn && u.team !== t.team) B.en(u, u.cx.crEn, 1);
    if (!t.dead && t.cx && t.cx.mi && !t.cpMi && t.hp < t.max * .5) { t.cpMi = 1; B.shield(t, t.cx.mi) }
    if (t.dead && u.team !== t.team) {
      if (!u.dead && cu && cu.kill) cu.kill(u, t);
      if (!u.dead && u.cx && u.cx.kill) B.tm(u, u.cx.kill, 1);
      if (!u.dead && u.cx && u.cx.kSh) B.shield(u, u.cx.kSh);
      const kh = g.cp && g.cp.kh[u.team];
      if (kh && u.tpl.el === kh.camp) { B.allies(u).forEach(a => a.tpl.el === kh.camp && B.heal(a, kh.v)) }
    }
    if (!t.dead && t.hp < t.max * .3 && !t.cpSeve && B.allies(t).some(a => a.tpl.cp && a.tpl.cp.seve)) { t.cpSeve = 1; B.addEff(t, 'regen', 2); B.pop(t, 'SÈVE', 'heal') }
  }
  function esquive(t, u) { const c = t.tpl.cp; if (c && c.esq) c.esq(t, u) }
  /* au lancement d'une compétence (appelé par use()) : paliers « quand l'un lance son ultime » */
  function lance(u, k) {
    const g = B.G; if (k !== 'ult' || !g || !g.cp || !g.cp.ue) return;
    const x = g.cp.ue[u.team]; if (!x || (x.camp && u.tpl.el !== x.camp)) return;
    B.allies(u).forEach(a => { if (a !== u && (!x.camp || a.tpl.el === x.camp)) B.en(a, x.v) });
  }
  /* appelé par die() avant la mort : vrai = le dragon est sauvé */
  function sauve(t) {
    const g = B.G; if (!g || !g.cp) return false;
    if (t.cx && t.cx.ren && !g.cp.ren[t.team]) {
      g.cp.ren[t.team] = 1; t.hp = Math.max(1, Math.round(t.max * t.cx.ren)); t.eff = t.eff.filter(e => B.EFF[e.k].buff);
      B.pop(t, 'RENAISSANCE', 'heal'); B.log(`${B.N(t)} renaît de ses cendres.`); return true;
    }
    const y = !g.cp.sauve[t.team] && B.allies(t).find(a => a !== t && a.tpl.cp && a.tpl.cp.sauve);
    if (y) { g.cp.sauve[t.team] = 1; t.hp = 1 + Math.round(t.max * .2); B.pop(t, 'RACINES PROFONDES', 'heal'); B.log(`${B.N(y)} retient ${B.N(t)} au bord de la chute.`); return true }
    return false;
  }
  /* fin d'un combat : champion déjà possédé → éclats */
  function fin(g) {
    const x = g && g.cpTri; if (!x || g.winner !== 0 || x.done) return; x.done = 1;
    if (x.first && x.last && x.owned) {
      const msg = B.addSh(x.id, ECLATS_DEJA); if (g.rew) g.rew.cpSh = ECLATS_DEJA; B.save();
      bandeau(`${emb(B.byId(x.id).el)}<span class="cpx"><b>+${ECLATS_DEJA} éclats ${window.deNom ? deNom(esc(B.byId(x.id).name)) : 'de ' + esc(B.byId(x.id).name)}</b><small>${esc(msg || 'Champion déjà dans ta réserve.')}</small></span>`);
    }
  }
  function bandeau(h) { let box = document.getElementById('cpann'); if (box) box.remove(); box = document.createElement('div'); box.id = 'cpann'; box.innerHTML = `<div class="cpan t0">${h}</div>`; document.body.appendChild(box); setTimeout(() => box.classList.add('out'), 5200); setTimeout(() => box.remove(), 6000) }

  /* ---------- missions de camp ---------- */
  const triOk = (id, m) => { const c = B.byId(id); return !m.cp || (!!c && c.el === m.cp) };
  function triDef(ti, mi) {
    const T = B.TRI[ti], m = T.m[mi], lv = m.lv + 1, r = B.rng(ti * 977 + mi * 53 + 5), el = T.cp, e = IDX[el];
    const srt = a => a.map(c => [r(), c]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
    const P = B.mkPick(r, lv, mi, srt(B.shuf(r, B.R.filter(c => !c.x && !c.npc && c.el === el && c.rar !== 'L')).slice(0, 2).concat(B.CRE[e])), srt(B.CRE[e].slice()), [B.ELI[e][0]]);
    const waves = m.w.map(s => s === 'G' ? [{ id: T.id, l: lv, giant: true, gh: T.gh || 5, k: 99 }] : [...s].map(P));
    return { lv, waves, title: m.t, text: m.d, caps: m.w.map((s, k) => s === 'G' ? B.byId(T.id).name : k ? 'La relève' : 'La garde'), quote: T.q };
  }
  const triNote = T => T && T.cp ? `<p class="cpnote">${emb(T.cp)} <b>Mission de camp :</b> seuls les dragons ${esc(CAMPS[T.cp].du)} peuvent entrer. ${B.byId(T.id).name} est ${T.id === 'astrae' ? 'la championne' : 'le champion'} du ${esc(CAMPS[T.cp].n)} : ${T.id === 'astrae' ? 'elle' : 'il'} ne sort d’aucun coffre.${B.SV.owned[T.id] ? ` Déjà dans ta réserve : réussir le dernier palier rapporte ${ECLATS_DEJA} éclats.` : ''}</p>` : '';

  /* phrase de la condition d'une mission : précise le camp exigé */
  const triCamp = T => T && T.cp ? ` <b>${esc(CAMPS[T.cp].du)}</b>` : '';
  /* aide sous le choix d'équipe quand il manque des dragons : ceux du camp qui ne sont pas prêts, et ce qui leur manque */
  function triAide(T, m, n) {
    if (!T || !T.cp || n >= 5) return '';
    const K = CAMPS[T.cp], own = B.SV.owned, reqSt = Math.max(5, m.st || 5);
    const pas = Object.keys(own).filter(id => { const c = B.byId(id), o = own[id]; return c && c.el === T.cp && (o.s < reqSt || o.l < m.lv) })
      .sort((x, y) => (own[y].l - own[x].l) || (own[y].s - own[x].s));
    const cartes = pas.map(id => { const c = B.byId(id), o = own[id];
      return `<span class="pk cpnon">${B.pic(c)}<b>${esc(c.name)}</b>${o.l < m.lv ? `<small class="cpmq">Niv. ${o.l} → ${m.lv}</small>` : `<small>Niv. ${o.l}</small>`}${o.s < reqSt ? `<small class="cpmq">${o.s}★ → ${reqSt}★</small>` : `<small>${o.s}★</small>`}</span>` }).join('');
    return `<div class="cpaide"><p><b>Il faut 5 dragons ${esc(K.du)}</b> à ${reqSt}★ et niveau ${m.lv} : tu en as ${n}. Les dragons des autres camps ne peuvent pas entrer dans cette mission.</p>
${pas.length ? `<p class="sub">Tes dragons ${esc(K.du)} pas encore prêts (ce qui leur manque est en orange) :</p><div class="pick">${cartes}</div>` : `<p class="sub">Tu n’as ${n ? 'pas d’autre' : 'encore aucun'} dragon ${esc(K.du)} : ils sortent des coffres.</p>`}
<p class="sub">Les niveaux se montent avec l’or, les étoiles avec les éclats (coffres et boutique d’éclats).</p>
<button class="btn ghost" data-x="cpvoir:${T.cp}">Voir le ${esc(K.n)}</button></div>`;
  }

  /* ---------- affichage : choix d'équipe ---------- */
  function barre(kind, list) {
    list = (list || []).filter(id => B.SV.owned[id]); if (kind === 'pvp') list = list.slice(0, 5); if (!list.length) return '';
    const lead = B.byId(list[0]), ch = CHEFS[lead.id], camp = lead.el, K = CAMPS[camp];
    const tous = ch && (ch.tous || ch.mix), nEl = new Set(list.map(id => B.byId(id).el)).size;
    const pleine = tous ? list.length : list.filter(id => B.byId(id).el === camp).length, demi = ch && !tous && !(ch.champ || ch.seul) ? list.length - pleine : 0;
    const pure = ch && ch.pure && list.length >= PURE_MIN && pleine === list.length;
    const pal = kind === 'pvp' ? PALIER_EN_LIGNE : palierSv(lead.id);
    return `<div class="cpbar"><div class="cpteam">${list.map((id, i) => { const c = B.byId(id), ok = ch && (tous || c.el === camp ? 'ok' : demi ? 'mi' : 'no');
      return `<button class="cpm${i ? '' : ' cplead'} ${ch ? ok : ''}" data-x="cpchef:${kind}:${id}"${i ? '' : ' disabled'} aria-label="${i ? 'Nommer ' + esc(c.name) + ' chef' : esc(c.name) + ' est le chef'}">${i ? '' : COURONNE}${B.pic(c)}<small>${esc(c.name)}</small>${window.Pouvoirs ? Pouvoirs.roleMini(id) : ''}</button>` }).join('')}</div>
      <p class="cpt">${ch ? `${COURONNE}<b>${esc(lead.name)} · ${esc(ch.n)}</b> <small class="cppx">palier ${ROMAIN[pal - 1]}${kind === 'pvp' ? ' (en ligne : tous les paliers pour tous)' : ''}</small>${paliersHtml(ch, pal, 'mini')}<small>${tous ? (ch.cinq ? (nEl >= 5 ? `5/5 éléments réunis : Harmonie active pour toute l’équipe !` : `${nEl}/5 éléments différents — ajoute 1 dragon de chaque élément pour activer le bonus`) : ch.mix ? `Tous tes dragons en profitent · ${nEl} élément${nEl > 1 ? 's' : ''} différent${nEl > 1 ? 's' : ''}` : 'Chef pour tous les types : tous tes dragons en profitent') : `${emb(camp)} ${pleine} dragon${pleine > 1 ? 's' : ''} ${esc(K.du)} en profite${pleine > 1 ? 'nt' : ''} pleinement${demi ? `, ${demi} à moitié pour le palier I (${esc(ch.a)})` : ch.champ || ch.seul ? ' ; les autres camps : rien' : ''}${ch.pure ? (pure ? ' · équipe pure : bonus actif' : ` · équipe pure (${PURE_MIN} dragons ${esc(K.du)} ou plus, rien d’autre) : bonus en plus`) : ''}`}.</small>`
        : `${COURONNE}<b>${esc(lead.name)}</b> n’a pas de capacité de chef. <small>Touche un autre dragon de l’équipe pour le nommer chef.</small>`}</p></div>`;
  }
  /* format du duel (3 ou 5) : donné par le jeu si le pont le fournit, sinon d'après la liste qui contient le dragon */
  const fmtPvp = id => { const f = B.pvpF && B.pvpF(); if (f === 3 || f === 5) return f; const S5 = B.SV.pvp5 || [], S3 = B.SV.pvp || []; return id && S5.includes(id) && !S3.includes(id) ? 5 : 3 };
  function x(c, a, b) {
    const S = B.S, SV = B.SV;
    if (c === 'cpchef') {
      const mv = t => { if (!t) return t; const i = t.indexOf(b); if (i > 0) { t.splice(i, 1); t.unshift(b) } return t };
      if (a === 'team') { mv(SV.team); B.save(); B.apresEquipe() }
      else if (a === 'pvp') { const f = fmtPvp(b), k = f === 5 ? 'pvp5' : 'pvp'; SV[k] = mv((SV[k] || SV.team).filter(id => SV.owned[id]).slice(0, f)); B.save() }
      else if (a === 'tt' || a === 'xt') mv(S[a]);
      else if (a === 'evt' && window.Evenements) return Evenements.x('lead:' + b);
      return B.render();
    }
    if (c === 'cpk') { S.cpk = a; return B.render() }
    if (c === 'cpvoir') { S.cpk = a; return B.leave('camps') }
    if (c === 'cpgo') { const i = triIdx(a); if (i >= 0) { S.ti = i; S.tm = null; S.tt = null; return B.leave('tri') } }
  }

  /* ---------- affichage : fiche, cartes, règles, écran Camps ---------- */
  function origine(c) {
    if (isChamp(c.id)) return `champion du ${CAMPS[c.el].n} : à gagner dans sa mission de camp (Épreuves)`;
    if (B.LEG.includes(c.id)) return 'à recruter avec les perles des quêtes' + (window.BoutiqueStripe && BoutiqueStripe.vend && BoutiqueStripe.vend(c.id) ? ', ou en vente directe dans la Boutique' : '');
    if (c.x) return 'à gagner dans les Épreuves légendaires';
    return 'à trouver dans les coffres ou la boutique d’éclats';
  }
  function fiche(c) {
    if (!c || c.npc || !CAMPS[c.el]) return '';
    const K = CAMPS[c.el], ch = CHEFS[c.id];
    return `<div class="cpf"><p class="cpl">${emb(c.el, 'big')}<span class="cpx"><b>${esc(K.n)}</b>${isChamp(c.id) ? ' <i class="cpch">Champion</i>' : ''}<small>${esc(K.devise)}</small></span><button class="btn ghost" data-x="cpvoir:${c.el}">Voir le camp</button></p>
      ${ch ? `<div class="cpbox"><b>${COURONNE} Capacité de chef · ${esc(ch.n)}${ch.tous ? ' <i class="cpch cptt">Tous types</i>' : ch.mix ? ' <i class="cpch cptt">Équipe mélangée</i>' : ''}</b>${paliersHtml(ch, palierSv(c.id))}<small class="cpa">${ch.tous || ch.mix ? 'Vaut pour tous les dragons de l’équipe, quel que soit leur camp.' : `Paliers II et III : dragons ${esc(K.du)} seulement. Autres camps, palier I : ${esc(ch.a)}.`} Les paliers se débloquent avec les étoiles du chef ; en duel (local ou en ligne), tous les paliers comptent. Le chef est le premier dragon de l’équipe.</small></div>` : `<p class="cpno">Pas de capacité de chef.</p>`}
      ${window.Pouvoirs ? Pouvoirs.roleHtml(c) : ''}<div class="cpbox u"><b>Capacité unique · ${esc(c.passive.n)}</b><small>${esc(c.passive.d)}</small></div>${window.Pouvoirs ? Pouvoirs.fiche(c) : ''}</div>`;
  }
  function regles() {
    return `<li><b>Camps.</b> Chaque dragon appartient au camp de son élément : ${ORDRE.map(k => CAMPS[k].n).join(', ')}. L’écran Camps montre ceux qui te manquent.</li>
  <li><b>Chef.</b> Le premier dragon de l’équipe est le chef (couronne). S’il a une capacité de chef, elle vaut pour tout le combat, même s’il tombe : pleine pour son camp, souvent à moitié pour les autres. Change de chef d’un toucher dans le choix d’équipe.</li>
  <li><b>Paliers du chef.</b> Chaque capacité de chef a 3 paliers : I dès 0★, II à ${ETOILES_PALIER[1]}★, III à ${ETOILES_PALIER[2]}★ (étoiles du chef). Chaque palier ajoute un effet nouveau, pour les dragons du camp du chef. En duel local et en ligne, tous les paliers comptent pour tout le monde.</li>
  <li><b>Chefs tous types.</b> Bruine, Fulgur, Orféo et Céleste aident toute l’équipe, quel que soit le camp (chiffres plus faibles). Prisme récompense une équipe mélangée : plus il y a d’éléments différents, plus il donne.</li>
  <li><b>Champions.</b> Le dragon le plus fort de chaque camp ne sort d’aucun coffre : il se gagne dans la mission de son camp (Épreuves), où n’entrent que les dragons de ce camp.</li>${window.Pouvoirs ? Pouvoirs.regles() : ''}`;
  }
  function resume() { const own = ORDRE.reduce((a, k) => a + B.R.filter(c => !c.npc && c.el === k && B.SV.owned[c.id]).length, 0), n = B.R.filter(c => !c.npc).length, ch = ORDRE.filter(k => B.SV.owned[CAMPS[k].champ]).length; return `${own}/${n} dragons · ${ch}/5 champions` }
  function vue() {
    const S = B.S, SV = B.SV, k = CAMPS[S.cpk] ? S.cpk : 'feu', K = CAMPS[k], E = B.ELS[k];
    const ds = B.R.filter(c => !c.npc && c.el === k).sort((a, b) => 'CREL'.indexOf(a.rar) - 'CREL'.indexOf(b.rar) || (isChamp(a.id) - isChamp(b.id))), own = ds.filter(c => SV.owned[c.id]).length;
    const champ = B.byId(K.champ), ti = triIdx(K.champ), T = B.TRI[ti], prog = T ? Math.min(SV.tr[T.id] || 0, T.m.length) : 0;
    const chefs = ds.filter(c => CHEFS[c.id]);
    return B.nav('Camps') + `<section class="cpv">
 <div class="cptabs">${ORDRE.map(j => { const n = B.R.filter(c => !c.npc && c.el === j), o = n.filter(c => SV.owned[c.id]).length; return `<button class="chip${j === k ? ' on' : ''}" data-x="cpk:${j}">${emb(j)}<span>${esc(CAMPS[j].c)}</span><small>${o}/${n.length}</small></button>` }).join('')}</div>
 <div class="cphead" style="--e:${E.c}">${emb(k, 'xl')}<div><h2>${esc(K.n)}</h2><p class="sub">${esc(K.devise)}</p><p class="cpbarre"><i style="width:${Math.round(own / ds.length * 100)}%"></i></p><p class="sub">${own} sur ${ds.length} dragons · champion ${SV.owned[K.champ] ? 'recruté' : 'à gagner'}</p></div></div>
 <div class="cpgrid">${ds.map(c => { const o = SV.owned[c.id]; return `<button class="cpd${o ? '' : ' off'}" data-view="${c.id}">${B.pic(c)}${CHEFS[c.id] ? `<i class="cpk" title="Capacité de chef">${COURONNE}</i>` : ''}<b>${esc(c.name)}</b><small style="color:${B.RARS[c.rar].c}">${isChamp(c.id) ? 'Champion' : B.RARS[c.rar].n}</small><small>${o ? `Niv. ${o.l} · ${o.s}★` : esc(isChamp(c.id) ? 'Mission de camp' : B.LEG.includes(c.id) ? 'Perles des quêtes' : 'Coffres')}</small></button>` }).join('')}</div>
 <div class="cpcols"><div class="cpchamp"><h3>Champion</h3><div class="cprow">${B.pic(champ)}<span class="cpx"><b>${esc(champ.name)}</b><small>${esc(champ.role)} · ${SV.owned[champ.id] ? 'dans ta réserve' : 'ne sort d’aucun coffre'}</small><small>${T ? `${esc(T.t)} · ${prog}/${T.m.length} paliers` : ''}</small><i class="cpbarre"><i style="width:${T ? Math.round(prog / T.m.length * 100) : 0}%"></i></i></span></div>${T ? `<button class="btn big" data-x="cpgo:${champ.id}">Mission de camp</button>` : ''}</div>
 <div class="cpchefs"><h3>Chefs du camp</h3>${chefs.map(c => `<div class="cpcl${SV.owned[c.id] ? '' : ' off'}">${B.pic(c)}<span class="cpx"><b>${COURONNE}${esc(c.name)} · ${esc(CHEFS[c.id].n)}${CHEFS[c.id].tous ? ' <i class="cpch cptt">Tous types</i>' : CHEFS[c.id].mix ? ' <i class="cpch cptt">Mélange</i>' : ''}</b>${paliersHtml(CHEFS[c.id], palierSv(c.id), 'mini')}</span></div>`).join('')}</div></div></section>`;
  }

  const CSS = `
.cpe{display:inline-block;width:1.25em;height:1.25em;vertical-align:-.28em;margin-right:3px;flex:none}.cpe svg{width:100%;height:100%;display:block}
.cpe.big{width:34px;height:34px}.cpe.xl{width:64px;height:64px}
.cpc{width:16px;height:16px;vertical-align:-3px;margin-right:3px;flex:none}
.cpbar{border:1px solid var(--line);border-radius:12px;background:rgba(255,209,102,.06);padding:6px 8px;margin:0 0 8px}
.cpbar{display:block!important;text-align:left;width:100%;box-sizing:border-box}.cpbar .cpteam{display:flex!important;justify-content:flex-start!important;gap:6px;flex-wrap:wrap}.cpbar .cpt{display:block!important;text-align:left}
.cpm{position:relative;display:grid;justify-items:center;min-width:56px;min-height:44px;padding:4px 4px 2px;border-radius:10px;border:2px solid var(--line);background:rgba(255,255,255,.04);cursor:pointer;font-size:11px;color:inherit}
.cpm .por{width:36px;height:36px}.cpm small{max-width:64px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cpm.cplead{border-color:var(--gold);background:rgba(255,209,102,.14);opacity:1;cursor:default}.cpm.cplead .cpc{position:absolute;top:-8px;left:50%;transform:translateX(-50%);width:20px;height:20px}
.cpm.ok{box-shadow:inset 0 0 0 2px #7cf2a3}.cpm.mi{box-shadow:inset 0 0 0 2px rgba(124,242,163,.35)}.cpm.no{opacity:.7}
.cpt{margin:6px 0 0;font-size:12px;line-height:1.35}.cpt small{display:block;color:var(--muted);font-size:11px}
.cpnote{font-size:13px;border-left:3px solid var(--gold);padding:4px 8px;background:rgba(255,209,102,.07);border-radius:6px}
.cpaide{margin:0 0 14px;padding:10px 12px;border:1px solid rgba(255,180,84,.45);border-radius:12px;background:rgba(255,180,84,.08);font-size:14px}.cpaide p{margin:0 0 8px}.cpaide .pick{margin-bottom:8px}
.pk.cpnon{cursor:default;opacity:.9;border-style:dashed}.pk small.cpmq{color:#ffb454;font-weight:700}
.cpf{margin:8px 0}.cpl{display:flex;align-items:center;gap:8px;margin:4px 0}.cpl .cpx{flex:1;display:grid;min-width:0}.cpl small{color:var(--muted);font-size:11px}.cpl .btn{flex:none;width:auto;margin:0;min-height:40px;padding:6px 10px;font-size:12px}
.cpch{font-style:normal;font-size:11px;font-weight:800;color:#ffb347;border:1px solid #ffb347;border-radius:99px;padding:0 6px}
.cpbox{border:1px solid rgba(255,209,102,.45);border-radius:10px;padding:6px 9px;margin:6px 0;background:rgba(255,209,102,.07);display:grid;gap:2px;font-size:13px}
.cpbox small{font-size:12px;color:var(--ink)}.cpbox .cpa{color:var(--muted);font-size:11px}.cpbox.u{border-color:rgba(160,107,224,.55);background:rgba(160,107,224,.09)}
.cpno{font-size:11px;color:var(--muted);margin:4px 0}
#cpann{position:fixed;top:max(56px,8vh);left:50%;transform:translateX(-50%);z-index:60;display:grid;gap:6px;pointer-events:none;width:min(560px,92vw);transition:opacity .7s}
#cpann.out{opacity:0}
#cpann.sous{opacity:0;transition:opacity .06s}#cpann:not(.out):not(.sous){transition:opacity .25s}
.cpan{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:12px;background:rgba(14,9,28,.86);border:1px solid rgba(255,209,102,.5);font-size:12px;animation:cpin .5s ease-out}
.cpan.t1{border-color:rgba(255,128,72,.6)}.cpan .cpx{display:grid}.cpan small{color:var(--muted);font-size:11px}.cpan .cpc{width:20px;height:20px}
@keyframes cpin{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:none}}
.cpv{max-width:1100px;margin:0 auto;padding:8px max(2vw,10px) 24px}
.cptabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}.cptabs .chip{display:flex;align-items:center;gap:4px}.cptabs small{color:var(--muted);font-size:11px}.cptabs .chip.on small{color:inherit}
.cphead{display:flex;gap:12px;align-items:center;margin-bottom:8px}.cphead h2{margin:0;color:var(--e)}.cphead .sub{margin:2px 0}
.cpbarre{display:block;height:6px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden;margin:4px 0;width:min(260px,100%)}.cpbarre i{display:block;height:100%;background:var(--gold)}
.cpgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:6px;margin-bottom:10px}
.cpd{position:relative;display:grid;justify-items:center;gap:1px;padding:6px 4px;border-radius:12px;border:1px solid var(--line);background:rgba(255,255,255,.05);color:inherit;cursor:pointer;font-size:12px;min-height:44px}
.cpd .por{width:50px;height:50px}.cpd small{font-size:11px}.cpd.off .por{filter:grayscale(1) brightness(.55)}.cpd.off b{opacity:.7}
.cpk{position:absolute;top:3px;right:5px}
.cpcols{display:grid;grid-template-columns:1fr 1.4fr;gap:12px}.cpcols h3{margin:4px 0 6px}
.cprow,.cpcl{display:flex;gap:8px;align-items:center;margin-bottom:6px}.cprow .cpx,.cpcl .cpx{display:grid;gap:1px;flex:1;min-width:0}.cprow small,.cpcl small{font-size:11px;color:var(--muted)}
.cprow .por{width:64px;height:64px;flex:none}.cpcl .por{width:40px;height:40px;flex:none}.cpcl{font-size:12px}.cpcl.off{opacity:.6}
.cppl{margin:3px 0 2px;padding:0;list-style:none;display:grid;gap:2px}.cppl li{font-size:12px;line-height:1.3;padding:2px 6px;border-radius:6px;background:rgba(255,209,102,.10)}.cppl li b{display:inline-block;min-width:22px;color:var(--gold)}
.cppl li.off{opacity:.5;background:rgba(255,255,255,.04);filter:grayscale(1)}.cppl li i{font-style:normal;font-size:11px;color:var(--muted);white-space:nowrap}.cppl.mini li{font-size:11px;padding:1px 5px}
.cppal{font-style:normal;font-size:10px;font-weight:700;color:#ffd166;border:1px solid rgba(255,209,102,.5);border-radius:99px;padding:0 5px;margin-left:4px}.cppx{display:inline!important;color:var(--gold)!important}
.cptt{color:#7cf2a3;border-color:#7cf2a3}
@media (max-width:700px),(max-height:430px){.cpcols{grid-template-columns:1fr}.cphead .cpe.xl{width:44px;height:44px}.cpgrid{grid-template-columns:repeat(auto-fill,minmax(80px,1fr))}.cpd .por{width:42px;height:42px}}
`;

  /* ---------- installation ---------- */
  function init(b) {
    B = b;
    B.apresEquipe = B.apresEquipe || (() => { });
    if (!document.getElementById('cpcss')) { const st = document.createElement('style'); st.id = 'cpcss'; st.textContent = CSS; document.head.appendChild(st) }
    /* capacités uniques */
    for (const id in UNIQ) {
      const u = UNIQ[id], c = B.byId(id); if (!u || !c) continue;
      c.passive = { n: c.passive.n, d: u.d };
      (u.del || []).forEach(f => { delete c[f] });
      ['onStart', 'onTurn', 'onAllyDeath'].forEach(f => { if (u[f]) c[f] = u[f] });
      if (u.cp) c.cp = u.cp;
    }
    /* les légendaires des perles gardent leur mention d'origine dans la fiche (Camps.origine), plus dans le texte du passif */
    B.R.forEach(c => { if (c.ql && c.passive && / S’obtient avec les perles des quêtes\.$/.test(c.passive.d)) c.passive = { n: c.passive.n, d: c.passive.d.replace(/ S’obtient avec les perles des quêtes\.$/, '') } });
    ['astrae', 'nihil'].forEach(id => { const c = B.byId(id); if (c) c.passive = { n: c.passive.n, d: c.passive.d.replace(/ Ne s’obtient que par les Épreuves légendaires\.$/, '') } });
    /* champions : hors coffres (déjà exclus : x), hors perles, missions de camp */
    ORDRE.forEach(k => { const id = CAMPS[k].champ, c = B.byId(id); if (!c) return; c.x = 1; const i = B.LEG.indexOf(id); if (i >= 0) B.LEG.splice(i, 1) });
    B.TRI.forEach(T => { const k = ORDRE.find(j => CAMPS[j].champ === T.id); if (!k) return; T.cp = k; T.m.forEach(m => { m.cp = k }) });
    const nh = B.TRI.find(T => T.id === 'nihil'); if (nh) nh.m.forEach((m, i) => { m.st = 5 });
    MISSIONS.forEach(M => {
      if (B.TRI.some(T => T.id === M.id)) return;
      B.TRI.push({ id: M.id, cm: 1, cp: M.cp, t: M.t, tier: 2, env: M.env, gh: M.gh, q: M.q, i: M.i, o: M.o,
        m: PALIERS.map((p, j) => ({ t: M.m[j][0], d: M.m[j][1], st: 5, lv: p.lv, w: p.w.slice(), medal: p.medal, cp: M.cp })) });
    });
  }

  window.Camps = { init, depart, mul, apres, esquive, lance, sauve, fin, triOk, ETOILES_PALIER, PALIER_EN_LIGNE, palierSv, chefD, triDef, triNote, triCamp, triAide, barre, x, fiche, origine, regles, resume, vue,
    emb: c => c && !c.npc ? emb(c.el) : '', embEl: el => emb(el),
    CAMPS, CHEFS, UNIQ, MISSIONS, PALIERS, AUTRES, ORDRE, campOf, isChamp };
})();
