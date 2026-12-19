/* Braséro : vraies flammes peintes pour ses 4 attaques (Arène des Dragons, three.js r128).
   Fichier autonome (window.BraseroFeu), chargé après capacites3.js et branché par
   « if(window.BraseroFeu)BraseroFeu.init(__c=>eval(__c)) ». Sans lui, le jeu garde ses animations.
   Affichage seulement : aucune règle, aucun dégât, aucun tirage ne change ; les mouvements du dragon,
   les durées et le moment où les dégâts tombent (ap) sont recopiés des animations d'origine :
     - Crachat de braise (basic)   : ANIM['brasero.basic']          (même faceTo / poses / vol de 340 ms)
     - Déluge de flammes (special) : remplace danseDesBraises        (680 + 680 + 280 ms, dégâts à p=.745)
     - Enfer (ult)                 : remplace souffleDuRoiDragon     (500 + 720 + 280 ms, dégâts à p=.38)
                                     + SIG.brasero charge/fin des cinématiques longues (mêmes attentes)
     - Nova de Braise (special2)   : ANIM['brasero.special2']       (copie du minutage de « quake »)
   Rendu : UN seul objet (maillage instancié, 1 appel de dessin) partagé par toutes les flammes, créé une
   fois, posé dans la scène seulement quand des flammes vivent, retiré ensuite. Formes : langue de feu
   (bruit qui monte et s'effiloche, cœur blanc-jaune -> orange -> rouge sombre), boule de feu, lueur au
   sol, fumée sombre. Braises = particules du jeu (pfx). Lumière = lampe éclair du jeu (T3.fl). */
