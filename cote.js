/* Arène des Dragons — Aventure, chapitre 2 : « La Côte des Brisants » (fichier à part, branché par essais/patch_cote.py).
   S'ouvre quand le boss de l'étage 1 de la Caverne (le contremaître) est battu. Dix rencontres le long d'une plage, chacune avec sa règle,
   trois geôliers (Carapax, Vasemère, Abyssombre) qui gardent chacun un dragon prisonnier : la 1re victoire le libère.
   Trois nouveaux dragons jouables (Cendrelys, Mordesève, Nacrelune), déclarés ici par Cote.dragons(…) juste après les
   légendaires du jeu ; ils ne sortent d'aucun coffre (x:1).
   Moteur : celui de la caverne (caverne.js), qui confie à ce fichier tout ce qui concerne le chapitre 2 (Caverne.chapitre).
   Sauvegarde : une seule clé, SV.cote = {n: rencontres gagnées (0 à 30), v, d, fin: 1 quand la fin de l'étage 1 est vue (pont vers le Volcan),
   fin3: 1 quand Ombrelle (boss de l'étage 3) est battue}.
   Trois étages de dix rencontres (demande du propriétaire du 15/12 « rajouter pour la plage pareil un tier 2 et 3 ») :
     1) la Grève des Brisants = les 10 rencontres d'avant, INCHANGÉES (mêmes ennemis, chiffres, geôliers, dragons libérés, récompenses) ;
     2) la Baie des Épaves (niveaux fixes 47 à 59) : canonniers (canon pointé), lanceurs de grappin (abordage), crocodiles ;
        boss : l'Amiral Corail et ses bordées ;
     3) la Fosse des Tempêtes (niveaux fixes 75 à 88) : méduses abyssales (halo), sorcières des marées (vague de fond) ;
        boss : Ombrelle, la reine des abysses, qui se charge de chaque coup reçu.
   Ancienne sauvegarde (10 rencontres) : rien à convertir, n garde le même sens (n >= 10 = étage 1 fini, le Volcan s'ouvre toujours là).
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
 orage:{cycle:3,coup:.32},         // passe des tempêtes : tous les 3 tours ennemis, la foudre (32 % des PV max, moitié avec DÉF+)
 serre:.14,                        // pince et tentacule : dégâts à chaque tour au dragon étreint (part de ses PV max)
 b1:{eh:7,cit:.2,repousse:3,coqTour:3,renvoi:1,coqDef:.1,raz:1.6,p2:.5,rage:14},                              // Carapax
 b2:{eh:7.5,cou:.3,repousse:2,vase:3,seve:.05,p2:.5,p3:.25,rage:16},                                          // Vasemère
 b3:{eh:10,flots:.15,flots1:.5,maree:5,raz:3,repousse:3,etreinte:4,encre:3,p2:.6,p3:.3,gouffre:.45,rage:15},   // Abyssombre
 eclats:3,                         // rejouer un geôlier : éclats de son ancien prisonnier
 rec:(i,L,first)=>{const boss=BOSS[i],fin=i===9;
  if(first)return{gold:boss?260+90*L:Math.max(600,120+55*L),gems:boss?(fin?35:22):4,chest:fin?'magique':boss?'legende':i>=6?'or':i>=3?'or':'argent',steel:10+Math.floor(L/2)+(boss?25:0),tier:3};
  return{gold:Math.min(320,Math.round((32+16*L)*(boss?1.6:1))),gems:0,chest:null,steel:3+Math.floor(L/4),tier:Math.min(3,Math.floor(L/18))}},
 /* ---------- étages 2 et 3 (rangs 10 à 29) : tout ce qui suit ne touche pas l'étage 1 ---------- */
 /* niveau FIXE des ennemis, rang par rang (comme la Caverne à 30 et le Volcan) : il ne suit plus tes dragons */
 niv2:[47,48,49,50,51,52,54,55,57,59],               // étage 2, la Baie des Épaves (niveau conseillé 45 à 60)
 niv3:[75,76,77,78,80,81,82,84,85,88],               // étage 3, la Fosse des Tempêtes (niveau conseillé 75 à 90)
 /* par étage : PV, attaque (multiplient pv et atq ci-dessus), et VIT / DÉF ajoutées comme un équipement */
 etage:[null,{pv:3.3,atq:3.1,g:{spd:30,def:40}},{pv:3.7,atq:4.3,g:{spd:55,def:75}}],
 dur2:[1.00,0.78,1.30,0.80,0.811,0.88,0.87,0.91,0.97,.62],                         // en plus, rencontre par rencontre (étage 2) : réglé par simulation (essais/cote30/mesure.py) ; correction 2 : rencontres 11 à 14 adoucies (le joueur arrive avec une équipe « ouverture », profil e2bas) et Amiral .66 → .62
 dur3:[0.92,1.00,0.93,0.92,1.068,1.85,0.819,0.944,0.88,.86],                // idem, étage 3 (normales baissées de 12 % au tour de correction 1 : réglées sur une équipe d’équipement atteignable, profil e3att) ; correction 2 : rencontres 21 à 24 adoucies (profil e3attbas) et récif électrique 1.96 → 1.85, Ombrelle .90 → .86
 canon:{cycle:3,coup:.4},          // canonnier : pointe son canon (tour sans attaque) puis tire au tour suivant (40 % des PV max de la cible, moitié avec DÉF+ ; un dragon qui PROVOQUE prend le boulet à sa place) ; puis 1 tour normal
 abord:{cycle:3,max:4,total:3},    // lanceur de grappin : tous les 3 de ses tours un forban monte à bord (4 ennemis vivants au plus, 3 par grappin)
 croco:3,                          // crocodile : Roulade (ÉTREINT, comme la pince de Carapax) une fois tous les 3 de ses tours
 corail:.2,                        // corsaire de corail : sous 50 % de ses PV, protection de 20 % (une fois)
 halo:.1,                          // méduse abyssale : à chacun de ses tours, ses alliés retrouvent une protection de 10 % de leurs PV max ; abattue (la dernière), toutes leurs protections tombent
 vague:{max:4,coup:.26,jauge:25},  // sorcière des marées : la marée monte d'un cran à chacun de ses tours ; à 4, vague de fond (26 % des PV max, moitié avec DÉF+, −25 % de jauge)
 b4:{eh:3.2,cycle:3,avance:1,coup:.1,p2:.5,fureur:1.1,rage:16},  // l'Amiral Corail : bordée tous les 3 de ses tours (avance:1 = 1re annonce dès son 2e tour, tir au 3e) (10 % des PV max par canonnier vivant), phase 2 sous 50 % (2 canonniers remontent à l'abordage), rage au 16e tour (bordée tous les 2 tours)
 phase:[600,2400],                // changement de phase des 2 boss : bannière 0,6 s après le coup (le nom d'attaque encore affiché est retiré), personne ne joue pendant 2,7 s (Auto)
 intro:10000,                      // entrée des 2 boss : personne ne joue pendant la présentation (bannière du nom, puis de la règle + 1,5 s) ; attente de 10 s au plus si elle tarde
 hk:{ct_amiral:.62,ct_reine:.5,ct_carapax:.74,ct_vasemere:.66,ct_kraken:.72},   // hauteur de la fiche de vie des 2 boss (1 = au-dessus de la tête : cachée sous le haut de l'écran)
 teinte:['#9b30ff','#5a10b0'],      // Ombrelle : couleur et lueur violettes posées sur le modèle de la méduse abyssale
 b5:{eh:4.5,max:10,max3:7,coup:.22,jauge:30,p2:.6,p3:.3,fureur:1.15,rage:16,rageDeg:.1,rageAjout:.04},   // Ombrelle : 1 charge par coup reçu, à 10 (7 en phase 3) décharge (22 % des PV max, −30 % de jauge) ; phase 2 sous 60 % (2 méduses abyssales), phase 3 sous 30 % ; au 16e tour la fosse se referme (10 % des PV max, +4 % par tour)
 /* récompenses des étages 2 et 3 (L = niveau des ennemis) : même formule d'or que l'étage 1 et le Volcan aux mêmes niveaux */
 gems:[0,4,5],                    // gemmes d'une 1re victoire normale
 prime:[null,{gold:1000,gems:20},{gold:1500,gems:30}],   // boss de l'étage : or EN PLUS de 260+90×niveau, et gemmes du boss (1re victoire)
 rec2:(i,L,first)=>{const e=ET(i),b=!!RENC[i].boss,k=LO(i),P=REG.prime[e];
  if(first)return{gold:b?260+90*L+P.gold:Math.max(600,120+55*L),gems:b?P.gems:REG.gems[e],chest:b?(e===2?'magique':'legende'):'or',steel:10+Math.floor(L/2)+(b?15+10*e:0),tier:3};
  return{gold:Math.min(320,Math.round((32+16*L)*(b?1.6:1))),gems:0,chest:null,steel:3+Math.floor(L/4),tier:3}}
};
const NE=10,ET=i=>Math.max(0,Math.min(2,Math.floor(i/NE))),LO=i=>i-ET(i)*NE;
const ETAGES=[
 {nom:'La Grève des Brisants',court:'Grève',conseil:'tes dragons',intro:'',neuf:'',sky:'#9ccfe8',fog:'#cfe6ef',dens:.0105,sea:'#2a88b4',hemi:.9,dl:1.15,hc:'#fff6e0',dc:'#fff0d0'},
 {nom:'La Baie des Épaves',court:'Épaves',conseil:'45 à 60',plus:'3★, équipement rang 3, maîtrise 3 et modules violets +3',intro:'Passé le gouffre, la baie est pleine de navires échoués. L’Amiral Corail y a planté son pavillon et vend les dragons capturés : ses forbans montent à l’abordage et ses canonniers tiennent la côte.',
  neuf:'Canonniers (canon pointé), lanceurs de grappin (abordage), crocodiles',sky:'#e9a774',fog:'#f0c49a',dens:.012,sea:'#2a6a84',hemi:.8,dl:1.05,hc:'#ffd8b0',dc:'#ffb070'},
 {nom:'La Fosse des Tempêtes',court:'Fosse',conseil:'75 à 90',intro:'Au large, la mer s’ouvre sur une fosse sans fond et l’orage n’y cesse jamais. Le poison de Thalassor y trouble l’eau : les méduses y veillent sur leur reine, Ombrelle.',
  neuf:'Méduses abyssales (halo), sorcières des marées (vague de fond)',sky:'#2c3a52',fog:'#3a4a62',dens:.014,sea:'#1a3a5a',hemi:.55,dl:.6,hc:'#b0c8ff',dc:'#9ab0e0'}];
const NR=30,BOSS={2:'cendrelys',5:'mordeseve',9:'nacrelune'};const GEOLIER={2:'ct_carapax',5:'ct_vasemere',9:'ct_kraken'};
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
 if(V_()&&a.m){F('rm')(a.m.outer);a.m=F('buildChar')(a);habille(a.m,a.tpl.look,a.tpl.id);F('waveIntro')([a])}}
function reflux(u){const L=u.ctRefl;if(!L)return;u.ctRefl=null;let n=0;
 L.forEach(([a,h])=>{if(a.fled)return;if(a.dead){relever(a,h*.4);pop(a,'REFLUX : RELEVÉ','buff');n++}else if(a.hp<h){const v=h-a.hp;a.hp=h;pop(a,'+'+v+' REFLUX','heal');n++}});
 log(n?`<b>Reflux</b> : la marée rend à l’équipe de ${Nn(u)} ce qu’elle avait perdu.`:`<b>Reflux</b> : la marée revient, rien n’a été perdu.`)}
