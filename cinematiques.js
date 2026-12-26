/* Cinématiques d'attaques 3D grand spectacle (Arène des Dragons — Three.js r128).
   Fichier 100 % autonome, chargé par <script src="cinematiques.js"> : sans lui, le jeu garde ses animations d'origine.
   Ne touche à aucun fichier de compte/classement ni aux fichiers de Claude.
   Chorégraphies incluses (dragons + boss/Anciens/Titans) :
     1. kamehamehaSolaire : envol à 10 m + Soleil ardent + charge bouche + méga Kamehameha diagonal.
     2. couleeDeLave      : vraie coulée de lave FBM en fusion qui recouvre le terrain + geysers + embrasement total.
     3. finDuMondeSpace   : ciel cosmique + faille spatiale orbitale + météore géant + explosion planétaire.
     4. ereGlaciaire      : blizzard tournoyant + cathédrale de pics de glace 3D sur chaque cible.
     5. colereDeGaia      : mandala sacré géant + éruption de racines/épines ou pluie de pétales/soin.
     6. eclipseDuNeant    : trou noir / éclipse à disque d'accrétion + déchirure dimensionnelle.
     7. tempeteFoudroyante: nuage d'orage tournoyant + salve de méga-éclairs ciel-terre.
     8. tsunamiAbyssal     : envol dans un cyclone d'eau + sphère océanique géante + raz-de-marée 3D + geysers abyssaux.
     9. pluieDeLames       : envol + halo céleste de 16 lames prismatiques en rotation + pluie supersonique en rafale.
    10. souffleDuRoiDragon : aspiration d'énergie de toute l'arène dans la gueule + balayage laser/flamme à 120° sur toute la ligne. */
(()=>{
 'use strict';
 let B=null;
 const GEO={};
 const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);

 const GLSL_N=`
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
  float fbm(vec2 p){return vn(p)*.65+vn(p*2.17+vec2(4.1,2.7))*.35;}
 `;

 function ensureGeo(){
  if(GEO.ok||!window.THREE)return;
  GEO.sph=new THREE.SphereGeometry(1,20,14);
  GEO.cyl=new THREE.CylinderGeometry(1,1,1,16,1,true);
  GEO.cone=new THREE.CylinderGeometry(.12,1,1,16,1,true);
  GEO.plane=new THREE.PlaneGeometry(2,2);
  GEO.lava=new THREE.PlaneGeometry(18,12,20,14);
  GEO.lava.rotateX(-Math.PI/2);
  GEO.torus=new THREE.TorusGeometry(1,.09,10,36);
  GEO.shard=new THREE.ConeGeometry(.24,1.6,5);
  GEO.shard.translate(0,.8,0);
  GEO.ok=true;
 }

 function mkSh(fs,u,dbl=true,norm=false){
  const m=new THREE.ShaderMaterial({
   uniforms:u,
   vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 vU;'+fs,
   transparent:true,depthWrite:false,
   blending:norm?THREE.NormalBlending:THREE.AdditiveBlending,
   side:dbl?THREE.DoubleSide:THREE.FrontSide
  });
  m._cineOwned=1;
  return m;
 }

 function clean(m){
  try{
   if(!m)return;
   m.traverse(o=>{if(o.material&&o.material._cineOwned)o.material.dispose()});
   B.rm(m);
  }catch(e){}
 }

 const col3=c=>new THREE.Color(c||'#ffd166');
 const normStr=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');

 /* Assombrissement / teinte temporaire du ciel & éclairage dramatique */
 function moodLight(tint,dimH=.45,dimD=.45){
  const T3=B.T3;
  const h0=T3.hemi?T3.hemi.intensity:1,d0=T3.dl?T3.dl.intensity:1;
  const hc0=T3.hemi?T3.hemi.color.clone():null;
  if(T3.hemi){T3.hemi.intensity=h0*dimH;if(tint)T3.hemi.color.lerp(col3(tint),.55)}
  if(T3.dl)T3.dl.intensity=d0*dimD;
  return ()=>{
   if(T3.hemi){T3.hemi.intensity=h0;if(hc0)T3.hemi.color.copy(hc0)}
   if(T3.dl)T3.dl.intensity=d0;
  };
 }

 /* ============================================================================
    1. KAMEHAMEHA SOLAIRE (Ascension 10m + Soleil + Charge Boule + Méga-Rayon!)
    ============================================================================ */
 async function kamehamehaSolaire(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,s=B.side(u),tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.2):B.center(u);
  const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
  const cMain=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ffd866';
  const cSub=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#ffffff';
  const restore=moodLight('#ffb84d',.42,.38);
  const g=B.grp();
  let hitDone=false;
  const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

  try{
   await B.faceTo(u,tgt);
   m.fly=1;
   const hSky=big?9.2:7.8;

   // Phase 1 : Envol spectaculaire vers le ciel (10m) + apparition du Soleil derrière le dragon !
   const mSun=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vU*5.+vec2(uT*1.4,-uT*1.1));
    vec3 c=mix(uC1,vec3(1.,0.98,0.88),n*.75+.25)*1.8;
    gl_FragColor=vec4(c,uA);
   }`,{uC1:{value:col3(cMain)},uC2:{value:col3(cSub)},uT:{value:0},uA:{value:0}});
   const sun=new THREE.Mesh(GEO.sph,mSun);
   const uPos=B.upos(u);
   sun.position.set(uPos.x+s*1.8,hSky+2.4,uPos.z-1.2);
   sun.scale.setScalar(.2);
   g.add(sun);

   // Halo solaire rayonnant
   const mCorona=mkSh(`uniform vec3 uC;uniform float uT,uA;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
    float ang=atan(q.y,q.x);
    float rays=pow(max(0.,sin(ang*12.+uT*3.)),4.)*.65;
    float a=(pow(1.-r,1.8)+rays*smoothstep(1.,.2,r))*uA;
    gl_FragColor=vec4(mix(uC,vec3(1.),.55)*1.6,clamp(a,0.,1.));
   }`,{uC:{value:col3(cMain)},uT:{value:0},uA:{value:0}});
   const corona=new THREE.Mesh(GEO.plane,mCorona);
   corona.position.copy(sun.position);corona.scale.setScalar(1);
   g.add(corona);

   B.pose(u,{b:-.45,r:-1.2,l:-1.2},420);
   await B.tw(520,p=>{
    m.inner.position.y=hSky*p;
    sun.scale.setScalar(.2+p*(big?2.8:2.2));
    corona.scale.setScalar(1+p*(big?6.8:5.2));
    corona.lookAt(B.T3.camera.position);
    mSun.uniforms.uT.value=p*3;mSun.uniforms.uA.value=Math.min(1,p*1.4);
    mCorona.uniforms.uT.value=p*3;mCorona.uniforms.uA.value=p*.85;
    if(Math.random()<.45)B.pfx(B.wp(u,1.2),{n:2,col:cMain,col2:'#ffffff',sp:2.6,up:3.5,g:-1,drag:1.3,life:480,size:.18});
   },B.easeOut);

   // Phase 2 : Gueule grande ouverte -> Charge de la boule d'énergie Kamehameha !
   B.jaw(u,1);
   B.pose(u,{b:.35},240);
   const mOrb=mkSh(`${GLSL_N}uniform vec3 uC;uniform float uT,uA;void main(){
    float n=fbm(vU*6.+vec2(uT*4.,-uT*3.));
    vec3 c=mix(uC,vec3(1.),.65+n*.35)*2.0;
    gl_FragColor=vec4(c,uA);
   }`,{uC:{value:col3(cMain)},uT:{value:0},uA:{value:1}});
   const orb=new THREE.Mesh(GEO.sph,mOrb);g.add(orb);

   const mRing=mkSh('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.),.5)*1.7,uA);}',{uC:{value:col3(cMain)},uA:{value:.95}});
   const chRing=new THREE.Mesh(GEO.torus,mRing);g.add(chRing);

   await B.tw(540,p=>{
    const mp=B.mouthP(u);
    orb.position.copy(mp);
    const sc=.18+p*(big?1.45:1.15)+Math.sin(p*48)*.08;
    orb.scale.setScalar(sc);
    chRing.position.copy(mp);chRing.lookAt(tgt);
    chRing.scale.setScalar(sc*1.7);chRing.rotation.z=p*14;
    mOrb.uniforms.uT.value=p*4;
    mSun.uniforms.uT.value=3+p*3;mCorona.uniforms.uT.value=3+p*3;corona.lookAt(B.T3.camera.position);
    // Particules aspirées vers la boule dans sa bouche
    if(Math.random()<.85){
     const a=Math.random()*6.28,r=2.8*(1-p*.45);
     const sp=mp.clone().add(V3(Math.cos(a)*r,(Math.random()-.5)*r,Math.sin(a)*r));
     B.pfx(sp,{n:2,col:'#ffffff',col2:cMain,sp:1.2,up:0,g:0,drag:1.4,life:280,size:.19});
    }
   },B.easeOut);

   // Phase 3 : BAM ! MÉGA KAMEHAMEHA SOLAIRE EN DIAGONALE SUR LES ENNEMIS !
   const from=B.mouthP(u),len=Math.max(2,from.distanceTo(tgt));
   const beamG=B.grp();beamG.position.copy(from).lerp(tgt,.5);beamG.lookAt(tgt);beamG.rotateX(Math.PI/2);
   g.add(beamG);

   const wCore=big?.95:.72,wOut=big?2.15:1.65;
   const mBeamOut=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*7.,vU.y*12.-uT*20.));
    float streak=.45+.55*sin(vU.y*22.-uT*34.+n*4.);
    float edge=sin(vU.x*3.14159);
    gl_FragColor=vec4(mix(uC1,uC2,streak*.65)*1.75,clamp(streak*edge*uA,0.,1.));
   }`,{uC1:{value:col3(cMain)},uC2:{value:col3(cSub)},uT:{value:0},uA:{value:1}});
   const cylOut=new THREE.Mesh(GEO.cyl,mBeamOut);cylOut.scale.set(wOut,len,wOut);beamG.add(cylOut);

   const mBeamCore=mkSh('uniform float uA;void main(){gl_FragColor=vec4(1.,1.,.96,uA);}',{uA:{value:1}});
   const cylCore=new THREE.Mesh(GEO.cyl,mBeamCore);cylCore.scale.set(wCore,len,wCore);beamG.add(cylCore);

   // 3 anneaux d'onde le long du Kamehameha
   const rings=[];
   for(let i=0;i<3;i++){
    const hr=new THREE.Mesh(GEO.torus,mRing);
    hr.rotation.x=Math.PI/2;hr.position.y=(i-1)*len*.30;hr.scale.setScalar(wOut*1.45);
    beamG.add(hr);rings.push(hr);
   }

   // Dôme d'explosion à l'impact
   const hitDome=new THREE.Mesh(GEO.sph,mOrb);hitDome.position.copy(tgt);hitDome.scale.setScalar(1);g.add(hitDome);

   B.flash(cMain);
   B.shake(big?1100:820);
   if(window.Vfx){Vfx.ring(tgt,cMain,big?15:11,880);Vfx.ring(tgt,'#ffffff',big?10:7,620)}
   B.pfx(tgt,{n:36,col:'#ffffff',col2:cMain,sp:13,up:5.5,g:10,drag:.85,life:720,size:.25,bn:1});

   await B.tw(720,p=>{
    const k=p<.25?p/.25:Math.max(0,1-(p-.25)/.75);
    mBeamOut.uniforms.uT.value=p*3.5;mBeamOut.uniforms.uA.value=k;
    mBeamCore.uniforms.uA.value=k;
    mRing.uniforms.uA.value=k;
    mOrb.uniforms.uT.value=4+p*4;mOrb.uniforms.uA.value=k*.92;
    mSun.uniforms.uA.value=k;mCorona.uniforms.uA.value=k*.8;
    cylOut.scale.set(wOut*(.6+k*.85),len,wOut*(.6+k*.85));
    cylCore.scale.set(wCore*(.5+k*.75),len,wCore*(.5+k*.75));
    hitDome.scale.setScalar(1.2+p*(big?7.5:5.5));
    for(let i=0;i<rings.length;i++)rings[i].position.y=((i/3+p*2.2)%1-.5)*len;
    if(p>.18&&!hitDone){doHit();fs.forEach(x=>B.hopU(x,big?1.15:.85,480))}
   },B.lin);

   B.jaw(u,0);
   await B.tw(340,p=>m.inner.position.y=hSky*(1-p),B.easeIn);
  }finally{
   doHit();
   B.jaw(u,0);m.fly=0;m.inner.position.y=0;
   clean(g);restore();
  }
 }

 /* ============================================================================
    2. VRAIE COULÉE DE LAVE & EMBRASEMENT TOTAL DU TERRAIN
    ============================================================================ */
 async function couleeDeLave(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,s=B.side(u),dir=-s,fs=B.foes(u);
  const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ff4500';
  const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#ffd040';
  const restore=moodLight('#ff5510',.48,.45);
  const g=B.grp();
  let hitDone=false;
  const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

  try{
   await B.faceTo(u,B.center(u));
   // Le dragon se cabre puis frappe violemment le sol pour fendre la croûte
   await B.pose(u,{r:-1.6,l:-1.6,b:-.68},300);
   B.jaw(u,1);
   await B.pose(u,{r:.2,l:.2,b:.32},110);
   B.shake(big?1000:680);

   // Vraie nappe de lave 3D animée (shader FBM croûte noire + fleuve de magma incandescent) qui se propage !
   const mLava=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uP,uT;void main(){
    // Progression de la coulée de u=0 (lanceur) vers u=1 (ennemis)
    float prog=${dir>0?'vU.x':'1.-vU.x'};
    float n=fbm(vec2(vU.x*6.-uT*2.2*${dir>0?'1.':'-1.'},vU.y*5.+sin(vU.x*8.)*.25));
    float front=smoothstep(uP*1.25+.06,uP*1.25-.18,prog+n*.22);
    float edgeY=sin(vU.y*3.14159);
    float edgeX=smoothstep(0.,.16,vU.x+n*.10)*smoothstep(1.,.84,vU.x-n*.10);
    float mask=front*smoothstep(0.,.22,edgeY)*edgeX;
    float heat=smoothstep(.26,.76,n);
    vec3 crust=vec3(.14,.04,.02);
    vec3 magma=mix(uC1*1.35,uC2*1.9,heat);
    vec3 c=mix(crust,magma,.32+heat*.68)+vec3(1.,0.95,0.7)*pow(heat,3.)*.65;
    float fadeOut=1.-smoothstep(.76,1.,uP);
    gl_FragColor=vec4(c,clamp(mask*fadeOut*.94,0.,1.));
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uP:{value:0},uT:{value:0}},true,true);
   const lavaFloor=new THREE.Mesh(GEO.lava,mLava);
   lavaFloor.position.set(0,.10,0);
   g.add(lavaFloor);

   // 6 geysers de magma qui jaillissent le long de la coulée !
   const mGey=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*6.,vU.y*8.-uT*14.));
    float fade=smoothstep(0.,.14,vU.y)*smoothstep(1.,.18,vU.y);
    gl_FragColor=vec4(mix(uC1,uC2,n*.7+vU.y*.3)*1.65,fade*uA);
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:1}});
   const geys=[];
   for(let i=0;i<6;i++){
    const gx=s*2.0+dir*(1.6+i*1.75),gz=(i%2?1:-1)*(i===2?0:2.2);
    const col=new THREE.Mesh(GEO.cone,mGey);
    col.position.set(gx,0,gz);col.visible=false;
    g.add(col);geys.push({m:col,gx,gz,t0:.12+i*.09,pop:false});
   }

   await B.tw(big?1350:1080,p=>{
    mLava.uniforms.uP.value=p;mLava.uniforms.uT.value=p*4.0;
    mGey.uniforms.uT.value=p*4.0;
    for(let i=0;i<geys.length;i++){
     const gy=geys[i],q=(p-gy.t0)/.48;
     if(q>0&&q<1){
      gy.m.visible=true;
      const k=Math.sin(q*Math.PI);
      const h=(big?6.2:4.5)*k,r=(big?1.45:1.05)*(.6+k*.5);
      gy.m.scale.set(r,Math.max(.1,h),r);gy.m.position.y=h*.5;
      if(!gy.pop){
       gy.pop=true;
       if(window.Vfx)Vfx.ring(V3(gy.gx,.1,gy.gz),c1,big?4.8:3.5,480);
       B.pfx(V3(gy.gx,.5,gy.gz),{n:16,col:c2,col2:c1,sp:5.8,up:7.5,g:13,drag:.9,life:680,size:.22,bn:1});
       if(B.smoke)B.smoke(V3(gy.gx,.8,gy.gz),2,'#281410',1.2,.45);
      }
     }else gy.m.visible=false;
    }
    if(Math.random()<.75){
     B.pfx(V3((Math.random()-.5)*14,.35,(Math.random()-.5)*9),{n:3,col:c2,col2:c1,sp:2.2,up:4.8,g:-.5,drag:1.1,life:720,size:.20});
    }
    if(p>.45&&!hitDone){
     doHit();
     B.flash('#ff5a14');B.shake(big?950:600);
     fs.forEach(x=>B.hopU(x,big?1.05:.75,460));
    }
   },B.lin);
   B.jaw(u,0);B.pose(u,{r:0,l:0,b:0},180);
  }finally{
   doHit();
   B.jaw(u,0);B.pose(u,{r:0,l:0,b:0},120);
   clean(g);restore();
  }
 }

 /* ============================================================================
    3. FIN DU MONDE / CATACLYSME SPATIAL (Faille orbitale + Météore géant + Dôme!)
    ============================================================================ */
 async function finDuMondeSpace(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,s=B.side(u),tgt=ab.t==='enemy'&&t&&!t.dead?B.upos(t):B.center(u);
  const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
  const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ff4a14';
  const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#ffd866';
  const restore=moodLight('#261238',.25,.25);
  const g=B.grp();
  let hitDone=false;
  const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

  try{
   await B.faceTo(u,tgt);
   m.fly=1;
   B.pose(u,{b:-.6},320);B.jaw(u,1);

   // Phase 1 : Le dragon s'élève et ouvre un PORTAIL COSMIQUE à 16 m dans l'espace !
   const skyPos=V3(tgt.x+s*6.5,16.5,tgt.z-2.5);
   const mPort=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
    float ang=atan(q.y,q.x);
    float n=fbm(q*4.+vec2(uT*2.,-uT*2.));
    float swirl=sin(ang*5.-uT*8.+r*10.+n*3.)*.5+.5;
    float rim=smoothstep(.65,.88,r)*smoothstep(1.,.88,r);
    vec3 core=mix(vec3(.04,.02,.12),uC1,swirl*.7);
    vec3 c=mix(core,uC2*1.8,rim);
    gl_FragColor=vec4(c,clamp((smoothstep(1.,.2,r)*.85+rim)*uA,0.,1.));
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}},true,true);
   const portal=new THREE.Mesh(GEO.plane,mPort);
   portal.position.copy(skyPos);portal.lookAt(tgt);portal.scale.setScalar(.2);
   g.add(portal);

   await B.tw(440,p=>{
    m.inner.position.y=p*3.4;
    portal.scale.setScalar(.2+p*6.5);
    mPort.uniforms.uT.value=p*3;mPort.uniforms.uA.value=p;
    if(Math.random()<.5)B.pfx(skyPos,{n:3,col:c2,col2:'#b87aff',sp:4.5,up:-1.5,g:0,drag:1.2,life:520,size:.25});
   },B.easeOut);

   // Phase 2 : Pluie de 4 pré-météores + LE MÉTÉORE COLOSSAL depuis l'espace !
   if(window.Vfx&&Vfx.meteor){
    for(let i=0;i<Math.min(4,fs.length+1);i++){
     const x=fs[i%fs.length];
     const off=V3((Math.random()-.5)*4,0,(Math.random()-.5)*3);
     setTimeout(()=>{
      if(B.V)Vfx.meteor(skyPos.clone().add(V3((Math.random()-.5)*6,2,(Math.random()-.5)*4)),B.upos(x).clone().add(off),[c1,c2],.75,460);
     },i*85);
    }
    // Le Colosse central !
    await Vfx.meteor(skyPos,V3(tgt.x,.6,tgt.z),[c1,c2],big?2.15:1.55,680,()=>{
     doHit();
     B.flash(c2);B.shake(1250);
     fs.forEach(x=>B.squash(x,.65,650));
    });
   }else{
    await B.wait(650);doHit();
   }

   // Phase 3 : Dôme cataclysmique planétaire qui embrase TOUTE l'arène !
   const mDome=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vU*6.+vec2(uT*2.,-uT*3.));
    vec3 c=mix(uC1,uC2,n*.75+.25)*1.75;
    gl_FragColor=vec4(c,uA*(.55+.45*n));
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:.95}});
   const dome=new THREE.Mesh(GEO.sph,mDome);
   dome.position.set(tgt.x,.5,tgt.z);g.add(dome);
   if(window.Vfx){Vfx.ring(tgt,c1,18,920);Vfx.ring(tgt,c2,12,720)}
   B.pfx(V3(tgt.x,1.5,tgt.z),{n:44,col:'#ffffff',col2:c1,sp:15,up:8.5,g:11,drag:.8,life:860,size:.28,bn:1});

   await B.tw(680,p=>{
    dome.scale.setScalar(1.2+p*14.5);
    mDome.uniforms.uT.value=p*4;mDome.uniforms.uA.value=(1-p)*(1-p)*.92;
    mPort.uniforms.uA.value=1-p;
   },B.easeOut);

   B.jaw(u,0);
   await B.tw(280,p=>m.inner.position.y=3.4*(1-p),B.easeIn);
  }finally{
   doHit();
   B.jaw(u,0);m.fly=0;m.inner.position.y=0;
   clean(g);restore();
  }
 }

 /* ============================================================================
    4. ÈRE GLACIAIRE / BLIZZARD & CATHÉDRALE DE GLACE
    ============================================================================ */
 async function ereGlaciaire(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u),tgt=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u));
  const c1='#5ad8ff',c2='#e8fbff';
  const restore=moodLight('#3898e8',.50,.55);
  const g=B.grp();
  let hitDone=false;
  const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

  try{
   await B.faceTo(u,tgt);
   m.fly=1;B.pose(u,{b:-.45},260);B.jaw(u,1);
   await B.tw(320,p=>m.inner.position.y=p*3.2,B.easeOut);

   // Tornade de blizzard sur les ennemis
   const mBliz=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*8.+uT*6.,vU.y*5.-uT*3.));
    float fade=smoothstep(0.,.18,vU.y)*smoothstep(1.,.15,vU.y);
    gl_FragColor=vec4(mix(vec3(.35,.82,1.),vec3(.95,.99,1.),n)*1.45,fade*(.45+.55*n)*uA);
   }`,{uT:{value:0},uA:{value:1}});
   const storm=new THREE.Mesh(GEO.cone,mBliz);
   storm.rotation.x=Math.PI;storm.position.set(tgt.x,4.2,tgt.z);storm.scale.set(5.5,8.5,5.5);
   g.add(storm);

   await B.tw(780,p=>{
    storm.rotation.y=p*12;mBliz.uniforms.uT.value=p*4;
    mBliz.uniforms.uA.value=Math.sin(p*Math.PI)*.82;
    if(Math.random()<.85){
     B.pfx(V3(tgt.x+(Math.random()-.5)*9,1+Math.random()*5,tgt.z+(Math.random()-.5)*7),{n:3,col:c2,col2:c1,sp:5.5,up:-1.5,g:3,drag:1.1,life:580,size:.20});
    }
    if(p>.45&&!hitDone){
     doHit();B.flash('#a8f0ff');B.shake(big?900:600);
     fs.forEach(x=>{
      if(window.Vfx)Vfx.spikes(B.upos(x),c1,big?6:4);
      B.hopU(x,big?.9:.6,420);
     });
     if(window.Vfx)Vfx.ring(tgt,c1,big?14:10,760);
    }
   },B.lin);
   B.jaw(u,0);
   await B.tw(260,p=>m.inner.position.y=3.2*(1-p),B.easeIn);
  }finally{
   doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;clean(g);restore();
  }
 }

 /* ============================================================================
    5. ÉCLIPSE DU NÉANT (Trou noir à disque d'accrétion + Déchirure spatiale)
    ============================================================================ */
 async function eclipseDuNeant(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.5):B.center(u);
  const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
  const c1='#8e38ff',c2='#ff2e6e';
  const restore=moodLight('#1c0830',.22,.22);
  const g=B.grp();
  let hitDone=false;
  const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

  try{
   await B.faceTo(u,tgt);
   m.fly=1;B.pose(u,{b:-.5},280);B.jaw(u,1);
   await B.tw(320,p=>m.inner.position.y=p*2.8,B.easeOut);

   // Trou noir central (noyau noir pur + disque d'accrétion violet/cramoisi)
   const bh=B.grp();bh.position.set(tgt.x,2.6,tgt.z);g.add(bh);
   const mVoid=mkSh('uniform float uA;void main(){gl_FragColor=vec4(.02,.0,.05,uA);}',{uA:{value:1}},true,true);
   const core=new THREE.Mesh(GEO.sph,mVoid);bh.add(core);
   const mDisk=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.||r<.38)discard;
    float ang=atan(q.y,q.x);
    float n=fbm(vec2(ang*2.+uT*4.,r*6.));
    float ring=smoothstep(.38,.52,r)*smoothstep(1.,.55,r);
    gl_FragColor=vec4(mix(uC1,uC2,n)*1.8,ring*uA);
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:1}});
   const disk=new THREE.Mesh(GEO.plane,mDisk);disk.rotation.x=Math.PI*.38;bh.add(disk);

   // Implosion aspirante
   await B.tw(560,p=>{
    const sc=.2+p*(big?2.0:1.45);
    core.scale.setScalar(sc);disk.scale.setScalar(sc*2.6);
    disk.rotation.z=p*10;mDisk.uniforms.uT.value=p*3;
    if(Math.random()<.85){
     const a=Math.random()*6.28,r=4.2*(1-p*.5);
     B.pfx(V3(tgt.x+Math.cos(a)*r,2.4+(Math.random()-.5)*2.5,tgt.z+Math.sin(a)*r),{n:2,col:c1,col2:c2,sp:2.2,up:0,g:0,drag:1.3,life:360,size:.20});
    }
   },B.easeOut);

   // Détonation abyssale + déchirure dimensionnelle
   doHit();B.flash('#9e3aff');B.shake(big?1100:720);
   if(window.Vfx){Vfx.ring(tgt,c1,big?16:11,880);fs.forEach(x=>Vfx.slash(x,c2))}
   fs.forEach(x=>B.hopU(x,big?1.0:.7,460));
   B.pfx(V3(tgt.x,2.2,tgt.z),{n:38,col:c2,col2:c1,sp:13,up:4,g:6,drag:.9,life:720,size:.24});

   await B.tw(440,p=>{
    core.scale.setScalar((big?2.0:1.45)*(1-p));
    disk.scale.setScalar((big?5.2:3.8)*(1+p*2.2));
    mVoid.uniforms.uA.value=1-p;mDisk.uniforms.uA.value=(1-p)*(1-p);
   },B.easeOut);
   B.jaw(u,0);
   await B.tw(240,p=>m.inner.position.y=2.8*(1-p),B.easeIn);
  }finally{
   doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;clean(g);restore();
  }
 }

 /* ============================================================================
    6. TEMPÊTE FOUDROYANTE (Nuage d'orage tournoyant + Salve de Méga-Éclairs!)
    ============================================================================ */
 async function tempeteFoudroyante(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u),tgt=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u));
  const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#5ce8ff';
  const restore=moodLight('#1c2a48',.32,.32);
  const g=B.grp();
  let hitDone=false;
  const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

  try{
   await B.faceTo(u,tgt);
   m.fly=1;B.pose(u,{b:-.45},240);B.jaw(u,1);
   await B.tw(320,p=>m.inner.position.y=p*4.2,B.easeOut);

   // Nuage d'orage 3D au-dessus des ennemis
   const mCloud=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
    float n=fbm(q*3.5+vec2(uT*1.6,-uT*1.2));
    float flash=pow(max(0.,sin(uT*18.+n*5.)),6.)*.65;
    vec3 c=mix(vec3(.09,.12,.22),vec3(.55,.88,1.),flash+n*.25);
    gl_FragColor=vec4(c,smoothstep(1.,.15,r)*(.85+.15*n)*uA);
   }`,{uT:{value:0},uA:{value:0}},true,true);
   const cloud=new THREE.Mesh(GEO.plane,mCloud);
   cloud.rotation.x=Math.PI/2;cloud.position.set(tgt.x,11.5,tgt.z);cloud.scale.setScalar(8.5);
   g.add(cloud);

   B.tw(900,p=>{mCloud.uniforms.uT.value=p*5;mCloud.uniforms.uA.value=Math.sin(p*Math.PI)});
   const strikes=big?5:3;
   for(let k=0;k<strikes;k++){
    fs.forEach(x=>{
     const top=V3(B.upos(x).x+(Math.random()-.5)*3,11.5,B.upos(x).z+(Math.random()-.5)*3);
     if(window.Vfx)Vfx.bolt(top,B.wp(x,1.0),k%2?'#ffffff':c1,big?.18:.13);
    });
    B.shake(380);
    if(k===1){doHit();B.flash('#b8f4ff');fs.forEach(x=>B.hopU(x,big?.85:.55,360))}
    await B.wait(165);
   }
   B.jaw(u,0);
   await B.tw(260,p=>m.inner.position.y=4.2*(1-p),B.easeIn);
  }finally{
   doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;clean(g);restore();
  }
 }

 /* ============================================================================
    7. COLÈRE DE GAÏA / FORÊT ANCESTRALE (Mandala géant + Racines/Épines ou Soin!)
    ============================================================================ */
 async function colereDeGaia(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,isAlly=(ab.t==='allAllies'||ab.t==='ally'||ab.t==='self');
  const list=isAlly?B.allies(u):(ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u));
  const centerPos=isAlly?B.upos(u):B.center(u);
  const c1=isAlly?'#7cf2a3':'#3ad858',c2='#ffe878';
  const g=B.grp();
  let hitDone=false;
  const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

  try{
   m.fly=1;B.pose(u,{b:-.45},260);B.jaw(u,1);
   await B.tw(320,p=>m.inner.position.y=p*3.0,B.easeOut);

   if(window.Vfx)Vfx.ring(centerPos,c1,big?15:10,920);
   list.forEach((x,i)=>{
    setTimeout(()=>{
     if(!B.V||!x.m)return;
     if(isAlly){
      if(window.Vfx)Vfx.pillar(B.upos(x),c1,11,1.35,950,.65);
      B.pfx(B.wp(x,1.0),{n:18,col:c1,col2:c2,sp:3.2,up:4.5,g:-.6,drag:1.2,life:820,size:.19});
     }else{
      if(window.Vfx)Vfx.spikes(B.upos(x),c1,big?6:4);
      B.pfx(B.wp(x,1.0),{n:18,col:c1,col2:c2,sp:5.5,up:4.2,g:8,drag:1.1,life:640,size:.19,bn:1});
     }
    },i*90);
   });
   await B.wait(360);
   doHit();B.shake(isAlly?220:(big?850:520));
   list.forEach(x=>B.hopU(x,isAlly?.45:(big?.9:.6),400));
   await B.wait(420);
   B.jaw(u,0);
   await B.tw(260,p=>m.inner.position.y=3.0*(1-p),B.easeIn);
  }finally{
   doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;clean(g);
  }
 }

 /* ============================================================================
    8. TSUNAMI ABYSSAL (Cyclone 8m + Sphère océanique + Mur d'eau 3D + Geysers)
    ============================================================================ */
 async function tsunamiAbyssal(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,s=B.side(u),tgt=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=B.foes(u);
  const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#1898e8';
  const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#b8f6ff';
  const restore=moodLight('#1a6699',.40,.35);
  const g=B.grp();
  let hitDone=false;
  const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

  try{
   await B.faceTo(u,tgt);
   m.fly=1;
   const uPos=B.upos(u),hSky=big?7.8:6.2;

   // Sphère océanique géante au-dessus du dragon + anneaux de cyclone
   const mOrb=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vU*6.+vec2(uT*2.8,-uT*2.2));
    float caust=smoothstep(.42,.82,n);
    vec3 c=mix(uC1,mix(uC2,vec3(1.),.55),caust)*1.45;
    gl_FragColor=vec4(c,uA*(.55+.45*caust));
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}},true,false);
   const orb=new THREE.Mesh(GEO.sph,mOrb);
   orb.position.set(uPos.x,hSky+2.8,uPos.z);
   orb.scale.setScalar(.2);
   g.add(orb);

   const mVort=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*8.+uT*4.5,vU.y*5.-uT*3.5));
    float band=.45+.55*sin(vU.x*22.+vU.y*10.-uT*16.+n*3.);
    float fade=smoothstep(0.,.18,vU.y)*smoothstep(1.,.15,vU.y);
    gl_FragColor=vec4(mix(uC1,uC2,band*.7)*1.4,fade*band*uA);
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
   const vort=new THREE.Mesh(GEO.cone,mVort);
   vort.position.set(uPos.x,hSky*.5,uPos.z);
   vort.rotation.x=Math.PI;vort.scale.set(2.2,hSky,2.2);
   g.add(vort);

   // Phase 1 : Envol dans la trombe d'eau
   B.pose(u,{b:-.38,r:-1.1,l:-1.1},420);
   await B.tw(460,p=>{
    m.inner.position.y=hSky*p;
    orb.scale.setScalar(.2+(big?2.4:1.8)*p);
    mOrb.uniforms.uA.value=p*.9;mOrb.uniforms.uT.value=p*3;
    mVort.uniforms.uA.value=Math.sin(p*Math.PI)*.85;mVort.uniforms.uT.value=p*4;
    vort.rotation.y=p*10;
    if(Math.random()<.7)B.pfx(V3(uPos.x+(Math.random()-.5)*2.5,hSky*p,uPos.z+(Math.random()-.5)*2.5),{n:2,col:c2,col2:c1,sp:3.2,up:4.5,g:6,drag:1.1,life:520,size:.18});
   },B.easeOut);

   // Phase 2 : Plongeon brutal + Mur de raz-de-marée 3D traversant toute l'arène !
   const mWall=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*7.,vU.y*4.-uT*6.5));
    float crest=smoothstep(.65,.96,vU.y+n*.18);
    float edge=smoothstep(0.,.14,vU.x)*smoothstep(1.,.86,vU.x)*smoothstep(0.,.12,vU.y);
    vec3 c=mix(uC1*0.65,mix(uC2,vec3(1.),.7),crest*0.85+n*0.25)*1.25;
    gl_FragColor=vec4(c,clamp(edge*(.78+.22*crest)*uA,0.,0.95));
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}},true,true);
   const wall=new THREE.Mesh(GEO.cyl,mWall);
   wall.rotation.z=Math.PI/2;
   wall.scale.set(big?3.6:2.8,13.5,big?2.4:1.8);
   wall.position.set(uPos.x,big?2.2:1.7,0);
   g.add(wall);

   // 6 Geysers abyssaux sur les ennemis
   const geys=[];
   for(let i=0;i<6;i++){
    const f=fs[i%Math.max(1,fs.length)];
    const fp=f?B.wp(f,0):V3(tgt.x+(Math.random()-.5)*4,0,(Math.random()-.5)*4);
    const gm=new THREE.Mesh(GEO.cyl,mVort);
    gm.position.set(fp.x+(i>=fs.length?(Math.random()-.5)*2.2:0),0,fp.z+(i>=fs.length?(Math.random()-.5)*2.2:0));
    gm.scale.set(.1,.1,.1);gm.visible=false;
    g.add(gm);geys.push({m:gm,p:gm.position.clone()});
   }

   B.jaw(u,1);
   B.shake(big?480:320);
   const startX=uPos.x,endX=tgt.x-s*4.5;
   await B.tw(680,p=>{
    m.inner.position.y=hSky*(1-Math.min(1,p*2.2));
    orb.position.y=(hSky+2.8)*(1-p*.85);
    orb.scale.setScalar((big?2.6:2.0)*(1-p*.7));
    mOrb.uniforms.uA.value=(1-p)*.9;mOrb.uniforms.uT.value=3+p*4;
    wall.position.x=startX+(endX-startX)*p;
    wall.scale.y=13.5*(.85+.3*Math.sin(p*Math.PI));
    mWall.uniforms.uT.value=p*5;mWall.uniforms.uA.value=Math.sin(Math.min(1,p*1.1)*Math.PI);
    mVort.uniforms.uT.value=4+p*6;mVort.uniforms.uA.value=Math.sin(p*Math.PI)*.9;
    if(p>.34){
     if(!hitDone){
      doHit();B.flash();B.shake(big?620:420);
      if(window.Vfx)Vfx.ring(V3(tgt.x,.15,tgt.z),c2,big?12:9,680);
      fs.forEach(x=>{B.hopU(x,big?1.5:1.05,520);B.pfx(B.wp(x,1.2),{n:16,col:'#ffffff',col2:c1,sp:6.2,up:7.5,g:13,drag:.95,life:700,size:.22,bn:1})});
     }
     const gp=Math.min(1,(p-.34)/.66);
     const k=Math.sin(gp*Math.PI);
     geys.forEach(gy=>{
      gy.m.visible=true;
      const hh=(big?6.8:5.2)*k;
      gy.m.scale.set((big?1.1:.85)*(.5+k*.6),Math.max(.1,hh),(big?1.1:.85)*(.5+k*.6));
      gy.m.position.y=hh*.5;
     });
    }
    if(Math.random()<.85)B.pfx(V3(wall.position.x,1.5+Math.random()*2.5,(Math.random()-.5)*9),{n:3,col:'#ffffff',col2:c2,sp:5.5,up:5.0,g:11,drag:.9,life:540,size:.22});
   },B.lin);

   B.jaw(u,0);
   await B.wait(220);
  }finally{
   doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g);
  }
 }

 /* ============================================================================
    9. PLUIE DE LAMES PRISMATIQUES (Halo céleste de 16 épées d'énergie + Barrage !)
    ============================================================================ */
 async function pluieDeLames(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,s=B.side(u),tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.1):B.center(u);
  const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
  const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ffd866';
  const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#7cf0ff';
  const restore=moodLight(c1,.38,.34);
  const g=B.grp();
  let hitDone=false;
  const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

  try{
   await B.faceTo(u,tgt);
   m.fly=1;
   const uPos=B.upos(u),hSky=big?7.2:5.8;

   // Anneau céleste derrière le dragon
   const mHalo=mkSh(`uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
    float ang=atan(q.y,q.x);
    float ring=smoothstep(.76,.88,r)*smoothstep(1.,.90,r);
    float rune=pow(max(0.,sin(ang*16.+uT*4.)),3.)*smoothstep(.58,.86,r)*smoothstep(.96,.84,r);
    gl_FragColor=vec4(mix(uC1,uC2,.5+.5*sin(ang*4.-uT*3.))*1.8,(ring+rune*.8)*uA);
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
   const halo=new THREE.Mesh(GEO.plane,mHalo);
   halo.position.set(uPos.x,hSky+1.2,uPos.z);
   halo.lookAt(tgt.x,1.2,tgt.z);
   halo.scale.setScalar(.2);
   g.add(halo);

   // 16 Lames d'énergie prismatiques disposées en éventail 360°
   const nBlades=big?16:12;
   const blades=[];
   const mBlade=mkSh(`uniform vec3 uC1,uC2;uniform float uA;void main(){
    float core=smoothstep(0.,.6,vU.y);
    vec3 c=mix(uC1,mix(uC2,vec3(1.),.65),core)*1.9;
    gl_FragColor=vec4(c,uA);
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uA:{value:0}});
   const fwd=tgt.clone().sub(V3(uPos.x,hSky+1.2,uPos.z)).normalize();
   const right=V3(0,1,0).cross(fwd).normalize();
   const upV=fwd.clone().cross(right).normalize();

   for(let i=0;i<nBlades;i++){
    const ang=(i/nBlades)*Math.PI*2;
    const rad=2.6+(i%2)*.9;
    const sp=V3(uPos.x,hSky+1.2,uPos.z).addScaledVector(right,Math.cos(ang)*rad).addScaledVector(upV,Math.sin(ang)*rad);
    const f=fs[i%Math.max(1,fs.length)];
    const tp=f?B.wp(f,.9).add(V3((Math.random()-.5)*1.2,(Math.random()-.5)*.6,(Math.random()-.5)*1.2)):tgt.clone().add(V3((Math.random()-.5)*3,0,(Math.random()-.5)*3));
    const bm=new THREE.Mesh(GEO.shard,mBlade);
    bm.position.copy(sp);
    bm.scale.set(.55,big?1.9:1.5,.55);
    const dir=tp.clone().sub(sp).normalize();
    bm.quaternion.setFromUnitVectors(V3(0,1,0),dir);
    bm.visible=false;
    g.add(bm);
    blades.push({m:bm,sp,tp,t0:i*(0.38/nBlades),hit:false});
   }

   // Phase 1 : Ascension + déploiement du halo et des 16 lames
   B.pose(u,{b:-.42,r:-1.25,l:-1.25},380);
   await B.tw(440,p=>{
    m.inner.position.y=hSky*p;
    halo.scale.setScalar(.2+(big?4.8:3.8)*p);
    mHalo.uniforms.uA.value=p*.95;mHalo.uniforms.uT.value=p*4;
    mBlade.uniforms.uA.value=p;
    blades.forEach((b,idx)=>{
     if(p>idx/nBlades*.7){
      b.m.visible=true;
      const sc=Math.min(1,(p-idx/nBlades*.7)*3.5);
      b.m.scale.set(.55*sc,(big?1.9:1.5)*sc,.55*sc);
     }
    });
   },B.easeOut);

   // Phase 2 : Pluie supersonique de lames sur les cibles !
   B.jaw(u,1);
   B.shake(big?420:280);
   await B.tw(680,p=>{
    mHalo.uniforms.uT.value=4+p*6;
    mHalo.uniforms.uA.value=(1-p*.65)*.95;
    blades.forEach((b,idx)=>{
     const q=Math.max(0,Math.min(1,(p-b.t0)/.36));
     if(q>0){
      b.m.position.lerpVectors(b.sp,b.tp,q*q);
      if(q>=1&&!b.hit){
       b.hit=true;
       b.m.visible=false;
       if(window.Vfx)Vfx.ring(V3(b.tp.x,.15,b.tp.z),idx%2?c2:c1,big?3.6:2.6,340);
       B.pfx(b.tp,{n:7,col:'#ffffff',col2:idx%2?c2:c1,sp:6.0,up:4.5,g:9,drag:1.0,life:440,size:.19});
      }
     }
    });
    if(p>.45&&!hitDone){
     doHit();B.flash();B.shake(big?580:380);
     fs.forEach(x=>B.hopU(x,big?1.4:1.0,460));
    }
   },B.lin);

   B.jaw(u,0);
   await B.tw(280,p=>m.inner.position.y=hSky*(1-p),B.easeIn);
  }finally{
   doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g);
  }
 }

 /* ============================================================================
    10. SOUFFLE DU ROI DRAGON (Aspiration d'arène + Balayage méga-souffle à 120°)
    ============================================================================ */
 async function souffleDuRoiDragon(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,s=B.side(u),tgt=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=B.foes(u);
  const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ff4810';
  const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#ffe066';
  const restore=moodLight(c1,.36,.32);
  const g=B.grp();
  let hitDone=false;
  const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

  try{
   await B.faceTo(u,tgt);
   m.fly=1;
   const uPos=B.upos(u),hSky=big?4.8:3.4;

   // Orbe de charge dans la gueule + onde d'aspiration
   const mChg=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vU*6.+vec2(uT*4.,-uT*3.));
    gl_FragColor=vec4(mix(uC1,vec3(1.),n*.75+.25)*2.0,uA);
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
   const chg=new THREE.Mesh(GEO.sph,mChg);
   g.add(chg);

   // Phase 1 : Envol cabré + aspiration de toute l'énergie de l'arène vers la gueule !
   B.pose(u,{b:-.48,r:-1.2,l:-1.2},420);
   B.jaw(u,1);
   await B.tw(500,p=>{
    m.inner.position.y=hSky*p;
    const mp=B.mouthP(u);
    chg.position.copy(mp);
    chg.scale.setScalar(.15+(big?1.5:1.1)*p);
    mChg.uniforms.uA.value=p;mChg.uniforms.uT.value=p*5;
    if(Math.random()<.85){
     const ang=Math.random()*6.28,rad=3.5+(1-p)*4.0;
     const sp=V3(mp.x+Math.cos(ang)*rad,mp.y+(Math.random()-.5)*3.0,mp.z+Math.sin(ang)*rad);
     B.pfx(sp,{n:2,col:c2,col2:c1,sp:2.0,up:1.2,g:0,drag:1.6,life:360,size:.17});
    }
   },B.easeOut);

   // Phase 2 : Balayage de méga-souffle à 120° sur toute la ligne ennemie !
   const mBeam=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*6.,vU.y*12.-uT*16.));
    float core=pow(sin(vU.x*3.14159),1.4);
    vec3 c=mix(uC1,mix(uC2,vec3(1.),.72),core*.7+n*.3)*1.9;
    gl_FragColor=vec4(c,clamp((.35+.65*core)*uA,0.,1.));
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
   const beam=new THREE.Mesh(GEO.cone,mBeam);
   const coreBeam=new THREE.Mesh(GEO.cyl,mBeam);
   g.add(beam);g.add(coreBeam);

   B.flash();B.shake(big?720:480);
   await B.tw(720,p=>{
    const mp=B.mouthP(u);
    chg.position.copy(mp);
    mChg.uniforms.uT.value=5+p*6;mChg.uniforms.uA.value=1-p*.6;
    // Balayage de Z = -5.5 à +5.5 sur les ennemis
    const sweepZ=(p*2-1)*5.5;
    const hitPt=V3(tgt.x,0.6,tgt.z+sweepZ);
    const diff=hitPt.clone().sub(mp),len=diff.length();
    const mid=mp.clone().lerp(hitPt,.5);
    const q=new THREE.Quaternion().setFromUnitVectors(V3(0,1,0),diff.clone().normalize());
    beam.position.copy(mid);beam.quaternion.copy(q);
    beam.scale.set(big?2.2:1.6,len,big?2.2:1.6);
    coreBeam.position.copy(mid);coreBeam.quaternion.copy(q);
    coreBeam.scale.set(big?.85:.6,len,big?.85:.6);
    mBeam.uniforms.uT.value=p*8;mBeam.uniforms.uA.value=Math.sin(Math.min(1,p*1.12)*Math.PI);

    if(Math.random()<.9){
     B.pfx(hitPt,{n:4,col:'#ffffff',col2:c1,sp:6.5,up:6.0,g:10,drag:.9,life:520,size:.24,bn:1});
     if(Math.random()<.35)if(window.Vfx)Vfx.ring(V3(hitPt.x,.12,hitPt.z),c1,big?4.8:3.4,420);
    }
    if(p>.38&&!hitDone){
     doHit();B.flash();B.shake(big?640:420);
     fs.forEach(x=>B.hopU(x,big?1.5:1.1,520));
    }
   },B.lin);

   B.jaw(u,0);
   await B.tw(280,p=>m.inner.position.y=hSky*(1-p),B.easeIn);
  }finally{
   doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g);
  }
 }


 /* --- cine_lot_boss.js --- */
/* ============================================================================
    11. MARTEAU DE LA MONTAGNE (Envol + Marteau/Pilier en fusion + Fissures + Rochers)
    ============================================================================ */
 async function marteauDeLaMontagne(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,tgt=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=B.foes(u);
  const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ff5a1a';
  const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#ffd08a';
  const restore=moodLight('#6a2810',.40,.35);
  const g=B.grp(),oPos=m.outer.position.clone();
  let hitDone=false;
  const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

  try{
   await B.faceTo(u,tgt);
   m.fly=1;
   const uPos=B.upos(u),hSky=big?8.2:6.2;

   // Marteau / pilier titanesque de roche en fusion suspendu au-dessus de la cible
   const hamGrp=new THREE.Group();
   hamGrp.position.set(tgt.x,14.5,tgt.z);
   g.add(hamGrp);

   const mRock=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vU*5.+vec2(uT*.6,-uT*.4));
    float crack=smoothstep(.54,.76,n);
    vec3 darkRock=vec3(.14,.09,.07);
    vec3 col=mix(darkRock,mix(uC1,uC2,crack)*1.7,crack);
    gl_FragColor=vec4(col,uA);
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}},true,true);

   const mCore=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vU*6.+vec2(0.,-uT*3.2));
    vec3 col=mix(uC1,uC2,smoothstep(.3,.8,n))*1.8;
    gl_FragColor=vec4(col,uA*(.55+.45*n));
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});

   const head=new THREE.Mesh(GEO.cyl,mRock);
   head.rotation.z=Math.PI/2;
   head.scale.set(big?1.45:1.15,big?4.4:3.4,big?1.45:1.15);
   hamGrp.add(head);

   const shaft=new THREE.Mesh(GEO.cyl,mRock);
   shaft.position.y=big?3.2:2.6;
   shaft.scale.set(.36,big?5.6:4.6,.36);
   hamGrp.add(shaft);

   const core=new THREE.Mesh(GEO.sph,mCore);
   core.scale.set(big?1.55:1.2,big?1.1:0.9,big?1.55:1.2);
   hamGrp.add(core);

   [-1,1].forEach(k=>{
    const band=new THREE.Mesh(GEO.torus,mCore);
    band.rotation.y=Math.PI/2;
    band.position.x=k*(big?1.5:1.15);
    band.scale.setScalar(big?1.48:1.18);
    hamGrp.add(band);
   });

   // Phase 1 : Saut massif vers le ciel + matérialisation du marteau volcanique
   B.pose(u,{b:-.45,r:-1.25,l:-1.25},380);
   if(window.Vfx)Vfx.ring(V3(uPos.x,.12,uPos.z),c1,big?4.8:3.4,460);
   await B.tw(440,p=>{
    m.inner.position.y=hSky*p;
    hamGrp.scale.setScalar(.25+.75*p);
    hamGrp.rotation.y=(1-p)*1.8;
    mRock.uniforms.uA.value=p;mRock.uniforms.uT.value=p*3;
    mCore.uniforms.uA.value=p*.95;mCore.uniforms.uT.value=p*4;
    if(Math.random()<.7)B.pfx(V3(tgt.x+(Math.random()-.5)*4,14.5+(Math.random()-.5)*2,tgt.z+(Math.random()-.5)*4),{n:2,col:c2,col2:c1,sp:2.6,up:-2.5,g:4,drag:.9,life:420,size:.2});
   },B.easeOut);

   // Phase 2 : Chute cataclysmique du marteau & du boss
   B.pose(u,{b:.55,r:.65,l:.65},220);
   await B.tw(250,p=>{
    m.inner.position.y=hSky*(1-p);
    hamGrp.position.y=14.5-13.2*p;
    mCore.uniforms.uT.value=4+p*6;
    if(Math.random()<.85)B.pfx(V3(tgt.x+(Math.random()-.5)*2.5,hamGrp.position.y+1,tgt.z+(Math.random()-.5)*2.5),{n:3,col:c2,col2:c1,sp:3.2,up:3.5,g:6,drag:.9,life:360,size:.24});
   },B.easeIn);

   // Phase 3 : Écrasement + Fissures tectoniques lumineuses + 14 Rochers projetés
   doHit();
   B.flash(c1+'66');
   B.shake(big?820:540);
   if(window.Vfx){
    Vfx.ring(V3(tgt.x,.14,tgt.z),c1,big?9.8:7.2,650);
    Vfx.ring(V3(tgt.x,.16,tgt.z),c2,big?6.2:4.5,480);
   }
   fs.forEach(x=>B.hopU(x,big?1.9:1.3,540));

   const mCrack=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA,uP;void main(){
    vec2 p=vU*2.-1.;
    float r=length(p);
    float a=atan(p.y,p.x);
    float n=fbm(p*4.5+vec2(uT*.4));
    float rays=abs(sin(a*6.+n*3.8));
    float fissure=smoothstep(.16,.02,rays)*smoothstep(uP,uP-.25,r)*smoothstep(.04,.18,r);
    float centerGlow=smoothstep(.42,.0,r)*(.7+.3*n);
    float shock=smoothstep(.08,.0,abs(r-uP*.95))*(1.-uP*.5);
    float mask=clamp(fissure+centerGlow+shock,0.,1.)*smoothstep(1.,.65,r);
    vec3 col=mix(uC1,mix(uC2,vec3(1.),.45),clamp(centerGlow+shock*.8,0.,1.))*1.8;
    gl_FragColor=vec4(col,mask*uA);
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:1},uP:{value:0}});
   const crackMesh=new THREE.Mesh(GEO.plane,mCrack);
   crackMesh.rotation.x=-Math.PI/2;
   crackMesh.position.set(tgt.x,.09,tgt.z);
   crackMesh.scale.setScalar(big?7.2:5.4);
   g.add(crackMesh);

   const mBld=new THREE.MeshBasicMaterial({color:col3('#3b231a'),transparent:true,opacity:1});
   mBld._cineOwned=1;
   const rocks=[];
   const nR=big?14:10;
   for(let i=0;i<nR;i++){
    const ang=i/nR*Math.PI*2+(Math.random()-.5)*.45;
    const sp=4.2+Math.random()*5.2;
    const rk=new THREE.Mesh(i%2?GEO.shard:GEO.sph,mBld);
    const sc=.28+Math.random()*.42;
    rk.scale.set(sc,sc*(.7+Math.random()*.8),sc);
    rk.position.set(tgt.x+Math.cos(ang)*.6,.35,tgt.z+Math.sin(ang)*.6);
    g.add(rk);
    rocks.push({mesh:rk,vx:Math.cos(ang)*sp,vz:Math.sin(ang)*sp,vy:5.5+Math.random()*5.0,rx:(Math.random()-.5)*12,rz:(Math.random()-.5)*12});
   }

   B.pfx(V3(tgt.x,.5,tgt.z),{n:big?42:28,col:c2,col2:c1,sp:8.5,up:9.0,g:14,drag:.88,life:720,size:.3,bn:1});

   await B.tw(680,p=>{
    const tSec=p*.68;
    mCrack.uniforms.uP.value=Math.min(1,p*1.65);
    mCrack.uniforms.uT.value=p*5;
    mCrack.uniforms.uA.value=p<.55?1:(1-p)/.45;
    const fade=p<.45?1:Math.max(0,(1-p)/.55);
    mRock.uniforms.uA.value=fade;
    mCore.uniforms.uA.value=fade*.95;
    mCore.uniforms.uT.value=10+p*6;
    mBld.opacity=fade;
    hamGrp.position.y=1.3-p*.25;
    for(const r of rocks){
     r.mesh.position.x=tgt.x+r.vx*tSec;
     r.mesh.position.z=tgt.z+r.vz*tSec;
     r.mesh.position.y=Math.max(.18,.35+r.vy*tSec-9.8*tSec*tSec);
     r.mesh.rotation.x=r.rx*tSec;
     r.mesh.rotation.z=r.rz*tSec;
    }
    if(p<.5&&Math.random()<.75){
     const a=Math.random()*Math.PI*2,rad=1+Math.random()*4.5;
     B.pfx(V3(tgt.x+Math.cos(a)*rad,.25,tgt.z+Math.sin(a)*rad),{n:2,col:c2,col2:c1,sp:2.2,up:4.5,g:8,drag:.9,life:460,size:.22});
    }
   },B.lin);
  }finally{
   doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;m.outer.position.copy(oPos);restore();clean(g);
  }
 }

 /* ============================================================================
    12. VOLÉE DE FLÈCHES (Assombrissement + 24 Projectiles enflammés en arc)
    ============================================================================ */
 async function voleeDeFleches(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,tgt=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=B.foes(u);
  const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ff7a2a';
  const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#ffd08a';
  const restore=moodLight('#4a2414',.38,.35);
  const g=B.grp();
  let hitDone=false;
  const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

  try{
   await B.faceTo(u,tgt);
   m.fly=1;
   const uPos=B.upos(u),hSky=big?4.6:3.2;

   const mArr=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*4.,vU.y*8.-uT*7.));
    vec3 col=mix(uC1,mix(uC2,vec3(1.),.55),smoothstep(.2,.85,vU.y+n*.35))*1.75;
    gl_FragColor=vec4(col,uA*(.55+.45*vU.y));
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});

   const mTip=new THREE.MeshBasicMaterial({color:col3('#fff4cc'),transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});
   mTip._cineOwned=1;

   // Arc céleste au-dessus du lanceur
   const arcRing=new THREE.Mesh(GEO.torus,mArr);
   arcRing.position.set(uPos.x,hSky+2.4,uPos.z);
   arcRing.lookAt(tgt.x,1.2,tgt.z);
   arcRing.scale.setScalar(.2);
   g.add(arcRing);

   // 24 projectiles / flèches / boulets enflammés
   const N=24,projs=[],UP=V3(0,1,0),dir=V3(),pPrev=V3(),pCur=V3();
   const foesList=fs.length?fs:[t||u];
   for(let i=0;i<N;i++){
    const fU=foesList[i%foesList.length];
    const fPos=B.upos(fU);
    const fan=(i/(N-1)-.5)*2;
    const start=V3(
     uPos.x+(Math.random()-.5)*1.8,
     hSky+2.2+Math.cos(fan*1.3)*2.2,
     uPos.z+fan*(big?4.4:3.4)
    );
    const end=V3(
     fPos.x+(Math.random()-.5)*2.4,
     .2,
     fPos.z+(Math.random()-.5)*2.4
    );
    const pGrp=new THREE.Group();
    const bolt=new THREE.Mesh(GEO.shard,mArr);
    bolt.scale.set(.52,big?1.15:.95,.52);
    bolt.rotation.x=Math.PI;
    pGrp.add(bolt);
    const tip=new THREE.Mesh(GEO.sph,mTip);
    tip.scale.setScalar(.2);
    pGrp.add(tip);
    pGrp.position.copy(start);
    pGrp.visible=false;
    g.add(pGrp);
    projs.push({
     grp:pGrp,start,end,
     apex:6.8+Math.random()*3.8,
     d0:(i/N)*.42+Math.random()*.04,
     dur:.44+Math.random()*.12,
     done:false
    });
   }

   // Phase 1 : Envol & charge de la salve en arc de cercle
   B.pose(u,{b:-.36,r:-1.0,l:-1.0},320);
   await B.tw(360,p=>{
    m.inner.position.y=hSky*p;
    arcRing.scale.setScalar(.2+(big?3.2:2.4)*p);
    arcRing.rotation.z=p*3.5;
    mArr.uniforms.uA.value=p;mArr.uniforms.uT.value=p*4;
    mTip.opacity=p;
    for(let i=0;i<N;i++){
     const pr=projs[i];
     if(p>i/N*.7){
      pr.grp.visible=true;
      pr.grp.lookAt(pr.end);
      pr.grp.rotateX(Math.PI/2);
     }
    }
   },B.easeOut);

   // Phase 2 : Pluie des 24 projectiles en arc parabolique + explosions au sol
   B.pose(u,{b:.32,r:.4,l:.4},240);
   await B.tw(840,p=>{
    mArr.uniforms.uT.value=4+p*12;
    arcRing.scale.setScalar((big?3.2:2.4)*(1-Math.min(1,p*1.4)));
    if(p>.38&&!hitDone){
     doHit();
     B.flash(c2+'44');
     B.shake(big?620:420);
     fs.forEach(x=>B.hopU(x,big?1.45:1.0,460));
    }
    for(let i=0;i<N;i++){
     const pr=projs[i];
     if(pr.done)continue;
     const lp=(p-pr.d0)/pr.dur;
     if(lp<0)continue;
     if(lp>=1){
      pr.done=true;
      pr.grp.visible=false;
      B.pfx(pr.end,{n:big?7:5,col:c2,col2:c1,sp:5.0,up:5.2,g:11,drag:.9,life:480,size:.22,bn:1});
      if(i%3===0&&window.Vfx)Vfx.ring(V3(pr.end.x,.12,pr.end.z),c1,big?2.8:2.1,340);
      continue;
     }
     const t0=Math.max(0,lp-.04);
     pPrev.lerpVectors(pr.start,pr.end,t0);
     pPrev.y+=Math.sin(t0*Math.PI)*pr.apex;
     pCur.lerpVectors(pr.start,pr.end,lp);
     pCur.y+=Math.sin(lp*Math.PI)*pr.apex;
     pr.grp.position.copy(pCur);
     dir.subVectors(pCur,pPrev);
     if(dir.lengthSq()>1e-5){
      dir.normalize();
      pr.grp.quaternion.setFromUnitVectors(UP,dir);
     }
     if(Math.random()<.22)B.pfx(pCur,{n:1,col:c2,col2:c1,sp:1.2,up:.8,g:2,drag:.92,life:260,size:.14});
    }
   },B.lin);

   await B.tw(240,p=>m.inner.position.y=hSky*(1-p),B.easeIn);
  }finally{
   doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g);
  }
 }

 /* ============================================================================
    13. JUGEMENT DES TITANS (Dôme titanesque + 4 Monolithes + Rayon ciel + Onde planétaire)
    ============================================================================ */
 /* v296 effets : version sobre pour certains dragons. dome / sceau / onde : part de la force d'origine ; ray : couleurs du rayon (bord, cœur), jamais blanches ; larg : largeur du rayon */
 const SOBRE={noxar:{dome:.26,sceau:.62,onde:.34,ray:['#c40a24','#ff6a5a'],larg:2.3}};
 async function jugementDesTitans(u,t,ap,ab,big){
  ensureGeo();
  const so=SOBRE[u.tpl.id]||null,kD=so?so.dome:1,kS=so?so.sceau:1;
  const m=u.m,tgt=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=B.foes(u);
  const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ffd166';
  const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#b07dff';
  const restore=moodLight(c1,.28,.25);
  const g=B.grp();
  let hitDone=false;
  const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

  try{
   await B.faceTo(u,tgt);
   m.fly=1;
   const hSky=big?3.6:2.6;

   // Dôme titanesque englobant l'arène
   const mDome=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vU*7.+vec2(uT*.4,-uT*.6));
    float grid=smoothstep(.92,.99,abs(sin(vU.x*24.+n*2.)))+smoothstep(.93,.99,abs(sin(vU.y*16.-uT*2.)));
    float fade=smoothstep(0.,.25,vU.y)*smoothstep(1.,.35,vU.y);
    vec3 col=mix(uC2,uC1,clamp(n+grid*.6,0.,1.))*1.35;
    gl_FragColor=vec4(col,uA*fade*(.16+.35*n+.45*grid));
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
   const dome=new THREE.Mesh(GEO.sph,mDome);
   dome.position.set(tgt.x,1.5,tgt.z);
   dome.scale.setScalar(big?13.5:10.5);
   g.add(dome);

   // Sceau runique géant au sol
   const mSeal=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    vec2 p=vU*2.-1.;
    float r=length(p),a=atan(p.y,p.x);
    float r1=smoothstep(.045,.0,abs(r-.88));
    float r2=smoothstep(.035,.0,abs(r-.62));
    float r3=smoothstep(.03,.0,abs(r-.34));
    float spoke=smoothstep(.96,1.,abs(sin(a*4.+uT*1.6)))*smoothstep(.9,.25,r);
    float rune=smoothstep(.65,.95,sin(a*16.-uT*3.5))*smoothstep(.08,.0,abs(r-.75));
    float mask=clamp(r1+r2+r3+spoke*.7+rune,0.,1.)*smoothstep(1.,.88,r);
    vec3 col=mix(uC2,uC1,clamp(r1+rune+.3,0.,1.))*1.75;
    gl_FragColor=vec4(col,mask*uA);
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
   const seal=new THREE.Mesh(GEO.plane,mSeal);
   seal.rotation.x=-Math.PI/2;
   seal.position.set(tgt.x,.08,tgt.z);
   seal.scale.setScalar(big?6.8:5.2);
   g.add(seal);

   // 4 Monolithes runiques en orbite
   const mMono=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vU*5.+vec2(0.,-uT*2.5));
    float rune=smoothstep(.58,.82,sin(vU.y*22.-uT*6.+n*3.));
    vec3 col=mix(uC2*.45,mix(uC1,vec3(1.),.45)*1.7,rune);
    gl_FragColor=vec4(col,uA*(.6+.4*rune));
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});

   const monos=[];
   for(let i=0;i<(so?0:4);i++){
    const mg=new THREE.Group();
    const body=new THREE.Mesh(GEO.cyl,mMono);
    body.scale.set(.52,big?3.6:2.8,.52);
    mg.add(body);
    const tip=new THREE.Mesh(GEO.shard,mMono);
    tip.position.y=big?1.75:1.35;
    tip.scale.set(1.6,1.1,1.6);
    mg.add(tip);
    const halo=new THREE.Mesh(GEO.torus,mMono);
    halo.rotation.x=Math.PI/2;
    halo.scale.setScalar(.85);
    mg.add(halo);
    g.add(mg);
    monos.push({grp:mg,a0:i*Math.PI/2});
   }

   // Phase 1 : Éveil du dôme + montée & orbite des 4 monolithes
   B.pose(u,{b:-.4,r:-1.15,l:-1.15},440);
   B.jaw(u,.85);
   await B.tw(540,p=>{
    m.inner.position.y=hSky*p;
    mDome.uniforms.uA.value=p*.85*kD;mDome.uniforms.uT.value=p*3;
    mSeal.uniforms.uA.value=p*.95*kS;mSeal.uniforms.uT.value=p*2.5;
    mMono.uniforms.uA.value=p;mMono.uniforms.uT.value=p*3;
    const rad=big?6.2:4.8;
    for(const mo of monos){
     const a=mo.a0+p*2.2;
     mo.grp.position.set(tgt.x+Math.cos(a)*rad,p*(big?3.4:2.6),tgt.z+Math.sin(a)*rad);
     mo.grp.rotation.y=-a;
    }
    if(Math.random()<.65)B.pfx(V3(tgt.x+(Math.random()-.5)*7,.3,tgt.z+(Math.random()-.5)*7),{n:2,col:c1,col2:c2,sp:1.5,up:6.5,g:-2,drag:.92,life:520,size:.2});
   },B.easeOut);

   // Phase 2 : Rayon fendant le ciel depuis le zénith
   const mBeam=so?mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*5.,vU.y*9.+uT*5.)),d=abs(vU.x-.5)*2.+(n-.5)*.22;
    float bord=smoothstep(1.,.12,d),coeur=smoothstep(.34,.0,d),fin=smoothstep(0.,.05,vU.y);
    gl_FragColor=vec4(min(mix(uC1,uC2,coeur*.85)*(.7+.6*n),vec3(1.)),min(1.,uA*bord*fin*(.75+.6*n)));
   }`,{uC1:{value:col3(so.ray[0])},uC2:{value:col3(so.ray[1])},uT:{value:0},uA:{value:0}}):mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*8.+uT*2.,vU.y*5.-uT*10.));
    float core=smoothstep(.48,.0,abs(vU.x-.5));
    vec3 col=mix(uC2,mix(uC1,vec3(1.),core*.75),clamp(n+core*.5,0.,1.))*2.0;
    gl_FragColor=vec4(col,uA*(.45+.55*n));
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});

   const beam=new THREE.Mesh(so?GEO.plane:GEO.cyl,mBeam);
   beam.position.set(tgt.x,11.5,tgt.z);
   beam.scale.set(big?2.1:1.5,23,big?2.1:1.5);
   if(so){beam.scale.set(so.larg,11.6,1);beam.onBeforeRender=(r,s,cam)=>{const a=Math.atan2(cam.position.x-tgt.x,cam.position.z-tgt.z);beam.rotation.y=a;beam.position.x=tgt.x+Math.sin(a)*1.3;beam.position.z=tgt.z+Math.cos(a)*1.3}}
   g.add(beam);

   const mCoreB=new THREE.MeshBasicMaterial({color:col3('#ffffff'),transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});
   mCoreB._cineOwned=1;
   const coreBeam=new THREE.Mesh(GEO.cyl,mCoreB);
   coreBeam.position.set(tgt.x,11.5,tgt.z);
   coreBeam.scale.set(big?.9:.62,23,big?.9:.62);
   if(!so)g.add(coreBeam);

   await B.tw(560,p=>{
    const pulse=Math.sin(Math.min(1,p*1.1)*Math.PI);
    mDome.uniforms.uT.value=3+p*6;
    mSeal.uniforms.uT.value=2.5+p*6;
    mMono.uniforms.uT.value=3+p*8;
    mBeam.uniforms.uT.value=p*9;
    mBeam.uniforms.uA.value=pulse;
    mCoreB.opacity=pulse*.95;
    const rad=(big?6.2:4.8)-(big?2.6:1.8)*p;
    for(const mo of monos){
     const a=mo.a0+2.2+p*4.8;
     mo.grp.position.set(tgt.x+Math.cos(a)*rad,(big?3.4:2.6)+Math.sin(p*Math.PI)*1.2,tgt.z+Math.sin(a)*rad);
     mo.grp.rotation.y=-a;
    }
    if(p>.22&&!hitDone){
     doHit();
     B.flash();
     B.shake(big?920:640);
     fs.forEach(x=>B.hopU(x,big?2.1:1.5,600));
     if(window.Vfx){
      Vfx.ring(V3(tgt.x,.14,tgt.z),c1,big?10.5:7.8,680);
      Vfx.ring(V3(tgt.x,.18,tgt.z),c2,big?7.0:5.2,520);
     }
    }
    if(Math.random()<.9)B.pfx(V3(tgt.x+(Math.random()-.5)*2.5,.4,tgt.z+(Math.random()-.5)*2.5),{n:4,col:'#ffffff',col2:c1,sp:8.0,up:7.5,g:10,drag:.88,life:540,size:.26,bn:1});
   },B.lin);

   // Phase 3 : Onde de choc planétaire & dissipation
   const mWave=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vU*6.+vec2(uT*3.));
    gl_FragColor=vec4(mix(uC1,uC2,n)*1.8,uA*(.55+.45*n));
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:1}});
   const waveRing=new THREE.Mesh(GEO.torus,mWave);
   waveRing.rotation.x=Math.PI/2;
   waveRing.position.set(tgt.x,.45,tgt.z);
   g.add(waveRing);

   const waveSph=new THREE.Mesh(GEO.sph,mWave);
   waveSph.position.set(tgt.x,.2,tgt.z);
   if(!so)g.add(waveSph);

   B.jaw(u,0);
   await B.tw(440,p=>{
    const inv=1-p;
    m.inner.position.y=hSky*inv;
    waveRing.scale.setScalar(1+(big?14:10.5)*p);
    waveSph.scale.set(1+(big?11:8.5)*p,1+(big?5.5:4.2)*p,1+(big?11:8.5)*p);
    mWave.uniforms.uA.value=inv*.9*(so?so.onde:1);mWave.uniforms.uT.value=p*5;
    mDome.uniforms.uA.value=inv*.85*kD;
    mSeal.uniforms.uA.value=inv*.95*kS;
    mMono.uniforms.uA.value=inv;
    mBeam.uniforms.uA.value=0;mCoreB.opacity=0;
   },B.easeOut);
  }finally{
   doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g);
  }
 }

 /* ============================================================================
    14. TOILE ET MALÉDICTION (Pentagramme/Toile spectrale + Chaînes + Faux fantôme)
    ============================================================================ */
 async function toileEtMalediction(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,tgt=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=B.foes(u);
  const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#b066ff';
  const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#4a0e78';
  const restore=moodLight('#260a42',.28,.25);
  const g=B.grp();
  let hitDone=false;
  const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

  try{
   await B.faceTo(u,tgt);
   m.fly=1;
   const hSky=big?4.2:3.0;

   // Toile / Pentagramme spectral violet-noir au sol
   const mWeb=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    vec2 p=vU*2.-1.;
    float r=length(p),a=atan(p.y,p.x);
    float n=fbm(p*4.+vec2(uT*.5,-uT*.4));
    float strands=smoothstep(.95,1.,abs(sin(a*4.+uT*.25)))*smoothstep(.98,.1,r);
    float webRings=smoothstep(.88,1.,sin(r*26.+sin(a*8.)*.9-uT*3.5))*smoothstep(.96,.12,r);
    float pent=smoothstep(.045,.0,abs(r-.78+sin(a*5.+uT*1.2)*.14));
    float mist=smoothstep(.95,.15,r)*n*.45;
    float mask=clamp(strands+webRings*.8+pent+mist,0.,1.)*smoothstep(1.,.86,r);
    vec3 col=mix(uC2,mix(uC1,vec3(1.),.35),clamp(pent+strands*.7,0.,1.))*1.65;
    gl_FragColor=vec4(col,mask*uA);
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
   const web=new THREE.Mesh(GEO.plane,mWeb);
   web.rotation.x=-Math.PI/2;
   web.position.set(tgt.x,.09,tgt.z);
   web.scale.setScalar(.3);
   g.add(web);

   // Chaînes d'ombre emprisonnant chaque cible
   const mChain=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float link=smoothstep(.35,.75,sin(vU.y*24.-uT*8.));
    vec3 col=mix(uC2,uC1,link)*1.6;
    gl_FragColor=vec4(col,uA*(.45+.55*link));
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});

   const chains=[];
   const foesList=fs.length?fs:[t||u];
   for(const fU of foesList){
    const fp=B.upos(fU),cg=new THREE.Group();
    cg.position.set(fp.x,0,fp.z);
    for(let k=0;k<3;k++){
     const ang=k*2.094;
     const ch=new THREE.Mesh(GEO.cyl,mChain);
     ch.position.set(Math.cos(ang)*1.1,1.1,Math.sin(ang)*1.1);
     ch.rotation.z=Math.cos(ang)*.45;
     ch.rotation.x=-Math.sin(ang)*.45;
     ch.scale.set(.09,2.6,.09);
     cg.add(ch);
    }
    const shackle=new THREE.Mesh(GEO.torus,mChain);
    shackle.rotation.x=Math.PI/2;
    shackle.position.y=1.1;
    shackle.scale.setScalar(.95);
    cg.add(shackle);
    g.add(cg);
    chains.push({grp:cg,shackle});
   }

   // Phase 1 : Déploiement de la toile maudite + chaînes qui emprisonnent les cibles
   B.pose(u,{b:-.35,r:-1.05,l:-1.05},380);
   await B.tw(460,p=>{
    m.inner.position.y=hSky*p;
    web.scale.setScalar(.3+(big?6.4:5.0)*p);
    mWeb.uniforms.uA.value=p*.95;mWeb.uniforms.uT.value=p*3;
    mChain.uniforms.uA.value=p;mChain.uniforms.uT.value=p*4;
    for(const c of chains){
     c.grp.scale.set(1.4-.4*p,p,1.4-.4*p);
     c.shackle.rotation.z=p*6;
    }
    if(Math.random()<.65)B.pfx(V3(tgt.x+(Math.random()-.5)*6,.3,tgt.z+(Math.random()-.5)*6),{n:2,col:c1,col2:c2,sp:1.6,up:3.8,g:-1,drag:.9,life:480,size:.18});
   },B.easeOut);

   // Phase 2 : Faux / Guillotine fantôme géante qui tranche toute la zone
   const mBlade=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vU*6.+vec2(uT*4.,-uT*3.));
    float edge=smoothstep(.35,.9,vU.y+n*.25);
    vec3 col=mix(uC2,mix(uC1,vec3(1.),.6),edge)*1.95;
    gl_FragColor=vec4(col,uA*(.55+.45*edge));
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});

   const scythe=new THREE.Group();
   scythe.position.set(tgt.x,big?4.4:3.6,tgt.z);
   const handle=new THREE.Mesh(GEO.cyl,mBlade);
   handle.scale.set(.16,big?7.5:6.0,.16);
   scythe.add(handle);
   const blade=new THREE.Mesh(GEO.torus,mBlade);
   blade.position.set(1.8,-(big?2.4:1.9),0);
   blade.scale.set(big?2.6:2.0,big?1.45:1.15,.22);
   blade.rotation.z=.45;
   scythe.add(blade);
   const spike=new THREE.Mesh(GEO.shard,mBlade);
   spike.position.set(big?3.6:2.8,-(big?3.1:2.5),0);
   spike.rotation.z=-1.35;
   spike.scale.set(.9,big?2.2:1.7,.35);
   scythe.add(spike);
   g.add(scythe);

   B.pose(u,{b:.42,r:.6,l:.6},280);
   await B.tw(480,p=>{
    mWeb.uniforms.uT.value=3+p*6;
    mChain.uniforms.uT.value=4+p*8;
    mBlade.uniforms.uT.value=p*8;
    mBlade.uniforms.uA.value=Math.sin(Math.min(1,p*1.1)*Math.PI);
    scythe.rotation.z=-1.45+p*2.9;
    scythe.rotation.y=(p-.5)*1.2;
    scythe.position.y=(big?4.4:3.6)-Math.sin(p*Math.PI)*2.4;
    if(p>.45&&!hitDone){
     doHit();
     B.flash(c1+'66');
     B.shake(big?680:460);
     for(const fU of foesList){
      B.hopU(fU,big?1.6:1.1,480);
      B.pfx(B.wp(fU,1.2),{n:big?16:11,col:c1,col2:'#180428',sp:6.2,up:5.2,g:8,drag:.9,life:580,size:.24});
      if(window.Vfx)Vfx.ring(B.upos(fU),c1,big?3.4:2.5,420);
     }
     for(const c of chains)c.grp.visible=false;
    }
   },B.easeIn);

   // Phase 3 : Dissipation spectrale & retour au sol
   await B.tw(280,p=>{
    const inv=1-p;
    m.inner.position.y=hSky*inv;
    mWeb.uniforms.uA.value=inv*.95;
    mBlade.uniforms.uA.value=0;
   },B.easeIn);
  }finally{
   doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g);
  }
 }

 /* ============================================================================
    LIGNES À AJOUTER DANS pick() (cinematiques.js) + EXPORT window.Cine :
    ============================================================================
    if(/marteau|masse de fonte|eboulement|seisme|granit|boutoir|charge du mur|bouclier|poing de magma/.test(nm))
     return (a,b,ap)=>marteauDeLaMontagne(a,b,ap,ab,big);

    if(/volee|fleche|bordee|curee|pioche|bouffee de forge/.test(nm))
     return (a,b,ap)=>voleeDeFleches(a,b,ap,ab,big);

    if(/toile|mauvais sort|os maudit|voile d'ombre|griffe du vide|morsure du vide|malediction/.test(nm))
     return (a,b,ap)=>toileEtMalediction(a,b,ap,ab,big);

    if(/coup de bois|griffe d'ombre|derniere nuit|premier jour|raz du monde|chute des cimes|nuit sans fin/.test(nm))
     return (a,b,ap)=>jugementDesTitans(a,b,ap,ab,big);

    // Et dans le fallback (if(ult||isBoss)), en première ligne pour tout Titan / Boss géant :
    if(u.giant||u.titan)return (a,b,ap)=>jugementDesTitans(a,b,ap,ab,true);

    // Export window.Cine :
    // marteauDeLaMontagne,voleeDeFleches,jugementDesTitans,toileEtMalediction
    ============================================================================ */


 /* --- cine_lot_dragons.js --- */
/* ============================================================================
   LOT DE 3 CINÉMATIQUES GRAND SPECTACLE (Arène des Dragons — Three.js r128)
   À intégrer dans cinematiques.js (utilise ensureGeo, GEO, GLSL_N, mkSh,
   moodLight, clean, col3, V3, B.* et window.Vfx).
   ZÉRO 'precision mediump float' dans les shaders.
   ============================================================================ */

/* ============================================================================
   1. FEUX D'ARTIFICE DRACONIQUE
      Ascension en spirale + 10 comètes multicolores + explosions 3D géantes
      + pluie de gerbes d'étincelles sur tous les ennemis.
   ============================================================================ */
async function feuxDartificeDraconique(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,s=B.side(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const ctr=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const restore=moodLight('#261447',.30,.28);
 const g=B.grp();
 let hitDone=false;
 const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 const pal=['#ff3b5c','#ffd166','#06d6a0','#4cc9f0','#c77dff','#ff9f1c','#ff5d8f','#72efdd','#ffe66d','#b5179e'];

 try{
  await B.faceTo(u,ctr);
  m.fly=1;
  const hSky=big?7.8:6.4;
  const nComets=10;

  // Préparation des 10 comètes multicolores + leurs apogées dans le ciel au-dessus des ennemis
  const comets=[];
  for(let i=0;i<nComets;i++){
   const col=pal[i%pal.length];
   const col2=pal[(i+3)%pal.length];
   const ang=(i/nComets)*Math.PI*2+(Math.random()-.5)*.35;
   const rad=1.4+Math.random()*(big?4.4:3.4);
   const apex=V3(ctr.x+Math.cos(ang)*rad,6.2+Math.random()*(big?4.2:3.0),ctr.z+Math.sin(ang)*rad*.85);

   const mHead=mkSh(`uniform vec3 uC;uniform float uA;void main(){
    gl_FragColor=vec4(mix(uC,vec3(1.),.55)*2.0,uA);
   }`,{uC:{value:col3(col)},uA:{value:0}});
   const head=new THREE.Mesh(GEO.sph,mHead);head.scale.setScalar(.24);head.visible=false;g.add(head);

   const mTail=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*5.,vU.y*8.-uT*14.));
    float fade=smoothstep(0.,1.,vU.y);
    gl_FragColor=vec4(mix(uC1,uC2,fade*.7)*1.8,fade*(.55+n*.45)*uA);
   }`,{uC1:{value:col3(col)},uC2:{value:col3(col2)},uT:{value:0},uA:{value:0}});
   const tail=new THREE.Mesh(GEO.cone,mTail);tail.scale.set(.22,1.5,.22);tail.visible=false;g.add(tail);

   comets.push({
    col,col2,apex,head,tail,mHead,mTail,
    t0:i*.085,launched:false,start:V3(),prev:V3(),burst:false
   });
  }

  // Phase 1 : Envol en spirale du dragon + tir successif des 10 comètes vers le ciel
  B.jaw(u,1);
  B.pose(u,{b:-.42,r:-1.15,l:-1.15},420);
  await B.tw(860,p=>{
   const spAng=p*Math.PI*4.0;
   const spRad=Math.sin(p*Math.PI)*(big?1.55:1.15);
   m.inner.position.set(Math.cos(spAng)*spRad,hSky*p,Math.sin(spAng)*spRad*.75);
   const mp=B.mouthP(u);

   if(Math.random()<.65){
    const rc=pal[Math.floor(Math.random()*pal.length)];
    B.pfx(mp,{n:2,col:rc,col2:'#ffffff',sp:2.2,up:2.0,g:-.8,drag:1.3,life:420,size:.17});
   }

   for(const c of comets){
    if(p<c.t0)continue;
    if(!c.launched){
     c.launched=true;
     c.start.copy(mp);
     c.prev.copy(mp);
     c.head.visible=true;c.tail.visible=true;
     c.mHead.uniforms.uA.value=1;c.mTail.uniforms.uA.value=.92;
     B.pfx(mp,{n:4,col:c.col,col2:'#ffffff',sp:3.2,up:2.8,g:-1.2,drag:1.4,life:320,size:.18});
    }
    const lp=Math.min(1,(p-c.t0)/.36);
    const e=1-(1-lp)*(1-lp);
    const pos=V3().lerpVectors(c.start,c.apex,e);
    pos.y+=Math.sin(lp*Math.PI)*1.6;
    c.head.position.copy(pos);
    const sc=.20+Math.sin(lp*Math.PI)*.16;
    c.head.scale.setScalar(sc);

    const dir=V3().subVectors(pos,c.prev);
    if(dir.lengthSq()>.0001){
     c.tail.position.copy(pos).addScaledVector(dir.normalize(),-.7);
     c.tail.lookAt(pos);c.tail.rotateX(Math.PI/2);
    }
    c.mTail.uniforms.uT.value=p*8;
    c.prev.copy(pos);
    if(lp<1&&Math.random()<.45)B.pfx(pos,{n:1,col:c.col,col2:c.col2,sp:1.0,up:.4,g:-1.5,drag:1.3,life:280,size:.14});
   }
  },B.lin);

  B.jaw(u,0);
  B.pose(u,{b:.25,r:-.7,l:-.7},260);

  // Phase 2 : Détonations en feux d'artifice 3D géants dans le ciel !
  const bursts=[];
  const nRays=8;
  for(let i=0;i<comets.length;i++){
   const c=comets[i];
   c.head.visible=false;c.tail.visible=false;

   const mShell=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vU*8.+vec2(uT*2.,-uT*1.6));
    float spark=pow(max(0.,sin(vU.x*36.+n*6.)*sin(vU.y*24.-uT*4.)),2.);
    vec3 col=mix(uC1,uC2,n*.7)+vec3(1.)*spark*.8;
    gl_FragColor=vec4(col*1.9,clamp((.35+spark*.65)*uA,0.,1.));
   }`,{uC1:{value:col3(c.col)},uC2:{value:col3(c.col2)},uT:{value:0},uA:{value:0}});
   const shell=new THREE.Mesh(GEO.sph,mShell);shell.position.copy(c.apex);shell.scale.setScalar(.1);g.add(shell);

   const mRing=mkSh(`uniform vec3 uC;uniform float uA;void main(){
    gl_FragColor=vec4(mix(uC,vec3(1.),.45)*1.9,uA);
   }`,{uC:{value:col3(c.col)},uA:{value:0}});
   const ring=new THREE.Mesh(GEO.torus,mRing);
   ring.position.copy(c.apex);
   ring.rotation.set(Math.random()*3.14,Math.random()*3.14,Math.random()*3.14);
   ring.scale.setScalar(.1);g.add(ring);

   const shards=[];
   const mSh=mkSh(`uniform vec3 uC1,uC2;uniform float uA;void main(){
    gl_FragColor=vec4(mix(uC1,uC2,vU.y)*2.1,uA);
   }`,{uC1:{value:col3(c.col)},uC2:{value:col3('#ffffff')},uA:{value:0}});
   for(let j=0;j<nRays;j++){
    const th=(j/nRays)*Math.PI*2+(i*.4);
    const ph=(j%2===0?.35:-.35)+(Math.random()-.5)*.3;
    const dir=V3(Math.cos(th)*Math.cos(ph),Math.sin(ph)+.2,Math.sin(th)*Math.cos(ph)).normalize();
    const sh=new THREE.Mesh(GEO.shard,mSh);
    sh.position.copy(c.apex);sh.scale.set(.26,.7,.26);sh.visible=false;g.add(sh);
    shards.push({mesh:sh,dir,tgt:fs.length?B.wp(fs[(i+j)%fs.length],.8):ctr});
   }
   bursts.push({c,shell,mShell,ring,mRing,shards,mSh,t0:i*.055,fired:false});
  }

  await B.tw(780,p=>{
   for(const b of bursts){
    if(p<b.t0)continue;
    const lp=Math.min(1,(p-b.t0)/.52);
    if(!b.fired){
     b.fired=true;
     b.shards.forEach(sh=>sh.mesh.visible=true);
     B.pfx(b.c.apex,{n:big?20:14,col:b.c.col,col2:'#ffffff',sp:big?6.8:5.2,up:2.6,g:-3.2,drag:.9,life:680,size:.24});
     if(Math.random()<.55)B.flash(b.c.col,.22,120);
     B.shake(.12,90);
    }
    const maxR=big?2.5:1.95;
    b.shell.scale.setScalar(.2+Math.sin(lp*Math.PI*.85)*maxR);
    b.mShell.uniforms.uT.value=lp*5;
    b.mShell.uniforms.uA.value=Math.max(0,(1-lp)*1.15);
    b.ring.scale.setScalar(.2+lp*(maxR*1.45));
    b.mRing.uniforms.uA.value=Math.max(0,(1-lp)*.95);
    b.mSh.uniforms.uA.value=Math.max(0,(1-lp*.85));

    // Gerbes d'étincelles qui s'ouvrent puis pleuvent en arc vers les ennemis
    for(const sh of b.shards){
     const spread=b.c.apex.clone().addScaledVector(sh.dir,lp*3.4);
     spread.y-=lp*lp*3.2;
     const pos=lp<.45?spread:spread.lerp(sh.tgt,(lp-.45)/.55);
     sh.mesh.position.copy(pos);
     sh.mesh.lookAt(sh.tgt);sh.mesh.rotateX(Math.PI/2);
    }
   }
  },B.lin);

  // Phase 3 : Impact massif de la pluie pyrotechnique sur tous les ennemis !
  B.flash('#ffd166',.58,280);
  B.shake(big?.52:.38,380);
  doHit();
  fs.forEach((x,idx)=>{
   const wp=B.wp(x,.9);
   const col=pal[(idx*2)%pal.length];
   if(window.Vfx)Vfx.ring(V3(wp.x,.08,wp.z),col,big?3.6:2.7,520);
   B.pfx(wp,{n:big?24:16,col,col2:'#ffffff',sp:big?5.8:4.4,up:3.8,g:-4.2,drag:1.0,life:620,size:.23});
   B.hopU(x,big?1.55:1.15,480);
  });

  // Retour fluide au sol
  const curP=m.inner.position.clone();
  await B.tw(320,p=>{
   m.inner.position.set(curP.x*(1-p),curP.y*(1-p),curP.z*(1-p));
  },B.easeIn);
 }finally{
  doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);
 }
}

/* ============================================================================
   2. ASSAUT FURTIF OMBRE (Blink-Step Anime + Éclairs en Étoile + Méga X)
      Téléportations éclairs autour de la cible, 3 traînées croisées en étoile,
      double méga-entaille en X lumineux et explosion d'impact retardée.
   ============================================================================ */
async function assautFurtifOmbre(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m;
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.15):B.center(u).add(V3(0,1.15,0));
 const isVenom=/venin|venimeu|vert|poison/.test(normStr(ab.n))||(u.tpl&&u.tpl.el==='nature');
 const cMain=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||(isVenom?'#34d399':'#a855f7');
 const cSub=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||(isVenom?'#a7f3d0':'#f472b6');
 const restore=moodLight(cMain,.26,.24);
 const g=B.grp();
 let hitDone=false;
 const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,tgt);
  m.fly=1;

  // Posture de chasseur + disparition en fumée d'ombre
  B.pose(u,{b:.45,r:-1.0,l:-1.0},170);
  const startP=B.wp(u,.9);
  B.pfx(startP,{n:16,col:cMain,col2:'#111827',sp:3.6,up:1.6,g:-.5,drag:1.4,life:380,size:.24});
  if(window.Vfx)Vfx.ring(V3(startP.x,.08,startP.z),cMain,2.2,280);
  await B.wait(150);

  // Phase 1 : 3 Blink-Steps en étoile autour de la cible avec traînées / éclairs croisés
  const rStar=big?4.4:3.5;
  const starPairs=[
   [V3(tgt.x-rStar,tgt.y+.3,tgt.z-rStar*.55),V3(tgt.x+rStar,tgt.y+1.2,tgt.z+rStar*.55)],
   [V3(tgt.x+rStar*.85,tgt.y+2.2,tgt.z-rStar*.7),V3(tgt.x-rStar*.85,tgt.y+.1,tgt.z+rStar*.7)],
   [V3(tgt.x,tgt.y+3.0,tgt.z-rStar*.9),V3(tgt.x,tgt.y+.2,tgt.z+rStar*.9)]
  ];
  const blinkOffsets=[V3(-1.8,1.2,2.2),V3(1.9,2.1,2.6),V3(0,3.2,1.6)];
  const trails=[];

  for(let i=0;i<3;i++){
   const [pA,pB]=starPairs[i];
   const len=Math.max(2,pA.distanceTo(pB));
   const mTr=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*6.,vU.y*14.-uT*22.));
    float core=pow(sin(vU.x*3.14159),2.2);
    float jag=step(.28,n+.45*core);
    vec3 col=mix(uC1,vec3(1.),core*.78)*2.0+uC2*.4;
    gl_FragColor=vec4(col,clamp(core*jag*uA,0.,1.));
   }`,{uC1:{value:col3(cMain)},uC2:{value:col3(cSub)},uT:{value:0},uA:{value:1}});
   const cyl=new THREE.Mesh(GEO.cyl,mTr);
   cyl.position.copy(pA).lerp(pB,.5);
   cyl.lookAt(pB);cyl.rotateX(Math.PI/2);
   cyl.scale.set(big?.34:.25,len,big?.34:.25);
   g.add(cyl);

   // Halo d'apparition / disparition à chaque extrémité
   const mBk=mkSh(`uniform vec3 uC;uniform float uA;void main(){
    gl_FragColor=vec4(mix(uC,vec3(1.),.5)*1.8,uA);
   }`,{uC:{value:col3(cSub)},uA:{value:.9}});
   const r1=new THREE.Mesh(GEO.torus,mBk);r1.position.copy(pA);r1.lookAt(pB);r1.scale.setScalar(.85);g.add(r1);

   trails.push({cyl,mTr,r1,mBk,len});

   // Téléportation visuelle du dragon (blink-step local + flash + particule)
   m.inner.position.copy(blinkOffsets[i]);
   B.pfx(pA,{n:10,col:cMain,col2:cSub,sp:3.2,up:1.2,g:0,drag:1.4,life:280,size:.2});
   B.pfx(tgt,{n:12,col:'#ffffff',col2:cMain,sp:4.2,up:1.8,g:-1.2,drag:1.2,life:320,size:.21});
   B.shake(.14,110);
   fs.forEach(x=>B.hopU(x,.45,150));

   await B.tw(145,p=>{
    cyl.scale.set((big?.38:.28)*(1-p*.35),len*(.25+p*.75),(big?.38:.28)*(1-p*.35));
    mTr.uniforms.uT.value=p*5;
    r1.scale.setScalar(.85+p*1.1);
    mBk.uniforms.uA.value=(1-p)*.85;
   },B.easeOut);
  }

  // Phase 2 : Double Méga-Entaille en X lumineux façon anime !
  B.jaw(u,1);
  B.pose(u,{b:-.3,r:-1.25,l:-1.25},200);
  const slashG=B.grp();
  slashG.position.copy(tgt);
  slashG.lookAt(B.T3.camera.position);
  g.add(slashG);

  const mkSlashMat=()=>mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA,uP;void main(){
   vec2 q=vU*2.-1.;
   float along=smoothstep(-1.,-.2,q.x)*smoothstep(1.,.2,q.x);
   float reveal=smoothstep(uP*2.-1.2,uP*2.-.85,q.x);
   float w=.24*(1.-abs(q.x)*.75);
   float d=abs(q.y)/(w+.001);
   if(d>1.25)discard;
   float n=fbm(vU*8.+vec2(uT*6.,0.));
   float core=exp(-d*d*5.5);
   float glow=exp(-d*d*1.4)*(.65+n*.35);
   vec3 col=mix(uC1,uC2,glow)+vec3(1.)*core*1.35;
   float a=clamp((glow*.85+core)*along*(1.-reveal)*uA,0.,1.);
   gl_FragColor=vec4(col*1.85,a);
  }`,{uC1:{value:col3(cMain)},uC2:{value:col3(cSub)},uT:{value:0},uA:{value:1},uP:{value:0}});

  const mX1=mkSlashMat(),mX2=mkSlashMat();
  const sW=big?4.4:3.5,sH=big?1.75:1.4;
  const x1=new THREE.Mesh(GEO.plane,mX1);x1.rotation.z=Math.PI/4;x1.scale.set(sW,sH,1);slashG.add(x1);
  const x2=new THREE.Mesh(GEO.plane,mX2);x2.rotation.z=-Math.PI/4;x2.scale.set(sW,sH,1);slashG.add(x2);

  // Première branche du X
  B.flash(cSub,.28,110);
  await B.tw(170,p=>{
   mX1.uniforms.uP.value=p;mX1.uniforms.uT.value=p*4;
   slashG.lookAt(B.T3.camera.position);
   trails.forEach(tr=>{tr.mTr.uniforms.uA.value=Math.max(0,.65-p*.5)});
  },B.easeOut);

  // Seconde branche du X
  B.flash('#ffffff',.36,120);
  B.shake(.24,160);
  await B.tw(170,p=>{
   mX2.uniforms.uP.value=p;mX2.uniforms.uT.value=p*4;
   mX1.uniforms.uT.value=4+p*4;
   slashG.lookAt(B.T3.camera.position);
  },B.easeOut);

  // Freeze-frame électrique (130ms) avant la détonation !
  await B.tw(130,p=>{
   const pulse=1+Math.sin(p*28)*.09;
   x1.scale.set(sW*pulse,sH*pulse,1);
   x2.scale.set(sW*pulse,sH*pulse,1);
   mX1.uniforms.uT.value=8+p*5;mX2.uniforms.uT.value=4+p*5;
   slashG.lookAt(B.T3.camera.position);
  },B.lin);

  // Phase 3 : Explosion d'impact massive !
  const mBlast=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float n=fbm(vU*6.+vec2(uT*3.,-uT*2.5));
   vec3 col=mix(uC1,uC2,n)+vec3(1.)*pow(n,2.)*.9;
   gl_FragColor=vec4(col*2.0,uA);
  }`,{uC1:{value:col3(cMain)},uC2:{value:col3(cSub)},uT:{value:0},uA:{value:1}});
  const blast=new THREE.Mesh(GEO.sph,mBlast);blast.position.copy(tgt);blast.scale.setScalar(.2);g.add(blast);

  const mShk=mkSh(`uniform vec3 uC;uniform float uA;void main(){
   gl_FragColor=vec4(mix(uC,vec3(1.),.55)*1.9,uA);
  }`,{uC:{value:col3(cSub)},uA:{value:1}});
  const shk1=new THREE.Mesh(GEO.torus,mShk);shk1.position.copy(tgt);shk1.rotation.x=Math.PI/2;g.add(shk1);
  const shk2=new THREE.Mesh(GEO.torus,mShk);shk2.position.copy(tgt);shk2.lookAt(B.T3.camera.position);g.add(shk2);

  B.flash(cMain,.62,280);
  B.shake(big?.54:.40,360);
  doHit();
  fs.forEach(x=>{
   const wp=B.wp(x,.9);
   if(window.Vfx)Vfx.ring(V3(wp.x,.08,wp.z),cMain,big?3.6:2.8,480);
   B.pfx(wp,{n:big?24:16,col:cMain,col2:cSub,sp:big?6.2:4.8,up:3.2,g:-3.2,drag:1.0,life:580,size:.24});
   B.hopU(x,big?1.6:1.2,480);
  });

  const curP=m.inner.position.clone();
  await B.tw(380,p=>{
   const r=big?3.6:2.8;
   blast.scale.setScalar(.2+Math.sin(p*Math.PI*.8)*r);
   mBlast.uniforms.uT.value=p*5;mBlast.uniforms.uA.value=Math.max(0,(1-p)*1.1);
   shk1.scale.setScalar(.3+p*(r*1.5));shk2.scale.setScalar(.3+p*(r*1.35));
   mShk.uniforms.uA.value=Math.max(0,(1-p));
   mX1.uniforms.uA.value=Math.max(0,1-p*1.6);
   mX2.uniforms.uA.value=Math.max(0,1-p*1.6);
   m.inner.position.set(curP.x*(1-p),curP.y*(1-p),curP.z*(1-p));
  },B.easeOut);
 }finally{
  doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);
 }
}

/* ============================================================================
   3. MOUSSON ET RÉCIF (Rideau de pluie turquoise + Récifs lumineux + Bulles + Vague)
      S'adapte automatiquement en Vague de Soin (alliés) ou Lame d'Eau (ennemis).
   ============================================================================ */
async function moussonEtRecif(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m;
 const isHeal=(ab.t==='allies'||ab.t==='ally'||ab.t==='self');
 const targets=isHeal?(ab.t==='self'?[u]:B.allies(u)):(ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u));
 const ctr=isHeal?B.upos(u):(ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u));
 const cWater=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||(isHeal?'#2dd4bf':'#06b6d4');
 const cCoral=isHeal?'#6ee7b7':'#f472b6';
 const restore=moodLight('#22d3ee',.46,.42);
 const g=B.grp();
 let hitDone=false;
 const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  if(!isHeal)await B.faceTo(u,ctr);
  m.fly=1;
  const hSky=big?4.8:3.6;

  // Phase 1 : Rideau de pluie turquoise scintillant + dôme de mousson
  const rZone=big?5.2:4.1;
  const mRain=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float streak=pow(max(0.,sin(vU.x*64.+fbm(vU*6.)*4.)),6.);
   float fall=fract(vU.y*5.+uT*3.8+hash(vec2(floor(vU.x*48.),1.)));
   float drop=smoothstep(.0,.25,fall)*smoothstep(1.,.55,fall);
   float vFade=sin(vU.y*3.14159);
   vec3 col=mix(uC1,uC2,streak*.65)*1.65;
   gl_FragColor=vec4(col,clamp((streak*drop*.95+.18)*vFade*uA,0.,1.));
  }`,{uC1:{value:col3(cWater)},uC2:{value:col3('#e0f2fe')},uT:{value:0},uA:{value:0}});
  const rainCyl=new THREE.Mesh(GEO.cyl,mRain);
  rainCyl.position.set(ctr.x,4.4,ctr.z);
  rainCyl.scale.set(rZone,8.8,rZone);
  g.add(rainCyl);

  const mCloud=mkSh(`${GLSL_N}uniform vec3 uC;uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float n=fbm(q*3.5+vec2(uT*.7,-uT*.5));
   float a=smoothstep(1.,.15,r)*(.55+n*.45)*uA;
   gl_FragColor=vec4(mix(uC,vec3(1.),.4+n*.35)*1.4,clamp(a,0.,1.));
  }`,{uC:{value:col3(cWater)},uT:{value:0},uA:{value:0}});
  const cloud=new THREE.Mesh(GEO.plane,mCloud);
  cloud.rotation.x=-Math.PI/2;
  cloud.position.set(ctr.x,8.6,ctr.z);
  cloud.scale.setScalar(rZone*1.35);
  g.add(cloud);

  B.pose(u,{b:-.36,r:-1.15,l:-1.15},380);
  await B.tw(440,p=>{
   m.inner.position.y=hSky*p;
   mRain.uniforms.uT.value=p*3;mRain.uniforms.uA.value=p*.88;
   mCloud.uniforms.uT.value=p*2;mCloud.uniforms.uA.value=p*.75;
   if(Math.random()<.7){
    const a=Math.random()*6.28,rr=Math.random()*rZone;
    B.pfx(V3(ctr.x+Math.cos(a)*rr,7.2,ctr.z+Math.sin(a)*rr),{n:2,col:cWater,col2:'#ffffff',sp:.8,up:-5.5,g:-2,drag:.5,life:460,size:.15});
   }
  },B.easeOut);

  // Phase 2 : Jaillissement de récifs de corail / cristaux marins lumineux + bulles iridescentes
  const reefs=[];
  const nReefs=big?14:10;
  for(let i=0;i<nReefs;i++){
   const ang=(i/nReefs)*Math.PI*2+(Math.random()-.5)*.28;
   const dist=(i%2===0?rZone*.58:rZone*.88);
   const colR=i%3===0?cCoral:(i%3===1?cWater:'#38bdf8');
   const mRf=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vU*5.+vec2(0.,-uT*2.));
    float glow=smoothstep(.0,.85,vU.y);
    vec3 col=mix(uC1,uC2,glow*.7+n*.3)*1.65;
    gl_FragColor=vec4(col,clamp((.65+glow*.35)*uA,0.,1.));
   }`,{uC1:{value:col3(colR)},uC2:{value:col3('#e0f2fe')},uT:{value:0},uA:{value:0}});
   const sh=new THREE.Mesh(GEO.shard,mRf);
   const hMax=(big?2.4:1.85)+Math.random()*1.15;
   sh.position.set(ctr.x+Math.cos(ang)*dist,-.1,ctr.z+Math.sin(ang)*dist);
   sh.rotation.set((Math.random()-.5)*.38,Math.random()*6.28,(Math.random()-.5)*.38);
   sh.scale.set(.55+Math.random()*.35,.05,.55+Math.random()*.35);
   g.add(sh);
   reefs.push({mesh:sh,mRf,hMax,t0:(i/nReefs)*.35,ringed:false});
  }

  // Bulles iridescentes 3D
  const bubbles=[];
  const nBub=big?14:10;
  const mBub=mkSh(`uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;
   float rim=pow(clamp(length(q),0.,1.),1.6);
   vec3 irid=vec3(.5+.5*sin(uT*3.+vU.x*6.28),.6+.4*sin(uT*3.+vU.y*6.28+2.1),.8+.2*cos(uT*3.+4.2));
   gl_FragColor=vec4(mix(vec3(.75,.98,1.),irid,.65)*1.5,clamp((.22+rim*.78)*uA,0.,1.));
  }`,{uT:{value:0},uA:{value:0}});
  for(let i=0;i<nBub;i++){
   const b=new THREE.Mesh(GEO.sph,mBub);
   const a=Math.random()*6.28,rr=Math.random()*rZone*.85;
   const bx=ctr.x+Math.cos(a)*rr,bz=ctr.z+Math.sin(a)*rr;
   b.position.set(bx,.2+Math.random()*1.2,bz);
   b.scale.setScalar(.18+Math.random()*.28);
   g.add(b);
   bubbles.push({mesh:b,bx,bz,spd:2.2+Math.random()*2.0,ph:Math.random()*6.28});
  }

  B.jaw(u,1);
  await B.tw(520,p=>{
   mRain.uniforms.uT.value=3+p*4;
   mCloud.uniforms.uT.value=2+p*3;
   mBub.uniforms.uT.value=p*5;mBub.uniforms.uA.value=Math.sin(p*Math.PI)*.95+.2;
   for(const rf of reefs){
    if(p<rf.t0)continue;
    const lp=Math.min(1,(p-rf.t0)/.55);
    const e=1-(1-lp)*(1-lp);
    rf.mesh.scale.y=.05+e*rf.hMax;
    rf.mRf.uniforms.uT.value=p*4;rf.mRf.uniforms.uA.value=Math.min(1,lp*1.4);
    if(!rf.ringed){
     rf.ringed=true;
     if(window.Vfx&&Math.random()<.55)Vfx.ring(V3(rf.mesh.position.x,.08,rf.mesh.position.z),cWater,1.5,360);
    }
   }
   for(const b of bubbles){
    b.mesh.position.y+=.06*b.spd;
    b.mesh.position.x=b.bx+Math.sin(p*9+b.ph)*.35;
    b.mesh.position.z=b.bz+Math.cos(p*8+b.ph)*.35;
   }
  },B.lin);

  // Phase 3 : Vague de soin lumineuse OU Lame d'eau tranchante !
  const mWave=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float n=fbm(q*5.+vec2(uT*3.,-uT*2.5));
   float ring=smoothstep(.35,.82,r)*smoothstep(1.,.82,r);
   vec3 col=mix(uC1,uC2,ring+n*.35)*1.85;
   gl_FragColor=vec4(col,clamp((ring*.95+.2*n)*uA,0.,1.));
  }`,{uC1:{value:col3(cWater)},uC2:{value:col3('#ffffff')},uT:{value:0},uA:{value:1}});
  const waveDisk=new THREE.Mesh(GEO.plane,mWave);
  waveDisk.rotation.x=-Math.PI/2;
  waveDisk.position.set(ctr.x,.22,ctr.z);
  waveDisk.scale.setScalar(.4);
  g.add(waveDisk);

  const mCrest=mkSh(`uniform vec3 uC;uniform float uA;void main(){
   gl_FragColor=vec4(mix(uC,vec3(1.),.6)*1.9,uA);
  }`,{uC:{value:col3(cWater)},uA:{value:1}});
  const crest=new THREE.Mesh(GEO.torus,mCrest);
  crest.rotation.x=Math.PI/2;
  crest.position.set(ctr.x,.45,ctr.z);
  crest.scale.setScalar(.4);
  g.add(crest);

  B.flash(cWater,isHeal?.36:.52,260);
  if(!isHeal)B.shake(big?.44:.30,320);
  doHit();

  targets.forEach(x=>{
   const wp=B.wp(x,.9);
   if(window.Vfx)Vfx.ring(V3(wp.x,.08,wp.z),isHeal?'#6ee7b7':cWater,big?3.4:2.6,500);
   B.pfx(wp,{n:big?20:14,col:cWater,col2:isHeal?'#a7f3d0':'#ffffff',sp:isHeal?2.8:4.8,up:isHeal?3.8:2.8,g:isHeal?-1.0:-3.6,drag:1.1,life:580,size:.21});
   if(!isHeal)B.hopU(x,big?1.35:1.0,440);
  });

  // Expansion de la vague + retrait doux des récifs et retour au sol
  B.jaw(u,0);
  await B.tw(480,p=>{
   const sc=.4+p*(rZone*1.45);
   waveDisk.scale.setScalar(sc);
   crest.scale.setScalar(sc);
   crest.position.y=.45+(isHeal?p*2.6:Math.sin(p*Math.PI)*.9);
   mWave.uniforms.uT.value=p*5;mWave.uniforms.uA.value=Math.max(0,1-p);
   mCrest.uniforms.uA.value=Math.max(0,1-p);
   mRain.uniforms.uT.value=7+p*3;mRain.uniforms.uA.value=Math.max(0,(1-p)*.88);
   mCloud.uniforms.uA.value=Math.max(0,(1-p)*.75);
   mBub.uniforms.uA.value=Math.max(0,(1-p)*.8);
   for(const rf of reefs){
    rf.mesh.scale.y=Math.max(.02,rf.hMax*(1-p));
    rf.mRf.uniforms.uA.value=Math.max(0,1-p);
   }
   m.inner.position.y=hSky*(1-p);
  },B.easeOut);
 }finally{
  doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);
 }
}

/* ============================================================================
   LIGNES EXACTES À AJOUTER DANS pick() (cinematiques.js) :
   (À placer dans le bloc "1. Correspondances directes par NOM d'attaque",
    AVANT les règles génériques plus larges si besoin)

   if(/feu d'artifice|brasier commun|plume ardente|etincelle vive|crachat de braise/.test(nm))
    return (a,b,ap)=>feuxDartificeDraconique(a,b,ap,ab,big);

   if(/assassinat|embuscade|coup bas|entaille|taille|coup de surin|morsure venimeuse|morsure abyssale|morsure verte/.test(nm))
    return (a,b,ap)=>assautFurtifOmbre(a,b,ap,ab,big);

   if(/mousson|recif vivant|coup de recif|courant froid|coup de nageoire|lame d'eau/.test(nm))
    return (a,b,ap)=>moussonEtRecif(a,b,ap,ab,big);

   Et exposer dans window.Cine :
   feuxDartificeDraconique,assautFurtifOmbre,moussonEtRecif
   ============================================================================ */


 /* --- cine_lot_soutien.js --- */
/* ============================================================================
    LOT SOUTIEN — 1. TRÉSOR & PRINTEMPS
    (Envol gracieux + Cathédrale de piliers dorés/émeraude sur chaque allié
     + Spirale ascendante d'éclats d'or/pétales lumineux + Anneaux de bénédiction)
    ============================================================================ */
 async function tresorEtPrintemps(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,al=B.allies(u),list=al&&al.length?al:[u];
  const nm=normStr(ab&&ab.n);
  const isSpring=/printemps|soin|fleur|vital|regene/.test(nm);
  const cGold=(ab&&ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||(isSpring?'#58f29c':'#ffd85c');
  const cEmer=(ab&&ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||(isSpring?'#ffe27a':'#48f5a6');
  const restore=moodLight(isSpring?'#7affc2':'#ffe28a',.62,.54);
  const g=B.grp();
  let hitDone=false;
  const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

  try{
   m.fly=1;
   const uPos=B.upos(u),hSky=big?6.0:4.6;

   // Mandala céleste sous le lanceur + voûte lumineuse au-dessus de l'équipe
   const mMand=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
    float ang=atan(q.y,q.x);
    float ring1=smoothstep(.055,0.,abs(r-.82))+smoothstep(.045,0.,abs(r-.52));
    float petals=pow(abs(cos(ang*6.+uT*1.6)),3.)*smoothstep(1.,.18,r)*.7;
    float n=fbm(q*3.5+vec2(uT*.7,-uT*.6));
    vec3 c=mix(uC1,uC2,r*.65+n*.35)*1.55;
    float a=(ring1*.95+petals*.65+smoothstep(.38,0.,r)*.6)*uA;
    gl_FragColor=vec4(c,clamp(a,0.,1.));
   }`,{uC1:{value:col3(cGold)},uC2:{value:col3(cEmer)},uT:{value:0},uA:{value:0}});
   const mand=new THREE.Mesh(GEO.plane,mMand);
   mand.rotation.x=-Math.PI/2;
   mand.position.set(uPos.x,.08,uPos.z);
   mand.scale.setScalar(.5);
   g.add(mand);

   // Calcul du centre de l'équipe alliée pour la voûte cathédrale
   const teamC=V3(0,0,0);
   list.forEach(x=>teamC.add(B.upos(x)));
   teamC.multiplyScalar(1/list.length);

   const mCanopy=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
    float ang=atan(q.y,q.x);
    float rays=pow(max(0.,sin(ang*10.-uT*2.2)),3.)*.55;
    float n=fbm(q*3.+vec2(uT*.9,uT*.5));
    vec3 c=mix(uC1,mix(uC2,vec3(1.),.45),n*.6+rays*.4)*1.6;
    float a=smoothstep(1.,.12,r)*(.45+rays*.55+n*.25)*uA;
    gl_FragColor=vec4(c,clamp(a,0.,.95));
   }`,{uC1:{value:col3(cGold)},uC2:{value:col3(cEmer)},uT:{value:0},uA:{value:0}});
   const canopy=new THREE.Mesh(GEO.plane,mCanopy);
   canopy.rotation.x=Math.PI/2;
   canopy.position.set(teamC.x,10.2,teamC.z);
   canopy.scale.setScalar(.5);
   g.add(canopy);

   // Phase 1 : Envol gracieux + déploiement du mandala et de la voûte céleste
   B.pose(u,{b:-.36,r:-1.1,l:-1.1},400);
   B.jaw(u,.65);
   await B.tw(440,p=>{
    m.inner.position.y=hSky*p;
    mand.scale.setScalar(.5+p*(big?4.6:3.6));
    mand.rotation.z=p*2.4;
    mMand.uniforms.uT.value=p*3;mMand.uniforms.uA.value=p*.9;
    canopy.scale.setScalar(.5+p*(big?9.5:7.8));
    canopy.rotation.z=-p*1.4;
    mCanopy.uniforms.uT.value=p*3;mCanopy.uniforms.uA.value=p*.82;
    if(Math.random()<.55){
     B.pfx(B.wp(u,.9),{n:2,col:cGold,col2:cEmer,sp:2.4,up:3.8,g:-1.2,drag:1.4,life:540,size:.17});
    }
   },B.easeOut);

   // Phase 2 : Cathédrale de piliers de lumière dorée/émeraude sur CHAQUE allié
   const mPillar=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*6.+uT*1.6,vU.y*3.2-uT*3.8));
    float streaks=.45+.55*sin(vU.x*25.13+n*3.2-uT*5.5);
    float fade=smoothstep(0.,.14,vU.y)*smoothstep(1.,.12,vU.y);
    vec3 c=mix(uC1,mix(uC2,vec3(1.),.4),streaks*.6+n*.4)*1.55;
    gl_FragColor=vec4(c,clamp(fade*(.35+.65*streaks)*uA,0.,1.));
   }`,{uC1:{value:col3(cGold)},uC2:{value:col3(cEmer)},uT:{value:0},uA:{value:0}});

   const mCore=mkSh(`uniform vec3 uC;uniform float uA;void main(){
    float fade=smoothstep(0.,.12,vU.y)*smoothstep(1.,.08,vU.y);
    gl_FragColor=vec4(mix(uC,vec3(1.),.72)*1.8,fade*uA);
   }`,{uC:{value:col3(cGold)},uA:{value:0}});

   const mRing=mkSh(`uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float wave=.5+.5*sin(vU.x*18.84-uT*8.);
    vec3 c=mix(uC1,uC2,wave)*1.65;
    gl_FragColor=vec4(c,uA*(.55+.45*wave));
   }`,{uC1:{value:col3(cGold)},uC2:{value:col3(cEmer)},uT:{value:0},uA:{value:0}});

   const mPetal=mkSh(`uniform vec3 uC1,uC2;uniform float uA;void main(){
    vec3 c=mix(uC1,mix(uC2,vec3(1.),.5),vU.y)*1.75;
    gl_FragColor=vec4(c,uA);
   }`,{uC1:{value:col3(cGold)},uC2:{value:col3(cEmer)},uA:{value:0}});

   const pH=10.4,pR=big?1.42:1.14;
   const alliesFx=list.map((x,idx)=>{
    const pos=B.upos(x);
    const pil=new THREE.Mesh(GEO.cyl,mPillar);
    pil.position.set(pos.x,pH,pos.z);
    pil.scale.set(pR,.1,pR);
    g.add(pil);

    const core=new THREE.Mesh(GEO.cyl,mCore);
    core.position.set(pos.x,pH,pos.z);
    core.scale.set(pR*.38,.1,pR*.38);
    g.add(core);

    // Deux anneaux de bénédiction par allié (base + ascendant)
    const r1=new THREE.Mesh(GEO.torus,mRing);
    r1.rotation.x=Math.PI/2;
    r1.position.set(pos.x,.18,pos.z);
    r1.scale.setScalar(.3);
    g.add(r1);

    const r2=new THREE.Mesh(GEO.torus,mRing);
    r2.rotation.x=Math.PI/2;
    r2.position.set(pos.x,.25,pos.z);
    r2.scale.setScalar(.25);
    g.add(r2);

    // 6 éclats d'or / pétales lumineux en double spirale ascendante
    const shards=[];
    for(let i=0;i<6;i++){
     const sh=new THREE.Mesh(GEO.shard,mPetal);
     sh.scale.set(.52,.38,.14);
     sh.position.set(pos.x,.1,pos.z);
     g.add(sh);
     shards.push({mesh:sh,ang0:(i/6)*Math.PI*2+idx*.7,hOff:(i%3)*.32,rad:pR*(.72+(i%2)*.26)});
    }
    return {x,pos,pil,core,r1,r2,shards};
   });

   // Descente majestueuse de la cathédrale de lumière
   await B.tw(380,p=>{
    const h=Math.max(.1,pH*p);
    mPillar.uniforms.uT.value=p*2.5;mPillar.uniforms.uA.value=p*.88;
    mCore.uniforms.uA.value=p*.75;
    mRing.uniforms.uT.value=p*3;mRing.uniforms.uA.value=p*.95;
    mPetal.uniforms.uA.value=p*.9;
    mand.rotation.z=2.4+p*2.2;canopy.rotation.z=-1.4-p*1.4;
    mMand.uniforms.uT.value=3+p*2.5;mCanopy.uniforms.uT.value=3+p*2.5;
    alliesFx.forEach(f=>{
     f.pil.scale.set(pR*(.7+.3*p),h,pR*(.7+.3*p));
     f.pil.position.y=pH-h*.5;
     f.core.scale.set(pR*.36,h,pR*.36);
     f.core.position.y=pH-h*.5;
     f.r1.scale.setScalar(.3+p*(pR*1.12));
    });
   },B.easeOut);

   // Phase 3 : Spirale ascendante d'éclats d'or/pétales + Anneaux de bénédiction + Soin/Buff
   await B.tw(740,p=>{
    const fade=p<.72?1:Math.max(0,(1-p)/.28);
    mPillar.uniforms.uT.value=2.5+p*5.2;
    mPillar.uniforms.uA.value=(.88+.12*Math.sin(p*18))*fade;
    mCore.uniforms.uA.value=.75*fade;
    mRing.uniforms.uT.value=3+p*6;
    mRing.uniforms.uA.value=.95*fade;
    mPetal.uniforms.uA.value=.95*fade;
    mMand.uniforms.uT.value=5.5+p*4;mMand.uniforms.uA.value=.9*fade;
    mCanopy.uniforms.uT.value=5.5+p*4;mCanopy.uniforms.uA.value=.82*fade;
    mand.rotation.z=4.6+p*4.5;canopy.rotation.z=-2.8-p*3;

    alliesFx.forEach(f=>{
     const pulse=1+.1*Math.sin(p*16);
     f.pil.scale.set(pR*pulse,pH,pR*pulse);
     f.pil.rotation.y=p*2.8;
     f.r1.scale.setScalar(pR*(1.12+.28*Math.sin(p*Math.PI)));
     f.r1.rotation.z=p*5;
     // Anneau de bénédiction ascendant
     f.r2.position.y=.2+p*4.4;
     f.r2.scale.setScalar(pR*(.75+.65*Math.sin(p*Math.PI)));
     f.r2.rotation.z=-p*6;
     // Spirale ascendante d'éclats d'or / pétales lumineux
     f.shards.forEach(s=>{
      const sp=Math.min(1,Math.max(0,(p-s.hOff*.25)/.85));
      const ang=s.ang0+sp*7.8;
      const rad=s.rad*(1.05-.35*sp);
      s.mesh.position.set(f.pos.x+Math.cos(ang)*rad,.2+sp*5.4,f.pos.z+Math.sin(ang)*rad);
      s.mesh.rotation.set(.35*Math.sin(ang*2),ang,.45*Math.cos(ang));
     });
     if(Math.random()<.42){
      B.pfx(V3(f.pos.x+(Math.random()-.5)*1.5,.4+Math.random()*2.8,f.pos.z+(Math.random()-.5)*1.5),{
       n:2,col:cGold,col2:cEmer,sp:1.9,up:4.2,g:-1.5,drag:1.4,life:580,size:.17
      });
     }
    });

    if(p>.28&&!hitDone){
     doHit();
     B.flash(cGold);
     B.shake(big?260:170);
     list.forEach(x=>{
      const xp=B.upos(x);
      B.hopU(x,big?.56:.40,440);
      if(window.Vfx)Vfx.ring(xp,cGold,big?5.0:3.8,640);
      if(window.Vfx)Vfx.ring(xp,cEmer,big?3.6:2.8,480);
      B.pfx(B.wp(x,1.1),{n:big?14:9,col:cGold,col2:'#ffffff',sp:4.2,up:4.8,g:-1.2,drag:1.4,life:620,size:.19});
     });
    }
   },B.lin);

   B.jaw(u,0);
   B.pose(u,{b:0,r:0,l:0},260);
   await B.tw(300,p=>m.inner.position.y=hSky*(1-p),B.easeIn);
  }finally{
   doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g);
  }
 }

 /* ============================================================================
    LOT SOUTIEN — 2. COR DE GUERRE
    (Cabrage héroïque + 5 gigantesques ondes sonores concentriques dorées/rubis
     sur toute l'équipe + Colonnes d'aura de combat & étincelles de puissance)
    ============================================================================ */
 async function corDeGuerre(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,al=B.allies(u),list=al&&al.length?al:[u];
  const cGold=(ab&&ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ffba38';
  const cRuby=(ab&&ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#ff2848';
  const restore=moodLight('#ff6e30',.48,.42);
  const g=B.grp();
  let hitDone=false;
  const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

  try{
   m.fly=1;
   const uPos=B.upos(u),hRear=big?2.3:1.7;

   // Orbe acoustique dans la gueule pendant le cabrage
   const mCore=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vU*5.+vec2(uT*4.,-uT*3.));
    vec3 c=mix(uC1,mix(uC2,vec3(1.),.5),n)*1.85;
    gl_FragColor=vec4(c,uA);
   }`,{uC1:{value:col3(cGold)},uC2:{value:col3(cRuby)},uT:{value:0},uA:{value:0}});
   const core=new THREE.Mesh(GEO.sph,mCore);
   core.scale.setScalar(.15);
   g.add(core);

   // Phase 1 : Le lanceur se cabre et inspire la résonance du cor de guerre
   B.pose(u,{b:-.68,r:-1.25,l:-1.25},340);
   B.jaw(u,1);
   await B.tw(360,p=>{
    m.inner.position.y=hRear*p;
    const mp=B.mouthP(u);
    core.position.copy(mp);
    core.scale.setScalar(.15+p*(big?.95:.72));
    mCore.uniforms.uT.value=p*4;mCore.uniforms.uA.value=p*.95;
    if(Math.random()<.65){
     B.pfx(V3(mp.x+(Math.random()-.5)*2.4,mp.y+(Math.random()-.5)*1.8,mp.z+(Math.random()-.5)*2.4),{
      n:2,col:cGold,col2:cRuby,sp:3.2,up:2.0,g:-.5,drag:1.6,life:360,size:.17
     });
    }
   },B.easeOut);

   // Phase 2 : 5 gigantesques ondes sonores concentriques dorées/rubis + onde au sol
   const mRipple=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
    float w=pow(max(0.,sin(r*28.-uT*14.)),3.);
    float n=fbm(q*4.+vec2(uT*1.5,-uT*1.2));
    vec3 c=mix(uC1,uC2,w*.55+r*.45)*1.55;
    float a=smoothstep(1.,.15,r)*smoothstep(0.,.1,r)*(.25+w*.75+n*.18)*uA;
    gl_FragColor=vec4(c,clamp(a,0.,.95));
   }`,{uC1:{value:col3(cGold)},uC2:{value:col3(cRuby)},uT:{value:0},uA:{value:0}});
   const ripple=new THREE.Mesh(GEO.plane,mRipple);
   ripple.rotation.x=-Math.PI/2;
   ripple.position.set(uPos.x,.1,uPos.z);
   ripple.scale.setScalar(big?15.5:12.5);
   g.add(ripple);

   const waves=[];
   for(let i=0;i<5;i++){
    const isRuby=(i%2===1);
    const mW=mkSh(`uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
     float band=.5+.5*sin(vU.x*25.13-uT*10.);
     vec3 c=mix(uC1,mix(uC2,vec3(1.),.35),band)*1.75;
     gl_FragColor=vec4(c,uA*(.55+.45*band));
    }`,{uC1:{value:col3(isRuby?cRuby:cGold)},uC2:{value:col3(isRuby?cGold:cRuby)},uT:{value:0},uA:{value:0}});
    const tor=new THREE.Mesh(GEO.torus,mW);
    tor.rotation.x=Math.PI/2+(i-2)*.07;
    tor.rotation.y=(i%2?1:-1)*.08;
    tor.position.set(uPos.x,1.5+i*.12,uPos.z);
    tor.scale.setScalar(.2);
    g.add(tor);
    waves.push({mesh:tor,mat:mW,delay:i*.12,fired:false,col:isRuby?cRuby:cGold});
   }

   // Colonnes d'aura de combat + anneaux martiaux + éclats de puissance sur CHAQUE allié
   const mAura=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*7.-uT*2.2,vU.y*4.-uT*5.5));
    float flame=smoothstep(.22,.85,n+(.55-vU.y)*.45);
    float fade=smoothstep(0.,.14,vU.y)*smoothstep(1.,.12,vU.y);
    vec3 c=mix(uC2,mix(uC1,vec3(1.),.45),flame)*1.7;
    gl_FragColor=vec4(c,clamp(fade*(.32+.68*flame)*uA,0.,1.));
   }`,{uC1:{value:col3(cGold)},uC2:{value:col3(cRuby)},uT:{value:0},uA:{value:0}});

   const mCrest=mkSh(`uniform vec3 uC1,uC2;uniform float uA;void main(){
    vec3 c=mix(uC1,uC2,vU.y)*1.75;
    gl_FragColor=vec4(c,uA);
   }`,{uC1:{value:col3(cGold)},uC2:{value:col3(cRuby)},uA:{value:0}});

   const aH=big?5.6:4.4,aR=big?1.45:1.18;
   const auras=list.map((x,idx)=>{
    const pos=B.upos(x);
    const col=new THREE.Mesh(GEO.cyl,mAura);
    col.position.set(pos.x,.1,pos.z);
    col.scale.set(aR,.1,aR);
    g.add(col);

    const halo=new THREE.Mesh(GEO.torus,mCrest);
    halo.rotation.x=Math.PI/2;
    halo.position.set(pos.x,1.2,pos.z);
    halo.scale.setScalar(.2);
    g.add(halo);

    const sparks=[];
    for(let j=0;j<4;j++){
     const sp=new THREE.Mesh(GEO.shard,mCrest);
     sp.scale.set(.42,.75,.42);
     sp.position.set(pos.x,.1,pos.z);
     g.add(sp);
     sparks.push({mesh:sp,ang0:(j/4)*Math.PI*2+idx*.9});
    }
    return {x,pos,col,halo,sparks};
   });

   // Projection violente des 5 ondes + surgissement des colonnes d'aura de combat
   B.pose(u,{b:.22,r:-.3,l:-.3},220);
   await B.tw(940,p=>{
    const origin=B.mouthP(u);
    const fadeEnd=p<.76?1:Math.max(0,(1-p)/.24);

    // Core s'estompe au départ de la salve
    core.position.copy(origin);
    core.scale.setScalar(Math.max(.05,(big?.95:.72)*(1-Math.min(1,p*2.6))));
    mCore.uniforms.uT.value=4+p*6;
    mCore.uniforms.uA.value=Math.max(0,1-p*2.4);

    // Onde sonore au sol
    mRipple.uniforms.uT.value=p*5.5;
    mRipple.uniforms.uA.value=Math.sin(p*Math.PI)*.85;

    // 5 gigantesques ondes concentriques dorées/rubis
    waves.forEach(w=>{
     const wp=(p-w.delay)/.56;
     if(wp<=0||wp>=1){w.mat.uniforms.uA.value=0;return}
     if(!w.fired){
      w.fired=true;
      B.shake(big?340:220);
      if(window.Vfx)Vfx.ring(uPos,w.col,big?12:9.5,520);
     }
     const sc=.6+wp*(big?15.5:12.5);
     w.mesh.position.set(uPos.x,1.4+wp*.9,uPos.z);
     w.mesh.scale.set(sc,sc,1+wp*2.2);
     w.mat.uniforms.uT.value=wp*6;
     w.mat.uniforms.uA.value=Math.sin(wp*Math.PI)*.95;
    });

    // Colonnes d'aura de combat & étincelles sur chaque allié
    const ap2=Math.min(1,Math.max(0,(p-.18)/.26));
    mAura.uniforms.uT.value=p*7.5;
    mAura.uniforms.uA.value=ap2*fadeEnd*.92;
    mCrest.uniforms.uA.value=ap2*fadeEnd*.9;

    auras.forEach(a=>{
     const h=Math.max(.1,aH*ap2*(.92+.12*Math.sin(p*20)));
     a.col.scale.set(aR*(.85+.18*ap2),h,aR*(.85+.18*ap2));
     a.col.position.y=h*.5;
     a.col.rotation.y=p*4.2;

     a.halo.scale.setScalar(.2+ap2*(aR*1.08));
     a.halo.position.y=.9+Math.sin(p*10)*.35;
     a.halo.rotation.z=p*6;

     a.sparks.forEach((s,si)=>{
      const ang=s.ang0+p*9.5;
      const rad=aR*(.82+.18*Math.sin(p*14+si));
      s.mesh.position.set(a.pos.x+Math.cos(ang)*rad,.25+((p*2.6+si*.25)%1)*aH*.95,a.pos.z+Math.sin(ang)*rad);
      s.mesh.rotation.y=ang;
     });

     if(ap2>.35&&Math.random()<.55){
      B.pfx(V3(a.pos.x+(Math.random()-.5)*1.4,.3+Math.random()*2.2,a.pos.z+(Math.random()-.5)*1.4),{
       n:2,col:cGold,col2:cRuby,sp:3.2,up:5.8,g:-1.2,drag:1.2,life:520,size:.18
      });
     }
    });

    if(p>.32&&!hitDone){
     doHit();
     B.flash(cGold);
     B.shake(big?640:420);
     list.forEach(x=>{
      const xp=B.upos(x);
      B.hopU(x,big?.72:.52,440);
      if(window.Vfx)Vfx.ring(xp,cRuby,big?5.4:4.0,560);
      if(window.Vfx)Vfx.ring(xp,cGold,big?4.0:3.0,440);
      B.pfx(B.wp(x,1.2),{n:big?16:10,col:cGold,col2:cRuby,sp:5.4,up:5.6,g:2.2,drag:1.3,life:560,size:.20});
     });
    }
   },B.lin);

   B.jaw(u,0);
   B.pose(u,{b:0,r:0,l:0},240);
   await B.tw(260,p=>m.inner.position.y=hRear*(1-p),B.easeIn);
  }finally{
   doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g);
  }
 }

/* ============================================================================
   LIGNES EXACTES À AJOUTER DANS pick() :

  if(/tresor|printemps|releve|soin|benediction/.test(nm))
   return (a,b,ap)=>tresorEtPrintemps(a,b,ap,ab,big);

  if(/cor des tunnels|roulement|bouclier leve|battement|cri de guerre|cor de guerre/.test(nm))
   return (a,b,ap)=>corDeGuerre(a,b,ap,ab,big);
   ============================================================================ */


 /* === EXPANSION cine_exp_lumiere.js === */
/* Module d'extension Cinématiques — Lumière & Astres (7 chorégraphies 3D Three.js r128)
   Dépend des helpers de cinematiques.js : ensureGeo, GEO, GLSL_N, mkSh, moodLight, clean, col3, V3, B. */

 /* ============================================================================
    1. CONSTELLATION ASTRALE (7 étoiles dorées reliées + 7 faisceaux verticaux)
    ============================================================================ */
 async function constellationAstrale(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,ctr=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=B.foes(u),tgts=fs.length?fs:(t?[t]:[]);
  const cMain=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ffe27a';
  const restore=moodLight('#26367a',.25,.24),g=B.grp();
  let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
  try{
   await B.faceTo(u,ctr);m.fly=1;
   const hSky=big?6.4:5.2;
   const pts=[[-5.4,10.2,-2.2],[-2.6,11.6,-1.1],[0,10.8,-.4],[2.5,11.9,1.2],[5.1,10.6,2.1],[3.2,9.3,3.2],[-1.4,9.6,2.6]]
    .map(p=>V3(ctr.x+p[0],p[1]+(big?1.2:0),ctr.z+p[2]));
   const mStar=mkSh(`uniform vec3 uC;uniform float uT,uA;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
    float sp=exp(-abs(q.x)*9.)*exp(-abs(q.y)*2.5)+exp(-abs(q.y)*9.)*exp(-abs(q.x)*2.5);
    float core=pow(max(0.,1.-r),2.6);
    gl_FragColor=vec4(mix(uC,vec3(1.),.6)*(1.5+.35*sin(uT*9.)),clamp((core+sp*.85)*uA,0.,1.));
   }`,{uC:{value:col3(cMain)},uT:{value:0},uA:{value:0}});
   const mLine=mkSh('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.),.5)*1.8,uA);}',{uC:{value:col3(cMain)},uA:{value:0}});
   const stars=pts.map(p=>{const s=new THREE.Mesh(GEO.plane,mStar);s.position.copy(p);s.scale.setScalar(.1);g.add(s);return s});
   const lines=[];
   for(let i=0;i<pts.length-1;i++){
    const a=pts[i],b=pts[i+1],l=new THREE.Mesh(GEO.cyl,mLine);
    l.position.copy(a).lerp(b,.5);l.lookAt(b);l.rotateX(Math.PI/2);
    l.scale.set(.09,a.distanceTo(b),.09);g.add(l);lines.push(l);
   }
   B.pose(u,{b:-.4,r:-1.1,l:-1.1},380);
   await B.tw(560,p=>{
    m.inner.position.y=hSky*p;
    mStar.uniforms.uT.value=p*4;mStar.uniforms.uA.value=Math.min(1,p*1.5);
    mLine.uniforms.uA.value=Math.max(0,(p-.3)/.7)*.9;
    for(let i=0;i<stars.length;i++){
     const k=Math.max(0,Math.min(1,(p*1.6-i*.1)));
     stars[i].scale.setScalar(k*(big?2.4:1.9));stars[i].lookAt(B.T3.camera.position);
    }
   },B.easeOut);
   B.jaw(u,1);
   const mBeam=mkSh(`${GLSL_N}uniform vec3 uC;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*6.,vU.y*10.+uT*16.));
    float e=sin(vU.x*3.14159);
    gl_FragColor=vec4(mix(uC,vec3(1.),.55+n*.35)*1.9,clamp(e*(.55+n*.5)*uA,0.,1.));
   }`,{uC:{value:col3(cMain)},uT:{value:0},uA:{value:1}});
   const beams=[];
   for(let i=0;i<pts.length;i++){
    const fo=tgts.length?tgts[i%tgts.length]:null,dst=fo?B.wp(fo,.2):V3(pts[i].x,.2,pts[i].z);
    const len=pts[i].distanceTo(dst),bm=new THREE.Mesh(GEO.cyl,mBeam);
    bm.position.copy(pts[i]).lerp(dst,.5);bm.lookAt(dst);bm.rotateX(Math.PI/2);
    bm.scale.set(.01,len,.01);g.add(bm);beams.push({bm,dst});
   }
   B.flash(cMain);B.shake(big?960:720);
   beams.forEach(o=>{if(window.Vfx)Vfx.ring(o.dst,cMain,big?5.5:4.2,620);B.pfx(o.dst,{n:8,col:'#ffffff',col2:cMain,sp:6,up:5,g:8,drag:.9,life:520,size:.18})});
   await B.tw(680,p=>{
    const k=p<.2?p/.2:Math.max(0,1-(p-.2)/.8),w=(big?.72:.55)*k;
    mBeam.uniforms.uT.value=p*3;mBeam.uniforms.uA.value=k;
    mStar.uniforms.uT.value=4+p*5;mStar.uniforms.uA.value=k;mLine.uniforms.uA.value=k*.8;
    beams.forEach(o=>o.bm.scale.set(w,o.bm.scale.y,w));
    stars.forEach(s=>s.lookAt(B.T3.camera.position));
    if(p>.22&&!hitDone){doHit();tgts.forEach(x=>B.hopU(x,big?1.05:.8,460))}
   },B.lin);
   B.jaw(u,0);
   await B.tw(300,p=>m.inner.position.y=hSky*(1-p),B.easeIn);
  }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g)}
 }

 /* ============================================================================
    2. SUPERNOVA STELLAIRE (Compression blanche + nébuleuse multicolore + anneau)
    ============================================================================ */
 async function supernovaStellaire(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,ctr=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=B.foes(u),tgts=fs.length?fs:(t?[t]:[]);
  const restore=moodLight('#1c103b',.2,.18),g=B.grp();
  let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
  try{
   await B.faceTo(u,ctr);m.fly=1;
   const hSky=big?5.2:4.2,corePos=V3(ctr.x,3.2,ctr.z);
   const mCore=mkSh('uniform float uA,uT;void main(){float p=.85+.15*sin(uT*22.);gl_FragColor=vec4(vec3(1.,.98,1.)*2.4*p,uA);}',{uA:{value:1},uT:{value:0}});
   const star=new THREE.Mesh(GEO.sph,mCore);star.position.copy(corePos);star.scale.setScalar(.2);g.add(star);
   const mPulse=mkSh('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC*1.8,uA);}',{uC:{value:col3('#66e8ff')},uA:{value:.8}});
   const pRing=new THREE.Mesh(GEO.torus,mPulse);pRing.position.copy(corePos);pRing.rotation.x=Math.PI/2;g.add(pRing);
   B.pose(u,{b:-.35,r:-1.1,l:-1.1},320);B.jaw(u,1);
   await B.tw(580,p=>{
    m.inner.position.y=hSky*Math.min(1,p*1.4);
    const sc=p<.65?.3+p*3.1+Math.sin(p*42)*.14:Math.max(.08,2.3*(1-(p-.65)/.35));
    star.scale.setScalar(sc);pRing.scale.setScalar(Math.max(.15,5.5*(1-p)));pRing.rotation.z=p*10;
    mCore.uniforms.uT.value=p*5;
    if(Math.random()<.75){
     const a=Math.random()*6.28,r=4.2*(1-p*.7);
     B.pfx(corePos.clone().add(V3(Math.cos(a)*r,(Math.random()-.5)*2.5,Math.sin(a)*r)),{n:1,col:'#ffffff',col2:'#55ddff',sp:1.5,up:0,g:0,drag:1.3,life:260,size:.17});
    }
   },B.easeInOut);
   // Explosion Supernova : nébuleuse multicolore + anneau d'étoiles
   const mNeb=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
    float n1=fbm(vU*5.+vec2(uT*1.6,-uT*1.2)),n2=fbm(vU*8.-vec2(uT*2.,uT*1.4));
    vec3 c=mix(vec3(.25,.92,1.),vec3(1.,.22,.82),n1);c=mix(c,vec3(1.,.86,.3),n2*.7);
    gl_FragColor=vec4(c*1.85,clamp((.45+n1*.55)*uA,0.,1.));
   }`,{uT:{value:0},uA:{value:1}});
   const neb=new THREE.Mesh(GEO.sph,mNeb);neb.position.copy(corePos);neb.scale.setScalar(.4);g.add(neb);
   const ringG=B.grp();ringG.position.copy(corePos);ringG.rotation.set(.42,0,.22);g.add(ringG);
   const eq=new THREE.Mesh(GEO.torus,mPulse);eq.rotation.x=Math.PI/2;ringG.add(eq);
   const mMini=mkSh('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC*2.1,uA);}',{uC:{value:col3('#ffe466')},uA:{value:1}});
   const minis=[];
   for(let i=0;i<12;i++){
    const a=i/12*6.28,ms=new THREE.Mesh(GEO.sph,mMini);
    ms.position.set(Math.cos(a),0,Math.sin(a));ms.scale.setScalar(.22);ringG.add(ms);minis.push({ms,a});
   }
   B.flash('#ffffff');B.shake(big?1150:880);
   if(window.Vfx){Vfx.ring(ctr,'#ffffff',big?15:11,820);Vfx.ring(ctr,'#ff44cc',big?11:8,680)}
   B.pfx(corePos,{n:42,col:'#ffffff',col2:'#ff44cc',sp:14,up:4,g:6,drag:.88,life:720,size:.24});
   await B.tw(720,p=>{
    const k=Math.max(0,1-p),rad=1+p*(big?9.5:7.5);
    neb.scale.setScalar(rad);neb.rotation.y=p*2.6;
    star.scale.setScalar(Math.max(.01,(1-p*2.2)*2.4));
    mNeb.uniforms.uT.value=p*3.5;mNeb.uniforms.uA.value=k*.92;
    mPulse.uniforms.uA.value=k;mMini.uniforms.uA.value=k;mCore.uniforms.uA.value=Math.max(0,1-p*2);
    eq.scale.setScalar(rad*1.25);ringG.rotation.y=p*5;
    minis.forEach(o=>{const r=rad*1.25;o.ms.position.set(Math.cos(o.a)*r,0,Math.sin(o.a)*r);o.ms.scale.setScalar(.26*k+.05)});
    if(p>.14&&!hitDone){doHit();tgts.forEach(x=>B.hopU(x,big?1.25:.95,520))}
   },B.easeOut);
   B.jaw(u,0);
   await B.tw(300,p=>m.inner.position.y=hSky*(1-p),B.easeIn);
  }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g)}
 }

 /* ============================================================================
    3. CHARIOT D'AURORE (Rideaux boréaux émeraude/or/magenta + arc + comètes)
    ============================================================================ */
 async function chariotAurore(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,ctr=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),u0=B.upos(u),fs=B.foes(u),tgts=fs.length?fs:(t?[t]:[]);
  const restore=moodLight('#124438',.28,.26),g=B.grp();
  let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
  try{
   await B.faceTo(u,ctr);m.fly=1;
   const mAur=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
    float w=sin(vU.x*9.+uT*2.8+fbm(vec2(vU.x*4.,uT*.8))*3.)*.5+.5;
    float v=smoothstep(0.,.25,vU.y)*smoothstep(1.,.18,vU.y);
    vec3 c=mix(vec3(.12,1.,.62),vec3(1.,.84,.32),smoothstep(.2,.6,vU.y));
    c=mix(c,vec3(1.,.22,.78),smoothstep(.55,.95,vU.y));
    gl_FragColor=vec4(c*(1.35+w*.75),clamp(v*(.38+w*.62)*uA,0.,1.));
   }`,{uT:{value:0},uA:{value:0}});
   const curtains=[];
   for(let i=0;i<3;i++){
    const c=new THREE.Mesh(GEO.plane,mAur);
    c.position.set(ctr.x+(i-1)*2.2,9.2+i*.8,ctr.z-4.5+i*3.2);
    c.scale.set(big?10:8.2,big?4.4:3.6,1);c.rotation.y=(i-1)*.28;
    g.add(c);curtains.push(c);
   }
   B.pose(u,{b:-.35,r:-1.2,l:-1.2},300);
   await B.tw(440,p=>{
    mAur.uniforms.uT.value=p*3;mAur.uniforms.uA.value=p*.9;
    m.inner.position.y=p*3.5;
   },B.easeOut);
   // Le dragon traverse l'arène en arc lumineux + pluie de comètes boréales
   const dx=ctr.x-u0.x,dz=ctr.z-u0.z;
   const mCom=mkSh('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.),.45)*1.9,uA);}',{uC:{value:col3('#33ffaa')},uA:{value:1}});
   const comets=[];
   const cols=['#22ff99','#ffd855','#ff33bb'];
   for(let i=0;i<9;i++){
    const fo=tgts.length?tgts[i%tgts.length]:null,dst=fo?B.wp(fo,.3):V3(ctr.x+(Math.random()-.5)*6,.3,ctr.z+(Math.random()-.5)*4);
    const src=V3(dst.x-dx*.4+(Math.random()-.5)*3,11+Math.random()*2,dst.z-2+Math.random()*4);
    const cg=B.grp(),hd=new THREE.Mesh(GEO.sph,mCom),tl=new THREE.Mesh(GEO.cone,mCom);
    hd.scale.setScalar(.32);tl.scale.set(.26,2.1,.26);tl.position.y=1.1;cg.add(hd,tl);
    cg.position.copy(src);cg.lookAt(dst);cg.rotateX(-Math.PI/2);g.add(cg);
    comets.push({cg,src,dst,d:i*.06,hit:false,col:cols[i%3]});
   }
   B.jaw(u,1);B.flash('#33ffaa');B.shake(big?900:680);
   await B.tw(780,p=>{
    const arc=Math.sin(p*Math.PI);
    m.inner.position.set(dx*1.15*arc,3.5+arc*(big?5.2:4.0),dz*1.15*arc);
    mAur.uniforms.uT.value=3+p*5;mAur.uniforms.uA.value=(1-Math.max(0,(p-.65)/.35))*.9;
    if(Math.random()<.85)B.pfx(B.wp(u,.8),{n:2,col:cols[Math.floor(Math.random()*3)],col2:'#ffffff',sp:3.2,up:1.2,g:1,drag:1.1,life:420,size:.21});
    comets.forEach(c=>{
     const k=Math.max(0,Math.min(1,(p-c.d)/.45));
     c.cg.position.lerpVectors(c.src,c.dst,k);c.cg.visible=k>0&&k<1;
     if(k>=1&&!c.hit){
      c.hit=true;
      if(window.Vfx)Vfx.ring(c.dst,c.col,big?5.5:4.2,520);
      B.pfx(c.dst,{n:9,col:c.col,col2:'#ffffff',sp:6.5,up:4,g:8,drag:.9,life:480,size:.19});
     }
    });
    if(p>.45&&!hitDone){doHit();tgts.forEach(x=>B.hopU(x,big?1.1:.85,480))}
   },B.lin);
   B.jaw(u,0);
   await B.tw(280,p=>{m.inner.position.y=3.5*(1-p);m.inner.position.x*=(1-p);m.inner.position.z*=(1-p)},B.easeIn);
  }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g)}
 }

 /* ============================================================================
    4. CATHÉDRALE DES ANGES (Ailes/arches de vitrail prismatique + colonnes)
    ============================================================================ */
 async function cathedraleAnges(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,ctr=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),uPos=B.upos(u),fs=B.foes(u),tgts=fs.length?fs:(t?[t]:[]);
  const restore=moodLight('#ffe2a8',.34,.28),g=B.grp();
  let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
  try{
   await B.faceTo(u,ctr);m.fly=1;
   const hSky=big?5.8:4.6;
   const mGlass=mkSh(`uniform float uT,uA;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
    float ang=atan(q.y,q.x),sec=floor((ang+3.14159)*3.82),ring=floor(r*6.);
    float lead=step(.06,abs(fract((ang+3.14159)*3.82)-.5))*step(.08,abs(fract(r*6.)-.5));
    vec3 prism=.55+.45*cos(vec3(0.,2.1,4.2)+sec*.7+ring*.9+uT*2.);
    float arch=smoothstep(1.,.25,r)*(.45+.55*lead);
    gl_FragColor=vec4(mix(prism,vec3(1.,.96,.82),.4)*1.75,clamp(arch*uA,0.,1.));
   }`,{uT:{value:0},uA:{value:0}});
   const arch=new THREE.Mesh(GEO.plane,mGlass);arch.position.set(uPos.x,hSky+1.2,uPos.z);arch.lookAt(ctr.x,hSky+1.2,ctr.z);g.add(arch);
   const wingL=new THREE.Mesh(GEO.plane,mGlass),wingR=new THREE.Mesh(GEO.plane,mGlass);
   wingL.position.copy(arch.position);wingR.position.copy(arch.position);g.add(wingL,wingR);
   B.pose(u,{b:-.45,r:-1.3,l:-1.3},380);
   await B.tw(520,p=>{
    m.inner.position.y=hSky*p;
    mGlass.uniforms.uT.value=p*2.5;mGlass.uniforms.uA.value=p*.92;
    const sc=1+p*(big?4.8:3.8);
    arch.scale.set(sc,sc*1.15,1);
    wingL.scale.set(sc*1.1,sc*.65,1);wingR.scale.set(sc*1.1,sc*.65,1);
    wingL.position.set(uPos.x-2.4*p,hSky+1.5,uPos.z-2.6*p);wingL.rotation.set(0,.55,.35);
    wingR.position.set(uPos.x-2.4*p,hSky+1.5,uPos.z+2.6*p);wingR.rotation.set(0,-.55,-.35);
   },B.easeOut);
   // Colonnes de lumière céleste en cascade sur les ennemis
   B.jaw(u,1);
   const mPil=mkSh(`uniform float uT,uA;void main(){
    float e=sin(vU.x*3.14159),st=.65+.35*sin(vU.x*24.+uT*5.);
    vec3 c=mix(vec3(1.,.92,.58),vec3(.75,.95,1.),vU.y);
    gl_FragColor=vec4(mix(c,vec3(1.),.45)*1.85,clamp(e*st*uA,0.,1.));
   }`,{uT:{value:0},uA:{value:1}});
   const mHalo=mkSh('uniform float uA;void main(){gl_FragColor=vec4(1.,.94,.62,uA);}',{uA:{value:1}});
   const pils=[];const cnt=Math.max(3,tgts.length);
   for(let i=0;i<cnt;i++){
    const fo=tgts.length?tgts[i%tgts.length]:null,p0=fo?B.wp(fo,0):V3(ctr.x+(i-1)*2.4,0,ctr.z+(i%2-.5)*2);
    const pg=B.grp(),cy=new THREE.Mesh(GEO.cyl,mPil),hl=new THREE.Mesh(GEO.torus,mHalo);
    cy.scale.set(big?1.45:1.15,13,big?1.45:1.15);cy.position.y=6.5;
    hl.rotation.x=Math.PI/2;hl.position.y=11.5;hl.scale.setScalar(big?1.9:1.5);
    pg.position.copy(p0);pg.scale.set(.01,1,.01);pg.add(cy,hl);g.add(pg);
    pils.push({pg,p0,d:i*.1,hit:false});
   }
   B.flash('#fff4cc');B.shake(big?920:700);
   await B.tw(740,p=>{
    mGlass.uniforms.uT.value=2.5+p*3;mGlass.uniforms.uA.value=Math.max(0,1-p)*.9;
    mPil.uniforms.uT.value=p*5;
    pils.forEach(o=>{
     const k=Math.max(0,Math.min(1,(p-o.d)/.55));
     const w=k<.3?k/.3:Math.max(0,1-(k-.3)/.7);
     o.pg.scale.set(Math.max(.01,w),1,Math.max(.01,w));
     if(k>.15&&!o.hit){
      o.hit=true;
      if(window.Vfx)Vfx.ring(o.p0,'#ffe066',big?6.2:4.8,620);
      B.pfx(o.p0.clone().add(V3(0,.8,0)),{n:10,col:'#ffffff',col2:'#ffe066',sp:6,up:6,g:4,drag:1.1,life:560,size:.2});
     }
    });
    if(p>.28&&!hitDone){doHit();tgts.forEach(x=>B.hopU(x,big?1.05:.8,460))}
   },B.lin);
   B.jaw(u,0);
   await B.tw(300,p=>m.inner.position.y=hSky*(1-p),B.easeIn);
  }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g)}
 }

 /* ============================================================================
    5. MIROIR PRISMATIQUE (5 miroirs flottants + laser arc-en-ciel en zigzag)
    ============================================================================ */
 async function miroirPrismatique(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,ctr=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=B.foes(u),tgts=fs.length?fs:(t?[t]:[]);
  const restore=moodLight('#1f3b5c',.32,.3),g=B.grp();
  let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
  try{
   await B.faceTo(u,ctr);m.fly=1;
   const hSky=big?4.4:3.6,rad=big?5.4:4.5;
   const mMir=mkSh(`uniform float uT,uA;void main(){
    vec2 q=abs(vU*2.-1.);float d=q.x+q.y;if(d>1.)discard;
    float rim=smoothstep(.82,1.,d),sh=.5+.5*sin((vU.x+vU.y)*14.-uT*7.);
    vec3 c=mix(vec3(.55,.92,1.),.5+.5*cos(vec3(0.,2.1,4.2)+vU.x*6.+uT*3.),.55);
    gl_FragColor=vec4(mix(c,vec3(1.),rim*.85+sh*.25)*1.7,clamp((.45+rim*.55)*uA,0.,1.));
   }`,{uT:{value:0},uA:{value:0}});
   const mirs=[],mPos=[];
   for(let i=0;i<5;i++){
    const a=i/5*6.28+.3,p=V3(ctr.x+Math.cos(a)*rad,2.4+(i%2)*1.3,ctr.z+Math.sin(a)*rad);
    const ms=new THREE.Mesh(GEO.plane,mMir);ms.position.copy(p);ms.lookAt(ctr.x,2.2,ctr.z);ms.scale.setScalar(.05);
    g.add(ms);mirs.push(ms);mPos.push(p);
   }
   B.pose(u,{b:-.3,r:-1,l:-1},280);
   await B.tw(440,p=>{
    m.inner.position.y=hSky*p;mMir.uniforms.uT.value=p*3;mMir.uniforms.uA.value=p;
    mirs.forEach(ms=>ms.scale.set(p*1.6,p*2.3,1));
   },B.easeOut);
   // Construction du parcours zigzag : bouche -> miroir -> ennemi -> miroir -> ennemi...
   B.jaw(u,1);
   const path=[B.mouthP(u)];
   for(let i=0;i<5;i++){
    path.push(mPos[i]);
    const fo=tgts.length?tgts[i%tgts.length]:null;
    path.push(fo?B.wp(fo,1.2):ctr.clone().add(V3(0,1.2,0)));
   }
   path.push(mPos[0]);
   const mLas=mkSh(`uniform float uT,uA;void main(){
    vec3 rb=.55+.45*cos(vec3(0.,2.1,4.2)+vU.y*10.-uT*18.);
    float core=pow(sin(vU.x*3.14159),.6);
    gl_FragColor=vec4(mix(rb,vec3(1.),.45)*2.1,clamp(core*uA,0.,1.));
   }`,{uT:{value:0},uA:{value:1}});
   const segs=[];
   for(let i=0;i<path.length-1;i++){
    const a=path[i],b=path[i+1],bm=new THREE.Mesh(GEO.cyl,mLas);
    bm.position.copy(a).lerp(b,.5);bm.lookAt(b);bm.rotateX(Math.PI/2);
    bm.scale.set(.01,Math.max(.5,a.distanceTo(b)),.01);bm.visible=false;g.add(bm);
    segs.push({bm,b,t0:i/(path.length-1)*.52,fired:false});
   }
   B.flash('#88f5ff');B.shake(big?880:660);
   await B.tw(740,p=>{
    mMir.uniforms.uT.value=3+p*6;mLas.uniforms.uT.value=p*4;
    const fade=p<.65?1:Math.max(0,1-(p-.65)/.35);
    mMir.uniforms.uA.value=fade;mLas.uniforms.uA.value=fade;
    segs.forEach(s=>{
     if(p>=s.t0){
      s.bm.visible=true;
      const w=(big?.42:.32)*fade;s.bm.scale.set(w,s.bm.scale.y,w);
      if(!s.fired){
       s.fired=true;
       if(window.Vfx)Vfx.ring(s.b,'#66f0ff',3.8,360);
       B.pfx(s.b,{n:7,col:'#ffffff',col2:'#ff66ee',sp:7.5,up:2.5,g:4,drag:1,life:360,size:.17});
      }
     }
    });
    if(p>.35&&!hitDone){doHit();tgts.forEach(x=>B.hopU(x,big?1.0:.78,440))}
   },B.lin);
   B.jaw(u,0);
   await B.tw(280,p=>m.inner.position.y=hSky*(1-p),B.easeIn);
  }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g)}
 }

 /* ============================================================================
    6. PLUIE DE COMÈTES D'OR (Voûte céleste dorée + 14 comètes en spirale)
    ============================================================================ */
 async function pluieDeCometesOr(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,ctr=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=B.foes(u),tgts=fs.length?fs:(t?[t]:[]);
  const restore=moodLight('#3d2b0c',.28,.26),g=B.grp();
  let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
  try{
   await B.faceTo(u,ctr);m.fly=1;
   const hSky=big?6.2:5.0;
   const mVault=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
    float a=atan(q.y,q.x),sw=fbm(vec2(r*5.-uT*.9,a*2.+uT*1.4));
    float ring=smoothstep(.98,.85,r)*smoothstep(.68,.84,r);
    vec3 c=mix(vec3(1.,.72,.18),vec3(1.,.97,.78),sw*.7+ring);
    gl_FragColor=vec4(c*1.75,clamp((smoothstep(1.,.15,r)*(.35+sw*.55)+ring*.7)*uA,0.,1.));
   }`,{uT:{value:0},uA:{value:0}});
   const vault=new THREE.Mesh(GEO.plane,mVault);
   vault.position.set(ctr.x,12.2,ctr.z);vault.rotation.x=Math.PI/2;vault.scale.setScalar(.5);g.add(vault);
   B.pose(u,{b:-.4,r:-1.2,l:-1.2},340);
   await B.tw(460,p=>{
    m.inner.position.y=hSky*p;
    vault.scale.setScalar(.5+p*(big?9.5:7.6));vault.rotation.z=p*2.5;
    mVault.uniforms.uT.value=p*3;mVault.uniforms.uA.value=p*.95;
   },B.easeOut);
   // 14 comètes d'or plongeant en spirale
   B.jaw(u,1);
   const mGold=mkSh('uniform float uA;void main(){gl_FragColor=vec4(1.,.86,.35,uA)*1.95;}',{uA:{value:1}});
   const mTail=mkSh('uniform float uA;void main(){gl_FragColor=vec4(mix(vec3(1.,.62,.12),vec3(1.,.98,.82),vU.y)*1.7,(1.-vU.y)*uA);}',{uA:{value:.88}});
   const comets=[];
   for(let i=0;i<14;i++){
    const fo=tgts.length?tgts[i%tgts.length]:null,dst=fo?B.wp(fo,.25):V3(ctr.x+(Math.random()-.5)*6,.25,ctr.z+(Math.random()-.5)*4);
    const cg=B.grp(),hd=new THREE.Mesh(GEO.sph,mGold),tl=new THREE.Mesh(GEO.cone,mTail);
    hd.scale.setScalar(.28);tl.scale.set(.24,2.3,.24);tl.position.y=1.15;cg.add(hd,tl);cg.visible=false;g.add(cg);
    comets.push({cg,dst,ang:i*.72,rad:5.5+i*.25,d:i*.038,hit:false});
   }
   B.flash('#ffd855');B.shake(big?960:740);
   await B.tw(860,p=>{
    vault.rotation.z=2.5+p*5;mVault.uniforms.uT.value=3+p*4;
    mVault.uniforms.uA.value=Math.max(0,1-Math.max(0,(p-.65)/.35))*.95;
    comets.forEach(c=>{
     const k=Math.max(0,Math.min(1,(p-c.d)/.42));
     if(k<=0||k>=1){
      c.cg.visible=false;
      if(k>=1&&!c.hit){
       c.hit=true;
       if(window.Vfx)Vfx.ring(c.dst,'#ffd24c',big?5.2:4.0,520);
       B.pfx(c.dst,{n:8,col:'#fff8cc',col2:'#ff9922',sp:7,up:4.5,g:9,drag:.9,life:480,size:.19});
      }
      return;
     }
     c.cg.visible=true;
     const r=c.rad*(1-k),a=c.ang+k*3.8,y=12.2*(1-k)+c.dst.y*k;
     const np=V3(c.dst.x+Math.cos(a)*r,y,c.dst.z+Math.sin(a)*r);
     c.cg.lookAt(np);c.cg.rotateX(-Math.PI/2);c.cg.position.copy(np);
     if(Math.random()<.35)B.pfx(np,{n:1,col:'#fff8cc',col2:'#ffd24c',sp:1.2,up:.4,g:1,drag:1.2,life:280,size:.14});
    });
    if(p>.32&&!hitDone){doHit();tgts.forEach(x=>B.hopU(x,big?1.1:.85,480))}
   },B.lin);
   B.jaw(u,0);
   await B.tw(300,p=>m.inner.position.y=hSky*(1-p),B.easeIn);
  }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g)}
 }

 /* ============================================================================
    7. ÉCLIPSE SOLAIRE INVERSION (Anneau de diamant + 10 lances du sol)
    ============================================================================ */
 async function eclipseSolaireInversion(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,ctr=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=B.foes(u),tgts=fs.length?fs:(t?[t]:[]);
  const restore=moodLight('#140c04',.16,.15),g=B.grp();
  let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
  try{
   await B.faceTo(u,ctr);m.fly=1;
   const hSky=big?5.4:4.4,eclPos=V3(ctr.x,10.2,ctr.z-1.2);
   // Disque d'éclipse noir + couronne + anneau de diamant radial
   const mEcl=mkSh(`uniform float uT,uA;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
    float ring=exp(-abs(r-.44)*22.);
    vec2 dp=q-vec2(.31,.31);float dr=length(dp);
    float flare=exp(-dr*6.5)+exp(-abs(dp.x)*18.)*exp(-abs(dp.y)*3.)*.85+exp(-abs(dp.y)*18.)*exp(-abs(dp.x)*3.)*.85;
    vec3 c=mix(vec3(1.,.55,.1),vec3(1.,.98,.88),clamp(ring+flare,0.,1.))*2.1;
    gl_FragColor=vec4(c,clamp((ring*1.1+flare*(.8+.2*sin(uT*16.)))*uA,0.,1.));
   }`,{uT:{value:0},uA:{value:0}});
   const mBlk=mkSh('uniform float uA;void main(){vec2 q=vU*2.-1.;if(length(q)>.43)discard;gl_FragColor=vec4(.02,.01,.03,uA);}',{uA:{value:0}},true,true);
   const ecl=new THREE.Mesh(GEO.plane,mEcl),blk=new THREE.Mesh(GEO.plane,mBlk);
   ecl.position.copy(eclPos);blk.position.copy(eclPos);g.add(blk,ecl);
   B.pose(u,{b:-.4,r:-1.2,l:-1.2},360);
   await B.tw(500,p=>{
    m.inner.position.y=hSky*p;
    const sc=1.5+p*(big?6.8:5.4);
    ecl.scale.setScalar(sc);blk.scale.setScalar(sc);
    ecl.lookAt(B.T3.camera.position);blk.lookAt(B.T3.camera.position);
    mEcl.uniforms.uT.value=p*4;mEcl.uniforms.uA.value=p;mBlk.uniforms.uA.value=Math.min(.96,p*1.2);
   },B.easeOut);
   // Flash radial + 10 lances de lumière jaillissant du sol sous les ennemis !
   B.jaw(u,1);
   const mLan=mkSh('uniform float uA;void main(){vec3 c=mix(vec3(1.,.78,.28),vec3(1.),vU.y);gl_FragColor=vec4(c*2.1,uA);}',{uA:{value:1}});
   const lances=[];
   for(let i=0;i<10;i++){
    const fo=tgts.length?tgts[i%tgts.length]:null;
    const p0=fo?B.wp(fo,0).add(V3((Math.random()-.5)*1.4,0,(Math.random()-.5)*1.4)):V3(ctr.x+(Math.random()-.5)*6,0,ctr.z+(Math.random()-.5)*4);
    const sp=new THREE.Mesh(GEO.shard,mLan);
    sp.position.set(p0.x,-2.2,p0.z);sp.rotation.set((Math.random()-.5)*.22,Math.random()*6.28,(Math.random()-.5)*.22);
    sp.scale.set(big?1.35:1.05,big?4.6:3.6,big?1.35:1.05);g.add(sp);
    lances.push({sp,p0,d:i*.035,hit:false});
   }
   B.flash('#fff8d6');B.shake(big?1100:820);
   if(window.Vfx){Vfx.ring(ctr,'#fff4c2',big?14:10,760);Vfx.ring(ctr,'#ff8811',big?10:7,580)}
   await B.tw(740,p=>{
    const fade=p<.55?1:Math.max(0,1-(p-.55)/.45);
    mEcl.uniforms.uT.value=4+p*5;mEcl.uniforms.uA.value=fade;mBlk.uniforms.uA.value=fade*.95;mLan.uniforms.uA.value=fade;
    ecl.lookAt(B.T3.camera.position);blk.lookAt(B.T3.camera.position);
    lances.forEach(o=>{
     const k=Math.max(0,Math.min(1,(p-o.d)/.22));
     o.sp.position.y=-2.2+k*2.4;
     if(k>.6&&!o.hit){
      o.hit=true;
      if(window.Vfx)Vfx.ring(o.p0,'#ffdd66',4.2,460);
      B.pfx(o.p0.clone().add(V3(0,.6,0)),{n:8,col:'#ffffff',col2:'#ffaa22',sp:5,up:9,g:10,drag:.9,life:500,size:.2});
     }
    });
    if(p>.18&&!hitDone){doHit();tgts.forEach(x=>B.hopU(x,big?1.35:1.05,540))}
   },B.lin);
   B.jaw(u,0);
   await B.tw(300,p=>m.inner.position.y=hSky*(1-p),B.easeIn);
  }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g)}
 }


 /* === EXPANSION cine_exp_feu.js === */
/* ============================================================================
   MODULE EXPANSION FEU — 7 cinématiques 3D spectaculaires (Three.js r128)
   Helpers attendus du scope parent cinematiques.js :
   B, GEO, V3, GLSL_N, ensureGeo, mkSh, clean, col3, moodLight
   ============================================================================ */

/* 1. TORNADE DE FEU : tourbillon hélicoïdal géant (cône + 5 anneaux de feu) balayant la ligne adverse */
async function tornadeDeFeu(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ff4d00';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#ffd166';
 const restore=moodLight('#ff5511',.42,.4);
 const g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,tgt);
  m.fly=1;B.jaw(u,1);B.pose(u,{b:-.35,r:-.9,l:-.9},320);

  const torn=new THREE.Group();g.add(torn);
  const mCone=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float swirl=vU.x*5.+vU.y*4.-uT*4.5;
   float n=fbm(vec2(swirl,vU.y*5.-uT*3.2));
   float mask=smoothstep(0.,.14,vU.y)*smoothstep(1.,.65,vU.y);
   vec3 col=mix(uC1,uC2,n*.75+.2)*1.9;
   gl_FragColor=vec4(col,clamp((n*.8+.3)*mask*uA,0.,1.));
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
  const cone=new THREE.Mesh(GEO.cone,mCone);
  cone.rotation.x=Math.PI;cone.position.y=big?5.2:4.2;
  cone.scale.set(big?2.7:2.1,big?10.4:8.4,big?2.7:2.1);
  torn.add(cone);

  const rings=[];
  for(let i=0;i<5;i++){
   const mr=mkSh(`uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.,.95,.7),.45)*1.8,uA);}`,{uC:{value:col3(i%2?c2:c1)},uA:{value:0}});
   const rg=new THREE.Mesh(GEO.torus,mr);
   rg.rotation.x=Math.PI/2+(i%2?.18:-.18);
   rg.position.y=.7+i*(big?1.9:1.55);
   const rSc=.65+i*(big?.48:.38);rg.scale.setScalar(rSc);
   torn.add(rg);rings.push({rg,mr,spd:(i%2?1:-1)*(5+i*1.6)});
  }

  const p0=B.wp(u,0).lerp(tgt,.35);p0.y=0;
  const pA=V3(tgt.x,0,tgt.z-4.2),pB=V3(tgt.x,0,tgt.z+4.2);
  torn.position.copy(p0);

  await B.tw(380,p=>{
   m.inner.position.y=p*2.6;
   torn.scale.setScalar(.15+p*.85);
   torn.rotation.y=p*8;
   mCone.uniforms.uT.value=p*2.2;mCone.uniforms.uA.value=p*.92;
   rings.forEach(o=>{o.rg.rotation.z+=.18;o.mr.uniforms.uA.value=p*.85});
   if(Math.random()<.5)B.pfx(V3(p0.x,0.6,p0.z),{n:2,col:c1,col2:c2,sp:3.2,up:6,g:-1,drag:1.1,life:460,size:.2});
  },B.easeOut);

  B.shake(big?950:700);
  await B.tw(920,p=>{
   const cur=p<.25?p0.clone().lerp(pA,p/.25):pA.clone().lerp(pB,(p-.25)/.75);
   torn.position.copy(cur);torn.rotation.y+=.28;
   mCone.uniforms.uT.value=2.2+p*6;
   rings.forEach(o=>{o.rg.rotation.z+=o.spd*.05});
   if(Math.random()<.65)B.pfx(V3(cur.x+(Math.random()-.5)*2.2,Math.random()*5,cur.z+(Math.random()-.5)*2.2),{n:2,col:c1,col2:'#fff3b0',sp:4.2,up:7.5,g:-.5,drag:.9,life:520,size:.24});
   if(p>.45&&!hitDone){
    doHit();B.flash(c1);
    if(window.Vfx){Vfx.ring(V3(tgt.x,.15,tgt.z),c1,big?13:9.5,780);Vfx.ring(V3(tgt.x,.2,tgt.z),c2,big?9:6.5,560)}
    fs.forEach(x=>B.hopU(x,big?1.15:.8,460));
   }
  });

  await B.tw(340,p=>{
   m.inner.position.y=2.6*(1-p);
   torn.position.y=p*3.5;torn.scale.set(1-p*.5,1+p*.4,1-p*.5);
   mCone.uniforms.uA.value=(1-p)*.92;
   rings.forEach(o=>o.mr.uniforms.uA.value=(1-p)*.85);
  });
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g)}
}

/* 2. PHOENIX RENAISSANCE : ailes géantes enflammées + piqué supersonique + pluie de plumes de feu */
async function phoenixRenaissance(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.1):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1='#ff3b00',c2='#ffdd55';
 const restore=moodLight('#ff6a22',.38,.38);
 const g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,tgt);
  m.fly=1;B.pose(u,{b:-.45,r:-1.25,l:-1.25},420);

  const wGrp=new THREE.Group();g.add(wGrp);
  const mWing=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   vec2 q=vU;float n=fbm(vec2(q.x*5.-uT*2.5,q.y*6.));
   float plume=smoothstep(.05,.25,q.x)*smoothstep(1.,.55,q.x)*smoothstep(0.,.3,q.y)*smoothstep(1.,.2,q.y+q.x*.35);
   float bars=sin(q.y*22.+n*4.)*.25+.75;
   vec3 col=mix(uC1,uC2,clamp(q.x*.6+n*.6,0.,1.))*2.1;
   gl_FragColor=vec4(col,clamp(plume*bars*(n*.7+.45)*uA,0.,1.));
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});

  const wL=new THREE.Mesh(GEO.plane,mWing),wR=new THREE.Mesh(GEO.plane,mWing);
  const ws=big?5.2:4.2;
  wL.scale.set(ws,ws*.58,1);wL.position.set(0,.4,ws*.75);wL.rotation.y=Math.PI/2;
  wR.scale.set(ws,ws*.58,1);wR.position.set(0,.4,-ws*.75);wR.rotation.y=-Math.PI/2;
  wGrp.add(wL,wR);

  const hSky=big?8.4:6.8;
  await B.tw(500,p=>{
   m.inner.position.y=hSky*p;
   wGrp.position.copy(B.wp(u,1.2));wGrp.rotation.y=u.m.g.rotation.y;
   const fl=Math.sin(p*14)*.28;wL.rotation.x=fl;wR.rotation.x=-fl;
   mWing.uniforms.uT.value=p*3;mWing.uniforms.uA.value=Math.min(1,p*1.5);
   if(Math.random()<.5)B.pfx(B.wp(u,1),{n:2,col:c1,col2:c2,sp:3.2,up:2,g:-1,drag:1.1,life:480,size:.22});
  },B.easeOut);

  // Cône supersonique de piqué
  const mDive=mkSh(`${GLSL_N}uniform vec3 uC;uniform float uT,uA;void main(){
   float n=fbm(vU*5.+vec2(0.,uT*6.));
   gl_FragColor=vec4(mix(uC,vec3(1.,.98,.8),.55+n*.35)*2.1,smoothstep(0.,.2,vU.y)*smoothstep(1.,.4,vU.y)*uA);
  }`,{uC:{value:col3(c1)},uT:{value:0},uA:{value:0}});
  const dive=new THREE.Mesh(GEO.cone,mDive);dive.scale.set(big?2.1:1.6,4.2,big?2.1:1.6);g.add(dive);

  const uStart=B.upos(u),dx=tgt.x-uStart.x,dz=tgt.z-uStart.z;
  B.jaw(u,1);B.pose(u,{b:.55,r:.6,l:.6},220);
  await B.tw(380,p=>{
   const q=p*p;
   m.inner.position.set(dx*q,hSky*(1-q)+.8*q,dz*q);
   const wp=B.wp(u,1);wGrp.position.copy(wp);dive.position.copy(wp);dive.lookAt(tgt);dive.rotateX(Math.PI/2);
   mDive.uniforms.uT.value=p*4;mDive.uniforms.uA.value=Math.sin(p*Math.PI)*.95;
   mWing.uniforms.uT.value=3+p*5;
   B.pfx(wp,{n:3,col:c1,col2:'#ffffff',sp:4,up:1.5,g:0,drag:1,life:360,size:.22});
  });

  doHit();B.flash(c2);B.shake(big?1050:780);
  if(window.Vfx){Vfx.ring(V3(tgt.x,.2,tgt.z),c1,big?15:11,840);Vfx.ring(V3(tgt.x,.25,tgt.z),c2,big?10:7.5,580)}
  fs.forEach(x=>B.hopU(x,big?1.2:.85,500));

  // Pluie de plumes de feu + retour au sol
  const plumes=[];
  const mPl=mkSh(`uniform vec3 uC1,uC2;uniform float uA;void main(){gl_FragColor=vec4(mix(uC1,uC2,vU.y)*2.,uA);}`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uA:{value:1}});
  for(let i=0;i<14;i++){
   const pl=new THREE.Mesh(GEO.shard,mPl);
   pl.position.set(tgt.x+(Math.random()-.5)*7.5,6+Math.random()*5,tgt.z+(Math.random()-.5)*7.5);
   pl.rotation.set(Math.PI,Math.random()*6,Math.random()*.4);pl.scale.set(.7,1.2,.25);
   g.add(pl);plumes.push(pl);
  }

  await B.tw(560,p=>{
   m.inner.position.set(dx*(1-p),Math.sin(p*Math.PI)*3.5,dz*(1-p));
   wGrp.position.copy(B.wp(u,1.1));mWing.uniforms.uA.value=1-p;
   plumes.forEach((pl,i)=>{pl.position.y-=0.24;pl.rotation.z+=.08;if(pl.position.y<.2&&pl.visible){pl.visible=false;B.pfx(V3(pl.position.x,.3,pl.position.z),{n:3,col:c1,col2:c2,sp:2.5,up:2.5,g:6,drag:1,life:340,size:.16})}});
   mPl.uniforms.uA.value=1-p;
  },B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g)}
}

/* 3. CHAÎNE DE VOLCANS : 5 mini-volcans 3D surgissant du sol et entrant en éruption en cascade */
async function chaineDeVolcans(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1='#ff3800',c2='#ffae00';
 const restore=moodLight('#cc2a00',.4,.38);
 const g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,tgt);
  B.pose(u,{b:-.4,r:-.8,l:-.8},260);await B.wait(220);
  B.pose(u,{b:.45,r:.3,l:.3},160);B.shake(380);
  if(window.Vfx)Vfx.ring(B.wp(u,.15),c1,6,420);

  const mRock=mkSh(`${GLSL_N}uniform vec3 uC;uniform float uT,uA;void main(){
   float n=fbm(vU*6.);float crack=smoothstep(.62,.85,n)*smoothstep(.1,.8,vU.y);
   vec3 base=vec3(.12,.06,.05)+uC*crack*2.2;
   gl_FragColor=vec4(base,uA);
  }`,{uC:{value:col3(c1)},uT:{value:0},uA:{value:1}},true,true);
  const mLava=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float n=fbm(vec2(vU.x*4.,vU.y*5.-uT*5.));
   gl_FragColor=vec4(mix(uC1,uC2,n)*2.1,smoothstep(0.,.15,vU.y)*smoothstep(1.,.6,vU.y)*uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});

  const vols=[];
  for(let i=0;i<5;i++){
   const f=fs[i%fs.length],fp=f?B.wp(f,0):tgt;
   const ox=(i-2)*1.15+(Math.random()-.5)*.9,oz=(i-2)*1.55+(Math.random()-.5)*.8;
   const vx=fp.x+ox*.55,vz=fp.z+oz*.55;
   const vg=new THREE.Group();vg.position.set(vx,-2.2,vz);g.add(vg);
   const cone=new THREE.Mesh(GEO.cone,mRock);
   cone.scale.set(big?1.55:1.25,big?2.4:1.9,big?1.55:1.25);cone.position.y=big?1.2:.95;
   const plume=new THREE.Mesh(GEO.cyl,mLava);
   plume.scale.set(.32,big?5.8:4.4,.32);plume.position.y=big?4.2:3.2;plume.visible=false;
   const rim=new THREE.Mesh(GEO.torus,mLava);rim.rotation.x=Math.PI/2;rim.position.y=big?2.35:1.85;rim.scale.setScalar(.35);
   vg.add(cone,plume,rim);
   vols.push({vg,plume,vx,vz,erupted:false,t0:i*.14});
  }

  // Jaillissement progressif des 5 volcans
  await B.tw(440,p=>{
   vols.forEach(v=>{
    const lp=Math.max(0,Math.min(1,(p-v.t0*.6)/.55));
    v.vg.position.y=-2.2*(1-lp);
   });
  },B.easeOut);

  // Éruptions en cascade !
  await B.tw(920,p=>{
   mLava.uniforms.uT.value=p*5;mLava.uniforms.uA.value=Math.sin(Math.min(1,p*1.15)*Math.PI);
   vols.forEach((v,i)=>{
    if(p>=v.t0&&!v.erupted){
     v.erupted=true;v.plume.visible=true;
     B.shake(big?340:240);
     if(window.Vfx)Vfx.ring(V3(v.vx,.15,v.vz),c1,big?5.2:3.8,520);
     B.pfx(V3(v.vx,2.2,v.vz),{n:14,col:c1,col2:c2,sp:4.5,up:9.5,g:13,drag:.5,life:680,size:.26});
     if(B.smoke)B.smoke(V3(v.vx,2.6,v.vz),2,'#261410',1.4,.48);
     if(i===2&&!hitDone){doHit();B.flash('#ff4800');fs.forEach(x=>B.hopU(x,big?1.15:.8,460))}
    }
    if(v.erupted){
     const ep=Math.min(1,(p-v.t0)/.45);
     v.plume.scale.set(.32+Math.sin(ep*Math.PI)*.42,(big?5.8:4.4)*Math.sin(ep*Math.PI), .32+Math.sin(ep*Math.PI)*.42);
    }
   });
  });

  await B.tw(320,p=>{vols.forEach(v=>v.vg.position.y=-2.4*p);mRock.uniforms.uA.value=1-p});
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g)}
}

/* 4. FORGE CÉLESTE : météore/lingot chauffé à blanc s'écrasant en gerbe d'étincelles de forge */
async function forgeCeleste(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,.6):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1='#ff7700',c2='#fff6cc';
 const restore=moodLight('#ff8833',.36,.35);
 const g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,tgt);
  B.jaw(u,1);B.pose(u,{b:-.45,r:-1.1,l:-1.1},340);

  // Anneau de forge céleste au zénith
  const mHalo=mkSh(`uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.),.6)*2.,uA);}`,{uC:{value:col3(c1)},uA:{value:0}});
  const halo=new THREE.Mesh(GEO.torus,mHalo);
  halo.position.set(tgt.x,11.5,tgt.z);halo.rotation.x=Math.PI/2;halo.scale.setScalar(.4);
  g.add(halo);

  // Bloc/lingot de métal chauffé à blanc
  const mMetal=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float n=fbm(vU*5.+vec2(uT*2.,-uT*1.5));
   vec3 col=mix(uC1,uC2,.45+n*.55)*2.2;
   gl_FragColor=vec4(col,uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}},true,true);
  const block=new THREE.Group();block.position.set(tgt.x,12,tgt.z);g.add(block);
  const core=new THREE.Mesh(GEO.cyl,mMetal);core.scale.set(big?1.5:1.15,big?2.2:1.7,big?1.5:1.15);
  const cap=new THREE.Mesh(GEO.sph,mMetal);cap.scale.set(big?1.45:1.1,big?.9:.7,big?1.45:1.1);cap.position.y=big?-1.05:-.8;
  block.add(core,cap);

  await B.tw(440,p=>{
   halo.scale.setScalar(.4+p*(big?3.8:3));halo.rotation.z=p*4;
   mHalo.uniforms.uA.value=p*.9;mMetal.uniforms.uA.value=p;mMetal.uniforms.uT.value=p*2;
   block.scale.setScalar(.2+p*.8);block.rotation.y=p*3;
   if(Math.random()<.55)B.pfx(V3(tgt.x,11.5,tgt.z),{n:2,col:c2,col2:c1,sp:3.5,up:-1,g:4,drag:.8,life:400,size:.16});
  },B.easeOut);

  // Chute vertigineuse du bloc incandescent
  await B.tw(320,p=>{
   const q=p*p;
   block.position.y=12*(1-q)+.9*q;block.rotation.y+=.18;
   mMetal.uniforms.uT.value=2+p*4;mHalo.uniforms.uA.value=(1-p)*.9;
   B.pfx(block.position.clone(),{n:4,col:c2,col2:c1,sp:3,up:2,g:2,drag:.9,life:320,size:.2});
  });

  // Impact de forge massif : gerbe d'étincelles + dôme thermique
  doHit();B.flash('#fff2c2');B.shake(big?1200:880);
  if(window.Vfx){Vfx.ring(V3(tgt.x,.15,tgt.z),c2,big?15:11,760);Vfx.ring(V3(tgt.x,.2,tgt.z),c1,big?10:7.5,560)}
  B.pfx(V3(tgt.x,.8,tgt.z),{n:big?42:30,col:'#ffffff',col2:c1,sp:10.5,up:8.5,g:16,drag:.35,life:720,size:.22});
  if(B.smoke)B.smoke(V3(tgt.x,1.2,tgt.z),3,'#2a1c14',1.8,.45);
  fs.forEach(x=>B.hopU(x,big?1.25:.9,520));

  const mWave=mkSh(`uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.),.5)*1.7,uA);}`,{uC:{value:col3(c1)},uA:{value:.8}});
  const dome=new THREE.Mesh(GEO.sph,mWave);dome.position.set(tgt.x,.4,tgt.z);dome.scale.setScalar(.8);g.add(dome);

  await B.tw(480,p=>{
   dome.scale.setScalar(.8+p*(big?9.5:7));mWave.uniforms.uA.value=(1-p)*.8;
   block.scale.setScalar(1-p*.35);mMetal.uniforms.uA.value=1-p;
  },B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g)}
}

/* 5. DANSE DES BRAISES : 12 sphères de feu en spirale orbitale puis salve guidée */
async function danseDesBraises(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.1):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1='#ff4500',c2='#ffe066';
 const restore=moodLight('#ff6020',.46,.44);
 const g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,tgt);
  m.fly=1;B.jaw(u,1);B.pose(u,{b:-.3,r:-.85,l:-.85},320);

  const mOrb=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float n=fbm(vU*5.+vec2(uT*3.5,-uT*2.5));
   gl_FragColor=vec4(mix(uC1,uC2,.45+n*.55)*2.1,uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:1}});

  const N=12,orbs=[];
  for(let i=0;i<N;i++){
   const sp=new THREE.Mesh(GEO.sph,mOrb);sp.scale.setScalar(.01);g.add(sp);
   const fo=fs[i%fs.length];
   orbs.push({sp,ang:(i/N)*Math.PI*2,h:(i%2?.6:-.6)+(i/N)*2.6,tgt:fo?B.wp(fo,1):tgt,p0:V3(),hit:false,t0:(i/N)*.45});
  }

  // Phase 1 : Danse orbitale en double spirale autour du dragon
  await B.tw(680,p=>{
   m.inner.position.y=Math.min(2.4,p*4);
   const cPos=B.wp(u,1.2);mOrb.uniforms.uT.value=p*4;
   const rad=1.6+p*(big?2.4:1.9);
   orbs.forEach((o,i)=>{
    const a=o.ang+p*10.5*(i%2?1:-1);
    o.sp.position.set(cPos.x+Math.cos(a)*rad,cPos.y+o.h*.7+Math.sin(p*8+i)*.5,cPos.z+Math.sin(a)*rad);
    o.sp.scale.setScalar(Math.min(1,p*3)*(big?.46:.36));
    if(Math.random()<.16)B.pfx(o.sp.position.clone(),{n:1,col:c1,col2:c2,sp:1.4,up:1.2,g:0,drag:1.4,life:280,size:.14});
   });
  },B.easeOut);

  orbs.forEach(o=>o.p0.copy(o.sp.position));
  B.pose(u,{b:.35,r:.5,l:.5},220);

  // Phase 2 : Salve guidée en courbes paraboliques sur les cibles
  await B.tw(680,p=>{
   mOrb.uniforms.uT.value=4+p*6;
   orbs.forEach((o,i)=>{
    if(o.hit)return;
    const lp=Math.max(0,Math.min(1,(p-o.t0)/.52));
    if(lp<=0)return;
    const pos=o.p0.clone().lerp(o.tgt,lp);
    pos.y+=Math.sin(lp*Math.PI)*(2.2+(i%3)*.8);
    pos.z+=Math.sin(lp*Math.PI)*(i%2?1.2:-1.2);
    o.sp.position.copy(pos);
    if(Math.random()<.4)B.pfx(pos,{n:1,col:c1,col2:c2,sp:1.6,up:.6,g:0,drag:1.2,life:220,size:.15});
    if(lp>=1){
     o.hit=true;o.sp.visible=false;
     B.pfx(o.tgt,{n:7,col:c1,col2:'#ffffff',sp:4.2,up:3.5,g:6,drag:.9,life:380,size:.2});
     if(window.Vfx&&i%3===0)Vfx.ring(V3(o.tgt.x,.2,o.tgt.z),c1,big?4.8:3.4,420);
     if(i===Math.floor(N/2)&&!hitDone){
      doHit();B.flash(c1);B.shake(big?880:620);
      fs.forEach(x=>B.hopU(x,big?1.05:.75,440));
     }
    }
   });
  });

  await B.tw(280,p=>{m.inner.position.y=2.4*(1-p)});
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g)}
}

/* 6. MUR DE FLAMMES INFERNALES : rideau FBM de 14 m qui avance sur toute l'arène + fumée noire */
async function murDeFlammesInfernales(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,s=B.side(u),tgt=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u));
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1='#ff2a00',c2='#ffcc33';
 const restore=moodLight('#b81d00',.35,.32);
 const g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,tgt);
  B.jaw(u,1);B.pose(u,{b:-.35,r:-1,l:-1},300);

  const mWall=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float n1=fbm(vec2(vU.x*8.,vU.y*4.-uT*3.8));
   float n2=fbm(vec2(vU.x*14.+2.3,vU.y*6.-uT*5.5));
   float edge=smoothstep(0.,.1,vU.x)*smoothstep(1.,.9,vU.x);
   float flame=smoothstep(.15+vU.y*.72,.95,n1*.65+n2*.55);
   float base=smoothstep(.35,0.,vU.y);
   float a=clamp((flame+base*.85)*edge*uA,0.,1.);
   vec3 col=mix(uC1,uC2,clamp(n2*.7+base*.5,0.,1.))*2.0;
   gl_FragColor=vec4(col,a);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});

  const wallGrp=new THREE.Group();g.add(wallGrp);
  const w1=new THREE.Mesh(GEO.plane,mWall);
  const hWall=big?6.2:4.8;
  w1.scale.set(7,hWall*.5,1);w1.rotation.y=Math.PI/2;w1.position.y=hWall*.5;
  const w2=new THREE.Mesh(GEO.plane,mWall);
  w2.scale.set(7,hWall*.42,1);w2.rotation.y=Math.PI/2;w2.position.set(s*.8,hWall*.42,0);
  wallGrp.add(w1,w2);

  const uPos=B.upos(u),xStart=uPos.x-s*2.2,xEnd=tgt.x-s*4.5;
  wallGrp.position.set(xStart,0,0);

  // Apparition fulgurante du rideau de 14 m
  await B.tw(320,p=>{
   wallGrp.scale.set(1,Math.max(.05,p),1);
   mWall.uniforms.uT.value=p*2;mWall.uniforms.uA.value=p*.95;
  },B.easeOut);

  B.shake(big?1050:760);
  // Avancée implacable du mur à travers toute l'arène
  await B.tw(900,p=>{
   const curX=xStart+(xEnd-xStart)*p;
   wallGrp.position.x=curX;
   mWall.uniforms.uT.value=2+p*6.5;
   if(Math.random()<.65){
    const rz=(Math.random()-.5)*12;
    if(B.smoke)B.smoke(V3(curX+s*.9,2.4+Math.random()*2.5,rz),2,'#181010',1.7,.55);
    B.pfx(V3(curX,.8,rz),{n:3,col:c1,col2:c2,sp:3.5,up:6.5,g:-.5,drag:.9,life:460,size:.24});
   }
   if(p>.5&&!hitDone){
    doHit();B.flash(c1);
    if(window.Vfx){Vfx.ring(V3(tgt.x,.2,tgt.z),c1,big?14:10,800);Vfx.ring(V3(tgt.x,.25,tgt.z),c2,big?9:6.5,580)}
    fs.forEach(x=>B.hopU(x,big?1.15:.85,480));
   }
  });

  await B.tw(360,p=>{
   mWall.uniforms.uT.value=8.5+p*2;mWall.uniforms.uA.value=(1-p)*.95;
   wallGrp.scale.y=1-p*.6;
  });
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g)}
}

/* 7. EXPLOSION THERMIQUE : implosion d'une sphère de chaleur puis 3 ondes thermonucléaires */
async function explosionThermique(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.2):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1='#ff5500',c2='#fff8d6';
 const restore=moodLight('#ff7722',.32,.3);
 const g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,tgt);
  m.fly=1;B.jaw(u,1);B.pose(u,{b:-.4,r:-1.1,l:-1.1},320);

  // Sphère de chaleur instable au-dessus des cibles
  const mCore=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float n=fbm(vU*6.+vec2(uT*4.,-uT*3.));
   gl_FragColor=vec4(mix(uC1,uC2,.4+n*.6)*2.4,uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
  const core=new THREE.Mesh(GEO.sph,mCore);core.position.set(tgt.x,2.6,tgt.z);g.add(core);

  const mIn=mkSh(`uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.),.55)*1.9,uA);}`,{uC:{value:col3(c2)},uA:{value:0}});
  const inRing=new THREE.Mesh(GEO.torus,mIn);inRing.position.copy(core.position);g.add(inRing);

  // Phase 1 : Expansion puis contraction/implosion brutale en un point blanc
  await B.tw(560,p=>{
   m.inner.position.y=Math.min(3.2,p*5);
   const sc=p<.6?(.4+(p/.6)*(big?3.2:2.5)):((big?3.2:2.5)*(1-((p-.6)/.4)*.9));
   core.scale.setScalar(sc);
   inRing.scale.setScalar(Math.max(.2,5*(1-p)));inRing.rotation.x=p*6;inRing.rotation.y=p*4;
   mCore.uniforms.uT.value=p*5;mCore.uniforms.uA.value=Math.min(1,p*2);
   mIn.uniforms.uA.value=Math.sin(p*Math.PI)*.9;
   if(Math.random()<.5)B.pfx(V3(tgt.x+(Math.random()-.5)*4,2.6+(Math.random()-.5)*2,tgt.z+(Math.random()-.5)*4),{n:2,col:c1,col2:c2,sp:2,up:0,g:0,drag:1.2,life:320,size:.18});
  });

  await B.wait(90); // silence tendu avant détonation

  // Phase 2 : 3 ondes de souffle thermonucléaires successives !
  const waves=[];
  for(let i=0;i<3;i++){
   const mw=mkSh(`uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.,.96,.85),.5)*1.9,uA);}`,{uC:{value:col3(i===1?c2:c1)},uA:{value:0}});
   const dm=new THREE.Mesh(GEO.sph,mw);dm.position.set(tgt.x,.6,tgt.z);dm.scale.setScalar(.2);g.add(dm);
   waves.push({dm,mw,fired:false,t0:i*.26});
  }
  const mCol=mkSh(`${GLSL_N}uniform vec3 uC;uniform float uT,uA;void main(){
   float n=fbm(vec2(vU.x*4.,vU.y*5.-uT*4.));
   gl_FragColor=vec4(mix(uC,vec3(1.,.95,.8),n*.6)*1.8,smoothstep(0.,.15,vU.y)*smoothstep(1.,.6,vU.y)*uA);
  }`,{uC:{value:col3(c1)},uT:{value:0},uA:{value:0}});
  const colMesh=new THREE.Mesh(GEO.cyl,mCol);colMesh.position.set(tgt.x,4.2,tgt.z);colMesh.scale.set(big?1.9:1.4,8.4,big?1.9:1.4);g.add(colMesh);

  await B.tw(960,p=>{
   core.scale.setScalar(.2+p*1.6);mCore.uniforms.uA.value=Math.max(0,1-p*1.5);
   mCol.uniforms.uT.value=p*5;mCol.uniforms.uA.value=Math.sin(p*Math.PI)*.75;
   waves.forEach((w,i)=>{
    if(p>=w.t0&&!w.fired){
     w.fired=true;
     B.flash(i===1?'#ffffff':c1);B.shake(big?480:340);
     if(window.Vfx)Vfx.ring(V3(tgt.x,.2,tgt.z),i===1?c2:c1,(big?13:9.5)+i*2.2,680);
     B.pfx(V3(tgt.x,1.2,tgt.z),{n:16,col:c1,col2:c2,sp:8.5,up:6,g:7,drag:.6,life:560,size:.25});
     if(B.smoke)B.smoke(V3(tgt.x,2+i*1.4,tgt.z),2,'#281812',2,.45);
     if(i===0&&!hitDone)doHit();
     fs.forEach(x=>B.hopU(x,big?.85+i*.18:.6+i*.12,380));
    }
    if(w.fired){
     const wp=Math.min(1,(p-w.t0)/.52);
     w.dm.scale.setScalar(.5+wp*(big?11.5:8.5));
     w.mw.uniforms.uA.value=(1-wp)*.78;
    }
   });
  });

  await B.tw(280,p=>{m.inner.position.y=3.2*(1-p)});
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g)}
}


 /* === EXPANSION cine_exp_eau.js === */
/* Module d'extension cinématique — Eau, Glace, Orage & Vapeur (6 chorégraphies 3D distinctes)
   Conçu pour être intégré dans cinematiques.js (réutilise ensureGeo, GEO, GLSL_N, mkSh, moodLight, clean, col3, V3, B.*).
   Zéro precision mediump float, zéro géométrie orpheline, nettoyage garanti dans finally. */

/* ============================================================================
   1. PRISON DE GLACE CRISTAL (Cage de 8 colonnes qui se referme puis explose)
   ============================================================================ */
async function prisonDeGlaceCristal(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#5ce6ff';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#e8fcff';
 const restore=moodLight('#3cc8ff',.44,.40),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);
  await B.pose(u,{b:-.42,r:-1.1,l:-1.1},260);
  B.jaw(u,1);
  const rad=big?4.4:3.4,cols=[],dirs=[];
  const mIce=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float f=fbm(vU*5.+vec2(uT*.6,-uT*.9));
   float rim=pow(abs(vU.x*2.-1.),1.6);
   vec3 col=mix(uC1,uC2,.35+f*.45+rim*.55)*1.55;
   gl_FragColor=vec4(col,clamp((.62+rim*.38)*uA,0.,1.));
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
  const mSeal=mkSh(`uniform vec3 uC;uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float a=atan(q.y,q.x),hex=abs(cos(a*4.+uT*1.2));
   float ring=smoothstep(.08,0.,abs(r-.78))+smoothstep(.06,0.,abs(r-.42));
   gl_FragColor=vec4(mix(uC,vec3(1.),.5)*1.6,clamp((ring+hex*.22*(1.-r))*uA,0.,1.));
  }`,{uC:{value:col3(c1)},uT:{value:0},uA:{value:0}});
  const seal=new THREE.Mesh(GEO.plane,mSeal);
  seal.rotation.x=-Math.PI/2;seal.position.set(tgt.x,.06,tgt.z);seal.scale.setScalar(rad*1.25);g.add(seal);
  const cageRing=new THREE.Mesh(GEO.torus,mIce);
  cageRing.rotation.x=Math.PI/2;cageRing.position.set(tgt.x,2.3,tgt.z);cageRing.scale.setScalar(rad);g.add(cageRing);
  for(let i=0;i<8;i++){
   const ang=i*Math.PI/4,col=new THREE.Mesh(GEO.shard,mIce);
   col.position.set(tgt.x+Math.cos(ang)*rad,0,tgt.z+Math.sin(ang)*rad);
   col.scale.set(big?1.55:1.25,.05,big?1.55:1.25);
   g.add(col);cols.push(col);dirs.push(ang);
  }
  // Phase 1 : Jaillissement des 8 colonnes de cristal
  await B.tw(380,p=>{
   mIce.uniforms.uT.value=p*3;mIce.uniforms.uA.value=Math.min(1,p*1.5);
   mSeal.uniforms.uT.value=p*3;mSeal.uniforms.uA.value=p*.9;
   const h=(big?3.6:2.9)*p;
   for(let i=0;i<8;i++)cols[i].scale.y=Math.max(.08,h);
   cageRing.rotation.z=p*4;
  },B.easeOut);
  // Phase 2 : La cage se referme et comprime les cibles
  B.shake(.25,280);
  await B.tw(360,p=>{
   mIce.uniforms.uT.value=3+p*5;mSeal.uniforms.uT.value=3+p*4;
   const curR=rad*(1-p*.52),tilt=p*.42;
   cageRing.scale.setScalar(curR);cageRing.position.y=2.3+p*.9;
   for(let i=0;i<8;i++){
    const a=dirs[i]+p*.35;
    cols[i].position.set(tgt.x+Math.cos(a)*curR,0,tgt.z+Math.sin(a)*curR);
    cols[i].rotation.set(-Math.sin(a)*tilt,0,Math.cos(a)*tilt);
   }
   if(Math.random()<.6)B.pfx(V3(tgt.x,1.6,tgt.z),{n:2,col:c2,col2:c1,sp:2.2,up:2,g:-2,drag:1.3,life:320,size:.16});
  },B.easeIn);
  // Phase 3 : Éclatement cristallin massif !
  B.flash(c2,.65,240);B.shake(big?.8:.58,420);
  doHit();fs.forEach(x=>B.hopU(x,big?1.05:.78,420));
  if(window.Vfx)Vfx.ring(V3(tgt.x,.4,tgt.z),c1,rad*1.45,420);
  B.pfx(V3(tgt.x,1.5,tgt.z),{n:28,col:c2,col2:c1,sp:7.5,up:4.5,g:-8,drag:1.1,life:520,size:.24});
  await B.tw(380,p=>{
   const k=1-p;mIce.uniforms.uA.value=k;mSeal.uniforms.uA.value=k*.7;
   cageRing.scale.setScalar(rad*(.5+p*2.1));
   for(let i=0;i<8;i++){
    const a=dirs[i]+.35,d=rad*.48+p*(big?6.5:5);
    cols[i].position.set(tgt.x+Math.cos(a)*d,p*2.8-p*p*2.2,tgt.z+Math.sin(a)*d);
    cols[i].rotation.x+=.22;cols[i].rotation.z+=.18;cols[i].scale.multiplyScalar(.96);
   }
  },B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;clean(g);restore();}
}

/* ============================================================================
   2. DRAGON D'EAU SERPENT (Serpent liquide ondulant qui plonge & traverse)
   ============================================================================ */
async function dragonEauSerpent(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#00aaff';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#b8f4ff';
 const restore=moodLight('#0088dd',.45,.42),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);
  m.fly=1;B.jaw(u,1);
  const u0=B.upos(u),s=B.side(u),N=14,segs=[],rings=[];
  const mLiq=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float w=fbm(vU*6.+vec2(uT*3.2,-uT*4.5));
   float caust=pow(max(0.,sin(vU.x*14.+w*5.-uT*8.)),3.);
   vec3 col=mix(uC1,uC2,.3+w*.45+caust*.65)*1.5;
   gl_FragColor=vec4(col,clamp((.65+caust*.35)*uA,0.,1.));
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:1}});
  for(let i=0;i<N;i++){
   const f=1-i/N,sc=(big?1.15:.9)*(i===0?1.15:.35+f*.75);
   const sp=new THREE.Mesh(i===N-1?GEO.shard:GEO.sph,mLiq);
   sp.scale.set(sc,sc*(i===0?1.2:1),sc*(i===0?1.4:1));g.add(sp);segs.push(sp);
   if(i%3===1){
    const rn=new THREE.Mesh(GEO.torus,mLiq);rn.scale.setScalar(sc*1.35);g.add(rn);rings.push({m:rn,idx:i});
   }
  }
  const pathPt=tt=>{
   if(tt<.45){
    const q=tt/.45,ang=q*Math.PI*2.2,r=2.8*(1-q*.25);
    return V3(u0.x+Math.cos(ang)*r,1.2+q*6.8,u0.z+Math.sin(ang)*r);
   }
   const q=(tt-.45)/.55;
   const x=u0.x+(tgt.x-u0.x)*q-s*Math.sin(q*Math.PI)*1.2;
   const y=Math.max(.55,8*(1-q)*(1-q)+Math.sin(q*Math.PI*3)*.95+.6);
   const z=u0.z+(tgt.z-u0.z)*q+Math.sin(q*Math.PI*4)*(big?2.1:1.5);
   return V3(x,y,z);
  };
  await B.tw(320,p=>m.inner.position.y=p*3.2,B.easeOut);
  await B.tw(960,p=>{
   mLiq.uniforms.uT.value=p*5;
   for(let i=0;i<N;i++){
    const pt=pathPt(Math.max(0,p-i*.032));
    segs[i].position.copy(pt);
    if(i>0)segs[i].lookAt(segs[i-1].position);
   }
   for(const r of rings){r.m.position.copy(segs[r.idx].position);r.m.rotation.set(p*8+r.idx,p*6,0);}
   if(Math.random()<.7)B.pfx(segs[0].position,{n:2,col:c2,col2:c1,sp:2.6,up:1.6,g:-3,drag:1.3,life:360,size:.18});
   if(p>.68&&!hitDone){
    doHit();B.flash(c2,.55,220);B.shake(big?.75:.52,380);
    fs.forEach(x=>{B.hopU(x,big?1.1:.8,420);if(window.Vfx)Vfx.ring(B.wp(x,.3),c1,2.8,360);});
    B.pfx(tgt,{n:24,col:c2,col2:c1,sp:6.5,up:4.5,g:-6,drag:1.2,life:480,size:.22});
   }
  },B.lin);
  await B.tw(300,p=>{
   mLiq.uniforms.uA.value=1-p;m.inner.position.y=3.2*(1-p);
   segs.forEach(sp=>sp.scale.multiplyScalar(.94));
  },B.easeIn);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;clean(g);restore();}
}

/* ============================================================================
   3. AURORE POLAIRE GIVRE (Voiles polaires cyan-violet + 12 stalactites)
   ============================================================================ */
async function aurorePolaireGivre(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#38f9d7';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#a855f7';
 const restore=moodLight('#38bdf8',.30,.28),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);
  await B.pose(u,{b:-.5,r:-1.25,l:-1.25},280);
  B.jaw(u,1);
  const mAur=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float wave=sin(vU.x*9.+uT*2.2+fbm(vec2(vU.x*4.,uT*.6))*3.5)*.5+.5;
   float vert=smoothstep(0.,.25,vU.y)*smoothstep(1.,.15,vU.y);
   float band=pow(wave,1.8)*vert;
   vec3 col=mix(uC1,uC2,vU.y*.75+sin(vU.x*5.-uT)*.25)*1.75;
   gl_FragColor=vec4(col,clamp(band*uA,0.,1.));
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
  const veils=[];
  for(let i=0;i<4;i++){
   const pl=new THREE.Mesh(GEO.plane,mAur);
   pl.position.set(tgt.x+(i-1.5)*2.4,7.2+(i%2)*.9,tgt.z-1.8+i*1.1);
   pl.rotation.y=(i-1.5)*.28;pl.scale.set(big?5.2:4.2,big?2.8:2.2,1);
   g.add(pl);veils.push(pl);
  }
  const mStal=mkSh(`uniform vec3 uC1,uC2;uniform float uA;void main(){
   float g=vU.y;vec3 col=mix(uC2,mix(uC1,vec3(1.),.65),g)*1.7;
   gl_FragColor=vec4(col,uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uA:{value:0}});
  const icicles=[];
  for(let i=0;i<12;i++){
   const f=fs[i%fs.length],fp=B.wp(f,0);
   const ox=(Math.random()-.5)*(big?5.4:4.0),oz=(Math.random()-.5)*(big?4.4:3.2);
   const ic=new THREE.Mesh(GEO.shard,mStal);
   ic.rotation.x=Math.PI;
   const sx=.65+Math.random()*.55,sy=1.6+Math.random()*1.1;
   ic.scale.set(sx,sy,sx);
   const startY=9.5+Math.random()*2.5;
   ic.position.set(fp.x+ox,startY,fp.z+oz);
   g.add(ic);icicles.push({m:ic,x:fp.x+ox,z:fp.z+oz,y0:startY,d:i*.045,hit:false});
  }
  // Phase 1 : Déploiement des voiles polaires & apparition des stalactites
  await B.tw(440,p=>{
   mAur.uniforms.uT.value=p*3;mAur.uniforms.uA.value=Math.min(.92,p*1.2);
   mStal.uniforms.uA.value=p;
   veils.forEach((v,i)=>v.position.y=7.2+(i%2)*.9+Math.sin(p*6+i)*.35);
  },B.easeOut);
  // Phase 2 : Pluie en cascade des 12 stalactites géantes
  await B.tw(720,p=>{
   mAur.uniforms.uT.value=3+p*5;
   for(const s of icicles){
    const q=Math.max(0,Math.min(1,(p-s.d)/.45));
    s.m.position.y=s.y0*(1-q*q)+.2;
    if(q>=1&&!s.hit){
     s.hit=true;
     B.pfx(V3(s.x,.4,s.z),{n:6,col:'#ffffff',col2:c1,sp:3.6,up:3,g:-7,drag:1.2,life:340,size:.17});
     if(window.Vfx&&Math.random()<.5)Vfx.ring(V3(s.x,.15,s.z),c1,1.8,260);
    }
   }
   if(p>.45&&!hitDone){
    doHit();B.flash(c1,.5,220);B.shake(big?.72:.5,380);
    fs.forEach(x=>B.hopU(x,big?.95:.7,380));
   }
  },B.lin);
  await B.tw(320,p=>{mAur.uniforms.uA.value=(1-p)*.9;mStal.uniforms.uA.value=1-p;},B.easeIn);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;clean(g);restore();}
}

/* ============================================================================
   4. MAELSTRÖM ABYSSE (Gouffre tourbillonnant + 6 jets haute pression)
   ============================================================================ */
async function maelstromAbysse(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#0ea5e9';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#cffafe';
 const restore=moodLight('#0b4f8c',.36,.34),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);
  await B.pose(u,{b:-.4,r:-1.2,l:-1.2},260);
  B.jaw(u,1);
  const rad=big?5.4:4.2;
  const mVtx=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float a=atan(q.y,q.x)+4.5/(r+.22)-uT*5.5;
   float sw=sin(a*5.+fbm(q*4.+uT)*2.5)*.5+.5;
   float edge=smoothstep(1.,.35,r)*smoothstep(.04,.22,r);
   vec3 col=mix(uC1*.45,mix(uC1,uC2,sw),smoothstep(.15,.85,r))*1.65;
   gl_FragColor=vec4(col,clamp(edge*(.55+sw*.45)*uA,0.,1.));
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
  const disk=new THREE.Mesh(GEO.plane,mVtx);
  disk.rotation.x=-Math.PI/2;disk.position.set(tgt.x,.08,tgt.z);disk.scale.setScalar(.2);g.add(disk);
  const funnel=new THREE.Mesh(GEO.cone,mVtx);
  funnel.rotation.x=Math.PI;funnel.position.set(tgt.x,1.4,tgt.z);funnel.scale.set(rad*.7,2.8,rad*.7);g.add(funnel);
  const mJet=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float s=fbm(vec2(vU.x*6.,vU.y*10.-uT*16.));
   float core=sin(vU.x*3.14159);
   vec3 col=mix(uC1,uC2,.4+s*.6)*1.8;
   gl_FragColor=vec4(col,clamp(core*(.6+s*.4)*uA,0.,1.));
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
  const jets=[];
  for(let i=0;i<6;i++){
   const ang=i*Math.PI/3,r=rad*.56;
   const jt=new THREE.Mesh(GEO.cyl,mJet);
   jt.position.set(tgt.x+Math.cos(ang)*r,0,tgt.z+Math.sin(ang)*r);
   jt.scale.set(big?.72:.55,.1,big?.72:.55);
   g.add(jt);jets.push({m:jt,ang,r});
  }
  // Phase 1 : Ouverture du gouffre marin tourbillonnant
  await B.tw(480,p=>{
   mVtx.uniforms.uT.value=p*3.5;mVtx.uniforms.uA.value=Math.min(1,p*1.4);
   disk.scale.setScalar(.2+p*rad);funnel.rotation.y=p*7;
   if(Math.random()<.65)B.pfx(V3(tgt.x,.4,tgt.z),{n:2,col:c2,col2:c1,sp:3.2,up:2.5,g:-4,drag:1.2,life:360,size:.18});
  },B.easeOut);
  // Phase 2 : Éruption des 6 jets haute pression en rotation !
  B.flash(c2,.55,220);B.shake(big?.82:.58,460);
  if(window.Vfx)Vfx.ring(V3(tgt.x,.3,tgt.z),c1,rad*1.3,420);
  await B.tw(580,p=>{
   mVtx.uniforms.uT.value=3.5+p*6;mJet.uniforms.uT.value=p*5;
   const env=Math.sin(p*Math.PI),h=(big?8.2:6.6)*Math.min(1,p*3.2);
   mJet.uniforms.uA.value=Math.min(1,env*1.6);
   funnel.rotation.y=7+p*11;
   for(const j of jets){
    const a=j.ang+p*1.6;
    j.m.position.set(tgt.x+Math.cos(a)*j.r,h*.5,tgt.z+Math.sin(a)*j.r);
    j.m.scale.y=Math.max(.1,h);
   }
   if(p>.22&&!hitDone){
    doHit();fs.forEach(x=>B.hopU(x,big?1.25:.92,480));
    B.pfx(V3(tgt.x,2.4,tgt.z),{n:26,col:c2,col2:c1,sp:6.2,up:6.5,g:-7,drag:1.2,life:520,size:.22});
   }
  },B.lin);
  await B.tw(280,p=>{mVtx.uniforms.uA.value=1-p;mJet.uniforms.uA.value=(1-p)*.6;},B.easeIn);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;clean(g);restore();}
}

/* ============================================================================
   5. ORAGE ÉLECTROMAGNÉTIQUE (Sphère plasma + éclairs en chaîne inter-cibles)
   ============================================================================ */
async function orageElectromagnetique(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.2):B.center(u);
 const fs=B.foes(u);
 const ordered=ab.t==='enemy'&&t&&!t.dead?[t,...fs.filter(x=>x!==t)]:fs;
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#60a5fa';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#f0abfc';
 const restore=moodLight('#4f46e5',.34,.34),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);
  m.fly=1;B.jaw(u,1);
  const skyP=V3(tgt.x,big?6.4:5.4,tgt.z);
  const mPlas=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float n=fbm(vU*8.+vec2(uT*6.,-uT*5.));
   float arc=pow(abs(sin(vU.x*18.+n*6.+uT*14.)),6.);
   vec3 col=mix(uC1,mix(uC2,vec3(1.),arc),.5+n*.5)*2.0;
   gl_FragColor=vec4(col,clamp((.72+arc*.28)*uA,0.,1.));
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
  const orb=new THREE.Mesh(GEO.sph,mPlas);orb.position.copy(skyP);orb.scale.setScalar(.2);g.add(orb);
  const r1=new THREE.Mesh(GEO.torus,mPlas),r2=new THREE.Mesh(GEO.torus,mPlas);
  r1.position.copy(skyP);r2.position.copy(skyP);g.add(r1,r2);
  // Phase 1 : Envol & charge de la sphère de plasma
  await B.tw(440,p=>{
   m.inner.position.y=p*3.8;
   mPlas.uniforms.uT.value=p*4;mPlas.uniforms.uA.value=Math.min(1,p*1.5);
   const sc=.2+p*(big?1.75:1.35)+Math.sin(p*40)*.08;
   orb.scale.setScalar(sc);r1.scale.setScalar(sc*1.55);r2.scale.setScalar(sc*1.9);
   r1.rotation.set(p*9,p*5,0);r2.rotation.set(-p*7,0,p*8);
  },B.easeOut);
  // Phase 2 : Décharge principale + arcs en chaîne reliant tous les ennemis
  const mArc=mkSh(`uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float zig=abs(sin(vU.y*26.+uT*38.));
   float core=pow(sin(vU.x*3.14159),1.4);
   vec3 col=mix(uC1,vec3(1.),.55+zig*.45)*2.2;
   gl_FragColor=vec4(col,clamp(core*(.55+zig*.45)*uA,0.,1.));
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:1}});
  const pts=[skyP,...ordered.map(x=>B.wp(x,1.1))];
  const arcs=[];
  for(let i=0;i<pts.length-1;i++){
   const a=pts[i],b=pts[i+1],len=Math.max(.5,a.distanceTo(b));
   const bolt=new THREE.Mesh(GEO.cyl,mArc);
   bolt.position.copy(a).lerp(b,.5);bolt.lookAt(b);bolt.rotateX(Math.PI/2);
   bolt.scale.set(i===0?(big?.42:.3):(big?.28:.2),len,i===0?(big?.42:.3):(big?.28:.2));
   g.add(bolt);arcs.push({m:bolt,a,b,len,idx:i});
  }
  B.flash('#ffffff',.72,200);B.shake(big?.85:.6,460);
  doHit();
  ordered.forEach((x,i)=>{
   B.hopU(x,big?1.05:.75,400);
   if(window.Vfx)Vfx.ring(B.wp(x,.3),i%2?c2:c1,2.4,340);
   B.pfx(B.wp(x,1.1),{n:10,col:'#ffffff',col2:c1,sp:5.5,up:3,g:-4,drag:1.3,life:360,size:.18});
  });
  await B.tw(540,p=>{
   const k=1-p;mPlas.uniforms.uT.value=4+p*8;mArc.uniforms.uT.value=p*12;
   mArc.uniforms.uA.value=k*(.55+.45*Math.abs(Math.sin(p*45)));
   mPlas.uniforms.uA.value=k;
   r1.rotation.x+=.25;r2.rotation.z-=.25;
   for(const ar of arcs){
    const j=(Math.random()-.5)*.26;
    ar.m.position.copy(ar.a).lerp(ar.b,.5).add(V3(j,j*.6,j));
    const w=(ar.idx===0?.38:.24)*(.5+Math.random()*.8)*k;
    ar.m.scale.set(w,ar.len,w);
   }
  },B.lin);
  await B.tw(260,p=>m.inner.position.y=3.8*(1-p),B.easeIn);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;clean(g);restore();}
}

/* ============================================================================
   6. GEYSERS DE VAPEUR (Brume bouillante + 8 jets irisés en cadence)
   ============================================================================ */
async function geysersDeVapeur(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#7dd3fc';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#f9a8d4';
 const restore=moodLight('#93c5fd',.52,.46),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);
  await B.pose(u,{b:-.38,r:-1.1,l:-1.1},260);
  B.jaw(u,1);
  // Brume bouillante irisée au sol
  const mMist=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float n=fbm(vU*5.+vec2(uT*1.3,-uT*1.7));
   float b=smoothstep(.42,.82,fbm(vU*9.-vec2(0.,uT*3.)));
   float edge=smoothstep(.0,.25,vU.x)*smoothstep(1.,.75,vU.x)*smoothstep(.0,.25,vU.y)*smoothstep(1.,.75,vU.y);
   vec3 iri=mix(uC1,uC2,sin(vU.x*8.+n*4.+uT*2.)*.5+.5);
   gl_FragColor=vec4(mix(iri,vec3(1.),.4+b*.5)*1.45,clamp((.45+n*.5)*edge*uA,0.,1.));
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
  const mist=new THREE.Mesh(GEO.lava,mMist);
  mist.position.set(tgt.x,.12,tgt.z);mist.scale.set(big?.75:.6,1,big?.75:.6);g.add(mist);
  // 8 jets de vapeur haute pression irisée + panaches
  const mStm=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float f=fbm(vec2(vU.x*5.,vU.y*8.-uT*14.));
   vec3 iri=mix(uC1,uC2,vU.y+sin(uT*4.+vU.x*6.)*.3);
   vec3 col=mix(iri,vec3(1.),.5+f*.45)*1.55;
   float a=sin(vU.x*3.14159)*smoothstep(1.,.1,vU.y)*(.55+f*.45)*uA;
   gl_FragColor=vec4(col,clamp(a,0.,1.));
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:1}});
  const geys=[];
  for(let i=0;i<8;i++){
   const ang=i*Math.PI/4,r=(i%2?1.6:3.0)*(big?1.15:.92);
   const gx=tgt.x+Math.cos(ang)*r,gz=tgt.z+Math.sin(ang)*r;
   const col=new THREE.Mesh(GEO.cone,mStm),cap=new THREE.Mesh(GEO.sph,mStm);
   col.position.set(gx,0,gz);col.scale.set(.01,.01,.01);
   cap.position.set(gx,.2,gz);cap.scale.setScalar(.01);
   g.add(col,cap);
   geys.push({col,cap,x:gx,z:gz,d:i*.07,pop:false});
  }
  // Phase 1 : Montée de la brume bouillante
  await B.tw(360,p=>{
   mMist.uniforms.uT.value=p*3;mMist.uniforms.uA.value=p*.88;
   if(Math.random()<.55)B.pfx(V3(tgt.x+(Math.random()-.5)*4,.2,tgt.z+(Math.random()-.5)*3),{n:2,col:'#ffffff',col2:c1,sp:1.4,up:2.8,g:.5,drag:1.3,life:380,size:.2});
  },B.easeOut);
  // Phase 2 : 8 jets jaillissant en cadence !
  await B.tw(920,p=>{
   mMist.uniforms.uT.value=3+p*6;mStm.uniforms.uT.value=p*6;
   for(const gy of geys){
    const q=Math.max(0,Math.min(1,(p-gy.d)/.42));
    if(q>0){
     const env=Math.sin(q*Math.PI),h=(big?7.2:5.6)*Math.min(1,q*2.6),w=(big?.95:.75)*(.5+env*.7);
     gy.col.scale.set(w,Math.max(.05,h),w);gy.col.position.y=h*.5;
     gy.cap.position.y=h;gy.cap.scale.setScalar(w*(1.1+q*.7)*env);
     if(!gy.pop){
      gy.pop=true;B.shake(.22,140);
      if(window.Vfx)Vfx.ring(V3(gy.x,.15,gy.z),c1,1.9,260);
      B.pfx(V3(gy.x,1.2,gy.z),{n:6,col:'#ffffff',col2:c2,sp:2.8,up:5.2,g:-2,drag:1.4,life:420,size:.22});
     }
    }
   }
   if(p>.46&&!hitDone){
    doHit();B.flash('#ffffff',.48,220);B.shake(big?.7:.48,380);
    fs.forEach(x=>B.hopU(x,big?1.1:.8,440));
   }
  },B.lin);
  await B.tw(320,p=>{mMist.uniforms.uA.value=(1-p)*.85;mStm.uniforms.uA.value=1-p;},B.easeIn);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;clean(g);restore();}
}


 /* === EXPANSION cine_exp_nature.js === */
/* Cinématiques expérimentales Nature & Terre (Arène des Dragons — Three.js r128).
   Module scratch autonome à intégrer dans cinematiques.js (utilise ensureGeo, GEO, GLSL_N, mkSh, moodLight, clean, col3, V3, B.*).
   ZÉRO '', réutilisation stricte de GEO.*, nettoyage complet dans finally. */

/* ============================================================================
   1. FISSURE TECTONIQUE (Faille lumineuse + 10 piliers de basalte en escalier)
   ============================================================================ */
async function fissureTectonique(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,uPos=B.upos(u),tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,.6):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#f59e0b';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#78350f';
 const restore=moodLight('#b45309',.48,.44);
 const g=B.grp();
 let hitDone=false;
 const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,tgt);
  m.fly=1;
  B.pose(u,{b:-.45,r:-1.0,l:-1.0},260);
  await B.tw(280,p=>{m.inner.position.y=2.6*p},B.easeOut);
  B.jaw(u,1);
  B.pose(u,{b:.55,r:.6,l:.6},180);
  await B.tw(180,p=>{m.inner.position.y=2.6*(1-p)},B.easeIn);
  m.fly=0;m.inner.position.y=0;
  B.shake(big?.38:.28,420);
  if(window.Vfx)Vfx.ring(V3(uPos.x,.12,uPos.z),c1,3.2,480);

  // Faille lumineuse FBM qui fend l'arène du lanceur vers la cible
  const dir=tgt.clone().sub(uPos);dir.y=0;
  const dist=Math.max(4.5,dir.length());dir.normalize();
  const ang=Math.atan2(dir.x,dir.z);
  const mCrack=mkSh(`${GLSL_N}uniform vec3 uC;uniform float uP,uA,uT;void main(){
   float along=vU.y;if(along>uP)discard;
   float jag=(fbm(vec2(along*7.,uT*.4))-.5)*.28;
   float d=abs(vU.x-.5+jag);
   float core=smoothstep(.14,.015,d);
   float glow=smoothstep(.38,.04,d)*.65;
   float edge=smoothstep(uP,max(0.,uP-.15),along);
   vec3 col=mix(uC,vec3(1.,.95,.75),core)*1.9;
   gl_FragColor=vec4(col,(core+glow)*edge*uA);
  }`,{uC:{value:col3(c1)},uP:{value:0},uA:{value:1},uT:{value:0}});
  const crack=new THREE.Mesh(GEO.plane,mCrack);
  crack.rotation.order='YXZ';crack.rotation.set(-Math.PI/2,ang,0);
  crack.position.set(uPos.x+dir.x*dist*.5,.08,uPos.z+dir.z*dist*.5);
  crack.scale.set(big?2.2:1.7,dist*.55,1);
  g.add(crack);

  // 10 piliers de basalte en escalier
  const mBasalt=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uA;void main(){
   float n=fbm(vec2(vU.x*6.,vU.y*4.));
   float vein=smoothstep(.66,.86,n)*smoothstep(.95,.15,vU.y);
   vec3 rock=mix(vec3(.12,.1,.09),uC2,.4+n*.35);
   vec3 col=mix(rock,uC1*2.1,vein);
   gl_FragColor=vec4(col,uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uA:{value:1}},true,true);
  const pillars=[];
  for(let i=0;i<10;i++){
   const f=(i+1)/10,lat=(i%2===0?1:-1)*(.45+(i%3)*.22);
   const px=uPos.x+dir.x*dist*f-dir.z*lat,pz=uPos.z+dir.z*dist*f+dir.x*lat;
   const h=(big?1.5:1.2)+f*(big?3.6:2.8);
   const r=.28+f*.24;
   const pil=new THREE.Mesh(GEO.cyl,mBasalt);
   pil.position.set(px,-h*.6,pz);
   pil.scale.set(r,h,r);
   pil.rotation.set((Math.random()-.5)*.18,i*.7,(Math.random()-.5)*.18);
   g.add(pil);
   pillars.push({mesh:pil,h,t0:f*.68,fired:false,px,pz});
  }

  await B.tw(780,p=>{
   mCrack.uniforms.uP.value=Math.min(1,p*1.25);
   mCrack.uniforms.uT.value=p*5;
   pillars.forEach(o=>{
    const lp=Math.max(0,Math.min(1,(p-o.t0)/.3));
    if(lp>0){
     const e=1-Math.pow(1-lp,3);
     o.mesh.position.y=-o.h*.55+e*o.h*1.02;
     if(!o.fired){
      o.fired=true;
      B.pfx(V3(o.px,.25,o.pz),{n:6,col:c1,col2:'#57534e',sp:3.2,up:4.5,g:9,drag:1.1,life:460,size:.2});
      if(window.Vfx&&Math.random()<.5)Vfx.ring(V3(o.px,.1,o.pz),c1,1.5,320);
     }
    }
   });
  },B.easeOut);

  B.flash(c1,.32,260);B.shake(big?.52:.36,420);
  doHit();
  fs.forEach(f=>{
   const fp=B.wp(f,.2);
   if(window.Vfx)Vfx.ring(fp,c1,big?4.4:3.4,520);
   B.pfx(B.wp(f,1),{n:14,col:c1,col2:'#44403c',sp:5.4,up:5.2,g:8,drag:1.1,life:580,size:.24});
  });
  await B.tw(360,p=>{
   mCrack.uniforms.uA.value=1-p;
   mBasalt.uniforms.uA.value=1-p;
   pillars.forEach(o=>{o.mesh.position.y-=p*.08});
  },B.easeIn);
 }finally{
  doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g);
 }
}

/* ============================================================================
   2. NUAGE DE SPORES TOXIQUES (Champignons géants bioluminescents + nuage)
   ============================================================================ */
async function nuageDeSporesToxiques(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,.4):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#a855f7';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#4ade80';
 const restore=moodLight('#6b21a8',.40,.38);
 const g=B.grp();
 let hitDone=false;
 const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,tgt);
  B.jaw(u,1);B.pose(u,{b:-.35,r:-.7,l:-.7},320);

  // 6 champignons géants bioluminescents autour des cibles
  const mStem=mkSh(`uniform vec3 uC;uniform float uA;void main(){
   vec3 col=mix(vec3(.78,.85,.76),uC,.35+vU.y*.45);
   gl_FragColor=vec4(col,uA);
  }`,{uC:{value:col3(c2)},uA:{value:1}},true,true);
  const mCap=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float spots=smoothstep(.60,.78,fbm(vU*8.+vec2(uT*.6,-uT*.4)));
   float pulse=.8+.35*sin(uT*6.+vU.y*8.);
   vec3 col=mix(uC1*.85,uC2*2.2,spots)*pulse;
   gl_FragColor=vec4(col,uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:1}},true,true);

  const shrooms=[];
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3+.3,rad=(big?2.4:1.9)+(i%2)*.7;
   const sx=tgt.x+Math.cos(a)*rad,sz=tgt.z+Math.sin(a)*rad;
   const h=1.35+(i%3)*.45;
   const sg=new THREE.Group();sg.position.set(sx,0,sz);
   const stem=new THREE.Mesh(GEO.cyl,mStem);
   stem.position.y=h*.5;stem.scale.set(.22,h,.22);
   const cap=new THREE.Mesh(GEO.sph,mCap);
   cap.position.y=h;cap.scale.set(.95,.46,.95);
   sg.add(stem,cap);sg.scale.setScalar(.01);
   g.add(sg);
   shrooms.push({grp:sg,cap,h,pos:V3(sx,h,sz)});
  }

  await B.tw(520,p=>{
   mCap.uniforms.uT.value=p*4;
   shrooms.forEach((s,i)=>{
    const lp=Math.max(0,Math.min(1,(p-i*.06)/.62));
    const sc=lp<.8?lp/.8*1.12:1.12-(lp-.8)/.2*.12;
    s.grp.scale.setScalar(Math.max(.01,sc));
   });
   if(Math.random()<.55)B.pfx(tgt,{n:3,col:c2,col2:c1,sp:2.6,up:2.8,g:-.6,drag:1.4,life:520,size:.18});
  },B.easeOut);

  // Éclosion -> nuage de spores violet-vert tournoyant
  const mCloud=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float ang=atan(q.y,q.x)+uT*1.8-r*2.4;
   vec2 sp=vec2(cos(ang),sin(ang))*r*2.5;
   float n=fbm(sp+vec2(uT*.7,-uT*.5));
   float mask=smoothstep(1.,.18,r)*smoothstep(.25,.78,n);
   vec3 col=mix(uC1,uC2,fbm(sp*1.8+3.))*1.65;
   gl_FragColor=vec4(col,mask*uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
  const clouds=[];
  for(let k=0;k<3;k++){
   const cl=new THREE.Mesh(GEO.plane,mCloud);
   cl.rotation.x=-Math.PI/2;
   cl.position.set(tgt.x,.45+k*.75,tgt.z);
   cl.scale.setScalar(.5);
   g.add(cl);clouds.push(cl);
  }

  B.flash(c2,.24,220);B.shake(.25,360);
  shrooms.forEach(s=>{
   if(window.Vfx)Vfx.ring(s.pos,c2,1.6,380);
   B.pfx(s.pos,{n:10,col:c2,col2:c1,sp:3.6,up:3.8,g:-.8,drag:1.5,life:640,size:.22});
  });

  await B.tw(680,p=>{
   mCap.uniforms.uT.value=4+p*6;
   mCloud.uniforms.uT.value=p*5;
   mCloud.uniforms.uA.value=Math.sin(p*Math.PI)*.92;
   clouds.forEach((cl,k)=>{
    cl.scale.setScalar((big?4.8:3.8)*(0.55+p*.65)-k*.45);
    cl.rotation.z=(k%2===0?1:-1)*p*3.2;
   });
   shrooms.forEach(s=>{s.cap.scale.set(.95+Math.sin(p*18)*.15,.46,.95+Math.sin(p*18)*.15)});
   if(p>.42&&!hitDone){
    doHit();
    fs.forEach(f=>{
     if(window.Vfx)Vfx.ring(B.wp(f,.7),c1,3.2,460);
     B.pfx(B.wp(f,1.1),{n:12,col:c1,col2:c2,sp:3.8,up:2.6,g:-.5,drag:1.4,life:620,size:.22});
    });
   }
   if(Math.random()<.7)B.pfx(tgt.clone().add(V3((Math.random()-.5)*4,1.1,(Math.random()-.5)*4)),{n:3,col:c2,col2:c1,sp:2.2,up:2.4,g:-.9,drag:1.3,life:520,size:.19});
  },B.easeIO);

  await B.tw(280,p=>{
   mStem.uniforms.uA.value=1-p;mCap.uniforms.uA.value=1-p;
   shrooms.forEach(s=>s.grp.scale.setScalar(Math.max(.01,1-p)));
  },B.easeIn);
 }finally{
  doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g);
 }
}

/* ============================================================================
   3. ESSAIM DE FEUILLES-LAMES (Cyclone de 24 feuilles-rasoirs émeraude)
   ============================================================================ */
async function essaimDeFeuillesLames(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,uPos=B.upos(u),tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.1):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#10b981';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#a7f3d0';
 const restore=moodLight('#059669',.50,.46);
 const g=B.grp();
 let hitDone=false;
 const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,tgt);
  m.fly=1;
  B.pose(u,{b:-.35,r:-1.1,l:-1.1},300);
  await B.tw(320,p=>{m.inner.position.y=(big?3.6:2.9)*p},B.easeOut);
  B.jaw(u,1);

  // Shader feuille-rasoir effilée avec arête lumineuse
  const mLeaf=mkSh(`uniform vec3 uC1,uC2;uniform float uA;void main(){
   vec2 q=vU*2.-1.;
   float shape=abs(q.x)*1.9+abs(q.y)*.85;
   if(shape>1.)discard;
   float edge=smoothstep(.65,1.,shape);
   float rib=smoothstep(.16,.0,abs(q.x));
   vec3 col=mix(uC1,uC2,edge*.85+rib*.55)*1.7;
   gl_FragColor=vec4(col,uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uA:{value:1}});

  // Funnel de vent léger
  const mWind=mkSh(`${GLSL_N}uniform vec3 uC;uniform float uT,uA;void main(){
   float streak=smoothstep(.45,.88,fbm(vec2(vU.x*9.+uT*6.,vU.y*3.-uT*2.)));
   float fade=sin(vU.y*3.14159);
   gl_FragColor=vec4(uC*1.5,streak*fade*uA);
  }`,{uC:{value:col3(c2)},uT:{value:0},uA:{value:0}});
  const wind=new THREE.Mesh(GEO.cone,mWind);
  wind.position.set(tgt.x,2.2,tgt.z);wind.scale.set(big?3.2:2.5,4.4,big?3.2:2.5);
  g.add(wind);

  const leaves=[];
  for(let i=0;i<24;i++){
   const lf=new THREE.Mesh(GEO.plane,mLeaf);
   lf.scale.set(.32,.72,1);
   g.add(lf);
   leaves.push({
    mesh:lf,a0:(i/24)*Math.PI*2,h0:.3+(i%8)*.46,
    rad:(big?3.2:2.5)-(i%4)*.35,spd:9.5+(i%5)*1.4
   });
  }

  // Phase 1 : l'essaim se forme autour du lanceur puis fonce en cyclone sur les cibles
  await B.tw(880,p=>{
   const cx=uPos.x+(tgt.x-uPos.x)*Math.min(1,p*1.65);
   const cz=uPos.z+(tgt.z-uPos.z)*Math.min(1,p*1.65);
   const tight=p<.45?1:(1-(p-.45)*.62);
   wind.position.set(cx,2.1,cz);
   mWind.uniforms.uT.value=p*5;
   mWind.uniforms.uA.value=Math.sin(p*Math.PI)*.55;
   leaves.forEach((l,i)=>{
    const ang=l.a0+p*l.spd;
    const r=l.rad*tight;
    const y=l.h0+Math.sin(p*10+i)*.45;
    l.mesh.position.set(cx+Math.cos(ang)*r,y,cz+Math.sin(ang)*r);
    l.mesh.rotation.set(Math.sin(ang)*.7,ang+Math.PI/2,p*14+i);
   });
   if(p>.45&&Math.random()<.75){
    const rf=fs[Math.floor(Math.random()*fs.length)];
    if(rf){
     B.pfx(B.wp(rf,.9),{n:3,col:c2,col2:c1,sp:4.2,up:2.0,g:1,drag:1.4,life:320,size:.17});
     if(window.Vfx&&Math.random()<.35)Vfx.ring(B.wp(rf,1),c2,1.9,260);
    }
   }
   if(p>.72&&!hitDone){
    doHit();B.flash(c2,.28,220);B.shake(big?.42:.3,360);
   }
  },B.easeIO);

  // Phase 2 : dispersion explosive des feuilles-lames + atterrissage
  fs.forEach(f=>{
   if(window.Vfx)Vfx.ring(B.wp(f,.9),c1,big?4.0:3.2,460);
   B.pfx(B.wp(f,1.1),{n:14,col:c1,col2:c2,sp:5.6,up:3.4,g:2,drag:1.3,life:520,size:.21});
  });
  await B.tw(340,p=>{
   m.inner.position.y=(big?3.6:2.9)*(1-p);
   mLeaf.uniforms.uA.value=1-p;
   leaves.forEach(l=>{
    const d=l.mesh.position.clone().sub(tgt).normalize();
    l.mesh.position.addScaledVector(d,.22);
    l.mesh.rotation.z+=.35;
   });
  },B.easeIn);
 }finally{
  doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g);
 }
}

/* ============================================================================
   4. LIANES ÉTRANGLEUSES (8 lianes torsadées + éclosion florale explosive)
   ============================================================================ */
async function lianesEtrangleuses(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,.2):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#22c55e';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#f43f5e';
 const restore=moodLight('#166534',.45,.44);
 const g=B.grp();
 let hitDone=false;
 const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,tgt);
  B.pose(u,{b:.45,r:.5,l:.5},240);
  B.hopU(u,.65,240);

  // 8 lianes torsadées jaillissant du sol pour enserrer les ennemis
  const mVine=mkSh(`${GLSL_N}uniform vec3 uC;uniform float uA;void main(){
   float bark=fbm(vec2(vU.x*5.,vU.y*12.));
   vec3 col=mix(vec3(.07,.24,.1),uC*1.4,bark);
   gl_FragColor=vec4(col,uA);
  }`,{uC:{value:col3(c1)},uA:{value:1}},true,true);

  const vines=[];
  for(let i=0;i<8;i++){
   const a=(i/8)*Math.PI*2;
   const r0=big?2.9:2.3;
   const vGrp=new THREE.Group();
   vGrp.position.set(tgt.x+Math.cos(a)*r0,0,tgt.z+Math.sin(a)*r0);
   const stalk=new THREE.Mesh(GEO.cyl,mVine);
   stalk.position.y=1.4;stalk.scale.set(.15,2.8,.15);
   const coil=new THREE.Mesh(GEO.torus,mVine);
   coil.position.y=1.4;coil.scale.set(.42,.42,.42);coil.rotation.x=Math.PI/2;
   vGrp.add(stalk,coil);
   vGrp.scale.set(.1,.01,.1);
   g.add(vGrp);
   vines.push({grp:vGrp,a,r0,coil});
  }

  // Bourgeon central prêt à éclore
  const mBud=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float n=fbm(vU*5.+uT*1.5);
   vec3 col=mix(uC1,uC2,n*.7+.2)*1.65;
   gl_FragColor=vec4(col,uA);
  }`,{uC1:{value:col3(c2)},uC2:{value:col3('#fde047')},uT:{value:0},uA:{value:0}});
  const bud=new THREE.Mesh(GEO.sph,mBud);
  bud.position.set(tgt.x,.6,tgt.z);bud.scale.setScalar(.1);
  g.add(bud);

  // Phase 1 : surgissement + constriction en spirale
  await B.tw(640,p=>{
   const r=1-p*.62;
   vines.forEach((v,i)=>{
    const ang=v.a+p*2.6;
    v.grp.position.set(tgt.x+Math.cos(ang)*v.r0*r,0,tgt.z+Math.sin(ang)*v.r0*r);
    v.grp.scale.set(1,Math.max(.02,p*1.15),1);
    v.grp.rotation.set(Math.sin(ang)*.45,ang,-Math.cos(ang)*.45);
    v.coil.rotation.z=p*9+i;
   });
   bud.scale.setScalar(.1+p*(big?1.15:.9));
   mBud.uniforms.uA.value=p;mBud.uniforms.uT.value=p*4;
   if(Math.random()<.55)B.pfx(tgt.clone().add(V3(0,.8,0)),{n:3,col:c1,col2:'#bbf7d0',sp:2.4,up:2.5,g:2,drag:1.4,life:420,size:.17});
  },B.easeOut);

  B.shake(.28,260);
  await B.wait(120);

  // Phase 2 : éclosion florale explosive (8 pétales géants + flash)
  const mPetal=mkSh(`uniform vec3 uC1,uC2;uniform float uA;void main(){
   vec2 q=vU*2.-1.;
   float r=length(vec2(q.x*1.45,q.y*.95));
   if(r>1.)discard;
   vec3 col=mix(uC2,uC1,smoothstep(.15,.9,r))*1.8;
   gl_FragColor=vec4(col,smoothstep(1.,.72,r)*uA);
  }`,{uC1:{value:col3(c2)},uC2:{value:col3('#fef08a')},uA:{value:1}});
  const petals=[];
  for(let i=0;i<8;i++){
   const pMesh=new THREE.Mesh(GEO.plane,mPetal);
   pMesh.position.set(tgt.x,.95,tgt.z);
   pMesh.scale.set(big?1.6:1.25,big?2.4:1.9,1);
   g.add(pMesh);petals.push({mesh:pMesh,a:(i/8)*Math.PI*2});
  }

  B.jaw(u,1);B.flash(c2,.34,260);B.shake(big?.5:.36,420);
  doHit();
  fs.forEach(f=>{
   if(window.Vfx)Vfx.ring(B.wp(f,.7),c2,big?4.4:3.4,500);
   B.pfx(B.wp(f,1),{n:16,col:c2,col2:'#fef08a',sp:5.5,up:4.5,g:2.5,drag:1.2,life:580,size:.23});
  });

  await B.tw(480,p=>{
   bud.scale.setScalar(1.15*(1+p*1.4));
   mBud.uniforms.uA.value=1-p;
   mVine.uniforms.uA.value=1-p;
   mPetal.uniforms.uA.value=1-p*.95;
   petals.forEach(pt=>{
    const dist=.4+p*(big?2.8:2.2);
    pt.mesh.position.set(tgt.x+Math.cos(pt.a)*dist,.95+p*.6,tgt.z+Math.sin(pt.a)*dist);
    pt.mesh.rotation.order='YXZ';
    pt.mesh.rotation.set(-Math.PI/2+(.45-p*.55),pt.a,0);
   });
  },B.easeOut);
 }finally{
  doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g);
 }
}

/* ============================================================================
   5. PLUIE DE CRISTAUX ÉMERAUDE (12 géodes plantées + résonance en onde verte)
   ============================================================================ */
async function pluieDeCristauxEmeraude(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,.2):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#10b981';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#6ee7b7';
 const restore=moodLight('#047857',.44,.42);
 const g=B.grp();
 let hitDone=false;
 const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,tgt);
  m.fly=1;
  B.pose(u,{b:-.4,r:-1.1,l:-1.1},320);

  // Halo prismatique céleste au-dessus des ennemis
  const mHalo=mkSh(`uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.),.45)*1.8,uA);}`,{uC:{value:col3(c2)},uA:{value:0}});
  const halo=new THREE.Mesh(GEO.torus,mHalo);
  halo.rotation.x=Math.PI/2;halo.position.set(tgt.x,7.6,tgt.z);halo.scale.setScalar(.3);
  g.add(halo);

  await B.tw(340,p=>{
   m.inner.position.y=(big?5.2:4.2)*p;
   halo.scale.setScalar(.3+p*(big?3.6:2.9));
   halo.rotation.z=p*4;mHalo.uniforms.uA.value=p*.9;
  },B.easeOut);
  B.jaw(u,1);

  // 12 cristaux d'émeraude qui tombent et se plantent dans le sol
  const mGem=mkSh(`uniform vec3 uC1,uC2;uniform float uGlow,uA;void main(){
   float facet=abs(sin(vU.x*18.84))*.45+vU.y*.55;
   vec3 col=mix(uC1,uC2,facet)*(.95+uGlow*1.4);
   gl_FragColor=vec4(col,uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uGlow:{value:.35},uA:{value:1}},true,true);

  const gems=[];
  for(let i=0;i<12;i++){
   const a=(i/12)*Math.PI*2+(i%2)*.25,rad=(big?3.4:2.7)*(.38+(i%3)*.32);
   const gx=tgt.x+Math.cos(a)*rad,gz=tgt.z+Math.sin(a)*rad;
   const gm=new THREE.Mesh(GEO.shard,mGem);
   gm.position.set(gx,8.2,gz);
   gm.scale.set(big?1.25:1.0,big?1.45:1.15,big?1.25:1.0);
   gm.rotation.set(Math.PI+(Math.random()-.5)*.32,a,(Math.random()-.5)*.32);
   g.add(gm);
   gems.push({mesh:gm,gx,gz,t0:i*.048,landed:false});
  }

  await B.tw(680,p=>{
   halo.rotation.z=4+p*6;
   gems.forEach(o=>{
    const lp=Math.max(0,Math.min(1,(p-o.t0)/.36));
    if(lp>0){
     o.mesh.position.y=8.2*(1-lp*lp)+.05;
     if(lp>=1&&!o.landed){
      o.landed=true;
      o.mesh.rotation.x=(Math.random()-.5)*.28; // pointe vers le haut après impact
      B.pfx(V3(o.gx,.3,o.gz),{n:6,col:c2,col2:'#ffffff',sp:3.2,up:3.8,g:6,drag:1.2,life:380,size:.17});
      if(window.Vfx&&Math.random()<.5)Vfx.ring(V3(o.gx,.1,o.gz),c2,1.6,300);
     }
    }
   });
  },B.easeIn);

  // Résonance harmonique + onde verte dévastatrice
  const mWave=mkSh(`uniform vec3 uC1,uC2;uniform float uP,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float ring1=smoothstep(.16,.0,abs(r-uP));
   float ring2=smoothstep(.14,.0,abs(r-max(0.,uP-.25)))*.7;
   vec3 col=mix(uC1,uC2,ring1)*2.1;
   gl_FragColor=vec4(col,(ring1+ring2)*uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uP:{value:0},uA:{value:1}});
  const wave=new THREE.Mesh(GEO.plane,mWave);
  wave.rotation.x=-Math.PI/2;wave.position.set(tgt.x,.12,tgt.z);
  wave.scale.setScalar(big?6.2:4.8);
  g.add(wave);

  B.flash(c2,.34,260);B.shake(big?.48:.34,420);
  doHit();
  fs.forEach(f=>{
   if(window.Vfx)Vfx.ring(B.wp(f,.3),c1,big?4.6:3.5,520);
   B.pfx(B.wp(f,1),{n:14,col:c2,col2:c1,sp:5.2,up:4.4,g:4,drag:1.2,life:540,size:.22});
  });

  await B.tw(480,p=>{
   m.inner.position.y=(big?5.2:4.2)*(1-p);
   mGem.uniforms.uGlow.value=.35+Math.sin(p*Math.PI)*1.9;
   mGem.uniforms.uA.value=1-Math.max(0,(p-.55)/.45);
   mHalo.uniforms.uA.value=.9*(1-p);
   mWave.uniforms.uP.value=p;mWave.uniforms.uA.value=1-p*.85;
  },B.easeOut);
 }finally{
  doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g);
 }
}

/* ============================================================================
   6. COLOSSE DE RONCES (Vague d'épines géantes courbées + graines explosives)
   ============================================================================ */
async function colosseDeRonces(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,uPos=B.upos(u),tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,.5):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#65a30d';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#ef4444';
 const restore=moodLight('#3f6212',.46,.42);
 const g=B.grp();
 let hitDone=false;
 const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,tgt);
  B.jaw(u,1);B.pose(u,{b:.4,r:-.8,l:-.8},260);
  const dir=tgt.clone().sub(uPos);dir.y=0;
  const dist=Math.max(4.5,dir.length());dir.normalize();
  const ang=Math.atan2(dir.x,dir.z);

  // Vague organique de 14 épines géantes courbées en 2 rangées
  const mThorn=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uA;void main(){
   float n=fbm(vec2(vU.x*4.,vU.y*8.));
   vec3 base=mix(vec3(.14,.18,.08),uC1,.55*n);
   vec3 tip=mix(base,uC2*1.75,smoothstep(.55,.98,vU.y));
   gl_FragColor=vec4(tip,uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uA:{value:1}},true,true);

  const thorns=[];
  for(let i=0;i<14;i++){
   const row=i%2===0?1:-1,step=Math.floor(i/2)/6;
   const lat=row*(.75+step*.65);
   const tx=uPos.x+dir.x*(1.1+step*dist)-dir.z*lat;
   const tz=uPos.z+dir.z*(1.1+step*dist)+dir.x*lat;
   const th=new THREE.Mesh(GEO.shard,mThorn);
   th.position.set(tx,-1.8,tz);
   th.rotation.order='YXZ';
   th.rotation.set(.52,ang+row*.22,row*.28);
   const sc=(big?1.5:1.2)+step*.75;
   th.scale.set(sc*.75,sc*1.45,sc*.75);
   g.add(th);
   thorns.push({mesh:th,t0:step*.55,tx,tz,fired:false});
  }

  // 6 graines explosives projetées en cloche parabolique
  const mSeed=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float pulse=.75+.35*sin(uT*16.+vU.y*10.);
   vec3 col=mix(uC1,uC2,fbm(vU*6.+uT))*1.9*pulse;
   gl_FragColor=vec4(col,uA);
  }`,{uC1:{value:col3('#facc15')},uC2:{value:col3(c2)},uT:{value:0},uA:{value:1}});

  const seeds=[];
  for(let i=0;i<6;i++){
   const sd=new THREE.Mesh(GEO.sph,mSeed);
   sd.scale.setScalar(.28);sd.position.copy(B.mouthP(u));
   const ft=fs[i%fs.length],tp=ft?B.wp(ft,.7):tgt.clone();
   tp.x+=(Math.random()-.5)*1.4;tp.z+=(Math.random()-.5)*1.4;
   g.add(sd);
   seeds.push({mesh:sd,p0:B.mouthP(u),p1:tp,t0:.12+i*.08,boom:false});
  }

  await B.tw(820,p=>{
   mSeed.uniforms.uT.value=p*6;
   thorns.forEach(o=>{
    const lp=Math.max(0,Math.min(1,(p-o.t0)/.3));
    if(lp>0){
     const e=1-Math.pow(1-lp,3);
     o.mesh.position.y=-1.8+e*1.85;
     if(!o.fired){
      o.fired=true;
      B.pfx(V3(o.tx,.2,o.tz),{n:5,col:c1,col2:'#365314',sp:2.8,up:3.8,g:8,drag:1.2,life:400,size:.18});
     }
    }
   });
   seeds.forEach(s=>{
    const lp=Math.max(0,Math.min(1,(p-s.t0)/.42));
    if(lp>0&&!s.boom){
     s.mesh.position.lerpVectors(s.p0,s.p1,lp);
     s.mesh.position.y+=Math.sin(lp*Math.PI)*(big?4.2:3.2);
     s.mesh.scale.setScalar(.28+lp*.22);
     if(lp>=1){
      s.boom=true;s.mesh.visible=false;
      if(window.Vfx)Vfx.ring(s.p1,c2,2.4,360);
      B.pfx(s.p1,{n:11,col:c2,col2:'#bef264',sp:4.8,up:4.0,g:5,drag:1.2,life:480,size:.22});
      B.shake(.22,180);
     }
    }
   });
   if(p>.68&&!hitDone){
    doHit();B.flash(c2,.3,240);B.shake(big?.46:.32,380);
   }
  },B.easeOut);

  fs.forEach(f=>{
   if(window.Vfx)Vfx.ring(B.wp(f,.6),c1,big?4.2:3.2,480);
  });
  await B.tw(320,p=>{
   mThorn.uniforms.uA.value=1-p;
   thorns.forEach(o=>{o.mesh.position.y-=p*.09});
  },B.easeIn);
 }finally{
  doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();clean(g);
 }
}


 /* === EXPANSION cine_exp_ombre.js === */
/* ============================================================================
   EXTENSION CINÉMATIQUES OMBRE / SANG / SPECTRAL / NÉANT (6 chorégraphies)
   Compatible cinematiques.js (ensureGeo, GEO, mkSh, GLSL_N, moodLight, clean, col3, V3, B.*, Vfx.ring)
   ============================================================================ */

/* ----------------------------------------------------------------------------
   1. LUNE DE SANG (Lune cramoisie géante + pluie de lames de sang)
   ---------------------------------------------------------------------------- */
async function luneDeSang(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,s=B.side(u),cPos=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#9e0b22',.24,.20);
 const g=B.grp();
 let hitDone=false;
 const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,cPos);
  m.fly=1;
  const hSky=big?4.2:3.4;

  // Lune Rouge Sang géante derrière l'arène + halo cramoisi
  const mMoon=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float n=fbm(vU*6.+vec2(uT*.15,0.));
   float crat=smoothstep(.35,.78,fbm(vU*12.+3.1));
   vec3 c=mix(vec3(.22,.01,.04),vec3(.95,.08,.18),n*.75+.25)+vec3(.6,.05,.08)*crat*.5;
   gl_FragColor=vec4(c*1.45,uA);
  }`,{uT:{value:0},uA:{value:0}},false,true);
  const moon=new THREE.Mesh(GEO.sph,mMoon);
  const mx=cPos.x-s*3.2,mz=-8.2;
  moon.position.set(mx,-2.2,mz);moon.scale.setScalar(big?4.4:3.6);g.add(moon);

  const mHalo=mkSh(`uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float a=pow(1.-r,1.9)*(.82+.18*sin(uT*5.+atan(q.y,q.x)*8.))*uA;
   gl_FragColor=vec4(vec3(1.,.12,.22)*1.5,clamp(a,0.,1.));
  }`,{uT:{value:0},uA:{value:0}});
  const halo=new THREE.Mesh(GEO.plane,mHalo);
  halo.position.copy(moon.position);halo.scale.setScalar(big?8.2:6.8);g.add(halo);

  // Lever de la Lune + envol du dragon
  B.jaw(u,1);
  await B.tw(560,p=>{
   m.inner.position.y=hSky*p;
   const my=-1.8+p*(big?7.4:6.6);
   moon.position.y=my;halo.position.set(mx,my,mz+.2);
   if(B.T3&&B.T3.camera)halo.lookAt(B.T3.camera.position);
   mMoon.uniforms.uT.value=p*2;mMoon.uniforms.uA.value=Math.min(1,p*1.4);
   mHalo.uniforms.uT.value=p*2;mHalo.uniforms.uA.value=Math.min(.85,p*1.2);
  },B.easeOut);

  // Pluie de 14 lames cramoisies tombant vers les ennemis
  const mBlade=mkSh(`uniform float uA;void main(){
   float edge=smoothstep(.0,.5,vU.y);
   vec3 c=mix(vec3(1.,.15,.22),vec3(1.,.85,.85),edge*.65)*1.8;
   gl_FragColor=vec4(c,uA);
  }`,{uA:{value:1}});
  const blades=[];
  for(let i=0;i<14;i++){
   const tgtF=fs[i%Math.max(1,fs.length)];
   const ep=tgtF?B.wp(tgtF,.4):cPos.clone();
   ep.x+=(Math.random()-.5)*2.6;ep.z+=(Math.random()-.5)*2.2;
   const sp=V3(ep.x-s*2.8+(Math.random()-.5)*2,8.5+Math.random()*2.5,ep.z-2.5);
   const bm=new THREE.Mesh(GEO.shard,mBlade);
   bm.scale.set(.55,big?1.9:1.5,.22);bm.position.copy(sp);
   bm.quaternion.setFromUnitVectors(V3(0,1,0),ep.clone().sub(sp).normalize());
   g.add(bm);
   blades.push({m:bm,sp,ep,d:i*.042,hit:false});
  }

  B.flash('#cc0022');B.shake(big?960:720);
  await B.tw(680,p=>{
   mMoon.uniforms.uT.value=2+p*3;mHalo.uniforms.uT.value=2+p*3;
   for(const b of blades){
    const lp=Math.max(0,Math.min(1,(p-b.d)/.38));
    b.m.position.lerpVectors(b.sp,b.ep,lp*lp);
    b.m.visible=lp>0&&lp<1;
    if(lp>=1&&!b.hit){
     b.hit=true;
     if(window.Vfx)Vfx.ring(b.ep,'#dc143c',big?4.2:3.2,420);
     B.pfx(b.ep,{n:10,col:'#ff1a3c',col2:'#4a0010',sp:8,up:4,g:12,drag:.88,life:460,size:.18,bn:1});
    }
   }
   if(p>.34&&!hitDone){doHit();fs.forEach(x=>B.hopU(x,big?1.1:.8,420))}
   if(p>.72){const k=1-(p-.72)/.28;mMoon.uniforms.uA.value=k;mHalo.uniforms.uA.value=k*.85;mBlade.uniforms.uA.value=k}
  },B.lin);

  B.jaw(u,0);
  await B.tw(280,p=>m.inner.position.y=hSky*(1-p),B.easeIn);
 }finally{
  doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;
  clean(g);restore();
 }
}

/* ----------------------------------------------------------------------------
   2. FAUCHEUSE SPECTRALE (Croissant de faux géant tournoyant à l'horizontale)
   ---------------------------------------------------------------------------- */
async function faucheuseSpectrale(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,s=B.side(u),dir=-s,cPos=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#4a0e78',.26,.24);
 const g=B.grp();
 let hitDone=false;
 const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,cPos);
  await B.pose(u,{r:-1.4,l:-1.4,b:-.5},240);
  B.jaw(u,1);

  // Croissant de faux d'énergie violet-noir (SDF croissant + FBM fumée spectrale)
  const mScythe=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);
   float outC=smoothstep(.96,.78,r);
   float inC=smoothstep(.52,.72,length(q-vec2(.28,.08)));
   float cres=outC*inC;
   if(cres<.02)discard;
   float n=fbm(vU*7.+vec2(uT*4.,-uT*2.5));
   float edge=smoothstep(.76,.93,r)*inC;
   vec3 col=mix(vec3(.12,.02,.22),vec3(.68,.18,1.),n*.75+.25)+vec3(.95,.82,1.)*edge*1.8;
   gl_FragColor=vec4(col*1.55,clamp(cres*(.75+n*.35)*uA,0.,1.));
  }`,{uT:{value:0},uA:{value:0}});
  const scytheG=new THREE.Group();g.add(scytheG);
  const blade=new THREE.Mesh(GEO.plane,mScythe);
  blade.rotation.x=-Math.PI/2;
  blade.scale.setScalar(big?6.4:5.1);
  scytheG.add(blade);

  // Anneau de sillage spectral autour de la faux
  const mTrail=mkSh(`uniform float uA;void main(){
   gl_FragColor=vec4(vec3(.62,.15,1.)*1.7,uA*.65);
  }`,{uA:{value:0}});
  const trail=new THREE.Mesh(GEO.torus,mTrail);
  trail.rotation.x=Math.PI/2;trail.scale.setScalar(big?5.6:4.5);
  scytheG.add(trail);

  const p0=B.upos(u).clone();p0.y=1.65;
  const p1=cPos.clone();p1.x+=dir*3.2;p1.y=1.65;
  scytheG.position.copy(p0);

  await B.pose(u,{r:.45,l:.45,b:.32},120);
  B.flash('#7e22ce');B.shake(big?980:740);

  // Rotation horizontale ultra-rapide sur toute la ligne ennemie (aller + retour tranchant)
  await B.tw(780,p=>{
   const sweep=p<.55?p/.55:1-(p-.55)/.45*.65;
   scytheG.position.lerpVectors(p0,p1,sweep);
   scytheG.rotation.y=p*Math.PI*7.5*dir;
   const a=p<.12?p/.12:p>.8?(1-p)/.2:1;
   mScythe.uniforms.uT.value=p*4;mScythe.uniforms.uA.value=a;
   mTrail.uniforms.uA.value=a;
   if(p>.28&&!hitDone){
    doHit();
    fs.forEach(x=>{
     const xp=B.wp(x,1.1);
     if(window.Vfx)Vfx.ring(xp,'#a855f7',big?5.2:3.8,520);
     B.pfx(xp,{n:18,col:'#c084fc',col2:'#1e0536',sp:11,up:4.5,g:9,drag:.86,life:520,size:.22,bn:1});
     B.hopU(x,big?1.15:.85,440);
    });
   }
  },B.lin);
 }finally{
  doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;
  clean(g);restore();
 }
}

/* ----------------------------------------------------------------------------
   3. PORTAIL DES ÂMES (3 portails spectraux + 12 esprits/feux follets)
   ---------------------------------------------------------------------------- */
async function portailDesAmes(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,s=B.side(u),cPos=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#2e1a66',.28,.26);
 const g=B.grp();
 let hitDone=false;
 const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,cPos);
  await B.pose(u,{r:-1.2,l:-1.2,b:-.4},220);
  B.jaw(u,1);

  // 3 portails spectraux verticaux en arc devant le lanceur
  const mPort=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float ang=atan(q.y,q.x)+uT*3.2+r*3.;
   float sw=fbm(vec2(ang*2.,r*4.-uT*2.5));
   float rim=smoothstep(.45,.95,r);
   vec3 col=mix(vec3(.04,.02,.12),vec3(.25,.95,.95),rim*.7+sw*.4)+vec3(.65,.25,1.)*rim*.9;
   gl_FragColor=vec4(col*1.45,smoothstep(1.,.72,r)*uA);
  }`,{uT:{value:0},uA:{value:0}});

  const uP=B.upos(u),portals=[];
  const pOff=[[-s*1.2,2.4,-2.6],[-s*1.8,2.9,0],[-s*1.2,2.4,2.6]];
  for(const o of pOff){
   const pm=new THREE.Mesh(GEO.plane,mPort);
   pm.position.set(uP.x+o[0],o[1],uP.z+o[2]);
   pm.lookAt(cPos.x,o[1],cPos.z);
   pm.scale.set(.05,.05,1);
   g.add(pm);portals.push(pm);
  }

  // Ouverture des 3 portails
  await B.tw(360,p=>{
   mPort.uniforms.uT.value=p*2;mPort.uniforms.uA.value=p;
   portals.forEach(pm=>pm.scale.set(1.4*p,2.4*p,1));
  },B.easeOut);

  // 12 esprits / feux follets qui surgissent et foncent en sinusoïde sur les ennemis
  const mWisp=mkSh(`uniform float uA;void main(){
   gl_FragColor=vec4(vec3(.45,1.,.96)*1.8,uA);
  }`,{uA:{value:1}});
  const wisps=[];
  for(let i=0;i<12;i++){
   const src=portals[i%3].position.clone();
   const tgtF=fs[i%Math.max(1,fs.length)];
   const dst=tgtF?B.wp(tgtF,1.0):cPos.clone();
   const wg=new THREE.Group();
   const hd=new THREE.Mesh(GEO.sph,mWisp);hd.scale.setScalar(.26);wg.add(hd);
   const tl=new THREE.Mesh(GEO.cone,mWisp);tl.scale.set(.22,1.15,.22);tl.rotation.x=-Math.PI/2;tl.position.z=-.6;wg.add(tl);
   wg.position.copy(src);g.add(wg);
   wisps.push({g:wg,src,dst,d:i*.045,ph:i*1.9,amp:(i%2?1:-1)*(.9+Math.random()*.7),hit:false});
  }

  B.shake(big?880:640);
  await B.tw(780,p=>{
   mPort.uniforms.uT.value=2+p*4;
   for(const w of wisps){
    const lp=Math.max(0,Math.min(1,(p-w.d)/.48));
    w.g.visible=lp>0&&lp<1;
    if(lp>0&&lp<1){
     const cur=V3().lerpVectors(w.src,w.dst,lp);
     const wob=Math.sin(lp*Math.PI*2.5+w.ph)*w.amp*(1-lp);
     cur.y+=Math.sin(lp*Math.PI)*1.5+wob*.45;cur.z+=wob;
     w.g.lookAt(w.dst);w.g.position.copy(cur);
    }
    if(lp>=1&&!w.hit){
     w.hit=true;
     if(window.Vfx)Vfx.ring(w.dst,'#38f8e8',big?3.6:2.8,380);
     B.pfx(w.dst,{n:10,col:'#67e8f9',col2:'#7c3aed',sp:9,up:4.5,g:8,drag:.86,life:440,size:.18,bn:1});
    }
   }
   if(p>.42&&!hitDone){doHit();B.flash('#5eead4');fs.forEach(x=>B.hopU(x,big?1.05:.75,400))}
   if(p>.76){
    const k=1-(p-.76)/.24;
    mPort.uniforms.uA.value=k;portals.forEach(pm=>pm.scale.set(1.4*k,2.4*k,1));
   }
  },B.lin);
 }finally{
  doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;
  clean(g);restore();
 }
}

/* ----------------------------------------------------------------------------
   4. GRAVITÉ ZÉRO NÉANT (Lévitation anti-gravité violette + écrasement au sol)
   ---------------------------------------------------------------------------- */
async function graviteZeroNeant(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#2c0a5e',.22,.20);
 const g=B.grp();
 let hitDone=false;
 const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,cPos);
  m.fly=1;
  const hSky=big?4.4:3.4;

  // Champ anti-gravité violet au sol + cylindre de distorsion
  const mField=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float rings=sin(r*24.-uT*8.)*.5+.5;
   float n=fbm(vU*5.+uT);
   vec3 col=mix(vec3(.28,.05,.65),vec3(.78,.42,1.),rings*.65+n*.35)*1.6;
   gl_FragColor=vec4(col,smoothstep(1.,.6,r)*(.35+rings*.55)*uA);
  }`,{uT:{value:0},uA:{value:0}});
  const disc=new THREE.Mesh(GEO.plane,mField);
  disc.rotation.x=-Math.PI/2;disc.position.set(cPos.x,.1,cPos.z);
  disc.scale.setScalar(big?5.8:4.6);g.add(disc);

  const mCyl=mkSh(`uniform float uT,uA;void main(){
   float band=sin(vU.y*16.-uT*10.)*.5+.5;
   float fade=sin(vU.y*3.14159);
   gl_FragColor=vec4(vec3(.58,.22,1.)*1.4,band*fade*uA*.55);
  }`,{uT:{value:0},uA:{value:0}});
  const cyl=new THREE.Mesh(GEO.cyl,mCyl);
  cyl.position.set(cPos.x,3.2,cPos.z);cyl.scale.set(big?4.4:3.5,6.4,big?4.4:3.5);g.add(cyl);

  // Phase 1 : Lévitation des ennemis dans le champ anti-gravité
  B.jaw(u,1);
  fs.forEach(x=>{
   B.hopU(x,big?3.2:2.5,820);
   B.pfx(B.wp(x,.5),{n:12,col:'#c084fc',col2:'#4c1d95',sp:3.5,up:6.5,g:-4,drag:.95,life:720,size:.18,bn:0});
  });
  await B.tw(620,p=>{
   m.inner.position.y=hSky*p;
   mField.uniforms.uT.value=p*3;mField.uniforms.uA.value=Math.min(1,p*1.6);
   mCyl.uniforms.uT.value=p*3;mCyl.uniforms.uA.value=Math.min(1,p*1.5);
  },B.easeOut);

  // Phase 2 : Inversion gravitationnelle -> écrasement violent au sol !
  const mSlam=mkSh(`uniform float uA;void main(){
   gl_FragColor=vec4(vec3(.75,.28,1.)*1.9,uA);
  }`,{uA:{value:.95}});
  const slamRing=new THREE.Mesh(GEO.torus,mSlam);
  slamRing.rotation.x=Math.PI/2;slamRing.position.set(cPos.x,6.2,cPos.z);
  slamRing.scale.setScalar(big?4.8:3.8);g.add(slamRing);

  await B.tw(240,p=>{
   m.inner.position.y=hSky*(1-p);
   slamRing.position.y=6.2*(1-p)+.2;
   slamRing.scale.setScalar((big?4.8:3.8)*(1-p*.35));
  },B.easeIn);

  // Impact massif + double onde de choc gravitationnelle
  B.flash('#7c3aed');B.shake(big?1150:840);doHit();
  if(window.Vfx){Vfx.ring(cPos,'#9333ea',big?14:10.5,820);Vfx.ring(cPos,'#e9d5ff',big?9:6.8,560)}
  fs.forEach(x=>B.pfx(B.wp(x,.2),{n:22,col:'#c084fc',col2:'#1e0536',sp:12,up:4,g:16,drag:.86,life:580,size:.24,bn:1}));

  await B.tw(320,p=>{
   const k=1-p;
   mField.uniforms.uA.value=k;mCyl.uniforms.uA.value=k;mSlam.uniforms.uA.value=k;
   slamRing.scale.setScalar((big?3.2:2.5)+p*4.5);
  },B.easeOut);
 }finally{
  doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;
  clean(g);restore();
 }
}

/* ----------------------------------------------------------------------------
   5. PLUIE D'OMBRES AIGUILLES (Ciel noirci + 20 aiguilles en grille géométrique)
   ---------------------------------------------------------------------------- */
async function pluieDOmbresAiguilles(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#0d061a',.16,.14);
 const g=B.grp();
 let hitDone=false;
 const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,cPos);
  await B.pose(u,{r:-1.5,l:-1.5,b:-.55},240);
  B.jaw(u,1);

  // Voile céleste noir d'encre au-dessus des ennemis
  const mSky=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float n=fbm(vU*5.+vec2(uT*.7,-uT*.5));
   vec3 c=mix(vec3(.02,.01,.05),vec3(.22,.05,.38),n*.55);
   gl_FragColor=vec4(c,smoothstep(1.,.45,r)*uA*.92);
  }`,{uT:{value:0},uA:{value:0}},true,true);
  const canopy=new THREE.Mesh(GEO.plane,mSky);
  canopy.rotation.x=Math.PI/2;canopy.position.set(cPos.x,8.2,cPos.z);
  canopy.scale.setScalar(big?7.8:6.4);g.add(canopy);

  // 20 aiguilles d'ombre pure en grille géométrique 5x4 (NormalBlending pour vrai noir + liseré violet)
  const mNeed=mkSh(`uniform float uA;void main(){
   float tip=smoothstep(.15,.95,vU.y);
   vec3 col=mix(vec3(.03,.01,.06),vec3(.55,.22,.95),tip*.45);
   gl_FragColor=vec4(col,uA);
  }`,{uA:{value:0}},true,true);
  const needles=[];
  for(let r=0;r<4;r++){
   for(let c=0;c<5;c++){
    const nx=cPos.x+(c-2)*(big?1.45:1.18);
    const nz=cPos.z+(r-1.5)*(big?1.45:1.18);
    const nm=new THREE.Mesh(GEO.shard,mNeed);
    nm.rotation.x=Math.PI;
    nm.scale.set(.32,big?2.5:2.0,.32);
    nm.position.set(nx,7.8,nz);
    g.add(nm);
    needles.push({m:nm,x:nx,z:nz,d:r*.075+c*.018,hit:false});
   }
  }

  // Apparition du ciel noir et de la grille d'aiguilles suspendues
  await B.tw(380,p=>{
   mSky.uniforms.uT.value=p*2;mSky.uniforms.uA.value=p;
   mNeed.uniforms.uA.value=p;
   needles.forEach(n=>n.m.position.y=8.6-p*.9);
  },B.easeOut);

  // Plongeon géométrique ultra-rapide par rangées
  B.shake(big?940:680);
  await B.tw(640,p=>{
   mSky.uniforms.uT.value=2+p*3;
   for(const n of needles){
    const lp=Math.max(0,Math.min(1,(p-n.d)/.24));
    n.m.position.y=7.7*(1-lp*lp)+.05;
    if(lp>=1&&!n.hit){
     n.hit=true;
     const ep=V3(n.x,.15,n.z);
     if(window.Vfx)Vfx.ring(ep,'#581c87',2.2,340);
     B.pfx(ep,{n:5,col:'#1a052e',col2:'#9333ea',sp:6,up:3.5,g:12,drag:.88,life:380,size:.16,bn:1});
    }
   }
   if(p>.28&&!hitDone){doHit();B.flash('#3b0764');fs.forEach(x=>B.hopU(x,big?.95:.7,380))}
   if(p>.74){const k=1-(p-.74)/.26;mSky.uniforms.uA.value=k;mNeed.uniforms.uA.value=k}
  },B.lin);
 }finally{
  doHit();B.jaw(u,0);m.fly=0;m.inner.position.y=0;
  clean(g);restore();
 }
}

/* ----------------------------------------------------------------------------
   6. MIROIR DU CAUCHEMAR (Éclats de miroir dimensionnel + onde psychique explosive)
   ---------------------------------------------------------------------------- */
async function miroirDuCauchemar(u,t,ap,ab,big){
 ensureGeo();
 const m=u&&u.m,cPos=(ab&&ab.t==='enemy'&&t&&!t.dead&&t.m?B.upos(t).clone().setY(1.2):B.center(u)),fs=(ab&&ab.t==='enemy'&&t&&!t.dead&&t.m?[t]:B.foes(u)).filter(x=>x&&x.m);
 if(!m||!m.inner){ap();return}
 const restore=moodLight('#590d66',.25,.22);
 const g=B.grp();
 let hitDone=false;
 const doHit=()=>{if(!hitDone){hitDone=true;ap()}};

 try{
  await B.faceTo(u,cPos);
  await B.pose(u,{r:-1.1,l:-1.1,b:-.35},200);
  B.jaw(u,1);

  // 10 éclats de miroir dimensionnel violets/noirs flottants en cercle autour des cibles
  const mMir=mkSh(`${GLSL_N}uniform float uT,uCr,uA;void main(){
   vec2 q=abs(vU*2.-1.);
   if(q.x+q.y>1.)discard;
   float n=fbm(vU*8.+uT);
   float crack=smoothstep(.46,.52,abs(n-.5)+.45)+(1.-smoothstep(.0,.12,abs(q.x-q.y*.6-.15)))*uCr;
   float rim=smoothstep(.76,.98,q.x+q.y);
   vec3 glass=mix(vec3(.06,.02,.12),vec3(.45,.12,.68),n*.65);
   vec3 col=glass+vec3(.95,.45,1.)*(rim*1.4+crack*2.2*uCr);
   gl_FragColor=vec4(col*1.35,uA*.92);
  }`,{uT:{value:0},uCr:{value:0},uA:{value:0}},true,true);

  const shards=[],rad=big?4.4:3.6;
  for(let i=0;i<10;i++){
   const ang=i/10*Math.PI*2;
   const sm=new THREE.Mesh(GEO.plane,mMir);
   const h=1.8+(i%3)*.85;
   sm.position.set(cPos.x+Math.cos(ang)*rad,h,cPos.z+Math.sin(ang)*rad);
   sm.scale.set(.75+(i%2)*.3,1.55+(i%3)*.35,1);
   sm.lookAt(cPos.x,h,cPos.z);
   g.add(sm);
   shards.push({m:sm,ang,h,vx:Math.cos(ang)*(6.5+Math.random()*3),vy:1.5+Math.random()*3,vz:Math.sin(ang)*(6.5+Math.random()*3)});
  }

  // Apparition + rotation inquiétante + fissuration lumineuse
  await B.tw(480,p=>{
   mMir.uniforms.uT.value=p*2.5;
   mMir.uniforms.uA.value=Math.min(1,p*1.6);
   mMir.uniforms.uCr.value=Math.max(0,(p-.45)/.55);
   for(const sh of shards){
    const a=sh.ang+p*.9;
    sh.m.position.set(cPos.x+Math.cos(a)*rad,sh.h+Math.sin(p*6+sh.ang)*.25,cPos.z+Math.sin(a)*rad);
    sh.m.lookAt(cPos.x,sh.h,cPos.z);
   }
  },B.easeOut);

  // BRIS DES MIROIRS + ONDE PSYCHIQUE EXPLOSIVE !
  const mWave=mkSh(`uniform float uT,uA;void main(){
   float r=sin(vU.y*28.-uT*12.)*.5+.5;
   gl_FragColor=vec4(mix(vec3(.78,.15,1.),vec3(1.,.78,1.),r)*1.8,uA*.72);
  }`,{uT:{value:0},uA:{value:1}});
  const dome=new THREE.Mesh(GEO.sph,mWave);
  dome.position.set(cPos.x,1.5,cPos.z);dome.scale.setScalar(.5);g.add(dome);

  B.flash('#e879f9');B.shake(big?1080:780);doHit();
  if(window.Vfx){Vfx.ring(cPos,'#d946ef',big?13:9.5,760);Vfx.ring(cPos,'#f5d0fe',big?8.5:6.2,520)}
  fs.forEach(x=>{
   if(!x||!x.m)return;
   B.hopU(x,big?1.2:.85,460);
   B.pfx(B.wp(x,1.2),{n:20,col:'#f0abfc',col2:'#3b0764',sp:12,up:5.5,g:10,drag:.86,life:540,size:.22,bn:1});
  });

  await B.tw(460,p=>{
   mWave.uniforms.uT.value=p*4;mWave.uniforms.uA.value=1-p;
   mMir.uniforms.uA.value=1-p;
   dome.scale.setScalar(.5+p*(big?8.5:6.5));
   for(const sh of shards){
    sh.m.position.x+=sh.vx*.04;sh.m.position.y+=sh.vy*.04;sh.m.position.z+=sh.vz*.04;
    sh.m.rotation.x+=.28;sh.m.rotation.z+=.22;
   }
  },B.easeOut);
 }finally{
  doHit();try{B.jaw(u,0)}catch(e){}if(m){m.fly=0;if(m.inner)m.inner.position.y=0}
  clean(g);try{restore()}catch(e){}
 }
}


 /* === LOT 107 : cine_106_lumiere.js === */
/* ============================================================================
   MODULE CINÉMATIQUES 106 — LUMIÈRE & CÉLESTE (11 chorégraphies 3D distinctes)
   Compatible cinematiques.js (Three.js r128) : ensureGeo, GEO, mkSh, GLSL_N,
   moodLight, clean, col3, V3, B.*, window.Vfx.ring(pos, color, scale, dur).
   ============================================================================ */

/* 1. HALOS SÉRAPHINS : 6 anneaux dorés concentriques en orbite -> disques lancés */
async function halosSeraphins(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.1):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ffd85a';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#fff9d6';
 const restore=moodLight('#ffe08a',.52,.48),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);
  m.fly=1;B.pose(u,{b:-.35,r:-1.1,l:-1.1},320);
  const mHalo=mkSh(`uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float s=.55+.45*sin(vU.x*37.7+uT*7.);
   gl_FragColor=vec4(mix(uC1,uC2,s)*1.9,uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
  const rings=[],stPos=[],tgPos=[];
  for(let i=0;i<6;i++){
   const r=new THREE.Mesh(GEO.torus,mHalo);
   r.scale.setScalar(.85+i*.34);
   g.add(r);rings.push(r);
  }
  await B.tw(500,p=>{
   m.inner.position.y=3.2*p;
   const cp=B.wp(u,1.2);
   mHalo.uniforms.uT.value=p*4;mHalo.uniforms.uA.value=Math.min(1,p*1.6);
   rings.forEach((r,i)=>{
    r.position.copy(cp);
    r.rotation.set(i*.52+p*4.5,i*.9-p*5.2,p*(3+i));
   });
   if(Math.random()<.45)B.pfx(cp,{n:2,col:c1,col2:'#ffffff',sp:2.4,up:1.2,g:0,drag:1.3,life:340,size:.16});
  },B.easeOut);
  B.jaw(u,1);B.pose(u,{b:.28},160);
  rings.forEach((r,i)=>{
   stPos.push(r.position.clone());
   const fo=fs.length?fs[i%fs.length]:null;
   tgPos.push(fo?B.wp(fo,1.0).add(V3((i-2.5)*.22,0,(i%2-.5)*.25)):tgt.clone());
  });
  await B.tw(360,p=>{
   mHalo.uniforms.uT.value=4+p*6;
   rings.forEach((r,i)=>{
    const d=Math.max(0,Math.min(1,(p-i*.05)/.72));
    r.position.lerpVectors(stPos[i],tgPos[i],d);
    r.rotation.set(Math.PI/2,0,p*18+i);
    r.scale.setScalar((.85+i*.25)*(1-d*.2));
   });
  },B.easeIn);
  doHit();B.flash('#fff6cc',240);B.shake(big?750:520);
  fs.forEach(f=>{B.hopU(f,1.1);if(window.Vfx)Vfx.ring(B.wp(f,.2),c1,big?3.6:2.8,420);B.pfx(B.wp(f,1),{n:16,col:c1,col2:'#ffffff',sp:4.2,up:2.8,g:-1.2,drag:1.4,life:520,size:.2});});
  await B.tw(300,p=>{mHalo.uniforms.uA.value=1-p;m.inner.position.y=3.2*(1-p);rings.forEach(r=>r.scale.multiplyScalar(1.04));},B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 2. PLUIE DE PLUMES D'OR : envol + 16 plumes dorées en suspension -> piqué fulgurant */
async function pluieDePlumesOr(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ffcf40';
 const restore=moodLight('#ffd870',.48,.44),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);
  m.fly=1;B.pose(u,{b:-.45,r:-1.4,l:-1.4},360);
  const mPlume=mkSh(`uniform vec3 uC;uniform float uA;void main(){
   vec2 q=vU*2.-1.;
   float quill=smoothstep(.16,.0,abs(q.x))*smoothstep(1.,.0,abs(q.y));
   float barb=smoothstep(1.,0.,pow(abs(q.x)/.52,1.6)+pow(q.y,2.));
   float a=clamp((barb*.85+quill)*uA,0.,1.);if(a<.03)discard;
   gl_FragColor=vec4(mix(uC,vec3(1.,0.98,0.85),quill*.7+.3)*1.85,a);
  }`,{uC:{value:col3(c1)},uA:{value:0}});
  const plumes=[];
  for(let i=0;i<16;i++){
   const pl=new THREE.Mesh(GEO.plane,mPlume);
   const a=(i/16)*Math.PI*2,rad=2.2+(i%3)*1.15;
   const fo=fs.length?fs[i%fs.length]:null;
   const dst=fo?B.wp(fo,.4).add(V3((Math.random()-.5)*1.3,0,(Math.random()-.5)*1.3)):tgt.clone().add(V3((Math.random()-.5)*3,0,(Math.random()-.5)*3));
   const org=V3(tgt.x+Math.cos(a)*rad,7.2+(i%4)*.75,tgt.z+Math.sin(a)*rad);
   pl.position.copy(org);pl.scale.set(.38,1.15,1);
   g.add(pl);plumes.push({mesh:pl,org,dst,ph:i*.7});
  }
  await B.tw(540,p=>{
   m.inner.position.y=5.4*p;mPlume.uniforms.uA.value=Math.min(1,p*1.5);
   plumes.forEach(o=>{
    o.mesh.position.set(o.org.x+Math.sin(p*5+o.ph)*.35,o.org.y+Math.cos(p*4+o.ph)*.25,o.org.z);
    o.mesh.lookAt(B.T3.camera.position);o.mesh.rotation.z=Math.sin(p*6+o.ph)*.45;
   });
  },B.easeOut);
  B.jaw(u,1);B.pose(u,{r:.35,l:.35,b:.3},150);
  await B.tw(320,p=>{
   plumes.forEach((o,i)=>{
    const d=Math.max(0,Math.min(1,(p-(i%5)*.06)/.72));
    o.mesh.position.lerpVectors(o.org,o.dst,d*d);
    o.mesh.lookAt(o.dst);o.mesh.rotateX(Math.PI/2);
    if(d>.95&&Math.random()<.4)B.pfx(o.dst,{n:3,col:c1,col2:'#ffffff',sp:2.8,up:2.4,g:-2,drag:1.4,life:320,size:.16});
   });
  },B.easeIn);
  doHit();B.flash('#fff5c0',260);B.shake(big?820:540);
  fs.forEach(f=>{B.hopU(f,1.0);if(window.Vfx)Vfx.ring(B.wp(f,.15),c1,big?3.5:2.7,450);B.pfx(B.wp(f,.8),{n:18,col:c1,col2:'#ffffff',sp:4.5,up:3.6,g:-1.5,drag:1.5,life:550,size:.19});});
  await B.tw(320,p=>{mPlume.uniforms.uA.value=1-p;m.inner.position.y=5.4*(1-p);},B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 3. RAYON DE L'AUBE : lever de soleil rose-or à l'horizon + balayage rasant le sol */
async function rayonDeLAube(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,s=B.side(u),tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ff88b8';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#ffd275';
 const restore=moodLight('#ff98b0',.44,.40),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);
  B.pose(u,{b:-.4,r:-1.0,l:-1.0},320);
  const mSun=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float n=fbm(q*3.+vec2(0.,-uT*1.6));
   vec3 c=mix(uC1,uC2,1.-r*.75+n*.25)*2.0;
   gl_FragColor=vec4(c,pow(1.-r,1.3)*uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
  const sun=new THREE.Mesh(GEO.plane,mSun);
  const uP=B.upos(u),ori=V3(uP.x+s*3.5,-1.5,uP.z-2.5);
  sun.position.copy(ori);sun.scale.setScalar(big?6.2:5.0);g.add(sun);
  await B.tw(480,p=>{
   sun.position.y=-1.5+p*4.8;sun.lookAt(B.T3.camera.position);
   mSun.uniforms.uT.value=p*3;mSun.uniforms.uA.value=p*.95;
  },B.easeOut);
  B.jaw(u,1);B.pose(u,{b:.25},140);
  const mBeam=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float core=pow(sin(vU.x*3.14159),1.4);
   float streak=fbm(vec2(vU.y*8.-uT*7.,vU.x*4.));
   vec3 c=mix(uC1,vec3(1.,0.95,0.82),core*.65+streak*.35)*2.1;
   gl_FragColor=vec4(c,core*uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:.95}});
  const beam=new THREE.Mesh(GEO.cyl,mBeam);
  const pivot=V3(uP.x+s*2.0,1.0,uP.z);
  beam.scale.set(big?.95:.75,16,big?.95:.75);g.add(beam);
  await B.tw(540,p=>{
   const sweep=(p-.5)*2.1;
   const aim=V3(tgt.x,0.75,tgt.z+sweep*4.2);
   const dir=aim.clone().sub(pivot).normalize();
   beam.position.copy(pivot).addScaledVector(dir,8);
   beam.quaternion.setFromUnitVectors(V3(0,1,0),dir);
   mBeam.uniforms.uT.value=p*5;mSun.uniforms.uT.value=3+p*3;sun.lookAt(B.T3.camera.position);
   if(p>.45&&!hitDone){
    doHit();B.flash('#ffd8e8',240);B.shake(big?780:520);
    fs.forEach(f=>{B.hopU(f,1.0);if(window.Vfx)Vfx.ring(B.wp(f,.15),c2,big?3.8:2.9,440);});
   }
   if(Math.random()<.65)B.pfx(aim,{n:3,col:c1,col2:c2,sp:3.2,up:2.2,g:-.5,drag:1.4,life:360,size:.2});
  },B.easeInOut);
  await B.tw(280,p=>{mBeam.uniforms.uA.value=.95*(1-p);mSun.uniforms.uA.value=.95*(1-p);},B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 4. PRISME OCTOGONAL : 8 faisceaux verticaux arc-en-ciel qui se resserrent puis explosent */
async function prismeOctogonal(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#b8c8ff',.40,.38),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 const pal=['#ff4d6d','#ff9e3d','#ffe84d','#52e57b','#38d9ff','#5b7cfa','#b55bff','#ff66d9'];
 try{
  await B.faceTo(u,tgt);
  B.pose(u,{b:-.38,r:-1.2,l:-1.2},300);B.jaw(u,1);
  const beams=[],mats=[];
  for(let i=0;i<8;i++){
   const mat=mkSh(`uniform vec3 uC;uniform float uT,uA;void main(){
    float s=.65+.35*sin(vU.y*16.-uT*10.);
    gl_FragColor=vec4(mix(uC,vec3(1.),.35*s)*2.0,uA*sin(vU.y*3.14159));
   }`,{uC:{value:col3(pal[i])},uT:{value:0},uA:{value:0}});
   const b=new THREE.Mesh(GEO.cyl,mat);
   b.scale.set(.26,11,.26);g.add(b);beams.push(b);mats.push(mat);
  }
  const mCore=mkSh(`uniform float uT,uA;void main(){
   vec3 c=.55+.45*cos(6.283*(vU.y+uT+vec3(0.,.33,.67)));
   gl_FragColor=vec4(mix(c,vec3(1.),.45)*2.2,uA);
  }`,{uT:{value:0},uA:{value:0}});
  const core=new THREE.Mesh(GEO.sph,mCore);core.position.set(tgt.x,1.3,tgt.z);core.scale.setScalar(.1);g.add(core);
  await B.tw(620,p=>{
   const rad=(big?4.4:3.6)*(1-p*.82)+.35;
   beams.forEach((b,i)=>{
    const a=(i/8)*Math.PI*2+p*3.4;
    b.position.set(tgt.x+Math.cos(a)*rad,5.5,tgt.z+Math.sin(a)*rad);
    mats[i].uniforms.uT.value=p*5;mats[i].uniforms.uA.value=Math.min(.95,p*2.2);
   });
   if(Math.random()<.5)B.pfx(V3(tgt.x,1.4,tgt.z),{n:2,col:pal[Math.floor(Math.random()*8)],col2:'#ffffff',sp:2.6,up:2.5,g:0,drag:1.3,life:320,size:.18});
  },B.easeIn);
  doHit();B.flash('#ffffff',280);B.shake(big?900:600);
  fs.forEach((f,i)=>{B.hopU(f,1.25);if(window.Vfx)Vfx.ring(B.wp(f,.18),pal[i%8],big?4.2:3.2,460);B.pfx(B.wp(f,1.1),{n:20,col:pal[i%8],col2:'#ffffff',sp:5.2,up:3.8,g:-1.2,drag:1.3,life:540,size:.22});});
  await B.tw(360,p=>{
   core.scale.setScalar(.3+p*(big?5.2:4.0));
   mCore.uniforms.uT.value=p*3;mCore.uniforms.uA.value=(1-p)*.95;
   mats.forEach(mt=>mt.uniforms.uA.value=(1-p)*.8);
  },B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 5. CLOCHE CÉLESTE : dôme doré résonant au-dessus de l'arène -> 4 vagues sonores */
async function clocheCeleste(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ffd966';
 const restore=moodLight('#ffe299',.46,.42),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);
  B.pose(u,{b:-.45,r:-1.2,l:-1.2},320);B.jaw(u,1);
  const mBell=mkSh(`${GLSL_N}uniform vec3 uC;uniform float uT,uA;void main(){
   float band=sin(vU.y*22.-uT*8.)*.25+.75;
   float n=fbm(vU*5.+vec2(uT*.8,0.));
   gl_FragColor=vec4(mix(uC,vec3(1.,0.98,0.86),n*.55+.25)*band*1.85,uA*smoothstep(0.,.2,vU.y));
  }`,{uC:{value:col3(c1)},uT:{value:0},uA:{value:0}});
  const bell=new THREE.Mesh(GEO.cone,mBell);
  bell.position.set(tgt.x,7.6,tgt.z);bell.scale.set(big?2.8:2.2,3.4,big?2.8:2.2);g.add(bell);
  const mRim=mkSh(`uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.),.6)*2.1,uA);}`,{uC:{value:col3(c1)},uA:{value:0}});
  const rim=new THREE.Mesh(GEO.torus,mRim);
  rim.position.set(tgt.x,5.9,tgt.z);rim.rotation.x=Math.PI/2;rim.scale.setScalar(big?2.8:2.2);g.add(rim);
  const mWave=mkSh(`uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.),.5)*2.0,uA);}`,{uC:{value:col3(c1)},uA:{value:0}});
  const waves=[];
  for(let i=0;i<4;i++){
   const w=new THREE.Mesh(GEO.torus,mWave);
   w.rotation.x=Math.PI/2;w.position.set(tgt.x,5.9,tgt.z);w.scale.setScalar(.5);
   g.add(w);waves.push(w);
  }
  await B.tw(360,p=>{
   mBell.uniforms.uA.value=p*.88;mBell.uniforms.uT.value=p*3;mRim.uniforms.uA.value=p;
   bell.position.y=9.5-p*1.9;rim.position.y=7.8-p*1.9;
  },B.easeOut);
  await B.tw(680,p=>{
   mBell.uniforms.uT.value=3+p*8;
   bell.rotation.z=Math.sin(p*28)*.12;
   mWave.uniforms.uA.value=Math.sin(p*Math.PI)*.95;
   waves.forEach((w,i)=>{
    const d=(p*1.6-i*.22);
    if(d>0&&d<1){w.visible=true;w.position.y=5.9-d*5.6;w.scale.setScalar(1.6+d*(big?4.4:3.4));}
    else w.visible=false;
   });
   if(p>.55&&!hitDone){
    doHit();B.flash('#fff6d0',240);B.shake(big?840:560);
    fs.forEach(f=>{B.hopU(f,1.05);if(window.Vfx)Vfx.ring(B.wp(f,.15),c1,big?4.0:3.0,460);B.pfx(B.wp(f,.9),{n:16,col:c1,col2:'#ffffff',sp:4.2,up:2.5,g:-.8,drag:1.4,life:480,size:.19});});
   }
  },B.easeInOut);
  await B.tw(280,p=>{mBell.uniforms.uA.value=.88*(1-p);mRim.uniforms.uA.value=1-p;mWave.uniforms.uA.value=0;},B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 6. DANSE DES ÉTOILES : 10 étoiles filantes en spirale -> convergence étoilée */
async function danseDesEtoiles(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.1):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#9ce8ff';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#ffe680';
 const restore=moodLight('#6b88ff',.34,.32),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);
  m.fly=1;B.pose(u,{b:-.35,r:-1.2,l:-1.2},300);
  const mStar=mkSh(`uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float cross4=exp(-abs(q.x)*10.)*exp(-abs(q.y)*2.2)+exp(-abs(q.y)*10.)*exp(-abs(q.x)*2.2);
   float core=pow(1.-r,2.5);
   vec3 c=mix(uC1,uC2,.5+.5*sin(uT*6.))*2.2+vec3(1.)*core;
   gl_FragColor=vec4(c,clamp((core+cross4)*uA,0.,1.));
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
  const stars=[];
  for(let i=0;i<10;i++){
   const st=new THREE.Mesh(GEO.plane,mStar);
   st.scale.setScalar(big?1.45:1.15);g.add(st);
   const fo=fs.length?fs[i%fs.length]:null;
   stars.push({mesh:st,a:(i/10)*Math.PI*2,h:1.5+(i%5)*1.1,dst:fo?B.wp(fo,1.0):tgt.clone(),last:V3()});
  }
  await B.tw(580,p=>{
   m.inner.position.y=3.6*p;mStar.uniforms.uT.value=p*5;mStar.uniforms.uA.value=Math.min(1,p*1.8);
   stars.forEach((o,i)=>{
    const ang=o.a+p*5.6,rad=6.4-p*1.6;
    o.mesh.position.set(tgt.x+Math.cos(ang)*rad,o.h+Math.sin(p*4+i)*.5,tgt.z+Math.sin(ang)*rad);
    o.mesh.lookAt(B.T3.camera.position);o.last.copy(o.mesh.position);
    if(Math.random()<.22)B.pfx(o.mesh.position,{n:1,col:i%2?c1:c2,col2:'#ffffff',sp:.8,up:.4,g:0,drag:1.4,life:280,size:.15});
   });
  },B.easeOut);
  B.jaw(u,1);
  await B.tw(320,p=>{
   mStar.uniforms.uT.value=5+p*6;
   stars.forEach(o=>{
    o.mesh.position.lerpVectors(o.last,o.dst,p*p);
    o.mesh.lookAt(B.T3.camera.position);
    o.mesh.scale.setScalar((big?1.45:1.15)*(1+p*.6));
   });
  },B.easeIn);
  doHit();B.flash('#eef8ff',260);B.shake(big?820:560);
  fs.forEach(f=>{B.hopU(f,1.15);if(window.Vfx)Vfx.ring(B.wp(f,.2),c2,big?3.8:2.9,440);B.pfx(B.wp(f,1.0),{n:20,col:c1,col2:c2,sp:5.0,up:3.4,g:-1.0,drag:1.3,life:540,size:.21});});
  await B.tw(280,p=>{mStar.uniforms.uA.value=1-p;m.inner.position.y=3.6*(1-p);},B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 7. ÉPÉE DE LUMIÈRE : gigantesque épée verticale 12 m dans le ciel -> tranche la zone */
async function epeeDeLumiere(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,.8):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#fff0a0';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#7ee8ff';
 const restore=moodLight('#d0ecff',.42,.38),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);
  B.pose(u,{b:-.48,r:-1.4,l:-1.4},340);B.jaw(u,1);
  const mBlade=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float n=fbm(vec2(vU.x*4.,vU.y*8.-uT*6.));
   vec3 c=mix(uC2,vec3(1.,0.99,0.9),n*.5+.5)*2.1;
   gl_FragColor=vec4(c,uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
  const mGuard=mkSh(`uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.),.45)*1.9,uA);}`,{uC:{value:col3(c1)},uA:{value:0}});
  const sword=new THREE.Group();
  const blade=new THREE.Mesh(GEO.shard,mBlade);blade.scale.set(2.4,6.4,1.1);blade.rotation.x=Math.PI;blade.position.y=0;
  const guard=new THREE.Mesh(GEO.cyl,mGuard);guard.rotation.z=Math.PI/2;guard.scale.set(.28,4.6,.28);guard.position.y=.1;
  const hilt=new THREE.Mesh(GEO.cyl,mGuard);hilt.scale.set(.22,2.4,.22);hilt.position.y=1.3;
  sword.add(blade,guard,hilt);
  sword.position.set(tgt.x,14.5,tgt.z);sword.scale.setScalar(.15);g.add(sword);
  await B.tw(480,p=>{
   const sc=.15+p*(big?1.15:.95);sword.scale.setScalar(sc);
   sword.rotation.y=p*Math.PI*2;
   mBlade.uniforms.uT.value=p*4;mBlade.uniforms.uA.value=p;mGuard.uniforms.uA.value=p;
  },B.easeOut);
  B.pose(u,{b:.35,r:.3,l:.3},140);
  await B.tw(240,p=>{
   sword.position.y=14.5-p*4.4;
   sword.rotation.z=(p*p)*1.38*(B.side(u)>0?-1:1);
   mBlade.uniforms.uT.value=4+p*6;
  },B.easeIn);
  doHit();B.flash('#ffffff',280);B.shake(big?980:680);
  const mSlash=mkSh(`uniform vec3 uC;uniform float uA;void main(){
   float s=pow(sin(vU.x*3.14159),2.)*pow(sin(vU.y*3.14159),1.4);
   gl_FragColor=vec4(mix(uC,vec3(1.),.65)*2.3,s*uA);
  }`,{uC:{value:col3(c1)},uA:{value:1}});
  const slash=new THREE.Mesh(GEO.plane,mSlash);
  slash.position.set(tgt.x,.16,tgt.z);slash.rotation.x=-Math.PI/2;slash.scale.set(big?5.2:4.0,1.2,1);g.add(slash);
  fs.forEach(f=>{B.hopU(f,1.35);if(window.Vfx)Vfx.ring(B.wp(f,.18),c1,big?4.4:3.4,480);B.pfx(B.wp(f,.9),{n:22,col:c1,col2:c2,sp:5.5,up:4.2,g:-1.6,drag:1.3,life:580,size:.22});});
  await B.tw(340,p=>{mBlade.uniforms.uA.value=1-p;mGuard.uniforms.uA.value=1-p;mSlash.uniforms.uA.value=1-p;slash.scale.x*=(1+p*.03);},B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 8. VORTEX SOLAIRE : tourbillon doré ascendant sous les ennemis + colonne de plasma blanc */
async function vortexSolaire(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,.8):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ffb830';
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#fffbe6';
 const restore=moodLight('#ffc64d',.42,.38),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);
  B.pose(u,{b:-.42,r:-1.2,l:-1.2},300);B.jaw(u,1);
  const mVor=mkSh(`${GLSL_N}uniform vec3 uC;uniform float uT,uA;void main(){
   float spiral=sin(vU.x*25.13+vU.y*14.-uT*11.)*.5+.5;
   float n=fbm(vec2(vU.x*6.+uT*2.,vU.y*5.-uT*3.));
   float a=smoothstep(0.,.25,vU.y)*smoothstep(1.,.6,vU.y)*(spiral*.65+n*.35)*uA;
   gl_FragColor=vec4(mix(uC,vec3(1.,0.95,0.75),spiral*.6)*2.0,a);
  }`,{uC:{value:col3(c1)},uT:{value:0},uA:{value:0}});
  const cone=new THREE.Mesh(GEO.cone,mVor);
  cone.position.set(tgt.x,4.5,tgt.z);cone.rotation.x=Math.PI;cone.scale.set(big?3.8:3.0,9.0,big?3.8:3.0);g.add(cone);
  const mCol=mkSh(`uniform vec3 uC;uniform float uT,uA;void main(){
   float pulse=.7+.3*sin(vU.y*20.-uT*14.);
   gl_FragColor=vec4(mix(uC,vec3(1.),.72)*2.3*pulse,uA*sin(vU.y*3.14159));
  }`,{uC:{value:col3(c2)},uT:{value:0},uA:{value:0}});
  const col=new THREE.Mesh(GEO.cyl,mCol);
  col.position.set(tgt.x,5.2,tgt.z);col.scale.set(.15,10.5,.15);g.add(col);
  await B.tw(540,p=>{
   cone.rotation.y=p*7;
   mVor.uniforms.uT.value=p*5;mVor.uniforms.uA.value=Math.min(.95,p*1.8);
   const cr=.15+p*(big?1.45:1.1);col.scale.set(cr,10.5,cr);
   mCol.uniforms.uT.value=p*6;mCol.uniforms.uA.value=Math.max(0,(p-.25)*1.3);
   if(Math.random()<.7)B.pfx(V3(tgt.x+(Math.random()-.5)*3,p*4.5,tgt.z+(Math.random()-.5)*3),{n:2,col:c1,col2:'#ffffff',sp:2.2,up:5.2,g:0,drag:1.2,life:380,size:.19});
  },B.easeInOut);
  doHit();B.flash('#fff8d6',260);B.shake(big?900:600);
  fs.forEach(f=>{B.hopU(f,1.4);if(window.Vfx)Vfx.ring(B.wp(f,.18),c1,big?4.2:3.2,480);B.pfx(B.wp(f,1.2),{n:20,col:c1,col2:'#ffffff',sp:4.8,up:4.8,g:-.8,drag:1.3,life:560,size:.21});});
  await B.tw(340,p=>{mVor.uniforms.uA.value=.95*(1-p);mCol.uniforms.uA.value=.95*(1-p);cone.rotation.y+=.18;},B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 9. JARDIN ASTRAL : fleurs d'étoiles qui éclosent au sol sous chaque cible/allié -> poussière d'or */
async function jardinAstral(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,isAlly=ab.t==='ally'||ab.t==='allies'||ab.t==='self';
 const list=isAlly?(ab.t==='self'?[u]:(ab.t==='ally'&&t&&!t.dead?[t]:B.allies(u))):(ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u));
 const tgt=list.length?B.wp(list[0],.5):B.center(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||(isAlly?'#9effd0':'#ffd970');
 const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#ffffff';
 const restore=moodLight(isAlly?'#a8ffd8':'#ffe599',.52,.48),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);
  B.pose(u,{b:-.32,r:-1.0,l:-1.0},300);B.jaw(u,1);
  const mFl=mkSh(`uniform vec3 uC1,uC2;uniform float uP,uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float a=atan(q.y,q.x)+uT*.7;
   float pet=smoothstep(.04,-.04,r-(.38+.48*pow(abs(cos(a*3.)),.75))*uP);
   float core=pow(max(0.,1.-r*3.2),2.);
   vec3 c=mix(uC1,uC2,core*.7+.3)*1.95;
   gl_FragColor=vec4(c,clamp((pet*.88+core)*uA,0.,1.));
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uP:{value:0},uT:{value:0},uA:{value:1}});
  const flowers=[],targets=list.length?list:[u];
  targets.forEach(ch=>{
   const fl=new THREE.Mesh(GEO.plane,mFl);
   fl.position.copy(B.wp(ch,.14));fl.rotation.x=-Math.PI/2;fl.scale.setScalar(big?2.8:2.2);
   g.add(fl);flowers.push({mesh:fl,ch});
  });
  await B.tw(560,p=>{
   mFl.uniforms.uP.value=p;mFl.uniforms.uT.value=p*3;
   flowers.forEach(o=>{
    if(Math.random()<.35)B.pfx(B.wp(o.ch,.2),{n:2,col:c1,col2:'#ffffff',sp:1.6,up:3.2,g:0,drag:1.4,life:420,size:.16});
   });
  },B.easeOut);
  doHit();B.flash(isAlly?'#e6fff4':'#fff7d6',220);B.shake(big?620:420);
  flowers.forEach(o=>{
   if(!isAlly)B.hopU(o.ch,.95);
   if(window.Vfx)Vfx.ring(B.wp(o.ch,.18),c1,big?3.6:2.8,480);
   B.pfx(B.wp(o.ch,.4),{n:22,col:c1,col2:'#ffe066',sp:4.2,up:4.6,g:-.4,drag:1.4,life:620,size:.2});
  });
  await B.tw(340,p=>{mFl.uniforms.uA.value=1-p;mFl.uniforms.uT.value=3+p*4;flowers.forEach(o=>o.mesh.scale.setScalar((big?2.8:2.2)*(1+p*.4)));},B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 10. ARC-EN-CIEL CÉLESTE : arche 3D géante dragon->ennemis + billes prismatiques */
async function arcEnCielCeleste(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#d8e4ff',.52,.48),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 const pal=['#ff4d6d','#ff9e3d','#ffe84d','#52e57b','#38d9ff','#7a7cff','#d466ff'];
 try{
  await B.faceTo(u,tgt);
  B.pose(u,{b:-.36,r:-1.1,l:-1.1},300);B.jaw(u,1);
  const src=B.mouthP(u),mid=src.clone().lerp(tgt,.5);
  const dist=src.distanceTo(tgt),archH=big?6.4:5.2;
  const mArch=mkSh(`uniform float uP,uT,uA;void main(){
   if(vU.x>uP)discard;
   vec3 rb=.55+.45*cos(6.283*(vU.y+uT*.4+vec3(0.,.33,.67)));
   float glow=sin(vU.y*3.14159);
   gl_FragColor=vec4((rb*1.65+vec3(.35))*glow,glow*uA);
  }`,{uP:{value:0},uT:{value:0},uA:{value:.92}});
  const arch=new THREE.Mesh(GEO.torus,mArch);
  arch.position.set(mid.x,.4,mid.z);
  arch.lookAt(V3(mid.x-(tgt.z-src.z),.4,mid.z+(tgt.x-src.x)));
  arch.scale.set(dist*.52,archH*.85,1.8);
  g.add(arch);
  const orbs=[];
  for(let i=0;i<14;i++){
   const mo=mkSh(`uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.),.45)*2.1,uA);}`,{uC:{value:col3(pal[i%7])},uA:{value:1}});
   const sp=new THREE.Mesh(GEO.sph,mo);sp.scale.setScalar(.34);g.add(sp);
   orbs.push({mesh:sp,mat:mo,off:i*.045});
  }
  await B.tw(680,p=>{
   mArch.uniforms.uP.value=Math.min(1,p*1.6);mArch.uniforms.uT.value=p*4;
   orbs.forEach(o=>{
    const d=Math.max(0,Math.min(1,(p-o.off)/.55));
    const pos=src.clone().lerp(tgt,d);pos.y+=Math.sin(d*Math.PI)*archH;
    o.mesh.position.copy(pos);o.mesh.visible=d>0&&d<1;
   });
   if(p>.65&&!hitDone){
    doHit();B.flash('#fff8ff',240);B.shake(big?800:540);
    fs.forEach((f,i)=>{B.hopU(f,1.15);if(window.Vfx)Vfx.ring(B.wp(f,.18),pal[i%7],big?4.0:3.0,460);B.pfx(B.wp(f,1.0),{n:18,col:pal[i%7],col2:'#ffffff',sp:4.6,up:3.5,g:-1.2,drag:1.3,life:520,size:.2});});
   }
  },B.easeInOut);
  await B.tw(280,p=>{mArch.uniforms.uA.value=.92*(1-p);orbs.forEach(o=>o.mat.uniforms.uA.value=1-p);},B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 11. PILIER DE VÉRITÉ : 3 piliers sacrés blanc-or en décalé gauche-centre-droite */
async function pilierDeVerite(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,.8):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ffe380';
 const restore=moodLight('#fff0c0',.38,.36),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);
  B.pose(u,{b:-.45,r:-1.3,l:-1.3},300);B.jaw(u,1);
  const offs=[-2.6,0,2.6],pillars=[],mats=[],fired=[0,0,0];
  for(let i=0;i<3;i++){
   const mat=mkSh(`${GLSL_N}uniform vec3 uC;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*5.,vU.y*7.-uT*7.));
    vec3 c=mix(uC,vec3(1.),.55+n*.45)*2.2;
    gl_FragColor=vec4(c,uA*sin(vU.y*3.14159));
   }`,{uC:{value:col3(c1)},uT:{value:0},uA:{value:0}});
   const pMesh=new THREE.Mesh(GEO.cyl,mat);
   pMesh.position.set(tgt.x,14,tgt.z+offs[i]);
   pMesh.scale.set(big?1.15:.9,13,big?1.15:.9);
   g.add(pMesh);pillars.push(pMesh);mats.push(mat);
  }
  await B.tw(720,p=>{
   for(let i=0;i<3;i++){
    const d=Math.max(0,Math.min(1,(p-i*.22)/.32));
    mats[i].uniforms.uT.value=p*6;
    if(d>0){
     pillars[i].position.y=14-d*7.5;
     mats[i].uniforms.uA.value=Math.sin(Math.min(1,d)*Math.PI*.5)*.95;
     if(d>.85&&!fired[i]){
      fired[i]=1;
      const gp=V3(tgt.x,.18,tgt.z+offs[i]);
      B.flash('#fffbe6',160);B.shake(big?580:400);
      if(window.Vfx)Vfx.ring(gp,c1,big?4.0:3.1,460);
      B.pfx(gp,{n:16,col:c1,col2:'#ffffff',sp:4.6,up:3.8,g:-1.2,drag:1.3,life:500,size:.2});
      if(i===1&&!hitDone){doHit();fs.forEach(f=>B.hopU(f,1.25));}
     }
    }
   }
  },B.easeInOut);
  doHit();
  await B.tw(320,p=>{mats.forEach(mt=>mt.uniforms.uA.value=.95*(1-p));pillars.forEach(pl=>pl.scale.x*=(1+p*.03));},B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}


 /* === LOT 107 : cine_106_feu.js === */
/* ============================================================================
   MODULE CINÉMATIQUE : 11 ATTAQUES FEU / MAGMA (compatibles cinematiques.js)
   ============================================================================ */

/* 1. PLUIE DE BRAISE NOIRE : ciel cendreux + 18 braises volcaniques + fumée noire */
async function pluieDeBraiseNoire(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,ctr=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#3a1510',.32,.28),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,ctr);m.fly=1;B.jaw(u,1);B.pose(u,{b:-.4,r:-1.1,l:-1.1},320);
  const mSky=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float n=fbm(vU*4.+vec2(uT*.4,-uT*.25));
   vec3 c=mix(vec3(.08,.05,.05),vec3(.85,.22,.04),smoothstep(.45,.82,n));
   gl_FragColor=vec4(c,smoothstep(1.,.25,r)*uA*.92);}`,{uT:{value:0},uA:{value:0}},true,true);
  const sky=new THREE.Mesh(GEO.plane,mSky);
  sky.rotation.x=Math.PI/2;sky.position.set(ctr.x,8.5,ctr.z);sky.scale.setScalar(big?11:9);g.add(sky);
  const mEmb=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float n=fbm(vU*5.+vec2(uT*3.,uT*2.));
   vec3 c=mix(vec3(.12,.04,.02),vec3(1.,.42,.06)*2.1,smoothstep(.25,.75,n));
   gl_FragColor=vec4(c,uA);}`,{uT:{value:0},uA:{value:1}});
  const mSmk=mkSh(`uniform float uA;void main(){
   float r=length(vU*2.-1.);if(r>1.)discard;
   gl_FragColor=vec4(vec3(.12,.07,.06),smoothstep(1.,0.,r)*uA*.65);}`,{uA:{value:0}},true,true);
  const embs=[];
  for(let i=0;i<18;i++){
   const tgt=fs[i%Math.max(1,fs.length)],tp=tgt?B.wp(tgt,.4):ctr;
   const x0=tp.x+(Math.random()-.5)*6.5,z0=tp.z+(Math.random()-.5)*4.5;
   const e=new THREE.Mesh(GEO.sph,mEmb),sm=new THREE.Mesh(GEO.plane,mSmk);
   e.scale.set(.26,.38,.26);sm.scale.setScalar(1.1);g.add(e,sm);
   embs.push({e,sm,x:x0,z:z0,y0:9+Math.random()*3.5,dl:i*.035,hit:false});
  }
  await B.tw(380,p=>{m.inner.position.y=p*(big?3.6:2.8);mSky.uniforms.uT.value=p*3;mSky.uniforms.uA.value=p;},B.easeOut);
  B.flash('#ff4411',.28,160);
  await B.tw(920,p=>{
   mSky.uniforms.uT.value=3+p*5;mEmb.uniforms.uT.value=p*6;mSmk.uniforms.uA.value=Math.sin(p*Math.PI);
   for(const b of embs){
    const lp=Math.max(0,Math.min(1,(p-b.dl)/.52));
    const y=b.y0*(1-lp*lp);
    b.e.position.set(b.x,Math.max(.18,y),b.z);b.e.rotation.set(p*8,p*5,0);
    b.sm.position.set(b.x,y+.8,b.z);b.sm.lookAt(B.T3.camera.position);
    if(lp>=1&&!b.hit){
     b.hit=true;b.e.visible=false;
     B.pfx(V3(b.x,.2,b.z),{n:6,col:'#ff5511',col2:'#221111',sp:3.2,up:2.8,g:-5,life:420,size:.2});
     if(window.Vfx&&Math.random()<.45)Vfx.ring(V3(b.x,.12,b.z),'#ff4411',1.8,320);
    }
   }
   if(p>.45&&!hitDone){doHit();B.shake(big?.38:.28,280);fs.forEach(f=>B.hopU(f,1.1));}
  });
  await B.tw(300,p=>{m.inner.position.y=(1-p)*(big?3.6:2.8);mSky.uniforms.uA.value=1-p;mEmb.uniforms.uA.value=1-p;},B.easeIn);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 2. GEYSER DE MAGMA : 4 geysers épais qui percent le sol + gerbes de lave */
async function geyserDeMagma(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,ctr=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#ff4500',.38,.36),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,ctr);B.pose(u,{b:.45,r:.6,l:.6},280);
  const mCrk=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float n=fbm(vU*6.+vec2(0.,uT));
   vec3 c=mix(vec3(1.,.2,.02),vec3(1.,.9,.35),smoothstep(.35,.8,n))*1.9;
   gl_FragColor=vec4(c,smoothstep(1.,.15,r)*uA);}`,{uT:{value:0},uA:{value:0}});
  const mCol=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float n=fbm(vec2(vU.x*6.,vU.y*4.-uT*5.5));
   vec3 c=mix(vec3(.85,.12,.02),vec3(1.,.88,.3),n)*2.1;
   float edge=smoothstep(0.,.18,vU.y)*smoothstep(1.,.78,vU.y);
   gl_FragColor=vec4(c,edge*uA);}`,{uT:{value:0},uA:{value:0}});
  const geys=[];
  for(let i=0;i<4;i++){
   const tgt=fs[i%Math.max(1,fs.length)],tp=tgt?B.wp(tgt,.05):ctr;
   const px=tp.x+(i>=fs.length?(Math.random()-.5)*3.4:0),pz=tp.z+(i>=fs.length?(Math.random()-.5)*2.4:0);
   if(!i){mCol.side=THREE.FrontSide;mCol.vertexShader='varying vec2 vU;varying float vF;void main(){vU=uv;vec4 p=modelViewMatrix*vec4(position,1.);vF=abs(dot(normalize(normalMatrix*normal),normalize(p.xyz)));gl_Position=projectionMatrix*p;}';mCol.fragmentShader='varying float vF;'+mCol.fragmentShader.replace('edge*uA','edge*uA*vF*vF*.42')}
   const crk=new THREE.Mesh(GEO.plane,mCrk),col=new THREE.Mesh(GEO.cyl,mCol),cap=new THREE.Mesh(GEO.sph,mCol);
   crk.rotation.x=-Math.PI/2;crk.position.set(px,.08,pz);crk.scale.setScalar(1.6);
   col.position.set(px,.1,pz);col.scale.set(.65,.1,.65);
   cap.position.set(px,.1,pz);cap.scale.setScalar(.01);
   g.add(crk,col,cap);geys.push({px,pz,col,cap,dl:i*.09});
  }
  await B.tw(380,p=>{mCrk.uniforms.uT.value=p*3;mCrk.uniforms.uA.value=p;B.shake(.12*p,90);});
  B.jaw(u,1);B.pose(u,{b:-.35},220);B.flash('#ff6600',.34,180);
  await B.tw(780,p=>{
   mCol.uniforms.uT.value=p*5;mCol.uniforms.uA.value=Math.sin(Math.min(1,p*1.15)*Math.PI);
   for(const gy of geys){
    const lp=Math.max(0,Math.min(1,(p-gy.dl)/.55));
    const h=Math.sin(lp*Math.PI)*(big?8.2:6.6),w=(.55+Math.sin(lp*Math.PI)*.55)*(big?1.15:1);
    gy.col.scale.set(w,Math.max(.1,h),w);gy.col.position.y=h*.5;
    gy.cap.position.set(gy.px,h,gy.pz);gy.cap.scale.set(w*1.1,w*.7,w*1.1);
    if(lp>.15&&lp<.75&&Math.random()<.55)
     B.pfx(V3(gy.px,h*.85,gy.pz),{n:3,col:'#ff8800',col2:'#ffee55',sp:3.6,up:5.2,g:-11,life:460,size:.22});
   }
   if(p>.32&&!hitDone){
    doHit();B.shake(big?.48:.34,320);
    geys.forEach(gy=>{if(window.Vfx)Vfx.ring(V3(gy.px,.15,gy.pz),'#ff5500',2.8,380);});
    fs.forEach(f=>B.hopU(f,1.8));
   }
  });
  await B.tw(240,p=>{mCrk.uniforms.uA.value=1-p;mCol.uniforms.uA.value=(1-p)*.4;});
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 3. CAGE DE FLAMMES : 8 colonnes encerclent les ennemis puis se referment en boule */
async function cageDeFlammes(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,ctr=ab.t==='enemy'&&t&&!t.dead?B.wp(t,.2):B.center(u),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#ff5511',.36,.34),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,ctr);B.jaw(u,1);B.pose(u,{b:-.3,r:-.9,l:-.9},300);
  const mFire=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float n=fbm(vec2(vU.x*5.+uT*1.2,vU.y*4.-uT*5.));
   vec3 c=mix(vec3(1.,.24,.02),vec3(1.,.92,.45),n)*2.;
   float a=smoothstep(0.,.15,vU.y)*smoothstep(1.,.65,vU.y)*uA;
   gl_FragColor=vec4(c,a);}`,{uT:{value:0},uA:{value:0}});
  const mRing=mkSh(`uniform float uA;void main(){gl_FragColor=vec4(vec3(1.,.45,.08)*2.,uA);}`,{uA:{value:0}});
  const ring=new THREE.Mesh(GEO.torus,mRing);
  ring.rotation.x=Math.PI/2;ring.position.set(ctr.x,.16,ctr.z);g.add(ring);
  const rad0=big?4.4:3.6,cols=[];
  for(let i=0;i<8;i++){
   const c=new THREE.Mesh(GEO.cyl,mFire);c.scale.set(.38,.1,.38);g.add(c);
   cols.push({c,a0:i*Math.PI/4});
  }
  const orb=new THREE.Mesh(GEO.sph,mFire);orb.position.set(ctr.x,1.6,ctr.z);orb.scale.setScalar(.01);g.add(orb);
  await B.tw(440,p=>{
   mFire.uniforms.uT.value=p*4;mFire.uniforms.uA.value=p;mRing.uniforms.uA.value=p*.9;
   ring.scale.setScalar(rad0*p);
   for(const k of cols){
    const a=k.a0+p*1.2,h=p*(big?6.2:5.2);
    k.c.position.set(ctr.x+Math.cos(a)*rad0,h*.5,ctr.z+Math.sin(a)*rad0);
    k.c.scale.set(.42,Math.max(.1,h),.42);
   }
  },B.easeOut);
  await B.tw(420,p=>{
   mFire.uniforms.uT.value=4+p*6;const r=rad0*(1-p*.88);
   ring.scale.setScalar(Math.max(.2,r));
   for(const k of cols){
    const a=k.a0+1.2+p*4.5;
    k.c.position.set(ctr.x+Math.cos(a)*r,2.4*(1-p*.3),ctr.z+Math.sin(a)*r);
    k.c.scale.set(.42*(1-p*.3),4.8*(1-p*.55),.42*(1-p*.3));
   }
   orb.scale.setScalar(.2+p*(big?2.4:1.9));
  },B.easeIn);
  doHit();B.flash('#ff7722',.48,220);B.shake(big?.5:.36,340);
  if(window.Vfx)Vfx.ring(V3(ctr.x,.2,ctr.z),'#ff6611',big?5.5:4.4,420);
  B.pfx(V3(ctr.x,1.6,ctr.z),{n:26,col:'#ff8811',col2:'#ffee66',sp:6.2,up:4.5,g:-4,life:520,size:.26});
  fs.forEach(f=>B.hopU(f,1.6));
  await B.tw(320,p=>{
   orb.scale.setScalar((big?2.4:1.9)*(1+p*1.1));mFire.uniforms.uA.value=1-p;mRing.uniforms.uA.value=(1-p)*.6;
  },B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 4. COMÈTE INCANDESCENTE : comète rasante à longue queue de flammes */
async function cometeIncandescente(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,s=B.side(u),ctr=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.3):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#ff6622',.36,.32),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,ctr);m.fly=1;B.jaw(u,1);B.pose(u,{b:-.35,r:-1,l:-1},260);
  const mCore=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float n=fbm(vU*6.+vec2(uT*5.,-uT*3.));
   gl_FragColor=vec4(mix(vec3(1.,.5,.08),vec3(1.,1.,.85),n*.6+.4)*2.2,uA);}`,{uT:{value:0},uA:{value:1}});
  const mTail=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float n=fbm(vec2(vU.x*4.,vU.y*5.-uT*8.));
   vec3 c=mix(vec3(1.,.18,.02),vec3(1.,.88,.35),vU.y*n)*2.;
   gl_FragColor=vec4(c,pow(vU.y,1.4)*uA);}`,{uT:{value:0},uA:{value:.95}});
  const com=new THREE.Group();g.add(com);
  const head=new THREE.Mesh(GEO.sph,mCore);head.scale.setScalar(big?1.15:.9);
  const tail=new THREE.Mesh(GEO.cone,mTail);tail.rotation.x=Math.PI/2;tail.position.z=-3.8;tail.scale.set(1.2,7.4,1.2);
  const halo=new THREE.Mesh(GEO.torus,mCore);halo.scale.setScalar(big?1.5:1.2);
  com.add(head,tail,halo);
  const p0=V3(s*-13,2.2,ctr.z),p1=V3(s*14,1.4,ctr.z);
  com.position.copy(p0);com.lookAt(p1);
  await B.tw(280,p=>{m.inner.position.y=p*2.2;mCore.uniforms.uT.value=p*4;},B.easeOut);
  B.flash('#ff8822',.32,160);
  await B.tw(680,p=>{
   com.position.lerpVectors(p0,p1,p);halo.rotation.z=p*16;
   mCore.uniforms.uT.value=4+p*8;mTail.uniforms.uT.value=p*8;
   if(Math.random()<.8)B.pfx(com.position.clone(),{n:3,col:'#ff6611',col2:'#ffff88',sp:2.6,up:1.2,g:-1,life:380,size:.24});
   if(p>.46&&!hitDone){
    doHit();B.flash('#ffaa33',.44,200);B.shake(big?.5:.36,320);
    if(window.Vfx)Vfx.ring(V3(ctr.x,1.4,ctr.z),'#ff7722',big?5:3.8,360);
    fs.forEach(f=>B.hopU(f,1.5));
   }
  });
  await B.tw(260,p=>{m.inner.position.y=(1-p)*2.2;mCore.uniforms.uA.value=1-p;mTail.uniforms.uA.value=(1-p)*.95;});
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 5. VAGUE DE CENDRES : mur de cendres ardentes et fumée rougeoyante */
async function vagueDeCendres(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,s=B.side(u),ctr=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#4a180d',.34,.3),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,ctr);B.jaw(u,1);B.pose(u,{b:.4,r:-.8,l:-.8},260);
  const mWall=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float n=fbm(vU*5.+vec2(-uT*1.6,-uT*2.8));
   float emb=smoothstep(.56,.85,fbm(vU*9.+vec2(uT*2.,-uT*4.)));
   vec3 c=mix(vec3(.14,.09,.08),vec3(.95,.28,.04)*1.9,emb*1.2+n*.35);
   float fade=smoothstep(0.,.18,vU.x)*smoothstep(1.,.82,vU.x)*smoothstep(1.,.55,vU.y);
   gl_FragColor=vec4(c,fade*uA*.92);}`,{uT:{value:0},uA:{value:0}},true,true);
  const wall=new THREE.Group();g.add(wall);
  for(let i=0;i<3;i++){
   const pl=new THREE.Mesh(GEO.plane,mWall);
   pl.position.set(0,1.9+i*.25,(i-1)*.7);pl.scale.set(big?5.8:4.8,big?3.2:2.6,1);
   pl.rotation.y=Math.PI/2;wall.add(pl);
  }
  const x0=B.upos(u).x+s*1.5,x1=ctr.x+s*5.5;
  wall.position.set(x0,0,ctr.z);
  await B.tw(280,p=>{mWall.uniforms.uT.value=p*3;mWall.uniforms.uA.value=p;},B.easeOut);
  B.flash('#cc3311',.26,180);
  await B.tw(740,p=>{
   wall.position.x=x0+(x1-x0)*p;
   wall.scale.set(1+p*.35,1+Math.sin(p*Math.PI)*.35,1+p*.25);
   mWall.uniforms.uT.value=3+p*6;
   if(Math.random()<.75)B.pfx(V3(wall.position.x,1.5,ctr.z+(Math.random()-.5)*6),{n:3,col:'#ff5511',col2:'#332222',sp:2.8,up:2.5,g:-2,life:440,size:.24});
   if(p>.48&&!hitDone){
    doHit();B.shake(big?.42:.3,300);
    if(window.Vfx)Vfx.ring(V3(ctr.x,.2,ctr.z),'#ff4411',big?4.8:3.8,380);
    fs.forEach(f=>B.hopU(f,1.2));
   }
  });
  await B.tw(280,p=>{mWall.uniforms.uA.value=1-p;});
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 6. ANNEAU DE FEU SACRÉ : gigantesque anneau horizontal qui s'étend du lanceur */
async function anneauDeFeuSacre(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,up=B.upos(u),ctr=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#ff9922',.38,.36),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,ctr);m.fly=1;B.pose(u,{b:-.45,r:-1.2,l:-1.2},320);
  const mRing=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float band=exp(-pow((r-.82)*12.,2.));
   float n=fbm(vec2(atan(q.y,q.x)*3.+uT*2.,r*6.-uT*4.));
   vec3 c=mix(vec3(1.,.42,.05),vec3(1.,.96,.65),n*.6+.4)*2.2;
   gl_FragColor=vec4(c,band*(.65+n*.55)*uA);}`,{uT:{value:0},uA:{value:0}});
  const mTor=mkSh(`uniform float uA;void main(){gl_FragColor=vec4(vec3(1.,.78,.28)*2.3,uA);}`,{uA:{value:0}});
  const disc=new THREE.Mesh(GEO.plane,mRing);disc.rotation.x=-Math.PI/2;disc.position.set(up.x,.22,up.z);
  const tor=new THREE.Mesh(GEO.torus,mTor);tor.rotation.x=Math.PI/2;tor.position.set(up.x,.3,up.z);
  g.add(disc,tor);
  await B.tw(360,p=>{m.inner.position.y=p*3.2;mRing.uniforms.uA.value=p;mTor.uniforms.uA.value=p;disc.scale.setScalar(1.2+p);tor.scale.setScalar(.8+p*.6);},B.easeOut);
  B.jaw(u,1);B.pose(u,{b:.45},180);B.flash('#ffbb33',.42,200);
  await B.tw(680,p=>{
   m.inner.position.y=(1-Math.min(1,p*2.2))*3.2;
   const rad=1.8+p*(big?17.5:14.5);
   disc.scale.setScalar(rad);tor.scale.setScalar(rad*.82);
   mRing.uniforms.uT.value=p*6;mRing.uniforms.uA.value=1-p*.35;mTor.uniforms.uA.value=1-p*.5;
   if(Math.random()<.7){const a=Math.random()*6.28;B.pfx(V3(up.x+Math.cos(a)*rad*.8,.35,up.z+Math.sin(a)*rad*.8),{n:2,col:'#ffaa22',col2:'#ffffaa',sp:2.4,up:3.8,g:-3,life:420,size:.22});}
   if(p>.42&&!hitDone){
    doHit();B.shake(big?.46:.32,320);
    fs.forEach(f=>{B.hopU(f,1.4);if(window.Vfx)Vfx.ring(B.wp(f,.15),'#ffaa22',2.4,340);});
   }
  },B.easeOut);
  await B.tw(240,p=>{mRing.uniforms.uA.value=(1-p)*.65;mTor.uniforms.uA.value=(1-p)*.5;});
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 7. LANCE DE LAVE : 6 lances de magma solidifié projetées en faisceau droit */
async function lanceDeLave(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.2):B.center(u),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#cc3300',.4,.38),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);B.jaw(u,1);B.pose(u,{b:-.35,r:-.8,l:-.8},260);
  const mLnc=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float n=fbm(vU*7.+vec2(0.,-uT*4.));
   vec3 c=mix(vec3(.2,.06,.04),vec3(1.,.45,.05)*2.2,smoothstep(.35,.75,n));
   gl_FragColor=vec4(c,uA);}`,{uT:{value:0},uA:{value:1}});
  const mp0=B.mouthP(u),lances=[];
  for(let i=0;i<6;i++){
   const ang=i*Math.PI/3,sp=new THREE.Mesh(GEO.shard,mLnc);
   sp.scale.set(big?1.1:.9,big?2.2:1.8,big?1.1:.9);
   const p0=V3(mp0.x,mp0.y+Math.sin(ang)*1.2+.6,mp0.z+Math.cos(ang)*1.4);
   const f=fs[i%Math.max(1,fs.length)],p1=f?B.wp(f,1.1):tgt.clone();
   p1.y+=(Math.random()-.5)*.6;p1.z+=(Math.random()-.5)*.8;
   sp.position.copy(p0);sp.lookAt(p1);sp.rotateX(Math.PI/2);
   g.add(sp);lances.push({sp,p0,p1,dl:i*.055,hit:false});
  }
  await B.tw(320,p=>{mLnc.uniforms.uT.value=p*4;const sc=.2+p*.8;for(const l of lances)l.sp.scale.set((big?1.1:.9)*sc,(big?2.2:1.8)*sc,(big?1.1:.9)*sc);},B.easeOut);
  B.pose(u,{b:.35},180);B.flash('#ff5500',.32,160);
  await B.tw(620,p=>{
   mLnc.uniforms.uT.value=4+p*8;
   for(const l of lances){
    const lp=Math.max(0,Math.min(1,(p-l.dl)/.38));
    l.sp.position.lerpVectors(l.p0,l.p1,lp);
    if(lp>0&&lp<1&&Math.random()<.55)B.pfx(l.sp.position.clone(),{n:2,col:'#ff5500',col2:'#ffdd44',sp:1.8,up:.8,g:-2,life:280,size:.16});
    if(lp>=1&&!l.hit){
     l.hit=true;l.sp.visible=false;
     B.pfx(l.p1,{n:9,col:'#ff6600',col2:'#2a0d08',sp:4.2,up:2.6,g:-6,life:420,size:.2});
     if(window.Vfx)Vfx.ring(l.p1,'#ff5500',2.1,300);
    }
   }
   if(p>.45&&!hitDone){doHit();B.shake(big?.42:.3,280);fs.forEach(f=>B.hopU(f,1.3));}
  });
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 8. SOUFFLE DE FORGE : cône de flamme bleu-blanc ultra-chaude façon chalumeau */
async function souffleDeForge(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.1):B.center(u),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#66ccff',.36,.34),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);B.jaw(u,1);B.pose(u,{b:-.32},220);
  const mJet=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float n=fbm(vec2(vU.x*6.,vU.y*5.-uT*11.));
   vec3 c=mix(vec3(.18,.58,1.),vec3(.96,.99,1.),smoothstep(.2,.85,n+vU.y*.4))*2.4;
   float a=smoothstep(0.,.12,vU.y)*smoothstep(1.,.82,vU.y)*uA;
   gl_FragColor=vec4(c,a);}`,{uT:{value:0},uA:{value:0}});
  const mCore=mkSh(`uniform float uA;void main(){gl_FragColor=vec4(vec3(.95,.99,1.)*2.6,smoothstep(1.,.2,vU.y)*uA);}`,{uA:{value:0}});
  const mp=B.mouthP(u),dist=Math.max(4,mp.distanceTo(tgt)+2.2);
  const piv=new THREE.Group();piv.position.copy(mp);piv.lookAt(tgt);g.add(piv);
  const outer=new THREE.Mesh(GEO.cone,mJet);outer.rotation.x=-Math.PI/2;outer.position.z=dist*.5;outer.scale.set(big?2.1:1.6,dist,big?2.1:1.6);
  const inner=new THREE.Mesh(GEO.cone,mCore);inner.rotation.x=-Math.PI/2;inner.position.z=dist*.45;inner.scale.set(big?.75:.55,dist*.9,big?.75:.55);
  piv.add(outer,inner);
  B.flash('#aaddff',.38,180);
  await B.tw(820,p=>{
   const mp2=B.mouthP(u);piv.position.copy(mp2);piv.lookAt(tgt);
   const env=Math.sin(Math.min(1,p*1.12)*Math.PI);
   mJet.uniforms.uT.value=p*9;mJet.uniforms.uA.value=env*.95;mCore.uniforms.uA.value=env;
   const wob=1+Math.sin(p*52)*.08;outer.scale.set((big?2.1:1.6)*wob,dist*Math.min(1,p*3.5),(big?2.1:1.6)*wob);
   if(Math.random()<.85)B.pfx(tgt,{n:4,col:'#ffffff',col2:'#66ccff',sp:6.4,up:3.2,g:-7,life:360,size:.15});
   if(p>.36&&!hitDone){
    doHit();B.shake(big?.42:.3,320);
    if(window.Vfx)Vfx.ring(V3(tgt.x,.2,tgt.z),'#88ddff',big?4.6:3.6,340);
    fs.forEach(f=>B.hopU(f,1.2));
   }
  });
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 9. PLUIE DE SILEX : 12 éclats d'obsidienne enflammés en diagonale + explosions */
async function pluieDeSilex(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,s=B.side(u),ctr=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#3d120c',.35,.32),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,ctr);m.fly=1;B.jaw(u,1);B.pose(u,{b:-.38,r:-1.1,l:-1.1},300);
  const mObs=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float n=fbm(vU*8.+vec2(uT*2.,-uT*3.));
   float vein=smoothstep(.62,.78,n);
   vec3 c=mix(vec3(.07,.05,.09),vec3(1.,.42,.04)*2.4,vein);
   gl_FragColor=vec4(c,uA);}`,{uT:{value:0},uA:{value:1}},true,true);
  const shs=[];
  for(let i=0;i<12;i++){
   const f=fs[i%Math.max(1,fs.length)],tp=f?B.wp(f,.2):ctr;
   const p1=V3(tp.x+(Math.random()-.5)*4.2,.15,tp.z+(Math.random()-.5)*3.4);
   const p0=V3(p1.x-s*7.5,9.5+Math.random()*2.5,p1.z+(Math.random()-.5)*1.5);
   const sh=new THREE.Mesh(GEO.shard,mObs);sh.scale.set(1.2,1.6,1.2);
   sh.position.copy(p0);sh.lookAt(p1);sh.rotateX(Math.PI/2);
   g.add(sh);shs.push({sh,p0,p1,dl:i*.045,hit:false});
  }
  await B.tw(320,p=>{m.inner.position.y=p*(big?3.5:2.8);},B.easeOut);
  B.flash('#ff4400',.28,150);
  await B.tw(860,p=>{
   mObs.uniforms.uT.value=p*6;
   for(const k of shs){
    const lp=Math.max(0,Math.min(1,(p-k.dl)/.42));
    k.sh.position.lerpVectors(k.p0,k.p1,lp*lp);
    if(lp>0&&lp<1&&Math.random()<.4)B.pfx(k.sh.position.clone(),{n:2,col:'#ff6611',col2:'#221111',sp:1.5,up:1,g:-1,life:260,size:.16});
    if(lp>=1&&!k.hit){
     k.hit=true;k.sh.visible=false;
     B.pfx(k.p1,{n:8,col:'#ff6611',col2:'#ffdd55',sp:4.5,up:3.4,g:-8,life:420,size:.2});
     if(window.Vfx&&Math.random()<.55)Vfx.ring(k.p1,'#ff5511',2.2,300);
    }
   }
   if(p>.46&&!hitDone){doHit();B.shake(big?.44:.32,300);fs.forEach(f=>B.hopU(f,1.4));}
  });
  await B.tw(280,p=>{m.inner.position.y=(1-p)*(big?3.5:2.8);mObs.uniforms.uA.value=1-p;});
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 10. COEUR DE VOLCAN : sphère de magma pulsante qui sort du sol + 8 jets radiaux */
async function coeurDeVolcan(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,ctr=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone():B.center(u)).setY(.1),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#ff3b00',.34,.3),g=B.grp();g.position.set(ctr.x,0,ctr.z);
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,ctr);B.jaw(u,1);B.pose(u,{b:-.35,r:-.9,l:-.9},300);
  const mCore=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float n=fbm(vU*5.+vec2(uT*2.,-uT*2.5));
   vec3 c=mix(vec3(.4,.04,.01),vec3(1.,.88,.25)*2.3,smoothstep(.2,.82,n));
   gl_FragColor=vec4(c,uA);}`,{uT:{value:0},uA:{value:1}});
  const mJet=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float n=fbm(vec2(vU.x*5.,vU.y*4.-uT*9.));
   gl_FragColor=vec4(mix(vec3(1.,.22,.02),vec3(1.,.95,.45),n)*2.2,smoothstep(1.,.1,vU.y)*uA);}`,{uT:{value:0},uA:{value:0}});
  const core=new THREE.Mesh(GEO.sph,mCore);core.position.set(0,-1.5,0);core.scale.setScalar(.4);g.add(core);
  const jets=[];
  for(let i=0;i<8;i++){
   const piv=new THREE.Group();piv.position.set(0,2.2,0);piv.rotation.y=i*Math.PI/4;
   const j=new THREE.Mesh(GEO.cone,mJet);j.rotation.x=-Math.PI/2;j.position.z=4.2;j.scale.set(.55,8.4,.55);
   piv.add(j);g.add(piv);jets.push(piv);
  }
  await B.tw(480,p=>{
   const sc=(big?1.9:1.5)*p+Math.sin(p*28)*.12;
   core.position.y=-1.5+p*3.7;core.scale.setScalar(Math.max(.2,sc));
   mCore.uniforms.uT.value=p*5;B.shake(.16*p,90);
  },B.easeOut);
  B.flash('#ff6600',.48,220);B.shake(big?.54:.38,360);
  if(window.Vfx)Vfx.ring(V3(ctr.x,.2,ctr.z),'#ff5500',big?6:4.8,420);
  await B.tw(640,p=>{
   const pulse=1+Math.sin(p*36)*.15;
   core.scale.setScalar((big?1.9:1.5)*pulse*(1-p*.2));
   mCore.uniforms.uT.value=5+p*8;mJet.uniforms.uT.value=p*8;mJet.uniforms.uA.value=Math.sin(p*Math.PI);
   jets.forEach((pv,i)=>{pv.rotation.y=i*Math.PI/4+p*1.4;pv.scale.set(1,1,Math.min(1,p*3.2));});
   if(p>.24&&!hitDone){
    doHit();fs.forEach(f=>{B.hopU(f,1.6);B.pfx(B.wp(f,1),{n:10,col:'#ff6600',col2:'#ffee55',sp:4.6,up:3.5,g:-5,life:440,size:.22});});
   }
  });
  await B.tw(260,p=>{mCore.uniforms.uA.value=1-p;core.scale.setScalar((big?1.6:1.2)*(1+p*.6));});
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 11. TEMPÊTE DE BRAISES : tourbillon horizontal d'étincelles et rubans de feu */
async function tempeteDeBraises(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,ctr=ab.t==='enemy'&&t&&!t.dead?B.wp(t,.2):B.center(u),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#ff5500',.36,.34),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,ctr);m.fly=1;B.jaw(u,1);B.pose(u,{b:-.35,r:-1,l:-1},280);
  const mRib=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float n=fbm(vec2(vU.x*8.-uT*6.,vU.y*3.));
   vec3 c=mix(vec3(1.,.26,.02),vec3(1.,.92,.4),n)*2.1;
   gl_FragColor=vec4(c,smoothstep(0.,.2,vU.y)*smoothstep(1.,.8,vU.y)*uA);}`,{uT:{value:0},uA:{value:0}});
  const swirl=new THREE.Group();swirl.position.set(ctr.x,.2,ctr.z);g.add(swirl);
  const rings=[];
  for(let i=0;i<5;i++){
   const r=new THREE.Mesh(GEO.torus,mRib);
   r.rotation.x=Math.PI/2+(i%2?.18:-.18);r.position.y=.5+i*.85;
   r.scale.setScalar((big?2.4:1.9)+i*.55);swirl.add(r);rings.push(r);
  }
  await B.tw(320,p=>{m.inner.position.y=p*2.6;mRib.uniforms.uA.value=p*.9;mRib.uniforms.uT.value=p*4;swirl.rotation.y=p*4;},B.easeOut);
  B.flash('#ff7711',.34,180);
  await B.tw(780,p=>{
   swirl.rotation.y=4+p*14;mRib.uniforms.uT.value=4+p*10;
   rings.forEach((r,i)=>{r.rotation.z=p*(6+i*2);r.scale.setScalar(((big?2.4:1.9)+i*.55)*(1+Math.sin(p*12+i)*.15));});
   const a=p*24,rad=big?3.6:2.8;
   B.pfx(V3(ctr.x+Math.cos(a)*rad,.8+(p*3)%2.8,ctr.z+Math.sin(a)*rad),{n:3,col:'#ff7711',col2:'#ffee66',sp:3.4,up:2.6,g:-2,life:380,size:.2});
   if(p>.4&&!hitDone){
    doHit();B.shake(big?.44:.32,320);
    if(window.Vfx)Vfx.ring(V3(ctr.x,.2,ctr.z),'#ff6611',big?5.2:4.2,380);
    fs.forEach(f=>B.hopU(f,1.4));
   }
  });
  await B.tw(280,p=>{m.inner.position.y=(1-p)*2.6;mRib.uniforms.uA.value=(1-p)*.9;swirl.scale.setScalar(1+p*.4);});
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}


 /* === LOT 107 : cine_106_eau.js === */
/* ============================================================================
   LOT 106 — EAU / GLACE / ORAGE (12 cinématiques 3D uniques)
   Compatible cinematiques.js (Three.js r128, zéro precision mediump float).
   ============================================================================ */

/* 1. CASCADE CÉLESTE : Rideau de cascade verticale tombant du ciel + écume blanche au sol */
async function cascadeCeleste(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#0ea5e9',.42,.40);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);
  m.fly=1;B.pose(u,{b:-.4,r:-1.2,l:-1.2},260);B.jaw(u,1);
  const w=big?6.8:5.2,h=9.6;
  const mGate=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float n=fbm(vU*5.+vec2(uT*1.8,-uT*1.4));
   vec3 c=mix(vec3(.06,.45,.92),vec3(.82,.97,1.),n*.7+.3)*1.6;
   gl_FragColor=vec4(c,smoothstep(1.,.2,r)*uA);
  }`,{uT:{value:0},uA:{value:0}});
  const gate=new THREE.Mesh(GEO.plane,mGate);
  gate.rotation.x=Math.PI/2;gate.position.set(cPos.x,h,cPos.z);gate.scale.set(w*.62,big?2.4:1.9,1);g.add(gate);
  const mFall=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float s=fbm(vec2(vU.x*9.,vU.y*4.+uT*6.2));
   float foam=smoothstep(.45,.95,s)*smoothstep(0.,.18,vU.x)*smoothstep(1.,.82,vU.x);
   vec3 c=mix(vec3(.04,.52,.98),vec3(.92,.99,1.),foam)*1.65;
   float edge=smoothstep(0.,.12,vU.x)*smoothstep(1.,.88,vU.x);
   gl_FragColor=vec4(c,edge*(.55+foam*.45)*uA);
  }`,{uT:{value:0},uA:{value:0}});
  const falls=[];
  for(let i=0;i<2;i++){
   const f=new THREE.Mesh(GEO.plane,mFall);
   f.position.set(cPos.x,h,cPos.z+(i-.5)*.55);f.rotation.y=i*.22-.11;f.scale.set(w*.5,.05,1);
   g.add(f);falls.push(f);
  }
  const mFoam=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float n=fbm(vU*7.-vec2(uT*2.5,uT*2.1));
   vec3 c=mix(vec3(.35,.85,1.),vec3(1.),n*.75+.25)*1.6;
   gl_FragColor=vec4(c,smoothstep(1.,.15,r)*(.5+n*.5)*uA);
  }`,{uT:{value:0},uA:{value:0}});
  const foam=new THREE.Mesh(GEO.plane,mFoam);
  foam.rotation.x=-Math.PI/2;foam.position.set(cPos.x,.08,cPos.z);foam.scale.setScalar(.3);g.add(foam);
  await B.tw(340,p=>{
   m.inner.position.y=3.2*p;mGate.uniforms.uT.value=p*2;mGate.uniforms.uA.value=p;
  },B.easeOut);
  await B.tw(280,p=>{
   mGate.uniforms.uT.value=2+p*3;mFall.uniforms.uT.value=p*3;mFall.uniforms.uA.value=Math.min(1,p*2.2);
   falls.forEach(f=>{f.scale.y=h*.5*p;f.position.y=h-h*.5*p});
  },B.easeIn);
  B.flash('#bae6fd');B.shake(big?960:700);doHit();
  if(window.Vfx){Vfx.ring(cPos,'#38bdf8',big?12:9,720);Vfx.ring(cPos,'#ffffff',big?7.5:5.8,520)}
  await B.tw(560,p=>{
   mGate.uniforms.uT.value=5+p*4;mFall.uniforms.uT.value=3+p*6;mFoam.uniforms.uT.value=p*5;
   const k=p<.65?1:(1-p)/.35;
   mFall.uniforms.uA.value=k;mGate.uniforms.uA.value=k;mFoam.uniforms.uA.value=Math.sin(Math.min(1,p*1.4)*Math.PI)*.95+k*.25;
   foam.scale.setScalar(.8+p*(big?5.4:4.2));
   if(Math.random()<.8)B.pfx(V3(cPos.x+(Math.random()-.5)*w,.2,cPos.z+(Math.random()-.5)*2.4),{n:3,col:'#e0f2fe',col2:'#38bdf8',sp:5.5,up:6.5,g:14,drag:.9,life:480,size:.22,bn:1});
   m.inner.position.y=3.2*(1-p);
  },B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 2. LAME DE GIVRE : 3 gigantesques croissants de glace tranchants lancés en rafale horizontale */
async function lameDeGivre(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#67e8f9',.48,.45);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);
  const start=B.wp(u,1.2),dir=cPos.clone().sub(start).setY(0).normalize();
  const angY=Math.atan2(dir.x,dir.z);
  const mCres=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r1=length(q);float r2=length(q-vec2(.32,0.));
   float c=smoothstep(1.,.82,r1)*smoothstep(.58,.78,r2);
   if(c<.02)discard;
   float n=fbm(vU*8.+vec2(uT*3.,0.));
   vec3 col=mix(vec3(.22,.82,1.),vec3(.96,1.,1.),smoothstep(.2,.85,c)+n*.35)*1.85;
   gl_FragColor=vec4(col,c*uA);
  }`,{uT:{value:0},uA:{value:1}});
  const blades=[];
  for(let i=0;i<3;i++){
   const bm=new THREE.Mesh(GEO.plane,mCres);
   bm.rotation.set(Math.PI/2+(i-1)*.24,angY,0);
   bm.scale.setScalar(big?3.2:2.5);bm.visible=false;g.add(bm);
   blades.push({m:bm,delay:i*.16,tilt:(i-1)*.28,hit:false});
  }
  B.jaw(u,1);B.pose(u,{b:-.35,r:-1.1,l:1.1},200);
  await B.wait(160);
  B.pose(u,{b:.45,r:1.3,l:-1.3},260);
  const dist=start.distanceTo(cPos)+4.2;
  await B.tw(720,p=>{
   mCres.uniforms.uT.value=p*5;
   for(const b of blades){
    const lp=(p-b.delay)/.48;
    if(lp<0||lp>1.15){b.m.visible=false;continue}
    b.m.visible=true;
    const cl=Math.min(1,lp);
    const pos=start.clone().addScaledVector(dir,cl*dist);
    pos.y=1.15+b.tilt*1.4;
    b.m.position.copy(pos);
    b.m.rotation.y=angY+Math.PI/2;
    b.m.rotation.z=cl*1.8;
    if(Math.random()<.7)B.pfx(pos,{n:2,col:'#cffafe',col2:'#38bdf8',sp:3.2,up:1.2,g:6,drag:.9,life:320,size:.17});
    if(cl>=.62&&!b.hit){
     b.hit=true;
     B.flash('#cffafe');B.shake(big?580:420);doHit();
     if(window.Vfx)Vfx.ring(cPos,'#67e8f9',big?8.5:6.5,460);
     fs.forEach(x=>B.pfx(B.wp(x,1.0),{n:12,col:'#ecfeff',col2:'#06b6d4',sp:9.5,up:4.5,g:14,drag:.88,life:460,size:.22,bn:1}));
    }
   }
  },B.easeOut);
  await B.tw(220,p=>{mCres.uniforms.uA.value=1-p},B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 3. VORTEX DE BULLES : 18 bulles d'eau géantes irisées qui tourbillonnent puis éclatent ensemble */
async function vortexDeBulles(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#22d3ee',.50,.48);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);
  B.pose(u,{b:-.3,r:-1.0,l:-1.0},240);B.jaw(u,1);
  const mBub=mkSh(`uniform float uT,uA;void main(){
   float rim=pow(abs(sin(vU.y*3.14159)),.55);
   float irid=.5+.5*sin(vU.x*12.+vU.y*8.+uT*4.);
   vec3 c=mix(vec3(.18,.86,1.),vec3(.92,.62,1.),irid*.55)+vec3(.45,.85,1.)*(1.-rim);
   gl_FragColor=vec4(c*1.35,(0.32+(1.-rim)*.62)*uA);
  }`,{uT:{value:0},uA:{value:0}});
  const mSwirl=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float a=atan(q.y,q.x)+r*5.-uT*4.5;
   float s=pow(.5+.5*sin(a*4.),2.);
   gl_FragColor=vec4(mix(vec3(.08,.72,1.),vec3(.88,.98,1.),s)*1.5,smoothstep(1.,.1,r)*s*uA);
  }`,{uT:{value:0},uA:{value:0}});
  const swirl=new THREE.Mesh(GEO.plane,mSwirl);
  swirl.rotation.x=-Math.PI/2;swirl.position.set(cPos.x,.08,cPos.z);swirl.scale.setScalar(big?5.2:4.1);g.add(swirl);
  const bubs=[];
  for(let i=0;i<18;i++){
   const bm=new THREE.Mesh(GEO.sph,mBub);
   const a=(i/18)*Math.PI*2,rad=(big?3.8:3.0)+(i%3)*.85,sc=(big?.68:.54)+(i%4)*.14;
   bm.scale.setScalar(.05);g.add(bm);
   bubs.push({m:bm,a,rad,sc,y0:.4+(i%5)*.78});
  }
  await B.tw(720,p=>{
   mBub.uniforms.uT.value=p*5;mBub.uniforms.uA.value=Math.min(1,p*2.4);
   mSwirl.uniforms.uT.value=p*4;mSwirl.uniforms.uA.value=Math.sin(p*Math.PI)*.85;
   const pull=1-Math.max(0,(p-.55)/.45)*.72;
   bubs.forEach((b,i)=>{
    const ang=b.a+p*(5.8+(i%3)*.9),r=b.rad*pull;
    b.m.position.set(cPos.x+Math.cos(ang)*r,b.y0+Math.sin(p*8+i)*.45+p*.8,cPos.z+Math.sin(ang)*r);
    b.m.scale.setScalar(b.sc*Math.min(1,p*2.6)*(1+Math.sin(p*18+i)*.1));
   });
  },B.easeOut);
  B.flash('#a5f3fc');B.shake(big?900:640);doHit();
  if(window.Vfx){Vfx.ring(cPos,'#22d3ee',big?11.5:8.8,680);Vfx.ring(cPos,'#f0abfc',big?7.5:5.8,480)}
  bubs.forEach(b=>B.pfx(b.m.position.clone(),{n:7,col:'#e0f2fe',col2:'#38bdf8',sp:7.8,up:4.5,g:10,drag:.88,life:460,size:.21}));
  await B.tw(240,p=>{
   mBub.uniforms.uA.value=1-p;mSwirl.uniforms.uA.value=(1-p)*.5;
   bubs.forEach(b=>b.m.scale.multiplyScalar(1+p*.18));
  },B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 4. PLUIE ACIDE MARINE : Nuage bleu-vert toxique + 16 gouttes/aiguilles abyssales qui fument au sol */
async function pluieAcideMarine(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#0d9488',.34,.32);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);
  B.pose(u,{b:-.45,r:-1.2,l:-1.2},240);B.jaw(u,1);
  const mCloud=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float n=fbm(vU*4.5+vec2(uT*.9,-uT*.6));
   vec3 c=mix(vec3(.03,.24,.28),vec3(.12,.88,.68),n*.75);
   gl_FragColor=vec4(c,smoothstep(1.,.22,r)*(.65+n*.35)*uA);
  }`,{uT:{value:0},uA:{value:0}},true,true);
  const cloud=new THREE.Mesh(GEO.plane,mCloud);
  cloud.rotation.x=Math.PI/2;cloud.position.set(cPos.x,8.2,cPos.z);cloud.scale.setScalar(big?6.4:5.1);g.add(cloud);
  const mDrop=mkSh(`uniform float uA;void main(){
   vec3 c=mix(vec3(.04,.55,.52),vec3(.45,1.,.78),vU.y)*1.7;
   gl_FragColor=vec4(c,uA);
  }`,{uA:{value:0}});
  const drops=[];
  for(let i=0;i<16;i++){
   const dm=new THREE.Mesh(GEO.shard,mDrop);
   const a=(i/16)*Math.PI*2+i*.4,r=(.5+(i%4)*.95)*(big?1.15:.92);
   const dx=cPos.x+Math.cos(a)*r,dz=cPos.z+Math.sin(a)*r;
   dm.rotation.x=Math.PI;dm.scale.set(.24,big?1.9:1.5,.24);dm.position.set(dx,8.0,dz);
   g.add(dm);drops.push({m:dm,x:dx,z:dz,d:(i%8)*.055+(i>>3)*.12,hit:false});
  }
  await B.tw(360,p=>{mCloud.uniforms.uT.value=p*2;mCloud.uniforms.uA.value=p;mDrop.uniforms.uA.value=p},B.easeOut);
  B.shake(big?820:580);
  await B.tw(680,p=>{
   mCloud.uniforms.uT.value=2+p*4;
   for(const d of drops){
    const lp=Math.max(0,Math.min(1,(p-d.d)/.28));
    d.m.position.y=8.0*(1-lp*lp)+.08;
    if(lp>=1&&!d.hit){
     d.hit=true;
     if(!hitDone){B.flash('#2dd4bf');doHit()}
     const imp=V3(d.x,.1,d.z);
     if(window.Vfx)Vfx.ring(imp,'#14b8a6',2.8,360);
     B.pfx(imp,{n:7,col:'#5eead4',col2:'#0f766e',sp:3.2,up:5.2,g:-2,drag:.92,life:620,size:.24});
    }
   }
  },B.easeIn);
  await B.tw(280,p=>{const k=1-p;mCloud.uniforms.uA.value=k;mDrop.uniforms.uA.value=k},B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 5. ICEBERG GÉANT : Énorme bloc/cristal d'iceberg tombant du ciel et se fracassant en éclats */
async function icebergGeant(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#38bdf8',.40,.38);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);
  m.fly=1;B.pose(u,{b:-.4,r:-1.3,l:-1.3},240);B.jaw(u,1);
  const mIce=mkSh(`${GLSL_N}uniform float uA;void main(){
   float n=fbm(vU*6.);
   vec3 c=mix(vec3(.12,.58,.96),vec3(.92,.99,1.),vU.y*.65+n*.45)*1.45;
   gl_FragColor=vec4(c,uA);
  }`,{uA:{value:0}},true,true);
  const berg=new THREE.Group();berg.position.set(cPos.x,11.5,cPos.z);g.add(berg);
  const sc=big?1.35:1.05;
  const parts=[[0,0,0,2.2,3.4,2.2,Math.PI,0],[.9,.6,.5,1.4,2.4,1.3,Math.PI-.25,.4],[-.9,.5,-.4,1.3,2.3,1.4,Math.PI+.22,-.35],[0,1.2,0,1.9,2.1,1.9,0,.2]];
  parts.forEach(p=>{
   const pm=new THREE.Mesh(GEO.shard,mIce);
   pm.position.set(p[0]*sc,p[1]*sc,p[2]*sc);pm.scale.set(p[3]*sc,p[4]*sc,p[5]*sc);
   pm.rotation.set(p[6],p[7],0);berg.add(pm);
  });
  const mShad=mkSh(`uniform float uA;void main(){
   float r=length(vU*2.-1.);if(r>1.)discard;
   gl_FragColor=vec4(vec3(.02,.12,.26),smoothstep(1.,.1,r)*uA*.7);
  }`,{uA:{value:0}},true,true);
  const shad=new THREE.Mesh(GEO.plane,mShad);
  shad.rotation.x=-Math.PI/2;shad.position.set(cPos.x,.06,cPos.z);shad.scale.setScalar(.5);g.add(shad);
  await B.tw(380,p=>{
   m.inner.position.y=2.8*p;mIce.uniforms.uA.value=p;mShad.uniforms.uA.value=p;
   shad.scale.setScalar(.8+p*(big?3.6:2.8));berg.rotation.y=p*.6;
  },B.easeOut);
  await B.tw(250,p=>{
   berg.position.y=11.5*(1-p*p)+1.3;m.inner.position.y=2.8*(1-p);
   shad.scale.setScalar((big?4.4:3.6)*(1+p*.25));
  },B.easeIn);
  B.flash('#e0f2fe');B.shake(big?1180:860);doHit();
  if(window.Vfx){Vfx.ring(cPos,'#38bdf8',big?14:10.5,820);Vfx.ring(cPos,'#ffffff',big?9.5:7.2,560)}
  berg.visible=false;
  const shards=[];
  for(let i=0;i<14;i++){
   const sm=new THREE.Mesh(GEO.shard,mIce);
   const a=(i/14)*Math.PI*2;
   sm.position.set(cPos.x,1.2,cPos.z);sm.scale.set(.45+Math.random()*.45,.9+Math.random()*.8,.45);
   g.add(sm);shards.push({m:sm,vx:Math.cos(a)*(4+Math.random()*4.5),vy:4.5+Math.random()*4,vz:Math.sin(a)*(4+Math.random()*4.5)});
  }
  fs.forEach(x=>B.pfx(B.wp(x,.6),{n:20,col:'#e0f2fe',col2:'#0284c7',sp:11,up:7,g:16,drag:.88,life:620,size:.26,bn:1}));
  await B.tw(440,p=>{
   mIce.uniforms.uA.value=1-p;mShad.uniforms.uA.value=(1-p)*.6;
   shards.forEach(s=>{
    s.m.position.set(cPos.x+s.vx*p,Math.max(.1,1.2+s.vy*p-7.5*p*p),cPos.z+s.vz*p);
    s.m.rotation.x+=.22;s.m.rotation.z+=.18;
   });
  },B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 6. COURANT ÉLECTRIQUE : Tapis d'eau électrifié au sol + 6 décharges verticales bleu-blanc */
async function courantElectrique(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#2563eb',.32,.30);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);
  B.pose(u,{b:.35,r:-1.0,l:-1.0},220);B.jaw(u,1);
  const mCarpet=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float n=fbm(vU*9.+vec2(uT*4.,-uT*3.));
   float arc=smoothstep(.62,.92,sin(n*18.+uT*14.)*.5+.5);
   vec3 c=mix(vec3(.04,.32,.88),vec3(.88,.97,1.),arc)*1.75;
   gl_FragColor=vec4(c,smoothstep(1.,.15,r)*(.45+arc*.55)*uA);
  }`,{uT:{value:0},uA:{value:0}});
  const carpet=new THREE.Mesh(GEO.plane,mCarpet);
  carpet.rotation.x=-Math.PI/2;carpet.position.set(cPos.x,.07,cPos.z);carpet.scale.setScalar(.5);g.add(carpet);
  const mBolt=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float zig=sin(vU.y*22.+uT*26.)*.22;
   float core=exp(-abs(vU.x-.5+zig)*14.);
   vec3 c=mix(vec3(.2,.68,1.),vec3(1.),core)*2.1;
   gl_FragColor=vec4(c,core*uA);
  }`,{uT:{value:0},uA:{value:0}});
  const bolts=[];
  for(let i=0;i<6;i++){
   const bm=new THREE.Mesh(GEO.cyl,mBolt);
   const a=(i/6)*Math.PI*2,r=(big?3.6:2.8)*(.55+(i%2)*.45);
   const bx=cPos.x+Math.cos(a)*r,bz=cPos.z+Math.sin(a)*r;
   bm.position.set(bx,4.5,bz);bm.scale.set(big?.75:.58,9,big?.75:.58);bm.visible=false;
   g.add(bm);bolts.push({m:bm,x:bx,z:bz,d:i*.10,hit:false});
  }
  await B.tw(320,p=>{
   mCarpet.uniforms.uT.value=p*3;mCarpet.uniforms.uA.value=p;
   carpet.scale.setScalar(.8+p*(big?5.8:4.5));
  },B.easeOut);
  B.shake(big?980:720);
  await B.tw(680,p=>{
   mCarpet.uniforms.uT.value=3+p*8;mBolt.uniforms.uT.value=p*8;mBolt.uniforms.uA.value=1;
   for(const b of bolts){
    const lp=(p-b.d)/.32;
    b.m.visible=lp>=0&&lp<=1;
    if(b.m.visible){
     b.m.rotation.y=p*18;
     if(!b.hit){
      b.hit=true;B.flash('#93c5fd');doHit();
      const imp=V3(b.x,.1,b.z);
      if(window.Vfx)Vfx.ring(imp,'#60a5fa',big?5.2:4.0,420);
      B.pfx(imp,{n:10,col:'#ffffff',col2:'#3b82f6',sp:8.5,up:6,g:10,drag:.88,life:420,size:.2});
     }
    }
   }
  },B.easeOut);
  await B.tw(240,p=>{const k=1-p;mCarpet.uniforms.uA.value=k;mBolt.uniforms.uA.value=k},B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 7. MIROIR D'EAU : Flaque miroir géante sous les ennemis d'où surgissent 8 colonnes d'eau cristalline */
async function miroirDEau(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#0284c7',.44,.42);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);
  B.pose(u,{b:-.35,r:-1.1,l:-1.1},240);B.jaw(u,1);
  const mPool=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float rip=sin(r*24.-uT*8.)*.5+.5;
   vec3 c=mix(vec3(.04,.38,.78),vec3(.88,.98,1.),rip*.65+smoothstep(.88,1.,r))*1.55;
   gl_FragColor=vec4(c,smoothstep(1.,.08,r)*uA*.92);
  }`,{uT:{value:0},uA:{value:0}});
  const pool=new THREE.Mesh(GEO.plane,mPool);
  pool.rotation.x=-Math.PI/2;pool.position.set(cPos.x,.06,cPos.z);pool.scale.setScalar(.3);g.add(pool);
  const mCol=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float s=fbm(vec2(vU.x*7.,vU.y*5.-uT*6.5));
   vec3 c=mix(vec3(.1,.65,1.),vec3(.95,1.,1.),s*.7+.25)*1.75;
   gl_FragColor=vec4(c,(.55+s*.45)*smoothstep(1.,.75,vU.y)*uA);
  }`,{uT:{value:0},uA:{value:0}});
  const cols=[];
  for(let i=0;i<8;i++){
   const cm=new THREE.Mesh(GEO.cyl,mCol);
   const a=(i/8)*Math.PI*2,r=(big?3.6:2.8)*(i%2?.95:.52);
   cm.position.set(cPos.x+Math.cos(a)*r,.05,cPos.z+Math.sin(a)*r);
   cm.scale.set(big?.56:.44,.05,big?.56:.44);g.add(cm);
   cols.push({m:cm,h:(big?8.2:6.5)+(i%3)*1.1,d:i*.04});
  }
  await B.tw(360,p=>{
   mPool.uniforms.uT.value=p*3;mPool.uniforms.uA.value=p;
   pool.scale.setScalar(.5+p*(big?5.4:4.2));
  },B.easeOut);
  B.flash('#bae6fd');B.shake(big?940:680);doHit();
  if(window.Vfx){Vfx.ring(cPos,'#38bdf8',big?12:9.2,720);Vfx.ring(cPos,'#ffffff',big?8:6.2,520)}
  await B.tw(580,p=>{
   mPool.uniforms.uT.value=3+p*6;mCol.uniforms.uT.value=p*7;
   const fade=p<.6?1:(1-p)/.4;
   mCol.uniforms.uA.value=fade;mPool.uniforms.uA.value=fade*.9;
   cols.forEach(c=>{
    const lp=Math.max(0,Math.min(1,(p-c.d)/.32));
    const h=c.h*Math.sin(Math.min(1,lp)*Math.PI*.5)*(.7+.3*fade);
    c.m.scale.y=Math.max(.05,h);c.m.position.y=h*.5;c.m.rotation.y=p*6;
   });
   if(Math.random()<.75)B.pfx(V3(cPos.x+(Math.random()-.5)*5,2.5,cPos.z+(Math.random()-.5)*4),{n:3,col:'#e0f2fe',col2:'#38bdf8',sp:4.2,up:7,g:14,drag:.9,life:480,size:.21});
  },B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 8. TYPHON DES MERS : Double trombe marine jumelle qui avance en spirale croisée sur la ligne adverse */
async function typhonDesMers(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#0369a1',.38,.36);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);
  const start=B.wp(u,0),dir=cPos.clone().sub(start).setY(0).normalize();
  const perp=V3(-dir.z,0,dir.x);
  const dist=start.distanceTo(cPos)+2.2;
  B.pose(u,{b:-.35,r:-1.2,l:-1.2},220);B.jaw(u,1);
  const mSpout=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float sw=fbm(vec2(vU.x*6.+vU.y*4.-uT*5.,vU.y*6.-uT*4.));
   vec3 c=mix(vec3(.04,.48,.92),vec3(.88,.98,1.),sw*.75+.2)*1.65;
   gl_FragColor=vec4(c,(.45+sw*.55)*uA);
  }`,{uT:{value:0},uA:{value:0}});
  const spouts=[];
  for(let i=0;i<2;i++){
   const grp=new THREE.Group();
   const cone=new THREE.Mesh(GEO.cone,mSpout);
   cone.rotation.x=Math.PI;cone.scale.set(big?1.55:1.2,big?7.8:6.4,big?1.55:1.2);cone.position.y=big?3.9:3.2;
   const ring=new THREE.Mesh(GEO.torus,mSpout);
   ring.rotation.x=Math.PI/2;ring.position.y=.35;ring.scale.setScalar(big?1.7:1.35);
   grp.add(cone,ring);g.add(grp);spouts.push(grp);
  }
  await B.tw(780,p=>{
   mSpout.uniforms.uT.value=p*8;mSpout.uniforms.uA.value=p<.85?Math.min(1,p*3):(1-p)/.15;
   const prog=Math.min(1,p*1.12);
   const base=start.clone().addScaledVector(dir,prog*dist);
   const amp=(big?2.4:1.9)*Math.sin(prog*Math.PI);
   const wave=Math.sin(prog*Math.PI*2.5);
   spouts[0].position.copy(base).addScaledVector(perp,wave*amp);
   spouts[1].position.copy(base).addScaledVector(perp,-wave*amp);
   spouts[0].rotation.y=p*14;spouts[1].rotation.y=-p*14;
   if(Math.random()<.8)spouts.forEach(sp=>B.pfx(V3(sp.position.x,.3,sp.position.z),{n:2,col:'#bae6fd',col2:'#0284c7',sp:4.5,up:6.5,g:10,drag:.9,life:420,size:.21}));
   if(p>=.58&&!hitDone){
    B.flash('#7dd3fc');B.shake(big?980:720);doHit();
    if(window.Vfx){Vfx.ring(cPos,'#0ea5e9',big?12.5:9.5,740);Vfx.ring(cPos,'#e0f2fe',big?8:6,520)}
    fs.forEach(x=>B.pfx(B.wp(x,1.0),{n:16,col:'#e0f2fe',col2:'#0284c7',sp:9.5,up:7.5,g:12,drag:.88,life:540,size:.24}));
   }
  },B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 9. FOUDRE EN CROIX : Croix de 4 méga-éclairs au sol + pilier électrique central frappant du ciel */
async function foudreEnCroix(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#1d4ed8',.26,.24);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);
  m.fly=1;B.pose(u,{b:-.45,r:-1.3,l:-1.3},220);B.jaw(u,1);
  const mBeam=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float j=sin(vU.y*20.+uT*28.)*.18;
   float core=exp(-abs(vU.x-.5+j)*11.);
   vec3 c=mix(vec3(.25,.65,1.),vec3(1.,.98,.85),core)*2.2;
   gl_FragColor=vec4(c,core*uA);
  }`,{uT:{value:0},uA:{value:0}});
  const pillar=new THREE.Mesh(GEO.cyl,mBeam);
  pillar.position.set(cPos.x,6.2,cPos.z);pillar.scale.set(big?1.45:1.1,12.4,big?1.45:1.1);pillar.visible=false;g.add(pillar);
  const arms=[];
  const len=big?11:8.6;
  for(let i=0;i<4;i++){
   const am=new THREE.Mesh(GEO.plane,mBeam);
   am.rotation.x=-Math.PI/2;am.rotation.z=i*Math.PI/2;
   am.position.set(cPos.x,.14,cPos.z);am.scale.set(big?1.25:.95,.1,1);am.visible=false;
   g.add(am);arms.push(am);
  }
  await B.tw(280,p=>{
   m.inner.position.y=3.4*p;
   if(Math.random()<.7)B.pfx(B.wp(u,1.2),{n:2,col:'#ffffff',col2:'#60a5fa',sp:4,up:2,g:0,drag:.9,life:260,size:.18});
  },B.easeOut);
  pillar.visible=true;arms.forEach(a=>a.visible=true);
  B.flash('#e0f2fe');B.shake(big?1180:860);doHit();
  if(window.Vfx){Vfx.ring(cPos,'#60a5fa',big?14:10.5,760);Vfx.ring(cPos,'#fef08a',big?9:6.8,520)}
  fs.forEach(x=>B.pfx(B.wp(x,.9),{n:18,col:'#ffffff',col2:'#3b82f6',sp:11,up:6,g:12,drag:.88,life:520,size:.24}));
  await B.tw(520,p=>{
   mBeam.uniforms.uT.value=p*10;
   const k=p<.55?1:(1-p)/.45;
   mBeam.uniforms.uA.value=k;
   pillar.rotation.y=p*20;pillar.scale.x=(big?1.45:1.1)*(.7+.5*k);pillar.scale.z=pillar.scale.x;
   const ext=Math.min(1,p*3.5)*len*.5;
   arms.forEach((a,i)=>{
    const ang=i*Math.PI/2;
    a.scale.y=ext;a.position.set(cPos.x+Math.cos(ang)*ext,.14,cPos.z+Math.sin(ang)*ext);
   });
   m.inner.position.y=3.4*(1-p);
  },B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 10. ÉCUME TRANCHANTE : 5 vagues-lames basses et ultra-rapides qui glissent au ras du sol en éventail */
async function ecumeTranchante(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#06b6d4',.48,.46);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);
  const start=B.wp(u,0),dir=cPos.clone().sub(start).setY(0).normalize();
  const baseAng=Math.atan2(dir.x,dir.z),dist=start.distanceTo(cPos)+4.5;
  B.pose(u,{b:.4,r:1.2,l:-1.2},200);B.jaw(u,1);
  const mFin=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float f=smoothstep(.0,.5,vU.x)*smoothstep(1.,.55,vU.x);
   float crest=smoothstep(.45,.95,vU.y+fbm(vU*6.+vec2(uT*4.,0.))*.25);
   vec3 c=mix(vec3(.04,.62,.98),vec3(.96,1.,1.),crest)*1.8;
   gl_FragColor=vec4(c,f*(.5+crest*.5)*uA);
  }`,{uT:{value:0},uA:{value:1}});
  const fins=[];
  for(let i=0;i<5;i++){
   const ang=baseAng+(i-2)*(big?.22:.18);
   const fm=new THREE.Mesh(GEO.plane,mFin);
   fm.rotation.y=ang+Math.PI/2;
   fm.scale.set(big?1.9:1.5,big?1.25:.98,1);
   g.add(fm);
   fins.push({m:fm,dx:Math.sin(ang),dz:Math.cos(ang)});
  }
  await B.tw(560,p=>{
   mFin.uniforms.uT.value=p*6;
   mFin.uniforms.uA.value=p<.75?1:(1-p)/.25;
   fins.forEach(f=>{
    const d=p*dist;
    f.m.position.set(start.x+f.dx*d,.55,start.z+f.dz*d);
    if(Math.random()<.45)B.pfx(V3(f.m.position.x,.12,f.m.position.z),{n:2,col:'#ecfeff',col2:'#38bdf8',sp:3.5,up:2.5,g:10,drag:.9,life:280,size:.16});
   });
   if(p>=.52&&!hitDone){
    B.flash('#a5f3fc');B.shake(big?840:600);doHit();
    if(window.Vfx)Vfx.ring(cPos,'#22d3ee',big?11:8.4,600);
    fs.forEach(x=>B.pfx(B.wp(x,.6),{n:14,col:'#ffffff',col2:'#06b6d4',sp:9.5,up:4.5,g:14,drag:.88,life:460,size:.22,bn:1}));
   }
  },B.easeIn);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 11. CRISTAUX DE SEL : 10 pyramides de cristal blanc-cyan qui poussent brutalement en cercle autour des cibles */
async function cristauxDeSel(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#67e8f9',.52,.50);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);
  B.pose(u,{b:-.3,r:-1.1,l:-1.1},220);B.jaw(u,1);
  const mSalt=mkSh(`${GLSL_N}uniform float uA;void main(){
   float facet=step(.48,fbm(vU*8.))*.25;
   vec3 c=mix(vec3(.55,.94,1.),vec3(1.),vU.y*.7+facet)*1.55;
   gl_FragColor=vec4(c,uA);
  }`,{uA:{value:1}},true,true);
  const mRing=mkSh(`uniform float uA;void main(){gl_FragColor=vec4(vec3(.78,.98,1.)*1.7,uA);}`,{uA:{value:0}});
  const ring=new THREE.Mesh(GEO.torus,mRing);
  ring.rotation.x=Math.PI/2;ring.position.set(cPos.x,.1,cPos.z);ring.scale.setScalar(big?3.8:3.0);g.add(ring);
  const crys=[];
  for(let i=0;i<10;i++){
   const cm=new THREE.Mesh(GEO.shard,mSalt);
   const a=(i/10)*Math.PI*2,rad=(big?3.4:2.6)+(i%2)*.55;
   cm.position.set(cPos.x+Math.cos(a)*rad,0,cPos.z+Math.sin(a)*rad);
   cm.rotation.set(Math.sin(a)*.22,a,-Math.cos(a)*.22);
   cm.scale.set(big?1.05:.82,.02,big?1.05:.82);g.add(cm);
   crys.push({m:cm,h:(big?3.4:2.6)+(i%3)*.75,d:i*.028});
  }
  await B.tw(240,p=>{mRing.uniforms.uA.value=p*.85;ring.rotation.z=p*4},B.easeOut);
  B.flash('#ecfeff');B.shake(big?960:700);doHit();
  if(window.Vfx){Vfx.ring(cPos,'#a5f3fc',big?11.5:8.8,680);Vfx.ring(cPos,'#ffffff',big?7.8:6.0,480)}
  await B.tw(440,p=>{
   crys.forEach(c=>{
    const lp=Math.max(0,Math.min(1,(p-c.d)/.35));
    c.m.scale.y=Math.max(.02,c.h*lp);
   });
   if(Math.random()<.7)B.pfx(V3(cPos.x+(Math.random()-.5)*5,.5,cPos.z+(Math.random()-.5)*5),{n:3,col:'#ffffff',col2:'#67e8f9',sp:6.5,up:6,g:16,drag:.88,life:480,size:.2,bn:1});
  },B.easeOut);
  await B.tw(320,p=>{
   const k=1-p;mSalt.uniforms.uA.value=k;mRing.uniforms.uA.value=k*.8;
   crys.forEach(c=>c.m.position.y=-p*1.2);
  },B.easeIn);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 12. DÉLUGE ABYSSAL : Sphère d'eau sombre qui grossit au-dessus des ennemis puis éclate en pluie torrentielle */
async function delugeAbyssal(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=ab.t==='enemy'&&t&&!t.dead?B.wp(t,0):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#0f172a',.28,.26);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);
  m.fly=1;B.pose(u,{b:-.45,r:-1.25,l:-1.25},260);B.jaw(u,1);
  const mOrb=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float n=fbm(vU*6.+vec2(uT*2.5,-uT*2.1));
   vec3 c=mix(vec3(.02,.14,.38),vec3(.12,.68,.95),n*.75)*1.45;
   gl_FragColor=vec4(c,uA*.92);
  }`,{uT:{value:0},uA:{value:0}},true,true);
  const orb=new THREE.Mesh(GEO.sph,mOrb);
  orb.position.set(cPos.x,6.6,cPos.z);orb.scale.setScalar(.25);g.add(orb);
  const mRain=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float st=fbm(vec2(vU.x*16.,vU.y*4.+uT*9.));
   float r=smoothstep(.42,.88,st);
   vec3 c=mix(vec3(.08,.45,.88),vec3(.75,.95,1.),r)*1.6;
   gl_FragColor=vec4(c,r*uA);
  }`,{uT:{value:0},uA:{value:0}});
  const rain=new THREE.Mesh(GEO.cyl,mRain);
  rain.position.set(cPos.x,3.8,cPos.z);rain.scale.set(big?4.8:3.7,7.8,big?4.8:3.7);rain.visible=false;g.add(rain);
  await B.tw(520,p=>{
   m.inner.position.y=3.2*p;
   mOrb.uniforms.uT.value=p*4;mOrb.uniforms.uA.value=Math.min(1,p*2);
   orb.scale.setScalar(.3+p*(big?2.75:2.15)+Math.sin(p*28)*.08);
   orb.rotation.y=p*3;
  },B.easeOut);
  orb.visible=false;rain.visible=true;
  B.flash('#38bdf8');B.shake(big?1100:800);doHit();
  if(window.Vfx){Vfx.ring(cPos,'#0284c7',big?13.5:10,780);Vfx.ring(cPos,'#bae6fd',big?8.8:6.6,540)}
  fs.forEach(x=>B.pfx(B.wp(x,1.0),{n:20,col:'#7dd3fc',col2:'#0c4a6e',sp:10,up:5.5,g:16,drag:.88,life:580,size:.25,bn:1}));
  await B.tw(560,p=>{
   mRain.uniforms.uT.value=p*7;mRain.uniforms.uA.value=p<.65?.95:(1-p)/.35;
   rain.rotation.y=p*3;m.inner.position.y=3.2*(1-p);
   if(Math.random()<.85)B.pfx(V3(cPos.x+(Math.random()-.5)*7,.2,cPos.z+(Math.random()-.5)*5),{n:3,col:'#bae6fd',col2:'#0369a1',sp:5,up:5.5,g:16,drag:.9,life:440,size:.2,bn:1});
  },B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}


 /* === LOT 107 : cine_106_nature.js === */
/* 11 cinématiques Nature / Terre / Venin (compatibles cinematiques.js, Three.js r128) */

/* 1. FORÊT DE BAMBOUS — 12 tiges de bambou/lances vertes qui percent le sol sous toute la zone ennemie */
async function foretDeBambous(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#2d8a4e',.46,.42);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);B.pose(u,{b:-.4,r:-1.1,l:-1.1},220);B.jaw(u,1);
  const mZone=mkSh(`uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float ring=smoothstep(.78,.95,r)*1.4+pow(1.-r,2.2)*.55;
   gl_FragColor=vec4(vec3(.22,.92,.42)*1.5,ring*uA);
  }`,{uT:{value:0},uA:{value:0}});
  const zone=new THREE.Mesh(GEO.plane,mZone);
  zone.rotation.x=-Math.PI/2;zone.position.set(cPos.x,.06,cPos.z);zone.scale.setScalar(big?5.2:4.2);g.add(zone);
  const mBam=mkSh(`uniform float uA;void main(){
   float node=smoothstep(.06,.0,abs(fract(vU.y*5.)-.5));
   vec3 col=mix(vec3(.12,.58,.24),vec3(.55,.98,.42),vU.y*.65+node*.55);
   gl_FragColor=vec4(col*1.25,uA);
  }`,{uA:{value:1}},true,true);
  const stalks=[];
  for(let i=0;i<12;i++){
   const ang=i/12*Math.PI*2+(i%2)*.25,rad=(i<4?1.2:2.8)+(i%3)*.65;
   const x=cPos.x+Math.cos(ang)*rad*(big?1.15:.95),z=cPos.z+Math.sin(ang)*rad*(big?1.15:.95);
   const h=big?5.8+(i%3)*1.2:4.6+(i%3)*.9;
   const st=new THREE.Mesh(GEO.cyl,mBam),tip=new THREE.Mesh(GEO.shard,mBam);
   st.scale.set(.19,h,.19);st.position.set(x,-h*.6,z);
   tip.scale.set(.85,.95,.85);tip.position.set(x,-h*.1,z);
   const tilt=(i%2?1:-1)*.08;st.rotation.z=tilt;tip.rotation.z=tilt;
   g.add(st);g.add(tip);stalks.push({st,tip,x,z,h,d:i*.045,hit:false});
  }
  await B.tw(280,p=>{mZone.uniforms.uT.value=p*3;mZone.uniforms.uA.value=p*.9;},B.easeOut);
  B.shake(big?780:540);
  await B.tw(720,p=>{
   for(const s of stalks){
    const lp=Math.max(0,Math.min(1,(p-s.d)/.22));
    const e=1-Math.pow(1-lp,3);
    s.st.position.y=-s.h*.55+e*s.h*1.05;
    s.tip.position.y=s.st.position.y+s.h*.5;
    if(lp>.35&&!s.hit){
     s.hit=true;const ep=V3(s.x,.15,s.z);
     if(window.Vfx)Vfx.ring(ep,'#4ade80',2.0,320);
     B.pfx(ep,{n:6,col:'#22c55e',col2:'#bef264',sp:5.2,up:5.5,g:10,drag:.9,life:420,size:.17,bn:1});
    }
   }
   if(p>.28&&!hitDone){doHit();B.flash('#4ade80');fs.forEach(x=>B.hopU(x,big?1.1:.8,380));}
   if(p>.72){const k=1-(p-.72)/.28;mBam.uniforms.uA.value=k;mZone.uniforms.uA.value=k*.8;}
  },B.lin);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 2. PLUIE DE POLLEN — Nuage doré scintillant + pluie lumineuse de pollen magique (alliés ou ennemis) */
async function pluieDePollen(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,isAlly=(ab.t==='allAllies'||ab.t==='ally'||ab.t==='self');
 const list=isAlly?B.allies(u):(ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u));
 const cPos=isAlly?B.upos(u):B.center(u);
 const restore=moodLight('#e6b83a',.55,.52);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);m.fly=1;B.pose(u,{b:-.35,r:-1.2,l:-1.2},260);B.jaw(u,1);
  const mCloud=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float n=fbm(vU*5.+vec2(uT*.9,-uT*.6));
   float spk=pow(max(0.,sin(vU.x*42.+uT*8.)*sin(vU.y*42.-uT*7.)),6.)*1.4;
   vec3 col=mix(vec3(.95,.72,.15),vec3(1.,.98,.72),n*.7+spk*.4)*1.55;
   gl_FragColor=vec4(col,smoothstep(1.,.22,r)*(.55+n*.45)*uA);
  }`,{uT:{value:0},uA:{value:0}});
  const cloud=new THREE.Mesh(GEO.plane,mCloud);
  cloud.rotation.x=Math.PI/2;cloud.position.set(cPos.x,6.8,cPos.z);cloud.scale.setScalar(big?6.4:5.0);g.add(cloud);
  const mMote=mkSh(`uniform float uA;void main(){gl_FragColor=vec4(vec3(1.,.92,.45)*1.9,uA);}`,{uA:{value:0}});
  const motes=[];
  for(let i=0;i<18;i++){
   const ang=i*2.399,rad=.6+(i/18)*(big?4.2:3.3);
   const sp=new THREE.Mesh(GEO.sph,mMote);sp.scale.setScalar(.14+(i%3)*.06);
   sp.position.set(cPos.x+Math.cos(ang)*rad,6.6+(i%4)*.4,cPos.z+Math.sin(ang)*rad);
   g.add(sp);motes.push({m:sp,bx:sp.position.x,bz:sp.position.z,ph:i*.7,d:(i%6)*.07,hit:false});
  }
  await B.tw(320,p=>{m.inner.position.y=p*2.6;mCloud.uniforms.uT.value=p*2;mCloud.uniforms.uA.value=p;mMote.uniforms.uA.value=p;},B.easeOut);
  await B.tw(780,p=>{
   mCloud.uniforms.uT.value=2+p*4;
   for(const mt of motes){
    const lp=Math.max(0,Math.min(1,(p-mt.d)/.55));
    mt.m.position.y=6.6*(1-lp)+.2;
    mt.m.position.x=mt.bx+Math.sin(p*10+mt.ph)*.55;
    mt.m.position.z=mt.bz+Math.cos(p*9+mt.ph)*.55;
    if(lp>=.95&&!mt.hit){
     mt.hit=true;
     B.pfx(mt.m.position.clone(),{n:4,col:'#fde047',col2:'#fef9c3',sp:2.6,up:2.4,g:-.8,drag:1.2,life:520,size:.16});
    }
   }
   if(p>.45&&!hitDone){
    doHit();B.flash('#fde047');B.shake(isAlly?180:(big?520:340));
    list.forEach(x=>{if(window.Vfx)Vfx.ring(B.upos(x),'#facc15',2.8,560);B.hopU(x,isAlly?.45:.75,380);});
   }
   if(p>.75){const k=1-(p-.75)/.25;mCloud.uniforms.uA.value=k;mMote.uniforms.uA.value=k;m.inner.position.y=2.6*k;}
  },B.lin);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 3. SÉISME EN ÉTOILE — 5 lignes de pics rocheux jaillissant en étoile depuis le lanceur vers tous les ennemis */
async function seismeEnEtoile(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,uPos=B.upos(u),cPos=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#8c5a2b',.42,.4);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);m.fly=1;B.pose(u,{b:-.45,r:-1.3,l:-1.3},200);
  await B.tw(220,p=>m.inner.position.y=Math.sin(p*Math.PI)*2.4,B.easeIn);
  m.inner.position.y=0;B.jaw(u,1);B.shake(big?960:680);
  if(window.Vfx)Vfx.ring(uPos,'#d97706',big?5.5:4.2,480);
  const mRock=mkSh(`${GLSL_N}uniform float uA;void main(){
   float n=fbm(vU*7.);
   vec3 col=mix(vec3(.22,.14,.09),vec3(.68,.42,.2),n*.7+vU.y*.3);
   float lava=smoothstep(.82,.98,n)*(1.-vU.y);
   gl_FragColor=vec4(col+vec3(1.,.55,.12)*lava*1.6,uA);
  }`,{uA:{value:1}},true,true);
  const aim=ab.t==='enemy'&&t&&!t.dead?B.upos(t):cPos,reach=Math.max(2,Math.hypot(aim.x-uPos.x,aim.z-uPos.z)-.4);
  const baseAng=Math.atan2(aim.z-uPos.z,aim.x-uPos.x),spikes=[];
  for(let ray=0;ray<5;ray++){
   const ang=baseAng+(ray-2)*.34*Math.min(1,7.8/reach);
   for(let k=1;k<=4;k++){
    const dist=k*reach/4,x=uPos.x+Math.cos(ang)*dist,z=uPos.z+Math.sin(ang)*dist;
    const h=1.1+k*(big?.65:.48),sp=new THREE.Mesh(GEO.shard,mRock);
    sp.scale.set(.55+k*.18,h,.55+k*.18);sp.position.set(x,-h,z);sp.rotation.y=ang+k;
    g.add(sp);spikes.push({m:sp,x,z,h,d:(k-1)*.11+Math.abs(ray-2)*.03,hit:false});
   }
  }
  await B.tw(740,p=>{
   for(const s of spikes){
    const lp=Math.max(0,Math.min(1,(p-s.d)/.2));
    s.m.position.y=-s.h*(1-B.easeOut(lp))-.1;
    if(lp>.4&&!s.hit){
     s.hit=true;const ep=V3(s.x,.15,s.z);
     if(window.Vfx)Vfx.ring(ep,'#b45309',1.9,300);
     B.pfx(ep,{n:6,col:'#78350f',col2:'#f59e0b',sp:5.8,up:4.8,g:13,drag:.9,life:440,size:.19,bn:1});
    }
   }
   if(p>.36&&!hitDone){doHit();B.flash('#f59e0b');fs.forEach(x=>B.hopU(x,big?1.15:.85,420));}
   if(p>.74){mRock.uniforms.uA.value=1-(p-.74)/.26;}
  },B.lin);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 4. RACINES GÉANTES — 6 arches de racines noueuses qui surgissent du sol et s'abattent comme des fouets */
async function racinesGeantes(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#3b5e2b',.38,.36);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);B.pose(u,{b:-.45,r:-1.2,l:-1.2},220);B.jaw(u,1);
  const mRoot=mkSh(`${GLSL_N}uniform float uA;void main(){
   float n=fbm(vU*9.);
   vec3 bark=mix(vec3(.16,.09,.04),vec3(.38,.24,.11),n);
   vec3 moss=vec3(.18,.68,.24)*smoothstep(.58,.88,n);
   gl_FragColor=vec4(bark+moss,uA);
  }`,{uA:{value:1}},true,true);
  const whips=[];
  for(let i=0;i<6;i++){
   const ang=i/6*Math.PI*2,rad=big?3.6:2.9;
   const piv=new THREE.Group();
   piv.position.set(cPos.x+Math.cos(ang)*rad,0,cPos.z+Math.sin(ang)*rad);
   piv.lookAt(cPos.x,0,cPos.z);
   const arch=new THREE.Mesh(GEO.torus,mRoot);
   arch.scale.set(big?2.4:1.95,big?2.8:2.25,2.4);
   arch.position.set(0,0,big?1.5:1.2);arch.rotation.y=Math.PI/2;
   piv.add(arch);piv.rotation.x=-1.55;g.add(piv);
   whips.push({piv,ang,rad,d:i*.05});
  }
  // Phase 1 : Surgissement menaçant des 6 arches
  await B.tw(380,p=>{
   whips.forEach(w=>w.piv.rotation.x=-1.55+p*1.1);
   if(Math.random()<.55)B.pfx(V3(cPos.x+(Math.random()-.5)*5,.2,cPos.z+(Math.random()-.5)*5),{n:3,col:'#4d7c0f',col2:'#78350f',sp:3.2,up:3.8,g:9,drag:1,life:380,size:.18});
  },B.easeOut);
  // Phase 2 : Coup de fouet violent sur les cibles !
  B.shake(big?880:620);
  await B.tw(540,p=>{
   for(const w of whips){
    const lp=Math.max(0,Math.min(1,(p-w.d)/.32));
    w.piv.rotation.x=-.45+B.easeIn(lp)*1.05;
   }
   if(p>.32&&!hitDone){
    doHit();B.flash('#65a30d');
    if(window.Vfx)Vfx.ring(cPos,'#84cc16',big?6.2:4.8,480);
    fs.forEach(x=>{B.hopU(x,big?1.1:.8,400);B.pfx(B.wp(x,1),{n:14,col:'#4d7c0f',col2:'#a3e635',sp:6.2,up:4.5,g:11,drag:.9,life:460,size:.2,bn:1});});
   }
   if(p>.72)mRoot.uniforms.uA.value=1-(p-.72)/.28;
  },B.lin);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 5. ESSAIM DE GUÊPES — Nuée de 18 éclats d'ambre/dards rapides en zigzags serrés sur les ennemis */
async function essaimDeGuepes(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#d49a1a',.52,.48);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);B.pose(u,{b:.25,r:-1.0,l:-1.0},180);B.jaw(u,1);
  const start=B.mouthP(u);
  const mDart=mkSh(`uniform float uA;void main(){
   float stripe=step(.5,fract(vU.y*5.));
   vec3 col=mix(vec3(.12,.08,.02),vec3(1.,.78,.12)*1.8,stripe);
   gl_FragColor=vec4(col,uA);
  }`,{uA:{value:1}},true,false);
  const darts=[];
  for(let i=0;i<18;i++){
   const tgtU=fs[i%fs.length]||t||u,tp=B.wp(tgtU,1.1);
   const d=new THREE.Mesh(GEO.shard,mDart);d.scale.set(.38,big?.85:.7,.38);
   d.position.copy(start);g.add(d);
   darts.push({m:d,tp,dly:i*.028,ph:i*1.9,amp:.75+(i%3)*.35,hit:false});
  }
  B.shake(big?580:400);
  await B.tw(780,p=>{
   for(const dr of darts){
    const lp=Math.max(0,Math.min(1,(p-dr.dly)/.42));
    if(lp<=0){dr.m.visible=false;continue;}
    dr.m.visible=true;
    const prev=dr.m.position.clone();
    const zig=Math.sin(lp*26+dr.ph)*dr.amp*(1-lp);
    const arcY=Math.sin(lp*Math.PI)*(1.6+dr.amp*.6)+Math.cos(lp*22+dr.ph)*.35*(1-lp);
    dr.m.position.lerpVectors(start,dr.tp,lp);
    dr.m.position.x+=zig;dr.m.position.y+=arcY;dr.m.position.z+=Math.cos(lp*24+dr.ph)*dr.amp*.5*(1-lp);
    const dir=dr.m.position.clone().sub(prev);
    if(dir.lengthSq()>1e-5)dr.m.quaternion.setFromUnitVectors(V3(0,1,0),dir.normalize());
    if(lp>=.96&&!dr.hit){
     dr.hit=true;dr.m.visible=false;
     if(window.Vfx)Vfx.ring(dr.tp,'#f59e0b',1.6,240);
     B.pfx(dr.tp,{n:5,col:'#fbbf24',col2:'#fef08a',sp:5.5,up:2.5,g:6,drag:1,life:320,size:.14});
    }
   }
   if(p>.42&&!hitDone){doHit();B.flash('#fbbf24');fs.forEach(x=>B.hopU(x,big?.85:.6,340));}
   if(p>.84)mDart.uniforms.uA.value=1-(p-.84)/.16;
  },B.lin);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 6. FLEUR DE LOTUS GÉANTE — Gigantesque lotus lumineux de 8 pétales qui s'ouvre sous l'équipe/cibles + faisceau central */
async function fleurDeLotusGeante(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,isAlly=(ab.t==='allAllies'||ab.t==='ally'||ab.t==='self');
 const list=isAlly?B.allies(u):(ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u));
 const cPos=isAlly?B.upos(u):B.center(u);
 const c1=isAlly?'#ff85c8':'#4ade80',c2='#fef08a';
 const restore=moodLight(c1,.5,.46);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);B.pose(u,{b:-.35,r:-1.25,l:-1.25},240);B.jaw(u,1);
  const mPet=mkSh(`uniform vec3 uC1,uC2;uniform float uA;void main(){
   vec2 q=vU*2.-1.;float w=(1.-q.y*q.y)*.82;
   if(abs(q.x)>w)discard;
   float vein=pow(1.-abs(q.x)/(w+.01),1.8);
   vec3 col=mix(uC1,uC2,vU.y*.65+vein*.35)*1.55;
   gl_FragColor=vec4(col,uA*.92);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uA:{value:0}});
  const petals=[];
  for(let i=0;i<8;i++){
   const ang=i/8*Math.PI*2,piv=new THREE.Group();
   piv.position.set(cPos.x,.12,cPos.z);piv.rotation.y=ang;
   const pm=new THREE.Mesh(GEO.plane,mPet);
   pm.scale.set(big?1.45:1.15,big?2.7:2.15,1);pm.position.set(0,big?2.2:1.75,0);
   piv.add(pm);piv.rotation.x=.22;g.add(piv);petals.push(piv);
  }
  const mBeam=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
   float n=fbm(vec2(vU.x*6.+uT*2.,vU.y*4.-uT*5.));
   float edge=smoothstep(0.,.15,vU.y)*smoothstep(1.,.1,vU.y);
   gl_FragColor=vec4(mix(uC1,uC2,.5+n*.5)*1.8,edge*(.65+n*.35)*uA);
  }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});
  const beam=new THREE.Mesh(GEO.cyl,mBeam);
  beam.position.set(cPos.x,5.2,cPos.z);beam.scale.set(.2,10.4,.2);g.add(beam);
  await B.tw(440,p=>{
   mPet.uniforms.uA.value=Math.min(1,p*1.4);
   petals.forEach(pv=>pv.rotation.x=.22+p*1.12);
   if(Math.random()<.5)B.pfx(V3(cPos.x,.4,cPos.z),{n:3,col:c1,col2:c2,sp:3.2,up:4.5,g:-.6,drag:1.1,life:520,size:.18});
  },B.easeOut);
  B.shake(isAlly?240:(big?720:480));B.flash(c1);
  if(window.Vfx)Vfx.ring(cPos,c1,big?7.2:5.6,640);
  await B.tw(620,p=>{
   const w=Math.sin(Math.min(1,p*2.2)*Math.PI*.5)*(big?2.2:1.65);
   beam.scale.set(w,10.4,w);mBeam.uniforms.uT.value=p*4;
   const fade=p>.65?1-(p-.65)/.35:1;
   mBeam.uniforms.uA.value=fade*.95;mPet.uniforms.uA.value=fade;
   if(p>.18&&!hitDone){doHit();list.forEach(x=>B.hopU(x,isAlly?.55:(big?.95:.7),400));}
  },B.lin);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 7. PLUIE DE ROCHERS — 10 gros rochers sombres qui tombent du ciel en rebondissant avec nuages de poussière */
async function pluieDeRochers(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#5c4a3a',.4,.38);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);B.pose(u,{b:-.5,r:-1.4,l:-1.4},220);B.jaw(u,1);
  const mRock=mkSh(`${GLSL_N}uniform float uA;void main(){
   float n=fbm(vU*8.);
   vec3 col=mix(vec3(.11,.09,.08),vec3(.42,.35,.28),n*.85);
   gl_FragColor=vec4(col,uA);
  }`,{uA:{value:1}},true,true);
  const rocks=[];
  for(let i=0;i<10;i++){
   const ang=i*2.4,rad=.7+(i%4)*(big?1.1:.88);
   const x=cPos.x+Math.cos(ang)*rad,z=cPos.z+Math.sin(ang)*rad;
   const r=new THREE.Mesh(GEO.sph,mRock);
   const sc=(big?.88:.68)+(i%3)*.18;
   r.scale.set(sc*1.15,sc*.85,sc);r.position.set(x,11.5,z);g.add(r);
   rocks.push({m:r,x,z,sc,d:i*.055,vx:Math.cos(ang)*1.4,vz:Math.sin(ang)*1.4,h1:false,h2:false});
  }
  B.shake(big?920:650);
  await B.tw(920,p=>{
   for(const rk of rocks){
    const lp=Math.max(0,Math.min(1,(p-rk.d)/.58));
    if(lp<=0){rk.m.visible=false;continue;}
    rk.m.visible=true;rk.m.rotation.x+=.14;rk.m.rotation.z+=.11;
    if(lp<.52){
     const k=lp/.52;rk.m.position.y=11.5*(1-k*k)+rk.sc*.7;
    }else{
     const b=(lp-.52)/.48;
     if(!rk.h1){
      rk.h1=true;const ep=V3(rk.x,.15,rk.z);
      if(window.Vfx)Vfx.ring(ep,'#a8a29e',2.4,340);
      B.pfx(ep,{n:9,col:'#78716c',col2:'#d6d3d1',sp:5.5,up:3.8,g:9,drag:1.1,life:520,size:.24,bn:1});
     }
     rk.m.position.y=rk.sc*.7+Math.abs(Math.sin(b*Math.PI*2))*(1-b)*2.6;
     rk.m.position.x=rk.x+rk.vx*b;rk.m.position.z=rk.z+rk.vz*b;
     if(b>.5&&!rk.h2){
      rk.h2=true;
      B.pfx(V3(rk.m.position.x,.15,rk.m.position.z),{n:5,col:'#a8a29e',col2:'#e7e5e4',sp:3.5,up:2.2,g:7,drag:1.2,life:420,size:.2});
     }
    }
   }
   if(p>.36&&!hitDone){doHit();B.flash('#a8a29e');fs.forEach(x=>B.hopU(x,big?1.05:.75,420));}
   if(p>.8)mRock.uniforms.uA.value=1-(p-.8)/.2;
  },B.lin);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 8. BRUME VENIMEUSE — Nappe de brouillard vert-violet rampant au sol + bulles d'acide qui éclatent */
async function brumeVenimeuse(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#4b1d6b',.34,.3);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);B.pose(u,{b:.22,r:-.9,l:-.9},220);B.jaw(u,1);
  const mFog=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float n1=fbm(vU*5.+vec2(uT*.9,-uT*.6));
   float n2=fbm(vU*9.-vec2(uT*1.3,uT*.8));
   vec3 col=mix(vec3(.24,.04,.38),vec3(.28,.96,.22),smoothstep(.35,.75,n1*.6+n2*.4));
   gl_FragColor=vec4(col*1.3,smoothstep(1.,.25,r)*(.55+n1*.45)*uA);
  }`,{uT:{value:0},uA:{value:0}},true,true);
  const fog=new THREE.Mesh(GEO.lava,mFog);
  fog.position.set(cPos.x,.14,cPos.z);fog.scale.setScalar(big?.75:.58);g.add(fog);
  const mBub=mkSh(`uniform float uA;void main(){
   vec2 q=vU*2.-1.;float rim=smoothstep(.25,1.,length(q));
   vec3 col=mix(vec3(.22,.85,.18),vec3(.82,.25,1.),rim)*1.6;
   gl_FragColor=vec4(col,(.42+rim*.58)*uA);
  }`,{uA:{value:1}});
  const bubs=[];
  for(let i=0;i<14;i++){
   const ang=i*2.399,rad=.5+(i/14)*(big?4.3:3.4);
   const b=new THREE.Mesh(GEO.sph,mBub);
   b.position.set(cPos.x+Math.cos(ang)*rad,.25,cPos.z+Math.sin(ang)*rad);b.scale.setScalar(.05);
   g.add(b);bubs.push({m:b,d:.14+(i%7)*.08,max:.36+(i%3)*.16,pop:false});
  }
  B.shake(big?560:380);
  await B.tw(880,p=>{
   mFog.uniforms.uT.value=p*4.5;
   mFog.uniforms.uA.value=p<.22?p/.22:(p>.76?(1-p)/.24:1);
   for(const bb of bubs){
    const lp=(p-bb.d)/.32;
    if(lp<=0||bb.pop){bb.m.visible=false;continue;}
    bb.m.visible=true;
    if(lp<1){
     bb.m.scale.setScalar(bb.max*(.25+lp*.85));
     bb.m.position.y=.2+lp*1.65;
    }else{
     bb.pop=true;bb.m.visible=false;
     if(window.Vfx)Vfx.ring(bb.m.position.clone(),'#a855f7',1.8,280);
     B.pfx(bb.m.position.clone(),{n:7,col:'#4ade80',col2:'#c084fc',sp:4.8,up:3.4,g:8,drag:1,life:420,size:.17});
    }
   }
   if(p>.4&&!hitDone){doHit();B.flash('#4ade80');fs.forEach(x=>B.hopU(x,big?.85:.6,360));}
   if(p>.78)mBub.uniforms.uA.value=1-(p-.78)/.22;
  },B.lin);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 9. PILIER DE MOUSSE — 3 menhirs couverts de runes vertes qui surgissent et libèrent une onde d'énergie sylvestre */
async function pilierDeMousse(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,isAlly=(ab.t==='allAllies'||ab.t==='ally'||ab.t==='self');
 const list=isAlly?B.allies(u):(ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u));
 const cPos=isAlly?B.upos(u):B.center(u);
 const restore=moodLight('#2a7a5c',.44,.4);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);B.pose(u,{b:-.4,r:-1.2,l:-1.2},220);B.jaw(u,1);
  /* v294 : faisceaux légers (plan tourné vers la caméra, bords et sommet fondus, sève qui monte) */
  const mMen=mkSh(`${GLSL_N}uniform float uG,uA,uT;void main(){
   float x=abs(vU.x*2.-1.);
   float bord=pow(max(0.,1.-x),1.6),coeur=smoothstep(.22,0.,x);
   float haut=pow(max(0.,1.-vU.y),.9)*smoothstep(0.,.04,vU.y);
   float n=fbm(vec2(vU.x*5.,vU.y*7.-uT*5.));
   float a=(bord*(.3+.5*n)+coeur*.35)*haut*(.55+.45*uG)*uA;
   gl_FragColor=vec4(mix(vec3(.10,.62,.30),vec3(.72,1.,.72),coeur*.7+n*.2),clamp(a,0.,.8));
  }`,{uG:{value:0},uA:{value:1},uT:{value:0}});
  const pillars=[],rad=big?3.6:2.85,h=big?5.2:4.2;
  for(let i=0;i<3;i++){
   const ang=i/3*Math.PI*2+.4;
   const x=cPos.x+Math.cos(ang)*rad,z=cPos.z+Math.sin(ang)*rad;
   const pl=new THREE.Mesh(GEO.plane,mMen);
   pl.scale.set(.55,.01,1);pl.position.set(x,.05,z);g.add(pl);
   pillars.push({m:pl,x,z});
  }
  const face=()=>{const c=B.T3.camera.position;pillars.forEach(pl=>{pl.m.rotation.y=Math.atan2(c.x-pl.x,c.z-pl.z)})};
  const mWave=mkSh(`uniform float uA;void main(){gl_FragColor=vec4(vec3(.32,1.,.62)*1.8,uA);}`,{uA:{value:0}});
  const wave=new THREE.Mesh(GEO.torus,mWave);
  wave.rotation.x=Math.PI/2;wave.position.set(cPos.x,.7,cPos.z);wave.scale.setScalar(.5);g.add(wave);
  await B.tw(380,p=>{
   pillars.forEach(pl=>{pl.m.scale.y=Math.max(.01,h*.5*p);pl.m.position.y=.05+pl.m.scale.y});face();
   mMen.uniforms.uG.value=p;mMen.uniforms.uT.value=p*.4;
  },B.easeOut);
  pillars.forEach(pl=>{
   if(window.Vfx)Vfx.ring(V3(pl.x,.15,pl.z),'#34d399',2.6,420);
   B.pfx(V3(pl.x,2.0,pl.z),{n:10,col:'#10b981',col2:'#a7f3d0',sp:4.2,up:4.5,g:4,drag:1,life:520,size:.18});
  });
  B.shake(isAlly?240:(big?780:520));B.flash('#34d399');
  if(window.Vfx)Vfx.ring(cPos,'#6ee7b7',big?7.5:5.8,600);
  await B.tw(540,p=>{
   wave.scale.setScalar(.5+p*(big?6.8:5.4));
   mWave.uniforms.uA.value=(1-p)*.95;
   mMen.uniforms.uG.value=1+Math.sin(p*18)*.35;mMen.uniforms.uT.value=.4+p*.6;face();
   if(p>.18&&!hitDone){doHit();list.forEach(x=>B.hopU(x,isAlly?.5:(big?.95:.7),400));}
   if(p>.65)mMen.uniforms.uA.value=1-(p-.65)/.35;
  },B.easeOut);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 10. ONDE DE SÈVE — Vague d'ambre doré liquide qui traverse l'arène en cristallisant des éclats lumineux */
async function ondeDeSeve(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,uPos=B.upos(u),cPos=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#d98a1c',.48,.44);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);B.pose(u,{b:.3,r:-1.1,l:-1.1},200);B.jaw(u,1);
  const mSap=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float n=fbm(vU*6.+vec2(0.,-uT*3.5));
   float band=smoothstep(0.,.25,vU.y)*smoothstep(1.,.2,vU.y);
   vec3 col=mix(vec3(.82,.38,.04),vec3(1.,.86,.28),n*.75+.25)*1.65;
   gl_FragColor=vec4(col,band*(.62+n*.38)*uA);
  }`,{uT:{value:0},uA:{value:1}});
  const wave=new THREE.Mesh(GEO.lava,mSap);
  wave.scale.set(.38,1,.38);wave.position.set(uPos.x,.22,uPos.z);
  wave.lookAt(cPos.x,.22,cPos.z);g.add(wave);
  const mCrys=mkSh(`uniform float uA;void main(){
   vec3 col=mix(vec3(.95,.52,.05),vec3(1.,.96,.62),vU.y)*1.75;
   gl_FragColor=vec4(col,uA*.92);
  }`,{uA:{value:1}});
  const shards=[];
  for(let i=0;i<12;i++){
   const k=(i+1)/12,lat=((i%3)-1)*(big?1.95:1.5);
   const dir=cPos.clone().sub(uPos).setY(0),len=dir.length()||1;dir.divideScalar(len);
   const perp=V3(-dir.z,0,dir.x);
   const px=uPos.x+dir.x*len*k*1.12+perp.x*lat,pz=uPos.z+dir.z*len*k*1.12+perp.z*lat;
   const sh=new THREE.Mesh(GEO.shard,mCrys);
   const sc=big?1.35:1.05;sh.scale.set(.42,sc,.42);sh.position.set(px,-sc,pz);
   sh.rotation.set((i%2?.18:-.18),i*.9,0);g.add(sh);
   shards.push({m:sh,x:px,z:pz,sc,d:k*.55,hit:false});
  }
  B.shake(big?740:500);
  await B.tw(780,p=>{
   mSap.uniforms.uT.value=p*4;
   wave.position.lerpVectors(V3(uPos.x,.22,uPos.z),V3(cPos.x,.22,cPos.z),Math.min(1,p*1.35));
   for(const s of shards){
    const lp=Math.max(0,Math.min(1,(p-s.d)/.2));
    s.m.position.y=-s.sc*(1-B.easeOut(lp))-.05;
    if(lp>.4&&!s.hit){
     s.hit=true;const ep=V3(s.x,.2,s.z);
     if(window.Vfx)Vfx.ring(ep,'#f59e0b',1.8,300);
     B.pfx(ep,{n:5,col:'#f59e0b',col2:'#fef08a',sp:4.2,up:4.0,g:8,drag:1,life:420,size:.16});
    }
   }
   if(p>.45&&!hitDone){doHit();B.flash('#fbbf24');fs.forEach(x=>B.hopU(x,big?.95:.7,380));}
   if(p>.74){const k=1-(p-.74)/.26;mSap.uniforms.uA.value=k;mCrys.uniforms.uA.value=k;}
  },B.lin);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 11. TORNADE DE FEUILLES — Cyclone vert-or à 3 anneaux qui soulève des feuilles lumineuses autour des ennemis */
async function tornadeDeFeuilles(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,cPos=(ab.t==='enemy'&&t&&!t.dead?B.upos(t).clone().setY(1.2):B.center(u)),fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#4ca832',.46,.42);
 const g=B.grp();let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,cPos);B.pose(u,{b:-.4,r:-1.3,l:-1.3},200);B.jaw(u,1);
  const mFun=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float n=fbm(vec2(vU.x*8.+uT*5.,vU.y*4.-uT*4.));
   float band=.45+.55*sin(vU.x*18.+vU.y*12.-uT*16.+n*3.);
   float edge=smoothstep(0.,.18,vU.y)*smoothstep(1.,.12,vU.y);
   vec3 col=mix(vec3(.18,.82,.26),vec3(.98,.92,.35),band*.65)*1.5;
   gl_FragColor=vec4(col,edge*band*uA*.85);
  }`,{uT:{value:0},uA:{value:0}});
  const funnel=new THREE.Mesh(GEO.cone,mFun);
  funnel.rotation.x=Math.PI;funnel.position.set(cPos.x,3.4,cPos.z);funnel.scale.set(big?3.2:2.5,6.8,big?3.2:2.5);g.add(funnel);
  const mRing=mkSh(`uniform float uA;void main(){gl_FragColor=vec4(vec3(.55,1.,.42)*1.75,uA);}`,{uA:{value:0}});
  const rings=[];
  for(let i=0;i<3;i++){
   const rg=new THREE.Mesh(GEO.torus,mRing);rg.rotation.x=Math.PI/2;
   rg.position.set(cPos.x,1.2+i*2.0,cPos.z);rg.scale.setScalar((1.4+i*.85)*(big?1.15:.95));
   g.add(rg);rings.push(rg);
  }
  const mLeaf=mkSh(`uniform float uA;void main(){
   vec2 q=vU*2.-1.;if(abs(q.x)>(1.-q.y*q.y)*.65)discard;
   vec3 col=mix(vec3(.25,.92,.32),vec3(1.,.92,.35),vU.y)*1.7;
   gl_FragColor=vec4(col,uA);
  }`,{uA:{value:0}});
  const leaves=[];
  for(let i=0;i<20;i++){
   const lf=new THREE.Mesh(GEO.plane,mLeaf);lf.scale.set(.34,.55,1);g.add(lf);
   leaves.push({m:lf,ang:i/20*Math.PI*2,h:(i%5)*.8,spd:5.5+(i%3)*1.8});
  }
  B.shake(big?820:560);
  if(window.Vfx)Vfx.ring(cPos,'#4ade80',big?6.2:4.8,640);
  await B.tw(880,p=>{
   const a=p<.18?p/.18:(p>.76?(1-p)/.24:1);
   mFun.uniforms.uT.value=p*5;mFun.uniforms.uA.value=a;mRing.uniforms.uA.value=a*.9;mLeaf.uniforms.uA.value=a;
   rings.forEach((rg,i)=>{rg.rotation.z=p*(10+i*4);rg.rotation.x=Math.PI/2+Math.sin(p*12+i)*.18;});
   for(const lf of leaves){
    const ang=lf.ang+p*lf.spd,y=((lf.h+p*6.2)%6.4)+.3,rad=(1.1+y*.36)*(big?1.1:.9);
    lf.m.position.set(cPos.x+Math.cos(ang)*rad,y,cPos.z+Math.sin(ang)*rad);
    lf.m.lookAt(B.T3.camera.position);lf.m.rotation.z=ang*2;
   }
   if(Math.random()<.65)B.pfx(V3(cPos.x+(Math.random()-.5)*3,1.2+Math.random()*3,cPos.z+(Math.random()-.5)*3),{n:3,col:'#4ade80',col2:'#fde047',sp:4.5,up:4.5,g:-.5,drag:1.1,life:420,size:.15});
   if(p>.38&&!hitDone){doHit();B.flash('#86efac');fs.forEach(x=>B.hopU(x,big?1.15:.85,440));}
  },B.lin);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}


 /* === LOT 107 : cine_106_ombre.js === */
/* Pack 106 — 11 Cinématiques Ombre / Néant / Spectral (Three.js r128, compatible cinematiques.js) */

/* 1. GRIFFES DU NÉANT : 4 gigantesques lacérations violettes-noires qui déchirent l'air */
async function griffesDuNeant(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.2):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#3b0764',.28,.24),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);m.fly=1;B.pose(u,{b:-.45,r:-1.1,l:-1.1},260);B.jaw(u,1);
  await B.tw(280,p=>{m.inner.position.y=3.2*p;},B.easeOut);
  const mClaw=mkSh(`${GLSL_N}uniform float uP,uA;void main(){
   vec2 q=vU*2.-1.;float curve=q.y-.32*q.x*q.x;
   float w=(1.-smoothstep(.02,.24,abs(curve)))*(1.-smoothstep(.15,1.,abs(q.x)));
   float sweep=1.-smoothstep(uP-.18,uP+.18,vU.x);
   float n=fbm(vU*7.+vec2(uP*4.,0.));
   vec3 col=mix(vec3(.08,.01,.14),vec3(.82,.25,1.),smoothstep(.25,.85,w+n*.35));
   col=mix(col,vec3(1.,.9,1.),smoothstep(.78,.98,w));
   gl_FragColor=vec4(col*1.75,w*sweep*uA);
  }`,{uP:{value:0},uA:{value:1}});
  const claws=[];
  for(let i=0;i<4;i++){
   const c=new THREE.Mesh(GEO.plane,mClaw);
   c.position.set(tgt.x+(i-1.5)*(big?.95:.75),tgt.y+.5+(i-1.5)*.38,tgt.z);
   c.rotation.set(0,Math.atan2(B.T3.camera.position.x-tgt.x,B.T3.camera.position.z-tgt.z),-.62);
   c.scale.set(big?3.6:2.8,big?1.9:1.5,1);g.add(c);claws.push(c);
  }
  B.pose(u,{b:.55,r:1.2,l:1.2},180);
  await B.tw(320,p=>{
   mClaw.uniforms.uP.value=p*1.25;
   claws.forEach((c,i)=>c.position.y-=p*.06*(i+1));
   if(Math.random()<.65)B.pfx(V3(tgt.x+(Math.random()-.5)*3,tgt.y+.8,tgt.z),{n:3,col:'#a855f7',col2:'#090212',sp:4.2,up:1.5,g:3,drag:1.4,life:380,size:.18});
  },B.easeIn);
  doHit();B.flash('#a855f7',.55);B.shake(big?.38:.28,320);
  if(window.Vfx)fs.forEach(f=>Vfx.ring(B.wp(f,.9),'#c084fc',big?3.2:2.4,420));
  B.pfx(tgt,{n:big?28:20,col:'#c084fc',col2:'#1e0536',sp:6.2,up:3,g:2,drag:1.5,life:520,size:.22});
  await B.tw(340,p=>{
   mClaw.uniforms.uA.value=1-p;
   claws.forEach(c=>c.scale.y*=1.015);
   m.inner.position.y=3.2*(1-p);
  },B.easeOut);
  B.pose(u,{b:0,r:0,l:0},200);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 2. CHAÎNE DE TÉNÈBRES : 4 lignes d'anneaux sombres en croix qui emprisonnent puis explosent */
async function chaineDeTenebres(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.1):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#2e1065',.3,.25),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);B.jaw(u,1);B.pose(u,{b:-.35},240);
  const mLink=mkSh('uniform vec3 uC;uniform float uA,uG;void main(){gl_FragColor=vec4(mix(vec3(.07,.01,.14),uC,uG)*1.6,uA);}',{uC:{value:col3('#a855f7')},uA:{value:1},uG:{value:.35}},true,false);
  const dirs=[V3(1,.45,1),V3(-1,.45,1),V3(1,.45,-1),V3(-1,.45,-1)];
  const links=[];const R=big?6.8:5.4;
  dirs.forEach(d=>{
   const nd=d.clone().normalize();
   for(let j=0;j<7;j++){
    const lk=new THREE.Mesh(GEO.torus,mLink);
    const f=(j+1)/7;
    lk.position.copy(tgt).addScaledVector(nd,R*f);
    lk.lookAt(tgt);if(j%2)lk.rotateZ(Math.PI/2);
    lk.scale.setScalar(.01);g.add(lk);
    links.push({mesh:lk,nd,f,j});
   }
  });
  await B.tw(440,p=>{
   links.forEach(L=>{
    const lp=Math.max(0,Math.min(1,(p*1.4)-L.f*.35));
    L.mesh.scale.setScalar(.01+lp*(big?.44:.36));
    L.mesh.position.copy(tgt).addScaledVector(L.nd,R*L.f*(1.15-.28*p));
   });
   mLink.uniforms.uG.value=.35+p*.45;
  },B.easeOut);
  await B.tw(300,p=>{
   mLink.uniforms.uG.value=.8+Math.sin(p*42)*.2;
   links.forEach(L=>L.mesh.position.y+=Math.sin(p*50+L.j)*.03);
   if(Math.random()<.5)B.pfx(tgt,{n:2,col:'#c084fc',col2:'#3b0764',sp:2.8,up:1.6,g:1,drag:1.4,life:320,size:.16});
  });
  doHit();B.flash('#9333ea',.55);B.shake(big?.38:.28,340);
  if(window.Vfx)fs.forEach(f=>Vfx.ring(B.wp(f,.7),'#a855f7',big?3.6:2.6,450));
  B.pfx(tgt,{n:big?34:24,col:'#d8b4fe',col2:'#1e0536',sp:7.2,up:3.8,g:5,drag:1.3,life:560,size:.22});
  await B.tw(320,p=>{
   mLink.uniforms.uA.value=1-p;
   links.forEach(L=>{L.mesh.position.addScaledVector(L.nd,.28);L.mesh.rotation.x+=.25;L.mesh.rotation.y+=.2;});
  },B.easeOut);
  B.pose(u,{b:0},200);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 3. ÉCLIPSE ANNULAIRE : disque noir géant au zénith + anneau violet + cône d'ombre */
async function eclipseAnnulaire(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.1):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#1e0536',.16,.14),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);m.fly=1;B.pose(u,{b:-.4,r:-1.2,l:-1.2},320);
  const top=V3(tgt.x,big?9.6:8.2,tgt.z);
  const mDisc=mkSh('uniform float uA;void main(){vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;gl_FragColor=vec4(.01,.0,.03,(1.-smoothstep(.86,1.,r))*uA);}',{uA:{value:0}},true,true);
  const disc=new THREE.Mesh(GEO.plane,mDisc);disc.position.copy(top);disc.scale.setScalar(.3);g.add(disc);
  const mRing=mkSh(`${GLSL_N}uniform float uT,uA;void main(){vec2 q=vU*2.-1.;float r=length(q);if(r>1.||r<.68)discard;float n=fbm(vec2(atan(q.y,q.x)*4.,uT*2.));float a=(1.-smoothstep(.88,1.,r))*smoothstep(.68,.82,r)*(.7+n*.5)*uA;gl_FragColor=vec4(mix(vec3(.58,.12,1.),vec3(1.,.85,1.),n)*2.,a);}`,{uT:{value:0},uA:{value:0}});
  const ring=new THREE.Mesh(GEO.plane,mRing);ring.position.copy(top);ring.scale.setScalar(.35);g.add(ring);
  const mCone=mkSh(`${GLSL_N}uniform float uT,uA;void main(){float n=fbm(vec2(vU.x*8.,vU.y*3.-uT*2.5));float fade=smoothstep(0.,.25,vU.y)*(1.-smoothstep(.15,1.,vU.y));gl_FragColor=vec4(mix(vec3(.08,.01,.16),vec3(.65,.18,1.),n*.55),fade*uA*.65);}`,{uT:{value:0},uA:{value:0}},true,true);
  const cone=new THREE.Mesh(GEO.cone,mCone);cone.position.set(tgt.x,top.y*.5,tgt.z);cone.scale.set(big?4.8:3.6,top.y,big?4.8:3.6);g.add(cone);
  await B.tw(500,p=>{
   m.inner.position.y=4.2*p;
   disc.scale.setScalar(.3+p*(big?3.2:2.5));ring.scale.setScalar(.35+p*(big?3.7:2.9));
   disc.lookAt(B.T3.camera.position);ring.lookAt(B.T3.camera.position);
   mDisc.uniforms.uA.value=p;mRing.uniforms.uA.value=p;mRing.uniforms.uT.value=p*3;
  },B.easeOut);
  B.jaw(u,1);
  await B.tw(440,p=>{
   mCone.uniforms.uA.value=p;mCone.uniforms.uT.value=p*4;
   mRing.uniforms.uT.value=3+p*4;
   disc.lookAt(B.T3.camera.position);ring.lookAt(B.T3.camera.position);
   if(Math.random()<.55)B.pfx(V3(tgt.x+(Math.random()-.5)*4,.3,tgt.z+(Math.random()-.5)*4),{n:2,col:'#7c3aed',col2:'#090212',sp:1.5,up:4.5,g:-1,drag:1.2,life:420,size:.2});
  },B.easeIn);
  doHit();B.flash('#7c3aed',.6);B.shake(big?.42:.3,380);
  if(window.Vfx)fs.forEach(f=>Vfx.ring(B.wp(f,.3),'#a855f7',big?4.2:3.1,500));
  B.pfx(tgt,{n:big?32:22,col:'#c084fc',col2:'#090212',sp:6.5,up:2.5,g:1.5,drag:1.4,life:550,size:.24});
  await B.tw(360,p=>{
   const a=1-p;mDisc.uniforms.uA.value=a;mRing.uniforms.uA.value=a;mCone.uniforms.uA.value=a;
   m.inner.position.y=4.2*a;
  },B.easeOut);
  B.pose(u,{b:0,r:0,l:0},200);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 4. PLUIE DE CORBEAUX : 16 ombres ailées/lames noires plongeant en nuée tourbillonnante */
async function pluieDeCorbeaux(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.1):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#240a3d',.32,.28),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);m.fly=1;B.pose(u,{b:-.4,r:-1.2,l:-1.2},260);B.jaw(u,1);
  const mCrow=mkSh('uniform float uA;void main(){vec2 q=vU*2.-1.;float wing=abs(q.y+abs(q.x)*.45-.12);float s=(1.-smoothstep(.04,.26,wing))*(1.-smoothstep(.15,1.,abs(q.x)));float edge=smoothstep(.16,.26,wing);vec3 c=mix(vec3(.04,.01,.08),vec3(.68,.2,1.),edge);gl_FragColor=vec4(c*1.4,s*uA);}',{uA:{value:1}},true,true);
  const crows=[];
  for(let i=0;i<16;i++){
   const c=new THREE.Mesh(GEO.plane,mCrow);
   const ang=i/16*Math.PI*2,rad=big?4.8:3.8,h=5.2+(i%4)*1.1;
   c.position.set(tgt.x+Math.cos(ang)*rad,h,tgt.z+Math.sin(ang)*rad);
   c.scale.set(big?1.15:.9,big?.7:.55,1);g.add(c);
   crows.push({mesh:c,ang,rad,h,dst:fs[i%fs.length]});
  }
  await B.tw(480,p=>{
   m.inner.position.y=3.8*p;
   crows.forEach((C,i)=>{
    const a=C.ang+p*Math.PI*2.4,r=C.rad*(1-p*.35);
    C.mesh.position.set(tgt.x+Math.cos(a)*r,C.h-p*1.2+Math.sin(p*18+i)*.25,tgt.z+Math.sin(a)*r);
    C.mesh.lookAt(tgt);C.mesh.rotateZ(Math.sin(p*32+i)*.45);
   });
  },B.easeIO);
  await B.tw(360,p=>{
   crows.forEach((C,i)=>{
    const d=B.wp(C.dst,.9),lp=Math.max(0,Math.min(1,(p*1.45)-(i/16)*.45));
    const a=C.ang+Math.PI*2.4+lp*1.8,r=C.rad*.65*(1-lp);
    C.mesh.position.set(d.x+Math.cos(a)*r,C.h*(1-lp)+.6*lp,d.z+Math.sin(a)*r);
    C.mesh.lookAt(d);
    if(lp>.82&&Math.random()<.4)B.pfx(d,{n:2,col:'#1a0529',col2:'#a855f7',sp:3.6,up:2.4,g:2,drag:1.4,life:380,size:.18});
   });
  },B.easeIn);
  doHit();B.flash('#7e22ce',.48);B.shake(big?.35:.25,300);
  if(window.Vfx)fs.forEach(f=>Vfx.ring(B.wp(f,.8),'#9333ea',big?3.1:2.3,420));
  B.pfx(tgt,{n:big?30:22,col:'#1e0536',col2:'#c084fc',sp:6.4,up:3.8,g:3,drag:1.3,life:540,size:.22});
  await B.tw(300,p=>{
   mCrow.uniforms.uA.value=1-p;m.inner.position.y=3.8*(1-p);
   crows.forEach(C=>C.mesh.position.y+=.14);
  },B.easeOut);
  B.pose(u,{b:0,r:0,l:0},200);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 5. VORTEX DE CAUCHEMAR : spirale violet-cramoisi verticale qui aspire puis déflagre */
async function vortexDeCauchemar(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.1):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#4a0424',.26,.24),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);B.jaw(u,1);B.pose(u,{b:-.38},260);
  const mVor=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   float sp=sin((vU.x*6.283*3.)+vU.y*11.-uT*10.)*.5+.5;
   float n=fbm(vec2(vU.x*7.+uT*2.,vU.y*5.-uT*3.5));
   vec3 c=mix(vec3(.55,.06,.85),vec3(.95,.12,.32),sp*.65+n*.35)*1.7;
   float a=smoothstep(0.,.18,vU.y)*(1.-smoothstep(.1,1.,vU.y))*(.35+sp*.65)*uA;
   gl_FragColor=vec4(c,a);
  }`,{uT:{value:0},uA:{value:0}});
  const cone=new THREE.Mesh(GEO.cone,mVor);
  cone.position.set(tgt.x,big?4.4:3.6,tgt.z);cone.rotation.x=Math.PI;
  cone.scale.set(big?3.6:2.8,big?8.8:7.2,big?3.6:2.8);g.add(cone);
  const mRing=mkSh('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC*1.9,uA);}',{uC:{value:col3('#f43f5e')},uA:{value:.9}});
  const rings=[];
  for(let i=0;i<3;i++){
   const r=new THREE.Mesh(GEO.torus,mRing);
   r.position.set(tgt.x,.6+i*2.1,tgt.z);r.rotation.x=Math.PI/2;
   r.scale.setScalar((big?2.8:2.1)+i*.6);g.add(r);rings.push(r);
  }
  await B.tw(620,p=>{
   mVor.uniforms.uT.value=p*4.5;mVor.uniforms.uA.value=Math.min(1,p*1.6);
   cone.rotation.y=p*8;
   rings.forEach((r,i)=>{r.position.y=.4+((p*5+i*.33)%1)*(big?7.5:6);r.scale.setScalar((1-p*.55)*(big?3.2:2.4));});
   if(Math.random()<.65)B.pfx(V3(tgt.x+(Math.random()-.5)*4,.4,tgt.z+(Math.random()-.5)*4),{n:2,col:'#ec4899',col2:'#7c3aed',sp:2.2,up:5.2,g:-1.5,drag:1.1,life:420,size:.2});
  },B.easeIn);
  doHit();B.flash('#e11d48',.62);B.shake(big?.44:.32,380);
  if(window.Vfx){Vfx.ring(tgt,'#f43f5e',big?5.4:4.1,520);Vfx.ring(tgt,'#a855f7',big?3.8:2.9,440);}
  B.pfx(tgt,{n:big?36:26,col:'#f43f5e',col2:'#7e22ce',sp:7.8,up:4.2,g:2.5,drag:1.3,life:580,size:.24});
  await B.tw(340,p=>{
   mVor.uniforms.uA.value=1-p;mRing.uniforms.uA.value=1-p;
   cone.scale.x=(big?3.6:2.8)*(1+p*1.4);cone.scale.z=cone.scale.x;
   rings.forEach(r=>r.scale.setScalar(1+p*5));
  },B.easeOut);
  B.pose(u,{b:0},200);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 6. LAME DE MINUIT : sabre d'ombre courbe fendant l'arène d'un seul trait blanc-violet */
async function lameDeMinuit(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.1):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#0f0524',.14,.12),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);B.pose(u,{b:-.5,r:-1.3},240);
  const mArc=mkSh('uniform float uP,uA;void main(){vec2 q=vU*2.-1.;float r=length(q);float arc=(1.-smoothstep(.86,.98,r))*smoothstep(.64,.82,r);float ang=(atan(q.y,q.x)+3.14159)/6.28318;float sw=(1.-smoothstep(uP-.18,uP+.08,ang))*step(.12,ang);vec3 c=mix(vec3(.55,.15,1.),vec3(1.,.96,1.),smoothstep(.76,.9,r))*2.3;gl_FragColor=vec4(c,arc*sw*uA);}',{uP:{value:0},uA:{value:1}});
  const arc=new THREE.Mesh(GEO.plane,mArc);
  arc.position.set(tgt.x,tgt.y+.3,tgt.z);arc.rotation.set(Math.PI*.42,0,.35);
  arc.scale.setScalar(big?6.6:5.2);g.add(arc);
  const mLine=mkSh('uniform float uA;void main(){vec2 q=vU*2.-1.;float w=(1.-smoothstep(.0,.16,abs(q.y)))*(1.-smoothstep(.1,1.,abs(q.x)));vec3 c=mix(vec3(.7,.25,1.),vec3(1.),w)*2.5;gl_FragColor=vec4(c,w*uA);}',{uA:{value:0}});
  const line=new THREE.Mesh(GEO.plane,mLine);
  line.position.copy(arc.position);line.lookAt(B.T3.camera.position);line.rotateZ(.28);
  line.scale.set(big?7.8:6.2,1.1,1);g.add(line);
  await B.wait(220);
  B.pose(u,{b:.6,r:1.35},120);B.jaw(u,1);
  await B.tw(170,p=>{
   mArc.uniforms.uP.value=p*1.15;mLine.uniforms.uA.value=p;
   B.pfx(V3(tgt.x+(p-.5)*6,tgt.y+.3,tgt.z),{n:3,col:'#f5f3ff',col2:'#7c3aed',sp:4.5,up:1.2,g:1,drag:1.5,life:320,size:.18});
  },B.easeIn);
  doHit();B.flash('#ede9fe',.7);B.shake(big?.42:.3,320);
  if(window.Vfx)fs.forEach(f=>Vfx.ring(B.wp(f,1),'#c084fc',big?3.8:2.8,420));
  B.pfx(tgt,{n:big?28:20,col:'#ffffff',col2:'#6d28d9',sp:7.4,up:2.8,g:2,drag:1.4,life:480,size:.2});
  await B.tw(360,p=>{
   mArc.uniforms.uA.value=1-p;mLine.uniforms.uA.value=1-p;
   line.scale.y=1.1*(1-p*.7);
  },B.easeOut);
  B.pose(u,{b:0,r:0},200);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 7. BROUILLARD MORTEL : épais brouillard noir-violet au sol d'où surgissent 8 pics spectraux */
async function brouillardMortel(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,.2):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#270940',.28,.25),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);B.jaw(u,1);B.pose(u,{b:.32},260);
  const mFog=mkSh(`${GLSL_N}uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float n=fbm(vU*5.5+vec2(uT*.7,-uT*.5));
   vec3 c=mix(vec3(.05,.01,.1),vec3(.48,.12,.78),n);
   gl_FragColor=vec4(c,(1.-smoothstep(.2,1.,r))*(.55+n*.45)*uA);
  }`,{uT:{value:0},uA:{value:0}},true,true);
  const fog=new THREE.Mesh(GEO.lava,mFog);fog.position.set(tgt.x,.14,tgt.z);fog.scale.setScalar(.55);g.add(fog);
  const mPic=mkSh(`${GLSL_N}uniform float uA;void main(){float n=fbm(vU*6.);vec3 c=mix(vec3(.12,.02,.24),vec3(.78,.35,1.),vU.y*.7+n*.3)*1.6;gl_FragColor=vec4(c,uA);}`,{uA:{value:1}});
  const pics=[];
  for(let i=0;i<8;i++){
   const ang=i/8*Math.PI*2,rad=(big?2.4:1.8)+(i%2)*.9;
   const pMesh=new THREE.Mesh(GEO.shard,mPic);
   pMesh.position.set(tgt.x+Math.cos(ang)*rad,-2.2,tgt.z+Math.sin(ang)*rad);
   pMesh.rotation.set((Math.random()-.5)*.28,ang,(Math.random()-.5)*.28);
   pMesh.scale.set(big?1.5:1.2,big?2.6:2.0,big?1.5:1.2);g.add(pMesh);pics.push(pMesh);
  }
  await B.tw(440,p=>{
   mFog.uniforms.uA.value=p*.92;mFog.uniforms.uT.value=p*3;
   fog.scale.setScalar(.55+p*.45);
   if(Math.random()<.5)B.pfx(V3(tgt.x+(Math.random()-.5)*5,.2,tgt.z+(Math.random()-.5)*4),{n:2,col:'#581c87',col2:'#090212',sp:1.6,up:1.4,g:-.4,drag:1.5,life:480,size:.34});
  },B.easeOut);
  await B.tw(260,p=>{
   pics.forEach((pk,i)=>{const lp=Math.max(0,Math.min(1,(p*1.5)-(i/8)*.4));pk.position.y=-2.2+lp*2.25;});
   mFog.uniforms.uT.value=3+p*2;
  },B.easeOut);
  doHit();B.flash('#9333ea',.5);B.shake(big?.38:.26,340);
  if(window.Vfx)fs.forEach(f=>Vfx.ring(B.wp(f,.25),'#a855f7',big?3.5:2.6,460));
  B.pfx(tgt,{n:big?30:22,col:'#c084fc',col2:'#1e0536',sp:5.8,up:4.5,g:3.5,drag:1.3,life:520,size:.22});
  await B.tw(380,p=>{
   const a=1-p;mFog.uniforms.uA.value=a*.92;mPic.uniforms.uA.value=a;
   pics.forEach(pk=>pk.position.y-=p*.12);
  },B.easeIn);
  B.pose(u,{b:0},200);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 8. PILIER D'ABYSSE : 3 colonnes d'énergie noir/magenta explosant en cascade sous les ennemis */
async function pilierDAbysse(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,.2):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#3b0744',.26,.22),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);B.jaw(u,1);B.pose(u,{b:-.4},240);
  const pts=[V3(tgt.x-(big?2.4:1.8),0,tgt.z+.5),V3(tgt.x,0,tgt.z),V3(tgt.x+(big?2.4:1.8),0,tgt.z-.5)];
  const mCore=mkSh('uniform float uA;void main(){gl_FragColor=vec4(.04,.0,.08,uA*.9);}',{uA:{value:0}},true,true);
  const mOut=mkSh(`${GLSL_N}uniform float uT,uA;void main(){float n=fbm(vec2(vU.x*7.,vU.y*4.-uT*4.));float a=(1.-smoothstep(.15,1.,vU.y))*(.45+n*.55)*uA;gl_FragColor=vec4(mix(vec3(.85,.1,1.),vec3(1.,.75,1.),n)*1.9,a);}`,{uT:{value:0},uA:{value:0}});
  const cols=pts.map(p=>{
   const c1=new THREE.Mesh(GEO.cyl,mCore),c2=new THREE.Mesh(GEO.cyl,mOut);
   c1.position.set(p.x,4.5,p.z);c2.position.set(p.x,4.5,p.z);
   c1.scale.set(.01,9,.01);c2.scale.set(.01,9,.01);
   g.add(c1,c2);return {c1,c2,p};
  });
  for(let i=0;i<3;i++){
   if(window.Vfx)Vfx.ring(V3(pts[i].x,.2,pts[i].z),'#d946ef',big?2.6:2.0,360);
   await B.wait(90);
  }
  await B.tw(380,p=>{
   mCore.uniforms.uA.value=1;mOut.uniforms.uA.value=1;mOut.uniforms.uT.value=p*5;
   cols.forEach((C,i)=>{
    const lp=Math.max(0,Math.min(1,(p*1.5)-i*.25));
    const w=(big?1.15:.88)*lp;
    C.c1.scale.set(w*.62,9*lp+.1,w*.62);C.c2.scale.set(w*1.15,9*lp+.1,w*1.15);
    if(lp>.5&&Math.random()<.4)B.pfx(V3(C.p.x,.6,C.p.z),{n:2,col:'#e879f9',col2:'#1a0324',sp:2.8,up:6.5,g:-1,drag:1.2,life:420,size:.2});
   });
  },B.easeOut);
  doHit();B.flash('#d946ef',.58);B.shake(big?.42:.3,360);
  if(window.Vfx)fs.forEach(f=>Vfx.ring(B.wp(f,.4),'#f0abfc',big?3.6:2.7,480));
  B.pfx(tgt,{n:big?32:22,col:'#e879f9',col2:'#2e043d',sp:6.8,up:5.2,g:2.5,drag:1.3,life:540,size:.24});
  await B.tw(340,p=>{
   mCore.uniforms.uA.value=1-p;mOut.uniforms.uA.value=1-p;
   cols.forEach(C=>{C.c1.scale.x*=.95;C.c1.scale.z*=.95;C.c2.scale.x*=1.03;C.c2.scale.z*=1.03;});
  },B.easeOut);
  B.pose(u,{b:0},200);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 9. ŒIL DU NÉANT : œil spectral géant flottant au-dessus de l'arène tirant un regard-laser */
async function oeilDuNeant(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.1):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#260747',.22,.2),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);B.pose(u,{b:-.35},240);
  const eyePos=V3(tgt.x,big?7.8:6.6,tgt.z-1.2);
  const mEye=mkSh('uniform float uOpen,uA;void main(){vec2 q=vU*2.-1.;float lid=abs(q.y)-(1.-q.x*q.x)*.55*uOpen;if(lid>0.)discard;float r=length(q*vec2(1.,1.15));float iris=1.-smoothstep(.34,.48,r);float slit=(1.-smoothstep(.03,.09,abs(q.x)))*(1.-smoothstep(.12,.34,abs(q.y)));vec3 c=mix(vec3(.22,.03,.38),vec3(.82,.3,1.),iris)*1.8;c=mix(c,vec3(.02,.0,.04),slit);gl_FragColor=vec4(c,(1.-smoothstep(-.08,.0,lid))*uA);}',{uOpen:{value:.05},uA:{value:0}});
  const eye=new THREE.Mesh(GEO.plane,mEye);eye.position.copy(eyePos);eye.scale.set(big?4.4:3.4,big?2.8:2.2,1);g.add(eye);
  await B.tw(440,p=>{
   eye.lookAt(B.T3.camera.position);mEye.uniforms.uA.value=p;mEye.uniforms.uOpen.value=.05+p*.95;
  },B.easeOut);
  B.jaw(u,1);
  const dir=tgt.clone().sub(eyePos),len=dir.length();
  const mBeam=mkSh(`${GLSL_N}uniform float uT,uA;void main(){float n=fbm(vec2(vU.x*6.,vU.y*5.-uT*6.));vec3 c=mix(vec3(.65,.15,1.),vec3(1.,.9,1.),.45+n*.55)*2.1;gl_FragColor=vec4(c,uA);}`,{uT:{value:0},uA:{value:1}});
  const beam=new THREE.Mesh(GEO.cyl,mBeam);
  beam.position.copy(eyePos).addScaledVector(dir,.5);
  beam.quaternion.setFromUnitVectors(V3(0,1,0),dir.clone().normalize());
  beam.scale.set(.05,len,.05);g.add(beam);
  await B.tw(320,p=>{
   eye.lookAt(B.T3.camera.position);mBeam.uniforms.uT.value=p*5;
   const w=(big?.62:.46)*Math.sin(Math.min(1,p*1.6)*Math.PI*.5);
   beam.scale.set(w,len,w);
   if(Math.random()<.65)B.pfx(tgt,{n:3,col:'#c084fc',col2:'#ffffff',sp:4.8,up:2.6,g:1,drag:1.4,life:360,size:.18});
  },B.easeOut);
  doHit();B.flash('#a855f7',.58);B.shake(big?.4:.28,340);
  if(window.Vfx)fs.forEach(f=>Vfx.ring(B.wp(f,.9),'#c084fc',big?3.6:2.6,460));
  B.pfx(tgt,{n:big?30:22,col:'#d8b4fe',col2:'#3b0764',sp:6.6,up:3.4,g:2,drag:1.4,life:520,size:.22});
  await B.tw(320,p=>{
   const a=1-p;mBeam.uniforms.uA.value=a;mEye.uniforms.uA.value=a;mEye.uniforms.uOpen.value=a;
   eye.lookAt(B.T3.camera.position);
  },B.easeOut);
  B.pose(u,{b:0},200);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 10. DANSE DES FANTÔMES : 10 feux follets bleu-violet tournant en cercle serré puis implosant */
async function danseDesFantomes(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.1):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#1e1b4b',.3,.26),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);B.jaw(u,1);B.pose(u,{b:-.3},240);
  const mWisp=mkSh('uniform float uA;void main(){vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;float core=pow(1.-r,2.2);vec3 c=mix(vec3(.38,.36,1.),vec3(.88,.72,1.),core)*2.1;gl_FragColor=vec4(c,core*uA);}',{uA:{value:1}});
  const wisps=[];const R0=big?4.2:3.3;
  for(let i=0;i<10;i++){
   const w=new THREE.Mesh(GEO.plane,mWisp);
   w.scale.setScalar(big?1.15:.92);g.add(w);
   wisps.push({mesh:w,ang:i/10*Math.PI*2,h:.7+(i%3)*.7});
  }
  await B.tw(560,p=>{
   const r=R0*(1-p*.35);
   wisps.forEach((W,i)=>{
    const a=W.ang+p*Math.PI*3.6;
    W.mesh.position.set(tgt.x+Math.cos(a)*r,W.h+Math.sin(p*16+i)*.45,tgt.z+Math.sin(a)*r);
    W.mesh.lookAt(B.T3.camera.position);
    if(Math.random()<.22)B.pfx(W.mesh.position,{n:1,col:'#818cf8',col2:'#c084fc',sp:1.2,up:1.2,g:-.5,drag:1.6,life:360,size:.16});
   });
  },B.easeIO);
  await B.tw(240,p=>{
   const r=R0*.65*(1-p);
   wisps.forEach(W=>{
    const a=W.ang+Math.PI*3.6+p*Math.PI*2.2;
    W.mesh.position.set(tgt.x+Math.cos(a)*r,W.h*(1-p)+tgt.y*p,tgt.z+Math.sin(a)*r);
    W.mesh.lookAt(B.T3.camera.position);
   });
  },B.easeIn);
  doHit();B.flash('#818cf8',.55);B.shake(big?.38:.28,320);
  if(window.Vfx){Vfx.ring(tgt,'#818cf8',big?4.4:3.2,480);fs.forEach(f=>Vfx.ring(B.wp(f,.9),'#c084fc',big?2.8:2.1,380));}
  B.pfx(tgt,{n:big?34:24,col:'#818cf8',col2:'#c084fc',sp:6.8,up:3.4,g:1,drag:1.4,life:540,size:.22});
  await B.tw(280,p=>{
   mWisp.uniforms.uA.value=1-p;
   wisps.forEach(W=>W.mesh.scale.setScalar((big?1.15:.92)*(1+p*1.6)));
  },B.easeOut);
  B.pose(u,{b:0},200);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

/* 11. EXPLOSION D'OMBRE : sphère d'encre noire avalant la lumière puis libérant 3 anneaux violets */
async function explosionDOmbre(u,t,ap,ab,big){
 ensureGeo();
 const m=u.m,tgt=ab.t==='enemy'&&t&&!t.dead?B.wp(t,1.2):B.center(u);
 const fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u);
 const restore=moodLight('#0d021a',.12,.1),g=B.grp();
 let hitDone=false;const doHit=()=>{if(!hitDone){hitDone=true;ap()}};
 try{
  await B.faceTo(u,tgt);B.jaw(u,1);B.pose(u,{b:-.42},260);
  const mInk=mkSh(`${GLSL_N}uniform float uT,uA;void main(){float n=fbm(vU*6.+vec2(uT*2.,-uT*2.));vec3 c=mix(vec3(.01,.0,.02),vec3(.24,.04,.42),n*.45);gl_FragColor=vec4(c,uA);}`,{uT:{value:0},uA:{value:1}},true,true);
  const ink=new THREE.Mesh(GEO.sph,mInk);ink.position.copy(tgt);ink.scale.setScalar(.2);g.add(ink);
  const mAura=mkSh('uniform float uA;void main(){vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;float a=(1.-smoothstep(.35,1.,r))*smoothstep(.2,.6,r)*uA;gl_FragColor=vec4(vec3(.68,.18,1.)*1.9,a);}',{uA:{value:0}});
  const aura=new THREE.Mesh(GEO.plane,mAura);aura.position.copy(tgt);aura.scale.setScalar(.4);g.add(aura);
  await B.tw(500,p=>{
   const sc=.2+p*(big?2.4:1.85);
   ink.scale.setScalar(sc);aura.scale.setScalar(sc*1.75);aura.lookAt(B.T3.camera.position);
   mInk.uniforms.uT.value=p*4;mAura.uniforms.uA.value=p*.9;
   if(Math.random()<.6)B.pfx(V3(tgt.x+(Math.random()-.5)*5,tgt.y+(Math.random()-.5)*3,tgt.z+(Math.random()-.5)*5),{n:2,col:'#7c3aed',col2:'#090212',sp:2.2,up:1,g:0,drag:1.6,life:360,size:.2});
  },B.easeOut);
  await B.tw(160,p=>{ink.scale.setScalar((big?2.4:1.85)*(1-p*.72));aura.lookAt(B.T3.camera.position);},B.easeIn);
  const mRing=mkSh('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC*2.1,uA);}',{uC:{value:col3('#a855f7')},uA:{value:1}});
  const rings=[0,1,2].map(i=>{
   const r=new THREE.Mesh(GEO.torus,mRing);r.position.copy(tgt);
   r.rotation.set(Math.PI/2+(i-1)*.52,i*.4,0);r.scale.setScalar(.4);g.add(r);return r;
  });
  doHit();B.flash('#9333ea',.68);B.shake(big?.46:.34,400);
  if(window.Vfx){Vfx.ring(tgt,'#a855f7',big?5.6:4.2,540);fs.forEach(f=>Vfx.ring(B.wp(f,.8),'#c084fc',big?3.2:2.4,420));}
  B.pfx(tgt,{n:big?40:28,col:'#c084fc',col2:'#090212',sp:8.2,up:3.8,g:2,drag:1.3,life:600,size:.25});
  await B.tw(420,p=>{
   mInk.uniforms.uA.value=1-p;mAura.uniforms.uA.value=(1-p)*.9;mRing.uniforms.uA.value=1-p;
   ink.scale.setScalar(.6+p*(big?4.2:3.2));
   rings.forEach((r,i)=>r.scale.setScalar(.4+p*(big?6.4:4.9)*(1+i*.15)));
  },B.easeOut);
  B.pose(u,{b:0},200);
 }finally{doHit();B.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();clean(g);}
}

 /* ============================================================================
    BANQUE DÉDIÉE AUX CAPACITÉS DE SOUTIEN / SOIN / BOUCLIER / BUFF / PROVOCATION
    (100 % NON-OFFENSIVES : ciblent uniquement le lanceur ou son équipe alliée,
     jamais les ennemis, jamais de secousse d'explosion ni de projectile hostile !)
    ============================================================================ */
 function supportTargets(u,t,ab){
  if(ab.t==='self')return [u];
  if(ab.t==='ally'&&t&&!t.dead)return [t];
  const al=B.allies(u).filter(x=>x&&!x.dead);
  return al.length?al:[u];
 }
 function allyCenter(list,u){
  if(!list.length)return B.upos(u);
  const c=V3();
  list.forEach(x=>c.add(B.upos(x)));
  return c.multiplyScalar(1/list.length);
 }

 // 1. SANCTUAIRE DE SOIN (Pluie douce de gouttes lumineuses + piliers de vie sur chaque allié)
 async function sanctuaireDeSoin(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,al=supportTargets(u,t,ab),cPos=allyCenter(al,u);
  const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#5be8b8';
  const c2=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[1])||'#c8fff0';
  const g=B.grp();let done=false;const doHit=()=>{if(!done){done=true;ap()}};
  try{
   await B.pose(u,{r:-.45,l:-.45,b:-.22},220);
   const mRing=mkSh('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC*1.35,uA);}',{uC:{value:col3(c1)},uA:{value:0}});
   const rings=al.map(x=>{
    const r=new THREE.Mesh(GEO.torus,mRing);r.rotation.x=Math.PI/2;
    const p=B.upos(x);r.position.set(p.x,.15,p.z);r.scale.setScalar(.3);g.add(r);return{r,p};
   });
   const mDrop=mkSh('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC*1.6,uA);}',{uC:{value:col3(c2)},uA:{value:0}});
   const drops=[];
   for(let i=0;i<(big?26:16);i++){
    const dst=al[i%al.length],dp=B.upos(dst);
    const d=new THREE.Mesh(GEO.sph,mDrop);d.scale.set(.09,.24,.09);
    const ox=(Math.random()-.5)*1.5,oz=(Math.random()-.5)*1.5,y0=4.2+Math.random()*2.6;
    d.position.set(dp.x+ox,y0,dp.z+oz);g.add(d);drops.push({d,y0,ph:Math.random()*.45});
   }
   await B.tw(560,p=>{
    mRing.uniforms.uA.value=Math.sin(p*Math.PI)*.85;
    mDrop.uniforms.uA.value=Math.sin(p*Math.PI)*.9;
    rings.forEach(o=>{o.r.scale.setScalar(.6+p*1.25);o.r.position.y=.15+p*2.1});
    drops.forEach(o=>{const lp=(p+o.ph)%1;o.d.position.y=o.y0*(1-lp)+.2});
    if(p>.45&&!done){
     doHit();
     al.forEach(x=>{
      if(window.Vfx)Vfx.pillar(B.upos(x),c1,7.5,1.1,680,.52);
      B.pfx(B.wp(x,.9),{n:14,col:c1,col2:c2,sp:2.2,up:4.2,g:-1.2,drag:1.4,life:680,size:.16});
     });
    }
   },B.lin);
   B.pose(u,{r:0,l:0,b:0},180);
  }finally{doHit();B.pose(u,{r:0,l:0,b:0},100);clean(g)}
 }

 // 2. ARBRE-MONDE DE VIE (Éclosion florale & rubans de sève dorée au centre des alliés)
 async function arbreMondeVie(u,t,ap,ab,big){
  ensureGeo();
  const al=supportTargets(u,t,ab),cPos=allyCenter(al,u);
  const c1='#52e87c',c2='#ffe680';
  const g=B.grp();let done=false;const doHit=()=>{if(!done){done=true;ap()}};
  try{
   await B.pose(u,{r:-.5,l:-.5,b:-.25},200);
   const mLot=mkSh('uniform vec3 uC1,uC2;uniform float uA;void main(){gl_FragColor=vec4(mix(uC1,uC2,vU.y)*1.4,uA);}',
    {uC1:{value:col3(c1)},uC2:{value:col3(c2)},uA:{value:0}});
   const petals=[];
   for(let i=0;i<8;i++){
    const a=i*Math.PI/4,pm=new THREE.Mesh(GEO.cone,mLot);
    pm.position.set(cPos.x+Math.cos(a)*.8,0.25,cPos.z+Math.sin(a)*.8);
    pm.rotation.set(Math.sin(a)*.75,0,-Math.cos(a)*.75);
    pm.scale.set(.45,1.4,.18);g.add(pm);petals.push({m:pm,a});
   }
   await B.tw(640,p=>{
    const env=Math.sin(p*Math.PI);
    mLot.uniforms.uA.value=env*.85;
    petals.forEach(o=>{
     const r=.5+p*(big?2.4:1.8);
     o.m.position.set(cPos.x+Math.cos(o.a+p*1.2)*r,.3+p*1.1,cPos.z+Math.sin(o.a+p*1.2)*r);
    });
    if(p>.4&&!done){
     doHit();
     al.forEach(x=>{
      if(window.Vfx){Vfx.ring(B.upos(x),c1,2.6,620);Vfx.pillar(B.upos(x),c2,8,1.0,620,.45)}
      B.pfx(B.wp(x,.8),{n:16,col:c1,col2:c2,sp:2.6,up:4.8,g:-1.4,drag:1.3,life:720,size:.18});
     });
    }
   },B.easeOut);
   B.pose(u,{r:0,l:0,b:0},180);
  }finally{doHit();B.pose(u,{r:0,l:0,b:0},100);clean(g)}
 }

 // 3. REMPART DE CRISTAL (Dômes protecteurs & anneaux runiques autour de chaque allié)
 async function rempartDeCristal(u,t,ap,ab,big){
  ensureGeo();
  const al=supportTargets(u,t,ab);
  const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#5fd8ff';
  const c2='#e8fbff';
  const g=B.grp();let done=false;const doHit=()=>{if(!done){done=true;ap()}};
  try{
   await B.pose(u,{r:-.4,l:-.4,b:-.18},180);
   const mDome=mkSh(`uniform vec3 uC;uniform float uA;void main(){
    float rim=0.55+0.45*sin(vU.x*6.28318);
    gl_FragColor=vec4(uC*(.9+rim*.8),(.45+rim*.45)*uA);
   }`,{uC:{value:col3(c1)},uA:{value:0}});
   const mBand=mkSh('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC*1.6,uA);}',{uC:{value:col3(c2)},uA:{value:0}});
   const shields=al.map(x=>{
    const sg=new THREE.Group();sg.position.copy(B.wp(x,1.1));
    const dm=new THREE.Mesh(GEO.torus,mDome);dm.rotation.set(Math.PI/3,0,0);dm.scale.setScalar(.2);sg.add(dm);
    const rg=new THREE.Mesh(GEO.torus,mBand);rg.rotation.x=Math.PI/2;rg.scale.setScalar(.2);sg.add(rg);
    g.add(sg);return{sg,dm,rg,x};
   });
   await B.tw(580,p=>{
    const env=p<.75?Math.min(1,p*2.4):(1-(p-.75)/.25);
    mDome.uniforms.uA.value=env;mBand.uniforms.uA.value=env*.85;
    shields.forEach((s,i)=>{
     const sc=(big?1.55:1.35)*Math.min(1,p*1.8);
     s.dm.scale.setScalar(sc);s.rg.scale.setScalar(sc*1.12);
     s.rg.rotation.z=p*4+i;s.rg.rotation.x=Math.PI/2+Math.sin(p*5+i)*.3;
    });
    if(p>.42&&!done){
     doHit();
     al.forEach(x=>{
      if(window.Vfx)Vfx.ring(B.upos(x),c1,2.8,560);
      B.pfx(B.wp(x,1.1),{n:12,col:c1,col2:c2,sp:2.8,up:2.4,g:-.5,drag:1.6,life:540,size:.15});
     });
    }
   },B.easeOut);
   B.pose(u,{r:0,l:0,b:0},160);
  }finally{doHit();B.pose(u,{r:0,l:0,b:0},100);clean(g)}
 }

 // 4. BASTION DE PROVOCATION (Rempart de pierre/racines & aura de défi autour du lanceur)
 async function bastionDeProvocation(u,t,ap,ab,big){
  ensureGeo();
  const up=B.upos(u);
  const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ffd166';
  const c2='#a88a5e';
  const g=B.grp();let done=false;const doHit=()=>{if(!done){done=true;ap()}};
  try{
   await B.pose(u,{r:-.55,l:-.55,b:.2},190);
   const mWal=mkSh('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC*1.35,uA);}',{uC:{value:col3(c1)},uA:{value:0}});
   const plates=[];
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3,pl=new THREE.Mesh(GEO.shard,mWal);
    pl.position.set(up.x+Math.cos(a)*1.45,0,up.z+Math.sin(a)*1.45);
    pl.scale.set(.34,1.35,.22);g.add(pl);plates.push({pl,a});
   }
   await B.tw(540,p=>{
    const env=Math.sin(p*Math.PI);
    mWal.uniforms.uA.value=env*.88;
    plates.forEach(o=>{
     const ang=o.a+p*1.6;
     o.pl.position.set(up.x+Math.cos(ang)*1.45,.15+env*.95,up.z+Math.sin(ang)*1.45);
    });
    if(p>.38&&!done){
     doHit();
     if(window.Vfx){Vfx.ring(up,c1,3.6,580);Vfx.pillar(up,c1,7.0,1.2,520,.5)}
     B.pfx(B.wp(u,.8),{n:18,col:c1,col2:c2,sp:3.6,up:3.8,g:2,drag:1.4,life:580,size:.18});
    }
   },B.easeOut);
   B.pose(u,{r:0,l:0,b:0},160);
  }finally{doHit();B.pose(u,{r:0,l:0,b:0},100);clean(g)}
 }

 // 5. BÉNÉDICTION ASTRALE (Rayons doux du ciel + purification + couronnes dorées sur les alliés)
 async function benedictionAstrale(u,t,ap,ab,big){
  ensureGeo();
  const al=supportTargets(u,t,ab);
  const c1='#ffe88a',c2='#ffffff';
  const g=B.grp();let done=false;const doHit=()=>{if(!done){done=true;ap()}};
  try{
   await B.pose(u,{r:-.5,l:-.5,b:-.28},200);
   const mHalo=mkSh('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC*1.65,uA);}',{uC:{value:col3(c1)},uA:{value:0}});
   const halos=al.map(x=>{
    const h=new THREE.Mesh(GEO.torus,mHalo);h.rotation.x=Math.PI/2;
    const p=B.upos(x);h.position.set(p.x,3.2,p.z);h.scale.setScalar(.85);g.add(h);return{h,p};
   });
   await B.tw(600,p=>{
    const env=Math.sin(p*Math.PI);
    mHalo.uniforms.uA.value=env*.92;
    halos.forEach(o=>{o.h.position.y=3.4-p*1.0;o.h.scale.setScalar(.75+p*.45)});
    if(p>.35&&!done){
     doHit();
     al.forEach(x=>{
      if(window.Vfx)Vfx.pillar(B.upos(x),c1,9.5,1.15,700,.55);
      B.pfx(B.wp(x,1.2),{n:16,col:c1,col2:c2,sp:2.4,up:5.2,g:-1.5,drag:1.4,life:700,size:.16});
     });
    }
   },B.easeOut);
   B.pose(u,{r:0,l:0,b:0},160);
  }finally{doHit();B.pose(u,{r:0,l:0,b:0},100);clean(g)}
 }

 // 6. SOUFFLE D'AURORE (Spirales d'accélération dorées sous les alliés — boost jauge / vitesse / ATQ+)
 async function souffleDAurore(u,t,ap,ab,big){
  ensureGeo();
  const al=supportTargets(u,t,ab);
  const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ffd866';
  const c2='#fff7cc';
  const g=B.grp();let done=false;const doHit=()=>{if(!done){done=true;ap()}};
  try{
   await B.pose(u,{r:-.45,l:-.45,b:-.22},180);
   const mSp=mkSh('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC*1.55,uA);}',{uC:{value:col3(c1)},uA:{value:0}});
   const rings=[];
   al.forEach(x=>{
    const p=B.upos(x);
    for(let k=0;k<2;k++){
     const r=new THREE.Mesh(GEO.torus,mSp);r.rotation.x=Math.PI/2;
     r.position.set(p.x,.2+k*.7,p.z);r.scale.setScalar(.7);g.add(r);rings.push({r,k});
    }
   });
   await B.tw(540,p=>{
    const env=Math.sin(p*Math.PI);
    mSp.uniforms.uA.value=env*.9;
    rings.forEach(o=>{
     o.r.position.y=.2+((p*2.6+o.k*.5)%1)*2.4;
     o.r.scale.setScalar(.85+Math.sin(p*Math.PI)*.45);
     o.r.rotation.z=p*6;
    });
    if(p>.4&&!done){
     doHit();
     al.forEach(x=>{
      if(window.Vfx)Vfx.ring(B.upos(x),c1,2.6,520);
      B.pfx(B.wp(x,.6),{n:14,col:c1,col2:c2,sp:3.2,up:5.6,g:-1.8,drag:1.2,life:620,size:.16});
     });
    }
   },B.lin);
   B.pose(u,{r:0,l:0,b:0},160);
  }finally{doHit();B.pose(u,{r:0,l:0,b:0},100);clean(g)}
 }

 // 7. TRÔNE D'OR ROYAL (Bannière d'énergie & braises de puissance sur l'équipe alliée)
 async function troneDOrRoyal(u,t,ap,ab,big){
  ensureGeo();
  const al=supportTargets(u,t,ab),cPos=allyCenter(al,u);
  const c1=(ab.a&&ab.a[1]&&ab.a[1].c&&ab.a[1].c[0])||'#ffae34';
  const c2='#fff0a6';
  const g=B.grp();let done=false;const doHit=()=>{if(!done){done=true;ap()}};
  try{
   await B.pose(u,{r:-.6,l:-.6,b:-.3},200);
   const mCr=mkSh('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC*1.65,uA);}',{uC:{value:col3(c1)},uA:{value:0}});
   const crown=new THREE.Mesh(GEO.torus,mCr);crown.rotation.x=Math.PI/2;
   crown.position.set(cPos.x,.2,cPos.z);crown.scale.setScalar(.4);g.add(crown);
   await B.tw(580,p=>{
    const env=Math.sin(p*Math.PI);
    mCr.uniforms.uA.value=env*.92;
    crown.scale.setScalar(.5+p*(big?4.4:3.4));
    crown.position.y=.2+p*1.6;
    if(p>.38&&!done){
     doHit();
     al.forEach(x=>{
      if(window.Vfx){Vfx.ring(B.upos(x),c2,2.8,560);Vfx.pillar(B.upos(x),c1,8.5,1.0,600,.48)}
      B.pfx(B.wp(x,.9),{n:16,col:c1,col2:c2,sp:3.0,up:5.0,g:-1.2,drag:1.3,life:650,size:.17});
     });
    }
   },B.easeOut);
   B.pose(u,{r:0,l:0,b:0},160);
  }finally{doHit();B.pose(u,{r:0,l:0,b:0},100);clean(g)}
 }

 const SUPPORT_CINES={
  sanctuaireDeSoin,arbreMondeVie,rempartDeCristal,bastionDeProvocation,
  benedictionAstrale,souffleDAurore,troneDOrRoyal
 };
 const SUPPORT_KEYS=Object.keys(SUPPORT_CINES);

 function resolveSupportAnim(u,slot,ab){
  const nm=normStr((ab.n||'')+' '+(ab.d||''));
  if(ab.t==='self'){
   if(/protection|bouclier/.test(nm))return 'rempartDeCristal';
   return 'bastionDeProvocation';
  }
  if(/protection|bouclier|recif|barriere|mur d.?ecume/.test(nm))return 'rempartDeCristal';
  if(/arbre|foret|printemps|seve|eveil/.test(nm))return 'arbreMondeVie';
  if(/averse|mousson|floraison|soigne|regen/.test(nm)&&!/retire.*debuff|astral|celeste/.test(nm))return 'sanctuaireDeSoin';
  if(/benediction|astral|celeste|retire.*debuff/.test(nm))return 'benedictionAstrale';
  if(/jauge|aube|zenith|vent|offrande/.test(nm))return 'souffleDAurore';
  if(/tresor|forge|cri|atq\+|energie/.test(nm))return 'troneDOrRoyal';
  const id=(u.tpl&&u.tpl.id)||'sup';
  return SUPPORT_KEYS[hashId(id+':'+slot)%SUPPORT_KEYS.length];
 }

 /* ============================================================================
    REGISTRE DES 107 CINÉMATIQUES — UNICITÉ ABSOLUE 1 ANIMATION UNIQUE / ATTAQUE !
    (53 dragons jouables × 2 compétences = 106 attaques -> 106 animations uniques !)
    ============================================================================ */
 const ALL_CINES={
  // Lumière (21)
  kamehamehaSolaire,constellationAstrale,supernovaStellaire,chariotAurore,cathedraleAnges,
  miroirPrismatique,pluieDeCometesOr,eclipseSolaireInversion,pluieDeLames,tresorEtPrintemps,
  halosSeraphins,pluieDePlumesOr,rayonDeLAube,prismeOctogonal,clocheCeleste,
  danseDesEtoiles,epeeDeLumiere,vortexSolaire,jardinAstral,arcEnCielCeleste,pilierDeVerite,
  // Feu (22)
  couleeDeLave,finDuMondeSpace,souffleDuRoiDragon,feuxDartificeDraconique,
  tornadeDeFeu,phoenixRenaissance,chaineDeVolcans,forgeCeleste,danseDesBraises,murDeFlammesInfernales,explosionThermique,
  pluieDeBraiseNoire,geyserDeMagma,cageDeFlammes,cometeIncandescente,vagueDeCendres,
  anneauDeFeuSacre,lanceDeLave,souffleDeForge,pluieDeSilex,coeurDeVolcan,tempeteDeBraises,
  // Eau & Glace & Orage (22)
  ereGlaciaire,tsunamiAbyssal,tempeteFoudroyante,moussonEtRecif,
  prisonDeGlaceCristal,dragonEauSerpent,aurorePolaireGivre,maelstromAbysse,orageElectromagnetique,geysersDeVapeur,
  cascadeCeleste,lameDeGivre,vortexDeBulles,pluieAcideMarine,icebergGeant,courantElectrique,
  miroirDEau,typhonDesMers,foudreEnCroix,ecumeTranchante,cristauxDeSel,delugeAbyssal,
  // Nature, Terre & Boss Montagne (21)
  colereDeGaia,marteauDeLaMontagne,voleeDeFleches,corDeGuerre,
  fissureTectonique,nuageDeSporesToxiques,essaimDeFeuillesLames,lianesEtrangleuses,pluieDeCristauxEmeraude,colosseDeRonces,
  foretDeBambous,pluieDePollen,seismeEnEtoile,racinesGeantes,essaimDeGuepes,
  fleurDeLotusGeante,pluieDeRochers,brumeVenimeuse,pilierDeMousse,ondeDeSeve,tornadeDeFeuilles,
  // Ombre, Néant & Titans (21)
  eclipseDuNeant,jugementDesTitans,toileEtMalediction,assautFurtifOmbre,
  luneDeSang,faucheuseSpectrale,portailDesAmes,graviteZeroNeant,pluieDOmbresAiguilles,miroirDuCauchemar,
  griffesDuNeant,chaineDeTenebres,eclipseAnnulaire,pluieDeCorbeaux,vortexDeCauchemar,
  lameDeMinuit,brouillardMortel,pilierDAbysse,oeilDuNeant,danseDesFantomes,explosionDOmbre
 };

 const POOLS={
  lumiere:[
   'kamehamehaSolaire','chariotAurore','constellationAstrale','supernovaStellaire','cathedraleAnges',
   'miroirPrismatique','pluieDeCometesOr','eclipseSolaireInversion','pluieDeLames','tresorEtPrintemps',
   'halosSeraphins','pluieDePlumesOr','rayonDeLAube','prismeOctogonal','clocheCeleste',
   'danseDesEtoiles','epeeDeLumiere','vortexSolaire','jardinAstral','arcEnCielCeleste','pilierDeVerite'
  ],
  feu:[
   'souffleDuRoiDragon','couleeDeLave','finDuMondeSpace','tornadeDeFeu','phoenixRenaissance',
   'chaineDeVolcans','forgeCeleste','danseDesBraises','murDeFlammesInfernales','explosionThermique',
   'feuxDartificeDraconique','pluieDeBraiseNoire','geyserDeMagma','cageDeFlammes','cometeIncandescente',
   'vagueDeCendres','anneauDeFeuSacre','lanceDeLave','souffleDeForge','pluieDeSilex','coeurDeVolcan','tempeteDeBraises'
  ],
  eau:[
   'tsunamiAbyssal','ereGlaciaire','tempeteFoudroyante','moussonEtRecif','prisonDeGlaceCristal',
   'dragonEauSerpent','aurorePolaireGivre','maelstromAbysse','orageElectromagnetique','geysersDeVapeur',
   'cascadeCeleste','lameDeGivre','vortexDeBulles','pluieAcideMarine','icebergGeant','courantElectrique',
   'miroirDEau','typhonDesMers','foudreEnCroix','ecumeTranchante','cristauxDeSel','delugeAbyssal'
  ],
  nature:[
   'colereDeGaia','marteauDeLaMontagne','fissureTectonique','nuageDeSporesToxiques','essaimDeFeuillesLames',
   'lianesEtrangleuses','pluieDeCristauxEmeraude','colosseDeRonces','corDeGuerre','voleeDeFleches',
   'foretDeBambous','pluieDePollen','seismeEnEtoile','racinesGeantes','essaimDeGuepes',
   'fleurDeLotusGeante','pluieDeRochers','brumeVenimeuse','pilierDeMousse','ondeDeSeve','tornadeDeFeuilles'
  ],
  ombre:[
   'eclipseDuNeant','jugementDesTitans','toileEtMalediction','assautFurtifOmbre','luneDeSang',
   'faucheuseSpectrale','portailDesAmes','graviteZeroNeant','pluieDOmbresAiguilles','miroirDuCauchemar',
   'griffesDuNeant','chaineDeTenebres','eclipseAnnulaire','pluieDeCorbeaux','vortexDeCauchemar',
   'lameDeMinuit','brouillardMortel','pilierDAbysse','oeilDuNeant','danseDesFantomes','explosionDOmbre'
  ],
  soutien:[
   'tresorEtPrintemps','corDeGuerre','jardinAstral','fleurDeLotusGeante','pluieDePollen',
   'clocheCeleste','pilierDeMousse','arcEnCielCeleste','moussonEtRecif','halosSeraphins'
  ]
 };

 // Signatures uniques (AUCUN doublon entre elles !) pour les dragons emblématiques
 const SIGNATURES={
  // Lumière (11 dragons × 2 = 22 attaques -> 100 % uniques !)
  prisme:    {ult:'kamehamehaSolaire',      special:'pluieDeLames'},
  aurore:    {ult:'chariotAurore',          special:'rayonDeLAube'},
  celeste:   {ult:'cathedraleAnges',        special:'constellationAstrale'},
  lueur:     {ult:'miroirPrismatique',      special:'eclipseSolaireInversion'},
  orfeo:     {ult:'supernovaStellaire',     special:'tresorEtPrintemps'},
  fulgur:    {ult:'orageElectromagnetique', special:'tempeteFoudroyante'},
  astrae:    {ult:'danseDesEtoiles',        special:'halosSeraphins'},
  solarion:  {ult:'vortexSolaire',          special:'pluieDeCometesOr'},
  aurea:     {ult:'arcEnCielCeleste',       special:'pluieDePlumesOr'},
  clairon:   {ult:'clocheCeleste',          special:'corDeGuerre'},
  gnomon:    {ult:'epeeDeLumiere',          special:'prismeOctogonal'},
  nacrelune: {ult:'jardinAstral',           special:'pilierDeVerite'},
  // Feu
  brasero:   {ult:'souffleDuRoiDragon',     special:'danseDesBraises'},
  scorie:    {ult:'finDuMondeSpace',        special:'pluieDeBraiseNoire'},
  pyroclaste:{ult:'couleeDeLave',           special:'geyserDeMagma'},
  kaldera:   {ult:'coeurDeVolcan',          special:'chaineDeVolcans'},
  ignis:     {ult:'phoenixRenaissance',     special:'anneauDeFeuSacre'},
  fumerolle: {ult:'vagueDeCendres',         special:'feuxDartificeDraconique'},
  calcine:   {ult:'explosionThermique',     special:'murDeFlammesInfernales'},
  cendrelys: {ult:'cometeIncandescente',    special:'cageDeFlammes'},
  // Eau
  bruine:    {ult:'moussonEtRecif',         special:'vortexDeBulles'},
  maelstrom: {ult:'maelstromAbysse',        special:'typhonDesMers'},
  givrelame: {ult:'prisonDeGlaceCristal',   special:'lameDeGivre'},
  corail:    {ult:'dragonEauSerpent',       special:'miroirDEau'},
  abysse:    {ult:'delugeAbyssal',          special:'pluieAcideMarine'},
  leviathan: {ult:'tsunamiAbyssal',         special:'icebergGeant'},
  remous:    {ult:'cascadeCeleste',         special:'ecumeTranchante'},
  thalweg:   {ult:'aurorePolaireGivre',     special:'cristauxDeSel'},
  // Nature
  sylve:     {ult:'fleurDeLotusGeante',     special:'pluieDePollen'},
  rocaille:  {ult:'fissureTectonique',      special:'pluieDeRochers'},
  ronce:     {ult:'colosseDeRonces',        special:'lianesEtrangleuses'},
  mycelia:   {ult:'nuageDeSporesToxiques',  special:'brumeVenimeuse'},
  sequoia:   {ult:'colereDeGaia',           special:'racinesGeantes'},
  gaia:      {ult:'pluieDeCristauxEmeraude',special:'pilierDeMousse'},
  bouture:   {ult:'foretDeBambous',         special:'essaimDeFeuillesLames'},
  lierre:    {ult:'tornadeDeFeuilles',      special:'ondeDeSeve'},
  mordeseve: {ult:'essaimDeGuepes',         special:'seismeEnEtoile'},
  // Ombre
  suie:      {ult:'pluieDOmbresAiguilles',  special:'brouillardMortel'},
  miasme:    {ult:'toileEtMalediction',     special:'pluieDeCorbeaux'},
  nocturne:  {ult:'luneDeSang',             special:'lameDeMinuit'},
  ossuaire:  {ult:'portailDesAmes',         special:'danseDesFantomes'},
  erebe:     {ult:'eclipseDuNeant',         special:'eclipseAnnulaire'},
  hantise:   {ult:'miroirDuCauchemar',      special:'oeilDuNeant'},
  simulacre: {ult:'graviteZeroNeant',       special:'faucheuseSpectrale'}
 };

 const ASSIGNED=new Map();       // "dragonId:slot" -> fnName
 const USED_GLOBAL=new Set();    // Garantit 100 % d'unicité sur toutes les attaques jouables !

 function claimUnique(dragonId,slot,fn){
  if(!ALL_CINES[fn]||USED_GLOBAL.has(fn))return null;
  USED_GLOBAL.add(fn);
  ASSIGNED.set(dragonId+':'+slot,fn);
  return fn;
 }
 function hashId(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return Math.abs(h)}

 // Pré-enregistre toutes les signatures uniques
 Object.keys(SIGNATURES).forEach(id=>{
  const sg=SIGNATURES[id];
  if(sg.ult)claimUnique(id,'ult',sg.ult);
  if(sg.special)claimUnique(id,'special',sg.special);
 });

 function bossHint(nm){
  if(/marteau|masse de fonte|eboulement|seisme|granit|boutoir|charge du mur|bouclier/.test(nm))return 'marteauDeLaMontagne';
  if(/volee|fleche|bordee|curee|pioche|bouffee de forge/.test(nm))return 'voleeDeFleches';
  if(/coup de bois|griffe d.?ombre|derniere nuit|premier jour|raz du monde|chute des cimes|nuit sans fin/.test(nm))return 'jugementDesTitans';
  if(/toile|mauvais sort|os maudit|voile d.?ombre|griffe du vide|malediction/.test(nm))return 'toileEtMalediction';
  if(/cor des tunnels|roulement|bouclier leve|battement|cri de guerre/.test(nm))return 'corDeGuerre';
  if(/tresor|printemps|releve|soin|benediction/.test(nm))return 'tresorEtPrintemps';
  return null;
 }

 function resolveAnim(u,slot,ab){
  const id=(u.tpl&&u.tpl.id)||'unknown';
  const key=id+':'+slot;
  if(ASSIGNED.has(key))return ASSIGNED.get(key);

  const isNpc=!!(u.tpl&&u.tpl.npc)||!!(u.giant||u.boss||u.titan);
  const nm=normStr(ab.n);
  const el=(u.tpl&&u.tpl.el)||'feu';
  const isAlly=(ab.t==='allAllies'||ab.t==='ally'||ab.t==='self');

  // Pour les Boss / Titans / NPCs, on autorise la cinématique boss emblématique sans consommer les slots uniques des dragons jouables
  if(isNpc){
   const bh=bossHint(nm);
   if(bh)return bh;
   if(u.giant||u.titan)return 'jugementDesTitans';
   const pool=isAlly?POOLS.soutien:(POOLS[el]||POOLS.feu);
   return pool[hashId(id+':'+slot)%pool.length];
  }

  // Pour les dragons jouables : UNICITÉ ABSOLUE (1 animation libre jamais utilisée par aucune autre attaque !)
  const basePool=isAlly?POOLS.soutien:(POOLS[el]||POOLS.feu);
  const start=hashId(id+':'+slot);
  for(let pass=0;pass<2;pass++){
   const list=pass===0?basePool:Object.keys(ALL_CINES);
   const st=start%list.length;
   for(let i=0;i<list.length;i++){
    const fn=list[(st+i)%list.length];
    if(!USED_GLOBAL.has(fn))return claimUnique(id,slot,fn);
   }
  }
  // Filet de sécurité uniquement s'il y avait plus de 107 attaques jouables dans une future mise à jour
  const allKeys=Object.keys(ALL_CINES);
  const fb=allKeys[start%allKeys.length];
  ASSIGNED.set(key,fb);
  return fb;
 }

 function pick(u,k,ab){
  if(!B||!B.V||!u||!u.m||!ab)return null;
  const ult=(k==='ult'),spec=(k==='special');
  const isBoss=!!(u.giant||u.boss||u.tpl.boss);
  if(!ult&&!spec&&!isBoss)return null;
  const slot=ult?'ult':(spec?'special':'basic');
  const big=ult||isBoss;
  // Capacités non-offensives (soin, bouclier, buff, provocation sur soi/alliés) -> TOUJOURS une animation de soutien dédiée !
  const isPureSupport=(ab.t==='self'||ab.t==='ally'||ab.t==='allAllies')&&!/d[ée]g[âa]ts/i.test(ab.d||'');
  if(isPureSupport){
   const sfn=SUPPORT_CINES[resolveSupportAnim(u,slot,ab)];
   return sfn?(a,b,ap)=>sfn(a,b,ap,ab,big):null;
  }
  const fnName=resolveAnim(u,slot,ab);
  const fn=ALL_CINES[fnName];
  return fn?(a,b,ap)=>fn(a,b,ap,ab,big):null;
 }

 function audit(roster){
  const list=roster||[];
  const globalUsage={};
  const perDragon={};
  for(const c of list){
   const u={tpl:c,giant:!!c.giant,boss:!!c.boss};
   const sAb=(c.ab&&c.ab.special)||{n:'Special',t:'enemy',a:['proj']};
   const uAb=(c.ab&&c.ab.ult)||{n:'Ultime',t:'allEnemies',a:['nova']};
   const sf=resolveAnim(u,'special',sAb);
   const uf=resolveAnim(u,'ult',uAb);
   perDragon[c.id]={el:c.el,special:sf,ult:uf};
   [sf,uf].forEach(fn=>{globalUsage[fn]=(globalUsage[fn]||0)+1});
  }
  let maxShared=0;
  Object.keys(globalUsage).forEach(fn=>{if(globalUsage[fn]>maxShared)maxShared=globalUsage[fn]});
  return {
   totalAnimations:Object.keys(ALL_CINES).length,
   dragonsChecked:list.length,
   totalAttacks:list.length*2,
   uniqueAnimationsUsed:Object.keys(globalUsage).length,
   maxShared,
   perDragon
  };
 }

 window.Cine=Object.assign({init(ctx){B=ctx;ensureGeo()},pick,audit,ALL_CINES,SUPPORT_CINES,resolveSupportAnim},ALL_CINES,SUPPORT_CINES);
})();
