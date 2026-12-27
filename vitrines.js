/* One shared WebGL surface for visible dragon portraits. No connection to combat state. */
(()=>{
'use strict';
if(!window.IntersectionObserver||!window.ResizeObserver)return;
const cards=new Map(),visible=new Set(),motion=matchMedia('(prefers-reduced-motion: reduce)');
let engine,toile,raf=0,last=0,menage=0;
/* GARDE : dragons gardés prêts (redessiner l'écran ou revenir sur ses pas ne recharge rien) ; REPIT : tout est libéré ce temps après avoir quitté l'écran (ms) ;
   PAS : temps entre deux dessins (ms) ; un appareil à la peine, ou réglé en graphismes bas, passe au suivant, et l'image qui flotte et l'anneau qui tourne s'arrêtent */
const GARDE=matchMedia('(pointer:coarse)').matches?6:10,REPIT=8000,PAS=[40,64,98];
let palier=0,tic=0,somme=0,nb=0,cout=0,peine=0,fois=0;
const vs=`#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in vec2 weights;
uniform vec4 view; // yaw, aspect, height, mirror
uniform vec3 pose; // time, horizontal focus, vertical focus
out vec2 tex;
out vec3 N;
void main(){
 float a=view.x,c=cos(a),s=sin(a),side=view.w;
 mat3 turn=mat3(c,0.,-s, 0.,1.,0., s,0.,c);
 vec3 p=point/view.z;
 float breath=sin(pose.x*1.72);
 p.y+=.012*breath*smoothstep(.15,.83,p.y)+.018*weights.y*sin(pose.x*1.72-.45);
 p.y+=weights.x*p.x*.093*sin(pose.x*1.44-p.x*1.8);
 p.x=p.x*side+.012*weights.y*sin(pose.x*.97);
 vec3 xyz=turn*p;
 xyz.xy-=pose.yz;
 float zoom=1./(1.-.19*xyz.z);
 gl_Position=vec4(xyz.x*2.85*zoom/view.y,xyz.y*2.85*zoom,-xyz.z*.38,1.);
 tex=uv; N=turn*(normal*vec3(side,1.,1.));
}`;
const fs=`#version 300 es
precision highp float;
in vec2 tex;
in vec3 N;
uniform sampler2D skin;
uniform sampler2D fire;
uniform vec3 tint;
out vec4 frag;
void main(){
 vec3 n=normalize(N),albedo=texture(skin,tex).rgb;
 float k=max(0.,dot(n,normalize(vec3(-.5,.75,.66))));
 float rim=pow(1.-abs(n.z),2.7);
 float spec=pow(max(0.,dot(n,normalize(vec3(-.34,.4,1.)))),25.);
 vec3 rgb=albedo*(.75+.62*k)+tint*rim*.53+vec3(.21,.2,.17)*spec+texture(fire,tex).rgb*.78;
 frag=vec4(rgb,1.);
}`;
function studio(){
 const surface=toile||document.createElement('canvas'),g=surface.getContext('webgl2',{alpha:true,antialias:true}),rates=new Map();toile=null;
 /* affichage 3D coupé par l'appareil : l'image peinte revient ; quand il le rend, l'atelier repart sur la même surface */
 surface.addEventListener('webglcontextlost',e=>{e.preventDefault();engine=null;for(const r of cards.values())r.stage.classList.remove('vf-live')},{once:true});
 surface.addEventListener('webglcontextrestored',()=>{toile=surface;engine=undefined;wake()},{once:true});
 if(!g)return null;
 const program=g.createProgram(),cache=new Map();
 for(const [type,src] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){
  const shader=g.createShader(type);g.shaderSource(shader,src);g.compileShader(shader);
  if(!g.getShaderParameter(shader,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(shader));
  g.attachShader(program,shader);g.deleteShader(shader);
 }
 g.linkProgram(program);
 if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program));
 g.useProgram(program);g.enable(g.DEPTH_TEST);
 const u=name=>g.getUniformLocation(program,name),view=u('view'),pose=u('pose'),tint=u('tint');
 g.uniform1i(u('skin'),0);g.uniform1i(u('fire'),1);
 surface.width=640;surface.height=400;
 async function load(id){
  const response=await fetch(window.Creat&&Creat.url?Creat.url(id):'models/creatures2/'+id+'.glb');   // la même adresse que le jeu (numéro de version) : un seul téléchargement
  if(!response.ok)throw Error(id);
  const bytes=await response.arrayBuffer(),dv=new DataView(bytes),size=dv.getUint32(12,true);
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,size)));
  const base=size+28,mesh=doc.meshes[0].primitives[0],attr=mesh.attributes;
  function array(i,dim){
   const a=doc.accessors[i],b=doc.bufferViews[a.bufferView];
   const T={5126:Float32Array,5123:Uint16Array,5121:Uint8Array}[a.componentType];
   return new T(bytes,base+(b.byteOffset||0)+(a.byteOffset||0),a.count*dim);
  }
  const mat=doc.materials[0];
  const maps=await Promise.all([mat.pbrMetallicRoughness.baseColorTexture,mat.emissiveTexture].map(async ref=>{
   const im=doc.images[doc.textures[ref.index].source],b=doc.bufferViews[im.bufferView],offset=base+(b.byteOffset||0);
   return createImageBitmap(new Blob([bytes.slice(offset,offset+b.byteLength)],{type:im.mimeType}),{resizeWidth:512,resizeHeight:512,resizeQuality:'high'});
  }));
  if(g.isContextLost()||![...cards.values()].some(r=>r.id===id)){cache.delete(id);maps.forEach(im=>im.close());return}
  const indices=array(mesh.indices,1),p=array(attr.POSITION,3),j=array(attr.JOINTS_0,4),w=array(attr.WEIGHTS_0,4);
  const masks=new Float32Array(p.length/3*2),bones=doc.skins[0].joints.map(i=>doc.nodes[i].name);
  let head=0,depth=0,total=0;
  for(let i=0;i<j.length;i++){
   const k=i>>2,b=bones[j[i]],amount=w[i]/255;
   if(b.startsWith('wing'))masks[2*k]+=amount;
   if(b==='head'||b==='jaw'){
    masks[2*k+1]+=amount;head+=amount*p[k*3+1];depth+=amount*p[k*3+2];total+=amount;
   }
  }
  const vao=g.createVertexArray(),buffers=[];g.bindVertexArray(vao);
  function put(data,index,dim,type){
   const buffer=g.createBuffer(),target=index<0?g.ELEMENT_ARRAY_BUFFER:g.ARRAY_BUFFER;
   buffers.push(buffer);g.bindBuffer(target,buffer);g.bufferData(target,data,g.STATIC_DRAW);
   if(index>=0){g.enableVertexAttribArray(index);g.vertexAttribPointer(index,dim,type,type===g.UNSIGNED_SHORT,0,0)}
  }
  put(p,0,3,g.FLOAT);put(array(attr.NORMAL,3),1,3,g.FLOAT);
  put(array(attr.TEXCOORD_0,2),2,2,g.UNSIGNED_SHORT);put(masks,3,2,g.FLOAT);put(indices,-1);
  const textures=maps.map(im=>{
   const tex=g.createTexture();g.bindTexture(g.TEXTURE_2D,tex);
   g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,im);g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);im.close();return tex;
  });
  const height=doc.accessors[attr.POSITION].max[1];
  cache.set(id,{vao,buffers,textures,height,head:head/(total*height),depth:depth/(total*height),count:indices.length,mirror:!!doc.extras.arene.miroir,vu:performance.now()});
  wake();
 }
 function draw(r,t){
  const {id,ctx,color}=r;
  if(!cache.has(id)){
   cache.set(id,null);
   load(id).catch(()=>{   // coupure de réseau : l'image reste, nouvel essai plus tard (3 au plus)
    const n=(rates.get(id)||0)+1;rates.set(id,n);cache.set(id,false);if(n<3)setTimeout(()=>{if(cache.get(id)===false)cache.delete(id)},15000*n);
   });
  }
  const model=cache.get(id);if(!model||g.isContextLost())return;
  model.vu=performance.now();
  const {width:w,height:h}=ctx.canvas,a=.40+.105*Math.sin(.71*t)+r.x*.24;
  g.viewport(0,0,w,h);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  g.bindVertexArray(model.vao);
  model.textures.forEach((tex,i)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,tex)});
  g.uniform3fv(tint,color);
  g.uniform3f(pose,t,.68*Math.sin(a)*model.depth,model.head-.07+.035*r.y);
  for(const sign of model.mirror?[1,-1]:[1]){
   g.uniform4f(view,a,w/h,model.height,sign);g.drawElements(g.TRIANGLES,model.count,g.UNSIGNED_SHORT,0);
  }
  ctx.drawImage(surface,0,surface.height-h,w,h,0,0,w,h);
  if(!r.stage.classList.contains('vf-live'))r.stage.classList.add('vf-live');
 }
 function prune(){
  const ids=S=>new Set([...S].map(r=>r.id)),needed=ids(visible),page=ids(cards.values()),now=performance.now();
  let place=GARDE-needed.size;
  for(const [id,m] of [...cache].filter(x=>x[1]&&!needed.has(x[0])).sort((a,b)=>b[1].vu-a[1].vu)){
   if(place-->0&&(page.has(id)||now-m.vu<REPIT))continue;
   m.textures.forEach(x=>g.deleteTexture(x));m.buffers.forEach(x=>g.deleteBuffer(x));g.deleteVertexArray(m.vao);cache.delete(id);
   for(const r of cards.values())if(r.id===id)r.stage.classList.remove('vf-live');
  }
 }
 return {draw,prune,ready:id=>!!cache.get(id)};
}
// Rotating cut stones. Sort facets by camera depth before painting.
function jewel(ctx,x,y,r,angle,color){
 const ring=(radius,h,phase)=>Array.from({length:6},(_,i)=>{
  const a=i*Math.PI/3+angle+phase,z=Math.sin(a)*radius;
  return [Math.cos(a)*radius,.93*h-.37*z,.37*h+.93*z];
 });
 const cap=ring(.47,-.68,.22),belt=ring(.88,-.14,0),faces=[cap];
 for(let i=0;i<6;i++){
  const n=(i+1)%6;faces.push([cap[i],cap[n],belt[i]],[cap[n],belt[n],belt[i]],[belt[i],belt[n],[0,1.14,.42]]);
 }
 const z=f=>f.reduce((a,p)=>a+p[2],0)/f.length;
 ctx.save();ctx.translate(x,y);ctx.scale(r,r);ctx.lineWidth=.039;
 for(const f of faces.sort((a,b)=>z(a)-z(b))){
  const k=.48+.51*Math.cos(angle+f[0][0]*2+z(f)*3);
  ctx.beginPath();f.forEach(v=>ctx.lineTo(v[0],v[1]));ctx.closePath();
  ctx.fillStyle='rgb('+color.map(c=>Math.round(255*Math.min(1,c*(.44+k*.8)+k**5*.72))).join(',')+')';
  ctx.fill();ctx.strokeStyle='#ffffff88';ctx.stroke();
 }
 ctx.restore();
}
function render(r,t){
 const {ctx,color,stage}=r,w=ctx.canvas.width,h=ctx.canvas.height;
 ctx.clearRect(0,0,w,h);
 if(r.dragon){
  if(engine===undefined){try{engine=studio()}catch{engine=null}}
  engine?.draw(r,t);
 }else{
  const gems=r.id.startsWith('gems'),count=r.luxe?5:3;
  for(let i=0;i<count;i++){
   const a=t*.55+i*6.283/count;
   jewel(ctx,w*(.5+.37*Math.sin(a)+.045*r.x),h*(.60+.14*Math.cos(a)+.042*Math.sin(2*t+i)),h*(.047+.017*Math.cos(a)+(gems?.016:0)),t*.9+i,color);
  }
 }
 ctx.save();ctx.globalCompositeOperation='lighter';
 for(let i=1;i<=16;i++){
  const u=(i*.618+t*(.07+.006*(i%6)))%1;
  const x=w*((i*.38197)%1)+Math.sin(i+t)*.025*w,y=h*(1-u),sz=(.6+i%3*.56)*h/172;
  ctx.globalAlpha=Math.sin(u*Math.PI)*(.48+.42*Math.cos(t*2+i));
  ctx.fillStyle=r.hex;ctx.beginPath();ctx.arc(x,y,sz,0,Math.PI*2);ctx.fill();
  if(i%4===0){ctx.fillStyle='#fffc';ctx.fillRect(x-sz*3,y-.5,6*sz,1);ctx.fillRect(x-.5,y-sz*3,1,6*sz)}
 }
 ctx.restore();
}
function wake(){if(!raf&&visible.size&&!document.hidden)raf=requestAnimationFrame(frame)}
const regle=p=>{palier=p;root.classList.toggle('vf-doux',p>0)};
/* trois secondes de suite à moins de 40 images par seconde (28 pour le second palier), ou plus d'un tiers du temps passé à peindre les cartes :
   on dessine moins souvent et les cartes ne flottent plus, l'écran reste souple */
