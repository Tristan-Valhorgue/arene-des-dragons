/* Arène des Dragons — 20 Animations d'Attaques 3D Uniques pour les Boss & Titans.
   Fichier 100 % autonome (branché juste après volcan_attaques_3d.js). Sans lui, le jeu garde ses animations d'origine.
   Élimine la réutilisation de jugementDesTitans / marteauDeLaMontagne sur les boss :
     - 5 Titans (2 animations uniques chacun = 10) : Gorgefonte, Ondulame, Sylvorne, Aurélith, Nocthérax
     - 3 Boss de la Côte des Brisants (2 chacun = 6) : Carapax (+ pince), Vasemère (+ tête), Abyssombre (+ tentacule)
     - 4 Boss Caverne / Campagne / Donjon : Mâchefer (Fer Gris), Capitaine Sarn (Bordée), Nihil (Effacement), Ordre du Voile (Sceau).
   Expose window.BossFX = { ANIMS, ROUTE, play(name, a, b, ap) }. */
(()=>{
'use strict';
if(!window.THREE)return;
const T=THREE;
let B=null;
const V3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

function mkMat(col,opts){
 const m=new T.MeshBasicMaterial(Object.assign({color:col,transparent:true,opacity:1,depthWrite:false},opts||{}));
 m._bfx=1;return m;
}
function mkStd(col,em,emI,rough=.45,metal=.25){
 const m=new T.MeshStandardMaterial({color:col,emissive:em||col,emissiveIntensity:emI||0,roughness:rough,metalness:metal});
 m._bfx=1;return m;
}
function mkSh(fs,u,add=true){
 const m=new T.ShaderMaterial({
  uniforms:u,
  vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 vU;'+fs,
  transparent:true,depthWrite:false,side:T.DoubleSide,
  blending:add?T.AdditiveBlending:T.NormalBlending
 });
 m._bfx=1;return m;
}
function geo(g){g._bfx=1;return g}
function makeGroup(){return B&&B.grp?B.grp():(function(){const g=new T.Group();if(B&&B.T3&&B.T3.fx)B.T3.fx.add(g);return g})()}
function clean(g){
 if(!g)return;
 try{
  g.traverse(o=>{
   if(o.geometry&&o.geometry._bfx)o.geometry.dispose();
   if(o.material&&o.material._bfx)o.material.dispose();
  });
  if(B&&B.rm)B.rm(g);else if(g.parent)g.parent.remove(g);
 }catch(e){}
}
function posOf(u){const p=B&&B.upos?B.upos(u):(u&&u.m?u.m.outer.position:null);return p?p.clone():V3()}
function targetsOf(a,b){
 if(Array.isArray(b))return b.filter(x=>x&&x.m&&!x.dead);
 return b&&b.m&&!b.dead?[b]:(B&&B.foes?B.foes(a):[]);
}
function centerOf(a,b){
 const ts=targetsOf(a,b);
 if(!ts.length)return B&&B.center?B.center(a):V3(0,0,0);
 const c=V3();ts.forEach(u=>c.add(posOf(u)));return c.multiplyScalar(1/ts.length);
}
/* racine : pointe courbe et noueuse, 1 de haut, une seule forme partagée */
let GRA=null;
function racine(){
 if(GRA)return GRA;const g=GRA=new T.ConeGeometry(.13,1,12,16),a=g.attributes.position;
 for(let i=0;i<a.count;i++){const y=a.getY(i)+.5,x=a.getX(i),z=a.getZ(i),w=Math.atan2(z,x),k=1+.1*Math.sin(y*17+w*2)+.13*Math.sin(w*4+y*6)+.05*Math.sin(y*41+w);a.setXYZ(i,x*k+.24*y*y-.05*Math.sin(y*9),y,z*k+.05*Math.sin(y*7))}
 g.computeVertexNormals();return g;
}
const ecorce=()=>mkStd('#4a3a28','#000000',0,.95,0);
function burst(pos,c1,c2,n=26,sp=9,up=4.5){
 if(B&&B.pfx)B.pfx(pos,{n,col:c1,col2:c2||c1,sp,up,g:9.5,drag:.88,life:680,size:.22,bn:1});
}
/* eau de la lame de fond, peinte une fois : dos sombre, crête d'écume déchirée, creux strié, bouillon au pied */
let TXV=null;
function texVague(){
 if(TXV)return TXV;const W=512,H=256,cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');let s=11;const al=()=>{s=(s*16807)%2147483647;return s/2147483647};
 const g=x.createLinearGradient(0,0,0,H);[[0,'#0c2f3e'],[.3,'#145062'],[.47,'#3d93a2'],[.58,'#9fd3d8'],[.66,'#2b7c8d'],[.8,'#0d3f50'],[1,'#0a2c3a']].forEach(q=>g.addColorStop(q[0],q[1]));x.fillStyle=g;x.fillRect(0,0,W,H);
 for(let i=0;i<260;i++){const px=al()*W,y=H*(.6+al()*.36),l=10+al()*46;x.strokeStyle=al()<.6?'rgba(150,215,222,'+(.05+al()*.16)+')':'rgba(4,24,34,'+(.08+al()*.16)+')';x.lineWidth=.7+al()*2;x.beginPath();x.moveTo(px,y);x.quadraticCurveTo(px+(al()-.5)*16,y-l*.5,px+(al()-.5)*20,y-l);x.stroke()}
 for(let i=0;i<150;i++){const px=al()*W,y=H*al()*.45;x.strokeStyle='rgba(120,190,205,'+(.04+al()*.1)+')';x.lineWidth=1+al()*3;x.beginPath();x.moveTo(px-20,y);x.quadraticCurveTo(px,y+(al()-.5)*14,px+20+al()*20,y);x.stroke()}
 const ec=(yc,et,n,a)=>{for(let i=0;i<n;i++){const px=al()*W,b=.5+.5*Math.sin(px*.045)*Math.sin(px*.021+2),y=H*(yc+(al()+al()-1)*et*(.35+b)),r=.8+al()*al()*7*(.4+b);x.fillStyle='rgba('+(225+al()*30|0)+',246,250,'+a*(.25+al()*.75)+')';for(const d of [-W,0,W]){const rx=r*(1+al()),an=al()*3;if(px+d+rx<0||px+d-rx>W)continue;x.beginPath();x.ellipse(px+d,y,rx,r*.7,an,0,6.3);x.fill()}}};
 ec(.56,.1,900,.6);ec(.6,.2,420,.35);ec(.97,.08,500,.6);ec(.03,.05,200,.4);
 x.globalCompositeOperation='destination-in';const f=x.createLinearGradient(0,0,W,0);f.addColorStop(0,'rgba(0,0,0,0)');f.addColorStop(.12,'#000');f.addColorStop(.88,'#000');f.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=f;x.fillRect(0,0,W,H);
 TXV=new T.CanvasTexture(cv);TXV.encoding=T.sRGBEncoding;TXV.anisotropy=4;return TXV;
}
function shockRing(g,pos,col,r1,r2,dur){
 const m=new T.Mesh(geo(new T.RingGeometry(r1,r2,36)),mkMat(col,{blending:T.AdditiveBlending,side:T.DoubleSide}));
 m.rotation.x=-Math.PI/2;m.position.set(pos.x,.12,pos.z);g.add(m);
 return B.tw(dur,p=>{m.scale.setScalar(.3+p*3.8);m.material.opacity=Math.max(0,1-p)},B.easeOut);
}
/* poussière chassée au ras du sol par le choc (r = force) */
function souffle(pos,c1,c2,r){if(B&&B.pfx)B.pfx(V3(pos.x,.25,pos.z),{n:Math.round(9+r*8),col:c1,col2:c2,sp:4+r*4,up:.7,g:1.2,drag:.86,life:620,size:.34,bn:1})}
function impactFlash(g,pos,col,intensity=5,dist=14,ms=420){
 const pl=new T.PointLight(col,intensity,dist);
 pl.position.set(pos.x,pos.y+1.8,pos.z);g.add(pl);
 return B.tw(ms,p=>{pl.intensity=intensity*(1-p)},B.easeOut);
}

/* ============================================================================
   1–10. LES 5 TITANS (2 ANIMATIONS UNIQUES CHACUN — FINI JUGEMENTDESTITANS !)
   ============================================================================ */

/* 1. TITAN GORGEFONTE — Fournaise du Colosse (Enclume colossale + raz de flammes) */
async function titan_gorgefonte_forge(a,b,ap){
 const g=makeGroup(),c=centerOf(a,b);
 try{
  const anvil=new T.Mesh(geo(new T.BoxGeometry(2.8,1.5,1.6)),mkStd('#2a201d','#ff4a12',.05,.95,0));
  const rch=window.TitansAAA3D&&TitansAAA3D.roche&&TitansAAA3D.roche(1);if(rch){anvil.geometry=rch;anvil.castShadow=true;anvil.material.color.set('#1d1715');anvil.material.emissiveIntensity=.02;for(let i=0;i<4;i++){const e=new T.Mesh(rch,anvil.material);e.position.set((i-1.5)*.62,-.1+(i%2)*.34,(i%2?-.42:.5));e.rotation.set(i*1.7,i*2.3,i);e.scale.setScalar(.42+(i%3)*.13);anvil.add(e)}}
  anvil.position.set(c.x,12,c.z-(rch?.6:0));g.add(anvil);const AK=rch?1.3:1;anvil.scale.setScalar(AK);
  await B.tw(440,p=>{
   anvil.position.y=12*(1-p*p)+.75;if(rch){anvil.rotation.z=(1-p)*.7;if(Math.random()<.7)B.pfx(anvil.position,{n:1,col:'#ffb04a',col2:'#ff3a0a',sp:1.2,up:.6,g:-.4,drag:1,life:460,size:.24})}
  },B.easeIn);
  B.flash('#ff7a2a');B.shake(950);ap();
  impactFlash(g,c,'#ff6618',8,18,650);
  souffle(c,'#6b5a4e','#3a2a22',1.2);
  souffle(c,'#6b5a4e','#3a2a22',.7);
  burst(c.clone().setY(1),'#ffaa33','#ff3300',42,13,6.5);
  await B.tw(680,p=>{
   anvil.scale.setScalar(AK*(1-p*(rch?.85:.5)));anvil.position.y=.75-p*(rch?2.1:1.2);
  },B.easeOut);
 }finally{clean(g)}
}

/* 2. TITAN GORGEFONTE — Pluie de Scories en Fusion (8 météores de magma en cloche) */
async function titan_gorgefonte_catapulte(a,b,ap){
 const g=makeGroup(),src=posOf(a).setY(3.4),ts=targetsOf(a,b),c=centerOf(a,b);
 try{
  const rocks=[];
  for(let i=0;i<8;i++){
   const tgt=ts.length?posOf(ts[i%ts.length]):c.clone();
   const dst=tgt.clone().add(V3((Math.random()-.5)*2.4,0,(Math.random()-.5)*2.4));
   const rch=window.TitansAAA3D&&TitansAAA3D.roche&&TitansAAA3D.roche(1),m=new T.Mesh(rch||geo(new T.DodecahedronGeometry(.7,0)),mkStd('#2b2421','#ff5a1c',.04,.95,0));
   m.scale.setScalar(rch?.42+Math.random()*.3:1);m.rotation.set(i*1.7,i*2.3,i);m.position.copy(src);m.visible=false;m.castShadow=true;g.add(m);
   rocks.push({m,dst,h:4.5+Math.random()*2.5,delay:.29+i*.028});
  }
  let done=false;
  await B.tw(860,p=>{
   rocks.forEach(r=>{
    const q=Math.max(0,Math.min(1,(p-r.delay)/.42));if(p<r.delay)return;
    if(!r.s){const k=a.m&&a.m._tiV&&a.m.armR&&a.m.armR.k;r.s=k?k.getWorldPosition(V3()):src;r.m.visible=true}
    r.m.position.lerpVectors(r.s,r.dst,q);
    r.m.position.y=r.s.y*(1-q)+Math.sin(q*Math.PI)*r.h;
    r.m.rotation.x+=.14;r.m.rotation.z+=.11;if(q>.04&&q<.92&&Math.random()<.5)B.pfx(r.m.position,{n:1,col:'#ffb04a',col2:'#ff3a0a',sp:.6,up:.3,g:-.6,drag:1,life:420,size:.2});
    if(q>.92&&!r.hit){r.hit=1;burst(r.dst,'#ff9922','#ff3300',14,8,4);souffle(r.dst,'#6b5a4e','#3a2a22',.7)}
   });
   if(p>.68&&!done){done=true;B.shake(780);B.flash('#ff8833');ap();impactFlash(g,c,'#ff6611',7,16,500)}
  },B.lin);
  await B.wait(260);
 }finally{clean(g)}
}

/* 3. TITAN ONDULAME — Gouffre Léviathan (Tourbillon océanique + 6 geysers haute pression) */
async function titan_ondulame_abyssal(a,b,ap){
 const g=makeGroup(),ts=targetsOf(a,b),c=centerOf(a,b);
 try{
  const mWhirl=mkSh(`uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float ang=atan(q.y,q.x)+r*7.-uT*8.;
   float sw=.5+.5*sin(ang*6.);
   vec3 col=mix(vec3(.04,.35,.75),vec3(.55,.95,1.),sw*smoothstep(1.,.15,r));
   gl_FragColor=vec4(col*1.4,smoothstep(1.,.2,r)*uA);
  }`,{uT:{value:0},uA:{value:0}});
  const disc=new T.Mesh(geo(new T.PlaneGeometry(11,11)),mWhirl);
  disc.rotation.x=-Math.PI/2;disc.position.set(c.x,.08,c.z);g.add(disc);
  const geysers=(ts.length?ts:[{m:{outer:{position:c}}}]).map(u=>{
   const p=posOf(u);
   const col=new T.Mesh(geo(new T.CylinderGeometry(.55,1.1,8.5,14,1,true)),mkMat('#48d6ff',{blending:T.AdditiveBlending,opacity:0}));
   col.position.set(p.x,4.2,p.z);col.scale.set(1,.05,1);g.add(col);for(const q of [.8,.6,.4]){const e=new T.Mesh(col.geometry,col.material);e.scale.set(q,1-.12*q,q);col.add(e)}
   return {col,p};
  });
  await B.tw(480,p=>{mWhirl.uniforms.uT.value=p*3;mWhirl.uniforms.uA.value=p*.95},B.easeOut);
  B.flash('#5ce1ff');B.shake(820);ap();
  impactFlash(g,c,'#38c8ff',7,16,580);
  geysers.forEach(x=>burst(x.p.clone().setY(1.2),'#ccf6ff','#22aaff',20,9,7));
  await B.tw(720,p=>{
   const k=Math.sin(p*Math.PI);
   mWhirl.uniforms.uT.value=3+p*4;mWhirl.uniforms.uA.value=(1-p)*.9;
   geysers.forEach(x=>{x.col.scale.set(1+p*.4,Math.max(.05,k*1.2),1+p*.4);x.col.rotation.y=p*9;x.col.material.opacity=k*.24;if(Math.random()<.6)B.pfx(V3(x.p.x,k*7,x.p.z),{n:1,col:'#e6f6fa',col2:'#7fc4d8',sp:2.2,up:1.6,g:9,drag:.95,life:620,size:.2,bn:1})});
  },B.lin);
 }finally{clean(g)}
}

/* 4. TITAN ONDULAME — Mur des Profondeurs (Vague 3D géante courbée + écume) */
async function titan_ondulame_vague(a,b,ap){
 const g=makeGroup(),src=posOf(a),c=centerOf(a,b);
 try{
  const dir=c.clone().sub(src).setY(0).normalize();
  /* profil [avant, hauteur] : dos en pente, face creuse, lèvre qui retombe ; la hauteur varie le long de la crête */
  const PV=[[-3.1,0],[-2.2,.55],[-1.3,1.45],[-.55,2.35],[.1,2.95],[.7,3.1],[1.15,2.85],[1.3,2.45],[.95,2.3],[.45,1.75],[.2,1],[.35,.35],[.8,0]],NS=26,NP=PV.length,vp=[],ix=[],vu=[];
  for(let i=0;i<=NS;i++){const s=i/NS*2-1,h=Math.pow(Math.max(0,1-Math.pow(Math.abs(s),2.6)),.7)*(.84+.1*Math.sin(s*5.3+1)+.09*Math.sin(s*11.7)),av=-1.5*s*s+.25*Math.sin(s*7.1);
   PV.forEach((q,j)=>{vp.push(s*5.2,q[1]*h,q[0]*(.45+.55*h)+av);vu.push(i/NS,1-j/(NP-1))});}
  for(let i=0;i<NS;i++){for(let j=0;j<NP-1;j++){const k=i*NP+j;ix.push(k,k+NP,k+1,k+1,k+NP,k+NP+1)}}
  const gv=geo(new T.BufferGeometry());gv.setAttribute('position',new T.Float32BufferAttribute(vp,3));gv.setAttribute('uv',new T.Float32BufferAttribute(vu,2));gv.setIndex(ix);
  const eau=mkMat('#ffffff',{map:texVague(),side:T.DoubleSide,toneMapped:false,depthWrite:true,opacity:.96}),wave=new T.Mesh(gv,eau);
  const grp=new T.Group();grp.add(wave);
  grp.position.copy(src).setY(0);grp.lookAt(c.clone().setY(0));
  g.add(grp);
  let done=false;
  await B.tw(780,p=>{
   grp.position.lerpVectors(src.clone().add(dir.clone().multiplyScalar(2.6)),c.clone().add(dir.clone().multiplyScalar(2.2)),p).setY(0);
   const mt=Math.min(1,p/.3),hv=mt*mt*(3-2*mt)*(1-.25*p);grp.scale.set(.6+.45*p,Math.max(.03,hv*1.12),.75+.3*p);
   for(let k=0;k<3;k++){const s=(Math.random()*2-1)*4.2*grp.scale.x;B.pfx(grp.position.clone().add(V3(dir.z*s,2.6*grp.scale.y*(1-s*s/26),-dir.x*s)),{n:2,col:'#f2fbff',col2:'#a9d6e2',sp:1.8,up:1.6,g:7,drag:1,life:520,size:.2})}
   if(p>.62&&!done){done=true;B.shake(760);B.flash('#7ce8ff');ap();souffle(c,'#dcecf0','#8fa3ad',1.3)}
  },B.easeIn);
  await B.tw(280,p=>{eau.opacity=.96*(1-p);grp.scale.y=Math.max(.02,.84*(1-p))},B.lin);
 }finally{clean(g)}
}

/* 5. TITAN SYLVORNE — Charge des Ramures Sacrées (Ramures lumineuses + onde tellurique) */
async function titan_sylvorne_ramure(a,b,ap){
 const g=makeGroup(),src=posOf(a),c=centerOf(a,b);
 try{
  /* une ligne de racines crève le sol, du Titan jusqu'aux dragons, de plus en plus hautes */
  const mr=ecorce(),R=[],dir=c.clone().sub(src).setY(0),lg=dir.length()||1;dir.normalize();
  for(let i=0;i<17;i++){const k=(i+.5)/17,m=new T.Mesh(racine(),mr),cote=(i%3-1)*(.5+k*1.5)+(Math.random()-.5)*.7,d=2.2+(lg-1.2)*k;
   m.position.set(src.x+dir.x*d-dir.z*cote,-.1,src.z+dir.z*d+dir.x*cote);m.rotation.set((Math.random()-.5)*.5,Math.atan2(-dir.z,dir.x)+(Math.random()-.5)*.9,-.25-Math.random()*.3);m.castShadow=true;m.visible=false;g.add(m);R.push({m,d:.3+k*.38,h:1.3+k*2.1+Math.random()*.7})}
  let done=false;
  await B.tw(680,p=>{
   R.forEach(o=>{const q=Math.max(0,Math.min(1,(p-o.d)/.14));if(!q)return;if(!o.m.visible){o.m.visible=true;B.pfx(o.m.position.clone().setY(.2),{n:4,col:'#7a6a48',col2:'#93a552',sp:3,up:3.2,g:10,drag:.9,life:520,size:.2,bn:1})}const e=1-Math.pow(1-q,3);o.m.scale.set(o.h*1.35,o.h*e,o.h*1.35)});
   if(p>.72&&!done){done=true;B.shake(840);B.flash('#9eff6b');ap();souffle(c,'#8a7d58','#4d4632',1.2);burst(c.clone().setY(1),'#e2ff99','#35c84a',34,11,5.5)}
  },B.easeIn);
  await B.tw(320,p=>{R.forEach(o=>{o.m.scale.y=o.h*Math.max(.01,1-p*p)})},B.lin);
 }finally{clean(g)}
}

/* 6. TITAN SYLVORNE — Éveil de la Forêt Millénaire (Piliers de séquoias/épines surgissant) */
async function titan_sylvorne_foret(a,b,ap){
 const g=makeGroup(),ts=targetsOf(a,b),c=centerOf(a,b);
 try{
  const roots=[],mf=ecorce();
  const list=ts.length?ts:[{m:{outer:{position:c}}}];
  list.forEach(u=>{
   const p=posOf(u);
   for(let k=0;k<3;k++){
    const ang=k*2.09+Math.random()*.5;
    const sp=new T.Mesh(racine(),mf);
    sp.position.set(p.x+Math.cos(ang)*1.35,-4.4,p.z+Math.sin(ang)*1.35);sp.scale.set(2.9,4.4,2.9);sp.castShadow=true;
    sp.rotation.set(0,Math.PI-ang,-.12);
    g.add(sp);roots.push(sp);
   }
  });
  await B.tw(460,p=>{roots.forEach((r,i)=>r.position.y=-4.4+4.3*Math.max(0,Math.min(1,(p-(i%3)*.12)/.72)))},B.easeOut);
  B.shake(760);B.flash('#a8ff66');ap();
  impactFlash(g,c,'#88ff44',6,16,520);
  burst(c.clone().setY(2),'#e8ff99','#45b832',36,10,6);
  await B.tw(540,p=>{roots.forEach(r=>{r.position.y=-.1-p*4.4})},B.easeIn);
 }finally{clean(g)}
}

/* 7. TITAN AURÉLITH — Couronne du Soleil Captif (3 anneaux astrolabes + pilier solaire) */
async function titan_aurelith_soleil(a,b,ap){
 const g=makeGroup(),c=centerOf(a,b);
 try{
  const beam=new T.Mesh(geo(new T.CylinderGeometry(1.4,1.9,14,18,1,true)),mkMat('#ffe885',{blending:T.AdditiveBlending,opacity:0}));
  beam.position.set(c.x,7,c.z);g.add(beam);for(const q of [.84,.68,.52,.36]){const e=new T.Mesh(beam.geometry,beam.material);e.scale.set(q,1,q);beam.add(e)}
  await B.tw(520,p=>{beam.material.opacity=.08*p*p;beam.scale.set(.35+.25*p,1,.35+.25*p)},B.easeOut);
  B.flash('#fff2b2');B.shake(920);ap();
  impactFlash(g,c,'#ffd866',9,20,660);
  souffle(c,'#efe4c8','#cbbfa4',1.3);
  burst(c.clone().setY(1.2),'#ffffff','#ffcc33',40,12,6);
  await B.tw(680,p=>{
   const k=1-p;beam.material.opacity=k*.26;beam.scale.set(1+p*.6,1,1+p*.6);
  },B.easeOut);
 }finally{clean(g)}
}

/* 8. TITAN AURÉLITH — Prisme de l'Aube Éternelle (8 faisceaux convergents -> supernova) */
async function titan_aurelith_jugement(a,b,ap){
 const g=makeGroup(),c=centerOf(a,b);
 try{
  const beams=[];
  for(let i=0;i<8;i++){
   const ang=i*Math.PI/4;
   const from=V3(c.x+Math.cos(ang)*7.5,7.2,c.z+Math.sin(ang)*7.5);
   const len=from.distanceTo(c);
   const bm=new T.Mesh(geo(new T.CylinderGeometry(.03,.17,len,10,1,true)),mkMat(i%2?'#ffd27a':'#ffb84a',{blending:T.AdditiveBlending,opacity:0}));
   bm.position.copy(from).lerp(c,.5);bm.lookAt(c);bm.rotateX(Math.PI/2);
   g.add(bm);beams.push(bm);
  }
  await B.tw(440,p=>{beams.forEach((m,i)=>{m.scale.set(p*1.2,1,p*1.2);m.material.opacity=p*.5})},B.easeOut);
  B.flash('#ffffff');B.shake(860);ap();
  impactFlash(g,c,'#fff2aa',9,20,600);
  souffle(c,'#efe4c8','#cbbfa4',1.1);
  burst(c.clone().setY(1.2),'#ffffff','#ffd866',36,13,5);
  await B.tw(480,p=>{beams.forEach(m=>{m.material.opacity=(1-p)*.5;m.scale.set(1.2+p*.5,1,1.2+p*.5)})},B.easeOut);
 }finally{clean(g)}
}

/* 9. TITAN NOCTHÉRAX — Mâchoire du Mangeur d'Étoiles (Trou noir + étoiles aspirées) */
let TXN=null;
function texNuit(dech){
 TXN=TXN||{};const k=dech?1:0;if(TXN[k])return TXN[k];const W=dech?128:256,H=256,cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');let s=dech?29:7;const al=()=>{s=(s*16807)%2147483647;return s/2147483647};
 if(dech){const g=[],d=[];for(let i=0;i<=26;i++){const v=i/26,l=Math.sin(v*Math.PI),m=W/2+Math.sin(v*7.3)*9+(al()-.5)*9;g.push([m-l*(9+al()*21),v*(H-12)+6]);d.push([m+l*(9+al()*21),v*(H-12)+6])}
  const f=()=>{x.beginPath();g.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));d.slice().reverse().forEach(q=>x.lineTo(q[0],q[1]));x.closePath()};
  x.shadowColor='rgba(120,70,190,.9)';x.shadowBlur=16;f();x.fillStyle='#1b0d33';x.fill();x.shadowBlur=0;x.lineWidth=1.6;x.strokeStyle='rgba(176,140,226,.75)';x.stroke();x.save();f();x.clip()}
 const g2=x.createLinearGradient(0,0,W,H);g2.addColorStop(0,'#0a0616');g2.addColorStop(.5,'#160a2c');g2.addColorStop(1,'#05030c');x.fillStyle=g2;if(dech)x.globalAlpha=.86;x.fillRect(0,0,W,H);x.globalAlpha=1;
 for(let i=0;i<14;i++){const px=al()*W,y=al()*H,r=14+al()*38,h=x.createRadialGradient(px,y,0,px,y,r);h.addColorStop(0,'rgba(92,52,150,.26)');h.addColorStop(1,'rgba(92,52,150,0)');x.fillStyle=h;x.fillRect(px-r,y-r,r*2,r*2)}
 for(let i=0;i<(dech?70:130);i++){x.fillStyle='rgba('+(205+al()*50|0)+',212,255,'+(.3+al()*.7)+')';const r=.4+al()*al()*1.5;x.beginPath();x.arc(al()*W,al()*H,r,0,7);x.fill()}
 if(dech)x.restore();const tx=new T.CanvasTexture(cv);tx.encoding=T.sRGBEncoding;return TXN[k]=tx;
}
async function titan_noctherax_devoreur(a,b,ap){
 const g=makeGroup(),c=centerOf(a,b);
 try{
  const bh=new T.Mesh(geo(new T.SphereGeometry(1.4,20,14)),mkMat('#ffffff',{map:texNuit(0),side:T.DoubleSide,toneMapped:false}));
  bh.position.set(c.x,3.2,c.z);g.add(bh);
  const stars=[];
  for(let i=0;i<16;i++){
   const ang=Math.random()*6.28,rad=5.5+Math.random()*3.5;
   const st=new T.Mesh(geo(new T.OctahedronGeometry(.075,0)),mkMat('#e6ccff',{blending:T.AdditiveBlending}));
   st.userData.p0=V3(c.x+Math.cos(ang)*rad,2+Math.random()*4,c.z+Math.sin(ang)*rad);
   st.position.copy(st.userData.p0);g.add(st);stars.push(st);
  }
  await B.tw(560,p=>{
   bh.scale.setScalar(.3+p*1.25);bh.rotation.y=p*1.6;bh.rotation.z=p*.7;if(Math.random()<.8)B.pfx(bh.position,{n:2,col:'#3a2458',col2:'#120a20',sp:2.4,up:.2,g:0,drag:2,life:420,size:.5});
   stars.forEach(s=>s.position.lerpVectors(s.userData.p0,bh.position,p*p));
  },B.easeIn);
  B.flash('#a052ff');B.shake(980);ap();
  impactFlash(g,c,'#a655ff',8,18,650);
  souffle(c,'#6a6078','#332c40',1.4);
  burst(bh.position,'#e2b8ff','#5c18b8',44,14,5);
  await B.tw(520,p=>{bh.scale.setScalar(Math.max(.01,1.55*(1-p)))},B.easeOut);
 }finally{clean(g)}
}

