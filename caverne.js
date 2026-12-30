/* Arène des Dragons — Aventure, chapitre 1 : « La Caverne des gobelins » (fichier à part, branché par essais/patch_caverne.py).
   - un lieu sur l'accueil (la gueule de la grotte), ouvert quand l'étape 3 de la campagne est finie ;
   - l'écran de l'aventure : un tunnel en 3D par étage, dix rencontres par étage, la sortie vers la Côte au bout de l'étage 1 ;
   - 30 combats en 3 étages (v103) : 1) les Galeries hautes (meute, archers à couvert, brute à bouclier, tambour, embuscade ;
     boss : le contremaître et ses éboulements), 2) les Puits noyés (chaman qui relève, voleurs, sapeurs et leurs barils ;
     boss : Ossegrise et son lien des âmes), 3) la Cité de fonte (souffleurs de forge, garde royale qui se venge ;
     boss : le roi Mâchefer avec ses phases) ; la salle de combat de la grotte (décor 'caverne').
   Pont vers le jeu : Caverne.init(c=>eval(c)) — une seule fonction qui lit n'importe quel nom du jeu au moment voulu.
   Sauvegarde : une seule clé, SV.cav = {n: rencontres gagnées dans l'ordre (0 à 30), v: victoires, d: défaites, fin: 1 quand la sortie
   vers la Côte est vue, e: 2 (format à 30 rencontres), anc: ancien n (sauvegarde convertie)}. Ancien format (9 rencontres, sans e) :
   converti à chaque lecture par migre() — n de 0 à 7 garde sa valeur (les 5 premières salles sont les mêmes), n = 8 (contremaître
   battu) ou 9 (roi battu) → 10 (étage 1 fini, la Côte s'ouvre ; le roi est maintenant le boss de l'étage 3). cote.js lit SV.cav
   directement (e===2 ? n>=10 : n>=8).
   Sans ce fichier, le jeu marche exactement comme avant (toutes les accroches sont gardées par window.Caverne). */
