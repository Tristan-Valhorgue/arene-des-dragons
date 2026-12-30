/* Arène des Dragons — Refonte graphique AAA de « La Côte des Brisants » (fichier autonome).
   S'accroche proprement à Caverne.chapitre (chapitre 2) sans modifier cote.js ni caverne.js.
   Sans ce fichier, La Côte des Brisants fonctionne exactement comme avant.
   Apporte :
   - Ciel tropical dégradé + soleil + nuages en dérive + vol de mouettes animées + embruns dorés
   - Mer vivante en shader GLSL (dégradé turquoise lagon -> bleu abyssal, vagues animées, reflets solaires, écume ondulante)
   - Sable ridé texturé HD (normal/bump + bord mouillé brillant) + falaises côtières ocre sculptées
   - Vrais modèles Blender AAA (models/aaa/palmier.glb, epave.glb, phare.glb, barque.glb, ponton.glb, ancre.glb,
     recif.glb, tonneau_p.glb, campement.glb, coffre_pirate.glb, galion.glb, ilots.glb, ile_volc.glb, recif_mer.glb)
   - Maelström GLSL tourbillonnant pour Abyssombre, arche de corail vivant pour Carapax, faisceau de phare rotatif
   - Ennemis crabes ancrés au sable avec carapace texturée & pinces articulées, et salles de combat enrichies. */
(()=>{
'use strict';
if(!window.THREE)return;
const T=THREE;

/* ====================== 1. PALETTE DES MATIÈRES BLENDER + CHARGEUR GLB AUTONOME ====================== */
const COL={
 Rocher_Cote:'#9a9488',Ancre_Rouille:'#7a4430',Etoile_Mer:'#e8703c',Bois_Ponton:'#8a6844',
 Cordage_Marin:'#c8aa70',Laiton_Lanterne:'#d4a840',Lueur_Lanterne:'#ffb84a',Roche_Sable:'#d6c49c',
 Corail_Rose:'#f0789a',Corail_Turquoise:'#30d0c0',Perle_Nacre:'#f0ecf4',Bois_Flotte:'#9a7c58',
 Fer_Rouille:'#744630',Cordage:'#c8aa70',RocheCotiere:'#9a9488',HerbeMarine:'#4f8a3a',
 CoquillageRose:'#f0a0b8',BoisFlotte:'#9a7c58',CoquePeinte:'#3a6a9a',CordageMarin:'#c8aa70',
 BoisCamp:'#8a6844',VoileLin:'#e8dcc0',GaletsPlage:'#aaa59a',FeuDeCamp:'#ff7a2a',
 BoisPirate:'#7a4a28',LaitonOxyde:'#8a9a5a',PiecesOr:'#ffc040',RubisGeant:'#e02040',
 SableDore:'#e2c890',OyatsPlage:'#a8b060',RocheTropicale:'#8a7a6a',EauCascade:'#bfe8f4',
 MousseCascade:'#4f8a3a',CalcaireOcre:'#d4b080',PlateauHerbe:'#5a9a3a',CoqueGalion:'#6a4428',
 VoileBlanche:'#f4f0e4',OrProue:'#e0b030',SableIle:'#e2c890',JungleIle:'#3f8a3a',
 PitonRoche:'#6a5a50',EcumeIle:'#f4f8fa',SableIlot:'#e2c890',TroncPalmier:'#7a6248',
 PalmeVerte:'#4f8a3a',CalcairePlage:'#e8e0cc',BronzePatine:'#5a9a8a',FanalPhare:'#ffd070',
 RocherMarin:'#6a6a70',AnneauEcume:'#f4f8fa',BoisTiki:'#7a4a28',NacreCoquillage:'#f0ecf4',
 FlammeTiki:'#ff7a2a'
};
const EMIS=/Lueur|Fanal|Flamme|FeuDeCamp|PiecesOr|Rubis/;
const GLB_CACHE={};
let _shPBR=null;
function getShPBR(){
 if(_shPBR)return _shPBR;
 const tl=new T.TextureLoader();
 const ld=p=>{const t=tl.load('models/qg_uhq/tex/'+p+'?v=135');t.wrapS=t.wrapT=T.RepeatWrapping;t.flipY=false;t.anisotropy=4;return t};
 return(_shPBR={
  stone:{n:ld('stone_nrm.webp'),r:ld('stone_rgh.webp'),s:.75},
  wood:{n:ld('wood_nrm.webp'),r:ld('wood_rgh.webp'),s:.72},
  metal:{n:ld('metal_nrm.webp'),r:ld('metal_rgh.webp'),s:.45},
  cloth:{n:ld('cloth_nrm.webp'),r:ld('cloth_rgh.webp'),s:.50}
 });
}
function inferPBR(nm,metal,isEm){
 if(isEm)return null;
 const n=(nm||'').toLowerCase();
 if(/mer|eau|vague|ecume|nuage|soleil|perle|nacre/.test(n))return null;
 if(metal>=.35||/fer|acier|ancre|laiton|bronze|orproue/.test(n))return'metal';
 if(/bois|coque|tiki|tronc|ponton|pirate|camp/.test(n))return'wood';
 if(/voile|corde/.test(n))return'cloth';
 return'stone';
}
function mkTriUV(P,N){
 const cnt=P.length/3,U=new Float32Array(cnt*2),sc=.42;
 for(let i=0;i<cnt;i++){
  const a=i*3,ax=Math.abs(N[a]),ay=Math.abs(N[a+1]),az=Math.abs(N[a+2]);
  if(ay>=ax&&ay>=az){U[i*2]=P[a]*sc;U[i*2+1]=P[a+2]*sc}
  else if(ax>=az){U[i*2]=P[a+2]*sc;U[i*2+1]=P[a+1]*sc}
  else{U[i*2]=P[a]*sc;U[i*2+1]=P[a+1]*sc}
 }
 return U;
}

function parseGLB(buf,ton){
 const dv=new DataView(buf);
 if(dv.getUint32(0,true)!==0x46546C67)return null;
 let off=12,json=null,bin=null;
 while(off<buf.byteLength){
  const len=dv.getUint32(off,true),typ=dv.getUint32(off+4,true);off+=8;
  if(typ===0x4E4F534A)json=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,off,len)));
  else if(typ===0x004E4942)bin=new Uint8Array(buf,off,len);
  off+=len;
 }
 if(!json||!bin)return null;
 const CT={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
 const NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
 const acc=i=>{
  const a=json.accessors[i],bv=json.bufferViews[a.bufferView],C=CT[a.componentType],k=NC[a.type];
  const bo=bin.byteOffset+(bv.byteOffset||0)+(a.byteOffset||0);
  return new C(bin.buffer,bo,a.count*k);
 };
 const texCache={};
 const getTex=(ti,srgb)=>{
  if(ti==null)return null;const key=ti+(srgb?'s':'l');if(texCache[key])return texCache[key];
  const tx=json.textures&&json.textures[ti];if(!tx||tx.source==null)return null;
  const im=json.images&&json.images[tx.source];if(!im||im.bufferView==null)return null;
  const bv=json.bufferViews[im.bufferView],sl=bin.subarray(bv.byteOffset||0,(bv.byteOffset||0)+bv.byteLength);
  const url=URL.createObjectURL(new Blob([sl],{type:im.mimeType||'image/png'}));
  const t=new T.Texture();t.flipY=false;t.wrapS=t.wrapT=T.RepeatWrapping;
  if(srgb&&T.sRGBEncoding)t.encoding=T.sRGBEncoding;
  const el=new Image();el.onload=()=>{t.image=el;t.needsUpdate=true;URL.revokeObjectURL(url)};el.src=url;
  return(texCache[key]=t);
 };
 const mats=(json.materials||[]).map(m=>{
  const p=m.pbrMetallicRoughness||{},nm=m.name||'';
  const opts={roughness:p.roughnessFactor!=null?p.roughnessFactor:.72,metalness:p.metallicFactor!=null?p.metallicFactor:.08};
  if(p.baseColorTexture){
   opts.map=getTex(p.baseColorTexture.index,true);
   if(ton)opts.color=new T.Color(ton);
  }else if(COL[nm]){
   opts.color=new T.Color(COL[nm]);
  }else if(p.baseColorFactor){
   opts.color=new T.Color(p.baseColorFactor[0],p.baseColorFactor[1],p.baseColorFactor[2]);
   if(opts.color.convertSRGBToLinear)opts.color.convertSRGBToLinear();
  }else opts.color=new T.Color('#c8bca8');
  const isEm=EMIS.test(nm)||(m.emissiveFactor&&(m.emissiveFactor[0]+m.emissiveFactor[1]+m.emissiveFactor[2]>0.05));
  if(m.normalTexture){opts.normalMap=getTex(m.normalTexture.index,false);opts.normalScale=new T.Vector2(.85,.85)}
  else{
   const pk=inferPBR(nm,opts.metalness,isEm),sh=pk&&getShPBR()[pk];
   if(sh){opts.normalMap=sh.n;opts.normalScale=new T.Vector2(sh.s,sh.s);opts.roughnessMap=sh.r}
  }
  if(EMIS.test(nm)){opts.emissive=opts.color.clone();opts.emissiveIntensity=1.25}
  else if(m.emissiveFactor&&(m.emissiveFactor[0]+m.emissiveFactor[1]+m.emissiveFactor[2]>0.05)){
   opts.emissive=new T.Color(m.emissiveFactor[0],m.emissiveFactor[1],m.emissiveFactor[2]);
   if(opts.emissive.convertSRGBToLinear)opts.emissive.convertSRGBToLinear();
   opts.emissiveIntensity=.8;
  }
  if(m.doubleSided)opts.side=T.DoubleSide;
  opts.name=nm;return new T.MeshStandardMaterial(opts);
 });
 const meshGroups=(json.meshes||[]).map(ms=>{
  const g0=new T.Group();
  (ms.primitives||[]).forEach(pr=>{
   const g=new T.BufferGeometry();
   let posArr=null,nrmArr=null;
   if(pr.attributes.POSITION!=null){posArr=new Float32Array(acc(pr.attributes.POSITION));g.setAttribute('position',new T.BufferAttribute(posArr,3))}
   if(pr.attributes.NORMAL!=null){nrmArr=new Float32Array(acc(pr.attributes.NORMAL));g.setAttribute('normal',new T.BufferAttribute(nrmArr,3))}
   if(pr.indices!=null)g.setIndex(new T.BufferAttribute(acc(pr.indices),1));
   if(!nrmArr){g.computeVertexNormals();nrmArr=g.attributes.normal&&g.attributes.normal.array}
   if(pr.attributes.TEXCOORD_0!=null)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(acc(pr.attributes.TEXCOORD_0)),2));
   else if(posArr&&nrmArr)g.setAttribute('uv',new T.BufferAttribute(mkTriUV(posArr,nrmArr),2));
   const mat=mats[pr.material!=null?pr.material:0]||new T.MeshStandardMaterial({color:'#c8bca8',roughness:.8});
   const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;g0.add(m);
  });
  return g0;
 });
 const buildNode=ni=>{
  const nd=json.nodes[ni],grp=new T.Group();
  if(nd.matrix){const m4=new T.Matrix4().fromArray(nd.matrix);m4.decompose(grp.position,grp.quaternion,grp.scale)}
  else{
   if(nd.translation)grp.position.fromArray(nd.translation);
   if(nd.rotation)grp.quaternion.fromArray(nd.rotation);
   if(nd.scale)grp.scale.fromArray(nd.scale);
  }
  if(nd.mesh!=null&&meshGroups[nd.mesh])grp.add(meshGroups[nd.mesh].clone(true));
  (nd.children||[]).forEach(ci=>grp.add(buildNode(ci)));
  return grp;
 };
 const root=new T.Group();
 const sc=json.scenes&&json.scenes[json.scene||0];
 if(sc&&sc.nodes&&json.nodes)sc.nodes.forEach(ni=>root.add(buildNode(ni)));
 else meshGroups.forEach(g0=>root.add(g0));
 root.updateMatrixWorld(true);
 const box=new T.Box3().setFromObject(root);
 if(isFinite(box.min.y))root.children.forEach(c=>c.position.y-=box.min.y);
 return root;
}

