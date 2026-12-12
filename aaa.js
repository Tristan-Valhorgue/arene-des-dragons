/* Arène des Dragons — objets « AAA » faits dans Blender (fichier à part, comme decors.js).
   Fichiers : models/aaa/<objet>.glb (copiés de graphisme/blender/decors_aaa/), un seul objet par fichier :
   un maillage, UNE matière avec couleur, relief (normal map), ORM (rouge = occlusion, vert = rugosité, bleu = métal) et lueur.
   Lecteur GLB maison (pas de GLTFLoader, rien à télécharger d'extérieur). Tout écart (Draco, byteStride…) = objet ignoré, sans erreur.

   Ce que ce fichier donne au jeu (accroches dans index.html, voir essais/patch_aaa.py) :
     AAA.coffre(type, CH[type], T3) -> {g, lid, glow} comme mkChest(), ou null tant que le modèle n'est pas chargé
        (mkChest garde alors le coffre dessiné en code : jamais d'attente ni d'écran blanc). Le couvercle est détaché du corps
        à la lecture (triangles au-dessus de la jointure), charnière à l'arrière. 5 types : bois = aspect d'origine, argent / or /
        légendaire = teintes ; magique = ferrures qui luisent, teinte qui change doucement, étincelles.
     AAA.deco(E, nom, spots, rmin, R, W, H, {det, anim}) : pose les objets du monde (arbres de la forêt, murs / piliers /
        statues des ruines…) en UN seul maillage par objet, sur l'anneau autour de l'arène. Objet pas encore chargé :
        on le charge, et on le pose dès qu'il arrive SI le décor n'a pas été reconstruit entre-temps.
   Téléphone : textures réduites, pas de relief ni d'ORM pour les décors (le coffre garde un relief 512).
   Si ce fichier ou un modèle manque, le jeu garde exactement son aspect d'avant. */