/* 10. TITAN NOCTHÉRAX — Fracture Stellaire (5 déchirures dimensionnelles pourpres) */
async function titan_noctherax_fracture(a,b,ap){
 const g=makeGroup(),c=centerOf(a,b);
 try{
  const rifts=[];
  for(let i=0;i<5;i++){
   const ang=(i-2)*.42;
   const rf=new T.Mesh(geo(new T.PlaneGeometry(1.5,6.4)),mkMat('#ffffff',{map:texNuit(1),side:T.DoubleSide,toneMapped:false}));
   rf.position.set(c.x+(i-2)*1.5,2.4,c.z+(i%2?-.8:.8));
   rf.rotation.set(0,ang,.35*(i%2?1:-1));
   rf.scale.set(.05,.05,1);g.add(rf);rifts.push(rf);
  }
  await B.tw(420,p=>{rifts.forEach(r=>r.scale.set(p*1.4,p*1.2,1))},B.easeOut);
  B.flash('#c85cff');B.shake(840);ap();
  impactFlash(g,c,'#c055ff',7,16,520);
  burst(c.clone().setY(1.6),'#cbb4f0','#4a2a86',34,12,4.5);
  await B.tw(480,p=>{rifts.forEach(r=>{r.material.opacity=1-p*p;r.scale.x=1.4*(1-p*.92)})},B.easeOut);
 }finally{clean(g)}
}

