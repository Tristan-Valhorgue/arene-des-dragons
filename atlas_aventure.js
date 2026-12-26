/* Aventure : vue de l'archipel et compagnon de route. Aucun état de progression écrit ici. */
(()=>{
'use strict';
let atlas=null,pet=null;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2;
const api=()=>Caverne.outils,chapters=()=>[Caverne,window.Cote,window.Volcan];
const names=['La Caverne des gobelins','La Côte des Brisants','Les Terres volcaniques'];
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function dragon(){
 const {F,J,equipe}=api(),id=equipe()[0];if(pet&&pet.id===id)return pet;
 if(pet)F('rm')(pet.m.outer);pet=null;
 const c=id&&F('byId')(id);if(!c)return null;
 const m=F('buildModel')(c.look,0,1);
 for(const key of ['base','blob','bub','halo'])if(m[key])m[key].visible=false;
 m.fly=1;m.fk=0;m.tk=1;J('T3').view.add(m.outer);
 return pet={m,id};
}
function guide(t,dt,path,s,hidden){
 const O=api(),E=O.E;
 if(hidden||E.cine||E.eq||!document.querySelector('[data-x="cav:atlas"]')){if(pet)pet.m.outer.visible=false;return}
 const p=dragon();if(!p)return;
 const m=p.m,g=m.outer,ch=E.ch||1,pos=path(s-.32),next=path(s+.08);
 const a=Math.atan2(next.x-pos.x,next.z-pos.z);
 const turn=1-Math.exp(-dt*.008);
 g.visible=true;g.scale.setScalar(.41/Math.max(.8,m.size||1));
 const angle=a+.23*Math.sin(t*.61);
 g.rotation.y+=Math.atan2(Math.sin(angle-g.rotation.y),Math.cos(angle-g.rotation.y))*turn;
 g.position.copy(pos);
 if(ch===1){g.position.x+=1.38;g.position.z+=.05}
 else{g.position.z+=1.7;g.position.x+=.65}
 g.position.y+=1.4+(reduced()?0:.22*Math.sin(t*1.7));
 O.F('idleAnim')(m,t);
}
const devant=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
 if(!isOrthographic){float vz=1./gl_FragCoord.w;if(vz<3.1&&fract(52.983*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>=smoothstep(2.3,3.1,vz))discard;}`)};
/* rochers : même effacement, et plus petits en vol (à la taille de la carte, le dragon volait dedans) */
const rochers=sh=>{devant(sh);sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nif(!isOrthographic)transformed*=.55;')};
function landscape(T,low){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-50,50,35,-35,.1,420);
 const V=T.Vector3,C=T.Color,world=new T.Group();scene.add(world);
 let seed=49283;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const salt=(x,y)=>{let n=Math.imul(x,1597334677)^Math.imul(y,3812015801);n=Math.imul(n^(n>>>16),2246822519);return ((n^(n>>>13))>>>0)/4294967296};
 const mix=(a,b,t)=>a+(b-a)*t;
 function noise(x,z){
  const i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j;
  return mix(mix(salt(i,j),salt(i+1,j),a*a*(3-2*a)),mix(salt(i,j+1),salt(i+1,j+1),a*a*(3-2*a)),b*b*(3-2*b))
 }
 const detail=(x,z)=>noise(x*.16,z*.16)*1.6+noise(x*.39,z*.39)*.77+noise(x*.8,z*.8)*.36+noise(x*1.75,z*1.75)*.14-1.42;
 const range=(x,z)=>Math.max(0,1-Math.hypot(x*.061,z*.038));
 const crater=(x,z)=>Math.hypot(x-35,z+9);
 function H(x,z){
  const a=range(x+34+.18*z,z-1),b=Math.max(range(x-.11*z,z+1),.68*range((x+8)*1.25,(z+12)*1.9)),c=range(x-34+.13*z,z),f=detail(x,z),d=crater(x,z);
  const cliffs=Math.max(0,1-Math.abs(x+35+Math.sin(z*.28)*3)*.14);
  const spur=1-Math.abs(2*noise(.23*x+.38*noise(x*.5,z*.24),z*.145)-1);
  const ledges=spur*spur*(1.9*a+.76*b+1.6*c);
  return -1.35+ledges+Math.max(a*6.3+cliffs*a*5,b*4.2+Math.sin(z*.42)*b*.81,c*4.4+Math.max(0,6.6-d*.77)-Math.max(0,4-d*2.35))+f*(.92+a*2+c);
 }
 const mesh=(g,m)=>{const a=new T.Mesh(g,m);world.add(a);return a};
 const land=new T.PlaneGeometry(132,82,low?164:336,low?104:210);land.rotateX(-Math.PI/2);
 const pos=land.attributes.position,cols=new Float32Array(pos.count*3),color=new C();
 const palettes=[['#b89463','#587648','#324b3f','#72695a','#c6cdc3'],['#e3ca8d','#8aa85b','#427058','#526a58','#83918a'],['#998070','#70443b','#493636','#443642','#261f2c']].map(p=>p.map(c=>new C(c))),fauve=new C('#765044'),gris=new C('#968678'),ecume=new C('#fff2c2');
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),h=H(x,z),k=clamp(Math.round(x/34)+1,0,2),p=palettes[k];
  pos.setY(i,h);
  const alt=h+.32*detail(x+17,z+31);
  const cuts=[0,.85,1.9,4.2,7.2],j=alt<.85?0:alt<1.9?1:alt<4.2?2:3;
  color.copy(p[j]).lerp(p[j+1],clamp((alt-cuts[j])/(cuts[j+1]-cuts[j]),0,1));
  const slope=Math.hypot(H(x+.35,z)-h,H(x,z+.35)-h)/.35;
  color.lerp(k===2?fauve:gris,clamp((slope-.56)*.7,0,.84));
  if(h<.24)color.lerp(ecume,clamp((.24-h)*1.8,0,.65));
  if(k===2&&crater(x,z)<2)color.set('#fe6121');
  color.multiplyScalar(1.04+.22*rand()+.12*detail(x*3,z*3));color.toArray(cols,i*3);
 }
 land.setAttribute('color',new T.BufferAttribute(cols,3));land.computeVertexNormals();
 mesh(land,new T.MeshStandardMaterial({vertexColors:true,roughness:.97}));
 const sea=mesh(new T.PlaneGeometry(340,300),new T.ShaderMaterial({uniforms:{time:{value:0}},vertexShader:`
 varying vec3 seaP;void main(){seaP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(seaP,1.);}`,
 fragmentShader:`varying vec3 seaP;uniform float time;
 void main(){vec2 p=seaP.xz;
 float dx=min(abs(p.x),abs(abs(p.x)-34.));float depth=length(vec2(dx*.065,p.y*.039));
 p+=vec2(.75*sin(p.x*.47+p.y*.78+time*.33),.45*cos(p.x*.33+p.y*.61)+.21*sin(p.y*.93+p.x*1.52-time*.25));
 float w=sin(p.y*6.8+1.6*sin(p.x*1.47+time*.5)+time*1.3)*sin(p.x*.38+time*.9+p.y*3.);
 float wave=sin(p.y*2.+p.x*.5+sin(p.x*.76)-time);
 vec3 c=mix(vec3(.026,.315,.325),vec3(.008,.066,.136),smoothstep(.59,1.45,depth+.025*wave));
 c+=.012*w+.006*wave+vec3(.35,.52,.52)*smoothstep(.88,1.,w)*(.16+.48*exp(-abs(depth-.73)*5.));
 float ripple=sin(p.x*13.+p.y*37.+w*3.+time*1.2+sin(p.y*25.))*sin(p.y*18.+sin(p.x*7.)-time);
 float glint=pow(max(0.,ripple),6.);
 c+=vec3(.42,.54,.67)*glint*.16;
 c=mix(c,vec3(.61,.76,.81),smoothstep(17.,64.,distance(cameraPosition,seaP))*(1.-smoothstep(31.,76.,cameraPosition.y)));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <encodings_fragment>
 }`.replace('#include <encodings_fragment>',T.ShaderChunk.colorspace_fragment?'#include <colorspace_fragment>':'#include <encodings_fragment>')}));
 sea.rotation.x=-Math.PI*.5;sea.position.y=-.02;
 const pine=[],trunks=[],broad=[],timber=[],boulder=[],stone=[],tile=[],trail=[],boss=[],embers=[];
 const marks=[],road=[];
 for(let ch=0;ch<3;ch++){
  for(let i=0;i<30;i++){
   const j=i%10,k=Math.floor(i/10),z=((k%2?9-j:j)-4.5)*3.25;
   const x=(ch-1)*34+(k-1)*6.55+Math.sin(i*.94)*.85;
   marks.push(new V(x,Math.max(.22,H(x,z))+.36,z));
  }
 }
 const route=new T.CatmullRomCurve3(marks,false,'centripetal');
 for(let i=0;i<=89*8;i++){
  const v=route.getPoint(i/(89*8));v.y=Math.max(.12,H(v.x,v.z))+.22;road.push(v);
  if(i%8===0){
   const b=i%80===72;
   (b?boss:trail).push([v.x,v.y+.12,v.z,b?.91:.42,b?.52:.29,b?.91:.42,b?'#ffd477':'#fff1c6']);
   if(b)for(let k=0;k<6;k++){const a=k*TAU/6,h=1+rand()*1.7;
    stone.push([v.x+Math.sin(a),v.y+h*.5,v.z+Math.cos(a),.51,h,.51,'#aa8a6e']);
    tile.push([v.x+Math.sin(a),v.y+h+.36,v.z+Math.cos(a),.48,.8,.48,'#713127'])}
  }else if(i%2===0)trail.push([v.x,v.y,v.z,.152,.19,.152,'#efca79']);
 }
 const close=(x,z)=>marks.some(v=>(v.x-x)**2+(v.z-z)**2<1.75);
 for(let j=0;j<(low?2400:5600);j++){
  const x=(rand()-.5)*103,z=(rand()-.5)*45,y=H(x,z);
  if(y<.28||close(x,z))continue;
  const r=.31+rand()*.82;
  if(x>17||y>6.3||rand()<.16)boulder.push([x,y,z,r*.8,r*(x>17?1.22:.63),r*.81,x>17?'#53373b':y>6.3?'#969389':'#807760']);
  else{
   const h=r*(x< -17?2:1.55);
   trunks.push([x,y+h*.15,z,r*.085,h*.62,r*.085,'#57412d']);
   if(x< -17||rand()<.28){
    const c=rand()<.55?'#215543':'#386c54';
    for(let b=0;b<3;b++)pine.push([x+.035*b,y+h*(.35+.2*b),z,r*(.57-.1*b),h*.55,r*(.55-.1*b),c])
   }else{
    for(let b=0;b<(low?2:3);b++){
     const a=b*2.4+x;
     broad.push([x+.29*r*Math.sin(a),y+h*(.44+b*.106),z+.28*r*Math.cos(a),r*.57,h*.36,r*.5,['#2d5239','#568142','#799942'][b]])
    }
   }
  }
 }
 for(const v of marks.filter((_,i)=>i%10===4||i%10===7)){
  // Un hameau se déploie autour d'une petite cour, à distance du sentier.
  const phase=salt(Math.floor(v.x*8),Math.floor(v.z*7))*6.28;
  const count=4+Math.floor(phase*.44);
  for(let j=0;j<count;j++){
   const yaw=phase+j*6.283/count,dist=1.13+.34*Math.cos(4*yaw);
   const x=v.x+2.55+Math.sin(yaw)*dist,z=v.z+Math.cos(yaw)*dist,h=H(x,z);
   if(h<.16||close(x,z))continue;
   const w=.76+.24*Math.sin(yaw*3),t=j===0?1.26:.73+.19*Math.cos(yaw*3);
   const roof=x>17?'#653832':['#af5834','#784539','#485668','#b78049'][(j+Math.floor(phase))%4];
   const dx=.18*Math.cos(yaw),dz=-.18*Math.sin(yaw);
   timber.push([x+dx,h+t+.16,z+dz,.13,.61,.15,'#744331',yaw]);
   timber.push([x,h+t-.09,z,w+.04,.1,.76,'#58392d',yaw]);
   stone.push([x,h+t*.5-.14,z,w,t+.28,.72,'#e1c49b',yaw]);
   tile.push([x,h+t+.31,z,w*.85,.73,.68,roof,yaw+Math.PI/4]);
  }
 }
 for(let a=0;a<3;a++)for(let i=0;i<110;i++){
  const r=1.5+i*.106,x=35+Math.cos(1.96*a+i*.012)*r+.18*Math.sin(i*.31),z=-9+Math.sin(1.96*a+i*.012)*r;
  const y=H(x,z);if(y>.1)embers.push([x,y+.12,z,.18,.16,.18,'#ff641c'])
 }
 function batch(list,geo,glow=false){
  const mat=glow?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.91});
  if(!glow)mat.onBeforeCompile=list===boulder?rochers:devant;
  const inst=new T.InstancedMesh(geo,mat,list.length),agent=new T.Object3D();
  list.forEach(([x,y,z,w,h,d,c,rotation],i)=>{agent.position.set(x,y,z);agent.scale.set(w,h,d);agent.rotation.y=rotation??rand()*6.28;agent.updateMatrix();inst.setMatrixAt(i,agent.matrix);inst.setColorAt(i,color.set(c).multiplyScalar(.85+rand()*.28))});
  inst.frustumCulled=false;world.add(inst);if(list===trail||list===boss)inst.name='mapOnly';if(list===pine)inst.name='fir';if(list===broad)inst.name='oak'
 }
 batch(trunks,new T.CylinderGeometry(.63,1,1,5,1,true));
 batch(broad,new T.IcosahedronGeometry(1,0));
 batch(pine,new T.ConeGeometry(1,1,6));batch(boulder,new T.DodecahedronGeometry(1));batch(stone,new T.BoxGeometry());batch(tile,new T.ConeGeometry(1,1,4));batch(trail,new T.CylinderGeometry(1,1,1,10),true);batch(boss,new T.CylinderGeometry(1,1,1,8),true);batch(embers,new T.IcosahedronGeometry(1),true);
 scene.add(new T.HemisphereLight('#fff9eb','#7d7589',1.22));
 const sun=new T.DirectionalLight('#fff0cb',1.83);sun.position.set(-42,52,21);scene.add(sun);
 const halo=mesh(new T.RingGeometry(1.1,1.28,48),new T.MeshBasicMaterial({color:'#ffdf77',side:T.DoubleSide,depthTest:false,transparent:true}));halo.rotation.x=-Math.PI/2;halo.renderOrder=10;
 return {scene,world,camera,route,marks,halo,sea,H}
}

function close(){
 if(!atlas)return;
 const a=atlas;atlas=null;a.flight?.dispose();
 if(pet){api().J('T3').view.add(pet.m.outer);pet.m.outer.visible=false}
 a.world.traverse(o=>{if(o.isInstancedMesh&&o.dispose)o.dispose();if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose()});
 a.ui.remove();document.body.classList.remove('atlas-visible');
 window.removeEventListener('keydown',a.keys,true);
}
function clear(){
 close();if(pet)api().F('rm')(pet.m.outer);pet=null;
}
function open(reach,fly=false){
 if(atlas)return;
 const {E,J}=api(),parts=chapters(),ch=(E.ch||1)-1;
 const i=clamp((ch?parts[ch].__s:E).f|0,0,29),T=THREE;
 const ui=document.createElement('section');
 ui.id='archipel';ui.setAttribute('role','dialog');ui.setAttribute('aria-label','Carte de l’aventure');ui.setAttribute('aria-modal','true');
 ui.innerHTML=`<style>
 body.atlas-visible #app{visibility:hidden}
 #archipel{position:fixed;inset:0;z-index:125;pointer-events:auto;font:600 14px/1.3 system-ui;color:#fff4d8;touch-action:manipulation;overflow:hidden}
 #archipel button{color:inherit;background:#102634eb;border:1px solid #dcb96570;border-radius:8px;cursor:pointer;font:inherit;min-height:36px;padding:5px 12px}
 #archipel button:is(:hover,:focus-visible,.current){color:#2e1f09;background:#ffdd93}
 #archipel button:disabled{opacity:.62;cursor:default}
 #archipel .av-top,#archipel .av-bar{position:absolute;display:flex;align-items:center;gap:6px;max-width:96%;left:50%;transform:translateX(-50%);white-space:nowrap;z-index:2}
 #archipel .av-top{top:max(9px,var(--st,0px))}
 #archipel .av-bar{bottom:max(9px,var(--sb,0px));width:min(710px,93%);background:linear-gradient(112deg,#0b1926f5,#122937f5);padding:10px;border:1px solid #ffdb893d;border-radius:14px;box-shadow:0 6px 24px #0005}
 #archipel .av-copy{flex:1;min-width:0;overflow:hidden}
 #archipel .av-copy>*{display:block;text-overflow:ellipsis;overflow:hidden}
 #archipel strong{font:700 19px/1.4 Georgia,serif}#archipel small{font-size:11px;color:#ead6a7}
 #archipel .av-marker{position:absolute;transform:translate(-50%,-50%);padding:0;min-height:23px;width:23px;border-radius:50%;font-size:11px;background:#142230db;border-color:#fff1b2}
 #archipel .av-marker.av-locked{color:#d7e1e4;border-color:#66848a}
 #archipel .av-marker.av-boss{border:2px solid #ffc361;border-radius:7px}
 #archipel .av-marker.current{z-index:1;outline:2px solid #291609}
 #archipel .av-place{position:absolute;transform:translate(-50%,-50%);font:700 16px Georgia,serif;background:#0a1a29e8;box-shadow:0 5px 13px #001c}
 html.short #archipel,#archipel.compact{font-size:11px}
 #archipel.compact button{padding:3px 6px;min-height:30px}
 #archipel.compact .av-marker{padding:0;min-height:18px;width:18px;font-size:10px}
 #archipel.compact .av-place{font-size:12px}
 #archipel.compact .av-bar{padding:5px}
 #archipel.compact strong{font-size:14px}
 </style>
 <div class="av-top">${['Archipel','Caverne','Côte','Volcan'].map((x,k)=>`<button data-nav="${k-1}">${x}</button>`).join('')}<button data-nav="back" aria-label="Retour à l’aventure">✕</button></div>
 <div class="av-pins"></div>
 <div class="av-bar"><button data-nav="prev" aria-label="Étape précédente">◀</button><div class="av-copy"><small></small><strong></strong></div><button data-nav="next" aria-label="Étape suivante">▶</button><button data-nav="go" class="current">Rejoindre</button></div>`;
 const a=atlas=Object.assign(landscape(T,J('QL')<2),{ui,selected:ch*30+i,at:ch*30+i,view:-1,zoom:0,focus:0,v:new T.Vector3(),pins:[],parts});
 const p=dragon();if(p){a.scene.add(p.m.outer);p.m.outer.visible=true}
 document.body.classList.add('atlas-visible');
 document.body.appendChild(ui);
 const progress=chapter=>parts[chapter]?parts[chapter].lire().n:0;
 const allowed=chapter=>!chapter||Caverne.CHX[chapter+1]&&Caverne.CHX[chapter+1].ouvert();
 if(p&&window.VolAventure){
  a.flight=VolAventure.create(a,p.m,api(),allowed,progress,close);
  const el=document.createElement('button');el.dataset.nav='fly';el.className='av-launch';el.textContent='Vol libre';ui.appendChild(el);
 }
 const btn=k=>ui.querySelector('[data-nav="'+k+'"]');
 const sync=()=>{
  if(btn('fly'))btn('fly').textContent=a.flight?.position?'Reprendre le vol':'Vol libre';
  const section=Math.floor(a.selected/30),idx=a.selected%30,count=progress(section),live=allowed(section);
  const rec=parts[section]&&parts[section].RENC[idx];
  ui.querySelector('small').textContent=names[section]+'  ·  '+(idx+1)+'/30  ·  '+(!live?'Chapitre verrouillé':idx<count?'Vaincue':idx===count?'À affronter':'À découvrir');
  ui.querySelector('strong').textContent=rec&&rec.t||'Rencontre '+(idx+1);
  btn('go').disabled=!live;btn('go').textContent=live?'Rejoindre':'Verrouillé';
  btn('prev').disabled=a.selected===0;btn('next').disabled=a.selected===89;
  for(let k=-1;k<3;k++)btn(k).classList.toggle('current',a.view===k);
  const pins=ui.querySelector('.av-pins');pins.replaceChildren();a.pins=[];
  for(let j=0;j<(a.view<0?3:30);j++){
   const k=a.view<0?j:a.view,index=k*30+(a.view<0?Math.min(progress(k),29):j);
   const button=document.createElement('button');button.dataset.nav='p'+index;
   button.textContent=a.view<0?['Caverne','Côte','Volcan'][j]+' · '+progress(j)+'/30':j+1;
   button.className=a.view<0?'av-place':'av-marker'+(j%10===9?' av-boss':'')+(j>progress(k)||!allowed(k)?' av-locked':'')+(index===a.selected?' current':'');
   if(a.view>=0)button.setAttribute('aria-label',(j+1)+' · '+(parts[k]?.RENC[j]?.t||'Rencontre'));
   pins.appendChild(button);a.pins.push([button,a.view<0?new T.Vector3((k-1)*34,1,16.9):a.marks[index]])
  }
 };
 function navigate(k){
  if(k==='fly'){auto(1);a.flight?.start();return}
  if(k==='map'){a.flight?.stop();a.view=-1;sync();return}
  if(k==='fight'){a.flight?.fight();return}
  if(k==='pilot'){a.flight?.pilot();return}
  if(k==='exit'||k==='back'){if(a.flight?.position)auto(0);close();return}
  if(k==='go'){
   const chap=Math.floor(a.selected/30);if(!allowed(chap))return;
   close();reach(chap+1,a.selected%30);return
  }
  if(k==='prev'||k==='next')a.selected=clamp(a.selected+(k==='prev'?-1:1),0,89);
  else if(k[0]==='p')a.selected=+k.slice(1);
  else if(+k<0){a.view=-1;sync();return}
  else a.selected=+k*30+Math.min(progress(+k),29);
  a.view=Math.floor(a.selected/30);sync()
 }
 ui.onclick=e=>{const el=e.target.closest('button');if(el&&el.dataset.nav)navigate(el.dataset.nav)};
 a.keys=e=>{
  if(e.defaultPrevented)return;
  if(a.flight?.active){a.flight.key(e);return}
  if(e.key.toLowerCase()==='m'&&a.flight){e.stopImmediatePropagation();e.preventDefault();a.flight.start();return}
  const k={Escape:'back',ArrowRight:'next',ArrowLeft:'prev',ArrowUp:'prev',ArrowDown:'next'}[e.key];
  if(k){e.stopImmediatePropagation();e.preventDefault();navigate(k)}
 };
 window.addEventListener('keydown',a.keys,true);sync();if(fly&&a.flight)a.flight.start();else btn(-1).focus()
}
function frame(t,dt){
 const a=atlas;if(!a)return false;
 const O=api(),w=O.J('ZW'),h=O.J('ZH'),aspect=w/h,T3=O.J('T3');
 const snap=reduced(),d=Math.min(dt,64)*.001,k=snap?1:1-Math.exp(-d*5);
 a.ui.classList.toggle('compact',w<750||h<500);
 if(a.flight?.active){a.flight.frame(t,d,aspect,T3.renderer);return true}
 a.zoom+=((a.view<0?0:1)-a.zoom)*k;
 a.focus+=((a.view<0?0:(a.view-1)*34)-a.focus)*k;
 const half=(1-a.zoom)*Math.max(33,55/aspect)+a.zoom*Math.max(h<500?29:24,18/aspect);
 const c=a.camera;c.left=-half*aspect;c.right=half*aspect;c.top=half;c.bottom=-half;
 c.position.set(a.focus,109,55);c.lookAt(a.focus,0,1.3);c.updateProjectionMatrix();c.updateMatrixWorld();
 a.sea.material.uniforms.time.value=snap?0:t;
 const diff=a.selected-a.at;
 a.at+=snap?diff:Math.sign(diff)*Math.min(Math.abs(diff),d*(2.5+Math.abs(diff)*2.8));
 const v=a.flight?.position?.clone()||a.route.getPoint(a.at/89),q=a.route.getPoint(clamp(a.at+(diff<0?-.04:.04),0,89)/89);
 v.y=Math.max(.35,a.H(v.x,v.z))+.57;
 a.halo.position.copy(a.marks[a.selected]);a.halo.scale.setScalar(1+.12*Math.sin(t*3));
 if(pet){
  const m=pet.m,o=m.outer;o.rotation.x=o.rotation.z=0;o.position.copy(v);o.position.y+=1.38+(snap?0:.18*Math.sin(t*2.7));
  o.scale.setScalar((1.57-.54*a.zoom)/Math.max(.7,m.size||1));
  const yaw=Math.abs(diff)<.025?-.55:Math.atan2(q.x-v.x,q.z-v.z);
  o.rotation.y+=Math.atan2(Math.sin(yaw-o.rotation.y),Math.cos(yaw-o.rotation.y))*k;
  O.F('idleAnim')(m,t);
 }
 for(const [b,pos] of a.pins){
  const pt=a.v.copy(pos).setY(Math.min(pos.y,2.4)).project(c);b.style.left=(pt.x+1)*50+'%';b.style.top=(1-pt.y)*50+'%';
 }
 T3.renderer.setRenderTarget(null);T3.renderer.render(a.scene,c);return true
}
/* vol ouvert d'office à l'entrée : auto() lit le choix, auto(0|1) le note */
function auto(v){try{if(v===undefined)return localStorage.getItem('arene-vol')!=='0';localStorage.setItem('arene-vol',v?'1':'0')}catch(e){}return true}
window.AtlasAventure={active:()=>!!atlas,auto,devant,guide,open,frame,clear};
})();

