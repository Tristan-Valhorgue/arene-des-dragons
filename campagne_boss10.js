/* Arène des Dragons — Campagne, Acte IV : 10 nouveaux niveaux très durs (étapes 91 à 100)
   avec cinq ennemis au maximum par vague dans le cercle et des vagues remplies de BOSS multi-attaques !
   Module autonome (window.CampagneBoss10), branché dans index.html. */
(() => {
  'use strict';

  const NB = 10;
  let S0 = 90;

  // 2 nouveaux mondes (w = 15 pour étapes 91-96, w = 16 pour étapes 97-100)
  const EXTRA_WORLDS = [
    ['volcan', 'Forteresses de l’Abîme', 'boss_colosse_obsidienne'],
    ['nuit', 'Panthéon des 10 Boss', 'boss_sourdine']
  ];
  const EXTRA_WEL = ['feu', 'ombre'];
  const EXTRA_WSET = [[0, 6], [4, 7]];

  const EXTRA_STORY = [
    {
      t: 'Acte IV — Les Forteresses de l’Abîme',
      i: 'Acculés par la Coalition des cinq Clans et des peuples unis, les Seigneurs de l’Abîme ont regroupé leurs dernières légions. Ici, ils attaquent en masse — par vagues de cinq combattants au maximum.',
      q: '« Cinq dragons contre les armées d’Abysmalis ? Venez voir ce que vaut votre alliance ! »',
      o: 'Les six forteresses sont tombées. Au sommet du Panthéon noir, tous les Seigneurs survivants se réunissent pour l’ultime jugement.',
      s: [
        ['Assaut des Abysses', 'Abyssor et ses légions sous-marines envahissent le rivage en force.', ['L’avant-garde noyée', 'Abyssor & la Marée (7 ennemis)']],
        ['Marais des Trois Gueules', 'Malhydra et Sylvarak unissent leurs forces dans un déluge toxique.', ['Les ronces vivantes', 'Malhydra & Sylvarak (7 ennemis)']],
        ['Blizzard du Roi Wendigo', 'Le Roi Wendigo mène une horde glaciale de 8 créatures.', ['Les spectres du nord', 'Le Roi Wendigo & sa horde (8 ennemis)']],
        ['L’Enclume de Kragor', 'Kragor et Tecton déchaînent la forge infernale avec 8 colosses.', ['Les automates d’airain', 'Kragor & Tecton (8 ennemis)']],
        ['Jugement des Cieux Brisés', 'Khépri-Râ et Séraphon descendent des cieux avec une garde radieuse de 8 guerriers.', ['La garde solaire', 'Khépri-Râ & Séraphon (8 ennemis)']],
        ['La Crypte du Silence', 'Trois champions d’Ombre et leur cour, neuf ennemis en renforts successifs, t’attendent dans les ténèbres.', ['L’escorte de la Brume', 'Sire Bâillon, Arachnia & Valkor (9 ennemis)']]
      ]
    },
    {
      t: 'Acte IV — Le Panthéon des Seigneurs',
      i: 'L’ultime bataille de la Coalition : les derniers Seigneurs de l’Abîme s’unissent en escouades successives pour briser définitivement l’Union des Clans et des peuples.',
      q: '« Dix champions, un seul cercle. Personne n’a jamais survécu à la colère de l’Abîme. »',
      o: 'Les bannières des cinq Clans se dressent sur le Panthéon. Cette fois, aucune ne flotte au-dessus des autres. La guerre des Clans est close. Au fond du Donjon, le sort d’Abysmalis se joue encore.',
      s: [
        ['Conseil I : Feu & Glace', 'Quatre champions élémentaires et leur garde — 8 ennemis en deux groupes.', ['Les gardiens élémentaires', '4 champions : Tecton, Kragor, Wendigo & Abyssor (8 ennemis)']],
        ['Conseil II : Nature & Lumière', 'Quatre champions de l’Abîme et 5 gardes — 9 ennemis déchaînés.', ['Les gardiens de l’Abîme', '4 champions : Sylvarak, Malhydra, Khépri-Râ & Séraphon (9 ennemis)']],
        ['L’Armée de l’Abîme (10 ennemis)', 'Deux groupes de cinq adversaires, menés par Sourdine et 3 champions !', ['La marée noire (8 ennemis)', 'L’Armée de l’Abîme au complet (10 ennemis)']],
        ['LE PANTHÉON DES 10 BOSS', 'L’affrontement légendaire ultime : survis au prélude puis aux deux escouades de cinq boss du Panthéon !', ['Le Prélude des 6 champions', 'LES 10 BOSS DU PANTHÉON (10 boss !)']]
      ]
    }
  ];

  // Définition précise des 10 stages (index 0..9 -> étapes S0+1 .. S0+10)
  // Chaque unité : [id, isBoss, hpMul, atkMul]
  const STAGES = [
    // 91 : Assaut des Abysses (6 -> 7 ennemis)
    {
      env: 'plage', lvl: 91, amb: false,
      waves: [
        [['hist_crabe_cuirasse', 0, 1.8, 1.7], ['hist_noye_lanterne', 0, 1.7, 1.7], ['corsaire_corail', 0, 1.8, 1.75], ['meduse_abyssale', 0, 1.7, 1.8], ['hist_crabe_cuirasse', 0, 1.8, 1.7], ['harpon', 0, 1.7, 1.75]],
        [['boss_leviathan_abysse', 1, 2.3, 1.85], ['boss_hydre_marais', 1, 2.1, 1.8], ['hist_crabe_cuirasse', 0, 1.8, 1.7], ['hist_noye_lanterne', 0, 1.7, 1.7], ['meduse_abyssale', 0, 1.7, 1.8], ['corsaire_corail', 0, 1.7, 1.75], ['sarn', 0, 1.9, 1.8]]
      ]
    },
    // 92 : Marais des Trois Gueules (7 -> 7 ennemis)
    {
      env: 'foret', lvl: 92, amb: false,
      waves: [
        [['hist_mante_ronces', 0, 1.8, 1.8], ['hist_myconide_spores', 0, 1.8, 1.75], ['moussu', 0, 2.0, 1.7], ['esprit_cerisier', 0, 1.8, 1.7], ['hist_mante_ronces', 0, 1.8, 1.8], ['tigre', 0, 1.8, 1.85], ['ogre', 0, 2.0, 1.8]],
        [['boss_hydre_marais', 1, 2.4, 1.9], ['boss_treant_ancien', 1, 2.5, 1.8], ['hist_myconide_spores', 0, 1.8, 1.8], ['hist_mante_ronces', 0, 1.8, 1.85], ['esprit_cerisier', 0, 1.8, 1.75], ['moussu', 0, 1.9, 1.75], ['crocodile', 0, 1.9, 1.8]]
      ]
    },
    // 93 : Blizzard du Roi Wendigo (7 -> 8 ennemis)
    {
      env: 'glacier', lvl: 93, amb: false,
      waves: [
        [['hist_spectre_givre', 0, 1.85, 1.85], ['hist_harfang_astral', 0, 1.8, 1.9], ['valkyrie_glace', 0, 1.95, 1.85], ['givreux', 0, 1.9, 1.8], ['yeti', 0, 2.0, 1.85], ['ours', 0, 2.1, 1.8], ['hist_spectre_givre', 0, 1.85, 1.85]],
        [['boss_wendigo_glace', 1, 2.6, 1.95], ['boss_leviathan_abysse', 1, 2.2, 1.85], ['valkyrie_glace', 0, 1.95, 1.9], ['hist_harfang_astral', 0, 1.8, 1.9], ['hist_spectre_givre', 0, 1.85, 1.85], ['yeti', 0, 2.0, 1.85], ['mammouth', 0, 2.2, 1.8], ['troll', 0, 2.0, 1.8]]
      ]
    },
    // 94 : L'Enclume de Kragor (8 -> 8 ennemis)
    {
      env: 'volcan', lvl: 94, amb: true,
      waves: [
        [['hist_automate_airain', 0, 2.0, 1.85], ['minotaure_forge', 0, 2.1, 1.9], ['samourai_braise', 0, 1.85, 1.95], ['hist_scorpion_ambre', 0, 1.9, 1.9], ['salamandre', 0, 1.85, 1.9], ['golem', 0, 2.1, 1.8], ['orquechef', 0, 2.0, 1.9], ['hist_automate_airain', 0, 2.0, 1.85]],
        [['boss_forgeur_cendres', 1, 2.6, 2.0], ['boss_colosse_obsidienne', 1, 2.8, 1.9], ['minotaure_forge', 0, 2.1, 1.9], ['samourai_braise', 0, 1.9, 1.95], ['hist_automate_airain', 0, 2.0, 1.85], ['hist_scorpion_ambre', 0, 1.9, 1.9], ['salamandre', 0, 1.85, 1.9], ['golem', 0, 2.1, 1.85]]
      ]
    },
    // 95 : Jugement des Cieux Brisés (8 -> 8 ennemis)
    {
      env: 'cieux', lvl: 95, amb: false,
      waves: [
        [['hist_momie_soleil', 0, 2.0, 1.85], ['sphinx_sable', 0, 2.1, 1.9], ['automate_horloge', 0, 2.1, 1.85], ['paladin', 0, 2.1, 1.9], ['pretresse', 0, 1.9, 1.85], ['aigle', 0, 1.85, 1.95], ['lancier', 0, 1.95, 1.85], ['griffon', 0, 2.0, 1.9]],
        [['boss_pharaon_solaire', 1, 2.7, 2.0], ['boss_archonte_cieux', 1, 2.6, 2.05], ['sphinx_sable', 0, 2.1, 1.9], ['hist_momie_soleil', 0, 2.0, 1.9], ['automate_horloge', 0, 2.1, 1.85], ['paladin', 0, 2.1, 1.9], ['pretresse', 0, 1.95, 1.85], ['manticore', 0, 2.05, 1.95]]
      ]
    },
    // 96 : La Crypte du Silence (8 -> 9 ennemis, 3 Boss !)
    {
      env: 'nuit', lvl: 96, amb: false,
      waves: [
        [['hist_faucheur_voile', 0, 1.95, 1.95], ['hist_gargouille_astrale', 0, 2.1, 1.9], ['hist_oeil_abime', 0, 1.9, 1.95], ['chevalier_peste', 0, 2.0, 1.95], ['arachne_cristal', 0, 1.9, 2.0], ['sentinelle', 0, 2.2, 1.85], ['necro', 0, 2.0, 1.95], ['assassin', 0, 1.9, 2.05]],
        [['boss_sire_baillon', 1, 2.8, 2.0], ['boss_reine_araignee', 1, 2.6, 2.05], ['boss_chevalier_neant', 1, 2.7, 2.1], ['hist_faucheur_voile', 0, 1.95, 1.95], ['hist_gargouille_astrale', 0, 2.1, 1.9], ['hist_oeil_abime', 0, 1.9, 1.95], ['chevalier_peste', 0, 2.0, 1.95], ['arachne_cristal', 0, 1.9, 2.0], ['necro', 0, 2.0, 1.95]]
      ]
    },
    // 97 : Conseil I : Feu & Glace (8 ennemis dont 4 BOSS simultanés !)
    {
      env: 'volcan', lvl: 97, amb: false,
      waves: [
        [['minotaure_forge', 0, 2.1, 1.95], ['valkyrie_glace', 0, 2.1, 1.95], ['samourai_braise', 0, 2.0, 2.0], ['hist_spectre_givre', 0, 2.0, 1.95], ['hist_automate_airain', 0, 2.1, 1.9], ['hist_crabe_cuirasse', 0, 2.1, 1.9], ['yeti', 0, 2.1, 1.9], ['salamandre', 0, 2.0, 1.95]],
        [['boss_colosse_obsidienne', 1, 2.9, 2.05], ['boss_forgeur_cendres', 1, 2.8, 2.1], ['boss_wendigo_glace', 1, 2.8, 2.05], ['boss_leviathan_abysse', 1, 2.8, 2.05], ['minotaure_forge', 0, 2.1, 1.95], ['valkyrie_glace', 0, 2.1, 1.95], ['hist_automate_airain', 0, 2.1, 1.95], ['hist_spectre_givre', 0, 2.0, 1.95]]
      ]
    },
    // 98 : Conseil II : Nature & Lumière (9 ennemis dont 4 BOSS simultanés !)
    {
      env: 'cieux', lvl: 98, amb: false,
      waves: [
        [['sphinx_sable', 0, 2.2, 2.0], ['esprit_cerisier', 0, 2.1, 1.95], ['hist_mante_ronces', 0, 2.0, 2.05], ['hist_momie_soleil', 0, 2.1, 1.95], ['automate_horloge', 0, 2.2, 1.95], ['moussu', 0, 2.2, 1.9], ['paladin', 0, 2.2, 2.0], ['pretresse', 0, 2.1, 1.95]],
        [['boss_treant_ancien', 1, 3.0, 2.0], ['boss_hydre_marais', 1, 2.9, 2.1], ['boss_pharaon_solaire', 1, 2.9, 2.1], ['boss_archonte_cieux', 1, 2.9, 2.15], ['sphinx_sable', 0, 2.2, 2.0], ['esprit_cerisier', 0, 2.1, 1.95], ['hist_myconide_spores', 0, 2.1, 1.95], ['paladin', 0, 2.2, 2.0], ['pretresse', 0, 2.1, 1.95]]
      ]
    },
    // 99 : L'Armée du Voile (10 ENNEMIS DANS LE CERCLE dont 4 BOSS !)
    {
      env: 'nuit', lvl: 99, amb: true,
      waves: [
        [['hist_faucheur_voile', 0, 2.1, 2.05], ['hist_gargouille_astrale', 0, 2.2, 2.0], ['hist_oeil_abime', 0, 2.1, 2.05], ['chevalier_peste', 0, 2.2, 2.05], ['arachne_cristal', 0, 2.1, 2.1], ['sentinelle', 0, 2.3, 2.0], ['necro', 0, 2.2, 2.05], ['mage', 0, 2.1, 2.1]],
        [['boss_sourdine', 1, 3.2, 2.15], ['boss_chevalier_neant', 1, 3.0, 2.2], ['boss_sire_baillon', 1, 3.0, 2.1], ['boss_reine_araignee', 1, 2.9, 2.15], ['hist_faucheur_voile', 0, 2.1, 2.05], ['hist_gargouille_astrale', 0, 2.2, 2.0], ['hist_oeil_abime', 0, 2.1, 2.05], ['chevalier_peste', 0, 2.1, 2.05], ['arachne_cristal', 0, 2.1, 2.1], ['necro', 0, 2.2, 2.05]]
      ]
    },
    // 100 : LE PANTHÉON DES 10 BOSS (deux escouades de cinq)
    {
      env: 'nuit', lvl: 100, amb: false,
      waves: [
        [['boss_wendigo_glace', 1, 2.8, 2.1], ['boss_treant_ancien', 1, 2.9, 2.05], ['boss_forgeur_cendres', 1, 2.9, 2.15], ['boss_pharaon_solaire', 1, 2.9, 2.15], ['boss_leviathan_abysse', 1, 2.9, 2.1], ['boss_reine_araignee', 1, 2.8, 2.15]],
        [['boss_sourdine', 1, 3.4, 2.25], ['boss_chevalier_neant', 1, 3.1, 2.25], ['boss_archonte_cieux', 1, 3.1, 2.25], ['boss_colosse_obsidienne', 1, 3.3, 2.15], ['boss_wendigo_glace', 1, 3.0, 2.15], ['boss_hydre_marais', 1, 3.0, 2.2], ['boss_pharaon_solaire', 1, 3.0, 2.2], ['boss_leviathan_abysse', 1, 3.0, 2.15], ['boss_forgeur_cendres', 1, 3.0, 2.2], ['boss_sire_baillon', 1, 3.1, 2.15]]
      ]
    }
  ];

  let INITED = false;
  function init(ctx) {
    if (INITED || !ctx) return;
    INITED = true;
    S0 = 60 + (window.Campagne2 ? Campagne2.NB : 0);
    if (Array.isArray(ctx.WORLDS)) EXTRA_WORLDS.forEach(w => ctx.WORLDS.push(w));
    if (Array.isArray(ctx.WEL)) EXTRA_WEL.forEach(e => ctx.WEL.push(e));
    if (Array.isArray(ctx.WSET)) EXTRA_WSET.forEach(st => ctx.WSET.push(st));
    if (Array.isArray(ctx.STORY)) EXTRA_STORY.forEach(st => ctx.STORY.push(st));
    try { if (window.Histoire && Histoire.ajouter) Histoire.ajouter({ pages: (Histoire.dernierActe || EXTRA_STORY).map((st, k) => ({ id: 'acte4-' + k, titre: st.t, texte: st.i + ' ' + st.o, debloque: 'etape:' + (S0 + (k ? NB : 6)) })) }) } catch (e) { }
  }

  function etape(s) {
    const idx = s - S0 - 1;
    if (idx < 0 || idx >= STAGES.length) return null;
    const def = STAGES[idx];
    const w = Math.floor((s - 1) / 6);
    const i = (s - 1) % 6;
    const stStory = EXTRA_STORY[idx < 6 ? 0 : 1];
    const stInfo = stStory.s[idx < 6 ? idx : idx - 6];
    const waves = [], caps = [];
    def.waves.forEach((wv, wi) => {
      const count = Math.ceil(wv.length / 5);
      for (let part = 0; part < count; part++) {
        const offset = Math.floor(part * wv.length / count);
        const group = wv.slice(offset, Math.floor((part + 1) * wv.length / count));
        waves.push(group.map(([id, isB, hx, ax], ki) => ({
          id, l: def.lvl, k: wi * 20 + offset + ki + (isB ? 50 : 1),
          boss: !!isB, eh: isB ? 2.6 : 1, hx, ax,
          vs: group.length >= 4 ? (isB ? .88 : .84) : (isB ? 1.04 : .94)
        })));
        caps.push(stInfo[2][wi] + (count > 1 ? ' · ' + (part + 1) + '/' + count : ''));
      }
    });
    const lw = waves[waves.length - 1];
    const isFinal = idx === 9;
    const isChapBoss = idx === 5 || idx >= 6;
    return {
      s, w, i,
      boss: true,
      giant: isFinal,
      amb: !!def.amb,
      lvl: def.lvl,
      waves,
      ids: lw.map(x => x.id),
      env: def.env,
      title: stInfo[0],
      text: stInfo[1],
      caps,
      quote: isChapBoss ? stStory.q : '',
      first: {
        gold: isFinal ? 5000 : 800 + 45 * s,
        gems: isFinal ? 150 : isChapBoss ? 65 : 35,
        chest: isFinal ? 'magique' : isChapBoss ? 'legende' : 'or'
      },
      again: {
        gold: Math.round((32 + 14 * s) * (isChapBoss ? 1.5 : 1.2)),
        gems: isFinal ? 12 : 5
      }
    };
  }

  window.CampagneBoss10 = {
    NB,
    get S0() { return S0; },
    STAGES,
    init,
    etape
  };
})();
