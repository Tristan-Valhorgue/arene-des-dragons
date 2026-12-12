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

  // 2. Fallback spectaculaire pour TOUTES les Ultimes & attaques de Boss/Titans restantes
  if(ult||isBoss){
   if(ak==='wave'||ak==='aoeWave')return (a,b,ap)=>tsunamiAbyssal(a,b,ap,ab,true);
   if(el==='lumiere')return (ak==='slash'||ak==='proj')?(a,b,ap)=>pluieDeLames(a,b,ap,ab,true):(a,b,ap)=>kamehamehaSolaire(a,b,ap,ab,true);
   if(el==='feu')return (ak==='meteor'||ak==='nova')?(a,b,ap)=>finDuMondeSpace(a,b,ap,ab,true):(ak==='breath'||ak==='beam')?(a,b,ap)=>souffleDuRoiDragon(a,b,ap,ab,true):(a,b,ap)=>couleeDeLave(a,b,ap,ab,true);
   if(el==='ombre')return (a,b,ap)=>eclipseDuNeant(a,b,ap,ab,true);
   if(el==='nature')return (a,b,ap)=>colereDeGaia(a,b,ap,ab,true);
   if(el==='eau')return (ak==='spikes'||ak==='pillar')?(a,b,ap)=>ereGlaciaire(a,b,ap,ab,true):(a,b,ap)=>tsunamiAbyssal(a,b,ap,ab,true);
  }

  return null;
 }

 window.Cine={
  init(ctx){B=ctx;ensureGeo()},
  pick,
  kamehamehaSolaire,couleeDeLave,finDuMondeSpace,ereGlaciaire,eclipseDuNeant,tempeteFoudroyante,colereDeGaia,
  tsunamiAbyssal,pluieDeLames,souffleDuRoiDragon
 };
})();
