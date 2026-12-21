/* Arène des Dragons — Pack Histoire & Campagne (window.HistoireBossPack).
   12 nouveaux ennemis des prochains chapitres de l'Histoire + 12 nouveaux BOSS épiques
   dotés chacun de 3 attaques distinctes (basic + special + special2) + Ultime + Passif unique !
   Enregistrés dans R, dans les biomes CRE, dans les boss/élites de Campagne ELI,
   et exposés par chapitre dans HistoireBossPack.CHAPITRES.
   Modèles Blender V5 PBR 1024×1024 dans models/ennemis_aaa/<id>.glb. */
(() => {
  'use strict';

  const MOB_IDS = [
    'hist_spectre_givre', 'hist_harfang_astral', 'hist_noye_lanterne', 'hist_crabe_cuirasse',
    'hist_mante_ronces', 'hist_myconide_spores', 'hist_scorpion_ambre', 'hist_momie_soleil',
    'hist_gargouille_astrale', 'hist_faucheur_voile', 'hist_oeil_abime', 'hist_automate_airain'
  ];

  const BOSS_IDS = [
    'boss_wendigo_glace', 'boss_sire_baillon', 'boss_sourdine', 'boss_treant_ancien',
    'boss_pharaon_solaire', 'boss_leviathan_abysse', 'boss_forgeur_cendres', 'boss_hydre_marais',
    'boss_archonte_cieux', 'boss_chevalier_neant', 'boss_reine_araignee', 'boss_colosse_obsidienne'
  ];

  const CHAPITRES = {
    arene_nuit: { nom: 'Arène, la nuit', mobs: ['hist_gargouille_astrale', 'hist_faucheur_voile', 'hist_oeil_abime'], boss: ['boss_sire_baillon'] },
    port_abysses: { nom: 'Le Port & les Abysses', mobs: ['hist_noye_lanterne', 'hist_crabe_cuirasse'], boss: ['boss_leviathan_abysse'] },
    foret_maudite: { nom: 'La Forêt Maudite', mobs: ['hist_mante_ronces', 'hist_myconide_spores'], boss: ['boss_treant_ancien', 'boss_hydre_marais'] },
    banquise: { nom: 'La Banquise', mobs: ['hist_spectre_givre', 'hist_harfang_astral'], boss: ['boss_wendigo_glace'] },
    desert_cieux: { nom: 'Désert & Cieux Brisés', mobs: ['hist_scorpion_ambre', 'hist_momie_soleil'], boss: ['boss_pharaon_solaire', 'boss_archonte_cieux'] },
    forge_volcan: { nom: 'La Forge du Volcan', mobs: ['hist_automate_airain'], boss: ['boss_forgeur_cendres', 'boss_colosse_obsidienne'] },
    citadelle_voile: { nom: 'Citadelle de la Brume', mobs: ['hist_gargouille_astrale', 'hist_faucheur_voile', 'hist_oeil_abime'], boss: ['boss_chevalier_neant', 'boss_reine_araignee', 'boss_sourdine'] }
  };

  function register(R, CRE, ELI, H) {
    const { hit, heal, shield, addEff, allies, foes, tm, dispel } = H;
    const mkMob = (id, name, role, el, rar, cls, hp, atk, def, spd, look, basic, special, ult) => ({
      id, x: 1, npc: 1, name, role, el, rar, cls, hp, atk, def, spd, look,
      basic, special, ult,
      passive: { n: 'Adversaire', d: 'Ennemi des prochains chapitres de l’Histoire.' }
    });
    const mkBoss = (id, name, role, el, cls, hp, atk, def, spd, look, basic, special, special2, ult, passive, extra) => Object.assign({
      id, x: 1, npc: 1, isBoss: 1, name, role, el, rar: 'L', cls, hp, atk, def, spd, look,
      basic, special, special2, ult, passive
    }, extra || {});

    /* ======================== 12 NOUVEAUX MOBS D'HISTOIRE ======================== */
    const mobs = [
      mkMob('hist_spectre_givre', 'Spectre de Givre', 'Esprit polaire', 'eau', 'R', 'Contrôle', 1120, 124, 38, 120,
        { k: 'human', c: '#8fd8ff', c2: '#1e3a5f', c3: '#d8f6ff', eye: '#8fd8ff', glow: 1, size: 1.08 },
        { n: 'Faux de glace', t: 'enemy', d: '100% de dégâts.', f: (u, t) => hit(u, t, 1), a: ['claw', { c: ['#8fd8ff', '#ffffff'] }] },
        { n: 'Souffle boréal', cd: 3, t: 'enemy', d: '130% de dégâts et −25% de jauge.', f: (u, t) => { if (hit(u, t, 1.3).ok && tm) tm(t, -25); }, a: ['breath', { c: ['#8fd8ff', '#1e3a5f'] }] },
        { n: 'Blizzard spectral', t: 'allEnemies', d: '145% de dégâts à tous et ATQ− (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.45).ok) addEff(x, 'offDown', 2); }), a: ['storm', { c: ['#8fd8ff', '#d8f6ff'] }] }
      ),
      mkMob('hist_harfang_astral', 'Harfang Spectral', 'Rapace de glace', 'eau', 'R', 'Assassin', 1040, 132, 34, 130,
        { k: 'beast', wing: 'feather', c: '#d8f3ff', c2: '#3aa6e8', c3: '#ffffff', eye: '#3aa6e8', size: 1.02 },
        { n: 'Serre givrée', t: 'enemy', d: '105% de dégâts.', f: (u, t) => hit(u, t, 1.05), a: ['claw', { c: ['#d8f3ff', '#3aa6e8'] }] },
        { n: 'Piqué astral', cd: 3, t: 'enemy', d: '155% de dégâts et DÉF− (2 tours).', f: (u, t) => { if (hit(u, t, 1.55).ok) addEff(t, 'defDown', 2); }, a: ['charge', { c: ['#d8f3ff', '#3aa6e8'] }] },
        { n: 'Pluie de plumes de givre', t: 'allEnemies', d: '150% de dégâts à tous.', f: u => foes(u).forEach(x => hit(u, x, 1.5)), a: ['aoeRain', { c: ['#d8f3ff', '#3aa6e8'] }] }
      ),
      mkMob('hist_noye_lanterne', 'Noyé Porte-Lanterne', 'Spectre du port', 'eau', 'R', 'Saboteur', 1260, 114, 44, 102,
        { k: 'human', c: '#2b4a42', c2: '#1c2a2e', c3: '#44ffb8', eye: '#44ffb8', glow: 1, size: 1.08 },
        { n: 'Chaîne rouillée', t: 'enemy', d: '100% de dégâts.', f: (u, t) => hit(u, t, 1), a: ['claw', { c: ['#44ffb8', '#2b4a42'] }] },
        { n: 'Lueur noyée', cd: 3, t: 'allEnemies', d: '110% de dégâts à tous et ATQ− (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.1).ok) addEff(x, 'offDown', 2); }), a: ['aura', { c: ['#44ffb8', '#1c2a2e'] }] },
        { n: 'Ressac maudit', t: 'allEnemies', d: '140% de dégâts à tous et POISON (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.4).ok) addEff(x, 'scandal', 2); }), a: ['wave', { c: ['#44ffb8', '#103854'] }] }
      ),
      mkMob('hist_crabe_cuirasse', 'Crabe Cuirassé', 'Carapace des fonds', 'eau', 'R', 'Rempart', 1560, 108, 62, 86,
        { k: 'beast', c: '#8c2c24', c2: '#3a4a54', c3: '#ffd166', eye: '#ffd166', size: 1.14 },
        { n: 'Pince broyeuse', t: 'enemy', d: '100% de dégâts et Protection 8%.', f: (u, t) => { hit(u, t, 1); shield(u, 0.08); }, a: ['claw', { c: ['#8c2c24', '#ffd166'] }] },
        { n: 'Forteresse de nacre', cd: 3, t: 'self', d: 'PROVOC et DÉF+ (2 tours) + Protection 22%.', f: u => { addEff(u, 'taunt', 2); addEff(u, 'defUp', 2); shield(u, 0.22); }, a: ['aura', { c: ['#8c2c24', '#ffd166'] }] },
        { n: 'Écrasement des récifs', t: 'allEnemies', d: '145% de dégâts à tous.', f: u => foes(u).forEach(x => hit(u, x, 1.45)), a: ['quake', { c: ['#8c2c24', '#3a4a54'] }] }
      ),
      mkMob('hist_mante_ronces', 'Mante des Ronces', 'Faucheuse végétale', 'nature', 'R', 'Assassin', 1060, 136, 36, 126,
        { k: 'beast', c: '#2e6b34', c2: '#9cff57', c3: '#5a3a24', eye: '#9cff57', size: 1.06 },
        { n: 'Faux épineuse', t: 'enemy', d: '105% de dégâts.', f: (u, t) => hit(u, t, 1.05), a: ['claw', { c: ['#9cff57', '#2e6b34'] }] },
        { n: 'Entaille venimeuse', cd: 3, t: 'enemy', d: '145% de dégâts et POISON (2 tours).', f: (u, t) => { if (hit(u, t, 1.45).ok) addEff(t, 'scandal', 2); }, a: ['charge', { c: ['#9cff57', '#2e6b34'] }] },
        { n: 'Tempête d’épines', t: 'allEnemies', d: '150% de dégâts à tous et DÉF− (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.5).ok) addEff(x, 'defDown', 2); }), a: ['bloom', { c: ['#9cff57', '#2e6b34'] }] }
      ),
      mkMob('hist_myconide_spores', 'Myconide des Spores', 'Semeur fongique', 'nature', 'R', 'Soutien', 1220, 108, 44, 110,
        { k: 'human', c: '#7a2ad0', c2: '#5be0ff', c3: '#c8b89a', eye: '#5be0ff', glow: 1, size: 1.06 },
        { n: 'Nuage de spores', t: 'enemy', d: '95% de dégâts et POISON (2 tours).', f: (u, t) => { if (hit(u, t, 0.95).ok) addEff(t, 'scandal', 2); }, a: ['proj', { c: ['#7a2ad0', '#5be0ff'] }] },
        { n: 'Brume régénérante', cd: 3, t: 'allAllies', d: 'Soigne ses alliés de 18% et RÉGÉN (2 tours).', f: u => allies(u).forEach(a => { heal(a, 0.18); addEff(a, 'regen', 2); }), a: ['bloom', { c: ['#5be0ff', '#7a2ad0'] }] },
        { n: 'Éclosion toxique', t: 'allEnemies', d: '135% de dégâts à tous, POISON et ATQ− (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.35).ok) { addEff(x, 'scandal', 2); addEff(x, 'offDown', 2); } }), a: ['storm', { c: ['#7a2ad0', '#5be0ff'] }] }
      ),
      mkMob('hist_scorpion_ambre', 'Scorpion d’Ambre', 'Prédateur du désert', 'feu', 'R', 'Combattant', 1280, 126, 48, 114,
        { k: 'beast', c: '#c97a1a', c2: '#ffcf5a', c3: '#4a2410', eye: '#ffcf5a', size: 1.08 },
        { n: 'Pince d’ambre', t: 'enemy', d: '100% de dégâts.', f: (u, t) => hit(u, t, 1), a: ['claw', { c: ['#ffcf5a', '#c97a1a'] }] },
        { n: 'Dard incandescent', cd: 3, t: 'enemy', d: '150% de dégâts, BRÛLURE et POISON (2 tours).', f: (u, t) => { if (hit(u, t, 1.5).ok) { addEff(t, 'burn', 2); addEff(t, 'scandal', 2); } }, a: ['bolt', { c: ['#ffcf5a', '#ff5a14'] }] },
        { n: 'Tempête d’ambre', t: 'allEnemies', d: '150% de dégâts à tous.', f: u => foes(u).forEach(x => hit(u, x, 1.5)), a: ['quake', { c: ['#c97a1a', '#ffcf5a'] }] }
      ),
      mkMob('hist_momie_soleil', 'Garde-Momie Solaire', 'Sentinelle des dunes', 'lumiere', 'R', 'Rempart', 1420, 116, 52, 98,
        { k: 'human', c: '#d8c8a0', c2: '#ffd166', c3: '#1e4e98', eye: '#ffd166', size: 1.08 },
        { n: 'Khépesh doré', t: 'enemy', d: '100% de dégâts.', f: (u, t) => hit(u, t, 1), a: ['claw', { c: ['#ffd166', '#d8c8a0'] }] },
        { n: 'Rite funéraire', cd: 3, t: 'allAllies', d: 'DÉF+ (2 tours) et Protection 15% à tous ses alliés.', f: u => allies(u).forEach(a => { addEff(a, 'defUp', 2); shield(a, 0.15); }), a: ['bless', { c: ['#ffd166', '#1e4e98'] }] },
        { n: 'Malédiction des sables', t: 'allEnemies', d: '145% de dégâts à tous et DÉF− (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.45).ok) addEff(x, 'defDown', 2); }), a: ['nova', { c: ['#ffd166', '#d8c8a0'] }] }
      ),
      mkMob('hist_gargouille_astrale', 'Gargouille Astrale', 'Sentinelle de pierre', 'ombre', 'R', 'Rempart', 1480, 118, 56, 102,
        { k: 'beast', wing: 'bat', c: '#4a4858', c2: '#2a2834', c3: '#c77dff', eye: '#c77dff', size: 1.12 },
        { n: 'Griffe de granit', t: 'enemy', d: '100% de dégâts.', f: (u, t) => hit(u, t, 1), a: ['claw', { c: ['#c77dff', '#4a4858'] }] },
        { n: 'Peau de pierre', cd: 3, t: 'self', d: 'DÉF+ (2 tours), PROVOC et Protection 20%.', f: u => { addEff(u, 'defUp', 2); addEff(u, 'taunt', 2); shield(u, 0.2); }, a: ['aura', { c: ['#c77dff', '#4a4858'] }] },
        { n: 'Chute astrale', t: 'allEnemies', d: '150% de dégâts à tous.', f: u => foes(u).forEach(x => hit(u, x, 1.5)), a: ['quake', { c: ['#c77dff', '#2a2834'] }] }
      ),
      mkMob('hist_faucheur_voile', 'Faucheur de la Brume', 'Moissonneur d’âmes', 'ombre', 'E', 'Assassin', 1120, 140, 36, 124,
        { k: 'human', c: '#141020', c2: '#3a2258', c3: '#b066ff', eye: '#b066ff', glow: 1, size: 1.12 },
        { n: 'Faux spectrale', t: 'enemy', d: '105% de dégâts.', f: (u, t) => hit(u, t, 1.05), a: ['claw', { c: ['#b066ff', '#141020'] }] },
        { n: 'Moisson d’ombre', cd: 3, t: 'enemy', d: '165% de dégâts et se soigne de 18%.', f: (u, t) => { if (hit(u, t, 1.65).ok) heal(u, 0.18); }, a: ['devour', { c: ['#b066ff', '#141020'] }] },
        { n: 'Voile silencieux', t: 'allEnemies', d: '155% de dégâts à tous et −20% de jauge.', f: u => foes(u).forEach(x => { if (hit(u, x, 1.55).ok && tm) tm(x, -20); }), a: ['storm', { c: ['#b066ff', '#3a2258'] }] }
      ),
      mkMob('hist_oeil_abime', 'Œil de l’Abîme', 'Observateur du néant', 'ombre', 'R', 'Contrôle', 1080, 128, 38, 122,
        { k: 'human', c: '#1c1428', c2: '#ff3a6a', c3: '#b066ff', eye: '#ff3a6a', glow: 1, size: 1.06 },
        { n: 'Rayon oculaire', t: 'enemy', d: '100% de dégâts.', f: (u, t) => hit(u, t, 1), a: ['beam', { c: ['#ff3a6a', '#b066ff'] }] },
        { n: 'Regard du néant', cd: 3, t: 'enemy', d: 'Retire les buffs, 130% de dégâts et DÉF− (2 tours).', f: (u, t) => { if (dispel) dispel(t); if (hit(u, t, 1.3).ok) addEff(t, 'defDown', 2); }, a: ['bolt', { c: ['#ff3a6a', '#1c1428'] }] },
        { n: 'Abîme béant', t: 'allEnemies', d: '145% de dégâts à tous et ATQ− (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.45).ok) addEff(x, 'offDown', 2); }), a: ['nova', { c: ['#ff3a6a', '#b066ff'] }] }
      ),
      mkMob('hist_automate_airain', 'Automate d’Airain', 'Colosse de forge', 'feu', 'R', 'Combattant', 1520, 122, 56, 92,
        { k: 'human', arm: 1, c: '#b87333', c2: '#3a2820', c3: '#ff6a1a', eye: '#ff6a1a', size: 1.16 },
        { n: 'Marteau-pilon', t: 'enemy', d: '105% de dégâts.', f: (u, t) => hit(u, t, 1.05), a: ['claw', { c: ['#ff6a1a', '#b87333'] }] },
        { n: 'Fournaise ouverte', cd: 3, t: 'allEnemies', d: '120% de dégâts à tous et BRÛLURE (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.2).ok) addEff(x, 'burn', 2); }), a: ['breath', { c: ['#ff6a1a', '#ffcf5a'] }] },
        { n: 'Surcharge d’airain', t: 'allEnemies', d: '155% de dégâts à tous et Protection 18%.', f: u => { foes(u).forEach(x => hit(u, x, 1.55)); shield(u, 0.18); }, a: ['quake', { c: ['#b87333', '#ff6a1a'] }] }
      )
    ];

    /* ======================== 12 NOUVEAUX BOSS ÉPIQUES (3 ATTAQUES + ULTIME + PASSIF) ======================== */
    const bosses = [
      mkBoss('boss_wendigo_glace', 'Roi Wendigo du Givre', 'Boss de la Banquise', 'eau', 'Combattant', 2150, 138, 52, 108,
        { k: 'beast', c: '#dfe8f0', c2: '#8fe0ff', c3: '#2a4a6a', eye: '#8fe0ff', glow: 1, size: 1.38 },
        { n: 'Griffure glaciale', t: 'enemy', d: '110% de dégâts et −15% de jauge.', f: (u, t) => { if (hit(u, t, 1.1).ok && tm) tm(t, -15); }, a: ['claw', { c: ['#8fe0ff', '#ffffff'] }] },
        { n: 'Hurlement de blizzard', cd: 3, t: 'allEnemies', d: '120% de dégâts à tous et ATQ− (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.2).ok) addEff(x, 'offDown', 2); }), a: ['storm', { c: ['#8fe0ff', '#dfe8f0'] }] },
        { n: 'Empalement de stalactite', cd: 4, t: 'enemy', d: '190% de dégâts et ÉTOURDI (1 tour).', f: (u, t) => { if (hit(u, t, 1.9).ok) addEff(t, 'stun', 1); }, a: ['meteor', { c: ['#8fe0ff', '#2a4a6a'] }] },
        { n: 'Cataclysme polaire', t: 'allEnemies', d: '175% de dégâts à tous, −30% de jauge et DÉF− (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.75).ok) { if (tm) tm(x, -30); addEff(x, 'defDown', 2); } }), a: ['nova', { c: ['#8fe0ff', '#ffffff'] }] },
        { n: 'Faim du blizzard', d: 'Se soigne de 6% au début de chacun de ses tours.' },
        { onTurn: u => heal(u, 0.06) }
      ),
      mkBoss('boss_sire_baillon', 'Sire Bâillon', 'Boss de l’Arène Nocturne', 'ombre', 'Rempart', 2280, 132, 62, 102,
        { k: 'human', arm: 1, c: '#2a2634', c2: '#8a94a4', c3: '#c77dff', eye: '#c77dff', size: 1.36 },
        { n: 'Taille silencieuse', t: 'enemy', d: '110% de dégâts.', f: (u, t) => hit(u, t, 1.1), a: ['claw', { c: ['#c77dff', '#8a94a4'] }] },
        { n: 'Glas des cloches', cd: 3, t: 'allEnemies', d: '125% de dégâts à tous et −20% de jauge.', f: u => foes(u).forEach(x => { if (hit(u, x, 1.25).ok && tm) tm(x, -20); }), a: ['quake', { c: ['#c77dff', '#2a2634'] }] },
        { n: 'Marque du bâillon', cd: 4, t: 'enemy', d: 'Retire les buffs, 170% de dégâts et ATQ− (2 tours).', f: (u, t) => { if (dispel) dispel(t); if (hit(u, t, 1.7).ok) addEff(t, 'offDown', 2); }, a: ['bolt', { c: ['#c77dff', '#ffffff'] }] },
        { n: 'Requiem du silence', t: 'allEnemies', d: '170% de dégâts à tous et Protection 25%.', f: u => { foes(u).forEach(x => hit(u, x, 1.7)); shield(u, 0.25); }, a: ['nova', { c: ['#c77dff', '#2a2634'] }] },
        { n: 'Armure muette', d: 'Gagne une Protection de 10% à chaque début de tour.' },
        { onTurn: u => shield(u, 0.10) }
      ),
      mkBoss('boss_sourdine', 'Sourdine, Voleuse de Voix', 'Souveraine du Silence', 'ombre', 'Meneur', 2400, 144, 54, 118,
        { k: 'human', c: '#1c122e', c2: '#ffd166', c3: '#b066ff', eye: '#ffd166', glow: 1, size: 1.42 },
        { n: 'Chuchotement mortel', t: 'enemy', d: '115% de dégâts et DÉF− (2 tours).', f: (u, t) => { if (hit(u, t, 1.15).ok) addEff(t, 'defDown', 2); }, a: ['beam', { c: ['#b066ff', '#ffd166'] }] },
        { n: 'Vol de voix', cd: 3, t: 'enemy', d: 'Retire les buffs, 165% de dégâts et −40% de jauge.', f: (u, t) => { if (dispel) dispel(t); if (hit(u, t, 1.65).ok && tm) tm(t, -40); }, a: ['devour', { c: ['#ffd166', '#b066ff'] }] },
        { n: 'Double écho Or & Violet', cd: 4, t: 'allEnemies', d: '135% de dégâts à tous et ATQ+ pour ses alliés (2 tours).', f: u => { foes(u).forEach(x => hit(u, x, 1.35)); allies(u).forEach(a => addEff(a, 'offUp', 2)); }, a: ['storm', { c: ['#ffd166', '#b066ff'] }] },
        { n: 'Silence éternel', t: 'allEnemies', d: '185% de dégâts à tous, retire les buffs et ATQ− (2 tours).', f: u => foes(u).forEach(x => { if (dispel) dispel(x); if (hit(u, x, 1.85).ok) addEff(x, 'offDown', 2); }), a: ['nova', { c: ['#b066ff', '#ffd166'] }] },
        { n: 'Bocaux d’âmes', d: 'Gagne +15% de jauge de tour quand un allié tombe.' },
        { onAllyDeath: u => { if (tm) tm(u, 25); addEff(u, 'offUp', 2); } }
      ),
      mkBoss('boss_treant_ancien', 'Sylvarak, Tréant de Vase', 'Boss de la Forêt Maudite', 'nature', 'Rempart', 2450, 124, 64, 88,
        { k: 'human', golem: 1, c: '#3a2e22', c2: '#5ec947', c3: '#b7f36b', eye: '#b7f36b', glow: 1, size: 1.44 },
        { n: 'Coup de souche', t: 'enemy', d: '110% de dégâts.', f: (u, t) => hit(u, t, 1.1), a: ['claw', { c: ['#5ec947', '#3a2e22'] }] },
        { n: 'Étreinte de racines', cd: 3, t: 'enemy', d: '155% de dégâts et ÉTOURDI (1 tour).', f: (u, t) => { if (hit(u, t, 1.55).ok) addEff(t, 'stun', 1); }, a: ['bloom', { c: ['#5ec947', '#3a2e22'] }] },
        { n: 'Pluie de spores', cd: 4, t: 'allEnemies', d: '125% de dégâts à tous, POISON et soigne ses alliés de 15%.', f: u => { foes(u).forEach(x => { if (hit(u, x, 1.25).ok) addEff(x, 'scandal', 2); }); allies(u).forEach(a => heal(a, 0.15)); }, a: ['bloom', { c: ['#b7f36b', '#5ec947'] }] },
        { n: 'Colère de la forêt', t: 'allEnemies', d: '170% de dégâts à tous et RÉGÉN (3 tours).', f: u => { foes(u).forEach(x => hit(u, x, 1.7)); addEff(u, 'regen', 3); }, a: ['quake', { c: ['#5ec947', '#b7f36b'] }] },
        { n: 'Sève millénaire', d: 'Récupère 7% de ses PV au début de chaque tour.' },
        { onTurn: u => heal(u, 0.07) }
      ),
      mkBoss('boss_pharaon_solaire', 'Khépri-Râ, Pharaon Solaire', 'Boss du Désert', 'lumiere', 'Meneur', 2220, 140, 56, 112,
        { k: 'human', arm: 1, c: '#ffd166', c2: '#1e4e98', c3: '#fff3b0', eye: '#fff3b0', glow: 1, size: 1.38 },
        { n: 'Rayon d’or', t: 'enemy', d: '110% de dégâts.', f: (u, t) => hit(u, t, 1.1), a: ['beam', { c: ['#ffd166', '#ffffff'] }] },
        { n: 'Jugement du scarabée', cd: 3, t: 'enemy', d: '180% de dégâts et DÉF− (2 tours).', f: (u, t) => { if (hit(u, t, 1.8).ok) addEff(t, 'defDown', 2); }, a: ['meteor', { c: ['#ffd166', '#1e4e98'] }] },
        { n: 'Mirage brûlant', cd: 4, t: 'allAllies', d: 'Protection 20% et ATQ+ (2 tours) à tous ses alliés.', f: u => allies(u).forEach(a => { shield(a, 0.2); addEff(a, 'offUp', 2); }), a: ['bless', { c: ['#ffd166', '#fff3b0'] }] },
        { n: 'Zénith du désert', t: 'allEnemies', d: '180% de dégâts à tous et BRÛLURE (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.8).ok) addEff(x, 'burn', 2); }), a: ['nova', { c: ['#ffd166', '#ffffff'] }] },
        { n: 'Disque solaire', d: 'Gagne DÉF+ (1 tour) au début de son tour.' },
        { onTurn: u => addEff(u, 'defUp', 1) }
      ),
      mkBoss('boss_leviathan_abysse', 'Abyssor, Roi des Profondeurs', 'Boss des Abysses', 'eau', 'Combattant', 2350, 136, 58, 100,
        { k: 'beast', c: '#103854', c2: '#2ceaa3', c3: '#4cc9f0', eye: '#2ceaa3', glow: 1, size: 1.42 },
        { n: 'Mâchoire abyssale', t: 'enemy', d: '115% de dégâts.', f: (u, t) => hit(u, t, 1.15), a: ['bite', { c: ['#2ceaa3', '#103854'] }] },
        { n: 'Fouet de tentacules', cd: 3, t: 'allEnemies', d: '125% de dégâts à tous et DÉF− (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.25).ok) addEff(x, 'defDown', 2); }), a: ['wave', { c: ['#2ceaa3', '#4cc9f0'] }] },
        { n: 'Pression des fonds', cd: 4, t: 'enemy', d: '185% de dégâts et −35% de jauge.', f: (u, t) => { if (hit(u, t, 1.85).ok && tm) tm(t, -35); }, a: ['bolt', { c: ['#4cc9f0', '#103854'] }] },
        { n: 'Maelström des abysses', t: 'allEnemies', d: '175% de dégâts à tous et ATQ− (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.75).ok) addEff(x, 'offDown', 2); }), a: ['storm', { c: ['#2ceaa3', '#103854'] }] },
        { n: 'Marée abyssale', d: 'Gagne une Protection de 12% au début de son tour.' },
        { onTurn: u => shield(u, 0.12) }
      ),
      mkBoss('boss_forgeur_cendres', 'Kragor, Maître-Forgeron', 'Boss de la Forge', 'feu', 'Combattant', 2380, 142, 60, 94,
        { k: 'human', arm: 1, c: '#2c2428', c2: '#ff5a14', c3: '#ffd166', eye: '#ff5a14', glow: 1, size: 1.40 },
        { n: 'Marteau de forge', t: 'enemy', d: '115% de dégâts et BRÛLURE (2 tours).', f: (u, t) => { if (hit(u, t, 1.15).ok) addEff(t, 'burn', 2); }, a: ['claw', { c: ['#ff5a14', '#ffd166'] }] },
        { n: 'Trempe de magma', cd: 3, t: 'self', d: 'ATQ+ et DÉF+ (2 tours) + Protection 22%.', f: u => { addEff(u, 'offUp', 2); addEff(u, 'defUp', 2); shield(u, 0.22); }, a: ['aura', { c: ['#ff5a14', '#ffd166'] }] },
        { n: 'Enclume sismique', cd: 4, t: 'enemy', d: '195% de dégâts et ÉTOURDI (1 tour).', f: (u, t) => { if (hit(u, t, 1.95).ok) addEff(t, 'stun', 1); }, a: ['meteor', { c: ['#ff5a14', '#2c2428'] }] },
        { n: 'Éruption de la fonderie', t: 'allEnemies', d: '185% de dégâts à tous et BRÛLURE (3 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.85).ok) addEff(x, 'burn', 3); }), a: ['quake', { c: ['#ff5a14', '#ffd166'] }] },
        { n: 'Acier trempé', d: 'Gagne ATQ+ (1 tour) quand il attaque.' }
      ),
      mkBoss('boss_hydre_marais', 'Malhydra, Hydre à 3 Têtes', 'Boss des Marais', 'nature', 'Combattant', 2420, 134, 54, 106,
        { k: 'beast', c: '#2a4a2a', c2: '#9cff57', c3: '#5a2a7a', eye: '#9cff57', glow: 1, size: 1.44 },
        { n: 'Triple morsure', t: 'enemy', d: '115% de dégâts et POISON (2 tours).', f: (u, t) => { if (hit(u, t, 1.15).ok) addEff(t, 'scandal', 2); }, a: ['bite', { c: ['#9cff57', '#2a4a2a'] }] },
        { n: 'Crachat d’acide', cd: 3, t: 'allEnemies', d: '125% de dégâts à tous, DÉF− et POISON (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.25).ok) { addEff(x, 'defDown', 2); addEff(x, 'scandal', 2); } }), a: ['breath', { c: ['#9cff57', '#5a2a7a'] }] },
        { n: 'Régénération de tête', cd: 4, t: 'self', d: 'Se soigne de 24%, gagne RÉGÉN et ATQ+ (2 tours).', f: u => { heal(u, 0.24); addEff(u, 'regen', 2); addEff(u, 'offUp', 2); }, a: ['bloom', { c: ['#9cff57', '#ffffff'] }] },
        { n: 'Déluge toxique', t: 'allEnemies', d: '180% de dégâts à tous et POISON (3 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.8).ok) addEff(x, 'scandal', 3); }), a: ['storm', { c: ['#9cff57', '#5a2a7a'] }] },
        { n: 'Trois têtes', d: 'Récupère 5% de PV à chaque début de tour.' },
        { onTurn: u => heal(u, 0.05) }
      ),
      mkBoss('boss_archonte_cieux', 'Séraphon, Archonte Brisé', 'Boss des Cieux Brisés', 'lumiere', 'Combattant', 2260, 144, 54, 120,
        { k: 'human', arm: 1, wing: 'crystal', c: '#f4ecd8', c2: '#ffd166', c3: '#ffffff', eye: '#ffd166', glow: 1, size: 1.40 },
        { n: 'Lance du jugement', t: 'enemy', d: '115% de dégâts.', f: (u, t) => hit(u, t, 1.15), a: ['beam', { c: ['#ffd166', '#ffffff'] }] },
        { n: 'Pluie de plumes d’or', cd: 3, t: 'allEnemies', d: '130% de dégâts à tous et ATQ− (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.3).ok) addEff(x, 'offDown', 2); }), a: ['aoeRain', { c: ['#ffd166', '#f4ecd8'] }] },
        { n: 'Bouclier séraphique', cd: 4, t: 'allAllies', d: 'Soigne ses alliés de 18% et Protection 20%.', f: u => allies(u).forEach(a => { heal(a, 0.18); shield(a, 0.2); }), a: ['bless', { c: ['#ffd166', '#ffffff'] }] },
        { n: 'Supernova céleste', t: 'allEnemies', d: '185% de dégâts à tous et DÉF− (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.85).ok) addEff(x, 'defDown', 2); }), a: ['nova', { c: ['#ffd166', '#ffffff'] }] },
        { n: 'Auréole brisée', d: 'Gagne +15% de jauge au début de son tour.' },
        { onTurn: u => { if (tm) tm(u, 15); } }
      ),
      mkBoss('boss_chevalier_neant', 'Valkor, Roi des Catacombes', 'Boss de la Citadelle', 'ombre', 'Assassin', 2300, 148, 56, 114,
        { k: 'human', arm: 1, c: '#181224', c2: '#ff2a7a', c3: '#b066ff', eye: '#ff2a7a', glow: 1, size: 1.40 },
        { n: 'Fendoir du néant', t: 'enemy', d: '115% de dégâts.', f: (u, t) => hit(u, t, 1.15), a: ['claw', { c: ['#ff2a7a', '#b066ff'] }] },
        { n: 'Brèche dimensionnelle', cd: 3, t: 'allEnemies', d: '135% de dégâts à tous et DÉF− (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.35).ok) addEff(x, 'defDown', 2); }), a: ['storm', { c: ['#ff2a7a', '#181224'] }] },
        { n: 'Charge d’obsidienne', cd: 4, t: 'enemy', d: '210% de dégâts et −30% de jauge.', f: (u, t) => { if (hit(u, t, 2.1).ok && tm) tm(t, -30); }, a: ['charge', { c: ['#ff2a7a', '#b066ff'] }] },
        { n: 'Effondrement cosmique', t: 'allEnemies', d: '190% de dégâts à tous.', f: u => foes(u).forEach(x => hit(u, x, 1.9)), a: ['nova', { c: ['#ff2a7a', '#b066ff'] }] },
        { n: 'Lame stellaire', d: 'Gagne ATQ+ (2 tours) quand un allié tombe.' },
        { onAllyDeath: u => addEff(u, 'offUp', 2) }
      ),
      mkBoss('boss_reine_araignee', 'Arachnia, Matriarche Cristal', 'Boss des Grottes', 'ombre', 'Contrôle', 2240, 138, 52, 122,
        { k: 'beast', c: '#241834', c2: '#c77dff', c3: '#ff2a55', eye: '#ff2a55', glow: 1, size: 1.38 },
        { n: 'Morsure paralysante', t: 'enemy', d: '110% de dégâts et POISON (2 tours).', f: (u, t) => { if (hit(u, t, 1.1).ok) addEff(t, 'scandal', 2); }, a: ['bite', { c: ['#c77dff', '#ff2a55'] }] },
        { n: 'Toile de cristal', cd: 3, t: 'allEnemies', d: '120% de dégâts à tous et −25% de jauge.', f: u => foes(u).forEach(x => { if (hit(u, x, 1.2).ok && tm) tm(x, -25); }), a: ['aoeRain', { c: ['#c77dff', '#241834'] }] },
        { n: 'Essaim d’araignées', cd: 4, t: 'enemy', d: '180% de dégâts et ÉTOURDI (1 tour).', f: (u, t) => { if (hit(u, t, 1.8).ok) addEff(t, 'stun', 1); }, a: ['devour', { c: ['#ff2a55', '#c77dff'] }] },
        { n: 'Cocon éternel', t: 'allEnemies', d: '175% de dégâts à tous, POISON et DÉF− (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.75).ok) { addEff(x, 'scandal', 2); addEff(x, 'defDown', 2); } }), a: ['nova', { c: ['#c77dff', '#ff2a55'] }] },
        { n: 'Carapace d’améthyste', d: 'Gagne une Protection de 10% à chaque début de tour.' },
        { onTurn: u => shield(u, 0.10) }
      ),
      mkBoss('boss_colosse_obsidienne', 'Tecton, Colosse de Magma', 'Boss Tectonique', 'feu', 'Rempart', 2550, 136, 66, 86,
        { k: 'human', golem: 1, c: '#1c181e', c2: '#ff6a1a', c3: '#ffe066', eye: '#ffe066', glow: 1, size: 1.46 },
        { n: 'Poing météore', t: 'enemy', d: '115% de dégâts.', f: (u, t) => hit(u, t, 1.15), a: ['meteor', { c: ['#ff6a1a', '#ffe066'] }] },
        { n: 'Faille de lave', cd: 3, t: 'allEnemies', d: '130% de dégâts à tous et BRÛLURE (2 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.3).ok) addEff(x, 'burn', 2); }), a: ['quake', { c: ['#ff6a1a', '#1c181e'] }] },
        { n: 'Armure de basalte', cd: 4, t: 'self', d: 'PROVOC, DÉF+ (2 tours) et Protection 30%.', f: u => { addEff(u, 'taunt', 2); addEff(u, 'defUp', 2); shield(u, 0.3); }, a: ['aura', { c: ['#ff6a1a', '#ffe066'] }] },
        { n: 'Fin tectonique', t: 'allEnemies', d: '190% de dégâts à tous et BRÛLURE (3 tours).', f: u => foes(u).forEach(x => { if (hit(u, x, 1.9).ok) addEff(x, 'burn', 3); }), a: ['nova', { c: ['#ff6a1a', '#ffe066'] }] },
        { n: 'Cœur en fusion', d: 'Gagne une Protection de 12% au début de chaque tour.' },
        { onTurn: u => shield(u, 0.12) }
      )
    ];

    mobs.concat(bosses).forEach(c => { if (!R.some(x => x.id === c.id)) R.push(c); });

    // Intégration dans les pools de mobs de la Campagne (CRE) par biome
    if (Array.isArray(CRE)) {
      if (CRE[0]) CRE[0].push('hist_scorpion_ambre', 'hist_automate_airain');                       // Volcan / Feu
      if (CRE[1]) CRE[1].push('hist_spectre_givre', 'hist_harfang_astral', 'hist_noye_lanterne', 'hist_crabe_cuirasse'); // Glace / Eau
      if (CRE[2]) CRE[2].push('hist_mante_ronces', 'hist_myconide_spores');                         // Forêt / Nature
      if (CRE[3]) CRE[3].push('hist_momie_soleil');                                                 // Cieux / Lumière
      if (CRE[4]) CRE[4].push('hist_gargouille_astrale', 'hist_faucheur_voile', 'hist_oeil_abime'); // Nuit / Ombre
    }

    // Intégration des 12 nouveaux BOSS multi-attaques dans les élites/boss de Campagne (ELI) !
    if (Array.isArray(ELI)) {
      if (ELI[0]) ELI[0].push('boss_forgeur_cendres', 'boss_colosse_obsidienne');                   // Volcan / Feu
      if (ELI[1]) ELI[1].push('boss_wendigo_glace', 'boss_leviathan_abysse');                       // Glace / Eau
      if (ELI[2]) ELI[2].push('boss_treant_ancien', 'boss_hydre_marais');                           // Forêt / Nature
      if (ELI[3]) ELI[3].push('boss_pharaon_solaire', 'boss_archonte_cieux');                       // Cieux / Lumière
      if (ELI[4]) ELI[4].push('boss_sire_baillon', 'boss_chevalier_neant', 'boss_reine_araignee', 'boss_sourdine'); // Nuit / Ombre
    }
  }

  window.HistoireBossPack = {
    MOB_IDS,
    BOSS_IDS,
    ALL_IDS: MOB_IDS.concat(BOSS_IDS),
    CHAPITRES,
    register
  };
})();
