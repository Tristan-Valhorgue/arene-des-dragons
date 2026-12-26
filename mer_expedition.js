/* La C\u00f4te des Naufrageurs : rendu dans le contexte WebGL du jeu, sans modifier la campagne. */
(()=>{
'use strict';
let live,mort=0;
const css=document.createElement('style');
css.textContent=`
body.enMer #gl{display:block;position:fixed;inset:var(--navH,66px) 0 auto;width:100%!important;height:var(--vueH,var(--merH))!important;pointer-events:none}
body.enMer{--merH:clamp(230px,36svh,520px);background:#091729}
body.enMer #app{position:relative}
body.enMer .top{background:linear-gradient(180deg,#06162aec,#06162a60);border:0}
body.enMer .merVue{height:var(--merH);position:relative;touch-action:pan-y;cursor:grab;background:linear-gradient(0deg,#091729 0%,transparent 23%);isolation:isolate}
body.enMer .merVue:active{cursor:grabbing}
.merVue{display:none}body.enMer .merVue{display:block}
.merTitre{position:absolute;left:5%;top:5%;color:white;text-shadow:0 2px 6px #15233e,0 0 16px #132238;pointer-events:none}
.merTitre strong{font:700 clamp(22px,3vw,40px) Georgia,serif;display:block}
.merTitre small{letter-spacing:.18em;text-transform:uppercase;font-weight:800;font-size:11px;color:#ffe7b0}
.merNav{display:flex;align-items:center;justify-content:center;gap:12px;position:absolute;bottom:7px;left:0;right:0}
.merNav span{color:white;min-width:160px;text-align:center;font-weight:700;font-size:14px;text-shadow:0 2px 4px #000}
.merNav button{border:1px solid #efcc8890;background:#0d223ad9;color:#ffe5ad;min-height:42px;padding:0 14px;border-radius:22px;font-size:20px;cursor:pointer}
.merNav button:disabled{opacity:.42}
body.enMer .merPanel{position:relative;background:linear-gradient(#091729,#101326);min-height:42vh}
body.enMer .merPanel .mode>.rowb.colb{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr))}body.enMer .merPanel .rowb.colb .btn{font-size:clamp(12px,1.3vw,16px);padding:10px 6px;white-space:normal}body.enMer .merPanel .mode{max-width:1080px}
body.enMer .merPanel h2{display:none}
body.enMer .merPanel .mode{display:flex;flex-direction:column}body.enMer .merPanel .mode>*{order:2;flex:none}body.enMer .merPanel .mode>.story{order:1}body.enMer .merPanel .mode>.xtrack,body.enMer .merPanel .mode>.xbox{order:0}body.enMer .merPanel .mode>h3{margin-top:12px}
html:not(.short):not(.rot) body.enMer .merPanel .xbox:has(.ph+.ph){display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:0 12px}html:not(.short):not(.rot) body.enMer .merPanel .xbox:has(.ph+.ph)>*{grid-column:1/-1}html:not(.short):not(.rot) body.enMer .merPanel .xbox:has(.ph+.ph)>.ph{grid-column:auto}
html.short body.enMer .merPanel .xbox:has(.ph){display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);column-gap:16px;align-items:start}html.short body.enMer .merPanel .xbox:has(.ph)>*{grid-column:1}html.short body.enMer .merPanel .xbox>.ph{grid-column:2}html.short body.enMer .merPanel .xbox>.story+.ph{grid-row:1/span 4;margin-top:0}html.short body.enMer .merPanel .xtrack{margin:2px 0 6px}
body.enMer .merPanel .xtrack{justify-content:center;flex-wrap:nowrap;gap:clamp(2px,1vw,12px);margin:5px 0 15px}
body.enMer .merPanel .xn{cursor:pointer;min-width:0;flex-shrink:1}
body.enMer .merPanel .xn.visee{outline:2px solid #93efff;outline-offset:3px}
body.enMer .merPanel .xbox{background:linear-gradient(125deg,#18364f,#10243c);border:1px solid #88c4da42;box-shadow:0 12px 30px #03081366}
@media(max-height:500px){body.enMer{--merH:42svh}.merTitre small{display:none}.merTitre strong{font-size:19px}}
@supports not (height:1svh){body.enMer{--merH:clamp(230px,36vh,520px)}@media(max-height:500px){body.enMer{--merH:42vh}}}html.rot body.enMer{--merH:calc(var(--zh)*.42)}html.rot .merTitre small{display:none}html.rot .merTitre strong{font-size:19px}
`;
document.head.appendChild(css);
function create(ctx){
 const T=THREE,pi=Math.PI,S=new T.Scene(),cam=new T.PerspectiveCamera(42,1,.15,195),v=T.Vector3;
 const {mapMerge,rm,build,idle}=ctx,boats=[],bursts=[],wakes=[],flags=[],dragons=[];
 const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,flatShading:true,side:T.DoubleSide});
 let seed=341,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function place(parent,geo,mat,x=0,y=0,z=0){
  const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);parent.add(mesh);return mesh
 }
 function batch(parent){
  const pieces=[];
  function part(g,c,x,y,z,rx=0,ry=0,rz=0){
   const mx=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz));
   mx.setPosition(x,y,z);pieces.push([g,mx,c])
  }
  const box=(c,x,y,z,w,h,d,az=0)=>part(new T.BoxGeometry(w,h,d),c,x,y,z,0,0,az);
  const post=(c,x,y,z,rt,rb,h,n=9)=>part(new T.CylinderGeometry(rt,rb,h,n),c,x,y,z);
  function line(a,b,r,c){const u=new v(...a),d=new v(...b).sub(u),g=new T.CylinderGeometry(r,r,d.length(),5);
   const p=u.addScaledVector(d,.5);g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new v(0,1,0),d.normalize())));part(g,c,p.x,p.y,p.z)}
  function done(material=stone){const o=mapMerge(pieces,material);o.receiveShadow=o.castShadow=false;parent.add(o)}
  return {part,box,post,line,done}
 }
 S.fog=new T.FogExp2(0x93bdc5,.017);
 S.add(new T.HemisphereLight(0xfff1de,0x83aeb8,1.58));
 const sun=new T.DirectionalLight(0xffe1ad,2.1);sun.position.set(-18,26,10);S.add(sun);
 const rim=new T.DirectionalLight(0xa6eaff,.88);rim.position.set(6,5,-12);S.add(rim);
 const clock={value:0};
 const sky=place(S,new T.SphereGeometry(160,36,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
 vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 dir;void main(){vec3 d=normalize(dir);float y=clamp(d.y*2.7,0.,1.);float glow=max(0.,dot(d,normalize(vec3(.43,.16,-1.))));
 vec3 c=mix(vec3(.99,.78,.57),vec3(.17,.51,.73),sqrt(y));c+=vec3(.58,.42,.18)*pow(glow,55.)+smoothstep(.9986,.99895,glow)*.72;gl_FragColor=vec4(c,1.);}`}));
 const sea=place(S,new T.PlaneGeometry(290,164,188,112).rotateX(-pi/2),new T.ShaderMaterial({uniforms:{clock},
 vertexShader:`uniform float clock; varying vec3 wp;void main(){vec3 p=position;p.y=.084*sin(p.x*1.52+p.z*.55+clock*1.7)+.096*sin(p.z*1.7-clock*1.9+p.x*.47);
 wp=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
 fragmentShader:`uniform float clock; varying vec3 wp;
 void main(){vec2 p=wp.xz;float t=clock;
 float a=sin(dot(p,vec2(1.52,.55))+t*1.7),b=sin(p.y*1.7-t*1.9+p.x*.47);
 float rip=sin(p.x*3.1+p.y*8.+t*2.+a*2.)*.55+.33*sin(p.y*15.+p.x*1.5+t*3.+b*3.);
 vec3 n=normalize(vec3(.09*a+.064*rip,1.,.14*b+.12*rip));
 vec3 eye=normalize(cameraPosition-wp);float f=pow(1.-max(0.,dot(eye,n)),3.);
 float wave=smoothstep(.72,1.65,a*.55+b*.48+rip);
 vec3 c=mix(vec3(.025,.205,.31),vec3(.055,.54,.56),.47+.19*a+.14*b+.12*sin(p.x*.68+p.y*.23));
 c=mix(c,vec3(.68,.87,.94),f*.76);c+=wave*.15;
 float glint=max(0.,dot(reflect(-eye,n),normalize(vec3(.43,.19,-1.))));
 c+=vec3(1.,.81,.53)*(pow(glint,95.)*.63+pow(glint,390.)*.9);
 c=mix(c,vec3(.77,.82,.83),smoothstep(27.,109.,distance(cameraPosition,wp)));
 gl_FragColor=vec4(c,1.);}`}),32,0,-18);
 const coast=batch(S);
 // Break up the masonry in world space, keeping all islands in one draw.
 const masonry=stone.clone();
 masonry.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 coastPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncoastPoint=position;');
  shader.fragmentShader='varying vec3 coastPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   if(diffuseColor.r>diffuseColor.g && diffuseColor.g>diffuseColor.b && coastPoint.y>2.0){
    vec2 grid=vec2(coastPoint.x+.51*coastPoint.z,coastPoint.y)*vec2(1.9,3.8);
    grid.x+=mod(floor(grid.y),2.)*.5;
    float block=fract(sin(dot(floor(grid),vec2(13.13,71.87)))*819.12);
    vec2 edge=min(fract(grid),1.-fract(grid));
    float joints=smoothstep(.01,.08,min(edge.x,edge.y));
    diffuseColor.rgb*=(.77+.29*block)*mix(.63,1.,joints);
   }`)
 };

 // Massif côtier continu. Le relief reste fixe pendant les panoramiques.
 const compact=innerWidth<700,range=new T.PlaneGeometry(260,62,compact?156:310,compact?38:74).rotateX(-pi/2);
 const pts=range.attributes.position,tints=new Float32Array(pts.count*3);
 const ridge=(x,z)=>1-Math.abs(Math.sin(.115*x+.9*Math.sin(z*.17)+.47*Math.sin(x*.31+z*.12)));
 for(let i=0;i<pts.count;i++){
  const x=pts.getX(i),z=pts.getZ(i),depth=(31-z)/62;
  const r=ridge(x,z),vein=ridge(x*2.7+z*.52,z*2.1),grain=Math.sin(2.6*x+z)*Math.cos(1.7*z-x);
  const h=-2+Math.sin(depth*pi*.82)*(5+depth*7+Math.sin(x*.086)*3.2+r*r*10+vein*3.1+grain*.7);
  pts.setY(i,h);
  const col=new T.Color(0x243f38).lerp(new T.Color(0x796f63),Math.min(1,Math.max(0,(h-3+vein*3)/8)));
  col.lerp(new T.Color(0xf6f1dc),Math.max(0,Math.min(.96,(h+grain+vein*1.8-15)*.4))).multiplyScalar(.78+vein*.25+grain*.12);
  col.toArray(tints,i*3)
 }
 range.setAttribute('color',new T.BufferAttribute(tints,3));range.computeVertexNormals();
 place(S,range,new T.MeshStandardMaterial({vertexColors:true,roughness:.98}),29,0,-66);
 function island(x,z,r,fort){
  coast.post(0x77d4bb,x,-.21,z,r*1.31,r*1.43,.57,17);
  coast.post(0xe4c591,x,.11,z,r*1.06,r*1.23,.57,16);
  for(let i=0;i<15;i++){
   const a=i*2.4,d=r*Math.sqrt(rand())*.85,h=(1.34-d/r)*r*(.32+.41*rand()),w=r*(.28+rand()*.23);
   const X=x+d*Math.sin(a),Z=z+d*Math.cos(a);
   coast.part(new T.DodecahedronGeometry(1,compact?0:1).scale(w,h,w*.83),[0x47535d,0x796c5a,0x596468][i%3],X,.08,Z,0,a,.18);
   coast.part(new T.DodecahedronGeometry(1).scale(w*.89,h*.31,w*.78),i%2?0x426946:0x657934,X,h*.82,Z,0,a,.14);
   if(i%2===0)for(let k=0;k<3;k++){
    const l=.65+rand()*1.36,tx=X+.47*k,tz=Z+.22*Math.sin(k*4+X);
    if(k===0)coast.post(0x433225,tx,h+l*.09,tz,.035,.086,l*.46,5);
    for(let b=0;b<(compact?2:3);b++){
     const w=l*(.32-.065*b);
     coast.post([0x12392f,0x235641,0x38724c][b],tx+.035*b,h+l*(.26+.23*b),tz,.014,w,l*.57,6)
    }
   }
  }
  if(fort){
   const style=Math.abs(Math.floor((x+15)/10))%4;
   for(let j=-1;j<=1;j++){
    const X=x+j*r*.46,h=r*.8+(j?1.7:4)+(style===1?j*1.25:style===3?(j?-.7:1.75):style===0?-.95:0);
    const pale=0xd9bf94,dark=0x392b2b;
    coast.post(j?0xb39e81:0xd5b98a,X,h/2,z,.86,1.18,h,12);
    coast.post(0x806854,X,h*.53,z,1.08,1.17,.23,12);
    coast.post(0x766050,X,h-.32,z,1.13,.86,.54,12);
    coast.post(pale,X,h-.04,z,1.14,1.14,.18,12);
    for(let k=0;k<8;k++){
     const a=k*pi/4,u=Math.sin(a),v=Math.cos(a);
     coast.post(0xb89c75,X+u*.98,h+.19,z+v*.98,.18,.19,.38,5);
     if(v>=-.01){
      coast.post(dark,X+u*.91,h-1.13,z+v*.91,.115,.132,.71,6);
      coast.post(0xffbc53,X+u*.99,h-1.14,z+v*.99,.054,.06,.47,5);
      coast.post(0x90725a,X+u*1.03,h*.35,z+v*1.03,.15,.31,h*.68,5)
     }
    }
    if((style===1&&j)||(style===0&&!j)||(style===3&&j===1)){
     coast.post(0x483a32,X,h+.06,z,.89,.93,.12,12);
     if(!j){
      coast.post(0xac9474,X,h+.68,z,.64,.74,1.3,10);
      coast.post(0xffdf8f,X,h+1.67,z,.57,.57,.81,10);
      coast.post(0x304350,X,h+2.42,z,.03,.87,.79,10)
     }else{
      coast.post(0x432628,X,h+.95,z,.028,.064,1.94,6);
      coast.box(0x972721,X+.54,h+1.58,z,1.06,.53,.06)
     }
     continue
    }
    const height=(j?1.87:2.86)*(style===2?1.1:.88);
    coast.post(0x382828,X,h+.21,z,1.09,1.21,.2,12);
    for(let k=0;k<3;k++){
     coast.post(style===2?0x963c24:j?0x74352b:0x374155,X,h+.3+(k+.5)*height/3,z,.72-.35*k,1.14-.35*k,height/3,12)
    }
    coast.post(0xc49143,X,h+height+.61,z,.026,.057,.96,6);
    coast.box(0x952429,X+.39,h+height+.89,z,.78,.34,.06)
   }
   const y=r*.83;
   coast.box(0xa58c6b,x,y*.5,z,r,y,1.24);
   for(let j=-1;j<=1;j+=2){
    coast.box(0x6a5343,x+j*r*.25,y,z,r*.46,.26,1.55);
    for(let k=0;k<5;k++)coast.box(0xc4a780,x+j*r*(.1+.079*k),y+.32,z+.52,r*.048,.48,.4);
    coast.box(0x341e1c,x+j*r*.23,y*.78,z+.65,.57,1.2,.12);
    coast.box(0xa72b26,x+j*r*.23,y*.78,z+.73,.45,1.05,.05);
    coast.box(0xefbd5a,x+j*r*.23,y*.78,z+.78,.095,.85,.025)
   }
   coast.box(0x281e20,x,y*.28,z+1.14,1.32,y*.62,.18);
   for(let k=-4;k<=4;k++){
    const a=k*.36;
    coast.part(new T.BoxGeometry(.31,.38,.27),0xd6ba94,x+.81*Math.sin(a),y*.59+.81*Math.cos(a),z+1.24,0,0,-a)
   }
  }
 }
 for(let i=-1;i<12;i++)island(i*10-5,-24-rand()*10,4+rand()*5,i%3===0);
 for(const [x,z,r] of [[-13,-5,4],[19,-17,3],[41,-18,4],[71,-18,5],[101,-4,6]])island(x,z,r,true);
 coast.done(masonry);
 // Shared woven canvas and timber, generated once per sea scene.
 function surface(draw){
  const c=document.createElement('canvas');c.width=c.height=512;
  const g=c.getContext('2d');draw(g);
  const t=new T.CanvasTexture(c);t.anisotropy=4;
  if(T.SRGBColorSpace)t.colorSpace=T.SRGBColorSpace;else t.encoding=T.sRGBEncoding;
  return t
 }
 const timber=surface(g=>{
  for(let i=0;i<20;i++){
   const y=i*26;
   g.fillStyle=['#49251a','#643a25','#845032','#744729'][i%4];g.fillRect(0,y,512,26);
   g.fillStyle='#241417';g.fillRect(0,y,512,2);g.fillStyle='#d99955';g.fillRect(0,y+2,512,1);
   for(let j=0;j<20;j++){
    const v=y+3+rand()*22;g.strokeStyle=j%2?'#1f100e55':'#f9b67944';
    g.beginPath();g.moveTo(0,v);g.bezierCurveTo(120,v+rand()*6,340,v-rand()*6,512,v);g.stroke()
   }
   for(let j=i*57%150;j<512;j+=180){g.fillStyle='#271919';g.fillRect(j,y,2,26);g.fillStyle='#dda561';g.fillRect(j+5,y+7,3,3);g.fillRect(j+5,y+18,3,3)}
  }
 });
 const hullMat=new T.MeshStandardMaterial({map:timber,roughness:.72,side:T.DoubleSide});
 const sails=['#8c2024','#183f49','#45214b'].map((dye,i)=>{
  const map=surface(g=>{
   g.fillStyle='#efd5a2';g.fillRect(0,0,512,512);
   g.fillStyle=dye;g.fillRect(14,0,484,512);
   g.strokeStyle='#dea855';g.lineWidth=5;g.strokeRect(26,21,460,470);
   g.fillStyle='#ffde93';g.translate(256,246);
   for(let side of [-1,1]){
    g.save();g.scale(side,1);g.beginPath();g.moveTo(0,150);
    for(const [x,y] of [[15,0],[69,-87],[206,-141],[143,-53],[88,-38],[157,-38],[117,14],[63,16],[123,39],[74,68],[42,50]])g.lineTo(x,y);
    g.closePath();g.fill();g.restore()
   }
   g.beginPath();g.moveTo(0,-153);g.lineTo(39,-78);g.lineTo(0,-5);g.lineTo(-39,-78);g.fill();g.translate(-256,-246);
   for(let x=0;x<512;x+=2){g.fillStyle=x%64?'#27100815':'#1f111055';g.fillRect(x,0,1,512);g.fillStyle='#ffdb9522';g.fillRect(0,x,512,1)}
   for(let j=0;j<4200;j++){g.fillStyle='#250a0628';g.fillRect(rand()*512,rand()*512,1,rand()*6)}
   const grad=g.createLinearGradient(0,0,0,512);grad.addColorStop(0,'#1c09059c');grad.addColorStop(.4,'#ffecb313');grad.addColorStop(1,'#29131166');g.fillStyle=grad;g.fillRect(0,0,512,512)
  });
  const mat=new T.MeshStandardMaterial({map,roughness:.97,side:T.DoubleSide});
  mat.onBeforeCompile=sh=>{
   sh.uniforms.fleetTime=clock;
   sh.vertexShader='uniform float fleetTime;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   transformed.z+=sin(uv.y*3.14159)*(.085*sin(fleetTime*2.7+position.z)+.025*sin(uv.x*27.+fleetTime*4.));`)
  };return mat
 });
 function fleet(k){
  const ship=new T.Group();S.add(ship);
  const {box,part,line,post,done}=batch(ship);
  const plank=0x5a3020,rail=0xdba561,cloth=k===4?0x3c2146:0xa02628;
  // A tapered hull built from longitudinal strakes, bow towards +Z.
  const stations=[[-3,.47,.54],[-2.15,1.02,.28],[-.65,1.19,.13],[1.14,1.04,.17],[2.25,.62,.34],[3.25,.015,.71]];
  const hull=[],uv=[];
  const layers=[[-.42,.27],[.12,.8],[.44,1],[.72,1.02],[.82,1.02],[1.03,.96]];
  for(let j=1;j<stations.length;j++)for(const side of [-1,1]){
   const point=(i,l)=>{const [z,w,h]=stations[i],[y,f]=layers[l];return [side*w*f,y+h,z]};
   for(let l=1;l<layers.length;l++){
    const g=new T.BufferGeometry(),a=point(j-1,l-1),b=point(j,l-1),c=point(j,l),d=point(j-1,l);
    g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));g.computeVertexNormals();
    if(l===2||l===3||l===5){
     for(const pt of [a,b,c,a,c,d]){hull.push(...pt);uv.push((pt[2]+3)/6.25,pt[1]*.62)}
    }else part(g,l===4?rail:0x221b1d,0,0,0)
   }
   const A=point(j-1,5),B=point(j,5);
   line(A,B,.048,rail);
   line([A[0],A[1]+.23,A[2]],[B[0],B[1]+.23,B[2]],.033,plank);
   for(let q=0;q<4;q++){
    const [x,y,z]=A.map((v,i)=>v+(B[i]-v)*q/4);
    post(q%2?plank:rail,x,y+.11,z,.024,.034,.24,5)
   }
   const g=new T.BufferGeometry(),a=point(j-1,4),b=point(j,4),c=[0,b[1],b[2]],d=[0,a[1],a[2]];
   g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));g.computeVertexNormals();part(g,plank,0,0,0);
  }
  const shell=new T.BufferGeometry();
  shell.setAttribute('position',new T.Float32BufferAttribute(hull,3));shell.setAttribute('uv',new T.Float32BufferAttribute(uv,2));shell.computeVertexNormals();
  place(ship,shell,hullMat);
  box(plank,0,.91,-2.974,.92,1.26,.064);
  for(let i=-2;i<=2;i++){
   box(0xffc15e,i*.29,1.48,-2.607,.21,.23,.05);
   box(rail,i*.29,1.47,-2.647,.019,.29,.03)
  }
  for(const s of [-1,1]){
   line([s*.72,1.32,2],[0,2.01,4.14],.021,rail);
   line([0,5.02,1.42],[0,2.01,4.14],.015,0x34231e);
   for(let j=0;j<3;j++)line([s*.92,1.37,-1.7+j*.49],[0,5.78,-.73],.014,0x211c19);
   for(let j=1;j<10;j++){const f=j/11;line([s*.92*(1-f),1.37+4.41*f,-1.7+.97*f],[s*.92*(1-f),1.37+4.41*f,-.72],.011,0x3f2819)}
  }
  post(plank,0,4.17,-.73,.46,.29,.26,10);post(rail,0,4.31,-.73,.48,.48,.05,10);
  box(plank,0,1.32,-2,1.79,.79,1.16);
  box(0x392524,0,1.76,-2,2,.14,1.35);
  for(const s of [-1,1]){
   for(let i=0;i<4;i++){const z=-1.42+i*.82;box(0x181722,s*1.109,.77,z,.17,.23,.33);line([s*.94,.78,z],[s*1.34,.78,z],.086,0x2a2520)}
   for(let j=0;j<3;j++)box(0xffbf55,s*.91,1.49,-2.36+j*.36,.052,.23,.22)
  }
  line([0,1.14,2],[0,2.03,4.14],.081,plank);
  for(const [z,h,w] of [[-.73,6.53,3.8],[1.42,5.08,2.52]]){
   post(plank,0,h*.5,z,.055,.119,h);
   for(const s of [-1,1]){line([0,h-.2,z],[s*.96,1.14,z-1.2],.023,0x362828);line([0,h-.25,z],[0,1.7,s*3],.019,0x30292b)}
   for(let l=0;l<2;l++){
    const top=h-.6-l*h*.31,W=w*(l?1:.76),H=h*(l?.324:.28);
    line([-W*.57,top,z],[W*.57,top,z],.047,plank);
    const g=new T.PlaneGeometry(1,1,20,10),a=g.attributes.position;
    for(let q=0;q<a.count;q++){
     const u=a.getX(q),v=.5-a.getY(q);
     a.setXYZ(q,u*W*(1+.13*v),top-H*v+.23*v*(1-4*u*u),z+(.53+.036*Math.cos(u*50))*Math.sin(pi*v)*(1-2*u*u)+v*.16)
    }
    g.computeVertexNormals();place(ship,g,sails[k===4?2:k%2]);
    for(const s of [-1,1])line([0,h-.19,z],[s*W*.55,top,z],.017,0x3c281c)
   }
   const flag=place(ship,new T.PlaneGeometry(1.48,.46,9,2),new T.MeshBasicMaterial({color:cloth,side:T.DoubleSide}),0,h-.14,z);
   flags.push(flag)
  }
  done();
  const wake=place(ship,new T.PlaneGeometry(5,9).rotateX(-pi/2),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 vUv;uniform float clock;void main(){float y=1.-vUv.y,x=abs(vUv.x-.5);float d=x-.09-.39*y-.016*sin(53.*y-clock*3.);float froth=1.-smoothstep(.0,.08,abs(d));gl_FragColor=vec4(.8,.98,1.,froth*(1.-y)*(.6+.28*sin(y*76.-clock*4.)));}`}),0,.134,-2.13);
  wakes.push(wake);boats.push(ship);
 }
 for(let i=0;i<5;i++)fleet(i);

 const spark=new T.MeshBasicMaterial({color:0xffb03e}),mist=new T.MeshBasicMaterial({color:0xc2e9ec,transparent:true,opacity:.66,depthWrite:false});
 for(const ship of boats){
  const muzzle=place(ship,new T.IcosahedronGeometry(.42,1),spark,-1.34,.83,.21);
  const ball=place(S,new T.SphereGeometry(.11,7,5),spark);
  const spray=place(S,new T.IcosahedronGeometry(.54,1),mist);
  bursts.push({muzzle,ball,spray})
 }
 let view=0,goal=0,stage=-1,team='',a=0,time=0;
 
 function setCrew(ids){
  if(ids.join()===team)return;
  team=ids.join();dragons.splice(0).forEach(m=>rm(m.outer));
  for(const id of ids){
   const m=build(id);if(!m)continue;
   m.outer.scale.multiplyScalar(.65);m.fly=1;
   for(const obj of [m.blob,m.base,m.halo,m.bub])if(obj)obj.visible=false;
   S.add(m.outer);dragons.push(m)
  }
 }
 function update(n,ids,titles){
  if(stage!==n){if(stage<0)view=Math.min(9,n);stage=n;goal=Math.min(n,9)}
  setCrew(ids);
  const el=document.querySelector('.merVue'),nav=el.querySelector('.merNav'),steps=[...document.querySelectorAll('.merPanel .xn')];
  function go(x){
   goal=Math.max(0,Math.min(9,x));
   nav.children[0].disabled=!goal;nav.children[2].disabled=goal===9;
   nav.children[1].textContent=(goal+1)+' \u00b7 '+titles[goal][0];
   el.querySelector('small').textContent=stage===10?'Exp\u00e9dition termin\u00e9e':goal===stage?'Position de la flotte':'Reconnaissance';
   steps.forEach((s,i)=>s.classList.toggle('visee',i===goal))
  }
  nav.children[0].onclick=()=>go(goal-1);nav.children[2].onclick=()=>go(goal+1);
  steps.forEach((s,i)=>{s.tabIndex=0;s.setAttribute('role','button');s.setAttribute('aria-label','Observer '+titles[i][0]);s.onclick=()=>go(i);s.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go(i)}}});
  let down;const X=e=>document.documentElement.classList.contains('rot')?e.clientY:e.clientX;
  el.onpointerdown=e=>{if(!e.target.closest('button')){down=X(e);el.setPointerCapture(e.pointerId)}};
  el.onpointercancel=()=>down=null;
  el.onpointerup=e=>{if(down!=null&&Math.abs(down-X(e))>45)go(goal+Math.sign(down-X(e)));down=null};
  go(goal)
 }
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function frame(t,dt,r){
  const canvas=r.domElement,nav=document.querySelector('.merVue');
  if(!nav)return;
  const header=nav.previousElementSibling,nh=header&&header.offsetHeight;
  if(nh){const q=nav.getBoundingClientRect(),z=nav.offsetHeight?(document.documentElement.classList.contains('rot')?q.width:q.height)/nav.offsetHeight:1,b=document.body.style,h=(nh*z).toFixed(1)+'px',v=(nav.offsetHeight*z).toFixed(1)+'px';if(b.getPropertyValue('--navH')!==h)b.setProperty('--navH',h);if(z>.3&&b.getPropertyValue('--vueH')!==v)b.setProperty('--vueH',v)}
  if(nav.getBoundingClientRect().bottom<0||document.hidden)return;
  const step=Math.min(60,dt)/1000;
  time+=step*(reduce?.14:1);t=time;
  clock.value=t;
  a+=(goal-view)*step*13-a*Math.min(1,step*6);
  view=reduce?goal:view+a*step;
  const x=view*10,aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight),mobile=aspect<1.38;
  cam.aspect=aspect;cam.fov=mobile?52:39;cam.updateProjectionMatrix();
  cam.position.set(x+1.6,6.65+.21*Math.sin(t*.38),mobile?20:16);
  cam.lookAt(x,3.28,-3);sky.position.copy(cam.position);
  boats.forEach((o,i)=>{
   const u=t*(i===0?.139:.098)+i*1.22;
   const port=i*10+50*Math.round((x-i*10)/50);
   const radius=i?4.8:3.7;
   const px=port+radius*Math.sin(u),pz=-3-2.6*(1-Math.cos(port*.29))+1.9*Math.cos(u);
   o.position.set(px,.065*Math.sin(t*1.89+i),pz);
   o.rotation.set(.032*Math.cos(t*1.37+i),Math.atan2(radius*Math.cos(u),-2.4*Math.sin(u)),.058*Math.sin(t*1.9+i),'YXZ');
   const {muzzle,ball,spray}=bursts[i],q=(t+i*2.7)%7.4;
   muzzle.visible=!reduce&&q<.16;ball.visible=!reduce&&q<1.12;spray.visible=!reduce&&q>=1.12&&q<1.77;
   if(q<1.77){
    const sign=Math.sin(o.rotation.y)>0?-1:1;
    muzzle.position.x=sign*1.34;
    if(q<.10||!ball.userData.fire){
     const dir=sign*Math.cos(o.rotation.y),z=-sign*Math.sin(o.rotation.y);
     ball.userData.fire=[px+dir*1.32,pz+z*1.32,dir,z]
    }
    const [sx,sz,dx,dz]=ball.userData.fire,f=Math.min(1,q/1.12);
    ball.position.set(sx+dx*6.7*f,.85*(1-f)+6.3*f*(1-f),sz+dz*6.7*f);
    spray.position.copy(ball.position);spray.position.y=.23;
    const k=Math.max(0,(q-1.12)/.65);
    spray.scale.set(.55+k,Math.sin(k*pi)*2.1,.55+k);
   }else ball.userData.fire=null;
  });
  flags.forEach((o,j)=>{
   const p=o.geometry.attributes.position;
   for(let i=0;i<p.count;i++){
    const u=i%10/9;
    p.setXYZ(i,-u*1.5,(1-Math.floor(i/10))*.23+u*.098*Math.sin(5*t-6*u+j),u*.23*Math.sin(6*t-7*u+j))
   }
   p.needsUpdate=true
  });
  dragons.forEach((m,i)=>{
   const u=t*.32+i*.68,R=(mobile?4.15:7.6)-i*.56;
   m.outer.position.set(x-R*Math.cos(u),2.73+i*.60+.51*Math.sin(u*2.1+i),2.18+2.67*Math.sin(u)-i*1.45);
   m.outer.rotation.y=Math.atan2(R*Math.sin(u),2.67*Math.cos(u));
   m.outer.rotation.z=.21*Math.cos(u);
   idle(m,t+i*.26)
  });
  if(window.DragonsAAA3D)DragonsAAA3D.step(t,dt);
  r.setRenderTarget(null);r.render(S,cam)
 }
 function dispose(){
  dragons.splice(0).forEach(m=>rm(m.outer));
  const mats=new Set();S.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)mats.add(o.material)});mats.forEach(m=>m.dispose());timber.dispose();sails.forEach(m=>m.map.dispose())
 }
 return {update,frame,dispose}
}
function sync(active,ctx){
 if(!active||mort||!document.querySelector('.merVue')){
  if(live){live.dispose();live=null}document.body.classList.remove('enMer');document.body.style.removeProperty('--navH');document.body.style.removeProperty('--vueH');return
 }
 try{if(!live)live=create(ctx);live.update(ctx.node,ctx.ids,ctx.titles);document.body.classList.add('enMer')}
 catch(e){console.error('Exp\u00e9dition',e);mort=1;sync(false)}
}
window.MerExpedition={sync,frame(t,dt,r){if(live)try{live.frame(t,dt,r)}catch(e){console.error('Mer',e);mort=1;sync(false)}}}
})();