const DR=[
 {id:'cendrelys',x:1,cote:1,name:'Cendrelys',role:'Dragonne des braises douces',el:'feu',rar:'L',cls:'Soigneuse',hp:1350,atk:112,def:48,spd:116,
  look:{c:'#d2552a',c2:'#ffe0b0',c3:'#fff6e0',wc:'#ff9a5a',eye:'#fff1a8',horn:'halo',wing:'feather',tip:'leaf',spk:'leaf',size:1.1,neck:1.2,tailL:1.15,glow:1,bg:'#ff9a5a'},
  basic:{n:'Braise tiède',t:'enemy',d:'90% de dégâts, puis soigne de 8% l’allié le plus blessé.',f:(u,t)=>{hit(u,t,.9);const w=F('weakest')(allies(u));if(w)heal(w,.08)},a:['proj',{c:['#ffb070','#fff1c8'],arc:.3}]},
  special:{n:'Lys de cendre',cd:3,t:'allAllies',d:'Soigne tous tes dragons de 16%, retire un malus à chacun et donne RÉGÉN (2 tours).',f:u=>allies(u).forEach(a=>{heal(a,.16);F('cleanse')(a,1);addEff(a,'regen',2)}),a:['bloom',{c:['#ffb070','#fff6e0']}]},
  ult:{n:'Aube de cendre',t:'allAllies',d:'Soigne tous tes dragons de 28%, PROTECTION de 12% et ATQ+ (2 tours).',f:u=>allies(u).forEach(a=>{heal(a,.28);shield(a,.12);addEff(a,'offUp',2)}),a:['bless',{c:['#ff8a3a','#ffe0b0','#ffffff']}]},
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
  special:{n:'Contre-courant',cd:3,t:'enemy',d:'120% de dégâts : la cible perd 35% de jauge et ton dragon le plus en retard les gagne.',f:(u,t)=>{if(hit(u,t,1.2).ok){tmv(t,-35);const s=allies(u).filter(a=>a!==u).sort((a,b)=>a.tm-b.tm)[0];if(s)tmv(s,35)}},a:['wave',{c:['#3a6fb0','#e8f4ff']}]},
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
  special:{n:'Harpon',cd:3,t:'enemy',d:'120% de dégâts, DÉF− et −30% de jauge : la cible est HARPONNÉE, tous les noyeurs la visent (2 tours).',f:(u,t)=>{if(hit(u,t,1.2).ok&&!t.dead){addEff(t,'defDown',2);tmv(t,-30);t.ctHarp=REG.harpon;pop(t,'HARPONNÉ','debuff')}},a:['proj',{c:['#c8b48a','#8ad0c0'],arc:.1}]},
  ult:{n:'Lame de ressac',t:'allEnemies',d:'130% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,1.3)),a:['wave',{c:['#2a6a80','#8ad0c0']}]},
  passive:{n:'Harpon',d:'Le dragon harponné attire les coups de tous les noyeurs pendant 2 tours.'}},
 {id:'ct_meduse',name:'Méduse-lanterne',role:'Lueur électrique',el:'eau',rar:'C',cls:'Soutien',hp:520,atk:86,def:10,spd:120,
  look:{ctF:'meduse',c:'#7ad8ff',c2:'#c88aff',size:.8},
  basic:{n:'Filament',t:'enemy',d:'90% de dégâts et ATQ− (1 tour).',f:(u,t)=>{if(hit(u,t,.9).ok)addEff(t,'offDown',1)},a:['bolt',{c:['#7ad8ff','#ffffff']}]},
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
  ult:{n:'Crachat acide',t:'allEnemies',d:'100% de dégâts à tous et DÉF− (2 tours).',f:u=>foes(u).forEach(x=>{if(hit(u,x,1).ok&&!x.dead)addEff(x,'defDown',2)}),a:['aoeRain',{c:['#a0e040','#d0e070']}]},
  passive:{n:'Repousse',d:'Une tête tranchée repousse 2 tours de Vasemère plus tard, sauf si elle est achevée par un dragon de Feu (la plaie est cautérisée).'}},
 {id:'ct_vasemere',name:'Vasemère, l’hydre des salines',role:'Geôlière des marais',el:'nature',rar:'L',cls:'Meneur',hp:1800,atk:114,def:52,spd:90,stunImmune:1,fatalImmune:1,noExec:1,
  look:{ctF:'vase',c:'#4a3a22',c2:'#7a6a3a',c3:'#c0d060',wc:'#3a2a1a',eye:'#e0ff40',horn:'rock',tip:'club',spk:'leaf',size:1.3,neck:.9,bulk:1.5,moss:1},
  basic:{n:'Coup de queue',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['quake',{c:['#7a6a3a']}]},
  special:{n:'Marée de vase',cd:3,t:'allEnemies',d:'80% de dégâts à tous, ATQ− (2 tours) et −20% de jauge.',f:u=>foes(u).forEach(x=>{if(hit(u,x,.8).ok&&!x.dead){addEff(x,'offDown',2);tmv(x,-20,true)}}),a:['wave',{c:['#4a3a22','#7a6a3a']}]},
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
  special:{n:'Nuage d’encre',cd:3,t:'allEnemies',d:'60% de dégâts à tous et ATQ− (2 tours).',f:u=>foes(u).forEach(x=>{if(hit(u,x,.6).ok&&!x.dead)addEff(x,'offDown',2)}),a:['storm',{c:['#1a1028','#3a2a5a']}]},
  ult:{n:'Raz-de-marée',t:'allEnemies',d:'Quand la marée est pleine : 300% de dégâts à tous.',f:u=>{foes(u).forEach(x=>hit(u,x,REG.b3.raz));if(V_()){F('shake')(900);F('flash')('#3aa6e855')}},a:['wave',{c:['#1a4a8a','#bfe8ff','#ffffff']}]},
  passive:{n:'Sous les flots',d:'Tant que 2 tentacules vivent, il prend 85% de dégâts en moins (50% avec un seul). La marée monte à chacun de ses tours ; pleine (5), elle déferle sur toute ton équipe. Sous 30%, il entraîne au fond un dragon trop faible. Insensible à l’étourdissement et aux coups fatals.'}}
].map(t=>{if(t.look.ctF){const L=t.look;L.wc=L.wc||L.c2;L.eye=L.eye||'#ffe040';L.c3=L.c3||L.c2;L.horn=L.horn||'fin';L.tip=L.tip||'fin';L.spk=L.spk||'fin'}return Object.assign(t,MORT)});
const IDS=TPL.map(t=>t.id);
/* --- étages 2 et 3 : les nouveaux ennemis. glb = ennemi du jeu dont on reprend le modèle 3D (look partagé, aucun nouveau fichier 3D) ;
   look = dessin de secours si ce modèle n'est pas dans le jeu. Ajoutés au jeu par tard() dès que leur modèle existe. --- */
const TPL2=[
 {id:'ct_forban',glb:'forban',name:'Forban de l’Amiral',role:'Pilleur d’épaves',el:'eau',rar:'R',cls:'Assassin',hp:900,atk:112,def:26,spd:118,
  look:{k:'human',hat:'hat',wp:'sword',skin:'#c8a080',c:'#5a2a2a',c2:'#2a1a14',c3:'#e8c060',eye:'#1a1a1a',size:1,thick:.95},
  basic:{n:'Coutelas',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['claw',{c:['#e8e0d0']}]},
  special:{n:'Coup bas',cd:3,t:'enemy',d:'130% de dégâts et DÉF− (2 tours).',f:(u,t)=>{if(hit(u,t,1.3).ok&&!t.dead)addEff(t,'defDown',2)},a:['charge',{c:['#e8c060']}]},
  ult:{n:'Pillage',t:'enemy',d:'200% de dégâts et vole 20 d’énergie d’ultime.',f:(u,t)=>{if(hit(u,t,2).ok){enr(t,-20);enr(u,20)}},a:['charge',{c:['#e8c060','#5a2a2a']}]},
  passive:{n:'Équipage',d:'Monte à bord avec les lanceurs de grappin.'}},
 {id:'ct_grappin',glb:'harpon',name:'Lanceur de grappin',role:'Maître d’abordage',el:'eau',rar:'R',cls:'Soutien',hp:950,atk:104,def:30,spd:104,
  look:{k:'human',hat:'hat',wp:'spear',skin:'#c8a080',c:'#2a3a5a',c2:'#1a1a2a',c3:'#c8b48a',eye:'#1a1a1a',size:1.02,thick:1,ctHarpon:1},
  basic:{n:'Croc de fer',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['charge',{c:['#c8b48a']}]},
  special:{n:'Grappin',cd:3,t:'enemy',d:'110% de dégâts et −30% de jauge.',f:(u,t)=>{if(hit(u,t,1.1).ok)tmv(t,-30)},a:['proj',{c:['#c8b48a','#6a5038'],arc:.1}]},
  ult:{n:'Harpon barbelé',t:'enemy',d:'180% de dégâts et DÉF− (2 tours).',f:(u,t)=>{if(hit(u,t,1.8).ok&&!t.dead)addEff(t,'defDown',2)},a:['proj',{c:['#cfd8dc','#6a5038'],arc:.05}]},
  passive:{n:'Abordage',d:'Tous les 3 de ses tours, un forban monte à bord par sa corde (3 au plus). Abats-le pour couper la corde.'}},
 {id:'ct_canonnier',name:'Canonnier de l’Amiral',role:'Servant de pièce',el:'feu',rar:'R',cls:'Attaquant',hp:880,atk:120,def:22,spd:96,
  look:{k:'human',hat:'hat',wp:'staff',skin:'#d0a888',c:'#3a2a1a',c2:'#1a1410',c3:'#ff8a3a',eye:'#ffd040',size:1.05,thick:1.1},
  basic:{n:'Mousquet',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['proj',{c:['#ffd040','#3a2a1a'],arc:.05}]},
  special:{n:'Mitraille',cd:3,t:'allEnemies',d:'60% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,.6)),a:['aoeRain',{c:['#ff8a3a','#3a2a1a']}]},
  ult:{n:'Boulet rouge',t:'enemy',d:'220% de dégâts.',f:(u,t)=>hit(u,t,2.2),a:['meteor',{c:['#ff6a2a','#ffd040']}]},
  passive:{n:'Canon pointé',d:'Pointe son canon sur ton dragon le plus fort (un tour sans attaquer), puis tire au tour suivant : 40% de ses PV max (moitié avec DÉF+). Un dragon qui PROVOQUE prend le boulet à sa place. Abattu avant, le canon se tait.'}},
 {id:'ct_croco',glb:'crocodile',prise:'la gueule',libere:'le crocodile',name:'Crocodile des palétuviers',role:'Gueule des mangroves',el:'nature',rar:'R',cls:'Rempart',hp:1400,atk:110,def:40,spd:92,
  look:{ctF:'crabe',c:'#4a6a3a',c2:'#a0b070',c3:'#1a2a10',size:.9},
  basic:{n:'Morsure',t:'enemy',d:'110% de dégâts.',f:(u,t)=>hit(u,t,1.1),a:['claw',{c:['#a0b070']}]},
  special:{n:'Roulade',cd:3,t:'enemy',d:'Saisit ton dragon le plus fort : ÉTREINT, il ne joue plus et perd 14% de ses PV max à chaque tour du crocodile, jusqu’à ce qu’il tombe.',f:(u,t)=>serre(u,t),a:['claw',{c:['#4a6a3a','#a0b070']}]},
  ult:{n:'Coup de queue',t:'allEnemies',d:'120% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,1.2)),a:['quake',{c:['#a0b070']}]},
  passive:{n:'Roulade',d:'Tous les 3 tours, il saisit ton dragon le plus fort (ÉTREINT) jusqu’à ce qu’on l’abatte.'}},
 {id:'ct_corsaire',glb:'corsaire_corail',name:'Corsaire de corail',role:'Mutant des récifs',el:'eau',rar:'E',cls:'Combattant',hp:1240,atk:118,def:46,spd:108,
  look:{k:'human',hat:'band',wp:'sword',skin:'#7ab0a8',c:'#487e88',c2:'#e84855',c3:'#2ceaa3',eye:'#2ceaa3',size:1.08,thick:1.05},
  basic:{n:'Sabre de nacre',t:'enemy',d:'100% de dégâts.',f:(u,t)=>hit(u,t,1),a:['claw',{c:['#2ceaa3','#d8f4ff']}]},
  special:{n:'Récif tranchant',cd:3,t:'enemy',d:'135% de dégâts et DÉF− (2 tours).',f:(u,t)=>{if(hit(u,t,1.35).ok&&!t.dead)addEff(t,'defDown',2)},a:['bolt',{c:['#e84855','#2ceaa3']}]},
  ult:{n:'Marée de corail',t:'allEnemies',d:'145% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,1.45)),a:['wave',{c:['#2ceaa3','#e84855']}]},
  passive:{n:'Peau de corail',d:'Sous 50% de ses PV, le corail le recouvre : PROTECTION de 20% (une fois).'},
  onTurn:u=>{if(!u.dead&&!u.ctCor&&u.hp<u.max*.5){u.ctCor=1;shield(u,REG.corail);pop(u,'CORAIL','buff')}}},
 {id:'ct_amiral',glb:'corsaire_corail',name:'L’Amiral Corail',role:'Maître des épaves',el:'eau',rar:'L',cls:'Meneur',hp:2000,atk:124,def:52,spd:94,stunImmune:1,fatalImmune:1,noExec:1,
  look:{k:'human',hat:'hat',wp:'sword',skin:'#7ab0a8',c:'#2a5a68',c2:'#e84855',c3:'#2ceaa3',eye:'#2ceaa3',size:1.3,thick:1.25},
  basic:{n:'Sabre de corail',t:'enemy',d:'110% de dégâts.',f:(u,t)=>hit(u,t,1.1),a:['claw',{c:['#2ceaa3','#ffffff']}]},
  special:{n:'Ordre d’abordage',cd:3,t:'enemy',d:'150% de dégâts et DÉF− (2 tours).',f:(u,t)=>{if(hit(u,t,1.5).ok&&!t.dead)addEff(t,'defDown',2)},a:['charge',{c:['#e84855','#2ceaa3']}]},
  ult:{n:'Ouragan de corail',t:'allEnemies',d:'160% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,1.6)),a:['wave',{c:['#2ceaa3','#e84855','#ffffff']}]},
  passive:{n:'Bordée',d:'Dès son 2e tour, puis tous les 3 de ses tours, il ordonne une bordée : au tour suivant, chaque canonnier vivant tire sur toute ton équipe (10% des PV max chacun, moitié avec DÉF+). Sans canonnier, les canons se taisent. Sous 50%, deux canonniers remontent à l’abordage. Insensible à l’étourdissement et aux coups fatals.'}},
 {id:'ct_abyssale',glb:'meduse_abyssale',name:'Méduse abyssale',role:'Lueur des profondeurs',el:'eau',rar:'E',cls:'Soutien',hp:1000,atk:112,def:30,spd:120,
  look:{ctF:'meduse',c:'#4cc9f0',c2:'#f72585',size:1},
  basic:{n:'Filament électrique',t:'enemy',d:'95% de dégâts.',f:(u,t)=>hit(u,t,.95),a:['bolt',{c:['#4cc9f0','#f72585']}]},
  special:{n:'Décharge abyssale',cd:3,t:'enemy',d:'125% de dégâts et −25% de jauge.',f:(u,t)=>{if(hit(u,t,1.25).ok)tmv(t,-25)},a:['bolt',{c:['#f72585','#4cc9f0']}]},
  ult:{n:'Tempête bioluminescente',t:'allEnemies',d:'130% de dégâts à tous et ATQ− (2 tours).',f:u=>foes(u).forEach(x=>{if(hit(u,x,1.3).ok&&!x.dead)addEff(x,'offDown',2)}),a:['storm',{c:['#4cc9f0','#b5179e']}]},
  passive:{n:'Halo',d:'À chacun de ses tours, ses alliés retrouvent une protection de 10% de leurs PV max. Quand la dernière méduse abyssale tombe, le halo s’éteint : toutes leurs protections disparaissent.'}},
 {id:'ct_sorciere',name:'Sorcière des marées',role:'Voix de la fosse',el:'eau',rar:'E',cls:'Soutien',hp:940,atk:100,def:28,spd:110,
  look:{k:'human',hat:'hood',wp:'staff',skin:'#7aa0b0',c:'#1a4a5a',c2:'#0a2a3a',c3:'#6af0e0',eye:'#6af0e0',size:.98,thick:.85,ctChev:1},
  basic:{n:'Sel noir',t:'enemy',d:'95% de dégâts.',f:(u,t)=>hit(u,t,.95),a:['wave',{c:['#6af0e0','#1a4a5a']}]},
  special:{n:'Écume',cd:3,t:'allAllies',d:'Soigne tous ses alliés de 10%.',f:u=>allies(u).forEach(a=>heal(a,.1)),a:['bloom',{c:['#6af0e0','#ffffff']}]},
  ult:{n:'Lame de fond',t:'allEnemies',d:'130% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,1.3)),a:['wave',{c:['#1a4a8a','#6af0e0']}]},
  passive:{n:'Vague de fond',d:'La marée monte d’un cran à chacun de ses tours ; à 4, la vague de fond frappe toute ton équipe (26% des PV max, moitié avec DÉF+, −25% de jauge). Abattue, sa marée retombe.'}},
 {id:'ct_reine',glb:'meduse_abyssale',name:'Ombrelle, la reine des abysses',role:'Maîtresse de la fosse',el:'eau',rar:'L',cls:'Contrôle',hp:2100,atk:126,def:52,spd:100,stunImmune:1,fatalImmune:1,noExec:1,
  look:{ctF:'meduse',c:'#7209b7',c2:'#4cc9f0',size:1.4},
  basic:{n:'Filament royal',t:'enemy',d:'100% de dégâts et −10% de jauge.',f:(u,t)=>{if(hit(u,t,1).ok)tmv(t,-10,true)},a:['bolt',{c:['#4cc9f0','#7209b7']}]},
  special:{n:'Ombre électrique',cd:3,t:'enemy',d:'130% de dégâts et ATQ− (2 tours).',f:(u,t)=>{if(hit(u,t,1.3).ok&&!t.dead)addEff(t,'offDown',2)},a:['bolt',{c:['#f72585','#7209b7']}]},
  ult:{n:'Nuit bioluminescente',t:'allEnemies',d:'150% de dégâts à tous.',f:u=>foes(u).forEach(x=>hit(u,x,1.5)),a:['storm',{c:['#7209b7','#4cc9f0','#ffffff']}]},
  passive:{n:'Charge abyssale',d:'Chaque coup qu’elle reçoit lui donne 1 charge. À 10 charges (7 sous 30%), elle se décharge sur toute ton équipe (22% des PV max, moitié avec DÉF+, −30% de jauge). Frappe-la fort et peu souvent. Sous 60%, deux méduses abyssales viennent la protéger. Insensible à l’étourdissement et aux coups fatals.'}}
].map(t=>{t.look0=t.look;if(t.look.ctF){const L=t.look;L.wc=L.wc||L.c2;L.eye=L.eye||'#ffe040';L.c3=L.c3||L.c2;L.horn=L.horn||'fin';L.tip=L.tip||'fin';L.spk=L.spk||'fin'}return Object.assign(t,MORT,{x:1,npc:1})});
/* ajoute au jeu les ennemis des étages 2 et 3 : avec le modèle 3D de l'ennemi d'origine dès qu'il existe dans le jeu
   (le Corsaire de corail et la Méduse abyssale sont déclarés par ennemis_nouveaux.js APRÈS Cote.init : d'où ce rattrapage) ;
   force = au moment d'un combat, sans attendre (dessin de secours si le modèle n'existe pas) */
function tard(force){
 const R=J('R');if(!R)return;
 TPL2.forEach(t=>{if(R.find(c=>c.id===t.id))return;const o=t.glb&&R.find(c=>c.id===t.glb);if(t.glb&&!o&&!force&&!(window.BestiaireHumain&&BestiaireHumain.has(t.id)))return;t.look=window.BestiaireHumain&&BestiaireHumain.has(t.id)?t.look0:(o?o.look:t.look0);R.push(t);
  if(t.id==='ct_reine'&&!t.ctT){t.ctT=1;Object.defineProperty(t,'thorns',{configurable:true,get:()=>{const R_=ici();if(R_&&R_.r==='ombrelle'&&!J('G').over)R_.charge=(R_.charge|0)+1;return 0}})}});
 emprunte(R);
}
/* ====================== v254 : de vrais modèles 3D pour les figurines et les « dragons génériques » de la Côte ======================
   Ces ennemis empruntent le modèle 3D (.glb) d'un ennemi du jeu, par le même moyen que glb: ci-dessus : le look est partagé,
   aucun fichier nouveau, rien à changer dans index.html (c'est l'ennemi d'origine que B3ENN connaît). TEINTES les reteinte pour
   qu'on ne les confonde pas avec leur modèle, ECH règle leur taille. Le dessin d'avant reste dans look0 (secours si l'ennemi
   d'origine n'existe pas dans le jeu). Aucune règle de combat ne lit le look : points de vie, dégâts et effets sont inchangés. */
const EMPRUNT={ct_mouette:'aigle',ct_pinceroche:'hist_crabe_cuirasse',ct_noyeur:'harpon',ct_meduse:'meduse_abyssale',ct_chanteuse:'mage',
 ct_noye:'hist_noye_lanterne',ct_tete:'cobra',ct_canonnier:'forban',ct_sorciere:'sorciere'};
const ECH={ct_mouette:1.15,ct_pinceroche:.7,ct_noyeur:.95,ct_meduse:.72,ct_chanteuse:.93,ct_noye:.95,ct_tete:1.3,ct_canonnier:1.02};
/* fait à la première visite de la Côte, pas au démarrage : les portraits dessinés au démarrage gardent les couleurs d'avant */
let EMP_OK=0;
function emprunte(R){
 if(!EMP_OK)return;
 for(const id in EMPRUNT){const c=R.find(x=>x.id===id);if(!c||c.ctEmp||(window.BestiaireHumain&&BestiaireHumain.has(id)))continue;const o=R.find(x=>x.id===EMPRUNT[id]);if(!o||!o.look)continue;
  c.ctEmp=1;if(!c.look0)c.look0=c.look;c.look=o.look;
  /* buildModel retrouve la créature par son look, la première de la liste : l'ennemi d'origine doit passer avant */
  const a=R.indexOf(c);if(a<R.indexOf(o)){R.splice(a,1);R.push(c)}}
}
/* une teinte = une fonction (matière copiée, sa teinte h, sa saturation s, sa clarté l, a-t-elle une lueur) : elle ne touche qu'aux couleurs */
const TL=(y,h,s,l)=>{y.color.setHSL(h,s,l);if(y.emissive&&y.emissiveIntensity>0)y.emissive.setHSL(h,s,Math.min(.5,l*.8))};
const TEINTES={
 /* mouette : l'aigle en blanc, ailes grises, bouts d'ailes sombres ; le bec et les yeux restent */
 ct_mouette:(y,h,s,l,lu)=>{if(lu||(s>.9&&l>.3))return;y.color.set(l>.3?'#ffffff':l>.02?'#8794a1':l>.004?'#bcc6cf':'#2e343c')},
 /* pince-roche : le crabe cuirassé en brun-orangé de sable */
 ct_pinceroche:(y,h,s,l,lu)=>{if(!lu&&h<.03&&l<.1)y.color.setHSL(.065,.72,.075)},
 /* noyeur : le harponneur à peau d'écaille verte, étoffe rouge passée au vert d'algue */
 ct_noyeur:(y,h,s,l,lu)=>{if(lu)return;if(h<.1&&l>.15)y.color.setHSL(.46,.5,.11);else if(h<.03&&l>.05)y.color.setHSL(.43,.7,.035)},
 /* méduse-lanterne : la méduse abyssale en plus pâle, cœur violet */
 ct_meduse:(y,h,s,l)=>{if(h>.5&&h<.66)TL(y,.5,.85,.3);else TL(y,.76,.85,.22)},
 /* chanteuse : le mage en robe bleu de mer (le cristal garde sa lueur violette) */
 ct_chanteuse:(y,h,s,l,lu)=>{if(!lu&&h>.6&&h<.8&&l>.0005)y.color.setHSL(.53,.7,Math.max(.03,l*8))},
 /* noyé : le porte-lanterne en plus pâle, pour qu'il se lise sur le sable */
 ct_noye:(y,h,s,l,lu)=>{if(lu)return;if(h>.4&&h<.5&&l<.004)y.color.setHSL(.42,.4,.035);else if(h>.5&&l<.002)y.color.setHSL(.56,.45,.009)},
 /* tête de Vasemère : le cobra en vert de vase, œil jaune */
 ct_tete:(y,h,s,l,lu)=>{if(lu)TL(y,.16,1,.5);else if(s<.1&&l>.9)y.color.setHSL(.27,.55,.2)},
 /* canonnier : le forban en manteau bleu nuit */
 ct_canonnier:(y,h,s,l,lu)=>{if(!lu&&h<.03&&l<.05)y.color.setHSL(.61,.6,.022)},
 /* sorcière des marées : la sorcière des marais en bleu, peau pâle, lanterne turquoise */
 ct_sorciere:(y,h,s,l,lu)=>{if(lu)TL(y,.5,1,.42);else if(l>.05)y.color.setHSL(.55,.3,.13);else y.color.setHSL(.61,.6,.028)}
};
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
  regle:{n:'Harpon',d:'Un noyeur harponne un dragon (DÉF−, −30% de jauge) : pendant 2 tours, tous les noyeurs le visent.'},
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
  regle:{n:'Vasemère, l’hydre des salines',d:`Tant que 2 têtes vivent, le corps prend −70%. Une tête tranchée repousse ${REG.b2.repousse} tours plus tard, sauf si un dragon de FEU l’achève. Marée de vase tous les ${REG.b2.vase} tours (ATQ−). Sous ${REG.b2.p2*100}% elle se soigne par tête vivante.`},
  v:[[TE,VA,TE,TE]],conseil:''},
 {id:'cimetiere',t:'Le cimetière des navires',txt:'Des coques éventrées, des lanternes vertes. Les noyés se relèvent, encore et encore.',
  regle:{n:'Ressac',d:'Un noyé abattu revient une fois à 50% de ses PV, sauf s’il est achevé par un dragon de FEU ou de LUMIÈRE.'},
  v:[[NO,NO,CHA,NO]],conseil:'Prends des dragons de Feu ou de Lumière pour achever les noyés : sinon tu les combats deux fois.'},
 {id:'grottes',t:'Les grottes de nacre',txt:'La marée monte dans la grotte. Quelque chose bouge sous l’eau.',amb:1,
  regle:{n:'Embuscade',d:'Ils t’attendaient : les ennemis jouent les premiers, en deux vagues (méduses et mouettes, puis noyeurs, noyé et pince-roche).'},caps:['Sous la surface','La garde de la grotte'],
  v:[[ME,MO,ME,MO],[NY,NO,PR,NY]],conseil:'Ils jouent en premier : prends des dragons qui soignent ou protègent toute l’équipe, et garde une ultime pour la 2e vague.'},
 {id:'tempete',t:'La passe des tempêtes',txt:'Le ciel noircit. Les éclairs cherchent ce qui dépasse.',
  regle:{n:'Orage',d:`Tous les ${REG.orage.cycle} tours ennemis, la foudre frappe ton dragon le plus en forme (${Math.round(REG.orage.coup*100)}% de ses PV max, moitié avec DÉF+). Le dragon visé est annoncé un tour avant.`},
  v:[[PR,NY,CHA,NY,PR]],conseil:'Donne DÉF+ ou une protection au dragon visé par la foudre, et abats la chanteuse avant qu’elle ne vide tes ultimes.'},
 {id:'abyssombre',t:'Le gouffre d’Abyssombre',txt:'La mer tourne en un gouffre noir. Des bras énormes en sortent. Au centre, dans une bulle d’eau, une dragonne de nacre.',boss:1,
  regle:{n:'Abyssombre, le kraken des Brisants',d:`Tant que 2 tentacules vivent, il prend −85%. La marée monte d’un cran à chacun de ses tours ; à ${REG.b3.maree} elle déferle (300% à tous) ; chaque tentacule tranché la fait baisser. Sous ${REG.b3.p3*100}%, il entraîne au fond un dragon resté sous ${REG.b3.gouffre*100}% de PV.`},
  v:[[TT,TT,KR,TT,TT]],conseil:''}
];
/* ---------- étage 2 : la Baie des Épaves (rangs 10 à 19) ---------- */
const FO={id:'ct_forban'},GR={id:'ct_grappin'},CA={id:'ct_canonnier'},CR={id:'ct_croco'},CO={id:'ct_corsaire'},AM={id:'ct_amiral',r:'boss',eh:REG.b4.eh},
 AB={id:'ct_abyssale'},SO={id:'ct_sorciere'},TB={id:'ct_tentacule'},MEL={id:'ct_meduse',r:'mn'},RE={id:'ct_reine',r:'boss',eh:REG.b5.eh};
const RC_CANON={n:'Canon pointé',d:`Un canonnier pointe son canon sur ton dragon le plus fort (un tour sans attaquer), puis tire au tour suivant : ${Math.round(REG.canon.coup*100)}% de ses PV max, moitié avec DÉF+. Un dragon qui PROVOQUE prend le boulet à sa place.`};
const RC_ABORD={n:'Abordage',d:`Tous les ${REG.abord.cycle} tours, le lanceur de grappin fait monter un forban à bord (${REG.abord.total} au plus). Abats-le pour couper la corde.`};
RENC.push(
 {id:'baie',t:'La baie des forbans',txt:'Des chaloupes raclent le sable. Une corde se tend entre la plage et un navire échoué.',regle:RC_ABORD,
  v:[[FO,GR,FO,MO]],conseil:'Abats le lanceur de grappin en premier : tant qu’il vit, les forbans continuent de monter à bord.'},
 {id:'fortin',t:'Le fortin aux canons',txt:'Deux pièces de bronze, pointées sur la grève. Les canonniers allument leurs mèches.',regle:RC_CANON,
  v:[[FO,CA,CO,CA]],conseil:'Quand un canon est pointé sur un dragon, abats le canonnier avant son tour, ou mets un dragon qui PROVOQUE, ou donne DÉF+ au dragon visé.'},
 {id:'mangrove',t:'La mangrove des crocodiles',txt:'L’eau est tiède et noire. Deux yeux affleurent entre les racines.',
  regle:{n:'Roulade',d:`Tous les ${REG.croco} tours, un crocodile saisit ton dragon le plus fort (ÉTREINT) : il ne joue plus et perd 14% de ses PV max à chaque tour du crocodile, jusqu’à ce que celui-ci tombe.`},
  v:[[CR,MO,CR,MO]],conseil:'Concentre-toi sur le crocodile qui tient un dragon : abattu, il le lâche. Les mouettes volent l’énergie de tes ultimes.'},
 {id:'pont',t:'Le pont des noyés',txt:'Un vieux trois-mâts couché sur le flanc. Sur le pont, des marins qui ne respirent plus chantent avec une voix de femme.',
  regle:{n:'Ressac et chant',d:'Les noyés reviennent une fois (sauf achevés par le Feu ou la Lumière) ; la chanteuse vide l’énergie de tes ultimes un tour sur deux.'},
  v:[[NO,FO,CHA,NO]],conseil:'Abats la chanteuse d’abord, puis achève les noyés avec un dragon de Feu ou de Lumière.'},
 {id:'cale',t:'La cale inondée',txt:'L’eau monte dans la cale. Des lueurs bleues dansent entre les tonneaux.',amb:1,
  regle:{n:'Embuscade',d:'Ils t’attendaient : les ennemis jouent les premiers, en deux vagues (méduses et forbans, puis crocodile, grappin et noyeur).'},caps:['La cale','Le pont inférieur'],
  v:[[ME,FO,ME,FO],[CR,GR,NY]],conseil:'Ils jouent en premier : un soigneur ou une protection de groupe aide beaucoup. Garde une ultime pour la 2e vague.'},
 {id:'abordage',t:'L’abordage',txt:'Le navire de l’Amiral s’approche. Les grappins volent, les canons grondent.',
  regle:{n:'Abordage et canon',d:'Le lanceur de grappin fait monter des forbans tous les 3 tours ; le canonnier pointe son canon sur ton dragon le plus fort puis tire au tour suivant.'},
  v:[[GR,CO,CA,FO]],conseil:'Le canonnier et le grappin d’abord : ce sont eux qui font durer et qui font mal.'},
 {id:'passe',t:'La passe aux harpons',txt:'Un chenal étroit entre deux épaves. Des harpons sifflent depuis les bastingages.',
  regle:{n:'Harpon et canon',d:'Les noyeurs harponnent un dragon (tous le visent pendant 2 tours) ; le canonnier pointe son canon sur ton dragon le plus fort.'},
  v:[[NY,CA,NY,CO]],conseil:'Abats le canonnier en premier, puis protège le dragon harponné.'},
 {id:'sirenes',t:'Le récif des sirènes',txt:'Sur le récif, deux voix se répondent. L’air vibre ; tes dragons ont du mal à se concentrer.',
  regle:{n:'Double chant',d:'Deux chanteuses vident l’énergie de tes ultimes ; chaque méduse qui meurt étourdit celui qui l’achève.'},
  v:[[CHA,CO,ME,CHA,ME]],conseil:'Abats les chanteuses avec des attaques ciblées, et garde les méduses pour la fin (ou achève-les en zone).'},
 {id:'batterie',t:'La batterie de l’Amiral',txt:'Sur la falaise, une rangée de canons garde l’entrée du port. Un crabe énorme dort sur les boulets.',
  regle:{n:'La batterie',d:'Deux canonniers pointent leurs canons tour à tour ; le lanceur de grappin fait monter des forbans ; le pince-roche refait sa carapace.'},
  v:[[CA,GR,PR,CA]],conseil:'Un canonnier après l’autre, puis le grappin. Le pince-roche à la fin : il ne frappe pas fort.'},
 {id:'amiral',t:'Le vaisseau-amiral',txt:'Le vaisseau de l’Amiral Corail s’est échoué sur le récif. Sur le pont, le corail pousse à travers les planches.',boss:1,
  regle:{n:'L’Amiral Corail',d:`Dès son 2e tour, puis tous les ${REG.b4.cycle} tours, il ordonne une bordée : au tour suivant, chaque canonnier vivant tire sur toute ton équipe (${Math.round(REG.b4.coup*100)}% des PV max chacun). Sans canonnier, les canons se taisent. Sous ${REG.b4.p2*100}%, deux canonniers remontent à l’abordage.`},
  v:[[CA,AM,CA,FO]],conseil:''},
/* ---------- étage 3 : la Fosse des Tempêtes (rangs 20 à 29) ---------- */
 {id:'descente',t:'La descente',txt:'Le récif plonge d’un coup. Dans l’eau sombre, des ombrelles de lumière montent vers toi.',
  regle:{n:'Halo',d:`À chacun de ses tours, une méduse abyssale rend à ses alliés une protection de ${Math.round(REG.halo*100)}% de leurs PV max. Quand la dernière tombe, le halo s’éteint : toutes leurs protections disparaissent.`},
  v:[[AB,NY,AB,NY]],conseil:'Abats les méduses abyssales d’abord : tant qu’elles vivent, leurs alliés se protègent à chaque tour.'},
 {id:'nacre',t:'Le jardin de nacre',txt:'Des coquillages grands comme des maisons. Une femme en capuche lève les bras : la mer lui obéit.',
  regle:{n:'Vague de fond',d:`La marée monte d’un cran à chacun des tours de la sorcière ; à ${REG.vague.max}, la vague de fond frappe toute ton équipe (${Math.round(REG.vague.coup*100)}% des PV max, −${REG.vague.jauge}% de jauge). Abats la sorcière et sa marée retombe.`},
  v:[[CO,SO,CO,ME]],conseil:'Abats la sorcière avant que sa marée arrive à 4, ou donne DÉF+ à toute l’équipe juste avant la vague.'},
 {id:'bras',t:'Les bras de la fosse',txt:'Des tentacules sortent du sable, cherchent à l’aveugle. Au-dessus, une méduse brille.',
  regle:{n:'Étreinte et halo',d:'Les tentacules saisissent ton dragon le plus fort (ÉTREINT) ; la méduse abyssale leur rend une protection à chacun de ses tours.'},
  v:[[TB,AB,TB,CHA]],conseil:'La méduse abyssale d’abord (sinon les tentacules se protègent), puis le tentacule qui tient un dragon.'},
 {id:'englouti',t:'Le cimetière englouti',txt:'Des épaves posées au fond, et des noyés qui marchent dessus comme sur une route.',
  regle:{n:'Ressac et marée',d:'Les noyés reviennent une fois (sauf achevés par le Feu ou la Lumière) ; la sorcière fait monter la marée jusqu’à la vague de fond.'},
  v:[[NO,SO,NO,AB]],conseil:'La sorcière et la méduse d’abord ; achève les noyés avec le Feu ou la Lumière.'},
 {id:'cyclone',t:'L’œil du cyclone',txt:'Le vent tourne en rond. Au centre, le calme… et la foudre qui tombe au hasard.',orage:1,
  regle:{n:'Orage et marée',d:`Tous les ${REG.orage.cycle} tours ennemis, la foudre frappe ton dragon le plus en forme (annoncé un tour avant) ; la sorcière fait monter la marée.`},
  v:[[NY,SO,NY,PR]],conseil:'DÉF+ ou protection sur le dragon visé par la foudre ; abats la sorcière avant sa vague.'},
 {id:'electrique',t:'Le récif électrique',txt:'L’eau grésille. Chaque méduse est une petite lanterne pleine de foudre.',
  regle:{n:'Décharge et halo',d:'Chaque méduse-lanterne qui meurt étourdit celui qui l’achève et blesse ton équipe ; la méduse abyssale protège les autres.'},
  v:[[ME,ME,AB,ME,ME]],conseil:'La méduse abyssale d’abord, puis les lanternes avec des attaques de zone.'},
 {id:'galeres',t:'Les galères englouties',txt:'Des rameurs morts depuis cent ans tirent encore sur les rames. Ils t’ont vu venir.',amb:1,
  regle:{n:'Embuscade',d:'Ils jouent les premiers, en deux vagues (corsaires, forbans et grappin, puis méduse abyssale, sorcière et crocodile).'},caps:['Les galères','Le fond de la fosse'],
  v:[[FO,CO,FO,GR],[AB,SO,CR]],conseil:'Garde une ultime pour la 2e vague : la méduse et la sorcière arrivent ensemble.'},
 {id:'choeur',t:'Le chœur des abysses',txt:'Deux chanteuses, deux méduses. La fosse entière semble chanter.',
  regle:{n:'Chant et halo',d:'Les chanteuses vident l’énergie de tes ultimes ; les méduses abyssales protègent tout le monde à chacun de leurs tours.'},
  v:[[CHA,AB,CHA,AB]],conseil:'Méduses abyssales et chanteuses : attaques ciblées, une à la fois.'},
 {id:'seuil',t:'Le seuil de la reine',txt:'L’orage éclaire une arche de nacre. Derrière, une lumière violette bat comme un cœur.',orage:1,
  regle:{n:'La garde de la reine',d:'La foudre tombe tous les 3 tours ennemis ; la sorcière fait monter la marée ; les tentacules saisissent ; la méduse abyssale protège.'},
  v:[[SO,TB,AB,TB]],conseil:'Sorcière et méduse d’abord, puis les tentacules. Garde DÉF+ pour la foudre.'},
 {id:'ombrelle',t:'Le trône d’Ombrelle',txt:'Au fond de la fosse, une méduse immense ouvre son ombrelle. Chaque éclair l’illumine… et la nourrit.',boss:1,
  regle:{n:'Ombrelle, la reine des abysses',d:`Chaque coup qu’elle reçoit lui donne 1 charge ; à ${REG.b5.max}, elle se décharge sur toute ton équipe (${Math.round(REG.b5.coup*100)}% des PV max). Frappe-la fort et peu souvent. Ses méduses-lanternes la soignent (15 % de ses PV) : abats-les tôt. Sous ${REG.b5.p2*100}%, deux méduses abyssales viennent la protéger ; sous ${REG.b5.p3*100}%, elle se charge plus vite (${REG.b5.max3}).`},
  v:[[MEL,RE,MEL]],conseil:''}
);
const GLB_BOSS=/carapax|vasemere|kraken|amiral|reine/;

/* ====================== progression, niveaux ====================== */
const prog=()=>{const SV=J('SV');if(!SV.cote||typeof SV.cote!=='object')SV.cote={n:0,v:0,d:0,fin:0};return SV.cote};
const lire=()=>{const SV=J('SV'),c=(SV&&SV.cote)||{};return{n:Math.max(0,Math.min(NR,c.n|0)),fin:c.fin|0}};
const ouvert=()=>{const SV=J('SV'),c=SV&&SV.cav;return!!(c&&(c.n|0)>=(c.e===2?REG.ouvre:8))};   // c.e===2 : Caverne à 30 rencontres (caverne.js convertit les anciennes sauvegardes)
const niv=i=>i<NE?Math.max(REG.nivMin,Math.min(REG.nivMax,O().nivBase()+REG.dec[i])):(ET(i)===1?REG.niv2:REG.niv3)[LO(i)];
/* étage k ouvert : le boss de l'étage précédent est battu */
const etOuvert=k=>k<=0||lire().n>=k*NE;
const recom=(i,L,first)=>i<NE?REG.rec(i,L,first):REG.rec2(i,L,first);
function xdef(i){
 if(i>=NE)return xdef2(i);
 const e=RENC[i],L=niv(i);let k=0;
 const mk=s=>{const du=REG.dur[i]||1,x={id:s.id,l:L,k:++k,hx:REG.pv*du*(REG.hx[s.id]||1),ax:REG.atq*du*(REG.ax[s.id]||1)};if(s.r==='mn')x.mn=1;if(s.r==='ch')x.ch=1;if(s.r==='boss'){x.boss=true;x.eh=s.eh}return x};
 return{i,id:e.id,t:e.t,txt:e.txt,regle:e.regle,L,waves:e.v.map(w=>w.map(mk)),caps:e.caps||e.v.map(()=>e.t),amb:!!e.amb,quote:'',boss:!!e.boss};
}
/* étages 2 et 3 : niveau fixe, multiplicateurs de l'étage, VIT et DÉF ajoutées comme un équipement */
function xdef2(i){
 tard(1);const e=RENC[i],L=niv(i),et=ET(i),z=REG.etage[et],du=(et===1?REG.dur2:REG.dur3)[LO(i)]||1,fo=[REG.pv*z.pv*du,REG.atq*z.atq*du,z.g.spd|0,z.g.def|0];let k=0;
 const mk=s=>{const x={id:s.id,l:L,k:++k,hx:fo[0]*(REG.hx[s.id]||1),ax:fo[1]*(REG.ax[s.id]||1),g:{atk:0,hp:0,spd:fo[2],def:fo[3]}};if(s.r==='mn')x.mn=1;if(s.r==='ch')x.ch=1;if(s.r==='boss'){x.boss=true;x.eh=s.eh}return x};
 return{i,id:e.id,t:e.t,txt:e.txt,regle:e.regle,L,fo,et,waves:e.v.map(w=>w.map(mk)),caps:e.caps||e.v.map(()=>e.t),amb:!!e.amb,quote:'',boss:!!e.boss};
}
/* un renfort des étages 2 et 3 (forban du grappin, canonniers de l'Amiral, méduses d'Ombrelle) : mêmes multiplicateurs que la rencontre */
function renfort(id,tm0){
 const G=J('G');if(!G||G.over||!G.ct)return null;const sl=O().placeLibre();if(sl==null)return null;
 const fo=(G.xd&&G.xd.fo)||[REG.pv,REG.atq,0,0],x={id,l:G.ct.L,k:900+(++G.ct.nk),hx:fo[0]*(REG.hx[id]||1),ax:fo[1]*(REG.ax[id]||1)};if(fo[2]||fo[3])x.g={atk:0,hp:0,spd:fo[2],def:fo[3]};
 const u=F('mkUnit')(x,1,sl);u.tm=tm0==null?30:tm0;G.units.push(u);G.ct.renforts=(G.ct.renforts|0)+1;
 if(V_()){u.m=F('buildChar')(u);habille(u.m,u.tpl.look,u.tpl.id);F('waveIntro')([u])}
 pop(u,'RENFORT','info');return u;
}
const sousT=i=>i<NE?'La Côte · rencontre '+(i+1)+' / '+NE:`La Côte · étage ${ET(i)+1} · ${RENC[i].boss?'boss':'rencontre '+(LO(i)+1)+' / '+NE}`;
function combat(i){
 const SV=J('SV'),c=lire();if(!ouvert()||!(i>=0&&i<NR)||i>c.n)return;
 const team=O().equipe().map(id=>({id,l:SV.owned[id].l,s:SV.owned[id].s,g:F('gearB')(id)}));if(!team.length)return;
 const d=xdef(i);ST.pend=null;O().E.ch=2;
 if(F('beginBattle')('solo',[team,d.waves[0]],'caverne',['Toi','La Côte'],{kind:'cav',cavC:2,cavI:i,waves:d.waves,wave:0,stage:0,xd:d,envv:[0,1,5][ET(i)]|0})===false)return;
 const G=J('G');if(d.amb)G.units.forEach(u=>{if(u.team)u.tm=60});
 G.log=[V_()&&!F('SHORT')()?`<b>${d.t}</b>`:`<b>${d.t}</b> — <b>${d.regle.n}</b> : ${d.regle.d}`];
 if(V_()){const g=G;setTimeout(()=>{if(J('G')===g&&!d.boss)F('banner')(d.t,1,sousT(i))},500);setTimeout(()=>{if(J('G')===g&&!g.over&&!d.boss)F('banner')(d.regle.n,1,'Règle de la rencontre')},2600)}
 F('render')();
}
/* état d'un combat, places des geôliers, entrée en scène */
const BPL={carapax:{ct_carapax:8,ct_pince:[0,2]},vasemere:{ct_vasemere:5,ct_tete:[0,1,2]},abyssombre:{ct_kraken:8,ct_tentacule:[0,1,3,4]},
 amiral:{ct_amiral:5,ct_canonnier:[0,2],ct_forban:[1]},ombrelle:{ct_reine:5,ct_meduse:[0,2]}};
function depart(G){
 const d=G.xd;ANIMS.length=0;
 G.ct={i:G.cavI,r:d.id,L:d.L,ph:1,nk:0,maree:0,orage:0,coq:0,rage:0,vq:0,coups:0,raz:0,gouffres:0,prises:0,repousses:0};
 G.cav=G.ct;   // les essais et l'écran de gains lisent G.cav.i
 if(G.cavI>=NE){Object.assign(G.ct,{charge:0,bordee:0,dech:0,bordees:0,tirs:0,vagues:0,abords:0,halos:0,renforts:0});let n=0;
  G.units.forEach(u=>{if(u.team!==1)return;if(u.tpl.id==='ct_canonnier')u.ctCd=n++%2;if(u.tpl.id==='ct_croco')u.sc=1.1})}
 const pl=BPL[d.id];
 if(pl){const tk={};G.units.forEach(u=>{if(u.team!==1)return;const p=pl[u.tpl.id];if(p==null)return;if(Array.isArray(p)){tk[u.tpl.id]=(tk[u.tpl.id]|0);u.slot=p[tk[u.tpl.id]++]??u.slot}else u.slot=p});
  G.units.forEach(u=>{if(u.team!==1)return;if(u.boss)u.sc=u.tpl.id==='ct_kraken'?1.35:u.tpl.id==='ct_reine'?2:u.tpl.id==='ct_carapax'?1.6:1.8;if(u.tpl.id==='ct_tentacule')u.sc=1.15;if(u.tpl.id==='ct_pince')u.sc=1.3;if(u.tpl.id==='ct_tete')u.sc=1.25;if(u.tpl.id==='ct_meduse'&&d.id==='ombrelle')u.sc=1.15});
  if(V_()){const g=G,b=G.units.find(x=>x.boss);setTimeout(()=>entreeBoss(g,b,d),350);if(BOSS2[d.id])G.ct.intro=-1}}
}
const BOSS2={amiral:['#2ceaa3','Boss de la Baie des Épaves','Bordée · abats les canonniers'],ombrelle:['#c88aff','Boss de la Fosse des Tempêtes','Chaque coup la charge · à '+REG.b5.max+', décharge sur ton équipe']};
function entreeBoss(g,b,d){
 if(J('G')!==g||!b||!b.m){if(g.ct)g.ct.intro=0;return}
 if(BOSS2[d.id]){const z=BOSS2[d.id],m=b.m,s0=m.outer.scale.x;m.outer.scale.setScalar(s0*.25);
  F('tw')(1300,p=>m.outer.scale.setScalar(s0*(.25+.75*p)),F('easeOut')||(p=>p));F('shake')(900);F('flash')('#ffffff66');F('sfx')('ult');
  try{F('burstAt')(F('wp')(b,1.2),z[0],40,2.2);F('ringFx')(F('upos')(b),'#ffffff',9,1100)}catch(e){}
  F('banner')(b.tpl.name.split(',')[0],1,b.tpl.role+' · '+z[1]);if(g.ct&&g.ct.intro)g.ct.intro=Date.now()+4500;
  setTimeout(()=>{if(J('G')===g&&!g.over){F('banner')(d.regle.n,1,z[2]);if(g.ct&&g.ct.intro)g.ct.intro=Date.now()+1500}},2600);return}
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
 const pz=u.tpl.prise||(u.tpl.id==='ct_pince'?'la pince':'le tentacule');
 log(`${Nn(u)} saisit <b>${Nn(v)}</b> : il ne joue plus tant que ${pz} tient bon.`);
 if(V_())F('banner')('Étreinte',1,u.tpl.prise?`${v.tpl.name} est saisi · abats ${u.tpl.libere||'ce qui le tient'} pour le libérer`:`${v.tpl.name} est saisi · tranche ${pz} pour le libérer`);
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
 /* étages 2 et 3 */
 if(id==='ct_canonnier'&&t.ctVise){t.ctVise=null;log(`${Nn(t)} tombe : <b>son canon se tait</b>.`);pop(t,'CANON MUET','info')}
 if(id==='ct_grappin'){log(`${Nn(t)} tombe : <b>la corde est coupée</b>, plus personne ne monte à bord.`)}
 if(id==='ct_sorciere'&&t.ctMar){t.ctMar=0;log(`${Nn(t)} tombe : <b>sa marée retombe</b>.`)}
 if(id==='ct_abyssale'&&!G.units.some(x=>x.team===1&&!x.dead&&x!==t&&x.tpl.id==='ct_abyssale')){let n=0;
  G.units.forEach(x=>{if(x.team===1&&!x.dead&&x.sh>0){x.sh=0;n++;pop(x,'HALO ÉTEINT','debuff')}});
  log(`<b>Le halo s’éteint</b>${n?` : ${n} protection${n>1?'s':''} disparai${n>1?'ssent':'t'}`:''}.`);if(V_())F('banner')('Le halo s’éteint',1,'Leurs protections disparaissent')}
}
/* une partie repousse à sa place */
function repousse(x){
 const G=J('G');if(!G||G.over)return null;const sl=x.slot;const k=G.units.indexOf(x);if(k<0)return null;
 if(x.m)F('rm')(x.m.outer);G.units.splice(k,1);
 const s={id:x.tpl.id,l:G.ct.L,k:900+(++G.ct.nk),hx:REG.pv,ax:REG.atq,ch:1};const u=F('mkUnit')(s,1,sl);u.tm=20;u.sc=x.sc;G.units.push(u);G.ct.repousses++;
 if(V_()){u.m=F('buildChar')(u);habille(u.m,u.tpl.look,u.tpl.id);F('waveIntro')([u])}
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
 if(R.r==='amiral'&&R.ph===1&&u.hp<u.max*REG.b4.p2){R.ph=2;ch=1;u.atk*=REG.b4.fureur;let n=0;['ct_canonnier','ct_canonnier'].forEach(id=>{if(renfort(id,40))n++});
  log(`<b>Phase 2</b> — « À l’abordage ! » ${n?`${n} canonnier${n>1?'s':''} remonte${n>1?'nt':''} sur le pont.`:'Mais plus personne ne répond.'}`);if(V)phB(G,R,'À l’abordage !','Phase 2 · des canonniers remontent sur le pont');F('sfx')('debuff')}
 if(R.r==='ombrelle'){const Bb=REG.b5;
  if(R.ph===1&&u.hp<u.max*Bb.p2){R.ph=2;ch=1;let n=0;['ct_abyssale','ct_abyssale'].forEach(id=>{if(renfort(id,40))n++});log(`<b>Phase 2</b> — Les lanternes des abysses s’allument : ${n} méduse${n>1?'s':''} abyssale${n>1?'s':''} vien${n>1?'nent':'t'} la protéger.`);if(V)phB(G,R,'Les lanternes s’allument','Phase 2 · abats les méduses abyssales (halo)');F('sfx')('debuff')}
  if(R.ph===2&&u.hp<u.max*Bb.p3){R.ph=3;ch=1;u.atk*=Bb.fureur;log(`<b>Phase 3</b> — Ombrelle s’embrase : elle se décharge à ${Bb.max3} charges.`);if(V)phB(G,R,'La reine s’embrase',`Phase 3 · décharge à ${Bb.max3} charges`)}}
 if(ch)F('render')();
}
/* changement de phase des 2 boss des étages 2-3 : la bannière attend un peu et retire le nom d'attaque encore affiché (pas deux grands textes l'un sur l'autre) et personne ne joue pendant qu'elle s'affiche (même attente que la présentation, voir ia) */
function phB(G,R,a,b){R.intro=Date.now()+REG.phase[1];setTimeout(()=>{if(J('G')!==G||G.over)return;document.querySelectorAll('#fx .cast').forEach(x=>x.remove());F('banner')(a,1,b)},REG.phase[0])}
const ratio=vs=>vs.slice().sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
const fort=vs=>vs.slice().sort((a,b)=>b.hp/b.max-a.hp/a.max)[0];
function ia(u){
 const G=J('G'),R=ici();if(!R||G.over)return false;
 if(R.intro){const n=Date.now();if(R.intro<0&&!R.introT)R.introT=n+REG.intro;const r=(R.intro<0?R.introT:R.intro)-n;   // boss des étages 2-3 : personne ne joue avant la fin de sa présentation (-1 = pas encore commencée : le chargement des modèles peut la retarder)
  if(r>0&&V_()){setTimeout(()=>{if(J('G')===G&&!G.over&&G.active===u)F('aiTurn')(u)},R.intro<0?Math.min(r,250):r);return true}R.intro=0}
 if(u.team===0){const E=O().E;return E.iaJoueur?!!E.iaJoueur(u,{J,F,G}):false}
 veille();ressac();if(u.dead)return false;
 const id=u.tpl.id,use=(k,t)=>{F('use')(k,t);return true},vs=F('targets')(u,'basic');if(!vs.length)return false;
 /* la passe des tempêtes : la foudre */
 if(R.r==='tempete'||(RENC[R.i]&&RENC[R.i].orage)){R.orage++;const c=REG.orage.cycle;
  if(R.orage%c===0){let t=R.foudre&&!R.foudre.dead?R.foudre:fort(G.units.filter(x=>x.team===0&&!x.dead));R.foudre=null;
   if(t){dmg(t,Math.max(1,Math.round(t.max*REG.orage.coup*(has(t,'defUp')?.5:1))),false,'foudre');log(`<b>La foudre</b> frappe ${Nn(t)} !`);if(V_()){F('flash')('#ffffffaa');F('shake')(500);try{F('burstAt')(F('wp')(t,1.5),'#ffffff',24,1.4)}catch(e){}}}}
  else if(R.orage%c===c-1){R.foudre=fort(G.units.filter(x=>x.team===0&&!x.dead));if(R.foudre){log(`Le ciel gronde au-dessus de <b>${Nn(R.foudre)}</b> : la foudre tombe au prochain tour ennemi.`);if(V_())F('banner')('L’orage gronde',1,`${R.foudre.tpl.name} sera frappé · DÉF+ ou protection`)}}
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
 return ia2(u,G,R,id,use,vs);
}
/* ---------- étages 2 et 3 ---------- */
const vivants=G=>G.units.filter(x=>x.team===0&&!x.dead);
const frappe=(x,p)=>Math.max(1,Math.round(x.max*p*(has(x,'defUp')?.5:1)));
function std(u,vs,use){if(u.en>=100)return use('ult',ratio(vs));if(u.cd===0)return use('special',u.tpl.special.t==='enemy'?fort(vs):u.tpl.special.t==='self'?u:vs[0]);return use('basic',ratio(vs))}
function ia2(u,G,R,id,use,vs){
 const V=V_();
 if(id==='ct_forban'||id==='ct_corsaire')return std(u,vs,use);
 if(id==='ct_croco'){u.ctT=(u.ctT|0)+1;
  if(u.ctTient){const v=u.ctTient;if(v.dead||v.ctTenu!==u){u.ctTient=null}else{dmg(v,Math.max(1,Math.round(v.max*REG.serre)),false,'étreinte');if(!v.dead)addEff(v,'stun',2);annonce(u,'SERRE','','');log(`${Nn(u)} serre ${Nn(v)} entre ses mâchoires.`);return true}}
  const occupe=G.units.some(x=>x.team===1&&!x.dead&&x!==u&&x.ctTient);
  if(u.ctT%REG.croco===(u.slot%2?2:1)&&!occupe&&vs.some(x=>!x.ctTenu)){u.cd=0;return use('special',vs[0])}
  if(u.en>=100)return use('ult',vs[0]);return use('basic',ratio(vs))}
 if(id==='ct_grappin'){u.ctAb=(u.ctAb|0)+1;
  const nb=G.units.filter(x=>x.team===1&&!x.dead).length;
  if(u.ctAb>=REG.abord.cycle&&(u.ctN|0)<REG.abord.total&&nb<REG.abord.max){const f=renfort('ct_forban',35);if(f){u.ctAb=0;u.ctN=(u.ctN|0)+1;R.abords++;log(`<b>Abordage !</b> ${Nn(u)} lance sa corde : un forban monte à bord.`);if(V)F('banner')('Abordage !',1,'Abats le lanceur de grappin pour couper la corde')}}
  return std(u,vs,use)}
 if(id==='ct_canonnier'){
  if(R.r==='amiral'){if(u.en>=100)return use('ult',ratio(vs));return use('basic',ratio(vs))}   // sur le vaisseau-amiral : il sert les bordées de l'Amiral
  if(u.ctVise){let t=u.ctVise;u.ctVise=null;const pv=vivants(G).find(x=>has(x,'taunt'));if(pv)t=pv;
   if(t&&!t.dead){R.tirs++;dmg(t,frappe(t,REG.canon.coup),false,'boulet de canon');log(`<b>BOUM !</b> Le canon de ${Nn(u)} tire sur ${Nn(t)}${pv?' (il PROVOQUE et prend le boulet)':''}.`);if(V){F('shake')(600);F('flash')('#ff8a2a55');try{F('burstAt')(F('wp')(t,1.2),'#ffb070',26,1.6)}catch(e){}}}
   u.ctCd=REG.canon.cycle-2;if(G.over)return true;annonce(u,'BOUM !','','');return true}
  if((u.ctCd|0)>0){u.ctCd--;if(u.en>=100)return use('ult',ratio(vs));if(u.cd===0)return use('special',vs[0]);return use('basic',ratio(vs))}
  const t=vivants(G).slice().sort((a,b)=>b.atk-a.atk)[0];if(!t)return false;u.ctVise=t;
  log(`${Nn(u)} pointe son canon sur <b>${Nn(t)}</b> : il tire à son prochain tour. Abats-le, PROVOQUE ou donne DÉF+ à ${Nn(t)}.`);
  annonce(u,'CANON POINTÉ','Canon pointé',`${t.tpl.name} · abats le canonnier, PROVOQUE ou DÉF+`);return true}
 if(id==='ct_abyssale'){let n=0;G.units.forEach(x=>{if(x.team!==1||x.dead)return;const v=Math.round(x.max*REG.halo);if(x.sh<v){x.sh=v;n++}});if(n){R.halos++;pop(u,'HALO','buff')}
  if(u.en>=100)return use('ult',vs[0]);if(u.cd===0)return use('special',fort(vs));return use('basic',ratio(vs))}
 if(id==='ct_sorciere'){const Vg=REG.vague;u.ctMar=(u.ctMar|0)+1;
  if(u.ctMar>=Vg.max){u.ctMar=0;R.vagues++;vivants(G).forEach(x=>{dmg(x,frappe(x,Vg.coup),false,'vague de fond');tmv(x,-Vg.jauge,true)});log('<b>Vague de fond !</b> La marée de la sorcière déferle sur ton équipe.');
   if(V){F('shake')(700);F('flash')('#3aa6e855');F('banner')('Vague de fond',1,'Abats la sorcière : sa marée retombe')}if(G.over)return true;annonce(u,'VAGUE DE FOND','','');return true}
  const w=F('weakest')(allies(u));if(u.cd===0&&w&&w.hp<w.max*.6)return use('special',u);if(u.en>=100)return use('ult',vs[0]);return use('basic',ratio(vs))}
 if(id==='ct_amiral'){u.ctT=(u.ctT|0)+1;const Bb=REG.b4;
  if(u.ctT===Bb.rage){R.rage=1;log('<b>L’Amiral s’impatiente</b> : une bordée tous les 2 tours.');if(V)F('banner')('L’Amiral s’impatiente',1,'Le combat a trop duré · bordée tous les 2 tours')}
  if(R.bordee){R.bordee=0;const n=nbV(['ct_canonnier']);R.bordees++;
   if(n){vivants(G).forEach(x=>dmg(x,frappe(x,Bb.coup*n),false,'bordée'));R.coups++;log(`<b>BORDÉE !</b> ${n} canon${n>1?'s':''} tire${n>1?'nt':''} sur toute ton équipe.`);if(V){F('shake')(900);F('flash')('#ff8a2a66')}if(G.over)return true;annonce(u,'BORDÉE','','');return true}
   log('L’Amiral ordonne la bordée… <b>mais les canons se taisent</b> : plus personne pour les servir.');pop(u,'CANONS MUETS','info')}
  else if((u.ctT+Bb.avance)%(R.rage?2:Bb.cycle)===0){R.bordee=1;const n=nbV(['ct_canonnier']);log(`L’Amiral lève son sabre : <b>bordée au prochain tour</b> (${n} canon${n>1?'s':''}). Abats les canonniers !`);pop(u,'BORDÉE AU PROCHAIN TOUR','debuff');
   if(V)F('banner')('Bordée au prochain tour',1,n?`${n} canon${n>1?'s':''} · abats les canonniers ou DÉF+`:'Plus de canonnier : les canons se tairont')}
  if(u.en>=100)return use('ult',vs[0]);if(u.cd===0)return use('special',fort(vs));return use('basic',ratio(vs))}
 if(id==='ct_reine'){u.ctT=(u.ctT|0)+1;const Bb=REG.b5,mx=R.ph>=3?Bb.max3:Bb.max;
  if(u.ctT>=Bb.rage){const p=Bb.rageDeg+Bb.rageAjout*(u.ctT-Bb.rage);R.rage=1;vivants(G).forEach(x=>dmg(x,Math.max(1,Math.round(x.max*p)),false,'la fosse se referme'));log(`<b>La fosse se referme !</b> Tes dragons perdent ${Math.round(p*100)}% de leurs PV max.`);if(V&&u.ctT===Bb.rage)F('banner')('La fosse se referme',1,'Le combat a trop duré');if(G.over)return true}
  if((R.charge|0)>=mx){R.charge=0;R.dech++;vivants(G).forEach(x=>{dmg(x,frappe(x,Bb.coup),false,'décharge abyssale');tmv(x,-Bb.jauge,true)});log('<b>DÉCHARGE ABYSSALE !</b> Ombrelle libère toute sa charge sur ton équipe.');
   if(V){F('shake')(900);F('flash')('#c88aff77');F('banner')('Décharge abyssale',1,'Chaque coup la recharge · frappe fort et peu souvent')}if(G.over)return true;annonce(u,'DÉCHARGE','','');return true}
  if(u.en>=100)return use('ult',vs[0]);if(u.cd===0)return use('special',fort(vs));return use('basic',ratio(vs))}
 return false;
}
/* repères sur les fiches de vie */
function marques(u){
 const G=J('G'),R=ici();if(!R||u.dead)return'';
 if(V_()&&u.m&&!u.m.ctDeco)habille(u.m,u.tpl.look,u.tpl.id);
 if(V_()&&u.m&&u.boss)boss3(u);
 if(!R.vq&&!G.over){R.vq=1;setTimeout(()=>{const g=J('G');if(g&&g.ct){g.ct.vq=0;veille()}},0)}
 const id=u.tpl.id,sh=F('SHORT')(),ch=(t,c,ti)=>`<span class="ef ${c} cv-m" title="${ti||''}">${t}</span>`;let h='';
 if(u.team===0){if(u.ctTenu)h+=ch('ÉTREINT','debuff cv-urg','Tranche ce qui le tient pour le libérer');if(u.ctHarp>0)h+=ch('HARPONNÉ','debuff','Tous les noyeurs le visent');if(R.foudre===u)h+=ch(sh?'FOUDRE !':'FOUDRE AU PROCHAIN TOUR','debuff cv-urg','DÉF+ ou protection : moitié des dégâts');if(R.gouffreT===u)h+=ch(sh?'GOUFFRE':`GOUFFRE · ${Math.round((u.hp+u.sh)/u.max*100)}/${REG.b3.gouffre*100}%`,'debuff cv-urg','Remonte-le au-dessus du seuil avant le prochain tour d’Abyssombre');
  if(R.i>=NE&&G.units.some(x=>x.team===1&&!x.dead&&x.ctVise===u))h+=ch(sh?'CANON !':'CANON POINTÉ SUR LUI','debuff cv-urg','Le canon est pointé sur lui : abats le canonnier, PROVOQUE ou DÉF+');return h}
 if(R.i>=NE){const m=marques2(u,G,R,id,sh,ch);if(m!=null)return m}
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
/* les 2 boss des étages 2-3 (modèles agrandis) : fiche de vie plus basse (sinon sous le haut de l'écran) ; Ombrelle teintée de violet */
function boss3(u){const m=u.m,k=REG.hk[u.tpl.id];if(k&&m.hk!==k)m.hk=k;
 /* v254 : si le modèle d'Ombrelle n'est pas encore arrivé, on réessaie à chaque image (elle restait bleue jusqu'au premier coup) */
 if(u.tpl.id==='ct_reine'&&!m.ctTeint){teinte(m);if(!m.ctTeint&&!m.ctTq){m.ctTq=1;const t0=Date.now();ANIMS.push(()=>{if(m.ctTeint||Date.now()-t0>40000)return;teinte(m)})}}}
/* teinte d'un modèle 3D : sans règle, le violet d'Ombrelle (couleurs tirées vers REG.teinte) ; avec une règle de TEINTES (v254), chaque
   matière est recolorée selon sa couleur. Rien n'est fait tant que le modèle n'est pas arrivé : on réessaie plus tard. */
function teinte(m,sp){
 if(m.ctTeint||!m.titanGlb||!m.outer||!window.THREE)return;const T=THREE,mp=new Map(),hs={h:0,s:0,l:0};let n=0;
 const cv=new T.Color(REG.teinte[0]),ce=new T.Color(REG.teinte[1]);
 const f=x=>{if(!x||!x.isMaterial)return x;if(!mp.has(x)){const y=x.clone();y.userData=Object.assign({},x.userData);
   if(sp){if(y.color){y.color.getHSL(hs);const v=x.userData&&x.userData.anc,n=v&&y.color.clone(),a=v&&y.color.fromArray(v).clone();if(v)y.color.getHSL(hs);sp(y,hs.h,hs.s,hs.l,!!(y.emissive&&y.emissiveIntensity>0));if(v&&y.color.equals(a))y.color.copy(n)}}
   else{if(y.color)y.color.lerp(cv,.6);if(y.emissive){y.emissive.lerp(ce,.7);y.emissiveIntensity=Math.max(y.emissiveIntensity||0,.7)}}
   if(x.userData&&x.userData.e&&y.emissive)y.userData.e=y.emissive.clone();mp.set(x,y)}return mp.get(x)};
 try{const bi=m.ch&&m.ch.parent;if(!bi)return;
  bi.traverse(o=>{if(o.isMesh&&o.material&&!o.userData.ct){n++;o.material=Array.isArray(o.material)?o.material.map(f):f(o.material)}});
  if(!n)return;
  m.ctTeint=1;m.mats=m.mats.map(x=>mp.get(x)||x)}catch(e){console.warn('Côte (teinte) :',e)}
}
function marques2(u,G,R,id,sh,ch){
 if(id==='ct_canonnier'){if(R.r==='amiral')return ch(sh?'BORDÉE':'BORDÉE · SERT LES CANONS','debuff','Chaque canonnier vivant ajoute un tir à la bordée de l’Amiral');
  return u.ctVise?ch(sh?'CANON !':'CANON POINTÉ · '+u.ctVise.tpl.name.split(',')[0].toUpperCase(),'debuff cv-urg','Il tire à son prochain tour : abats-le avant, PROVOQUE ou DÉF+'):ch(sh?'CANON · '+((u.ctCd|0)+1):'CANON POINTÉ DANS '+((u.ctCd|0)+1),'debuff','Il pointe son canon dans '+((u.ctCd|0)+1)+' tour'+((u.ctCd|0)+1>1?'s':'')+', puis tire au tour suivant')}
 if(id==='ct_grappin'){const k=REG.abord.cycle-(u.ctAb|0),r=REG.abord.total-(u.ctN|0);return r>0?ch(sh?'HARPON · '+k:`HARPON · ABORDAGE DANS ${k}`,k<=1?'debuff cv-urg':'debuff','Abats-le pour couper la corde'):ch('HARPON · CORDE VIDE','debuff cv-ok')}
 if(id==='ct_croco')return u.ctTient?ch(sh?'TIENT':'TIENT '+u.ctTient.tpl.name.toUpperCase(),'debuff cv-urg'):'';
 if(id==='ct_corsaire')return u.ctCor?ch(sh?'CARAPACE':'CARAPACE DE CORAIL','buff'):'';
 if(id==='ct_abyssale')return ch(sh?'LANTERNE':'LANTERNE · HALO','buff','Protège ses alliés à chacun de ses tours');
 if(id==='ct_sorciere'){const n=u.ctMar|0,M=REG.vague.max;return ch(`MARÉE ${n}/${M}`,n>=M-1?'debuff cv-urg':'debuff','À '+M+', vague de fond sur toute ton équipe')}
 if(id==='ct_amiral'){const n=nbV(['ct_canonnier']);let h='';if(R.bordee)h+=ch(sh?'BORDÉE !':`BORDÉE AU PROCHAIN TOUR · ${n} CANON${n>1?'S':''}`,'debuff cv-urg');
  else{const c=R.rage?2:REG.b4.cycle,k=c-(((u.ctT|0)+REG.b4.avance)%c);if(!sh)h+=ch(`BORDÉE DANS ${k} · ${n} CANON${n>1?'S':''}`,'debuff')}if(!n)h+=ch(sh?'BORDÉE ✕':'BORDÉE · CANONS MUETS','debuff cv-ok');return h}
 if(id==='ct_reine'){const mx=R.ph>=3?REG.b5.max3:REG.b5.max,c=R.charge|0;return ch(`DÉCHARGE ${Math.min(c,mx)}/${mx}`,c>=mx-2?'debuff cv-urg':'debuff','Chaque coup reçu la charge · à '+mx+', décharge sur ton équipe')}
 return null;
}
function conseil(G){
 const R=G.ct||{},e=RENC[R.i]||RENC[0];if(!e.boss)return e.conseil;
 if(e.id==='amiral')return R.bordees&&nbV(['ct_canonnier'])?'Abats les canonniers dès le début : chaque canonnier vivant ajoute un tir à la bordée. Quand l’Amiral annonce la bordée, DÉF+ ou une protection sur toute l’équipe.':'Abats les canonniers, puis l’Amiral. Sous 50 %, deux canonniers remontent : abats-les vite. Un soigneur de groupe aide beaucoup.';
 if(e.id==='ombrelle')return R.dech?'Chaque coup qu’elle reçoit la charge : frappe-la avec tes plus gros coups (ultimes) plutôt qu’avec beaucoup de petits, et abats d’abord les méduses abyssales qui la protègent.':'Abats les méduses-lanternes à part (attaques ciblées), puis Ombrelle avec de gros coups : chaque coup la charge, à 10 elle se décharge sur ton équipe.';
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
 const first=i>=(c.n|0),L=R.L||niv(i),r=recom(i,L,first),CH=J('CH'),rw={cav:1,cote:1,i,first,gold:r.gold,gems:r.gems,steel:r.steel,gear:window.Rangs?F('modTire')(RENC[i].boss?'coteB':'cote',first,r.tier):F('rollGear')(r.tier),chest:r.chest&&CH[r.chest]?r.chest:r.chest?'or':null};
 SV.gold+=rw.gold;SV.gems+=rw.gems;SV.steel+=rw.steel;if(rw.chest)SV.chests[rw.chest]=(SV.chests[rw.chest]|0)+1;
 const pr=BOSS[i],enAttente=pr?Economie.quota(SV,pr).reserve:0;
 if(pr){F('qct')('boss');
  if(first){if(!SV.owned[pr]){SV.owned[pr]={l:Math.max(1,Math.min(J('MAXLVL'),window.Debloc&&Debloc.plaf?Debloc.plaf():99,O().nivBase()-3)),s:0};rw.libre=pr}else{rw.eclats=10;rw.ecl=pr;F('addSh')(pr,10)}}
  else if(SV.owned[pr]&&SV.owned[pr].s<5){rw.eclats=REG.eclats;rw.ecl=pr;F('addSh')(pr,REG.eclats)}}
 else if(RENC[i].boss){F('qct')('boss');if(first)rw.prime=1}   // boss des étages 2 et 3 : la prime d'étage est comprise dans r (REG.rec2), donnée une seule fois
 if(rw.eclats)rw.reserve=Economie.quota(SV,pr).reserve-enAttente;
 c.v=(c.v|0)+1;if(first)c.n=i+1;if(first&&i===NR-1)c.fin3=1;
 G.rew=rw;F('save')();ST.pend={win:true,i,first,rew:rw};if(rw.libre){if(i===NE-1){const P=ST.pend;window.DeblocDragon?.film?.(rw.libre,{apres:1400,garde:()=>J('G')===G}).then(r=>{if(r!=='non')P.vu=1},()=>{})}else window.DeblocDragon?.prepare?.(rw.libre)}   /* v336 : son film arrive pendant l'écran de victoire */
}
const modTx=(k,f)=>{let T=null;try{T=window.Rangs&&Rangs.modtx?Rangs.modtx():null}catch(e){}const t=T&&T[k],p=t?t[f?0:1]:0;return p>=100?' · 1 module':p?` · module (${p} %)`:''};
const lootTxt=r=>r?`+${r.gold} or · +${r.gems} gemmes · +${r.steel} acier${r.chest?' · '+J('CH')[r.chest].n.toLowerCase():''}${r.gear?' · 1 module':''}${r.libre?' · '+F('byId')(r.libre).name+' libéré'+(['cendrelys','nacrelune'].includes(r.libre)?'e':''):''}${r.eclats?` · +${r.eclats} éclats de ${F('byId')(r.ecl).name}${r.reserve?' · '+r.reserve+' en réserve dans Mes dragons':''}`:''}`:'';
function finBox(){
 const G=J('G'),r=G.rew||{},i=G.ct?G.ct.i:G.cavI,e=RENC[i],curLt=F('curLt');
 if(r.lost)return`<div class="endbox t1"><h2>Défaite</h2><p><b>Conseil :</b> ${ST.pend&&ST.pend.conseil||conseil(G)}${ETAGES[ET(i)].plus?` À cet étage, vise le niveau ${ETAGES[ET(i)].conseil} avec ${ETAGES[ET(i)].plus}.`:''}</p><div class="rowb"><button class="btn big" data-x="cav:f:${i}">Réessayer</button><button class="btn ghost" data-go="cav">La Côte</button><button class="btn ghost" data-go="dragons">Mes dragons</button></div></div>`;
 const CH=J('CH'),st=[];
 if(r.libre){const d=F('byId')(r.libre);st.push(`<p class="story"><b>${d.name} est libre !</b> ${d.role} rejoint tes dragons (niveau ${J('SV').owned[r.libre].l}). Tu la trouveras dans « Mes dragons ».`.replace('la trouveras',['cendrelys','nacrelune'].includes(r.libre)?'la trouveras':'le trouveras')+'</p>')}
 if(r.eclats)st.push(`<p class="story">+${r.eclats} éclats de ${F('byId')(r.ecl).name}${r.reserve?' · '+r.reserve+' en réserve dans Mes dragons':''}.</p>`);
 if(i===NE-1&&r.first)st.push('<p class="story">Abyssombre sombre dans son gouffre. La mer se calme… et au large, une île fume sous la brume.</p>');
 if(i===2*NE-1&&r.first)st.push('<p class="story">L’Amiral Corail tombe sur son pont. Au large, l’orage tourne au-dessus d’une fosse sans fond : la Fosse des Tempêtes est ouverte.</p>');
 if(i===NR-1&&r.first)st.push('<p class="story">Ombrelle s’éteint au fond de la fosse. L’orage se tait : la Côte des Brisants est libre, et ses marins n’ont plus de geôliers à craindre.</p>');
 const nx=i<NR-1&&i!==NE-1?`<button class="btn big" data-go="cav">${r.first?'Niveau suivant':'Retour à la région'}</button>`:`<button class="btn big" data-go="cav">${r.first?'Regarder la mer':'Retour à la Côte'}</button>`;
 return`<div class="endbox t0"><h2>${e.t}</h2>${st.join('')}<div class="loot">${curLt(r.gold,'','or')}${curLt(r.gems,'gm','gemmes',.12)}${r.chest?`<div class="lt new" style="animation-delay:.2s"><span class="chest sm" style="--c:${CH[r.chest].c}"><i></i></span><span><b>${CH[r.chest].n}</b></span></div>`:''}${curLt(r.steel,'st','acier',.25)}${F('gearLt')(r.gear,.3)}</div><div class="rowb">${nx}</div></div>`;
}
function butin(h,G){const i=G.ct?G.ct.i:G.cavI,r=G.rew||{};return h.replace(/Épreuve · mission \d+/,i<NE?`La Côte des Brisants · rencontre ${i+1} / ${NE}`:`La Côte des Brisants · étage ${ET(i)+1} · ${RENC[i].boss?'boss':'rencontre '+(LO(i)+1)+' / '+NE}`).replace('<span class="bt-badge">Première réussite</span>',r.first?'<span class="bt-badge">Première victoire</span>':'')}
const etiquette=G=>{const i=G.ct?G.ct.i:G.cavI|0;if(i>=NE)return F('SHORT')()?`Côte ${ET(i)+1}-${RENC[i].boss?'★':LO(i)+1}`:`La Côte · ét. ${ET(i)+1} · ${RENC[i].boss?'boss':(LO(i)+1)+'/'+NE} · niv. ${G.xd?G.xd.L:''}`;
 return F('SHORT')()?`Côte ${i+1}/${NE}`:`La Côte · ${RENC[i].boss?'geôlier':'rencontre '+(i+1)+'/'+NE} · niv. ${G.xd?G.xd.L:''}`};

/* ====================== habillage 3D : formes sur mesure (crabe, pince, méduse, tentacule, kraken, hydre) ====================== */
const ANIMS=[];
/* v254 : taille d'un modèle emprunté (le rond au sol, la bulle et les repères suivent) */
function echelle(m,k){
 if(!k||k===1||m.ctEch||!m.fig)return;m.ctEch=k;m.fig.scale.multiplyScalar(k);m.size*=k;
 [m.bub,m.halo,m.deb].forEach(o=>{if(o)o.position.y*=k});[m.bub,m.blob].forEach(o=>{if(o)o.scale.multiplyScalar(k)});
}
/* relief de roche du jeu (Caverne), pour que les formes faites en code ne soient pas lisses */
const grain=()=>{try{O().textures();return O().TX.roc.nrm}catch(e){return null}};
/* v254 : un vrai canon de marine (fût tourné, affût de bois, quatre roues), à la place du cylindre posé sur une boîte.
   mk(couleur, options) fabrique la matière ; le canon pointe vers +z, posé au sol, long de 2 m. */
function canonMesh(T,mk){
 const g=new T.Group(),P=window.CoteAAA&&CoteAAA.pbr?CoteAAA.pbr():{},me=P.metal,wo=P.wood,V2=(a,b)=>new T.Vector2(a,b);
 const fer=mk('#33363c',Object.assign({metalness:.78,roughness:.4},me?{normalMap:me.n,roughnessMap:me.r,normalScale:V2(.6,.6)}:{})),
  bois=mk('#7a5232',Object.assign({roughness:.86},wo?{normalMap:wo.n,normalScale:V2(.8,.8)}:{})),laiton=mk('#b98a3c',{metalness:.85,roughness:.32});
 const put=(geo,mt,x,y,z,rx=0,ry=0,rz=0)=>{const o=new T.Mesh(geo,mt);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=o.receiveShadow=true;g.add(o);return o};
 const pr=[[0,-.99],[.09,-.98],[.12,-.92],[.07,-.86],[.19,-.82],[.235,-.79],[.235,-.71],[.212,-.69],[.205,-.2],[.232,-.18],[.232,-.11],[.2,-.09],[.172,.56],[.198,.58],[.198,.64],[.163,.66],[.148,.9],[.2,.93],[.208,1],[.125,1],[.115,.62]].map(p=>V2(p[0],p[1]));
 put(new T.LatheGeometry(pr,20),fer,0,.78,.1,Math.PI/2-.13);
 put(new T.TorusGeometry(.238,.022,6,20),laiton,0,.8,-.04,-.13);put(new T.CylinderGeometry(.06,.06,.74,8),fer,0,.77,-.05,0,0,Math.PI/2);
 [-1,1].forEach(s=>{put(new T.BoxGeometry(.11,.4,1.5),bois,s*.31,.47,-.12);put(new T.BoxGeometry(.11,.2,.62),bois,s*.31,.77,-.5);put(new T.BoxGeometry(.11,.13,.34),bois,s*.31,.72,.22);
  [[.42,.26],[-.62,.23]].forEach(([z,r])=>{put(new T.CylinderGeometry(r,r,.13,16),bois,s*.45,r,z,0,0,Math.PI/2);put(new T.CylinderGeometry(.075,.075,.17,8),fer,s*.45,r,z,0,0,Math.PI/2);put(new T.TorusGeometry(r,.022,5,18),fer,s*.45,r,z,0,Math.PI/2,0)})});
 put(new T.BoxGeometry(.56,.1,1.46),bois,0,.31,-.12);put(new T.CylinderGeometry(.05,.05,1.02,6),fer,0,.26,.42,0,0,Math.PI/2);put(new T.CylinderGeometry(.05,.05,1.02,6),fer,0,.23,-.62,0,0,Math.PI/2);
 return g;
}
function habille(m,L,id){
 if(!m||m.ctDeco||!L||!window.THREE)return;m.ctDeco=1;const T=THREE,vrai=!!m.titanGlb;
 const mat=(c,o)=>{const x=new T.MeshStandardMaterial(Object.assign({color:c,roughness:.7},o||{}));x.userData.e=x.emissive.clone();m.mats.push(x);return x};
 /* v254 : les formes ajoutées sont déclarées au jeu (geoPris, v251) : rm() libère leur géométrie avec le modèle en fin de combat */
 let GP=null;try{GP=F('geoPris')}catch(e){}const pris=o=>{if(GP&&o.geometry&&!o._mkG)GP(o,o.geometry);return o};
 const add=(par,g,mt,x,y,z,rx=0,ry=0,rz=0,s)=>{const o=pris(new T.Mesh(g,mt));o.userData.ct=1;o.position.set(x,y,z);o.rotation.set(rx,ry,rz);if(s)o.scale.set(...s);o.castShadow=true;par.add(o);return o};
 const cache=()=>{(m.fig||m.inner).traverse(o=>{if(o.isMesh)o.visible=false})};
 /* v254 : un groupe posé AU SOL. m.body est relevé (1,15 pour un dessin, 1,45 pour un modèle 3D) : les formes qu'on y accrochait
    flottaient à plus d'un mètre du sable (crabes, pinces, tentacules) */
 const sol=()=>{const g=new T.Group(),p=m.body.position;g.position.set(-p.x,-p.y,-p.z);m.body.add(g);return g};
 const marque=o=>{o.traverse(q=>{if(q.isMesh){q.userData.ct=1;q.castShadow=true;pris(q)}});return o};
 try{
  const bi=m.body,c0=id&&F('byId')(id);
  if(vrai){
   /* v254 : le vrai modèle 3D est là (ou arrive) : on ne dessine PLUS rien par-dessus (Carapax et Abyssombre s'affichaient en double,
      le crabe et le kraken faits en code restant plantés dans le modèle). Restent : la taille et la teinte d'un modèle emprunté,
      le canon du canonnier, la cage sur le dos de Vasemère. */
   if(c0&&c0.ctEmp){
    echelle(m,ECH[id]);
    const sp=TEINTES[id];
    if(sp){teinte(m,sp);if(!m.ctTeint){const t0=Date.now();ANIMS.push(()=>{if(m.ctTeint||Date.now()-t0>40000)return;teinte(m,sp)})}}
   }
   if(id==='ct_canonnier'&&m.outer){const c=marque(canonMesh(T,mat));c.position.set(1.2,0,.5);c.rotation.y=.1;c.scale.setScalar(.8*m.size);m.outer.add(c)}
   if(L.ctF==='vase'){const cage=marque(cageMesh(T,mat,'#5a4022',.9));cage.position.set(0,2.02,-1.05);cage.scale.setScalar(.3);sol().add(cage)}
   return;
  }
  if(L.ctF==='crabe'){cache();const g=sol(),big=L.ctBig?1:0,N=grain(),cs=mat(L.c,{roughness:.5,normalMap:N}),ve=mat(L.c2),nr=mat(L.c3),co=mat('#ff8a9a',{roughness:.5}),co2=mat('#ffb050',{roughness:.5});
   const sh=new T.SphereGeometry(1,28,14,0,Math.PI*2,0,Math.PI/2);O().bosse(sh,.06,1.6,3);add(g,sh,cs,0,.55,0,0,0,0,[1.25,.62,1]);add(g,new T.SphereGeometry(1,20,8),ve,0,.55,0,0,0,0,[1.18,.22,.95]);
   for(let k=0;k<8;k++){const a=k/8*Math.PI*2,r=.55+(k%2)*.3;add(g,new T.ConeGeometry(.08+.05*big,.35+.3*big+(k%3)*.12,5),k%2?co:co2,Math.cos(a)*r,1.02-r*.25,Math.sin(a)*r*.8,Math.sin(a)*.35,0,-Math.cos(a)*.35)}
   [-1,1].forEach(s=>{for(let k=0;k<3;k++){const l=add(g,new T.CylinderGeometry(.06,.035,1.05,6),nr,s*(.95+k*.05),.3,(k-1)*.42,0,0,s*1.05);l.position.y=.35}
    const st=add(g,new T.CylinderGeometry(.035,.04,.5,6),ve,s*.22,1,.75,.35,0,0);add(g,new T.SphereGeometry(.09,10,8),mat('#111',{emissive:big?'#ff3a1a':'#2a2a2a',emissiveIntensity:big?1.5:1}),s*.22,1.27,.86)});
   if(!L.ctBig){[-1,1].forEach(s=>{add(g,new T.SphereGeometry(.28,12,8),cs,s*1.05,.55,.7,0,0,0,[1,.6,1.4]);add(g,new T.ConeGeometry(.12,.35,5),nr,s*1.0,.55,1.05,Math.PI/2)})}
  }
  if(L.ctF==='pince'){cache();const g=sol(),N=grain(),V2=new T.Vector2(.6,.6),cs=mat('#8f2e1c',{roughness:.5,normalMap:N,normalScale:V2}),ve=mat('#e6c8a0',{roughness:.5,normalMap:N,normalScale:V2}),nr=mat(L.c3,{roughness:.35}),dent=mat('#fff2e0',{roughness:.4});
   /* v254 : une vraie pince de crabe plantée dans le sable (c'était une boule orange qui flottait à 1,4 m) : bras courbe, paume renflée,
      deux doigts recourbés en tenaille, dents. corne() = tube courbe qui s'affine, dans le plan (y, z). */
   const corne=(p0,p1,p2,r0,r1,fx=1)=>{const q=new T.CylinderGeometry(1,1,1,12,10,false),p=q.attributes.position;for(let i=0;i<p.count;i++){const t=p.getY(i)+.5,u=1-t,x=p.getX(i),z=p.getZ(i),
     cy=u*u*p0[0]+2*u*t*p1[0]+t*t*p2[0],cz=u*u*p0[1]+2*u*t*p1[1]+t*t*p2[1],ty=2*u*(p1[0]-p0[0])+2*t*(p2[0]-p1[0]),tz=2*u*(p1[1]-p0[1])+2*t*(p2[1]-p1[1]),l=Math.hypot(ty,tz)||1,r=r0+(r1-r0)*t;
     p.setXYZ(i,x*r*fx,cy+z*r*(-tz/l),cz+z*r*(ty/l))}q.computeVertexNormals();return q};
   for(let k=0;k<6;k++){const a=k*1.05+.4;add(g,new T.DodecahedronGeometry(.1+.04*(k%3),0),ve,Math.cos(a)*.62,.05,Math.sin(a)*.62,k,k*2,0)}
   add(g,corne([-.15,-.1],[1.1,-.35],[1.75,.2],.42,.33),cs,0,0,0);
   for(let k=0;k<5;k++){const t=.2+k*.17;add(g,new T.ConeGeometry(.06,.2,5),nr,0,.25+t*1.4,-.38-t*.05,-1.5)}
   const hau=new T.Group();hau.position.set(0,1.72,.22);g.add(hau);
   add(hau,new T.SphereGeometry(.5,18,12),cs,0,.18,.2,0,0,0,[.8,.9,1.05]);add(hau,new T.SphereGeometry(.3,14,10),ve,0,-.12,-.02,0,0,0,[.82,.7,.9]);
   add(hau,corne([.2,.2],[1.0,.75],[.3,1.75],.4,.05,.72),cs,0,0,0);add(hau,new T.ConeGeometry(.07,.22,6),nr,0,.25,1.8,Math.PI/2+.55);
   for(let k=0;k<5;k++)add(hau,new T.ConeGeometry(.05,.15,4),dent,0,.4-k*.03,.75+k*.19,Math.PI-.3);
   const bas=new T.Group();bas.position.set(0,1.62,.4);g.add(bas);
   add(bas,corne([0,.05],[-.5,.7],[.05,1.5],.27,.04,.7),ve,0,0,0);add(bas,new T.ConeGeometry(.055,.2,6),nr,0,.1,1.55,Math.PI/2-.5);
   for(let k=0;k<4;k++)add(bas,new T.ConeGeometry(.04,.12,4),dent,0,-.02+k*.01,.62+k*.2,-.2);
   const ph=Math.random()*9;ANIMS.push(t=>{if(!g.parent)return;const o=.12+Math.sin(t*2.3+ph)*.16;hau.rotation.x=-o;bas.rotation.x=o*.9+.1})}
  if(L.ctF==='meduse'){cache();const g=sol(),cl=mat(L.c,{transparent:true,opacity:.72,emissive:L.c,emissiveIntensity:1.1,roughness:.2}),c2=mat(L.c2,{emissive:L.c2,emissiveIntensity:1.4});
   const bell=add(g,new T.SphereGeometry(.6,20,12,0,Math.PI*2,0,Math.PI/2),cl,0,1.6,0,0,0,0,[1,.85,1]);add(g,new T.SphereGeometry(.25,12,8),c2,0,1.72,0);
   const tl=[];for(let k=0;k<7;k++){const a=k/7*Math.PI*2,o=add(g,new T.CylinderGeometry(.025,.008,1.3,5),c2,Math.cos(a)*.35,.95,Math.sin(a)*.35);tl.push([o,a])}
   const y0=g.position.y,ph=Math.random()*9;ANIMS.push(t=>{if(!g.parent)return;g.position.y=y0+.25+Math.sin(t*1.6+ph)*.18;bell.scale.set(1+Math.sin(t*3+ph)*.06,.85-Math.sin(t*3+ph)*.06,1+Math.sin(t*3+ph)*.06);tl.forEach(([o,a],k)=>{o.rotation.x=Math.sin(t*2+k+ph)*.25;o.rotation.z=Math.cos(t*2.2+k)*.25})})}
  if(L.ctF==='tentacule'||L.ctF==='kraken'){cache();const g=sol(),N=grain(),V2=new T.Vector2(.5,.5),pe=mat(L.c,{roughness:.38,normalMap:N,normalScale:V2}),ve=mat(L.c2,{roughness:.45,emissive:L.c2,emissiveIntensity:.25}),ey=mat(L.c3,{emissive:L.c3,emissiveIntensity:1.6});
   /* v254 : posé sur le sable, dans son rond d'écume (deux anneaux qui respirent) */
   const ecu=(r0,r1,o)=>{const e=new T.Mesh(new T.RingGeometry(r0,r1,40),new T.MeshBasicMaterial({color:'#e8f8ff',transparent:true,opacity:o,depthWrite:false}));e.userData.ct=1;pris(e);e.rotation.x=-Math.PI/2;e.position.y=.05;g.add(e);return e};
   const e1=ecu(.35,1.25,.6),e2=ecu(1.3,1.75,.28),phE=Math.random()*9;ANIMS.push(t=>{if(!g.parent)return;const k=1+Math.sin(t*1.7+phE)*.07;e1.scale.setScalar(k);e2.scale.setScalar(2-k);e2.material.opacity=.2+Math.sin(t*1.7+phE)*.1});
   const bras=(par,h,r,ph,sc,n=9)=>{const segs=[],grp=new T.Group();par.add(grp);let p=grp;for(let k=0;k<n;k++){const s=new T.Group();s.position.y=k?h/n:0;p.add(s);const rr=r*(1-k/(n+1));add(s,new T.CylinderGeometry(rr*.86,rr,h/n+.03,12),pe,0,h/(2*n),0);add(s,new T.SphereGeometry(rr*.36,7,6),ve,rr*.3,h/(2*n),rr*.82);add(s,new T.SphereGeometry(rr*.36,7,6),ve,-rr*.3,h/(2*n),rr*.82);if(k===n-1)add(s,new T.ConeGeometry(rr*.86,rr*3,10),pe,0,h/n+rr*1.5,0);segs.push(s);p=s}
    ANIMS.push(t=>{if(!grp.parent)return;segs.forEach((s,k)=>{s.rotation.z=Math.sin(t*1.3+ph+k*.5)*.09*sc*(k/4)*9/n;s.rotation.x=.06+Math.cos(t*1.1+ph+k*.4)*.07*sc*9/n})});return grp};
   if(L.ctF==='tentacule'){bras(g,3.3,.42,Math.random()*9,1.4,12)}
   else{const k=new T.Group();k.position.y=.15;g.add(k);add(k,new T.SphereGeometry(1,28,18),pe,0,1.5,-.2,0,0,0,[1.05,1.5,1]);add(k,new T.SphereGeometry(.95,20,10),ve,0,.35,.15,0,0,0,[1.1,.5,1]);
    [-1,1].forEach(s=>{add(k,new T.SphereGeometry(.26,14,10),ey,s*.46,.95,.72);add(k,new T.BoxGeometry(.06,.3,.06),mat('#0a0610'),s*.46,.95,.96)});
    add(k,new T.ConeGeometry(.2,.45,6),mat('#2a1a10'),0,.45,.98,Math.PI/2+.4);
    for(let j=0;j<6;j++){const a=j/6*Math.PI*2+.3,b=bras(k,1.6,.22,j*1.7,2.2);b.position.set(Math.cos(a)*.85,-.8,Math.sin(a)*.85);b.rotation.set(Math.sin(a)*.9,0,-Math.cos(a)*.9)}
}}
  if(L.ctF==='tete'||L.ctF==='vase'){[m.wingL,m.wingR].forEach(w=>{if(w)w.visible=false});
   if(L.ctF==='vase'){const mud=mat('#3a2c18',{roughness:1}),ra=mat('#5a4022');add(bi,new T.SphereGeometry(1,16,10,0,Math.PI*2,0,Math.PI/2),mud,0,.9,0,0,0,0,[.9,.45,1.1]);
    for(let k=0;k<6;k++){const a=k/6*Math.PI*2;add(bi,new T.TorusGeometry(.5,.06,5,10,Math.PI),ra,Math.cos(a)*.6,1.1,Math.sin(a)*.6,0,a,0)}
    const cage=marque(cageMesh(T,mat,'#5a4022',.9));cage.position.set(0,1.45,-.6);cage.scale.setScalar(.38);bi.add(cage)}}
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
  /* v254 : chaque étage a son heure (envv du combat : jour, crépuscule, orage). Le jeu fait alors pivoter le décor de base ;
     ici tout est posé par rapport à la caméra (rien devant elle) : on le remet droit. */
  Ev.rotation.y=0;
  /* demande du propriétaire (13/12) : pas de grand tourbillon au sol pendant le combat d'Abyssombre (posé par l'habillage cote_aaa.js après cette fonction : on le retire aux premières images) */
  if(e.id==='abyssombre'){let k=0;an(()=>{if(k++>5)return;for(const o of Ev.children.slice())if(o.isMesh&&o.position.y<.2&&o.material&&o.material.isShaderMaterial&&o.material.uniforms&&o.material.uniforms.uTime)Ev.remove(o)})}
  const mt=(c,o)=>new T.MeshStandardMaterial(Object.assign({color:c,roughness:.85},o||{})),mesh=(g,m,x,y,z,ry=0,s=1)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.y=ry;o.scale.setScalar(s);o.castShadow=o.receiveShadow=true;Ev.add(o);return o};
  /* v254 : la roche porte la texture de roche du jeu (couleur + relief) au lieu d'un gris uni */
  let TXr=null;try{O().textures();TXr=O().TX.roc}catch(_){}
  const roche=c=>mt(c,TXr?{map:TXr.col,normalMap:TXr.nrm,roughness:.93,envMapIntensity:.3}:{}),caillou=(r,d,amp,k)=>O().uvs(O().bosse(new T.DodecahedronGeometry(r,d),amp,1.3,k),2.4,2.4);
  const PBR=window.CoteAAA&&CoteAAA.pbr?CoteAAA.pbr():{};
  const bois=mt('#6a4a30'),roc=roche(TXr?'#f0e6d8':'#6a6460'),co=mt('#ff8a7a',{roughness:.5}),co2=mt('#ffb050',{roughness:.5});
  const epave=(x,z,ry,s)=>{const h=new T.CylinderGeometry(1.6,1.6,6,14,1,true,0,Math.PI);const o=mesh(h,mt('#5a3a24',{side:T.DoubleSide}),x,.7*s,z,ry,s);o.rotation.z=Math.PI/2+.25;mesh(new T.CylinderGeometry(.12,.15,6,6),bois,x+1*s,2.4*s,z,ry,s).rotation.z=.5};
  const recif=(x,z,s,k)=>{mesh(caillou(1,1,.25,k),roc,x,.5*s,z,k,s);for(let j=0;j<3;j++)mesh(new T.ConeGeometry(.12,.7,5),j%2?co:co2,x+(j-1)*.4*s,1.1*s,z+.3*s,0,s)};
  /* v254 : plus rien de haut sur les côtés devant l'arène (les places 3 et 4 étaient à gauche et à droite de la caméra) */
  const W=[[-14,-12],[16,-13],[-21,-5],[22,-6],[0,-17]];
  if(['greve','cimetiere','grottes'].includes(e.id))W.forEach(([x,z],k)=>{if(k<(e.id==='cimetiere'?5:2))epave(x,z,k*1.3,1+(k%2)*.3)});
  if(['recifs','tempete','carapax','grottes'].includes(e.id))W.forEach(([x,z],k)=>recif(x*.9,z*.9+2,1.2+(k%3)*.4,k+3));
  if(e.id==='meduses'||e.id==='grottes')for(let k=0;k<8;k++){const a=k/8*Math.PI*2,gl=O().glo(Ev,k%2?'#7ad8ff':'#c88aff',3.5,Math.cos(a)*17,.6,Math.sin(a)*17,.5,L);const ph=k;an(t=>{gl.material.opacity=.35+Math.sin(t*1.5+ph)*.2})}
  if(e.id==='phare'){const tw=mesh(new T.CylinderGeometry(1.2,1.8,14,16),mt('#e8e0d0'),-15,6,-14,0,1);tw.rotation.z=.12;mesh(new T.CylinderGeometry(1.25,1.25,1.2,16),mt('#b83a2a'),-14.2,12.4,-14);const bm=O().glo(Ev,'#fff4c0',9,-14,13,-14,.8,L);an(t=>{bm.material.opacity=.5+Math.sin(t*2)*.3})}
  if(e.id==='vasemere'){mesh(new T.CircleGeometry(15,40),mt('#3a2e1a',{roughness:1}),0,.03,0).rotation.x=-Math.PI/2;const ra=mt('#4a3620',PBR.wood?{normalMap:PBR.wood.n}:{});for(let k=0;k<10;k++){const a=k/10*Math.PI*2;if(Math.sin(a)*16>3)continue;mesh(new T.TorusGeometry(2,.18,6,12,Math.PI),ra,Math.cos(a)*16,0,Math.sin(a)*16,a+Math.PI/2,1)}}
  /* cette arche garde sa matière d'origine, unie : cote_aaa.js la reconnaît à sa couleur et la retire (elle ne sert que de secours sans lui) */
  if(e.id==='carapax'){const ar=mesh(new T.TorusGeometry(9,1.2,8,24,Math.PI),mt('#6a6460'),8,0,-9,0,1);ar.rotation.y=.2}
  const FX=J('FX');
  if(e.id==='tempete'||e.id==='abyssombre'){if(FX.comp)FX.comp.uniforms.uG.value.set(.9,.95,1.08);T3.hemi.intensity*=.85;
   an(t=>{if(window.VieLum&&VieLum.on)VieLum.orageIci();else if(Math.sin(t*.7)>.995&&Math.random()<.2&&T3.fl){T3.fl.intensity=3}})}
  if(e.id==='abyssombre'){const wp=mesh(new T.RingGeometry(3,13,48),new T.MeshBasicMaterial({color:'#1a3a5a',transparent:true,opacity:.45,depthWrite:false}),9,.05,0);wp.rotation.x=-Math.PI/2;an(t=>{wp.rotation.z=t*.4})}
  if(i>=NE)decor2(e,ET(i),{T,T3,Ev,FX,mt,mesh,an,L,roc,co,co2,roche,caillou,PBR});
  an(t=>{for(const f of ANIMS)f(t)});
  return true;
 }catch(e){console.warn('Côte (salle) :',e);return false}
}
/* décor des étages 2 et 3. v254 : les objets nus (demi-cylindres d'épave, tonneaux et canons en cylindres, « aiguilles » en cônes lisses)
   laissent la place aux modèles du kit de plage (CoteAAA.prop : épave, tonneau, caisse, galion, récif), à un vrai canon (canonMesh)
   et à des amas de roche sculptée et texturée. Sans cote_aaa.js, les formes d'avant servent de secours.
   Règle de placement : rien de haut devant l'arène (z > -5), rien entre la caméra et les combattants. */
function decor2(e,et,o){
 const{T,T3,Ev,FX,mt,mesh,an,L,co,co2,roche,caillou,PBR}=o,id=e.id,S=Math.sin,A=window.CoteAAA,PA=[];
 const PP=A&&A.prop?(n,x,y,z,s,ry)=>A.prop(Ev,n,x,y,z,s,ry||0,0,0,PA):null;an(t=>{for(const f of PA)f(t)});
 const coque=mt('#4e3020',{side:T.DoubleSide}),mat=mt('#5e4028'),toile=mt('#d8c8a8',{side:T.DoubleSide});
 const epave2=(x,z,ry,s)=>{if(PP){PP('epave',x,-.22,z,1.65*s,ry);return}const h=mesh(new T.CylinderGeometry(1.7,1.7,6.5,14,1,true,0,Math.PI),coque,x,.7*s,z,ry,s);h.rotation.z=Math.PI/2+.3;const m=mesh(new T.CylinderGeometry(.13,.16,7,6),mat,x+.8*s,3*s,z,ry,s);m.rotation.z=.35;
  const v=mesh(new T.PlaneGeometry(2.4,2),toile,x+1.4*s,4.2*s,z+.2,ry+.3,s);v.rotation.z=.35;const ph=x;an(t=>{v.rotation.y=ry+.3+S(t*.9+ph)*.12})};
 const tonneau=(x,z,s,ry)=>{if(PP)PP('tonneau',x,0,z,1.15*s,ry);else mesh(new T.CylinderGeometry(.45,.45,1,10),mt('#7a5232'),x,.5*s,z,0,s)};
 const caisse=(x,z,s,ry)=>{if(PP)PP('caisse',x,0,z,s,ry)};
 const canon=(x,z,ry)=>{const c=canonMesh(T,mt);c.position.set(x,0,z);c.rotation.y=ry;c.scale.setScalar(1.3);Ev.add(c)};
 /* un amas de roche : trois blocs bosselés empilés + deux blocs au pied, fondus en un seul objet */
 const rcM=roche(et===2?'#dfe4f2':'#f2e8d8');
 const rocher=(x,z,s,k)=>{const TG=O().TG,g=O().fusion([TG(caillou(1.5,2,.2,k),0,.75,0,1.25,.95,1.1,0,k,0),TG(caillou(1.1,2,.22,k+7),.2,2.35,-.1,1,1.45,.92,.08,k*2,-.07),TG(caillou(.78,1,.24,k+13),-.12,4.05,.12,.9,1.5,.85,-.1,k*3,.12),
   TG(caillou(.7,1,.25,k+21),1.7,.3,.5,1.1,.7,1,0,k,0),TG(caillou(.55,1,.25,k+29),-1.6,.25,-.7,1,.75,1.2,0,k*5,0)]);
  if(g)mesh(g,rcM,x,-.1,z,k*1.9,s)};
 if(et===1){
  if(FX.comp)FX.comp.uniforms.uG.value.set(1.06,1,.93);
  epave2(-15,-12,.4,1.1);epave2(17,-12.5,2.6,1);
  [[-15.6,-7.6,1.05],[-16.8,-6.5,.92],[16,-8.2,1],[17.3,-7,1.12]].forEach(([x,z,s],k)=>tonneau(x,z,s,k*1.3));caisse(-17.5,-8.5,1.15,.5);caisse(16.7,-9.9,1.2,-.3);
  if(['fortin','batterie','abordage','amiral'].includes(id)){
   /* le parapet du fortin : mur de pierre texturée, créneaux, trois embrasures où pointent les canons */
   const pi=roche('#efe6d6'),mur=O().uvs(new T.BoxGeometry(26,1.25,1.5),9,.7);mesh(mur,pi,0,.62,-17.2);
   for(let k=-6;k<=6;k++){if(k%3===0)continue;mesh(O().uvs(new T.BoxGeometry(1.5,.85,1.5),.7,.5),pi,k*2,1.65,-17.2)}
   [-6,0,6].forEach(x=>canon(x,-15.6,0))}
  if(id==='mangrove'||id==='cale'){mesh(new T.CircleGeometry(15,40),mt('#1e2a1a',{roughness:.3,metalness:.2}),0,.03,0).rotation.x=-Math.PI/2;const ra=mt('#4e3a24',PBR.wood?{normalMap:PBR.wood.n}:{});
   for(let k=0;k<12;k++){const a=k/12*Math.PI*2;if(S(a)*16>3)continue;mesh(new T.TorusGeometry(2.2,.2,6,12,Math.PI),ra,Math.cos(a)*16,0,S(a)*16,a+Math.PI/2,1)}}
  if(id==='sirenes'||id==='passe'){const pr=roche('#f2e8d8');for(let k=0;k<4;k++)mesh(caillou(1,2,.25,k),pr,-16+k*10.6,.55,-15.6+(k%2)*1.4,k,1.7)}
  if(id==='amiral'){
   if(PP){PP('galion',4.5,-.5,-19.5,4.2,-.12);PP('recif',-13.5,-.1,-12,2,.4);PP('recif',14,-.1,-12.5,2.2,1.9)}
   else{const h=mesh(new T.CylinderGeometry(3,3,16,18,1,true,0,Math.PI),coque,6,2,-13,0,1.2);h.rotation.z=Math.PI/2;[0,6,12].forEach(x=>{mesh(new T.CylinderGeometry(.2,.26,14,8),mat,x,7,-13);const f=mesh(new T.PlaneGeometry(3.4,2.4),mt('#c83a3a',{side:T.DoubleSide}),x+1.8,12,-13);an(t=>{f.rotation.y=S(t*1.3+x)*.25})})}}
 }
 if(et===2){
  if(FX.comp)FX.comp.uniforms.uG.value.set(.93,.97,1.07);
  [[-16,-12],[17,-13],[-22.5,-5.5],[23,-6.5],[0,-18.5],[9,-17.5]].forEach(([x,z],k)=>rocher(x,z,1+(k%3)*.2,k));
  for(let k=0;k<10;k++){const a=k/10*Math.PI*2,gl=O().glo(Ev,k%2?'#4cc9f0':'#f72585',3,Math.cos(a)*18,1.2+(k%3),S(a)*18,.45,L);const ph=k;an(t=>{gl.material.opacity=.3+S(t*1.3+ph)*.18;gl.position.y=1.2+(ph%3)+S(t*.7+ph)*.4})}
  an(t=>{if(window.VieLum&&VieLum.on)VieLum.orageIci();else if(Math.sin(t*.9)>.99&&Math.random()<.25&&T3.fl)T3.fl.intensity=3.2});
  if(['englouti','galeres'].includes(id)){epave2(-14,-11,.6,1);epave2(15,-12,2.2,.9)}
  if(id==='ombrelle'){
   /* v254 : la fosse d'Ombrelle était un disque violet opaque à 40 % sur toute la moitié droite de l'arène (on ne voyait plus les méduses).
      Reste un anneau fin qui tourne, un voile très léger à l'intérieur, et une lueur réduite derrière la reine. */
   const B=(r0,r1,op)=>{const r=mesh(new T.RingGeometry(r0,r1,64,1,0,Math.PI*1.82),new T.MeshBasicMaterial({color:'#b98cff',transparent:true,opacity:op,depthWrite:false}),9,.06,0);r.rotation.x=-Math.PI/2;r.castShadow=r.receiveShadow=false;return r};
   const r1=B(11.2,11.6,.5),r2=B(9.3,9.5,.3),r0=B(4,11.2,.07);an(t=>{r1.rotation.z=-t*.3;r2.rotation.z=t*.22;r0.rotation.z=-t*.3});
   const gv=O().glo(Ev,'#c88aff',9,10,3.2,-3.5,.14,L);an(t=>{gv.material.opacity=.1+S(t*2)*.05})}
 }
}

/* ====================== l'écran de la Côte : une plage en 3D, dix camps le long du rivage (les mêmes dix camps à chaque étage) ====================== */
const ST={s:0,sT:0,get f(){return O().E.f|0},set f(v){O().E.f=v},mods:{},cages:{},pend:null,recap:null,fin:0,root:null,sea:null,mats:[],lib:null,et:0,eclair:0};
const NP=t=>new THREE.Vector3(t*14,0,Math.sin(t*.9)*2.2);
function camp(i){const p=NP(i).add(new THREE.Vector3(2.4,0,-1.6));return p}
/* ambiance de l'étage affiché (ciel, brume, mer, lumières) ; les cages des prisonniers ne se voient qu'à l'étage 1 */
function ambiance(et){
 et=Math.max(0,Math.min(2,et|0));ST.et=et;const E=O().E,T3=J('T3');if(!E.live||!T3||!T3.scene)return;const Z=ETAGES[et],sc=T3.scene;
 if(sc.background&&sc.background.set)sc.background.set(Z.sky);if(sc.fog){sc.fog.color.set(Z.fog);if(sc.fog.density!=null)sc.fog.density=Z.dens}
 T3.hemi.color.set(Z.hc);T3.hemi.intensity=Z.hemi;T3.dl.color.set(Z.dc);T3.dl.intensity=Z.dl;if(ST.seaM)ST.seaM.color.set(Z.sea);
 for(const k in ST.cages){const cg=ST.cages[k];if(cg&&cg.grp)cg.grp.visible=et===0}
 const FX=J('FX');if(FX&&FX.comp)FX.comp.uniforms.uG.value.set(...[[1.03,1.01,.98],[1.12,.95,.82],[.72,.8,1.05]][et]);
 ST.dome=null;ST.ocean=null;habilleAAA();
}
/* le ciel et la mer « HD » de cote_aaa.js (fichier d'Antigravity, non modifié) : on les retrouve dans la scène et on règle leurs
   réglages à chaque image aux étages 2 (coucher de soleil) et 3 (ciel caché : nuit d'orage) ; à l'étage 1 cote_aaa.js garde la main */
function habilleAAA(){
 const E=O().E;if(!E.root||!ST.et){if(ST.dome)ST.dome.visible=true;return}
 if(!ST.dome||!ST.ocean)E.root.children.forEach(o=>{const u=o.material&&o.material.uniforms;if(!u||!u.uSunset)return;if(u.uSunDir)ST.dome=o;else if(u.uTime)ST.ocean=o});
 const k=ST.et===1?.8:.55;if(ST.dome){ST.dome.material.uniforms.uSunset.value=k;ST.dome.visible=ST.et!==2}if(ST.ocean)ST.ocean.material.uniforms.uSunset.value=k;
}
function scene(E){
 const T=THREE,T3=J('T3'),sc=T3.scene,root=E.root,L=ST.mats;
 sc.fog=new T.FogExp2('#cfe6ef',.0105);sc.background=new T.Color('#9ccfe8');sc.environment=null;
 T3.hemi.color.set('#fff6e0');T3.hemi.groundColor.set('#7a8a7a');T3.hemi.intensity=.9;T3.dl.color.set('#fff0d0');T3.dl.intensity=1.15;T3.dl.position.set(40,50,30);T3.dl.castShadow=false;T3.lb={h:1.05,d:1.35};
 const FX=J('FX');if(FX.comp)FX.comp.uniforms.uG.value.set(1.03,1.01,.98);
 const mt=(c,o)=>{const m=new T.MeshStandardMaterial(Object.assign({color:c,roughness:.85},o||{}));L.push(m);return m},mesh=(g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.receiveShadow=true;root.add(o);return o};
 /* la mer */
 const sg=new T.PlaneGeometry(520,220,90,36);sg.rotateX(-Math.PI/2);sg.translate(60,-.25,-118);ST.seaM=mt('#2a88b4',{roughness:.22,metalness:.15,transparent:true,opacity:.96});const sea=mesh(sg,ST.seaM,0,0,0);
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
 for(let k=0;k<NE;k++){const c=NP(k);if(k%3===1){WO.push(TG(new T.CylinderGeometry(1.4,1.4,5,12,1,true,0,Math.PI),c.x+5,.6,c.z-6,1,1,1,0,.4,Math.PI/2+.25))}
  WO.push(TG(new T.CylinderGeometry(.1,.12,2.2,6),c.x+.6,1.1,c.z+2.3),TG(new T.BoxGeometry(1.1,.7,.05),c.x+.6,1.9,c.z+2.3))}
 const F_=O().fusion;mesh(F_(RO),mt('#8a8278'),0,0,0);mesh(F_(PA),mt('#7a5a3a'),0,0,0);mesh(F_(FE),mt('#4a8a3a',{side:T.DoubleSide}),0,0,0);mesh(F_(WO),mt('#5a3a24',{side:T.DoubleSide}),0,0,0);
 /* décor des geôliers */
 const c2=camp(2);mesh(new T.TorusGeometry(5,.9,8,20,Math.PI),mt('#8a7a6a'),c2.x,0,c2.z-1.5);
 const c5=camp(5);const mud=mesh(new T.CircleGeometry(5.5,32),mt('#4a3a22',{roughness:1}),c5.x,.04,c5.z);mud.rotation.x=-Math.PI/2;
 const c9=camp(9);const wp=mesh(new T.RingGeometry(1.5,7,40),new T.MeshBasicMaterial({color:'#123a5a',transparent:true,opacity:.6,depthWrite:false}),c9.x,-.1,c9.z-4);wp.rotation.x=-Math.PI/2;ST.wp=wp;
 /* l'île au large (le chapitre 3) */
 const ile=mesh(new T.ConeGeometry(18,22,12),mt('#5a6a7a',{roughness:1}),150,6,-150);ST.ile=ile;
 E.lum=new T.PointLight('#fff0c0',.6,40,1.5);root.add(E.lum);
 /* camps (feux) et cages (étage 1 seulement : chaque cage dans son groupe, caché aux étages 2 et 3) */
 ST.feux=[];for(let k=0;k<NE;k++){const c=NP(k),f=O().feu(root,c.x-.8,.25,c.z+1.8,.8,'#ffa040',L);ST.feux.push(f)}
 ST.cages={};const n=lire().n,P0=ST.pend;for(const k in BOSS){const i=+k;if(n>i&&!(P0&&P0.rew&&P0.rew.libre&&P0.i===i))continue;const c=camp(i).add(new T.Vector3(1.5,0,-3.6)),grp=new T.Group();root.add(grp);const cg=prisonnier(grp,BOSS[i],c.x,c.z,-.4,L);if(cg){cg.grp=grp;ST.cages[i]=cg}}
}
const _p=()=>new THREE.Vector3();
function modeles(){
 const E=O().E,et=ST.et,c=Math.round(O().clamp(E.s,0,NE)),n=lire().n,want=[c-1,c,c+1].filter(l=>l>=0&&l<NE).map(l=>et*NE+l).filter(i=>i>=n);
 for(const k in ST.mods)if(!want.includes(+k)){ST.mods[k].forEach(m=>F('rm')(m.outer));delete ST.mods[k]}
 want.forEach(i=>{if(ST.mods[i])return;const ids=[];RENC[i].v[RENC[i].v.length-1].forEach(s=>{if(!ids.includes(s.id))ids.push(s.id)});
  const big=RENC[i].boss,show=big?ids.filter(id=>GLB_BOSS.test(id)).concat(ids.filter(id=>!GLB_BOSS.test(id))).slice(0,2):ids.slice(0,3),C0=camp(LO(i)),ms=[];
  show.forEach((id,k)=>{const tpl=F('byId')(id);if(!tpl)return;const sc=big&&k===0?2:id==='ct_tentacule'?1.3:1,m=F('buildModel')(tpl.look,1,sc);habille(m,tpl.look,id);m.base.visible=false;
   const w=show.length===1?0:(k-(show.length-1)/2)*(big?4.5:3);m.outer.position.set(C0.x+(big&&k===0?1.2:0),0,C0.z+w*.6+(big&&k===0?-1.2:0));if(big&&k===1)m.outer.position.x-=2.5;m.outer.rotation.y=-Math.PI/2;m.ph0=Math.random()*9;O().E.root.add(m.outer);ms.push(m)});
  ST.mods[i]=ms});
}
function camNav(s,pos,look){const a=NP(s-.62),b=NP(s+.3);pos.set(a.x,4.4,a.z+7.2);look.set(b.x,1.3,b.z-1.2)}
const anim=(d,f,e)=>O().anim(d,f,e),pause=ms=>O().pause(ms),msg=(t,s,c)=>O().msg(t,s,c),cine=o=>O().cine(o),fondu=(o,b)=>O().fondu(o,b);
async function arrivee(){
 const E=O().E,g=E.gen,c=lire(),f=Math.min(c.n,NR-1),l=LO(f),et=ET(f);ST.f=f;ambiance(et);cine(1);E.s=l-1.3;E.sT=l;
 if(!f){await O().escale(2,'Ces chaînes retiennent des dragons. Coupe la route du convoi avant le volcan.');if(g!==E.gen||!E.live)return}
 if(c.n===NE&&!c.fin){E.flyStart=false;return finale(g)}   /* v361, sans décoller derrière : la mer pas encore vue (film de Nacrelune passé en dernier, ou page fermée) */
 msg('La Côte des Brisants',c.n>=NR?'Toute la Côte est à toi. La mer rapporte encore des trésors.':et===0?`Chapitre 2 · rencontre ${f+1} sur ${NE}`:`Étage ${et+1} · ${ETAGES[et].nom} · ${RENC[f].boss?'le boss':'rencontre '+(l+1)+' sur '+NE}`,'titre');F('sfx')('cast','eau');
 await anim(2600,p=>{E.s=O().lerp(l-1.3,l,O().sm(p))});if(g!==E.gen)return;msg(null);cine(0);E.s=E.sT=l;F('render')();
}
async function lancer(){
 const E=O().E,i=ST.f,c=lire();if(E.cine||E.eq||i>c.n||i>=NR||!O().equipe().length||!E.live)return;
 const g=++E.gen;cine(1);F('sfx')('swipe');const s0=E.s;
 await anim(900,p=>{E.s=s0+.35*O().sm(p)});if(g!==E.gen)return;fondu(1);await pause(420);if(g!==E.gen||!E.live)return;
 cine(0);combat(i);
}
async function retour(P){
 const E=O().E,g=E.gen,i=P.i,l=LO(i);if(ET(i)!==ST.et)ambiance(ET(i));cine(1);E.s=E.sT=l;ST.f=i;
 if(P.win){
  await pause(500);if(g!==E.gen)return;
  if(P.first)(ST.mods[i]||[]).forEach(m=>{try{F('burstAt')(m.outer.position.clone().setY(1),'#e8d6a8',12,1)}catch(e){}m.outer.visible=false});
  const pr=P.first&&P.rew?.libre;
  if(pr){const cg=ST.cages[i];msg(`${F('byId')(pr).name} est libre !`,'Elle rejoint tes dragons.'.replace('Elle',['cendrelys','nacrelune'].includes(pr)?'Elle':'Il'),'vic');F('sfx')('lvl');
   if(cg){const m=cg.m,c0=m.outer.position.clone();cg.cage.visible=false;try{F('burstAt')(c0.clone().setY(1.5),'#ffffff',30,2)}catch(e){}m.fly=1;await anim(2600,p=>{m.outer.position.set(c0.x-p*3,Math.sin(p*Math.PI)*3.5,c0.z+p*5);m.outer.rotation.y=-.4+p*2});if(g!==E.gen)return}
   else await pause(2400);if(g!==E.gen)return;
   msg(null);if(!P.vu)try{const r=await window.DeblocDragon?.film?.(pr,{garde:()=>g===E.gen});if(i===NE-1&&r&&r!=='non')P.tard=1}catch(e){console.warn('Côte (film de libération) :',e)}if(g!==E.gen)return;
   try{window.Histoire&&Histoire.libere&&Histoire.libere(pr,GEOLIER[i])}catch(e){console.warn('Côte (histoire) :',e)}}
  msg(P.first?(RENC[i].boss&&i>=NE?'Boss vaincu':'Rencontre gagnée'):'Victoire',lootTxt(P.rew),'vic');F('sfx')(P.first?'lvl':'coin');ST.recap={i,t:lootTxt(P.rew)};
  await pause(2200);if(g!==E.gen)return;
  if(P.first&&i===NE-1&&!P.tard)return finale(g);
  if(P.first&&i===2*NE-1)return descente(g);
  if(P.first&&i===NR-1)return finale3(g);
  if(P.first&&i!==NE-1){ST.f=i+1;E.sT=l+1;msg(i+1<NE?`Rencontre ${i+2}`:RENC[i+1].boss?'Le boss de l’étage':`Rencontre ${LO(i+1)+1}`,RENC[i+1].regle.n+' — '+RENC[i+1].t,'sub');await anim(2200,p=>{E.s=O().lerp(l,l+1,O().sm(p))});if(g!==E.gen)return}
 }else{await pause(400);F('shake')(400);F('sfx')('debuff');msg('Repoussé','Conseil : '+P.conseil,'def');ST.recap={i,c:P.conseil};await pause(3600);if(g!==E.gen)return}
 msg(null);cine(0);F('render')();
}
/* fin de l'étage 1 : le film du soleil couchant (v356), puis l'île du chapitre 3 */
async function finale(g0){
 const E=O().E,g=g0||++E.gen,T3=J('T3');if(ST.et!==0){ambiance(0);ST.f=NE-1;E.s=E.sT=NE-1}cine(1);msg(null);
 let vu=false;if(window.FilmHistoire){vu=await FilmHistoire.joue('m-mer',{garde:()=>g===E.gen&&E.live})!=='non';if(g!==E.gen||!E.live)return}
 ST.fin=1;
 const sc=T3.scene,c1=new THREE.Color('#9ccfe8'),c2=new THREE.Color('#f0a070'),f1=new THREE.Color('#cfe6ef'),f2=new THREE.Color('#f4b890');
 if(!vu)msg('La mer se calme…','Le soleil descend sur la Côte des Brisants.','titre');F('sfx')('win');
 const s0=E.s;await anim(vu?60:3200,p=>{E.s=O().lerp(s0,NE-.3,O().sm(p));sc.background.copy(c1).lerp(c2,p);sc.fog.color.copy(f1).lerp(f2,p)});if(g!==E.gen)return;
 ST.vue=1;msg('Chapitre 3 : l’Archipel des Brumes','Au large, une île fume sous la brume. Quelqu’un y allume des feux… bientôt.','titre');
 await pause(4200);if(g!==E.gen)return;const c=prog();if(!c.fin){c.fin=1;F('save')()}msg(null);cine(0);F('render')();
}
/* fin de l'étage 2 : on descend dans la Fosse des Tempêtes */
async function descente(g0){
 const E=O().E,g=g0||++E.gen;cine(1);msg(null);fondu(1);await pause(800);if(g!==E.gen)return;
 ambiance(2);ST.f=2*NE;E.s=-1.3;E.sT=0;fondu(0);
 msg('Étage 3 : '+ETAGES[2].nom,ETAGES[2].intro,'titre');F('sfx')('cast','eau');
 await anim(3200,p=>{E.s=O().lerp(-1.3,0,O().sm(p))});if(g!==E.gen)return;await pause(1400);if(g!==E.gen)return;
 msg(null);cine(0);E.s=E.sT=0;F('render')();
}
/* fin de l'étage 3 : toute la Côte est à toi */
async function finale3(g0){
 const E=O().E,g=g0||++E.gen,T3=J('T3');cine(1);F('sfx')('win');
 const sc=T3.scene,c1=sc.background.clone(),c2=new THREE.Color('#6a8ab8');
 msg('La Côte des Brisants est à toi','Ombrelle s’éteint au fond de la fosse. L’orage se tait : les marins de la Côte n’ont plus de geôliers à craindre.','vic');
 await anim(3600,p=>{sc.background.copy(c1).lerp(c2,p)});if(g!==E.gen)return;await pause(1600);if(g!==E.gen)return;
 const c=prog();if(!c.fin3){c.fin3=1;F('save')()}msg(null);cine(0);F('render')();
}
function entrer(E){
 try{if(window.Histoire&&Histoire.page)Histoire.page('cote')}catch(e){}
 tard();O().textures();ST.mods={};ST.mats=[];ST.vue=0;ST.fin=0;ST.et=0;E.mods={};E.plage=0;
 const T3=J('T3');E.pl=T3.scene.children.filter(o=>o.isPointLight&&o!==T3.fl).map(l=>[l,l.intensity]);E.pl.forEach(([l])=>l.intensity=0);T3.fl.intensity=0;
 T3.envAnim.push((t,dt)=>{J('WIND').value=t;F('ptUpload')(dt)});
 scene(E);
 const P=ST.pend;ST.pend=null;ST.recap=null;
 if(P)retour(P);else if(E.prev==='battle'){const c=lire();ST.f=Math.min(c.n,NR-1);ambiance(ET(ST.f));E.s=E.sT=LO(ST.f)}else if(ST.revoir){ST.revoir=0;ST.f=NE-1;E.s=E.sT=NE-1;finale()}else arrivee();
}
function sortir(E){
 for(const k in ST.mods)ST.mods[k].forEach(m=>F('rm')(m.outer));ST.mods={};ST.cages={};ST.sea=null;ST.seaM=null;ST.feux=[];ST.dome=null;ST.ocean=null;if(J('S').screen!=='battle')ANIMS.length=0;
 ST.mats.forEach(m=>m.dispose&&m.dispose());ST.mats=[];const T3=J('T3');T3.dl.castShadow=J('QL')>0;
}
function frame(t,dt){
 const E=O().E,T3=J('T3'),c=T3.camera;O().camSize();
 if(!E.cine)E.s+=(E.sT-E.s)*(1-Math.exp(-dt*.004));
 if(!ST.vue)modeles();for(const k in ST.mods)if(RENC[k].boss){const h=E.s>LO(+k)+.5;ST.mods[k].forEach(m=>{if(h!==!!m._pas){m._pas=h;m.outer.visible=!h}})}const p=new THREE.Vector3(),l=new THREE.Vector3();camNav(ST.vue?NE-.3:E.s,p,l);
 if(ST.vue){const a=t*.06;p.set(NP(NE-1).x-6+Math.sin(a)*3,6,8);l.set(150,8,-150)}
 if(T3.shake>0){T3.shake-=dt;p.x+=(Math.random()-.5)*.3;p.y+=(Math.random()-.5)*.3}c.position.copy(p);c.lookAt(l);
 const ts=t;
 if(ST.sea){const g=ST.sea.g,a=g.attributes.position,y0=ST.sea.y0,h=ST.et===2?1.8:1;for(let k=0;k<a.count;k++){const x=y0[k*3],z=y0[k*3+2];a.array[k*3+1]=y0[k*3+1]+(Math.sin(x*.09+ts*1.3)*.18+Math.sin(z*.13+ts*.9+x*.03)*.14)*h}a.needsUpdate=true;g.computeVertexNormals()}
 if(ST.foam)ST.foam.material.opacity=.35+Math.sin(ts*1.4)*.2;if(ST.wp)ST.wp.rotation.z=ts*.5;
 /* la Fosse des Tempêtes : des éclairs au loin */
 if(ST.et===2&&!ST.vue&&E.live){if(window.VieLum&&VieLum.on)VieLum.orageIci();else if(Math.random()<dt*.0004)ST.eclair=1;if(ST.eclair>0){ST.eclair=Math.max(0,ST.eclair-dt*.004);T3.hemi.intensity=ETAGES[2].hemi+ST.eclair*1.4}}
 habilleAAA();
 (ST.feux||[]).forEach((f,k)=>{if(Math.abs(k-E.s)<2.5){f.k=ST.et*NE+k<lire().n?.15:1;O().attise(f,ts)}});
 for(const k in ST.mods)ST.mods[k].forEach(m=>F('idleAnim')(m,ts+m.ph0,p));
 for(const k in ST.cages){const cg=ST.cages[k];if(cg&&cg.m&&!cg.m.fly)F('idleAnim')(cg.m,ts+cg.m.ph0,p);if(cg)cg.gl.material.opacity=.3+Math.sin(ts*2)*.15}
 for(const f of ANIMS)f(ts);
 if(E.lum){const a=NP(O().clamp(E.s,0,NE));E.lum.position.set(a.x,4,a.z+2)}
 if(window.AtlasAventure)AtlasAventure.guide(t,dt,NP,E.s,ST.vue||ST.fin);
 F('draw')(c);
}
function aller(i){const E=O().E;i=O().clamp(Math.round(i),0,NR-1);if(E.cine||ST.vue)return;if(i===ST.f)return;
 if(ET(i)!==ST.et){ambiance(ET(i));E.s=LO(i)-.8}
 ST.f=i;E.sT=LO(i);F('sfx')('swipe');F('render')()}
/* onglet d'étage : la rencontre en cours de cet étage (ou sa première, ou son boss s'il est fini) */
const versEtage=k=>{const n=lire().n;return k*NE+(n>=k*NE&&n<(k+1)*NE?n-k*NE:n>=(k+1)*NE?NE-1:0)};
function simuler(n){
 const c=lire(),i=O().clamp(ST.f|0,0,NR-1);n=Math.max(1,Math.min(10,+n||1));
 if(i>=c.n||!O().equipe().length)return;
 if(window.EnergieReliques){const ec=EnergieReliques.costCav(2,i)*n;if(!EnergieReliques.spend('cav',ec)){EnergieReliques.showNoEnergy('cav',ec);return}}
 const SV=J('SV'),L=niv(i),CH=J('CH'),pr=BOSS[i],enAttente=pr?Economie.quota(SV,pr).reserve:0;SV.chests=SV.chests||{};
 let gold=0,gems=0,steel=0,gears=0,chests=0,rels=0,ecl=0;
 for(let k=0;k<n;k++){
  const r=recom(i,L,false);
  gold+=r.gold;gems+=r.gems;steel+=r.steel;
  const gr=window.Rangs?F('modTire')(RENC[i].boss?'coteB':'cote',false,r.tier):F('rollGear')(r.tier);if(gr)gears++;
  const ch=r.chest&&CH[r.chest]?r.chest:r.chest?'or':null;if(ch){SV.chests[ch]=(SV.chests[ch]|0)+1;chests++}
  if(pr&&SV.owned[pr]&&SV.owned[pr].s<5){F('addSh')(pr,REG.eclats);ecl+=REG.eclats}
  const rq=2+Math.floor(i/8)+((i%10===9)?2:0);if(window.EnergieReliques){EnergieReliques.addRelic('cote',rq);rels+=rq}
 }
 SV.gold+=gold;SV.gems+=gems;SV.steel+=steel;
 F('qct')('sim',n);F('qct')('win',n);if(RENC[i].boss)F('qct')('boss',n);
 const reserve=pr?Economie.quota(SV,pr).reserve-enAttente:0;
 const txt=`Sim ×${n} : +${gold} or · +${steel} acier${gems?` · +${gems} gemmes`:''}${rels?` · +${rels} Rel. Côte`:''}${ecl?` · +${ecl} éclats ${F('byId')(pr).name}${reserve?' · '+reserve+' en réserve dans Mes dragons':''}`:''}${gears?` · +${gears} module${gears>1?'s':''}`:''}${chests?` · +${chests} coffre${chests>1?'s':''}`:''}`;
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
 if(a==='et'){const k=O().clamp(+b|0,0,2),i=versEtage(k);if(ST.vue){ST.vue=0;ambiance(k);ST.f=i;E.s=E.sT=LO(i);return F('render')()}return aller(i)}
 if(a==='sortie'){if(!lire().fin&&lire().n<NE)return;if(E.live){if(ST.vue)return;return finale()}return}
 if(a==='retour'){ST.vue=0;ST.f=NE-1;E.s=E.sT=NE-1;const T3=J('T3');if(T3&&T3.scene&&T3.scene.background){T3.scene.background.set('#9ccfe8');if(T3.scene.fog)T3.scene.fog.color.set('#cfe6ef')}ambiance(0);return F('render')()}
}
/* ====================== le panneau ====================== */
/* téléphone : la règle tient en sa 1re phrase (le texte entier est dans le panneau « règle » du combat), pour que le panneau tienne sans défiler */
const court=d=>{const m=/^[^]*?[.;](\s|$)/.exec(d);return m&&m[0].length<d.length-4?m[0].replace(/\s*;\s*$/,'.').trim()+' …':d};
function vue(){
 tard();
 const E=O().E,c=lire(),V=V_(),nav=F('nav'),pic=F('pic'),byId=F('byId'),SHORT=F('SHORT'),SV=J('SV'),sh=SHORT();
 if(!V&&!E.live)ST.f=Math.min(c.n,NR-1);
 const bas=`<div class="cv-msg" aria-live="polite"></div><div class="cv-fade"></div><button class="btn ghost cv-skip" data-x="cav:skip">Passer ›</button>`;
 if(ST.vue){const ke=ET(Math.max(c.n,NE)),Ze=ETAGES[ke];
  return nav('Aventure')+`<div class="cv"><aside class="cv-p">${O().onglets()}<div class="cv-h"><span class="cv-n">Chapitre 3 : l’Archipel des Brumes</span><span class="cv-s lock">Bientôt</span></div><p class="cv-t">Au large de la Côte des Brisants, une île fume sous la brume. La suite de l’aventure arrive bientôt.</p><p class="cv-r"><span class="cv-ok">Étage 1 de la Côte terminé : Cendrelys, Mordesève et Nacrelune sont libres.</span></p>${c.n<NR?`<p class="cv-r">La Côte continue : <b>étage ${ke+1}, ${Ze.nom}</b> (niveau conseillé ${Ze.conseil}) <button class="btn ghost ct-va" data-x="cav:et:${ke}">Y aller</button></p>`:'<p class="cv-r"><span class="cv-ok">Toute la Côte des Brisants est à toi : l’Amiral Corail et Ombrelle sont vaincus.</span></p>'}<div class="cv-a"><button class="btn big" data-x="cav:retour">Revoir la Côte</button><button class="btn ghost" data-go="home">Accueil</button></div></aside>${bas}</div>`}
 const i=O().clamp(ST.f|0,0,NR-1),et=ET(i),Z=ETAGES[et],e=RENC[i],k=i<c.n?'done':i===c.n?'cur':'lock',L=niv(i),r=recom(i,L,k!=='done'),team=O().equipe(),tp=team.reduce((a,id)=>a+F('pOwn')(id),0);
 const ids=[];e.v.forEach(w=>w.forEach(s=>{if(!ids.includes(s.id))ids.push(s.id)}));
 const btn=k==='lock'?'<button class="btn big" disabled>Verrouillée</button>':!team.length?'<button class="btn big" disabled>Aucune équipe</button>':k==='done'?`<button class="btn big" data-x="cav:sim:1">Simuler ×1</button><button class="btn ghost" data-x="cav:sim:5">×5</button><button class="btn ghost" data-x="cav:go">Rejouer</button>`:`<button class="btn big" data-x="cav:go">Niveau suivant</button>`;
 const pr=BOSS[i]?byId(BOSS[i]):null,prl=pr?`<p class="cv-r ct-pr">${pic(pr)}<span>${SV.owned[pr.id]?`<b>${pr.name}</b> est libre${k==='done'?' · rejouer : +'+REG.eclats+' éclats':''}`:(sh?`Prisonnier : <b>${pr.name}</b> · libère-${['cendrelys','nacrelune'].includes(pr.id)?'la':'le'}`:`Prisonnier : <b>${pr.name}</b>, ${pr.role.toLowerCase()} — libère-${['cendrelys','nacrelune'].includes(pr.id)?'la':'le'} en battant ce geôlier`)}</span></p>`:'';
 const rec=ST.recap&&ST.recap.i===i?(ST.recap.c?`<span class="cv-ko">Conseil : ${ST.recap.c}</span>`:`<span class="cv-ok">Reçu : ${ST.recap.t}</span>`):`${k==='done'?'Rejouer':'1re victoire'} : <b>${(r.gold).toLocaleString('fr-FR')} or</b> · <b>${r.gems} gemmes</b> · ${r.steel} acier${r.chest?' · '+J('CH')[r.chest].n.toLowerCase():''}${e.boss&&et&&k!=='done'&&!sh?' (prime d’étage comprise)':''}${modTx(e.boss?'coteB':'cote',k!=='done')}`;
 const ets=`<div class="cv-ets">${ETAGES.map((z,n)=>`<button class="${n===et?'on':''}${etOuvert(n)?'':' lk'}" data-x="cav:et:${n}" title="${z.nom}${n?' · niveau conseillé '+z.conseil:''}">${sh?'Ét. '+(n+1)+(n?' · '+z.conseil.replace(' à ','-'):''):'Étage '+(n+1)+' · '+z.court}${etOuvert(n)?'':' <i class="pic pic-cad"></i>'}</button>`).join('')}</div>`;
 const zl=`<p class="cv-z">${Z.nom} · ${et?`niveau conseillé <b>${Z.conseil}</b>${Z.plus?` (${Z.plus})`:''}`:'les ennemis suivent <b>tes dragons</b>'}${sh?'':` · tes dragons : ${O().nivBase()}`}${etOuvert(et)?'':` · <span class="cv-ko">bats le boss de l’étage ${et}</span>`}</p>`;
 const intro=et&&LO(i)===0&&!sh?`<p class="cv-tx">${Z.intro}</p><p class="cv-nw">Nouveau à cet étage : ${Z.neuf}.</p>`:'';
 return nav('La Côte des Brisants')+`<div class="cv ct"><aside class="cv-p ${k}" aria-live="polite">${O().onglets()}${ets}${zl}<div class="cv-h"><span class="cv-n">${e.boss?(et?'Boss':'Geôlier'):'Rencontre '+(LO(i)+1)}<small>${e.boss?et?' · étage '+(et+1):' · rencontre '+(LO(i)+1):' / '+NE}${sh&&et?' · '+Z.court:''}</small></span><span class="cv-s ${k}">${{done:'Vaincue',cur:'À affronter',lock:'Plus loin'}[k]}</span></div>
 <h3 class="cv-ti">${e.t}</h3>${intro}${sh||intro?'':`<p class="cv-tx">${e.txt}</p>`}<p class="cv-rg"${sh?` title="${e.regle.d.replace(/"/g,'&quot;')}"`:''}><b>${e.regle.n}</b> ${sh?court(e.regle.d):e.regle.d}</p>${prl}
 <div class="cv-en">${ids.map(id=>{const t=byId(id);return t?`<span title="${t.name}">${pic(t)}</span>`:''}).join('')}<small>${sh?'niveau '+L+' · ':''}${ids.map(id=>byId(id)&&byId(id).name.split(',')[0]).filter(Boolean).slice(0,3).join(', ')}${ids.length>3?'…':''}${sh?'':' · niveau '+L}</small></div>
 <p class="cv-r">${rec}</p>
 <div class="cv-tm"><span class="cv-tmp">${team.map(id=>pic(byId(id))).join('')}</span><span class="cv-tmi">${team.length?`${team.length}/5 · ${sh?'puiss.':'puissance'} ${tp}`:'Aucun dragon dans l’équipe'}</span><button class="btn ghost cv-tmb" data-x="cav:eq:1">${sh?'Changer':'Changer l’équipe'}</button></div>
 <div class="cv-a"><button class="btn ghost cv-ar" data-x="cav:to:${i-1}"${i>0?'':' disabled'} aria-label="Rencontre précédente">◀</button>${btn}<button class="btn ghost cv-ar" data-x="cav:to:${i+1}"${i<NR-1?'':' disabled'} aria-label="Rencontre suivante">▶</button></div></aside>
 <nav class="cv-g cv-g3" aria-label="Rencontres">${RENC.map((r_,n)=>{const kk=n<c.n?'done':n===c.n?'cur':'lock';return`<button class="${kk}${n===i?' on':''}${r_.boss?' ct-b cv-bo':''}" data-x="cav:to:${n}" aria-label="Étage ${ET(n)+1} · ${r_.t}">${r_.boss?'★':LO(n)+1}</button>`}).join('')}<button class="${c.fin||c.n>=NE?'done':'lock'} cv-out" data-x="cav:sortie"${c.fin||c.n>=NE?'':' disabled'} aria-label="Regarder la mer" title="Fin de l’étage 1 : la mer et l’île du chapitre 3">⚓</button></nav>
 ${V?'<p class="cv-hint">← → pour longer la côte</p>':''}${bas}${E.eq?O().editeur():''}</div>`;
}
function lieu(){const c=lire();if(c.n<NE)return['cav','La Côte des Brisants',`Aventure · ${RENC[c.n].boss?'geôlier':'rencontre '+(c.n+1)+'/'+NE}`,'hot'];
 return['cav','La Côte des Brisants',c.n>=NR?'Toute la Côte est à toi · rejoue pour le butin':`Étage ${ET(c.n)+1} · ${RENC[c.n].boss?'boss':'rencontre '+(LO(c.n)+1)+'/'+NE}`,'']}
function style(){if(document.getElementById('ct-css'))return;const s=document.createElement('style');s.id='ct-css';s.textContent=`
.ct-va{display:inline-block;padding:3px 12px!important;min-height:0!important;font-size:.85em!important;margin-left:6px;vertical-align:middle}
.ct-pr{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:10px;background:rgba(255,200,120,.08);border:1px solid rgba(255,200,120,.3)}.ct-pr .por{width:34px;height:34px;flex:none;display:block}.ct-pr .por img,.ct-pr .por svg{width:100%;height:100%;border-radius:50%;display:block}
.ct .cv-p{background:rgba(10,24,34,.8)}.ct .cv-rg{background:rgba(120,210,255,.08);border-color:rgba(120,210,255,.3)}.ct .cv-rg b{color:#9fe0ff}.cv-g .ct-b{color:#ffd166}
html.short .ct .cv-ets{margin-bottom:2px}html.short .ct .cv-ets button{padding:1px 4px}html.short .ct .cv-en small{display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}html.short .ct-pr{padding:3px 6px}html.short .ct-pr .por{width:24px;height:24px}`;document.head.appendChild(s)}

/* ====================== démarrage ====================== */
const K={n:2,nom:'La Côte des Brisants',court:'Côte',annonce:'Au bout de la grotte, la mer. Ruinés par le blocus et terrifiés par Thalassor, les marins chassent les dragons : sur la Côte des Brisants, trois geôliers en gardent chacun un.',
 ouvert,lieu,vue,entrer,sortir,frame,aller,x,salle,depart,ia,marques,fin,finBox,butin,etiquette};
function init(){
 if(!window.Caverne||!Caverne.chapitre)return;
 const R=J('R');TPL.forEach(t=>{if(!R.find(c=>c.id===t.id))R.push(Object.assign({x:1,npc:1},t))});getters();tard();EMP_OK=1;style();
 if(window.Jauge&&Jauge.assistPNJ)Jauge.assistPNJ({
  ct_mouette:{k:'basic',m:'hasard',p:.5,r:1,parmi:['ct_mouette']},
  ct_noye:{k:'basic',m:'hasard',p:.4,r:1,parmi:['ct_noye','ct_noyeur']},
  ct_carapax:{k:'basic',m:'tous',p:.45,r:1,parmi:['ct_pince'],max:2},
  ct_vasemere:{k:'basic',m:'tous',p:.4,r:1,parmi:['ct_tete'],max:3},
  ct_kraken:{k:'basic',m:'tous',p:.35,r:1,parmi:['ct_tentacule'],max:2}});
 Caverne.chapitre(K);
}
window.Cote={get __an(){return ANIMS},dragons,init,REG,RENC,DR,TPL,TPL2,ETAGES,NR,NE,ET,LO,get __s(){return ST},xdef,niv,combat,conseil,veille,habille,lire,tard,recom};
/* le pont de la caverne est installé avant init3D : on se branche juste après */
if(window.Caverne){const i0=Caverne.init;Caverne.init=function(ev){const r=i0.apply(this,arguments);try{if(!B)B=ev;init()}catch(e){console.warn('Côte :',e)}return r}}
})();
