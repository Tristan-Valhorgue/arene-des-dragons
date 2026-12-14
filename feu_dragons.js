/* Arène des Dragons : vraies flammes des dragons de feu (hors Braséro, qui garde brasero_feu.js).
   Fichier FABRIQUÉ par essais/feu/construire.py à partir de essais/feu/feu_<id>.js : ne pas l'éditer à la main.
   Affichage seulement : aucune règle de combat, mêmes durées et même moment des dégâts. */

/* ===== feu_moteur.js ===== */
/* Moteur de flammes commun aux dragons de feu (Arène des Dragons, three.js r128) : window.FeuMoteur.
   Tiré de brasero_feu.js (qui reste autonome et inchangé : Braséro n'utilise PAS ce moteur).
   Chargé après brasero_feu.js, puis chaque dragon : feu_<id>.js appelle FeuMoteur.dragon(id,{...}).
   Branché par « if(window.FeuMoteur)FeuMoteur.init(__c=>eval(__c)) » juste après BraseroFeu.init.
   Affichage seulement : aucune règle, aucun dégât, aucun tirage ne change. Chaque dragon recopie les
   mouvements, les durées et le moment des dégâts (ap) de son animation d'origine.
   Rendu : UN seul maillage instancié (1 appel de dessin) partagé par tous les dragons du moteur, créé une
   fois, posé dans la scène seulement quand des flammes vivent, retiré ensuite. Aucune lumière ajoutée
   (on prête la lampe éclair du jeu, T3.fl). Réglage graphismes bas (QL 0) : moins de flammes.
   Formes (k) : 0 langue de feu, 1 boule, 2 lueur au sol + fissures, 3 fumée, 4 lave (flaque / coulée),
   5 étincelle étirée, 6 anneau de feu au sol, 7 roche (bloc sombre veiné de lave, dessiné en dernier). Teintes (pal) : 0 orange, 1 rouge sombre, 2 blanc-jaune,
   3 bleu, 4 cendre, 5 vapeur (fumée claire ; flammes comme 0). */
