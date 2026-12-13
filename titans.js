/* Arène des Dragons — l'Antre des Titans (fichier à part, branché par essais/patch_titans.py).
   - un lieu sur l'accueil (une cage thoracique géante autour d'un cœur de cristal), ouvert après l'étape REG.ouvre ;
   - l'écran de l'Antre : le titan choisi debout dans son monde, sortie de terre animée (« Passer »), cinq titans,
     cinq paliers chacun, préparation de trois équipes (un dragon ne sert que dans une équipe) ;
   - le combat : un titan seul, énormément de PV, fureur qui monte, phases, cataclysme annoncé, une mécanique propre
     à chaque titan ; quand une équipe tombe, la suivante entre et les PV du titan restent entamés ;
   - l'écran de fin : dégâts de chaque équipe, récompenses de dégâts (à chaque tentative, plafonnées par jour)
     et récompenses de première victoire de chaque palier.
   Pont vers le jeu : Titans.init(c=>eval(c)) — une fonction qui lit n'importe quel nom du jeu au moment voulu.
   Sauvegarde : une seule clé, SV.tit = {p:{titan: paliers vaincus}, best:{titan:[part des PV par palier]},
   eq:[[…],[…],[…]], j:{d:'AAAA-MM-JJ', n:tentatives récompensées}, sel:titan, pal:{titan:palier choisi}}.
   Sans ce fichier, le jeu marche exactement comme avant (toutes les accroches sont gardées par window.Titans). */
