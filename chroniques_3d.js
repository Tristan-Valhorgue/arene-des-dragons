/* Prologue et mise en scène des chroniques. Modèles et animations du jeu. */
window.Chroniques3D=(()=>{
 'use strict';
 const cast=[
 ['dj_abysmalis'],
 ['erebe','nihil','nihil erebe'],
 ['brasero','maelstrom sylve brasero','brasero'],
 ['maelstrom','kaldera','kaldera brasero'],
 ['maelstrom','leviathan','leviathan maelstrom'],
 ['sylve','gaia','gaia sylve'],
 ['brasero','celeste solarion','astrae'],
 ['sylve','erebe','erebe nihil'],
 ['maelstrom sylve','kaldera gaia leviathan','brasero'],
 ['dj_abysmalis','ti_gorgefonte ti_sylvorne','dj_abysmalis'],
 ['nihil','nihil','brasero maelstrom sylve']];
 const colors=[0xb362ff,0xd78aff,0xffbb60,0xff5e1c,0x68dfff,0x78ed8e,0xffdf8d,0xaf77ff,0xff984c,0x9256ff,0xffbd73];
 let renderer,playing=null,repos=0,attente=0;
 // Le second contexte garde sinon toutes les textures des dragons déjà montrés.
 function libere(){const r=renderer;if(!r||playing)return;renderer=null;r.dispose();r.forceContextLoss()}
 function mount(stage,get,num,end){
  if(!window.THREE||!get('V')||!get('T3'))return;
  const T=THREE;
  if(num&&document.getElementById('abyss-opening'))return;
  if(playing)playing.dispose();clearTimeout(repos);
  if(!renderer){
   renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
   if(T.SRGBColorSpace)renderer.outputColorSpace=T.SRGBColorSpace;else renderer.outputEncoding=T.sRGBEncoding;
   renderer.setClearColor(0,0);const neuf=renderer;neuf.domElement.addEventListener('webglcontextlost',()=>{if(renderer!==neuf)return;renderer=null;if(playing)playing.perdu()});
   renderer.domElement.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
  }
  const r=renderer,canvas=r.domElement,scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.08,140);
  if(T.ACESFilmicToneMapping!=null){r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=num===4?1.02:1.19}
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,low=get('QL')<2;
  const biome=['nuit','nuit','hub','volcan','glacier','foret','cieux','nuit','plage','volcan','nuit'][num];
  const backdrop=document.createElement('div');
  backdrop.style.cssText='opacity:0;transition:opacity .48s;position:absolute;inset:0;background:linear-gradient(180deg,#0e0b1830,#0a061254 60%,#070311d9),url(img/decors/'+biome+'-fond.webp) center / cover;pointer-events:none';
  stage.appendChild(backdrop);
  const tint=colors[num],gold=0xffce81,pi=Math.PI,models=[],items=[],chains=[];
  let vue=false,frame=0,dead=false,paused=false,shot=0,duration=7,time=0,prev=0,w=0,h=0;
  const box=(geo,mat,x=0,y=0,z=0)=>{const o=new T.Mesh(geo,mat);o.position.set(x,y,z);scene.add(o);items.push(o);return o};
  const metal=new T.MeshStandardMaterial({color:0x575360,metalness:.65,roughness:.36});


  const edge=new T.Color(tint).lerp(new T.Color(0xffeddb),.22);
  const rim=new T.DirectionalLight(edge,2.4);rim.position.set(1,5,-4);
  const fill=new T.DirectionalLight(0xc9dfff,.91);
  const focus=new T.Object3D();focus.position.set(0,1.8,0);scene.add(focus,fill);
  fill.target=focus;rim.target=focus;
  const key=new T.DirectionalLight(0xffebce,2.1);key.position.set(-4,7,5);key.target=focus;
  const glow=new T.PointLight(new T.Color(tint).lerp(new T.Color(0xffead5),.55),9,15,2);glow.position.set(0,4,4);
  const linearLight='useLegacyLights' in r?r.useLegacyLights===false:!('physicallyCorrectLights' in r)||r.physicallyCorrectLights;
  const energyScale=linearLight?1:.27;
  scene.add(key,rim,glow,new T.HemisphereLight(0xfff6e8,0x988593,1.32));
  scene.fog=new T.FogExp2(new T.Color(tint).multiplyScalar(.16),.039);
  // Geometry is batched per material, including the distant ridges and ruins.
  const dummy=new T.Object3D(),textures=[];
  function instances(geo,mat,n,pose){
   const o=new T.InstancedMesh(geo,mat,n);if(mat===rockMat){o.setColorAt(0,edge);o.instanceColor.array.fill(1)}items.push(o);scene.add(o);o.frustumCulled=false;
   for(let j=0;j<n;j++){dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);pose(dummy,j);dummy.updateMatrix();o.setMatrixAt(j,dummy.matrix)}
   return o
  }
  let seed=34821+num;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const frost=num===4,forest=num===5,fire=num===3||num===9,coast=num===8,high=num===6,night=!num||[1,7,10].includes(num);
  const groundTex=new T.TextureLoader().load('img/decors/'+biome+'-sol-1024.webp');
  textures.push(groundTex);groundTex.wrapS=groundTex.wrapT=T.RepeatWrapping;
  groundTex.anisotropy=4;
  if(T.SRGBColorSpace)groundTex.colorSpace=T.SRGBColorSpace;else groundTex.encoding=T.sRGBEncoding;
  const terrainMat=new T.MeshStandardMaterial({map:groundTex,roughness:.88,color:night?0xaaa3b6:0xdbd3cb});
  const ground=new T.PlaneGeometry(86,58,low?90:160,low?62:112).rotateX(-pi/2);
  const positions=ground.attributes.position,uv=ground.attributes.uv;
  const {sin,cos,abs,pow,max,min}=Math;
  const clamp=x=>max(0,min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x));
  function level(x,z){
   const bank=smooth((abs(x)+max(0,-z)*.4-3.8)/6);
   const ripples=sin(x*1.3+cos(z))*cos(z*.91)+.38*sin(x*3.1+z*2.7)+.12*sin(x*8.9-z*7);
   return -.12+.068*ripples+bank*(1.04+.37*ripples+.56*sin(x*.69+sin(z*.72)))+smooth((-z-9)/13)*(3.1+1.9*sin(x*.59+z*.2)+ripples*.42)
  }
  for(let i=0;i<positions.count;i++){
   const x=positions.getX(i),z=positions.getZ(i);
   positions.setY(i,level(x,z));uv.setXY(i,x/13+.017*sin(z),z/13+.018*cos(x))
  }
  ground.computeVertexNormals();box(ground,terrainMat);
  // Rounded fracture planes and weathered bedding. Share indexed meshes by size.
  const rockMat=new T.MeshStandardMaterial({map:groundTex,vertexColors:true,color:frost?0xc1def6:forest?0xa9aa72:0x9e8d95,roughness:.93});
  function outcrop(k,n,spire=false){
   const g=new T.SphereGeometry(1,n,Math.ceil(n*.72)),p=g.attributes.position;
   const shade=[],phase=k*4.716,bedding=spire?.065:.105;
   const planes=Array.from({length:9},(_,j)=>{
    const a=phase+j*2.4,b=.66*sin(j*4.17+phase);
    return [cos(a),b,sin(a),.74+.12*cos(j*7.7+phase)]
   });
   for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const bed=y+.11*x+.065*sin(3*z+phase+2*x);
    let r=1;
    for(const [a,b,c,h] of planes){
     const dot=x*a+y*b+z*c;
     if(dot>h)r=min(r,h/dot)
    }
    const cut=abs(sin(bed*9+phase+sin(4*bed+phase)));
    const split=abs(sin(4*x-2*z+phase+.7*sin(4*y+z)));
    const vein=.55*(1-smooth(cut*3))+.45*(1-smooth(split*4));
    const wear=sin(5*x+phase+3*z)*cos(6*z+4*y)+.46*sin(x*12+z*9+phase)*cos(y*14-z*3)+.19*sin(26*x-17*y+z*23);
    r*=1+.093*wear-bedding*vein;
    const taper=spire?1-.44*y:1-.09*y;
    const lift=spire?.19:.075;
    p.setXYZ(i,x*r*taper+lift*y*sin(phase),y*(.55+.45*r)+.033*sin(10*bed+phase)+x*lift+.047*wear,z*r*taper+.09*y*cos(phase));
    const light=(.44+.56*smooth((y+.47)*1.24))*(1-.46*vein+.076*wear);
    const cap=frost?smooth((y-.37)*1.9)*.58:0;
    shade.push(light+cap,light+cap,light+cap)
   }
   g.setAttribute('color',new T.Float32BufferAttribute(shade,3));
   g.computeVertexNormals();
   // Average normals at the longitudinal UV seam and poles.
   const rows=p.count/(n+1),norm=g.attributes.normal,v=new T.Vector3(),tmp=new T.Vector3();
   for(let j=0;j<rows;j++){
    const base=j*(n+1),step=j===0||j===rows-1?1:n;
    v.set(0,0,0);
    for(let i=0;i<=n;i+=step)v.add(tmp.fromBufferAttribute(norm,base+i));
    v.normalize();
    for(let i=0;i<=n;i+=step)norm.setXYZ(base+i,v.x,v.y,v.z)
   }
   return g
  }
  const batches=Array.from({length:12},()=>[]);
  function place(k,x,z,w,h,d,lean=0){
   batches[k].push([x,level(x,z)+h*(k>=8?.44:.09),z,w,h,d,lean,rand()*6.28])
  }
  for(let i=0;i<(low?112:186);i++){
   const far=i<52,side=i%2?1:-1,z=far?-10-rand()*12:rand()*15-10;
   const x=side*(far?2+rand()*22:4.65+rand()*11);
   const d=far?1.6+rand()*2.38:.15+pow(rand(),2)*1.27;
   const h=d*(far?.89+rand()*1.23:.44+rand()*.63);
   place((far?0:4)+Math.floor(rand()*4),x,z,d*1.22,h,d,.19*sin(i));
   // Detached slabs follow each parent wall downhill.
   if(d>.55)for(let j=0;j<(low?2:5);j++){
    const s=d*(.09+.36*rand()),xx=x-side*d*(.53+.67*rand()),zz=z+d*(rand()-.4)*1.65;
    if(abs(xx)>3.45||zz<-9)place(4+j%4,xx,zz,s*1.38,s*(.42+.68*rand()),s,.32*sin(i+j))
   }
  }
  if(fire||frost||high){
   for(let i=0;i<18;i++){
    const side=i%2?1:-1,x=side*(5.6+rand()*10),z=-rand()*14,h=1.2+rand()*3.4;
    for(let j=0;j<(low?3:5);j++){
     const scale=j===0?1:.21+.58*rand(),width=(frost?.27:.49)*h*Math.sqrt(scale);
     place(8+(i+j)%4,x+sin(j*3.8)*h*.38,z+cos(j*3.8)*h*.36,width,h*scale,width*.72,side*(.21*sin(i)+.08*cos(j)))
    }
   }
  }
  batches.forEach((list,k)=>{
   if(!list.length)return;
   const n=k<4?(low?14:28):k<8?(low?8:14):(low?13:24);
   const mesh=instances(outcrop(k,n,k>=8),rockMat,list.length,(o,i)=>{
    const [x,y,z,w,h,d,lean,angle]=list[i];
    o.position.set(x,y,z);o.rotation.set(.08*cos(i),angle,lean,'ZXY');o.scale.set(w,h,d)
   });
   for(let i=0;i<list.length;i++){
    const tone=.65+.4*rand();
    mesh.setColorAt(i,new T.Color(tone*(fire?1.19:1),tone,tone*(frost?1.12:.94)))
   }
  });
  instances(outcrop(13,low?5:8),rockMat,low?180:520,(o,i)=>{
   const x=(i%2?-1:1)*(2.38+rand()*7.8),z=rand()*11-6.7;
   const d=.025+pow(rand(),3)*.29;
   o.position.set(x,level(x,z)+.08*d,z);o.rotation.set(.21*sin(i),.34*i,.22*sin(i));o.scale.set(1.37*d,d*.63,d)
  });
  const basalt=new T.MeshStandardMaterial({color:high?0xffdda1:0x8c8390,map:groundTex,roughness:.86});
  const trims=new T.MeshStandardMaterial({color:0xb78947,metalness:.61,roughness:.39});
  // Three spatial scales of rock strata, independent of the source mesh UVs.
  function relief(mat){
   mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 strataP;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     #ifdef USE_INSTANCING
     strataP=(instanceMatrix*vec4(position,1.)).xyz;
     #else
     strataP=position;
     #endif`);
    shader.fragmentShader=`varying vec3 strataP;
     float grainHash(vec2 q){q=fract(q*vec2(.1031,.11369));q+=dot(q,q.yx+19.19);return fract((q.x+q.y)*q.x);}
     float rockNoise(vec2 q){
      vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
      return mix(mix(grainHash(i),grainHash(i+vec2(1.,0.)),f.x),mix(grainHash(i+vec2(0.,1.)),grainHash(i+1.),f.x),f.y);
     }
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 q=strataP.xz+strataP.y*vec2(.47,1.34);
      float seams=rockNoise(q*1.3)+.55*rockNoise(q*4.8)+.31*rockNoise(q*15.)+.18*rockNoise(q*79.);
      float cracks=abs(sin(strataP.y*11.+q.x*.79+seams*1.52));
      float flaky=rockNoise(q*35.+seams)+.42*rockNoise(q*130.);
      float sediment=smoothstep(.86,1.38,seams+.13*flaky);
      diffuseColor.rgb*=mix(vec3(.74,.78,.85),vec3(1.2,1.07,.91),sediment);
      diffuseColor.rgb*=.79+.31*flaky;
      diffuseColor.rgb*=max(.15,.16+seams*seams*.86)*(.67+.33*smoothstep(.02,.13,cracks));
      diffuseColor.rgb+=vec3(.012,.011,.014)*seams;
    `)
   }
  }
  [rockMat,terrainMat,basalt].forEach(relief);
  for(const mat of [rockMat,terrainMat,basalt]){
   mat.bumpMap=groundTex;mat.bumpScale=mat===terrainMat?.075:.125
  }
  const frostGlow=new T.MeshBasicMaterial({color:frost?0xd4faff:gold,transparent:true,opacity:.46});
  if(forest||coast||num===2){
   const blade=new T.MeshStandardMaterial({map:get('grassT')(),alphaTest:.34,side:T.DoubleSide,color:forest?0xa2c35d:0xd19c49});
   instances(new T.PlaneGeometry(1,1),blade,low?340:970,(o,i)=>{
    const x=(i%2?-1:1)*(1.8+rand()*9),z=rand()*11-7,d=.35+rand()*1.14;
    o.position.set(x,level(x,z)+d*.25,z);o.rotation.y=rand()*pi;o.scale.set(d*1.35,d,1)
   })
  }
  if(night||fire){
   const towers=Array.from({length:26},(_,i)=>{const x=(i%2?-1:1)*(3.1+rand()*16),z=-12-rand()*12;return [x,z,level(x,z)+3+rand()*8]});
   instances(new T.CylinderGeometry(.68,1.22,1,10),basalt,towers.length,(o,i)=>{
    const [x,z,h]=towers[i];o.position.set(x,h*.5,z);o.scale.y=h
   });
   instances(new T.ConeGeometry(.9,3.8,10),metal,towers.length,(o,i)=>{
    const [x,z,h]=towers[i];o.position.set(x,h+1.88,z)
   });
   instances(new T.BoxGeometry(.115,.44,.13),frostGlow,towers.length*6,(o,i)=>{
    const [x,z,h]=towers[Math.floor(i/6)];o.position.set(x+((i%3)-1)*.34,h-.67-(i%6>2?1:0),z+.71)
   })
  }
  const motes=new T.BufferGeometry(),dust=new Float32Array(210*3);
  motes.setAttribute('position',new T.BufferAttribute(dust,3));
  const plume=new T.Points(motes,new T.PointsMaterial({color:fire?0xffbe55:0xdedaff,size:.068,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  plume.frustumCulled=false;scene.add(plume);items.push(plume);
  if(night||high||num===2){
   // Ruined rib vaults. Individual keystones, setbacks, buttresses and iron collars.
   const blocks=[],bands=[];
   for(const side of [-1,1])for(let depth=0;depth<4;depth++){
    const x=side*(6+depth*1.35),z=-3.6-depth*4.4,h=6.7+depth*1.5;
    for(let i=0;i<13;i++)blocks.push([x,(i+.5)*h/13,z,1.35+.24*cos(i*.52),h/13-.026,1.72,0]);
    for(const y of [.23,1.4,h-1,h-.14])bands.push([x,y,z,1.91,.145,2.1,0]);
    blocks.push([x+side*.91,h*.35,z+.02,.78,h*.83,2.45,-side*.22]);
    for(let i=0;i<14;i++){
     if(depth===0&&i>8||depth===2&&i>11&&side<0)continue;
     const a=(i+.5)*pi/28;
     blocks.push([x*cos(a),h+abs(x)*sin(a),z,.92,abs(x)*pi/28-.018,1.47,side*a])
    }
    for(let i=0;i<3;i++)bands.push([x+(i-1)*.39,h*.52,z+.87,.08,h*.61,.09,0])
   }
   for(const [list,mat] of [[blocks,basalt],[bands,trims]])instances(new T.BoxGeometry(),mat,list.length,(o,i)=>{
    const [x,y,z,w,h,d,r]=list[i];o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.z=r
   });
  }
  if(forest||num===2||coast){
   const trees=Array.from({length:low?52:105},(_,i)=>{const a=4.9+rand()*15,z=-1-rand()*19,x=(i%2?1:-1)*(z>-7?a+3.8:a);return [x,level(x,z),z,3+rand()*9]});
   instances(new T.CylinderGeometry(.21,.56,1,9),basalt,trees.length,(o,i)=>{
    const [x,y,z,h]=trees[i];o.position.set(x,y+h/2,z);o.scale.y=h;o.rotation.z=sin(i)*.14
   });
   const leaves=new T.MeshStandardMaterial({map:get('leafT')(),alphaTest:.32,side:T.DoubleSide,color:forest?0x7bb258:0xd9a759});
   instances(new T.PlaneGeometry(1,1),leaves,trees.length*14,(o,i)=>{
    const [x,y,z,h]=trees[Math.floor(i/14)];o.position.set(x+sin(i)*1.65,y+h-rand()*2.4,z+cos(i)*1.66);o.rotation.set(rand(),i*2.4,.4*sin(i));o.scale.setScalar(4.5)
   })
  }
  const clock={value:0},energy={value:0};
  const pool=box(new T.PlaneGeometry(72,52).rotateX(-pi/2),new T.ShaderMaterial({uniforms:{clock,energy,hue:{value:new T.Color(tint)},liquid:{value:coast||frost?1:0}},transparent:true,depthWrite:false,
   vertexShader:'varying vec3 P;void main(){P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 P;uniform float clock,energy,liquid;uniform vec3 hue;
   void main(){
    vec2 p=P.xz;float d=length(p);
    float v=sin(p.x*3.+sin(p.y*4.)+.24*clock)+sin(p.y*2.6+cos(p.x*1.7)+clock*.4);
    float vein=pow(max(0.,1.-abs(v+.18*sin(p.y*17.+p.x*14.))),7.);
    float ring=exp(-19.*abs(d-2.85-.035*v))+exp(-21.*abs(d-3.17));
    float rip=pow(.5+.5*sin(p.y*29.+v*3.+clock*2.),8.);
    float light=vein*${fire?'(.64+energy)':night?'(.18+energy)':'(.035+energy*.06)'}+ring*${num?'0.0':'(.45+energy)'}+rip*liquid*.28;
    gl_FragColor=vec4(hue*(.35+light)+light*.45,min(.94,light+.13*liquid)*(1.-smoothstep(6.,17.,d)));
   }`}),0,.015,0);
  if(!num||num===7||num===9||num===10){
   for(const s of [-1,1]){
    const links=instances(new T.TorusGeometry(.156,.045,7,16),metal,25,(o,i)=>{
     const u=i/24;o.position.set(s*(.7+6*u),1.86-3*u+5.8*u*u,.05+u*2);
     o.rotation.z=s*Math.atan((-3+11.6*u)/6);o.rotateX(i%2?1.27:.11);o.scale.x=1.48
    });chains.push(links)
   }
  }
  // Light cones, impact fragments and a turbulent stream anchored to the jaw.
  const V=T.Vector3,origin=new V(),dest=new V(),direction=new V(),up=new V(0,1,0);
  const flash=new T.PointLight(tint,0,9);scene.add(flash);
  const beamMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{clock,energy,hue:{value:new T.Color(tint)}},
   vertexShader:`varying vec2 st;uniform float clock;void main(){st=uv;vec3 p=position;p.xz*=1.+.18*sin(uv.y*26.-clock*16.)+.115*cos(uv.x*31.+uv.y*14.-clock*9.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
   fragmentShader:`varying vec2 st;uniform float clock,energy;uniform vec3 hue;void main(){float v=.5+.5*sin(st.x*56.+sin(st.y*13.-clock*7.)*3.+clock*8.);gl_FragColor=vec4(hue+vec3(.55,.35,.21)*v,(.34+.5*v)*energy);}`});
  const beam=box(new T.CylinderGeometry(.42,.075,1,22,44,true),beamMat);
  const blast=box(new T.IcosahedronGeometry(1,2),new T.MeshBasicMaterial({color:0xfff5dc,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  const ripple=box(new T.TorusGeometry(1,.018,6,84),new T.MeshBasicMaterial({color:tint,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));ripple.rotation.x=pi/2;
  const debris=instances(outcrop(14,6),rockMat,58,()=>{});
  const shadowMat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 st;void main(){gl_FragColor=vec4(.012,.008,.02,.88*(1.-smoothstep(.0,.5,distance(st,vec2(.5)))));}'});
  const shadows=Array.from({length:6},()=>box(new T.PlaneGeometry(4.5,3.8).rotateX(-pi/2),shadowMat));
  const streaks=Array.from({length:5},(_,i)=>box(new T.CylinderGeometry(.082,.036,1,12,22,true),beamMat.clone()));
  function line(o,start,stop){
   direction.subVectors(stop,start);o.position.copy(start).lerp(stop,.5);o.scale.y=direction.length();o.quaternion.setFromUnitVectors(up,direction.normalize())
  }
  function jaw(m,out){
   const o=m.outer;o.updateMatrixWorld(true);
   const bone=m.head||m.ch;
   if(bone?.getWorldPosition)bone.getWorldPosition(out);
   if(!bone?.getWorldPosition||out.distanceTo(o.position)>7||out.y<o.position.y+.33)out.copy(o.position).addScaledVector(up,num===9&&shot===2?3.3:1.8);
   out.y-=.075;return out.addScaledVector(direction.set(0,0,1).applyQuaternion(o.quaternion),.37)
  }
  const beat=(p,l,m,r)=>smooth((p-l)/(m-l))*(1-smooth((p-m)/(r-m)));
  const count=low?160:450,xyz=new Float32Array(count*3);
  for(let i=0;i<xyz.length;i+=3){xyz[i]=Math.random()*18-9;xyz[i+1]=Math.random()*10;xyz[i+2]=Math.random()*13-8}
  const sparks=new T.BufferGeometry();sparks.setAttribute('position',new T.BufferAttribute(xyz,3));
  const ash=new T.Points(sparks,new T.PointsMaterial({color:num===3?gold:tint,size:.041,transparent:true,opacity:.88,blending:T.AdditiveBlending,depthWrite:false}));scene.add(ash);items.push(ash);
  function empty(){for(const {m} of models)get('rm')(m.outer);models.length=0}
  const etat=m=>(m.cr||'')+(m.b3tmp?'~':'');
  function mesure(e){
   const o=e.m.outer,b=new T.Box3();e.etat=etat(e.m);
   o.position.set(0,0,0);o.rotation.set(0,0,0);o.scale.copy(e.s0);o.updateMatrixWorld(true);
   o.traverseVisible(o=>{if(o.isMesh&&o.geometry&&o.material?.opacity!==0)b.expandByObject(o)});
   if(b.isEmpty())b.setFromObject(o);
   const dim=b.getSize(new T.Vector3()),sc=e.but/Math.max(dim.y,dim.x*.43,dim.z*.45,.01);
   o.scale.multiplyScalar(sc);e.y=-b.min.y*sc
  }
  function set(index,ms){
   if(dead)return;empty();shot=index;duration=ms/1000;prev=time=0;
   const ids=cast[num][index].split(' ');if(!index&&window.Creat)Creat.pre(cast[num].join(' ').split(' '));if(!num)for(const id of ['fond_feu','fond_eau','fond_nature','fond_lumiere','fond_ombre'])if(get('byId')(id))ids.push(id);
   ids.forEach((id,j)=>{
    const tpl=get('byId')(id)||get('byId')('nihil');if(!tpl)return;
    const m=get('buildModel')(tpl.look,0,1);if(!m.cr&&m.fig)m.fig.visible=true;
    for(const k of ['base','blob','bub','halo'])if(m[k])m[k].visible=false;
    m.el=null;scene.add(m.outer);
    const e={m,s0:m.outer.scale.clone(),but:!num?(j?1.32:4.15):ids.length===1?4.05:ids.length===2?3.13:2.41,x:(j-(ids.length-1)/2)*(ids.length===2?3.54:2.8)};
    m.fly=num!==0&&index===0&&num!==2?1:0;m.fk=m.fly?0:1;m.tk=m.fly?1:0;
    models.push(e);mesure(e)
   });
   if(!models.length){dispose();end?.();return}
   if(!canvas.parentNode)stage.appendChild(canvas);
   canvas.style.opacity=vue?'1':'0';
   if(!frame)frame=requestAnimationFrame(loop)
  }
  function loop(now){
   frame=0;if(dead)return;
   if(!stage.isConnected)return dispose();
   frame=requestAnimationFrame(loop);
   if(paused||document.hidden||vue&&!num&&document.getElementById('ad-boot')){prev=0;return}
   if(prev&&now-prev<(low?28:12))return;
   const dt=prev?Math.max(0,(now-prev)/1000):0;prev=now;time+=dt;
   try{
    if(stage.clientWidth!==w||stage.clientHeight!==h){
     w=stage.clientWidth;h=stage.clientHeight;if(!w||!h)return;
     camera.aspect=w/h;camera.updateProjectionMatrix();const f=Math.min(devicePixelRatio,low?1:1.55,(low?1152:1920)/w);
     r.setSize(Math.round(w*f),Math.round(h*f),false)
    }
    const p=Math.min(1,time/duration),u=reduce?.52:p*p*(3-2*p),t=reduce?0:time;
    const q=reduce?.16:p,side=num%2?-1:1,wide=max(1,1.26/camera.aspect);
    const intro=!num,flight=shot===0&&num!==2&&num!==9&&num!==10,duel=shot===2&&[1,3,4,7].includes(num);
    const attack=intro||duel||shot===1&&[1,3,4,7,9,10].includes(num)||num===9&&shot===2;
    const wind=beat(q,.18,.38,.54),hit=beat(q,.405,.565,.8),fireAt=attack?hit:0;
    const dash=smooth((q-.33)/.22),rise=beat(q,.06,.34,.62),recover=smooth((q-.64)/.29);
    const recoil=beat(q,.53,.64,.91),rush=beat(q,.29,.49,.79);
    const az=intro?-.74+.91*u:side*([-.7+1.12*u,.63-1.08*u,-.37+.66*u][shot]);
    const dist=(intro?12.4-5.3*u+recoil*1.6:flight||num===6&&shot>0?14-4.1*u:duel?12.4-1.5*rush:shot===1?10.3-2.7*u+recoil*1.35:11.4+1.5*u)*wide*(h<420&&(flight||num===6)||num===6&&shot===2?1.2:1);
    const camY=intro?1.06+2.42*u:flight||num===6&&shot>0?5.15-2.74*u:shot===1?1.45+1.81*u:3.26+sin(u*pi);
    const shake=reduce?0:fireAt*.052;
    camera.position.set(sin(az)*dist+shake*sin(t*53),camY+shake*cos(t*45),cos(az)*dist);
    camera.position.y=max(camera.position.y,level(camera.position.x,camera.position.z)+.85);
    camera.lookAt(0,(h<420?-.35:0)+(intro?1.79+.6*u:flight||num===6&&shot>0?2.54:1.55+.28*rise),.3);
    if(num===10&&shot===2)backdrop.style.backgroundImage='linear-gradient(#ffbd5126,#150b2099),url(img/decors/cieux-fond.webp)';
    canvas.style.filter=intro?'brightness('+(1+pow(q,17)*1.2)+')':'none';
    shadows.forEach(o=>o.visible=false);streaks.forEach(o=>o.visible=false);
    for(const e of models)if(e.etat!==etat(e.m))mesure(e);
    models.forEach(({m,x,y},j)=>{
     const o=m.outer,hero=j===0,founder=intro&&!hero,fly=founder||flight||num===6||num===10&&shot===2;
     let X=x,Y=y,Z=0,yaw=-.27*side,pitch=0,roll=0;
     if(founder){
      const a=(j-3)*.67,r=5.75-1.86*dash+1.94*recover;
      X=r*sin(a+t*.032);Z=-r*cos(a+t*.032)+1.24;
      Y+=3.04+.78*cos(j)-1.12*dash+(j===3?3.12:0)+1.65*recover+.22*sin(t*2+j);
      yaw=Math.atan2(-X,-Z);pitch=.29*rush;roll=.21*sin(j+t);
     }else if(intro){
      X=0;Y+=.35*rise+.64*recoil;Z=.27*dash-.36*recoil;
      yaw=-.31+.46*u;pitch=.12*wind-.17*recoil;
     }else if(fly){
      X+=side*(3.25-5.1*u)+.42*sin(t*.82+j);
      Y+=.68+(2.2+.63*j)*(1-smooth(q/.55))+(num===6&&shot===2?.2:1.21)*recover+.24*sin(t*1.9+j);
      Z=-5.3+6.6*smooth(q/.82)-abs(x)*.63;
      yaw=-side*(.35+.59*u);pitch=.35*rise-.37*recover;roll=side*.38*sin(q*pi*2+j*.2)
     }else if(duel){
      X=(hero?-1:1)*(2.68-(hero?1.31:.64)*rush+(!hero?.88*recoil:0));
      yaw=(hero?1:-1)*1.28;Z=hero?-.27:.25;
      Y+=hero?.86*rise:.79*recoil;pitch=hero?-.21*wind+.2*hit:-.42*recoil;roll=hero?-.13*rise:.24*recoil
     }else{
      const moving=models.length===1;
      X+=moving?side*(.7-1.4*u):-.24*x*rush;
      Z=(moving?-1.21+1.65*u:0)+.64*rush-.41*wind;
      yaw=moving?side*(-.62+.74*u):-Math.sign(x)*.69;
      pitch=-.16*wind+.13*hit;Y+=.22*rise+.05*abs(sin(t*3))
     }
     o.position.set(X,Y-(fly?0:.1),Z);o.rotation.set(pitch,yaw,roll,'YXZ');
     m.cineRate=founder?.95:hero?.81:.91;m.fly=fly||duel&&Y-y>.22?1:0;m.inhale=hero&&attack?wind:0;m.exhale=hero?fireAt:0;
     m.tailSweep=hero?rush*.55:recoil*.35;
     get('idleAnim')(m,t+j*.91);
     const sh=shadows[j];sh.visible=true;sh.position.set(X,.046,Z);sh.scale.setScalar((founder?.45:1)/(1+(Y-y)*.17))
    });
    if(window.TitansAAA3D)try{TitansAAA3D.step(t,dt*1000,scene)}catch(e){}
    if(models.some(e=>e.etat!==etat(e.m)))return;
    pool.visible=night||fire||frost||coast;clock.value=t;energy.value=.08+fireAt*.9;
    // Keep an evenly lit central volume while the camera arcs around the cast.
    const facing=sin(az),front=cos(az);
    key.position.set(6*facing-2.65*front,7.8,6*front+2.65*facing);
    fill.position.set(5*facing+4.4*front,3.7,5*front-4.4*facing);
    rim.position.set(-5*facing,6.1,-5*front);
    key.intensity=(night?2.36:frost?1.64:1.9)-fireAt*.24;
    glow.position.set(4*facing,4.2,4*front);
    glow.intensity=(8.6+3*wind)*energyScale;
    rim.intensity=2.32+fireAt*1.35;
    chains.forEach((o,j)=>{o.rotation.z=(j?-1:1)*(.012*sin(t*5)+.095*recoil);o.position.y=-1.42*recover});
    if(intro)dest.set(0,2.12+.62*recoil,.48);
    else if(duel)dest.copy(models[1].m.outer.position).addScaledVector(up,1.29);
    else dest.set(-side*2.35,.1,3.45);
    beam.visible=fireAt>.01&&!intro;
    if(beam.visible){
     jaw(models[0].m,origin);line(beam,origin,new V().copy(origin).lerp(dest,smooth((q-.41)/.13)));
     beam.scale.x=beam.scale.z=.35+fireAt
    }
    if(intro&&fireAt>.01)models.slice(1).forEach(({m},i)=>{
     const o=streaks[i];o.visible=true;o.material.uniforms.clock.value=t;o.material.uniforms.energy.value=fireAt;
     o.material.uniforms.hue.value.set([0xff8034,0x68eaff,0x91ed78,0xffe786,0xac79ff][i]);line(o,jaw(m,origin),dest)
    });
    plume.visible=fireAt>.01;
    if(plume.visible){
     for(let i=0;i<dust.length;i+=3){
      const start=intro&&models.length>1?streaks[(i/3)%(models.length-1)].position:origin;
      const f=(t*1.45+i*.618)%1,spread=.024+f*f*.43;
      dust[i]=start.x+(dest.x-start.x)*f+spread*sin(i*1.3+t*14);
      dust[i+1]=start.y+(dest.y-start.y)*f+spread*cos(i*.65+t*8);
      dust[i+2]=start.z+(dest.z-start.z)*f+spread*sin(i*4.9+t*7)
     }
     plume.material.opacity=fireAt;motes.attributes.position.needsUpdate=true
    }
    const impact=attack?beat(q,.5,.59,.79):0;
    flash.position.copy(dest);flash.intensity=impact*8.6*energyScale;
    blast.visible=impact>.01;blast.position.copy(dest);blast.scale.setScalar(.04+.28*impact);blast.material.opacity=.46*impact;
    ripple.visible=debris.visible=attack&&q>.52&&q<.92;
    if(ripple.visible){
     const f=(q-.52)/.4;ripple.position.set(dest.x,.14,dest.z);ripple.scale.setScalar(.25+6*f);ripple.material.opacity=1-f;
     for(let i=0;i<debris.count;i++){
      const d=(intro?1.18:0)+(1.1+i%8*.38)*f,a=i*2.4;
      dummy.position.set(dest.x+cos(a)*d,max(0,(intro?0:dest.y)*(1-f)+f*(1-f)*(intro?3+i%5:4+i%9)),dest.z+sin(a)*d);
      dummy.rotation.set(t*i*.19,i,t*.9);dummy.scale.setScalar((.032+i%6*.022)*(1-f));dummy.updateMatrix();debris.setMatrixAt(i,dummy.matrix)
     }
     debris.instanceMatrix.needsUpdate=true
    }
    for(let i=1;i<xyz.length;i+=3)xyz[i]=(xyz[i]+(reduce?0:dt)*(.38+(i%7)*.14)+10)%10;
    sparks.attributes.position.needsUpdate=true;ash.rotation.y=t*.043;
    r.render(scene,camera);
    if(!vue){vue=true;prev=0;backdrop.style.opacity=canvas.style.opacity='1';canvas.animate?.([{opacity:0},{opacity:1}],{duration:reduce?0:480})}
    if(!num&&p>=1)end()
   }catch(e){console.warn('Cinéma 3D',e);dispose();end?.()}
  }
  function dispose(){
   if(dead)return;dead=true;cancelAnimationFrame(frame);canvas.remove();backdrop.remove();empty();
   const mats=new Set();for(const o of items){o.geometry.dispose();mats.add(o.material);if(o.isInstancedMesh)o.dispose?.()}
   textures.forEach(t=>t.dispose());[terrainMat,rockMat,basalt,trims,metal,frostGlow].forEach(m=>mats.add(m));mats.forEach(m=>m.dispose());r.renderLists.dispose();if(playing===api)playing=null;clearTimeout(repos);repos=setTimeout(libere,4000)
  }
  const api={set,dispose,pause(on){paused=on;prev=0},perdu(){dispose();end?.()},quitte(ms){api.sort=paused=true;setTimeout(dispose,ms)}};playing=api;return api
 }
 /* v356 : film de l'ouverture demandé d'avance, pendant l'écran-titre */
 let reserve=null;
 const adresse=()=>{const f='img/cine/abysmalis-ouverture.mp4?v=328';return window.FilmsPacte?.adresse?.(f)||f};
 function prepareFilm(){
  if(window.FilmHistoire){FilmHistoire.prepare('prologue');return}
  const n=navigator.connection;if(reserve||n?.saveData||/2g$/.test(n?.effectiveType||''))return;
  const v=reserve=document.createElement('video');v.muted=v.playsInline=true;v.preload='auto';v.src=adresse()}
 function open(get,done,court){                              /* court = le film de 10 s seul (galerie) */
  if(!get('V')||!window.THREE)return false;
  if(document.getElementById('abyss-opening'))return true;
  const ov=document.createElement('div');ov.id='abyss-opening';
  ov.style.cssText='position:fixed;inset:0;background:#05030e;z-index:2147483600;color:#ffe9b7;overflow:hidden';
  ov.innerHTML=`<style>
  #abyss-opening .set{position:absolute;inset:5% 0;background:linear-gradient(#0b032485,#120c26aa),url(img/decors/nuit-fond.webp) center/cover}
  #abyss-opening .set:after{content:"";position:absolute;inset:0;z-index:2;background:radial-gradient(ellipse,transparent 30%,#04010ad6 100%);pointer-events:none}
  #abyss-opening .legend{position:absolute;z-index:3;bottom:9%;width:100%;text-align:center;letter-spacing:.22em;text-transform:uppercase;font:600 clamp(10px,1vw,16px) system-ui;text-shadow:0 2px 6px black}
  #abyss-opening b{display:block;font:700 clamp(29px,5vw,86px) Georgia;letter-spacing:.12em;margin:8px 0;color:#fff4db}
  #abyss-opening button{background:#0b0a1bc9;color:white;border:1px solid #fff5;border-radius:22px;padding:12px 19px;font:600 14px system-ui;cursor:pointer}
  </style><div class="set"></div><div class="legend">Il y a mille ans<b>Abysmalis</b><span style="display:block;margin:auto;max-width:38em;padding:0 6%;font:500 clamp(14px,1.35vw,22px)/1.4 system-ui;text-transform:none;letter-spacing:normal">Ce chasseur humain a tué tant de dragons qu’il peut désormais prendre leur forme. Neuf Seigneurs mènent son armée.</span></div><div style="position:absolute;right:3%;top:3%;z-index:5"><button>Pause</button> <button>Passer ✕</button></div>`;
  document.body.appendChild(ov);const film=!court&&!!window.FilmHistoire;if(!film)window.MusCine?.scene('ouverture');let cut,closed=false,paused=false;
  const finish=()=>{if(closed)return;closed=true;window.removeEventListener('keydown',key,true);cut?.dispose();attente=1;window.MusCine?.scene('ouverture');
   ov.innerHTML='<p style="position:absolute;inset:0;margin:auto;height:1.4em;text-align:center;opacity:0;font:600 16px system-ui">Le combat se prépare…</p>';
   ov.firstChild.animate?.([{opacity:0},{opacity:.85}],{duration:300,delay:450,fill:'forwards'});
   const suite=()=>{try{done()}catch(e){console.error('Prologue',e)}attente=0;window.MusCine?.fin();ov.style.transition='opacity .45s';setTimeout(()=>{ov.style.opacity=0;ov.style.pointerEvents='none';setTimeout(()=>ov.remove(),460)},260)};
   /* v320 : nouveau joueur : le combat du Prologue se prépare pendant le film (le rideau ne l'attend plus). Film passé avant la fin, ou appareil lent :
      on reste sur « Le combat se prépare… » jusqu'à ce que ses programmes soient prêts (5 s au plus), au lieu de lancer un combat figé plusieurs secondes. */
   setTimeout(()=>{let neuf=false;try{const sv=get('SV');neuf=!!sv&&!sv.prologueDone&&!(sv.stage|0)&&!(sv.cx|0)&&get('S').screen==='home'}catch(e){}const F=window.Fluide;if(neuf&&F&&F.quandPret)F.quandPret(suite,5000);else suite()},70)};
  const [pause,skip]=ov.querySelectorAll('button');
  pause.onclick=()=>{paused=!paused;cut?.pause(paused);pause.innerText=paused?'Reprendre':'Pause'};
  skip.onclick=finish;
  function key(e){e.stopImmediatePropagation();if(e.key==='Escape'){e.preventDefault();finish()}}
  const stage=ov.querySelector('.set');
  const fixe=[0,1].map(i=>{const x=new Image();x.alt='';x.src='img/film/m-abysmalis-'+i+'.webp?v=1';x.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:'+(i?0:.75)+';transition:opacity 1.1s';stage.appendChild(x);return x});   /* v356 : l'image du film pendant qu'il arrive */
  if(film){                                                  /* v356 : l'arrivée dans le jeu = la première séquence du film ; ce panneau reste noir dessous et enchaîne sur le combat */
   const autres=[...ov.children].filter(x=>x.tagName!=='STYLE');autres.forEach(x=>x.style.visibility='hidden');
   cut={pause(){},dispose(){if(playing===this)playing=null}};playing=cut;window.MusCine?.arrete(700);
   const suite=r=>{if(closed)return;if(r!=='non')return finish();autres.forEach(x=>x.style.visibility='');window.MusCine?.scene('ouverture');ancien()};
   FilmHistoire.joue('prologue',{couvre:1}).then(suite,()=>suite('non'));
  }else ancien();
  return true;
  function ancien(){
  window.addEventListener('keydown',key,true);
  function secours(){
   if(closed)return;
   cut?.dispose();let t=0;                                   /* v356 : film absent = ses images fixes, jamais une scène 3D */
   const iv=setInterval(()=>{if(paused||document.hidden)return;t+=100;fixe[0].style.opacity=t<3600?1:0;fixe[1].style.opacity=t<3600?0:1;if(t>=7000)finish()},100);
   cut={pause(){},dispose(){clearInterval(iv);if(playing===this)playing=null}};playing=cut;
  }
  // Master local sans piste sonore. Ses images fixes prennent le relais si la lecture échoue.
  const reseau=navigator.connection;
  if(reseau?.saveData||/2g$/.test(reseau?.effectiveType||''))secours();
  else{
   const v=reserve&&!reserve.error?reserve:document.createElement('video');reserve=null;let timer,vu=false,retire=false;
   v.muted=true;v.playsInline=true;v.disablePictureInPicture=true;
   v.style.cssText='position:absolute;width:100%;height:100%;object-fit:contain;inset:0;pointer-events:none;background:#05030e;opacity:0;transition:opacity .28s';
   const echec=()=>{if(retire||closed||paused)return;if(vu&&v.currentTime>4)finish();else secours()};
   const surveille=()=>{clearTimeout(timer);if(!paused&&!retire)timer=setTimeout(echec,vu?4000:7000)};
   const joue=()=>{surveille();v.play().catch(e=>{if(e.name!=='AbortError')echec()})};
   cut={
    pause(on){if(on){clearTimeout(timer);v.pause()}else joue()},
    dispose(){retire=true;clearTimeout(timer);v.onplaying=v.onerror=v.onended=v.onwaiting=v.ontimeupdate=null;
     v.pause();v.removeAttribute('src');v.load();v.remove();if(playing===this)playing=null}
   };
   v.onplaying=()=>{vu=true;v.style.opacity='1';surveille()};
   v.ontimeupdate=()=>{if(vu&&!v.paused)surveille()};
   v.onwaiting=surveille;v.onerror=echec;v.onended=finish;
   if(!v.src)v.src=adresse();stage.appendChild(v);playing=cut;joue()
  }}
 }
 return {open,prepareFilm,mount,plein:()=>!!attente||!!playing&&!playing.sort}
})();
