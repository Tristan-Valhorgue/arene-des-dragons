/* Arène des Dragons — Bastion de Guilde 3D, Salon Coop en Direct, Campagne Coop (15 étapes) & Raid 3D (3 Tiers · Map 10× · Boss au %).
   v161 : Accueil sur une vraie map 3D (Bastion de Guilde) avec tes 5 dragons + ceux de ton allié en 3D,
   affichage clair et élégant par panneaux translucides, et Salon Coop entièrement refondu et fiabilisé. */
(function () {
  'use strict';
  let EV = null;
  const _ = c => EV(c);

  const CSS = `
/* Overlay transparent par-dessus le Bastion de Guilde 3D */
.gld-wrap{position:fixed;inset:0;z-index:8;pointer-events:none;font-family:Inter,system-ui,sans-serif;color:#f7f3ff;display:flex;flex-direction:column;justify-content:space-between}
.gld-top{pointer-events:auto;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:calc(10px + var(--st,0px)) calc(14px + var(--sr,0px)) 10px calc(14px + var(--sl,0px));
  background:linear-gradient(180deg,rgba(10,6,22,.88),rgba(10,6,22,.35) 75%,transparent);flex-wrap:wrap}
.gld-top-l{display:flex;align-items:center;gap:10px;min-width:0}
.gld-crest{width:42px;height:42px;border-radius:12px;background:linear-gradient(145deg,#ffd166,#b86b14);color:#1b102c;font:900 15px/42px Inter,sans-serif;text-align:center;flex:none;box-shadow:0 4px 16px rgba(255,179,71,.38)}
.gld-title{min-width:0}
.gld-title b{display:block;font-size:16px;color:#fff8e6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gld-title small{display:block;font-size:11.5px;color:rgba(235,228,255,.8)}
.gld-code{font:900 14px/1 ui-monospace,Consolas,monospace;letter-spacing:.14em;color:#ffd166}
.gld-top-r{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.gld-pill{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;font:800 11.5px Inter,sans-serif;background:rgba(16,10,34,.82);border:1.5px solid rgba(255,209,102,.45);color:#ffe8a3;backdrop-filter:blur(8px)}
.gld-pill.ok{border-color:#7cf2a3;color:#c2ffd6;background:rgba(16,42,28,.82)}

/* Zone centrale : soit vue dégagée sur le Bastion 3D, soit panneau élégant en verre fumé */
.gld-mid{flex:1 1 auto;min-height:0;display:flex;align-items:flex-end;justify-content:center;padding:8px 14px;overflow:hidden}
.gld-mid.open{align-items:center}
.gld-panel{pointer-events:auto;width:min(860px,100%);max-height:100%;overflow:auto;padding:16px 18px;border-radius:18px;
  background:linear-gradient(160deg,rgba(22,14,46,.90),rgba(12,8,26,.93));backdrop-filter:blur(12px);
  border:1.5px solid rgba(255,209,102,.42);box-shadow:0 16px 48px rgba(0,0,0,.65)}
.gld-panel-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
.gld-panel-h h3{margin:0;font-size:17px;color:#ffd166}

/* Carte Salon Coop flottante sur le Bastion 3D */
.gld-salon-float{pointer-events:auto;width:min(760px,100%);padding:13px 16px;border-radius:16px;
  background:linear-gradient(155deg,rgba(24,14,52,.86),rgba(12,8,28,.90));backdrop-filter:blur(10px);
  border:1.5px solid rgba(192,132,252,.55);box-shadow:0 10px 36px rgba(0,0,0,.55)}
.gld-salon-float.ok{border-color:#7cf2a3;background:linear-gradient(155deg,rgba(16,42,32,.86),rgba(10,18,26,.90))}
.gld-sf-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.gld-sf-top b{font-size:14.5px;color:#fff8ec}
.gld-sf-sub{margin:5px 0 0;font-size:12px;color:rgba(235,228,255,.84);line-height:1.4}
.gld-sf-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:9px}
.gld-inp{padding:8px 11px;border-radius:10px;border:1.5px solid rgba(255,255,255,.22);background:rgba(8,5,18,.82);color:#fff;font:700 13px Inter,sans-serif;box-sizing:border-box}
.gld-inp.full{width:100%;margin-bottom:8px}
.gld-inp.code{width:136px;text-transform:uppercase;letter-spacing:.16em;text-align:center}
.gld-duo{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
.gld-sq{padding:8px 10px;border-radius:11px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12)}
.gld-sq b{display:block;font-size:11.5px;color:#ffd166;margin-bottom:5px}
.gld-sq-list{display:flex;gap:5px;flex-wrap:wrap}
.gld-mini{display:inline-flex;align-items:center;gap:4px;padding:2px 7px 2px 3px;border-radius:999px;background:rgba(10,6,22,.78);border:1px solid rgba(255,255,255,.14);font:700 10.5px Inter,sans-serif}
.gld-mini .por{width:22px;height:22px;margin:0;border-width:1px}

/* Dock inférieur élégant */
.gld-dock{pointer-events:auto;display:flex;align-items:center;justify-content:center;gap:8px;padding:10px 14px calc(12px + var(--sb,0px));
  background:linear-gradient(0deg,rgba(10,6,22,.90),rgba(10,6,22,.35) 75%,transparent);flex-wrap:wrap}
.gld-tab{padding:9px 16px;border-radius:999px;border:1.5px solid rgba(255,255,255,.22);background:rgba(20,13,40,.82);color:#eee8ff;
  font:800 12.5px Inter,sans-serif;cursor:pointer;backdrop-filter:blur(8px);transition:transform .15s,border-color .15s}
.gld-tab:hover{border-color:#ffd166;transform:translateY(-1px)}
.gld-tab.on{background:linear-gradient(180deg,#ffe08a,#f59e0b);color:#1f1100;border-color:#ffe8a3;box-shadow:0 4px 18px rgba(245,158,11,.4)}

/* Cartes internes (Création, Tiers, Boss, Campagne, Membres, Missions) */
.gld-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-top:8px}
.gld-card{padding:13px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12)}
.gld-card h4{margin:0 0 7px;font-size:14.5px;color:#ffd166}
.gld-card p{margin:0 0 8px;font-size:12.5px;color:rgba(235,228,255,.82)}
.gld-warn{padding:8px 12px;border-radius:10px;background:rgba(255,90,95,.18);border:1px solid rgba(255,90,95,.55);font-size:12px;margin:8px 0 0;color:#ffd6d8}
.gld-toast{pointer-events:auto;align-self:center;margin:4px 14px 0;padding:7px 14px;border-radius:999px;background:rgba(255,209,102,.18);border:1px solid #ffd166;color:#fff6dc;font:700 12px Inter,sans-serif;backdrop-filter:blur(6px)}
.gld-toast.bad{background:rgba(255,90,95,.22);border-color:#ff5a5f}
.gld-tiers{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:11px}
.gld-tbtn{padding:10px;border-radius:12px;border:1.5px solid rgba(255,255,255,.14);background:rgba(18,12,34,.75);color:#fff;text-align:left;cursor:pointer}
.gld-tbtn.on{border-color:var(--tc,#ffd166);background:color-mix(in srgb,var(--tc,#ffd166) 16%,rgba(18,12,34,.88));box-shadow:0 0 14px color-mix(in srgb,var(--tc,#ffd166) 28%,transparent)}
.gld-tbtn b{display:block;font-size:13px;color:var(--tc,#ffd166)}.gld-tbtn small{display:block;font-size:11px;color:rgba(235,228,255,.8);margin-top:2px;line-height:1.3}
.gld-bosses{display:grid;grid-template-columns:repeat(auto-fit,minmax(235px,1fr));gap:9px;margin-bottom:10px}
.gld-bcard{display:flex;align-items:center;gap:10px;padding:10px;border-radius:13px;border:1.5px solid rgba(255,255,255,.14);background:rgba(20,14,38,.78);cursor:pointer;text-align:left;color:#fff;transition:border-color .15s,background .15s}
.gld-bcard:hover{border-color:rgba(255,209,102,.55)}
.gld-bcard.on{border-color:#ffd166;background:rgba(255,209,102,.15);box-shadow:0 0 16px rgba(255,209,102,.2)}
.gld-bcard .por{width:52px;height:52px;flex:none;margin:0}
.gld-bcard > div{min-width:0;flex:1}
.gld-bcard b{display:block;font-size:13.5px;color:#ffd166}.gld-bcard small{display:block;font-size:11px;color:rgba(235,228,255,.8);margin-top:2px;line-height:1.3}
.gld-ico{width:15px;height:15px;display:inline-block;vertical-align:-2px;flex:none}
.gld-tab{position:relative;display:inline-flex;align-items:center;gap:6px;padding:9px 15px;border-radius:999px;border:1.5px solid rgba(255,255,255,.22);background:rgba(20,13,40,.82);color:#eee8ff;font:800 12.5px Inter,sans-serif;cursor:pointer;backdrop-filter:blur(8px);transition:transform .15s,border-color .15s}
.gld-tab .gbdg{position:absolute;top:-5px;right:-4px;min-width:17px;height:17px;padding:0 4px;border-radius:99px;background:#ff4d5a;color:#fff;font:800 10px/17px Inter,sans-serif;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,.5)}
.gld-shop-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:9px;margin-top:8px}
.gld-sitem{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 10px;border-radius:14px;background:rgba(255,255,255,.05);border:1.5px solid rgba(255,255,255,.12);text-align:center;position:relative}
.gld-sitem.done{opacity:.5}
.gld-sitem .por{width:54px;height:54px;margin:0}
.gld-sitem b{font-size:13px;color:#fff7e6;line-height:1.2}
.gld-sitem small{font-size:11px;color:#c7bce6;line-height:1.25}
.gld-sitem .btn{width:100%;margin-top:auto;min-height:36px;padding:6px 10px;font-size:12px}
.gld-new{position:absolute;top:7px;right:7px;padding:2px 6px;border-radius:99px;background:linear-gradient(90deg,#38bdf8,#6366f1);color:#fff;font:800 9.5px/1.2 Inter,sans-serif;letter-spacing:.3px}
.gld-don{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:9px;margin-bottom:12px}
.gld-dcard{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 13px;border-radius:14px;background:linear-gradient(155deg,rgba(255,209,102,.12),rgba(20,12,42,.82));border:1.5px solid rgba(255,209,102,.35)}
.gld-dcard b{display:block;font-size:13.5px;color:#ffd166}.gld-dcard small{display:block;font-size:11px;color:#dfd7f7;margin-top:2px}
.gld-lvlbar{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:13px;background:rgba(255,255,255,.05);border:1px solid rgba(255,209,102,.25);margin-bottom:10px;flex-wrap:wrap}
.gld-lvlbar b{color:#ffd166;font-size:13px}.gld-lvlbar small{color:#cfc5eb;font-size:11.5px}
.short .gld-top{padding:4px 10px}.short .gld-dock{padding:6px 10px;gap:5px}.short .gld-tab{padding:6px 11px;font-size:11.5px}
.gld-best{display:inline-block;margin-top:4px;padding:2px 8px;border-radius:999px;background:rgba(124,242,163,.16);border:1px solid rgba(124,242,163,.42);color:#9bf7be;font:800 10.5px Inter,sans-serif}
.gld-milestones{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 12px}
.gld-ms{flex:1 1 88px;padding:6px 7px;border-radius:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.12);text-align:center;font-size:10.5px}
.gld-ms b{display:block;color:#ffd166;font-size:11.5px}
.gld-ch{margin-bottom:12px;padding:11px 13px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.12)}
.gld-ch-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap}
.gld-ch-h b{font-size:14.5px;color:#ffd166}.gld-ch-h small{font-size:11.5px;color:#d6ccf0}
.gld-stages{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:7px}
.gld-st{padding:9px;border-radius:11px;border:1.5px solid rgba(255,255,255,.14);background:rgba(18,12,34,.72);color:#fff;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:2px}
.gld-st.cur{border-color:#ffd166;background:rgba(255,209,102,.15);box-shadow:0 0 12px rgba(255,209,102,.22)}
.gld-st.done{border-color:#5fbf4e;background:rgba(95,191,78,.1)}
.gld-st.lock,.gld-st:disabled{opacity:.45;cursor:default}
.gld-st b{font-size:12px;color:#fff6dc}.gld-st small{font-size:10.5px;color:#cfc5eb}.gld-st em{font-style:normal;font-size:10.5px;font-weight:800;color:#ffd166;margin-top:2px}
.gld-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:11px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);margin-bottom:6px}
.gld-row.on{border-color:#ffd166;background:rgba(255,209,102,.12)}
.gld-row b{font-size:13px}.gld-row small{display:block;font-size:11px;color:rgba(230,222,255,.72)}
.gld-mbar{height:7px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden;margin:5px 0}
.gld-mbar i{display:block;height:100%;background:linear-gradient(90deg,#ffd166,#7cf2a3)}

/* HUD du Raid Auto 3D (Grande Map 10x) */
.raid-hud{position:fixed;inset:0;pointer-events:none;z-index:8;font-family:Inter,system-ui,sans-serif}
.raid-top{position:fixed;top:calc(6px + var(--st,0px));left:calc(8px + var(--sl,0px));right:calc(8px + var(--sr,0px));display:flex;align-items:center;justify-content:space-between;gap:8px;pointer-events:auto;flex-wrap:wrap}
.raid-pill{padding:6px 13px;border-radius:99px;background:rgba(12,8,26,.88);border:1.5px solid rgba(255,209,102,.55);color:#fff6dc;font:800 12px/1.2 Inter,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.5)}
.raid-pill small{color:#7cf2a3;font-weight:700;margin-left:6px}
.raid-tools{display:flex;gap:6px;flex-wrap:wrap}
.raid-bot{position:fixed;left:calc(8px + var(--sl,0px));right:calc(8px + var(--sr,0px));bottom:calc(8px + var(--sb,0px));display:flex;align-items:flex-end;justify-content:space-between;gap:8px;pointer-events:none;flex-wrap:wrap}
.raid-teams{display:flex;flex-direction:column;gap:5px;pointer-events:auto}
.raid-team{display:flex;gap:5px;flex-wrap:wrap}
.raid-u{width:64px;padding:4px 5px;border-radius:10px;background:rgba(12,8,26,.86);border:1px solid rgba(110,180,255,.5);color:#fff;font-size:10px;text-align:center}
.raid-u.ally{border-color:rgba(124,242,163,.55)}.raid-u.ko{opacity:.38;filter:grayscale(1);border-color:rgba(255,90,95,.5)}
.raid-u b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10px}
.raid-u i{display:block;height:4px;border-radius:99px;background:rgba(255,255,255,.16);overflow:hidden;margin-top:3px}
.raid-u i em{display:block;height:100%;background:#5eead4}.raid-u.ally i em{background:#86efac}.raid-u.ko i em{background:#ff5a5f}
.raid-log{max-width:290px;padding:7px 11px;border-radius:10px;background:rgba(12,8,26,.82);border:1px solid rgba(255,255,255,.16);font-size:11.5px;color:#efe9ff;line-height:1.32}

/* Barre % Boss & Tour Coop en combat manuel */
.gld-bossbar{position:fixed;bottom:calc(126px + var(--sb,0px));left:50%;transform:translateX(-50%);z-index:12;width:min(440px,calc(100vw - 24px));
  padding:6px 12px;border-radius:12px;background:rgba(12,7,26,.88);border:1.5px solid rgba(255,209,102,.55);color:#fff6ec;font-family:Inter,sans-serif;pointer-events:none;box-shadow:0 6px 20px rgba(0,0,0,.55)}
.gld-bb-top{display:flex;justify-content:space-between;align-items:center;font:800 11.5px Inter,sans-serif;margin-bottom:4px}
.gld-bb-top em{font-style:normal;color:#ffd166}
.gld-bb-track{position:relative;height:8px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden}
.gld-bb-fill{height:100%;background:linear-gradient(90deg,#f59e0b,#ef4444,#a855f7);transition:width .25s}
.gld-bb-marks{display:flex;justify-content:space-between;margin-top:3px;font:700 9.5px Inter,sans-serif;color:rgba(235,228,255,.55)}
.gld-bb-marks span.hit{color:#7cf2a3}
.gld-turn-banner{position:fixed;bottom:calc(182px + var(--sb,0px));left:50%;transform:translateX(-50%);z-index:13;padding:6px 14px;border-radius:99px;
  background:rgba(88,28,135,.92);border:1.5px solid #d8b4fe;color:#fff;font:800 12px Inter,sans-serif;display:flex;align-items:center;gap:8px}
@media(max-width:640px){.gld-tiers,.gld-duo{grid-template-columns:1fr}}
`;

  /* ==================== 3 TIERS DE DIFFICULTÉ (BOSS SUPER DURS) ==================== */
  const TIERS = [
    {
      id: 1, name: 'Tier I — Éveillé', col: '#fbbf24',
      sub: 'Boss très solide · pertes probables · 100 % difficile',
      lvOff: 3, p1Hp: 1.0, p1Atk: 1.05, p1Extra: 0,
      bossGh: 14, bossAtk: 1.45, rageStep: 0.14, rewMul: 1.0, gearTier: 2
    },
    {
      id: 2, name: 'Tier II — Cataclysme', col: '#f97316',
      sub: 'Boss coriace · vrai défi tactique à 2 joueurs',
      lvOff: 5, p1Hp: 1.2, p1Atk: 1.2, p1Extra: 1,
      bossGh: 20, bossAtk: 1.58, rageStep: 0.15, rewMul: 1.75, gearTier: 3
    },
    {
      id: 3, name: 'Tier III — Cauchemar', col: '#ef4444',
      sub: 'Boss impitoyable · survie extrême · récompenses massives au %',
      lvOff: 12, p1Hp: 1.85, p1Atk: 1.85, p1Extra: 4,
      bossGh: 52, bossAtk: 2.35, rageStep: 0.24, rewMul: 2.8, gearTier: 3
    }
  ];

  const PCT_TIERS = [
    { min: 100, name: 'VAINCU (100 %)', col: '#ffd166', mul: 1.15, chest: true, gear: true, craft: 2 },
    { min: 75,  name: 'Palier Platine (75 %+)', col: '#67e8f9', mul: 0.88, chest: false, gear: true, craft: 2 },
    { min: 50,  name: 'Palier Or (50 %+)', col: '#fbbf24', mul: 0.65, chest: false, gear: false, craft: 1 },
    { min: 25,  name: 'Palier Argent (25 %+)', col: '#cbd5e1', mul: 0.42, chest: false, gear: false, craft: 1 },
    { min: 10,  name: 'Palier Bronze (10 %+)', col: '#d97706', mul: 0.22, chest: false, gear: false, craft: 0 }
  ];

  const RAIDS = [
    {
      id: 'r_volcan', name: 'Bastion du Magma', sub: 'Armée de cendres · Boss Géant Kaldera + 2 Gardes', env: 'volcan',
      waves: [['orque', 'gobelin', 'hyene', 'bandit', 'orque', 'salamandre'], ['troll', 'berserker', 'forban', 'sorciere', 'troll', 'ogre']],
      extraFoes: ['berserker', 'troll', 'sorciere', 'ogre', 'orquechef'],
      boss: 'kaldera', bossName: 'Kaldera · Colosse du Magma',
      bossGuards: ['berserker', 'sorciere'],
      rew: { gold: 1350, pearl: 34, medal: 44, steel: 40 }
    },
    {
      id: 'r_abysse', name: 'Citadelle des Abysses', sub: 'Garde abyssale · Boss Géant Léviathan + 2 Gardes', env: 'plage',
      waves: [['forban', 'harpon', 'crocodile', 'forban', 'corbeau', 'sarn'], ['givreux', 'troll', 'harpon', 'mage', 'givreux', 'crocodile']],
      extraFoes: ['givreux', 'mage', 'crocodile', 'troll', 'harpon'],
      boss: 'leviathan', bossName: 'Léviathan · Souverain des Abysses',
      bossGuards: ['givreux', 'mage'],
      rew: { gold: 1750, pearl: 45, medal: 58, steel: 50 }
    },
    {
      id: 'r_valkor', name: 'Catacombes de Valkor', sub: 'Légion squelettique · Roi Nécromancien Valkor + 3 Gardes', env: 'nuit',
      waves: [['squelette', 'squelette', 'necro', 'chauvesouris', 'assassin', 'squelette'], ['necro', 'chevalier', 'squelette', 'sorciere', 'assassin', 'sentinelle']],
      extraFoes: ['necro', 'chevalier', 'squelette', 'assassin', 'sentinelle'],
      boss: 'dj_valkor', bossName: 'Valkor · Roi Nécromancien',
      bossGuards: ['squelette', 'necro', 'squelette'],
      rew: { gold: 2100, pearl: 54, medal: 70, steel: 58 }
    },
    {
      id: 'r_glaciaris', name: 'Banquise de Glaciaris', sub: 'Meute glaciale · Scolopendre de Givre + 2 Gardes', env: 'glacier',
      waves: [['givreux', 'loup', 'yeti', 'harpon', 'givreux', 'ours'], ['yeti', 'givreux', 'mage', 'mammouth', 'givreux', 'troll']],
      extraFoes: ['yeti', 'mammouth', 'givreux', 'mage', 'troll'],
      boss: 'dj_glaciaris', bossName: 'Glaciaris · Scolopendre de Givre',
      bossGuards: ['yeti', 'givreux'],
      rew: { gold: 2350, pearl: 60, medal: 78, steel: 64 }
    },
    {
      id: 'r_neant', name: 'Trône du Roi Damné', sub: 'Légion d’ombres · Boss Géant Nihil + 3 Gardes', env: 'nuit',
      waves: [['squelette', 'assassin', 'chauvesouris', 'mage', 'squelette', 'panthere'], ['chevalier', 'sentinelle', 'necro', 'panthere', 'chevalier', 'assassin']],
      extraFoes: ['chevalier', 'necro', 'sentinelle', 'assassin', 'paladin'],
      boss: 'nihil', bossName: 'Nihil · Roi Damné',
      bossGuards: ['chevalier', 'necro', 'assassin'],
      rew: { gold: 2650, pearl: 68, medal: 88, steel: 72 }
    },
    {
      id: 'r_abysmalis', name: 'Abîme d’Abysmalis', sub: 'Garde Impériale · Empereur Abysmalis + 3 Gardes', env: 'nuit',
      waves: [['paladin', 'assassin', 'necro', 'sentinelle', 'chevalier', 'mage'], ['sentinelle', 'paladin', 'necro', 'manticore', 'chevalier', 'assassin']],
      extraFoes: ['paladin', 'sentinelle', 'necro', 'manticore', 'chevalier'],
      boss: 'dj_abysmalis', bossName: 'Abysmalis · Empereur de l’Abîme',
      bossGuards: ['sentinelle', 'necro', 'paladin'],
      rew: { gold: 3200, pearl: 84, medal: 110, steel: 88 }
    }
  ];

  /* ==================== CAMPAGNE COOP DE GUILDE (3 CHAPITRES · 15 ÉTAPES) ==================== */
  const CAMP_COOP = [
    {
      ch: 1, title: 'Chapitre I — La Brèche des Cendres', env: 'volcan',
      desc: 'Unis tes dragons à ceux de ton allié, 10 en tout, pour repousser les légions volcaniques jusqu’à Kaldera.',
      stages: [
        { id: 1, n: 'Avant-poste de lave', lvOff: 0, waves: [['orque', 'gobelin', 'hyene', 'bandit', 'orque', 'gobelin']], rew: { gold: 550, steel: 16, medal: 15 } },
        { id: 2, n: 'Pont de basalte', lvOff: 1, waves: [['orque', 'bandit', 'sorciere', 'hyene', 'orque'], ['troll', 'forban', 'gobelin', 'sorciere', 'bandit']], rew: { gold: 650, steel: 20, medal: 18 } },
        { id: 3, n: 'Forges embrasées', lvOff: 2, waves: [['troll', 'berserker', 'sorciere', 'orque', 'forban', 'hyene']], rew: { gold: 780, pearl: 12, steel: 22, medal: 22 } },
        { id: 4, n: 'Garde de cendre', lvOff: 3, waves: [['berserker', 'troll', 'sorciere', 'forban', 'orque'], ['berserker', 'troll', 'mage', 'sorciere', 'chevalier']], rew: { gold: 920, pearl: 16, steel: 26, medal: 26 } },
        { id: 5, n: 'Boss : Kaldera', lvOff: 4, boss: true, waves: [['troll', 'berserker', 'sorciere', 'orque', 'forban'], [{ id: 'kaldera', giant: true, gh: 9.5, ax: 1.35 }]], rew: { gold: 1500, pearl: 30, steel: 40, medal: 45, chest: 1 } }
      ]
    },
    {
      ch: 2, title: 'Chapitre II — Le Siège de la Banquise', env: 'glacier',
      desc: 'Affronte les tempêtes de givre et les colosses glacés aux côtés de ton allié, en escouade réunie.',
      stages: [
        { id: 6, n: 'Rive gelée', lvOff: 4, waves: [['givreux', 'harpon', 'crocodile', 'corbeau', 'forban', 'givreux']], rew: { gold: 950, steel: 26, medal: 25 } },
        { id: 7, n: 'Faille polaire', lvOff: 5, waves: [['givreux', 'mage', 'harpon', 'troll', 'corbeau'], ['givreux', 'crocodile', 'mage', 'berserker', 'harpon']], rew: { gold: 1100, pearl: 18, steel: 30, medal: 30 } },
        { id: 8, n: 'Bastion de glace', lvOff: 6, waves: [['troll', 'givreux', 'mage', 'sentinelle', 'harpon', 'crocodile']], rew: { gold: 1250, pearl: 22, steel: 34, medal: 34 } },
        { id: 9, n: 'Garde abyssale', lvOff: 7, waves: [['givreux', 'sentinelle', 'mage', 'troll', 'harpon'], ['chevalier', 'givreux', 'mage', 'troll', 'sentinelle']], rew: { gold: 1400, pearl: 26, steel: 38, medal: 38 } },
        { id: 10, n: 'Boss : Léviathan', lvOff: 8, boss: true, waves: [['givreux', 'sentinelle', 'mage', 'troll', 'harpon'], [{ id: 'leviathan', giant: true, gh: 13.5, ax: 1.55 }]], rew: { gold: 2100, pearl: 42, steel: 54, medal: 60, chest: 1 } }
      ]
    },
    {
      ch: 3, title: 'Chapitre III — La Citadelle de la Brume', env: 'nuit',
      desc: 'Assaut coopératif ultime au Cœur du Néant. Coordination et endurance indispensables.',
      stages: [
        { id: 11, n: 'Portes d’obsidienne', lvOff: 8, waves: [['squelette', 'assassin', 'necro', 'chauvesouris', 'chevalier', 'mage']], rew: { gold: 1500, pearl: 26, steel: 40, medal: 42 } },
        { id: 12, n: 'Allée des spectres', lvOff: 9, waves: [['assassin', 'necro', 'panthere', 'chevalier', 'squelette'], ['sentinelle', 'necro', 'assassin', 'mage', 'chevalier']], rew: { gold: 1700, pearl: 32, steel: 46, medal: 48 } },
        { id: 13, n: 'Sanctuaire brisé', lvOff: 10, waves: [['chevalier', 'sentinelle', 'necro', 'assassin', 'panthere', 'mage']], rew: { gold: 1900, pearl: 36, steel: 52, medal: 55 } },
        { id: 14, n: 'Légion de l’Abîme', lvOff: 11, waves: [['chevalier', 'sentinelle', 'necro', 'panthere', 'assassin'], ['chevalier', 'sentinelle', 'necro', 'mage', 'berserker', 'assassin']], rew: { gold: 2150, pearl: 42, steel: 58, medal: 62 } },
        { id: 15, n: 'Boss Final : Nihil', lvOff: 12, boss: true, waves: [['chevalier', 'sentinelle', 'necro', 'assassin', 'mage'], [{ id: 'nihil', giant: true, gh: 19.0, ax: 1.75 }]], rew: { gold: 3200, pearl: 70, steel: 85, medal: 95, chest: 1 } }
      ]
    }
  ];

  const MISSIONS = [
    { id: 'm1', t: 'Lancer 1 Raid coop en direct avec un membre de la guilde', goal: 1, rew: { gold: 600, pearl: 15 } },
    { id: 'm2', t: 'Infliger au moins 25 % à un Boss de Raid (ou le vaincre)', goal: 1, rew: { gold: 1200, pearl: 30, gems: 30 } },
    { id: 'm3', t: 'Terrasser 15 ennemis sur la Grande Arène 3D', goal: 15, rew: { steel: 45, medal: 25 } },
    { id: 'm4', t: 'Réussir 2 étapes de Campagne Coop de Guilde', goal: 2, rew: { gold: 1000, pearl: 25, medal: 35 } }
  ];

  const RECHARGE = 30000;

  const st = {
    tab: 'hub', raidIdx: 0, tierIdx: 0, campSel: 0, note: '', noteBad: 0,
    active: false, raid: null,
    hubBuilt: false, hubSig: '', hubModels: [], hubOrbs: [], hubRing: null,
    srv: { v: undefined, t: 0, busy: 0, err: '', qui: '' },
    f: {}, pend: 0, conf: { kick: '', leave: 0 }, act: 0,
    camWide: true
  };

  /* ==================== SALON DE GUILDE EN DIRECT (FIABILISÉ SUR /api/duel) ==================== */
  const L2K = { b: 'basic', s: 'special', d: 'special2', u: 'ult' };
  const K2L = { basic: 'b', special: 's', special2: 'd', ult: 'u' };
  const RX = /^(\d+)([bsdu])(\d+)~([0-9a-z-]+)$/i;

  const GC = {
    on: 0, connecting: 0, host: 0, moi: 0, code: '', seul: 0, pp: null,
    runId: 0, lastEt: '', a: [], ai: [], err: '', lastSig: '',
    waitSince: 0, watchT: 0
  };

  function duelEtat() { return window.Duel ? Duel.etat : null; }
  function gcSend(patch) {
    if (!GC.on) return;
    try {
      const NET = _('NET');
      Object.assign(NET.me, patch);
      for (const k in NET.me) if (NET.me[k] == null) delete NET.me[k];
      if (window.Duel && Duel.dispo() && Duel.etat && Duel.etat.code) {
        Duel.envoyer(patch);
      } else {
        _('netSet')(patch);
      }
    } catch (e) { }
  }
  function gcPair() {
    if (!GC.on) return null;
    const D = duelEtat();
    if (D && D.pair && D.la) return D.pair;
    const NET = _('NET');
    const found = (NET && NET.peers || []).find(x => x.p && (x.p.fx || x.p.mo === 'gld'));
    return found ? found.p : null;
  }
  const gcDeux = () => !!(GC.on && !GC.seul && gcPair() && gcPair().fx);
  const gcLocal = () => !GC.on || !!GC.seul;

  function mySpecsStr() {
    const SV = _('SV'), gm = ensureSave(), byId = _('byId'), gearB = _('gearB');
    const ids = gm.t.filter(id => SV.owned[id] && byId(id)).slice(0, 5);
    const r1 = x => Math.round((+x || 0) * 10) / 10;
    return ids.map(id => {
      const o = SV.owned[id]; let g = null; try { g = gearB(id) } catch (e) { } g = g || {};
      const mArr = (window.Maitrise && Maitrise.niveaux) ? Maitrise.niveaux(id) : [1, 1, 1, 1];
      return [id, o.l | 0 || 1, o.s | 0, r1(g.atk), r1(g.hp), r1(g.spd), r1(g.def), mArr.join('')].join('~');
    }).join(',');
  }
  function parseSpecsStr(str, ownFlag) {
    const byId = _('byId'), out = [];
    String(str || '').split(',').filter(Boolean).slice(0, 5).forEach((e, i) => {
      const a = e.split('~'), id = a[0], c = byId(id);
      if (!c) return;
      const g = { atk: +a[3] || 0, hp: +a[4] || 0, spd: +a[5] || 0, def: +a[6] || 0 };
      const ms = String(a[7] || '1111');
      const m = [0, 1, 2, 3].map(j => Math.max(1, Math.min(7, +ms[j] || 1)));
      out.push({ id, l: Math.max(1, +a[1] || 1), s: Math.max(0, +a[2] || 0), g: (g.atk || g.hp || g.spd || g.def) ? g : 0, m, k: ownFlag * 100 + i, gOwn: ownFlag });
    });
    return out;
  }

  function gcCreate() {
    if (GC.connecting) return;
    if (!window.Duel || !Duel.dispo()) { GC.err = 'Serveur temps réel indisponible : vérifie ta connexion.'; return _('render')() }
    gcQuit(true);
    const S = _('S');
    S.gldNet = 1; window.__nop2p = true;
    GC.connecting = 1; GC.err = ''; GC.lastSig = '';
    Duel.creer(5);
    _('render')();
  }
  function gcJoinCode(raw) {
    if (GC.connecting) return;
    const inp = document.getElementById('gld-live-code');
    const src = (inp && inp.value) || raw || st.f['gld-live-code'] || '';
    const code = String(src).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
    if (code.length !== 5) { GC.err = 'Entre un code de salon à 5 lettres.'; return _('render')() }
    if (!window.Duel || !Duel.dispo()) { GC.err = 'Serveur temps réel indisponible : vérifie ta connexion.'; return _('render')() }
    gcQuit(true);
    const S = _('S');
    S.gldNet = 1; window.__nop2p = true;
    GC.connecting = 1; GC.err = ''; GC.lastSig = '';
    Duel.rejoindre(code);
    _('render')();
  }
  function gcQuit(silent) {
    const S = _('S'), was = GC.on || GC.connecting || S.gldNet;
    if (was) { try { if (window.Duel) Duel.quitter() } catch (e) { } }
    S.gldNet = 0; window.__nop2p = false;
    if (S.pvp && S.pvp.state === 'gld') S.pvp = null;
    if (was) {
      const N = _('NET');
      ['mo', 'n', 'h', 'v', 'fx', 'ok', 'et', 'dx', 'a', 'ai'].forEach(k => { if (N && N.me) delete N.me[k] });
    }
    Object.assign(GC, { on: 0, connecting: 0, host: 0, moi: 0, code: '', seul: 0, pp: null, runId: 0, lastEt: '', a: [], ai: [], lastSig: '' });
    st.hubSig = '';
    if (!silent) _('render')();
  }

  function onJoin(code, host) {
    const S = _('S'), SV = _('SV');
    ensureSave();
    Object.assign(GC, { on: 1, connecting: 0, host: host ? 1 : 0, moi: host ? 0 : 1, code, seul: 0, pp: null, runId: 0, lastEt: '', a: [], ai: [], err: '', lastSig: '' });
    S.pvp = { code, host: !!host, state: 'gld', f: 5 };
    gcSend({ mo: 'gld', n: (SV.name || monNom() || 'Lieur').slice(0, 16), h: host ? 1 : 0, v: _('PVPV'), fx: mySpecsStr(), ok: 1, et: '', dx: '', a: '', ai: '' });
    S.screen = 'guilde';
    st.hubSig = '';
    onNet();
    _('render')();
  }

  function onNet() {
    const D = duelEtat();
    if (GC.connecting && D && D.bad && D.msg) {
      GC.connecting = 0;
      GC.err = D.msg;
      _('S').gldNet = 0; window.__nop2p = false;
      return _('render')();
    }
    if (!GC.on) return;
    const p = gcPair();
    if (p) GC.pp = p;

    if (!GC.host && p && p.et && p.et !== GC.lastEt) {
      const parts = String(p.et).split(':');
      const runId = +parts[0] || 0, kind = parts[1], param = parts[2] || '', seed = +parts[3] || 12345;
      if (runId && kind) {
        if (kind === 'raid') {
          GC.lastEt = p.et;
          GC.runId = runId;
          const [ri, ti] = param.split('.').map(x => +x || 0);
          st.raidIdx = ri; st.tierIdx = ti;
          GC.a = []; GC.ai = []; GC.seul = 0;
          gcSend({ a: runId + '#' });
          startRaidAuto({ runId, raidIdx: ri, tierIdx: ti, seed, p0Str: p.fx, p1Str: mySpecsStr(), n0: p.n || 'Hôte', n1: (_('SV').name || monNom() || 'Allié').slice(0, 16) });
          return;
        }
        if (kind === 'boss') {
          if (!p.dx) return; // Attend que dx soit présent avant de consommer p.et !
          GC.lastEt = p.et;
          GC.runId = runId;
          const [ri, ti] = param.split('.').map(x => +x || 0);
          GC.a = []; GC.ai = []; GC.seul = 0;
          gcSend({ a: runId + '#' });
          launchManualPhaseFromSync(ri, ti, seed, p.dx, p.n || 'Hôte', (_('SV').name || monNom() || 'Allié').slice(0, 16), p.fx, mySpecsStr());
          return;
        }
        if (kind === 'camp') {
          GC.lastEt = p.et;
          GC.runId = runId;
          const stageId = +param || 1;
          GC.a = []; GC.ai = []; GC.seul = 0;
          gcSend({ a: runId + '#' });
          startCampStage(stageId, { runId, seed, p0Str: p.fx, p1Str: mySpecsStr(), n0: p.n || 'Hôte', n1: (_('SV').name || monNom() || 'Allié').slice(0, 16) });
          return;
        }
        if (kind === 'win' && runId === GC.runId) {
          GC.lastEt = p.et;
          const G = _('G');
          if (G && G.gcoop && !G.over) {
            G.units.forEach(e => { if (e.team === 1 && !e.dead) { try { _('die')(e); } catch (er) { e.hp = 0; e.dead = true; } } });
            try { _('checkEnd')(); } catch (er) { }
          }
          return;
        }
      }
    }

    if (!GC.host && p && p.sp) {
      const sp = +p.sp === 3 ? 3 : +p.sp === 2 ? 2 : 1;
      if (st.active && st.raid && st.raid.speed !== sp) {
        st.raid.speed = sp;
        updateHud();
      }
      const G = _('G');
      if (G && G.gcoop && _('speed') !== sp) {
        _('speed = ' + sp);
        _('render')();
      }
    }

    // Si le partenaire a quitté le salon en plein combat coop, bascule automatiquement en mode solo pour éviter tout blocage !
    if (D && D.parti && !GC.seul) {
      const G = _('G');
      if (G && G.gcoop && !G.over) {
        st.note = 'Ton allié a quitté la partie : tu prends la main sur toute l’escouade !';
        st.noteBad = 0;
        finirSeul();
        return;
      }
    }

    pump();

    const S = _('S');
    if (S && S.screen === 'guilde' && !st.active) {
      const sig = `${GC.on}|${GC.code}|${p ? p.n : ''}|${p ? p.fx : ''}|${D && D.bad ? D.msg : ''}`;
      if (sig !== GC.lastSig) {
        GC.lastSig = sig;
        st.hubSig = ''; // rafraîchit les dragons de l'allié sur la map 3D
        redessiner();
      }
    }
  }

  function attend(u) {
    const G = _('G');
    if (!G || !G.gcoop || gcLocal()) return false;
    if (u.team === 0) return (u.gOwn | 0) !== GC.moi;
    return !GC.host;
  }
  function isAI(u) {
    const G = _('G');
    if (!G || (G.kind !== 'raid' && G.kind !== 'gcamp')) return false;
    if (u.team === 1) return true;
    if (G.gcoop && !gcLocal()) {
      if ((u.gOwn | 0) !== GC.moi) return true;
      return !!_('SV').auto;
    }
    return !!_('SV').auto;
  }
  function publie(u, k, t) {
    const G = _('G');
    if (!G || !G.gcoop || gcLocal()) return;
    const codeK = K2L[k] || 'b';
    const uIdx = Math.max(0, G.units.indexOf(u));
    const tIdx = Math.max(0, G.units.indexOf(t || u));
    const entry = uIdx + codeK + tIdx + '~' + _('chk')();
    if (u.team === 1) {
      if (!GC.host) return;
      GC.ai.push(entry);
      const payload = { ai: GC.runId + '#' + GC.ai.join('.') };
      gcSend(payload);
      // Ré-émission idempotente de sécurité après 900 ms si un paquet WS est perdu
      const rid = GC.runId;
      setTimeout(() => { if (GC.on && GC.host && GC.runId === rid && !GC.seul) gcSend({ ai: GC.runId + '#' + GC.ai.join('.') }); }, 900);
    } else {
      GC.a.push(entry);
      const payload = { a: GC.runId + '#' + GC.a.join('.') };
      gcSend(payload);
      const rid = GC.runId;
      setTimeout(() => { if (GC.on && GC.runId === rid && !GC.seul) gcSend({ a: GC.runId + '#' + GC.a.join('.') }); }, 900);
    }
  }
  function readActList(s, runId) {
    s = String(s || '');
    const i = s.indexOf('#');
    if (i < 0 || +s.slice(0, i) !== runId) return [];
    return s.slice(i + 1).split('.').filter(Boolean);
  }
  function armWatchdog() {
    if (GC.watchT) return;
    GC.watchT = setInterval(() => {
      const G = _('G');
      if (!G || !G.gcoop || !G.waitNet || G.over) {
        clearInterval(GC.watchT); GC.watchT = 0; GC.waitSince = 0;
        return;
      }
      const D = duelEtat();
      // Si le partenaire a quitté le salon en plein combat coop, bascule automatiquement en mode solo pour éviter tout blocage !
      if (D && D.parti && !GC.seul) {
        st.note = 'Ton allié a quitté la partie : tu prends la main sur toute l’escouade !';
        st.noteBad = 0;
        finirSeul();
        return;
      }

      pump();
    }, 500);
  }
  function pump() {
    const G = _('G');
    if (!G || !G.gcoop || !G.waitNet || G.over || G.waving) { GC.waitSince = 0; return; }
    const u = G.active; if (!u) return;
    if (!attend(u)) { GC.waitSince = 0; G.waitNet = false; return _('aiTurn')(u); }
    if (!GC.waitSince) GC.waitSince = Date.now();
    armWatchdog();
    const p = gcPair() || GC.pp;
    const isFoe = u.team === 1;
    const list = p ? readActList(isFoe ? p.ai : p.a, GC.runId) : [];
    let idx = isFoe ? (G.grcai | 0) : (G.grc | 0);
    const uIdx = G.units.indexOf(u);
    let a = list[idx];
    if (!a) {
      // Garde-fou anti-freeze (18 s pour ne jamais couper une longue cinématique Ultime chez l'hôte)
      if (isFoe && Date.now() - GC.waitSince > 18000) {
        GC.waitSince = 0;
        G.waitNet = false;
        G.grcai = idx + 1;
        return _('aiTurn')(u);
      }
      return;
    }
    let m = RX.exec(a);
    // Si l'entrée courante est en retard d'un coup, cherche une correspondance exacte sur uIdx dans la suite de la file
    if (!m || +m[1] !== uIdx) {
      for (let j = idx + 1; j < Math.min(list.length, idx + 4); j++) {
        const mj = RX.exec(list[j]);
        if (mj && +mj[1] === uIdx) { idx = j; a = list[j]; m = mj; break; }
      }
    }
    const k = m && L2K[m[2]];
    let t = m && G.units[+m[3]];
    if (!m || !k || +m[1] !== uIdx) {
      // Ne bascule plus brutalement en solo (GC.seul = 1) : résout proprement ce tour sans prendre la main sur les dragons de l'allié !
      GC.waitSince = 0;
      if (isFoe) G.grcai = idx + 1; else G.grc = idx + 1;
      G.waitNet = false;
      return _('aiTurn')(u);
    }
    // Si la cible encodée est déjà morte (ex. AoE ou micro-désync), on rabat proprement sur une cible vivante valide
    if (!t || t.dead) {
      const ab = u.tpl && u.tpl[k];
      if (ab && (ab.t === 'allEnemies' || ab.t === 'allAllies' || ab.t === 'self')) t = u;
      else {
        const pool = G.units.filter(x => !x.dead && x.team !== u.team);
        t = pool[0] || u;
      }
    }
    GC.waitSince = 0;
    if (isFoe) G.grcai = idx + 1; else G.grc = idx + 1;
    G.waitNet = false;
    _('use')(k, t);
  }
  function isSpeedLocked() {
    return !!(GC.on && !GC.seul && !GC.host);
  }
  function syncSpeed(v) {
    const sp = +v === 3 ? 3 : +v === 2 ? 2 : 1;
    if (GC.on && GC.host && !GC.seul) gcSend({ sp });
  }

  function finirSeul() {
    GC.seul = 1;
    const G = _('G');
    if (G && G.gcoop) {
      G.waitNet = false;
      if (G.active && G.active.team === 0 && !G.over) {
        G.busy = false; G.sel = null; _('autoTarget')(G.active);
      } else if (G.active && G.active.team === 1 && !G.over) {
        _('aiTurn')(G.active);
      }
      _('render')();
    }
  }

  /* ==================== lot qg 19/12 : matières du Bastion de Guilde ====================
     Avant : colonnes = cylindres brun foncé sans relief coiffés d'une boîte, portail = deux boîtes + une boîte dorée,
     « losanges » unis flottants, disque violet uni. Maintenant : même plan, même nombre d'objets, mais colonnes galbées
     (base, fût, chapiteau) en pierre appareillée (les textures de pierre de l'accueil, QG3D.matiere()), piles du portail
     talutées, linteau de pierre, cristaux à facettes qui prennent la lumière, portail en tourbillon. */
  let PORTAIL_TEX = null;
  function portailTex() {
    if (PORTAIL_TEX) return PORTAIL_TEX;
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
    const g = x.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
    g.addColorStop(0, 'rgba(255,236,255,1)'); g.addColorStop(0.16, 'rgba(206,150,255,.96)'); g.addColorStop(0.5, 'rgba(118,52,206,.84)'); g.addColorStop(0.84, 'rgba(58,22,120,.6)'); g.addColorStop(1, 'rgba(40,12,90,0)');
    x.fillStyle = g; x.fillRect(0, 0, N, N);
    x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
    for (let k = 0; k < 5; k++) {
      x.beginPath();
      for (let i = 0; i <= 60; i++) { const f = i / 60, a = k * 1.2566 + f * 4.4, r = 6 + f * f * N * 0.45, px = N / 2 + Math.cos(a) * r, py = N / 2 + Math.sin(a) * r; if (i) x.lineTo(px, py); else x.moveTo(px, py); }
      x.strokeStyle = 'rgba(226,186,255,.2)'; x.lineWidth = 8; x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 2.5; x.stroke();
    }
    PORTAIL_TEX = new THREE.CanvasTexture(c); PORTAIL_TEX.encoding = THREE.sRGBEncoding;
    return PORTAIL_TEX;
  }
  // multiplie les UV d'une géométrie (les textures de pierre attendent 0,38 par mètre) ; i0..i1 = sommets concernés
  function uvK(g, ku, kv, i0, i1) {
    const u = g.attributes.uv; for (let i = i0 || 0, n = i1 || u.count; i < n; i++) u.setXY(i, u.getX(i) * ku, u.getY(i) * kv);
    return g;
  }

  /* ==================== BASTION DE GUILDE 3D (MAP 3D D'ACCUEIL) ==================== */
  function buildGuildHub3D() {
    const V = _('V'), T3 = _('T3'), byId = _('byId'), buildModel = _('buildModel');
    if (!V || !T3) return;
    const gm = ensureSave();
    const pair = gcPair();
    const sig = gm.t.join(',') + '|' + (pair && pair.fx ? pair.fx : '');
    if (st.hubBuilt && st.hubSig === sig && T3.view && T3.view.children.length > 0) return;

    st.hubBuilt = true;
    st.hubSig = sig;
    st.hubModels = [];
    st.hubOrbs = [];
    st.hubRing = null;

    _('viewClear')('cieux');
    const view = T3.view, rk = _('rockMaps')();

    // Grande cour circulaire du Bastion de Guilde
    const floorMat = new THREE.MeshStandardMaterial({ color: '#423956', map: rk.col, normalMap: rk.nrm, roughness: 0.82, metalness: 0.12 });
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(24, 26, 1.4, 48), floorMat);
    floor.position.y = -0.7; floor.receiveShadow = true; view.add(floor);

    const trimMat = new THREE.MeshStandardMaterial({ color: '#c89b3c', roughness: 0.35, metalness: 0.72 });
    const mm = window.QG3D && QG3D.matiere ? QG3D.matiere().mur : null;   // lot qg 19/12 : pierre appareillée de l'accueil
    const stoneMat = new THREE.MeshStandardMaterial({ color: mm ? '#6b6680' : '#2b223d', map: mm ? mm.col : rk.col, normalMap: mm ? mm.nrm : null, roughness: 0.86 });
    const daisMat = mm ? new THREE.MeshStandardMaterial({ color: '#4b4562', map: mm.col, normalMap: mm.nrm, roughness: 0.84 }) : stoneMat;   // estrade plus sombre que les dragons

    // Anneau runique doré au sol + socle central de guilde
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(11.4, 12.1, 64),
      new THREE.MeshBasicMaterial({ toneMapped: false, color: '#ffd166', transparent: true, opacity: 0.65, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; view.add(ring);
    st.hubRing = ring;

    const daisGeo = new THREE.CylinderGeometry(6.8, 7.6, 0.45, 32);
    uvK(daisGeo, 9, 0.2, 0, 66); uvK(daisGeo, 2.6, 2.6, 66);   // flanc : une assise ; dessus : dalles d'un mètre
    const dais = new THREE.Mesh(daisGeo, daisMat);
    dais.position.y = 0.22; view.add(dais);
    const daisRim = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.16, 10, 48), trimMat);
    daisRim.rotation.x = Math.PI / 2; daisRim.position.y = 0.46; view.add(daisRim);

    // 6 Colonnes monumentales en arc arrière (cadre Nord/Est/Ouest : jamais devant la caméra !)
    // lot qg 19/12 : colonne galbée (base, fût, chapiteau) en pierre appareillée ; tailloir doré ; cristal allongé à facettes
    const colGeo = new THREE.LatheGeometry([[1.22, -4.6], [1.22, -4.02], [0.98, -3.78], [0.84, -3.4], [0.7, 3.45], [0.86, 3.92], [1.14, 4.22], [1.14, 4.6]].map(p => new THREE.Vector2(p[0], p[1])), 12);
    { const u = colGeo.attributes.uv, p = colGeo.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), (p.getY(i) + 4.6) * 0.2); }   // tambours d'un mètre
    const capGeo = new THREE.CylinderGeometry(1.36, 1.16, 0.5, 12);
    const orbGeo = new THREE.OctahedronGeometry(0.6, 0); orbGeo.scale(1, 1.6, 1); orbGeo.computeVertexNormals();
    const orbCols = ['#ff7b3a', '#ffd166', '#60a5fa', '#c084fc'];
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.92 + (i / 5) * (Math.PI * 0.84);
      const rx = Math.cos(a) * 18.5, rz = Math.sin(a) * 18.5;
      if (Math.abs(rx) < 6.5 && rz < -14) continue; // laisse l'arche du portail bien dégagée
      const col = new THREE.Mesh(colGeo, stoneMat);
      col.position.set(rx, 4.6, rz); view.add(col);
      const cap = new THREE.Mesh(capGeo, trimMat);
      cap.position.set(rx, 9.3, rz); view.add(cap);
      const orb = new THREE.Mesh(orbGeo, new THREE.MeshStandardMaterial({ color: orbCols[i % 4], emissive: orbCols[i % 4], emissiveIntensity: 0.5, roughness: 0.22, metalness: 0.1, flatShading: true }));
      orb.position.set(rx, 10.7, rz); view.add(orb);
      st.hubOrbs.push({ m: orb, y0: 10.7, ph: i * 0.9 });
    }

    // Arche monumentale du Portail des Raids (au fond Nord, z = -18.5)
    // lot qg 19/12 : piles talutées et linteau en pierre appareillée (avant : trois boîtes), portail en tourbillon (avant : disque uni)
    const pileGeo = uvK(new THREE.CylinderGeometry(1.42, 1.78, 11.5, 4, 1), 2, 2.3).toNonIndexed(); pileGeo.rotateY(Math.PI / 4); pileGeo.computeVertexNormals();
    const gateL = new THREE.Mesh(pileGeo, stoneMat); gateL.position.set(-4.6, 5.75, -18.2); view.add(gateL);
    const gateR = new THREE.Mesh(pileGeo, stoneMat); gateR.position.set(4.6, 5.75, -18.2); view.add(gateR);
    const gateTop = new THREE.Mesh(uvK(new THREE.BoxGeometry(12.6, 2.0, 2.9), 2.5, 0.4), stoneMat); gateTop.position.set(0, 11.8, -18.2); view.add(gateTop);
    const portal = new THREE.Mesh(
      new THREE.CircleGeometry(4.2, 32),
      new THREE.MeshBasicMaterial({ toneMapped: false, color: '#ffffff', map: portailTex(), transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })
    );
    portal.position.set(0, 5.8, -18.2); view.add(portal);
    st.hubOrbs.push({ m: portal, y0: 5.8, ph: 0.4, portal: true });

    // Tes 5 dragons de Guilde placés fièrement en arc sur la cour 3D !
    const mySpecs = parseSpecsStr(mySpecsStr(), 0);
    const pairSpecs = pair && pair.fx ? parseSpecsStr(pair.fx, 1) : [];
    const hasAlly = pairSpecs.length > 0;

    mySpecs.forEach((s, i) => {
      const c = byId(s.id); if (!c || !c.look) return;
      const m = buildModel(c.look, 0, 1.05);
      m.base.visible = false;
      const x = hasAlly ? -5.8 - (i % 2) * 2.4 : (i - (mySpecs.length - 1) / 2) * 3.8;
      const z = hasAlly ? (i - 2) * 3.1 : (i % 2 ? -1.4 : 1.8);
      m.outer.position.set(x, 0.45, z);
      m.outer.rotation.y = hasAlly ? Math.PI * 0.22 : 0;
      view.add(m.outer);
      st.hubModels.push({ m, ph: i * 1.1 });
    });

    // Si un membre de la guilde est connecté dans le Salon, ses 5 dragons apparaissent en 3D face/à côté des tiens !
    pairSpecs.forEach((s, i) => {
      const c = byId(s.id); if (!c || !c.look) return;
      const m = buildModel(c.look, 0, 1.05);
      m.base.visible = false;
      const x = 5.8 + (i % 2) * 2.4;
      const z = (i - 2) * 3.1;
      m.outer.position.set(x, 0.45, z);
      m.outer.rotation.y = -Math.PI * 0.22;
      view.add(m.outer);
      st.hubModels.push({ m, ph: (i + 5) * 1.1 });
    });

    const cam = T3.camera;
    cam.fov = 48; cam.clearViewOffset(); cam.updateProjectionMatrix();
  }

  function hubFrame(t, dt) {
    const T3 = _('T3'), c = T3.camera, V = _('V');
    if (!V) return;
    if (!st.hubBuilt || !st.hubSig || !T3.view || !T3.view.children.length) buildGuildHub3D();
    _('stepFx')(t, dt);
    const ang = Math.sin(t * 0.12) * 0.32;
    const dist = st.tab === 'hub' ? 23.5 : 27.5;
    const height = st.tab === 'hub' ? 10.5 : 13.0;
    c.position.set(Math.sin(ang) * dist, height, Math.cos(ang) * dist);
    c.lookAt(0, 2.8, -2.5);
    if (st.hubRing) st.hubRing.rotation.z = t * 0.14;
    st.hubOrbs.forEach(o => {
      if (o.portal) {
        o.m.rotation.z = t * 0.5;
        o.m.scale.setScalar(0.96 + Math.sin(t * 2.4) * 0.05);
      } else {
        o.m.position.y = o.y0 + Math.sin(t * 2.0 + o.ph) * 0.35;
        o.m.rotation.y = t * 1.1 + o.ph;
      }
    });
    st.hubModels.forEach(h => {
      try { _('idleAnim')(h.m, t + h.ph, c.position) } catch (e) { }
    });
    _('draw')(c);
  }

  /* ==================== SAUVEGARDE LOCALE ==================== */
  const GICO = {
    hub: '<svg class="gld-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-6 9 6"/><path d="M5 10v9M9 10v9M15 10v9M19 10v9M3 19h18"/></svg>',
    raid: '<svg class="gld-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19L19 5M14 5h5v5M5 5l14 14"/></svg>',
    camp: '<svg class="gld-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20l6-12 4 7 3-4 5 9z"/></svg>',
    shop: '<svg class="gld-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l2-4h14l2 4"/><path d="M4 9v11h16V9"/><path d="M9 14h6"/></svg>',
    guild: '<svg class="gld-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/></svg>',
    tok: '<svg class="gld-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" fill="#c084fc" stroke="#f3e8ff" stroke-width="1.6"/><path d="M12 5.8l5 3v4.4c0 2.9-2 5.2-5 6.4-3-1.2-5-3.5-5-6.4V8.8l5-3z" fill="#3b0764"/></svg>'
  };
  function gldToday() {
    const d = new Date(), p2 = n => (n < 10 ? '0' : '') + n;
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  }
  function gldLvlInfo(gxp) {
    const x = Math.max(0, gxp | 0);
    const lv = Math.min(20, 1 + Math.floor(Math.sqrt(x / 80)));
    const curReq = (lv - 1) * (lv - 1) * 80, nxtReq = lv >= 20 ? curReq : lv * lv * 80;
    const pct = lv >= 20 ? 100 : Math.min(100, Math.round(((x - curReq) / Math.max(1, nxtReq - curReq)) * 100));
    return { lv, x, nxtReq, pct, statPct: (lv - 1) * 2, goldPct: (lv - 1) * 3 };
  }
  function ensureSave() {
    const SV = _('SV'), byId = _('byId'), pOwn = _('pOwn');
    if (SV.guild) {
      const m = (SV.guild.m && typeof SV.guild.m === 'object') ? SV.guild.m : {};
      SV.guildM = { m1: m.m1 | 0, m2: m.m2 | 0, m3: m.m3 | 0, m4: 0, cl: Object.assign({}, m.cl || {}), t: [], best: {}, camp: 0, tokens: 0, gxp: 0, donDay: '', donGoldDay: '', shopDay: '', shopBought: {} };
      SV.guild = null;
      try { _('save')() } catch (e) { }
    }
    if (!SV.guildM || typeof SV.guildM !== 'object') SV.guildM = { m1: 0, m2: 0, m3: 0, m4: 0, cl: {}, t: [], best: {}, camp: 0, tokens: 0, gxp: 0, donDay: '', donGoldDay: '', shopDay: '', shopBought: {} };
    const gm = SV.guildM;
    if (!gm.cl || typeof gm.cl !== 'object') gm.cl = {};
    if (!Array.isArray(gm.t)) gm.t = [];
    if (!gm.best || typeof gm.best !== 'object') gm.best = {};
    if (typeof gm.camp !== 'number') gm.camp = 0;
    if (typeof gm.tokens !== 'number') gm.tokens = 0;
    if (typeof gm.gxp !== 'number') gm.gxp = 0;
    const td = gldToday();
    if (gm.shopDay !== td) { gm.shopDay = td; gm.shopBought = {}; gm.shopPicks = null; }
    if (!gm.shopBought || typeof gm.shopBought !== 'object') gm.shopBought = {};
    gm.t = gm.t.filter(id => SV.owned && SV.owned[id] && byId(id)).slice(0, 5);
    if (gm.t.length < 5 && SV.owned) {
      (SV.team || []).forEach(id => { if (gm.t.length < 5 && SV.owned[id] && byId(id) && !gm.t.includes(id)) gm.t.push(id) });
      Object.keys(SV.owned).filter(id => byId(id) && !gm.t.includes(id)).sort((a, b) => pOwn(b) - pOwn(a))
        .forEach(id => { if (gm.t.length < 5) gm.t.push(id) });
    }
    return gm;
  }
  function ready() {
    if (!EV) return 0;
    try {
      if (!enLigne()) return 0;
      if (st.srv.v && !st.srv.v.guilde) return 0;
      const gm = ensureSave(), td = gldToday();
      let n = gm.donDay !== td ? 1 : 0;
      MISSIONS.forEach(ms => { if ((gm[ms.id] || 0) >= ms.goal && !(gm.cl && gm.cl[ms.id])) n++; });
      return n;
    } catch (e) { return 0; }
  }
  /* Escouade IA d'un allié de la guilde (pour jouer en Raid 3D / Campagne Coop même quand aucun ami n'est connecté) */
  function buildAiAllySpecsStr() {
    const SV = _('SV'), R = _('R'), gm = ensureSave(), byId = _('byId');
    const mySpecs = parseSpecsStr(mySpecsStr(), 0);
    const avgLv = mySpecs.length ? Math.max(8, Math.round(mySpecs.reduce((a, x) => a + x.l, 0) / mySpecs.length)) : 15;
    const avgSt = mySpecs.length ? Math.min(5, Math.round(mySpecs.reduce((a, x) => a + (x.s || 0), 0) / mySpecs.length)) : 1;
    const ml = Math.max(1, Math.min(7, 1 + Math.floor(avgLv / 14)));
    const pool = R.filter(c => !c.npc && !c.x && !gm.t.includes(c.id));
    const src = pool.length >= 5 ? pool : R.filter(c => !c.npc && !c.x);
    const picked = src.slice().sort(() => Math.random() - 0.5).slice(0, 5);
    const str = picked.map(c => [c.id, avgLv, avgSt, 12, 12, 4, 6, `${ml}${ml}${ml}${ml}`].join('~')).join(',');
    const otherMb = membres().find(m => !memeNom(m.nom, moi().nom));
    return { str, name: (otherMb ? otherMb.nom : 'Renfort Guilde').slice(0, 16) };
  }
  function gldShopItems() {
    const R = _('R'), SV = _('SV'), byId = _('byId'), gm = ensureSave(), td = gldToday();
    let picks;
    if (Array.isArray(gm.shopPicks) && gm.shopPicks.length) {
      picks = gm.shopPicks.map(id => byId(id)).filter(Boolean);
    } else {
      let h = 2166136261; for (let i = 0; i < td.length; i++) { h ^= td.charCodeAt(i); h = Math.imul(h, 16777619); }
      const rnd = () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const pool = R.filter(c => !c.npc && !c.x && c.rar !== 'C');
      const unowned = pool.filter(c => !SV.owned[c.id]).sort(() => rnd() - 0.5);
      const owned = pool.filter(c => SV.owned[c.id]).sort(() => rnd() - 0.5);
      picks = unowned.slice(0, 3).concat(owned).slice(0, 4);
      gm.shopPicks = picks.map(c => c.id);
    }
    const items = picks.map(c => ({
      key: 'sh_' + c.id, kind: 'shard', id: c.id, qty: 10,
      name: c.name, sub: '+10 éclats', isNew: !SV.owned[c.id],
      cost: c.rar === 'L' ? 420 : c.rar === 'E' ? 280 : 200
    }));
    items.push(
      { key: 'rel_cav', kind: 'rel', rel: 'cav', qty: 8, name: 'Reliques Cavernes ×8', sub: 'Maîtrise de capacités', cost: 180 },
      { key: 'rel_cote', kind: 'rel', rel: 'cote', qty: 8, name: 'Reliques Côte ×8', sub: 'Maîtrise de capacités', cost: 220 },
      { key: 'rel_vol', kind: 'rel', rel: 'vol', qty: 8, name: 'Reliques Volcan ×8', sub: 'Maîtrise de capacités', cost: 260 },
      { key: 'steel100', kind: 'steel', qty: 100, name: '100 Acier de forge', sub: 'Améliorer tes modules', cost: 140 },
      { key: 'sim10', kind: 'sim', qty: 10, name: '10 Cartes de sim.', sub: 'Simuler plus vite', cost: 120 },
      { key: 'ch_or', kind: 'chest', ch: 'or', name: 'Coffre d’or ×1', sub: '3 tirages + équipements', cost: 320 },
      { key: 'ch_leg', kind: 'chest', ch: 'legende', name: 'Coffre légendaire ×1', sub: 'Épique/Lég. + dragon direct', cost: 650 }
    );
    return items;
  }
  const dansGuilde = () => !!(st.srv.v && st.srv.v.guilde);
  function prog(k, n = 1) {
    if (!dansGuilde()) return;
    const gm = ensureSave();
    gm[k] = (gm[k] || 0) + n;
  }

  /* ==================== LIAISON SERVEUR GUILDE ==================== */
  const C = () => window.Compte || null;
  const aLApi = () => { const c = C(); return !!(c && typeof c.appel === 'function' && typeof c.enLigne === 'function') };
  const enLigne = () => { try { return aLApi() && !!C().enLigne() } catch (e) { return false } };
  const monNom = () => { try { const s = C() && C().session(); return s ? s.nom : '' } catch (e) { return '' } };
  const memeNom = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();

  const MSG = {
    reseau: 'Serveur injoignable : vérifie ta connexion et réessaie.',
    hors: 'Il faut être connecté à ton compte en ligne.',
    session: 'Session expirée : reconnecte-toi.',
    trop_de_requetes: 'Trop de requêtes : patiente un peu.'
  };
  function msgDe(er) {
    if (!er) return 'Échec inattendu : réessaie.';
    if (MSG[er.code]) return MSG[er.code];
    if (er.msg) return er.msg;
    if (er.st >= 500) return 'Le serveur a un souci : réessaie dans un moment.';
    return 'Échec inattendu : réessaie.';
  }
  const injoignable = er => !!er && (er.code === 'reseau' || er.code === 'hors' || er.st >= 500 || er.st === 429);

  function redessiner() {
    let S; try { S = _('S') } catch (e) { return }
    if (!S || S.screen !== 'guilde' || st.active) return;
    const a = document.activeElement;
    if (a && a.classList && a.classList.contains('gld-inp')) { st.pend = 1; return }
    st.pend = 0; _('render')();
  }
  function garder(d) {
    if (!d || typeof d !== 'object' || !('guilde' in d)) return;
    st.srv.v = d; st.srv.t = Date.now(); st.srv.err = '';
  }
  function verifierQui() {
    const n = monNom().toLowerCase();
    if (st.srv.qui !== n) { st.srv = { v: undefined, t: 0, busy: 0, err: '', qui: n }; st.conf = { kick: '', leave: 0 } }
  }
  function charger(force) {
    if (!enLigne() || st.srv.busy) return;
    if (!force && st.srv.t && Date.now() - st.srv.t < RECHARGE) return;
    const qui = st.srv.qui;
    st.srv.busy = 1; st.srv.t = Date.now();
    C().appel('GET', '/api/guilde').then(d => {
      if (st.srv.qui !== qui) return;
      garder(d);
    }, er => {
      if (st.srv.qui !== qui) return;
      if (er && er.st === 401) st.srv.err = 'session';
      else if (er && (er.st === 404 || er.st === 405)) st.srv.err = 'absent';
      else st.srv.err = injoignable(er) ? 'injoignable' : (er && er.code) || 'injoignable';
    }).then(() => { if (st.srv.qui === qui) st.srv.busy = 0; redessiner() });
  }
  function agir(meth, chemin, corps, ok) {
    if (st.act) return;
    if (!enLigne()) { st.note = MSG.hors; st.noteBad = 1; return _('render')() }
    st.act = 1; _('render')();
    const qui = st.srv.qui;
    C().appel(meth, chemin, corps).then(d => {
      if (st.srv.qui !== qui) return;
      garder(d);
      st.note = typeof ok === 'function' ? ok(d) : ok; st.noteBad = 0;
    }, er => {
      if (st.srv.qui !== qui) return;
      if (er && er.st === 401) st.srv.err = 'session';
      if (er && er.code === 'pas_de_guilde') { st.srv.t = 0; charger(true) }
      if (er && (er.st === 404 || er.st === 405) && !er.msg) st.srv.err = 'absent';
      st.note = msgDe(er); st.noteBad = 1;
    }).then(() => { st.act = 0; try { _('sfx')('ui') } catch (e) { } redessiner() });
  }

  function membres() { const v = st.srv.v; return (v && v.guilde && Array.isArray(v.membres)) ? v.membres : [] }
  function moi() { const v = st.srv.v; return (v && v.moi) || { nom: monNom(), role: 'membre' } }

  /* ==================== PHASE 1 RAID : ARÈNE 3D GÉANTE (10× PLUS GRANDE = 120 × 70) ==================== */
  function seededRng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }

  function startRaidAuto(remote, soloAi) {
    if (!remote && !soloAi && (!gcDeux() || !GC.host)) {
      st.note = 'Connecte un allié dans le Salon Coop, ou lance avec un Allié de Guilde (IA) !';
      st.noteBad = 1;
      return _('render')();
    }
    const raidDef = RAIDS[st.raidIdx] || RAIDS[0];
    const tierDef = TIERS[st.tierIdx] || TIERS[0];
    const SV = _('SV'), pair = gcPair();
    const seed = remote ? remote.seed : ((Math.random() * 1e9) | 0);
    const p0Str = remote ? remote.p0Str : mySpecsStr();
    const aiAlly = soloAi ? buildAiAllySpecsStr() : null;
    const p1Str = remote ? remote.p1Str : (aiAlly ? aiAlly.str : (pair ? pair.fx : ''));
    const p0Name = remote ? remote.n0 : (SV.name || monNom() || 'Hôte').slice(0, 16);
    const p1Name = remote ? remote.n1 : (aiAlly ? aiAlly.name : (pair && pair.n ? pair.n : 'Allié')).slice(0, 16);
    const p0 = parseSpecsStr(p0Str, 0), p1 = parseSpecsStr(p1Str, 1);
    if (!p0.length || !p1.length) { st.note = 'Les deux équipes doivent avoir au moins 1 dragon.'; st.noteBad = 1; return _('render')(); }

    if (!remote && !soloAi && GC.host) {
      GC.runId = ((Date.now() % 900000) + 100) | 0;
      GC.a = []; GC.ai = []; GC.seul = 0;
      const etStr = `${GC.runId}:raid:${st.raidIdx}.${st.tierIdx}:${seed}`;
      GC.lastEt = etStr;
      gcSend({ et: etStr, dx: '', a: GC.runId + '#', ai: GC.runId + '#' });
    }

    prog('m1', 1);
    _('save')();
    st.hubBuilt = false;

    const byId = _('byId'), statMul = _('statMul'), buildModel = _('buildModel'), T3 = _('T3'), V = _('V');
    const rng = seededRng(seed);
    const allPl = p0.concat(p1);
    const avgLv = Math.max(6, Math.round(allPl.reduce((a, x) => a + x.l, 0) / allPl.length));
    const foeLv = Math.max(5, avgLv + tierDef.lvOff);

    const mkUnit = (spec, side, idx, owner) => {
      const c = byId(spec.id);
      const mul = statMul(c, spec.l, spec.s || 0);
      const maxHp = Math.round(c.hp * mul * (side === 0 ? 1.05 : 0.85 * tierDef.p1Hp));
      const atk = Math.round(c.atk * mul * (side === 0 ? 1.0 : 0.78 * tierDef.p1Atk));
      return {
        id: spec.id, spec, tpl: c, side, idx, owner, gOwn: spec.gOwn | 0,
        lv: spec.l, s: spec.s || 0, hp: maxHp, max: maxHp, atk,
        cd: 0.75 + rng() * 1.9, dead: false, m: null,
        pos: new THREE.Vector3(), en: Math.floor(rng() * 35),
        animT: 0, hitT: 0
      };
    };

    const p0Units = p0.map((s, i) => mkUnit(s, 0, i, 'p0'));
    const p1Units = p1.map((s, i) => mkUnit(s, 0, i + 5, 'p1'));
    const baseFoes = raidDef.waves[0].concat(raidDef.waves[1]).concat((raidDef.extraFoes || []).slice(0, tierDef.p1Extra));
    const foeUnits = baseFoes.filter(id => !!byId(id)).map((id, i) => mkUnit({ id, l: foeLv, s: tierDef.id }, 1, i, 'foe'));

    st.raid = {
      def: raidDef, tier: tierDef, raidIdx: st.raidIdx, tierIdx: st.tierIdx,
      seed, p0Name, p1Name, p0Str, p1Str, lv: foeLv, speed: 1, rng,
      soloAi: !!soloAi,
      p0Units, p1Units,
      allies: p0Units.concat(p1Units),
      foes: foeUnits,
      projs: [],
      log: `Grande Arène 10× · ${tierDef.name} : ${p0Units.length + p1Units.length} dragons vs ${foeUnits.length} ennemis !`,
      done: false, timer: 0
    };
    st.active = true;

    if (V) {
      _('viewClear')(raidDef.env);
      const view = T3.view, rk = _('rockMaps')();
      const plat = new THREE.Mesh(
        new THREE.BoxGeometry(120, 1.4, 70),
        new THREE.MeshStandardMaterial({ color: '#453d54', map: rk.col, normalMap: rk.nrm, roughness: 0.86 })
      );
      plat.position.set(0, -0.7, 0); plat.receiveShadow = true; view.add(plat);

      const rimMat = new THREE.MeshStandardMaterial({ color: '#292238', roughness: 0.75, metalness: 0.25 });
      const glowCol = raidDef.env === 'volcan' ? '#ff6a2a' : raidDef.env === 'plage' ? '#38bdf8' : '#a855f7';
      const glowMat = new THREE.MeshBasicMaterial({ toneMapped: false, color: glowCol, transparent: true, opacity: 0.55 });
      [[0, -35.8, 122, 1.6], [0, 35.8, 122, 1.6], [-60.8, 0, 1.6, 73], [60.8, 0, 1.6, 73]].forEach(([x, z, w, d]) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, d), rimMat); b.position.set(x, 0.3, z); view.add(b);
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(15.2, 16.4, 64), glowMat);
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; view.add(ring);
      const midLine = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 66), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.35 }));
      midLine.rotation.x = -Math.PI / 2; midLine.position.y = 0.04; view.add(midLine);

      const pilGeo = new THREE.CylinderGeometry(1.15, 1.55, 11, 8);
      const orbGeo = new THREE.OctahedronGeometry(1.4, 0);
      for (let i = 0; i < 6; i++) {
        const x = -46 + i * 18.4;
        [-31.5, 31.5].forEach(z => {
          const p = new THREE.Mesh(pilGeo, rimMat); p.position.set(x, 5.5, z); view.add(p);
          const o = new THREE.Mesh(orbGeo, glowMat); o.position.set(x, 12.2, z); view.add(o);
        });
      }

      st.raid.allies.forEach((u, i) => {
        const isP0 = u.owner === 'p0', idx = isP0 ? i : i - p0Units.length;
        const x = isP0 ? -26 - (idx % 2) * 5 : -40 - (idx % 2) * 5, z = (idx - 2) * 10.5;
        const m = buildModel(u.tpl.look, 0, 1.35);
        m.base.visible = false; m.outer.position.set(x, 0, z); m.outer.rotation.y = Math.PI / 2;
        view.add(m.outer); u.m = m; u.pos.set(x, 0, z);
      });
      st.raid.foes.forEach((u, i) => {
        const col = Math.floor(i / 5), row = i % 5;
        const x = 24 + col * 10.5, z = (row - 2) * 10.5 + (col % 2 ? 3.5 : 0);
        const m = buildModel(u.tpl.look, 1, 1.35);
        m.base.visible = false; m.outer.position.set(x, 0, z); m.outer.rotation.y = -Math.PI / 2;
        view.add(m.outer); u.m = m; u.pos.set(x, 0, z);
      });

      const c = T3.camera; c.fov = 50; c.clearViewOffset(); c.updateProjectionMatrix();
    }
    _('render')();
  }

  /* ---- Attaques 3D élémentaires & Ultimes pour la Phase 1 (Guerre de Guilde) ---- */
  function spawnWarAttack(u, tgt, isUlt) {
    const T3 = _('T3'), V = _('V'), ELS = _('ELS');
    if (!V || !st.raid) return;
    const el = (u.tpl && u.tpl.el) || 'feu';
    const col = (ELS[el] && ELS[el].c) || '#ffd166';
    const from = u.pos.clone().add(new THREE.Vector3(0, 2.5, 0));
    const to = tgt.pos.clone().add(new THREE.Vector3(0, 2.0, 0));
    const dir = to.clone().sub(from);
    const dist = Math.max(0.5, dir.length());

    // Animation corporelle du lanceur (gueule ouverte + cabrage / envol sur Ultime)
    u.animT = isUlt ? 0.85 : 0.45;
    if (u.m) {
      if (isUlt) u.m.fly = 1;
      if (u.m.jaw) u.m.jaw.rotation.x = 0.55;
      u.m.outer.position.lerp(tgt.pos, isUlt ? 0.14 : 0.20);
    }

    // Son léger + cercle d'incantation sous le lanceur
    try { _('ringFx')(u.pos.clone(), col, isUlt ? 6.5 : 3.2, isUlt ? 750 : 420); } catch (e) { }
    if (isUlt) {
      try { _('sfx')('ult', el); _('shake')(320); } catch (e) { }
      try { _('pillar')(u.pos.clone(), col, 10, 1.0, 700, 0.18); } catch (e) { }
    } else if (Math.random() < 0.35) {
      try { _('sfx')('cast', el); } catch (e) { }
    }

    // 1) LUMIÈRE (ou faisceau) : vrai rayon laser 3D doré instantané + explosion d'impact
    if (el === 'lumiere' && !isUlt) {
      const grp = new THREE.Group();
      const beamGeo = new THREE.CylinderGeometry(0.22, 0.34, dist, 10, 1, true);
      beamGeo.rotateX(Math.PI / 2);
      const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ toneMapped: false, color: '#ffd166', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      const coreGeo = new THREE.CylinderGeometry(0.08, 0.12, dist, 8, 1, true);
      coreGeo.rotateX(Math.PI / 2);
      const core = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ toneMapped: false, color: '#fff8d6', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
      grp.add(beam, core);
      grp.position.copy(from).lerp(to, 0.5);
      grp.lookAt(to);
      T3.view.add(grp);
      st.raid.projs.push({ kind: 'beam', m: grp, a: from, b: to, p: 0, dur: 0.42, col, el, isUlt: false, tgt });
      try { _('burstAt')(to, '#ffd166', 14, 1.8); _('ringFx')(tgt.pos.clone(), '#ffd166', 4.2, 520); } catch (e) { }
      return;
    }

    // 2) ULTIME MÉTÉORE / PILIER CÉLESTE / GEYSER / FAILLE (descend ou jaillit sur la cible + zone)
    if (isUlt) {
      const grp = new THREE.Group();
      if (el === 'feu' || el === 'lumiere') {
        // Météore enflammé ou Épée/Orbe Solaire qui plonge du ciel !
        const startSky = to.clone().add(new THREE.Vector3((u.side === 0 ? -6 : 6), 18, 0));
        const orb = new THREE.Mesh(
          el === 'feu' ? new THREE.DodecahedronGeometry(1.55, 1) : new THREE.OctahedronGeometry(1.45, 0),
          new THREE.MeshBasicMaterial({ toneMapped: false, color: col })
        );
        const halo = new THREE.Mesh(
          new THREE.RingGeometry(1.7, 2.2, 24),
          new THREE.MeshBasicMaterial({ toneMapped: false, color: el === 'feu' ? '#ffd166' : '#fff5c0', side: THREE.DoubleSide, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        grp.add(orb, halo);
        grp.position.copy(startSky);
        T3.view.add(grp);
        st.raid.projs.push({ kind: 'meteor', m: grp, a: startSky, b: to, p: 0, dur: 0.62, col, el, isUlt: true, tgt });
        return;
      }
      // Eau / Nature / Ombre Ultime : énorme sphère vortex / cristal géant + anneau orbital
      const core = new THREE.Mesh(
        el === 'eau' ? new THREE.OctahedronGeometry(1.35, 0) : el === 'nature' ? new THREE.TorusKnotGeometry(0.95, 0.28, 36, 8) : new THREE.IcosahedronGeometry(1.3, 1),
        new THREE.MeshBasicMaterial({ toneMapped: false, color: el === 'ombre' ? '#2e1065' : col })
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.85, 0.16, 8, 28),
        new THREE.MeshBasicMaterial({ toneMapped: false, color: col, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      grp.add(core, ring);
      grp.position.copy(from);
      T3.view.add(grp);
      st.raid.projs.push({ kind: 'ultOrb', m: grp, a: from, b: to, p: 0, dur: 0.72, col, el, isUlt: true, tgt });
      return;
    }

    // 3) ATTAQUES ÉLÉMENTAIRES STANDARDS 3D (boule de feu + fumée, lances de glace, orbe sylvestre, sphère du néant)
    const grp = new THREE.Group();
    if (el === 'feu') {
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 12), new THREE.MeshBasicMaterial({ toneMapped: false, color: '#fff0a8' }));
      const shell = new THREE.Mesh(new THREE.DodecahedronGeometry(1.18, 0), new THREE.MeshBasicMaterial({ toneMapped: false, color: '#ff5a1f', transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false }));
      grp.add(core, shell);
    } else if (el === 'eau') {
      const spearGeo = new THREE.ConeGeometry(0.36, 2.2, 6);
      spearGeo.rotateX(Math.PI / 2);
      const spear = new THREE.Mesh(spearGeo, new THREE.MeshBasicMaterial({ toneMapped: false, color: '#7dd3fc' }));
      const fin = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 6, 16), new THREE.MeshBasicMaterial({ toneMapped: false, color: '#38bdf8', transparent: true, opacity: 0.85 }));
      grp.add(spear, fin);
    } else if (el === 'nature') {
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.88, 0), new THREE.MeshBasicMaterial({ toneMapped: false, color: '#4ade80' }));
      const vine = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.12, 6, 20), new THREE.MeshBasicMaterial({ toneMapped: false, color: '#bef264', transparent: true, opacity: 0.88 }));
      grp.add(orb, vine);
    } else {
      // Ombre
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.82, 12, 12), new THREE.MeshBasicMaterial({ color: '#1b0736' }));
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.14, 8, 22), new THREE.MeshBasicMaterial({ toneMapped: false, color: '#c084fc', transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false }));
      grp.add(core, halo);
    }
    grp.position.copy(from);
    grp.lookAt(to);
    T3.view.add(grp);
    st.raid.projs.push({ kind: 'proj', m: grp, a: from, b: to, p: 0, dur: 0.56, col, el, isUlt: false, tgt });
  }

  function frame(t, dt) {
    if (!st.active || !st.raid) return hubFrame(t, dt);
    const R = st.raid, T3 = _('T3'), c = T3.camera, V = _('V');
    const step = Math.min(0.08, (dt / 1000) * R.speed);
    R.timer += step;

    const aliveA = R.allies.filter(u => !u.dead);
    const aliveF = R.foes.filter(u => !u.dead);

    if (V) {
      _('stepFx')(t, dt);
      const ang = Math.sin(t * 0.12) * 0.24;
      const dist = st.camWide ? 70 : 40, height = st.camWide ? 36 : 20;
      c.position.set(Math.sin(ang) * dist, height, Math.cos(ang) * dist + 6);
      c.lookAt(0, 2.2, 0);

      R.allies.concat(R.foes).forEach((u, i) => {
        if (!u.m) return;
        if (u.dead) {
          u.m.outer.position.y = Math.max(-2.6, u.m.outer.position.y - step * 2.8);
          u.m.outer.rotation.z = Math.min(Math.PI / 2, u.m.outer.rotation.z + step * 3.0);
          return;
        }
        if (u.animT > 0) {
          u.animT = Math.max(0, u.animT - step);
          if (u.animT === 0) {
            u.m.fly = 0;
            if (u.m.jaw) u.m.jaw.rotation.x = 0;
          }
        }
        if (u.hitT > 0) {
          u.hitT = Math.max(0, u.hitT - step);
          u.m.inner.position.x = Math.sin(u.hitT * 48) * 0.35;
          if (u.hitT === 0) u.m.inner.position.x = 0;
        }
        const pool = u.side === 0 ? aliveF : aliveA;
        if (pool.length) {
          let best = pool[0], bd = 1e9;
          for (const e of pool) { const d = u.pos.distanceToSquared(e.pos); if (d < bd) { bd = d; best = e; } }
          const dir = best.pos.clone().sub(u.pos);
          if (dir.length() > 11.5) {
            dir.normalize().multiplyScalar(step * 7.8);
            u.pos.add(dir);
            u.pos.x = Math.max(-54, Math.min(54, u.pos.x));
            u.pos.z = Math.max(-29, Math.min(29, u.pos.z));
          }
          u.m.outer.rotation.y = Math.atan2(best.pos.x - u.pos.x, best.pos.z - u.pos.z);
        }
        _('idleAnim')(u.m, t + i * 0.7, c.position);
        u.m.outer.position.lerp(u.pos, Math.min(1, step * 5.5));
      });

      for (let i = R.projs.length - 1; i >= 0; i--) {
        const pr = R.projs[i];
        pr.p += step / (pr.dur || 0.55);
        const q = Math.min(1, pr.p);
        if (pr.kind === 'beam') {
          pr.m.children.forEach(ch => { if (ch.material) ch.material.opacity = (1 - q) * 0.92; });
          pr.m.scale.set(1 + q * 0.5, 1 + q * 0.5, 1);
        } else {
          pr.m.position.lerpVectors(pr.a, pr.b, q);
          if (pr.kind === 'proj' || pr.kind === 'ultOrb') pr.m.position.y += Math.sin(q * Math.PI) * (pr.isUlt ? 5.0 : 3.2);
          pr.m.rotation.z += step * 8;
          pr.m.rotation.x += step * 5;
          // Traînée de particules pendant le vol
          if (Math.random() < (pr.isUlt ? 0.75 : 0.4)) {
            if (pr.el === 'feu' || pr.el === 'ombre') try { _('smoke')(pr.m.position.clone(), pr.col, pr.isUlt ? 1.5 : 0.9); } catch (e) { }
            else try { _('burstAt')(pr.m.position.clone(), pr.col, pr.isUlt ? 4 : 2, 0.5); } catch (e) { }
          }
        }
        if (pr.p >= 1) {
          if (pr.kind !== 'beam') {
            try {
              _('burstAt')(pr.b, pr.col, pr.isUlt ? 24 : 14, pr.isUlt ? 2.6 : 1.5);
              _('ringFx')(new THREE.Vector3(pr.b.x, 0.08, pr.b.z), pr.col, pr.isUlt ? 9.5 : 4.2, pr.isUlt ? 850 : 480);
              if (pr.isUlt) {
                _('pillar')(new THREE.Vector3(pr.b.x, 0, pr.b.z), pr.col, 14, 1.5, 950, 0.22);
                _('shake')(280);
                if (pr.el === 'feu' || pr.el === 'ombre') _('smoke')(pr.b, pr.col, 2.2);
              }
            } catch (e) { }
          }
          if (pr.tgt && !pr.tgt.dead) pr.tgt.hitT = pr.isUlt ? 0.35 : 0.2;
          T3.view.remove(pr.m);
          R.projs.splice(i, 1);
        }
      }
      _('draw')(c);
    }

    if (R.done) return;

    if (!aliveF.length || !aliveA.length) {
      R.done = true;
      if (R.soloAi || GC.host || gcLocal()) {
        setTimeout(() => hostSyncPhase2(), 1100);
      } else {
        // Garde-fou côté allié : si le paquet "boss" de l'hôte tarde > 4,5 s, on passe automatiquement à la Phase Boss !
        const raidRef = R;
        setTimeout(() => {
          if (st.active && st.raid === raidRef) {
            const dx = encodeSurvivors(raidRef);
            const seed = (raidRef.seed ^ 0x5a5a5a) >>> 0;
            GC.runId = (GC.runId + 1) | 0;
            GC.a = []; GC.ai = [];
            gcSend({ a: GC.runId + '#' });
            launchManualPhaseFromSync(raidRef.raidIdx, raidRef.tierIdx, seed, dx, raidRef.p0Name, raidRef.p1Name, raidRef.p0Str, raidRef.p1Str);
          }
        }, 4500);
      }
      return;
    }

    let dirty = false;
    aliveA.concat(aliveF).forEach(u => {
      u.cd -= step;
      if (u.cd > 0) return;
      // Cadence plus lente et lisible pour savourer les vraies attaques 3D
      u.cd = 1.65 + R.rng() * 1.15;
      const pool = u.side === 0 ? aliveF.filter(x => !x.dead) : aliveA.filter(x => !x.dead);
      if (!pool.length) return;
      let tgt = pool[0], bd = 1e9;
      for (const e of pool) { const d = u.pos.distanceToSquared(e.pos); if (d < bd) { bd = d; tgt = e; } }

      const isUlt = u.en >= 100;
      if (isUlt) u.en = 0; else u.en = Math.min(100, u.en + 34);

      const dmg = Math.max(18, Math.round(u.atk * (isUlt ? 1.85 : 0.95) * (0.85 + R.rng() * 0.32)));
      tgt.hp = Math.max(0, tgt.hp - dmg);
      spawnWarAttack(u, tgt, isUlt);

      if (isUlt) {
        const uName = (u.tpl.ult && u.tpl.ult.n) || 'Ultime';
        R.log = `⚡ ULTIME — ${u.tpl.name} déchaîne « ${uName} » sur ${tgt.tpl.name} (-${dmg}) !`;
        // Dégâts de zone sur les ennemis proches autour de la cible !
        const splash = Math.round(dmg * 0.45);
        pool.forEach(e => {
          if (e !== tgt && !e.dead && e.pos.distanceTo(tgt.pos) < 16) {
            e.hp = Math.max(0, e.hp - splash);
            e.hitT = 0.25;
            if (e.hp <= 0 && !e.dead) {
              e.dead = true;
              try { _('burstAt')(e.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), '#ffd166', 18, 2); } catch (er) { }
              if (e.side === 1) prog('m3', 1);
            }
          }
        });
        dirty = true;
      }

      if (tgt.hp <= 0 && !tgt.dead) {
        tgt.dead = true;
        try {
          _('burstAt')(tgt.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), '#ff8c42', 20, 2.2);
          _('ringFx')(tgt.pos.clone(), '#ff5a1f', 6.0, 650);
          _('smoke')(tgt.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), '#2b1b3d', 2.0);
        } catch (e) { }
        if (tgt.side === 1) { prog('m3', 1); R.log = `💥 ${u.tpl.name} terrasse ${tgt.tpl.name} !`; }
        else R.log = `💀 ${tgt.tpl.name} (${tgt.owner === 'p0' ? R.p0Name : R.p1Name}) est tombé !`;
        dirty = true;
      }
    });

    if (dirty || Math.floor(R.timer * 3) !== Math.floor((R.timer - step) * 3)) updateHud();
  }

  function updateHud() {
    const R = st.raid; if (!R) return;
    const el = document.getElementById('raid-live'); if (!el) return;
    el.innerHTML = raidHudInner(R, R.allies.filter(u => !u.dead).length, R.foes.filter(u => !u.dead).length);
  }

  function raidHudInner(R, aliveA, aliveF) {
    const esc = _('esc');
    const card = u => `<div class="raid-u${u.owner === 'p1' ? ' ally' : ''}${u.dead ? ' ko' : ''}"><b>${u.tpl.name}</b><i><em style="width:${Math.round(u.hp / u.max * 100)}%"></em></i></div>`;
    return `<div class="raid-top">
      <div class="raid-pill">GRANDE ARÈNE 10× · ${R.def.name} · <span style="color:${R.tier.col}">${R.tier.name}</span> <small>${aliveA}/${R.allies.length} alliés · ${aliveF} ennemis</small></div>
      <div class="raid-tools">
        <button class="btn ghost" data-x="gld:cam">${st.camWide ? 'Caméra Proche' : 'Caméra Géante'}</button>
        ${(R.soloAi || GC.host || gcLocal()) ? `<button class="btn ghost" data-x="gld:spd">Vitesse ×${R.speed}</button>` : `<span class="raid-pill">Vitesse ×${R.speed} (Chef)</span>`}
        ${(R.soloAi || GC.host || gcLocal()) ? '<button class="btn" data-x="gld:skip">Phase Boss →</button>' : ''}
        <button class="btn ghost" data-x="gld:abort">Quitter</button>
      </div>
    </div>
    <div class="raid-bot">
      <div class="raid-teams">
        <div class="raid-team">${R.p0Units.map(card).join('')}</div>
        <div class="raid-team">${R.p1Units.map(card).join('')}</div>
      </div>
      <div class="raid-log">${esc(R.log)}</div>
    </div>`;
  }

  /* ==================== PHASE 2 SYNCHRONISÉE : BOSS GÉANT 10 DRAGONS ==================== */
  // Format ultra-compact (< 90 caractères pour 10 dragons) : "lv|total|idx~hpPct~en,..."
  function encodeSurvivors(R) {
    const list = [];
    R.allies.forEach((u, idx) => {
      if (!u.dead) list.push(`${idx}~${Math.max(15, Math.round(u.hp / u.max * 100))}~${Math.min(100, Math.round(u.en))}`);
    });
    return `${R.lv}|${R.allies.length}|${list.join(',')}`;
  }

  function hostSyncPhase2() {
    const R = st.raid; if (!R) return;
    const dx = encodeSurvivors(R);
    const seed = (R.seed ^ 0x5a5a5a) >>> 0;
    const p0Str = R.p0Str, p1Str = R.p1Str, soloAi = !!R.soloAi;
    if (GC.on && GC.host && !soloAi) {
      GC.runId = (GC.runId + 1) | 0;
      GC.a = []; GC.ai = [];
      const etStr = `${GC.runId}:boss:${R.raidIdx}.${R.tierIdx}:${seed}`;
      GC.lastEt = etStr;
      const payload = { et: etStr, dx, a: GC.runId + '#', ai: GC.runId + '#' };
      gcSend(payload);
      // Ré-émissions idempotentes de sécurité pour que l'allié ne reste jamais bloqué en Phase 1
      const rid = GC.runId;
      setTimeout(() => { if (GC.on && GC.host && GC.runId === rid && !GC.seul) gcSend({ et: etStr, dx }); }, 1200);
      setTimeout(() => { if (GC.on && GC.host && GC.runId === rid && !GC.seul) gcSend({ et: etStr, dx }); }, 2600);
    }
    launchManualPhaseFromSync(R.raidIdx, R.tierIdx, seed, dx, R.p0Name, R.p1Name, p0Str, p1Str, soloAi);
  }

  function launchManualPhaseFromSync(raidIdx, tierIdx, seed, dx, p0Name, p1Name, p0Str, p1Str, soloAi) {
    const prevRaid = st.raid;
    st.active = false; st.raid = null; st.hubBuilt = false;
    const raidDef = RAIDS[raidIdx] || RAIDS[0];
    const tierDef = TIERS[tierIdx] || TIERS[0];
    const [lvStr, totStr, listStr] = String(dx || '').split('|');
    const lv = Math.max(5, +lvStr || 10), totalInit = Math.max(1, +totStr || 10);
    const byId = _('byId'), esc = _('esc');

    // Reconstruit la liste de base des 10 dragons (hôte + allié)
    const pair = gcPair();
    const s0 = p0Str || (prevRaid && prevRaid.p0Str) || (GC.host ? mySpecsStr() : (pair ? pair.fx : ''));
    const s1 = p1Str || (prevRaid && prevRaid.p1Str) || (GC.host ? (pair ? pair.fx : '') : mySpecsStr());
    const baseAll = parseSpecsStr(s0, 0).concat(parseSpecsStr(s1, 1));

    const playerSpecs = String(listStr || '').split(',').filter(Boolean).map((e, i) => {
      const a = e.split('~');
      // Nouveau format compact : "idx~hpPct~en"
      if (a.length <= 3 && /^\d+$/.test(a[0])) {
        const base = baseAll[+a[0]];
        if (!base || !byId(base.id)) return null;
        return Object.assign({}, base, {
          hp0: Math.max(0.15, (+a[1] || 100) / 100),
          en0: Math.min(100, +a[2] || 0),
          k: (base.gOwn | 0) * 100 + i
        });
      }
      // Rétro-compatibilité ancien format long
      const id = a[0];
      if (!byId(id)) return null;
      const g = { atk: +a[3] || 0, hp: +a[4] || 0, spd: +a[5] || 0, def: +a[6] || 0 };
      return {
        id, l: Math.max(1, +a[1] || 1), s: Math.max(0, +a[2] || 0),
        g: (g.atk || g.hp || g.spd || g.def) ? g : 0,
        gOwn: +a[7] | 0, hp0: Math.max(0.15, (+a[8] || 100) / 100), en0: Math.min(100, +a[9] || 0),
        k: (+a[7] | 0) * 100 + i
      };
    }).filter(Boolean);

    if (!playerSpecs.length) {
      st.note = `Défaite dès la Phase 1 (${tierDef.name}) : les ${totalInit} dragons de l’escouade ont tous péri avant d’atteindre ${raidDef.bossName} !`;
      st.noteBad = 1;
      return _('render')();
    }

    const bossGuards = (raidDef.bossGuards || ['chevalier', 'mage']).filter(id => !!byId(id)).map((id, i) => ({
      id, l: Math.max(8, lv - 1), ch: true, hx: +(1.25 + tierDef.id * 0.3).toFixed(2), ax: +(tierDef.bossAtk * 0.72).toFixed(2), k: 950 + i
    }));
    const bossWave = [
      { id: raidDef.boss, l: lv + 3, giant: true, gh: Math.round(tierDef.bossGh * 1.25), ax: +(tierDef.bossAtk * 1.08).toFixed(2), k: 999 }
    ].concat(bossGuards);
    _('beginBattle')('solo', [playerSpecs, bossWave], raidDef.env, [`${p0Name} & ${p1Name}`, raidDef.bossName], {
      kind: 'raid',
      gcoop: (GC.on && !soloAi) ? { runId: GC.runId, p0Name, p1Name } : null,
      rnd: seededRng(seed),
      waves: [bossWave], wave: 0, stage: 0,
      xd: { def: raidDef, tier: tierDef, totalInit, startSurv: playerSpecs.length, bossTurns: 0 }
    });

    const G = _('G');
    G.units.forEach((u, i) => { if (u.team === 0 && playerSpecs[i]) u.gOwn = playerSpecs[i].gOwn | 0 });
    G.log = [`<b>PHASE BOSS — ${raidDef.bossName} (${tierDef.name})</b> · ${playerSpecs.length}/${totalInit} dragons survivants (${esc(p0Name)} + ${esc(p1Name)}). Récompenses au % dès 10 % !`];
    if (_('V')) {
      const g = G;
      setTimeout(() => { if (_('G') === g) _('banner')(`${tierDef.name.toUpperCase()}`, 1, `${raidDef.bossName} · ${playerSpecs.length} dragons`) }, 450);
    }
    _('render')();
  }

  /* ==================== CAMPAGNE COOP DE GUILDE (15 ÉTAPES) ==================== */
  function findCampStage(stageId) {
    for (const ch of CAMP_COOP) for (const s of ch.stages) if (s.id === stageId) return { ch, stg: s };
    return null;
  }

  function startCampStage(stageId, remote, soloAi) {
    if (!remote && !soloAi && (!gcDeux() || !GC.host)) {
      st.note = 'Connecte un allié dans le Salon Coop, ou lance avec un Allié de Guilde (IA) !';
      st.noteBad = 1;
      return _('render')();
    }
    const found = findCampStage(stageId);
    if (!found) return;
    const { ch, stg } = found;
    const SV = _('SV'), pair = gcPair(), byId = _('byId');
    const seed = remote ? remote.seed : ((Math.random() * 1e9) | 0);
    const p0Str = remote ? remote.p0Str : mySpecsStr();
    const aiAlly = soloAi ? buildAiAllySpecsStr() : null;
    const p1Str = remote ? remote.p1Str : (aiAlly ? aiAlly.str : (pair ? pair.fx : ''));
    const p0Name = remote ? remote.n0 : (SV.name || monNom() || 'Hôte').slice(0, 16);
    const p1Name = remote ? remote.n1 : (aiAlly ? aiAlly.name : (pair && pair.n ? pair.n : 'Allié')).slice(0, 16);
    const combinedSpecs = parseSpecsStr(p0Str, 0).concat(parseSpecsStr(p1Str, 1)).slice(0, 10);
    if (!combinedSpecs.length) return;

    if (!remote && !soloAi && GC.host) {
      GC.runId = ((Date.now() % 900000) + 100) | 0;
      GC.a = []; GC.ai = []; GC.seul = 0;
      const etStr = `${GC.runId}:camp:${stageId}:${seed}`;
      GC.lastEt = etStr;
      gcSend({ et: etStr, dx: '', a: GC.runId + '#', ai: GC.runId + '#' });
    }
    st.hubBuilt = false;

    const avgLv = Math.max(5, Math.round(combinedSpecs.reduce((a, x) => a + x.l, 0) / combinedSpecs.length));
    const foeLv = Math.max(4, avgLv + stg.lvOff);
    const waves = stg.waves.map(w => w.map((x, i) => typeof x === 'string'
      ? { id: byId(x) ? x : 'orque', l: foeLv, s: Math.min(4, ch.ch), k: i }
      : Object.assign({ l: foeLv + 2, s: ch.ch + 1, k: 900 + i }, x)));
    const caps = waves.map((_, i) => i === waves.length - 1 && stg.boss ? stg.n : `Vague ${i + 1}`);

    _('beginBattle')('solo', [combinedSpecs, waves[0]], ch.env, [`${p0Name} & ${p1Name}`, ch.title], {
      kind: 'gcamp',
      gcoop: (GC.on && !soloAi) ? { runId: GC.runId, p0Name, p1Name } : null,
      rnd: seededRng(seed),
      waves, wave: 0, stage: 0,
      xd: { ch, stg, caps }
    });

    const G = _('G');
    G.units.forEach((u, i) => { if (u.team === 0 && combinedSpecs[i]) u.gOwn = combinedSpecs[i].gOwn | 0 });
    G.log = [`<b>Campagne Coop · Étape ${stg.id}/15 — ${stg.n}</b> (${combinedSpecs.length} dragons : ${p0Name} + ${p1Name}).`];
    if (_('V')) {
      const g = G;
      setTimeout(() => { if (_('G') === g) _('banner')(`ÉTAPE ${stg.id} · ${stg.n}`, 1, ch.title) }, 450);
    }
    _('render')();
  }

  /* ==================== FIN DE COMBAT : RÉCOMPENSES AU % & CAMPAGNE COOP ==================== */
  function bossPct(G) {
    if (!G || !G.units) return 0;
    const boss = G.units.find(u => u.team === 1 && u.giant) || G.units.find(u => u.team === 1);
    if (!boss || !boss.max) return G.winner === 0 ? 100 : 0;
    if (boss.dead || boss.hp <= 0) return 100;
    return Math.min(99, Math.max(0, Math.round((1 - boss.hp / boss.max) * 100)));
  }

  function fin(win) {
    const G = _('G'), SV = _('SV'), gm = ensureSave();
    if (!G || G.rew || (G.kind !== 'gcamp' && G.kind !== 'raid')) return;
    SV.chests = SV.chests || {};
    if (win && G.gcoop && GC.on && GC.host && !GC.seul && GC.runId) {
      const winEt = `${GC.runId}:win:1:0`;
      GC.lastEt = winEt;
      gcSend({ et: winEt });
      setTimeout(() => { if (GC.on && GC.host && !GC.seul) gcSend({ et: winEt }); }, 800);
    }
    const coopMul = G.gcoop && !GC.seul ? 1.3 : 1.0;
    const glv = gldLvlInfo(gm.gxp);
    const goldMul = 1 + glv.goldPct / 100;
    if (G.kind === 'gcamp') {
      const { stg } = G.xd;
      if (win) {
        const first = (gm.camp | 0) < stg.id;
        const k = (first ? 1 : 0.45) * coopMul;
        const toks = Math.round((first ? 95 : 45) * coopMul);
        const rw = {
          gcamp: 1, first, stageId: stg.id, title: stg.n, coopBonus: coopMul > 1,
          gold: Math.round((stg.rew.gold || 0) * k * goldMul), pearl: Math.round((stg.rew.pearl || 0) * k),
          steel: Math.round((stg.rew.steel || 0) * k), medal: Math.round((stg.rew.medal || 0) * k),
          tokens: toks, chest: first && stg.rew.chest ? 1 : 0
        };
        SV.gold += rw.gold; SV.pearl += rw.pearl; SV.steel += rw.steel; SV.medal = (SV.medal | 0) + rw.medal;
        gm.tokens = (gm.tokens | 0) + toks; gm.gxp = (gm.gxp | 0) + (first ? 65 : 25);
        if (rw.chest) SV.chests.or = (SV.chests.or | 0) + 1;
        if (first) gm.camp = stg.id;
        prog('m4', 1);
        G.rew = rw;
      } else {
        G.rew = { gcamp: 1, lost: true, stageId: stg.id, title: stg.n };
      }
      _('save')();
      return;
    }

    const { def, tier, totalInit } = G.xd;
    const pct = win ? 100 : bossPct(G);
    const deadNow = G.units.filter(u => u.team === 0 && u.dead).length + (totalInit - G.xd.startSurv);
    const key = def.id + '_t' + tier.id;
    const prevBest = gm.best[key] | 0;
    if (pct > prevBest) gm.best[key] = pct;

    const pal = PCT_TIERS.find(p => pct >= p.min) || null;
    if (pct >= 25) prog('m2', 1);

    if (pal) {
      const m = tier.rewMul * pal.mul * coopMul;
      const toks = Math.round(110 * tier.rewMul * pal.mul * coopMul);
      const rw = {
        raid: 1, win: !!win, pct, prevBest, newRec: pct > prevBest, coopBonus: coopMul > 1,
        pal, deadNow, totalInit, tierName: tier.name, bossName: def.bossName,
        gold: Math.round(def.rew.gold * m * goldMul), pearl: Math.round(def.rew.pearl * m),
        medal: Math.round(def.rew.medal * m), steel: Math.round(def.rew.steel * m),
        tokens: toks,
        gear: pal.gear ? _('rollGear')(tier.gearTier, [11, 10]) : null,
        chest: pal.chest ? 1 : 0
      };
      SV.gold += rw.gold; SV.pearl += rw.pearl; SV.medal = (SV.medal | 0) + rw.medal; SV.steel += rw.steel;
      gm.tokens = (gm.tokens | 0) + toks; gm.gxp = (gm.gxp | 0) + Math.round(50 * tier.rewMul * pal.mul);
      if (rw.chest) SV.chests.or = (SV.chests.or | 0) + 1;
      if (pal.craft && window.Rangs && Rangs.coffreLoot) {
        for (let i = 0; i < pal.craft; i++) Rangs.coffreLoot(pct >= 75 ? 'legende' : 'or');
      }
      G.rew = rw;
    } else {
      G.rew = { raid: 1, win: false, lost: true, pct, prevBest, deadNow, totalInit, tierName: tier.name, bossName: def.bossName };
    }
    _('save')();
  }

  function finBox() {
    const G = _('G'), r = G.rew || {}, esc = _('esc');
    if (r.gcamp) {
      if (r.lost) {
        return `<div class="endbox t1"><h2>Étape ${r.stageId} échouée</h2><p>${esc(r.title)} a repoussé ton escouade de guilde. Renforce tes dragons puis réessaie !</p><div class="rowb"><button class="btn big" data-go="guilde">Retour Bastion</button><button class="btn ghost" data-go="home">QG</button></div></div>`;
      }
      return `<div class="endbox t0"><h2>Étape ${r.stageId} réussie !</h2><p class="story">${esc(r.title)} ${r.first ? '— Première victoire !' : '— Victoire (rejouée)'}${r.coopBonus ? ' · <b style="color:#7cf2a3">Bonus Coop +30 %</b>' : ''}</p>
        <div class="loot">${r.tokens ? `<div class="lt new"><span style="width:36px;display:grid;place-items:center">${GICO.tok}</span><span><b>+${r.tokens} Jetons de Guilde</b><small>À dépenser en Boutique de Guilde</small></span></div>` : ''}${r.gold ? _('curLt')(r.gold, '', 'or') : ''}${r.pearl ? _('curLt')(r.pearl, 'pe', 'perles', .1) : ''}${r.medal ? _('curLt')(r.medal, 'md', 'médailles', .15) : ''}${r.steel ? _('curLt')(r.steel, 'st', 'acier', .2) : ''}${r.chest ? `<div class="lt new"><span class="chest sm" style="--c:#ffd166"><i></i></span><span><b>1 Coffre d’or</b><small>Boss de Chapitre Coop</small></span></div>` : ''}</div>
        <div class="rowb"><button class="btn big" data-go="guilde">Suite de la Campagne Coop</button><button class="btn ghost" data-go="home">QG</button></div></div>`;
    }

    const head = r.win ? 'Boss de Raid Vaincu (100 %) !' : r.pal ? `Raid terminé · ${r.pct} % infligés` : `Écrasés par le Boss (${r.pct} %)`;
    const cls = r.win ? 't0' : r.pal ? 't0' : 't1';
    const palLine = r.pal
      ? `<p class="story"><b style="color:${r.pal.col}">${r.pal.name}</b> · ${esc(r.tierName)} · ${r.deadNow}/${r.totalInit} dragons perdus${r.newRec ? ' · <b>Nouveau record !</b>' : ''}${r.coopBonus ? ' · <b style="color:#7cf2a3">Bonus Coop +30 %</b>' : ''}</p>`
      : `<p>${esc(r.bossName)} (${esc(r.tierName)}) a écrasé ton escouade avant les 10 %. Il faut au moins <b>10 %</b> de dégâts pour décrocher le palier Bronze (${r.deadNow}/${r.totalInit} dragons perdus).</p>`;
    const lootHtml = r.pal
      ? `<div class="loot">${r.tokens ? `<div class="lt new"><span style="width:36px;display:grid;place-items:center">${GICO.tok}</span><span><b>+${r.tokens} Jetons de Guilde</b><small>Boutique de Guilde</small></span></div>` : ''}${_('curLt')(r.gold, '', 'or')}${_('curLt')(r.pearl, 'pe', 'perles', .1)}${_('curLt')(r.medal, 'md', 'médailles', .15)}${_('curLt')(r.steel, 'st', 'acier', .2)}${r.gear ? _('gearLt')(r.gear, .25) : ''}${r.chest ? `<div class="lt new"><span class="chest sm" style="--c:#ffd166"><i></i></span><span><b>1 Coffre d’or</b><small>Bonus Boss 100 %</small></span></div>` : ''}</div>`
      : '';
    return `<div class="endbox ${cls}"><h2>${head}</h2>${palLine}${lootHtml}<div class="rowb"><button class="btn big" data-go="guilde">Retour Bastion de Guilde</button><button class="btn ghost" data-go="home">QG</button></div></div>`;
  }

  function decoreCombat(html, G) {
    if (!G || (G.kind !== 'raid' && G.kind !== 'gcamp') || G.over) return html;
    let extra = '';
    if (G.kind === 'raid' && G.xd && G.xd.tier) {
      const pct = bossPct(G);
      const pal = PCT_TIERS.find(p => pct >= p.min);
      const marks = [10, 25, 50, 75, 100].map(m => `<span class="${pct >= m ? 'hit' : ''}">${m}%</span>`).join('');
      extra += `<div class="gld-bossbar">
        <div class="gld-bb-top"><span>${G.xd.def.bossName} · <b style="color:${G.xd.tier.col}">${G.xd.tier.name}</b></span><em>${pct} % · ${pal ? pal.name : 'Objectif 10 %'}</em></div>
        <div class="gld-bb-track"><div class="gld-bb-fill" style="width:${pct}%"></div></div>
        <div class="gld-bb-marks">${marks}</div>
      </div>`;
    }
    if (G.gcoop && !gcLocal() && G.active && !G.over) {
      if (G.active.team === 0) {
        const isMine = (G.active.gOwn | 0) === GC.moi;
        const who = (G.active.gOwn | 0) === 0 ? G.gcoop.p0Name : G.gcoop.p1Name;
        extra += `<div class="gld-turn-banner">${isMine ? `✦ À toi : ${G.active.tpl.name}` : `⏳ Tour de ${who} (${G.active.tpl.name})…`}${!isMine ? '<button class="btn ghost" style="padding:3px 9px;font-size:11px" data-x="gld:seul">Finir seul</button>' : ''}</div>`;
      } else if (G.waitNet) {
        extra += `<div class="gld-turn-banner">⏳ Tour ${window.deNom ? deNom(G.active.tpl.name) : 'de ' + G.active.tpl.name}… <button class="btn ghost" style="padding:3px 9px;font-size:11px" data-x="gld:seul">Finir seul</button></div>`;
      }
    }
    return html + extra;
  }

  function onBossEndTurn(u) {
    const G = _('G');
    if (!G || G.kind !== 'raid' || !u || G.over) return;
    const boss = G.units.find(x => x.team === 1 && x.giant && !x.dead);
    if (!boss) return;
    // Le Boss de Raid gagne +10 % de jauge de tour après chaque dragon joueur pour maintenir une vraie pression contre 10 dragons !
    if (u.team === 0 && !(boss.eff || []).some(e => e.k === 'stun')) {
      boss.tm = Math.min(98, (boss.tm || 0) + 10);
      return;
    }
    if (u !== boss) return;
    G.xd.bossTurns = (G.xd.bossTurns | 0) + 1;
    if (G.xd.bossTurns % 4 === 0) {
      const step = (G.xd.tier && G.xd.tier.rageStep) || 0.15;
      u.atk *= (1 + step);
      u.en = Math.min(100, u.en + 40);
      try {
        _('pop')(u, `FUREUR +${Math.round(step * 100)}% ATQ`, 'debuff');
        _('log')(`<b>Fureur de Raid !</b> ${u.tpl.name} gagne +${Math.round(step * 100)} % d’ATQ et +40 énergie !`);
      } catch (e) { }
    }
  }

  /* ==================== VUE BASTION 3D & SALON DE GUILDE ÉLÉGANT ==================== */
  const jjmm = sec => { try { const d = new Date((+sec || 0) * 1000); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) } catch (e) { return '?' } };

  function miniSquadHtml(specs) {
    const byId = _('byId'), pic = _('pic'), esc = _('esc');
    return specs.map(s => {
      const c = byId(s.id);
      return c ? `<span class="gld-mini">${pic(c)}${esc(c.name)} <small>n.${s.l}</small></span>` : '';
    }).join('');
  }

  function appliquerEquipe(chosen) {
    const gm = ensureSave();
    const SV = _('SV'), byId = _('byId');
    const clean = (chosen || []).filter(id => SV.owned[id] && byId(id)).slice(0, 5);
    if (!clean.length) return;
    gm.t = clean;
    st.hubSig = '';
    _('save')();
    if (GC.on) gcSend({ fx: mySpecsStr() });
    try { _('sfx')('ui'); } catch (e) { }
    _('render')();
  }

  function ouvrirEquipe() {
    const gm = ensureSave();
    if (window.TeamUI) {
      TeamUI.ouvrir({
        title: 'Mon équipe de Guilde',
        list: gm.t,
        max: 5,
        onApply: appliquerEquipe
      });
    }
  }

  function salonCardHtml() {
    const esc = _('esc'), pair = gcPair(), D = duelEtat(), gm = ensureSave();
    const errTxt = GC.err || (D && D.bad && D.msg ? D.msg : '');
    const err = errTxt ? `<p class="gld-warn">${esc(errTxt)}</p>` : '';
    const myTeamBar = window.TeamUI
      ? TeamUI.barre(gm.t, 5, { key: 'guilde' })
      : '';

    if (GC.connecting) {
      return `<div class="gld-salon-float">
        <div class="gld-sf-top"><b>⚡ Connexion au Salon de Guilde…</b><span class="gld-pill">Connexion…</span></div>
        <div class="gld-sf-bar"><button class="btn ghost" data-x="gld:leaveLive">Annuler</button></div>${err}
      </div>`;
    }
    if (GC.on) {
      const connected = !!(pair && pair.fx);
      const mySpecs = parseSpecsStr(mySpecsStr(), GC.moi);
      const pairSpecs = connected ? parseSpecsStr(pair.fx, 1 - GC.moi) : [];
      return `<div class="gld-salon-float${connected ? ' ok' : ''}">
        <div class="gld-sf-top">
          <b>⚡ Salon de Guilde · Code <span class="gld-code">${esc(GC.code)}</span></b>
          <span class="gld-pill${connected ? ' ok' : ''}">${connected ? `✓ ${esc(pair.n || 'Allié')} connecté` : 'En attente d’un allié…'}</span>
        </div>
        <p class="gld-sf-sub">${connected
          ? (GC.host ? 'Salon complet (10 dragons en 3D sur le Bastion) ! Ouvre <b>Raid 3D</b> ou <b>Campagne Coop</b> ci-dessous pour lancer.' : `Connecté au salon de <b>${esc(pair.n || 'l’hôte')}</b>. En attente du lancement…`)
          : 'Partage ce code à 5 lettres à un membre de la guilde pour qu’il rejoigne le Bastion en direct.'}</p>
        ${myTeamBar}
        ${connected ? `<div class="gld-duo">
          <div class="gld-sq"><b>Tes 5 dragons</b><div class="gld-sq-list">${miniSquadHtml(mySpecs)}</div></div>
          <div class="gld-sq"><b>5 dragons de ${esc(pair.n || 'l’allié')}</b><div class="gld-sq-list">${miniSquadHtml(pairSpecs)}</div></div>
        </div>` : ''}
        <div class="gld-sf-bar">
          <button class="btn ghost" data-x="gld:copyLive">Copier le code</button>
          <button class="btn ghost" data-x="gld:leaveLive">Quitter le salon</button>
        </div>${err}
      </div>`;
    }
    return `<div class="gld-salon-float">
      <div class="gld-sf-top">
        <b>⚡ Salon Coop de Guilde (5 + 5 = 10 dragons en direct)</b>
        <span class="gld-pill">2 joueurs requis</span>
      </div>
      <p class="gld-sf-sub">Crée un salon ou entre le code à 5 lettres d’un membre de la guilde pour combattre ensemble en Raid 3D et en Campagne Coop.</p>
      ${myTeamBar}
      <div class="gld-sf-bar">
        <button class="btn" data-x="gld:createLive">Créer un salon</button>
        <input id="gld-live-code" class="gld-inp code" maxlength="5" autocomplete="off" placeholder="CODE (5)" value="${esc(st.f['gld-live-code'] || '')}">
        <button class="btn ghost" data-x="gld:joinLive">Rejoindre</button>
      </div>${err}
    </div>`;
  }

  function vue() {
    if (st.active && st.raid) {
      const R = st.raid;
      return `<div class="raid-hud" id="raid-live">${raidHudInner(R, R.allies.filter(u => !u.dead).length, R.foes.filter(u => !u.dead).length)}</div>`;
    }

    const SV = _('SV'), esc = _('esc'), pic = _('pic'), byId = _('byId'), pOwn = _('pOwn');
    const gm = ensureSave();
    verifierQui();
    const toast = st.note ? `<div class="gld-toast${st.noteBad ? ' bad' : ''}">${esc(st.note)}</div>` : '';
    st.note = ''; st.noteBad = 0;
    const val = id => esc(st.f[id] || '');

    const wrap = (topHtml, midHtml, dockHtml, openPanel) => `<div class="gld-wrap">
      <div>${topHtml}${toast}</div>
      <div class="gld-mid${openPanel ? ' open' : ''}">${midHtml}</div>
      ${dockHtml || ''}
    </div>`;

    const basicTop = `<div class="gld-top"><div class="gld-top-l"><button class="btn ghost" data-go="home">← QG</button><div class="gld-title"><b>Bastion de Guilde</b><small>Citadelle de la Coalition</small></div></div></div>`;

    if (!enLigne()) {
      const sesOk = !!monNom();
      return wrap(basicTop, `<div class="gld-panel"><div class="gld-panel-h"><h3>Guildes en ligne</h3></div>
        <p>Connecte-toi à ton compte en ligne pour accéder au Bastion de Guilde, créer une guilde ou rejoindre tes alliés.</p>
        <div class="rowb l"><button class="btn big" data-go="compte">${sesOk ? 'Mon compte' : 'Se connecter'}</button></div></div>`, '', true);
    }

    charger(false);
    const v = st.srv.v, err = st.srv.err;
    if (v === undefined) {
      if (err) return wrap(basicTop, `<div class="gld-panel"><p class="gld-warn">${err === 'session' ? 'Session expirée : reconnecte-toi.' : 'Serveur injoignable : impossible de charger ta guilde.'}</p>
        <div class="rowb l" style="margin-top:10px"><button class="btn" data-x="gld:refresh"${st.srv.busy ? ' disabled' : ''}>Réessayer</button></div></div>`, '', true);
      return wrap(basicTop, `<div class="gld-panel"><p>Chargement du Bastion de Guilde…</p></div>`, '', true);
    }
    const occ = st.act ? ' disabled' : '';

    if (!v.guilde) {
      return wrap(basicTop, `<div class="gld-panel">
        <div class="gld-panel-h"><h3>Rejoindre ou fonder une Guilde</h3></div>
        <div class="gld-grid">
          <div class="gld-card">
            <h4>Fonder une Guilde</h4>
            <input id="gld-name" class="gld-inp full" maxlength="20" autocomplete="off" placeholder="Nom (3 à 20 caractères)" value="${val('gld-name')}">
            <input id="gld-tag" class="gld-inp full" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="Sigle (2 à 4 lettres, ex : DRG)" value="${val('gld-tag')}">
            <button class="btn big" data-x="gld:create"${occ}>Créer ma Guilde</button>
          </div>
          <div class="gld-card">
            <h4>Rejoindre avec un code</h4>
            <p>Entre le code d’invitation à 6 caractères donné par un membre.</p>
            <input id="gld-code" class="gld-inp full" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code d’invitation (6 car.)" value="${val('gld-code')}">
            <button class="btn big" data-x="gld:joinCode"${occ}>Rejoindre</button>
          </div>
        </div>
      </div>`, '', true);
    }

    const g = v.guilde, me = moi(), chef = me.role === 'chef', mb = membres();
    const myTeam = gm.t;
    const canLaunch = gcDeux() && GC.host && myTeam.length > 0;
    const isGuestWait = GC.on && !GC.host;
    const pair = gcPair();

    const glv = gldLvlInfo(gm.gxp), rdyN = ready(), td = gldToday();
    const topHtml = `<div class="gld-top">
      <div class="gld-top-l">
        <button class="btn ghost" data-go="home">← QG</button>
        <div class="gld-crest">${esc(g.sigle)}</div>
        <div class="gld-title">
          <b>${esc(g.nom)} <small style="display:inline;color:#ffd166;font-weight:800">Niv. ${glv.lv}</small></b>
          <small>Code : <span class="gld-code">${esc(g.code)}</span> · ${mb.length}/${(g.max | 0) || 20} membres</small>
        </div>
      </div>
      <div class="gld-top-r">
        <span class="gld-pill" title="Jetons de Guilde (à dépenser en Boutique de Guilde)">${GICO.tok} ${(gm.tokens | 0).toLocaleString('fr-FR')} jetons</span>
        <span class="gld-pill${gcDeux() ? ' ok' : ''}">${gcDeux() ? `✓ Salon : ${esc(pair.n || 'Allié')}` : GC.on ? `Salon ${esc(GC.code)} · attente…` : 'Solo / Salon libre'}</span>
        <button class="btn ghost" data-x="gld:copy">Copier code</button>
        <button class="btn ghost" data-x="gld:refresh"${st.srv.busy ? ' disabled' : ''}>↻</button>
      </div>
    </div>`;

    const dockHtml = `<div class="gld-dock">
      <button class="gld-tab${st.tab === 'hub' ? ' on' : ''}" data-x="gld:tab:hub">${GICO.hub} Bastion 3D</button>
      <button class="gld-tab${st.tab === 'raid' ? ' on' : ''}" data-x="gld:tab:raid">${GICO.raid} Raid 3D</button>
      <button class="gld-tab${st.tab === 'camp' ? ' on' : ''}" data-x="gld:tab:camp">${GICO.camp} Campagne (${gm.camp | 0}/15)</button>
      <button class="gld-tab${st.tab === 'shop' ? ' on' : ''}" data-x="gld:tab:shop">${GICO.shop} Boutique</button>
      <button class="gld-tab${st.tab === 'guild' ? ' on' : ''}" data-x="gld:tab:guild">${GICO.guild} Guilde & Trésor${rdyN ? `<span class="gbdg">${rdyN}</span>` : ''}</button>
    </div>`;

    if (st.tab === 'hub') {
      return wrap(topHtml, salonCardHtml(), dockHtml, false);
    }

    let panelHtml = '';
    if (st.tab === 'raid') {
      const curRaid = RAIDS[st.raidIdx] || RAIDS[0];
      const curTier = TIERS[st.tierIdx] || TIERS[0];
      const bestPct = gm.best[curRaid.id + '_t' + curTier.id] | 0;
      const launchLabel = isGuestWait
        ? 'En attente que l’hôte lance le Raid…'
        : canLaunch
          ? `Lancer en Coop Direct (+30 % butin) · ${curTier.name}${bestPct ? ` (Record ${bestPct}%)` : ''}`
          : `Connecte un allié dans le Salon pour le Bonus Coop (+30 %)`;
      panelHtml = `<div class="gld-panel">
        <div class="gld-panel-h"><h3>${GICO.raid} Raid 3D (Map 10× · Boss au %)</h3><button class="btn ghost" data-x="gld:tab:hub">Bastion 3D</button></div>
        ${salonCardHtml()}
        <h4 style="margin:12px 0 6px;color:#ffd166">1. Tier de difficulté</h4>
        <div class="gld-tiers">${TIERS.map((t, i) => `<button class="gld-tbtn${st.tierIdx === i ? ' on' : ''}" style="--tc:${t.col}" data-x="gld:tier:${i}"><b>${t.name}</b><small>${t.sub}</small><small>Butin ×${t.rewMul}</small></button>`).join('')}</div>
        <h4 style="margin:8px 0 6px;color:#ffd166">2. Boss de Raid</h4>
        <div class="gld-bosses">${RAIDS.map((r, i) => {
          const bp = gm.best[r.id + '_t' + curTier.id] | 0;
          const bc = byId(r.boss);
          return `<button class="gld-bcard${st.raidIdx === i ? ' on' : ''}" data-x="gld:rb:${i}">${bc ? pic(bc) : ''}<div><b>${r.name}</b><small>${r.sub}</small><small>100 % : ${Math.round(r.rew.gold * curTier.rewMul)} or · ${Math.round(110 * curTier.rewMul)} jetons</small>${bp ? `<span class="gld-best">Record T${curTier.id} : ${bp} %</span>` : ''}</div></button>`;
        }).join('')}</div>
        <div class="gld-milestones">
          <div class="gld-ms"><b>10 %+</b>Bronze (22 %)</div>
          <div class="gld-ms"><b>25 %+</b>Argent (42 %)</div>
          <div class="gld-ms"><b>50 %+</b>Or (65 % + Craft)</div>
          <div class="gld-ms"><b>75 %+</b>Platine (88 % + Mod)</div>
          <div class="gld-ms"><b>100 %</b>Vaincu (+ Coffre d’or)</div>
        </div>
        <div class="rowb" style="margin-top:12px;gap:8px;flex-wrap:wrap">
          ${canLaunch ? `<button class="btn big" data-x="gld:goRaid">${launchLabel}</button>` : ''}
          ${!isGuestWait && myTeam.length > 0 ? `<button class="btn ${canLaunch ? 'ghost' : 'big'}" data-x="gld:goRaidAi">Lancer avec Allié Guilde (IA) · ${curTier.name}</button>` : ''}
          ${isGuestWait ? `<button class="btn big" disabled>${launchLabel}</button>` : ''}
        </div>
      </div>`;
    } else if (st.tab === 'camp') {
      const doneN = gm.camp | 0;
      const maxUnlocked = Math.min(15, doneN + 1);
      if (!st.campSel || st.campSel > maxUnlocked) st.campSel = maxUnlocked;
      const selStg = (findCampStage(st.campSel) || findCampStage(1)).stg;
      panelHtml = `<div class="gld-panel">
        <div class="gld-panel-h"><h3>${GICO.camp} Campagne Coop de Guilde (${doneN}/15)</h3><button class="btn ghost" data-x="gld:tab:hub">Bastion 3D</button></div>
        ${salonCardHtml()}
        <div style="margin-top:10px">${CAMP_COOP.map(ch => `<div class="gld-ch">
          <div class="gld-ch-h"><b>${ch.title}</b><small>${ch.desc}</small></div>
          <div class="gld-stages">${ch.stages.map(s => {
            const done = doneN >= s.id, lock = s.id > maxUnlocked, sel = st.campSel === s.id;
            const cls = sel ? 'cur' : done ? 'done' : lock ? 'lock' : '';
            return `<button class="gld-st ${cls}" data-x="gld:campsel:${s.id}"${lock ? ' disabled' : ''}>
              <b>${s.id}. ${s.n}</b>
              <small>${s.waves.length} vague${s.waves.length > 1 ? 's' : ''} · ${s.boss ? 'Boss de Chapitre' : 'Assaut Coop'}</small>
              <em>${sel ? 'Sélectionnée ✓' : done ? 'Terminé ✓' : lock ? 'Verrouillé' : `+${s.rew.gold} or${s.rew.chest ? ' + Coffre d’or' : ''}`}</em>
            </button>`;
          }).join('')}</div>
        </div>`).join('')}</div>
        <div class="rowb" style="margin-top:12px;gap:8px;flex-wrap:wrap">
          ${canLaunch ? `<button class="btn big" data-x="gld:goCamp">Lancer Étape ${selStg.id} en Coop (+30 % butin)</button>` : ''}
          ${!isGuestWait && myTeam.length > 0 ? `<button class="btn ${canLaunch ? 'ghost' : 'big'}" data-x="gld:goCampAi">Lancer Étape ${selStg.id} avec Allié Guilde (IA)</button>` : ''}
          ${isGuestWait ? `<button class="btn big" disabled>En attente que l’hôte lance l’étape…</button>` : ''}
        </div>
      </div>`;
    } else if (st.tab === 'shop') {
      const items = gldShopItems(), bought = gm.shopBought || {};
      const relSvg = k => (window.EnergieReliques && EnergieReliques.REL_SVG && EnergieReliques.REL_SVG[k]) || '✦';
      panelHtml = `<div class="gld-panel">
        <div class="gld-panel-h"><h3>${GICO.shop} Boutique de Guilde · <span style="color:#d8b4fe">${(gm.tokens | 0).toLocaleString('fr-FR')} jetons</span></h3><button class="btn ghost" data-x="gld:tab:hub">Bastion 3D</button></div>
        <p style="margin:0 0 8px;font-size:12.5px;color:#d6ccf0">Gagne des <b>Jetons de Guilde</b> chaque jour via le Trésor de Guilde, les Raids 3D, la Campagne Coop et les Missions. Rotation des dragons tous les jours !</p>
        <div class="gld-shop-grid">${items.map(it => {
          const ok = !bought[it.key] && (gm.tokens | 0) >= it.cost;
          const vis = it.kind === 'shard' ? (byId(it.id) ? pic(byId(it.id)) : '')
            : it.kind === 'rel' ? `<div style="width:52px;height:52px;border-radius:14px;display:grid;place-items:center;background:rgba(255,255,255,.07)">${relSvg(it.rel)}</div>`
            : it.kind === 'chest' ? `<div class="chest sm" style="--c:${it.ch === 'legende' ? '#c77dff' : '#ffd166'}"><i></i></div>`
            : `<div style="width:52px;height:52px;border-radius:14px;display:grid;place-items:center;background:rgba(255,209,102,.14);color:#ffd166;font-size:22px;font-weight:900">${it.kind === 'sim' ? '⚡' : '⚙'}</div>`;
          return `<div class="gld-sitem${bought[it.key] ? ' done' : ''}">
            ${it.isNew ? '<span class="gld-new">NOUVEAU</span>' : ''}
            ${vis}
            <b>${esc(it.name)}</b>
            <small>${esc(it.sub)}</small>
            <button class="btn${ok ? '' : ' ghost'}" data-x="gld:buy:${it.key}"${ok ? '' : ' disabled'}>${bought[it.key] ? 'Acheté ✓' : `${it.cost} jetons`}</button>
          </div>`;
        }).join('')}</div>
      </div>`;
    } else {
      const tri = mb.slice().sort((a, b) => (memeNom(b.nom, me.nom) ? 1 : 0) - (memeNom(a.nom, me.nom) ? 1 : 0));
      const freeDone = gm.donDay === td, goldDone = gm.donGoldDay === td;
      panelHtml = `<div class="gld-panel">
        <div class="gld-panel-h"><h3>${GICO.guild} ${esc(g.nom)} · Trésor, Missions & Membres (${mb.length})</h3><button class="btn ghost" data-x="gld:tab:hub">Bastion 3D</button></div>
        <div class="gld-lvlbar">
          <b>Niveau de Guilde ${glv.lv}</b>
          <div class="gld-mbar" style="flex:1;min-width:120px;margin:0"><i style="width:${glv.pct}%"></i></div>
          <small>${glv.lv >= 20 ? 'Max' : `${glv.x} / ${glv.nxtReq} XP`} · Bonus : <b>+${glv.goldPct} % Or</b> en Guilde</small>
        </div>
        <div class="gld-don">
          <div class="gld-dcard">
            <div><b>Offrande quotidienne (Gratuite)</b><small>+120 jetons · +60 XP Guilde · +600 or</small></div>
            <button class="btn${freeDone ? ' ghost' : ''}" data-x="gld:don:free"${freeDone ? ' disabled' : ''}>${freeDone ? 'Fait ✓' : 'Réclamer'}</button>
          </div>
          <div class="gld-dcard">
            <div><b>Contribution d’or (2 000 or)</b><small>+220 jetons · +120 XP Guilde · +3 Reliques</small></div>
            <button class="btn${goldDone || SV.gold < 2000 ? ' ghost' : ''}" data-x="gld:don:gold"${goldDone || SV.gold < 2000 ? ' disabled' : ''}>${goldDone ? 'Fait ✓' : 'Donner'}</button>
          </div>
        </div>
        <div class="gld-grid">
          <div class="gld-card">
            <h4>Missions Coop</h4>
            ${MISSIONS.map(ms => {
              const cur = Math.min(ms.goal, gm[ms.id] || 0), done = cur >= ms.goal, cl = !!(gm.cl && gm.cl[ms.id]);
              const rTxt = Object.entries(ms.rew).map(([k, v]) => `+${v} ${k === 'gold' ? 'or' : k === 'pearl' ? 'perles' : k === 'gems' ? 'gemmes' : k === 'steel' ? 'acier' : 'médailles'}`).join(' · ') + ' · +100 jetons';
              return `<div style="margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid rgba(255,255,255,.08)">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                  <div><b style="font-size:12.5px">${ms.t}</b><small style="display:block;font-size:11px;color:#cfc5eb">${cur}/${ms.goal} · ${rTxt}</small></div>
                  <button class="btn${done && !cl ? '' : ' ghost'}" style="padding:5px 10px;font-size:11.5px" data-x="gld:claim:${ms.id}"${done && !cl ? '' : ' disabled'}>${cl ? '✓' : done ? 'Réclamer' : 'En cours'}</button>
                </div>
                <div class="gld-mbar"><i style="width:${Math.round(cur / ms.goal * 100)}%"></i></div>
              </div>`;
            }).join('')}
          </div>
          <div class="gld-card">
            <h4>Membres de ${esc(g.nom)}</h4>
            ${tri.map(m => {
              const soi = memeNom(m.nom, me.nom), conf = memeNom(st.conf.kick, m.nom);
              const btn = chef && !soi ? `<button class="btn${conf ? '' : ' ghost'}" style="padding:4px 9px;font-size:11px" data-x="gld:kick:${esc(m.nom)}"${occ}>${conf ? 'Confirmer' : 'Renvoyer'}</button>` : '';
              return `<div class="gld-row${soi ? ' on' : ''}"><div><b>${esc(m.nom)}${soi ? ' (toi)' : ''}</b><small>${m.role === 'chef' ? 'Chef' : 'Membre'}${m.niveau ? ` · Niv. ${m.niveau | 0}` : ''} · ${jjmm(m.rejoint)}</small></div>${btn}</div>`;
            }).join('')}
            <div class="rowb" style="margin-top:10px">${chef ? `<button class="btn ghost" data-x="gld:newcode"${occ}>Nouveau code</button>` : ''}<button class="btn${st.conf.leave ? '' : ' ghost'}" data-x="gld:leave"${occ}>${st.conf.leave ? 'Confirmer départ' : 'Quitter la guilde'}</button></div>
          </div>
        </div>
      </div>`;
    }

    return wrap(topHtml, panelHtml, dockHtml, true);
  }

  function copier(t) {
    const ok = () => { st.note = `Code ${t} copié !`; st.noteBad = 0; _('render')() };
    const secours = () => {
      try {
        const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(ta); ta.select(); const r = document.execCommand('copy'); ta.remove();
        if (r) return ok();
      } catch (e) { }
      st.note = `Code : ${t}`; st.noteBad = 0; _('render')();
    };
    try { if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t).then(ok, secours) } catch (e) { }
    secours();
  }

  function x(a, b) {
    const SV = _('SV');
    if (a !== 'kick') st.conf.kick = '';
    if (a !== 'leave') st.conf.leave = 0;
    if (a === 'create') {
      const nom = (document.getElementById('gld-name')?.value || st.f['gld-name'] || '').trim();
      const sigle = (document.getElementById('gld-tag')?.value || st.f['gld-tag'] || '').trim().toUpperCase();
      if (nom.length < 3 || nom.length > 20) { st.note = 'Le nom de guilde doit faire 3 à 20 caractères.'; st.noteBad = 1; return _('render')() }
      if (!/^[A-Z0-9]{2,4}$/.test(sigle)) { st.note = 'Le sigle doit faire 2 à 4 lettres ou chiffres.'; st.noteBad = 1; return _('render')() }
      return agir('POST', '/api/guildes', { nom, sigle }, d => { st.f['gld-name'] = ''; st.f['gld-tag'] = ''; st.tab = 'hub'; return `Guilde « ${d.guilde.nom} » créée ! Code : ${d.guilde.code}.` });
    }
    if (a === 'joinCode') {
      const raw = (document.getElementById('gld-code')?.value || st.f['gld-code'] || '');
      const code = raw.toUpperCase().replace(/[\s-]+/g, '');
      if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) { st.note = 'Un code d’invitation fait 6 caractères.'; st.noteBad = 1; return _('render')() }
      return agir('POST', '/api/guildes/rejoindre', { code }, d => { st.f['gld-code'] = ''; st.tab = 'hub'; return `Tu as rejoint « ${d.guilde.nom} » !` });
    }
    if (a === 'leave') {
      if (!st.conf.leave) { st.conf.leave = 1; return _('render')() }
      st.conf.leave = 0;
      return agir('POST', '/api/guilde/quitter', {}, 'Tu as quitté ta guilde.');
    }
    if (a === 'kick') {
      if (!memeNom(st.conf.kick, b)) { st.conf.kick = b; return _('render')() }
      st.conf.kick = '';
      return agir('POST', '/api/guilde/renvoyer', { nom: b }, `${b} a été renvoyé de la guilde.`);
    }
    if (a === 'newcode') return agir('POST', '/api/guilde/code', {}, d => `Nouveau code : ${d.guilde.code}.`);
    if (a === 'refresh') { charger(true); return _('render')() }
    if (a === 'copy') { const v = st.srv.v; if (v && v.guilde) copier(v.guilde.code); return }
    if (a === 'createLive') return gcCreate();
    if (a === 'joinLive') return gcJoinCode();
    if (a === 'leaveLive') return gcQuit(false);
    if (a === 'copyLive') { if (GC.code) copier(GC.code); return }
    if (a === 'seul') return finirSeul();
    if (a === 'tab') { st.tab = b; return _('render')(); }
    if (a === 'tier') { st.tierIdx = Math.max(0, Math.min(2, +b || 0)); return _('render')(); }
    if (a === 'rb') { st.raidIdx = +b || 0; return _('render')(); }
    if (a === 'campsel') { st.campSel = Math.max(1, Math.min(15, +b || 1)); return _('render')(); }
    if (a === 'pk') {
      const gm = ensureSave(), t = gm.t; const i = t.indexOf(b);
      if (i >= 0) t.splice(i, 1); else if (t.length < 5 && SV.owned[b]) t.push(b);
      st.hubSig = '';
      if (GC.on) gcSend({ fx: mySpecsStr() });
      _('save')(); return _('render')();
    }
    if (a === 'goRaid') return startRaidAuto(null, false);
    if (a === 'goRaidAi') return startRaidAuto(null, true);
    if (a === 'goCamp') return startCampStage(st.campSel || 1, null, false);
    if (a === 'goCampAi') return startCampStage(st.campSel || 1, null, true);
    if (a === 'don') {
      if (!dansGuilde()) return;
      const gm = ensureSave(), td = gldToday();
      if (b === 'free') {
        if (gm.donDay === td) return;
        gm.donDay = td; gm.tokens = (gm.tokens | 0) + 120; gm.gxp = (gm.gxp | 0) + 60; SV.gold += 600;
        st.note = 'Offrande reçue : +120 jetons de guilde, +60 XP Guilde et +600 or !';
      } else if (b === 'gold') {
        if (gm.donGoldDay === td || SV.gold < 2000) return;
        SV.gold -= 2000; gm.donGoldDay = td; gm.tokens = (gm.tokens | 0) + 220; gm.gxp = (gm.gxp | 0) + 120;
        const rk = ['cav', 'cote', 'vol'][Math.floor(Math.random() * 3)];
        if (window.EnergieReliques) EnergieReliques.addRelic(rk, 3);
        const rn = rk === 'cav' ? 'Reliques Cavernes' : rk === 'cote' ? 'Reliques Côte' : 'Reliques Volcan';
        st.note = `Contribution validée : +220 jetons, +120 XP Guilde et +3 ${rn} !`;
      }
      _('sfx')('lvl'); _('save')(); return _('render')();
    }
    if (a === 'buy') {
      if (!dansGuilde()) return;
      const gm = ensureSave(), it = gldShopItems().find(x => x.key === b);
      if (!it || gm.shopBought[it.key] || (gm.tokens | 0) < it.cost) return;
      gm.tokens -= it.cost; gm.shopBought[it.key] = 1;
      SV.chests = SV.chests || {};
      if (it.kind === 'shard') { const m = _('addSh')(it.id, it.qty); st.note = m || `+${it.qty} éclats ${window.deNom ? deNom(it.name) : 'de ' + it.name} !`; }
      else if (it.kind === 'rel') { if (window.EnergieReliques) EnergieReliques.addRelic(it.rel, it.qty); st.note = `+${it.qty} ${it.name} !`; }
      else if (it.kind === 'steel') { SV.steel += it.qty; st.note = `+${it.qty} acier de forge !`; }
      else if (it.kind === 'sim') { SV.sim += it.qty; st.note = `+${it.qty} cartes de simulation !`; }
      else if (it.kind === 'chest') { SV.chests[it.ch] = (SV.chests[it.ch] | 0) + 1; st.note = `${it.name} ajouté à tes coffres !`; }
      _('sfx')('chest'); _('save')(); return _('render')();
    }
    if (a === 'camp') return startCampStage(+b || 1);
    if (a === 'cam') { st.camWide = !st.camWide; return updateHud(); }
    if (a === 'spd' && st.raid) {
      if (!st.raid.soloAi && isSpeedLocked()) return;
      st.raid.speed = st.raid.speed === 1 ? 2 : st.raid.speed === 2 ? 3 : 1;
      if (!st.raid.soloAi) syncSpeed(st.raid.speed);
      return updateHud();
    }
    if (a === 'skip' && st.raid && (st.raid.soloAi || GC.host || gcLocal())) {
      const R = st.raid;
      R.foes.forEach(f => {
        if (!f.dead) {
          const aliveA = R.allies.filter(u => !u.dead);
          if (aliveA.length) {
            const tgt = aliveA[Math.floor(R.rng() * aliveA.length)];
            tgt.hp = Math.max(0, tgt.hp - Math.round(f.atk * 1.15));
            if (tgt.hp <= 0) tgt.dead = true;
          }
          f.dead = true; f.hp = 0; prog('m3', 1);
        }
      });
      R.done = true;
      return hostSyncPhase2();
    }
    if (a === 'abort') {
      if (st.raid && st.raid.projs) st.raid.projs.length = 0;
      st.active = false; st.raid = null; st.hubBuilt = false; st.hubSig = '';
      return _('render')();
    }
    if (a === 'claim') {
      const gm = ensureSave(), ms = MISSIONS.find(m => m.id === b);
      if (!dansGuilde() || !ms || (gm[ms.id] || 0) < ms.goal || gm.cl[ms.id]) return;
      gm.cl[ms.id] = 1;
      if (ms.rew.gold) SV.gold += ms.rew.gold;
      if (ms.rew.pearl) SV.pearl += ms.rew.pearl;
      if (ms.rew.gems) SV.gems += ms.rew.gems;
      if (ms.rew.steel) SV.steel += ms.rew.steel;
      if (ms.rew.medal) SV.medal = (SV.medal | 0) + ms.rew.medal;
      gm.tokens = (gm.tokens | 0) + 100; gm.gxp = (gm.gxp | 0) + 40;
      st.note = 'Récompense de mission + 100 jetons de guilde récupérés !';
      _('sfx')('lvl'); _('save')(); return _('render')();
    }
  }

  /* actif() est vrai dès qu'on est sur l'écran Guilde en 3D (Bastion 3D OU Raid Auto 10×) */
  function actif() { return _('S').screen === 'guilde' && !!_('V'); }
  function apres() {
    const S = _('S');
    if (S && S.screen !== 'guilde') {
      if (st.active) { st.active = false; st.raid = null; }
      st.hubBuilt = false;
      if ((S.screen === 'pvp' || S.screen === 'duel' || S.screen === 'h2') && (GC.on || GC.connecting || S.gldNet)) {
        gcQuit(true);
      }
    }
  }

  function init(ev) {
    EV = ev;
    if (!document.getElementById('gld-css')) {
      const s = document.createElement('style'); s.id = 'gld-css'; s.textContent = CSS; document.head.appendChild(s);
    }
    document.addEventListener('input', e => {
      const t = e.target;
      if (t && t.classList && t.classList.contains('gld-inp') && t.id) {
        if (t.id === 'gld-live-code') {
          const v = t.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
          st.f[t.id] = v;
          if (t.value !== v) t.value = v;
        } else {
          st.f[t.id] = t.value;
        }
      }
    }, true);
    document.addEventListener('focusout', e => {
      const t = e.target; if (!st.pend || !t || !t.classList || !t.classList.contains('gld-inp')) return;
      setTimeout(() => { if (st.pend) redessiner() }, 400);
    }, true);
    setInterval(() => { try { if (GC.on || GC.connecting) onNet() } catch (e) { } }, 1000);
    addEventListener('pagehide', () => { try { if (GC.on && window.Duel) Duel.quitter() } catch (e) { } });
  }

  window.Guilde = {
    init, vue, x, actif, frame, apres, fin, finBox, ready,
    isAI, attend, publie, pump, onJoin, onNet, decoreCombat, onBossEndTurn,
    ouvrirEquipe, appliquerEquipe, isSpeedLocked, syncSpeed,
    _etat: () => st, _gc: () => GC, TIERS, RAIDS, CAMP_COOP
  };
})();