/* ============================================================================
   11–16. LES 3 BOSS DE LA CÔTE DES BRISANTS (Carapax, Vasemère, Abyssombre)
   ============================================================================ */

/* 11. CARAPAX — Broyeur de Corail (Double pince géante en ciseaux) */
async function boss_carapax_pince(a,b,ap){
 const g=makeGroup(),c=centerOf(a,b);
 try{
  const claws=[];
  for(const sx of [-1,1]){
   const cl=new T.Mesh(geo(new T.ConeGeometry(.75,4.2,6)),mkStd('#ff6844','#ff8844',.9,.35,.2));
   cl.position.set(c.x+sx*3.6,2.1,c.z);cl.rotation.z=sx*1.15;g.add(cl);claws.push({cl,sx});
  }
  await B.tw(460,p=>{
   claws.forEach(o=>{
    o.cl.position.x=c.x+o.sx*(3.6-p*2.6);
    o.cl.rotation.z=o.sx*(1.15-p*.65);
   });
  },B.easeIn);
  B.flash('#ff8855');B.shake(860);ap();
  impactFlash(g,c,'#ff7744',7,16,520);
  shockRing(g,c,'#ff9a52',.5,1.2,650);
  burst(c.clone().setY(1.4),'#ffd2a6','#ff5522',34,11,5.5);
  await B.tw(420,p=>{claws.forEach(o=>{o.cl.material.transparent=true;o.cl.material.opacity=1-p})},B.easeOut);
 }finally{clean(g)}
}

