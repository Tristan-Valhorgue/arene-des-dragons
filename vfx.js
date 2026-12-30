/* Effets visuels 3D, particules réalistes & signatures uniques par élément (Arène des Dragons — Three.js r128).
   Fichier 100 % autonome, chargé par <script src="vfx.js"> : sans lui, le jeu garde exactement ses effets d'origine.
   - Particules GPU réalistes (PT.a braises/étincelles blackbody + halo anamorphique ; PT.b fumée/brume FBM éclairée en 3D).
   - Design 3D UNIQUE par élément pour chaque attaque (Feu, Eau, Nature, Lumière, Ombre) :
     * Feu     : flammes FBM blackbody, fissures de lave, panaches de cendres et cyclone ardent.
     * Eau     : caustiques liquides, éclats de glace 3D (GEO.shard), ondes concentriques et tourbillon hydro.
     * Nature  : mandala floral, ronces/épines 3D jaillissantes, spores dorées et lianes lumineuses.
     * Lumière : rayons prismatiques solaires, anneaux angéliques concentriques et faisceaux célestes verticaux.
     * Ombre   : failles dimensionnelles à cœur noir/éclipse, tentacules spectraux et vortex abyssal.
   - Vie ambiante en combat : bouclier hexagonal 3D, halo d'ultime prête, auras élémentaires, statuts et météo par arène. */
