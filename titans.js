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
  txt:'Un colosse de scories et de lave, pilier du feu du monde. Depuis le Pacte, la douleur le fait marcher : chacun de ses pas fait couler la roche.',
  look:{k:'human',golem:1,c:'#2c1c16',c2:'#140c08',c3:'#ff6a1a',eye:'#ffd166',size:1.25,thick:2.1},
  st:[2000,120,60,96],cata:'Coulée de lave',
  meca:{n:'Carapace de scories',d:`Tous les ${REG.carapaceCycle} tours et à chaque phase, il se couvre d’une carapace (protection de ${Math.round(REG.carapace*100)} % de ses PV). Tant qu’elle tient, elle renvoie ${Math.round(REG.carapaceRenvoi*100)} % des coups. Brise-la vite : il est alors à découvert (DÉF−).`},
  sp:{n:'Souffle de forge',cd:3,t:'enemy',d:'90% de dégâts à tous et BRÛLURE (2 tours).',f:u=>foes(u).forEach(x=>{if(hit(u,x,.9).ok)addEff(x,'burn',2)}),a:['aoeBreath',{c:['#ff7a2a','#ffd08a']}]},
  ba:{n:'Poing de magma',a:['charge',{c:['#ff8a2a']}]},ua:['quake',{c:['#ff5a1a','#ffd08a']}]},
 {id:'ti_ondulame',k:'ondulame',nom:'Ondulame',ep:'la Marée sans fond',el:'eau',monde:'glacier',col:'#3ac8ff',
  txt:'Un serpent de mer si long qu’on ne voit jamais sa queue. Le poison du Donjon trouble ses eaux : la douleur lui fait ouvrir la gueule, et l’océan entier recule.',
  look:{k:'serpent',nl:1,nw:1,c:'#0d3550',c2:'#8fe0ff',c3:'#c8f6ff',eye:'#eaffff',spk:'fin',horn:'fin',size:1.25,neck:1.7,snout:1.15,tailL:1.8,glow:1},
  st:[1850,124,52,104],cata:'Raz-de-marée',
  meca:{n:'Engloutissement',d:`Tous les ${REG.maree} tours, il marque ton dragon le plus blessé. À son tour suivant, il l’avale s’il est sous ${Math.round(REG.mareeSeuil*100)} % de PV sans protection ; sinon il lui retire ${Math.round(REG.mareeCoup*100)} % de ses PV max. Soigne ou protège le dragon marqué.`},
  sp:{n:'Lame de fond',cd:3,t:'enemy',d:'170% de dégâts et −30% de jauge de tour.',f:(u,t)=>{if(hit(u,t,1.7).ok)tmv(t,-30)},a:['proj',{c:['#3ac8ff','#e9fbff']}]},
  ba:{n:'Morsure des abysses',a:['bite',{c:['#8fe0ff']}]},ua:['storm',{c:['#3ac8ff','#e9fbff']}]},
 {id:'ti_sylvorne',k:'sylvorne',nom:'Sylvorne',ep:'le Cerf-Montagne',el:'nature',monde:'foret',col:'#8be04a',
  txt:'Une forêt entière pousse sur son dos. Sa sève guérit toutes ses blessures, sauf celle que le Pacte a ouverte.',
  look:{k:'beast',fur:1,ears:1,nw:1,moss:1,horn:'antler',c:'#3d4a2c',c2:'#7a8a52',c3:'#b7f36b',eye:'#d8ff9a',size:1.25,bulk:1.55,neck:.85,snout:1.05,tailL:.4,tr:.8,hs:1.25},
  st:[2150,112,58,90],cata:'Chute des cimes',
  meca:{n:'Sève éternelle',d:`À chacun de ses tours, il se soigne de ${pc(REG.seve)} % de ses PV, sauf s’il porte BRÛLURE ou POISON. À partir de la phase 2, ses racines ÉTOURDISSENT ton dragon le plus fort tous les ${REG.racines} tours.`},
  sp:{n:'Ronces',cd:3,t:'enemy',d:'80% de dégâts à tous et ATQ− (2 tours).',f:u=>foes(u).forEach(x=>{if(hit(u,x,.8).ok)addEff(x,'offDown',2)}),a:['bloom',{c:['#8be04a','#e9ffb0']}]},
  ba:{n:'Coup de bois',a:['charge',{c:['#b7f36b']}]},ua:['quake',{c:['#8be04a','#5a6a3a']}]},
 {id:'ti_aurelith',k:'aurelith',nom:'Aurélith',ep:'le Soleil captif',el:'lumiere',monde:'cieux',col:'#ffd166',
  txt:'Un dragon de cristal qui a avalé un morceau de soleil. Depuis le Pacte, ce soleil captif vacille : sa lumière brûle les yeux et renvoie les coups.',
  look:{c:'#f2e6c4',c2:'#ffd166',c3:'#fff3c8',wc:'#ffe6a0',eye:'#ffffff',horn:'halo',wing:'crystal',tip:'crystal',spk:'crystal',size:1.2,neck:1.3,tailL:1.3,glow:1,stars:1},
  st:[1800,128,50,108],cata:'Rayon du zénith',
  meca:{n:'Miroir solaire',d:`Tous les ${REG.miroir} tours, il se change en miroir jusqu’à son tour suivant : il renvoie ${Math.round(REG.miroirRenvoi*100)} % des dégâts reçus. Pendant le miroir, soigne et protège plutôt que de frapper fort.`},
  sp:{n:'Lance de lumière',cd:3,t:'enemy',d:'210% de dégâts et DÉF− (2 tours).',f:(u,t)=>{if(hit(u,t,2.1).ok)addEff(t,'defDown',2)},a:['beam',{c:['#ffd166','#ffffff']}]},
  ba:{n:'Griffe solaire',a:['claw',{c:['#fff1c2']}]},ua:['nova',{c:['#ffd166','#ffffff']}]},
 {id:'ti_noctherax',k:'noctherax',nom:'Nocthérax',ep:'le Mangeur d’étoiles',el:'ombre',monde:'nuit',col:'#b07dff',
  txt:'Depuis le Pacte, le pilier de la nuit dévore les étoiles une à une. Là où il passe, la nuit devient totale et les dragons oublient leurs forces.',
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

 /* ====================== EFFETS 3D, TEXTURES HD & MISE EN SCÈNE ====================== */
const TX={seal:{},rune:null,vortex:null,eclipse:null,cracks:null};
const hexRgb=h=>{const n=parseInt(String(h||'#ffffff').replace('#',''),16);return[(n>>16)&255,(n>>8)&255,n&255]};
const rgba=(rgb,a)=>`rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
function mkTex(sz,fn){
 const cv=document.createElement('canvas');cv.width=cv.height=sz;
 const x=cv.getContext('2d');fn(x,sz);
 const t=new THREE.CanvasTexture(cv);t.encoding=THREE.sRGBEncoding;
 try{const T3=J('T3');t.anisotropy=Math.min(8,T3&&T3.renderer?T3.renderer.capabilities.getMaxAnisotropy():4)}catch(e){t.anisotropy=4}
 return t;
}
function drawGlyph(x,cx,cy,r,idx){
 x.save();x.translate(cx,cy);x.beginPath();
 const t=idx%6;
 if(t===0){x.moveTo(0,-r);x.lineTo(r*.7,r*.6);x.lineTo(-r*.7,r*.6);x.closePath();x.moveTo(0,-r*.3);x.lineTo(0,r*.9)}
 else if(t===1){x.moveTo(-r*.6,-r*.7);x.lineTo(r*.6,r*.7);x.moveTo(r*.6,-r*.7);x.lineTo(-r*.6,r*.7);x.moveTo(0,-r);x.lineTo(0,r)}
 else if(t===2){x.moveTo(0,-r);x.lineTo(r*.65,0);x.lineTo(0,r);x.lineTo(-r*.65,0);x.closePath()}
 else if(t===3){x.moveTo(-r*.6,-r*.8);x.lineTo(0,-r*.2);x.lineTo(r*.6,-r*.8);x.moveTo(0,-r*.2);x.lineTo(0,r*.85);x.moveTo(-r*.5,r*.2);x.lineTo(r*.5,r*.2)}
 else if(t===4){x.arc(0,0,r*.62,0,PI2);x.moveTo(-r*.85,0);x.lineTo(r*.85,0);x.moveTo(0,-r*.85);x.lineTo(0,r*.85)}
 else{x.moveTo(-r*.55,-r*.85);x.lineTo(r*.55,-r*.25);x.lineTo(-r*.55,r*.35);x.lineTo(r*.55,r*.85)}
 x.stroke();x.restore();
}
function maskRadialFade(x,s,r0,r1){
 x.save();x.globalCompositeOperation='destination-in';
 const g=x.createRadialGradient(s/2,s/2,r0,s/2,s/2,r1);
 g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');
 x.fillStyle=g;x.fillRect(0,0,s,s);x.restore();
}
/* Sceau runique 1024×1024 propre à chaque titan */
function getSealTex(k){
 if(TX.seal[k])return TX.seal[k];
 const t=TI(k)||TIT[0],rgb=hexRgb(t.col),hi=[Math.min(255,rgb[0]+110),Math.min(255,rgb[1]+110),Math.min(255,rgb[2]+110)];
 return TX.seal[k]=mkTex(1024,(x,s)=>{
  const c=s/2;
  const bg=x.createRadialGradient(c,c,10,c,c,495);
  bg.addColorStop(0,rgba(hi,.52));bg.addColorStop(.26,rgba(rgb,.26));bg.addColorStop(.68,rgba(rgb,.1));bg.addColorStop(.92,rgba(rgb,.16));bg.addColorStop(1,rgba(rgb,0));
  x.fillStyle=bg;x.fillRect(0,0,s,s);
  x.lineCap='round';x.lineJoin='round';
  const strokeGlow=(lw,col,blur)=>{x.lineWidth=lw;x.strokeStyle=col;x.shadowColor=rgba(rgb,.9);x.shadowBlur=blur};
  /* cercles externes et graduations */
  strokeGlow(6,rgba(hi,.9),18);x.beginPath();x.arc(c,c,476,0,PI2);x.stroke();
  strokeGlow(3,rgba(rgb,.85),10);x.beginPath();x.arc(c,c,454,0,PI2);x.stroke();
  strokeGlow(2.5,rgba(hi,.75),8);x.beginPath();x.arc(c,c,346,0,PI2);x.stroke();
  x.shadowBlur=0;
  for(let i=0;i<72;i++){
   const a=i/72*PI2,r0=i%6===0?436:444,r1=454;
   x.strokeStyle=rgba(hi,i%6===0?.85:.38);x.lineWidth=i%6===0?3.5:1.6;
   x.beginPath();x.moveTo(c+Math.cos(a)*r0,c+Math.sin(a)*r0);x.lineTo(c+Math.cos(a)*r1,c+Math.sin(a)*r1);x.stroke();
  }
  /* 12 runes gravées dans la couronne extérieure */
  strokeGlow(3.2,rgba(hi,.92),12);
  for(let i=0;i<12;i++){
   const a=i/12*PI2;x.save();x.translate(c+Math.cos(a)*398,c+Math.sin(a)*398);x.rotate(a+PI/2);
   drawGlyph(x,0,0,22,i+(k.charCodeAt(0)%5));x.restore();
  }
  /* motif intérieur spécifique au titan */
  if(k==='gorgefonte'){
   strokeGlow(5,rgba(rgb,.95),14);
   for(let i=0;i<16;i++){
    const a=i/16*PI2,a2=(i+.45)/16*PI2;
    x.beginPath();x.arc(c,c,466,a,a2);x.stroke();
   }
   for(let r=0;r<2;r++){
    x.save();x.translate(c,c);x.rotate(r*PI/4);strokeGlow(4.5,rgba(hi,.9),16);
    x.strokeRect(-232,-232,464,464);x.restore();
   }
   for(let i=0;i<12;i++){
    const a=i/12*PI2;strokeGlow(3,rgba(hi,.85),10);x.beginPath();
    let rr=90;x.moveTo(c+Math.cos(a)*rr,c+Math.sin(a)*rr);
    for(let j=1;j<=4;j++){rr+=62;const da=a+((j%2?1:-1)*.08);x.lineTo(c+Math.cos(da)*rr,c+Math.sin(da)*rr)}
    x.stroke();
   }
   x.fillStyle=rgba(hi,.92);x.beginPath();x.moveTo(c,c-86);x.lineTo(c+62,c);x.lineTo(c,c+86);x.lineTo(c-62,c);x.closePath();x.fill();
  }else if(k==='ondulame'){
   for(let arm=0;arm<6;arm++){
    const a0=arm/6*PI2;strokeGlow(4.5,rgba(hi,.88),14);x.beginPath();
    for(let j=0;j<=36;j++){const f=j/36,r=38+f*305,a=a0+f*2.2;const px=c+Math.cos(a)*r,py=c+Math.sin(a)*r;j?x.lineTo(px,py):x.moveTo(px,py)}
    x.stroke();
   }
   [110,185,265].forEach(rr=>{strokeGlow(2.5,rgba(rgb,.75),8);x.beginPath();x.arc(c,c,rr,0,PI2);x.stroke()});
   for(let i=0;i<8;i++){
    const a=i/8*PI2;x.save();x.translate(c+Math.cos(a)*305,c+Math.sin(a)*305);x.rotate(a+PI/2);
    strokeGlow(3.5,rgba(hi,.95),10);x.beginPath();x.arc(0,0,26,PI*.15,PI*.85);x.stroke();x.restore();
   }
  }else if(k==='sylvorne'){
   for(let i=0;i<8;i++){
    const a=i/8*PI2;strokeGlow(4,rgba(hi,.86),12);
    x.beginPath();x.moveTo(c+Math.cos(a)*55,c+Math.sin(a)*55);
    x.quadraticCurveTo(c+Math.cos(a+.24)*195,c+Math.sin(a+.24)*195,c+Math.cos(a)*335,c+Math.sin(a)*335);x.stroke();
    x.beginPath();x.moveTo(c+Math.cos(a+.08)*175,c+Math.sin(a+.08)*175);
    x.quadraticCurveTo(c+Math.cos(a+.32)*255,c+Math.sin(a+.32)*255,c+Math.cos(a+.24)*310,c+Math.sin(a+.24)*310);x.stroke();
   }
   for(let i=0;i<12;i++){
    const a=i/12*PI2;x.save();x.translate(c,c);x.rotate(a);strokeGlow(3,rgba(rgb,.9),8);
    x.beginPath();x.moveTo(0,30);x.quadraticCurveTo(38,85,0,150);x.quadraticCurveTo(-38,85,0,30);x.stroke();x.restore();
   }
  }else if(k==='aurelith'){
   for(let i=0;i<24;i++){
    const a=i/24*PI2,len=i%2?260:338,w=i%2?.045:.075;
    strokeGlow(i%2?2.2:3.8,rgba(hi,i%2?.72:.96),i%2?6:16);
    x.beginPath();x.moveTo(c+Math.cos(a-w)*88,c+Math.sin(a-w)*88);x.lineTo(c+Math.cos(a)*len,c+Math.sin(a)*len);x.lineTo(c+Math.cos(a+w)*88,c+Math.sin(a+w)*88);x.stroke();
   }
   for(let i=0;i<8;i++){
    const a=i/8*PI2;x.save();x.translate(c+Math.cos(a)*290,c+Math.sin(a)*290);x.rotate(a);
    strokeGlow(3,rgba(hi,.95),10);x.beginPath();x.moveTo(22,0);x.lineTo(0,12);x.lineTo(-22,0);x.lineTo(0,-12);x.closePath();x.stroke();x.restore();
   }
   x.fillStyle=rgba(hi,.96);x.beginPath();
   for(let i=0;i<16;i++){const a=i/16*PI2,r=i%2?38:96;i?x.lineTo(c+Math.cos(a)*r,c+Math.sin(a)*r):x.moveTo(c+Math.cos(a)*r,c+Math.sin(a)*r)}
   x.closePath();x.fill();
  }else{
   strokeGlow(4,rgba(hi,.92),14);x.beginPath();
   for(let i=0;i<=7;i++){const a=(i*3%7)/7*PI2-PI/2;const px=c+Math.cos(a)*335,py=c+Math.sin(a)*335;i?x.lineTo(px,py):x.moveTo(px,py)}
   x.stroke();
   [-1,1].forEach(sg=>{
    strokeGlow(3.5,rgba(rgb,.9),12);x.beginPath();x.arc(c+sg*155,c,68,PI*.25,PI*1.75);x.stroke();
   });
   x.fillStyle='rgba(8,4,16,0.9)';x.beginPath();x.arc(c,c,102,0,PI2);x.fill();
   strokeGlow(5,rgba(hi,.98),20);x.beginPath();x.arc(c,c,104,0,PI2);x.stroke();
  }
  maskRadialFade(x,s,450,506);
 });
}
/* Anneau runique générique 512×512 (teintable pour fureur, phase, cataclysme) */
function getRuneTex(){
 if(TX.rune)return TX.rune;
 return TX.rune=mkTex(512,(x,s)=>{
  const c=s/2;x.lineCap='round';x.shadowColor='rgba(255,255,255,0.9)';x.shadowBlur=10;
  x.strokeStyle='rgba(255,255,255,0.95)';x.lineWidth=4.5;
  for(let i=0;i<12;i++){const a=i/12*PI2+.05,a2=(i+1)/12*PI2-.08;x.beginPath();x.arc(c,c,234,a,a2);x.stroke()}
  x.lineWidth=2.5;x.strokeStyle='rgba(255,255,255,0.72)';x.beginPath();x.arc(c,c,180,0,PI2);x.stroke();
  for(let i=0;i<48;i++){
   const a=i/48*PI2,r0=i%4===0?216:223,r1=230;
   x.lineWidth=i%4===0?3:1.5;x.beginPath();x.moveTo(c+Math.cos(a)*r0,c+Math.sin(a)*r0);x.lineTo(c+Math.cos(a)*r1,c+Math.sin(a)*r1);x.stroke();
  }
  x.lineWidth=2.6;x.strokeStyle='rgba(255,255,255,0.9)';
  for(let i=0;i<12;i++){
   const a=i/12*PI2;x.save();x.translate(c+Math.cos(a)*206,c+Math.sin(a)*206);x.rotate(a+PI/2);
   drawGlyph(x,0,0,12,i);x.restore();
  }
  maskRadialFade(x,s,228,254);
 });
}
/* Vortex marin 512×512 pour Engloutissement d'Ondulame */
function getVortexTex(){
 if(TX.vortex)return TX.vortex;
 return TX.vortex=mkTex(512,(x,s)=>{
  const c=s/2;
  const g=x.createRadialGradient(c,c,8,c,c,248);
  g.addColorStop(0,'rgba(220,252,255,0.85)');g.addColorStop(.35,'rgba(90,215,255,0.42)');g.addColorStop(.78,'rgba(30,150,235,0.22)');g.addColorStop(1,'rgba(0,0,0,0)');
  x.fillStyle=g;x.fillRect(0,0,s,s);
  x.lineCap='round';
  for(let arm=0;arm<6;arm++){
   const a0=arm/6*PI2;
   for(let pass=0;pass<2;pass++){
    x.strokeStyle=pass?'rgba(245,253,255,0.92)':'rgba(110,225,255,0.55)';
    x.lineWidth=pass?3:11;x.beginPath();
    for(let j=0;j<=42;j++){const f=j/42,r=14+f*222,a=a0+f*4.6;const px=c+Math.cos(a)*r,py=c+Math.sin(a)*r;j?x.lineTo(px,py):x.moveTo(px,py)}
    x.stroke();
   }
  }
  maskRadialFade(x,s,180,252);
 });
}
/* Couronne d'éclipse 1024×1024 pour Nocthérax */
function getEclipseTex(){
 if(TX.eclipse)return TX.eclipse;
 return TX.eclipse=mkTex(1024,(x,s)=>{
  const c=s/2;
  const g=x.createRadialGradient(c,c,168,c,c,496);
  g.addColorStop(0,'rgba(255,245,255,0.98)');g.addColorStop(.08,'rgba(205,130,255,0.88)');g.addColorStop(.28,'rgba(130,45,235,0.45)');g.addColorStop(.68,'rgba(60,15,120,0.14)');g.addColorStop(1,'rgba(0,0,0,0)');
  x.fillStyle=g;x.fillRect(0,0,s,s);
  x.save();x.translate(c,c);x.lineCap='round';
  for(let i=0;i<56;i++){
   const a=i/56*PI2,len=215+((i*37)%190);
   x.strokeStyle=i%3===0?'rgba(255,220,255,0.55)':'rgba(170,95,255,0.32)';
   x.lineWidth=i%3===0?5:2.5;
   x.beginPath();x.moveTo(Math.cos(a)*172,Math.sin(a)*172);
   x.quadraticCurveTo(Math.cos(a+.08)*(172+len*.55),Math.sin(a+.08)*(172+len*.55),Math.cos(a+.03)*len,Math.sin(a+.03)*len);x.stroke();
  }
  const da=-.68,dx=Math.cos(da)*176,dy=Math.sin(da)*176,dg=x.createRadialGradient(dx,dy,2,dx,dy,92);
  dg.addColorStop(0,'rgba(255,255,255,1)');dg.addColorStop(.25,'rgba(245,200,255,0.85)');dg.addColorStop(1,'rgba(176,125,255,0)');
  x.fillStyle=dg;x.beginPath();x.arc(dx,dy,92,0,PI2);x.fill();
  x.fillStyle='rgba(4,2,10,0.98)';x.beginPath();x.arc(0,0,170,0,PI2);x.fill();
  x.strokeStyle='rgba(255,235,255,0.98)';x.lineWidth=6;x.beginPath();x.arc(0,0,173,0,PI2);x.stroke();
  x.restore();
  maskRadialFade(x,s,390,506);
 });
}
/* Fissures radiales 512×512 (sortie de terre, phase 2/3, cataclysme) */
function getCracksTex(){
 if(TX.cracks)return TX.cracks;
 return TX.cracks=mkTex(512,(x,s)=>{
  const c=s/2;x.lineCap='round';x.lineJoin='round';
  const branch=(ang,r0,r1,w,depth)=>{
   const segs=4,pts=[[c+Math.cos(ang)*r0,c+Math.sin(ang)*r0]];let a=ang,rr=r0;
   for(let j=1;j<=segs;j++){rr=lerp(r0,r1,j/segs);a+=((Math.sin(j*12.7+ang*7)*.5)*.28);pts.push([c+Math.cos(a)*rr,c+Math.sin(a)*rr])}
   [w*2.8,w].forEach((lw,p)=>{
    x.strokeStyle=p?'rgba(255,255,255,0.96)':'rgba(255,255,255,0.28)';x.lineWidth=lw;
    x.beginPath();pts.forEach((pt,idx)=>idx?x.lineTo(pt[0],pt[1]):x.moveTo(pt[0],pt[1]));x.stroke();
   });
   if(depth>0)for(let k=1;k<pts.length-1;k++)if((k+depth)%2===0)branch(a+(k%2?.45:-.45),lerp(r0,r1,k/segs),r1*.92,w*.55,depth-1);
  };
  for(let i=0;i<14;i++)branch(i/14*PI2+Math.sin(i*3.1)*.12,26,238,3.6,1);
  maskRadialFade(x,s,190,252);
 });
}
function disposeNode(obj){
 if(!obj)return;
 try{
  obj.traverse(o=>{
   if(o.geometry&&!o.geometry._tiShared)o.geometry.dispose();
   if(o.isSkinnedMesh&&o.skeleton)o.skeleton.dispose();
   if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{if(!m)return;if(m.map&&m.map._tiOwned)m.map.dispose();m.dispose()})}
  });
  if(obj.parent)obj.parent.remove(obj);
 }catch(e){}
}
function mkSocle(t,radius,parent,withShards){
 const grp=new THREE.Group(),cBase=new THREE.Color(t.col),cFury=new THREE.Color('#ff3614'),T3=J('T3');
 const mkPlane=(r,tex,op,y)=>{
  const mat=new THREE.MeshBasicMaterial({color:cBase.clone(),map:tex,transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
  const m=new THREE.Mesh(new THREE.PlaneGeometry(r*2,r*2),mat);m.rotation.x=-PI/2;m.position.y=y;grp.add(m);return{m,mat};
 };
 const glow=mkPlane(radius*1.08,T3.glowTex,.24,.03);
 const seal=mkPlane(radius*1.12,getSealTex(t.k),.75,.045);
 const cracks=mkPlane(radius*1.16,getCracksTex(),.18,.05);
 const outer=mkPlane(radius*1.28,getRuneTex(),.52,.06);
 const shards=[];
 if(withShards){
  const smat=new THREE.MeshStandardMaterial({color:t.col,emissive:t.col,emissiveIntensity:1.1,roughness:.22,metalness:.25,flatShading:true});
  for(let i=0;i<6;i++){
   const a=i/6*PI2,sh=new THREE.Mesh(new THREE.OctahedronGeometry(.26,0),smat);
   sh.scale.set(.7,2.4,.7);sh.position.set(Math.cos(a)*radius*.96,.68,Math.sin(a)*radius*.96);
   grp.add(sh);shards.push({m:sh,a,r:radius*.96,mat:smat});
  }
 }
 if(parent)parent.add(grp);
 const tmpC=new THREE.Color();
 return{
  grp,seal,outer,cracks,glow,shards,
  update(tt,st){
   const fur=st.fur||0,ph=st.phase||1,cata=st.cata||0,crackK=st.crack||0,dim=st.dim!=null?st.dim:1;
   const spd=1+fur*1.3+(ph-1)*.45+(cata>0?1.1:0);
   seal.m.rotation.z=tt*.16*spd;outer.m.rotation.z=-tt*.26*spd;cracks.m.rotation.z=seal.m.rotation.z*.5;
   tmpC.copy(cBase).lerp(cFury,clamp(fur*.55+(ph===3?.3:0),0,.75));
   seal.mat.color.copy(tmpC);outer.mat.color.copy(tmpC);glow.mat.color.copy(tmpC);
   if(cata>0){const p=.5+.5*Math.sin(tt*(cata===1?12:7));outer.mat.color.lerp(new THREE.Color('#ffffff'),p*.45)}
   const pulse=.85+.15*Math.sin(tt*2.4);
   seal.mat.opacity=clamp((.58+.18*fur+(ph-1)*.1+(cata>0?.22:0))*pulse*dim,0,1);
   outer.mat.opacity=clamp((.4+.22*fur+(cata>0?.32:0))*dim,0,1);
   cracks.mat.opacity=clamp((.12+fur*.35+(ph-1)*.18+crackK+.08*Math.sin(tt*3.5))*dim,0,1);
   glow.mat.opacity=clamp((.2+fur*.22+(ph-1)*.08+(cata>0?.25:0))*dim,0,.85);
   shards.forEach((s,i)=>{s.m.position.y=.7+Math.sin(tt*1.9+i*1.1)*.22;s.m.rotation.y=tt*.9+i;s.mat.emissiveIntensity=.9+.4*Math.sin(tt*2.5+i)});
  }
 };
}
function titanDim(u){
 const m=u&&u.m,pos=m&&m.outer?m.outer.position:new THREE.Vector3(0,0,0);
 const sc=m&&m.outer?m.outer.scale.x||1:1,sz=(m&&m.size||2.2)*sc,iy=m&&m.inner?m.inner.position.y||0:0;
 const h=clamp((m&&m.dky?m.dky*sc:sz*2.2),4.8,9.2),r=clamp(sz*.95,2.4,4.2);
 return{pos,home:m&&m.home?m.home:pos,iy,h,r};
}
let combatFx=null;
function pushCombatAnim(dur,fn,onEnd){
 if(!combatFx)return;
 combatFx.anims.push({t:0,dur,fn,onEnd});
}
function cleanTeam0Fx(){
 if(!combatFx)return;
 combatFx.vtxMap.forEach(v=>{disposeNode(v.grp)});combatFx.vtxMap.clear();
 combatFx.rootMap.forEach(v=>{disposeNode(v.grp)});combatFx.rootMap.clear();
}
function cleanupCombatFx(){
 if(!combatFx)return;
 try{
  const T3=J('T3');
  if(T3){
   if(combatFx._animFn){const idx=T3.envAnim.indexOf(combatFx._animFn);if(idx>=0)T3.envAnim.splice(idx,1)}
   if(combatFx.dimActive&&T3.lb){if(T3.hemi)T3.hemi.intensity=T3.lb.h;if(T3.dl)T3.dl.intensity=T3.lb.d}
  }
  combatFx.anims.forEach(a=>{try{a.onEnd&&a.onEnd()}catch(e){}});
  combatFx.anims.length=0;
  cleanTeam0Fx();
  disposeNode(combatFx.root);
 }catch(e){console.warn('Titans (cleanup) :',e)}
 combatFx=null;
}
function finCombatFx(win){
 if(!combatFx)return;
 combatFx.ending=1;
 if(combatFx.furMesh)combatFx.furMesh.visible=false;
 if(combatFx.phaseGrp)combatFx.phaseGrp.visible=false;
 if(combatFx.cataGrp)combatFx.cataGrp.visible=false;
 if(combatFx.carGrp)combatFx.carGrp.visible=false;
 if(combatFx.mirGrp)combatFx.mirGrp.visible=false;
 if(combatFx.preEcl)combatFx.preEcl.visible=false;
 cleanTeam0Fx();
 const fx=combatFx;
 pushCombatAnim(win?700:450,p=>{if(fx!==combatFx)return;fx.socleDim=1-p},()=>{if(fx===combatFx)cleanupCombatFx()});
}
function initCombatFx(G,u,t){
 cleanupCombatFx();
 const T3=J('T3');if(!T3||!u||!u.m)return;
 const root=new THREE.Group();T3.fx.add(root);
 const d=titanDim(u),cCol=new THREE.Color(t.col);
 const socle=mkSocle(t,5.4,root,false);socle.grp.position.copy(u.m.home).setY(.02);
 const light=new THREE.PointLight(t.col,0,26,1.3);light.position.copy(u.m.home).setY(3.4);root.add(light);
 /* Aura de fureur en shader GLSL FBM montant */
 const furMat=new THREE.ShaderMaterial({
  uniforms:{uT:{value:0},uFur:{value:0},uC1:{value:cCol.clone()},uC2:{value:new THREE.Color('#ff320a')}},
  vertexShader:'varying vec2 vU;varying vec3 vN,vV;void main(){vU=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'precision mediump float;uniform float uT,uFur;uniform vec3 uC1,uC2;varying vec2 vU;varying vec3 vN,vV;float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),f.x),f.y);}float fbm(vec2 p){return ns(p)*.65+ns(p*2.13+vec2(4.1,1.7))*.35;}void main(){float ndv=abs(dot(normalize(vN),normalize(vV)));float edge=smoothstep(.04,.65,ndv);float w1=fbm(vec2(vU.x*8.+sin(vU.y*5.-uT*4.)*.4,vU.y*3.2-uT*3.1));float w2=fbm(vec2(vU.x*13.-uT*1.2,vU.y*5.5-uT*4.6));float fl=smoothstep(.26,.82,w1*.6+w2*.4);float vf=smoothstep(0.,.18,vU.y)*smoothstep(1.,.12,vU.y);vec3 c=mix(uC1,uC2,clamp(uFur*.75+vU.y*.4,0.,1.))*1.35;float a=clamp(fl*vf*edge*(.22+.62*uFur),0.,.78);gl_FragColor=vec4(c,a);}',
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide
 });
 const furMesh=new THREE.Mesh(new THREE.CylinderGeometry(d.r*1.12,d.r*1.38,d.h*1.05,28,1,true),furMat);
 furMesh.position.copy(d.pos).setY(d.h*.52);furMesh.visible=false;root.add(furMesh);
 /* Anneaux de Phase 2 / Phase 3 */
 const phaseGrp=new THREE.Group();phaseGrp.position.copy(d.pos);phaseGrp.visible=false;root.add(phaseGrp);
 const phMat1=new THREE.MeshBasicMaterial({color:cCol.clone(),transparent:true,opacity:.7,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
 const phMat2=new THREE.MeshBasicMaterial({color:new THREE.Color('#ff5a2a'),transparent:true,opacity:.75,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
 const phR1=new THREE.Mesh(new THREE.TorusGeometry(d.r*1.18,.09,8,48),phMat1);phR1.position.y=d.h*.5;phR1.rotation.x=PI*.38;phaseGrp.add(phR1);
 const phR2=new THREE.Mesh(new THREE.TorusGeometry(d.r*1.32,.08,8,48),phMat2);phR2.position.y=d.h*.54;phR2.rotation.x=-PI*.34;phR2.visible=false;phaseGrp.add(phR2);
 /* Complexe de Charge du Cataclysme (anneaux d'énergie + halo de tension + jauge au sol) */
 const cataGrp=new THREE.Group();cataGrp.position.copy(d.pos);cataGrp.visible=false;root.add(cataGrp);
 const haloMat=new THREE.ShaderMaterial({
  uniforms:{uT:{value:0},uUrg:{value:0},uRup:{value:0},uC1:{value:cCol.clone()}},
  vertexShader:'varying vec3 vN,vV;varying vec2 vU;void main(){vU=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'precision mediump float;uniform float uT,uUrg,uRup;uniform vec3 uC1;varying vec3 vN,vV;varying vec2 vU;void main(){float ndv=abs(dot(normalize(vN),normalize(vV)));float fr=pow(clamp(1.-ndv,0.,1.),1.75);float bands=.5+.5*sin(vU.y*28.-uT*(8.+uUrg*10.));vec3 col=mix(uC1,vec3(1.,.94,.8),clamp(uUrg*.35+uRup*.6,0.,1.))*1.5;float a=clamp((fr*.85+bands*.22)*(.55+.35*sin(uT*9.)),0.,.9);gl_FragColor=vec4(col,a);}',
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide
 });
 const cataHalo=new THREE.Mesh(new THREE.SphereGeometry(d.r*1.16,24,18),haloMat);cataHalo.position.y=d.h*.52;cataGrp.add(cataHalo);
 const cataRings=[];
 for(let i=0;i<3;i++){
  const rm=new THREE.MeshBasicMaterial({color:i===1?'#ffffff':t.col,transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  const r=new THREE.Mesh(new THREE.TorusGeometry(d.r*1.25,.085,8,44),rm);r.rotation.x=PI/2;cataGrp.add(r);cataRings.push({m:r,mat:rm});
 }
 const cataGroundMat=new THREE.MeshBasicMaterial({color:cCol.clone(),map:getRuneTex(),transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const cataGround=new THREE.Mesh(new THREE.PlaneGeometry(d.r*3.4,d.r*3.4),cataGroundMat);cataGround.rotation.x=-PI/2;cataGround.position.y=.09;cataGrp.add(cataGround);
 /* Carapace de scories (Gorgefonte) */
 let carGrp=null,carShards=[];
 if(t.k==='gorgefonte'){
  carGrp=new THREE.Group();carGrp.position.copy(d.pos);carGrp.visible=false;root.add(carGrp);
  const shMat=new THREE.MeshStandardMaterial({color:'#241510',emissive:'#ff5a14',emissiveIntensity:1.15,roughness:.58,metalness:.35,flatShading:true});
  const coreMat=new THREE.MeshBasicMaterial({color:'#ff7a1a',transparent:true,opacity:.14,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  const core=new THREE.Mesh(new THREE.IcosahedronGeometry(d.r*1.08,1),coreMat);core.position.y=d.h*.48;core.scale.y=1.18;carGrp.add(core);
  for(let i=0;i<10;i++){
   const row=i<6?0:1,ang=(row?((i-6)/4):i/6)*PI2+(row?.4:0),rad=d.r*(row?.85:1.12),yy=d.h*(row?.72:.42);
   const s=new THREE.Mesh(new THREE.DodecahedronGeometry(.62,0),shMat);
   s.scale.set(1.25,.85,.45);carGrp.add(s);carShards.push({m:s,ang,rad,yy,row});
  }
  carGrp.userData={shMat,coreMat};
 }
 /* Prisme Miroir solaire (Aurélith) */
 let mirGrp=null,mirFacets=[];
 if(t.k==='aurelith'){
  mirGrp=new THREE.Group();mirGrp.position.copy(d.pos);mirGrp.visible=false;root.add(mirGrp);
  const domeMat=new THREE.MeshBasicMaterial({color:'#ffe48a',transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
  const dome=new THREE.Mesh(new THREE.OctahedronGeometry(d.r*1.28,1),domeMat);dome.position.y=d.h*.52;dome.scale.y=1.15;mirGrp.add(dome);
  const gMat=new THREE.MeshBasicMaterial({color:'#fff6c8',transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  const g1=new THREE.Mesh(new THREE.TorusGeometry(d.r*1.32,.07,8,48),gMat);g1.position.y=d.h*.52;g1.rotation.x=PI*.3;mirGrp.add(g1);
  const g2=new THREE.Mesh(new THREE.TorusGeometry(d.r*1.24,.06,8,48),gMat);g2.position.y=d.h*.52;g2.rotation.y=PI*.4;mirGrp.add(g2);
  const fMat=new THREE.MeshStandardMaterial({color:'#fff3c4',emissive:'#ffd166',emissiveIntensity:1.1,roughness:.08,metalness:.85,transparent:true,opacity:.86,flatShading:true});
  for(let i=0;i<6;i++){
   const m=new THREE.Mesh(new THREE.OctahedronGeometry(.46,0),fMat);m.scale.set(.55,1.45,.18);mirGrp.add(m);mirFacets.push({m,a:i/6*PI2});
  }
  mirGrp.userData={dome,domeMat,g1,g2,gMat,fMat};
 }
 /* Couronne pré-éclipse (Nocthérax) */
 let preEcl=null,preEclMat=null;
 if(t.k==='noctherax'){
  preEclMat=new THREE.MeshBasicMaterial({color:'#b07dff',map:getEclipseTex(),transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
  preEcl=new THREE.Mesh(new THREE.PlaneGeometry(5.2,5.2),preEclMat);preEcl.position.copy(d.pos).setY(d.h+1.3);preEcl.visible=false;root.add(preEcl);
 }
 combatFx={G,u,t,root,socle,light,furMesh,furMat,phaseGrp,phR1,phR2,phMat1,phMat2,cataGrp,cataHalo,haloMat,cataRings,cataGround,cataGroundMat,
  carGrp,carShards,carAnim:1,mirGrp,mirFacets,mirAnim:1,preEcl,preEclMat,vtxMap:new Map(),rootMap:new Map(),anims:[],socleDim:1,dimActive:0,_ptAcc:0,_lastPh:1,_animFn:null};
 combatFx._animFn=(tt,dt)=>stepCombatFx(tt,dt);
 T3.envAnim.push(combatFx._animFn);
}
function ensureVortex(x){
 const fx=combatFx;if(!fx)return null;
 let v=fx.vtxMap.get(x);if(v)return v;
 const grp=new THREE.Group();grp.position.copy(F('upos')(x)).setY(.05);fx.root.add(grp);
 const matD=new THREE.MeshBasicMaterial({color:'#3ac8ff',map:getVortexTex(),transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const disc=new THREE.Mesh(new THREE.PlaneGeometry(3.8,3.8),matD);disc.rotation.x=-PI/2;grp.add(disc);
 const matR=new THREE.MeshBasicMaterial({color:'#bff4ff',map:getRuneTex(),transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const ring=new THREE.Mesh(new THREE.PlaneGeometry(4.2,4.2),matR);ring.rotation.x=-PI/2;ring.position.y=.02;grp.add(ring);
 const matH=new THREE.MeshBasicMaterial({color:'#5ee0ff',transparent:true,opacity:.36,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const helix=new THREE.Mesh(new THREE.CylinderGeometry(.95,1.55,2.2,18,1,true),matH);helix.position.y=1.1;grp.add(helix);
 v={grp,disc,ring,helix,matD,matR,matH,t:0};fx.vtxMap.set(x,v);return v;
}
function ensureRoots(x){
 const fx=combatFx;if(!fx)return null;
 let v=fx.rootMap.get(x);if(v)return v;
 const grp=new THREE.Group();grp.position.copy(F('upos')(x));fx.root.add(grp);
 const matBark=new THREE.MeshStandardMaterial({color:'#3d5a24',emissive:'#8be04a',emissiveIntensity:1.15,roughness:.65,flatShading:true});
 const matRing=new THREE.MeshBasicMaterial({color:'#9dff5a',map:getSealTex('sylvorne'),transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const ring=new THREE.Mesh(new THREE.PlaneGeometry(3.6,3.6),matRing);ring.rotation.x=-PI/2;ring.position.y=.05;grp.add(ring);
 const vines=[];
 for(let i=0;i<8;i++){
  const a=i/8*PI2+.25,h=1.7+((i%3)*.45),r=1.05+((i%2)*.22);
  const cone=new THREE.Mesh(new THREE.ConeGeometry(.14,h,5),matBark);
  cone.position.set(Math.cos(a)*r,h*.42,Math.sin(a)*r);
  cone.rotation.set(Math.sin(a)*.45,a,-Math.cos(a)*.45);
  cone.scale.set(1,.05,1);grp.add(cone);vines.push({m:cone,h});
 }
 v={grp,ring,vines,matBark,matRing,age:0};fx.rootMap.set(x,v);return v;
}
function stepCombatFx(tt,dt){
 const fx=combatFx;if(!fx)return;
 const G=J('G'),S=J('S'),T3=J('T3');
 if(!G||G!==fx.G||!S||S.screen!=='battle'||!J('V')){cleanupCombatFx();return}
 const u=fx.u,R=G.tit;if(!u||!R)return;
 const d=titanDim(u),furK=clamp(R.fur/REG.fureurMax,0,1),dim=(fx.socleDim!=null?fx.socleDim:1)*(u.tpl.id==='ti_aurelith'?.45:1);
 const cataOn=!fx.ending&&(u.tC>0||u._cataWait);
 const seveOk=R.id==='sylvorne'&&!has(u,'burn')&&!has(u,'scandal');
 fx.socle.grp.position.set(d.home.x,.02,d.home.z);
 fx.socle.update(tt,{fur:fx.ending?0:furK,phase:R.ph,cata:cataOn?(u.tC<=1?1:2):0,crack:R.ph>=2?.25:0,dim:R.id==='sylvorne'&&!seveOk?dim*.55:dim});
 fx.light.position.set(d.pos.x,3.4+d.iy,d.pos.z);
 /* Aura de Fureur */
 if(!fx.ending&&!u.dead&&R.fur>0.01){
  fx.furMesh.visible=true;fx.furMesh.position.set(d.pos.x,d.h*.52+d.iy,d.pos.z);
  fx.furMat.uniforms.uT.value=tt;fx.furMat.uniforms.uFur.value=clamp(R.fur/1.5,0.12,1);
 }else fx.furMesh.visible=false;
 /* Phases 2 & 3 */
 if(!fx.ending&&!u.dead&&R.ph>=2){
  fx.phaseGrp.visible=true;fx.phaseGrp.position.set(d.pos.x,d.pos.y+d.iy,d.pos.z);
  fx.phR1.rotation.z=tt*1.6;fx.phR1.rotation.y=tt*.7;fx.phMat1.opacity=.45+.25*Math.sin(tt*3.5);
  fx.phR2.visible=R.ph>=3;
  if(R.ph>=3){fx.phR2.rotation.z=-tt*2.4;fx.phR2.rotation.x=-PI*.34+Math.sin(tt*2)*.15;fx.phMat2.opacity=.55+.3*Math.sin(tt*5)}
 }else fx.phaseGrp.visible=false;
 /* Charge du Cataclysme : anneaux d'énergie + halo de tension + particules montantes */
 if(!fx.ending&&!u.dead&&cataOn){
  fx.cataGrp.visible=true;fx.cataGrp.position.set(d.pos.x,d.pos.y+d.iy,d.pos.z);
  const urg=u.tC<=1?1:0,rup=u.tH0?clamp((u.tH0-(u.hp+u.sh))/R.rup,0,1):0;
  fx.haloMat.uniforms.uT.value=tt;fx.haloMat.uniforms.uUrg.value=urg;fx.haloMat.uniforms.uRup.value=rup;
  fx.cataHalo.scale.setScalar(1+.06*Math.sin(tt*(urg?11:6)));
  fx.cataGround.position.set(d.home.x-d.pos.x,.09-d.iy,d.home.z-d.pos.z);
  fx.cataGround.rotation.z=tt*(urg?2.4:1.1);fx.cataGroundMat.opacity=.65+.3*Math.sin(tt*(urg?10:5));
  fx.cataRings.forEach((cr,i)=>{
   const f=(tt*(urg?.95:.52)+i/3)%1;
   cr.m.position.y=.2+f*d.h*.95;cr.m.scale.setScalar(1.25-.45*f);cr.m.rotation.z=tt*(i%2?-2.5:2.5);
   cr.mat.opacity=Math.sin(f*PI)*(urg?.95:.72);
  });
 }else fx.cataGrp.visible=false;
 /* Carapace de scories (Gorgefonte) */
 if(fx.carGrp){
  const showCar=!fx.ending&&!u.dead&&R.id==='gorgefonte'&&u.tCar&&u.sh>0;
  fx.carGrp.visible=!!showCar;
  if(showCar){
   fx.carGrp.position.set(d.pos.x,d.pos.y+d.iy,d.pos.z);fx.carAnim=Math.min(1,fx.carAnim+dt/320);
   const k=1+(1-eo(fx.carAnim))*.85;
   fx.carShards.forEach((s,i)=>{
    const a=s.ang+tt*(s.row?-.45:.35);
    s.m.position.set(Math.cos(a)*s.rad*k,s.yy+Math.sin(tt*2.4+i)*.22,Math.sin(a)*s.rad*k);
    s.m.lookAt(d.pos.x,d.pos.y+d.iy+s.yy,d.pos.z);s.m.rotation.z+=tt*.6+i;
   });
   fx.carGrp.userData.shMat.emissiveIntensity=.9+.45*Math.sin(tt*4);
   fx.carGrp.userData.coreMat.opacity=.12+.06*Math.sin(tt*5);
  }
 }
 /* Miroir solaire (Aurélith) */
 if(fx.mirGrp){
  const showMir=!fx.ending&&!u.dead&&R.id==='aurelith'&&u.tMir;
  fx.mirGrp.visible=!!showMir;
  if(showMir){
   fx.mirGrp.position.set(d.pos.x,d.pos.y+d.iy,d.pos.z);fx.mirAnim=Math.min(1,fx.mirAnim+dt/320);
   const sc=eo(fx.mirAnim),ud=fx.mirGrp.userData;
   fx.mirGrp.scale.setScalar(Math.max(.05,sc));
   ud.dome.rotation.y=tt*.45;ud.domeMat.opacity=.07+.04*Math.sin(tt*4);ud.gMat.opacity=.5;
   ud.g1.rotation.z=tt*1.7;ud.g2.rotation.x=-tt*1.4;ud.g2.rotation.z=tt*.9;
   fx.mirFacets.forEach((f,i)=>{
    const a=f.a+tt*1.05;f.m.position.set(Math.cos(a)*d.r*1.36,d.h*.52+Math.sin(tt*2.6+i)*.35,Math.sin(a)*d.r*1.36);
    f.m.rotation.set(0,-a+PI/2,Math.sin(tt*2+i)*.15);
   });
   if(u._mirHit){u._mirHit=0;fxMiroirReflet(u)}
  }
 }
 /* Pré-éclipse (Nocthérax) */
 if(fx.preEcl){
  const showPre=!fx.ending&&!u.dead&&R.id==='noctherax'&&R.ecl<=1;
  fx.preEcl.visible=showPre;
  if(showPre){
   fx.preEcl.position.set(d.pos.x,d.h+1.3,d.pos.z);
   if(T3&&T3.camera)fx.preEcl.quaternion.copy(T3.camera.quaternion);
   fx.preEclMat.opacity=.55+.35*Math.sin(tt*5);
  }
 }
 /* Vortex marin d'Ondulame & Racines lumineuses de Sylvorne sur l'équipe 0 */
 const alive0=G.units.filter(x=>x.team===0&&!x.dead&&x.m);
 alive0.forEach(x=>{
  if(!fx.ending&&R.id==='ondulame'&&x.tMq){
   const v=ensureVortex(x),up=F('upos')(x),danger=x.hp<x.max*REG.mareeSeuil&&!x.sh;
   v.grp.position.set(up.x,.05,up.z);v.disc.rotation.z=-tt*(danger?4.2:2.4);v.ring.rotation.z=tt*(danger?2.8:1.5);
   v.helix.rotation.y=tt*3.5;v.helix.scale.y=.75+.25*Math.sin(tt*6);
   v.matD.color.set(danger?'#ff5a7a':'#3ac8ff');v.matR.color.set(danger?'#ffd0dc':'#bff4ff');
   v.matH.color.set(danger?'#ff7096':'#5ee0ff');v.matD.opacity=danger?.88+.12*Math.sin(tt*9):.72;
  }
  if(!fx.ending&&R.id==='sylvorne'&&x._tiRoot&&has(x,'stun')){
   const v=ensureRoots(x),up=F('upos')(x);v.age=Math.min(1,v.age+dt/260);
   v.grp.position.copy(up);v.ring.rotation.z=tt*.9;
   const k=eo(v.age);v.vines.forEach((vn,i)=>{vn.m.scale.set(1,Math.max(.05,k*(1+.06*Math.sin(tt*4+i))),1)});
   v.matBark.emissiveIntensity=.9+.4*Math.sin(tt*3.5);
  }
 });
 fx.vtxMap.forEach((v,x)=>{if(fx.ending||x.dead||!x.tMq||G.units.indexOf(x)<0){disposeNode(v.grp);fx.vtxMap.delete(x)}});
 fx.rootMap.forEach((v,x)=>{if(fx.ending||x.dead||!has(x,'stun')||G.units.indexOf(x)<0){x._tiRoot=0;disposeNode(v.grp);fx.rootMap.delete(x)}});
 /* Lumière d'intensité dynamique */
 let lInt=0;if(cataOn)lInt=Math.max(lInt,u.tC<=1?3.2:2.0);if(R.ph>=3&&!fx.ending)lInt=Math.max(lInt,1.4+.4*Math.sin(tt*4));
 if(fx.flashLum>0){lInt=Math.max(lInt,fx.flashLum);fx.flashLum=Math.max(0,fx.flashLum-dt*.008)}
 fx.light.intensity=fx.ending?0:lInt;
 /* Émission particulaire régulière (indépendante du framerate) */
 fx._ptAcc+=dt;
 if(!fx.ending&&!u.dead&&fx._ptAcc>=110){
  fx._ptAcc=0;const pfx=F('pfx');
  if(pfx){
   if(R.fur>.15){
    const nF=Math.min(4,1+Math.floor(R.fur));
    pfx({x:d.pos.x,y:.6,z:d.pos.z},{n:nF,col:R.fur>=1?'#ff4a1a':fx.t.col,col2:'#ffd166',sp:1.4,up:2.8+R.fur,g:-1.2,drag:.9,tb:3,life:820,size:.2,spread:d.r*1.5});
   }
   if(cataOn){
    const a=Math.random()*PI2,rr=d.r*1.25;
    pfx({x:d.pos.x+Math.cos(a)*rr,y:.25,z:d.pos.z+Math.sin(a)*rr},{n:u.tC<=1?4:2,col:u.tC<=1?'#ffffff':fx.t.col,col2:fx.t.col,sp:.9,up:4.5,g:-2,drag:.6,life:780,size:u.tC<=1?.24:.18});
   }
   if(R.id==='gorgefonte'&&u.tCar&&u.sh>0)pfx({x:d.pos.x,y:d.h*.45,z:d.pos.z},{n:2,col:'#ff6a1a',col2:'#ffd166',sp:2.1,up:1.4,g:3,drag:.8,life:600,size:.17,spread:d.r*1.4});
   if(R.id==='aurelith'&&u.tMir)pfx({x:d.pos.x,y:d.h*.5,z:d.pos.z},{n:2,col:'#fff4b8',col2:'#ffd166',sp:1.6,up:1.1,g:-.5,drag:1.4,life:650,size:.16,spread:d.r*1.6});
   if(R.id==='ondulame')fx.vtxMap.forEach((v,x)=>{const up=F('upos')(x);pfx({x:up.x,y:.2,z:up.z},{n:2,col:x.hp<x.max*REG.mareeSeuil&&!x.sh?'#ff7096':'#8fe0ff',col2:'#ffffff',ring:1,sp:2.2,up:2.2,drag:1.5,life:520,size:.15})});
  }
 }
 /* Animations transitoires */
 for(let i=fx.anims.length-1;i>=0;i--){
  const a=fx.anims[i];a.t+=dt;const p=Math.min(1,a.t/a.dur);
  try{a.fn(p)}catch(e){}
  if(p>=1){fx.anims.splice(i,1);try{a.onEnd&&a.onEnd()}catch(e){}}
 }
}
function fxPhaseTransition(u,ph){
 if(!combatFx||!u||!u.m)return;
 const d=titanDim(u),t=combatFx.t,pfx=F('pfx');
 combatFx.flashLum=ph===3?6.5:4.5;
 F('shake')(ph===3?850:520);F('flash')(t.col+(ph===3?'66':'44'));
 F('ringFx')(d.pos,t.col,10+ph*2,900);F('ringFx')(d.pos,'#ffffff',6+ph,650);
 if(pfx)pfx({x:d.pos.x,y:1.2,z:d.pos.z},{n:ph===3?38:24,col:t.col,col2:'#ffffff',sp:9+ph*2,up:5,g:6,drag:.9,life:950,size:.28,bn:1});
 if(ph===3)try{F('roar')(u)}catch(e){}
 const grp=new THREE.Group();grp.position.copy(d.pos);combatFx.root.add(grp);
 const matP=new THREE.MeshBasicMaterial({color:ph===3?'#ff5a2a':t.col,transparent:true,opacity:.75,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const pil=new THREE.Mesh(new THREE.CylinderGeometry(d.r*.9,d.r*1.35,d.h*2.2,24,1,true),matP);pil.position.y=d.h*1.1;grp.add(pil);
 const matC=new THREE.MeshBasicMaterial({color:t.col,map:getCracksTex(),transparent:true,opacity:.95,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const cr=new THREE.Mesh(new THREE.PlaneGeometry(13,13),matC);cr.rotation.x=-PI/2;cr.position.y=.08;grp.add(cr);
 pushCombatAnim(780,p=>{pil.scale.set(1+p*1.4,1,1+p*1.4);matP.opacity=.75*(1-p);matC.opacity=.95*(1-p)},()=>disposeNode(grp));
}
function fxCataAnnonce(u,col){
 if(!combatFx||!u||!u.m)return;
 const d=titanDim(u),pfx=F('pfx');combatFx.flashLum=3.6;
 if(pfx)pfx({x:d.pos.x,y:.4,z:d.pos.z},{n:22,col:col||combatFx.t.col,col2:'#ffffff',ring:1,sp:3.2,up:5.2,g:-1.5,drag:.8,life:900,size:.24});
 const mat=new THREE.MeshBasicMaterial({color:col||combatFx.t.col,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const m=new THREE.Mesh(new THREE.CylinderGeometry(d.r*.65,d.r*1.15,d.h*1.7,20,1,true),mat);m.position.set(d.pos.x,d.h*.85,d.pos.z);combatFx.root.add(m);
 pushCombatAnim(620,p=>{m.scale.set(1.2-p*.45,1+p*.2,1.2-p*.45);mat.opacity=.55*Math.sin(p*PI)},()=>disposeNode(m));
}
function fxCataBrise(u){
 if(!combatFx||!u||!u.m)return;
 const d=titanDim(u),pfx=F('pfx');combatFx.flashLum=5.5;
 F('ringFx')(d.pos,'#ffffff',10,700);F('ringFx')(d.pos,'#ffd166',7,550);
 if(pfx)pfx({x:d.pos.x,y:d.h*.5,z:d.pos.z},{n:34,col:'#ffffff',col2:'#ffd166',sp:11,up:3.5,g:9,drag:.85,life:800,size:.26,bn:1});
 const grp=new THREE.Group();grp.position.copy(d.pos);combatFx.root.add(grp);
 const rings=[];
 for(let i=0;i<3;i++){
  const mat=new THREE.MeshBasicMaterial({color:i%2?'#ffd166':'#ffffff',transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  const r=new THREE.Mesh(new THREE.TorusGeometry(d.r*1.2,.1,8,40),mat);r.position.y=d.h*(.25+i*.25);r.rotation.set(PI/2+.2*(i-1),i*.5,0);grp.add(r);rings.push({m:r,mat});
 }
 pushCombatAnim(480,p=>rings.forEach((r,i)=>{r.m.scale.setScalar(1+p*2.6);r.m.rotation.z+=.12*(i%2?1:-1);r.mat.opacity=.9*(1-p)}),()=>disposeNode(grp));
}
function fxCataclysmeImpact(u,pv){
 if(!combatFx||!u||!u.m)return;
 const d=titanDim(u),t=combatFx.t,pfx=F('pfx'),fs=pv?[pv]:foes(u);
 combatFx.flashLum=6.5;
 const ctr=new THREE.Vector3();if(fs.length){fs.forEach(x=>ctr.add(F('upos')(x)));ctr.multiplyScalar(1/fs.length)}else ctr.set(-5,0,0);
 F('ringFx')(ctr,t.col,pv?8:14,850);F('ringFx')(ctr,'#ffffff',pv?5:9,650);
 const grp=new THREE.Group();combatFx.root.add(grp);
 const matC=new THREE.MeshBasicMaterial({color:t.col,map:getCracksTex(),transparent:true,opacity:.95,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const cr=new THREE.Mesh(new THREE.PlaneGeometry(pv?8:14,pv?8:14),matC);cr.rotation.x=-PI/2;cr.position.set(ctr.x,.08,ctr.z);grp.add(cr);
 const beams=fs.map(x=>{
  const xp=F('upos')(x),bm=new THREE.MeshBasicMaterial({color:t.col,transparent:true,opacity:.72,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
  const b=new THREE.Mesh(new THREE.CylinderGeometry(.55,1.35,14,16,1,true),bm);b.position.set(xp.x,7,xp.z);grp.add(b);
  if(pfx)pfx({x:xp.x,y:.8,z:xp.z},{n:22,col:t.col,col2:'#ffffff',sp:9.5,up:5.5,g:11,drag:.85,life:750,size:.26,bn:1});
  return{m:b,mat:bm};
 });
 pushCombatAnim(760,p=>{matC.opacity=.95*(1-p);beams.forEach(b=>{b.m.scale.set(1+p*1.1,1,1+p*1.1);b.mat.opacity=.72*(1-p)})},()=>disposeNode(grp));
}
function fxCarapacePose(u){
 if(!combatFx||!u||!u.m)return;
 combatFx.carAnim=0;combatFx.flashLum=3.4;
 const d=titanDim(u),pfx=F('pfx');
 F('ringFx')(d.pos,'#ff6a1a',7,650);
 if(pfx)pfx({x:d.pos.x,y:1.5,z:d.pos.z},{n:24,col:'#ff6a1a',col2:'#ffd166',inw:d.r*2.1,life:360,size:.25});
 F('smoke')(F('wp')(u,1.5),6,'#2a1a14',2.2,.9);
}
function fxCarapaceBris(u){
 if(!combatFx||!u||!u.m)return;
 const d=titanDim(u),pfx=F('pfx');combatFx.flashLum=4.8;
 F('ringFx')(d.pos,'#ff6a1a',9,700);F('ringFx')(d.pos,'#ffffff',6,520);F('shake')(450);
 if(pfx)pfx({x:d.pos.x,y:d.h*.48,z:d.pos.z},{n:36,col:'#ff7a1a',col2:'#ffd166',sp:11.5,up:4.5,g:16,drag:.75,life:820,size:.26,bn:2});
 F('smoke')(F('wp')(u,1.6),7,'#2c1f1a',2.2,1.1);
 const grp=new THREE.Group();grp.position.copy(d.pos);combatFx.root.add(grp);
 const mat=new THREE.MeshStandardMaterial({color:'#2c1a14',emissive:'#ff6a1a',emissiveIntensity:1.5,roughness:.5,flatShading:true});
 const shards=[];
 for(let i=0;i<12;i++){
  const a=i/12*PI2+rd(-.2,.2),m=new THREE.Mesh(new THREE.DodecahedronGeometry(.48,0),mat);
  m.scale.set(1.2,.75,.5);m.position.set(Math.cos(a)*d.r,d.h*(.25+Math.random()*.45),Math.sin(a)*d.r);grp.add(m);
  shards.push({m,vx:Math.cos(a)*rd(5,10),vy:rd(3,7.5),vz:Math.sin(a)*rd(5,10),rx:rd(-8,8),rz:rd(-8,8),y0:m.position.y,x0:m.position.x,z0:m.position.z});
 }
 pushCombatAnim(780,p=>{
  const s=p*.78;shards.forEach(q=>{
   const y=Math.max(.12,q.y0+q.vy*s-9.5*s*s);
   q.m.position.set(q.x0+q.vx*s,y,q.z0+q.vz*s);q.m.rotation.x=q.rx*s;q.m.rotation.z=q.rz*s;
   q.m.scale.setScalar(Math.max(.02,1-p*.85));
  });mat.emissiveIntensity=1.5*(1-p);
 },()=>disposeNode(grp));
}
function fxEngloutissement(mq,bas){
 if(!combatFx||!mq||!mq.m)return;
 const p0=F('upos')(mq),pfx=F('pfx');
 F('ringFx')(p0,'#3ac8ff',bas?7:4.5,820);if(bas)F('ringFx')(p0,'#ffffff',4.5,600);
 if(pfx)pfx({x:p0.x,y:.6,z:p0.z},{n:bas?34:22,col:'#8fe0ff',col2:'#2299ff',sp:bas?9:6.5,up:bas?7.5:5,g:13,drag:.8,life:800,size:.22,bn:1});
 F('smoke')(F('wp')(mq,.8),bas?6:4,'#d8f6ff',1.6,.9);
 const grp=new THREE.Group();grp.position.set(p0.x,.06,p0.z);combatFx.root.add(grp);
 const matD=new THREE.MeshBasicMaterial({color:'#3ac8ff',map:getVortexTex(),transparent:true,opacity:.95,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const disc=new THREE.Mesh(new THREE.PlaneGeometry(bas?6.2:4.6,bas?6.2:4.6),matD);disc.rotation.x=-PI/2;grp.add(disc);
 const matC=new THREE.MeshBasicMaterial({color:'#9be8ff',transparent:true,opacity:.75,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const geyser=new THREE.Mesh(new THREE.CylinderGeometry(bas?1.4:1.0,.5,bas?9.5:6,20,1,true),matC);geyser.position.y=bas?4.7:3;grp.add(geyser);
 pushCombatAnim(820,p=>{
  const k=Math.sin(p*PI);disc.rotation.z=-p*10;disc.scale.setScalar(.8+p*.9);matD.opacity=.95*(1-p);
  geyser.rotation.y=p*12;geyser.scale.set(.7+k*.8,Math.max(.08,k*1.15),.7+k*.8);matC.opacity=.75*k;
 },()=>disposeNode(grp));
}
function fxSeve(u){
 if(!combatFx||!u||!u.m)return;
 const d=titanDim(u),pfx=F('pfx');
 F('ringFx')(d.pos,'#8be04a',6.5,720);
 if(pfx)pfx({x:d.pos.x,y:.7,z:d.pos.z},{n:22,col:'#b7f36b',col2:'#fff6b0',sp:1.6,up:3.8,g:-1.2,drag:.9,tb:4,life:920,size:.22,spread:d.r*1.4});
 const grp=new THREE.Group();grp.position.copy(d.pos);combatFx.root.add(grp);
 const rings=[];
 for(let i=0;i<2;i++){
  const mat=new THREE.MeshBasicMaterial({color:i?'#e9ffb0':'#8be04a',transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  const r=new THREE.Mesh(new THREE.TorusGeometry(d.r*1.15,.08,8,40),mat);r.rotation.x=PI/2;grp.add(r);rings.push({m:r,mat});
 }
 pushCombatAnim(680,p=>rings.forEach((r,i)=>{const q=clamp(p*1.2-i*.18,0,1);r.m.position.y=.2+q*d.h*.92;r.m.scale.setScalar(1.1-.25*q);r.mat.opacity=.85*Math.sin(q*PI)}),()=>disposeNode(grp));
}
function fxRacines(x){
 if(!x)return;x._tiRoot=1;
 if(!combatFx||!x.m)return;
 ensureRoots(x);
 const p0=F('upos')(x),pfx=F('pfx');
 F('ringFx')(p0,'#8be04a',3.5,580);
 if(pfx)pfx({x:p0.x,y:.4,z:p0.z},{n:18,col:'#8be04a',col2:'#e9ffb0',sp:4.2,up:3.5,g:4,drag:1.2,tb:5,life:780,size:.2});
}
function fxMiroirDebut(u){
 if(!combatFx||!u||!u.m)return;
 combatFx.mirAnim=0;combatFx.flashLum=4.2;
 const d=titanDim(u),pfx=F('pfx');
 if(pfx)pfx({x:d.pos.x,y:d.h*.5,z:d.pos.z},{n:26,col:'#ffffff',col2:'#ffd166',sp:6.5,up:2,g:1,drag:1.3,life:720,size:.22});
}
function fxMiroirReflet(u){
 if(!combatFx||!u||!u.m)return;
 const d=titanDim(u),pfx=F('pfx');combatFx.flashLum=4.4;
 F('ringFx')(d.pos,'#fff1b8',5.5,420);
 if(pfx)pfx({x:d.pos.x-1.2,y:d.h*.5,z:d.pos.z},{n:16,col:'#ffffff',col2:'#ffd166',sp:9,up:1,g:2,drag:1.2,life:460,size:.22});
}
function fxMiroirFin(u){
 if(!combatFx||!u||!u.m)return;
 const d=titanDim(u),pfx=F('pfx');
 if(pfx)pfx({x:d.pos.x,y:d.h*.5,z:d.pos.z},{n:18,col:'#ffd166',col2:'#ffffff',sp:4.5,up:1.5,g:3,drag:1.2,life:650,size:.18});
}
function fxEclipse(u){
 if(!combatFx||!u||!u.m)return;
 const fx=combatFx,d=titanDim(u),T3=J('T3'),pfx=F('pfx'),targets=foes(u).filter(x=>x.m);
 fx.flashLum=4.8;
 const grp=new THREE.Group();fx.root.add(grp);
 const matE=new THREE.MeshBasicMaterial({color:'#ffffff',map:getEclipseTex(),transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const orb=new THREE.Mesh(new THREE.PlaneGeometry(8.5,8.5),matE);orb.position.set(0,7.2,-1.5);grp.add(orb);
 const matV=new THREE.MeshBasicMaterial({color:'#0a0414',transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const veil=new THREE.Mesh(new THREE.CircleGeometry(18,48),matV);veil.rotation.x=-PI/2;veil.position.set(-2,.07,0);grp.add(veil);
 const matOrbs=new THREE.MeshBasicMaterial({color:'#d09cff',transparent:true,opacity:.95,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
 const drains=[];
 targets.forEach(x=>{
  const xp=F('upos')(x);
  F('ringFx')(xp,'#b07dff',3.2,650);
  if(pfx)pfx({x:xp.x,y:1.2,z:xp.z},{n:12,col:'#b07dff',col2:'#ff5a8a',sp:2.2,up:3.4,g:-1,drag:1.1,life:800,size:.2});
  for(let k=0;k<3;k++){
   const o=new THREE.Mesh(new THREE.OctahedronGeometry(.22,0),matOrbs);grp.add(o);
   drains.push({m:o,from:xp.clone().setY(1.2+k*.4),to:new THREE.Vector3(0,7.2,-1.5),off:(k-1)*.45});
  }
 });
 if(T3&&T3.lb)fx.dimActive=1;
 pushCombatAnim(1350,p=>{
  const env=p<.22?p/.22:p>.75?(1-p)/.25:1;
  if(T3&&T3.camera)orb.quaternion.copy(T3.camera.quaternion);
  orb.rotateZ(p*1.8);orb.scale.setScalar(.35+.75*Math.min(1,p*3.5));matE.opacity=env*.96;
  matV.opacity=env*.62;
  drains.forEach((dr,i)=>{
   const q=clamp((p-.08)/.68,0,1);
   dr.m.position.lerpVectors(dr.from,dr.to,sm(q));
   dr.m.position.y+=Math.sin(q*PI)*(2.2+dr.off);
   dr.m.rotation.y=p*12+i;dr.m.scale.setScalar(Math.max(.01,(1-q*.7)*env));
  });
  if(T3&&T3.lb){const k=1-.74*env;if(T3.hemi)T3.hemi.intensity=T3.lb.h*k;if(T3.dl)T3.dl.intensity=T3.lb.d*k}
 },()=>{
  if(T3&&T3.lb&&fx===combatFx){if(T3.hemi)T3.hemi.intensity=T3.lb.h;if(T3.dl)T3.dl.intensity=T3.lb.d;fx.dimActive=0}
  disposeNode(grp);
 });
}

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
  if(typeof v==='number'&&v<h&&h>0){let d=h-v;const G=J('G');if(G&&G.active===u)d*=REG.peau;d=Math.min(d,u.max*REG.plafond);R.deg[R.k]+=Math.min(d,h);v=h-d;if(u.tMir&&J('V'))u._mirHit=1}
  h=v}});
}
/* juste avant la construction 3D (appelé par beginBattle) */
function depart(G){
 cleanupCombatFx();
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
 try{m.outer.updateMatrixWorld(true);const bb=new THREE.Box3(),sk=[m.blob,m.base,m.deb,m.bub,m.halo],vu=o=>{if(sk.indexOf(o)>=0||!o.visible||/^tit_aaa_/.test(o.name||''))return;
  if(o.isMesh&&o.geometry&&o.geometry.attributes&&o.geometry.attributes.position){const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();bb.union(g.boundingBox.clone().applyMatrix4(o.matrixWorld))}o.children.forEach(vu)};
  vu(m.outer);const top=(bb.max.y-m.outer.position.y)/k;if(isFinite(top)&&top>0&&top<60)m.dky=top+.45/k}catch(e){}
 try{initCombatFx(G,u,t)}catch(e){console.warn('Titans (cercle) :',e)}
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
  cleanTeam0Fx();
  G.units.filter(x=>x.team===0).forEach(x=>{if(x.m)F('rm')(x.m.outer);R.dead.push(x)});G.units=G.units.filter(x=>x.team===1);
  const specs=G.titEq[R.k],sl=F('slotsFor')(specs.length),nu=specs.map((x,i)=>F('mkUnit')(x,0,sl[i]));
  if(window.Creat)Creat.pre(nu.map(x=>x.tpl.id));
  G.units=nu.concat(G.units);if(V)nu.forEach(x=>{x.m=F('buildChar')(x)});
  if(window.Camps)try{Camps.depart(G)}catch(e){console.warn('Titans (chef) :',e)}
  /* le titan reprend son souffle : fureur à zéro, cataclysme annulé, il laisse la nouvelle équipe se placer */
  if(u&&!u.dead){R.fur=0;u.tC=0;u._cataWait=0;u._mirHit=0;u.en=0;u.tm=0;majAtq(u,R);pop(u,'REPREND SON SOUFFLE','info')}
  G.t0=1e9;
  if(V)F('waveIntro')(nu);
  F('render')();
  F('later')(()=>{if(J('G')!==G)return;G.waving=false;nu.forEach(x=>x.tpl.onStart&&x.tpl.onStart(x));F('next')()},V?1800:200);
 },V?2300:200);
 return true;
}
/* ====================== mécaniques ====================== */
function tourAnnonce(u,txt,ban,sub,col){
 pop(u,txt,'debuff');if(J('V')){if(ban)F('banner')(ban,1,sub);if(u.m){F('ringFx')(F('upos')(u),col||'#ff8a2a',9,900);F('burstAt')(F('wp')(u,2.6),col||'#ffb347',20,1);fxCataAnnonce(u,col)}}
 F('sfx')('buff');F('render')();F('later')(()=>F('endTurn')(u),1100);
}
function cataclysme(u){
 const G=J('G'),R=G.tit,t=TI(R.id),pv=foes(u).find(x=>has(x,'taunt'));R.cata++;u.tC=0;u._cataWait=0;
 if(pv){log(`${Nn(pv)} encaisse seul ${t.cata} !`);hit(u,pv,REG.coupProv/.55)}
 else{log(`<b>${t.cata}</b> s’abat sur toute ton équipe !`);foes(u).forEach(x=>hit(u,x,REG.coupTous/.55))}
 if(J('V')){F('shake')(900);F('flash')(t.col+'55');fxCataclysmeImpact(u,pv);if(window.MoteurAAA){const tp=pv&&pv.m?F('upos')(pv):new THREE.Vector3(-4.5,0,0);MoteurAAA.ultImpact(tp,t.col,1.75);}}
}
function carapace(u,R){
 if(u.dead)return;shield(u,REG.carapace);u.tCar=1;pop(u,'CARAPACE DE SCORIES','buff');log(`${Nn(u)} se couvre d’une <b>carapace de scories</b> : elle renvoie ${Math.round(REG.carapaceRenvoi*100)} % des coups tant qu’elle tient.`);
 if(J('V')&&u.m){F('burstAt')(F('wp')(u,2),'#ff6a1a',16,1);F('smoke')(F('wp')(u,1.5),5,'#2a1a14',2,.8);fxCarapacePose(u)}
}
/* surveille : phases, garde brisée, carapace brisée (après chaque affichage et au début de ses tours) */
function veille(){
 const G=J('G');if(!G||G.kind!=='tit'||G.over||!G.tit)return;const R=G.tit,u=titan(G),V=J('V');if(!u||u.dead)return;let ch=0;const t=TI(R.id);
 if(u.tC>0){const d=u.tH0-(u.hp+u.sh);if(d>=R.rup){u.tC=0;u._cataWait=0;u.en=0;R.brises++;ch=1;addEff(u,'defDown',REG.sonne);tmv(u,-50,true);pop(u,'TITAN SONNÉ','debuff');
  log(`<b>${t.nom} est sonné !</b> ${t.cata} retombe à vide (DÉF−, −25 % de jauge).`);F('sfx')('crit');if(V){F('banner')('Titan sonné !',0,t.cata+' est brisé');F('flash')();F('shake')(500);fxCataBrise(u)}}}
 if(u.tCar&&!u.sh){u.tCar=0;ch=1;addEff(u,'defDown',2);pop(u,'CARAPACE BRISÉE','debuff');log(`<b>La carapace de ${Nn(u)} vole en éclats !</b> Il est à découvert (DÉF−).`);F('sfx')('crit');if(V){F('banner')('Carapace brisée',0,'Gorgefonte est à découvert');fxCarapaceBris(u)}}
 if(R.ph===1&&u.hp<u.max*REG.phases[0]){R.ph=2;R.phM*=REG.ph2;majAtq(u,R);ch=1;log(`<b>Phase 2</b> — ${t.nom} se met en colère : il frappe plus fort.`);if(V){F('banner')(t.nom+' se met en colère',1,'Phase 2');fxPhaseTransition(u,2)}F('sfx')('debuff');if(R.id==='gorgefonte')carapace(u,R)}
 if(R.ph===2&&u.hp<u.max*REG.phases[1]){R.ph=3;R.phM*=REG.ph3;majAtq(u,R);ch=1;log(`<b>Phase 3</b> — Fureur du titan : il joue plus souvent et son cataclysme ne prévient plus qu’un tour avant.`);if(V){F('banner')('Fureur du titan',1,'Phase 3');fxPhaseTransition(u,3)}F('sfx')('debuff');if(R.id==='gorgefonte')carapace(u,R)}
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
   if(V&&mq.m){F('ringFx')(F('upos')(mq),'#3ac8ff',4,800);F('burstAt')(F('wp')(mq,1),'#8fe0ff',22,0);F('shake')(500);fxEngloutissement(mq,bas)}
   if(bas){log(`<b>${t.nom} engloutit ${Nn(mq)} !</b>`);pop(mq,'ENGLOUTI','crit');dmg(mq,mq.hp+mq.sh,false,'englouti')}
   else{log(`${t.nom} tente d’engloutir ${Nn(mq)}, qui résiste.`);dmg(mq,Math.max(1,Math.round(mq.max*REG.mareeCoup*(has(mq,'defUp')?.5:1))),false,'marée')}
   F('sfx')('crit');F('render')();F('later')(()=>F('endTurn')(u),1000);return true}
  if(u.tT%REG.maree===1){const x=plusBlesse(u);if(x){x.tMq=1;pop(x,'MARQUÉ PAR LA MARÉE','debuff');log(`${t.nom} fixe ${Nn(x)} : <b>il l’engloutira à son prochain tour</b> s’il est sous ${Math.round(REG.mareeSeuil*100)} % de PV.`);if(V){F('banner')('Marqué par la marée',1,x.tpl.name+' : soigne-le ou protège-le');if(x.m){ensureVortex(x);F('ringFx')(F('upos')(x),'#3ac8ff',3.2,650)}}}}
  return false}
 if(R.id==='sylvorne'){
  if(!has(u,'burn')&&!has(u,'scandal')&&u.hp<u.max){const v=Math.round(u.max*REG.seve);u.hp=Math.min(u.max,u.hp+v);pop(u,'SÈVE +'+nb(v),'heal');if(V)fxSeve(u)}
  if(R.ph>=2&&u.tT%REG.racines===0){const x=plusFort(u);if(x){addEff(x,'stun',1);log(`Les racines de ${t.nom} immobilisent ${Nn(x)}.`);if(V&&x.m){F('burstAt')(F('wp')(x,.4),'#8be04a',14,1);fxRacines(x)}}}
  return false}
 if(R.id==='aurelith'){
  if(u.tMir){u.tMir=0;pop(u,'FIN DU MIROIR','info');if(V)fxMiroirFin(u)}
  if(u.tT%REG.miroir===2){u.tMir=1;log(`<b>${t.nom} devient miroir</b> : jusqu’à son prochain tour, il renvoie ${Math.round(REG.miroirRenvoi*100)} % des dégâts.`);if(V)fxMiroirDebut(u);tourAnnonce(u,'MIROIR SOLAIRE','Miroir solaire','Il renvoie '+Math.round(REG.miroirRenvoi*100)+' % des dégâts jusqu’à son prochain tour','#ffd166');return true}
  return false}
 if(R.id==='noctherax'){
  R.ecl--;
  if(R.ecl<=0){R.ecl=REG.eclipse;log(`<b>Éclipse !</b> ${t.nom} avale la lumière : tes dragons perdent leur énergie et leurs bonus.`);
   if(V)fxEclipse(u);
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
 if(u.tC>0){u.tC--;if(u.tC===0){u.en=100;u._cataWait=1;const pv=foes(u).find(x=>has(x,'taunt'));return use('ult',pv||vs[0])}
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
 if(win&&p+1<REG.paliers.length)c.pal[t.k]=p+1;G.rew=rw;F('save')();E.pend={win,k:t.k,p,first,rew:rw,conseil:win?'':conseil(R)};
 if(J('V'))finCombatFx(win);
}
function degTxt(G){
 const R=G.tit,r=G.rew||{},t=TI(R.id);
 return R.deg.map((d,i)=>`Équipe ${i+1} : <b>${nb(d)}</b> (${pc(d/R.max)} %)`).join(' · ')+` · total <b>${pc(Math.min(1,somme(R.deg)/R.max))} %</b> des PV ${window.deNom?deNom(t.nom):'de '+t.nom}${r.record?' · nouveau record':''}.`;
}
function finBox(){
 const G=J('G'),r=G.rew||{},R=G.tit,t=TI(R.id),P=REG.paliers[R.p],curLt=F('curLt'),CH=J('CH');
 const ch=r.chest?`<div class="lt new" style="animation-delay:.2s"><span class="chest sm" style="--c:${CH[r.chest].c}"><i></i></span><span><b>${CH[r.chest].n}</b></span></div>`:'';
 const loot=`<div class="loot">${curLt(r.gold,'','or')}${curLt(r.gems,'gm','gemmes',.12)}${curLt(r.pearl,'pe','perles',.16)}${curLt(r.medal,'md','médailles',.18)}${ch}${curLt(r.steel,'st','acier',.25)}${r.gear?F('gearLt')(r.gear,.3):''}</div>`;
 const pas=r.compte?'':`<p class="story">Tu as déjà reçu ${REG.tentatives} fois aujourd’hui les récompenses de dégâts : celles-ci ne comptent pas.</p>`;
 const act=`<div class="rowb"><button class="btn big" data-go="tit">${r.win&&R.p+1<REG.paliers.length?'Palier suivant · '+REG.paliers[R.p+1].n:'Antre des Titans'}</button><button class="btn ghost" data-x="tit:re">Relancer l’assaut</button></div>`;
 if(r.win)return`<div class="endbox t0"><h2>${t.nom} est apaisé !</h2><p class="story">${degTxt(G)}</p>${r.first?`<p class="story">Palier ${P.n} franchi pour la première fois${R.p+1<REG.paliers.length?` : le palier ${REG.paliers[R.p+1].n} s’ouvre.`:'. Tu as dompté ce titan.'}</p>`:''}${pas}${loot}${act}</div>`;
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
const E={live:false,gen:0,root:null,m:null,mk:'',tw:[],fx:[],skip:0,cine:0,pend:null,msg:null,prev:'',w:0,h:0,prep:0,ed:0,a:0,ent:0,iaJoueur:null,dist:17,zoom:0,socle:null,lum:null,rimLum:null,emerge:null,ptAcc:0,emergP:0};
const anim=(dur,fn,ease=sm)=>new Promise(r=>E.tw.push({t:0,dur,fn,ease,r}));
const pause=ms=>anim(ms,()=>{});
function pushLairFx(dur,fn,onEnd){E.fx.push({t:0,dur,fn,onEnd})}
function cleanEmerge(){if(E.emerge){disposeNode(E.emerge);E.emerge=null}E.emergP=0}
function cleanLairFx(){
 E.fx.forEach(a=>{try{a.onEnd&&a.onEnd()}catch(e){}});E.fx.length=0;
 cleanEmerge();
}
function cine(on){E.cine=on;document.body.classList.toggle('ti-cine',!!on);if(!on)E.skip=0}
function msg(t,s,cls){E.msg=t?{t,s,cls}:null;montreMsg()}
function montreMsg(){const el=document.querySelector('.ti-msg');if(!el)return;const m=E.msg;el.className='ti-msg'+(m?' on '+(m.cls||''):'');if(m)el.innerHTML=`<h2>${m.t}</h2>${m.s?`<p>${m.s}</p>`:''}`}
function fondu(on){const el=document.querySelector('.ti-fade');if(el)el.classList.toggle('on',!!on)}
const choisi=()=>TI(prog().sel)||TIT[0];
const palChoisi=k=>{const c=prog(),v=c.pal[k];return clamp(v==null?vaincus(k):v|0,0,Math.min(vaincus(k),REG.paliers.length-1))};
/* le titan dans son monde */
function scene(k,entree){
 const t=TI(k),T3=J('T3');
 cleanLairFx();
 if(E.m){F('rm')(E.m.outer);E.m=null}
 if(E.root){disposeNode(E.root);E.root=null}
 E.socle=null;E.lum=null;E.rimLum=null;E.ring=null;
 F('viewClear')(t.monde);
 E.root=new THREE.Group();T3.view.add(E.root);
 const m=F('buildModel')(t.look,1,2*REG.taille);m.base.visible=false;m.outer.position.set(0,0,-2);m.outer.rotation.y=0;m.ph0=Math.random()*9;E.root.add(m.outer);E.m=m;E.mk=k;
 E.socle=mkSocle(t,6.2,E.root,true);E.socle.grp.position.set(0,.04,-2);
 const L=new THREE.PointLight(t.col,1.9,44,1.2);L.position.set(0,5.5,2.5);E.root.add(L);E.lum=L;
 const RL=new THREE.PointLight(t.col,1.4,38,1.3);RL.position.set(0,7.5,-7.5);E.root.add(RL);E.rimLum=RL;
 E.dist=17;if(entree)return sortieDeTerre();
}
async function sortieDeTerre(){
 const g=++E.gen,m=E.m,t=TI(E.mk);if(!m)return;cine(1);const u={m,team:1,dead:false,tpl:F('byId')(t.id),eff:[],sh:0,en:0};
 cleanEmerge();
 const em=new THREE.Group();em.position.set(0,0,-2);if(E.root)E.root.add(em);E.emerge=em;
 const debMat=new THREE.MeshStandardMaterial({color:'#38302c',emissive:t.col,emissiveIntensity:.85,roughness:.72,flatShading:true});
 const shards=[];
 for(let i=0;i<14;i++){
  const a=i/14*PI2+rd(-.2,.2),r0=rd(1.5,5.2),s=new THREE.Mesh(new THREE.DodecahedronGeometry(rd(.32,.65),0),debMat);
  s.scale.set(rd(.7,1.4),rd(.6,1.5),rd(.7,1.4));s.position.set(Math.cos(a)*r0,-.5,Math.sin(a)*r0);em.add(s);
  shards.push({m:s,x0:Math.cos(a)*r0,z0:Math.sin(a)*r0,vx:Math.cos(a)*rd(3,6.8),vz:Math.sin(a)*rd(3,6.8),vy:rd(6,11.5),rx:rd(-6,6),rz:rd(-6,6),delay:rd(0,.35)});
 }
 const crMat=new THREE.MeshBasicMaterial({color:t.col,map:getCracksTex(),transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const crMesh=new THREE.Mesh(new THREE.PlaneGeometry(16,16),crMat);crMesh.rotation.x=-PI/2;crMesh.position.y=.08;em.add(crMesh);
 const pos=new THREE.Vector3(0,.2,-2),pfx=F('pfx');
 m.outer.position.y=-17;msg(t.nom,t.ep,'titre');F('sfx')('cast',t.el);F('shake')(2150);
 /* Phase 1 : grondement souterrain et fractures lumineuses */
 await anim(340,p=>{
  E.emergP=p*.4;crMat.opacity=p*.95;crMesh.scale.setScalar(.7+.3*p);
  if(E.lum)E.lum.intensity=1.2+p*1.8;
  if(pfx&&Math.random()<.5)pfx({x:0,y:.2,z:-2},{n:2,col:t.col,col2:'#c9bfa8',ring:1,sp:4,up:2.5,g:4,drag:1.1,life:550,size:.2,spread:4.5});
 });
 if(g!==E.gen){cleanEmerge();return}
 /* Phase 2 : percée du sol et projection de débris */
 let nextRing=0;
 await anim(1750,p=>{
  E.emergP=.4+p*.6;
  const rock=(1-p)*Math.sin(p*44)*.16;
  m.outer.position.y=-17*(1-eo(p));m.outer.position.x=rock;
  crMat.opacity=.95*(1-p*.35);if(E.lum)E.lum.intensity=2.4+p*2.1;
  shards.forEach(s=>{
   const q=clamp((p-s.delay)/(1-s.delay),0,1);
   if(q<=0){s.m.visible=false;return}
   s.m.visible=true;const tt=q*1.25;
   s.m.position.set(s.x0+s.vx*tt,Math.max(-.4,tt*s.vy-7.5*tt*tt),s.z0+s.vz*tt);
   s.m.rotation.x=s.rx*tt;s.m.rotation.z=s.rz*tt;s.m.scale.setScalar(1-q*.4);
  });
  if(p>nextRing){nextRing+=.28;F('ringFx')(pos,p>.7?t.col:'#c9bfa8',6+p*7,680);F('smoke')(pos.clone().add(new THREE.Vector3(rd(-4,4),.5,rd(-3,3))),3,'#3a3430',2.4,.8)}
  if(pfx&&Math.random()<.55)pfx({x:rd(-4.5,4.5),y:.35,z:-2+rd(-3.5,3.5)},{n:3,col:Math.random()<.5?t.col:'#c9bfa8',col2:'#ffffff',sp:4.2,up:5.2,g:10,drag:.8,life:680,size:.22,bn:1});
 });
 if(g!==E.gen){cleanEmerge();return}
 m.outer.position.set(0,0,-2);E.emergP=0;
 /* Phase 3 : impact final, pilier d'énergie et rugissement */
 F('ringFx')(pos,t.col,13,950);F('ringFx')(pos,'#ffffff',8,650);
 if(pfx)pfx({x:0,y:1.2,z:-2},{n:38,col:t.col,col2:'#ffffff',sp:8.5,up:6.5,g:6,drag:.9,life:1050,size:.28,bn:1});
 F('smoke')(pos.clone().setY(.6),6,'#3a3430',2.8,1.1);
 F('flash')(t.col+'55');F('roar')(u);F('sfx')('ult');
 if(E.root){
  const pMat=new THREE.MeshBasicMaterial({color:t.col,transparent:true,opacity:.72,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
  const pil=new THREE.Mesh(new THREE.CylinderGeometry(1.4,2.8,20,24,1,true),pMat);pil.position.set(0,10,-2);E.root.add(pil);
  pushLairFx(760,q=>{pil.scale.set(1+q*1.8,1,1+q*1.8);pMat.opacity=.72*(1-q)},()=>disposeNode(pil));
 }
 cleanEmerge();
 if(window.MoteurAAA)MoteurAAA.impact({x:0,y:0.4,z:-2},t.col,1.55);
 await pause(1450);if(g!==E.gen)return;msg(null);cine(0);F('render')();
}
async function lancer(){
 const t=choisi(),p=palChoisi(t.k);if(E.cine||!equipes().some(x=>x.length)||p>vaincus(t.k))return;
 E.prep=0;if(!J('V')||!E.live){combat(t.k,p);return}
 const g=++E.gen;cine(1);F('render')();const m=E.m;if(m){F('roar')({m,team:1,dead:false,tpl:F('byId')(t.id),eff:[],sh:0,en:0});F('shake')(700);F('ringFx')(new THREE.Vector3(0,.2,-2),t.col,10,800)}
 msg('À l’assaut !',`${t.nom} · palier ${REG.paliers[p].n}`,'titre');F('sfx')('swipe');
 const d0=E.dist;await anim(1300,p_=>{E.dist=lerp(d0,7,ei(p_));if(E.lum)E.lum.intensity=1.9+p_*2.2},e=>e);if(g!==E.gen)return;fondu(1);await pause(450);if(g!==E.gen||!E.live)return;
 msg(null);cine(0);combat(t.k,p);
}
const ei=e=>e*e;
async function retour(P){
 const g=E.gen,t=TI(P.k);cine(1);
 await pause(400);if(g!==E.gen)return;
 if(P.win){if(E.m){E.m.outer.position.y=0;const p0=new THREE.Vector3(0,.2,-2);F('ringFx')(p0,t.col,11,900);F('burstAt')(new THREE.Vector3(0,3,-2),t.col,28,3)}msg(P.first?'Titan apaisé !':'Victoire',P.first?`Palier ${REG.paliers[P.p].n} franchi pour la première fois`:`${t.nom} retombe dans son sommeil`,'vic');F('sfx')(P.first?'lvl':'coin')}
 else{F('shake')(400);F('sfx')('debuff');msg('Assaut terminé',`${pc(P.rew?P.rew.part:0)} % de ses PV · ${P.conseil}`,'def')}
 await pause(P.win?2400:3400);if(g!==E.gen)return;msg(null);cine(0);F('render')();
}
function entrer(){
 if(ouvert()&&window.Histoire&&Histoire.page)try{Histoire.page('titans')}catch(e){}/* page « Titans » des Chroniques */
 const T3=J('T3');E.live=true;E.gen++;E.tw=[];E.fx=[];E.skip=0;E.w=0;E.m=null;E.mk='';E.prep=0;E.ptAcc=0;
 const t=choisi();scene(t.k,false);
 const P=E.pend;E.pend=null;
 if(P)retour(P);else if(ouvert()&&E.prev!=='battle')sortieDeTerre();
 ecoute();
}
function sortir(){
 E.live=false;E.gen++;E.tw=[];cleanLairFx();cine(0);E.msg=null;E.prep=0;fondu(0);
 if(E.m){F('rm')(E.m.outer);E.m=null}if(E.root){disposeNode(E.root);E.root=null}E.socle=null;E.lum=null;E.rimLum=null;E.ring=null;
}
function apres(){
 if(!B)return;const S=J('S'),V=J('V'),on=!!(V&&S.screen==='tit');
 if(on&&!E.live)entrer();else if(!on&&E.live)sortir();
 if(on){montreMsg();if(E.cine)document.body.classList.add('ti-cine')}
 if(combatFx&&(!V||S.screen!=='battle'||J('G')!==combatFx.G))cleanupCombatFx();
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
 for(let k=E.fx.length-1;k>=0;k--){const a=E.fx[k];a.t+=E.skip?a.dur:dt;const p=Math.min(1,a.t/a.dur);try{a.fn(p)}catch(e){}if(p>=1){E.fx.splice(k,1);try{a.onEnd&&a.onEnd()}catch(e){}}}
 F('stepFx')(t,dt);if(!E.live)return;
 E.a=Math.sin(t*.09)*.42;
 const D=E.dist,y=4.2+(17-D)*.12;c.position.set(Math.sin(E.a)*D,y,-2+Math.cos(E.a)*D);
 if(T3.shake>0){T3.shake-=dt;c.position.x+=(Math.random()-.5)*.5;c.position.y+=(Math.random()-.5)*.5}
 c.lookAt(0,5.2,-2);
 if(E.m)F('idleAnim')(E.m,t+E.m.ph0,c.position);
 if(E.socle)E.socle.update(t,{fur:0,phase:1,cata:0,crack:E.emergP});
 if(E.lum&&!E.emergP)E.lum.intensity=1.75+Math.sin(t*1.7)*.3;
 if(E.rimLum)E.rimLum.intensity=1.3+Math.sin(t*2.1+1)*.28;
 E.ptAcc+=dt;
 if(E.m&&E.ptAcc>=130){
  E.ptAcc=0;const pfx=F('pfx'),ti=TI(E.mk);
  if(pfx&&ti){
   const k=ti.k,c2=k==='gorgefonte'?'#ffd166':k==='ondulame'?'#e9fbff':k==='sylvorne'?'#fff1a8':k==='aurelith'?'#ffffff':'#ff5a8a';
   pfx({x:rd(-4.2,4.2),y:k==='ondulame'?rd(3,7.5):rd(.6,4),z:-2+rd(-3,3)},{n:1,col:ti.col,col2:c2,sp:.6,up:k==='ondulame'?-.9:1.6,g:k==='ondulame'?1.5:-.5,drag:1.1,tb:3,life:1200,size:.2});
  }
 }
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
 <div class="pick" data-capacity="${REG.parEquipe}" data-lineup="${eq[e].join(',')}">${pk}</div>
 <div class="rowb"><button class="btn big" data-x="tit:go"${nb_?'':' disabled'}>Lancer l’assaut</button></div></div></div>`;
}
function vue(){
 const SV=J('SV'),V=J('V'),nav=F('nav'),pic=F('pic'),byId=F('byId'),SHORT=F('SHORT')();
 if(!ouvert())return nav('Antre des Titans')+`<div class="ti"><aside class="ti-p lock"><div class="ti-h"><span class="ti-n">Antre des Titans</span><span class="ti-s lock">Fermé</span></div><p class="ti-t">Le sol tremble sous l’Antre : cinq Titans y souffrent depuis le Pacte ; il faudra les calmer, pas les tuer. 🔒 <b>${ferme()}</b>.</p><div class="ti-a"><button class="btn big" data-go="camp">Campagne</button></div></aside><div class="ti-msg"></div><div class="ti-fade"></div></div>`;
 const t=choisi(),v=vaincus(t.k),p=palChoisi(t.k),P=REG.paliers[p],c=prog(),eq=equipes(),nbq=eq.filter(x=>x.length).length,best=(c.best[t.k]||[])[p]||0,done=p<v;
 const A=REG.premiere[p],D=REG.degats[p],CH=J('CH'),rest=restantes();
 const pals=REG.paliers.map((x,i)=>{const kk=i<v?'done':i===v?'cur':'lock';return`<button class="ti-pal ${kk}${i===p?' on':''}" data-x="tit:pal:${i}"${kk==='lock'?' disabled':''} aria-label="Palier ${x.n}">${x.n}</button>`}).join('');
 const pv=pvMax(t.k,p);
 const btn=!nbq?'<button class="btn big" data-x="tit:prep:1">Préparer les équipes</button>':`<button class="btn big" data-x="tit:go">Lancer l’assaut</button>`;
 return nav('Antre des Titans')+`<div class="ti"><aside class="ti-p" aria-live="polite" style="--tc:${t.col}">
 <div class="ti-h"><span class="ti-n">${t.nom}<small> ${t.ep}</small></span><span class="ti-s ${done?'done':'cur'}">${done?'Palier franchi':'À apaiser'}</span></div>
 ${SHORT?'':`<p class="ti-tx">${t.txt}</p>`}
 <div class="ti-pals"><span>Palier</span>${pals}<small>niveau ${P.L} · ${nb(pv)} PV</small></div>
 <p class="ti-rg"><b>${t.meca.n}</b>${t.meca.d}</p>
 <details class="ti-reg"${SHORT?'':' open'}><summary>Règles de tous les titans</summary><p>Fureur : +${Math.round(REG.fureur*100)} % d’attaque à chacun de ses tours, remise à zéro quand une équipe entre. Phases à ${Math.round(REG.phases[0]*100)} % et ${Math.round(REG.phases[1]*100)} % de PV. <b>${t.cata}</b> est annoncé ${REG.charge} tours avant (1 en phase 3) : inflige-lui ${nb(rupt(t.k,p))} PV pendant la charge pour le sonner, ou un dragon qui PROVOQUE l’encaisse seul. Peau de titan : un coup ne lui retire jamais plus de ${Math.round(REG.plafond*100)} % de ses PV ; brûlure, poison et renvois ne lui font que ${Math.round(REG.peau*100)} %.</p></details>
 <p class="ti-r">${done?'':`1re victoire : <b>${nb(A.gold)} or</b> · <b>${A.gems} gemmes</b> · <b>${A.medal} médailles</b> · ${A.pearl} perles · ${CH[A.chest]?CH[A.chest].n.toLowerCase():''}<br>`}Dégâts (100 % des PV) : <b>${nb(D.gold)} or</b> · ${D.gems} gemmes · <b>${D.medal} médailles</b> · ${D.steel} acier · ${rest}/${REG.tentatives} tentatives récompensées aujourd’hui${best?` · record ${pc(best)} %`:''}</p>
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
function lieu(){const SV=J('SV'),c=SV.tit&&SV.tit.p||{},n=TIT.reduce((a,t)=>a+clamp(c[t.k]|0,0,5),0);return['tit','Antre des Titans',!ouvert()?'🔒 '+ferme():`5 titans · ${n}/${TIT.length*REG.paliers.length} paliers franchis`,ouvert()&&n<TIT.length*REG.paliers.length?'hot':'']}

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
#ti-hud .ti-hb>b{position:relative;display:block;text-align:center;font:800 12px Inter,system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px #000;line-height:18px}
#ti-hud .ti-eq{display:flex;justify-content:center;gap:6px;margin-top:4px}#ti-hud .ti-eq span{font:800 11px Inter,system-ui,sans-serif;color:#cfc4d8;background:rgba(10,6,8,.72);border:1px solid rgba(255,255,255,.2);border-radius:8px;padding:1px 7px}
#ti-hud .ti-eq span small{font-weight:600;margin-left:4px;color:#fff}#ti-hud .ti-eq span.on{border-color:var(--gold);color:var(--gold)}#ti-hud .ti-eq span.ko{opacity:.55;text-decoration:line-through}
body.cine #ti-hud{opacity:0}
body.ti-fight .lb.giant .hp{height:20px}
html.short #ti-hud{top:calc(var(--st,0px) + 40px);width:min(300px,36vw)}html.short #ti-hud .ti-hb{display:none!important}html.short #ti-hud .ti-hb{height:13px}html.short #ti-hud .ti-hb>b{font-size:10px;line-height:13px}html.short #ti-hud .ti-eq{margin-top:2px}html.short #ti-hud .ti-eq span{font-size:9.5px;padding:0 5px}
html.short body.ti-fight .lb.giant .hp{height:12px}
html.short .ti-p{width:min(380px,50vw);padding:8px 11px 9px;bottom:8px;left:max(8px,var(--sl,0px));max-height:calc(100vh - 56px)}html.short .ti-n{font-size:21px}html.short .ti-n small{font-size:11px}
html.short .ti-rg,html.short .ti-r,html.short .ti-reg{font-size:11px;line-height:1.28}html.short .ti-rg{padding:4px 7px;margin:3px 0}html.short .ti-pals{margin:4px 0 2px}html.short .ti-pal{height:24px;min-width:30px;font-size:12px}
html.short .ti-tm{margin-top:4px}html.short .ti-a{margin-top:6px}html.short .ti-a .btn{min-height:38px}html.short .ti-a .btn.big{font-size:15px;padding:6px 10px}/* v251 : sur petit téléphone le panneau défile et « Préparer les équipes » restait sous le bord : la rangée des boutons reste collée en bas */html.short .ti-a{position:sticky;bottom:-9px;z-index:2;margin:6px -11px -9px;padding:6px 11px 9px;background:rgba(15,11,17,.97);border-radius:0 0 16px 16px}html.short .ti-pal{height:30px;min-width:38px}
html.short .ti-g{gap:3px;top:calc(50% + 16px)}html.short .ti-g button{width:40px;height:40px;border-radius:10px}html.short .ti-msg{top:14%}html.short .ti-msg p{font-size:13px}
html.short .ti-eq{padding:46px 4px 4px}html.short .ti-eqs{display:none}html.short .ti-cp .por,html.short .ti-cp .ti-vide{width:22px;height:22px}html.short .ti-col{padding:4px 6px}
html.rot .ti-p{width:min(380px,calc(var(--vw)*50));max-height:calc(var(--zh) - 56px)}html.rot .ti-msg{width:min(760px,calc(var(--vw)*92))}/* v294 : téléphone debout, tailles comptées sur le jeu tourné */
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
window.Titans={applyRoster(ids){
 const c=prog(),e=E.ed|0,used=new Set(c.eq.filter((_,i)=>i!==e).flat());
 c.eq[e]=[...new Set(ids)].filter(id=>J('SV').owned[id]&&!used.has(id)).slice(0,REG.parEquipe);
 F('save')();F('render')();
},init,hub:sur(hub,undefined),lieu:sur(lieu,['tit','Antre des Titans','','']),etiquette:sur(etiquette,'Titan'),vue:sur(vue,''),apres,actif,frame,x:sur(x,undefined),ia:sur(ia,false),depart:sur(depart,undefined),monte:sur(monte,undefined),relais:sur(relais,false),marques:sur(marques,''),fin,finBox:sur(finBox,''),butin:sur(butin,h=>h),REG,TIT,
 /* pour les essais seulement */ get __e(){return E},get __b(){return B},combat,pvMax,rupt,tdef,veille,equipes,prog};
})();