/* 12. CARAPAX — Récif Hérissé (10 pointes de corail acérées en vague) */
async function boss_carapax_barrage(a,b,ap){
 const g=makeGroup(),src=posOf(a),c=centerOf(a,b);
 try{
  const spikes=[];
  for(let i=0;i<10;i++){
   const t=i/9,p=src.clone().lerp(c,t+.15).add(V3((Math.random()-.5)*3.4,0,(Math.random()-.5)*2.4));
   const sp=new T.Mesh(geo(new T.ConeGeometry(.38,3.2+Math.random()*1.4,5)),mkStd('#e85648','#ff8c66',.7,.4,.2));
   sp.position.set(p.x,-1.8,p.z);g.add(sp);spikes.push({sp,d:t*.42});
  }
  let done=false;
  await B.tw(720,p=>{
   spikes.forEach(o=>{const q=Math.max(0,Math.min(1,(p-o.d)/.35));o.sp.position.y=-1.8+q*3.2});
   if(p>.65&&!done){done=true;B.shake(740);B.flash('#ff9468');ap();burst(c.clone().setY(1),'#ffccb2','#e64833',28,10,5)}
  },B.easeOut);
  await B.tw(340,p=>{spikes.forEach(o=>o.sp.position.y=1.4-p*3.6)},B.easeIn);
 }finally{clean(g)}
}

