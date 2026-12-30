/* Silhouettes 3D réalistes & uniques pour Boss, Titans & Bêtes non-dragons (Three.js r128).
   Fichier 100 % autonome, chargé par <script src="creatures_boss_3d.js"> : sans lui, le jeu garde buildDragon d'origine.
   Élimine l'effet « dragon sans ailes / sans pattes » sur :
     - Cerf-Montagne (ti_sylvorne) : vrai grand cerf élancé à sabots fendus, cou fier, tête fine à oreilles,
       bois de chêne colossaux à 14 branches + feuillage lumineux & forêt sur le dos !
     - Serpent géant / Basilic / Marée-Noire (ti_ondulame, basilic, maree, k:'serpent') : véritable serpent marin
       enroulé en S massif au sol, buste dressé façon cobra géant à collerette nageoire, crochets & queue fouet !
     - Bêtes quadrupèdes (ours, loup, hyene, tigre, manticore, sanglier, salamandre) : vraies silhouettes anatomiques
       (ours massif, loup élancé à queue touffue, sanglier à défenses d'ivoire, tigre/manticore félin) !
     - Créatures ailées (aigle, griffon, chauvesouris) : bec crochu de rapace / grandes oreilles de chauve-souris ! */
(()=>{
 'use strict';
 let E=null;
 const GLB_CACHE={},GLB_PROM={};
 /* v294 : ménage de la mémoire graphique. Chaque modèle d'ennemi pèse 25 Mo d'images en moyenne et rien n'était jamais rendu
    (939 Mo après 12 étapes). Boss3D.menage(), appelé en quittant un écran et à la mise en place d'un combat (jamais pendant),
    rend à la carte graphique les images et les formes des modèles vus il y a le plus longtemps au-delà de GARDE_MO. Ce qui est
    dans la scène n'est jamais touché. Le modèle reste en mémoire ordinaire : three.js renvoie ses images tout seul s'il ressert. */
 const VUS=[],GARDE_MO=window.matchMedia&&matchMedia('(pointer:coarse)').matches?100:300;
 const vu=key=>{const i=VUS.indexOf(key);if(i>0)VUS.splice(i,1);if(i)VUS.unshift(key)};
 const contenu=(o3,tx,geo)=>o3.traverse(o=>{
  if(o.geometry)geo.add(o.geometry);
  if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{if(m)for(const k in m){const t=m[k];if(t&&t.isTexture)tx.add(t)}});
 });
 function menage(){
  const T3=E&&E.T3;if(!T3||!T3.renderer||!T3.scene)return 0;
  const pr=T3.renderer.properties,tx0=new Set(),geo0=new Set();let mo=0,n=0;
  contenu(T3.scene,tx0,geo0);
  VUS.forEach(key=>{
   const sc=GLB_CACHE[key];if(!sc)return;
   const tx=new Set(),geo=new Set();contenu(sc,tx,geo);
   let p=0,pris=false;
   tx.forEach(t=>{if(tx0.has(t))pris=true;const im=t.image;if(im&&im.width&&pr.get(t).__webglTexture)p+=im.width*im.height*5.33/1e6});
   geo.forEach(g=>{if(geo0.has(g))pris=true});
   mo+=p;
   if(pris||mo<=GARDE_MO)return;
   mo-=p;n++;tx.forEach(t=>t.dispose());geo.forEach(g=>g.dispose());
  });
  return n;
 }

 /* ===== v296 : RÉGLAGES DES ENNEMIS (tout se retouche ici) =====
    VRAI   : couleur des matières sans image. 1 = la vraie couleur du fichier (norme glTF) ; 2.2 = l'ancien rendu, presque noir.
             Entre les deux, plus soutenu et moins pâle. « * » = valeur par défaut. Les Titans (ti_) gardent l'ancien calcul.
    TAILLE : grandeur du modèle, sans toucher au rond au sol ni aux repères de l'unité.
    ECLAT  : [r,v,b] multiplie une image de couleur trop sombre (boss du Donjon qui se perdent dans la salle).
    GEANT  : grandeur d'un boss « géant » du Donjon (étages en 5 et en 10) ; rond, repères et chiffres suivent.
    ACTE3  : sur ordinateur en qualité haute, ces monstres des étapes 61 à 90 prennent un modèle plus travaillé déjà dans le jeu, dès qu'il
             est en mémoire (Boss3D.beaux le demande pour l'étape choisie) ; sinon le modèle léger, toujours chargé, tient la place.
    LISERE : force du liseré de lumière sur les bords, par décor. Absent = 0 (décors clairs : il blanchirait tout). LISC : sa couleur, sinon celle du décor. */
 const VRAI={'*':1.12,golem:1.75,troll:1.7,mammouth:1.7,ogre:1.55,berserker:1.45,moussu:1.35,sorciere:1.45,orque:1.4,gobelin:1.35,givreux:1.5,
  griffon:2.2,sphinx_sable:1.55,chevalier:1.8,lancier:1.6,automate_horloge:1.45,pretresse:2.2,paladin:1.2,boss_archonte_cieux:2.2,hist_momie_soleil:1.45,
  hist_scorpion_ambre:1.45,hist_harfang_astral:2,hist_myconide_spores:1.45,valkyrie_glace:1.4,hist_automate_airain:1.3,corsaire_corail:1.3,squelette:1.3,necro:1.25,forban:1.2,
  crocodile:1.3,basilic:1.1,hist_gargouille_astrale:2.2};
 const ECLAT={dj_vulkrag:[2.6,2.2,2.1],dj_malefor:[2.3,2.2,2.4],'golem@volcan':[2,2.6,3.6]}; /* nom@décor : seulement dans ce décor */
 const TAILLE={chevalier:.52,gobelin:1.3,necro:1.25};
 const GEANT={dj_abysmalis:.62,dj_thalassor:.86};
 const ACTE3={mob_noye_lanterne:'hist_noye_lanterne',mob_crabe_cuirasse:'hist_crabe_cuirasse',mob_mante_ronce:'hist_mante_ronces',mob_hydre_marais:'boss_hydre_marais',
  mob_treant_vase:'boss_treant_ancien',mob_wendigo_glace:'boss_wendigo_glace',mob_chevalier_neant:'boss_chevalier_neant'};
 const fine=()=>{try{return MoteurAAA._ev('QL')===2&&ANISO()>1}catch(e){return false}};
 const LISERE={nuit:.9,donjon:.6,volcan:.3,caverne:.6},LISC={volcan:new THREE.Color('#ff8f4a')},LISN={panthere:.3,corbeau:.3,assassin:.3,chauvesouris:.3,hist_gargouille_astrale:.3}; /* LISN : ennemis sombres, part du liseré gardée (leur silhouette noire se lit mieux seule) */
 /* v296 : télécharge les beaux modèles des monstres d'une étape (1 à 3 fichiers), sans rien afficher */
 function beaux(ids){if(fine())ids.forEach(id=>{const k=ACTE3[id];if(k&&!GLB_CACHE[k])loadGLBUrl(k,'models/ennemis_aaa/'+k+'.glb',()=>{})})}
 const beau=id=>{if(!ACTE3[id]||!GLB_CACHE[ACTE3[id]]||!fine())return false;try{return MoteurAAA._ev('G&&G.kind')!=='h2'}catch(e){return false}};
 const ANISO=()=>window.matchMedia&&matchMedia('(pointer:coarse)').matches?1:4;
 const vraiCol=(col,b,tid)=>{const p=VRAI[tid]||VRAI['*'];col.setRGB(Math.pow(b[0],p),Math.pow(b[1],p),Math.pow(b[2],p))};
 /* liseré des ennemis : une seule variante de matière pour tous les décors, sa force est lue au moment du dessin */
 const LIS={c:{get value(){const n=E&&E.T3&&E.T3.envName||'',o=LISC[n.split(/[#:|\d]/)[0]];if(o)return o;const r=E&&E.T3&&E.T3.rim;return r&&r.color||LIS.b}},k:{get value(){const n=E&&E.T3&&E.T3.envName||'';return LISERE[n.split(/[#:|\d]/)[0]]||0}},b:new THREE.Color('#9ec5ff')};
 function lisere(m,tid){
  const p=LISN[tid]||1,k=p===1?LIS.k:{get value(){return LIS.k.value*p}};
  if(!m.isMeshStandardMaterial||m.transparent)return;
  m.onBeforeCompile=sh=>{
   sh.uniforms.uEnnC=LIS.c;sh.uniforms.uEnnK=k;
   sh.fragmentShader=sh.fragmentShader.replace('void main() {','uniform vec3 uEnnC;uniform float uEnnK;\nvoid main() {')
    .replace('#include <tonemapping_fragment>','{float _f=pow(clamp(1.-abs(dot(normalize(normal),normalize(vViewPosition))),0.,1.),2.6);gl_FragColor.rgb+=uEnnC*(_f*uEnnK*(.45+.55*clamp(normal.y*.5+.5,0.,1.)));}\n#include <tonemapping_fragment>');
  };
  m.customProgramCacheKey=()=>'|ennlis';
 }

 // Signed curvature in object space. Shared GLBs are analysed once, before cloning.
 const creases=new WeakSet();
 function relief(g){
  if(creases.has(g))return;
  const a=g.attributes,p=a.position,n=a.normal;
  if(!p||!n||p.count!==n.count)return;
  const count=p.count,idx=g.index&&g.index.array,N=idx?idx.length:count;
  const sum=new Float32Array(count),weight=new Uint16Array(count);
  function edge(i,j){
   const x=p.getX(i)-p.getX(j),y=p.getY(i)-p.getY(j),z=p.getZ(i)-p.getZ(j);
   const l=x*x+y*y+z*z;if(l<1e-14)return;
   const v=((n.getX(i)-n.getX(j))*x+(n.getY(i)-n.getY(j))*y+(n.getZ(i)-n.getZ(j))*z)/Math.sqrt(l);
   sum[i]+=v;sum[j]+=v;weight[i]++;weight[j]++;
  }
  for(let i=0;i+2<N;i+=3){
   const u=idx?idx[i]:i,v=idx?idx[i+1]:i+1,w=idx?idx[i+2]:i+2;
   edge(u,v);edge(v,w);edge(w,u);
  }
  const out=new Int8Array(count);
  for(let i=0;i<count;i++)out[i]=Math.round(127*Math.max(-1,Math.min(1,2.4*sum[i]/(weight[i]||1))));
  g.setAttribute('enemyEdge',new THREE.BufferAttribute(out,1,true));creases.add(g);
 }
 function finishEnemy(mesh,m){
  if(!m.isMeshStandardMaterial||m.transparent||!mesh.geometry.attributes.normal)return;
  const name=(m.name||'').toLowerCase();
  if(/eye|oeil|glow|flamme|aura|emiss|pupil|lueur/.test(name))return;
  relief(mesh.geometry);
  if(!mesh.geometry.attributes.enemyEdge||m.userData.enemyFinish)return;
  m.userData.enemyFinish=true;m.extensions=Object.assign({},m.extensions,{derivatives:true});
  const metal=/^arm$|^wp$|trim|plate|iron|metal|acier|gold|ferforge|lame|bronze|cuivre/.test(name)||(!m.metalnessMap&&m.metalness>.55);
  const fabric=/cloth|cape|robe|tissu|leather|cuir/.test(name);
  const fur=/fur|poil|plume|feather|pelage/.test(name);
  const stone=/rock|stone|pierre|basalte|obsidienne|carapace/.test(name);
  if(!m.roughnessMap){
   if(metal){m.roughness=Math.min(.46,Math.max(.24,m.roughness));m.metalness=Math.max(.54,m.metalness)}
   else if(fabric||fur)m.roughness=Math.max(.78,m.roughness);
  }
  const prev=m.onBeforeCompile,key=m.customProgramCacheKey();
  const detail=new THREE.Vector4(metal?1:0,fabric?1:0,fur?1:0,stone?1:0);
  m.onBeforeCompile=function(sh,r){
   prev.call(this,sh,r);
   sh.uniforms.uFoeSurface={value:detail};
   sh.vertexShader='attribute float enemyEdge; varying vec4 vFoe;\n'+sh.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvFoe=vec4(position,enemyEdge);');
   sh.fragmentShader='varying vec4 vFoe; uniform vec4 uFoeSurface;\n'+sh.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    float ridge=max(vFoe.w,0.), hollow=max(-vFoe.w,0.);
    vec3 grainP=vFoe.xyz*vec3(108.,151.,92.);
    vec3 cycles=sin(grainP+grainP.zxy*.47);
    float grain=cycles.x*cycles.y;
    float weave=mix(grain,cycles.z,uFoeSurface.z);
    float detailFade=1.-smoothstep(.85,3.1,length(fwidth(grainP)));
    float textureGain=dot(uFoeSurface,vec4(.046,.115,.14,.095))+.025;
    diffuseColor.rgb*=1.-.39*hollow+ridge*(.105+.14*uFoeSurface.x)+textureGain*weave*detailFade;
    diffuseColor.rgb+=vec3(.055,.058,.065)*ridge*ridge*uFoeSurface.x;
    roughnessFactor=clamp(roughnessFactor+.1*hollow-.13*ridge*(.4+uFoeSurface.x)+.055*grain*detailFade,.12,1.);
   `);
  };
  m.customProgramCacheKey=()=>key+'|foeFinish1';
 }
 function finishFallback(m){
  if(!m||!m.fig||m.titanGlb)return;
  const own=new Set(m.mats||[]);
  m.fig.traverse(o=>{if(o.isMesh&&own.has(o.material))finishEnemy(o,o.material)});
 }
 // Layered breastplates in the two original mesh coordinate systems. One draw per suit.
 function cuirass(root,id){
  if(id!=='gobelin'&&id!=='chevalier')return;
  const node=root.getObjectByName('th_-1');if(!node)return;
  const small=id==='gobelin',vertices=[],colors=[],faces=[];
  const edge=new THREE.Color(small?0xc48238:0xe9b459);
  const plate=new THREE.Color(small?0x573124:0x344964);
  const dark=new THREE.Color(small?0x251714:0x101827);
  function band(y,z,w,h,depth,sag,tint){
   const base=vertices.length/3,steps=16;
   for(let j=0;j<4;j++)for(let i=0;i<=steps;i++){
    const u=i/steps*2-1,t=[0,.12,.87,1][j],k=1-Math.abs(u);
    vertices.push(u*w*(1-.12*t),y-h*t-sag*k,z-depth*u*u+.13*depth*k+(j===1||j===2?.07:0)*depth);
    const col=j===3?dark:j===2?edge:tint;
    colors.push(col.r,col.g,col.b);
    if(i<steps&&j<3){const a=base+j*(steps+1)+i,b=a+steps+1;faces.push(a,b,a+1,a+1,b,b+1)}
   }
  }
  if(small){
   band(.727,.026,.139,.072,.059,.028,plate);
   band(.786,.031,.158,.077,.064,.034,plate);
   band(.848,.029,.157,.076,.070,.040,plate);
   band(.883,.009,.138,.04,.075,.032,edge);
   band(1.044,.006,.09,.028,.052,.026,dark);
  }else{
   for(let j=0;j<4;j++)band(2.36+j*.22,.54-.045*(j-2)**2,.72+.047*j,.28,.275,.19,plate);
   band(3.13,.485,.82,.115,.31,.21,edge);
   band(3.65,.43,.45,.17,.27,.11,dark);
   band(3.73,.40,.48,.09,.30,.10,edge);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(faces);geo.computeVertexNormals();
  const mat=new THREE.MeshStandardMaterial({name:small?'cuir':'plate',vertexColors:true,metalness:small?.21:.65,roughness:small?.56:.35,side:THREE.DoubleSide});
  const piece=new THREE.Mesh(geo,mat);piece.castShadow=piece.receiveShadow=true;node.add(piece);
 }
 // GLB v303 : tête vers +Z. Au-delà des jarrets, seule la queue
 // subsiste. Même champ de flexion pour les poils et les écailles.
 // Deux formes relatives partagées, ombres natives, aucune copie par image.
 function prepareQueue(sc,id){
  const wolf=id==='loup';
  if(!wolf&&id!=='crocodile')return;
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  // Three r128 réserve huit attributs pour le morphing en plus du maillage.
  if(E.T3.renderer?.capabilities?.maxAttributes<14)return;
  const start=wolf?.82:1.12,len=wolf?1.03:1.60,amp=wolf?.18:.245;
  sc.traverse(o=>{
   if(!o.isMesh||!(wolf?/^fur_wolf$/:/^(croc_scale|stone_crest)$/).test(o.material.name))return;
   const g=o.geometry,p=g.attributes.position,n=g.attributes.normal;
   if(!n||g.morphAttributes.position)return;
   const attr=()=>new THREE.BufferAttribute(new Float32Array(p.count*3),3);
   const base=attr(),tip=attr(),nb=attr(),nt=attr();
   for(let i=0;i<p.count;i++){
    const u=(-p.getZ(i)-start)/len;
    if(u<=0)continue;
    // Déplacement latéral et pente nuls à la racine. Y et Z restent fixes.
    base.setX(i,amp*2*u*u*(1-u));tip.setX(i,amp*u*u*u);
    // Normale transformée par l'inverse transposée du cisaillement.
    const k=amp*n.getX(i)/len;
    nb.setZ(i,k*(4*u-6*u*u));nt.setZ(i,k*3*u*u);
   }
   g.morphTargetsRelative=true;
   g.morphAttributes.position=[base,tip];g.morphAttributes.normal=[nb,nt];
   o.material.morphTargets=o.material.morphNormals=true;
   o.updateMorphTargets();
  });
 }
 function parseGLB(buf){
  const dv=new DataView(buf);
  if(dv.getUint32(0,true)!==0x46546C67)return null;
  let off=12,json=null,bin=null;
  while(off<buf.byteLength){
   const len=dv.getUint32(off,true),type=dv.getUint32(off+4,true);off+=8;
   if(type===0x4E4F534A)json=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,off,len)));
   else if(type===0x004E4942)bin=buf.slice(off,off+len);
   off+=len;
  }
  if(!json||!bin)return null;
  const NCOMP={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
  const CTOR={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
  const readAcc=idx=>{
   const a=json.accessors[idx],bv=json.bufferViews[a.bufferView];
   const n=NCOMP[a.type]||1,C=CTOR[a.componentType];
   const bo=(bv.byteOffset||0)+(a.byteOffset||0),bl=a.count*n*C.BYTES_PER_ELEMENT;
   return{arr:new C(bin.slice(bo,bo+bl)),n};
  };
  const texCache=[];
  const getTex=(ti,isSRGB)=>{
   if(ti===undefined||!json.textures||!json.textures[ti])return null;
   const key=ti+(isSRGB?'s':'l');
   if(texCache[key])return texCache[key];
   const td=json.textures[ti],im=json.images&&json.images[td.source];
   if(!im||im.bufferView===undefined)return null;
   const bv=json.bufferViews[im.bufferView];
   const bytes=new Uint8Array(bin,bv.byteOffset||0,bv.byteLength);
   const url=URL.createObjectURL(new Blob([bytes],{type:im.mimeType||'image/jpeg'}));
   const tx=new THREE.Texture();
   tx.flipY=false;tx.wrapS=tx.wrapT=THREE.RepeatWrapping;tx.anisotropy=ANISO();
   if(isSRGB)tx.encoding=THREE.sRGBEncoding;
   const img=new Image();
   img.onload=()=>{tx.image=img;tx.needsUpdate=true;URL.revokeObjectURL(url);};
   img.src=url;
   texCache[key]=tx;
   return tx;
  };
  const mats=(json.materials||[]).map(md=>{
   const p=md.pbrMetallicRoughness||{};
   const bc=p.baseColorFactor||[1,1,1,1];
   const ef=md.emissiveFactor||[0,0,0];
   const es=(md.extensions&&md.extensions.KHR_materials_emissive_strength&&md.extensions.KHR_materials_emissive_strength.emissiveStrength)||1;
   const map=p.baseColorTexture?getTex(p.baseColorTexture.index,true):null;
   const nrm=md.normalTexture?getTex(md.normalTexture.index,false):null;
   const rgh=p.metallicRoughnessTexture?getTex(p.metallicRoughnessTexture.index,false):null;
   const emMap=md.emissiveTexture?getTex(md.emissiveTexture.index,true):null;
   const col=map?new THREE.Color(bc[0],bc[1],bc[2]):new THREE.Color(bc[0],bc[1],bc[2]).convertSRGBToLinear();
   const em=emMap?new THREE.Color(ef[0]||1,ef[1]||1,ef[2]||1):new THREE.Color(ef[0],ef[1],ef[2]).convertSRGBToLinear();
   const hasEm=!!emMap||(ef[0]+ef[1]+ef[2])>0.001;
   const mat=new THREE.MeshStandardMaterial({
    name:md.name||'',color:col,map,normalMap:nrm,roughnessMap:rgh,metalnessMap:rgh,emissiveMap:emMap,
    roughness:p.roughnessFactor!==undefined?Math.max(0.12,p.roughnessFactor):0.68,
    metalness:p.metallicFactor!==undefined?p.metallicFactor:(rgh?1:0),
    emissive:em,
    emissiveIntensity:hasEm?Math.min(1.45,0.45+es*0.28):0,
    transparent:bc[3]<0.99||md.alphaMode==='BLEND',
    opacity:bc[3],
    side:md.doubleSided||md.alphaMode==='BLEND'?THREE.DoubleSide:THREE.FrontSide,
    envMapIntensity:1.15
   });
   if(!map&&Math.max(ef[0],ef[1],ef[2])*es<.25)mat.userData.vc=[bc[0],bc[1],bc[2]];
   mat.userData.rel=[nrm&&md.normalTexture.scale||1,rgh&&p.roughnessFactor===undefined?1:0];
   return mat;
  });
  const root=new THREE.Group();
  const buildNode=ni=>{
   const nd=json.nodes[ni],g=new THREE.Group();
   if(nd.name)g.name=nd.name;
   if(nd.translation)g.position.set(nd.translation[0],nd.translation[1],nd.translation[2]);
   if(nd.rotation)g.quaternion.set(nd.rotation[0],nd.rotation[1],nd.rotation[2],nd.rotation[3]);
   if(nd.scale)g.scale.set(nd.scale[0],nd.scale[1],nd.scale[2]);
   if(nd.mesh!==undefined){
    const mdef=json.meshes[nd.mesh];
    for(const pr of mdef.primitives){
     const geo=new THREE.BufferGeometry();
     const pos=readAcc(pr.attributes.POSITION);
     geo.setAttribute('position',new THREE.BufferAttribute(pos.arr,pos.n));
     if(pr.attributes.NORMAL!==undefined){
      const nor=readAcc(pr.attributes.NORMAL);
      geo.setAttribute('normal',new THREE.BufferAttribute(nor.arr,nor.n));
     }else geo.computeVertexNormals();
     if(pr.attributes.TEXCOORD_0!==undefined){
      const uv=readAcc(pr.attributes.TEXCOORD_0);
      geo.setAttribute('uv',new THREE.BufferAttribute(uv.arr,uv.n));
     }
     let hasVC=false;
     if(pr.attributes.COLOR_0!==undefined){
      const ca=json.accessors[pr.attributes.COLOR_0],colA=readAcc(pr.attributes.COLOR_0);
      const norm=ca.componentType===5121||ca.componentType===5123;
      geo.setAttribute('color',new THREE.BufferAttribute(colA.arr,colA.n,norm));
      hasVC=true;
     }
     if(pr.indices!==undefined){
      const idx=readAcc(pr.indices);
      geo.setIndex(new THREE.BufferAttribute(idx.arr,1));
     }
     const mat=pr.material!==undefined?mats[pr.material]:new THREE.MeshStandardMaterial({color:0xcccccc});
     if(hasVC&&!mat.vertexColors){mat.vertexColors=true;mat.needsUpdate=true;}
     const mesh=new THREE.Mesh(geo,mat);
     mesh.castShadow=mesh.receiveShadow=true;
     g.add(mesh);
    }
   }
   if(nd.children)for(const ci of nd.children)g.add(buildNode(ci));
   return g;
  };
  const scDef=(json.scenes&&json.scenes[json.scene||0])||{nodes:[]};
  for(const ni of (scDef.nodes||[]))root.add(buildNode(ni));
  return root;
 }

 /* ===== v296, seconde vague : BOSS DU DONJON ALLÉGÉS SUR ÉCRAN TACTILE =====
    LEGER : les boss qui ont un fichier « <nom>_tel.glb » à côté de l'original (quatre fois moins de triangles, images plus petites,
    même silhouette). Sur un écran tactile le jeu demande ce fichier ; s'il manque ou ne se lit pas, il reprend l'original sans
    rien dire. Sur ordinateur rien ne change : aucun fichier « _tel » n'est demandé.
    Valeur 1 = le fichier léger prend le numéro de chargement de l'original s'il en a un (« ?v=… ») ; un nombre plus grand = son
    propre numéro (à changer quand le fichier léger est republié seul : son adresse doit changer). */
 const LEGER={dj_abysmalis:1,dj_chronovex:1,dj_malefor:1,dj_mycora:1,dj_nyxaroth:1,dj_sylvanok:1,dj_thalassor:1,dj_vulkrag:1,dj_valkor:1,dj_glaciaris:1};
 const TACTILE=!!(window.matchMedia&&matchMedia('(pointer:coarse)').matches);
 const fichier=(key,url)=>{const q=url.indexOf('?'),nu=q<0?url:url.slice(0,q);return (TACTILE||(key==='dj_abysmalis'&&!!document.getElementById('ad-boot')))&&LEGER[key]&&nu==='models/ennemis_aaa/'+key+'.glb'?'models/ennemis_aaa/'+key+'_tel.glb'+(LEGER[key]>1?'?v='+LEGER[key]:q<0?'':url.slice(q)):url};

 function loadGLBUrl(key,url,cb){
  vu(key);
  if(GLB_CACHE[key]){cb(GLB_CACHE[key]);return;}
  if(window.BestiaireHumain&&BestiaireHumain.has(key)){
   let model;
   try{model=BestiaireHumain.create(key)}catch(e){console.error('Bestiaire',key,e)}
   if(model){GLB_CACHE[key]=model;cb(model);return}
  }
  if(!GLB_PROM[key]){
   const lire=url=>fetch(url)
    .then(r=>r.ok?r.arrayBuffer():null)
    .then(async buf=>{
     if(!buf)return null;
     let sc=null;
     try{
      const dv=new DataView(buf);
      if(dv.byteLength>20&&dv.getUint32(0,true)===0x46546C67){
       const jLen=dv.getUint32(12,true);
       const jStr=new TextDecoder().decode(new Uint8Array(buf,20,Math.min(jLen,buf.byteLength-20)));
       if(jStr.indexOf('KHR_draco_mesh_compression')>=0&&window.MoteurAAA&&MoteurAAA.parseDracoGLB){
        sc=await MoteurAAA.parseDracoGLB(buf);
       }
      }
     }catch(e){}
     if(!sc)sc=parseGLB(buf);
     if(sc){
      cuirass(sc,key);
      prepareQueue(sc,key);
      if(window.MoteurAAA&&MoteurAAA.enhanceModel)MoteurAAA.enhanceModel(sc,1.15);
      GLB_CACHE[key]=sc;
     }
     return sc;
    })
    .catch(()=>null);
   const leger=fichier(key,url);
   GLB_PROM[key]=leger!==url?lire(leger).then(sc=>sc||lire(url)):lire(url);
  }
  GLB_PROM[key].then(sc=>{if(sc)cb(sc);});
 }

 function detectMobGlb(L,c){
  const id=String((c&&c.id)||(L&&L.mobGlb)||'').toLowerCase();
  if(/^mob_[a-z0-9_]+$/.test(id))return id;
  return null;
 }

 function detectTitanId(L,c){
  const id=String((c&&c.id)||'').toLowerCase();
  if(/^ti_(gorgefonte|ondulame|sylvorne|aurelith|noctherax)$/.test(id))return id;
  if(!L)return null;
  if(L.golem&&L.c==='#2c1c16'&&L.c3==='#ff6a1a')return 'ti_gorgefonte';
  if(L.k==='serpent'&&L.c==='#0d3550'&&L.glow)return 'ti_ondulame';
  if(L.k==='beast'&&L.moss&&L.horn==='antler'&&L.c==='#3d4a2c')return 'ti_sylvorne';
  if(L.stars&&L.horn==='halo'&&L.wing==='crystal'&&L.c==='#f2e6c4')return 'ti_aurelith';
  if(L.ribs&&L.horn==='bat'&&L.c==='#120c1c')return 'ti_noctherax';
  return null;
 }

 /* v295 : ennemis presque noirs : leurs couleurs sombres remontent vers cette clarté, teinte gardée (les parties déjà claires et les yeux ne changent pas) */
 const ECLAIRCI={golem:.1,chasseur:.1,chauvesouris:.24,sorciere:.12};
 /* ===== v296 : NUMÉRO DE CHARGEMENT PAR MODÈLE D'ENNEMI =====
    VENN : pour republier un fichier models/ennemis_aaa/<nom>.glb, y mettre son nom avec le numéro de la version
    (même principe que VGLB de creatures.js pour les dragons). Un nom absent garde son adresse d'avant. */
 const VENN={crocodile:303,cobra:303,basilic:303,salamandre:303,loup:303,hyene:303,ours:303,sanglier:303,tigre:303,panthere:303,forban:297,harpon:297,corsaire_corail:297,minotaure_forge:297,necro:297,golem:297,orque:297,orquechef:297,manticore:297,griffon:297,troll:297};

 function buildTitanGLB(tid,L,team,mul=1,urlPrefix='models/titans_aaa/',tn=null){
  if(!E||!window.THREE)return null;
  const T3=E.T3,sph=E.sph,BM=E.BM,TEAMC=E.TEAMC,PI=Math.PI,G=()=>new THREE.Group();
  const gk=mul>=2&&GEANT[tid]||1,size=(L.size||1.25)*mul*gk;
  const outer=G(),inner=G(),fig=G(),body=G(),bi=G(),head=G(),ch=G(),jaw=G(),eyes=G();
  outer.add(inner);inner.add(fig);fig.add(body);body.add(bi);
  fig.scale.setScalar(size);
  const by=1.45;body.position.set(0,by,0);bi.position.set(0,-by,0);
  ch.position.set(0,1.6,0);bi.add(ch);
  const nk=[G(),G(),G()];bi.add(nk[0]);nk[0].add(nk[1]);nk[1].add(nk[2]);nk[2].add(head);head.add(eyes);head.add(jaw);
  const sn=new THREE.Object3D();sn.position.set(0,2.4,1.2);bi.add(sn);
  const tsg=[G()];bi.add(tsg[0]);
  const armL=G(),armR=G(),legL=G(),legR=G(),kn=[G(),G(),G(),G()];bi.add(armL,armR,legL,legR);
  const wingL=G(),wingR=G();wingL.h=G();wingL.add(wingL.h);wingR.h=G();wingR.add(wingR.h);bi.add(wingL,wingR);
  const mats=[];

  let grip=null;
  const queues=tid==='loup'||tid==='crocodile'?[]:null;
  function queueGlb(t){
   if(!queues.length)return;
   const wolf=tid==='loup',ph=this.ph;
   const speed=Math.min(1,(this.vm?.vh||0)*.32);
   const slow=Math.sin(t*(wolf?1.07:.61)+ph);
   const wave=t*(wolf?2.45:1.32)+ph+.65*slow;
   const force=.49+.24*slow+.26*speed;
   const a=force*Math.sin(wave),b=force*Math.sin(wave-(wolf?.61:.82));
   for(let i=0;i<queues.length;i++){queues[i][0]=a;queues[i][1]=b}
  }
  const mountScene=sc=>{
   const cl=sc.clone(true);if(TAILLE[tid]&&!sc.name.startsWith('portrait_'))cl.scale.multiplyScalar(TAILLE[tid]);
   cl.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=o.receiveShadow=true;
    if(queues&&o.morphTargetInfluences)queues.push(o.morphTargetInfluences);
    const ms=Array.isArray(o.material)?o.material:[o.material];
    const cloned=ms.map(m=>{
     const cm=m.clone();
     cm.userData=cm.userData||{};
     if(!/^ti_/.test(tid)){const q=cm.userData;if(q.vc&&cm.color){q.anc=cm.color.toArray();vraiCol(cm.color,q.vc,tid)}if(q.rel){if(cm.normalMap)cm.normalScale.set(q.rel[0],q.rel[0]);if(q.rel[1])cm.roughness=1}
     const e=ECLAT[tid+'@'+String(T3.envName||'').split(/[#:|\d]/)[0]]||ECLAT[tid];if(e&&cm.map&&cm.color){cm.color.r*=e[0];cm.color.g*=e[1];cm.color.b*=e[2]}
     lisere(cm,tid)}
    if(tn&&cm.color)cm.color.multiply(new THREE.Color(tn[0],tn[1],tn[2]));
     if(ECLAIRCI[tid]&&cm.color){const t=ECLAIRCI[tid],x=Math.max(cm.color.r,cm.color.g,cm.color.b,1e-4);if(x<t)cm.color.multiplyScalar(t*(.5+.5*Math.sqrt(x/t))/x);
      if(tid==='chauvesouris'&&cm.color.r>12*cm.color.g&&cm.color.r<.5)cm.color.multiplyScalar(.9/cm.color.r) /* ses ailes : même rouge, plus clair */}
     if(!/^(prisme|clairon)$/.test(tid))finishEnemy(o,cm);
     cm.userData.e=cm.emissive?cm.emissive.clone():new THREE.Color(0);
     mats.push(cm);
     return cm;
    });
    o.material=Array.isArray(o.material)?cloned:cloned[0];
   });
   if(cl.name.startsWith('portrait_')){
    const bones={armL,armR,legL,legR,head};
    for(const piece of cl.children.slice()){
     const socket=piece.userData.socket;
     if(!socket)continue;
     const joint=bones[socket.part];
     joint.position.fromArray(socket.pivot).multiplyScalar(cl.scale.x);
     piece.scale.copy(cl.scale);piece.position.copy(joint.position).negate();
     joint.add(piece);
    }
    if(!tid.startsWith('hist_cv_')){
     grip=new THREE.Object3D();grip.position.fromArray(cl.userData.grip).sub(armR.position);armR.add(grip);
     sn.position.fromArray(cl.userData.mouth).sub(head.position);head.add(sn);
    }
    nk[0].position.copy(head.position);head.position.set(0,0,0);   // charnière du cou à la base de la tête, pas au sol
   }
   bi.add(cl);
   if(urlPrefix==='models/titans_aaa/'&&window.TitansAAA3D){try{TitansAAA3D.dress(tid,bi,cl,mats);}catch(e){console.error('TitansAAA3D',tid,e);}}
   else if((urlPrefix==='models/prisme_aaa/'||urlPrefix==='models/lumiere_aaa/')&&window.DragonsAAA3D){try{const c=E&&E.R&&E.R.find(x=>x.id===tid);if(c){outer.userData._drgAaaDone=0;DragonsAAA3D.dress({outer,bi,ch,mats,titanGlb:1},c);}}catch(e){}}
  };

  loadGLBUrl(tid,urlPrefix+tid+'.glb'+(urlPrefix==='models/ennemis_aaa/'&&VENN[tid]?'?v='+VENN[tid]:''),mountScene);

  const blob=new THREE.Mesh(new THREE.CircleGeometry(1.35*size,20),new THREE.MeshBasicMaterial({toneMapped:false,map:T3.glowTex,color:'#000000',transparent:true,opacity:.58,depthWrite:false}));
  blob.rotation.x=-PI/2;blob.position.y=.03;outer.add(blob);
  const base=new THREE.Mesh(new THREE.RingGeometry(1.35*gk,1.46*gk,48),BM(TEAMC[team]||'#ff8844',.75));
  base.rotation.x=-PI/2;base.position.y=.04;outer.add(base);
  const bub=new THREE.Mesh(sph(2.1*size,18,14),BM('#8fd0ff',.18));bub.position.set(0,1.5*size,0);bub.visible=false;outer.add(bub);
  const halo=new THREE.Group();halo.position.y=3.4*size;outer.add(halo);halo.visible=false;
  for(let k=0;k<3;k++){
   const o=new THREE.Mesh(new THREE.OctahedronGeometry(.14),new THREE.MeshBasicMaterial({toneMapped:false,color:'#ffe14d'}));
   o.position.set(Math.cos(k*2.1)*.5,0,Math.sin(k*2.1)*.5);halo.add(o);
  }
  return{
   neck:nk[0],nsg:nk,tsg,outer,inner,fig,body,by,head,armL,armR,legL,legR,kn,
   eyes,jaw,sn,tail:tsg[0],wingL,wingR,wh:[wingL.h,wingR.h],ch,blob,mats,bub,halo,base,size,
   queueGlb:queues?queueGlb:null,handR:grip,fly:(L&&L.fly)||tid==='ti_aurelith'||tid==='ti_noctherax'?1:0,fk:1,tk:0,ly:0,ph:Math.random()*6,kind:tid,titanGlb:1
  };
 }

 function detectKind(L,c){
  const id=String((c&&c.id)||'').toLowerCase();
  const nm=String((c&&c.name)||'').toLowerCase();
  if(L.k==='human')return null; // déjà géré par ennemis_3d.js
  if(id==='ti_sylvorne'||nm.includes('cerf')||(L.k==='beast'&&L.horn==='antler'))return 'stag';
  if(id==='ti_ondulame'||id==='basilic'||id==='maree'||L.k==='serpent'||(L.nl&&L.nw))return 'serpent';
  if(id==='ours')return 'bear';
  if(id==='sanglier')return 'boar';
  if(id==='loup'||id==='hyene')return 'wolf';
  if(id==='tigre'||id==='manticore')return 'feline';
  if(id==='aigle'||id==='griffon')return 'raptor';
  if(id==='chauvesouris')return 'bat';
  if(id==='salamandre')return 'salamander';
  if(L.k==='beast')return 'wolf';
  return null; // Les vrais dragons gardent buildDragon / GLB Blender !
 }

 function build(L,team,mul=1,c=null){
  if(!E||!window.THREE)return null;
  if(c&&window.BestiaireHumain&&BestiaireHumain.has(c.id))return buildTitanGLB(c.id,L,team,mul,'models/ennemis_aaa/');
  const tid=detectTitanId(L,c);
  if(tid&&window.Creat&&Creat.actif&&Creat.dispo(tid)&&!(Creat.rate&&Creat.rate(tid)))return null;   /* Titans à squelette : creatures.js */
  if(tid)return buildTitanGLB(tid,L,team,mul,'models/titans_aaa/');
  const mid=detectMobGlb(L,c);
  if(mid&&beau(mid))return buildTitanGLB(ACTE3[mid],L,team,mul,'models/ennemis_aaa/');
  if(mid)return buildTitanGLB(mid,L,team,mul,'models/mobs_campagne/');
  const cid=String((c&&c.id)||'').toLowerCase();
  if(cid==='prisme')return buildTitanGLB('prisme',L,team,mul,'models/prisme_aaa/');
  if(/^(clairon)$/.test(cid))return buildTitanGLB(cid,L,team,mul,'models/lumiere_aaa/');
  if(/^ct_(carapax|vasemere|kraken)$/.test(cid))return buildTitanGLB(cid,L,team,mul,'models/cote_boss_aaa/');
  if(/^vc_(vulcanor|igniferra|cataclysme)$/.test(cid))return buildTitanGLB(cid,L,team,mul,'models/volcan_ch3/boss/');
  if(/^vc_(salamandre|golem_basalte|elem_soufre|forgeron_cendre|scarabee_magma|wyverne_scorie|molosse_obsidienne|gardien_creuset)$/.test(cid))return buildTitanGLB(cid,L,team,mul,'models/volcan_ch3/mobs/');
  if(cid==='dj_thalassor_tete')return buildTitanGLB('dj_thalassor_tete',L,team,mul*1.5,'models/ennemis_aaa/');
  if(cid==='dj_thalassor')loadGLBUrl('dj_thalassor_tete','models/ennemis_aaa/dj_thalassor_tete.glb',()=>{});
  if(/^(dj_(?!thalassor_tete)[a-z0-9_]+|hist_[a-z0-9_]+|boss_[a-z0-9_]+|orque|orquechef|gobelin|troll|yeti|ogre|paladin|necro|chevalier|squelette|golem|forban|harpon|sarn|crocodile|manticore|griffon|mammouth|chamane|berserker|sorciere|pretresse|assassin|givreux|moussu|sentinelle|corsaire_corail|meduse_abyssale|automate_horloge|chevalier_peste|samourai_braise|sphinx_sable|arachne_cristal|esprit_cerisier|minotaure_forge|valkyrie_glace|salamandre|cobra|basilic|sanglier|hyene|loup|ours|tigre|panthere|aigle|corbeau|chauvesouris|bandit|lancier|chasseur|mage)$/.test(cid))return buildTitanGLB(cid,L,team,mul,'models/ennemis_aaa/');
  const kind=detectKind(L,c);
  if(!kind)return null;

  const T3=E.T3,TG=E.TG,mergeGeo=E.mergeGeo,sph=E.sph,lumpy=E.lumpy,BM=E.BM,TEAMC=E.TEAMC;
  const V3=THREE.Vector3,PI=Math.PI,G=()=>new THREE.Group();
  const v=(x,y,z)=>new V3(x,y,z),UP=new V3(0,1,0);
  const id=String((c&&c.id)||'').toLowerCase();
  const mats=[];
  const size=(L.size||1)*mul;

  const M=(col,o)=>{
   const m=new THREE.MeshStandardMaterial(Object.assign({color:col,roughness:.76,metalness:.04,envMapIntensity:.8},o||{}));
   m.userData.e=m.emissive.clone();
   mats.push(m);
   return m;
  };
  const C1=M(L.c||'#4a5538',{roughness:.82});
  const C2=M(L.c2||'#8c9964',{roughness:.84,side:THREE.DoubleSide});
  const C3=M(L.c3||'#b7f36b',L.glow?{emissive:L.c3||'#b7f36b',emissiveIntensity:.9,roughness:.35}:{roughness:.55});
  const DARK=M('#18161d',{roughness:.65});
  const BONE=M('#e8dec6',{roughness:.45,metalness:.06});
  const WOOD=M('#4e3622',{roughness:.88});
  const LEAF=M('#3d8c3a',{roughness:.72,emissive:'#1d4a1a',emissiveIntensity:.35});
  const FIN=M(L.c2||'#7fe0ff',{roughness:.28,metalness:.12,side:THREE.DoubleSide,transparent:true,opacity:.86});

  const bk=new Map();
  const put=(par,mat,g)=>{
   const k=par.uuid+mat.uuid;
   let b=bk.get(k);
   if(!b)bk.set(k,b={par,mat,gs:[]});
   b.gs.push(g);
  };
  const obj=(g,m,par,p,sc,rx=0,ry=0,rz=0)=>put(par,m,TG(g,p.x,p.y,p.z,sc?sc[0]:1,sc?sc[1]:1,sc?sc[2]:1,rx,ry,rz));
  const box=(w,h,d,m,p,par,rx=0,ry=0,rz=0)=>obj(new THREE.BoxGeometry(w,h,d),m,par,p,null,rx,ry,rz);
  const cyl=(rT,rB,h,segs,m,p,par,sc,rx=0,ry=0,rz=0)=>obj(new THREE.CylinderGeometry(rT,rB,h,segs),m,par,p,sc,rx,ry,rz);
  const cone=(r,h,segs,m,p,par,sc,rx=0,ry=0,rz=0)=>obj(new THREE.ConeGeometry(r,h,segs),m,par,p,sc,rx,ry,rz);
  const ball=(r,m,p,par,sc)=>obj(new THREE.IcosahedronGeometry(r,2),m,par,p,sc);
  const rock=(r,m,p,par,sc)=>obj(lumpy(new THREE.IcosahedronGeometry(r,1),.22,2.3,r*9),m,par,p,sc);
  const seg=(a,b,r1,r2,m,par,segs=9)=>{
   const d=new V3().subVectors(b,a),len=Math.max(.02,d.length());
   const g=new THREE.CylinderGeometry(r2,r1,len,segs,1);
   g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP,d.normalize())));
   g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
   put(par,m,g);
  };
  const glow=(col,sc,p,par,op=.72)=>{
   const sp=new THREE.Sprite(new THREE.SpriteMaterial({toneMapped:false,map:T3.glowTex,color:col,blending:THREE.AdditiveBlending,transparent:true,opacity:op,depthWrite:false}));
   sp.scale.setScalar(sc);sp.position.copy(p);par.add(sp);
  };

  // Hiérarchie rig standard compatible avec idleAnim, roar, Titans, Vfx Nen et 107 cinématiques
  const outer=G(),inner=G(),fig=G(),body=G(),bi=G(),head=G(),ch=G(),jaw=G(),eyes=G();
  outer.add(inner);inner.add(fig);fig.add(body);body.add(bi);
  fig.scale.setScalar(size);
  const nk=[G(),G(),G()],tsg=[],kn=[];
  let by=1.35,armL=G(),armR=G(),legL=G(),legR=G(),wingL=G(),wingR=G(),sn=new THREE.Object3D();
  wingL.h=G();wingL.add(wingL.h);wingL.rotation.order='YXZ';bi.add(wingL);
  wingR.h=G();wingR.add(wingR.h);wingR.rotation.order='YXZ';bi.add(wingR);
  const eyeCol=L.eye||'#ffe466';
  const eyeM=new THREE.MeshBasicMaterial({toneMapped:false,color:eyeCol});

  // ============================================================================
  // 1. CERF-MONTAGNE (Sylvorne) — VRAI GRAND CERF MAJESTUEUX À BOIS DE CHÊNE !
  // ============================================================================
  if(kind==='stag'){
   by=1.55;
   body.position.set(0,by,0);bi.position.set(0,-by,0);
   ch.position.set(0,by+.12,.55);bi.add(ch);

   // Corps élancé de cervidé (poitrail haut, ventre rentré, croupe arrondie)
   ball(.48,C1,v(0,by+.08,.48),bi,[.92,1.02,1.15]);    // poitrail
   cyl(.42,.38,1.15,10,C1,v(0,by+.04,-.06),bi,[.88,1,1],PI/2,0,0); // tronc svelte
   ball(.42,C1,v(0,by+.08,-.64),bi,[.90,.96,1.05]);    // croupe
   ball(.34,C2,v(0,by-.18,.05),bi,[.80,.62,1.45]);     // ventre clair
   // Crinière de mousse & mini-forêt de chêne sur le dos de Sylvorne !
   rock(.42,LEAF,v(0,by+.52,.32),bi,[1.15,.65,1.2]);
   rock(.36,LEAF,v(0,by+.48,-.28),bi,[1.05,.58,1.1]);
   if(L.moss){
    // 2 petits arbres/buissons poussant sur la crête dorsale
    cyl(.06,.09,.48,6,WOOD,v(-.12,by+.68,.15),bi,null,0,0,.14);
    rock(.26,LEAF,v(-.15,by+.96,.15),bi,[1.1,.85,1.1]);
    cyl(.05,.08,.40,6,WOOD,v(.14,by+.62,-.22),bi,null,0,0,-.12);
    rock(.22,C3,v(.16,by+.86,-.22),bi,[1.05,.8,1.05]);
   }

   // Cou long, droit et fier (incliné vers le haut, typique d'un cerf)
   nk[0].position.set(0,by+.36,.78);bi.add(nk[0]);
   nk[1].position.set(0,.42,.18);nk[0].add(nk[1]);
   nk[2].position.set(0,.38,.12);nk[1].add(nk[2]);
   seg(v(0,-.08,-.05),v(0,.46,.20),.28,.20,C1,nk[0],10);
   seg(v(0,-.04,0),v(0,.42,.14),.20,.15,C1,nk[1],9);
   // Touffe de poils sous la gorge
   cone(.22,.48,7,C2,v(0,.12,.22),nk[0],[.7,1,.8],PI+.35,0,0);

   // Tête fine de cerf (museau allongé fin, grandes oreilles en feuille, nez noir)
   head.position.set(0,.12,.06);nk[2].add(head);
   ball(.22,C1,v(0,.04,.02),head,[.82,.88,1.18]);       // crâne fin
   cyl(.11,.16,.38,8,C1,v(0,-.04,.30),head,[.88,1,.85],PI/2+.12,0,0); // museau de cerf
   ball(.09,DARK,v(0,-.07,.50),head,[1,.75,.8]);        // truffe noire
   head.add(jaw);
   sn.position.set(0,-.05,.56);head.add(sn);
   // Grandes oreilles de cerf
   [-1,1].forEach(s=>cone(.09,.36,6,C2,v(s*.22,.16,-.06),head,[.45,1,.8],-.25,0,s*-.95));

   // BOIS DE CHÊNE COLOSSAUX (14 ramures sculptées + feuillage lumineux !)
   [-1,1].forEach(s=>{
    const p0=v(s*.10,.20,-.02),p1=v(s*.36,.62,-.10),p2=v(s*.72,1.12,-.18),p3=v(s*.98,1.62,-.08);
    seg(p0,p1,.065,.052,WOOD,head,7);
    seg(p1,p2,.052,.042,WOOD,head,7);
    seg(p2,p3,.042,.022,WOOD,head,6);
    // Andouillers frontaux & couronnes de ramures
    seg(p1,v(s*.32,.84,.28),.04,.016,WOOD,head,6);
    seg(p2,v(s*.58,1.48,.16),.036,.014,WOOD,head,6);
    seg(p2,v(s*.98,1.36,-.34),.034,.014,WOOD,head,6);
    seg(p3,v(s*1.22,1.88,.08),.024,.010,WOOD,head,5);
    seg(p3,v(s*.82,1.94,-.14),.024,.010,WOOD,head,5);
    // Feuillage & lueur de sève dans les bois !
    rock(.22,LEAF,v(s*.76,1.42,-.06),head,[1.2,.85,1.1]);
    rock(.16,C3,v(s*1.04,1.76,-.02),head,[1.0,.9,1.0]);
    glow(L.c3||'#b7f36b',.65,v(s*.92,1.55,0),head,.55);
   });

   eyes.position.set(0,.06,.16);head.add(eyes);
   [-1,1].forEach(s=>{
    const em=new THREE.Mesh(sph(.038,8,6),eyeM);
    em.position.set(s*.15,0,0);eyes.add(em);
    glow(eyeCol,.26,v(s*.15,0,.02),eyes,.7);
   });

   // 4 longues pattes fines de cerf avec genoux articulés & sabots fendus noirs
   const mkStagLeg=(sx,sz)=>{
    const g=G(),k=G();
    g.position.set(sx*.34,by-.06,sz);
    seg(v(0,0,0),v(0,-.72,sz>0?-.06:-.14),.13,.085,C1,g,8);
    k.position.set(0,-.72,sz>0?-.06:-.14);g.add(k);g.k=k;kn.push(k);
    seg(v(0,0,0),v(0,-.72,sz>0?.04:.08),.08,.055,C1,k,8);
    cyl(.068,.082,.14,7,DARK,v(0,-.74,sz>0?.06:.10),k); // sabot noir
    fig.add(g);return g;
   };
   armL=mkStagLeg(-1,.56);armR=mkStagLeg(1,.56);
   legL=mkStagLeg(-1,-.62);legR=mkStagLeg(1,-.62);

   // Petite queue touffue blanche de cerf
   const t0=G();t0.position.set(0,by+.08,-1.02);bi.add(t0);tsg.push(t0);
   cone(.14,.32,7,C2,v(0,-.08,-.12),t0,null,-PI*.75,0,0);

  // ============================================================================
  // 2. SERPENT GÉANT / LÉVIATHAN / BASILIC (Ondulame) — VRAI SERPENT ENROULÉ !
  // ============================================================================
  }else if(kind==='serpent'){
   by=1.25;
   body.position.set(0,by,0);bi.position.set(0,-by,0);
   ch.position.set(0,by+.6,.35);bi.add(ch);

   // Anneaux massifs enroulés en S sur le sol (base de serpent colossal !)
   const coilPts=[
    v(-.85,.28,-.85),v(-.10,.30,-1.15),v(.88,.32,-.78),v(1.05,.36,.08),
    v(.45,.42,.78),v(-.55,.46,.62),v(-.82,.52,-.08),v(-.22,.62,-.38),
    v(.22,.88,-.12),v(.14,1.32,.18),v(.0,1.78,.36)
   ];
   for(let i=0;i<coilPts.length-1;i++){
    const t=i/(coilPts.length-1);
    const r1=.22+.24*Math.sin(t*PI*.85+.25),r2=.22+.24*Math.sin((t+.1)*PI*.85+.25);
    seg(coilPts[i],coilPts[i+1],r1,r2,C1,bi,10);
    // Écailles ventrales claires + nageoire dorsale
    ball(r1*.82,C2,coilPts[i].clone().add(v(0,-.06,.05)),bi,[.95,.7,1.0]);
    if(i>=3){
     cone(.06,.34+t*.18,4,FIN,coilPts[i].clone().add(v(0,r1+.12,-.08)),bi,[.35,1,1.3],-.35,0,0);
    }
   }

   // Cou dressé façon Cobra géant / Serpent des mers + collerette nageoire déployée !
   nk[0].position.set(0,1.78,.36);bi.add(nk[0]);
   nk[1].position.set(0,.46,.14);nk[0].add(nk[1]);
   nk[2].position.set(0,.42,.16);nk[1].add(nk[2]);
   seg(v(0,-.04,0),v(0,.48,.16),.30,.24,C1,nk[0],10);
   seg(v(0,-.04,0),v(0,.44,.18),.24,.19,C1,nk[1],10);
   // Large collerette de cobra / nageoires abyssales latérales !
   [-1,1].forEach(s=>{
    cone(.42,.88,5,FIN,v(s*.36,.24,.02),nk[1],[.28,1,.95],.15,s*.35,s*-.42);
    cone(.22,.56,5,C3,v(s*.46,.32,-.04),nk[1],[.2,1,.8],.2,s*.3,s*-.62);
   });

   // Tête triangulaire de vipère/serpent marin + mâchoire articulée + 2 grands crochets !
   head.position.set(0,.12,.14);nk[2].add(head);
   cone(.32,.68,6,C1,v(0,.04,.22),head,[1.08,.62,1.15],PI/2,0,0);
   ball(.24,C1,v(0,.06,-.04),head,[1.15,.68,1.0]);
   [-1,1].forEach(s=>{
    cone(.06,.48,5,FIN,v(s*.24,.12,-.16),head,[.4,1,1.1],-.6,0,s*-.55); // nageoires céphaliques
    cone(.032,.22,5,BONE,v(s*.11,-.10,.44),head,null,PI-.12,0,0);        // crochets venimeux !
   });
   jaw.position.set(0,-.08,.04);head.add(jaw);
   cone(.24,.56,6,C2,v(0,-.02,.20),jaw,[1.0,.42,1.0],PI/2,0,0);
   sn.position.set(0,-.02,.62);head.add(sn);

   eyes.position.set(0,.10,.20);head.add(eyes);
   [-1,1].forEach(s=>{
    const em=new THREE.Mesh(sph(.055,8,6),eyeM);
    em.position.set(s*.16,0,0);eyes.add(em);
    glow(eyeCol,.36,v(s*.16,0,.04),eyes,.82);
   });

   // Queue fouet longue en bout de spirale
   for(let k=0;k<3;k++){
    const tg=G();tg.position.set(k?0:-.85,k?0:.28,k?-.52:-.85);
    (k?tsg[k-1]:bi).add(tg);tsg.push(tg);
    seg(v(0,0,0),v(0,.04,-.52),.18-k*.05,.13-k*.04,C1,tg,8);
    if(k===2)cone(.20,.58,5,FIN,v(0,.06,-.74),tg,[.25,1,1.2],-PI/2,0,0);
   }
   // Groupes factices pour compatibilité rig sans jambes ni ailes
   bi.add(armL,armR,legL,legR);

  // ============================================================================
  // 3. QUADRUPÈDES FÉROCES (Ours, Loup/Hyène, Tigre/Manticore, Sanglier, Salamandre)
  // ============================================================================
  }else if(kind==='bear'||kind==='wolf'||kind==='feline'||kind==='boar'||kind==='salamander'){
   const isBear=kind==='bear',isBoar=kind==='boar',isWolf=kind==='wolf',isSal=kind==='salamander';
   by=isSal?.52:isBoar?.78:isBear?1.15:.96;
   body.position.set(0,by,0);bi.position.set(0,-by,0);
   ch.position.set(0,by+.08,.45);bi.add(ch);

   const bw=isBear?1.35:isBoar?1.25:isSal?.88:.95;
   const bl=isSal?1.45:isBear?1.15:isBoar?.92:1.12;
   ball(.48*bw,C1,v(0,by+.10,.40*bl),bi,[1.02,isBear?1.12:.95,1.08]); // épaules puissantes
   cyl(.42*bw,.36*bw,1.05*bl,10,C1,v(0,by+.04,-.06),bi,[.95,1,.95],PI/2,0,0);
   ball(.40*bw,C1,v(0,by+.04,-.56*bl),bi,[.96,.95,1.05]);
   ball(.34*bw,C2,v(0,by-.16,.02),bi,[.82,.62,1.35]); // ventre

   if(isBoar){
    // Crête de soies hérissées sur le dos du sanglier
    for(let i=0;i<5;i++)cone(.07,.28,5,DARK,v(0,by+.48,.35-i*.22),bi,[.4,1,1.3],-.25,0,0);
   }else if(isWolf){
    // Collerette de fourrure épaisse autour du cou
    rock(.46,C2,v(0,by+.14,.62),bi,[1.05,.95,.75]);
   }

   nk[0].position.set(0,by+.22,.68*bl);bi.add(nk[0]);
   nk[1].position.set(0,.16,.18);nk[0].add(nk[1]);
   nk[2].position.set(0,.12,.14);nk[1].add(nk[2]);
   seg(v(0,-.04,-.06),v(0,.22,.24),.28*bw,.22*bw,C1,nk[0],9);

   head.position.set(0,.06,.12);nk[2].add(head);
   ball(.28*(isBear?1.15:1),C1,v(0,.04,0),head,[1.05,.94,1.06]);
   // Museau spécifique : groin plat + défenses (sanglier), museau long (loup), museau large (ours/félin)
   if(isBoar){
    cyl(.13,.18,.34,8,C1,v(0,-.04,.28),head,[1,.88,1],PI/2,0,0);
    cyl(.14,.14,.05,8,C2,v(0,-.04,.46),head,null,PI/2,0,0); // groin
    [-1,1].forEach(s=>cone(.055,.38,6,BONE,v(s*.18,.04,.38),head,null,.45,0,s*-.55)); // grandes défenses d'ivoire !
   }else if(isWolf){
    cone(.16,.44,7,C1,v(0,-.04,.32),head,[.88,.72,1],PI/2,0,0);
    ball(.06,DARK,v(0,-.04,.52),head);
   }else{
    box(.24,.18,.26,C2,v(0,-.05,.24),head);
    ball(.07,DARK,v(0,-.02,.38),head,[1,.7,.8]);
   }
   // Oreilles
   if(!isSal)[-1,1].forEach(s=>{
    if(isBear)ball(.095,C1,v(s*.22,.24,-.04),head,[1,1,.6]);
    else cone(.085,.24,5,C1,v(s*.18,.26,-.04),head,[.65,1,.7],.1,0,s*-.35);
   });
   head.add(jaw);sn.position.set(0,-.04,.48);head.add(sn);
   eyes.position.set(0,.08,.22);head.add(eyes);
   [-1,1].forEach(s=>{
    const em=new THREE.Mesh(sph(.038,8,6),eyeM);em.position.set(s*.12,0,0);eyes.add(em);
    glow(eyeCol,.24,v(s*.12,0,.02),eyes,.65);
   });

   // 4 pattes quadrupèdes musclées
   const mkQLeg=(sx,sz)=>{
    const g=G(),k=G();
    g.position.set(sx*.36*bw,by-.06,sz*bl);
    const l1=by*.52,l2=by*.46,r=isBear?.18:isBoar?.13:.12;
    seg(v(0,0,0),v(0,-l1,-.05),r,r*.82,C1,g,8);
    k.position.set(0,-l1,-.05);g.add(k);g.k=k;kn.push(k);
    seg(v(0,0,0),v(0,-l2,.06),r*.82,r*.72,C1,k,8);
    box(r*1.8,.11,r*2.4,DARK,v(0,-l2-.02,.10),k);
    fig.add(g);return g;
   };
   armL=mkQLeg(-1,.48);armR=mkQLeg(1,.48);
   legL=mkQLeg(-1,-.54);legR=mkQLeg(1,-.54);

   // Queue (courte pour ours/sanglier, longue touffue pour loup, fouet/dard scorpion pour manticore)
   const nT=isBear||isBoar?1:3;
   for(let k=0;k<nT;k++){
    const tg=G();tg.position.set(0,k?0:by+.06,k?-.42:-.88*bl);
    (k?tsg[k-1]:bi).add(tg);tsg.push(tg);
    seg(v(0,0,0),v(0,id==='manticore'?.26:-.06,-.42),isWolf?.13:.09,isWolf?.09:.06,isWolf?C2:C1,tg,7);
    if(id==='manticore'&&k===2)cone(.10,.34,6,C3,v(0,.34,-.44),tg,null,.6,0,0);
   }

  // ============================================================================
  // 4. RAPACES & CHAUVE-SOURIS (Aigle, Griffon, Chauve-souris)
  // ============================================================================
  }else{
   const isBat=kind==='bat',isGrif=id==='griffon';
   by=isBat?1.15:1.08;
   body.position.set(0,by,0);bi.position.set(0,-by,0);
   ch.position.set(0,by+.1,.35);bi.add(ch);

   ball(isBat?.34:.44,C1,v(0,by+.05,.18),bi,[.92,1.02,isGrif?1.35:1.12]);
   ball(isBat?.26:.36,C2,v(0,by-.10,.26),bi,[.88,.85,1.0]);
   nk[0].position.set(0,by+.28,.45);bi.add(nk[0]);
   nk[1].position.set(0,.22,.10);nk[0].add(nk[1]);
   nk[2].position.set(0,.16,.08);nk[1].add(nk[2]);
   seg(v(0,-.04,0),v(0,.24,.10),.20,.16,C2,nk[0],8);

   head.position.set(0,.08,.08);nk[2].add(head);
   ball(isBat?.20:.23,C2,v(0,.04,0),head,[.95,.92,1.05]);
   if(isBat){
    // Grandes oreilles radar de chauve-souris + museau retroussé
    [-1,1].forEach(s=>cone(.11,.42,5,C1,v(s*.16,.28,-.02),head,[.65,1,.45],.15,0,s*-.28));
    cone(.07,.16,5,DARK,v(0,0,.22),head,null,PI/2-.2,0,0);
   }else{
    // Bec crochu doré de rapace / griffon + crête de plumes
    cone(.11,.36,6,BONE,v(0,-.02,.28),head,[.82,.92,1],PI/2+.28,0,0);
    [-1,1].forEach(s=>cone(.06,.26,5,C1,v(s*.14,.22,-.12),head,null,-.65,0,s*-.3));
   }
   head.add(jaw);sn.position.set(0,-.02,.46);head.add(sn);
   eyes.position.set(0,.06,.18);head.add(eyes);
   [-1,1].forEach(s=>{
    const em=new THREE.Mesh(sph(.036,8,6),eyeM);em.position.set(s*.11,0,0);eyes.add(em);
    glow(eyeCol,.24,v(s*.11,0,.02),eyes,.7);
   });

   // Grandes ailes déployées (plumes pour aigle/griffon, membrane dentelée pour chauve-souris)
   [-1,1].forEach(s=>{
    const wg=s<0?wingL:wingR;
    wg.position.set(s*.36,by+.22,.22);
    seg(v(0,0,0),v(s*1.05,.42,-.12),.08,.05,C1,wg,7);
    box(1.15,.04,.65,isBat?DARK:C1,v(s*.62,.22,-.28),wg,.18,0,s*.28);
    box(1.05,.035,.55,isBat?C2:C2,v(s*1.42,.38,-.34),wg.h,.12,0,s*.08);
   });

   // Serres / pattes
   const mkTalon=(sx,sz)=>{
    const g=G(),k=G();g.position.set(sx*.24,by-.18,sz);
    seg(v(0,0,0),v(0,-by*.46,0),.08,.055,C1,g,7);
    k.position.set(0,-by*.46,0);g.add(k);g.k=k;kn.push(k);
    seg(v(0,0,0),v(0,-by*.40,.06),.055,.04,BONE,k,6);
    fig.add(g);return g;
   };
   legL=mkTalon(-1,isGrif?-.45:-.08);legR=mkTalon(1,isGrif?-.45:-.08);
   if(isGrif){armL=mkTalon(-1,.38);armR=mkTalon(1,.38)}else bi.add(armL,armR);

   const t0=G();t0.position.set(0,by-.05,-.58);bi.add(t0);tsg.push(t0);
   cone(.24,.56,5,C1,v(0,-.04,-.28),t0,[1.2,.25,1],-PI/2,0,0);
  }

  bk.forEach(b=>{
   const o=new THREE.Mesh(b.gs.length>1?mergeGeo(b.gs):b.gs[0],b.mat);
   o.castShadow=o.receiveShadow=true;
   b.par.add(o);
  });

  const blob=new THREE.Mesh(new THREE.CircleGeometry(1.15*size,20),new THREE.MeshBasicMaterial({toneMapped:false,map:T3.glowTex,color:'#000000',transparent:true,opacity:.55,depthWrite:false}));
  blob.rotation.x=-PI/2;blob.position.y=.03;outer.add(blob);
  const base=new THREE.Mesh(new THREE.RingGeometry(1.15,1.25,48),BM(TEAMC[team],.7));
  base.rotation.x=-PI/2;base.position.y=.04;outer.add(base);
  const bub=new THREE.Mesh(sph(1.85*size,18,14),BM('#8fd0ff',.18));
  bub.position.set(0,1.35*size,0);bub.visible=false;outer.add(bub);
  const halo=new THREE.Group();halo.position.y=3.1*size;outer.add(halo);halo.visible=false;
  for(let k=0;k<3;k++){
   const o=new THREE.Mesh(new THREE.OctahedronGeometry(.13),new THREE.MeshBasicMaterial({toneMapped:false,color:'#ffe14d'}));
   o.position.set(Math.cos(k*2.1)*.45,0,Math.sin(k*2.1)*.45);halo.add(o);
  }

  while(kn.length<4)kn.push(G());
  return{
   neck:nk[0],nsg:nk,tsg,outer,inner,fig,body,by,head,armL,armR,legL,legR,kn,
   eyes,jaw,sn,tail:tsg[0],wingL,wingR,wh:[wingL.h,wingR.h],ch,blob,mats,bub,halo,base,size,
   fly:kind==='bat'||kind==='raptor'?1:0,fk:1,tk:0,ly:0,ph:Math.random()*6,kind
  };
 }

 window.Boss3D={
  finishFallback,
  init(ctx){E=ctx},
  build,
  beaux,
  menage,
  fichier,
  detectKind,
  detectTitanId
 };
})();
