/* Arène des Dragons — décors peints (fichier à part pour ne pas alourdir index.html).
   Deux images par monde, dans img/decors/ (fabriquées par graphisme/preparer_decors.py) :
     <monde>-fond.webp  panorama de l'horizon, posé sur un grand cylindre juste devant le ciel, répété en miroir sur 360°
     <monde>-sol.webp   sol de l'arène vu de dessus (+ <monde>-sol-lueur.webp : ce qui doit briller, lave, cristaux…)
   index.html appelle Decor.fond(...) et Decor.sol(...) dans buildEnv().
   Kits d'objets 3D faits dans Blender (models/<monde>.glb, fabriqués par graphisme/blender/kit_<monde>.py) :
     lus par un petit lecteur GLB maison (pas de GLTFLoader). Sur ordinateur, tous les kits se chargent l'un après
     l'autre quand le navigateur est libre (volcan d'abord, 2 s après l'ouverture) ; sur téléphone seulement le volcan
     et le monde de campagne en cours, les autres la première fois qu'on construit leur monde.
     Decor.kit(...) pose leurs copies en UN seul objet (deux pour les mondes qui ont des objets flottants) ; il répond
     0/false tant que le kit n'est pas prêt (le décor dessiné en code reste alors pour cette partie : on ne change
     jamais d'objets en plein combat), sinon un petit objet qui dit quels objets dessinés en code il remplace.
   Si ce fichier, une image ou un kit manque, le jeu garde son décor d'avant. */