(()=>{
'use strict';
/* ====================== RÉGLAGES (tout ce qui se règle est ici ; chiffres à valider par le propriétaire) ====================== */
const REG={
 ouvre:3,                         // (sans window.Debloc seulement) étape de campagne à finir pour entrer ; sinon niveau de compte 10 (index.html, DEBLOC)
 /* niveau FIXE des gobelins, rencontre par rencontre (comme le Volcan) : il ne suit plus tes dragons */
 niv:[27,28,28,29,30,31,32,33,34,36,   46,47,48,49,50,51,52,54,55,58,   72,73,74,75,76,78,79,81,83,86],
 pv:3.4,atq:2.5,                 // multiplicateurs communs à tous les gobelins (PV, attaque)
 /* par étage : PV, attaque, et VIT / DÉF ajoutées comme un équipement (tes dragons équipés en ont autant) */
 etage:[{pv:1.0,atq:1.0,g:{spd:4,def:6}},{pv:2.33,atq:2.33,g:{spd:30,def:40}},{pv:3.03,atq:3.03,g:{spd:55,def:75}}],
 dur:{0:1.55,1:1.01,2:1.07,3:1.44,4:0.82,5:0.62,6:0.93,7:0.8,8:0.94,9:0.79,10:1.09,11:1.11,12:1.7,13:1.08,14:0.68,15:1.16,16:1.31,17:0.78,18:0.79,19:0.67,20:0.92,21:1.72,22:0.88,23:1.14,24:0.66,25:0.86,26:1.0,27:0.8,28:0.96,29:0.97},   // en plus, rencontre par rencontre (rang 0 à 29) : PV et attaque, réglé par simulation (essais/caverne30/regle_auto.py)
 hx:{cv_soufflet:2.4,chauvesouris:.4,cv_archer:.5},ax:{},                   // multiplicateurs par sorte de gobelin (ex. hx:{cv_soufflet:1.2})
 sapeur:{meche:3,boum:.22},       // sapeur : son baril explose à son 3e tour (22 % des PV max à tes dragons, moitié avec DÉF+) ; abattu avant = baril désamorcé
 garde:{rage:.2,max:3,jauge:25},  // garde royal : chaque gobelin qui tombe lui donne +20 % d'attaque (3 fois au plus) et +25 % de jauge
 contreP2:.5,                     // contremaître : sous 50 % de ses PV, il siffle ses mineurs (renforts, une fois)
 osse:{eh:3,part:.2,brise:.2,change:4,tient:.5,relien:2,relien2:1,p2:.5,releve:2,rage:16,rageDeg:.12,rageAjout:.06},  // Ossegrise (voir la règle du boss plus bas)
 couvert:.3,                      // part des dégâts que prend un archer à couvert (0,4 = −60 %)
 battements:3,frenesie:1.4,       // tambour : battements avant la frénésie, bonus d'attaque des petits
 fuite:4,voleurOr:[60,12],        // salle au trésor : tours avant la fuite ; or par voleur abattu (1re victoire, rejouer)
 soufRegen:.18,soufTours:8,       // souffleur de forge : soins à chacun de ses tours (part de ses PV max), de moins en moins : plus rien à partir de son 9e tour (la forge refroidit ; évite les combats sans fin)
 relevePV:.6,                     // chaman : PV d'un gobelin relevé
 bouclierAllies:.12,              // brute : protection donnée aux alliés quand elle lève son bouclier
 contre:{eh:3,cycle:3,chute:.3,chuteGob:.1},   // contremaître : PV de boss, tous les 3 tours il annonce, chute = part des PV max
 boss:{eh:3.5,ehNiv:0,axNiv:0,armure:.25,renvoi:1,rupture:.2,charge:2,tour1:2,cycle:4,coupTous:3.4,coupProv:2.6,p2:.6,p3:.3,fureur:1.3,
  sonne:2,renfortTous:2,renfortMax:4,rage:7,rageDeg:.15,rageAjout:.08},
 /* récompenses : 1re victoire / rejouer (L = niveau des gobelins) — même ordre que la campagne (stageDef → first / again).
    Repères : Côte max(600, 120+55L) or et 15-28 gemmes par rencontre ; Volcan ~4 100-4 850 or et 20-28 gemmes ; boss 260+90L or. */
 rec:(i,L,first)=>{const e=ET(i),b=!!RENC[i].boss,k=i%10;
  if(first)return{gold:b?300+80*L:Math.max(300,60+40*L),gems:b?[15,22,30][e]:[3,4,5][e],
   chest:b?['or','legende','magique'][e]:[k%3===2?'argent':'bois',k%3===2?'or':'argent','or'][e],steel:4+Math.floor(L/3)+(b?10+10*e:0),tier:Math.min(3,e+1+(b?1:0))};
  return{gold:Math.min([140,220,320][e],Math.round((24+12*L)*(b?1.6:1))),gems:0,chest:null,steel:2+Math.floor(L/5),tier:Math.min(3,Math.floor(L/22))}},
 prime:[{gold:500,gems:5},{gold:1000,gems:8},{gold:1500,gems:12}]   // prime d'étage : en plus, à la 1re victoire sur le boss de l'étage
};
const NR=30,NE=10,ET=i=>Math.max(0,Math.min(2,Math.floor(i/NE))),LO=i=>i-ET(i)*NE,PA=()=>Math.round((1-REG.boss.armure)*100);
const ETAGES=[
 {nom:'Les Galeries hautes',court:'Galeries',conseil:'25 à 35',intro:'Les galeries où la meute monte la garde : des rires aigus, des archers sur les corniches, et un contremaître qui tire de la roche le fer noir des chaînes à dragons.',
  neuf:'Meute, archers à couvert, brute à bouclier, tambour, embuscade',fog:'#08070c',lum:'#8ad8ff',cri:['#7ae0ff','#c890ff','#a0ff9a']},
 {nom:'Les Puits noyés',court:'Puits',conseil:'45 à 60',plus:'3★, équipement rang 3, maîtrise 3 et modules violets +3',intro:'Plus bas, des puits noyés de fumée verte. Les chamans y relèvent les morts, les sapeurs y posent leurs barils, et Ossegrise y garde les âmes.',
  neuf:'Chaman qui relève, voleurs, sapeurs et barils de poudre',fog:'#050b0a',lum:'#7affc8',cri:['#7affc8','#a0ff9a','#c8ff7a']},
 {nom:'La Cité de fonte',court:'Cité',conseil:'75 à 90',intro:'Au cœur de la montagne, la cité de Mâchefer : des forges qui ronflent, une garde royale qui ne recule jamais, du fer noir battu en chaînes à dragons, et le trône de ferraille.',
  neuf:'Souffleurs de forge, garde royale qui se venge',fog:'#120806',lum:'#ffb070',cri:['#ffb070','#ff7a2a','#ffd166']}];
let B=null;const C={};const J=n=>B(n),F=n=>C[n]||(C[n]=B(n));
/* ====================== LES GOBELINS ====================== */
const hit=(u,t,m)=>F('hit')(u,t,m),addEff=(t,k,n)=>F('addEff')(t,k,n),pop=(u,s,c)=>F('pop')(u,s,c),log=h=>F('log')(h),Nn=u=>F('N')(u),
 has=(u,k)=>u.eff.some(e=>e.k===k),foes=u=>F('foes')(u),allies=u=>F('allies')(u),tmv=(u,x,q)=>F('tm')(u,x,q),dmg=(t,d,c,s)=>F('dmg')(t,d,c,s),
 heal=(t,p)=>F('heal')(t,p),shield=(t,p)=>F('shield')(t,p),rnd=()=>J('RND')();
const vivant=id=>{const G=J('G');return G&&G.units.some(x=>x.team===1&&!x.dead&&x.tpl.id===id)};
const nbVivants=ids=>{const G=J('G');return G?G.units.filter(x=>x.team===1&&!x.dead&&ids.includes(x.tpl.id)).length:0};
const couvert=()=>{const G=J('G');return!!(G&&G.kind==='cav'&&G.units.some(x=>x.team===1&&!x.dead&&(x.tpl.id==='cv_gobelot'||x.tpl.id==='cv_brute')))};
const armure=()=>{const G=J('G');return!!(G&&G.cav&&G.cav.armure)};
const sansMarque=(u,ks)=>{u.eff=u.eff.filter(e=>!ks.includes(e.k))};
const EAR={cvEar:1};
const TPL=[
 {id:'cv_gobelot',name:'Gobelin de meute',role:'Petit teigneux',el:'feu',rar:'C',cls:'Assassin',hp:620,atk:96,def:16,spd:140,
  look:Object.assign({k:'human',hat:'band',wp:'sword',skin:'#86b03c',c:'#5a4428',c2:'#3a2a18',c3:'#b8402a',eye:'#ffe14d',size:.64,thick:.8},EAR),
  basic:{n:'Coup de surin',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['claw',{c:['#ffffff']}]},
  special:{n:'Ruée',cd:3,t:'enemy',d:'130% de dégâts, −20% de jauge de tour.',f:(u,t)=>{if(hit(u,t,1.3).ok)tmv(t,-20)},a:['charge',{c:['#ffd08a']}]},
  ult:{n:'Curée',t:'enemy',d:'250% de dégâts sur une cible.',f:(u,t)=>hit(u,t,2.5),a:['meteor',{c:['#ff7a2a','#ffd08a']}]},
  passive:{n:'Meute',d:'Quand un gobelin de meute frappe, un autre petit gobelin frappe aussi. Fragile et très rapide.'}},
 {id:'cv_archer',name:'Archer gobelin',role:'Tireur du surplomb',el:'ombre',rar:'R',cls:'Assassin',hp:760,atk:116,def:20,spd:110,
  look:Object.assign({k:'human',hat:'hood',skin:'#7aa03a',c:'#3a3a2a',c2:'#2a2a1e',c3:'#a8d84a',eye:'#ffe14d',size:.98,thick:.9,cvArc:1},EAR),
  basic:{n:'Flèche',t:'enemy',d:'100% de dégâts. Vise ton dragon le plus fragile.',f:(u,t)=>hit(u,t,1),a:['proj',{c:['#c8b48a','#ffffff'],arc:.25}]},
  special:{n:'Flèche marquante',cd:3,t:'enemy',d:'120% de dégâts et MARQUE la cible : DÉF− (2 tours).',f:(u,t)=>{if(hit(u,t,1.2).ok){addEff(t,'defDown',2);pop(t,'MARQUÉ','debuff')}},a:['proj',{c:['#ff5a3a','#ffd08a'],arc:.2}]},
  ult:{n:'Volée de flèches',t:'enemy',d:'110% de dégâts à tous.',f:(u,t)=>foes(u).forEach(x=>hit(u,x,1.1)),a:['storm',{c:['#c8b48a','#7a5a3a']}]},
  passive:{n:'À couvert',get d(){return`Tant qu’un petit gobelin ou une brute est debout, l’archer est à couvert : −${100-Math.round(REG.couvert*100)} % de dégâts reçus.`}}},
 {id:'cv_brute',name:'Brute à bouclier',role:'Mur vivant',el:'nature',rar:'R',cls:'Rempart',hp:1500,atk:98,def:48,spd:76,
  look:Object.assign({k:'human',hat:'helm',wp:'sword',shield:1,skin:'#6f9a34',c:'#6a5a44',c2:'#3a2e20',c3:'#9a8a6a',eye:'#ffcf5a',size:1.16,thick:1.7},EAR),
  basic:{n:'Coup de bouclier',t:'enemy',d:'100% de dégâts, puis baisse son bouclier : DÉF− jusqu’à son prochain tour.',f:(u,t)=>{hit(u,t,1);baisse(u)},a:['charge',{c:['#d9cdb8']}]},
  special:{n:'Bouclier levé',cd:2,t:'self',d:'PROVOC et DÉF+ jusqu’à son prochain tour, et une protection de 8% à ses alliés.',f:u=>leve(u),a:['aura',{c:['#d9cdb8','#8a7a5a']}]},
  ult:{n:'Charge du mur',t:'enemy',d:'100% de dégâts à tous, puis baisse son bouclier.',f:u=>{foes(u).forEach(x=>hit(u,x,1));baisse(u)},a:['quake',{c:['#d9cdb8','#8a7a5a']}]},
  passive:{n:'Bouclier levé, bouclier baissé',d:'Un tour sur deux, elle lève son bouclier (PROVOC, DÉF+) ; le tour suivant, elle frappe et se découvre (DÉF−).'}},
 {id:'cv_tambour',name:'Tambour de guerre',role:'Bat la charge',el:'feu',rar:'R',cls:'Meneur',hp:720,atk:74,def:22,spd:118,
  look:Object.assign({k:'human',hat:'band',skin:'#86a83a',c:'#7a2a1a',c2:'#3a2210',c3:'#e0b050',eye:'#ffe14d',size:.82,thick:1.15,cvDrum:1},EAR),
  basic:{n:'Baguette',t:'enemy',d:'90% de dégâts.',f:(u,t)=>hit(u,t,.9),a:['claw',{c:['#ffffff']}]},
  special:{n:'Battement',cd:1,t:'allAllies',d:'Les petits gobelins : +25% de jauge et ATQ+. Au 3e battement : FRÉNÉSIE (+30% d’attaque).',f:u=>battement(u),a:['aura',{c:['#ff7a2a','#ffd166']}]},
  ult:{n:'Roulement de guerre',t:'allAllies',d:'ATQ+ (2 tours) et +20% de jauge à tous les alliés.',f:u=>allies(u).forEach(x=>{addEff(x,'offUp',2);if(x!==u)tmv(x,20,true)}),a:['bless',{c:['#ff7a2a','#ffd166']}]},
  passive:{n:'Rythme de guerre',d:'À chaque tour il bat le tambour : les petits accélèrent. Au 3e battement ils entrent en frénésie.'}},
 {id:'cv_chaman',name:'Chaman des os',role:'Relève les morts',el:'ombre',rar:'E',cls:'Soutien',hp:780,atk:86,def:24,spd:104,
  look:Object.assign({k:'human',hat:'hood',wp:'staff',skin:'#7a9a3a',c:'#3a2a3a',c2:'#5a4a3a',c3:'#c8ff7a',eye:'#c8ff7a',size:.84,thick:.95,cvOs:1},EAR),
  basic:{n:'Os maudit',t:'enemy',d:'90% de dégâts.',f:(u,t)=>hit(u,t,.9),a:['proj',{c:['#c8ff7a','#ffffff'],arc:.5}]},
  special:{n:'Relève',cd:1,t:'allAllies',d:'Relève un gobelin tombé à 50% de ses PV (une fois chacun). Sinon, soigne l’allié le plus blessé de 18%.',f:u=>releve(u),a:['bloom',{c:['#c8ff7a','#ffffff']}]},
  ult:{n:'Danse des os',t:'allAllies',d:'Soigne tous les alliés de 15% et RÉGÉN (2 tours).',f:u=>allies(u).forEach(x=>{heal(x,.15);addEff(x,'regen',2)}),a:['bless',{c:['#c8ff7a','#7a5aff']}]},
  passive:{n:'Relève',d:'Quand un gobelin tombe, le chaman le relève à son tour suivant. Abats-le en premier.'}},
 {id:'cv_soufflet',name:'Souffleur de forge',role:'Garde la fonte chaude',el:'feu',rar:'C',cls:'Soutien',hp:760,atk:78,def:28,spd:102,
  look:Object.assign({k:'human',hat:'bare',wp:'staff',skin:'#7a9a34',c:'#5a3a2a',c2:'#2a1a10',c3:'#ff8a2a',eye:'#ffcf5a',size:.9,thick:1.25,cvSouf:1},EAR),
  basic:{n:'Tison',t:'enemy',d:'90% de dégâts.',f:(u,t)=>hit(u,t,.9),a:['proj',{c:['#ff8a2a','#ffd08a'],arc:.5}]},
  special:{n:'Rapiéçage',cd:2,t:'allAllies',d:'Donne au Roi une protection de 6% de ses PV.',f:u=>{const r=roi();if(r){shield(r,.06);pop(r,'RAPIÉCÉ','buff')}else heal(F('weakest')(allies(u)),.12)},a:['aura',{c:['#ff8a2a','#ffd166']}]},
  ult:{n:'Bouffée de forge',t:'enemy',d:'110% de dégâts à tous et BRÛLURE (2 tours).',f:u=>foes(u).forEach(x=>{if(hit(u,x,1.1).ok)addEff(x,'burn',2)}),a:['storm',{c:['#ff7a2a','#ffd08a']}]},
  onTurn:u=>{if(u.dead||!REG.soufRegen)return;u.cvR=(u.cvR|0)+1;const f=Math.max(0,1-(u.cvR-1)/(REG.soufTours||1e9));if(f>0&&u.hp<u.max)heal(u,REG.soufRegen*f)},
  passive:{n:'Armure de fonte',d:`Tant qu’un souffleur est debout, l’armure du Roi absorbe ${PA()} % des coups et renvoie la chaleur à qui la frappe. La chaleur de la forge le soigne un peu à chacun de ses tours : concentre tes coups sur lui.`}},
 {id:'cv_contre',name:'Contremaître Pioche-Dure',role:'Chef de la mine',el:'nature',rar:'E',cls:'Meneur',hp:1400,atk:112,def:40,spd:96,stunImmune:1,
  look:Object.assign({k:'human',hat:'helm',skin:'#6f9a34',c:'#7a6a4a',c2:'#4a3a2a',c3:'#e0c060',eye:'#ffcf5a',size:1.18,thick:1.6,cvPioche:1},EAR),
  basic:{n:'Pioche et fouet',t:'enemy',d:'100% de dégâts. Ses gobelins gagnent +15% de jauge.',f:(u,t)=>{hit(u,t,1);allies(u).forEach(x=>x!==u&&tmv(x,15,true))},a:['charge',{c:['#e0c060']}]},
  special:{n:'Coup dans la paroi',cd:2,t:'self',d:'Fait trembler la grotte : ÉBOULEMENT à son prochain tour.',f:u=>{u.cvE=1;pop(u,'LA PAROI CRAQUE','debuff')},a:['aura',{c:['#8a7a5a','#d9cdb8']}]},
  ult:{n:'Éboulement',t:'enemy',d:'La roche tombe : 25% de leurs PV max à tes dragons (moitié avec DÉF+), 10% à ses gobelins.',f:u=>eboulement(u),a:['quake',{c:['#8a7a5a','#d9cdb8']}]},
  passive:{n:'Éboulement',d:'Tous les 3 tours il frappe la paroi ; au tour suivant la roche tombe sur tout le monde. Insensible à l’étourdissement.'}},
 {id:'cv_roi',name:'Mâchefer, roi des gobelins',role:'Roi des tunnels',el:'feu',rar:'L',cls:'Meneur',hp:1600,atk:118,def:44,spd:98,stunImmune:1,fatalImmune:1,noExec:1,
  look:Object.assign({k:'human',hat:'helm',arm:1,cape:1,skin:'#6a9a30',c:'#4a4248',c2:'#7a1f1a',c3:'#e0b040',eye:'#ff7a2a',size:1.25,thick:1.75,cvCouronne:1,cvMarteau:1},EAR),
  basic:{n:'Masse de fonte',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['charge',{c:['#ff8a2a']}]},
  special:{n:'Cor des tunnels',cd:3,t:'self',d:'Appelle des gobelins en renfort (à partir de la phase 2).',f:u=>renforts(['cv_gobelot','cv_gobelot']),a:['aura',{c:['#ff8a2a','#ffd166']}]},
  ult:{n:'Marteau de la Montagne',t:'enemy',d:`Annoncé ${REG.boss.charge} tours à l’avance : ${Math.round(REG.boss.coupTous*100)}% à tous, ou ${Math.round(REG.boss.coupProv*100)}% au seul dragon qui le PROVOQUE. Brisé si on lui inflige ${Math.round(REG.boss.rupture*100)}% de ses PV pendant qu’il charge.`,f:(u,t)=>marteau(u),a:['quake',{c:['#ff5a1a','#ffd08a']}]},
  passive:{n:'Roi des tunnels',d:'Armure de fonte tant que ses souffleurs vivent · Marteau annoncé · renforts sous 60% · fureur sous 30% · la mine s’effondre si le combat traîne. Insensible à l’étourdissement et aux coups fatals.'}},
 /* étage 2 : le sapeur et son baril de poudre */
 {id:'cv_sapeur',name:'Sapeur gobelin',role:'Pose des barils',el:'feu',rar:'R',cls:'Assassin',hp:700,atk:92,def:20,spd:114,
  look:Object.assign({k:'human',hat:'band',wp:'sword',skin:'#7fa83a',c:'#5a3a1a',c2:'#2a1a10',c3:'#ff9a2a',eye:'#ffe14d',size:.8,thick:1,cvBaril:1},EAR),
  basic:{n:'Pétard',t:'enemy',d:'90% de dégâts.',f:(u,t)=>hit(u,t,.9),a:['proj',{c:['#ff9a2a','#ffd08a'],arc:.5}]},
  special:{n:'Allume la mèche',cd:3,t:'self',d:'Allume la mèche de son baril.',f:u=>{u.cvM=REG.sapeur.meche;pop(u,'MÈCHE ALLUMÉE','debuff')},a:['aura',{c:['#ff9a2a','#ffd166']}]},
  ult:{n:'Grenade',t:'enemy',d:'100% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,1)),a:['storm',{c:['#ff7a2a','#ffd08a']}]},
  passive:{n:'Baril de poudre',get d(){return`Son baril explose à son ${REG.sapeur.meche}e tour : ${Math.round(REG.sapeur.boum*100)} % de leurs PV max à tes dragons (moitié avec DÉF+). Abats-le avant : le baril est désamorcé.`}}},
 /* étage 3 : la garde royale */
 {id:'cv_garde',name:'Garde royal',role:'Ne recule jamais',el:'ombre',rar:'E',cls:'Rempart',hp:1600,atk:112,def:50,spd:92,
  look:Object.assign({k:'human',hat:'helm',arm:1,wp:'sword',shield:1,skin:'#5f8a2c',c:'#3a3640',c2:'#7a1f1a',c3:'#e0b040',eye:'#ff7a2a',size:1.08,thick:1.5},EAR),
  basic:{n:'Hallebarde',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['charge',{c:['#e0b040']}]},
  special:{n:'Coup de garde',cd:3,t:'enemy',d:'140% de dégâts et DÉF− (2 tours).',f:(u,t)=>{if(hit(u,t,1.4).ok)addEff(t,'defDown',2)},a:['charge',{c:['#ff7a2a','#e0b040']}]},
  ult:{n:'Charge royale',t:'enemy',d:'120% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,1.2)),a:['quake',{c:['#e0b040','#7a1f1a']}]},
  passive:{n:'Serment de vengeance',get d(){return`Chaque fois qu’un gobelin tombe, le garde gagne +${Math.round(REG.garde.rage*100)} % d’attaque (${REG.garde.max} fois au plus) et +${REG.garde.jauge} % de jauge. Abats les gardes d’abord, ou tout le monde à la fois.`}},
  onAllyDeath:(u,t)=>{if(u.dead||t===u||!J('G')||J('G').kind!=='cav')return;tmv(u,REG.garde.jauge,true);if((u.cvV|0)<REG.garde.max){u.cvV=(u.cvV|0)+1;u.atk*=1+REG.garde.rage;pop(u,'VENGEANCE '+u.cvV,'debuff')}}},
 /* boss de l'étage 2 : Ossegrise, la Mère des Os (silhouette de mystique : capuche et bâton) */
 {id:'cv_ossegrise',name:'Ossegrise, la Mère des Os',role:'Gardienne des âmes',el:'ombre',rar:'L',cls:'Soutien',hp:1500,atk:112,def:36,spd:100,stunImmune:1,fatalImmune:1,noExec:1,
  look:Object.assign({k:'human',hat:'hood',wp:'staff',cape:1,skin:'#6a8a3a',c:'#2a2232',c2:'#4a3a5a',c3:'#c8ff7a',eye:'#c8ff7a',size:1.12,thick:1.15,cvOs:1,cvCouronne:1},EAR),
  basic:{n:'Os maudit',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['proj',{c:['#c8ff7a','#ffffff'],arc:.5}]},
  special:{n:'Lien des âmes',cd:0,t:'self',d:'Lie son âme à l’un de ses gobelins.',f:u=>lier(u),a:['bloom',{c:['#c8ff7a','#7a5aff']}]},
  ult:{n:'Cri des âmes',t:'enemy',d:'140% de dégâts à tous et ATQ− (1 tour).',f:u=>foes(u).forEach(x=>{if(hit(u,x,1.4).ok)addEff(x,'offDown',1)}),a:['storm',{c:['#c8ff7a','#7a5aff']}]},
  passive:{n:'Lien des âmes',get d(){return`Son âme est liée à l’un de ses gobelins (marqué ÂME LIÉE) : tant qu’il vit, elle ne prend que ${Math.round(REG.osse.part*100)} % des coups. Abats le gobelin lié : âme brisée, elle perd ${Math.round(REG.osse.brise*100)} % de ses PV et se découvre (DÉF−). Insensible à l’étourdissement et aux coups fatals.`}}}
];
const IDS=TPL.map(t=>t.id);
/* défenses dynamiques : couvert des archers, armure du roi */
/* DÉF dynamique ; une copie équipée du modèle (Object.create) qui reçoit sa propre DÉF garde la règle avec sa nouvelle base */
function dyn(o,cond,k){const mk=(t,b)=>Object.defineProperty(t,'def',{configurable:true,enumerable:true,get:()=>cond()?(100+b)/k()-100:b,set:function(v){mk(this,v)}});mk(o,o.def)}
function getters(){
 const ar=F('byId')('cv_archer'),ro=F('byId')('cv_roi'),os=F('byId')('cv_ossegrise');
 if(ar&&!ar.cvG){ar.cvG=1;dyn(ar,couvert,()=>REG.couvert)}
 if(os&&!os.cvG){os.cvG=1;dyn(os,()=>!!lie(),()=>REG.osse.part)}
 if(ro&&!ro.cvG){ro.cvG=1;dyn(ro,armure,()=>REG.boss.armure);Object.defineProperty(ro,'thorns',{configurable:true,get:()=>armure()?REG.boss.renvoi:0})}
}

/* ====================== LES RENCONTRES (chapitre 1 : 3 étages de 10) ====================== */
const P={id:'cv_gobelot',r:'mn'},A={id:'cv_archer'},BR={id:'cv_brute',r:'ch'},TB={id:'cv_tambour'},CM={id:'cv_chaman'},PI={id:'gobelin'},CS={id:'chauvesouris'},
 SF={id:'cv_soufflet'},SP={id:'cv_sapeur'},GR={id:'cv_garde',r:'ch'},CT={id:'cv_contre',r:'boss'},OS={id:'cv_ossegrise',r:'boss'},ROI={id:'cv_roi',r:'boss'};
const pc=x=>Math.round(x*100),COUV=()=>100-pc(REG.couvert);
const RENC=[
 /* ---------- étage 1 : les Galeries hautes ---------- */
 {id:'entree',t:'L’entrée de la grotte',txt:'Des rires aigus résonnent dans le noir. Une meute de petits gobelins se jette sur toi.',
  regle:{n:'Meute',d:'Quand un petit gobelin frappe, un autre petit frappe aussi. Ils sont fragiles : les attaques de zone les balaient.'},
  v:[[P,P,P,P,P]],conseil:'Abats les petits avec des attaques de zone : chacun meurt vite, mais ensemble ils frappent très souvent.'},
 {id:'surplomb',t:'Le surplomb des archers',txt:'Sur une corniche, de grands gobelins bandent leurs arcs. Les petits gardent le passage.',
  regle:{n:'À couvert',d:`Les archers visent ton dragon le plus fragile. Tant qu’un petit gobelin est debout, ils sont à couvert : −${COUV()} % de dégâts.`},
  v:[[P,P,P,A,A]],conseil:'Tue d’abord les petits gobelins : tant qu’ils sont debout, les archers ne prennent presque rien. Soigne le dragon qu’ils visent.'},
 {id:'mur',t:'Le mur de boucliers',txt:'Une brute énorme bouche le tunnel derrière son bouclier de porte de mine.',
  regle:{n:'Bouclier levé, bouclier baissé',d:'Un tour sur deux, la brute lève son bouclier (PROVOC, DÉF+, protège ses alliés). Le tour suivant, elle frappe et se découvre (DÉF−).'},
  v:[[P,BR,P,A]],conseil:'Frappe la brute quand son bouclier est baissé (DÉF−) ; quand il est levé, prépare-toi ou soigne.'},
 {id:'tambour',t:'Les tambours de guerre',txt:'Boum. Boum. Plus le tambour bat, plus les petits deviennent fous.',
  regle:{n:'Rythme de guerre',d:`À chaque battement, les petits gagnent de la vitesse et ATQ+. Au ${REG.battements}e battement : frénésie (+${pc(REG.frenesie-1)} % d’attaque). Fais taire le tambour.`},
  v:[[P,P,P,TB,P]],conseil:'Fais taire le tambour avant son 3e battement, sinon les petits deviennent enragés.'},
 {id:'tunnels',t:'Les tunnels obscurs',txt:'Les torches s’éteignent. Des ailes, puis des dagues, dans le noir.',amb:1,
  regle:{n:'Embuscade',d:'Ils t’attendaient : les ennemis jouent les premiers, en deux vagues (chauves-souris, puis pillards).'},caps:['Les ailes dans le noir','Les pillards'],
  v:[[CS,CS,CS],[PI,P,P,PI]],conseil:'Ils jouent en premier : prends des dragons qui soignent ou protègent toute l’équipe, et garde une ultime pour la 2e vague.'},
 {id:'barricade',t:'La double barricade',txt:'Deux brutes bouchent la galerie. Derrière leurs boucliers, des archers tirent sans se montrer.',
  regle:{n:'Boucliers et couvert',d:`Les brutes lèvent leur bouclier un tour sur deux (PROVOC, DÉF+). Tant qu’une brute est debout, les archers sont à couvert (−${COUV()} %).`},
  v:[[BR,A,A,BR]],conseil:'Frappe chaque brute quand son bouclier est baissé ; une fois les brutes tombées, les archers ne tiennent pas.'},
 {id:'garnison',t:'La relève de la garde',txt:'Tu as abattu les sentinelles… toute la garnison arrive au pas de course, tambour en tête.',
  regle:{n:'Deux vagues · Rythme de guerre',d:'Une meute menée par un tambour, puis la garde à bouclier. Fais taire le tambour avant son 3e battement.'},caps:['La meute au tambour','La garde'],
  v:[[P,P,TB,P,P],[P,BR,A,P]],conseil:'Fais taire le tambour vite, et garde une ultime de zone pour la 2e vague.'},
 {id:'nid',t:'Le nid des chauves-souris',txt:'Le plafond grouille. Les chauves-souris tombent sur toi, et des archers profitent du chaos.',amb:1,
  regle:{n:'Embuscade · À couvert',d:'Ils jouent les premiers. L’archer est à couvert tant qu’un petit gobelin est debout.'},
  v:[[CS,P,A,P,CS]],conseil:'Un soigneur de groupe tient l’embuscade ; abats les petits pour découvrir l’archer.'},
 {id:'avantposte',t:'L’avant-poste de la mine',txt:'La dernière barricade avant la mine : tout ce que les galeries comptent de gobelins, en rang.',
  regle:{n:'Toutes les règles des galeries',d:'Meute, tambour, bouclier et archer ensemble. Choisis l’ordre : le tambour d’abord, puis la brute quand elle baisse son bouclier.'},
  v:[[P,TB,BR,A,P]],conseil:'Fais taire le tambour d’abord, puis frappe la brute quand son bouclier est baissé.'},
 {id:'mine',t:'La mine du contremaître',txt:'Des rails, des étais pourris, et un contremaître qui frappe tout ce qui bouge, la roche comprise.',boss:'contre',
  regle:{n:'Boss · Pioche-Dure, le contremaître',d:`Deux vagues. Il frappe la paroi tous les ${REG.contre.cycle} tours : au tour suivant, la roche tombe (${pc(REG.contre.chute)} % de leurs PV max à tes dragons, moitié avec DÉF+, la protection absorbe). Sous ${pc(REG.contreP2)} % de ses PV, il siffle ses mineurs.`,get c(){return`Deux vagues. Tous les ${REG.contre.cycle} tours, la roche tombe sur tes dragons ; sous ${pc(REG.contreP2)} %, il siffle ses mineurs.`}},caps:['Les mineurs','Le contremaître'],
  v:[[P,A,P,A],[P,BR,CT,P]],conseil:'Quand le contremaître frappe la paroi, protège ton équipe (DÉF+, protection) et garde tes soins pour après la chute. Garde une ultime pour ses renforts.'},
 /* ---------- étage 2 : les Puits noyés ---------- */
 {id:'chaman',t:'Le cercle du chaman',txt:'Des os pendent au plafond. Un chaman chante, et les morts se relèvent.',
  regle:{n:'Relève',d:`Quand un gobelin tombe, le chaman des os le relève à son tour suivant (à ${pc(REG.relevePV)} % de ses PV, une fois chacun). Abats le chaman d’abord.`},
  v:[[P,BR,P,CM,P]],conseil:'Le chaman relève ses gobelins : abats-le en premier, quand la brute baisse son bouclier.'},
 {id:'tresor',t:'La salle au trésor',txt:'De l’or partout ! Des pillards remplissent leurs sacs… et regardent déjà la sortie.',fuite:1,
  regle:{n:'Voleurs',d:`Chaque pillard s’enfuit avec sa part au bout de ${REG.fuite} de ses tours. Chaque voleur abattu avant sa fuite ajoute de l’or au butin.`},
  v:[[PI,BR,PI,PI,P]],conseil:'Les voleurs filent au bout de 4 tours : frappe-les vite, avec des attaques de zone si possible.'},
 {id:'sapeurs',t:'Les sapeurs',txt:'Des barils de poudre partout, et deux gobelins qui jouent avec des mèches allumées.',
  regle:{n:'Baril de poudre',d:`Chaque sapeur allume la mèche de son baril : il explose à son ${REG.sapeur.meche}e tour (${pc(REG.sapeur.boum)} % de leurs PV max à tes dragons, moitié avec DÉF+), puis il en rallume un. Abats-le avant : le baril est désamorcé.`},
  v:[[P,SP,P,SP]],conseil:'Abats les sapeurs en premier ; si tu n’y arrives pas, donne DÉF+ ou une protection à ton équipe juste avant l’explosion.'},
 {id:'choeur',t:'Le chœur des os',txt:'Deux chamans chantent ensemble. Chaque gobelin qui tombe se relève aussitôt.',
  regle:{n:'Relève ×2',d:'Deux chamans relèvent les gobelins tombés (une fois chacun). Ils ne se relèvent pas entre eux : abats les chamans d’abord.'},
  v:[[P,CM,BR,CM,P]],conseil:'Abats les deux chamans d’abord : tant qu’ils vivent, tout ce que tu abats se relève.'},
 {id:'noyee',t:'La galerie noyée',txt:'L’eau monte aux genoux. Des ailes, des mèches qui grésillent, puis des pas dans l’eau.',amb:1,
  regle:{n:'Embuscade · Baril de poudre',d:'Ils jouent les premiers, en deux vagues : chauves-souris et sapeur, puis la garde du chaman.'},caps:['Les ailes et la poudre','La garde du chaman'],
  v:[[CS,SP,CS,CS],[P,A,CM,A,P]],conseil:'Abats le sapeur avant son baril, puis le chaman de la 2e vague.'},
 {id:'poudriere',t:'La poudrière',txt:'Des brutes montent la garde devant les barils. Derrière elles, les sapeurs allument les mèches en riant.',
  regle:{n:'Boucliers · Baril de poudre',d:'Les brutes lèvent leur bouclier (PROVOC) pour protéger les sapeurs. Frappe les sapeurs quand les boucliers sont baissés, ou avec des attaques de zone.'},
  v:[[SP,BR,BR,SP]],conseil:'Les attaques de zone passent les boucliers : vise les sapeurs avec, et garde tes soins pour les explosions.'},
 {id:'pillage',t:'Le pillage du puits',txt:'Des pillards vident les réserves, pressés par un tambour. Ils ne resteront pas longtemps.',fuite:1,
  regle:{n:'Voleurs · Rythme de guerre',d:`Les pillards s’enfuient au bout de ${REG.fuite} de leurs tours (de l’or en plus pour chaque voleur abattu). Le tambour accélère les petits.`},
  v:[[PI,P,TB,P,PI]],conseil:'Fais taire le tambour, puis rattrape les pillards avant leur fuite.'},
 {id:'relais',t:'Le relais des puits',txt:'Une meute garde le relais. Derrière, un chaman veille sur deux sapeurs chargés de poudre.',
  regle:{n:'Deux vagues · Relève · Baril',d:'Une meute et ses archers, puis deux sapeurs gardés par un chaman qui relève les morts.'},caps:['La meute','Les sapeurs du chaman'],
  v:[[P,A,P,A,P],[SP,CM,SP]],conseil:'Garde une ultime pour la 2e vague : les sapeurs d’abord, puis le chaman.'},
 {id:'antre',t:'L’antichambre des os',txt:'Des crânes empilés jusqu’au plafond. Tout le puits s’est rassemblé ici.',
  regle:{n:'Toutes les règles du puits',d:'Brute, chaman, sapeur et archer ensemble : le chaman relève, le sapeur explose, la brute protège.'},
  v:[[BR,CM,SP,A,P]],conseil:'Le sapeur d’abord (il explose), puis le chaman (il relève), puis le reste.'},
 {id:'ossegrise',t:'Le puits d’Ossegrise',txt:'Au fond du puits, une vieille gobeline couronnée d’os tisse des fils verts entre elle et ses gardes.',boss:'osse',
  regle:{n:'Boss · Ossegrise, la Mère des Os',get c(){return`Elle ne prend que ${pc(REG.osse.part)} % des coups tant que vit le gobelin marqué ÂME LIÉE : abats-le d’abord, puis frappe-la.`},d:`Lien des âmes : elle lie son âme à l’un de ses gobelins (marqué ÂME LIÉE). Tant qu’il vit, elle ne prend que ${pc(REG.osse.part)} % des coups. Abats le gobelin lié : âme brisée (−${pc(REG.osse.brise)} % de ses PV, DÉF−), et elle ne se relie que ${REG.osse.relien} tours plus tard. Tous les ${REG.osse.change} tours, elle change de lien, sauf si le gobelin lié est déjà sous ${pc(REG.osse.tient)} % de ses PV : vise-le sans lâcher. Sous ${pc(REG.osse.p2)} %, elle relève ses gobelins tombés.`},
  v:[[P,A,OS,BR,P]],conseil:''},
 /* ---------- étage 3 : la Cité de fonte ---------- */
 {id:'portes',t:'Les portes de la cité',txt:'Deux gardes royaux en armure noire tiennent les portes. Ils ne reculent jamais.',
  regle:{n:'Serment de vengeance',d:`Chaque gobelin qui tombe rend les gardes royaux plus forts (+${pc(REG.garde.rage)} % d’attaque, ${REG.garde.max} fois au plus) et plus rapides. Abats les gardes d’abord, ou tout le monde à la fois.`},
  v:[[P,GR,A,GR,P]],conseil:'Chaque petit qui tombe rend les gardes plus forts : vise les gardes d’abord, ou balaie tout le monde avec des attaques de zone.'},
 {id:'forges',t:'Les forges',txt:'Des souffleurs attisent les forges. La chaleur les soigne, et ils soignent les autres.',
  regle:{n:'Forge',d:`Les souffleurs se soignent de ${pc(REG.soufRegen)} % à leurs tours, de moins en moins (la forge refroidit en ${REG.soufTours} tours), et rapiècent le plus blessé de leurs alliés. Concentre tes coups sur un souffleur à la fois.`},
  v:[[SF,BR,SF,P,P]],conseil:'Concentre tous tes coups sur un souffleur à la fois : sinon la forge les soigne plus vite que tu ne frappes.'},
 {id:'caserne',t:'La caserne',txt:'Le tambour réveille la caserne. Les petits courent devant, les gardes suivent.',
  regle:{n:'Vengeance · Rythme de guerre',d:'Le tambour rend les petits fous ; chaque petit qui tombe rend les gardes plus forts. Fais taire le tambour, puis vise les gardes.'},
  v:[[GR,TB,GR,P,P]],conseil:'Fais taire le tambour, puis vise les gardes avant les petits.'},
 {id:'fonderie',t:'La fonderie',txt:'Le métal coule dans les rigoles. Des ailes et des mèches dans la fumée, puis un garde au milieu des souffleurs.',amb:1,
  regle:{n:'Embuscade · Baril · Forge',d:'Ils jouent les premiers : chauves-souris et sapeurs, puis un garde royal soigné par deux souffleurs.'},caps:['Les ailes et la poudre','Le garde des forges'],
  v:[[CS,SP,CS,SP],[SF,GR,SF]],conseil:'Les sapeurs d’abord ; à la 2e vague, un souffleur à la fois, puis le garde.'},
 {id:'arsenal',t:'L’arsenal',txt:'Des râteliers de lances, une brute derrière son bouclier, et des archers bien à l’abri.',
  regle:{n:'Vengeance · Bouclier · À couvert',d:`Deux gardes royaux, une brute à bouclier, et des archers à couvert tant qu’elle est debout (−${COUV()} %).`},
  v:[[GR,A,BR,A,GR]],conseil:'Vise les gardes d’abord ; frappe la brute quand son bouclier est baissé, puis les archers à découvert.'},
 {id:'ossuaire',t:'L’ossuaire royal',txt:'Les rois gobelins reposent ici. Leurs chamans veillent, et leurs gardes aussi.',
  regle:{n:'Relève · Vengeance',d:'Les chamans relèvent les gobelins tombés… et chaque chute rend les gardes plus forts. Abats les chamans, puis les gardes.'},
  v:[[CM,GR,P,GR,CM]],conseil:'Abats les chamans d’abord (sinon tout se relève), puis les gardes.'},
 {id:'pont',t:'Le pont de fonte',txt:'Un pont de fer au-dessus d’un fleuve de métal fondu. On ne le passe qu’en deux fois.',
  regle:{n:'Deux vagues · Rythme · Baril · Vengeance',d:'Une meute au tambour, puis deux gardes royaux et deux sapeurs.'},caps:['La meute du pont','Les gardes du pont'],
  v:[[P,P,TB,P,P],[GR,SP,GR,SP]],conseil:'Garde tes ultimes pour la 2e vague : les sapeurs d’abord, puis les gardes.'},
 {id:'tresorroyal',t:'Le trésor royal',txt:'L’or de Mâchefer, gardé par sa garde royale… et des pillards qui en profitent.',fuite:1,
  regle:{n:'Voleurs · Vengeance',d:`Les pillards s’enfuient au bout de ${REG.fuite} de leurs tours ; chaque gobelin qui tombe rend les gardes plus forts.`},
  v:[[PI,GR,PI,GR,PI]],conseil:'Choisis : l’or des pillards (ils rendent les gardes plus forts en tombant) ou les gardes d’abord.'},
 {id:'antichambre',t:'L’antichambre du trône',txt:'Les dernières portes. Deux souffleurs, une brute, et les deux meilleurs gardes du roi.',
  regle:{n:'Forge · Vengeance · Bouclier',d:'Les souffleurs soignent, la brute protège, les gardes se vengent. Un ennemi à la fois, dans le bon ordre.'},
  v:[[SF,GR,BR,GR,SF]],conseil:'Un souffleur à la fois, puis les gardes, puis la brute quand son bouclier est baissé.'},
 {id:'roi',t:'Le trône de Mâchefer',txt:'Au fond de la cité, sur un trône de ferraille, le roi des gobelins lève le marteau qui forge les chaînes des dragons.',boss:'roi',
  regle:{n:'Boss · Le roi Mâchefer',get c(){return`Armure tant que ses 2 souffleurs vivent : abats-les. Marteau annoncé : brise sa garde ou provoque-le.`},d:`Armure de fonte tant que ses 2 souffleurs vivent (−${PA()} % de dégâts, et elle renvoie les coups). Marteau annoncé ${REG.boss.charge} tours avant : brise sa garde (${pc(REG.boss.rupture)} % de ses PV) ou provoque-le. Renforts sous ${pc(REG.boss.p2)} %, fureur sous ${pc(REG.boss.p3)} %, et la mine s’effondre si le combat traîne.`},
  v:[[SF,ROI,SF]],conseil:''}
];
const BOSSI=RENC.map((e,i)=>e.boss?i:-1).filter(i=>i>=0);   // [9,19,29]
const CHAPITRES=[{n:1,t:'La Caverne des gobelins',renc:RENC},{n:2,t:'La Côte',bientot:1,txt:'Au-delà des dunes, des voiles noires approchent. La suite de l’aventure arrive bientôt.'}];
/* ====================== chapitres suivants (fichiers à part : cote.js…) ======================
   Un chapitre se déclare par Caverne.chapitre(K) : K = {n, nom, ouvert(), lieu(), vue(), entrer(E), sortir(E), frame(t,dt), aller(i), x(a,b),
   salle(), depart(G), ia(u), marques(u), fin(win), finBox(), butin(h,G), etiquette(G)}. Ses combats ont G.kind 'cav' et G.cavC = K.n ;
   l'écran reste S.screen 'cav' (E.ch = numéro du chapitre affiché). Le chapitre 1 (ce fichier) ne change pas. */
const CHX={};
const chapitre=K=>{CHX[K.n]=K;if(!E.ch)E.ch=1};
const KG=G=>(G&&G.cavC&&CHX[G.cavC])||null;
const KE=()=>(E.ch>1&&CHX[E.ch])||null;
const dernier=()=>{let n=1;for(const k in CHX)if(CHX[k].ouvert&&CHX[k].ouvert()&&+k>n)n=+k;return n};
function onglets(){const l=[1,...Object.keys(CHX).map(Number).filter(k=>CHX[k].ouvert&&CHX[k].ouvert())].sort((a,b)=>a-b);
 return`<div class="av-path"><span>${['Caverne','Côte','Volcan'][(E.ch||1)-1]}</span><button type="button" data-x="cav:details" aria-expanded="false">Détails et niveaux</button></div><div class="cv-chs">${E.ch>1&&window.AtlasAventure&&J('V')?'<button data-x="cav:fly" style="color:#ffdc95;border-color:#c49b58;min-height:26px">Vol libre</button><button data-x="cav:atlas" style="color:#ffdc95;border-color:#c49b58;min-height:26px">Carte</button>':''}${l.length>1?l.map(n=>`<button class="${(E.ch||1)===n?'on':''}" data-x="cav:ch:${n}">${n===1?'Ch. 1 · Caverne':'Ch. '+n+' · '+CHX[n].court}</button>`).join(''):''}</div>`}

/* ====================== progression, niveaux ====================== */
/* ancienne sauvegarde (9 rencontres, sans c.e) → format à 30 rencontres ; refait sans risque à chaque lecture (le nuage peut remplacer SV à tout moment) */
function migre(c){if(!c||typeof c!=='object'||c.e===2)return c;const a=Math.max(0,c.n|0);c.anc=a;c.n=a>=8?NE:a;c.e=2;return c}
const prog=()=>{const SV=J('SV');if(!SV.cav||typeof SV.cav!=='object')SV.cav={n:0,v:0,d:0,fin:0,e:2};return migre(SV.cav)};
const lire=()=>{const SV=J('SV'),c=SV&&SV.cav&&typeof SV.cav==='object'?migre(SV.cav):{};return{n:Math.max(0,Math.min(NR,c.n|0)),fin:c.fin|0}};
const ouvert=()=>window.Debloc?Debloc.ok('cav'):(J('SV').stage|0)>=REG.ouvre;
const ferme=()=>window.Debloc?Debloc.txt('cav'):`S’ouvre après l’étape ${REG.ouvre}`;
/* étage k ouvert : le boss de l'étage précédent est battu */
const etOuvert=k=>k<=0||lire().n>=k*NE;
function nivBase(){const SV=J('SV'),l=Object.keys(SV.owned).map(id=>SV.owned[id].l|0).sort((a,b)=>b-a).slice(0,5);return l.length?Math.round(l.reduce((a,b)=>a+b,0)/l.length):1}
const niv=i=>REG.niv[i]||REG.niv[REG.niv.length-1];
/* (ancien) force de l'équipe : les gobelins ne copient plus tes étoiles ni ton équipement ; gardé pour les essais */
function force(){return[1,1,0,0]}
function xdef(i){
 const e=RENC[i],L=niv(i),z=REG.etage[ET(i)]||REG.etage[0],du=REG.dur[i]||1,fo=[z.pv*du,z.atq*du,(z.g&&z.g.spd)|0,(z.g&&z.g.def)|0];let k=0;
 const mk=s=>{const x={id:s.id,l:L,k:++k,hx:REG.pv*fo[0]*(REG.hx[s.id]||1),ax:REG.atq*fo[1]*(REG.ax[s.id]||1)};if(fo[2]||fo[3])x.g={atk:0,hp:0,spd:fo[2],def:fo[3]};if(s.r==='mn')x.mn=1;if(s.r==='ch')x.ch=1;
  if(s.r==='boss'){x.boss=true;x.eh=s.id==='cv_roi'?REG.boss.eh:s.id==='cv_contre'?REG.contre.eh:s.id==='cv_ossegrise'?REG.osse.eh:(s.eh||2.6)}return x};
 return{i,id:e.id,t:e.t,txt:e.txt,regle:e.regle,L,fo,et:ET(i),waves:e.v.map(w=>w.map(mk)),caps:e.caps||e.v.map(()=>e.t),amb:!!e.amb,quote:'',boss:!!e.boss,bt:e.boss||'',fuite:!!e.fuite};
}
const equipe=()=>{const SV=J('SV');return SV.team.filter(id=>SV.owned[id]).slice(0,5)};
const sousT=i=>`Caverne · étage ${ET(i)+1} · ${RENC[i].boss?'boss':'rencontre '+(LO(i)+1)+' / '+NE}`;
/* lancer un combat de l'aventure (comme startDj) */
function combat(i){
 vrais3D();const SV=J('SV'),c=lire();if(!ouvert()||!(i>=0&&i<NR)||i>c.n)return;
 const team=equipe().map(id=>({id,l:SV.owned[id].l,s:SV.owned[id].s,g:F('gearB')(id)}));if(!team.length)return;
 const d=xdef(i,team);E.pend=null;
 if(F('beginBattle')('solo',[team,d.waves[0]],'caverne',['Toi','Les gobelins'],{kind:'cav',cavI:i,waves:d.waves,wave:0,stage:0,xd:d,envv:0})===false)return;
 const G=J('G');if(d.amb)G.units.forEach(u=>{if(u.team)u.tm=60});
 const encart=J('V')&&!F('SHORT')();G.log=[encart?`<b>${d.t}</b> — ${d.txt}`:`<b>${d.t}</b> — <b>${d.regle.n}</b> : ${d.regle.d}`];{const x=d.bt==='osse'&&lie();if(x)G.log.push(`Ossegrise lie son âme à <b>${x.tpl.name}</b> : abats-le d’abord.`)}
 if(J('V')){const g=G;setTimeout(()=>{if(J('G')===g)F('banner')(d.t,1,sousT(i))},500);setTimeout(()=>{if(J('G')!==g||g.over)return;const el=encart&&document.getElementById('cv-regle');if(el)el.classList.add('neuf');else F('banner')(d.regle.n,1,d.boss?'Règle du boss':'Règle de la salle')},2600);
  if(d.bt==='osse')setTimeout(()=>{const x=lie();if(J('G')===g&&!g.over&&x)F('banner')('Lien des âmes',1,`Âme liée : ${x.tpl.name} · abats-le, sinon elle ne prend que ${pc(REG.osse.part)} % des coups`)},4700)}
 F('render')();
}
/* juste avant la construction 3D d'un combat : état de la rencontre, tailles */
function depart(G){
 if(!G||G.kind!=='cav')return;{const K=KG(G);if(K)return K.depart(G)}const d=G.xd;
 G.cav={i:G.cavI,r:d.id,L:d.L,armure:d.bt==='roi',bt:d.bt,fuite:d.fuite,ph:1,nk:0,fuis:0,coups:0,brises:0,rage:0,vq:0,boum:0,lien:null,tLien:0,relien:0,anLien:0,p2c:0};
 G.units.forEach(u=>{if(u.tpl.id==='cv_roi')u.sc=1.45;if(u.tpl.id==='cv_ossegrise')u.sc=1.3;if(u.tpl.id==='cv_contre')u.sc=1.25});
 if(d.bt==='osse'){const o=G.units.find(x=>x.team===1&&x.tpl.id==='cv_ossegrise');if(o)lier(o,1)}
}
/* ====================== mécaniques ====================== */
const roi=()=>{const G=J('G');return G&&G.units.find(x=>x.team===1&&!x.dead&&x.tpl.id==='cv_roi')};
function leve(u){u.cvB=1;sansMarque(u,['defDown']);addEff(u,'taunt',1);addEff(u,'defUp',1);pop(u,'BOUCLIER LEVÉ','buff');allies(u).forEach(x=>{if(x!==u)shield(x,REG.bouclierAllies)})}
function baisse(u){if(u.dead)return;u.cvB=0;sansMarque(u,['taunt','defUp']);addEff(u,'defDown',1);pop(u,'BOUCLIER BAISSÉ','debuff')}
function battement(u){
 u.cvBt=(u.cvBt||0)+1;F('sfx')('buff');
 allies(u).forEach(x=>{if(x.tpl.id==='cv_gobelot'){tmv(x,25,true);addEff(x,'offUp',1)}});
 log(`${Nn(u)} bat le tambour (${Math.min(u.cvBt,REG.battements)}/${REG.battements}).`);
 if(u.cvBt===REG.battements){allies(u).forEach(x=>{if(x.tpl.id==='cv_gobelot'&&!x.cvFr){x.cvFr=1;x.atk*=REG.frenesie;pop(x,'FRÉNÉSIE','debuff')}});
  log('<b>Frénésie !</b> Les petits gobelins frappent 30 % plus fort.');if(J('V'))F('banner')('Frénésie',1,'Les petits gobelins s’enragent')}
}
function candidatReleve(u){const G=J('G');return G.units.find(x=>x.team===1&&x.dead&&!x.fled&&!x.cvRel&&x!==u&&!x.boss&&x.tpl.id!=='cv_chaman')}
function releve(u){
 const x=u.cvCible&&u.cvCible.dead?u.cvCible:candidatReleve(u);u.cvCible=null;
 if(!x){const w=F('weakest')(allies(u));if(w)heal(w,.18);return}
 x.dead=false;x.hp=Math.max(1,Math.round(x.max*REG.relevePV));x.eff=[];x.sh=0;x.en=0;x.tm=20;x.fell=0;x.cvRel=1;
 if(J('V')&&x.m){F('rm')(x.m.outer);x.m=F('buildChar')(x);deco(x.m,x.tpl.look);F('waveIntro')([x])}
 pop(x,'RELEVÉ','buff');log(`${Nn(u)} relève ${Nn(x)} !`);
}
function eboulement(u){
 u.cvE=0;if(J('V')){F('shake')(700);F('flash')('#8a7a5a55')}
 foes(u).forEach(x=>dmg(x,Math.max(1,Math.round(x.max*REG.contre.chute*(has(x,'defUp')?.5:1))),false,'éboulement'));
 allies(u).forEach(x=>{if(x!==u)dmg(x,Math.max(1,Math.round(x.max*REG.contre.chuteGob)),false,'éboulement')});
 log('<b>Éboulement !</b> La roche tombe sur tout le monde.');
}
function marteau(u){
 const G=J('G'),pv=foes(u).find(x=>has(x,'taunt'));u.cvC=0;G.cav.coups++;
 if(pv){log(`${Nn(pv)} encaisse seul le Marteau de la Montagne !`);hit(u,pv,REG.boss.coupProv)}
 else{log('Le Marteau de la Montagne s’abat sur toute ton équipe !');foes(u).forEach(x=>hit(u,x,REG.boss.coupTous))}
 if(J('V')){F('shake')(800);F('flash')('#ff6a1a55')}
}
/* place libre pour un renfort (rangée arrière d'abord) ; un mort qui occupe la place est retiré */
function placeLibre(){
 const G=J('G'),occ=new Set(G.units.filter(x=>x.team===1&&!x.dead).map(x=>x.slot));
 const s=[3,4,0,2,1].find(k=>!occ.has(k));if(s==null)return null;
 G.units.filter(x=>x.team===1&&x.dead&&x.slot===s).forEach(x=>{if(x.m)F('rm')(x.m.outer);G.units.splice(G.units.indexOf(x),1)});
 return s;
}
function renforts(ids){
 const G=J('G');if(!G||G.over||!G.cav)return 0;let n=0;
 for(const id of ids){
  if(nbVivants(['cv_gobelot','cv_archer'])>=REG.boss.renfortMax)break;
  const sl=placeLibre();if(sl==null)break;
  const fo=(G.xd&&G.xd.fo)||[1,1,0,0],x={id,l:G.cav.L,k:900+(++G.cav.nk),hx:REG.pv*fo[0]*(REG.hx[id]||1),ax:REG.atq*fo[1]*(REG.ax[id]||1)};if(id==='cv_gobelot')x.mn=1;if(fo[2]||fo[3])x.g={atk:0,hp:0,spd:fo[2]|0,def:fo[3]|0};
  const u=F('mkUnit')(x,1,sl);u.tm=30;G.units.push(u);n++;
  if(J('V')){u.m=F('buildChar')(u);deco(u.m,u.tpl.look);F('waveIntro')([u])}
  pop(u,'RENFORT','info');
 }
 if(n)log(`<b>Renforts :</b> ${n} gobelin${n>1?'s':''} sort${n>1?'ent':''} des tunnels.`);
 return n;
}
function fuir(u){
 const G=J('G');u.fled=1;G.cav.fuis++;pop(u,'S’ENFUIT','debuff');log(`${Nn(u)} s’enfuit avec sa part du trésor !`);F('sfx')('swipe');
 if(J('V')&&u.m){F('smoke')(F('wp')(u,.6),6,'#2a2622',1.6,.8);const m=u.m,o=m.outer.position.clone();F('tw')(700,p=>{m.outer.position.set(o.x+p*6,o.y,o.z-p*9)},F('lin'))}
 u.hp=0;u.dead=true;u.eff=[];F('render')();
 F('later')(()=>{const g=J('G');if(u.m)F('rm')(u.m.outer);const k=g.units.indexOf(u);if(k>=0)g.units.splice(k,1);F('endTurn')(u)},800);
}
/* un tour sans attaque (le roi charge, …) : annonce, lueur, puis fin du tour */
function tourAnnonce(u,txt,ban,sub){
 pop(u,txt,'debuff');if(J('V')){if(ban)F('banner')(ban,1,sub);if(u.m){F('ringFx')(F('upos')(u),'#ff8a2a',5,800);F('burstAt')(F('wp')(u,1.8),'#ffb347',16,1)}}
 F('sfx')('buff');F('render')();F('later')(()=>F('endTurn')(u),1100);
}
/* relève un gobelin tombé (chaman, Ossegrise) */
function relever(x,pv){
 x.dead=false;x.hp=Math.max(1,Math.round(x.max*pv));x.eff=[];x.sh=0;x.en=0;x.tm=20;x.fell=0;x.cvRel=1;
 if(J('V')&&x.m){F('rm')(x.m.outer);x.m=F('buildChar')(x);deco(x.m,x.tpl.look);F('waveIntro')([x])}
 pop(x,'RELEVÉ','buff');
}
/* ---- étage 2 : sapeurs ---- */
function boum(u){
 const G=J('G'),V=J('V');G.cav.boum=(G.cav.boum|0)+1;if(V){F('shake')(650);F('flash')('#ff8a2a55')}
 pop(u,'BOUM !','debuff');log(`<b>BOUM !</b> Le baril de ${Nn(u)} explose sur ton équipe.`);
 foes(u).forEach(x=>dmg(x,Math.max(1,Math.round(x.max*REG.sapeur.boum*(has(x,'defUp')?.5:1))),false,'baril de poudre'));
 if(V)F('banner')('Baril de poudre !',1,'Abats les sapeurs avant leur 3e tour');
}
/* ---- étage 2 : Ossegrise et le lien des âmes ---- */
const osse=()=>{const G=J('G');return G&&G.units.find(x=>x.team===1&&!x.dead&&x.tpl.id==='cv_ossegrise')};
/* le gobelin lié (vivant), ou null */
function lie(){const G=J('G');if(!G||G.kind!=='cav'||!G.cav||!G.cav.lien)return null;const x=G.units.find(y=>y.uid===G.cav.lien);return x&&!x.dead?x:null}
function lier(u,quiet){
 const G=J('G'),R=G.cav,old=R.lien,libres=()=>G.units.filter(x=>x.team===1&&!x.dead&&x!==u&&!x.boss);
 let c=libres().filter(x=>x.uid!==old);if(!c.length)c=libres();
 if(!c.length&&!quiet){renforts(['cv_gobelot','cv_gobelot']);c=libres()}
 if(!c.length){R.lien=null;return null}
 const x=c.sort((a,b)=>(b.hp+b.sh)-(a.hp+a.sh))[0];
 R.lien=x.uid;R.tLien=u.cvT|0;R.relien=0;
 if(!quiet){pop(x,'ÂME LIÉE','debuff');log(`${Nn(u)} lie son âme à ${Nn(x)} : <b>abats-le</b>, sinon elle ne prend que ${pc(REG.osse.part)} % des coups.`);F('sfx')('debuff');
  if(J('V')&&x.m)F('ringFx')(F('upos')(x),'#c8ff7a',4,900)}
 return x;
}
function veilleOsse(G){
 const R=G.cav,u=osse(),V=J('V'),O=REG.osse;if(!u)return;let ch=0;
 if(R.lien&&!lie()){R.lien=null;R.brises++;ch=1;R.relien=(u.cvT|0)+(R.ph>=2?O.relien2:O.relien);
  addEff(u,'defDown',2);tmv(u,-40,true);pop(u,'ÂME BRISÉE','debuff');log(`<b>Âme brisée !</b> Le lien de ${Nn(u)} se rompt : elle se découvre (DÉF−, −40% de jauge).`);F('sfx')('crit');
  if(V){F('banner')('Âme brisée !',0,'Ossegrise est à découvert');F('shake')(400)}
  dmg(u,Math.max(1,Math.round(u.max*O.brise)),false,'âme brisée')}
 if(!u.dead&&R.ph===1&&u.hp<u.max*O.p2){R.ph=2;ch=1;let n=0;
  G.units.filter(x=>x.team===1&&x.dead&&!x.fled&&!x.boss).slice(0,O.releve).forEach(x=>{relever(x,REG.relevePV);n++});
  log(`<b>Danse des os</b> — ${Nn(u)} relève ${n} gobelin${n>1?'s':''} et se relie plus vite.`);if(V)F('banner')('Danse des os',1,'Phase 2 · ses gobelins se relèvent');F('sfx')('debuff')}
 if(ch)F('render')();
}
/* ---- étage 1 : le contremaître siffle ses mineurs ---- */
function veilleContre(G){
 const R=G.cav,u=G.units.find(x=>x.team===1&&!x.dead&&x.tpl.id==='cv_contre');if(!u||R.p2c||u.hp>=u.max*REG.contreP2)return;
 R.p2c=1;log(`<b>${Nn(u)} siffle ses mineurs !</b> Des renforts sortent des galeries.`);if(J('V'))F('banner')('Les mineurs arrivent',1,'Le contremaître appelle à l’aide');F('sfx')('debuff');
 renforts(['cv_gobelot','cv_archer']);F('render')();
}
/* surveille les mécaniques des boss (appelé après chaque affichage et au début de leurs tours) */
function veille(){
 const G=J('G');if(!G||G.kind!=='cav'||G.over||!G.cav)return;
 if(G.cav.bt==='osse')return veilleOsse(G);if(G.cav.bt==='contre')return veilleContre(G);
 const R=G.cav,u=roi(),Bb=REG.boss,V=J('V');if(!u)return;let ch=0;
 if(R.armure&&!vivant('cv_soufflet')){R.armure=0;R.tArm=u.cvT|0;ch=1;addEff(u,'defDown',Bb.sonne);pop(u,'ARMURE BRISÉE','debuff');log(`<b>L’armure de ${Nn(u)} se fend !</b> Il est à découvert (DÉF−).`);F('sfx')('crit');if(V){F('banner')('Armure brisée',0,'Mâchefer est à découvert');F('shake')(400)}}
 if(u.cvC>0){const d=u.cvH0-(u.hp+u.sh);if(d>=u.max*Bb.rupture){u.cvC=0;u.en=0;R.brises++;ch=1;addEff(u,'defDown',Bb.sonne);tmv(u,-50,true);pop(u,'GARDE BRISÉE','debuff');log(`<b>Garde brisée !</b> Le marteau de ${Nn(u)} retombe à vide : il est sonné (DÉF−, −50% de jauge).`);F('sfx')('crit');if(V){F('banner')('Garde brisée !',0,'Le marteau retombe à vide');F('flash')();F('shake')(500)}}}
 if(R.ph===1&&u.hp<u.max*Bb.p2){R.ph=2;ch=1;log('<b>Phase 2</b> — Mâchefer souffle dans son cor : la meute arrive.');if(V)F('banner')('Le roi appelle la meute',1,'Phase 2');F('sfx')('debuff');renforts(['cv_gobelot','cv_gobelot','cv_archer']);u.cvRf=u.cvT|0}
 if(R.ph===2&&u.hp<u.max*Bb.p3){R.ph=3;ch=1;u.atk*=Bb.fureur;pop(u,'FUREUR','debuff');log('<b>Phase 3</b> — Fureur du roi : il frappe plus fort et son marteau se lève plus vite.');if(V)F('banner')('Fureur du roi',1,'Phase 3');F('sfx')('debuff')}
 if(ch)F('render')();
}
/* la mine s'effondre / les âmes s'échappent : dégâts qui montent quand un boss fait traîner le combat ; vrai = plus personne en face */
function usure(u,dep,base,ajout,titre,txt){
 const p=base+ajout*(u.cvT-dep);G_().cav.rage=1;log(`<b>${titre} !</b> Tes dragons perdent ${pc(p)} % de leurs PV max.`);if(J('V')){F('banner')(titre,1,txt);F('shake')(600)}
 foes(u).forEach(x=>dmg(x,Math.max(1,Math.round(x.max*p)),false,'effondrement'));
 if(!foes(u).length){F('render')();F('later')(()=>F('endTurn')(u),600);return true}return false;
}
const G_=()=>J('G');
/* décision des adversaires de l'aventure (avant aiTurn) ; vrai = le tour est pris en charge */
function ia(u){
 const G=J('G');if(!G||G.kind!=='cav'||G.over)return false;{const K=KG(G);if(K)return K.ia(u)}if(!G.cav)return false;
 if(u.team===0)return E.iaJoueur?!!E.iaJoueur(u,{J,F,G}):false;
 veille();if(u.dead)return false;
 const id=u.tpl.id,R=G.cav,use=(k,t)=>{F('use')(k,t);return true},vs=F('targets')(u,'basic');
 const faible=()=>vs.slice().sort((a,b)=>a.hp-b.hp)[0],ratio=()=>vs.slice().sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
 if(!vs.length)return false;
 if(R.fuite&&id==='gobelin'){u.cvF=(u.cvF||0)+1;if(u.cvF>=REG.fuite){fuir(u);return true}return false}
 if(id==='cv_archer'){if(u.en>=100)return use('ult',faible());const mq=vs.find(x=>has(x,'defDown'));if(u.cd===0&&!mq)return use('special',faible());return use('basic',mq||faible())}
 if(id==='cv_brute'){if(!u.cvB&&u.cd===0)return use('special',u);return use(u.en>=100?'ult':'basic',ratio())}
 if(id==='cv_tambour'){if(u.en>=100&&(u.cvBt|0)>=REG.battements)return use('ult',u);return use('special',u)}
 if(id==='cv_chaman'){const c=candidatReleve(u);if(c){u.cvCible=c;return use('special',u)}if(u.en>=100)return use('ult',u);return use('basic',ratio())}
 if(id==='cv_soufflet'){if(u.cd===0&&(roi()||allies(u).some(a=>a.hp/a.max<.8)))return use('special',u);if(u.en>=100)return use('ult',ratio());return use('basic',ratio())}
 if(id==='cv_sapeur'){
  if(!u.cvM){u.cvM=REG.sapeur.meche-1;pop(u,'MÈCHE ALLUMÉE','debuff');log(`${Nn(u)} allume la mèche de son baril : <b>explosion dans ${u.cvM} de ses tours</b>.`)}
  else if(--u.cvM<=0){u.cvM=0;boum(u);F('render')();F('later')(()=>F('endTurn')(u),900);return true}
  if(u.en>=100)return use('ult',vs[0]);return use('basic',faible())}
 if(id==='cv_garde'){if(u.en>=100)return use('ult',vs[0]);if(u.cd===0)return use('special',ratio());return use('basic',ratio())}
 if(id==='cv_contre'){u.cvT=(u.cvT|0)+1;
  if(u.cvE){u.en=100;return use('ult',vs[0])}
  if(u.cvT%REG.contre.cycle===2){use('special',u);if(J('V'))setTimeout(()=>F('banner')('La paroi craque',1,'Éboulement à son prochain tour'),300);log(`${Nn(u)} frappe la paroi : <b>éboulement à son prochain tour !</b>`);return true}
  return use('basic',ratio())}
 if(id==='cv_ossegrise'){
  u.cvT=(u.cvT|0)+1;const O=REG.osse;
  if(u.cvT>=O.rage&&usure(u,O.rage,O.rageDeg,O.rageAjout,'Les âmes s’échappent','Le combat a trop duré'))return true;
  if(!lie()&&u.cvT>=R.relien){const x=lier(u);if(x){tourAnnonce(u,'LIEN DES ÂMES','Âme liée : '+x.tpl.name,`Abats-le : sinon elle ne prend que ${pc(O.part)} % des coups`);return true}}
  if(lie()&&u.cvT-R.tLien>=O.change&&lie().hp>lie().max*(O.tient||0)){const x=lier(u);if(x&&J('V'))F('banner')('Le lien change',1,'Âme liée : '+x.tpl.name)}
  if(u.en>=100)return use('ult',vs[0]);
  return use('basic',ratio())}
 if(id==='cv_roi'){
  u.cvT=(u.cvT|0)+1;const Bb=REG.boss;
  if(u.cvT>=Bb.rage&&usure(u,Bb.rage,Bb.rageDeg,Bb.rageAjout,'La mine s’effondre','Le combat a trop duré'))return true;
  if(u.cvC>0){u.cvC--;if(u.cvC===0){u.en=100;const pv=foes(u).find(x=>has(x,'taunt'));return use('ult',pv||faible())}
   u.en=50;log(`${Nn(u)} lève toujours son marteau : <b>il frappe au prochain tour !</b>`);tourAnnonce(u,'MARTEAU : 1 TOUR','Le marteau va tomber','Au prochain tour · brise sa garde ou provoque-le');return true}
  if(u.cvT>=Bb.tour1&&(u.cvT-Bb.tour1)%Bb.cycle===0){u.cvC=R.ph>=3?1:Bb.charge;u.cvH0=u.hp+u.sh;u.en=R.ph>=3?50:0;
   log(`${Nn(u)} lève le <b>Marteau de la Montagne</b> : il frappe dans ${u.cvC} tour${u.cvC>1?'s':''}. Inflige-lui ${pc(Bb.rupture)} % de ses PV pour briser sa garde, ou mets un dragon qui PROVOQUE.`);
   tourAnnonce(u,'MARTEAU LEVÉ','Marteau de la Montagne',`Frappe dans ${u.cvC} tour${u.cvC>1?'s':''} · inflige-lui ${pc(Bb.rupture)} % de ses PV ou provoque-le`);return true}
  if(R.ph>=2&&u.cvT-(u.cvRf|0)>=Bb.renfortTous&&nbVivants(['cv_gobelot','cv_archer'])<Bb.renfortMax){u.cvRf=u.cvT;return use('special',u)}
  return use('basic',ratio())}
 return false;
}
/* repères sur la fiche de vie (chips à côté des effets) */
function marques(u){
 const G=J('G');if(!G||G.kind!=='cav'||u.dead)return'';{const K=KG(G);if(K)return K.marques(u)}if(!G.cav)return'';
 if(J('V')&&u.m&&!u.m.cvDeco)deco(u.m,u.tpl.look);
 if(!G.cav.vq&&!G.over){G.cav.vq=1;setTimeout(()=>{const g=J('G');if(g&&g.cav){g.cav.vq=0;veille()}},0)}
 const id=u.tpl.id,R=G.cav,sh=F('SHORT')(),ch=(t,c,ti)=>`<span class="ef ${c} cv-m" title="${ti||''}">${t}</span>`;
 const li=R.lien&&R.lien===u.uid?ch(sh?'ÂME LIÉE':'ÂME LIÉE · ABATS-LE','debuff cv-urg','Tant qu’il vit, Ossegrise ne prend presque rien'):'';
 return li+marque1(u,id,R,sh,ch);
}
function marque1(u,id,R,sh,ch){
 if(id==='cv_archer')return couvert()?ch(sh?'COUVERT':`À COUVERT −${100-pc(REG.couvert)}%`,'buff','Tant qu’un petit gobelin ou une brute est debout'):ch(sh?'DÉCOUVERT':'À DÉCOUVERT','debuff');
 if(id==='cv_brute')return u.cvB?ch(sh?'BOUCLIER ▲':'BOUCLIER LEVÉ','buff','Frappe-la au tour suivant : elle se découvre'):ch(sh?'BOUCLIER ▼':'BOUCLIER BAISSÉ','debuff cv-ok');
 if(id==='cv_tambour')return ch(`BATTEMENT ${Math.min(u.cvBt|0,REG.battements)}/${REG.battements}`,(u.cvBt|0)>=REG.battements-1?'debuff cv-urg':'debuff');
 if(id==='cv_gobelot')return u.cvFr?ch('FRÉNÉSIE','debuff'):'';
 if(id==='cv_chaman')return candidatReleve(u)?ch(sh?'RELÈVE':'RELÈVE AU PROCHAIN TOUR','debuff cv-urg'):'';
 if(id==='cv_soufflet')return R.bt==='roi'?ch(sh?'FORGE':'NOURRIT L’ARMURE','debuff',`Tant qu’il vit, le Roi prend ${PA()} % de dégâts en moins`):ch(sh?'FORGE':'FORGE · SE SOIGNE','debuff',`Se soigne de ${pc(REG.soufRegen)} % à ses tours, de moins en moins (la forge refroidit en ${REG.soufTours} tours)`);
 if(id==='cv_sapeur'){const m=u.cvM|0;return m?ch(sh?`BARIL ${m}`:m===1?'BARIL : BOUM AU PROCHAIN TOUR':`BARIL : BOUM DANS ${m} TOURS`,m===1?'debuff cv-urg':'debuff','Abats-le avant : le baril est désamorcé'):ch(sh?'BARIL':'MÈCHE ÉTEINTE','debuff')}
 if(id==='cv_garde')return ch(sh?`VENG. ${u.cvV|0}/${REG.garde.max}`:`VENGEANCE ${u.cvV|0}/${REG.garde.max}`,(u.cvV|0)>=REG.garde.max?'debuff cv-urg':'debuff','Chaque gobelin qui tombe le rend plus fort');
 if(id==='gobelin'&&R.fuite)return ch(`FUITE ${u.cvF|0}/${REG.fuite}`,(u.cvF|0)>=REG.fuite-1?'debuff cv-urg':'debuff');
 if(id==='cv_contre'){if(u.cvE)return ch(sh?'ÉBOULEMENT !':'ÉBOULEMENT AU PROCHAIN TOUR','debuff cv-urg');const n=u.cvT|0,c=REG.contre.cycle,k=(((2-n)%c)+c)%c||c;return ch(sh?`PAROI ${k}`:k===1?'FRAPPE LA PAROI AU PROCHAIN TOUR':`FRAPPE LA PAROI DANS ${k} TOURS`,k===1?'debuff cv-urg':'debuff')}
 if(id==='cv_ossegrise'){const O=REG.osse,x=lie(),r=O.rage-(u.cvT|0);let h=x?ch(sh?`LIÉE −${100-pc(O.part)}%`:`ÂME LIÉE −${100-pc(O.part)}% · ${x.tpl.name.toUpperCase()}`,'buff','Abats le gobelin marqué ÂME LIÉE'):ch(sh?'À DÉCOUVERT':'ÂME BRISÉE · À DÉCOUVERT','debuff cv-ok','Frappe-la maintenant');
  if(R.ph===2&&!sh)h+=ch('DANSE DES OS','debuff');if(R.rage)h+=ch(sh?'ÂMES':'LES ÂMES S’ÉCHAPPENT','debuff cv-urg');else if(r<=4)h+=ch(sh?`USURE ${r}`:`LES ÂMES S’ÉCHAPPENT DANS ${r}`,r<=2?'debuff cv-urg':'debuff');return h}
 if(id==='cv_roi'){const Bb=REG.boss,r=Bb.rage-(u.cvT|0),ns=nbVivants(['cv_soufflet']);let h='';
  if(u.cvC>0){const d=Math.max(0,u.cvH0-(u.hp+u.sh)),p=Math.min(100,Math.round(d/u.max*100));h+=ch(sh?`MARTEAU ${u.cvC} · ${p}/${pc(Bb.rupture)}%`:`MARTEAU DANS ${u.cvC} · GARDE ${p}/${pc(Bb.rupture)}%`,'debuff cv-urg','Inflige-lui assez de dégâts avant qu’il frappe, ou provoque-le')}
  else if(R.armure)h+=ch(sh?`ARMURE −${PA()}%`:`ARMURE −${PA()}% · ${ns} SOUFFLEUR${ns>1?'S':''}`,'buff','Elle renvoie aussi les coups. Abats les souffleurs de forge pour la briser');
  else if(!sh||R.ph===3)h+=ch(sh?'FUREUR':'PHASE '+R.ph+(R.ph===3?' · FUREUR':''),'debuff');
  if(R.rage)h+=ch(sh?'EFFONDREMENT':'LA MINE S’EFFONDRE','debuff cv-urg');else if(r<=4)h+=ch(sh?`EFFONDR. ${r}`:`EFFONDREMENT DANS ${r}`,r<=2?'debuff cv-urg':'debuff');
  return h}
 return'';
}
/* conseil après une défaite */
function conseil(G){
 const R=G.cav||{},e=RENC[R.i]||RENC[0];
 if(e.boss==='osse'){
  if(!R.brises)return`Regarde le gobelin marqué ÂME LIÉE et abats-le en priorité (attaques ciblées, pas l’Auto) : tant qu’il vit, Ossegrise ne prend que ${pc(REG.osse.part)} % des coups.`;
  if(R.rage)return'Le combat a trop duré : garde tes ultimes pour les moments où son âme est brisée (DÉF−), et frappe-la fort à ce moment-là.';
  return`Quand son âme est brisée, elle ne se relie que ${REG.osse.relien} tours plus tard : c’est le moment de la frapper avec tes ultimes. Sous ${pc(REG.osse.p2)} %, garde une attaque de zone pour les gobelins relevés.`}
 if(e.boss!=='roi')return e.conseil;
 if(R.armure)return`Abats les deux souffleurs de forge d’abord, un par un : tant qu’ils vivent, l’armure du Roi absorbe ${PA()} % des coups et te renvoie les dégâts.`;
 if(R.coups>0)return`Quand le Roi lève son marteau, frappe-le fort pendant qu’il charge (${pc(REG.boss.rupture)} % de ses PV brisent sa garde) ou mets devant un dragon qui PROVOQUE.`;
 if(R.rage)return'Le combat a trop duré et la mine s’est effondrée : garde tes ultimes pour quand sa garde est brisée (DÉF−).';
 return'Garde tes ultimes pour quand sa garde est brisée (DÉF−), et abats les renforts qui l’assistent.';
}
/* fin d'un combat de l'aventure (appelé par finish2 ; le gain est ajouté ici, une seule fois) */
function fin(win){
 {const K=KG(J('G'));if(K)return K.fin(win)}
 const G=J('G'),SV=J('SV'),c=prog(),R=G.cav||{i:G.cavI},i=R.i;
 if(!win){c.d=(c.d|0)+1;G.rew={lost:true};E.pend={win:false,i,conseil:conseil(G)};F('save')();return}
 const first=i>=(c.n|0),L=R.L||niv(i),r=REG.rec(i,L,first),rw={cav:1,i,first,gold:r.gold,gems:r.gems,steel:r.steel,gear:window.Rangs?F('modTire')(RENC[i].boss?'cavB':'cav',first,r.tier):F('rollGear')(r.tier),chest:r.chest&&J('CH')[r.chest]?r.chest:r.chest?'or':null};
 if(R.fuite){const pris=G.units.filter(x=>x.team===1&&x.tpl.id==='gobelin'&&x.dead&&!x.fled).length,b=pris*REG.voleurOr[first?0:1];rw.gold+=b;rw.vol={pris,fuis:R.fuis|0,b}}
 if(RENC[i].boss&&first){const pr=REG.prime[ET(i)]||{};rw.gold+=pr.gold|0;rw.gems+=pr.gems|0;rw.prime=pr}
 SV.gold+=rw.gold;SV.gems+=rw.gems;SV.steel+=rw.steel;if(rw.chest)SV.chests[rw.chest]=(SV.chests[rw.chest]|0)+1;
 c.v=(c.v|0)+1;if(first)c.n=i+1;if(RENC[i].boss)F('qct')('boss');
 G.rew=rw;F('save')();E.pend={win:true,i,first,rew:rw};
}
const modTx=(k,f)=>{let T=null;try{T=window.Rangs&&Rangs.modtx?Rangs.modtx():null}catch(e){}const t=T&&T[k],p=t?t[f?0:1]:0;return p>=100?' · 1 module':p?` · module (${p} %)`:''};
const lootTxt=r=>r?`+${r.gold} or · +${r.gems} gemme${r.gems>1?'s':''} · +${r.steel} acier${r.chest?' · '+J('CH')[r.chest].n.toLowerCase():''}${r.gear?' · 1 module':''}`:'';
const HIST={contre:'Pioche-Dure s’effondre entre ses rails. Par une galerie latérale arrive un courant d’air salé : la mer n’est pas loin. Plus bas, un puits noyé descend vers l’étage 2.',
 osse:'Les fils verts se rompent et Ossegrise tombe en poussière d’os. Derrière son trône de crânes, un escalier de fer descend vers la cité de Mâchefer.',
 roi:'Mâchefer s’effondre sur son trône de ferraille. La mine de fer noir est fermée : plus aucune chaîne à dragons n’en sortira.'};
/* boîte de fin (reprise ensuite par l'écran de gains animé) */
function finBox(){
 {const K=KG(J('G'));if(K)return K.finBox()}
 const G=J('G'),r=G.rew||{},i=G.cav?G.cav.i:G.cavI,e=RENC[i],curLt=F('curLt'),V=J('V');
 if(r.lost)return`<div class="endbox t1"><h2>Défaite</h2><p><b>Conseil :</b> ${E.pend&&E.pend.conseil||conseil(G)}${ETAGES[ET(i)].plus?` À cet étage, vise le niveau ${ETAGES[ET(i)].conseil} avec ${ETAGES[ET(i)].plus}.`:''}</p><div class="rowb"><button class="btn big" data-x="cav:f:${i}">Réessayer</button><button class="btn ghost" data-go="cav">Caverne</button><button class="btn ghost" data-go="dragons">Mes dragons</button></div></div>`;
 const CH=J('CH'),st=[];
 if(r.vol)st.push(`<p class="story">${r.vol.pris} voleur${r.vol.pris>1?'s':''} abattu${r.vol.pris>1?'s':''}${r.vol.fuis?`, ${r.vol.fuis} enfui${r.vol.fuis>1?'s':''}`:''} : +${r.vol.b} or de trésor.</p>`);
 if(e.boss&&r.first)st.push(`<p class="story">${HIST[e.boss]}</p>`);
 if(r.prime)st.push(`<p class="story"><b>Étage ${ET(i)+1} terminé</b> : prime de +${r.prime.gold} or et +${r.prime.gems} gemmes (comptées dans le butin).</p>`);
 const lab=e.boss&&r.first?(ET(i)===0?'Vers la galerie de la mer':ET(i)===1?'Descendre à l’étage 3':'Retour à la caverne'):r.first?'Continuer l’aventure':'Retour à la caverne';
 const nx=`<button class="btn big" data-go="cav">${r.first&&i===BOSSI[0]?'Sortir de la caverne':r.first&&i+1<NR?'Niveau suivant':lab}</button>`;
 return`<div class="endbox t0"><h2>${e.t}</h2>${st.join('')}<div class="loot">${curLt(r.gold,'','or')}${curLt(r.gems,'gm','gemmes',.12)}${r.chest?`<div class="lt new" style="animation-delay:.2s"><span class="chest sm" style="--c:${CH[r.chest].c}"><i></i></span><span><b>${CH[r.chest].n}</b></span></div>`:''}${curLt(r.steel,'st','acier',.25)}${F('gearLt')(r.gear,.3)}</div><div class="rowb">${nx}</div></div>`;
}
/* l'écran de gains écrit « Épreuve · mission 1 » pour les sortes qu'il ne connaît pas : on corrige le sous-titre */
function butin(h,G){
 if(!G||G.kind!=='cav'||typeof h!=='string')return h;{const K=KG(G);if(K)return K.butin(h,G)}const i=G.cav?G.cav.i:G.cavI,r=G.rew||{};
 return h.replace(/Épreuve · mission \d+/,`La Caverne des gobelins · étage ${ET(i)+1} · ${RENC[i].boss?'boss':'rencontre '+(LO(i)+1)+' / '+NE}`).replace('<span class="bt-badge">Première réussite</span>',r.first?'<span class="bt-badge">Première victoire</span>':'');
}

/* ====================== habillage des modèles : oreilles, arc, tambour, couronne, marteau, pioche ====================== */
function deco(m,L){
 if(!m||m.cvDeco||!L||!window.THREE)return;m.cvDeco=1;if(m.titanGlb){if(m.b3tmp)deco(m.b3tmp,L);return}const T=THREE;
 const mat=(c,o)=>{const x=new T.MeshStandardMaterial(Object.assign({color:c,roughness:.75},o||{}));x.userData.e=x.emissive.clone();m.mats.push(x);return x};
 const add=(par,g,mt,x,y,z,rx=0,ry=0,rz=0)=>{const o=new T.Mesh(g,mt);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=true;par.add(o);return o};
 try{
  if(L.cvEar&&m.head){const sk=mat(L.skin||'#7a9a3a');[-1,1].forEach(s=>add(m.head,new T.ConeGeometry(.07,.36,5),sk,s*.21,.05,-.02,-.25,0,-s*1.3))}
  const bi=m.body&&m.body.children[0];
  if(L.cvArc&&m.armL){const w=mat('#6a4a2a'),g=new T.TorusGeometry(.55,.03,5,18,Math.PI);add(m.armL.k,g,w,0,-.45,.12,0,Math.PI/2,Math.PI/2);add(m.armL.k,new T.CylinderGeometry(.008,.008,1.1,4),mat('#e8e0c8'),0,-.45,.12);
   if(bi){add(bi,new T.CylinderGeometry(.12,.1,.6,8),mat('#5a3a22'),.12,1.75,-.28,.3,0,-.3)}}
  if(L.cvDrum&&bi){add(bi,new T.CylinderGeometry(.34,.34,.34,14),mat('#9a2a1a'),0,1.28,.38,Math.PI/2);add(bi,new T.CylinderGeometry(.35,.35,.04,14),mat('#e8d8b0'),0,1.28,.56,Math.PI/2)}
  if(L.cvCouronne&&m.head){const g=mat('#e0b040',{metalness:.8,roughness:.3,emissive:'#3a2a04'});add(m.head,new T.CylinderGeometry(.21,.23,.1,10),g,0,.27,0);for(let k=0;k<5;k++){const a=k/5*Math.PI*2;add(m.head,new T.ConeGeometry(.045,.16,4),g,Math.sin(a)*.2,.38,Math.cos(a)*.2)}}
  if(L.cvMarteau&&m.armR){const fe=mat('#2a2628',{metalness:.7,roughness:.4}),fo=mat('#ff6a1a',{emissive:'#ff5a10',emissiveIntensity:1.4});add(m.armR.k,new T.CylinderGeometry(.035,.04,1.2,6),mat('#4a3020'),0,-.5,.42,Math.PI/2);add(m.armR.k,new T.BoxGeometry(.42,.3,.3),fe,0,-.5,1.0);add(m.armR.k,new T.BoxGeometry(.44,.06,.32),fo,0,-.5,1.0)}
  if(L.cvPioche&&m.armR){add(m.armR.k,new T.CylinderGeometry(.035,.04,1.3,6),mat('#5a3a22'),0,-.45,.45,Math.PI/2);const fe=mat('#8a8a90',{metalness:.7,roughness:.35});[-1,1].forEach(s=>add(m.armR.k,new T.ConeGeometry(.06,.55,5),fe,s*.25,-.45,1.08,0,0,-s*1.35))}
  if(L.cvSouf&&bi){add(bi,new T.BoxGeometry(.5,.55,.22),mat('#6a4428'),0,1.55,-.36);add(bi,new T.SphereGeometry(.1,8,6),mat('#ff7a1a',{emissive:'#ff5a10',emissiveIntensity:1.2}),0,1.15,.33)}
  if(L.cvBaril&&bi){const bo=mat('#6a4428');add(bi,new T.CylinderGeometry(.22,.22,.42,10),bo,0,1.45,-.36,Math.PI/2);[-.12,.12].forEach(z=>add(bi,new T.CylinderGeometry(.23,.23,.04,10),mat('#3a3640',{metalness:.6}),0,1.45,-.36+z,Math.PI/2));add(bi,new T.SphereGeometry(.06,6,5),mat('#ffd08a',{emissive:'#ff8a10',emissiveIntensity:1.6}),0,1.72,-.36)}
  if(L.cvOs&&bi){const os=mat('#e8e0c8');[-.12,0,.12].forEach((x,k)=>add(bi,new T.SphereGeometry(.07,7,5),os,x,1.72-Math.abs(x)*.6,.3))}
 }catch(e){console.warn('Caverne (habillage) :',e)}
}

/* ====================== v254 : les 11 gobelins ont de vrais modèles 3D ======================
   Fichiers : models/ennemis_aaa/hist_cv_<nom>.glb (un par gobelin, hauteur du corps = 3 unités, face vers +Z).
   Le jeu ne connaît pas les identifiants cv_* dans ses deux listes d'ennemis 3D (B3ENN dans index.html, et celle de
   creatures_boss_3d.js). Plutôt que de toucher à ces deux fichiers : 1) la liste B3ENN apprend ici à dire oui aux cv_* de M3 ;
   2) Boss3D.build reçoit un nom d'emprunt « hist_cv_… », qu'il sait déjà aller chercher dans models/ennemis_aaa/.
   Tout le reste est le circuit normal des ennemis 3D : chargement à la demande (b3One), figurine provisoire le temps du
   téléchargement (b3Tmp / b3Chk), portrait refait depuis le modèle (b3Pic). Si le fichier manque, la figurine en blocs reste.
   M3 : h = hauteur en combat (mètres, sommet du crâne) pour un multiplicateur de 1 (les « Nuée » sont à ×0,74, les
   « Champion » à ×1,18, les boss à ×1,25 / 1,3 / 1,45) ; r = rayon de l'anneau au sol.
   L'anneau rouge de la cible (T3.tring, dessiné par index.html) ne descend jamais sous 4 m de large : anneauCible() le
   ramène à la taille du gobelin visé (m.cvAn), sans rien changer pour les autres ennemis.
   Pièces articulées (noms des nœuds du .glb) : tete, brasD, brasG, jambeD > tibiaD, jambeG > tibiaG, cape ; repères p_sn
   (départ des projectiles) et p_main (bout de l'arme). Le reste (corps) ne bouge qu'avec le corps entier. */
const M3={
 cv_gobelot:{h:2.5,r:.9},cv_archer:{h:2.35,r:.85},cv_brute:{h:2.45,r:1.2},cv_tambour:{h:2.2,r:.9},cv_chaman:{h:2.3,r:.85},
 cv_soufflet:{h:2.3,r:.9},cv_contre:{h:2.45,r:1.1},cv_roi:{h:2.75,r:1.3},cv_sapeur:{h:2.15,r:.8},cv_garde:{h:2.35,r:1},cv_ossegrise:{h:2.5,r:1.05}};
function monte3D(m,cl){
 if(m.cv3)return;m.cv3=1;const N=n=>cl.getObjectByName(n);const cvRef={},snRef=N('p_sn'),mainRef=N('p_main');GPIECES.forEach(n=>{const x=N(n);if(x)cvRef[n]=x});
 const prend=(n,g)=>{const o=N(n);if(o&&g){g.position.copy(o.position);o.position.set(0,0,0);g.add(o)}};
 prend('brasD',m.armR);prend('brasG',m.armL);prend('jambeD',m.legR);prend('jambeG',m.legL);
 if(m.kn){const tG=N('tibiaG'),tD=N('tibiaD');if(tG)m.kn[2]=tG;if(tD)m.kn[3]=tD}
 if(m.nsg&&m.nsg[0]){const o=N('tete');if(o){m.nsg[0].position.copy(o.position);o.position.set(0,0,0);(m.nsg[1]||m.nsg[0]).add(o)}}
 if(m.tsg&&m.tsg[0])prend('cape',m.tsg[0]);
 /* ne jamais retirer un enfant direct du squelette (bi) : b3Chk compte ses enfants pour savoir si le modèle est monté */
 if(snRef)m.sn=snRef;
 m.handR=mainRef||m.sn||m.handR;
 try{noeudsGeste(m,cvRef)}catch(e){console.warn('Caverne (gestes) :',e)}
}
function anneauCible(){
 if(anneauCible.ok)return;let T3=null;try{T3=J('T3')}catch(e){}
 const tr=T3&&T3.tring;if(!tr||!tr.scale)return;anneauCible.ok=1;
 const sc=tr.scale,s0=sc.setScalar;
 sc.setScalar=function(s){
  let k=1;try{const G=J('G'),a=G&&G.active,tu=a&&G.tg&&G.units?G.units.find(x=>x.uid===G.tg[a.team]):null,m=tu&&tu.m;if(m&&m.cvAn)k=m.cvAn/Math.max(1,m.size/.95)}catch(e){}
  return s0.call(this,s*k)};
}
/* écran de la Caverne : les modèles de la rencontre affichée se chargent tout de suite (b3One ne charge chacun qu'une fois) ;
   le jeu refait alors leurs portraits, et le combat démarre sans figurine provisoire */
function precharge(ids){
 try{if(!window.Boss3D||!Boss3D.cv3)return;const pre=J('b3Pre'),byId=F('byId');
  ids.forEach(id=>{if(Object.prototype.hasOwnProperty.call(M3,id)){const t=byId(id);if(t)pre('enn',t)}})}catch(e){}
}
function vrais3D(){
 if(!window.Boss3D||!window.THREE||Boss3D.cv3)return;
 try{const re=J('B3ENN');if(!re||typeof re.test!=='function')return;
  if(!re.test('cv_gobelot')){const t0=re.test;re.test=function(s){return Object.prototype.hasOwnProperty.call(M3,s)||t0.call(this,s)}}
 }catch(e){return}
 const b0=Boss3D.build;Boss3D.cv3=1;
 Boss3D.build=function(L,team,mul=1,c=null){
  const d=c&&Object.prototype.hasOwnProperty.call(M3,c.id)?M3[c.id]:null;if(!d)return b0.apply(this,arguments);
  let m=null;try{m=b0.call(this,Object.assign({},L,{size:d.h/3}),team,mul,{id:'hist_'+c.id})}catch(e){m=null}
  const bi=m&&m.titanGlb&&m.ch&&m.ch.parent;if(!bi)return m;
  try{m.base.geometry.dispose();m.base.geometry=new THREE.RingGeometry(d.r,d.r*1.085,48)}catch(e){}
  m.cvAn=Math.max(.5,d.r*mul*.7);anneauCible();
  const mesh=o=>{let ok=false;o.traverse(x=>{if(x.isMesh)ok=true});return ok};
  if(m.mats&&m.mats.length){const cl=bi.children[bi.children.length-1];try{if(cl&&mesh(cl))monte3D(m,cl)}catch(e){console.warn('Caverne (modèle 3D) :',e)}}
  else{const add0=bi.add;bi.add=function(o){add0.apply(this,arguments);if(o&&o.isObject3D&&!m.cv3&&mesh(o)){delete bi.add;try{monte3D(m,o)}catch(e){console.warn('Caverne (modèle 3D) :',e)}}return this}}
  return m};
}

/* ====================== m3d : gestes des gobelins ======================
   Les animations du jeu (pose, gait, hurtAnim, deathAnim dans index.html) ne bougent que les groupes du squelette
   (m.armR, m.armL, m.body, m.inner…). Ici on ajoute, juste avant chaque image, un petit mouvement PROPRE à chaque gobelin sur
   les pièces du modèle (brasD, brasG, tete, arc, fleche, cape… : voir monte3D). On ne touche à rien d'autre :
   - aucune règle ni durée : tout est lu sur ce que le jeu fait déjà (m.body.rotation.x = élan d'attaque, G.active / ANIMQ = qui attaque,
     m.inner.rotation.x = coup reçu, u.dead) ;
   - une pièce qui n'existe pas (ancien modèle) est ignorée ; si une erreur survient le geste s'arrête pour ce gobelin. */
const GPIECES=['brasD','brasG','tete','arc','fleche','baton','bombe','cape'];
const cl01=v=>v<0?0:v>1?1:v;
function noeudsGeste(m,ref){
 const o={};for(const n in ref){const x=ref[n];o[n]={x,p:x.position.clone()}}m.cvN=o;m.cvS={t0:0,tEnd:-9,tStr:-9,lo:0,on:0,k:'',ph:Math.random()*6,w:0,lg:null};
 installeGeste();
}
let geste_ok=0;
function installeGeste(){
 if(geste_ok)return;let T3=null;try{T3=J('T3')}catch(e){}
 const rd=T3&&T3.renderer;if(!rd||!rd.render)return;geste_ok=1;
 const r0=rd.render;
 rd.render=function(){try{animeGobelins()}catch(e){if(!animeGobelins.err){animeGobelins.err=1;console.warn('Caverne (gestes) :',e)}}return r0.apply(this,arguments)};
}
/* pose une pièce : r = rotation (rad), p = décalage (unités du modèle) */
function P3(N,n,rx,ry,rz,px,py,pz,hide){const e=N[n];if(!e)return;const x=e.x;x.visible=!(hide>.5);x.rotation.set(rx||0,ry||0,rz||0);x.position.set(e.p.x+(px||0),e.p.y+(py||0),e.p.z+(pz||0))}
const GATK={},GIDLE={};
function mixe(a,b,w){const o={};for(const n in a)o[n]=a[n];for(const n in b){const A=o[n]||[0,0,0,0,0,0,0],B=b[n];o[n]=[0,0,0,0,0,0,0].map((_,i)=>(A[i]||0)+((B[i]||0)-(A[i]||0))*w)}
 for(const n in a)if(!b[n]){const A=a[n];o[n]=A.map(v=>(v||0)*(1-w))}return o}
function animeGobelins(){
 let st;try{st=J('[G,typeof ANIMQ==="string"?ANIMQ:"",typeof ts==="number"?ts:1]')}catch(e){return}
 const G=st[0],AQ=st[1],TS=st[2]>0?st[2]:1;if(!G||!G.units||G.kind==null)return;
 const now=performance.now()/1000,test=window.__cvT;
 G.units.forEach(u=>{
  const m=u&&u.m;if(!m||!m.cvN||!m.cv3)return;const s=m.cvS,N=m.cvN,id=u.tpl&&u.tpl.id;
  if(u.dead){if(!s.rip){s.rip=1;for(const n in N)P3(N,n)}return}s.rip=0;
  if(test&&test[id]){const T=test[id];for(const n in N){const a=T[n]||[];P3(N,n,a[0],a[1],a[2],a[3],a[4],a[5],a[6])}if(T.ry!=null)m.outer.rotation.y=T.ry;return}
  if(window.__cvG&&window.__cvG[id]){const gg=Object.assign({t:now+s.ph,tp:0,dW:0,dT:0,dC:0,r:0,strike:0,ft:0,ty:'',k:'basic',on:true},window.__cvG[id]);const o=(window.__cvG[id].idle?GIDLE[id](gg,m):{});const q=GATK[id]?GATK[id](gg,m):{};const out=window.__cvG[id].idle?o:q;for(const n in N){const a=out[n]||[];P3(N,n,a[0],a[1],a[2],a[3],a[4],a[5],a[6])}if(gg.ry!=null)m.outer.rotation.y=gg.ry;return}
  const on=!!(G.busy&&G.active===u&&AQ.indexOf(id+'.')===0),bx=m.body.rotation.x,dt=Math.min(.1,Math.max(.001,now-(s.tl||now)));s.tl=now;s.gt=(s.gt||0)+dt*TS;const gn=s.gt;
  if(on&&!s.on){s.t0=gn;s.lo=0;s.tStr=-9;s.k=AQ.slice(id.length+1)}
  if(!on&&s.on)s.tEnd=gn;
  s.on=on;
  if(on)s.lo=Math.min(s.lo,bx);
  const wind=on?cl01(-bx/.3):0,strike=on&&s.lo<-.08?cl01((bx-s.lo)/.55):0,dW=wind*(1-strike);
  if(strike>=.99&&s.tStr<0)s.tStr=gn;
  const ab=u.tpl&&u.tpl[s.k],g={ty:(ab&&ab.a&&ab.a[0])||'',t:now+s.ph,on,k:s.k,tp:gn-s.t0,wind,strike,dW,dT:cl01((gn-s.t0)/.3)*(1-strike),dC:cl01((gn-s.t0)/.35),r:strike*(s.tStr>0?cl01(1-(gn-s.tStr)/.55):1),ft:s.tStr>0?cl01(1-(gn-s.tStr)/.55):0,
   ra:m.armR.rotation.x,la:m.armL.rotation.x,bx,fly:!!m.fly,hu:cl01(-m.inner.rotation.x/.22)};
  if(on)s.lg=g;
  s.w+=((on?1:0)-s.w)*Math.min(1,dt*TS*(on?14:6));if(s.w<.002)s.w=0;
  const idle=GIDLE[id]?GIDLE[id](g,m):{},atk=s.w>0&&GATK[id]&&s.lg?GATK[id](on?g:s.lg,m,on):null;
  let out=atk?mixe(idle,atk,s.w):idle;
  if(g.hu>.01){out=mixe(out,{brasD:[-.9,0,.4],brasG:[-.9,0,-.4],tete:[-.35,0,0]},g.hu*.8)}
  for(const n in N){const a=out[n]||[];P3(N,n,a[0],a[1],a[2],a[3],a[4],a[5],a[6])}
 })
}

/* Archer : au repos le poids passe d'un pied à l'autre et l'arc se balance ; il lève l'arc, bande, lâche la corde (la flèche part avec). */
GIDLE.cv_archer=g=>({brasG:[Math.sin(g.t*1.1)*.035,0,Math.sin(g.t*.8)*.03],arc:[0,0,Math.sin(g.t*.7)*.03],brasD:[Math.sin(g.t*1.3+1)*.03,0,0],tete:[0,Math.sin(g.t*.6)*.18,0]});
GATK.cv_archer=g=>{
 if(g.ty==='storm'){const d=g.dC;return {brasG:[-1.5*d,0,-.15*d],arc:[1.35*d,0,0],brasD:[-2.1*d+Math.sin(g.tp*16)*.12*d,-.5*d,0],fleche:[1.9*d,0,0],tete:[-.35*d,0,0]}}
 const d=g.dT,r=g.r,x=d+r*.6;
 return {brasG:[-.7*x,0,0],arc:[.7*x,0,0],brasD:[-1.3*d+.5*r,-.9*d,0],fleche:[1.3*d,0,0,0,0,0,g.strike>.5?1:0],tete:[.05,-.3*d,0]};
};

/* Brute à bouclier : lourde au repos ; le coup de bouclier pousse le bouclier en avant pendant que la masse se lève ; tête rentrée dans les épaules. */
GIDLE.cv_brute=g=>({brasG:[Math.sin(g.t*1.2)*.04,0,-.03*Math.sin(g.t*.8)],brasD:[Math.sin(g.t*1.2+.5)*.03,0,0],tete:[.06+Math.sin(g.t*.5)*.04,Math.sin(g.t*.4)*.2,0]});
GATK.cv_brute=g=>{
 if(g.ty==='charge'){const d=g.dW,r=g.r;return {brasG:[.45*d-.9*r,0,0,0,0,.3*r],brasD:[-1.4*d+.5*r,0,.1*d],tete:[.2*d-.1*r,0,0]}}
 if(g.ty==='aura'){const d=g.dC;return {brasG:[-.25*d,0,-.25*d],brasD:[0,0,.35*d],tete:[.18*d,0,0]}}
 const d=g.dW,r=g.r;return {tete:[-.25*d+.4*r,0,0],brasG:[0,0,-.2*d],brasD:[0,0,.2*d]};
};

/* Chaman des os : le bâton (pièce à part) se balance au repos, la tête tourne ; il le pointe vers sa cible (Os maudit),
   ou lève les deux bras, bâton à la verticale, tête en arrière (Relève, Danse des os). */
GIDLE.cv_chaman=g=>({brasD:[Math.sin(g.t*.9)*.05,0,.04*Math.sin(g.t*1.2)],baton:[.05*Math.sin(g.t*.7),0,.04*Math.sin(g.t*.9)],brasG:[Math.sin(g.t*1.1+1)*.04,0,0],tete:[Math.sin(g.t*.8)*.06,Math.sin(g.t*.5)*.3,Math.sin(g.t*.6)*.08]});
GATK.cv_chaman=g=>{
 if(g.ty==='proj'){const d=g.dT,r=g.r;return {brasD:[-.5*d-1.15*r,0,.15*d],baton:[.5*d,0,-.15*d],brasG:[-.5*(d+r),0,0],tete:[-.15*d+.1*r,0,0]}}
 const d=g.dC,s=g.ty==='bless'?Math.sin(g.tp*6)*.35*d:0,v=Math.sin(g.tp*18)*.05*d;
 return {brasD:[-1.9*d+s*.5,0,.25*d+s,0,0,0],baton:[1.9*d-s*.5,0,-.25*d-s+v],brasG:[-1.9*d-s*.5,0,-.25*d-s],tete:[-.4*d,s*.4,0]};
};

/* Contremaître Pioche-Dure : la main du fouet s'agite au repos ; il lève la pioche à deux pas avant de l'abattre, le fouet claque. */
GIDLE.cv_contre=g=>({brasG:[Math.sin(g.t*1.7)*.05,0,-.03+Math.sin(g.t*2.3)*.05],brasD:[Math.sin(g.t*1.0)*.03,0,0],tete:[.04,Math.sin(g.t*.5)*.2,0]});
GATK.cv_contre=g=>{
 if(g.ty==='charge'){const d=g.dW,r=g.r;return {brasD:[-1.6*d+.6*r,0,.1*d],brasG:[.7*d-1.0*r,0,-.3*r],tete:[-.2*d+.25*r,0,0]}}
 if(g.ty==='aura'){const d=g.dC,u=Math.max(0,Math.sin(g.tp*10))*.3*d;return {brasD:[-.4*d+u,0,.2*d],brasG:[-.3*d,0,-.3*d],tete:[.15*d,0,0]}}
 const d=g.dW,r=g.r;return {tete:[-.3*d+.4*r,0,0],brasG:[-.5*d+.9*r,0,-.2*d]};
};

/* Garde royal : au port d'arme, la tête tourne lentement ; la hallebarde est ramenée en arrière puis lancée droit devant (le manche pointe vers la cible). */
GIDLE.cv_garde=g=>({brasD:[Math.sin(g.t*.7)*.02,0,0],brasG:[Math.sin(g.t*.9+1)*.02,0,0],tete:[0,Math.sin(g.t*.4)*.12,0]});
GATK.cv_garde=g=>{
 if(g.ty==='quake'){const d=g.dW,r=g.r;return {brasD:[-.3*d+.5*r,0,.1*d],brasG:[-.2*d,0,0],tete:[-.2*d+.35*r,0,0]}}
 const d=g.dW,r=g.r;return {brasD:[.45*d-1.5*r,0,.1*d,0,0,.15*r],brasG:[-.3*r,0,0],tete:[.1*d,0,0]};
};

/* Gobelin de meute : nerveux au repos (mains et tête qui s'agitent), coups de dague des deux mains, bond du coup final. */
GIDLE.cv_gobelot=g=>({brasD:[Math.sin(g.t*3.1)*.12,0,.05+Math.sin(g.t*2.2)*.05],brasG:[Math.sin(g.t*2.7+1)*.12,0,-.05-Math.sin(g.t*2.0)*.05],tete:[Math.sin(g.t*3.3)*.05,Math.sin(g.t*1.9)*.3,Math.sin(g.t*2.3)*.07]});
GATK.cv_gobelot=g=>{
 if(g.ty==='meteor'){const u=cl01((g.tp-.75)/.2),d=g.dC*(1-u);return {brasD:[-2.5*d-.4*u,0,.25*d],brasG:[-2.5*d-.4*u,0,-.25*d],tete:[-.3*d+.35*u,0,0]}}
 if(g.ty==='charge'){const d=g.dW,r=g.r;return {brasD:[.9*d-1.5*r,0,.3*d],brasG:[.9*d-1.5*r,0,-.3*d],tete:[.3*d-.2*r,0,0]}}
 const d=g.dW,r=g.r;return {brasG:[-1.5*(d*.7+r*.6),0,-.2*(d+r)],tete:[-.15*d+.25*r,0,0]};
};

/* Ossegrise : balancement lent et inquiétant (bâton, tête, cape) ; elle pointe son bâton (Os maudit), lève les bras (Lien des âmes),
   écarte les bras et rejette la tête en arrière pour le cri. */
GIDLE.cv_ossegrise=g=>({brasD:[Math.sin(g.t*.7)*.04,0,0],baton:[.05*Math.sin(g.t*.5),0,.04*Math.sin(g.t*.8)],brasG:[Math.sin(g.t*.9+1)*.04,0,0],tete:[Math.sin(g.t*.5)*.08,Math.sin(g.t*.4)*.25,Math.sin(g.t*.55)*.07],cape:[.04+Math.sin(g.t*.8)*.06,0,Math.sin(g.t*.6)*.04]});
GATK.cv_ossegrise=g=>{
 if(g.ty==='proj'){const d=g.dT,r=g.r;return {brasD:[-.5*d-1.15*r,0,.15*d],baton:[.5*d,0,-.15*d],brasG:[-.4*(d+r),0,0],tete:[-.15*d+.1*r,0,0]}}
 if(g.ty==='bloom'){const d=g.dC,v=Math.sin(g.tp*14)*.04*d;return {brasD:[-1.9*d,0,.3*d],baton:[1.9*d,0,-.3*d+v],brasG:[-1.9*d,0,-.3*d],tete:[-.4*d,0,0],cape:[.3*d,0,0]}}
 const d=g.dC,v=Math.sin(g.tp*20)*.05*d;return {brasD:[-.6*d,0,1.0*d],baton:[.6*d,0,-1.0*d+v],brasG:[-.6*d,0,-1.0*d],tete:[-.5*d,0,0],cape:[.7*d,0,0]};
};

/* Mâchefer, roi des gobelins : respiration lourde, cape qui flotte, le marteau se lève très haut avant l'écrasement ; il souffle dans son cor (tête en arrière). */
GIDLE.cv_roi=g=>({brasD:[Math.sin(g.t*.9)*.03,0,.03],brasG:[Math.sin(g.t*.9+.5)*.03,0,0],tete:[.03+Math.sin(g.t*.45)*.04,Math.sin(g.t*.35)*.2,0],cape:[.06+Math.sin(g.t*.8)*.05,Math.sin(g.t*.6)*.04,0]});
GATK.cv_roi=g=>{
 if(g.ty==='aura'){const d=g.dC,v=Math.sin(g.tp*9)*.06*d;return {tete:[-.4*d+v,0,0],brasG:[-.5*d,0,-.2*d],brasD:[0,0,.3*d],cape:[.4*d,0,0]}}
 const d=g.dW,r=g.r,q=g.ty==='quake'?1.3:1;return {brasD:[-1.7*d*q+.9*r,0,.12*d],brasG:[.4*d-.5*r,0,-.15*d],tete:[-.25*d+.4*r,0,0],cape:[.25*d+.7*r,0,0]};
};

/* Sapeur : il jongle avec la mèche au repos ; il arme le bras et lance la bombe (elle quitte sa main au lancer, elle revient à la fin du tour) ;
   il approche la torche de la bombe (Allume la mèche). */
GIDLE.cv_sapeur=g=>({brasD:[Math.sin(g.t*2.3)*.06,0,0],bombe:[0,0,Math.sin(g.t*4.1)*.08],brasG:[Math.sin(g.t*7)*.03,0,Math.sin(g.t*5)*.03],tete:[0,Math.sin(g.t*1.4)*.25,0]});
GATK.cv_sapeur=g=>{
 if(g.ty==='proj'){const d=g.dT,r=g.r;return {brasD:[.9*d-2.1*r,0,.2*d,0,0,0],bombe:[0,0,0,0,0,0,g.strike>.4?1:0],tete:[.2*d-.1*r,0,0]}}
 if(g.ty==='aura'){const d=g.dC;return {brasD:[-1.0*d,0,-.3*d],brasG:[-1.15*d,0,.1*d],tete:[.2*d,0,0]}}
 const d=g.dC,u=cl01((g.tp-.5)/.2);return {brasD:[-2.4*d+.9*u,0,.2*d],bombe:[0,0,0,0,0,0,u>.6?1:0],brasG:[-.6*d,0,0],tete:[-.25*d,0,0]};
};

/* Souffleur de forge : il pompe son soufflet au repos (le bras monte et descend), flick du tison, secousses quand il active la forge. */
GIDLE.cv_soufflet=g=>({brasD:[Math.sin(g.t*2.6)*.10,0,0],brasG:[Math.sin(g.t*1.3+1)*.04,0,0],tete:[Math.abs(Math.sin(g.t*1.3))*.06,Math.sin(g.t*.6)*.15,0]});
GATK.cv_soufflet=g=>{
 if(g.ty==='proj'){const d=g.dT,r=g.r;return {brasD:[.5*d-.9*r,0,0],brasG:[-.2*r,0,0],tete:[-.1*d+.15*r,0,0]}}
 const d=g.dC,k=g.ty==='storm'?.35:.15,v=Math.sin(g.tp*(g.ty==='storm'?18:20))*k*d;
 return {brasD:[-.5*d+v,0,0],brasG:[-.3*d-v*.5,0,0],tete:[-.15*d,0,0]};
};

/* Tambour de guerre : il bat son tambour sans cesse (une baguette puis l'autre, la tête suit le rythme) ; quand il bat la charge
   ou lance le roulement, les deux baguettes tremblent à toute vitesse. */
GIDLE.cv_tambour=g=>{const b=Math.sin(g.t*7);return {brasD:[-.28*Math.max(0,b),0,.04],brasG:[-.28*Math.max(0,-b),0,-.04],tete:[.05*Math.abs(b),Math.sin(g.t*.8)*.15,0]}};
GATK.cv_tambour=g=>{
 if(g.ty==='claw'){const d=g.dW,r=g.r;return {brasG:[-1.8*d-.2*r,0,-.2*d],tete:[-.2*d+.3*r,0,0]}}
 const d=g.dC,A=g.ty==='bless'?.26:.2,v=Math.sin(g.tp*38)*A*d;return {brasD:[v,0,.15*d],brasG:[-v,0,-.15*d],tete:[-.2*d+.08*Math.abs(Math.sin(g.tp*19)),0,0]};
};

/* ====================== 3D : petites aides ====================== */
const PI2=Math.PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,k)=>a+(b-a)*k,sm=e=>e*e*(3-2*e),rd=(a,b)=>a+Math.random()*(b-a);
const hh=(a,b)=>{let h=(Math.imul(a,374761393)+Math.imul(b,668265263))|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296};
const TX={};
function textures(){
 if(TX.ok)return;const tn=F('tn');
 TX.sol=F('heightMaps')(512,(u,v)=>clamp(tn(u*2,v*2)*.5+tn(u*6,v*6)*.28+Math.pow(Math.abs(tn(u*9+3,v*9+7)-.5)*2,.6)*.22,0,1),'#3d2e21','#bfa27c');
 TX.roc=F('heightMaps')(512,(u,v)=>Math.pow(1-Math.abs(tn(u*1.5,v*3)-.5)*2,1.6)*.7+tn(u*5,v*5)*.3,'#1c1816','#8a8078');
 [TX.sol,TX.roc].forEach(m=>[m.col,m.nrm].forEach(t=>{t.wrapS=t.wrapT=THREE.RepeatWrapping}));
 TX.flame=F('tex')((x,s)=>{const g=x.createRadialGradient(s/2,s*.64,0,s/2,s*.64,s*.44);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.4,'rgba(255,255,255,.7)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.beginPath();x.moveTo(s/2,s*.03);x.bezierCurveTo(s*.64,s*.34,s*.92,s*.62,s/2,s*.98);x.bezierCurveTo(s*.08,s*.62,s*.36,s*.34,s/2,s*.03);x.fill()},128);
 TX.ok=1;
}
const uvs=(g,su,sv)=>{const u=g.attributes.uv;if(u)for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*su,u.getY(i)*(sv==null?su:sv));return g};
const TG=(g,...a)=>F('TG')(g,...a);
const fusion=l=>{l=l.filter(Boolean);if(!l.length)return null;const g=F('mergeGeo')(l);l.forEach(x=>x.dispose());g.computeBoundingSphere();return g};
const bosse=(g,amp,f,seed)=>{const p=g.attributes.position,NZ=F('NZ');for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),d=1+(NZ(x*f+seed*7.3+y*f*.7,z*f+seed*3.1-y*f*.6,3)-.5)*2*amp;p.setXYZ(i,x*d,y*d,z*d)}g.computeVertexNormals();return g};
function matieres(list){
 const rk=F('rockMaps')(),S=o=>{const m=new THREE.MeshStandardMaterial(Object.assign({roughness:.9,metalness:0,envMapIntensity:.3},o));list.push(m);return m};
 return{roc:S({map:TX.roc.col,normalMap:TX.roc.nrm,color:'#8a8078'}),paroi:S({map:TX.roc.col,normalMap:TX.roc.nrm,color:'#5c544e',side:THREE.BackSide}),
  sol:S({map:TX.sol.col,normalMap:TX.sol.nrm,color:'#e2d2ba',roughness:.95}),bois:S({color:'#6a4a30',map:rk.col,roughness:.9}),toile:S({color:'#7a5a3a',roughness:.95,side:THREE.DoubleSide}),
  toile2:S({color:'#8a2a22',roughness:.95,side:THREE.DoubleSide}),fer:S({color:'#4a4650',metalness:.6,roughness:.45}),or:S({color:'#f0c050',metalness:.7,roughness:.3,emissive:'#5a3a08'}),
  os:S({color:'#dcd3bc',roughness:.8}),cri:[S({color:'#7ae0ff',emissive:'#1a8ac8',emissiveIntensity:1.3,roughness:.12,metalness:.1,flatShading:true}),S({color:'#c890ff',emissive:'#7a3ad0',emissiveIntensity:1.3,roughness:.12,flatShading:true}),S({color:'#a0ff9a',emissive:'#2aa84a',emissiveIntensity:1.2,roughness:.12,flatShading:true})],
  champ:S({color:'#9affe0',emissive:'#2ad0a0',emissiveIntensity:1.1,roughness:.5}),pied:S({color:'#d8d0c0',roughness:.8}),braise:new THREE.MeshBasicMaterial({color:'#ff6a1e',toneMapped:false})};
}
const CRIC=['#7ae0ff','#c890ff','#a0ff9a'];
function feu(par,x,y,z,s,col,list){
 const mk=(map,c,o)=>{const m=new THREE.SpriteMaterial({map,color:c,transparent:true,opacity:o,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});if(list)list.push(m);const sp=new THREE.Sprite(m);sp.position.set(x,y,z);par.add(sp);return sp};
 return{g:mk(F('glowT')(),col,.4),f:mk(TX.flame,col,.9),c:mk(TX.flame,'#fff1c8',.85),s,y,ph:Math.random()*20,k:1};
}
function attise(F_,t){const n=window.VieLum&&VieLum.on?VieLum.feu(t,F_.ph):Math.sin(t*17+F_.ph)*.5+Math.sin(t*29+F_.ph*2)*.3+Math.sin(t*7.3+F_.ph)*.2,s=F_.s,k=F_.k,h=.25+.75*k;
 F_.f.scale.set(.5*s*(1+n*.08),1.05*s*(.88+n*.14)*h,1);F_.f.position.y=F_.y+.4*s*h;F_.f.material.opacity=.9*Math.min(1,k*1.5);
 F_.c.scale.set(.25*s,.5*s*(.9+n*.12)*h,1);F_.c.position.y=F_.y+.2*s*h;F_.c.material.opacity=.85*k;F_.g.scale.setScalar(2.6*s*(.92+n*.08)*(.35+.65*k));F_.g.material.opacity=.06+.34*k}
const glo=(par,c,s,x,y,z,o,list)=>{const m=new THREE.SpriteMaterial({map:F('glowT')(),color:c,transparent:true,opacity:o,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});if(list)list.push(m);const g=new THREE.Sprite(m);g.position.set(x,y,z);g.scale.setScalar(s);par.add(g);return g};
/* pièces de décor (géométries, à fusionner par matière) */
const P_={
 stalactite:(x,y,z,l,r)=>TG(bosse(new THREE.ConeGeometry(r,l,7,3),.12,2,x+z),x,y-l/2,z,1,1,1,Math.PI,0,0),
 stalagmite:(x,z,l,r)=>TG(bosse(new THREE.ConeGeometry(r,l,7,3),.12,2,x*3+z),x,l/2-.05,z),
 roche:(x,z,s,seed)=>TG(bosse(new THREE.DodecahedronGeometry(1,1),.22,1.4,seed),x,s*.35,z,s*1.2,s*.75,s,0,seed,0),
 cristaux:(out,x,y,z,s,seed)=>{for(let k=0;k<4;k++){const a=hh(k,seed)*PI2,l=s*(.8+hh(seed,k)*1.3);out.push(TG(new THREE.OctahedronGeometry(.28*s,0),x+Math.sin(a)*.35*s,y+l*.35,z+Math.cos(a)*.35*s,.55,l*1.8,.55,Math.cos(a)*.45,a,Math.sin(a)*.45))}},
 champignons:(caps,pieds,x,z,seed)=>{for(let k=0;k<5;k++){const a=hh(k,seed+3)*PI2,r=hh(seed,k+2)*.9,h=.25+hh(k,seed)*.5,s=.18+hh(seed+1,k)*.25,px=x+Math.sin(a)*r,pz=z+Math.cos(a)*r;
  pieds.push(TG(new THREE.CylinderGeometry(.04,.06,h,5),px,h/2,pz));caps.push(TG(new THREE.SphereGeometry(s,8,5,0,PI2,0,Math.PI/2),px,h,pz,1,.6,1))}},
 tente:(x,z,ry,s)=>TG(new THREE.ConeGeometry(1.5*s,2.4*s,4,1,true),x,1.2*s,z,1,1,1,0,ry+Math.PI/4,0),
 caisse:(x,z,s,ry)=>TG(new THREE.BoxGeometry(s,s,s),x,s/2,z,1,1,1,0,ry,0),
 tonneau:(x,z,s)=>TG(new THREE.CylinderGeometry(.42*s,.42*s,1*s,10),x,.5*s,z),
 poteau:(x,z,h)=>TG(new THREE.CylinderGeometry(.07,.09,h,6),x,h/2,z)
};

/* v296 (decors 1) : sol peint de l'arène, un par étage : [monde du sol peint, rouge, vert, bleu (couleur qui le multiplie), force de sa lueur] */
const SOLCAV=[['foret',.95,.86,.74],['nuit',1.05,1,1.12,.8],['volcan',1.1,.95,.88,.75]];
/* v296 (decors 8) : paroi de la salle, une ligne par étage : [couleur de la roche, couleur de la lueur du fond]. feu = taches chaudes derrière les torches */
const PAROI=[['#77728c','#3f7f9a'],['#5d807c','#7a4fc0'],['#8f7264','#c0481c']],PAROI_K={base:.2,face:.62,lueur:.5,feu:2.1,r:6.5};
function peintParoi(g0,et,tor,y0){
 const q0=g0.attributes.position,cr=(x,z,y)=>hh(Math.round((Math.atan2(x,z)+4)*10.2),Math.round(y*.6)+50);
 for(let k=0;k<q0.count;k++){const x=q0.getX(k),y=q0.getY(k),z=q0.getZ(k),n=1-.17*cr(x,z,y);q0.setXYZ(k,x*n,y+(cr(z,x,y+9)-.5)*1.1,z*n)}
 const g=g0.toNonIndexed();g0.dispose();g.computeVertexNormals();   // facettes franches, comme les grands rochers du fond
 const p=g.attributes.position,N=g.attributes.normal,c=new Float32Array(p.count*3),A=new THREE.Color(PAROI[et][0]),Bc=new THREE.Color(PAROI[et][1]),F_=new THREE.Color('#ffa050');
 for(let k=0;k<p.count;k+=3){const x=(p.getX(k)+p.getX(k+1)+p.getX(k+2))/3,y=(p.getY(k)+p.getY(k+1)+p.getY(k+2))/3+y0,z=(p.getZ(k)+p.getZ(k+1)+p.getZ(k+2))/3,nx=-N.getX(k),ny=-N.getY(k),nz=-N.getZ(k),h=Math.exp(-Math.max(0,y-2)/10);
  const b=PAROI_K.base*(.4+.6*h)+PAROI_K.face*Math.max(0,nx*.5+ny*.55+nz*.35)*h,l=PAROI_K.lueur*Math.exp(-Math.pow(Math.atan2(x,-z)/.8,2))*h*(.35+.65*Math.max(0,nz));let f=0;
  for(const [tx,tz] of tor){const q=24/(Math.hypot(tx,tz)||1),dx=tx*q*.8-x,dy=4-y,dz=tz*q*.8-z,D=Math.hypot(dx,dy,dz)||1,d=Math.hypot(x-tx*q,y-4.5,z-tz*q)/PAROI_K.r;f+=Math.exp(-d*d)*Math.max(.12,(dx*nx+dy*ny+dz*nz)/D)}
  f*=PAROI_K.feu;const R=A.r*(b+F_.r*f)+Bc.r*l,V=A.g*(b+F_.g*f)+Bc.g*l,Q=A.b*(b+F_.b*f)+Bc.b*l;
  for(let m=0;m<3;m++){c[(k+m)*3]=R;c[(k+m)*3+1]=V;c[(k+m)*3+2]=Q}}
 g.setAttribute('color',new THREE.BufferAttribute(c,3));return g}
/* ====================== la salle de combat (décor 'caverne' de buildEnv) ====================== */
function salle(){
 if(!B||!J('V'))return false;
 {const K=KG(J('G'));if(K)return K.salle()}
 try{
  textures();const T3=J('T3'),Ev=T3.env,sc=T3.scene,G=J('G'),i=G&&G.cavI!=null?G.cavI:0,e_=RENC[i]||RENC[0],ID=e_.id,q=J('QL'),boss=e_.boss==='roi',et=ET(i);
  F('clr')(Ev);Ev.rotation.y=0;T3.envAnim=[];T3.envName='caverne#'+ID;
  const cc=boss?'#ff7a2a':ETAGES[et].cri[i%3];
  T3.theme={sky:['#03030a','#14101c','#08060c'],sun:[.4,.4,-1],sunC:'#ffd8b0',cloud:'#2a2430',fog:'#0c0a10',fd:.02,hemi:['#a8a0c8','#24180f',1.5],dl:['#ffcf9a',1.1],rim:cc,g:{g:['#6a5a48','#4a3e30','#2a2018'],ring:cc},amb:['#e8c9a0',.2,.25],liq:{a:'#0a0a10',b:'#2a2a3a',glow:.3,lvl:-.9,sc:.17,spec:.5},tc:['#2c2620','#363026','#221c16','#4c4236','#30282a'],pk:[10,22],hill:0,mtn:0,rock:'#3c3630'};
  sc.fog=new THREE.FogExp2('#000000',boss?.017:.02);sc.fog.color.set(boss?'#1a0c08':['#0c0a12','#08100e','#160a08'][et]).convertLinearToSRGB();sc.background=sc.fog.color.clone();sc.environment=null;
  T3.hemi.color.set('#a8a2c8');T3.hemi.groundColor.set('#2a1c12');T3.hemi.intensity=1.05;T3.dl.color.set('#ffd2a6');T3.dl.intensity=1.3;T3.dl.position.set(7,26,15);T3.lb={h:1.05,d:1.3};T3.rim.color.set(cc);
  const FX=J('FX');if(FX.comp)FX.comp.uniforms.uG.value.set(1.03,.98,1.0);
  const WIND=J('WIND');T3.envAnim.push((t,dt)=>{WIND.value=t;if(T3.fl)T3.fl.intensity*=Math.exp(-dt*.007);F('ptUpload')(dt)});
  const L=[],M=matieres(L),an=fn=>T3.envAnim.push(fn),mesh=(g,m,o)=>{if(!g)return null;const x=new THREE.Mesh(g,m);x.receiveShadow=true;x.castShadow=!!o;Ev.add(x);return x};
  const RO=[],ST=[],WO=[],TO=[],T2=[],FE=[],OS=[],OR=[],CR=[[],[],[]],CA=[],PD=[];
  /* v296 (decors 8) : champignons et cristaux moins blancs */
  M.champ.color.set('#3f9a86');M.champ.emissiveIntensity=.35;M.pied.color.set('#8d8676');['#3aa0c8','#8a55c8','#4fae5a'].forEach((c,k)=>{M.cri[k].color.set(c);M.cri[k].emissiveIntensity=.6});
  /* sol, parois, voûte */
  const fl=new THREE.Mesh(uvs(new THREE.CircleGeometry(30,64),5),M.sol);fl.rotation.x=-Math.PI/2;fl.position.y=-.03;fl.receiveShadow=true;Ev.add(fl);
  try{const sm=F('stoneMaps')('caverne','#33281f','#c4ad8c'),ar=new THREE.Mesh(new THREE.CircleGeometry(13.35,72),new THREE.MeshStandardMaterial({map:sm.col,normalMap:sm.nrm,normalScale:new THREE.Vector2(1.3,1.3),roughness:.8,metalness:.02,envMapIntensity:.4}));ar.rotation.x=-Math.PI/2;ar.position.y=.02;ar.scale.setScalar(1.12);ar.receiveShadow=true;Ev.add(ar);
   {const s=SOLCAV[et];if(s&&window.Decor)Decor.sol(ar,s[0],s.slice(1))}
   const rg=new THREE.Mesh(new THREE.RingGeometry(12.25,12.45,96),new THREE.MeshBasicMaterial({toneMapped:false,color:cc,transparent:true,opacity:.6}));rg.rotation.x=-Math.PI/2;rg.position.y=.035;Ev.add(rg)}catch(e){console.warn('Caverne (dalles) :',e)}
  const pr=new THREE.CylinderGeometry(25,29,24,64,14,true);bosse(pr,.08,.09,3);{const rk=F('rockMaps')(),pg=peintParoi(uvs(pr,7,2.5),et,[[-14,-8],[14,-8],[-7,-17],[7,-17],[-19,0],[19,0]],10),mp=new THREE.MeshBasicMaterial({map:rk.col,vertexColors:true,side:THREE.BackSide});L.push(mp);const o=mesh(pg,mp);o.position.y=10;o.receiveShadow=false}
  const vo=new THREE.SphereGeometry(27,36,10,0,PI2,0,Math.PI/2);bosse(vo,.06,.1,7);mesh(uvs(vo,6,2),M.paroi).position.y=19;
  /* stalactites, stalagmites, rochers, cristaux, champignons */
  for(let k=0;k<(q?46:22);k++){const a=hh(k,11)*PI2,r=6+hh(11,k)*19;ST.push(P_.stalactite(Math.sin(a)*r,24-r*.15+hh(k,5)*2,Math.cos(a)*r,1.5+hh(5,k)*4.5,.3+hh(k,6)*.6))}
  for(let k=0;k<(q?30:14);k++){const a=hh(k,21)*PI2,r=15+hh(21,k)*9;if(Math.cos(a)>.75&&r<20)continue;ST.push(P_.stalagmite(Math.sin(a)*r,Math.cos(a)*r,1.2+hh(k,8)*3.5,.4+hh(8,k)*.7))}
  for(let k=0;k<(q?22:10);k++){const a=hh(k,31)*PI2,r=14.5+hh(31,k)*8;if(Math.cos(a)>.8)continue;RO.push(P_.roche(Math.sin(a)*r,Math.cos(a)*r,.6+hh(k,9)*1.4,k))}
  const crs=[];for(let k=0;k<(q?11:6);k++){const a=(k/(q?11:6))*PI2+.3,r=18+hh(k,41)*4,x=Math.sin(a)*r,z=Math.cos(a)*r;if(Math.cos(a)>.75)continue;const c=boss?0:(k+i)%3;P_.cristaux(CR[c],x,0,z,1+hh(41,k)*1.3,k);crs.push([x,z,c])}
  for(let k=0;k<(q?9:4);k++){const a=hh(k,51)*PI2,r=13.5+hh(51,k)*4;if(Math.cos(a)>.7)continue;P_.champignons(CA,PD,Math.sin(a)*r,Math.cos(a)*r,k)}
  /* campement : tentes, caisses, tonneaux, torches, os */
  [[-12,-14,.4,1.2],[13,-13,-.5,1],[-17,-6,1.1,.9]].forEach(([x,z,r,s],k)=>{(k%2?T2:TO).push(P_.tente(x,z,r,s));WO.push(P_.poteau(x,z,2.9*s))});
  [[-9,-15,1,.3],[-8,-15.6,.7,1],[10,-15,.9,.6],[16,-8,.8,.2],[-15,2,.9,1.2]].forEach(([x,z,s,r])=>WO.push(P_.caisse(x,z,s,r)));
  [[9,-16.5],[11,-17],[-16,-9]].forEach(([x,z])=>WO.push(P_.tonneau(x,z,1)));
  const fires=[],tor=[[-14,-8],[14,-8],[-7,-17],[7,-17],[-19,0],[19,0]];
  tor.forEach(([x,z],k)=>{if(!q&&k>3)return;WO.push(P_.poteau(x,z,3.2));FE.push(TG(new THREE.CylinderGeometry(.22,.12,.3,8),x,3.3,z));fires.push(feu(Ev,x,3.6,z,1.1,'#ff9a3c',L))});
  for(let k=0;k<(q?16:6);k++){const a=hh(k,61)*PI2,r=14+hh(61,k)*6,x=Math.sin(a)*r,z=Math.cos(a)*r;if(Math.cos(a)>.7)continue;OS.push(k%3?TG(new THREE.CylinderGeometry(.05,.05,.6,5),x,.06,z,1,1,1,Math.PI/2,a*3,0):TG(new THREE.SphereGeometry(.17,8,6),x,.14,z,1,.9,1.15))}
  /* feu de camp au fond */
  {const x=0,z=-18;for(let k=0;k<5;k++)WO.push(TG(new THREE.CylinderGeometry(.12,.14,1.6,6),x+Math.sin(k*1.26)*.4,.25,z+Math.cos(k*1.26)*.4,1,1,1,Math.PI/2.4,k*1.26,0));fires.push(feu(Ev,x,.6,z,2.2,'#ff8a2a',L))}
  /* salles particulières */
  if(boss){const z=-21;RO.push(TG(new THREE.BoxGeometry(5,1,3),0,.5,z),TG(new THREE.BoxGeometry(3.4,5,.8),0,3,z-1.2));for(let k=0;k<7;k++)FE.push(TG(new THREE.ConeGeometry(.18,1.4,5),-1.5+k*.5,6+Math.sin(k)*.3,z-1.2));
   FE.push(TG(new THREE.BoxGeometry(1.6,.8,.8),-6,1.2,z+2),TG(new THREE.CylinderGeometry(.35,.5,.8,8),-6,.4,z+2));fires.push(feu(Ev,7,1.2,z+2,2.6,'#ff6a1a',L));RO.push(TG(new THREE.CylinderGeometry(1.4,1.7,1.2,10),7,.6,z+2));
   glo(Ev,'#ff5a1a',16,0,6,z-2,.35,L)}
  if(e_.fuite)for(let k=0;k<9;k++){const a=-1.1+k*.28,r=17+hh(k,71)*3;OR.push(TG(bosse(new THREE.SphereGeometry(1,10,6,0,PI2,0,Math.PI/2),.15,2,k),Math.sin(a)*r,0,-Math.cos(a)*r,.9+hh(71,k),.5+hh(k,2)*.4,.9+hh(2,k)))}
  if(e_.boss==='contre'){for(let k=-3;k<=3;k++){WO.push(TG(new THREE.BoxGeometry(.35,7,.35),-6,3.5,-16+k*.02+k*0),TG(new THREE.BoxGeometry(.35,7,.35),6,3.5,-16));}WO.push(TG(new THREE.BoxGeometry(12.6,.45,.45),0,7,-16));
   [-1,1].forEach(s=>FE.push(TG(new THREE.BoxGeometry(.12,.08,26),s*.7,.05,-6,1,1,1,0,0,0)));for(let k=0;k<12;k++)WO.push(TG(new THREE.BoxGeometry(1.9,.08,.25),0,.03,-18+k*2.2))}
  mesh(fusion(RO),M.roc,1);mesh(fusion(ST),M.roc,1);mesh(fusion(WO),M.bois,1);mesh(fusion(TO),M.toile,1);mesh(fusion(T2),M.toile2,1);mesh(fusion(FE),M.fer,1);mesh(fusion(OS),M.os);mesh(fusion(OR),M.or);
  CR.forEach((l,k)=>mesh(fusion(l),M.cri[k],1));mesh(fusion(CA),M.champ);mesh(fusion(PD),M.pied);
  /* lueurs des cristaux et des champignons, deux vraies lumières */
  crs.forEach(([x,z,c])=>glo(Ev,boss?'#ff7a2a':CRIC[c],5,x,1.6,z,.35,L));
  const L1=new THREE.PointLight(boss?'#ff7a2a':ETAGES[et].cri[i%3],1.2,34,1.3);L1.position.set(-10,4,-10);Ev.add(L1);
  const L2=new THREE.PointLight('#ff9a4a',1.4,30,1.2);L2.position.set(0,3,-16);Ev.add(L2);an(t=>{L2.intensity=1.3+Math.sin(t*11)*.12+Math.sin(t*6.3)*.1;L1.intensity=1.1+Math.sin(t*.9)*.2});
  an(t=>fires.forEach(f=>attise(f,t)));
  if(window.AAA&&AAA.grotte)try{AAA.grotte(Ev,{mode:'salle',ID,boss,q,T3})}catch(e){console.warn('AAA (salle) :',e)}
  Ev.updateMatrixWorld(true);const em=fires.map(f=>f.f.getWorldPosition(new THREE.Vector3()));
  an(()=>{if(Math.random()<.06*J('DET')){const p=em[Math.random()*em.length|0];F('emit')(p,Math.random()<.5?'#ffb347':'#ffe08a',(Math.random()-.5)*.35,.7+Math.random()*.7,(Math.random()-.5)*.35,1300,-.45,.11)}});
  /* poussière qui flotte, brume basse */
  {const n=Math.round(240*J('DET')),pa=new Float32Array(n*3);for(let k=0;k<n;k++){pa[k*3]=rd(-22,22);pa[k*3+1]=rd(0,14);pa[k*3+2]=rd(-24,12)}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pa,3));const pm=new THREE.PointsMaterial({color:'#e8d0a8',size:.09,map:F('glowT')(),transparent:true,opacity:.7,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});Ev.add(new THREE.Points(g,pm));
   an((t,dt)=>{const v=dt/1000*.2;for(let k=0;k<n;k++){let y=pa[k*3+1]+v*(.5+(k%5)*.2);if(y>14)y=0;pa[k*3+1]=y;pa[k*3]+=Math.sin(t*.6+k)*.003}g.attributes.position.needsUpdate=true})}
  for(let k=0;k<(q?9:4);k++){const a=rd(.6,5.7),r=rd(15,23);glo(Ev,'#4a4260',rd(12,18),Math.sin(a)*r,rd(.4,1.4),Math.cos(a)*r,rd(.1,.18),L).scale.y=rd(3,5)}
  return true;
 }catch(e){console.warn('Caverne (salle) :',e);return false}
}

