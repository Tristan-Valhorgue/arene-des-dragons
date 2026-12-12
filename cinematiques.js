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
  const m=u.m,fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u),tgt=B.center(u);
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
  const m=u.m,fs=ab.t==='enemy'&&t&&!t.dead?[t]:B.foes(u),tgt=B.center(u);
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
  const m=u.m,s=B.side(u),tgt=B.center(u),fs=B.foes(u);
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
  const m=u.m,s=B.side(u),tgt=B.center(u),fs=B.foes(u);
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
  const m=u.m,tgt=B.center(u),fs=B.foes(u);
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
  const m=u.m,tgt=B.center(u),fs=B.foes(u);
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
 async function jugementDesTitans(u,t,ap,ab,big){
  ensureGeo();
  const m=u.m,tgt=B.center(u),fs=B.foes(u);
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
   for(let i=0;i<4;i++){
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
    mDome.uniforms.uA.value=p*.85;mDome.uniforms.uT.value=p*3;
    mSeal.uniforms.uA.value=p*.95;mSeal.uniforms.uT.value=p*2.5;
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
   const mBeam=mkSh(`${GLSL_N}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*8.+uT*2.,vU.y*5.-uT*10.));
    float core=smoothstep(.48,.0,abs(vU.x-.5));
    vec3 col=mix(uC2,mix(uC1,vec3(1.),core*.75),clamp(n+core*.5,0.,1.))*2.0;
    gl_FragColor=vec4(col,uA*(.45+.55*n));
   }`,{uC1:{value:col3(c1)},uC2:{value:col3(c2)},uT:{value:0},uA:{value:0}});

   const beam=new THREE.Mesh(GEO.cyl,mBeam);
   beam.position.set(tgt.x,11.5,tgt.z);
   beam.scale.set(big?2.1:1.5,23,big?2.1:1.5);
   g.add(beam);

   const mCoreB=new THREE.MeshBasicMaterial({color:col3('#ffffff'),transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});
   mCoreB._cineOwned=1;
   const coreBeam=new THREE.Mesh(GEO.cyl,mCoreB);
   coreBeam.position.set(tgt.x,11.5,tgt.z);
   coreBeam.scale.set(big?.9:.62,23,big?.9:.62);
   g.add(coreBeam);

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
   g.add(waveSph);

   B.jaw(u,0);
   await B.tw(440,p=>{
    const inv=1-p;
    m.inner.position.y=hSky*inv;
    waveRing.scale.setScalar(1+(big?14:10.5)*p);
    waveSph.scale.set(1+(big?11:8.5)*p,1+(big?5.5:4.2)*p,1+(big?11:8.5)*p);
    mWave.uniforms.uA.value=inv*.9;mWave.uniforms.uT.value=p*5;
    mDome.uniforms.uA.value=inv*.85;
    mSeal.uniforms.uA.value=inv*.95;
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
  const m=u.m,tgt=B.center(u),fs=B.foes(u);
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

 /* ============================================================================
    SÉLECTEUR INTELLIGENT : Associe CHAQUE attaque (nom + élément + boss) à sa cinématique !
    ============================================================================ */
 function pick(u,k,ab){
  if(!B||!B.V||!u||!u.m||!ab)return null;
  const ult=(k==='ult'),spec=(k==='special');
  const isBoss=!!(u.giant||u.boss||u.tpl.boss);
  // Ne pas alourdir les attaques basiques des petits dragons (sauf boss/titans)
  if(!ult&&!spec&&!isBoss)return null;

  const nm=normStr(ab.n),el=(u.tpl&&u.tpl.el)||'feu',ak=ab.a&&ab.a[0];
  const big=ult||isBoss;

  // 1. Correspondances directes par NOM d'attaque (exactement ce que le joueur attend de voir !)
  if(/lave|eruption|enfer|embrasement|volcan|cataclysme|magma|deluge de flammes|ailes de feu/.test(nm))
   return (a,b,ap)=>couleeDeLave(a,b,ap,ab,big);

  if(/fin du monde|meteore|comete|fin de toute chose|apocalypse|asteroide/.test(nm))
   return (a,b,ap)=>finDuMondeSpace(a,b,ap,ab,big);

  if(/jugement|zenith|prismatique|spectre|aube|constellation|solaire|supernova|eblouissement|rayon/.test(nm))
   return (a,b,ap)=>kamehamehaSolaire(a,b,ap,ab,big);

  if(/tsunami|raz-de-maree|deluge|maelstrom|typhon|abysse|maree|geyser/.test(nm))
   return (a,b,ap)=>tsunamiAbyssal(a,b,ap,ab,big);

  if(/lames|eclats|cristal|pluie|rafale|griffes|danse/.test(nm))
   return (a,b,ap)=>pluieDeLames(a,b,ap,ab,big);

  if(/souffle|rugissement|courroux|inferno|rage|titan/.test(nm))
   return (a,b,ap)=>souffleDuRoiDragon(a,b,ap,ab,big);

  if(/glaciaire|glace|blizzard|givre|gel/.test(nm))
   return (a,b,ap)=>ereGlaciaire(a,b,ap,ab,big);

  if(/eclipse|neant|faille|faucheuse|terreur|silence|pandemie|gouffre/.test(nm))
   return (a,b,ap)=>eclipseDuNeant(a,b,ap,ab,big);

  if(/tempete|eclair|foudre|orage/.test(nm))
   return (a,b,ap)=>tempeteFoudroyante(a,b,ap,ab,big);

  if(/arbre|gaia|foret|epines|racines|floraison|ronces|spores/.test(nm))
   return (a,b,ap)=>colereDeGaia(a,b,ap,ab,big);

  // Boss, Titans & Caverne des Gobelins
  if(/marteau|masse de fonte|eboulement|seisme|granit|boutoir|charge du mur|bouclier|poing de magma/.test(nm))
   return (a,b,ap)=>marteauDeLaMontagne(a,b,ap,ab,big);

  if(/volee|fleche|bordee|curee|pioche|bouffee de forge/.test(nm))
   return (a,b,ap)=>voleeDeFleches(a,b,ap,ab,big);

  if(/coup de bois|griffe d.?ombre|derniere nuit|premier jour|raz du monde|chute des cimes|nuit sans fin/.test(nm))
   return (a,b,ap)=>jugementDesTitans(a,b,ap,ab,big);

  if(/toile|mauvais sort|os maudit|voile d.?ombre|griffe du vide|morsure du vide|malediction/.test(nm))
   return (a,b,ap)=>toileEtMalediction(a,b,ap,ab,big);

  // Spéciales & Ultimes de Dragons
  if(/feu d.?artifice|brasier commun|plume ardente|etincelle vive|crachat de braise/.test(nm))
   return (a,b,ap)=>feuxDartificeDraconique(a,b,ap,ab,big);

  if(/assassinat|embuscade|coup bas|entaille|taille|coup de surin|morsure venimeuse|morsure abyssale|morsure verte/.test(nm))
   return (a,b,ap)=>assautFurtifOmbre(a,b,ap,ab,big);

  if(/mousson|recif vivant|coup de recif|courant froid|coup de nageoire|lame d.?eau/.test(nm))
   return (a,b,ap)=>moussonEtRecif(a,b,ap,ab,big);

  // Soutien, Soin & Buffs épiques
  if(/tresor|printemps|releve|soin|benediction/.test(nm))
   return (a,b,ap)=>tresorEtPrintemps(a,b,ap,ab,big);

  if(/cor des tunnels|roulement|bouclier leve|battement|cri de guerre|cor de guerre/.test(nm))
   return (a,b,ap)=>corDeGuerre(a,b,ap,ab,big);

  // 2. Fallback spectaculaire pour TOUTES les Ultimes, Soutiens & attaques de Boss/Titans restantes
  if(ult||isBoss){
   if(ab.t==='allAllies'||ab.t==='ally'||ab.t==='self')
    return (ak==='bloom'||el==='nature'||el==='lumiere')?(a,b,ap)=>tresorEtPrintemps(a,b,ap,ab,true):(a,b,ap)=>corDeGuerre(a,b,ap,ab,true);
   if(u.giant||u.titan)return (a,b,ap)=>jugementDesTitans(a,b,ap,ab,true);
   if(ak==='wave'||ak==='aoeWave')return (a,b,ap)=>tsunamiAbyssal(a,b,ap,ab,true);
   if(el==='lumiere')return (ak==='slash'||ak==='proj')?(a,b,ap)=>pluieDeLames(a,b,ap,ab,true):(a,b,ap)=>kamehamehaSolaire(a,b,ap,ab,true);
   if(el==='feu')return (ak==='meteor'||ak==='nova')?(a,b,ap)=>finDuMondeSpace(a,b,ap,ab,true):(ak==='breath'||ak==='beam')?(a,b,ap)=>souffleDuRoiDragon(a,b,ap,ab,true):(a,b,ap)=>couleeDeLave(a,b,ap,ab,true);
   if(el==='ombre')return (ak==='claw'||ak==='bite')?(a,b,ap)=>assautFurtifOmbre(a,b,ap,ab,true):(a,b,ap)=>eclipseDuNeant(a,b,ap,ab,true);
   if(el==='nature')return (a,b,ap)=>colereDeGaia(a,b,ap,ab,true);
   if(el==='eau')return (ak==='spikes'||ak==='pillar')?(a,b,ap)=>ereGlaciaire(a,b,ap,ab,true):(a,b,ap)=>tsunamiAbyssal(a,b,ap,ab,true);
  }

  return null;
 }

 window.Cine={
  init(ctx){B=ctx;ensureGeo()},
  pick,
  kamehamehaSolaire,couleeDeLave,finDuMondeSpace,ereGlaciaire,eclipseDuNeant,tempeteFoudroyante,colereDeGaia,
  tsunamiAbyssal,pluieDeLames,souffleDuRoiDragon,
  marteauDeLaMontagne,voleeDeFleches,jugementDesTitans,toileEtMalediction,
  feuxDartificeDraconique,assautFurtifOmbre,moussonEtRecif,
  tresorEtPrintemps,corDeGuerre
 };
})();
