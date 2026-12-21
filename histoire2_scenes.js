/* Arène des Dragons — Histoire à deux « La Voleuse de Voix » : cinématiques (window.H2Scenes).
   Chaque scène est une FONCTION qui reçoit ctx = {A, B, lieur, lieur2, moi, solo} et rend un objet scène pour le lecteur
   existant (Histoire.jouer). A / B = premier dragon de chaque joueur (seul : 1er dragon de chaque moitié) ;
   lieur / lieur2 = pseudo de l'hôte (Lieur du Haut) / de l'invité (Lieur du Bas) ; seul : lieur2 = « Élio ».
   Plan « pancarte:1 » : carton de Clairon (classe h2-pancarte posée par histoire2.js).
   Chapitre 1 au nouveau gabarit (essais/histoire2/lot_eq/GABARIT.md) : ouverture, 4 courtes scènes entre les combats
   (h2_c1_s1 à h2_c1_s4), fin. Les courtes scènes font 3 ou 4 plans et se passent d'un clic (« Passer »).
   Ton : Clairon sans voix et ses pancartes en majuscules ; le Lieur du Haut fonce et plaisante ; le Lieur du Bas
   observe et a raison en premier. Jamais deux fois la même blague. */
(() => {
  'use strict';
  const SOURDINE = 'mob_faucheur_voile', BAILLON = 'mob_chevalier_neant', PIANISSIMO = 'necro', ETOUFFEUR = 'ogre', CHUCHOTEUR = 'chamane';
  const base = c => ({ A: c.A || 'brasero', B: c.B || 'givrelame', L1: c.lieur || 'Lieur', L2: c.lieur2 || 'Élio' });

  /* ouverture : le Sceau, Clairon présente les Lieurs, sa voix est volée, Sourdine, l'Ordre du Silence attaque */
  function h2_c1_debut(c) {
    const { A, B, L1, L2 } = base(c);
    return {
      id: 'h2_c1_debut', titre: 'Chapitre 1 : La cloche qui ne sonne plus', musique: 'menu', decor: 'nuit',
      plans: [
        { t: 'carte', titre: 'Chroniques à deux voix', sous: 'Chapitre 1 : La cloche qui ne sonne plus', ms: 3000, son: 'swipe' },
        { t: '3d', decor: 'nuit', fx: 'sceau', cam: 'monte', acteurs: [{ id: 'clairon', x: 0, z: -1, jeu: 'entre' }], face: 'cam',
          texte: 'Mille ans que le Sceau des Fondateurs veille sous l’Arène. Chaque soir, sa cloche le tient éveillé et ouvre les combats.' },
        { t: '3d', decor: 'nuit', cam: 'face', acteurs: [{ id: 'clairon', x: 0, z: 0, jeu: 'rugit' }], face: 'cam',
          qui: 'Clairon', texte: 'Mesdames, messieurs, dragons de tout poil… voici les Lieurs !', son: 'lvl' },
        { t: '3d', decor: 'nuit', cam: 'travelling', acteurs: [{ id: A, x: -4, z: .5, jeu: 'entre' }, { id: B, x: 4, z: .5, jeu: 'entre' }, { id: 'clairon', x: 0, z: -3 }], face: 'cam',
          qui: 'Clairon', texte: c.solo ? `${L1} ! Et… ${L2}, venu sans prévenir ! Deux Lieurs ! Le même soir ! Ça ne s’est JAMAIS vu !` : `${L1} ! Et… ${L2} ! Deux Lieurs ! Le même soir ! Ça ne s’est JAMAIS vu !` },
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
          qui: L2, texte: 'Elle n’a pas cassé la voix de Clairon. Elle l’a rangée. Regarde : elle brille dans un bocal.' },
        { t: '3d', decor: 'nuit', cam: 'orbite', acteurs: [{ id: SOURDINE, x: 0, z: -3, taille: 1.8, jeu: 'gris' }, { id: A, x: -3.5, z: 1.5 }, { id: B, x: 3.5, z: 1.5 }], face: 'centre',
          qui: 'Sourdine', texte: 'Deux Lieurs. Comme c’est pratique. J’avais justement besoin de deux.' },
        { t: '3d', decor: 'nuit', cam: 'recul', acteurs: [{ id: SOURDINE, x: 0, z: -3, taille: 1.8, jeu: 'gris' }, { id: ETOUFFEUR, x: -3, z: -1, jeu: 'entre gris' }, { id: CHUCHOTEUR, x: 3, z: -1, jeu: 'entre gris' }], face: 'cam',
          qui: 'Sourdine', texte: 'Mon Ordre va s’occuper de vous. Des gens très calmes. Très, très calmes.' },
        { t: '3d', decor: 'nuit', cam: 'face', acteurs: [{ id: A, x: -1.6, z: 0, jeu: 'rugit' }, { id: B, x: 1.6, z: 0 }], face: 'cam',
          qui: L1, texte: 'Calmes ? Parfait. Nous, on est bruyants.' },
        { t: 'carte', titre: 'L’Arène s’est tue.', sous: 'L’Ordre du Silence envahit l’Arène.', ms: 2600, son: 'crit' }
      ]
    };
  }

  /* après le combat 1 : qui sont-ils ? */
  function h2_c1_s1(c) {
    const { A, B, L1, L2 } = base(c);
    return {
      id: 'h2_c1_s1', titre: 'L’Ordre du Silence', musique: 'menu', decor: 'nuit',
      plans: [
        { t: 'carte', pancarte: 1, titre: 'C’ÉTAIT QUI, CEUX-LÀ ?', sous: '— Clairon', ms: 2600 },
        { t: '3d', decor: 'nuit', cam: 'face', acteurs: [{ id: B, x: 0, z: 0 }], face: 'cam',
          qui: L2, texte: 'Des moines en feutre. Ils marchent sans bruit et chuchotent tous la même chose : « l’Ordre du Silence ».' },
        { t: '3d', decor: 'nuit', cam: 'approche', acteurs: [{ id: A, x: 0, z: 0, jeu: 'rugit' }], face: 'cam',
          qui: L1, texte: 'Un ordre qui déteste le bruit, dans une arène. Ils ont mal choisi leur soirée.' },
        { t: '3d', decor: 'nuit', cam: 'travelling', acteurs: [{ id: A, x: -2.5, z: 0, jeu: 'entre' }, { id: B, x: 2.5, z: 0, jeu: 'entre' }], face: 'cam',
          texte: 'Plus haut, dans les gradins, la foule ne crie plus. Elle bâille.' }
      ]
    };
  }

  /* scène du milieu (avant le mini-boss) : pourquoi la cloche ne sonne plus, Frère Pianissimo */
  function h2_c1_s2(c) {
    const { A, B, L1, L2 } = base(c);
    return {
      id: 'h2_c1_s2', titre: 'La grande cloche', musique: 'menu', decor: 'nuit',
      plans: [
        { t: '3d', decor: 'nuit', fx: 'sceau', cam: 'monte', acteurs: [{ id: 'clairon', x: 0, z: -1 }], face: 'cam',
          texte: 'Tout en haut du clocher pend la cloche du Sceau. Quelqu’un a bourré son battant de feutre.' },
        { t: 'carte', pancarte: 1, titre: 'SANS LA CLOCHE, LE SCEAU S’ENDORT. ET UN SCEAU QUI DORT, ÇA S’OUVRE.', sous: '— Clairon', ms: 3200 },
        { t: '3d', decor: 'nuit', cam: 'face', acteurs: [{ id: B, x: 0, z: 0 }], face: 'cam',
          qui: L2, texte: 'Et l’escalier du clocher est gardé. Par… un chef de chœur ?' },
        { t: '3d', decor: 'nuit', cam: 'contre', acteurs: [{ id: PIANISSIMO, x: 0, z: -2, taille: 1.3, jeu: 'entre gris' }], face: 'cam',
          qui: 'Frère Pianissimo', texte: 'Pianissimo, mes enfants. Pi-a-nis-si-mo. Qui chante trop fort perd sa voix.' }
      ]
    };
  }

  /* après le mini-boss : la liste de Sourdine */
  function h2_c1_s3(c) {
    const { A, B, L1, L2 } = base(c);
    return {
      id: 'h2_c1_s3', titre: 'La liste', musique: 'menu', decor: 'nuit',
      plans: [
        { t: '3d', decor: 'nuit', cam: 'orbite', acteurs: [{ id: PIANISSIMO, x: 0, z: -2, taille: 1.3, jeu: 'tombe' }], face: 'aucun',
          qui: 'Frère Pianissimo', texte: 'Vous… chantez… beaucoup… trop… fort…' },
        { t: '3d', decor: 'nuit', cam: 'approche', acteurs: [{ id: A, x: 0, z: 0, jeu: 'rugit2' }], face: 'cam',
          qui: L1, texte: 'Merci ! On s’entraîne tous les soirs.' },
        { t: '3d', decor: 'nuit', cam: 'face', acteurs: [{ id: B, x: 0, z: 0 }], face: 'cam',
          qui: L2, texte: 'Il avait une liste dans sa manche. « Voix à ramasser : Clairon. La cloche. Les deux Lieurs. »' },
        { t: 'carte', pancarte: 1, titre: 'ELLE VEUT VOS VOIX. MOI, JE DIS ÇA, JE DIS RIEN. (FORCÉMENT.)', sous: '— Clairon', ms: 3000 }
      ]
    };
  }

  /* avant le boss : Sourdine en personne vole la voix de la cloche et s'enfuit ; Sire Bâillon garde le clocher */
  function h2_c1_s4(c) {
    const { A, B, L1, L2 } = base(c);
    return {
      id: 'h2_c1_s4', titre: 'Sourdine', musique: 'boss', decor: 'nuit',
      plans: [
        { t: '3d', decor: 'nuit', cam: 'contre', acteurs: [{ id: SOURDINE, x: 0, z: -3, taille: 1.8, jeu: 'vole gris' }], face: 'cam',
          qui: 'Sourdine', texte: 'Vous montez vite. Le silence, lui, ne monte pas. Il descend partout.' },
        { t: 'carte', titre: 'Sourdine glisse un bocal sous sa cape.', sous: 'Dedans, la voix de la cloche.', ms: 2600, son: 'debuff' },
        { t: '3d', decor: 'nuit', cam: 'face', acteurs: [{ id: B, x: 0, z: 0 }], face: 'cam',
          qui: L2, texte: 'Elle s’enfuit… et elle nous laisse quelqu’un.' },
        { t: '3d', decor: 'nuit', cam: 'approche', acteurs: [{ id: BAILLON, x: 0, z: -2, taille: 1.4, jeu: 'entre rugit' }], face: 'cam',
          qui: 'Sire Bâillon', texte: '…' },
        { t: 'carte', pancarte: 1, titre: 'IL DIT « EN GARDE ». ET IL N’A PAS L’AIR DE RIGOLER.', sous: '— Clairon', ms: 3000 }
      ]
    };
  }

  /* fin : Sire Bâillon à terre, la cloche sonne (faux), cap sur le port */
  function h2_c1_fin(c) {
    const { A, B, L1, L2 } = base(c);
    return {
      id: 'h2_c1_fin', titre: 'Fin du chapitre 1', musique: 'menu', decor: 'nuit',
      plans: [
        { t: '3d', decor: 'nuit', cam: 'orbite', acteurs: [{ id: BAILLON, x: 0, z: -2, taille: 1.4, jeu: 'tombe' }], face: 'aucun',
          qui: 'Sire Bâillon', texte: '…' },
        { t: 'carte', pancarte: 1, titre: 'IL DIT QU’IL S’EXCUSE. JE CROIS.', sous: '— Clairon', ms: 3200 },
        { t: '3d', decor: 'nuit', cam: 'face', acteurs: [{ id: B, x: 0, z: 0 }], face: 'cam',
          qui: L2, texte: 'Il ne dit rien parce que Sourdine lui a pris sa voix, à lui aussi.' },
        { t: '3d', decor: 'nuit', fx: 'sceau', cam: 'recul', acteurs: [{ id: A, x: -2.5, z: 0, jeu: 'rugit' }, { id: B, x: 2.5, z: 0, jeu: 'rugit' }], face: 'cam',
          texte: 'Sans sa voix, la cloche n’avait plus que la leur. À deux, ils ont fait plus de bruit que l’Arène entière, et le battant, débarrassé de son feutre, a sonné.', son: 'win' },
        { t: '3d', decor: 'nuit', cam: 'approche', acteurs: [{ id: A, x: 0, z: 0, jeu: 'rugit2' }], face: 'cam',
          qui: L1, texte: 'Elle a sonné ! Bon… un peu faux. Mais elle a sonné.' },
        { t: 'carte', pancarte: 1, titre: 'ELLE A EMPORTÉ MA VOIX AU PORT. ON Y VA ? JE SUIS CALME.', sous: '— Clairon', ms: 3600 }
      ]
    };
  }

  window.H2Scenes = { h2_c1_debut, h2_c1_s1, h2_c1_s2, h2_c1_s3, h2_c1_s4, h2_c1_fin };
})();
