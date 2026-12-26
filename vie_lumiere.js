/* Arène des Dragons — la lumière vivante (window.VieLum), chantier « vie ».
   Principe : on n'écrit JAMAIS dans l'état du jeu. Juste avant le rendu de T3.scene, les lumières existantes reçoivent
   « valeur voulue par le jeu × facteur vivant », et juste après le rendu chaque valeur d'origine est remise au bit près
   (ombre_dragons.js et le recul comparent ces valeurs à l'égalité). Donc : rien ne s'accumule, rien à décrocher au changement
   de décor, aucune lumière ni matière ajoutée (nombre fixe : fluide.js), aucune règle touchée, aucun hasard des règles consommé.
     feu, torches  : vacillement à trois vitesses + petites chutes + sursauts ; plus rouge quand il baisse ; la source tremble
     lave          : respiration lourde, poussées ; la lueur au sol et la lumière qui monte du sol suivent
     eau, cristaux : reflets mouvants ; respiration
     ciel          : nuages qui passent (soleil ou lune baissent, l'ombre glisse sur les dalles), contre-jour qui dérive
     orage         : éclairs rares en double coup ; évènement 'vie:eclair' {delai, force} pour le tonnerre (vie_son.js)
     attaques      : T3.fl chauffe à la gueule du lanceur, claque au coup, laisse une traîne ; l'œil s'habitue (exposition)
   Réglages : VieLum.REG. Coupures : ?vie=0, VieLum.on=0. État : VieLum.etat(). Essai : VieLum.eclair(1). */
