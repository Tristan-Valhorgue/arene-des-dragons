/* Arène des Dragons — décors peints (fichier à part pour ne pas alourdir index.html).
   Deux images par monde, dans img/decors/ (fabriquées par graphisme/preparer_decors.py) :
     <monde>-fond.webp  panorama de l'horizon, posé sur un grand cylindre juste devant le ciel, répété en miroir sur 360°
     <monde>-sol.webp   sol de l'arène vu de dessus (+ <monde>-sol-lueur.webp : ce qui doit briller, lave, cristaux…)
   index.html appelle Decor.fond(...) et Decor.sol(...) dans buildEnv().
   Kits d'objets 3D faits dans Blender (models/<monde>.glb, fabriqués par graphisme/blender/kit_<monde>.py) :
     lus par un petit lecteur GLB maison (pas de GLTFLoader), chargés 2 s après l'ouverture sans retarder le jeu.
     Decor.kit(...) pose leurs copies en UN seul objet ; il répond false tant que le kit n'est pas prêt
     (le décor dessiné en code reste alors pour cette partie : on ne change jamais d'objets en plein combat).
   Si ce fichier, une image ou un kit manque, le jeu garde son décor d'avant. */
(()=>{
 if(!window.THREE)return;
 const DIR='img/decors/';
 /* FOND = monde:[hauteur de l'horizon dans l'image (0 = bas, 1 = haut), nombre de copies en miroir autour de l'arène], donné par preparer_decors.py.
    SOL et LUEUR = mondes qui ont le fichier. */
 const FOND={volcan:[0.101,2],glacier:[0.09,2],foret:[0.09,2],cieux:[0.179,2],nuit:[0.111,2],plage:[0.129,2],hub:[0.104,2]},SOL={volcan:1,glacier:1,foret:1,cieux:1,nuit:1,plage:1,hub:1},LUEUR={volcan:1.1,glacier:0.9,nuit:1.3};
 /* KITS = monde:{u: fichier GLB, ton: teinte qui multiplie l'atlas, lueur: force de la texture de lueur, regles:[…]}.
    Une règle = un groupe d'objets posés par spots() de buildEnv (donc le réglage de détail DET s'applique) :
      o: noms des objets du GLB, pris à tour de rôle ; n: nombre ; r: [début, fin] de l'anneau, un nombre = distance au centre,
      une chaîne '+x' = rmin+x (rmin = 15,5 en combat, 21 sur la carte) ; s: [échelle min, max] ; d: enfoncement en mètres ;
      tel: part gardée sur téléphone (1 par défaut).
    Budget : rester sous ~45 000 triangles au total (un arbre du volcan en fait 2 300). Un monde absent = décor d'avant. */
 const KITS={
  volcan:{u:'models/volcan.glb',ton:'#807676',lueur:1.15,regles:[
   {o:['basalte_a','basalte_b'],n:26,r:['+0',48],s:[.8,1.4],d:.3},                 // orgues de basalte, où étaient les colonnes
   {o:['arbre_a','arbre_b'],n:9,r:['+0',45],s:[.8,1.3],d:.25,tel:.5},              // 9 au lieu des 18 d'avant : 2 300 triangles chacun
   {o:['pilier_a','pilier_b'],n:6,r:['+0','+3.5'],s:[.85,1.25],d:.25,tel:.5},      // colonnes en ruine juste autour de l'arène
   {o:['roche_a','roche_b','roche_c'],n:10,r:[15,'+7'],s:[.8,1.4],d:.12,tel:.5}]}  // rochers fendus de lave, près du bord
 };
 const R=178,cache={};
 let jeton=0,recents=[];
 /* téléphones et tablettes : images réduites à l'ouverture (4 fois moins de mémoire, différence invisible sur un petit écran) */
 const PETIT=(window.matchMedia&&matchMedia('(pointer:coarse)').matches)||Math.min(screen.width,screen.height)<700;
 function reduit(im,max){
  const g=Math.max(im.width,im.height);if(!PETIT||g<=max)return im;
  const c=document.createElement('canvas');c.width=Math.round(im.width*max/g);c.height=Math.round(im.height*max/g);
  c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c;
 }
 /* on ne garde en mémoire que les images des 2 derniers mondes affichés */
 function garde(nom){
  recents=[nom].concat(recents.filter(x=>x!==nom));
  recents.splice(2).forEach(v=>Object.keys(cache).forEach(k=>{if(k.indexOf(v+'-')===0){if(cache[k].t)cache[k].t.dispose();delete cache[k]}}));
 }
 const rgb=h=>{const n=parseInt(String(h).replace('#',''),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]};
 /* charge une image une seule fois ; cb(texture) ou rien si le fichier manque */
 function image(nom,max,regle,cb){
  const c=cache[nom];
  if(c){if(c.t)cb(c.t);else if(c.q)c.q.push(cb);return}
  const e=cache[nom]={q:[cb]},im=new Image();
  im.onload=()=>{if(cache[nom]!==e)return;const t=new THREE.Texture(reduit(im,max));regle(t);t.needsUpdate=true;e.t=t;e.q.forEach(f=>f(t));e.q=null};
  im.onerror=()=>{e.q=null};
  im.src=DIR+nom+'.webp';
 }
 const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
 /* l'image est lue deux fois en miroir autour du cylindre ; le haut et le bas se fondent dans le ciel du jeu */
 const FS='uniform sampler2D map;uniform vec3 uT;uniform vec2 uN;varying vec2 vUv;void main(){float u=abs(fract(vUv.x*uN.x+uN.y)*2.-1.);vec3 c=texture2D(map,vec2(u,vUv.y)).rgb*uT;float a=smoothstep(1.,.78,vUv.y)*smoothstep(0.,.07,vUv.y);gl_FragColor=vec4(c,a);}';
 /* panorama : E = groupe du décor (vidé à chaque changement de décor), T = thème avec son ambiance, B = thème de base */
 function fond(E,nom,T,B){
  const k=++jeton;E.userData.decor=k;garde(nom);
  if(FOND[nom]==null)return;
  image(nom+'-fond',2048,t=>{t.minFilter=THREE.LinearFilter;t.generateMipmaps=false},t=>{
   if(E.userData.decor!==k)return;
   const im=t.image,[hz,n]=FOND[nom],H=2*Math.PI*R/n*im.height/im.width,y0=4-hz*H;
   /* teinte : l'ambiance (nuit, orage, brume…) assombrit ou colore le tableau comme elle colore le ciel */
   const a=rgb(T.sky[1]),b=rgb(B.sky[1]),tint=a.map((v,i)=>Math.max(.22,Math.min(1.45,1+((v+.04)/(b[i]+.04)-1)*.7)));
   const m=new THREE.ShaderMaterial({uniforms:{map:{value:t},uT:{value:new THREE.Vector3(tint[0],tint[1],tint[2])},uN:{value:new THREE.Vector2(n/2,((.25-n/4)%1+1)%1)}},vertexShader:VS,fragmentShader:FS,side:THREE.BackSide,transparent:true,depthWrite:false,fog:false});
   const o=new THREE.Mesh(new THREE.CylinderGeometry(R,R,H,72,1,true),m);
   o.position.y=y0+H/2;o.renderOrder=-20;o.frustumCulled=false;o.userData.decor=1;E.add(o);
  });
 }
 /* sol de l'arène : remplace la pierre dessinée par le sol peint (le disque garde ses ombres et son éclairage) */
 function sol(fl,nom){
  if(!SOL[nom])return;
  image(nom+'-sol',1024,t=>{t.encoding=THREE.sRGBEncoding;t.anisotropy=8},t=>{
   if(!fl.parent)return;const m=fl.material;
   m.map=t;m.normalMap=null;m.roughness=.86;m.color.setRGB(1,1,1);m.needsUpdate=true;
   if(LUEUR[nom])image(nom+'-sol-lueur',512,g=>{g.encoding=THREE.sRGBEncoding},g=>{
    if(!fl.parent)return;m.emissiveMap=g;m.emissive.setRGB(1,1,1);m.emissiveIntensity=LUEUR[nom];m.needsUpdate=true});
  });
 }
 /* ---- kits Blender (contrat du fichier : graphisme/blender/LISEZMOI.md) ----
    Le GLB est un en-tête + un bloc JSON + un bloc binaire. On ne lit que ce que le kit utilise : un maillage par nœud
    (POSITION, NORMAL, TEXCOORD_0, indices), une matière avec une couleur et (si elle existe) une lueur.
    Tout écart (Draco, byteStride…) = kit ignoré, sans erreur. La position des nœuds est ignorée : dans Blender les objets
    sont rangés en ligne, chacun a son pied au centre, en Y=0. Un kit est lu une seule fois et gardé pour toute la partie. */
 const kits={};
 function lit(nom){
  if(kits[nom]||!KITS[nom]||!window.fetch)return;const e=kits[nom]={};
  fetch(KITS[nom].u).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(ab=>{
   const dv=new DataView(ab);if(dv.getUint32(0,true)!==0x46546C67||dv.getUint32(4,true)!==2)throw 0;
   let o=12,J=null,B=-1;
   while(o+8<=ab.byteLength){const n=dv.getUint32(o,true),t=dv.getUint32(o+4,true);if(t===0x4E4F534A)J=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,o+8,n)));else if(t===0x004E4942)B=o+8;o+=8+n}
   if(!J||B<0||J.extensionsUsed||!J.nodes||!J.materials)throw 0;
   const TY={5126:Float32Array,5123:Uint16Array,5125:Uint32Array},NB={SCALAR:1,VEC2:2,VEC3:3};
   /* copie (slice) : les tableaux typés exigent un début aligné, que le GLB ne garantit pas */
   const acc=(i,type)=>{const a=J.accessors[i],v=a&&J.bufferViews[a.bufferView],T=a&&TY[a.componentType];
    if(!v||!T||a.type!==type||v.byteStride||a.sparse)throw 0;const d=B+(v.byteOffset||0)+(a.byteOffset||0);return new T(ab.slice(d,d+a.count*NB[type]*T.BYTES_PER_ELEMENT))};
   const geo={};
   J.nodes.forEach(nd=>{const m=J.meshes[nd.mesh],p=m&&m.primitives[0];if(!p||p.indices==null)throw 0;const A=p.attributes,P=acc(A.POSITION,'VEC3');
    let r=0;for(let i=0;i<P.length;i+=3)r=Math.max(r,Math.hypot(P[i],P[i+2]));   // rayon au sol, pour poser l'objet sur la pente
    geo[nd.name]={p:P,n:acc(A.NORMAL,'VEC3'),u:acc(A.TEXCOORD_0,'VEC2'),i:acc(p.indices,'SCALAR'),r}});
   /* images retrouvées par la matière : texture → image → bloc de données (jamais par leur rang dans le fichier) */
   const mt=J.materials[0],pbr=mt.pbrMetallicRoughness||{},src=t=>t&&J.textures&&J.textures[t.index]?J.textures[t.index].source:null;
   const ic=src(pbr.baseColorTexture),ie=src(mt.emissiveTexture);if(ic==null)throw 0;
   const tex=(k,cb)=>{const g=J.images[k],v=g&&J.bufferViews[g.bufferView];if(!v)throw 0;
    const u=URL.createObjectURL(new Blob([new Uint8Array(ab,B+(v.byteOffset||0),v.byteLength)],{type:g.mimeType})),im=new Image();
    im.onload=()=>{URL.revokeObjectURL(u);const t=new THREE.Texture(reduit(im,PETIT?512:2048));t.flipY=false;t.encoding=THREE.sRGBEncoding;t.anisotropy=4;t.needsUpdate=true;cb(t)};
    im.onerror=()=>URL.revokeObjectURL(u);im.src=u};
   /* le kit n'est « prêt » qu'avec toutes ses images : sinon il apparaîtrait noir puis changerait d'aspect */
   let att=ie==null?1:2;const fin=()=>{if(!--att){e.geo=geo;e.ok=1}};
   tex(ic,t=>{e.col=t;fin()});if(ie!=null)tex(ie,t=>{e.lum=t;fin()});
  }).catch(()=>{});
 }
 /* seul le volcan (premier monde) est préchargé, 2 s après l'ouverture ; les autres kits (~0,5 Mo chacun) se chargent
    la première fois qu'on construit leur monde, qui garde alors son décor d'avant jusqu'au décor suivant */
 addEventListener('load',()=>setTimeout(()=>(window.requestIdleCallback||(f=>f()))(()=>lit('volcan'),{timeout:3000}),2000));
 /* pose le kit du monde dans le décor E ; spots, rmin, R, W et H viennent de buildEnv (placement, hasard, carte du monde, relief).
    Répond true seulement si les objets du kit ont été posés (sinon index.html garde ses objets dessinés en code). */
 function kit(E,nom,spots,rmin,R,W,H){
  const K=KITS[nom];if(!K)return false;const e=kits[nom];if(!e){lit(nom);return false}if(!e.ok)return false;
  const G=e.geo,L=[],ra=v=>typeof v==='string'?rmin+parseFloat(v):v;
  K.regles.forEach(g=>{const os=g.o.map(n=>G[n]).filter(Boolean);if(!os.length)return;
   const n=Math.max(1,Math.round(g.n*(PETIT?g.tel||1:1))),r0=ra(g.r[0]),r1=ra(g.r[1]);
   /* sur la carte, rien en deçà de rmin (les îles des étapes) */
   spots(n,W?Math.max(r0,rmin):r0,r1,(x,h,z,k)=>{const o=os[k%os.length],s=R(g.s[0],g.s[1]),q=Math.min(o.r,1.6)*s*.75;
    /* point le plus bas sous l'objet, pour qu'aucun bord ne flotte au-dessus d'une pente */
    const y=Math.min(h,H(x+q,z),H(x-q,z),H(x,z+q),H(x,z-q))-g.d*s;L.push([o,x,y,z,s,R(0,6.283)])})});
  if(!L.length)return false;
  /* fusion : un seul objet, une seule matière (1 appel de dessin) */
  let nv=0,ni=0;L.forEach(([g])=>{nv+=g.p.length/3;ni+=g.i.length});
  const P=new Float32Array(nv*3),Nn=new Float32Array(nv*3),U=new Float32Array(nv*2),I=new(nv>65535?Uint32Array:Uint16Array)(ni);let vo=0,io=0;
  L.forEach(([g,x,y,z,s,ry])=>{const c=Math.cos(ry),sn=Math.sin(ry),p=g.p,n=g.n,m=p.length/3;
   for(let i=0;i<m;i++){const a=i*3,b=(vo+i)*3,px=p[a],pz=p[a+2],nx=n[a],nz=n[a+2];
    P[b]=x+(c*px+sn*pz)*s;P[b+1]=y+p[a+1]*s;P[b+2]=z+(c*pz-sn*px)*s;Nn[b]=c*nx+sn*nz;Nn[b+1]=n[a+1];Nn[b+2]=c*nz-sn*nx}
   U.set(g.u,vo*2);for(let k=0;k<g.i.length;k++)I[io+k]=g.i[k]+vo;io+=g.i.length;vo+=m});
  const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(P,3));bg.setAttribute('normal',new THREE.BufferAttribute(Nn,3));
  bg.setAttribute('uv',new THREE.BufferAttribute(U,2));bg.setIndex(new THREE.BufferAttribute(I,1));bg.computeBoundingSphere();
  /* matière neuve à chaque décor (buildEnv la jette avec le décor), textures partagées et gardées pour toute la partie.
     ton assombrit l'atlas : la lumière du jeu est bien plus forte que celle de Blender (au volcan la pierre virait au grès clair) */
  const mat=new THREE.MeshStandardMaterial({color:K.ton||'#ffffff',map:e.col,emissiveMap:e.lum||null,emissive:e.lum?0xffffff:0,emissiveIntensity:e.lum?K.lueur||1:0,roughness:.85,metalness:0,envMapIntensity:.5});
  const o=new THREE.Mesh(bg,mat);o.castShadow=true;o.userData.kit=L.length;E.add(o);
  return true;
 }
 window.Decor={fond,sol,kit,FOND,SOL,LUEUR,PETIT};
})();