(()=>{
 'use strict';
 let C=null;
 const GEO={};
 const V3=()=>new THREE.Vector3();

 let fxLight=null,fxLightT=0;
 const unitFx=new Map();
 let lastBattle=null;
 let rafStarted=false,lastTs=0,accAura=0,accEnv=0,accStat=0,accNenSmoke=0;

 // Bruit procédural 2D léger (2 octaves) partagé dans les fragment shaders GLSL
 const GLSL_NOISE=`
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float vnoise(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
  }
  float fbm(vec2 p){return vnoise(p)*.65+vnoise(p*2.13+vec2(5.2,1.3))*.35;}
 `;

 function ensureGeo(){
  if(GEO.ok||!window.THREE)return;
  // 1. Arc de griffe courbé en croissant (effilé)
  const segs=22,pos=[],uv=[],idx=[];
  for(let i=0;i<=segs;i++){
   const t=i/segs,ang=(t-.5)*2.32,w=Math.sin(t*Math.PI)*.32;
   const rIn=.80-w*.55,rOut=.80+w*.95;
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

  // 2. Ruban hélicoïdal (rayons & vortex)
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

  // 3. Éclat/cristal/épine 3D (pyramide effilée pour Eau/Glace, Nature/Ronces, Ombre)
  GEO.shard=new THREE.ConeGeometry(.14,1.05,5);
  GEO.shard.translate(0,.52,0);

  // 4. Vague déferlante 3D sculptée (profil en rouleau courbé avec crête qui s'enroule vers l'avant !)
  const wx=14,wz=22,wPos=[],wUv=[],wIdx=[];
  for(let iz=0;iz<=wz;iz++){
   const vz=iz/wz,z=(vz-.5)*14.0;
   const envZ=Math.sin(vz*Math.PI); // effilé sur les bords gauche/droite
   for(let ix=0;ix<=wx;ix++){
    const vx=ix/wx; // 0 = base arrière, 0.72 = crête haute, 1.0 = lèvre qui s'enroule vers l'avant
    const h=Math.sin(Math.min(1,vx*1.12)*Math.PI)*2.15*(.45+.55*envZ);
    const curl=vx>.55?Math.pow((vx-.55)/.45,1.6)*1.25:0;
    const x=(vx-.45)*2.4+curl;
    const y=Math.max(0,h-(vx>.78?Math.pow((vx-.78)/.22,1.5)*.65:0));
    const ripple=Math.sin(vz*18.+vx*5.)*.12*envZ;
    wPos.push(x+ripple,y,z);
    wUv.push(vx,vz);
    if(iz<wz&&ix<wx){
     const a=iz*(wx+1)+ix,b=a+1,c=a+(wx+1),d=c+1;
     wIdx.push(a,c,b, b,c,d);
    }
   }
  }
  const gw=new THREE.BufferGeometry();
  gw.setAttribute('position',new THREE.Float32BufferAttribute(wPos,3));
  gw.setAttribute('uv',new THREE.Float32BufferAttribute(wUv,2));
  gw.setIndex(wIdx);
  gw.computeVertexNormals();
  GEO.wave=gw;

  GEO.cyl=new THREE.CylinderGeometry(1,1,1,12,1,true);
  GEO.cone=new THREE.CylinderGeometry(.13,1.0,1,16,1,true);
  GEO.plane=new THREE.PlaneGeometry(2,2);
  GEO.sph=new THREE.SphereGeometry(1,16,12);
  GEO.torus=new THREE.TorusGeometry(1,.075,8,28);
  GEO.ok=true;
 }

 const col3=c=>new THREE.Color(c||'#ffd166');
 const elOf=u=>{const x=u||(C&&C.FXU);return(x&&x.tpl&&x.tpl.el)||'feu'};
 const elCol=u=>{
  const el=elOf(u),E=C&&C.EFX&&C.EFX[el];
  return E||{a:'#ff7a1a',b:'#ffe08a',s:'#3a2a24'};
 };

 function makeShader(fs,u,doubleSide,normalBlend){
  return new THREE.ShaderMaterial({
   uniforms:u,
   vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'precision mediump float;varying vec2 vU;'+fs,
   transparent:true,depthWrite:false,
   blending:normalBlend?THREE.NormalBlending:THREE.AdditiveBlending,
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
   if(!fxLight)fxLight=new THREE.PointLight('#ffffff',0,12);
   if(!fxLight.parent)(C.T3.fx||C.T3.scene).add(fxLight);   /* rangée avec les effets : elle part avec eux quand on quitte un combat en plein coup */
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

 /* ============================================================================
    1. PARTICULES GPU RÉALISTES (PT.a blackbody + flare ; PT.b nuage FBM 3D)
    ============================================================================ */
 function patchPt(){
  try{
   const PT=C.PT;if(!PT||!PT.on)return;
   if(PT.a&&PT.a.material&&!PT.a.material._vfxPatched2){
    PT.a.material.fragmentShader=`precision mediump float;varying vec4 vC;
     void main(){
      vec2 q=gl_PointCoord-.5;float d=length(q)*2.;if(d>1.)discard;
      float ang=atan(q.y,q.x);
      // Cœur incandescent blackbody + micro-flamme organique + flare anamorphique
      float wisp=.90+.10*sin(ang*3.+d*5.);
      float r=d/wisp;
      float core=pow(max(0.,1.-r),1.85);
      float hot=pow(max(0.,1.-d),4.8);
      float flareH=exp(-abs(q.y)*18.)*exp(-abs(q.x)*2.4);
      float flareV=exp(-abs(q.x)*18.)*exp(-abs(q.y)*3.6);
      float a=clamp(core+flareH*.42*(1.-d)+flareV*.24*(1.-d),0.,1.);
      vec3 rim=vC.rgb*.78;
      vec3 mid=vC.rgb*1.25;
      vec3 c=mix(rim,mid,(1.-smoothstep(.3,1.,d)));
      c=mix(c,vec3(1.,0.98,0.92),hot*.85+flareH*.22);
      float k=a*vC.a;
      gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(.4545))*k*1.12,k*.72);
     }`;
    PT.a.material.needsUpdate=true;PT.a.material._vfxPatched2=1;
   }
   if(PT.b&&PT.b.material&&!PT.b.material._vfxPatched2){
    PT.b.material.fragmentShader=`precision mediump float;varying vec4 vC;
     ${GLSL_NOISE}
     void main(){
      vec2 q=gl_PointCoord-.5;float d=length(q)*2.;if(d>1.)discard;
      float n=fbm(gl_PointCoord*4.2+vec2(vC.r*7.1,vC.b*5.3));
      float billow=(1.-smoothstep(.14,1.,d+(n-.5)*.42));
      // Éclairage volumétrique simulé (haut-gauche clair, bas-droite ombré)
      float shade=.72+.34*clamp(-q.x*.9-q.y*1.1+.35,0.,1.)+(n-.5)*.28;
      vec3 c=vC.rgb*shade;
      gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(.4545)),billow*vC.a*.92);
     }`;
    PT.b.material.needsUpdate=true;PT.b.material._vfxPatched2=1;
   }
  }catch(e){}
 }

 /* ============================================================================
    2. GRIFFES & ENTAILLES UNIQUES PAR ÉLÉMENT (slash)
    ============================================================================ */
 function slash(t,color='#fff'){
  try{
   if(!C||!C.V||!t||!t.m)return false;
   ensureGeo();
   const el=elOf(),p=C.wp(t,1.2),E=elCol(),c1=col3(color),c2=col3(E.a);
   const g=C.grp();g.position.copy(p);g.position.z+=.36;
   const mats=[];
   const isShadow=el==='ombre',isLight=el==='lumiere',isWater=el==='eau',isNat=el==='nature';

   // 3 arcs de griffe stylisés selon l'élément
   for(let i=0;i<3;i++){
    const fs=isShadow
     ?`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uP;void main(){
       float edge=sin(vU.y*3.14159);float tip=sin(vU.x*3.14159);
       float n=fbm(vec2(vU.x*8.-uP*6.,vU.y*4.));
       float rim=smoothstep(.15,.48,edge)*(1.-smoothstep(.55,.92,edge));
       float core=smoothstep(.45,.88,edge)*tip;
       vec3 c=mix(uC2*1.6,vec3(.04,.01,.08),core*.88)+uC1*rim*n;
       float a=clamp((edge*tip*.95)*(0.5+n*.6),0.,1.)*(1.-uP*uP);
       gl_FragColor=vec4(c,a);
      }`
     :`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uP;void main(){
       float edge=sin(vU.y*3.14159);float tip=sin(vU.x*3.14159);
       float n=fbm(vec2(vU.x*10.-uP*12.,vU.y*3.5));
       float sweep=smoothstep(uP-.42,uP+.06,vU.x)*(1.-smoothstep(uP+.10,uP+.62,vU.x));
       float core=pow(edge,2.8)*tip;
       vec3 c=mix(uC2,uC1,edge*(.65+.35*n))+vec3(1.)*core*.88;
       float a=clamp((edge*tip*.9+core)*(0.38+sweep*1.25)*(.78+.32*n),0.,1.)*(1.-uP*uP);
       gl_FragColor=vec4(c*1.45,a);
      }`;
    const m=makeShader(fs,{uC1:{value:c1},uC2:{value:c2},uP:{value:0}},true,isShadow);
    m._vfxOwned=1;mats.push(m);
    const mesh=new THREE.Mesh(GEO.slash,m);
    mesh.position.set((i-1)*.28,(1-i)*.13,i*.05);
    mesh.rotation.set(.16*(i-1),.20*(i-1),(isLight?0.78:0.52)+(i-1)*.22);
    mesh.scale.setScalar(1.04+i*.10);
    g.add(mesh);
   }

   // Signature élémentaire additionnelle sur l'entaille !
   let extra=null,mExtra=null;
   if(isWater||isNat){
    // Éclats de glace 3D (Eau) ou épines 3D (Nature) qui jaillissent à l'impact
    extra=C.grp();g.add(extra);
    mExtra=makeShader('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.),.4)*1.35,uA);}',{uC:{value:c2},uA:{value:1}},true);
    mExtra._vfxOwned=1;
    for(let k=0;k<5;k++){
     const sh=new THREE.Mesh(GEO.shard,mExtra);
     const a=(k/5)*Math.PI*2+.4;
     sh.rotation.set(Math.cos(a)*1.1,a,Math.sin(a)*1.1);
     sh.scale.setScalar(.55+Math.random()*.35);
     extra.add(sh);
    }
   }else{
    // Éclat central en croix solaire (Lumière) / étoile d'impact (Feu/Ombre)
    mExtra=makeShader(`uniform vec3 uC;uniform float uA;void main(){
     vec2 q=vU-.5;float d=length(q)*2.;if(d>1.)discard;
     float s=exp(-abs(q.x)*18.)*exp(-abs(q.y)*2.8)+exp(-abs(q.y)*18.)*exp(-abs(q.x)*2.8);
     float ring=smoothstep(.65,.82,d)*(1.-smoothstep(.85,1.,d))*.65;
     float a=clamp(pow(1.-d,2.4)+s*${isLight?'1.25':'0.82'}+ring,0.,1.)*uA;
     gl_FragColor=vec4(mix(uC,vec3(1.),.7)*1.55,a);
    }`,{uC:{value:c1},uA:{value:1}},true);
    mExtra._vfxOwned=1;
    extra=new THREE.Mesh(GEO.plane,mExtra);
    extra.scale.setScalar(isLight?1.35:.95);
    g.add(extra);
   }

   pulseLight(p,E.a,3.2,9,240);
   C.pfx(p,{n:24,col:E.b,col2:color,sp:8.8,up:2.1,g:isWater?14:isNat?6:13,drag:1.05,life:480,size:.19,bn:1});
   if(el==='feu'||isShadow)C.smoke(p,2,E.s||'#2a1a20',.85,.35);

   C.tw(340,q=>{
    for(let i=0;i<3;i++){
     const lag=Math.max(0,Math.min(1,q*1.18-i*.09));
     mats[i].uniforms.uP.value=lag;
     g.children[i].rotation.z=(isLight?.78:.52)+(i-1)*.22+lag*.62;
    }
    if(mExtra)mExtra.uniforms.uA.value=Math.sin(q*Math.PI);
    if(extra){
     if(isWater||isNat)extra.scale.setScalar(.5+q*1.25);
     else extra.scale.setScalar((isLight?1.0:.65)+q*1.05);
    }
   },C.easeOut).then(()=>cleanMesh(g));
   return true;
  }catch(e){return false}
 }

 /* ============================================================================
    3. RAYONS UNIQUES PAR ÉLÉMENT (beam)
    ============================================================================ */
 function beam(a,b,color,w=.14,dur=380){
  try{
   if(!C||!C.V||!a||!b)return null;
   ensureGeo();
   const el=elOf(),len=Math.max(.1,a.distanceTo(b)),c1=col3(color),E=elCol(),c2=col3(E.b);
   const g=C.grp();g.position.copy(a).lerp(b,.5);g.lookAt(b);g.rotateX(Math.PI/2);
   const isShadow=el==='ombre',isLight=el==='lumiere',isWater=el==='eau';

   // Gaine plasma turbulente (FBM feu / caustiques eau / vide ombre / prisme lumière)
   const mOut=makeShader(`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*6.,vU.y*12.-uT*16.));
    float streak=.45+.55*sin(vU.y*20.-uT*28.+n*3.5);
    float edge=sin(vU.x*3.14159);
    vec3 c=mix(uC1,uC2,streak*.65)*${isShadow?'1.25':'1.48'};
    gl_FragColor=vec4(c,clamp(streak*edge*uA*(.7+.3*n),0.,1.));
   }`,{uC1:{value:c1},uC2:{value:c2},uT:{value:0},uA:{value:1}},true);
   mOut._vfxOwned=1;
   const outCyl=new THREE.Mesh(GEO.cyl,mOut);outCyl.scale.set(w*1.9,len,w*1.9);g.add(outCyl);

   // Cœur : noir abyssal pour Ombre, blanc incandescent pour les autres !
   const mCore=makeShader(isShadow
    ?'uniform float uA;void main(){gl_FragColor=vec4(.05,.01,.10,uA*.95);}'
    :'uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.),.88)*1.7,uA);}',
    isShadow?{uA:{value:1}}:{uC:{value:c1},uA:{value:1}},true,isShadow);
   mCore._vfxOwned=1;
   const coreCyl=new THREE.Mesh(GEO.cyl,mCore);coreCyl.scale.set(w*.66,len,w*.66);g.add(coreCyl);

   // Spirale énergétique (Double hélice sur Nature/Ombre/Feu, anneaux sacrés sur Lumière !)
   const mHel=makeShader(`uniform vec3 uC;uniform float uT,uA;void main(){
    float s=sin(vU.x*3.14159)*sin(vU.y*3.14159);
    float pulse=.65+.35*sin(vU.x*26.-uT*32.);
    gl_FragColor=vec4(mix(uC,vec3(1.),.48)*1.55,s*pulse*uA);
   }`,{uC:{value:c2},uT:{value:0},uA:{value:1}},true);
   mHel._vfxOwned=1;
   const hel1=new THREE.Mesh(GEO.helix,mHel);hel1.scale.set(w*2.6,len,w*2.6);g.add(hel1);

   const halos=[];
   if(isLight||isWater){
    for(let k=0;k<3;k++){
     const hr=new THREE.Mesh(GEO.torus,mHel);
     hr.rotation.x=Math.PI/2;
     hr.position.set(0,(k-1)*len*.28,0);
     hr.scale.setScalar(w*(3.0+k*.5));
     g.add(hr);halos.push(hr);
    }
   }

   // Sphères d'impact et de bouche
   const mHit=makeShader(`uniform vec3 uC;uniform float uA;void main(){
    float d=length(vU-.5)*2.;if(d>1.)discard;
    float a=pow(1.-d,2.0)*uA;
    gl_FragColor=vec4(mix(uC,vec3(1.),pow(1.-d,2.8))*1.65,a);
   }`,{uC:{value:c1},uA:{value:1}},true);
   mHit._vfxOwned=1;
   const hitS=new THREE.Mesh(GEO.sph,mHit);hitS.position.set(0,len*.5,0);hitS.scale.setScalar(w*2.9);g.add(hitS);
   const muzS=new THREE.Mesh(GEO.sph,mHit);muzS.position.set(0,-len*.5,0);muzS.scale.setScalar(w*1.7);g.add(muzS);

   pulseLight(b,color,4.0,13,dur);
   C.pfx(b,{n:26,col:'#ffffff',col2:color,sp:9.6,up:2.6,g:12,drag:1.0,life:480,size:.20,bn:1});
   ring(b,color,5.4,Math.min(540,dur+160));

   return C.tw(dur,p=>{
    const k=Math.sin(p*Math.PI);
    mOut.uniforms.uT.value=p;mOut.uniforms.uA.value=k*.95;
    mCore.uniforms.uA.value=k;mHit.uniforms.uA.value=k;
    mHel.uniforms.uT.value=p;mHel.uniforms.uA.value=k*.92;
    hel1.rotation.y=p*15;
    for(let i=0;i<halos.length;i++)halos[i].scale.setScalar(w*(2.2+k*(1.6+i*.4)));
    outCyl.scale.set(w*(1.15+k*1.28),len,w*(1.15+k*1.28));
    coreCyl.scale.set(w*(.36+k*.54),len,w*(.36+k*.54));
    hitS.scale.setScalar(w*(1.6+k*2.7));
    muzS.scale.setScalar(w*(1.0+k*1.5));
   },C.lin).then(()=>cleanMesh(g));
  }catch(e){return null}
 }

 /* ============================================================================
    4. ÉCLAIRS RAMIFIÉS + RÉPLIQUE + COLONNE CÉLESTE / OMBRE (bolt)
    ============================================================================ */
 function spawnBoltOnce(a,b,color,w,dur,isAfter){
  ensureGeo();
  const el=elOf(),g=C.grp(),c1=col3(color),isShadow=el==='ombre';
  const addSeg=(p,q,rad,m)=>{
   const d=p.distanceTo(q);if(d<.01)return;
   const s=new THREE.Mesh(GEO.cyl,m);
   s.position.copy(p).lerp(q,.5);s.lookAt(q);s.rotateX(Math.PI/2);
   s.scale.set(rad,d,rad);g.add(s);
  };
  const mCore=makeShader(isShadow
   ?'uniform float uA;void main(){gl_FragColor=vec4(.06,.02,.12,uA);}'
   :'uniform float uA;void main(){gl_FragColor=vec4(1.,1.,.96,uA);}',{uA:{value:1}},true,isShadow);
  const mGlow=makeShader('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC*1.55,uA*.75);}',{uC:{value:c1},uA:{value:1}},true);
  mCore._vfxOwned=mGlow._vfxOwned=1;
  const n=isAfter?8:11,pts=[a.clone()];
  for(let i=1;i<n;i++){
   const t=i/n,amp=Math.sin(t*Math.PI)*(isAfter?.45:.75);
   pts.push(a.clone().lerp(b,t).add(V3().set((Math.random()-.5)*amp,(Math.random()-.5)*amp,(Math.random()-.5)*amp)));
  }
  pts.push(b.clone());
  for(let i=0;i<n;i++){
   addSeg(pts[i],pts[i+1],w*.50,mCore);
   addSeg(pts[i],pts[i+1],w*1.60,mGlow);
   if(!isAfter&&i>=2&&i<=n-3&&Math.random()<.75){
    const mid=pts[i].clone().lerp(pts[i+1],.5);
    const dir=b.clone().sub(a).normalize().add(V3().set((Math.random()-.5)*1.7,(Math.random()-.5)*1.3,(Math.random()-.5)*1.7)).normalize();
    const f1=mid.clone().addScaledVector(dir,.72+Math.random()*.55);
    const f2=f1.clone().addScaledVector(dir.add(V3().set((Math.random()-.5)*.9,(Math.random()-.5)*.9,(Math.random()-.5)*.9)).normalize(),.55+Math.random()*.45);
    addSeg(mid,f1,w*.32,mCore);addSeg(mid,f1,w*1.08,mGlow);
    addSeg(f1,f2,w*.20,mCore);addSeg(f1,f2,w*.72,mGlow);
   }
  }
  C.tw(dur,p=>{
   const flick=p<.5?(.65+.35*Math.sin(p*115)):1;
   const a0=(1-p*p)*flick;
   mCore.uniforms.uA.value=a0;mGlow.uniforms.uA.value=a0;
  },C.easeIn).then(()=>cleanMesh(g));
 }

 function bolt(a,b,color='#fff27a',w=.09){
  try{
   if(!C||!C.V||!a||!b)return false;
   spawnBoltOnce(a,b,color,w,310,false);
   setTimeout(()=>{if(C&&C.V)spawnBoltOnce(a,b,color,w*.68,210,true)},85);
   pulseLight(b,color,4.2,13,260);
   C.pfx(b,{n:24,col:'#ffffff',col2:color,sp:9.4,up:2.6,g:13,drag:.9,life:440,size:.19,bn:1});
   ring(b,color,3.8,360);
   return true;
  }catch(e){return false}
 }

 let waveSeq=0,ringSeq=0;

 /* ============================================================================
    5b. VAGUES 3D VARIÉES (remplace le cylindre bleu unique de wave / aoeWave)
        4 designs distincts qui alternent + s'adaptent à l'élément :
        0 : Tsunami en rouleau sculpté (crête déferlante FBM + écume + caustiques)
        1 : Double déferlante croisée en V + geyser central à la collision
        2 : Maelström tourbillonnant géant (vortex 3D + éclats de glace/écume)
        3 : Cascade de 5 geysers haute pression en ligne vers les ennemis
    ============================================================================ */
 function wave(u,s,cols,big,onHit){
  try{
   if(!C||!C.V||!u||!u.m)return null;
   ensureGeo();
   const el=elOf(u),E=elCol(u);
   const c1=col3((cols&&cols[0])||E.a),c2=col3((cols&&cols[1])||E.b||'#e8fbff');
   const variant=(waveSeq++)%4;
   const dur=big?1120:960;
   const g=C.grp();
   const dir=-s; // sens de propagation (de l'équipe u vers les ennemis)

   const mkWaveMat=()=>makeShader(`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*5.5-uT*4.2,vU.y*9.+uT*1.6));
    float caust=pow(max(0.,sin(vU.x*16.-uT*10.+n*5.)),3.)*.52;
    float foam=smoothstep(.68,.95,vU.x+n*.16);
    float edge=sin(vU.y*3.14159);
    vec3 deep=uC1*.42;
    vec3 mid=uC1*1.05+uC2*caust*.65;
    vec3 body=mix(deep,mid,smoothstep(.05,.72,vU.x)+n*.25);
    vec3 c=mix(body,vec3(.95,.99,1.),foam*.92);
    float a=clamp((.76+foam*.22)*smoothstep(0.,.14,edge)*uA,0.,1.);
    gl_FragColor=vec4(c,a);
   }`,{uC1:{value:c1},uC2:{value:c2},uT:{value:0},uA:{value:1}},true,true);

   let hitDone=false;
   const fireHit=()=>{if(!hitDone){hitDone=true;onHit&&onHit()}};

   if(variant===0){
    // 0 : Tsunami en rouleau courbé 3D (double rouleau sur Ultime)
    const m1=mkWaveMat();m1._vfxOwned=1;
    const w1=new THREE.Mesh(GEO.wave,m1);
    w1.scale.set(dir*(big?1.45:1.1),big?1.35:1.0,big?1.12:.95);
    g.add(w1);
    let w2=null,m2=null;
    if(big){
     m2=mkWaveMat();m2._vfxOwned=1;
     w2=new THREE.Mesh(GEO.wave,m2);
     w2.scale.set(dir*1.05,.88,.95);
     g.add(w2);
    }
    return C.tw(dur,p=>{
     const x1=s*2.2+dir*14.5*p;
     const y1=-.35+Math.sin(Math.min(1,p*1.15)*Math.PI)*.45;
     w1.position.set(x1,y1,0);
     m1.uniforms.uT.value=p*3.2;
     m1.uniforms.uA.value=Math.sin(Math.min(1,p*1.08)*Math.PI);
     if(w2){
      const q=Math.max(0,p-.18);
      w2.position.set(s*2.2+dir*14.5*q,-.25+Math.sin(Math.min(1,q*1.2)*Math.PI)*.35,0);
      m2.uniforms.uT.value=q*3.2+1.2;
      m2.uniforms.uA.value=Math.sin(Math.min(1,q*1.15)*Math.PI)*.85;
     }
     if(Math.random()<.7){
      C.pfx(V3().set(x1+dir*.9,big?2.1:1.5,(Math.random()-.5)*11),{n:3,col:(cols&&cols[1])||'#e8fbff',col2:(cols&&cols[0])||E.a,sp:3.6,up:2.6,g:10,drag:1.1,life:520,size:.19,bn:1});
     }
     if(p>.40)fireHit();
    },C.lin).then(()=>cleanMesh(g));
   }

   if(variant===1){
    // 1 : Double déferlante croisée en V + geyser central à la collision
    const mA=mkWaveMat(),mB=mkWaveMat();mA._vfxOwned=mB._vfxOwned=1;
    const wA=new THREE.Mesh(GEO.wave,mA),wB=new THREE.Mesh(GEO.wave,mB);
    wA.scale.set(dir*(big?1.15:.95),big?1.15:.90,.62);wA.rotation.y=dir*.48;
    wB.scale.set(dir*(big?1.15:.95),big?1.15:.90,.62);wB.rotation.y=-dir*.48;
    g.add(wA,wB);
    let burst=false;
    return C.tw(dur,p=>{
     const x=s*2.0+dir*13.5*p;
     const zOff=(1-Math.min(1,p*1.55))*4.4;
     wA.position.set(x,0,-zOff);wB.position.set(x,0,zOff);
     const a=Math.sin(Math.min(1,p*1.08)*Math.PI);
     mA.uniforms.uT.value=p*3.5;mA.uniforms.uA.value=a;
     mB.uniforms.uT.value=p*3.5+1.7;mB.uniforms.uA.value=a;
     if(Math.random()<.65){
      C.pfx(V3().set(x,1.4,(Math.random()<.5?-1:1)*zOff),{n:3,col:(cols&&cols[1])||'#e8fbff',col2:(cols&&cols[0])||E.a,sp:4.2,up:3.2,g:11,drag:1.0,life:520,size:.18,bn:1});
     }
     if(p>.42&&!burst){
      burst=true;fireHit();
      const mid=V3().set(x,.2,0);
      ring(mid,(cols&&cols[0])||E.a,big?8:5.5,580);
      C.pfx(mid,{n:28,col:'#ffffff',col2:(cols&&cols[0])||E.a,sp:6.2,up:7.5,g:12,drag:.9,life:680,size:.22,bn:1});
     }
    },C.lin).then(()=>cleanMesh(g));
   }

   if(variant===2){
    // 2 : Maelström tourbillonnant géant (vortex 3D + éclats)
    const mV=makeShader(`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
     float n=fbm(vec2(vU.x*8.+uT*5.,vU.y*5.-uT*4.));
     float bands=.45+.55*sin(vU.x*18.84+vU.y*12.-uT*16.+n*3.);
     float fade=smoothstep(0.,.18,vU.y)*(1.-smoothstep(.15,1.,vU.y));
     vec3 c=mix(uC1,uC2,bands*.65+vU.y*.3);
     gl_FragColor=vec4(c*1.35,clamp(fade*(.5+.5*bands)*uA,0.,1.));
    }`,{uC1:{value:c1},uC2:{value:c2},uT:{value:0},uA:{value:1}},true);
    mV._vfxOwned=1;
    const funnel=new THREE.Mesh(GEO.cone,mV);
    funnel.scale.set(big?2.4:1.8,big?5.2:4.0,big?2.4:1.8);
    funnel.rotation.x=Math.PI;funnel.position.y=big?2.6:2.0;
    g.add(funnel);
    const mH=makeShader('uniform vec3 uC;uniform float uA;void main(){float s=sin(vU.x*3.14159)*sin(vU.y*3.14159);gl_FragColor=vec4(mix(uC,vec3(1.),.55)*1.5,s*uA);}',{uC:{value:c2},uA:{value:1}},true);
    mH._vfxOwned=1;
    const hel=new THREE.Mesh(GEO.helix,mH);
    hel.scale.set(big?2.7:2.0,big?4.8:3.6,big?2.7:2.0);hel.position.y=big?2.4:1.8;
    g.add(hel);
    return C.tw(dur,p=>{
     const x=s*1.8+dir*11.5*p,z=Math.sin(p*Math.PI*2)*1.6;
     g.position.set(x,0,z);
     funnel.rotation.y=p*14;hel.rotation.y=-p*18;
     const a=Math.sin(Math.min(1,p*1.08)*Math.PI);
     mV.uniforms.uT.value=p*3.5;mV.uniforms.uA.value=a*.85;mH.uniforms.uA.value=a*.9;
     if(Math.random()<.7){
      const ang=Math.random()*6.28;
      C.pfx(V3().set(x+Math.cos(ang)*1.8,.4+Math.random()*2.5,z+Math.sin(ang)*1.8),{n:2,col:(cols&&cols[1])||'#e8fbff',col2:(cols&&cols[0])||E.a,sp:4.5,up:3.8,g:7,drag:1.0,life:520,size:.19});
     }
     if(p>.42){
      if(!hitDone)ring(V3().set(x,.1,z),(cols&&cols[0])||E.a,big?7:5,540);
      fireHit();
     }
    },C.lin).then(()=>cleanMesh(g));
   }

   // 3 : Cascade de 5 geysers haute pression en ligne vers les ennemis
   const mG=makeShader(`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*6.,vU.y*8.-uT*10.));
    float streak=.5+.5*sin(vU.x*18.+n*4.);
    float fade=smoothstep(0.,.12,vU.y)*(1.-smoothstep(.22,1.,vU.y));
    gl_FragColor=vec4(mix(uC1,mix(uC2,vec3(1.),.6),streak*.65+vU.y*.3)*1.4,fade*uA);
   }`,{uC1:{value:c1},uC2:{value:c2},uT:{value:0},uA:{value:1}},true);
   mG._vfxOwned=1;
   const geysers=[];
   for(let i=0;i<5;i++){
    const col=new THREE.Mesh(GEO.cyl,mG);
    const gx=s*1.2+dir*(2.0+i*2.1),gz=(i%2?1:-1)*(i===2?0:1.6);
    col.position.set(gx,0,gz);col.scale.set(.1,.1,.1);col.visible=false;
    g.add(col);geysers.push({m:col,gx,gz,t0:i*.12,ringed:false});
   }
   return C.tw(dur,p=>{
    mG.uniforms.uT.value=p*3.5;
    for(let i=0;i<geysers.length;i++){
     const gy=geysers[i],q=(p-gy.t0)/.52;
     if(q>0&&q<1){
      gy.m.visible=true;
      const k=Math.sin(q*Math.PI);
      const h=(big?5.6:4.2)*k,r=(big?1.15:.85)*(.55+k*.55);
      gy.m.scale.set(r,Math.max(.1,h),r);
      gy.m.position.y=h*.5;
      if(!gy.ringed){
       gy.ringed=true;
       ring(V3().set(gy.gx,.1,gy.gz),(cols&&cols[0])||E.a,big?4.2:3.2,440);
       C.pfx(V3().set(gy.gx,.4,gy.gz),{n:14,col:'#ffffff',col2:(cols&&cols[0])||E.a,sp:4.2,up:7.2,g:13,drag:.95,life:620,size:.20,bn:1});
      }
     }else gy.m.visible=false;
    }
    if(p>.44)fireHit();
   },C.lin).then(()=>cleanMesh(g));
  }catch(e){return null}
 }

 /* ============================================================================
    5. ONDES DE CHOC UNIQUES PAR ÉLÉMENT + VARIANTES (ring)
       - Feu : fissures de lave FBM
       - Eau : ondes liquides concentriques + caustiques
       - Nature : mandala floral 6 pétales + épines 3D
       - Lumière : étoile solaire à 8 branches + rayon céleste
       - Ombre : portail éclipse noir/violet
    ============================================================================ */
 function ring(pos,color,sc=10,dur=650){
  try{
   if(!C||!C.V||!pos)return null;
   ensureGeo();
   const el=elOf(),c1=col3(color),E=elCol(),c2=col3(E.b);
   const isShadow=el==='ombre',isWater=el==='eau',isNat=el==='nature',isLight=el==='lumiere';
   const rotBase=(ringSeq++)*1.15;
   const spinDir=(ringSeq%2)?1:-1;

   const mkWave=(scaleMul,d,delay)=>{
    let fs;
    if(isWater){
     fs=`uniform vec3 uC1,uC2;uniform float uP;void main(){
      vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
      float w1=smoothstep(.70,.85,r)*(1.-smoothstep(.86,1.,r));
      float w2=smoothstep(.45,.58,r)*(1.-smoothstep(.58,.68,r))*.75;
      float w3=smoothstep(.22,.32,r)*(1.-smoothstep(.32,.40,r))*.45;
      float caust=.78+.22*sin(atan(q.y,q.x)*10.+r*16.-uP*14.);
      vec3 c=mix(uC1,vec3(.92,.98,1.),(w1+w2)*.6)*1.3;
      float a=(w1+w2+w3)*caust*(1.-uP)*(1.-uP*.3);
      gl_FragColor=vec4(c,clamp(a,0.,1.));
     }`;
    }else if(isNat){
     fs=`uniform vec3 uC1,uC2;uniform float uP;void main(){
      vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
      float ang=atan(q.y,q.x);
      float petal=.82+.18*sin(ang*6.+uP*4.);
      float outer=smoothstep(.62,.84,r/petal)*(1.-smoothstep(.86,1.02,r/petal));
      float inner=smoothstep(.35,.48,r)*(1.-smoothstep(.48,.58,r))*.6;
      vec3 c=mix(uC1,uC2,outer*.65+inner*.4)*1.35;
      float a=(outer+inner)*(1.-uP)*(1.-uP*.3);
      gl_FragColor=vec4(c,clamp(a,0.,1.));
     }`;
    }else if(isLight){
     fs=`uniform vec3 uC1,uC2;uniform float uP;void main(){
      vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
      float ang=atan(q.y,q.x);
      float outer=smoothstep(.68,.86,r)*(1.-smoothstep(.88,1.,r));
      float star=pow(max(0.,cos(ang*8.+uP*6.)),6.)*smoothstep(.25,.95,r)*(1.-smoothstep(.85,1.,r));
      vec3 c=mix(uC1,vec3(1.,0.98,0.9),star*.75+outer*.45)*1.45;
      float a=(outer+star*.85)*(1.-uP)*(1.-uP*.3);
      gl_FragColor=vec4(c,clamp(a,0.,1.));
     }`;
    }else if(isShadow){
     fs=`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uP;void main(){
      vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
      float n=fbm(q*3.5+vec2(uP*2.,-uP*2.));
      float voidCore=(1.-smoothstep(.35,.68,r))*(1.-uP)*.78;
      float rim=smoothstep(.58,.82,r+n*.14)*(1.-smoothstep(.84,1.,r));
      vec3 c=mix(vec3(.03,.01,.06),mix(uC1,uC2,n)*1.5,rim);
      float a=clamp(voidCore+rim*(1.-uP),0.,1.);
      gl_FragColor=vec4(c,a);
     }`;
    }else{
     // Feu : anneau de lave fissurée FBM
     fs=`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uP;void main(){
      vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
      float n=fbm(q*4.5-vec2(0.,uP*3.));
      float outer=smoothstep(.60,.85,r+n*.12)*(1.-smoothstep(.86,1.,r));
      float cracks=smoothstep(.45,.72,n)*(1.-smoothstep(.2,.88,r))*.55;
      vec3 c=mix(uC1,uC2,outer*.55+cracks)+vec3(1.)*pow(outer,3.)*.55;
      float a=(outer+cracks)*(1.-uP)*(1.-uP*.32);
      gl_FragColor=vec4(c*1.4,clamp(a,0.,1.));
     }`;
    }
    const m=makeShader(fs,{uC1:{value:c1},uC2:{value:c2},uP:{value:0}},true,isShadow);
    m._vfxOwned=1;
    const mesh=new THREE.Mesh(GEO.plane,m);
    mesh.rotation.x=-Math.PI/2;mesh.rotation.z=rotBase;mesh.position.set(pos.x,.08,pos.z);
    C.T3.fx.add(mesh);
    const run=()=>C.tw(d,p=>{
     m.uniforms.uP.value=p;
     mesh.rotation.z=rotBase+p*spinDir*1.4;
     mesh.scale.setScalar(.85+p*sc*scaleMul);
    },C.easeOut).then(()=>cleanMesh(mesh));
    if(!delay)return run();
    mesh.visible=false;
    setTimeout(()=>{if(mesh.parent){mesh.visible=true;run()}},delay);
    return null;
   };
   const prom=mkWave(.65,dur,0);
   if(sc>=4.5)mkWave(.46,Math.max(300,dur-120),100);
   if(sc>=4){
    C.pfx(V3().set(pos.x,.25,pos.z),{n:16,col:color,col2:E.b,sp:5.4+sc*.3,up:1.6,g:isNat?5:10,drag:1.4,life:460,size:.17,bn:1});
   }
   return prom;
  }catch(e){return null}
 }

 /* ============================================================================
    6. SOUFFLES VOLUMÉTRIQUES FBM UNIQUES PAR ÉLÉMENT (breath)
    ============================================================================ */
 function breath(u,to,cols,o={}){
  try{
   if(!C||!C.V||!u||!u.m||!to)return;
   ensureGeo();
   const el=elOf(u),a=C.mouthP(u),len=Math.max(1.2,a.distanceTo(to));
   const c1=col3((cols&&cols[0])||elCol(u).a),c2=col3((cols&&cols[1])||elCol(u).b);
   const dur=(o.n||12)*(o.gap||32)+(o.dur||340);
   const isShadow=el==='ombre';

   // Cône externe FBM turbulent
   const m=makeShader(`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*7.,vU.y*8.-uT*10.));
    float w=.45+.55*sin(vU.y*16.-uT*22.+n*4.0);
    float fade=smoothstep(0.,.16,vU.y)*(1.-smoothstep(.28,1.,vU.y));
    vec3 c=mix(uC1,uC2,w*.6+n*.4);
    gl_FragColor=vec4(c*1.35,clamp(fade*(.38+.62*w)*uA,0.,1.));
   }`,{uC1:{value:c1},uC2:{value:c2},uT:{value:0},uA:{value:.72}},true);
   m._vfxOwned=1;
   const cone=new THREE.Mesh(GEO.cone,m);
   const rad=.84+(o.spread||.7)*.78;
   cone.scale.set(rad,len,rad);
   C.T3.fx.add(cone);

   // Noyau interne haute pression
   const mIn=makeShader(`uniform vec3 uC;uniform float uA;void main(){
    float fade=smoothstep(0.,.14,vU.y)*(1.-smoothstep(.40,1.,vU.y));
    gl_FragColor=vec4(mix(uC,vec3(1.),.72)*1.55,fade*uA);
   }`,{uC:{value:c2},uA:{value:.55}},true);
   mIn._vfxOwned=1;
   const coneIn=new THREE.Mesh(GEO.cone,mIn);
   coneIn.scale.set(rad*.44,len*.92,rad*.44);
   C.T3.fx.add(coneIn);

   // Foyer élémentaire au sol sur la cible
   const mPool=makeShader(`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
    float ang=atan(q.y,q.x);
    float n=fbm(q*3.5+vec2(uT*1.8,-uT*1.4));
    float swirl=.60+.40*sin(ang*5.-uT*10.+r*8.+n*3.);
    float a=pow(1.-r,1.5)*swirl*uA;
    gl_FragColor=vec4(mix(uC1,uC2,(1.-r)*.7+n*.3)*1.4,a);
   }`,{uC1:{value:c1},uC2:{value:c2},uT:{value:0},uA:{value:0}},true);
   mPool._vfxOwned=1;
   const pool=new THREE.Mesh(GEO.plane,mPool);
   pool.rotation.x=-Math.PI/2;pool.position.set(to.x,.09,to.z);pool.scale.setScalar(1.9);
   C.T3.fx.add(pool);

   pulseLight(a,(cols&&cols[0])||elCol(u).a,3.4,11,dur);
   let lastSpark=0;
   C.tw(dur,p=>{
    const cur=C.mouthP(u);
    cone.position.copy(cur).lerp(to,.5);cone.lookAt(to);cone.rotateX(-Math.PI/2);
    coneIn.position.copy(cur).lerp(to,.46);coneIn.lookAt(to);coneIn.rotateX(-Math.PI/2);
    const k=Math.sin(Math.min(1,p*1.12)*Math.PI);
    m.uniforms.uT.value=p*2.8;m.uniforms.uA.value=k*.65;
    mIn.uniforms.uA.value=k*.50;
    mPool.uniforms.uT.value=p*3.5;mPool.uniforms.uA.value=k*.76;
    pool.scale.setScalar(1.35+k*1.35);
    if(p-lastSpark>.14&&p<.85){
     lastSpark=p;
     const mid=cur.clone().lerp(to,.62+Math.random()*.38);
     C.pfx(mid,{n:6,col:(cols&&cols[0])||elCol(u).a,col2:(cols&&cols[1])||elCol(u).b,sp:4.0,up:1.9,g:el==='eau'?9:4,drag:1.6,life:440,size:.20});
     if((el==='feu'||isShadow)&&C.smoke)C.smoke(mid,1,elCol(u).s||'#2a1a1c',.7,.25);
    }
   },C.lin).then(()=>{cleanMesh(cone);cleanMesh(coneIn);cleanMesh(pool)});
  }catch(e){}
 }

 /* ============================================================================
    7. VORTEX DE CHARGE ULTIME UNIQUE PAR ÉLÉMENT (charge)
    ============================================================================ */
 function charge(u,k){
  try{
   if(!C||!C.V||!u||!u.m||k==='basic')return;
   ensureGeo();
   const el=elOf(u),ult=k==='ult',E=elCol(u),p=C.upos(u);
   if(u.m._tiV&&u.m._tiV.peau){pulseLight(V3().set(p.x,2.6,p.z),E.a,ult?3.6:2.2,ult?15:11,ult?880:480);return}   /* Titans : la charge se lit sur le corps (titans_aaa_3d.js) */
   const c1=col3(E.a),c2=col3(E.b),dur=ult?880:480;
   const g=C.grp();g.position.set(p.x,.07,p.z);

   const mR=makeShader(`uniform vec3 uC1,uC2;uniform float uP;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
    float ang=atan(q.y,q.x);
    float ring1=smoothstep(.76,.88,r)*(1.-smoothstep(.88,.98,r));
    float ring2=smoothstep(.46,.56,r)*(1.-smoothstep(.56,.64,r));
    float spokes=pow(max(0.,sin(ang*8.+uP*12.)),5.)*smoothstep(.48,.92,r)*(1.-smoothstep(.86,1.,r));
    float a=(ring1+ring2*.75+spokes*.95)*sin(uP*3.14159);
    gl_FragColor=vec4(mix(uC1,uC2,spokes+ring2*.45)*1.45,clamp(a,0.,1.));
   }`,{uC1:{value:c1},uC2:{value:c2},uP:{value:0}},true);
   mR._vfxOwned=1;
   const disc=new THREE.Mesh(GEO.plane,mR);disc.rotation.x=-Math.PI/2;disc.scale.setScalar(ult?2.8:1.85);g.add(disc);

   let mP=null,pil=null,mHel=null,hel=null,rings3d=[];
   if(ult){
    mP=makeShader(`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uP;void main(){
     float h=1.-vU.y;
     float n=fbm(vec2(vU.x*8.+uP*3.,vU.y*5.-uP*6.));
     float bands=.45+.55*sin(vU.x*25.13+uP*16.+n*3.);
     float a=smoothstep(0.,.22,vU.y)*(1.-smoothstep(.12,1.,vU.y))*bands*sin(uP*3.14159)*.66;
     gl_FragColor=vec4(mix(uC1,uC2,h*.6+n*.3)*1.48,clamp(a,0.,1.));
    }`,{uC1:{value:c1},uC2:{value:c2},uP:{value:0}},true);
    mP._vfxOwned=1;
    pil=new THREE.Mesh(GEO.cyl,mP);pil.position.y=2.7;pil.scale.set(1.4,5.4,1.4);g.add(pil);

    mHel=makeShader(`uniform vec3 uC;uniform float uP;void main(){
     float s=sin(vU.x*3.14159)*sin(vU.y*3.14159);
     gl_FragColor=vec4(mix(uC,vec3(1.),.48)*1.55,s*sin(uP*3.14159)*.92);
    }`,{uC:{value:c2},uP:{value:0}},true);
    mHel._vfxOwned=1;
    hel=new THREE.Mesh(GEO.helix,mHel);hel.position.y=2.4;hel.scale.set(1.85,4.7,1.85);g.add(hel);

    // Anneaux angéliques montants (Lumière) ou anneaux tourbillonnants (Eau/Ombre)
    if(el==='lumiere'||el==='eau'||el==='ombre'){
     for(let i=0;i<2;i++){
      const tr=new THREE.Mesh(GEO.torus,mHel);
      tr.rotation.x=Math.PI/2;tr.position.y=.6+i*1.4;tr.scale.setScalar(1.55-i*.25);
      g.add(tr);rings3d.push(tr);
     }
    }
   }

   pulseLight(V3().set(p.x,1.8,p.z),E.a,ult?4.4:2.5,ult?14:9,dur);
   C.pfx(V3().set(p.x,.4,p.z),{n:ult?30:14,col:E.a,col2:E.b,sp:ult?3.9:2.4,up:ult?5.8:3.2,g:-2.6,drag:1.1,life:ult?780:460,size:ult?.22:.16});

   C.tw(dur,q=>{
    mR.uniforms.uP.value=q;disc.rotation.z=q*(ult?3.8:2.0);
    if(mP){
     mP.uniforms.uP.value=q;
     pil.scale.set(1.55-q*.55,5.4*(.72+q*.42),1.55-q*.55);
    }
    if(mHel){
     mHel.uniforms.uP.value=q;
     hel.rotation.y=q*11;
     hel.scale.set(2.05-q*.88,4.7*(.65+q*.45),2.05-q*.88);
     for(let i=0;i<rings3d.length;i++){
      rings3d[i].position.y=.4+q*3.2+i*1.1;
      rings3d[i].rotation.z=(i?-1:1)*q*5;
     }
    }
   },C.lin).then(()=>cleanMesh(g));
  }catch(e){}
 }

 /* ============================================================================
    8. DÉTONATION D'IMPACT 3D UNIQUE PAR ÉLÉMENT (impact)
    ============================================================================ */
 function impact(pos,color,n){
  try{
   if(!C||!C.V||!pos)return;
   ensureGeo();
   const el=elOf(),big=n>=12,c1=col3(color),E=elCol();
   const g=C.grp();g.position.copy(pos);
   const isShadow=el==='ombre',isLight=el==='lumiere',isShard=(el==='eau'||el==='nature');

   // Coque de choc translucide : le coeur se dissipe avant le bord lumineux.
   const m=makeShader(`
    varying float facing;
    uniform vec3 uC;
    uniform float uA;
    uniform float dark;
    void main(){
     float f=clamp(facing,0.,1.);
     float rim=(1.-f)*(1.-f);
     float core=f*f*uA;
     vec3 tint=mix(uC,vec3(1.),.65*core);
     tint=mix(tint,vec3(.04,.01,.09),dark*f);
     gl_FragColor=vec4(tint*(1.+rim),uA*(.14+.72*rim+.8*core));
    }`,{uC:{value:c1},uA:{value:.92},dark:{value:isShadow?1:0}},false,isShadow);
   m.vertexShader=`
    varying float facing;
    void main(){
     vec4 mv=modelViewMatrix*vec4(position,1.);
     facing=dot(normalize(normalMatrix*normal),normalize(-mv.xyz));
     gl_Position=projectionMatrix*mv;
    }`;
   m._vfxOwned=1;
   const s=new THREE.Mesh(GEO.sph,m);s.scale.setScalar(.24);g.add(s);

   const mT=makeShader('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.),.48)*1.45,uA);}',{uC:{value:c1},uA:{value:.9}},true);
   mT._vfxOwned=1;
   const tor=new THREE.Mesh(GEO.torus,mT);
   tor.rotation.set(Math.random()*1.4,Math.random()*1.4,0);
   tor.scale.setScalar(.32);g.add(tor);

   // Signature d'impact 3D : rayon céleste vertical (Lumière) ou éclats/épines 3D (Eau/Nature)
   let sig=null;
   if(isLight&&big){
    sig=new THREE.Mesh(GEO.cyl,mT);
    sig.position.y=3.2;sig.scale.set(.55,6.8,.55);
    g.add(sig);
   }else if(isShard&&big){
    sig=C.grp();g.add(sig);
    for(let k=0;k<6;k++){
     const sh=new THREE.Mesh(GEO.shard,mT);
     const ang=(k/6)*Math.PI*2;
     sh.position.set(Math.cos(ang)*.35,-.4,Math.sin(ang)*.35);
     sh.rotation.set(Math.sin(ang)*.45,ang,-Math.cos(ang)*.45);
     sh.scale.setScalar(.85);
     sig.add(sh);
    }
   }

   pulseLight(pos,color,big?3.8:2.3,big?13:8,big?310:210);
   if(big&&C.smoke){
    C.smoke(pos,3,E.s||'#3a2a24',1.15,.35);
   }
   C.tw(big?350:240,p=>{
    s.scale.setScalar(.24+p*(big?1.70:1.05));
    tor.scale.setScalar(.32+p*(big?2.15:1.38));
    if(sig){
     if(isLight)sig.scale.set(.65*(1-p*.65),6.8,.65*(1-p*.65));
     else sig.scale.setScalar(.4+p*1.35);
    }
    const a=(1-p)*(1-p);
    m.uniforms.uA.value=a*.92;
    mT.uniforms.uA.value=a*.86;
   },C.easeOut).then(()=>cleanMesh(g));
  }catch(e){}
 }

 /* ============================================================================
    8b. COLONNE D'AURA / SOIN / BÉNÉDICTION 3D (pillar : aura, bloom, bless, ultIntro)
    ============================================================================ */
 const BORD_VS='varying vec2 vU;varying float vF;void main(){vU=uv;vec4 m=modelViewMatrix*vec4(position,1.);vF=abs(dot(normalize(normalMatrix*vec3(position.x,0.,position.z)),normalize(m.xyz)));gl_Position=projectionMatrix*m;}';
 function pillar(p,color,h=9,r=.9,dur=720,o=.55){
  try{
   if(!C||!C.V||!p)return null;
   ensureGeo();
   const el=elOf(),E=elCol(),c1=col3(color||E.a),c2=col3(E.b||'#ffffff');
   const g=C.grp();g.position.set(p.x,0,p.z);

   // Colonne énergétique FBM ascendante
   const mCol=makeShader(`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vec2(vU.x*7.+uT*2.2,vU.y*5.-uT*7.5));
    float rays=.48+.52*sin(vU.x*25.13+uT*10.+n*3.);
    float fade=smoothstep(0.,.18,vU.y)*(1.-smoothstep(.15,1.,vU.y));
    vec3 c=mix(uC1,mix(uC2,vec3(1.),.3),rays*.5+n*.3)*1.2;
    gl_FragColor=vec4(c,clamp(fade*smoothstep(.05,.9,vF)*(.45+.55*rays)*uA,0.,1.));
   }`,{uC1:{value:c1},uC2:{value:c2},uT:{value:0},uA:{value:o}},true);
   mCol.vertexShader=BORD_VS;mCol.fragmentShader='varying float vF;'+mCol.fragmentShader;mCol._vfxOwned=1;
   const colM=new THREE.Mesh(GEO.cyl,mCol);
   colM.position.y=h*.5;colM.scale.set(r,h,r);g.add(colM);

   // Hélice ascendante + anneau lumineux montant
   const mHel=makeShader('uniform vec3 uC;uniform float uA;void main(){float s=sin(vU.x*3.14159)*sin(vU.y*3.14159);gl_FragColor=vec4(mix(uC,vec3(1.),.35)*1.15,s*smoothstep(.1,.95,vF)*uA);}',{uC:{value:c2},uA:{value:.85}},true);
   mHel.vertexShader=BORD_VS;mHel.fragmentShader='varying float vF;'+mHel.fragmentShader;mHel._vfxOwned=1;
   const hel=new THREE.Mesh(GEO.helix,mHel);
   hel.position.y=h*.46;hel.scale.set(r*1.32,h*.85,r*1.32);g.add(hel);

   const halo=new THREE.Mesh(GEO.torus,mHel);
   halo.rotation.x=Math.PI/2;halo.position.y=.4;halo.scale.setScalar(r*1.25);g.add(halo);

   C.pfx(V3().set(p.x,.3,p.z),{n:12,col:color||E.a,col2:E.b||'#ffffff',sp:1.6,up:4.8,g:-1.2,drag:1.1,life:Math.min(780,dur),size:.16});
   return C.tw(dur,q=>{
    const k=Math.sin(q*Math.PI);
    mCol.uniforms.uT.value=q*2.6;mCol.uniforms.uA.value=k*o*1.1;
    mHel.uniforms.uA.value=k*.7;
    colM.scale.set(r*(.45+k*.75),h,r*(.45+k*.75));
    hel.rotation.y=q*9*(el==='ombre'?-1:1);
    halo.position.y=.2+q*h*.72;
    halo.scale.setScalar(r*(.9+k*.65));
   },C.lin).then(()=>cleanMesh(g));
  }catch(e){return null}
 }

 /* ============================================================================
    8c. ÉRUPTION DE PICS / CRISTAUX / RONCES 3D (spikes : aoeQuake, U.quake)
    ============================================================================ */
 function spikes(p,color,n=4){
  try{
   if(!C||!C.V||!p)return false;
   ensureGeo();
   const el=elOf(),E=elCol(),c1=col3(color||E.a),c2=col3(E.b||'#ffd166');
   const g=C.grp();g.position.set(p.x,0,p.z);
   const mSpk=makeShader(`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uA;void main(){
    float n=fbm(vU*6.);
    float tip=smoothstep(.25,.95,vU.y);
    vec3 base=uC1*.38;
    vec3 glow=mix(uC1*1.15,uC2*1.45,tip);
    vec3 c=mix(base,glow,.45+tip*.55+n*.25);
    gl_FragColor=vec4(c,uA);
   }`,{uC1:{value:c1},uC2:{value:c2},uA:{value:1}},true,true);
   mSpk._vfxOwned=1;

   const list=[];
   const count=Math.max(3,n+1);
   for(let i=0;i<count;i++){
    const a=i*(Math.PI*2/count)+(Math.random()-.5)*.45;
    const rad=.45+Math.random()*.85;
    const h=1.55+Math.random()*1.45;
    const w=1.45+Math.random()*.75;
    const sh=new THREE.Mesh(GEO.shard,mSpk);
    sh.position.set(Math.cos(a)*rad,-.1,Math.sin(a)*rad);
    sh.rotation.set(Math.sin(a)*.38,a,-Math.cos(a)*.38);
    sh.scale.set(w,.02,w);
    g.add(sh);list.push({m:sh,h,w});
   }
   ring(p,color||E.a,3.4,480);
   pulseLight(V3().set(p.x,1.0,p.z),color||E.a,3.0,9,320);
   C.pfx(V3().set(p.x,.35,p.z),{n:16,col:color||E.a,col2:E.b||'#ffffff',sp:6.2,up:4.8,g:15,drag:.95,life:540,size:.18,bn:1});
   if(C.smoke)C.smoke(V3().set(p.x,.25,p.z),3,E.s||'#5a4d3f',1.1,.45);

   C.tw(190,q=>{
    const e=1-Math.pow(1-q,3);
    for(let i=0;i<list.length;i++)list[i].m.scale.set(list[i].w,Math.max(.02,list[i].h*e),list[i].w);
   },C.lin).then(()=>new Promise(r=>setTimeout(r,480))).then(()=>C.tw(240,q=>{
    for(let i=0;i<list.length;i++)list[i].m.scale.set(list[i].w,Math.max(.02,list[i].h*(1-q)),list[i].w);
    mSpk.uniforms.uA.value=1-q;
   },C.easeIn)).then(()=>cleanMesh(g));
   return true;
  }catch(e){return false}
 }

 /* ============================================================================
    8d. PROJECTILE COMÈTE ÉLÉMENTAIRE (proj : A.proj, A.aoeRain)
    ============================================================================ */
 function proj(from,to,cols,arc=.5,dur=350,sc=1,onHit){
  try{
   if(!C||!C.V||!from||!to)return null;
   ensureGeo();
   const E=elCol(),c1=col3((cols&&cols[0])||E.a),c2=col3((cols&&cols[1])||E.b||'#ffffff');
   const g=C.grp();g.position.copy(from);

   const mCore=makeShader('uniform vec3 uC;void main(){gl_FragColor=vec4(mix(uC,vec3(1.),.72)*1.6,1.);}',{uC:{value:c2}},true);
   const mTail=makeShader(`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uT;void main(){
    float n=fbm(vec2(vU.x*6.,vU.y*8.-uT*14.));
    float fade=smoothstep(0.,.18,vU.y)*(1.-smoothstep(.1,1.,vU.y));
    gl_FragColor=vec4(mix(uC1,uC2,vU.y*.65+n*.35)*1.45,fade*(.62+.38*n));
   }`,{uC1:{value:c1},uC2:{value:c2},uT:{value:0}},true);
   mCore._vfxOwned=mTail._vfxOwned=1;

   const orb=new THREE.Mesh(GEO.sph,mCore);orb.scale.setScalar(.24*sc);g.add(orb);
   const tail=new THREE.Mesh(GEO.cone,mTail);
   tail.rotation.x=Math.PI/2;tail.position.z=-.72*sc;tail.scale.set(.32*sc,1.45*sc,.32*sc);g.add(tail);

   const prev=from.clone(),cur=V3();
   let lastSp=0;
   return C.tw(dur,p=>{
    cur.lerpVectors(from,to,p);cur.y+=Math.sin(p*Math.PI)*arc;
    g.position.copy(cur);
    if(cur.distanceToSquared(prev)>1e-5)g.lookAt(cur.clone().add(cur.clone().sub(prev)));
    prev.copy(cur);
    mTail.uniforms.uT.value=p*3.0;
    if(p-lastSp>.08){
     lastSp=p;
     C.pfx(cur,{n:2,col:(cols&&cols[0])||E.a,col2:(cols&&cols[1])||'#ffffff',sp:1.6,up:.6,g:2,drag:1.8,life:280,size:.15*sc});
    }
   },arc===0?C.easeIn:C.lin).then(()=>{
    cleanMesh(g);
    impact(to,(cols&&cols[0])||E.a,sc>1.1?14:9);
    onHit&&onHit();
   });
  }catch(e){return null}
 }

 /* ============================================================================
    8e. MÉTÉORE / ASTÉROÏDE ENFLAMMÉ 3D + CIBLE AU SOL + CRATÈRE (meteor : U.meteor)
    ============================================================================ */
 function meteor(from,to,cols,sc=1.0,dur=620,onHit){
  try{
   if(!C||!C.V||!from||!to)return null;
   ensureGeo();
   const E=elCol(),c1=col3((cols&&cols[0])||E.a),c2=col3((cols&&cols[1])||E.b||'#ffe49a');
   const g=C.grp();g.position.copy(from);

   // Noyau rocheux/magma FBM
   const mRock=makeShader(`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uT;void main(){
    float n=fbm(vU*5.5+vec2(uT*1.2,-uT*1.5));
    float crack=smoothstep(.42,.72,n);
    vec3 c=mix(uC1*.28,mix(uC1*1.4,uC2*1.8,crack),crack);
    gl_FragColor=vec4(c,1.);
   }`,{uC1:{value:c1},uC2:{value:c2},uT:{value:0}},true,true);
   // Bouclier de rentrée atmosphérique + traîne conique
   const mFire=makeShader(`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uT;void main(){
    float n=fbm(vec2(vU.x*7.,vU.y*10.-uT*16.));
    float fade=smoothstep(0.,.14,vU.y)*(1.-smoothstep(.08,1.,vU.y));
    gl_FragColor=vec4(mix(uC1,mix(uC2,vec3(1.),.55),n*.7+vU.y*.3)*1.55,fade*(.55+.45*n));
   }`,{uC1:{value:c1},uC2:{value:c2},uT:{value:0}},true);
   mRock._vfxOwned=mFire._vfxOwned=1;

   const rock=new THREE.Mesh(GEO.sph,mRock);rock.scale.setScalar(.82*sc);g.add(rock);
   const tail=new THREE.Mesh(GEO.cone,mFire);
   tail.rotation.x=Math.PI/2;tail.position.z=-2.2*sc;tail.scale.set(1.25*sc,4.6*sc,1.25*sc);g.add(tail);

   // Réticule d'impact pulsant au sol avant l'atterrissage
   const mRet=makeShader(`uniform vec3 uC;uniform float uP;void main(){
    vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
    float outer=smoothstep(.76,.90,r)*(1.-smoothstep(.92,1.,r));
    float fill=(1.-smoothstep(uP-.08,uP+.05,r))*.32;
    gl_FragColor=vec4(uC*1.4,clamp(outer*.9+fill,0.,1.));
   }`,{uC:{value:c1},uP:{value:0}},true);
   mRet._vfxOwned=1;
   const ret=new THREE.Mesh(GEO.plane,mRet);
   ret.rotation.x=-Math.PI/2;ret.position.set(to.x,.08,to.z);ret.scale.setScalar(1.85*sc);
   C.T3.fx.add(ret);

   g.lookAt(to);
   let lastSp=0;
   return C.tw(dur,p=>{
    g.position.lerpVectors(from,to,p);
    rock.rotation.x+=.18;rock.rotation.y+=.12;
    mRock.uniforms.uT.value=p*3;mFire.uniforms.uT.value=p*3;
    mRet.uniforms.uP.value=p;
    if(p-lastSp>.06){
     lastSp=p;
     C.pfx(g.position,{n:3,col:(cols&&cols[0])||E.a,col2:(cols&&cols[1])||'#ffffff',sp:3.2,up:1.2,g:3,drag:1.2,life:420,size:.24*sc});
     if(C.smoke)C.smoke(g.position,1,E.s||'#3a2a24',.8*sc,.3);
    }
   },C.easeIn).then(()=>{
    cleanMesh(g);cleanMesh(ret);
    impact(to,(cols&&cols[0])||E.a,18);
    ring(to,(cols&&cols[0])||E.a,7.5*sc,780);
    C.pfx(to,{n:28,col:'#ffffff',col2:(cols&&cols[0])||E.a,sp:11.0,up:5.2,g:14,drag:.9,life:620,size:.22,bn:1});
    pulseLight(to,(cols&&cols[0])||E.a,4.8,16,380);
    onHit&&onHit();
   });
  }catch(e){return null}
 }

 /* ============================================================================
    8f. SUPERNOVA CATACLYSMIQUE 3D (nova : U.nova)
    ============================================================================ */
 function nova(u,cols,onBoom){
  try{
   if(!C||!C.V||!u||!u.m)return null;
   ensureGeo();
   const E=elCol(u),c1=col3((cols&&cols[0])||E.a),c2=col3((cols&&cols[1])||E.b||'#ffffff');
   const p0=C.wp(u,1.6);
   const g=C.grp();g.position.copy(p0);

   // Sphère Fresnel d'implosion puis d'explosion
   const mOrb=makeShader(`${GLSL_NOISE}uniform vec3 uC1,uC2;uniform float uT,uA;void main(){
    float n=fbm(vU*6.+vec2(uT*3.,-uT*2.5));
    float bands=.5+.5*sin(vU.y*22.-uT*16.+n*4.);
    vec3 c=mix(uC1,mix(uC2,vec3(1.),.65),bands*.65+n*.35)*1.55;
    gl_FragColor=vec4(c,clamp((.52+.48*bands)*uA,0.,1.));
   }`,{uC1:{value:c1},uC2:{value:c2},uT:{value:0},uA:{value:.95}},true);
   mOrb._vfxOwned=1;
   const orb=new THREE.Mesh(GEO.sph,mOrb);orb.scale.setScalar(.25);g.add(orb);

   // 2 anneaux équatoriaux croisés
   const mRing=makeShader('uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(mix(uC,vec3(1.),.55)*1.6,uA);}',{uC:{value:c2},uA:{value:.9}},true);
   mRing._vfxOwned=1;
   const r1=new THREE.Mesh(GEO.torus,mRing),r2=new THREE.Mesh(GEO.torus,mRing);
   r1.rotation.x=Math.PI/2;r2.rotation.set(Math.PI/3,Math.PI/4,0);
   g.add(r1,r2);

   pulseLight(p0,(cols&&cols[0])||E.a,3.2,14,620);
   return C.tw(580,p=>{
    u.m.inner.position.y=p*1.4;
    g.position.y=p0.y+p*1.4;
    const sc=.25+p*1.45+Math.sin(p*42)*.07;
    orb.scale.setScalar(sc);
    r1.scale.setScalar(sc*1.55);r2.scale.setScalar(sc*1.35);
    r1.rotation.z=p*12;r2.rotation.y=-p*14;
    mOrb.uniforms.uT.value=p*3;
    if(Math.random()<.55){
     const a=Math.random()*6.28;
     C.pfx(V3().set(g.position.x+Math.cos(a)*3.2,g.position.y+(Math.random()-.5)*2.2,g.position.z+Math.sin(a)*3.2),{n:2,col:(cols&&cols[1])||E.b,col2:(cols&&cols[0])||E.a,sp:2.2,up:.4,g:0,drag:1.4,life:320,size:.17});
    }
   },C.easeOut).then(()=>{
    onBoom&&onBoom();
    pulseLight(g.position,(cols&&cols[0])||E.a,5.5,22,520);
    ring(C.upos(u),(cols&&cols[0])||E.a,17,880);
    C.pfx(g.position,{n:36,col:'#ffffff',col2:(cols&&cols[0])||E.a,sp:13.5,up:3.5,g:9,drag:.85,life:720,size:.24,bn:1});
    return C.tw(780,p=>{
     orb.scale.setScalar(1.7+p*17);
     r1.scale.setScalar(2.4+p*21);r2.scale.setScalar(2.1+p*19);
     const a=(1-p)*(1-p);
     mOrb.uniforms.uT.value=3+p*4;mOrb.uniforms.uA.value=a*.92;
     mRing.uniforms.uA.value=a*.95;
    },C.easeOut).then(()=>cleanMesh(g));
   });
  }catch(e){return null}
 }

 /* ============================================================================
    9. AURA "NEN" (STYLE HUNTER×HUNTER) SUIVANT LA CORPULENCE + VIE AMBIANTE
    ============================================================================ */
 function makeNenMat(c1Hex,c2Hex,isSkinned){
  const skinPars=isSkinned?'#include <skinning_pars_vertex>':'';
  const skinCalc=isSkinned?`
   vec3 objectNormal=normal;
   #include <skinbase_vertex>
   #include <skinnormal_vertex>
   vec3 transformed=position;
   #include <skinning_vertex>
  `:`
   vec3 objectNormal=normal;
   vec3 transformed=position;
  `;
  const m=new THREE.ShaderMaterial({
   uniforms:{uT:{value:0},uC1:{value:col3(c1Hex)},uC2:{value:col3(c2Hex)},uInt:{value:1.0}},
   vertexShader:`
    uniform float uT;
    varying vec3 vN,vV,vW;
    const vec2 NEN=vec2(1.5,.5);
    ${skinPars}
    void main(){
     ${skinCalc}
     vec4 wp0=modelMatrix*vec4(transformed,1.);
     // Ondulation verticale organique façon aura Nen (suit exactement la silhouette du dragon)
     float wave=(.05+.018*sin(uT*8.5-wp0.y*5.2+wp0.x*3.4+wp0.z*2.7))*NEN.x/max(.001,length(modelMatrix[1].xyz));
     transformed+=normalize(objectNormal)*wave;
     vec4 wp=modelMatrix*vec4(transformed,1.);
     vW=wp.xyz;
     vec4 mv=viewMatrix*wp;
     vV=normalize(-mv.xyz);
     vN=normalize(normalMatrix*objectNormal);
     gl_Position=projectionMatrix*mv;
     vec4 rz=projectionMatrix*(mv-vec4(0.,0.,NEN.y,0.));gl_Position.z=rz.z/rz.w*gl_Position.w;
    }
   `,
   fragmentShader:`
    uniform float uT,uInt;
    uniform vec3 uC1,uC2;
    varying vec3 vN,vV,vW;
    ${GLSL_NOISE}
    void main(){
     float ndv=abs(dot(normalize(vN),normalize(vV)));
     float fresnel=pow(clamp(1.-ndv,0.,1.),2.75);
     // Flammes Nen fines qui soulignent le contour sans JAMAIS blanchir le corps du dragon
     float n1=fbm(vec2((vW.x+vW.z)*2.1,vW.y*2.4-uT*3.4));
     float n2=fbm(vec2((vW.x-vW.z)*3.5+uT*.8,vW.y*3.8-uT*5.2));
     float wisp=smoothstep(.28,.82,n1*.62+n2*.38);
     float edge=(.55+.45*fresnel)*(.9+.5*wisp);
     vec3 c=mix(uC1,uC2,pow(fresnel,1.4)*.5+wisp*.3);c*=1.15/max(.12,max(c.r,max(c.g,c.b)));
     float a=clamp(edge*uInt*1.05,0.,.72);
     if(a<.02)discard;
     gl_FragColor=vec4(c,a);
    }
   `,
   transparent:true,depthWrite:false,blending:THREE.NormalBlending,
   side:THREE.BackSide,skinning:!!isSkinned
  });
  m._vfxOwned=1;
  return m;
 }

 function attachNenAura(u,c1Hex,c2Hex,intensity){
  const clones=[];
  const mats=[];
  const root=u.m&&(u.m.fig||u.m.inner||u.m.outer);
  if(!root)return null;
  let matSkin=null,matMesh=null;
  const targets=[];
  root.traverse(o=>{
   if(!o.isMesh||o.userData._nenAura||!o.geometry)return;
   // Ignorer les yeux/sprites/anneaux de base
   if(o===u.m.base||o===u.m.blob||o===u.m.deb||o===u.m.bub)return;
   /* pièces cachées (ancien dessin en code sous un modèle 3D) : pas d'aura, sinon des boules apparaissent autour du dragon */
   for(let p=o;p;p=p.parent){if(!p.visible)return;if(p===root)break}
   targets.push(o);
  });
  for(let i=0;i<targets.length;i++){
   const o=targets[i];
   if(!o.parent)continue;
   if(o.isSkinnedMesh&&o.skeleton){
    if(!matSkin){matSkin=makeNenMat(c1Hex,c2Hex,true);mats.push(matSkin)}
    const cl=new THREE.SkinnedMesh(o.geometry,matSkin);
    cl.bind(o.skeleton,o.bindMatrix);
    cl.position.copy(o.position);cl.rotation.copy(o.rotation);cl.scale.copy(o.scale);
    cl.userData._nenAura=1;cl.raycast=function(){};cl.frustumCulled=false;cl.renderOrder=4;
    o.parent.add(cl);clones.push(cl);
   }else{
    if(!matMesh){matMesh=makeNenMat(c1Hex,c2Hex,false);mats.push(matMesh)}
    const cl=new THREE.Mesh(o.geometry,matMesh);
    cl.position.copy(o.position);cl.rotation.copy(o.rotation);cl.scale.copy(o.scale);
    cl.userData._nenAura=1;cl.raycast=function(){};cl.renderOrder=4;
    o.parent.add(cl);clones.push(cl);
   }
  }
  mats.forEach(m=>{m.uniforms.uInt.value=intensity});

  // Voile de fumée Nen montante autour de l'entité (style Ten / Ren dans Hunter×Hunter)
  ensureGeo();
  const smokeMat=new THREE.ShaderMaterial({
   uniforms:{uT:{value:0},uC1:{value:col3(c1Hex)},uC2:{value:col3(c2Hex)},uInt:{value:intensity}},
   vertexShader:`
    varying vec2 vU;
    varying vec3 vN,vV;
    void main(){
     vU=uv;
     vec4 mv=modelViewMatrix*vec4(position,1.);
     vV=normalize(-mv.xyz);
     vN=normalize(normalMatrix*normal);
     gl_Position=projectionMatrix*mv;
    }
   `,
   fragmentShader:`
    uniform float uT,uInt;
    uniform vec3 uC1,uC2;
    varying vec2 vU;
    varying vec3 vN,vV;
    ${GLSL_NOISE}
    void main(){
     float ndv=abs(dot(normalize(vN),normalize(vV)));
     // Bords très adoucis pour ne jamais dessiner de boîte/cylindre rigide autour du dragon
     float softEdge=pow(smoothstep(0.18,0.85,ndv),1.6);
     float s1=fbm(vec2(vU.x*6.283+sin(vU.y*4.-uT*1.8)*.35, vU.y*3.2-uT*1.65));
     float s2=fbm(vec2(vU.x*10.0-uT*.55, vU.y*5.2-uT*2.55));
     float wisp=smoothstep(.34,.86,s1*.62+s2*.38);
     float vFade=smoothstep(0.,.26,vU.y)*(1.-smoothstep(.22,1.,vU.y));
     float colMix=clamp(vU.y*.45+wisp*.55,0.,1.);
     vec3 c=mix(uC1,uC2,colMix)*.82;
     float a=clamp(wisp*vFade*softEdge*.18*uInt,0.,.18);
     if(a<.015)discard;
     gl_FragColor=vec4(c,a);
    }
   `,
   transparent:true,depthWrite:false,blending:THREE.NormalBlending,side:THREE.DoubleSide
  });
  smokeMat._vfxOwned=1;
  mats.push(smokeMat);
  const sc=(u.m.size||1)*(u.giant?1.55:1);
  const veil=new THREE.Mesh(GEO.cyl,smokeMat);
  veil.scale.set(1.32*sc,2.95*sc,1.32*sc);
  veil.position.set(0,1.42*sc,0);
  veil.userData._nenAura=1;veil.raycast=function(){};
  veil.renderOrder=5;
  u.m.outer.add(veil);
  clones.push(veil);

  return {clones,mats,c1:c1Hex,c2:c2Hex,key:c1Hex+':'+targets.length};
 }

 function removeNenAura(nen){
  if(!nen)return;
  nen.clones.forEach(cl=>{if(cl.parent)cl.parent.remove(cl)});
  nen.mats.forEach(m=>{try{m.dispose()}catch(e){}});
 }

 function clearUnitFx(){
  unitFx.forEach(fx=>{
   if(fx.nen)removeNenAura(fx.nen);
   if(fx.ultRing)cleanMesh(fx.ultRing);
  });
  unitFx.clear();
 }

 const CHAR_AURA={
  prisme:['#9333ea','#06b6d4'],aurore:['#ec4899','#f59e0b'],celeste:['#3b82f6','#eab308'],
  fulgur:['#06b6d4','#eab308'],orfeo:['#d97706','#10b981'],solarion:['#d97706','#0284c7'],
  astrae:['#d97706','#0ea5e9'],aurea:['#ea580c','#ec4899'],clairon:['#d97706','#2563eb'],
  gnomon:['#b45309','#0891b2'],lueur:['#84cc16','#10b981'],nacrelune:['#0284c7','#c084fc'],
  brasero:['#ef4444','#fb923c'],kaldera:['#dc2626','#f97316'],ignis:['#f97316','#fde047'],
  cendrelys:['#fb7185','#fcd34d'],givrelame:['#38bdf8','#bae6fd'],corail:['#fb7185','#2dd4bf'],
  maelstrom:['#0284c7','#38bdf8'],bruine:['#38bdf8','#a7f3d0'],leviathan:['#1d4ed8','#38bdf8'],
  sylve:['#22c55e','#bef264'],gaia:['#16a34a','#fde047'],mycelia:['#4ade80','#c084fc'],
  ronce:['#15803d','#84cc16'],rocaille:['#a16207','#facc15'],mordeseve:['#65a30d','#bef264'],
  nocturne:['#be123c','#9333ea'],erebe:['#7e22ce','#c084fc'],nihil:['#6d28d9','#e2e8f0'],
  ossuaire:['#64748b','#a855f7'],miasme:['#4d7c0f','#a855f7'],suie:['#475569','#94a3b8']
 };
 function charAuraCols(u,wantShield){
  const id=(u&&u.tpl&&u.tpl.id)||'';
  const E=elCol(u);
  const L=(u&&u.tpl&&u.tpl.look)||{};
  let c1=E.a,c2=E.b;
  if(CHAR_AURA[id]){c1=CHAR_AURA[id][0];c2=CHAR_AURA[id][1]}
  else if(L.c1||L.c){c1=L.c1||L.c;c2=L.c2||L.acc||E.b}
  if(wantShield){
   // Garde la vraie couleur du perso tout en ajoutant une teinte protectrice cristalline
   const m1=col3(c1).lerp(col3('#38d9ff'),.8);
   const m2=col3(c2).lerp(col3('#a5f3fc'),.8);
   return ['#'+m1.getHexString(),'#'+m2.getHexString()];
  }
  return [c1,c2];
 }

 function ensureUnitFx(u){
  let fx=unitFx.get(u.uid);
  if(!fx){fx={nen:null,ultRing:null};unitFx.set(u.uid,fx)}
  const alive=!u.dead&&u.m&&u.m.outer;

  // Aura Nen douce aux VRAIES couleurs du personnage (contour fin, zéro éblouissement)
  const titV=!!(u.m&&u.m._tiV&&u.m._tiV.peau),wantShield=alive&&!titV&&u.sh>0;
  const wantUlt=alive&&!titV&&!wantShield&&u.en>=100;
  if(wantShield||wantUlt){
   const [c1,c2]=charAuraCols(u,wantShield);
   const inten=wantShield?.56:.44;
   // Compter les maillages actuels (si un GLB Blender vient de finir de charger, on met à jour l'aura Nen !)
   let nMesh=0;
   const root=u.m.fig||u.m.inner||u.m.outer;
   if(root)root.traverse(o=>{if(o.isMesh&&!o.userData._nenAura&&o!==u.m.base&&o!==u.m.blob&&o!==u.m.deb&&o!==u.m.bub){for(let p=o;p;p=p.parent){if(!p.visible)return;if(p===root)break}nMesh++}});
   const wantKey=c1+':'+nMesh;
   if(!fx.nen||fx.nen.key!==wantKey){
    if(fx.nen)removeNenAura(fx.nen);
    fx.nen=attachNenAura(u,c1,c2,inten);
   }
  }else if(fx.nen){
   removeNenAura(fx.nen);fx.nen=null;
  }

  if(alive&&!titV&&u.en>=100){
   if(!fx.ultRing){
    ensureGeo();
    const E=elCol(u),c1=col3(E.a),c2=col3(E.b);
    const m=makeShader(`uniform vec3 uC1,uC2;uniform float uT;void main(){
     vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
     float ang=atan(q.y,q.x);
     float ring=smoothstep(.68,.84,r)*(1.-smoothstep(.86,1.,r));
     float rays=pow(max(0.,sin(ang*6.+uT*4.)),4.)*smoothstep(.45,.88,r);
     float pulse=.72+.28*sin(uT*5.5);
     gl_FragColor=vec4(mix(uC1,uC2,rays*.6+.2)*1.32,clamp((ring*.75+rays*.55)*pulse,0.,.85));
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
  colisee:{c1:'#ffe9b8',c2:'#fff6dc',up:.5,g:-.08,sp:.6,sz:.12},   /* v296 : colisée de l'Arène */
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

  for(let i=0;i<G.units.length;i++){
   const u=G.units[i];
   const fx=ensureUnitFx(u);
   if(fx.nen)for(let m=0;m<fx.nen.mats.length;m++)fx.nen.mats[m].uniforms.uT.value=t;
   if(fx.ultRing){
    fx.ultRing.material.uniforms.uT.value=t;
    fx.ultRing.rotation.z=t*.9;
   }
  }

  accNenSmoke+=dt;
  if(accNenSmoke>=.16){
   accNenSmoke=0;
   for(let i=0;i<G.units.length;i++){
    const u=G.units[i];
    if(u.dead||!u.m||!u.m.outer)continue;
    const fx=unitFx.get(u.uid);
    if(!fx||!fx.nen)continue;
    const p=C.upos(u),sc=(u.m.size||1)*(u.giant?1.55:1);
    const ang=Math.random()*6.283,rad=(.55+Math.random()*.75)*sc;
    const sp=V3().set(p.x+Math.cos(ang)*rad, (.35+Math.random()*1.15)*sc, p.z+Math.sin(ang)*rad);
    // Volutes de fumée Nen colorée et légère autour du corps
    if(C.smoke)C.smoke(sp,1,fx.nen.c1,.38*sc,.18*sc);
    C.pfx(sp,{n:1,col:fx.nen.c1,col2:fx.nen.c2,sp:.45,up:2.1,g:-.8,drag:1.35,life:920,size:.12*sc});
   }
  }

  accAura+=dt;
  if(accAura>=.28){
   accAura=0;
   const alive=G.units.filter(u=>!u.dead&&u.m&&u.m.outer);
   if(alive.length){
    const u=alive[Math.floor(Math.random()*alive.length)];
    const E=elCol(u),p=C.upos(u),isUlt=u.en>=100;
    const ox=(Math.random()-.5)*1.2,oz=(Math.random()-.5)*1.2;
    C.pfx(V3().set(p.x+ox,.4+Math.random()*.9,p.z+oz),{
     n:isUlt?3:1,col:E.a,col2:E.b,sp:isUlt?1.6:.7,up:isUlt?2.8:1.5,g:-.6,drag:1.4,life:isUlt?850:950,size:isUlt?.16:.11
    });
    if((u.tpl.el==='feu'||u.tpl.el==='eau')&&Math.random()<.45&&C.mouthP){
     const mp=C.mouthP(u);
     C.pfx(mp,{n:1,col:E.b,col2:E.a,sp:.9,up:.7,g:u.tpl.el==='eau'?1.8:-.5,drag:1.8,life:680,size:.10});
    }
   }
  }

  accStat+=dt;
  if(accStat>=.36){
   accStat=0;
   for(let i=0;i<G.units.length;i++){
    const u=G.units[i];
    if(u.dead||!u.m||!u.eff||!u.eff.length)continue;
    const p=C.upos(u);
    const vus=window.etatsVus?etatsVus(u):u.eff.slice(0,2).map(e=>e.k);   // v296 : mêmes états que ceux d'index.html
    for(let j=0;j<vus.length;j++){
     const k=vus[j];
     if(k==='burn'){
      C.pfx(V3().set(p.x+(Math.random()-.5)*.9,1.0,p.z+(Math.random()-.5)*.9),{n:2,col:'#ff5a14',col2:'#ffd166',sp:1.1,up:2.6,g:-.8,drag:1.2,life:620,size:.15});
     }else if(k==='scandal'){
      C.pfx(V3().set(p.x+(Math.random()-.5)*.9,.8,p.z+(Math.random()-.5)*.9),{n:2,col:'#68e84a',col2:'#a855f7',sp:.9,up:2.0,g:-.5,drag:1.4,life:680,size:.14});
     }else if(k==='regen'){
      C.pfx(V3().set(p.x+(Math.random()-.5)*1.1,.5,p.z+(Math.random()-.5)*1.1),{n:2,col:'#6cf2a0',col2:'#eaffd0',sp:.8,up:2.4,g:-.4,drag:1.3,life:720,size:.13});
     }else if(k==='stun'){
      const a=t*4.5+i,h=2.3*(u.m.size||1);
      C.pfx(V3().set(p.x+Math.cos(a)*.55,h,p.z+Math.sin(a)*.55),{n:1,col:'#ffe46b',col2:'#ffffff',sp:.4,up:.5,g:0,drag:2.0,life:380,size:.16});
     }
    }
   }
  }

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
  patchPt,slash,beam,bolt,ring,wave,pillar,spikes,proj,meteor,nova,breath,charge,impact
 };
})();
