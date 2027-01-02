/* Arène des Dragons — maîtrise des capacités (window.Maitrise).
   Chaque dragon possédé peut monter ses 4 capacités (attaque de base, compétence, ultime, capacité unique) du niveau 1 au 5.
   Chaque niveau renforce les chiffres ; aux niveaux 3 et 5 la capacité ÉVOLUE (un effet nouveau qui change la façon de la jouer).
   Branché par essais/patch_maitrise.py (2 accroches : la balise <script> et Maitrise.init(__m=>eval(__m))).
   Sans ce fichier, le jeu marche exactement comme avant. Une capacité au niveau 1 se comporte exactement comme avant.
   Sauvegarde : une seule clé, SV.cap = { idDragon: [base, compétence, ultime, unique] } (absente = tout au niveau 1).
   Combats : les ennemis ne changent pas (niveau 1). Duel en ligne et duel local : tout le monde au niveau NIV_EN_LIGNE,
   rien n'est lu dans la sauvegarde, tirages par le hasard du combat (RND) seulement. Arène classée : niveau 1 des deux côtés
   tant que le serveur ne transmet pas les niveaux (champ m:[b,s,u,p] d'un dragon de l'équipe, lu s'il existe).
   Lisible : graphisme/maitrise.json (fabriqué depuis ce fichier par essais/maitrise/exporter.py). Tous les réglages sont ici. */
