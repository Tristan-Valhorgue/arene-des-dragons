/* Arène des Dragons — 10 Cinématiques AAA illustrées (window.CineAAA).
   - 30 illustrations cinéma 16:9 peintes sur mesure (img/cine/c01_1.webp .. c10_3.webp)
   - Mouvements caméra Ken Burns 60 FPS GPU, flashs d'impact, secousses, barres 2.35:1,
     particules atmosphériques 100 % CSS GPU (0 canvas 2D supplémentaire -> fluide sur mobile)
   - Bande-son orchestrale WebAudio adaptative + SFX cinéma (respecte SV.snd)
   - Déclenchement automatique aux moments clés + Cinémathèque complète (lecture libre + Film complet) */
(function () {
  'use strict';

  let _ev = null;
  const _ = c => { try { return _ev ? _ev(c) : null; } catch (e) { return null; } };
  const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);

  /* =================== LES 10 CINÉMATIQUES AAA =================== */
  const CINES = [
    {
      id: 'cine_01', num: '01', tag: 'PROLOGUE · ARCANE', title: 'La Chute du Sceau',
      sub: 'Comment le Néant a brisé l’équilibre des Cinq Mondes',
      accent: '#c084fc', mood: 'void', fx: 'void', dur: '16 s',
      plans: [
        {
          img: 'img/cine/c01_1.webp', ms: 5200,
          kicker: 'Prologue · L’Âge d’Or', title: 'LA CHUTE DU SCEAU',
          pan: [1.03, 1.13, 0, -1.5, 0, 0], sfx: 'gong',
          qui: 'Chroniqueur', txt: 'Durant mille ans, le Sceau d’Or des Cinq Anciens protégea la Citadelle des Dragons au-dessus des nuages.'
        },
        {
          img: 'img/cine/c01_2.webp', ms: 5400,
          pan: [1.08, 1.22, -1.5, 1.5, -0.4, 0.5], shake: 520, flash: 'rgba(192,132,252,.55)', sfx: 'shatter',
          qui: 'Nihil, le Néant', txt: 'Mais des profondeurs surgit Nihil. D’une seule déchirure, il brisa le Sceau en cinq éclats et répandit le Voile sur le monde.'
        },
        {
          img: 'img/cine/c01_3.webp', ms: 5600,
          pan: [1.14, 1.04, 1.8, -1.5, 0, 0], flash: 'rgba(255,209,102,.32)', sfx: 'horn',
          qui: 'Solarion', txt: 'Les Cinq Anciens jurèrent de tenir la ligne jusqu’au retour d’un Lieur capable de réunir leurs flammes.'
        }
      ]
    },
    {
      id: 'cine_02', num: '02', tag: 'OUVERTURE · CITADELLE', title: 'L’Éveil du Lieur',
      sub: 'La naissance de tes trois premiers dragons',
      accent: '#ffd166', mood: 'dawn', fx: 'solar', dur: '16 s',
      plans: [
        {
          img: 'img/cine/c02_1.webp', ms: 5000,
          kicker: 'Chapitre 0 · La Citadelle', title: 'L’ÉVEIL DU LIEUR',
          pan: [1.02, 1.12, -1.5, 1.5, 0, 0], sfx: 'chime',
          qui: 'Chroniqueur', txt: 'À l’aube nouvelle, les tours de la Citadelle s’illuminent enfin : un jeune Lieur vient d’entendre l’appel.'
        },
        {
          img: 'img/cine/c02_2.webp', ms: 5400,
          pan: [1.06, 1.18, 0, 0, 0, 0], flash: 'rgba(255,236,160,.52)', sfx: 'bloom',
          qui: 'Sanctuaire', txt: 'Dans le temple des origines, trois œufs élémentaires s’éveillent ensemble : Feu, Eau et Nature s’unissent à ton sang.'
        },
        {
          img: 'img/cine/c02_3.webp', ms: 5400,
          pan: [1.15, 1.04, 2, -2, 0.3, 0], sfx: 'horn',
          qui: 'Braséro, Maelström & Sylve', txt: 'Déployant leurs ailes vers l’horizon, tes premiers compagnons s’élancent pour reconquérir les Cinq Mondes.'
        }
      ]
    },
    {
      id: 'cine_03', num: '03', tag: 'MONDE I · FEU', title: 'Les Terres de Braise',
      sub: 'L’éveil volcanique de Kaldera',
      accent: '#ff6b35', mood: 'fire', fx: 'ember', dur: '16 s',
      plans: [
        {
          img: 'img/cine/c03_1.webp', ms: 5000,
          kicker: 'Monde I · Terres de Braise', title: 'KALDERA',
          pan: [1.03, 1.14, -2, 2, 0, 0], sfx: 'rumble',
          qui: 'Chroniqueur', txt: 'Sous un ciel de cendre écarlate, les rivières de magma encerclent les ruines des forges d’obsidienne.'
        },
        {
          img: 'img/cine/c03_2.webp', ms: 5400,
          pan: [1.06, 1.22, 0, 0, 0, -0.5], shake: 480, flash: 'rgba(255,110,40,.52)', sfx: 'roar',
          qui: 'Kaldera', txt: 'Du cœur de la caldeira surgit Kaldera, l’Ancien de Braise : le Voile embrase sa colère et fait trembler la montagne !'
        },
        {
          img: 'img/cine/c03_3.webp', ms: 5400,
          pan: [1.18, 1.05, 1.5, -1.5, 0, 0], shake: 380, flash: 'rgba(255,180,60,.4)', sfx: 'impact',
          qui: 'Kaldera', txt: '« Prouve que tes dragons survivent à ma fournaise, Lieur… et le premier Éclat du Sceau sera tien ! »'
        }
      ]
    },
    {
      id: 'cine_04', num: '04', tag: 'MONDE II · EAU', title: 'La Banquise Éternelle',
      sub: 'La fureur glaciale de Léviathan',
      accent: '#38bdf8', mood: 'ice', fx: 'frost', dur: '16 s',
      plans: [
        {
          img: 'img/cine/c04_1.webp', ms: 5000,
          kicker: 'Monde II · Banquise Éternelle', title: 'LÉVIATHAN',
          pan: [1.03, 1.13, 2, -2, 0, 0], sfx: 'chime',
          qui: 'Chroniqueur', txt: 'Sous les aurores boréales, des cathédrales de glace bleue gardent le second Éclat du Sceau.'
        },
        {
          img: 'img/cine/c04_2.webp', ms: 5400,
          pan: [1.05, 1.20, 0, 0, -0.4, 0.4], shake: 460, flash: 'rgba(90,220,255,.5)', sfx: 'wave',
          qui: 'Léviathan', txt: 'La banquise se fend dans un fracas de tonnerre ! Léviathan, seigneur des marées abyssales, jaillit d’un raz-de-marée gelé.'
        },
        {
          img: 'img/cine/c04_3.webp', ms: 5400,
          pan: [1.16, 1.05, -1.5, 1.5, 0, 0], shake: 340, sfx: 'roar',
          qui: 'Léviathan', txt: '« Nul feu ne résiste à l’océan éternel. Brise le givre du Voile… ou sombre sous mes vagues ! »'
        }
      ]
    },
    {
      id: 'cine_05', num: '05', tag: 'MONDE III · NATURE', title: 'La Forêt Ancienne',
      sub: 'Le réveil millénaire de Gaïa',
      accent: '#4ade80', mood: 'nature', fx: 'pollen', dur: '16 s',
      plans: [
        {
          img: 'img/cine/c05_1.webp', ms: 5000,
          kicker: 'Monde III · Forêt Ancienne', title: 'GAÏA',
          pan: [1.02, 1.13, -1.8, 1.8, 0, 0], sfx: 'chime',
          qui: 'Chroniqueur', txt: 'Au-delà des glaces s’étendent les arbres-cathédrales, où des spores d’émeraude veillent sur des temples millénaires.'
        },
        {
          img: 'img/cine/c05_2.webp', ms: 5400,
          pan: [1.06, 1.18, 0, 0, 0, 0], flash: 'rgba(110,255,160,.45)', sfx: 'bloom',
          qui: 'Gaïa', txt: 'Couronnée de ramures dorées, Gaïa déploie ses ailes de cristal vivant pour défendre le cœur de la forêt.'
        },
        {
          img: 'img/cine/c05_3.webp', ms: 5400,
          pan: [1.15, 1.04, 1.5, -1.5, 0.3, -0.3], shake: 420, flash: 'rgba(255,220,110,.38)', sfx: 'rumble',
          qui: 'Gaïa', txt: '« Mes racines se souviennent de la trahison du Néant. Montre-moi la force de ton lien, jeune Lieur ! »'
        }
      ]
    },
    {
      id: 'cine_06', num: '06', tag: 'MONDE IV · LUMIÈRE', title: 'Les Îles Célestes',
      sub: 'Le jugement solaire de Solarion et Astraé',
      accent: '#fde047', mood: 'light', fx: 'solar', dur: '16 s',
      plans: [
        {
          img: 'img/cine/c06_1.webp', ms: 5000,
          kicker: 'Monde IV · Îles Célestes', title: 'SOLARION & ASTRAÉ',
          pan: [1.03, 1.14, 1.8, -1.8, 0, 0], sfx: 'chime',
          qui: 'Chroniqueur', txt: 'Au-dessus d’une mer de nuages d’or flottent les temples de marbre, reliés par des ponts de pure lumière.'
        },
        {
          img: 'img/cine/c06_2.webp', ms: 5400,
          pan: [1.05, 1.19, 0, 0, 0, 0], flash: 'rgba(255,244,180,.62)', sfx: 'horn',
          qui: 'Solarion', txt: 'D’une éclipse radieuse descendent Solarion et Astraé, porteurs de la lame du zénith et des constellations.'
        },
        {
          img: 'img/cine/c06_3.webp', ms: 5400,
          pan: [1.16, 1.04, -1.2, 1.2, 0, 0], shake: 360, flash: 'rgba(255,255,255,.55)', sfx: 'bloom',
          qui: 'Astraé', txt: '« Si ton cœur demeure pur face à la lumière totale, le ciel lui-même combattra à tes côtés. »'
        }
      ]
    },
    {
      id: 'cine_07', num: '07', tag: 'MONDE V · OMBRE', title: 'Les Ruines Nocturnes',
      sub: 'L’éclipse sombre d’Érèbe',
      accent: '#a855f7', mood: 'shadow', fx: 'void', dur: '16 s',
      plans: [
        {
          img: 'img/cine/c07_1.webp', ms: 5000,
          kicker: 'Monde V · Ruines Nocturnes', title: 'ÉRÈBE',
          pan: [1.03, 1.14, -1.6, 1.6, 0, 0], sfx: 'gong',
          qui: 'Chroniqueur', txt: 'Sur les falaises d’obsidienne, la cathédrale brisée veille sous une lune violette chargée de murmures.'
        },
        {
          img: 'img/cine/c07_2.webp', ms: 5400,
          pan: [1.06, 1.21, 0, 0, 0, 0], shake: 380, flash: 'rgba(180,80,255,.52)', sfx: 'shatter',
          qui: 'Érèbe', txt: 'Devant l’anneau cramoisi de l’éclipse, Érèbe étend ses ailes d’ombre absolue sur le cinquième Éclat.'
        },
        {
          img: 'img/cine/c07_3.webp', ms: 5400,
          pan: [1.18, 1.05, 1.5, -1.5, -0.4, 0.3], shake: 440, flash: 'rgba(220,70,180,.42)', sfx: 'impact',
          qui: 'Érèbe', txt: '« L’obscurité n’est pas ton ennemie, Lieur… mais seuls les plus forts méritent de la commander ! »'
        }
      ]
    },
    {
      id: 'cine_08', num: '08', tag: 'DONJON · ABYSSES', title: 'Le Donjon des Abysses',
      sub: 'Thalassor, l’Hydre aux Trois Têtes',
      accent: '#22d3ee', mood: 'abyss', fx: 'abyss', dur: '16 s',
      plans: [
        {
          img: 'img/cine/c08_1.webp', ms: 5000,
          kicker: 'Donjon · Profondeurs Scellées', title: 'THALASSOR',
          pan: [1.03, 1.14, 0, -1.8, 0, 0], sfx: 'wave',
          qui: 'Chroniqueur', txt: 'Sous l’océan dort une cathédrale engloutie, gardée par des piliers runiques aux lueurs abyssales.'
        },
        {
          img: 'img/cine/c08_2.webp', ms: 5400,
          pan: [1.06, 1.22, -1, 1, 0, 0], shake: 500, flash: 'rgba(34,211,238,.52)', sfx: 'roar',
          qui: 'Thalassor', txt: 'Du tourbillon jaillit Thalassor ! Trois gueules ancestrales protègent son cœur immortel dans les profondeurs.'
        },
        {
          img: 'img/cine/c08_3.webp', ms: 5400,
          pan: [1.17, 1.05, 1.6, -1.6, 0.3, -0.3], shake: 460, flash: 'rgba(120,245,255,.55)', sfx: 'impact',
          qui: 'Chroniqueur', txt: 'Abats ses trois têtes pour briser son bouclier, et arrache aux abysses les Reliques du Donjon !'
        }
      ]
    },
    {
      id: 'cine_09', num: '09', tag: 'ANTRE DES TITANS', title: 'Le Réveil des Cinq Titans',
      sub: 'Les colosses primordiaux de l’ancien monde',
      accent: '#f59e0b', mood: 'titan', fx: 'ember', dur: '16 s',
      plans: [
        {
          img: 'img/cine/c09_1.webp', ms: 5000,
          kicker: 'Antre des Titans · Hors du Temps', title: 'LES CINQ TITANS',
          pan: [1.03, 1.15, -1.8, 1.8, 0, 0], shake: 320, sfx: 'rumble',
          qui: 'Chroniqueur', txt: 'Sous l’orage, cinq trônes grands comme des montagnes se fissurent : les Titans primordiaux sortent de leur sommeil.'
        },
        {
          img: 'img/cine/c09_2.webp', ms: 5400,
          pan: [1.06, 1.22, 0, 0, -0.4, 0.4], shake: 560, flash: 'rgba(255,150,40,.58)', sfx: 'impact',
          qui: 'Gorgefonte', txt: 'D’un seul coup de poing incandescent, Gorgefonte pulvérise le pont d’obsidienne sous les ailes de tes dragons !'
        },
        {
          img: 'img/cine/c09_3.webp', ms: 5400,
          pan: [1.16, 1.04, 2, -2, 0, 0], flash: 'rgba(255,215,100,.4)', sfx: 'horn',
          qui: 'Chroniqueur', txt: 'Feu, Glace, Bois, Lumière et Néant : seul un Lieur légendaire osera défier ces montagnes vivantes.'
        }
      ]
    },
    {
      id: 'cine_10', num: '10', tag: 'FINAL · LE NÉANT', title: 'Le Cœur du Néant : Nihil',
      sub: 'L’affrontement final pour reforger le Sceau d’Or',
      accent: '#f43f5e', mood: 'void', fx: 'void', dur: '18 s',
      plans: [
        {
          img: 'img/cine/c10_1.webp', ms: 5400,
          kicker: 'Chapitre Final · Le Cœur du Néant', title: 'NIHIL',
          pan: [1.03, 1.15, 0, 0, 0, 0.5], sfx: 'gong',
          qui: 'Chroniqueur', txt: 'Là où les étoiles meurent, la faille du Néant attend. Toutes les batailles t’ont mené jusqu’à ce dernier seuil.'
        },
        {
          img: 'img/cine/c10_2.webp', ms: 5800,
          pan: [1.07, 1.23, -1.2, 1.2, 0, -0.5], shake: 580, flash: 'rgba(244,63,94,.55)', sfx: 'roar',
          qui: 'Nihil', txt: '« Vous avez refermé une porte… mais j’étais déjà dans la maison ! Regarde votre soleil s’éteindre ! »'
        },
        {
          img: 'img/cine/c10_3.webp', ms: 6200,
          pan: [1.14, 1.02, 0, 0, 0, 0], flash: 'rgba(255,240,170,.72)', sfx: 'bloom',
          qui: 'Les Cinq Anciens', txt: 'Cinq rayons élémentaires s’unissent dans le ciel : le Sceau d’Or renaît, et l’Arène des Dragons retrouve sa lumière éternelle !'
        }
      ]
    }
  ];

  const byCineId = id => CINES.find(c => c.id === id) || CINES[0];

  /* =================== STYLES CINÉMA 2.35:1 + GALERIE =================== */
  const CSS = `
.caaa-ov{position:fixed;inset:0;z-index:2147483400;background:#04020a;color:#fff;overflow:hidden;font-family:Inter,system-ui,sans-serif;user-select:none;-webkit-user-select:none;opacity:0;animation:caaaIn .38s ease-out forwards}
.caaa-ov.out{opacity:0!important;transition:opacity .42s ease;pointer-events:none}
@keyframes caaaIn{to{opacity:1}}
.caaa-stage{position:absolute;inset:0;overflow:hidden;background:#04020a}
.caaa-stage.shk{animation:caaaShake .42s cubic-bezier(.36,.07,.19,.97)}
@keyframes caaaShake{0%,100%{transform:translate3d(0,0,0)}15%{transform:translate3d(-9px,5px,0)}30%{transform:translate3d(8px,-6px,0)}45%{transform:translate3d(-6px,-4px,0)}60%{transform:translate3d(5px,4px,0)}75%{transform:translate3d(-3px,2px,0)}}

.caaa-shot{position:absolute;inset:0;overflow:hidden;opacity:0;transition:opacity .65s ease}
.caaa-shot.on{opacity:1}
.caaa-img{position:absolute;inset:-4%;width:108%;height:108%;object-fit:cover;object-position:center;will-change:transform;transform:scale(var(--s0,1.04)) translate(var(--x0,0%),var(--y0,0%)) rotate(var(--r0,0deg))}
.caaa-shot.on .caaa-img{animation:caaaPan var(--ms,5200ms) linear forwards}
@keyframes caaaPan{from{transform:scale(var(--s0,1.04)) translate(var(--x0,0%),var(--y0,0%)) rotate(var(--r0,0deg))}to{transform:scale(var(--s1,1.16)) translate(var(--x1,0%),var(--y1,0%)) rotate(var(--r1,0deg))}}

.caaa-vig{position:absolute;inset:0;pointer-events:none;z-index:2;background:radial-gradient(ellipse 84% 72% at 50% 46%,transparent 34%,rgba(4,2,10,.62) 84%,rgba(4,2,10,.92) 100%),linear-gradient(180deg,rgba(4,2,10,.68) 0%,transparent 22%,transparent 62%,rgba(4,2,10,.92) 100%)}
.caaa-flash{position:absolute;inset:0;pointer-events:none;z-index:6;opacity:0}
.caaa-flash.go{animation:caaaFl .62s ease-out forwards}
@keyframes caaaFl{0%{opacity:.92}100%{opacity:0}}

/* Particules atmosphériques 100 % CSS GPU (0 canvas) */
.caaa-fx{position:absolute;inset:0;pointer-events:none;z-index:3;overflow:hidden}
.caaa-p{position:absolute;left:var(--lx,50%);top:var(--ly,105%);width:var(--sz,5px);height:var(--sz,5px);border-radius:50%;background:var(--pc,#ffd166);box-shadow:0 0 10px var(--pc,#ffd166);opacity:0;will-change:transform,opacity;animation:caaaDrift var(--pd,4.2s) linear var(--pdl,0s) infinite}
.caaa-fx.frost .caaa-p{top:-5%;animation-name:caaaFall}
@keyframes caaaDrift{0%{transform:translate3d(0,0,0) scale(.6);opacity:0}18%{opacity:.85}82%{opacity:.75}100%{transform:translate3d(var(--dx,30px),-115vh,0) scale(1.1);opacity:0}}
@keyframes caaaFall{0%{transform:translate3d(0,0,0) scale(.7);opacity:0}15%{opacity:.85}85%{opacity:.7}100%{transform:translate3d(var(--dx,-35px),115vh,0) scale(1);opacity:0}}

/* Barres cinéma 2.35:1 */
.caaa-bar{position:absolute;left:0;right:0;height:clamp(38px,9.5vh,76px);background:linear-gradient(180deg,#030208,#090612);z-index:5;display:flex;align-items:center;justify-content:space-between;padding:0 clamp(14px,3vw,28px)}
.caaa-bar.top{top:0;border-bottom:1px solid color-mix(in srgb,var(--ac,#ffd166) 40%,transparent)}
.caaa-bar.bot{bottom:0;border-top:1px solid color-mix(in srgb,var(--ac,#ffd166) 40%,transparent);justify-content:center}

/* Barre de progression segmentée */
.caaa-segs{display:flex;align-items:center;gap:6px;width:min(240px,42vw)}
.caaa-seg{flex:1;height:4px;border-radius:99px;background:rgba(255,255,255,.2);overflow:hidden}
.caaa-seg i{display:block;height:100%;width:0;background:var(--ac,#ffd166);border-radius:99px}
.caaa-seg.done i{width:100%}
.caaa-seg.cur i{animation:caaaSeg var(--ms,5200ms) linear forwards}
.caaa-ov.paused .caaa-seg.cur i,.caaa-ov.paused .caaa-img{animation-play-state:paused}
@keyframes caaaSeg{from{width:0}to{width:100%}}

.caaa-head{display:flex;align-items:center;gap:10px;min-width:0}
.caaa-num{padding:3px 9px;border-radius:99px;background:color-mix(in srgb,var(--ac,#ffd166) 22%,transparent);border:1px solid var(--ac,#ffd166);color:var(--ac,#ffd166);font:800 10.5px/1 Inter,sans-serif;letter-spacing:1px;white-space:nowrap}
.caaa-ctrls{display:flex;align-items:center;gap:8px}
.caaa-cbtn{padding:6px 14px;border-radius:99px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.1);color:#fff;font:700 12px/1 Inter,sans-serif;cursor:pointer;transition:background .15s,border-color .15s}
.caaa-cbtn:hover{background:rgba(255,209,102,.24);border-color:#ffd166}

/* Titre d'ouverture cinéma */
.caaa-tcard{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);z-index:4;text-align:center;width:min(860px,90vw);pointer-events:none;opacity:0;transition:opacity .5s ease}
.caaa-tcard.on{opacity:1;animation:caaaTitle 1.05s cubic-bezier(.16,.84,.3,1) both}
@keyframes caaaTitle{from{opacity:0;transform:translate(-50%,-44%) scale(1.08);letter-spacing:.18em}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}
.caaa-kicker{display:inline-block;padding:5px 16px;border-radius:99px;background:rgba(8,4,20,.72);border:1px solid var(--ac,#ffd166);color:#ffeaa0;font:800 clamp(10px,1.5vw,13px)/1 Inter,sans-serif;letter-spacing:2.4px;text-transform:uppercase;margin-bottom:10px}
.caaa-h1{margin:0;font:400 clamp(34px,6.4vw,70px)/1 Anton,Impact,sans-serif;letter-spacing:2.5px;background:linear-gradient(180deg,#ffffff 0%,#ffefad 48%,var(--ac,#ffd166) 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 6px 22px rgba(0,0,0,.92))}

/* Sous-titres cinéma */
.caaa-subwrap{position:absolute;left:50%;bottom:calc(clamp(38px,9.5vh,76px) + 14px);transform:translateX(-50%);z-index:5;width:min(820px,92vw);pointer-events:none}
.caaa-subbox{padding:12px 20px;border-radius:16px;background:linear-gradient(180deg,rgba(10,6,22,.82),rgba(6,3,15,.92));border:1px solid color-mix(in srgb,var(--ac,#ffd166) 42%,rgba(255,255,255,.16));box-shadow:0 12px 34px rgba(0,0,0,.72);text-align:center;animation:caaaSub .4s ease-out}
@keyframes caaaSub{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.caaa-qui{display:block;font:800 11.5px/1 Inter,sans-serif;letter-spacing:1.8px;text-transform:uppercase;color:var(--ac,#ffd166);margin-bottom:5px}
.caaa-txt{margin:0;font:600 clamp(13.5px,2.1vw,18px)/1.42 Inter,sans-serif;color:#f8f5ff;text-shadow:0 2px 6px rgba(0,0,0,.85)}
.caaa-hint{font:600 11.5px/1 Inter,sans-serif;color:rgba(255,255,255,.55);letter-spacing:.4px}

/* Écran de fin rapide (Revoir / Suivante / Fermer) */
.caaa-end{position:absolute;inset:0;z-index:7;background:rgba(5,3,14,.84);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:20px;text-align:center;animation:caaaIn .3s ease-out}
.caaa-end h2{margin:0;font:400 clamp(26px,5vw,42px)/1.05 Anton,Impact,sans-serif;color:#ffd166;letter-spacing:1px}
.caaa-end p{margin:0;color:#d6cef0;font-size:14px;max-width:480px}
.caaa-end-btns{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:6px}
.caaa-ebtn{padding:11px 20px;border-radius:12px;border:1px solid rgba(255,248,200,.7);background:linear-gradient(180deg,#ffe899,#f7be38 55%,#df8b12);color:#1c0e02;font:900 14px/1 Inter,sans-serif;cursor:pointer;box-shadow:0 6px 18px rgba(245,158,11,.35)}
.caaa-ebtn.sec{background:rgba(255,255,255,.09);border-color:rgba(255,255,255,.26);color:#fff;box-shadow:none;font-weight:700}
.caaa-ebtn:hover{filter:brightness(1.08)}

/* Galerie Cinémathèque dans Chroniques */
.caaa-gal-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px;border-radius:18px;margin-bottom:14px;background:radial-gradient(circle at 12% 0%,rgba(255,209,102,.18),transparent 52%),linear-gradient(160deg,rgba(42,22,82,.92),rgba(16,9,34,.96));border:1.5px solid rgba(255,209,102,.45)}
.caaa-gal-head h3{margin:0;font:400 24px/1.05 Anton,Impact,sans-serif;color:#ffd166;letter-spacing:.6px}
.caaa-gal-head p{margin:4px 0 0;font-size:13px;color:#d4cbed}
.caaa-gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px;margin-bottom:16px}
.caaa-card{position:relative;border-radius:16px;overflow:hidden;border:1.5px solid color-mix(in srgb,var(--ac,#ffd166) 45%,rgba(255,255,255,.14));background:linear-gradient(170deg,#201242,#100822);box-shadow:0 10px 26px rgba(0,0,0,.5);display:flex;flex-direction:column;cursor:pointer;transition:transform .2s,border-color .2s,box-shadow .2s;text-align:left;padding:0;color:#fff;font:inherit}
.caaa-card:hover{transform:translateY(-3px);border-color:var(--ac,#ffd166);box-shadow:0 14px 34px rgba(0,0,0,.65),0 0 24px color-mix(in srgb,var(--ac,#ffd166) 28%,transparent)}
.caaa-thumb{position:relative;aspect-ratio:16/9;overflow:hidden;background:#0a0616}
.caaa-thumb img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .35s ease}
.caaa-card:hover .caaa-thumb img{transform:scale(1.07)}
.caaa-thumb::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,3,14,.2) 0%,transparent 45%,rgba(16,8,34,.96) 100%)}
.caaa-play{position:absolute;left:50%;top:48%;transform:translate(-50%,-50%);z-index:2;width:48px;height:48px;border-radius:50%;background:rgba(12,6,28,.78);border:2px solid var(--ac,#ffd166);display:grid;place-items:center;color:#ffd166;font-size:18px;box-shadow:0 0 20px rgba(0,0,0,.65);transition:transform .2s,background .2s}
.caaa-card:hover .caaa-play{transform:translate(-50%,-50%) scale(1.12);background:var(--ac,#ffd166);color:#120822}
.caaa-tag{position:absolute;left:9px;top:9px;z-index:2;padding:3px 9px;border-radius:99px;background:rgba(8,4,20,.82);border:1px solid color-mix(in srgb,var(--ac,#ffd166) 65%,transparent);color:var(--ac,#ffd166);font:800 10px/1 Inter,sans-serif;letter-spacing:.7px}
.caaa-seen{position:absolute;right:9px;top:9px;z-index:2;padding:3px 8px;border-radius:99px;background:rgba(34,197,94,.22);border:1px solid #4ade80;color:#bbf7d0;font:800 10px/1 Inter,sans-serif}
.caaa-dur{position:absolute;right:9px;bottom:8px;z-index:2;padding:2px 7px;border-radius:6px;background:rgba(0,0,0,.72);color:#e2dcf5;font:700 10.5px/1 Inter,sans-serif}
.caaa-cbody{padding:11px 14px 14px;display:flex;flex-direction:column;gap:4px}
.caaa-cbody b{font:400 19px/1.1 Anton,Impact,sans-serif;letter-spacing:.4px;color:#fff}
.caaa-cbody small{font-size:12.5px;color:#bfb6dc;line-height:1.35}
@media (max-height:460px){
  .caaa-bar{height:36px}
  .caaa-subwrap{bottom:44px}
  .caaa-subbox{padding:8px 14px;border-radius:12px}
  .caaa-txt{font-size:13px}
}
`;

  function ensureCss() {
    if (document.getElementById('caaa-css')) return;
    const st = document.createElement('style');
    st.id = 'caaa-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  /* =================== BANDE-SON ORCHESTRALE WEBAUDIO =================== */
  const MOOD_CHORDS = {
    void:   [[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 58], [40, 47, 52, 56]],
    dawn:   [[48, 55, 60, 64], [53, 60, 65, 69], [50, 57, 62, 65], [55, 62, 67, 71]],
    fire:   [[38, 45, 50, 53], [39, 46, 51, 55], [38, 45, 50, 57], [36, 43, 48, 52]],
    ice:    [[48, 55, 63, 67], [44, 51, 56, 63], [46, 53, 58, 65], [43, 50, 55, 62]],
    nature: [[43, 50, 55, 59], [48, 55, 60, 64], [45, 52, 57, 60], [50, 57, 62, 66]],
    light:  [[50, 57, 62, 66], [55, 62, 67, 71], [57, 64, 69, 73], [50, 57, 66, 74]],
    shadow: [[40, 47, 52, 55], [41, 48, 53, 56], [43, 50, 55, 58], [40, 47, 52, 59]],
    abyss:  [[36, 43, 48, 51], [38, 45, 50, 53], [41, 48, 53, 56], [36, 43, 51, 55]],
    titan:  [[36, 43, 48, 55], [34, 41, 46, 53], [37, 44, 49, 56], [36, 43, 48, 55]]
  };

  let _aud = null;
  function stopAudio() {
    if (!_aud) return;
    clearInterval(_aud.iv);
    try {
      const t = _aud.ctx.currentTime;
      _aud.master.gain.cancelScheduledValues(t);
      _aud.master.gain.setTargetAtTime(0.0001, t, 0.14);
      const m = _aud.master;
      setTimeout(() => { try { m.disconnect(); } catch (e) { } }, 500);
    } catch (e) { }
    _aud = null;
  }

  function startAudio(mood) {
    stopAudio();
    const SV = _('SV'), AU = _('AU');
    if (!SV || !SV.snd || !AU || !AU.ctx || AU.ctx.state !== 'running') return;
    const ctx = AU.ctx;
    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);
    master.gain.setTargetAtTime(SV.snd >= 2 ? 0.28 : 0.0001, ctx.currentTime, 0.35);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = mood === 'light' || mood === 'dawn' ? 2400 : 1350;
    lp.connect(master);

    const chords = MOOD_CHORDS[mood] || MOOD_CHORDS.void;
    let step = 0;

    function playChord() {
      if (!_aud || _aud.master !== master || ctx.state !== 'running') return;
      const t = ctx.currentTime + 0.02;
      const ch = chords[step % chords.length];
      // Nappe orchestrale chaude
      ch.forEach((m, i) => {
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = i === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(NOTE(m), t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(i === 0 ? 0.22 : 0.12, t + 0.55);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 3.6);
        osc.connect(g); g.connect(lp);
        osc.start(t); osc.stop(t + 3.7);
      });
      // Tambour profond sur les ambiances épiques
      if (mood === 'fire' || mood === 'titan' || mood === 'void' || mood === 'abyss') {
        const k = ctx.createOscillator(), kg = ctx.createGain();
        k.type = 'sine';
        k.frequency.setValueAtTime(92, t);
        k.frequency.exponentialRampToValueAtTime(34, t + 0.32);
        kg.gain.setValueAtTime(0.42, t);
        kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
        k.connect(kg); kg.connect(master);
        k.start(t); k.stop(t + 0.42);
      } else {
        // Arpège harpe cristalline
        ch.slice(1).forEach((m, i) => {
          const h = ctx.createOscillator(), hg = ctx.createGain();
          h.type = 'sine';
          h.frequency.setValueAtTime(NOTE(m + 12), t + i * 0.28);
          hg.gain.setValueAtTime(0.0001, t + i * 0.28);
          hg.gain.linearRampToValueAtTime(0.09, t + i * 0.28 + 0.02);
          hg.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.28 + 1.2);
          h.connect(hg); hg.connect(master);
          h.start(t + i * 0.28); h.stop(t + i * 0.28 + 1.25);
        });
      }
      step++;
    }

    _aud = { ctx, master, iv: 0 };
    if (SV.snd >= 2) {
      playChord();
      _aud.iv = setInterval(playChord, 3200);
    }
  }

  function cineSfx(kind) {
    const SV = _('SV'), AU = _('AU');
    if (!SV || !SV.snd || !AU || !AU.ctx || AU.ctx.state !== 'running') return;
    const ctx = AU.ctx, t = ctx.currentTime + 0.01;
    const tone = (f1, f2, dur, type, vol, dt = 0) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f1, t + dt);
      if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(24, f2), t + dt + dur);
      g.gain.setValueAtTime(0.0001, t + dt);
      g.gain.linearRampToValueAtTime(vol, t + dt + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dt + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(t + dt); o.stop(t + dt + dur + 0.03);
    };
    try {
      if (kind === 'gong') { tone(98, 72, 1.4, 'sine', 0.26); tone(196, 185, 0.9, 'triangle', 0.12); }
      else if (kind === 'shatter') { tone(120, 28, 0.75, 'sawtooth', 0.24); [880, 1320, 1760].forEach((f, i) => tone(f, f * 0.7, 0.22, 'triangle', 0.08, i * 0.04)); }
      else if (kind === 'horn') { tone(146, 148, 1.1, 'sawtooth', 0.12); tone(220, 222, 1.0, 'triangle', 0.14, 0.08); }
      else if (kind === 'roar') { tone(160, 48, 0.85, 'sawtooth', 0.2); tone(95, 36, 0.9, 'sine', 0.26); }
      else if (kind === 'impact') { tone(130, 26, 0.52, 'sine', 0.34); tone(240, 62, 0.3, 'triangle', 0.16); }
      else if (kind === 'rumble') { tone(74, 38, 1.1, 'sine', 0.26); }
      else if (kind === 'wave') { tone(260, 95, 0.85, 'triangle', 0.14); tone(520, 310, 0.6, 'sine', 0.09, 0.1); }
      else if (kind === 'bloom') { [64, 68, 71, 76, 80].forEach((n, i) => tone(NOTE(n), NOTE(n), 0.75, 'sine', 0.08, i * 0.07)); }
      else { [72, 76, 79, 84].forEach((n, i) => tone(NOTE(n), NOTE(n), 0.65, 'sine', 0.07, i * 0.08)); }
    } catch (e) { }
  }

  /* =================== PARTICULES CSS LÉGÈRES =================== */
  const FX_COLORS = {
    ember: ['#ff6b35', '#ffd166', '#ff9f1c'],
    frost: ['#7ee8ff', '#e0f7ff', '#38bdf8'],
    pollen: ['#4ade80', '#fde047', '#bbf7d0'],
    solar: ['#fff4bd', '#ffd166', '#ffffff'],
    void: ['#c084fc', '#f43f5e', '#e9d5ff'],
    abyss: ['#22d3ee', '#7ee8ff', '#a5f3fc']
  };
  function fxHtml(fxType) {
    const cols = FX_COLORS[fxType] || FX_COLORS.solar;
    let h = '';
    for (let i = 0; i < 16; i++) {
      const lx = Math.round(4 + Math.random() * 92);
      const sz = (3 + Math.random() * 4.5).toFixed(1);
      const pd = (3.4 + Math.random() * 3.2).toFixed(2);
      const pdl = (-Math.random() * 4.5).toFixed(2);
      const dx = Math.round((Math.random() - 0.5) * 90);
      const pc = cols[i % cols.length];
      h += `<i class="caaa-p" style="--lx:${lx}%;--sz:${sz}px;--pd:${pd}s;--pdl:${pdl}s;--dx:${dx}px;--pc:${pc}"></i>`;
    }
    return h;
  }

  /* =================== LECTEUR CINÉMA =================== */
  let activeClose = null;

  function markSeen(id) {
    const SV = _('SV');
    if (!SV) return;
    SV.cineAAA = SV.cineAAA || {};
    if (!SV.cineAAA[id]) {
      SV.cineAAA[id] = 1;
      try { _('save')(); } catch (e) { }
    }
  }

  function play(id, opts) {
    opts = opts || {};
    ensureCss();
    if (activeClose) { try { activeClose(true); } catch (e) { } activeClose = null; }

    const c = byCineId(id);
    if (!c) return Promise.resolve();
    const idxAll = CINES.findIndex(x => x.id === c.id);
    const nextCine = opts.chain && idxAll >= 0 && idxAll + 1 < CINES.length ? CINES[idxAll + 1] : null;

    // Précharge les 3 plans immédiatement pour des transitions fluides
    c.plans.forEach(p => { const im = new Image(); im.src = p.img; });

    markSeen(c.id);

    return new Promise(resolve => {
      const ov = document.createElement('div');
      ov.className = 'caaa-ov';
      ov.style.setProperty('--ac', c.accent);
      ov.innerHTML = `
        <div class="caaa-stage" id="caaa-st">
          ${c.plans.map((p, i) => {
            const [s0, s1, x0, x1, r0, r1] = p.pan || [1.04, 1.15, 0, 0, 0, 0];
            return `<div class="caaa-shot" data-s="${i}" style="--ms:${p.ms}ms;--s0:${s0};--s1:${s1};--x0:${x0}%;--x1:${x1}%;--y0:0%;--y1:0%;--r0:${r0 || 0}deg;--r1:${r1 || 0}deg"><img class="caaa-img" src="${p.img}" alt="${c.title}"></div>`;
          }).join('')}
        </div>
        <div class="caaa-vig"></div>
        <div class="caaa-fx ${c.fx}">${fxHtml(c.fx)}</div>
        <div class="caaa-flash" id="caaa-fl"></div>
        <div class="caaa-tcard" id="caaa-tc"></div>
        <div class="caaa-subwrap" id="caaa-sw"></div>
        <div class="caaa-bar top">
          <div class="caaa-head">
            <span class="caaa-num">${c.num} / 10</span>
            <div class="caaa-segs">${c.plans.map((p, i) => `<span class="caaa-seg" data-sg="${i}" style="--ms:${p.ms}ms"><i></i></span>`).join('')}</div>
          </div>
          <div class="caaa-ctrls">
            <button type="button" class="caaa-cbtn" id="caaa-pause">Pause</button>
            <button type="button" class="caaa-cbtn" id="caaa-skip">Passer ✕</button>
          </div>
        </div>
        <div class="caaa-bar bot"><span class="caaa-hint">${c.title} · Touche l’écran pour avancer</span></div>
      `;
      document.body.appendChild(ov);

      const stage = ov.querySelector('#caaa-st');
      const fl = ov.querySelector('#caaa-fl');
      const tc = ov.querySelector('#caaa-tc');
      const sw = ov.querySelector('#caaa-sw');
      const btnPause = ov.querySelector('#caaa-pause');
      const btnSkip = ov.querySelector('#caaa-skip');

      let cur = -1, tm = 0, paused = false, rem = 0, shotAt = 0, closed = false;

      startAudio(c.mood);

      const finish = (immediate, skipCallback) => {
        if (closed) return;
        closed = true;
        clearTimeout(tm);
        stopAudio();
        window.removeEventListener('keydown', onKey, true);
        if (activeClose === finish) activeClose = null;
        if (immediate) {
          ov.remove();
          resolve();
          return;
        }
        ov.classList.add('out');
        setTimeout(() => {
          ov.remove();
          if (!skipCallback && opts.onDone) { try { opts.onDone(); } catch (e) { } }
          resolve();
        }, 420);
      };
      activeClose = finish;

      function showEndCard() {
        clearTimeout(tm);
        if (opts.chain && nextCine) {
          finish(true, true);
          play(nextCine.id, opts);
          return;
        }
        if (opts.auto) { finish(false); return; }
        const nxt = idxAll >= 0 && idxAll + 1 < CINES.length ? CINES[idxAll + 1] : null;
        const end = document.createElement('div');
        end.className = 'caaa-end';
        end.innerHTML = `
          <span class="caaa-kicker">${c.tag}</span>
          <h2>${c.title}</h2>
          <p>${c.sub}</p>
          <div class="caaa-end-btns">
            <button type="button" class="caaa-ebtn sec" id="caaa-re">Revoir</button>
            ${nxt ? `<button type="button" class="caaa-ebtn" id="caaa-nx">Suivante : ${nxt.title} ›</button>` : ''}
            <button type="button" class="caaa-ebtn ${nxt ? 'sec' : ''}" id="caaa-cl">Fermer</button>
          </div>
        `;
        ov.appendChild(end);
        end.querySelector('#caaa-re').onclick = e => { e.stopPropagation(); finish(true, true); play(c.id, opts); };
        const nxb = end.querySelector('#caaa-nx');
        if (nxb) nxb.onclick = e => { e.stopPropagation(); finish(true, true); play(nxt.id, opts); };
        end.querySelector('#caaa-cl').onclick = e => { e.stopPropagation(); finish(false); };
      }

      function showShot(i) {
        if (closed) return;
        if (i >= c.plans.length) return showEndCard();
        cur = i;
        const p = c.plans[i];
        shotAt = Date.now();
        rem = p.ms;

        ov.querySelectorAll('.caaa-shot').forEach((el, k) => el.classList.toggle('on', k === i));
        ov.querySelectorAll('.caaa-seg').forEach((el, k) => {
          el.classList.remove('done', 'cur');
          if (k < i) el.classList.add('done');
          else if (k === i) { void el.offsetWidth; el.classList.add('cur'); }
        });

        // Titre cinéma sur le 1er plan
        if (p.title) {
          tc.innerHTML = `${p.kicker ? `<span class="caaa-kicker">${p.kicker}</span>` : ''}<h1 class="caaa-h1">${p.title}</h1>`;
          tc.classList.remove('on'); void tc.offsetWidth; tc.classList.add('on');
        } else {
          tc.classList.remove('on');
        }

        // Sous-titres cinéma
        sw.innerHTML = `<div class="caaa-subbox">${p.qui ? `<span class="caaa-qui">${p.qui}</span>` : ''}<p class="caaa-txt">${p.txt}</p></div>`;

        // Secousse & flash d'impact
        if (p.shake) {
          stage.classList.remove('shk'); void stage.offsetWidth; stage.classList.add('shk');
        }
        if (p.flash) {
          fl.style.background = `radial-gradient(circle at 50% 45%,#fff 0%,${p.flash} 42%,transparent 78%)`;
          fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
        }
        if (p.sfx) cineSfx(p.sfx);

        clearTimeout(tm);
        tm = setTimeout(() => showShot(i + 1), p.ms);
      }

      btnSkip.onclick = e => { e.stopPropagation(); finish(false); };
      btnPause.onclick = e => {
        e.stopPropagation();
        if (closed) return;
        paused = !paused;
        ov.classList.toggle('paused', paused);
        btnPause.textContent = paused ? 'Reprendre' : 'Pause';
        if (paused) {
          clearTimeout(tm);
          rem = Math.max(400, rem - (Date.now() - shotAt));
        } else {
          shotAt = Date.now();
          tm = setTimeout(() => showShot(cur + 1), rem);
        }
      };

      ov.addEventListener('click', e => {
        if (e.target.closest('.caaa-bar,.caaa-end')) return;
        if (paused) { btnPause.click(); return; }
        clearTimeout(tm);
        showShot(cur + 1);
      });

      const onKey = e => {
        if (e.key === 'Escape') { e.preventDefault(); finish(false); }
        else if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'Enter') {
          if (ov.querySelector('.caaa-end')) return;
          e.preventDefault(); clearTimeout(tm); showShot(cur + 1);
        }
      };
      window.addEventListener('keydown', onKey, true);

      showShot(0);
    });
  }

  function playAll() {
    play(CINES[0].id, { chain: true });
  }

  /* =================== GALERIE CINÉMATHÈQUE (CHRONIQUES) =================== */
  function galleryHtml() {
    ensureCss();
    const SV = _('SV') || {};
    const seen = SV.cineAAA || {};
    const nSeen = CINES.filter(c => seen[c.id]).length;
    return `<div class="caaa-gal-head">
      <div>
        <h3>Cinémathèque AAA · 10 Cinématiques</h3>
        <p>Découvre l’histoire complète d’Arène des Dragons en 10 cinématiques illustrées et sonorisées (${nSeen}/10 vues).</p>
      </div>
      <button type="button" class="btn big" data-x="caaa:all">▶ Regarder le film complet</button>
    </div>
    <div class="caaa-gal">${CINES.map(c => `<button type="button" class="caaa-card" style="--ac:${c.accent}" data-x="caaa:${c.id}">
      <div class="caaa-thumb">
        <img loading="lazy" src="${c.plans[1].img}" alt="${c.title}">
        <span class="caaa-tag">${c.num} · ${c.tag}</span>
        ${seen[c.id] ? '<span class="caaa-seen">Vue ✓</span>' : ''}
        <span class="caaa-play">▶</span>
        <span class="caaa-dur">${c.dur}</span>
      </div>
      <div class="caaa-cbody">
        <b>${c.title}</b>
        <small>${c.sub}</small>
      </div>
    </button>`).join('')}</div>`;
  }

  /* =================== DÉCLENCHEMENT AUTOMATIQUE AUX MOMENTS CLÉS =================== */
  let autoTimer = 0;
  function pickAuto() {
    const SV = _('SV'), S = _('S');
    if (!SV || !S) return null;
    if (SV.hist && SV.hist.off) return null;
    if (activeClose || document.querySelector('.caaa-ov,.niv-ov,.dbov,.cpov,.hs')) return null;
    const seen = SV.cineAAA || {};
    if (S.screen === 'home' && SV.prologueDone && !seen.cine_02) return 'cine_02';
    if (S.screen === 'camp') {
      const campW = _('campW');
      const w = campW ? campW() : 0;
      const map = ['cine_03', 'cine_04', 'cine_05', 'cine_06', 'cine_07'];
      if (w >= 0 && w < 5 && !seen[map[w]]) return map[w];
      if (w === 9 && !seen.cine_10) return 'cine_10';
    }
    if (S.screen === 'dj' && !seen.cine_08) return 'cine_08';
    if (S.screen === 'tit' && !seen.cine_09) return 'cine_09';
    return null;
  }

  function apres() {
    clearTimeout(autoTimer);
    const id = pickAuto();
    if (!id) return;
    autoTimer = setTimeout(() => {
      if (pickAuto() === id) play(id, { auto: true });
    }, 650);
  }

  function x(a) {
    if (a === 'all') return playAll();
    if (a === 'gal') {
      const S = _('S'), render = _('render');
      if (S && render) { S.screen = 'hist'; S.hsT = 'cine'; render(); }
      return;
    }
    return play(a);
  }

  window.CineAAA = {
    init(ev) { _ev = ev; ensureCss(); },
    play,
    playAll,
    galleryHtml,
    apres,
    x,
    list: CINES,
    isActive: () => !!activeClose
  };
})();
