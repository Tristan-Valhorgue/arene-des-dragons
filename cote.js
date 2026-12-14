/* Arène des Dragons — Aventure, chapitre 2 : « La Côte des Brisants » (fichier à part, branché par essais/patch_cote.py).
   S'ouvre quand le boss de l'étage 1 de la Caverne (le contremaître) est battu. Dix rencontres le long d'une plage, chacune avec sa règle,
   trois geôliers (Carapax, Vasemère, Abyssombre) qui gardent chacun un dragon prisonnier : la 1re victoire le libère.
   Trois nouveaux dragons jouables (Cendrelys, Mordesève, Nacrelune), déclarés ici par Cote.dragons(…) juste après les
   légendaires du jeu ; ils ne sortent d'aucun coffre (x:1).
   Moteur : celui de la caverne (caverne.js), qui confie à ce fichier tout ce qui concerne le chapitre 2 (Caverne.chapitre).
   Sauvegarde : une seule clé, SV.cote = {n: rencontres gagnées (0 à 10), v, d, fin: 1 quand la fin est vue}.
   Sans ce fichier, le jeu et le chapitre 1 marchent exactement comme avant. */
(()=>{
'use strict';
/* ====================== RÉGLAGES ====================== */
const REG={
 ouvre:10,                         // rencontres de la Caverne à avoir gagnées (10 = boss de l'étage 1 battu) ; ancienne sauvegarde à 9 rencontres (sans SV.cav.e) : 8 = contremaître battu
 nivMin:1,nivMax:70,
 dec:[1,2,2,3,3,4,4,5,5,6],        // niveau des ennemis = moyenne de tes 5 meilleurs dragons + ce décalage
 pv:2.4,atq:1.85,                  // multiplicateurs communs (le chapitre 1 est à 1,6 / 1,4)
 dur:[1,1.1,1,1.3,1.35,1,1.15,1.1,1.15,1],   // en plus, rencontre par rencontre (PV et ATQ des ennemis) : la Côte se durcit en avançant
 hx:{ct_mouette:.8,ct_meduse:.8},ax:{},
 carapace:.22,                     // pince-roche : protection refaite à chacun de ses tours (part de ses PV)
 harpon:2,                         // noyeur : tours pendant lesquels les noyeurs visent le dragon harponné
 decharge:.08,                     // méduse : dégâts à ton équipe quand elle meurt (part des PV max) + étourdit celui qui l'achève
 chant:25,                         // chanteuse : énergie d'ultime volée à chaque dragon
 ressac:.5,                        // noyé : relevé à 50 % de ses PV (une fois), sauf s'il est achevé par un dragon de Feu ou de Lumière
 orage:{cycle:3,coup:.32},         // passe des tempêtes : tous les 3 tours ennemis, la foudre (32 % des PV max, moitié avec DÉF▲)
 serre:.14,                        // pince et tentacule : dégâts à chaque tour au dragon étreint (part de ses PV max)
 b1:{eh:7,cit:.2,repousse:3,coqTour:3,renvoi:1,coqDef:.1,raz:1.6,p2:.5,rage:14},                              // Carapax
 b2:{eh:7.5,cou:.3,repousse:2,vase:3,seve:.05,p2:.5,p3:.25,rage:16},                                          // Vasemère
 b3:{eh:10,flots:.15,flots1:.5,maree:5,raz:3,repousse:3,etreinte:4,encre:3,p2:.6,p3:.3,gouffre:.45,rage:15},   // Abyssombre
 eclats:3,                         // rejouer un geôlier : éclats de son ancien prisonnier
 rec:(i,L,first)=>{const boss=BOSS[i],fin=i===9;
  if(first)return{gold:boss?260+90*L:Math.max(600,120+55*L),gems:boss?(fin?150:90):[15,18,0,20,22,0,25,25,28][i]||20,chest:fin?'magique':boss?'legende':i>=6?'or':i>=3?'or':'argent',steel:10+Math.floor(L/2)+(boss?25:0),tier:3};
  return{gold:Math.min(320,Math.round((32+16*L)*(boss?1.6:1))),gems:boss?5:2,chest:null,steel:3+Math.floor(L/4),tier:Math.min(3,Math.floor(L/18))}}
};
const NR=10,BOSS={2:'cendrelys',5:'mordeseve',9:'nacrelune'};const GEOLIER={2:'ct_carapax',5:'ct_vasemere',9:'ct_kraken'};
let B=null;const C={};
const J=n=>B?B(n):window.Caverne.outils.J(n),F=n=>C[n]||(C[n]=J(n));
const O=()=>window.Caverne.outils;
const hit=(u,t,m)=>F('hit')(u,t,m),addEff=(t,k,n)=>F('addEff')(t,k,n),pop=(u,s,c)=>F('pop')(u,s,c),log=h=>F('log')(h),Nn=u=>F('N')(u),
 has=(u,k)=>u.eff.some(e=>e.k===k),foes=u=>F('foes')(u),allies=u=>F('allies')(u),tmv=(u,x,q)=>F('tm')(u,x,q),dmg=(t,d,c,s)=>F('dmg')(t,d,c,s),
 heal=(t,p)=>F('heal')(t,p),shield=(t,p)=>F('shield')(t,p),enr=(t,x)=>F('en')(t,x,true),sans=(u,ks)=>{u.eff=u.eff.filter(e=>!ks.includes(e.k))};
const V_=()=>!!J('V');

/* ====================== LES TROIS DRAGONS LIBÉRÉS ====================== */
const vorace=(u,r)=>{if(r&&r.killed&&!u.dead){heal(u,.15);enr(u,25);pop(u,'SÈVE VORACE','buff')}};
function relever(a,pv){a.dead=false;a.hp=Math.max(1,Math.round(pv));a.eff=[];a.sh=0;a.en=0;a.tm=20;a.fell=0;
 if(V_()&&a.m){F('rm')(a.m.outer);a.m=F('buildChar')(a);habille(a.m,a.tpl.look);F('waveIntro')([a])}}
function reflux(u){const L=u.ctRefl;if(!L)return;u.ctRefl=null;let n=0;
 L.forEach(([a,h])=>{if(a.fled)return;if(a.dead){relever(a,h*.4);pop(a,'REFLUX : RELEVÉ','buff');n++}else if(a.hp<h){const v=h-a.hp;a.hp=h;pop(a,'+'+v+' REFLUX','heal');n++}});
 log(n?`<b>Reflux</b> : la marée rend à l’équipe de ${Nn(u)} ce qu’elle avait perdu.`:`<b>Reflux</b> : la marée revient, rien n’a été perdu.`)}
const DR=[
 {id:'cendrelys',x:1,cote:1,name:'Cendrelys',role:'Dragonne des braises douces',el:'feu',rar:'L',cls:'Soigneuse',hp:1350,atk:112,def:48,spd:116,
  look:{c:'#d2552a',c2:'#ffe0b0',c3:'#fff6e0',wc:'#ff9a5a',eye:'#fff1a8',horn:'halo',wing:'feather',tip:'leaf',spk:'leaf',size:1.1,neck:1.2,tailL:1.15,glow:1,bg:'#ff9a5a'},
  basic:{n:'Braise tiède',t:'enemy',d:'90% de dégâts, puis soigne de 8% l’allié le plus blessé.',f:(u,t)=>{hit(u,t,.9);const w=F('weakest')(allies(u));if(w)heal(w,.08)},a:['proj',{c:['#ffb070','#fff1c8'],arc:.3}]},
  special:{n:'Lys de cendre',cd:3,t:'allAllies',d:'Soigne tous tes dragons de 16%, retire un malus à chacun et donne RÉGÉN (2 tours).',f:u=>allies(u).forEach(a=>{heal(a,.16);F('cleanse')(a,1);addEff(a,'regen',2)}),a:['bloom',{c:['#ffb070','#fff6e0']}]},
  ult:{n:'Aube de cendre',t:'allAllies',d:'Soigne tous tes dragons de 28%, PROTECTION de 12% et ATQ▲ (2 tours).',f:u=>allies(u).forEach(a=>{heal(a,.28);shield(a,.12);addEff(a,'offUp',2)}),a:['bless',{c:['#ff8a3a','#ffe0b0','#ffffff']}]},
  passive:{n:'Cœur de braise',d:'Au début de chacun de ses tours, si un allié est sous 35% de PV, elle le soigne de 12%.'},
  onTurn:u=>{const w=allies(u).filter(a=>a.hp<a.max*.35).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];if(w){heal(w,.12);pop(w,'CŒUR DE BRAISE','buff')}}},
 {id:'mordeseve',x:1,cote:1,name:'Mordesève',role:'Dévoreur de sève',el:'nature',rar:'L',cls:'Attaquant',hp:1250,atk:158,def:40,spd:108,
  look:{c:'#2c4a1c',c2:'#9ad04a',c3:'#e4ff8a',wc:'#3d6a22',eye:'#ff4a3a',horn:'antler',wing:'big',tip:'club',spk:'leaf',size:1.32,neck:1.05,tailL:1.25,bulk:1.2,moss:1,bg:'#5fbf4e'},
  basic:{n:'Croc d’épine',t:'enemy',d:'110% de dégâts (140% si la cible est sous 50% de PV).',f:(u,t)=>vorace(u,hit(u,t,t.hp<t.max*.5?1.4:1.1)),a:['claw',{c:['#9ad04a','#e4ff8a']}]},
  special:{n:'Ronces voraces',cd:3,t:'enemy',d:'180% de dégâts. S’il achève sa cible, il rejoue aussitôt (+100% de jauge).',f:(u,t)=>{const r=hit(u,t,1.8);vorace(u,r);if(r&&r.killed)tmv(u,100,true)},a:['charge',{c:['#9ad04a','#3d6a22']}]},
  ult:{n:'Floraison carnivore',t:'enemy',d:'300% de dégâts à la cible et 100% à tous les autres, avec POISON (2 tours).',f:(u,t)=>{const r=hit(u,t,3);if(r.ok&&!t.dead)addEff(t,'scandal',2);vorace(u,r);foes(u).forEach(x=>{if(x===t)return;const q=hit(u,x,1);if(q.ok&&!x.dead)addEff(x,'scandal',2);vorace(u,q)})},a:['devour',{c:['#9ad04a','#e4ff8a','#ff4a3a']}]},
  passive:{n:'Sève vorace',d:'Quand une de ses attaques achève un adversaire, il récupère 15% de ses PV et 25 d’énergie.'}},
 {id:'nacrelune',x:1,cote:1,name:'Nacrelune',role:'La marée qui revient',el:'eau',rar:'L',cls:'Contrôle',hp:1300,atk:128,def:46,spd:120,startTm:20,
  look:{c:'#3a6fb0',c2:'#e8f4ff',c3:'#bfe8ff',wc:'#7ab8e8',eye:'#ffffff',horn:'fin',wing:'crystal',tip:'fin',spk:'fin',size:1.12,neck:1.3,tailL:1.35,glow:1,stars:1,bg:'#3aa6e8'},
  basic:{n:'Écume d’argent',t:'enemy',d:'95% de dégâts et retire un bonus de la cible.',f:(u,t)=>{if(hit(u,t,.95).ok){const E=J('EFF'),k=t.eff.findIndex(e=>E[e.k]&&E[e.k].buff);if(k>=0){pop(t,'−'+E[t.eff[k].k].l,'debuff');t.eff.splice(k,1)}}},a:['proj',{c:['#e8f4ff','#7ab8e8'],arc:.2}]},
  special:{n:'Contre-courant',cd:3,t:'enemy',d:'120% de dégâts : la cible perd 35% de jauge et ton dragon le plus lent les gagne.',f:(u,t)=>{if(hit(u,t,1.2).ok){tmv(t,-35);const s=allies(u).filter(a=>a!==u).sort((a,b)=>a.tm-b.tm)[0];if(s)tmv(s,35)}},a:['wave',{c:['#3a6fb0','#e8f4ff']}]},
  ult:{n:'Reflux',t:'allAllies',d:'La marée note l’état de ton équipe : au début du prochain tour de Nacrelune, chaque dragon retrouve les PV perdus depuis, et ceux tombés entre-temps se relèvent (40%). +20% de jauge à tous.',f:u=>{u.ctRefl=allies(u).map(a=>[a,a.hp]);allies(u).forEach(a=>tmv(a,20,true));pop(u,'REFLUX NOTÉ','buff');log(`${Nn(u)} lance <b>Reflux</b> : la marée reviendra à son prochain tour.`)},a:['wave',{c:['#bfe8ff','#3a6fb0','#ffffff']}]},
  passive:{n:'La marée revient toujours',d:'Commence avec +20% de jauge. Si elle tombe avant son prochain tour, le Reflux est perdu : protège-la.'},
  onTurn:u=>reflux(u)}
];
const ROLES={cendrelys:'soigneur',mordeseve:'frappeur',nacrelune:'entraveur'},JAUGES={cendrelys:'soin',mordeseve:'inflige',nacrelune:'tempo'};
const ORIG={cendrelys:'prisonnière de Carapax, sur la Côte des Brisants (Aventure, chapitre 2)',mordeseve:'prisonnier de Vasemère, sur la Côte des Brisants (Aventure, chapitre 2)',nacrelune:'prisonnière d’Abyssombre, sur la Côte des Brisants (Aventure, chapitre 2)'};
/* accroche : juste après les légendaires du jeu, avant l'installation des rôles, des camps et des jauges */
function dragons(ev){
 B=ev;const R=J('R');DR.forEach(d=>{if(!R.find(c=>c.id===d.id))R.push(d)});
 if(window.Pouvoirs&&Pouvoirs.ROLE)for(const k in ROLES)if(!Pouvoirs.ROLE[k])Pouvoirs.ROLE[k]=ROLES[k];
 if(window.Jauge&&Jauge.JAUGE)for(const k in JAUGES)if(!Jauge.JAUGE[k])Jauge.JAUGE[k]=JAUGES[k];
 if(window.Camps&&Camps.origine&&!Camps.origine.ct){const o=Camps.origine;Camps.origine=c=>c&&ORIG[c.id]?ORIG[c.id]:o(c);Camps.origine.ct=1}
}

/* ====================== LES ENNEMIS DE LA CÔTE ====================== */
const MORT={onAllyDeath:(a,t)=>mort(t)};
const TPL=[
 {id:'ct_mouette',name:'Mouette pillarde',role:'Voleuse d’énergie',el:'eau',rar:'C',cls:'Assassin',hp:560,atk:104,def:14,spd:150,
  look:{beak:1,wing:'feather',horn:'none',c:'#f2f2ee',c2:'#cfd6dc',c3:'#f0a030',wc:'#e8ecef',eye:'#1a1a1a',tip:'fin',spk:'fin',size:.55,neck:.9,tailL:.6},
  basic:{n:'Coup de bec',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['claw',{c:['#ffffff']}]},
  special:{n:'Chapardage',cd:3,t:'enemy',d:'100% de dégâts et vole 20 d’énergie d’ultime.',f:(u,t)=>{if(hit(u,t,1).ok){enr(t,-20);enr(u,20);pop(t,'−20 ÉNERGIE','debuff')}},a:['charge',{c:['#f0a030']}]},
  ult:{n:'Piqué',t:'enemy',d:'230% de dégâts.',f:(u,t)=>hit(u,t,2.3),a:['meteor',{c:['#ffffff','#f0a030']}]},
  passive:{n:'Nuée',d:'Quand une mouette frappe, une autre mouette frappe aussi. Ses chapardages volent l’énergie de tes ultimes.'}},
 {id:'ct_pinceroche',name:'Pince-roche',role:'Crabe des épaves',el:'nature',rar:'R',cls:'Rempart',hp:1500,atk:92,def:46,spd:80,
  look:{ctF:'crabe',c:'#a0522d',c2:'#e8b070',c3:'#3a1a10',size:.8},
  basic:{n:'Pince',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['claw',{c:['#e8b070']}]},
  special:{n:'Repli',cd:3,t:'self',d:'PROVOC (1 tour) et PROTECTION de 15%.',f:u=>{addEff(u,'taunt',1);shield(u,.15)},a:['aura',{c:['#a0522d','#e8b070']}]},
  ult:{n:'Coup de pince',t:'enemy',d:'200% de dégâts.',f:(u,t)=>hit(u,t,2),a:['charge',{c:['#e8b070']}]},
  passive:{n:'Carapace',d:'À chacun de ses tours il refait sa carapace : PROTECTION de 22% de ses PV. Étourdi, il ne la refait pas.'},
  onTurn:u=>{if(!has(u,'stun')&&!u.dead){shield(u,REG.carapace);pop(u,'CARAPACE','buff')}}},
 {id:'ct_noyeur',name:'Noyeur des récifs',role:'Harponneur',el:'eau',rar:'R',cls:'Assassin',hp:820,atk:118,def:24,spd:112,
  look:{k:'human',hat:'bare',wp:'spear',skin:'#4f8a86',c:'#2a4a52',c2:'#1a2a30',c3:'#8ad0c0',eye:'#e0ff6a',size:1,thick:.95,ctHarpon:1,ctNageoire:1},
  basic:{n:'Trident',t:'enemy',d:'100% de dégâts. Vise le dragon harponné.',f:(u,t)=>hit(u,t,1),a:['charge',{c:['#8ad0c0']}]},
  special:{n:'Harpon',cd:3,t:'enemy',d:'120% de dégâts, DÉF▼ et −30% de jauge : la cible est HARPONNÉE, tous les noyeurs la visent (2 tours).',f:(u,t)=>{if(hit(u,t,1.2).ok&&!t.dead){addEff(t,'defDown',2);tmv(t,-30);t.ctHarp=REG.harpon;pop(t,'HARPONNÉ','debuff')}},a:['proj',{c:['#c8b48a','#8ad0c0'],arc:.1}]},
  ult:{n:'Lame de ressac',t:'allEnemies',d:'130% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,1.3)),a:['wave',{c:['#2a6a80','#8ad0c0']}]},
  passive:{n:'Harpon',d:'Le dragon harponné attire les coups de tous les noyeurs pendant 2 tours.'}},
 {id:'ct_meduse',name:'Méduse-lanterne',role:'Lueur électrique',el:'eau',rar:'C',cls:'Soutien',hp:520,atk:86,def:10,spd:120,
  look:{ctF:'meduse',c:'#7ad8ff',c2:'#c88aff',size:.8},
  basic:{n:'Filament',t:'enemy',d:'90% de dégâts et ATQ▼ (1 tour).',f:(u,t)=>{if(hit(u,t,.9).ok)addEff(t,'offDown',1)},a:['bolt',{c:['#7ad8ff','#ffffff']}]},
  special:{n:'Lueur',cd:3,t:'allAllies',d:'Soigne l’allié le plus blessé de 15%.',f:u=>{const w=F('weakest')(allies(u));if(w)heal(w,.15)},a:['bloom',{c:['#7ad8ff','#c88aff']}]},
  ult:{n:'Orage de méduses',t:'allEnemies',d:'120% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,1.2)),a:['storm',{c:['#7ad8ff','#c88aff']}]},
  passive:{n:'Décharge',d:'Quand elle meurt, elle ÉTOURDIT le dragon qui l’a achevée et inflige 8% de leurs PV max à tes dragons.'}},
 {id:'ct_chanteuse',name:'Chanteuse des brisants',role:'Voix des abysses',el:'ombre',rar:'E',cls:'Soutien',hp:900,atk:98,def:26,spd:118,
  look:{k:'human',hat:'hood',wp:'staff',skin:'#8ab0b8',c:'#3a2a5a',c2:'#1a2a3a',c3:'#c890ff',eye:'#c890ff',size:.95,thick:.85,ctChev:1},
  basic:{n:'Note grave',t:'enemy',d:'90% de dégâts.',f:(u,t)=>hit(u,t,.9),a:['wave',{c:['#c890ff','#ffffff']}]},
  special:{n:'Chant des abysses',cd:2,t:'allEnemies',d:'Tous tes dragons perdent 25 d’énergie d’ultime et 10% de jauge.',f:u=>{foes(u).forEach(x=>{enr(x,-REG.chant);tmv(x,-10,true)});log('<b>Chant des abysses</b> : l’énergie de tes ultimes s’écoule.')},a:['aura',{c:['#c890ff','#3a2a5a']}]},
  ult:{n:'Berceuse noire',t:'enemy',d:'120% de dégâts et ÉTOURDIT le dragon le plus chargé en énergie.',f:(u,t)=>{const c=foes(u).slice().sort((a,b)=>b.en-a.en)[0]||t;if(hit(u,c,1.2).ok&&!c.dead)addEff(c,'stun',1)},a:['bolt',{c:['#c890ff','#3a2a5a']}]},
  passive:{n:'Chant des abysses',d:'Un tour sur deux, elle vide l’énergie d’ultime de tes dragons. Abats-la en premier.'}},
 {id:'ct_noye',name:'Noyé du ressac',role:'Revenant des épaves',el:'ombre',rar:'R',cls:'Attaquant',hp:980,atk:110,def:22,spd:100,
  look:{k:'human',hat:'band',wp:'sword',skin:'#8aa8a8',c:'#3a4a4a',c2:'#2a3030',c3:'#6ad0a0',eye:'#a0ffe0',size:1.02,thick:1,ctAlgues:1},
  basic:{n:'Lame rouillée',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['claw',{c:['#a0ffe0']}]},
  special:{n:'Étreinte froide',cd:3,t:'enemy',d:'130% de dégâts et −30% de jauge.',f:(u,t)=>{if(hit(u,t,1.3).ok)tmv(t,-30)},a:['charge',{c:['#6ad0a0']}]},
  ult:{n:'Lame de fond',t:'enemy',d:'160% à la cible et 60% à tous les autres.',f:(u,t)=>{hit(u,t,1.6);foes(u).forEach(x=>x!==t&&hit(u,x,.6))},a:['wave',{c:['#3a4a4a','#6ad0a0']}]},
  passive:{n:'Ressac',d:'Un noyé abattu revient une fois (50% de ses PV), sauf s’il est achevé par un dragon de Feu ou de Lumière.'}},
 /* --- Carapax et ses pinces --- */
 {id:'ct_pince',name:'Pince de Carapax',role:'Tenaille de corail',el:'nature',rar:'E',cls:'Rempart',hp:1300,atk:110,def:40,spd:96,
  look:{ctF:'pince',c:'#c4552e',c2:'#f0b080',c3:'#2a1008',size:1.05},
  basic:{n:'Tenaille',t:'enemy',d:'110% de dégâts.',f:(u,t)=>hit(u,t,1.1),a:['claw',{c:['#f0b080']}]},
  special:{n:'Broyage',cd:3,t:'enemy',d:'Saisit ton dragon le plus fort : ÉTREINT, il ne joue plus et perd 14% de ses PV max à chaque tour de la pince, jusqu’à ce qu’elle tombe.',f:(u,t)=>serre(u,t),a:['claw',{c:['#c4552e','#f0b080']}]},
  ult:{n:'Cisaille',t:'enemy',d:'180% de dégâts.',f:(u,t)=>hit(u,t,1.8),a:['claw',{c:['#ff6a3a']}]},
  passive:{n:'Tenaille',d:'Tant qu’une pince est debout, la carapace de Carapax absorbe 80% des coups. Une pince tranchée repousse 3 tours plus tard.'}},
 {id:'ct_carapax',name:'Carapax, le crabe-citadelle',role:'Geôlier des épaves',el:'nature',rar:'L',cls:'Rempart',hp:1700,atk:120,def:50,spd:92,stunImmune:1,fatalImmune:1,noExec:1,
  look:{ctF:'crabe',c:'#b8482a',c2:'#f0c090',c3:'#3a1a10',size:1.25,ctBig:1},
  basic:{n:'Écrasement',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['quake',{c:['#e8b070']}]},
  special:{n:'Raz de sable',cd:3,t:'allEnemies',d:'160% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,REG.b1.raz)),a:['quake',{c:['#e8d6a8','#b8482a']}]},
  ult:{n:'Coquille',t:'self',d:'Se referme jusqu’à son prochain tour : il prend 90% de dégâts en moins et renvoie tous les coups.',f:u=>{},a:['aura',{c:['#b8482a','#f0c090']}]},
  passive:{n:'Citadelle',d:'Ses deux pinces protègent sa carapace (−80% de dégâts). Sous 50% de PV, tous les 3 tours il se referme dans sa coquille : ne frappe pas à ce moment-là. Insensible à l’étourdissement et aux coups fatals.'}},
 /* --- Vasemère et ses têtes --- */
 {id:'ct_tete',name:'Tête de Vasemère',role:'Gueule de l’hydre',el:'eau',rar:'E',cls:'Attaquant',hp:1150,atk:116,def:30,spd:108,
  look:{ctF:'tete',c:'#3a5a2a',c2:'#8aa040',c3:'#d0e070',wc:'#2a4a20',eye:'#ffe040',horn:'fin',tip:'fin',spk:'leaf',size:.95,neck:1.7,tailL:.5,moss:1},
  basic:{n:'Morsure',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['claw',{c:['#d0e070']}]},
  special:{n:'Venin',cd:2,t:'enemy',d:'120% de dégâts et POISON (2 tours).',f:(u,t)=>{if(hit(u,t,1.2).ok&&!t.dead)addEff(t,'scandal',2)},a:['proj',{c:['#a0e040','#3a5a2a'],arc:.3}]},
  ult:{n:'Crachat acide',t:'allEnemies',d:'100% de dégâts à tous et DÉF▼ (2 tours).',f:u=>foes(u).forEach(x=>{if(hit(u,x,1).ok&&!x.dead)addEff(x,'defDown',2)}),a:['aoeRain',{c:['#a0e040','#d0e070']}]},
  passive:{n:'Repousse',d:'Une tête tranchée repousse 2 tours de Vasemère plus tard, sauf si elle est achevée par un dragon de Feu (la plaie est cautérisée).'}},
 {id:'ct_vasemere',name:'Vasemère, l’hydre des salines',role:'Geôlière des marais',el:'nature',rar:'L',cls:'Meneur',hp:1800,atk:114,def:52,spd:90,stunImmune:1,fatalImmune:1,noExec:1,
  look:{ctF:'vase',c:'#4a3a22',c2:'#7a6a3a',c3:'#c0d060',wc:'#3a2a1a',eye:'#e0ff40',horn:'rock',tip:'club',spk:'leaf',size:1.3,neck:.9,bulk:1.5,moss:1},
  basic:{n:'Coup de queue',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['quake',{c:['#7a6a3a']}]},
  special:{n:'Marée de vase',cd:3,t:'allEnemies',d:'80% de dégâts à tous, ATQ▼ (2 tours) et −20% de jauge.',f:u=>foes(u).forEach(x=>{if(hit(u,x,.8).ok&&!x.dead){addEff(x,'offDown',2);tmv(x,-20,true)}}),a:['wave',{c:['#4a3a22','#7a6a3a']}]},
  ult:{n:'Toutes les gueules',t:'allAllies',d:'Toutes ses têtes gagnent 60% de jauge.',f:u=>allies(u).forEach(x=>{if(x.tpl.id==='ct_tete')tmv(x,60,true)}),a:['aura',{c:['#c0d060','#4a3a22']}]},
  passive:{n:'Cou noué',d:'Tant que 2 têtes vivent, son corps prend 70% de dégâts en moins. Sous 50% de PV elle se soigne de 5% par tête à chacun de ses tours ; sous 25%, toutes ses têtes s’affolent. Insensible à l’étourdissement et aux coups fatals.'}},
 /* --- Abyssombre et ses tentacules --- */
 {id:'ct_tentacule',name:'Tentacule d’Abyssombre',role:'Bras des profondeurs',el:'eau',rar:'E',cls:'Contrôle',hp:1250,atk:112,def:34,spd:104,
  look:{ctF:'tentacule',c:'#3a2a5a',c2:'#c86ab0',c3:'#ffd0f0',size:1.1},
  basic:{n:'Fouet',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['claw',{c:['#c86ab0']}]},
  special:{n:'Étreinte',cd:4,t:'enemy',d:'Saisit ton dragon le plus fort : ÉTREINT, il ne joue plus et perd 14% de ses PV max à chaque tour du tentacule, jusqu’à ce qu’il tombe.',f:(u,t)=>serre(u,t),a:['claw',{c:['#3a2a5a','#c86ab0']}]},
  ult:{n:'Tourbillon',t:'allEnemies',d:'120% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,1.2)),a:['wave',{c:['#3a2a5a','#c86ab0']}]},
  passive:{n:'Les bras de l’abîme',d:'Chaque tentacule tranché fait baisser la marée d’un cran. Il repousse 3 tours d’Abyssombre plus tard.'}},
 {id:'ct_kraken',name:'Abyssombre, le kraken des Brisants',role:'Geôlier des profondeurs',el:'eau',rar:'L',cls:'Meneur',hp:2000,atk:124,def:52,spd:96,stunImmune:1,fatalImmune:1,noExec:1,
  look:{ctF:'kraken',c:'#2a1e46',c2:'#c86ab0',c3:'#ffd040',size:1.45,ctBig:1},
  basic:{n:'Bec des abysses',t:'enemy',d:'110% de dégâts.',f:(u,t)=>hit(u,t,1.1),a:['charge',{c:['#ffd040']}]},
  special:{n:'Nuage d’encre',cd:3,t:'allEnemies',d:'60% de dégâts à tous et ATQ▼ (2 tours).',f:u=>foes(u).forEach(x=>{if(hit(u,x,.6).ok&&!x.dead)addEff(x,'offDown',2)}),a:['storm',{c:['#1a1028','#3a2a5a']}]},
  ult:{n:'Raz-de-marée',t:'allEnemies',d:'Quand la marée est pleine : 300% de dégâts à tous.',f:u=>{foes(u).forEach(x=>hit(u,x,REG.b3.raz));if(V_()){F('shake')(900);F('flash')('#3aa6e855')}},a:['wave',{c:['#1a4a8a','#bfe8ff','#ffffff']}]},
  passive:{n:'Sous les flots',d:'Tant que 2 tentacules vivent, il prend 85% de dégâts en moins (50% avec un seul). La marée monte à chacun de ses tours ; pleine (5), elle déferle sur toute ton équipe. Sous 30%, il entraîne au fond un dragon trop faible. Insensible à l’étourdissement et aux coups fatals.'}}
].map(t=>{if(t.look.ctF){const L=t.look;L.wc=L.wc||L.c2;L.eye=L.eye||'#ffe040';L.c3=L.c3||L.c2;L.horn=L.horn||'fin';L.tip=L.tip||'fin';L.spk=L.spk||'fin'}return Object.assign(t,MORT)});
const IDS=TPL.map(t=>t.id);
/* défenses dynamiques des trois geôliers */
const nbV=ids=>{const G=J('G');return G?G.units.filter(x=>x.team===1&&!x.dead&&ids.includes(x.tpl.id)).length:0};
const ici=()=>{const G=J('G');return G&&G.kind==='cav'&&G.cavC===2&&G.ct?G.ct:null};
function getters(){
 const by=id=>F('byId')(id),df=(c,f)=>{if(!c||c.ctG)return;c.ctG=1;const d0=c.def;Object.defineProperty(c,'def',{configurable:true,get:()=>{const m=f();return m<1?(100+d0)/m-100:d0}})};
 df(by('ct_carapax'),()=>{const R=ici();if(!R)return 1;return R.coq?REG.b1.coqDef:nbV(['ct_pince'])?REG.b1.cit:1});
 const cx=by('ct_carapax');if(cx&&!cx.ctT){cx.ctT=1;Object.defineProperty(cx,'thorns',{configurable:true,get:()=>{const R=ici();return R&&R.coq?REG.b1.renvoi:0}})}
 df(by('ct_vasemere'),()=>ici()&&nbV(['ct_tete'])>=2?REG.b2.cou:1);
 df(by('ct_kraken'),()=>{if(!ici())return 1;const n=nbV(['ct_tentacule']);return n>=2?REG.b3.flots:n===1?REG.b3.flots1:1});
}

/* ====================== LES RENCONTRES ====================== */
const MO={id:'ct_mouette',r:'mn'},PR={id:'ct_pinceroche'},NY={id:'ct_noyeur'},ME={id:'ct_meduse',r:'mn'},CHA={id:'ct_chanteuse'},NO={id:'ct_noye'},
 PIN={id:'ct_pince',r:'ch'},CAR={id:'ct_carapax',r:'boss',eh:REG.b1.eh},TE={id:'ct_tete',r:'ch'},VA={id:'ct_vasemere',r:'boss',eh:REG.b2.eh},TT={id:'ct_tentacule',r:'ch'},KR={id:'ct_kraken',r:'boss',eh:REG.b3.eh};
const RENC=[
 {id:'greve',t:'La grève des épaves',txt:'Le sable crisse. Des mouettes énormes tournent au-dessus d’un crabe qui garde les restes d’un navire.',
  regle:{n:'Nuée et carapace',d:'Les mouettes frappent à plusieurs et volent l’énergie de tes ultimes. Le pince-roche refait sa carapace (protection) à chacun de ses tours.'},
  v:[[MO,MO,PR,MO,MO]],conseil:'Balaie les mouettes avec des attaques de zone, puis frappe le pince-roche plusieurs fois par tour ou étourdis-le : étourdi, il ne refait pas sa carapace.'},
 {id:'recifs',t:'Les récifs tranchants',txt:'Entre les rochers, des silhouettes vertes brandissent des harpons.',
  regle:{n:'Harpon',d:'Un noyeur harponne un dragon (DÉF▼, −30% de jauge) : pendant 2 tours, tous les noyeurs le visent.'},
  v:[[NY,PR,NY,MO]],conseil:'Le dragon harponné prend tous les coups : soigne-le, protège-le, ou mets un dragon qui PROVOQUE.'},
 {id:'carapax',t:'L’antre de Carapax',txt:'Sous une arche de corail, un crabe grand comme une maison. Dans une cage de corail sur son dos, une dragonne de feu.',boss:1,
  regle:{n:'Carapax, le crabe-citadelle',d:`Ses 2 pinces protègent sa carapace (−80%) et repoussent ${REG.b1.repousse} tours après être tranchées. Chaque pince saisit ton dragon le plus fort (ÉTREINT) jusqu’à ce qu’on la tranche. Sous ${REG.b1.p2*100}%, il se referme dans sa coquille un tour sur ${REG.b1.coqTour} : ne frappe pas, elle renvoie tout.`},
  v:[[PIN,CAR,PIN]],conseil:''},
 {id:'meduses',t:'Le bassin des méduses',txt:'L’eau de la crique brille. Des méduses-lanternes flottent au ras de l’eau.',
  regle:{n:'Décharge',d:'Chaque méduse qui meurt ÉTOURDIT le dragon qui l’a achevée et blesse toute ton équipe (8% des PV max).'},
  v:[[ME,ME,NY,ME,ME]],conseil:'Achève les méduses avec des attaques de zone ou avec un dragon qui peut se permettre de passer un tour ; garde tes soins pour les décharges.'},
 {id:'phare',t:'Le phare noyé',txt:'Le phare penche dans la marée. En haut, une voix chante, et ta force s’écoule.',
  regle:{n:'Chant des abysses',d:'Un tour sur deux, la chanteuse vide 25 d’énergie d’ultime à chacun de tes dragons. Abats-la en premier.'},
  v:[[NY,CHA,NY,PR]],conseil:'Abats la chanteuse tout de suite (attaques ciblées), sinon tes ultimes ne viendront jamais.'},
 {id:'vasemere',t:'Les salines de Vasemère',txt:'Une mangrove pourrie, de la vase jusqu’aux genoux. Trois têtes sortent de la boue. Entre les racines, un dragon vert enchaîné.',boss:1,
  regle:{n:'Vasemère, l’hydre des salines',d:`Tant que 2 têtes vivent, le corps prend −70%. Une tête tranchée repousse ${REG.b2.repousse} tours plus tard, sauf si un dragon de FEU l’achève. Marée de vase tous les ${REG.b2.vase} tours (ATQ▼). Sous ${REG.b2.p2*100}% elle se soigne par tête vivante.`},
  v:[[TE,VA,TE,TE]],conseil:''},
 {id:'cimetiere',t:'Le cimetière des navires',txt:'Des coques éventrées, des lanternes vertes. Les noyés se relèvent, encore et encore.',
  regle:{n:'Ressac',d:'Un noyé abattu revient une fois à 50% de ses PV, sauf s’il est achevé par un dragon de FEU ou de LUMIÈRE.'},
  v:[[NO,NO,CHA,NO]],conseil:'Prends des dragons de Feu ou de Lumière pour achever les noyés : sinon tu les combats deux fois.'},
 {id:'grottes',t:'Les grottes de nacre',txt:'La marée monte dans la grotte. Quelque chose bouge sous l’eau.',amb:1,
  regle:{n:'Embuscade',d:'Ils t’attendaient : les ennemis jouent les premiers, en deux vagues (méduses et mouettes, puis noyeurs, noyé et pince-roche).'},caps:['Sous la surface','La garde de la grotte'],
  v:[[ME,MO,ME,MO],[NY,NO,PR,NY]],conseil:'Ils jouent en premier : prends des dragons qui soignent ou protègent toute l’équipe, et garde un ultime pour la 2e vague.'},
 {id:'tempete',t:'La passe des tempêtes',txt:'Le ciel noircit. Les éclairs cherchent ce qui dépasse.',
  regle:{n:'Orage',d:`Tous les ${REG.orage.cycle} tours ennemis, la foudre frappe ton dragon le plus en forme (${Math.round(REG.orage.coup*100)}% de ses PV max, moitié avec DÉF▲). Le dragon visé est annoncé un tour avant.`},
  v:[[PR,NY,CHA,NY,PR]],conseil:'Donne DÉF▲ ou une protection au dragon visé par la foudre, et abats la chanteuse avant qu’elle ne vide tes ultimes.'},
 {id:'abyssombre',t:'Le gouffre d’Abyssombre',txt:'La mer tourne en un gouffre noir. Des bras énormes en sortent. Au centre, dans une bulle d’eau, une dragonne de nacre.',boss:1,
  regle:{n:'Abyssombre, le kraken des Brisants',d:`Tant que 2 tentacules vivent, il prend −85%. La marée monte d’un cran à chacun de ses tours ; à ${REG.b3.maree} elle déferle (300% à tous) ; chaque tentacule tranché la fait baisser. Sous ${REG.b3.p3*100}%, il entraîne au fond un dragon resté sous ${REG.b3.gouffre*100}% de PV.`},
  v:[[TT,TT,KR,TT,TT]],conseil:''}
];

/* ====================== progression, niveaux ====================== */
const prog=()=>{const SV=J('SV');if(!SV.cote||typeof SV.cote!=='object')SV.cote={n:0,v:0,d:0,fin:0};return SV.cote};
const lire=()=>{const SV=J('SV'),c=(SV&&SV.cote)||{};return{n:Math.max(0,Math.min(NR,c.n|0)),fin:c.fin|0}};
const ouvert=()=>{const SV=J('SV'),c=SV&&SV.cav;return!!(c&&(c.n|0)>=(c.e===2?REG.ouvre:8))};   // c.e===2 : Caverne à 30 rencontres (caverne.js convertit les anciennes sauvegardes)
const niv=i=>Math.max(REG.nivMin,Math.min(REG.nivMax,O().nivBase()+REG.dec[i]));
function xdef(i){
 const e=RENC[i],L=niv(i);let k=0;
 const mk=s=>{const du=REG.dur[i]||1,x={id:s.id,l:L,k:++k,hx:REG.pv*du*(REG.hx[s.id]||1),ax:REG.atq*du*(REG.ax[s.id]||1)};if(s.r==='mn')x.mn=1;if(s.r==='ch')x.ch=1;if(s.r==='boss'){x.boss=true;x.eh=s.eh}return x};
 return{i,id:e.id,t:e.t,txt:e.txt,regle:e.regle,L,waves:e.v.map(w=>w.map(mk)),caps:e.caps||e.v.map(()=>e.t),amb:!!e.amb,quote:'',boss:!!e.boss};
}
function combat(i){
 const SV=J('SV'),c=lire();if(!ouvert()||!(i>=0&&i<NR)||i>c.n)return;
 const team=O().equipe().map(id=>({id,l:SV.owned[id].l,s:SV.owned[id].s,g:F('gearB')(id)}));if(!team.length)return;
 const d=xdef(i);ST.pend=null;O().E.ch=2;
 F('beginBattle')('solo',[team,d.waves[0]],'caverne',['Toi','La Côte'],{kind:'cav',cavC:2,cavI:i,waves:d.waves,wave:0,stage:0,xd:d,envv:0});
 const G=J('G');if(d.amb)G.units.forEach(u=>{if(u.team)u.tm=60});
 G.log=[`<b>${d.t}</b> — <b>${d.regle.n}</b> : ${d.regle.d}`];
 if(V_()){const g=G;setTimeout(()=>{if(J('G')===g&&!d.boss)F('banner')(d.t,1,'La Côte · rencontre '+(i+1)+' / '+NR)},500);setTimeout(()=>{if(J('G')===g&&!g.over&&!d.boss)F('banner')(d.regle.n,1,'Règle de la rencontre')},2600)}
 F('render')();
}
/* état d'un combat, places des geôliers, entrée en scène */
const BPL={carapax:{ct_carapax:5,ct_pince:[0,2]},vasemere:{ct_vasemere:5,ct_tete:[0,1,2]},abyssombre:{ct_kraken:5,ct_tentacule:[0,1,3,4]}};
function depart(G){
 const d=G.xd;ANIMS.length=0;
 G.ct={i:G.cavI,r:d.id,L:d.L,ph:1,nk:0,maree:0,orage:0,coq:0,rage:0,vq:0,coups:0,raz:0,gouffres:0,prises:0,repousses:0};
 G.cav=G.ct;   // les essais et l'écran de gains lisent G.cav.i
 const pl=BPL[d.id];
 if(pl){const tk={};G.units.forEach(u=>{if(u.team!==1)return;const p=pl[u.tpl.id];if(p==null)return;if(Array.isArray(p)){tk[u.tpl.id]=(tk[u.tpl.id]|0);u.slot=p[tk[u.tpl.id]++]??u.slot}else u.slot=p});
  G.units.forEach(u=>{if(u.team!==1)return;if(u.boss)u.sc=u.tpl.id==='ct_kraken'?1.5:1.8;if(u.tpl.id==='ct_tentacule')u.sc=1.15;if(u.tpl.id==='ct_pince')u.sc=1.3;if(u.tpl.id==='ct_tete')u.sc=1.25});
  if(V_()){const g=G,b=G.units.find(x=>x.boss);setTimeout(()=>entreeBoss(g,b,d),350)}}
}
function entreeBoss(g,b,d){
 if(J('G')!==g||!b||!b.m)return;
 if(lire().n<=d.i)try{const T3=J('T3'),c=b.m.outer.position,me=g.units.filter(x=>x.team===0&&x.m).map(x=>x.m.outer.position),cx=me.reduce((a,p)=>a+p.x,0)/(me.length||1),cz=me.reduce((a,p)=>a+p.z,0)/(me.length||1);
  let dx=c.x-cx,dz=c.z-cz;const n=Math.hypot(dx,dz)||1;dx/=n;dz/=n;const px=c.x+dx*5.5-dz*4.5,pz=c.z+dz*5.5+dx*4.5,p=prisonnier(T3.env,BOSS[d.i],px,pz,Math.atan2(cx-px,cz-pz),null);
  if(p)T3.envAnim.push(t=>{F('idleAnim')(p.m,t+p.m.ph0,T3.camera.position);p.gl.material.opacity=.35+Math.sin(t*2)*.15})}catch(e){console.warn('Côte (prisonnier) :',e)}const m=b.m,s0=m.outer.scale.x;m.outer.scale.setScalar(s0*.25);
 F('tw')(1300,p=>m.outer.scale.setScalar(s0*(.25+.75*p)),F('easeOut')||(p=>p));F('shake')(900);F('flash')('#ffffff66');F('sfx')('ult');
 try{F('burstAt')(F('wp')(b,1.2),d.id==='vasemere'?'#8aa040':d.id==='carapax'?'#ffb070':'#7ad8ff',40,2.2);F('ringFx')(F('upos')(b),'#ffffff',9,1100)}catch(e){}
 F('banner')(b.tpl.name.split(',')[0],1,b.tpl.role+' · garde '+F('byId')(BOSS[d.i]).name+' prisonnier'+(['cendrelys','nacrelune'].includes(BOSS[d.i])?'e':''));
 setTimeout(()=>{if(J('G')===g&&!g.over)F('banner')(d.regle.n,1,'Lis ses mécaniques en haut à droite')},2600);
}

/* ====================== mécaniques ====================== */
const boss=()=>{const G=J('G');return G&&G.units.find(x=>x.team===1&&!x.dead&&x.boss)};
function serre(u,t){
 const vs=foes(u).filter(x=>!x.ctTenu);const v=vs.slice().sort((a,b)=>b.atk-a.atk)[0]||t;if(!v)return;
 hit(u,v,.8);if(v.dead)return;v.ctTenu=u;u.ctTient=v;addEff(v,'stun',2);pop(v,'ÉTREINT','debuff');const R=ici();if(R)R.prises++;
 log(`${Nn(u)} saisit <b>${Nn(v)}</b> : il ne joue plus tant que ${u.tpl.id==='ct_pince'?'la pince':'le tentacule'} tient bon.`);
 if(V_())F('banner')('Étreinte',1,`${v.tpl.name} est saisi · tranche ${u.tpl.id==='ct_pince'?'la pince':'le tentacule'} pour le libérer`);
}
function lache(u){const v=u.ctTient;u.ctTient=null;if(v&&v.ctTenu===u){v.ctTenu=null;if(!v.dead){sans(v,['stun']);pop(v,'LIBÉRÉ','buff')}}}
function mort(t){
 if(t.ctMort)return;t.ctMort=1;const G=J('G'),R=ici();if(!R)return;const k=G.active&&G.active.team===0?G.active:null,id=t.tpl.id;
 if(t.ctTient)lache(t);
 if(id==='ct_meduse'){if(k&&!k.dead&&!k.tpl.stunImmune){addEff(k,'stun',1);pop(k,'DÉCHARGE','debuff')}
  G.units.filter(x=>x.team===0&&!x.dead).forEach(x=>dmg(x,Math.max(1,Math.round(x.max*REG.decharge)),false,'décharge'));log(`<b>Décharge !</b> La méduse éclate${k?` et étourdit ${Nn(k)}`:''}.`);if(V_())F('flash')('#7ad8ff44')}
 if(id==='ct_noye'&&!t.ctRev){const br=k&&(k.tpl.el==='feu'||k.tpl.el==='lumiere');t.ctRes=br?0:1;if(br){pop(t,'BRÛLÉ','info');log(`${Nn(k)} brûle le noyé : il ne reviendra pas.`)}else log(`${Nn(t)} coule… <b>il reviendra</b> (achève-le avec le Feu ou la Lumière).`)}
 if(id==='ct_tete'){const ca=k&&k.tpl.el==='feu';t.ctRep=ca?-1:REG.b2.repousse;log(ca?`${Nn(k)} cautérise la plaie : <b>cette tête ne repoussera pas</b>.`:`La tête tombe dans la vase… <b>elle repoussera dans ${REG.b2.repousse} tours</b>.`);if(ca)pop(t,'CAUTÉRISÉE','info')}
 if(id==='ct_pince'){t.ctRep=REG.b1.repousse;log(`La pince est tranchée : elle repoussera dans ${REG.b1.repousse} tours de Carapax.`)}
 if(id==='ct_tentacule'){t.ctRep=REG.b3.repousse;if(R.maree>0){R.maree--;log(`Un tentacule tombe : <b>la marée redescend (${R.maree}/${REG.b3.maree})</b>.`)}}
}
/* une partie repousse à sa place */
function repousse(x){
 const G=J('G');if(!G||G.over)return null;const sl=x.slot;const k=G.units.indexOf(x);if(k<0)return null;
 if(x.m)F('rm')(x.m.outer);G.units.splice(k,1);
 const s={id:x.tpl.id,l:G.ct.L,k:900+(++G.ct.nk),hx:REG.pv,ax:REG.atq,ch:1};const u=F('mkUnit')(s,1,sl);u.tm=20;u.sc=x.sc;G.units.push(u);G.ct.repousses++;
 if(V_()){u.m=F('buildChar')(u);habille(u.m,u.tpl.look);F('waveIntro')([u])}
 pop(u,'REPOUSSE','debuff');return u;
}
function repousses(ids){const G=J('G');let n=0;G.units.filter(x=>x.team===1&&x.dead&&ids.includes(x.tpl.id)&&x.ctRep>0).forEach(x=>{x.ctRep--;if(x.ctRep===0&&repousse(x))n++});
 if(n){log(`<b>${n>1?n+' parties repoussent':'Une partie repousse'}</b> !`);if(V_())F('banner')('Ça repousse !',1,'Tranche-les de nouveau')}return n}
function ressac(){const G=J('G');G.units.filter(x=>x.team===1&&x.dead&&x.tpl.id==='ct_noye'&&x.ctRes===1&&!x.ctRev&&!x.fled).forEach(x=>{x.ctRev=1;x.ctRes=0;x.ctMort=0;relever(x,x.max*REG.ressac);pop(x,'RESSAC','debuff');log(`${Nn(x)} remonte des vagues !`)})}
function annonce(u,txt,ban,sub){pop(u,txt,'debuff');if(V_()){if(ban)F('banner')(ban,1,sub);if(u.m){F('ringFx')(F('upos')(u),'#7ad8ff',6,800)}}F('sfx')('buff');F('render')();F('later')(()=>F('endTurn')(u),1100)}
/* phases des geôliers (au début de leurs tours et après chaque affichage) */
function veille(){
 const G=J('G'),R=ici();if(!R||G.over)return;const u=boss();if(!u)return;let ch=0;const V=V_();
 if(R.r==='carapax'&&R.ph===1&&u.hp<u.max*REG.b1.p2){R.ph=2;ch=1;log('<b>Phase 2</b> — Carapax se met à l’abri : il se refermera dans sa coquille.');if(V)F('banner')('Carapax se replie',1,'Phase 2 · coquille tous les 3 tours')}
 if(R.r==='vasemere'){if(R.ph===1&&u.hp<u.max*REG.b2.p2){R.ph=2;ch=1;log('<b>Phase 2</b> — Sève noire : Vasemère se soigne par tête vivante.');if(V)F('banner')('Sève noire',1,'Phase 2 · tranche les têtes')}
  if(R.ph===2&&u.hp<u.max*REG.b2.p3){R.ph=3;ch=1;u.atk*=1.15;G.units.forEach(x=>{if(x.team===1&&!x.dead&&x.tpl.id==='ct_tete')tmv(x,50,true)});log('<b>Phase 3</b> — Les têtes s’affolent.');if(V)F('banner')('Toutes les gueules',1,'Phase 3')}}
 if(R.r==='abyssombre'){if(R.ph===1&&u.hp<u.max*REG.b3.p2){R.ph=2;ch=1;log('<b>Phase 2</b> — Abyssombre crache son encre.');if(V)F('banner')('L’encre des abysses',1,'Phase 2')}
  if(R.ph===2&&u.hp<u.max*REG.b3.p3){R.ph=3;ch=1;u.atk*=1.2;log('<b>Phase 3</b> — Le gouffre s’ouvre : un dragon trop faible sera entraîné au fond.');if(V)F('banner')('Le gouffre s’ouvre',1,`Phase 3 · garde tes dragons au-dessus de ${REG.b3.gouffre*100}% de PV`)}}
 if(ch)F('render')();
}
const ratio=vs=>vs.slice().sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
const fort=vs=>vs.slice().sort((a,b)=>b.hp/b.max-a.hp/a.max)[0];
function ia(u){
 const G=J('G'),R=ici();if(!R||G.over)return false;
 if(u.team===0){const E=O().E;return E.iaJoueur?!!E.iaJoueur(u,{J,F,G}):false}
 veille();ressac();if(u.dead)return false;
 const id=u.tpl.id,use=(k,t)=>{F('use')(k,t);return true},vs=F('targets')(u,'basic');if(!vs.length)return false;
 /* la passe des tempêtes : la foudre */
 if(R.r==='tempete'){R.orage++;const c=REG.orage.cycle;
  if(R.orage%c===0){let t=R.foudre&&!R.foudre.dead?R.foudre:fort(G.units.filter(x=>x.team===0&&!x.dead));R.foudre=null;
   if(t){dmg(t,Math.max(1,Math.round(t.max*REG.orage.coup*(has(t,'defUp')?.5:1))),false,'foudre');log(`<b>La foudre</b> frappe ${Nn(t)} !`);if(V_()){F('flash')('#ffffffaa');F('shake')(500);try{F('burstAt')(F('wp')(t,1.5),'#ffffff',24,1.4)}catch(e){}}}}
  else if(R.orage%c===c-1){R.foudre=fort(G.units.filter(x=>x.team===0&&!x.dead));if(R.foudre){log(`Le ciel gronde au-dessus de <b>${Nn(R.foudre)}</b> : la foudre tombe au prochain tour ennemi.`);if(V_())F('banner')('L’orage gronde',1,`${R.foudre.tpl.name} sera frappé · DÉF▲ ou protection`)}}
  if(G.over)return true}
 if(id==='ct_mouette'){if(u.en>=100)return use('ult',ratio(vs));if(u.cd===0)return use('special',vs.slice().sort((a,b)=>b.en-a.en)[0]);return use('basic',ratio(vs))}
 if(id==='ct_pinceroche'){if(u.en>=100)return use('ult',ratio(vs));if(u.cd===0&&u.hp<u.max*.6)return use('special',u);return use('basic',ratio(vs))}
 if(id==='ct_noyeur'){vs.forEach(x=>{});const hp=vs.find(x=>x.ctHarp>0);G.units.forEach(x=>{if(x.team===0&&x.ctHarp>0&&u.ctNy!==G.turn){}});
  if(u.en>=100)return use('ult',vs[0]);if(hp){hp.ctHarp--;return use('basic',hp)}if(u.cd===0)return use('special',ratio(vs));return use('basic',ratio(vs))}
 if(id==='ct_meduse'){const w=F('weakest')(allies(u));if(u.cd===0&&w&&w.hp<w.max*.6)return use('special',u);if(u.en>=100)return use('ult',vs[0]);return use('basic',fort(vs))}
 if(id==='ct_chanteuse'){if(u.en>=100)return use('ult',vs[0]);if(u.cd===0)return use('special',vs[0]);return use('basic',ratio(vs))}
 if(id==='ct_noye'){if(u.en>=100)return use('ult',ratio(vs));if(u.cd===0)return use('special',fort(vs));return use('basic',ratio(vs))}
 if(id==='ct_pince'||id==='ct_tentacule'){u.ctT=(u.ctT|0)+1;
  if(u.ctTient){const v=u.ctTient;if(v.dead||v.ctTenu!==u){u.ctTient=null}else{dmg(v,Math.max(1,Math.round(v.max*REG.serre)),false,'étreinte');if(!v.dead)addEff(v,'stun',2);annonce(u,'SERRE','',''); log(`${Nn(u)} serre ${Nn(v)}.`);return true}}
  const per=id==='ct_pince'?3:REG.b3.etreinte,occupe=G.units.some(x=>x.team===1&&!x.dead&&x!==u&&x.ctTient);
  if(u.ctT%per===(id==='ct_pince'?(u.slot?2:1):2)&&!occupe&&vs.some(x=>!x.ctTenu)){u.cd=0;return use('special',vs[0])}
  if(u.en>=100)return use('ult',vs[0]);return use('basic',ratio(vs))}
 if(id==='ct_tete'){if(u.en>=100)return use('ult',vs[0]);if(u.cd===0)return use('special',fort(vs));return use('basic',ratio(vs))}
 if(id==='ct_carapax'){u.ctT=(u.ctT|0)+1;const Bb=REG.b1;repousses(['ct_pince']);
  if(u.ctT>=Bb.rage){u.atk*=1.1;R.rage=1;pop(u,'RAGE','debuff');if(u.ctT===Bb.rage){log('<b>Carapax enrage</b> : il frappe 10% plus fort à chaque tour.');if(V_())F('banner')('Carapax enrage',1,'Le combat a trop duré')}}
  if(R.coq){R.coq=0;log('La coquille s’ouvre : <b>Raz de sable</b> !');u.cd=0;return use('special',vs[0])}
  if(R.ph>=2&&u.ctT%Bb.coqTour===0){R.coq=1;R.coups++;log(`<b>Carapax se referme dans sa coquille</b> : jusqu’à son prochain tour, il prend −90% et renvoie tous les coups. Ne frappe pas !`);annonce(u,'COQUILLE FERMÉE','Coquille fermée','Ne frappe pas · soigne-toi, prépare tes ultimes');return true}
  if(u.cd===0&&u.ctT%2===0)return use('special',vs[0]);return use('basic',ratio(vs))}
 if(id==='ct_vasemere'){u.ctT=(u.ctT|0)+1;const Bb=REG.b2;repousses(['ct_tete']);
  if(R.ph>=2){const n=nbV(['ct_tete']);if(n){heal(u,Bb.seve*n);pop(u,'SÈVE NOIRE','buff')}}
  if(u.ctT>=Bb.rage){u.atk*=1.15;R.rage=1;if(u.ctT===Bb.rage){log('<b>Vasemère enrage</b> : elle frappe 15% plus fort à chaque tour.');if(V_())F('banner')('Vasemère enrage',1,'Le combat a trop duré')}}
  if(u.ctT%Bb.vase===0){u.cd=0;R.coups++;return use('special',vs[0])}
  if(R.ph>=3&&u.en>=100)return use('ult',u);return use('basic',ratio(vs))}
 if(id==='ct_kraken'){u.ctT=(u.ctT|0)+1;const Bb=REG.b3;repousses(['ct_tentacule']);
  if(R.gouffreT){const t=R.gouffreT;R.gouffreT=null;if(!t.dead){if(t.hp+t.sh<t.max*Bb.gouffre){R.gouffres++;log(`<b>${Nn(t)} est entraîné au fond !</b>`);if(V_()){F('banner')('Entraîné au fond',1,t.tpl.name);F('shake')(600)}dmg(t,t.hp+t.sh+1,false,'gouffre')}else{pop(t,'S’ACCROCHE','buff');log(`${Nn(t)} s’accroche et échappe au gouffre.`)}}if(G.over)return true}
  R.maree=Math.min(Bb.maree,R.maree+(u.ctT>=Bb.rage?2:1));if(u.ctT===Bb.rage){R.rage=1;log('<b>La mer se déchaîne</b> : la marée monte deux fois plus vite.');if(V_())F('banner')('La mer se déchaîne',1,'Le combat a trop duré')}
  if(R.maree>=Bb.maree){R.maree=0;R.raz++;u.en=100;log('<b>La marée est pleine : RAZ-DE-MARÉE !</b>');if(V_())F('banner')('Raz-de-marée',1,'Tranche des tentacules pour faire baisser la marée');return use('ult',vs[0])}
  if(R.ph>=3&&!R.gouffreT&&u.ctT%2===0){const t=ratio(G.units.filter(x=>x.team===0&&!x.dead));if(t){R.gouffreT=t;log(`Abyssombre fixe <b>${Nn(t)}</b> : à son prochain tour, s’il est sous ${Bb.gouffre*100}% de PV, il sera entraîné au fond !`);if(V_())F('banner')('Le gouffre te regarde',1,`${t.tpl.name} · remonte-le au-dessus de ${Bb.gouffre*100}%`)}}
  if(R.ph>=2&&u.cd===0&&u.ctT%Bb.encre===0)return use('special',vs[0]);
  return use('basic',ratio(vs))}
 return false;
}
/* repères sur les fiches de vie */
function marques(u){
 const G=J('G'),R=ici();if(!R||u.dead)return'';
 if(V_()&&u.m&&!u.m.ctDeco)habille(u.m,u.tpl.look);
 if(!R.vq&&!G.over){R.vq=1;setTimeout(()=>{const g=J('G');if(g&&g.ct){g.ct.vq=0;veille()}},0)}
 const id=u.tpl.id,sh=F('SHORT')(),ch=(t,c,ti)=>`<span class="ef ${c} cv-m" title="${ti||''}">${t}</span>`;let h='';
 if(u.team===0){if(u.ctTenu)h+=ch('ÉTREINT','debuff cv-urg','Tranche ce qui le tient pour le libérer');if(u.ctHarp>0)h+=ch('HARPONNÉ','debuff','Tous les noyeurs le visent');if(R.foudre===u)h+=ch(sh?'FOUDRE !':'FOUDRE AU PROCHAIN TOUR','debuff cv-urg','DÉF▲ ou protection : moitié des dégâts');if(R.gouffreT===u)h+=ch(sh?'GOUFFRE':`GOUFFRE · ${Math.round((u.hp+u.sh)/u.max*100)}/${REG.b3.gouffre*100}%`,'debuff cv-urg','Remonte-le au-dessus du seuil avant le prochain tour d’Abyssombre');return h}
 if(id==='ct_pinceroche')return u.sh?ch('CARAPACE','buff'):ch(sh?'SANS CARAPACE':'CARAPACE BRISÉE','debuff cv-ok');
 if(id==='ct_chanteuse')return ch(sh?'CHANT':'VIDE TES ULTIMES','debuff');
 if(id==='ct_meduse')return ch('DÉCHARGE','debuff','Elle étourdit celui qui l’achève');
 if(id==='ct_noye')return u.ctRev?ch(sh?'DERNIÈRE':'DERNIÈRE VIE','debuff cv-ok'):ch(sh?'REVIENT':'REVIENT UNE FOIS','debuff','Sauf achevé par le Feu ou la Lumière');
 if(id==='ct_pince'||id==='ct_tentacule')return u.ctTient?ch(sh?'TIENT':'TIENT '+u.ctTient.tpl.name.toUpperCase(),'debuff cv-urg'):'';
 if(id==='ct_tete')return ch(sh?'REPOUSSE':'REPOUSSE · FEU = CAUTÉRISE','debuff');
 if(id==='ct_carapax'){const n=nbV(['ct_pince']);if(R.coq)return ch(sh?'COQUILLE !':'COQUILLE · NE FRAPPE PAS','debuff cv-urg');if(n)h+=ch(sh?'−80%':`CITADELLE −80% · ${n} PINCE${n>1?'S':''}`,'buff');else h+=ch('À DÉCOUVERT','debuff cv-ok');
  const dead=G.units.filter(x=>x.team===1&&x.dead&&x.tpl.id==='ct_pince'&&x.ctRep>0).map(x=>x.ctRep);if(dead.length&&!sh)h+=ch('REPOUSSE DANS '+Math.min(...dead),'debuff');
  if(R.ph>=2&&!R.coq&&!sh){const k=REG.b1.coqTour-((u.ctT|0)%REG.b1.coqTour);h+=ch(k===1?'COQUILLE AU PROCHAIN TOUR':`COQUILLE DANS ${k}`,k===1?'debuff cv-urg':'debuff')}return h}
 if(id==='ct_vasemere'){const n=nbV(['ct_tete']);h+=n>=2?ch(sh?'−70%':`COU NOUÉ −70% · ${n} TÊTES`,'buff'):ch('À DÉCOUVERT','debuff cv-ok');const k=REG.b2.vase-((u.ctT|0)%REG.b2.vase);if(!sh||k===1)h+=ch(sh?'VASE !':k===1?'VASE AU PROCHAIN TOUR':`VASE DANS ${k}`,k===1?'debuff cv-urg':'debuff');return h}
 if(id==='ct_kraken'){const n=nbV(['ct_tentacule']);h+=ch(`MARÉE ${R.maree}/${REG.b3.maree}`,R.maree>=REG.b3.maree-1?'debuff cv-urg':'debuff','Chaque tentacule tranché la fait baisser');if(!sh||n<2)h+=n>=2?ch('SOUS LES FLOTS −85%','buff'):n===1?ch('−50%','buff'):ch('À DÉCOUVERT','debuff cv-ok');return h}
 return'';
}
function conseil(G){
 const R=G.ct||{},e=RENC[R.i]||RENC[0];if(!e.boss)return e.conseil;
 if(e.id==='carapax'){if(R.coq||R.coups>1)return'Quand Carapax se referme dans sa coquille, ne frappe pas : elle renvoie tous les coups. Soigne-toi et garde tes ultimes pour quand elle s’ouvre.';
  return'Tranche les pinces d’abord (elles libèrent le dragon saisi et ouvrent la carapace), puis frappe Carapax fort avant qu’elles repoussent (3 tours).'}
 if(e.id==='vasemere')return'Tranche les têtes avec un dragon de FEU : achevées par le Feu, elles ne repoussent pas. Tant que 2 têtes vivent, le corps ne prend presque rien. Un soigneur aide contre le poison et la vase.';
 if(R.gouffres)return`Sous 30%, Abyssombre entraîne au fond le dragon le plus faible s’il est sous ${REG.b3.gouffre*100}% de PV : garde un soigneur ou une protection pour le remonter à temps.`;
 if(R.raz)return'La marée a déferlé : tranche des tentacules (chacun fait baisser la marée d’un cran) et frappe le kraken quand il n’en a plus qu’un ou aucun.';
 return'Tranche les tentacules pour exposer le kraken, et ne laisse jamais la marée monter jusqu’à 5. Une équipe bien montée (étoiles, équipement) et un soigneur sont indispensables.';
}
/* fin d'un combat : gains ajoutés une seule fois, dragon libéré à la 1re victoire sur un geôlier */
function fin(win){
 const G=J('G'),SV=J('SV'),c=prog(),R=G.ct||{i:G.cavI},i=R.i;
 if(!win){c.d=(c.d|0)+1;G.rew={lost:true};ST.pend={win:false,i,conseil:conseil(G)};F('save')();return}
 const first=i>=(c.n|0),L=R.L||niv(i),r=REG.rec(i,L,first),CH=J('CH'),rw={cav:1,cote:1,i,first,gold:r.gold,gems:r.gems,steel:r.steel,gear:window.Rangs?F('modTire')(RENC[i].boss?'coteB':'cote',first,r.tier):F('rollGear')(r.tier),chest:r.chest&&CH[r.chest]?r.chest:r.chest?'or':null};
 SV.gold+=rw.gold;SV.gems+=rw.gems;SV.steel+=rw.steel;if(rw.chest)SV.chests[rw.chest]=(SV.chests[rw.chest]|0)+1;
 const pr=BOSS[i];
 if(pr){F('qct')('boss');
  if(first){if(!SV.owned[pr]){SV.owned[pr]={l:Math.max(1,Math.min(J('MAXLVL'),window.Debloc&&Debloc.plaf?Debloc.plaf():99,O().nivBase()-3)),s:0};rw.libre=pr}else{rw.eclats=10;rw.ecl=pr;F('addSh')(pr,10)}}
  else if(SV.owned[pr]&&SV.owned[pr].s<5){rw.eclats=REG.eclats;rw.ecl=pr;F('addSh')(pr,REG.eclats)}}
 c.v=(c.v|0)+1;if(first)c.n=i+1;
 G.rew=rw;F('save')();ST.pend={win:true,i,first,rew:rw};
}
const modTx=(k,f)=>{let T=null;try{T=window.Rangs&&Rangs.modtx?Rangs.modtx():null}catch(e){}const t=T&&T[k],p=t?t[f?0:1]:0;return p>=100?' · 1 module':p?` · module (${p} %)`:''};
const lootTxt=r=>r?`+${r.gold} or · +${r.gems} gemmes · +${r.steel} acier${r.chest?' · '+J('CH')[r.chest].n.toLowerCase():''}${r.gear?' · 1 module':''}${r.libre?' · '+F('byId')(r.libre).name+' libéré'+(['cendrelys','nacrelune'].includes(r.libre)?'e':''):''}${r.eclats?` · +${r.eclats} éclats de ${F('byId')(r.ecl).name}`:''}`:'';
function finBox(){
 const G=J('G'),r=G.rew||{},i=G.ct?G.ct.i:G.cavI,e=RENC[i],curLt=F('curLt');
 if(r.lost)return`<div class="endbox t1"><h2>Défaite</h2><p><b>Conseil :</b> ${ST.pend&&ST.pend.conseil||conseil(G)}</p><div class="rowb"><button class="btn big" data-x="cav:f:${i}">Réessayer</button><button class="btn ghost" data-go="cav">La Côte</button><button class="btn ghost" data-go="dragons">Mes dragons</button></div></div>`;
 const CH=J('CH'),st=[];
 if(r.libre){const d=F('byId')(r.libre);st.push(`<p class="story"><b>${d.name} est libre !</b> ${d.role} rejoint tes dragons (niveau ${J('SV').owned[r.libre].l}). Tu la trouveras dans « Mes dragons ».`.replace('la trouveras',['cendrelys','nacrelune'].includes(r.libre)?'la trouveras':'le trouveras')+'</p>')}
 if(r.eclats)st.push(`<p class="story">+${r.eclats} éclats de ${F('byId')(r.ecl).name}.</p>`);
 if(i===NR-1&&r.first)st.push('<p class="story">Abyssombre sombre dans son gouffre. La mer se calme… et au large, une île fume sous la brume.</p>');
 const nx=i<NR-1?`<button class="btn big" data-go="cav">${r.first?'Continuer sur la Côte':'Retour à la Côte'}</button>${i+1<=lire().n?`<button class="btn ghost" data-x="cav:f:${i+1}">Rencontre ${i+2} tout de suite</button>`:''}`:`<button class="btn big" data-go="cav">${r.first?'Regarder la mer':'Retour à la Côte'}</button>`;
 return`<div class="endbox t0"><h2>${e.t}</h2>${st.join('')}<div class="loot">${curLt(r.gold,'','or')}${curLt(r.gems,'','gemmes',.12)}${r.chest?`<div class="lt new" style="animation-delay:.2s"><span class="chest sm" style="--c:${CH[r.chest].c}"><i></i></span><span><b>${CH[r.chest].n}</b></span></div>`:''}${curLt(r.steel,'st','acier',.25)}${F('gearLt')(r.gear,.3)}</div><div class="rowb">${nx}</div></div>`;
}
function butin(h,G){const i=G.ct?G.ct.i:G.cavI,r=G.rew||{};return h.replace(/Épreuve · mission \d+/,`La Côte des Brisants · rencontre ${i+1} / ${NR}`).replace('<span class="bt-badge">Première réussite</span>',r.first?'<span class="bt-badge">Première victoire</span>':'')}
const etiquette=G=>{const i=G.ct?G.ct.i:G.cavI|0;return F('SHORT')()?`Côte ${i+1}/${NR}`:`La Côte · ${RENC[i].boss?'geôlier':'rencontre '+(i+1)+'/'+NR} · niv. ${G.xd?G.xd.L:''}`};

/* ====================== habillage 3D : formes sur mesure (crabe, pince, méduse, tentacule, kraken, hydre) ====================== */
const ANIMS=[];
function habille(m,L){
 if(!m||m.ctDeco||!L||!window.THREE)return;m.ctDeco=1;const T=THREE;
 const mat=(c,o)=>{const x=new T.MeshStandardMaterial(Object.assign({color:c,roughness:.7},o||{}));x.userData.e=x.emissive.clone();m.mats.push(x);return x};
 const add=(par,g,mt,x,y,z,rx=0,ry=0,rz=0,s)=>{const o=new T.Mesh(g,mt);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);if(s)o.scale.set(...s);o.castShadow=true;par.add(o);return o};
 const cache=()=>{(m.fig||m.inner).traverse(o=>{if(o.isMesh)o.visible=false})};
 try{
  const bi=m.body;
  if(L.ctF==='crabe'){cache();const g=new T.Group();bi.add(g);const big=L.ctBig?1:0,cs=mat(L.c,{roughness:.55}),ve=mat(L.c2),nr=mat(L.c3),co=mat('#ff8a9a',{roughness:.5}),co2=mat('#ffb050',{roughness:.5});
   const sh=new T.SphereGeometry(1,28,14,0,Math.PI*2,0,Math.PI/2);O().bosse(sh,.06,1.6,3);add(g,sh,cs,0,.55,0,0,0,0,[1.25,.62,1]);add(g,new T.SphereGeometry(1,20,8),ve,0,.55,0,0,0,0,[1.18,.22,.95]);
   for(let k=0;k<8;k++){const a=k/8*Math.PI*2,r=.55+(k%2)*.3;add(g,new T.ConeGeometry(.08+.05*big,.35+.3*big+(k%3)*.12,5),k%2?co:co2,Math.cos(a)*r,1.02-r*.25,Math.sin(a)*r*.8,Math.sin(a)*.35,0,-Math.cos(a)*.35)}
   [-1,1].forEach(s=>{for(let k=0;k<3;k++){const l=add(g,new T.CylinderGeometry(.06,.035,1.05,6),nr,s*(.95+k*.05),.3,(k-1)*.42,0,0,s*1.05);l.position.y=.35}
    const st=add(g,new T.CylinderGeometry(.035,.04,.5,6),ve,s*.22,1,.75,.35,0,0);add(g,new T.SphereGeometry(.09,10,8),mat('#111',{emissive:big?'#ff3a1a':'#2a2a2a',emissiveIntensity:big?1.5:1}),s*.22,1.27,.86)});
   if(!L.ctBig){[-1,1].forEach(s=>{add(g,new T.SphereGeometry(.28,12,8),cs,s*1.05,.55,.7,0,0,0,[1,.6,1.4]);add(g,new T.ConeGeometry(.12,.35,5),nr,s*1.0,.55,1.05,Math.PI/2)})}
  }
  if(L.ctF==='pince'){cache();const g=new T.Group();bi.add(g);const cs=mat(L.c,{roughness:.5}),ve=mat(L.c2),nr=mat(L.c3);
   add(g,new T.CylinderGeometry(.22,.3,1.5,10),cs,0,.75,0,.25);add(g,new T.SphereGeometry(.32,12,10),ve,0,1.5,.2);
   const hau=new T.Group();hau.position.set(0,1.65,.35);g.add(hau);add(hau,new T.SphereGeometry(.5,14,10),cs,0,.2,.3,0,0,0,[.8,.6,1.4]);add(hau,new T.ConeGeometry(.22,.9,6),nr,0,.4,1.1,Math.PI/2+.25);
   const bas=new T.Group();bas.position.set(0,1.5,.55);g.add(bas);add(bas,new T.ConeGeometry(.18,.8,6),cs,0,-.1,.6,Math.PI/2-.35);
   for(let k=0;k<4;k++)add(hau,new T.ConeGeometry(.05,.16,4),mat('#fff2e0'),0,.08,.5+k*.18,Math.PI);
   const ph=Math.random()*9;ANIMS.push(t=>{if(!g.parent)return;const o=.25+Math.sin(t*2.3+ph)*.22;hau.rotation.x=-o;bas.rotation.x=o*.6})}
  if(L.ctF==='meduse'){cache();const g=new T.Group();bi.add(g);const cl=mat(L.c,{transparent:true,opacity:.72,emissive:L.c,emissiveIntensity:1.1,roughness:.2}),c2=mat(L.c2,{emissive:L.c2,emissiveIntensity:1.4});
   const bell=add(g,new T.SphereGeometry(.6,20,12,0,Math.PI*2,0,Math.PI/2),cl,0,1.6,0,0,0,0,[1,.85,1]);add(g,new T.SphereGeometry(.25,12,8),c2,0,1.72,0);
   const tl=[];for(let k=0;k<7;k++){const a=k/7*Math.PI*2,o=add(g,new T.CylinderGeometry(.025,.008,1.3,5),c2,Math.cos(a)*.35,.95,Math.sin(a)*.35);tl.push([o,a])}
   const ph=Math.random()*9;ANIMS.push(t=>{if(!g.parent)return;g.position.y=Math.sin(t*1.6+ph)*.18;bell.scale.set(1+Math.sin(t*3+ph)*.06,.85-Math.sin(t*3+ph)*.06,1+Math.sin(t*3+ph)*.06);tl.forEach(([o,a],k)=>{o.rotation.x=Math.sin(t*2+k+ph)*.25;o.rotation.z=Math.cos(t*2.2+k)*.25})})}
  if(L.ctF==='tentacule'||L.ctF==='kraken'){cache();const g=new T.Group();bi.add(g);const pe=mat(L.c,{roughness:.45}),ve=mat(L.c2,{roughness:.5}),ey=mat(L.c3,{emissive:L.c3,emissiveIntensity:1.6});
   const eau=new T.Mesh(new T.RingGeometry(.4,1.7,32),new T.MeshBasicMaterial({color:'#e8f8ff',transparent:true,opacity:.55,depthWrite:false}));eau.rotation.x=-Math.PI/2;eau.position.y=.04;g.add(eau);
   const bras=(par,h,r,ph,sc)=>{const segs=[],grp=new T.Group();par.add(grp);let p=grp;for(let k=0;k<9;k++){const s=new T.Group();s.position.y=k?h/9:0;p.add(s);const rr=r*(1-k/10);add(s,new T.CylinderGeometry(rr*.85,rr,h/9+.02,10),pe,0,h/18,0);add(s,new T.SphereGeometry(rr*.38,6,5),ve,0,h/18,rr*.8);segs.push(s);p=s}
    ANIMS.push(t=>{if(!grp.parent)return;segs.forEach((s,k)=>{s.rotation.z=Math.sin(t*1.3+ph+k*.5)*.09*sc*(k/4);s.rotation.x=.06+Math.cos(t*1.1+ph+k*.4)*.07*sc})});return grp};
   if(L.ctF==='tentacule'){bras(g,2.5,.3,Math.random()*9,1.4)}
   else{g.position.y=-1;add(g,new T.SphereGeometry(1,28,18),pe,0,2.5,-.2,0,0,0,[1.05,1.5,1]);add(g,new T.SphereGeometry(.95,20,10),ve,0,1.35,.15,0,0,0,[1.1,.5,1]);
    [-1,1].forEach(s=>{add(g,new T.SphereGeometry(.26,14,10),ey,s*.46,1.95,.72);add(g,new T.BoxGeometry(.06,.3,.06),mat('#0a0610'),s*.46,1.95,.96)});
    add(g,new T.ConeGeometry(.2,.45,6),mat('#2a1a10'),0,1.45,.98,Math.PI/2+.4);
    for(let k=0;k<6;k++){const a=k/6*Math.PI*2+.3,b=bras(g,1.6,.22,k*1.7,2.2);b.position.set(Math.cos(a)*.85,.2,Math.sin(a)*.85);b.rotation.set(Math.sin(a)*.9,0,-Math.cos(a)*.9)}
}}
  if(L.ctF==='tete'||L.ctF==='vase'){[m.wingL,m.wingR].forEach(w=>{if(w)w.visible=false});
   if(L.ctF==='vase'){const mud=mat('#3a2c18',{roughness:1}),ra=mat('#5a4022');add(bi,new T.SphereGeometry(1,16,10,0,Math.PI*2,0,Math.PI/2),mud,0,.9,0,0,0,0,[.9,.45,1.1]);
    for(let k=0;k<6;k++){const a=k/6*Math.PI*2;add(bi,new T.TorusGeometry(.5,.06,5,10,Math.PI),ra,Math.cos(a)*.6,1.1,Math.sin(a)*.6,0,a,0)}
    const cage=cageMesh(T,mat,'#5a4022',.9);cage.position.set(0,1.45,-.6);cage.scale.setScalar(.38);bi.add(cage)}}
  if(L.ctHarpon&&m.armR){add(m.armR.k,new T.CylinderGeometry(.03,.03,1.7,6),mat('#6a5038'),0,-.5,.45,Math.PI/2);add(m.armR.k,new T.ConeGeometry(.07,.3,4),mat('#cfd8dc',{metalness:.7,roughness:.3}),0,-.5,1.4,Math.PI/2)}
  if(L.ctNageoire&&m.head){const f=mat('#8ad0c0');[-1,1].forEach(s=>add(m.head,new T.ConeGeometry(.12,.34,3),f,s*.22,.05,-.02,0,0,-s*1.4));add(m.head,new T.ConeGeometry(.08,.4,3),f,0,.28,-.1,-.4)}
  if(L.ctChev&&m.head){const h=mat('#2a1a3a');add(m.head,new T.ConeGeometry(.28,1.1,8),h,0,-.25,-.22,.25);add(m.head,new T.TorusGeometry(.2,.03,5,12),mat('#ffe0f0',{metalness:.5,roughness:.3,emissive:'#5a2a5a'}),0,.18,0,Math.PI/2)}
  if(L.ctAlgues&&m.body){const a=mat('#3a7a4a',{transparent:true,opacity:.9});const bb=m.body.children[0]||m.body;for(let k=0;k<5;k++)add(bb,new T.ConeGeometry(.05,.7,3),a,(k-2)*.12,1.3,.25,Math.PI,0,(k-2)*.15);add(bb,new T.SphereGeometry(.1,8,6),mat('#6affb0',{emissive:'#2aff90',emissiveIntensity:1.6}),.35,.9,.3)}
 }catch(e){console.warn('Côte (habillage) :',e)}
}
function cageMesh(T,mat,col,o){const g=new T.Group(),b=mat(col,{metalness:.4,roughness:.5});for(let k=0;k<10;k++){const a=k/10*Math.PI*2,x=new T.Mesh(new T.CylinderGeometry(.06,.06,3.4,6),b);x.position.set(Math.cos(a)*1.7,1.7,Math.sin(a)*1.7);g.add(x)}
 [0,3.4].forEach(y=>{const r=new T.Mesh(new T.TorusGeometry(1.7,.09,6,24),b);r.rotation.x=Math.PI/2;r.position.y=y;g.add(r)});const d=new T.Mesh(new T.ConeGeometry(1.9,1,10),b);d.position.y=3.9;g.add(d);return g}
function bulle(T,mat){const g=new T.Group();const s=new T.Mesh(new T.SphereGeometry(1.6,24,16),new T.MeshStandardMaterial({color:'#bfe8ff',transparent:true,opacity:.28,roughness:.05,metalness:.2,emissive:'#3a6fb0',emissiveIntensity:.4,depthWrite:false}));s.position.y=1.6;g.add(s);return g}
/* le prisonnier : son modèle de dragon dans une cage (salle de combat et écran de la Côte) */
function prisonnier(par,id,x,z,ry,list){
 const c=F('byId')(id);if(!c)return null;const T=THREE,m=F('buildModel')(c.look,1,.85);m.base.visible=false;m.outer.position.set(x,0,z);m.outer.rotation.y=ry;par.add(m.outer);
 const mt=(col,o)=>{const q=new T.MeshStandardMaterial(Object.assign({color:col,roughness:.6},o||{}));if(list)list.push(q);return q};
 const cage=id==='nacrelune'?bulle(T,mt):cageMesh(T,mt,id==='mordeseve'?'#5a4022':'#c86a5a');cage.position.set(x,0,z);if(id!=='nacrelune')cage.scale.setScalar(.95);par.add(cage);
 const ch=mt('#6a6470',{metalness:.6,roughness:.4});for(let k=0;k<4;k++){const a=k/4*Math.PI*2+.4,o=new T.Mesh(new T.TorusGeometry(.12,.035,5,8),ch);o.position.set(x+Math.cos(a)*1.1,.12,z+Math.sin(a)*1.1);o.rotation.x=Math.PI/2;par.add(o)}
 const gl=O().glo(par,c.look.bg||'#ffffff',4,x,1.6,z,.45,list);m.ph0=Math.random()*9;return{m,cage,gl,id}
}

/* ====================== la salle de combat : la plage du jeu + décor de la rencontre ====================== */
function salle(){
 try{
  const G=J('G'),i=G&&G.cavI!=null?G.cavI:0,e=RENC[i]||RENC[0],T3=J('T3');
  F('buildEnv')('plage');T3.envName='cote#'+e.id;const Ev=T3.env,T=THREE,L=[],an=fn=>T3.envAnim.push(fn);
  /* demande de Tristan (13/12) : pas de grand tourbillon au sol pendant le combat d'Abyssombre (posé par l'habillage cote_aaa.js après cette fonction : on le retire aux premières images) */
  if(e.id==='abyssombre'){let k=0;an(()=>{if(k++>5)return;for(const o of Ev.children.slice())if(o.isMesh&&o.position.y<.2&&o.material&&o.material.isShaderMaterial&&o.material.uniforms&&o.material.uniforms.uTime)Ev.remove(o)})}
  const mt=(c,o)=>new T.MeshStandardMaterial(Object.assign({color:c,roughness:.85},o||{})),mesh=(g,m,x,y,z,ry=0,s=1)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.y=ry;o.scale.setScalar(s);o.castShadow=o.receiveShadow=true;Ev.add(o);return o};
  const bois=mt('#6a4a30'),roc=mt('#6a6460'),co=mt('#ff8a7a',{roughness:.5}),co2=mt('#ffb050',{roughness:.5});
  const epave=(x,z,ry,s)=>{const h=new T.CylinderGeometry(1.6,1.6,6,14,1,true,0,Math.PI);const o=mesh(h,mt('#5a3a24',{side:T.DoubleSide}),x,.7*s,z,ry,s);o.rotation.z=Math.PI/2+.25;mesh(new T.CylinderGeometry(.12,.15,6,6),bois,x+1*s,2.4*s,z,ry,s).rotation.z=.5};
  const recif=(x,z,s,k)=>{mesh(O().bosse(new T.DodecahedronGeometry(1,1),.25,1.3,k),roc,x,.5*s,z,k,s);for(let j=0;j<3;j++)mesh(new T.ConeGeometry(.12,.7,5),j%2?co:co2,x+(j-1)*.4*s,1.1*s,z+.3*s,0,s)};
  const W=[[-14,-12],[16,-13],[-18,4],[19,6],[0,-17]];
  if(['greve','cimetiere','grottes'].includes(e.id))W.forEach(([x,z],k)=>{if(k<(e.id==='cimetiere'?5:2))epave(x,z,k*1.3,1+(k%2)*.3)});
  if(['recifs','tempete','carapax','grottes'].includes(e.id))W.forEach(([x,z],k)=>recif(x*.9,z*.9+2,1.2+(k%3)*.4,k+3));
  if(e.id==='meduses'||e.id==='grottes')for(let k=0;k<8;k++){const a=k/8*Math.PI*2,gl=O().glo(Ev,k%2?'#7ad8ff':'#c88aff',3.5,Math.cos(a)*17,.6,Math.sin(a)*17,.5,L);const ph=k;an(t=>{gl.material.opacity=.35+Math.sin(t*1.5+ph)*.2})}
  if(e.id==='phare'){const tw=mesh(new T.CylinderGeometry(1.2,1.8,14,16),mt('#e8e0d0'),-15,6,-14,0,1);tw.rotation.z=.12;mesh(new T.CylinderGeometry(1.25,1.25,1.2,16),mt('#b83a2a'),-14.2,12.4,-14);const bm=O().glo(Ev,'#fff4c0',9,-14,13,-14,.8,L);an(t=>{bm.material.opacity=.5+Math.sin(t*2)*.3})}
  if(e.id==='vasemere'){mesh(new T.CircleGeometry(15,40),mt('#3a2e1a',{roughness:1}),0,.03,0).rotation.x=-Math.PI/2;for(let k=0;k<10;k++){const a=k/10*Math.PI*2;mesh(new T.TorusGeometry(2,.18,6,12,Math.PI),mt('#4a3620'),Math.cos(a)*16,0,Math.sin(a)*16,a+Math.PI/2,1)}}
  if(e.id==='carapax'){const ar=mesh(new T.TorusGeometry(9,1.2,8,24,Math.PI),roc,8,0,-9,0,1);ar.rotation.y=.2}
  const FX=J('FX');
  if(e.id==='tempete'||e.id==='abyssombre'){if(FX.comp)FX.comp.uniforms.uG.value.set(.9,.95,1.08);T3.hemi.intensity*=.85;
   an(t=>{if(Math.sin(t*.7)>.995&&Math.random()<.2&&T3.fl){T3.fl.intensity=3}})}
  if(e.id==='abyssombre'){const wp=mesh(new T.RingGeometry(3,13,48),new T.MeshBasicMaterial({color:'#1a3a5a',transparent:true,opacity:.45,depthWrite:false}),9,.05,0);wp.rotation.x=-Math.PI/2;an(t=>{wp.rotation.z=t*.4})}
  an(t=>{for(const f of ANIMS)f(t)});
  return true;
 }catch(e){console.warn('Côte (salle) :',e);return false}
}

/* ====================== l'écran de la Côte : une plage en 3D, dix camps le long du rivage ====================== */
const ST={s:0,sT:0,get f(){return O().E.f|0},set f(v){O().E.f=v},mods:{},cages:{},pend:null,recap:null,fin:0,root:null,sea:null,mats:[],lib:null};
const NP=t=>new THREE.Vector3(t*14,0,Math.sin(t*.9)*2.2);
function camp(i){const p=NP(i).add(new THREE.Vector3(2.4,0,-1.6));return p}
function scene(E){
 const T=THREE,T3=J('T3'),sc=T3.scene,root=E.root,L=ST.mats;
 sc.fog=new T.FogExp2('#cfe6ef',.0105);sc.background=new T.Color('#9ccfe8');sc.environment=null;
 T3.hemi.color.set('#fff6e0');T3.hemi.groundColor.set('#7a8a7a');T3.hemi.intensity=.9;T3.dl.color.set('#fff0d0');T3.dl.intensity=1.15;T3.dl.position.set(40,50,30);T3.dl.castShadow=false;T3.lb={h:1.05,d:1.35};
 const FX=J('FX');if(FX.comp)FX.comp.uniforms.uG.value.set(1.03,1.01,.98);
 const mt=(c,o)=>{const m=new T.MeshStandardMaterial(Object.assign({color:c,roughness:.85},o||{}));L.push(m);return m},mesh=(g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.receiveShadow=true;root.add(o);return o};
 /* la mer */
 const sg=new T.PlaneGeometry(520,220,90,36);sg.rotateX(-Math.PI/2);sg.translate(60,-.25,-118);const sea=mesh(sg,mt('#2a88b4',{roughness:.22,metalness:.15,transparent:true,opacity:.96}),0,0,0);
 ST.sea={g:sg,y0:Float32Array.from(sg.attributes.position.array)};
 /* le sable (et les dunes qui montent vers la falaise) */
 const sa=new T.PlaneGeometry(520,48,160,24);sa.rotateX(-Math.PI/2);sa.translate(60,0,14);const p=sa.attributes.position,col=[],NZ=F('NZ'),wet=new T.Color('#c4ae84'),dry=new T.Color('#dcc492'),gr=new T.Color('#8fa868');
 for(let k=0;k<p.count;k++){const x=p.getX(k),z=p.getZ(k);let y=0;if(z>-9)y=Math.max(0,(z-4))*.06+NZ(x*.05,z*.08,3)*.9*Math.max(0,Math.min(1,(z-2)/10));if(z>22)y+=(z-22)*.9;if(z<-8)y=-.3+(z+10)*.15;p.setY(k,y);
  const c=z<-6?wet.clone():z>24?gr.clone():dry.clone().lerp(gr,Math.max(0,(z-16)/10));col.push(c.r,c.g,c.b)}
 sa.setAttribute('color',new T.Float32BufferAttribute(col,3));sa.computeVertexNormals();mesh(sa,mt('#ffffff',{vertexColors:true,roughness:.95}),0,0,0);
 /* écume */
 const fo=mesh(new T.PlaneGeometry(520,1.2),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.55,depthWrite:false}),60,-.05,-8.6);fo.rotation.x=-Math.PI/2;ST.foam=fo;
 /* falaises, rochers, palmiers, épaves */
 const RO=[],PA=[],FE=[],WO=[];const TG=O().TG,hh=O().hh;
 for(let k=0;k<40;k++){const x=-20+k*4.6+hh(k,3)*3,z=27+hh(k,5)*6,s=3+hh(k,7)*4;RO.push(TG(O().bosse(new T.DodecahedronGeometry(1,1),.25,1.2,k),x,s*.6+4,z,s*1.2,s*1.4,s))}
 for(let k=0;k<26;k++){const x=-14+k*6.3+hh(k,11)*3,z=13+hh(k,13)*8,h=4+hh(k,2)*2.5,lean=(hh(k,9)-.5)*.5;
  for(let j=0;j<6;j++)PA.push(TG(new T.CylinderGeometry(.16,.2,h/6+.05,6),x+Math.sin(lean)*j*h/6,j*h/6+h/12,z,1,1,1,0,0,-lean));
  for(let j=0;j<7;j++){const a=j/7*Math.PI*2;FE.push(TG(new T.ConeGeometry(.35,2.6,4,1),x+Math.sin(lean)*h+Math.cos(a)*1.1,h-.2,z+Math.sin(a)*1.1,.35,1,1.1,Math.sin(a)*1.25,0,-Math.cos(a)*1.25))}}
 for(let k=0;k<NR;k++){const c=NP(k);if(k%3===1){WO.push(TG(new T.CylinderGeometry(1.4,1.4,5,12,1,true,0,Math.PI),c.x+5,.6,c.z-6,1,1,1,0,.4,Math.PI/2+.25))}
  WO.push(TG(new T.CylinderGeometry(.1,.12,2.2,6),c.x+.6,1.1,c.z+2.3),TG(new T.BoxGeometry(1.1,.7,.05),c.x+.6,1.9,c.z+2.3))}
 const F_=O().fusion;mesh(F_(RO),mt('#8a8278'),0,0,0);mesh(F_(PA),mt('#7a5a3a'),0,0,0);mesh(F_(FE),mt('#4a8a3a',{side:T.DoubleSide}),0,0,0);mesh(F_(WO),mt('#5a3a24',{side:T.DoubleSide}),0,0,0);
 /* décor des geôliers */
 const c2=camp(2);mesh(new T.TorusGeometry(5,.9,8,20,Math.PI),mt('#8a7a6a'),c2.x,0,c2.z-1.5);
 const c5=camp(5);const mud=mesh(new T.CircleGeometry(5.5,32),mt('#4a3a22',{roughness:1}),c5.x,.04,c5.z);mud.rotation.x=-Math.PI/2;
 const c9=camp(9);const wp=mesh(new T.RingGeometry(1.5,7,40),new T.MeshBasicMaterial({color:'#123a5a',transparent:true,opacity:.6,depthWrite:false}),c9.x,-.1,c9.z-4);wp.rotation.x=-Math.PI/2;ST.wp=wp;
 /* l'île au large (le chapitre 3) */
 const ile=mesh(new T.ConeGeometry(18,22,12),mt('#5a6a7a',{roughness:1}),150,6,-150);ST.ile=ile;
 E.lum=new T.PointLight('#fff0c0',.6,40,1.5);root.add(E.lum);
 /* camps (feux) et cages */
 ST.feux=[];for(let k=0;k<NR;k++){const c=NP(k),f=O().feu(root,c.x-.8,.25,c.z+1.8,.8,'#ffa040',L);ST.feux.push(f)}
 ST.cages={};const n=lire().n,P0=ST.pend;for(const k in BOSS){const i=+k;if(n>i&&!(P0&&P0.rew&&P0.rew.libre&&P0.i===i))continue;const c=camp(i).add(new T.Vector3(1.5,0,-3.6));ST.cages[i]=prisonnier(root,BOSS[i],c.x,c.z,-.4,L)}
}
const _p=()=>new THREE.Vector3();
function modeles(){
 const E=O().E,c=Math.round(O().clamp(E.s,0,NR)),want=[c-1,c,c+1].filter(i=>i>=0&&i<NR&&i>=lire().n);
 for(const k in ST.mods)if(!want.includes(+k)){ST.mods[k].forEach(m=>F('rm')(m.outer));delete ST.mods[k]}
 want.forEach(i=>{if(ST.mods[i])return;const ids=[];RENC[i].v[RENC[i].v.length-1].forEach(s=>{if(!ids.includes(s.id))ids.push(s.id)});
  const big=RENC[i].boss,show=big?ids.filter(id=>/carapax|vasemere|kraken/.test(id)).concat(ids.filter(id=>!/carapax|vasemere|kraken/.test(id))).slice(0,2):ids.slice(0,3),C0=camp(i),ms=[];
  show.forEach((id,k)=>{const tpl=F('byId')(id);if(!tpl)return;const sc=big&&k===0?2:id==='ct_tentacule'?1.3:1,m=F('buildModel')(tpl.look,1,sc);habille(m,tpl.look);m.base.visible=false;
   const w=show.length===1?0:(k-(show.length-1)/2)*(big?4.5:3);m.outer.position.set(C0.x+(big&&k===0?1.2:0),0,C0.z+w*.6+(big&&k===0?-1.2:0));if(big&&k===1)m.outer.position.x-=2.5;m.outer.rotation.y=-Math.PI/2;m.ph0=Math.random()*9;O().E.root.add(m.outer);ms.push(m)});
  ST.mods[i]=ms});
}
function camNav(s,pos,look){const a=NP(s-.62),b=NP(s+.3);pos.set(a.x,4.4,a.z+7.2);look.set(b.x,1.3,b.z-1.2)}
const anim=(d,f,e)=>O().anim(d,f,e),pause=ms=>O().pause(ms),msg=(t,s,c)=>O().msg(t,s,c),cine=o=>O().cine(o),fondu=(o,b)=>O().fondu(o,b);
async function arrivee(){
 const E=O().E,g=E.gen,c=lire(),f=Math.min(c.n,NR-1);ST.f=f;cine(1);E.s=f-1.3;E.sT=f;
 msg('La Côte des Brisants',c.n>=NR?'Les geôliers sont tombés. La mer rapporte encore des trésors.':`Chapitre 2 · rencontre ${f+1} sur ${NR}`,'titre');F('sfx')('cast','eau');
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
  if(P.first)(ST.mods[i]||[]).forEach(m=>{try{F('burstAt')(m.outer.position.clone().setY(1),'#e8d6a8',12,1)}catch(e){}m.outer.visible=false});
  if(P.rew&&P.rew.libre){const cg=ST.cages[i];msg(`${F('byId')(P.rew.libre).name} est libre !`,'Elle rejoint tes dragons.'.replace('Elle',['cendrelys','nacrelune'].includes(P.rew.libre)?'Elle':'Il'),'vic');F('sfx')('lvl');
   if(cg){const m=cg.m,c0=m.outer.position.clone();cg.cage.visible=false;try{F('burstAt')(c0.clone().setY(1.5),'#ffffff',30,2)}catch(e){}m.fly=1;await anim(2600,p=>{m.outer.position.set(c0.x-p*3,Math.sin(p*Math.PI)*3.5,c0.z+p*5);m.outer.rotation.y=-.4+p*2});if(g!==E.gen)return}
   else await pause(2400);if(g!==E.gen)return;
   if(window.Histoire&&Histoire.jouer){msg(null);try{await Histoire.jouer('liberation',{dragon:P.rew.libre,boss:GEOLIER[i],decor:'plage'})}catch(e){console.warn('Côte (histoire) :',e)}if(g!==E.gen)return}}
  msg(P.first?'Rencontre gagnée':'Victoire',lootTxt(P.rew),'vic');F('sfx')(P.first?'lvl':'coin');ST.recap={i,t:lootTxt(P.rew)};
  await pause(2200);if(g!==E.gen)return;
  if(P.first&&i===NR-1)return finale(g);
  if(P.first){ST.f=i+1;E.sT=i+1;msg(`Rencontre ${i+2}`,RENC[i+1].regle.n+' — '+RENC[i+1].t,'sub');await anim(2200,p=>{E.s=O().lerp(i,i+1,O().sm(p))});if(g!==E.gen)return}
 }else{await pause(400);F('shake')(400);F('sfx')('debuff');msg('Repoussé','Conseil : '+P.conseil,'def');ST.recap={i,c:P.conseil};await pause(3600);if(g!==E.gen)return}
 msg(null);cine(0);F('render')();
}
/* fin du chapitre : coucher de soleil, l'île du chapitre 3 */
async function finale(g0){
 const E=O().E,g=g0||++E.gen,T3=J('T3');cine(1);ST.fin=1;
 const sc=T3.scene,c1=new THREE.Color('#9ccfe8'),c2=new THREE.Color('#f0a070'),f1=new THREE.Color('#cfe6ef'),f2=new THREE.Color('#f4b890');
 msg('La mer se calme…','Le soleil descend sur la Côte des Brisants.','titre');F('sfx')('win');
 const s0=E.s;await anim(3200,p=>{E.s=O().lerp(s0,NR-.3,O().sm(p));sc.background.copy(c1).lerp(c2,p);sc.fog.color.copy(f1).lerp(f2,p)});if(g!==E.gen)return;
 ST.vue=1;msg('Chapitre 3 : l’Archipel des Brumes','Au large, une île fume sous la brume. Quelqu’un y allume des feux… bientôt.','titre');
 await pause(4200);if(g!==E.gen)return;const c=prog();if(!c.fin){c.fin=1;F('save')()}msg(null);cine(0);F('render')();
}
function entrer(E){
 try{if(window.Histoire&&Histoire.page)Histoire.page('cote')}catch(e){}
 O().textures();ST.mods={};ST.mats=[];ST.vue=0;ST.fin=0;E.mods={};E.plage=0;
 const T3=J('T3');E.pl=T3.scene.children.filter(o=>o.isPointLight&&o!==T3.fl).map(l=>[l,l.intensity]);E.pl.forEach(([l])=>l.intensity=0);T3.fl.intensity=0;
 T3.envAnim.push((t,dt)=>{J('WIND').value=t;F('ptUpload')(dt)});
 scene(E);
 const P=ST.pend;ST.pend=null;ST.recap=null;
 if(P)retour(P);else if(E.prev==='battle'){const c=lire();ST.f=Math.min(c.n,NR-1);E.s=E.sT=ST.f}else if(ST.revoir){ST.revoir=0;ST.f=NR-1;E.s=E.sT=NR-1;finale()}else arrivee();
}
function sortir(E){
 for(const k in ST.mods)ST.mods[k].forEach(m=>F('rm')(m.outer));ST.mods={};ST.cages={};ST.sea=null;ST.feux=[];ANIMS.length=0;
 ST.mats.forEach(m=>m.dispose&&m.dispose());ST.mats=[];const T3=J('T3');T3.dl.castShadow=J('QL')>0;
}
function frame(t,dt){
 const E=O().E,T3=J('T3'),c=T3.camera;O().camSize();
 if(!E.cine)E.s+=(E.sT-E.s)*(1-Math.exp(-dt*.004));
 if(!ST.vue)modeles();const p=new THREE.Vector3(),l=new THREE.Vector3();camNav(ST.vue?NR-.3:E.s,p,l);
 if(ST.vue){const a=t*.06;p.set(NP(NR-1).x-6+Math.sin(a)*3,6,8);l.set(150,8,-150)}
 if(T3.shake>0){T3.shake-=dt;p.x+=(Math.random()-.5)*.3;p.y+=(Math.random()-.5)*.3}c.position.copy(p);c.lookAt(l);
 const ts=t;
 if(ST.sea){const g=ST.sea.g,a=g.attributes.position,y0=ST.sea.y0;for(let k=0;k<a.count;k++){const x=y0[k*3],z=y0[k*3+2];a.array[k*3+1]=y0[k*3+1]+Math.sin(x*.09+ts*1.3)*.18+Math.sin(z*.13+ts*.9+x*.03)*.14}a.needsUpdate=true;g.computeVertexNormals()}
 if(ST.foam)ST.foam.material.opacity=.35+Math.sin(ts*1.4)*.2;if(ST.wp)ST.wp.rotation.z=ts*.5;
 (ST.feux||[]).forEach((f,k)=>{if(Math.abs(k-E.s)<2.5){f.k=k<lire().n?.15:1;O().attise(f,ts)}});
 for(const k in ST.mods)ST.mods[k].forEach(m=>F('idleAnim')(m,ts+m.ph0,p));
 for(const k in ST.cages){const cg=ST.cages[k];if(cg&&cg.m&&!cg.m.fly)F('idleAnim')(cg.m,ts+cg.m.ph0,p);if(cg)cg.gl.material.opacity=.3+Math.sin(ts*2)*.15}
 for(const f of ANIMS)f(ts);
 if(E.lum){const a=NP(O().clamp(E.s,0,NR));E.lum.position.set(a.x,4,a.z+2)}
 F('draw')(c);
}
function aller(i){const E=O().E;i=O().clamp(Math.round(i),0,NR-1);if(E.cine||ST.vue)return;if(i!==ST.f){ST.f=i;E.sT=i;F('sfx')('swipe');F('render')()}}
function x(a,b){
 const E=O().E;
 if(a==='f'){ST.pend=null;return combat(+b)}
 if(a==='to')return aller(+b);if(a==='go')return V_()&&E.live?lancer():combat(ST.f);
 if(a==='sortie'){if(!lire().fin&&lire().n<NR)return;if(E.live){if(ST.vue)return;return finale()}return}
 if(a==='retour'){ST.vue=0;const T3=J('T3');if(T3&&T3.scene&&T3.scene.background){T3.scene.background.set('#9ccfe8');if(T3.scene.fog)T3.scene.fog.color.set('#cfe6ef')}ST.f=NR-1;E.s=E.sT=NR-1;return F('render')()}
}
/* ====================== le panneau ====================== */
function vue(){
 const E=O().E,c=lire(),V=V_(),nav=F('nav'),pic=F('pic'),byId=F('byId'),SHORT=F('SHORT'),SV=J('SV');
 if(!V&&!E.live)ST.f=Math.min(c.n,NR-1);
 const bas=`<div class="cv-msg" aria-live="polite"></div><div class="cv-fade"></div><button class="btn ghost cv-skip" data-x="cav:skip">Passer ›</button>`;
 if(ST.vue)return nav('Aventure')+`<div class="cv"><aside class="cv-p">${O().onglets()}<div class="cv-h"><span class="cv-n">Chapitre 3 : l’Archipel des Brumes</span><span class="cv-s lock">Bientôt</span></div><p class="cv-t">Au large de la Côte des Brisants, une île fume sous la brume. La suite de l’aventure arrive bientôt.</p><p class="cv-r"><span class="cv-ok">Chapitre 2 terminé : Cendrelys, Mordesève et Nacrelune sont libres.</span></p><div class="cv-a"><button class="btn big" data-x="cav:retour">Revoir la Côte</button><button class="btn ghost" data-go="home">Accueil</button></div></aside>${bas}</div>`;
 const i=O().clamp(ST.f|0,0,NR-1),e=RENC[i],k=i<c.n?'done':i===c.n?'cur':'lock',L=niv(i),r=REG.rec(i,L,k!=='done'),team=O().equipe(),tp=team.reduce((a,id)=>a+F('pOwn')(id),0);
 const ids=[];e.v.forEach(w=>w.forEach(s=>{if(!ids.includes(s.id))ids.push(s.id)}));
 const btn=k==='lock'?'<button class="btn big" disabled>Verrouillée</button>':!team.length?'<button class="btn big" disabled>Aucune équipe</button>':`<button class="btn big" data-x="cav:go">${k==='done'?'Rejouer':'Combattre'}</button>`;
 const pr=BOSS[i]?byId(BOSS[i]):null,prl=pr?`<p class="cv-r ct-pr">${pic(pr)}<span>${SV.owned[pr.id]?`<b>${pr.name}</b> est libre${k==='done'?' · rejouer : +'+REG.eclats+' éclats':''}`:`Prisonnier : <b>${pr.name}</b>, ${pr.role.toLowerCase()} — libère-${['cendrelys','nacrelune'].includes(pr.id)?'la':'le'} en battant ce geôlier`}</span></p>`:'';
 const rec=ST.recap&&ST.recap.i===i?(ST.recap.c?`<span class="cv-ko">Conseil : ${ST.recap.c}</span>`:`<span class="cv-ok">Reçu : ${ST.recap.t}</span>`):`${k==='done'?'Rejouer':'1re victoire'} : <b>${r.gold} or</b> · <b>${r.gems} gemmes</b> · ${r.steel} acier${r.chest?' · '+J('CH')[r.chest].n.toLowerCase():''}${modTx(e.boss?'coteB':'cote',k!=='done')}`;
 return nav('La Côte des Brisants')+`<div class="cv ct"><aside class="cv-p ${k}" aria-live="polite">${O().onglets()}<div class="cv-h"><span class="cv-n">${e.boss?'Geôlier':'Rencontre '+(i+1)}<small> / ${NR}</small></span><span class="cv-s ${k}">${{done:'Vaincue',cur:'À affronter',lock:'Plus loin'}[k]}</span></div>
 <h3 class="cv-ti">${e.t}</h3>${SHORT()?'':`<p class="cv-tx">${e.txt}</p>`}<p class="cv-rg"><b>${e.regle.n}</b> ${e.regle.d}</p>${prl}
 <div class="cv-en">${ids.map(id=>{const t=byId(id);return t?`<span title="${t.name}">${pic(t)}</span>`:''}).join('')}<small>${ids.map(id=>byId(id)&&byId(id).name.split(',')[0]).filter(Boolean).slice(0,3).join(', ')}${ids.length>3?'…':''} · niveau ${L}</small></div>
 <p class="cv-r">${rec}</p>
 <div class="cv-tm"><span class="cv-tmp">${team.map(id=>pic(byId(id))).join('')}</span><span class="cv-tmi">${team.length?`${team.length}/5 · ${SHORT()?'puiss.':'puissance'} ${tp}`:'Aucun dragon dans l’équipe'}</span><button class="btn ghost cv-tmb" data-x="cav:eq:1">${SHORT()?'Changer':'Changer l’équipe'}</button></div>
 <div class="cv-a"><button class="btn ghost cv-ar" data-x="cav:to:${i-1}"${i>0?'':' disabled'} aria-label="Rencontre précédente">◀</button>${btn}<button class="btn ghost cv-ar" data-x="cav:to:${i+1}"${i<NR-1?'':' disabled'} aria-label="Rencontre suivante">▶</button></div></aside>
 <nav class="cv-g" aria-label="Rencontres">${RENC.map((r_,n)=>{const kk=n<c.n?'done':n===c.n?'cur':'lock';return`<button class="${kk}${n===i?' on':''}${r_.boss?' ct-b':''}" data-x="cav:to:${n}" aria-label="${r_.t}">${r_.boss?'★':n+1}</button>`}).join('')}<button class="${c.fin||c.n>=NR?'done':'lock'} cv-out" data-x="cav:sortie"${c.fin||c.n>=NR?'':' disabled'} aria-label="Regarder la mer" title="Fin du chapitre">⚓</button></nav>
 ${V?'<p class="cv-hint">← → pour longer la côte</p>':''}${bas}${E.eq?O().editeur():''}</div>`;
}
function lieu(){const c=lire();return['cav','La Côte des Brisants',c.fin||c.n>=NR?'Chapitre 2 terminé · rejoue pour le butin':`Aventure · ${RENC[c.n].boss?'geôlier':'rencontre '+(c.n+1)+'/'+NR}`,c.n<NR?'hot':'']}
function style(){if(document.getElementById('ct-css'))return;const s=document.createElement('style');s.id='ct-css';s.textContent=`
.ct-pr{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:10px;background:rgba(255,200,120,.08);border:1px solid rgba(255,200,120,.3)}.ct-pr .por{width:34px;height:34px;flex:none;display:block}.ct-pr .por img,.ct-pr .por svg{width:100%;height:100%;border-radius:50%;display:block}
.ct .cv-p{background:rgba(10,24,34,.8)}.ct .cv-rg{background:rgba(120,210,255,.08);border-color:rgba(120,210,255,.3)}.ct .cv-rg b{color:#9fe0ff}.cv-g .ct-b{color:#ffd166}
html.short .ct-pr{padding:3px 6px}html.short .ct-pr .por{width:24px;height:24px}`;document.head.appendChild(s)}