(function () {
  'use strict';

  /* ======================= RÉGLAGES (à valider par le propriétaire) ======================= */
  const NIV_MAX = 7;
  const NIV_EN_LIGNE = 4;              // duel en ligne et duel local : toutes les capacités de tous les dragons à ce niveau
  const NIV_EVO = [3, 5, 7];           // niveaux où la capacité évolue (3 = Éveil, 5 = Sublimation, 7 = Apothéose)
  /* multiplicateur des dégâts, soins et protections de la capacité, par niveau (1 à 7) */
  const MUL = {
    basic: [1, 1.03, 1.06, 1.09, 1.13, 1.17, 1.22],
    special: [1, 1.04, 1.08, 1.12, 1.17, 1.22, 1.28],
    ult: [1, 1.04, 1.08, 1.13, 1.18, 1.24, 1.32]
  };
  const CD_NIV = 4, CD_MIN = 4;        // compétence : recharge −1 dès le niveau 4 (si >= 4 tours)
  const CD_NIV2 = 7, CD_MIN2 = 5;      // compétence : recharge −2 dès le niveau 7 (si >= 5 tours)
  const ULT_EN = [0, 0, 0, 5, 10, 15, 25];   // ultime : énergie au départ du combat, par niveau (1 à 7)
  /* capacité unique : PV et ATQ en plus (part), éveil (niv 3) = énergie, sublimation (niv 5) et apothéose (niv 7) selon le rôle */
  const PASSIF = { stat: [0, .015, .03, .05, .075, .10, .14], eveil: 10 };
  const SUBLIME = {
    rempart: { n: 'Rempart vivant', d: 'commence le combat avec une Protection de 6 % de ses PV' },
    soigneur: { n: 'Source intarissable', d: 'commence le combat avec RÉGÉN (1 tour)' },
    frappeur: { n: 'Premier sang', d: 'commence le combat avec ATQ+ (1 tour)' },
    furtif: { n: 'Ombre fuyante', d: '+3 % d’esquive' },
    entraveur: { n: 'Coup d’avance', d: 'commence le combat avec 10 % de jauge en plus' },
    chargeur: { n: 'Braises en réserve', d: 'commence le combat avec 1 charge' },
    aucun: { n: 'Instinct', d: 'commence le combat avec 8 % de jauge en plus' }
  };
  const SUB_V = { rempart: .06, soigneur: 1, frappeur: 1, furtif: .03, chargeur: 1, entraveur: 10, aucun: 8 };   // chiffres de SUBLIME
  const APOTHEOSE = {
    rempart: { n: 'Bastion éternel', d: 'commence avec +12 % de Protection et DÉF+ (2 tours)' },
    soigneur: { n: 'Grâce divine', d: 'commence avec RÉGÉN (2 tours), +12 % de Protection et +15 d’énergie' },
    frappeur: { n: 'Fureur draconique', d: 'commence avec ATQ+ (2 tours) et +8 % de critique' },
    furtif: { n: 'Spectre insaisissable', d: '+5 % d’esquive et +18 % de jauge au départ' },
    entraveur: { n: 'Emprise absolue', d: 'commence avec +20 % de jauge et +15 d’énergie' },
    chargeur: { n: 'Cœur surchargé', d: 'commence avec +1 charge bonus et +20 d’énergie' },
    aucun: { n: 'Ascension draconique', d: 'commence avec +15 % de jauge, ATQ+ (1 tour) et +8 % de Protection' }
  };
  /* coût pour ATTEINDRE le niveau n (index = niveau) : moins d'or + Reliques spéciales (Caverne / Côte / Volcan) */
  const COUT = [null, null,
    { or: 1000, acier: 15, niv: 10, et: 0 },
    { or: 2800, acier: 40, relCav: 4, niv: 20, et: 1 },
    { or: 7000, acier: 90, perles: 25, relCav: 8, niv: 35, et: 2 },
    { or: 18000, acier: 180, perles: 60, medailles: 12, relCote: 8, niv: 50, et: 4 },
    { or: 35000, acier: 320, perles: 110, medailles: 30, relCote: 10, relVol: 8, niv: 65, et: 5 },
    { or: 65000, acier: 500, perles: 180, medailles: 55, gemmes: 10, relVol: 16, niv: 80, et: 5 }];
  const mIc = k => `<img class="rpg-ic xs" src="img/icons/${k}.webp?v=296" alt="" draggable="false"> `;
  const RES = {
    or: ['gold', mIc('res_gold') + 'or'],
    acier: ['steel', mIc('res_steel') + 'acier'],
    perles: ['pearl', mIc('res_pearl') + 'perles'],
    medailles: ['medal', mIc('res_medal') + 'médailles'],
    gemmes: ['gems', mIc('res_gem') + 'gemmes'],
    relCav: ['mrel.cav', mIc('res_rel_cav') + 'Rel. Cavernes'],
    relCote: ['mrel.cote', mIc('res_rel_cote') + 'Rel. Côte'],
    relVol: ['mrel.vol', mIc('res_rel_vol') + 'Rel. Volcan']
  };
  const getRes = (sv, key) => {
    if (key.indexOf('mrel.') === 0) return (sv.mrel && sv.mrel[key.slice(5)]) | 0;
    return sv[key] | 0;
  };
  const addRes = (sv, key, delta) => {
    if (key.indexOf('mrel.') === 0) {
      if (!sv.mrel || typeof sv.mrel !== 'object') sv.mrel = { cav: 0, cote: 0, vol: 0 };
      const k = key.slice(5);
      sv.mrel[k] = (sv.mrel[k] | 0) + delta;
    } else {
      sv[key] = (sv[key] | 0) + delta;
    }
  };

  /* ======================= LES ÉVOLUTIONS =======================
     Boîte à outils (op) — chaque évolution est une liste d'op :
       ['eff', effet, tours, chance, cible]     effet du jeu (burn, scandal, offDown, defDown, stun, taunt, regen, defUp, offUp)
       ['frappe2', part, effet?, tours?, chance?] frappe aussi le 2e adversaire le plus affaibli (+ effet éventuel)
       ['soin', part, cible] ['prot', part, cible] ['purge', n, cible] ['energie', n, cible] ['jauge', n, cible] ['ralentit', n, cible]
       ['acheve', seuil, part]   si la cible reste sous le seuil de PV, frappe encore
       ['ricochet', part]        si la cible tombe, le coup rebondit sur l'adversaire le plus affaibli
       ['relance', n]            si un adversaire tombe : +n % de jauge
       ['brise'] ['dissipe']     AVANT le coup : brise la Protection / retire les bonus de la cible
       ['pouv', marque|muet|sursis, tours, cible]   mécaniques de pouvoirs.js (ignorées si ce fichier manque)
     cibles : t = la cible, tous = tous les adversaires, moi, allies = tous les alliés, faible = l'allié le plus blessé, cible = l'allié visé
     Par dragon : { b: [niveau 3, niveau 5], s: [...], u: [...] } (b = attaque de base, s = compétence, u = ultime).
     Un dragon absent de cette table reçoit des évolutions automatiques (auto()) d'après son élément et ses cibles. */
  const EVO = {
    brasero: { b: [['eff', 'burn', 1, .35, 't'], ['frappe2', .3]], s: [['eff', 'burn', 1, .5, 'tous'], ['eff', 'offUp', 2, 1, 'allies']], u: [['eff', 'defDown', 2, .6, 'tous'], ['relance', 30]] },
    givrelame: { b: [['eff', 'stun', 1, .1, 't'], ['ralentit', 10, 'tous']], s: [['eff', 'defDown', 2, 1, 't'], ['frappe2', .45, 'stun', 1, .15]], u: [['ralentit', 15, 'tous'], ['eff', 'stun', 1, .1, 'tous']] },
    rocaille: { b: [['prot', .05, 'faible'], ['soin', .04, 'moi']], s: [['prot', .08, 'moi'], ['eff', 'defUp', 2, 1, 'allies']], u: [['eff', 'offDown', 2, .6, 'tous'], ['prot', .08, 'allies']] },
    sylve: { b: [['eff', 'scandal', 2, .5, 't'], ['purge', 1, 'faible']], s: [['purge', 1, 'allies'], ['prot', .06, 'allies']], u: [['energie', 10, 'allies'], ['eff', 'defUp', 2, 1, 'allies']] },
    fulgur: { b: [['jauge', 10, 'moi'], ['frappe2', .4]], s: [['eff', 'defDown', 2, 1, 't'], ['energie', 10, 'allies']], u: [['ralentit', 15, 'tous'], ['relance', 35]] },
    maelstrom: { b: [['ralentit', 15, 't'], ['eff', 'defDown', 2, .5, 't']], s: [['eff', 'offDown', 2, .5, 'tous'], ['prot', .06, 'allies']], u: [['eff', 'defDown', 2, .6, 'tous'], ['eff', 'stun', 1, .1, 'tous']] },
    orfeo: { b: [['soin', .05, 'faible'], ['purge', 1, 'faible']], s: [['energie', 20, 'cible'], ['prot', .1, 'cible']], u: [['purge', 1, 'allies'], ['soin', .1, 'allies']] },
    miasme: { b: [['eff', 'offDown', 1, .4, 't'], ['frappe2', .3, 'scandal', 2, 1]], s: [['eff', 'defDown', 2, 1, 't'], ['pouv', 'marque', 2, 't']], u: [['eff', 'offDown', 2, .6, 'tous'], ['ralentit', 15, 'tous']] },
    ossuaire: { b: [['acheve', .3, .4], ['energie', 10, 'moi']], s: [['pouv', 'marque', 2, 't'], ['ricochet', .6]], u: [['brise'], ['ricochet', .9]] },
    celeste: { b: [['soin', .05, 'faible'], ['jauge', 10, 'allies']], s: [['prot', .06, 'allies'], ['energie', 10, 'allies']], u: [['eff', 'regen', 2, 1, 'allies'], ['eff', 'stun', 1, .2, 'tous']] },
    scorie: { b: [['eff', 'burn', 1, .4, 't'], ['relance', 25]], s: [['jauge', 15, 'moi'], ['frappe2', .45, 'burn', 2, 1]], u: [['brise'], ['ricochet', .8]] },
    pyroclaste: { b: [['prot', .05, 'moi'], ['eff', 'burn', 1, .5, 't']], s: [['prot', .06, 'allies'], ['eff', 'defDown', 2, .5, 'tous']], u: [['prot', .1, 'moi'], ['prot', .07, 'allies']] },
    ignis: { b: [['eff', 'burn', 1, .35, 't'], ['soin', .04, 'moi']], s: [['acheve', .3, .45], ['frappe2', .4, 'burn', 2, 1]], u: [['eff', 'burn', 2, 1, 'tous'], ['energie', 15, 'allies']] },
    kaldera: { b: [['eff', 'burn', 1, .4, 't'], ['frappe2', .3]], s: [['eff', 'burn', 2, .5, 'tous'], ['eff', 'defDown', 2, .6, 'tous']], u: [['ralentit', 15, 'tous'], ['relance', 35]] },
    bruine: { b: [['ralentit', 10, 't'], ['purge', 1, 'faible']], s: [['eff', 'regen', 2, 1, 'allies'], ['prot', .06, 'allies']], u: [['energie', 10, 'allies'], ['jauge', 15, 'allies']] },
    abysse: { b: [['ralentit', 15, 't'], ['soin', .04, 'moi']], s: [['eff', 'stun', 1, .15, 't'], ['frappe2', .4]], u: [['brise'], ['ricochet', .8]] },
    corail: { b: [['prot', .05, 'faible'], ['ralentit', 10, 't']], s: [['purge', 1, 'allies'], ['eff', 'defUp', 2, 1, 'allies']], u: [['soin', .07, 'allies'], ['energie', 10, 'allies']] },
    leviathan: { b: [['ralentit', 15, 't'], ['eff', 'offDown', 2, .5, 't']], s: [['ralentit', 10, 'tous'], ['eff', 'defDown', 2, .6, 'tous']], u: [['eff', 'stun', 1, .1, 'tous'], ['prot', .08, 'allies']] },
    ronce: { b: [['eff', 'scandal', 2, .4, 't'], ['frappe2', .3]], s: [['eff', 'defDown', 2, 1, 't'], ['frappe2', .45, 'scandal', 2, 1]], u: [['eff', 'offDown', 2, .5, 'tous'], ['relance', 30]] },
    mycelia: { b: [['eff', 'offDown', 1, .4, 't'], ['frappe2', .3, 'scandal', 2, 1]], s: [['ralentit', 10, 'tous'], ['eff', 'defDown', 2, .5, 'tous']], u: [['soin', .06, 'allies'], ['pouv', 'marque', 2, 'tous']] },
    sequoia: { b: [['prot', .05, 'moi'], ['soin', .04, 'faible']], s: [['prot', .07, 'moi'], ['eff', 'regen', 2, 1, 'allies']], u: [['purge', 1, 'allies'], ['eff', 'defUp', 2, 1, 'allies']] },
    gaia: { b: [['eff', 'scandal', 2, .4, 't'], ['purge', 1, 'faible']], s: [['eff', 'regen', 2, 1, 'allies'], ['energie', 10, 'allies']], u: [['eff', 'scandal', 2, 1, 'tous'], ['prot', .07, 'allies']] },
    lueur: { b: [['jauge', 10, 'moi'], ['frappe2', .3]], s: [['eff', 'defDown', 2, 1, 't'], ['energie', 10, 'allies']], u: [['eff', 'offDown', 2, .5, 'tous'], ['jauge', 15, 'allies']] },
    prisme: { b: [['frappe2', .3], ['energie', 10, 'moi']], s: [['eff', 'defDown', 2, 1, 't'], ['relance', 25]], u: [['eff', 'defDown', 2, .6, 'tous'], ['relance', 30]] },
    aurore: { b: [['soin', .04, 'faible'], ['energie', 10, 'allies']], s: [['purge', 1, 'allies'], ['soin', .07, 'allies']], u: [['prot', .07, 'allies'], ['energie', 15, 'allies']] },
    suie: { b: [['eff', 'offDown', 1, .4, 't'], ['relance', 25]], s: [['pouv', 'marque', 2, 't'], ['frappe2', .45]], u: [['dissipe'], ['ricochet', .8]] },
    nocturne: { b: [['eff', 'defDown', 1, .4, 't'], ['frappe2', .3, 'offDown', 2, 1]], s: [['pouv', 'marque', 2, 't'], ['ralentit', 15, 't']], u: [['ralentit', 15, 'tous'], ['eff', 'stun', 1, .15, 'tous']] },
    erebe: { b: [['eff', 'offDown', 1, .5, 't'], ['soin', .05, 'moi']], s: [['eff', 'defDown', 2, 1, 't'], ['frappe2', .45]], u: [['brise'], ['ricochet', .9]] },
    astrae: { b: [['frappe2', .3], ['energie', 10, 'allies']], s: [['eff', 'defDown', 2, .5, 'tous'], ['energie', 10, 'allies']], u: [['purge', 1, 'allies'], ['prot', .07, 'allies']] },
    nihil: { b: [['eff', 'offDown', 1, .5, 't'], ['frappe2', .3, 'scandal', 2, 1]], s: [['pouv', 'marque', 2, 't'], ['energie', 15, 'moi']], u: [['eff', 'offDown', 2, .6, 'tous'], ['relance', 30]] },
    pyrrhos: { b: [['frappe2', .3, 'burn', 1, 1], ['acheve', .3, .4]], s: [['eff', 'defDown', 2, .5, 'tous'], ['relance', 25]], u: [['brise'], ['ricochet', .8]] },
    ignivar: { b: [['eff', 'burn', 1, .4, 't'], ['frappe2', .3]], s: [['energie', 10, 'allies'], ['prot', .06, 'allies']], u: [['eff', 'burn', 2, 1, 'tous'], ['relance', 30]] },
    thalassa: { b: [['ralentit', 15, 't'], ['prot', .05, 'faible']], s: [['purge', 1, 'allies'], ['soin', .07, 'allies']], u: [['ralentit', 15, 'tous'], ['prot', .08, 'allies']] },
    nerys: { b: [['eff', 'defDown', 1, .4, 't'], ['frappe2', .3]], s: [['ralentit', 15, 't'], ['energie', 15, 'moi']], u: [['eff', 'offDown', 2, .5, 'tous'], ['eff', 'stun', 1, .1, 'tous']] },
    yggra: { b: [['eff', 'scandal', 2, .4, 't'], ['purge', 1, 'faible']], s: [['purge', 1, 'allies'], ['prot', .06, 'allies']], u: [['energie', 10, 'allies'], ['pouv', 'sursis', 1, 'allies']] },
    sylvaris: { b: [['eff', 'offDown', 1, .4, 't'], ['frappe2', .3, 'scandal', 2, 1]], s: [['eff', 'defDown', 2, .5, 'tous'], ['ralentit', 10, 'tous']], u: [['eff', 'scandal', 2, 1, 'tous'], ['relance', 30]] },
    solarion: { b: [['eff', 'offDown', 1, .4, 't'], ['prot', .05, 'faible']], s: [['eff', 'defUp', 2, 1, 'moi'], ['jauge', 10, 'allies']], u: [['prot', .07, 'allies'], ['purge', 1, 'allies']] },
    aurea: { b: [['energie', 10, 'moi'], ['frappe2', .3]], s: [['energie', 10, 'allies'], ['eff', 'defUp', 2, 1, 'allies']], u: [['eff', 'defDown', 2, .5, 'tous'], ['soin', .07, 'allies']] },
    noxar: { b: [['acheve', .3, .4], ['relance', 25]], s: [['pouv', 'marque', 2, 't'], ['frappe2', .45]], u: [['brise'], ['ricochet', .8]] },
    umbrielle: { b: [['eff', 'defDown', 1, .4, 't'], ['frappe2', .3, 'offDown', 2, 1]], s: [['ralentit', 15, 't'], ['pouv', 'muet', 1, 't']], u: [['pouv', 'marque', 2, 'tous'], ['ralentit', 15, 'tous']] }
  };
  /* évolutions Niveau 7 (Apothéose) dédiées par dragon : { b, s, u } — mécaniques avancées variées */
  const EVO7 = {
    brasero:    { b: ['volvie', .08],                  s: ['eclat', .35],                 u: [['execute', .55], ['eff', 'burn', 2, 1, 'tous']] },
    givrelame:  { b: ['voljauge', 18],                 s: ['perce', .55],                 u: [['propage'], ['ralentit', 22, 'tous']] },
    rocaille:   { b: ['rage_bas', .5, .14],            s: ['cdreduit', 1, 'moi'],         u: [['prot', .14, 'allies'], ['eff', 'defUp', 2, 1, 'allies']] },
    sylve:      { b: ['cdreduit', 1, 'faible'],        s: ['propage'],                    u: [['soin', .14, 'allies'], ['cdreduit', 1, 'allies']] },
    fulgur:     { b: ['assist', .55],                  s: ['voljauge', 22],               u: [['eclat', .4], ['relance', 45]] },
    maelstrom:  { b: ['voljauge', 16],                 s: ['propage'],                    u: [['perce', .5], ['ralentit', 20, 'tous']] },
    orfeo:      { b: ['assist', .5],                   s: ['cdreduit', 1, 'cible'],       u: [['soin', .15, 'allies'], ['eff', 'offUp', 2, 1, 'allies']] },
    miasme:     { b: ['propage'],                      s: ['volen', 20],                  u: [['propage'], ['volvie', .12]] },
    ossuaire:   { b: ['perce', .45],                   s: ['execute', .5],                u: [['volvie', .15], ['execute', .65]] },
    celeste:    { b: ['assist', .5],                   s: ['cdreduit', 1, 'allies'],      u: [['pouv', 'sursis', 1, 'allies'], ['soin', .12, 'allies']] },
    scorie:     { b: ['execute', .4],                  s: ['eclat', .35],                 u: [['perce', .65], ['relance', 40]] },
    pyroclaste: { b: ['rage_bas', .55, .15],           s: ['eclat', .32],                 u: [['prot', .14, 'allies'], ['eff', 'burn', 2, 1, 'tous']] },
    ignis:      { b: ['volvie', .09],                  s: ['execute', .48],               u: [['eclat', .4], ['volvie', .12]] },
    kaldera:    { b: ['eclat', .28],                   s: ['propage'],                    u: [['perce', .6], ['eff', 'burn', 2, 1, 'tous']] },
    bruine:     { b: ['voljauge', 15],                 s: ['cdreduit', 1, 'allies'],      u: [['soin', .14, 'allies'], ['jauge', 22, 'allies']] },
    abysse:     { b: ['volen', 16],                    s: ['perce', .55],                 u: [['execute', .6], ['volvie', .14]] },
    corail:     { b: ['rage_bas', .5, .14],            s: ['volbuff'],                    u: [['prot', .14, 'allies'], ['cdreduit', 1, 'allies']] },
    leviathan:  { b: ['voljauge', 18],                 s: ['eclat', .35],                 u: [['ralentit', 25, 'tous'], ['perce', .55]] },
    ronce:      { b: ['volvie', .08],                  s: ['propage'],                    u: [['eclat', .38], ['volvie', .12]] },
    mycelia:    { b: ['volen', 15],                    s: ['propage'],                    u: [['propage'], ['cdreduit', 1, 'allies']] },
    sequoia:    { b: ['rage_bas', .55, .16],           s: ['soin', .12, 'allies'],        u: [['prot', .15, 'allies'], ['pouv', 'sursis', 1, 'allies']] },
    gaia:       { b: ['assist', .5],                   s: ['cdreduit', 1, 'allies'],      u: [['soin', .14, 'allies'], ['propage']] },
    lueur:      { b: ['assist', .55],                  s: ['volbuff'],                    u: [['jauge', 24, 'allies'], ['eclat', .35]] },
    prisme:     { b: ['perce', .45],                   s: ['assist', .6],                 u: [['eclat', .42], ['relance', 45]] },
    aurore:     { b: ['cdreduit', 1, 'faible'],        s: ['soin', .13, 'allies'],        u: [['pouv', 'sursis', 1, 'allies'], ['energie', 20, 'allies']] },
    suie:       { b: ['volbuff'],                      s: ['voljauge', 22],               u: [['perce', .65], ['execute', .55]] },
    nocturne:   { b: ['volen', 18],                    s: ['propage'],                    u: [['volen', 25], ['eclat', .4]] },
    erebe:      { b: ['volvie', .1],                   s: ['perce', .55],                 u: [['execute', .65], ['volvie', .16]] },
    astrae:     { b: ['assist', .55],                  s: ['cdreduit', 1, 'allies'],      u: [['prot', .14, 'allies'], ['jauge', 20, 'allies']] },
    nihil:      { b: ['volbuff'],                      s: ['volen', 22],                  u: [['propage'], ['perce', .6]] },
    pyrrhos:    { b: ['execute', .42],                 s: ['eclat', .36],                 u: [['perce', .65], ['volvie', .14]] },
    ignivar:    { b: ['assist', .52],                  s: ['rage_bas', .5, .15],          u: [['eclat', .42], ['eff', 'offUp', 2, 1, 'allies']] },
    thalassa:   { b: ['voljauge', 16],                 s: ['cdreduit', 1, 'allies'],      u: [['soin', .14, 'allies'], ['ralentit', 20, 'tous']] },
    nerys:      { b: ['volen', 16],                    s: ['volbuff'],                    u: [['perce', .58], ['voljauge', 24]] },
    yggra:      { b: ['cdreduit', 1, 'faible'],        s: ['soin', .12, 'allies'],        u: [['cdreduit', 1, 'allies'], ['prot', .14, 'allies']] },
    sylvaris:   { b: ['propage'],                      s: ['volvie', .1],                 u: [['propage'], ['eclat', .38]] },
    solarion:   { b: ['rage_bas', .55, .15],           s: ['assist', .6],                 u: [['prot', .15, 'allies'], ['eff', 'offUp', 2, 1, 'allies']] },
    aurea:      { b: ['assist', .55],                  s: ['cdreduit', 1, 'allies'],      u: [['soin', .13, 'allies'], ['energie', 20, 'allies']] },
    noxar:      { b: ['perce', .48],                   s: ['execute', .52],               u: [['volbuff'], ['execute', .65]] },
    umbrielle:  { b: ['volbuff'],                      s: ['volen', 22],                  u: [['propage'], ['voljauge', 24]] }
  };

  /* évolutions automatiques (dragon sans ligne dans EVO / EVO7) : d'après l'élément, le rôle et le type de cible */
  const AUTO_EL = {
    feu: { t: ['eff', 'burn', 1, .4, 't'], tous: ['eff', 'burn', 1, .5, 'tous'], e7: { basic: ['volvie', .08], special: ['eclat', .34], ult: ['execute', .55] } },
    eau: { t: ['ralentit', 15, 't'], tous: ['ralentit', 10, 'tous'], e7: { basic: ['voljauge', 16], special: ['perce', .5], ult: ['propage'] } },
    nature: { t: ['eff', 'scandal', 2, .4, 't'], tous: ['eff', 'scandal', 2, .5, 'tous'], e7: { basic: ['propage'], special: ['cdreduit', 1, 'allies'], ult: ['soin', .13, 'allies'] } },
    lumiere: { t: ['energie', 10, 'moi'], tous: ['energie', 10, 'allies'], e7: { basic: ['assist', .52], special: ['cdreduit', 1, 'allies'], ult: ['pouv', 'sursis', 1, 'allies'] } },
    ombre: { t: ['eff', 'offDown', 1, .4, 't'], tous: ['eff', 'offDown', 2, .5, 'tous'], e7: { basic: ['volbuff'], special: ['volen', 20], ult: ['perce', .6] } }
  };
  function auto(c, k) {
    const a = c && c[k]; if (!a) return [];
    const E = AUTO_EL[c.el] || AUTO_EL.feu, ty = a.t;
    const e7 = (ty === 'allAllies' || ty === 'ally' || ty === 'self')
      ? (k === 'ult' ? ['cdreduit', 1, 'allies'] : ['soin', .11, 'allies'])
      : (E.e7[k] || ['perce', .5]);
    if (ty === 'allAllies' || ty === 'ally' || ty === 'self') return [['purge', 1, 'allies'], k === 'ult' ? ['energie', 10, 'allies'] : ['prot', .06, 'allies'], e7];
    if (ty === 'allEnemies') return [E.tous, ['relance', 30], e7];
    return [E.t, k === 'ult' ? ['ricochet', .8] : ['frappe2', k === 'basic' ? .35 : .6], e7];
  }
  const KS = ['basic', 'special', 'ult'], KL = { basic: 'b', special: 's', ult: 'u' };
  const KN = { basic: 'Attaque de base', special: 'Compétence', ult: 'Ultime', passive: 'Capacité unique' };
  const evoDe = (c, k, i) => {
    const kl = KL[k];
    let v = null;
    if (i === 2) {
      const e7 = EVO7[c.id];
      v = (e7 && e7[kl]) || auto(c, k)[2];
    } else {
      const e = EVO[c.id], l = e && e[kl];
      v = l ? l[i] : auto(c, k)[i];
    }
    return v ? (Array.isArray(v[0]) ? v : [v]) : [];
  };
  /* évolutions acquises au niveau n : liste de { n: nom, ops, niv } */
  function evos(c, k, n) { const r = []; NIV_EVO.forEach((nv, i) => { if (n >= nv) { const ops = evoDe(c, k, i); if (ops.length) r.push({ niv: nv, ops, n: nomEvo(ops) }) } }); return r }

  /* ======================= pont avec le jeu ======================= */
  let B = null, EV = null, CTX = null;
  const E = { anim: null };
  const PRE = { brise: 1, dissipe: 1 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pc = v => Math.round(v * 100);
  const esc = s => String(s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

  /* niveaux d'un dragon dans la sauvegarde : [b, s, u, p], tolérant avec les vieilles parties */
  function niveaux(id, sv) {
    sv = sv || (B && B.SV()); const l = sv && sv.cap && sv.cap[id];
    return [0, 1, 2, 3].map(i => clamp((l && l[i]) | 0 || 1, 1, NIV_MAX));
  }
  /* niveaux d'un dragon au moment où le combat le crée */
  function niveauxUnite(x, team, g) {
    const M = window.Maitrise;
    if (M && M.essai) { const e = M.essai[team]; if (e) return (typeof e === 'function' ? e(x) : e).map(v => clamp(v | 0 || 1, 1, NIV_MAX)) }
    if (g.mode === 'pvp' || g.mode === 'duel') return [NIV_EN_LIGNE, NIV_EN_LIGNE, NIV_EN_LIGNE, NIV_EN_LIGNE];
    if (Array.isArray(x.m)) return [0, 1, 2, 3].map(i => clamp(x.m[i] | 0 || 1, 1, NIV_MAX));
    if (g.mode === 'rank' || team !== 0) return [1, 1, 1, 1];
    const sv = B.SV(); if (!sv || !sv.owned || !sv.owned[x.id]) return [1, 1, 1, 1];
    return niveaux(x.id, sv);
  }

  /* ======================= texte ======================= */
  const EFL = k => { const e = B && B.EFF[k]; return e ? e.l.replace(' ▲', '+').replace(' ▼', '−') : k };
  const tours = n => n + ' tour' + (n > 1 ? 's' : '');
  const CIB = { t: 'à la cible', tous: 'à tous les adversaires' };
  const NOMS = {
    frappe2: 'Double impact', soin: 'Souffle de vie', prot: 'Égide', purge: 'Purification', energie: 'Ferveur', jauge: 'Célérité',
    ralentit: 'Entrave', acheve: 'Acharnement', ricochet: 'Rebond', relance: 'Élan', brise: 'Brise-bouclier', dissipe: 'Dissipation',
    volvie: 'Vampirisme', voljauge: 'Siphon de vitesse', volen: 'Drain d’énergie', volbuff: 'Pillage', execute: 'Exécution',
    perce: 'Frappe perforante', propage: 'Contagion', assist: 'Appel d’allié', eclat: 'Onde élémentaire', cdreduit: 'Accélération',
    rage_bas: 'Dernier bastion',
    burn: 'Braise', scandal: 'Venin', offDown: 'Affaiblissement', defDown: 'Garde brisée', stun: 'Sidération', taunt: 'Défi', regen: 'Sève',
    defUp: 'Carapace', offUp: 'Rage', marque: 'Marque du chasseur', muet: 'Silence', sursis: 'Dernier souffle'
  };
  function nomEvo(ops) { const o = ops[0]; return NOMS[o[0] === 'eff' || o[0] === 'pouv' ? o[1] : o[0]] || 'Évolution' }
  function txtOp(o) {
    const [k, a, b, c, d] = o;
    const qui = (cb, moi, al, faible, cible) => ({ moi, allies: al, faible, cible, tous: al })[cb] || al;
    switch (k) {
      case 'eff': {
        const buff = B && B.EFF[a] && B.EFF[a].buff;
        if (buff) return qui(d, `gagne ${EFL(a)} (${tours(b)})`, `tous les alliés gagnent ${EFL(a)} (${tours(b)})`, `l’allié le plus blessé gagne ${EFL(a)}`, `l’allié visé gagne ${EFL(a)} (${tours(b)})`);
        return `${c < 1 ? pc(c) + ' % de chance d’infliger ' : 'inflige '}${EFL(a)} (${tours(b)}) ${CIB[d] || 'à la cible'}`;
      }
      case 'frappe2': return `frappe aussi l’adversaire le plus affaibli à ${pc(a)} %${b ? (d != null && d < 1 ? `, ${pc(d)} % de chance de lui infliger ${EFL(b)}` : ` et lui inflige ${EFL(b)}`) + ` (${tours(c)})` : ''}`;
      case 'soin': return qui(b, `se soigne de ${pc(a)} %`, `soigne tous les alliés de ${pc(a)} %`, `soigne de ${pc(a)} % l’allié le plus blessé`, `soigne l’allié visé de ${pc(a)} %`);
      case 'prot': return qui(b, `gagne une Protection de ${pc(a)} %`, `Protection de ${pc(a)} % pour tous les alliés`, `Protection de ${pc(a)} % pour l’allié le plus blessé`, `Protection de ${pc(a)} % pour l’allié visé`);
      case 'purge': return qui(b, `retire ${a} malus`, `retire ${a} malus à chaque allié`, `retire ${a} malus à l’allié le plus blessé`, `retire ${a} malus à l’allié visé`);
      case 'energie': return qui(b, `+${a} d’énergie`, `tous les alliés gagnent ${a} d’énergie`, `l’allié le plus blessé gagne ${a} d’énergie`, `l’allié visé gagne ${a} d’énergie`);
      case 'jauge': return qui(b, `+${a} % de jauge de tour`, `tous les alliés gagnent ${a} % de jauge`, `l’allié le plus blessé gagne ${a} % de jauge`, `l’allié visé gagne ${a} % de jauge`);
      case 'ralentit': return b === 'tous' ? `tous les adversaires perdent ${a} % de jauge` : `la cible perd ${a} % de jauge`;
      case 'acheve': return `si la cible reste sous ${pc(a)} % de PV, frappe encore (${pc(b)} %)`;
      case 'ricochet': return `si la cible tombe, le coup rebondit sur l’adversaire le plus affaibli (${pc(a)} %)`;
      case 'relance': return `si un adversaire tombe : +${a} % de jauge (rejoue plus vite)`;
      case 'brise': return 'brise d’abord la Protection de la cible';
      case 'dissipe': return 'retire d’abord tous les bonus de la cible';
      case 'volvie': return `se soigne de ${pc(a)} % de ses PV max après l’action`;
      case 'voljauge': return `vole ${a} % de jauge à la cible et se l’ajoute`;
      case 'volen': return `draine ${a} d’énergie à la cible et en gagne autant`;
      case 'volbuff': return 'vole 1 bonus actif de la cible et se l’applique (2 tours)';
      case 'execute': return `inflige jusqu’à +${pc(a)} % de dégâts bonus selon les PV manquants de la cible`;
      case 'perce': return `frappe perforante bonus (${pc(a)} %) qui ignore la Protection`;
      case 'propage': return 'propage 1 malus de la cible à tous les autres adversaires';
      case 'assist': return `l’allié le plus fort frappe aussi la cible (${pc(a)} %)`;
      case 'eclat': return `onde de choc (${pc(a)} %) sur tous les adversaires`;
      case 'cdreduit': return qui(b, `réduit sa recharge de ${tours(a)}`, `réduit la recharge de tous les alliés de ${tours(a)}`, `réduit la recharge de l’allié le plus blessé de ${tours(a)}`, `réduit la recharge de l’allié visé de ${tours(a)}`);
      case 'rage_bas': return `sous ${pc(a)} % de PV : gagne +${pc(b)} % de Protection et +15 d’énergie`;
      case '_s': return a;
      case 'pouv': {
        const l = { marque: `MARQUÉ (${tours(b)})`, muet: `MUET (${tours(b)})`, sursis: `SURSIS (${tours(b)})` }[a] || a;
        return a === 'sursis' ? `tous les alliés gagnent ${l}` : c === 'tous' ? `tous les adversaires deviennent ${l}` : `la cible devient ${l}`;
      }
    }
    return '';
  }
  const txtOps = ops => { const t = ops.map(txtOp).filter(Boolean).join(' ; '); return t.charAt(0).toUpperCase() + t.slice(1) + '.' };
  /* chiffres de la description, mis à l'échelle du niveau */
  function echelle(d, mul) {
    if (mul === 1) return d;
    /* v260 : un seul passage, pour qu'un chiffre ne soit jamais multiplié deux fois (« Protection … 420% de dégâts ») ; « PROTECTION de N% » compte aussi */
    return String(d).replace(/(\d+)\s?% de dégâts|((?:[Ss]oigne|[Pp]rotection|PROTECTION)[^.%;]*?)(\d+)\s?%|(\d+)%(?= aux autres| à tous les autres| si la cible est sous| si Fumerolle| par malus sur la cible)/g,
      (m, v, a, w, x) => v !== undefined ? Math.round(v * mul) + '% de dégâts' : x !== undefined ? Math.round(x * mul) + '%' : a + Math.round(w * mul) + '%');
  }
  const cdDe = (cd, n) => {
    let c = cd;
    if (n >= CD_NIV && c >= CD_MIN) c -= 1;
    if (n >= CD_NIV2 && cd >= CD_MIN2 && c > 2) c -= 1;
    return c;
  };
  const roleDe = id => (window.Pouvoirs && Pouvoirs.ROLE && Pouvoirs.ROLE[id]) || 'aucun';
  /* bonus variés par niveau (au-delà du niv. 1) selon le rôle du dragon (plafonnés pour rester équilibrés jusqu'au niv. 7) */
  const VARIE_ROLE = {
    frappeur: { dmg: .045, crit: .025, txt: d => `+${Math.round(d * 2.5)}% critique` },
    entraveur: { stun: .035, ral: 3.5, txt: d => `+${Math.round(d * 3.5)}% ÉTOURDIR, −${Math.round(d * 3.5)}% jauge cible` },
    soigneur: { heal: .05, healW: .025, txt: d => `soigne le plus blessé de ${Math.round(d * 2.5)}%` },
    rempart: { prot: .025, dmg: .02, txt: d => `+${Math.round(d * 2.5)}% Protection après action` },
    furtif: { evade: .015, tm: 3.5, txt: d => `+${Math.min(10, Math.round(d * 1.5))}% esquive, +${Math.round(d * 3.5)}% jauge` },
    chargeur: { en: 3, dmg: .035, txt: d => `+${d * 3} énergie` },
    aucun: { dmg: .035, tm: 3, txt: d => `+${d * 3}% jauge` }
  };
  const varieDe = id => VARIE_ROLE[roleDe(id)] || VARIE_ROLE.aucun;
  /* multiplicateur réel d'une capacité : la table MUL et le bonus de rôle, comme effMul dans lancer() */
  const mulReel = (id, k, n) => { const v = varieDe(id), d = Math.max(0, n - 1); return MUL[k][n - 1] + (v.dmg || 0) * d + (v.heal || 0) * d };
  /* texte complet d'une capacité à un niveau donné (fiche et combat) */
  function desc(c, k, n, sansEvo) {
    if (k === 'passive') return c.passive.d + (n > 1 ? ' ' + txtPassif(c, n) : '');
    const a = c[k], base = echelle(a.d, mulReel(c.id, k, n)), ev = evos(c, k, n);
    const d = Math.max(0, n - 1), v = varieDe(c.id);
    let x = base;
    if (d > 0) x += ` [Niv.${n} : ${v.txt(d)}]`;
    if (k === 'special' && cdDe(a.cd, n) !== a.cd) x += ` Recharge ${cdDe(a.cd, n)} tours.`;
    if (k === 'ult' && ULT_EN[n - 1]) x += ` Commence le combat avec ${ULT_EN[n - 1]} d’énergie.`;
    if (!sansEvo) ev.forEach(e => { x += ` ✦ ${e.n} : ${txtOps(e.ops)}` });
    return x;
  }
  function txtPassif(c, n) {
    const l = [`+${pc(PASSIF.stat[n - 1])} % de PV et d’ATQ`];
    if (n >= 3) l.push(`commence avec ${PASSIF.eveil} d’énergie (Éveil)`);
    if (n >= 5) { const s = SUBLIME[roleDe(c.id)] || SUBLIME.aucun; l.push(`${s.d} (${s.n})`) }
    if (n >= 7) { const ap = APOTHEOSE[roleDe(c.id)] || APOTHEOSE.aucun; l.push(`${ap.d} (${ap.n})`) }
    return '✦ Maîtrise : ' + l.join(', ') + '.';
  }

  /* ======================= combat ======================= */
  function cibles(u, t, cb) {
    switch (cb) {
      case 't': return t && !t.dead && t.team !== u.team ? [t] : [];
      case 'tous': return B.foes(u).filter(x => !x.dead);
      case 'moi': return u.dead ? [] : [u];
      case 'faible': return B.allies(u).filter(x => !x.dead).sort((a, b) => a.hp / a.max - b.hp / b.max).slice(0, 1);
      case 'cible': return t && !t.dead && t.team === u.team ? [t] : u.dead ? [] : [u];
      default: return B.allies(u).filter(x => !x.dead);
    }
  }
  function plusFaible(u, sauf) {
    const g = B.G();
    return B.foes(u).filter(x => !x.dead && x !== sauf).sort((a, b) => a.hp / a.max - b.hp / b.max || g.units.indexOf(a) - g.units.indexOf(b))[0];
  }
  /* ======================= VFX 3D DE MAÎTRISE (amplification niv. 3→7 + 11 spécificités) ======================= */
  function elCol(u) {
    try { return (B.ELS && u && u.tpl && B.ELS[u.tpl.el] && B.ELS[u.tpl.el].c) || '#ffd166'; } catch (e) { return '#ffd166'; }
  }
  function beam3D(pA, pB, col, dur = 360, r = .11, orb = true) {
    try {
      if (!B.V || !B.V() || !B.T3 || !B.T3() || !window.THREE) return;
      const T3 = B.T3(), g = B.grp(), d = pA.distanceTo(pB);
      if (d < .1) { B.rm(g); return; }
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false });
      const cylGeo = new THREE.CylinderGeometry(r * .65, r, d, 8, 1, true);
      const cyl = new THREE.Mesh(cylGeo, mat);
      cyl.position.copy(pA).lerp(pB, .5);
      cyl.lookAt(pB); cyl.rotateX(Math.PI / 2);
      g.add(cyl);
      let sp = null, spGeo = null, spMat = null;
      if (orb) {
        spGeo = new THREE.SphereGeometry(r * 2.4, 10, 8);
        spMat = mat.clone();
        sp = new THREE.Mesh(spGeo, spMat);
        sp.position.copy(pA); g.add(sp);
      }
      B.tw(dur, p => {
        mat.opacity = Math.sin(p * Math.PI) * .95;
        cyl.scale.set(1 + p * .6, 1, 1 + p * .6);
        if (sp) { sp.position.lerpVectors(pA, pB, p); spMat.opacity = 1 - p * .6; sp.scale.setScalar(1.2 - p * .4); }
      }).then(() => {
        B.rm(g);
        try { cylGeo.dispose(); mat.dispose(); if (spGeo) spGeo.dispose(); if (spMat) spMat.dispose(); } catch (e) { }
      });
    } catch (e) { }
  }
  function fxNiveau(u, t, niv, isUlt) {
    try {
      if (!B.V || !B.V() || !u || !u.m || niv < 3) return;
      const col = elCol(u), pU = B.wp(u, .2), pT = (t && !t.dead && t.m && t.team !== u.team) ? B.wp(t, .8) : null;
      if (niv >= 7) {
        if (B.pillar) B.pillar(pU, '#c77dff', 9.5, 1.25, 560);
        if (B.ringFx) { B.ringFx(pU, col, 2.8, 460); B.ringFx(pU, '#ffd166', 4.2, 580); }
        if (B.burstAt) B.burstAt(B.wp(u, 1.1), '#ffd166', isUlt ? 24 : 14);
        if (pT && window.Vfx && Vfx.ring) Vfx.ring(pT, '#c77dff', isUlt ? 6.5 : 4.2, 520);
        if (B.shake) B.shake(isUlt ? 340 : 210);
        if (isUlt && B.flash) B.flash('#c77dff');
      } else if (niv >= 5) {
        if (B.ringFx) B.ringFx(pU, col, 2.5, 420);
        if (B.pillar) B.pillar(pU, col, 8, .85, 380);
        if (B.burstAt) B.burstAt(B.wp(u, 1.0), col, isUlt ? 16 : 10);
        if (B.shake) B.shake(isUlt ? 200 : 120);
      } else {
        if (B.ringFx) B.ringFx(pU, col, 1.8, 340);
        if (B.burstAt) B.burstAt(B.wp(u, .9), col, 7);
      }
    } catch (e) { }
  }
  function fxSpec(kind, u, t, list) {
    try {
      if (!B.V || !B.V() || !u || !u.m) return;
      const pU = B.wp(u, 1.0), pT = (t && t.m) ? B.wp(t, 1.0) : null, col = elCol(u);
      if (kind === 'volvie' && pT) {
        beam3D(pT, pU, '#ff3366', 420, .13, true);
        if (B.ringFx) B.ringFx(B.wp(u, .15), '#38e58c', 2.0, 420);
      } else if (kind === 'voljauge' && pT) {
        beam3D(pT, pU, '#38e8ff', 380, .11, true);
        if (B.ringFx) B.ringFx(B.wp(u, .2), '#ffd166', 2.3, 400);
      } else if (kind === 'volen' && pT) {
        beam3D(pT, pU, '#c77dff', 400, .13, true);
        if (B.burstAt) B.burstAt(pU, '#c77dff', 12);
      } else if (kind === 'volbuff' && pT) {
        beam3D(pT, pU, '#ffd166', 440, .15, true);
        if (B.ringFx) B.ringFx(pT, '#ffd166', 2.2, 340);
        if (B.pillar) B.pillar(B.wp(u, .1), '#ffd166', 8.5, .9, 400);
      } else if (kind === 'execute' && pT) {
        if (window.Vfx && Vfx.slash) { Vfx.slash(t, '#ff2244'); setTimeout(() => { try { Vfx.slash(t, '#ffd166') } catch (e) { } }, 90); }
        if (B.pillar) B.pillar(B.wp(t, .1), '#ff2244', 10, 1.1, 460);
        if (B.burstAt) B.burstAt(pT, '#ff2244', 20);
        if (B.flash) B.flash('#ff2244');
        if (B.shake) B.shake(280);
      } else if (kind === 'perce' && pT) {
        beam3D(pU, pT, '#7df9ff', 340, .16, true);
        if (B.ringFx) B.ringFx(pT, '#ffffff', 2.6, 360);
        if (B.burstAt) B.burstAt(pT, '#7df9ff', 14);
        if (B.shake) B.shake(170);
      } else if (kind === 'propage' && pT && Array.isArray(list)) {
        list.forEach(x => { if (x && x.m) { beam3D(pT, B.wp(x, 1.0), '#a855f7', 420, .10, true); if (B.ringFx) B.ringFx(B.wp(x, .2), '#a855f7', 1.8, 380); } });
      } else if (kind === 'assist' && pT && list) {
        const pA = list.m ? B.wp(list, 1.0) : pU;
        beam3D(pU, pA, '#ffd166', 320, .11, false);
        beam3D(pA, pT, elCol(list), 360, .14, true);
        if (B.hopU) B.hopU(list, .85, 280);
        if (window.Vfx && Vfx.slash) Vfx.slash(t, '#ffd166');
      } else if (kind === 'eclat' && Array.isArray(list)) {
        const cPos = list.length && list[0].m ? B.wp(list[0], .2) : pU;
        if (window.Vfx && Vfx.ring) Vfx.ring(cPos, col, 8.5, 580);
        list.forEach(x => { if (x && x.m && B.burstAt) B.burstAt(B.wp(x, .9), col, 10); });
        if (B.shake) B.shake(230);
      } else if (kind === 'cdreduit' && Array.isArray(list)) {
        list.forEach(x => { if (x && x.m && B.ringFx) { B.ringFx(B.wp(x, .2), '#38e8ff', 2.1, 440); if (B.burstAt) B.burstAt(B.wp(x, 1.0), '#38e8ff', 8); } });
      } else if (kind === 'rage_bas') {
        if (B.pillar) B.pillar(B.wp(u, .1), '#ffd166', 9.5, 1.3, 520);
        if (B.ringFx) B.ringFx(B.wp(u, .2), '#ffd166', 3.4, 520);
        if (B.burstAt) B.burstAt(pU, '#ffd166', 18);
      }
    } catch (e) { }
  }

  function op(u, t, o, info) {
    const [k, a, b, c, d] = o;
    switch (k) {
      case 'eff': if (!B.EFF[a]) return; cibles(u, t, d).forEach(x => { if (c >= 1 || B.rnd() < c) B.addEff(x, a, b) }); return;
      case 'frappe2': { const x = plusFaible(u, t); if (!x) return; const r = B.hit(u, x, a); if (b && r && r.ok && !x.dead && B.EFF[b] && (d == null || d >= 1 || B.rnd() < d)) B.addEff(x, b, c); return }
      case 'soin': cibles(u, t, b).forEach(x => B.heal(x, a)); return;
      case 'prot': cibles(u, t, b).forEach(x => B.shield(x, a)); return;
      case 'purge': cibles(u, t, b).forEach(x => B.cleanse(x, a)); return;
      case 'energie': cibles(u, t, b).forEach(x => B.en(x, a)); return;
      case 'jauge': cibles(u, t, b).forEach(x => B.tm(x, a)); return;
      case 'ralentit': cibles(u, t, b === 'tous' ? 'tous' : 't').forEach(x => B.tm(x, -a)); return;
      case 'acheve': if (t && !t.dead && t.team !== u.team && t.hp < t.max * a) B.hit(u, t, b); return;
      case 'ricochet': if (info && info.tue) { const x = plusFaible(u, t); if (x) B.hit(u, x, a) } return;
      case 'relance': if (info && info.morts > 0) B.tm(u, a); return;
      case 'brise': if (t && !t.dead && t.team !== u.team && t.sh > 0) { t.sh = 0; B.pop(t, 'PROTECTION BRISÉE', 'debuff') } return;
      case 'dissipe': if (t && !t.dead && t.team !== u.team) B.dispel(t); return;
      case 'volvie': if (!u.dead) { B.heal(u, a); fxSpec('volvie', u, (t && t.team !== u.team) ? t : plusFaible(u, null)); } return;
      case 'voljauge': {
        const tgt = (t && !t.dead && t.team !== u.team) ? t : plusFaible(u, null);
        if (tgt) { B.tm(tgt, -a); B.tm(u, a); B.pop(u, `+${a}% JAUGE`, 'buff'); fxSpec('voljauge', u, tgt); }
        return;
      }
      case 'volen': {
        const tgt = (t && !t.dead && t.team !== u.team) ? t : plusFaible(u, null);
        if (tgt) { const pris = Math.min(a, tgt.en || 0); tgt.en = Math.max(0, (tgt.en || 0) - a); B.en(u, Math.max(Math.round(a * .6), pris)); B.pop(tgt, `−${a} ÉN`, 'debuff'); fxSpec('volen', u, tgt); }
        return;
      }
      case 'volbuff': {
        const tgt = (t && !t.dead && t.team !== u.team) ? t : plusFaible(u, null);
        if (tgt && Array.isArray(tgt.eff)) {
          const idx = tgt.eff.findIndex(e => B.EFF[e.k] && B.EFF[e.k].buff);
          if (idx >= 0) {
            const ef = tgt.eff.splice(idx, 1)[0];
            B.addEff(u, ef.k, Math.max(2, ef.n || 1));
            B.pop(u, 'BONUS VOLÉ !', 'buff');
            fxSpec('volbuff', u, tgt);
          }
        }
        return;
      }
      case 'execute': {
        const tgt = (t && !t.dead && t.team !== u.team) ? t : plusFaible(u, null);
        if (tgt && !tgt.dead && tgt.max > 0) {
          const miss = clamp(1 - tgt.hp / tgt.max, 0, 1);
          const part = a * (0.35 + 0.65 * miss);
          if (part > 0.05) { B.hit(u, tgt, part); B.pop(tgt, 'EXÉCUTION !', 'debuff'); fxSpec('execute', u, tgt); }
        }
        return;
      }
      case 'perce': {
        const tgt = (t && !t.dead && t.team !== u.team) ? t : plusFaible(u, null);
        if (tgt && !tgt.dead) {
          const sh0 = tgt.sh || 0; tgt.sh = 0;
          try { B.hit(u, tgt, a); B.pop(tgt, 'PERFORANT', 'debuff'); fxSpec('perce', u, tgt); } finally { if (!tgt.dead && sh0 > 0) tgt.sh = sh0; }
        }
        return;
      }
      case 'propage': {
        const tgt = (t && !t.dead && t.team !== u.team) ? t : plusFaible(u, null);
        if (tgt && Array.isArray(tgt.eff)) {
          const deb = tgt.eff.find(e => B.EFF[e.k] && !B.EFF[e.k].buff);
          if (deb) {
            const autres = B.foes(u).filter(x => !x.dead && x !== tgt);
            autres.forEach(x => B.addEff(x, deb.k, Math.max(1, Math.min(2, deb.n || 1))));
            if (autres.length) { B.pop(u, 'CONTAGION !', 'debuff'); fxSpec('propage', u, tgt, autres); }
          }
        }
        return;
      }
      case 'assist': {
        const tgt = (t && !t.dead && t.team !== u.team) ? t : plusFaible(u, null);
        const aide = B.allies(u).filter(x => !x.dead && x !== u).sort((x, y) => (y.atk || 0) - (x.atk || 0))[0];
        if (tgt && aide) { B.hit(aide, tgt, a); B.pop(aide, 'ASSIST !', 'buff'); fxSpec('assist', u, tgt, aide); }
        return;
      }
      case 'eclat': {
        const foes = B.foes(u).filter(x => !x.dead);
        foes.forEach(x => B.hit(u, x, a));
        if (foes.length) fxSpec('eclat', u, t, foes);
        return;
      }
      case 'cdreduit': {
        const touched = [];
        cibles(u, t, b).forEach(x => {
          if (x.cd && x.cd > 0) { x.cd = Math.max(0, x.cd - a); B.pop(x, `−${a} RECHARGE`, 'buff'); touched.push(x); }
        });
        if (touched.length) fxSpec('cdreduit', u, t, touched);
        return;
      }
      case 'rage_bas': {
        if (!u.dead && u.max > 0 && u.hp <= u.max * a) {
          B.shield(u, b); B.en(u, 15); B.pop(u, 'DERNIER BASTION', 'buff'); fxSpec('rage_bas', u, t);
        }
        return;
      }
      case 'pouv': {
        if (!B.EFF[a]) return;
        const P = window.Pouvoirs && Pouvoirs.P;
        if (a === 'sursis') { cibles(u, t, 'allies').forEach(x => B.addEff(x, 'sursis', b)); return }
        cibles(u, t, c === 'tous' ? 'tous' : 't').forEach(x => { if (P && P[a]) P[a](x, b); else B.addEff(x, a, b) });
        return;
      }
    }
  }
  /* la capacité jouée : chiffres × mul pendant qu'elle agit, puis ses évolutions (seulement quand le dragon agit lui-même,
     pas quand il assiste un allié) */
  function lancer(self, u, t, a0, f0, mul, ev, niv, capKey) {
    const g = B.G(), act = !!g && g.active === u && !u.pvOff, ops = act && !(window.Maitrise && Maitrise.sans && Maitrise.sans.evo) ? ev : [];
    const d = Math.max(0, (niv || 1) - 1), v = varieDe(u.tpl.id);
    const effMul = mul + (v.dmg ? v.dmg * d : 0) + (v.heal ? v.heal * d : 0);
    if (act && niv >= 3 && !u.dead) fxNiveau(u, t, niv, capKey === 'ult');
    if (ops.length) ops.forEach(e => e.ops.forEach(o => { if (PRE[o[0]]) op(u, t, o, null) }));
    const vivants = act ? B.foes(u).filter(x => !x.dead) : [], tVif = !!(t && !t.dead && t.team !== u.team);
    const c0 = CTX; CTX = { u, mul: effMul }; const s = u.atk, p0 = s * effMul, k0 = u.atkK || 1; u.atk = p0; u.atkK = k0 * (effMul > 0 ? effMul : 1); let r;
    try { r = f0.call(a0, u, t) } finally { u.atk = u.atk === p0 || !(effMul > 0) ? s : u.atk / effMul; u.atkK = k0; CTX = c0 }
    if (act && d > 0 && !u.dead && !(g && g.over)) {
      if (v.tm) B.tm(u, v.tm * d);
      if (v.en) B.en(u, v.en * d);
      if (v.prot) B.shield(u, v.prot * d);
      if (v.healW) { const w = B.allies(u).filter(x => !x.dead).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (w) B.heal(w, v.healW * d) }
      if (v.stun && t && !t.dead && t.team !== u.team && B.rnd() < v.stun * d) B.addEff(t, 'stun', 1);
      if (v.ral && t && !t.dead && t.team !== u.team) B.tm(t, -v.ral * d);
    }
    if (ops.length && !u.dead && !(g && g.over)) {
      const info = { morts: vivants.filter(x => x.dead).length, tue: tVif && t.dead };
      ops.forEach(e => e.ops.forEach(o => { if (!PRE[o[0]] && !u.dead) try { op(u, t, o, info) } catch (er) { console.error('maitrise', o, er) } }));
      B.log(`✦ ${B.N(u)} : ${ops.map(e => e.n).join(', ')}.`);
    }
    return r;
  }
  /* appelé à la création de chaque dragon du combat (mkUnit) */
  function equiper(u, x, team) {
    const g = B.G(); if (!g || !u || !u.tpl || u.tpl.npc) return;
    const nv = niveauxUnite(x, team, g); if (nv.every(n => n <= 1)) return;
    const c = u.tpl, T = Object.create(c); u.tpl = T; u.mt = nv;
    KS.forEach((k, i) => {
      const n = nv[i], a0 = c[k]; if (n <= 1 || !a0 || typeof a0.f !== 'function') return;
      const SA = window.Maitrise && Maitrise.sans || {}, a = Object.create(a0), f0 = a0.f, mul = SA.num ? 1 : MUL[k][n - 1], ev = evos(c, k, n);
      a.d = `Niv. ${n} · ` + desc(c, k, n); a.mt = n;
      if (k === 'special' && !SA.num) { const cd = cdDe(a0.cd, n); if (cd !== a0.cd) a.cd = cd }
      a.f = function (uu, tt) { return lancer(this, uu, tt, a0, f0, mul, ev, n, k) };
      T[k] = a;
    });
    const maxCapD = Math.max(0, Math.max(nv[0], nv[1], nv[2]) - 1), vr = varieDe(c.id);
    if (maxCapD > 0) {
      if (vr.crit) T.crit = Math.min(.65, (c.crit ?? .1) + vr.crit * maxCapD);
      if (vr.evade) T.evade = Math.min(.28, (c.evade || 0) + Math.min(.10, vr.evade * maxCapD));
    }
    const SA = window.Maitrise && Maitrise.sans || {};
    if (nv[2] > 1 && ULT_EN[nv[2] - 1] && !SA.num) u.en = Math.min(100, (u.en || 0) + ULT_EN[nv[2] - 1]);
    const p = nv[3];
    if (p > 1 && c.passive && !SA.passif) {
      T.passive = Object.assign(Object.create(c.passive), { d: c.passive.d + ' ' + txtPassif(c, p) });
      const b = PASSIF.stat[p - 1]; u.max = Math.round(u.max * (1 + b)); u.hp = Math.min(u.max, Math.round(u.hp * (1 + b))); u.atk *= 1 + b;
      if (p >= 3) u.en = Math.min(100, (u.en || 0) + PASSIF.eveil);
      if (p >= 5) {
        const r = roleDe(c.id);
        const V = SUB_V;
        if (r === 'rempart') u.sh = (u.sh || 0) + Math.round(u.max * V.rempart);
        else if (r === 'soigneur') u.eff.push({ k: 'regen', n: V.soigneur, fresh: false });
        else if (r === 'frappeur') u.eff.push({ k: 'offUp', n: V.frappeur, fresh: false });
        else if (r === 'furtif') T.evade = Math.min(.28, (T.evade ?? c.evade ?? 0) + V.furtif);
        else if (r === 'chargeur') u.pvCh = (u.pvCh || 0) + V.chargeur;
        else u.tm = (u.tm || 0) + (r === 'entraveur' ? V.entraveur : V.aucun);
      }
      if (p >= 7) {
        const r = roleDe(c.id);
        if (r === 'rempart') { u.sh = (u.sh || 0) + Math.round(u.max * .12); u.eff.push({ k: 'defUp', n: 2, fresh: false }); }
        else if (r === 'soigneur') { u.eff.push({ k: 'regen', n: 2, fresh: false }); u.sh = (u.sh || 0) + Math.round(u.max * .12); u.en = Math.min(100, (u.en || 0) + 15); }
        else if (r === 'frappeur') { u.eff.push({ k: 'offUp', n: 2, fresh: false }); T.crit = Math.min(.75, (T.crit ?? c.crit ?? .1) + .08); }
        else if (r === 'furtif') { T.evade = Math.min(.28, (T.evade ?? c.evade ?? 0) + .05); u.tm = (u.tm || 0) + 18; }
        else if (r === 'entraveur') { u.tm = (u.tm || 0) + 20; u.en = Math.min(100, (u.en || 0) + 15); }
        else if (r === 'chargeur') { u.pvCh = (u.pvCh || 0) + 1; u.en = Math.min(100, (u.en || 0) + 20); }
        else { u.tm = (u.tm || 0) + 15; u.eff.push({ k: 'offUp', n: 1, fresh: false }); u.sh = (u.sh || 0) + Math.round(u.max * .08); }
      }
    }
  }

  /* ======================= amélioration (fiche du dragon) ======================= */
  function etat(id, i) {
    const sv = B.SV(), o = sv.owned[id], n = niveaux(id)[i];
    if (!o) return { n, max: n >= NIV_MAX, ok: false, pourquoi: 'Dragon pas encore débloqué.' };
    if (n >= NIV_MAX) return { n, max: true, ok: false };
    const C = COUT[n + 1], manque = [];
    if ((o.l | 0) < C.niv) manque.push(`dragon niveau ${C.niv} (il est niveau ${o.l | 0})`);
    if ((o.s | 0) < C.et) manque.push(`${C.et}★ (il en a ${o.s | 0})`);
    const res = [];
    for (const r in RES) if (C[r]) { const v = getRes(sv, RES[r][0]); res.push({ r, v: C[r], a: v, ok: v >= C[r] }) }
    const pauvre = res.filter(x => !x.ok);
    const missRel = pauvre.find(x => x.r === 'relCav' || x.r === 'relCote' || x.r === 'relVol');
    return { n, max: false, C, res, manque, missRel: missRel ? missRel.r : null, ok: !manque.length && !pauvre.length, pourquoi: manque.length ? 'Il faut : ' + manque.join(' et ') + '.' : pauvre.length ? 'Il te manque ' + pauvre.map(x => `${x.v - x.a} ${RES[x.r][1].replace(/<[^>]*>\s*/g, '')}`).join(', ') + '.' : '' };
  }
  function ameliorer(id, k) {
    const i = KS.indexOf(k) >= 0 ? KS.indexOf(k) : k === 'passive' ? 3 : -1; if (i < 0 || !B) return;
    const sv = B.SV(), c = B.byId(id), e = etat(id, i); if (!c || !e.ok) return;
    for (const r of e.res) addRes(sv, RES[r.r][0], -r.v);
    sv.cap = sv.cap && typeof sv.cap === 'object' ? sv.cap : {};
    const l = niveaux(id); l[i] = e.n + 1; sv.cap[id] = l;
    const evo = NIV_EVO.includes(e.n + 1);
    E.anim = { id, k, evo, t: Date.now() };
    B.save();
    try { B.sfx('lvl') } catch (er) { }
    try { B.lvlFx() } catch (er) { }
    B.render();
    if (evo) annonce(c, k, e.n + 1);
    setTimeout(() => { if (E.anim && Date.now() - E.anim.t > 1500) E.anim = null }, 1700);
  }
  function annonce(c, k, n) {
    const ev = k === 'passive' ? null : evos(c, k, n).find(x => x.niv === n);
    const r = roleDe(c.id);
    const nom = k === 'passive' ? (n >= 7 ? (APOTHEOSE[r] || APOTHEOSE.aucun).n : n >= 5 ? (SUBLIME[r] || SUBLIME.aucun).n : 'Éveil') : ev ? ev.n : 'Évolution';
    const txt = k === 'passive' ? (n >= 7 ? (APOTHEOSE[r] || APOTHEOSE.aucun).d : n >= 5 ? (SUBLIME[r] || SUBLIME.aucun).d : `commence le combat avec ${PASSIF.eveil} d’énergie`) : ev ? txtOps(ev.ops) : '';
    const titre = n >= 7 ? 'Apothéose !' : 'Évolution !';
    const col = n >= 7 ? '#c77dff' : ((B.ELS && B.ELS[c.el] && B.ELS[c.el].c) || '#ffd166');
    const d = document.createElement('div'); d.className = 'mai-ov'; d.style.setProperty('--c', col);
    d.innerHTML = `<div class="mai-ovb"><small>${esc(c.name)} · ${esc(k === 'passive' ? 'Capacité unique' : c[k].n)} · Niv. ${n}</small><b>${titre}</b><i>✦ ${esc(nom)}</i><p>${esc(txt.charAt(0).toUpperCase() + txt.slice(1))}</p></div>`;
    d.addEventListener('click', () => d.remove());
    document.body.appendChild(d);
    try { if (!(window.SonMoment && SonMoment.joue('maitrise', { c, n }))) B.sfx('cast.' + c.el) } catch (er) { }
    setTimeout(() => d.classList.add('out'), 2600); setTimeout(() => d.remove(), 3200);
  }

  /* ======================= affichage ======================= */
  const pips = n => `<span class="mai-pips">${Array.from({ length: NIV_MAX }, (_, idx) => idx + 1).map(i => `<i class="${i <= n ? 'on' : ''}${NIV_EVO.includes(i) ? ' ev' : ''}${i === 7 ? ' apo' : ''}"></i>`).join('')}</span>`;
  function ligneAvantApres(c, k, n) {
    if (k === 'passive') {
      const l = [`PV et ATQ : +${pc(PASSIF.stat[n - 1])} % → <b>+${pc(PASSIF.stat[n])} %</b>`];
      return l.join(' · ');
    }
    const l = [`Puissance : ${pc(mulReel(c.id, k, n))} % → <b>${pc(mulReel(c.id, k, n + 1))} %</b>`];
    if (k === 'special' && cdDe(c.special.cd, n + 1) !== cdDe(c.special.cd, n)) l.push(`Recharge : ${cdDe(c.special.cd, n)} → <b>${cdDe(c.special.cd, n + 1)} tours</b>`);
    if (k === 'ult' && ULT_EN[n] !== ULT_EN[n - 1]) l.push(`Énergie au départ : ${ULT_EN[n - 1]} → <b>${ULT_EN[n]}</b>`);
    return l.join(' · ');
  }
  function evoTxt(c, k, nv) {
    if (k === 'passive') {
      if (nv === 3) return ['Éveil', `commence le combat avec ${PASSIF.eveil} d’énergie.`];
      if (nv === 5) { const s = SUBLIME[roleDe(c.id)] || SUBLIME.aucun; return [s.n, s.d + '.'] }
      const ap = APOTHEOSE[roleDe(c.id)] || APOTHEOSE.aucun; return [ap.n + ' (Apothéose)', ap.d + '.'];
    }
    const ops = evoDe(c, k, NIV_EVO.indexOf(nv)); return ops.length ? [nomEvo(ops), txtOps(ops)] : null;
  }
  function bloc(c, k, i) {
    const e = etat(c.id, i), n = e.n, A = E.anim && E.anim.id === c.id && E.anim.k === k ? (E.anim.evo ? ' evo' : ' up') : '';
    const ico = k !== 'passive' && window.Att ? Att.ico(c.id, k, 0, 's') : '';
    const nom = k === 'passive' ? c.passive.n : c[k].n;
    const evl = NIV_EVO.map(nv => { const t = evoTxt(c, k, nv); if (!t) return ''; const has = n >= nv, next = n + 1 === nv, apo = nv === 7;
      return `<div class="mai-evo${has ? ' has' : next ? ' next' : ''}${apo ? ' apo' : ''}"><b>${has ? '✦' : '✧'} Niv. ${nv}${apo ? ' · Apothéose' : ''} — ${esc(t[0])}${has ? ' <small>acquise</small>' : next ? ' <small>au prochain niveau</small>' : ''}</b><span>${esc(t[1])}</span></div>` }).join('');
    let suite = '';
    if (e.max) suite = `<p class="mai-max">Maîtrise complète.</p>`;
    else {
      const C = e.C;
      suite = `<div class="mai-next"><span class="mai-aa">Niv. ${n + 1} : ${ligneAvantApres(c, k, n)}</span>
       <div class="mai-cost">${e.res.map(x => `<span class="${x.ok ? '' : 'no'}">${x.v} ${RES[x.r][1]}</span>`).join('')}<span class="${(B.SV().owned[c.id] || {}).l >= C.niv ? '' : 'no'}">niv. ${C.niv}</span>${C.et ? `<span class="${((B.SV().owned[c.id] || {}).s | 0) >= C.et ? '' : 'no'}">${C.et}★</span>` : ''}</div>
       <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center"><button class="btn mai-btn${NIV_EVO.includes(n + 1) ? ' evo' : ''}" data-x="mai:${c.id}:${k}"${e.ok ? '' : ' disabled'}>${NIV_EVO.includes(n + 1) ? 'Améliorer et faire évoluer' : 'Améliorer'} → niv. ${n + 1}</button>${e.missRel ? `<button class="btn ghost mai-btn" data-go="cav">Trouver des reliques</button>` : ''}</div>
       ${e.pourquoi ? `<small class="mai-why">${esc(e.pourquoi)}</small>` : ''}</div>`;
    }
    return `<div class="mai-c${A}" data-mai="${k}"><div class="mai-h">${ico}<b>${esc(nom)}</b><em>${KN[k]}${k === 'special' ? ` · recharge ${cdDe(c.special.cd, n)}` : ''}</em>${pips(n)}<i class="mai-n">${n}/${NIV_MAX}</i></div>
      <p class="mai-d">${k === 'passive' ? c.passive.d + (n > 1 ? '<br>' + txtPassif(c, n) : '') : desc(c, k, n, 1)}</p>${evl}${suite}</div>`;
  }
  /* liste des capacités de la fiche, avec la maîtrise (remplace abil(c) sur la fiche d'un dragon possédé) */
  function fiche(c) {
    if (!B || !c || c.npc) return '';
    const tot = niveaux(c.id).reduce((a, v) => a + v, 0);
    return `<div class="mai"><h3 class="mai-t">Maîtrise des capacités <small>${tot}/${NIV_MAX * 4} · évolutions aux niveaux 3, 5 et 7 (Apothéose)</small></h3>
      ${KS.map((k, i) => bloc(c, k, i)).join('')}${bloc(c, 'passive', 3)}</div>`;
  }
  const CSS = `.mai{display:grid;gap:8px;margin:8px 0}.mai-t{margin:4px 0 0;font-size:16px}.mai-t small{display:block;font-size:11.5px;font-weight:500;opacity:.75}
.mai-c{border:1px solid rgba(255,255,255,.15);border-radius:14px;padding:9px 11px;background:linear-gradient(160deg,rgba(32,22,64,.62),rgba(16,10,34,.72));box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 6px 18px rgba(0,0,0,.25);position:relative}
.mai-h{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.mai-h b{font-size:14px}.mai-h em{font-style:normal;font-size:11px;opacity:.72;flex:1}
.mai-n{font-style:normal;font-weight:800;font-size:12px;color:#ffd166}
.mai-pips{display:inline-flex;gap:3.5px;align-items:center}.mai-pips i{width:9px;height:9px;border-radius:50%;background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.25)}
.mai-pips i.ev{border-radius:2px;transform:rotate(45deg) scale(.92)}.mai-pips i.on{background:#ffd166;border-color:#ffd166}.mai-pips i.on.ev{background:#ff8a3c;border-color:#ffb37a;box-shadow:0 0 6px #ff8a3c}.mai-pips i.on.apo{background:#c77dff;border-color:#f0c6ff;box-shadow:0 0 8px #c77dff}
.mai-d{margin:5px 0;font-size:12.5px;line-height:1.38}
.mai-evo{display:grid;gap:2px;font-size:12px;line-height:1.32;padding:5px 9px;margin:4px 0;border-radius:0 8px 8px 0;border-left:3px solid rgba(255,255,255,.2);background:rgba(255,255,255,.03);opacity:.66}
.mai-evo b{font-size:12px}.mai-evo small{font-weight:600;opacity:.85}.mai-evo.has{opacity:1;border-color:#ff8a3c;background:rgba(255,138,60,.11)}
.mai-evo.apo{border-color:rgba(199,125,255,.55);background:rgba(199,125,255,.07)}.mai-evo.apo.has{opacity:1;border-color:#c77dff;background:linear-gradient(90deg,rgba(199,125,255,.2),rgba(255,209,102,.08))}.mai-evo.apo b{color:#e9c7ff}
.mai-evo.next{opacity:1;border-color:#ffd166;background:rgba(255,209,102,.13);animation:maiPulse 2.2s ease-in-out infinite}
.mai-next{display:grid;gap:4px;margin-top:4px}.mai-aa{font-size:12px}.mai-cost{display:flex;flex-wrap:wrap;gap:4px}
.mai-cost span{font-size:11px;font-weight:700;padding:1px 7px;border-radius:9px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18)}.mai-cost span.no{color:#ff8a8a;border-color:rgba(255,120,120,.5)}
.mai-btn{justify-self:start;min-height:36px;padding:5px 14px;font-size:13px}.mai-btn.evo:not([disabled]){background:linear-gradient(90deg,#ff8a3c,#ffd166);color:#2a1408;font-weight:800}
.mai-why{font-size:11px;opacity:.8}.mai-max{margin:4px 0 0;font-size:12px;color:#ffd166;font-weight:700}
.mai-c.up{animation:maiUp .9s ease-out}.mai-c.evo{animation:maiEvo 1.4s ease-out}
@keyframes maiUp{0%{box-shadow:0 0 0 0 rgba(255,209,102,.9);background:rgba(255,209,102,.25)}100%{box-shadow:0 0 0 14px rgba(255,209,102,0)}}
@keyframes maiEvo{0%{box-shadow:0 0 0 0 rgba(255,138,60,1);background:rgba(255,138,60,.45);transform:scale(1.03)}40%{transform:scale(1)}100%{box-shadow:0 0 0 22px rgba(255,138,60,0)}}
@keyframes maiPulse{50%{background:rgba(255,209,102,.22)}}
.mai-ov{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:radial-gradient(circle,rgba(0,0,0,.35),rgba(0,0,0,.75));animation:maiOv .35s ease-out;cursor:pointer}
.mai-ov.out{opacity:0;transition:opacity .6s}
.mai-ovb{display:grid;gap:4px;text-align:center;padding:18px 26px;border-radius:18px;max-width:min(460px,86vw);background:rgba(20,12,8,.88);border:2px solid var(--c);box-shadow:0 0 40px var(--c),inset 0 0 30px rgba(255,255,255,.06);animation:maiBox .7s cubic-bezier(.2,1.6,.4,1)}
.mai-ovb small{font-size:12px;opacity:.8}.mai-ovb b{font-size:30px;letter-spacing:1px;color:#ffd166;text-shadow:0 0 18px var(--c)}.mai-ovb i{font-style:normal;font-size:19px;font-weight:800;color:var(--c)}.mai-ovb p{margin:4px 0 0;font-size:14px;line-height:1.35}
@keyframes maiOv{from{opacity:0}}@keyframes maiBox{0%{transform:scale(.3) rotate(-6deg);opacity:0}100%{transform:none;opacity:1}}
html.short .mai-t{font-size:14px}html.short .mai-c{padding:5px 7px}html.short .mai-d,html.short .mai-evo,html.short .mai-aa{font-size:11px}
html.short .mai-btn{min-height:32px;font-size:12px;padding:3px 10px}html.short .mai-ovb{padding:10px 16px}html.short .mai-ovb b{font-size:22px}html.short .mai-ovb p{font-size:12.5px}
@media(prefers-reduced-motion:reduce){.mai-c.up,.mai-c.evo,.mai-evo.next,.mai-ov,.mai-ovb{animation:none}}`;

  /* ======================= empreinte (duel en ligne) ======================= */
  function hash(txt) { let h = 2166136261; for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619) } return (h >>> 0).toString(36) }
  function empreinte() {
    const R = B ? B.R() : [];
    return hash(JSON.stringify(['m2', NIV_MAX, NIV_EN_LIGNE, NIV_EVO, MUL, CD_NIV, CD_MIN, CD_NIV2, CD_MIN2, ULT_EN, PASSIF, SUBLIME, APOTHEOSE,
      R.filter(c => !c.npc).map(c => [c.id, roleDe(c.id), KS.map(k => [evoDe(c, k, 0), evoDe(c, k, 1), evoDe(c, k, 2)])])]));
  }

  /* ======================= installation =======================
     ev = __m=>eval(__m), écrit dans le bloc du jeu : il lit et remplace des fonctions du jeu (comme Caverne.init).
     Appelé AVANT Pouvoirs.init / Camps.init, pour qu'ils reçoivent déjà heal et shield enveloppés. */
  function init(ev) {
    if (EV) return; EV = ev;
    const f = n => ev(`(...a)=>${n}(...a)`);
    B = {
      G: ev('()=>G'), SV: ev('()=>SV'), S: ev('()=>S'), R: ev('()=>R'), V: ev('()=>V'), T3: ev('()=>T3'), rnd: ev('()=>RND()'), EFF: ev('EFF'), ELS: ev('ELS'),
      byId: f('byId'), hit: f('hit'), heal: f('heal'), shield: f('shield'), addEff: f('addEff'), cleanse: f('cleanse'), dispel: f('dispel'),
      tm: f('tm'), en: f('en'), allies: f('allies'), foes: f('foes'), pop: f('pop'), log: f('log'), N: f('N'),
      wp: f('wp'), grp: f('grp'), rm: f('rm'), tw: f('tw'), hopU: f('hopU'),
      burstAt: f('burstAt'), ringFx: f('ringFx'), pillar: f('pillar'), flash: f('flash'), shake: f('shake'),
      save: f('save'), render: f('render'), sfx: f('sfx'), lvlFx: f('lvlFx')
    };
    /* soins et protections donnés par une capacité améliorée */
    const heal0 = ev('heal'), shield0 = ev('shield');
    ev('f=>{heal=f}')(function (t, p) { if (!t) return; const c = CTX; if (c && c.mul !== 1 && t && c.u.team === t.team) p *= c.mul; return heal0(t, p) });
    ev('f=>{shield=f}')(function (t, p) { const c = CTX; if (c && c.mul !== 1 && t && c.u.team === t.team) p *= c.mul; return shield0(t, p) });
    /* création des dragons du combat */
    const mk0 = ev('mkUnit');
    ev('f=>{mkUnit=f}')(function (x, team, slot) { const u = mk0(x, team, slot); try { equiper(u, x, team) } catch (er) { console.error('maitrise', er) } return u });
    /* fiche du dragon : les capacités avec leur maîtrise */
    const abil0 = ev('abil');
    ev('f=>{abil=f}')(function (c) {
      try { const S = B.S(), sv = B.SV(); if (S && S.screen === 'dragon' && c && S.view === c.id && sv.owned[c.id] && !c.npc) return (window.Jauge ? Jauge.ab : (c, h) => h)(c, fiche(c)) } catch (er) { console.error('maitrise', er) }
      return abil0(c);
    });
    /* bouton « Améliorer » (data-x="mai:id:capacité") */
    const X0 = ev('X');
    ev('f=>{X=f}')(function (v) { if (typeof v === 'string' && v.slice(0, 4) === 'mai:') { const p = v.split(':'); return ameliorer(p[1], p[2]) } return X0(v) });
    if (!document.getElementById('maicss')) { const st = document.createElement('style'); st.id = 'maicss'; st.textContent = CSS; document.head.appendChild(st) }
    /* empreinte des règles du duel en ligne : celle du jeu + la nôtre (après tous les autres init) */
    setTimeout(() => { try { const p = ev('pvpR'); if (p && !p.mai) { const b = p(); p.v = hash(b + '|' + empreinte()); p.mai = 1 } } catch (er) { console.error('maitrise', er) } }, 0);
  }

  /* table lisible (pour graphisme/maitrise.json) */
  function table() {
    const R = B ? B.R().filter(c => !c.npc) : [];
    return {
      reglages: { NIV_MAX, NIV_EN_LIGNE, NIV_EVO, MUL, recharge: `−1 dès le niveau ${CD_NIV} si elle est de ${CD_MIN} tours ou plus`, ULT_EN, PASSIF, SUBLIME, COUT },
      dragons: R.map(c => ({
        id: c.id, nom: c.name, element: c.el, role: roleDe(c.id), auto: !EVO[c.id],
        capacites: KS.map(k => ({ k, nom: c[k].n, evolutions: NIV_EVO.map((nv, i) => { const ops = evoDe(c, k, i); return { niveau: nv, nom: nomEvo(ops), texte: txtOps(ops), ops } }) }))
          .concat([{ k: 'passive', nom: c.passive.n, evolutions: [{ niveau: 3, nom: 'Éveil', texte: `Commence le combat avec ${PASSIF.eveil} d’énergie.` }, { niveau: 5, nom: (SUBLIME[roleDe(c.id)] || SUBLIME.aucun).n, texte: txtOps([['_s', (SUBLIME[roleDe(c.id)] || SUBLIME.aucun).d]]) }, { niveau: 7, nom: (APOTHEOSE[roleDe(c.id)] || APOTHEOSE.aucun).n, texte: txtOps([['_s', (APOTHEOSE[roleDe(c.id)] || APOTHEOSE.aucun).d]]) }] }])
      }))
    };
  }

  window.Maitrise = {
    init, niveaux, fiche, desc, evos, empreinte, table, ameliorer, auto, txtOps,
    NIV_MAX, NIV_EN_LIGNE, NIV_EVO, MUL, COUT, PASSIF, SUBLIME, APOTHEOSE, EVO, EVO7,
    essai: null, sans: null,   /* essais seulement : sans = { evo, num, passif } coupe une partie de la maîtrise */
   /* essais seulement : { 0: [b,s,u,p], 1: [...] } impose les niveaux par équipe */
    get __ev() { return EV }
  };
})();