/* 13. VASEMÈRE — Marécage Putride (Mare GLSL toxique + 3 jets venimeux) */
async function boss_vasemere_boue(a,b,ap){
 const g=makeGroup(),src=posOf(a).setY(2.6),c=centerOf(a,b);
 try{
  const mBog=mkSh(`uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float b=.5+.5*sin(r*16.-uT*7.)*cos(atan(q.y,q.x)*5.+uT*2.);
   vec3 col=mix(vec3(.12,.38,.10),vec3(.62,1.,.22),b);
   gl_FragColor=vec4(col*1.2,smoothstep(1.,.15,r)*uA);
  }`,{uT:{value:0},uA:{value:0}},false);
  const pool=new T.Mesh(geo(new T.PlaneGeometry(10.5,10.5)),mBog);
  pool.rotation.x=-Math.PI/2;pool.position.set(c.x,.08,c.z);g.add(pool);
  const jets=[];
  for(let i=-1;i<=1;i++){
   const s=src.clone().add(V3(i*1.2,0,0));
   const len=s.distanceTo(c);
   const jt=new T.Mesh(geo(new T.CylinderGeometry(.22,.46,len,10,1,true)),mkMat('#92ff38',{blending:T.AdditiveBlending}));
   jt.position.copy(s).lerp(c,.5);jt.lookAt(c);jt.rotateX(Math.PI/2);g.add(jt);jets.push(jt);
  }
  await B.tw(460,p=>{mBog.uniforms.uT.value=p*4;mBog.uniforms.uA.value=p*.88;jets.forEach(j=>j.scale.set(p,1,p))},B.easeOut);
  B.flash('#9cff42');B.shake(760);ap();
  impactFlash(g,c,'#78f028',6,16,520);
  burst(c.clone().setY(.8),'#ccff66','#3a9c18',34,10,5);
  await B.tw(540,p=>{mBog.uniforms.uT.value=4+p*4;mBog.uniforms.uA.value=(1-p)*.88;jets.forEach(j=>j.material.opacity=1-p)},B.easeOut);
 }finally{clean(g)}
}