const TONS={palmier:'#dde2cc',epave:'#d8cfc2',roche:'#d2cbc4'};
/* v296 (decors 9) : modèles de roche qui reçoivent l'image de roche du jeu ; clair = compense l'image, plus sombre que l'aplat */
const ROCHE_={noms:/^(falaise_g|falaise_cascade|arche_roc|recif_mer)$/,sauf:/eau|mer|vague|ecume|cascade|corail|fleur/i,clair:1.4};
function enRoche(name,g){if(!g||!ROCHE_.noms.test(name))return g;let rk=null;try{rk=Caverne.outils.F('rockMaps')()}catch(e){}if(!rk)return g;const vu=new Set();
 g.traverse(o=>{const m=o.isMesh&&o.material;if(!m||vu.has(m)||m.map||m.emissiveIntensity&&m.emissive.getHex()||m.transparent||ROCHE_.sauf.test(m.name))return;vu.add(m);m.map=rk.col;m.color.multiplyScalar(ROCHE_.clair);m.needsUpdate=true});return g}
function loadProp(name){
 if(GLB_CACHE[name])return GLB_CACHE[name];
 GLB_CACHE[name]=fetch('models/aaa/'+name+'.glb')
  .then(r=>r.ok?r.arrayBuffer():null)
  .then(b=>b?enRoche(name,parseGLB(b,TONS[name])):null)
  .catch(()=>null);
 return GLB_CACHE[name];
}
function placeProp(parent,name,x,y,z,s,ry,rx,rz,animArr){
 const holder=new T.Group();holder.position.set(x,y,z);holder.rotation.set(rx||0,ry||0,rz||0);
 if(Array.isArray(s))holder.scale.set(s[0],s[1],s[2]);else holder.scale.setScalar(s||1);
 parent.add(holder);
 loadProp(name).then(proto=>{
  if(!proto||!holder.parent)return;
  holder.add(proto.clone(true));
  if(animArr&&name==='palmier'){const ph=x*.37+z*.21;animArr.push(t=>{if(holder.parent)holder.rotation.z=(rz||0)+Math.sin(t*1.1+ph)*.028})}
  if(animArr&&(name==='galion'||name==='barque')){const ph=x*.21+z*.17,y0=y;animArr.push(t=>{if(holder.parent){holder.position.y=y0+Math.sin(t*1.25+ph)*.14;holder.rotation.z=(rz||0)+Math.sin(t*.95+ph)*.045;holder.rotation.x=(rx||0)+Math.cos(t*.8+ph)*.025}})}
 });
 return holder;
}

/* v254 : ouvert à cote.js (décor des étages 2 et 3, canons) */
window.CoteAAA={prop:placeProp,pbr:getShPBR};

