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
 if(E.ch===1||hidden||E.cine||E.eq||!document.querySelector('[data-x="cav:atlas"]')){if(pet)pet.m.outer.visible=false;return}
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
 function relief(x,z){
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
 // Ombres des crêtes et occlusion des ravines, calculées une fois sur la grille.
 const stride=land.parameters.widthSegments+1,step=132/(stride-1);
 const rows=land.parameters.heightSegments,sz=82/rows;
 for(let i=0;i<pos.count;i++)pos.setY(i,relief(pos.getX(i),pos.getZ(i)));
 // Même diagonale que PlaneGeometry, y compris sur la grille mobile plus espacée.
 function H(x,z){
  const u=clamp((x+66)/step,0,stride-1),v=clamp((z+41)/sz,0,rows);
  const i=Math.min(stride-2,Math.floor(u)),j=Math.min(rows-1,Math.floor(v)),n=i+j*stride;
  const a=u-i,b=v-j,r=pos.getY(n+1),s=pos.getY(n+stride);
  return a+b<=1?pos.getY(n)*(1-a-b)+r*a+s*b:pos.getY(n+stride+1)*(a+b-1)+r*(1-b)+s*(1-a)
 }
 // Une terrasse au pied de la patrouille, raccordée aux pentes et hors d'eau.
 const marks=[],road=[],chimneys=[],windows=[],roofs=[];
 for(let ch=0;ch<3;ch++)for(let i=0;i<30;i++){
  const j=i%10,k=Math.floor(i/10),z=((k%2?9-j:j)-4.5)*3.25;
  const x=(ch-1)*34+(k-1)*6.55+Math.sin(i*.94)*.85;
  if(ch){
   const y=Math.max(.26,H(x,z));
   for(let b=Math.floor((z+39)/sz);b<=(z+43)/sz;b++)
    for(let a=Math.floor((x+64)/step);a<=(x+68)/step;a++){
     const n=a+b*stride,d=Math.hypot(pos.getX(n)-x,pos.getZ(n)-z);
     if(d<1.88)pos.setY(n,mix(y,pos.getY(n),T.MathUtils.smoothstep(d,low?1.18:1.04,1.88)))
    }
  }
  marks.push(new V(x,Math.max(.22,H(x,z))+.36,z));
 }
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),h=pos.getY(i),k=clamp(Math.round(x/34)+1,0,2),p=palettes[k];
  if(h<-.45||Math.abs(x)>56||Math.abs(z)>35){ecume.toArray(cols,i*3);continue}
  const alt=h+.32*detail(x+17,z+31);
  const cuts=[0,.85,1.9,4.2,7.2],j=alt<.85?0:alt<1.9?1:alt<4.2?2:3;
  color.copy(p[j]).lerp(p[j+1],clamp((alt-cuts[j])/(cuts[j+1]-cuts[j]),0,1));
  const west=pos.getY(i-1),east=pos.getY(i+1),north=pos.getY(i-stride),south=pos.getY(i+stride);
  const slope=Math.hypot(east-west,south-north)/step*.5;
  const hollow=clamp((west+east+north+south-4*h)/step,0,1);
  let shade=0;
  for(let n=2;n<10/step;n*=2){
   const rise=pos.getY(i-n+stride*n/2)-h;
   shade=Math.max(shade,clamp(rise/(step*n)-.78,0,1));
  }
  const seam=Math.sin(h*9+.5*x+2.3*noise(x*.7,z*.6));
  const cliff=clamp((slope-.44)*.98,0,.92);
  color.lerp(k===2?fauve:gris,cliff);
  color.multiplyScalar((1-.22*hollow-.29*shade)*(1+cliff*(.12*seam-.19)));
  if(h<.24)color.lerp(ecume,clamp((.24-h)*1.8,0,.65));
  if(k===2&&crater(x,z)<2)color.set('#fe6121');
  color.multiplyScalar(1.03+.16*salt(i,32)+.12*detail(x*3,z*3));color.toArray(cols,i*3);
 }
 land.setAttribute('color',new T.BufferAttribute(cols,3));land.computeVertexNormals();
 mesh(land,new T.MeshStandardMaterial({vertexColors:true,roughness:.97}));
 const sea=mesh(new T.PlaneGeometry(340,300),new T.ShaderMaterial({uniforms:{time:{value:0},airHorizon:{value:new C()},airDensity:{value:0}},vertexShader:`
 varying vec3 seaP;void main(){seaP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(seaP,1.);}`,
 fragmentShader:`varying vec3 seaP;uniform float time,airDensity;uniform vec3 airHorizon;uniform sampler2D coast;uniform vec2 coastScale;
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
 vec2 uv=seaP.xz/vec2(132.,82.)+.5;
 float level=texture2D(coast,uv*coastScale+(1.-coastScale)*.5).r;
 // Fade the coastline before the texture edge can stretch into open water.
 vec2 extent=abs(uv-.5);
 level*=1.-smoothstep(.456,.5,max(extent.x,extent.y));
 float nearShore=smoothstep(.15,.51,level);
 float curl=sin(38.*level-time*2.+.48*w+.27*ripple);
 float surf=smoothstep(.71,.99,curl)*nearShore;
 c=mix(c,vec3(.015,.51,.47),nearShore*.71);
 c=mix(c,vec3(.57,.72,.53),smoothstep(.34,.52,level+.013*ripple)*.48);
 c+=vec3(.93,1.,.92)*(surf*.44+smoothstep(.43,.525,level+.019*w+.009*ripple)*.39);
 vec3 eye=normalize(cameraPosition-seaP);
 vec3 normalSea=normalize(vec3(.085*w+.041*ripple,1.,.077*wave+.034*w));
 float gleam=max(0.,dot(reflect(-eye,normalSea),normalize(vec3(.48,.25,1.))));
 c+=vec3(1.,.86,.51)*(.7*pow(gleam,58.)+2.2*pow(gleam,440.));
 c=mix(c,vec3(.61,.76,.81),smoothstep(17.,64.,distance(cameraPosition,seaP))*(1.-smoothstep(31.,76.,cameraPosition.y)));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <encodings_fragment>
 if(airDensity>0.)gl_FragColor.rgb=mix(gl_FragColor.rgb,airHorizon,1.-exp(-pow(distance(cameraPosition,seaP)*airDensity,2.)));
 }`.replace('#include <encodings_fragment>',T.ShaderChunk.colorspace_fragment?'#include <colorspace_fragment>':'#include <encodings_fragment>')}));
 sea.rotation.x=-Math.PI*.5;sea.position.y=-.02;
 const pine=[],trunks=[],broad=[],timber=[],boulder=[],stone=[],tile=[],trail=[],boss=[],embers=[];
 const route=new T.CatmullRomCurve3(marks,false,'centripetal');
 for(let i=0;i<=89*8;i++){
  const v=route.getPoint(i/(89*8));v.y=Math.max(.12,H(v.x,v.z))+.22;road.push(v);
  if(i%8===0){
   const b=i%80===72;
   (b?boss:trail).push([v.x,v.y+.12,v.z,b?.91:.42,b?.52:.29,b?.91:.42,b?'#ffd477':'#fff1c6']);
   if(b)for(let k=0;k<6;k++){const a=k*TAU/6,h=1+rand()*1.7;
    const X=v.x+Math.sin(a),Z=v.z+Math.cos(a),base=Math.min(v.y-.3,H(X,Z)-.16),top=v.y+h;
    stone.push([X,(top+base)*.5,Z,.51,top-base,.51,'#99836b',a]);
    stone.push([X,top-.08,Z,.62,.15,.62,'#59493e',a]);
    for(const s of [-1,1]){
     timber.push([X+s*.26*Math.cos(a),top-.38,Z-s*.26*Math.sin(a),.05,.64,.59,'#715641',a]);
     windows.push([X+s*.26*Math.sin(a),top-.38,Z+s*.26*Math.cos(a),.075,.23,.024,'#ffb451',a]);
    }
    for(const s of [-1,1]){
     timber.push([X+s*.24*Math.sin(a),top-.38,Z+s*.24*Math.cos(a),.115,.3,.039,'#422c28',a]);
     timber.push([X+s*.24*Math.cos(a),top-.78,Z-s*.24*Math.sin(a),.066,.79,.55,'#735949',a]);
    }
    const mid=a+Math.PI/6,mx=v.x+.866*Math.sin(mid),mz=v.z+.866*Math.cos(mid);
    if(k%3!==0){
     const foot=Math.min(base,H(mx,mz)-.27),ledge=v.y+.81;
     stone.push([mx,(foot+ledge)/2,mz,1,ledge-foot,.24,'#857365',mid]);
     for(const offset of [-.25,0,.25])stone.push([mx+offset*Math.cos(mid),ledge+.078,mz-offset*Math.sin(mid),.14,.16,.26,'#9b8669',mid]);
    }
    tile.push([X,top+.36,Z,.51,.8,.51,v.x>17?'#4b3546':v.x< -17?'#384f62':'#8c3930',a+Math.PI/4])}
  }else if(i%2===0)trail.push([v.x,v.y,v.z,.152,.19,.152,'#efca79']);
 }
 const close=(x,z)=>marks.some(v=>(v.x-x)**2+(v.z-z)**2<1.75);
 const villages=marks.filter((_,i)=>i%10===4||i%10===7);
 for(let j=0;j<(low?2400:5600);j++){
  const x=(rand()-.5)*103,z=(rand()-.5)*45,y=H(x,z);
  if(y<.28||close(x,z)||villages.some(v=>(x-v.x-2.55)**2+(z-v.z)**2<4.84))continue;
  const r=.31+rand()*.82;
  if(x>17||y>6.3||rand()<.16){
   const bed=noise(x*.44,z*.37),volcanic=x>17;
   const rock=volcanic?['#322d39','#503b42','#81503e']:['#55565a','#847d70','#aaa492'];
   boulder.push([x,y,z,r*(.58+.42*bed),r*(volcanic?.44+1.3*bed:.42+.42*bed),r*.65,rock[bed<.37?0:bed<.67?1:2],bed*4+.52*r]);
  }
  else{
   const h=r*(x< -17?1.8:1.32)*(.88+.13*Math.cos(x*7+z));
   trunks.push([x,y+h*.15,z,r*.085,h*.62,r*.085,'#57412d']);
   if(x< -17||rand()<.28){
    const c=rand()<.55?'#215543':'#386c54';
    for(let b=0;b<3;b++)pine.push([x+.035*b,y+h*(.35+.2*b),z,r*(.48-.08*b),h*.53,r*(.465-.08*b),c])
   }else{
    for(let b=0;b<(low?2:3);b++){
     const a=b*2.4+x;
     broad.push([x+.29*r*Math.sin(a),y+h*(.44+b*.106),z+.28*r*Math.cos(a),r*(.45+.06*Math.sin(z)),h*.35,r*.405,['#2d5239','#568142','#799942'][b]])
    }
   }
  }
 }
 // Streets and yards follow the same height field as the flying camera.
 const wells=[],spires=[];
 const earth=new C(),baseColor=new C();
 function lane(x,z,X,Z,width,colour){
  earth.set(colour);
  const dx=X-x,dz=Z-z,d2=dx*dx+dz*dz||1,sz=82/land.parameters.heightSegments;
  for(let j=Math.floor((41+Math.min(z,Z)-width)/sz);j<=(41+Math.max(z,Z)+width)/sz;j++)
   for(let i=Math.floor((66+Math.min(x,X)-width)/step);i<=(66+Math.max(x,X)+width)/step;i++){
    const n=j*stride+i,u=pos.getX(n)-x,v=pos.getZ(n)-z;
    const k=clamp((u*dx+v*dz)/d2,0,1),dist=Math.hypot(u-k*dx,v-k*dz);
    if(dist<width&&pos.getY(n)>.06)baseColor.fromArray(cols,n*3).lerp(earth,.88*(1-dist*dist/(width*width))).multiplyScalar(.92+.14*salt(i,j)).toArray(cols,n*3);
   }
 }
 for(let i=30;i<marks.length;i++){
  const v=marks[i],earth=i<60?'#ad936c':'#866052';
  lane(v.x,v.z,v.x,v.z,1.23,earth);
  if(i%10){const prev=marks[i-1];lane(prev.x,prev.z,v.x,v.z,low?.64:.42,earth)}
 }
 for(const v of villages){
  const phase=salt(Math.floor(v.x*8),Math.floor(v.z*7))*TAU;
  const cx=v.x+2.55,cz=v.z,cy=H(cx,cz),north=cx< -17,lava=cx>17;
  const paving=lava?'#93634d':north?'#96856c':'#bb996d';
  const slate=lava?['#492636','#6e3231','#473344']:north?['#334558','#435967','#5a4841']:['#98432c','#ba6039','#76332c'];
  const wood=lava?'#422527':'#573829',trim=north?'#365764':lava?'#802e25':'#2f6059';
  const count=5+Math.floor(phase*.31),used=[];
  for(let j=0;j<count;j++){
   const yaw=phase+j*TAU/count+.11*Math.sin(j*3.7),sn=Math.sin(yaw),cs=Math.cos(yaw);
   const dist=1.38+.27*Math.cos(4*yaw),x=cx+sn*dist,z=cz+cs*dist;
   if(H(x,z)<.18||close(x,z)||used.some(p=>Math.hypot(p[0]-x,p[1]-z)<1.17))continue;
   const tower=!used.length,variant=(j+Math.floor(phase*3))%4;
   const w=tower?.82:.87+.16*Math.sin(yaw*3),t=tower?1.46+.33*Math.sin(phase):.68+.12*Math.cos(yaw*3)+(variant===1?.37:0);
   const at=(u,b)=>[x+u*cs+b*sn,z-u*sn+b*cs];
   const ground=(u,b)=>H(...at(u,b));
   const corners=[ground(-w*.5,.4),ground(w*.5,.4),ground(w*.5,-.4),ground(-w*.5,-.4)];
   const bottom=Math.min(...corners,H(x,z))-.24,h=Math.max(...corners,H(x,z))+.035;
   if(h-bottom>1.45)continue;
   used.push([x,z]);
   const roof=slate[(j+Math.floor(phase))%3];
   function add(list,u,y,b,W,L,D,c,turn=0,roll=0,pitch=0){
    const [X,Z]=at(u,b);list.push([X,h+y,Z,W,L,D,c,yaw+turn,roll,pitch]);
   }
   const beam=(u,y,b,W,L,D,c=wood,roll=0,pitch=0)=>add(timber,u,y,b,W,L,D,c,0,roll,pitch);
   const glass=(u,y,b,W,L,D)=>add(windows,u,y,b,W,L,D,j%3?'#ffc270':'#ffdd9e');
   lane(cx,cz,...at(0,-.31),low?.78:.49,paving);
   // Englober aussi les creux à mi-mur, sans changer l'implantation du village.
   const toe=Math.min(bottom,ground(0,-.4)-.08,ground(0,.4)-.08,
    ground(-w*.5,0)-.08,ground(w*.5,0)-.08);
   add(stone,0,(toe-h)/2,0,w+.09,h-toe+.09,.81,lava?'#503841':'#756452');
   add(stone,0,t/2,0,w,t,.72,lava?'#956057':north?'#b8aa91':['#e6c699','#c99164','#d8b697'][j%3]);
   beam(0,t-.025,0,w+.13,.09,.87);
   beam(0,t-.086,0,w+.066,.043,.798,'#352623');
   beam(0,.065,0,w+.06,.08,.77);
   for(const s of [-1,1]){
    for(const d of [-1,1])beam(s*(w/2-.018),t/2,d*.346,.073,t,.078);
    beam(s*w*.5,t*.76,0,.048,.045,.74);
    if(tower||variant===1){
     beam(s*w*.5,t*.32,0,.047,.07,.8);
     beam(0,t*.32,s*.365,w,.07,.049);
     for(const d of [-1,1])beam(s*w*.5,t*.87,d*.18,.054,.041,Math.hypot(.31,t*.22),wood,0,d*Math.atan2(t*.22,.31));
    }
    beam(0,t*.76,s*.37,w,.045,.042);
    beam(s*(w/2+.01),t*.52,0,.04,.29,.21);
    glass(s*(w/2+.037),t*.52,0,.022,.2,.125);
    if(!low)beam(s*(w/2+.025),t*.52,0,.055,.21,.019);
    beam(s*(w/2+.03),t*.52-.15,0,.08,.045,.28);
    for(const d of [-1,1]){
     const u=d*w*.3,y=t*.54;
     beam(u,y,s*.375,.18,.25,.04);
     glass(u,y,s*.399,.12,.17,.018);
     {
      if(!low)beam(u,y,s*.416,.017,.19,.018);
      beam(u,y-.13,s*.41,.24,.035,.086);
      beam(u+d*.119,y,s*.39,.057,.22,.036,trim);
      if(!low)beam(u,y+.02,s*.412,.13,.017,.024);
     }
    }
   }
   beam(0,.22,-.39,.23,.46,.066,'#352423');
   beam(0,.46,-.43,.31,.05,.12);
   // Perron maçonné : contremarches pleines ancrées dans la pente.
   const steps=clamp(Math.ceil((h-ground(0,-.58))/.095),1,5);
   const drop=clamp((h-ground(0,-.46-(steps-1)*.084))/steps,.06,.15);
   for(let k=0;k<steps;k++){
    const b=-.46-k*.084,top=.024-drop*k;
    const foot=Math.min(top-.065,ground(-.18,b)-h-.06,ground(.18,b)-h-.06);
    add(stone,0,(foot+top)/2,b,.36,top-foot,.084,'#92806c');
   }
   if(tower){
    const high=t+.36;
    beam(0,t+.05,0,1.04,.12,1);
    beam(0,t+.24,0,.71,.37,.7,'#342829');
    for(const s of [-1,1]){
     glass(0,t+.23,s*.36,.51,.19,.024);
     glass(s*.37,t+.23,0,.024,.19,.51);
     for(const d of [-1,1]){
      beam(s*.41,t+.24,d*.41,.068,.37,.068);
      beam(s*.13,t+.24,d*.38,.038,.29,.04);
      beam(s*.38,t+.24,d*.13,.04,.29,.038);
     }
    }
    beam(0,high+.05,0,1.1,.086,1.08);
    const peak=north?1.28:lava?.72:.91;
    add(spires,0,high+.08+peak/2,0,.76,peak,.76,roof,Math.PI/4);
    beam(0,high+peak+.17,0,.04,.53,.04,'#ba8943');
    beam(.18,high+peak+.33,0,.35,.15,.035,lava?'#df7425':'#ac2620');
   }else{
    // Pignon sur rue pour les échoppes, en retour pour les logis à galerie.
    const cross=variant===2,turn=cross?Math.PI/2:0;
    const span=cross?w+.24:variant===0?1.13:1.02,len=cross?.96:w+.2;
    const pitch=span*((north?.63:lava?.39:.46)+variant*.045);
    const rafter=(u,y,b,W,L,D,tilt=0)=>
     add(timber,cross?b:u,y,cross?-u:b,W,L,D,wood,turn,0,tilt);
    add(roofs,0,t+pitch*.5,0,len,pitch,span,roof,turn);
    rafter(0,t+pitch,0,len+.05,.055,.08);
    for(const s of [-1,1]){
     rafter(0,t,s*span*.5,len+.04,.058,.052);
     rafter(s*(len*.5+.006),t+pitch*.46,0,.038,pitch*.94,.048);
     for(const d of [-1,1])
      rafter(s*(len*.5+.004),t+pitch*.5,d*span*.264,.043,.05,
       Math.hypot(span*.4725,pitch),d*Math.atan2(pitch,span*.4725));
    }
    const flue=pitch+(cross?.07:.18);
    add(stone,.24,t+flue*.5,.08,.147,flue,.16,'#805646');
    beam(.24,t+flue,.08,.19,.065,.2,'#483934');
    if(variant===0){
     // Appentis aval, poteaux posés sur le sol réel.
     for(const side of [-1,1]){
      const u=side*w*.35,base=Math.min(.01,ground(u,.68)-h-.05);
      beam(u,(t*.73+base)/2,.68,.054,t*.73-base,.054);
     }
     beam(0,t*.73,.68,w*.89,.052,.054);
     beam(0,t*.73+.118,.56,w*.96,.058,.46,lava?'#934331':north?'#4b5964':'#af7944',0,.52);
    }
    const [X,Z]=at(.24,.08);chimneys.push([X,h+t+flue+.04,Z]);
    if(variant===1||variant===3){
     const bay=variant===1,front=bay?-.57:-.484,depth=bay?.54:.38;
     const width=bay?w*.6:.26,u=bay?0:-.13,rise=bay?pitch*.56:.21;
     const eave=t+pitch*.46,foot=bay?.49:t;
     add(roofs,u,eave+rise*.5,front+depth*.5,depth+.13,rise,width+.11,roof,Math.PI/2);
     beam(u,(foot+eave)/2,front+depth*.5,width,eave-foot,depth,bay?'#86563a':wood);
     glass(u,eave-.135,front-.01,width*.58,.155,.026);
     beam(u,eave-.135,front-.028,.026,.18,.025);
     if(bay)for(const d of [-1,1]){
      beam(d*width*.45,(foot+eave)/2,front,.042,eave-foot,.04);
      beam(d*width*.45,.34,-.458,.045,.36,.048,wood,0,-.67);
     }
    }
    if(variant===1){
     beam(0,.48,-.52,w,.065,.36);
     beam(0,.71,-.68,w,.034,.04,trim);
     for(let k=-3;k<=3;k++)beam(k*w/7,.6,-.68,.026,.23,.03);
    }else if(variant===2){
     for(const s of [-1,1]){
      const foot=Math.min(0,ground(s*.28,-.7)-h-.05);
      beam(s*.28,(.49+foot)/2,-.7,.035,.49-foot,.035);
     }
     for(let k=-2;k<=2;k++)beam(k*.15,.54,-.54,.15,.042,.46,k%2?trim:'#dfbc85',0,-.29);
    }else if(!low){
     for(const s of [-1,1])beam(s*w*.21,t*.26,.394,.033,t*.5,.038,wood,s*.77);
    }
   }
  }
  if(!used.length||cy<.2)continue;
  lane(cx,cz,cx,cz,1.06,paving);
  lane(cx,cz,v.x,v.z,low?.69:.43,paving);
  if(Math.abs(H(cx+.21,cz)-H(cx-.21,cz))>.25)continue;
  wells.push([cx,cy+.014,cz,.24,.37,.24,'#857462',phase],[cx,cy+.21,cz,.266,.07,.266,'#b3a386',phase],[cx,cy+.248,cz,.19,.015,.19,'#274344',phase]);
  for(const s of [-1,1])timber.push([cx+s*.21,cy+.39,cz,.043,.53,.048,wood,0]);
  roofs.push([cx,cy+.73,cz,.63,.22,.52,slate[0],0]);
 }
 for(let a=0;a<3;a++)for(let i=0;i<110;i++){
  const r=1.5+i*.106,x=35+Math.cos(1.96*a+i*.012)*r+.18*Math.sin(i*.31),z=-9+Math.sin(1.96*a+i*.012)*r;
  const y=H(x,z);if(y>.1)embers.push([x,y+.12,z,.18,.16,.18,'#ff641c'])
 }
 // Les strates traversent les blocs voisins. Le pied reste plus sombre.
 const strata=sh=>{
  rochers(sh);
  sh.vertexShader='varying vec3 rockP;varying float rockY;\n'+sh.vertexShader.replace('#include <project_vertex>',`
   rockP=(instanceMatrix*vec4(transformed,1.)).xyz;
   rockY=position.y;
   #include <project_vertex>`);
  sh.fragmentShader='varying vec3 rockP;varying float rockY;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float line=dot(rockP,vec3(3.,24.,-4.))+1.2*sin(rockP.z*6.+rockP.x*3.);
   float bands=smoothstep(.72,.99,sin(line)+.25*sin(2.7*line));
   diffuseColor.rgb*=.91+.29*rockY+.08*sin(line*.5)-.17*bands;
  `);
 };
 // Bake soft contact shadows into the terrain once, including on low detail.
 const shadeMask=new Float32Array(pos.count),stepZ=82/land.parameters.heightSegments;
 function footprint(x,z,r,amount){
  const u=(x+66)/step,v=(z+41)/stepZ;
  for(let j=Math.max(0,Math.floor(v-r/stepZ));j<=Math.min(land.parameters.heightSegments,v+r/stepZ);j++)
   for(let i=Math.max(0,Math.floor(u-r/step));i<=Math.min(stride-1,u+r/step);i++){
    const d=((i-u)*step)**2+((j-v)*stepZ)**2;
    if(d<r*r)shadeMask[j*stride+i]=Math.max(shadeMask[j*stride+i],amount*(1-d/(r*r))**2);
   }
 }
 for(const [x,,z,w,h] of trunks){
  footprint(x,z,.55+w*9,.59);
  footprint(x+h*.32,z-h*.23,.49+w*11,.38);
 }
 for(const [x,,z,w,h] of stone){
  footprint(x,z,w+.56,.61);
  if(h>.5)footprint(x+h*.34,z-h*.22,w+.45,.46);
 }
 const sun=new T.DirectionalLight('#fff0cb',1.83);sun.position.set(-42,52,21);
 // Projeter les toits sur le relief, avec une ombre qui se resserre au faîtage.
 const dxSun=-sun.position.x/sun.position.y,dzSun=-sun.position.z/sun.position.y;
 for(const list of [roofs,spires])for(const [x,y,z,w,pitch] of list){
  if(list===roofs&&w<.8)continue; // Lucarnes et puits
  const top=y+pitch*.5,base=H(x,z),radius=(list===spires?1.04:w)*.64+(low?.44:.26);
  const samples=Math.ceil((top-base)/.23);
  for(let k=1;k<=samples;k++){
   const height=(top-base)*k/samples;
   const drop=clamp(base+height-H(x+dxSun*height,z+dzSun*height),0,height+.85);
   const taper=clamp((top-base-height)/pitch,0,1);
   footprint(x+dxSun*drop,z+dzSun*drop,radius*(.56+.44*taper),.69-.16*k/samples);
  }
 }
 for(const [x,,z,w] of boulder)footprint(x,z,w*.82+.32,.42);
 for(let i=0;i<pos.count;i++)for(let c=0;c<3;c++)cols[i*3+c]*=1-shadeMask[i];
 const masonry=sh=>{
  devant(sh);
  const vars='varying vec3 blockP;varying float wallHeight;\n';
  sh.vertexShader=vars+sh.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   wallHeight=length(instanceMatrix[1].xyz);
   blockP=position*vec3(length(instanceMatrix[0].xyz),wallHeight,length(instanceMatrix[2].xyz));`);
  sh.fragmentShader=vars+sh.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 course=vec2((blockP.x+blockP.z)*4.,(blockP.y-.5*wallHeight)*9.);
   float fade=1.-smoothstep(.28,.92,max(fwidth(course.x),fwidth(course.y)));
   course.x+=.5*mod(floor(course.y),2.);
   vec2 edge=abs(fract(course)-.5);
   float grout=smoothstep(.39,.5,max(edge.x,edge.y));
   float tint=fract(sin(dot(floor(course),vec2(12.1,7.3)))*1562.);
   float footing=smoothstep(.0,.24,.5*wallHeight+blockP.y);
   float overhang=smoothstep(.0,.19,.5*wallHeight-blockP.y);
   float patina=mix(1.,.55+.21*footing+.24*overhang,smoothstep(.22,.54,wallHeight));
   diffuseColor.rgb*=patina*(.91+fade*(.2*tint-.32*grout));
  `);
 };
 const joinery=sh=>{
  devant(sh);
  sh.vertexShader='varying vec3 plank;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   plank=position;
  `);
  sh.fragmentShader='varying vec3 plank;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float grain=dot(plank,vec3(19.,48.,36.))+sin(plank.x*9.+plank.z*4.);
   float darkEdge=smoothstep(.42,.5,min(max(abs(plank.x),abs(plank.z)),abs(plank.y)));
   diffuseColor.rgb*=.85-.18*darkEdge+.105*sin(grain)*(1.-smoothstep(.6,3.,fwidth(grain)));
  `);
 };
 // Les pignons reçoivent un bardage vertical ombré sous les rives.
 const roofSurface=(sh,gable)=>{
  devant(sh);
  const face=gable?'varying float gableFace;\n':'';
  sh.vertexShader=face+'varying vec3 roofCoord;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   roofCoord=position;
   ${gable?'gableFace=step(.99,abs(normal.x));':''}
  `);
  sh.fragmentShader=face+'varying vec3 roofCoord;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 cell=vec2(${gable?'roofCoord.x':'roofCoord.x+roofCoord.z'}*11.,roofCoord.y*8.);
   float vis=1.-smoothstep(.2,.8,max(fwidth(cell.x),fwidth(cell.y)));
   ${gable?`
   float board=(roofCoord.z+.5)*12.;
   float detail=1.-smoothstep(.3,.9,fwidth(board));
   if(gableFace>.5){
    float gap=smoothstep(.35,.5,abs(fract(board)-.5));
    float inset=.5-.4725*(roofCoord.y+.5)-abs(roofCoord.z);
    float light=.61+.39*smoothstep(.0,.11,inset);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.154,.075),.78)
      *light*(.96+detail*(.09*sin(floor(board)*4.3)-.32*gap));
   }else{`:''}
   cell.x+=.5*mod(floor(cell.y),2.);
   float tileTone=fract(sin(dot(floor(cell),vec2(11.25,4.76)))*987.);
   float lip=fract(cell.y);
   float grooves=smoothstep(.83,1.,fract(cell.x))+smoothstep(.72,1.,lip);
   diffuseColor.rgb*=.91+vis*(.22*tileTone-.32*grooves+.085*cos(cell.x*6.283)+.12*(1.-smoothstep(.0,.17,lip)));
   ${gable?'}':''}
  `);
 };
 const shingles=sh=>roofSurface(sh,false);
 const gabledRoof=sh=>roofSurface(sh,true);
 function batch(list,geo,glow=false){
  const mat=glow?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.91});
  // En vol, effacer les vitres avec la façade pour ne pas laisser des
  // rectangles lumineux suspendus entre la caméra et le dragon.
  if(list===windows)mat.onBeforeCompile=devant;
  else if(!glow)mat.onBeforeCompile=list===boulder?strata:list===stone?masonry:list===timber?joinery:list===roofs?gabledRoof:list===spires||list===tile?shingles:devant;
  const inst=new T.InstancedMesh(geo,mat,list.length),agent=new T.Object3D();
  list.forEach(([x,y,z,w,h,d,c,rotation,roll=0,pitch=0],i)=>{agent.position.set(x,y,z);agent.scale.set(w,h,d);agent.rotation.set(pitch,rotation??rand()*6.28,roll,'YXZ');agent.updateMatrix();inst.setMatrixAt(i,agent.matrix);inst.setColorAt(i,color.set(c).multiplyScalar(.85+rand()*.28))});
  inst.frustumCulled=false;world.add(inst);if(list===trail||list===boss)inst.name='mapOnly';if(list===pine)inst.name='fir';if(list===broad)inst.name='oak'
 }
 // Toits à deux pans, avec une faîtière légèrement aplatie.
 const gable=new T.BoxGeometry(),gp=gable.attributes.position;
 for(let i=0;i<gp.count;i++)if(gp.getY(i)>0)gp.setZ(i,gp.getZ(i)*.055);
 gable.computeVertexNormals();
 batch(roofs,gable);
 batch(wells,new T.CylinderGeometry(1,1,1,12));
 const steeple=new T.CylinderGeometry(.065,1,1,4,5);
 const sp=steeple.attributes.position;
 for(let i=0;i<sp.count;i++){
  const scale=1-.29*Math.cos(sp.getY(i)*Math.PI);
  sp.setXYZ(i,sp.getX(i)*scale,sp.getY(i),sp.getZ(i)*scale);
 }
 steeple.computeVertexNormals();batch(spires,steeple);
 batch(timber,new T.BoxGeometry());batch(windows,new T.BoxGeometry(),true);
 batch(trunks,new T.CylinderGeometry(.63,1,1,5,1,true));
 batch(broad,new T.IcosahedronGeometry(1,0));
 const crag=new T.DodecahedronGeometry(1),cp=crag.attributes.position;
 for(let i=0;i<cp.count;i++){
  const x=cp.getX(i),y=cp.getY(i),z=cp.getZ(i);
  cp.setXYZ(i,x+.21*y,Math.min(.68+.15*x,y+.16*z),z-.17*x);
 }
 crag.computeVertexNormals();
 batch(pine,new T.ConeGeometry(1,1,6));batch(boulder,crag);batch(stone,new T.BoxGeometry());batch(tile,steeple.clone());batch(trail,new T.CylinderGeometry(1,1,1,10),true);batch(boss,new T.CylinderGeometry(1,1,1,8),true);batch(embers,new T.IcosahedronGeometry(1),true);
 scene.add(new T.HemisphereLight('#fff9eb','#7d7589',1.22));
 scene.add(sun);
 const halo=mesh(new T.RingGeometry(1.1,1.28,48),new T.MeshBasicMaterial({color:'#ffdf77',side:T.DoubleSide,depthTest:false,transparent:true}));halo.rotation.x=-Math.PI/2;halo.renderOrder=10;
 // Profondeur réelle des côtes, partagée par la carte et le vol.
 const W=land.parameters.widthSegments+1,D=land.parameters.heightSegments+1,depthPixels=new Uint8Array(W*D*4);
 for(let j=0;j<D;j++)for(let i=0;i<W;i++){
  const k=4*(j*W+i);
  depthPixels[k]=Math.round(255*clamp(.5+pos.getY(j*W+i)*.29,0,1));
  depthPixels[k+3]=255;
 }
 const coast=new T.DataTexture(depthPixels,W,D,T.RGBAFormat);
 coast.minFilter=coast.magFilter=T.LinearFilter;coast.needsUpdate=true;
 sea.material.uniforms.coast={value:coast};
 sea.material.uniforms.coastScale={value:new T.Vector2(1-1/W,1-1/D)};
 // Les oiseaux planent en petits groupes au-dessus des passes.
 const points=[],flight=[];
 for(let j=0;j<(low?12:32);j++){
  const a=j*2.39,x=(j%3-1)*34+Math.sin(a)*8,z=Math.cos(a)*12;
  let haut=8.6+randHeight(j);for(let k=0,R=5+2*Math.sin(a);k<36;k++){const u=k*TAU/36;haut=Math.max(haut,H(x+Math.cos(u)*R,z+Math.sin(u)*R)-.62*Math.sin(2*u)+1.6)}
  for(const s of [-1,1])for(const [u,v] of [[0,-.07],[.52,-.18],[0,.16],[0,.16],[.52,-.18],[1,.12],[0,.16],[1,.12],[.5,.1]]){
   points.push(u*s,0,v);flight.push(x,haut,z,a);
  }
 }
 function randHeight(i){return Math.sin(i*1.72)*1.6}
 const flock=new T.BufferGeometry();
 flock.setAttribute('position',new T.Float32BufferAttribute(points,3));
 flock.setAttribute('course',new T.Float32BufferAttribute(flight,4));
 const clock=sea.material.uniforms.time;
 mesh(flock,new T.ShaderMaterial({side:T.DoubleSide,uniforms:{time:clock},vertexShader:`
  uniform float time;attribute vec4 course;
  void main(){
   float a=time*(.16+.04*sin(course.w))+course.w;
   vec2 r=vec2(cos(a),sin(a));
   vec3 p=course.xyz;
   p.xz+=r*(5.+2.*sin(course.w))+ .42*(position.x*r-position.z*vec2(-r.y,r.x));
   p.y+=.62*sin(a*2.)+.21*abs(position.x)*(.32+sin(time*6.+course.w)*smoothstep(.0,.6,sin(a*4.)));
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`,fragmentShader:'void main(){gl_FragColor=vec4(.105,.16,.19,1.);}' })).frustumCulled=false;
 // Fumées des foyers et cendres du volcan, en un seul appel de rendu.
 const origins=[],seeds=[];
 for(const [x,y,z] of [...chimneys,[35,8.1,-9]]){
  const lava=x===35;
  for(let i=0;i<(lava?96:low?5:12);i++){
   origins.push(x,y,z);seeds.push(rand(),rand(),lava?1:0);
  }
 }
 const plumes=new T.BufferGeometry();
 plumes.setAttribute('position',new T.Float32BufferAttribute(origins,3));
 plumes.setAttribute('seed',new T.Float32BufferAttribute(seeds,3));
 const imageH={value:720},mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:clock,haut:imageH},
 vertexShader:`attribute vec3 seed;uniform float time,haut;varying float alpha,hot;
 void main(){
  hot=seed.z;float a=fract(seed.x+time*mix(.19,.084,hot));
  vec3 p=position;
  float spread=mix(.15,1.27,hot)*(.36+a);
  p.y+=a*mix(2.,6.,hot);
  p.xz+=spread*vec2(sin(seed.y*51.+time*.41),cos(seed.y*73.+time*.27))+a*a*vec2(1.3,.24)*(1.+hot);
  vec4 view=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*view;
  float px=haut/720.,scale=px*(isOrthographic?462.*projectionMatrix[1][1]:min(150.,470./max(1.,-view.z)));
  gl_PointSize=clamp(scale*(.16+.68*a)*(1.+hot*2.4),2.,112.*px);
  alpha=(1.-a)*.38*smoothstep(0.,.15,a)*smoothstep(1.,3.,-view.z)*(isOrthographic?1.:mix(exp(-.0016*view.z*view.z),1.,hot));
 }`,fragmentShader:`varying float alpha,hot;void main(){
 float r=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(.91,.88,.79),vec3(.23,.18,.20),hot),alpha*(1.-smoothstep(.05,.5,r)));
 }`});
 const smoke=new T.Points(plumes,mat);smoke.frustumCulled=false;world.add(smoke);

 return {scene,world,camera,route,marks,halo,sea,H,imageH,coast}
}

function close(){
 if(!atlas)return;
 const a=atlas;atlas=null;a.flight?.dispose();a.coast?.dispose();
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
 const {E,J}=api(),parts=chapters(),ch=E.plage?1:(E.ch||1)-1;
 if(ch===0||!Caverne.CHX[ch+1]?.ouvert())return;
 const i=clamp(E.plage?parts[ch].lire().n:parts[ch].__s.f|0,0,29),T=THREE;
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
  ui.querySelector('small').textContent=names[section]+'  ·  '+(idx+1)+'/30  ·  '+(!live?'Chapitre verrouillé':idx<count?'Vaincue':idx===count?'Prochain combat':'À découvrir');
  ui.querySelector('strong').textContent=rec&&rec.t||'Rencontre '+(idx+1);
  if(btn('fly'))btn('fly').disabled=!live||section===0;
  btn('go').disabled=!live||idx>count;btn('go').textContent=!live||idx>count?'Verrouillé':idx===count?'Niveau suivant':'Rejouer';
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
 /* v331 : tout premier vol libre : le film, puis le vol */
 function envol(){
  const go=()=>{if(atlas===a)a.flight?.start()};
  if(window.FilmMoment&&!FilmMoment.vu('envol'))FilmMoment.premiere('envol',{garde:()=>atlas===a,ecart:60000}).then(go);else go();
 }
 function navigate(k){
  if(k==='fly'){if(a.selected<30||!allowed(Math.floor(a.selected/30)))return;auto(1);envol();return}
  if(k==='map'){a.flight?.stop();a.view=-1;sync();return}
  if(k==='fight'){a.flight?.fight();return}
  if(k==='advance'){a.flight?.advance();return}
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
  if(e.defaultPrevented||window.FilmMoment&&FilmMoment.actif())return;   /* un film joue : c'est lui qui prend les touches */
  if(a.flight?.active){a.flight.key(e);return}
  if(e.key.toLowerCase()==='m'&&a.flight){e.stopImmediatePropagation();e.preventDefault();btn('fly')?.click();return}
  const k={Escape:'back',ArrowRight:'next',ArrowLeft:'prev',ArrowUp:'prev',ArrowDown:'next'}[e.key];
  if(k){e.stopImmediatePropagation();e.preventDefault();navigate(k)}
 };
 window.addEventListener('keydown',a.keys,true);sync();if(fly&&a.flight)envol();else btn(-1).focus()
}
function frame(t,dt){
 const a=atlas;if(!a)return false;
 const O=api(),w=O.J('ZW'),h=O.J('ZH'),aspect=w/h,T3=O.J('T3');
 const snap=reduced(),d=Math.min(dt,64)*.001,k=snap?1:1-Math.exp(-d*5);
 a.ui.classList.toggle('compact',w<750||h<500);
 a.imageH.value=T3.renderer.domElement.height;
 if(a.flight?.active){a.flight.frame(t,d,aspect,T3.renderer);return true}
 a.zoom+=((a.view<0?0:1)-a.zoom)*k;
 a.focus+=((a.view<0?0:(a.view-1)*34)-a.focus)*k;
 // Once the camera settles, pins only need projecting if the list or viewport changes.
 if(Math.abs(a.zoom-(a.view<0?0:1))<1e-6)a.zoom=a.view<0?0:1;
 if(Math.abs(a.focus-(a.view<0?0:(a.view-1)*34))<1e-5)a.focus=a.view<0?0:(a.view-1)*34;
 const half=(1-a.zoom)*Math.max(33,55/aspect)+a.zoom*Math.max(h<500?29:24,18/aspect);
 const c=a.camera;
 if(a.projected!==a.pins||c.top!==half||c.right!==half*aspect||c.position.x!==a.focus){
  c.left=-half*aspect;c.right=half*aspect;c.top=half;c.bottom=-half;
  c.position.set(a.focus,109,55);c.lookAt(a.focus,0,1.3);c.updateProjectionMatrix();c.updateMatrixWorld();
  for(const [b,pos] of a.pins){
   const pt=a.v.copy(pos).setY(Math.min(pos.y,2.4)).project(c);
   b.style.left=(pt.x+1)*50+'%';b.style.top=(1-pt.y)*50+'%';
  }
  a.projected=a.pins;
 }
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
 T3.renderer.setRenderTarget(null);T3.renderer.render(a.scene,c);return true
}
/* vol ouvert d'office à l'entrée : auto() lit le choix, auto(0|1) le note */
function auto(v){try{if(v===undefined)return localStorage.getItem('arene-vol')!=='0';localStorage.setItem('arene-vol',v?'1':'0')}catch(e){}return true}
window.AtlasAventure={active:()=>!!atlas,auto,devant,guide,open,frame,clear};
})();

