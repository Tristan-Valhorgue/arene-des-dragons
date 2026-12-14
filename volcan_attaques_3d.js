/* Arène des Dragons — 14 Cinématiques d'Attaques 3D Uniques du Chapitre 3 (Les Terres Volcaniques).
   Fichier 100 % autonome (branché juste après cinematiques.js). Sans lui, le jeu garde ses animations d'origine.
   S'accroche proprement à window.Cine (wrap de Cine.init et Cine.pick pour tous les ennemis/boss vc_*)
   (14/12 : B.faceTo reçoit une POSITION, plus une unité — l'unité donnait une rotation NaN et le monstre disparaissait.)
   et expose window.VolcanFX = { ANIMS, ROUTE, play(name, a, b, ap) } pour Claude et les tests. */
(()=>{
'use strict';
if(!window.THREE)return;
const T=THREE;
let B=null;
const V3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

function mkMat(col,opts){
 const m=new T.MeshBasicMaterial(Object.assign({color:col,transparent:true,opacity:1,depthWrite:false},opts||{}));
 m._vfx=1;return m;
}
function mkStd(col,em,emI,rough=.5,metal=.2){
 const m=new T.MeshStandardMaterial({color:col,emissive:em||col,emissiveIntensity:emI||0,roughness:rough,metalness:metal});
 m._vfx=1;return m;
}
function mkSh(fs,u,add=true){
 const m=new T.ShaderMaterial({
  uniforms:u,
  vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 vU;'+fs,
  transparent:true,depthWrite:false,side:T.DoubleSide,
  blending:add?T.AdditiveBlending:T.NormalBlending
 });
 m._vfx=1;return m;
}
function clean(g){
 if(!g)return;
 try{g.traverse(o=>{if(o.geometry&&o.geometry._vfx)o.geometry.dispose();if(o.material&&o.material._vfx)o.material.dispose()});if(B&&B.rm)B.rm(g);else if(g.parent)g.parent.remove(g)}catch(e){}
}
function geo(g){g._vfx=1;return g}
function makeGroup(){return B&&B.grp?B.grp():(function(){const g=new T.Group();if(B&&B.T3&&B.T3.fx)B.T3.fx.add(g);return g})()}
function targetList(a,b){
 if(Array.isArray(b))return b.filter(x=>x&&x.m&&!x.dead);
 return b&&b.m?[b]:(B&&B.foes?B.foes(a):[]);
}
function posOf(u){const p=B&&B.upos?B.upos(u):(u&&u.m?u.m.outer.position:null);return p?p.clone():V3()}
function makeBolt(p0,p1,col,rad=.14,segs=9){
 const g=new T.Group(),mat=mkMat(col,{blending:T.AdditiveBlending});
 let prev=p0.clone();
 for(let i=1;i<=segs;i++){
  const f=i/segs,pt=p0.clone().lerp(p1,f);
  if(i<segs){pt.x+=(Math.random()-.5)*1.4;pt.z+=(Math.random()-.5)*1.4}
  const d=pt.clone().sub(prev),ln=d.length();
  const c=new T.Mesh(geo(new T.CylinderGeometry(rad*.7,rad,ln,5)),mat);
  c.position.copy(prev).lerp(pt,.5);c.quaternion.setFromUnitVectors(V3(0,1,0),d.normalize());
  g.add(c);prev=pt;
 }
 return g;
}

/* ============================================================================
   0. COUCHES PARTICULES & SHADERS AAA (ÉCLATS BALISTIQUES, CRATÈRES GLSL, ONDES, FLASH)
   ============================================================================ */
function addImpactLight(g,pos,col,intensity=6,dur=420){
 const lt=new T.PointLight(col,intensity,18,1.5);
 lt.position.copy(pos).add(V3(0,1.6,0));g.add(lt);
 B.tw(dur,p=>{lt.intensity=intensity*(1-p)*(1-p)});
 return lt;
}

function addScorchCrater(g,pos,colHex,rad=2.6,dur=680){
 const c=new T.Color(colHex);
 const mat=mkSh(`
  uniform float uT;uniform vec3 uC;
  void main(){
   vec2 p=vU*2.0-1.0;float r=length(p);if(r>1.0)discard;
   float a=atan(p.y,p.x);
   float cr=abs(sin(a*7.0+r*6.0)*cos(a*4.0-r*9.0));
   float glow=smoothstep(0.18,0.0,cr)*(1.0-r*0.75)+exp(-r*r*5.0)*0.85;
   vec3 col=mix(uC,vec3(1.0,0.94,0.72),clamp(glow*(1.0-uT*0.7),0.0,1.0));
   float al=clamp(glow*(1.0-r*r),0.0,1.0)*(1.0-uT*0.92);
   gl_FragColor=vec4(col,al);
  }`,{uT:{value:0},uC:{value:c}});
 const m=new T.Mesh(geo(new T.PlaneGeometry(rad*2,rad*2)),mat);
 m.rotation.x=-Math.PI/2;m.position.set(pos.x,.065,pos.z);g.add(m);
 B.tw(dur,p=>{mat.uniforms.uT.value=p});
 return m;
}

function addShockwave(g,pos,colHex,rMax=4.2,dur=420){
 const m1=new T.Mesh(geo(new T.RingGeometry(.55,.88,32)),mkMat(colHex,{opacity:.9,blending:T.AdditiveBlending}));
 const m2=new T.Mesh(geo(new T.RingGeometry(.85,1.0,32)),mkMat('#fff0c0',{opacity:.65,blending:T.AdditiveBlending}));
 m1.rotation.x=m2.rotation.x=-Math.PI/2;
 m1.position.set(pos.x,.12,pos.z);m2.position.set(pos.x,.16,pos.z);
 g.add(m1,m2);
 B.tw(dur,p=>{
  const e=B.easeOut(p);
  m1.scale.setScalar(.3+e*rMax);m1.material.opacity=(1-p)*.9;
  m2.scale.setScalar(.2+e*rMax*1.25);m2.material.opacity=(1-p)*.65;
 });
}

function addEmberBurst(g,pos,colHex,count=22,speed=1.0,dur=520){
 const items=[];
 const mHot=mkMat('#fff0a8',{blending:T.AdditiveBlending});
 const mCol=mkMat(colHex,{blending:T.AdditiveBlending});
 for(let i=0;i<count;i++){
  const s=new T.Mesh(geo(new T.OctahedronGeometry(.08+Math.random()*.09,0)),i%3===0?mHot:mCol);
  const a=Math.random()*Math.PI*2,sp=(.08+Math.random()*.18)*speed;
  const vel=V3(Math.cos(a)*sp,(.12+Math.random()*.22)*speed,Math.sin(a)*sp);
  s.position.copy(pos).add(V3((Math.random()-.5)*.4,.5+Math.random()*.5,(Math.random()-.5)*.4));
  g.add(s);items.push({s,vel});
 }
 B.tw(dur,p=>{
  for(const o of items){
   o.s.position.add(o.vel);o.vel.y-=.011;
   if(o.s.position.y<.08){o.s.position.y=.08;o.vel.y*=-.35;o.vel.x*=.75;o.vel.z*=.75}
   o.s.rotation.x+=.25;o.s.rotation.y+=.2;o.s.scale.setScalar(Math.max(.01,1-p*.88));
  }
 });
}

function addImpactFX(g,pos,colHex,opts){
 const o=opts||{};
 addImpactLight(g,pos,colHex,o.light||6.5,o.dur||450);
 addScorchCrater(g,pos,colHex,o.crater||2.8,o.cdur||680);
 addShockwave(g,pos,colHex,o.wave||4.0,o.dur||420);
 addEmberBurst(g,pos,colHex,o.embers||24,o.speed||1.0,o.edur||540);
}

/* ============================================================================
   1. LES 8 ATTAQUES UNIQUES DES MOBS VOLCANIQUES
   ============================================================================ */

// 1) Salamandre de Braise — Dard de Braise (bond en vrille enflammée + spirale de braises)
async function dardDeBraise(a,b,ap){
 const t=targetList(a,b)[0];if(!t||!B)return ap&&ap();
 const p0=posOf(a),p1=posOf(t),g=makeGroup();
 B.faceTo(a,posOf(t));
 const ringM=mkMat('#ff6a18',{blending:T.AdditiveBlending});
 const rings=[];
 for(let i=0;i<6;i++){
  const r=new T.Mesh(geo(new T.TorusGeometry(.55+i*.12,.06,6,18)),ringM);
  r.position.copy(p0).lerp(p1,i/5).add(V3(0,.8+Math.sin(i/5*Math.PI)*1.5,0));
  r.lookAt(p1.clone().add(V3(0,1,0)));r.scale.setScalar(.01);g.add(r);rings.push(r);
 }
 await B.tw(380,p=>{
  const ep=B.easeOut(p);
  a.m.outer.position.copy(p0).lerp(p1,ep);
  a.m.outer.position.y=Math.sin(p*Math.PI)*2.4;
  a.m.inner.rotation.z=p*Math.PI*2;
  rings.forEach((r,i)=>{const f=Math.max(0,Math.min(1,(p-i*.1)*3));r.scale.setScalar(f*(1.2-p*.4))});
 });
 B.shake(320);B.flash('#ff6a1844');addImpactFX(g,p1,'#ff6a18',{crater:2.6,wave:3.6,embers:26});if(ap)ap();
 const burst=new T.Mesh(geo(new T.SphereGeometry(1,16,12)),mkMat('#ff9428',{opacity:.85,blending:T.AdditiveBlending}));
 burst.position.copy(p1).add(V3(0,.8,0));g.add(burst);
 if(B.pfx)B.pfx(p1.clone().add(V3(0,.9,0)),'#ff7a20',22,4.5);
 await B.tw(320,p=>{
  burst.scale.setScalar(.6+p*2.6);burst.material.opacity=(1-p)*.85;
  a.m.outer.position.copy(p1).lerp(p0,B.easeOut(p));a.m.outer.position.y=Math.sin(p*Math.PI)*1.1;a.m.inner.rotation.z=0;
 });
 a.m.outer.position.copy(a.m.home||p0);a.m.outer.position.y=0;a.m.inner.rotation.z=0;clean(g);
}

// 2) Golem d'Orgues Basaltiques — Orgues Sismiques (7 colonnes hexagonales surgissant en vague)
async function orguesSismiques(a,b,ap){
 const t=targetList(a,b)[0];if(!t||!B)return ap&&ap();
 const p0=posOf(a),p1=posOf(t),g=makeGroup();
 B.faceTo(a,posOf(t));
 const colMat=mkStd('#222026','#ff4810',.45,.82,.12);
 const lavaMat=mkMat('#ff5412',{blending:T.AdditiveBlending});
 const cols=[];
 for(let i=0;i<7;i++){
  const f=(i+1)/7,pos=p0.clone().lerp(p1,f);
  pos.x+=(i%2?1:-1)*(.35*(1-f*.5));pos.z+=(i%3-1)*.25;
  const h=1.4+f*2.2;
  const c=new T.Mesh(geo(new T.CylinderGeometry(.32,.44,h,6)),colMat);
  c.position.set(pos.x,-h,pos.z);g.add(c);cols.push({c,h,f,x:pos.x,z:pos.z});
 }
 const crack=new T.Mesh(geo(new T.RingGeometry(.4,2.4,24)),lavaMat);
 crack.rotation.x=-Math.PI/2;crack.position.set(p1.x,.06,p1.z);crack.scale.setScalar(.01);g.add(crack);
 B.hopU(a,1.2,240);
 await B.wait(180);
 B.shake(460);
 await B.tw(440,p=>{
  cols.forEach(o=>{
   const k=Math.max(0,Math.min(1,(p-o.f*.45)*2.8));
   o.c.position.y=-o.h*.5+B.easeOut(k)*o.h;
  });
  crack.scale.setScalar(B.easeOut(p)*1.2);
 });
 if(ap)ap();B.flash('#ff5a1433');addImpactFX(g,p1,'#ff5412',{crater:3.4,wave:4.6,embers:30,speed:1.15});
 if(B.pfx)B.pfx(p1.clone().add(V3(0,1.2,0)),'#ff6a18',24,5);
 await B.tw(360,p=>{
  cols.forEach(o=>o.c.position.y-=p*.09);
  crack.material.opacity=1-p;
 });
 clean(g);
}

// 3) Esprit de Soufre — Geyser de Soufre (3 colonnes acides jaune-vert + nuage toxique)
async function geyserDeSoufre(a,b,ap){
 const ts=targetList(a,b);if(!ts.length||!B)return ap&&ap();
 const c=posOf(ts[0]),g=makeGroup();
 const sMat=mkMat('#c8f028',{opacity:.78,blending:T.AdditiveBlending});
 const cols=[];
 for(let i=0;i<3;i++){
  const ang=i*Math.PI*2/3,px=c.x+Math.cos(ang)*1.3,pz=c.z+Math.sin(ang)*1.3;
  const m=new T.Mesh(geo(new T.CylinderGeometry(.25,.72,4.8,10,1,true)),sMat);
  m.position.set(px,2.4,pz);m.scale.set(1,.01,1);g.add(m);cols.push(m);
 }
 const pool=new T.Mesh(geo(new T.CircleGeometry(2.6,24)),mkMat('#a8e018',{opacity:.55,blending:T.AdditiveBlending}));
 pool.rotation.x=-Math.PI/2;pool.position.set(c.x,.07,c.z);g.add(pool);
 await B.tw(420,p=>{
  const e=B.easeOut(p);
  cols.forEach((m,i)=>{m.scale.set(1+Math.sin(p*9+i)*.15,e,1+Math.sin(p*9+i)*.15);m.rotation.y=p*5});
  pool.scale.setScalar(.2+e*.9);
 });
 B.shake(300);B.flash('#c8f02833');addImpactFX(g,c,'#c8f028',{crater:3.2,wave:4.2,embers:24});if(ap)ap();
 if(B.smoke)B.smoke(c.clone().add(V3(0,1.2,0)),'#b8e820',14);
 await B.tw(380,p=>{cols.forEach(m=>m.material.opacity=(1-p)*.78);pool.material.opacity=(1-p)*.55});
 clean(g);
}

// 4) Forgeron des Cendres — Coup d'Enclume (marteau géant incandescent + gerbe d'étincelles)
async function coupDEnclume(a,b,ap){
 const t=targetList(a,b)[0];if(!t||!B)return ap&&ap();
 const p1=posOf(t),g=makeGroup();
 B.faceTo(a,posOf(t));
 const piv=new T.Group();piv.position.set(p1.x,3.2,p1.z);g.add(piv);
 const handle=new T.Mesh(geo(new T.CylinderGeometry(.12,.14,3.4,8)),mkStd('#4a3220','#ff6a18',.3));
 handle.position.y=-1.4;piv.add(handle);
 const head=new T.Mesh(geo(new T.BoxGeometry(1.9,1.0,1.1)),mkStd('#6a4424','#ff8424',1.4,.25,.85));
 head.position.y=-2.9;piv.add(head);
 piv.rotation.z=-1.6;
 await B.tw(320,p=>{piv.rotation.z=-1.6+B.easeIn(p)*1.65});
 B.shake(520);B.flash('#ff9a2a55');addImpactFX(g,p1,'#ff9a28',{light:8,crater:3.2,wave:4.8,embers:34,speed:1.25});if(ap)ap();
 const wave=new T.Mesh(geo(new T.TorusGeometry(1,.14,8,28)),mkMat('#ffaa30',{blending:T.AdditiveBlending}));
 wave.rotation.x=Math.PI/2;wave.position.set(p1.x,.25,p1.z);g.add(wave);
 if(B.pfx)B.pfx(p1.clone().add(V3(0,.6,0)),'#ffc040',28,6.5);
 await B.tw(380,p=>{wave.scale.setScalar(.5+p*3.8);wave.material.opacity=1-p;piv.position.y+=p*.06;head.material.emissiveIntensity=(1-p)*1.4});
 clean(g);
}

// 5) Scarabée de Magma — Déflagration de Scorie (charge en boule de magma + 14 éclats radiaux)
async function deflagrationScorie(a,b,ap){
 const t=targetList(a,b)[0];if(!t||!B)return ap&&ap();
 const p0=posOf(a),p1=posOf(t),g=makeGroup();
 const orb=new T.Mesh(geo(new T.IcosahedronGeometry(.95,1)),mkStd('#2a120a','#ff5a14',2.2,.3,.2));
 orb.position.copy(p0).add(V3(0,.9,0));g.add(orb);
 await B.tw(360,p=>{
  orb.position.copy(p0).lerp(p1,B.easeIn(p)).add(V3(0,.9,0));
  orb.rotation.x=p*12;orb.scale.setScalar(1+p*.45);
 });
 orb.visible=false;B.shake(500);B.flash('#ff481055');addImpactFX(g,p1,'#ff4810',{light:8.5,crater:3.6,wave:5.0,embers:36,speed:1.3});if(ap)ap();
 const shards=[];
 for(let i=0;i<14;i++){
  const s=new T.Mesh(geo(new T.ConeGeometry(.22,.9,5)),mkStd('#1e1210','#ff6814',2.4));
  const ang=i*Math.PI*2/14,dir=V3(Math.cos(ang),0.55+Math.random()*.7,Math.sin(ang)).normalize();
  s.position.copy(p1).add(V3(0,.8,0));s.quaternion.setFromUnitVectors(V3(0,1,0),dir);
  g.add(s);shards.push({s,dir});
 }
 await B.tw(440,p=>{
  shards.forEach(o=>{o.s.position.addScaledVector(o.dir,.14);o.s.position.y-=p*.08;o.s.scale.setScalar(1-p*.85)});
 });
 clean(g);
}

// 6) Wyverne de Scorie — Piqué de Cendres (envol + piqué supersonique + cyclone de cendres)
async function piqueDeCendres(a,b,ap){
 const t=targetList(a,b)[0];if(!t||!B)return ap&&ap();
 const p0=posOf(a),p1=posOf(t),g=makeGroup();
 const sky=p0.clone().add(V3(0,6.5,0));
 await B.tw(320,p=>{a.m.outer.position.copy(p0).lerp(sky,B.easeOut(p));a.m.outer.rotation.y+=.12});
 const cone=new T.Mesh(geo(new T.ConeGeometry(1.4,4.2,12,1,true)),mkMat('#ff6a22',{opacity:.65,blending:T.AdditiveBlending}));
 cone.rotation.x=Math.PI;g.add(cone);
 await B.tw(240,p=>{
  a.m.outer.position.copy(sky).lerp(p1,B.easeIn(p));
  cone.position.copy(a.m.outer.position).add(V3(0,1.2,0));
 });
 B.shake(450);B.flash('#ff782844');addImpactFX(g,p1,'#ff7828',{crater:3.2,wave:4.5,embers:28,speed:1.2});if(ap)ap();
 const cyc=new T.Mesh(geo(new T.CylinderGeometry(2.8,.8,3.6,16,1,true)),mkMat('#5a4640',{opacity:.72}));
 cyc.position.copy(p1).add(V3(0,1.8,0));g.add(cyc);
 if(B.smoke)B.smoke(p1.clone().add(V3(0,1,0)),'#3a2e2c',16);
 await B.tw(420,p=>{
  cyc.rotation.y=p*9;cyc.scale.setScalar(1+p*.6);cyc.material.opacity=(1-p)*.72;cone.material.opacity=(1-p)*.65;
  a.m.outer.position.copy(p1).lerp(p0,B.easeOut(p));a.m.outer.position.y=Math.sin(p*Math.PI)*2;
 });
 a.m.outer.position.copy(a.m.home||p0);a.m.outer.position.y=0;a.m.inner.rotation.z=0;clean(g);
}

// 7) Molosse d'Obsidienne — Crocs d'Obsidienne (3 sauts-ombres rouges + double entaille croisée)
async function crocsDObsidienne(a,b,ap){
 const t=targetList(a,b)[0];if(!t||!B)return ap&&ap();
 const p0=posOf(a),p1=posOf(t),g=makeGroup();
 const slM=mkMat('#ff2238',{blending:T.AdditiveBlending});
 const s1=new T.Mesh(geo(new T.RingGeometry(1.1,1.65,24,1,0,Math.PI*1.1)),slM);
 const s2=s1.clone();
 s1.position.copy(p1).add(V3(0,1.2,0));s1.rotation.set(0.2,0,0.7);s1.scale.setScalar(.01);
 s2.position.copy(p1).add(V3(0,1.2,0));s2.rotation.set(-0.2,0,-0.7);s2.scale.setScalar(.01);
 g.add(s1,s2);
 // 3 apparitions-ombres rapides autour de la cible
 for(let k=0;k<3;k++){
  const ang=k*2.1;a.m.outer.position.set(p1.x+Math.cos(ang)*2.6,0,p1.z+Math.sin(ang)*2.6);B.faceTo(a,posOf(t));
  await B.wait(90);
 }
 B.shake(380);B.flash('#ff223844');addImpactFX(g,p1,'#ff2238',{crater:2.6,wave:3.8,embers:26,speed:1.15});if(ap)ap();
 await B.tw(340,p=>{
  const sc=.4+B.easeOut(p)*1.8;s1.scale.setScalar(sc);s2.scale.setScalar(sc);
  s1.rotation.z+=.18;s2.rotation.z-=.18;slM.opacity=1-p;
 });
 a.m.outer.position.copy(a.m.home||p0);a.m.outer.position.y=0;a.m.inner.rotation.z=0;clean(g);
}

// 8) Gardien du Creuset — Vague de Fournaise (cône de flammes blanches-or + 3 chaînes ardentes)
async function vagueDeFournaise(a,b,ap){
 const ts=targetList(a,b);if(!ts.length||!B)return ap&&ap();
 const p0=posOf(a).add(V3(0,1.3,0)),p1=posOf(ts[0]).add(V3(0,1.1,0)),g=makeGroup();
 B.faceTo(a,posOf(ts[0]));
 const dir=p1.clone().sub(p0),len=dir.length();
 const cone=new T.Mesh(geo(new T.ConeGeometry(2.2,len,16,1,true)),mkMat('#ff9828',{opacity:.72,blending:T.AdditiveBlending}));
 cone.position.copy(p0).lerp(p1,.5);cone.quaternion.setFromUnitVectors(V3(0,-1,0),dir.clone().normalize());
 cone.scale.set(.1,1,.1);g.add(cone);
 const bolts=[makeBolt(p0,p1,'#ffd060',.08,7),makeBolt(p0,p1.clone().add(V3(0,.8,1.2)),'#ff7020',.07,7),makeBolt(p0,p1.clone().add(V3(0,-.4,-1.2)),'#ff7020',.07,7)];
 bolts.forEach(x=>g.add(x));
 await B.tw(420,p=>{const e=B.easeOut(p);cone.scale.set(e,1,e);cone.rotation.y=p*8});
 B.shake(400);B.flash('#ff982844');addImpactFX(g,p1,'#ff9828',{crater:3.4,wave:4.6,embers:30,speed:1.2});if(ap)ap();
 await B.tw(320,p=>{cone.material.opacity=(1-p)*.72;bolts.forEach(x=>x.scale.setScalar(1-p*.6))});
 clean(g);
}

/* ============================================================================
   2. LES 6 ATTAQUES GRAND SPECTACLE DES 3 GROS BOSS (DONT LE MAXI-BOSS CATACLYSME)
   ============================================================================ */

// 9) BOSS #1 VULCANOR — Marteau de la Caldeira (marteau titanesque + faille de lave GLSL sur l'arène)
async function marteauDeLaCaldeira(a,b,ap){
 const ts=targetList(a,b);if(!ts.length||!B)return ap&&ap();
 const c=posOf(ts[0]),g=makeGroup();
 const piv=new T.Group();piv.position.set(c.x,5.2,c.z);g.add(piv);
 const shaft=new T.Mesh(geo(new T.CylinderGeometry(.24,.28,5.6,8)),mkStd('#242026','#ff5a14',.6));
 shaft.position.y=-2.2;piv.add(shaft);
 const head=new T.Mesh(geo(new T.BoxGeometry(3.6,1.9,2.1)),mkStd('#18161a','#ff6a18',2.2,.25,.6));
 head.position.y=-4.8;piv.add(head);
 piv.rotation.z=-1.55;
 await B.tw(480,p=>{piv.rotation.z=-1.55+B.easeIn(p)*1.62});
 B.shake(850);B.flash('#ff5a1477');addImpactFX(g,c,'#ff5a14',{light:11,crater:5.2,wave:7.2,embers:42,speed:1.45,dur:620});if(ap)ap();
 const riftMat=mkSh(`
  uniform float uT;
  void main(){
   float d=abs(vU.y-0.5)*2.0+sin(vU.x*16.0)*0.08;
   float core=exp(-pow(d/0.14,2.0));
   vec3 col=mix(vec3(1.0,0.28,0.04),vec3(1.0,0.92,0.55),core);
   gl_FragColor=vec4(col,core*(1.0-uT*0.85));
  }`,{uT:{value:0}});
 const rift=new T.Mesh(geo(new T.PlaneGeometry(16,4.5)),riftMat);
 rift.rotation.x=-Math.PI/2;rift.position.set(c.x,.08,c.z);g.add(rift);
 if(B.pfx)B.pfx(c.clone().add(V3(0,1,0)),'#ff6a18',38,8);
 await B.tw(680,p=>{riftMat.uniforms.uT.value=p;piv.position.y+=p*.05});
 clean(g);
}

// 10) BOSS #1 VULCANOR — Éruption des Piliers de Soufre (2 piliers + faisceaux + nova toxique-magma)
async function eruptionPiliersSoufre(a,b,ap){
 const ts=targetList(a,b);if(!ts.length||!B)return ap&&ap();
 const p0=posOf(a),c=posOf(ts[0]),g=makeGroup();
 const pMat=mkStd('#1c1c20','#b8e820',1.4);
 const pils=[];
 for(const s of [-1,1]){
  const m=new T.Mesh(geo(new T.CylinderGeometry(.55,.8,4.6,6)),pMat);
  m.position.set(p0.x+s*3.2,-2.3,p0.z-1.5);g.add(m);pils.push(m);
 }
 await B.tw(380,p=>{pils.forEach(m=>m.position.y=-2.3+B.easeOut(p)*4.6)});
 const b1=makeBolt(pils[0].position.clone().add(V3(0,2,0)),p0.clone().add(V3(0,2,0)),'#c8f828',.16,7);
 const b2=makeBolt(pils[1].position.clone().add(V3(0,2,0)),p0.clone().add(V3(0,2,0)),'#c8f828',.16,7);
 g.add(b1,b2);
 await B.wait(220);
 B.shake(700);B.flash('#c8f82855');addImpactFX(g,c,'#c8f828',{light:10,crater:4.8,wave:6.8,embers:38,speed:1.35,dur:580});if(ap)ap();
 const nova=new T.Mesh(geo(new T.SphereGeometry(1,20,14)),mkMat('#c8f028',{opacity:.75,blending:T.AdditiveBlending}));
 nova.position.copy(c).add(V3(0,1,0));g.add(nova);
 await B.tw(540,p=>{nova.scale.setScalar(.8+p*6.5);nova.material.opacity=(1-p)*.75;pils.forEach(m=>m.position.y-=p*.14)});
 clean(g);
}

// 11) BOSS #2 IGNIFERRA — Pluie de Métal Fondu (3 creusets célestes + déluge d'airain incandescent)
async function pluieDeMetalFondu(a,b,ap){
 const ts=targetList(a,b);if(!ts.length||!B)return ap&&ap();
 const c=posOf(ts[0]),g=makeGroup();
 const drops=[];
 for(let i=0;i<22;i++){
  const d=new T.Mesh(geo(new T.SphereGeometry(.28+Math.random()*.22,10,8)),mkStd('#ffaa28','#ff7010',2.8));
  d.scale.set(.7,1.9,.7);
  d.position.set(c.x+(Math.random()-.5)*9,7+Math.random()*5,c.z+(Math.random()-.5)*6);
  g.add(d);drops.push(d);
 }
 await B.tw(520,p=>{drops.forEach(d=>{d.position.y-=.26;if(d.position.y<.2)d.scale.set(1.8,.2,1.8)})});
 B.shake(680);B.flash('#ff9a2055');addImpactFX(g,c,'#ff9a20',{light:10,crater:5.0,wave:6.5,embers:40,speed:1.35,dur:580});if(ap)ap();
 const pool=new T.Mesh(geo(new T.CircleGeometry(5.5,32)),mkMat('#ff8418',{opacity:.7,blending:T.AdditiveBlending}));
 pool.rotation.x=-Math.PI/2;pool.position.set(c.x,.07,c.z);g.add(pool);
 await B.tw(520,p=>{pool.scale.setScalar(.6+p*.7);pool.material.opacity=(1-p)*.7;drops.forEach(d=>d.material.emissiveIntensity=(1-p)*2.8)});
 clean(g);
}

// 12) BOSS #2 IGNIFERRA — Chaînes de la Forge (5 chaînes chauffées à blanc surgissant + détonation)
async function chainesDeLaForge(a,b,ap){
 const ts=targetList(a,b);if(!ts.length||!B)return ap&&ap();
 const g=makeGroup(),chains=[];
 ts.slice(0,5).forEach(u=>{
  const p=posOf(u);
  const ch=new T.Group();ch.position.set(p.x,0,p.z);
  for(let k=0;k<5;k++){
   const lk=new T.Mesh(geo(new T.TorusGeometry(.75,.11,6,18)),mkStd('#ff7818','#ff9428',2.4));
   lk.position.y=.4+k*.42;lk.rotation.set(Math.PI/2+(k%2?0.25:-0.25),0,k*.5);ch.add(lk);
  }
  ch.scale.setScalar(.01);g.add(ch);chains.push(ch);
 });
 await B.tw(420,p=>{chains.forEach(ch=>{ch.scale.setScalar(B.easeOut(p));ch.rotation.y=p*4})});
 B.shake(640);B.flash('#ff781866');ts.slice(0,3).forEach(u=>addImpactFX(g,posOf(u),'#ff7818',{light:6,crater:2.4,wave:3.2,embers:16}));if(ap)ap();
 await B.tw(420,p=>{chains.forEach(ch=>{ch.scale.setScalar(1+p*1.6);ch.position.y+=p*.06})});
 clean(g);
}

// 13) MAXI-BOSS CATACLYSME — Foudre Volcanique Primordiale (panache + 5 éclairs pourpre-or)
async function foudreVolcanique(a,b,ap){
 const ts=targetList(a,b);if(!ts.length||!B)return ap&&ap();
 const c=posOf(ts[0]),g=makeGroup();
 const cloud=new T.Mesh(geo(new T.SphereGeometry(4.5,18,12)),mkMat('#2a0c18',{opacity:.82}));
 cloud.scale.set(1.6,.45,1.4);cloud.position.set(c.x,8.2,c.z);g.add(cloud);
 await B.tw(320,p=>{cloud.scale.set(1.6*B.easeOut(p),.45,1.4*B.easeOut(p))});
 const bolts=[];
 ts.slice(0,5).forEach(u=>{
  const p=posOf(u);
  const bt=makeBolt(V3(p.x+(Math.random()-.5)*2,8.2,p.z+(Math.random()-.5)*2),p.clone().add(V3(0,.4,0)),'#ff60d8',.22,10);
  g.add(bt);bolts.push(bt);
  const bt2=makeBolt(V3(p.x,8.2,p.z),p.clone().add(V3(0,.4,0)),'#ffe066',.10,10);
  g.add(bt2);bolts.push(bt2);
 });
 B.shake(820);B.flash('#ff60d866');addImpactFX(g,c,'#ff60d8',{light:12,crater:5.4,wave:7.5,embers:42,speed:1.45,dur:600});if(ap)ap();
 await B.tw(500,p=>{cloud.material.opacity=(1-p)*.82;bolts.forEach(x=>x.scale.setScalar(1-p*.5))});
 clean(g);
}

// 14) MAXI-BOSS CATACLYSME — APOCALYPSE DE LA CALDEIRA (Ultime Phase 3 : Soleil de magma + 3 anneaux runiques + météores)
async function apocalypseDeLaCaldeira(a,b,ap){
 const ts=targetList(a,b);if(!ts.length||!B)return ap&&ap();
 const p0=posOf(a),c=posOf(ts[0]),g=makeGroup();
 // Envol titanesque + soleil de magma blanc-or + 3 anneaux runiques tournoyants
 const sun=new T.Mesh(geo(new T.SphereGeometry(1.8,24,18)),mkMat('#fff0a8',{blending:T.AdditiveBlending}));
 sun.position.set(p0.x,7.2,p0.z);sun.scale.setScalar(.05);g.add(sun);
 const rings=[];
 for(let i=0;i<3;i++){
  const r=new T.Mesh(geo(new T.TorusGeometry(2.6+i*.85,.10,8,36)),mkMat(i%2?'#ff5a14':'#ffd24a',{blending:T.AdditiveBlending}));
  r.position.copy(sun.position);g.add(r);rings.push(r);
 }
 await B.tw(620,p=>{
  const e=B.easeOut(p);
  a.m.outer.position.y=e*3.8;
  sun.scale.setScalar(.05+e*1.35);
  rings.forEach((r,i)=>{r.rotation.x=p*(3+i);r.rotation.y=p*(4-i)});
 });
 // Pluie orbitale de 8 météores d'obsidienne embrasés + embrasement total de l'arène
 const mets=[];
 for(let i=0;i<8;i++){
  const m=new T.Mesh(geo(new T.DodecahedronGeometry(.75,0)),mkStd('#160a0c','#ff5810',3.0));
  const dest=V3(c.x+(Math.random()-.5)*10,0.4,c.z+(Math.random()-.5)*7);
  const src=sun.position.clone().add(V3((Math.random()-.5)*4,2,(Math.random()-.5)*4));
  m.position.copy(src);g.add(m);mets.push({m,src,dest});
 }
 await B.tw(440,p=>{
  const e=B.easeIn(p);
  mets.forEach(o=>{o.m.position.copy(o.src).lerp(o.dest,e);o.m.rotation.x+=.25;o.m.rotation.z+=.2});
 });
 B.shake(1100);B.flash('#ff7020aa');addImpactFX(g,c,'#ff7020',{light:14,crater:6.8,wave:9.5,embers:54,speed:1.65,dur:760,cdur:950});if(ap)ap();
 const dome=new T.Mesh(geo(new T.SphereGeometry(1,24,16)),mkMat('#ff5410',{opacity:.72,blending:T.AdditiveBlending}));
 dome.position.set(c.x,.5,c.z);g.add(dome);
 if(B.pfx)B.pfx(c.clone().add(V3(0,1.5,0)),'#ffaa30',48,10);
 await B.tw(720,p=>{
  dome.scale.setScalar(1+p*11);dome.material.opacity=(1-p)*.72;
  sun.scale.setScalar(1.4*(1-p));rings.forEach(r=>r.scale.setScalar(1+p*2));
  a.m.outer.position.y=(1-B.easeOut(p))*3.8;
 });
 a.m.outer.position.y=0;clean(g);
}

/* ============================================================================
   3. ROUTAGE AUTOMATIQUE PAR ID D'ENNEMI / BOSS VOLCANIQUE + HOOK SUR CINE
   ============================================================================ */
const ANIMS={
 dardDeBraise,orguesSismiques,geyserDeSoufre,coupDEnclume,
 deflagrationScorie,piqueDeCendres,crocsDObsidienne,vagueDeFournaise,
 marteauDeLaCaldeira,eruptionPiliersSoufre,
 pluieDeMetalFondu,chainesDeLaForge,
 foudreVolcanique,apocalypseDeLaCaldeira
};
const ROUTE={
 vc_salamandre:        {basic:'dardDeBraise',      special:'dardDeBraise',         ult:'dardDeBraise'},
 vc_golem_basalte:     {basic:'orguesSismiques',   special:'orguesSismiques',      ult:'orguesSismiques'},
 vc_elem_soufre:       {basic:'geyserDeSoufre',    special:'geyserDeSoufre',       ult:'geyserDeSoufre'},
 vc_forgeron_cendre:   {basic:'coupDEnclume',      special:'coupDEnclume',         ult:'coupDEnclume'},
 vc_scarabee_magma:    {basic:'deflagrationScorie',special:'deflagrationScorie',   ult:'deflagrationScorie'},
 vc_wyverne_scorie:    {basic:'piqueDeCendres',    special:'piqueDeCendres',       ult:'piqueDeCendres'},
 vc_molosse_obsidienne:{basic:'crocsDObsidienne',  special:'crocsDObsidienne',     ult:'crocsDObsidienne'},
 vc_gardien_creuset:   {basic:'vagueDeFournaise',  special:'vagueDeFournaise',     ult:'vagueDeFournaise'},
 vc_vulcanor:          {basic:'marteauDeLaCaldeira',special:'eruptionPiliersSoufre',ult:'marteauDeLaCaldeira'},
 vc_pilier_soufre:     {basic:'geyserDeSoufre',    special:'eruptionPiliersSoufre',ult:'eruptionPiliersSoufre'},
 vc_igniferra:         {basic:'chainesDeLaForge',  special:'pluieDeMetalFondu',    ult:'pluieDeMetalFondu'},
 vc_creuset:           {basic:'vagueDeFournaise',  special:'pluieDeMetalFondu',    ult:'pluieDeMetalFondu'},
 vc_cataclysme:        {basic:'foudreVolcanique',  special:'foudreVolcanique',     ult:'apocalypseDeLaCaldeira'},
 vc_geyser_eruptif:    {basic:'geyserDeSoufre',    special:'foudreVolcanique',     ult:'foudreVolcanique'},
 vc_aile_magma:        {basic:'piqueDeCendres',    special:'foudreVolcanique',     ult:'apocalypseDeLaCaldeira'}
};

if(window.Cine){
 const i0=Cine.init,p0=Cine.pick;
 Cine.init=function(ctx){B=ctx;return i0.apply(this,arguments)};
 Cine.pick=function(u,slot,ab){
  const id=u&&u.tpl&&u.tpl.id;
  if(id&&ROUTE[id]){
   const fn=ANIMS[ROUTE[id][slot||'special']||ROUTE[id].special];
   if(fn)return(a,b,ap)=>fn(a,b,ap);
  }
  return p0.apply(this,arguments);
 };
 Object.assign(Cine.ALL_CINES||{},ANIMS);
}

window.VolcanFX={
 ANIMS,ROUTE,
 play(name,a,b,ap){const fn=ANIMS[name];return fn?fn(a,b,ap):Promise.resolve()}
};
})();