/* ====================== démarrage ====================== */
const K={n:2,nom:'La Côte des Brisants',court:'Côte',annonce:'Au bout de la grotte, la mer. Trois geôliers tiennent la Côte des Brisants, et chacun garde un dragon prisonnier.',
 ouvert,lieu,vue,entrer,sortir,frame,aller,x,salle,depart,ia,marques,fin,finBox,butin,etiquette};
function init(){
 if(!window.Caverne||!Caverne.chapitre)return;
 const R=J('R');TPL.forEach(t=>{if(!R.find(c=>c.id===t.id))R.push(Object.assign({x:1,npc:1},t))});getters();style();
 if(window.Jauge&&Jauge.assistPNJ)Jauge.assistPNJ({
  ct_mouette:{k:'basic',m:'hasard',p:.5,r:1,parmi:['ct_mouette']},
  ct_noye:{k:'basic',m:'hasard',p:.4,r:1,parmi:['ct_noye','ct_noyeur']},
  ct_carapax:{k:'basic',m:'tous',p:.45,r:1,parmi:['ct_pince'],max:2},
  ct_vasemere:{k:'basic',m:'tous',p:.4,r:1,parmi:['ct_tete'],max:3},
  ct_kraken:{k:'basic',m:'tous',p:.35,r:1,parmi:['ct_tentacule'],max:2}});
 Caverne.chapitre(K);
}
window.Cote={dragons,init,REG,RENC,DR,TPL,get __s(){return ST},xdef,niv,combat,conseil,veille,habille};
/* le pont de la caverne est installé avant init3D : on se branche juste après */
if(window.Caverne){const i0=Caverne.init;Caverne.init=function(ev){const r=i0.apply(this,arguments);try{if(!B)B=ev;init()}catch(e){console.warn('Côte :',e)}return r}}
})();
