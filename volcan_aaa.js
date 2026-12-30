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
    float crust=smoothstep(.46,.74,f2);
    float hot=smoothstep(.62,.88,f2);
    vec3 col=mix(uC0,uC1,crust);
    col=mix(col,uC2,hot);
    float edge=smoothstep(0.,.14,vU.y)*(1.-smoothstep(.86,1.,vU.y));
    gl_FragColor=vec4(col*(.7+hot*.55),edge*.92);
   }`,
  transparent:true,depthWrite:false,side:T.DoubleSide
 });
}

function makeArenaLavaRing(zoneIdx){
 const cols=[
  ['#2a1608','#a8400e','#e0782a'], // Zone 1 : veines de braise discrètes
  ['#2a1006','#b8400e','#e87a2a'], // Zone 2 : forges de basalte
  ['#2a0c06','#c03a0c','#f0802c']  // Zone 3 : caldeira
 ][zoneIdx]||['#2a1006','#b8400e','#e87a2a'];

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
    float vein=smoothstep(.62,.70,f)*(1.-smoothstep(.70,.80,f));
    float hot=smoothstep(.66,.70,f)*(1.-smoothstep(.70,.74,f));
    vec3 col=mix(uC1,uC2,hot);
    float fadeIn=smoothstep(.68,.76,r);
    float fadeOut=1.-smoothstep(.84,1.,r);
    gl_FragColor=vec4(col*.85,vein*fadeIn*fadeOut*.7);
   }`,
  transparent:true,depthWrite:false,side:T.DoubleSide
 });
 const mesh=new T.Mesh(new T.PlaneGeometry(48,48),m);
 mesh.rotation.x=-Math.PI/2;mesh.position.y=.048;mesh.renderOrder=1;
 return {mesh,mat:m};
}

/* v296 (decors 4) : braises rondes (image de lueur du jeu) au lieu de carrés pleins. taille en mètres ; loin = distance sous
   laquelle une braise trop près de la caméra repart plus loin (elle devenait un grand carré jaune) */
const BRAISE={taille:.3,opacite:.85,loin:7};
const glowJeu=()=>{try{return Caverne.outils.F('glowT')()}catch(e){return null}};
/* v296 (decors 10) : sol peint du monde volcan, une ligne par zone (cendres, forges, caldeira) :
   [rouge, vert, bleu, force de la lave, orientation du dessin en radians] ; SOUFFLE = part de la lueur qui monte et descend */
const SOLVOL=[[.72,.92,1.2,.1,0],[1.25,.95,.62,.6,2.2],[.62,.34,.38,1.25,4.1]],SOUFFLE=.18;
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
  color:colHex||'#ffaa44',size:BRAISE.taille,map:glowJeu(),transparent:true,opacity:BRAISE.opacite,
  blending:T.AdditiveBlending,depthWrite:false
 });
 const pts=new T.Points(g,mat);
 const step=(t,dt)=>{
  // envRun transmet des millisecondes, les vitesses sont en mètres par seconde.
  const d=Math.min(64,dt??16)*.001;
  const a=g.attributes.position.array;
  let cx=1e9,cy=0,cz=0;try{const p=Caverne.outils.J('T3').camera.position;cx=p.x;cy=p.y;cz=p.z}catch(e){}
  for(let i=0;i<count;i++){
   a[i*3]+=(vel[i*3]+Math.sin((t-d*.5)*1.6+i)*.72)*d;
   a[i*3+1]+=vel[i*3+1]*d;
   a[i*3+2]+=vel[i*3+2]*d;
   {const x=a[i*3]-cx,y=a[i*3+1]-cy,z=a[i*3+2]-cz;if(x*x+y*y+z*z<BRAISE.loin*BRAISE.loin)a[i*3+1]=maxH+1}
   if(a[i*3+1]>maxH){a[i*3+1]=.2;a[i*3]=baseX+(Math.random()-.5)*spreadX;a[i*3+2]=(Math.random()-.5)*spreadZ}
  }
  g.attributes.position.needsUpdate=true;
 };
 return {pts,step,dispose:()=>{g.dispose();mat.dispose()}};
}

