(function(){
'use strict';
window.VolAventure={create(a,m,O,allowed,progress,close){
 const T=THREE,{scene,ui,marks,H,world,parts}=a,{F,J}=O,V=T.Vector3;
 const cam=new T.PerspectiveCamera(59,1,.045,190),group=new T.Group(),pos=new V(),aim=new V(),view=new V(),tmp=new V();
 const clamp=(n,l,h)=>Math.max(l,Math.min(n,h)),ground=(x,z)=>Math.max(.05,H(x,z));
 const low=J('QL')<2,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const hud=document.createElement('div');hud.className='air';
 hud.innerHTML=`<style>
 #archipel .av-launch{position:absolute;right:3%;top:65px;background:#fcdb90;color:#32220c}
 #archipel.flying>:not(.air){display:none}
 #archipel:not(.flying) .air{display:none}
 .air{position:absolute;inset:0;touch-action:none;user-select:none;background:linear-gradient(#08162285,transparent 19%,transparent 75%,#04121fcc);text-shadow:0 2px 6px #000}
 .air header,.air footer{position:absolute;left:3%;right:3%;display:flex;align-items:center;gap:8px}
 .air header{top:max(14px,env(safe-area-inset-top))}.air footer{bottom:max(15px,env(safe-area-inset-bottom))}
 .air header div,.air footer div{flex:1;min-width:0}
 #archipel .air strong,#archipel .air small{display:block;white-space:normal}
 #archipel .air small{font:600 12px system-ui;color:#fff0c8;letter-spacing:.3px}
 #archipel .air strong{font-size:clamp(16px,2.1vw,26px)}
 #archipel .air button{min-height:42px}
 .air .target{position:absolute;transform:translate(-50%,-100%);text-align:center;pointer-events:none;color:#ffdf89;font-size:22px}
 .air::after{content:"";position:absolute;inset:0;pointer-events:none;background:#07101b;opacity:var(--cut,0)}
 .air.landing :is(.stick,.climb,.target,.help){display:none!important}
 .air .target span{display:block;background:#101b28dc;color:#fff4d8;border:1px solid #ffd58985;padding:5px 10px;border-radius:20px;font-size:12px}
 .air .stick,.air .climb{position:absolute;bottom:115px;display:none}
 .air .stick{left:18px;border:1px solid #ffe6ad99;background:#07142055;border-radius:50%;width:108px;height:108px}
 .air .stick i{display:block;width:44px;height:44px;border-radius:50%;background:#ffe5a7a8;margin:31px}
 .air .climb{right:18px;gap:8px;flex-direction:column}
 #archipel .air .climb button{width:48px;font-size:21px}
 @media(pointer:coarse),(max-width:760px){.air .stick{display:block}.air .climb{display:flex}.air .help{display:none!important}.air header,.air footer{gap:4px}.air footer{bottom:12px}#archipel .air small{font-size:10px}#archipel .air strong{font-size:15px}}
 html.short .air .stick,html.short .air .climb{bottom:72px}
 </style>
 <header><div><small class="meteo"></small><strong class="region"></strong></div><button data-nav="map">Carte</button><button data-nav="exit">Étapes</button></header>
 <div class="target"><span></span>▾</div>
 <div class="stick"><i></i></div><div class="climb"><button data-up="1" aria-label="Monter">↑</button><button data-up="-1" aria-label="Descendre">↓</button></div>
 <footer><div><small class="state"></small><strong class="mission"></strong><small class="help">ZQSD · Espace / Maj pour l’altitude · Entrée pour avancer</small></div>
 <button data-nav="pilot">Vol guidé</button><button hidden data-nav="fight">Rejouer</button><button class="current" data-nav="advance">Niveau suivant</button></footer>`;
 ui.appendChild(hud);
 const $=q=>hud.querySelector(q),stick=$('.stick'),pilotBtn=$('[data-nav=pilot]'),fightBtn=$('[data-nav=fight]');
 const marker=$('.target'),label=$('.target span'),area=$('.region'),weather=$('.meteo'),mission=$('.mission'),stateText=$('.state');
 const setText=(el,value)=>{if(el.textContent!==value)el.textContent=value};
 const wing=[],B3=J('B3OK');let cote=0;
 const keys=new Set(),actors=new Map(),mapBits=world.children.filter(o=>['mapOnly','fir','oak'].includes(o.name));
 const nextBtn=$('[data-nav=advance]');
 let active=false,auto=false,started=false,yaw=0,alt=4.35,speed=0,roll=0,drag=null,thumb=null,sx=0,sy=0,up=0,nearest=-1,ready=false,focus=-1,env;
 const region=i=>Math.floor(i/30),ok=i=>i>=0&&allowed(region(i))&&i%30<=progress(region(i));
 const record=i=>parts[region(i)]?.RENC[i%30];
 const tourne=(x,y)=>J('ROT')?[y,-x]:[x,y];   // html.rot : déplacement du doigt remis dans le sens du jeu
 let steering=0;
 const reset=()=>{keys.clear();thumb=drag=null;sx=sy=up=steering=0;stick.firstChild.style.transform=''};
 function key(e){
  const k=e.key.toLowerCase();if(e.ctrlKey||e.metaKey||e.altKey||/^(F\d+|Tab)$/.test(e.key))return;
  e.stopImmediatePropagation();e.preventDefault();if(e.repeat)return;
  if(k==='escape')return ui.querySelector('[data-nav=exit]').click();if(k==='m')return ui.querySelector('[data-nav=map]').click();
  if(k==='enter')return advance();if(k==='e')return fight();
  if(k==='g')return pilot();
  if(!pose){keys.add(k);auto=false}
 }
 const release=e=>{if(active){keys.delete(e.key.toLowerCase());e.stopImmediatePropagation()}};
 window.addEventListener('keyup',release,true);window.addEventListener('blur',reset);
 let tape=null;   // bouton touché par un second doigt : le navigateur ne lui envoie pas de clic
 hud.addEventListener('touchstart',e=>{if(e.touches.length>1&&e.cancelable)e.preventDefault()},{passive:false});
 hud.onpointerdown=e=>{
  const nb=e.target.closest('[data-nav]');
  if(nb){if(!e.isPrimary&&e.pointerType==='touch')tape={id:e.pointerId,nb};return}
  if(pose)return;
   if(ready&&!e.target.dataset.up&&!stick.contains(e.target)){
   const ray=new T.Raycaster();ray.setFromCamera(J('ndc')(e,{left:0,top:0,width:innerWidth,height:innerHeight}),cam);
   if(ray.intersectObjects((actors.get(nearest)||[]).map(n=>n.outer),true).length){fight();return}
  }
  hud.setPointerCapture(e.pointerId);auto=false;
  if(e.target.dataset.up){up=+e.target.dataset.up;return}
  if(stick.contains(e.target)){thumb=e.pointerId;hud.onpointermove(e)}
  else drag={id:e.pointerId,x:e.clientX,y:e.clientY}
 };
 hud.onpointermove=e=>{
  if(e.pointerId===thumb){
   const b=stick.getBoundingClientRect(),[dx,dy]=tourne(e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2);sx=clamp(dx/40,-1,1);sy=clamp(-dy/40,-1,1);
   stick.firstChild.style.transform='translate('+sx*32+'px,'+(-sy*32)+'px)'
  }else if(drag?.id===e.pointerId){
   const [dx,dy]=tourne(e.clientX-drag.x,e.clientY-drag.y);yaw-=dx*.007;alt=clamp(alt-dy*.016,.45,10);drag.x=e.clientX;drag.y=e.clientY
  }
 };
 hud.onpointercancel=hud.onpointerup=e=>{
  if(tape?.id===e.pointerId){const {nb}=tape;tape=null;if(e.type==='pointerup'&&nb.contains(document.elementFromPoint(e.clientX,e.clientY)))nb.click();return}
  if(thumb===e.pointerId){thumb=null;sx=sy=0;stick.firstChild.style.transform=''}
  else if(drag?.id===e.pointerId)drag=null;else up=0
 };
 const dist=i=>Math.hypot(pos.x-marks[i].x,pos.z-marks[i].z);
 function start(){
  if(!env){
   env=landscape(T,a,group,low);
   for(const id of O.equipe().slice(1,low?2:3)){
    const c=F('byId')(id);if(!c)continue;
    const buddy=F('buildModel')(c.look,0,1);
    for(const key of ['base','blob','bub','halo'])if(buddy[key])buddy[key].visible=false;
    buddy.fly=1;buddy.tk=1;buddy.fk=0;group.add(buddy.outer);wing.push(buddy)
   }
  }
  if(!started){
   const v=marks[a.selected];yaw=Math.atan2(((region(a.selected)-1)*34-v.x)*1.95,-v.z||1);
   pos.set(v.x-6.1*Math.sin(yaw),0,v.z-6.1*Math.cos(yaw));pos.y=ground(pos.x,pos.z)+alt;
   started=true
  }
  auto=focus!==-1&&focus!==a.selected;active=true;focus=a.selected;ready=false;speed=0;reset();
  ui.classList.add('flying');scene.add(group);scene.fog=env.fog;scene.background=env.sky;
  a.halo.visible=false;mapBits.forEach(o=>o.visible=false);cam.userData.snap=true;
  document.activeElement?.blur()
 }
 function stop(){
  endApproach();
  if(active)a.selected=focus;active=false;reset();ui.classList.remove('flying');scene.remove(group);scene.fog=null;scene.background=null;
  env?.restore();m.outer.rotation.order="XYZ";m.outer.rotation.x=m.outer.rotation.z=0;a.halo.visible=true;mapBits.forEach(o=>o.visible=true)
 }
 function pilot(){if(!pose){auto=!auto;reset()}}
 // The next encounter is based on saved progress, never on a locked map pin.
 function nextIndex(){
  const ch=region(focus);
  if(ch>0&&allowed(ch)&&progress(ch)<30)return ch*30+progress(ch);
  for(const k of [1,2])if(allowed(k)&&progress(k)<30)return k*30+progress(k);
  return -1
 }
 function advance(){
  const i=nextIndex();
  if(!active||i<30||!ok(i)||!O.equipe().length||window.Guilde?.pris?.())return;
  engage(i)
 }
 function fight(){
  if(!active||!ready||!ok(nearest)||!O.equipe().length||dist(nearest)>2.05)return;
  engage(nearest)
 }
 let pose=null;
 function endApproach(){
  pose=null;m.fly=1;hud.classList.remove('landing');hud.style.removeProperty('--cut')
 }
 function engage(i){
  if(pose)return;
  if(reduce)return entrerCombat(i);
  // L'axe de la porte passe entre deux tours. Ailleurs, privilégier la direction d'arrivée.
  const v=marks[i],r=dist(i),boss=i%10===9;
  const angle=boss?Math.PI/6:r>.1?Math.atan2(v.x-pos.x,v.z-pos.z):yaw;
  const x=v.x-.84*Math.sin(angle),z=v.z-.84*Math.cos(angle);
  const turn=Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw));
  // Trop près de la cible, reprendre l'axe sous le fondu pour éviter de reculer dans le décor.
  const cut=r<.84||r>3.6||Math.abs(turn)>1.3||pos.y-ground(x,z)>4.8||boss;
  pose={i,temps:cut?-.14:0,x,z,angle,turn,cut,from:pos.clone(),yaw};
  auto=false;reset();hud.classList.add('landing')
 }
 function entrerCombat(i){
  const ch=region(i);if(!ch)return;
  ready=false;close();
  if(ch+1!==(O.E.ch||1))Caverne.x('ch',ch+1);
  if(!(window.VolcanCine&&VolcanCine.isPlaying())&&!(window.FilmMoment&&FilmMoment.actif()))parts[ch].combat(i%30)
 }
 function dispose(){
  stop();window.removeEventListener('keyup',release,true);window.removeEventListener('blur',reset);
  actors.forEach(ms=>ms.forEach(n=>F('rm')(n.outer)));actors.clear();
  wing.forEach(n=>F('rm')(n.outer));env?.dispose()
 }
 // Reuse the distance scan for targeting and nearby actors. Keep ties in route order.
 const nearby=[], ranges=new Float64Array(marks.length), limit=low?2:4;
 function scan(){
  nearest=-1;let min=Infinity;nearby.length=0;
  for(let i=30;i<marks.length;i++){
   const r=dist(i);
   if(r<min){nearest=i;min=r}
   if(r>=8||!allowed(region(i))||i%30>progress(region(i))+1)continue;
   ranges[i]=r;
   let j=nearby.length;
   while(j>0&&ranges[nearby[j-1]]>r)j--;
   if(j===limit)continue;
   if(nearby.length===limit)nearby.pop();
   for(let k=nearby.length;k>j;k--)nearby[k]=nearby[k-1];
   nearby[j]=i;
  }
  return min
 }
 function crowd(t){
  env.beginActors();
  const ids=nearby;
  let parti=0;for(const [i,ms] of actors)if(!ids.includes(i)||ms.some(n=>B3[n.att]===1)){ms.forEach(n=>F('rm')(n.outer));actors.delete(i);parti=1}
  if(parti){J('T3').scene.add(group);F('b3Menage')();scene.add(group)}   // le ménage ne touche pas à ce qui est dans la scène du jeu : on y met le vol le temps du calcul
  for(const i of ids){
   const r=record(i);if(!r)continue;
   if(!actors.has(i)){
    if(region(i)===1&&!cote){cote=1;parts[1].tard?.()}
    const ms=[],wave=r.v[r.v.length-1],boss=wave.find(x=>x.r==='boss');
    for(const spec of [boss||wave[0],wave[1]].slice(0,low||boss?1:2)){
     const tpl=spec&&F('byId')(spec.id);if(!tpl)continue;
     const n=F('buildModel')(tpl.look,1,1),vu=J('R').find(x=>x.look===tpl.look);
     n.att=!n.titanGlb&&vu&&J('b3K')(vu)&&B3[vu.id]!==1?vu.id:'';   // modèle 3D attendu
     if(!region(i))O.deco(n,tpl.look);
     else{const P=parts[region(i)],an=P.__an,k=an?an.length:0;P.habille(n,tpl.look,spec.id);if(an)n.anims=an.splice(k)}
     for(const k of ['base','blob','bub','halo'])if(n[k])n[k].visible=false;
     group.add(n.outer);ms.push(n)
    }
    actors.set(i,ms)
   }
   actors.get(i).forEach((n,j)=>{
    const v=marks[i],x=v.x+(j?.58:-.08)+.12*Math.sin(t+i),z=v.z+(i===0?.34:0)+.1*Math.cos(t+i+j);
    n.outer.position.set(x,ground(x,z)-.025,z);env.contact(x,z);n.outer.rotation.y=Math.atan2(pos.x-x,pos.z-z);
    n.outer.scale.setScalar((r.boss?.51:.29)/Math.max(.8,n.size||1));F('idleAnim')(n,t);n.anims?.forEach(f=>f(t))
   })
  }
 }
 function frame(t,d,aspect,renderer){
  const has=(...names)=>+names.some(n=>keys.has(n)),k=1-Math.exp(-7*d);
  const target=marks[focus],delta=dist(focus);
  let turn=has('q','a','arrowleft')-has('d','arrowright')-sx;
  let push=has('z','w','arrowup')-has('s','arrowdown')+sy;
  if(auto&&!pose){
   const angle=Math.atan2(target.x-pos.x,target.z-pos.z)-yaw,angleDiff=Math.atan2(Math.sin(angle),Math.cos(angle));
   turn=clamp(angleDiff*3,-1,1);
   push=Math.max(0,Math.cos(angleDiff))*clamp((delta-1.4)*.85,0,1);
   alt+=(1.25-alt)*k;
   if(delta<1.55&&Math.abs(angleDiff)<.26)auto=false
  }
  if(pose){
   const p=pose,v=marks[p.i],smooth=T.MathUtils.smoothstep;
   p.temps+=d;speed=0;focus=p.i;
   if(p.temps>=1.12){
    endApproach();
    if(active&&ok(p.i)&&O.equipe().length&&!window.Guilde?.pris?.())return entrerCombat(p.i)
   }else if(p.temps<0){
    hud.style.setProperty('--cut',smooth(p.temps,-.14,0))
   }else{
    if(p.cut){
     p.cut=false;p.temps=0;p.yaw=p.angle;p.turn=roll=0;
     const x=v.x-2.65*Math.sin(p.angle),z=v.z-2.65*Math.cos(p.angle);
     p.from.set(x,Math.max(ground(x,z),ground(p.x,p.z))+1.68,z);
     cam.userData.snap=true
    }
    if(hud.style.getPropertyValue('--cut')||p.temps===0)hud.style.setProperty('--cut',1-smooth(p.temps,0,.18));
    const u=smooth(p.temps,0,.82),descent=smooth(p.temps,.04,.84);
    yaw=p.yaw+p.turn*smooth(p.temps,0,.6);roll*=1-k;
    pos.x=p.from.x+(p.x-p.from.x)*u;pos.z=p.from.z+(p.z-p.from.z)*u;
    const floor=ground(pos.x,pos.z);
    pos.y=floor+Math.max(.41,p.from.y-floor)*(1-descent)+.012*descent;
    alt=pos.y-floor;
   }
  }else{
   // Amortir le lacet manuel, sans retarder la correction de cap du guidage.
   turn=clamp(turn,-1,1);push=clamp(push,-1,1);
   steering=auto||reduce?turn:steering+(turn-steering)*(1-Math.exp(-13*d));
   yaw+=steering*d*2.15;roll+=(steering*.32-roll)*k;
   speed+=(push*4.85-speed)*k;
   alt=clamp(alt+(has(' ')-has('shift')+up)*d*3,.45,10);
   const dx=Math.sin(yaw),dz=Math.cos(yaw);
   pos.x=clamp(pos.x+dx*d*speed,-56,56);pos.z=clamp(pos.z+dz*d*speed,-26,26);
   const floor=ground(pos.x,pos.z);
   let y=floor+alt;
   for(let j=1;j<=4;j++){const h=j*.18*speed;y=Math.max(y,ground(pos.x+dx*h,pos.z+dz*h)+alt-.3*j)}
   pos.y=Math.max(floor+.41,pos.y+(y-pos.y)*k);
  }
  const dx=Math.sin(yaw),dz=Math.cos(yaw);
  const min=scan();
  if(!pose&&!auto&&min<1.95&&ok(nearest))focus=nearest;
  const regionId=region(focus),rec=record(focus),can=ok(focus);
  ready=focus===nearest&&min<2&&can&&pos.y-ground(marks[nearest].x,marks[nearest].z)<2.95;
  const n=clamp(Math.round(pos.x/34)+1,0,2);
  setText(area,['Falaises de la Caverne','Côte des Brisants','Terres volcaniques'][n]);
  setText(weather,env.weather(t,pos,reduce));
  const next=nextIndex(),replay=ready&&focus!==next;
  if(nextBtn.hidden!==(next<0))nextBtn.hidden=next<0;
  setText(mission,next<0?'Côte et Volcan terminés':(region(next)===1?'Côte':'Volcan')+' · '+(next%30+1)+'/30 · '+record(next).t);
  setText(stateText,pose?'Atterrissage · '+rec.t:replay?'À proximité · '+rec.t:ready?'À portée · E pour combattre':auto?'Vol guidé · '+rec.t:'Prochaine rencontre');
  if(fightBtn.hidden!==!replay)fightBtn.hidden=!replay;setText(pilotBtn,auto?'Arrêter':'Vol guidé');
  const flare=pose?T.MathUtils.smoothstep(pose.temps,.28,.66)*(1-T.MathUtils.smoothstep(pose.temps,.66,.85)):0;
  m.outer.position.copy(pos);m.outer.rotation.set(-.19*flare,yaw,roll,'YXZ');
  m.outer.scale.setScalar(.209/Math.max(.7,m.size||1));m.fly=pose&&pose.temps>=.78?0:1;
  // La garde au sol ne modifie que la pose. Conserver la trajectoire du pilote.
  const garde=1-T.MathUtils.smoothstep(alt,.10,.55);
  F('idleAnim')(m,t,null,garde);
  wing.forEach((buddy,i)=>{
   const side=i?-1:1,phase=t*.46+i*3.14;
   const x=pos.x+dx*4.8+side*dz*(3.25+Math.cos(phase)),z=pos.z+dz*4.8-side*dx*(3.25+Math.cos(phase));
   const b=buddy.outer;
   const y=Math.max(pos.y+1.6+.49*Math.sin(phase),ground(x,z)+1.85);
   tmp.set(x,y,z);
   if(cam.userData.snap)b.position.copy(tmp);else b.position.lerp(tmp,1-Math.exp(-d*1.52));
   b.position.y=Math.max(b.position.y,ground(b.position.x,b.position.z)+1.16);
   b.scale.setScalar(.155/Math.max(.7,buddy.size||1));b.rotation.set(0,yaw+.33*Math.sin(phase),roll*.8+Math.sin(phase)*.13,'YXZ');
   F('idleAnim')(buddy,t,null,reduce?null:0)
  });
  crowd(t);
  // Maintain the shoulder framing as the viewport narrows. Look down more at altitude.
  const wide=T.MathUtils.smoothstep(aspect,.58,1.42),height=T.MathUtils.smoothstep(alt,1.6,9);
  const approach=pose?T.MathUtils.smoothstep(pose.temps,0,.86):0;
  const back=3.14-.52*wide+.31*height-approach*.77,offset=.44+.82*wide;
  view.set(pos.x-dx*back-dz*offset,pos.y+1.53+1.35*height-.65*approach,pos.z-dz*back+dx*offset);
  view.y=Math.max(view.y,ground(view.x,view.z)+1.16);
  const snap=cam.userData.snap;
  if(snap){cam.position.copy(view);cam.userData.snap=false}else cam.position.lerp(view,1-Math.exp(-d*11));
  cam.position.y=Math.max(cam.position.y,ground(cam.position.x,cam.position.z)+.75);
  tmp.set(pos.x+dx*1.38-dz*offset*.21,pos.y+.49-.47*height,pos.z+dz*1.38+dx*offset*.21);
  if(snap)aim.copy(tmp);else aim.lerp(tmp,1-Math.exp(-d*19));
  const fov=reduce?59:59+Math.round(Math.abs(speed)*10)*.1;if(cam.aspect!==aspect||cam.fov!==fov){cam.fov=fov;cam.aspect=aspect;cam.updateProjectionMatrix()}cam.lookAt(aim);
  if(!reduce)cam.rotateZ(roll*.095);
  cam.updateMatrixWorld();env.center(cam.position);
  const v=marks[focus];env.aimAt(v,can,rec?.boss,dist(focus));tmp.copy(v);tmp.y=ground(v.x,v.z)+1.43;tmp.project(cam);
  const behind=tmp.z>1||tmp.z< -1;
  marker.style.left=clamp(50+tmp.x*50,13,87)+'%';marker.style.top=clamp(50-tmp.y*50,26,74)+'%';
  setText(label,behind?'Derrière toi':can?(rec?.boss?'Boss':'Patrouille'):'Verrouillé');
  a.sea.material.uniforms.time.value=reduce?0:t;
  renderer.setRenderTarget(null);renderer.render(scene,cam)
 }
 return {get position(){return started?pos:null},get active(){return active},start,stop,key,frame,dispose,pilot,fight,advance}
}};
function landscape(T,a,g,low){
 const {H,world}=a,fog=new T.FogExp2(0xa6c8cf,.049),sky=new T.Color(0xaccfe2);
 const light=new T.HemisphereLight(0xc9e5ff,0xa0846d,.82);g.add(light);
 const sun=a.scene.children.find(o=>o.isDirectionalLight),sea=a.sea.material.uniforms;
 const original=sun&&{color:sun.color.clone(),power:sun.intensity,position:sun.position.clone()};
 function restore(){
  if(sun){sun.position.copy(original.position);sun.color.copy(original.color);sun.intensity=original.power}
  if(sea.airDensity)sea.airDensity.value=0
 }
 // Inland, coastal, volcanic, then overcast colors. All share the same horizon.
 const colors=(...values)=>values.map(v=>new T.Color(v));
 const horizons=colors(0xd0dedb,0xb7dfe9,0xf5c299,0x8e9faa);
 const zeniths=colors(0x3973ac,0x146ba6,0x625e84,0x394961);
 const keys=colors(0xffedc3,0xfff3d9,0xffae72,0xd5e2ef);
 const fills=colors(0xb9dbff,0xbce9ff,0xd0bdd5,0xaac0d8);
 const zenith={value:new T.Color()},ash={value:0},horizon={value:fog.color};
 const time={value:0},rain={value:0},materials=new Set(),textures=new Set();
 const mesh=(geo,mat)=>{const o=new T.Mesh(geo,mat);g.add(o);materials.add(mat);return o};
 // Tileable noise with mipmaps keeps distant cloud banks stable on small screens.
 const noise=new Uint8Array(128*128*4);
 let seed=814;
 for(let i=0;i<noise.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;noise[i]=seed>>>24}
 const field=new T.DataTexture(noise,128,128,T.RGBAFormat);
 field.wrapS=field.wrapT=T.RepeatWrapping;field.generateMipmaps=true;
 field.magFilter=T.LinearFilter;field.minFilter=T.LinearMipmapLinearFilter;field.needsUpdate=true;textures.add(field);
 const dome=mesh(new T.SphereGeometry(130,32,14),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{time,rain,ash,zenith,horizon,field:{value:field}},vertexShader:`
 varying vec3 d;
 void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 d;uniform float time,rain,ash;
 uniform vec3 zenith,horizon;uniform sampler2D field;
 float n(vec2 p){return texture2D(field,p/128.).r;}
 void main(){vec3 v=normalize(d);float h=max(0.,v.y);
 vec3 c=mix(horizon,zenith,1.-exp(-3.9*h));
 float sun=clamp(dot(v,normalize(vec3(.48,.25,1.))),0.,1.);
 vec3 gold=vec3(1.,.75,.41)*(1.-rain);
 c+=gold*(.27*pow(sun,9.)+.38*pow(sun,95.)+1.1*smoothstep(.99965,.99987,sun));
 vec2 u=v.xz/(h+.12)+vec2(time*.016,0.);
 float base=n(u*1.46);
 float cloud=.53*base+.26*n(u*3.23)+.14*n(u*7.51)+.07*n(u*17.4);
 float cover=smoothstep(.48,.64,cloud+.21*rain)*smoothstep(.012,.13,h);
 vec3 shade=mix(vec3(.60,.71,.83),vec3(.65,.48,.47),ash);
 vec3 lit=mix(vec3(1.,.98,.93),shade,smoothstep(.55,.88,cloud+.09*base));
 lit=mix(lit,vec3(.74,.79,.84)-.43*base,rain);
 c=mix(c,lit+gold*pow(sun,28.)*.53,cover*.94);
 gl_FragColor=vec4(mix(horizon,c,smoothstep(0.,.05,h)),1.);}`}));
 dome.renderOrder=900;
 const land=world.children[0],old=land.material,soil=old.clone();
 const grain=new T.TextureLoader().load('img/decors/foret-sol-1024.webp');grain.wrapS=grain.wrapT=T.RepeatWrapping;textures.add(grain);
 soil.onBeforeCompile=sh=>{
  sh.uniforms.grain={value:grain};sh.uniforms.airTime=time;
  sh.vertexShader='varying vec3 groundPos;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngroundPos=position;');
  sh.fragmentShader='varying vec3 groundPos;uniform sampler2D grain;uniform float airTime;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 p=groundPos.xz+.29*groundPos.y;
   p+=.135*sin(p.yx*7.)+.027*sin(p.xy*24.);
   float value=dot(texture2D(grain,p*.68).rgb,vec3(.333));
   vec3 face=normalize(cross(dFdx(groundPos),dFdy(groundPos)));
   float slope=1.-abs(face.y);
   float crag=smoothstep(.055,.32,slope);
   float fault=groundPos.y*13.+groundPos.x*1.8+groundPos.z*.9+value*4.+1.9*sin(groundPos.x*2.+groundPos.z)+.75*sin(groundPos.z*4.-groundPos.y*2.);
   float seams=smoothstep(.62,1.,sin(fault))*(1.-smoothstep(.5,3.,fwidth(fault)));
   float wetSand=1.-smoothstep(.015,.23,groundPos.y+.055*(value-.5));
   diffuseColor.rgb*=.71+value*.93;
   diffuseColor.rgb*=1.-crag*(.09+.17*seams)-.35*wetSand;
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.69,.85,.66),.48*crag*(1.-smoothstep(2.,5.,groundPos.y))*step(groundPos.x,17.));
   diffuseColor.rgb*=.93+.13*sin(p.x*.9+sin(p.y*.8)+airTime*.25);
  `)
 };
 land.material=soil;
 // Crossed foliage cards use the village's cached needle and leaf textures.
 for(const source of world.children.filter(o=>o.name==='fir'||o.name==='oak')){
  const fir=source.name==='fir',p=[],uv=[];
  for(let i=0;i<(fir?6:4);i++){
   const angle=i*2.4,dx=Math.cos(angle),dz=Math.sin(angle);
   for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
    const l=fir?u*1.35-.13:(u-.5)*2.6,w=fir?(v-.5)*1.13:(v-.5)*2.24;
    p.push(l*dx-w*dz,fir?.44-l*.63+w*.28:w,l*dz+w*dx);uv.push(u,v)
   }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({map:Caverne.outils.F(fir?'needleT':'leafT')(),alphaTest:.25,side:T.DoubleSide,roughness:.96});
  mat.onBeforeCompile=sh=>{
   AtlasAventure.devant(sh);
   sh.uniforms.breeze=time;
   sh.vertexShader='uniform float breeze;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 root=instanceMatrix[3].xyz;
    float gust=sin(breeze*1.65+dot(root.xz,vec2(.85,.44)))+.34*sin(breeze*3.1+root.z*2.);
    transformed.x+=.051*gust*length(position.xz);
    transformed.y+=.028*gust*position.x;
   `);
  };
  const trees=new T.InstancedMesh(geo,mat,source.count);
  trees.instanceMatrix.array.set(source.instanceMatrix.array);
  const c=new T.Color();for(let i=0;i<source.count;i++){source.getColorAt(i,c);trees.setColorAt(i,c.multiplyScalar(1.82+.37*Math.sin(i*1.78)+.21*Math.cos(i*.38)))}
  trees.frustumCulled=false;g.add(trees);materials.add(mat)
 }
 // Sparse grass in sheltered parts of the islands.
 const tuft=new T.PlaneGeometry(1,1);
 // Warm tips and shaded roots, interpolated across the four shared vertices.
 const tip=[1.24,1.16,.94],base=[.38,.49,.42];
 tuft.setAttribute('color',new T.Float32BufferAttribute([...tip,...tip,...base,...base],3));
 const blades=new T.InstancedMesh(tuft,new T.MeshStandardMaterial({vertexColors:true,alphaTest:.4,map:Caverne.outils.F('grassT')(),side:T.DoubleSide}),low?1100:3500);
 const o=new T.Object3D(),c=new T.Color();let count=0;
 for(let j=0;j<blades.count*5&&count<blades.count;j++){
  const x=-48+Math.random()*61,z=Math.random()*36-18,h=H(x,z);
  if(h<.43||h>5.3)continue;
  const r=.21+Math.random()*.38;o.position.set(x,h+r*.24,z);o.rotation.y=j*2.39;o.scale.set(r*1.6,r,1);o.updateMatrix();
  blades.setMatrixAt(count,o.matrix);blades.setColorAt(count++,c.set(j%3?'#98ac61':'#537039'))
 }
 blades.material.onBeforeCompile=shader=>{
  shader.uniforms.windTime=time;
  shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
   vec2 root=instanceMatrix[3].xz;
   float gust=sin(dot(root,vec2(.57,.34))+windTime*1.83);
   transformed.x+=uv.y*uv.y*(.18*gust+.06*sin(root.x*3.+windTime*4.2));
  `);
 };
 blades.count=count;blades.frustumCulled=false;g.add(blades);materials.add(blades.material);
 const water=new T.MeshStandardMaterial({color:0x50becb,roughness:.22,side:T.DoubleSide});
 const rock=new T.MeshStandardMaterial({color:0x68574b,roughness:1});
 rock.onBeforeCompile=sh=>{
  AtlasAventure.devant(sh);
  sh.vertexShader='varying vec3 stoneP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstoneP=position;');
  sh.fragmentShader='varying vec3 stoneP;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  vec3 p=stoneP*18.;
  float vein=sin(p.x+sin(p.z+p.y))*sin(p.y*2.+sin(p.x*3.));
  diffuseColor.rgb*=1.24+.32*vein+.17*sin(p.z*4.+p.x)*sin(p.y*8.);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.14,.05),smoothstep(.2,.6,stoneP.y+vein*.12));
  `)
 };
 const dark=new T.MeshBasicMaterial({color:0x120e13});
 for(const [x,z] of [[-36,-6],[-39,6],[32,5]]){
  const y=H(x,z),mouth=mesh(new T.CircleGeometry(1,20),dark);mouth.position.set(x,y+.4,z);mouth.scale.set(1.05,1.43,1);
  for(let k=0;k<11;k++){
   const angle=Math.PI*k/10,b=mesh(new T.DodecahedronGeometry(.66,0),rock);
   b.position.set(x+Math.cos(angle)*1.22,y+.18+Math.sin(angle)*1.78,z+.09);b.rotation.set(angle,.43*k,.12*k)
  }
 }
 // Entrance of the first encounter faces out to sea.
 const gate=new T.Group();g.add(gate);const entry=a.marks[0],az=Math.atan2(12.8,14.6);
 const gx=entry.x+1.24,gz=entry.z+1.53;gate.position.set(gx,H(gx,gz)-.37,gz);gate.rotation.y=Math.PI+az;
 const door=mesh(new T.CircleGeometry(1,32),dark);gate.add(door);door.scale.set(1.09,1.56,1);door.position.set(0,.27,.12);
 for(let i=0;i<17;i++){
  const u=i/16*Math.PI,b=mesh(new T.DodecahedronGeometry(.72,1),rock);gate.add(b);
  b.position.set(1.53*Math.cos(u),.14+1.81*Math.sin(u),-.12+.11*Math.cos(i));
  b.rotation.set(i,2*i,.56*i);
  b.scale.set(1.16+.31*Math.cos(i*3.7),1.12+.32*Math.sin(i*1.9),1.04+.36*Math.cos(i*1.8))
 }
 // Recessed iron gate, stone voussoirs and a brass keystone.
 const brass=new T.MeshStandardMaterial({color:0xb88640,metalness:.48,roughness:.44});
 const blocks=new Map(),piece=new T.Object3D();
 const iron=new T.MeshStandardMaterial({color:0x494044,metalness:.42,roughness:.55});
 function block(x,y,z,w,h,d,m,angle=0){
  if(!blocks.has(m))blocks.set(m,[]);piece.position.set(x,y,z);
  piece.scale.set(w,h,d);piece.rotation.z=angle;piece.updateMatrix();
  blocks.get(m).push(piece.matrix.clone());
 }
 block(0,-.52,.15,2.14,1.66,.09,dark);
 for(const side of [-1,1])block(side*1.08,-.48,.61,.34,1.65,.42,rock);
 for(let i=0;i<13;i++){
  const a=(i+.5)*Math.PI/13;
  block(1.08*Math.cos(a),.24+1.48*Math.sin(a),.61,.3,i===6?.54:.32,.42,i===6?brass:rock,a-Math.PI*.5)
 }
 for(let i=-4;i<=4;i++){
  const top=.24+1.46*Math.sqrt(1-(i*.21)**2);
  block(i*.22,(top-1.32)/2,.33,.049,top+1.32,.075,iron);
  block(i*.22,.54,.42,.065,.061,.061,brass)
 }
 for(const y of [.5,1.03])block(0,y,.38,y>.6?1.84:2.08,.094,.084,iron);
 for(const [mat,matrices] of blocks){
  const group=new T.InstancedMesh(new T.BoxGeometry(),mat,matrices.length);
  matrices.forEach((matrix,i)=>group.setMatrixAt(i,matrix));
  group.frustumCulled=false;gate.add(group);materials.add(mat);
 }
 const ember=new T.MeshBasicMaterial({color:0xffae38});
 for(const s of [-1,1]){
  const lamp=mesh(new T.IcosahedronGeometry(.114,1),ember);gate.add(lamp);lamp.position.set(s*1.16,.94,.81);
  const post=mesh(new T.CylinderGeometry(.052,.08,1.3,6),dark);gate.add(post);post.position.set(s*1.16,.26,.81);
  const light=new T.PointLight(0xff7622,2.1,2.2);light.position.copy(lamp.position);gate.add(light)
 }
 const stream=[],foam=[];
 for(let i=0;i<=105;i++){
  const z=-2+i*.2,x=2.6+Math.sin(z*.61)*.9;
  for(const s of [-1,1]){
   const X=x+s*.39;
   stream.push(X,Math.max(.02,H(X,z)+.065),z)
  }
  if(i)foam.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1)
 }
 const bed=new T.BufferGeometry();bed.setAttribute('position',new T.Float32BufferAttribute(stream,3));bed.setIndex(foam);bed.computeVertexNormals();mesh(bed,water);
 const fall=mesh(new T.PlaneGeometry(1.2,1,16,2),new T.ShaderMaterial({transparent:true,side:T.DoubleSide,uniforms:{time},
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 v;uniform float time;void main(){float f=sin(v.x*91.+sin(v.y*14.+time*6.));gl_FragColor=vec4(.62+.25*f,.87,1.,.62+.23*f);}' }));
 const high=H(2.6,-2)+1.55;fall.position.set(2.6,high-.8,-2);fall.scale.y=1.65;
 for(let j=0;j<8;j++){
  const b=mesh(new T.DodecahedronGeometry(.65,0),rock);b.position.set(2.6+Math.cos(j*2.7)*.85,high-.94,-2.62-.26*Math.sin(j));b.scale.y=1.65;b.rotation.y=j
 }
 // Drifting, depth-tested mist at different elevations along the coastline.
 const veil=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{time,rain,horizon},
 vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
 fragmentShader:`varying vec3 w;uniform float time,rain;uniform vec3 horizon;
 void main(){
  float d=distance(w,cameraPosition);
  vec2 p=w.xz*.44+vec2(time*.061,w.y*.39);
  float f=.5+.24*sin(p.x+sin(p.y))+.21*sin(p.y*1.4+sin(p.x*1.2));
  gl_FragColor=vec4(horizon,f*smoothstep(3.,16.,d)*(1.-smoothstep(27.,55.,d))*(.046+.083*rain));
 }`});
 for(let i=0;i<(low?4:9);i++){
  const layer=mesh(new T.PlaneGeometry(158,94),veil);layer.rotation.x=-Math.PI*.5;layer.position.y=.6+i*.54;
 }
 const shadowMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{opacity:{value:.63}},
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform float opacity;varying vec2 v;void main(){gl_FragColor=vec4(.035,.035,.065,opacity*(1.-smoothstep(.04,.5,length(v-.5))));}'});
 const shadow=mesh(new T.PlaneGeometry(1,1,6,6).rotateX(-Math.PI/2),shadowMat.clone());
 // Projeter la tache sur les triangles du terrain, sans traverser les pentes.
 function projectShadow(o,x,z,size){
  const p=o.geometry.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,Math.max(-.02,H(x+p.getX(i)*size,z+p.getZ(i)*size))+.018);
  o.scale.set(size,1,size);o.position.set(x,0,z);o.frustumCulled=false;p.needsUpdate=true
 }
 const drops=new Float32Array((low?200:520)*6);
 for(let i=0;i<drops.length;i+=6){
  const x=Math.random()*17-8.5,y=Math.random()*12,z=Math.random()*17-8.5;
  drops.set([x,y,z,x+.024,y-.19,z],i)
 }
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.BufferAttribute(drops,3));
 const lines=new T.LineSegments(geom,new T.LineBasicMaterial({color:0xd9ecff,transparent:true,opacity:.35}));g.add(lines);materials.add(lines.material);
 const spots=Array.from({length:8},()=>mesh(new T.PlaneGeometry(1,1,6,6).rotateX(-Math.PI/2),shadowMat));
 let spot=0;
 const signal=mesh(new T.CylinderGeometry(.63,.24,5.6,24,1,true),new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  uniforms:{time,tint:{value:new T.Color()},power:{value:0}},
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;uniform vec3 tint;uniform float power,time;
   void main(){
    float glint=pow(.5+.5*cos(v.x*50.2655+time*1.6+v.y*3.),9.);
    float ring=pow(.5+.5*cos(v.y*15.-time*2.),18.);
    float f=(1.-smoothstep(.0,1.,v.y))*(.105+.32*glint+.16*ring);
    gl_FragColor=vec4(tint,power*f);
   }`
 }));
 function aimAt(v,can,boss,distance){
  // Fade the distant beacon as the patrol comes into view.
  const power=can?T.MathUtils.smoothstep(distance,3.4,10):0;
  signal.visible=power>0;
  if(!signal.visible)return;
  signal.position.set(v.x,Math.max(0,H(v.x,v.z))+2.8,v.z);
  signal.material.uniforms.tint.value.set(boss?0xff653b:0xffdd83);
  signal.material.uniforms.power.value=power;
 }
 return {sky,fog,aimAt,restore,center(p){dome.position.copy(p)},beginActors(){spot=0;spots.forEach(s=>s.visible=false)},contact(x,z){
  const o=spots[spot++];if(!o)return;o.visible=true;
  projectShadow(o,x,z,1)
 },weather(t,pos,reduced){
  time.value=reduced?0:t;
  const smooth=T.MathUtils.smoothstep,coast=smooth(pos.x,-27,-7),lava=smooth(pos.x,7,27);
  const wet=reduced?0:smooth(Math.sin(t*.078+pos.x*.045),.34,.9);
  rain.value=wet;ash.value=lava;
  const blend=(color,p)=>color.copy(p[0]).lerp(p[1],coast).lerp(p[2],lava).lerp(p[3],wet);
  blend(fog.color,horizons);blend(zenith.value,zeniths);blend(light.color,fills);
  fog.density=(.030-.005*coast+.010*lava+.024*wet)*(1-.18*smooth(pos.y,3,11));
  sky.copy(fog.color);
  if(sea.airDensity&&sea.airHorizon){sea.airDensity.value=fog.density;sea.airHorizon.value.copy(fog.color)}
  if(sun){
   blend(sun.color,keys);sun.intensity=2.24-.12*lava-1.42*wet;
   sun.position.set(24,33-9*lava,50)
  }
  light.intensity=.82+.42*wet;
  lines.visible=wet>.02;lines.material.opacity=.39*wet;lines.position.set(pos.x,pos.y-4,pos.z);
  if(lines.visible){
   for(let i=1;i<drops.length;i+=6){drops[i]=((i*1.77-t*7)%12+12)%12;drops[i+3]=drops[i]-.16}
   geom.attributes.position.needsUpdate=true
  }
  const h=Math.max(0,pos.y-Math.max(0,H(pos.x,pos.z)));
  shadow.material.uniforms.opacity.value=.72/(1+h*.62);
  projectShadow(shadow,pos.x,pos.z,.9+h*.19);
  return wet>.45?'Pluie · Vol libre':wet>.05?'Brume · Vol libre':'Éclaircies · Vol libre'
 },dispose(){
  land.material=old;soil.dispose();textures.forEach(t=>t.dispose());g.traverse(o=>{if(o.isInstancedMesh)o.dispose?.();o.geometry?.dispose()});materials.forEach(m=>m.dispose())
 }}
}
})();