(()=>{
'use strict';
/* ====================== RÉGLAGES (tout ce qui se règle est ici) ====================== */
const REG={
 ouvre:20,                       // (sans window.Debloc seulement) étape de campagne à finir ; sinon niveau de compte 20 (index.html, DEBLOC)
 equipes:3,parEquipe:5,          // équipes par tentative, dragons par équipe
 taille:1.3,                     // le titan est encore plus grand qu'un Ancien (× sur le modèle géant)…
 hauteur:8,                      // …mais sa hauteur en combat est plafonnée (sinon la tête sort de l'écran)
 pv:48,                          // PV : PV du modèle × niveau × pv × palier.pv
 atq:1.6,                        // attaque commune (× palier.atq)
 fureur:.06,fureurMax:3,         // +6 % d'attaque à chacun de ses tours (jusqu'à +300 %), remise à zéro quand une équipe entre
 phases:[.66,.33],ph2:1.15,ph3:1.2,ph3Jauge:30,   // seuils des phases 2 et 3 ; bonus d'attaque ; phase 3 : +30 % de jauge à chaque tour
 tour1:3,cycle:5,charge:2,       // cataclysme : 1er au 3e tour, puis tous les 5 tours, annoncé 2 tours avant (1 en phase 3)
 coupTous:2.4,coupProv:2.6,      // cataclysme : % de dégâts à toute l'équipe, ou au seul dragon qui PROVOQUE
 rupture:.05,sonne:2,           // inflige pendant la charge rupture × PV du palier I × palier.rup pour sonner le titan
 plafond:.04,peau:.25,           // un coup ne retire jamais plus de 4 % de ses PV ; pendant son tour (brûlure, poison, renvois) : 25 %
 paliers:[
  {n:'I',L:70,pv:1,atq:1,rup:1},
  {n:'II',L:80,pv:1.15,atq:1,rup:1.3},
  {n:'III',L:90,pv:1.3,atq:1.02,rup:1.6},
  {n:'IV',L:100,pv:1.45,atq:1.04,rup:2},
  {n:'V',L:110,pv:1.6,atq:1.06,rup:2.4}],
 /* mécaniques propres */
 carapace:.04,carapaceCycle:4,carapaceRenvoi:.3,  // Gorgefonte : protection (part des PV max), tous les 4 tours et à chaque phase ; renvoi tant qu'elle tient
 maree:3,mareeSeuil:.5,mareeCoup:.35,             // Ondulame : marque tous les 3 tours ; sous 50 % de PV = englouti ; sinon −35 % des PV max
 seve:.009,racines:4,                             // Sylvorne : soin à chaque tour sans BRÛLURE ni POISON ; phase 2+ : racines tous les 4 tours
 miroir:4,miroirRenvoi:.5,                        // Aurélith : miroir tous les 4 tours, renvoie 50 % des dégâts jusqu'à son tour suivant
 eclipse:5,                                       // Nocthérax : éclipse tous les 5 tours (énergie et bonus de tes dragons effacés)
 tentatives:5,                   // tentatives par jour qui donnent les récompenses de dégâts
 /* première victoire de chaque palier */
 premiere:[{gold:4800,gems:80,steel:60,pearl:40,medal:100,chest:'or',tier:2},{gold:7200,gems:120,steel:90,pearl:60,medal:150,chest:'legende',tier:3},
  {gold:10400,gems:180,steel:130,pearl:90,medal:200,chest:'legende',tier:3},{gold:14400,gems:250,steel:180,pearl:130,medal:280,chest:'magique',tier:3},
  {gold:20000,gems:350,steel:250,pearl:180,medal:380,chest:'magique',tier:3}],
 /* récompenses de dégâts : montant pour 100 % des PV du palier (proportionnel, plafonné à 100 %) */
 degats:[{gold:1500,steel:30,gems:10,medal:20},{gold:2200,steel:45,gems:15,medal:30},{gold:3000,steel:60,gems:20,medal:40},{gold:4000,steel:80,gems:28,medal:55},{gold:5100,steel:100,gems:36,medal:70}],
 piece:.5                        // une pièce d'équipement si l'assaut retire au moins 50 % des PV
};
let B=null;const C={};const J=n=>B(n),F=n=>C[n]||(C[n]=B(n));
const hit=(u,t,m)=>F('hit')(u,t,m),addEff=(t,k,n)=>F('addEff')(t,k,n),pop=(u,s,c)=>F('pop')(u,s,c),log=h=>F('log')(h),Nn=u=>F('N')(u),
 has=(u,k)=>u.eff.some(e=>e.k===k),foes=u=>F('foes')(u),allies=u=>F('allies')(u),tmv=(u,x,q)=>F('tm')(u,x,q),dmg=(t,d,c,s)=>F('dmg')(t,d,c,s),
 shield=(t,p)=>F('shield')(t,p),rnd=()=>J('RND')();
const PI=Math.PI,PI2=PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,k)=>a+(b-a)*k,sm=e=>e*e*(3-2*e),eo=e=>1-(1-e)*(1-e),rd=(a,b)=>a+Math.random()*(b-a);
const nb=n=>Math.round(n).toLocaleString('fr-FR'),pc=x=>(Math.round(x*1000)/10).toLocaleString('fr-FR');

/* ====================== LES TITANS ====================== */
const TIT=[
 {id:'ti_gorgefonte',k:'gorgefonte',nom:'Gorgefonte',ep:'la Forge qui marche',el:'feu',monde:'volcan',col:'#ff6a1a',
  txt:'Un colosse de scories et de lave, né au fond du volcan. Chacun de ses pas fait couler la roche.',
  look:{k:'human',golem:1,c:'#2c1c16',c2:'#140c08',c3:'#ff6a1a',eye:'#ffd166',size:1.25,thick:2.1},
  st:[2000,120,60,96],cata:'Coulée de lave',
  meca:{n:'Carapace de scories',d:`Tous les ${REG.carapaceCycle} tours et à chaque phase, il se couvre d’une carapace (protection de ${Math.round(REG.carapace*100)} % de ses PV). Tant qu’elle tient, elle renvoie ${Math.round(REG.carapaceRenvoi*100)} % des coups. Brise-la vite : il est alors à découvert (DÉF▼).`},
  sp:{n:'Souffle de forge',cd:3,t:'enemy',d:'90% de dégâts à tous et BRÛLURE (2 tours).',f:u=>foes(u).forEach(x=>{if(hit(u,x,.9).ok)addEff(x,'burn',2)}),a:['aoeBreath',{c:['#ff7a2a','#ffd08a']}]},
  ba:{n:'Poing de magma',a:['charge',{c:['#ff8a2a']}]},ua:['quake',{c:['#ff5a1a','#ffd08a']}]},
 {id:'ti_ondulame',k:'ondulame',nom:'Ondulame',ep:'la Marée sans fond',el:'eau',monde:'glacier',col:'#3ac8ff',
  txt:'Un serpent de mer si long qu’on ne voit jamais sa queue. Quand il ouvre la gueule, l’océan entier recule.',
  look:{k:'serpent',nl:1,nw:1,c:'#0d3550',c2:'#8fe0ff',c3:'#c8f6ff',eye:'#eaffff',spk:'fin',horn:'fin',size:1.25,neck:1.7,snout:1.15,tailL:1.8,glow:1},
  st:[1850,124,52,104],cata:'Raz-de-marée',
  meca:{n:'Engloutissement',d:`Tous les ${REG.maree} tours, il marque ton dragon le plus blessé. À son tour suivant, il l’avale s’il est sous ${Math.round(REG.mareeSeuil*100)} % de PV sans protection ; sinon il lui retire ${Math.round(REG.mareeCoup*100)} % de ses PV max. Soigne ou protège le dragon marqué.`},
  sp:{n:'Lame de fond',cd:3,t:'enemy',d:'170% de dégâts et −30% de jauge de tour.',f:(u,t)=>{if(hit(u,t,1.7).ok)tmv(t,-30)},a:['proj',{c:['#3ac8ff','#e9fbff']}]},
  ba:{n:'Morsure des abysses',a:['bite',{c:['#8fe0ff']}]},ua:['storm',{c:['#3ac8ff','#e9fbff']}]},
 {id:'ti_sylvorne',k:'sylvorne',nom:'Sylvorne',ep:'le Cerf-Montagne',el:'nature',monde:'foret',col:'#8be04a',
  txt:'Une forêt entière pousse sur son dos. Ses bois sont des chênes, et sa sève guérit toutes ses blessures.',
  look:{k:'beast',fur:1,ears:1,nw:1,moss:1,horn:'antler',c:'#3d4a2c',c2:'#7a8a52',c3:'#b7f36b',eye:'#d8ff9a',size:1.25,bulk:1.55,neck:.85,snout:1.05,tailL:.4,tr:.8,hs:1.25},
  st:[2150,112,58,90],cata:'Chute des cimes',
  meca:{n:'Sève éternelle',d:`À chacun de ses tours, il se soigne de ${pc(REG.seve)} % de ses PV, sauf s’il porte BRÛLURE ou POISON. À partir de la phase 2, ses racines ÉTOURDISSENT ton dragon le plus fort tous les ${REG.racines} tours.`},
  sp:{n:'Ronces',cd:3,t:'enemy',d:'80% de dégâts à tous et ATQ− (2 tours).',f:u=>foes(u).forEach(x=>{if(hit(u,x,.8).ok)addEff(x,'offDown',2)}),a:['bloom',{c:['#8be04a','#e9ffb0']}]},
  ba:{n:'Coup de bois',a:['charge',{c:['#b7f36b']}]},ua:['quake',{c:['#8be04a','#5a6a3a']}]},
 {id:'ti_aurelith',k:'aurelith',nom:'Aurélith',ep:'le Soleil captif',el:'lumiere',monde:'cieux',col:'#ffd166',
  txt:'Un dragon de cristal qui a avalé un morceau de soleil. Sa lumière brûle les yeux et renvoie les coups.',
  look:{c:'#f2e6c4',c2:'#ffd166',c3:'#fff3c8',wc:'#ffe6a0',eye:'#ffffff',horn:'halo',wing:'crystal',tip:'crystal',spk:'crystal',size:1.2,neck:1.3,tailL:1.3,glow:1,stars:1},
  st:[1800,128,50,108],cata:'Rayon du zénith',
  meca:{n:'Miroir solaire',d:`Tous les ${REG.miroir} tours, il se change en miroir jusqu’à son tour suivant : il renvoie ${Math.round(REG.miroirRenvoi*100)} % des dégâts reçus. Pendant le miroir, soigne et protège plutôt que de frapper fort.`},
  sp:{n:'Lance de lumière',cd:3,t:'enemy',d:'210% de dégâts et DÉF− (2 tours).',f:(u,t)=>{if(hit(u,t,2.1).ok)addEff(t,'defDown',2)},a:['beam',{c:['#ffd166','#ffffff']}]},
  ba:{n:'Griffe solaire',a:['claw',{c:['#fff1c2']}]},ua:['nova',{c:['#ffd166','#ffffff']}]},
 {id:'ti_noctherax',k:'noctherax',nom:'Nocthérax',ep:'le Mangeur d’étoiles',el:'ombre',monde:'nuit',col:'#b07dff',
  txt:'Il dévore les étoiles une à une. Là où il passe, la nuit devient totale et les dragons oublient leurs forces.',
  look:{c:'#120c1c',c2:'#3a2452',c3:'#c77dff',wc:'#1c1028',eye:'#ff3a5a',horn:'bat',wing:'bat',tip:'spade',spk:'cone',ribs:1,size:1.25,neck:1.2,tailL:1.4,glow:1},
  st:[1900,130,48,112],cata:'Nuit sans fin',
  meca:{n:'Éclipse',d:`Tous les ${REG.eclipse} tours, l’éclipse tombe : tes dragons perdent toute leur énergie d’ultime et leurs bonus. Lance tes ultimes avant qu’elle arrive (le compte à rebours est sur sa fiche).`},
  sp:{n:'Morsure du vide',cd:3,t:'enemy',d:'170% de dégâts et −40 d’énergie d’ultime.',f:(u,t)=>{if(hit(u,t,1.7).ok){t.en=Math.max(0,t.en-40);pop(t,'−40 énergie','debuff')}},a:['bite',{c:['#c77dff','#ff5a8a']}]},
  ba:{n:'Griffe d’ombre',a:['claw',{c:['#c77dff']}]},ua:['devour',{c:['#c77dff','#3a2a5a']}]}
];
const TI=k=>TIT.find(t=>t.k===k||t.id===k);
const tpl=t=>({id:t.id,name:t.nom,role:t.ep.charAt(0).toUpperCase()+t.ep.slice(1),el:t.el,rar:'L',cls:'Titan',hp:t.st[0],atk:t.st[1],def:t.st[2],spd:t.st[3],stunImmune:1,fatalImmune:1,noExec:1,crit:.08,look:t.look,
 basic:{n:t.ba.n,t:'enemy',d:'120% de dégâts à la cible et 40% aux autres.',f:(u,x)=>hit(u,x,1.2),a:t.ba.a},
 special:t.sp,
 ult:{n:t.cata,t:'enemy',d:`Annoncé à l’avance : ${Math.round(REG.coupTous*100)}% à toute l’équipe, ou ${Math.round(REG.coupProv*100)}% au seul dragon qui le PROVOQUE. Inflige-lui assez de dégâts pendant la charge pour le sonner.`,f:u=>cataclysme(u),a:t.ua},
 passive:{n:'Titan · '+t.meca.n,d:t.meca.d}});

/* ====================== sauvegarde, niveaux ====================== */
const prog=()=>{const SV=J('SV');let c=SV.tit;if(!c||typeof c!=='object'||Array.isArray(c))c=SV.tit={};
 if(!c.p||typeof c.p!=='object')c.p={};if(!c.best||typeof c.best!=='object')c.best={};if(!Array.isArray(c.eq))c.eq=[[],[],[]];
 while(c.eq.length<REG.equipes)c.eq.push([]);c.eq=c.eq.slice(0,REG.equipes).map(t=>Array.isArray(t)?t:[]);
 if(!c.j||typeof c.j!=='object')c.j={d:'',n:0};if(!c.pal||typeof c.pal!=='object')c.pal={};if(!TI(c.sel))c.sel=TIT[0].k;return c};
const vaincus=k=>{const SV=J('SV'),c=SV&&SV.tit;return c&&c.p?clamp(c.p[k]|0,0,REG.paliers.length):0};
const ouvert=()=>window.Debloc?Debloc.ok('tit'):(J('SV').stage|0)>=REG.ouvre;
const ferme=()=>window.Debloc?Debloc.txt('tit'):`S’ouvre après l’étape ${REG.ouvre}`;
const jour=()=>new Date().toISOString().slice(0,10);
const restantes=()=>{const c=prog();return c.j.d===jour()?Math.max(0,REG.tentatives-(c.j.n|0)):REG.tentatives};
/* une équipe : dragons possédés, sans doublon avec les équipes d'avant */
function equipes(){
 const SV=J('SV'),c=prog(),vus={};
 return c.eq.map(t=>t.filter(id=>{if(!SV.owned[id]||vus[id])return false;vus[id]=1;return true}).slice(0,REG.parEquipe));
}
const pvMax=(k,p)=>{const t=TI(k),P=REG.paliers[p],c=F('byId')(t.id);return Math.round(c.hp*F('statMul')(c,P.L,0)*REG.pv*P.pv)};
const rupt=(k,p)=>Math.round(pvMax(k,0)*REG.rupture*REG.paliers[p].rup);
function tdef(k,p){const t=TI(k),P=REG.paliers[p];return{id:t.id,l:P.L,giant:true,gh:REG.pv*P.pv,hx:1,ax:REG.atq*P.atq,k:99}}

/* ====================== le combat ====================== */
function combat(k,p){
 const SV=J('SV'),t=TI(k);if(!t||!ouvert()||!(p>=0&&p<REG.paliers.length)||p>vaincus(t.k))return false;
 const eq=equipes().filter(x=>x.length);if(!eq.length)return false;
 const gearB=F('gearB'),spec=eq.map(l=>l.map(id=>({id,l:SV.owned[id].l,s:SV.owned[id].s,g:window.__g||gearB(id)})));
 E.pend=null;const c=prog();c.sel=t.k;c.pal[t.k]=p;
 F('beginBattle')('solo',[spec[0],[tdef(t.k,p)]],t.monde,['Toi',t.nom],{kind:'tit',titK:t.k,titP:p,titEq:spec,envv:0});
 const G=J('G');G.log=[`<b>${t.nom}, ${t.ep}</b> — palier ${REG.paliers[p].n}. <b>${t.meca.n}</b> : ${t.meca.d}`];
 if(J('V')){const g=G;setTimeout(()=>{if(J('G')===g)F('banner')(t.nom,1,'Titan · palier '+REG.paliers[p].n)},500);setTimeout(()=>{if(J('G')===g&&!g.over)F('banner')(t.meca.n,1,'Mécanique du titan')},2600)}
 F('render')();return true;
}
/* les PV du titan : chaque baisse est comptée pour l'équipe en cours, plafonnée, et réduite pendant son propre tour */
function piege(u,R){
 let h=u.hp;
 Object.defineProperty(u,'hp',{configurable:true,enumerable:true,get:()=>h,set:v=>{
  if(typeof v==='number'&&v<h&&h>0){let d=h-v;const G=J('G');if(G&&G.active===u)d*=REG.peau;d=Math.min(d,u.max*REG.plafond);R.deg[R.k]+=Math.min(d,h);v=h-d}
  h=v}});
}
/* juste avant la construction 3D (appelé par beginBattle) */
function depart(G){
 if(!G||G.kind!=='tit')return;const t=TI(G.titK),u=G.units.find(x=>x.team===1);if(!u)return;
 const R=G.tit={k:0,n:G.titEq.length,p:G.titP,id:t.k,deg:G.titEq.map(()=>0),fur:0,ph:1,phM:1,cata:0,brises:0,tours:0,max:u.max,rup:rupt(t.k,G.titP),ecl:REG.eclipse,dead:[]};
 G.t0=1e9;/* pas d'« anti-enlisement » du jeu : c'est la fureur du titan qui fait finir l'assaut */u.titan=1;u.enr=1;u.en=0;u.atk0=u.atk;u.tT=0;u.tC=0;piege(u,R);
}
/* juste après la construction 3D : le titan encore plus grand, cercle de runes au sol */
function monte(G){
 if(!G||G.kind!=='tit'||!J('V'))return;const u=G.units.find(x=>x.titan);if(!u||!u.m)return;const m=u.m,t=TI(G.titK);
 /* plus grand qu'un Ancien, mais jamais coupé par le haut de l'écran : hauteur plafonnée */
 let k=REG.taille;try{const b=new THREE.Box3().setFromObject(m.outer),h=b.max.y-b.min.y;if(h>0)k=clamp(REG.hauteur/h,.75,REG.taille)}catch(e){}
 m.outer.scale.setScalar(k);m.hk=(m.hk||1)*k;
 /* repère « affaibli » (cône rouge du jeu) : juste au-dessus du sommet réel du titan, quel que soit son modèle */
 try{m.outer.updateMatrixWorld(true);const bb=new THREE.Box3(),sk=[m.blob,m.base,m.deb,m.bub,m.halo],vu=o=>{if(sk.indexOf(o)>=0||!o.visible)return;
  if(o.isMesh&&o.geometry&&o.geometry.attributes&&o.geometry.attributes.position){const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();bb.union(g.boundingBox.clone().applyMatrix4(o.matrixWorld))}o.children.forEach(vu)};
  vu(m.outer);const top=(bb.max.y-m.outer.position.y)/k;if(isFinite(top)&&top>0&&top<60)m.dky=top+.45/k}catch(e){}
 try{const T3=J('T3'),c=new THREE.Color(t.col),mat=new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}),
  r=new THREE.Mesh(new THREE.RingGeometry(5.2,5.5,80),mat);r.rotation.x=-PI/2;r.position.copy(m.home).setY(.06);T3.fx.add(r);
  const r2=new THREE.Mesh(new THREE.RingGeometry(6.4,6.5,80),mat.clone());r2.material.opacity=.3;r2.rotation.x=-PI/2;r2.position.copy(r.position);T3.fx.add(r2);
  const g0=G;T3.envAnim.push(tt=>{if(J('G')!==g0)return;r.rotation.z=tt*.15;mat.opacity=.35+.2*Math.sin(tt*2)+(u.tC>0?.35:0)})}catch(e){console.warn('Titans (cercle) :',e)}
}
const titan=G=>G&&G.units.find(x=>x.titan&&x.team===1);
function majAtq(u,R){u.atk=u.atk0*(1+R.fur)*R.phM}
/* une équipe est tombée : la suivante entre (appelé par checkEnd) ; vrai = le combat continue */
function relais(G){
 if(!G||G.kind!=='tit'||G.over||!G.tit)return false;const R=G.tit,alive=F('alive');
 if(alive(0).length||!alive(1).length||R.k+1>=R.n)return false;
 R.k++;G.waving=true;G.busy=true;G.active=null;G.sel=null;F('render')();
 const u=titan(G),t=TI(R.id),V=J('V');
 log(`<b>L’équipe ${R.k} est tombée.</b> ${R.k+1===R.n?'Dernière équipe : ':'Équipe suivante : '}${R.k+1}/${R.n}.`);
 if(V)F('banner')(`Équipe ${R.k+1} / ${R.n}`,0,`${t.nom} : encore ${pc(u.hp/u.max)} % de ses PV`);
 F('later')(()=>{
  const g=J('G');if(g!==G)return;
  G.units.filter(x=>x.team===0).forEach(x=>{if(x.m)F('rm')(x.m.outer);R.dead.push(x)});G.units=G.units.filter(x=>x.team===1);
  const specs=G.titEq[R.k],sl=F('slotsFor')(specs.length),nu=specs.map((x,i)=>F('mkUnit')(x,0,sl[i]));
  if(window.Creat)Creat.pre(nu.map(x=>x.tpl.id));
  G.units=nu.concat(G.units);if(V)nu.forEach(x=>{x.m=F('buildChar')(x)});
  if(window.Camps)try{Camps.depart(G)}catch(e){console.warn('Titans (chef) :',e)}
  /* le titan reprend son souffle : fureur à zéro, cataclysme annulé, il laisse la nouvelle équipe se placer */
  if(u&&!u.dead){R.fur=0;u.tC=0;u.en=0;u.tm=0;majAtq(u,R);pop(u,'REPREND SON SOUFFLE','info')}
  G.t0=1e9;
  if(V)F('waveIntro')(nu);
  F('render')();
  F('later')(()=>{if(J('G')!==G)return;G.waving=false;nu.forEach(x=>x.tpl.onStart&&x.tpl.onStart(x));F('next')()},V?1800:200);
 },V?2300:200);
 return true;
}
/* ====================== mécaniques ====================== */
function tourAnnonce(u,txt,ban,sub,col){
 pop(u,txt,'debuff');if(J('V')){if(ban)F('banner')(ban,1,sub);if(u.m){F('ringFx')(F('upos')(u),col||'#ff8a2a',9,900);F('burstAt')(F('wp')(u,2.6),col||'#ffb347',20,1)}}
 F('sfx')('buff');F('render')();F('later')(()=>F('endTurn')(u),1100);
}
function cataclysme(u){
 const G=J('G'),R=G.tit,t=TI(R.id),pv=foes(u).find(x=>has(x,'taunt'));R.cata++;u.tC=0;
 if(pv){log(`${Nn(pv)} encaisse seul ${t.cata} !`);hit(u,pv,REG.coupProv/.55)}
 else{log(`<b>${t.cata}</b> s’abat sur toute ton équipe !`);foes(u).forEach(x=>hit(u,x,REG.coupTous/.55))}
 if(J('V')){F('shake')(900);F('flash')(t.col+'55')}
}
function carapace(u,R){
 if(u.dead)return;shield(u,REG.carapace);u.tCar=1;pop(u,'CARAPACE DE SCORIES','buff');log(`${Nn(u)} se couvre d’une <b>carapace de scories</b> : elle renvoie ${Math.round(REG.carapaceRenvoi*100)} % des coups tant qu’elle tient.`);
 if(J('V')&&u.m){F('burstAt')(F('wp')(u,2),'#ff6a1a',16,1);F('smoke')(F('wp')(u,1.5),5,'#2a1a14',2,.8)}
}
/* surveille : phases, garde brisée, carapace brisée (après chaque affichage et au début de ses tours) */
function veille(){
 const G=J('G');if(!G||G.kind!=='tit'||G.over||!G.tit)return;const R=G.tit,u=titan(G),V=J('V');if(!u||u.dead)return;let ch=0;const t=TI(R.id);
 if(u.tC>0){const d=u.tH0-(u.hp+u.sh);if(d>=R.rup){u.tC=0;u.en=0;R.brises++;ch=1;addEff(u,'defDown',REG.sonne);tmv(u,-50,true);pop(u,'TITAN SONNÉ','debuff');
  log(`<b>${t.nom} est sonné !</b> ${t.cata} retombe à vide (DÉF▼, −25 % de jauge).`);F('sfx')('crit');if(V){F('banner')('Titan sonné !',0,t.cata+' est brisé');F('flash')();F('shake')(500)}}}
 if(u.tCar&&!u.sh){u.tCar=0;ch=1;addEff(u,'defDown',2);pop(u,'CARAPACE BRISÉE','debuff');log(`<b>La carapace de ${Nn(u)} vole en éclats !</b> Il est à découvert (DÉF▼).`);F('sfx')('crit');if(V)F('banner')('Carapace brisée',0,'Gorgefonte est à découvert')}
 if(R.ph===1&&u.hp<u.max*REG.phases[0]){R.ph=2;R.phM*=REG.ph2;majAtq(u,R);ch=1;log(`<b>Phase 2</b> — ${t.nom} se met en colère : il frappe plus fort.`);if(V)F('banner')(t.nom+' se met en colère',1,'Phase 2');F('sfx')('debuff');if(R.id==='gorgefonte')carapace(u,R)}
 if(R.ph===2&&u.hp<u.max*REG.phases[1]){R.ph=3;R.phM*=REG.ph3;majAtq(u,R);ch=1;log(`<b>Phase 3</b> — Fureur du titan : il joue plus souvent et son cataclysme ne prévient plus qu’un tour avant.`);if(V)F('banner')('Fureur du titan',1,'Phase 3');F('sfx')('debuff');if(R.id==='gorgefonte')carapace(u,R)}
 if(ch)F('render')();
}
const plusFort=u=>foes(u).slice().sort((a,b)=>b.atk-a.atk)[0],plusBlesse=u=>foes(u).slice().sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
/* mécanique propre : action gratuite en début de tour, ou tour entier (renvoie vrai) */
function propre(u,R){
 const t=TI(R.id),V=J('V');
 if(R.id==='gorgefonte'){if(u.tT%REG.carapaceCycle===1&&!u.sh)carapace(u,R);return false}
 if(R.id==='ondulame'){
  const mq=foes(u).find(x=>x.tMq);
  if(mq){mq.tMq=0;
   const bas=mq.hp<mq.max*REG.mareeSeuil&&!mq.sh;
   if(V&&mq.m){F('ringFx')(F('upos')(mq),'#3ac8ff',4,800);F('burstAt')(F('wp')(mq,1),'#8fe0ff',22,0);F('shake')(500)}
   if(bas){log(`<b>${t.nom} engloutit ${Nn(mq)} !</b>`);pop(mq,'ENGLOUTI','crit');dmg(mq,mq.hp+mq.sh,false,'englouti')}
   else{log(`${t.nom} tente d’engloutir ${Nn(mq)}, qui résiste.`);dmg(mq,Math.max(1,Math.round(mq.max*REG.mareeCoup*(has(mq,'defUp')?.5:1))),false,'marée')}
   F('sfx')('crit');F('render')();F('later')(()=>F('endTurn')(u),1000);return true}
  if(u.tT%REG.maree===1){const x=plusBlesse(u);if(x){x.tMq=1;pop(x,'MARQUÉ PAR LA MARÉE','debuff');log(`${t.nom} fixe ${Nn(x)} : <b>il l’engloutira à son prochain tour</b> s’il est sous ${Math.round(REG.mareeSeuil*100)} % de PV.`);if(V)F('banner')('Marqué par la marée',1,x.tpl.name+' : soigne-le ou protège-le')}}
  return false}
 if(R.id==='sylvorne'){
  if(!has(u,'burn')&&!has(u,'scandal')&&u.hp<u.max){const v=Math.round(u.max*REG.seve);u.hp=Math.min(u.max,u.hp+v);pop(u,'SÈVE +'+nb(v),'heal')}
  if(R.ph>=2&&u.tT%REG.racines===0){const x=plusFort(u);if(x){addEff(x,'stun',1);log(`Les racines de ${t.nom} immobilisent ${Nn(x)}.`);if(V&&x.m)F('burstAt')(F('wp')(x,.4),'#8be04a',14,1)}}
  return false}
 if(R.id==='aurelith'){
  if(u.tMir){u.tMir=0;pop(u,'FIN DU MIROIR','info')}
  if(u.tT%REG.miroir===2){u.tMir=1;log(`<b>${t.nom} devient miroir</b> : jusqu’à son prochain tour, il renvoie ${Math.round(REG.miroirRenvoi*100)} % des dégâts.`);tourAnnonce(u,'MIROIR SOLAIRE','Miroir solaire','Il renvoie '+Math.round(REG.miroirRenvoi*100)+' % des dégâts jusqu’à son prochain tour','#ffd166');return true}
  return false}
 if(R.id==='noctherax'){
  R.ecl--;
  if(R.ecl<=0){R.ecl=REG.eclipse;log(`<b>Éclipse !</b> ${t.nom} avale la lumière : tes dragons perdent leur énergie et leurs bonus.`);
   foes(u).forEach(x=>{x.en=0;x.eff=x.eff.filter(e=>!J('EFF')[e.k].buff);x.sh=0;pop(x,'ÉCLIPSE','debuff')});
   if(V){F('flash')('#1a0a2a99');F('shake')(600)}tourAnnonce(u,'ÉCLIPSE','Éclipse','Énergie et bonus effacés · prochaine dans '+REG.eclipse+' tours','#b07dff');return true}
  return false}
 return false;
}
/* décision du titan (avant aiTurn) ; vrai = le tour est pris en charge */
function ia(u){
 const G=J('G');if(!G||G.kind!=='tit'||G.over||!G.tit)return false;
 if(u.team===0)return E.iaJoueur?!!E.iaJoueur(u,{J,F,G}):false;
 if(!u.titan)return false;veille();if(u.dead)return false;
 const R=G.tit,t=TI(R.id),use=(k,x)=>{F('use')(k,x);return true};
 u.tT++;R.tours++;R.fur=Math.min(REG.fureurMax,R.fur+REG.fureur);majAtq(u,R);u.en=0;
 if(R.ph>=3)tmv(u,REG.ph3Jauge,true);
 const vs=F('targets')(u,'basic');if(!vs.length)return false;
 const cible=()=>vs.slice().sort((a,b)=>a.hp/a.max-b.hp/b.max+(rnd()-.5)*.3)[0];
 /* cataclysme en cours */
 if(u.tC>0){u.tC--;if(u.tC===0){u.en=100;const pv=foes(u).find(x=>has(x,'taunt'));return use('ult',pv||vs[0])}
  log(`${t.nom} gonfle toujours sa force : <b>${t.cata} au prochain tour !</b>`);tourAnnonce(u,t.cata.toUpperCase()+' : 1 TOUR',t.cata,'Au prochain tour · inflige-lui '+nb(R.rup)+' PV ou provoque-le',t.col);return true}
 if(propre(u,R))return true;
 if(u.tT>=REG.tour1&&(u.tT-REG.tour1)%REG.cycle===0){u.tC=R.ph>=3?1:REG.charge;u.tH0=u.hp+u.sh;
  log(`${t.nom} prépare <b>${t.cata}</b> : il frappe dans ${u.tC} tour${u.tC>1?'s':''}. Inflige-lui ${nb(R.rup)} PV pour le sonner, ou mets devant un dragon qui PROVOQUE.`);
  tourAnnonce(u,t.cata.toUpperCase(),t.cata,`Dans ${u.tC} tour${u.tC>1?'s':''} · inflige-lui ${nb(R.rup)} PV ou provoque-le`,t.col);return true}
 if(u.cd===0)return use('special',t.sp.t==='enemy'?cible():u);
 return use('basic',cible());
}
/* repères sur la fiche de vie */
function marques(u){
 const G=J('G');if(!G||G.kind!=='tit'||!G.tit||u.dead)return'';const R=G.tit,sh=F('SHORT')(),ch=(x,c,ti)=>`<span class="ef ${c} ti-m" title="${ti||''}">${x}</span>`;
 if(!R.vq&&!G.over){R.vq=1;setTimeout(()=>{const g=J('G');if(g&&g.tit){g.tit.vq=0;veille()}},0)}
 if(u.team===0)return u.tMq?ch(sh?'MARÉE':'MARQUÉ : ENGLOUTI SOUS 50 %','debuff ti-urg','Soigne-le au-dessus de 50 % ou protège-le'):'';
 if(!u.titan)return'';const t=TI(R.id);let h='';
 if(u.tC>0){const d=Math.max(0,u.tH0-(u.hp+u.sh)),p=Math.min(100,Math.round(d/R.rup*100));h+=ch(sh?`${t.cata.split(' ')[0].toUpperCase()} ${u.tC} · ${p}%`:`${t.cata.toUpperCase()} DANS ${u.tC} · SONNER ${p} %`,'debuff ti-urg',`Inflige-lui ${nb(R.rup)} PV avant qu’il frappe, ou provoque-le`)}
 else{const n=u.tT<REG.tour1?REG.tour1-u.tT:REG.cycle-((u.tT-REG.tour1)%REG.cycle);if(!sh||n<=2)h+=ch(sh?`CATA. ${n}`:`${t.cata.toUpperCase()} DANS ${n+1}`,n<=1?'debuff ti-urg':'debuff')}
 h+=ch(`FUREUR +${Math.round(R.fur*100)} %`,R.fur>=1?'debuff ti-urg':'debuff','Monte à chacun de ses tours ; retombe à zéro quand une nouvelle équipe entre');
 if(!sh||R.ph>1)h+=ch('PHASE '+R.ph,'debuff');
 if(R.id==='gorgefonte'&&u.tCar&&u.sh)h+=ch(sh?'CARAPACE':'CARAPACE · RENVOI 30 %','buff','Brise la protection pour le mettre à découvert');
 if(R.id==='aurelith'&&u.tMir)h+=ch(sh?'MIROIR':'MIROIR · RENVOIE 50 %','buff ti-urg','Ne frappe pas fort tant que le miroir est là');
 if(R.id==='noctherax')h+=ch(sh?`ÉCLIPSE ${R.ecl}`:`ÉCLIPSE DANS ${R.ecl}`,R.ecl<=1?'debuff ti-urg':'debuff','Lance tes ultimes avant');
 if(R.id==='sylvorne')h+=has(u,'burn')||has(u,'scandal')?ch(sh?'SÈVE TARIE':'SÈVE TARIE','debuff ti-ok'):ch(sh?'SÈVE':'SÈVE +'+pc(REG.seve)+' %/TOUR','buff','BRÛLURE ou POISON l’empêchent de se soigner');
 return h;
}
/* ====================== fin de l'assaut ====================== */
const somme=a=>a.reduce((x,y)=>x+y,0);
function conseil(R){
 if(R.cata>R.brises&&R.cata>0)return`Quand le titan prépare son cataclysme, frappe-le fort (${nb(R.rup)} PV le sonnent) ou mets devant un dragon qui PROVOQUE.`;
 if(R.fur>=1)return'La fureur monte à chacun de ses tours : garde tes ultimes pour une phase où il est sonné ou à découvert, et fais tourner tes équipes.';
 return'Monte tes dragons et partage-les mieux : trois équipes moyennes valent souvent mieux qu’une très forte et deux vides.';
}
function fin(win){
 const G=J('G'),SV=J('SV'),R=G.tit,c=prog(),t=TI(R.id),p=R.p,P=REG.paliers[p];
 const tot=somme(R.deg),part=Math.min(1,tot/R.max),first=win&&vaincus(t.k)<=p;
 if(c.j.d!==jour())c.j={d:jour(),n:0};const compte=(c.j.n|0)<REG.tentatives;if(compte)c.j.n=(c.j.n|0)+1;
 const D=REG.degats[p],rw={tit:1,win,first,part,deg:R.deg.slice(),tot,compte,gold:0,gems:0,steel:0,pearl:0,medal:0,chest:null,gear:null};
 if(compte){rw.gold+=Math.round(D.gold*part);rw.steel+=Math.round(D.steel*part);rw.gems+=Math.floor(D.gems*part);rw.medal+=Math.round((D.medal||0)*part);if(part>=REG.piece)rw.gear=F('rollGear')(Math.min(3,p+1),[11,10])}
 if(first){const A=REG.premiere[p];rw.gold+=A.gold;rw.gems+=A.gems;rw.steel+=A.steel;rw.pearl+=A.pearl;rw.medal+=A.medal||0;rw.chest=J('CH')[A.chest]?A.chest:'or';if(!rw.gear)rw.gear=F('rollGear')(A.tier,[11,10]);c.p[t.k]=p+1}
 const b=c.best[t.k]=Array.isArray(c.best[t.k])?c.best[t.k]:[];const nouveau=part>(b[p]||0);if(nouveau)b[p]=Math.round(part*10000)/10000;rw.record=nouveau;
 SV.gold+=rw.gold;SV.gems+=rw.gems;SV.steel+=rw.steel;SV.pearl+=rw.pearl;SV.medal=(SV.medal|0)+rw.medal;if(rw.chest)SV.chests[rw.chest]=(SV.chests[rw.chest]|0)+1;
 if(win)F('qct')('boss');
 G.rew=rw;F('save')();E.pend={win,k:t.k,p,first,rew:rw,conseil:win?'':conseil(R)};
}
function degTxt(G){
 const R=G.tit,r=G.rew||{},t=TI(R.id);
 return R.deg.map((d,i)=>`Équipe ${i+1} : <b>${nb(d)}</b> (${pc(d/R.max)} %)`).join(' · ')+` · total <b>${pc(Math.min(1,somme(R.deg)/R.max))} %</b> des PV de ${t.nom}${r.record?' · nouveau record':''}.`;
}
function finBox(){
 const G=J('G'),r=G.rew||{},R=G.tit,t=TI(R.id),P=REG.paliers[R.p],curLt=F('curLt'),CH=J('CH');
 const ch=r.chest?`<div class="lt new" style="animation-delay:.2s"><span class="chest sm" style="--c:${CH[r.chest].c}"><i></i></span><span><b>${CH[r.chest].n}</b></span></div>`:'';
 const loot=`<div class="loot">${curLt(r.gold,'','or')}${curLt(r.gems,'','gemmes',.12)}${curLt(r.pearl,'pe','perles',.16)}${curLt(r.medal,'md','médailles',.18)}${ch}${curLt(r.steel,'st','acier',.25)}${r.gear?F('gearLt')(r.gear,.3):''}</div>`;
 const pas=r.compte?'':`<p class="story">Tu as déjà reçu ${REG.tentatives} fois aujourd’hui les récompenses de dégâts : celles-ci ne comptent pas.</p>`;
 const act=`<div class="rowb"><button class="btn big" data-go="tit">Antre des Titans</button><button class="btn ghost" data-x="tit:re">Relancer l’assaut</button></div>`;
 if(r.win)return`<div class="endbox t0"><h2>${t.nom} est abattu !</h2><p class="story">${degTxt(G)}</p>${r.first?`<p class="story">Palier ${P.n} vaincu pour la première fois${R.p+1<REG.paliers.length?` : le palier ${REG.paliers[R.p+1].n} s’ouvre.`:'. Tu as dompté ce titan.'}</p>`:''}${pas}${loot}${act}</div>`;
 return`<div class="endbox t1"><h2>Assaut terminé</h2><p>${degTxt(G)} <b>Conseil :</b> ${E.pend&&E.pend.conseil||conseil(R)}</p>${pas}${loot}${act}</div>`;
}
/* l'écran de gains écrit « Épreuve · mission 1 » pour les sortes qu'il ne connaît pas : on corrige le sous-titre */
function butin(h,G){
 if(G&&G.kind==='dj'&&typeof h==='string'&&G.xd&&G.fl>10)return h.replace('niveau '+G.fl*10,'niveau '+G.xd.L);
 if(!G||G.kind!=='tit'||typeof h!=='string'||!G.tit)return h;const t=TI(G.tit.id),r=G.rew||{};
 return h.replace(/Épreuve · mission \d+/,`Antre des Titans · ${t.nom} · palier ${REG.paliers[G.tit.p].n}`).replace('<span class="bt-badge">Première réussite</span>',r.first?'<span class="bt-badge">Première victoire</span>':r.record?'<span class="bt-badge">Nouveau record</span>':'');
}
const etiquette=G=>{const R=G.tit;if(!R)return'Titan';const t=TI(R.id);return F('SHORT')()?`${t.nom} ${REG.paliers[R.p].n} · éq. ${R.k+1}/${R.n}`:`Antre des Titans · ${t.nom} palier ${REG.paliers[R.p].n} · équipe ${R.k+1}/${R.n}`};
/* bandeau du haut pendant l'assaut : équipes, dégâts, PV du titan avec les seuils de phase */
function hud(){
 const S=J('S'),G=J('G');let el=document.getElementById('ti-hud');const on=S.screen==='battle'&&G&&G.kind==='tit'&&G.tit&&!G.over;
 document.body.classList.toggle('ti-fight',!!on);if(!on){if(el)el.remove();return}
 if(!el){el=document.createElement('div');el.id='ti-hud';document.body.appendChild(el)}
 const hd=document.querySelector('header.top');if(hd){const b=hd.getBoundingClientRect().bottom;el.style.top=(b>0?Math.round(b)+6:0)+'px'}/* juste sous la barre du haut */
 const R=G.tit,u=titan(G)||G.units.find(x=>x.titan),hp=u?Math.max(0,u.hp)/u.max:0;
 el.innerHTML=`<div class="ti-hb"><i style="width:${(hp*100).toFixed(2)}%"></i>${REG.phases.map(x=>`<s style="left:${x*100}%"></s>`).join('')}<b>${pc(hp)} %</b></div><div class="ti-eq">${R.deg.map((d,i)=>`<span class="${i<R.k?'ko':i===R.k?'on':''}">É${i+1}<small>${pc(d/R.max)} %</small></span>`).join('')}</div>`;
}