/* ====================== l'écran de l'aventure : le tunnel ====================== */
const E={live:false,gen:0,root:null,f:0,s:0,sT:0,tw:[],cam:null,skip:0,cine:0,pend:null,msg:null,prev:'',w:0,h:0,eq:0,plage:0,mods:{},fires:[],an:[],mats:null,recap:null,iaJoueur:null,wheel:0};
const NP=t=>new THREE.Vector3(Math.sin(t*.8)*4.5,0,-t*14);           // point du chemin (t = numéro de rencontre, décimal)
const dirP=t=>NP(t+.02).sub(NP(t)).normalize();
const cote=t=>{const d=dirP(t);return new THREE.Vector3(-d.z,0,d.x)};
const anim=(dur,fn,ease=sm)=>new Promise(r=>E.tw.push({t:0,dur,fn,ease,r}));
const pause=ms=>anim(ms,()=>{});
function cine(on){E.cine=on;document.body.classList.toggle('cv-cine',!!on);if(!on)E.skip=0}
function msg(t,s,cls){E.msg=t?{t,s,cls}:null;montreMsg()}
function montreMsg(){const el=document.querySelector('.cv-msg');if(!el)return;const m=E.msg;el.className='cv-msg'+(m?' on '+(m.cls||''):'');if(m)el.innerHTML=`<h2>${m.t}</h2>${m.s?`<p>${m.s}</p>`:''}`}
function fondu(on,blanc){const el=document.querySelector('.cv-fade');if(el){el.classList.toggle('on',!!on);el.classList.toggle('blanc',!!blanc)}}
function jeter(o){o.traverse(x=>{if(x.isMesh||x.isPoints){x.geometry.dispose()}});if(o.parent)o.parent.remove(o)}
function tunnel(){
 const M=E.M,root=E.root,q=J('QL'),pts=[];for(let t=-1.6;t<=10.6;t+=.4)pts.push(NP(t).add(new THREE.Vector3(0,3.2,0)));
 const cu=new THREE.CatmullRomCurve3(pts),tg=new THREE.TubeGeometry(cu,170,9.5,18,false),p=tg.attributes.position,nm=tg.attributes.normal,NZ=F('NZ');
 for(let k=0;k<p.count;k++){const x=p.getX(k),y=p.getY(k),z=p.getZ(k),d=(NZ(x*.18+z*.05,z*.18+y*.1,3)-.5)*4.2+(NZ(x*.78+y*.4,z*.66,2)-.5)*1.1;p.setXYZ(k,x+nm.getX(k)*d,Math.max(y+nm.getY(k)*d,-6),z+nm.getZ(k)*d)}
 tg.computeVertexNormals();uvs(tg,40,3);const tu=new THREE.Mesh(tg,M.paroi);root.add(tu);
 /* sol : un ruban qui suit le chemin */
 // Terre tassée au centre, ballast sous les rails, talus sombres en pied de paroi.
 // Les couleurs et le relief sont calculés une seule fois à la construction du tunnel.
 const N=240,pos=[],uv=[],id=[],teintes=[];
 // Les ferrures du portique commencent à 3,18 du centre du tunnel.
 const voie=2.24,rails=[voie-.475,voie+.475];
 const bandes=[-11,-8,-6.5,-5,-3.4,-2,0,1,1.4,rails[0],voie,rails[1],3.2,5,6.5,8,11],pas=bandes.length;
 const pierre=[1,.94,.87],humide=[.65,.84,.83],cendre=[.92,.65,.52],teinte=[pierre,humide,cendre][E.et|0]||pierre;
 for(let k=0;k<=N;k++){
  const t=-1.6+k*12.2/N,c=NP(t),s=cote(t);
  for(let j=0;j<pas;j++){
   const w=bandes[j],x=c.x+s.x*w,z=c.z+s.z*w,grain=NZ(x*.57,z*.48,2);
   const bord=THREE.MathUtils.smoothstep(Math.abs(w)+grain*.7,4.8,9);
   const rail=Math.max(0,1-Math.abs(w-voie)/1.07);
   const ombre=1-.43*bord-.37*rail-.22*Math.min(1,Math.abs(w)/4);
   const ton=ombre*(.82+.37*grain);
   pos.push(x,.01+bord*bord*(.21+grain*.93),z);
   uv.push((w+9)/6,k*.25);
   teintes.push(ton*teinte[0],ton*teinte[1],ton*teinte[2]);
   if(k&&j){const a=k*pas+j;id.push(a-pas-1,a-pas,a-1,a-1,a-pas,a)}
  }
 }
 const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));sg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));sg.setIndex(id);sg.computeVertexNormals();
 sg.setAttribute('color',new THREE.Float32BufferAttribute(teintes,3));M.sol.vertexColors=true;
 const so=new THREE.Mesh(sg,M.sol);so.receiveShadow=true;root.add(so);
 const ST=[],RO=[],WO=[],TO=[],T2=[],FE=[],CR=[[],[],[]],CA=[],PD=[],OS=[];
 for(let k=0;k<(q?120:60);k++){const t=-1.4+hh(k,3)*11.8,c=NP(t),s=cote(t),w=rd(-7.5,7.5);ST.push(P_.stalactite(c.x+s.x*w,11-Math.abs(w)*.35,c.z+s.z*w,1.2+hh(k,4)*3.4,.25+hh(4,k)*.5))}
 for(let k=0;k<(q?60:30);k++){const t=-1.4+hh(k,13)*11.8,c=NP(t),s=cote(t),w=(k%2?1:-1)*rd(6.6,8.4);if(hh(k,14)<.5)ST.push(P_.stalagmite(c.x+s.x*w,c.z+s.z*w,1+hh(k,15)*3,.35+hh(15,k)*.6));else RO.push(P_.roche(c.x+s.x*w,c.z+s.z*w,.6+hh(k,16)*1.2,k))}
 const crs=[];for(let k=0;k<(q?34:16);k++){const t=-1+k*(11.3/(q?34:16)),c=NP(t),s=cote(t),w=(k%2?1:-1)*rd(6.8,8),x=c.x+s.x*w,z=c.z+s.z*w,cc=k%3;P_.cristaux(CR[cc],x,0,z,.9+hh(k,17)*1.2,k);crs.push([x,z,cc])}
 for(let k=0;k<(q?26:12);k++){const t=-1+hh(k,23)*11,c=NP(t),s=cote(t),w=(k%2?1:-1)*rd(5.4,7);P_.champignons(CA,PD,c.x+s.x*w,c.z+s.z*w,k+40)}
 // Les deux rails suivent le tracé du couloir. Toutes les pièces statiques partagent les lots existants.
 const mine=(t,w,y)=>NP(t).addScaledVector(cote(t),w).setY(y);
 // Conserver la face large des traverses à plat, même dans les virages.
 // Les montants verticaux peuvent recevoir l'axe de la façade.
 const up=new THREE.Vector3(0,1,0),axe=new THREE.Vector3(),large=new THREE.Vector3(),haut=new THREE.Vector3(),repere=new THREE.Matrix4();
 const poutre=(liste,a,b,r,h=r,facade=null)=>{
 const v=axe.subVectors(b,a),g=new THREE.BoxGeometry(r,h,v.length()+.018);
 v.normalize();
 if(facade)large.copy(facade);
 else if(Math.abs(v.y)>.99999)large.set(1,0,0);
 else large.crossVectors(up,v).normalize();
 haut.crossVectors(v,large).normalize();
 g.applyMatrix4(repere.makeBasis(large,haut,v));
 liste.push(g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2))};
 for(let k=-8;k<80;k++){
  const t=k/8;
  for(const w of rails)poutre(FE,mine(t,w,.16),mine(t+.125,w,.16),.087,.105);
  for(const n of [t,t+.0625])poutre(WO,mine(n,voie-.77,.055),mine(n,voie+.77,.055),.19,.105);
 }
 for(const t of [1.32,4.35,7.44]){
  for(const w of rails){
   for(const a of [-.033,.033]){
    const v=mine(t+a,w,.4425),roue=new THREE.CylinderGeometry(.23,.23,.13,12);
    roue.applyMatrix4(repere.makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up,cote(t+a))));
    FE.push(roue.translate(v.x,v.y,v.z));
   }
   for(let j=0;j<3;j++)poutre(WO,mine(t-.052,w,.69+j*.235),mine(t+.052,w,.69+j*.235),.115,.21);
  }
  for(const a of [-.052,.052])poutre(WO,mine(t+a,voie-.565,.94),mine(t+a,voie+.565,.94),.1,.73);
  poutre(WO,mine(t-.052,voie,.57),mine(t+.052,voie,.57),.88,.12);
  for(let j=0;j<5;j++){const v=mine(t+(j-2)*.018,voie+(j%2?1:-1)*.14,1.08);RO.push(TG(new THREE.DodecahedronGeometry(.42,0),v.x,v.y,v.z))}
 }
 for(const t of [2.5,6.45]){
  const pont=(k,off,h)=>mine(t+off,k*.8,4.9+.023*k*k+h);
  for(let k=-9;k<=9;k++){
   poutre(WO,pont(k,-.062,0),pont(k,.062,0),.71,.13);
   for(const off of [-.055,.055]){
    if(k%3===0)poutre(WO,pont(k,off,0),pont(k,off,1.02),.085);
    // Une travée par paire de montants. Les deux longerons portent
    // toutes les planches et se prolongent dans la roche aux extrémités.
    if(k%3===0&&k<9){
     poutre(WO,pont(k,off,.94),pont(k+3,off,.94),.07);
     poutre(WO,pont(k,off,-.154),pont(k+3,off,-.154),.14,.22);
    }
    if(Math.abs(k)===9){
     const ancre=mine(t+off,Math.sign(k)*11.8,6.61);
     poutre(WO,pont(k,off,-.154),ancre,.19,.24);
     poutre(WO,pont(k,off,1.02),ancre,.092);
    }
   }
  }
 }
 E.fires=[];E.nodes=[];const b0=(E.et|0)*NE,Z=ETAGES[E.et|0];
 for(let i=0;i<NE;i++){const gi=b0+i,c=NP(i),s=cote(i),d=dirP(i),at=(w,f)=>new THREE.Vector3(c.x+s.x*w+d.x*f,0,c.z+s.z*w+d.z*f),nd={i,gi,fires:[],camp:null};
  [-5.6,5.6].forEach(w=>{const p=at(w,-1.5);WO.push(P_.poteau(p.x,p.z,3.1));for(const sign of [-1,1])poutre(WO,at(w,sign*.55-1.5),p.clone().setY(1.36),.13);
  for(const y of [.35,2.7,3.02])FE.push(TG(new THREE.CylinderGeometry(.21,.21,.115,8),p.x,y,p.z));FE.push(TG(new THREE.CylinderGeometry(.2,.11,.28,8),p.x,3.2,p.z));nd.fires.push(feu(root,p.x,3.5,p.z,1,'#ff9a3c',E.mats))});
  const cp=at(-3.4,1.6);for(let k=0;k<5;k++)WO.push(TG(new THREE.CylinderGeometry(.1,.12,1.3,6),cp.x+Math.sin(k*1.26)*.35,.22,cp.z+Math.cos(k*1.26)*.35,1,1,1,Math.PI/2.4,k*1.26,0));
  nd.camp=feu(root,cp.x,.5,cp.z,1.6,'#ff8a2a',E.mats);nd.cp=cp;
  const w=i%2?6:-6,tp=at(w,4.5);
  if(i%3===1)(i%2?T2:TO).push(P_.tente(tp.x,tp.z,i*.7,1));
  else{
   const a=(x,y,z)=>at(w+x,4.5+z).setY(y);
   const sommet=2.86+.18*(i%3)+.09*(i%2),decalage=i%2?.13:-.09;
   const toile=i%2?T2:TO;
   for(const side of [-1,1]){
    for(const z of [-1,1])poutre(WO,a(side*1.25,-.09,z),a(side*1.25,2.15,z),.16,.16,s);
    for(let k=0;k<4;k++)poutre(WO,a(side*1.24,.24+k*.48,-1),a(side*1.24,.24+k*.48,1),.13,.46);
    poutre(WO,a(side*.88,.04,-1),a(side*.88,1.93,-1),.73,.14,s);
    // Deux fermes portent la toile. Les pans se prolongent au-delà
    // des sablières selon la même pente, quel que soit le dévers.
    const rive=side*1.58,pente=(sommet-2.15)/(side*1.25-decalage);
    const bord=sommet-(rive-decalage)*pente;
    for(let j=0;j<3;j++){
     const z=(j-1)*1.02;
     poutre(toile,a(decalage,sommet,z),a(rive,bord,z),1.02,.08);
    }
    for(const z of [-1,1])poutre(WO,a(decalage,sommet-.09,z),a(rive,bord-.09,z),.14,.14);
    poutre(WO,a(side*1.25,2.06,-1.52),a(side*1.25,2.06,1.52),.16,.19);
   }
   // Fond fermé et deux jambages. L'ouverture donne sur l'entrée du tunnel.
   for(let k=0;k<4;k++)poutre(WO,a(-1.24,.24+k*.48,1),a(1.24,.24+k*.48,1),.13,.46);
   for(const side of [-1,1])poutre(WO,a(side*.52,-.04,-1.04),a(side*.52,1.96,-1.04),.13,.16,s);
   poutre(WO,a(decalage,sommet,-1.61),a(decalage,sommet,1.61),.18);
   for(const z of [-1,1]){
    poutre(WO,a(-1.3,1.96,z),a(1.3,1.96,z),.21);
    poutre(WO,a(decalage,1.96,z),a(decalage,sommet,z),.125,.125,s);
   }
  }
  const cx=at(i%2?-6.2:6.2,3);WO.push(P_.caisse(cx.x,cx.z,.9,i),P_.caisse(cx.x+.7,cx.z-.6,.6,i+1));const tn=at(i%2?-5.4:5.4,5.2);WO.push(P_.tonneau(tn.x,tn.z,.9));
  // Os entiers sur les bas-côtés, hors des traverses et du chemin central.
  for(let k=0;k<4;k++){
   const az=rd(-6,6),f=rd(-4,4),wOs=k%2?3.79+.064*az:-2.42+.14*az;
   const bout=sign=>at(wOs+sign*.23*Math.sin(az),f+sign*.23*Math.cos(az)).setY(.082);
   const p=bout(-1),q=bout(1);
   poutre(OS,p,q,.068);
   for(const v of [p,q])OS.push(TG(new THREE.IcosahedronGeometry(.09),v.x,v.y,v.z,1,.87,.82));
  }
  if(RENC[gi].fuite)for(let k=0;k<5;k++){const o=at(-4+k*2,-5.5);E.orG=E.orG||[];E.orG.push(TG(bosse(new THREE.SphereGeometry(1,10,6,0,PI2,0,Math.PI/2),.15,2,k),o.x,0,o.z,.8+hh(k,1)*.6,.5,.8))}
  if(RENC[gi].boss==='roi'){const o=at(0,.6);RO.push(TG(new THREE.BoxGeometry(4,1,2.6),o.x,.5,o.z),TG(new THREE.BoxGeometry(3,4.4,.7),o.x,2.7,o.z-1.1));for(let k=0;k<6;k++)FE.push(TG(new THREE.ConeGeometry(.16,1.2,5),o.x-1.25+k*.5,5.3,o.z-1.1))}
  if(RENC[gi].boss==='contre'){[-4.5,4.5].forEach(w=>{const o=at(w,-3);WO.push(TG(new THREE.BoxGeometry(.35,7.5,.35),o.x,3.75,o.z))});const o=at(0,-3);WO.push(TG(new THREE.BoxGeometry(9.6,.45,.45),o.x,7.5,o.z,1,1,1,0,Math.atan2(d.x,d.z),0))}
  if(i%3===1&&gi>=lire().n){
   const worker=new THREE.Group(),loc=at(-4.4,-.38);
   worker.position.copy(loc);root.add(worker);nd.worker=worker;
   const peau=new THREE.MeshStandardMaterial({color:0x84914b});E.mats.push(peau);
   const part=(parent,g,m,x,y,z)=>{const v=new THREE.Mesh(g,m);v.position.set(x,y,z);parent.add(v);return v};
   part(worker,new THREE.CylinderGeometry(.24,.37,.77,7),M.bois,0,.51,0);
   part(worker,new THREE.IcosahedronGeometry(.31,1),peau,0,1.04,0);
   for(const k of [-1,1])part(worker,new THREE.ConeGeometry(.12,.38,5),peau,k*.33,1.12,0).rotation.z=-k*.98;
   const outil=new THREE.Group();worker.add(outil);outil.position.set(.13,.74,0);nd.outil=outil;
   part(outil,new THREE.BoxGeometry(.83,.085,.085),M.bois,.4,0,0);
   part(outil,new THREE.BoxGeometry(.09,.49,.11),M.fer,.79,0,0);
  }
  E.nodes.push(nd)}
 const mesh=(g,m,o)=>{if(!g)return;const x=new THREE.Mesh(g,m);x.castShadow=!!o;x.receiveShadow=true;root.add(x)};
 mesh(fusion(ST),M.roc);mesh(fusion(RO),M.roc);mesh(fusion(WO),M.bois);mesh(fusion(TO),M.toile);mesh(fusion(T2),M.toile2);mesh(fusion(FE),M.fer);mesh(fusion(OS),M.os);if(E.orG){mesh(fusion(E.orG),M.or);E.orG=null}
 CR.forEach((l,k)=>mesh(fusion(l),M.cri[k]));mesh(fusion(CA),M.champ);mesh(fusion(PD),M.pied);
 crs.forEach(([x,z,c])=>glo(root,CRIC[c],4.5,x,1.5,z,.32,E.mats));
 if(window.AAA&&AAA.grotte)try{AAA.grotte(root,{mode:'tunnel',NP,cote,dirP,NR:NE,roi:E.et===2?NE-1:null,q,T3:J('T3')})}catch(e){console.warn('AAA (tunnel) :',e)}
 /* la sortie : la lumière du jour au bout du tunnel ; l'entrée derrière */
 /* au bout : étage 1 = la lumière du jour (galerie vers la mer), étage 2 = le puits qui descend (lueur verte), étage 3 = la forge du trône */
 const ex=NP(9.75);
 if(!E.et){glo(root,'#eaf6ff',30,ex.x,4,ex.z,.95,E.mats);glo(root,'#ffe8b0',16,ex.x,2,ex.z+2,.7,E.mats);
  const dm=new THREE.MeshBasicMaterial({color:'#f4fbff',toneMapped:false,fog:true});E.mats.push(dm);const dk=new THREE.Mesh(new THREE.CircleGeometry(9,32),dm);dk.position.set(ex.x,3.2,NP(10.4).z);root.add(dk)}
 else{glo(root,Z.lum,26,ex.x,3,ex.z,.6,E.mats);glo(root,E.et===2?'#ff5a1a':'#2aff9a',14,ex.x,.5,ex.z+1,.5,E.mats)}
 const en=NP(-1.5);glo(root,'#cfe0ff',12,en.x,4,en.z,.3,E.mats);
 /* poussière autour de la caméra */
 const n=Math.round(260*J('DET')),pa=new Float32Array(n*3),dy=new Float32Array(n);for(let k=0;k<n;k++){pa[k*3]=rd(-9,9);pa[k*3+1]=rd(-6,8);pa[k*3+2]=rd(-14,14);dy[k]=rd(.05,.25)}
 const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pa,3));const pm=new THREE.PointsMaterial({color:'#e8c9a0',size:.08,map:F('glowT')(),transparent:true,opacity:.65,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});E.mats.push(pm);
 const pp=new THREE.Points(pg,pm);pp.frustumCulled=false;root.add(pp);E.dust={pts:pp,pa,dy,n};
 E.lum=new THREE.PointLight('#ff9a4a',2.4,30,1.2);root.add(E.lum);E.lum2=new THREE.PointLight(Z.lum,1,26,1.4);root.add(E.lum2);
}
/* les gobelins qui attendent à chaque rencontre (seulement près de la caméra) */
function modeles(){
 const b0=(E.et|0)*NE,c=Math.round(clamp(E.s,0,NE)),n=lire().n,want=[c-1,c,c+1].filter(l=>l>=0&&l<NE&&b0+l>=n).map(l=>b0+l);
 for(const k in E.mods)if(!want.includes(+k)){E.mods[k].forEach(m=>{F('rm')(m.outer)});delete E.mods[k]}
 want.forEach(i=>{if(E.mods[i])return;const ids=[];RENC[i].v[RENC[i].v.length-1].forEach(s=>{if(!ids.includes(s.id))ids.push(s.id)});
  const show=ids.slice(0,3),C0=NP(LO(i)),s=cote(LO(i)),d=dirP(LO(i)),ms=[];
  show.forEach((id,k)=>{const tpl=F('byId')(id);if(!tpl)return;const big=id==='cv_roi'?1.4:id==='cv_contre'||id==='cv_ossegrise'?1.25:1,m=F('buildModel')(tpl.look,1,big);deco(m,tpl.look);m.base.visible=false;
   const w=show.length===1?0:(k-(show.length-1)/2)*3.2,f=id==='cv_roi'||id==='cv_contre'||id==='cv_ossegrise'?-1.2:-2.2+Math.abs(w)*.2;m.outer.position.set(C0.x+s.x*w+d.x*f,0,C0.z+s.z*w+d.z*f);m.outer.rotation.y=Math.atan2(-d.x,-d.z);m.ph0=Math.random()*9;E.root.add(m.outer);ms.push(m)});
  E.mods[i]=ms});
}
function camNav(s,pos,look){const a=NP(s-.7),b=NP(s+.42),sd=cote(s);pos.set(a.x+sd.x*1.2,4.6,a.z+sd.z*1.2);look.set(b.x,1.3,b.z)}
function camSize(){
 const T3=J('T3'),c=T3.camera,w=J('ZW'),h=J('ZH'),fov=h<=480?56:50,ox=h<=480?-w*.15:w>=760?-w*.1:0,oy=(w<760&&h>480)?h*.2:0;
 if(E.w!==w||E.h!==h||!c.view||!c.view.enabled||c.view.offsetX!==ox||c.view.offsetY!==oy||c.fov!==fov){T3.renderer.setSize(w,h,false);c.aspect=w/h;c.fov=fov;c.setViewOffset(w,h,ox,oy,w,h);c.updateProjectionMatrix();E.w=w;E.h=h}
}
const _p=new THREE.Vector3(),_l=new THREE.Vector3();
/* brouillard de l'étage affiché */
function brume(){const sc=J('T3').scene;sc.fog=new THREE.FogExp2(ETAGES[E.et|0].fog,.032);sc.fog.color.convertLinearToSRGB();sc.background=sc.fog.color.clone();sc.environment=null}
/* refait le tunnel d'un autre étage (même écran) */
function refaire(et){
 for(const k in E.mods)E.mods[k].forEach(m=>F('rm')(m.outer));E.mods={};
 if(E.root)jeter(E.root);E.root=new THREE.Group();J('T3').view.add(E.root);E.lum=E.lum2=null;E.dust=null;E.et=et;brume();tunnel();
}
// Le film ne démarre qu’à la première arrivée. Une sortie du mode annule la lecture.
function escale(n,texte){
 const sv=J('SV'),bit=1<<(n-1);
 if(!sv||(sv.escalesVues&bit)||navigator.connection?.saveData||matchMedia('(prefers-reduced-motion: reduce)').matches)return Promise.resolve(false);
 return new Promise(resolve=>{
  const box=document.createElement('div'),v=document.createElement('video'),btn=document.createElement('button'),titre=document.createElement('p');
  box.style.cssText='position:fixed;inset:0;background:#050610;z-index:2147483600;color:#fff4d5';
  v.style.cssText='width:100%;height:100%;object-fit:contain';v.playsInline=true;v.muted=true;
  titre.textContent=texte;titre.style.cssText='position:absolute;bottom:4%;left:0;right:0;text-align:center;margin:0;padding:1em 7%;background:linear-gradient(transparent,#050610bb);text-shadow:0 2px 4px #000;font:600 clamp(15px,1.5vw,25px)/1.4 Georgia';
  btn.textContent='Passer ✕';btn.className='btn';btn.style.cssText='position:absolute;right:4%;top:5%';
  box.append(v,titre,btn);document.body.appendChild(box);
  let ended=false,timer;
  const key=e=>{e.stopImmediatePropagation();if(['Escape','Enter',' '].includes(e.key)){e.preventDefault();finish(true)}};
  function finish(ok){
   if(ended)return;ended=true;clearTimeout(timer);removeEventListener('keydown',key,true);E.stopFilm=null;
   v.onplaying=v.onerror=v.onended=null;v.pause();v.removeAttribute('src');v.load();box.remove();
   resolve(ok);
   if(ok&&sv===J('SV')){sv.escalesVues=(sv.escalesVues|0)|bit;F('save')()}
  }
  E.stopFilm=()=>finish(false);btn.onclick=v.onended=()=>finish(true);v.onerror=E.stopFilm;
  addEventListener('keydown',key,true);timer=setTimeout(E.stopFilm,4000);
  v.onplaying=()=>{clearTimeout(timer);timer=setTimeout(E.stopFilm,25000)};
  v.src='img/cine/escale-'+n+'.mp4';v.play().catch(()=>finish(false));
 });
}
async function arrivee(){
 const g=E.gen,c=lire(),f=Math.min(c.n,NR-1),et=ET(f),Z=ETAGES[et];E.f=f;cine(1);E.s=-1.2;E.sT=LO(f);
 if(!f){await escale(1,'Les gobelins forgent des chaînes pour les Neuf. Suis les chariots jusqu’au port.');if(g!==E.gen||!E.live)return}
 msg(c.n>=NR?'La Caverne des gobelins':Z.nom,c.n>=NR?'Le roi est tombé. Les tunnels gardent encore de l’or.':`Étage ${et+1} · ${RENC[f].boss?'boss':'rencontre '+(LO(f)+1)+' sur '+NE} · niveau conseillé ${Z.conseil}`,'titre');F('sfx')('cast','ombre');
 await anim(Math.min(3200,1400+LO(f)*260),p=>{E.s=lerp(-1.2,LO(f),sm(p))});if(g!==E.gen)return;msg(null);cine(0);E.s=E.sT=LO(f);F('render')();
}
async function lancer(){
 const i=E.f,c=lire();if(E.cine||E.eq||i>c.n||i>=NR||!equipe().length||!E.live)return;
 const g=++E.gen;cine(1);F('sfx')('swipe');const s0=E.s;
 (E.mods[i]||[]).forEach(m=>{F('burstAt')(m.outer.position.clone().setY(.3),'#d9cdb8',8,1);m.fly=1});
 await anim(900,p=>{E.s=s0+.42*sm(p)});if(g!==E.gen)return;fondu(1);await pause(420);if(g!==E.gen||!E.live)return;
 cine(0);combat(i);
}
/* boss d'un étage battu pour la 1re fois : on descend à l'étage suivant */
async function descente(g,j){
 const et=ET(j),Z=ETAGES[et];cine(1);fondu(1);await pause(700);if(g!==E.gen||!E.live)return;
 refaire(et);E.f=j;E.s=-1.2;E.sT=LO(j);fondu(0);msg(Z.nom,Z.intro,'titre');F('sfx')('cast','ombre');
 await anim(2600,p=>{E.s=lerp(-1.2,LO(j),sm(p))});if(g!==E.gen)return;await pause(1600);if(g!==E.gen)return;
 msg(null);cine(0);E.s=E.sT=LO(j);F('render')();
}
async function retour(P){
 const g=E.gen,i=P.i;cine(1);E.f=i;E.s=E.sT=LO(i);
 if(P.win){
  await pause(500);if(g!==E.gen)return;const nd=E.nodes[LO(i)];
  if(P.first){if(nd){nd.camp.k=.05;F('smoke')(nd.cp.clone().setY(.6),6,'#2c2830',1.6,.7)}(E.mods[i]||[]).forEach(m=>{F('burstAt')(m.outer.position.clone().setY(1),'#d9cdb8',12,1);m.outer.visible=false})}
  msg(P.first?(RENC[i].boss?'Boss vaincu':'Rencontre vaincue'):'Victoire',lootTxt(P.rew),'vic');F('sfx')(P.first?'lvl':'coin');E.recap={i,t:lootTxt(P.rew)};
  await pause(2200);if(g!==E.gen)return;
  if(P.first&&i===BOSSI[0])return sortie(g);
  if(P.first&&RENC[i].boss&&i+1<NR)return descente(g,i+1);
  if(P.first&&i+1<NR){E.f=i+1;E.sT=LO(i+1);msg(RENC[i+1].boss?'Le boss de l’étage':`Rencontre ${LO(i+1)+1}`,RENC[i+1].regle.n+' — '+RENC[i+1].t,'sub');await anim(2200,p=>{E.s=lerp(LO(i),LO(i+1),sm(p))});if(g!==E.gen)return}
 }else{await pause(400);F('shake')(400);F('sfx')('debuff');msg('Repoussé','Conseil : '+P.conseil,'def');E.recap={i,c:P.conseil};await pause(3600);if(g!==E.gen)return}
 msg(null);cine(0);F('render')();
}
/* sortie de l'étage 1 : course vers la lumière, puis la plage (la Côte) */
async function sortie(g0){
 const g=g0||++E.gen;cine(1);E.plage=0;msg('Un courant d’air salé…','Des maillons de fer balisent la sortie.','titre');F('sfx')('cast','lumiere');
 const s0=E.s;await anim(3000,p=>{E.s=lerp(s0,9.6,sm(p))});if(g!==E.gen)return;
 fondu(1,1);await pause(700);if(g!==E.gen||!E.live)return;
 plage();fondu(0,1);msg('La Côte','Les chaînes sont à bord. Rattrape les voiles noires en vol.','titre');F('sfx')('win');
 await pause(3200);if(g!==E.gen)return;const c=prog();if(!c.fin){c.fin=1;F('save')()}msg(null);cine(0);E.flyStart=!!CHX[2]?.ouvert();F('render')();
}
function plage(){
 if(E.root){jeter(E.root);E.root=null}E.mods={};E.plage=1;
 try{F('buildEnv')('plage')}catch(e){console.warn('Caverne (plage) :',e)}
 const T3=J('T3');E.pl&&E.pl.forEach(([l,k])=>l.intensity=k);
 const SV=J('SV'),ids=equipe().slice(0,3);E.root=new THREE.Group();T3.view.add(E.root);E.drs=[];
 ids.forEach((id,k)=>{const c=F('byId')(id),m=F('buildModel')(c.look,0,1);m.base.visible=false;m.outer.position.set((k-1)*5,0,k===1?1.5:-1.5);m.outer.rotation.y=(k-1)*-.35;m.ph0=k*2;E.root.add(m.outer);E.drs.push(m)});
}
function entrer(){
 const T3=J('T3'),sc=T3.scene;textures();E.live=true;E.gen++;E.tw=[];E.mods={};E.cam=null;E.skip=0;E.w=0;E.an=[];E.mats=[];E.plage=0;E.eq=0;
 B("[T3.units,T3.fx,T3.view].forEach(clr);tweens.length=0;parts.forEach(p=>{p.life=0;p.m.visible=false;p.d=p.tb=p.bn=p.gr=0;p.c2=null});ts=1;T3.shake=0;T3.ring.visible=false;T3.tring.visible=false;T3.zk=1;T3.camera.fov=58");
 F('clr')(T3.env);T3.env.rotation.y=0;T3.envAnim=[];T3.envName='caverne-vue';
 {const K=KE();if(K){E.root=new THREE.Group();T3.view.add(E.root);K.entrer(E);ecoute();return}}
 const c=lire(),P=E.pend;
 /* étage à montrer : celui du combat qui vient de finir, de la sortie revue, ou de ta progression */
 E.et=!ouvert()?0:P?ET(P.i):E.revoir?0:ET(Math.min(c.n,NR-1));
 brume();
 T3.hemi.color.set('#8a86b0');T3.hemi.groundColor.set('#2a1a12');T3.hemi.intensity=.75;T3.dl.color.set('#a8b4ff');T3.dl.intensity=.35;T3.dl.position.set(4,30,6);T3.lb={h:.75,d:.35};T3.dl.castShadow=false;
 const FX=J('FX');if(FX.comp)FX.comp.uniforms.uG.value.set(1.03,.98,1.02);
 E.pl=sc.children.filter(o=>o.isPointLight&&o!==T3.fl).map(l=>[l,l.intensity]);E.pl.forEach(([l])=>l.intensity=0);T3.fl.intensity=0;
 const WIND=J('WIND');T3.envAnim.push((t,dt)=>{WIND.value=t;F('ptUpload')(dt)});
 E.root=new THREE.Group();T3.view.add(E.root);
 if(!ouvert()){E.s=E.sT=0;E.M=matieres(E.mats);tunnel();ecoute();return}
 E.M=matieres(E.mats);tunnel();
 E.pend=null;E.recap=null;
 if(P)retour(P);else if(E.revoir){E.revoir=0;E.f=BOSSI[0];E.s=E.sT=LO(BOSSI[0]);sortie()}else if(E.prev==='battle'){E.f=Math.min(c.n,NR-1);E.s=E.sT=LO(E.f)}else arrivee();
 ecoute();
}
function sortir(){
 if(E.stopFilm)E.stopFilm();
 if(window.AtlasAventure)AtlasAventure.clear();
 {const K=KE();if(K&&K.sortir)try{K.sortir(E)}catch(e){console.warn('Caverne (chapitre) :',e)}}
 E.atlasDest=null;E.flyStart=false;E.live=false;E.gen++;E.tw=[];E.cam=null;cine(0);E.msg=null;E.eq=0;fondu(0);
 const T3=J('T3');if(E.pl)E.pl.forEach(([l,k])=>l.intensity=k);E.pl=null;T3.dl.castShadow=J('QL')>0;
 for(const k in E.mods)E.mods[k].forEach(m=>F('rm')(m.outer));E.mods={};
 if(E.root){jeter(E.root);E.root=null}if(E.mats)E.mats.forEach(m=>m.dispose&&m.dispose());E.mats=null;E.M=null;E.dust=null;E.lum=E.lum2=null;E.drs=null;E.plage=0;
 if(J('S').screen!=='battle')T3.envName='';
}
function apres(){
 if(!B)return;const S=J('S'),V=J('V'),on=!!(V&&S.screen==='cav');
 if(S.screen==='cav'&&E.prev!=='cav'&&E.prev!=='battle'&&!E.live&&!E.pend){const n=dernier();if(n!==(E.ch||1)){E.ch=n}}
 if(on&&!E.live){E.flyStart=E.ch>1&&E.prev!=='cav'&&E.prev!=='battle'&&ouvert()&&!E.pend;entrer()}else if(!on&&E.live)sortir();
 if(on){montreMsg();if(E.cine)document.body.classList.add('cv-cine')}
 regleBox(S);E.prev=S.screen;
}
const actif=()=>!!(E.live&&B&&J('V')&&J('S').screen==='cav');
function frame(t,dt){
 const T3=J('T3'),c=T3.camera;camSize();T3.dl.castShadow=false;
 for(let k=E.tw.length-1;k>=0;k--){const w=E.tw[k];w.t+=E.skip?w.dur:dt;const p=Math.min(1,w.t/w.dur);w.fn(w.ease(p));if(p>=1){const j=E.tw.indexOf(w);if(j>=0)E.tw.splice(j,1);w.r()}}
 F('stepFx')(t,dt);if(!E.live)return;
 if(E.flyStart&&!E.cine&&!E.eq&&(E.plage||E.ch>1)&&!(window.VolcanCine&&VolcanCine.isPlaying())&&!(window.CineAAA&&CineAAA.isActive())&&window.VolAventure&&window.AtlasAventure){
  E.flyStart=false;if(equipe().length&&!AtlasAventure.active()&&AtlasAventure.auto())x('fly')
 }
 if(window.AtlasAventure&&AtlasAventure.frame(t,dt))return;
 if(E.atlasDest!=null&&!E.cine){const target=E.atlasDest;E.atlasDest=null;aller(target)}
 {const K=KE();if(K)return K.frame(t,dt)}
 if(E.plage){if(window.AtlasAventure)AtlasAventure.guide(t,dt,NP,E.s,true);const a=t*.12;c.position.set(Math.sin(a)*15,4.2,Math.cos(a)*15+2);c.lookAt(0,1.8,0);(E.drs||[]).forEach(m=>F('idleAnim')(m,t+m.ph0,c.position));F('draw')(c);return}
 if(!E.cine)E.s+=(E.sT-E.s)*(1-Math.exp(-dt*.004));
 modeles();camNav(E.s,_p,_l);if(T3.shake>0){T3.shake-=dt;_p.x+=(Math.random()-.5)*.3;_p.y+=(Math.random()-.5)*.3}
 c.position.copy(_p);c.lookAt(_l);
 (E.nodes||[]).forEach(nd=>{if(Math.abs(nd.i-E.s)>2.5)return;if(nd.worker){nd.worker.visible=nd.gi>=lire().n;const geste=Math.sin(t*3+nd.i);nd.outil.rotation.z=.14+geste;nd.worker.rotation.z=-.12+.11*geste}
 nd.fires.forEach(f=>attise(f,t));if(nd.gi<lire().n&&!E.cine)nd.camp.k=.05;attise(nd.camp,t)});
 for(const k in E.mods)E.mods[k].forEach(m=>F('idleAnim')(m,t+m.ph0,_p));
 if(E.lum){const a=NP(clamp(E.s,0,NE)),b=NP(clamp(E.s,0,NE)+.3);E.lum.position.set(a.x,4,a.z-2);E.lum.intensity=2.2+Math.sin(t*13)*.12+Math.sin(t*7.7)*.1;E.lum2.position.set(b.x+3,2,b.z);E.lum2.intensity=.9+Math.sin(t*.8)*.2}
 if(E.dust){
  // Volume mobile, grains fixes dans la galerie. Recycler uniquement aux bords.
  const D=E.dust,pa=D.pa,dtt=Math.min(dt,64)*.001;
  const dx=(D.x??_p.x)-_p.x,dz=(D.z??_p.z)-_p.z;
  D.pts.position.set(D.x=_p.x,0,D.z=_p.z);
  for(let k=0;k<D.n;k++){
   const j=3*k,x=pa[j]+dx+Math.sin(t*.4+k)*.12*dtt,z=pa[j+2]+dz;
   pa[j]=x-18*Math.floor((x+9)/18);
   pa[j+2]=z-28*Math.floor((z+14)/28);
   const y=pa[j+1]+D.dy[k]*dtt;
   pa[j+1]=y>9?-1:y;
  }
  D.pts.geometry.attributes.position.needsUpdate=true;
 }
 F('draw')(c);
}
let ecoutes=0;
function aller(i){if(window.AtlasAventure&&AtlasAventure.active())return;{const K=KE();if(K)return K.aller(i)}i=clamp(Math.round(i),0,NR-1);if(E.cine||E.plage)return;if(i===E.f)return;
 if(ET(i)!==(E.et|0)){if(E.live&&E.root&&J('V'))refaire(ET(i));else E.et=ET(i);E.s=LO(i)-.8}
 E.f=i;E.sT=LO(i);F('sfx')('swipe');F('render')()}
