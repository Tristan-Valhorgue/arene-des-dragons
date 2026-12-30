/* Modèles 3D des créatures, version 2 (Arène des Dragons). Contrat : graphisme/blender/LISEZMOI_creatures_v2.md.
   Fichier à part, chargé par <script src="creatures.js"> : sans lui (ou sans le modèle d'une créature), le jeu garde
   les créatures dessinées en code, sans erreur.
   v2 : UN corps continu par créature (models/creatures2/<id>.glb), déformé par le squelette du jeu (« peau ») :
   les os de la peau SONT les articulations que buildDragon / buildHuman créent et animent déjà. Le jeu garde toutes
   ses animations ; ses formes dessinées sont retirées (sauf les yeux et les lueurs, qu'il garde).
   Matière : couleur, relief (normal map + tangentes), ombrage des creux / rugosité (ORM), lueur ajoutée, liseré de
   contre-jour. Textures 1024 réduites à 512 sur téléphone, partagées entre exemplaires, libérées si trop nombreuses.
   La ligne « const DISPO=… » liste les modèles publiés (vide : rien ne se charge tout seul) : ne pas la déplacer.
   window.Creat :
     actif              false = ancien dessin (aussi : adresse ?creat=0)
     pose(m,id)         appelé par buildModel : pose le modèle s'il est là, sinon le charge et le pose à l'arrivée
     pre(ids)           précharge les modèles d'une liste de créatures
     decrire(m,c)       relevé du squelette d'un modèle tout juste construit (pour graphisme/rigs.json)
     noms(m)            Map objet → nom d'articulation
     stats              compteurs (charges, poses, rates, ms = temps de chargement par modèle)
   Essais : ?creat=liste:brasero lit models/creatures2/brasero.glb même s'il n'est pas dans DISPO ;
            ?creat=essai:brasero lit essais/creatures2_test/brasero.glb. */
