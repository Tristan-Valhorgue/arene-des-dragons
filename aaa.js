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
  arche_mine:{s:1},forge:{s:1},butin:{s:1},grappe:{s:1},pont_bois:{s:1},totem_crane:{s:1},horizon_grotte:{s:1},pilier_geant:{s:1},barque:{s:1},campement:{s:1},coffre_pirate:{s:1},
  /* plage, lots 2 et 3 d'Antigravity : posés par la composition de la plage (PLAGE, plus bas), en combat seulement */
  arche_roc:{s:1},tiki:{s:1},phare:{s:1},dune:{s:1},mer:{s:1},vague:{s:1},recif_mer:{s:1},falaise_g:{s:1},falaise_cascade:{s:1},
  galion:{s:1},ilots:{s:1},ile_volc:{s:1},horizon_soleil:{s:1}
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
  RocheCotiere:'#736e60',HerbeMarine:'#4a6236',CoquillageRose:'#f0a0b8',BoisFlotte:'#9a7c58',CoquePeinte:'#4a6680',CordageMarin:'#c8aa70',BoisCamp:'#8a6844',VoileLin:'#e8dcc0',
  GaletsPlage:'#aaa59a',FeuDeCamp:'#ff7a2a',BoisPirate:'#7a4a28',LaitonOxyde:'#8a9a5a',PiecesOr:'#ffc040',RubisGeant:'#e02040',SableDore:'#b89a68',OyatsPlage:'#949a58',
  RocheTropicale:'#5c584c',EauCascade:'#d0eef2',MousseCascade:'#3f5631',CalcaireOcre:'#6c6656',PlateauHerbe:'#3f5631',CoqueGalion:'#4a3020',VoileBlanche:'#ece4d2',OrProue:'#c8a040',
  SoleilCouchant:'#fff0c8',NuageRose:'#f4e4de',SableIle:'#b8a070',JungleIle:'#2f4a2c',PitonRoche:'#4a4038',EcumeIle:'#cfe9e6',SableIlot:'#b8a070',TroncPalmier:'#6a5440',PalmeVerte:'#47663a',
  MerLagonContinue:'#46c4c4',CalcairePlage:'#aba08c',BronzePatine:'#4f7f74',FanalPhare:'#ffd070',RocherMarin:'#6a6a64',AnneauEcume:'#cfe9e6',VagueLagon:'#5cbcc2',RouleauEcume:'#f2f8f8',
  BoisTiki:'#6a4426',NacreCoquillage:'#f0ecf4',FlammeTiki:'#ff7a2a'};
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
         /* compo:1 = au hasard seulement sur la carte du monde ; en combat ces objets sont placés par la composition PLAGE */
         {o:'barque',n:1,r:['+4','+12'],s:[1.6,1.9],d:.1,face:1,tel:1,compo:1},
         {o:'campement',n:1,r:['+3','+12'],s:[1.5,1.8],d:.05,tel:1,compo:1},{o:'coffre_pirate',n:1,r:['+2','+11'],s:[1.6,1.9],d:.05,tel:1,compo:1}]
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
   if(OBJ[nom].s){   /* objet sans texture : une surface par matière + UVs tri-planaires PBR 1024x1024 */
    if(!prs.length||prs.length>6)throw 0;let r=0;
    const mkTriUV=(P,N)=>{const n=P.length/3,U=new Float32Array(n*2),sc=.45;
     for(let i=0;i<n;i++){const a=i*3,ax=Math.abs(N[a]),ay=Math.abs(N[a+1]),az=Math.abs(N[a+2]);
      if(ay>=ax&&ay>=az){U[i*2]=P[a]*sc;U[i*2+1]=P[a+2]*sc}
      else if(ax>=az){U[i*2]=P[a+2]*sc;U[i*2+1]=P[a+1]*sc}
      else{U[i*2]=P[a]*sc;U[i*2+1]=P[a+1]*sc}}return U};
    E.s=prs.map(pr=>{if(pr.indices==null)throw 0;const A=pr.attributes,P=acc(A.POSITION,'VEC3'),N=acc(A.NORMAL,'VEC3'),g={p:P,n:N,u:A.TEXCOORD_0!=null?acc(A.TEXCOORD_0,'VEC2'):mkTriUV(P,N),i:acc(pr.indices,'SCALAR')};
     if(g.n.length!==P.length||g.u.length*3!==P.length*2)throw 0;for(let i=0;i<g.i.length;i++)if(g.i[i]*3>=P.length)throw 0;
     for(let i=0;i<P.length;i+=3)r=Math.max(r,Math.hypot(P[i],P[i+2]));
     const mt=J.materials[pr.material]||{},pb=mt.pbrMetallicRoughness||{},x=mt.extensions&&mt.extensions.KHR_materials_emissive_strength,ef=mt.emissiveFactor,
      c=COL[mt.name]||'#808080';
     g.m={nm:mt.name||'',c,m:pb.metallicFactor||0,r:pb.roughnessFactor==null?.8:pb.roughnessFactor,e:ef&&(ef[0]+ef[1]+ef[2])>0?1:0,ec:ef?new THREE.Color(ef[0],ef[1],ef[2]):null,ei:x&&x.emissiveStrength?x.emissiveStrength*.45:.6};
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
 /* atlas PBR 1024x1024 partagé (stone, wood, metal, cloth) pour les 34 décors Caverne & Plage */
 let SH_PBR=null;
 const getShPBR=()=>{if(SH_PBR)return SH_PBR;const tl=new THREE.TextureLoader();
  const ld=p=>{const t=tl.load('models/qg_uhq/tex/'+p+'?v=135');t.wrapS=t.wrapT=THREE.RepeatWrapping;t.flipY=false;t.anisotropy=PETIT?2:4;return t};
  return SH_PBR={stone:{n:ld('stone_nrm.webp'),r:ld('stone_rgh.webp'),s:.72},wood:{n:ld('wood_nrm.webp'),r:ld('wood_rgh.webp'),s:.68},
   metal:{n:ld('metal_nrm.webp'),r:ld('metal_rgh.webp'),s:.42},cloth:{n:ld('cloth_nrm.webp'),r:ld('cloth_rgh.webp'),s:.48}}};
 const pbrKind=m=>{if(m.e)return null;const n=(m.nm||'').toLowerCase();
  if(/mer|eau|vague|ecume|nuage|soleil|flamme|braise|lave|lueur|cristal|gemme|rubis|perle|fanal|magma/.test(n))return null;
  if(m.m>=.35||/fer|acier|or_|orbrillant|orproue|piecesor|laiton|bronze|ancre|ferraille|couronne|bouclier|minerai|pointefer/.test(n))return'metal';
  if(/bois|planche|tiki|coque|chene|poutre|tronc|billot|traverse|echafaudage|barque/.test(n))return'wood';
  if(/voile|corde/.test(n))return'cloth';
  return'stone'};
 /* matière d'une surface d'un objet sans texture (gardée, partagée entre les scènes, enrichie en PBR 1024x1024) */
 const matS=(e,k)=>{const g=e.s[k],m=g.m;if(e.mt[k])return e.mt[k];
  const opt={color:m.c,metalness:m.m,roughness:m.r,emissive:m.e?m.ec:0,emissiveIntensity:m.e?m.ei:0,vertexColors:!m.e,envMapIntensity:.7,side:THREE.DoubleSide};
  const pk=pbrKind(m),sh=pk&&getShPBR()[pk];
  if(sh){opt.normalMap=sh.n;opt.normalScale=new THREE.Vector2(sh.s,sh.s);opt.roughnessMap=sh.r}
  return e.mt[k]=new THREE.MeshStandardMaterial(opt)};
 /* ajoute les copies L = [[x,y,z,s,ry,tx,tz]…] de l'objet e (avec ou sans texture) au groupe E ; une surface = un maillage */
 function ajoute(E,nom,e,L){
  const cp=boites(e,L);
  if(e.s)e.s.forEach((g,k)=>{const o=new THREE.Mesh(fusion(L.map(a=>[g,...a])),matS(e,k));o.castShadow=!g.m.e;o.receiveShadow=true;o.userData.aaa=L.length;o.userData.nom=nom;o.userData.copies=cp;if(k)o.userData.surf=1;E.add(o)});
  else{const o=new THREE.Mesh(fusion(L.map(a=>[e.g,...a])),matiere(e,nom));o.castShadow=o.receiveShadow=true;o.userData.aaa=L.length;o.userData.nom=nom;o.userData.copies=cp;E.add(o)}
 }
 /* boîte englobante du modèle (toutes surfaces), puis de chaque copie posée (pour les contrôles : nom et place de chaque objet) */
 function bb(e){if(e.bb)return e.bb;const b=[1e9,1e9,1e9,-1e9,-1e9,-1e9];(e.s||[e.g]).forEach(g=>{const p=g.p;for(let i=0;i<p.length;i+=3)for(let j=0;j<3;j++){b[j]=Math.min(b[j],p[i+j]);b[j+3]=Math.max(b[j+3],p[i+j])}});return e.bb=b}
 function boites(e,L,sy){const b=bb(e);return L.map(([x,y,z,s,ry,tx,tz,yy])=>{const m=M4.makeRotationFromEuler(EU.set(tx||0,ry,tz||0,'YXZ')).elements,o=[1e9,1e9,1e9,-1e9,-1e9,-1e9],k=yy||1;
  for(let i=0;i<8;i++){const px=i&1?b[3]:b[0],py=(i&2?b[4]:b[1])*k,pz=i&4?b[5]:b[2],v=[x+(m[0]*px+m[4]*py+m[8]*pz)*s,y+(m[1]*px+m[5]*py+m[9]*pz)*s,z+(m[2]*px+m[6]*py+m[10]*pz)*s];
   for(let j=0;j<3;j++){o[j]=Math.min(o[j],v[j]);o[j+3]=Math.max(o[j+3],v[j])}}return o.map(v=>+v.toFixed(2))})}
 /* ---- PLAGE : composition du bord de mer (combat sur la plage seulement ; sur la carte du monde rien ne change) ----
    Places en coordonnées « caméra » (la caméra de combat est côté z positif et regarde vers z négatif). Le décor E est tourné
    selon l'ambiance (E.rotation.y) : on compense, donc la composition est la même pour toutes les ambiances ; le relief (H) est
    lu au bon endroit. Le rivage (où le sable passe sous l'eau) est cherché dans chaque direction : vagues, lagon et rochers le suivent.
    Une place = [objet, angle en degrés (0 = en face de la caméra, + = vers la droite), où, échelle, orientation, options]
      où : rayon en mètres depuis le centre, ou 'r+x' = x mètres au-delà du rivage ('r-2' = 2 m avant, sur le sable) ;
      orientation : 'f' = tourné vers le centre, 't' = le long du rivage, nombre = degrés ajoutés à 'f' ;
      options : eau = hauteur au-dessus du niveau de la mer, en mètres du modèle (× échelle ; absent = posé sur le relief),
                d = enfoncement dans le sable (× échelle), tel = gardé sur téléphone (0 = jamais, 1 = toujours), loin = pièce du large
                (brouillard réduit : PL.brume), an = animation ('galion' : tangage), ry = rayon réservé (les objets posés au hasard l'évitent). */
 const PL={
  niveau:-.55,      // niveau de la mer de la plage (THEMES.plage.liq.lvl dans index.html)
  brume:.42,        // part du brouillard du jeu sur les pièces du large (1 = comme le reste : elles deviennent pâles et disparaissent)
  /* demi-largeur au sol de chaque modèle (à l'échelle 1), pour éviter les autres décors */
  pied:{falaise_g:4.2,falaise_cascade:2.7,arche_roc:2.2,recif_mer:2.4,dune:3.4,barque:1.6,tiki:.7,coffre_pirate:.7,campement:1.8,phare:1.1,ilots:3,ile_volc:3.2,galion:1.8},
  vague:{n:32,tel:22,r:.35,s:2.1,sy:.35,a:.55},     // ruban d'écume tout autour du rivage (n copies ; r = mètres au-delà du rivage ; a = opacité ; bords fondus)
  mer:{n:16,tel:11,r:6,s:2.4,sy:.22,a:.7},    // lagon turquoise clair juste après le rivage (sy = aplatissement des vaguelettes, a = opacité)
  /* surfaces fondues dans l'eau ou le ciel (par nom de matière) : opacité */
  transp:{AnneauEcume:.42,EcumeIle:.45,NuageRose:.62},
  /* soleil modèle : hauteur (degrés au-dessus de l'horizon) = celle du soleil du ciel, bornée ; vu depuis cam (caméra de combat au repos) */
  soleil:{min:6,max:10,cam:[0,9.8,16]},
  /* La caméra de combat regarde vers le bas : au repos, l'horizon est sous la barre du haut et le fond sous le bandeau du journal.
     L'eau se voit dans deux « fenêtres » : à gauche (-58° à -40°) et à droite (+28° à +52°) sur ordinateur ; plus étroites sur
     téléphone (-68° à -50° et +46° à +62°). Les pièces du large ont donc une copie proche dans ces fenêtres (vue au repos) et des
     copies sur l'horizon (vues en plan large). telA / telR = autre angle / autre distance sur téléphone. */
  P:[
   /* coulisses : deux falaises posées sur le rivage, au bord de l'image de chaque côté */
   ['falaise_g',-64,'r+1.5',2.1,'t',{eau:-.12,telA:-75}],
   ['falaise_cascade',60,'r+1',2.6,'t',{eau:-.04,telA:75}],
   /* fenêtre de gauche : îlot proche, arche de roche, rocher */
   ['ilots',-48,'r+12',1.7,'f',{eau:-.12,loin:1,telA:-64,telR:'r+5'}],
   ['arche_roc',-42,'r+3.5',2.1,'f',{eau:-.12,telA:-53,telR:'r+2.5'}],
   ['recif_mer',-53,'r+2.5',1.1,30,{eau:-.12,telA:-66,telR:'r+1'}],
   /* fenêtre de droite : galion à l'ancre dans la baie, île volcanique, rocher */
   ['galion',40,'r+6',2.3,-62,{eau:-.12,an:'galion',telA:58,telR:'r+2'}],
   ['ile_volc',31,'r+15',2.4,-30,{eau:-.12,loin:1,telA:65,telR:'r+4'}],
   ['recif_mer',47,'r+2',1.2,10,{eau:-.12,telA:46,telR:'r+1'}],
   /* au fond, derrière le bandeau (vus en plan large) et sur les côtés */
   ['recif_mer',-6,'r+7',1.5,-20,{eau:-.12}],
   ['recif_mer',14,'r+12',1.05,60,{eau:-.12,tel:0}],
   ['recif_mer',96,'r+4',1.3,0,{eau:-.12,tel:0}],
   ['recif_mer',-100,'r+5',1.4,0,{eau:-.12,tel:0}],
   ['recif_mer',170,'r+4',1.5,0,{eau:-.12,tel:0}],
   /* sur le sable : phare sur la pointe de droite (à gauche sur téléphone) ; coin des pirates (campement entre deux tikis, coffre) à droite ;
      barque tirée sur le sable ; dunes le long du rivage */
   ['phare',49,'r-3',2.4,'f',{d:.05,ry:3,telA:-47,telR:'r-4'}],
   ['campement',30,31,1.6,10,{d:.02,ry:2.4}],
   ['tiki',22,31.5,1.55,0,{d:.02,ry:1.3}],
   ['tiki',38,31,1.55,0,{d:.02,ry:1.3,telA:46}],
   ['coffre_pirate',31,27.3,1.7,0,{d:.02,ry:1.3}],
   ['barque',-47,'r-1',1.8,-70,{d:.04,ry:3.2}],
   ['dune',-9,'r-5',1.55,'t',{d:.3,ry:6}],
   ['dune',10,'r-5.5',1.5,'t',{d:.3,ry:6}],
   ['dune',-118,'r-5',1.9,'t',{d:.3,ry:7,tel:0}],
   /* au large, sur l'horizon : galions, îlots, îles volcaniques, soleil et nuages (dans la direction du soleil du ciel) */
   ['galion',7,'r+29',2.7,-50,{eau:-.12,loin:1,an:'galion'}],
   ['ilots',-29,'r+24',2.1,'f',{eau:-.12,loin:1,tel:0}],
   ['galion',-34,124,3.3,45,{eau:-.12,loin:1,an:'galion',tel:0}],
   ['ilots',38,112,3.4,'f',{eau:-.12,loin:1,tel:0}],
   ['ile_volc',-9,142,5,'f',{eau:-.12,loin:1}],
   ['horizon_soleil',19,150,5,'f',{loin:1,ciel:1}],
   ['ilots',122,95,3.6,'f',{eau:-.12,loin:1,tel:0}],
   ['ile_volc',-132,104,4.6,'f',{eau:-.12,loin:1,tel:0}],
   ['galion',-170,96,3,-45,{eau:-.12,loin:1,an:'galion',tel:0}]
  ]
 };
 const UT={value:0},tique=()=>{UT.value=performance.now()/1000};
 /* matière d'une surface d'un objet de la composition (gardée) : brouillard réduit pour le large, animation dans le shader */
 const MP={};
 function matP(e,nom,k,o){
  const key=nom+'|'+k+'|'+(o.loin?1:0)+'|'+(o.an||'')+'|'+(o.a||0)+'|'+(o.nuit?1:0),g=e.s[k].m;if(MP[key])return MP[key];
  const m=new THREE.MeshStandardMaterial({color:g.c,metalness:g.m,roughness:g.r,emissive:g.e?g.ec:0,emissiveIntensity:g.e?g.ei:0,vertexColors:!g.e,envMapIntensity:.55,side:THREE.DoubleSide});
  if(nom==='horizon_soleil'&&g.e&&!o.nuit){m.color.set('#fff3d6');m.emissive.set('#ffd98e');m.emissiveIntensity=1.35}
  if(o.nuit){if(g.e){m.color.set('#c8d4f0');m.emissive.set('#8ea4dc');m.emissiveIntensity*=.45}else m.color.multiplyScalar(.55)}
  const an=o.an||'',fk=o.loin?PL.brume:1,al=o.a||0,fd=o.fade?1:0;
  if(al){m.transparent=true;m.depthWrite=false;m.opacity=al;m.polygonOffset=true;m.polygonOffsetFactor=-2;m.polygonOffsetUnits=-2}
  if(an||fk<1||al){
   m.customProgramCacheKey=()=>'aaa-plage-'+an+'-'+fk+'-'+fd;
   m.onBeforeCompile=s=>{s.uniforms.uT=UT;s.uniforms.uFk={value:fk};
    let v='uniform float uT;varying vec2 vQ;varying vec2 vW;\n'+s.vertexShader;
    const mv={galion:`vec3 dq=transformed-vec3(uv.x,${PL.niveau.toFixed(2)},uv.y);float rr=sin(uT*.8+uv.x)*.05,pp=sin(uT*.57+uv.y)*.035;
      transformed.x-=dq.y*rr;transformed.z-=dq.y*pp;transformed.y+=dq.x*rr+dq.z*pp+sin(uT*.7+uv.x*.3)*.12;`,
     vague:`vec2 rd=normalize(transformed.xz+1e-4);float w=sin(uT*.85+atan(transformed.z,transformed.x)*5.);transformed.xz+=rd*w*.7;transformed.y+=max(w,0.)*.04;`,
     mer:`transformed.y+=sin(uT*.55+transformed.x*.13+transformed.z*.09)*.17;`}[an]||'';
    s.vertexShader=v.replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=uv;vW=transformed.xz;'+mv);
    let f='uniform float uFk;uniform float uT;varying vec2 vQ;varying vec2 vW;\n'+s.fragmentShader;
    if(fd)f=f.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=smoothstep(1.,.45,length(vQ));');
    /* lagon : reflets qui glissent lentement */
    if(an==='mer')f=f.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=1.+.16*sin(uT*.9+vW.x*.35+vW.y*.22)*sin(uT*.62-vW.y*.31+vW.x*.17);');
    f=f.replace('#include <fog_fragment>',`#ifdef USE_FOG
 float fdk=fogDepth*uFk;
 #ifdef FOG_EXP2
 float fogFactor=1.0-exp(-fogDensity*fogDensity*fdk*fdk);
 #else
 float fogFactor=smoothstep(fogNear,fogFar,fdk);
 #endif
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogFactor);
#endif`);
    s.fragmentShader=f};
  }
  return MP[key]=m;
 }
 /* copies d'une surface : [x,y,z,s,ry,sy,u0,v0] ; uv = (u0,v0) pour toute la copie (centre : galion) ou position du sommet / taille (lagon) */
 function fusionP(g,L,uvm){
  let nv=g.p.length/3*L.length,ni=g.i.length*L.length;
  const P=new Float32Array(nv*3),Nn=new Float32Array(nv*3),U=new Float32Array(nv*2),I=new(nv>65535?Uint32Array:Uint16Array)(ni),VC=g.vc?new Float32Array(nv*3):null;let vo=0,io=0;
  const p=g.p,n=g.n,m=p.length/3;let ex=1,ez=1;if(uvm==='pos'){ex=ez=1e-6;for(let i=0;i<p.length;i+=3){ex=Math.max(ex,Math.abs(p[i]));ez=Math.max(ez,Math.abs(p[i+2]))}}
  L.forEach(([x,y,z,s,ry,sy,u0,v0])=>{const c=Math.cos(ry),sn=Math.sin(ry);sy=sy||1;
   for(let i=0;i<m;i++){const a=i*3,b=(vo+i)*3,px=p[a],py=p[a+1],pz=p[a+2];
    P[b]=x+(c*px+sn*pz)*s;P[b+1]=y+py*s*sy;P[b+2]=z+(-sn*px+c*pz)*s;
    Nn[b]=c*n[a]+sn*n[a+2];Nn[b+1]=n[a+1]/sy;Nn[b+2]=-sn*n[a]+c*n[a+2];const l=Math.hypot(Nn[b],Nn[b+1],Nn[b+2])||1;Nn[b]/=l;Nn[b+1]/=l;Nn[b+2]/=l;
    if(uvm==='pos'){U[(vo+i)*2]=px/ex;U[(vo+i)*2+1]=pz/ez}else{U[(vo+i)*2]=u0||0;U[(vo+i)*2+1]=v0||0}
    if(VC){const v=.8+.3*(.5+.5*Math.sin(px*9+py*4.3)*Math.sin(pz*8.1+py*6.7)),w=v*(.92+.08*Math.sin(x*3.1+z*2.3));VC[b]=VC[b+1]=VC[b+2]=w}}
   for(let k=0;k<g.i.length;k++)I[io+k]=g.i[k]+vo;io+=g.i.length;vo+=m});
  const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(P,3));bg.setAttribute('normal',new THREE.BufferAttribute(Nn,3));
  bg.setAttribute('uv',new THREE.BufferAttribute(U,2));if(VC)bg.setAttribute('color',new THREE.BufferAttribute(VC,3));bg.setIndex(new THREE.BufferAttribute(I,1));bg.computeBoundingSphere();
  if(uvm==='anim')bg.boundingSphere.radius+=2;return bg;
 }
 /* v296 (decors 9) : rochers et îles de la plage : ech = répétitions de l'image par mètre ; clair = compense l'image, plus sombre que l'aplat ;
    pied = ombre au ras de l'eau (elle s'efface sur `h` mètres) ; relief coupé sur téléphone */
 const ROC={noms:{falaise_g:1,falaise_cascade:1,arche_roc:1,recif_mer:1,ilots:1,ile_volc:1},ech:.17,clair:1.45,pied:.5,h:1.6,relief:.9},MR={};
 function roche(ms,cle){
  let rk=null;try{rk=Caverne.outils.F('rockMaps')()}catch(e){}if(!rk)return;
  const g=ms.geometry.toNonIndexed();ms.geometry.dispose();ms.geometry=g;
  const P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv,C=g.attributes.color,q=ROC.ech;
  for(let k=0;k<P.count;k+=3){const nx=Math.abs(N.getX(k)+N.getX(k+1)+N.getX(k+2)),ny=Math.abs(N.getY(k)+N.getY(k+1)+N.getY(k+2)),nz=Math.abs(N.getZ(k)+N.getZ(k+1)+N.getZ(k+2));
   for(let m=k;m<k+3;m++){const x=P.getX(m),y=P.getY(m),z=P.getZ(m);if(ny>nx&&ny>nz)U.setXY(m,x*q,z*q);else if(nx>nz)U.setXY(m,z*q,y*q);else U.setXY(m,x*q,y*q);
    if(C){const v=(1-ROC.pied*Math.exp(-Math.max(0,y-PL.niveau)/ROC.h))*(.86+.28*(.5+.5*Math.sin(x*.9+y*.5)*Math.sin(z*.8-y*.7)));C.setXYZ(m,C.getX(m)*v,C.getY(m)*v,C.getZ(m)*v)}}}
  const s=ms.material;let m=MR[cle];
  if(!m){m=MR[cle]=s.clone();m.color.multiplyScalar(ROC.clair);m.map=rk.col;if(!PETIT){m.normalMap=rk.nrm;m.normalScale=new THREE.Vector2(ROC.relief,ROC.relief)}m.roughness=.95;m.metalness=0;
   if(s.onBeforeCompile!==THREE.Material.prototype.onBeforeCompile){m.onBeforeCompile=s.onBeforeCompile;m.customProgramCacheKey=s.customProgramCacheKey}}
  ms.material=m;
 }
 let derniere=null;
 /* places des décors de la suite de campagne (étapes 61 à 66, décor plage : decors_campagne.js, mêmes coordonnées « caméra ») : réservées */
 const resCamp=()=>{const D=window.DecorsCampagne,c=D&&D.CH&&D.CH[6];return c&&c.p?c.p.map(q=>[q[1],q[2],q[3]*(q[0]==='falaise'?2.3:1.3)+1.5]):[]};
 function plage(E,R,H,k){
  const th=E.rotation.y||0,cs=Math.cos(th),sn=Math.sin(th),lv=PL.niveau,lots={},zones=[],places=[];
  /* caméra -> repère du décor, et retour */
  const loc=(cx,cz)=>[cx*cs-cz*sn,cx*sn+cz*cs],cam=(x,z)=>[x*cs+z*sn,-x*sn+z*cs];
  const Hc=(cx,cz)=>{const [x,z]=loc(cx,cz);return H(x,z)};
  /* rivage dans la direction a (radians, repère caméra) : premier rayon où le sable passe sous l'eau */
  const riv={},rivage=a=>{const q=Math.round(a*100);if(riv[q])return riv[q];let r=22;for(;r<90;r+=.5)if(Hc(Math.sin(a)*r,-Math.cos(a)*r)<lv)break;
   let r0=r-.5,r1=r;for(let i=0;i<6;i++){const m=(r0+r1)/2;if(Hc(Math.sin(a)*m,-Math.cos(a)*m)<lv)r1=m;else r0=m}return riv[q]=(r0+r1)/2};
  const sol=(cx,cz,s,d)=>{const q=1.4*s;return Math.min(Hc(cx,cz),Hc(cx+q,cz),Hc(cx-q,cz),Hc(cx,cz+q),Hc(cx,cz-q))-(d||0)*s};
  const add=(nom,cx,cz,y,s,ryc,o)=>{const [x,z]=loc(cx,cz);(lots[nom]=lots[nom]||{o,L:[]}).L.push([x,y,z,s,ryc-th,o.sy||1,x,z]);places.push([nom,+cx.toFixed(1),+cz.toFixed(1),+s.toFixed(2)])};
  /* soleil : dans la direction du soleil du ciel (ou de la lune la nuit), posé sur l'horizon */
  let sky=null;E.children.forEach(o=>{if(o.material&&o.material.uniforms&&o.material.uniforms.uSun)sky=o.material.uniforms});
  const sv=sky?sky.uSun.value:null,nuit=sky&&sky.uStars&&sky.uStars.value>.5;
  const att=[];
  const vise=(ad,ou)=>{const a=ad*Math.PI/180,r=typeof ou==='string'?rivage(a)+parseFloat(ou.slice(1)):ou;return[Math.sin(a)*r,-Math.cos(a)*r]};
  PL.P.forEach(([nom,ad,ou,s,ori,o])=>{o=o||{};
   if(PETIT&&o.tel===0)return;
   if(nom==='horizon_soleil'&&sv){
    /* même direction que le soleil du ciel (lune la nuit), vue depuis la caméra de combat (sans écart de parallaxe), plus bas que lui
       (hauteur bornée : PL.soleil) ; le disque du ciel est alors effacé quand le modèle est posé (sinon deux soleils) */
    const [sx,sz]=cam(sv.x,sv.z),l=Math.hypot(sx,sz)||1,el=Math.asin(Math.max(-1,Math.min(1,sv.y/(Math.hypot(sv.x,sv.y,sv.z)||1))))*180/Math.PI,
     e2=Math.max(PL.soleil.min,Math.min(PL.soleil.max,el)),C=PL.soleil.cam,px=C[0]+sx/l*ou,pz=C[2]+sz/l*ou;
    ad=Math.atan2(px,-pz)*180/Math.PI;ou=Math.hypot(px,pz);o=Object.assign({},o,{nuit,yc:C[1]+ou*Math.tan(e2*Math.PI/180)-1.65*s})}
   if(PETIT&&o.telR)ou=o.telR;if(PETIT&&o.telA!=null)ad=o.telA;
   /* place réservée tout de suite (objets posés au hasard) ; place exacte choisie quand le reste du décor est posé */
   if(o.eau==null&&o.ry){const [cx,cz]=vise(ad,ou),[x,z]=loc(cx,cz);zones.push([x,z,o.ry+2.5])}
   att.push([nom,ad,ou,s,ori,o])});
  /* vagues et lagon : tout autour du rivage, la longueur le long du rivage */
  [['vague',PL.vague,{an:'vague',a:PL.vague.a,sy:PL.vague.sy,fade:1}],['mer',PL.mer,{an:'mer',a:PL.mer.a,sy:PL.mer.sy,fade:1}]].forEach(([nom,c,o])=>{const n=PETIT?c.tel:c.n,cir=[];
   for(let i=0;i<n;i++){const a=(i+.5)/n*6.2832,r=rivage(a);cir.push([a,r])}
   const per=cir.reduce((t,[a,r])=>t+r,0)/n*6.2832/n;   /* longueur de rivage par copie */
   cir.forEach(([a,r],i)=>{const rr=r+c.r,cx=Math.sin(a)*rr,cz=-Math.cos(a)*rr,s=nom==='vague'?Math.max(c.s,per/8.2):c.s;
    add(nom,cx,cz,lv+(nom==='vague'?.03:.07),s,Math.atan2(-cx,-cz)+(nom==='mer'?(i%2)*.25:0),o)})});
  const temoin=new THREE.Group();temoin.userData.compo=1;E.add(temoin);
  const pose=nom=>charge(nom,e=>{
   if(E.userData.aaa!==k||temoin.parent!==E||!e||!e.ok||!e.s)return;
   const {o:o0,L}=lots[nom],uvm=o0.an==='galion'?'anim':o0.an==='mer'||o0.fade?'pos':'',cp=boites(e,L.map(a=>[a[0],a[1],a[2],a[3],a[4],0,0,a[5]]));
   e.s.forEach((g,j)=>{const ta=PL.transp[g.m.nm],o=ta?Object.assign({},o0,{a:ta}):o0;   /* écume et nuages : surfaces fondues */
    const ms=new THREE.Mesh(fusionP(g,L,uvm),(o.an||o.loin||o.a||o.nuit)?matP(e,nom,j,o):matS(e,j));
    ms.castShadow=!g.m.e&&!o.loin&&!o.a&&nom!=='vague';ms.receiveShadow=!o.loin;ms.userData.aaa=L.length;ms.userData.nom=nom;ms.userData.copies=cp;ms.userData.compo=1;if(j)ms.userData.surf=1;
    if(o.loin)ms.userData.brume=PL.brume;if(o.a)ms.renderOrder=2;
    if(o.an)ms.onBeforeRender=tique;
    if(ROC.noms[nom]&&!g.m.e&&!o.a&&!o.an)roche(ms,nom+'|'+j+'|'+(o.loin?1:0)+(o.nuit?1:0));   // v296 (decors 9)
    E.add(ms)});
   if(nom==='horizon_soleil'&&sky&&sky.uDisc)sky.uDisc.value=1.01});
  /* le reste de buildEnv (rochers, palmiers, décors de campagne) est posé juste après cet appel : on attend la fin pour lire les places prises */
  setTimeout(()=>{
   if(E.userData.aaa!==k||temoin.parent!==E)return;
   /* décors de la suite de campagne présents (étapes 61 à 66) : leurs places sont interdites */
   const camp=E.children.some(c=>c.name==='decors_campagne');
   const occ=occupe(E,H),res=camp?resCamp().map(([cx,cz,r])=>{const [x,z]=loc(cx,cz);return[x,z,r]}):[];
   const pris=[],DA=[0,6,-6,12,-12,18,-18,24,-24,30,-30,38,-38,46,-46,56,-56,66,-66];
   /* rencontre « phare » de la Côte (cote.js dessine sa propre tour blanche) : notre phare devient un second phare, au large à droite */
   const tour=E.children.some(c=>c.geometry&&c.geometry.type==='CylinderGeometry'&&c.geometry.parameters&&c.geometry.parameters.height===14);
   if(tour)att.forEach((q,i)=>{if(q[0]==='phare')att[i]=['phare',PETIT?60:47,PETIT?'r+6':'r+16',1.5,'f',Object.assign({},q[5],{eau:-.08,loin:1})]});
   att.forEach(([nom,ad,ou,s,ori,o])=>{const rr=(PL.pied[nom]||0)*s,eau=o.eau!=null;let best=null;
    /* essais : place prévue, puis un peu autour (sable), puis en tournant le long du rivage si un décor de campagne est là */
    /* dans l'eau, on peut aussi s'éloigner du rivage (DR mètres) */
    const DR=camp&&rr&&eau&&typeof ou==='string'?[0,5,10]:[0],ess=[];(camp&&rr?DA:[0]).forEach(da=>DR.forEach(dr=>ess.push([da,dr])));
    for(const [da,dr] of ess){const [cx,cz]=vise(ad+da,dr?'r'+(parseFloat(ou.slice(1))+dr):ou);
     for(let t=0;t<(eau||!rr?1:25);t++){const dd=t?.5+Math.floor((t-1)/8)*.9:0,aa=(t%8)*.785,px=cx+Math.cos(aa)*dd,pz=cz+Math.sin(aa)*dd,[x,z]=loc(px,pz);
      let c=0;if(!eau&&rr){const q=Math.min(rr,2.5);for(let gx=Math.floor(x-q);gx<=x+q;gx++)for(let gz=Math.floor(z-q);gz<=z+q;gz++)if(Math.hypot(gx+.5-x,gz+.5-z)<=q&&occ.has(gx+','+gz))c++}
      if(rr){res.forEach(([zx,zz,zr])=>{if(Math.hypot(x-zx,z-zz)<zr+rr)c+=50});pris.forEach(([zx,zz,zr])=>{if(Math.hypot(x-zx,z-zz)<zr+rr)c+=50})}
      if(!best||c<best.c)best={c,px,pz,cx,cz};if(!c)break}
     if(best.c<50)break}
    const [x,z]=loc(best.px,best.pz);if(rr)pris.push([x,z,rr*.8]);
    const f=Math.atan2(-best.cx,-best.cz),ryc=ori==='f'||ori==='t'?f:ori==='r'?f+Math.PI/2:f+ori*Math.PI/180;
    const yc=o.ciel?(o.yc!=null?o.yc:lv+Math.hypot(best.px,best.pz)*.15):0;   /* soleil : dans le ciel (sans ciel trouvé : environ 8,5°) */
    add(nom,best.px,best.pz,o.ciel?yc:eau?lv+o.eau*s:sol(best.px,best.pz,s,o.d),s,ryc,o)});
   derniere=places;
   Object.keys(lots).forEach(pose)},0);
  return{libre:(x,z)=>zones.every(([zx,zz,zr])=>Math.hypot(x-zx,z-zz)>zr)};
 }
 /* cases d'un mètre déjà occupées au ras du sol (rochers, troncs, caisses, objets des kits et des décors de campagne) */
 function occupe(E,H){
  const occ=new Set(),inv=new THREE.Matrix4(),m=new THREE.Matrix4(),v=new THREE.Vector3();E.updateMatrixWorld(true);inv.copy(E.matrixWorld).invert();
  E.traverse(o=>{if(!o.isMesh||o.userData.decor||o.userData.compo)return;const g=o.geometry,p=g&&g.attributes&&g.attributes.position;if(!p)return;
   if(/^(Plane|Sphere|Circle|Ring|Cylinder)/.test(g.type||''))return;if(!g.boundingSphere)g.computeBoundingSphere();if(g.boundingSphere.radius>140&&!o.userData.kit)return;
   m.multiplyMatrices(inv,o.matrixWorld);const st=p.count>60000?3:1;
   for(let i=0;i<p.count;i+=st){v.fromBufferAttribute(p,i).applyMatrix4(m);const r=Math.hypot(v.x,v.z);if(r<15||r>70)continue;if(v.y-H(v.x,v.z)>2.2)continue;occ.add(Math.floor(v.x)+','+Math.floor(v.z))}});
  return occ;
 }
 let jeton=0;
 function deco(E,nom,spots,rmin,R,W,H,opt){
  const RL=RULES[nom];if(!RL)return 0;
  const k=++jeton;E.userData.aaa=k;
  const det=opt&&opt.det>0?opt.det:1,ra=v=>typeof v==='string'?rmin+parseFloat(v):v;
  /* plage en combat : composition fixe (PLAGE) ; les objets posés au hasard évitent ses places */
  let sp=spots;
  if(nom==='plage'&&!W){const Z=plage(E,R,H,k);sp=(n,r0,r1,fn)=>{let a=0;const m=Math.max(1,Math.round(n*det));spots(n*3+8,r0,r1,(x,h,z,i)=>{if(a<m&&Z.libre(x,z))fn(x,h,z,a++)})}}
  RL.forEach(g=>{
   if(g.compo&&nom==='plage'&&!W)return;
   if(nom==='foret'&&!W&&g.o==='arbre')return;   /* lot m3d foret 20/12 : remplacés par les arbres d'env_hd.js */
   const pose=()=>{
    if(E.userData.aaa!==k)return;   /* décor reconstruit entre-temps : on n'ajoute rien à l'ancien */
    const e=ob[g.o];if(!e||!e.ok)return;
    const tel=PETIT?g.tel||1:1,n=Math.max(1,Math.round(g.n*tel)),sc=g.s||[1,1],L=[];
    let r0=ra(g.r[0]),r1=ra(g.r[1]);if(W){r0=Math.max(r0,rmin);r1=Math.max(r1,r0+2)}
    sp(n,r0,r1,(x,h,z)=>{const s=R(sc[0],sc[1]),q=Math.min(e.g.r,1.6)*s*.75,y=Math.min(h,H(x+q,z),H(x-q,z),H(x,z+q),H(x,z-q))-(g.d||0)*s,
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
 function suite(l){if(!l.length)return;if(window.__sceneUne){setTimeout(()=>suite(l),400);return}libre(()=>charge(l[0],()=>setTimeout(()=>suite(l.slice(1)),300)))}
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
 const AAA=window.AAA={coffre,deco,grotte,charge,ob,TYPES,OBJ,RULES,PETIT,PL,places:()=>derniere,ny:1};
})();