/* 14. VASEMÈRE — Triple Morsure de l'Hydre (3 rafales de crocs vert acide) */
async function boss_vasemere_hydre(a,b,ap){
 const g=makeGroup(),ts=targetsOf(a,b),c=centerOf(a,b);
 try{
  const fangs=[];
  for(let k=0;k<3;k++){
   const tgt=ts.length?posOf(ts[k%ts.length]):c.clone();
   const jaw=new T.Group();
   for(const dy of [1,-1]){
    for(let f=-1;f<=1;f++){
     const cn=new T.Mesh(geo(new T.ConeGeometry(.20,1.2,5)),mkMat('#a8ff44',{blending:T.AdditiveBlending}));
     cn.position.set(f*.6,dy*1.3,0);if(dy>0)cn.rotation.x=Math.PI;jaw.add(cn);
    }
   }
   jaw.position.copy(tgt).setY(1.6);g.add(jaw);fangs.push({jaw,tgt,d:k*.22});
  }
  let done=false;
  await B.tw(780,p=>{
   fangs.forEach(o=>{
    const q=Math.max(0,Math.min(1,(p-o.d)/.32));
    o.jaw.scale.set(1,Math.max(.18,1-q*.78),1);
    if(q>.88&&!o.hit){o.hit=1;burst(o.tgt.clone().setY(1.2),'#d4ff78','#42b820',14,8,4);shockRing(g,o.tgt,'#88ff33',.3,.7,380)}
   });
   if(p>.55&&!done){done=true;B.shake(720);B.flash('#a8ff52');ap()}
  },B.lin);
  await B.wait(220);
 }finally{clean(g)}
}

/* 15. ABYSSOMBRE — Étreinte des Tentacules (6 tentacules 3D géants surgissant) */
async function boss_abyssombre_tentacules(a,b,ap){
 const g=makeGroup(),c=centerOf(a,b);
 try{
  const tents=[];
  for(let i=0;i<6;i++){
   const ang=i*Math.PI/3,r=2.8;
   const tG=new T.Group();tG.position.set(c.x+Math.cos(ang)*r,0,c.z+Math.sin(ang)*r);
   const m=new T.Mesh(geo(new T.ConeGeometry(.42,5.6,8)),mkStd('#1e1640','#46e2ff',.95,.35,.2));
   m.position.y=2.8;tG.add(m);tG.scale.set(1,.05,1);
   g.add(tG);tents.push({tG,ang});
  }
  await B.tw(440,p=>{tents.forEach(o=>{o.tG.scale.y=Math.max(.05,p*1.15);o.tG.rotation.z=Math.cos(o.ang)*.25*p})},B.easeOut);
  B.shake(860);B.flash('#38d4ff');ap();
  impactFlash(g,c,'#2ab8ff',7,18,560);
  shockRing(g,c,'#3ce0ff',.5,1.2,680);
  burst(c.clone().setY(1.4),'#99f4ff','#1b3288',36,11,6);
  await B.tw(540,p=>{tents.forEach(o=>{o.tG.rotation.z=Math.cos(o.ang)*(.25+p*.85);o.tG.scale.y=Math.max(.05,1.15*(1-p))})},B.easeIn);
 }finally{clean(g)}
}