/* ====================== 2. TEXTURES PROCÉDURALES HD 1024x1024 (SABLE RIDÉ, FALAISE STRATIFIÉE) ====================== */
let _sandTex=null,_sandNrm=null,_cliffTex=null,_cliffNrm=null;
function heightToNrm(hArr,N,strength,repX,repY){
 const c=document.createElement('canvas');c.width=c.height=N;
 const ctx=c.getContext('2d'),im=ctx.createImageData(N,N),d=im.data;
 const at=(x,y)=>hArr[((y&(N-1))*N)+(x&(N-1))];
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const dx=(at(x+1,y)-at(x-1,y))*strength,dy=(at(x,y+1)-at(x,y-1))*strength;
  const inv=1/Math.hypot(dx,dy,1),k=(y*N+x)*4;
  d[k]=((-dx*inv)*.5+.5)*255;d[k+1]=((-dy*inv)*.5+.5)*255;d[k+2]=(inv*.5+.5)*255;d[k+3]=255;
 }
 ctx.putImageData(im,0,0);
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repX,repY);t.anisotropy=8;
 return t;
}
function sandTextures(){
 if(_sandTex)return{map:_sandTex,nrm:_sandNrm};
 const N=1024,c1=document.createElement('canvas');c1.width=c1.height=N;
 const x1=c1.getContext('2d'),i1=x1.createImageData(N,N),hA=new Float32Array(N*N);
 for(let y=0;y<N;y++){
  for(let x=0;x<N;x++){
   const u=x/N*Math.PI*2,v=y/N*Math.PI*2;
   const rip=Math.sin(v*22+Math.sin(u*4)*1.6)*.5+.5;
   const rip2=Math.sin(u*8-v*11+Math.cos(v*3)*.9)*.5+.5;
   const grain=((Math.sin(x*12.9898+y*78.233)*43758.5453)%1+1)%1;
   const shell=grain>.992?.25:0;
   const h=rip*.56+rip2*.18+grain*.22+shell;
   hA[y*N+x]=h;
   const k=(y*N+x)*4;
   i1.data[k]=Math.min(255,210+h*38);
   i1.data[k+1]=Math.min(255,184+h*36);
   i1.data[k+2]=Math.min(255,134+h*32+shell*90);
   i1.data[k+3]=255;
  }
 }
 x1.putImageData(i1,0,0);
 _sandTex=new T.CanvasTexture(c1);_sandTex.wrapS=_sandTex.wrapT=T.RepeatWrapping;_sandTex.repeat.set(34,6);_sandTex.anisotropy=8;
 if(T.sRGBEncoding)_sandTex.encoding=T.sRGBEncoding;
 _sandNrm=heightToNrm(hA,N,3.4,34,6);
 return{map:_sandTex,nrm:_sandNrm};
}
function cliffTextures(){
 if(_cliffTex)return{map:_cliffTex,nrm:_cliffNrm};
 const N=512,c=document.createElement('canvas');c.width=c.height=N;const ctx=c.getContext('2d');
 const g=ctx.createLinearGradient(0,0,0,N);
 g.addColorStop(0,'#4f803c');g.addColorStop(.15,'#728848');g.addColorStop(.26,'#c2a072');
 g.addColorStop(.58,'#9d7e58');g.addColorStop(.85,'#755b42');g.addColorStop(1,'#524030');
 ctx.fillStyle=g;ctx.fillRect(0,0,N,N);
 const hA=new Float32Array(N*N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const u=x/N*Math.PI*2,v=y/N*Math.PI*2;
  const strata=Math.sin(v*16+Math.sin(u*3)*1.2)*.35+Math.sin(v*37-u*4)*.15;
  const crack=Math.abs(Math.sin(u*9+Math.sin(v*5)*1.5));
  hA[y*N+x]=.5+strata+(crack<.08?-.28:0);
 }
 for(let i=0;i<140;i++){
  ctx.fillStyle=i%2?'rgba(45,32,20,.18)':'rgba(242,218,178,.14)';
  ctx.fillRect(0,Math.random()*N,N,1.5+Math.random()*5);
 }
 _cliffTex=new T.CanvasTexture(c);_cliffTex.wrapS=_cliffTex.wrapT=T.RepeatWrapping;_cliffTex.repeat.set(6,1);_cliffTex.anisotropy=4;
 if(T.sRGBEncoding)_cliffTex.encoding=T.sRGBEncoding;
 _cliffNrm=heightToNrm(hA,N,4.2,6,1);
 return{map:_cliffTex,nrm:_cliffNrm};
}
function cliffTexture(){return cliffTextures().map}
function mkOrganicGeo(r,detail,amp,seed){
 const g=new T.IcosahedronGeometry(r,detail);
 const p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const d=1+amp*(Math.sin(x*3.4+seed)*Math.cos(y*2.9-seed)*Math.sin(z*3.1+seed*.7)+.45*Math.sin(x*6.8-z*5.4+seed));
  p.setXYZ(i,x*d,y*d,z*d);
 }
 g.computeVertexNormals();
 return g;
}
function addTikiFlame(parent,x,y,z,animArr){
 const flM=new T.MeshBasicMaterial({color:'#ffaa33',transparent:true,opacity:.92,blending:T.AdditiveBlending,depthWrite:false});
 const f1=new T.Mesh(new T.ConeGeometry(.18,.52,7),flM);f1.position.set(x,y,z);parent.add(f1);
 const hlM=new T.MeshBasicMaterial({color:'#ff7a20',transparent:true,opacity:.32,blending:T.AdditiveBlending,depthWrite:false});
 const h1=new T.Mesh(new T.SphereGeometry(.55,10,8),hlM);h1.position.set(x,y+.08,z);parent.add(h1);
 const ph=x*1.3+z*.9;
 if(animArr)animArr.push(t=>{
  if(!f1.parent)return;
  const k=window.VieLum&&VieLum.on?.85+.17*VieLum.feu(t,ph):.85+Math.sin(t*13+ph)*.14+Math.cos(t*21+ph)*.08;
  f1.scale.set(k,1.1+Math.sin(t*17+ph)*.22,k);
  h1.scale.setScalar(.9+k*.22);
 });
}

/* ====================== 3. SHADERS GLSL (OCÉAN TROPICAL, CIEL & MAELSTRÖM) ====================== */
function makeOceanMaterial(){
 return new T.ShaderMaterial({
  transparent:true,depthWrite:true,
  uniforms:{
   uTime:{value:0},
   uSunDir:{value:new T.Vector3(.42,.38,-.82).normalize()},
   uSunset:{value:0}
  },
  vertexShader:`
   uniform float uTime;
   varying vec3 vWorld;
   varying float vWave;
   void main(){
    vec4 wp=modelMatrix*vec4(position,1.0);
    float shore=clamp((-wp.z-7.5)/26.0,0.0,1.0);
    float w1=sin(wp.x*0.11+uTime*1.35)*0.22;
    float w2=cos(wp.z*0.18+uTime*1.10+wp.x*0.04)*0.16;
    float w3=sin((wp.x-wp.z)*0.24-uTime*1.8)*0.08;
    float w=(w1+w2+w3)*(0.25+0.85*shore);
    wp.y+=w;
    vWorld=wp.xyz;
    vWave=w;
    gl_Position=projectionMatrix*viewMatrix*wp;
   }`,
  fragmentShader:`
   uniform float uTime;
   uniform vec3 uSunDir;
   uniform float uSunset;
   varying vec3 vWorld;
   varying float vWave;
   void main(){
    float distShore=max(0.0,-vWorld.z-8.0);
    float t1=clamp(distShore/18.0,0.0,1.0);
    float t2=clamp(distShore/85.0,0.0,1.0);
    vec3 cShallow=vec3(0.24,0.84,0.84);
    vec3 cLagoon =vec3(0.08,0.56,0.72);
    vec3 cDeep   =vec3(0.05,0.22,0.44);
    vec3 col=mix(cShallow,cLagoon,smoothstep(0.0,1.0,t1));
    col=mix(col,cDeep,smoothstep(0.0,1.0,t2));
    // Normale analytique des vagues + reflets solaires scintillants
    float nx=cos(vWorld.x*0.28+uTime*1.6)*0.18+sin(vWorld.z*0.42-uTime*1.3)*0.12;
    float nz=sin(vWorld.z*0.35+uTime*1.25)*0.18+cos((vWorld.x+vWorld.z)*0.22+uTime*1.9)*0.10;
    vec3 N=normalize(vec3(nx,1.0,nz));
    vec3 V=normalize(cameraPosition-vWorld);
    vec3 H=normalize(uSunDir+V);
    float fres=pow(1.0-max(dot(N,V),0.0),3.2);
    float spec=pow(max(dot(N,H),0.0),90.0)*1.35+pow(max(dot(N,H),0.0),16.0)*0.22;
    vec3 skyRef=mix(vec3(0.58,0.86,0.98),vec3(0.98,0.62,0.40),uSunset);
    vec3 sunCol=mix(vec3(1.0,0.96,0.84),vec3(1.0,0.58,0.32),uSunset);
    col=mix(col,skyRef,fres*0.52)+sunCol*spec;
    // Double frange d'écume vivante ondulant sur le sable mouillé
    float waveEdge=sin(vWorld.x*0.18+uTime*1.2)*1.1+sin(vWorld.x*0.47-uTime*0.8)*0.45;
    float edge1=exp(-pow((distShore-0.9-waveEdge*0.45)/0.85,2.0));
    float edge2=exp(-pow((distShore-4.2-sin(vWorld.x*0.14+uTime*1.6)*1.3)/0.70,2.0))*0.55;
    float crest=smoothstep(0.24,0.38,vWave)*0.35;
    float foam=clamp(edge1+edge2+crest,0.0,1.0);
    col=mix(col,vec3(0.96,0.99,1.0),foam*0.88);
    // Brume d'horizon douce
    float fogD=clamp(length(vWorld.xz-cameraPosition.xz)/210.0,0.0,1.0);
    vec3 fogC=mix(vec3(0.78,0.90,0.96),vec3(0.95,0.70,0.52),uSunset);
    col=mix(col,fogC,fogD*fogD*0.75);
    float alpha=clamp(0.45+distShore*0.32+foam*0.5,0.0,0.97);
    gl_FragColor=vec4(col,alpha);
   }`
 });
}