(()=>{
 if(!window.THREE)return;
 const DIR='models/aaa/';
 const PETIT=(window.matchMedia&&matchMedia('(pointer:coarse)').matches)||Math.min(screen.width,screen.height)<700;
 /* objets connus (nom du fichier sans .glb). ton = teinte multipliée à la couleur (la lumière du jeu est plus forte que celle de Blender) */
 const OBJ={
  coffre:{},
  arbre:{ton:'#d6d2c6'},
  mur:{ton:'#b8b8cc',lueur:.5},
  pilier:{ton:'#c0c0d0',lueur:.5},
  statue:{ton:'#cfcbc6',lueur:.4},
  brasero:{ton:'#d0c8c0',lueur:.5},
  porte:{ton:'#c0bcb8',lueur:.4},
  /* nouveaux, avec textures */
  arbre_mort:{ton:'#d8d0c8',lueur:.9},
  souche:{ton:'#d0d0c8',lueur:.9},
  cristal:{ton:'#d8d0e0',lueur:1},
  epave:{ton:'#d0c8bc'},
  palmier:{ton:'#d6d6c8'},
  sapin:{ton:'#d8dce0'},
  roche:{ton:'#cfc8c4',lueur:1},
  /* sans texture (matières en couleur unie : table COL), caverne et plage */
  caisse:{s:1},tonneau:{s:1},torche:{s:1},trone:{s:1},wagon:{s:1},stalagmite:{s:1},
  ancre:{s:1},ponton:{s:1},recif:{s:1},tonneau_p:{s:1},
  arche_mine:{s:1},forge:{s:1},butin:{s:1},grappe:{s:1},pont_bois:{s:1},totem_crane:{s:1},horizon_grotte:{s:1},pilier_geant:{s:1},barque:{s:1},campement:{s:1},coffre_pirate:{s:1}
 };
 /* couleurs des matières des objets sans texture (le fichier n'en a pas : tout y est blanc) ; c = couleur, v = variation par sommet */
 const COL={Bois_Caisse:'#8a5630',Fer_Forge:'#4a4a54',Or_Butin:'#e0b030',Chene_Tonneau:'#80502c',Cerclage_Fer:'#4c4c56',
  Poutre_Mine:'#7c5030',Fer_Support:'#505058',Flamme_Torche:'#ff7a2a',Ferraille_Roi:'#52525c',Braise_Forge:'#ff5a14',Couronne_Or:'#e6b432',
  Acier_Wagon:'#5a5a64',Traverse_Bois:'#7c5434',Minerai_Or:'#ffc060',Roche_Caverne:'#6a6470',Cristal_Mine:'#40ff80',
  Rocher_Cote:'#9a9488',Ancre_Rouille:'#7a4430',Etoile_Mer:'#e8703c',Bois_Ponton:'#8a6844',Cordage_Marin:'#c8aa70',Laiton_Lanterne:'#d4a840',
  Lueur_Lanterne:'#ffb040',Roche_Sable:'#d6c49c',Corail_Rose:'#f0789a',Corail_Turquoise:'#30d0c0',Perle_Nacre:'#f0ecf4',
  Bois_Flotte:'#9a7c58',Fer_Rouille:'#744630',Cordage:'#c8aa70',
  BoisMine:'#7c5030',FerForge:'#4a4a54',LanterneFeu:'#ff9a30',BasalteNoir:'#3a3840',LaveCascade:'#ff5a14',PierreNoire:'#3c3a44',AcierEnclume:'#5a5a64',BillotChene:'#80502c',BraisesForge:'#ff5a14',
  BastionPierre:'#5a5560',PointeFer:'#55555e',BraseroTour:'#ff7a20',TunnelRoche:'#5c5660',PoutreTunnel:'#7c5030',FondTunnel:'#0e0c12',MagmaGouffre:'#ff5a14',PontPierre:'#6a6470',
  BasalteSocle:'#4a4650',CristalEmeraude:'#30e070',CristalCyan:'#40d8ff',StrateAvant:'#5a5460',StrateFond:'#3e3a48',FailleLointaine:'#ff6a20',SchisteSombre:'#403c48',CristalVert:'#30e070',
  BasalteParoi:'#4e4a52',FilonOr:'#e0b030',MousseGrotte:'#4a7a3a',FalaiseMur:'#5c5660',BoisPasserelle:'#7c5434',LanterneGarde:'#ffb040',PilierBasalte:'#4a4650',Echafaudage:'#7c5030',
  BraseroPilier:'#ff7a20',PlanchePont:'#8a6844',CordeEpaisse:'#c8aa70',AncrageRoche:'#6a6470',BoisCoffre:'#8a5630',OrBrillant:'#ffc040',GemmeEmeraude:'#30e070',FerCoffre:'#4a4a54',
  BoisTotem:'#7c5030',OsCornes:'#e8e0c8',BouclierFer:'#5a5a64',CristalTotem:'#40d8ff',VouteRoche:'#4a4650',PointeHumide:'#5a5a66',
  RocheCotiere:'#9a9488',HerbeMarine:'#4f8a3a',CoquillageRose:'#f0a0b8',BoisFlotte:'#9a7c58',CoquePeinte:'#3a6a9a',CordageMarin:'#c8aa70',BoisCamp:'#8a6844',VoileLin:'#e8dcc0',
  GaletsPlage:'#aaa59a',FeuDeCamp:'#ff7a2a',BoisPirate:'#7a4a28',LaitonOxyde:'#8a9a5a',PiecesOr:'#ffc040',RubisGeant:'#e02040',SableDore:'#e2c890',OyatsPlage:'#a8b060',
  RocheTropicale:'#8a7a6a',EauCascade:'#bfe8f4',MousseCascade:'#4f8a3a',CalcaireOcre:'#d4b080',PlateauHerbe:'#5a9a3a',CoqueGalion:'#6a4428',VoileBlanche:'#f4f0e4',OrProue:'#e0b030',
  SoleilCouchant:'#ffd890',NuageRose:'#f0c0c8',SableIle:'#e2c890',JungleIle:'#3f8a3a',PitonRoche:'#6a5a50',EcumeIle:'#f4f8fa',SableIlot:'#e2c890',TroncPalmier:'#7a6248',PalmeVerte:'#4f8a3a',
  MerLagonContinue:'#2aa8b8',CalcairePlage:'#e8e0cc',BronzePatine:'#5a9a8a',FanalPhare:'#ffd070',RocherMarin:'#6a6a70',AnneauEcume:'#f4f8fa',VagueLagon:'#3ab8c8',RouleauEcume:'#f4f8fa',
  BoisTiki:'#7a4a28',NacreCoquillage:'#f0ecf4',FlammeTiki:'#ff7a2a'};
 /* décors par monde : o = objet ; n = nombre ; r = [début, fin] de l'anneau ('+x' = rmin+x) ; s = échelle ; d = enfoncement ;
    tel = part gardée sur téléphone ; face = tourné vers le centre (écart permis) ; tilt = inclinaison au hasard */
 const RULES={
  foret:[{o:'arbre',n:6,r:['+2.5','+14'],s:[.9,1.25],d:.3,tel:.6},
         {o:'statue',n:2,r:['+0.5',24],s:[.85,1.05],d:.1,face:.5,tel:.5},
         {o:'souche',n:4,r:['+1','+11'],s:[1.5,2.1],d:.1,tel:.6}],
  nuit:[{o:'mur',n:4,r:['+1.5',34],s:[.9,1.2],d:.15,face:.35,tel:.6},
        {o:'pilier',n:4,r:['-0.5',32],s:[.85,1.1],d:.12,tilt:.04,tel:.6},
        {o:'arbre_mort',n:3,r:['+2','+14'],s:[.9,1.25],d:.2,tel:.6},{o:'cristal',n:3,r:['+1.5','+13'],s:[.9,1.3],d:.1,tel:.5}],
  cieux:[{o:'statue',n:2,r:['-1.2','+3'],s:[.9,1.1],d:.1,face:.5,tel:.5},{o:'cristal',n:2,r:['+0','+4'],s:[.9,1.2],d:.1,tel:.5}],
  volcan:[{o:'brasero',n:4,r:['-1.4','-0.4'],s:[.9,1.1],d:.05,tel:.5},
          {o:'roche',n:3,r:['+1.5','+16'],s:[.9,1.3],d:.2,tel:.5},{o:'arbre_mort',n:2,r:['+3','+14'],s:[.9,1.2],d:.2,tel:.5}],
  glacier:[{o:'sapin',n:6,r:['+2.5','+14'],s:[.9,1.3],d:.3,tel:.6},{o:'cristal',n:3,r:['+1.5','+14'],s:[.9,1.3],d:.1,tel:.5}],
  plage:[{o:'palmier',n:3,r:['+3','+14'],s:[.9,1.2],d:.2,tel:.6},{o:'epave',n:1,r:['+6','+13'],s:[.9,1.2],d:.15,face:1.2,tel:1},
         {o:'ancre',n:3,r:['+1.5','+12'],s:[1.5,2],d:.1,tel:.6},{o:'ponton',n:3,r:['+2','+13'],s:[1.4,1.8],d:.1,tel:.6},
         {o:'recif',n:4,r:['+0.5','+12'],s:[1.6,2.2],d:.1,tel:.5},{o:'tonneau_p',n:3,r:['+1','+13'],s:[1.4,1.9],d:.08,tel:.6},
         {o:'barque',n:1,r:['+4','+12'],s:[1.6,1.9],d:.1,face:1,tel:1},
         {o:'campement',n:1,r:['+3','+12'],s:[1.5,1.8],d:.05,tel:1},{o:'coffre_pirate',n:1,r:['+2','+11'],s:[1.6,1.9],d:.05,tel:1}]
         /* arche_roc et tiki retirés le 12/12 (aplats qui juraient : anneau gris pâle, poteau brun ; arche en double dans la salle de Carapax) */
 };
 /* pièces fixes lointaines : [objet, x, y (null = relief), z, échelle, part gardée sur téléphone] ; aucune pour l'instant
    (les blocs lointains de la plage cachaient le panorama peint, plus beau : retirés le 12/12) */
 const FIX={};
 const ob={};   /* nom -> {ok, g:{p,n,u,i,r}, im:{c,n,o,l}, em, t:textures} */
 const attente={}; /* nom -> [rappels] */
 const reduit=(im,max)=>{const g=Math.max(im.width,im.height);if(g<=max)return im;
  const c=document.createElement('canvas');c.width=Math.round(im.width*max/g);c.height=Math.round(im.height*max/g);
  c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c};
 /* ---- lecture du GLB ---- */
 function charge(nom,cb){
  const e=ob[nom];
  if(e&&e.ok){if(cb)cb(e);return}
  if(e){if(cb&&e.q)e.q.push(cb);return}
  if(!OBJ[nom]||!window.fetch||!window.TextDecoder)return;
  const E=ob[nom]={q:cb?[cb]:[]},fin=ok=>{const q=E.q;E.q=null;if(ok){E.ok=1;q.forEach(f=>{try{f(E)}catch(x){}})}else delete ob[nom]};
  fetch(DIR+nom+'.glb').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(ab=>{
   const dv=new DataView(ab);if(dv.getUint32(0,true)!==0x46546C67||dv.getUint32(4,true)!==2)throw 0;
   let o=12,J=null,B=-1;
   while(o+8<=ab.byteLength){const n=dv.getUint32(o,true),t=dv.getUint32(o+4,true);if(t===0x4E4F534A)J=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,o+8,n)));else if(t===0x004E4942)B=o+8;o+=8+n}
   if(!J||B<0||!J.nodes||!J.meshes||!J.accessors||!J.bufferViews||!J.materials)throw 0;
   const TY={5126:Float32Array,5123:Uint16Array,5125:Uint32Array},NB={SCALAR:1,VEC2:2,VEC3:3};
   const acc=(i,type)=>{const a=J.accessors[i],v=a&&J.bufferViews[a.bufferView],T=a&&TY[a.componentType];
    if(!v||!T||a.type!==type||v.byteStride||a.sparse)throw 0;const d=B+(v.byteOffset||0)+(a.byteOffset||0),len=a.count*NB[type]*T.BYTES_PER_ELEMENT;
    if(d+len>ab.byteLength)throw 0;return new T(ab.slice(d,d+len))};
   const nd=J.nodes[0],prs=J.meshes[nd.mesh].primitives;
   if(OBJ[nom].s){   /* objet sans texture : une surface par matière */
    if(!prs.length||prs.length>6)throw 0;let r=0;
    E.s=prs.map(pr=>{if(pr.indices==null)throw 0;const A=pr.attributes,P=acc(A.POSITION,'VEC3'),g={p:P,n:acc(A.NORMAL,'VEC3'),u:A.TEXCOORD_0!=null?acc(A.TEXCOORD_0,'VEC2'):new Float32Array(P.length/3*2),i:acc(pr.indices,'SCALAR')};
     if(g.n.length!==P.length||g.u.length*3!==P.length*2)throw 0;for(let i=0;i<g.i.length;i++)if(g.i[i]*3>=P.length)throw 0;
     for(let i=0;i<P.length;i+=3)r=Math.max(r,Math.hypot(P[i],P[i+2]));
     const mt=J.materials[pr.material]||{},pb=mt.pbrMetallicRoughness||{},x=mt.extensions&&mt.extensions.KHR_materials_emissive_strength,ef=mt.emissiveFactor,
      c=COL[mt.name]||'#808080';
     g.m={c,m:pb.metallicFactor||0,r:pb.roughnessFactor==null?.8:pb.roughnessFactor,e:ef&&(ef[0]+ef[1]+ef[2])>0?1:0,ec:ef?new THREE.Color(ef[0],ef[1],ef[2]):null,ei:x&&x.emissiveStrength?x.emissiveStrength*.45:.6};
     g.vc=!g.m.e;return g});
    E.g=E.s[0];E.g.r=r;E.r=r;E.mt=[];return fin(1)}
   const pr=prs[0];if(pr.indices==null||!J.images)throw 0;
   const A=pr.attributes,P=acc(A.POSITION,'VEC3');
   let r=0;for(let i=0;i<P.length;i+=3)r=Math.max(r,Math.hypot(P[i],P[i+2]));
   const g={p:P,n:acc(A.NORMAL,'VEC3'),u:acc(A.TEXCOORD_0,'VEC2'),i:acc(pr.indices,'SCALAR'),r};
   if(g.n.length!==P.length||g.u.length*3!==P.length*2)throw 0;for(let i=0;i<g.i.length;i++)if(g.i[i]*3>=P.length)throw 0;
   E.g=g;
   const mt=J.materials[0],pbr=mt.pbrMetallicRoughness||{},src=t=>t&&J.textures&&J.textures[t.index]?J.textures[t.index].source:null;
   const x=mt.extensions&&mt.extensions.KHR_materials_emissive_strength;E.em=x&&x.emissiveStrength||1;
   /* images retrouvées par la matière (jamais par leur rang) ; téléphone : décors = couleur + lueur seulement */
   const leger=PETIT&&nom!=='coffre',want={c:src(pbr.baseColorTexture),l:src(mt.emissiveTexture)};
   if(!leger){want.n=src(mt.normalTexture);want.o=src(pbr.metallicRoughnessTexture)}
   if(want.c==null)throw 0;
   E.im={};const ks=Object.keys(want).filter(k=>want[k]!=null);let att=ks.length;
   if(!att)throw 0;
   const max={c:PETIT?(nom==='coffre'?1024:512):2048,n:PETIT?512:2048,o:PETIT?512:1024,l:512};
   ks.forEach(k=>{const gi=J.images[want[k]],v=gi&&J.bufferViews[gi.bufferView];if(!v)throw 0;
    const u=URL.createObjectURL(new Blob([new Uint8Array(ab,B+(v.byteOffset||0),v.byteLength)],{type:gi.mimeType})),im=new Image();
    im.onload=()=>{E.im[k]=reduit(im,max[k]);URL.revokeObjectURL(u);if(!--att){if(nom==='coffre')coupe(E);fin(1)}};
    im.onerror=()=>{URL.revokeObjectURL(u);fin(0)};im.src=u});
  }).catch(()=>fin(0));
 }
 /* ---- matière ---- */
 const tex=(E,k)=>{if(!E.im[k])return null;E.t=E.t||{};if(!E.t[k]){const t=new THREE.Texture(E.im[k]);t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;
   t.encoding=(k==='c'||k==='l')?THREE.sRGBEncoding:THREE.LinearEncoding;t.anisotropy=PETIT?2:4;t.needsUpdate=true;E.t[k]=t}return E.t[k]};
 function matiere(E,nom,o){
  o=o||{};const K=OBJ[nom]||{},c=tex(E,'c'),n=tex(E,'n'),orm=tex(E,'o'),l=tex(E,'l');
  const m=new THREE.MeshStandardMaterial({color:K.ton||'#ffffff',map:c,normalMap:n,roughnessMap:orm,metalnessMap:orm,
   roughness:orm?1:.85,metalness:orm?1:0,emissive:l?0xffffff:0,emissiveMap:l,emissiveIntensity:l?(K.lueur||o.lueur||0)*(o.fort||1):0,
   envMapIntensity:.55,side:THREE.DoubleSide});
  if(n)m.normalScale.set(1,AAA.ny);
  return m;
 }
 /* ---- coffre : coupe en deux (corps / couvercle) à la jointure ---- */
 function coupe(E){
  const g=E.g,p=g.p,I=g.i,N=I.length/3;let ymax=-1e9,zmin=1e9,ymin=1e9;
  for(let i=1;i<p.length;i+=3){ymax=Math.max(ymax,p[i]);ymin=Math.min(ymin,p[i])}
  for(let i=2;i<p.length;i+=3)zmin=Math.min(zmin,p[i]);
  /* hauteur qui coupe le moins de triangles, entre 55 et 65 % */
  let best=1e9,cut=ymax*.6;
  for(let q=.5;q<=.7001;q+=.005){const c=ymin+(ymax-ymin)*q;let k=0;
   for(let t=0;t<N;t++){const a=p[I[t*3]*3+1],b=p[I[t*3+1]*3+1],d=p[I[t*3+2]*3+1],mn=Math.min(a,b,d),mx=Math.max(a,b,d);if(mn<c&&mx>c)k++}
   const sc=k+Math.abs(q-.6)*20;if(sc<best){best=sc;cut=c}}
  const make=(up,dx,dy,dz)=>{const map=new Map(),P=[],Nn=[],U=[],Ix=[];
   for(let t=0;t<N;t++){const a=I[t*3],b=I[t*3+1],c=I[t*3+2],cy=(p[a*3+1]+p[b*3+1]+p[c*3+1])/3;if((cy>=cut)!==up)continue;
    [a,b,c].forEach(v=>{let j=map.get(v);if(j==null){j=P.length/3;map.set(v,j);P.push(p[v*3]+dx,p[v*3+1]+dy,p[v*3+2]+dz);Nn.push(g.n[v*3],g.n[v*3+1],g.n[v*3+2]);U.push(g.u[v*2],g.u[v*2+1])}Ix.push(j)})}
   const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.Float32BufferAttribute(P,3));bg.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));
   bg.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));bg.setIndex(Ix);bg.computeBoundingSphere();return bg};
  const hz=zmin+.03;E.cut=cut;E.hz=hz;E.top=ymax;
  E.corps=make(false,0,0,0);E.couv=make(true,0,0,0);
  /* emprise du corps à la jointure, pour le fond sombre (qu'on ne voie pas à travers une fois ouvert) */
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<p.length;i+=3)if(p[i+1]<cut&&p[i+1]>cut-.12){x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);z0=Math.min(z0,p[i+2]);z1=Math.max(z1,p[i+2])}
  E.box=[x0,x1,z0,z1];
 }
 /* teintes des 5 types. Le fichier n'a pas de masque de métal (couleur uniformément brune, rugosité / métal quasi constants) :
    les ferrures sont repérées par leur POSITION sur le coffre, dans le shader (bandes à |x|≈0,6 et au centre, jointure, socle,
    coins des côtés). wood / met = couleurs sRGB du bois et des ferrures ; rough, metal = matière des ferrures ;
    em = lueur des ferrures [r,g,b,force] ; pulse = la lueur pulse ; mg = coffre magique (teinte qui glisse, étincelles, lumière). */
 const C3=h=>new THREE.Color(h).convertSRGBToLinear();
 const TYPES={
  bois:{},
  argent:{wood:'#34465e',met:'#e8eef6',rough:.22,metal:1,em:[.55,.7,1,.10]},
  or:{wood:'#5e140c',met:'#ffc22e',rough:.24,metal:1,em:[1,.65,.1,.18]},
  legende:{wood:'#210a4a',met:'#c98aff',rough:.28,metal:1,em:[.62,.3,1,.75],pulse:1},
  magique:{wood:'#0a1450',met:'#22f2e2',rough:.3,metal:.85,em:[.2,1,.95,1.6],pulse:1,mg:1}
 };
 function shader(m,U){
  m.customProgramCacheKey=()=>'aaa-coffre2';
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
   s.vertexShader='varying vec3 vP;varying vec3 vN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vN=normal;');
   s.fragmentShader='uniform vec3 uWood;uniform vec3 uMet;uniform vec4 uEm;uniform vec3 uIn;uniform vec3 uInE;uniform vec2 uMat;uniform float uCut;uniform float uTint;uniform float uPul;\nvarying vec3 vP;varying vec3 vN;float mkM;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    mkM=0.;
    if(uTint>.5){
     float ax=abs(vP.x),an=abs(vN.x);
     float fb=smoothstep(.35,.7,abs(vN.z)+max(vN.y,0.)*.9);
     float st=max(smoothstep(.075,.045,abs(ax-.6)),smoothstep(.135,.105,ax));
     float sd=smoothstep(.62,.38,abs(vP.z-.02))*0.;
     float sdm=smoothstep(.30,.34,abs(vP.z-.02))*smoothstep(.35,.7,an);
     float hz=max(smoothstep(.12,.09,vP.y),smoothstep(.04,.02,abs(vP.y-uCut)));
     mkM=clamp(max(max(st*fb,sdm),hz),0.,1.);
     float lu=dot(diffuseColor.rgb,vec3(.3,.59,.11));float dt=clamp(lu/.016,.35,2.2);
     vec3 wd=uWood*dt*1.8,mt=uMet*pow(clamp(dt,.55,1.5),.5);
     diffuseColor.rgb=mix(wd,mt,mkM);
     if(!gl_FrontFacing){diffuseColor.rgb=uIn;mkM=0.;}
    }`)
   .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
    if(uTint>.5){metalnessFactor=mix(metalnessFactor,uMat.y,mkM);roughnessFactor=mix(roughnessFactor,uMat.x,mkM);}`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    if(uTint>.5){totalEmissiveRadiance+=uEm.rgb*uEm.a*mkM*uPul;if(!gl_FrontFacing)totalEmissiveRadiance+=uInE*uPul;}`);
  };
 }
 function coffre(type,k,T3){
  const E=ob.coffre;if(!E||!E.ok||!E.corps){charge('coffre');return null}
  const ty=TYPES[type]||TYPES.bois,S=1.9/1.44,tint=ty.met?1:0,mg=!!ty.mg;
  const g=new THREE.Group(),m=new THREE.Group();m.scale.setScalar(S);g.add(m);
  const mat=matiere(E,'coffre',{lueur:1.4,fort:1});
  const em=ty.em||[0,0,0,0],ce=new THREE.Color(em[0],em[1],em[2]);
  const U={uWood:{value:C3(ty.wood||'#000')},uMet:{value:C3(ty.met||'#fff')},uEm:{value:new THREE.Vector4(ce.r,ce.g,ce.b,em[3])},
   uIn:{value:C3(mg?'#06101e':'#0c0603')},uInE:{value:new THREE.Color(ce.r,ce.g,ce.b).multiplyScalar(mg?.5:(ty.pulse?.3:.1))},
   uMat:{value:new THREE.Vector2(ty.rough||.5,ty.metal||0)},uCut:{value:E.cut},uTint:{value:tint},uPul:{value:1}};
  shader(mat,U);
  const body=new THREE.Mesh(E.corps,mat);body.castShadow=true;m.add(body);
  const lid=new THREE.Group();lid.position.set(0,E.cut,E.hz);m.add(lid);
  const cap=new THREE.Mesh(E.couv,mat);cap.position.set(0,-E.cut,-E.hz);cap.castShadow=true;lid.add(cap);
  /* fond sombre à la jointure : on ne voit pas à travers le coffre ouvert */
  const [x0,x1,z0,z1]=E.box,fond=new THREE.Mesh(new THREE.PlaneGeometry((x1-x0)*.93,(z1-z0)*.9),new THREE.MeshStandardMaterial({color:mg?'#06101e':'#120a05',roughness:1,metalness:0,emissive:new THREE.Color(mg?'#18c8d8':k.c),emissiveIntensity:mg?.55:.3,side:THREE.DoubleSide}));
  fond.rotation.x=-Math.PI/2;fond.position.set((x0+x1)/2,E.cut-.14,(z0+z1)/2);m.add(fond);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({toneMapped:false,map:T3.glowTex,color:k.c,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}));
  glow.position.set(0,E.cut*S+.05,0);glow.scale.setScalar(.01);g.add(glow);
  const hsl=new THREE.Color(),c1=new THREE.Color('#22f2e2'),c2=new THREE.Color('#a45cff'),cc=new THREE.Color();
  let halo=null,pl=null,pts=null;
  if(mg){
   /* halo au sol + lumière colorée qui monte à l'ouverture + étincelles */
   halo=new THREE.Sprite(new THREE.SpriteMaterial({toneMapped:false,map:T3.glowTex,color:'#22f2e2',blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,opacity:.8}));
   halo.position.set(0,.12,0);halo.scale.set(5,5,1);g.add(halo);
   pl=new THREE.PointLight('#22f2e2',1.2,9);pl.position.set(0,1.6,.4);g.add(pl);
   const n=44,pa=new Float32Array(n*3),ph=new Float32Array(n);for(let i=0;i<n;i++)ph[i]=Math.random()*6.28;
   const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pa,3));
   pts=new THREE.Points(pg,new THREE.PointsMaterial({color:'#9ff',size:.42,map:T3.glowTex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));
   pts.frustumCulled=false;g.add(pts);
   pts.onBeforeRender=()=>{const t=performance.now()/1000;for(let i=0;i<n;i++){const a=ph[i]+t*(.6+(i%4)*.18),r=1.0+.5*Math.sin(t*.9+i),y=((t*.55+i*.23)%2.2);pa[i*3]=Math.cos(a)*r;pa[i*3+1]=.1+y;pa[i*3+2]=Math.sin(a)*r*.8}
    pg.attributes.position.needsUpdate=true;pts.material.color.copy(cc)}}
  /* à chaque image où le coffre est dessiné : pulsation, teinte qui glisse (magique), force de l'ouverture */
  body.onBeforeRender=()=>{const t=performance.now()/1000,p=Math.max(0,Math.min(1,-lid.rotation.x/1.95));
   U.uPul.value=ty.pulse?(.7+.3*Math.sin(t*2.6))*(1+p*(mg?.7:.5)):1+p*.5;
   if(mg){cc.copy(c1).lerp(c2,.5+.5*Math.sin(t*.55));U.uMet.value.copy(cc).convertSRGBToLinear();U.uEm.value.set(cc.r,cc.g,cc.b,1.6);U.uInE.value.set(cc.r*.5,cc.g*.5,cc.b*.5);
    halo.material.color.copy(cc);halo.material.opacity=.55+.25*Math.sin(t*2)+p*.12;halo.scale.set(5+p*3,5+p*3,1);
    pl.color.copy(cc);pl.intensity=1.2+p*2.5+.3*Math.sin(t*3);glow.material.color.copy(cc);fond.material.emissive.copy(cc)}};
  return{g,lid,glow};
 }
/* ---- décors : un seul maillage par objet ---- */
 const M4=new THREE.Matrix4(),EU=new THREE.Euler();
 function fusion(L){
  let nv=0,ni=0;L.forEach(([g])=>{nv+=g.p.length/3;ni+=g.i.length});
  const P=new Float32Array(nv*3),Nn=new Float32Array(nv*3),U=new Float32Array(nv*2),I=new(nv>65535?Uint32Array:Uint16Array)(ni),VC=L.length&&L[0][0].vc?new Float32Array(nv*3):null;let vo=0,io=0;
  L.forEach(([g,x,y,z,s,ry,tx,tz])=>{const e=M4.makeRotationFromEuler(EU.set(tx,ry,tz,'YXZ')).elements,p=g.p,n=g.n,m=p.length/3;
   for(let i=0;i<m;i++){const a=i*3,b=(vo+i)*3,px=p[a],py=p[a+1],pz=p[a+2],nx=n[a],ny=n[a+1],nz=n[a+2];
    P[b]=x+(e[0]*px+e[4]*py+e[8]*pz)*s;P[b+1]=y+(e[1]*px+e[5]*py+e[9]*pz)*s;P[b+2]=z+(e[2]*px+e[6]*py+e[10]*pz)*s;
    Nn[b]=e[0]*nx+e[4]*ny+e[8]*nz;Nn[b+1]=e[1]*nx+e[5]*ny+e[9]*nz;Nn[b+2]=e[2]*nx+e[6]*ny+e[10]*nz;
    if(VC){const v=.8+.3*(.5+.5*Math.sin(px*9+py*4.3)*Math.sin(pz*8.1+py*6.7)),w=v*(.92+.08*Math.sin(x*3.1+z*2.3));VC[b]=VC[b+1]=VC[b+2]=w}}
   U.set(g.u,vo*2);for(let k=0;k<g.i.length;k++)I[io+k]=g.i[k]+vo;io+=g.i.length;vo+=m});
  const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(P,3));bg.setAttribute('normal',new THREE.BufferAttribute(Nn,3));
  bg.setAttribute('uv',new THREE.BufferAttribute(U,2));if(VC)bg.setAttribute('color',new THREE.BufferAttribute(VC,3));bg.setIndex(new THREE.BufferAttribute(I,1));bg.computeBoundingSphere();return bg;
 }
 /* matière d'une surface d'un objet sans texture (gardée, partagée entre les scènes) */
 const matS=(e,k)=>{const g=e.s[k],m=g.m;return e.mt[k]||(e.mt[k]=new THREE.MeshStandardMaterial({color:m.c,metalness:m.m,roughness:m.r,
   emissive:m.e?m.ec:0,emissiveIntensity:m.e?m.ei:0,vertexColors:!m.e,envMapIntensity:.55,side:THREE.DoubleSide}))};
 /* ajoute les copies L = [[x,y,z,s,ry,tx,tz]…] de l'objet e (avec ou sans texture) au groupe E ; une surface = un maillage */
 function ajoute(E,nom,e,L){
  if(e.s)e.s.forEach((g,k)=>{const o=new THREE.Mesh(fusion(L.map(a=>[g,...a])),matS(e,k));o.castShadow=!g.m.e;o.userData.aaa=L.length;E.add(o)});
  else{const o=new THREE.Mesh(fusion(L.map(a=>[e.g,...a])),matiere(e,nom));o.castShadow=true;o.userData.aaa=L.length;E.add(o)}
 }
 let jeton=0;
 function deco(E,nom,spots,rmin,R,W,H,opt){
  const RL=RULES[nom];if(!RL)return 0;
  const k=++jeton;E.userData.aaa=k;
  const det=opt&&opt.det>0?opt.det:1,ra=v=>typeof v==='string'?rmin+parseFloat(v):v;
  RL.forEach(g=>{
   const pose=()=>{
    if(E.userData.aaa!==k)return;   /* décor reconstruit entre-temps : on n'ajoute rien à l'ancien */
    const e=ob[g.o];if(!e||!e.ok)return;
    const tel=PETIT?g.tel||1:1,n=Math.max(1,Math.round(g.n*tel)),sc=g.s||[1,1],L=[];
    let r0=ra(g.r[0]),r1=ra(g.r[1]);if(W){r0=Math.max(r0,rmin);r1=Math.max(r1,r0+2)}
    spots(n,r0,r1,(x,h,z)=>{const s=R(sc[0],sc[1]),q=Math.min(e.g.r,1.6)*s*.75,y=Math.min(h,H(x+q,z),H(x-q,z),H(x,z+q),H(x,z-q))-(g.d||0)*s,
      ry=g.face!=null?Math.atan2(-x,-z)+R(-g.face,g.face):R(0,6.283),tl=g.tilt?R(-g.tilt,g.tilt):0;L.push([x,y,z,s,ry,tl,tl])});
    if(!L.length)return;
    ajoute(E,g.o,e,L);
   };
   charge(g.o,pose);
  });
  (FIX[nom]||[]).forEach(f=>charge(f[0],e=>{
   if(E.userData.aaa!==k||!e||!e.ok)return;
   if(PETIT&&f[5]<1&&hsh(f[1]*3.1+f[3]*1.7)>f[5])return;
   const y=f[2]==null?H(f[1],f[3]):f[2];ajoute(E,f[0],e,[[f[1],y,f[3],f[4],Math.atan2(-f[1],-f[3]),0,0]])}));
  return 1;
 }
 /* préchargement : le coffre 3 s après l'ouverture (tous appareils, 500 Ko), puis sur ordinateur les objets des décors, un par un */
 const libre=f=>(window.requestIdleCallback||(g=>setTimeout(g,50)))(f,{timeout:4000});
 function suite(l){if(l.length)libre(()=>charge(l[0],()=>setTimeout(()=>suite(l.slice(1)),300)))}
 addEventListener('load',()=>setTimeout(()=>suite(PETIT?['coffre']:['coffre','arbre','mur','pilier','statue','brasero','caisse','tonneau','torche','wagon','stalagmite','trone','ancre','ponton','recif','tonneau_p']),3000));
 /* ---- la Caverne des gobelins (tunnel des rencontres et salle de combat), appelé par caverne.js ----
    AAA.grotte(racine, {mode:'tunnel', NP, cote, dirP, NR, roi, q, T3}) : le long du chemin, entre les rencontres
    AAA.grotte(racine, {mode:'salle', ID, boss, q, T3})                  : autour de l'arène (jamais dans la zone des combats)
    Objets pas encore chargés : posés dès qu'ils arrivent, SEULEMENT si la scène n'a pas été reconstruite entre-temps. */
 const hsh=k=>{const v=Math.sin(k*12.9898+7.13)*43758.5453;return v-Math.floor(v)};
 function grotte(root,o){
  if(!root||!o)return 0;
  const k=++jeton;root.userData.aaa=k;const lots={},temoin=new THREE.Group();root.add(temoin);
  const add=(n,x,y,z,s,ry,keep)=>{if(PETIT&&keep!=null&&hsh(x*3.1+z*1.7)>keep)return;(lots[n]=lots[n]||[]).push([x,y,z,s,ry,0,0])};
  if(o.mode==='tunnel'){
   const NP=o.NP,cote=o.cote,dirP=o.dirP,NR=o.NR,at=(t,w,f)=>{const c=NP(t),s=cote(t),d=dirP(t);return{x:c.x+s.x*w+d.x*f,z:c.z+s.z*w+d.z*f,s,d}};
   for(let i=-1;i<NR;i++){
    const sg=i%2?1:-1;
    {const p=at(i+.6,sg*5.4,0),ry=Math.atan2(p.d.x,p.d.z);if(i%3!==1)add('wagon',p.x,-.02,p.z,1.15,ry,.8)}
    {const p=at(i+.5,-sg*5.5,0),dx=p.s.x*sg,dz=p.s.z*sg;add('torche',p.x,-.02,p.z,1.2,Math.atan2(-dz,dx),.8)}
    for(const [t,w,s] of[[i+.3,sg*7.1,1.4],[i+.85,-sg*7,1.7],[i+.7,sg*7.4,1.1]]){const p=at(t,w,0);add('stalagmite',p.x,-.05,p.z,s,hsh(i*7+t)*6.28,.7)}
    {const p=at(i+.42,-sg*6.6,0),q2=at(i+.42,-sg*6.1,1.1);if(i%2)add('caisse',p.x,-.02,p.z,1,hsh(i+3)*6.28,.8);else add('tonneau',q2.x,-.02,q2.z,1,hsh(i+9)*6.28,.5)}
   }
   for(let i=0;i<NR;i++){
    const sg=i%2?1:-1,m=i%3;
    if(m===0){const p=at(i+.3,0,0);add('arche_mine',p.x,0,p.z,3,Math.atan2(p.d.x,p.d.z),.8);
     const f=at(i+.2,sg*5.3,0);add('forge',f.x,-.02,f.z,1.5,Math.atan2(-f.s.x*sg,-f.s.z*sg),.7)}
    if(m===1){const b=at(i+.3,-sg*5.6,0);add('butin',b.x,-.02,b.z,1.5,Math.atan2(b.s.x*sg,b.s.z*sg),.8);const g=at(i+.75,sg*6,0);add('grappe',g.x,-.02,g.z,1.7,hsh(i)*6.28,.7)}
    if(m===2){const t=at(i+.35,-sg*5.4,0);add('totem_crane',t.x,-.02,t.z,1.6,Math.atan2(t.s.x*sg,t.s.z*sg),.8);const bu=at(i+.8,sg*5.6,0);add('butin',bu.x,-.02,bu.z,1.3,hsh(i+5)*6.28,.6)}
    /* parois ('paroi_roche', 'paroi_cristal') et cascade de lave retirées du tunnel le 12/12 : posées derrière la paroi du tube, elles en dépassaient (cristaux, filons et plaques qui flottent) */
   }
   if(o.roi!=null){const p=at(o.roi,0,.6),d=p.d;add('trone',p.x,1,p.z,1,Math.atan2(-d.x,-d.z))}
  }else if(o.mode==='salle'){
   /* en dehors du disque (rayon 13,35), côté caméra (z > 0) laissé libre */
   [[-11.5,-15.5,1,.4],[15.5,-11,1.05,2.1],[-18,4,.95,1]].forEach(([x,z,s,r],j)=>add('caisse',x,-.02,z,s,r,[1,.9,.7][j]));
   [[12.8,-15.6,1,.3],[-18.4,-9.4,1,1.6],[17.4,3.5,.95,2]].forEach(([x,z,s,r],j)=>add('tonneau',x,-.02,z,s,r,[1,.9,.7][j]));
   [[-15.6,-3,1.25],[15.6,-3,1.25]].forEach(([x,z,s])=>add('torche',x,-.02,z,s,Math.atan2(0,-Math.sign(x)),.9));
   [[-19.5,-12.5,1.2,.9],[19,-8,1.15,-.5]].forEach(([x,z,s,r],j)=>add('wagon',x,-.02,z,s,r,[1,.8][j]));
   const n=o.q?7:5;for(let j=0;j<n;j++){const a=hsh(j*5.3)*6.283,r=17+hsh(j*2.9)*6,x=Math.sin(a)*r,z=Math.cos(a)*r;if(Math.cos(a)>.7)continue;add('stalagmite',x,-.05,z,1.1+hsh(j+1)*.8,hsh(j)*6.28,.7)}
   [[-17,-17,1.5,.6],[8.5,-21,1.5,-.2]].forEach(([x,z,s,r],j)=>add(j?'totem_crane':'forge',x,-.02,z,s,Math.atan2(-x,-z)+r,[1,.8][j]));
   [[17.5,-16,1.4,.4],[-22,-6,1.3,.8]].forEach(([x,z,s,r],j)=>add('butin',x,-.02,z,s,Math.atan2(-x,-z)+r,[1,.7][j]));
   [[-22,3,1.7],[22,6,1.7]].forEach(([x,z,s],j)=>add('grappe',x,-.02,z,s,j*2,[.9,.7][j]));
   add('pont_bois',14,-.02,-19.5,1.5,Math.atan2(-14,19.5)+1.5708,.7);
   if(!o.boss)add('arche_mine',0,0,-24,2.6,0);
   /* parois ('paroi_roche', 'paroi_cristal') et cascade de lave retirées de la salle le 12/12 : filons jaunes et cristaux qui flottent, cascade crème au lieu de lave */
   if(!o.boss)add('horizon_grotte',0,-.3,-26,2.6,0);
   add('pilier_geant',-23,-.02,-8,2,Math.atan2(23,8),.8);add('pilier_geant',23,-.02,-8,2,Math.atan2(-23,8),.8);
   if(o.boss)add('trone',0,1,-21,1.5,0);
  }else return 0;
  Object.keys(lots).forEach(n=>charge(n,e=>{
   if(root.userData.aaa!==k||temoin.parent!==root)return;   /* scène reconstruite ou vidée entre-temps (le témoin a été retiré) : rien n'est posé */
   ajoute(root,n,e,lots[n])}));
  return 1;
 }
 const AAA=window.AAA={coffre,deco,grotte,charge,ob,TYPES,OBJ,RULES,PETIT,ny:1};
})();