/* 16. ABYSSOMBRE — Maelström d'Encre Noire (Tourbillon sombre + éclairs bioluminescents) */
async function boss_abyssombre_encre(a,b,ap){
 const g=makeGroup(),c=centerOf(a,b);
 try{
  const mInk=mkSh(`uniform float uT,uA;void main(){
   vec2 q=vU*2.-1.;float r=length(q);if(r>1.)discard;
   float a=atan(q.y,q.x)+r*9.-uT*7.;
   float s=pow(.5+.5*sin(a*5.),3.);
   vec3 col=mix(vec3(.02,.03,.10),vec3(.18,.92,1.),s*.85);
   gl_FragColor=vec4(col,smoothstep(1.,.12,r)*uA);
  }`,{uT:{value:0},uA:{value:0}},false);
  const disc=new T.Mesh(geo(new T.PlaneGeometry(12,12)),mInk);
  disc.rotation.x=-Math.PI/2;disc.position.set(c.x,.10,c.z);g.add(disc);
  await B.tw(500,p=>{mInk.uniforms.uT.value=p*4;mInk.uniforms.uA.value=p*.94},B.easeOut);
  B.flash('#44eeff');B.shake(880);ap();
  impactFlash(g,c,'#32e0ff',7,18,580);
  burst(c.clone().setY(1.2),'#66f7ff','#0c1638',40,12,6);
  await B.tw(560,p=>{mInk.uniforms.uT.value=4+p*4;mInk.uniforms.uA.value=(1-p)*.94},B.easeOut);
 }finally{clean(g)}
}

/* ============================================================================
   17–20. BOSS CAVERNE, CAMPAGNE & DONJON (Mâchefer, Sarn, Nihil, Ordre du Voile)
   ============================================================================ */

/* 17. ROI MÂCHEFER — Enclume de Fer Gris (Chaînes grises + marteau de forge géant) */
async function boss_machefer_fergris(a,b,ap){
 const g=makeGroup(),c=centerOf(a,b);
 try{
  const chains=[];
  for(let i=0;i<3;i++){
   const ch=new T.Mesh(geo(new T.TorusGeometry(2.2,.14,8,28)),mkStd('#6e7684','#9aa6b8',.5,.4,.85));
   ch.position.set(c.x,.8+i*.9,c.z);ch.rotation.x=Math.PI/2+(i-1)*.25;g.add(ch);chains.push(ch);
  }
  const ham=new T.Mesh(geo(new T.BoxGeometry(2.4,1.3,1.3)),mkStd('#4a505c','#ff7722',.85,.35,.9));
  ham.position.set(c.x,11,c.z);g.add(ham);
  await B.tw(440,p=>{ham.position.y=11*(1-p*p)+1.2;chains.forEach((ch,i)=>ch.rotation.z=p*(3+i))},B.easeIn);
  B.flash('#ffaa44');B.shake(880);ap();
  impactFlash(g,c,'#ff8822',7,16,520);
  shockRing(g,c,'#b8c4d4',.5,1.2,650);
  burst(c.clone().setY(1.2),'#ffbb55','#7e8899',36,12,5.5);
  await B.tw(480,p=>{ham.position.y=1.2-p*2;chains.forEach(ch=>{ch.scale.setScalar(1+p*1.8);ch.material.transparent=true;ch.material.opacity=1-p})},B.easeOut);
 }finally{clean(g)}
}

/* 18. CAPITAINE SARN — Bordée de Harpons & Boulets */
async function boss_sarn_bordee(a,b,ap){
 const g=makeGroup(),src=posOf(a).setY(2.2),ts=targetsOf(a,b),c=centerOf(a,b);
 try{
  const shots=[];
  for(let i=0;i<6;i++){
   const tgt=ts.length?posOf(ts[i%ts.length]):c.clone();
   const dst=tgt.clone().add(V3((Math.random()-.5)*1.8,0,(Math.random()-.5)*1.8));
   const hp=new T.Mesh(geo(new T.ConeGeometry(.18,2.2,6)),mkStd('#9aa6b8','#ffe088',.8,.3,.85));
   hp.position.copy(src);hp.lookAt(dst);hp.rotateX(Math.PI/2);g.add(hp);
   shots.push({hp,dst,d:i*.07});
  }
  let done=false;
  await B.tw(680,p=>{
   shots.forEach(s=>{
    const q=Math.max(0,Math.min(1,(p-s.d)/.45));
    s.hp.position.lerpVectors(src,s.dst.clone().setY(.9),q);
    if(q>.92&&!s.hit){s.hit=1;burst(s.dst.clone().setY(.9),'#ffbb55','#444444',12,8,4);shockRing(g,s.dst,'#ff9933',.25,.65,360)}
   });
   if(p>.62&&!done){done=true;B.shake(760);B.flash('#ffd488');ap()}
  },B.lin);
  await B.wait(220);
 }finally{clean(g)}
}

/* 19. NIHIL — Page Repliée du Néant (Onde monochrome + 12 aiguilles du vide) */
async function boss_nihil_effacement(a,b,ap){
 const g=makeGroup(),c=centerOf(a,b);
 try{
  const needles=[];
  for(let i=0;i<12;i++){
   const ang=i*Math.PI/6;
   const nd=new T.Mesh(geo(new T.ConeGeometry(.16,2.8,5)),mkMat(i%2?'#ffffff':'#a866ff',{blending:T.AdditiveBlending}));
   nd.userData.p0=V3(c.x+Math.cos(ang)*6.8,2.2+Math.sin(ang*2)*.9,c.z+Math.sin(ang)*6.8);
   nd.position.copy(nd.userData.p0);nd.lookAt(c.clone().setY(1.2));nd.rotateX(Math.PI/2);
   g.add(nd);needles.push(nd);
  }
  await B.tw(480,p=>{needles.forEach(n=>n.position.lerpVectors(n.userData.p0,c.clone().setY(1.2),p*p))},B.easeIn);
  B.flash('#ffffff');B.shake(1020);ap();
  impactFlash(g,c,'#d4b8ff',9,20,660);
  shockRing(g,c,'#ffffff',.6,1.4,760);
  shockRing(g,c,'#8844ff',.3,.9,560);
  burst(c.clone().setY(1.4),'#ffffff','#3a1268',46,14,5);
  await B.tw(420,p=>{needles.forEach(n=>n.material.opacity=1-p)},B.easeOut);
 }finally{clean(g)}
}

