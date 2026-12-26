/* Arène des Dragons — décors de la suite de la campagne (mondes 11 à 15, étapes 61 à 90).
   30 objets faits par Antigravity dans Blender : models/decors_campagne/dec_c6_*.glb … dec_c10_*.glb (6 par chapitre).
   Plan d'origine : graphisme/decors_campagne_plan.json (chapitres 6 à 10 d'Antigravity = mondes 11 à 15 du jeu).
   Les objets n'ont ni texture ni coordonnées de texture : une couleur, un métal, une rugosité et parfois une lueur par matière.

   Ce que ce fichier donne au jeu (une accroche dans buildEnv d'index.html, voir essais/patch_decors_campagne.py) :
     DecorsCampagne.pose(E, H, etape, {W, det}) : si l'étape est entre 61 et 90, pose les objets du chapitre autour de
       l'arène (combat) ou de la carte (W = carte de campagne). Ne dépend QUE du numéro d'étape ; toute autre étape,
       l'accueil, une fiche de dragon, un autre mode : rien n'est posé ni chargé.
       Les fichiers ne sont chargés qu'à la première entrée dans un de ces mondes ; s'ils arrivent après la construction
       du décor, ils sont posés tout de suite, SEULEMENT si le décor n'a pas été reconstruit entre-temps.
       Tous les objets d'un chapitre sont fusionnés en un maillage par matière (une dizaine de maillages par monde).
       Fichier ou objet manquant : on pose le reste, sans erreur. Ce fichier manquant : le jeu reste comme avant.
   Les places sont en coordonnées « caméra » (la caméra de combat est du côté z positif et regarde vers z négatif) :
   le groupe compense la rotation d'ambiance du décor (E.rotation.y), le relief est lu au bon endroit.
   Zone interdite : disque de l'arène (rayon 16,7), et tout ce qui est devant (z > -4) : rien n'est posé à moins de 19,5 du
   centre ni du côté de la caméra. */