/* onglet d'étage : la rencontre en cours de cet étage (ou sa première) */
const versEtage=k=>{const n=lire().n;return k*NE+(n>=k*NE&&n<(k+1)*NE?n-k*NE:n>=(k+1)*NE?NE-1:0)};
function ecoute(){
 if(ecoutes)return;ecoutes=1;const cv=J('canvas');if(!cv)return;
 cv.addEventListener('pointerdown',()=>{if(actif()&&E.cine)E.skip=1});
 cv.addEventListener('wheel',e=>{if(!actif()||E.cine||E.eq)return;e.preventDefault();const n=performance.now();if(n-E.wheel<380)return;E.wheel=n;aller(E.f+(e.deltaY>0?1:-1))},{passive:false});
 addEventListener('keydown',e=>{if(!actif()||(e.target&&e.target.matches&&e.target.matches('input,textarea')))return;const k=e.key;
  if(E.eq){if(k==='Escape'){E.eq=0;F('render')();e.preventDefault()}return}
  if(E.cine){if(k==='Escape'||k===' '||k==='Enter'){E.skip=1;e.preventDefault()}return}
  if(k==='ArrowDown'||k==='ArrowRight'||k==='PageDown'){aller(E.f+1);e.preventDefault()}else if(k==='ArrowUp'||k==='ArrowLeft'||k==='PageUp'){aller(E.f-1);e.preventDefault()}});
}
function simuler(n){
 const c=lire(),i=clamp(E.f|0,0,NR-1);n=Math.max(1,Math.min(10,+n||1));
 if(i>=c.n||!equipe().length)return;
 if(window.EnergieReliques){const ec=EnergieReliques.costCav(1,i)*n;if(!EnergieReliques.spend('cav',ec)){EnergieReliques.showNoEnergy('cav',ec);return}}
 const SV=J('SV'),L=niv(i),CH=J('CH');SV.chests=SV.chests||{};
 let gold=0,gems=0,steel=0,gears=0,chests=0,rels=0;
 for(let k=0;k<n;k++){
  const r=REG.rec(i,L,false);
  gold+=r.gold;gems+=r.gems;steel+=r.steel;
  const gr=window.Rangs?F('modTire')(RENC[i].boss?'cavB':'cav',false,r.tier):F('rollGear')(r.tier);if(gr)gears++;
  const ch=r.chest&&CH[r.chest]?r.chest:r.chest?'or':null;if(ch){SV.chests[ch]=(SV.chests[ch]|0)+1;chests++}
  const rq=2+Math.floor(i/8)+((i%10===9)?2:0);if(window.EnergieReliques){EnergieReliques.addRelic('cav',rq);rels+=rq}
 }
 SV.gold+=gold;SV.gems+=gems;SV.steel+=steel;
 F('qct')('sim',n);F('qct')('win',n);if(RENC[i].boss)F('qct')('boss',n);
 const txt=`Sim ×${n} : +${gold} or · +${steel} acier${gems?` · +${gems} gemmes`:''}${rels?` · +${rels} Rel. Cavernes`:''}${gears?` · +${gears} module${gears>1?'s':''}`:''}${chests?` · +${chests} coffre${chests>1?'s':''}`:''}`;
 E.recap={i,t:txt};
 try{F('sfx')('chest')}catch(e){}
 if(window.EnergieReliques)EnergieReliques.showToast(txt);
 F('save')();F('render')();
}
/* boutons data-x="cav:…" */
function x(a,b){
 if(a==='details'){
  const box=document.querySelector('.cv:has(.av-path)');if(!box)return;
  const open=box.classList.toggle('av-full'),btn=box.querySelector('[data-x="cav:details"]');
  btn.setAttribute('aria-expanded',String(open));btn.textContent=open?'Réduire':'Détails et niveaux';return;
 }
 if((a==='atlas'||a==='fly')&&(!(E.ch>1)&&!E.plage||!CHX[2]?.ouvert()))return;
 if((a==='atlas'||a==='fly')&&window.AtlasAventure&&E.live&&!E.cine&&!E.eq){
  E.flyStart=false;if(a==='fly')AtlasAventure.auto(1);
  AtlasAventure.open((chapter,i)=>{
   if(chapter!==E.ch){if(chapter>1&&!(CHX[chapter]&&CHX[chapter].ouvert()))return;
    x('ch',chapter);E.atlasDest=i;
   }else aller(i);
  },a==='fly');return
 }
 if(a==='ch'){const n=+b||1;if(n>1&&!(CHX[n]&&CHX[n].ouvert()))return;if(n===(E.ch||1)&&E.live)return;if(E.live)sortir();E.flyStart=false;E.ch=n;E.pend=null;return F('render')()}
 if(a==='eq'){if(E.cine)return;E.eq=b==='1'?1:0;return F('render')()}
 if(a==='skip'){E.skip=1;return}
 {const K=KE();if(K)return K.x(a,b)}
 if(a==='f'){E.pend=null;return combat(+b)}
 if(a==='sim')return simuler(+b||1);
 if(a==='to')return aller(+b);if(a==='et')return aller(versEtage(clamp(+b|0,0,2)));if(a==='go')return J('V')&&E.live?lancer():combat(E.f);if(a==='skip'){E.skip=1;return}
 if(a==='eq'){if(E.cine)return;E.eq=b==='1'?1:0;return F('render')()}
 if(a==='sortie'){if(!lire().fin&&lire().n<NE)return;if(E.live){E.plage=0;if(!E.root){sortir();E.revoir=1;return F('render')()}if(E.et)refaire(0);E.f=BOSSI[0];E.s=E.sT=LO(BOSSI[0]);return sortie()}return}
 if(a==='retour'){if(E.live){sortir();F('render')()}return}
}