/* 20. ORDRE DU VOILE / ÉRÈBE — Sceau du Silence (Pentacle tournoyant + piliers gris) */
async function boss_ordre_voile(a,b,ap){
 const g=makeGroup(),c=centerOf(a,b);
 try{
  const ring=new T.Mesh(geo(new T.RingGeometry(3.4,3.8,5)),mkMat('#b8c2d8',{blending:T.AdditiveBlending,side:T.DoubleSide}));
  ring.rotation.x=-Math.PI/2;ring.position.set(c.x,.12,c.z);g.add(ring);
  const pillars=[];
  for(let i=0;i<5;i++){
   const ang=i*Math.PI*2/5;
   const pl=new T.Mesh(geo(new T.CylinderGeometry(.32,.48,7.5,10,1,true)),mkMat('#94a2be',{blending:T.AdditiveBlending,opacity:0}));
   pl.position.set(c.x+Math.cos(ang)*3.5,3.7,c.z+Math.sin(ang)*3.5);g.add(pl);pillars.push(pl);
  }
  await B.tw(460,p=>{ring.rotation.z=p*3.5;pillars.forEach(pl=>pl.material.opacity=p*.26)},B.easeOut);
  B.flash('#c8d4ea');B.shake(800);ap();
  impactFlash(g,c,'#a6b8e0',7,16,560);
  burst(c.clone().setY(1.4),'#dfe8f8','#5c667a',34,11,5.5);
  await B.tw(500,p=>{ring.rotation.z+=.08;ring.material.opacity=1-p;pillars.forEach(pl=>pl.material.opacity=(1-p)*.26)},B.easeOut);
 }finally{clean(g)}
}

/* ====================== ROUTAGE COMPLET DES BOSS & TITANS ====================== */
const ANIMS={
 titan_gorgefonte_forge,titan_gorgefonte_catapulte,
 titan_ondulame_abyssal,titan_ondulame_vague,
 titan_sylvorne_ramure,titan_sylvorne_foret,
 titan_aurelith_soleil,titan_aurelith_jugement,
 titan_noctherax_devoreur,titan_noctherax_fracture,
 boss_carapax_pince,boss_carapax_barrage,
 boss_vasemere_boue,boss_vasemere_hydre,
 boss_abyssombre_tentacules,boss_abyssombre_encre,
 boss_machefer_fergris,boss_sarn_bordee,boss_nihil_effacement,boss_ordre_voile
};

const ROUTE={
 ti_gorgefonte:{basic:'titan_gorgefonte_catapulte',special:'titan_gorgefonte_catapulte',ult:'titan_gorgefonte_forge'},
 ti_ondulame:  {basic:'titan_ondulame_vague',      special:'titan_ondulame_vague',      ult:'titan_ondulame_abyssal'},
 ti_sylvorne:  {basic:'titan_sylvorne_foret',      special:'titan_sylvorne_foret',      ult:'titan_sylvorne_ramure'},
 ti_aurelith:  {basic:'titan_aurelith_jugement',   special:'titan_aurelith_jugement',   ult:'titan_aurelith_soleil'},
 ti_noctherax: {basic:'titan_noctherax_fracture',  special:'titan_noctherax_fracture',  ult:'titan_noctherax_devoreur'},
 ct_carapax:   {basic:'boss_carapax_barrage',      special:'boss_carapax_barrage',      ult:'boss_carapax_pince'},
 ct_pince:     {basic:'boss_carapax_pince',        special:'boss_carapax_pince',        ult:'boss_carapax_pince'},
 ct_vasemere:  {basic:'boss_vasemere_hydre',       special:'boss_vasemere_hydre',       ult:'boss_vasemere_boue'},
 ct_tete:      {basic:'boss_vasemere_hydre',       special:'boss_vasemere_hydre',       ult:'boss_vasemere_boue'},
 ct_kraken:    {basic:'boss_abyssombre_tentacules',special:'boss_abyssombre_tentacules',ult:'boss_abyssombre_encre'},
 ct_tentacule: {basic:'boss_abyssombre_tentacules',special:'boss_abyssombre_tentacules',ult:'boss_abyssombre_tentacules'},
 machefer:     {basic:'boss_machefer_fergris',     special:'boss_machefer_fergris',     ult:'boss_machefer_fergris'},
 gob_roi:      {basic:'boss_machefer_fergris',     special:'boss_machefer_fergris',     ult:'boss_machefer_fergris'},
 urgak:        {basic:'boss_machefer_fergris',     special:'boss_machefer_fergris',     ult:'boss_machefer_fergris'},
 sarn:         {basic:'boss_sarn_bordee',          special:'boss_sarn_bordee',          ult:'boss_sarn_bordee'},
 maree:        {basic:'titan_ondulame_vague',      special:'boss_abyssombre_tentacules',ult:'titan_ondulame_abyssal'},
 nihil:        {basic:'boss_nihil_effacement',     special:'boss_nihil_effacement',     ult:'boss_nihil_effacement'},
 necro:        {basic:'boss_ordre_voile',          special:'boss_ordre_voile',          ult:'boss_ordre_voile'},
 sorciere:     {basic:'boss_ordre_voile',          special:'boss_ordre_voile',          ult:'boss_ordre_voile'}
};

function hookCine(){
 if(!window.Cine||window.Cine._bossFXHooked)return;
 window.Cine._bossFXHooked=1;
 const origInit=window.Cine.init;
 window.Cine.init=function(ctx){B=ctx;return origInit?origInit.apply(this,arguments):undefined};
 const origPick=window.Cine.pick;
 window.Cine.pick=function(u,k,ab){
  if(u&&u.tpl&&B&&B.V&&u.m){
   const isPureSupport=ab&&(ab.t==='self'||ab.t==='ally'||ab.t==='allAllies')&&!/d[ée]g[âa]ts/i.test(ab.d||'');
   if(!isPureSupport){
    const id=u.tpl.id||'';
    const rt=ROUTE[id];
    if(rt){
     const name=rt[k]||rt.ult||rt.special;
     const fn=ANIMS[name];
     if(fn)return (a,b,ap)=>{if(window.TitansAAA3D&&TitansAAA3D.geste)try{TitansAAA3D.geste(a,name,B)}catch(e){}return fn(a,b,ap)};
    }
   }
  }
  return origPick?origPick.apply(this,arguments):null;
 };
 if(window.Cine.ALL_CINES)Object.assign(window.Cine.ALL_CINES,ANIMS);
}
hookCine();

window.BossFX={
 ANIMS,ROUTE,
 images:k=>k==='ondulame'?[texVague()]:k==='noctherax'?[texNuit(0),texNuit(1)]:[],
 play(name,a,b,ap){const fn=ANIMS[name];return fn?fn(a,b,ap||(()=>{})):Promise.resolve()}
};
})();