(()=>{
 'use strict';
 let H=null;                      // ponts vers le jeu (fonctions internes de index.html)
 const MAXI=900;                  // instances au plus (une seule géométrie, un seul matériau)
 const OPT=Math.floor(MAXI*.8);   // au-delà, les flammes « décor » (o.opt) sont refusées : la place reste aux impacts
 const ST={refus:0,refusOpt:0,max:0,erreurs:0};
 const FL={mesh:null,geo:null,mat:null,list:[],run:false,lastTick:0,t:0,g:null,attr:null};
 let PAL=0;                       // teinte par défaut pendant un appel d'aide (voir kit)
 const LC=['#ff6a1a','#ff3a10','#ffb84a','#4a8cff','#ff7a3a','#ff6a1a'];

 /* ------------------------------------------------------------------ shader */
 const VS=`precision highp float;
 uniform mat4 modelViewMatrix,projectionMatrix;attribute vec3 position;attribute vec2 uv;
 attribute vec3 aPos;attribute vec3 aDir;attribute vec2 aSize;attribute vec4 aPar;
 varying vec2 vU;varying vec4 vP;
 void main(){
  vU=uv;vP=aPar;float k=aPar.w;
  if((k>1.5&&k<2.5)||(k>3.5&&k<4.5)||(k>5.5&&k<6.5)){
   // formes posées au sol : orientées par aDir.xz (par défaut comme avant : x vers la droite, y vers -z)
   vec2 f=vec2(0.,-1.);float l=length(aDir.xz);if(l>1e-3)f=aDir.xz/l;
   vec2 r=vec2(-f.y,f.x);
   vec2 o=r*position.x*aSize.x+f*position.y*aSize.y;
   vec3 w=aPos+vec3(o.x,0.,o.y);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.);return;
  }
  vec4 c=modelViewMatrix*vec4(aPos,1.);
  if(c.z>-1.2){gl_Position=vec4(2.,2.,2.,1.);return;}
  float lim=min(1.,-c.z*.42/max(aSize.x,aSize.y));
  vec3 d=(modelViewMatrix*vec4(aDir,0.)).xyz;
  vec2 up=vec2(0.,1.);float L=length(d.xy),D=length(d);
  if(L>1e-4)up=d.xy/L;
  vec2 rt=vec2(up.y,-up.x);
  float anc=k<.5?.5:0.;
  float st=(k<.5||(k>4.5&&k<5.5))?1.:0.;
  float hh=aSize.y*mix(1.,max(.5,L/max(D,1e-4)),st);
  c.xy+=(rt*position.x*aSize.x+up*(position.y+anc)*hh)*lim;
  gl_Position=projectionMatrix*c;
 }`;
 const FS=`precision highp float;
 uniform float uT;uniform sampler2D uN;varying vec2 vU;varying vec4 vP;
 float fbm(vec2 p){return texture2D(uN,p*.0625).r*.62+texture2D(uN,p*.129+vec2(.31,.17)).r*.38;}
 float fbF(vec2 p){return texture2D(uN,p*.22).r*.55+texture2D(uN,p*.47+vec2(.37,.11)).r*.3+texture2D(uN,p*1.03+vec2(.13,.71)).r*.15;}
 void pals(float pl,out vec3 c0,out vec3 c1,out vec3 c2,out vec3 c3,out vec3 c4){
  if(pl<.5||(pl>4.5)){c0=vec3(.22,.02,.01);c1=vec3(.72,.08,.02);c2=vec3(1.,.36,.04);c3=vec3(1.,.72,.22);c4=vec3(1.,.96,.82);}
  else if(pl<1.5){c0=vec3(.10,.01,.01);c1=vec3(.42,.02,.02);c2=vec3(.86,.12,.03);c3=vec3(1.,.42,.10);c4=vec3(1.,.78,.5);}
  else if(pl<2.5){c0=vec3(.36,.07,.01);c1=vec3(.92,.34,.05);c2=vec3(1.,.66,.16);c3=vec3(1.,.9,.5);c4=vec3(1.,1.,.94);}
  else if(pl<3.5){c0=vec3(.02,.03,.18);c1=vec3(.05,.16,.62);c2=vec3(.16,.46,1.);c3=vec3(.52,.82,1.);c4=vec3(.93,.98,1.);}
  else{c0=vec3(.09,.07,.06);c1=vec3(.36,.18,.12);c2=vec3(.78,.38,.16);c3=vec3(.96,.68,.42);c4=vec3(1.,.93,.82);}
 }
 vec3 ramp(float h,float pl){
  vec3 c0,c1,c2,c3,c4;pals(pl,c0,c1,c2,c3,c4);
  vec3 c=mix(c0,c1,smoothstep(.0,.22,h));
  c=mix(c,c2,smoothstep(.18,.48,h));
  c=mix(c,c3,smoothstep(.45,.72,h));
  c=mix(c,c4,smoothstep(.72,.98,h));
  return c;}
 void main(){
  float sd=vP.x,ph=vP.y,A=vP.z,k=vP.w;
  float pl=floor(sd/16.+.001);sd-=pl*16.;
  float gr=step(8.,sd);sd-=gr*8.;
  float t=uT+sd*17.;
  if(k<.5){
   // langue de feu peinte : bords rongés, filaments qui s'effilochent vers la pointe, bords sombres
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
   gl_FragColor=vec4(ramp(heat,pl)*a,a*(1.-heat*.45));
  }else if(k<1.5){
   // boule : masse de flammes qui tourbillonne, cœur chaud, halo bruité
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
   gl_FragColor=vec4(ramp(heat,pl)*a+ramp(.42,pl)*halo*A,a*(1.-heat*.5));
  }else if(k<2.5){
   // lueur au sol + fissures (additif)
   vec2 p=vU-.5;float r=length(p)*2.;
   float n=fbm(p*7.+sd*3.+vec2(0.,t*.25));
   float cr=smoothstep(.55,.62,fbm(p*9.-sd*2.))*(1.-smoothstep(.3,.95,r));
   float g=1.-smoothstep(0.,1.,r);
   float v=(g*g*(.45+.7*n)+cr*.8)*A;
   if(v<.004)discard;
   gl_FragColor=vec4(mix(ramp(.36,pl)*1.15,ramp(.64,pl),clamp(cr+g*.3,0.,1.))*v,0.);
  }else if(k<3.5){
   // fumée (teinte selon pal : 4 cendre grise, 5 vapeur claire, sinon sombre)
   vec2 p=vU-.5;float r=length(p)*2.;
   float n=fbm(p*3.2+sd*4.+vec2(0.,-t*.35));
   float a=(1.-smoothstep(.15,1.,r+(n-.5)*.7))*(pl>4.5?.72:.6)*A;
   if(a<.01)discard;
   vec3 sc=vec3(.07,.045,.04);
   if(pl>4.5)sc=vec3(.98,.97,.96)*(.86+.16*n);   // vapeur : blanche (lisible sur le sable clair)else if(pl>3.5)sc=vec3(.2,.18,.17)*(.8+.4*n);else if(pl>2.5)sc=vec3(.05,.06,.1);
   gl_FragColor=vec4(sc*a,a);
  }else if(k<4.5){
   // lave : croûte sombre, veines incandescentes qui se figent avec l'âge (ph), bords irréguliers
   vec2 p=vU-.5;float r=length(p)*2.;
   float n=fbm(p*4.+sd*3.);
   float edge=1.-smoothstep(.62,1.,r+(n-.5)*.55);
   if(edge<.01)discard;
   float cr=fbF(vec2(p.x*3.+sd*2.,p.y*3.-t*.06));
   float vein=1.-smoothstep(.0,.07+.05*(1.-ph),abs(cr-.5));
   float flow=fbm(p*6.-vec2(t*.2,t*.12)+sd);
   float heat=clamp(((1.-r)*.45+vein*.85+flow*.25)*(1.-ph*.7)+.12*(1.-ph),0.,1.);
   vec3 crust=vec3(.07,.035,.025)*(.6+.6*flow);
   vec3 c=mix(crust,ramp(heat,pl)*1.1,smoothstep(.28,.62,heat));
   float a=edge*A;
   gl_FragColor=vec4(c*a,a*(.92-.4*smoothstep(.4,.9,heat)));
  }else if(k<5.5){
   // étincelle étirée dans le sens de sa vitesse (additif)
   vec2 p=(vU-.5)*2.;float d=length(vec2(p.x,p.y*.9));
   float a=exp(-d*d*5.)*A;if(a<.01)discard;
   gl_FragColor=vec4(ramp(.7+.3*(1.-d),pl)*a*1.5,0.);
  }else if(k<6.5){
   // anneau de feu au sol (additif) : bande bruitée vers le bord du carré
   vec2 p=vU-.5;float r=length(p)*2.,an=atan(p.y,p.x);
   float n=fbF(vec2(an*2.5+sd*5.,r*3.-t*2.));
   float b=abs(r-.8+(n-.5)*.16);
   float band=1.-smoothstep(0.,.1+.08*n,b);
   float v=band*A*(.55+.7*n)*(1.-smoothstep(.97,1.,r));
   if(v<.004)discard;
   gl_FragColor=vec4(ramp(.5+.45*band*n,pl)*v*1.2,0.);
  }else{
   // roche : bloc sombre aux bords bosselés, éclairé par le haut, veines de lave qui refroidissent avec l'âge (ph)
   vec2 p=vU-.5;float r=length(p)*2.,an=atan(p.y,p.x);
   float n=fbm(vec2(cos(an),sin(an))*1.7+sd*5.);
   float R=.8+(n-.5)*.4;
   float edge=1.-smoothstep(R-.07,R,r);
   if(edge<.01)discard;
   float cr=fbF(p*3.6+sd*3.);
   float vein=1.-smoothstep(0.,.05+.03*(1.-ph),abs(cr-.5));
   float shade=.3+.7*clamp(.55-p.x*.5+p.y*.9,0.,1.);
   vec3 rk=vec3(.11,.075,.06)*shade*(.7+.6*fbm(p*6.+sd*2.));
   vec3 c=mix(rk,ramp(.78,pl),vein*(1.-ph*.7)*.95);
   float a=edge*A;
   gl_FragColor=vec4(c*a,a);
  }
 }`;

 // texture de bruit 64x64 qui se répète (bruit de valeur lissé, 3 octaves)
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
  // RawShaderMaterial : le programme ne dépend ni des lumières ni du brouillard (pas de recompilation en cinématique)
  const m=new THREE.RawShaderMaterial({uniforms:{uT:{value:0},uN:{value:bruit()}},vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,depthTest:true,
   side:THREE.DoubleSide,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
  const me=new THREE.Mesh(g,m);me.frustumCulled=false;me.renderOrder=61;me.name='feuMoteur';
  FL.geo=g;FL.mat=m;FL.mesh=me;
 }

 /* ------------------------------------------------------------------ boucle */
 const ORD=[3,4,2,6,0,5,1,7];   // fumée, lave, lueur, anneau, langues, étincelles, boules, roches (ordre de dessin)
 function add(o){
  if(!H||!H.V())return null;
  if(FL.list.length>=MAXI){ST.refus++;return null}
  if(o.opt&&FL.list.length>=OPT){ST.refusOpt++;return null}
  const p=Object.assign({k:0,gr:0,pal:PAL,x:0,y:0,z:0,vx:0,vy:0,vz:0,dx:0,dy:1,dz:0,w:1,h:1,gw:0,gh:0,age:0,life:500,sd:Math.random(),a:1,up:0,drag:0,fin:.12,fout:.35,f:null,L:0,g:H.G()},o);
  if(p.k>=2&&p.k!==3&&p.k!==5&&o.dy===undefined)p.dy=0;   // formes au sol : orientation par défaut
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
 function vider(){FL.list.length=0;FL.run=false;detach()}
 function loop(){
  const D=250;let last=0;const g=FL.g;
  // garde-fou : combat quitté pendant que des flammes vivaient (animations vidées) -> tout est retiré
  setTimeout(()=>{if(FL.run&&FL.g===g&&H.G()!==g&&performance.now()-FL.lastTick>1500)vider()},2500);
  H.tw(D,p=>{const e=p*D,dt=e-last;last=e;tick(dt)},H.lin).then(()=>{
   if(FL.g!==g)return;
   if(FL.list.length&&H.G()===g)loop();else vider();
  });
 }
 function tick(dt){
  FL.lastTick=performance.now();
  if(H.G()!==FL.g){FL.list.length=0;return}
  if(dt<=0)return;const s=dt/1000;FL.t+=s;FL.mat.uniforms.uT.value=FL.t%1000;
  const L=FL.list;let lx=0,ly=0,lz=0,li=0,lb=0,lp=0;
  for(let i=L.length-1;i>=0;i--){
   const p=L[i];p.age+=dt;
   if(p.age>=p.life){L.splice(i,1);continue}
   const ph=p.age/p.life;
   if(p.f){try{const o=PAL;PAL=p.pal;p.f(p,ph,s);PAL=o}catch(e){p.f=null;ST.erreurs++;console.error('feuMoteur',e)}}
   else{
    p.vy+=p.up*s;if(p.drag){const k=Math.max(0,1-p.drag*s);p.vx*=k;p.vy*=k;p.vz*=k}
    p.x+=p.vx*s;p.y+=p.vy*s;p.z+=p.vz*s;
    if(p.k===5){p.dx=p.vx;p.dy=p.vy;p.dz=p.vz}
   }
   p.w+=p.gw*s;p.h+=p.gh*s;
   if(p.L){const e=env(p,ph)*p.L;lx+=p.x*e;ly+=p.y*e;lz+=p.z*e;li+=e;if(e>lb){lb=e;lp=p.pal}}
  }
  const A=FL.attr,P=A.aPos.array,Dd=A.aDir.array,S=A.aSize.array,Q=A.aPar.array;let n=0;
  for(const k of ORD)for(const p of L){
   if(p.k!==k)continue;const ph=p.age/p.life,a=p.a*env(p,ph);if(a<=.003||p.w<=0||p.h<=0)continue;
   P[n*3]=p.x;P[n*3+1]=p.y;P[n*3+2]=p.z;
   const dx=p.dx,dy=p.dy,dz=p.dz,dl=Math.hypot(dx,dy,dz)||1;Dd[n*3]=dx/dl;Dd[n*3+1]=dy/dl;Dd[n*3+2]=dz/dl;
   const pl=Math.max(0,Math.min(5,Math.round(p.pal||0)));
   S[n*2]=p.w;S[n*2+1]=p.h;Q[n*4]=p.sd*13.7%1*7+(p.gr?8:0)+pl*16;Q[n*4+1]=ph;Q[n*4+2]=a;Q[n*4+3]=p.k;n++;
  }
  FL.geo.instanceCount=n;
  // n'envoyer à la carte graphique que les n places utilisées (pas les 900 à chaque image)
  for(const k in A){const at=A[k];if(at.updateRange){at.updateRange.offset=0;at.updateRange.count=Math.max(1,n)*at.itemSize}at.needsUpdate=true}
  if(n)attach();
  const T3=H.T3();
  if(li>.05&&T3&&T3.fl){const I=Math.min(1.8,li*.6);if(T3.fl.intensity<I){T3.fl.color.set(LC[lp]||LC[0]);T3.fl.position.set(lx/li,Math.max(1.2,ly/li),lz/li);T3.fl.intensity=I}}
 }
 function env(p,ph){if(ph<0)return 0;return (p.fin>0?Math.min(1,ph/p.fin):1)*(p.fout>0?Math.min(1,(1-ph)/p.fout):1)}
 const LOW=()=>{try{return H.QL()===0}catch(e){return false}};
 const R=(a,b)=>a+Math.random()*(b-a);
 const rs=()=>Math.random()-.5;
 const n2=(a,b)=>LOW()?a:b;   // nombre selon le réglage graphismes

 /* ------------------------------------------------------------------ placement */
 const V=(x,y,z)=>new THREE.Vector3(x,y,z);
 function versCam(pos,d){const c=H.T3().camera.position,vx=c.x-pos.x,vz=c.z-pos.z,l=Math.hypot(vx,vz)||1;return{x:pos.x+vx/l*d,y:pos.y,z:pos.z+vz/l*d}}
 function zone(fs){if(!fs||!fs.length)return null;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;fs.forEach(x=>{const p=H.upos(x);x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z)});
  return{cx:(x0+x1)/2,cz:(z0+z1)/2,rx:Math.max(2.2,(x1-x0)/2+1.6),rz:Math.max(2.2,(z1-z0)/2+1.6)}}
 const sol=u=>{const p=H.upos(u);return V(p.x,0,p.z)};
 const corps=(u,h=1)=>H.wp(u,h);
 const gueule=u=>H.mouthP(u);
 // cibles réelles d'une attaque, comme les cinématiques : cible unique vivante, sinon tout le camp adverse
 const cibles=(u,t,ab)=>ab&&ab.t==='enemy'&&t&&!t.dead?[t]:H.foes(u);

 /* ------------------------------------------------------------------ briques */
 function braises(pos,n,o={}){
  H.pfx(pos,Object.assign({n,col:'#ffcf6a',col2:'#ff3d00',sp:3.2,up:2.6,g:-1.5,drag:1.1,life:900,size:.11,spread:.3},o));
 }
 function langue(pos,o={}){
  const d=o.dir||[0,1,0];
  return add(Object.assign({k:0,x:pos.x,y:pos.y,z:pos.z,dx:d[0],dy:d[1],dz:d[2],w:1,h:2,life:600,fin:.1,fout:.45},o));
 }
 function lueur(pos,r=1.5,o={}){return add(Object.assign({k:2,x:pos.x,y:.06,z:pos.z,w:r*2,h:r*2,life:1000,fin:.05,fout:.6,a:.9},o))}
 function fumee(pos,n=2,o={}){
  if(LOW()&&!o.toujours)n=Math.ceil(n/2);const r=[];
  for(let i=0;i<n;i++)r.push(add(Object.assign({k:3,x:pos.x+rs()*.6,y:pos.y,z:pos.z+rs()*.6,vy:R(.6,1),vx:rs()*.4,w:1.3,h:1.3,gw:1.2,gh:1.2,life:R(1200,1600),fin:.25,fout:.6,a:.55},o)));
  return r;
 }
 // étincelles étirées (dans le maillage du moteur) : o.sp vitesse, o.up vitesse verticale, o.grav gravité, o.taille, o.life
 function etincelles(pos,n,o={}){
  const sp=o.sp||5,r=[],ts=o.taille||1,vie=o.life||520;n=LOW()?Math.ceil(n/2):n;
  for(let i=0;i<n;i++){const a=R(0,6.283),e=R(.2,1),vx=Math.cos(a)*sp*e+(o.vx||0),vz=Math.sin(a)*sp*e+(o.vz||0),vy=R(.5,1.3)*(o.up===undefined?sp*.8:o.up);
   r.push(add({k:5,pal:o.pal===undefined?PAL:o.pal,x:pos.x,y:pos.y,z:pos.z,vx,vy,vz,dx:vx,dy:vy,dz:vz,up:-(o.grav===undefined?7:o.grav),drag:o.drag||.8,w:.09*ts,h:R(.35,.6)*ts,life:vie*R(.75,1.25),fin:.05,fout:.5,a:o.a||1,opt:1}))}
  return r;
 }
 function flaque(pos,r=1.6,o={}){
  const g=H.G(),out=[];
  out.push(add(Object.assign({k:4,x:pos.x,y:.05,z:pos.z,w:r*2,h:r*2*R(.8,1),dx:rs(),dz:rs(),life:1600,fin:.12,fout:.35,a:1,g},o)));
  out.push(add({k:2,x:pos.x,y:.07,z:pos.z,w:r*3,h:r*3,life:(o.life||1600)*.9,fin:.1,fout:.5,a:.8,g}));
  const nb=o.langues===undefined?n2(2,4):o.langues;
  for(let i=0;i<nb;i++){const a=R(0,6.283),q=R(.1,.7)*r;
   out.push(add({k:0,gr:1,x:pos.x+Math.cos(a)*q,y:.03,z:pos.z+Math.sin(a)*q,w:R(.5,.8)*r*.6,h:R(.9,1.5)*r*.6,dx:rs()*.3,dy:1,dz:rs()*.3,life:R(500,900),fin:.15,fout:.5,a:.85,g,opt:1}))}
  return out;
 }
 // coulée de lave qui avance de a vers b pendant o.dur ms (bande au sol + front de flammes)
 function coulee(a,b,o={}){
  const g=H.G(),dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L,W=o.larg||1.2,dur=o.dur||500,vie=o.life||1500,res=[];
  const n=Math.max(3,Math.round(L/(W*.9)));
  for(let i=0;i<n;i++){const f=(i+.5)/n,t0=f*dur;
   res.push(add({k:4,x:a.x+dx*f,y:.05+i*.001,z:a.z+dz*f,dx:ux+rs()*.15,dz:uz+rs()*.15,w:W*R(.9,1.15),h:L/n*1.7,life:vie+dur-t0,age:-t0,fin:.06,fout:.3,a:1,g}));
  }
  // le front : une langue qui court au bout de la coulée
  res.push(add({k:0,gr:1,w:W*.9,h:W*1.6,life:dur+200,fin:.1,fout:.4,a:.9,g,L:.6,f:(p,ph)=>{const q=Math.min(1,p.age/dur);p.x=a.x+dx*q;p.z=a.z+dz*q;p.y=.03;p.dx=ux*.4;p.dz=uz*.4;p.dy=1}}));
  return res;
 }
 // colonne de feu qui jaillit du sol (langues empilées + boule au pied + fumée au sommet)
 function colonne(pos,h=5,o={}){
  const g=H.G(),sc=o.sc||1,vie=o.life||900,res=[];
  const n=n2(3,6);
  for(let i=0;i<n;i++){const f=i/n;
   res.push(add({k:0,gr:i===0?1:0,x:pos.x+rs()*.3*sc,y:.02+f*h*.55,z:pos.z+rs()*.3*sc,vy:R(1,2.5),up:1.5,drag:.5,dx:rs()*.15,dy:1,dz:rs()*.15,w:(1.5-f*.5)*sc,h:(h*.55)*R(.8,1.1),gh:1,life:vie*R(.8,1),fin:.08,fout:.45,a:.92,g,L:i===0?1:0}))}
  res.push(add({k:1,x:pos.x,y:.5*sc,z:pos.z,w:1.4*sc,h:1.4*sc,gw:2*sc,gh:2*sc,life:200,fin:.05,fout:.8,a:.7,g}));
  if(o.fumee!==false&&!LOW())res.push(...fumee({x:pos.x,y:h*.9,z:pos.z},2,{w:1.6*sc,h:1.6*sc,vy:R(.8,1.2),g,pal:o.palFumee===undefined?PAL:o.palFumee}));
  res.push(lueur(pos,1.6*sc,{life:vie+300,g}));
  return res;
 }
 // mur de flammes au sol entre deux points
 function mur(a,b,o={}){
  const g=H.G(),dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1,n=Math.max(2,Math.round(L/(LOW()?1.1:.65))),hh=o.haut||2.4,vie=o.life||900,res=[];
  for(let i=0;i<n;i++){const f=(i+.5)/n,dl=(o.vague||0)*f;
   res.push(add({k:0,gr:1,x:a.x+dx*f+rs()*.2,y:.02,z:a.z+dz*f+rs()*.2,dx:rs()*.3,dy:1,dz:rs()*.3,w:R(.9,1.3)*(o.larg||1),h:hh*R(.8,1.2),gh:.4,life:vie*R(.85,1),age:-dl,fin:.12,fout:.4,a:.9,g,L:i===Math.floor(n/2)?.6:0}))}
  const c={x:(a.x+b.x)/2,z:(a.z+b.z)/2};
  res.push(add({k:2,x:c.x,y:.06,z:c.z,dx:dx,dz:dz,w:2.2,h:L+1.5,life:vie+200,fin:.08,fout:.5,a:.85,g}));
  return res;
 }
 // anneau de feu au sol qui s'élargit de r0 à r1 (+ couronne de langues qui suit le bord, sauf o.langues:0)
 function anneau(pos,r0=.5,r1=4,o={}){
  const g=H.G(),vie=o.life||700,res=[];
  res.push(add({k:6,x:pos.x,y:.08,z:pos.z,w:r0*2.5,h:r0*2.5,life:vie,fin:.05,fout:.5,a:1,g,f:(p,ph)=>{const r=r0+(r1-r0)*(1-Math.pow(1-ph,2.2));p.w=p.h=r*2.5}}));
  const n=o.langues===undefined?n2(8,14):o.langues;
  const a0=o.de===undefined?0:o.de,a1=o.a===undefined?6.283:o.a;
  for(let i=0;i<n;i++){const an=a0+(i+.5)/n*(a1-a0)+R(-.05,.05),c=Math.cos(an),sn=Math.sin(an),hv=R(.8,1.2)*(o.haut||1);
   res.push(add({k:0,gr:1,w:1,h:1.6,life:vie,fin:.08,fout:.5,a:.9,g,f:(p,ph)=>{const r=r0+(r1-r0)*(1-Math.pow(1-ph,2.2));p.x=pos.x+c*r;p.z=pos.z+sn*r;p.y=.02;p.dx=c*.5;p.dy=1;p.dz=sn*.5;p.w=(1+ph*1)*hv;p.h=(1.1+Math.sin(ph*3.14)*1.6)*hv}}))}
  return res;
 }
 // gerbe de flammes au pied d'une cible (impact), à peine avancée vers la caméra : le corps reste visible
 function impact(pos0,sc=1,o={}){
  const g=H.G(),n=n2(4,7),pos=versCam(pos0,.3*sc);
  add({k:1,x:pos.x,y:pos.y,z:pos.z,w:1.2*sc,h:1.2*sc,gw:1.8*sc,gh:1.8*sc,life:170,fin:.05,fout:.8,a:.6,L:2,g});
  for(let i=0;i<n;i++){
   const a=i/n*6.283+R(-.4,.4),c=Math.cos(a),s=Math.sin(a),r=R(.3,.55)*sc;
   add({k:0,gr:1,x:pos.x+c*r,y:.03,z:pos.z+s*r,vx:c*1.2*sc,vy:R(.2,.6),vz:s*1.2*sc,drag:2.2,
    dx:c*R(.2,.6),dy:1,dz:s*R(.2,.6),w:R(.95,1.35)*sc,h:R(1.7,2.6)*sc,gh:1.2*sc,life:R(520,720),fin:.1,fout:.5,a:.7,g});
  }
  add({k:0,x:pos.x,y:Math.max(.05,pos.y-.8*sc),z:pos.z,vy:1.4,up:1,w:1.6*sc,h:3*sc,gh:1.5,life:600,fin:.08,fout:.55,a:.7,L:1,g});
  add({k:2,x:pos.x,y:.07,z:pos.z,w:3*sc,h:3*sc,life:o.glow||1000,fin:.05,fout:.6,a:.9,g});
  if(!LOW()&&o.fumee!==false)for(let i=0;i<2;i++)add({k:3,x:pos.x+rs()*.6,y:pos.y+.9*sc,z:pos.z+rs()*.6,vy:R(.6,1),vx:rs()*.4,w:1.3*sc,h:1.3*sc,gw:1.2,gh:1.2,life:R(1200,1600),fin:.25,fout:.6,a:.55,g,pal:o.palFumee===undefined?PAL:o.palFumee});
  braises(pos,n2(6,12),Object.assign({sp:4.5,up:3.5,g:3,life:700,size:.12},o.braises||{}));
  braises(pos,n2(3,6),Object.assign({sp:1.2,up:2.8,g:-2,life:1100,size:.09},o.braises||{}));
 }
 // boule de feu avec traînée effilochée : objet à déplacer (b.move(x,y,z)), à tuer (b.kill()) ; o.trail = longueur de traînée
 function boule(pos,sc=1,o={}){
  const g=H.G(),tr=o.trail||1,pal=o.pal===undefined?PAL:o.pal;
  const b={sc,x:pos.x,y:pos.y,z:pos.z,vx:0,vy:0,vz:0,dead:false,parts:[],n:0,lt:0,ls:0,pal};
  const core=add({k:1,pal,x:pos.x,y:pos.y,z:pos.z,w:1.45*sc,h:1.45*sc,life:1e7,fin:0,fout:0,L:o.L===undefined?1.1*sc:o.L,g});
  b.parts.push(core);
  const nt=n2(2,4);
  for(let i=0;i<nt;i++){const q=add({k:0,pal,x:pos.x,y:pos.y,z:pos.z,w:(1.2-i*.12)*sc,h:(2.3+i*.6)*sc*tr,life:1e7,fin:0,fout:0,a:.92,g});if(q){q.ox=i?rs()*.8:0;q.oy=i?rs()*.6+.1:.05;q.oz=i?rs()*.8:0;b.parts.push(q)}}
  const nc=n2(2,3);
  for(let i=0;i<nc;i++){const q=add({k:0,pal,x:pos.x,y:pos.y,z:pos.z,w:R(.55,.75)*sc,h:R(.9,1.2)*sc,life:1e7,fin:0,fout:0,a:.9,g});if(q){const a=i/nc*6.283;q.ox=Math.cos(a)*1.1;q.oy=.35+Math.sin(a)*.6;q.oz=Math.sin(a)*1.1;b.parts.push(q)}}
  b.move=(x,y,z)=>{
   if(b.dead)return;
   const vx=x-b.x,vy=y-b.y,vz=z-b.z,l=Math.hypot(vx,vy,vz);
   if(l>1e-4){b.vx=vx/l;b.vy=vy/l;b.vz=vz/l}
   b.x=x;b.y=y;b.z=z;b.n++;
   for(const p of b.parts){if(!p)continue;p.x=x;p.y=y;p.z=z;p.dx=-b.vx+(p.ox||0)+rs()*.06;p.dy=-b.vy+(p.oy||0);p.dz=-b.vz+(p.oz||0)+rs()*.06}
   // langues laissées derrière, émises selon le temps (même rendu à 60 ou 120 Hz)
   const now=performance.now(),o2=PAL;PAL=pal;
   if(o.trainee!==false&&now-b.lt>=(LOW()?60:30)){
    b.lt=now;
    add({opt:1,k:0,x:x-b.vx*.3*sc+rs()*.4*sc,y:y-b.vy*.3*sc+rs()*.4*sc,z:z-b.vz*.3*sc+rs()*.4*sc,vy:.7,up:1.2,dx:-b.vx+rs()*.9,dy:-b.vy+.4+rs()*.5,dz:-b.vz+rs()*.9,w:R(.55,.9)*sc,h:R(1.3,2.2)*sc*tr,gw:-.6*sc,life:R(300,480),fin:.05,fout:.75,a:.9,g});
    if(Math.random()<.7)braises({x,y,z},1,{sp:1.4,up:1.2,g:-1,life:R(500,800),size:.09,spread:.25*sc});
   }
   if(o.fumee!==false&&!LOW()&&now-b.ls>=110){b.ls=now;add({opt:1,k:3,x,y:y+.2,z,vy:.5,w:.8*sc,h:.8*sc,gw:.8,gh:.8,life:900,fin:.2,fout:.7,a:.3,g,pal:o.palFumee===undefined?pal:o.palFumee})}
   PAL=o2;
  };
  b.kill=()=>{if(b.dead)return;b.dead=true;for(const p of b.parts)if(p){p.life=p.age+1}};
  return b;
 }
 // tir d'une boule de a vers b en dur ms (arc = hauteur de la courbe) ; résout à l'arrivée (la boule est tuée)
 async function tir(a,b,dur,o={}){
  const bl=boule(a,o.sc||1,o),arc=o.arc===undefined?.5:o.arc,ease=o.ease||H.lin;
  try{await H.tw(dur,p=>{const x=a.x+(b.x-a.x)*p,y=a.y+(b.y-a.y)*p+Math.sin(p*Math.PI)*arc,z=a.z+(b.z-a.z)*p;bl.move(x,y,z);if(o.pendant)o.pendant(p,bl)},ease)}
  finally{bl.kill()}
  return bl;
 }
 // tourbillon de flammes sur une zone (fs = unités) pendant dur ms (tiré de l'ultime de Braséro)
 function tourbillon(fs,dur,o={}){
  const z=zone(fs);if(!z)return;const g=H.G(),pal=PAL,H5=o.haut||5.2;
  const N=n2(24,44);
  add({k:2,x:z.cx,y:.06,z:z.cz,w:z.rx*2.8,h:z.rz*2.8,life:dur+300,fin:.08,fout:.35,a:1,g});
  for(let i=0;i<N;i++){
   const h0=Math.random(),a0=R(0,6.283),rate=R(.26,.44),dl=R(0,dur*.12),wv=R(.8,1.25),tilt=R(.25,1.1),ws=R(1.5,3.5),sd=Math.random()*6.283;
   add({k:0,w:1,h:2,life:dur-dl,fin:.1,fout:.28,a:.92,g,L:i%10===0?.5:0,f:(p,ph,s)=>{
    const tt=p.age/1000,hf=(h0+tt*rate)%1,th=a0+hf*4.2+tt*3.2,r=.35+.75*hf;
    const cx=Math.cos(th),sz=Math.sin(th);
    p.x=z.cx+cx*r*z.rx;p.z=z.cz+sz*r*z.rz;p.y=.02+hf*H5;
    const up=tilt+Math.sin(tt*ws+sd)*.35;
    p.dx=-sz+cx*.2;p.dz=cx+sz*.2;p.dy=up;
    p.w=(1.5+hf*.9)*wv*1.6;p.h=(2.3+hf*1.6)*wv;
    p.a=.92*Math.min(1,hf*7+.15)*Math.min(1,(1-hf)*2.5+.2);
   }});
  }
  const ns=n2(4,7);
  for(let i=0;i<ns;i++){const a=i/ns*6.283+R(-.3,.3);
   add({k:3,x:z.cx+Math.cos(a)*z.rx*.9,y:R(4.2,5.8),z:z.cz+Math.sin(a)*z.rz*.7,vy:R(.4,.8),vx:Math.cos(a)*.5,vz:Math.sin(a)*.3,w:2.4,h:2.4,gw:1.1,gh:1.1,life:dur*R(.8,1),fin:.25,fout:.45,a:.75,g,pal:o.palFumee===undefined?pal:o.palFumee})}
  add({k:-1,life:dur,g,f:(p,ph)=>{
   if(Math.random()<(LOW()?.25:.5))braises({x:z.cx+rs()*z.rx*1.6,y:R(.5,5),z:z.cz+rs()*z.rz*1.6},1,{sp:2.2,up:3,g:-2.5,life:1100,size:.11});
  }});
 }
 // émetteur invisible : appelle fn(ph, s) à chaque image pendant dur ms (pour émettre des flammes au fil du temps)
 function emettre(dur,fn){return add({k:-1,life:dur,f:(p,ph,s)=>fn(ph,s,p)})}
 // lumière d'ambiance teintée pendant l'attaque ; renvoie la fonction qui la rétablit (à appeler dans finally)
 function mood(tint,dimH,dimD){
  const T3=H.T3();const h0=T3.hemi?T3.hemi.intensity:1,d0=T3.dl?T3.dl.intensity:1,hc0=T3.hemi?T3.hemi.color.clone():null;
  if(T3.hemi){T3.hemi.intensity=h0*dimH;T3.hemi.color.lerp(new THREE.Color(tint),.55)}
  if(T3.dl)T3.dl.intensity=d0*dimD;
  return()=>{if(T3.hemi){T3.hemi.intensity=h0;if(hc0)T3.hemi.color.copy(hc0)}if(T3.dl)T3.dl.intensity=d0};
 }

 // aides liées à une teinte : chaque appel pose PAL (teinte par défaut) le temps de l'appel
 const AIDES={add,langue,lueur,fumee,braises,etincelles,flaque,coulee,colonne,mur,anneau,impact,boule,tir,tourbillon,emettre};
 function kit(pal=0){
  const o={};
  for(const n in AIDES){const f=AIDES[n];o[n]=function(){const p0=PAL;PAL=pal;try{return f.apply(null,arguments)}finally{PAL=p0}}}
  Object.assign(o,{pal,mood,zone,versCam,sol,corps,gueule,cibles,low:LOW,R,rs,n2,V});
  return o;
 }

 /* ------------------------------------------------------------------ branchement des dragons */
 const REG={},INST={},ORIG={},OFF=new Set(),CINEN={};
 let ok=false,TOUS_OFF=false;
 const actif=id=>!TOUS_OFF&&!OFF.has(id)&&!!H&&!!H.V();
 function ctx(spec,id,u,t,k,ab,big,col){
  const c=kit(spec.pal||0);
  return Object.assign(c,{id,k,ab,big:!!big,col,jeu:H,fs:ab?cibles(u,t,ab):H.foes(u),
   cible:ab&&ab.t==='enemy'&&t&&!t.dead?H.wp(t,1.1):H.center(u)});
 }
 function run(spec,id,k,u,t,ap,ab,big,col){
  const c=ctx(spec,id,u,t,k,ab,big,col);
  return spec[k](u,t,ap,c);
 }
 // animation d'origine quand le jeu n'a pas d'entrée ANIM pour ce dragon (même chaîne que use() / asJoue())
 function defaut(u,k){
  const ab=u.tpl[k]||{},A=H.A,U=H.U;
  const f=ab.a&&(A[ab.a[0]]||U[ab.a[0]]);
  return f?((a,b,c)=>f(a,b,c,ab.a[1])):((a,b,c)=>H.melee(a,b,c));
 }
 function install(id){
  if(INST[id]||!ok)return;const spec=REG[id];if(!spec)return;
  const ANIM=H.ANIM,SIG=H.SIG,O=ORIG[id]={anim:{},sig:{},cine:{}};
  for(const k of ['basic','special2']){
   if(!spec[k])continue;const key=id+'.'+k,o=ANIM[key];O.anim[k]=o||null;
   ANIM[key]=function(u,t,ap){
    if(actif(id)&&u&&u.m&&!(u.giant||u.boss||u.tpl.boss))return run(spec,id,k,u,t,ap,u.tpl[k],false);
    return (o||defaut(u,k))(u,t,ap)};
  }
  if(SIG){
   const sg=SIG[id]||(SIG[id]={});O.sig={charge:sg.charge||null,main:sg.main||null,fin:sg.fin||null};
   if(spec.charge)sg.charge=function(u,t,col){if(actif(id))return run(spec,id,'charge',u,t,null,u.tpl.ult,true,col);return O.sig.charge?O.sig.charge(u,t,col):H.defCharge(u,col)};
   if(spec.fin)sg.fin=function(u,t,col){if(actif(id))return run(spec,id,'fin',u,t,null,u.tpl.ult,true,col);return O.sig.fin?O.sig.fin(u,t,col):Promise.resolve()};
   if(O.sig.main){
    if(spec.main)sg.main=function(u,t,ap){if(actif(id))return run(spec,id,'main',u,t,ap,u.tpl.ult,true);return O.sig.main(u,t,ap)};
    else if(spec.ult)console.warn('FeuMoteur : '+id+' a un SIG.main d\'origine (ultime en cinématique longue) mais pas de « main » : l\'ancienne animation y reste');
   }else if(spec.main)console.warn('FeuMoteur : '+id+' n\'a pas de SIG.main d\'origine : « main » ignoré (l\'ultime passe par « ult » dans les deux réglages)');
  }
  INST[id]=1;
 }
 function dragon(id,spec){
  if(id==='brasero'){console.error('FeuMoteur : Braséro garde brasero_feu.js');return}
  REG[id]=spec||{};if(ok)try{install(id)}catch(e){console.error('FeuMoteur.dragon',id,e)}
 }
 function init(ev){
  if(ok)return;
  try{
   H={};
   const dyn={V:'()=>V',G:'()=>G',T3:'()=>T3',QL:'()=>QL'};
   for(const n in dyn){const f=ev(dyn[n]);H[n]=f}
   const noms=['tw','wait','realWait','lin','easeOut','easeIn','faceTo','pose','jaw','upos','wp','mouthP','foes','allies','center','side','shake','flash','hopU','runTo','pfx',
    'squash','near','cut','shot','dim','home','melee','defCharge','ANIM','SIG','A','U','punch','spin','byId','hitStop','slow','punchCam'];
   for(const n of noms){try{H[n]=ev(n)}catch(e){}}
   for(const n of ['tw','wait','lin','faceTo','pose','jaw','upos','wp','mouthP','foes','center','side','pfx','ANIM'])if(!H[n])throw new Error('pont manquant : '+n);
   ok=true;
   for(const id in REG)try{install(id)}catch(e){console.error('FeuMoteur install',id,e)}
   if(window.Cine&&Cine.pick){
    const p0=Cine.pick;
    Cine.pick=function(u,k,ab){
     const cf=p0.apply(this,arguments);
     try{
      const id=u&&u.tpl&&u.tpl.id,spec=id&&REG[id];
      if(spec&&cf)CINEN[id+'.'+k]=1;   // attaque déjà résolue par cinematiques.js : origine() peut demander son nom sans effet de bord
      if(spec&&cf&&(k==='special'||k==='ult')&&spec[k]&&u.m&&ab&&actif(id)&&!(u.giant||u.boss||u.tpl.boss)){
       const big=k==='ult';
       const f=(a,b,ap)=>run(spec,id,k,a,b,ap,ab,big);
       f.toString=()=>String(cf);   // reculFn lit ce texte pour choisir le cadrage : on lui rend celui d'origine
       return f;
      }
     }catch(e){console.error('FeuMoteur pick',e)}
     return cf;
    };
   }
  }catch(e){ok=false;console.error('FeuMoteur.init',e)}
 }
 // préchauffage : dès qu'un combat contient un dragon du moteur, le nuanceur est compilé et la texture envoyée
 // (sinon la première attaque fige ~0,2 s le temps de compiler). Une vérification par seconde, rien d'autre.
 let lastG=null,chaud=false;
 function prechauffe(){
  if(chaud||!H||!H.V())return;const T3=H.T3();if(!T3||!T3.renderer||!T3.camera)return;
  setup();if(!FL.mesh||FL.mesh.parent)return;
  try{
   const sc=new THREE.Scene();sc.add(FL.mesh);
   T3.renderer.compile(sc,T3.camera);
   if(T3.renderer.initTexture)T3.renderer.initTexture(FL.mat.uniforms.uN.value);
   chaud=true;
  }catch(e){console.error('FeuMoteur prechauffe',e)}
  finally{if(FL.mesh.parent)FL.mesh.parent.remove(FL.mesh)}
 }
 setInterval(()=>{
  try{if(chaud||!ok)return;const G=H.G();if(!G||G===lastG)return;lastG=G;
   if((G.units||[]).some(u=>u&&u.tpl&&REG[u.tpl.id]&&u.m))prechauffe()}catch(e){}
 },1000);
 // contrôle : FeuMoteur.off(true) = toutes les animations d'origine (mesure « avant ») ; off('scorie') pour un seul dragon
 function off(x){if(x===true||x===false){TOUS_OFF=x;return}if(x)OFF.add(x)}
 function on(x){if(x===undefined){TOUS_OFF=false;OFF.clear()}else OFF.delete(x)}
 // nom de l'animation d'origine d'une attaque (pour retrouver ses durées dans le code)
 //  - cine : fonction de cinematiques.js (connue après un premier lancement de l'attaque dans la page)
 //  - anim : entrée ANIM d'origine (index.html) ; a : animation générique A/U de index.html (ab.a[0])
 //  - sig  : SIG d'origine (charge / main / fin des ultimes en cinématique longue)
 function origine(id,k){
  if(!H)return null;const r={};
  let tpl=null;try{tpl=H.byId(id)}catch(e){}
  const ab=tpl&&tpl[k];
  // soin / soutien pur : Cine.pick passe par les cinématiques de soutien (audit ne le sait pas)
  const pur=ab&&(ab.t==='self'||ab.t==='ally'||ab.t==='allAllies')&&!/d[ée]g[âa]ts/i.test(ab.d||'');
  if(CINEN[id+'.'+k]&&tpl&&pur&&window.Cine&&Cine.resolveSupportAnim){try{r.cine=Cine.resolveSupportAnim({tpl},k,ab)}catch(e){}}
  else if(CINEN[id+'.'+k]&&tpl&&window.Cine&&Cine.audit){try{const d=Cine.audit([{id,el:tpl.el,ab:{special:tpl.special,ult:tpl.ult}}]).perDragon[id];r.cine=d&&d[k]}catch(e){}}
  const O=ORIG[id];
  if(O&&O.anim[k])r.anim=id+'.'+k;else if(!O&&H.ANIM[id+'.'+k])r.anim=id+'.'+k;
  if(k==='ult'){const s=O?O.sig:(H.SIG&&H.SIG[id])||{};r.sig=['charge','main','fin'].filter(n=>s[n])}
  if(ab&&ab.a)r.a=ab.a[0];
  return r;
 }
 window.FeuMoteur=Object.assign({init,dragon,kit,off,on,vider,origine,_fl:FL,_st:ST,_reg:REG,_orig:ORIG,get jeu(){return H}},AIDES,{mood,zone,versCam,sol,corps,gueule,cibles,low:LOW});
})();

/* ===== feu_scorie.js ===== */
/* Scorie (dragonnet de braise, jeune, joueur et féroce) : vraies flammes pour ses attaques, par FeuMoteur.
   Teinte blanc-jaune (pal 2) : plus vive et plus jaune que Braséro ; beaucoup d'étincelles (il « crépite »).
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Flammèche (basic)       : A.proj du jeu (faceTo, pose 150, vol 340 ms, dégâts à l'arrivée)
     - Embrasement (special)   : cinematiques.js pluieDeBraiseNoire (faceTo, montée 380, 920 dégâts à p>.45, descente 300)
     - Comète (ult, court)     : cinematiques.js finDuMondeSpace (faceTo, montée 440, météore 680 dégâts à l'arrivée, 680, descente 280)
     - Comète (ult, cinéma)    : SIG.scorie charge (500 + 700 envol) / main (piqué 560, dégâts, 500) / fin (500) de index.html */
(()=>{
 if(!window.FeuMoteur)return;

 // viseur de feu au sol (l'icône d'Embrasement) : cercle, petit cercle, croix, point central
 function viseur(c,P,r,vie){
  const L=c.low();
  c.add({k:6,x:P.x,y:.08,z:P.z,w:r*2.5,h:r*2.5,life:vie,fin:.12,fout:.25,a:1,f:(p,ph)=>{const q=Math.min(1,ph*5);p.w=p.h=r*2.5*(.4+.6*q*(2-q))}});
  c.add({k:6,x:P.x,y:.085,z:P.z,w:r*1.1,h:r*1.1,life:vie,fin:.2,fout:.25,a:.8});
  const n=L?2:4;
  [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dz],j)=>{
   for(let i=0;i<n;i++){const f=.3+(i+.5)/n*1.05;
    c.add({k:0,gr:1,x:P.x+dx*r*f,y:.02,z:P.z+dz*r*f,dx:dx*.15,dy:1,dz:dz*.15,w:.55,h:R(.7,1.05),life:vie*R(.85,1),age:-(j*40+i*25),fin:.1,fout:.3,a:.9})}
  });
  c.add({k:1,x:P.x,y:.35,z:P.z,w:.6,h:.6,life:vie,fin:.1,fout:.3,a:.9,f:(p,ph)=>{p.w=p.h=.55+Math.sin(ph*40)*.08}});
  c.lueur(P,r*1.1,{life:vie,a:.7});
 }
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;

 // la cible s'embrase : colonne, couronne qui s'ouvre, gerbe, pluie d'étincelles, petites flammes qui lèchent la cible
 function embrase(c,P,big){
  c.colonne(P,big?5:4.2,{sc:big?1.25:1.05,life:900});
  c.anneau(P,.4,big?3.6:3,{life:650,langues:c.n2(8,12)});
  c.impact({x:P.x,y:1,z:P.z},big?1.3:1.1,{glow:1200});
  c.etincelles({x:P.x,y:.6,z:P.z},c.n2(12,24),{sp:6,up:7,grav:9,taille:1.1,life:600});
  for(let i=0;i<c.n2(3,5);i++){const a=i/5*6.283;
   c.langue({x:P.x+Math.cos(a)*.55,y:.02,z:P.z+Math.sin(a)*.55},{gr:1,w:R(.7,.95),h:R(1.4,2),dir:[Math.cos(a)*.2,1,Math.sin(a)*.2],life:R(700,950),age:-R(0,120),fin:.12,fout:.45,a:.85,opt:1})}
 }

 // cratère de la comète : flaque de lave, onde de feu, colonne, gerbe, fumée, étincelles
 function cratere(c,P,big){
  c.flaque(P,big?2.4:2,{life:1700,langues:c.n2(2,4)});
  c.anneau(P,.6,big?6.5:5,{life:800,langues:c.n2(10,18),haut:1.25});
  c.colonne(P,big?6:5,{sc:big?1.45:1.2,life:1000});
  c.impact({x:P.x,y:1,z:P.z},big?1.6:1.3,{glow:1500});
  c.etincelles({x:P.x,y:.5,z:P.z},c.n2(16,32),{sp:8,up:8,grav:10,taille:1.2,life:700});
  c.fumee({x:P.x,y:2.2,z:P.z},3,{w:2.2,h:2.2,gw:1.4,gh:1.4,vy:1,life:1800});
 }

 FeuMoteur.dragon('scorie',{
  pal:2,

  /* Flammèche : une petite flamme vive part de la gueule, danse en vol et se pose au pied de la cible */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;
   await J.faceTo(u,J.upos(t));await J.pose(u,{b:-.3},150);J.jaw(u,1);J.pose(u,{b:.25},90);
   const a=J.mouthP(u),to=J.wp(t,1.2);
   c.etincelles(a,6,{sp:2.5,up:1.5,grav:4,taille:.7,life:350});
   await c.tir(a,to,340,{sc:.62,trail:.8,arc:.5,fumee:false,pendant:(p,b)=>{const s=1+Math.sin(p*26)*.14;if(b.parts[0])b.parts[0].w=b.parts[0].h=.95*s}});
   J.jaw(u,0);J.shake(180);ap();
   const P=c.versCam(c.sol(t),.35);
   c.add({k:1,x:to.x,y:to.y,z:to.z,w:.8,h:.8,gw:2.4,gh:2.4,life:150,fin:.05,fout:.8,a:.65,L:1.4});
   c.langue({x:P.x,y:.03,z:P.z},{gr:1,w:1.05,h:2.3,gh:.8,life:620,fin:.08,fout:.55,a:.95,L:.8});
   c.langue({x:P.x+.35,y:.03,z:P.z+.1},{gr:1,w:.6,h:1.3,dir:[.25,1,0],life:520,age:-60,fin:.1,fout:.5,a:.85});
   c.langue({x:P.x-.35,y:.03,z:P.z-.1},{gr:1,w:.6,h:1.2,dir:[-.25,1,0],life:500,age:-90,fin:.1,fout:.5,a:.85});
   c.lueur(P,1.1,{life:800});
   c.etincelles({x:P.x,y:.5,z:P.z},c.n2(6,12),{sp:3.5,up:4,grav:8,taille:.9});
   c.braises({x:to.x,y:to.y,z:to.z},c.n2(4,8),{sp:3,up:2.5,g:2,life:600,size:.1});
  },

  /* Embrasement : un viseur de feu se dessine sous la cible, Scorie y crache trois boules, la troisième embrase tout */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big,ab=c.ab,fs=c.fs;
   const ctr=(ab.t==='enemy'&&t&&!t.dead?J.upos(t).clone().setY(1.2):J.center(u));
   const restore=c.mood('#5a1c08',.42,.36),H0=big?3.6:2.8;
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const marks=fs.map(x=>({x,P:c.versCam(c.sol(x),.15)}));
   const shots=[0,.12,.24].map((k0,i)=>({k0,k1:k0+.21,b:null,done:false,a:null,i}));
   try{
    await J.faceTo(u,ctr);m.fly=1;J.jaw(u,1);J.pose(u,{b:-.4,r:-1.1,l:-1.1},320);
    marks.forEach(o=>viseur(c,o.P,big?2.2:1.9,1700));
    await J.tw(380,p=>{m.inner.position.y=p*H0;if(Math.random()<.5)c.etincelles(J.mouthP(u),1,{sp:1.5,up:1,grav:2,taille:.6,life:300})},J.easeOut);

    await J.tw(920,p=>{
     shots.forEach(o=>{
      if(o.done||p<o.k0)return;
      const M=marks[o.i%marks.length].P,end={x:M.x+(o.i<2?rs()*.6:0),y:.35,z:M.z+(o.i<2?rs()*.6:0)};
      if(!o.b){o.a=J.mouthP(u);o.end=end;o.b=c.boule(o.a,o.i===2?.85:.6,{trail:1.2})}
      const q=Math.min(1,(p-o.k0)/(o.k1-o.k0)),e=o.end;
      o.b.move(o.a.x+(e.x-o.a.x)*q,o.a.y+(e.y-o.a.y)*q+Math.sin(q*Math.PI)*1.2,o.a.z+(e.z-o.a.z)*q);
      if(q>=1){o.done=true;o.b.kill();if(o.i<2){c.etincelles(e,c.n2(5,10),{sp:3,up:3.5,grav:8,taille:.8});c.lueur(e,.9,{life:450})}}
     });
     if(p>.45&&!hit){doHit();J.shake(300);fs.forEach(f=>J.hopU(f,1.1));marks.forEach(o=>embrase(c,o.P,big))}
    });
    await J.tw(300,p=>{m.inner.position.y=(1-p)*H0},J.easeIn);
   }finally{shots.forEach(o=>o.b&&o.b.kill());doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Comète (cinématique courte) : Scorie s'élève, une boule de feu se forme dans le ciel et s'abat sur la cible */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big,ab=c.ab,fs=c.fs,s=J.side(u);
   const tgt=ab.t==='enemy'&&t&&!t.dead?J.upos(t):J.center(u);
   const restore=c.mood('#4a1408',.3,.28),g=J.G();
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   let seed=null,comet=null;const pre=[];
   try{
    await J.faceTo(u,tgt);m.fly=1;J.pose(u,{b:-.6},320);J.jaw(u,1);
    // départ plus bas que le portail d'origine (y 16,5) pour que la comète reste dans le cadre
    const vis={x:tgt.x+s*4.5,y:9,z:tgt.z-1.5};
    seed=c.boule(vis,.3,{trail:.6,fumee:false});
    let lt=0;
    await J.tw(440,p=>{
     m.inner.position.y=p*3.4;
     // la gueule crache un jet vers le ciel, la boule grossit
     const M=J.mouthP(u),now=performance.now();
     if(now-lt>(c.low()?80:40)){lt=now;c.langue(M,{dir:[vis.x-M.x,vis.y-M.y,vis.z-M.z],vx:(vis.x-M.x)*1.6,vy:(vis.y-M.y)*1.6,vz:(vis.z-M.z)*1.6,w:.8,h:1.8,life:350,fin:.05,fout:.5,a:.85,opt:1})}
     const sc=.3+p*1.4;seed.sc=sc;if(seed.parts[0])seed.parts[0].w=seed.parts[0].h=1.45*sc;seed.move(vis.x+Math.sin(p*20)*.05,vis.y,vis.z);
    },J.easeOut);
    seed.kill();seed=null;
    // petites comètes d'escorte (comme les pré-météores d'origine)
    for(let i=0;i<Math.min(4,fs.length+1);i++){const x=fs[i%fs.length],off={x:rs()*4,z:rs()*3};
     J.wait(i*85).then(()=>{if(J.G()!==g||!J.V())return;const P=J.upos(x),to={x:P.x+off.x,y:.4,z:P.z+off.z},fr={x:vis.x+rs()*4,y:vis.y+R(0,2),z:vis.z+rs()*3};
      const b=c.boule(fr,.75,{trail:1.6});pre.push(b);
      J.tw(460,q=>b.move(fr.x+(to.x-fr.x)*q,fr.y+(to.y-fr.y)*q,fr.z+(to.z-fr.z)*q),J.easeIn).then(()=>{b.kill();if(J.G()!==g)return;c.impact(to,.7,{glow:700,fumee:false});c.etincelles(to,c.n2(5,10),{sp:4,up:4,grav:9})})});
    }
    const end={x:tgt.x,y:.6,z:tgt.z};
    comet=c.boule(vis,big?2.15:1.55,{trail:2.4});
    await J.tw(680,p=>{comet.move(vis.x+(end.x-vis.x)*p,vis.y+(end.y-vis.y)*p,vis.z+(end.z-vis.z)*p);
     if(Math.random()<.5)c.etincelles({x:comet.x,y:comet.y,z:comet.z},1,{sp:2,up:2,grav:3,taille:1})},J.easeIn);
    comet.kill();comet=null;
    doHit();J.flash('#ffd86688');J.shake(1250);fs.forEach(x=>J.squash&&J.squash(x,.65,650));
    cratere(c,end,big);fs.forEach(x=>{const P=J.upos(x);if(Math.hypot(P.x-end.x,P.z-end.z)>1.5)c.impact(J.wp(x,1),1,{glow:1000})});
    await J.tw(680,()=>{},J.easeOut);
    J.jaw(u,0);
    await J.tw(280,p=>m.inner.position.y=3.4*(1-p),J.easeIn);
   }finally{if(seed)seed.kill();if(comet)comet.kill();doHit();J.jaw(u,0);m.fly=0;m.inner.position.y=0;restore()}
  },

  /* Comète (cinématique longue) : montée en puissance puis envol en fusée de feu (mêmes attentes que SIG.scorie.charge) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,P=J.upos(u).clone();m.fly=1;
   c.lueur(P,2.4,{life:1400});
   c.anneau(P,3,.6,{life:600,langues:c.n2(6,10),haut:.8});
   const W=()=>J.wp(u,1.4);
   c.emettre(600,()=>{
    if(Math.random()<(c.low()?.35:.7)){const C=W(),a=R(0,6.283),r=R(2.5,4.5),sx=C.x+Math.cos(a)*r,sy=C.y+rs()*2.5,sz=C.z+Math.sin(a)*r;
     c.langue({x:sx,y:sy,z:sz},{w:.45,h:1.1,life:320,fin:.1,fout:.4,opt:1,f:(q,ph)=>{const M=W(),k=ph*ph;q.x=sx+(M.x-sx)*k;q.y=sy+(M.y-sy)*k;q.z=sz+(M.z-sz)*k;q.dx=sx-M.x;q.dy=sy-M.y;q.dz=sz-M.z;q.h=1.1*(1-ph*.6)}})}
    if(Math.random()<.4)c.etincelles(W(),1,{sp:2,up:1,grav:1,taille:.7,life:300});
   });
   await J.wait(500);
   const b=c.boule(J.wp(u,1),1.3,{trail:2.2});
   c.impact({x:P.x,y:.6,z:P.z},1.1,{glow:900});
   try{await J.tw(700,p=>{m.inner.position.y=p*17;const w=J.wp(u,1+m.inner.position.y);b.move(w.x,w.y,w.z)},J.easeIn)}
   finally{b.kill()}
  },

  /* Comète (cinématique longue) : piqué depuis le ciel enveloppé de flammes (même trajet que SIG.scorie.main) */
  main:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,tp=J.upos(t).clone(),s=J.side(u);
   const a=new THREE.Vector3(tp.x+s*6,16,tp.z-2),b=J.near(u,t,1.7);
   J.upos(u).copy(a);m.inner.position.y=0;m.outer.rotation.y=Math.atan2(tp.x-a.x,tp.z-a.z);m.body.rotation.x=.9;
   if(J.cut)J.cut(tp.clone().setY(1.5),new THREE.Vector3(s*4,3,8));
   // la comète ENVELOPPE le corps réel (m.body, qui suit le piqué) : boule + langues émises autour du corps à chaque image
   const B=new THREE.Vector3(),corpsW=()=>{try{m.body.getWorldPosition(B);B.y-=.3}catch(e){B.copy(J.upos(u)).setY(J.upos(u).y+1)}return B};
   let gardee=false;
   const C0=corpsW();
   const k=c.boule({x:C0.x,y:C0.y,z:C0.z},2.6,{trail:3});
   try{await J.tw(560,p=>{J.upos(u).lerpVectors(a,b,p);const P=corpsW();k.move(P.x,P.y,P.z);
     const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
     for(let i=0;i<c.n2(1,3);i++){const o={x:P.x+rs()*1.6,y:P.y+rs()*1.4,z:P.z+rs()*1.6};
      c.langue(o,{dir:[-dx+rs()*3,-dy+rs()*3,-dz+rs()*3],vx:dx*.15,vy:dy*.15,vz:dz*.15,w:R(.8,1.2),h:R(2,3.2),life:R(260,360),fin:.05,fout:.6,a:.92,opt:1})}
     if(Math.random()<.6)c.etincelles({x:P.x,y:P.y,z:P.z},1,{sp:2.5,up:2,grav:3,taille:1.1})},J.easeIn);
     // à l'arrivée la comète est recalée sur le corps posé et reste 0,15 s autour de lui (elle s'éteint seule)
     const P=corpsW();k.move(P.x,P.y,P.z);k.dead=true;k.parts.forEach(q=>{if(q){q.life=q.age+150;q.fout=.9}});gardee=true}
   finally{if(!gardee)k.kill();m.body.rotation.x=0}
   J.shake(900);
   const P={x:tp.x,y:.6,z:tp.z};
   cratere(c,P,true);
   ap();if(J.squash)J.squash(t,.7,650);await J.wait(500);
  },

  /* Comète (cinématique longue, final) : la lave du cratère bouillonne et une colonne de feu monte (500 ms d'attente) */
  fin:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(t);
   c.flaque(P,2,{life:1300,langues:c.n2(2,3)});
   c.colonne(P,7,{sc:1.2,life:900});
   c.etincelles({x:P.x,y:.5,z:P.z},c.n2(8,16),{sp:4,up:9,grav:6,taille:1.1,life:800});
   await J.wait(500);
  }
 });
})();