function cadence(d){
 if(palier>1||!(d>0&&d<3000)){somme=nb=cout=0;return}
 somme+=d;nb++;if(somme<1000)return;
 peine=somme/nb>(palier?36:25)||cout/somme>.33?peine+1:0;somme=nb=cout=0;
 if(peine>2){peine=0;fois++;regle(palier+1)}
}
function frame(ms){
 raf=0;if(!visible.size||document.hidden){tic=0;return}
 const veille=!!(window.Veille&&Veille.on);if(veille)somme=nb=cout=0;else cadence(ms-tic);tic=ms;
 if(!motion.matches&&ms-last<(veille?200:PAS[palier])){wake();return}
 last=ms;const debut=performance.now();
 for(const r of visible){
  r.x+=(r.tx-r.x)*.22;r.y+=(r.ty-r.y)*.22;
  render(r,motion.matches?0:ms*.001+r.phase);
 }
 cout+=performance.now()-debut;
 if(!motion.matches)wake();
}
function resize(r){
 const {stage,ctx}=r,a=stage.clientWidth,b=stage.clientHeight;if(!a||!b)return;
 const scale=Math.min(1.7,640/a,400/b);
 const w=Math.round(a*scale),h=Math.round(b*scale);
 if(ctx.canvas.width!==w||ctx.canvas.height!==h){ctx.canvas.width=w;ctx.canvas.height=h}   // même taille : le dessin en place reste (sinon il clignote)
 wake();
}
const ro=new ResizeObserver(entries=>{for(const e of entries){const r=cards.get(e.target);if(r)resize(r)}});
const io=new IntersectionObserver(entries=>{
 for(const e of entries){
  const r=cards.get(e.target);if(!r)continue;
  if(e.isIntersecting){visible.add(r);resize(r)}else visible.delete(r);
 }
 engine?.prune();wake();
});
/* une carte hors de l'écran ne bouge plus ; l'anneau des cartes de luxe est un disque de lumière qui tourne sous un cache (diamètre = diagonale de la carte) */
const ici=new IntersectionObserver(entries=>{for(const e of entries)e.target.classList.toggle('vf-vu',e.isIntersecting)});
const taille=new ResizeObserver(entries=>{for(const {target:b} of entries)b.style.setProperty('--d',Math.ceil(Math.hypot(b.offsetWidth,b.offsetHeight))+'px')});
function attach(el){
 const stage=el.querySelector('.evt-hero,.evt-b-art,.bs-pack-stage,.bs-gem-stage,.bs-drag-banner');
 if(!stage||cards.has(stage))return;
 const id=el.dataset.vfx,teinte=(el.style.getPropertyValue('--ec')||el.style.getPropertyValue('--ac')).trim(),hex=/^#[\da-f]{6}$/i.test(teinte)?teinte:'#ffe788';
 const color=hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255);
 let ring=null;
 if(el.dataset.luxe==='true'&&!el.classList.contains('done')){ring=document.createElement('i');ring.className='vf-ring';ring.setAttribute('aria-hidden','true');ring.append(document.createElement('b'));el.append(ring);taille.observe(ring)}
 const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
 canvas.className='vf-fx';stage.append(canvas);stage.classList.add('vf-stage');
 const r={id,hex,color,stage,el,ring,ctx:canvas.getContext('2d'),dragon:!id.includes('_'),luxe:el.dataset.luxe==='true',x:0,y:0,tx:0,ty:0,phase:cards.size*1.83};
 if(r.dragon)stage.classList.add('vf-dragon');
 cards.set(stage,r);ro.observe(stage);io.observe(stage);ici.observe(el);
 el.addEventListener('pointermove',e=>{
  if(motion.matches||e.pointerType==='touch')return;
  const b=el.getBoundingClientRect();
  r.tx=(e.clientX-b.left)/b.width-.5;r.ty=(e.clientY-b.top)/b.height-.5;
  el.style.setProperty('--tilt',r.tx*6+'deg');el.style.setProperty('--lift',-r.ty*4+'deg');
  el.style.setProperty('--shine',(r.tx+.5)*100+'%');
 });
 el.addEventListener('pointerleave',()=>{r.tx=r.ty=0;for(const k of ['--tilt','--lift','--shine'])el.style.removeProperty(k)});
 return r;
}
function refresh(){
 for(const [stage,r] of cards)if(!stage.isConnected){visible.delete(r);cards.delete(stage);ro.unobserve(stage);io.unobserve(stage);ici.unobserve(r.el);if(r.ring)taille.unobserve(r.ring)}
 /* écran redessiné (chaque clic sur un palier ou un dragon) : ce qui est déjà prêt est peint tout de suite, avant l'affichage, sinon l'image fixe clignote */
 const neuves=[...document.querySelectorAll('[data-vfx]')].map(attach).filter(r=>r&&(!r.dragon||engine&&engine.ready(r.id)));
 for(const r of neuves)if(r.dragon)r.stage.classList.add('vf-live');
 const now=performance.now();
 for(const r of neuves){
  const b=r.stage.getBoundingClientRect();if(b.right<0||b.bottom<0||b.left>innerWidth||b.top>innerHeight)continue;
  resize(r);render(r,motion.matches?0:now*.001+r.phase);
 }
 engine?.prune();clearTimeout(menage);menage=setTimeout(()=>engine?.prune(),REPIT+500);
 if(cards.size&&!palier&&(fois>1||window.Fluide?.bas?.()))regle(1);   // graphismes bas, ou déjà ralenti deux fois : allégé dès l'ouverture
 if(!cards.size&&palier){peine=0;regle(palier-1)}   // écran quitté : un ralentissement passager ne réduit pas tout jusqu'à la fin de la partie
}

const root=document.getElementById('app')||document.body;
new MutationObserver(records=>{
 if(records.some(e=>[...e.addedNodes,...e.removedNodes].some(n=>n.nodeType===1&&(n.hasAttribute('data-vfx')||n.querySelector('[data-vfx]')))))refresh();
}).observe(root,{subtree:true,childList:true});
document.addEventListener('visibilitychange',wake);motion.addEventListener('change',wake);refresh();
})();