function makeSkyDome(){
 const mat=new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  uniforms:{uSunset:{value:0},uSunDir:{value:new T.Vector3(.42,.28,-.86).normalize()}},
  vertexShader:`varying vec3 vDir;void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`
   uniform float uSunset;
   uniform vec3 uSunDir;
   varying vec3 vDir;
   void main(){
    float h=clamp(vDir.y,0.0,1.0);
    vec3 zenDay=vec3(0.18,0.54,0.88),horDay=vec3(0.76,0.92,0.98);
    vec3 zenSun=vec3(0.26,0.22,0.48),horSun=vec3(0.98,0.62,0.38);
    vec3 col=mix(mix(horDay,horSun,uSunset),mix(zenDay,zenSun,uSunset),pow(h,0.55));
    float sd=max(dot(normalize(vDir),normalize(uSunDir)),0.0);
    vec3 sCol=mix(vec3(1.0,0.96,0.82),vec3(1.0,0.68,0.34),uSunset);
    col+=sCol*(pow(sd,220.0)*1.8+pow(sd,14.0)*0.32);
    gl_FragColor=vec4(col,1.0);
   }`
 });
 const m=new T.Mesh(new T.SphereGeometry(280,28,16),mat);
 m.renderOrder=-10;
 return m;
}

function makeMaelstrom(rIn,rOut){
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{uTime:{value:0}},
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`
   uniform float uTime;
   varying vec2 vUv;
   void main(){
    vec2 p=vUv*2.0-1.0;float r=length(p);if(r>1.0)discard;
    float a=atan(p.y,p.x);
    float sw=sin(a*5.0-r*14.0+uTime*3.6)*0.5+0.5;
    float foam=smoothstep(0.62,0.95,sw)*smoothstep(0.12,0.45,r)*(1.0-smoothstep(0.65,1.0,r));
    vec3 col=mix(vec3(0.03,0.10,0.24),vec3(0.14,0.48,0.68),smoothstep(0.15,0.85,r));
    col=mix(col,vec3(0.84,0.96,1.0),foam*0.85);
    float alpha=(1.0-smoothstep(0.62,1.0,r))*(0.82-0.25*smoothstep(0.5,1.0,r));
    gl_FragColor=vec4(col,alpha);
   }`
 });
 const m=new T.Mesh(new T.CircleGeometry(rOut,48),mat);
 m.rotation.x=-Math.PI/2;
 return m;
}

/* ====================== 4. CONSTRUCTEURS DE DÉTAILS VIVANTS (MOUETTES, CORAIL, NUAGES, EMBRUNS) ====================== */
function addSeagulls(parent,animArr,centerX){
 const g=new T.Group();parent.add(g);
 const bm=new T.MeshStandardMaterial({color:'#f6f8fa',roughness:.6,side:T.DoubleSide});
 const tm=new T.MeshStandardMaterial({color:'#2c3440',roughness:.7});
 const birds=[];
 for(let k=0;k<10;k++){
  const b=new T.Group();
  const body=new T.Mesh(new T.ConeGeometry(.09,.42,5),bm);body.rotation.x=Math.PI/2;b.add(body);
  const wL=new T.Mesh(new T.BoxGeometry(.48,.025,.14),bm);wL.position.x=.24;
  const wR=new T.Mesh(new T.BoxGeometry(.48,.025,.14),bm);wR.position.x=-.24;
  const pL=new T.Group(),pR=new T.Group();pL.add(wL);pR.add(wR);b.add(pL,pR);
  const tip=new T.Mesh(new T.ConeGeometry(.04,.12,4),tm);tip.position.z=-.24;tip.rotation.x=-Math.PI/2;b.add(tip);
  g.add(b);
  birds.push({b,pL,pR,cx:(centerX||0)+(k-4.5)*16,cz:-10-(k%3)*9,rad:7+k%4*3,y:7.5+(k%4)*2.2,sp:.38+(k%3)*.12,ph:k*1.3});
 }
 animArr.push(t=>{
  if(!g.parent)return;
  for(const o of birds){
   const a=t*o.sp+o.ph;
   o.b.position.set(o.cx+Math.cos(a)*o.rad,o.y+Math.sin(t*1.4+o.ph)*.6,o.cz+Math.sin(a)*o.rad*.65);
   o.b.rotation.y=-a;
   const fl=Math.sin(t*6.5+o.ph)*.52;
   o.pL.rotation.z=fl;o.pR.rotation.z=-fl;
  }
 });
}

function addCoralArch(parent,x,z,scale){
 const g=new T.Group();g.position.set(x,0,z);g.scale.setScalar(scale||1);parent.add(g);
 const rockM=new T.MeshStandardMaterial({map:cliffTexture(),color:'#b8a48c',roughness:.82});
 const c1=new T.MeshStandardMaterial({color:'#f25c78',roughness:.42,emissive:'#5a1420',emissiveIntensity:.25});
 const c2=new T.MeshStandardMaterial({color:'#ff9938',roughness:.42,emissive:'#5a2a08',emissiveIntensity:.20});
 const c3=new T.MeshStandardMaterial({color:'#2ed0c0',roughness:.38,emissive:'#0a3a38',emissiveIntensity:.28});
 const mats=[c1,c2,c3];
 // Arche rocheuse côtière crénelée en pierre calcaire + éventails de corail vivant
 const pts=[];
 for(let i=0;i<=16;i++){
  const a=i/16*Math.PI;
  pts.push(new T.Vector3(Math.cos(a)*4.6,Math.sin(a)*4.2,Math.sin(a*3)*.22));
 }
 const curve=new T.CatmullRomCurve3(pts);
 const tube=new T.TubeGeometry(curve,28,.62,8,false);
 const pos=tube.attributes.position;
 for(let i=0;i<pos.count;i++){
  const vx=pos.getX(i),vy=pos.getY(i),vz=pos.getZ(i);
  const n=(Math.sin(vx*2.7+vy*3.1)*Math.cos(vz*2.9))*.18;
  pos.setXYZ(i,vx+n,vy+n*.7,vz+n);
 }
 tube.computeVertexNormals();
 const arch=new T.Mesh(tube,rockM);arch.castShadow=arch.receiveShadow=true;g.add(arch);
 // Touffes de corail coloré tout le long de la crête et des pieds de l'arche
 for(let i=1;i<=15;i++){
  const p=pts[i];
  for(let j=0;j<2;j++){
   const sp=new T.Mesh(new T.ConeGeometry(.14+.05*j,.65+.35*((i+j)%3),5),mats[(i+j)%3]);
   sp.position.set(p.x+(j-.5)*.4,p.y+.42,p.z+((i+j)%2-.5)*.4);
   sp.rotation.set((j-.5)*.45,i*.6,(p.x/4.6)*.35);g.add(sp);
  }
 }
 return g;
}

/* v296 : CARTE de la Côte seulement. Arche de roche (une forme, faite une fois) et coraux branchus (une forme, 3 couleurs, un objet par couleur). */
let _archeG=null,_corailG=null;
const ARCHE={larg:4.6,haut:4.3,ep:.95,pieds:.55,grain:.3},CORAUX=['#e8637c','#f0904a','#3fbfb0'];
function archeGeo(){
 if(_archeG)return _archeG;
 const NS=56,NR=14,P=[],U=[],I=[],b=(x,y,z)=>Math.sin(x*1.9+y*2.3)*Math.cos(z*2.1-x*1.3)+.5*Math.sin(x*4.7-z*3.9+y*3.1)+.25*Math.sin(y*9.1+x*7.3);
 for(let i=0;i<=NS;i++){
  const t=i/NS,a=-.06*Math.PI+t*1.12*Math.PI,cx=Math.cos(a)*ARCHE.larg,cy=Math.sin(a)*ARCHE.haut,nx=Math.cos(a),ny=Math.sin(a);
  const pied=Math.pow(Math.abs(t*2-1),2.2),r=ARCHE.ep*(1+ARCHE.pieds*pied)*(1+.16*Math.sin(t*17)+.1*Math.sin(t*31+1));
  for(let j=0;j<=NR;j++){
   const f=j/NR*Math.PI*2,c=Math.cos(f),s=Math.sin(f);let x=cx+nx*c*r,y=cy+ny*c*r,z=s*r*1.15;
   const h=b(x,y,j===NR?0:z)*ARCHE.grain*r,st=Math.round(y*2.2)/2.2;                    // strates : la roche se casse par bancs horizontaux
   x+=nx*c*h;z+=s*h;y+=ny*c*h*.6+(st-y)*.22;P.push(x,y,z);U.push(x*.16+z*.1,y*.16);
  }
 }
 for(let i=0;i<NS;i++)for(let j=0;j<NR;j++){const a=i*(NR+1)+j,d=a+NR+1;I.push(a,d,a+1,d,d+1,a+1)}
 for(let i=0;i<=NS;i++){const a=(i*(NR+1))*3,d=a+NR*3;for(let k=0;k<3;k++)P[d+k]=P[a+k]}   // couture fermée
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();
 return _archeG=g;
}
/* un pied de corail : 7 branches courbes et fourchues, 5 pans, pointes arrondies */
function corailGeo(){
 if(_corailG)return _corailG;
 const P=[],I=[];let sd=71;const rn=()=>(sd=(sd*16807)%2147483647)/2147483647;
 /* une branche, puis ses deux fourches (posées après elle : ses anneaux restent d'un seul bloc) */
 const pose=(o,d,l,r)=>{const fk=[],f0=(o,d,l,r)=>{const m=4,b0=P.length/3,p=o.clone(),v=d.clone(),A=new T.Vector3(),B=new T.Vector3(),up=new T.Vector3(.3,1,.2).normalize();
   for(let i=0;i<=m;i++){const t=i/m,q=r*(1-.38*t)*(i===m?.62:1);A.crossVectors(v,up).normalize();B.crossVectors(v,A).normalize();
    for(let j=0;j<5;j++){const a=j/5*Math.PI*2,c=Math.cos(a)*q,s=Math.sin(a)*q;P.push(p.x+A.x*c+B.x*s,p.y+A.y*c+B.y*s,p.z+A.z*c+B.z*s)}
    if(i===2)fk.push([p.clone(),v.clone(),l,r]);v.y+=.1;v.normalize();p.addScaledVector(v,l/m)}
   for(let i=0;i<m;i++)for(let j=0;j<5;j++){const a=b0+i*5+j,b=b0+i*5+(j+1)%5;I.push(a,b,a+5,b,b+5,a+5)}
   const e=P.length/3;P.push(p.x,p.y,p.z);for(let j=0;j<5;j++)I.push(b0+m*5+j,b0+m*5+(j+1)%5,e)};
  f0(o,d,l,r);const k=fk.splice(0);k.forEach(([p,v,l,r])=>[-1,1].forEach(s=>f0(p,v.clone().add(new T.Vector3((rn()-.5)*.6+s*.5,.1,(rn()-.5)*1)).normalize(),l*.55,r*.7)))};
 for(let k=0;k<7;k++){const a=k/7*Math.PI*2+rn()*.6,q=k?.75:.1;pose(new T.Vector3(Math.cos(a)*.16*q,-.1,Math.sin(a)*.16*q),new T.Vector3(Math.cos(a)*q,1.1,Math.sin(a)*q).normalize(),.85+rn()*.5,.115+rn()*.04)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();return _corailG=g;
}
function archeCarte(parent,x,z,s,ry,corail){
 const g=new T.Group();g.position.set(x,-.2,z);g.scale.setScalar(s);g.rotation.y=ry||0;parent.add(g);
 const m=new T.Mesh(archeGeo(),new T.MeshStandardMaterial({color:'#a08c74',normalMap:getShPBR().stone.n,normalScale:new T.Vector2(1.1,1.1),roughness:.94}));m.castShadow=m.receiveShadow=true;g.add(m);
 if(!corail)return g;
 const O=new T.Object3D(),L=[[],[],[]],doigt=window.matchMedia&&matchMedia('(pointer:coarse)').matches,N=doigt?13:20,NB=doigt?10:14;
 for(let i=0;i<N;i++){                                                                 // au pied des deux piles (plus serré), puis quelques touffes sur la crête
  const h=n=>{const v=Math.sin(i*12.9+n*78.2)*43758.5;return v-Math.floor(v)},bas=i<NB,c=i%2?1:-1,a=bas?0:.3+(i-NB)/Math.max(1,N-NB-1)*2.5;
  bas?O.position.set(c*(ARCHE.larg+(h(1)-.4)*2.2),.12+(h(2)>.6?.5+h(3)*.9:0),(h(4)-.35)*2.6+.7):O.position.set(Math.cos(a)*(ARCHE.larg+.75),Math.sin(a)*(ARCHE.haut+.75),(h(4)-.5)*.9);
  O.rotation.set((h(5)-.5)*.5,h(6)*6.3,bas?0:-Math.cos(a)*.7);O.scale.setScalar((bas?.75:.5)*(.7+h(7)*.7));O.updateMatrix();L[(i*7+(bas?0:1))%3].push(O.matrix.clone());
 }
 L.forEach((l,k)=>{if(!l.length)return;const im=new T.InstancedMesh(corailGeo(),new T.MeshStandardMaterial({color:CORAUX[k],roughness:.55}),l.length);l.forEach((q,i)=>im.setMatrixAt(i,q));im.frustumCulled=false;im.castShadow=true;g.add(im)});
 return g;
}

function addClouds(parent,animArr){
 const g=new T.Group();parent.add(g);
 const cm=new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.72,depthWrite:false});
 const clouds=[];
 for(let i=0;i<14;i++){
  const cl=new T.Group();
  for(let j=0;j<4;j++){
   const p=new T.Mesh(new T.SphereGeometry(4+j%2*2.2,10,8),cm);
   p.position.set((j-1.5)*4.2,Math.sin(j)*1.2,(j%2)*1.5);p.scale.set(1.5,.42,.9);cl.add(p);
  }
  cl.position.set(-40+i*22,28+(i%4)*5,-75-(i%3)*28);
  g.add(cl);clouds.push(cl);
 }
 let debut;
 animArr.push(t=>{
  if(!g.parent)return;
  const temps=t-(debut??=t);
  clouds.forEach((c,i)=>{c.position.x=-50+(10+i*22+.72*temps*(1+(i%3)*.3))%310});
 });
}

let _embT=null;
function embrunTex(){if(_embT)return _embT;const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d'),g=x.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'#fff');g.addColorStop(.35,'rgba(255,255,255,.7)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,32,32);return _embT=new T.CanvasTexture(c)}
function addSeaSpray(parent,animArr){
 const N=120,pos=new Float32Array(N*3);
 for(let i=0;i<N;i++){pos[i*3]=-15+Math.random()*175;pos[i*3+1]=.4+Math.random()*5.5;pos[i*3+2]=-10+Math.random()*24}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));
 const mat=new T.PointsMaterial({map:embrunTex(),color:'#fff8e0',size:.22,transparent:true,opacity:.55,depthWrite:false});
 const pts=new T.Points(geo,mat);parent.add(pts);
 const origine=pos.slice();let debut;
 animArr.push(t=>{
  if(!pts.parent)return;
  const a=geo.attributes.position.array;
  const temps=t-(debut??=t);
  for(let i=0;i<N;i++){
   const j=i*3;
   a[j]=-15+(origine[j]+15+1.08*temps)%180;
   a[j+1]=origine[j+1]-.24*Math.cos(t*1.5+i);
  }
  geo.attributes.position.needsUpdate=true;
 });
}

/* ====================== 5. AMÉLIORATION DES CRABES & ENNEMIS DE LA CÔTE ====================== */
function enhanceHabille(){
 return;   /* v254 : voir habille() de cote.js */
 if(!window.Cote||!Cote.habille||Cote.habille._aaa)return;
 const h0=Cote.habille;
 Cote.habille=function(m,L){
  h0.apply(this,arguments);
  try{
   if(!m||!L||m._ctAAA)return;m._ctAAA=1;
   if(L.ctF==='crabe'&&m.body){
    const g=m.body.children[m.body.children.length-1];
    if(g&&g.isGroup){
     // Ancre le crabe sur le sable au lieu de flotter + ajoute de vraies pattes articulées et pinces recourbées
     g.position.y=-0.34;
     const cs=new T.MeshStandardMaterial({color:L.c||'#b8482a',roughness:.38,metalness:.14});
     const cl=new T.MeshStandardMaterial({color:L.c2||'#f0c090',roughness:.42,metalness:.10});
     m.mats.push(cs,cl);
     [-1,1].forEach(s=>{
      for(let k=0;k<3;k++){
       const leg=new T.Mesh(new T.ConeGeometry(.075,.68,6),cs);
       leg.position.set(s*(1.22+k*.04),.16,(k-1)*.42);leg.rotation.set(0,0,-s*.45);g.add(leg);
      }
      if(!L.ctBig){
       const claw=new T.Mesh(new T.SphereGeometry(.34,12,10),cs);
       claw.position.set(s*1.05,.52,.82);claw.scale.set(.8,.65,1.45);g.add(claw);
       const tip=new T.Mesh(new T.ConeGeometry(.14,.42,6),cl);
       tip.position.set(s*.94,.54,1.25);tip.rotation.set(Math.PI/2,0,s*.25);g.add(tip);
      }
     });
    }
   }
  }catch(e){}
 };
 Cote.habille._aaa=1;
}

/* ====================== 6. SUBLIMATION DE L'ÉCRAN 3D DE LA CÔTE (scene) ====================== */
let _sky=null,_oceanMat=null,_extraAnims=[],_sunsetK=0;
const NP=t=>new T.Vector3(t*14,0,Math.sin(t*.9)*2.2);
const campPos=i=>NP(i).add(new T.Vector3(2.4,0,-1.6));

function upgradeMapScene(E){
 try{
  const root=E.root,ST=Cote.__s;
  if(!root)return;
  _extraAnims=[];_sunsetK=0;

  // 1) Dôme céleste tropical + soleil radieux + nuages en dérive
  _sky=makeSkyDome();root.add(_sky);
  addClouds(root,_extraAnims);
  addSeagulls(root,_extraAnims,55);
  addSeaSpray(root,_extraAnims);

  // 2) Mer GLSL vivante + Sable texturé HD 1024x1024 + Nettoyage des primitives moches
  const {map:sMap,nrm:sNrm}=sandTextures();
  _oceanMat=makeOceanMaterial();
  const toHide=[];
  root.children.forEach(ch=>{
   if(!ch.isMesh)return;
   const g=ch.geometry;
   if(ST&&ST.sea&&g===ST.sea.g){
    ch.material=_oceanMat;
    return;
   }
   if(ST&&ST.foam&&ch===ST.foam){toHide.push(ch);return}
   if(ST&&ST.ile&&ch===ST.ile){toHide.push(ch);return}
   if(ST&&ST.wp&&ch===ST.wp){toHide.push(ch);return}
   if(g&&g.type==='PlaneGeometry'&&g.attributes&&g.attributes.color){
    // C'est la plage de sable -> texture 1024x1024 + normal map tangent-space !
    ch.material=new T.MeshStandardMaterial({
     map:sMap,normalMap:sNrm,normalScale:new T.Vector2(.75,.75),vertexColors:true,roughness:.80,metalness:.04
    });
    return;
   }
   if(g&&g.type==='TorusGeometry'){toHide.push(ch);return} // vieux donut gris de Carapax
   if(g&&g.type==='BufferGeometry'){
    // Les 4 fusions primitives de cote.js (RO, PA, FE, WO)
    toHide.push(ch);
   }
  });
  toHide.forEach(m=>{m.visible=false});

  // 3) Bande de sable mouillé réfléchissant + flaques d'eau de marée (tidal pools) miroirs !
  const wetGeo=new T.PlaneGeometry(520,5.6,40,2);wetGeo.rotateX(-Math.PI/2);
  const wetMat=new T.MeshStandardMaterial({color:'#9e855c',normalMap:sNrm,normalScale:new T.Vector2(.3,.3),roughness:.16,metalness:.28,transparent:true,opacity:.68});
  const wet=new T.Mesh(wetGeo,wetMat);wet.position.set(60,.02,-7.4);root.add(wet);
  const poolM=new T.MeshStandardMaterial({color:'#2ab8be',roughness:.08,metalness:.42,transparent:true,opacity:.72});
  for(let k=0;k<14;k++){
   const pl=new T.Mesh(new T.CircleGeometry(1.4+(k%3)*.65,24),poolM);
   pl.rotation.x=-Math.PI/2;pl.scale.set(1.5,1,0.75);
   pl.position.set(-4+k*10.5+Math.sin(k*2.1)*1.8,.032,-5.4+(k%3)*.75);
   root.add(pl);
  }

  // 4) Falaises côtières ocre sculptées HD + vraies falaises/cascades Blender + végétation luxuriante
  const {map:cMap,nrm:cNrm}=cliffTextures();
  const cliffMat=new T.MeshStandardMaterial({map:cMap,normalMap:cNrm,normalScale:new T.Vector2(1.0,1.0),roughness:.86});
  const bushGeo=mkOrganicGeo(1,2,.22,3.1),cliffGeo=mkOrganicGeo(1,2,.24,1.7),pebGeo=mkOrganicGeo(1,1,.2,5.3);
  const bushMats=[
   new T.MeshStandardMaterial({color:'#3b7e34',roughness:.78}),
   new T.MeshStandardMaterial({color:'#4f9440',roughness:.78}),
   new T.MeshStandardMaterial({color:'#7a9c46',roughness:.82})
  ];
  const cliffG=new T.Group();root.add(cliffG);
  for(let k=0;k<30;k++){
   const x=-24+k*6.8+Math.sin(k*2.3)*2.0,z=23+Math.cos(k*1.7)*3.4,h=8+Math.abs(Math.sin(k*1.3))*10;
   const r=new T.Mesh(cliffGeo,cliffMat);
   r.position.set(x,h*.42,z);r.scale.set(5.2+(k%3)*1.5,h*.68,4.0);r.rotation.set(k*.35,k*.9,0);
   cliffG.add(r);
   // Massifs de végétation tropicale & herbes côtières au pied des dunes
   for(let j=0;j<3;j++){
    const b=new T.Mesh(bushGeo,bushMats[(k+j)%3]);
    b.position.set(x+(j-1)*2.4,.35,10.5+((k+j)%5)*2.1);b.scale.set(1.3+(j%2)*.4,.65+(j%2)*.2,1.15);
    cliffG.add(b);
   }
  }
  // Grandes falaises & cascades Blender AAA en arrière-plan + arches rocheuses !
  for(let k=0;k<6;k++){
   placeProp(root,k%2?'falaise_cascade':'falaise_g',-8+k*28,-0.3,17.5+(k%2)*2.5,2.4+(k%2)*.4,Math.PI+(k%3-.5)*.25);
  }
  archeCarte(root,18,-13.5,1.15,.4);archeCarte(root,88,-14.5,1.3,-.35);
  for(let k=0;k<8;k++)placeProp(root,'dune',-6+k*20,-0.15,19.5+(k%2)*2.2,1.8+(k%3)*.25,k*.7);

  // 5) Chemin de planches de bois flotté + coquillages & étoiles de mer reliant les 10 rencontres !
  const plankM=new T.MeshStandardMaterial({color:'#8b6b48',normalMap:getShPBR().wood.n,normalScale:new T.Vector2(.8,.8),roughness:.88});
  const starM=new T.MeshStandardMaterial({color:'#f26a48',roughness:.55});
  const shellM=new T.MeshStandardMaterial({color:'#f6e4d2',roughness:.35,metalness:.1});
  const plankGeo=new T.BoxGeometry(1.15,.08,.42);
  for(let step=0;step<62;step++){
   const t=step/62*9.1,p=NP(t),p2=NP(t+.08);
   const ang=Math.atan2(p2.x-p.x,p2.z-p.z);
   const pl=new T.Mesh(plankGeo,plankM);
   pl.position.set(p.x,.045,p.z+Math.sin(step*1.7)*.18);
   pl.rotation.set(0,ang+Math.sin(step*2.3)*.12,0);
   pl.receiveShadow=true;root.add(pl);
   if(step%4===0){
    const st=new T.Mesh(new T.CylinderGeometry(.24,.28,.06,5),step%8===0?starM:shellM);
    st.position.set(p.x+(step%2?1:-1)*(1.8+(step%3)*.7),.04,p.z-1.6+(step%3)*.8);
    root.add(st);
   }
  }

  // 6) VRAIS MODÈLES BLENDER AAA le long de toute La Côte des Brisants (dense, vivant, zéro vide !)
  // 40 Palmiers AAA oscillant dans la brise (dunes + bosquets côté plage)
  for(let k=0;k<40;k++){
   const x=-12+k*4.2+Math.sin(k*3.1)*1.8,z=Math.sin(.9*x/14)*2.2+7.2+4.2+((k*5)%8)*.95,sc=1.45+(k%4)*.24;
   placeProp(root,'palmier',x,0,z,sc,k*1.9,0,(k%2?1:-1)*.08,_extraAnims);
  }
  // Épaves, barques tanguantes, pontons, ancres, récifs, campements, coffres pirates, tonneaux, tikis & phare !
  const stoneM=new T.MeshStandardMaterial({color:'#7a746c',normalMap:getShPBR().stone.n,roughness:.9});
  for(let i=0;i<10;i++){
   const p=NP(i),cp=campPos(i);
   // Cercle de galets sculptés autour du feu de camp
   for(let s=0;s<7;s++){
    const a=s/7*Math.PI*2,st=new T.Mesh(pebGeo,stoneM);
    st.position.set(p.x-.8+Math.cos(a)*.55,.08,p.z+1.8+Math.sin(a)*.55);st.scale.set(.18,.11,.16);root.add(st);
   }
   // Torches Tiki avec flammes vacillantes encadrant chaque étape
   placeProp(root,'tiki',p.x-1.2,0,p.z-6.2,1.25,i*.9);
   addTikiFlame(root,p.x-1.2,2.45,p.z-6.2,_extraAnims);
   if(i%2===0){
    placeProp(root,'tiki',p.x+4.2,0,p.z+4.2,1.15,i*1.3);
    addTikiFlame(root,p.x+4.2,2.25,p.z+4.2,_extraAnims);
   }
   if(i===0||i===6)placeProp(root,'epave',p.x+6.8,-0.15,p.z-5.2,2.15,0.55+i*.3);
   if(i===1||i===5||i===7)placeProp(root,'barque',p.x+5.4,-0.08,p.z-6.4,1.7,1.1+i*.4,0,0,_extraAnims);
   if(i===3||i===8)placeProp(root,'ponton',p.x+5.8,-0.1,p.z-6.2,1.65,0.2);
   if(i===2||i===7)placeProp(root,'coffre_pirate',p.x+2.6,0,p.z+3.2,1.35,-0.5+i*.3);
   placeProp(root,'tonneau_p',p.x-3.4,0,p.z-4.6,1.2,i*1.5);
   if(i===4){
    // Le Phare noyé (rencontre 5) : vrai phare Blender AAA + faisceau doré rotatif !
    placeProp(root,'phare',p.x+6.5,-0.2,p.z-8.0,2.55,0.4);
    const beam=new T.Mesh(
     new T.ConeGeometry(1.1,13,16,1,true),
     new T.MeshBasicMaterial({color:'#ffe89a',transparent:true,opacity:.16,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
    );
    const piv=new T.Group();piv.position.set(p.x+6.5,7.8,p.z-8.0);
    beam.position.set(6.5,0,0);beam.rotation.z=Math.PI/2;piv.add(beam);root.add(piv);
    _extraAnims.push(t=>{if(piv.parent)piv.rotation.y=t*.75});
   }
   // Accessoires côtiers nets au premier plan & récifs coralliens
   const nearProps=['recif','ancre','campement','coffre_pirate','recif'];
   placeProp(root,nearProps[i%nearProps.length],p.x+1.8,0,p.z+5.2,1.4,i*1.1);
   placeProp(root,'recif',p.x+7.4,-0.1,p.z-7.2,1.55+(i%2)*.25,i*.8);
   // Récifs marins émergents au large
   placeProp(root,'recif_mer',p.x+4,-0.4,-22-(i%3)*9,2.1+(i%2)*.5,i*1.3);
  }
  // 3 Galions tanguants à l'horizon + îlots tropicaux + vraie île volcanique fumante (chapitre 3)
  placeProp(root,'galion',22,-0.2,-46,2.85,0.35,0,0,_extraAnims);
  placeProp(root,'galion',78,-0.2,-54,2.6,-0.25,0,0,_extraAnims);
  placeProp(root,'galion',122,-0.2,-52,3.1,-0.45,0,0,_extraAnims);
  placeProp(root,'ilots',52,-0.3,-72,3.8,0.6);
  placeProp(root,'ilots',104,-0.3,-76,3.4,-0.5);
  placeProp(root,'ile_volc',148,-0.5,-145,9.5,0.2);
  // Panache de fumée volcanique & lueur rougeoyante au sommet de l'île volcanique
  const vGlow=new T.Mesh(new T.SphereGeometry(5.5,12,10),new T.MeshBasicMaterial({color:'#ff5a18',transparent:true,opacity:.35,blending:T.AdditiveBlending,depthWrite:false}));
  vGlow.position.set(148,16,-145);root.add(vGlow);
  _extraAnims.push(t=>{if(vGlow.parent)vGlow.scale.setScalar(.92+Math.sin(t*2.4)*.14)});

  // 7) Décors de Geôliers AAA : Arche de corail (Carapax) + Maelström GLSL (Abyssombre)
  const c2=campPos(2);archeCarte(root,c2.x,c2.z-1.6,1.25,0,1);
  const c9=campPos(9);
  const mael=makeMaelstrom(1.5,8.6);mael.position.set(c9.x,0.06,c9.z-4.2);root.add(mael);
  _extraAnims.push(t=>{if(mael.parent)mael.material.uniforms.uTime.value=t});
 }catch(e){console.warn('Côte AAA (scene) :',e)}
}

/* ====================== 7. SUBLIMATION DES SALLES DE COMBAT DE LA CÔTE (salle) ====================== */
function upgradeBattleRoom(G,T3){
 try{
  if(!T3||!T3.env)return;
  const i=G&&G.cavI!=null?G.cavI:0,e=Cote.RENC[i]||Cote.RENC[0];
  const Ev=T3.env;
  // Masque les primitives grossières ajoutées par cote.js (demi-cylindre marron, donut gris, cylindre phare, anneau bleu)
  Ev.children.forEach(ch=>{
   if(!ch.isMesh||!ch.geometry)return;
   const gt=ch.geometry.type,cHex=ch.material&&ch.material.color?ch.material.color.getHexString():'';
   if(gt==='CylinderGeometry'&&['5a3a24','6a4a30','e8e0d0','b83a2a'].includes(cHex))ch.visible=false;
   if(gt==='TorusGeometry'&&cHex==='6a6460')ch.visible=false;
   if(gt==='RingGeometry'&&cHex==='1a3a5a')ch.visible=false;
  });
  const anims=[];
  // Socle commun riche pour TOUTES les salles de combat de La Côte des Brisants (zéro arène vide !)
  placeProp(Ev,'falaise_g',-28,-0.3,-26,2.8,0.65);
  placeProp(Ev,'falaise_cascade',28,-0.3,-25,3.0,-0.6);
  placeProp(Ev,'arche_roc',-22,-0.2,-18,2.2,0.5);
  placeProp(Ev,'galion',22,-0.25,-34,2.8,-0.55,0,0,anims);
  placeProp(Ev,'ilots',-12,-0.3,-46,3.4,0.4);
  [[-16.5,-8.5],[16.5,-8.5],[-23.5,-10.5],[24,-11.5]].forEach(([px,pz],k)=>{
   placeProp(Ev,'palmier',px,0,pz,1.75+(k%2)*.25,k*1.7,0,(k%2?1:-1)*.06,anims);
  });
  [[-15.2,-8],[15.2,-8]].forEach(([tx,tz],k)=>{
   placeProp(Ev,'tiki',tx,0,tz,1.4,k?-.5:.5);
   addTikiFlame(Ev,tx,2.75,tz,anims);
  });
  placeProp(Ev,'tonneau_p',-16.6,0,-4.6,1.45,0.6);
  placeProp(Ev,'ancre',16.8,0,-4.4,1.55,-0.5);
  addSeagulls(Ev,anims,0);

  // Remplacement par nos vrais modèles Blender AAA spécifiques selon la rencontre !
  if(['greve','cimetiere','grottes'].includes(e.id)){
   placeProp(Ev,'epave',-14.5,-0.2,-12.5,1.55,0.6);
   placeProp(Ev,'barque',16.2,-0.1,-12.8,1.75,-0.7,0,0,anims);
   if(e.id==='cimetiere'){placeProp(Ev,'epave',21.5,-0.2,-5,1.4,2.2);placeProp(Ev,'coffre_pirate',-19.5,0,-4.2,1.7,0.4)}
  }
  if(['recifs','tempete','carapax','grottes'].includes(e.id)){
   placeProp(Ev,'recif',-13,-0.1,-10.5,2.2,0.5);
   placeProp(Ev,'recif',14.5,-0.1,-11,2.4,1.7);
   placeProp(Ev,'recif_mer',0,-0.2,-17.5,2.6,0.2);
  }
  if(e.id==='phare'){
   placeProp(Ev,'phare',-15,-0.2,-14,2.85,0.4);
   placeProp(Ev,'ponton',14.5,-0.1,-12,1.95,-0.6);
   const beam=new T.Mesh(
    new T.ConeGeometry(2.6,22,16,1,true),
    new T.MeshBasicMaterial({color:'#fff0a8',transparent:true,opacity:.24,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
   );
   const piv=new T.Group();piv.position.set(-15,9.8,-14);
   beam.position.set(11,0,0);beam.rotation.z=Math.PI/2;piv.add(beam);Ev.add(piv);
   anims.push(t=>{if(piv.parent)piv.rotation.y=t*.8});
  }
  if(e.id==='carapax'){
   addCoralArch(Ev,8,-9,1.85);
   placeProp(Ev,'coffre_pirate',-14,0,-10,1.95,0.5);
  }
  if(e.id==='vasemere'||e.id==='salines'){
   // Bassins de vase lumineuse bouillonnante + campement englouti
   const vPool=new T.Mesh(new T.CircleGeometry(7.5,32),new T.MeshStandardMaterial({color:'#4a6828',emissive:'#70a830',emissiveIntensity:.35,roughness:.18,transparent:true,opacity:.72}));
   vPool.rotation.x=-Math.PI/2;vPool.position.set(7.5,.05,-1);Ev.add(vPool);
   placeProp(Ev,'campement',-15,0,-11,1.7,0.4);
  }
  if(e.id==='abyssombre'){
   const mael=makeMaelstrom(2.5,14.0);mael.position.set(9,0.06,0);Ev.add(mael);
   anims.push(t=>{if(mael.parent)mael.material.uniforms.uTime.value=t});
   placeProp(Ev,'epave',-16,-0.2,-13,1.55,0.4);
  }
  if(anims.length)T3.envAnim.push(t=>{for(const fn of anims)fn(t)});
 }catch(e){console.warn('Côte AAA (salle) :',e)}
}

/* ====================== 8. STYLE UI MARIN SUBLIMÉ ====================== */
function injectStyle(){
 if(document.getElementById('ct-aaa-css'))return;
 const s=document.createElement('style');s.id='ct-aaa-css';
 s.textContent=`
 .ct .cv-p{background:linear-gradient(165deg,rgba(8,26,42,.88),rgba(6,18,30,.92))!important;border:1px solid rgba(110,215,245,.32)!important;box-shadow:0 12px 32px rgba(0,12,24,.55),inset 0 1px 0 rgba(190,245,255,.18)!important;backdrop-filter:blur(10px)}
 .ct .cv-ti{color:#ffe49c!important;text-shadow:0 2px 10px rgba(255,180,60,.35)}
 .ct .cv-rg{background:linear-gradient(135deg,rgba(40,160,210,.16),rgba(14,48,72,.34))!important;border:1px solid rgba(110,220,255,.35)!important}
 .ct .cv-g button.on{box-shadow:0 0 14px rgba(90,230,200,.65)!important}`;
 document.head.appendChild(s);
}

/* ====================== 9. BRANCHEMENT PROPRE SUR CAVERNE.CHAPITRE(K) ====================== */
function wrapChapter(K){
 if(!K||K.n!==2||K._aaa)return K;
 K._aaa=1;
 injectStyle();
 enhanceHabille();
 const e0=K.entrer,f0=K.frame,s0=K.sortir,sa0=K.salle;
 K.entrer=function(E){
  const r=e0.apply(this,arguments);
  upgradeMapScene(E);
  return r;
 };
 K.frame=function(t,dt){
  // Mise à jour des shaders avant le rendu de cote.js
  if(_oceanMat){
   _oceanMat.uniforms.uTime.value=t;
   const ST=Cote.__s;
   if(ST&&ST.fin)_sunsetK=Math.min(1,_sunsetK+dt*.00035);
   else if(ST&&!ST.vue)_sunsetK=Math.max(0,_sunsetK-dt*.001);
   _oceanMat.uniforms.uSunset.value=_sunsetK;
   if(_sky)_sky.material.uniforms.uSunset.value=_sunsetK;
  }
  for(let k=0;k<_extraAnims.length;k++)_extraAnims[k](t);
  return f0.apply(this,arguments);
 };
 K.sortir=function(E){
  _sky=null;_oceanMat=null;_extraAnims=[];
  return s0.apply(this,arguments);
 };
 K.salle=function(){
  const r=sa0.apply(this,arguments);
  try{
   const O=window.Caverne&&Caverne.outils;
   if(O&&O.J)upgradeBattleRoom(O.J('G'),O.J('T3'));
  }catch(e){}
  return r;
 };
 return K;
}

if(window.Caverne&&Caverne.chapitre){
 const ch0=Caverne.chapitre;
 Caverne.chapitre=function(K){
  wrapChapter(K);
  return ch0.apply(this,arguments);
 };
}
})();
