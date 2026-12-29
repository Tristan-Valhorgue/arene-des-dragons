/* Arène des Dragons — Rework Endgame du Donjon (v164).
   - 10 Boss 100 % EXCLUSIFS au Donjon (apparaissent pour la première fois ici, jamais vus en Campagne/Histoire).
   - Boss beaucoup plus rapides (VIT 150–190 + accélération par phase).
   - 3 Phases par Boss (100 % -> 65 % -> 30 % PV) débloquant progressivement 5 capacités tactiques variées
     (spawns d'alliés 3D, charges interruptibles, postures de riposte, marques, vols de buffs, combos, tempo).
   - Endroit le plus dur du jeu : chaque palier (5, 10, 15, 20, 25, 30) augmente fortement en puissance
     et octroie des récompenses massives (or, gemmes, perles, médailles, acier, craft, Coffres d'or & Légendaires). */
(function () {
  'use strict';
  let EV = null;
  const _ = c => EV(c);

  /* ==================== 10 BOSS 100 % EXCLUSIFS AU DONJON (ENREGISTRÉS DANS R) ==================== */
  function buildExclusiveBosses() {
    const hit = _('hit'), foes = _('foes'), addEff = _('addEff'), heal = _('heal'), dispel = _('dispel'), tm = _('tm');
    const ao = (m, eff, n) => (u) => foes(u).forEach(x => { if (hit(u, x, m).ok && eff) addEff(x, eff, n || 2); });
    const st = (m, eff, n) => (u, t) => { if (hit(u, t, m).ok && eff) addEff(t, eff, n || 2); };
    return [
      {
        id: 'dj_valkor', name: 'Valkor, Roi des Catacombes', role: 'Nécromancien · Boss Donjon', el: 'ombre', rar: 'L', npc: 1, djOnly: 1,
        hp: 1380, atk: 136, def: 52, spd: 192, crit: 0.18, evade: 0.06,
        look: { c: '#1f162b', c2: '#d4af37', c3: '#c084fc', wc: '#180c24', eye: '#ffd166', horn: 'bone', wing: 'bat', tip: 'spade', spk: 'cone', size: 1.24, neck: 1.15, tailL: 1.25, glow: 1 },
        basic:   { n: 'Trait Nécrotique', t: 'enemy', f: (u, t) => { if (hit(u, t, 1.15).ok) { addEff(t, 'defDown', 2); addEff(t, 'scandal', 2); } }, a: ['proj', { c: ['#c084fc', '#ffd166'] }], d: 'Magie nécrotique : 115 % dégâts + DÉF− & Poison.' },
        special: { n: 'Fauche Latérale', t: 'allEnemies', cd: 2, f: (u) => { foes(u).forEach(x => { if (hit(u, x, 1.05).ok) { addEff(x, 'defDown', 2); tm(x, -25); } }); }, a: ['aoeWave', { c: '#a855f7' }], d: 'Grand coup latéral de hallebarde sur toute l’équipe + DÉF− & −25 % jauge.' },
        ult:     { n: 'Décret du Phylactère', t: 'allEnemies', f: (u) => {
          const G = _('G');
          const minions = G ? G.units.filter(x => x.team === 1 && !x.dead && x !== u) : [];
          const mul = 1.55 + Math.min(4, minions.length) * 0.20;
          foes(u).forEach(x => { if (hit(u, x, mul).ok) { addEff(x, 'scandal', 2); addEff(x, 'defDown', 2); } });
          heal(u, 0.15);
          minions.forEach(m => { m.tm = 100; });
        }, a: ['devour', { c: ['#a855f7', '#ffd166'] }], d: 'Explosion du phylactère (155 % + 20 %/sbire), soin 15 %, +100 % jauge aux squelettes.' },
        passive: { n: 'Roi Nécromancien', d: 'Entouré de 3–4 squelettes · Réanime les morts (alliés ou tes dragons !) · Portail & Fauche.' }
      },
      {
        id: 'dj_glaciaris', name: 'Glaciaris, Sentinelle du Puits', role: 'Boss exclusif · Donjon', el: 'eau', rar: 'L', npc: 1, djOnly: 1,
        hp: 1460, atk: 130, def: 60, spd: 196, crit: 0.16, evade: 0.08,
        look: { c: '#163554', c2: '#93e5ff', c3: '#e0f7ff', wc: '#0e2842', eye: '#38bdf8', horn: 'crystal', wing: 'crystal', tip: 'crystal', spk: 'crystal', size: 1.28, bulk: 1.18, tailL: 1.2, glow: 1 },
        basic:   { n: 'Épieu de Givre', t: 'enemy', f: (u, t) => { if (hit(u, t, 1.08).ok) tm(t, -20); }, a: ['proj', { c: ['#38bdf8', '#ffffff'] }], d: '108 % de dégâts et −20 % jauge.' },
        special: { n: 'Blizzard Scellé', t: 'allEnemies', cd: 2, f: ao(0.82, 'offDown', 2), a: ['storm', { c: ['#60a5fa', '#e0f7ff'] }], d: 'Tempête glaciale ATQ−.' },
        ult:     { n: 'Zéro Absolu', t: 'allEnemies', f: (u) => foes(u).forEach(x => { if (hit(u, x, 1.38).ok) { tm(x, -30); if (_('RND')() < 0.4) addEff(x, 'stun', 1); } }), a: ['storm', { c: ['#93e5ff', '#38bdf8'] }], d: 'Gel profond de la salle.' },
        passive: { n: 'Cœur de Glace', d: 'Hiver éternel sur le Nord · 3 Phases · 5 capacités.' }
      },
      {
        id: 'dj_malefor', name: 'Inquisiteur Maléfor', role: 'Boss exclusif · Donjon', el: 'lumiere', rar: 'L', npc: 1, djOnly: 1,
        hp: 1420, atk: 144, def: 56, spd: 202, crit: 0.22, evade: 0.08,
        look: { c: '#261e34', c2: '#ffd166', c3: '#fff5cc', wc: '#3d2c14', eye: '#fde047', horn: 'curved', wing: 'big', tip: 'blade', spk: 'ridge', size: 1.26, neck: 1.15, metal: 1, glow: 1 },
        basic:   { n: 'Lame d’Inquisition', t: 'enemy', f: (u, t) => { dispel(t); hit(u, t, 1.15); }, a: ['charge', { c: ['#ffd166', '#ffffff'] }], d: 'Disperse 1 buff et 115 % de dégâts.' },
        special: { n: 'Verdict d’Or', t: 'allEnemies', cd: 2, f: ao(0.88, 'defDown', 2), a: ['beam', { c: ['#ffd166', '#f59e0b'] }], d: 'Sentence lumineuse DÉF−.' },
        ult:     { n: 'Jugement Suprême', t: 'allEnemies', f: ao(1.5, 'offDown', 2), a: ['storm', { c: ['#fde047', '#ffd166'] }], d: 'Explosion solaire purificatrice.' },
        passive: { n: 'Serment de Fer', d: 'Maître des geôliers et des cages · 3 Phases · 5 capacités.' }
      },
      {
        id: 'dj_thalassor', name: 'Thalassor, Hydre des Profondeurs', role: 'Boss de Palier · Donjon', el: 'eau', rar: 'L', npc: 1, djOnly: 1,
        hp: 1520, atk: 146, def: 54, spd: 204, crit: 0.20, evade: 0.10,
        look: { c: '#0b2b40', c2: '#2dd4bf', c3: '#38bdf8', wc: '#071e30', eye: '#5eead4', horn: 'fin', wing: 'fin', tip: 'fin', spk: 'fin', size: 1.35, neck: 1.3, tailL: 1.4, glow: 1 },
        basic:   { n: 'Morsure Abyssale', t: 'enemy', f: st(1.0, 'defDown', 2), a: ['bite', { c: ['#2dd4bf', '#38bdf8'] }], d: '100 % de dégâts et DÉF−.' },
        special: { n: 'Maelström', t: 'allEnemies', cd: 2, f: (u) => foes(u).forEach(x => { dispel(x); if (hit(u, x, 0.72).ok) addEff(x, 'defDown', 2); }), a: ['storm', { c: ['#0ea5e9', '#2dd4bf'] }], d: 'Tourbillon purge-buffs.' },
        ult:     { n: 'Tsunami des Catacombes', t: 'allEnemies', f: ao(1.15, 'offDown', 2), a: ['storm', { c: ['#38bdf8', '#0284c7'] }], d: 'Raz-de-marée total.' },
        passive: { n: 'Hydre à 3 Têtes', d: 'Ses 3 têtes PROVOQUENT et repoussent au tour suivant. Tue le Corps pour vaincre Thalassor !' }
      },
      {
        id: 'dj_thalassor_tete', name: 'Tête de Thalassor', role: 'Tête d’Hydre · Provocation', el: 'eau', rar: 'E', npc: 1, mob: 1, x: 1, djOnly: 1,
        hp: 460, atk: 88, def: 32, spd: 138, crit: 0.12, evade: 0.04,
        look: { c: '#0d3b54', c2: '#2dd4bf', c3: '#7dd3fc', wc: '#072233', eye: '#5eead4', horn: 'fin', wing: 'none', tip: 'fin', spk: 'fin', size: 0.72, neck: 1.55, tailL: 0.5, glow: 1 },
        basic:   { n: 'Croc Marin', t: 'enemy', f: st(0.85, 'defDown', 1), a: ['bite', { c: ['#2dd4bf', '#38bdf8'] }], d: 'Morsure rapide et DÉF−.' },
        special: { n: 'Crachat Salin', t: 'enemy', cd: 2, f: st(1.0, 'offDown', 2), a: ['spit', { c: ['#38bdf8', '#2dd4bf'] }], d: 'Jet salin ATQ−.' },
        ult:     { n: 'Gueule Béante', t: 'enemy', f: (u, t) => { addEff(u, 'taunt', 4); hit(u, t, 1.1); }, a: ['bite', { c: ['#5eead4', '#0284c7'] }], d: 'Renforce PROVOCATION et mord.' },
        passive: { n: 'Provocation d’Hydre', d: 'Commence avec PROVOCATION. Repousse au tour suivant de Thalassor !' },
        onStart: u => { addEff(u, 'taunt', 9); }
      },
      {
        id: 'dj_mycora', name: 'Mycora, Reine des Spores', role: 'Boss exclusif · Donjon', el: 'nature', rar: 'L', npc: 1, djOnly: 1,
        hp: 1400, atk: 138, def: 50, spd: 200, crit: 0.18, evade: 0.12,
        look: { c: '#153824', c2: '#84cc16', c3: '#c084fc', wc: '#1b472d', eye: '#a3e635', horn: 'branch', wing: 'leaf', tip: 'leaf', spk: 'thorn', size: 1.24, neck: 1.15, tailL: 1.3, glow: 1 },
        basic:   { n: 'Dard Mycélien', t: 'enemy', f: st(1.1, 'scandal', 2), a: ['proj', { c: ['#4ade80', '#a3e635'] }], d: 'Piqûre venimeuse.' },
        special: { n: 'Nuage de Spores', t: 'allEnemies', cd: 2, f: ao(0.8, 'scandal', 2), a: ['storm', { c: ['#22c55e', '#a3e635'] }], d: 'Empoisonne toute l’équipe.' },
        ult:     { n: 'Éclosion Toxique', t: 'allEnemies', f: ao(1.45, 'scandal', 3), a: ['devour', { c: ['#84cc16', '#c084fc'] }], d: 'Détonation fongique.' },
        passive: { n: 'Reine Vénéneuse', d: 'Peste fongique du Marais · 3 Phases · 5 capacités.' }
      },
      {
        id: 'dj_vulkrag', name: 'Vulkrag, Seigneur de l’Enclume', role: 'Boss de Palier · Donjon', el: 'feu', rar: 'L', npc: 1, djOnly: 1,
        hp: 1540, atk: 152, def: 58, spd: 208, crit: 0.22, evade: 0.06,
        look: { c: '#220e0c', c2: '#ff6a2a', c3: '#fde047', wc: '#3a1408', eye: '#fbbf24', horn: 'curved', wing: 'bat', tip: 'club', spk: 'rock', size: 1.36, bulk: 1.24, tailL: 1.2, metal: 1, glow: 1 },
        basic:   { n: 'Marteau de Magma', t: 'enemy', f: st(1.2, 'burn', 2), a: ['charge', { c: ['#ff6a2a', '#fde047'] }], d: 'Coup incandescent.' },
        special: { n: 'Forge en Fusion', t: 'allEnemies', cd: 2, f: ao(0.92, 'burn', 2), a: ['storm', { c: ['#ef4444', '#ff6a2a'] }], d: 'Vague de lave.' },
        ult:     { n: 'Cataclysme de l’Enclume', t: 'allEnemies', f: ao(1.62, 'burn', 3), a: ['storm', { c: ['#ff7a3a', '#fde047'] }], d: 'Éruption dévastatrice.' },
        passive: { n: 'Seigneur des Forges', d: 'Sa folie gagne les forges · 3 Phases · 5 capacités.' }
      },
      {
        id: 'dj_chronovex', name: 'Chronovex, Maître des Sabliers', role: 'Boss exclusif · Donjon', el: 'lumiere', rar: 'L', npc: 1, djOnly: 1,
        hp: 1200, atk: 134, def: 52, spd: 200, crit: 0.24, evade: 0.12,   // v321 : un peu moins fort (demande de Tristan ; avant : 1440 / 146 / 218), mesures dans le journal
       
        look: { c: '#191438', c2: '#818cf8', c3: '#fde047', wc: '#27205c', eye: '#fde047', horn: 'crystal', wing: 'big', tip: 'star', spk: 'crystal', size: 1.26, neck: 1.22, tailL: 1.3, glow: 1 },
        basic:   { n: 'Éclat Chronal', t: 'enemy', f: (u, t) => { if (hit(u, t, 1.12).ok) tm(t, -8); }, a: ['proj', { c: ['#818cf8', '#fde047'] }], d: 'Projectile temporel −8 % jauge.' },
        special: { n: 'Distorsion', t: 'allEnemies', cd: 2, f: (u) => foes(u).forEach(x => { if (hit(u, x, 0.86).ok) { tm(x, -8); addEff(x, 'offDown', 2); } }), a: ['storm', { c: ['#6366f1', '#fde047'] }], d: 'Ralentit et affaiblit.' },
        ult:     { n: 'Paradoxe Astral', t: 'allEnemies', f: ao(1.52, 'defDown', 2), a: ['beam', { c: ['#818cf8', '#ffffff'] }], d: 'Rayon hors du temps.' },
        passive: { n: 'Maître du Temps', d: 'Il plie le temps et vole des tours · 3 Phases · 5 capacités.' }
      },
      {
        id: 'dj_nyxaroth', name: 'Nyxaroth, Dévoreur d’Âmes', role: 'Boss de Palier · Donjon', el: 'ombre', rar: 'L', npc: 1, djOnly: 1,
        hp: 1560, atk: 154, def: 56, spd: 214, crit: 0.24, evade: 0.12,
        look: { c: '#120620', c2: '#c084fc', c3: '#f43f5e', wc: '#1e0a36', eye: '#f43f5e', horn: 'curved', wing: 'big', tip: 'spade', spk: 'cone', size: 1.36, neck: 1.25, tailL: 1.35, glow: 1 },
        basic:   { n: 'Faux du Néant', t: 'enemy', f: st(1.2, 'scandal', 2), a: ['bite', { c: ['#c084fc', '#f43f5e'] }], d: 'Entaille spectrale.' },
        special: { n: 'Moisson Noire', t: 'allEnemies', cd: 2, f: ao(0.94, 'defDown', 2), a: ['devour', { c: ['#a855f7', '#f43f5e'] }], d: 'Fauche toute l’équipe.' },
        ult:     { n: 'Éclipse Dévoreuse', t: 'allEnemies', f: (u) => { foes(u).forEach(x => { if (hit(u, x, 1.65).ok) addEff(x, 'offDown', 2); }); heal(u, 0.15); }, a: ['devour', { c: ['#9333ea', '#ff3a6a'] }], d: 'Dévore l’énergie vitale.' },
        passive: { n: 'Assassin Spectral', d: 'Dévore les âmes du Puits · 3 Phases · 5 capacités.' }
      },
      {
        id: 'dj_sylvanok', name: 'Sylvanok, Cœur Maudit', role: 'Boss de Palier · Donjon', el: 'nature', rar: 'L', npc: 1, djOnly: 1,
        hp: 1580, atk: 150, def: 60, spd: 212, crit: 0.20, evade: 0.10,
        look: { c: '#102418', c2: '#22c55e', c3: '#a855f7', wc: '#163822', eye: '#c084fc', horn: 'branch', wing: 'leaf', tip: 'thorn', spk: 'thorn', size: 1.36, bulk: 1.2, tailL: 1.3, glow: 1 },
        basic:   { n: 'Racine Broyeuse', t: 'enemy', f: st(1.18, 'scandal', 2), a: ['charge', { c: ['#22c55e', '#a855f7'] }], d: 'Coup de racine corrompue.' },
        special: { n: 'Forêt Étouffante', t: 'allEnemies', cd: 2, f: ao(0.92, 'scandal', 2), a: ['storm', { c: ['#16a34a', '#a855f7'] }], d: 'Enserre l’équipe.' },
        ult:     { n: 'Floraison Abyssale', t: 'allEnemies', f: (u) => { foes(u).forEach(x => { if (hit(u, x, 1.6).ok) addEff(x, 'defDown', 2); }); heal(u, 0.14); }, a: ['storm', { c: ['#4ade80', '#a855f7'] }], d: 'Explosion de ronces.' },
        passive: { n: 'Cœur de l’Abîme', d: 'Parasite des forêts corrompues · 3 Phases · 5 capacités.' }
      },
      {
        id: 'dj_abysmalis', name: 'Abysmalis, Empereur de l’Abîme', role: 'Boss Ultime · Donjon', el: 'ombre', rar: 'L', npc: 1, djOnly: 1,
        hp: 1650, atk: 162, def: 64, spd: 226, crit: 0.28, evade: 0.14,
        look: { c: '#0d0416', c2: '#ff3a6a', c3: '#ffd166', wc: '#240826', eye: '#ffd166', horn: 'curved', wing: 'big', tip: 'star', spk: 'crystal', size: 1.44, neck: 1.3, tailL: 1.45, metal: 1, glow: 1 },
        basic:   { n: 'Griffe Impériale', t: 'enemy', f: (u, t) => { dispel(t); if (hit(u, t, 1.25).ok) addEff(t, 'defDown', 2); }, a: ['bite', { c: ['#ff3a6a', '#ffd166'] }], d: 'Frappe souveraine purge-buff.' },
        special: { n: 'Décret de l’Abîme', t: 'allEnemies', cd: 2, f: ao(1.0, 'defDown', 2), a: ['devour', { c: ['#ff3a6a', '#a855f7'] }], d: 'Brise les rangs.' },
        ult:     { n: 'Fin des Étoiles', t: 'allEnemies', f: (u) => { foes(u).forEach(x => { if (hit(u, x, 1.8).ok) { addEff(x, 'offDown', 2); addEff(x, 'defDown', 2); } }); heal(u, 0.16); }, a: ['devour', { c: ['#ff3a6a', '#ffd166'] }], d: 'Cataclysme ultime de l’Empereur.' },
        passive: { n: 'Empereur Suprême', d: 'Chasseur humain devenu dragon, scellé par les Cinq Fondateurs il y a mille ans · 3 phases · 5 capacités.' }
      }
    ];
  }
  let EXCL_BOSSES = [];

  /* Ordre propre et progressif des 10 Boss uniques :
     - Étages  1–10 : Tier I   (les 10 Boss différents, de Valkor à Abysmalis)
     - Étages 11–20 : Tier II  (les 10 mêmes Boss en version Tier II · Éveillés)
     - Étages 21–30 : Tier III (les 10 mêmes Boss en version Tier III · Cauchemar) */
  const TEN_BOSSES = [
    'dj_valkor',    // 1. Roi-Liche Nécromancien
    'dj_glaciaris', // 2. Scolopendre de Glace
    'dj_mycora',    // 3. Reine Araignée-Fongique
    'dj_malefor',   // 4. Maître Épéiste Gothique
    'dj_thalassor', // 5. Hydre Marine à 3 Têtes
    'dj_vulkrag',   // 6. Titan Forgeron de Magma
    'dj_chronovex', // 7. Archonte Horloger du Temps
    'dj_nyxaroth',  // 8. Assassin Spectral du Néant
    'dj_sylvanok',  // 9. Tréant Corrompu Géant
    'dj_abysmalis'  // 10. Empereur Dragonoïde Suprême
  ];
  const FLOOR_BOSS = [...TEN_BOSSES, ...TEN_BOSSES, ...TEN_BOSSES];
  const TIER_LABELS = ['', 'Tier I', 'Tier II · Éveillé', 'Tier III · Cauchemar'];

  const FLOOR_GUARDS = [
    ['squelette', 'chauvesouris', 'sorciere'], ['givreux', 'loup', 'harpon'], ['cobra', 'moussu', 'sorciere'],
    ['chevalier', 'pretresse', 'lancier'], ['harpon', 'crocodile', 'forban'], ['cobra', 'assassin', 'chauvesouris'],
    ['squelette', 'necro', 'assassin'], ['mage', 'sentinelle', 'aigle'], ['givreux', 'ours', 'troll'],
    ['sentinelle', 'necro', 'panthere']
  ];

  /* ==================== 5 CAPACITÉS PROGRESSIVES PAR BOSS (3 PHASES : 2 -> 4 -> 5 CAPACITÉS !) ==================== */
  const SKILL_POOL = {
    summon:        { k: 'summon',        n: 'Appel des Gardes',         d: 'Invoque 2 renforts qui protègent le Boss.' },
    necroRevive:   { k: 'necroRevive',   n: 'Nécromancie Souveraine',   d: 'Fait renaître les morts : réanime ses squelettes OU tes dragons tombés dans son camp !' },
    portalSpawn:   { k: 'portalSpawn',   n: 'Portail des Catacombes',   d: 'Ouvre un portail nécrotique et invoque de nouveaux squelettes (jusqu’à 4).' },
    halberdSweep:  { k: 'halberdSweep',  n: 'Fauche Latérale',          d: 'Coup de hallebarde latéral sur 180° frappant toute l’équipe + DÉF−.' },
    iceReflect:    { k: 'iceReflect',    n: 'Carapace Réfléchissante',  d: 'Bouclier de givre : renvoie les dégâts et ralentit tant qu’il n’est pas brisé !' },
    sporeEggs:     { k: 'sporeEggs',     n: 'Ponte de Spores',          d: 'Invoque des bourgeons toxiques : détruis-les avant qu’ils n’explosent et la soignent !' },
    duelLock:      { k: 'duelLock',      n: 'Duel d’Inquisition',       d: 'Défie ton dragon le plus fort : les autres qui frappent Maléfor subissent une parade-riposte !' },
    hydraTriple:   { k: 'hydraTriple',   n: 'Triple Morsure',           d: 'Les 3 têtes frappent 3 dragons ; régénère 10 % PV si elle n’est ni brûlée ni empoisonnée !' },
    lavaAura:      { k: 'lavaAura',      n: 'Sol en Fusion',            d: 'Embrase toute la salle : chaque attaque contre Vulkrag brûle l’attaquant pendant 1 tour !' },
    timeRewind:    { k: 'timeRewind',    n: 'Rembobinage Temporel',     d: 'Remonte ses PV de +4 % et vole 15 % de jauge de tour à ton équipe !' },
    shadowVeil:    { k: 'shadowVeil',    n: 'Voile d’Assassin',         d: 'Furtivité + riposte mortelle pendant 1 tour et pose une Marque d’Exécution !' },
    rootLink:      { k: 'rootLink',      n: 'Racines Parasites',        d: 'Enserre 2 dragons de ronces maudites, draine 10 % de leurs PV et soigne Sylvanok !' },
    imperialBlades:{ k: 'imperialBlades',n: 'Jugement des 4 Lames',     d: '4 frappes impériales perforant les boucliers + brise-défense !' },
    mark:          { k: 'mark',          n: 'Marque d’Exécution',       d: 'Marque un dragon : exécution au tour suivant si non protégé.' },
    tempo:         { k: 'tempo',         n: 'Accélération Fatale',      d: 'Retire 45 % jauge aux plus rapides et accélère les ennemis.' },
    freeze:        { k: 'freeze',        n: 'Prison de Givre',          d: 'Gèle ton dragon le plus rapide et repousse la jauge.' },
    counter:       { k: 'counter',       n: 'Posture de Riposte',       d: 'Contre-attaque pendant 1 tour si frappé directement.' },
    charge:        { k: 'charge',        n: 'Charge Interruptible',     d: 'Lève un Bouclier : brise-le avant son tour pour l’étourdir !' },
    steal:         { k: 'steal',         n: 'Vol & Sabotage',           d: 'Vole 2 buffs, draine 30 énergie et retarde les spéciales.' },
    comboA:        { k: 'comboA',        n: 'Fléau de Salle',           d: 'Pose Poison & Brûlure sur 3 dragons.' },
    comboB:        { k: 'comboB',        n: 'Détonation Totale',        d: 'Fait exploser tous les statuts actifs + étourdissement.' },
    drain:         { k: 'drain',         n: 'Siphon d’Âmes',            d: 'Absorbe la vie des sbires ou draine l’équipe pour se soigner.' },
    dispel:        { k: 'dispel',        n: 'Brise-Rempart',            d: 'Détruit tous les boucliers alliés, purge les buffs et pose DÉF−.' },
    frenzy:        { k: 'frenzy',        n: 'Cataclysme Final',         d: 'Double action rapide + onde de choc imparable (Phase III).' }
  };

  const BOSS_KITS = {
    dj_valkor:    { col: '#c084fc', rule: 'Nécromancien des Cryptes', summons: ['squelette', 'squelette', 'necro', 'assassin'], maxAdds: 4, s: ['necroRevive', 'portalSpawn', 'halberdSweep', 'drain', 'frenzy'] },
    dj_glaciaris: { col: '#38bdf8', rule: 'Carapace de Givre',        summons: ['givreux', 'loup'],                             maxAdds: 2, s: ['iceReflect', 'freeze', 'tempo', 'charge', 'dispel'] },
    dj_mycora:    { col: '#4ade80', rule: 'Essaim Fongique',          summons: ['moussu', 'cobra'],                             maxAdds: 2, s: ['sporeEggs', 'comboA', 'comboB', 'drain', 'steal'] },
    dj_malefor:   { col: '#ffd166', rule: 'Duel d’Inquisition',       summons: ['chevalier', 'pretresse'],                      maxAdds: 2, s: ['duelLock', 'steal', 'charge', 'counter', 'dispel'] },
    dj_thalassor: { col: '#2dd4bf', rule: 'Hydre à 3 Têtes',          summons: ['harpon', 'crocodile'],                         maxAdds: 2, s: ['hydraTriple', 'summon', 'dispel', 'charge', 'frenzy'] },
    dj_vulkrag:   { col: '#ff6a2a', rule: 'Fournaise en Fusion',      summons: ['salamandre', 'golem'],                         maxAdds: 2, s: ['lavaAura', 'dispel', 'counter', 'charge', 'frenzy'] },
    dj_chronovex: { col: '#818cf8', rule: 'Rembobinage Temporel',     summons: ['mage', 'sentinelle'],                          maxAdds: 2, s: ['timeRewind', 'tempo', 'steal', 'freeze', 'frenzy'] },
    dj_nyxaroth:  { col: '#a855f7', rule: 'Assassin du Néant',        summons: ['assassin', 'necro'],                           maxAdds: 2, s: ['shadowVeil', 'mark', 'steal', 'charge', 'drain'] },
    dj_sylvanok:  { col: '#22c55e', rule: 'Racines Parasites',        summons: ['moussu', 'pretresse'],                         maxAdds: 2, s: ['rootLink', 'summon', 'comboA', 'charge', 'comboB'] },
    dj_abysmalis: { col: '#ff3a6a', rule: 'Empereur des 4 Lames',     summons: ['sentinelle', 'necro'],                         maxAdds: 3, s: ['imperialBlades', 'summon', 'counter', 'charge', 'frenzy'] }
  };

  function registerBosses() {
    try {
      const R = _('R');
      if (!Array.isArray(R)) return;
      EXCL_BOSSES = buildExclusiveBosses();
      EXCL_BOSSES.forEach(b => {
        b.x = 1; b.npc = 1; b.djOnly = 1; // Jamais tirables dans les coffres, boutique d'éclats ou campagne !
        if (!R.some(x => x.id === b.id)) R.push(b);
      });
      // Nettoie les éventuels éclats / déblocages accidentels de boss dj_* déjà dans la sauvegarde
      const SV = _('SV');
      if (SV) {
        let dirty = 0;
        if (SV.sh) {
          Object.keys(SV.sh).forEach(k => {
            if (/^dj_/.test(k)) {
              SV.gold = (SV.gold | 0) + (SV.sh[k] | 0) * 50;
              delete SV.sh[k];
              dirty = 1;
            }
          });
        }
        if (SV.owned) {
          Object.keys(SV.owned).forEach(k => {
            if (/^dj_/.test(k)) { delete SV.owned[k]; dirty = 1; }
          });
        }
        if (Array.isArray(SV.team) && SV.team.some(k => /^dj_/.test(k))) {
          SV.team = SV.team.filter(k => !/^dj_/.test(k));
          dirty = 1;
        }
        if (dirty) try { _('save')(); } catch (e) { }
      }
    } catch (e) { console.warn('DonjonBosses register:', e); }
  }

  /* ==================== COURBE DE PUISSANCE ENDGAME (CHAQUE PALIER MONTE FORTEMENT + GROSSES RÉCOMPENSES) ==================== */
  function palierIndex(f) { return Math.floor((f - 1) / 5); } // 0..5 (paliers 1-5, 6-10, 11-15, 16-20, 21-25, 26-30)

  function djDef(f) {
    f = Math.max(1, Math.min(30, f | 0));
    const pIdx = palierIndex(f);
    const isPalier = f % 5 === 0;
    const isMega = f === 10 || f === 20 || f === 30;
    const bossId = FLOOR_BOSS[f - 1] || 'dj_valkor';
    const bTpl = (_('byId') && _('byId')(bossId)) || EXCL_BOSSES[0];
    const djTier = Math.floor((f - 1) / 10) + 1; // 1 (étages 1-10), 2 (11-20), 3 (21-30)
    const tierSuffix = djTier > 1 ? ` · Tier ${djTier === 2 ? 'II' : 'III'}` : '';

    // Courbe tactique : les Boss jouent plus souvent mais ne one-shot plus 4 dragons d'un coup !
    const L = 38 + (f - 1) * 2;
    const hx = +(1.6 + f * 0.16 + pIdx * 0.45).toFixed(2);
    const ax = +(0.98 + f * 0.032 + pIdx * 0.08).toFixed(2);
    const gh = +(4.4 + f * 0.18 + pIdx * 0.6).toFixed(2);

    const gIds = FLOOR_GUARDS[(f - 1) % FLOOR_GUARDS.length];
    const wave1 = gIds.map((id, k) => ({ id: (_('byId') && _('byId')(id)) ? id : 'orque', l: Math.max(20, L - 5), k: k + 1, hx, ax }));
    const bossEntry = isPalier
      ? { id: bossId, l: L, giant: true, gh, ax, k: 99 }
      : { id: bossId, l: L, boss: true, eh: +(3.2 + pIdx * 0.35).toFixed(2), hx, ax, k: 98 };
    // Valkor combat entouré de 3 squelettes ; Thalassor combat avec ses 3 Têtes d'Hydre (PROVOC + repousse) !
    const wave2 = bossId === 'dj_valkor'
      ? [
          bossEntry,
          { id: 'squelette', l: Math.max(18, L - 6), mn: true, hx: +(hx * 0.65).toFixed(2), ax: +(ax * 0.72).toFixed(2), k: 101 },
          { id: 'squelette', l: Math.max(18, L - 6), mn: true, hx: +(hx * 0.65).toFixed(2), ax: +(ax * 0.72).toFixed(2), k: 102 },
          { id: 'squelette', l: Math.max(18, L - 5), mn: true, hx: +(hx * 0.70).toFixed(2), ax: +(ax * 0.75).toFixed(2), k: 103 }
        ]
      : bossId === 'dj_thalassor'
        ? [
            bossEntry,
            { id: 'dj_thalassor_tete', l: Math.max(20, L - 8), mn: true, hx: +(hx * 0.38).toFixed(2), ax: +(ax * 0.58).toFixed(2), k: 201 },
            { id: 'dj_thalassor_tete', l: Math.max(20, L - 8), mn: true, hx: +(hx * 0.38).toFixed(2), ax: +(ax * 0.58).toFixed(2), k: 202 },
            { id: 'dj_thalassor_tete', l: Math.max(20, L - 8), mn: true, hx: +(hx * 0.38).toFixed(2), ax: +(ax * 0.58).toFixed(2), k: 203 }
          ]
        : [bossEntry];

    // Même budget à étage égal, quelle que soit la répartition entre le chef et ses gardes.
    const stat = _('statMul'), lookup = _('byId'), base = 1 + .08 * (L - 1);
    function ajuster(groupe, pv, attaque) {
      let hp = 0, atk = 0;
      for (const x of groupe) {
        const c = lookup(x.id), m = stat(c, x.l, 0);
        hp += c.hp * m * (x.giant ? x.gh : x.boss ? x.eh : x.mn ? _('MN_HP') : 1) * (x.hx || 1);
        atk += c.atk * m * (x.giant ? 1.2 : x.boss ? 1.15 : x.mn ? .75 : 1) * x.ax;
      }
      for (const x of groupe) {
        x.hx = (x.hx || 1) * pv * base / hp;
        x.ax *= attaque * base / atk;
        if ((x.boss || x.giant) && groupe.length > 1) x.vs = 1.08;
      }
    }
    ajuster(wave1, 4300 + 145 * f, 330 + 8 * f);
    ajuster(wave2, 9200 + 470 * f, 240 + 7 * f);
    // Récompenses MASSIVES par étage + JACKPOT sur chaque palier (5, 10, 15, 20, 25, 30) !
    const palMul = isMega ? 2.6 : isPalier ? 1.85 : 1.0;
    const first = {
      gold: Math.round((850 * f + pIdx * 1200) * palMul),
      pearl: Math.round((45 + 18 * f) * palMul),
      gems: Math.round((35 + 6 * f) * palMul),
      fr: Math.round((12 + 2 * f) * (isPalier ? 1.5 : 1)),
      sim: isPalier ? 5 : 3,
      medal: Math.round((45 + 10 * f) * (isMega ? 2.5 : isPalier ? 1.8 : 1)),
      chest: isMega ? 'legende' : isPalier ? 'or' : '',
      craft: isMega ? 4 : isPalier ? 2 : 1
    };
    const again = {
      gold: Math.round(180 * f),
      pearl: Math.round(14 + 3 * f),
      gems: isPalier ? 10 : 0,
      fr: Math.round(5 + Math.floor(f / 3)),
      sim: 1,
      medal: isPalier ? 45 : 15
    };

    return {
      f, L, boss: bossId, giant: isPalier, palier: pIdx + 1, djTier,
      waves: [wave1, wave2],
      caps: [`Gardiens · ${TIER_LABELS[djTier]}`, bTpl.name + tierSuffix],
      first, again,
      tier: djTier
    };
  }

  function info(f) {
    f = Math.max(1, Math.min(30, f | 0));
    const bossId = FLOOR_BOSS[f - 1] || 'dj_valkor';
    const bObj = EXCL_BOSSES.find(x => x.id === bossId) || EXCL_BOSSES[0];
    const kit = BOSS_KITS[bossId] || BOSS_KITS.dj_valkor;
    const pal = palierIndex(f) + 1;
    const djTier = Math.floor((f - 1) / 10) + 1;
    const bossNum = ((f - 1) % 10) + 1;
    const tierSuffix = djTier > 1 ? ` (${TIER_LABELS[djTier]})` : '';
    const skills = kit.s.map(k => SKILL_POOL[k] || SKILL_POOL.summon);
    return {
      f, bossId, bossNum, djTier, title: bObj.name + tierSuffix, col: kit.col, palier: pal,
      rule: `${TIER_LABELS[djTier]} · Boss ${bossNum}/10 · ${kit.rule}`,
      ruleD: `Boss propre au Donjon, très rapide. Il a 3 phases et finit avec 5 capacités.`,
      summons: kit.summons,
      maxAdds: kit.maxAdds || 2,
      skills,
      p1: skills.slice(0, 2),
      p2: skills.slice(2, 4),
      p3: skills.slice(4, 5)
    };
  }

  /* ==================== CSS ==================== */
  function injectCSS() {
    if (document.getElementById('djr-css')) return;
    const s = document.createElement('style');
    s.id = 'djr-css';
    s.textContent = `
.djr-tags{display:flex;flex-direction:column;gap:4px;margin:7px 0 4px}
.djr-tag{padding:5px 8px;border-radius:9px;font-size:10.8px;line-height:1.3;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05)}
.djr-tag.rule{border-color:rgba(255,209,102,.5);background:rgba(255,209,102,.1)}
.djr-tag.kit{border-color:color-mix(in srgb,var(--dc,#c084fc) 55%,transparent);background:color-mix(in srgb,var(--dc,#c084fc) 10%,transparent)}
.djr-tag b{color:#ffd166;margin-right:4px}
.djr-ph{display:block;margin-top:2px;color:#eee8ff}
.djr-ph em{font-style:normal;font-weight:800;color:var(--dc,#e9d5ff)}
.djr-hud{position:fixed;bottom:calc(156px + var(--sb,0px));left:50%;transform:translateX(-50%);z-index:11;max-width:min(620px,calc(100vw - 24px));
  padding:6px 14px;border-radius:999px;background:rgba(12,7,26,.9);border:1.5px solid color-mix(in srgb,var(--dc,#ffd166) 72%,transparent);
  color:#fff6ec;font:700 11.5px/1.25 Inter,system-ui,sans-serif;pointer-events:none;box-shadow:0 6px 20px rgba(0,0,0,.55);
  display:flex;align-items:center;gap:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.djr-hud.alert{border-color:#ff5a5f;background:rgba(58,10,24,.94);box-shadow:0 0 18px rgba(255,90,95,.5)}
.djr-hud b{color:var(--dc,#ffd166);font-weight:900}
.djr-hud i{font-style:normal;padding:1px 7px;border-radius:999px;background:rgba(255,209,102,.2);color:#ffd166;font-size:10.5px;font-weight:900}
.djr-hud span{color:#e6ddfa;overflow:hidden;text-overflow:ellipsis}
html.short .djr-hud{bottom:calc(60px + var(--sb,0px));padding:3px 12px;font-size:10.5px;max-width:min(520px,calc(100vw - 110px))}
.djr-hud b{display:none}
html.short body.bh .djr-hud{bottom:calc(8px + var(--sb,0px))}
html.short .djr-bbar{top:calc(47px + var(--st,0px));left:calc(8px + var(--sl,0px));transform:none;width:min(420px,calc(100vw - 340px));padding:4px 10px 6px}
html.short .djr-btop{font-size:10.5px;margin-bottom:3px}
html.short .djr-btrack{height:9px}
html.rot .djr-hud{max-width:min(520px,calc(var(--zw) - 110px))}html.rot .djr-bbar{width:min(420px,calc(var(--zw) - 340px))}@media(min-height:780px){html.rot .djr-bbar{width:236px}html.rot .djr-btop{flex-wrap:wrap}}
html:not(.short) .djr-bbar{left:max(270px,min(50%,calc(100% - 280px - min(440px,48vw))))}
.djr-bbar{position:fixed;top:calc(54px + var(--st,0px));left:50%;transform:translateX(-50%);z-index:11;width:min(520px,calc(100vw - 24px));
  padding:7px 12px 9px;border-radius:14px;background:rgba(12,7,26,.88);border:1.5px solid color-mix(in srgb,var(--dc,#ffd166) 65%,transparent);
  box-shadow:0 8px 24px rgba(0,0,0,.6);pointer-events:none;font-family:Inter,system-ui,sans-serif}
.djr-btop{display:flex;justify-content:space-between;align-items:center;font-size:11.5px;font-weight:800;color:#fff;margin-bottom:5px}
.djr-btop em{font-style:normal;color:var(--dc,#ffd166)}
.djr-btrack{position:relative;height:12px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden;border:1px solid rgba(255,255,255,.16)}
.djr-bfill{height:100%;background:linear-gradient(90deg,var(--dc,#ff3a6a),#ffd166);transition:width .25s ease}
.djr-bsh{position:absolute;top:0;left:0;height:100%;background:rgba(125,211,252,.55);pointer-events:none}
.djr-bmk{position:absolute;top:0;bottom:0;width:2px;background:#fff;box-shadow:0 0 6px #ffd166;z-index:2}
.djr-bmk::after{content:attr(data-p);position:absolute;top:-1px;left:3px;font-size:8px;font-weight:900;color:#ffe58f;text-shadow:0 1px 2px #000}
.nini-gift-bg{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(8,4,18,.72);backdrop-filter:blur(6px);animation:niniFade .35s ease-out}
.nini-gift-card{position:relative;max-width:390px;width:calc(100vw - 32px);padding:26px 24px 22px;border-radius:22px;text-align:center;color:#fff8ec;
  background:radial-gradient(circle at 50% 0%,rgba(255,209,102,.26),rgba(20,11,42,.97) 68%);
  border:2px solid #ffd166;box-shadow:0 0 42px rgba(255,209,102,.45),0 18px 48px rgba(0,0,0,.75);
  animation:niniPop .55s cubic-bezier(.2,1.35,.35,1)}
.nini-gift-ico{font-size:58px;line-height:1;margin-bottom:6px;display:inline-block;animation:niniWink 1.4s ease-in-out infinite}
.nini-gift-amt{font:900 34px/1.1 Anton,Inter,system-ui,sans-serif;color:#ffd166;letter-spacing:.5px;text-shadow:0 3px 14px rgba(255,209,102,.55);margin:6px 0}
.nini-gift-msg{font:600 15px/1.4 Inter,system-ui,sans-serif;color:#f3e8ff;margin:8px 0 18px}
.nini-gift-btn{padding:11px 28px;border:0;border-radius:999px;cursor:pointer;font:800 14px Inter,system-ui,sans-serif;color:#1b0c2e;
  background:linear-gradient(135deg,#ffe57f,#f59e0b);box-shadow:0 6px 20px rgba(245,158,11,.45);transition:transform .15s}
.nini-gift-btn:hover{transform:scale(1.06)}
.nini-coin{position:fixed;top:-24px;font-size:22px;pointer-events:none;z-index:100000;animation:niniFall 2.4s ease-in forwards}
@keyframes niniFade{from{opacity:0}to{opacity:1}}
@keyframes niniPop{0%{opacity:0;transform:scale(.55) translateY(24px)}100%{opacity:1;transform:scale(1) translateY(0)}}
@keyframes niniWink{0%,100%{transform:scale(1) rotate(0deg)}30%{transform:scale(1.16) rotate(-8deg)}60%{transform:scale(1.1) rotate(8deg)}}
@keyframes niniFall{0%{transform:translateY(0) rotate(0deg);opacity:1}85%{opacity:1}100%{transform:translateY(105vh) rotate(540deg);opacity:0}}
`;
    document.head.appendChild(s);
  }

  function fxBurst(u, col) {
    try {
      if (!_('V') || !u || !u.m) return;
      const p = _('wp')(u, 1.3);
      _('ringFx')(p.clone().setY(0.2), col, u.giant ? 6.8 : 4.4, 650);
      _('burstAt')(p, col, 16, 1);
      _('shake')(220);
    } catch (e) { }
  }

  /* ==================== SPAWN D'ALLIÉS 3D EN PLEIN COMBAT ==================== */
  function spawnAdds(G, boss, fi, count = 2) {
    const byId = _('byId'), mkUnit = _('mkUnit'), buildChar = _('buildChar'), V = _('V');
    const cap = fi.maxAdds || 2;
    const existingAdds = G.units.filter(x => x.team === 1 && !x.dead && x !== boss);
    if (existingAdds.length >= cap) return false;
    const usedSlots = new Set(G.units.filter(x => x.team === 1 && !x.dead).map(x => x.slot));
    const freeSlots = [0, 1, 2, 3, 4].filter(s => !usedSlots.has(s) && s !== boss.slot);
    const pool = fi.summons || ['squelette', 'sorciere'];
    let spawned = 0;

    for (let i = 0; i < count && freeSlots.length && (existingAdds.length + spawned) < cap; i++) {
      const id = pool[((G.turn | 0) + i) % pool.length];
      if (!byId(id)) continue;
      const slot = freeSlots.shift();
      const lvl = Math.max(10, (boss.lvl | 0) - 6);
      const nu = mkUnit({ id, l: lvl, mn: true, k: 700 + ((G.turn | 0) * 10) + i }, 1, slot);
      nu._djrAdd = 1; nu.tm = 40;
      G.units.push(nu);
      if (V && buildChar) {
        try { nu.m = buildChar(nu); fxBurst(nu, fi.col || '#ffd166'); } catch (e) { }
      }
      spawned++;
    }
    if (spawned > 0) {
      try {
        _('pop')(boss, `+${spawned} RENFORT${spawned > 1 ? 'S' : ''}`, 'debuff');
        _('log')(`<b style="color:${fi.col}">✦ ${fi.title} invoque ${spawned} renfort${spawned > 1 ? 's' : ''} !</b>`);
      } catch (e) { }
      return true;
    }
    return false;
  }

  /* ==================== NÉCROMANCIE SOUVERAINE : RÉANIME SQUELETTES OU DRAGONS DU JOUEUR ! ==================== */
  function necroRevive(G, boss, fi) {
    const mkUnit = _('mkUnit'), buildChar = _('buildChar'), V = _('V'), pop = _('pop'), log = _('log');
    const cap = fi.maxAdds || 4;
    const aliveAdds = G.units.filter(x => x.team === 1 && !x.dead && x !== boss);
    const usedSlots = new Set(G.units.filter(x => x.team === 1 && !x.dead).map(x => x.slot));
    const freeSlots = [0, 1, 2, 3, 4].filter(s => !usedSlots.has(s) && s !== boss.slot);

    // 1) Priorité : réanimer un DRAGON MORT DU JOUEUR dans le camp de Valkor !
    const fallenHero = G.units.find(x => x.team === 0 && x.dead && !x._valkorRaised);
    if (fallenHero && freeSlots.length && aliveAdds.length < cap) {
      fallenHero._valkorRaised = 1;
      const slot = freeSlots.shift();
      const thrall = mkUnit({ id: fallenHero.tpl.id, l: Math.max(15, fallenHero.lvl | 0), mn: true, k: 850 + (G.turn | 0) }, 1, slot);
      thrall.max = Math.max(120, Math.round(fallenHero.max * 0.55));
      thrall.hp = thrall.max;
      thrall.atk = Math.max(40, Math.round(fallenHero.atk * 0.85));
      thrall.tm = 65;
      thrall._djrAdd = 1; thrall._thrall = 1;
      thrall.tpl = Object.assign(Object.create(thrall.tpl), { name: `${fallenHero.tpl.name} (Mort-Vivant)` });
      G.units.push(thrall);
      if (V && buildChar) {
        try {
          thrall.m = buildChar(thrall);
          // Teinte spectrale violette sur le dragon réanimé !
          (thrall.m.mats || []).forEach(mat => {
            if (mat && mat.emissive) { mat.emissive.set('#9333ea'); mat.emissiveIntensity = Math.max(mat.emissiveIntensity || 0, 0.55); }
          });
          fxBurst(thrall, '#c084fc');
        } catch (e) { }
      }
      pop(thrall, '☠ RÉANIMÉ PAR VALKOR !', 'debuff');
      log(`<b style="color:#c084fc">☠ ${fi.title} réanime ton ${fallenHero.tpl.name} tombé au combat — il se bat désormais pour lui !</b>`);
      return true;
    }

    // 2) Sinon : réanimer jusqu'à 2 Squelettes / sbires morts de Valkor !
    const deadAdds = G.units.filter(x => x.team === 1 && x.dead && x !== boss);
    let raised = 0;
    for (const d of deadAdds) {
      if (raised >= 2 || (aliveAdds.length + raised) >= cap || !freeSlots.length) break;
      d.dead = false;
      d.hp = Math.round(d.max * 0.75);
      d.sh = Math.round(d.max * 0.25);
      d.tm = 55;
      d.slot = freeSlots.shift();
      d.eff = [];
      if (V && buildChar) {
        try {
          if (d.m && d.m.outer && d.m.outer.parent) d.m.outer.parent.remove(d.m.outer);
          d.m = buildChar(d);
          fxBurst(d, '#c084fc');
        } catch (e) { }
      }
      pop(d, '☠ RESSUSCITÉ !', 'debuff');
      raised++;
    }
    if (raised > 0) {
      log(`<b style="color:#c084fc">☠ ${fi.title} relève ${raised} squelette${raised > 1 ? 's' : ''} d’entre les morts !</b>`);
      return true;
    }
    return false;
  }

  /* ==================== DÉMARRAGE & PHASES PROGRESSIVES (2 -> 4 -> 5 CAPACITÉS) ==================== */
  function onStart(G) {
    if (!G || G.kind !== 'dj') return;
    const f = G.fl | 0, fi = info(f);
    G.djr = { f, fi, phase: 1, idx: 0, charging: 0, counter: 0, markUid: '', duelUid: '', lava: 0, reflect: 0, alert: '' };
    try { if (window.DonjonReliques) DonjonReliques.onBattleStart(G); } catch (e) { }
    try { if (window.DonjonAudio) DonjonAudio.startMusic(1); } catch (e) { }
  }

  function unlockedSkills(fi, phase) {
    return phase >= 3 ? fi.skills : phase === 2 ? fi.skills.slice(0, 4) : fi.skills.slice(0, 2);
  }

  function execSkill(G, boss, fi, sk) {
    const heroes = G.units.filter(u => u.team === 0 && !u.dead);
    if (!heroes.length || boss.dead) return;
    const dmg = _('dmg'), addEff = _('addEff'), heal = _('heal'), pop = _('pop'), log = _('log');
    const col = fi.col || '#ffd166', st = G.djr;

    fxBurst(boss, col);
    pop(boss, sk.n.toUpperCase(), 'debuff');
    log(`<b style="color:${col}">✦ [Phase ${st.phase}] ${fi.title} :</b> ${sk.d}`);

    if (window.DonjonBoss3D && DonjonBoss3D.playSkill) DonjonBoss3D.playSkill(boss, sk.k, fi.col);

    switch (sk.k) {
      case 'summon': {
        if (!spawnAdds(G, boss, fi, 2)) {
          G.units.filter(x => x.team === 1 && !x.dead && x !== boss).forEach(a => {
            a.tm = Math.min(95, (a.tm || 0) + 45);
            a.sh = (a.sh || 0) + Math.round(a.max * 0.25);
          });
        }
        break;
      }
      case 'necroRevive': {
        try { if (window.DonjonAudio) DonjonAudio.sfx('revive'); } catch (e) { }
        if (!necroRevive(G, boss, fi)) {
          G.units.filter(x => x.team === 1 && !x.dead && x !== boss).forEach(a => {
            a.tm = Math.min(95, (a.tm || 0) + 50);
            addEff(a, 'offUp', 2);
          });
          pop(boss, 'FUREUR DES MORTS', 'buff');
        }
        break;
      }
      case 'portalSpawn': {
        try { if (window.DonjonAudio) DonjonAudio.sfx('portal'); } catch (e) { }
        if (!spawnAdds(G, boss, fi, 2)) {
          G.units.filter(x => x.team === 1 && !x.dead && x !== boss).forEach(a => {
            a.tm = Math.min(95, (a.tm || 0) + 45);
            a.sh = (a.sh || 0) + Math.round(a.max * 0.25);
          });
        }
        st.alert = `🌀 Portail des Catacombes ouvert ! Élimine les squelettes avant l’Ultime de Valkor !`;
        break;
      }
      case 'halberdSweep': {
        try { if (window.DonjonAudio) DonjonAudio.sfx('sweep'); } catch (e) { }
        heroes.forEach(h => {
          dmg(h, Math.round(boss.atk * 1.02), false, 'fauche latérale');
          if (!h.dead) { addEff(h, 'defDown', 2); h.tm = Math.max(0, (h.tm || 0) - 20); }
        });
        break;
      }
      case 'iceReflect': {
        try { if (window.DonjonAudio) DonjonAudio.sfx('freeze'); } catch (e) { }
        st.reflect = 1;
        boss.sh = Math.max(boss.sh || 0, Math.round(boss.max * 0.14));
        st.alert = `❄️ Carapace Réfléchissante active — Brise son bouclier de glace !`;
        pop(boss, 'CARAPACE MIROIR', 'buff');
        break;
      }
      case 'sporeEggs': {
        const adds = G.units.filter(x => x.team === 1 && !x.dead && x !== boss);
        if (adds.length) {
          // Les bourgeons survivants explosent en AoE empoisonné + soignent Mycora !
          heroes.forEach(h => { dmg(h, Math.round(boss.atk * 0.72 * adds.length), false, 'spores'); if (!h.dead) addEff(h, 'scandal', 2); });
          heal(boss, 0.08 * adds.length);
          pop(boss, 'ÉCLOSION TOXIQUE !', 'debuff');
        } else {
          spawnAdds(G, boss, fi, 2);
          st.alert = `🍄 Bourgeons fongiques posés ! Détruis-les avant le prochain tour de Mycora !`;
        }
        break;
      }
      case 'duelLock': {
        try { if (window.DonjonAudio) DonjonAudio.sfx('sweep'); } catch (e) { }
        const champ = heroes.slice().sort((a, b) => (b.atk || 0) - (a.atk || 0))[0];
        if (champ) {
          st.duelUid = champ.uid;
          st.alert = `⚔️ Duel d’Inquisition sur ${champ.tpl.name} — les autres déclenchent sa Parade !`;
          pop(champ, '⚔️ DUELLISTE', 'debuff');
        }
        break;
      }
      case 'hydraTriple': {
        // Chaque tête VIVANTE mord un dragon (tuer les têtes affaiblit la morsure et expose le Corps !)
        const liveHeads = G.units.filter(x => x.team === 1 && !x.dead && x.tpl && x.tpl.id === 'dj_thalassor_tete');
        const bites = Math.max(1, liveHeads.length);
        const hasDot = (boss.eff || []).some(e => e.k === 'scandal' || e.k === 'burn');
        for (let i = 0; i < bites; i++) {
          const alive = G.units.filter(h => h.team === 0 && !h.dead);
          if (!alive.length) break;
          const t = alive[i % alive.length];
          dmg(t, Math.min(Math.round(t.max * 0.28), Math.round(boss.atk * 0.58)), false, `tête ${i + 1}`);
        }
        if (!hasDot && liveHeads.length > 0) {
          heal(boss, 0.08);
          pop(boss, 'RÉGÉNÉRATION DES TÊTES', 'heal');
          st.alert = `🐍 Tue les 3 Têtes (PROVOC) pour exposer le Corps de Thalassor !`;
        } else if (hasDot) {
          pop(boss, 'RÉGÉNÉRATION BLOQUÉE !', 'info');
        }
        break;
      }
      case 'lavaAura': {
        st.lava = 1;
        heroes.forEach(h => { if (!h.dead) addEff(h, 'burn', 2); });
        st.alert = `🔥 Sol en Fusion actif — chaque attaque directe sur Vulkrag brûle l’attaquant !`;
        pop(boss, 'SOL EN FUSION', 'debuff');
        break;
      }
      case 'timeRewind': {
        try { if (window.DonjonAudio) DonjonAudio.sfx('rewind'); } catch (e) { }
        heal(boss, 0.04);
        heroes.forEach(h => { h.tm = Math.max(0, (h.tm || 0) - 15); });
        boss.tm = Math.min(95, (boss.tm || 0) + 10);
        pop(boss, '⏳ REMBOBINAGE !', 'heal');
        break;
      }
      case 'shadowVeil': {
        st.counter = 1;
        const tgt = heroes.slice().sort((a, b) => (a.hp / a.max) - (b.hp / b.max))[0];
        if (tgt) { st.markUid = tgt.uid; pop(tgt, '🗡️ CIBLE D’ASSASSIN', 'debuff'); }
        st.alert = `🗡️ Voile d’Assassin : Nyxaroth riposte et marque ${tgt ? tgt.tpl.name : 'une cible'} !`;
        break;
      }
      case 'rootLink': {
        const linked = heroes.slice(0, 2);
        let totalDrain = 0;
        linked.forEach(h => {
          const d = Math.round(h.max * 0.10);
          dmg(h, d, false, 'racines');
          if (!h.dead) addEff(h, 'scandal', 2);
          totalDrain += d;
        });
        if (totalDrain > 0) heal(boss, 0.09);
        pop(boss, '🌿 RACINES PARASITES', 'heal');
        break;
      }
      case 'imperialBlades': {
        try { if (window.DonjonAudio) DonjonAudio.sfx('sweep'); } catch (e) { }
        for (let i = 0; i < 4; i++) {
          const alive = G.units.filter(h => h.team === 0 && !h.dead);
          if (!alive.length) break;
          const t = alive[i % alive.length];
          t.sh = 0; // Perforation des boucliers !
          dmg(t, Math.round(boss.atk * 0.62), i === 3, `lame ${i + 1}`);
          if (!t.dead && i === 3) addEff(t, 'defDown', 2);
        }
        break;
      }
      case 'charge': {
        st.charging = 1;
        boss.sh = Math.max(boss.sh || 0, Math.round(boss.max * 0.14));
        st.alert = `⚡ ${sk.n} — Brise le bouclier du Boss avant son tour pour l’étourdir !`;
        pop(boss, 'CHARGE ! BRISE LE BOUCLIER', 'debuff');
        break;
      }
      case 'mark': {
        const tgt = heroes.slice().sort((a, b) => (a.hp / a.max) - (b.hp / b.max))[0];
        if (tgt) {
          st.markUid = tgt.uid;
          st.alert = `🎯 ${tgt.tpl.name} est MARQUÉ ! Protège ou soigne ce dragon !`;
          pop(tgt, 'CIBLE MARQUÉE', 'debuff');
        }
        break;
      }
      case 'counter': {
        st.counter = 1;
        boss.sh = (boss.sh || 0) + Math.round(boss.max * 0.08);
        st.alert = `🛡 Posture de RIPOSTE active — Tape les sbires ou soigne-toi ce tour !`;
        pop(boss, 'POSTURE RIPOSTE', 'info');
        break;
      }
      case 'steal': {
        let stolen = 0;
        heroes.forEach(h => {
          const buffs = (h.eff || []).filter(e => _('EFF')[e.k] && _('EFF')[e.k].buff);
          if (buffs.length && stolen < 2) {
            const b = buffs[0]; h.eff = h.eff.filter(e => e !== b); addEff(boss, b.k, 2); stolen++;
            pop(h, 'BUFF VOLÉ', 'debuff');
          }
          h.en = Math.max(0, (h.en || 0) - 30);
          if (h.cd > 0) h.cd++;
        });
        boss.en = Math.min(100, (boss.en || 0) + 30);
        break;
      }
      case 'comboA': {
        heroes.slice().sort(() => Math.random() - 0.5).slice(0, Math.min(3, heroes.length)).forEach(h => {
          addEff(h, 'scandal', 2); addEff(h, 'burn', 2);
        });
        st.alert = `☠ Fléau posé ! Purifie tes dragons avant la Détonation !`;
        break;
      }
      case 'comboB': {
        let hits = 0;
        heroes.forEach(h => {
          if ((h.eff || []).some(e => e.k === 'scandal' || e.k === 'burn')) {
            hits++; dmg(h, Math.round(boss.atk * 1.15), false, 'détonation');
            if (!h.dead) addEff(h, 'stun', 1);
          }
        });
        if (!hits) pop(boss, '0 STATUT · ESQUIVÉ', 'info');
        break;
      }
      case 'tempo': {
        heroes.slice().sort((a, b) => (b.tm || 0) - (a.tm || 0)).slice(0, 2).forEach(h => {
          h.tm = Math.max(0, (h.tm || 0) - 45); pop(h, 'TEMPO −45%', 'debuff');
        });
        G.units.filter(x => x.team === 1 && !x.dead).forEach(a => { a.tm = Math.min(95, (a.tm || 0) + 40); });
        break;
      }
      case 'freeze': {
        const fast = heroes.slice().sort((a, b) => b.tpl.spd - a.tpl.spd)[0];
        if (fast) { addEff(fast, 'stun', 1); pop(fast, 'GELÉ', 'debuff'); }
        heroes.forEach(h => { h.tm = Math.max(0, (h.tm || 0) - 25); });
        break;
      }
      case 'drain': {
        const add = G.units.find(x => x.team === 1 && !x.dead && x !== boss);
        if (add) {
          add.hp = Math.max(1, Math.round(add.hp * 0.5));
          heal(boss, 0.10); boss.sh = (boss.sh || 0) + Math.round(boss.max * 0.10);
          pop(boss, 'SIPHON', 'heal');
        } else {
          heroes.slice(0, 2).forEach(h => { h.en = Math.max(0, (h.en || 0) - 25); addEff(h, 'scandal', 2); });
        }
        break;
      }
      case 'dispel': {
        heroes.forEach(h => {
          const hadSh = (h.sh || 0) > 0; h.sh = 0;
          h.eff = (h.eff || []).filter(e => !(_('EFF')[e.k] && _('EFF')[e.k].buff));
          if (hadSh) pop(h, 'BOUCLIER BRISÉ', 'debuff');
          addEff(h, 'defDown', 2);
        });
        break;
      }
      case 'frenzy': {
        boss.tm = Math.min(95, (boss.tm || 0) + 55);
        heroes.forEach(h => { dmg(h, Math.round(boss.atk * 0.85), false, 'cataclysme'); });
        pop(boss, 'DOUBLE TEMPO !', 'debuff');
        break;
      }
    }
  }

  function onEndTurn(u) {
    const G = _('G');
    try { if (window.DonjonReliques) DonjonReliques.onEndTurn(u); } catch (e) { }
    if (!G || G.kind !== 'dj') return;
    if (G.over) { try { if (window.DonjonAudio) DonjonAudio.stopMusic(); } catch (e) { } return; }
    if (!G.djr) onStart(G);
    const st = G.djr, fi = st.fi;
    const boss = G.units.find(x => x.team === 1 && !x.dead && (x.boss || x.giant));
    if (!boss) {
      // Si le Corps de Thalassor vient de mourir, ses têtes s'effondrent immédiatement -> Victoire !
      const heads = G.units.filter(x => x.team === 1 && !x.dead && x.tpl && x.tpl.id === 'dj_thalassor_tete');
      heads.forEach(h => { try { _('die')(h); } catch (e) { h.hp = 0; h.dead = true; } });
      try { if (window.DonjonAudio) DonjonAudio.stopMusic(); } catch (e) { }
      return;
    }

    // Tous les Boss du Donjon jouent plus souvent : +14/+18/+22 % de jauge de tour après chaque tour d'un dragon joueur !
    if (u && u.team === 0 && !boss.dead && !(boss.eff || []).some(e => e.k === 'stun')) {
      const tmBoost = st.phase === 3 ? 22 : st.phase === 2 ? 18 : 14;
      boss.tm = Math.min(98, (boss.tm || 0) + tmBoost);
    }

    // Mécanique spécifique Thalassor (3 Têtes avec PROVOC + repousse au tour suivant)
    if (boss.tpl && boss.tpl.id === 'dj_thalassor') {
      const allHeads = G.units.filter(x => x.team === 1 && x.tpl && x.tpl.id === 'dj_thalassor_tete');
      const liveHeads = allHeads.filter(x => !x.dead);
      allHeads.forEach(h => { if (h.dead && !h._regrow) h._regrow = 1; });
      if (u && u.team === 0) {
        if (liveHeads.length === 0 && allHeads.length > 0) {
          if (!(boss.eff || []).some(e => e.k === 'defDown')) try { _('addEff')(boss, 'defDown', 1); } catch (e) { }
          st.alert = `💥 Les 3 têtes sont tombées — FRAPPE LE CORPS DE THALASSOR avant qu’elles ne repoussent !`;
        } else if (liveHeads.length > 0) {
          liveHeads.forEach(h => { if (!(h.eff || []).some(e => e.k === 'taunt')) try { _('addEff')(h, 'taunt', 4); } catch (e) { } });
          st.alert = `🐍 ${liveHeads.length}/3 Têtes actives (PROVOC) — Abats-les pour atteindre le Corps de Thalassor !`;
        }
      }
      // Au tour du Boss : toute tête tuée repousse avec PROVOCATION !
      if (u === boss && !boss.dead) {
        let regrown = 0;
        allHeads.forEach(h => {
          if (h.dead && h._regrow) {
            h.dead = false; h._regrow = 0; h.hp = h.max; h.sh = 0; h.tm = 30; h.en = 0; h.eff = [];
            try { _('addEff')(h, 'taunt', 9); } catch (e) { }
            if (h.m) {
              h.m.outer.visible = true;
              if (h.m.home) h.m.outer.position.copy(h.m.home);
              h.m.outer.position.y = 0; h.m.outer.rotation.z = 0;
              h.m.inner.scale.setScalar(1);
            }
            fxBurst(h, '#2dd4bf');
            try { _('pop')(h, '🐍 REPOUSSE · PROVOC !', 'debuff'); } catch (e) { }
            regrown++;
          }
        });
        if (regrown > 0) {
          try { _('log')(`<b style="color:#2dd4bf">🐍 ${regrown} tête${regrown > 1 ? 's' : ''} de Thalassor repousse${regrown > 1 ? 'nt' : ''} avec PROVOCATION !</b>`); } catch (e) { }
        }
      }
    }

    // Transitions de Phases (Phase II à 65 % PV : +2 capacités + 18 VIT ; Phase III à 30 % PV : 5ᵉ capacité + 20 VIT)
    const ratio = boss.hp / boss.max;
    if (st.phase === 1 && ratio <= 0.65) {
      st.phase = 2;
      boss.tpl = Object.assign(Object.create(boss.tpl), { spd: (boss.tpl.spd || 150) + 18 });
      boss.eff = (boss.eff || []).filter(e => _('EFF')[e.k] && _('EFF')[e.k].buff);
      boss.tm = Math.min(95, (boss.tm || 0) + 40);
      fxBurst(boss, fi.col);
      try { if (window.DonjonAudio) DonjonAudio.setPhase(2); } catch (e) { }
      try {
        _('pop')(boss, 'PHASE II · 4 CAPACITÉS !', 'debuff');
        _('log')(`<b style="color:${fi.col}">⚡ ${fi.title} passe en PHASE II (+18 VIT · 2 nouvelles capacités débloquées) !</b>`);
      } catch (e) { }
    } else if (st.phase === 2 && ratio <= 0.30) {
      st.phase = 3;
      boss.tpl = Object.assign(Object.create(boss.tpl), { spd: (boss.tpl.spd || 168) + 20 });
      boss.eff = (boss.eff || []).filter(e => _('EFF')[e.k] && _('EFF')[e.k].buff);
      boss.tm = Math.min(95, (boss.tm || 0) + 50);
      fxBurst(boss, '#ff3a6a');
      try { if (window.DonjonAudio) DonjonAudio.setPhase(3); } catch (e) { }
      try {
        _('pop')(boss, 'PHASE III · 5 CAPACITÉS !', 'debuff');
        _('log')(`<b style="color:#ff3a6a">🔥 ${fi.title} entre en PHASE III (+20 VIT · 5ᵉ capacité ultime débloquée) !</b>`);
      } catch (e) { }
    }

    // 1. Charge interruptible
    if (st.charging && (boss.sh || 0) <= 0 && u && u.team === 0) {
      st.charging = 0; st.alert = '';
      try {
        _('addEff')(boss, 'stun', 1); _('addEff')(boss, 'defDown', 2);
        _('pop')(boss, 'CHARGE INTERROMPUE !', 'info');
        _('log')(`<b style="color:#7cf2a3">✦ Bouclier brisé ! ${fi.title} est interrompu et étourdi !</b>`);
      } catch (e) { }
      return;
    }

    // 2. Posture de Riposte / Carapace Réfléchissante / Duel d'Inquisition / Sol en Fusion
    const bossDamaged = u && u.team === 0 && !u.dead && boss.hp < (st.bossHpSnap || boss.max);
    if (st.counter && bossDamaged) {
      try {
        _('dmg')(u, Math.round(boss.atk * 0.72), false, 'riposte');
        _('pop')(u, 'RIPOSTE !', 'debuff');
      } catch (e) { }
    }
    if (st.reflect && (boss.sh || 0) > 0 && bossDamaged) {
      try {
        _('dmg')(u, Math.round(boss.atk * 0.55), false, 'carapace miroir');
        u.tm = Math.max(0, (u.tm || 0) - 20);
        _('pop')(u, '❄️ RENVOI !', 'debuff');
      } catch (e) { }
    } else if (st.reflect && (boss.sh || 0) <= 0) {
      st.reflect = 0; st.alert = '';
      try { _('pop')(boss, 'CARAPACE BRISÉE !', 'info'); } catch (e) { }
    }
    if (st.duelUid && bossDamaged && u.uid !== st.duelUid) {
      try {
        _('dmg')(u, Math.round(boss.atk * 0.65), false, 'parade duelliste');
        _('pop')(u, '⚔️ PARADE !', 'debuff');
      } catch (e) { }
    }
    if (st.lava && bossDamaged) {
      try { _('addEff')(u, 'burn', 2); } catch (e) { }
    }
    st.bossHpSnap = boss.hp;

    // 3. Alerte sbires actifs
    const addsAlive = G.units.filter(x => x.team === 1 && !x.dead && x !== boss);
    if (addsAlive.length && u && u.team === 0 && !st.charging && !st.counter) {
      st.alert = `🛡 ${addsAlive.length} renfort${addsAlive.length > 1 ? 's' : ''} actif${addsAlive.length > 1 ? 's' : ''} — Élimine-les pour exposer ${fi.title} !`;
    } else if (!st.charging && !st.counter && !st.markUid) {
      st.alert = '';
    }

    // 4. Tour du Boss : exécute la prochaine compétence débloquée de son panel (2 -> 4 -> 5 capacités)
    if (u === boss && !boss.dead) {
      st.counter = 0; st.duelUid = ''; st.lava = 0;
      if (st.charging) {
        st.charging = 0; st.alert = '';
        fxBurst(boss, '#ff3a6a');
        try {
          _('pop')(boss, 'DÉCHAÎNEMENT !', 'debuff');
          G.units.filter(h => h.team === 0 && !h.dead).forEach(h => _('dmg')(h, Math.round(boss.atk * 1.18), false, 'charge'));
        } catch (e) { }
        return;
      }
      if (st.markUid) {
        const tgt = G.units.find(h => h.uid === st.markUid && !h.dead);
        st.markUid = ''; st.alert = '';
        if (tgt) {
          fxBurst(tgt, fi.col);
          try { _('dmg')(tgt, Math.round(boss.atk * 1.35), true, 'cible marquée'); _('pop')(tgt, 'EXÉCUTION MARQUÉE', 'debuff'); } catch (e) { }
        }
      }
      const avail = unlockedSkills(fi, st.phase);
      const sk = avail[st.idx % avail.length];
      st.idx++;
      execSkill(G, boss, fi, sk);
    }
  }

  /* Récompenses bonus de Palier (Coffres d'or / Légendaires + Craft + Relique du Boss !) appelées dans finishDj */
  function grantBonus(G, rw, first) {
    const SV = _('SV');
    if (G && G.xd && window.DonjonReliques) {
      const got = DonjonReliques.grantFromBoss(G.xd.boss, G.xd.djTier || 1, first);
      if (got) rw.djRelic = `${got.rel.ico} ${got.rel.n} (Tier ${'I'.repeat(got.tier)})`;
    }
    if (!first || !G || !G.xd || !G.xd.first) return;
    const fr = G.xd.first;
    if (fr.chest && SV.chests) {
      SV.chests[fr.chest] = (SV.chests[fr.chest] | 0) + 1;
      rw.djChest = fr.chest;
    }
    if (fr.craft && window.Rangs && Rangs.coffreLoot) {
      const pc = {};
      for (let i = 0; i < fr.craft; i++) (Rangs.coffreLoot(fr.chest === 'legende' ? 'legende' : 'or') || []).forEach(o => { pc[o.p] = (pc[o.p] | 0) + o.n; });
      const l = Object.keys(pc).map(p => ({ p, n: pc[p] }));
      if (l.length) rw.rg = l;   /* montrés par l'écran de butin */
    }
  }

  function decoreCombat(html, G) {
    if (!G || G.kind !== 'dj' || G.over) return html;
    const fi = info(G.fl | 0);
    const st = G.djr || { phase: 1, idx: 0, alert: '' };
    const avail = unlockedSkills(fi, st.phase);
    const nextSk = avail[st.idx % avail.length];
    const hasAlert = !!st.alert;
    const txt = hasAlert ? st.alert : `Suivante : ${nextSk ? nextSk.n : fi.rule}`;
    const boss = (G.units || []).find(x => x.team === 1 && !x.dead && (x.boss || x.giant));
    let bossBar = '';
    if (boss) {
      const pct = Math.max(0, Math.min(100, Math.round((boss.hp / Math.max(1, boss.max)) * 100)));
      const shPct = Math.max(0, Math.min(100, Math.round(((boss.sh || 0) / Math.max(1, boss.max)) * 100)));
      bossBar = `<div class="djr-bbar" style="--dc:${fi.col}">
        <div class="djr-btop"><span>${fi.title}</span><em>Phase ${st.phase}/3 · ${boss.hp} / ${boss.max} PV (${pct}%)</em></div>
        <div class="djr-btrack">
          <div class="djr-bfill" style="width:${pct}%"></div>
          ${shPct > 0 ? `<div class="djr-bsh" style="width:${shPct}%"></div>` : ''}
          <div class="djr-bmk" style="left:65%" data-p="II"></div>
          <div class="djr-bmk" style="left:30%" data-p="III"></div>
        </div>
      </div>`;
    }
    return html + bossBar + `<div class="djr-hud${hasAlert ? ' alert' : ''}" style="--dc:${fi.col}"><i>Phase ${st.phase}/3 · ${avail.length}/5 cap.</i><b>${fi.title}</b><span>${txt}</span></div>`;
  }

  function cardHtml(f) {
    const fi = info(f);
    const d = djDef(f);
    const chestTxt = d.first.chest === 'legende' ? ' · <img class="rpg-ic xs" src="img/icons/sh_chest_legende.webp?v=296" alt="" draggable="false"> 1 Coffre Légendaire' : d.first.chest === 'or' ? ' · <img class="rpg-ic xs" src="img/icons/sh_chest_or.webp?v=296" alt="" draggable="false"> 1 Coffre d’or' : '';
    const relBadge = (window.DonjonReliques && DonjonReliques.badgeHtml) ? DonjonReliques.badgeHtml(fi.bossId) : '';
    const relBtn = (window.DonjonReliques && DonjonReliques.buttonHtml) ? `<div style="margin-top:5px">${DonjonReliques.buttonHtml()}</div>` : '';
    return `<div class="djr-tags" style="--dc:${fi.col}">
      <div class="djr-tag rule"><b>${fi.rule}</b> · ${fi.ruleD}${chestTxt}</div>
      <div class="djr-tag kit">
        <b>5 Capacités évolutives :</b>
        <span class="djr-ph"><em>Phase I :</em> ${fi.p1.map(s => s.n).join(' · ')}</span>
        <span class="djr-ph"><em>Phase II (65 %) :</em> + ${fi.p2.map(s => s.n).join(' · ')}</span>
        <span class="djr-ph"><em>Phase III (30 %) :</em> + ${fi.p3.map(s => s.n).join('')}</span>
      </div>
      ${relBadge}${relBtn}
    </div>`;
  }

  function showNiniGiftAnim() {
    if (document.getElementById('nini-gift-ov')) return;
    try { const sfx = _('sfx'); if (sfx) sfx('chest'); } catch (e) { }
    // Pluie animée de pièces d'or & étoiles
    const icons = ['🪙', '✨', '💰', '⭐', '😉'];
    for (let i = 0; i < 28; i++) {
      const sp = document.createElement('div');
      sp.className = 'nini-coin';
      sp.textContent = icons[i % icons.length];
      sp.style.left = (4 + Math.random() * 92) + 'vw';
      sp.style.animationDelay = (Math.random() * 0.9).toFixed(2) + 's';
      sp.style.fontSize = (18 + Math.floor(Math.random() * 14)) + 'px';
      document.body.appendChild(sp);
      setTimeout(() => sp.remove(), 3500);
    }
    const ov = document.createElement('div');
    ov.id = 'nini-gift-ov';
    ov.className = 'nini-gift-bg';
    ov.innerHTML = `<div class="nini-gift-card">
      <div class="nini-gift-ico">😉</div>
      <div class="nini-gift-amt">+10 000 OR !</div>
      <div class="nini-gift-msg">Petit cadeau pour le dérangement 😉<br><span style="font-size:12.5px;opacity:.8">Crédité sur le compte Nini</span></div>
      <button class="nini-gift-btn" type="button">Merci ! ✨</button>
    </div>`;
    ov.querySelector('button').onclick = () => ov.remove();
    ov.onclick = e => { if (e.target === ov) ov.remove(); };
    document.body.appendChild(ov);
  }

  function checkPlayerGifts() {
    try {
      const ses = window.Compte && Compte.session && Compte.session();
      const nm = ses && ses.nom ? String(ses.nom).trim().toLowerCase() : '';
      if (nm !== 'nini') return;
      const SV = _('SV');
      if (!SV || SV._gift_nini_10k) return;
      SV._gift_nini_10k = 1;
      SV.gold = (SV.gold | 0) + 10000;
      _('save')();
      _('render')();
      showNiniGiftAnim();
    } catch (e) { }
  }

  function init(ev) {
    EV = ev;
    injectCSS();
    registerBosses();
    setTimeout(checkPlayerGifts, 2200);
  }

  window.DonjonBosses = { init, djDef, info, cardHtml, onStart, onEndTurn, grantBonus, decoreCombat, get EXCL_BOSSES() { return EXCL_BOSSES }, FLOOR_BOSS };
})();