const RTX={}; // textures de roche de la carte, chargées une seule fois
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
     if(!(window.Decor&&Decor.sol))o.position.y=.028;else if(o.position.y>.024)o.visible=false;   // v296 (decors 10)
    }
   });

   // v296 (decors 10)
   {const fl=Ev.children.find(o=>o.isMesh&&o.geometry.type==='CircleGeometry'&&o.geometry.parameters.radius>10&&Math.abs(o.position.y-.02)<.004),s=SOLVOL[z];
    if(fl&&window.Decor&&Decor.sol){fl.rotation.z=s[4];Decor.sol(fl,'volcan',s);const k=Decor.LUEUR.volcan*s[3];T3.envAnim.push(t=>{if(fl.material.emissiveMap)fl.material.emissiveIntensity=k*(1+SOUFFLE*Math.sin(t*1.1))})}}
   // Ceinture de magma GLSL animée autour de l'arène
   // (ceinture de lave retirée : le bord de basalte de volcan.js, avec ses fissures de lave, la remplace ; même nombre d'objets dessinés)
   const lavaRing=null;

   // 120 braises 3D ascendantes
   const emberCol=z===0?'#e0a050':z===1?'#ff9838':'#ff7a33';
   const emb=makeEmbers(120,38,34,11,emberCol,0);
   Ev.add(emb.pts);

   // Éclairage volcanique dramatique (met en relief Vulcanor, Igniferra, Cataclysme et les mobs)
   const keyL=new T.PointLight(z===0?'#ffe0b0':'#ffc08a',.9,42,1.4);
   keyL.position.set(0,8.5,5);Ev.add(keyL);
   const rimL=new T.PointLight('#ff7a3a',.8,38,1.5);
   rimL.position.set(0,1.8,-11);Ev.add(rimL);

   T3.envAnim.push((t,dt)=>{
    emb.step(t,dt);
    keyL.intensity=.85+Math.sin(t*2.1)*.1;
    rimL.intensity=.75+Math.sin(t*3.2+1.2)*.15;
   });
  }catch(e){console.warn('VolcanAAA salle:',e)}
  return ok;
 };

 /* 2. Sublimation de la CARTE 3D D'ASCENSION (entrer) — raccordement sol/horizon + crêtes 3D + brume */
 const origEntrer=K.entrer;
 K.entrer=function(E){
  const r=origEntrer?origEntrer.apply(this,arguments):undefined;
  try{
   const root=E&&E.root,ST=window.Volcan&&Volcan.__s;
   if(!root)return r;
   // v296 (Volcan, rencontre 13) : les objets posés au bord du chemin côté caméra (z > devant) finissaient collés à l'image ; ils passent au fond
   const CARTE={devant:4.5,recul:27};
   root.children.forEach(g=>{if(g.userData&&g.userData.vcGlb&&g.position.z>CARTE.devant)g.position.z-=CARTE.recul});

   // A) Remplace le grand sol marron plat (#241c1c) par un vrai terrain volcanique basaltique FBM
   //    qui se raccorde progressivement en brume chaude jusqu'à l'horizon (zéro bande marron vide !)
   const extGroundMat=new T.ShaderMaterial({
    uniforms:{uT:{value:0}},
    vertexShader:'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`${GLSL_MAGMA}
     uniform float uT;varying vec3 vW;
     void main(){
      vec2 p=vW.xz*.075;
      float r1=fbm(p);
      float r2=fbm(p*2.6+vec2(r1*1.4,-r1*.9));
      float crack=smoothstep(.66,.86,r2)*smoothstep(-85.,-12.,vW.z);
      // Teinte de zone progressive : Cendres (0..90) -> Forges (90..180) -> Caldeira (180..300)
      float z1=smoothstep(65.,115.,vW.x);
      float z2=smoothstep(155.,205.,vW.x);
      vec3 rock=mix(vec3(.19,.16,.15),mix(vec3(.15,.09,.08),vec3(.11,.05,.06),z2),z1);
      rock*=(.68+.58*r1);
      vec3 lava=mix(vec3(.88,.76,.22),mix(vec3(1.,.36,.08),vec3(1.,.24,.06),z2),z1);
      vec3 col=mix(rock,lava*.62,crack*.38);
      // Fondu progressif dans la brume volcanique de l'horizon vers le fond (z = -24 -> -92)
      float fogK=1.-smoothstep(-92.,-18.,vW.z);
      vec3 fogC=mix(vec3(.35,.31,.29),mix(vec3(.33,.22,.18),vec3(.34,.19,.16),z2),z1);
      col=mix(col,fogC,fogK*.9);
      gl_FragColor=vec4(col,1.);
     }`
   });
   // Remplace le matériau du grand plan de base (420x160) et adoucit les bords des fonds peints
   const bgPlanes=[];
   root.traverse(o=>{
    if(!o.isMesh||!o.geometry)return;
    if(o.geometry.type==='PlaneGeometry'&&o.geometry.parameters&&o.geometry.parameters.width>=400){
     o.material=extGroundMat;
    }
    if(o.geometry.type==='PlaneGeometry'&&o.geometry.parameters&&o.geometry.parameters.width===190){
     bgPlanes.push(o);
    }
   });
   // Abaisse légèrement les fonds peints pour ancrer leur base derrière la chaîne rocheuse (zéro coupure nette)
   bgPlanes.forEach(f=>{f.position.y=24;f.scale.set(1.18,1.15,1)});

   // B) Chaîne de crêtes rocheuses basaltiques 3D + cônes fumants en plan intermédiaire (z = -26 à -62)
   //    pour raccorder naturellement le sol du chemin aux montagnes peintes du fond !
   const ridgeGroup=new T.Group();
   // roche texturée (dalles de basalte de la zone) à facettes, au lieu d'aplats rouges lumineux
   const rockMats=[['cendres','#b4aca6'],['forges','#a89890'],['caldeira','#a08c86']].map(([zn,c])=>{
    const m=new T.MeshStandardMaterial({color:c,roughness:.95,metalness:0,flatShading:true});
    const t=RTX[zn]||(RTX[zn]=new T.TextureLoader().load('img/decors/volcan2_'+zn+'-sol.webp',()=>{m.needsUpdate=true}));t.encoding=T.sRGBEncoding;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2,2);m.map=t;
    return m});
   // cônes et blocs cabossés (même nombre d'objets, relief irrégulier)
   const bosse=(g,a,keepBase)=>{const p=g.attributes.position;for(let k=0;k<p.count;k++){const x=p.getX(k),y=p.getY(k),zz=p.getZ(k);
     if(keepBase&&y<-.49)continue;const n=Math.sin(x*5.1+y*3.3)*Math.cos(zz*4.7-y*2.1)+Math.sin(x*11.3-zz*9.1)*.5;const f=1+n*a;p.setXYZ(k,x*f,y+(keepBase?n*a*.25:0),zz*f)}g.computeVertexNormals();return g};
   const coneGeo=bosse(new T.ConeGeometry(1,1,11,4),.16,1);
   const rockGeo=bosse(new T.DodecahedronGeometry(1,1),.14,0);
   /* hauteur du sol de la carte (pente du chemin, volcan.js v115) : les crêtes et les raccords suivent la pente */
   const HY=(window.Volcan&&Volcan.solY)||(()=>0);
   let seed=1337;
   const rnd=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646};
   for(let x=-25;x<=315;x+=8.5){
    const zi=x<90?0:x<180?1:2;
    const rm=rockMats[zi];
    // 1re rangée de falaises/orgues (z = -23 à -32) qui masque la bordure arrière du chemin peint
    const m1=new T.Mesh(rockGeo,rm);
    const sx1=5.5+rnd()*5.5,sy1=3.2+rnd()*4.8,sz1=4.5+rnd()*3.5;
    m1.scale.set(sx1,sy1,sz1);
    {const px=x+(rnd()-.5)*4;m1.position.set(px,sy1*.32+HY(px),-24.5-rnd()*7.5)}
    m1.rotation.set((rnd()-.5)*.25,rnd()*6.28,(rnd()-.5)*.2);
    ridgeGroup.add(m1);

    // 2e rangée de pics volcaniques plus hauts (z = -44 à -66) faisant la jonction avec le décor peint
    if(rnd()<.82){
     const m2=new T.Mesh(coneGeo,rm);
     const r2=8+rnd()*9,h2=12+rnd()*18;
     m2.scale.set(r2,h2,r2*(.8+rnd()*.4));
     {const px=x+(rnd()-.5)*6;m2.position.set(px,h2*.42+HY(px),-44-rnd()*22)}
     m2.rotation.y=rnd()*6.28;
     ridgeGroup.add(m2);
    }
   }
   // Raccord rocheux naturel sur les 2 frontières de zones (x = 86 et x = 176) pour masquer la coupe droite du sol peint
   [86,176].forEach((bx,bi)=>{
    for(let zz=-22;zz<=14;zz+=5.5){
     if(Math.abs(zz)<2.8)continue; // laisse le chemin central bien dégagé
     const br=new T.Mesh(rockGeo,rockMats[bi+1]);
     const sc=1.3+rnd()*1.6;
     br.scale.set(sc*1.1,sc*.55,sc*1.2);
     {const px=bx+(rnd()-.5)*2.4;br.position.set(px,sc*.18+HY(px),zz+(rnd()-.5)*1.8)}
     br.rotation.set(rnd()*.4,rnd()*6.28,rnd()*.4);
     ridgeGroup.add(br);
    }
   });
   root.add(ridgeGroup);

   // C) Voile de brume volcanique lumineuse au ras de la crête (z = -34 et z = -74) : fond tout en douceur !
   const mistMat=new T.ShaderMaterial({
    uniforms:{uT:{value:0}},
    vertexShader:'varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`${GLSL_MAGMA}
     uniform float uT;varying vec2 vU;varying vec3 vW;
     void main(){
      float n=fbm(vec2(vW.x*.045+uT*.06,vU.y*2.4-uT*.04));
      float z1=smoothstep(65.,115.,vW.x);
      float z2=smoothstep(155.,205.,vW.x);
      vec3 c=mix(vec3(.52,.47,.44),mix(vec3(.50,.36,.30),vec3(.50,.32,.26),z2),z1);
      float v=smoothstep(0.,.28,vU.y)*(1.-smoothstep(.12,1.,vU.y));
      gl_FragColor=vec4(c,v*(.26+.34*n));
     }`,
    transparent:true,depthWrite:false,side:T.DoubleSide
   });
   const mist1=new T.Mesh(new T.PlaneGeometry(380,26),mistMat);
   mist1.position.set(140,8.5,-35);mist1.renderOrder=2;root.add(mist1);
   const mist2=new T.Mesh(new T.PlaneGeometry(420,42),mistMat);
   mist2.position.set(140,15,-76);mist2.renderOrder=1;root.add(mist2);

   // D) Rivière de lave GLSL FBM animée + 160 braises flottantes le long de l'ascension
   const lavaMat=makeLavaMat('#1e0a07','#b23a0e','#f08838',96,3.4);
   if(ST&&ST.lave){
    ST.lave.material=lavaMat;
    ST.lave.scale.set(1,1.8,1);
    ST.lave.position.y=.05;
   }
   const emb=makeEmbers(160,290,34,14,'#ff9a3c',130);
   root.add(emb.pts);

   const J=Caverne.outils.J,T3=J('T3');
   T3.envAnim.push((t,dt)=>{
    if(!root.parent)return;
    extGroundMat.uniforms.uT.value=t;
    mistMat.uniforms.uT.value=t;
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
 if(hookVolcan()||++tries>2500)clearInterval(poll);   // v296 : 5 minutes au lieu de 7 secondes
},120);
window.VolcanAAA={hookVolcan};
})();