/* ====================== l'écran (par-dessus la scène) ====================== */
function editeur(){
 const team=equipe(),tp=team.reduce((a,id)=>a+F('pOwn')(id),0),tt=J('teamTools'),tpk=J('teamPick');
 return`<div class="cv-eq"><div class="cv-eqin"><div class="cv-eqh"><h3>Ton équipe pour l’aventure <small>${team.length}/5 · puissance ${tp}</small></h3><button class="btn" data-x="cav:eq:0">Terminé</button></div>
 <p class="cv-eqs">Touche un dragon pour l’ajouter ou le retirer. Les boutons 1, 2, 3 gardent trois équipes.</p>${tt?tt():''}${window.Camps?Camps.barre('team',team):''}${tpk?tpk('data-team',team,5).replace(/ disabled>/g,'>'):''}</div></div>`;
}
function vue(){
 {const K=KE();if(K)return K.vue()}
 const SV=J('SV'),c=lire(),V=J('V'),nav=F('nav'),pic=F('pic'),byId=F('byId'),SHORT=F('SHORT');
 if(!V&&!E.live)E.f=Math.min(c.n,NR-1);
 if(!ouvert())return nav('Caverne des gobelins')+`<div class="cv"><aside class="cv-p lock"><div class="cv-h"><span class="cv-n">Caverne des gobelins</span><span class="cv-s lock">Fermée</span></div><p class="cv-t">Des rires aigus montent de la grotte, mais une barricade bloque l’entrée. 🔒 <b>${ferme()}</b>.</p><div class="cv-a"><button class="btn big" data-go="camp">Campagne</button></div></aside><div class="cv-msg"></div><div class="cv-fade"></div></div>`;
 if(E.plage)return nav('Aventure')+`<div class="cv"><aside class="cv-p"><div class="cv-h"><span class="cv-n">Chapitre 2 : la Côte</span><span class="cv-s ${CHX[2]?'cur':'lock'}">${CHX[2]?'Ouvert':'Bientôt'}</span></div><p class="cv-t">${CHX[2]&&CHX[2].annonce?CHX[2].annonce:CHAPITRES[1].txt}</p><p class="cv-r"><span class="cv-ok">Étage 1 de la Caverne terminé.</span> ${c.n>=NR?'Toute la Caverne est à toi.':'Sous la montagne, les Puits noyés et la Cité de fonte t’attendent encore.'}</p><div class="cv-a">${CHX[2]&&CHX[2].ouvert()?'<button class="btn big" data-x="cav:ch:2">Niveau suivant</button><button class="btn ghost" data-x="cav:fly">Vol libre</button><button class="btn ghost" data-x="cav:retour">Retour dans la caverne</button>':'<button class="btn big" data-x="cav:retour">Retour dans la caverne</button>'}<button class="btn ghost" data-go="home">Accueil</button></div></aside><div class="cv-msg" aria-live="polite"></div><div class="cv-fade"></div><button class="btn ghost cv-skip" data-x="cav:skip">Passer ›</button></div>`;
 const i=clamp(E.f|0,0,NR-1),et=ET(i),Z=ETAGES[et],e=RENC[i],k=i<c.n?'done':i===c.n?'cur':'lock',L=niv(i),r=REG.rec(i,L,k!=='done'),team=equipe(),tp=team.reduce((a,id)=>a+F('pOwn')(id),0),sh=SHORT();
 const ids=[];e.v.forEach(w=>w.forEach(s=>{if(!ids.includes(s.id))ids.push(s.id)}));precharge(ids);
 const btn=k==='lock'?'<button class="btn big" disabled>Verrouillée</button>':!team.length?'<button class="btn big" disabled>Aucune équipe</button>':k==='done'?`<button class="btn big" data-x="cav:sim:1">Simuler ×1</button><button class="btn ghost" data-x="cav:sim:5">×5</button><button class="btn ghost" data-x="cav:go">Rejouer</button>`:`<button class="btn big" data-x="cav:go">Niveau suivant</button>`;
 const pr=e.boss&&k!=='done'?REG.prime[et]:null;
 const rec=E.recap&&E.recap.i===i?(E.recap.c?`<span class="cv-ko">Conseil : ${E.recap.c}</span>`:`<span class="cv-ok">Reçu : ${E.recap.t}</span>`):`${k==='done'?'Rejouer':'1re victoire'} : <b>${(r.gold+(pr?pr.gold:0)).toLocaleString('fr-FR')} or</b> · <b>${r.gems+(pr?pr.gems:0)} gemme${r.gems>1?'s':''}</b> · ${r.steel} acier${r.chest?' · '+J('CH')[r.chest].n.toLowerCase():''}${pr&&!sh?' (prime d’étage comprise)':''}${modTx(e.boss?'cavB':'cav',k!=='done')}`;
 const ets=`<div class="cv-ets">${ETAGES.map((z,n)=>`<button class="${n===et?'on':''}${etOuvert(n)?'':' lk'}" data-x="cav:et:${n}" title="${z.nom} · niveau conseillé ${z.conseil}">${sh?'Ét. '+(n+1)+' · '+z.conseil.replace(' à ','-'):'Étage '+(n+1)+' · '+z.court}${etOuvert(n)?'':' <i class="pic pic-cad"></i>'}</button>`).join('')}</div>`;
 const zl=`<p class="cv-z">${Z.nom} · niveau conseillé <b>${Z.conseil}</b>${Z.plus?` (${Z.plus})`:''}${sh?'':` · tes dragons : ${nivBase()}`}${etOuvert(et)?'':` · <span class="cv-ko">bats le boss de l’étage ${et}</span>`}</p>`;
 const intro=LO(i)===0&&!sh?`<p class="cv-tx">${Z.intro}</p><p class="cv-nw">Nouveau à cet étage : ${Z.neuf}.</p>`:'';
 return nav('Caverne des gobelins')+`<div class="cv"><aside class="cv-p ${k}" aria-live="polite">${onglets()}${ets}${zl}<div class="cv-h"><span class="cv-n">${e.boss?'Boss':'Rencontre '+(LO(i)+1)}<small>${e.boss?' · étage '+(et+1):' / '+NE}</small></span><span class="cv-s ${k}">${{done:'Vaincue',cur:'À affronter',lock:'Plus loin'}[k]}</span></div>
 <h3 class="cv-ti">${e.t}</h3>${intro}${sh||intro?'':`<p class="cv-tx">${e.txt}</p>`}<p class="cv-rg"><b>${e.regle.n}</b> ${sh&&e.regle.c?e.regle.c:e.regle.d}</p>
 <div class="cv-en">${ids.map(id=>{const t=byId(id);return t?`<span title="${t.name}">${pic(t)}</span>`:''}).join('')}<small>${ids.map(id=>byId(id)&&byId(id).name.split(',')[0]).filter(Boolean).slice(0,3).join(', ')}${ids.length>3?'…':''} · niveau ${L}</small></div>
 <p class="cv-r">${rec}</p>
 <div class="cv-tm"><span class="cv-tmp">${team.map(id=>pic(byId(id))).join('')}</span><span class="cv-tmi">${team.length?`${team.length}/5 · ${sh?'puiss.':'puissance'} ${tp}`:'Aucun dragon dans l’équipe'}</span><button class="btn ghost cv-tmb" data-x="cav:eq:1">${sh?'Changer':'Changer l’équipe'}</button></div>
 <div class="cv-a"><button class="btn ghost cv-ar" data-x="cav:to:${i-1}"${i>0?'':' disabled'} aria-label="Rencontre précédente" title="Précédente">◀</button>${btn}<button class="btn ghost cv-ar" data-x="cav:to:${i+1}"${i<NR-1?'':' disabled'} aria-label="Rencontre suivante" title="Suivante">▶</button></div></aside>
 <nav class="cv-g cv-g3" aria-label="Rencontres">${RENC.map((r_,n)=>{const kk=n<c.n?'done':n===c.n?'cur':'lock';return`<button class="${kk}${n===i?' on':''}${r_.boss?' cv-bo':''}" data-x="cav:to:${n}" aria-label="Étage ${ET(n)+1} · ${r_.t}">${r_.boss?'★':LO(n)+1}</button>`}).join('')}<button class="${c.fin||c.n>=NE?'done':'lock'} cv-out" data-x="cav:sortie"${c.fin||c.n>=NE?'':' disabled'} aria-label="Galerie vers la Côte" title="Galerie vers la Côte">☀</button></nav>
 ${V?'<p class="cv-hint">← → pour avancer dans la grotte</p>':''}<div class="cv-msg" aria-live="polite"></div><div class="cv-fade"></div><button class="btn ghost cv-skip" data-x="cav:skip">Passer ›</button>${E.eq?editeur():''}</div>`;
}
/* rappel de la règle pendant un combat de l'aventure */
function regleBox(S){
 let el=document.getElementById('cv-regle');const G=J('G'),on=S.screen==='battle'&&G&&G.kind==='cav'&&!G.over&&G.xd;
 if(!on){if(el)el.remove();return}
 if(!el){el=document.createElement('div');el.id='cv-regle';document.body.appendChild(el)}
 const r=G.xd.regle,h=`<b>${r.n}</b><span>${r.d}</span>`;if(el.dataset.k!==r.n){el.dataset.k=r.n;el.innerHTML=h}
}
/* étiquette du haut pendant un combat */
const etiquette=G=>{{const K=KG(G);if(K)return K.etiquette(G)}const i=G.cav?G.cav.i:G.cavI|0;return F('SHORT')()?`Caverne ${ET(i)+1}-${RENC[i].boss?'★':LO(i)+1}`:`Caverne · étage ${ET(i)+1} · ${RENC[i].boss?'boss':'rencontre '+(LO(i)+1)+'/'+NE} · niv. ${G.xd?G.xd.L:''}`};
/* lieu de la liste de l'accueil */
function lieu(){{const n=dernier();if(n>1&&CHX[n].lieu)return CHX[n].lieu()}const c=lire();return['cav','Caverne des gobelins',!ouvert()?'🔒 '+ferme():c.n>=NR?'Caverne finie · rejoue pour le butin':`Étage ${ET(c.n)+1} · ${RENC[c.n].boss?'boss':'rencontre '+(LO(c.n)+1)+'/'+NE}`,ouvert()&&c.n<NR?'hot':'']}
/* ====================== le lieu sur la carte d'accueil : la gueule de la grotte ====================== */
function hub(h){
 try{
  textures();const ok=ouvert(),HX=4.8,HZ=-13.4,SC=1.35,g=h.grp(HX,HZ,'cav',-.1),L=[],M=matieres(L),T=THREE,mesh=(geo,m)=>{const o=new T.Mesh(geo,m);o.castShadow=o.receiveShadow=true;g.add(o);return o};
  g.scale.setScalar(SC);M.roc.color.set('#8a8278');
  const mo=new T.SphereGeometry(1,22,12,0,PI2,0,Math.PI/2);mo.scale(3.4,3,2.6);bosse(mo,.1,1.2,5);mo.translate(0,-.1,-1.2);mesh(uvs(mo,2),M.roc);
  const bouche=new T.Mesh(new T.CircleGeometry(1.45,24,0,Math.PI),new T.MeshBasicMaterial({color:'#050306'}));bouche.position.set(0,0,1.28);bouche.scale.set(1,1.25,1);g.add(bouche);
  const PS=[];for(let k=0;k<9;k++){const a=k/8*Math.PI,x=Math.cos(a)*1.45,y=Math.sin(a)*1.8;PS.push(TG(new T.ConeGeometry(.16,.55+hh(k,2)*.4,5),x*.92,y-.18,1.3,1,1,1,Math.PI,0,0))}
  for(let k=0;k<6;k++){const a=hh(k,7)*Math.PI,r=2.6+hh(7,k)*.8;PS.push(P_.roche(Math.cos(a)*r,1.4+Math.sin(a)*.4,.4+hh(k,3)*.5,k))}
  mesh(fusion(PS),M.roc);
  const WO=[P_.poteau(-2,1.8,2.6),P_.poteau(2,1.8,2.6),P_.poteau(2.9,.6,3.4),P_.caisse(-2.8,1.6,.7,.4),P_.caisse(-3.3,1,.5,1),P_.tonneau(2.8,1.9,.7)];
  if(!ok)for(let k=0;k<3;k++)WO.push(TG(new T.BoxGeometry(3.2,.28,.12),0,.5+k*.75,1.45,1,1,1,0,0,(k-1)*.18));
  mesh(fusion(WO),M.bois);
  const dr=new T.Mesh(new T.PlaneGeometry(1,1.5,1,4),M.toile2);dr.position.set(3.45,2.6,.6);g.add(dr);
  const fires=[[-2,1.8],[2,1.8]].map(([x,z])=>{const F_=feu(g,x,2.85,z,.9,'#ff9a3c');return F_});
  const gl=glo(g,ok?'#8aff9a':'#ff9a4a',ok?3.2:2,0,.9,.9,ok?.55:.25),cr=[];
  if(ok)[[-1.1,.4],[1.2,.5],[.3,.2]].forEach(([x,z],k)=>{const o=new T.Mesh(new T.OctahedronGeometry(.18),new T.MeshBasicMaterial({color:CRIC[k],toneMapped:false}));o.position.set(x,.25,z+.9);o.scale.y=2;g.add(o);cr.push(o)});
  g.updateMatrixWorld(true);const wp=new T.Vector3(0,.8,1.4);g.localToWorld(wp);
  h.HUB.an.push(t=>{fires.forEach(f=>attise(f,t));gl.material.opacity=(ok?.45:.2)+Math.sin(t*1.7)*.12;dr.rotation.y=Math.sin(t*1.3)*.2;cr.forEach((o,k)=>o.rotation.y=t+k);
   if(ok&&Math.random()<.03)F('emit')(wp,Math.random()<.5?'#8aff9a':'#ffe08a',(Math.random()-.5)*.4,.6+Math.random()*.6,.4+Math.random()*.3,1500,-.2,.11)});
  h.HUB.lm[7+(window.Donjon?1:0)]=h.V_(HX,6.7,HZ);
 }catch(e){console.warn('Caverne (accueil) :',e)}
}
/* ====================== style ====================== */
function style(){
 if(document.getElementById('cv-css'))return;const s=document.createElement('style');s.id='cv-css';s.textContent=`
.cv{position:fixed;inset:0;pointer-events:none;z-index:4}
.cv-p{position:fixed;left:max(14px,var(--sl,0px));bottom:max(14px,var(--sb,0px));width:min(410px,44vw);max-height:calc(100vh - 90px);overflow:auto;box-sizing:border-box;padding:12px 14px;border-radius:16px;background:rgba(14,10,8,.78);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.14);box-shadow:0 12px 34px rgba(0,0,0,.55);pointer-events:auto;transition:opacity .35s,transform .35s}
.cv-p.cur{border-color:rgba(140,255,150,.5)}.cv-p.lock{border-color:rgba(255,160,110,.3)}
.cv-h{display:flex;align-items:baseline;gap:10px}.cv-n{font-family:Anton,Impact,sans-serif;font-size:26px;line-height:1}.cv-n small{font-size:14px;color:var(--muted)}
.cv-s{margin-left:auto;font-size:12px;font-weight:800;padding:3px 10px;border-radius:99px;white-space:nowrap}.cv-s.done{background:#244a2a;color:#b9f3a6}.cv-s.cur{background:#8aff9a;color:#10220e}.cv-s.lock{background:#4a2a18;color:#ffc89a}
.cv-ti{margin:6px 0 2px;font-size:18px;color:var(--gold)}.cv-tx{margin:0 0 4px;font-size:12.5px;color:#d8cfc0;font-style:italic;line-height:1.35}
.cv-rg{margin:4px 0;padding:6px 9px;border-radius:10px;background:rgba(138,255,154,.08);border:1px solid rgba(138,255,154,.25);font-size:12.5px;line-height:1.35}.cv-rg b{display:block;color:#a8ffb0;font-size:13px}
.cv-en{display:flex;align-items:center;gap:4px;margin:6px 0 2px;flex-wrap:wrap}.cv-en .por{width:32px;height:32px;display:block}.cv-en .por img,.cv-en .por svg{width:100%;height:100%;border-radius:50%;display:block}.cv-en small{font-size:12px;color:var(--muted);margin-left:4px;flex:1;min-width:120px}
.cv-r,.cv-t{margin:4px 0 0;font-size:12.5px;line-height:1.35;color:#ece2d0}.cv-r b{color:var(--gold)}.cv-ok{color:#b9f3a6;font-weight:700}.cv-ko{color:#ffb3a0;font-weight:700}
.cv-tm{display:flex;align-items:center;gap:8px;margin:7px 0 0}.cv-tmp{display:flex;gap:3px;flex:none}.cv-tmp .por{width:28px;height:28px;display:block}.cv-tmp .por img,.cv-tmp .por svg{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}
.cv-tmi{font-size:12px;color:var(--muted);flex:1;min-width:0}.cv-tm .cv-tmb{padding:5px 11px;font-size:12.5px;min-height:0;white-space:nowrap}
.cv-a{display:flex;gap:8px;align-items:stretch;margin-top:9px}.cv-a .btn.big{flex:1;padding:10px 14px}.cv-ar{min-width:46px;padding:8px 10px;font-size:15px}
.cv-g{position:fixed;right:max(12px,var(--sr,0px));top:50%;transform:translateY(-46%);display:grid;gap:4px;pointer-events:auto;transition:opacity .35s}
.cv-g button{width:38px;height:27px;border-radius:9px;border:1px solid rgba(255,255,255,.22);background:rgba(14,10,8,.7);color:#fff;font:800 12.5px Inter,system-ui,sans-serif;cursor:pointer;padding:0}
.cv-g .done{border-color:#7fd06a;color:#b9f3a6}.cv-g .cur{border-color:#8aff9a;color:#8aff9a;box-shadow:0 0 12px rgba(138,255,154,.45)}.cv-g .lock{color:#a99c8f;border-color:rgba(255,255,255,.1)}
.cv-g .on{background:#8aff9a;color:#10220e;border-color:#8aff9a}.cv-g button:disabled{opacity:.45;cursor:default}.cv-g button:focus-visible{outline:3px solid var(--gold);outline-offset:2px}
.cv-hint{position:fixed;right:64px;bottom:14px;margin:0;font-size:12px;color:#e2d8c8;opacity:.8;pointer-events:none;text-shadow:0 1px 4px #000}
.cv-msg{position:fixed;left:50%;top:21%;transform:translate(-50%,8px);width:min(92vw,740px);text-align:center;pointer-events:none;opacity:0;transition:opacity .5s,transform .5s}
.cv-msg.on{opacity:1;transform:translate(-50%,0)}.cv-msg h2{font-size:clamp(28px,6vw,56px);color:#a8ffb0;text-shadow:0 4px 22px #000,0 0 30px rgba(120,255,140,.3)}
.cv-msg.vic h2{color:var(--gold)}.cv-msg.def h2{color:#ff8a98}.cv-msg.sub h2{color:#fff}.cv-msg p{margin:8px auto 0;max-width:62ch;font-size:15px;font-weight:600;color:#fff;text-shadow:0 2px 8px #000,0 0 3px #000}
.cv-fade{position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .6s}.cv-fade.on{opacity:1}.cv-fade.blanc{background:#f4fbff}
.cv-skip{position:fixed;right:max(14px,var(--sr,0px));bottom:14px;display:none;pointer-events:auto}
body.cv-cine .cv-p,body.cv-cine .cv-g,body.cv-cine .cv-hint{opacity:0;pointer-events:none;transform:translateY(14px)}body.cv-cine .cv-g{transform:translateY(-46%)}body.cv-cine .cv-skip{display:block}body.cv-cine .cv-eq{display:none}
.cv-eq{position:fixed;inset:0;background:rgba(6,4,4,.82);display:grid;place-items:center;pointer-events:auto;padding:64px 8px 8px;box-sizing:border-box;z-index:5}
body:has(.cv-eq) .en2-bar.fixed{display:none}
.cv-eqin{width:min(840px,100%);max-height:100%;overflow:auto;box-sizing:border-box;background:rgba(22,16,12,.97);border:1px solid rgba(138,255,154,.4);border-radius:16px;padding:12px 14px}
.cv-eqh{display:flex;align-items:center;gap:10px;margin-bottom:4px}.cv-eqh h3{margin:0;flex:1}.cv-eqs{margin:0 0 8px;font-size:12.5px;color:var(--muted)}
.cv-chs{display:flex;gap:4px;margin:0 0 6px}.cv-chs button{flex:1;padding:3px 6px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#e8e0d0;font:700 11.5px Inter,system-ui,sans-serif;cursor:pointer}.cv-chs .on{background:#8aff9a;color:#10220e;border-color:#8aff9a}html.short .cv-chs button{font-size:10.5px;padding:2px 4px}
.cv-ets{display:flex;gap:4px;margin:0 0 5px}.cv-ets button{flex:1;padding:3px 5px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#e8e0d0;font:700 11.5px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap}.cv-ets .on{background:#ffd166;color:#2a1a04;border-color:#ffd166}.cv-ets .lk{opacity:.6}
.cv-z{margin:0 0 3px;font-size:11.5px;letter-spacing:.03em;color:#ffc89a}.cv-z b{color:#ffd166}.cv-nw{margin:0 0 4px;font-size:12px;color:#a8ffb0}
.cv-g3{grid-auto-flow:column;grid-template-rows:repeat(10,auto);grid-template-columns:repeat(3,38px)}.cv-g3 .cv-out{grid-column:1/4;grid-row:11;width:100%}.cv-g3 .cv-bo{border-color:#ffb070}
html.short .cv-g3{grid-template-columns:repeat(3,32px)}html.short .cv-g3 button{height:21px}html.short .cv-ets{margin-bottom:3px}html.short .cv-ets button{font-size:10.5px;padding:2px 4px}html.short .cv-z{display:none}
.cv-m{font-weight:800}.cv-urg{animation:cvb .9s ease-in-out infinite}.ef.cv-ok{background:#2a5a1a;color:#d0ffb0}@keyframes cvb{50%{filter:brightness(1.7);transform:scale(1.06)}}
#cv-regle{position:fixed;right:max(14px,var(--sr,0px));top:calc(var(--st,0px) + 80px);z-index:3;max-width:min(320px,34vw);text-align:left;padding:5px 12px;border-radius:12px;background:rgba(14,10,8,.72);border:1px solid rgba(138,255,154,.3);font-size:12px;line-height:1.3;color:#e8e0d0;pointer-events:none;text-align:center}
#cv-regle b{color:#a8ffb0;display:block}body.cine #cv-regle{opacity:0}
#cv-regle.neuf{animation:cvRegle .8s ease-in-out 3}@keyframes cvRegle{50%{border-color:#a8ffb0;box-shadow:0 0 22px rgba(138,255,154,.75)}}
html.short #cv-regle{top:48px;font-size:10.5px;padding:3px 9px;max-width:40vw}html.short #cv-regle span{display:none}
html.short .cv-p{width:min(360px,46vw);padding:8px 11px 9px;bottom:8px;left:max(8px,var(--sl,0px));max-height:calc(100vh - 60px)}html.short .cv-n{font-size:20px}html.short .cv-ti{font-size:15px;margin:3px 0 1px}
html.short .cv-rg,html.short .cv-r,html.short .cv-t{font-size:11px;line-height:1.28}html.short .cv-rg{padding:4px 7px;margin:3px 0}html.short .cv-en{margin:3px 0 1px}html.short .cv-en .por{width:24px;height:24px}html.short .cv-en small{font-size:11px}
html.short .cv-tmp .por{width:22px;height:22px}html.short .cv-tm{margin-top:4px}html.short .cv-a{margin-top:6px;position:sticky;bottom:-9px;margin-bottom:-9px;padding:5px 0 9px;background:rgba(14,10,8,.94);z-index:2}html.short .cv-a .btn{min-height:38px}html.short .cv-a .btn.big{font-size:15px;padding:6px 10px}html.short .cv-a:has(>.btn.ghost+.btn.ghost[data-go="home"]){flex-wrap:wrap;gap:5px}html.short .cv-a:has(>.btn.ghost+.btn.ghost[data-go="home"])>.btn.big{flex:1 0 100%}html.short .cv-a:has(>.btn.ghost+.btn.ghost[data-go="home"])>.btn.ghost{flex:1 1 auto;font-size:13.5px;padding:6px 8px;white-space:nowrap}html.short .cv-a:has([data-x^="cav:sim"]){gap:5px}html.short .cv-a:has([data-x^="cav:sim"]) .btn:not(.cv-ar){font-size:13.5px;padding:6px 7px;white-space:nowrap;min-width:0}html.short .cv-a:has([data-x^="cav:sim"]) .btn.big{flex:1 0 auto}@media(max-width:720px){html.short .cv-a:has([data-x^="cav:sim"]){gap:4px}html.short .cv-a:has([data-x^="cav:sim"]) .btn:not(.cv-ar){padding:6px 6px}html.short .cv-a:has([data-x^="cav:sim"]) .cv-ar{min-width:40px;padding:8px 4px}}
html.short .cv-g{gap:2px;top:calc(50% + 16px)}/* v251 : cases un peu plus grandes pour le doigt (32 x 22 avant) */html.short .cv-g button{height:24px;width:40px;font-size:12px}html.short .cv-hint{display:none}html.short .cv-msg{top:16%}html.short .cv-msg p{font-size:13px}html.short .cv-eq{padding:50px 4px 4px}html.short .cv-eqs{display:none}
html.rot .cv-p{width:min(360px,calc(var(--vw)*46));max-height:calc(var(--zh) - 60px)}html.rot #cv-regle{max-width:calc(var(--vw)*40)}html.rot .cv-msg{width:min(740px,calc(var(--vw)*92))}/* v294 : téléphone debout, tailles comptées sur le jeu tourné */
html.w759:not(.short) .cv-p{width:auto;right:60px}
@media(prefers-reduced-motion:reduce){.cv-msg,.cv-p{transition:none}.cv-urg{animation:none}}`;document.head.appendChild(s);
}
/* ====================== démarrage ====================== */
function init(ev){
 B=ev;style();
 const R=J('R');TPL.forEach(t=>{if(!R.find(c=>c.id===t.id))R.push(Object.assign({x:1,npc:1},t))});getters();vrais3D();
 if(window.Jauge&&Jauge.assistPNJ)Jauge.assistPNJ({
  cv_gobelot:{k:'basic',m:'hasard',p:.6,r:1,parmi:['cv_gobelot']},
  cv_archer:{k:'special',m:'hasard',p:.5,r:1,parmi:['cv_archer','cv_gobelot']},
  cv_brute:{k:'ult',m:'tous',p:.4,r:1,parmi:['cv_gobelot','cv_archer'],max:3},
  cv_roi:{k:'basic',m:'tous',p:.5,r:1,parmi:['cv_gobelot','cv_archer'],max:3},
  cv_contre:{k:'basic',m:'hasard',p:.5,r:1,parmi:['cv_gobelot','cv_archer']},
  cv_garde:{k:'basic',m:'hasard',p:.35,r:1,parmi:['cv_gobelot','cv_archer']},
  cv_ossegrise:{k:'basic',m:'tous',p:.4,r:1,parmi:['cv_gobelot','cv_archer'],max:2}});
}
const outils={escale,get J(){return J},get F(){return F},E,ETAGES,ET,LO,NE,migre,deco,textures,TX,matieres,feu,attise,glo,P_,uvs,TG,fusion,bosse,hh,rd,clamp,lerp,sm,PI2,anim,pause,cine,msg,montreMsg,fondu,jeter,camSize,editeur,equipe,nivBase,regleBox,onglets,sansMarque,has,hit,addEff,pop,log,Nn,foes,allies,tmv,dmg,heal,shield,rnd,placeLibre,tourAnnonce,lire,prog};
window.Caverne={chapitre,outils,CHX,init,hub,lieu,etiquette,vue,apres,actif,frame,salle,x,ia,depart,marques,fin,finBox,butin,REG,RENC,CHAPITRES,ETAGES,NR,
 /* pour les essais seulement */ get __e(){return E},get __b(){return B},xdef,niv,combat,veille,conseil,migre,lire,lie};
})();