/* ====================== l'écran de l'Antre ====================== */
const E={live:false,gen:0,root:null,m:null,mk:'',tw:[],skip:0,cine:0,pend:null,msg:null,prev:'',w:0,h:0,prep:0,ed:0,a:0,ent:0,iaJoueur:null,dist:17,zoom:0};
const anim=(dur,fn,ease=sm)=>new Promise(r=>E.tw.push({t:0,dur,fn,ease,r}));
const pause=ms=>anim(ms,()=>{});
function cine(on){E.cine=on;document.body.classList.toggle('ti-cine',!!on);if(!on)E.skip=0}
function msg(t,s,cls){E.msg=t?{t,s,cls}:null;montreMsg()}
function montreMsg(){const el=document.querySelector('.ti-msg');if(!el)return;const m=E.msg;el.className='ti-msg'+(m?' on '+(m.cls||''):'');if(m)el.innerHTML=`<h2>${m.t}</h2>${m.s?`<p>${m.s}</p>`:''}`}
function fondu(on){const el=document.querySelector('.ti-fade');if(el)el.classList.toggle('on',!!on)}
const choisi=()=>TI(prog().sel)||TIT[0];
const palChoisi=k=>{const c=prog(),v=c.pal[k];return clamp(v==null?vaincus(k):v|0,0,Math.min(vaincus(k),REG.paliers.length-1))};
/* le titan dans son monde */
function scene(k,entree){
 const t=TI(k),T3=J('T3');
 if(E.m){F('rm')(E.m.outer);E.m=null}
 F('viewClear')(t.monde);
 E.root=new THREE.Group();T3.view.add(E.root);
 const m=F('buildModel')(t.look,1,2*REG.taille);m.base.visible=false;m.outer.position.set(0,0,-2);m.outer.rotation.y=0;m.ph0=Math.random()*9;E.root.add(m.outer);E.m=m;E.mk=k;
 const c=new THREE.Color(t.col),mat=new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.5,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
 const r=new THREE.Mesh(new THREE.RingGeometry(6,6.4,80),mat);r.rotation.x=-PI/2;r.position.set(0,.06,-2);E.root.add(r);E.ring=r;
 const L=new THREE.PointLight(t.col,1.6,40,1.3);L.position.set(0,6,3);E.root.add(L);E.lum=L;
 E.dist=17;if(entree)return sortieDeTerre();
}
async function sortieDeTerre(){
 const g=++E.gen,m=E.m,t=TI(E.mk);if(!m)return;cine(1);const u={m,team:1,dead:false,tpl:F('byId')(t.id),eff:[],sh:0,en:0};
 m.outer.position.y=-16;msg(t.nom,t.ep,'titre');F('sfx')('cast',t.el);F('shake')(1600);
 const pos=new THREE.Vector3(0,.2,-2);
 await anim(1900,p=>{m.outer.position.y=-16*(1-eo(p));if(Math.random()<.35){F('burstAt')(pos.clone().add(new THREE.Vector3(rd(-6,6),0,rd(-4,4))),'#c9bfa8',3,1)}if(Math.random()<.12)F('smoke')(pos.clone().add(new THREE.Vector3(rd(-5,5),.4,rd(-3,3))),2,'#3a3430',2.2,.6)});
 if(g!==E.gen)return;m.outer.position.y=0;F('ringFx')(pos,t.col,12,900);F('burstAt')(pos.clone().setY(1),t.col,24,3);F('flash')(t.col+'44');F('roar')(u);F('sfx')('ult');
 await pause(1500);if(g!==E.gen)return;msg(null);cine(0);F('render')();
}
async function lancer(){
 const t=choisi(),p=palChoisi(t.k);if(E.cine||!equipes().some(x=>x.length)||p>vaincus(t.k))return;
 E.prep=0;if(!J('V')||!E.live){combat(t.k,p);return}
 const g=++E.gen;cine(1);F('render')();const m=E.m;if(m){F('roar')({m,team:1,dead:false,tpl:F('byId')(t.id),eff:[],sh:0,en:0});F('shake')(700)}
 msg('À l’assaut !',`${t.nom} · palier ${REG.paliers[p].n}`,'titre');F('sfx')('swipe');
 const d0=E.dist;await anim(1300,p_=>{E.dist=lerp(d0,7,ei(p_))},e=>e);if(g!==E.gen)return;fondu(1);await pause(450);if(g!==E.gen||!E.live)return;
 msg(null);cine(0);combat(t.k,p);
}
const ei=e=>e*e;
async function retour(P){
 const g=E.gen,t=TI(P.k);cine(1);
 await pause(400);if(g!==E.gen)return;
 if(P.win){if(E.m){E.m.outer.position.y=0;F('burstAt')(new THREE.Vector3(0,3,-2),t.col,26,3)}msg(P.first?'Titan abattu !':'Victoire',P.first?`Palier ${REG.paliers[P.p].n} vaincu pour la première fois`:`${t.nom} retombe dans son sommeil`,'vic');F('sfx')(P.first?'lvl':'coin')}
 else{F('shake')(400);F('sfx')('debuff');msg('Assaut terminé',`${pc(P.rew?P.rew.part:0)} % de ses PV · ${P.conseil}`,'def')}
 await pause(P.win?2400:3400);if(g!==E.gen)return;msg(null);cine(0);F('render')();
}
function entrer(){
 if(ouvert()&&window.Histoire&&Histoire.page)try{Histoire.page('titans')}catch(e){}/* page « Titans » des Chroniques */
 const T3=J('T3');E.live=true;E.gen++;E.tw=[];E.skip=0;E.w=0;E.m=null;E.mk='';E.prep=0;
 const t=choisi();scene(t.k,false);
 const P=E.pend;E.pend=null;
 if(P)retour(P);else if(ouvert()&&E.prev!=='battle')sortieDeTerre();
 ecoute();
}
function sortir(){
 E.live=false;E.gen++;E.tw=[];cine(0);E.msg=null;E.prep=0;fondu(0);
 if(E.m){F('rm')(E.m.outer);E.m=null}if(E.root){F('clr')(E.root);F('rm')(E.root);E.root=null}E.lum=null;E.ring=null;
}
function apres(){
 if(!B)return;const S=J('S'),V=J('V'),on=!!(V&&S.screen==='tit');
 if(on&&!E.live)entrer();else if(!on&&E.live)sortir();
 if(on){montreMsg();if(E.cine)document.body.classList.add('ti-cine')}
 hud();E.prev=S.screen;
}
const actif=()=>!!(E.live&&B&&J('V')&&J('S').screen==='tit');
function camSize(){
 const T3=J('T3'),c=T3.camera,w=J('ZW'),h=J('ZH'),fov=h<=480?54:48,ox=h<=480?-w*.17:w>=760?-w*.13:0,oy=(w<760&&h>480)?h*.22:0;
 if(E.w!==w||E.h!==h||!c.view||!c.view.enabled||c.view.offsetX!==ox||c.view.offsetY!==oy||c.fov!==fov){T3.renderer.setSize(w,h,false);c.aspect=w/h;c.fov=fov;c.setViewOffset(w,h,ox,oy,w,h);c.updateProjectionMatrix();E.w=w;E.h=h}
}
function frame(t,dt){
 const T3=J('T3'),c=T3.camera;camSize();
 for(let k=E.tw.length-1;k>=0;k--){const w=E.tw[k];w.t+=E.skip?w.dur:dt;const p=Math.min(1,w.t/w.dur);w.fn(w.ease(p));if(p>=1){const j=E.tw.indexOf(w);if(j>=0)E.tw.splice(j,1);w.r()}}
 F('stepFx')(t,dt);if(!E.live)return;
 E.a=Math.sin(t*.09)*.42;
 const D=E.dist,y=4.2+(17-D)*.12;c.position.set(Math.sin(E.a)*D,y,-2+Math.cos(E.a)*D);
 if(T3.shake>0){T3.shake-=dt;c.position.x+=(Math.random()-.5)*.5;c.position.y+=(Math.random()-.5)*.5}
 c.lookAt(0,5.2,-2);
 if(E.m)F('idleAnim')(E.m,t+E.m.ph0,c.position);
 if(E.ring)E.ring.rotation.z=t*.12;if(E.lum)E.lum.intensity=1.4+Math.sin(t*1.7)*.25;
 if(E.m&&Math.random()<.05){const p=new THREE.Vector3(rd(-4,4),rd(1,9),-2+rd(-2,2));F('burstAt')(p,TI(E.mk).col,1,1)}
 F('draw')(c);
}
let ecoutes=0;
function ecoute(){
 if(ecoutes)return;ecoutes=1;const cv=J('T3').renderer.domElement;if(!cv)return;
 cv.addEventListener('pointerdown',()=>{if(actif()&&E.cine)E.skip=1});
 addEventListener('keydown',e=>{if(!actif()||(e.target&&e.target.matches&&e.target.matches('input,textarea')))return;const k=e.key;
  if(E.cine){if(k==='Escape'||k===' '||k==='Enter'){E.skip=1;e.preventDefault()}return}
  if(E.prep&&k==='Escape'){E.prep=0;F('render')();e.preventDefault()}});
}
/* choix d'un autre titan : nouveau monde, nouvelle sortie de terre */
function choisir(k){
 const t=TI(k);if(!t||E.cine)return;const c=prog();if(c.sel===t.k&&E.mk===t.k)return;c.sel=t.k;F('save')();
 if(J('V')&&E.live){scene(t.k,true)}F('render')();
}
/* ====================== préparation des trois équipes ====================== */
function basculer(id){
 const SV=J('SV'),c=prog();if(!SV.owned[id])return;const e=E.ed|0;
 const ou=c.eq.findIndex(t=>t.includes(id));
 if(ou===e){c.eq[e]=c.eq[e].filter(x=>x!==id)}
 else{if(ou>=0)c.eq[ou]=c.eq[ou].filter(x=>x!==id);const T=c.eq[e].filter(x=>SV.owned[x]);if(T.length>=REG.parEquipe){E.note=`L’équipe ${e+1} est pleine : retire d’abord un dragon.`;if(ou>=0)c.eq[ou].push(id);return}T.push(id);c.eq[e]=T;E.note=ou>=0?`${F('byId')(id).name} quitte l’équipe ${ou+1} pour l’équipe ${e+1}.`:''}
}
function reprise(){
 const SV=J('SV'),c=prog(),cur=SV.tmi|0,src=[0,1,2].map(i=>i===cur?SV.team:(Array.isArray(SV.tms)&&SV.tms[i])||[]),vus={};
 c.eq=src.slice(0,REG.equipes).map(t=>(t||[]).filter(id=>{if(!SV.owned[id]||vus[id])return false;vus[id]=1;return true}).slice(0,REG.parEquipe));
 while(c.eq.length<REG.equipes)c.eq.push([]);
 const n=c.eq.filter(t=>t.length).length;E.note=n?`Équipes enregistrées reprises (${n}). Un dragon présent dans deux équipes n’est gardé que dans la première.`:'Tu n’as pas encore d’équipes enregistrées : utilise les boutons 1, 2, 3 de « Mes dragons ».';
}
function remplir(){
 const SV=J('SV'),c=prog(),pOwn=F('pOwn'),all=Object.keys(SV.owned).sort((a,b)=>pOwn(b)-pOwn(a));
 c.eq=[0,1,2].slice(0,REG.equipes).map(i=>all.slice(i*REG.parEquipe,(i+1)*REG.parEquipe));E.note='Les plus forts d’abord : équipe 1, puis 2, puis 3.';
}
function prepa(){
 const SV=J('SV'),c=prog(),eq=equipes(),byId=F('byId'),pic=F('pic'),pOwn=F('pOwn'),e=E.ed|0,SHORT=F('SHORT')(),elChip=F('elChip');
 const ou={};eq.forEach((t,i)=>t.forEach(id=>ou[id]=i));
 const cols=eq.map((t,i)=>{const p=t.reduce((a,id)=>a+pOwn(id),0);return`<button class="ti-col${i===e?' on':''}" data-x="tit:ed:${i}"><b>Équipe ${i+1}</b><span class="ti-cp">${Array.from({length:REG.parEquipe},(_,k)=>t[k]?pic(byId(t[k])):'<i class="ti-vide"></i>').join('')}</span><small>${t.length}/${REG.parEquipe}${t.length?` · puissance ${nb(p)}`:' · vide'}</small></button>`}).join('');
 const ids=Object.keys(SV.owned).sort((a,b)=>pOwn(b)-pOwn(a));
 const pk=ids.map(id=>{const k=byId(id),o=SV.owned[id],j=ou[id],on=j===e,pris=j!=null&&!on;return`<button class="pk ti-pk${on?' on':''}${pris?' ti-pris':''}" data-x="tit:pk:${id}" title="${k.name}">${pic(k)}<b>${k.name}</b><small>Niv. ${o.l} · ${pOwn(id)}</small>${window.Etoiles?Etoiles.mini(o.s):''}${elChip(k)}${pris?`<i class="ti-tag">Équipe ${j+1}</i>`:''}</button>`}).join('');
 const nb_=eq.filter(t=>t.length).length;
 return`<div class="ti-eq"><div class="ti-eqin"><div class="ti-eqh"><h3>Tes équipes pour l’assaut <small>${nb_}/${REG.equipes} prêtes</small></h3><button class="btn" data-x="tit:prep:0">Terminé</button></div>
 <p class="ti-eqs">Les équipes entrent l’une après l’autre ; chacune se bat jusqu’à tomber. Un dragon ne sert que dans une seule équipe. Le premier dragon de chaque équipe est son chef. Touche une équipe, puis des dragons.</p>
 <div class="ti-cols">${cols}</div>
 <div class="tq"><button class="chip" data-x="tit:rep">Reprendre mes équipes 1, 2, 3</button><button class="chip" data-x="tit:auto">Remplir : les plus forts</button><button class="chip" data-x="tit:vide">Vider l’équipe ${e+1}</button></div>${E.note?`<p class="sub tqn">${E.note}</p>`:''}
 <div class="pick">${pk}</div>
 <div class="rowb"><button class="btn big" data-x="tit:go"${nb_?'':' disabled'}>Lancer l’assaut</button></div></div></div>`;
}
function vue(){
 const SV=J('SV'),V=J('V'),nav=F('nav'),pic=F('pic'),byId=F('byId'),SHORT=F('SHORT')();
 if(!ouvert())return nav('Antre des Titans')+`<div class="ti"><aside class="ti-p lock"><div class="ti-h"><span class="ti-n">Antre des Titans</span><span class="ti-s lock">Fermé</span></div><p class="ti-t">Le sol tremble sous l’Antre : cinq titans y dorment. 🔒 <b>${ferme()}</b>.</p><div class="ti-a"><button class="btn big" data-go="camp">Campagne</button></div></aside><div class="ti-msg"></div><div class="ti-fade"></div></div>`;
 const t=choisi(),v=vaincus(t.k),p=palChoisi(t.k),P=REG.paliers[p],c=prog(),eq=equipes(),nbq=eq.filter(x=>x.length).length,best=(c.best[t.k]||[])[p]||0,done=p<v;
 const A=REG.premiere[p],D=REG.degats[p],CH=J('CH'),rest=restantes();
 const pals=REG.paliers.map((x,i)=>{const kk=i<v?'done':i===v?'cur':'lock';return`<button class="ti-pal ${kk}${i===p?' on':''}" data-x="tit:pal:${i}"${kk==='lock'?' disabled':''} aria-label="Palier ${x.n}">${x.n}</button>`}).join('');
 const pv=pvMax(t.k,p);
 const btn=!nbq?'<button class="btn big" data-x="tit:prep:1">Préparer les équipes</button>':`<button class="btn big" data-x="tit:go">Lancer l’assaut</button>`;
 return nav('Antre des Titans')+`<div class="ti"><aside class="ti-p" aria-live="polite" style="--tc:${t.col}">
 <div class="ti-h"><span class="ti-n">${t.nom}<small> ${t.ep}</small></span><span class="ti-s ${done?'done':'cur'}">${done?'Palier vaincu':'À abattre'}</span></div>
 ${SHORT?'':`<p class="ti-tx">${t.txt}</p>`}
 <div class="ti-pals"><span>Palier</span>${pals}<small>niveau ${P.L} · ${nb(pv)} PV</small></div>
 <p class="ti-rg"><b>${t.meca.n}</b>${t.meca.d}</p>
 <details class="ti-reg"${SHORT?'':' open'}><summary>Règles de tous les titans</summary><p>Fureur : +${Math.round(REG.fureur*100)} % d’attaque à chacun de ses tours, remise à zéro quand une équipe entre. Phases à ${Math.round(REG.phases[0]*100)} % et ${Math.round(REG.phases[1]*100)} % de PV. <b>${t.cata}</b> est annoncé ${REG.charge} tours avant (1 en phase 3) : inflige-lui ${nb(rupt(t.k,p))} PV pendant la charge pour le sonner, ou un dragon qui PROVOQUE l’encaisse seul. Peau de titan : un coup ne lui retire jamais plus de ${Math.round(REG.plafond*100)} % de ses PV ; brûlure, poison et renvois ne lui font que ${Math.round(REG.peau*100)} %.</p></details>
 <p class="ti-r">${done?'Déjà vaincu':'1re victoire'} : ${done?'—':`<b>${nb(A.gold)} or</b> · <b>${A.gems} gemmes</b> · <b>${A.medal} médailles</b> · ${A.pearl} perles · ${CH[A.chest]?CH[A.chest].n.toLowerCase():''}`}<br>Dégâts (100 % des PV) : <b>${nb(D.gold)} or</b> · ${D.gems} gemmes · <b>${D.medal} médailles</b> · ${D.steel} acier · ${rest}/${REG.tentatives} tentatives récompensées aujourd’hui${best?` · record ${pc(best)} %`:''}</p>
 <div class="ti-tm">${eq.map((x,i)=>`<span class="ti-tmp" title="Équipe ${i+1}"><em>${i+1}</em>${x.length?x.map(id=>pic(byId(id))).join(''):'<i class="ti-vide"></i>'}</span>`).join('')}<button class="btn ghost ti-tmb" data-x="tit:prep:1">${SHORT?'Équipes':'Changer les équipes'}</button></div>
 <div class="ti-a">${btn}</div></aside>
 <nav class="ti-g" aria-label="Titans">${TIT.map(x=>{const vv=vaincus(x.k);return`<button class="${x.k===t.k?'on':''}" data-x="tit:sel:${x.k}" style="--tc:${x.col}" aria-label="${x.nom}">${pic(byId(x.id))}<small>${vv}/${REG.paliers.length}</small></button>`}).join('')}</nav>
 <div class="ti-msg" aria-live="polite"></div><div class="ti-fade"></div><button class="btn ghost ti-skip" data-x="tit:skip">Passer ›</button>${E.prep?prepa():''}</div>`;
}
/* boutons data-x="tit:…" */
function x(a,b,r){
 const c=prog();
 if(E.cine&&(a==='sel'||a==='prep'||a==='pal'||a==='ed')){/* animation en cours : on l'abrège, puis on applique le clic */E.skip=1;if((r|0)<8)setTimeout(()=>x(a,b,(r|0)+1),300);return}
 if(a==='sel')return choisir(b);
 if(a==='pal'){const t=choisi(),p=+b|0;if(p<=vaincus(t.k)){c.pal[t.k]=p;F('save')()}return F('render')()}
 if(a==='prep'){if(E.cine)return;E.prep=b==='1'?1:0;E.note='';if(E.prep&&!equipes().some(t=>t.length))reprise();if(!E.prep)F('save')();return F('render')()}
 if(a==='ed'){E.ed=clamp(+b|0,0,REG.equipes-1);E.note='';return F('render')()}
 if(a==='pk'){basculer(b);F('save')();return F('render')()}
 if(a==='rep'){reprise();F('save')();return F('render')()}
 if(a==='auto'){remplir();F('save')();return F('render')()}
 if(a==='vide'){c.eq[E.ed|0]=[];E.note='';F('save')();return F('render')()}
 if(a==='go'){if(E.cine){/* sortie de terre en cours : on l'abrège, puis on part */E.skip=1;if((b|0)<8)setTimeout(()=>x('go',(b|0)+1),300);return}F('save')();if(J('S').screen!=='tit'||!E.live){J('S').screen='tit';}return lancer()}
 if(a==='re'){const G=J('G'),R=G&&G.tit;if(R){c.sel=R.id;c.pal[R.id]=Math.min(R.p,vaincus(R.id))}E.pend=null;J('S').screen='tit';E.prev='battle';F('render')();return lancer()}
 if(a==='skip'){E.skip=1;return}
}
/* lieu de la liste de l'accueil */
function lieu(){const SV=J('SV'),c=SV.tit&&SV.tit.p||{},n=TIT.reduce((a,t)=>a+clamp(c[t.k]|0,0,5),0);return['tit','Antre des Titans',!ouvert()?'🔒 '+ferme():`5 titans · ${n}/${TIT.length*REG.paliers.length} paliers vaincus`,ouvert()&&n<TIT.length*REG.paliers.length?'hot':'']}