(()=>{
 if(!window.THREE)return;
 const DIR='models/decors_campagne/';
 const PETIT=(window.matchMedia&&matchMedia('(pointer:coarse)').matches)||Math.min(screen.width,screen.height)<700;

 /* ======================= RÉGLAGES ======================= */
 const REG={
  r0:19.5,          // aucun objet à moins de cette distance du centre (bord du décor de l'arène agrandie : 19,4)
  zmax:-4,          // aucun objet du côté de la caméra au-delà de ce z (combat)
  carte:24,         // sur la carte de campagne, les places sont repoussées à au moins cette distance
  lueur:.45,        // force de lueur = force du fichier Blender × ce nombre (comme aaa.js)
  varie:.12,        // variation de clarté d'une copie à l'autre (0 = aucune)
  ciel:1            // multiplie le « mix » de l'éclairage de chaque chapitre (0 = éclairage du décor inchangé)
 };
 /* Un chapitre : base = décor du jeu qu'il reprend (contrôle seulement : on pose quand même si le décor diffère) ;
    ton = teinte qui multiplie toutes les couleurs (accorder à l'ambiance) ; lum = clarté globale ;
    ciel = éclairage du plan d'Antigravity, mélangé à celui du décor (mix 0 = rien, 1 = tout) : brouillard, lumière d'ambiance ;
    lave (facultatif) = réglage des parties lumineuses de ce chapitre : {lu: force de lueur (remplace REG.lueur),
      base: clarté de leur couleur propre (1 = inchangée), sat: saturation de la couleur de lueur (exposant, 1 = inchangée)}.
      Sert aux Forges : avec la lueur de base, le tone mapping ACES du jeu blanchit le magma en aplats crème ;
    o = objets (nom court -> fichier) ;
    p = places : [objet, x, z, échelle, orientation (null = tourné vers le centre ; nombre = radians, ajouté à cette orientation),
                  tel (1 = gardé sur téléphone), y (null = posé sur le relief ; nombre = hauteur fixe minimale), enfoncement]. */
 const CH={
  6:{base:'plage',ton:'#dfe8ee',lum:1.15,ciel:{mix:.3,fog:'#143448',hemi:'#33b8d9',sol:'#1c1a24'},
   o:{phare:'dec_c6_faux_phare',epave:'dec_c6_epave_proue',ancre:'dec_c6_ancre_geante',recif:'dec_c6_recif_corail',caisses:'dec_c6_caisses_ecailles',falaise:'dec_c6_falaise_vague'},
   p:[['falaise',4,-41,5.2,0,1,null,.3],['falaise',-31,-33,4.2,.4,0,null,.3],
      ['phare',-15,-27,3.2,0,1,null,.2],
      ['epave',21.5,-15,2.6,1.1,1,null,.35],
      ['ancre',-20,-9.5,1.9,.3,1,null,.15],
      ['recif',20.5,-8.5,2,-.3,1,null,.1],['recif',-24,-18,1.6,1,0,null,.1],
      ['caisses',-21,-13.5,1.7,.6,1,null,.05],['caisses',23.5,-21,1.4,-.4,0,null,.05]]},
  7:{base:'foret',ton:'#d6e2cc',lum:1.2,ciel:{mix:.3,fog:'#1a3822',hemi:'#48a852',sol:'#18140e'},
   o:{saule:'dec_c7_saule_moussu',chaudron:'dec_c7_chaudron_sorciere',champi:'dec_c7_champignons_geants',ponton:'dec_c7_ponton_bois',totem:'dec_c7_totem_marais',roseaux:'dec_c7_roseaux_brume'},
   p:[['saule',-15,-26,3.3,.2,1,null,.3],['saule',17,-28,3,-.4,0,null,.3],
      ['chaudron',-4,-25,2.2,0,1,null,.1],
      ['totem',21,-16,2.2,0,1,null,.1],
      ['champi',20,-9,2,-.4,1,null,.1],['champi',-23,-18,1.6,.7,0,null,.1],
      ['ponton',-20.5,-10.5,1.9,.25,1,null,.1],
      ['roseaux',-21,-14.5,1.8,.8,1,null,.05],['roseaux',23.5,-12.5,1.6,0,0,null,.05],['roseaux',8,-23,1.5,1.4,0,null,.05]]},
  8:{base:'glacier',ton:'#eef4fa',lum:1.05,ciel:{mix:.3,fog:'#78b8e6',hemi:'#73d6ff',sol:'#28364a'},
   o:{menhir:'dec_c8_menhir_glace',traineau:'dec_c8_traineau_nord',arche:'dec_c8_arche_stalactites',brasero:'dec_c8_brasero_nord',sapin:'dec_c8_sapin_neige',pics:'dec_c8_pics_givre'},
   p:[['pics',-24,-39,5.2,.15,1,null,.4],['pics',27,-41,4.6,-.3,0,null,.4],
      ['arche',0,-29,3.3,0,1,null,.3],
      ['sapin',16,-25,3.1,0,1,null,.3],['sapin',-13,-28,2.8,1,0,null,.3],['sapin',24,-15,2.5,2,0,null,.3],
      ['menhir',-21,-15,2.4,.35,1,null,.15],
      ['brasero',-19.8,-9,1.7,0,1,null,.05],
      ['traineau',20.5,-9.5,1.8,-.5,1,null,.05]]},
  9:{base:'volcan',ton:'#f0dcd0',lum:1.25,ciel:{mix:.3,fog:'#36140c',hemi:'#ff6a28',sol:'#22100c'},lave:{lu:.16,base:.3,sat:1.9},
   o:{enclume:'dec_c9_enclume_urgak',creuset:'dec_c9_creuset_magma',pilier:'dec_c9_pilier_chaines',fourneau:'dec_c9_fourneau_cheminee',ratelier:'dec_c9_ratelier_armes',muraille:'dec_c9_muraille_scories'},
   p:[['muraille',-25,-33,4.2,0,1,null,.3],['muraille',26,-32,4.2,0,0,null,.3],
      ['fourneau',15,-26,3.2,-.4,1,null,.2],['fourneau',-15,-28,2.9,.4,0,null,.2],
      ['enclume',-7,-23,2.3,.1,1,null,.05],
      ['creuset',-23,-17,2.1,.45,1,null,.1],
      ['pilier',20.5,-9.5,2,-.3,1,null,.1],['pilier',-21,-10,1.9,.3,0,null,.1],
      ['ratelier',21.5,-16.5,1.9,0,1,null,.05]]},
  10:{base:'cieux',ton:'#e4dcf0',lum:1.15,ciel:{mix:.3,fog:'#180c2e',hemi:'#8c42ff',sol:'#10081c'},
   o:{obelisque:'dec_c10_obelisque_sceau',portail:'dec_c10_portail_eclipse',colonne:'dec_c10_colonne_flottante',cristal:'dec_c10_cristal_vide',brasier:'dec_c10_brasier_ames',astrolabe:'dec_c10_astrolabe_sol'},
   /* le portail est décalé à gauche : en face (x = 0) il tombait juste derrière l'arche à colonnes du décor « cieux » (decors.js, [0,-16,5]) ;
      l'astrolabe est repoussé au-delà de 26 : les cristaux d'aaa.js sont posés au hasard entre 19,4 et 23,4 du centre */
   p:[['portail',-11,-33,3.8,0,1,0,.1],
      ['obelisque',-20,-24,3.1,.3,1,null,.15],['obelisque',16,-27,2.8,-.3,0,null,.15],
      ['colonne',21,-14.5,2.4,-.3,1,null,.1],
      ['astrolabe',10,-27.5,2.3,0,1,null,.05],
      ['cristal',-20,-9.5,1.9,.5,1,null,.1],['cristal',23.5,-19,1.6,1.4,0,null,.1],
      ['brasier',20,-8.5,1.8,0,1,null,.05],['brasier',-21.5,-15.5,1.6,0,0,null,.05]]}
 };
 const chapitre=st=>{st=+st||0;if(st<61||st>90)return 0;return 6+Math.floor((st-61)/6)};

 /* ======================= lecture des GLB ======================= */
 const ob={};   // fichier -> {ok, prims:[{p,n,i,m}]} ; m = {c:[r,g,b], me, ro, e:[r,g,b]|null, es}
 function charge(f,cb){
  const e=ob[f];
  if(e&&e.ok){cb(e);return}
  if(e){if(e.q)e.q.push(cb);return}
  if(!window.fetch||!window.TextDecoder){cb(null);return}
  const E=ob[f]={q:[cb]},fin=ok=>{const q=E.q;E.q=null;if(ok)E.ok=1;else delete ob[f];q.forEach(g=>{try{g(ok?E:null)}catch(x){}})};
  fetch(DIR+f+'.glb').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(ab=>{
   const dv=new DataView(ab);if(dv.getUint32(0,true)!==0x46546C67||dv.getUint32(4,true)!==2)throw 0;
   let o=12,J=null,B=-1;
   while(o+8<=ab.byteLength){const n=dv.getUint32(o,true),t=dv.getUint32(o+4,true);if(t===0x4E4F534A)J=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,o+8,n)));else if(t===0x004E4942)B=o+8;o+=8+n}
   if(!J||B<0||!J.nodes||!J.meshes||!J.accessors||!J.bufferViews)throw 0;
   const TY={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array},NB={SCALAR:1,VEC3:3};
   const acc=(i,type)=>{const a=J.accessors[i],v=a&&J.bufferViews[a.bufferView],T=a&&TY[a.componentType];
    if(!v||!T||a.type!==type||v.byteStride||a.sparse)throw 0;const d=B+(v.byteOffset||0)+(a.byteOffset||0),len=a.count*NB[type]*T.BYTES_PER_ELEMENT;
    if(d+len>ab.byteLength)throw 0;return new T(ab.slice(d,d+len))};
   const prims=[],M=new THREE.Matrix4(),NM=new THREE.Matrix3(),v3=new THREE.Vector3();
   const noeud=(k,parent)=>{const nd=J.nodes[k];if(!nd)return;const m=new THREE.Matrix4();
    if(nd.matrix)m.fromArray(nd.matrix);else m.compose(new THREE.Vector3().fromArray(nd.translation||[0,0,0]),new THREE.Quaternion().fromArray(nd.rotation||[0,0,0,1]),new THREE.Vector3().fromArray(nd.scale||[1,1,1]));
    const W=parent?parent.clone().multiply(m):m;
    if(nd.mesh!=null&&J.meshes[nd.mesh]){NM.getNormalMatrix(W);
     J.meshes[nd.mesh].primitives.forEach(pr=>{if((pr.mode!=null&&pr.mode!==4)||pr.indices==null||pr.attributes.POSITION==null||pr.attributes.NORMAL==null)return;
      const P=acc(pr.attributes.POSITION,'VEC3'),N=acc(pr.attributes.NORMAL,'VEC3'),I=acc(pr.indices,'SCALAR');
      if(N.length!==P.length)throw 0;for(let i=0;i<I.length;i++)if(I[i]*3>=P.length)throw 0;
      for(let i=0;i<P.length;i+=3){v3.set(P[i],P[i+1],P[i+2]).applyMatrix4(W);P[i]=v3.x;P[i+1]=v3.y;P[i+2]=v3.z;v3.set(N[i],N[i+1],N[i+2]).applyMatrix3(NM).normalize();N[i]=v3.x;N[i+1]=v3.y;N[i+2]=v3.z}
      const mt=(J.materials||[])[pr.material]||{},pb=mt.pbrMetallicRoughness||{},ef=mt.emissiveFactor,x=mt.extensions&&mt.extensions.KHR_materials_emissive_strength,
       c=pb.baseColorFactor||[.6,.6,.6,1],lum=ef&&(ef[0]+ef[1]+ef[2])>0;
      prims.push({p:P,n:N,i:I,m:{c:c.slice(0,3),me:pb.metallicFactor==null?1:pb.metallicFactor,ro:pb.roughnessFactor==null?1:pb.roughnessFactor,
       e:lum?ef.slice(0,3):null,es:lum?(x&&x.emissiveStrength||1):0}})})}
    (nd.children||[]).forEach(c=>noeud(c,W))};
   ((J.scenes&&J.scenes[J.scene||0]&&J.scenes[J.scene||0].nodes)||J.nodes.map((_,k)=>k)).forEach(k=>noeud(k,null));
   if(!prims.length)throw 0;
   E.prims=prims;fin(1);
  }).catch(()=>fin(0));
 }

 /* ======================= pose ======================= */
 let jeton=0;const etat={};
 const UP=new THREE.Vector3(0,1,0),M4=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),S3=new THREE.Vector3();
 const hsh=k=>{const v=Math.sin(k*12.9898+7.13)*43758.5453;return v-Math.floor(v)};
 /* places finales (coordonnées caméra) d'un chapitre */
 function places(C,W){
  const out=[];
  C.p.forEach((q,k)=>{if(PETIT&&!q[5])return;if(!C.o[q[0]])return;
   let x=q[1],z=q[2];const r=Math.hypot(x,z),rmin=W?REG.carte:REG.r0;
   if(r<rmin){const f=rmin/Math.max(r,.01);x*=f;z*=f}
   if(!W&&z>REG.zmax)return;
   out.push({f:C.o[q[0]],x,z,s:q[3],ry:Math.atan2(-x,-z)+(q[4]||0),y:q[6],d:q[7]||0,k})});
  return out;
 }
 /* clé de matière : mêmes réglages = même maillage */
 const cle=m=>m.c.map(v=>v.toFixed(3)).join(',')+'|'+m.me.toFixed(2)+'|'+m.ro.toFixed(2)+'|'+(m.e?m.e.map(v=>v.toFixed(3)).join(',')+'*'+m.es.toFixed(2):'');
 function construit(G,C,L){
  const seaux=new Map(),ton=new THREE.Color(C.ton||'#ffffff'),lv=C.lave||{},lu=lv.lu!=null?lv.lu:REG.lueur,lb=lv.base!=null?lv.base:1,ls=lv.sat||1;
  L.forEach(pl=>{const e=ob[pl.f];if(!e||!e.ok)return;
   Q.setFromAxisAngle(UP,pl.ry);M4.compose(V.set(pl.x,pl.y0,pl.z),Q,S3.set(pl.s,pl.s,pl.s));
   const NM=new THREE.Matrix3().getNormalMatrix(M4),cl=1+REG.varie*(hsh(pl.k*3.7+pl.x)*2-1);
   e.prims.forEach(pr=>{const k=cle(pr.m);let b=seaux.get(k);if(!b)seaux.set(k,b={m:pr.m,l:[]});b.l.push([pr,M4.clone(),NM,cl])})});
  const vv=new THREE.Vector3();let n=0;
  seaux.forEach(b=>{
   let nv=0,ni=0;b.l.forEach(([pr])=>{nv+=pr.p.length/3;ni+=pr.i.length});
   const P=new Float32Array(nv*3),N=new Float32Array(nv*3),VC=b.m.e?null:new Float32Array(nv*3),I=new(nv>65535?Uint32Array:Uint16Array)(ni);let vo=0,io=0;
   b.l.forEach(([pr,m,nm,cl])=>{const c=pr.p.length/3;
    for(let i=0;i<c;i++){const a=i*3,o=(vo+i)*3;vv.set(pr.p[a],pr.p[a+1],pr.p[a+2]).applyMatrix4(m);P[o]=vv.x;P[o+1]=vv.y;P[o+2]=vv.z;
     vv.set(pr.n[a],pr.n[a+1],pr.n[a+2]).applyMatrix3(nm).normalize();N[o]=vv.x;N[o+1]=vv.y;N[o+2]=vv.z;
     if(VC){const w=cl*(.9+.1*Math.sin(pr.p[a]*7.3+pr.p[a+1]*4.1)*Math.sin(pr.p[a+2]*6.7+pr.p[a+1]*3.3));// Occlusion au pied et patine des faces hautes, calculees au chargement.
      const rise=Math.min(1,Math.max(0,(P[o+1]-m.elements[13])*.65));
      const top=Math.max(0,vv.y),shade=w*(.72+.28*rise*(2-rise)+.09*top);
      VC[o]=shade*(.94+.09*top);VC[o+1]=shade;VC[o+2]=shade*(1.05-.075*top)}}
    for(let k=0;k<pr.i.length;k++)I[io+k]=pr.i[k]+vo;io+=pr.i.length;vo+=c});
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));
   if(VC)g.setAttribute('color',new THREE.BufferAttribute(VC,3));g.setIndex(new THREE.BufferAttribute(I,1));g.computeBoundingSphere();
   const mm=b.m,col=new THREE.Color(mm.c[0],mm.c[1],mm.c[2]).multiply(ton).multiplyScalar((C.lum||1)*(mm.e?lb:1));
   const mat=new THREE.MeshStandardMaterial({color:col,metalness:Math.min(mm.me,.85),roughness:Math.max(mm.ro,.25),vertexColors:!!VC,envMapIntensity:.6,
    emissive:mm.e?new THREE.Color(Math.pow(mm.e[0],ls),Math.pow(mm.e[1],ls),Math.pow(mm.e[2],ls)):0,emissiveIntensity:mm.e?mm.es*lu:0,side:THREE.DoubleSide});
   const o=new THREE.Mesh(g,mat);o.castShadow=!mm.e;o.receiveShadow=!mm.e;o.userData.dcamp=b.l.length;G.add(o);n++});
  return n;
 }
 /* éclairage du plan d'Antigravity, mélangé à celui du décor (mix = 0 : rien) */
 function ciel(C,T3){
  const c=C.ciel,k=(c&&c.mix||0)*REG.ciel;if(!(k>0)||!T3||!T3.scene)return;
  const sc=T3.scene,mx=(col,h)=>{if(col&&col.lerp)col.lerp(new THREE.Color(h),k)};
  if(sc.fog&&c.fog){const f=new THREE.Color(c.fog).convertLinearToSRGB();sc.fog.color.lerp(f,k);if(sc.background&&sc.background.isColor)sc.background.copy(sc.fog.color)}
  if(T3.hemi){if(c.hemi)mx(T3.hemi.color,c.hemi);if(c.sol)mx(T3.hemi.groundColor,c.sol)}
 }
 function pose(E,H,etape,o){
  const k=++jeton;if(E&&E.userData)E.userData.dcamp=k;
  const ch=chapitre(etape),C=CH[ch];if(!C||!E||typeof H!=='function')return 0;
  o=o||{};const W=!!o.W,ry=E.rotation?E.rotation.y:0;
  const G=new THREE.Group();G.name='decors_campagne';G.rotation.y=-ry;E.add(G);
  const L=places(C,W),cs=Math.cos(ry),sn=Math.sin(ry);
  L.forEach(pl=>{   /* relief lu dans le repère du décor (tourné de ry) */
   const xl=pl.x*cs-pl.z*sn,zl=pl.x*sn+pl.z*cs;let h;try{h=H(xl,zl)}catch(x){h=0}
   if(!isFinite(h))h=0;
   /* objet large : on prend le point le plus bas autour, pour qu'il ne flotte pas sur une pente */
   const q=pl.s*.8;try{h=Math.min(h,H(xl+q,zl),H(xl-q,zl),H(xl,zl+q),H(xl,zl-q))}catch(x){}
   pl.y0=(pl.y!=null?Math.max(pl.y,h):h)-pl.d*pl.s});
  const fic=[...new Set(L.map(p=>p.f))];let att=fic.length;
  etat.etape=etape;etat.ch=ch;etat.W=W;etat.places=L.length;etat.poses=0;
  const fait=()=>{if(E.userData.dcamp!==k||G.parent!==E){etat.saute=(etat.saute||0)+1;return}
   try{etat.poses=construit(G,C,L)}catch(x){etat.erreur=String(x)}};
  fic.forEach(f=>charge(f,()=>{if(!--att)fait()}));
  if(!W){ciel(C,o.T3);
   /* viewClear(env) d'index.html reprend le décor tel quel quand T3.envName === envKey(env) (fiche d'un dragon ouverte juste après
      un combat de campagne) : on marque le nom pour qu'il soit reconstruit, sans objets ni teinte de brouillard. */
   if(o.T3&&typeof o.T3.envName==='string'&&!/#dc$/.test(o.T3.envName))o.T3.envName+='#dc'}
  return 1;
 }
 window.DecorsCampagne={pose,etat,chapitre,CH,REG,charge,ob};
})();