(()=>{
 const DISPO='ti_gorgefonte ti_ondulame ti_sylvorne ti_aurelith ti_noctherax bouture sylvaris yggra prisme brasero bruine scorie pyroclaste corail suie rocaille sylve mycelia fulgur givrelame ronce lueur maelstrom pyrrhos miasme nocturne ignis erebe abysse fumerolle gaia hantise ignivar kaldera leviathan lierre mordeseve nacrelune nerys nihil noxar remous sequoia thalassa thalweg umbrielle orfeo aurea astrae solarion gnomon aurore celeste clairon ossuaire simulacre calcine cendrelys';
 const Q=(location.search.match(/[?&]creat=([^&]*)/)||[])[1];
 let DIR='models/creatures2/',LISTE=DISPO.split(' ').filter(Boolean);
 if(Q&&Q.indexOf('essai:')===0){DIR='essais/creatures2_test/';LISTE=decodeURIComponent(Q.slice(6)).split(',').filter(Boolean)}
 else if(Q&&Q.indexOf('liste:')===0)LISTE=decodeURIComponent(Q.slice(6)).split(',').filter(Boolean);
 const PETIT=(window.matchMedia&&matchMedia('(pointer:coarse)').matches)||Math.min(screen.width,screen.height)<700||/[?&]creatpetit=1/.test(location.search);
 const TEX=PETIT?512:1024;          // côté maximal des textures envoyées à la carte graphique
 const GARDE_TEX=PETIT?12:24;        // créatures dont on garde les textures sur la carte graphique
 const C={actif:Q!=='0',stats:{charges:0,poses:0,rates:0,ms:{}},petit:PETIT};
 const rendu=o=>!!(o.isMesh||o.isSprite||o.isPoints||o.isLine);

 /* ---------- noms des articulations (identique à la v1 : sert aussi au relevé de rigs.json) ---------- */
 function noms(m){
  const N=new Map(),put=(o,n)=>{if(o&&o.isObject3D&&!N.has(o))N.set(o,n)};
  put(m.fig,'fig');
  ['body','head','jaw','eyes','ch','handR','sn','armL','armR','legL','legR','wingL','wingR'].forEach(k=>put(m[k],k));
  ['armL','armR','legL','legR'].forEach(k=>m[k]&&put(m[k].k,k+'.k'));
  ['wingL','wingR'].forEach(k=>m[k]&&put(m[k].h,k+'.h'));
  (m.nsg||[]).forEach((g,i)=>put(g,'nsg'+i));(m.tsg||[]).forEach((g,i)=>put(g,'tsg'+i));
  const walk=o=>{let r=0;o.children.forEach(c=>{if(rendu(c))return;if(!N.has(c))N.set(c,N.get(o)+'/'+r);r++;walk(c)})};
  walk(m.fig);return N;
 }
 function liste(m){const N=noms(m),L=[];m.fig.traverse(o=>{if(!rendu(o)&&N.has(o))L.push([o,N.get(o)])});return L}
 const sousYeux=(o,m)=>{for(let p=o;p&&p!==m.fig;p=p.parent)if(p===m.eyes)return true;return false};
 const garde=(o,m)=>!!(o.isSprite||sousYeux(o,m));
 const peauDe=m=>m.fig.children.find(o=>o.isSkinnedMesh&&!o.userData.cr2)||null;

 /* ---------- relevé (graphisme/rigs.json), inchangé ---------- */
 const r4=x=>Math.round(x*1e4)/1e4,hex=c=>'#'+c.getHexString();
 const ANIME={
  fig:'racine du modèle ; le jeu la tourne un peu en marchant (y et z ±0,05 rad) et la met à l\'échelle (taille, boss)',
  body:'respiration (monte de ±0,02) ; se penche pendant les attaques et l\'arrivée (rotation x de -0,6 à +0,9 rad)',
  'body/0':'intérieur du corps, suit body (pas d\'animation propre)',
  ch:'poitrail : gonfle avec la respiration (échelle x +2 %, y +3 %)',
  head:'tourne vers la cible (rotation y ±0,4, z ±0,04) ; à la mort, x de +0,3 à +0,63',
  jaw:'mâchoire : s\'ouvre (rotation x de 0 à +0,6 rad)',
  eyes:'clignent (échelle y à 0,1) : formes gardées par le jeu',
  handR:'repère de la main (projectiles), sans forme',sn:'repère de la bouche (souffles, fumée), sans forme',
  armL:'épaule / bras : rotation x ±0,55 en marchant, de -0,6 à +0,4 dans les poses d\'attaque',armR:'épaule / bras : rotation x ±0,55 en marchant, de -0,6 à +0,4 dans les poses d\'attaque',
  legL:'hanche : rotation x ±0,6 en marchant, +0,35 à la mort',legR:'hanche : rotation x ±0,6 en marchant, +0,35 à la mort',
  wingL:'aile : de repliée à ouverte et battements rapides en vol (rotation z de 0,1 à 1, y de 0,12 à 0,8)',wingR:'aile : de repliée à ouverte et battements rapides en vol (rotation z de 0,1 à 1, y de 0,12 à 0,8)',
  'wingL/0':'aile, partie intérieure (porte l\'échelle de l\'aile, en miroir à gauche) : suit wingL','wingR/0':'aile, partie intérieure (porte l\'échelle de l\'aile) : suit wingR',
  'wingL.h':'main de l\'aile : rotation z de -1,75 (repliée) à 0 (ouverte), y ±0,32 en vol','wingR.h':'main de l\'aile : rotation z de -1,75 (repliée) à 0 (ouverte), y ±0,32 en vol',
  'fig/2':'bassin (os de la peau du corps), pas d\'animation propre'};
 function anime(n,hum){
  if(ANIME[n])return ANIME[n];
  if(/^arm[LR]\.k$/.test(n))return hum?'coude : rotation x de 0 à +1,15':'coude de la patte avant : rotation x de 0 à +1,15 (marche, envol, mort)';
  if(/^leg[LR]\.k$/.test(n))return hum?'genou : rotation x de 0 à +1,15':'genou de la patte arrière : rotation x de 0 à +1,15';
  if(/^nsg\d$/.test(n))return 'cou : suit la cible (rotation y ±0,3, x ±0,15 ; +0,5 à la mort)';
  if(/^tsg\d$/.test(n))return hum?'cape : ondule comme une queue (rotation y jusqu\'à ±0,5, x ±0,1)':'queue : vague et virages (rotation y jusqu\'à ±0,7 au bout, x ±0,1), chaque segment s\'ajoute au précédent';
  return 'suit son parent';
 }
 const boite=()=>({min:[1e9,1e9,1e9],max:[-1e9,-1e9,-1e9]});
 const etend=(b,x,y,z)=>{if(x<b.min[0])b.min[0]=x;if(y<b.min[1])b.min[1]=y;if(z<b.min[2])b.min[2]=z;if(x>b.max[0])b.max[0]=x;if(y>b.max[1])b.max[1]=y;if(z>b.max[2])b.max[2]=z};
 const unit=(b,c)=>{if(!c)return b;etend(b,...c.min);etend(b,...c.max);return b};
 const fin=b=>b.min[0]>b.max[0]?null:{min:b.min.map(r4),max:b.max.map(r4)};
 const nTri=g=>(g.index?g.index.count:g.attributes.position.count)/3|0;
 function decrire(m,c){
  m.outer.updateMatrixWorld(true);
  const fig=m.fig,inv=new THREE.Matrix4().copy(fig.matrixWorld).invert(),L=liste(m),nom=new Map(L),hum=!!m.hum;
  const v=new THREE.Vector3(),M=new THREE.Matrix4(),P=new THREE.Vector3(),Qt=new THREE.Quaternion(),S=new THREE.Vector3();
  const vis=o=>{for(let p=o;p;p=p.parent){if(!p.visible)return false;if(p===fig)return true}return true};
  const J=new Map();
  L.forEach(([o,n])=>{M.multiplyMatrices(inv,o.matrixWorld).decompose(P,Qt,S);
   J.set(o,{nom:n,parent:o===fig?null:nom.get(o.parent)||null,pivot:[P.x,P.y,P.z].map(r4),quat:[Qt.x,Qt.y,Qt.z,Qt.w].map(r4),echelle:[S.x,S.y,S.z].map(r4),
    boite:null,triangles:0,couleurs:[],formes:[],anime:anime(n,hum),visible:vis(o),_b:boite()})});
  const coul=(j,h)=>{if(h&&j.couleurs.indexOf(h)<0)j.couleurs.push(h)};
  L.forEach(([o])=>{const j=J.get(o);o.children.forEach(f=>{
   if(!rendu(f)||f.isSkinnedMesh)return;const g=garde(f,m),b=boite(),mt=f.material||{};
   M.multiplyMatrices(inv,f.matrixWorld);
   if(f.isSprite){v.set(0,0,0).applyMatrix4(M);const s=f.scale.x*.5*o.getWorldScale(P).x/fig.getWorldScale(S).x;etend(b,v.x-s,v.y-s,v.z-s);etend(b,v.x+s,v.y+s,v.z+s)}
   else{const p=f.geometry.attributes.position;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(M);etend(b,v.x,v.y,v.z)}}
   const t=f.isSprite?0:nTri(f.geometry),lu=mt.isMeshBasicMaterial||mt.isSpriteMaterial?hex(mt.color):(mt.emissive&&mt.emissiveIntensity>0&&mt.emissive.getHex()?hex(mt.emissive):null);
   j.formes.push({type:f.isSprite?'Sprite':f.geometry.type,boite:fin(b),couleur:mt.color?hex(mt.color):null,lueur:lu,triangles:t,garde:g});
   if(!g){j.triangles+=t;unit(j._b,fin(b));coul(j,mt.color&&hex(mt.color))}})});
  const sk=peauDe(m),peau=[];
  if(sk){const g=sk.geometry,p=g.attributes.position,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,co=g.attributes.color,ix=g.index,bones=sk.skeleton.bones;
   M.multiplyMatrices(inv,sk.matrixWorld);
   const part=bones.map(()=>({b:boite(),t:0,c:[0,0,0],n:0}));
   const os=i=>sw.getX(i)>=sw.getY(i)?si.getX(i):si.getY(i);
   for(let k=0;k<ix.count;k+=3){const a=ix.getX(k),q=part[os(a)];q.t++;for(let e=0;e<3;e++){const i=ix.getX(k+e);v.fromBufferAttribute(p,i).applyMatrix4(M);etend(q.b,v.x,v.y,v.z);if(co){q.c[0]+=co.getX(i);q.c[1]+=co.getY(i);q.c[2]+=co.getZ(i);q.n++}}}
   bones.forEach((bo,i)=>{const j=J.get(bo),q=part[i];if(!j)return;peau.push(j.nom);if(!q.t)return;
    const h=q.n?hex(new THREE.Color(q.c[0]/q.n,q.c[1]/q.n,q.c[2]/q.n)):'#ffffff',fb=fin(q.b);
    j.formes.push({type:'SkinnedMesh(peau)',boite:fb,couleur:h,lueur:null,triangles:q.t,garde:false});j.triangles+=q.t;unit(j._b,fb);coul(j,h)})}
  let tot=0;const bt=boite(),art=[];
  J.forEach(j=>{j.boite=fin(j._b);delete j._b;if(j.visible){tot+=j.triangles;unit(bt,j.boite)}art.push(j)});
  const L0=c&&c.look||{};
  return{famille:L0.k==='human'?'humain':L0.k?'bete':'dragon',nom:c&&c.name||'',element:c&&c.el||'',look:L0,taille:r4(m.size),triangles:tot,boite:fin(bt),peau,articulations:art};
 }

 /* ---------- lecture d'un GLB v2 (glTF 2.0 standard : un maillage avec peau, une matière, textures intégrées) ---------- */
 const cache={};let recents=[],averti={};
 function lire(id,fini){
  const t0=performance.now(),e=cache[id]={q:[],t0};
  const rate=x=>{e.rate=1;const q=e.q;e.q=null;C.stats.rates++;/* Titans : le dessin de secours, caché en attendant, doit réapparaître */if(q&&/^ti_/.test(id))q.forEach(f=>{try{f()}catch(y){}});if(!averti[id]){averti[id]=1;console.warn('creatures.js : '+id+' : modèle illisible, dessin d\'origine gardé',x||'')}fini&&fini()};
  if(!window.fetch||!window.TextDecoder)return rate('navigateur');
  fetch(urlG(id)).then(r=>{if(!r.ok)throw 'absent';return r.arrayBuffer()}).then(ab=>{
   const dv=new DataView(ab);if(dv.getUint32(0,true)!==0x46546C67||dv.getUint32(4,true)!==2)throw 'pas un GLB';
   let o=12,J=null,B=-1;
   while(o+8<=ab.byteLength){const n=dv.getUint32(o,true),t=dv.getUint32(o+4,true);if(t===0x4E4F534A)J=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,o+8,n)));else if(t===0x004E4942)B=o+8;o+=8+n}
   const X=J&&J.extras&&J.extras.arene;
   if(!J||B<0||J.extensionsRequired||!X||X.version!==2||!J.skins||!J.meshes||!J.materials)throw 'format';
   const TY={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array},NB={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
   const acc=(i,type)=>{const a=J.accessors[i],v=a&&J.bufferViews[a.bufferView],T=a&&TY[a.componentType];
    if(!v||!T||a.type!==type||v.byteStride||a.sparse)throw 'accesseur';const n=a.count*NB[type],d=B+(v.byteOffset||0)+(a.byteOffset||0);
    if(d+n*T.BYTES_PER_ELEMENT>ab.byteLength)throw 'taille';const r=new T(ab.slice(d,d+n*T.BYTES_PER_ELEMENT));r.nz=!!a.normalized;return r};
   const pr=J.meshes[0].primitives[0],A=pr.attributes,sk=J.skins[0];
   const g={p:acc(A.POSITION,'VEC3'),n:acc(A.NORMAL,'VEC3'),t:A.TANGENT!=null?acc(A.TANGENT,'VEC4'):null,u:acc(A.TEXCOORD_0,'VEC2'),
    j:acc(A.JOINTS_0,'VEC4'),w:acc(A.WEIGHTS_0,'VEC4'),i:acc(pr.indices,'SCALAR')};
   const nv=g.p.length/3;if(g.n.length!==nv*3||g.u.length!==nv*2||g.j.length!==nv*4||g.w.length!==nv*4||(g.t&&g.t.length!==nv*4))throw 'attributs';
   for(let k=0;k<g.i.length;k++)if(g.i[k]>=nv)throw 'indices';
   const os=sk.joints.map(k=>J.nodes[k]&&J.nodes[k].name);if(os.some(n=>!n))throw 'os sans nom';
   if(X.miroir&&(X.miroir.length!==os.length||X.miroir.some(k=>!(k>=0&&k<os.length))))throw 'miroir';
   for(let k=0;k<g.j.length;k++)if(g.j[k]>=os.length)throw 'os hors liste';
   const ibm=acc(sk.inverseBindMatrices,'MAT4');if(ibm.length!==os.length*16)throw 'matrices';
   e.os=os;e.ibm=ibm;e.g=X.miroir?complet(g,X):g;e.x=X;
   const mt=J.materials[0],pbr=mt.pbrMetallicRoughness||{},src=t=>t&&J.textures&&J.textures[t.index]?J.textures[t.index].source:null;
   const im={col:src(pbr.baseColorTexture),nrm:src(mt.normalTexture),orm:src(pbr.metallicRoughnessTexture),lum:src(mt.emissiveTexture)};
   if(im.col==null)throw 'pas de couleur';
   const ks=Object.keys(im).filter(k=>im[k]!=null);let att=ks.length;e.im={};
   const ok=()=>{if(--att||e.rate)return;e.ok=1;C.stats.charges++;C.stats.ms[id]=Math.round(performance.now()-t0);const q=e.q;e.q=null;q.forEach(f=>f());fini&&fini()};
   ks.forEach(k=>{const gi=J.images[im[k]],v=gi&&J.bufferViews[gi.bufferView];if(!v)throw 'image';
    const u=URL.createObjectURL(new Blob([new Uint8Array(ab,B+(v.byteOffset||0),v.byteLength)],{type:gi.mimeType})),img=new Image();
    img.onload=()=>{URL.revokeObjectURL(u);e.im[k]=reduire(img,/^ti_/.test(id)?2:1);ok()};img.onerror=()=>{URL.revokeObjectURL(u);rate('image')};img.src=u});
  }).catch(rate);
 }
 /* le fichier ne garde que la moitié droite : on refait la gauche (miroir x, os gauche/droite échangés, triangles
    retournés) et le dos des membranes d'ailes (décalé de dos_membrane le long de la normale, normale inversée) */
 function complet(g,X){
  const n=g.p.length/3,mb=X.membrane,d=X.dos_membrane||.003,nm=mb?mb[3]:0,im=mb?mb[1]:0,v0=mb?mb[2]:0,i0=mb?mb[0]:0,nh=n+nm,ih=g.i.length+im;
  const P=new Float32Array(nh*6),N=new Float32Array(nh*6),U=new g.u.constructor(nh*4),Jn=new Uint8Array(nh*8),W=new g.w.constructor(nh*8),uq=X.unique,u0=uq?uq[0]:-1,nu=uq?uq[1]:0,I=new (nh*2>65535?Uint32Array:Uint16Array)(ih*2-nu);
  P.set(g.p);N.set(g.n);U.set(g.u);Jn.set(g.j);W.set(g.w);I.set(g.i);
  for(let k=0;k<nm;k++){const a=v0+k,b=n+k;for(let c=0;c<3;c++){P[b*3+c]=g.p[a*3+c]-g.n[a*3+c]*d;N[b*3+c]=-g.n[a*3+c]}
   U[b*2]=g.u[a*2];U[b*2+1]=g.u[a*2+1];for(let c=0;c<4;c++){Jn[b*4+c]=g.j[a*4+c];W[b*4+c]=g.w[a*4+c]}}
  for(let k=0;k<im;k+=3){const o=g.i.length+k;I[o]=g.i[i0+k]-v0+n;I[o+1]=g.i[i0+k+2]-v0+n;I[o+2]=g.i[i0+k+1]-v0+n}
  const M=X.miroir;
  for(let a=0;a<nh;a++){const b=a+nh;P[b*3]=-P[a*3];P[b*3+1]=P[a*3+1];P[b*3+2]=P[a*3+2];N[b*3]=-N[a*3];N[b*3+1]=N[a*3+1];N[b*3+2]=N[a*3+2];
   U[b*2]=U[a*2];U[b*2+1]=U[a*2+1];for(let c=0;c<4;c++){Jn[b*4+c]=M[Jn[a*4+c]];W[b*4+c]=W[a*4+c]}}
  /* X.unique = [début, nombre] d'indices d'objets d'un seul côté (arme, bouclier) : pas recopiés en miroir */
  for(let k=0,o=ih;k<ih;k+=3){if(k>=u0&&k<u0+nu)continue;I[o]=I[k]+nh;I[o+1]=I[k+2]+nh;I[o+2]=I[k+1]+nh;o+=3}
  U.nz=g.u.nz;W.nz=g.w.nz;return {p:P,n:N,t:null,u:U,j:Jn,w:W,i:I};
 }
 /* téléphone : textures réduites avant envoi à la carte graphique (moins de mémoire) */
 function reduire(img,f){
  const lim=TEX*(f||1),s=Math.max(img.width,img.height);if(s<=lim)return img;
  const k=lim/s,c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c;
 }
 /* textures (partagées entre exemplaires), refaites depuis l'image gardée si elles ont été libérées */
 function textures(id,e){
  const mk=(im,srgb)=>{const t=new THREE.Texture(im);t.flipY=false;t.encoding=srgb?THREE.sRGBEncoding:THREE.LinearEncoding;t.anisotropy=4;t.needsUpdate=true;return t};
  e.tx=e.tx||{};
  [['col',1],['nrm',0],['orm',0],['lum',1]].forEach(([k,s])=>{if(e.im[k]&&!e.tx[k])e.tx[k]=mk(e.im[k],s)});
  recents=[id].concat(recents.filter(x=>x!==id));
  recents.splice(GARDE_TEX).forEach(k=>{const f=cache[k];if(f&&f.tx){Object.keys(f.tx).forEach(x=>{f.tx[x]&&f.tx[x].dispose()});f.tx=null}});
  if(PETIT)recents.filter(k=>/^ti_/.test(k)).slice(2).forEach(k=>{recents.splice(recents.indexOf(k),1);const f=cache[k];if(f&&f.tx){Object.keys(f.tx).forEach(x=>{f.tx[x]&&f.tx[x].dispose()});f.tx=null}});   /* Titans : deux au plus, leurs images sont lourdes */
 }
 /* géométrie partagée entre exemplaires (la peau est calculée par la carte graphique, os par exemplaire) */
 function geometrie(e){
  if(e.geo)return e.geo;const g=e.g,b=new THREE.BufferGeometry();
  b.setAttribute('position',new THREE.BufferAttribute(g.p,3));b.setAttribute('normal',new THREE.BufferAttribute(g.n,3));
  if(g.t)b.setAttribute('tangent',new THREE.BufferAttribute(g.t,4));
  const uv=new THREE.BufferAttribute(g.u,2,g.u.nz);b.setAttribute('uv',uv);b.setAttribute('uv2',uv);
  b.setAttribute('skinIndex',new THREE.BufferAttribute(new Uint16Array(g.j),4));b.setAttribute('skinWeight',new THREE.BufferAttribute(g.w,4,g.w.nz));
  b.setIndex(new THREE.BufferAttribute(g.i,1));b.computeBoundingSphere();return e.geo=b;
 }
 /* matière : lueur AJOUTÉE à la couleur propre (l'éclair rouge du jeu, m.mats → emissive, marche partout) et qui baisse
    avec la couleur (mort : couleur × 0,45) ; liseré de contre-jour léger pour détacher la silhouette du sol. */
 const FRAG='#ifdef USE_EMISSIVEMAP\n vec4 emissiveColor = texture2D( emissiveMap, vUv );\n emissiveColor.rgb = emissiveMapTexelToLinear( emissiveColor ).rgb;\n totalEmissiveRadiance += emissiveColor.rgb * ( diffuse.r + diffuse.g + diffuse.b ) / 3.0;\n#endif\n'+
  ' { float rimF = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 );\n totalEmissiveRadiance += crRim.rgb * crRim.a * rimF * ( diffuse.r + diffuse.g + diffuse.b ) / 3.0; }';
 /* v296 : teinte qui multiplie la couleur du modèle [rouge, vert, bleu] : les dragons clairs ne se confondent plus et se lisent
    sur Glacier et Cieux. RELIEF = [relief des écailles, ombre des creux] (1, 1 = comme avant). */
 const TEINTE={astrae:[.58,.68,.95],aurea:[.95,.66,.50],celeste:[.62,.61,.90],solarion:[.94,.80,.56],gnomon:[.80,.80,.86],nacrelune:[.46,.66,.95],
  lueur:[.92,.76,.38],aurore:[.95,.70,.62],givrelame:[.50,.70,.98],fulgur:[.92,.82,.62],hantise:[.80,.92,.88]},RELIEF=[1.45,1.55];
 function matiere(e,id){
  const t=e.tx,li=e.x.lisere||[1,.85,.7,.35];
  const m=new THREE.MeshStandardMaterial({color:0xffffff,map:t.col,normalMap:t.nrm||null,roughnessMap:t.orm||null,metalnessMap:t.orm||null,aoMap:t.orm||null,aoMapIntensity:1,
   emissiveMap:t.lum||null,emissive:0x000000,roughness:1,metalness:t.orm?1:0,envMapIntensity:.8,skinning:true,vertexTangents:!!(e.g.t&&t.nrm)});
  /* sans tangentes, three.js tire le repère du relief des dérivées à l'écran (marche aussi sur la moitié en miroir) ;
     convention glTF (vert = haut de l'image) avec des textures non retournées : composante y inversée */
  {const k=RELIEF[0];m.normalScale.set(k,(e.g.t&&t.nrm)?k:-k);m.aoMapIntensity=RELIEF[1];const c=TEINTE[id];if(c)m.color.setRGB(c[0],c[1],c[2]);m.userData.li=li}
  const rim={value:new THREE.Vector4(li[0],li[1],li[2],li[3])};
  m.onBeforeCompile=s=>{s.uniforms.crRim=rim;s.fragmentShader='uniform vec4 crRim;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',
   Number(THREE.REVISION)>=152?FRAG.replace('emissiveMap, vUv','emissiveMap, vEmissiveMapUv').replace('emissiveColor.rgb = emissiveMapTexelToLinear( emissiveColor ).rgb;',''):FRAG)};
  m.customProgramCacheKey=()=>'creat2';m.userData.e=m.emissive.clone();return m;
 }

 /* ---------- pose ---------- */
 /* matrices de repos (repère de fig) au moment de la construction : sert à vérifier que le squelette du jeu est bien
    celui pour lequel le modèle a été fait (sinon : dessin d'origine gardé) */
 function repos(m){
  m.outer.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(m.fig.matrixWorld).invert(),R=new Map();
  liste(m).forEach(([o,n])=>R.set(n,new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld)));return R;
 }
 const M4=new THREE.Matrix4(),V3=new THREE.Vector3(),W3=new THREE.Vector3();
 function verifier(e,R){
  for(let i=0;i<e.os.length;i++){const n=e.os[i];if(/^wing[LR]\.h$/.test(n))continue;const r=R.get(n);if(!r)return 'os absent : '+n;
   M4.fromArray(e.ibm,i*16).invert();V3.setFromMatrixPosition(M4);W3.setFromMatrixPosition(r);if(V3.distanceTo(W3)>.02)return 'os déplacé : '+n}
  return null;
 }
 /* v296 : cou relevé au repos. COU[id] = [base du cou, 2e segment, segments suivants, tête] en radians, ajoutés à l'affichage
    seulement (les rotations du jeu ne changent pas). Le poids baisse à .6 en vol (aile ouverte ; à 0 la tête plongeait au sol à l'atterrissage) et à 0 quand le corps se penche
    pour attaquer et à la mort. */
 const COU={noxar:[-.42,-.34,-.12,.62],umbrielle:[-.42,-.34,-.12,.62],pyrrhos:[-.42,-.34,-.12,.62],kaldera:[-.42,-.34,-.12,.62]};
 function releve(m,P){
  if(!P||m.crC||!m.nsg||!m.nsg[0]||!m.head||!m.wh||!m.wh[0])return;m.crC=1;const h=m.wh[0],b=m.body;
  const w=()=>{let a=(-h.rotation.z/1.75-.4)/.6,c=1-Math.abs(b.rotation.x)/.45;a=a<0?0:a>1?1:a;c=c<0?0:c>1?1:c;return(.6+.4*a*a*(3-2*a))*c};
  const pose=(o,d)=>{if(!d)return;const f=o.updateMatrix;o.updateMatrix=function(){const x=this.rotation.x;this.rotation.x=x+d*w();f.call(this);this.rotation.x=x}};
  m.nsg.forEach((o,i)=>pose(o,P[Math.min(i,2)]));pose(m.head,P[3]);
 }
 const AIL0=[.35,.8,.9],AILES={};
 /* numéro de chargement par modèle : ceux retouchés en v256 (textures) ; les autres gardent 147 */
 const VGLB={hantise:297,simulacre:297,clairon:297,bruine:297,corail:297,yggra:297,brasero:256,calcine:256,gaia:256,givrelame:256,gnomon:256,ignis:256,ignivar:256,nacrelune:256,nerys:256,prisme:334,fumerolle:265,pyrrhos:265,thalassa:256,thalweg:268,erebe:332,nihil:332,umbrielle:333,nocturne:333,orfeo:333,noxar:333,leviathan:333,celeste:334,aurore:334,solarion:334,astrae:334,aurea:334,lierre:334},urlG=id=>DIR+id+'.glb?v='+(VGLB[id]||147);
 /* cou déjà relevé dans le modèle : jamais la pose « cou relevé » (table COU) en plus */
 try{for(const i of ['hantise','simulacre'])delete COU[i]}catch(e){}
 /* cou relevé dans le modèle : corps cabré (body.rotation.x < 0), le cou et la tête reviennent vers l'avant, à l'affichage seulement.
    CABRE[id] = [base du cou, 2e segment, tête] : part de l'angle du corps rendue par chaque articulation. */
 const CABRE={hantise:[1.7,1.2,1.95],simulacre:[1.9,1.35,2.2]};
 function cabre(m,P){
  if(!P||m.crK||!m.nsg||!m.nsg[1]||!m.head||!m.body)return;m.crK=1;const b=m.body;
  const pose=(o,d)=>{const f=o.updateMatrix;o.updateMatrix=function(){const k=b.rotation.x;if(!(k<0))return f.call(this);const x=this.rotation.x;this.rotation.x=x+d*k;f.call(this);this.rotation.x=x}};
  pose(m.nsg[0],-P[0]);pose(m.nsg[1],-P[1]);pose(m.head,P[2]);
 }
 const SANS_YEUX=['hantise','simulacre','clairon','yggra','suie','calcine','brasero','scorie','pyroclaste','ignis','pyrrhos','kaldera','fumerolle','cendrelys','ignivar','ronce','rocaille','sylve','corail','maelstrom','bruine','givrelame','gaia','sequoia','mycelia','leviathan','abysse','astrae','aurea','sylvaris','nerys','thalweg'];
 function appliquer(m,id,e){
  try{
   if(m.cr||!m.outer)return;
   const N=noms(m),par=new Map();N.forEach((n,o)=>par.set(n,o));
   let R=m.crR||repos(m),hk=1;const SQ=e.x.squelette;
   /* squelette retouché (extras.arene.squelette = {articulation: position locale de repos}) : le modèle demande
      d'autres longueurs / décalages ; le jeu n'écrit que des rotations sur ces articulations (sauf body : sa hauteur
      m.by, que la respiration reprend). Les rotations du jeu ne changent pas. */
   if(SQ){const R2=new Map(),Lc=new THREE.Matrix4(),Iv=new THREE.Matrix4();
    liste(m).forEach(([o,n])=>{const r=R.get(n);if(o===m.fig){R2.set(n,r.clone());return}
     const pn=N.get(o.parent),rp=R.get(pn),rp2=R2.get(pn);if(!rp||!rp2){R2.set(n,r.clone());return}
     Lc.multiplyMatrices(Iv.copy(rp).invert(),r);if(SQ[n])Lc.setPosition(SQ[n][0],SQ[n][1],SQ[n][2]);
     R2.set(n,new THREE.Matrix4().multiplyMatrices(rp2,Lc))});
    /* hk : de combien la tête est plus haute qu'avec le squelette du jeu (repère d'effet et barre de vie dans index.html), + 12 % pour les cornes ; extras.arene.hk l'impose */
     const h0=R.get('head'),h2=R2.get('head');hk=e.x.hk||(h0&&h2&&h0.elements[13]>.1?Math.max(1,1.12*h2.elements[13]/h0.elements[13]):1);
     R=R2}
   const pb=verifier(e,R);if(pb)throw pb;
   if(SQ){Object.keys(SQ).forEach(n=>{const o=par.get(n);if(o){o.position.fromArray(SQ[n]);if(o===m.body)m.by=SQ[n][1]}});m.hk=hk}
   /* extras.arene.ailes.ouverture = a : le repli de la main d'aile que le jeu impose (rotation z, -1,75 au sol) est
      réduit de a (1 : main toujours ouverte, l'aile reste comme sculptée ; le battement et la torsion restent). */
   const AI=e.x.ailes;if(AI&&AI.ouverture){const a=AI.ouverture;[m.wingL&&m.wingL.h,m.wingR&&m.wingR.h].forEach(h=>{if(!h||h.crA)return;h.crA=1;const f=h.updateMatrix;
    h.updateMatrix=function(){const z=this.rotation.z;this.rotation.z=z*(1-a);f.call(this);this.rotation.z=z}})}
   /* v254 : pose de repos des ailes pour tous les autres modèles. AILES[id]=[a,W,S] : a = part du repli de la main retirée
      (0 : pliée à fond comme avant), W = levée de la racine au sol (le jeu : .98), S = balayage vers l'arrière (le jeu : .8).
      k = repli du jeu relu sur la main (1 au sol, 0 en vol) : en vol et pendant les attaques, rien ne change. */
   else if(m.wh&&m.wh[0]&&m.wingL&&m.wingR&&!m.wingR.crA){const P=AILES[id]||AIL0,a=P[0],dW=.98-P[1],dS=.8-P[2],h0=m.wh[0];m.wingR.crA=1;
    const k=()=>{const q=-h0.rotation.z/1.75;return q<0?0:q>1?1:q};
    m.wh.forEach(h=>{if(!h||h.crA)return;h.crA=1;const f=h.updateMatrix;h.updateMatrix=function(){const z=this.rotation.z;this.rotation.z=z*(1-a);f.call(this);this.rotation.z=z}});
    [[m.wingR,1],[m.wingL,-1]].forEach(([w,s])=>{const f=w.updateMatrix;w.updateMatrix=function(){const z=this.rotation.z,y=this.rotation.y,q=k();
     this.rotation.z=z-s*q*dW;this.rotation.y=y+s*q*dS;f.call(this);this.rotation.z=z;this.rotation.y=y}})}
   releve(m,COU[id]);
   const bones=e.os.map(n=>par.get(n));
   const inv=e.os.map((n,i)=>new THREE.Matrix4().fromArray(e.ibm,i*16));
   if(window.VieMouv&&VieMouv.doigts)VieMouv.doigts(m,e,bones,inv);
   textures(id,e);
   const mat=matiere(e,id),sk=new THREE.Skeleton(bones,inv),x=new THREE.SkinnedMesh(geometrie(e),mat);
   x.userData.cr2=1;x.castShadow=x.receiveShadow=true;x.frustumCulled=false;x.bindMode='attached';
   /* rien n'est retiré avant que le nouveau corps soit prêt */
   liste(m).forEach(([o])=>{o.children.filter(f=>rendu(f)&&!f.userData.cr2&&!garde(f,m)).forEach(f=>{o.remove(f);if(f.geometry)f.geometry.dispose();if(f.isSkinnedMesh&&f.skeleton)f.skeleton.dispose()})});
   m.fig.add(x);x.bind(sk,new THREE.Matrix4());
   /* yeux du jeu (m.eyes) masqués quand le modèle a ses propres yeux ailleurs sur la tête (sinon : 4 yeux) */
   if((e.x.yeux===0||SANS_YEUX.indexOf(id)>=0)&&m.eyes)m.eyes.visible=false;
   cabre(m,CABRE[id]);
   m.mats.push(mat);m.cr=id;m.crR=null;C.stats.poses++;
   if(/^ti_/.test(id)){m.fig.visible=true;if(window.TitansAAA3D&&TitansAAA3D.dressV2)try{TitansAAA3D.dressV2(m,x,mat,id,e)}catch(er){console.error('TitansAAA3D',id,er)}}
   else if(window.DragonsAAA3D&&DragonsAAA3D.dressV2)try{DragonsAAA3D.dressV2(m,x,mat,id)}catch(er){}
  }catch(err){C.stats.rates++;if(!averti[id+'p']){averti[id+'p']=1;console.warn('creatures.js : '+id+' : modèle non posé, dessin d\'origine gardé',err)}}
 }
 C.pose=(m,id)=>{
  if(!C.actif||!id||LISTE.indexOf(id)<0||!m||!m.fig)return;
  let e=cache[id];
  if(e&&e.rate)return;
  if(e&&e.ok)return appliquer(m,id,e);
  if(!e){lire(id);e=cache[id]}
  if(!e.q)return;
  m.crR=repos(m);   // le jeu va animer les articulations avant l'arrivée du modèle
  /* Titans : jamais le dessin de secours pendant l'attente (de la poussière à sa place) ; il revient si le fichier manque, ou 8 s après la demande du fichier */
  if(/^ti_/.test(id)){const r=8000-(performance.now()-e.t0);if(r>0){m.fig.visible=false;setTimeout(()=>{if(!m.cr)m.fig.visible=true},r)}if(window.TitansAAA3D&&TitansAAA3D.attente)try{TitansAAA3D.attente(m,id)}catch(er){}}
  /* un Titan déjà vaincu garde le corps qu'il avait */
  e.q.push(()=>{if(m.outer.parent&&!e.rate&&!(m._tiV&&m.vieU&&m.vieU.dead))appliquer(m,id,e);else m.crR=null;if(!m.cr)m.fig.visible=true});
 };
 C.pre=ids=>{if(!C.actif)return;(ids||[]).forEach(id=>{if(id&&LISTE.indexOf(id)>=0&&!cache[id])lire(id)})};
 C.dispo=id=>LISTE.indexOf(id)>=0;
 /* vrai si le fichier a été demandé et n'a pas pu être lu */
 C.rate=id=>!!(cache[id]&&cache[id].rate);
 /* v250 : vrai quand le modèle est lu (ou a échoué : le dessin d'origine sert alors) — le Prologue attend ses 6 dragons */
 C.pret=id=>!C.actif||LISTE.indexOf(id)<0||!!(cache[id]&&(cache[id].ok||cache[id].rate));
 C.decrire=decrire;C.noms=noms;
 addEventListener('load',()=>setTimeout(()=>{try{const j=JSON.parse(localStorage.getItem('arene-dragons-v1')||'null');if(j&&Array.isArray(j.team))C.pre(j.team.slice(0,5))}catch(x){}},1500));
 C.url=urlG;
 window.Creat=C;
})();