(()=>{
 'use strict';
 let H=null;                      // ponts vers le jeu (fonctions internes de index.html)
 const MAXI=700;                  // instances au plus (une seule géométrie, un seul matériau)
 const OPT=Math.floor(MAXI*.8);   // au-delà, les flammes « décor » (traînées, fumée de passage) sont refusées : la place reste aux impacts
 const ST={refus:0,refusOpt:0,max:0};
 const FL={mesh:null,geo:null,mat:null,list:[],run:false,lastTick:0,t:0,g:null,attr:null};

 /* ------------------------------------------------------------------ shader */
 const VS=`precision highp float;
 uniform mat4 modelViewMatrix,projectionMatrix;attribute vec3 position;attribute vec2 uv;
 attribute vec3 aPos;attribute vec3 aDir;attribute vec2 aSize;attribute vec4 aPar;
 varying vec2 vU;varying vec4 vP;
 void main(){
  vU=uv;vP=aPar;
  if(aPar.w>1.5&&aPar.w<2.5){
   vec3 w=aPos+vec3(position.x*aSize.x,0.,-position.y*aSize.y);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.);return;
  }
  vec4 c=modelViewMatrix*vec4(aPos,1.);
  if(c.z>-1.2){gl_Position=vec4(2.,2.,2.,1.);return;}
  float lim=min(1.,-c.z*.42/max(aSize.x,aSize.y));
  vec3 d=(modelViewMatrix*vec4(aDir,0.)).xyz;
  vec2 up=vec2(0.,1.);float L=length(d.xy),D=length(d);
  if(L>1e-4)up=d.xy/L;
  vec2 rt=vec2(up.y,-up.x);
  float anc=aPar.w<.5?.5:0.;
  float hh=aSize.y*(aPar.w<.5?max(.5,L/max(D,1e-4)):1.);
  c.xy+=(rt*position.x*aSize.x+up*(position.y+anc)*hh)*lim;
  gl_Position=projectionMatrix*c;
 }`;
 const FS=`precision highp float;
 uniform float uT;uniform sampler2D uN;varying vec2 vU;varying vec4 vP;
 float fbm(vec2 p){return texture2D(uN,p*.0625).r*.62+texture2D(uN,p*.129+vec2(.31,.17)).r*.38;}
 float fbF(vec2 p){return texture2D(uN,p*.22).r*.55+texture2D(uN,p*.47+vec2(.37,.11)).r*.3+texture2D(uN,p*1.03+vec2(.13,.71)).r*.15;}
 vec3 ramp(float h){
  vec3 c=mix(vec3(.22,.02,.01),vec3(.72,.08,.02),smoothstep(.0,.22,h));
  c=mix(c,vec3(1.,.36,.04),smoothstep(.18,.48,h));
  c=mix(c,vec3(1.,.72,.22),smoothstep(.45,.72,h));
  c=mix(c,vec3(1.,.96,.82),smoothstep(.72,.98,h));
  return c;}
 void main(){
  float sd=vP.x,ph=vP.y,A=vP.z,k=vP.w,t=uT+sd*17.;
  if(k<.5){
   // langue de feu peinte : bords rongés, filaments qui s'effilochent vers la pointe, bords rouge sombre
   float gr=step(8.,sd);sd-=gr*8.;
   float y=vU.y,x=vU.x-.5;
   float n1=fbm(vec2(sd*5.+y*2.6-t*1.6,sd*3.));
   float n1b=fbF(vec2(sd*2.+y*3.-t*2.4,sd*7.+1.3));
   x+=((n1-.5)*1.2+(n1b-.5)*.7)*y*y+sin(y*7.-t*4.+sd*6.)*.05*y;
   float base=mix(sqrt(clamp(y/.16,0.,1.)),1.,gr);
   float n5=fbF(vec2(sd*3.+x*2.,y*2.2-t*2.));
   float w=.48*base*pow(max(1.-y,0.),.75)*(.7+.6*n5);
   float n4=fbF(vec2(x*9.+sd*4.,y*3.4-t*4.6));
   float d=abs(x)/max(w,.001)+(n4-.5)*1.1*(.25+y);
   float body=1.-smoothstep(.45,1.,d);
   float n3=fbF(vec2(sd*7.+x*2.2,y*1.6-t*2.6));
   float fg=sin(x/max(w,.02)*5.+(n3-.5)*8.+sd*3.);
   float fm=mix(1.,smoothstep(-.25,.65,fg),smoothstep(.22,.7,y));
   float n2=fbF(vec2(x*7.+sd*9.,y*3.-t*4.));
   float er=.06+y*.6+ph*ph*.5;
   float cov=body*fm*smoothstep(er-.07,er+.07,n2*.85+(1.-d)*.35);
   float heat=clamp(pow(max(1.-d,0.),.9)*(1.12-y*1.)*(1.-ph*.45)*(.3+n2*.85+n4*.35),0.,1.);
   float a=smoothstep(0.,.25,cov)*A*smoothstep(.05,.45,heat);
   a*=mix(1.,smoothstep(0.,.18,y),gr);
   if(a<.01)discard;
   gl_FragColor=vec4(ramp(heat)*a,a*(1.-heat*.45));
  }else if(k<1.5){
   // boule : masse de flammes qui tourbillonne, cœur jaune-orange (pas de disque blanc), halo bruité
   vec2 p=vU-.5;float r=length(p)*2.,an=atan(p.y,p.x);
   float sw=an+r*2.2-t*2.5;
   float n=fbF(vec2(cos(sw)*1.4+sd*3.,sin(sw)*1.4+r*1.2-t*1.8));
   float m=fbF(vec2(an*5.+sd*2.,r*6.-t*5.));
   float R=.58+(n-.5)*.5+(m-.5)*.3-ph*.2;
   float cov=1.-smoothstep(R*.55,R,r);
   float heat=clamp((1.-r/max(R,.05)*.95)*(.7+n*.6)*cov,0.,1.);
   float hn=fbF(vec2(an*3.+sd,r*2.-t*2.));
   float halo=exp(-r*2.6)*.5*(1.-cov)*(.4+hn);
   float a=cov*A*smoothstep(.02,.3,heat+.15);if(a+halo*A<.01)discard;
   gl_FragColor=vec4(ramp(heat)*a+vec3(1.,.34,.05)*halo*A,a*(1.-heat*.5));
  }else if(k<2.5){
   vec2 p=vU-.5;float r=length(p)*2.;
   float n=fbm(p*7.+sd*3.+vec2(0.,t*.25));
   float cr=smoothstep(.55,.62,fbm(p*9.-sd*2.))*(1.-smoothstep(.3,.95,r));
   float g=1.-smoothstep(0.,1.,r);
   float v=(g*g*(.45+.7*n)+cr*.8)*A;
   if(v<.004)discard;
   gl_FragColor=vec4(mix(vec3(.9,.18,.02),vec3(1.,.55,.12),cr+g*.3)*v,0.);
  }else{
   vec2 p=vU-.5;float r=length(p)*2.;
   float n=fbm(p*3.2+sd*4.+vec2(0.,-t*.35));
   float a=(1.-smoothstep(.15,1.,r+(n-.5)*.7))*.6*A;
   if(a<.01)discard;
   gl_FragColor=vec4(vec3(.07,.045,.04)*a,a);
  }
 }`;

 // texture de bruit 64x64 qui se répète (bruit de valeur lissé, 2 octaves) : bien moins coûteux que du bruit calculé
 function bruit(){
  const N=64,G=16,v=new Float32Array(G*G);for(let i=0;i<G*G;i++)v[i]=Math.random();
  const d=new Uint8Array(N*N*4);
  const nz=(u,w,P)=>{const i=Math.floor(u),j=Math.floor(w),fx=u-i,fy=w-j,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
   const at=(x,y)=>v[(y%P)*G+(x%P)];const a=at(i,j),b=at(i+1,j),c=at(i,j+1),e=at(i+1,j+1);
   return a+(b-a)*sx+((c+(e-c)*sx)-(a+(b-a)*sx))*sy};
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,w=y/N;
   const n=nz(u*4,w*4,4)*.5+nz(u*8,w*8,8)*.3+nz(u*16,w*16,16)*.2;
   const k=(y*N+x)*4;d[k]=d[k+1]=d[k+2]=Math.round(n*255);d[k+3]=255}
  const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
 }
 function setup(){
  if(FL.mesh||!window.THREE)return;
  const base=new THREE.PlaneGeometry(1,1);
  const g=new THREE.InstancedBufferGeometry();
  g.setIndex(base.index);g.setAttribute('position',base.attributes.position);g.setAttribute('uv',base.attributes.uv);
  const mkA=(n)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(MAXI*n),n);a.setUsage(THREE.DynamicDrawUsage);return a};
  FL.attr={aPos:mkA(3),aDir:mkA(3),aSize:mkA(2),aPar:mkA(4)};
  for(const k in FL.attr)g.setAttribute(k,FL.attr[k]);
  g.instanceCount=0;
  const m=new THREE.RawShaderMaterial({uniforms:{uT:{value:0},uN:{value:bruit()}},vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,depthTest:true,
   side:THREE.DoubleSide,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
  // RawShaderMaterial : la clé du programme ne dépend pas des lumières ni du brouillard de la scène. Avec un
  // ShaderMaterial, chaque changement du nombre de lumières (cinématiques) recompilait le nuanceur (~150 ms figées).
  const me=new THREE.Mesh(g,m);me.frustumCulled=false;me.renderOrder=60;me.name='braseroFeu';me.userData.shared=true;
  FL.geo=g;FL.mat=m;FL.mesh=me;
 }

 /* ------------------------------------------------------------------ moteur */
 const ORD=[3,2,0,1];   // fumée, lueur au sol, langues, boules (ordre de dessin)
 function add(o){
  if(!H||!H.V())return null;
  if(FL.list.length>=MAXI){ST.refus++;return null}
  if(o.opt&&FL.list.length>=OPT){ST.refusOpt++;return null}
  const p=Object.assign({k:0,gr:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,dx:0,dy:1,dz:0,w:1,h:1,gw:0,gh:0,age:0,life:500,sd:Math.random(),a:1,up:0,drag:0,fin:.12,fout:.35,f:null,L:0,g:H.G()},o);
  FL.list.push(p);if(FL.list.length>ST.max)ST.max=FL.list.length;go();return p;
 }
 function go(){
  setup();
  const now=performance.now(),G=H.G();
  if(FL.run&&now-FL.lastTick<600&&FL.g===G){attach();return}
  if(FL.g!==G){FL.list=FL.list.filter(p=>p.g===G)}
  FL.g=G;FL.run=true;FL.lastTick=now;attach();loop();
 }
 function attach(){const T3=H.T3();if(FL.mesh&&T3&&T3.fx&&FL.mesh.parent!==T3.fx)T3.fx.add(FL.mesh)}
 function detach(){if(FL.mesh&&FL.mesh.parent)FL.mesh.parent.remove(FL.mesh);if(FL.geo)FL.geo.instanceCount=0}
 function loop(){
  const D=250;let last=0;const g=FL.g;
  // garde-fou : si le combat a été quitté pendant que des flammes vivaient (animations vidées), tout est retiré
  setTimeout(()=>{if(FL.run&&FL.g===g&&H.G()!==g&&performance.now()-FL.lastTick>1500){FL.list.length=0;FL.run=false;detach()}},2500);
  H.tw(D,p=>{const e=p*D,dt=e-last;last=e;tick(dt)},H.lin).then(()=>{
   if(FL.g!==g)return;
   if(FL.list.length&&H.G()===g)loop();else{FL.list.length=0;FL.run=false;detach()}
  });
 }
 const _v=[0,0,0];
 function tick(dt){
  FL.lastTick=performance.now();
  if(H.G()!==FL.g){FL.list.length=0;return}
  if(dt<=0)return;const s=dt/1000;FL.t+=s;FL.mat.uniforms.uT.value=FL.t%1000;
  const L=FL.list;let lx=0,ly=0,lz=0,li=0;
  for(let i=L.length-1;i>=0;i--){
   const p=L[i];p.age+=dt;
   if(p.age>=p.life){L.splice(i,1);continue}
   const ph=p.age/p.life;
   if(p.f){try{p.f(p,ph,s)}catch(e){p.f=null;console.error('braseroFeu',e)}}
   else{
    p.vy+=p.up*s;if(p.drag){const k=Math.max(0,1-p.drag*s);p.vx*=k;p.vy*=k;p.vz*=k}
    p.x+=p.vx*s;p.y+=p.vy*s;p.z+=p.vz*s;
   }
   p.w+=p.gw*s;p.h+=p.gh*s;
   if(p.L){const e=env(p,ph)*p.L;lx+=p.x*e;ly+=p.y*e;lz+=p.z*e;li+=e}
  }
  // tri par type (ordre de dessin) puis écriture des tampons
  const A=FL.attr,P=A.aPos.array,Dd=A.aDir.array,S=A.aSize.array,Q=A.aPar.array;let n=0;
  for(const k of ORD)for(const p of L){
   if(p.k!==k)continue;const ph=p.age/p.life,a=p.a*env(p,ph);if(a<=.003||p.w<=0||p.h<=0)continue;
   P[n*3]=p.x;P[n*3+1]=p.y;P[n*3+2]=p.z;
   let dx=p.dx,dy=p.dy,dz=p.dz;const dl=Math.hypot(dx,dy,dz)||1;Dd[n*3]=dx/dl;Dd[n*3+1]=dy/dl;Dd[n*3+2]=dz/dl;
   S[n*2]=p.w;S[n*2+1]=p.h;Q[n*4]=p.sd*13.7%1*7+(p.gr?8:0);Q[n*4+1]=ph;Q[n*4+2]=a;Q[n*4+3]=p.k;n++;
  }
  FL.geo.instanceCount=n;
  for(const k in A){A[k].needsUpdate=true}
  if(n)attach();
  const T3=H.T3();
  if(li>.05&&T3&&T3.fl){const I=Math.min(1.8,li*.6);if(T3.fl.intensity<I){T3.fl.color.set('#ff6a1a');T3.fl.position.set(lx/li,Math.max(1.2,ly/li),lz/li);T3.fl.intensity=I}}
 }
 function env(p,ph){if(ph<0)return 0;return (p.fin>0?Math.min(1,ph/p.fin):1)*(p.fout>0?Math.min(1,(1-ph)/p.fout):1)}
 const LOW=()=>{try{return H.QL()===0||innerWidth<900}catch(e){return false}};
 const R=(a,b)=>a+Math.random()*(b-a);
 const rs=()=>Math.random()-.5;

 /* ------------------------------------------------------------------ briques */
 function embers(pos,n,o={}){
  H.pfx(pos,Object.assign({n,col:'#ffcf6a',col2:'#ff3d00',sp:3.2,up:2.6,g:-1.5,drag:1.1,life:900,size:.11,spread:.3},o));
 }
 // gerbe de flammes qui jaillit en couronne autour d'un point (impact)
 function toCam(pos,d){const T3=H.T3();if(!T3||!T3.camera)return pos;const c=T3.camera.position,v=new THREE.Vector3(c.x-pos.x,0,c.z-pos.z);const l=v.length()||1;return{x:pos.x+v.x/l*d,y:pos.y,z:pos.z+v.z/l*d}}
 function impact(pos0,sc=1,o={}){
  // gerbe posée au pied de la cible, à peine avancée vers la caméra : le corps du dragon reste visible
  const g=H.G(),n=LOW()?4:7,pos=toCam(pos0,.3*sc);
  add({k:1,x:pos.x,y:pos.y,z:pos.z,w:1.2*sc,h:1.2*sc,gw:1.8*sc,gh:1.8*sc,life:170,fin:.05,fout:.8,a:.6,L:2,g});
  for(let i=0;i<n;i++){
   const a=i/n*6.283+R(-.4,.4),c=Math.cos(a),s=Math.sin(a),r=R(.3,.55)*sc;
   add({k:0,gr:1,x:pos.x+c*r,y:.03,z:pos.z+s*r,vx:c*1.2*sc,vy:R(.2,.6),vz:s*1.2*sc,drag:2.2,
    dx:c*R(.2,.6),dy:1,dz:s*R(.2,.6),w:R(.95,1.35)*sc,h:R(1.7,2.6)*sc,gh:1.2*sc,life:R(520,720),fin:.1,fout:.5,a:.7,g});
  }
  add({k:0,x:pos.x,y:Math.max(.05,pos.y-.8*sc),z:pos.z,vy:1.4,up:1,w:1.6*sc,h:3*sc,gh:1.5,life:600,fin:.08,fout:.55,a:.7,L:1,g});
  add({k:2,x:pos.x,y:.07,z:pos.z,w:3*sc,h:3*sc,life:o.glow||1000,fin:.05,fout:.6,a:.9,g});
  if(!LOW())for(let i=0;i<2;i++)add({k:3,x:pos.x+rs()*.6,y:pos.y+.9*sc,z:pos.z+rs()*.6,vy:R(.6,1),vx:rs()*.4,w:1.3*sc,h:1.3*sc,gw:1.2,gh:1.2,life:R(1200,1600),fin:.25,fout:.6,a:.55,g});
  embers(pos,LOW()?6:12,{sp:4.5,up:3.5,g:3,life:700,size:.12});
  embers(pos,LOW()?3:6,{sp:1.2,up:2.8,g:-2,life:1100,size:.09});
 }
 // boule de feu avec traînée effilochée : renvoie un objet à déplacer ; o.dir() pour l'orientation
 function ball(pos,sc=1,o={}){
  const g=H.G(),tr=o.trail||1;
  const b={sc,x:pos.x,y:pos.y,z:pos.z,vx:0,vy:0,vz:0,dead:false,parts:[],n:0,lt:0,ls:0};
  const core=add({k:1,x:pos.x,y:pos.y,z:pos.z,w:1.45*sc,h:1.45*sc,life:1e7,fin:0,fout:0,L:1.1*sc,g});
  b.parts.push(core);
  // traînée principale (langues longues vers l'arrière) + petites langues collées autour de la boule (arrière et côtés)
  const nt=LOW()?2:4;
  for(let i=0;i<nt;i++){const q=add({k:0,x:pos.x,y:pos.y,z:pos.z,w:(1.2-i*.12)*sc,h:(2.3+i*.6)*sc*tr,life:1e7,fin:0,fout:0,a:.92,g});if(q){q.ox=i?rs()*.8:0;q.oy=i?rs()*.6+.1:.05;q.oz=i?rs()*.8:0;b.parts.push(q)}}
  const nc=LOW()?2:3;
  for(let i=0;i<nc;i++){const q=add({k:0,x:pos.x,y:pos.y,z:pos.z,w:R(.55,.75)*sc,h:R(.9,1.2)*sc,life:1e7,fin:0,fout:0,a:.9,g});if(q){const a=i/nc*6.283;q.ox=Math.cos(a)*1.1;q.oy=.35+Math.sin(a)*.6;q.oz=Math.sin(a)*1.1;b.parts.push(q)}}
  b.move=(x,y,z,dt)=>{
   if(b.dead)return;
   const vx=x-b.x,vy=y-b.y,vz=z-b.z,l=Math.hypot(vx,vy,vz);
   if(l>1e-4){b.vx=vx/l;b.vy=vy/l;b.vz=vz/l}
   b.x=x;b.y=y;b.z=z;b.n++;
   for(const p of b.parts){if(!p)continue;p.x=x;p.y=y;p.z=z;p.dx=-b.vx+(p.ox||0)+rs()*.06;p.dy=-b.vy+(p.oy||0);p.dz=-b.vz+(p.oz||0)+rs()*.06}
   // langues laissées derrière, émises selon le temps (une toutes les ~30 ms, pas à chaque image : même rendu à 60 ou 120 Hz)
   const now=performance.now();
   if(now-b.lt>=(LOW()?60:30)){
    b.lt=now;
    add({opt:1,k:0,x:x-b.vx*.3*sc+rs()*.4*sc,y:y-b.vy*.3*sc+rs()*.4*sc,z:z-b.vz*.3*sc+rs()*.4*sc,vy:.7,up:1.2,dx:-b.vx+rs()*.9,dy:-b.vy+.4+rs()*.5,dz:-b.vz+rs()*.9,w:R(.55,.9)*sc,h:R(1.3,2.2)*sc*tr,gw:-.6*sc,life:R(300,480),fin:.05,fout:.75,a:.9,g});
    if(Math.random()<.7)embers({x,y,z},1,{sp:1.4,up:1.2,g:-1,life:R(500,800),size:.09,spread:.25*sc});
   }
   if(!LOW()&&now-b.ls>=110){b.ls=now;add({opt:1,k:3,x,y:y+.2,z,vy:.5,w:.8*sc,h:.8*sc,gw:.8,gh:.8,life:900,fin:.2,fout:.7,a:.3,g})}
  };
  b.kill=()=>{if(b.dead)return;b.dead=true;for(const p of b.parts)if(p){p.life=p.age+1}};
  return b;
 }
 // lumière d'ambiance tirée vers le rouge, comme moodLight de cinematiques.js
 function mood(tint,dimH,dimD){
  const T3=H.T3();const h0=T3.hemi?T3.hemi.intensity:1,d0=T3.dl?T3.dl.intensity:1,hc0=T3.hemi?T3.hemi.color.clone():null;
  if(T3.hemi){T3.hemi.intensity=h0*dimH;T3.hemi.color.lerp(new THREE.Color(tint),.55)}
  if(T3.dl)T3.dl.intensity=d0*dimD;
  return()=>{if(T3.hemi){T3.hemi.intensity=h0;if(hc0)T3.hemi.color.copy(hc0)}if(T3.dl)T3.dl.intensity=d0};
 }
 const zone=fs=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;fs.forEach(x=>{const p=H.upos(x);x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z)});
  if(!fs.length)return null;return{cx:(x0+x1)/2,cz:(z0+z1)/2,rx:Math.max(2.2,(x1-x0)/2+1.6),rz:Math.max(2.2,(z1-z0)/2+1.6)}};

 /* ------------------------------------------------------------------ 1. Crachat de braise */
 async function crachat(u,t,ap){
  const {faceTo,pose,jaw,upos,wp,mouthP,tw,lin,shake}=H;
  await faceTo(u,upos(t));await pose(u,{b:-.3},160);jaw(u,1);pose(u,{b:.3},90);
  const a=mouthP(u),to=wp(t,1.2),b=ball(a,1);
  try{
   await tw(340,p=>{const x=a.x+(to.x-a.x)*p,y=a.y+(to.y-a.y)*p+Math.sin(p*Math.PI)*.5,z=a.z+(to.z-a.z)*p;b.move(x,y,z);
    const s=1+Math.sin(p*20)*.1;if(b.parts[0])b.parts[0].w=b.parts[0].h=1.6*s},lin);
  }finally{b.kill()}
  jaw(u,0);
  impact(to,1);shake(190);ap();
 }

 /* ------------------------------------------------------------------ 2. Déluge de flammes */
 async function deluge(u,t,ap,ab,big){
  const {faceTo,pose,jaw,tw,easeOut,shake,flash,hopU,wp,center,foes,mouthP,side,upos}=H;
  const m=u.m,one=ab.t==='enemy'&&t&&!t.dead,tgt=one?wp(t,1.1):center(u),fs=one?[t]:foes(u),s=side(u);
  const restore=mood('#ff6020',.46,.44);
  let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
  const vol=[],sc=big?1.15:1;
  try{
   await faceTo(u,tgt);
   m.fly=1;jaw(u,1);pose(u,{b:-.3,r:-.85,l:-.85},320);
   // 1) Braséro monte et crache 3 boules de feu vers le ciel
   const up=[.12,.38,.62].map(k=>({k,b:null,a:null}));
   await tw(680,p=>{
    m.inner.position.y=Math.min(2.4,p*4);
    up.forEach(o=>{
     if(!o.b&&p>=o.k){o.a=mouthP(u);o.b=ball(o.a,.8)}
     if(o.b&&!o.b.dead){const q=Math.min(1,(p-o.k)/.3),x=o.a.x-s*q*1.5,y=o.a.y+q*6.5,z=o.a.z+q*.5;o.b.move(x,y,z);for(const r of o.b.parts)if(r)r.a=.95*(1-q*q);if(q>=1)o.b.kill()}
    });
   },easeOut);
   up.forEach(o=>o.b&&o.b.kill());
   pose(u,{b:.35,r:.5,l:.5},220);
   // 2) pluie de boules de feu en éventail sur chaque ennemi (vague du milieu = dégâts à p=.745, comme avant)
   // départ sous le bandeau du haut (y 6 à 7) et décalé vers la caméra : la chute en éventail reste visible ~340 ms
   const C=center(u),cam=H.T3().camera.position,O={x:C.x+s*2.6,y:6.6,z:C.z};
   const tel=innerWidth<900,bs=tel?1.25:1;
   const per=LOW()?2:3;
   fs.forEach((x,i)=>{
    const P=wp(x,1),cv=new THREE.Vector3(cam.x-P.x,0,cam.z-P.z).normalize();
    const lands=per===3?[.5+.04*i,.745,.86+.03*i]:[.6+.03*i,.745];
    lands.forEach((L,j)=>{
     const dz=j===1?0:rs()*1.2,dx=j===1?0:rs()*.8;
     const end={x:P.x+dx,y:Math.max(.4,P.y-.2),z:P.z+dz};
     const st={x:O.x+(P.x-O.x)*.35+cv.x*1.6+rs()*1.5,y:O.y+R(-.5,.6),z:O.z+(P.z-O.z)*.45+cv.z*1.6+rs()*1.2};
     vol.push({x,st,end,l0:Math.max(0,L-.5),l1:L,b:null,done:false,main:j===1});
    });
   });
   // quelques boules de plus entre les cibles : la pluie remplit le ciel
   const Z=zone(fs);if(Z)for(let i=0;i<(LOW()?2:5);i++){const L=R(.5,.98),end={x:Z.cx+rs()*Z.rx*1.4,y:.3,z:Z.cz+rs()*Z.rz*1.6};
    vol.push({st:{x:O.x+(end.x-O.x)*.35+rs()*2,y:O.y+R(-.5,1),z:O.z+(end.z-O.z)*.4+rs()*2},end,l0:L-.48,l1:L,b:null,done:false,main:false,deco:true})}
   await tw(680,p=>{
    vol.forEach(o=>{
     if(o.done||p<o.l0)return;
     if(!o.b)o.b=ball(o.st,(o.main?1.6:1.1)*sc*bs,{trail:1.5});
     const q=Math.min(1,(p-o.l0)/(o.l1-o.l0)),e=q*q*(.4+.6*q)/1;
     o.b.move(o.st.x+(o.end.x-o.st.x)*q,o.st.y+(o.end.y-o.st.y)*e,o.st.z+(o.end.z-o.st.z)*q);
     if(q>=1){o.done=true;o.b.kill();impact(o.end,(o.main?1.1:o.deco?.6:.8)*sc,{glow:o.main?1300:900})}
    });
    if(p>=.745&&!hit){doHit();flash('#ff4500');shake(big?880:620);fs.forEach(x=>hopU(x,big?1.05:.75,440))}
   });
   await tw(280,p=>{m.inner.position.y=2.4*(1-p)});
  }finally{vol.forEach(o=>o.b&&o.b.kill());doHit();H.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
 }

 /* ------------------------------------------------------------------ 3. Enfer (tourbillon de flammes) */
 function tornade(fs,dur,g){
  const z=zone(fs);if(!z)return;
  const N=LOW()?16:38;
  add({k:2,x:z.cx,y:.06,z:z.cz,w:z.rx*2.8,h:z.rz*2.8,life:dur+300,fin:.08,fout:.35,a:1,g});
  // langues larges et irrégulières qui s'enroulent en montant (le tourbillon de l'icône) : hauteur, angle,
  // vitesse et inclinaison tirés au hasard pour chaque langue, pour éviter les anneaux réguliers
  for(let i=0;i<N;i++){
   const h0=Math.random(),a0=R(0,6.283),rate=R(.26,.44),dl=R(0,dur*.12),wv=R(.8,1.25),tilt=R(.25,1.1),ws=R(1.5,3.5),sd=Math.random()*6.283;
   add({k:0,w:1,h:2,life:dur-dl,fin:.1,fout:.28,a:.92,g,L:i%10===0?.5:0,f:(p,ph,s)=>{
    const tt=p.age/1000,hf=(h0+tt*rate)%1,th=a0+hf*4.2+tt*3.2,r=.35+.75*hf;
    const cx=Math.cos(th),sz=Math.sin(th);
    p.x=z.cx+cx*r*z.rx;p.z=z.cz+sz*r*z.rz;p.y=.02+hf*5.2;
    const up=tilt+Math.sin(tt*ws+sd)*.35;
    p.dx=-sz+cx*.2;p.dz=cx+sz*.2;p.dy=up;     // langue couchée dans le sens du tourbillon, inclinaison qui varie
    p.w=(1.5+hf*.9)*wv*1.6;p.h=(2.3+hf*1.6)*wv;
    p.a=.92*Math.min(1,hf*7+.15)*Math.min(1,(1-hf)*2.5+.2);
   }});
  }
  // flammes de pied qui lèchent le sol de tout le camp (surtout côté caméra)
  const nb=LOW()?5:10;
  for(let i=0;i<nb;i++){const a=R(0,6.283),r=Math.sqrt(Math.random());
   add({k:0,gr:1,x:z.cx+Math.cos(a)*r*z.rx,y:.02,z:z.cz+Math.abs(Math.sin(a))*r*z.rz*1.1,w:R(1.5,2.2),h:R(2.2,3.4),gh:.4,dx:rs()*.5,dy:1,dz:rs()*.5,life:dur*R(.7,1),fin:.12,fout:.35,a:.85,g})}
  // couronne de fumée sombre au sommet et sur les bords, dès le début
  const ns=LOW()?3:6;
  for(let i=0;i<ns;i++){const a=i/ns*6.283+R(-.3,.3);
   add({k:3,x:z.cx+Math.cos(a)*z.rx*.9,y:R(4.2,5.8),z:z.cz+Math.sin(a)*z.rz*.7,vy:R(.4,.8),vx:Math.cos(a)*.5,vz:Math.sin(a)*.3,w:2.4,h:2.4,gw:1.1,gh:1.1,life:dur*R(.8,1),fin:.25,fout:.45,a:.75,g})}
  // fumée qui continue de monter + braises (une commande invisible qui émet pendant la durée)
  add({k:-1,life:dur,g,f:(p,ph,s)=>{
   if(Math.random()<(LOW()?.25:.5))embers({x:z.cx+rs()*z.rx*1.6,y:R(.5,5),z:z.cz+rs()*z.rz*1.6},1,{sp:2.2,up:3,g:-2.5,life:1100,size:.11});
   if(Math.random()<(LOW()?.05:.12)){const a=R(0,6.283);add({opt:1,k:3,x:z.cx+Math.cos(a)*z.rx*R(.4,1),y:R(4.8,6.5),z:z.cz+Math.sin(a)*z.rz*R(.4,.9),vy:R(.6,1.1),vx:rs()*.6,w:2.4,h:2.4,gw:1.4,gh:1.4,life:R(1400,1900),fin:.3,fout:.6,a:.7,g})}
   const T3=H.T3();if(T3&&T3.fl&&ph<.85){const I=1.8*Math.min(1,ph*6)*(1-ph);if(T3.fl.intensity<I){T3.fl.color.set('#ff5a14');T3.fl.position.set(z.cx,2.5,z.cz);T3.fl.intensity=I}}
  }});
 }
 async function enfer(u,t,ap,ab,big){
  const {faceTo,pose,jaw,tw,easeOut,easeIn,lin,shake,flash,hopU,center,foes,mouthP,upos}=H;
  const m=u&&u.m,tgt=(ab&&ab.t==='enemy'&&t&&!t.dead&&t.m?upos(t).clone().setY(1.2):center(u)),fs=(foes(u)||[]).filter(x=>x&&x.m);
  if(!m||!m.inner){ap();return}
  const restore=mood('#ff4810',.36,.32),g=H.G();
  let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
  let core=null,torn=false,lastJ=0;
  try{
   await faceTo(u,tgt);
   m.fly=1;const hSky=big?4.8:3.4;
   core=add({k:1,w:.2,h:.2,life:1e7,fin:0,fout:0,L:1.5,g})||{};
   pose(u,{b:-.48,r:-1.2,l:-1.2},420);jaw(u,1);
   // 1) Braséro s'élève, le feu de l'arène est aspiré dans sa gueule
   await tw(500,p=>{
    if(m.inner)m.inner.position.y=hSky*p;const mp=mouthP(u);
    core.x=mp.x;core.y=mp.y;core.z=mp.z;core.w=core.h=.3+(big?1.5:1.1)*p;
    if(Math.random()<(LOW()?.3:.75)){
     const a=R(0,6.283),r=3+(1-p)*3,sx=mp.x+Math.cos(a)*r,sy=mp.y+rs()*2.5,sz=mp.z+Math.sin(a)*r;
     add({k:0,x:sx,y:sy,z:sz,w:.5,h:1.2,life:300,fin:.1,fout:.5,g,f:(q,ph)=>{const M=mouthP(u),k=ph*ph;q.x=sx+(M.x-sx)*k;q.y=sy+(M.y-sy)*k;q.z=sz+(M.z-sz)*k;q.dx=sx-M.x;q.dy=sy-M.y;q.dz=sz-M.z;q.h=1.2*(1-ph*.6)}});
    }
   },easeOut);
   flash();shake(big?720:480);
   // 2) jet de flammes vers le camp adverse, qui devient un tourbillon de feu
   await tw(720,p=>{
    const mp=mouthP(u);core.x=mp.x;core.y=mp.y;core.z=mp.z;core.w=core.h=(big?1.8:1.4)*(1-p*.5);
    const Z=zone(fs)||{cx:tgt.x,cz:tgt.z};
    // jet : une langue longue toutes les ~45 ms (selon le temps, pas à chaque image), direction bruitée : pas d'anneaux
    const nw=performance.now();
    if(p<.75&&nw-lastJ>=(LOW()?95:45)){
     lastJ=nw;
     const f=Math.random(),dx=Z.cx-mp.x+rs()*1.5,dy=1.2-mp.y+rs()*.8,dz=Z.cz-mp.z+rs()*1.5,l=Math.hypot(dx,dy,dz)||1;
     add({k:0,x:mp.x+dx*f*.25,y:mp.y+dy*f*.25,z:mp.z+dz*f*.25,vx:dx/l*11,vy:dy/l*11,vz:dz/l*11,dx:-dx+rs()*2,dy:-dy+.8+rs(),dz:-dz+rs()*2,w:R(1.1,1.6)*(1+f*.6),h:R(2.8,3.8),gw:1.6,life:R(340,460),fin:.08,fout:.45,g,L:.2});
    }
    if(p>.15&&!torn){torn=true;tornade(fs,LOW()?1600:2300,g)}
    if(p>.38&&!hit){doHit();flash();shake(big?640:420);fs.forEach(x=>{if(!x||!x.m)return;hopU(x,big?1.5:1.1,520);impact(H.wp(x,1),1.05,{glow:1500})})}
   },lin);
   jaw(u,0);core.life=core.age+1;
   await tw(280,p=>{if(m.inner)m.inner.position.y=hSky*(1-p)},easeIn);
  }finally{doHit();if(core)core.life=core.age+1;try{H.jaw(u,0)}catch(e){}if(m){m.fly=0;if(m.inner)m.inner.position.y=0}try{restore()}catch(e){}}
 }
 // cinématiques longues : montée en puissance (charge) et embrasement final (fin), mêmes attentes qu'avant
 async function chargeLongue(u){
  const {jaw,wait,shake,upos,mouthP}=H,g=H.G(),P=upos(u);
  jaw(u,1);
  add({k:2,x:P.x,y:.06,z:P.z,w:7,h:7,life:1800,fin:.3,fout:.3,a:.9,g});
  for(let i=0;i<5;i++){
   const n=LOW()?5:9,r=1.4+i*.35;
   for(let j=0;j<n;j++){const a=j/n*6.283+i*.4,c=Math.cos(a),s=Math.sin(a);
    add({k:0,gr:1,x:P.x+c*r,y:.02,z:P.z+s*r,vy:.5,up:.6,dx:c*.25,dy:1,dz:s*.25,w:R(.6,.9),h:R(1.2,1.8)+i*.35,gh:.6,life:R(650,900),fin:.15,fout:.45,g,L:j===0?.6:0})}
   const M=mouthP(u);H.pfx(M,{n:LOW()?4:8,col:'#ffd166',col2:'#ff5a1f',inw:2.6,life:320,size:.16});
   shake(100);await wait(260);
  }
 }
 async function finLongue(u){
  const {wait,foes,upos}=H,g=H.G();
  (foes(u)||[]).forEach(x=>{if(!x||!x.m)return;const P=upos(x),n=LOW()?4:7;
   for(let i=0;i<n;i++)add({k:0,gr:i===0?1:0,x:P.x+rs()*.8,y:.02+i*.15,z:P.z+rs()*.8,vy:R(3,5),up:1,drag:.6,dx:rs()*.2,dy:1,dz:rs()*.2,w:R(.9,1.3),h:R(2.2,3.4),gh:1,life:R(700,1000),fin:.1,fout:.5,g,L:i===0?.8:0});
   add({k:2,x:P.x,y:.07,z:P.z,w:3,h:3,life:1100,fin:.05,fout:.6,g});
   embers({x:P.x,y:1,z:P.z},LOW()?4:8,{sp:1.5,up:5,g:-1,life:1200});
  });
  await wait(700);
 }

 /* ------------------------------------------------------------------ 4. Nova de Braise */
 async function nova(u,t,ap){
  const {side,runTo,faceTo,center,pose,wait,shake,foes,upos,hopU}=H;
  const s=side(u);await runTo(u,new THREE.Vector3(s*2,0,.3),300);await faceTo(u,center(u));
  await pose(u,{r:-1.7,l:-1.7,b:-.75},340);await wait(120);await pose(u,{r:0,l:0,b:.2},90);
  shake(1000);const fs=foes(u),g=H.G(),P=upos(u).clone();
  // couronne de flammes qui s'élargit sur le sol depuis Braséro, seulement dans le demi-cercle tourné vers
  // le camp ennemi (±80°) : elle ne passe plus sur ses propres alliés
  const far=Math.max(6,...fs.map(x=>Math.hypot(upos(x).x-P.x,upos(x).z-P.z)))+1.5;
  const Zc=zone(fs),aim=Zc?Math.atan2(Zc.cz-P.z,Zc.cx-P.x):(s>0?Math.PI:0),HA=1.396;
  const n=LOW()?10:18;
  for(let i=0;i<n;i++){const a=aim-HA+(i+.5)/n*2*HA+R(-.06,.06),c=Math.cos(a),sn=Math.sin(a),hv=R(.8,1.25);
   add({k:0,gr:1,w:1,h:1.6,life:700,fin:.08,fout:.5,a:.9,g,f:(p,ph)=>{const r=.6+far*(1-Math.pow(1-ph,2.2));p.x=P.x+c*r;p.z=P.z+sn*r;p.y=.02;p.dx=c*.5;p.dy=1;p.dz=sn*.5;p.w=(1.4+ph*1.2)*hv;p.h=(1.3+Math.sin(ph*3.14)*1.9)*hv}});
  }
  add({k:2,x:P.x,y:.06,z:P.z,w:5,h:5,life:900,fin:.05,fout:.6,g});
  // sur chaque ennemi : un petit vortex de flammes qui éclate en couronne
  fs.forEach(x=>{const Q=upos(x),m=LOW()?5:8,rot=Math.random()<.5?1:-1;
   for(let i=0;i<m;i++){const a0=i/m*6.283;
    add({k:0,gr:1,w:1,h:2,life:R(850,1050),fin:.1,fout:.45,a:.85,g,L:i===0?1:0,f:(p,ph)=>{const a=a0+rot*ph*4.8,r=.3+ph*1.15,c=Math.cos(a),sn=Math.sin(a);
     p.x=Q.x+c*r;p.z=Q.z+sn*r;p.y=.02+ph*.5;p.dx=c*.3-rot*sn*.65;p.dy=1;p.dz=sn*.3+rot*c*.65;p.w=1.4+ph*.6;p.h=(2+Math.sin(ph*3.14)*1.8)}});
   }
   add({k:1,x:Q.x,y:1,z:Q.z,w:1.2,h:1.2,gw:2,gh:2,life:170,fin:.05,fout:.8,a:.75,L:1.5,g});
   add({k:0,x:Q.x,y:.02,z:Q.z,vy:1.2,up:1,w:1.6,h:3.6,gh:1.2,life:750,fin:.1,fout:.5,g});
   add({k:2,x:Q.x,y:.07,z:Q.z,w:3.4,h:3.4,life:1200,fin:.05,fout:.6,g});
   if(!LOW())add({k:3,x:Q.x,y:2.2,z:Q.z,vy:.8,w:1.8,h:1.8,gw:1.2,gh:1.2,life:1500,fin:.3,fout:.6,a:.5,g});
   embers({x:Q.x,y:1,z:Q.z},LOW()?6:12,{sp:4,up:4,g:2.5,life:900});
  });
  await wait(170);ap();fs.forEach(x=>hopU(x,1,480));await wait(450);pose(u,{b:0},150);
 }

 /* ------------------------------------------------------------------ branchement */
 let ok=false;
 function init(ev){
  if(ok)return;
  try{
   H=ev(`({V:()=>V,G:()=>G,T3:()=>T3,QL:()=>QL,tw,wait,lin,easeOut,easeIn,faceTo,pose,jaw,upos,wp,mouthP,foes,center,side,shake,flash,hopU,runTo,pfx})`);
   const ANIM=ev('ANIM'),SIG=ev('SIG');
   ANIM['brasero.basic']=crachat;
   ANIM['brasero.special2']=nova;
   if(SIG)SIG.brasero=Object.assign({},SIG.brasero||{},{charge:chargeLongue,fin:finLongue});
   if(window.Cine&&Cine.pick){
    const p0=Cine.pick;
    Cine.pick=function(u,k,ab){
     try{
      if(u&&u.tpl&&u.tpl.id==='brasero'&&u.m&&ab&&H.V()&&!(u.giant||u.boss||u.tpl.boss)&&(k==='special'||k==='ult')){
       const big=k==='ult',f0=k==='ult'?enfer:deluge;
       const fn=(a,b,c)=>f0(a,b,c,ab,big);
       return (a,b,ap)=>fn(a,b,ap);
      }
     }catch(e){console.error('braseroFeu pick',e)}
     return p0.apply(this,arguments);
    };
   }
   ok=true;
  }catch(e){console.error('BraseroFeu.init',e)}
 }
 window.BraseroFeu={init,crachat,deluge,enfer,nova,chargeLongue,finLongue,_fl:FL,_st:ST};
})();
