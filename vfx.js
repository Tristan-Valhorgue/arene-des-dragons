/* Effets visuels 3D, particules & vie ambiante AAA (Arène des Dragons — Three.js r128).
   Fichier 100 % autonome, chargé par <script src="vfx.js"> : sans lui, le jeu garde exactement ses effets d'origine.
   - Attaques 3D multi-couches : griffes plasma, rayons hélicoïdaux, éclairs à réplique, ondes de choc doubles,
     souffles volumétriques avec foyer au sol, vortex de charge ultime avec aspiration de particules et éclats dynamiques.
   - Vie ambiante en combat : auras élémentaires continues des dragons, bouclier énergétique 3D sur les unités protégées,
     halo d'ultime prête, particules de statuts (brûlure, poison, régén, étourdi) et météo/braises vivantes par arène.
   - Optimisé téléphone 60 FPS : géométries statiques partagées, lumière d'impact mutualisée, zéro fuite mémoire. */
(()=>{
 'use strict';
 let C=null;
 const GEO={};
 const V3=()=>new THREE.Vector3();

 // Lumière d'impact dynamique mutualisée (évite toute recompilation shader)
 let fxLight=null,fxLightT=0;

 // Suivi des éléments vivants en combat (boucliers 3D, halos ultime)
 const unitFx=new Map();
 let lastBattle=null;
 let rafStarted=false,lastTs=0,accAura=0,accEnv=0,accStat=0;

 function ensureGeo(){
  if(GEO.ok||!window.THREE)return;
  // 1. Arc de griffe courbé en croissant (ruban effilé aux extrémités)
  const segs=20,pos=[],uv=[],idx=[];
  for(let i=0;i<=segs;i++){
   const t=i/segs,ang=(t-.5)*2.28,w=Math.sin(t*Math.PI)*.30;
   const rIn=.82-w*.55,rOut=.82+w*.92;
   const c=Math.cos(ang),s=Math.sin(ang);
   pos.push(c*rIn,s*rIn,0, c*rOut,s*rOut,0);
   uv.push(t,0, t,1);
   if(i<segs){const b=i*2;idx.push(b,b+1,b+2, b+1,b+3,b+2)}
  }
  const gs=new THREE.BufferGeometry();
  gs.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  gs.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  gs.setIndex(idx);
  GEO.slash=gs;

  // 2. Ruban hélicoïdal (pour rayons plasma et vortex de charge)
  const hSeg=28,hPos=[],hUv=[],hIdx=[];
  for(let i=0;i<=hSeg;i++){
   const t=i/hSeg,ang=t*Math.PI*6,y=t-.5,r=1.0,w=.11*Math.sin(t*Math.PI);
   const cx=Math.cos(ang)*r,cz=Math.sin(ang)*r;
   hPos.push(cx,y-w,cz, cx,y+w,cz);
   hUv.push(t,0, t,1);
   if(i<hSeg){const b=i*2;hIdx.push(b,b+1,b+2, b+1,b+3,b+2)}
  }
  const gh=new THREE.BufferGeometry();
  gh.setAttribute('position',new THREE.Float32BufferAttribute(hPos,3));
  gh.setAttribute('uv',new THREE.Float32BufferAttribute(hUv,2));
  gh.setIndex(hIdx);
  GEO.helix=gh;

  GEO.cyl=new THREE.CylinderGeometry(1,1,1,12,1,true);
  GEO.cone=new THREE.CylinderGeometry(.14,1.0,1,16,1,true);
  GEO.plane=new THREE.PlaneGeometry(2,2);
  GEO.sph=new THREE.SphereGeometry(1,16,12);
  GEO.torus=new THREE.TorusGeometry(1,.085,8,28);
  GEO.ok=true;
 }

 const col3=c=>new THREE.Color(c||'#ffd166');
 const elCol=u=>{
  const x=u||(C&&C.FXU),E=x&&x.tpl&&C&&C.EFX&&C.EFX[x.tpl.el];
  return E||{a:'#ff7a1a',b:'#ffe08a',s:'#3a2a24'};
 };

 function makeShader(fs,u,doubleSide){
  return new THREE.ShaderMaterial({
   uniforms:u,
   vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'precision mediump float;varying vec2 vU;'+fs,
   transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
   side:doubleSide?THREE.DoubleSide:THREE.FrontSide
  });
 }

 function cleanMesh(m){
  try{
   if(!m)return;
   m.traverse(o=>{if(o.material&&o.material._vfxOwned)o.material.dispose()});
   C.rm(m);
  }catch(e){}
 }

 function pulseLight(pos,color,intensity=3.2,dist=11,dur=260){
  try{
   if(!C||!C.T3||!C.T3.scene||!pos)return;
   if(!fxLight){
    fxLight=new THREE.PointLight('#ffffff',0,12);
    C.T3.scene.add(fxLight);
   }
   fxLight.color.set(color||'#ffd166');
   fxLight.position.copy(pos);
   fxLight.distance=dist;
   fxLight.intensity=intensity;
   const token=++fxLightT;
   C.tw(dur,p=>{
    if(fxLightT!==token)return;
    fxLight.intensity=intensity*(1-p)*(1-p);
   },C.lin);
  }catch(e){}
 }

 /* 1. Amélioration GPU des nuages de particules existants (PT.a étincelles en étoile + PT.b fumée organique) */
 function patchPt(){
  try{
   const PT=C.PT;if(!PT||!PT.on)return;
   if(PT.a&&PT.a.material&&!PT.a.material._vfxPatched){
    PT.a.material.fragmentShader=`precision mediump float;varying vec4 vC;void main(){
     vec2 q=gl_PointCoord-.5;float d=length(q)*2.;if(d>1.)discard;
     float core=pow(max(0.,1.-d),2.0);
     float star=exp(-abs(q.x)*15.)*exp(-abs(q.y)*3.0)+exp(-abs(q.y)*15.)*exp(-abs(q.x)*3.0);
     float diag=exp(-abs(q.x+q.y)*12.)*exp(-abs(q.x-q.y)*4.5)+exp(-abs(q.x-q.y)*12.)*exp(-abs(q.x+q.y)*4.5);
     float a=clamp(core+star*.38*(1.-d)+diag*.16*(1.-d),0.,1.);
     vec3 c=mix(vC.rgb,vec3(1.,0.98,0.92),pow(max(0.,1.-d),4.0)*.72+star*.28);
     float k=a*vC.a;
     gl_FragColor=vec4(pow(c,vec3(.4545))*k*1.05,k*.68);
    }`;
    PT.a.material.needsUpdate=true;PT.a.material._vfxPatched=1;
   }
   if(PT.b&&PT.b.material&&!PT.b.material._vfxPatched){
    PT.b.material.fragmentShader=`precision mediump float;varying vec4 vC;void main(){
     vec2 q=gl_PointCoord-.5;float d=length(q)*2.;if(d>1.)discard;
     float ang=atan(q.y,q.x);
     float wisp=.84+.16*sin(ang*3.+d*4.5)*cos(ang*2.-d*3.2);
     float a=smoothstep(1.,.10,d/wisp)*vC.a;
     gl_FragColor=vec4(pow(vC.rgb,vec3(.4545)),a);
    }`;
    PT.b.material.needsUpdate=true;PT.b.material._vfxPatched=1;
   }
  }catch(e){}
 }

 /* 2. Griffes courbes d'énergie multi-couches + onde d'impact + gerbe d'étincelles */
 function slash(t,color='#fff'){
  try{
   if(!C||!C.V||!t||!t.m)return false;
   ensureGeo();
   const p=C.wp(t,1.2),E=elCol(),c1=col3(color),c2=col3(E.a);
   const g=C.grp();g.position.copy(p);g.position.z+=.35;
   const mats=[];
   for(let i=0;i<3;i++){
    const m=makeShader(`uniform vec3 uC1,uC2;uniform float uP;void main(){
     float edge=sin(vU.y*3.14159);float tip=sin(vU.x*3.14159);
     float vein=.72+.28*sin(vU.x*22.-uP*18.);
     float sweep=smoothstep(uP-.42,uP+.06,vU.x)*(1.-smoothstep(uP+.10,uP+.62,vU.x));
     float core=pow(edge,3.0)*tip;
     vec3 c=mix(uC2,uC1,edge*vein)+vec3(1.)*core*.85;
     float a=clamp((edge*tip*.9+core)*(0.35+sweep*1.25),0.,1.)*(1.-uP*uP);
     gl_FragColor=vec4(c*1.45,a);
    }`,{uC1:{value:c1},uC2:{value:c2},uP:{value:0}},true);
    m._vfxOwned=1;mats.push(m);
    const mesh=new THREE.Mesh(GEO.slash,m);
    mesh.position.set((i-1)*.28,(1-i)*.13,i*.05);
    mesh.rotation.set(.16*(i-1),.20*(i-1),.52+(i-1)*.20);
    mesh.scale.setScalar(1.02+i*.10);
    g.add(mesh);
   }
   // Éclat central en croix + anneau d'onde verticale
   const fm=makeShader(`uniform vec3 uC;uniform float uA;void main(){
    vec2 q=vU-.5;float d=length(q)*2.;if(d>1.)discard;
    float s=exp(-abs(q.x)*18.)*exp(-abs(q.y)*3.2)+exp(-abs(q.y)*18.)*exp(-abs(q.x)*3.2);
    float ring=smoothstep(.65,.82,d)*smoothstep(1.,.85,d)*.65;
    float a=clamp(pow(1.-d,2.4)+s*.85+ring,0.,1.)*uA;
    gl_FragColor=vec4(mix(uC,vec3(1.),.68)*1.55,a);
   }`,{uC:{value:c1},uA:{value:1}},true);
   fm._vfxOwned=1;mats.push(fm);
   const flare=new THREE.Mesh(GEO.plane,fm);flare.scale.setScalar(.95);g.add(flare);

   pulseLight(p,E.a,3.0,9,240);
   C.pfx(p,{n:22,col:E.b,col2:color,sp:8.5,up:2.0,g:13,drag:1.05,life:460,size:.19,bn:1});
   C.tw(330,q=>{
    for(let i=0;i<3;i++){
     const lag=Math.max(0,Math.min(1,q*1.18-i*.09));
     mats[i].uniforms.uP.value=lag;
     g.children[i].rotation.z=.52+(i-1)*.20+lag*.62;
    }
    fm.uniforms.uA.value=Math.sin(q*Math.PI);
    flare.scale.setScalar(.65+q*.95);
   },C.easeOut).then(()=>cleanMesh(g));
   return true;
  }catch(e){return false}
 }

 /* 3. Rayon plasma volumétrique + double hélice énergétique + explosion d'impact */
 function beam(a,b,color,w=.14,dur=360){
  try{
   if(!C||!C.V||!a||!b)return null;
   ensureGeo();
   const len=Math.max(.1,a.distanceTo(b)),c1=col3(color),E=elCol(),c2=col3(E.b);
   const g=C.grp();g.position.copy(a).lerp(b,.5);g.lookAt(b);g.rotateX(Math.PI/2);

   // Gaine plasma turbulente
   const mOut=makeShader(`uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float streak=.52+.48*sin(vU.y*22.-uT*30.+sin(vU.x*12.56)*1.8);
    float edge=sin(vU.x*3.14159);
    vec3 c=mix(uC1,uC2,streak*.6)*1.45;
    gl_FragColor=vec4(c,clamp(streak*edge*uA,0.,1.));
   }`,{uC1:{value:c1},uC2:{value:c2},uT:{value:0},uA:{value:1}},true);
   mOut._vfxOwned=1;
   const outCyl=new THREE.Mesh(GEO.cyl,mOut);outCyl.scale.set(w*1.85,len,w*1.85);g.add(outCyl);

   // Cœur incandescent
   const mCore=makeShader(`uniform vec3 uC;uniform float uA;void main(){
    gl_FragColor=vec4(mix(uC,vec3(1.),.86)*1.65,uA);
   }`,{uC:{value:c1},uA:{value:1}},true);
   mCore._vfxOwned=1;
   const coreCyl=new THREE.Mesh(GEO.cyl,mCore);coreCyl.scale.set(w*.66,len,w*.66);g.add(coreCyl);

   // Spirale énergétique entourant le faisceau
   const mHel=makeShader(`uniform vec3 uC;uniform float uT,uA;void main(){
    float s=sin(vU.x*3.14159)*sin(vU.y*3.14159);
    float pulse=.65+.35*sin(vU.x*28.-uT*34.);
    gl_FragColor=vec4(mix(uC,vec3(1.),.45)*1.5,s*pulse*uA);
   }`,{uC:{value:c2},uT:{value:0},uA:{value:1}},true);
   mHel._vfxOwned=1;
   const hel1=new THREE.Mesh(GEO.helix,mHel);hel1.scale.set(w*2.5,len,w*2.5);g.add(hel1);

   // Boule d'impact à b + flash de bouche à a
   const mHit=makeShader(`uniform vec3 uC;uniform float uA;void main(){
    float d=length(vU-.5)*2.;if(d>1.)discard;
    float a=pow(1.-d,2.0)*uA;
    gl_FragColor=vec4(mix(uC,vec3(1.),pow(1.-d,2.8))*1.6,a);
   }`,{uC:{value:c1},uA:{value:1}},true);
   mHit._vfxOwned=1;
   const hitS=new THREE.Mesh(GEO.sph,mHit);hitS.position.set(0,len*.5,0);hitS.scale.setScalar(w*2.8);g.add(hitS);
   const muzS=new THREE.Mesh(GEO.sph,mHit);muzS.position.set(0,-len*.5,0);muzS.scale.setScalar(w*1.7);g.add(muzS);

   pulseLight(b,color,3.8,12,dur);
   C.pfx(b,{n:24,col:'#ffffff',col2:color,sp:9.5,up:2.6,g:12,drag:1.0,life:480,size:.20,bn:1});
   ring(b,color,5.2,Math.min(520,dur+160));

   return C.tw(dur,p=>{
    const k=Math.sin(p*Math.PI);
    mOut.uniforms.uT.value=p;mOut.uniforms.uA.value=k*.95;
    mCore.uniforms.uA.value=k;mHit.uniforms.uA.value=k;
    mHel.uniforms.uT.value=p;mHel.uniforms.uA.value=k*.9;
    hel1.rotation.y=p*14;
    outCyl.scale.set(w*(1.15+k*1.25),len,w*(1.15+k*1.25));
    coreCyl.scale.set(w*(.36+k*.52),len,w*(.36+k*.52));
    hitS.scale.setScalar(w*(1.6+k*2.6));
    muzS.scale.setScalar(w*(1.0+k*1.4));
   },C.lin).then(()=>cleanMesh(g));
  }catch(e){return null}
 }

 /* 4. Éclair ramifié + réplique électrique décalée + anneau au sol */
 function spawnBoltOnce(a,b,color,w,dur,isAfter){
  ensureGeo();
  const g=C.grp(),c1=col3(color);
  const addSeg=(p,q,rad,m)=>{
   const d=p.distanceTo(q);if(d<.01)return;
   const s=new THREE.Mesh(GEO.cyl,m);
   s.position.copy(p).lerp(q,.5);s.lookAt(q);s.rotateX(Math.PI/2);
   s.scale.set(rad,d,rad);g.add(s);
  };
  const mCore=makeShader('uniform float uA;void main(){gl_FragColor=vec4(1.,1.,.96,uA);}',{uA:{value:1}},true);
  const mGlow=makeShader('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC*1.5,uA*.72);}',{uC:{value:c1},uA:{value:1}},true);
  mCore._vfxOwned=mGlow._vfxOwned=1;
  const n=isAfter?8:11,pts=[a.clone()];
  for(let i=1;i<n;i++){
   const t=i/n,amp=Math.sin(t*Math.PI)*(isAfter?.45:.72);
   pts.push(a.clone().lerp(b,t).add(V3().set((Math.random()-.5)*amp,(Math.random()-.5)*amp,(Math.random()-.5)*amp)));
  }
  pts.push(b.clone());
  for(let i=0;i<n;i++){
   addSeg(pts[i],pts[i+1],w*.50,mCore);
   addSeg(pts[i],pts[i+1],w*1.55,mGlow);
   if(!isAfter&&i>=2&&i<=n-3&&Math.random()<.72){
    const mid=pts[i].clone().lerp(pts[i+1],.5);
    const dir=b.clone().sub(a).normalize().add(V3().set((Math.random()-.5)*1.7,(Math.random()-.5)*1.3,(Math.random()-.5)*1.7)).normalize();
    const f1=mid.clone().addScaledVector(dir,.70+Math.random()*.55);
    const f2=f1.clone().addScaledVector(dir.add(V3().set((Math.random()-.5)*.9,(Math.random()-.5)*.9,(Math.random()-.5)*.9)).normalize(),.55+Math.random()*.45);
    addSeg(mid,f1,w*.32,mCore);addSeg(mid,f1,w*1.05,mGlow);
    addSeg(f1,f2,w*.20,mCore);addSeg(f1,f2,w*.70,mGlow);
   }
  }
  C.tw(dur,p=>{
   const flick=p<.5?(.65+.35*Math.sin(p*110)):1;
   const a0=(1-p*p)*flick;
   mCore.uniforms.uA.value=a0;mGlow.uniforms.uA.value=a0;
  },C.easeIn).then(()=>cleanMesh(g));
 }

 function bolt(a,b,color='#fff27a',w=.09){
  try{
   if(!C||!C.V||!a||!b)return false;
   spawnBoltOnce(a,b,color,w,300,false);
   setTimeout(()=>{if(C&&C.V)spawnBoltOnce(a,b,color,w*.68,200,true)},85);
   pulseLight(b,color,4.0,12,260);
   C.pfx(b,{n:22,col:'#ffffff',col2:color,sp:9.2,up:2.5,g:13,drag:.9,life:420,size:.18,bn:1});
   ring(b,color,3.6,340);
   return true;
  }catch(e){return false}
 }

 /* 5. Double onde de choc runique radiale + éclats au sol */
 function ring(pos,color,sc=10,dur=650){
  try{
   if(!C||!C.V||!pos)return null;
   ensureGeo();
   const c1=col3(color),E=elCol(),c2=col3(E.b);
   const mkWave=(scaleMul,d,delay)=>{
    const m=makeShader(`uniform vec3 uC1,uC2;uniform float uP;void main(){
     vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
     float ang=atan(q.y,q.x);
     float outer=smoothstep(.64,.86,r)*smoothstep(1.,.88,r);
     float inner=smoothstep(.40,.54,r)*smoothstep(.62,.54,r)*.58;
     float rune=.70+.30*sin(ang*12.+uP*10.)*cos(ang*6.-uP*6.);
     vec3 c=mix(uC1,uC2,outer*.55)+vec3(1.)*pow(outer,3.)*.52;
     float a=(outer*rune+inner)*(1.-uP)*(1.-uP*.35);
     gl_FragColor=vec4(c*1.35,clamp(a,0.,1.));
    }`,{uC1:{value:c1},uC2:{value:c2},uP:{value:0}},true);
    m._vfxOwned=1;
    const mesh=new THREE.Mesh(GEO.plane,m);
    mesh.rotation.x=-Math.PI/2;mesh.position.set(pos.x,.08,pos.z);
    C.T3.fx.add(mesh);
    const run=()=>C.tw(d,p=>{
     m.uniforms.uP.value=p;
     mesh.scale.setScalar(.85+p*sc*scaleMul);
    },C.easeOut).then(()=>cleanMesh(mesh));
    if(!delay)return run();
    mesh.visible=false;
    setTimeout(()=>{if(mesh.parent){mesh.visible=true;run()}},delay);
    return null;
   };
   const prom=mkWave(.64,dur,0);
   if(sc>=4.5)mkWave(.46,Math.max(300,dur-120),100);
   // Gerbe radiale au sol
   if(sc>=4){
    C.pfx(V3().set(pos.x,.25,pos.z),{n:14,col:color,col2:E.b,sp:5.2+sc*.3,up:1.4,g:10,drag:1.4,life:440,size:.16,bn:1});
   }
   return prom;
  }catch(e){return null}
 }

 /* 6. Souffle élémentaire volumétrique double cône + foyer au sol + braises continues */
 function breath(u,to,cols,o={}){
  try{
   if(!C||!C.V||!u||!u.m||!to)return;
   ensureGeo();
   const a=C.mouthP(u),len=Math.max(1.2,a.distanceTo(to));
   const c1=col3((cols&&cols[0])||elCol(u).a),c2=col3((cols&&cols[1])||elCol(u).b);
   const dur=(o.n||12)*(o.gap||32)+(o.dur||320);

   // Cône externe turbulent
   const m=makeShader(`uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float w=.5+.5*sin(vU.y*18.-uT*26.+sin(vU.x*18.84)*2.2);
    float fade=smoothstep(0.,.16,vU.y)*smoothstep(1.,.32,vU.y);
    vec3 c=mix(uC1,uC2,w*.68+vU.y*.28);
    gl_FragColor=vec4(c*1.32,clamp(fade*(.42+.58*w)*uA,0.,1.));
   }`,{uC1:{value:c1},uC2:{value:c2},uT:{value:0},uA:{value:.7}},true);
   m._vfxOwned=1;
   const cone=new THREE.Mesh(GEO.cone,m);
   const rad=.80+(o.spread||.7)*.75;
   cone.scale.set(rad,len,rad);
   C.T3.fx.add(cone);

   // Foyer énergétique au sol sur la cible
   const mPool=makeShader(`uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
    float ang=atan(q.y,q.x);
    float swirl=.65+.35*sin(ang*5.-uT*10.+r*8.);
    float a=pow(1.-r,1.6)*swirl*uA;
    gl_FragColor=vec4(mix(uC1,uC2,1.-r)*1.35,a);
   }`,{uC1:{value:c1},uC2:{value:c2},uT:{value:0},uA:{value:0}},true);
   mPool._vfxOwned=1;
   const pool=new THREE.Mesh(GEO.plane,mPool);
   pool.rotation.x=-Math.PI/2;pool.position.set(to.x,.09,to.z);pool.scale.setScalar(1.8);
   C.T3.fx.add(pool);

   pulseLight(a,(cols&&cols[0])||elCol(u).a,3.2,10,dur);
   let lastSpark=0;
   C.tw(dur,p=>{
    const cur=C.mouthP(u);
    cone.position.copy(cur).lerp(to,.5);cone.lookAt(to);cone.rotateX(-Math.PI/2);
    const k=Math.sin(Math.min(1,p*1.12)*Math.PI);
    m.uniforms.uT.value=p*2.8;m.uniforms.uA.value=k*.62;
    mPool.uniforms.uT.value=p*3.5;mPool.uniforms.uA.value=k*.72;
    pool.scale.setScalar(1.3+k*1.3);
    if(p-lastSpark>.14&&p<.85){
     lastSpark=p;
     const mid=cur.clone().lerp(to,.65+Math.random()*.35);
     C.pfx(mid,{n:5,col:(cols&&cols[0])||elCol(u).a,col2:(cols&&cols[1])||elCol(u).b,sp:3.8,up:1.8,g:4,drag:1.6,life:420,size:.20});
    }
   },C.lin).then(()=>{cleanMesh(cone);cleanMesh(pool)});
  }catch(e){}
 }

 /* 7. Vortex de charge & aspiration d'énergie (spécial / ultime) */
 function charge(u,k){
  try{
   if(!C||!C.V||!u||!u.m||k==='basic')return;
   ensureGeo();
   const ult=k==='ult',E=elCol(u),p=C.upos(u);
   const c1=col3(E.a),c2=col3(E.b),dur=ult?860:480;
   const g=C.grp();g.position.set(p.x,.07,p.z);

   // Cercle runique tournant au sol
   const mR=makeShader(`uniform vec3 uC1,uC2;uniform float uP;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
    float ang=atan(q.y,q.x);
    float ring1=smoothstep(.76,.88,r)*smoothstep(.98,.88,r);
    float ring2=smoothstep(.46,.56,r)*smoothstep(.64,.56,r);
    float spokes=pow(max(0.,sin(ang*8.+uP*12.)),5.)*smoothstep(.48,.92,r)*smoothstep(1.,.86,r);
    float a=(ring1+ring2*.75+spokes*.95)*sin(uP*3.14159);
    gl_FragColor=vec4(mix(uC1,uC2,spokes+ring2*.45)*1.4,clamp(a,0.,1.));
   }`,{uC1:{value:c1},uC2:{value:c2},uP:{value:0}},true);
   mR._vfxOwned=1;
   const disc=new THREE.Mesh(GEO.plane,mR);disc.rotation.x=-Math.PI/2;disc.scale.setScalar(ult?2.75:1.85);g.add(disc);

   let mP=null,pil=null,mHel=null,hel=null;
   if(ult){
    mP=makeShader(`uniform vec3 uC1,uC2;uniform float uP;void main(){
     float h=1.-vU.y;float bands=.52+.48*sin(vU.x*25.13+uP*16.);
     float a=smoothstep(0.,.22,vU.y)*smoothstep(1.,.12,vU.y)*bands*sin(uP*3.14159)*.65;
     gl_FragColor=vec4(mix(uC1,uC2,h*.65)*1.45,clamp(a,0.,1.));
    }`,{uC1:{value:c1},uC2:{value:c2},uP:{value:0}},true);
    mP._vfxOwned=1;
    pil=new THREE.Mesh(GEO.cyl,mP);pil.position.y=2.7;pil.scale.set(1.4,5.4,1.4);g.add(pil);

    mHel=makeShader(`uniform vec3 uC;uniform float uP;void main(){
     float s=sin(vU.x*3.14159)*sin(vU.y*3.14159);
     gl_FragColor=vec4(mix(uC,vec3(1.),.45)*1.5,s*sin(uP*3.14159)*.9);
    }`,{uC:{value:c2},uP:{value:0}},true);
    mHel._vfxOwned=1;
    hel=new THREE.Mesh(GEO.helix,mHel);hel.position.y=2.4;hel.scale.set(1.8,4.6,1.8);g.add(hel);
   }

   pulseLight(V3().set(p.x,1.8,p.z),E.a,ult?4.2:2.4,ult?14:9,dur);
   // Particules d'aspiration montantes autour du lanceur
   C.pfx(V3().set(p.x,.4,p.z),{n:ult?28:14,col:E.a,col2:E.b,sp:ult?3.8:2.4,up:ult?5.5:3.2,g:-2.5,drag:1.1,life:ult?760:460,size:ult?.22:.16});

   C.tw(dur,q=>{
    mR.uniforms.uP.value=q;disc.rotation.z=q*(ult?3.6:2.0);
    if(mP){
     mP.uniforms.uP.value=q;
     pil.scale.set(1.55-q*.55,5.4*(.72+q*.42),1.55-q*.55);
    }
    if(mHel){
     mHel.uniforms.uP.value=q;
     hel.rotation.y=q*10;
     hel.scale.set(2.0-q*.85,4.6*(.65+q*.45),2.0-q*.85);
    }
   },C.lin).then(()=>cleanMesh(g));
  }catch(e){}
 }

 /* 8. Détonation d'impact 3D multi-couches (sphère + anneau incliné + lumière dynamique) */
 function impact(pos,color,n){
  try{
   if(!C||!C.V||!pos)return;
   ensureGeo();
   const big=n>=12,c1=col3(color),E=elCol();
   const g=C.grp();g.position.copy(pos);

   const m=makeShader(`uniform vec3 uC;uniform float uA;void main(){
    gl_FragColor=vec4(mix(uC,vec3(1.),.62)*1.5,uA);
   }`,{uC:{value:c1},uA:{value:.92}},true);
   m._vfxOwned=1;
   const s=new THREE.Mesh(GEO.sph,m);s.scale.setScalar(.24);g.add(s);

   // Anneau de choc 3D incliné
   const mT=makeShader(`uniform vec3 uC;uniform float uA;void main(){
    gl_FragColor=vec4(mix(uC,vec3(1.),.45)*1.4,uA);
   }`,{uC:{value:c1},uA:{value:.9}},true);
   mT._vfxOwned=1;
   const tor=new THREE.Mesh(GEO.torus,mT);
   tor.rotation.set(Math.random()*1.4,Math.random()*1.4,0);
   tor.scale.setScalar(.32);g.add(tor);

   pulseLight(pos,color,big?3.6:2.2,big?12:8,big?300:210);
   if(big&&C.smoke){
    C.smoke(pos,3,E.s||'#3a2a24',1.1,.35);
   }
   C.tw(big?340:240,p=>{
    s.scale.setScalar(.24+p*(big?1.65:1.05));
    tor.scale.setScalar(.32+p*(big?2.1:1.35));
    const a=(1-p)*(1-p);
    m.uniforms.uA.value=a*.9;
    mT.uniforms.uA.value=a*.85;
   },C.easeOut).then(()=>cleanMesh(g));
  }catch(e){}
 }

 /* ============================================================================
    9. VIE AMBIANTE EN COMBAT : Auras des dragons, Boucliers 3D, Statuts & Météo
    ============================================================================ */
 function clearUnitFx(){
  unitFx.forEach(fx=>{
   if(fx.shield)cleanMesh(fx.shield);
   if(fx.ultRing)cleanMesh(fx.ultRing);
  });
  unitFx.clear();
 }

 function ensureUnitFx(u){
  let fx=unitFx.get(u.uid);
  if(!fx){fx={shield:null,ultRing:null};unitFx.set(u.uid,fx)}
  const alive=!u.dead&&u.m&&u.m.outer;

  // Bouclier énergétique 3D translucide quand u.sh > 0
  if(alive&&u.sh>0){
   if(!fx.shield){
    ensureGeo();
    const m=makeShader(`uniform float uT;void main(){
     float hex=.55+.45*sin(vU.x*36.+uT*2.)*sin(vU.y*24.-uT*1.5);
     float rim=pow(abs(vU.y-.5)*2.,1.2);
     gl_FragColor=vec4(vec3(.42,.86,1.)*1.25,clamp((.14+hex*.18+rim*.22),0.,.42));
    }`,{uT:{value:0}},true);
    m._vfxOwned=1;
    const mesh=new THREE.Mesh(GEO.sph,m);
    const r=1.18*(u.m.size||1)*(u.giant?1.75:1);
    mesh.scale.set(r,r*.92,r);
    mesh.position.set(0,r*.85,0);
    u.m.outer.add(mesh);
    fx.shield=mesh;
   }
  }else if(fx.shield){
   cleanMesh(fx.shield);fx.shield=null;
  }

  // Halo runique pulsant au sol quand l'Ultime est prête (u.en >= 100)
  if(alive&&u.en>=100){
   if(!fx.ultRing){
    ensureGeo();
    const E=elCol(u),c1=col3(E.a),c2=col3(E.b);
    const m=makeShader(`uniform vec3 uC1,uC2;uniform float uT;void main(){
     vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
     float ang=atan(q.y,q.x);
     float ring=smoothstep(.68,.84,r)*smoothstep(1.,.86,r);
     float rays=pow(max(0.,sin(ang*6.+uT*4.)),4.)*smoothstep(.45,.88,r);
     float pulse=.72+.28*sin(uT*5.5);
     gl_FragColor=vec4(mix(uC1,uC2,rays*.6+.2)*1.3,clamp((ring*.75+rays*.55)*pulse,0.,.85));
    }`,{uC1:{value:c1},uC2:{value:c2},uT:{value:0}},true);
    m._vfxOwned=1;
    const mesh=new THREE.Mesh(GEO.plane,m);
    mesh.rotation.x=-Math.PI/2;
    const sc=1.45*(u.m.size||1)*(u.giant?1.6:1);
    mesh.scale.setScalar(sc);
    mesh.position.set(0,.06,0);
    u.m.outer.add(mesh);
    fx.ultRing=mesh;
   }
  }else if(fx.ultRing){
   cleanMesh(fx.ultRing);fx.ultRing=null;
  }
  return fx;
 }

 const ENV_AMB={
  volcan:{c1:'#ff6a1a',c2:'#ffd166',up:1.9,g:-.4,sp:.9,sz:.15},
  glacier:{c1:'#d8f6ff',c2:'#8fe8ff',up:-.7,g:.25,sp:1.1,sz:.14},
  foret:{c1:'#b8ff6a',c2:'#ffe680',up:.75,g:-.15,sp:.8,sz:.14},
  plage:{c1:'#c8f4ff',c2:'#fff4d2',up:.55,g:-.1,sp:.9,sz:.13},
  nuit:{c1:'#b07cff',c2:'#7ce8ff',up:.85,g:-.2,sp:.75,sz:.15},
  cieux:{c1:'#fff2b2',c2:'#ffffff',up:1.1,g:-.25,sp:1.2,sz:.14},
  donjon:{c1:'#ff9b3d',c2:'#ffe2a8',up:1.2,g:-.2,sp:.65,sz:.13},
  caverne:{c1:'#ff8a2a',c2:'#ffd480',up:1.3,g:-.25,sp:.7,sz:.14},
 };

 function emitLivingWorld(t,dt){
  const G=C&&C.G;
  if(!C||!C.V||!G||G.over||!G.units||!G.units.length){
   if(lastBattle){clearUnitFx();lastBattle=null}
   return;
  }
  if(G!==lastBattle){clearUnitFx();lastBattle=G}

  // Mettre à jour les shaders 3D des boucliers et halos ultime à 60 FPS
  for(let i=0;i<G.units.length;i++){
   const u=G.units[i];
   const fx=ensureUnitFx(u);
   if(fx.shield)fx.shield.material.uniforms.uT.value=t;
   if(fx.ultRing){
    fx.ultRing.material.uniforms.uT.value=t;
    fx.ultRing.rotation.z=t*.9;
   }
  }

  // 1. Auras élémentaires subtiles & braises/gouttes sur les dragons vivants (toutes les 0.28s)
  accAura+=dt;
  if(accAura>=.28){
   accAura=0;
   const alive=G.units.filter(u=>!u.dead&&u.m&&u.m.outer);
   if(alive.length){
    const u=alive[Math.floor(Math.random()*alive.length)];
    const E=elCol(u),p=C.upos(u);
    const isUlt=u.en>=100;
    const ox=(Math.random()-.5)*1.2,oz=(Math.random()-.5)*1.2;
    C.pfx(V3().set(p.x+ox,.4+Math.random()*.9,p.z+oz),{
     n:isUlt?3:1,col:E.a,col2:E.b,sp:isUlt?1.6:.7,up:isUlt?2.8:1.5,g:-.6,drag:1.4,life:isUlt?850:950,size:isUlt?.16:.11
    });
    // Si le dragon de feu ou d'ombre respire, une petite étincelle/brume sort de sa gueule
    if((u.tpl.el==='feu'||u.tpl.el==='eau')&&Math.random()<.45&&C.mouthP){
     const mp=C.mouthP(u);
     C.pfx(mp,{n:1,col:E.b,col2:E.a,sp:.9,up:.7,g:u.tpl.el==='eau'?1.8:-.5,drag:1.8,life:680,size:.10});
    }
   }
  }

  // 2. Particules de statuts actifs (BRÛL, POISON, RÉGÉN, ÉTOURDI) toutes les 0.36s
  accStat+=dt;
  if(accStat>=.36){
   accStat=0;
   for(let i=0;i<G.units.length;i++){
    const u=G.units[i];
    if(u.dead||!u.m||!u.eff||!u.eff.length)continue;
    const p=C.upos(u);
    for(let j=0;j<u.eff.length;j++){
     const k=u.eff[j].k;
     if(k==='burn'){
      C.pfx(V3().set(p.x+(Math.random()-.5)*.9,1.0,p.z+(Math.random()-.5)*.9),{n:2,col:'#ff5a14',col2:'#ffd166',sp:1.1,up:2.6,g:-.8,drag:1.2,life:620,size:.15});
     }else if(k==='poison'){
      C.pfx(V3().set(p.x+(Math.random()-.5)*.9,.8,p.z+(Math.random()-.5)*.9),{n:2,col:'#68e84a',col2:'#a855f7',sp:.9,up:2.0,g:-.5,drag:1.4,life:680,size:.14});
     }else if(k==='regen'){
      C.pfx(V3().set(p.x+(Math.random()-.5)*1.1,.5,p.z+(Math.random()-.5)*1.1),{n:2,col:'#6cf2a0',col2:'#eaffd0',sp:.8,up:2.4,g:-.4,drag:1.3,life:720,size:.13});
     }else if(k==='stun'){
      const a=t*4.5+i;
      const h=2.3*(u.m.size||1);
      C.pfx(V3().set(p.x+Math.cos(a)*.55,h,p.z+Math.sin(a)*.55),{n:1,col:'#ffe46b',col2:'#ffffff',sp:.4,up:.5,g:0,drag:2.0,life:380,size:.16});
     }
    }
   }
  }

  // 3. Météo / particules atmosphériques vivantes de l'arène (toutes les 0.22s)
  accEnv+=dt;
  if(accEnv>=.22){
   accEnv=0;
   const en=(C.T3&&C.T3.envName||'volcan').split('#')[0];
   const cfg=ENV_AMB[en]||ENV_AMB.volcan;
   const x=(Math.random()-.5)*22,z=(Math.random()-.5)*14;
   const y=cfg.up<0?(4.5+Math.random()*3.5):(.3+Math.random()*2.5);
   C.pfx(V3().set(x,y,z),{
    n:2,col:cfg.c1,col2:cfg.c2,sp:cfg.sp,up:cfg.up,g:cfg.g,drag:1.1,life:1500,size:cfg.sz
   });
  }
 }

 function startLoop(){
  if(rafStarted)return;
  rafStarted=true;
  const loop=ts=>{
   requestAnimationFrame(loop);
   if(!lastTs){lastTs=ts;return}
   const dt=Math.min(.1,(ts-lastTs)/1000);
   lastTs=ts;
   try{emitLivingWorld(ts/1000,dt)}catch(e){}
  };
  requestAnimationFrame(loop);
 }

 window.Vfx={
  init(ctx){C=ctx;ensureGeo();patchPt();startLoop()},
  patchPt,slash,beam,bolt,ring,breath,charge,impact
 };
})();