(function(){
'use strict';
if(window.VieLum)return;
let coupe=false,calme=false;
try{coupe=/[?&]vie=0(&|$|#)/.test(location.search)}catch(e){}
try{const m=matchMedia('(prefers-reduced-motion: reduce)');calme=m.matches;if(m.addEventListener)m.addEventListener('change',e=>{calme=e.matches})}catch(e){}

const REG={
 feu:.34,lanterne:.2,lave:.22,poussee:.42,eau:.2,magie:.26,calme:.035,podium:.22,     // force de chaque famille (part de l'intensité de la lampe)
 tremble:.16,                                                              // la flamme bouge (m)
 /* les lampes des décors sont loin derrière l'arène (mesuré : 1 à 4 % de la clarté) : sans ces deux réglages rien ne se voyait.
    ambiance = part du soleil et du ciel qui suit le foyer du lieu ; braise = pulsation des lueurs peintes (fissures de lave, runes, cristaux) */
 ambiance:{volcan:.62,donjon:.15,caverne:.13,cote:.05,colisee:.05,'':.09},
 braise:{lave:1.5,magie:.42,feu:.3},
 /* nuages : part du soleil (ou de la lune) retirée quand un nuage est au-dessus */
 nuage:{foret:.46,glacier:.36,cieux:.44,plage:.44,cote:.34,nuit:.36,volcan:.12,hub:.55,colisee:.4},
 eclaircie:.15,                                                            // soleil en plus entre deux nuages
 ombre:.28,                                                                // noirceur de l'ombre d'un nuage au sol
 /* orage : temps moyen entre deux éclairs (s), force */
 orage:{nuit:[36,.55],orage:[15,1],cote:[12,1],volcan:[19,.7],donjon:[42,.4]},
 gain:2.1,plafond:7,leve:2.7,baisse:.26,                                    // lueur d'une attaque sur le décor : force, plafond, hauteur mini (m), part du soleil qui s'efface devant elle
 eclat:.3,traine:.34,duree:620,                                            // attaques : force en plus au coup, part et durée (ms) de la traîne
 charge:1.7,portee:.55,                                                     // lueur à la gueule du lanceur ; portée en plus au coup
 oeil:.06,ouvre:.05,                                                       // exposition retirée après un éclat ; rendue quand la scène s'assombrit
 mini:.68                                                                  // la lumière générale ne descend jamais sous cette part
};

/* ---------- hasard visuel à part (jamais Math.random ni le hasard des règles) et bruit doux ---------- */
const TB=new Float32Array(256);{let s=48271;for(let i=0;i<256;i++){s=(s*16807)%2147483647;TB[i]=s/2147483647*2-1}}
let gr=(Date.now()%2147483000)+1;const alea=()=>{gr=(gr*16807)%2147483647;return gr/2147483647};
const n1=x=>{const i=Math.floor(x),f=x-i,a=TB[i&255],b=TB[(i+1)&255];return a+(b-a)*f*f*f*(f*(f*6-15)+10)};
const ha=i=>TB[(i*73+19)&255]*.5+.5;
const borne=(v,a,b)=>v<a?a:v>b?b:v,doux=(a,b,x)=>{x=borne((x-a)/(b-a),0,1);return x*x*(3-2*x)};
/* une poussée par case de P secondes, à un instant tiré au sort, une case sur quatre vide : 0..1 (montée m, retombée d, en s) */
function bouffee(t,s,P,m,d){
 const x=t/P+s,c=Math.floor(x),h=ha(c);if(h<.25)return 0;
 const u=(x-c-ha(c+101)*.55)*P;if(u<=0)return 0;
 const e=u<m?u/m*(2-u/m):Math.exp(-(u-m)/d);return e*(.55+.45*h)*(1-doux(.9,1,x-c));
}
/* le souffle : un seul courant d'air pour tout le lieu, calculé une fois par image. Il couche et relance ENSEMBLE les flammes dessinées,
   leurs lampes et la lumière générale : c'est ce qui les accorde */
let AIR=0;
const souffle=t=>borne(1.15*n1(t*.83+5)+.55*n1(t*2.1+60)-.75*bouffee(t,.3,4.3,.12,.5)+.45*bouffee(t,7.7,5.9,.14,.6),-1.2,1.2);
/* flamme : -1,2..1,2 ; les deux tiers viennent du souffle commun, le reste est propre à chaque flamme */
function feu(t,ph){
 return borne(.68*AIR+.3*n1(t*2.3+ph*7.13)+.26*n1(t*6.1+ph*13.7+40)+.15*n1(t*13.3+ph*29.1+90)
  -.3*bouffee(t,ph*3.7,3.1,.07,.24)+.25*bouffee(t,ph*5.3+.5,4.7,.09,.34),-1.2,1.2);
}
/* lave : lente, lourde, une poussée de temps en temps ; facteur */
const lave=(t,ph)=>1+REG.lave*(.75*n1(t*.31+ph)+.35*n1(t*.8+ph*3))*1.3+REG.poussee*bouffee(t,ph,6.5,.9,1.5)-.06;

/* ---------- état ---------- */
let C=null,r0=null,T=0,avantT=0,cle='',scanT=0,fin=true;
const L=[];let nL=0;                                 // lumières ponctuelles du décor suivies
const sol={h:0,d:0,r:0,ex:1,hr:0,hg:0,hb:0,gr:0,gg:0,gb:0,dr:0,dg:0,db:0,rx:0,fi:0,f0:0,fd:0,fr:0,fg:0,fb:0,fx:0,fy:0,fz:0};
const EM=[];let nE=0,emT=0;                          // matières à lueur du décor (fissures, runes, cristaux, braseros)
let ciel=null,liq=null,brume=null,fond=null;          // réglages du ciel, du liquide, du brouillard, du fond (en place cette image)
const SK=new Float64Array(9),BR=new Float64Array(6);let LG=0,LS=0,chaud=false;
let base='',orageP=null,Anu=0,sens=1;
/* nuages : deux ombres au sol, même matière que l'ombre de contact des dragons (aucun programme neuf) */
const NU=[{x:-16,z:-1,v:3.4,s:1,o:.95,att:0,m:null},{x:14,z:1.5,v:3.1,s:.9,o:.85,att:0,m:null}];
let couvert=0;
/* éclair */
const EC={t:-1e9,ecart:.17,f:0,doux:0,proch:12,ici:-1e9,n:0};
/* attaques */
const AT={vif:0,age:1e9,tr:0,fat:0,der:0,dx:0,dz:0,r:1,g:1,b:1,x:0,y:2,z:0,feu:0};
let oeil=0,ouv=0,am1=1;

const ELC={};
function couleurs(){try{for(const k in C.ELS)ELC[k]=new THREE.Color(C.ELS[k].c)}catch(e){}}

/* ---------- inventaire du décor : au changement de décor, puis toutes les 2,5 s ---------- */
function genre(l){
 const v=l.userData&&l.userData.vie;if(v)return v;   // un décor peut imposer sa famille : light.userData.vie='feu'|'lave'|'eau'|'magie'|'lanterne'|'calme'
 const c=l.color,mx=Math.max(c.r,c.g,c.b),mn=Math.min(c.r,c.g,c.b);if(mx<=0)return'calme';
 const sat=(mx-mn)/mx;
 if(!base)return'podium';                                     // aucun décor nommé (podium de l'Arène) : lampes de présentation, pas des torches
 if(base==='donjon')return l.distance>25?'feu':'magie';      // les flammes du Donjon changent de couleur à chaque étage
 if(base==='volcan')return l.position.y>=6||sat<.5?'calme':l.distance>30?'lave':'feu';
 if(c.r===mx&&c.b<c.r*.62){
  if(base==='hub'||base==='foret'||base==='cieux')return'lanterne';
  return sat>.6?'feu':'calme'}
 if(sat<.35)return'calme';
 if(c.b===mx&&c.g>c.r*1.2)return base==='hub'||base==='cote'||base==='plage'?'eau':'magie';
 return'magie';
}
function dehors(l){const a=C.T3;let o=l.parent;if(o===a.scene||!o)return false;while(o.parent){if(o===a.fx||o===a.units)return false;o=o.parent}return o===a.scene}
function ajoute(l){
 if(!l||!l.isPointLight||l===C.T3.fl||l.__flPad||!dehors(l))return;
 let e=l.__vie;if(!e)e=l.__vie={l,ph:ha(++EC.n*31)*40+EC.n*1.618,b:-1,k:0,g:'',i:0,r:0,v:0,u:0,x:0,y:0,z:0,mis:false,ch:false};
 e.g=genre(l);e.ch=l.color.r>l.color.b*1.6;L[nL++]=e;
}
function cherche(o){if(o===C.T3.fx||o===C.T3.units)return;if(o.isPointLight)ajoute(o);const c=o.children;for(let i=0;i<c.length;i++)cherche(c[i])}
let cle0='';
function lueurs(o){const c=o.children;for(let i=0;i<c.length;i++){const m=c[i].material;if(m&&m.isMeshStandardMaterial&&m.emissiveIntensity>0&&nE<24){const k=m.emissive;if(k.r+k.g+k.b>.15&&!deja(m)){const e=EM[nE]||(EM[nE]={m:null,v:0});e.m=m;nE++}}if(c[i].children.length)lueurs(c[i])}}
function deja(m){for(let i=0;i<nE;i++)if(EM[i].m===m)return true;return false}
function releve(){
 const T3=C.T3;let id=String(T3.envName||'');if(!id&&C.monde)id=C.monde()||'';
 const p=id.split('#');base=p[0].replace('-vue','');const q=p[1]||'';
 nL=0;
 const F=window.Fluide;if(F&&!F.off&&F.registre){const R=F.registre();for(let i=0;i<R.length;i++)ajoute(R[i])}else cherche(T3.scene);
 L.length=nL;
 ciel=null;liq=null;chaud=false;
 const E=T3.env.children;for(let i=0;i<E.length;i++){const u=E[i].material&&E[i].material.uniforms;if(!u)continue;
  if(!ciel&&u.uSunC&&u.uHor&&u.uCloud&&u.uTop)ciel=u;else if(!liq&&u.uGlow&&u.uSpec&&u.uSc){liq=u;chaud=u.uGlow.value>=.8}}
 if(T3.envName!==cle0||T<emT){if(T3.envName!==cle0){cle0=T3.envName;emT=T+16}nE=0;if(T3.env.visible)lueurs(T3.env)}
 const cov=T3.theme&&T3.theme.cov;Anu=(REG.nuage[base]||0)*(q==='3'?.8:1)*(cov==null?1:.7+.5*cov);
 orageP=q==='5'&&base!=='caverne'&&base!=='donjon'?REG.orage.orage:base==='nuit'?REG.orage.nuit:base==='donjon'?REG.orage.donjon:base==='volcan'&&/ciel/.test(q)?REG.orage.volcan:base==='cote'&&coteOrage(q)?REG.orage.cote:null;
 sens=q==='1'||q==='4'?-1:1;
 return id;
}
function coteOrage(id){try{const R=window.Cote&&Cote.RENC;if(!R)return false;const i=R.findIndex(x=>x.id===id);return i>=20||(i>=0&&(R[i].orage||id==='tempete'))}catch(e){return false}}

/* ---------- nuages ---------- */
function nuagesFais(){
 const T3=C.T3,cv=document.createElement('canvas');cv.width=cv.height=128;const x=cv.getContext('2d');
 /* cœur plein, lisière déchiquetée : un simple halo flou passait pour une tache, un rond pour un projecteur */
 const n2=(X,Y)=>{const i=Math.floor(X),j=Math.floor(Y),a=X-i,b=Y-j,u=a*a*(3-2*a),v=b*b*(3-2*b),h=(p,q)=>TB[(TB[p&255]*127+128+q*57&255)];const m=h(i,j),n=h(i,j+1);return m+(h(i+1,j)-m)*u+(n+(h(i+1,j+1)-n)*u-m-(h(i+1,j)-m)*u)*v};
 const im=x.createImageData(128,128),q=im.data;
 for(let i=0;i<16384;i++){const X=(i&127)-64,Y=(i>>7)-64,d=Math.hypot(X,Y)/64,f=.5*n2(X*.045+20,Y*.045+20)+.28*n2(X*.1+90,Y*.1+31)+.13*n2(X*.22+5,Y*.22+70);
  q[i*4]=q[i*4+1]=q[i*4+2]=255;q[i*4+3]=255*(1-doux(.36,.8,d+.45*f))*(1-doux(.84,.99,d))}
 x.putImageData(im,0,0);
 const tx=new THREE.CanvasTexture(cv);tx.encoding=T3.glowTex.encoding;const geo=new THREE.PlaneGeometry(1,1);
 for(let i=0;i<2;i++){const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({toneMapped:false,map:tx,color:'#000000',transparent:true,opacity:0,depthWrite:false}));
  m.rotation.x=-Math.PI/2;m.rotation.z=.3+i*Math.PI;m.position.y=.027+i*.002;m.renderOrder=-2;m.visible=false;m.raycast=()=>{};m.name='vie_nuage';T3.scene.add(m);NU[i].m=m}
}
function nuages(dt,t){
 let c=0;const plat=C.QL>0&&C.battle&&C.T3.env.visible&&(base==='foret'||base==='glacier'||base==='cieux'||base==='plage'||base==='nuit'||base==='colisee');
 for(let i=0;i<2;i++){const n=NU[i];
  if(n.att>0)n.att-=dt;else{n.x+=n.v*dt*(1+.25*n1(t*.11+i*9));
   if(n.x>30){n.x=-30;n.att=1+alea()*5;n.z=alea()*5-2;n.v=3+alea()*1.4;n.s=.8+alea()*.35;n.o=.7+alea()*.3}}
  const w=n.o*Math.exp(-n.x*n.x/34);c+=w;
  const m=n.m;if(m){const o=plat&&Anu>0?REG.ombre*n.o*(1-doux(18,29,Math.abs(n.x))):0;m.visible=o>.008;
   if(m.visible){m.material.opacity=o;m.position.x=n.x*sens;m.position.z=n.z;m.scale.set(21*n.s,28*n.s,1)}}}
 
 couvert+=(borne(c,0,1)-couvert)*(1-Math.exp(-dt/.55));
}

/* ---------- orage : un avant-coup, le coup, une traîne qui tremble un peu (2 pulsations, jamais plus de 3 par seconde) ---------- */
function eclair(f){
 if(T-EC.t<1.3)return;                                // jamais deux coups de suite : 2 éclats par seconde au plus
 EC.proch=Math.max(EC.proch,6);
 EC.t=T;EC.f=borne(f==null?1:f,0,1);EC.ecart=.14+alea()*.12;EC.doux=calme?1:0;
 const delai=Math.round(500+alea()*2600*(1.25-EC.f*.6));
 try{window.dispatchEvent(new CustomEvent('vie:eclair',{detail:{delai,force:EC.f}}))}catch(e){}
}
function foudre(){
 const u=T-EC.t;if(u<0||u>2.2)return 0;
 if(EC.doux)return EC.f*.35*doux(0,.6,u)*(1-doux(.6,2.1,u));
 const a=.55*Math.min(1,u/.03)*Math.exp(-Math.max(0,u-.03)/.07),w=u-EC.ecart,b=w<=0?0:Math.min(1,w/.035)*Math.exp(-Math.max(0,w-.035)/.27)*(1+.16*n1(u*17));
 return EC.f*Math.max(a,b)*(1-doux(1.6,2.2,u));
}
function orage(dt){
 let P=orageP;if(T-EC.ici<.6)P=REG.orage.cote;
 const sc=C.S&&C.S.screen;if(sc==='dragon'||sc==='open')P=null;   // fiche d'un dragon, coffre : pas d'orage
 if(!P){EC.proch=Math.max(EC.proch,6);return}
 if((EC.proch-=dt)>0)return;
 if(C.G&&C.G.busy&&AT.vif+AT.tr>.4){EC.proch=1.2;return}   // jamais pendant qu'une attaque claque : une chose à la fois
 EC.proch=Math.max(7,P[0]*(.45+1.1*alea()));eclair(P[1]*(.7+.3*alea()));
}

/* ---------- attaques : T3.fl ---------- */
function attaque(dt,t,fl){
 const raw=fl.intensity,p=fl.position,G=C.G,a=G&&G.active,m=a&&!a.dead&&C.battle?a.m:null;
 AT.fat*=Math.exp(-dt/.9);AT.tr*=Math.exp(-dt*1000/REG.duree);AT.vif*=Math.exp(-dt/(.15+.2*Math.min(1,AT.fat/3)));AT.age+=dt;
 /* un éclat part : la lumière bondit, ou la même lampe saute ailleurs. Un souffle tenu (feu, eau, nature : la lampe est réécrite et
    glisse à chaque image) n'est PAS une suite d'éclats : il continue, vacille et déplace la traîne avec lui */
 const ex=p.x-AT.dx,ez=p.z-AT.dz;
 if(raw>.35&&(raw>AT.der*1.12+.12||(ex*ex+ez*ez>2.25&&raw>AT.tr))){
  const c=fl.color,mx=Math.max(c.r,c.g,c.b,1e-4),mn=Math.min(c.r,c.g,c.b),E=m&&a.tpl&&ELC[a.tpl.el],q=E?(1-doux(.1,.4,(mx-mn)/mx))*.55:0;
  AT.r=c.r;AT.g=c.g;AT.b=c.b;if(q>0){AT.r+=(E.r-c.r)*q;AT.g+=(E.g-c.g)*q;AT.b+=(E.b-c.b)*q}   // éclat blanc : il prend la couleur de l'élément
  AT.vif=Math.max(AT.vif,raw*(1+REG.eclat/(1+AT.fat*1.3)));AT.tr=Math.max(AT.tr,raw*(REG.traine+.42*Math.min(1,AT.fat/1.6)));if(AT.age>.06)AT.fat+=.45;   // rafale : la traîne porte la lumière, moins de battement
  AT.age=0;
  AT.x=p.x;AT.y=p.y;AT.z=p.z;AT.feu=c.r>c.b*1.8?1:0}
 else if(raw>.35&&raw>AT.der*Math.exp(-dt*5.5)){   // tenu (seul, le jeu l'éteindrait plus vite : exp(-7 dt))
  const c=fl.color,q=1-Math.exp(-dt/.08);AT.r+=(c.r-AT.r)*q;AT.g+=(c.g-AT.g)*q;AT.b+=(c.b-AT.b)*q;AT.x=p.x;AT.y=p.y;AT.z=p.z;AT.tr=Math.max(AT.tr,raw*REG.traine);AT.feu=c.r>c.b*1.8?1:0}
 AT.der=raw;AT.dx=p.x;AT.dz=p.z;
 let w=REG.gain*(1+.5*AT.feu)*Math.max(raw,AT.vif,AT.tr);if(AT.feu&&w>.02)w*=1+.13*feu(t*1.3,3)*doux(.05,.3,AT.age);
 /* la lumière monte dans la gueule avant le coup, et suit le souffle */
 let ch=0,E=null;if(m){const f=Math.max(.8*(m.inhale||0),m.exhale||0);if(f>.1&&m.outer){E=ELC[a.tpl&&a.tpl.el];if(E)ch=REG.charge*(f-.1)*(1+.12*feu(t*1.4,11))}}
 w=Math.min(REG.plafond,w);const S=Math.max(w,ch);
 if(S<=.004){sol.fi=0;return}
 const k=ch>0?ch*ch/(ch*ch+w*w):0,ag=doux(.02,.5,AT.age),mx=Math.max(AT.r,AT.g,AT.b,1e-4);
 /* au coup la couleur est claire, la traîne se sature et s'assombrit vers sa teinte (pas un souffle encore tenu) */
 const bl=.22*(1-doux(0,.09,AT.age)),d=.4*ag*(1-Math.min(1,raw*REG.gain*(1+.5*AT.feu)/Math.max(w,1e-4)));
 let r=AT.r*(1-d+d*AT.r/mx),g=AT.g*(1-d+d*AT.g/mx),b=AT.b*(1-d+d*AT.b/mx);r+=(mx-r)*bl;g+=(mx-g)*bl;b+=(mx-b)*bl;
 if(AT.feu){g=Math.max(g,r*.5);b=Math.max(b,r*.24)}   // une vraie flamme éclaire orangé clair : du rouge pur ne réveille ni la pierre bleue ni l'herbe
 let x=AT.x,y=Math.max(AT.y,REG.leve),z=AT.z;
 if(k>0){const o=m.outer,s=m.size||.95,ry=o.rotation.y,P=o.position;
  let gx=P.x+Math.sin(ry)*1.25*s,gy=P.y+1.8*s,gz=P.z+Math.cos(ry)*1.25*s;
  const sn=m.sn&&m.sn.matrixWorld?m.sn.matrixWorld.elements:null;   // museau à l'image d'avant : juste aussi en vol, tête levée ou baissée
  if(sn){const a=sn[12]-P.x,b=sn[13]-P.y,c=sn[14]-P.z,q=a*a+b*b+c*c;if(q>.04&&q<49*s*s){gx=sn[12]+Math.sin(ry)*.45*s;gy=sn[13]+.2*s;gz=sn[14]+Math.cos(ry)*.45*s}}
  r+=(E.r-r)*k;g+=(E.g-g)*k;b+=(E.b-b)*k;x+=(gx-x)*k;y+=(gy-y)*k;z+=(gz-z)*k}
 sol.fi=S;fl.intensity=S;fl.color.r=r;fl.color.g=g;fl.color.b=b;p.x=x;p.y=y;p.z=z;fl.distance=sol.fd*(1+REG.portee*Math.min(1,S/4));
}

/* ---------- avant / après le rendu ---------- */
function pose(){
 const now=performance.now(),dt=borne((now-avantT)/1000,0,.1);avantT=now;T+=dt;
 const T3=C.T3,t=T,Q=C.QL,am=calme?.4:1,h=T3.hemi,d=T3.dl,ri=T3.rim,fl=T3.fl,re=T3.renderer,S=C.S;
 C.battle=!!(S&&S.screen==='battle');
 const id=T3.envName;if(id!==cle||t>scanT){const neuf=id!==cle;cle=id;scanT=t+2.5;releve();if(neuf&&EC.proch<5)EC.proch=5+alea()*8}
 /* valeurs du jeu, gardées pour être rendues telles quelles */
 sol.h=h.intensity;sol.d=d.intensity;sol.r=ri.intensity;sol.ex=re.toneMappingExposure;
 sol.hr=h.color.r;sol.hg=h.color.g;sol.hb=h.color.b;sol.gr=h.groundColor.r;sol.gg=h.groundColor.g;sol.gb=h.groundColor.b;
 sol.dr=d.color.r;sol.dg=d.color.g;sol.db=d.color.b;sol.rx=ri.position.x;
 AIR=souffle(t);
 sol.fi=0;sol.fd=fl.distance;sol.f0=fl.intensity;sol.fr=fl.color.r;sol.fg=fl.color.g;sol.fb=fl.color.b;sol.fx=fl.position.x;sol.fy=fl.position.y;sol.fz=fl.position.z;
 fin=false;
 /* lampes du décor */
 for(let i=0;i<nL;i++){const e=L[i],l=e.l,c=l.color,p=l.position,raw=l.intensity;
  e.i=raw;e.r=c.r;e.v=c.g;e.u=c.b;e.x=p.x;e.y=p.y;e.z=p.z;e.mis=true;
  if(!(raw>0)){e.b=-1;continue}
  /* la base = moyenne lente de ce que veut le décor : son simple balancement s'efface, un vrai changement (> 30 %) est suivi tout de suite */
  if(e.b<0)e.b=raw;else{const ec=Math.abs(raw-e.b)/Math.max(.15,e.b);e.b+=(raw-e.b)*(1-Math.exp(-dt/(1.7-1.6*doux(.24,.42,ec))))}
  if(e.k<1)e.k=Math.min(1,e.k+dt/1.2);
  let f=1;const g=e.g,ph=e.ph;
  if(g==='feu'||g==='lanterne'){const n=feu(t,ph)*am;f=1+(g==='feu'?REG.feu:REG.lanterne)*n;const w=e.ch?(f-1)*e.k:0;
   c.g=e.v*borne(1+.9*w,.6,1.2);c.b=e.u*borne(1+1.7*w,.45,1.3);
   if(Q>0&&g==='feu'){const a=REG.tremble*e.k*am;p.x+=a*n1(t*3.1+ph*3);p.y+=a*1.3*n1(t*4.3+ph*5);p.z+=a*n1(t*2.7+ph*11)}}
  else if(g==='lave'){f=1+(lave(t,ph)-1)*am;c.g=e.v*borne(1+.8*(f-1)*e.k,.6,1.3)}
  else if(g==='eau'){f=1+REG.eau*am*(.6*n1(t*1.1+ph)+.4*n1(t*2.9+ph*3));if(Q>0){p.x+=.5*e.k*n1(t*.7+ph);p.z+=.4*e.k*n1(t*.9+ph*5)}}
  else if(g==='magie'){const s=.5+.5*Math.sin(t*.95+1.7*n1(t*.19+ph)+ph);f=1+REG.magie*am*(1.7*s*Math.sqrt(s)-.72+.22*n1(t*1.9+ph))}
  else if(g==='podium')f=1+REG.podium*AIR*am;   // lampes de présentation : elles suivent, doucement, le souffle qui couche les flammes des colonnes
  else f=1+REG.calme*n1(t*.31+ph);
  l.intensity=raw+(e.b*f-raw)*e.k;
 }
 /* lueurs peintes dans le décor : même souffle, même lave que les lampes */
 if(nE){const lv=base==='volcan',mg=base==='nuit'||base==='glacier',n=lv?(lave(t,2.5)-1)*REG.braise.lave:mg?REG.braise.magie*(1.6*Math.pow(.5+.5*Math.sin(t*1.05+1.7*n1(t*.19)),1.5)-.7):REG.braise.feu*AIR,f=Math.max(.3,1+n*am);
  for(let i=0;i<nE;i++){const e=EM[i];e.v=e.m.emissiveIntensity;e.m.emissiveIntensity=e.v*f}EM.mis=nE}
 /* foyer de l'accueil (T3.fl tenue allumée) ou attaques */
 if(C.foyer&&C.foyer()){const n=feu(t,5.5)*am;fl.intensity=1.55*(1+.2*n);fl.color.g*=1+.17*n;fl.color.b*=1+.3*n;fl.position.x+=.07*n1(t*3.3);fl.position.y+=.09*n1(t*4.1+7);AT.vif=AT.tr=0;AT.der=sol.f0;sol.fi=0}
 else attaque(dt,t,fl);
 /* ciel */
 nuages(dt,t);orage(dt);
 const E=foudre(),cl=chaud||base==='volcan'?lave(t,2.5):1,co=couvert*Anu,ka=REG.ambiance[base]||0;
 am1=ka?1+ka*am*(base==='volcan'?cl-1:.75*AIR+.12*n1(t*3.7)):1;
 let fh=(1+.12*co)*am1,fd=(1-co+(Anu?REG.eclaircie*(1-couvert):0))*am1;if(C.battle&&sol.fi>0){const k=1-REG.baisse*Math.min(1,sol.fi/5);fd*=k;fh*=k}const de=.022*n1(t*.05+3);
 /* garde : la somme éclairage du ciel + soleil ne passe jamais sous REG.mini */
 {const s=sol.h+sol.d;if(s>0){const k=(sol.h*fh+sol.d*fd)/s;if(k<REG.mini&&sol.h>0)fh+=(REG.mini-k)*s/sol.h}}
 h.intensity=sol.h*fh+E*(.35+.75*Math.min(1.4,sol.h));d.intensity=sol.d*fd;
 d.color.r=sol.dr*(1-.05*co+de);d.color.b=sol.db*(1+.16*co-de*1.6);
 if(E>0){const k=E*.45;h.color.r+=(.72-h.color.r)*k;h.color.g+=(.82-h.color.g)*k;h.color.b+=(1-h.color.b)*k}
 if(cl!==1){const k=1+(cl-1)*.8*am;h.groundColor.r*=k;h.groundColor.g*=k;h.groundColor.b*=k}
 ri.intensity=sol.r*(1-.35*co)*(1+1.5*E);ri.position.x+=2.4*n1(t*.037+8);
 /* ciel, brouillard, liquide : seulement quand il se passe quelque chose */
 const sc=T3.scene;
 if(E>.004&&Q>0){
  if(ciel){const a=ciel.uHor.value,b=ciel.uCloud.value,c=ciel.uTop.value;SK[0]=a.r;SK[1]=a.g;SK[2]=a.b;SK[3]=b.r;SK[4]=b.g;SK[5]=b.b;SK[6]=c.r;SK[7]=c.g;SK[8]=c.b;SK.mis=ciel;
   const k=1+1.1*E,q=.12*E;a.r=a.r*k+q*.7;a.g=a.g*k+q*.8;a.b=a.b*k+q;b.r=b.r*(1+1.8*E)+q*.8;b.g=b.g*(1+1.8*E)+q*.9;b.b=b.b*(1+1.8*E)+q*1.2;c.r*=k;c.g*=k;c.b*=k}
  const f=sc.fog&&sc.fog.color,g=sc.background&&sc.background.isColor?sc.background:null,k=1+.5*E;
  if(f){brume=f;BR[0]=f.r;BR[1]=f.g;BR[2]=f.b;f.r*=k;f.g*=k;f.b*=k*1.05}
  if(g&&g!==f){fond=g;BR[3]=g.r;BR[4]=g.g;BR[5]=g.b;g.r*=k;g.g*=k;g.b*=k*1.05}}
 if(liq){LG=liq.uGlow.value;LS=liq.uSpec.value;liq.mis=true;if(chaud)liq.uGlow.value=LG*(1+(cl-1)*1.3*am);else liq.uSpec.value=LS*(1+.22*n1(t*.55+4)+.12*n1(t*1.7))}
 /* l'œil : ébloui tout de suite, remis en une seconde ; il s'ouvre un peu quand la scène s'assombrit */
 {const lb=T3.lb,c=borne(sol.fi/REG.plafond,0,1)*.9+E*.9,so=C.battle&&lb&&lb.h>0&&lb.d>0?borne(1-.5*(sol.h/lb.h+sol.d/lb.d),0,1):0;
  oeil+=(Math.min(1,c)-oeil)*(1-Math.exp(-dt/(c>oeil?.06:.75)));ouv+=(so-ouv)*(1-Math.exp(-dt/.5));
  re.toneMappingExposure=sol.ex*borne(1-REG.oeil*oeil+REG.ouvre*ouv,.86,1.08)}
}
function rends(){
 if(fin)return;fin=true;
 const T3=C.T3,h=T3.hemi,d=T3.dl,ri=T3.rim,fl=T3.fl;
 h.intensity=sol.h;d.intensity=sol.d;ri.intensity=sol.r;T3.renderer.toneMappingExposure=sol.ex;
 h.color.r=sol.hr;h.color.g=sol.hg;h.color.b=sol.hb;h.groundColor.r=sol.gr;h.groundColor.g=sol.gg;h.groundColor.b=sol.gb;
 d.color.r=sol.dr;d.color.g=sol.dg;d.color.b=sol.db;ri.position.x=sol.rx;
 fl.intensity=sol.f0;fl.distance=sol.fd;fl.color.r=sol.fr;fl.color.g=sol.fg;fl.color.b=sol.fb;fl.position.x=sol.fx;fl.position.y=sol.fy;fl.position.z=sol.fz;
 for(let i=0;i<nL;i++){const e=L[i];if(!e.mis)continue;e.mis=false;const l=e.l,c=l.color,p=l.position;l.intensity=e.i;c.r=e.r;c.g=e.v;c.b=e.u;p.x=e.x;p.y=e.y;p.z=e.z}
 for(let i=0;i<(EM.mis||0);i++){const e=EM[i];e.m.emissiveIntensity=e.v}EM.mis=0;
 if(SK.mis){const a=SK.mis.uHor.value,b=SK.mis.uCloud.value,c=SK.mis.uTop.value;a.r=SK[0];a.g=SK[1];a.b=SK[2];b.r=SK[3];b.g=SK[4];b.b=SK[5];c.r=SK[6];c.g=SK[7];c.b=SK[8];SK.mis=null}
 if(brume){brume.r=BR[0];brume.g=BR[1];brume.b=BR[2];brume=null}
 if(fond){fond.r=BR[3];fond.g=BR[4];fond.b=BR[5];fond=null}
 if(liq&&liq.mis){liq.mis=false;liq.uGlow.value=LG;liq.uSpec.value=LS}
}
/* coupé en cours de partie : les deux ombres de nuages ne restent pas figées au sol */
function cache(){for(let i=0;i<2;i++)if(NU[i].m&&NU[i].m.visible)NU[i].m.visible=false}
function arret(e){try{rends()}catch(x){}VL.on=0;cache();console.warn('VieLum arrêtée :',e)}

function init(ctx){
 if(coupe||r0||!ctx)return;
 try{
  C=ctx;const re=C.T3&&C.T3.renderer;if(!re||!C.T3.hemi||!C.T3.dl||!C.T3.rim||!C.T3.fl){C=null;return}
  couleurs();nuagesFais();r0=re.render;avantT=performance.now();T=alea()*500;scanT=0;EC.t=-1e9;
  re.render=function(s){
   if(!VL.on)cache();
   if(!VL.on||!C||s!==C.T3.scene||!fin)return r0.apply(this,arguments);
   try{pose()}catch(e){arret(e)}
   try{return r0.apply(this,arguments)}finally{try{rends()}catch(e){arret(e)}}
  };
 }catch(e){VL.on=0;console.warn('VieLum :',e)}
}
const VL=window.VieLum={on:coupe?0:1,REG,init,feu,eclair,
 /* la Côte (carte de l'étage 3, combats d'orage) prévient à chaque image que l'orage gronde */
 orageIci:()=>{EC.ici=T},
 etat:()=>({on:VL.on,decor:cle,base,lampes:L.slice(0,nL).map(e=>({famille:e.g,base:+e.b.toFixed(2)})),couvert:+couvert.toFixed(2),air:+AIR.toFixed(2),lueurs:nE,eclair:+foudre().toFixed(2),nuages:Anu,orage:orageP,prochain:+EC.proch.toFixed(1),oeil:+oeil.toFixed(2),lave:chaud,ciel:!!ciel})};
})();