/* ===== feu_pyroclaste.js ===== */
/* Pyroclaste (dragon de magma sans ailes, massif, peau de basalte fendue de lave) : vraies flammes par FeuMoteur.
   Teinte rouge sombre (pal 1) : du magma lourd plutôt que des flammes vives ; beaucoup de lave au sol,
   de blocs de basalte incandescents projetés et de fumée noire. Rien de volant : tout part du sol.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Coulée (basic)                 : A.charge du jeu (course 480, pose 170, élan 110, dégâts, retour 160)
     - Carapace de basalte (special)  : cinematiques.js geyserDeMagma (faceTo, 380, 780 dégâts à p>.32, 240)
     - Cataclysme (ult)               : cinematiques.js couleeDeLave (faceTo, pose 300, pose 110, 1350 dégâts à p>.45)
     - Cataclysme (cinéma)            : SIG.pyroclaste charge (orbitales 1400) / fin (900) de index.html
     - Éruption Tellurique (special2) : A.quake du jeu (course 300, pose 340, 120, pose 90, 170, dégâts, 450) */
(()=>{
 if(!window.FeuMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;

 /* bloc de basalte incandescent projeté (balistique, calculé d'après l'âge : pas d'état partagé)
    = fumée noire opaque (la roche) + petit cœur de magma + courte traînée de feu ; au sol il s'arrête et refroidit */
 function roche(c,P,v,o={}){
  const sz=o.sz||R(.35,.6),gr=o.grav===undefined?14:o.grav,vie=o.life||R(900,1200),sol=.15,age0=o.age||0;
  // instant d'atterrissage : y0 + vy t - g t²/2 = sol
  const dy=P.y-sol,tl=(v.y+Math.sqrt(Math.max(0,v.y*v.y+2*gr*dy)))/gr;
  let posee=false;
  const at=(p)=>{const t=Math.max(0,Math.min(p.age/1000,tl));p.x=P.x+v.x*t;p.z=P.z+v.z*t;p.y=Math.max(sol,P.y+v.y*t-gr*t*t/2);return p.age/1000>=tl};
  const rk=c.add({k:3,pal:1,x:P.x,y:P.y,z:P.z,w:sz,h:sz*R(.8,1.05),life:vie,age:age0,fin:.03,fout:.25,a:1.8,f:(p)=>{
   if(at(p)&&!posee){posee=true;if(o.land)o.land(p)}}});
  if(!rk)return;
  c.add({k:1,pal:1,x:P.x,y:P.y,z:P.z,w:sz*.62,h:sz*.62,life:vie,age:age0,fin:.03,fout:.5,a:.85,f:(p,ph)=>{at(p);p.w=p.h=sz*(.64-.34*ph)}});
  if(o.trainee!==false&&!c.low())c.add({k:0,pal:1,x:P.x,y:P.y,z:P.z,w:sz*.9,h:sz*2.4,life:Math.min(vie,tl*1000+60),age:age0,fin:.05,fout:.4,a:.8,opt:1,f:(p)=>{
   const t=Math.max(0,p.age/1000),vy=v.y-gr*t;at(p);p.dx=-v.x;p.dy=-vy;p.dz=-v.z}});
 }
 // gerbe de blocs depuis un point du sol
 function gerbe(c,P,n,o={}){
  const sp=o.sp||4,up=o.up||8;
  for(let i=0;i<n;i++){const a=R(0,6.283),e=R(.35,1);
   roche(c,{x:P.x+Math.cos(a)*.3,y:o.y||.5,z:P.z+Math.sin(a)*.3},{x:Math.cos(a)*sp*e,y:up*R(.7,1.15),z:Math.sin(a)*sp*e},{sz:R(.42,.72)*(o.sc||1),age:-(o.dl||0)*Math.random(),
    land:o.land===false?null:(q=>{if(Math.random()<.5)c.etincelles({x:q.x,y:.2,z:q.z},2,{sp:2,up:2,grav:8,taille:.7,life:300})})})}
 }
 // goutte de lave qui tombe de la gueule et laisse une petite flaque
 function goutte(c,M){
  const y0=M.y,g=16,tl=Math.sqrt(2*Math.max(.1,y0-.08)/g);let fait=false;
  c.add({k:1,pal:1,x:M.x,y:M.y,z:M.z,w:.22,h:.22,life:tl*1000+40,fin:.05,fout:.1,a:.95,f:(p)=>{const t=p.age/1000;p.y=Math.max(.08,y0-g*t*t/2);
   if(t>=tl&&!fait){fait=true;c.add({k:4,pal:1,x:p.x,y:.05,z:p.z,w:R(.4,.6),h:R(.35,.5),dx:rs(),dz:rs(),life:R(800,1100),fin:.1,fout:.4,a:1})}}});
 }
 // fissure de lave au sol de a vers b (lueurs alignées + petite coulée fine)
 function fissure(c,a,b,dur,vie){
  c.coulee(a,b,{larg:.8,dur,life:vie});
  const n=c.n2(1,2);
  for(let i=1;i<=n;i++){const f=i/(n+1);c.lueur({x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f},.8,{life:vie,age:-dur*f,a:.7})}
 }
 // éruption sous une cible : flaque, colonne, gerbe de blocs, onde, fumée noire
 function eruption(c,P,big,o={}){
  // o.serre : beaucoup de cibles à la fois -> moins de pièces par éruption (budget d'instances partagé)
  const sr=!!o.serre;
  c.flaque(P,big?1.7:1.35,{life:1500,langues:sr?0:c.n2(1,2)});
  c.colonne(P,big?5.6:4.4,{sc:big?1.2:1,life:850,fumee:false});
  c.anneau(P,.5,big?3.4:2.6,{life:600,langues:sr?c.n2(3,4):c.n2(5,8),haut:.9});
  gerbe(c,P,c.n2(o.n||2,o.n2||4),{sp:big?4.5:3.5,up:big?10:8.5,sc:big?1.15:1});
  c.etincelles({x:P.x,y:.5,z:P.z},sr?c.n2(3,6):c.n2(5,10),{sp:4.5,up:7,grav:10,taille:1,life:600});
  c.fumee({x:P.x,y:2.4,z:P.z},sr?1:2,{w:2,h:2,gw:1.2,gh:1.2,vy:1.1,life:1600,pal:1});
 }

 FeuMoteur.dragon('pyroclaste',{
  pal:1,

  /* Coulée : Pyroclaste charge en bavant de la lave, percute la cible et la noie sous une vague de magma */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;let lt=0;
   c.emettre(480+170,()=>{const now=performance.now();if(now-lt<(c.low()?150:85))return;lt=now;goutte(c,J.mouthP(u))});
   await J.runTo(u,J.near(u,t,3.4),480);
   const a=J.upos(u).clone(),b=J.near(u,t,2);
   c.lueur(c.sol(u),1,{life:500,a:.6});
   await J.pose(u,{b:-.3},170);
   await J.tw(110,p=>{J.upos(u).lerpVectors(a,b,p);u.m.body.rotation.x=-.3+.9*p},J.easeIn);
   J.shake(280);ap();
   const S=c.sol(u),P=c.versCam(c.sol(t),.3),dx=P.x-S.x,dz=P.z-S.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l;
   c.coulee({x:S.x+ux*.6,z:S.z+uz*.6},{x:P.x+ux*.4,z:P.z+uz*.4},{larg:1.5,dur:150,life:1300});
   // la flaque de lave s'étale sous la cible (de 0,5 à 1,5 de rayon)
   const fl=c.flaque(P,1.5,{life:1600,langues:c.n2(1,2)});
   if(fl&&fl[0]){const L0=fl[0],w0=L0.w,h0=L0.h;L0.f=(q)=>{const e=Math.min(1,q.age/260);q.w=w0*(.35+.65*e);q.h=h0*(.35+.65*e)}}
   // la vague de magma monte sur la cible (langues basses penchées dans le sens du choc)
   for(let i=0;i<c.n2(3,5);i++){const o=(i/4-.5)*2.2;
    c.langue({x:P.x-ux*.6-uz*o,y:.03,z:P.z-uz*.6+ux*o},{gr:1,w:R(1.3,1.7),h:R(2.4,3.3),dir:[ux*.55,1,uz*.55],life:R(600,800),age:-i*25,fin:.08,fout:.5,a:.92,L:i?0:1})}
   c.impact(J.wp(t,1),1.2,{glow:1200,palFumee:1});
   gerbe(c,P,c.n2(2,4),{sp:3,up:6.5,sc:.8});
   c.etincelles({x:P.x,y:.8,z:P.z},c.n2(5,10),{sp:3.5,up:4,grav:9,taille:.9});
   await J.tw(160,p=>J.upos(u).lerpVectors(b,a,p));
  },

  /* Carapace de basalte : des blocs de basalte se dressent autour de Pyroclaste (protection), le sol se fend
     sous chaque adversaire puis crache un geyser de magma et de pierres */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big,ab=c.ab,fs=c.fs;
   const ctr=(ab.t==='enemy'&&t&&!t.dead?J.upos(t).clone().setY(1.2):J.center(u));
   const restore=c.mood('#4a1006',.4,.36);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   // 4 geysers comme l'original : un par cible, le reste autour
   const gy=[];for(let i=0;i<4;i++){const f=fs[i%Math.max(1,fs.length)],q=f?c.sol(f):{x:ctr.x,z:ctr.z};
    const x=q.x+(i>=fs.length?rs()*3.4:0),z=q.z+(i>=fs.length?rs()*2.4:0);gy.push({P:c.versCam({x,y:0,z},.2),dl:i*.09,on:false,main:i<fs.length})}
   try{
    await J.faceTo(u,ctr);J.pose(u,{b:.45,r:.6,l:.6},280);
    // carapace : blocs qui sortent du sol en cercle autour de lui et restent dressés
    const U=c.sol(u),nb=c.n2(5,8);
    c.lueur(U,2,{life:1500,a:.8});
    c.anneau(U,2.6,1.3,{life:900,langues:c.n2(5,8),haut:.7});
    for(let i=0;i<nb;i++){const a=i/nb*6.283+R(-.2,.2),r=R(1.3,1.7),x=U.x+Math.cos(a)*r,z=U.z+Math.sin(a)*r,sz=R(.55,.8),h0=R(.5,.9);
     c.add({k:3,pal:1,x,y:-.3,z,w:sz,h:sz*1.4,life:1500,fin:.05,fout:.25,a:1.9,f:(p,ph)=>{p.y=-.3+Math.min(1,ph*4)*(h0+.3)}});
     c.add({k:0,gr:1,x,y:.02,z,w:sz*.9,h:R(.8,1.2),dx:Math.cos(a)*.2,dy:1,dz:Math.sin(a)*.2,life:R(700,1000),age:-R(100,300),fin:.1,fout:.5,a:.8,opt:1})}
    // le sol rougeoie et se fend sous chaque geyser
    gy.forEach(g=>{c.lueur(g.P,1.5,{life:380+780,fin:.3,fout:.3,a:1});if(g.main)c.fumee({x:g.P.x,y:.3,z:g.P.z},1,{w:1,h:1,vy:.5,life:900,pal:1})});
    await J.tw(380,p=>{if(Math.random()<p*.6){const g=gy[Math.floor(Math.random()*gy.length)];c.etincelles({x:g.P.x+rs(),y:.1,z:g.P.z+rs()},1,{sp:1,up:2.5,grav:4,taille:.7,life:300})}});
    J.jaw(u,1);J.pose(u,{b:-.35},220);
    await J.tw(780,p=>{
     gy.forEach(g=>{if(g.on||p<g.dl)return;g.on=true;
      c.colonne(g.P,big?6:5,{sc:g.main?1.1:.8,life:700,palFumee:1});
      gerbe(c,g.P,g.main?c.n2(2,4):c.n2(1,2),{sp:3.2,up:g.main?11:8.5,sc:g.main?1.25:.85});
      c.etincelles({x:g.P.x,y:1,z:g.P.z},c.n2(4,8),{sp:3,up:9,grav:12,taille:1,life:650})});
     if(p>.32&&!hit){doHit();J.flash('#ffd0a088');J.shake(320);fs.forEach(f=>{J.hopU(f,1.8);c.impact(J.wp(f,1),.8,{glow:900,palFumee:1})});
      gy.forEach(g=>c.anneau(g.P,.4,2.6,{life:420,langues:0}))}
    });
    await J.tw(240,()=>{});
   }finally{doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Cataclysme : Pyroclaste se cabre et frappe le sol ; des fleuves de lave filent vers chaque adversaire
     et le sol explose sous eux en colonnes de magma et blocs de basalte */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,big=c.big,fs=c.fs,DUR=big?1350:1080;
   const restore=c.mood('#5a1206',.46,.42);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const U=c.sol(u);
   try{
    await J.faceTo(u,J.center(u));
    c.lueur(U,1.6,{life:900,fin:.4,a:.8});
    c.emettre(300,()=>{if(Math.random()<(c.low()?.3:.6))c.etincelles({x:U.x+rs()*2,y:.1,z:U.z+rs()*2},1,{sp:1,up:3,grav:4,taille:.8,life:350})});
    await J.pose(u,{r:-1.6,l:-1.6,b:-.68},300);
    J.jaw(u,1);
    await J.pose(u,{r:.2,l:.2,b:.32},110);
    J.shake(big?1000:680);
    // le choc : onde de feu autour de lui, éclats, poussière noire
    c.anneau(U,.6,4.5,{life:650,langues:c.n2(6,9),haut:.9});
    c.impact({x:U.x,y:.6,z:U.z},1.1,{glow:1200,palFumee:1});
    gerbe(c,U,c.n2(2,3),{sp:3,up:7});
    // fleuves de lave vers chaque cible (arrivent juste avant les dégâts, p=.45)
    const tg=fs.map(f=>({f,P:c.versCam(c.sol(f),.2)}));
    tg.forEach(o=>fissure(c,{x:U.x+(o.P.x-U.x)*.12,z:U.z+(o.P.z-U.z)*.12},o.P,DUR*.4,1500));
    let lt=0;
    await J.tw(DUR,p=>{
     if(p>.45&&!hit){doHit();J.flash('#ffd0a088');J.shake(big?950:600);fs.forEach(x=>J.hopU(x,big?1.05:.75,460));
      tg.forEach((o,i)=>eruption(c,o.P,big,{n:1,n2:tg.length>3?1:4,serre:tg.length>3}));
      const Z=c.zone(fs);if(Z)c.add({k:2,x:Z.cx,y:.06,z:Z.cz,w:Z.rx*2.6,h:Z.rz*2.6,life:1100,fin:.08,fout:.5,a:.9})}
     // petites éruptions secondaires dans la zone après le choc
     const now=performance.now();
     if(hit&&p<.9&&now-lt>(c.low()?300:200)){lt=now;const Z=c.zone(fs);if(Z){const P={x:Z.cx+rs()*Z.rx*1.6,y:0,z:Z.cz+rs()*Z.rz*1.6};
      c.langue(P,{gr:1,w:R(.8,1.1),h:R(1.6,2.4),life:R(450,650),fin:.1,fout:.5,a:.85,opt:1});roche(c,{x:P.x,y:.4,z:P.z},{x:rs()*2,y:R(5,7),z:rs()*2},{sz:R(.3,.45),trainee:false})}}
    },J.lin);
    J.jaw(u,0);J.pose(u,{r:0,l:0,b:0},180);
   }finally{doHit();J.jaw(u,0);J.pose(u,{r:0,l:0,b:0},120);restore()}
  },

  /* Cataclysme (cinématique longue, montée) : le sol se fend sous lui, sept blocs de magma tournent et montent */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,U=c.sol(u),C0=J.wp(u,1.2),n=7,turns=2;
   c.flaque(U,2.2,{life:1800,langues:c.n2(2,3)});
   c.lueur(U,3.2,{life:1800,a:.8});
   J.shake(1300);
   const ph0=[];for(let i=0;i<n;i++)ph0.push(i*6.283/n);
   const pos=(i,p)=>{const a=p*turns*6.283+ph0[i],r=3.2*(1-p*.3);return{x:C0.x+Math.cos(a)*r,y:C0.y+2.4*p+Math.sin(a*2+i)*.2,z:C0.z+Math.sin(a)*r}};
   for(let i=0;i<n;i++){const sz=R(.5,.7);
    c.add({k:3,pal:1,x:0,y:0,z:0,w:sz,h:sz,life:1400,fin:.08,fout:.04,a:1.9,f:(p,ph)=>{const q=pos(i,ph);p.x=q.x;p.y=q.y;p.z=q.z;p.w=p.h=sz*Math.min(1,ph*5)}});
    c.add({k:1,pal:1,x:0,y:0,z:0,w:sz*.6,h:sz*.6,life:1400,fin:.08,fout:.04,a:.9,f:(p,ph)=>{const q=pos(i,ph);p.x=q.x;p.y=q.y;p.z=q.z;p.w=p.h=sz*.62*Math.min(1,ph*5)}});
    if(!c.low())c.add({k:0,pal:1,x:0,y:0,z:0,w:sz*.9,h:sz*2.2,life:1400,fin:.12,fout:.04,a:.8,opt:1,f:(p,ph)=>{const q=pos(i,ph),r=pos(i,Math.min(1,ph+.02));p.x=q.x;p.y=q.y;p.z=q.z;p.dx=q.x-r.x;p.dy=q.y-r.y;p.dz=q.z-r.z}})}
   c.emettre(1400,()=>{if(Math.random()<(c.low()?.25:.5))c.langue({x:U.x+rs()*3,y:.02,z:U.z+rs()*3},{gr:1,w:R(.5,.8),h:R(.9,1.5),life:R(400,600),fin:.1,fout:.5,a:.8,opt:1})});
   await J.tw(1400,()=>{},J.lin);
   for(let i=0;i<n;i++){const q=pos(i,1);c.etincelles(q,c.n2(2,4),{sp:3,up:2,grav:6,taille:.9,life:450})}
  },

  /* Cataclysme (cinématique longue, final) : une colonne de magma jaillit sous chaque adversaire, l'une après l'autre */
  fin:async(u,t,ap,c)=>{
   const J=c.jeu,g=J.G();
   J.foes(u).forEach((x,i)=>J.wait(i*110).then(()=>{if(J.G()!==g||!J.V())return;const P=c.versCam(c.sol(x),.2);
    c.colonne(P,7,{sc:1.05,life:900,palFumee:1});c.impact({x:P.x,y:1,z:P.z},.9,{glow:900,palFumee:1});gerbe(c,P,c.n2(1,2),{sp:2.5,up:9});J.shake(200)}));
   await J.wait(900);
  },

  /* Éruption Tellurique : Pyroclaste écrase le sol, l'onde file, la terre explose sous les adversaires en
     projetant des blocs de basalte ; ses alliés reçoivent une croûte protectrice */
  special2:async(u,t,ap,c)=>{
   const J=c.jeu,s=J.side(u),fs=c.fs;
   await J.runTo(u,c.V(s*2,0,.3),300);await J.faceTo(u,J.center(u));
   const U0=c.sol(u);c.lueur(U0,1.4,{life:600,fin:.5,a:.7});
   c.emettre(340,()=>{if(Math.random()<(c.low()?.3:.6))c.etincelles({x:U0.x+rs()*1.6,y:.1,z:U0.z+rs()*1.6},1,{sp:.8,up:3,grav:3,taille:.8,life:350})});
   await J.pose(u,{r:-1.7,l:-1.7,b:-.75},340);await J.wait(120);await J.pose(u,{r:0,l:0,b:.2},90);
   J.shake(1000);
   const U=c.sol(u);
   c.anneau(U,.5,9,{life:800,langues:c.n2(7,11),haut:.8});
   c.anneau(U,.4,5.5,{life:600,langues:0});
   c.impact({x:U.x,y:.5,z:U.z},1,{glow:1000,palFumee:1});
   gerbe(c,U,c.n2(1,2),{sp:3,up:6});
   const tg=fs.map(f=>c.versCam(c.sol(f),.2)),sr=tg.length>3;   // camp plein : moins de pièces par cible
   // l'onde file sous terre : petites lueurs qui courent du choc vers chaque cible (pas de fissure : c'est l'ultime)
   tg.forEach(P=>{for(let i=1;i<=2;i++){const f=i/3;c.lueur({x:U.x+(P.x-U.x)*f,z:U.z+(P.z-U.z)*f},.7,{life:420,age:-170*f,a:.65})}});
   await J.wait(170);
   J.flash('#ffd0a088');
   tg.forEach(P=>{
    // la terre explose en cloche : couronne de blocs projetés vers le haut et l'extérieur, tout autour de la cible
    const nb=sr?c.n2(4,5):c.n2(5,8);
    for(let i=0;i<nb;i++){const a=i/nb*6.283+R(-.25,.25),r0=R(.7,1),sp=R(2.2,3.2);
     roche(c,{x:P.x+Math.cos(a)*r0,y:.4,z:P.z+Math.sin(a)*r0},{x:Math.cos(a)*sp,y:R(8.5,11),z:Math.sin(a)*sp},{sz:R(.45,.7)*1.2,trainee:!sr,age:-R(0,60),
      land:q=>{if(Math.random()<.4)c.etincelles({x:q.x,y:.2,z:q.z},2,{sp:2,up:2,grav:8,taille:.7,life:300})}})}
    c.impact({x:P.x,y:1,z:P.z},1,{glow:1100,palFumee:1,fumee:!sr});
    c.anneau(P,.4,2.2,{life:480,langues:sr?0:c.n2(3,5),haut:.8});
    c.add({k:4,pal:1,x:P.x,y:.05,z:P.z,w:2,h:1.8,dx:rs(),dz:rs(),life:1200,fin:.08,fout:.4,a:1});
    c.fumee({x:P.x,y:1.6,z:P.z},sr?1:2,{w:1.8,h:1.8,gw:1.3,gh:1.3,vy:1,life:1500,pal:1});
   });
   // croûte protectrice des alliés : anneau qui se referme + quelques éclats de basalte
   J.allies(u).forEach(a=>{if(a.dead||!a.m)return;const P=c.sol(a);c.anneau(P,1.8,.8,{life:700,langues:c.n2(2,3),haut:.5});c.lueur(P,1,{life:700,a:.6})});
   ap();fs.forEach(x=>J.hopU(x,1,480));await J.wait(450);J.pose(u,{b:0},150);
  }
 });
})();

