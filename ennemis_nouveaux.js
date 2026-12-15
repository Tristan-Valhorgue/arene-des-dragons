/* Arène des Dragons — 10 nouveaux ennemis de styles variés (window.EnnemisNouveaux).
   Module autonome : enregistre les 10 créatures dans R et dans les pools CRE des biomes
   (dont 2 nouveaux ennemis sur la Plage : Corsaire de Corail et Méduse Abyssale).
   Modèles Blender V5 PBR 1024×1024 dans models/ennemis_aaa/<id>.glb. */
(() => {
  'use strict';

  const IDS = [
    'corsaire_corail', 'meduse_abyssale', 'automate_horloge', 'chevalier_peste',
    'samourai_braise', 'sphinx_sable', 'arachne_cristal', 'esprit_cerisier',
    'minotaure_forge', 'valkyrie_glace'
  ];

  function register(R, CRE, H) {
    const { hit, heal, shield, addEff, allies, foes, tm } = H;
    const mk = (id, name, role, el, rar, cls, hp, atk, def, spd, look, basic, special, ult) => ({
      id, x: 1, npc: 1, name, role, el, rar, cls, hp, atk, def, spd, look,
      basic, special, ult,
      passive: { n: 'Adversaire', d: 'Ne se recrute pas.' }
    });

    const list = [
      mk('corsaire_corail', 'Corsaire de Corail', 'Mutant des récifs', 'eau', 'R', 'Combattant', 1240, 118, 46, 108,
        { k: 'human', c: '#487e88', c2: '#e84855', c3: '#2ceaa3', eye: '#2ceaa3', size: 1.08 },
        { n: 'Sabre de nacre', t: 'enemy', d: '100% de dégâts.', f: (u, t) => hit(u, t, 1), a: ['claw', { c: ['#2ceaa3', '#d8f4ff'] }] },
        { n: 'Récif tranchant', cd: 3, t: 'enemy', d: '135% de dégâts et DÉF− (2 tours).', f: (u, t) => { if (hit(u, t, 1.35).ok) addEff(t, 'defDown', 2); }, a: ['bolt', { c: ['#e84855', '#2ceaa3'] }] },
        { n: 'Marée de corail', t: 'allEnemies', d: '145% de dégâts à tous et Protection 15%.', f: u => { foes(u).forEach(x => hit(u, x, 1.45)); shield(u, 0.15); }, a: ['wave', { c: ['#2ceaa3', '#e84855'] }] }
      ),
      mk('meduse_abyssale', 'Méduse Abyssale', 'Spectre des fonds', 'eau', 'E', 'Contrôle', 1120, 122, 38, 122,
        { k: 'human', c: '#4cc9f0', c2: '#7209b7', c3: '#f72585', eye: '#f72585', glow: 1, size: 1.12 },
        { n: 'Filament électrique', t: 'enemy', d: '95% de dégâts.', f: (u, t) => hit(u, t, 0.95), a: ['bolt', { c: ['#4cc9f0', '#f72585'] }] },
        { n: 'Décharge abyssale', cd: 3, t: 'enemy', d: '125% de dégâts et −25% de jauge.', f: (u, t) => { if (hit(u, t, 1.25).ok && tm) tm(t, -25); }, a: ['bolt', { c: ['#f72585', '#4cc9f0'] }] },
        { n: 'Tempête bioluminescente', t: 'allEnemies', d: '140% de dégâts à tous et ATQ− (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.4).ok) addEff(x, 'offDown', 2); }), a: ['storm', { c: ['#4cc9f0', '#b5179e'] }] }
      ),
      mk('automate_horloge', 'Automate d’Horlogerie', 'Sentinelle mécanique', 'lumiere', 'R', 'Rempart', 1480, 108, 60, 92,
        { k: 'human', arm: 1, c: '#d4a038', c2: '#a85832', c3: '#5be0ff', eye: '#5be0ff', size: 1.14 },
        { n: 'Coup de piston', t: 'enemy', d: '100% de dégâts.', f: (u, t) => hit(u, t, 1), a: ['claw', { c: ['#d4a038', '#5be0ff'] }] },
        { n: 'Engrenage blindé', cd: 3, t: 'self', d: 'DÉF+ (2 tours) et Protection de 20%.', f: u => { addEff(u, 'defUp', 2); shield(u, 0.2); }, a: ['aura', { c: ['#d4a038', '#5be0ff'] }] },
        { n: 'Surcharge mécanique', t: 'allEnemies', d: '150% de dégâts à tous.', f: u => foes(u).forEach(x => hit(u, x, 1.5)), a: ['quake', { c: ['#d4a038', '#5be0ff'] }] }
      ),
      mk('chevalier_peste', 'Médecin de la Peste', 'Apothicaire sombre', 'ombre', 'E', 'Saboteur', 1160, 126, 36, 114,
        { k: 'human', c: '#1a1820', c2: '#ded6c4', c3: '#88ff33', eye: '#88ff33', size: 1.08 },
        { n: 'Faux miasmatique', t: 'enemy', d: '95% de dégâts et POISON (2 tours).', f: (u, t) => { if (hit(u, t, 0.95).ok) addEff(t, 'scandal', 2); }, a: ['claw', { c: ['#88ff33'] }] },
        { n: 'Encensoir maudit', cd: 3, t: 'allEnemies', d: '110% de dégâts à tous et POISON (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.1).ok) addEff(x, 'scandal', 2); }), a: ['breath', { c: ['#88ff33', '#223018'] }] },
        { n: 'Fléau noir', t: 'allEnemies', d: '145% de dégâts à tous, ATQ− et POISON (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.45).ok) { addEff(x, 'offDown', 2); addEff(x, 'scandal', 2); } }), a: ['devour', { c: ['#88ff33', '#1a1820'] }] }
      ),
      mk('samourai_braise', 'Samouraï de Braise', 'Lame oni', 'feu', 'E', 'Assassin', 1140, 142, 40, 126,
        { k: 'human', arm: 1, c: '#8c1818', c2: '#1c1a20', c3: '#ff6a1a', eye: '#ff6a1a', size: 1.12 },
        { n: 'Taille ardente', t: 'enemy', d: '105% de dégâts.', f: (u, t) => hit(u, t, 1.05), a: ['claw', { c: ['#ff6a1a', '#f0bc42'] }] },
        { n: 'Iaijutsu de feu', cd: 3, t: 'enemy', d: '165% de dégâts et BRÛLURE (2 tours).', f: (u, t) => { if (hit(u, t, 1.65).ok) addEff(t, 'burn', 2); }, a: ['charge', { c: ['#ff6a1a', '#f0bc42'] }] },
        { n: 'Danse des braises', t: 'allEnemies', d: '160% de dégâts à tous et BRÛLURE (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.6).ok) addEff(x, 'burn', 2); }), a: ['storm', { c: ['#ff6a1a', '#f0bc42'] }] }
      ),
      mk('sphinx_sable', 'Sphinx des Sables', 'Gardien solaire', 'lumiere', 'E', 'Meneur', 1460, 120, 52, 108,
        { k: 'beast', c: '#c99e56', c2: '#f0c044', c3: '#5be0ff', eye: '#5be0ff', size: 1.14 },
        { n: 'Griffe d’or', t: 'enemy', d: '100% de dégâts.', f: (u, t) => hit(u, t, 1), a: ['claw', { c: ['#f0c044'] }] },
        { n: 'Énigme solaire', cd: 3, t: 'allAllies', d: 'ATQ+ et DÉF+ (2 tours) à tous ses alliés.', f: u => allies(u).forEach(a => { addEff(a, 'offUp', 2); addEff(a, 'defUp', 2); }), a: ['bless', { c: ['#f0c044', '#5be0ff'] }] },
        { n: 'Tempête du désert', t: 'allEnemies', d: '155% de dégâts à tous et ATQ− (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.55).ok) addEff(x, 'offDown', 2); }), a: ['nova', { c: ['#f0c044', '#1c4498'] }] }
      ),
      mk('arachne_cristal', 'Arachné de Cristal', 'Tisseuse d’améthyste', 'ombre', 'R', 'Assassin', 1060, 134, 34, 128,
        { k: 'beast', c: '#1c1826', c2: '#a844ff', c3: '#ff2a55', eye: '#ff2a55', size: 1.05 },
        { n: 'Morsure d’obsidienne', t: 'enemy', d: '100% de dégâts.', f: (u, t) => hit(u, t, 1), a: ['bite', { c: ['#a844ff'] }] },
        { n: 'Toile cristalline', cd: 3, t: 'enemy', d: '130% de dégâts et DÉF− (2 tours).', f: (u, t) => { if (hit(u, t, 1.3).ok) addEff(t, 'defDown', 2); }, a: ['proj', { c: ['#a844ff', '#ff2a55'] }] },
        { n: 'Pluie d’améthyste', t: 'allEnemies', d: '150% de dégâts à tous.', f: u => foes(u).forEach(x => hit(u, x, 1.5)), a: ['aoeRain', { c: ['#a844ff', '#ff2a55'] }] }
      ),
      mk('esprit_cerisier', 'Esprit du Cerisier', 'Dryade florale', 'nature', 'R', 'Soutien', 1180, 102, 42, 118,
        { k: 'human', c: '#e8dfd4', c2: '#ff8fab', c3: '#ffc8dd', eye: '#ffc8dd', size: 1.08 },
        { n: 'Pétale vif', t: 'enemy', d: '95% de dégâts.', f: (u, t) => hit(u, t, 0.95), a: ['proj', { c: ['#ff8fab', '#ffc8dd'] }] },
        { n: 'Brise de sakura', cd: 3, t: 'allAllies', d: 'Soigne tous ses alliés de 18% et RÉGÉN (2 tours).', f: u => allies(u).forEach(a => { heal(a, 0.18); addEff(a, 'regen', 2); }), a: ['bloom', { c: ['#ff8fab', '#ffc8dd'] }] },
        { n: 'Tempête de fleurs', t: 'allEnemies', d: '130% de dégâts à tous et soigne ses alliés de 14%.', f: u => { foes(u).forEach(x => hit(u, x, 1.3)); allies(u).forEach(a => heal(a, 0.14)); }, a: ['bloom', { c: ['#ff8fab', '#ffffff'] }] }
      ),
      mk('minotaure_forge', 'Minotaure de Forge', 'Colosse taurin', 'feu', 'E', 'Rempart', 1680, 128, 56, 88,
        { k: 'human', c: '#4a2c20', c2: '#2c2a30', c3: '#ff5a14', eye: '#ff5a14', size: 1.32 },
        { n: 'Coup de cornes', t: 'enemy', d: '105% de dégâts.', f: (u, t) => hit(u, t, 1.05), a: ['charge', { c: ['#ff5a14'] }] },
        { n: 'Charge d’airain', cd: 3, t: 'enemy', d: '145% de dégâts et PROVOC (2 tours).', f: (u, t) => { hit(u, t, 1.45); addEff(u, 'taunt', 2); }, a: ['charge', { c: ['#ff5a14', '#f0b838'] }] },
        { n: 'Séisme de la forge', t: 'allEnemies', d: '160% de dégâts à tous et BRÛLURE (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.6).ok) addEff(x, 'burn', 2); }), a: ['quake', { c: ['#ff5a14', '#f0b838'] }] }
      ),
      mk('valkyrie_glace', 'Valkyrie Boréale', 'Guerrière ailée', 'eau', 'E', 'Combattant', 1320, 130, 48, 124,
        { k: 'human', arm: 1, c: '#c8d6e5', c2: '#1e4e79', c3: '#88e0ff', eye: '#88e0ff', size: 1.14 },
        { n: 'Lance polaire', t: 'enemy', d: '105% de dégâts.', f: (u, t) => hit(u, t, 1.05), a: ['bolt', { c: ['#88e0ff', '#ffffff'] }] },
        { n: 'Égide boréale', cd: 3, t: 'allAllies', d: 'Protection 16% et ATQ+ (2 tours) à tous ses alliés.', f: u => allies(u).forEach(a => { shield(a, 0.16); addEff(a, 'offUp', 2); }), a: ['aura', { c: ['#88e0ff', '#c8d6e5'] }] },
        { n: 'Piqué des cimes', t: 'allEnemies', d: '160% de dégâts à tous et −20% de jauge.', f: u => foes(u).forEach(x => { if (hit(u, x, 1.6).ok && tm) tm(x, -20); }), a: ['storm', { c: ['#88e0ff', '#1e4e79'] }] }
      )
    ];

    list.forEach(c => { if (!R.some(x => x.id === c.id)) R.push(c); });
    // Répartir les 10 nouveaux styles dans les biomes CRE (plage, volcan, glacier, forêt, cieux, nuit)
    if (Array.isArray(CRE)) {
      if (CRE[0]) CRE[0].push('samourai_braise', 'minotaure_forge');       // Terres de braise / Volcan
      if (CRE[1]) CRE[1].push('valkyrie_glace', 'meduse_abyssale');        // Banquise / Eau
      if (CRE[2]) CRE[2].push('esprit_cerisier');                          // Forêt
      if (CRE[3]) CRE[3].push('automate_horloge', 'sphinx_sable');         // Îles célestes / Lumière
      if (CRE[4]) CRE[4].push('chevalier_peste', 'arachne_cristal');       // Ruines nocturnes / Ombre
      if (CRE[5]) CRE[5].push('corsaire_corail', 'meduse_abyssale');       // Côte des naufrageurs / Plage !
    }
  }

  window.EnnemisNouveaux = { IDS, register };
})();
