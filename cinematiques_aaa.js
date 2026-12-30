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

  /* =================== LES 10 CINÉMATIQUES AAA — LE PACTE DE L'ABÎME =================== */
  const CINES = [
    {
      id: 'cine_01', num: '01', tag: '1 000 ANS PLUS TARD · LE PACTE', title: 'Le Siège de la Nuit',
      sub: 'Mille ans après le scellement d’Abysmalis, la guerre des Clans pousse Nihil au Pacte',
      accent: '#c084fc', mood: 'void', fx: 'void', dur: '30 s',
      plans: [
        {
          img: 'img/cine/c01_1.webp', ms: 14100,
          kicker: '1 000 ANS PLUS TARD · LA GUERRE DES CLANS', title: 'LE PACTE DE L’ABÎME',
          pan: [1.03, 1.14, 0, -1.5, 0, 0], sfx: 'gong',
          qui: 'Chroniqueur', txt: 'Mille ans après le scellement d’Abysmalis, les descendants des cinq Fondateurs oublièrent leur serment. Quatre Clans encerclèrent la Nuit… Érèbe voulut capituler. Nihil refusa de s’agenouiller.'
        },
        {
          img: 'img/cine/c01_2.webp', ms: 5400,
          pan: [1.07, 1.22, -1.5, 1.5, -0.4, 0.4], shake: 540, flash: 'rgba(244,63,94,.52)', sfx: 'shatter',
          qui: 'Chroniqueur', txt: 'Sous la Citadelle, Nihil scella un Pacte de Sang avec Abysmalis.'
        },
        {
          img: 'img/cine/c01_3.webp', ms: 10500,
          pan: [1.15, 1.04, 1.8, -1.5, 0, 0], shake: 480, flash: 'rgba(192,132,252,.52)', sfx: 'impact',
          qui: 'Chroniqueur', txt: 'L’onde pourpre brisa le siège… et fracassa l’équilibre du monde. La Brume Noire engloutit les cinq Clans dans la haine et le sang.'
        }
      ]
    },
    {
      id: 'cine_02', num: '02', tag: 'OUVERTURE · SURVIVANTS', title: 'Un Lieur sans Bannière',
      sub: 'Trois dragonnets de clans ennemis unis dans les cendres',
      accent: '#ffd166', mood: 'dawn', fx: 'solar', dur: '30 s',
      plans: [
        {
          img: 'img/cine/c02_1.webp', ms: 10400,
          kicker: 'Ouverture · Après la Rupture', title: 'SANS BANNIÈRE',
          pan: [1.02, 1.13, -1.5, 1.5, 0, 0], sfx: 'chime',
          qui: 'Chroniqueur', txt: 'Des années plus tard, la Citadelle tient à peine debout. Chaque Clan se barricade sur ses terres pendant que l’Abîme ronge le monde.'
        },
        {
          img: 'img/cine/c02_2.webp', ms: 10000,
          pan: [1.06, 1.18, 0, 0, 0, 0], flash: 'rgba(255,236,160,.48)', sfx: 'bloom',
          qui: 'Chroniqueur', txt: 'Trois œufs abandonnés de trois clans ennemis ont éclos le même soir pour un seul Lieur : Feu, Eau et Forêt dans un même souffle.'
        },
        {
          img: 'img/cine/c02_3.webp', ms: 9600,
          pan: [1.15, 1.04, 2, -2, 0.3, 0], sfx: 'horn',
          qui: 'Braséro', txt: '« S’ils refusent de s’unir, on ira briser leur orgueil un Clan après l’autre ! »'
        }
      ]
    },
    {
      id: 'cine_03', num: '03', tag: 'ACTE I · CH. 1 · BRASIER', title: 'La Colère du Brasier',
      sub: 'Kaldera et la faute du Siège de la Nuit',
      accent: '#ff6b35', mood: 'fire', fx: 'ember', dur: '31 s',
      plans: [
        {
          img: 'img/cine/c03_1.webp', ms: 11500,
          kicker: 'Acte I · Chapitre 1 · Terres de Braise', title: 'KALDERA',
          pan: [1.03, 1.14, -2, 2, 0, 0], sfx: 'rumble',
          qui: 'Maelström', txt: '« Depuis la Rupture, le Brasier brûle tout ce qui passe. La Brume Noire nourrit leur rage… et leur culpabilité. »'
        },
        {
          img: 'img/cine/c03_2.webp', ms: 8900,
          pan: [1.06, 1.22, 0, 0, 0, -0.5], shake: 480, flash: 'rgba(255,110,40,.52)', sfx: 'roar',
          qui: 'Kaldera', txt: '« L’Aube nous a trahis, la Nuit a ouvert l’enfer… et un gamin sans bannière ose me parler de paix ?! »'
        },
        {
          img: 'img/cine/c03_3.webp', ms: 10500,
          pan: [1.18, 1.05, 1.5, -1.5, 0, 0], shake: 380, flash: 'rgba(255,180,60,.42)', sfx: 'impact',
          qui: 'Kaldera', txt: '« Nous avons incendié la Nuit les premiers… Si tu brises ma fureur, le Brasier paiera sa dette par le sang ! »'
        }
      ]
    },
    {
      id: 'cine_04', num: '04', tag: 'ACTE I · CH. 2 · MARÉES', title: 'Les Eaux Rongées',
      sub: 'Léviathan face au poison remonté du Donjon',
      accent: '#38bdf8', mood: 'ice', fx: 'frost', dur: '30 s',
      plans: [
        {
          img: 'img/cine/c04_1.webp', ms: 10200,
          kicker: 'Acte I · Chapitre 2 · Banquise Éternelle', title: 'LÉVIATHAN',
          pan: [1.03, 1.13, 2, -2, 0, 0], sfx: 'chime',
          qui: 'Maelström', txt: '« Mon clan pensait que l’océan nous garderait hors d’atteinte. Mais les bêtes du Donjon pourrissent déjà nos fosses. »'
        },
        {
          img: 'img/cine/c04_2.webp', ms: 8000,
          pan: [1.05, 1.20, 0, 0, -0.4, 0.4], shake: 460, flash: 'rgba(90,220,255,.5)', sfx: 'wave',
          qui: 'Léviathan', txt: '« Encore des émissaires de la surface ! Qui t’envoie achever les Marées : le Brasier… ou les monstres d’en dessous ? »'
        },
        {
          img: 'img/cine/c04_3.webp', ms: 11700,
          pan: [1.16, 1.05, -1.5, 1.5, 0, 0], shake: 340, sfx: 'roar',
          qui: 'Léviathan', txt: '« Quelqu’un a ouvert le Donjon de l’intérieur, Lieur. Si tu survis à mes vagues, je te jure l’alliance des Marées ! »'
        }
      ]
    },
    {
      id: 'cine_05', num: '05', tag: 'ACTE I · CH. 3 · FORÊT', title: 'Le Secret des Racines',
      sub: 'L’aveu de Gaïa sur la tragédie de Nihil',
      accent: '#4ade80', mood: 'nature', fx: 'pollen', dur: '30 s',
      plans: [
        {
          img: 'img/cine/c05_1.webp', ms: 12300,
          kicker: 'Acte I · Chapitre 3 · Forêt Ancienne', title: 'GAÏA',
          pan: [1.02, 1.13, -1.8, 1.8, 0, 0], sfx: 'chime',
          qui: 'Sylve', txt: '« Les racines touchent les catacombes de Mycora et Sylvanok… Gaïa ne rugit pas de colère. Elle pleure de honte. »'
        },
        {
          img: 'img/cine/c05_2.webp', ms: 8000,
          pan: [1.06, 1.18, 0, 0, 0, 0], flash: 'rgba(110,255,160,.45)', sfx: 'bloom',
          qui: 'Gaïa', txt: '« Nous avons regardé la guerre des Clans sans bouger. Aujourd’hui, le poison que nous avons laissé naître dévore mon cœur ! »'
        },
        {
          img: 'img/cine/c05_3.webp', ms: 10100,
          pan: [1.15, 1.04, 1.5, -1.5, 0.3, -0.3], shake: 420, flash: 'rgba(255,220,110,.38)', sfx: 'rumble',
          qui: 'Gaïa', txt: '« Nihil n’était pas un monstre, enfant… C’est notre siège qui l’a jeté dans les bras d’Abysmalis ! »'
        }
      ]
    },
    {
      id: 'cine_06', num: '06', tag: 'ACTE I · CH. 4 · L’AUBE', title: 'La Tour d’Ivoire',
      sub: 'L’orgueil des Îles Célestes face au monde en feu',
      accent: '#fde047', mood: 'light', fx: 'solar', dur: '29 s',
      plans: [
        {
          img: 'img/cine/c06_1.webp', ms: 9000,
          kicker: 'Acte I · Chapitre 4 · Îles Célestes', title: 'L’AUBE',
          pan: [1.03, 1.14, 1.8, -1.8, 0, 0], sfx: 'chime',
          qui: 'Braséro', txt: '« Ils ont allumé la guerre contre la Nuit… puis fermé leurs nuages pour regarder la terre brûler de loin ! »'
        },
        {
          img: 'img/cine/c06_2.webp', ms: 8000,
          pan: [1.05, 1.19, 0, 0, 0, 0], flash: 'rgba(255,244,180,.62)', sfx: 'horn',
          qui: 'Céleste & Solarion', txt: '« Le monde d’en bas a choisi sa ruine. Nous ne descendrons pas saigner pour les fautes de Nihil ! »'
        },
        {
          img: 'img/cine/c06_3.webp', ms: 11700,
          pan: [1.16, 1.04, -1.2, 1.2, 0, 0], shake: 360, flash: 'rgba(255,255,255,.55)', sfx: 'bloom',
          qui: 'Astraé', txt: '« Brise leur orgueil, Lieur. Au fond des Ruines Nocturnes, Érèbe tient la faille seul… et il est sur le point de céder. »'
        }
      ]
    },
    {
      id: 'cine_07', num: '07', tag: 'ACTE I · CH. 5 · LA NUIT', title: 'Le Frère Sacrifié',
      sub: 'La tragédie d’Érèbe devant la faille du Donjon',
      accent: '#a855f7', mood: 'shadow', fx: 'void', dur: '32 s',
      plans: [
        {
          img: 'img/cine/c07_1.webp', ms: 12200,
          kicker: 'Acte I · Chapitre 5 · Ruines Nocturnes', title: 'ÉRÈBE',
          pan: [1.03, 1.14, -1.6, 1.6, 0, 0], sfx: 'gong',
          qui: 'Sylve', txt: '« Il n’a jamais trahi personne… Depuis le Pacte, Érèbe bloque seul la porte de son propre frère pour sauver un monde qui le hait. »'
        },
        {
          img: 'img/cine/c07_2.webp', ms: 10200,
          pan: [1.06, 1.21, 0, 0, 0, 0], shake: 420, flash: 'rgba(180,80,255,.52)', sfx: 'shatter',
          qui: 'Érèbe', txt: '« Trop tard, Lieur… Vos quatre Clans arrivent quand il ne reste plus que les cendres de mon peuple ! »'
        },
        {
          img: 'img/cine/c07_3.webp', ms: 9200,
          pan: [1.18, 1.05, 1.5, -1.5, -0.4, 0.3], shake: 480, flash: 'rgba(220,70,180,.46)', sfx: 'impact',
          qui: 'Érèbe', txt: '« Prouve-moi que votre Union tiendra là où j’ai échoué… avant que Nihil ne brise ma dernière chaîne ! »'
        }
      ]
    },
    {
      id: 'cine_08', num: '08', tag: 'ACTE II · COALITION', title: 'L’Union de Toutes les Races',
      sub: 'Quand les cinq Clans et les peuples brisés marchent ensemble',
      accent: '#f59e0b', mood: 'dawn', fx: 'ember', dur: '33 s',
      plans: [
        {
          img: 'img/cine/c08_1.webp', ms: 12000,
          kicker: 'Acte II · La Coalition des Peuples', title: 'LA COALITION',
          pan: [1.03, 1.14, -1.8, 1.5, 0, 0], sfx: 'rumble',
          qui: 'Chroniqueur', txt: 'La Côte affamée, les marais empoisonnés, le Nord gelé, les forges d’Urgak asservies : le Pacte de Nihil écrasait chaque race du monde.'
        },
        {
          img: 'img/cine/c08_2.webp', ms: 10700,
          pan: [1.05, 1.18, 1.5, -1.5, 0, 0], flash: 'rgba(255,209,102,.42)', sfx: 'horn',
          qui: 'Chroniqueur', txt: 'Pour la première fois de l’Histoire, les cinq Clans enterrèrent leur haine et tendirent la main aux marins, aux sorcières, au Nord et aux orques.'
        },
        {
          img: 'img/cine/c08_3.webp', ms: 10200,
          pan: [1.16, 1.04, -1.6, 1.6, 0.3, -0.3], shake: 460, flash: 'rgba(255,150,40,.46)', sfx: 'roar',
          qui: 'Braséro', txt: '« Ils voulaient nous diviser pour nous dévorer ! Ce soir, c’est le monde entier qui descend leur péter la gueule ! »'
        }
      ]
    },
    {
      id: 'cine_09', num: '09', tag: 'DONJON & TITANS', title: 'Abysmalis & les Seigneurs du Puits',
      sub: 'L’entité maléfique derrière le Pacte et le réveil des Titans',
      accent: '#22d3ee', mood: 'abyss', fx: 'abyss', dur: '37 s',
      plans: [
        {
          img: 'img/cine/c09_1.webp', ms: 14600,
          kicker: 'Le Donjon · Les Profondeurs', title: 'L’ABÎME',
          pan: [1.04, 1.19, -1.2, 1.2, 0, 0], shake: 480, flash: 'rgba(34,211,238,.48)', sfx: 'wave',
          qui: 'Chroniqueur', txt: 'Valkor, Thalassor, Mycora, Vulkrag, Glaciaris… Les Neuf Seigneurs du Donjon remontent des abysses pour dévorer la surface !'
        },
        {
          img: 'img/cine/c09_2.webp', ms: 10100,
          pan: [1.06, 1.22, 0, 0, -0.4, 0.4], shake: 560, flash: 'rgba(255,150,40,.55)', sfx: 'impact',
          qui: 'Chroniqueur', txt: 'Secoués par le déséquilibre élémentaire, les Cinq Titans primordiaux s’éveillent fous de douleur et fracturent les montagnes !'
        },
        {
          img: 'img/cine/c09_3.webp', ms: 12300,
          pan: [1.14, 1.03, 0, -1.5, 0, 0], shake: 500, flash: 'rgba(244,63,94,.52)', sfx: 'gong',
          qui: 'Chroniqueur', txt: 'Sous la Citadelle, Nihil scella un Pacte de Sang avec Abysmalis.'
        }
      ]
    },
    {
      id: 'cine_10', apres: 2, /* lancée toute seule (après la victoire) : commence à ce plan */ num: '10', tag: 'ACTE II · FINAL · NIHIL', title: 'Le Roi Damné & l’Aube Nouvelle',
      sub: 'Le duel tragique de Nihil et le serment de la Coalition',
      accent: '#f43f5e', mood: 'void', fx: 'void', dur: '27 s',
      plans: [
        {
          img: 'img/cine/c10_1.webp', ms: 11500,
          kicker: 'Acte II · Chapitre 10 · Le Cœur du Néant', title: 'NIHIL',
          pan: [1.03, 1.15, 0, 0, 0, 0.5], sfx: 'gong',
          qui: 'Chroniqueur', txt: 'Tandis que toutes les races tiennent la ligne dehors, tu descends seul face au trône brisé de Nihil.', suite: ['Érèbe', '« Ne le tue pas par haine… brise son pacte. »']
        },
        {
          img: 'img/cine/c10_2.webp', ms: 8000,
          pan: [1.07, 1.23, -1.2, 1.2, 0, -0.5], shake: 580, flash: 'rgba(244,63,94,.58)', sfx: 'roar',
          qui: 'Chroniqueur', txt: 'Quatre Clans encerclèrent la Nuit… Érèbe voulut capituler. Nihil refusa de s’agenouiller.'
        },
        {
          img: 'img/cine/c10_3.webp', ms: 7900,
          pan: [1.14, 1.02, 0, 0, 0, 0], flash: 'rgba(255,220,140,.58)', sfx: 'bloom',
          qui: 'Chroniqueur', txt: 'Le pacte rompu, l’aube se lève sur les cinq Clans réconciliés. À l’écart, Nihil fixe le puits.'
        }
      ]
    }
  ];

  const byCineId = id => CINES.find(c => c.id === id) || CINES[0];

  /* =================== STYLES CINÉMA 2.35:1 + GALERIE =================== */
  const CSS = `
.caaa-ov{position:fixed;inset:0;z-index:2147483400;background:#04020a;color:#fff;overflow:hidden;font-family:Inter,system-ui,sans-serif;user-select:none;-webkit-user-select:none;opacity:0;animation:caaaIn .38s ease-out forwards}
.caaa-ov.out{opacity:0!important;transition:opacity .42s ease}
.caaa-ov.net{animation:none;opacity:1}
.caaa-att{position:absolute;inset:0;display:grid;place-items:center;font-size:clamp(13px,2vw,17px);letter-spacing:.04em;color:#cfc8e6;opacity:0;animation:caaaIn .6s ease-out 1.1s forwards}
.caaa-cbtn .caaa-n{display:none}
@media(max-width:760px){.caaa-cbtn .caaa-w{display:none}.caaa-cbtn .caaa-n{display:inline}}
@keyframes caaaIn{to{opacity:1}}
.caaa-stage{position:absolute;left:0;right:0;top:clamp(30px,5.6vh,48px);bottom:clamp(30px,5.6vh,48px);overflow:hidden;background:#04020a}
.caaa-stage.shk{animation:caaaShake .42s cubic-bezier(.36,.07,.19,.97)}
@keyframes caaaShake{0%,100%{transform:translate3d(0,0,0)}15%{transform:translate3d(-9px,5px,0)}30%{transform:translate3d(8px,-6px,0)}45%{transform:translate3d(-6px,-4px,0)}60%{transform:translate3d(5px,4px,0)}75%{transform:translate3d(-3px,2px,0)}}

.caaa-shot{position:absolute;inset:0;overflow:hidden;opacity:0;transition:opacity .65s ease}
.caaa-shot.on{opacity:1}
.pacte-live .caaa-fx{opacity:.1}
.caaa-ov.pacte-live .caaa-stage,.caaa-ov.pacte-live .caaa-vig{top:0;bottom:0}
.caaa-ov.pacte-live .caaa-bar.top{background:linear-gradient(#03020bd9,transparent);border:none}
.caaa-ov.pacte-live .caaa-bar.bot{background:linear-gradient(transparent,#03020bc9);border:none}
.caaa-ov.pacte-live .caaa-subbox{background:linear-gradient(110deg,#05040abe,#10101ad9,#05040abe);border-color:#ffffff20;text-shadow:0 1px 3px #000}
@media(max-height:500px){
 .caaa-ov.pacte-live .caaa-bar.bot{display:none}
 .caaa-ov.pacte-live .caaa-subwrap{bottom:max(9px,env(safe-area-inset-bottom))}
}
.pacte-live .caaa-stage.shk{animation:none}
.pacte-live .caaa-vig{opacity:.47}
.pacte-live .caaa-shot.on .caaa-img{animation-play-state:paused}
.pacte-live .caaa-tcard{top:29%}
.pacte-live .caaa-h1{filter:drop-shadow(0 3px 6px #000) drop-shadow(0 0 15px #0009)}
.caaa-img{position:absolute;inset:-2%;width:104%;height:104%;object-fit:cover;object-position:50% 22%;will-change:transform;transform:scale(var(--s0,1.02)) translate(var(--x0,0%),var(--y0,0%)) rotate(var(--r0,0deg))}
.caaa-shot.on .caaa-img{animation:caaaPan var(--ms,5200ms) linear forwards}
@keyframes caaaPan{from{transform:scale(var(--s0,1.02)) translate(var(--x0,0%),var(--y0,0%)) rotate(var(--r0,0deg))}to{transform:scale(var(--s1,1.10)) translate(var(--x1,0%),var(--y1,0%)) rotate(var(--r1,0deg))}}

.caaa-vig{position:absolute;left:0;right:0;top:clamp(30px,5.6vh,48px);bottom:clamp(30px,5.6vh,48px);pointer-events:none;z-index:2;background:radial-gradient(ellipse 88% 78% at 50% 44%,transparent 42%,rgba(4,2,10,.52) 86%,rgba(4,2,10,.86) 100%),linear-gradient(180deg,rgba(4,2,10,.46) 0%,transparent 12%,transparent 68%,rgba(4,2,10,.88) 100%)}
.caaa-flash{position:absolute;inset:0;pointer-events:none;z-index:6;opacity:0}
.caaa-flash.go{animation:caaaFl .62s ease-out forwards}
@keyframes caaaFl{0%{opacity:.92}100%{opacity:0}}

/* Particules atmosphériques 100 % CSS GPU (0 canvas) */
.caaa-fx{position:absolute;inset:0;pointer-events:none;z-index:3;overflow:hidden}
.caaa-p{position:absolute;left:var(--lx,50%);top:var(--ly,105%);width:var(--sz,5px);height:var(--sz,5px);border-radius:50%;background:var(--pc,#ffd166);box-shadow:0 0 10px var(--pc,#ffd166);opacity:0;will-change:transform,opacity;animation:caaaDrift var(--pd,4.2s) linear var(--pdl,0s) infinite}
.caaa-fx.frost .caaa-p{top:-5%;animation-name:caaaFall}
@keyframes caaaDrift{0%{transform:translate3d(0,0,0) scale(.6);opacity:0}18%{opacity:.85}82%{opacity:.75}100%{transform:translate3d(var(--dx,30px),-115vh,0) scale(1.1);opacity:0}}
@keyframes caaaFall{0%{transform:translate3d(0,0,0) scale(.7);opacity:0}15%{opacity:.85}85%{opacity:.7}100%{transform:translate3d(var(--dx,-35px),115vh,0) scale(1);opacity:0}}

/* Barres cinéma fines (ne mangent jamais la tête des dragons en haut !) */
.caaa-bar{position:absolute;left:0;right:0;height:clamp(30px,5.6vh,48px);background:linear-gradient(180deg,#030208,#090612);z-index:5;display:flex;align-items:center;justify-content:space-between;padding:0 clamp(14px,3vw,28px)}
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
.caaa-h1{margin:-.08em 0 0;padding-top:.25em;font:400 clamp(34px,6.4vw,70px)/1 Anton,Impact,sans-serif;letter-spacing:2.5px;background:linear-gradient(180deg,#ffffff 0%,#ffefad 48%,var(--ac,#ffd166) 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 6px 22px rgba(0,0,0,.92))}

/* Sous-titres cinéma */
.caaa-subwrap{position:absolute;left:50%;bottom:calc(clamp(30px,5.6vh,48px) + 12px);transform:translateX(-50%);z-index:5;width:min(820px,92vw);pointer-events:none}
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
.caaa-seen{position:absolute;left:9px;bottom:8px;z-index:2;padding:3px 8px;border-radius:99px;background:rgba(34,197,94,.22);border:1px solid #4ade80;color:#bbf7d0;font:800 10px/1 Inter,sans-serif}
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
html.short .caaa-bar.top{height:44px}
html.short .caaa-bar.bot{height:30px}
html.short .caaa-stage,html.short .caaa-vig{top:44px;bottom:30px}
html.short .caaa-cbtn{position:relative;min-height:36px;min-width:64px;padding:0 14px}
html.short .caaa-cbtn::after{content:"";position:absolute;inset:-4px}
html.short .caaa-segs{width:min(200px,calc(var(--vw)*24))}
html.short .caaa-tcard{width:min(860px,calc(var(--vw)*90));top:33%}
html.short .caaa-h1{font-size:clamp(28px,calc(var(--vw)*5.4),56px)}
html.short .caaa-kicker{font-size:11px;margin-bottom:6px}
html.short .caaa-subwrap{width:min(820px,calc(var(--vw)*92));bottom:36px}
html.short .caaa-subbox{padding:8px 14px;border-radius:12px}
html.short .caaa-txt{font-size:13px}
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

  let _aud = null, _voix = null, _voixTm = 0;
  let _voixOn = true;
  try { if (localStorage.getItem('ad_cine_voix') === '0') _voixOn = false; } catch (e) { }

  function duckMusic(on) {
    if (!_aud || !_aud.master || !_aud.ctx) return;
    const SV = _('SV');
    if (!SV || SV.snd < 2) return;
    try {
      const t = _aud.ctx.currentTime;
      _aud.master.gain.cancelScheduledValues(t);
      _aud.master.gain.setTargetAtTime(on ? 0.11 : 0.25, t, on ? 0.075 : 0.38);
    } catch (e) { }
  }

  /* v287 : une voix coupée s'éteint en 150 ms (plus de coupure sèche) */
  function fonduVoix(a) {
    try {
      a.onended = a.onerror = null;
      const v0 = a.volume; let k = 0;
      const iv = setInterval(() => {
        k++;
        try { a.volume = Math.max(0, v0 * (1 - k / 5)); } catch (e) { }
        if (k >= 5) { clearInterval(iv); try { a.pause(); a.currentTime = 0; a.src = ''; } catch (e) { } }
      }, 30);
    } catch (e) { try { a.pause(); } catch (_) { } }
  }

  /* garde = une autre voix suit : la musique reste baissée au lieu de remonter puis redescendre à chaque plan */
  function stopVoice(garde) {
    clearTimeout(_voixTm);
    _voixTm = 0;
    if (_voix) { const a = _voix; _voix = null; fonduVoix(a); }
    if (!garde) duckMusic(false);
  }

  /* la voix suit le curseur « Bruitages et voix » : pleine à 65 % (réglage de départ, niveau d'avant les curseurs), plus basse en dessous, coupée à 0 */
  const volVoix = () => window.MixClans ? Math.min(1, MixClans.value('fx') / 65) : (_('SV') || {}).snd === 0 ? 0 : 1;

  /* Prises Paul K. c01_1 à c10_3, mesure intégrée EBU R128.
     Atténuation uniquement, cible −18,5 LUFS. Aucun traitement au décodage. */
  const niveauxPaul = [
    0.933,1,0.944,0.944,0.966,0.944,0.955,0.912,0.881,
    0.912,0.933,0.923,0.912,0.944,0.933,0.944,0.902,0.912,
    0.923,0.912,0.891,0.933,0.977,0.923,0.933,0.944,1,
    0.933,1,0.989
  ];
  function niveauPlan(src) {
    const m = /(?:^|\/)c(0[1-9]|10)_([123])\.mp3$/i.exec(src);
    return m ? niveauxPaul[(Number(m[1])-1)*3 + Number(m[2])-1] : .96;
  }

  function playVoiceFor(imgPath, partie) {
    const src = String(imgPath || '').replace('img/cine/', 'snd/cine/').replace(/\.webp$/i, '.mp3');
    const va = _voixOn && volVoix() > 0 && src.endsWith('.mp3');
    stopVoice(va);
    if (!va) return;
    _voixTm = setTimeout(() => {
      _voixTm = 0;
      try {
        const a = new Audio(src + '?v=paulk1');
        a.volume = niveauPlan(src) * volVoix();
        // Une promesse rejetée sur le plan précédent ne doit pas relever la musique du suivant.
        const fin = () => {
          if (_voix !== a) return;
          _voix = null;
          a.onended = a.onerror = null;
          duckMusic(false);
        };
        a.onended = a.onerror = fin;
        _voix = a;
        if (partie) a.addEventListener('playing', () => { if (_voix === a) partie(); }, { once: true });
        duckMusic(true);
        const pr = a.play();
        if (pr && pr.catch) pr.catch(fin);
      } catch (e) { duckMusic(false); }
    }, 380);
  }

  function stopAudio(gardeVoix) {
    if (!gardeVoix) stopVoice();
    if (!_aud) return;
    clearInterval(_aud.iv);
    try {
      const t = _aud.ctx.currentTime;
      _aud.master.gain.cancelScheduledValues(t);
      _aud.master.gain.setTargetAtTime(0.0001, t, 0.2);   /* v287 : s'éteint en une seconde, débranchée seulement une fois inaudible */
      const m = _aud.master;
      setTimeout(() => { try { m.disconnect(); } catch (e) { } }, 1400);
    } catch (e) { }
    _aud = null;
  }

  /* la musique du jeu (accueil, carte) se tait pendant une cinématique et revient en douceur après */
  function musJeu(bas) { try { const f = _('musBaisse'); if (f) f(bas); } catch (e) { } }

  function startAudio(mood, gardeVoix) {
    if (window.VieSon && VieSon.cine) VieSon.cine(mood);   /* vie : le lieu entendu, très bas, sous la cinématique */
    stopAudio(gardeVoix);
    const SV = _('SV'), AU = _('AU');
    if (!SV || !SV.snd || !AU || !AU.ctx || AU.ctx.state !== 'running') return;
    const ctx = AU.ctx;
    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(window.VieSon ? VieSon.sortie(ctx,1) : ctx.destination);
    master.gain.setTargetAtTime(SV.snd >= 2 ? (gardeVoix && _voix && !_voix.ended ? 0.11 : 0.25) : 0.0001, ctx.currentTime, 0.35);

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
      o.connect(g); g.connect(window.VieSon ? VieSon.sortie(ctx) : ctx.destination);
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
  let apresDuel = false;   /* la fin de la cinématique 10 vient de passer : l'épilogue ne redit pas la même phrase de Nihil */
  const musOn = () => { const SV = _('SV'); return !!SV && SV.snd >= 2; };
  /* v295 : mêmes dessins que les boutons Son et Musique de l'accueil */
  const DESSIN = {
    son: '<svg viewBox="0 0 24 24" width="15" height="15" style="vertical-align:-3px" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    muet: '<svg viewBox="0 0 24 24" width="15" height="15" style="vertical-align:-3px" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
    mus: '<svg viewBox="0 0 24 24" width="15" height="15" style="vertical-align:-3px" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg>',
    musNon: '<svg viewBox="0 0 24 24" width="15" height="15" style="vertical-align:-3px" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity=".55"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/><path d="M3 3l18 18"/></svg>'
  };
  const voixLbl = () => (_voixOn && volVoix() > 0 ? DESSIN.son : DESSIN.muet) + ' Narrateur';
  const musLbl = () => (musOn() ? DESSIN.mus : DESSIN.musNon) + '<span class="caaa-w"> Musique</span>';

  function markSeen(id) {
    const SV = _('SV');
    if (!SV) return;
    SV.cineAAA = SV.cineAAA || {};
    if (!SV.cineAAA[id]) {
      SV.cineAAA[id] = 1;
      try { _('save')(); } catch (e) { }
    }
  }

  /* v331 : le vrai film arrive : écran noir (6 s au plus), puis la cinématique ; sans film au bout de ce temps, la scène de secours */
  function attend(id, c0, opts) {
    return new Promise(resolve => {
      const ov = document.createElement('div'); let fini = false, att = 0, der = Date.now();
      ov.className = 'caaa-ov' + (opts.net ? ' net' : '');
      ov.innerHTML = '<div class="caaa-att">La cinématique arrive…</div><div class="caaa-bar top" style="background:none;border:none"><div class="caaa-head"></div><div class="caaa-ctrls"><button type="button" class="caaa-cbtn">Passer ✕</button></div></div>';
      document.body.appendChild(ov);
      let nee = 0;   /* compté à partir de la première image, comme dans play() : un double-clic ne passe pas aussi celle-ci */
      requestAnimationFrame(() => requestAnimationFrame(() => { nee = Date.now(); }));
      const fin = joue => {
        if (fini) return; fini = true; clearInterval(iv);
        window.removeEventListener('keydown', touche, true);
        if (activeClose === ferme) activeClose = null;
        play(id, Object.assign({}, opts, { net: 1, pret: 1 })).then(resolve, resolve);
        if (!joue && activeClose) activeClose(false);   /* « Passer » : la même sortie que pendant la cinématique */
        requestAnimationFrame(() => requestAnimationFrame(() => ov.remove()));
      };
      const ferme = () => { if (fini) return; fini = true; clearInterval(iv); window.removeEventListener('keydown', touche, true); musJeu(false); ov.remove(); resolve(); };
      const passe = () => { if (opts.suite && (!nee || Date.now() - nee < 650)) return; fin(false); };
      const touche = e => { e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); passe(); } };
      window.addEventListener('keydown', touche, true);
      ov.querySelector('button').onclick = e => { e.stopPropagation(); passe(); };
      activeClose = ferme;
      const iv = setInterval(() => {   /* page figée ou cachée : ce temps-là ne compte pas */
        const n = Date.now(); if (!document.hidden) att += Math.min(150, n - der); der = n;
        if (document.hidden) return;
        if (att >= 6000 || !window.FilmsPacte?.arrive?.(+c0.num)) fin(true);
      }, 80);
    });
  }

  function play(id, opts) {
    opts = opts || {};
    if(document.getElementById('abyss-opening'))return Promise.resolve();
    ensureCss();
    if (activeClose) { try { activeClose(true); } catch (e) { } activeClose = null; }

    const c0 = byCineId(id);
    if (!c0) return Promise.resolve();
    if (!opts.pret && window.FilmsPacte?.arrive?.(+c0.num)) return attend(id, c0, opts);
    const c = opts.auto && c0.apres ? Object.assign({}, c0, { plans: c0.plans.slice(c0.apres) }) : c0;
    if (c !== c0) apresDuel = true;
    const idxAll = CINES.findIndex(x => x.id === c.id);
    const nextCine = opts.chain && idxAll >= 0 && idxAll + 1 < CINES.length ? CINES[idxAll + 1] : null;

    // Précharge les 3 plans immédiatement pour des transitions fluides
    c.plans.forEach(p => { const im = new Image(); im.src = p.img; });

    try { if (document.activeElement) document.activeElement.blur(); } catch (e) { }

    return new Promise(resolve => {
      const ov = document.createElement('div');
      ov.className = 'caaa-ov' + (opts.net ? ' net' : '');
      ov.style.setProperty('--ac', c.accent);
      ov.innerHTML = `
        <div class="caaa-stage" id="caaa-st">
          ${c.plans.map((p, i) => {
            const [s0r, s1r, x0r, x1r, r0, r1] = p.pan || [1.03, 1.12, 0, 0, 0, 0];
            // Zoom Ken Burns maîtrisé (max ~1.10) pour ne jamais rogner les têtes/cornes en haut de l'image
            const s0 = (1 + (s0r - 1) * 0.5).toFixed(3);
            const s1 = (1 + (s1r - 1) * 0.5).toFixed(3);
            const x0 = ((x0r || 0) * 0.6).toFixed(2);
            const x1 = ((x1r || 0) * 0.6).toFixed(2);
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
            <button type="button" class="caaa-cbtn" id="caaa-voix">${voixLbl()}</button>
            <button type="button" class="caaa-cbtn" id="caaa-mus" aria-label="Musique" title="Couper ou remettre la musique">${musLbl()}</button>
            <button type="button" class="caaa-cbtn" id="caaa-pause">Pause</button>
            <button type="button" class="caaa-cbtn" id="caaa-skip">Passer ✕</button>
          </div>
        </div>
        <div class="caaa-bar bot"><span class="caaa-hint">${c.title} · Touche l’écran pour avancer</span></div>
      `;
      document.body.appendChild(ov);

      const stage = ov.querySelector('#caaa-st');
      let depth;
      /* film déjà prêt et qui couvre tous les plans : la scène 3D cachée derrière lui n'est pas fabriquée */
      try{if(!window.FilmsPacte?.entier?.(+c.num,c0.plans.length))depth=window.Chroniques3D?.mount(stage,_,+c.num)}catch(err){console.warn('Chroniques',err)}
      const film = window.FilmsPacte?.(stage,+c.num,depth,()=>{
        if(!_('SV')?.snd)return 0;
        return (window.MixClans ? MixClans.value('fx')/100 : .65)*(_voixOn&&_voix&&!_voix.paused&&!_voix.ended ? .31 : .59);
      });
      const fl = ov.querySelector('#caaa-fl');
      const tc = ov.querySelector('#caaa-tc');
      const sw = ov.querySelector('#caaa-sw');
      const btnVoix = ov.querySelector('#caaa-voix');
      const btnMus = ov.querySelector('#caaa-mus');
      let nee = 0;              /* une cinématique qui en suit une autre n'écoute pas le 2e clic d'un double-clic sur « Passer » : 650 ms à partir de sa première image */
      requestAnimationFrame(() => requestAnimationFrame(() => { nee = Date.now(); }));
      const tropTot = () => !!opts.suite && (!nee || Date.now() - nee < 650);
      const btnPause = ov.querySelector('#caaa-pause');
      const btnSkip = ov.querySelector('#caaa-skip');

      let cur = -1, tm = 0, paused = false, rem = 0, shotAt = 0, closed = false, voixDue = false;

      musJeu(true);
      startAudio(c.mood);

      const finish = (immediate, skipCallback) => {
        if (closed) return;
        closed = true;film?.quitte(immediate ? 0 : 1000);depth?.quitte(immediate ? 0 : 1000);
        clearTimeout(tm);
        stopAudio();
        window.removeEventListener('keydown', onKey, true);
        try { document.removeEventListener('visibilitychange', onVis); } catch (e) { }
        if (activeClose === finish) activeClose = null;
        if (immediate) {
          musJeu(false);
          ov.remove();
          resolve();
          return;
        }
        markSeen(c.id);
        /* v287 : une autre cinématique attend sur cet écran (la 2 après la 1) : elle prend le relais par-dessus celle-ci,
           l'accueil ne se voit plus entre les deux */
        let nx = null;
        if (opts.auto && !opts.seule) { try { nx = pickAuto(true); } catch (e) { nx = null; } if (nx === c.id) nx = null; }
        if (nx) {
          if (!skipCallback && opts.onDone) { try { opts.onDone(); } catch (e) { } }
          resolve();
          play(nx, { auto: true, suite: 1 });
          { const nv = [...document.querySelectorAll('.caaa-ov')].pop(), g = () => { if (nv === ov || !nv.isConnected || +getComputedStyle(nv).opacity > .98) ov.remove(); else requestAnimationFrame(g); }; g(); }
          return;
        }
        musJeu(false);
        /* une scène d'Histoire attend sur cet écran : elle s'ouvre (sur du noir) derrière l'image avant que celle-ci ne s'efface */
        let sc = false;
        if (opts.auto && !opts.seule && !opts.couvre) { try { sc = !!(window.Histoire && Histoire.suit && Histoire.suit()); } catch (e) { sc = false; } }
        const sortie = () => {
          ov.classList.add('out');
          setTimeout(() => {
            ov.remove();
            if (opts.couvre) return;
            try { const S = _('S'); if (!sc && S && (S.screen === 'home' || S.screen === 'camp')) _('render')(); } catch (e) { }
            if (!skipCallback && opts.onDone) { try { opts.onDone(); } catch (e) { } }
            resolve();
          }, 420);
        };
        /* couvre = ce qui suit (un combat) se met en place derrière l'image avant qu'elle ne s'efface */
        if (opts.couvre) {
          if (!skipCallback && opts.onDone) { try { opts.onDone(); } catch (e) { } }
          resolve();
          setTimeout(sortie, 480);
        } else sortie();
      };
      activeClose = finish;

      function showEndCard() {
        clearTimeout(tm);
        stopVoice();
        markSeen(c.id);
        if (opts.chain && nextCine) {
          finish(true, true);
          play(nextCine.id, Object.assign({}, opts, { net: 1 }));
          return;
        }
        if (opts.auto) { finish(false); return; }
        const nxt = idxAll >= 0 && idxAll + 1 < CINES.length ? CINES[idxAll + 1] : null;
        film?.fige();depth?.quitte(400);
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

      /* la voix n'a pas fini sa phrase (appareil chargé) : le plan l'attend, 2 s au plus */
      function suivant(i) {
        const a = _voix, r = a && !a.paused && !a.ended && a.duration > 0 ? a.duration - a.currentTime : 0;
        if (r > .04 && r < 2 && Date.now() - shotAt < rem + 2000) tm = setTimeout(() => suivant(i), r * 1000 + 40);
        else showShot(i);
      }

      function showShot(i) {
        if (closed) return;
        if (i >= c.plans.length) return showEndCard();
        cur = i;
        const p = c.plans[i];
        shotAt = Date.now();
        rem = p.ms;
        if(depth)try{
          depth.set(c0.plans.indexOf(p),p.ms);
        }catch(err){depth.dispose();depth=null;console.warn('Plan 3D',err)}

        film?.set(c0.plans.indexOf(p),p.ms);
        if (i === c.plans.length - 1) {
          if (nextCine) window.FilmsPacte?.prepare?.(+nextCine.num);
          else if (opts.auto && !opts.seule && c.id === 'cine_01' && !_('SV')?.cineAAA?.cine_02) window.FilmsPacte?.prepare?.(2);
        }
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

        // Le grand titre s'efface pour laisser voir le personnage
        if ((depth || film) && p.title) setTimeout(() => { if (cur === i) tc.classList.remove('on'); }, 4600);

        // Sous-titres cinéma
        const citation = p.qui && p.qui !== 'Chroniqueur' ? ' · Paroles de ' + p.qui : '';
        sw.innerHTML = `<div class="caaa-subbox"><span class="caaa-qui">Narrateur${citation}</span><p class="caaa-txt">${p.txt}</p>${p.suite ? `<p class="caaa-txt">${p.suite[1]}</p>` : ''}</div>`;

        // Secousse & flash d'impact
        if (p.shake) {
          stage.classList.remove('shk'); void stage.offsetWidth; stage.classList.add('shk');
        }
        if (p.flash) {
          fl.style.background = `radial-gradient(circle at 50% 45%,#fff 0%,${p.flash} 42%,transparent 78%)`;
          fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
        }
        if (p.sfx) cineSfx(p.sfx);
        if (!_aud && musOn()) startAudio(c.mood, true);
        playVoiceFor(p.img, () => {
          if (!depth && !film || closed || paused || cur !== i || Date.now() - shotAt < 630) return;
          shotAt = Date.now() - 380; clearTimeout(tm); tm = setTimeout(() => suivant(i + 1), p.ms - 380);film?.etire(p.ms - 380);
          const sg = ov.querySelector('.caaa-seg.cur'); if (sg) { sg.classList.remove('cur'); void sg.offsetWidth; sg.classList.add('cur'); }
        });

        clearTimeout(tm);
        tm = setTimeout(() => suivant(i + 1), p.ms);
      }

      if (btnVoix) btnVoix.onclick = e => {
        e.stopPropagation();
        const muet = !volVoix();                 /* bruitages et voix coupés dans les réglages : ce bouton les remet */
        if (muet && window.MixClans) { MixClans.toggle('fx'); try { _('save')(); } catch (_) { } }
        _voixOn = muet || !_voixOn;
        try { localStorage.setItem('ad_cine_voix', _voixOn ? '1' : '0'); } catch (_) { }
        btnVoix.innerHTML = voixLbl();
        if (!_voixOn) stopVoice();
        else if (cur >= 0 && c.plans[cur] && !paused) playVoiceFor(c.plans[cur].img);
      };

      if (btnMus) btnMus.onclick = e => {
        e.stopPropagation();
        const f = _('musSet'); if (!f) return;
        try { f(); } catch (_) { }
        btnMus.innerHTML = musLbl();
        if (closed) return;
        if (musOn()) startAudio(c.mood, true); else stopAudio(true);
        if (musOn() && !_aud) setTimeout(() => { if (!closed && musOn() && !_aud) startAudio(c.mood, true); }, 180);
      };

      btnSkip.onclick = e => { e.stopPropagation(); if (tropTot()) return; finish(false); };
      btnPause.onclick = e => {
        e.stopPropagation();
        if (closed) return;
        paused = !paused;depth?.pause(paused);film?.pause(paused);
        ov.classList.toggle('paused', paused);
        btnPause.textContent = paused ? 'Reprendre' : 'Pause';
        if (paused) {
          clearTimeout(tm);
          rem = Math.max(400, rem - (Date.now() - shotAt));
          voixDue = !!_voixTm; clearTimeout(_voixTm); _voixTm = 0;
          if (_voix) { try { _voix.pause(); } catch (_) { } }
        } else {
          shotAt = Date.now();
          tm = setTimeout(() => suivant(cur + 1), rem);
          if (voixDue) playVoiceFor(c.plans[cur].img);
          else if (_voix && _voixOn && !_voix.ended) {
            const a = _voix;
            try { a.play()?.catch(() => { if (_voix === a) stopVoice(); }); }
            catch (_) { if (_voix === a) stopVoice(); }
          }
          voixDue = false;
        }
      };
      const onVis = () => { if (closed) { document.removeEventListener('visibilitychange', onVis); return; } if (document.hidden && !paused) btnPause.click(); };
      document.addEventListener('visibilitychange', onVis);

      ov.addEventListener('click', e => {
        if (e.target.closest('.caaa-bar,.caaa-end')) return;
        if (tropTot()) return;
        if (paused) { btnPause.click(); return; }
        clearTimeout(tm);
        showShot(cur + 1);
      });

      const onKey = e => {
        e.stopImmediatePropagation();
        if (e.key === 'Escape') { e.preventDefault(); if (!tropTot()) finish(false); }
        else if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'Enter') {
          if (ov.querySelector('.caaa-end')) { if (!ov.contains(document.activeElement)) e.preventDefault(); return; }
          e.preventDefault();
          if (tropTot()) return;
          if (paused) { btnPause.click(); return; }
          clearTimeout(tm); showShot(cur + 1);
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
        <h3>Cinémathèque · 10 cinématiques</h3>
        <p>Découvre l’histoire complète d’Arène des Dragons en 10 cinématiques illustrées et sonorisées (${nSeen}/10 vues).</p>
      </div>
      <button type="button" class="btn" data-x="caaa:abyss">▶ Prologue · Abysmalis</button>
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
  function pickAuto(suite) {   /* suite = on sort d'une cinématique ou d'une scène : elle-même ne compte pas comme « écran occupé » */
    const SV = _('SV'), S = _('S');
    if (!SV || !S) return null;
    if (SV.hist && SV.hist.off) return null;
    if (S.pvp || document.hidden || document.getElementById('abyss-opening')) return null;
    /* nouvelle histoire : les cinématiques ont gardé leurs numéros ; on oublie une fois celles « déjà vues » de l'ancienne série */
    if (!SV.cinePacte) { SV.cinePacte = 1; if (SV.cineAAA && Object.keys(SV.cineAAA).length) SV.cineAAA = {}; }
    if (document.querySelector('.niv-ov,.dbov,.cpov,.hs:not(.sort),#onb-timecard,#mix-clans')) return null;
    if (!suite && (activeClose || document.querySelector('.caaa-ov'))) return null;
    const seen = SV.cineAAA || {}, hv = (SV.hist && SV.hist.v) || {};
    if ((S.screen === 'home') && (SV.histStage | 0) >= 60 && !seen.cine_10 && hv['fin-9'] && !hv.epilogue) return 'cine_10';
    if (S.screen === 'home' && (SV.prologueDone || SV.tutDone || (SV.histStage | 0) > 0) && !seen.cine_01) return 'cine_01';   /* joueur d'avant le Prologue : le Siège de la Nuit, une fois */
    if (S.screen === 'home' && (SV.prologueDone || SV.tutDone || (SV.histStage | 0) > 0) && !seen.cine_02) return 'cine_02';

    if ((S.screen === 'dj' || S.screen === 'tit') && !seen.cine_09) return 'cine_09';
    return null;
  }

  function apres() {
    clearTimeout(autoTimer);
    const id = pickAuto();
    if (!id) { if (!activeClose && document.querySelector('.niv-ov,.dbov,.cpov,.hs,#onb-timecard,#mix-clans')) autoTimer = setTimeout(apres, 900); return; }
    window.FilmsPacte?.prepare?.(+id.slice(5));
    autoTimer = setTimeout(() => {
      if (pickAuto() === id) play(id, { auto: true });
    }, 650);
  }

  /* v287 : appelé par histoire.js quand une scène vient de finir. Si une cinématique attend sur cet écran, elle part tout de
     suite, sur fond noir, par-dessus la scène qui s'efface : l'accueil ne se voit pas entre les deux. */
  function suit() {
    let id = null;
    try { if (!activeClose && !document.querySelector('.caaa-ov')) id = pickAuto(true); } catch (e) { id = null; }
    if (!id) return false;
    clearTimeout(autoTimer);
    play(id, { auto: true, net: 1, suite: 1 });
    return true;
  }

  function x(a) {
    if (a === 'abyss') return window.Chroniques3D?.open(_,()=>{});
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
    suit,
    x,
    list: CINES,
    isActive: () => !!activeClose,
    coupe: () => { if (activeClose) { const f = activeClose; activeClose = null; clearTimeout(autoTimer); f(true); } },
    apresDuel: () => { const a = apresDuel; apresDuel = false; return a; }
  };
})();