/* ===== feu_ignis.js ===== */
/* Ignis (dragon phénix, élégant, plumes dorées, grandes ailes de flammes) : vraies flammes par FeuMoteur.
   Teinte orange (pal 0) pour les plumes et les ailes, cœurs blanc-or (pal 2) : tout est en plumes de feu
   (plume lancée, ailes déployées, phénix qui pique), jamais de roche ni de fumée noire.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Plume ardente (basic)  : A.proj du jeu, arc 1 (faceTo, pose 150, vol 340 linéaire, dégâts à l'arrivée)
     - Ailes de feu (special) : cinematiques.js anneauDeFeuSacre (faceTo, montée 360, 680 dégâts à p>.42, 240)
     - Supernova (ult)        : cinematiques.js phoenixRenaissance (faceTo, montée 500, piqué 380, dégâts, retour 560)
     - Supernova (cinéma)     : SIG.ignis charge (1400) / fin (920) de index.html */
(()=>{
 if(!window.FeuMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;

 function camR(J){const cam=J.T3().camera,v=new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld,0);v.y=0;if(v.lengthSq()<1e-6)v.set(1,0,0);return v.normalize()}
 // position monde du corps (suit aussi les déplacements de m.inner : envol, piqué)
 function corpsW(u,h){const v=new THREE.Vector3();u.m.inner.getWorldPosition(v);v.y+=h*(u.m.size>1.6?u.m.size*.8:1);return v}

 /* ailes de flammes déployées dans le plan de l'écran, un peu derrière le corps (le corps reste devant).
    st : {base()->pos, R (droite écran), sc, open 0..1, flap (radians), bx,bz (balayage vers l'arrière), a} */
 function ailes(c,st,vie){
  const n=c.n2(5,7);
  for(const sg of [-1,1])for(let j=0;j<n;j++){
   const f=j/(n-1),th=-.1+f*1.45,L=1.3+f*1.6+Math.sin(f*3.1)*.5,ro=.25+f*.3;
   for(const lay of [0,1]){
    if(lay&&c.low()&&j%2)continue;
    c.add({k:0,pal:lay?2:0,w:.5,h:.1,life:vie,fin:.05,fout:.22,a:lay?.8:.92,L:(!lay&&j===n-1)?.4:0,f:(p)=>{
     const B=st.base(),Rv=st.R,a=th+st.flap*(.35+f*.65),cx=Math.cos(a),sy=Math.sin(a),k=st.sc;
     p.x=B.x+Rv.x*sg*ro*k;p.z=B.z+Rv.z*sg*ro*k;p.y=B.y+f*.3*k;
     p.dx=Rv.x*sg*cx+st.bx;p.dy=sy+.05;p.dz=Rv.z*sg*cx+st.bz;
     p.h=Math.max(.05,L*k*st.open*(lay?.5:1)*(1+Math.sin(p.age/85+j*1.7)*.05));
     p.w=(lay?.55:.85)*k*(.45+.55*st.open);p.a=(lay?.8:.92)*st.a}});
   }
  }
 }
 // plume de feu qui vole (tige blanc-or + barbes orange qui flottent derrière) ; st = {x,y,z,vx,vy,vz,a}
 function plumeVol(c,st,sc,vie){
  const ps=[];
  ps.push(c.add({k:1,pal:2,x:st.x,y:st.y,z:st.z,w:.5*sc,h:.5*sc,life:vie,fin:.05,fout:.05,a:1,L:.8,f:(p)=>{p.x=st.x;p.y=st.y;p.z=st.z;p.a=st.a}}));
  ps.push(c.add({k:0,pal:2,x:st.x,y:st.y,z:st.z,w:.42*sc,h:2.1*sc,life:vie,fin:.05,fout:.05,a:.95,f:(p)=>{p.x=st.x;p.y=st.y;p.z=st.z;p.dx=-st.vx;p.dy=-st.vy;p.dz=-st.vz;p.a=.95*st.a}}));
  const nb=c.n2(2,4);
  for(let i=0;i<nb;i++){const sg=i%2?1:-1,k=.35+Math.floor(i/2)*.45;
   ps.push(c.add({k:0,x:st.x,y:st.y,z:st.z,w:.32*sc,h:.95*sc,life:vie,fin:.05,fout:.05,a:.9,f:(p)=>{
    const l=Math.hypot(st.vx,st.vy,st.vz)||1,ux=st.vx/l,uy=st.vy/l,uz=st.vz/l;
    // perpendiculaire à la vitesse, à plat : les barbes s'ouvrent de chaque côté
    let px=-uz,pz=ux;const pl=Math.hypot(px,pz)||1;px/=pl;pz/=pl;
    const fl=Math.sin(p.age/45+i)*.25;
    p.x=st.x-ux*k*sc;p.y=st.y-uy*k*sc;p.z=st.z-uz*k*sc;
    p.dx=-ux*.8+px*sg*(.75+fl);p.dy=-uy*.8+.15;p.dz=-uz*.8+pz*sg*(.75+fl);p.a=.9*st.a}}))}
  return{kill(){ps.forEach(p=>{if(p)p.life=p.age+1})}};
 }
 // plumes de feu qui retombent en se balançant (2 instances chacune)
 function plumesTombent(c,P,n,o={}){
  const ry=o.ry||[0,.8],rx=o.rx||1.2;
  for(let i=0;i<n;i++){
   const x0=P.x+rs()*2*rx,z0=P.z+rs()*2*rx*.7,y0=P.y+R(ry[0],ry[1]),vx=rs()*(o.sp||3),vz=rs()*(o.sp||3)*.6,vy=R(.5,1.5)*(o.up||2),ph=R(0,6.283),fall=R(.8,1.3)*(o.fall||1),vie=R(.8,1.2)*(o.life||1100),sc=R(.8,1.15)*(o.sc||1),dl=o.dl?-R(0,o.dl):0;
   const at=(p)=>{const t=Math.max(0,p.age/1000),e=(1-Math.exp(-3*t))/3,sw=Math.sin(t*5.5+ph);p.x=x0+vx*e+sw*.35;p.z=z0+vz*e;p.y=Math.max(.1,y0+vy*e-fall*t);return sw};
   c.add({k:0,x:x0,y:y0,z:z0,w:.34*sc,h:.95*sc,life:vie,age:dl,fin:.1,fout:.45,a:.92,opt:1,f:(p)=>{const sw=at(p);p.dx=sw*.9;p.dy=1;p.dz=0}});
   c.add({k:5,pal:2,x:x0,y:y0,z:z0,w:.08*sc,h:.7*sc,life:vie,age:dl,fin:.1,fout:.45,a:.9,opt:1,f:(p)=>{const sw=at(p);p.dx=sw*.9;p.dy=1;p.dz=0}});
  }
 }
 // rayons de feu en couronne autour d'un point (dans le plan de l'écran) : soleil derrière le phénix
 function rayons(c,J,st,n,vie){
  const Rv=camR(J);
  for(let i=0;i<n;i++){const a=i/n*6.283;
   c.add({k:0,pal:i%2?0:2,w:.5,h:.1,life:vie,fin:.1,fout:.3,a:.75,opt:1,f:(p,ph)=>{const B=st.base(),r=st.r,ca=Math.cos(a+st.rot),sa=Math.sin(a+st.rot);
    p.x=B.x+Rv.x*ca*r;p.y=B.y+sa*r;p.z=B.z+Rv.z*ca*r;p.dx=Rv.x*ca;p.dy=sa;p.dz=Rv.z*ca;p.h=st.L*(i%2?.7:1)*(1+Math.sin(p.age/70+i)*.12);p.w=.5*st.k;p.a=.75*st.a}})}
 }

 FeuMoteur.dragon('ignis',{
  pal:0,

  /* Plume ardente : Ignis souffle une longue plume de feu qui file en cloche, se plante dans la cible
     et éclate en petites plumes qui retombent en tournoyant */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;
   await J.faceTo(u,J.upos(t));await J.pose(u,{b:-.3},150);J.jaw(u,1);J.pose(u,{b:.25},90);
   const a=J.mouthP(u),to=J.wp(t,1.2),st={x:a.x,y:a.y,z:a.z,vx:to.x-a.x,vy:0,vz:to.z-a.z,a:1};
   const pl=plumeVol(c,st,1.6,1e7);
   let lt=0;
   try{
    await J.tw(340,p=>{const x=a.x+(to.x-a.x)*p,y=a.y+(to.y-a.y)*p+Math.sin(p*Math.PI)*1,z=a.z+(to.z-a.z)*p;
     st.vx=x-st.x;st.vy=y-st.y;st.vz=z-st.z;if(Math.hypot(st.vx,st.vy,st.vz)<1e-4){st.vx=to.x-a.x;st.vz=to.z-a.z}st.x=x;st.y=y;st.z=z;
     const now=performance.now();if(now-lt>(c.low()?60:28)){lt=now;c.etincelles({x,y,z},1,{sp:1,up:.6,grav:2,taille:.7,life:300,pal:2});
      c.add({k:0,x,y,z,w:.5,h:1.3,dx:-st.vx,dy:-st.vy+.3,dz:-st.vz,vy:.4,life:260,fin:.05,fout:.7,a:.75,opt:1})}
    },J.lin);
   }finally{pl.kill()}
   J.jaw(u,0);J.shake(180);ap();
   c.add({k:1,pal:2,x:to.x,y:to.y,z:to.z,w:1.2,h:1.2,gw:4.5,gh:4.5,life:200,fin:.05,fout:.8,a:.75,L:1.6});
   const P=c.versCam(c.sol(t),.3);
   c.impact({x:P.x,y:1,z:P.z},.9,{glow:800,fumee:false});
   // éventail de plumes de feu plantées : trois langues penchées comme des plumes
   for(let i=-1;i<=1;i++)c.langue({x:P.x+i*.35,y:.03,z:P.z},{gr:1,w:i?1:1.5,h:i?2.2:3,dir:[i*.45,1,0],life:i?480:580,age:-Math.abs(i)*40,fin:.08,fout:.55,a:.92});
   c.lueur(P,1.5,{life:800});
   c.etincelles(to,c.n2(8,15),{sp:5,up:3,grav:5,taille:1.1,pal:2});
   plumesTombent(c,{x:to.x,y:to.y,z:to.z},c.n2(4,8),{sp:3.5,up:2.4,life:1100,sc:1.4});
  },

  /* Ailes de feu : Ignis s'envole, déploie deux immenses ailes de flammes, les rabat d'un coup : une rafale de
     plumes de feu fond sur la cible, qui disparaît dans une gerbe en forme d'ailes */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big,ab=c.ab,fs=c.fs;
   const ctr=(ab.t==='enemy'&&t&&!t.dead?J.upos(t).clone().setY(1.2):J.center(u));
   const restore=c.mood('#5a2a08',.42,.4);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const W={base:()=>c.versCam(corpsW(u,1.25),-.55),R:camR(J),sc:big?1.7:1.5,open:0,flap:0,bx:0,bz:0,a:1};
   const vols=[];
   try{
    await J.faceTo(u,ctr);m.fly=1;J.pose(u,{b:-.45,r:-1.2,l:-1.2},320);
    ailes(c,W,360+680+240+40);
    const U=c.sol(u);c.anneau(U,.4,2.4,{life:500,langues:c.n2(4,6),haut:.6});c.lueur(U,1.6,{life:900});
    await J.tw(360,p=>{m.inner.position.y=p*3.2;W.open=p;W.flap=.55*p;
     if(Math.random()<.5)c.etincelles(corpsW(u,1),1,{sp:1.5,up:-.5,grav:2,taille:.7,life:350,pal:2})},J.easeOut);
    J.jaw(u,1);J.pose(u,{b:.45},180);
    // rafale de plumes : parties des ailes, elles arrivent sur la cible avant les dégâts (p=.42)
    const T=fs.length?fs:[t];const nv=c.n2(4,7);
    for(let i=0;i<nv;i++){const f=T[i%T.length];vols.push({f,p0:.02+i*.035,p1:.02+i*.035+.3,st:null,pl:null,A:null,sg:i%2?1:-1})}
    c.anneau(U,1.2,big?9:7.5,{life:680,langues:c.n2(8,12),haut:.9});
    await J.tw(680,p=>{
     m.inner.position.y=(1-Math.min(1,p*2.2))*3.2;
     // battement : les ailes descendent d'un coup puis remontent
     W.flap=.55-Math.sin(Math.min(1,p*1.6)*Math.PI)*1.15;
     vols.forEach(v=>{if(p<v.p0||v.done)return;
      if(!v.st){const B=W.base();v.A={x:B.x+W.R.x*v.sg*1.6,y:B.y+R(.3,1.4),z:B.z+W.R.z*v.sg*1.6};v.st={x:v.A.x,y:v.A.y,z:v.A.z,vx:0,vy:0,vz:0,a:1};v.pl=plumeVol(c,v.st,.75,1e7);v.B=J.wp(v.f,R(.8,1.5))}
      const q=Math.min(1,(p-v.p0)/(v.p1-v.p0)),x=v.A.x+(v.B.x-v.A.x)*q,y=v.A.y+(v.B.y-v.A.y)*q+Math.sin(q*Math.PI)*.8*v.sg,z=v.A.z+(v.B.z-v.A.z)*q;
      v.st.vx=x-v.st.x||1e-3;v.st.vy=y-v.st.y;v.st.vz=z-v.st.z;v.st.x=x;v.st.y=y;v.st.z=z;
      if(q>=1){v.done=true;v.pl.kill();c.etincelles(v.B,c.n2(2,4),{sp:2.5,up:1.5,grav:5,taille:.7,pal:2})}});
     if(p>.42&&!hit){doHit();J.shake(320);
      fs.forEach(f=>{J.hopU(f,1.4);const P=c.versCam(c.sol(f),.3),C=J.wp(f,1.3);
       // la cible prend feu : deux éventails de flammes en forme d'ailes, gerbe, plumes qui retombent
       const Rv=W.R;for(const sg of [-1,1])for(let j=0;j<c.n2(3,5);j++){const a=-.2+j*.38;
        c.langue({x:C.x+Rv.x*sg*.2,y:C.y-.3,z:C.z+Rv.z*sg*.2},{w:.7,h:R(1.8,2.6),dir:[Rv.x*sg*Math.cos(a),Math.sin(a)+.15,Rv.z*sg*Math.cos(a)],life:R(450,600),age:-j*20,fin:.1,fout:.5,a:.9})}
       c.impact({x:P.x,y:1,z:P.z},.95,{glow:1000,fumee:false});
       c.anneau(P,.3,2.4,{life:500,langues:c.n2(5,8),haut:.8});
       plumesTombent(c,{x:C.x,y:C.y+.5,z:C.z},c.n2(3,6),{sp:3.5,up:2.5,life:1200})})}
    },J.easeOut);
    await J.tw(240,p=>{W.open=1-p*.6;W.a=1-p;W.flap=.55*(1-p)});
   }finally{vols.forEach(v=>v.pl&&v.pl.kill());W.a=0;doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Supernova : Ignis monte au ciel en phénix (ailes immenses, couronne de rayons), pique enveloppé de feu
     et explose en étoile sur tout le camp ; puis il redescend pendant qu'une pluie de plumes tombe */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big,ab=c.ab,fs=c.fs;
   const tgt=ab.t==='enemy'&&t&&!t.dead?J.wp(t,1.1):J.center(u);
   const restore=c.mood('#6a3008',.38,.38);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const W={base:()=>c.versCam(corpsW(u,1.2),-.6),R:camR(J),sc:big?1.6:1.3,open:0,flap:0,bx:0,bz:0,a:1};
   const S={base:()=>c.versCam(corpsW(u,1.4),-.9),r:.5,L:.2,rot:0,k:1,a:1};
   let fb=null;
   try{
    await J.faceTo(u,tgt);m.fly=1;J.pose(u,{b:-.45,r:-1.25,l:-1.25},420);
    const vie=500+380+560+60;
    ailes(c,W,vie);
    rayons(c,J,S,c.n2(8,14),500+380);
    const hSky=big?8.4:6.8,U=c.sol(u);
    c.colonne(U,5,{sc:1,life:650,fumee:false});c.anneau(U,.4,3,{life:500,langues:c.n2(5,8)});
    await J.tw(500,p=>{m.inner.position.y=hSky*p;W.open=Math.min(1,p*1.3);W.flap=.4+Math.sin(p*14)*.28;
     S.r=1.6+p*1.2;S.L=p*2.2;S.rot=p*.8;
     if(Math.random()<.5)c.etincelles(corpsW(u,1),1,{sp:2.5,up:1.5,grav:-1,taille:.8,life:450,pal:2})},J.easeOut);
    const uStart=J.upos(u).clone(),dx=tgt.x-uStart.x,dz=tgt.z-uStart.z,dl=Math.hypot(dx,dz)||1;
    J.jaw(u,1);J.pose(u,{b:.55,r:.6,l:.6},220);
    // piqué : ailes rabattues vers l'arrière, boule de feu qui enveloppe le phénix
    fb=c.boule(corpsW(u,1),big?1.25:1,{trail:2.2,fumee:false});
    await J.tw(380,p=>{const q=p*p;m.inner.position.set(dx*q,hSky*(1-q)+.8*q,dz*q);
     W.flap=.4-q*.7;W.bx=-dx/dl*q*.9;W.bz=-dz/dl*q*.9;S.a=1-p;
     const P=corpsW(u,1);fb.move(P.x,P.y,P.z)});
    fb.kill();fb=null;
    doHit();J.flash('#ffdd5588');J.shake(big?1050:780);
    // la supernova : éclair blanc-or, deux ondes, une colonne sur chaque adversaire
    const P0={x:tgt.x,y:0,z:tgt.z};
    c.add({k:1,pal:2,x:tgt.x,y:1.4,z:tgt.z,w:2,h:2,gw:16,gh:16,life:300,fin:.05,fout:.8,a:.8,L:3});
    // ce qui relie Ignis aux adversaires : couronne de rayons autour de lui (l'icône), un rayon de feu vers
    // chaque adversaire et un anneau de feu horizontal qui s'étend jusqu'au plus lointain
    const O=corpsW(u,1),Rv=W.R,rmax=Math.max(big?7.5:5.5,...fs.map(x=>{const q=J.upos(x);return Math.hypot(q.x-P0.x,q.z-P0.z)+1}));
    const nR=c.n2(8,12);
    for(let i=0;i<nR;i++){const a=i/nR*6.283,dx=Rv.x*Math.cos(a),dy=Math.sin(a),dz=Rv.z*Math.cos(a),Lr=(i%2?2.6:4)*(big?1.2:1);
     c.add({k:5,pal:2,x:O.x,y:O.y,z:O.z,dx,dy,dz,w:.34,h:.2,life:520,fin:.05,fout:.5,a:1,f:(q,ph)=>{const d=Math.min(1,ph*4);q.h=Lr*d;q.x=O.x+dx*(.6+q.h*.5);q.y=O.y+dy*(.6+q.h*.5);q.z=O.z+dz*(.6+q.h*.5)}})}
    // rayon de feu vers chaque adversaire : chaîne de courts segments (un long trait serait rétréci par le nuanceur)
    // qui part d'Ignis et court jusqu'à la cible en 150 ms, cœur blanc-or + flammèches le long du trajet
    fs.forEach((x,i)=>{const B=J.wp(x,1.1),dx=B.x-O.x,dy=B.y-O.y,dz=B.z-O.z,d=Math.hypot(dx,dy,dz)||1,ns=Math.max(2,Math.min(c.n2(3,5),Math.ceil(d/2.2)));
     for(let j=0;j<ns;j++){const f=(j+.5)/ns,dl=f*150;
      c.add({k:5,pal:2,x:O.x+dx*f,y:O.y+dy*f,z:O.z+dz*f,dx,dy,dz,w:.42,h:d/ns*1.35,life:420,age:-dl,fin:.08,fout:.6,a:1,L:j===ns-1?.5:0});
      if(j%2===0&&(fs.length<4||j===0))c.add({k:0,pal:j%4?0:2,x:O.x+dx*f,y:O.y+dy*f-.2,z:O.z+dz*f,vy:1.2,up:1,dx:dx*.25,dy:1,dz:dz*.25,w:.7,h:1.5,life:380,age:-dl,fin:.08,fout:.55,a:.9,opt:1})}});
    FeuMoteur.kit(2).anneau(P0,.6,rmax,{life:620,langues:c.n2(10,16),haut:1.1});
    c.anneau(P0,.4,big?5:3.8,{life:580,langues:0});
    fs.forEach(x=>{J.hopU(x,big?1.2:.85,500);const P=c.versCam(c.sol(x),.25);c.colonne(P,5.5,{sc:1,life:750,fumee:false});c.impact({x:P.x,y:1,z:P.z},1,{glow:1100,fumee:false})});
    c.etincelles({x:tgt.x,y:1,z:tgt.z},c.n2(14,26),{sp:8,up:6,grav:7,taille:1.1,life:700,pal:2});
    // pluie de plumes + retour au sol (renaissance : braises dorées qui montent autour d'Ignis)
    plumesTombent(c,{x:tgt.x,y:6,z:tgt.z},c.n2(6,10),{rx:3.7,ry:[0,5],sp:1,up:.4,fall:3.2,life:1500,dl:250});
    await J.tw(560,p=>{m.inner.position.set(dx*(1-p),Math.sin(p*Math.PI)*3.5,dz*(1-p));W.open=1-p*.5;W.a=1-p;W.bx*=.9;W.bz*=.9;W.flap=.3*Math.sin(p*9);
     if(Math.random()<.5)c.etincelles(corpsW(u,.6),1,{sp:1,up:3,grav:-2,taille:.8,life:500,pal:2})},J.easeOut);
   }finally{if(fb)fb.kill();W.a=0;S.a=0;doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Supernova (cinématique longue, montée) : un œuf de feu se resserre sur Ignis pendant que les flammes
     convergent vers lui en spirale (1400 ms comme l'original) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,C=J.wp(u,1.4),U=c.sol(u);
   const egg=c.boule(C,2,{trail:.4,trainee:false,fumee:false});
   c.lueur(U,2.6,{life:1500,a:.8});
   FeuMoteur.kit(2).anneau(U,3.2,.8,{life:1400,langues:c.n2(6,10),haut:.7});
   c.emettre(1300,()=>{
    if(Math.random()<(c.low()?.35:.7)){const a=R(0,6.283),r=R(2.5,4.2),sx=C.x+Math.cos(a)*r,sy=C.y+rs()*2.5,sz=C.z+Math.sin(a)*r,tw=R(1.5,2.5);
     c.add({k:0,x:sx,y:sy,z:sz,w:.4,h:1,life:420,fin:.1,fout:.35,a:.9,opt:1,f:(q,ph)=>{const k=ph*ph,an=a+ph*tw,rr=r*(1-k);q.x=C.x+Math.cos(an)*rr;q.y=sy+(C.y-sy)*k;q.z=C.z+Math.sin(an)*rr;q.dx=Math.cos(an);q.dy=.3;q.dz=Math.sin(an);q.h=1-ph*.5}})}
    if(Math.random()<.35)c.etincelles(C,1,{sp:2.5,up:1,grav:0,taille:.7,life:300,pal:2});
   });
   try{
    await J.tw(1400,p=>{const sc=Math.max(.35,(3-p*2.3+Math.sin(p*50)*.05)*.62);egg.sc=sc;if(egg.parts[0])egg.parts[0].w=egg.parts[0].h=1.45*sc;egg.move(C.x,C.y,C.z)},J.easeIn);
   }finally{egg.kill()}
  },

  /* Supernova (cinématique longue, final) : Ignis renaît dans une colonne de feu doré, une onde s'ouvre et
     des plumes retombent tout autour (920 ms comme l'original) */
  fin:async(u,t,ap,c)=>{
   const J=c.jeu,U=c.sol(u);
   c.anneau(U,.5,5,{life:800,langues:c.n2(8,12)});
   FeuMoteur.kit(2).colonne(U,9,{sc:1.2,life:900,fumee:false});
   plumesTombent(c,{x:U.x,y:5,z:U.z},c.n2(8,14),{rx:4.5,ry:[0,4],sp:1,up:.3,fall:3,life:1200,dl:500});
   await J.wait(920);
  }
 });
})();

/* ===== feu_kaldera.js ===== */
/* Kaldera (dragon légendaire du volcan, colosse antique, écailles pourpres, griffes noires, bombes de lave) :
   vraies flammes par FeuMoteur. Teinte orange (pal 0) pour le feu, cœur blanc-jaune (pal 2) pour le magma
   le plus chaud, roches noires et fumée sombre partout : c'est le volcan entier qui attaque (griffes,
   météores, cœur du volcan qui éclate), pas un souffle.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Griffe de lave (basic)     : A.claw du jeu = melee (course 380, armé 190, frappe 90, dégâts)
     - Pluie de météores (special): cinematiques.js chaineDeVolcans (faceTo, 220, 440, 920 dégâts à p>=.28, 320)
     - Fin du monde (ult)         : cinematiques.js coeurDeVolcan (faceTo, 480, 640 dégâts à p>.24, 260)
     - Fin du monde (cinéma)      : SIG.kaldera charge (1500) / fin (3 x 180 + 600 + 420) de index.html */
(()=>{
 if(!window.FeuMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;

 // vecteur « droite de l'écran » à plat (pour dessiner dans le plan de la caméra)
 function camR(J){const cam=J.T3().camera,v=new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld,0);v.y=0;if(v.lengthSq()<1e-6)v.set(1,0,0);return v.normalize()}

 // bloc de roche noire incandescente projeté (balistique, d'après l'âge) : roche sombre + cœur de magma
 function roche(c,P,v,o={}){
  const sz=o.sz||R(.4,.7),gr=o.grav===undefined?14:o.grav,vie=o.life||R(900,1200),sol=.15,age0=o.age||0;
  const dy=P.y-sol,tl=(v.y+Math.sqrt(Math.max(0,v.y*v.y+2*gr*dy)))/gr;
  const at=(p)=>{const t=Math.max(0,Math.min(p.age/1000,tl));p.x=P.x+v.x*t;p.z=P.z+v.z*t;p.y=Math.max(sol,P.y+v.y*t-gr*t*t/2)};
  if(!c.add({k:3,pal:1,x:P.x,y:P.y,z:P.z,w:sz,h:sz*R(.8,1.05),life:vie,age:age0,fin:.03,fout:.25,a:1.8,f:at}))return;
  c.add({k:1,pal:0,x:P.x,y:P.y,z:P.z,w:sz*.6,h:sz*.6,life:vie,age:age0,fin:.03,fout:.5,a:.85,f:(p,ph)=>{at(p);p.w=p.h=sz*(.62-.32*ph)}});
  if(o.trainee!==false&&!c.low())c.add({k:0,x:P.x,y:P.y,z:P.z,w:sz*.9,h:sz*2.4,life:Math.min(vie,tl*1000+60),age:age0,fin:.05,fout:.4,a:.8,opt:1,f:(p)=>{
   const t=Math.max(0,p.age/1000);at(p);p.dx=-v.x;p.dy=-(v.y-gr*t);p.dz=-v.z}});
 }
 function gerbe(c,P,n,o={}){
  const sp=o.sp||4,up=o.up||8;
  for(let i=0;i<n;i++){const a=R(0,6.283),e=R(.35,1);
   roche(c,{x:P.x+Math.cos(a)*.3,y:o.y||.6,z:P.z+Math.sin(a)*.3},{x:Math.cos(a)*sp*e,y:up*R(.7,1.15),z:Math.sin(a)*sp*e},{sz:R(.4,.7)*(o.sc||1)})}
 }
 // météore piloté à la main : boule de feu + roche noire à l'avant + fumée sombre derrière.
 // m.at(q) le place sur sa trajectoire (q de 0 à 1), m.kill() le retire.
 function meteore(c,A,B,sc){
  const b=c.boule(A,sc,{trail:1.8,fumee:false,trainee:false});
  const st={x:A.x,y:A.y,z:A.z,lt:0,lt2:0,q:0};
  const dx=B.x-A.x,dy=B.y-A.y,dz=B.z-A.z,l=Math.hypot(dx,dy,dz)||1;
  // la roche suit la taille courante de la boule (b.sc) et dépasse à l'avant
  const rk=c.add({k:3,pal:1,x:A.x,y:A.y,z:A.z,w:sc,h:sc,life:1e7,fin:0,fout:0,a:1.7,f:(p)=>{const k=b.sc;p.x=st.x+dx/l*k*.55;p.y=st.y+dy/l*k*.55;p.z=st.z+dz/l*k*.55;p.w=k*.95;p.h=k*.85}});
  return{b,at(q){const mv=q-st.q>.002;st.q=q;st.x=A.x+dx*q;st.y=A.y+dy*q;st.z=A.z+dz*q;b.move(st.x,st.y,st.z);
    const now=performance.now(),k=b.sc;
    // traînée de feu et fumée noire seulement quand il tombe (sinon elles s'empilent sur place)
    if(mv&&now-st.lt2>(c.low()?80:45)){st.lt2=now;c.add({k:0,x:st.x-dx/l*k*.3,y:st.y-dy/l*k*.3,z:st.z-dz/l*k*.3,dx:-dx+rs()*l*.3,dy:-dy,dz:-dz+rs()*l*.3,w:k*R(.7,1),h:k*R(1.8,2.6),life:R(260,380),fin:.05,fout:.7,a:.9,opt:1})}
    if(now-st.lt>(c.low()?220:130)){st.lt=now;c.add({k:3,pal:1,x:st.x-dx/l*k,y:st.y-dy/l*k,z:st.z-dz/l*k,vy:.4,w:k*1.1,h:k*1.1,gw:1.2,gh:1.2,life:R(600,850),fin:.1,fout:.7,a:.75,opt:1})}},
   kill(){b.kill();if(rk)rk.life=rk.age+1}};
 }
 // petite météorite légère (2 instances) qui tombe de A sur B en dur ms après dl ms, puis petit impact
 function meteorite(c,A,B,dur,dl,sc){
  let fait=false;
  const pos=(p)=>{const q=Math.max(0,Math.min(1,(p.age)/dur)),e=q*q;return{x:A.x+(B.x-A.x)*e,y:A.y+(B.y-A.y)*e,z:A.z+(B.z-A.z)*e,q}};
  const land=()=>{if(fait)return;fait=true;c.lueur(B,.9*sc+.3,{life:600,a:.8});c.langue({x:B.x,y:.03,z:B.z},{gr:1,w:.9*sc,h:1.6*sc,life:450,fin:.08,fout:.5,a:.9,opt:1});
   c.etincelles({x:B.x,y:.3,z:B.z},c.n2(2,4),{sp:3,up:3.5,grav:9,taille:.8,life:380});c.add({k:4,x:B.x,y:.05,z:B.z,w:R(.6,.9)*sc,h:R(.5,.8)*sc,dx:rs(),dz:rs(),life:R(700,1000),fin:.1,fout:.4,a:1})};
  c.add({k:1,pal:2,x:A.x,y:A.y,z:A.z,w:.7*sc,h:.7*sc,life:dur+40,age:-dl,fin:.05,fout:0,a:1,f:(p)=>{const o=pos(p);p.x=o.x;p.y=o.y;p.z=o.z;if(p.age>=dur){land();p.a=0}}});
  c.add({k:0,x:A.x,y:A.y,z:A.z,w:.75*sc,h:2.6*sc,life:dur,age:-dl,fin:.05,fout:0,a:.9,dx:A.x-B.x,dy:A.y-B.y,dz:A.z-B.z,f:(p)=>{const o=pos(p);p.x=o.x;p.y=o.y;p.z=o.z}});
 }
 // cratère d'un gros météore : lave, onde, colonne, gerbe de roches, fumée noire, étincelles
 function cratere(c,P,big,sr){   // sr : beaucoup de cratères en même temps -> moins de pièces
  c.flaque(P,big?1.6:1.3,{life:1500,langues:sr?0:c.n2(1,2)});
  c.anneau(P,.5,big?3.4:2.6,{life:600,langues:sr?c.n2(3,4):c.n2(6,8),haut:1});
  c.impact({x:P.x,y:1,z:P.z},big?1.2:1,{glow:1200,palFumee:1,fumee:!sr});
  gerbe(c,P,sr?c.n2(1,2):c.n2(2,3),{sp:4,up:8});
  c.etincelles({x:P.x,y:.5,z:P.z},sr?c.n2(3,5):c.n2(6,10),{sp:6,up:6,grav:10,taille:1.1,life:600});
  c.fumee({x:P.x,y:1.8,z:P.z},sr?1:2,{w:2,h:2,gw:1.3,gh:1.3,vy:1,life:1500,pal:1});
 }

 FeuMoteur.dragon('kaldera',{
  pal:0,

  /* Griffe de lave : les griffes noires rougeoient pendant l'élan, puis trois entailles de feu déchirent la cible
     et laissent des fissures de lave à ses pieds */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;
   await J.runTo(u,J.near(u,t,2.4),380);
   const tp=J.upos(t),up=J.upos(u),fx=tp.x-up.x,fz=tp.z-up.z,fl=Math.hypot(fx,fz)||1;
   const griffe=()=>{const p=J.wp(u,.75);return{x:p.x+fx/fl*.9,y:p.y,z:p.z+fz/fl*.9}};
   const G0=griffe();
   c.add({k:1,x:G0.x,y:G0.y,z:G0.z,w:.55,h:.55,life:300,fin:.3,fout:.2,a:.9,L:.6,f:(p,ph)=>{const q=griffe();p.x=q.x;p.y=q.y;p.z=q.z;p.w=p.h=.45+ph*.35}});
   for(let i=0;i<3;i++)c.add({k:0,x:G0.x,y:G0.y,z:G0.z,w:.32,h:.9,life:300,fin:.3,fout:.3,a:.85,f:(p,ph)=>{const q=griffe();p.x=q.x+(i-1)*.18;p.y=q.y+.1;p.z=q.z;p.dx=fx/fl*.4;p.dy=1;p.dz=fz/fl*.4}});
   await J.pose(u,{r:-2.1,b:-.4},190);await J.pose(u,{r:-.9,b:.3},90);
   J.shake(170);ap();
   // trois entailles en diagonale dans le plan de l'écran, un peu devant la cible
   const Rv=camR(J),L=c.low(),C0=c.versCam(J.wp(t,1.5),1.7),sgn=(Rv.x*fx+Rv.z*fz)>=0?1:-1,C={x:C0.x+Rv.x*sgn*.35,y:C0.y,z:C0.z+Rv.z*sgn*.35};
   const dx=Rv.x*.62,dy=-.78,dz=Rv.z*.62;          // de haut-gauche vers bas-droite
   const nx=Rv.x*.78,ny=.62,nz=Rv.z*.78;            // décalage entre les entailles
   for(let i=0;i<3;i++){const o=(i-1)*.72,len=i===1?4.3:3.6,ax=C.x+nx*o-dx*len/2,ay=C.y+ny*o-dy*len/2,az=C.z+nz*o-dz*len/2,dl=i*35;
    // la flamme de l'entaille (base au départ, pointe vers le bas-droite), qui s'allonge très vite
    c.add({k:0,x:ax,y:ay,z:az,dx,dy,dz,w:.75,h:.1,life:600,age:-dl,fin:.02,fout:.6,a:1,L:i===1?1.2:0,f:(p,ph)=>{p.h=len*Math.min(1,p.age/70)*(1+ph*.15);p.w=.75*(1-ph*.5)}});
    // le trait chauffé à blanc au cœur
    c.add({k:5,pal:2,x:ax+dx*len/2,y:ay+dy*len/2,z:az+dz*len/2,dx,dy,dz,w:.24,h:len*.95,life:340,age:-dl,fin:.05,fout:.6,a:1});
    // braises qui tombent de l'entaille
    if(!L)for(let k=0;k<3;k++){const f=(k+.5)/3;c.etincelles({x:ax+dx*len*f,y:ay+dy*len*f,z:az+dz*len*f},2,{sp:1.5,up:.5,grav:8,taille:.7,life:400})}
   }
   const P=c.versCam(c.sol(t),.3);
   c.lueur(P,1.9,{life:1000});
   c.impact({x:P.x,y:1,z:P.z},.9,{glow:900,palFumee:1,fumee:false});
   c.add({k:4,x:P.x,y:.05,z:P.z,w:2.4,h:1.6,dx:Rv.x,dz:Rv.z,life:1100,fin:.08,fout:.4,a:1});
   for(let i=0;i<c.n2(2,3);i++)c.langue({x:P.x+(i-1)*.6,y:.03,z:P.z+rs()*.3},{gr:1,w:R(.9,1.2),h:R(1.6,2.4),life:R(450,650),age:-60-i*40,fin:.1,fout:.5,a:.85});
   c.braises(J.wp(t,1.1),c.n2(4,8),{sp:3,up:2,g:3,life:600,size:.1});
  },

  /* Pluie de météores : Kaldera rugit, des rochers en feu se forment dans le ciel noirci et s'abattent sur
     chaque adversaire (avec des météorites plus petites tout autour) */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big,ab=c.ab,fs=c.fs,s=J.side(u);
   const tgt=ab.t==='enemy'&&t&&!t.dead?J.wp(t,0):J.center(u);
   const restore=c.mood('#3a0c06',.36,.32);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const M=fs.map((f,i)=>{const P=c.versCam(c.sol(f),.25),A={x:P.x+s*1.6+rs()*1.2,y:6+R(0,.8),z:P.z-2.2+rs()*1};return{P,A,m:null,done:false}});
   const Z=c.zone(fs);
   const sec=[];const ns=fs.length>3?c.n2(2,3):c.n2(4,7);
   for(let i=0;i<ns;i++){const B=Z?{x:Z.cx+rs()*Z.rx*1.8,y:.1,z:Z.cz+rs()*Z.rz*1.8}:{x:tgt.x,y:.1,z:tgt.z};sec.push({B,A:{x:B.x+s*3+rs()*2,y:8+R(0,1.5),z:B.z-2},p0:R(.05,.75),on:false})}
   try{
    await J.faceTo(u,tgt);
    J.pose(u,{b:-.4,r:-.8,l:-.8},260);
    const G=J.mouthP(u);c.add({k:1,x:G.x,y:G.y,z:G.z,w:.7,h:.7,gw:1.5,gh:1.5,life:420,fin:.2,fout:.6,a:.8,L:1,f:(p)=>{const q=J.mouthP(u);p.x=q.x;p.y=q.y;p.z=q.z}});
    c.fumee({x:M.length?M[0].A.x:tgt.x,y:7.2,z:M.length?M[0].A.z:tgt.z},3,{w:4,h:2.8,gw:.8,gh:.5,vy:.1,life:1900,pal:1,a:.75});
    await J.wait(220);
    J.pose(u,{b:.45,r:.3,l:.3},160);J.shake(380);
    const U=c.sol(u);c.anneau(U,.5,3.5,{life:450,langues:c.n2(6,8),haut:.8});c.lueur(U,1.8,{life:700});
    // les rochers se forment dans le ciel et grossissent
    M.forEach(o=>{o.m=meteore(c,o.A,o.P,.2)});
    await J.tw(440,p=>{M.forEach(o=>{if(!o.m)return;const sc=.25+p*(big?1.35:1.15);o.m.b.sc=sc;if(o.m.b.parts[0])o.m.b.parts[0].w=o.m.b.parts[0].h=1.45*sc;o.m.at(p*.08)})},J.easeOut);
    await J.tw(920,p=>{
     // chute des gros météores : arrivée exactement au moment des dégâts d'origine (p=.28)
     M.forEach(o=>{if(o.done||!o.m)return;const q=Math.min(1,p/.28);o.m.at(.08+.92*q*q);
      if(q>=1){o.done=true;o.m.kill();cratere(c,o.P,big,M.length>3)}});
     sec.forEach(o=>{if(o.on||p<o.p0)return;o.on=true;meteorite(c,o.A,o.B,330,0,R(.7,1))});
     if(p>=.28&&!hit){doHit();J.flash('#ffd0a088');J.shake(big?340:240);fs.forEach(x=>J.hopU(x,big?1.15:.8,460))}
    });
    await J.tw(320,()=>{});
   }finally{M.forEach(o=>o.m&&o.m.kill());doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Fin du monde : au milieu des adversaires, le cœur du volcan sort du sol (boule de magma blanc, éclats de
     roche et anneau de feu qui tournent autour), pulse, crache huit jets de flammes puis éclate sur tout le camp */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big,ab=c.ab,fs=c.fs;
   const ctr=(ab.t==='enemy'&&t&&!t.dead?J.upos(t).clone():J.center(u)).setY(.1);
   const restore=c.mood('#3a0a04',.32,.28);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const S=big?1.9:1.5,st={y:-1.5,sc:.4,rot:0,a:1};
   let core=null;const vie=480+640+260+400;
   try{
    await J.faceTo(u,ctr);J.jaw(u,1);J.pose(u,{b:-.35,r:-.9,l:-.9},300);
    // le sol se fend et rougeoie
    c.flaque(ctr,2.2,{life:vie,langues:c.n2(2,3)});
    c.lueur(ctr,3.6,{life:vie,fin:.15,a:1});
    core=c.boule({x:ctr.x,y:st.y,z:ctr.z},.4,{trail:.5,trainee:false,fumee:false,pal:2});
    const C=()=>({x:ctr.x,y:Math.max(.2,st.y),z:ctr.z});
    // éclats de roche en orbite (la coque du cœur, comme sur l'icône)
    const ne=c.n2(6,10);
    for(let i=0;i<ne;i++){const a0=i/ne*6.283,r0=R(1,1.15),yy=R(-.6,.6),sz=R(.7,1.05);
     c.add({k:3,pal:1,x:ctr.x,y:0,z:ctr.z,w:sz,h:sz*.85,life:480+640+60,fin:.1,fout:.05,a:1.85,f:(p)=>{const q=C(),a=a0+st.rot,r=st.sc*r0*1.15;p.x=q.x+Math.cos(a)*r;p.z=q.z+Math.sin(a)*r*.6;p.y=q.y+yy*st.sc+Math.sin(a)*r*.25}})}
    // anneau de feu incliné qui tourne autour du cœur
    const nr=c.n2(8,14);
    for(let i=0;i<nr;i++){const a0=i/nr*6.283;
     c.add({k:0,x:ctr.x,y:0,z:ctr.z,w:.6,h:1.1,life:480+640,fin:.15,fout:.1,a:.85,f:(p,ph)=>{const q=C(),a=a0+st.rot*2.2,r=st.sc*1.75;const cx=Math.cos(a),sn=Math.sin(a);
      p.x=q.x+cx*r;p.y=q.y+sn*r*.35+cx*r*.18;p.z=q.z+sn*r*.75;p.dx=-sn;p.dy=.25;p.dz=cx;p.h=1.1+st.sc*.5}})}
    await J.tw(480,p=>{st.y=-1.5+p*4.7;st.sc=Math.max(.2,S*p+Math.sin(p*28)*.12);st.rot=p*2.5;
     const sc=st.sc*1.15;core.sc=sc;if(core.parts[0])core.parts[0].w=core.parts[0].h=1.45*sc;core.move(ctr.x,Math.max(.2,st.y),ctr.z);
     if(Math.random()<.5)c.etincelles({x:ctr.x+rs()*2,y:.2,z:ctr.z+rs()*2},1,{sp:1.5,up:4,grav:5,taille:.9,life:400})},J.easeOut);
    J.shake(big?540:380);
    c.anneau(ctr,.6,big?6:4.8,{life:450,langues:c.n2(8,12)});
    // huit jets de flammes horizontaux qui tournent
    const nj=c.n2(6,8);
    for(let i=0;i<nj;i++)c.add({k:0,x:ctr.x,y:2.2,z:ctr.z,w:1,h:.2,life:640,fin:.15,fout:.4,a:.95,L:i%4===0?.8:0,f:(p,ph)=>{const a=i/nj*6.283+ph*1.4,q=C();
     p.x=q.x+Math.cos(a)*st.sc*.6;p.z=q.z+Math.sin(a)*st.sc*.6;p.y=q.y;p.dx=Math.cos(a);p.dy=.12;p.dz=Math.sin(a);p.h=Math.min(1,ph*3.2)*(big?6:5);p.w=1.1}});
    await J.tw(640,p=>{
     const pulse=1+Math.sin(p*36)*.15;st.sc=S*pulse*(1-p*.2);st.rot=2.5+p*4;
     const sc=st.sc*1.15;core.sc=sc;if(core.parts[0])core.parts[0].w=core.parts[0].h=1.45*sc;core.move(ctr.x,st.y,ctr.z);
     if(p>.24&&!hit){doHit();J.flash('#ffd0a088');J.shake(big?700:500);
      // l'éclatement : roches et flammes sur chaque adversaire
      gerbe(c,{x:ctr.x,y:0,z:ctr.z},c.n2(3,6),{y:3,sp:6,up:6,sc:1.3});
      fs.forEach(f=>{J.hopU(f,1.6);const P=c.versCam(c.sol(f),.25);c.impact({x:P.x,y:1,z:P.z},1,{glow:1100,palFumee:1});
       c.etincelles(J.wp(f,1),c.n2(4,8),{sp:4.6,up:3.5,grav:6,taille:1,life:450})})}
    });
    // le cœur se dilate et s'éteint dans un nuage noir
    c.fumee({x:ctr.x,y:3.2,z:ctr.z},3,{w:2.6,h:2.6,gw:1.5,gh:1.5,vy:.8,life:1400,pal:1});
    await J.tw(260,p=>{const sc=S*1.15*(.85+p*.5);core.sc=sc;if(core.parts[0]){core.parts[0].w=core.parts[0].h=1.45*sc;core.parts[0].a=1-p}core.move(ctr.x,st.y,ctr.z)});
   }finally{if(core)core.kill();doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Fin du monde (cinématique longue, montée) : le sol se fend sous Kaldera, des bombes de lave jaillissent
     autour de lui, et un météore géant grossit dans le ciel derrière (1500 ms comme l'original) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,s=J.side(u),U=c.sol(u);
   if(J.dim)J.dim(.2,300);
   c.flaque(U,2.4,{life:1900,langues:c.n2(2,3)});
   c.lueur(U,3.4,{life:1900,a:.9});
   c.anneau(U,3.2,1,{life:900,langues:c.n2(6,10),haut:.8});
   J.shake(1200);
   const foe=J.foes(u),Z=c.zone(foe),fx=Z?Z.cx:-s*5.4;
   const A={x:fx+s*8,y:30,z:-14},b=c.boule(A,.3,{trail:1.6,fumee:false});
   let lt=0;
   try{
    await J.tw(1500,p=>{const sc=.3+p*3.4;b.sc=sc;if(b.parts[0])b.parts[0].w=b.parts[0].h=1.45*sc;b.move(A.x,30-p*6,A.z);
     const now=performance.now();
     if(now-lt>(c.low()?220:120)){lt=now;const a=R(0,6.283),r=R(1.2,2.6);
      roche(c,{x:U.x+Math.cos(a)*r,y:.3,z:U.z+Math.sin(a)*r},{x:Math.cos(a)*R(.5,1.5),y:R(7,11),z:Math.sin(a)*R(.5,1.5)},{sz:R(.35,.6),life:900});
      c.langue({x:U.x+Math.cos(a)*r,y:.02,z:U.z+Math.sin(a)*r},{gr:1,w:R(.6,.9),h:R(1.2,1.9),life:R(400,600),fin:.1,fout:.5,a:.85,opt:1})}
    },J.easeIn);
   }finally{b.kill()}
  },

  /* Fin du monde (cinématique longue, final) : trois ondes de feu sur le camp adverse puis une pluie de
     météorites (mêmes attentes : 3 x 180 ms puis 600 + 420 ms) */
  fin:async(u,t,ap,c)=>{
   const J=c.jeu,s=J.side(u),foe=J.foes(u),Z=c.zone(foe),P={x:Z?Z.cx:-s*5.4,y:0,z:Z?Z.cz:0};
   for(let i=0;i<3;i++){FeuMoteur.kit(i%2?2:0).anneau(P,.6,7-i*1.5,{life:900,langues:c.n2(6,10),haut:i===0?1.1:.8});await J.wait(180)}
   const n=c.n2(10,18);
   for(let i=0;i<n;i++){const B={x:P.x+rs()*9,y:.1,z:P.z+rs()*7},A={x:B.x+1.5,y:11+R(0,3),z:B.z};meteorite(c,A,B,420,R(0,600),R(.7,1.1))}
   await J.wait(600+420);
  }
 });
})();

/* ===== feu_pyrrhos.js ===== */
/* Pyrrhos (Ravageur de braise, sombre et brutal) : vraies flammes pour ses attaques, par FeuMoteur.
   Teinte rouge sombre (pal 1) et fumée NOIRE (la fumée des teintes 0-2 est sombre) : un feu lourd, charbonneux.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Souffle noir (basic)    : A.proj du jeu (faceTo, pose 150, vol 340 ms, dégâts à l'arrivée)
     - Terre brûlée (special)  : cinematiques.js tornadeDeFeu (faceTo, envol 380 easeOut, 920 dégâts à p>.45, descente 340)
     - Cataclysme (ult)        : cinematiques.js lanceDeLave (faceTo, 320 easeOut, 620 dégâts à p>.45) ; sans SIG :
                                 en cinématique longue, « charge » remplace defCharge (attente 1300 ms). */
(()=>{
 if(!window.FeuMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;

 // sol fendu (l'icône de Terre brûlée) : croûte de lave sombre aux veines vives + fissures + flammes dans les fentes
 function solFendu(c,P,r,vie,dl){
  c.add({k:4,x:P.x,y:.05,z:P.z,w:r*2.2,h:r*2.2*R(.85,1),dx:rs(),dz:rs(),life:vie,age:-dl,fin:.1,fout:.3,a:1});
  c.add({k:2,x:P.x,y:.07,z:P.z,w:r*2.6,h:r*2.6,life:vie*.9,age:-dl,fin:.06,fout:.5,a:1});
 }
 // fente qui court au sol de a vers b (petites langues basses posées en ligne, en vague)
 function fente(c,a,b,dur,vie){
  const dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1,n=Math.max(2,Math.round(L/(c.low()?1.6:.9)));
  for(let i=0;i<n;i++){const f=(i+.5)/n,j=rs()*.35;
   c.add({k:0,gr:1,x:a.x+dx*f-dz/L*j,y:.02,z:a.z+dz*f+dx/L*j,dx:rs()*.2,dy:1,dz:rs()*.2,w:R(.45,.7),h:R(.6,1.1),life:vie,age:-dur*f,fin:.15,fout:.45,a:.85,opt:1})}
  c.add({k:2,x:(a.x+b.x)/2,y:.065,z:(a.z+b.z)/2,dx,dz,w:.9,h:L+.6,life:vie+dur,fin:.2,fout:.5,a:.75});
 }
 // éruption dans les fentes autour d'une cible : couronne de langues, flamme centrale, fumée noire, étincelles
 function eruption(c,P,big){
  const n=c.n2(4,7),r=big?.9:.75;
  for(let i=0;i<n;i++){const a=i/n*6.283+R(-.3,.3);
   c.langue({x:P.x+Math.cos(a)*r,y:.02,z:P.z+Math.sin(a)*r},{gr:1,w:R(.7,1),h:R(1.6,2.4),gh:.8,dir:[Math.cos(a)*.25,1,Math.sin(a)*.25],life:R(650,850),age:-R(0,90),fin:.1,fout:.45,a:.92,opt:i>3?1:0})}
  c.langue({x:P.x,y:.02,z:P.z},{gr:1,w:1.3,h:3,gh:1.2,life:700,fin:.08,fout:.5,a:.9,L:.9});
  c.fumee({x:P.x,y:1.6,z:P.z},3,{w:1.8,h:1.8,gw:1.3,gh:1.3,vy:R(1,1.6),life:1500,a:.7});
  c.etincelles({x:P.x,y:.4,z:P.z},c.n2(6,12),{sp:4,up:6,grav:9,taille:1,life:600,pal:0});
 }

 FeuMoteur.dragon('pyrrhos',{
  pal:1,

  /* Souffle noir : un torrent de fumée noire veiné de feu sort de la gueule et s'écrase sur la cible */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;
   await J.faceTo(u,J.upos(t));await J.pose(u,{b:-.3},150);J.jaw(u,1);J.pose(u,{b:.25},90);
   const a=J.mouthP(u),to=J.wp(t,1.2);let lt=0;
   await c.tir(a,to,340,{sc:.62,trail:1.4,arc:0,palFumee:1,pendant:(p,b)=>{
    const now=performance.now();if(now-lt<(c.low()?40:16))return;lt=now;
    const q=Math.max(0,p-Math.random()*.4),x=a.x+(to.x-a.x)*q,y=a.y+(to.y-a.y)*q,z=a.z+(to.z-a.z)*q,dx=to.x-a.x,dy=to.y-a.y,dz=to.z-a.z;
    // volutes de fumée noire qui gonflent le long du souffle
    for(let i=0;i<c.n2(1,2);i++)c.add({k:3,x:x+rs()*.45,y:y+rs()*.45,z:z+rs()*.45,vx:dx*.3,vy:.35,vz:dz*.3,drag:1.2,w:.9+q*.8,h:.9+q*.8,gw:2.2,gh:2.2,life:R(700,950),fin:.08,fout:.6,a:1,opt:1});
    // filet de feu couché dans le sens du souffle
    if(Math.random()<.7)c.add({k:0,x:x+rs()*.35,y:y+rs()*.35,z:z+rs()*.35,vx:dx*.6,vy:dy*.6,vz:dz*.6,drag:2,dx:-dx,dy:-dy+rs()*.4,dz:-dz,w:R(.25,.4),h:R(.9,1.4),life:R(260,380),fin:.1,fout:.6,a:.9,pal:Math.random()<.5?0:1,opt:1});
   }});
   J.jaw(u,0);J.shake(180);ap();
   const P=c.versCam(c.sol(t),.3);
   c.impact({x:to.x,y:to.y,z:to.z},.85,{glow:800,palFumee:1});
   c.fumee({x:to.x,y:to.y,z:to.z},5,{w:1.8,h:1.8,gw:2.2,gh:2.2,vy:R(.4,.9),vx:0,life:1300,a:1});
   c.langue({x:P.x,y:.03,z:P.z},{gr:1,w:.9,h:1.8,life:560,fin:.1,fout:.55,a:.9,pal:0});
   c.etincelles({x:to.x,y:to.y,z:to.z},c.n2(5,10),{sp:3.5,up:3,grav:7,taille:.9,pal:0});
  },

  /* Terre brûlée : Pyrrhos s'élève et souffle vers le sol, la terre se fend sous la cible, les fentes courent
     jusqu'à chaque adversaire et le feu jaillit de partout (tous les adversaires sont touchés) */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big,ab=c.ab,all=J.foes(u).filter(x=>!x.dead);
   const tv=ab.t==='enemy'&&t&&!t.dead?t:null,ctr=tv?J.wp(tv,1):J.center(u);
   const restore=c.mood('#3a0c06',.36,.32);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const C0=tv?c.sol(tv):{x:ctr.x,y:0,z:ctr.z};
   const pts=(all.length?all:[tv].filter(Boolean)).map(x=>({x,P:c.versCam(c.sol(x),.15)}));
   try{
    await J.faceTo(u,ctr);m.fly=1;J.jaw(u,1);J.pose(u,{b:-.35,r:-.9,l:-.9},320);
    // la terre commence à rougeoyer sous la cible
    c.lueur(C0,big?2.6:2.1,{life:1900,fin:.3,fout:.4,a:.85});
    let lt=0;
    await J.tw(380,p=>{m.inner.position.y=p*2.6;
     const now=performance.now();if(now-lt<(c.low()?70:35))return;lt=now;
     // souffle noir dirigé vers le sol
     const M=J.mouthP(u),dx=C0.x-M.x,dy=-M.y,dz=C0.z-M.z;
     c.add({k:3,x:M.x,y:M.y,z:M.z,vx:dx*1.4,vy:dy*1.4,vz:dz*1.4,drag:1.2,w:.6,h:.6,gw:2,gh:2,life:700,fin:.1,fout:.6,a:.8,opt:1});
     if(Math.random()<.6)c.langue(M,{dir:[dx,dy,dz],vx:dx*1.5,vy:dy*1.5,vz:dz*1.5,drag:1,w:.5,h:1.4,life:300,fin:.05,fout:.5,a:.85,opt:1});
    },J.easeOut);
    J.shake(big?950:700);
    // la croûte se fend sous la cible puis les fentes courent vers les autres adversaires
    solFendu(c,C0,big?2.5:2.2,1900,0);
    pts.forEach(o=>{const d=Math.hypot(o.P.x-C0.x,o.P.z-C0.z);if(d>1.2){fente(c,C0,o.P,380,1300);solFendu(c,o.P,big?1.9:1.7,1600,320)}});
    await J.tw(920,p=>{
     if(p>.45&&!hit){doHit();J.flash('#ffd0a088');pts.forEach(o=>{J.hopU(o.x,big?1.15:.8,460);eruption(c,o.P,big)})}
    });
    await J.tw(340,p=>{m.inner.position.y=2.6*(1-p)});
   }finally{doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Cataclysme : le ciel rougeoie au-dessus de la cible, un rocher en fusion s'en arrache et s'écrase sur elle */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big,ab=c.ab,fs=c.fs,s=J.side(u);
   const tv=ab.t==='enemy'&&t&&!t.dead?t:null,tgt=tv?J.wp(tv,1.2):J.center(u);
   const restore=c.mood('#3a0a04',.32,.28);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const end={x:tgt.x,y:.7,z:tgt.z},sky={x:tgt.x+s*3.2,y:9,z:tgt.z-1.2};
   let rock=null,crust=null;
   try{
    await J.faceTo(u,tgt);J.jaw(u,1);J.pose(u,{b:-.35,r:-.8,l:-.8},260);
    // une tache de lumière rouge au sol prévient de l'impact
    c.lueur({x:end.x,y:0,z:end.z},big?2.4:2,{life:1100,fin:.4,fout:.2,a:.8});
    const S=big?2:1.6;
    // boule sans traînée automatique (sa traînée est tenue à la main ci-dessous, pour l'éteindre à l'impact)
    rock=c.boule(sky,S,{trail:.8,trainee:false,palFumee:1});
    const base=rock.parts.map((q,i)=>q?[q.w*(i?.8:.75),q.h*(i?.8:.75)]:null);   // flammes réduites autour du rocher
    const taille=k=>rock.parts.forEach((q,i)=>{if(q&&base[i]){q.w=base[i][0]*k;q.h=base[i][1]*k}});
    // le rocher : cœur de roche noire (deux bouffées de fumée sombre opaques superposées) + veines de lave (étincelles fixes)
    crust=[];const rk0=S*1.45*.62;
    crust.push(c.add({k:7,pal:1,x:sky.x,y:sky.y,z:sky.z,w:rk0*.4,h:rk0*.4,life:1e7,fin:0,fout:0,a:1}));
    const posC=(x,y,z,k)=>crust.forEach(q=>{if(!q)return;q.x=x;q.y=y;q.z=z;q.w=rk0*k;q.h=rk0*k*.88});
    const trainee=[];
    let lt=0;
    await J.tw(320,p=>{
     const k=.2+p*.8,sc=S*k;taille(k);
     const jx=Math.sin(p*40)*.06;rock.move(sky.x+jx,sky.y,sky.z);if(crust)posC(sky.x+jx,sky.y,sky.z,k);
     const now=performance.now();if(now-lt<(c.low()?90:45))return;lt=now;
     // fumée noire qui s'enroule autour du rocher
     c.add({k:3,x:sky.x+rs()*2*sc,y:sky.y+rs()*1.5*sc,z:sky.z+rs()*2*sc,vy:.3,w:1.2*sc,h:1.2*sc,gw:1,gh:1,life:900,fin:.2,fout:.6,a:.75,opt:1});
    },J.easeOut);
    J.pose(u,{b:.35},180);
    let fell=false;
    await J.tw(620,p=>{
     const q=Math.min(1,p/.45),e=q*q;
     if(!fell){
      const x=sky.x+(end.x-sky.x)*e,y=sky.y+(end.y-sky.y)*e,z=sky.z+(end.z-sky.z)*e;rock.move(x,y,z);taille(1);
      if(crust)posC(x,y,z,1);
      // traînée : bandes fines, pointées vers le ciel d'où il vient ; gardées pour être éteintes à l'impact
      const ddx=sky.x-end.x,ddy=sky.y-end.y,ddz=sky.z-end.z;
      for(let i=0;i<c.n2(1,2);i++){const q=c.add({k:0,x:x+rs()*.6,y:y+rs()*.6,z:z+rs()*.6,dx:ddx+rs()*2,dy:ddy,dz:ddz+rs()*2,w:R(.45,.7)*S*.6,h:R(1.6,2.6)*S*.6,life:R(240,340),fin:.05,fout:.6,a:.9,opt:1});if(q)trainee.push(q)}
      if(Math.random()<.6)c.etincelles({x,y,z},1,{sp:2,up:2,grav:3,taille:1.2,pal:0});
      if(Math.random()<.5)c.add({k:3,x,y:y+.4,z,vy:.6,w:1.2,h:1.2,gw:1,gh:1,life:550,fin:.1,fout:.7,a:.6,opt:1});
     }
     if(q>=1&&!fell){
      fell=true;rock.kill();if(crust)crust.forEach(q=>{if(q)q.life=q.age+1});rock=null;crust=null;
      trainee.forEach(q=>{q.life=q.age+1});trainee.length=0;   // plus de pilier suspendu dans le ciel
      J.shake(big?420:300);
      // cratère : lave, onde de choc, gerbe, éclats de roche, fumée noire
      c.flaque(end,big?2.6:2.1,{life:1500,langues:c.n2(2,4)});
      c.anneau(end,.5,big?6.5:5,{life:750,langues:c.n2(8,14),haut:1.3});
      c.colonne(end,big?6:5,{sc:big?1.5:1.25,life:900,palFumee:1});
      c.impact({x:end.x,y:1,z:end.z},big?1.7:1.4,{glow:1300,palFumee:1});
      c.etincelles({x:end.x,y:.6,z:end.z},c.n2(8,16),{sp:6,up:7,grav:12,taille:2.2,life:700,pal:4});
      c.etincelles({x:end.x,y:.5,z:end.z},c.n2(10,20),{sp:7,up:8,grav:10,taille:1.1,life:650,pal:0});
      c.fumee({x:end.x,y:1.8,z:end.z},4,{w:2.2,h:2.2,gw:1.5,gh:1.5,vy:1.1,life:1600,a:.8});
      fs.forEach(x=>{J.hopU(x,1.3);if(!tv||x!==tv)c.impact(J.wp(x,1),.9,{glow:900,palFumee:1})});
     }
     if(p>.45&&!hit){doHit();J.flash('#ffd0a088')}
    });
   }finally{if(rock)rock.kill();if(crust)crust.forEach(q=>{if(q)q.life=q.age+1});doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Cataclysme (cinématique longue) : montée en puissance, la terre se fend sous Pyrrhos et la fumée noire
     s'enroule autour de lui (même attente que defCharge : 1300 ms) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone(),S=c.sol(u);
   solFendu(c,S,2.2,1700,0);
   c.anneau(S,3.4,.8,{life:900,langues:c.n2(6,10),haut:.9});
   const W=()=>J.wp(u,1.3);
   c.emettre(1200,(ph)=>{
    if(Math.random()<(c.low()?.3:.6)){const C=W(),a=R(0,6.283),r=R(2.2,3.6),sx=C.x+Math.cos(a)*r,sy=C.y+rs()*2,sz=C.z+Math.sin(a)*r;
     c.add({k:3,x:sx,y:sy,z:sz,w:1,h:1,life:500,fin:.2,fout:.4,a:.75,opt:1,f:(q,ph2)=>{const M=W(),k=ph2*ph2;q.x=sx+(M.x-sx)*k;q.y=sy+(M.y-sy)*k;q.z=sz+(M.z-sz)*k;q.w=q.h=1-ph2*.6}})}
    if(Math.random()<(c.low()?.2:.45)){const a=R(0,6.283),r=R(.6,1.6);
     c.langue({x:S.x+Math.cos(a)*r,y:.02,z:S.z+Math.sin(a)*r},{gr:1,w:R(.5,.8),h:R(.9,1.6),life:R(400,600),fin:.15,fout:.5,a:.85,opt:1})}
   });
   await J.wait(1300);
  }
 });
})();

/* ===== feu_ignivar.js ===== */
/* Ignivar (Porte-flamme, meneur doré) : vraies flammes pour ses attaques, par FeuMoteur.
   Teinte blanc-jaune (pal 2) : un feu d'or, clair et noble, des étoiles de feu ; il partage sa flamme avec son camp.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Étincelle (basic)       : A.beam du jeu (faceTo, pose 130, attente 180 puis dégâts, attente 210)
     - Cri de forge (special)  : cinematiques.js souffleDAurore (soutien : pose 180, 540 lin « dégâts » à p>.4, pose 160)
     - Brasier commun (ult)    : cinematiques.js forgeCeleste (faceTo, 440 easeOut, chute 320, dégâts, 480 easeOut) ; sans SIG :
                                 en cinématique longue, « charge » remplace defCharge (attente 1300 ms). */
(()=>{
 if(!window.FeuMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 // vecteur « droite » de l'écran, au sol, vu depuis P (pour dessiner des formes face à la caméra)
 function droite(J,P){const C=J.T3().camera.position,fx=C.x-P.x,fz=C.z-P.z,l=Math.hypot(fx,fz)||1;return{x:fz/l,z:-fx/l}}

 // étoile de feu (l'icône d'Étincelle) : cœur blanc, flamme qui monte, rayons en croix qui pulsent
 function etoile(c,J,P,sc,vie){
  const Rt=droite(J,P);
  c.add({k:1,x:P.x,y:P.y,z:P.z,w:1*sc,h:1*sc,gw:.8,gh:.8,life:vie*.6,fin:.05,fout:.6,a:1,L:1.2});
  c.langue({x:P.x,y:P.y-.45*sc,z:P.z},{w:.9*sc,h:2.1*sc,life:vie,fin:.08,fout:.55,a:.95});
  const ray=(dx,dy,dz,L,dl)=>c.add({k:5,x:P.x,y:P.y,z:P.z,dx,dy,dz,w:.16*sc,h:L*sc,life:vie*.55,age:-dl,fin:.08,fout:.6,a:1,f:(p,ph)=>{p.h=L*sc*(.6+.6*Math.sin(Math.min(1,ph*2)*Math.PI*.5))}});
  ray(Rt.x,0,Rt.z,2.4,0);ray(0,1,0,2.4,0);
  if(!c.low()){const d=.7071;ray(Rt.x*d,d,Rt.z*d,1.3,40);ray(Rt.x*d,-d,Rt.z*d,1.3,40)}
 }

 FeuMoteur.dragon('ignivar',{
  pal:2,

  /* Étincelle : une étoile de feu file de la gueule et éclate sur la cible */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;
   await J.faceTo(u,J.upos(t));await J.pose(u,{b:-.2},130);J.jaw(u,1);J.pose(u,{b:.25},80);
   const a=J.mouthP(u),b=J.wp(t,1.2);
   etoile(c,J,a,.45,260);
   await c.tir(a,c.versCam(b,.9),180,{sc:.55,trail:1,arc:0,fumee:false,pendant:(p,bl)=>{if(Math.random()<.6)c.etincelles({x:bl.x,y:bl.y,z:bl.z},1,{sp:1.5,up:1,grav:2,taille:.7,life:260})}});
   const bS=c.versCam(b,.9);
   etoile(c,J,bS,2.15,620);
   c.etincelles(bS,c.n2(9,18),{sp:5.5,up:3.5,grav:6,taille:1.2});
   const P=c.versCam(c.sol(t),.3);c.lueur(P,1.5,{life:800,a:.9});
   c.langue({x:P.x,y:.03,z:P.z},{gr:1,w:1.2,h:2.3,life:560,age:-60,fin:.1,fout:.55,a:.9});
   c.langue({x:P.x+.4,y:.03,z:P.z},{gr:1,w:.7,h:1.4,dir:[.3,1,0],life:480,age:-90,fin:.1,fout:.5,a:.85,opt:1});
   c.langue({x:P.x-.4,y:.03,z:P.z},{gr:1,w:.7,h:1.3,dir:[-.3,1,0],life:460,age:-110,fin:.1,fout:.5,a:.85,opt:1});
   ap();
   await J.wait(210);J.jaw(u,0);
  },

  /* Cri de forge : Ignivar lance un cri, une gerbe de flammes d'or jaillit de sa gueule comme d'un cor,
     l'onde de feu court au sol et chaque allié s'embrase d'une flamme dorée (soutien).
     Deux minutages possibles, comme le jeu : si la description ne parle pas de dégâts, cinematiques.js joue
     souffleDAurore (pose 180, 540 lin, effet à p>.4) ; sinon (ex. « +10% dégâts » au niveau 3) pilierDAbysse
     (faceTo, 3 x 90 ms, 380 easeOut, effet, 340 easeOut). */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,ab=c.ab,al=J.allies(u).filter(x=>!x.dead);
   const pur=(ab.t==='self'||ab.t==='ally'||ab.t==='allAllies')&&!/d[ée]g[âa]ts/i.test(ab.d||'');
   let done=false;const doHit=()=>{if(!done){done=true;ap();allumer()}};
   // flammes de cor : elles sortent de la gueule et s'évasent en pavillon, vers l'avant et le haut
   const cor=(dur)=>{
    const S=c.sol(u);c.lueur(S,2.2,{life:900,a:.85});
    // le cor : un cône de feu d'or qui sort de la gueule vers le haut et s'évase (pavillon), cœur blanc
    let lt=0;c.emettre(dur,(ph)=>{const now=performance.now();if(now-lt<(c.low()?40:18))return;lt=now;
     const M=J.mouthP(u),C0=J.wp(u,1),fx=M.x-C0.x,fz=M.z-C0.z,fl=Math.hypot(fx,fz)||1,ux=fx/fl,uz=fz/fl;
     for(let i=0;i<c.n2(1,2);i++){const sp=R(-.45,.45),up=R(.9,1.5),dx=ux*.7+(-uz)*sp,dz=uz*.7+ux*sp;
      c.add({k:0,x:M.x,y:M.y,z:M.z,vx:dx*7,vy:up*7,vz:dz*7,drag:2,dx,dy:up,dz,w:.55,h:1.6,gw:3.2,gh:4,life:R(420,520),fin:.05,fout:.55,a:.95,L:i?0:.5,opt:i?1:0})}
     c.add({k:0,pal:2,x:M.x,y:M.y,z:M.z,vx:ux*4,vy:7,vz:uz*4,drag:2.4,dx:ux*.6,dy:1.2,dz:uz*.6,w:.4,h:1.4,gw:1.2,gh:3,life:360,fin:.05,fout:.6,a:.9,opt:1});
     if(Math.random()<.5)c.etincelles(M,1,{sp:3,up:6,grav:2,taille:.9,life:450})});
    // l'onde du cri : anneau de flammes qui part d'Ignivar et balaie ses alliés
    const dmax=Math.max(3,...al.map(x=>{const P=J.upos(x);return Math.hypot(P.x-S.x,P.z-S.z)}))+1.2,VIE=650;
    c.anneau(S,.4,dmax,{life:VIE,langues:c.n2(10,14),haut:1.25});
    c.anneau(S,.3,dmax*.8,{life:VIE*.8,langues:0,pal:2});
    // au passage de l'onde, chaque allié reçoit une colonne de braises dorées (le bonus)
    al.forEach(x=>{if(x===u)return;const P0=J.upos(x),d=Math.hypot(P0.x-S.x,P0.z-S.z);
     // instant où le bord de l'anneau atteint d : r = r0+(r1-r0)*(1-(1-ph)^2.2)
     const f=Math.min(.999,Math.max(0,(d-.4)/(dmax-.4))),ph=1-Math.pow(1-f,1/2.2),dl=ph*VIE;
     c.add({k:-1,life:dl+30,f:(q)=>{if(q.fait||q.age<dl)return;q.fait=1;if(x.dead||!x.m)return;const P=c.versCam(c.sol(x),.15);
      FeuMoteur.kit(2).colonne(P,2.6,{sc:.8,life:600,fumee:false});
      c.etincelles(J.wp(x,.5),c.n2(4,8),{pal:2,sp:1.2,up:5,grav:-1,taille:.9,life:700})}});
    });
   };
   // une flamme part de la gueule vers chaque allié (vol de « dur » ms)
   const envoi=(dur)=>{const M=J.mouthP(u);
    al.forEach(x=>{if(x===u)return;const to=J.wp(x,1.4),fr={x:M.x,y:M.y,z:M.z};
     c.add({k:1,x:fr.x,y:fr.y,z:fr.z,w:.5,h:.5,life:dur,fin:.1,fout:.2,a:1,f:(q,ph)=>{q.x=fr.x+(to.x-fr.x)*ph;q.z=fr.z+(to.z-fr.z)*ph;q.y=fr.y+(to.y-fr.y)*ph+Math.sin(ph*Math.PI)*1.4}});
     c.add({k:0,x:fr.x,y:fr.y,z:fr.z,w:.35,h:1.1,life:dur,fin:.1,fout:.3,a:.9,opt:1,f:(q,ph)=>{const x1=fr.x+(to.x-fr.x)*ph,z1=fr.z+(to.z-fr.z)*ph,y1=fr.y+(to.y-fr.y)*ph+Math.sin(ph*Math.PI)*1.4;q.dx=q.x-x1;q.dy=q.y-y1;q.dz=q.z-z1;q.x=x1;q.y=y1;q.z=z1}});
    })};
   // chaque allié s'embrase d'or
   function allumer(){
    al.forEach(x=>{if(x.dead||!x.m)return;const P=c.versCam(c.sol(x),.1);
     c.anneau(P,1.5,.5,{life:600,langues:c.n2(3,5),haut:.7});
     c.lueur(P,1.1,{life:800,a:.8,pal:2});
     c.etincelles(J.wp(x,.8),c.n2(4,8),{sp:1.5,up:5,grav:-1,taille:.8,life:700});
    });
   }
   try{
    if(pur){
     await J.pose(u,{r:-.45,l:-.45,b:-.22},180);J.jaw(u,1);
     cor(330);let sent=false;
     await J.tw(540,p=>{
      if(p>.12&&!sent){sent=true;envoi(150)}
      if(p>.4&&!done)doHit();
     },J.lin);
     J.jaw(u,0);J.pose(u,{r:0,l:0,b:0},160);
    }else{
     await J.faceTo(u,J.center(u));J.jaw(u,1);J.pose(u,{b:-.4,r:-.45,l:-.45},240);
     cor(560);
     for(let i=0;i<3;i++){await J.wait(90);if(i===1)envoi(470)}
     await J.tw(380,()=>{},J.easeOut);
     doHit();J.shake(200);
     await J.tw(340,()=>{},J.easeOut);
     J.pose(u,{b:0,r:0,l:0},200);
    }
   }finally{doHit();J.jaw(u,0)}
  },

  /* Brasier commun : chaque allié donne une flamme, elles se rejoignent en un brasier au-dessus de la cible,
     il tombe et devient un grand feu de camp ; le feu court jusqu'à chaque adversaire et réchauffe les alliés */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big,ab=c.ab,foes=J.foes(u).filter(x=>!x.dead),al=J.allies(u).filter(x=>!x.dead);
   const tv=ab.t==='enemy'&&t&&!t.dead?t:null,tgt=tv?J.wp(tv,.6):J.center(u);
   const restore=c.mood('#5a2a08',.4,.36);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const top={x:tgt.x,y:7.5,z:tgt.z},end={x:tgt.x,y:.8,z:tgt.z};
   let ball=null;
   try{
    await J.faceTo(u,tgt);J.jaw(u,1);J.pose(u,{b:-.45,r:-1.1,l:-1.1},340);
    const S=big?1.7:1.4;
    ball=c.boule(top,S,{trail:.5,fumee:false});
    const base=ball.parts.map(q=>q?[q.w,q.h]:null);
    const taille=k=>ball.parts.forEach((q,i)=>{if(q&&base[i]){q.w=base[i][0]*k;q.h=base[i][1]*k}});
    taille(.15);ball.move(top.x,top.y,top.z);
    // une flamme monte de chaque allié (et de la gueule d'Ignivar) vers le brasier
    al.forEach((x,i)=>{const fr=x===u?J.mouthP(u):J.wp(x,1.3),dl=i*40;
     c.add({k:1,x:fr.x,y:fr.y,z:fr.z,w:.55,h:.55,life:380,age:-dl,fin:.1,fout:.15,a:1,f:(q,ph)=>{q.x=fr.x+(top.x-fr.x)*ph;q.z=fr.z+(top.z-fr.z)*ph;q.y=fr.y+(top.y-fr.y)*ph+Math.sin(ph*Math.PI)*2}});
     c.add({k:0,x:fr.x,y:fr.y,z:fr.z,w:.4,h:1.3,life:380,age:-dl,fin:.1,fout:.3,a:.9,opt:1,f:(q,ph)=>{const x1=fr.x+(top.x-fr.x)*ph,z1=fr.z+(top.z-fr.z)*ph,y1=fr.y+(top.y-fr.y)*ph+Math.sin(ph*Math.PI)*2;q.dx=q.x-x1;q.dy=q.y-y1;q.dz=q.z-z1;q.x=x1;q.y=y1;q.z=z1}});
     c.lueur(c.sol(x),.9,{life:500,a:.7});
    });
    await J.tw(440,p=>{const k=.15+.85*p;taille(k);ball.move(top.x+Math.sin(p*30)*.04,top.y,top.z);
     if(Math.random()<.5)c.etincelles(top,1,{sp:2.5,up:1,grav:-1,taille:.8,life:350})},J.easeOut);
    taille(1);
    await J.tw(320,p=>{const q=p*p;ball.move(top.x,top.y+(end.y-top.y)*q,top.z);
     if(Math.random()<.6)c.etincelles({x:ball.x,y:ball.y,z:ball.z},1,{sp:2,up:2,grav:3,taille:1})});
    ball.kill();ball=null;
    doHit();J.flash('#fff2c288');J.shake(big?1200:880);
    // le feu de camp : grand cœur de flammes, langues qui se penchent vers le centre, braises qui montent
    const C=c.versCam({x:tgt.x,y:0,z:tgt.z},.2);
    c.colonne(C,big?5.2:4.4,{sc:big?1.4:1.2,life:1100,palFumee:4});
    const n=c.n2(5,9);
    for(let i=0;i<n;i++){const a=i/n*6.283,r=big?1.15:.95;
     c.langue({x:C.x+Math.cos(a)*r,y:.02,z:C.z+Math.sin(a)*r},{gr:1,w:R(.9,1.2),h:R(2.2,3),gh:.6,dir:[-Math.cos(a)*.35,1,-Math.sin(a)*.35],life:R(950,1150),age:-R(0,80),fin:.1,fout:.45,a:.9,L:i===0?.8:0,opt:i>4?1:0})}
    c.lueur(C,big?3:2.5,{life:1300,a:1});
    c.etincelles({x:C.x,y:1,z:C.z},c.n2(12,24),{sp:3,up:9,grav:2,taille:1,life:900});
    c.anneau(C,.6,big?7:5.5,{life:700,langues:c.n2(8,14),haut:1.1});
    foes.forEach(x=>{J.hopU(x,big?1.25:.9,520);if(x!==tv)c.impact(J.wp(x,1),.95,{glow:900,palFumee:4})});
    // les alliés sont réchauffés (soin) : petites flammes d'or qui montent autour d'eux
    al.forEach(x=>{const P=c.versCam(c.sol(x),.1);
     c.langue({x:P.x,y:.02,z:P.z},{gr:1,w:.8,h:1.3,life:700,age:-120,fin:.2,fout:.5,a:.7,opt:1});
     c.etincelles(J.wp(x,.6),c.n2(3,6),{sp:1,up:4,grav:-1.5,taille:.8,life:800})});
    await J.tw(480,()=>{},J.easeOut);
   }finally{if(ball)ball.kill();doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Brasier commun (cinématique longue) : Ignivar rassemble la flamme de son camp, une couronne d'or tourne
     autour de lui et des étincelles montent de chaque allié (même attente que defCharge : 1300 ms) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,S=c.sol(u),al=J.allies(u).filter(x=>!x.dead&&x!==u);
   c.lueur(S,2.4,{life:1500});
   c.anneau(S,3.2,.9,{life:1000,langues:c.n2(6,10),haut:.9});
   const W=()=>J.wp(u,1.5);
   c.emettre(1200,()=>{
    if(Math.random()<(c.low()?.3:.6)){const C=W(),a=R(0,6.283),r=R(2,3.4),sx=C.x+Math.cos(a)*r,sy=C.y+rs()*2,sz=C.z+Math.sin(a)*r;
     c.langue({x:sx,y:sy,z:sz},{w:.4,h:1,life:340,fin:.1,fout:.4,opt:1,f:(q,ph)=>{const M=W(),k=ph*ph;q.x=sx+(M.x-sx)*k;q.y=sy+(M.y-sy)*k;q.z=sz+(M.z-sz)*k;q.dx=sx-M.x;q.dy=sy-M.y;q.dz=sz-M.z;q.h=1*(1-ph*.6)}})}
    if(al.length&&Math.random()<(c.low()?.15:.3)){const x=al[Math.floor(Math.random()*al.length)];c.etincelles(J.wp(x,1),1,{sp:.8,up:4,grav:-1,taille:.8,life:600})}
   });
   await J.wait(1300);
  }
 });
})();

/* ===== feu_fumerolle.js ===== */
/* Fumerolle (dragonnet de vapeur, kamikaze sous pression) : vraies flammes pour ses attaques, par FeuMoteur.
   Teinte « vapeur » (pal 5) : flammes orange et fumée BLANCHE ; tout chez lui siffle, fume et finit par sauter.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Jet de vapeur (basic)  : A.proj du jeu (faceTo, pose 150, vol 340 ms, dégâts à l'arrivée)
     - Soupape (special)      : cinematiques.js feuxDartificeDraconique (faceTo, envol en spirale 860 lin, 780 lin,
                                dégâts, retour 320 easeIn) : même trajet du dragon
     - Geyser (ult)           : cinematiques.js vagueDeCendres (faceTo, 280 easeOut, 740 dégâts à p>.48, 280) ; sans SIG :
                                en cinématique longue, « charge » remplace defCharge (attente 1300 ms). */
(()=>{
 if(!window.FeuMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 function droite(J,P){const C=J.T3().camera.position,fx=C.x-P.x,fz=C.z-P.z,l=Math.hypot(fx,fz)||1;return{x:fz/l,z:-fx/l}}

 // bouffée de vapeur blanche
 function vapeur(c,P,o){return c.add(Object.assign({k:3,pal:5,x:P.x,y:P.y,z:P.z,vy:R(.6,1.2),w:1,h:1,gw:1.6,gh:1.6,life:R(800,1100),fin:.1,fout:.6,a:.95,opt:1},o||{}))}

 // voile blanc lumineux (la vapeur au soleil) : tache douce additive, blanc-jaune très clair, étirée dans le sens du mouvement.
 // La fumée du moteur (teinte 5) est grise et se perd sur le sable clair : on la double de ce voile pour que la vapeur reste blanche.
 function blanc(c,P,o){return c.add(Object.assign({k:5,pal:2,x:P.x,y:P.y,z:P.z,vx:0,vy:1,vz:0,drag:1,w:1,h:1.6,life:R(500,700),fin:.1,fout:.6,a:.18,opt:1},o||{}))}

 // geyser (l'icône de Geyser) : grande colonne de vapeur blanche, gerbe de lave orange, éclats de roche
 function geyser(c,P,big,dl){
  const g=c.jeu.G(),H=big?7:6;
  setTimeout(()=>{if(c.jeu.G()!==g||!c.jeu.V())return;
   // la colonne de vapeur est là TOUT DE SUITE : bouffées étirées en hauteur (h = 3 à 4 fois w), réparties sur toute
   // la hauteur, qui montent vite ; voiles clairs très légers (les adversaires restent visibles)
   // colonne posée juste DERRIÈRE l'adversaire (vue de la caméra) : le dragon reste devant, la vapeur monte derrière lui
   const Pb=c.versCam(P,-1.4),n=c.n2(4,7);
   for(let i=0;i<n;i++){const f=(i+.5)/n,w=.9+f*.5;
    vapeur(c,{x:Pb.x+rs()*.35,y:.5+f*H*.62,z:Pb.z+rs()*.35},{vy:R(3.5,5.5),up:-1.5,drag:.5,vx:rs()*.4,vz:rs()*.4,w,h:w*R(3,4),gw:.7,gh:1.4,life:R(850,1100),fin:.03,fout:.5,a:1,opt:i>4?1:0})}
   for(let i=0;i<c.n2(2,3);i++){const f=i/3;
    blanc(c,{x:Pb.x+rs()*.3,y:1.2+f*H*.45,z:Pb.z+rs()*.3},{vy:R(4,6),up:-2,drag:.4,w:1.1,h:H*.75,gw:.4,gh:.6,life:R(700,850),fin:.05,a:.18,opt:i>1?1:0})}
   c.colonne(P,H*.8,{sc:big?1.2:1.05,life:800,fumee:false});
   for(let i=0;i<c.n2(2,4);i++){const a=R(0,6.283);
    c.langue({x:P.x+Math.cos(a)*.3,y:.3,z:P.z+Math.sin(a)*.3},{vx:Math.cos(a)*2,vy:R(7,10),vz:Math.sin(a)*2,up:-14,dir:[Math.cos(a)*.3,1,Math.sin(a)*.3],w:.45,h:1.3,life:R(550,750),fin:.05,fout:.5,a:.95,opt:1})}
   c.etincelles({x:P.x,y:.5,z:P.z},c.n2(6,12),{sp:3,up:11,grav:14,taille:1.2,life:800,pal:0});
   c.etincelles({x:P.x,y:.5,z:P.z},c.n2(3,6),{sp:3.5,up:8,grav:12,taille:2,life:700,pal:4});
   c.flaque(P,big?1.3:1.1,{life:1200,langues:0});
  },dl);
 }

 FeuMoteur.dragon('fumerolle',{
  pal:5,

  /* Jet de vapeur : un jet blanc sous pression part de la gueule, semé d'étincelles, et éclate en nuage */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;
   await J.faceTo(u,J.upos(t));await J.pose(u,{b:-.3},150);J.jaw(u,1);J.pose(u,{b:.25},90);
   const a=J.mouthP(u),to=J.wp(t,1.2),dx=to.x-a.x,dy=to.y-a.y,dz=to.z-a.z;let lt=0;
   await c.tir(a,to,340,{sc:.4,trail:.8,arc:0,palFumee:5,pendant:(p,b)=>{
    const now=performance.now();if(now-lt<(c.low()?40:16))return;lt=now;
    const q=Math.max(0,p-Math.random()*.5),x=a.x+dx*q,y=a.y+dy*q,z=a.z+dz*q;
    // le jet : vapeur qui gonfle derrière la tête du jet, filets blancs rapides
    for(let i=0;i<c.n2(1,2);i++)vapeur(c,{x:x+rs()*.3,y:y+rs()*.3,z:z+rs()*.3},{vx:dx*.35,vy:.3,vz:dz*.35,drag:1.4,w:.8+q*.9,h:.8+q*.9,gw:2.4,gh:2.4,life:R(650,850),fin:.05,a:1});
    blanc(c,{x,y,z},{vx:dx*1.2,vy:dy*1.2+.2,vz:dz*1.2,drag:2,w:.55+q*.5,h:1.1+q*.6,life:R(300,420),a:.28});
    c.add({k:5,pal:2,x:x+rs()*.3,y:y+rs()*.3,z:z+rs()*.3,vx:dx*2.4,vy:dy*2.4,vz:dz*2.4,dx,dy,dz,w:.08,h:R(.7,1.1),life:R(140,200),fin:.05,fout:.5,a:.9,opt:1});
    if(Math.random()<.35)c.etincelles({x,y,z},1,{sp:2,up:1.5,grav:4,taille:.7,life:350,pal:0});
   }});
   J.jaw(u,0);J.shake(180);ap();
   // nuage de vapeur à l'impact + petite gerbe de feu
   const tS=c.versCam(to,.5);
   for(let i=0;i<c.n2(4,7);i++)vapeur(c,{x:tS.x+rs()*.7,y:tS.y+rs()*.6,z:tS.z+rs()*.7},{vx:rs()*2,vy:R(.4,1.2),vz:rs()*2,drag:1.2,w:1.6,h:1.6,gw:2.6,gh:2.6,life:R(1000,1300),fin:.05,a:1});
   for(let i=0;i<c.n2(2,4);i++)blanc(c,{x:tS.x+rs()*.6,y:tS.y+rs()*.5,z:tS.z+rs()*.6},{vx:rs()*2,vy:R(.5,1.5),vz:rs()*2,w:1.3,h:1.6,gw:1,gh:1,life:R(500,700),a:.3});
   c.impact(to,.75,{glow:700,fumee:false});
   c.etincelles(to,c.n2(6,12),{sp:4,up:3,grav:7,taille:.9,pal:0});
  },

  /* Soupape : Fumerolle monte sous la pression de sa vapeur, la soupape saute (roue de flammes),
     la boule de pression part et s'écrase sur la cible dans un nuage de vapeur */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big,ab=c.ab,fs=c.fs;
   const tv=ab.t==='enemy'&&t&&!t.dead?t:null,ctr=tv?J.wp(tv,0):J.center(u);
   const restore=c.mood('#4a2a18',.4,.34);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   let core=null,ball=null;
   try{
    await J.faceTo(u,ctr);m.fly=1;
    const hSky=big?7.8:6.4;
    J.jaw(u,1);J.pose(u,{b:-.42,r:-1.15,l:-1.15},420);
    // la pression monte : un cœur de feu gonfle dans le corps, la vapeur fuse par-dessous
    // position réelle du corps en vol (wp ne suit pas m.inner)
    const corpsVol=h=>{const v=c.V(0,0,0);m.inner.getWorldPosition(v);v.y+=h;return v};
    const C0=corpsVol(1);
    // la soupape saute : roue de flammes face à la caméra + jets de vapeur blanche tout autour, au niveau du corps
    let roue=false;
    const soupape=(B)=>{const Rt=droite(J,B),N=c.n2(6,8);
     for(let i=0;i<N;i++){const a=i/N*6.283,dx=Rt.x*Math.cos(a),dy=Math.sin(a),dz=Rt.z*Math.cos(a);
      c.add({k:0,x:B.x+dx*.5,y:B.y+dy*.5,z:B.z+dz*.5,vx:dx*6,vy:dy*6,vz:dz*6,drag:3,dx,dy,dz,w:.75,h:1.4,gw:1.2,gh:3.4,life:520,fin:.05,fout:.55,a:.95,L:i?0:.7,opt:i>5?1:0});
      vapeur(c,{x:B.x+dx*.8,y:B.y+dy*.8,z:B.z+dz*.8},{vx:dx*4,vy:dy*4,vz:dz*4,drag:2,w:.8,h:.8,gw:2,gh:2,life:R(700,900)});
      if(i%2===0)blanc(c,{x:B.x+dx*.9,y:B.y+dy*.9,z:B.z+dz*.9},{vx:dx*5,vy:dy*5,vz:dz*5,drag:2.5,dx,dy,dz,w:.7,h:1.8,life:R(350,450),a:.22})}
     c.add({k:6,x:B.x,y:B.y,z:B.z,dx:-Rt.z,dy:0,dz:Rt.x,w:1.5,h:1.5,gw:7,gh:7,life:460,fin:.05,fout:.6,a:1});
     c.etincelles(B,c.n2(8,16),{sp:6,up:2,grav:5,taille:1,life:500,pal:0});
     J.shake(220)};
    core=c.add({k:1,pal:0,x:C0.x,y:C0.y,z:C0.z,w:.3,h:.3,life:1e7,fin:0,fout:0,a:.95,L:.8});
    c.lueur(c.sol(u),1.6,{life:900,a:.7});
    let lt=0;
    await J.tw(860,p=>{
     const spAng=p*Math.PI*4,spRad=Math.sin(p*Math.PI)*(big?1.55:1.15);
     m.inner.position.set(Math.cos(spAng)*spRad,hSky*p,Math.sin(spAng)*spRad*.75);
     if(p>.09&&!roue){roue=true;soupape(corpsVol(1))}
     const B=corpsVol(.9);if(core){core.x=B.x;core.y=B.y;core.z=B.z;core.w=core.h=.3+p*1.3+Math.sin(p*60)*.08*p}
     const now=performance.now();if(now-lt<(c.low()?60:28))return;lt=now;
     const D=corpsVol(.2);
     vapeur(c,{x:D.x+rs()*.4,y:D.y,z:D.z+rs()*.4},{vx:rs()*1.5,vy:-R(3,5),vz:rs()*1.5,drag:1.6,w:.7,h:.7,gw:2.4,gh:2.4,life:R(700,900)});
     if(Math.random()<.4)c.etincelles(D,1,{sp:1.5,up:-2,grav:3,taille:.8,life:400,pal:0});
    },J.lin);
    J.jaw(u,0);J.pose(u,{b:.25,r:-.7,l:-.7},260);
    // en haut : dernier sifflement de vapeur, le cœur part dans la boule
    const B=corpsVol(.9);
    for(let i=0;i<c.n2(3,5);i++){const an=i/5*6.283;vapeur(c,B,{vx:Math.cos(an)*3,vy:Math.sin(an)*2,vz:rs()*2,drag:2,w:.7,h:.7,gw:1.8,gh:1.8,life:R(600,800)})}
    if(core){core.life=core.age+1;core=null}
    // la boule de pression part vers la cible (arrivée à la fin des 780 ms, comme les dégâts d'origine)
    const end=tv?J.wp(tv,1.1):{x:ctr.x,y:1.1,z:ctr.z},fr={x:B.x,y:B.y,z:B.z};
    ball=c.boule(fr,big?1.05:.9,{trail:.9,palFumee:5,pal:5});
    let lv=0;
    await J.tw(780,p=>{
     const q=Math.max(0,(p-.12)/.88),e=q*q,x=fr.x+(end.x-fr.x)*e,y=fr.y+(end.y-fr.y)*e+Math.sin(q*Math.PI)*.8,z=fr.z+(end.z-fr.z)*e;
     ball.move(x,y,z);
     // la boule de pression laisse un sillage de vapeur blanche qui siffle
     const now=performance.now();if(q>0&&now-lv>(c.low()?60:30)){lv=now;vapeur(c,{x:x+rs()*.3,y:y+rs()*.3,z:z+rs()*.3},{vy:.3,w:.7,h:.7,gw:1.6,gh:1.6,life:R(500,700),a:.9});
      blanc(c,{x,y,z},{vx:(fr.x-end.x)*.2,vy:(fr.y-end.y)*.2,vz:(fr.z-end.z)*.2,drag:3,w:.5,h:1.3,life:R(260,360),a:.2})}
    },J.lin);
    ball.kill();ball=null;
    doHit();J.flash('#ffd0a088');J.shake(big?520:380);
    fs.forEach(x=>{const P=J.wp(x,1);
     c.impact(P,big?1.35:1.15,{glow:1100,palFumee:5});
     for(let i=0;i<c.n2(2,3);i++)blanc(c,{x:P.x+rs()*.6,y:P.y+rs()*.5,z:P.z+rs()*.6},{vx:rs()*2.4,vy:R(.5,1.5),vz:rs()*2.4,w:1.4,h:1.8,gw:1.2,gh:1,life:R(500,700),a:.18});
     for(let i=0;i<c.n2(3,5);i++)vapeur(c,{x:P.x+rs()*.8,y:P.y+rs()*.6,z:P.z+rs()*.8},{vx:rs()*2.4,vy:R(.6,1.6),vz:rs()*2.4,drag:1.1,w:1.5,h:1.5,gw:2.4,gh:2.4,life:R(1100,1400)});
     c.etincelles(P,c.n2(8,14),{sp:5,up:4,grav:8,taille:1,pal:0});
     J.hopU(x,big?1.55:1.15,480)});
    const cur=m.inner.position.clone();
    await J.tw(320,p=>{m.inner.position.set(cur.x*(1-p),cur.y*(1-p),cur.z*(1-p))},J.easeIn);
   }finally{if(core)core.life=core.age+1;if(ball)ball.kill();doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Geyser : le sol se fend et bout sous chaque adversaire, puis jaillit une colonne de vapeur blanche et de lave */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big,ab=c.ab,fs=c.fs;
   const ctr=ab.t==='enemy'&&t&&!t.dead?J.upos(t).clone().setY(1.2):J.center(u);
   const restore=c.mood('#4a2a18',.36,.3);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const pts=fs.map(x=>({x,P:c.versCam(c.sol(x),.6)}));
   try{
    await J.faceTo(u,ctr);J.jaw(u,1);J.pose(u,{b:.4,r:-.8,l:-.8},260);
    // Fumerolle souffle sa vapeur vers le sol, la terre rougeoie sous chaque adversaire
    pts.forEach(o=>{c.lueur(o.P,big?1.7:1.4,{life:1500,fin:.25,fout:.4,a:.9});
     c.add({k:4,x:o.P.x,y:.05,z:o.P.z,w:big?2.2:1.9,h:big?2.2:1.9,dx:rs(),dz:rs(),life:1500,fin:.2,fout:.35,a:1})});
    let lt=0;
    await J.tw(280,p=>{const now=performance.now();if(now-lt<(c.low()?70:35))return;lt=now;
     const M=J.mouthP(u);vapeur(c,M,{vx:rs(),vy:R(1.5,2.5),vz:rs(),w:.5,h:.5,gw:1.6,gh:1.6,life:700})},J.easeOut);
    let lt2=0,go=false;
    await J.tw(740,p=>{
     const now=performance.now();
     // le sol bout : petites fumerolles et bulles avant l'éruption
     if(p<.42&&now-lt2>(c.low()?110:55)){lt2=now;const o=pts[Math.floor(Math.random()*pts.length)];if(o){
      vapeur(c,{x:o.P.x+rs()*.8,y:.2,z:o.P.z+rs()*.8},{vy:R(1.5,3),w:.5,h:.5,gw:1.4,gh:1.6,life:600});
      if(Math.random()<.5)c.etincelles({x:o.P.x+rs()*.5,y:.2,z:o.P.z+rs()*.5},1,{sp:1,up:4,grav:9,taille:.9,life:450,pal:0})}}
     if(p>.4&&!go){go=true;pts.forEach((o,i)=>geyser(c,o.P,big,i*25))}
     if(p>.48&&!hit){doHit();J.flash('#fff2e088');J.shake(big?420:300);fs.forEach(f=>J.hopU(f,1.2))}
    });
    await J.tw(280,()=>{});
   }finally{doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Geyser (cinématique longue) : Fumerolle se met sous pression, la vapeur fuse de partout par saccades
     (même attente que defCharge : 1300 ms) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,S=c.sol(u);
   c.lueur(S,2.2,{life:1500});
   c.anneau(S,2.8,.8,{life:900,langues:c.n2(5,8),haut:.8});
   const C=J.wp(u,1);
   const core=c.add({k:1,pal:0,x:C.x,y:C.y,z:C.z,w:.4,h:.4,life:1300,fin:.1,fout:.15,a:.9,L:.6,f:(q,ph)=>{const P=J.wp(u,1);q.x=P.x;q.y=P.y;q.z=P.z;q.w=q.h=.4+ph*1.2+Math.sin(ph*50)*.1}});
   let n=0;
   c.emettre(1200,(ph)=>{
    // saccades : une rafale de vapeur toutes les ~200 ms, de plus en plus fortes
    const k=Math.floor(ph*6);if(k<=n)return;n=k;
    const P=J.wp(u,1),a0=R(0,6.283);
    for(let i=0;i<c.n2(3,5);i++){const a=a0+i/5*6.283;
     vapeur(c,P,{vx:Math.cos(a)*(2+ph*3),vy:R(1,3),vz:Math.sin(a)*(2+ph*3),drag:1.5,w:.6,h:.6,gw:2,gh:2,life:R(700,900)})}
    c.etincelles(P,c.n2(2,4),{sp:3,up:3,grav:6,taille:.8,pal:0});
   });
   await J.wait(1300);
   if(core)core.life=core.age+1;
  }
 });
})();

/* ===== feu_calcine.js ===== */
/* Calcine (dragonne de cendre, Berserker : elle se brûle elle-même pour frapper plus fort) : vraies flammes par FeuMoteur.
   Teinte rouge sombre (pal 1) + cendre (pal 4) : du charbon qui rougeoie, pas du feu joyeux.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Griffe de cendre (basic) : A.claw = melee() du jeu (course 380, armé 190, frappe 90, dégâts) puis entaille sans attente
     - Pacte de braise (special): cinematiques.js murDeFlammesInfernales (faceTo, pose 300 sans attente, 320, 900 dégâts à p>.5, 360)
     - Cœur calciné (ult)       : cinematiques.js explosionThermique (faceTo, 560, attente 90, 960 dégâts à la 1re image, 280)
     - ultime en cinématique longue : pas de SIG.calcine ; « charge » remplace defCharge (attente 1300), puis « ult » */
(()=>{
 if(!window.FeuMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 const vivants=l=>(l||[]).filter(x=>x&&!x.dead&&x.m);

 // quatre entailles de feu en diagonale sur la cible (l'icône : quatre griffes enflammées)
 function griffes(c,t,s,big,k){
  const J=c.jeu,C=c.versCam(J.wp(t,1.3),1.2),n=4,sc=(big?1.25:1)*(k||1);
  // direction de l'entaille : du haut côté attaquant vers le bas côté opposé (dans le plan de l'écran)
  const dx=s*.75,dy=-1,l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l,px=-uy,py=ux;
  for(let i=0;i<n;i++){
   const o=(i-(n-1)/2)*.5*sc,d0=i*35,x=C.x+px*o-ux*1.1*sc,y=C.y+py*o-uy*1.1*sc;
   // le trait de griffe : une langue très fine qui s'allonge dans le sens du coup
   c.add({k:0,x,y,z:C.z+i*.01,dx:ux,dy:uy,dz:0,w:.32*sc,h:.2,life:430,age:-d0,fin:.04,fout:.55,a:1,L:i===1?.9:0,
    f:(p,ph)=>{const q=Math.min(1,ph*4.5);p.h=3.1*sc*q*(2-q);p.w=.46*sc*(1-ph*.5)}});
   // la lèvre de braise qui reste un instant
   c.add({k:0,pal:2,x:x+ux*.25,y:y+uy*.25,z:C.z+.02+i*.01,dx:ux,dy:uy,dz:0,w:.16*sc,h:2*sc,life:320,age:-d0-40,fin:.05,fout:.6,a:.9});
   // flammèches qui s'échappent de l'entaille
   if(!c.low()||i%2===0)c.langue({x:x+ux*1.1*sc,y:y+uy*1.1*sc,z:C.z},{w:.5,h:1.1,dir:[rs()*.4,1,0],vy:1.2,up:1,life:R(380,520),age:-d0-60,fin:.1,fout:.5,a:.85,opt:1});
  }
  c.etincelles({x:C.x,y:C.y,z:C.z},c.n2(8,16),{sp:4,vx:s*2.5,up:3,grav:8,taille:.9,life:500});
  c.fumee({x:C.x,y:C.y+.3,z:C.z},2,{pal:4,w:1.1,h:1.1,vy:.8,life:1100,a:.45});
 }

 // le cœur de braise (boule sombre sans traînée qui bat)
 function coeur(c,P,sc){return c.boule(P,sc,{trail:.25,trainee:false,fumee:false,L:.8})}
 const taille=(b,s)=>{b.sc=s;if(b.parts[0])b.parts[0].w=b.parts[0].h=1.45*s;for(let i=1;i<b.parts.length;i++){const q=b.parts[i];if(q){q.w=.7*s;q.h=1.1*s}}};

 FeuMoteur.dragon('calcine',{
  pal:1,

  /* Griffe de cendre : la griffe s'embrase pendant la course, quatre entailles de feu barrent la cible */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu,s=J.side(u);
   // braises qui tombent de son corps calciné pendant la course et l'armé
   c.emettre(380+190,()=>{if(Math.random()<(c.low()?.25:.5))c.braises(J.wp(u,1),1,{sp:1,up:1.5,g:-1,life:700,size:.1,col:'#ff4a1a',col2:'#1d1716'})});
   await J.runTo(u,J.near(u,t,2.4),380);
   // armé : des flammes lèchent la griffe levée (devant le corps, côté cible)
   const P=J.wp(u,1.5),T=J.upos(t),dx=T.x-P.x,dz=T.z-P.z,l=Math.hypot(dx,dz)||1,H={x:P.x+dx/l*.9,y:P.y+.5,z:P.z+dz/l*.9};
   for(let i=0;i<c.n2(2,4);i++)c.langue({x:H.x+rs()*.3,y:H.y+rs()*.2,z:H.z+rs()*.3},{w:.55,h:1.3,dir:[rs()*.3,1,rs()*.3],vy:.8,life:R(260,340),fin:.15,fout:.5,a:.9,opt:1});
   await J.pose(u,{r:-2.1,b:-.4},190);await J.pose(u,{r:-.9,b:.3},90);
   J.shake(170);ap();
   griffes(c,t,s,false,1.5);
   c.impact(c.sol(t),.95,{glow:800,fumee:false});
  },

  /* Pacte de braise : elle arrache son cœur de braise, il bat, ruisselle de lave, puis elle l'écrase et s'embrase */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab;
   const tgt=ab.t==='enemy'&&t&&!t.dead?J.upos(t).clone().setY(1.2):J.center(u);
   const restore=c.mood('#7a1a0c',.38,.34);
   let hit=false,ht=null;const doHit=()=>{if(!hit){hit=true;ap()}};
   const S=c.sol(u),F=c.versCam(S,.6);
   let h=null,core=null;
   const pos=()=>{const w=J.wp(u,2.3);return c.versCam(w,.9)};
   try{
    await J.faceTo(u,tgt);J.jaw(u,1);J.pose(u,{b:-.35,r:-1,l:-1},300);
    // les côtes s'ouvrent : cercle de flammes sombres qui se resserre autour d'elle, sol qui rougeoie
    c.anneau(S,2.6,1.1,{life:1300,langues:c.n2(6,10),haut:.9});
    c.lueur(S,2,{life:1700,a:.8});
    const P0=pos();h=coeur(c,P0,.05);
    await J.tw(320,p=>{const P=pos();h.move(P.x,P.y,P.z);taille(h,.05+p*1)},J.easeOut);if(!c.low())core=c.add({k:1,pal:2,x:0,y:-50,z:0,w:.5,h:.5,life:1e7,fin:0,fout:0,a:.95});
    J.shake(760);
    // le cœur bat (trois battements), la lave ruisselle au sol, puis elle l'écrase
    let lg=0;
    await J.tw(900,p=>{
     const P=pos();
     if(!hit){
      const bt=Math.pow(Math.abs(Math.sin(p*Math.PI*3.4)),6);h.move(P.x,P.y+Math.sin(p*9)*.03,P.z);taille(h,1.05+bt*.35);if(core){core.x=P.x;core.y=P.y;core.z=P.z+.02;core.w=core.h=.45+bt*.35}
      const now=performance.now();
      if(now-lg>(c.low()?140:70)){lg=now;c.etincelles({x:P.x+rs()*.3,y:P.y-.3,z:P.z},1,{sp:.3,up:-.5,grav:9,taille:.9,life:450,drag:.2})}
      if(p>.18&&!ht){ht=1;c.flaque(F,1,{life:1500,langues:c.n2(1,2)})}
     }
     if(p>.5&&!hit){
      doHit();h.kill();if(core){core.life=core.age+1;core=null}J.flash('#ffd0a088');
      // le cœur éclate : gerbe sur elle, colonne de feu qui l'enveloppe, couronne qui part
      c.add({k:1,x:P.x,y:P.y,z:P.z,w:1.6,h:1.6,gw:3.5,gh:3.5,life:200,fin:.05,fout:.8,a:.8,L:1.6});
      c.colonne(c.versCam(S,.25),5,{sc:1.05,life:900,palFumee:4});
      c.anneau(S,.6,3.4,{life:620,langues:c.n2(8,12),haut:1.1});
      c.etincelles(P,c.n2(12,22),{sp:5,up:4,grav:9,taille:1,life:600});
      c.braises(P,c.n2(6,12),{sp:3.5,up:3,g:2,life:800,size:.12});
      // elle reste embrasée : petites langues qui courent sur son corps jusqu'à la fin
      c.emettre(820,()=>{if(Math.random()<(c.low()?.3:.6)){const w=J.wp(u,R(.4,1.6));c.langue({x:w.x+rs()*.9,y:w.y,z:w.z+rs()*.9},{w:.55,h:R(1,1.6),vy:1.4,up:1,life:R(300,420),fin:.12,fout:.5,a:.85,opt:1})}});
     }
    });
    // les flammes retombent, il reste de la cendre
    c.fumee({x:S.x,y:1.8,z:S.z},3,{pal:4,w:1.8,h:1.8,vy:.9,life:1500,a:.5});
    await J.tw(360,()=>{});
   }finally{if(h)h.kill();if(core)core.life=core.age+1;doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Cœur calciné : un cœur de roche craquelée se forme au-dessus de la cible, se contracte, explose en éclats
     de pierre et de lave (trois ondes), puis des braises reviennent nourrir Calcine (elle se soigne) */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const tgt=ab.t==='enemy'&&t&&!t.dead?J.wp(t,1.2):J.center(u);
   const restore=c.mood('#5a1206',.3,.28);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const C={x:tgt.x,y:Math.max(5,(t&&!t.dead?J.wp(t,2.6).y:0)+2.2),z:tgt.z},Cv=c.versCam(C,2.2),S={x:tgt.x,y:0,z:tgt.z};
   let h=null,shell=[];
   try{
    await J.faceTo(u,tgt);
    m.fly=1;J.jaw(u,1);J.pose(u,{b:-.4,r:-1.1,l:-1.1},320);
    c.lueur(S,2.6,{life:1800,a:.85});
    // le cœur : noyau rouge sombre + coque de cendre (bouffées sombres collées dessus) qui se fendille
    h=coeur(c,Cv,.1);
    const nS=c.n2(4,7);
    for(let i=0;i<nS;i++){const a=i/nS*6.283,ox=Math.cos(a)*.55,oy=Math.sin(a)*.5;
     shell.push(c.add({k:7,pal:1,x:Cv.x+ox,y:Cv.y+oy,z:Cv.z+.05,w:.7,h:.7,life:1e7,fin:0,fout:0,a:1,ox,oy}))}   // plaques de roche noire (forme roche du moteur)
    // fissures de lave sur la coque
    for(let i=0;i<c.n2(3,6);i++){const a=R(0,6.283),ox=Math.cos(a)*.3,oy=Math.sin(a)*.3;
     shell.push(c.add({k:5,pal:2,x:Cv.x,y:Cv.y,z:Cv.z+.1,dx:Math.cos(a+1.3),dy:Math.sin(a+1.3),dz:0,w:.09,h:.7,life:1e7,fin:0,fout:0,a:1,ox,oy,fis:1}))}
    let le=0;
    await J.tw(560,p=>{
     m.inner.position.y=Math.min(3.2,p*5);
     // il grossit puis se contracte (comme la sphère d'origine)
     const pk=big?3.2:2.8,k=p<.6?(.3+(p/.6)*(pk-.3)):(pk*(1-((p-.6)/.4)*.7));
     taille(h,k);h.move(Cv.x+rs()*.04*p,Cv.y,Cv.z);
     shell.forEach(q=>{if(!q)return;const r=k*.75;q.x=Cv.x+q.ox*r;q.y=Cv.y+q.oy*r;q.z=Cv.z+(q.fis?.15:.05);if(q.fis){q.h=.3+k*.4;q.w=.06+k*.04}else q.w=q.h=.35+k*.45})
     // des braises sont aspirées vers lui
     const now=performance.now();
     if(now-le>(c.low()?90:45)){le=now;const a=R(0,6.283),r=R(2.5,4),sx=Cv.x+Math.cos(a)*r,sy=Cv.y+rs()*3,sz=Cv.z+Math.sin(a)*r*.6;
      c.add({k:5,x:sx,y:sy,z:sz,w:.08,h:.5,life:300,fin:.1,fout:.3,a:1,opt:1,f:(q,ph)=>{const e=ph*ph;q.x=sx+(Cv.x-sx)*e;q.y=sy+(Cv.y-sy)*e;q.z=sz+(Cv.z-sz)*e;q.dx=sx-Cv.x;q.dy=sy-Cv.y;q.dz=sz-Cv.z}})}
    });
    // silence tendu : le cœur passe au blanc
    taille(h,.6);h.kill();h=coeur(c,Cv,.6);if(h.parts[0])h.parts[0].pal=2;
    await J.wait(90);
    // trois ondes
    const W=[0,.26,.52],done=[0,0,0];let ls=0;
    const src=J.wp(u,1.2);
    await J.tw(960,p=>{
     W.forEach((t0,i)=>{
      if(p<t0||done[i])return;done[i]=1;
      J.shake(big?480:340);if(i===0)J.flash('#ffd0a088');
      if(i===0){
       doHit();if(h){h.kill();h=null}shell.forEach(q=>{if(q)q.life=q.age+1});shell=[];
       c.add({k:1,pal:2,x:Cv.x,y:Cv.y,z:Cv.z,w:2.2,h:2.2,gw:5,gh:5,life:240,fin:.04,fout:.8,a:.9,L:2});
       // éclats de roche noire et de lave
       c.etincelles(Cv,c.n2(10,18),{pal:4,sp:7,up:4,grav:10,taille:2.2,life:800,drag:.4});
       c.etincelles(Cv,c.n2(10,20),{sp:8,up:5,grav:9,taille:1.2,life:650});
       for(let j=0;j<c.n2(3,6);j++){const a=R(0,6.283),sp=R(3,6),vx=Math.cos(a)*sp,vz=Math.sin(a)*sp*.6,vy=R(2,5);
        c.add({k:3,pal:4,x:Cv.x,y:Cv.y,z:Cv.z,vx,vy,vz,up:-9,drag:.3,w:.55,h:.55,life:700,fin:.02,fout:.3,a:.95,opt:1})}
       c.flaque(S,big?2.3:1.9,{life:1700,langues:c.n2(2,4)});
       c.colonne(c.versCam(S,.3),big?6:5,{sc:big?1.35:1.15,life:950,palFumee:4});
      }
      c.anneau(S,.5,(big?6:4.6)+i*1.1,{life:680,langues:c.n2(6,12)-(i?2:0),haut:1.1-i*.15,pal:i===1?2:1});
      c.braises({x:S.x,y:1.2,z:S.z},c.n2(6,12),{sp:6,up:5,g:6,life:560,size:.13});
      if(i===2)c.fumee({x:S.x,y:2.4,z:S.z},3,{pal:4,w:2.2,h:2.2,vy:1,life:1600,a:.6});
     });
     // le vol de vie : des braises remontent de la cible vers Calcine
     if(p>.3&&p<.85){const now=performance.now();if(now-ls>(c.low()?110:55)){ls=now;
      const a={x:S.x+rs()*1.2,y:R(.8,1.8),z:S.z+rs()*1.2},b=J.wp(u,1.2+m.inner.position.y*0),hh=R(1.5,3);
      c.add({k:0,pal:1,x:a.x,y:a.y,z:a.z,w:.42,h:.9,life:520,fin:.12,fout:.3,a:.9,opt:1,f:(q,ph)=>{const B=J.wp(u,1.1);const e=ph*ph*(3-2*ph);
       const nx=a.x+(B.x-a.x)*e,ny=a.y+(B.y-a.y)*e+Math.sin(ph*Math.PI)*hh,nz=a.z+(B.z-a.z)*e;q.dx=-(nx-q.x)||0;q.dy=-(ny-q.y)||1;q.dz=-(nz-q.z)||0;q.x=nx;q.y=ny;q.z=nz}})}}
    });
    // les braises arrivées l'entourent un instant
    c.anneau(c.sol(u),1.6,.6,{life:500,langues:c.n2(4,6),haut:.7});
    await J.tw(280,p=>{m.inner.position.y=3.2*(1-p)});
   }finally{if(h)h.kill();shell.forEach(q=>{if(q)q.life=q.age+1});doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* ultime en cinématique longue : montée en puissance (remplace defCharge : 1300 ms d'attente).
     Ses côtes rougeoient, les braises de la forêt brûlée sont aspirées vers sa poitrine. */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,S=c.sol(u);
   c.lueur(S,2.4,{life:1600});
   c.anneau(S,3.2,.8,{life:1200,langues:c.n2(6,10),haut:.8});
   c.fumee({x:S.x,y:.6,z:S.z},3,{pal:4,w:1.6,h:1.6,vy:.6,life:1500,a:.45});
   const W=()=>J.wp(u,1.3);
   c.emettre(1200,(ph)=>{
    if(Math.random()<(c.low()?.35:.7)){const C=W(),a=R(0,6.283),r=R(2.5,4.5),sx=C.x+Math.cos(a)*r,sy=C.y+rs()*2.5,sz=C.z+Math.sin(a)*r;
     c.add({k:5,x:sx,y:sy,z:sz,w:.09,h:.55,life:380,fin:.1,fout:.3,a:1,opt:1,f:(q,p2)=>{const M=W(),k=p2*p2;q.x=sx+(M.x-sx)*k;q.y=sy+(M.y-sy)*k;q.z=sz+(M.z-sz)*k;q.dx=sx-M.x;q.dy=sy-M.y;q.dz=sz-M.z}})}
    if(ph>.4&&Math.random()<(c.low()?.15:.3)){const w=J.wp(u,R(.6,1.5));c.langue({x:w.x+rs()*.8,y:w.y,z:w.z+rs()*.8},{w:.5,h:1.2,vy:1.2,up:1,life:340,fin:.12,fout:.5,a:.85,opt:1})}
   });
   await J.wait(1300);
  }
 });
})();

/* ===== feu_cendrelys.js ===== */
/* Cendrelys (dragonne des braises douces, soigneuse légendaire) : vraies flammes par FeuMoteur.
   Teinte orange doux (pal 0) + blanc-jaune (pal 2) pour la lumière qui soigne, fumée claire (pal 5).
   Feu doux : peu de fumée noire, pas d'explosion ; ses soins (spéciale, ultime) fleurissent sur SES alliés.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Braise tiède (basic)  : A.proj du jeu (faceTo, pose 150, vol 340 ms arc .3, dégâts à l'arrivée)
     - Lys de cendre (special): cinematiques.js cageDeFlammes (faceTo, pose 300 sans attente, 440, 420, dégâts, 320)
     - Aube de cendre (ult)   : cinematiques.js cometeIncandescente (faceTo, 280, 680 dégâts à p>.46, 260)
     - ultime en cinématique longue : pas de SIG.cendrelys ; « charge » remplace defCharge (attente 1300), puis « ult » */
(()=>{
 if(!window.FeuMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 const vivants=l=>(l||[]).filter(x=>x&&!x.dead&&x.m);
 const amis=(c,u)=>{let l=[];try{l=vivants(c.jeu.allies?c.jeu.allies(u):[])}catch(e){}if(!l.length)l=[u];return l};

 // un lys de LUMIÈRE couché au sol (soin, pas de feu) : 6 pétales plats en étoile (lueurs allongées blanc-or) qui
 // s'ouvrent, 6 petits pétales intérieurs décalés, un anneau de lumière et un cœur doré. Aucune langue de feu.
 // ouv(age) : 0 bouton fermé -> 1 fleur grande ouverte. Durée de vie totale vie (ms), départ retardé d0.
 function lys(c,P,sc,vie,d0,ouv){
  const n=6,res=[];
  for(let i=0;i<n;i++){const a=i/n*6.283+.26,ca=Math.cos(a),sa=Math.sin(a);
   res.push(c.add({k:2,pal:2,x:P.x,y:.07+i*.001,z:P.z,dx:ca,dz:sa,w:.5*sc,h:.4*sc,life:vie,age:-d0,fin:.06,fout:.35,a:1.7,L:i===0?.35:0,
    f:(p)=>{const o=ouv(p.age),Lg=(.4+o*1.55)*sc;p.h=Lg;p.w=(.36+o*.36)*sc;p.x=P.x+ca*Lg*.48;p.z=P.z+sa*Lg*.48}}));
  }
  if(!c.low())for(let i=0;i<n;i++){const a=(i+.5)/n*6.283+.26,ca=Math.cos(a),sa=Math.sin(a);
   res.push(c.add({k:2,pal:2,x:P.x,y:.075+i*.001,z:P.z,dx:ca,dz:sa,w:.3*sc,h:.3*sc,life:vie,age:-d0-60,fin:.1,fout:.35,a:1.4,
    f:(p)=>{const o=ouv(p.age),Lg=(.25+o*.85)*sc;p.h=Lg;p.w=.24*sc;p.x=P.x+ca*Lg*.45;p.z=P.z+sa*Lg*.45}}));
  }
  res.push(c.add({k:6,pal:2,x:P.x,y:.085,z:P.z,w:.6*sc,h:.6*sc,life:vie,age:-d0,fin:.1,fout:.35,a:.8,f:(p)=>{p.w=p.h=(.5+ouv(p.age)*1.9)*sc}}));
  res.push(c.add({k:1,pal:2,x:P.x,y:.35,z:P.z,w:.45*sc,h:.45*sc,life:vie,age:-d0,fin:.1,fout:.35,a:.7,f:(p)=>{p.w=p.h=(.3+ouv(p.age)*.3)*sc*(1+Math.sin(p.age*.012)*.06)}}));
  return res;
 }
 // le soin qui monte doucement : braises crème et or (peu de rouge), rayons de lumière verticaux, anneau clair
 function soinDoux(c,P,sc,haut){
  c.anneau(P,.3,1.5*sc,{life:620,langues:0,pal:2});
  c.etincelles({x:P.x,y:.25,z:P.z},c.n2(5,10),{pal:2,sp:.7,up:1.6,grav:-1.4,taille:.9,life:1000,drag:1.2});
  c.braises({x:P.x,y:.5,z:P.z},c.n2(4,8),{sp:.8,up:1.8,g:-1.2,life:1300,size:.1,col:'#fff8e8',col2:'#ffd890'});
  const nr=c.n2(2,4);
  for(let i=0;i<nr;i++){const a=i/nr*6.283+c.R(-.3,.3),r=c.R(.2,.5)*sc,hh=(haut||2.6)*c.R(.8,1.1);
   c.add({k:5,pal:2,x:P.x+Math.cos(a)*r,y:hh*.5,z:P.z+Math.sin(a)*r,dx:0,dy:1,dz:0,w:.32*sc,h:.2,life:c.R(650,800),age:-i*60,fin:.15,fout:.5,a:.55,opt:1,
    f:(p,ph)=>{p.h=hh*Math.min(1,ph*3);p.y=.1+p.h*.5+ph*.4}});
  }
 }

 FeuMoteur.dragon('cendrelys',{
  pal:0,

  /* Braise tiède : une petite flamme douce, avec un fil de fumée claire, se pose sur la cible ;
     une étincelle dorée part ensuite réchauffer l'allié le plus blessé (le soin de 8 %) */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;
   await J.faceTo(u,J.upos(t));await J.pose(u,{b:-.3},150);J.jaw(u,1);J.pose(u,{b:.25},90);
   const a=J.mouthP(u),to=J.wp(t,1.2);
   let lf=0;
   await c.tir(a,to,340,{sc:.5,trail:.7,arc:.3,palFumee:5,pendant:(p,b)=>{
    // le fil de fumée claire qui ondule derrière la flamme
    const now=performance.now();if(now-lf>(c.low()?90:45)){lf=now;c.add({k:3,pal:5,x:b.x,y:b.y+.15,z:b.z,vy:.6,vx:rs()*.3,w:.35,h:.35,gw:.9,gh:.9,life:700,fin:.2,fout:.7,a:.4,opt:1})}
    if(b.parts[0]){const s=1+Math.sin(p*22)*.12;b.parts[0].w=b.parts[0].h=.75*s}}});
   J.jaw(u,0);J.shake(180);ap();
   // à l'arrivée : une flamme tiède qui enveloppe sans exploser
   const P=c.versCam(c.sol(t),.35);
   c.add({k:1,x:to.x,y:to.y,z:to.z,w:.8,h:.8,gw:2,gh:2,life:160,fin:.05,fout:.8,a:.6,L:1.2});
   c.langue({x:P.x,y:.03,z:P.z},{gr:1,w:.9,h:1.8,gh:.6,life:560,fin:.1,fout:.55,a:.85,L:.6});
   c.langue({x:P.x+.3,y:.03,z:P.z},{gr:1,w:.5,h:1,dir:[.3,1,0],life:460,age:-70,fin:.1,fout:.5,a:.8,opt:1});
   c.lueur(P,1,{life:700});
   c.fumee({x:to.x,y:to.y+.4,z:to.z},2,{pal:5,w:.9,h:.9,vy:.9,life:1100,a:.35});
   c.braises(to,c.n2(4,8),{sp:2,up:2,g:-1,life:800,size:.09,col:'#fff1c8',col2:'#ffb070'});
   // l'étincelle de soin vers l'allié le plus blessé
   const l=amis(c,u).slice().sort((x,y)=>x.hp/x.max-y.hp/y.max),w=l[0];
   if(w){const A0={x:to.x,y:to.y+.3,z:to.z},hh=R(1.6,2.4);
    c.add({k:1,pal:2,x:A0.x,y:A0.y,z:A0.z,w:.42,h:.42,gw:1.1,gh:1.1,life:620,fin:.1,fout:.25,a:.9,f:(q,ph)=>{const B=J.wp(w,1.2),e=ph*ph*(3-2*ph);q.x=A0.x+(B.x-A0.x)*e;q.y=A0.y+(B.y-A0.y)*e+Math.sin(ph*Math.PI)*hh;q.z=A0.z+(B.z-A0.z)*e}});
    c.add({k:-1,life:640,f:(q,ph)=>{if(ph>.97&&!q.fait){q.fait=1;const B=c.sol(w);c.anneau(B,.3,1.3,{life:420,langues:0,pal:2});c.braises(J.wp(w,1.1),c.n2(4,8),{sp:1,up:2.2,g:-1.5,life:900,size:.09,col:'#fff6e0',col2:'#ffb070'})}}});
   }
  },

  /* Lys de cendre : un lys de feu éclot au pied de chaque allié, ses pétales s'ouvrent, des pistils dorés montent,
     puis la lumière le soigne et le délivre (colonne dorée, anneau clair, braises claires qui s'envolent).
     Minutage de cinematiques.js sanctuaireDeSoin (soin pur : pose 220, 560 linéaire dégâts à p>.45, pose 180 sans attente) */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,big=c.big;
   const restore=c.mood('#ffb070',.62,.56);   // un peu plus sombre : le lys de lumière se lit sur le sable clair
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const L=amis(c,u),sc=big?1.9:1.6;
   // ouverture des fleurs : 220 ms bouton qui monte, 250 ms ouverture, puis grande ouverte
   const ouv=age=>age<220?.2*(age/220):age<470?.2+.8*Math.pow((age-220)/250,1.3):1;
   const fleurs=L.map((x,i)=>({x,P:c.versCam(c.sol(x),.75),d0:i*20}));
   try{
    fleurs.forEach(o=>lys(c,o.P,sc,1250,o.d0,ouv));
    // ses plumes de braise lâchent des pétales de cendre qui volent vers ses alliés
    c.emettre(480,()=>{if(Math.random()<(c.low()?.3:.6)){const A0=J.wp(u,R(1,1.8)),o=fleurs[Math.floor(Math.random()*fleurs.length)],B=o.P,hh=R(1,2.2);
     c.add({k:5,pal:2,x:A0.x,y:A0.y,z:A0.z,w:.22,h:.5,life:560,fin:.15,fout:.4,a:.85,opt:1,f:(q,ph)=>{const e=ph;q.x=A0.x+(B.x-A0.x)*e+Math.sin(ph*9)*.2;q.y=A0.y+(1.2-A0.y)*e+Math.sin(ph*Math.PI)*hh;q.z=A0.z+(B.z-A0.z)*e;q.dx=Math.sin(ph*12);q.dy=1;q.dz=Math.cos(ph*10)*.3}})}});
    await J.pose(u,{r:-.45,l:-.45,b:-.22},220);
    let lp=0;
    await J.tw(560,p=>{
     // pistils : étincelles dorées qui montent du cœur des fleurs
     const now=performance.now();
     if(p<.6&&now-lp>(c.low()?110:55)){lp=now;fleurs.forEach(o=>c.etincelles({x:o.P.x,y:.2,z:o.P.z},1,{pal:2,sp:.6,up:3.5,grav:-1,taille:.8,life:500}))}
     if(p>.45&&!hit){
      doHit();
      fleurs.forEach(o=>soinDoux(c,o.P,sc*.85,2.4));
     }
    },J.lin);
    J.pose(u,{r:0,l:0,b:0},180);
   }finally{doHit();J.pose(u,{r:0,l:0,b:0},100);restore()}
  },

  /* Aube de cendre : un soleil se lève derrière ses alliés au-dessus de dunes de cendre, ses rayons s'allongent,
     puis des piliers de lumière dorée descendent sur chacun (soin, protection, ATQ+).
     Minutage de cinematiques.js rempartDeCristal (soin pur : pose 180, 580 easeOut dégâts à p>.42, pose 160 sans attente) */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,big=c.big,s=J.side(u);
   const restore=c.mood('#ff9a50',.55,.5);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const L=amis(c,u),Z=c.zone(L)||{cx:J.upos(u).x,cz:J.upos(u).z,rx:3,rz:3};
   // le soleil : au fond de l'arène, ENTRE les deux camps (là où il n'y a ni dragon ni barre de vie), bas sur
   // l'horizon et plus petit ; il monte pendant toute l'attaque puis s'efface seul
   let F=null;try{F=c.zone(J.foes(u).filter(x=>!x.dead))}catch(e){}
   const SX=F?(Z.cx+F.cx)/2:Z.cx-s*3,SZ=(F?(Z.cz+F.cz)/2:Z.cz)-1.6,Y0=.4,Y1=big?3.9:3.6,SC=(big?3.2:2.8)*.6,VIE=1500;
   const yS=age=>Y0+(Y1-Y0)*(1-Math.pow(1-Math.min(1,age/700),2.2));
   try{
    // dunes de cendre : fumée grise basse et large au pied du soleil, qui ondule
    const nd=c.n2(3,6);
    for(let i=0;i<nd;i++){const f=(i+.5)/nd;c.add({k:3,pal:4,x:SX-SC*2.4+f*SC*4.8,y:.5,z:SZ+1.2+rs()*.6,vx:s*.25,w:3.2,h:1.1,gw:.5,gh:.12,life:VIE,fin:.2,fout:.4,a:.6})}
    // le disque (boule claire) + un halo orange plus large
    c.add({k:1,pal:0,x:SX,y:Y0,z:SZ-.05,w:SC*2.2,h:SC*2.2,life:VIE,fin:.12,fout:.35,a:.55,f:(q)=>{q.y=yS(q.age)}});
    c.add({k:1,pal:2,x:SX,y:Y0,z:SZ,w:SC*1.3,h:SC*1.3,life:VIE,fin:.1,fout:.35,a:.95,L:1.2,f:(q)=>{q.y=yS(q.age);q.w=q.h=SC*1.3*(1+Math.sin(q.age*.01)*.03)}});
    // rayons : langues fines en éventail vers le haut, qui s'allongent
    const nr=c.n2(7,13);
    for(let i=0;i<nr;i++){const a=.12+i/(nr-1)*(Math.PI-.24),ca=Math.cos(a),sa=Math.sin(a),hv=R(.8,1.2);
     c.add({k:0,pal:2,x:SX,y:Y0,z:SZ+.05,w:.4,h:.1,life:VIE-100,age:-i*15,fin:.1,fout:.35,a:.75,f:(q,ph)=>{const g=Math.min(1,q.age/500);const y=yS(q.age);q.x=SX+ca*SC*.6;q.y=y+sa*SC*.6;q.z=SZ+.05;q.dx=ca;q.dy=sa;q.dz=0;q.h=(1+g*2.6)*hv*(1+Math.sin(q.age*.02+i)*.08);q.w=.3+g*.35}})}
    c.lueur({x:Z.cx,y:0,z:Z.cz},Math.max(Z.rx,Z.rz)*1.1,{life:1300,a:.5,pal:2});
    await J.pose(u,{r:-.4,l:-.4,b:-.18},180);
    let lp=0;
    await J.tw(580,p=>{
     // poussière de lumière qui tombe sur les alliés
     const now=performance.now();
     if(now-lp>(c.low()?110:55)){lp=now;const o=L[Math.floor(Math.random()*L.length)],B=J.upos(o);c.etincelles({x:B.x+rs()*1.4,y:R(3,4.5),z:B.z+rs()*1.4},1,{pal:2,sp:.3,up:-2,grav:2,taille:.8,life:700})}
     if(p>.42&&!hit){
      doHit();J.flash('#fff1c088');
      L.forEach(o=>{const P=c.versCam(c.sol(o),.2);
       // pilier de lumière qui DESCEND sur l'allié (traits blanc-or), puis soin doux qui monte (pas de flammes)
       const hh=big?5:4.2;
       for(let i=0;i<c.n2(2,3);i++){const ox=rs()*.5,oz=rs()*.5;
        c.add({k:5,pal:2,x:P.x+ox,y:hh,z:P.z+oz,dx:0,dy:1,dz:0,w:.5+i*.15,h:.3,life:700,age:-i*50,fin:.1,fout:.45,a:.7,
         f:(q,ph)=>{const d=Math.min(1,ph*3.5);q.h=hh*d;q.y=hh-q.h*.5}})}
       c.lueur(P,1.4,{life:900,a:.8,pal:2});
       soinDoux(c,P,big?1.5:1.3,2.8);
      });
     }
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},160);
   }finally{doHit();J.pose(u,{r:0,l:0,b:0},100);restore()}
  },

  /* ultime en cinématique longue : montée en puissance (remplace defCharge : 1300 ms d'attente).
     Des pétales de braise tournent autour d'elle et montent, son halo s'allume. */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,S=c.sol(u);
   c.lueur(S,2.2,{life:1500,pal:2});
   lys(c,c.versCam(S,.1),1.5,1400,0,age=>Math.min(1,age/900));
   const n=c.n2(6,12);
   for(let i=0;i<n;i++){const a0=i/n*6.283,r0=R(1.6,2.4),hv=R(.4,2.6);
    c.add({k:0,pal:i%3===0?2:0,w:.32,h:.6,life:1250,age:-i*40,fin:.15,fout:.35,a:.9,opt:1,f:(q,ph)=>{const P=J.upos(u),a=a0+ph*5.5,r=r0*(1-ph*.55);q.x=P.x+Math.cos(a)*r;q.z=P.z+Math.sin(a)*r;q.y=.3+hv*ph+ph*1.6;q.dx=-Math.sin(a);q.dz=Math.cos(a);q.dy=.6}})}
   c.emettre(1200,()=>{if(Math.random()<(c.low()?.2:.4))c.etincelles(J.wp(u,R(.8,2)),1,{pal:2,sp:.8,up:1.5,grav:-1,taille:.7,life:500})});
   await J.wait(1300);
  }
 });
})();