(()=>{
 if(!window.THREE)return;
 const DIR='img/decors/';
 /* FOND = monde:[hauteur de l'horizon dans l'image (0 = bas, 1 = haut), nombre de copies en miroir autour de l'arène], donné par preparer_decors.py.
    SOL et LUEUR = mondes qui ont le fichier. */
 const FOND={volcan:[0.101,2],glacier:[0.09,2],foret:[0.09,2],cieux:[0.179,2],nuit:[0.111,2],plage:[0.129,2],hub:[0.104,2]},SOL={volcan:1,glacier:1,foret:1,cieux:1,nuit:1,plage:1,hub:1},/* v254 : sols peints plus clairs que les dragons → couleur qui les multiplie */SOLK={foret:[.92,.84,.72],glacier:[.36,.48,.67],cieux:[.44,.39,.48],plage:[.55,.48,.38]},LUEUR={volcan:1.1,glacier:0.9,nuit:1.3};
 /* KITS = monde:{u: fichier GLB, ton: teinte qui multiplie l'atlas (la lumière du jeu est bien plus forte que celle de Blender),
      lueur: force de la texture de lueur, remplace: objets dessinés en code que index.html n'ajoute plus quand le kit est posé
      (roches, glace, sapins, ruines, iles, cristaux, arbres, palmiers, epave, caisses), regles:[…]}.
    Une règle = un groupe d'objets ; o: noms des objets du GLB, pris à tour de rôle. Trois façons de les poser :
      1) au hasard sur le sol, par spots() de buildEnv (le réglage de détail DET s'applique, rien devant la caméra) :
         n: nombre ; r: [début, fin] de l'anneau, un nombre = distance au centre, une chaîne '+x' ou '-x' = rmin+x ou rmin-x
         (rmin = 15,5 en combat, × 1,25 depuis l'arène agrandie du 12/12 : les rayons en chiffres suivent, 21 sur la carte ; sur la carte rien en deçà de rmin, à cause des îles des étapes) ;
      2) à des places fixes : at:[[x, z, orientation en radians, échelle], …] (DET ne s'applique pas) ; arene:1 = combat seulement ;
      3) en l'air : vol:[hauteur min, max] (hauteur absolue, pas posé sur le sol), r: [rayon min, max],
         arc:[angle min, max] (position = cos(a)·r, -sin(a)·r, comme les îles d'avant), bob: amplitude du balancement en mètres.
         Les objets flottants forment un second objet, sans ombre portée.
      Communs : s: [échelle min, max] ; d: enfoncement en mètres (à l'échelle 1) ; tel: part gardée sur téléphone (1 par défaut) ;
      face: l'objet regarde le centre de l'arène (son avant = +z dans Blender, la valeur = écart permis en radians) ;
      tilt: inclinaison au hasard, en radians au plus.
    Budget par monde (DET = 1) : ~45 000 triangles sur ordinateur, ~30 000 sur téléphone. Un monde absent = décor d'avant. */
 const KITS={
  volcan:{u:'models/volcan.glb',ton:'#807676',lueur:1.15,regles:[
   {o:['basalte_a','basalte_b'],n:26,r:['+0',48],s:[.8,1.4],d:.3},                 // orgues de basalte, où étaient les colonnes
   {o:['arbre_a','arbre_b'],n:9,r:['+0',45],s:[.8,1.3],d:.25,tel:.5},              // 9 au lieu des 18 d'avant : 2 300 triangles chacun
   {o:['pilier_a','pilier_b'],n:6,r:['+0','+3.5'],s:[.85,1.25],d:.25,tel:.5},      // colonnes en ruine juste autour de l'arène
   {o:['roche_a','roche_b','roche_c'],n:10,r:[15,'+7'],s:[.8,1.4],d:.12,tel:.5}]}, // rochers fendus de lave, près du bord
  glacier:{u:'models/glacier.glb',ton:'#b4bcc4',lueur:1.1,remplace:['roches','glace','sapins'],regles:[
   {o:['glace_a','glace_b'],n:16,r:['+0',45],s:[.8,1.6],d:.3,tilt:.18,tel:.7},     // aiguilles de glace (les cônes d'avant)
   {o:['sapin_a','sapin_b'],n:18,r:['+2',56],s:[.8,1.35],d:.2,tel:.6},             // 18 sapins enneigés (+ 12 sapins dessinés au loin)
   {o:['roche_a','roche_b','roche_c'],n:22,r:['+.5',60],s:[.8,1.9],d:.15,tel:.6},  // rochers givrés
   {o:['ruine_a'],n:5,r:['-1','+6'],s:[.9,1.2],d:.2,tilt:.05,tel:.6},              // piliers gelés près de l'arène
   {o:['tronc_a'],n:4,r:['+0',35],s:[.9,1.2],d:.12,tel:.5},                        // troncs couchés sous la neige
   {o:['ruine_a'],at:[[-4.4,-16.8,.2,1.5],[4.4,-16.8,-.3,1.35]],arene:1},          // v296 (decors 6) : deux piliers gelés au fond, à la place de l'arche de losanges
   {o:['glace_a','glace_b'],at:[[-7.6,-18.6,.4,1.7],[7.8,-18.2,2.1,1.5],[0,-21.5,1.2,2],[-15.5,-8.5,.9,1.2],[15.5,-8.5,2.6,1.3]],arene:1}]},  // et les aiguilles de glace du fond et des flancs
  foret:{u:'models/foret.glb',ton:'#d2cec2',lueur:1.3,remplace:['roches','ruines'],regles:[
   {o:['pilier_a'],n:5,r:['-1.5','+1.5'],s:[.8,1.2],d:.2,tilt:.04,tel:.6},              // colonnes cannelées au lierre autour de l'arène
   {o:['pilier_b'],n:4,r:['-1.5','+1.5'],s:[.7,1.1],d:.15,tel:.5},                      // colonnes brisées
   {o:['arche_a'],at:[[0,-16.5,0,1.5]],arene:1},                                        // l'arche, à la place du portique
   {o:['roche_a','roche_b','roche_c'],n:17,r:[16,45],s:[.6,1.8],d:.12,tel:.5},          // 1 100 à 1 200 triangles chacun : peu nombreux
   {o:['souche_a'],n:3,r:[15,22],s:[.8,1.2],d:.1,tel:.7},
   {o:['tronc_a'],n:3,r:[15,25],s:[.8,1.1],d:.15,tel:.7},
   {o:['champignon_a'],n:4,r:[14,20],s:[.8,1.3],d:.05,tel:.5}]},                        // champignons lumineux près du bord
  cieux:{u:'models/cieux.glb',ton:'#c4bcb8',lueur:1.2,remplace:['roches','ruines','iles'],regles:[
   {o:['colonne_a'],n:5,r:['-1.5','+1.5'],s:[.9,1.1],d:.2,tel:.8},                 // colonnes de marbre autour de l'arène
   {o:['colonne_b'],n:3,r:['-1.5','+1.5'],s:[.9,1.1],d:.15,tel:.7},                // colonnes brisées
   {o:['arche_a'],at:[[0,-16.5,0,1.2]],arene:1},                                   // portique face à la caméra
   {o:['obelisque_a'],n:3,r:['-1.5','+2'],s:[.9,1.1],d:.2},
   {o:['brasero_a'],n:4,r:['-1.6','-.6'],s:[.9,1],d:.05,tel:.5},                   // braseros au bord de l'arène
   {o:['roche_a','roche_b'],n:11,r:['-1.5',38],s:[.8,1.6],d:.1,tel:.6},
   {o:['ile_a','ile_b'],n:7,vol:[-4,12],r:[52,95],arc:[-.2,3.4],s:[2.2,4.5],bob:.7,tel:.7}]},  // îles flottantes au loin
  nuit:{u:'models/nuit.glb',ton:'#c4c4d4',lueur:1.6,remplace:['roches','cristaux','arbres','ruines'],regles:[
   {o:['cristal_a'],n:14,r:['+0',40],s:[.7,1.8],d:.2,tilt:.15,tel:.6},             // cristaux violets (les octaèdres d'avant)
   {o:['cristal_b'],n:6,r:['+0',40],s:[.8,1.5],d:.2,tilt:.15,tel:.6},
   {o:['pilier_a'],n:6,r:['-1.5','+1.5'],s:[.9,1.1],d:.2,tilt:.05,tel:.7},         // piliers à runes autour de l'arène
   {o:['stele_a'],n:5,r:['-.5',30],s:[.8,1.2],d:.15,face:.4,tilt:.08},
   {o:['ruine_a'],at:[[0,-16.5,0,1.4]],arene:1},                                   // arche brisée, à la place du portique
   {o:['ruine_b'],n:3,r:[17,30],s:[.9,1.2],d:.2,face:.3,tel:.7},
   {o:['arbre_a','arbre_b'],n:12,r:['+1',60],s:[.9,1.4],d:.2,tel:.6},              // arbres morts
   {o:['roche_a'],n:10,r:['+.5',50],s:[.8,1.6],d:.12,tel:.6}]},
  plage:{u:'models/plage.glb',ton:'#c8c2b8',lueur:1,remplace:['roches','palmiers','epave','caisses'],regles:[
   {o:['palmier_a','palmier_b'],n:20,r:['+.5',33],s:[.85,1.2],d:.2,tel:.6},        // 20 palmiers au lieu des 24 dessinés
   {o:['epave_a'],at:[[-16,-21,.9,1.65]]},                                         // la coque échouée
   {o:['epave_b'],at:[[-12.2,-23.2,-.4,1]]},                                       // le mât brisé à côté
   {o:['caisse_a'],n:4,r:['+0',22],s:[.8,1.1],d:.05,tel:.5},
   {o:['tonneau_a'],n:4,r:['+0',22],s:[.8,1.1],d:.05,tel:.5},
   {o:['tronc_a'],n:3,r:['+0',26],s:[.8,1.1],d:.1,tel:.5},
   {o:['roche_a'],n:4,r:[15,30],s:[.8,1.5],d:.1,tel:.5},
   {o:['roche_b'],n:3,r:[18,32],s:[.8,1.4],d:.1,tel:.5}]}
 };
 /* mondes de la campagne, 6 étapes chacun (même ordre que WORLDS dans index.html) : pour précharger le monde en cours sur téléphone */
 const CAMPAGNE=['volcan','glacier','foret','cieux','nuit','plage','foret','glacier','volcan','nuit'];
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
 const nrmCache={};
 function imgToNormal(im,maxSz,strength){
  const g=Math.max(im.width,im.height),sc=g>maxSz?maxSz/g:1;
  const w=Math.max(4,Math.round(im.width*sc)),h=Math.max(4,Math.round(im.height*sc));
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d');ctx.drawImage(im,0,0,w,h);
  const src=ctx.getImageData(0,0,w,h).data;
  // Three rolling luminance rows. Edge samples repeat at the boundary.
  const out=ctx.createImageData(w,h),d=out.data;
  function row(buf,y){
   for(let x=1,j=y*w*4;x<=w;x++,j+=4)
    buf[x]=(src[j]*.299+src[j+1]*.587+src[j+2]*.114)/255;
   buf[0]=buf[1];buf[w+1]=buf[w];
  }
  let top=new Float32Array(w+2),mid=new Float32Array(w+2),bottom=new Float32Array(w+2);
  row(mid,0);top.set(mid);
  for(let y=0,k=0;y<h;y++){
   if(y+1<h)row(bottom,y+1);else bottom.set(mid);
   for(let x=1;x<=w;x++,k+=4){
    const l=x-1,r=x+1;
    const dx=((top[r]+2*mid[r]+bottom[r])-(top[l]+2*mid[l]+bottom[l]))*strength;
    const dy=((bottom[l]+2*bottom[x]+bottom[r])-(top[l]+2*top[x]+top[r]))*strength;
    const inv=1/Math.sqrt(dx*dx+dy*dy+1);
    d[k]=(-dx*inv*.5+.5)*255;d[k+1]=(-dy*inv*.5+.5)*255;d[k+2]=(inv*.5+.5)*255;d[k+3]=255;
   }
   const spare=top;top=mid;mid=bottom;bottom=spare;
  }
  ctx.putImageData(out,0,0);
  const tex=new THREE.CanvasTexture(c);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=PETIT?2:8;tex.needsUpdate=true;
  return tex;
 }
 function garde(nom){
  recents=[nom].concat(recents.filter(x=>x!==nom));
  recents.splice(2).forEach(v=>{
   Object.keys(cache).forEach(k=>{if(k.indexOf(v+'-')===0){if(cache[k].t)cache[k].t.dispose();delete cache[k]}});
   if(nrmCache[v]){nrmCache[v].dispose();delete nrmCache[v]}
  });
 }
 const rgb=h=>{const n=parseInt(String(h).replace('#',''),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]};
 /* charge une image une seule fois ; cb(texture) ou rien si le fichier manque */
 function image(nom,max,regle,cb){
  const c=cache[nom];
  if(c){if(c.t)cb(c.t);else if(c.q)c.q.push(cb);return}
  const e=cache[nom]={q:[cb]},im=new Image();
  im.onload=()=>{if(cache[nom]!==e)return;const t=new THREE.Texture(reduit(im,max));regle(t);t.needsUpdate=true;e.t=t;e.q.forEach(f=>f(t));e.q=null};
  im.onerror=()=>{e.q=null};
  const ad=DIR+nom+(PETIT&&max===1024&&/^[a-z]+-sol$/.test(nom)?'-1024':'')+'.webp';if(window.Compact)Compact.img(im,ad,1);else im.src=ad;   // v296 : version légère au téléphone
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
 /* sol de l'arène : remplace la pierre dessinée par le sol peint + normal map HD dérivée (relief tactile sous les lumières) */
 function sol(fl,nom,teinte){
  if(teinte)garde(nom);   // v296 : sol emprunté par la Caverne ou le Volcan : ses images sont libérées comme celles d'un monde
  if(!SOL[nom])return;
  image(nom+'-sol',PETIT?1024:2048,t=>{t.encoding=THREE.sRGBEncoding;t.anisotropy=PETIT?4:8},t=>{
   if(!fl.parent)return;const m=fl.material;
   if(!nrmCache[nom])nrmCache[nom]=imgToNormal(t.image,PETIT?512:1024,1.65);
   m.map=t;m.normalMap=nrmCache[nom];m.normalScale=new THREE.Vector2(.75,.75);m.roughness=.78;const sk=teinte||SOLK[nom];if(sk)m.color.setRGB(sk[0],sk[1],sk[2]);else m.color.setRGB(1,1,1);m.needsUpdate=true;
   if(LUEUR[nom])image(nom+'-sol-lueur',512,g=>{g.encoding=THREE.sRGBEncoding},g=>{
    if(!fl.parent)return;m.emissiveMap=g;m.emissive.setRGB(1,1,1);m.emissiveIntensity=LUEUR[nom]*(teinte&&teinte[3]!=null?teinte[3]:1);m.needsUpdate=true});
  });
 }
 /* ---- kits Blender (contrat du fichier : graphisme/blender/LISEZMOI.md) ----
    Le GLB est un en-tête + un bloc JSON + un bloc binaire. On ne lit que ce que le kit utilise : un maillage par nœud
    (POSITION, NORMAL, TEXCOORD_0, indices), une matière avec une couleur et (si elle existe) une lueur.
    Tout écart (Draco, byteStride…) = kit ignoré, sans erreur. La position des nœuds est ignorée : dans Blender les objets
    sont rangés en ligne, chacun a son pied au centre, en Y=0.
    Mémoire : la géométrie lue et les images décodées sont gardées pour toute la partie ; les textures (mémoire de la carte
    graphique) seulement pour les 2 derniers mondes affichés, refaites depuis l'image gardée quand on y revient. */
 const kits={};let kr=[];
 function lit(nom,fin){
  const ok=()=>{if(fin){const f=fin;fin=null;f()}};
  if(kits[nom]||!KITS[nom]||!window.fetch||!window.TextDecoder)return ok();const e=kits[nom]={};
  fetch(KITS[nom].u).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(ab=>{
   const dv=new DataView(ab);if(dv.getUint32(0,true)!==0x46546C67||dv.getUint32(4,true)!==2)throw 0;
   let o=12,J=null,B=-1;
   while(o+8<=ab.byteLength){const n=dv.getUint32(o,true),t=dv.getUint32(o+4,true);if(t===0x4E4F534A)J=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,o+8,n)));else if(t===0x004E4942)B=o+8;o+=8+n}
   if(!J||B<0||J.extensionsUsed||!J.nodes||!J.meshes||!J.accessors||!J.bufferViews||!J.materials||!J.images)throw 0;
   const TY={5126:Float32Array,5123:Uint16Array,5125:Uint32Array},NB={SCALAR:1,VEC2:2,VEC3:3};
   /* copie (slice) : les tableaux typés exigent un début aligné, que le GLB ne garantit pas */
   const acc=(i,type)=>{const a=J.accessors[i],v=a&&J.bufferViews[a.bufferView],T=a&&TY[a.componentType];
    if(!v||!T||a.type!==type||v.byteStride||a.sparse)throw 0;const d=B+(v.byteOffset||0)+(a.byteOffset||0);if(d+a.count*NB[type]*T.BYTES_PER_ELEMENT>ab.byteLength)throw 0;return new T(ab.slice(d,d+a.count*NB[type]*T.BYTES_PER_ELEMENT))};
   const geo={};
   J.nodes.forEach(nd=>{const m=J.meshes[nd.mesh],p=m&&m.primitives[0];if(!p||p.indices==null||!nd.name)throw 0;const A=p.attributes,P=acc(A.POSITION,'VEC3');
    let r=0;for(let i=0;i<P.length;i+=3)r=Math.max(r,Math.hypot(P[i],P[i+2]));   // rayon au sol, pour poser l'objet sur la pente
    const g={p:P,n:acc(A.NORMAL,'VEC3'),u:acc(A.TEXCOORD_0,'VEC2'),i:acc(p.indices,'SCALAR'),r};
    if(g.n.length!==P.length||g.u.length*3!==P.length*2)throw 0;for(let i=0;i<g.i.length;i++)if(g.i[i]*3>=P.length)throw 0;
    geo[nd.name]=g});
   /* images retrouvées par la matière : texture → image → bloc de données (jamais par leur rang dans le fichier) */
   const mt=J.materials[0],pbr=mt.pbrMetallicRoughness||{},src=t=>t&&J.textures&&J.textures[t.index]?J.textures[t.index].source:null;
   const ic=src(pbr.baseColorTexture),ie=src(mt.emissiveTexture);if(ic==null)throw 0;
   /* l'adresse blob n'est pas libérée : l'image doit pouvoir être relue quand sa texture est refaite */
   const img=(k,cb)=>{const g=J.images[k],v=g&&J.bufferViews[g.bufferView];if(!v)throw 0;
    const u=URL.createObjectURL(new Blob([new Uint8Array(ab,B+(v.byteOffset||0),v.byteLength)],{type:g.mimeType})),im=new Image();
    im.onload=()=>cb(reduit(im,PETIT?512:2048));im.onerror=()=>{URL.revokeObjectURL(u);ok()};im.src=u};
   /* le kit n'est « prêt » qu'avec toutes ses images : sinon il apparaîtrait noir puis changerait d'aspect */
   let att=ie==null?1:2;const fini=()=>{if(!--att){e.geo=geo;e.ok=1;ok()}};
   img(ic,c=>{e.imC=c;fini()});if(ie!=null)img(ie,c=>{e.imL=c;fini()});
  }).catch(ok);
 }
 /* préchargement : le volcan 2 s après l'ouverture, puis (ordinateur) tous les autres un par un quand le navigateur est libre,
    ou (téléphone) seulement le monde de campagne en cours, lu dans la sauvegarde ; les autres se chargent à la demande */
 const libre=f=>(window.requestIdleCallback||(g=>setTimeout(g,50)))(f,{timeout:4000});
 function suite(l){if(!l.length)return;if(window.__sceneUne){setTimeout(()=>suite(l),400);return}libre(()=>lit(l[0],()=>setTimeout(()=>suite(l.slice(1)),300)))}
 addEventListener('load',()=>setTimeout(()=>{
  let l=['volcan'];
  if(!PETIT)l=l.concat(Object.keys(KITS).filter(k=>k!=='volcan'));
  else try{const j=JSON.parse(localStorage.getItem('arene-dragons-v1')||'null'),s=j&&+j.stage||0,w=CAMPAGNE[Math.floor(Math.min(59,s)/6)];if(w&&l.indexOf(w)<0)l.push(w)}catch(x){}
  suite(l)},2000));
 function textures(e){
  const mk=im=>{const t=new THREE.Texture(im);t.flipY=false;t.encoding=THREE.sRGBEncoding;t.anisotropy=PETIT?2:8;t.needsUpdate=true;return t};
  if(!e.col)e.col=mk(e.imC);
  if(!e.nrm){e.nrm=imgToNormal(e.imC,PETIT?512:1024,1.35);e.nrm.flipY=false}
  if(e.imL&&!e.lum)e.lum=mk(e.imL);
 }
 function retient(nom){
  kr=[nom].concat(kr.filter(x=>x!==nom));
  kr.splice(2).forEach(v=>{const e=kits[v];if(e)['col','nrm','lum'].forEach(k=>{if(e[k]){e[k].dispose();e[k]=null}})});
 }
 /* fusion des copies posées : un seul maillage (1 appel de dessin). Chaque copie = [objet, x, y, z, échelle, orientation,
    inclinaison x, inclinaison z, balancement, phase] ; le balancement est fait dans le shader (attribut aBob) */
 const M4=new THREE.Matrix4(),EU=new THREE.Euler();
 function fusion(L,bob){
  let nv=0,ni=0;L.forEach(([g])=>{nv+=g.p.length/3;ni+=g.i.length});
  const P=new Float32Array(nv*3),Nn=new Float32Array(nv*3),U=new Float32Array(nv*2),I=new(nv>65535?Uint32Array:Uint16Array)(ni),Bo=bob?new Float32Array(nv*2):null;let vo=0,io=0;
  L.forEach(([g,x,y,z,s,ry,tx,tz,am,ph])=>{const e=M4.makeRotationFromEuler(EU.set(tx,ry,tz,'YXZ')).elements,p=g.p,n=g.n,m=p.length/3;
   for(let i=0;i<m;i++){const a=i*3,b=(vo+i)*3,px=p[a],py=p[a+1],pz=p[a+2],nx=n[a],ny=n[a+1],nz=n[a+2];
    P[b]=x+(e[0]*px+e[4]*py+e[8]*pz)*s;P[b+1]=y+(e[1]*px+e[5]*py+e[9]*pz)*s;P[b+2]=z+(e[2]*px+e[6]*py+e[10]*pz)*s;
    Nn[b]=e[0]*nx+e[4]*ny+e[8]*nz;Nn[b+1]=e[1]*nx+e[5]*ny+e[9]*nz;Nn[b+2]=e[2]*nx+e[6]*ny+e[10]*nz;
    if(Bo){Bo[(vo+i)*2]=ph;Bo[(vo+i)*2+1]=am}}
   U.set(g.u,vo*2);for(let k=0;k<g.i.length;k++)I[io+k]=g.i[k]+vo;io+=g.i.length;vo+=m});
  const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(P,3));bg.setAttribute('normal',new THREE.BufferAttribute(Nn,3));
  bg.setAttribute('uv',new THREE.BufferAttribute(U,2));if(Bo)bg.setAttribute('aBob',new THREE.BufferAttribute(Bo,2));
  bg.setIndex(new THREE.BufferAttribute(I,1));bg.computeBoundingSphere();if(Bo)bg.boundingSphere.radius+=2;
  return bg;
 }
 /* pose le kit du monde dans le décor E ; spots, rmin, R, W et H viennent de buildEnv (placement, hasard, carte du monde, relief),
    opt = {det: réglage de détail, anim: f => ajoute f(t,dt) aux animations du décor}.
    Répond 0 si rien n'est posé (index.html garde alors ses objets dessinés en code), sinon {n: copies, roches:1, …}.
    Sans opt (ancien index.html) seul le volcan est posé : les autres mondes doubleraient leurs objets dessinés. */
 function kit(E,nom,spots,rmin,R,W,H,opt){
  const K=KITS[nom];if(!K||(!opt&&nom!=='volcan'))return 0;const e=kits[nom];if(!e){lit(nom);return 0}if(!e.ok)return 0;
  /* arène agrandie (12/12) : rmin vaut 15,5 × l'agrandissement ; les rayons écrits en chiffres (< 40) et les places fixes proches (< 30) s'écartent d'autant, sur la carte du monde rien ne bouge */
  const dr=W?0:Math.max(0,rmin-15.5),G=e.geo,L=[],F=[],ra=v=>typeof v==='string'?rmin+parseFloat(v):v<40?v+dr:v,det=opt&&opt.det>0?opt.det:1,ang=g=>g.tilt?R(-g.tilt,g.tilt):0;
  const sous=(o,x,z,h,s,g)=>{const q=Math.min(o.r,1.6)*s*.75;return Math.min(h,H(x+q,z),H(x-q,z),H(x,z+q),H(x,z-q))-(g.d||0)*s};
  const yaw=(g,x,z)=>g.face!=null?Math.atan2(-x,-z)+R(-g.face,g.face):R(0,6.283);
  K.regles.forEach(g=>{const os=g.o.map(n=>G[n]).filter(Boolean);if(!os.length)return;
   const tel=PETIT?g.tel||1:1,sc=g.s||[1,1];
   if(g.at){if(g.arene&&W)return;
    /* places fixes : posées sur le sol (point le plus bas sous l'objet) */
    g.at.forEach(([x,z,ry,s],k)=>{const o=os[k%os.length];s=s||1;{const d=Math.hypot(x,z);if(dr&&d>.1&&d<30){x*=(d+dr)/d;z*=(d+dr)/d}}L.push([o,x,sous(o,x,z,H(x,z),s,g),z,s,ry||0,ang(g),ang(g),0,0])});return}
   const n=Math.max(1,Math.round(g.n*tel*(g.vol?det:1)));
   if(g.vol){/* en l'air : hauteur donnée, pas de sol */
    const a0=g.arc?g.arc[0]:0,a1=g.arc?g.arc[1]:6.283;
    for(let k=0;k<n;k++){const a=R(a0,a1),r=R(g.r[0],g.r[1]),x=Math.cos(a)*r,z=-Math.sin(a)*r;
     F.push([os[k%os.length],x,R(g.vol[0],g.vol[1]),z,R(sc[0],sc[1]),R(0,6.283),ang(g),ang(g),g.bob||0,R(0,6.283)])}
    return}
   let r0=ra(g.r[0]),r1=ra(g.r[1]);
   /* sur la carte, rien en deçà de rmin (les îles des étapes) */
   if(W){r0=Math.max(r0,rmin);r1=Math.max(r1,r0+2)}
   spots(n,r0,r1,(x,h,z,k)=>{const o=os[k%os.length],s=R(sc[0],sc[1]);
    /* point le plus bas sous l'objet, pour qu'aucun bord ne flotte au-dessus d'une pente */
    L.push([o,x,sous(o,x,z,h,s,g),z,s,yaw(g,x,z),ang(g),ang(g),0,0])})});
  if(!L.length&&!F.length)return 0;
  /* matière neuve à chaque décor (buildEnv la jette avec le décor) ; textures partagées, gardées pour les 2 derniers mondes */
  textures(e);retient(nom);
  const mat=()=>new THREE.MeshStandardMaterial({color:K.ton||'#ffffff',map:e.col,normalMap:e.nrm||null,normalScale:new THREE.Vector2(.65,.65),emissiveMap:e.lum||null,emissive:e.lum?0xffffff:0,emissiveIntensity:e.lum?K.lueur||1:0,roughness:.80,metalness:0,envMapIntensity:.62});
  if(L.length){const o=new THREE.Mesh(fusion(L),mat());o.castShadow=o.receiveShadow=true;o.userData.kit=L.length;E.add(o)}
  if(F.length){const m=mat(),u={value:0};
   m.customProgramCacheKey=()=>'kitbob';
   m.onBeforeCompile=s=>{s.uniforms.uBob=u;s.vertexShader='attribute vec2 aBob;uniform float uBob;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.y+=aBob.y*sin(uBob*.4+aBob.x);')};
   const o=new THREE.Mesh(fusion(F,1),m);o.userData.kit=F.length;E.add(o);
   if(opt&&opt.anim)opt.anim(t=>u.value=t)}
  const rep={n:L.length+F.length};(K.remplace||[]).forEach(k=>rep[k]=1);
  return rep;
 }
 window.Decor={fond,sol,kit,FOND,SOL,LUEUR,PETIT,KITS};
})();
