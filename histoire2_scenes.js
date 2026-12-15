/* Arène des Dragons — Histoire à deux « La Voleuse de Voix » : cinématiques (window.H2Scenes).
   Chaque scène est une FONCTION qui reçoit ctx = {A, B, lieur, lieur2, moi, solo} et rend un objet scène pour le lecteur
   existant (Histoire.jouer). A / B = premier dragon de chaque joueur (seul : 1er et 2e dragon de l'équipe) ;
   lieur / lieur2 = pseudo de l'hôte (Lieur du Haut) / de l'invité (Lieur du Bas) ; seul : lieur2 = « Élio » (correction 2 : « Astraé » était aussi le nom d'un dragon légendaire du jeu).
   Plan « pancarte:1 » : carton de Clairon (classe h2-pancarte posée par histoire2.js). Lot 1 : chapitre 1. */
(() => {
  'use strict';
  const SOURDINE = 'mob_faucheur_voile', BAILLON = 'mob_chevalier_neant';

  function h2_c1_debut(c) {
    const A = c.A || 'brasero', B = c.B || 'givrelame', L1 = c.lieur || 'Lieur', L2 = c.lieur2 || 'Élio';
    return {
      id: 'h2_c1_debut', titre: 'Chapitre 1 : La cloche qui ne sonne plus', musique: 'menu', decor: 'nuit',
      plans: [
        { t: 'carte', titre: 'Chroniques à deux voix', sous: 'Chapitre 1 : La cloche qui ne sonne plus', ms: 3000, son: 'swipe' },
        { t: '3d', decor: 'nuit', fx: 'sceau', cam: 'monte', acteurs: [{ id: 'clairon', x: 0, z: -1, jeu: 'entre' }], face: 'cam',
          texte: 'Mille ans que le Sceau dort sous l’Arène. Chaque soir, sa cloche ouvre les combats.' },
        { t: '3d', decor: 'nuit', cam: 'face', acteurs: [{ id: 'clairon', x: 0, z: 0, jeu: 'rugit' }], face: 'cam',
          qui: 'Clairon', texte: 'Mesdames, messieurs, dragons de tout poil… voici les Lieurs !', son: 'lvl' },
        { t: '3d', decor: 'nuit', cam: 'travelling', acteurs: [{ id: A, x: -4, z: .5, jeu: 'entre' }, { id: B, x: 4, z: .5, jeu: 'entre' }, { id: 'clairon', x: 0, z: -3 }], face: 'cam',
          qui: 'Clairon', texte: `${L1} ! Et… ${L2} ! Deux Lieurs ! Le même soir ! Ça ne s’est JAMAIS vu !` },
        { t: '3d', decor: 'nuit', cam: 'approche', acteurs: [{ id: A, x: 0, z: 0, jeu: 'rugit' }], face: 'cam',
          qui: L1, texte: 'On n’a même pas répété notre entrée. Tant pis : on improvise !' },
        { t: '3d', decor: 'nuit', cam: 'face', acteurs: [{ id: 'clairon', x: 0, z: 0, jeu: 'gris' }], face: 'cam',
          qui: 'Clairon', texte: 'Et maintenant, place au premier comb…', son: 'debuff' },
        { t: 'carte', titre: '…', sous: '', ms: 1800 },
        { t: '3d', decor: 'nuit', cam: 'contre', acteurs: [{ id: SOURDINE, x: 0, z: -4, taille: 1.8, jeu: 'entre gris' }], face: 'cam',
          qui: 'Sourdine', texte: 'Chut.' },
        { t: '3d', decor: 'nuit', cam: 'approche', acteurs: [{ id: SOURDINE, x: 0, z: -2, taille: 1.8, jeu: 'gris' }], face: 'cam',
          qui: 'Sourdine', texte: 'Quelle jolie voix. Elle est à moi, maintenant.' },
        { t: '3d', decor: 'nuit', cam: 'face', acteurs: [{ id: B, x: 0, z: 0 }], face: 'cam',
          qui: L2, texte: 'Elle n’a pas cassé la voix de Clairon. Elle l’a rangée. Regarde : elle brille dans sa main.' },
        { t: '3d', decor: 'nuit', cam: 'orbite', acteurs: [{ id: SOURDINE, x: 0, z: -3, taille: 1.8, jeu: 'gris' }, { id: A, x: -3.5, z: 1.5 }, { id: B, x: 3.5, z: 1.5 }], face: 'centre',
          qui: 'Sourdine', texte: 'Deux Lieurs. Comme c’est pratique. J’avais justement besoin de deux.' },
        { t: '3d', decor: 'nuit', cam: 'face', acteurs: [{ id: A, x: -1.6, z: 0, jeu: 'rugit' }, { id: B, x: 1.6, z: 0 }], face: 'cam',
          qui: L1, texte: 'Besoin de nous ? Elle va être servie.' },
        { t: 'carte', titre: 'Le Sceau s’est tu.', sous: 'Les dragons de l’Ordre attaquent.', ms: 2600, son: 'crit' }
      ]
    };
  }

  function h2_c1_fin(c) {
    const A = c.A || 'brasero', B = c.B || 'givrelame', L1 = c.lieur || 'Lieur', L2 = c.lieur2 || 'Élio';
    return {
      id: 'h2_c1_fin', titre: 'Fin du chapitre 1', musique: 'menu', decor: 'nuit',
      plans: [
        { t: '3d', decor: 'nuit', cam: 'orbite', acteurs: [{ id: BAILLON, x: 0, z: -2, taille: 1.4, jeu: 'tombe' }], face: 'aucun',
          qui: 'Sire Bâillon', texte: '…' },
        { t: 'carte', pancarte: 1, titre: 'IL DIT QU’IL S’EXCUSE. JE CROIS.', sous: '— Clairon', ms: 3200 },
        { t: '3d', decor: 'nuit', cam: 'face', acteurs: [{ id: B, x: 0, z: 0 }], face: 'cam',
          qui: L2, texte: 'Il ne dit rien parce que Sourdine lui a pris sa voix, à lui aussi.' },
        { t: '3d', decor: 'nuit', fx: 'sceau', cam: 'recul', acteurs: [{ id: A, x: -2.5, z: 0, jeu: 'rugit' }, { id: B, x: 2.5, z: 0, jeu: 'rugit' }], face: 'cam',
          texte: 'À deux, ils ont fait plus de bruit que l’Arène entière. Le Sceau a sonné.', son: 'win' },
        { t: '3d', decor: 'nuit', cam: 'approche', acteurs: [{ id: A, x: 0, z: 0, jeu: 'rugit2' }], face: 'cam',
          qui: L1, texte: 'Il a sonné ! Bon… un peu faux. Mais il a sonné.' },
        { t: 'carte', pancarte: 1, titre: 'ELLE A EMPORTÉ MA VOIX AU PORT. ON Y VA ? JE SUIS CALME.', sous: '— Clairon', ms: 3600 }
      ]
    };
  }

  window.H2Scenes = { h2_c1_debut, h2_c1_fin };
})();
