/* Arène des Dragons — Aventure, chapitre 3 : « Les Terres Volcaniques » (fichier à part, branché par essais/patch_volcan.py).
   S'ouvre quand la Côte des Brisants est finie (SV.cote.n >= 10). Trente rencontres en trois zones (Plages de Cendre,
   Forges de Basalte, Cœur de la Caldeira), une règle par rencontre, trois boss à parties ciblables (Vulcanor et ses piliers
   de soufre, Igniferra et ses creusets, Cataclysme en trois phases avec ses geysers et ses ailes de magma).
   Moteur : celui de la caverne (Caverne.chapitre, comme cote.js). Graphismes : ceux d'Antigravity (img/decors/volcan_*,
   models/volcan_ch3/*.glb, animations d'attaque de volcan_attaques_3d.js, reconnues par l'identifiant vc_* des ennemis).
   Sauvegarde : une seule clé, SV.volcan = {n: rencontres gagnées (0 à 30), v: victoires, d: défaites, fin: 1 quand la fin est vue, cv: cinématiques déjà vues}.
   Sans ce fichier, le jeu, la Caverne et la Côte marchent exactement comme avant.
   Tous les chiffres et tous les noms sont dans REG (en tête) : à valider par le propriétaire. */
(()=>{
'use strict';
/* ====================== RÉGLAGES ====================== */
const REG={
 ouvre:10,                                   // rencontres de la Côte à avoir gagnées (10 = Abyssombre battu)
 niv0:72,pas:.5,                            // niveau des ennemis : 72 + 0,5 × (rang de la rencontre) → 72 à 86
 pv:5,atq:3.6,                               // multiplicateurs communs (la Côte est à 2,4 / 1,85, pour des équipes niveau 60)
 zone:[1,1.03,1.06],                         // en plus, par zone (PV et ATQ des ennemis)
 dur:{0:1.3,1:1.3,2:1.9,3:1.15,4:1.2,5:1.3,6:1.35,7:1.3,8:1.3,9:1.42,10:1.3,11:1.18,13:1.05,14:.93,15:.9,16:.85,17:1.15,18:.88,19:.72,20:.88,21:.93,22:1.08,23:.88,24:1.05,25:1.5,26:.93,27:.75,28:.9,29:.72}, // en plus, rencontre par rencontre (rang 0 à 29), réglé par simulation
 hx:{vc_scarabee_magma:.8},ax:{},            // en plus, par ennemi (PV, ATQ)
 sol:{cycle:3,p:.05},                        // sol brûlant : tous les 3 tours ennemis, 5% des PV max aux dragons qui ne sont pas de Feu
 geyser:{cycle:3,coup:.26},                  // geyser annoncé : 26% des PV max du dragon visé (moitié avec DÉF+)
 cendres:{cycle:4,jauge:15},                 // pluie de cendres : −15% de jauge et ATQ− (1 tour) à tous tes dragons
 coulee:{debut:18,p:.04},                    // la lave monte : après 18 tours ennemis, 4% des PV max à tous, un tour ennemi sur deux
 bouclier:.5,                                // un golem ou un gardien debout : les autres ennemis prennent −50%
 chef:1.3,                                   // un chef debout : les autres ennemis frappent 30% plus fort
 meche:3,boum:.14,eclat:.07,                 // scarabée : explose de lui-même à son 3e tour (14% des PV max à tous) ; abattu : 7% à tous
 b1:{eh:10,garde:.3,magma:.05,repousse:4,cycle:3,marteau:.55,erup:.9,p2:.5,rage:16},                       // Vulcanor
 b2:{eh:8,garde2:.4,garde1:.7,fonte:.06,fonteMax:8,repousse:4,chaines:3,pluie:4,pluieP:1.1,p2:.5,renvoi:.2,rage:16},  // Igniferra
 b3:{eh:11,ailes2:.25,ailes1:.55,coeur:1.2,sur:6,erup:1.6,repG:3,p2:.66,p3:.33,foudre:.38,apoc:1.4,rage:20},  // Cataclysme
 rec:(i,L,first)=>{const boss=BOSSI.includes(i),fin=i===NR-1,z=zo(i);
  if(first)return{gold:boss?260+90*L:Math.max(600,120+55*L),gems:boss?(fin?38:25):4+z,chest:fin?'magique':boss?'legende':z===2?'or':i%3===2?'or':'argent',steel:10+Math.floor(L/2)+(boss?25:0),tier:3};
  return{gold:Math.min(320,Math.round((32+16*L)*(boss?1.6:1))),gems:0,chest:null,steel:3+Math.floor(L/4),tier:3}}
};
const NR=30,BOSSI=[9,19,29];
const zo=i=>i<10?0:i<20?1:2;
const ZONES=[
 {id:'cendres',nom:'Les Plages de Cendre',court:'Plages de Cendre',fog:'#5a504b',sky:'#6a5c56',sol:'#3a3434',lum:'#ffb070'},
 {id:'forges',nom:'Les Forges de Basalte',court:'Forges de Basalte',fog:'#55382f',sky:'#5e3c33',sol:'#2a2020',lum:'#ff8a3a'},
 {id:'caldeira',nom:'Le Cœur de la Caldeira',court:'Cœur de la Caldeira',fog:'#563128',sky:'#5c3229',sol:'#1a1010',lum:'#ff5a2a'}
];
let B=null;const C={};
const J=n=>B?B(n):window.Caverne.outils.J(n),F=n=>C[n]||(C[n]=J(n));
const O=()=>window.Caverne.outils;
const hit=(u,t,m)=>F('hit')(u,t,m),addEff=(t,k,n)=>F('addEff')(t,k,n),pop=(u,s,c)=>F('pop')(u,s,c),log=h=>F('log')(h),Nn=u=>F('N')(u),
 has=(u,k)=>u.eff.some(e=>e.k===k),foes=u=>F('foes')(u),allies=u=>F('allies')(u),tmv=(u,x,q)=>F('tm')(u,x,q),dmg=(t,d,c,s)=>F('dmg')(t,d,c,s),
 heal=(t,p)=>F('heal')(t,p),shield=(t,p)=>F('shield')(t,p),enr=(t,x)=>F('en')(t,x,true);
const V_=()=>!!J('V');

/* ====================== LES ENNEMIS (identifiants attendus par volcan_attaques_3d.js) ======================
   Les « look » des 8 monstres et des 3 boss sont ceux de graphisme/volcan_ennemis.json : les futurs modèles .glb s'y adapteront. */
const MORT={onAllyDeath:(a,t)=>mort(t)};
const P_=(o)=>Object.assign({wc:o.c2,eye:'#ffd060',horn:'fin',tip:'fin',spk:'fin',c3:o.c2},o);
const TPL=[
 {id:'vc_salamandre',name:'Salamandre de Braise',role:'Coureuse des cendres',el:'feu',rar:'C',cls:'Assassin',hp:700,atk:118,def:18,spd:146,startTm:30,
  look:{k:'beast',nw:1,glow:1,spk:'cone',c:'#1c1614',c2:'#ff6a1a',c3:'#ffb347',eye:'#ffb347',size:.85,bulk:1.05,neck:.5,snout:.95,tailL:1.35,tr:1.1,hs:1},
  basic:{n:'Morsure de braise',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['claw',{c:['#ff6a1a']}]},
  special:{n:'Dard de braise',cd:3,t:'enemy',d:'150% de dégâts et BRÛLURE (2 tours).',f:(u,t)=>{if(hit(u,t,1.5).ok&&!t.dead)addEff(t,'burn',2)},a:['proj',{c:['#ff6a1a','#ffd060'],arc:.2}]},
  ult:{n:'Traînée ardente',t:'enemy',d:'220% de dégâts.',f:(u,t)=>hit(u,t,2.2),a:['charge',{c:['#ff6a1a']}]},
  passive:{n:'Course de braise',d:'Rapide : elle part avec de l’avance sur tout le monde.'}},
 {id:'vc_golem_basalte',name:'Golem d’Orgues Basaltiques',role:'Rempart de basalte',el:'feu',rar:'R',cls:'Rempart',hp:1700,atk:96,def:52,spd:78,
  look:{k:'human',golem:1,c:'#5c5c62',c2:'#2a2a30',c3:'#ff7a1a',eye:'#ffa040',size:1.5,thick:1.8},
  basic:{n:'Poing de basalte',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['quake',{c:['#5c5c62']}]},
  special:{n:'Orgues sismiques',cd:3,t:'allEnemies',d:'70% de dégâts à tous et DÉF− (1 tour). Il PROVOQUE (1 tour).',f:u=>{foes(u).forEach(x=>{if(hit(u,x,.7).ok&&!x.dead)addEff(x,'defDown',1)});addEff(u,'taunt',1)},a:['quake',{c:['#5c5c62','#ff7a1a']}]},
  ult:{n:'Carapace de lave',t:'self',d:'PROTECTION de 25% et PROVOC (2 tours).',f:u=>{shield(u,.25);addEff(u,'taunt',2)},a:['aura',{c:['#ff7a1a','#2a2a30']}]},
  passive:{n:'Orgues',d:'Lent mais très solide. Dans certaines rencontres, il abrite les autres ennemis (−50%).'}},
 {id:'vc_elem_soufre',name:'Esprit de Soufre',role:'Fumée qui étouffe',el:'lumiere',rar:'R',cls:'Contrôle',hp:820,atk:100,def:22,spd:118,
  look:{k:'human',hat:'hood',c:'#3a3a34',c2:'#c8e03a',c3:'#e8ff5a',eye:'#d8ff4a',size:1,thick:.9},
  basic:{n:'Souffle de soufre',t:'enemy',d:'90% de dégâts et POISON (1 tour).',f:(u,t)=>{if(hit(u,t,.9).ok&&!t.dead)addEff(t,'scandal',1)},a:['proj',{c:['#e8ff5a','#c8e03a'],arc:.3}]},
  special:{n:'Nuage de soufre',cd:3,t:'allEnemies',d:'50% de dégâts à tous et ATQ− (2 tours).',f:u=>foes(u).forEach(x=>{if(hit(u,x,.5).ok&&!x.dead)addEff(x,'offDown',2)}),a:['storm',{c:['#e8ff5a','#3a3a34']}]},
  ult:{n:'Geyser de soufre',t:'allEnemies',d:'130% de dégâts à tous et POISON (2 tours).',f:u=>foes(u).forEach(x=>{if(hit(u,x,1.3).ok&&!x.dead)addEff(x,'scandal',2)}),a:['aoeRain',{c:['#e8ff5a','#c8f03a']}]},
  passive:{n:'Fumée',d:'Affaiblit ton équipe (ATQ−) et l’empoisonne.'}},
 {id:'vc_forgeron_cendre',name:'Forgeron des Cendres',role:'Maître de l’enclume',el:'feu',rar:'E',cls:'Soutien',hp:1150,atk:104,def:38,spd:100,
  look:{k:'human',hat:'helm',arm:1,wp:'sword',c:'#4a3a32',c2:'#2a2018',c3:'#ff8a2a',eye:'#ffa040',size:.95,thick:1.7},
  basic:{n:'Coup d’enclume',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['quake',{c:['#ff8a2a']}]},
  special:{n:'Forge ardente',cd:3,t:'allAllies',d:'ATQ+ (2 tours) et PROTECTION de 10% à tous ses alliés.',f:u=>allies(u).forEach(a=>{addEff(a,'offUp',2);shield(a,.1)}),a:['aura',{c:['#ff8a2a','#ffd060']}]},
  ult:{n:'Marteau en fusion',t:'enemy',d:'200% de dégâts et ÉTOURDIT (1 tour).',f:(u,t)=>{if(hit(u,t,2).ok&&!t.dead)addEff(t,'stun',1)},a:['quake',{c:['#ff8a2a','#ffffff']}]},
  passive:{n:'Trempe',d:'Renforce ses alliés : abats-le avant qu’il ne forge.'}},
 {id:'vc_scarabee_magma',name:'Scarabée de Magma',role:'Bombe à pattes',el:'feu',rar:'C',cls:'Kamikaze',hp:620,atk:92,def:30,spd:112,
  look:{k:'beast',nw:1,glow:1,c:'#2a1c18',c2:'#ff6a1a',c3:'#ffb347',eye:'#ffb347',size:.9,bulk:1.5,neck:.35,snout:.7,tailL:.2,tr:.8,hs:1},
  basic:{n:'Mandibules',t:'enemy',d:'90% de dégâts.',f:(u,t)=>hit(u,t,.9),a:['claw',{c:['#ffb347']}]},
  special:{n:'Jet de lave',cd:3,t:'enemy',d:'120% de dégâts et BRÛLURE (2 tours).',f:(u,t)=>{if(hit(u,t,1.2).ok&&!t.dead)addEff(t,'burn',2)},a:['proj',{c:['#ff6a1a'],arc:.4}]},
  ult:{n:'Déflagration',t:'allEnemies',d:'Il explose : dégâts à toute ton équipe et BRÛLURE (2 tours). Il ne survit pas.',f:u=>boum(u),a:['quake',{c:['#ff6a1a','#ffd060','#ffffff']}]},
  passive:{n:'Mèche courte',d:'À son 3e tour il explose de lui-même (14% des PV max de chacun de tes dragons). Abattu avant, il n’éclabousse que 7%.'}},
 {id:'vc_wyverne_scorie',name:'Wyverne de Scorie',role:'Chasseuse des fumées',el:'ombre',rar:'R',cls:'Attaquant',hp:900,atk:120,def:24,spd:124,evade:.2,
  look:{c:'#221c1e',c2:'#4a2a22',c3:'#ff6a1a',wc:'#3a1a14',eye:'#ffb347',horn:'curved',wing:'bat',tip:'sting',spk:'cone',size:.95,bulk:.85,glow:1},
  basic:{n:'Griffes de scorie',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['claw',{c:['#ff6a1a']}]},
  special:{n:'Plongeon cendré',cd:3,t:'enemy',d:'170% de dégâts au dragon le plus blessé.',f:(u,t)=>{const w=ratio(foes(u))||t;hit(u,w,1.7)},a:['meteor',{c:['#4a2a22','#ff6a1a']}]},
  ult:{n:'Pique de cendres',t:'allEnemies',d:'120% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,1.2)),a:['aoeRain',{c:['#4a2a22','#ff6a1a']}]},
  passive:{n:'En vol',d:'Esquive 20% des attaques.'}},
 {id:'vc_molosse_obsidienne',name:'Molosse d’Obsidienne',role:'Chien de la Caldeira',el:'ombre',rar:'R',cls:'Assassin',hp:960,atk:122,def:26,spd:130,vsBurn:1,
  look:{k:'beast',ears:1,nw:1,glow:1,spk:'crystal',c:'#15151c',c2:'#2a2a36',c3:'#ff7a1a',eye:'#ff4a12',size:1.3,bulk:1.05,neck:.6,snout:.9,tailL:.7,tr:1.3,hs:1.15},
  basic:{n:'Crocs d’obsidienne',t:'enemy',d:'110% de dégâts (+25% sur une cible qui BRÛLE).',f:(u,t)=>hit(u,t,1.1),a:['claw',{c:['#ff7a1a']}]},
  special:{n:'Curée',cd:3,t:'enemy',d:'160% de dégâts et BRÛLURE (2 tours).',f:(u,t)=>{if(hit(u,t,1.6).ok&&!t.dead)addEff(t,'burn',2)},a:['charge',{c:['#15151c','#ff7a1a']}]},
  ult:{n:'Hurlement de la meute',t:'allAllies',d:'ATQ+ (2 tours) à toute la meute et +30% de jauge.',f:u=>allies(u).forEach(a=>{addEff(a,'offUp',2);tmv(a,30,true)}),a:['aura',{c:['#ff4a12','#15151c']}]},
  passive:{n:'Meute',d:'Les molosses attaquent ensemble. Quand l’un tombe, les autres enragent (ATQ+).'}},
 {id:'vc_gardien_creuset',name:'Gardien du Creuset',role:'Chevalier de bronze',el:'feu',rar:'E',cls:'Rempart',hp:1650,atk:100,def:50,spd:88,
  look:{k:'human',hat:'helm',arm:1,wp:'sword',shield:1,c:'#8a5a2a',c2:'#3a2418',c3:'#ff8a2a',eye:'#ffa040',size:1.25,thick:1.35},
  basic:{n:'Hache ardente',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['claw',{c:['#ff8a2a']}]},
  special:{n:'Bouclier-fournaise',cd:3,t:'self',d:'PROVOC (2 tours) et PROTECTION de 25%.',f:u=>{addEff(u,'taunt',2);shield(u,.25)},a:['aura',{c:['#8a5a2a','#ff8a2a']}]},
  ult:{n:'Vague de fournaise',t:'allEnemies',d:'110% de dégâts à tous et BRÛLURE (1 tour).',f:u=>foes(u).forEach(x=>{if(hit(u,x,1.1).ok&&!x.dead)addEff(x,'burn',1)}),a:['wave',{c:['#ff8a2a','#ffd060']}]},
  passive:{n:'Garde',d:'Dans certaines rencontres, il abrite les autres ennemis (−50%).'}},
 /* --- Vulcanor et ses piliers de soufre --- */
 {id:'vc_pilier_soufre',name:'Pilier de soufre',role:'Cristal du bouclier',el:'lumiere',rar:'E',cls:'Soutien',hp:1250,atk:96,def:44,spd:92,
  look:P_({vcF:'pilier',c:'#3a3a30',c2:'#f2d21c',size:1}),
  basic:{n:'Jet de soufre',t:'enemy',d:'70% de dégâts et POISON (1 tour).',f:(u,t)=>{if(hit(u,t,.7).ok&&!t.dead)addEff(t,'scandal',1)},a:['proj',{c:['#f2d21c'],arc:.2}]},
  special:{n:'Jet de soufre',cd:3,t:'enemy',d:'70% de dégâts et POISON (1 tour).',f:(u,t)=>{if(hit(u,t,.7).ok&&!t.dead)addEff(t,'scandal',1)},a:['proj',{c:['#f2d21c'],arc:.2}]},
  ult:{n:'Éruption de soufre',t:'allEnemies',d:'60% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,.6)),a:['aoeRain',{c:['#f2d21c']}]},
  passive:{n:'Bouclier de magma',d:'Tant qu’un pilier tient, Vulcanor prend 70% de dégâts en moins et se couvre de magma (protection) à chacun de ses tours. Un pilier brisé se recristallise 4 tours plus tard.'}},
 {id:'vc_vulcanor',name:'Vulcanor, le Colosse d’Obsidienne',role:'Gardien des Plages de Cendre',el:'feu',rar:'L',cls:'Rempart',hp:1850,atk:124,def:54,spd:90,stunImmune:1,fatalImmune:1,noExec:1,
  look:{k:'human',golem:1,c:'#2a2a30',c2:'#15151a',c3:'#ff7a1a',eye:'#ffa040',size:1.5,thick:1.9},
  basic:{n:'Poing d’obsidienne',t:'enemy',d:'110% de dégâts.',f:(u,t)=>hit(u,t,1.1),a:['quake',{c:['#ff7a1a']}]},
  special:{n:'Éruption des piliers',cd:3,t:'allEnemies',d:'90% de dégâts à tous et BRÛLURE (2 tours).',f:u=>foes(u).forEach(x=>{if(hit(u,x,REG.b1.erup).ok&&!x.dead)addEff(x,'burn',2)}),a:['aoeRain',{c:['#f2d21c','#ff7a1a']}]},
  ult:{n:'Marteau de la Caldeira',t:'enemy',d:'Annoncé un tour avant : 55% des PV max du dragon visé (moitié avec DÉF+) et ÉTOURDI.',f:(u,t)=>marteau(u,t),a:['quake',{c:['#ffffff','#ff7a1a']}]},
  passive:{n:'Colosse',d:'Ses 2 piliers de soufre le protègent (−70%) et le couvrent de magma. Tous les 3 tours il lève son marteau sur ton dragon le plus fort. Sous 50%, les piliers se reforment et la terre crache le soufre. Insensible à l’étourdissement et aux coups fatals.'}},
 /* --- Igniferra et ses creusets --- */
 {id:'vc_creuset',name:'Creuset vivant',role:'Cuve de métal fondu',el:'feu',rar:'E',cls:'Soutien',hp:1300,atk:98,def:40,spd:96,
  look:P_({vcF:'creuset',c:'#3a2a22',c2:'#ff7a1a',size:1}),
  basic:{n:'Éclaboussure',t:'enemy',d:'60% de dégâts.',f:(u,t)=>hit(u,t,.6),a:['proj',{c:['#ff7a1a'],arc:.4}]},
  special:{n:'Fonte',cd:1,t:'enemy',d:'60% de dégâts et DÉF− (2 tours) à ton dragon le plus résistant ; Igniferra frappe 6% plus fort (jusqu’à 8 fois).',f:(u,t)=>fonte(u,t),a:['proj',{c:['#ff7a1a','#ffd060'],arc:.4}]},
  ult:{n:'Coulée',t:'allEnemies',d:'60% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,.6)),a:['wave',{c:['#ff7a1a']}]},
  passive:{n:'Fournaise',d:'Chaque creuset fait fondre ta défense et nourrit Igniferra. Tant qu’ils brûlent, elle prend moins de dégâts.'}},
 {id:'vc_igniferra',name:'Igniferra, la Matriarche des Forges',role:'Reine des fonderies',el:'feu',rar:'L',cls:'Meneur',hp:1950,atk:126,def:52,spd:100,stunImmune:1,fatalImmune:1,noExec:1,
  look:{k:'human',hat:'helm',arm:1,cape:1,c:'#8a5a2a',c2:'#3a2018',c3:'#ff7a1a',eye:'#ffb347',size:1.45,thick:1.25},
  basic:{n:'Chaînes de la forge',t:'enemy',d:'100% de dégâts. Tous les 3 tours : ENCHAÎNE le dragon le plus chargé en énergie (ÉTOURDI 2 tours).',f:(u,t)=>chaines(u,t),a:['claw',{c:['#ffd060','#ff7a1a']}]},
  special:{n:'Pluie de métal fondu',cd:3,t:'allEnemies',d:'Annoncée un tour avant : 110% de dégâts à tous et BRÛLURE (2 tours).',f:u=>foes(u).forEach(x=>{if(hit(u,x,REG.b2.pluieP).ok&&!x.dead)addEff(x,'burn',2)}),a:['aoeRain',{c:['#ffd060','#ff7a1a']}]},
  ult:{n:'Pluie de métal fondu',t:'allEnemies',d:'110% de dégâts à tous et BRÛLURE (2 tours).',f:u=>foes(u).forEach(x=>{if(hit(u,x,REG.b2.pluieP).ok&&!x.dead)addEff(x,'burn',2)}),a:['aoeRain',{c:['#ffd060','#ff7a1a']}]},
  passive:{n:'Matriarche',d:'Ses creusets la protègent (−60% avec deux, −30% avec un) et la renforcent. Sous 50%, son cœur-fournaise renvoie 20% des coups et les creusets se rallument. Insensible à l’étourdissement et aux coups fatals.'}},
 /* --- Cataclysme, ses geysers et ses ailes --- */
 {id:'vc_geyser_eruptif',name:'Geyser éruptif',role:'Bouche du volcan',el:'feu',rar:'E',cls:'Soutien',hp:1250,atk:96,def:40,spd:104,
  look:P_({vcF:'geyser',c:'#2a2024',c2:'#ff5a1a',size:1}),
  basic:{n:'Jet brûlant',t:'enemy',d:'70% de dégâts. Fait monter la SURCHAUFFE.',f:(u,t)=>hit(u,t,.7),a:['proj',{c:['#ff5a1a'],arc:.5}]},
  special:{n:'Jet brûlant',cd:3,t:'enemy',d:'70% de dégâts.',f:(u,t)=>hit(u,t,.7),a:['proj',{c:['#ff5a1a'],arc:.5}]},
  ult:{n:'Colonne de feu',t:'allEnemies',d:'80% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,.8)),a:['aoeRain',{c:['#ff5a1a']}]},
  passive:{n:'Surchauffe',d:'Chaque tour d’un geyser fait monter la surchauffe ; à 6, Cataclysme provoque une éruption. Chaque geyser abattu la fait baisser de 2. Il se rouvre 3 tours plus tard.'}},
 {id:'vc_aile_magma',name:'Aile de magma',role:'Aile du Dragon-Volcan',el:'feu',rar:'E',cls:'Attaquant',hp:1350,atk:110,def:36,spd:110,
  look:P_({vcF:'aile',c:'#2a2024',c2:'#ff7a2a',size:1}),
  basic:{n:'Rafale de cendres',t:'enemy',d:'90% de dégâts.',f:(u,t)=>hit(u,t,.9),a:['wave',{c:['#ff7a2a']}]},
  special:{n:'Battement brûlant',cd:3,t:'allEnemies',d:'70% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,.7)),a:['wave',{c:['#ff7a2a','#ffd060']}]},
  ult:{n:'Battement brûlant',t:'allEnemies',d:'90% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,.9)),a:['wave',{c:['#ff7a2a']}]},
  passive:{n:'Aile',d:'Tant que les ailes battent, Cataclysme prend 75% de dégâts en moins (45% avec une seule).'}},
 {id:'vc_cataclysme',name:'Cataclysme, le Dragon-Volcan Primordial',role:'Le cœur de la montagne',el:'feu',rar:'L',cls:'Meneur',hp:2150,atk:132,def:56,spd:104,stunImmune:1,fatalImmune:1,noExec:1,
  look:{k:'human',hat:'helm',arm:1,cape:1,c:'#2a2024',c2:'#ff5a1a',c3:'#ffb347',eye:'#ffd08a',size:1.7,thick:1.5},
  basic:{n:'Foudre volcanique',t:'enemy',d:'100% de dégâts. En phase 2, frappe les dragons marqués (38% de leurs PV max, moitié avec DÉF+).',f:(u,t)=>foudre(u,t),a:['bolt',{c:['#ffffff','#ff5a1a']}]},
  special:{n:'Éruption',cd:3,t:'allEnemies',d:'Quand la surchauffe est pleine : 160% à tous et BRÛLURE (2 tours).',f:u=>foes(u).forEach(x=>{if(hit(u,x,REG.b3.erup).ok&&!x.dead)addEff(x,'burn',2)}),a:['aoeRain',{c:['#ff5a1a','#ffd060']}]},
  ult:{n:'Apocalypse de la Caldeira',t:'allEnemies',d:'Phase 3, annoncée un tour avant : 140% de dégâts à tous.',f:u=>{foes(u).forEach(x=>hit(u,x,REG.b3.apoc));if(V_()){F('shake')(900);F('flash')('#ff5a1a55')}},a:['aoeRain',{c:['#ffffff','#ff5a1a']}]},
  passive:{n:'Dragon-Volcan',d:'Phase 1 : ses ailes le protègent, ses geysers font monter la surchauffe. Phase 2 (66%) : les ailes renaissent, la foudre marque deux dragons. Phase 3 (33%) : le cœur s’ouvre (il prend plus de dégâts) mais l’apocalypse tombe tous les 2 tours. Insensible à l’étourdissement et aux coups fatals.'}}
].map(t=>Object.assign(t,MORT));
const IDS=TPL.map(t=>t.id);
const PROT=['vc_golem_basalte','vc_gardien_creuset'];

/* ====================== LES RENCONTRES ====================== */
const SA={id:'vc_salamandre'},GO={id:'vc_golem_basalte'},ES={id:'vc_elem_soufre'},FO={id:'vc_forgeron_cendre'},SC={id:'vc_scarabee_magma',r:'mn'},
 WY={id:'vc_wyverne_scorie'},MO={id:'vc_molosse_obsidienne'},GA={id:'vc_gardien_creuset'},FOc={id:'vc_forgeron_cendre',chef:1},ESc={id:'vc_elem_soufre',chef:1},GAc={id:'vc_gardien_creuset',chef:1},
 PI={id:'vc_pilier_soufre',r:'ch'},VU={id:'vc_vulcanor',r:'boss',b:'b1'},CR={id:'vc_creuset',r:'ch'},IG={id:'vc_igniferra',r:'boss',b:'b2'},
 GE={id:'vc_geyser_eruptif',r:'ch'},AI={id:'vc_aile_magma',r:'ch'},CA={id:'vc_cataclysme',r:'boss',b:'b3'};
const REGLES={
 sol:{n:'Sol brûlant',d:()=>`Tous les ${REG.sol.cycle} tours ennemis, le sol brûle tes dragons qui ne sont pas de Feu (${Math.round(REG.sol.p*100)}% de leurs PV max).`},
 geyser:{n:'Geysers',d:()=>`Tous les ${REG.geyser.cycle} tours ennemis, un geyser jaillit sous ton dragon le plus en forme (${Math.round(REG.geyser.coup*100)}% de ses PV max, moitié avec DÉF+). Il est annoncé un tour avant.`},
 meche:{n:'Mèches courtes',d:()=>`Chaque scarabée explose à son ${REG.meche}e tour (${Math.round(REG.boum*100)}% des PV max de toute ton équipe). Abattu avant, il n’éclabousse que ${Math.round(REG.eclat*100)}%.`},
 bouclier:{n:'Rempart',d:()=>`Tant qu’un golem ou un gardien est debout, les autres ennemis prennent ${Math.round((1-REG.bouclier)*100)}% de dégâts en moins. Abats le rempart d’abord.`},
 chef:{n:'Le chef',d:()=>`Tant que le chef (marqué) est debout, les autres ennemis frappent ${Math.round((REG.chef-1)*100)}% plus fort. Abats-le en premier.`},
 cendres:{n:'Pluie de cendres',d:()=>`Tous les ${REG.cendres.cycle} tours ennemis, les cendres retirent ${REG.cendres.jauge}% de jauge et donnent ATQ− (1 tour) à tous tes dragons.`},
 coulee:{n:'La lave monte',d:()=>`Après ${REG.coulee.debut} tours ennemis, la lave monte : ${Math.round(REG.coulee.p*100)}% des PV max à tous tes dragons, un tour ennemi sur deux. Ne traîne pas.`},
 meute:{n:'Meute',d:()=>'Les molosses attaquent ensemble, et quand l’un tombe les autres enragent (ATQ+). Abats-les vite, ou tous à la fois.'},
 embuscade:{n:'Embuscade',d:()=>'Ils t’attendaient : les ennemis jouent les premiers, en deux vagues.'},
 renforts:{n:'Renforts',d:()=>'Quand une vague tombe, la suivante arrive. Garde une ultime pour la fin.'},
 vol:{n:'Ciel de scories',d:()=>'Les wyvernes esquivent 20% des coups. Les attaques de zone ne ratent pas leur cible principale plus souvent : vise juste.'}
};
const RENC=[
 /* ---- Zone 1 : les Plages de Cendre ---- */
 {id:'rivage',t:'Le rivage noir',txt:'Le sable est noir et chaud. Des salamandres glissent entre les orgues de basalte.',k:['sol'],v:[[SA,SA,SC,SA]]},
 {id:'bassins',t:'Les bassins de soufre',txt:'Des sources jaunes bouillonnent. La fumée prend forme et te regarde.',k:['geyser'],v:[[ES,SA,ES,SA]]},
 {id:'epave',t:'L’épave calcinée',txt:'Un navire échoué fume encore. Sous la coque, des carapaces luisent.',k:['meche'],v:[[SC,SC,GO,SC,SC]]},
 {id:'orgues',t:'Les orgues de basalte',txt:'Des colonnes hexagonales, hautes comme des tours. L’une d’elles se met à marcher.',k:['bouclier'],v:[[SA,GO,ES,SA]]},
 {id:'brume',t:'La brume chaude',txt:'On ne voit plus ses griffes. Quelque chose rampe dans la vapeur.',k:['embuscade'],amb:1,caps:['Dans la brume','Les gardiens du gué'],v:[[SA,SC,SA],[ES,GO,ES]]},
 {id:'gue',t:'Le gué de cendre',txt:'Le ciel grisonne. Une neige chaude tombe sans bruit.',k:['cendres'],v:[[SA,SC,ES,SC,SA]]},
 {id:'fumerolles',t:'Les fumerolles',txt:'Un esprit plus grand que les autres guide la fumée.',k:['chef'],v:[[ESc,GO,SA,SA]]},
 {id:'col',t:'Le col des orgues',txt:'Le passage se resserre. Les orgues se réveillent par rangées.',k:['renforts'],caps:['L’entrée du col','Le cœur du col'],v:[[GO,SA,SA],[GO,SC,SC,ES]]},
 {id:'porte1',t:'La porte de Vulcanor',txt:'Deux piliers de soufre brillent au loin. La lave suinte entre les dalles.',k:['coulee'],v:[[GO,SA,ES,SA,SC]]},
 {id:'vulcanor',t:'Le trône de Vulcanor',txt:'Un colosse d’obsidienne se lève entre deux piliers de soufre. Son marteau est une enclume.',boss:1,v:[[PI,VU,PI]]},
 /* ---- Zone 2 : les Forges de Basalte ---- */
 {id:'viaduc',t:'Le viaduc de lave',txt:'Une arche de basalte au-dessus d’un fleuve de feu. Le pont est brûlant.',k:['sol'],v:[[FO,SA,MO,SA]]},
 {id:'enclumes',t:'Le champ des enclumes',txt:'Le bruit des marteaux. Un forgeron donne les ordres.',k:['chef'],v:[[GA,FOc,MO,SA]]},
 {id:'meute',t:'La meute d’obsidienne',txt:'Des yeux orange dans la fumée. Trois, puis quatre.',k:['meute'],v:[[MO,MO,SA,MO]]},
 {id:'jets',t:'Les jets de lave',txt:'Le sol se fend : la lave jaillit par à-coups.',k:['geyser'],v:[[WY,FO,MO,WY]]},
 {id:'fourneau',t:'Le grand fourneau',txt:'Un chevalier de bronze garde la porte du haut-fourneau.',k:['bouclier'],v:[[MO,GA,FO,MO]]},
 {id:'chaines',t:'Les chaînes chauffées',txt:'Des chaînes rouges pendent du plafond. Elles bougent toutes seules.',k:['embuscade'],amb:1,caps:['Sous les chaînes','La garde des forges'],v:[[MO,SA,MO],[GA,FO,WY]]},
 {id:'ciel',t:'Le ciel de scories',txt:'Des ailes noires tournent au-dessus des cheminées.',k:['vol','cendres'],v:[[WY,WY,FO,WY]]},
 {id:'fonderie',t:'La fonderie',txt:'Les moules s’ouvrent : il en sort des soldats.',k:['renforts'],caps:['La coulée','Les moules'],v:[[GA,MO,MO],[FO,WY,SC,WY]]},
 {id:'porte2',t:'La porte des Forges',txt:'Le dernier gardien, et derrière lui la chaleur d’une reine.',k:['coulee','chef'],v:[[GA,FOc,MO,WY,MO]]},
 {id:'igniferra',t:'La fonderie d’Igniferra',txt:'Une wyverne cuirassée d’airain, la poitrine en fournaise. Deux creusets vivants bouillonnent à ses côtés.',boss:1,v:[[CR,IG,CR]]},
 /* ---- Zone 3 : le Cœur de la Caldeira ---- */
 {id:'anneau',t:'L’anneau d’obsidienne',txt:'Le bord du cratère. Le sol est du verre noir, brûlant.',k:['sol'],v:[[MO,WY,GA,WY,MO]]},
 {id:'cristaux',t:'Les cristaux flottants',txt:'Des cristaux de magma flottent dans l’air et crachent des éclairs.',k:['geyser'],v:[[ES,WY,ES,GO]]},
 {id:'gardiens',t:'Les gardiens du cratère',txt:'Deux chevaliers de bronze, épaule contre épaule.',k:['bouclier'],v:[[GA,MO,GA,FO]]},
 {id:'pluie',t:'La pluie de feu',txt:'Le ciel est rouge et or. Il pleut des braises.',k:['cendres','chef'],v:[[FOc,WY,SC,WY,SC]]},
 {id:'horde',t:'La horde',txt:'Toute la montagne descend contre toi.',k:['renforts'],caps:['Les premiers','La meute','Les gardes'],v:[[SA,SA,SC,SC],[MO,MO,WY],[GA,GO,FO]]},
 {id:'coeur',t:'Le cœur qui bat',txt:'Le sol bat comme un cœur. Les scarabées roulent vers toi.',k:['meche','bouclier'],v:[[SC,GO,SC,GO,SC]]},
 {id:'trone',t:'Le trône brisé',txt:'Un trône d’obsidienne fendu. Quelqu’un s’y est assis avant toi.',k:['embuscade'],amb:1,caps:['Les ombres du trône','La garde du trône'],v:[[WY,MO,WY],[GA,ES,GA]]},
 {id:'ciel2',t:'Le ciel rouge',txt:'Les éclairs volcaniques déchirent la fumée.',k:['geyser','cendres'],v:[[WY,ES,WY,MO,WY]]},
 {id:'seuil',t:'Le seuil de la Caldeira',txt:'Au-delà, le cœur de la montagne. Il respire.',k:['coulee','chef'],v:[[GA,MO,FOc,WY,GO]]},
 {id:'cataclysme',t:'Le cœur de Cataclysme',txt:'Le volcan ouvre les yeux. Un dragon de roche et de plasma, grand comme la montagne, déploie ses ailes de magma.',boss:1,v:[[AI,GE,CA,GE,AI]]}
];
const BREG={vulcanor:{n:'Vulcanor, le Colosse d’Obsidienne',d:()=>`Ses 2 piliers de soufre le protègent (−${Math.round((1-REG.b1.garde)*100)}%) et le couvrent de magma à chacun de ses tours ; un pilier brisé se recristallise ${REG.b1.repousse} tours plus tard. Tous les ${REG.b1.cycle} tours il lève son marteau sur ton dragon le plus fort (annoncé : DÉF+ ou protection). Sous ${REG.b1.p2*100}%, les piliers se reforment et le soufre jaillit.`},
 igniferra:{n:'Igniferra, la Matriarche des Forges',d:()=>`Ses 2 creusets la protègent (−60% / −30%) et, à chacun de leurs tours, font fondre ta défense et la renforcent (+${Math.round(REG.b2.fonte*100)}% d’ATQ, ${REG.b2.fonteMax} fois au plus). Tous les ${REG.b2.chaines} tours, elle enchaîne ton dragon le plus chargé ; tous les ${REG.b2.pluie}, pluie de métal fondu (annoncée). Sous ${REG.b2.p2*100}%, elle renvoie ${Math.round(REG.b2.renvoi*100)}% des coups.`},
 cataclysme:{n:'Cataclysme, le Dragon-Volcan Primordial',d:()=>`Phase 1 : 2 ailes le protègent (−75%), 2 geysers font monter la SURCHAUFFE (à ${REG.b3.sur} : éruption sur toute ton équipe ; un geyser abattu la fait baisser de 2). Phase 2 (${Math.round(REG.b3.p2*100)}%) : les ailes renaissent et la foudre marque 2 dragons (annoncé). Phase 3 (${Math.round(REG.b3.p3*100)}%) : le cœur s’ouvre, l’apocalypse tombe tous les 2 tours (annoncée).`}};
RENC.forEach(e=>{if(e.boss)e.regle={n:BREG[e.id].n,get d(){return BREG[e.id].d()}};else{const ks=e.k;e.regle={n:ks.map(k=>REGLES[k].n).join(' · '),get d(){return ks.map(k=>REGLES[k].d()).join(' ')}}}});
const CONSEIL={sol:'Des dragons de Feu ne craignent pas le sol ; sinon, un soigneur de zone.',geyser:'Donne DÉF+ ou une protection au dragon annoncé.',meche:'Abats les scarabées avant leur 3e tour, avec des attaques de zone.',
 bouclier:'Abats le golem ou le gardien d’abord : tant qu’il tient, les autres ne prennent presque rien.',chef:'Vise le chef marqué en premier.',cendres:'Prends un soigneur et garde tes ultimes : la jauge recule souvent.',
 coulee:'Frappe fort et vite : au bout de 18 tours ennemis, la lave te ronge.',meute:'Les attaques de zone et les étourdissements cassent la meute.',embuscade:'Ils jouent en premier : un soigneur ou une protection de groupe aide beaucoup.',
 renforts:'Garde une ultime pour la dernière vague.',vol:'Les dragons d’Eau frappent fort ici : le Feu des forges leur résiste mal.'};

/* ====================== progression, niveaux ====================== */
const prog=()=>{const SV=J('SV');if(!SV.volcan||typeof SV.volcan!=='object')SV.volcan={n:0,v:0,d:0,fin:0};return SV.volcan};
const lire=()=>{const SV=J('SV'),c=(SV&&SV.volcan)||{};return{n:Math.max(0,Math.min(NR,c.n|0)),fin:c.fin|0}};
const ouvert=()=>{const SV=J('SV');return!!(SV&&SV.cote&&(SV.cote.n|0)>=REG.ouvre)};
const niv=i=>REG.niv0+Math.round(i*REG.pas);
function xdef(i){
 const e=RENC[i],L=niv(i),z=zo(i);let k=0;const chefK=[];
 const mk=s=>{const du=(REG.dur[i]||1)*REG.zone[z],x={id:s.id,l:L,k:++k,hx:REG.pv*du*(REG.hx[s.id]||1),ax:REG.atq*du*(REG.ax[s.id]||1)};if(s.r==='mn')x.mn=1;if(s.r==='ch')x.ch=1;if(s.r==='boss'){x.boss=true;x.eh=REG[s.b].eh}if(s.chef)chefK.push(k);return x};
 return{i,id:e.id,t:e.t,txt:e.txt,regle:e.regle,k:e.k||[],L,waves:e.v.map(w=>w.map(mk)),caps:e.caps||e.v.map(()=>e.t),amb:!!e.amb,quote:'',boss:!!e.boss,chefK};
}
/* modèles 3D d'Antigravity des 11 ennemis (models/volcan_ch3/boss|mobs, lus par creatures_boss_3d.js) : la page les laisse passer
   par sa sorte « vc » (essais/patch_volcan.py) seulement une fois chargés ; avant un combat on leur laisse 4 s au plus, sinon l'aspect de repli */
let ATT=0;
/* cinématiques d'Antigravity (volcan_cinematiques.js, window.VolcanCine) : ouverture du chapitre et entrée de chaque boss, une seule fois */
function cinema(id,suite){const VC=window.VolcanCine,c=prog();if(!VC||!VC.jouer||!V_()||!VC.SCENES||!VC.SCENES[id])return false;c.cv=c.cv||[];if(c.cv.indexOf(id)>=0)return false;
 c.cv.push(id);F('save')();let fait=0;const go=()=>{if(fait)return;fait=1;suite&&suite()};try{Promise.resolve(VC.jouer(id)).then(go,go)}catch(e){go()}return true}
function attendre(i,suite){
 const W=window.VcB3;if(!W||!V_()||ATT)return!!ATT;const ids=[];RENC[i].v.forEach(w=>w.forEach(s=>{if(!/^vc_(pilier|creuset|geyser|aile)/.test(s.id)&&!W.ok(s.id)&&ids.indexOf(s.id)<0)ids.push(s.id)}));
 if(!ids.length)return false;W.pre();ATT=1;const E0=O().E,g0=E0.gen,t0=Date.now(),el=document.createElement('div');el.className='b3att';el.textContent='Chargement des monstres…';
 el.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483001;padding:12px 22px;border-radius:12px;background:rgba(20,10,8,.9);color:#ffd8b0;font-weight:700;pointer-events:none';document.body.appendChild(el);
 const kd=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();fin(0)}},fin=go=>{clearInterval(t);el.remove();document.removeEventListener('keydown',kd,true);ATT=0;if(go)suite()};document.addEventListener('keydown',kd,true);
 const t=setInterval(()=>{if(E0.gen!==g0||J('G'))return fin(0);if(ids.every(id=>W.ok(id))||Date.now()-t0>4000)fin(1)},120);return true;
}
function combat(i,deja){
 if(window.Guilde&&Guilde.pris&&Guilde.pris())return;
 const SV=J('SV'),c=lire();if(!ouvert()||!(i>=0&&i<NR)||i>c.n)return;
 if(!deja&&RENC[i].boss&&i>=c.n&&cinema('volcan_boss_'+RENC[i].id,()=>combat(i)))return;
 if(!deja&&attendre(i,()=>combat(i,1)))return;
 const team=O().equipe().map(id=>({id,l:SV.owned[id].l,s:SV.owned[id].s,g:F('gearB')(id)}));if(!team.length)return;
 const d=xdef(i);ST.pend=null;O().E.ch=3;
 if(F('beginBattle')('solo',[team,d.waves[0]],'caverne',['Toi','Le Volcan'],{kind:'cav',cavC:3,cavI:i,waves:d.waves,wave:0,stage:0,xd:d,envv:0})===false)return;
 const G=J('G');if(d.amb)G.units.forEach(u=>{if(u.team)u.tm=60});
 G.log=[V_()&&!F('SHORT')()?`<b>${d.t}</b>`:`<b>${d.t}</b> — <b>${d.regle.n}</b> : ${d.regle.d}`];
 if(V_()){const g=G;setTimeout(()=>{if(J('G')===g&&!d.boss)F('banner')(d.t,1,ZONES[zo(i)].court+' · rencontre '+(i+1)+' / '+NR)},500);setTimeout(()=>{if(J('G')===g&&!g.over&&!d.boss)F('banner')(d.regle.n,1,'Règle de la rencontre')},2600)}
 F('render')();
}
const BPL={vulcanor:{vc_vulcanor:5,vc_pilier_soufre:[0,2]},igniferra:{vc_igniferra:5,vc_creuset:[0,2]},cataclysme:{vc_cataclysme:5,vc_geyser_eruptif:[1,3],vc_aile_magma:[0,4]}};
const SCB={vc_vulcanor:1.1,vc_igniferra:1.1,vc_cataclysme:.95,vc_pilier_soufre:1.25,vc_creuset:1.2,vc_geyser_eruptif:1.2,vc_aile_magma:1.1};
function depart(G){
 const d=G.xd;ANIMS.length=0;
 G.vc={i:G.cavI,r:d.id,k:d.k,L:d.L,ph:1,nk:0,tk:0,rage:0,coups:0,cible:null,gey:null,fonte:0,sur:0,erup:0,marques:null,apoc:0,coulee:0,repousses:0,renait:0};
 G.cav=G.vc;
 G.units.forEach(u=>{if(u.team!==1)return;u.vcA0=u.atk;const kk=+String(u.uid).split('-').pop();if(d.chefK.includes(kk))u.vcChef=1});
 const pl=BPL[d.id];
 if(pl){const tk={};G.units.forEach(u=>{if(u.team!==1)return;const p=pl[u.tpl.id];if(p==null)return;if(Array.isArray(p)){tk[u.tpl.id]=(tk[u.tpl.id]|0);u.slot=p[tk[u.tpl.id]++]??u.slot}else u.slot=p});
  G.units.forEach(u=>{if(u.team===1&&SCB[u.tpl.id])u.sc=SCB[u.tpl.id]});
  if(V_()){const g=G,b=G.units.find(x=>x.boss);setTimeout(()=>entreeBoss(g,b,d),350)}}
}
function entreeBoss(g,b,d){
 if(J('G')!==g||!b||!b.m)return;const m=b.m,s0=m.outer.scale.x;m.outer.scale.setScalar(s0*.25);
 F('tw')(1300,p=>m.outer.scale.setScalar(s0*(.25+.75*p)),F('easeOut')||(p=>p));F('shake')(900);F('flash')('#ff7a1a66');F('sfx')('ult');
 try{F('burstAt')(F('wp')(b,1.2),'#ff7a1a',40,2.2);F('ringFx')(F('upos')(b),'#ffd060',9,1100)}catch(e){}
 F('banner')(b.tpl.name.split(',')[0],1,b.tpl.role);
 setTimeout(()=>{if(J('G')===g&&!g.over)F('banner')(d.regle.n.split(',')[0],1,'Lis ses mécaniques en haut à droite')},2600);
}

/* ====================== mécaniques ====================== */
const ici=()=>{const G=J('G');return G&&G.kind==='cav'&&G.cavC===3&&G.vc?G.vc:null};
const nbV=ids=>{const G=J('G');return G?G.units.filter(x=>x.team===1&&!x.dead&&ids.includes(x.tpl.id)).length:0};
const ratio=vs=>vs.slice().sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
const fort=vs=>vs.slice().sort((a,b)=>b.hp/b.max-a.hp/a.max||b.atk-a.atk)[0];
const moi=()=>{const G=J('G');return G?G.units.filter(x=>x.team===0&&!x.dead):[]};
const boss=()=>{const G=J('G');return G&&G.units.find(x=>x.team===1&&!x.dead&&x.boss)};
/* défense dynamique : remparts, piliers, creusets, ailes, cœur ouvert */
function getters(){
 const by=id=>F('byId')(id);
 IDS.forEach(id=>{const c=by(id);if(!c||c.vcG)return;c.vcG=1;const d0=c.def;
  Object.defineProperty(c,'def',{configurable:true,get:()=>{const R=ici();if(!R)return d0;let m=1;
   if(R.k.includes('bouclier')&&!PROT.includes(id)&&!c.boss&&nbV(PROT))m*=REG.bouclier;
   if(id==='vc_vulcanor'&&nbV(['vc_pilier_soufre']))m*=REG.b1.garde;
   if(id==='vc_igniferra'){const n=nbV(['vc_creuset']);m*=n>=2?REG.b2.garde2:n===1?REG.b2.garde1:1}
   if(id==='vc_cataclysme'){const n=nbV(['vc_aile_magma']);m*=n>=2?REG.b3.ailes2:n===1?REG.b3.ailes1:1;if(R.ph>=3)m*=REG.b3.coeur}
   return m===1?d0:Math.max(-60,(100+d0)/m-100)}})});
 const ig=by('vc_igniferra');if(ig&&!ig.vcT){ig.vcT=1;Object.defineProperty(ig,'thorns',{configurable:true,get:()=>{const R=ici();return R&&R.r==='igniferra'&&R.ph>=2?REG.b2.renvoi:0}})}
}
function boum(u){
 if(u.dead)return;u.vcBoum=1;const G=J('G');
 G.units.filter(x=>x.team===0&&!x.dead).forEach(x=>{dmg(x,Math.max(1,Math.round(x.max*REG.boum)),false,'déflagration');if(!x.dead)addEff(x,'burn',2)});
 log(`<b>${Nn(u)} explose !</b>`);if(V_()){F('flash')('#ff7a1a55');F('shake')(500)}
 if(!u.dead)dmg(u,u.hp+u.sh+1,false,'mèche');
}
function mort(t){
 if(t.vcMort)return;t.vcMort=1;const G=J('G'),R=ici();if(!R)return;const id=t.tpl.id;
 if(id==='vc_scarabee_magma'&&!t.vcBoum){G.units.filter(x=>x.team===0&&!x.dead).forEach(x=>dmg(x,Math.max(1,Math.round(x.max*REG.eclat)),false,'éclats de lave'));log(`Le scarabée éclate : des éclats de lave volent.`)}
 if(id==='vc_molosse_obsidienne')G.units.filter(x=>x.team===1&&!x.dead&&x.tpl.id===id).forEach(x=>{addEff(x,'offUp',2);pop(x,'ENRAGE','debuff')});
 if(id==='vc_pilier_soufre'){t.vcRep=REG.b1.repousse;log(`Le pilier se brise : il se recristallisera dans ${REG.b1.repousse} tours de Vulcanor.`)}
 if(id==='vc_creuset'){t.vcRep=REG.b2.repousse;log(`Le creuset se fend : il se rallumera dans ${REG.b2.repousse} tours d’Igniferra.`)}
 if(id==='vc_geyser_eruptif'){t.vcRep=REG.b3.repG;R.sur=Math.max(0,R.sur-2);log(`Un geyser se bouche : <b>la surchauffe baisse (${R.sur}/${REG.b3.sur})</b>.`)}
 if(id==='vc_aile_magma')log('Une aile de magma s’effondre.');
 if(t.vcChef){log(`<b>Le chef tombe</b> : les autres ennemis perdent leur rage.`);if(V_())F('banner')('Le chef est tombé',1,'Les autres frappent moins fort')}
}
function repousse(x){
 const G=J('G');if(!G||G.over)return null;const sl=x.slot;const k=G.units.indexOf(x);if(k<0)return null;
 if(x.m)F('rm')(x.m.outer);G.units.splice(k,1);
 const R=G.vc,s={id:x.tpl.id,l:R.L,k:900+(++R.nk),hx:REG.pv*REG.zone[zo(R.i)],ax:REG.atq*REG.zone[zo(R.i)],ch:1};const u=F('mkUnit')(s,1,sl);u.tm=20;u.sc=x.sc;u.vcA0=u.atk;G.units.push(u);R.repousses++;
 if(V_()){u.m=F('buildChar')(u);habille(u.m,u.tpl.look);F('waveIntro')([u])}
 pop(u,'SE REFORME','debuff');return u;
}
function repousses(ids,tout){const G=J('G');let n=0;G.units.filter(x=>x.team===1&&x.dead&&ids.includes(x.tpl.id)&&(tout||x.vcRep>0)).forEach(x=>{if(!tout)x.vcRep--;if((tout||x.vcRep===0)&&repousse(x))n++});
 if(n){log(`<b>${n>1?n+' parties se reforment':'Une partie se reforme'}</b> !`);if(V_())F('banner')('Ça se reforme !',1,'Brise-les de nouveau')}return n}
function marteau(u,t){
 const R=ici(),c=R&&R.cible&&!R.cible.dead?R.cible:t;if(R)R.cible=null;if(!c||c.dead)return;
 dmg(c,Math.max(1,Math.round(c.max*REG.b1.marteau*(has(c,'defUp')?.5:1))),false,'marteau');if(!c.dead)addEff(c,'stun',1);
 log(`<b>Le marteau de la Caldeira</b> s’abat sur ${Nn(c)} !`);if(V_()){F('shake')(700);F('flash')('#ffffff55')}
}
function fonte(u,t){
 const R=ici(),v=moi().slice().sort((a,b)=>b.tpl.def-a.tpl.def)[0]||t;if(!v)return;
 if(hit(u,v,.6).ok&&!v.dead)addEff(v,'defDown',2);
 if(R&&R.fonte<REG.b2.fonteMax){R.fonte++;const ig=boss();if(ig)pop(ig,'FONTE ×'+R.fonte,'debuff')}
}
function chaines(u,t){
 const R=ici();if(R&&R.chaine){R.chaine=0;const v=moi().slice().sort((a,b)=>b.en-a.en)[0]||t;if(hit(u,v,1).ok&&!v.dead){addEff(v,'stun',2);pop(v,'ENCHAÎNÉ','debuff');log(`Igniferra <b>enchaîne ${Nn(v)}</b> !`)}return}
 hit(u,t,1);
}
function foudre(u,t){
 const R=ici();if(R&&R.marques){const L=R.marques.filter(x=>!x.dead);R.marques=null;
  L.forEach(x=>{dmg(x,Math.max(1,Math.round(x.max*REG.b3.foudre*(has(x,'defUp')?.5:1))),false,'foudre volcanique')});log('<b>La foudre volcanique</b> tombe sur les dragons marqués !');if(V_())F('flash')('#ffffff88');return}
 hit(u,t,1);
}
function annonce(u,txt,ban,sub){pop(u,txt,'debuff');if(V_()){if(ban)F('banner')(ban,1,sub);if(u.m)F('ringFx')(F('upos')(u),'#ff7a1a',6,800)}F('sfx')('buff');F('render')();F('later')(()=>F('endTurn')(u),1100)}
/* les règles de terrain, à chaque tour ennemi */
function terrain(R,G){
 const K=R.k,V=V_(),eq=()=>G.units.filter(x=>x.team===0&&!x.dead);R.tk++;
 if(K.includes('sol')&&R.tk%REG.sol.cycle===0){eq().forEach(x=>{if(x.tpl.el!=='feu')dmg(x,Math.max(1,Math.round(x.max*REG.sol.p)),false,'sol brûlant')});log('<b>Le sol brûle</b> sous tes dragons.');if(V)F('flash')('#ff5a1a33')}
 if(K.includes('geyser')){const c=REG.geyser.cycle;
  if(R.tk%c===0){const t=R.gey&&!R.gey.dead?R.gey:fort(eq());R.gey=null;if(t){dmg(t,Math.max(1,Math.round(t.max*REG.geyser.coup*(has(t,'defUp')?.5:1))),false,'geyser');log(`<b>Un geyser</b> jaillit sous ${Nn(t)} !`);if(V){F('shake')(500);try{F('burstAt')(F('wp')(t,.5),'#f2d21c',24,1.6)}catch(e){}}}}
  else if(R.tk%c===c-1){R.gey=fort(eq());if(R.gey){log(`Le sol gonfle sous <b>${Nn(R.gey)}</b> : un geyser jaillira au prochain tour ennemi.`);if(V)F('banner')('Le sol gonfle',1,`${R.gey.tpl.name} · DÉF+ ou protection`)}}}
 if(K.includes('cendres')&&R.tk%REG.cendres.cycle===0){eq().forEach(x=>{tmv(x,-REG.cendres.jauge,true);addEff(x,'offDown',1)});log('<b>Pluie de cendres</b> : ta jauge recule.');if(V)F('banner')('Pluie de cendres',1,'Jauge −'+REG.cendres.jauge+'% · ATQ−')}
 if(K.includes('coulee')&&R.tk>=REG.coulee.debut){if(!R.coulee){R.coulee=1;log('<b>La lave monte !</b>');if(V)F('banner')('La lave monte',1,'Elle te ronge maintenant : finis vite')}
  if(R.tk%2===0)eq().forEach(x=>dmg(x,Math.max(1,Math.round(x.max*REG.coulee.p)),false,'lave'))}
}
/* phases des boss (au début de leurs tours et après chaque affichage) */
function veille(){
 const G=J('G'),R=ici();if(!R||G.over)return;const u=boss();if(!u)return;const V=V_();let ch=0;
 if(R.r==='vulcanor'&&R.ph===1&&u.hp<u.max*REG.b1.p2){R.ph=2;ch=1;repousses(['vc_pilier_soufre'],1);log('<b>Phase 2</b> — Vulcanor frappe le sol : les piliers se reforment et le soufre jaillit.');if(V)F('banner')('Le soufre jaillit',1,'Phase 2 · les piliers se reforment')}
 if(R.r==='igniferra'&&R.ph===1&&u.hp<u.max*REG.b2.p2){R.ph=2;ch=1;repousses(['vc_creuset'],1);log('<b>Phase 2</b> — Le cœur-fournaise s’ouvre : Igniferra renvoie les coups, les creusets se rallument.');if(V)F('banner')('Cœur-fournaise',1,`Phase 2 · elle renvoie ${Math.round(REG.b2.renvoi*100)}% des coups`)}
 if(R.r==='cataclysme'){
  if(R.ph===1&&u.hp<u.max*REG.b3.p2){R.ph=2;ch=1;if(!R.renait){R.renait=1;repousses(['vc_aile_magma'],1)}log('<b>Phase 2</b> — Les ailes renaissent de la lave. La foudre cherche ses cibles.');if(V)F('banner')('Les ailes renaissent',1,'Phase 2 · foudre volcanique')}
  if(R.ph===2&&u.hp<u.max*REG.b3.p3){R.ph=3;ch=1;u.atk*=1.1;R.apoc=1;log('<b>Phase 3</b> — Le cœur stellaire s’ouvre : Cataclysme prend plus de dégâts, mais l’apocalypse arrive.');if(V)F('banner')('Le cœur s’ouvre',1,'Phase 3 · apocalypse tous les 2 tours')}}
 if(ch)F('render')();
}
function ia(u){
 const G=J('G'),R=ici();if(!R||G.over)return false;
 if(u.team===0){const E=O().E;return E.iaJoueur?!!E.iaJoueur(u,{J,F,G}):false}
 veille();if(u.dead)return false;
 terrain(R,G);if(G.over)return true;if(u.dead)return false;
 const id=u.tpl.id,use=(k,t)=>{F('use')(k,t);return true},vs=F('targets')(u,'basic');if(!vs.length)return false;
 /* le chef */
 if(!u.boss&&u.vcA0)u.atk=u.vcA0*(R.k.includes('chef')&&!u.vcChef&&G.units.some(x=>x.team===1&&!x.dead&&x.vcChef)?REG.chef:1);
 const std=(tm)=>{if(u.en>=100)return use('ult',ratio(vs));if(u.cd===0)return use('special',tm||ratio(vs));return use('basic',ratio(vs))};
 if(id==='vc_scarabee_magma'){u.vcT=(u.vcT|0)+1;if(u.vcT>=REG.meche){u.en=100;log(`La mèche de ${Nn(u)} arrive au bout…`);return use('ult',vs[0])}if(u.cd===0)return use('special',ratio(vs));return use('basic',ratio(vs))}
 if(id==='vc_golem_basalte'||id==='vc_gardien_creuset'){if(u.en>=100&&id==='vc_gardien_creuset')return use('ult',vs[0]);if(u.en>=100)return use('ult',u);if(u.cd===0&&u.hp<u.max*.75)return use('special',id==='vc_golem_basalte'?vs[0]:u);return use('basic',ratio(vs))}
 if(id==='vc_forgeron_cendre'){if(u.en>=100)return use('ult',fort(vs));if(u.cd===0)return use('special',u);return use('basic',ratio(vs))}
 if(id==='vc_molosse_obsidienne'){if(u.en>=100)return use('ult',u);const b=vs.find(x=>has(x,'burn'));if(u.cd===0)return use('special',b||ratio(vs));return use('basic',b||ratio(vs))}
 if(id==='vc_salamandre'||id==='vc_wyverne_scorie'||id==='vc_elem_soufre')return std(id==='vc_salamandre'?fort(vs):null);
 if(id==='vc_pilier_soufre'||id==='vc_geyser_eruptif'||id==='vc_aile_magma'){
  if(id==='vc_geyser_eruptif'){R.sur=Math.min(REG.b3.sur,R.sur+(R.ph>=3?2:1));pop(u,`SURCHAUFFE ${R.sur}/${REG.b3.sur}`,'debuff')}
  if(id==='vc_aile_magma'&&u.cd===0)return use('special',vs[0]);
  return use('basic',ratio(vs))}
 if(id==='vc_creuset'){u.cd=0;return use('special',vs[0])}
 if(id==='vc_vulcanor'){u.vcT=(u.vcT|0)+1;const Bb=REG.b1;repousses(['vc_pilier_soufre']);
  const n=nbV(['vc_pilier_soufre']);if(n){shield(u,Bb.magma*n);pop(u,'MAGMA','buff')}
  if(u.vcT>=Bb.rage){u.atk*=1.1;R.rage=1;if(u.vcT===Bb.rage){log('<b>Vulcanor enrage</b> : il frappe 10% plus fort à chaque tour.');if(V_())F('banner')('Vulcanor enrage',1,'Le combat a trop duré')}}
  if(R.cible){u.en=100;R.coups++;return use('ult',R.cible.dead?fort(vs):R.cible)}
  if(u.vcT%Bb.cycle===0){R.cible=moi().slice().sort((a,b)=>b.atk-a.atk)[0];if(R.cible){log(`Vulcanor lève son marteau au-dessus de <b>${Nn(R.cible)}</b> !`);if(V_())F('banner')('Le marteau se lève',1,`${R.cible.tpl.name} · DÉF+ ou protection, vite`)}}
  if(R.ph>=2&&u.cd===0&&u.vcT%2===0)return use('special',vs[0]);
  return use('basic',ratio(vs))}
 if(id==='vc_igniferra'){u.vcT=(u.vcT|0)+1;const Bb=REG.b2;repousses(['vc_creuset']);
  if(u.vcT>=Bb.rage){R.rage=(R.rage||1)*1.12;if(u.vcT===Bb.rage){log('<b>Igniferra enrage</b>.');if(V_())F('banner')('Igniferra enrage',1,'Le combat a trop duré')}}
  u.atk=u.vcA0*(1+R.fonte*Bb.fonte)*(R.rage||1);
  if(R.pluie){R.pluie=0;u.en=100;R.coups++;return use('ult',vs[0])}
  if(u.vcT%Bb.pluie===Bb.pluie-1){R.pluie=1;log('Le plafond de la fonderie rougit : <b>pluie de métal fondu au prochain tour d’Igniferra</b> !');if(V_())F('banner')('Le plafond rougit',1,'Pluie de métal au prochain tour · protège ton équipe')}
  if(u.vcT%Bb.chaines===0)R.chaine=1;
  return use('basic',ratio(vs))}
 if(id==='vc_cataclysme'){u.vcT=(u.vcT|0)+1;const Bb=REG.b3;repousses(['vc_geyser_eruptif']);
  if(u.vcT>=Bb.rage){u.atk*=1.08;R.rage=1;if(u.vcT===Bb.rage){log('<b>Cataclysme se déchaîne</b>.');if(V_())F('banner')('Le volcan se déchaîne',1,'Le combat a trop duré')}}
  if(R.sur>=Bb.sur){R.sur=0;R.erup++;u.cd=0;log('<b>La surchauffe est pleine : ÉRUPTION !</b>');if(V_())F('banner')('Éruption',1,'Abats les geysers pour faire baisser la surchauffe');return use('special',vs[0])}
  if(R.ph>=3){if(R.apocP){R.apocP=0;u.en=100;R.coups++;return use('ult',vs[0])}
   if(u.vcT%2===0){R.apocP=1;log('Le cœur de Cataclysme blanchit : <b>APOCALYPSE au prochain tour</b> !');if(V_())F('banner')('Le cœur blanchit',1,'Apocalypse au prochain tour · soigne, protège')}}
  if(R.ph>=2&&!R.marques&&u.vcT%2===1){R.marques=moi().slice().sort((a,b)=>b.hp/b.max-a.hp/a.max).slice(0,2);if(R.marques.length){log(`La foudre marque <b>${R.marques.map(Nn).join(' et ')}</b> : elle tombera au prochain tour de Cataclysme.`);if(V_())F('banner')('La foudre te marque',1,R.marques.map(x=>x.tpl.name).join(' · ')+' · DÉF+ ou protection');return annonce(u,'FOUDRE','','')||true}}
  return use('basic',ratio(vs))}
 return false;
}
/* repères sur les fiches de vie */
function marques(u){
 const G=J('G'),R=ici();if(!R||u.dead)return'';
 if(V_()&&u.m&&!u.m.vcDeco)habille(u.m,u.tpl.look);
 if(!R.vq&&!G.over){R.vq=1;setTimeout(()=>{const g=J('G');if(g&&g.vc){g.vc.vq=0;veille()}},0)}
 const id=u.tpl.id,sh=F('SHORT')(),ch=(t,c,ti)=>`<span class="ef ${c} cv-m" title="${ti||''}">${t}</span>`;let h='';
 if(u.team===0){if(R.gey===u)h+=ch(sh?'GEYSER !':'GEYSER AU PROCHAIN TOUR','debuff cv-urg','DÉF+ ou protection : moitié des dégâts');if(R.cible===u)h+=ch(sh?'MARTEAU !':'MARTEAU AU PROCHAIN TOUR','debuff cv-urg','DÉF+ ou protection');if(R.marques&&R.marques.includes(u))h+=ch(sh?'FOUDRE !':'FOUDRE · MARQUÉ','debuff cv-urg','DÉF+ ou protection');return h}
 if(u.vcChef)h+=ch(sh?'CHEF':'CHEF · +'+Math.round((REG.chef-1)*100)+'% AUX AUTRES','debuff cv-urg','Abats-le en premier');
 if(R.k.includes('bouclier')){if(PROT.includes(id))h+=ch(sh?'REMPART':'REMPART · ABRITE LES AUTRES','debuff');else if(!u.boss&&nbV(PROT))h+=ch(sh?'−50%':'ABRITÉ −50%','buff')}
 if(id==='vc_scarabee_magma')h+=ch(sh?`MÈCHE ${Math.max(0,REG.meche-(u.vcT|0))}`:`EXPLOSE DANS ${Math.max(0,REG.meche-(u.vcT|0))} TOUR${REG.meche-(u.vcT|0)>1?'S':''}`,REG.meche-(u.vcT|0)<=1?'debuff cv-urg':'debuff');
 if(id==='vc_wyverne_scorie'&&!sh)h+=ch('ESQUIVE 20%','buff');
 if(id==='vc_pilier_soufre')h+=ch(sh?'BOUCLIER':'BOUCLIER DE VULCANOR','debuff');
 if(id==='vc_creuset')h+=ch(sh?'FONTE':'FAIT FONDRE TA DÉF','debuff');
 if(id==='vc_geyser_eruptif')h+=ch(sh?'SURCHAUFFE':'NOURRIT LA SURCHAUFFE','debuff');
 if(id==='vc_aile_magma')h+=ch(sh?'PROTÈGE':'PROTÈGE CATACLYSME','debuff');
 if(id==='vc_vulcanor'){const n=nbV(['vc_pilier_soufre']);h+=n?ch(sh?'−70%':`PILIERS −70% · ${n}`,'buff'):ch('À DÉCOUVERT','debuff cv-ok');
  const dd=G.units.filter(x=>x.team===1&&x.dead&&x.tpl.id==='vc_pilier_soufre'&&x.vcRep>0).map(x=>x.vcRep);if(dd.length&&!sh)h+=ch('SE REFORME DANS '+Math.min(...dd),'debuff');
  if(!R.cible&&!sh){const k=REG.b1.cycle-((u.vcT|0)%REG.b1.cycle);h+=ch(k===1?'MARTEAU AU PROCHAIN TOUR':`MARTEAU DANS ${k}`,k===1?'debuff cv-urg':'debuff')}return h}
 if(id==='vc_igniferra'){const n=nbV(['vc_creuset']);h+=n?ch(sh?(n>1?'−60%':'−30%'):`CREUSETS ${n>1?'−60%':'−30%'}`,'buff'):ch('À DÉCOUVERT','debuff cv-ok');if(R.fonte)h+=ch('FONTE ×'+R.fonte,'debuff');if(R.ph>=2&&!sh)h+=ch('RENVOIE '+Math.round(REG.b2.renvoi*100)+'%','debuff');if(R.pluie)h+=ch(sh?'PLUIE !':'PLUIE AU PROCHAIN TOUR','debuff cv-urg');return h}
 if(id==='vc_cataclysme'){const n=nbV(['vc_aile_magma']);h+=ch(`SURCHAUFFE ${R.sur}/${REG.b3.sur}`,R.sur>=REG.b3.sur-1?'debuff cv-urg':'debuff','Abats les geysers pour la faire baisser');
  if(!sh||n<2)h+=n>=2?ch('AILES −75%','buff'):n===1?ch('−45%','buff'):ch(R.ph>=3?'CŒUR OUVERT':'À DÉCOUVERT','debuff cv-ok');if(R.apocP)h+=ch(sh?'APOCALYPSE !':'APOCALYPSE AU PROCHAIN TOUR','debuff cv-urg');return h}
 return h;
}
function conseil(G){
 const R=G.vc||{},e=RENC[R.i]||RENC[0];
 if(!e.boss)return(e.k||[]).map(k=>CONSEIL[k]).join(' ');
 if(e.id==='vulcanor')return R.coups?'Quand le marteau est annoncé, donne DÉF+ ou une protection au dragon visé. Brise les deux piliers, puis frappe Vulcanor avant qu’ils se reforment (4 tours).':'Brise les deux piliers de soufre d’abord : tant qu’ils tiennent, Vulcanor ne prend presque rien.';
 if(e.id==='igniferra')return'Abats les creusets vite : chacun de leurs tours rend Igniferra plus forte. Garde une protection de groupe pour la pluie de métal annoncée, et un dragon qui retire les malus.';
 if(R.erup)return'La surchauffe a débordé : abats les geysers (chacun la fait baisser de 2), puis les ailes, puis le corps. Une équipe d’Eau bien montée et un soigneur sont indispensables.';
 return'Phase 1 : geysers d’abord (surchauffe), ailes ensuite. Phase 2 : protège les dragons marqués par la foudre. Phase 3 : soigne et protège avant chaque apocalypse annoncée.';
}
/* fin d'un combat : gains ajoutés une seule fois */
function fin(win){
 const G=J('G'),SV=J('SV'),c=prog(),R=G.vc||{i:G.cavI},i=R.i;
 if(!win){c.d=(c.d|0)+1;G.rew={lost:true};ST.pend={win:false,i,conseil:conseil(G)};F('save')();return}
 const first=i>=(c.n|0),L=R.L||niv(i),r=REG.rec(i,L,first),CH=J('CH'),rw={cav:1,volcan:1,i,first,gold:r.gold,gems:r.gems,steel:r.steel,gear:window.Rangs?F('modTire')(RENC[i].boss?'volcB':'volc',first,r.tier):F('rollGear')(r.tier),chest:r.chest&&CH[r.chest]?r.chest:r.chest?'or':null};
 SV.gold+=rw.gold;SV.gems+=rw.gems;SV.steel+=rw.steel;if(rw.chest)SV.chests[rw.chest]=(SV.chests[rw.chest]|0)+1;
 if(BOSSI.includes(i))F('qct')('boss');
 c.v=(c.v|0)+1;if(first)c.n=i+1;
 G.rew=rw;F('save')();ST.pend={win:true,i,first,rew:rw};
}
const modTx=(k,f)=>{let T=null;try{T=window.Rangs&&Rangs.modtx?Rangs.modtx():null}catch(e){}const t=T&&T[k],p=t?t[f?0:1]:0;return p>=100?' · 1 module':p?` · module (${p} %)`:''};
const lootTxt=r=>r?`+${r.gold} or · +${r.gems} gemmes · +${r.steel} acier${r.chest?' · '+J('CH')[r.chest].n.toLowerCase():''}${r.gear?' · 1 module':''}`:'';
function finBox(){
 const G=J('G'),r=G.rew||{},i=G.vc?G.vc.i:G.cavI,e=RENC[i],curLt=F('curLt');
 if(r.lost)return`<div class="endbox t1"><h2>Défaite</h2><p><b>Conseil :</b> ${ST.pend&&ST.pend.conseil||conseil(G)}</p><div class="rowb"><button class="btn big" data-x="cav:f:${i}">Réessayer</button><button class="btn ghost" data-go="cav">Le Volcan</button><button class="btn ghost" data-go="dragons">Mes dragons</button></div></div>`;
 const CH=J('CH'),st=[];
 if(r.first&&TXT.fin[i])st.push(`<p class="story">${TXT.fin[i]}</p>`);
 const nx=i<NR-1?`<button class="btn big" data-go="cav">${r.first?'Niveau suivant':'Retour à la région'}</button>`:`<button class="btn big" data-go="cav">${r.first?'Regarder le cratère':'Retour au Volcan'}</button>`;
 return`<div class="endbox t0"><h2>${e.t}</h2>${st.join('')}<div class="loot">${curLt(r.gold,'','or')}${curLt(r.gems,'gm','gemmes',.12)}${r.chest?`<div class="lt new" style="animation-delay:.2s"><span class="chest sm" style="--c:${CH[r.chest].c}"><i></i></span><span><b>${CH[r.chest].n}</b></span></div>`:''}${curLt(r.steel,'st','acier',.25)}${F('gearLt')(r.gear,.3)}</div><div class="rowb">${nx}</div></div>`;
}
const TXT={fin:{9:'Vulcanor s’effondre en blocs fumants. Le chemin des Forges s’ouvre derrière lui.',19:'Igniferra s’abat dans sa propre fonte. Plus haut, le cratère gronde.',29:'Cataclysme se fige dans la roche. La caldeira ne sautera pas : le volcan s’endort… et sur l’horizon, une lueur nouvelle.'}};
function butin(h,G){const i=G.vc?G.vc.i:G.cavI,r=G.rew||{};return h.replace(/Épreuve · mission \d+/,`Les Terres Volcaniques · rencontre ${i+1} / ${NR}`).replace('<span class="bt-badge">Première réussite</span>',r.first?'<span class="bt-badge">Première victoire</span>':'')}
const etiquette=G=>{const i=G.vc?G.vc.i:G.cavI|0;return F('SHORT')()?`Volcan ${i+1}/${NR}`:`Le Volcan · ${RENC[i].boss?'boss':'rencontre '+(i+1)+'/'+NR} · niv. ${G.xd?G.xd.L:''}`};

/* ====================== modèles 3D d'Antigravity (models/volcan_ch3/*.glb) : petit lecteur, chargés seulement dans ce chapitre ====================== */
const DIR='models/volcan_ch3/',GLB={};
/* intensité de lueur par matériau (avant : 1.3 partout, d'où les cristaux et la lave « cramés » en blanc) */
const EMI={LaveVive:.5,CristalMagma:.38,RuneMagma:.55,FerBlanc:.15,SoufreCristal:.2},ECOL={LaveVive:.5,RuneMagma:.6,FerBlanc:.4,SoufreCristal:.5};
function glb(nom){
 if(GLB[nom])return GLB[nom].p;
 const e=GLB[nom]={ok:0,parts:null};
 e.p=(window.fetch&&window.THREE?fetch(DIR+nom+'.glb').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}):Promise.reject(0)).then(ab=>{
  const T=THREE,dv=new DataView(ab);if(dv.getUint32(0,true)!==0x46546C67)throw 0;let o=12,Js=null,bo=-1;
  while(o+8<=ab.byteLength){const n=dv.getUint32(o,true),t=dv.getUint32(o+4,true);if(t===0x4E4F534A)Js=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,o+8,n)));else if(t===0x004E4942)bo=o+8;o+=8+n}
  if(!Js||bo<0)throw 0;
  const TY={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array},NB={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
  const acc=i=>{const a=Js.accessors[i],v=Js.bufferViews[a.bufferView],Ty=TY[a.componentType];const st=bo+(v.byteOffset||0)+(a.byteOffset||0),n=a.count*NB[a.type];return new Ty(ab.slice(st,st+n*Ty.BYTES_PER_ELEMENT))};
  const tex={},tx=(ti,srgb)=>{if(ti==null)return null;const k=ti+(srgb?'s':'');if(tex[k])return tex[k];const im=Js.images[Js.textures[ti].source],v=Js.bufferViews[im.bufferView];
   const t=new T.Texture();t.flipY=false;if(srgb)t.encoding=T.sRGBEncoding;t.wrapS=t.wrapT=T.RepeatWrapping;const img=new Image();img.onload=()=>{t.image=img;t.needsUpdate=true};img.src=URL.createObjectURL(new Blob([ab.slice(bo+(v.byteOffset||0),bo+(v.byteOffset||0)+v.byteLength)],{type:im.mimeType||'image/png'}));return tex[k]=t};
  const mats=(Js.materials||[]).map(m=>{const p=m.pbrMetallicRoughness||{},c=p.baseColorFactor||[1,1,1,1],q=new T.MeshStandardMaterial({color:new T.Color(c[0],c[1],c[2]),metalness:p.metallicFactor??.1,roughness:p.roughnessFactor??.8});
   if(p.baseColorTexture)q.map=tx(p.baseColorTexture.index,1);if(m.normalTexture)q.normalMap=tx(m.normalTexture.index,0);
   const ef=m.emissiveFactor;if(ef&&(ef[0]||ef[1]||ef[2])){q.emissive=new T.Color(ef[0],ef[1],ef[2]);q.emissiveIntensity=m.emissiveTexture?1.1:(EMI[m.name]??.6);if(m.emissiveTexture)q.emissiveMap=tx(m.emissiveTexture.index,1)}
   if(ECOL[m.name])q.color.multiplyScalar(ECOL[m.name]);if(m.name==='CristalMagma'){q.color.set('#6a2810');q.emissive.set('#ff6a20');q.roughness=.55;q.metalness=0;q.envMapIntensity=.25}if(m.name==='SoufreCristal'||m.name==='FerBlanc'){q.roughness=Math.max(q.roughness,.55);q.envMapIntensity=.3}
   q.userData.e=q.emissive.clone();return q});
  const parts=[];(Js.meshes||[]).forEach(me=>me.primitives.forEach(pr=>{const g=new T.BufferGeometry(),A=pr.attributes;g.setAttribute('position',new T.BufferAttribute(acc(A.POSITION),3));
   if(A.NORMAL!=null)g.setAttribute('normal',new T.BufferAttribute(acc(A.NORMAL),3));if(A.TEXCOORD_0!=null)g.setAttribute('uv',new T.BufferAttribute(acc(A.TEXCOORD_0),2));
   if(pr.indices!=null)g.setIndex(new T.BufferAttribute(acc(pr.indices),1));if(A.NORMAL==null)g.computeVertexNormals();g.computeBoundingSphere();
   parts.push([g,mats[pr.material]||new T.MeshStandardMaterial({color:'#5c5c62'})])}));
  e.parts=parts;e.ok=1;return e}).catch(()=>{e.ok=-1;return e});
 return e.p;
}
/* une copie posée : ok immédiat si déjà chargé, sinon posée à l'arrivée (seulement si le parent est encore dans la scène) */
function pose(par,nom,x,y,z,ry,s,garde,sol,om){
 const T=THREE,g=new T.Group();g.position.set(x,y,z);g.rotation.y=ry||0;g.scale.setScalar(s||1);g.userData.vcGlb=nom;par.add(g);
 const mk=e=>{if(e.ok!==1||!g.parent||(garde&&!garde()))return;e.parts.forEach(([geo,m])=>{const o=new T.Mesh(geo,m);o.castShadow=o.receiveShadow=true;g.add(o)});if(sol)try{assoit(par,g,sol,om)}catch(er){}};
 const e=GLB[nom];if(e&&e.ok===1)mk(e);else glb(nom).then(mk);return g;
}

/* ====================== le sol réel sous les objets (v115 : plus d'objets qui flottent) ======================
   carte : le chemin monte (NP.y) ; le sol suit maintenant cette pente, HY(x) = NP(x/9).y.
   combat : relief du monde « volcan » (terrain de index.html, dépend du format d'écran) lu dans sa grille, lave à -0,85. */
const HY=x=>Math.max(0,x-36)*.02;
function rampe(m,y0){const P=m.geometry.attributes.position,x0=m.position.x;for(let k=0;k<P.count;k++)P.setZ(k,HY(x0+P.getX(k)*m.scale.x)-(y0||0));P.needsUpdate=true;m.geometry.computeVertexNormals();m.geometry.computeBoundingSphere();m.geometry.computeBoundingBox()}
function solCombat(Ev){
 let tm=null,lv=-1e9;Ev.traverse(o=>{if(!o.isMesh||!o.geometry||!o.visible)return;const p=o.geometry.parameters||{};
  if(!tm&&o.geometry.type==='PlaneGeometry'&&p.widthSegments>=60&&p.widthSegments===p.heightSegments&&o.rotation.x===0&&o.scale.x===1)tm=o;
  else if(o.geometry.type==='CircleGeometry'&&p.radius>100&&o.position.y<0)lv=Math.max(lv,o.position.y)});
 if(!tm)return (x,z)=>0;
 const P=tm.geometry.attributes.position,n=tm.geometry.parameters.widthSegments+1,m=tm.geometry.parameters.heightSegments+1,x0=P.getX(0),dx=P.getX(1)-x0,z0=P.getZ(0),dz=P.getZ(n)-z0,ox=tm.position.x,oy=tm.position.y,oz=tm.position.z;
 if(!dx||!dz)return (x,z)=>0;
 return (x,z)=>{let fx=(x-ox-x0)/dx,fz=(z-oz-z0)/dz;fx=Math.min(n-1.0001,Math.max(0,fx));fz=Math.min(m-1.0001,Math.max(0,fz));const i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,k=j*n+i;
  /* même découpage en triangles que PlaneGeometry (a,b,d)/(b,c,d) */
  const a=P.getY(k),b=P.getY(k+n),c=P.getY(k+n+1),d=P.getY(k+1);const h=(u+v<=1)?a+(d-a)*u+(b-a)*v:c+(b-c)*(1-u)+(d-c)*(1-v);return Math.max(h+oy,lv)};
}
/* ombre de contact : tache sombre et douce, posée sur le sol (épouse le relief) */
const OMB={};
function ombreMat(op){const T=THREE;if(!OMB.tex){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),gr=x.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(0,0,0,1)');gr.addColorStop(.5,'rgba(0,0,0,.7)');gr.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=gr;x.fillRect(0,0,64,64);OMB.tex=new T.CanvasTexture(c)}
 const k='m'+op;return OMB[k]||(OMB[k]=new T.MeshBasicMaterial({map:OMB.tex,color:'#000000',transparent:true,opacity:op,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}))}
const ROCHE=/cristal|orgues|falaise|epave|cratere|obelisque|arche|bassin|pont|trone|caldeira|pilier/;
function assoit(par,g,sol,o){
 o=o||{};const T=THREE;g.updateMatrixWorld(true);const b=new T.Box3().setFromObject(g);if(b.isEmpty())return;
 const cx=(b.min.x+b.max.x)/2,cz=(b.min.z+b.max.z)/2,rx=(b.max.x-b.min.x)/2,rz=(b.max.z-b.min.z)/2;
 let lo=1e9;[[0,0],[.5,0],[-.5,0],[0,.5],[0,-.5],[.35,.35],[-.35,.35],[.35,-.35],[-.35,-.35]].forEach(([a,c])=>{lo=Math.min(lo,sol(cx+a*rx,cz+c*rz))});
 const k=o.k!=null?o.k:ROCHE.test(g.userData.vcGlb||'')?.07:.03;
 if(!o.fixe)g.position.y+=lo-k-b.min.y;
 if(o.ombre===0||Math.max(rx,rz)>16)return;
 const W=rx*1.25+.25,D=rz*1.25+.25,N=6,geo=new T.PlaneGeometry(2*W,2*D,N,N);geo.rotateX(-Math.PI/2);const P=geo.attributes.position;
 for(let i=0;i<P.count;i++)P.setY(i,sol(cx+P.getX(i),cz+P.getZ(i))+.035);geo.computeBoundingSphere();
 const sh=new T.Mesh(geo,ombreMat(o.op||.5));sh.position.set(cx,0,cz);sh.renderOrder=1;sh.userData.vcOmbre=1;par.add(sh);
}

/* ====================== habillage des parties ciblables (piliers, creusets, geysers, ailes) ====================== */
const ANIMS=[];
function habille(m,L){
 if(!m||m.vcDeco||!L||!L.vcF||!window.THREE)return;m.vcDeco=1;const T=THREE;
 const mat=(c,o)=>{const x=new T.MeshStandardMaterial(Object.assign({color:c,roughness:.7},o||{}));x.userData.e=x.emissive.clone();m.mats.push(x);return x};
 const add=(par,g,mt,x,y,z,rx=0,ry=0,rz=0,s)=>{const o=new T.Mesh(g,mt);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);if(s)o.scale.set(...s);o.castShadow=true;par.add(o);return o};
 try{
  (m.fig||m.inner).traverse(o=>{if(o.isMesh)o.visible=false});[m.wingL,m.wingR].forEach(w=>{if(w)w.visible=false});
  const g=new T.Group();m.body.add(g);const ph=Math.random()*9;
  if(L.vcF==='pilier'||L.vcF==='creuset'||L.vcF==='geyser'){
   const nom=L.vcF==='pilier'?'vc_pilier_soufre':L.vcF==='creuset'?'vc_creuset_lave':'vc_geyser_soufre',sc=L.vcF==='pilier'?1.05:L.vcF==='creuset'?1.1:1.15;
   const fb=new T.Group();g.add(fb);  /* dessin de secours, retiré quand le modèle arrive */
   const ba=mat('#2a2a30',{roughness:.9}),ac=mat(L.c2,{emissive:L.c2,emissiveIntensity:1.2,roughness:.4});
   if(L.vcF==='pilier'){add(fb,new T.CylinderGeometry(.55,.7,2.8,6),ba,0,1.4,0);for(let k=0;k<5;k++){const a=k/5*Math.PI*2;add(fb,new T.OctahedronGeometry(.35),ac,Math.cos(a)*.55,1.2+k*.35,Math.sin(a)*.55,0,a,.4)}}
   else if(L.vcF==='creuset'){add(fb,new T.CylinderGeometry(.95,.65,1.4,12),mat('#6a4a2a',{metalness:.6,roughness:.4}),0,.8,0);add(fb,new T.CircleGeometry(.85,16),ac,0,1.51,0,-Math.PI/2)}
   else{add(fb,new T.ConeGeometry(1.2,1.1,9,1,true),ba,0,.55,0)}
   const e=GLB[nom],put=en=>{if(en.ok!==1||!g.parent)return;g.remove(fb);const q=new T.Group();q.scale.setScalar(sc);en.parts.forEach(([geo,mm])=>{const o=new T.Mesh(geo,mm);o.castShadow=true;q.add(o)});g.add(q)};
   if(e&&e.ok===1)put(e);else glb(nom).then(put);
   const gl=new T.Mesh(new T.SphereGeometry(.45,12,10),mat(L.c2,{emissive:L.c2,emissiveIntensity:2,transparent:true,opacity:.7}));gl.position.y=L.vcF==='pilier'?3.3:L.vcF==='creuset'?2:1.2;g.add(gl);
   if(L.vcF==='geyser'){const col=new T.Mesh(new T.CylinderGeometry(.25,.6,3,10,1,true),mat('#ffb347',{emissive:'#ff5a1a',emissiveIntensity:2,transparent:true,opacity:.55,side:T.DoubleSide,depthWrite:false}));col.position.y=2.2;g.add(col);
    ANIMS.push(t=>{if(!g.parent)return;const k=.6+Math.abs(Math.sin(t*2.2+ph))*.8;col.scale.set(1,k,1);col.position.y=.9+1.5*k})}
   ANIMS.push(t=>{if(!g.parent)return;gl.scale.setScalar(.85+Math.sin(t*3+ph)*.2)})}
  if(L.vcF==='aile'){const mb=mat('#2a2024',{roughness:.6,side:T.DoubleSide}),lv=mat('#ff5a14',{emissive:'#ff3a0a',emissiveIntensity:1.1,side:T.DoubleSide,transparent:true,opacity:.55});
   const sh=new T.Shape();sh.moveTo(0,0);sh.lineTo(2.8,1.6);sh.lineTo(2.4,.2);sh.lineTo(3.1,-.3);sh.lineTo(1.9,-.6);sh.lineTo(2.2,-1.3);sh.lineTo(.4,-.5);sh.lineTo(0,0);
   const w=new T.Group();w.position.set(-.4,1.6,0);w.scale.setScalar(.62);g.add(w);add(w,new T.ShapeGeometry(sh),mb,0,0,0);add(w,new T.ShapeGeometry(sh),lv,.02,0,.02,0,0,0,[.85,.75,1]);
   add(w,new T.CylinderGeometry(.09,.05,3.2,6),mat('#15151a'),1.4,.8,0,0,0,-1.05);
   add(g,new T.DodecahedronGeometry(.6,0),mat('#2a2024',{roughness:.9,emissive:'#ff3a0a',emissiveIntensity:.4}),0,.6,0);
   ANIMS.push(t=>{if(!w.parent)return;w.rotation.x=Math.sin(t*2.4+ph)*.35;w.rotation.z=.3+Math.sin(t*2.4+ph)*.15})}
 }catch(e){console.warn('Volcan (habillage) :',e)}
}

/* ====================== la salle de combat : le volcan du jeu + le fond, le sol et les objets de la zone ====================== */
const TEX={};
function img(n,cb){const T=THREE,pre=/^2_/.test(n)?'img/decors/volcan':'img/decors/volcan_';if(TEX[n]){if(TEX[n].image&&TEX[n].image.width)cb(TEX[n]);else(TEX[n].q=TEX[n].q||[]).push(cb);return}
 const t=TEX[n]=new T.Texture();t.q=[cb];const im=new Image();im.onload=()=>{t.image=im;t.needsUpdate=true;const q=t.q;t.q=null;q.forEach(f=>f(t))};im.onerror=()=>{t.q=null};if(window.Compact)Compact.img(im,pre+n+'.webp',()=>t.flipY);else im.src=pre+n+'.webp'}
const PROPS=[
 [['vc_orgues_basalte',-21,-14,.4,2.2],['vc_geyser_soufre',22,-12,0,2],['vc_epave_calcinee',-26,3,1.2,2.4],['vc_bassin_soufre',25,4,0,1.8],['vc_falaise_basalte',0,-27,0,3],['vc_orgues_basalte',13,-23,2,2],['vc_cage_braise',-12,-24,.5,1.8]],
 [['vc_forge_fournaise',-21,-14,.5,2],['vc_enclume_forge',21,-12,0,2],['vc_chaine_geante',-26,3,.8,2],['vc_creuset_lave',25,4,0,1.9],['vc_pont_lave',0,-28,0,3],['vc_statue_dragon_obsidienne',13,-23,-.6,2],['vc_brasero_runique',-12,-24,0,1.8],['vc_falaise_basalte',-30,-10,.9,2.6]],
 [['vc_cratere_fume',-21,-14,0,2.2],['vc_obelisque_runique',21,-12,0,2],['vc_cristal_magma',-26,3,0,2.4],['vc_cristal_magma',25,4,1,2.2],['vc_arche_obsidienne',0,-27,0,3],['vc_statue_dragon_obsidienne',13,-23,.6,2],['vc_trone_cratere',-12,-24,.4,1.6],['vc_caldeira_horizon',0,-60,0,6]]];
const BPROPS={vulcanor:[['vc_pilier_soufre',-16,-16,0,1.8],['vc_pilier_soufre',16,-16,0,1.8]],igniferra:[['vc_creuset_lave',-16,-16,0,1.8],['vc_forge_fournaise',16,-17,0,2.2]],cataclysme:[['vc_trone_cratere',0,-22,0,2.4],['vc_cratere_fume',-16,-16,0,2],['vc_cratere_fume',16,-16,1,2]]};
function salle(){
 try{
  const G=J('G'),i=G&&G.cavI!=null?G.cavI:0,e=RENC[i]||RENC[0],z=zo(i),Z=ZONES[z],T3=J('T3');
  F('buildEnv')('volcan');T3.envName='volcan#'+e.id;const Ev=T3.env,T=THREE,an=fn=>T3.envAnim.push(fn),cle=T3.envName,garde=()=>T3.envName===cle;
  /* le sol de la zone par-dessus celui du volcan : dalles de basalte (volcan2_<zone>-sol), lave seulement dans quelques fissures (masque volcan2_<zone>-lave) */
  let fl=null;Ev.traverse(o=>{if(!fl&&o.isMesh&&o.geometry&&o.geometry.type==='CircleGeometry'&&o.geometry.parameters.radius>10)fl=o});
  const R0=fl?fl.geometry.parameters.radius:16.7,sm=new T.MeshStandardMaterial({color:'#d6cfca',roughness:.9,metalness:0,emissive:'#000000',envMapIntensity:.35}),so=new T.Mesh(new T.CircleGeometry(R0,72),sm);so.rotation.x=-Math.PI/2;so.position.y=.028;so.receiveShadow=true;sm.visible=false;Ev.add(so);
  /* bord : anneau du même basalte qui s'efface dans le terrain et la brume (plus de coupure nette) */
  const RO=R0+13,rgG=new T.RingGeometry(R0-1.5,RO,96,14),uv=rgG.attributes.uv,ps=rgG.attributes.position,solC=solCombat(Ev);for(let k=0;k<uv.count;k++){uv.setXY(k,(ps.getX(k)/R0+1)/2,(ps.getY(k)/R0+1)/2);ps.setZ(k,solC(ps.getX(k),-ps.getY(k))+.02-.03)}rgG.computeBoundingSphere();
  const rm=new T.MeshStandardMaterial({color:'#d6cfca',roughness:.92,metalness:0,emissive:'#000000',envMapIntensity:.3,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});rm.visible=false;
  rm.onBeforeCompile=sh=>{sh.uniforms.uR=sm.userData.uR={value:new T.Vector2(R0,RO)};sh.fragmentShader='uniform vec2 uR;\n'+sh.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\n float vcR=length(vUv*2.-1.)*uR.x;gl_FragColor.a*=smoothstep(uR.x-1.4,uR.x-.4,vcR)*(1.-smoothstep(uR.x+1.,uR.y,vcR));')};
  rm.customProgramCacheKey=()=>'vc2bord';const rg=new T.Mesh(rgG,rm);rg.rotation.x=-Math.PI/2;rg.position.y=.03;rg.renderOrder=-2;rg.receiveShadow=true;Ev.add(rg);
  img('2_'+Z.id+'-sol',t=>{if(!garde())return;t.encoding=T.sRGBEncoding;t.anisotropy=8;t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true;sm.map=rm.map=t;sm.visible=rm.visible=true;sm.needsUpdate=rm.needsUpdate=true});
  img('2_'+Z.id+'-lave',t=>{if(!garde())return;t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true;[sm,rm].forEach(m=>{m.emissiveMap=t;m.emissive.set('#ff5a1c');m.emissiveIntensity=.9;m.needsUpdate=true})});
  an(t=>{if(sm.emissiveMap){const k=.78+Math.sin(t*1.1)*.12;sm.emissiveIntensity=rm.emissiveIntensity=k}});
  /* la lave et la lumière du monde « volcan » du jeu, adoucies pour ce chapitre (l'image était brûlée) */
  Ev.traverse(o=>{const u=o.material&&o.material.uniforms;if(u&&u.uGlow&&u.uB){u.uGlow.value=Math.min(u.uGlow.value,.75);u.uB.value.set('#b8400e')}if(o.isPointLight&&o.color.getHex()===0xff6a1a)o.userData.vcK=.55});
  an(()=>{for(const o of Ev.children)if(o.isPointLight&&o.userData.vcK)o.intensity*=o.userData.vcK});
  /* brume et ciel du combat = teinte du bas du fond peint de la zone */
  const sc=T3.scene,fc=new T.Color(Z.fog);if(sc.fog){sc.fog.color.copy(fc);if(sc.fog.density!=null)sc.fog.density=.0125}sc.background=fc.clone();
  /* le fond de la zone devant le panorama du volcan (qui est masqué), fondu dans la brume vers le bas */
  img(Z.id+'-fond',t=>{if(!garde())return;t.minFilter=T.LinearFilter;t.generateMipmaps=false;
   const R=150,n=2,H=2*Math.PI*R/n*t.image.height/t.image.width,y0=4-.12*H;
   const m=new T.ShaderMaterial({uniforms:{map:{value:t},uF:{value:fc.clone()}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D map;uniform vec3 uF;varying vec2 vUv;void main(){float u=abs(fract(vUv.x*1.+.25)*2.-1.);vec3 c=texture2D(map,vec2(u,vUv.y)).rgb*.9;c=mix(c,uF,.62*(1.-smoothstep(.04,.3,vUv.y)));float a=smoothstep(1.,.8,vUv.y)*smoothstep(0.,.06,vUv.y);gl_FragColor=vec4(c,a);}',side:T.BackSide,transparent:true,depthWrite:false,fog:false});
   const o=new T.Mesh(new T.CylinderGeometry(R,R,H,72,1,true),m);o.position.y=y0+H/2;o.renderOrder=-19;o.frustumCulled=false;o.userData.vcFond=1;Ev.add(o)});
  an(()=>{for(const o of Ev.children)if(o.userData.decor===1&&!o.userData.vcFond&&o.visible)o.visible=false});
  /* objets de la zone et du boss */
  const L=(BPROPS[e.id]||[]).concat(e.boss?PROPS[z].slice(2):PROPS[z]);
  L.forEach(([n,x,zz,ry,s])=>pose(Ev,n,x*1.05,0,zz*1.05,ry,s,garde,solC,n==='vc_caldeira_horizon'?{fixe:1,ombre:0}:{op:.42}));
  /* lumière : teinte de la zone mêlée de blanc (avant : rouge pur, qui saturait tout) */
  T3.hemi.color.set('#fff2e6').lerp(new T.Color(Z.lum),Z.id==='caldeira'?.15:.22);T3.dl.color.set('#ffe6d2');
  const FX=J('FX');if(FX.comp)FX.comp.uniforms.uG.value.set(1.02,.98,.95);
  an(t=>{for(const f of ANIMS)f(t)});
  return true;
 }catch(e){console.warn('Volcan (salle) :',e);return false}
}

/* ====================== l'écran du Volcan : l'ascension, trente camps ====================== */
const ST={get f(){return O().E.f|0},set f(v){O().E.f=v},mods:{},pend:null,recap:null,fin:0,root:null,mats:[],vue:0};
const NP=t=>new THREE.Vector3(t*9,Math.max(0,t-4)*.18,Math.sin(t*.7)*3);
const camp=i=>{const v=NP(i).add(new THREE.Vector3(1.8,0,-1.6));v.y=HY(v.x);return v};
function scene(E){
 const T=THREE,T3=J('T3'),sc=T3.scene,root=E.root,Lm=ST.mats,Z=ZONES[0];
 sc.fog=new T.FogExp2(Z.fog,.014);sc.background=new T.Color(Z.sky);sc.environment=null;
 T3.hemi.color.set('#f2e2d4');T3.hemi.groundColor.set('#33292a');T3.hemi.intensity=.95;T3.dl.color.set('#ffc89c');T3.dl.intensity=1.1;T3.dl.position.set(30,50,30);T3.dl.castShadow=false;T3.lb={h:1,d:1.3};
 const FX=J('FX');if(FX.comp)FX.comp.uniforms.uG.value.set(1.06,.98,.92);
 const mt=(c,o)=>{const m=new T.MeshStandardMaterial(Object.assign({color:c,roughness:.9},o||{}));Lm.push(m);return m},mesh=(g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.receiveShadow=true;root.add(o);return o};
 /* le sol de basalte, puis le sol peint de chaque zone */
 const base=mesh(new T.PlaneGeometry(420,160,105,1),mt('#241c1c'),130,-.05,0);base.rotation.x=-Math.PI/2;rampe(base);
 ZONES.forEach((Zn,z)=>{const m=mt('#ffffff',{roughness:.92});m.visible=false;const x0=z*90-4,p=mesh(new T.PlaneGeometry(90,46,45,1),m,x0+41,0,-2);p.rotation.x=-Math.PI/2;rampe(p);
  img('2_'+Zn.id+'-sol',t=>{if(ST.root!==root)return;const c=t.clone();c.needsUpdate=true;c.encoding=T.sRGBEncoding;c.anisotropy=8;c.wrapS=c.wrapT=T.RepeatWrapping;c.repeat.set(5,2.5);m.map=c;m.visible=true;m.needsUpdate=true;Lm.push({dispose:()=>c.dispose()})});
  img('2_'+Zn.id+'-lave',t=>{if(ST.root!==root)return;const c=t.clone();c.needsUpdate=true;c.wrapS=c.wrapT=T.RepeatWrapping;c.repeat.set(5,2.5);m.emissiveMap=c;m.emissive.set('#ff5a1c');m.emissiveIntensity=.8;m.needsUpdate=true;Lm.push({dispose:()=>c.dispose()})});
  /* le fond peint de la zone, loin derrière */
  const fm=new T.MeshBasicMaterial({transparent:true,opacity:.95,depthWrite:false,fog:false});fm.visible=false;const f=mesh(new T.PlaneGeometry(190,107),fm,x0+41,34,-95);f.renderOrder=-5;if(!z)ST.toiles=[];ST.toiles.push(f);
  img(Zn.id+'-fond',t=>{if(ST.root!==root)return;fm.map=t;fm.visible=true;fm.needsUpdate=true})});
 /* le chemin : une coulée de lave sur le côté, qui grossit vers le cratère */
 const lv=mesh(new T.PlaneGeometry(300,2.2,75,1),mt('#ff5a14',{emissive:'#ff4a0a',emissiveIntensity:1.4,roughness:.4}),130,.03,8);lv.rotation.x=-Math.PI/2;rampe(lv);ST.lave=lv;
 /* le cratère au bout de l'ascension */
 const cone=mesh(new T.CylinderGeometry(14,40,34,24,1,true),mt('#2a2020',{roughness:1}),NP(NR-1).x+30,15+HY(NP(NR-1).x+30),-24);ST.cone=cone;
 const glo=O().glo(root,'#ff5a1a',30,NP(NR-1).x+30,34+HY(NP(NR-1).x+30),-24,.8,Lm);ST.glo=glo;
 const sC=(x,z)=>HY(x);
 pose(root,'vc_caldeira_horizon',NP(NR-1).x+18,HY(NP(NR-1).x+18),-10,0,4,null,sC,{ombre:0});
 /* objets de chaque zone le long du chemin, deux camps sur trois */
 for(let k=0;k<NR;k++){const z=zo(k),P=PROPS[z],c=NP(k);if(BOSSI.includes(k))continue;const a=P[(k*3)%P.length],b=P[(k*5+2)%P.length];
  if(a[0]!=='vc_caldeira_horizon')pose(root,a[0],c.x+3,HY(c.x+3),c.z-7-(k%3),a[3],a[4]*.7,null,sC,{op:.55});if(k%3!==2&&b[0]!=='vc_caldeira_horizon')pose(root,b[0],c.x-2,HY(c.x-2),c.z+8+(k%2)*2,b[3]+1,b[4]*.55,null,sC,{op:.55})}
 [[9,'vc_pilier_soufre','vc_pilier_soufre'],[19,'vc_creuset_lave','vc_forge_fournaise'],[29,'vc_trone_cratere','vc_cratere_fume']].forEach(([k,a,b])=>{const c=camp(k);pose(root,a,c.x+2,HY(c.x+2),c.z-4,0,1.5,null,sC,{op:.55});pose(root,b,c.x+5.5,HY(c.x+5.5),c.z,0,1.4,null,sC,{op:.55})});
 E.lum=new T.PointLight('#ffb070',.8,40,1.5);root.add(E.lum);
 ST.feux=[];for(let k=0;k<NR;k++){const c=NP(k),f=O().feu(root,c.x-.8,c.y+.25,c.z+1.8,.8,'#ff7a1a',Lm);ST.feux.push(f)}
}
function modeles(){
 const E=O().E,c=Math.round(O().clamp(E.s,0,NR)),want=[c-1,c,c+1].filter(i=>i>=0&&i<NR&&i>=lire().n);
 for(const k in ST.mods)if(!want.includes(+k)){ST.mods[k].forEach(m=>F('rm')(m.outer));delete ST.mods[k]}
 want.forEach(i=>{if(ST.mods[i])return;const ids=[];RENC[i].v[RENC[i].v.length-1].forEach(s=>{if(!ids.includes(s.id))ids.push(s.id)});
  const big=RENC[i].boss,show=big?ids.filter(id=>/vulcanor|igniferra|cataclysme/.test(id)):ids.slice(0,3),C0=camp(i),ms=[];
  show.forEach((id,k)=>{const tpl=F('byId')(id);if(!tpl)return;const m=F('buildModel')(tpl.look,1,big?1.6:1);habille(m,tpl.look);m.base.visible=false;
   const w=show.length===1?0:(k-(show.length-1)/2)*3;m.outer.position.set(C0.x+(big?1.5:0),C0.y,C0.z+w*.6);m.outer.rotation.y=-Math.PI/2;m.ph0=Math.random()*9;O().E.root.add(m.outer);ms.push(m)});
  ST.mods[i]=ms});
}
function camNav(s,pos,look){const a=NP(s-.7),b=NP(s+.3);pos.set(a.x,a.y+4.6,a.z+7.6);look.set(b.x,b.y+1.3,b.z-1.2)}
const anim=(d,f,e)=>O().anim(d,f,e),pause=ms=>O().pause(ms),msg=(t,s,c)=>O().msg(t,s,c),cine=o=>O().cine(o),fondu=(o,b)=>O().fondu(o,b);
async function arrivee(){
 const E=O().E,g=E.gen,c=lire(),f=Math.min(c.n,NR-1);ST.f=f;cine(1);E.s=f-1.3;E.sT=f;
 if(!f&&!(J('SV').volcan?.cv||[]).includes('volcan_ouverture')){
  await O().escale(3,'Les Neuf veulent réveiller Cataclysme avec le souffle des captifs. Brise les chaînes.');
  if(g!==E.gen||!E.live)return;
 }
 msg('Les Terres Volcaniques',c.n>=NR?'Cataclysme dort dans la roche. La montagne donne encore ses trésors.':`Chapitre 3 · ${ZONES[zo(f)].nom} · rencontre ${f+1} sur ${NR}`,'titre');F('sfx')('cast','feu');
 await anim(2600,p=>{E.s=O().lerp(f-1.3,f,O().sm(p))});if(g!==E.gen)return;msg(null);cine(0);E.s=E.sT=f;F('render')();
}
async function lancer(){
 const E=O().E,i=ST.f,c=lire();if(E.cine||E.eq||i>c.n||i>=NR||!O().equipe().length||!E.live)return;
 const g=++E.gen;cine(1);F('sfx')('swipe');const s0=E.s;
 await anim(900,p=>{E.s=s0+.35*O().sm(p)});if(g!==E.gen)return;fondu(1);await pause(420);if(g!==E.gen||!E.live)return;
 cine(0);combat(i);
}
async function retour(P){
 const E=O().E,g=E.gen,i=P.i;cine(1);E.s=E.sT=ST.f=i;
 if(P.win){
  await pause(500);if(g!==E.gen)return;
  if(P.first)(ST.mods[i]||[]).forEach(m=>{try{F('burstAt')(m.outer.position.clone().setY(1),'#ff7a1a',12,1)}catch(e){}m.outer.visible=false});
  msg(P.first?'Rencontre gagnée':'Victoire',lootTxt(P.rew),'vic');F('sfx')(P.first?'lvl':'coin');ST.recap={i,t:lootTxt(P.rew)};
  await pause(2200);if(g!==E.gen)return;
  if(P.first&&i===NR-1)return finale(g);
  if(P.first){ST.f=i+1;E.sT=i+1;const zz=zo(i+1)!==zo(i);msg(zz?ZONES[zo(i+1)].nom:`Rencontre ${i+2}`,zz?'Une nouvelle zone de l’ascension':RENC[i+1].regle.n+' — '+RENC[i+1].t,zz?'titre':'sub');await anim(2200,p=>{E.s=O().lerp(i,i+1,O().sm(p))});if(g!==E.gen)return}
 }else{await pause(400);F('shake')(400);F('sfx')('debuff');msg('Repoussé','Conseil : '+P.conseil,'def');ST.recap={i,c:P.conseil};await pause(3600);if(g!==E.gen)return}
 msg(null);cine(0);F('render')();
}
/* fin du chapitre : le cratère s'éteint, une lueur à l'horizon (chapitre 4) */
async function finale(g0){
 const E=O().E,g=g0||++E.gen,T3=J('T3');cine(1);ST.fin=1;
 const sc=T3.scene,c1=sc.background.clone(),c2=new THREE.Color('#2a1a30'),f1=sc.fog.color.clone(),f2=new THREE.Color('#3a2440');
 msg('Le volcan s’endort…','La lave refroidit sur les pentes de la Caldeira.','titre');F('sfx')('win');
 const s0=E.s;await anim(3200,p=>{E.s=O().lerp(s0,NR-.3,O().sm(p));sc.background.copy(c1).lerp(c2,p);sc.fog.color.copy(f1).lerp(f2,p);if(ST.glo)ST.glo.material.opacity=.8*(1-p)});
 if(g!==E.gen)return;
 ST.vue=1;msg('Chapitre 4 — à venir','Du haut du cratère, on voit au loin une lueur nouvelle. La suite de l’aventure arrive bientôt.','titre');
 await pause(4200);if(g!==E.gen)return;const c=prog();if(!c.fin){c.fin=1;F('save')()}msg(null);cine(0);F('render')();
}
function entrer(E){
 if(window.VcB3)VcB3.pre();O().textures();ST.mods={};ST.mats=[];ST.vue=0;ST.fin=0;E.mods={};E.plage=0;ST.root=E.root;
 const T3=J('T3');E.pl=T3.scene.children.filter(o=>o.isPointLight&&o!==T3.fl).map(l=>[l,l.intensity]);E.pl.forEach(([l])=>l.intensity=0);T3.fl.intensity=0;
 T3.envAnim.push((t,dt)=>{J('WIND').value=t;F('ptUpload')(dt)});
 scene(E);
 const P=ST.pend;ST.pend=null;ST.recap=null;
 if(P)retour(P);else if(E.prev==='battle'){const c=lire();ST.f=Math.min(c.n,NR-1);E.s=E.sT=ST.f}else if(ST.revoir){ST.revoir=0;ST.f=NR-1;E.s=E.sT=NR-1;finale()}else arrivee();
}
function sortir(E){
 for(const k in ST.mods)ST.mods[k].forEach(m=>F('rm')(m.outer));ST.mods={};ST.feux=[];ST.root=null;if(J('S').screen!=='battle')ANIMS.length=0;
 ST.mats.forEach(m=>m.dispose&&m.dispose());ST.mats=[];const T3=J('T3');T3.dl.castShadow=J('QL')>0;
}
const _c1=new THREE.Color(),_c2=new THREE.Color();
function toilesVue(on){
 const A=ST.toiles;if(!A||A.length<3||!!A.vue===on)return;A.vue=on;const c=A[2];
 [[A[1],-1],[A[0],1]].forEach(([f,k])=>{if(on){f.av=[f.material,f.position.x,f.scale.x];f.material=c.material;f.position.x=c.position.x+k*190*c.scale.x;f.scale.x=-c.scale.x}else{[f.material,f.position.x,f.scale.x]=f.av}});
}
function frame(t,dt){
 const E=O().E,T3=J('T3'),c=T3.camera;O().camSize();
 if(!E.cine)E.s+=(E.sT-E.s)*(1-Math.exp(-dt*.004));
 if(!ST.vue)modeles();const p=new THREE.Vector3(),l=new THREE.Vector3();camNav(ST.vue?NR-.3:E.s,p,l);
 if(ST.cone)ST.cone.visible=!ST.vue&&!ST.fin;toilesVue(!!ST.vue);
 if(ST.vue){const a=t*.06;const e=NP(NR-1);p.set(e.x-4+Math.sin(a)*2,e.y+17.5,14);l.set(e.x-14,e.y+(c.aspect>1.9?19.5:21.5),-60)}
 if(T3.shake>0){T3.shake-=dt;p.x+=(Math.random()-.5)*.3;p.y+=(Math.random()-.5)*.3}c.position.copy(p);c.lookAt(l);
 /* le ciel et la brume suivent la zone */
 if(!ST.fin){const s=O().clamp(E.s,0,NR-1),z=Math.min(1.999,Math.max(0,(s-8.5)/10)),z0=Math.floor(z),k=O().sm(O().clamp((z-z0)*1.6-.3,0,1));const A=ZONES[z0],Bz=ZONES[Math.min(2,z0+1)];
  _c1.set(A.sky).lerp(_c2.set(Bz.sky),k);T3.scene.background.copy(_c1);_c1.set(A.fog).lerp(_c2.set(Bz.fog),k);T3.scene.fog.color.copy(_c1)}
 (ST.feux||[]).forEach((f,k)=>{if(Math.abs(k-E.s)<2.5){f.k=k<lire().n?.15:1;O().attise(f,t)}});
 for(const k in ST.mods)ST.mods[k].forEach(m=>F('idleAnim')(m,t+m.ph0,p));
 for(const f of ANIMS)f(t);
 if(ST.lave)ST.lave.material.emissiveIntensity=1.2+Math.sin(t*1.3)*.3;if(ST.glo&&!ST.fin)ST.glo.material.opacity=.6+Math.sin(t*.9)*.2;
 if(E.lum){const a=NP(O().clamp(E.s,0,NR));E.lum.position.set(a.x,a.y+4,a.z+2)}
 if(window.AtlasAventure)AtlasAventure.guide(t,dt,NP,E.s,ST.vue||ST.fin);
 F('draw')(c);
}
function aller(i){const E=O().E;i=O().clamp(Math.round(i),0,NR-1);if(E.cine||ST.vue)return;if(i!==ST.f){ST.f=i;E.sT=i;F('sfx')('swipe');F('render')()}}
function simuler(n){
 const c=lire(),i=O().clamp(ST.f|0,0,NR-1);n=Math.max(1,Math.min(10,+n||1));
 if(i>=c.n||!O().equipe().length)return;
 if(window.EnergieReliques){const ec=EnergieReliques.costCav(3,i)*n;if(!EnergieReliques.spend('cav',ec)){EnergieReliques.showNoEnergy('cav',ec);return}}
 const SV=J('SV'),L=niv(i),CH=J('CH');SV.chests=SV.chests||{};
 let gold=0,gems=0,steel=0,gears=0,chests=0,rels=0;
 for(let k=0;k<n;k++){
  const r=REG.rec(i,L,false);
  gold+=r.gold;gems+=r.gems;steel+=r.steel;
  const gr=window.Rangs?F('modTire')(RENC[i].boss?'volcB':'volc',false,r.tier):F('rollGear')(r.tier);if(gr)gears++;
  const ch=r.chest&&CH[r.chest]?r.chest:r.chest?'or':null;if(ch){SV.chests[ch]=(SV.chests[ch]|0)+1;chests++}
  const rq=2+Math.floor(i/8)+((i%10===9)?2:0);if(window.EnergieReliques){EnergieReliques.addRelic('vol',rq);rels+=rq}
 }
 SV.gold+=gold;SV.gems+=gems;SV.steel+=steel;
 F('qct')('sim',n);F('qct')('win',n);if(BOSSI.includes(i))F('qct')('boss',n);
 const txt=`Sim ×${n} : +${gold} or · +${steel} acier${gems?` · +${gems} gemmes`:''}${rels?` · +${rels} Rel. Volcan`:''}${gears?` · +${gears} module${gears>1?'s':''}`:''}${chests?` · +${chests} coffre${chests>1?'s':''}`:''}`;
 ST.recap={i,t:txt};
 try{F('sfx')('chest')}catch(e){}
 if(window.EnergieReliques)EnergieReliques.showToast(txt);
 F('save')();F('render')();
}
function x(a,b){
 const E=O().E;
 if(a==='f'){ST.pend=null;return combat(+b)}
 if(a==='sim')return simuler(+b||1);
 if(a==='to')return aller(+b);if(a==='go')return V_()&&E.live?lancer():combat(ST.f);
 if(a==='sortie'){if(!lire().fin&&lire().n<NR)return;if(E.live){if(ST.vue)return;return finale()}return}
 if(a==='retour'){ST.vue=0;ST.fin=0;ST.f=NR-1;E.s=E.sT=NR-1;return F('render')()}
}
/* ====================== le panneau ====================== */
function vue(){
 const E=O().E,c=lire(),V=V_(),nav=F('nav'),pic=F('pic'),byId=F('byId'),SHORT=F('SHORT');
 if(!V&&!E.live)ST.f=Math.min(c.n,NR-1);
 const bas=`<div class="cv-msg" aria-live="polite"></div><div class="cv-fade"></div><button class="btn ghost cv-skip" data-x="cav:skip">Passer ›</button>`;
 if(ST.vue)return nav('Aventure')+`<div class="cv vc"><aside class="cv-p">${O().onglets()}<div class="cv-h"><span class="cv-n">Chapitre 4</span><span class="cv-s lock">À venir</span></div><p class="cv-t">Le volcan s’est endormi. Du haut du cratère, on voit au loin une lueur nouvelle. La suite de l’aventure arrive bientôt.</p><p class="cv-r"><span class="cv-ok">Chapitre 3 terminé : Vulcanor, Igniferra et Cataclysme sont tombés.</span></p><div class="cv-a"><button class="btn big" data-x="cav:retour">Revoir le Volcan</button><button class="btn ghost" data-go="home">Accueil</button></div></aside>${bas}</div>`;
 const i=O().clamp(ST.f|0,0,NR-1),e=RENC[i],z=zo(i),k=i<c.n?'done':i===c.n?'cur':'lock',L=niv(i),r=REG.rec(i,L,k!=='done'),team=O().equipe(),tp=team.reduce((a,id)=>a+F('pOwn')(id),0);
 const ids=[];e.v.forEach(w=>w.forEach(s=>{if(!ids.includes(s.id))ids.push(s.id)}));
 const btn=k==='lock'?'<button class="btn big" disabled>Verrouillée</button>':!team.length?'<button class="btn big" disabled>Aucune équipe</button>':k==='done'?`<button class="btn big" data-x="cav:sim:1">Simuler ×1</button><button class="btn ghost" data-x="cav:sim:5">×5</button><button class="btn ghost" data-x="cav:go">Rejouer</button>`:`<button class="btn big" data-x="cav:go">Niveau suivant</button>`;
 const rec=ST.recap&&ST.recap.i===i?(ST.recap.c?`<span class="cv-ko">Conseil : ${ST.recap.c}</span>`:`<span class="cv-ok">Reçu : ${ST.recap.t}</span>`):`${k==='done'?'Rejouer':'1re victoire'} : <b>${(r.gold).toLocaleString('fr-FR')} or</b> · <b>${r.gems} gemmes</b> · ${r.steel} acier${r.chest?' · '+J('CH')[r.chest].n.toLowerCase():''}${modTx(e.boss?'volcB':'volc',k!=='done')}`;
 const zl=`<p class="vc-z">${ZONES[z].nom}${e.waves||e.v.length>1?` · ${e.v.length} vagues`:''}</p>`;
 return nav('Les Terres Volcaniques')+`<div class="cv vc"><aside class="cv-p ${k}" aria-live="polite">${O().onglets()}${zl}<div class="cv-h"><span class="cv-n">${e.boss?'Boss':'Rencontre '+(i+1)}<small>${e.boss?' · rencontre '+(i+1):' / '+NR}</small></span><span class="cv-s ${k}">${{done:'Vaincue',cur:'À affronter',lock:'Plus loin'}[k]}</span></div>
 <h3 class="cv-ti">${e.t}</h3>${SHORT()?'':`<p class="cv-tx">${e.txt}</p>`}<p class="cv-rg"><b>${e.regle.n}</b> ${e.regle.d}</p>
 <div class="cv-en">${ids.map(id=>{const t=byId(id);return t?`<span title="${t.name}">${pic(t)}</span>`:''}).join('')}<small>${ids.map(id=>byId(id)&&byId(id).name.split(',')[0]).filter(Boolean).slice(0,3).join(', ')}${ids.length>3?'…':''} · niveau ${L}</small></div>
 <p class="cv-r">${rec}</p>
 <div class="cv-tm"><span class="cv-tmp">${team.map(id=>pic(byId(id))).join('')}</span><span class="cv-tmi">${team.length?`${team.length}/5 · ${SHORT()?'puiss.':'puissance'} ${tp}`:'Aucun dragon dans l’équipe'}</span><button class="btn ghost cv-tmb" data-x="cav:eq:1">${SHORT()?'Changer':'Changer l’équipe'}</button></div>
 <div class="cv-a"><button class="btn ghost cv-ar" data-x="cav:to:${i-1}"${i>0?'':' disabled'} aria-label="Rencontre précédente">◀</button>${btn}<button class="btn ghost cv-ar" data-x="cav:to:${i+1}"${i<NR-1?'':' disabled'} aria-label="Rencontre suivante">▶</button></div></aside>
 <nav class="cv-g vc-g" aria-label="Rencontres">${RENC.map((r_,n)=>{const kk=n<c.n?'done':n===c.n?'cur':'lock';return`<button class="${kk}${n===i?' on':''}${r_.boss?' ct-b':''}" data-x="cav:to:${n}" aria-label="${r_.t}">${r_.boss?'★':n+1}</button>`}).join('')}<button class="${c.fin||c.n>=NR?'done':'lock'} cv-out" data-x="cav:sortie"${c.fin||c.n>=NR?'':' disabled'} aria-label="Regarder le cratère" title="Fin du chapitre">☀</button></nav>
 ${V?'<p class="cv-hint">← → pour gravir le volcan</p>':''}${bas}${E.eq?O().editeur():''}</div>`;
}
function lieu(){const c=lire();return['cav','Les Terres Volcaniques',c.fin||c.n>=NR?'Chapitre 3 terminé · rejoue pour le butin':`Aventure · ${RENC[Math.min(c.n,NR-1)].boss?'boss':'rencontre '+(c.n+1)+'/'+NR}`,c.n<NR?'hot':'']}
function style(){if(document.getElementById('vc-css'))return;const s=document.createElement('style');s.id='vc-css';s.textContent=`
.vc .cv-p{background:rgba(30,14,10,.82)}.vc .cv-rg{background:rgba(255,120,40,.08);border-color:rgba(255,140,60,.35)}.vc .cv-rg b{color:#ffb070}.vc .cv-g .ct-b{color:#ffd166}
.vc-z{margin:2px 0 0;font-size:.78em;letter-spacing:.06em;text-transform:uppercase;color:#ff9a5a}.vc-g{grid-auto-flow:column;grid-template-rows:repeat(10,auto);grid-template-columns:repeat(3,38px)}
html.short .vc-g{grid-template-columns:repeat(3,32px)}html.short .vc-z{font-size:.66em}`;document.head.appendChild(s)}

/* ====================== la fin de la Côte mène au Volcan ====================== */
function pontCote(){
 const K2=Caverne.CHX&&Caverne.CHX[2],ou=Caverne.outils;
 if(K2&&!K2.vcPont){K2.vcPont=1;const v0=K2.vue;K2.vue=function(){let h=v0.apply(this,arguments);try{if(ouvert()&&typeof h==='string'&&h.indexOf('Chapitre 3 : l’Archipel des Brumes')>=0)h=h.replace('Chapitre 3 : l’Archipel des Brumes','Chapitre 3 : les Terres Volcaniques').replace('<span class="cv-s lock">Bientôt</span>','<span class="cv-s cur">Ouvert</span>').replace(/Au large de la Côte des Brisants, une île fume sous la brume\. La suite de l’aventure arrive bientôt\./,'Au large, l’île qui fumait est un volcan. Vulcanor, Igniferra et Cataclysme veulent faire sauter la caldeira : arrête-les avant qu’elle n’engloutisse la Côte.').replace('<button class="btn big" data-x="cav:retour">Revoir la Côte</button>','<button class="btn big" data-x="cav:ch:3">Partir vers le Volcan</button><button class="btn ghost" data-x="cav:retour">Revoir la Côte</button>')}catch(e){}return h}}
 if(ou&&!ou.vcPont){ou.vcPont=1;const m0=ou.msg;ou.msg=function(t,s,c){if(t==='Chapitre 3 : l’Archipel des Brumes'&&ouvert()){t='Chapitre 3 : les Terres Volcaniques';s='Au large, l’île fume : c’est un volcan. Ouvre l’onglet « Ch. 3 · Volcan ».'}return m0.call(this,t,s,c)}}
}

/* ====================== démarrage ====================== */
const K={n:3,nom:'Les Terres Volcaniques',court:'Volcan',annonce:'Au large de la Côte, l’île fume : c’est un volcan. Trois maîtres du feu veulent en faire sauter la caldeira.',
 ouvert,lieu,vue,entrer,sortir,frame,aller,x,salle,depart,ia,marques,fin,finBox,butin,etiquette};
function init(){
 if(!window.Caverne||!Caverne.chapitre)return;
 const R=J('R');TPL.forEach(t=>{if(!R.find(c=>c.id===t.id))R.push(Object.assign({x:1,npc:1},t))});getters();style();
 if(window.Jauge&&Jauge.assistPNJ)Jauge.assistPNJ({
  vc_molosse_obsidienne:{k:'basic',m:'hasard',p:.45,r:1,parmi:['vc_molosse_obsidienne']},
  vc_salamandre:{k:'basic',m:'hasard',p:.35,r:1,parmi:['vc_salamandre']},
  vc_vulcanor:{k:'basic',m:'tous',p:.4,r:1,parmi:['vc_pilier_soufre'],max:2},
  vc_igniferra:{k:'basic',m:'tous',p:.4,r:1,parmi:['vc_creuset'],max:2},
  vc_cataclysme:{k:'basic',m:'tous',p:.35,r:1,parmi:['vc_aile_magma'],max:2}});
 Caverne.chapitre(K);pontCote();
}
window.Volcan={get __an(){return ANIMS},init,REG,RENC,TPL,ZONES,solY:HY,get __s(){return ST},xdef,niv,combat,conseil,veille,habille,glb,lire,ouvert};
if(window.Caverne){const i0=Caverne.init;Caverne.init=function(ev){const r=i0.apply(this,arguments);try{if(!B)B=ev;init()}catch(e){console.warn('Volcan :',e)}return r}}
})();
