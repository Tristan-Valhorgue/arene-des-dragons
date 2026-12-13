/* Arène des Dragons — Refonte Visuelle AAA du Chapitre 3 : Les Terres Volcaniques (fichier 100 % autonome).
   S'accroche proprement à Caverne.CHX[3] (volcan.js) sans modifier volcan.js :
   - Arène de combat : masque l'ancienne grille jaune générique (volcan-sol-lueur), met en valeur le sol
     peint de chaque zone (Cendres / Forges / Caldeira), ajoute une ceinture de lave GLSL FBM animée,
     120 braises 3D ascendantes et un éclairage volcanique dramatique sur les boss & mobs.
   - Carte 3D d'ascension : remplace le ruban orange plat par une vraie rivière de magma GLSL en fusion,
     ajoute un panache de braises/fumée sur le cratère et 160 braises flottantes le long du chemin.
   - Interface : panneaux verre-obsidienne à reflets de braise et lisibilité mobile 812x375. */
(()=>{
'use strict';
if(!window.THREE)return;
const T=THREE;

const GLSL_MAGMA=`
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
 float fbm(vec2 p){return vn(p)*.55+vn(p*2.13+vec2(3.7,1.9))*.30+vn(p*4.41-vec2(1.4,5.2))*.15;}
`;

function makeLavaMat(cDark,cMid,cHot,scaleU=6,scaleV=6){
 return new T.ShaderMaterial({
  uniforms:{
   uT:{value:0},
   uC0:{value:new T.Color(cDark||'#1c0b08')},
   uC1:{value:new T.Color(cMid||'#ff4e12')},
   uC2:{value:new T.Color(cHot||'#ffd866')},
   uS:{value:new T.Vector2(scaleU,scaleV)}
  },
  vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`${GLSL_MAGMA}
   uniform float uT;uniform vec3 uC0,uC1,uC2;uniform vec2 uS;varying vec2 vU;
   void main(){
    vec2 p=vU*uS;
    float f1=fbm(p+vec2(uT*.18,-uT*.11));
    float f2=fbm(p*1.7+vec2(-uT*.14,uT*.22)+f1*1.4);
    float crust=smoothstep(.34,.68,f2);
    float hot=smoothstep(.66,.88,f2);
    vec3 col=mix(uC0,uC1,crust);
    col=mix(col,uC2,hot);
    float edge=smoothstep(0.,.14,vU.y)*smoothstep(1.,.86,vU.y);
    gl_FragColor=vec4(col*(1.15+hot*.65),edge*.96);
   }`,
  transparent:true,depthWrite:false,side:T.DoubleSide
 });
}

function makeArenaLavaRing(zoneIdx){
 const cols=[
  ['#1c1610','#c8e030','#fff288'], // Zone 1 : soufre ardent & lave acide
  ['#1b0a06','#ff5a14','#ffd066'], // Zone 2 : forges de basalte & magma
  ['#140406','#ff3a0e','#ffea78']  // Zone 3 : caldeira incandescente
 ][zoneIdx]||['#1b0a06','#ff5a14','#ffd066'];

 const m=new T.ShaderMaterial({
  uniforms:{
   uT:{value:0},
   uC0:{value:new T.Color(cols[0])},
   uC1:{value:new T.Color(cols[1])},
   uC2:{value:new T.Color(cols[2])}
  },
  vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`${GLSL_MAGMA}
   uniform float uT;uniform vec3 uC0,uC1,uC2;varying vec2 vU;
   void main(){
    vec2 q=vU*2.-1.;
    float r=length(q);
    if(r<.66||r>1.)discard;
    float ang=atan(q.y,q.x);
    float f=fbm(vec2(ang*3.5+uT*.14,r*7.-uT*.22));
    float vein=smoothstep(.36,.74,f);
    float hot=smoothstep(.68,.90,f);
    vec3 col=mix(uC0,uC1,vein);
    col=mix(col,uC2,hot);
    float fadeIn=smoothstep(.66,.74,r);
    float fadeOut=smoothstep(1.,.82,r);
    gl_FragColor=vec4(col*1.35,fadeIn*fadeOut*.92);
   }`,
  transparent:true,depthWrite:false,side:T.DoubleSide
 });
 const mesh=new T.Mesh(new T.PlaneGeometry(48,48),m);
 mesh.rotation.x=-Math.PI/2;mesh.position.y=.048;mesh.renderOrder=1;
 return {mesh,mat:m};
}

function makeEmbers(count,spreadX,spreadZ,maxH,colHex,baseX=0){
 const pos=new Float32Array(count*3),vel=new Float32Array(count*3);
 for(let i=0;i<count;i++){
  pos[i*3]=baseX+(Math.random()-.5)*spreadX;
  pos[i*3+1]=Math.random()*maxH;
  pos[i*3+2]=(Math.random()-.5)*spreadZ;
  vel[i*3]=(Math.random()-.5)*.9;
  vel[i*3+1]=1.2+Math.random()*2.4;
  vel[i*3+2]=(Math.random()-.5)*.9;
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(pos,3));
 const mat=new T.PointsMaterial({
  color:colHex||'#ffaa44',size:.28,transparent:true,opacity:.88,
  blending:T.AdditiveBlending,depthWrite:false
 });
 const pts=new T.Points(g,mat);
 const step=(t,dt)=>{
  const d=Math.min(.05,dt||.016);
  const a=g.attributes.position.array;
  for(let i=0;i<count;i++){
   a[i*3]+=vel[i*3]*d+Math.sin(t*1.6+i)*.012;
   a[i*3+1]+=vel[i*3+1]*d;
   a[i*3+2]+=vel[i*3+2]*d;
   if(a[i*3+1]>maxH){a[i*3+1]=.2;a[i*3]=baseX+(Math.random()-.5)*spreadX;a[i*3+2]=(Math.random()-.5)*spreadZ}
  }
  g.attributes.position.needsUpdate=true;
 };
 return {pts,step,dispose:()=>{g.dispose();mat.dispose()}};
}

function injectCSS(){
 if(document.getElementById('vcaaa-css'))return;
 const s=document.createElement('style');s.id='vcaaa-css';
 s.textContent=`
.vc .cv-p{
 background:linear-gradient(165deg,rgba(36,14,10,.88),rgba(18,7,9,.92)) !important;
 border:1px solid rgba(255,134,58,.36) !important;
 box-shadow:0 12px 34px rgba(0,0,0,.62),inset 0 1px 0 rgba(255,196,128,.16) !important;
 backdrop-filter:blur(8px);
}
.vc .vc-z{color:#ffb066 !important;text-shadow:0 1px 8px rgba(255,90,20,.45)}
.vc .cv-ti{text-shadow:0 2px 10px rgba(255,96,24,.35)}
.vc .cv-g button.cur{box-shadow:0 0 12px rgba(255,124,42,.75) !important;border-color:#ffb060 !important}
.vc .cv-g button.ct-b{background:rgba(92,28,12,.72) !important;border-color:rgba(255,204,88,.65) !important}
`;
 (document.head||document.documentElement).appendChild(s);
}

function hookVolcan(){
 if(!window.Caverne||!Caverne.CHX||!Caverne.CHX[3])return false;
 const K=Caverne.CHX[3];
 if(K._aaaHooked)return true;
 K._aaaHooked=1;
 injectCSS();

 /* 1. Sublimation de l'ARÈNE DE COMBAT Volcan (salle) */
 const origSalle=K.salle;
 K.salle=function(){
  const ok=origSalle?origSalle.apply(this,arguments):false;
  try{
   const J=Caverne.outils.J,T3=J('T3'),Ev=T3.env,G=J('G');
   if(!Ev)return ok;
   const i=G&&G.cavI!=null?G.cavI:0,z=i<10?0:i<20?1:2;

   // Masque l'ancienne grille jaune générique (volcan-sol-lueur) qui écrasait le sol peint !
   Ev.traverse(o=>{
    if(o.isMesh&&o.material&&o.material.map&&o.material.map.image&&/volcan-sol-lueur/i.test(o.material.map.image.src||'')){
     o.visible=false;
    }
    // Remonte légèrement le sol peint de la zone (volcan_*_sol) pour qu'il soit parfaitement net
    if(o.isMesh&&o.geometry&&o.geometry.type==='CircleGeometry'&&Math.abs(o.position.y-.028)<.01){
     o.position.y=.042;
    }
   });

   // Ceinture de magma GLSL animée autour de l'arène
   const lavaRing=makeArenaLavaRing(z);
   Ev.add(lavaRing.mesh);

   // 120 braises 3D ascendantes
   const emberCol=z===0?'#e6f055':z===1?'#ff9838':'#ff6622';
   const emb=makeEmbers(120,38,34,11,emberCol,0);
   Ev.add(emb.pts);

   // Éclairage volcanique dramatique (met en relief Vulcanor, Igniferra, Cataclysme et les mobs)
   const keyL=new T.PointLight(z===0?'#ffd878':'#ff9242',1.8,42,1.4);
   keyL.position.set(0,8.5,5);Ev.add(keyL);
   const rimL=new T.PointLight('#ff4c18',1.5,38,1.5);
   rimL.position.set(0,1.8,-11);Ev.add(rimL);

   T3.envAnim.push((t,dt)=>{
    lavaRing.mat.uniforms.uT.value=t;
    emb.step(t,dt);
    keyL.intensity=1.65+Math.sin(t*2.1)*.25;
    rimL.intensity=1.35+Math.sin(t*3.2+1.2)*.30;
   });
  }catch(e){console.warn('VolcanAAA salle:',e)}
  return ok;
 };

 /* 2. Sublimation de la CARTE 3D D'ASCENSION (entrer) */
 const origEntrer=K.entrer;
 K.entrer=function(E){
  const r=origEntrer?origEntrer.apply(this,arguments):undefined;
  try{
   const root=E&&E.root,ST=window.Volcan&&Volcan.__s;
   if(!root)return r;
   // Remplace le ruban orange plat par une rivière de lave GLSL FBM animée
   const lavaMat=makeLavaMat('#220906','#ff5212','#ffe270',42,2.4);
   if(ST&&ST.lave){
    ST.lave.material=lavaMat;
    ST.lave.scale.set(1,1.8,1);
    ST.lave.position.y=.05;
   }
   // 160 braises flottantes le long de l'ascension du volcan
   const emb=makeEmbers(160,290,34,14,'#ff9a3c',130);
   root.add(emb.pts);

   const J=Caverne.outils.J,T3=J('T3');
   T3.envAnim.push((t,dt)=>{
    if(!root.parent)return;
    lavaMat.uniforms.uT.value=t;
    emb.step(t,dt);
   });
  }catch(e){console.warn('VolcanAAA carte:',e)}
  return r;
 };
 return true;
}

// S'accroche dès que Volcan.init a enregistré CHX[3]
let tries=0;
const poll=setInterval(()=>{
 if(hookVolcan()||++tries>60)clearInterval(poll);
},120);
window.VolcanAAA={hookVolcan};
})();
