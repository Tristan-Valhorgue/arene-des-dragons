/* 25 Mobs 3D de Campagne — Chapitres 6 à 10 & Acte 3 (Côte, Marais, Givre, Forges, Néant).
   Fichier 100 % autonome : sans lui, le jeu garde exactement son bestiaire d'origine.
   Chaque mob possède son modèle Blender .glb dédié dans models/mobs_campagne/<id>.glb
   (chargé automatiquement par creatures_boss_3d.js via le lecteur binaire GLB 2.0 interne). */
(()=>{
 'use strict';

 const LIST = [
  // ================= CHAPITRE 6 — CÔTE DES NAUFRAGEURS & ABYSSES =================
  {id:'mob_crabe_cuirasse',   chap:6, el:'eau',     rar:'R', cls:'Gardien',     name:'Crabe Cuirassé',       role:'Carapace de récif',
   hp:1420, atk:108, def:68, spd:88,  size:1.12, fly:0, c:'#942414', c2:'#20948c', c3:'#ffd926',
   basic:{n:'Pince broyeuse',    m:1.05, eff:'defDown', ec:2},
   special:{n:'Carapace corail', m:0.0,  ally:1, shield:0.22, eff:'defUp', ec:2}},
  {id:'mob_sirene_ecume',     chap:6, el:'eau',     rar:'R', cls:'Soigneur',    name:'Sirène d’Écume',       role:'Chant des abysses',
   hp:1140, atk:116, def:44, spd:118, size:1.06, fly:0, c:'#56adb8', c2:'#10528a', c3:'#33e0f2',
   basic:{n:'Trait de corail',   m:1.00, eff:null},
   special:{n:'Chant de marée',  m:0.0,  ally:1, heal:0.20, eff:'regen', ec:2}},
  {id:'mob_noye_lanterne',    chap:6, el:'eau',     rar:'C', cls:'Contrôle',    name:'Noyé Porte-Lanterne',  role:'Faux phare',
   hp:1180, atk:112, def:48, spd:104, size:1.08, fly:0, c:'#1a2e33', c2:'#3d615c', c3:'#40f2d9',
   basic:{n:'Lueur noyée',       m:1.00, eff:'spdDown', ec:2},
   special:{n:'Brume glacée',    m:1.15, aoe:1, eff:'atkDown', ec:2}},
  {id:'mob_pieuvre_encre',    chap:6, el:'eau',     rar:'R', cls:'Attaquant',   name:'Krakenneau d’Encre',   role:'Tentacules sombres',
   hp:1220, atk:132, def:42, spd:112, size:1.10, fly:1, c:'#291447', c2:'#7a3d94', c3:'#2eeafa',
   basic:{n:'Fouet d’encre',     m:1.10, eff:null},
   special:{n:'Nuage abyssal',   m:1.30, aoe:1, eff:'blind', ec:2}},
  {id:'mob_capitaine_epave',  chap:6, el:'eau',     rar:'E', cls:'Élite',       name:'Capitaine d’Épave',    role:'Amiral fantôme',
   hp:1950, atk:148, def:58, spd:106, size:1.26, fly:0, c:'#290f1a', c2:'#e0ad33', c3:'#26f2a6',
   basic:{n:'Coup d’ancre',      m:1.20, eff:'stun', ec:1, ch:0.35},
   special:{n:'Sabordage',       m:1.55, aoe:1, eff:'defDown', ec:2}},

  // ================= CHAPITRE 7 — MARAIS DES MURMURES & JUNGLE TOXIQUE =================
  {id:'mob_crapaud_venin',    chap:7, el:'nature',  rar:'C', cls:'Empoisonneur',name:'Crapaud Venimeux',     role:'Bave acide',
   hp:1280, atk:114, def:50, spd:94,  size:1.10, fly:0, c:'#245224', c2:'#7a8f47', c3:'#8cfa1f',
   basic:{n:'Coup de langue',    m:1.00, eff:'scandal', ec:2},
   special:{n:'Pluie de pustules',m:1.18,aoe:1, eff:'scandal', ec:2}},
  {id:'mob_treant_vase',      chap:7, el:'nature',  rar:'R', cls:'Gardien',     name:'Tréant de Vase',       role:'Écorce ancienne',
   hp:1640, atk:106, def:72, spd:82,  size:1.24, fly:0, c:'#38291c', c2:'#296b29', c3:'#faa61f',
   basic:{n:'Écrasement racinaire',m:1.08,eff:null},
   special:{n:'Bastion de vase', m:0.0,  ally:1, heal:0.16, eff:'taunt', ec:2}},
  {id:'mob_mante_ronce',      chap:7, el:'nature',  rar:'R', cls:'Attaquant',   name:'Mante des Ronces',     role:'Faux végétales',
   hp:1090, atk:146, def:38, spd:130, size:1.08, fly:0, c:'#2e7524', c2:'#94eb38', c3:'#fa382e',
   basic:{n:'Double faux',       m:1.18, eff:null},
   special:{n:'Entaille ronce',  m:1.75, eff:'defDown', ec:2}},
  {id:'mob_myconide_spore',   chap:7, el:'nature',  rar:'C', cls:'Soigneur',    name:'Myconide des Spores',  role:'Nuage apaisant',
   hp:1160, atk:104, def:46, spd:106, size:1.04, fly:0, c:'#c2b394', c2:'#611f8a', c3:'#47f5e0',
   basic:{n:'Spore paralysante', m:0.95, eff:'spdDown', ec:2},
   special:{n:'Brume mycélienne',m:0.0,  ally:1, heal:0.22, eff:'regen', ec:2}},
  {id:'mob_hydre_marais',     chap:7, el:'nature',  rar:'E', cls:'Élite',       name:'Hydre de la Vase',     role:'Triple morsure',
   hp:2050, atk:154, def:56, spd:102, size:1.28, fly:0, c:'#1a472e', c2:'#6b853d', c3:'#7af02e',
   basic:{n:'Triple croc',       m:1.22, eff:'scandal', ec:2},
   special:{n:'Déluge toxique',  m:1.50, aoe:1, eff:'scandal', ec:3}},

  // ================= CHAPITRE 8 — CIMES HURLANTES & GIVRE =================
  {id:'mob_golem_givre',      chap:8, el:'eau',     rar:'R', cls:'Gardien',     name:'Colosse de Givre',     role:'Mur de glace',
   hp:1720, atk:112, def:76, spd:78,  size:1.24, fly:0, c:'#3885c7', c2:'#94ebff', c3:'#59d9ff',
   basic:{n:'Poing polaire',     m:1.08, eff:'spdDown', ec:2},
   special:{n:'Armure de glace', m:0.0,  ally:1, shield:0.24, eff:'taunt', ec:2}},
  {id:'mob_loup_givre',       chap:8, el:'eau',     rar:'C', cls:'Attaquant',   name:'Loup-Givre Alpha',     role:'Meute des neiges',
   hp:1120, atk:138, def:42, spd:128, size:1.06, fly:0, c:'#d1e0f0', c2:'#6b809e', c3:'#7ae6ff',
   basic:{n:'Morsure glacée',    m:1.12, eff:null},
   special:{n:'Hurlement boréal',m:1.22, aoe:1, eff:'spdDown', ec:2}},
  {id:'mob_valkyrie_neige',   chap:8, el:'lumiere', rar:'R', cls:'Meneur',      name:'Chasseresse des Cimes',role:'Lance boréale',
   hp:1280, atk:132, def:54, spd:118, size:1.10, fly:0, c:'#425770', c2:'#c7d1db', c3:'#73ebff',
   basic:{n:'Estoc de givre',    m:1.10, eff:null},
   special:{n:'Cri des cimes',   m:0.0,  ally:1, eff:'offUp', ec:2}},
  {id:'mob_chouette_polaire', chap:8, el:'lumiere', rar:'C', cls:'Contrôle',    name:'Harfang Spectral',     role:'Serres silencieuses',
   hp:1060, atk:124, def:40, spd:134, size:1.08, fly:1, c:'#e6f0fa', c2:'#528fc7', c3:'#40e6ff',
   basic:{n:'Piqué de cristal',  m:1.06, eff:'blind', ec:1},
   special:{n:'Rafale blanche',  m:1.25, aoe:1, eff:'spdDown', ec:2}},
  {id:'mob_wendigo_glace',    chap:8, el:'ombre',   rar:'E', cls:'Élite',       name:'Wendigo des Cimes',    role:'Faim éternelle',
   hp:2100, atk:162, def:52, spd:116, size:1.30, fly:0, c:'#475c75', c2:'#e0dbcc', c3:'#73ebff',
   basic:{n:'Griffes gelées',    m:1.25, eff:'defDown', ec:2},
   special:{n:'Blizzard dévorant',m:1.60,aoe:1, eff:'stun', ec:1, ch:0.30}},

  // ================= CHAPITRE 9 — FORGES D'URGAK & SCORIES =================
  {id:'mob_scorpion_magma',   chap:9, el:'feu',     rar:'R', cls:'Attaquant',   name:'Scorpion de Magma',    role:'Dard en fusion',
   hp:1260, atk:144, def:54, spd:114, size:1.12, fly:0, c:'#1f1a1c', c2:'#ff610f', c3:'#ff5c0d',
   basic:{n:'Dard de lave',      m:1.14, eff:'burn', ec:2},
   special:{n:'Pince incandescente',m:1.68,eff:'defDown', ec:2}},
  {id:'mob_forgeron_orque',   chap:9, el:'feu',     rar:'R', cls:'Brute',       name:'Maître-Fondeur',       role:'Marteau-enclume',
   hp:1560, atk:136, def:62, spd:90,  size:1.20, fly:0, c:'#3d572e', c2:'#472414', c3:'#ff7314',
   basic:{n:'Coup d’enclume',    m:1.18, eff:'stun', ec:1, ch:0.25},
   special:{n:'Trempe brûlante', m:1.35, aoe:1, eff:'burn', ec:2}},
  {id:'mob_automate_airain',  chap:9, el:'feu',     rar:'R', cls:'Gardien',     name:'Automate d’Airain',    role:'Sentinelle vapeur',
   hp:1680, atk:122, def:78, spd:86,  size:1.20, fly:0, c:'#b87a2e', c2:'#2e2e38', c3:'#ff3d1a',
   basic:{n:'Hallebarde chaude', m:1.10, eff:null},
   special:{n:'Jet de vapeur',   m:1.28, aoe:1, eff:'atkDown', ec:2}},
  {id:'mob_molosse_braise',   chap:9, el:'feu',     rar:'C', cls:'Attaquant',   name:'Molosse de Braise',    role:'Crocs bicéphales',
   hp:1180, atk:148, def:44, spd:126, size:1.08, fly:0, c:'#29120f', c2:'#ff6b0d', c3:'#ff6b0d',
   basic:{n:'Double morsure',    m:1.18, eff:'burn', ec:2},
   special:{n:'Charge infernale',m:1.55, eff:'burn', ec:3}},
  {id:'mob_seigneur_scorie',  chap:9, el:'feu',     rar:'E', cls:'Élite',       name:'Seigneur de Scorie',   role:'Espadon de fonte',
   hp:2220, atk:168, def:66, spd:104, size:1.32, fly:0, c:'#1f1a1f', c2:'#52120d', c3:'#ff520a',
   basic:{n:'Taille de fonte',   m:1.26, eff:'burn', ec:2},
   special:{n:'Cataclysme d’Urgak',m:1.68,aoe:1,eff:'defDown', ec:2}},

  // ================= CHAPITRE 10 & ACTE 3 — CŒUR DU NÉANT & CITADELLE ASTRALE =================
  {id:'mob_oeil_abime',       chap:10, el:'ombre',  rar:'R', cls:'Contrôle',    name:'Œil de l’Abîme',       role:'Regard du Vide',
   hp:1180, atk:134, def:46, spd:124, size:1.08, fly:1, c:'#240f3d', c2:'#c79e3d', c3:'#d129ff',
   basic:{n:'Rayon hypnotique',  m:1.08, eff:'spdDown', ec:2},
   special:{n:'Stase de l’Abîme',  m:1.30, eff:'stun', ec:1}},
  {id:'mob_faucheur_voile',   chap:10, el:'ombre',  rar:'R', cls:'Attaquant',   name:'Faucheur de la Brume',    role:'Moisson d’âmes',
   hp:1240, atk:154, def:44, spd:122, size:1.16, fly:1, c:'#140f24', c2:'#3d3847', c3:'#ad47ff',
   basic:{n:'Coup de faux',      m:1.18, eff:'defDown', ec:2},
   special:{n:'Moisson spectrale',m:1.42,aoe:1, eff:'atkDown', ec:2}},
  {id:'mob_gargouille_astre', chap:10, el:'lumiere',rar:'R', cls:'Gardien',     name:'Gargouille Astrale',   role:'Marbre stellaire',
   hp:1620, atk:124, def:74, spd:98,  size:1.16, fly:0, c:'#242633', c2:'#f0c242', c3:'#ffeb7a',
   basic:{n:'Griffe de marbre',  m:1.12, eff:null},
   special:{n:'Égide stellaire', m:0.0,  ally:1, shield:0.22, eff:'defUp', ec:2}},
  {id:'mob_chevalier_neant',  chap:10, el:'ombre',  rar:'R', cls:'Gardien',     name:'Chevalier du Néant',   role:'Armure creuse',
   hp:1740, atk:136, def:72, spd:100, size:1.22, fly:1, c:'#1a142e', c2:'#241a52', c3:'#9438ff',
   basic:{n:'Lame creuse',       m:1.16, eff:'defDown', ec:2},
   special:{n:'Pavois du Vide',  m:0.0,  ally:1, shield:0.20, eff:'taunt', ec:2}},
  {id:'mob_archonte_nihil',   chap:10, el:'ombre',  rar:'E', cls:'Élite',       name:'Archonte de l’Abîme',    role:'Éclipse absolue',
   hp:2380, atk:174, def:64, spd:118, size:1.34, fly:1, c:'#0f0a1a', c2:'#ebbd47', c3:'#c22eff',
   basic:{n:'Orbe d’éclipse',    m:1.28, eff:'defDown', ec:2},
   special:{n:'Singularité',     m:1.72, aoe:1, eff:'spdDown', ec:2}}
 ];

 const BY_ID = Object.fromEntries(LIST.map(m => [m.id, m]));
 const BY_CHAPTER = {6:[], 7:[], 8:[], 9:[], 10:[]};
 LIST.forEach(m => { if (BY_CHAPTER[m.chap]) BY_CHAPTER[m.chap].push(m.id); });

 function makeSkill(def, col, isSpec){
  const anim = def.ally ? ['aura',{c:[col,'#ffffff']}] : def.aoe ? ['nova',{c:[col,'#ffffff']}] : ['claw',{c:[col]}];
  return {
   n: def.n,
   cd: isSpec ? 3 : 0,
   t: def.ally ? 'allAllies' : 'enemy',
   d: def.n,
   a: anim,
   f: (u, t) => {
    const H = window.__mobHelpers;
    if (!H) return;
    if (def.ally) {
     H.allies(u).forEach(a => {
      if (def.heal) H.heal(a, def.heal);
      if (def.shield) H.shield(a, def.shield);
      if (def.eff) H.addEff(a, def.eff, def.ec || 2);
     });
     return;
    }
    const targets = def.aoe ? H.foes(u) : [t];
    targets.forEach(x => {
     const r = H.hit(u, x, def.m || 1);
     if (r && r.ok && def.eff && (!def.ch || Math.random() < def.ch)) H.addEff(x, def.eff, def.ec || 2);
    });
   }
  };
 }

 function register(R, helpers){
  if (!Array.isArray(R)) return 0;
  if (helpers) window.__mobHelpers = helpers;
  let added = 0;
  for (const m of LIST) {
   if (R.some(x => x.id === m.id)) continue;
   const basic = makeSkill(m.basic, m.c3, false);
   const special = makeSkill(m.special, m.c3, true);
   R.push({
    id: m.id, x: 1, mob: 1, chap: m.chap,
    name: m.name, role: m.role, el: m.el, rar: m.rar, cls: m.cls,
    hp: m.hp, atk: m.atk, def: m.def, spd: m.spd,
    look: {k:'mob', mobGlb:m.id, size:m.size, fly:m.fly, c:m.c, c2:m.c2, c3:m.c3, eye:m.c3},
    basic, special, ult: special,
    passive: {n: m.role, d: 'Créature des chapitres avancés de la campagne.'}
   });
   added++;
  }
  return added;
 }

 window.MobsCampagne = { LIST, BY_ID, BY_CHAPTER, register };
})();