/* ====================== le lieu sur la carte d'accueil : la cage d'os et le cœur des titans ====================== */
function hub(h){
 try{
  const ok=ouvert(),HX=-5.4,HZ=-13.8,g=h.grp(HX,HZ,'tit',.12),T=THREE,os=h.SM('#d8cfb8',{roughness:.6}),roc=h.ST('#5a5560');
  g.scale.setScalar(1.25);
  /* socle de roche */
  h.cyl(g,roc,3.2,3.7,.6,0,.3,0,20);h.cyl(g,roc,2.2,2.6,.5,0,.8,0,18);
  /* côtes géantes en arc */
  for(let i=0;i<5;i++){const s=i<2?-1:i>2?1:0,z=(i-2)*.95,tg=new T.TorusGeometry(2.6-Math.abs(i-2)*.25,.16-Math.abs(i-2)*.02,6,18,PI*.92);const r=new T.Mesh(tg,os);r.position.set(0,.9,z);r.rotation.set(0,PI/2,0);r.rotation.z=.04*s;r.castShadow=true;g.add(r)}
  h.box(g,os,.4,.4,4.6,0,3.55,0);
  /* crocs au sol */
  [[-2.6,1.6],[2.6,1.6],[-2.8,-1.2],[2.8,-1.2]].forEach(([x,z],i)=>{const c=new T.Mesh(new T.ConeGeometry(.28,2.2,6),os);c.position.set(x,1.6,z);c.rotation.z=x>0?-.25:.25;c.castShadow=true;g.add(c)});
  /* le cœur : cristal qui change de couleur selon les cinq titans */
  const cm=new T.MeshStandardMaterial({color:'#ffffff',emissive:'#ff6a1a',emissiveIntensity:1.4,roughness:.1,metalness:.1,flatShading:true}),core=new T.Mesh(new T.OctahedronGeometry(.7,0),cm);core.position.set(0,2.2,0);core.scale.y=1.5;g.add(core);
  const gl=h.glo(g,'#ff6a1a',4.2,0,2.2,0,ok?.6:.25);
  const pierres=TIT.map((t,i)=>{const a=i/5*PI2+.3,s=new T.Mesh(new T.DodecahedronGeometry(.32),new T.MeshStandardMaterial({color:t.col,emissive:t.col,emissiveIntensity:ok?.9:.2,roughness:.3}));s.position.set(Math.cos(a)*3.4,.9,Math.sin(a)*3.4);g.add(s);return s});
  const col=new T.Color();
  h.HUB.an.push(t=>{const k=(t*.15)%TIT.length,i=Math.floor(k),f=k-i;col.set(TIT[i].col).lerp(new T.Color(TIT[(i+1)%TIT.length].col),sm(f));cm.emissive.copy(col);gl.material.color.copy(col);
   core.rotation.y=t*.7;core.position.y=2.2+Math.sin(t*1.2)*.15;gl.material.opacity=(ok?.45:.18)+Math.sin(t*2.1)*.12;pierres.forEach((s,j)=>{s.position.y=.9+Math.sin(t*1.5+j)*.12;s.rotation.y=t+j})});
  h.HUB.lm[7+(window.Donjon?1:0)+(window.Caverne?1:0)]=h.V_(HX,6.6,HZ);
 }catch(e){console.warn('Titans (accueil) :',e)}
}
/* ====================== style ====================== */
function style(){
 if(document.getElementById('ti-css'))return;const s=document.createElement('style');s.id='ti-css';s.textContent=`
.ti{position:fixed;inset:0;pointer-events:none;z-index:4}
.ti-p{position:fixed;left:max(14px,var(--sl,0px));bottom:max(14px,var(--sb,0px));width:min(430px,46vw);max-height:calc(100vh - 86px);overflow:auto;box-sizing:border-box;padding:12px 14px;border-radius:16px;background:rgba(14,10,16,.8);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid color-mix(in srgb,var(--tc,#fff) 45%,transparent);box-shadow:0 12px 34px rgba(0,0,0,.55);pointer-events:auto;transition:opacity .35s,transform .35s}
.ti-p.lock{border-color:rgba(255,160,110,.3)}
.ti-h{display:flex;align-items:baseline;gap:10px}.ti-n{font-family:Anton,Impact,sans-serif;font-size:28px;line-height:1;color:var(--tc,#fff)}.ti-n small{font:italic 600 13px Inter,system-ui,sans-serif;color:var(--muted);margin-left:4px}
.ti-s{margin-left:auto;font-size:12px;font-weight:800;padding:3px 10px;border-radius:99px;white-space:nowrap}.ti-s.done{background:#244a2a;color:#b9f3a6}.ti-s.cur{background:var(--tc,#ffd166);color:#140c08}.ti-s.lock{background:#4a2a18;color:#ffc89a}
.ti-tx{margin:6px 0 2px;font-size:12.5px;color:#d8cfc0;font-style:italic;line-height:1.35}
.ti-pals{display:flex;align-items:center;gap:5px;margin:7px 0 4px;flex-wrap:wrap}.ti-pals>span{font-size:12px;color:var(--muted);margin-right:2px}.ti-pals small{font-size:12px;color:#ece2d0;margin-left:4px}
.ti-pal{min-width:36px;height:28px;border-radius:9px;border:1px solid rgba(255,255,255,.25);background:rgba(14,10,8,.7);color:#fff;font:800 13px Inter,system-ui,sans-serif;cursor:pointer;padding:0 6px}
.ti-pal.done{border-color:#7fd06a;color:#b9f3a6}.ti-pal.cur{border-color:var(--tc);color:var(--tc)}.ti-pal.on{background:var(--tc);color:#140c08;border-color:var(--tc)}.ti-pal:disabled{opacity:.4;cursor:default}
.ti-rg{margin:4px 0;padding:6px 9px;border-radius:10px;background:color-mix(in srgb,var(--tc) 10%,transparent);border:1px solid color-mix(in srgb,var(--tc) 35%,transparent);font-size:12.5px;line-height:1.35}.ti-rg b{display:block;color:var(--tc);font-size:13px}
.ti-reg{margin:4px 0;font-size:12px;color:#d8cfc0;line-height:1.35}.ti-reg summary{cursor:pointer;color:var(--muted);font-weight:700}.ti-reg p{margin:3px 0 0}
.ti-r,.ti-t{margin:5px 0 0;font-size:12.5px;line-height:1.4;color:#ece2d0}.ti-r b{color:var(--gold)}
.ti-tm{display:flex;align-items:center;gap:6px;margin:8px 0 0;flex-wrap:wrap}.ti-tmp{display:flex;gap:2px;align-items:center;padding:2px 5px 2px 3px;border-radius:9px;background:rgba(255,255,255,.06)}.ti-tmp em{font:800 11px Inter,system-ui,sans-serif;color:var(--muted);font-style:normal;margin-right:2px}
.ti-tmp .por{width:22px;height:22px;display:block}.ti-tmp .por img,.ti-tmp .por svg{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}.ti-vide{display:inline-block;width:22px;height:22px;border-radius:50%;border:1px dashed rgba(255,255,255,.3)}
.ti-tm .ti-tmb{padding:5px 11px;font-size:12.5px;min-height:0;white-space:nowrap;margin-left:auto}
.ti-a{display:flex;gap:8px;margin-top:9px}.ti-a .btn.big{flex:1;padding:10px 14px}
.ti-g{position:fixed;right:max(12px,var(--sr,0px));top:50%;transform:translateY(-46%);display:grid;gap:6px;pointer-events:auto;transition:opacity .35s}
.ti-g button{width:54px;height:54px;border-radius:14px;border:2px solid rgba(255,255,255,.18);background:rgba(14,10,8,.7);cursor:pointer;padding:3px;position:relative}
.ti-g button .por{width:100%;height:100%;display:block}.ti-g button .por img,.ti-g button .por svg{width:100%;height:100%;border-radius:10px;object-fit:cover;display:block}
.ti-g button small{position:absolute;right:-4px;bottom:-4px;font:800 10.5px Inter,system-ui,sans-serif;background:#140c08;color:#fff;border-radius:7px;padding:1px 4px;border:1px solid rgba(255,255,255,.25)}
.ti-g button.on{border-color:var(--tc);box-shadow:0 0 16px color-mix(in srgb,var(--tc) 60%,transparent)}
.ti-msg{position:fixed;left:50%;top:18%;transform:translate(-50%,8px);width:min(92vw,760px);text-align:center;pointer-events:none;opacity:0;transition:opacity .5s,transform .5s}
.ti-msg.on{opacity:1;transform:translate(-50%,0)}.ti-msg h2{font-size:clamp(30px,6.5vw,64px);color:#fff;text-shadow:0 4px 22px #000,0 0 30px rgba(255,150,80,.35);letter-spacing:.02em}
.ti-msg.vic h2{color:var(--gold)}.ti-msg.def h2{color:#ff8a98}.ti-msg p{margin:8px auto 0;max-width:64ch;font-size:15px;font-weight:600;color:#fff;text-shadow:0 2px 8px #000,0 0 3px #000}
.ti-fade{position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .45s}.ti-fade.on{opacity:1}
.ti-skip{position:fixed;right:max(14px,var(--sr,0px));bottom:14px;display:none;pointer-events:auto}
body.ti-cine .ti-p,body.ti-cine .ti-g{opacity:0;pointer-events:none;transform:translateY(14px)}body.ti-cine .ti-g{transform:translateY(-46%)}body.ti-cine .ti-skip{display:block}body.ti-cine .ti-eq{display:none}
.ti-eq{position:fixed;inset:0;background:rgba(6,4,8,.84);display:grid;place-items:center;pointer-events:auto;padding:60px 8px 8px;box-sizing:border-box;z-index:5}
.ti-eqin{width:min(900px,100%);max-height:100%;overflow:auto;box-sizing:border-box;background:rgba(22,14,18,.97);border:1px solid rgba(255,190,120,.4);border-radius:16px;padding:12px 14px}
.ti-eqh{display:flex;align-items:center;gap:10px}.ti-eqh h3{margin:0;flex:1}.ti-eqh h3 small{font:600 13px Inter,system-ui,sans-serif;color:var(--muted);margin-left:6px}.ti-eqs{margin:4px 0 8px;font-size:12.5px;color:var(--muted)}
.ti-cols{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:8px}
.ti-col{display:flex;flex-direction:column;gap:4px;align-items:flex-start;padding:7px 9px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.04);color:#fff;cursor:pointer;text-align:left;font:inherit}
.ti-col.on{border-color:var(--gold);background:rgba(255,209,102,.1);box-shadow:0 0 0 2px rgba(255,209,102,.35)}.ti-col b{font-size:14px}.ti-col small{font-size:11.5px;color:var(--muted)}
.ti-cp{display:flex;gap:3px}.ti-cp .por{width:30px;height:30px;display:block}.ti-cp .por img,.ti-cp .por svg{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}.ti-cp .ti-vide{width:30px;height:30px}
.ti-pk{position:relative}.ti-pk.ti-pris{opacity:.45;filter:grayscale(.6)}.ti-tag{position:absolute;top:4px;right:4px;font:800 10px Inter,system-ui,sans-serif;font-style:normal;background:#3a2a18;color:#ffd8a8;border-radius:6px;padding:1px 5px}
.ti-m{font-weight:800}.ti-urg{animation:tib .9s ease-in-out infinite}.ef.ti-ok{background:#2a5a1a;color:#d0ffb0}@keyframes tib{50%{filter:brightness(1.7);transform:scale(1.06)}}
#ti-hud{position:fixed;left:50%;top:calc(var(--st,0px) + 54px);transform:translateX(-50%);z-index:3;width:min(360px,30vw);pointer-events:none;text-align:center}
#ti-hud .ti-hb{position:relative;height:18px;border-radius:9px;background:rgba(10,6,8,.8);border:1px solid rgba(255,255,255,.3);overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,.5)}
#ti-hud .ti-hb>i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#b8202e,#ff5a3a);transition:width .4s}
#ti-hud .ti-hb>s{position:absolute;top:0;bottom:0;width:2px;background:rgba(255,255,255,.75);text-decoration:none}
#ti-hud .ti-hb>b{position:relative;font:800 12px Inter,system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px #000;line-height:18px}
#ti-hud .ti-eq{display:flex;justify-content:center;gap:6px;margin-top:4px}#ti-hud .ti-eq span{font:800 11px Inter,system-ui,sans-serif;color:#cfc4d8;background:rgba(10,6,8,.72);border:1px solid rgba(255,255,255,.2);border-radius:8px;padding:1px 7px}
#ti-hud .ti-eq span small{font-weight:600;margin-left:4px;color:#fff}#ti-hud .ti-eq span.on{border-color:var(--gold);color:var(--gold)}#ti-hud .ti-eq span.ko{opacity:.55;text-decoration:line-through}
body.cine #ti-hud{opacity:0}
body.ti-fight .lb.giant .hp{height:20px}
html.short #ti-hud{top:calc(var(--st,0px) + 40px);width:min(300px,36vw)}html.short #ti-hud .ti-hb{display:none!important}html.short #ti-hud .ti-hb{height:13px}html.short #ti-hud .ti-hb>b{font-size:10px;line-height:13px}html.short #ti-hud .ti-eq{margin-top:2px}html.short #ti-hud .ti-eq span{font-size:9.5px;padding:0 5px}
html.short body.ti-fight .lb.giant .hp{height:12px}
html.short .ti-p{width:min(380px,50vw);padding:8px 11px 9px;bottom:8px;left:max(8px,var(--sl,0px));max-height:calc(100vh - 56px)}html.short .ti-n{font-size:21px}html.short .ti-n small{font-size:11px}
html.short .ti-rg,html.short .ti-r,html.short .ti-reg{font-size:11px;line-height:1.28}html.short .ti-rg{padding:4px 7px;margin:3px 0}html.short .ti-pals{margin:4px 0 2px}html.short .ti-pal{height:24px;min-width:30px;font-size:12px}
html.short .ti-tm{margin-top:4px}html.short .ti-a{margin-top:6px}html.short .ti-a .btn{min-height:38px}html.short .ti-a .btn.big{font-size:15px;padding:6px 10px}
html.short .ti-g{gap:3px;top:calc(50% + 16px)}html.short .ti-g button{width:40px;height:40px;border-radius:10px}html.short .ti-msg{top:14%}html.short .ti-msg p{font-size:13px}
html.short .ti-eq{padding:46px 4px 4px}html.short .ti-eqs{display:none}html.short .ti-cp .por,html.short .ti-cp .ti-vide{width:22px;height:22px}html.short .ti-col{padding:4px 6px}
html.w759:not(.short) .ti-p{width:auto;right:76px}html.w759 .ti-cols{grid-template-columns:1fr}
@media(prefers-reduced-motion:reduce){.ti-msg,.ti-p{transition:none}.ti-urg{animation:none}}`;document.head.appendChild(s);
}
/* ====================== démarrage ====================== */
function init(ev){
 B=ev;style();
 const R=J('R');TIT.forEach(t=>{if(!R.find(c=>c.id===t.id))R.push(Object.assign({x:1,npc:1},tpl(t)))});
 /* renvoi des coups : carapace de Gorgefonte (tant qu'elle tient), miroir d'Aurélith */
 const g=F('byId')('ti_gorgefonte'),a=F('byId')('ti_aurelith');
 if(g&&!g.tiG){g.tiG=1;Object.defineProperty(g,'thorns',{configurable:true,get:()=>{const G=J('G'),u=titan(G);return u&&u.tCar&&u.sh>0?REG.carapaceRenvoi:0}})}
 if(a&&!a.tiG){a.tiG=1;Object.defineProperty(a,'thorns',{configurable:true,get:()=>{const G=J('G'),u=titan(G);return u&&u.tMir?REG.miroirRenvoi:0}})}
}
/* avant init (ou si le pont manque) : réponses neutres, jamais d'erreur dans render() */
const sur=(f,v)=>(...a)=>{if(!B)return typeof v==='function'?v(...a):v;try{return f(...a)}catch(e){console.warn('Titans :',e);return typeof v==='function'?v(...a):v}};
window.Titans={init,hub:sur(hub,undefined),lieu:sur(lieu,['tit','Antre des Titans','','']),etiquette:sur(etiquette,'Titan'),vue:sur(vue,''),apres,actif,frame,x:sur(x,undefined),ia:sur(ia,false),depart:sur(depart,undefined),monte:sur(monte,undefined),relais:sur(relais,false),marques:sur(marques,''),fin,finBox:sur(finBox,''),butin:sur(butin,h=>h),REG,TIT,
 /* pour les essais seulement */ get __e(){return E},get __b(){return B},combat,pvMax,rupt,tdef,veille,equipes,prog};
})();
