/* Ennemis 3D réalistes & distincts (Arène des Dragons — Three.js r128).
   Fichier 100 % autonome, chargé par <script src="ennemis_3d.js"> : sans lui, buildHuman d'origine prend le relais.
   Remplace les silhouettes « bonhomme de neige / Playmobil » par 10 archétypes anatomiques sculptés :
     - Gobelin de meute (voûté, grandes oreilles pointues, nez crochu, harnais cuir, dague crantée)
     - Archer gobelin / Chasseur (cape à capuche, carquois à flèches, grand arc recourbé)
     - Brute à bouclier (colosse massif, épaulière à pointes, bouclier-porte de mine, gourdin ferré)
     - Mâchefer / Contremaître (seigneur de guerre en armure, couronne/casque cornu, cœur de forge, marteau colossal)
     - Chaman des os / Nécro / Mage / Prêtresse (robe longue multicouche, coiffe crâne/cornes, bâton runique à orbe)
     - Tambour de guerre / Souffleur de forge (gros tambour sanglé + baguettes OU soufflet dorsal + lance ardente)
     - Chevalier / Paladin / Lancier / Sentinelle (armure de plates complète, heaume à panache, écu héraldique, épée longue)
     - Forban / Harpon (tricorne à plume, manteau long de pirate, ceinturon, sabre d'abordage / harpon barbelé)
     - Squelette (véritable anatomie osseuse : crâne + mâchoire, colonne, 5 côtes courbes, bassin, os longs, suaire)
     - Golem (blocs de basalte taillés en lévitation autour d'un cœur cristallin ardent, poings colossaux) */
(()=>{
 'use strict';
 let E=null;

 function mkRockTex(){
  return (E&&E.rockMaps)?E.rockMaps():{col:null,nrm:null};
 }

 function detectArchetype(L,c){
  const id=String((c&&c.id)||'').toLowerCase();
  const hat=L.hat||'bare';
  if(L.golem||id==='golem')return 'golem';
  if(hat==='skull'||id==='squelette')return 'skeleton';
  if(id==='cv_roi'||id==='cv_contre')return 'warlord';
  if(id==='cv_brute')return 'brute';
  if(id==='cv_chaman'||id==='necro'||id==='mage'||id==='pretresse'||(hat==='hood'&&L.wp==='staff'))return 'mystic';
  if(id==='cv_archer'||id==='chasseur')return 'archer';
  if(id==='cv_tambour'||id==='cv_soufflet')return 'specialist';
  if(id==='cv_gobelot'||id==='gobelin')return 'goblin';
  if(hat==='hat'||id==='forban'||id==='harpon')return 'pirate';
  if(L.arm||hat==='helm'||id==='chevalier'||id==='paladin'||id==='lancier'||id==='sentinelle')return 'knight';
  if(id==='assassin'||hat==='hood'||hat==='band')return 'assassin';
  return 'knight';
 }

 function build(L,team,mul=1,c=null){
  if(window.Boss3D&&Boss3D.detectTitanId&&Boss3D.detectTitanId(L,c))return Boss3D.build(L,team,mul,c);
  if(!E||!window.THREE)return null;
  const T3=E.T3,TG=E.TG,mergeGeo=E.mergeGeo,sph=E.sph,lumpy=E.lumpy,BM=E.BM,TEAMC=E.TEAMC;
  const V3=THREE.Vector3,PI=Math.PI,G=()=>new THREE.Group();
  const v=(x,y,z)=>new V3(x,y,z),UP=new V3(0,1,0);

  const arch=detectArchetype(L,c);
  const id=String((c&&c.id)||'').toLowerCase();
  const mats=[];
  const size=(L.size||1)*mul;
  const T=L.thick||1,W=Math.sqrt(T);
  const rk=mkRockTex();

  const M=(col,o)=>{
   const m=new THREE.MeshStandardMaterial(Object.assign({color:col,roughness:.74,metalness:.06,envMapIntensity:.85},o||{}));
   m.userData.e=m.emissive.clone();
   mats.push(m);
   return m;
  };
  const MET={metalness:.86,roughness:.28,envMapIntensity:1.35};
  const IRON=M('#2d313a',{metalness:.84,roughness:.36,envMapIntensity:1.25});
  const STEEL=M('#cfd6e0',MET);
  const GOLD=M(L.c3||'#d8a838',{metalness:.82,roughness:.30,envMapIntensity:1.35});
  const LEATH=M('#3b2518',{roughness:.84,metalness:.04});
  const DARK=M('#15131b',{roughness:.78,metalness:.08});
  const WOOD=M('#4e321d',{roughness:.86,metalness:.02});
  const BONE=M('#d8ceb8',{roughness:.68,metalness:.02});

  const isArm=(arch==='knight'||arch==='warlord'||L.arm);
  const isGol=(arch==='golem');
  const A=M(L.c,isGol?{map:rk.col,normalMap:rk.nrm,roughness:.92}:isArm?MET:{roughness:.82});
  const C2=M(L.c2||'#44332a',{roughness:.84,side:THREE.DoubleSide});
  const C3=M(L.c3||'#d8a440',isGol?{emissive:L.c3||'#ff8833',emissiveIntensity:1.6,roughness:.25}:{metalness:.74,roughness:.34,envMapIntensity:1.25});
  const isGob=(arch==='goblin'||arch==='archer'||arch==='brute'||arch==='warlord'||arch==='specialist'||id.startsWith('cv_'));
  const SK=M(arch==='skeleton'?'#dfd6c0':isGob?(L.skin||'#5c7a42'):(L.skin||'#c69572'),{roughness:.72});

  const bk=new Map();
  const put=(par,mat,g)=>{
   const k=par.uuid+mat.uuid;
   let b=bk.get(k);
   if(!b)bk.set(k,b={par,mat,gs:[]});
   b.gs.push(g);
  };
  const obj=(g,m,par,p,sc,rx=0,ry=0,rz=0)=>put(par,m,TG(g,p.x,p.y,p.z,sc?sc[0]:1,sc?sc[1]:1,sc?sc[2]:1,rx,ry,rz));
  const box=(w,h,d,m,p,par,rx=0,ry=0,rz=0)=>obj(new THREE.BoxGeometry(w,h,d),m,par,p,null,rx,ry,rz);
  const cyl=(rTop,rBot,h,segs,m,p,par,sc,rx=0,ry=0,rz=0)=>obj(new THREE.CylinderGeometry(rTop,rBot,h,segs),m,par,p,sc,rx,ry,rz);
  const cone=(r,h,segs,m,p,par,sc,rx=0,ry=0,rz=0)=>obj(new THREE.ConeGeometry(r,h,segs),m,par,p,sc,rx,ry,rz);
  const rock=(r,m,p,par,sc)=>obj(lumpy(new THREE.IcosahedronGeometry(r,1),.22,2.4,r*11),m,par,p,sc);
  const limb=(a,b,r1,r2,m,par,segs=8)=>{
   const d=new V3().subVectors(b,a),len=Math.max(.02,d.length());
   const g=new THREE.CylinderGeometry(r2,r1,len,segs,1);
   g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP,d.normalize())));
   g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
   put(par,m,g);
  };
  const glow=(col,sc,p,par,op=.75)=>{
   const sp=new THREE.Sprite(new THREE.SpriteMaterial({toneMapped:false,map:T3.glowTex,color:col,blending:THREE.AdditiveBlending,transparent:true,opacity:op,depthWrite:false}));
   sp.scale.setScalar(sc);sp.position.copy(p);par.add(sp);
  };

  // Hiérarchie rig 100 % identique à buildHuman pour compatibilité totale avec idleAnim / attaques / Nen
  const outer=G(),inner=G(),fig=G(),body=G(),bi=G(),head=G();
  const by=(arch==='goblin'||arch==='archer'||arch==='specialist')?.86:(arch==='brute'||arch==='warlord')?1.12:1.05;
  outer.add(inner);inner.add(fig);fig.add(body);body.add(bi);
  fig.scale.setScalar(size);
  body.position.set(0,by,0);
  bi.position.set(0,-by,0);

  // Posture voûtée pour gobelins/assassins, droite et imposante pour chevaliers/seigneurs/golems
  if(arch==='goblin'||arch==='assassin')bi.rotation.x=.22;
  else if(arch==='brute')bi.rotation.x=.14;

  const ch=G();ch.position.set(0,by+.55,0);bi.add(ch);
  const torsoW=(arch==='brute'||arch==='warlord'||arch==='golem')?1.32:(arch==='goblin'||arch==='skeleton')?.78:1.0;
  const torsoH=(arch==='goblin'||arch==='archer'||arch==='specialist')?.68:(arch==='golem'||arch==='warlord')?.96:.82;
  const shY=by+torsoH+.10;
  const shX=(arch==='brute'||arch==='warlord'||arch==='golem')?.54*W:(arch==='goblin'||arch==='skeleton')?.34*W:.42*W;

  // ==================== 1. TORSE & ARMURE ANATOMIQUE ====================
  if(arch==='skeleton'){
   // Bassin osseux + colonne vertébrale + 5 paires de côtes courbes + clavicules
   box(.34,.14,.18,BONE,v(0,by+.02,0),fig);
   limb(v(0,by+.06,-.03),v(0,shY,-.03),.042,.038,BONE,bi,6);
   for(let r=0;r<5;r++){
    const ry=by+.24+r*.12,rw=.22+Math.sin((r/4)*PI)*.06;
    obj(new THREE.TorusGeometry(rw,.022,5,14),BONE,bi,v(0,ry,.02),[1.05,1,.72],PI/2);
   }
   box(.05,.46,.04,BONE,v(0,by+.52,.15),bi); // sternum
   box(.58,.05,.06,BONE,v(0,shY-.02,0),bi);  // clavicules
   // Lambeaux de suaire sombre
   box(.36,.42,.22,C2,v(0,by-.14,0),fig);
  }else if(arch==='golem'){
   // Cœur cristallin en lévitation + blocs de basalte taillés autour
   const core=new THREE.Mesh(new THREE.OctahedronGeometry(.26*T,0),new THREE.MeshBasicMaterial({toneMapped:false,color:L.c3||'#ff9933'}));
   core.position.set(0,by+.48,0);bi.add(core);
   glow(L.c3||'#ff9933',1.15,core.position,bi,.72);
   rock(.34*T,A,v(0,by+.04,0),fig,[1.25,.65,.9]);
   rock(.42*T,A,v(-.24*W,by+.62,.04),bi,[.95,1.05,.82]);
   rock(.42*T,A,v( .24*W,by+.62,.04),bi,[.95,1.05,.82]);
   rock(.34*T,A,v(0,by+.78,-.12),bi,[1.35,.8,.75]);
   // Épaulières monolithes
   [-1,1].forEach(s=>{
    rock(.26*T,A,v(s*(shX+.06),shY+.08,0),bi,[1.2,.95,1.05]);
    const cr=new THREE.Mesh(new THREE.OctahedronGeometry(.08),new THREE.MeshBasicMaterial({toneMapped:false,color:L.c3||'#ff9933'}));
    cr.position.set(s*(shX+.08),shY+.26,0);bi.add(cr);
   });
  }else{
   // Torse sculpté en V (taille fine -> poitrine large) + plastron + ceinturon + tassettes
   cyl(.31*torsoW*W,.19*torsoW*W,torsoH,8,A,v(0,by+torsoH*.5,0),bi,[1.18,1,.72]);
   // Plastron sculpté en relief
   box(.44*torsoW*W,torsoH*.46,.22*W,isArm?STEEL:C2,v(0,by+torsoH*.64,.09),bi,-.08);
   // Ceinturon + boucle métallique
   cyl(.22*torsoW*W,.23*torsoW*W,.12,10,LEATH,v(0,by+.08,0),bi,[1.2,1,.82]);
   box(.12,.11,.08,GOLD,v(0,by+.08,.20*W),bi);
   // Jupe / robe longue pour mystiques, tassettes d'armure pour chevaliers/seigneurs, pagne pour gobelins
   if(arch==='mystic'){
    cyl(.23*W,.48*W,.92,10,C2,v(0,by-.42,0),fig,[1.08,1,.92]);
    box(.18,.88,.06,C3,v(0,by-.40,.28*W),fig,-.18); // étole frontale
   }else if(arch==='pirate'){
    // Pans de manteau long de pirate ouverts devant
    [-1,1].forEach(s=>box(.22,.68,.18,C2,v(s*.22,by-.28,-.04),fig,.06,0,s*-.12));
    box(.38,.12,.26,C3,v(0,by+.06,0),bi); // écharpe de taille
   }else if(arch==='knight'||arch==='warlord'){
    // Tassettes blindées latérales + tabard
    [-1,1].forEach(s=>box(.18,.34,.24,A,v(s*.24*W,by-.14,0),fig,0,0,s*-.18));
    box(.24,.52,.05,C2,v(0,by-.22,.20*W),fig,-.08);
    if(arch==='warlord'){
     // Cœur de forge incandescent sur le plastron de Mâchefer
     const fc=new THREE.Mesh(new THREE.OctahedronGeometry(.11),new THREE.MeshBasicMaterial({toneMapped:false,color:'#ff6a18'}));
     fc.position.set(0,by+torsoH*.62,.24*W);bi.add(fc);
     glow('#ff6a18',.65,fc.position,bi,.75);
    }
   }else{
    // Pagne cuir / harnais en bandoulière
    box(.32,.26,.22,LEATH,v(0,by-.10,0),fig);
    box(.08,torsoH*1.05,.28,LEATH,v(0,by+torsoH*.52,.02),bi,0,0,.48);
   }
   // Épaulières sculptées distinctes par classe
   [-1,1].forEach(s=>{
    if(arch==='knight'||arch==='warlord'){
     cyl(.18*W,.22*W,.18,8,arch==='warlord'?IRON:C3,v(s*(shX+.04),shY+.04,0),bi,[1.15,1,1.05],0,0,s*-.28);
     if(arch==='warlord')cone(.055,.28,6,GOLD,v(s*(shX+.12),shY+.22,0),bi,null,0,0,s*-.45);
    }else if(arch==='brute'){
     if(s<0){cyl(.24*W,.28*W,.22,8,IRON,v(s*(shX+.05),shY+.05,0),bi,[1.2,1,1.1],0,0,.35);cone(.06,.30,6,STEEL,v(s*(shX+.16),shY+.24,0),bi,null,0,0,.55)}
     else cyl(.16*W,.18*W,.14,8,LEATH,v(s*(shX+.02),shY,0),bi);
    }else if(arch==='mystic'){
     box(.24,.10,.26,C3,v(s*(shX+.04),shY+.04,0),bi,0,0,s*-.22);
    }else if(arch==='pirate'){
     cyl(.14*W,.16*W,.10,8,C2,v(s*shX,shY,0),bi);
     box(.14,.04,.16,GOLD,v(s*(shX+.04),shY+.07,0),bi); // épaulette dorée
    }else{
     cyl(.12*W,.14*W,.10,8,LEATH,v(s*shX,shY,0),bi);
    }
   });
  }

  // ==================== 2. COU & TÊTE SCULPTÉE PAR ARCHÉTYPE ====================
  const nk=[G(),G(),G()];
  nk[0].position.set(0,shY+.04,0);bi.add(nk[0]);nk[0].add(nk[1]);nk[1].add(nk[2]);
  head.position.set(0,.22,0);nk[2].add(head);
  limb(v(0,-.04,0),v(0,.12,0),.07,.065,arch==='skeleton'?BONE:SK,nk[0],6);

  if(arch==='golem'){
   rock(.28,A,v(0,.04,0),head,[1.15,1.05,1.0]);
   box(.26,.06,.06,DARK,v(0,.06,.24),head);
  }else if(arch==='skeleton'){
   // Crâne anatomique + pommettes + mâchoire inférieure distincte
   obj(new THREE.IcosahedronGeometry(.19,1),BONE,head,v(0,.06,-.01),[.94,1.06,1.02]);
   box(.16,.09,.12,BONE,v(0,-.08,.07),head);
   [-1,1].forEach(s=>box(.065,.055,.05,DARK,v(s*.068,.06,.165),head));
   box(.035,.045,.04,DARK,v(0,-.01,.18),head); // fosse nasale
  }else if(isGob){
   // Tête gobeline anguleuse + nez crochu + GRANDES OREILLES POINTUES !
   obj(new THREE.IcosahedronGeometry(.19,1),SK,head,v(0,.03,0),[.98,.92,1.05]);
   cone(.055,.20,5,SK,v(0,.01,.22),head,null,PI/2+.22,0,0); // nez crochu
   [-1,1].forEach(s=>{
    cone(.065,.34,5,SK,v(s*.24,.06,-.02),head,null,0,0,s*(-PI/2+.28)); // grandes oreilles pointues !
   });
   if(arch==='warlord'){
    // Casque/couronne de fer cornu de Mâchefer
    cyl(.21,.22,.16,8,IRON,v(0,.12,0),head);
    [-1,1].forEach(s=>cone(.06,.34,6,GOLD,v(s*.20,.26,.02),head,null,.18,0,s*-.48));
    cone(.045,.26,5,GOLD,v(0,.30,.08),head,null,.25,0,0);
   }else if(arch==='archer'){
    // Capuche pointue d'archer
    cone(.25,.38,7,C2,v(0,.14,-.08),head,null,-.45,0,0);
   }else if(arch==='brute'){
    // Casque de mineur en fer boulonné
    cyl(.22,.24,.15,8,IRON,v(0,.11,0),head);
    box(.06,.16,.28,IRON,v(0,.18,0),head);
   }else if(arch==='mystic'){
    // Coiffe chamanique à crâne & ramures d'os
    obj(new THREE.IcosahedronGeometry(.15,1),BONE,head,v(0,.18,.04),[1.1,.8,1.1]);
    [-1,1].forEach(s=>cone(.045,.36,5,BONE,v(s*.18,.32,-.02),head,null,-.15,0,s*-.42));
   }
  }else if(arch==='knight'){
   // Heaume médiéval à visière fente + crête/panache
   cyl(.19,.20,.28,8,A,v(0,.04,0),head,[.95,1,1.08]);
   box(.24,.055,.06,DARK,v(0,.05,.19),head);
   box(.04,.22,.05,C3,v(0,.01,.205),head);
   cone(.06,.48,6,C2,v(0,.30,-.12),head,[.45,1,1.7],-.58,0,0);
  }else if(arch==='pirate'){
   // Visage + bandeau + grand tricorne de pirate + plume
   obj(new THREE.IcosahedronGeometry(.185,1),SK,head,v(0,.02,0),[.92,1.04,.98]);
   cyl(.38,.40,.05,3,DARK,v(0,.16,0),head,[1.08,1,1.18],0,PI,0);
   cyl(.16,.21,.18,8,DARK,v(0,.24,0),head);
   cone(.045,.42,5,C2,v(.16,.40,-.06),head,null,-.42,0,-.22);
   box(.16,.08,.04,DARK,v(0,-.11,.17),head); // barbe sombre
  }else if(arch==='mystic'||arch==='assassin'){
   // Capuche mystique profonde + masque d'ombre
   obj(new THREE.IcosahedronGeometry(.21,1),C2,head,v(0,.04,-.03),[1.0,1.08,1.12]);
   cone(.20,.38,7,C2,v(0,.20,-.16),head,null,-.88,0,0);
   box(.22,.20,.10,DARK,v(0,.02,.13),head);
  }

  // Yeux lumineux expressifs
  const eyes=G();
  eyes.position.set(0,.05,arch==='golem'?.27:isGob?.18:.185);
  head.add(eyes);
  const eyeCol=L.eye||(isGob?'#ffe135':arch==='skeleton'?'#7cffd4':'#ffae33');
  const eyeM=new THREE.MeshBasicMaterial({toneMapped:false,color:eyeCol});
  [-1,1].forEach(s=>{
   const em=new THREE.Mesh(sph(arch==='golem'?.042:.026,8,6),eyeM);
   em.position.set(s*.068,0,0);eyes.add(em);
   glow(eyeCol,arch==='golem'?.32:.18,v(s*.068,0,.02),eyes,.68);
  });
  const jaw=G();head.add(jaw);

  // ==================== 3. BRAS ARTICULÉS + ARMES & BOUCLIERS RÉALISTES ====================
  let handR,sn;
  const armLen1=(arch==='brute'||arch==='warlord'||arch==='golem')?.46:(arch==='goblin')?.36:.42;
  const armLen2=armLen1*.95;
  const armMat=arch==='skeleton'?BONE:isGol?A:isArm?A:C2;
  const foreMat=arch==='skeleton'?BONE:isGol?A:isArm?STEEL:SK;

  const mkArm=s=>{
   const g=G(),k=G();
   g.position.set(s*shX,shY,0);
   const rA=arch==='skeleton'?.034:arch==='golem'?.14*T:.082*torsoW;
   limb(v(0,0,0),v(0,-armLen1,0),rA,rA*.86,armMat,g,8);
   k.position.set(0,-armLen1,0);g.add(k);g.k=k;
   limb(v(0,0,0),v(0,-armLen2,.06),rA*.86,rA*.72,foreMat,k,8);
   // Gantelet / poing
   if(arch==='golem')rock(.18*T,A,v(0,-armLen2-.08,.07),k,[1.1,1.0,1.15]);
   else box(.11*torsoW,.12*torsoW,.13*torsoW,isArm?STEEL:arch==='skeleton'?BONE:LEATH,v(0,-armLen2-.04,.07),k);

   if(s>0){
    handR=new THREE.Object3D();handR.position.set(0,-armLen2-.04,.14);k.add(handR);
    sn=new THREE.Object3D();sn.position.set(0,-armLen2-.04,.32);k.add(sn);

    // ARMES SPÉCIFIQUES PAR ARCHÉTYPE !
    if(arch==='warlord'){
     // Marteau de forge colossal incandescent (Mâchefer) / Pioche géante (Contremaître)
     cyl(.04,.045,1.85,8,WOOD,v(0,-armLen2+.25,.55),k,null,PI/2-.22,0,0);
     box(.34,.36,.58,IRON,v(0,-armLen2+.48,1.32),k,-.22);
     const ember=new THREE.Mesh(new THREE.BoxGeometry(.36,.16,.44),new THREE.MeshBasicMaterial({toneMapped:false,color:'#ff6a14'}));
     ember.position.set(0,-armLen2+.48,1.32);ember.rotation.x=-.22;k.add(ember);
     glow('#ff6a14',.85,ember.position,k,.75);
    }else if(arch==='brute'){
     // Gourdin de guerre ferré à pointes
     cyl(.045,.035,1.25,8,WOOD,v(0,-armLen2,.56),k,null,PI/2,0,0);
     cyl(.14,.08,.52,8,IRON,v(0,-armLen2,1.05),k,null,PI/2,0,0);
     for(let p=0;p<4;p++){const a=p*PI/2;cone(.035,.14,5,STEEL,v(Math.cos(a)*.14,-armLen2+Math.sin(a)*.14,1.08),k,null,0,0,a-PI/2)}
    }else if(arch==='goblin'||arch==='assassin'){
     // Dague / surin cranté de gobelin
     box(.05,.035,.18,LEATH,v(0,-armLen2-.02,.12),k);
     cone(.055,.68,4,STEEL,v(0,-armLen2-.02,.52),k,[.5,1,1],PI/2,0,0);
    }else if(arch==='mystic'||L.wp==='staff'){
     // Bâton runique noueux + orbe/crâne lumineux en lévitation
     cyl(.032,.038,2.15,7,WOOD,v(0,.22,.14),k);
     const orb=new THREE.Mesh(new THREE.OctahedronGeometry(.14,0),new THREE.MeshBasicMaterial({toneMapped:false,color:L.c3||'#9b59ff'}));
     orb.position.set(0,1.36,.14);k.add(orb);
     glow(L.c3||'#9b59ff',.85,orb.position,k,.82);
     sn.position.set(0,1.36,.24);
    }else if(arch==='archer'){
     // Flèche lumineuse prête à tirer
     cyl(.018,.018,.88,6,WOOD,v(0,-armLen2,.42),k,null,PI/2,0,0);
     cone(.042,.16,4,STEEL,v(0,-armLen2,.88),k,null,PI/2,0,0);
    }else if(arch==='pirate'){
     if(L.wp==='spear'||id==='harpon'){
      cyl(.028,.028,2.15,7,WOOD,v(0,-armLen2,.55),k,null,PI/2,0,0);
      cone(.065,.36,5,STEEL,v(0,-armLen2,1.72),k,null,PI/2,0,0);
     }else{
      // Sabre d'abordage recourbé + garde dorée
      box(.04,.09,.96,STEEL,v(0,-armLen2+.02,.62),k,-.08);
      obj(new THREE.TorusGeometry(.11,.02,6,12),GOLD,k,v(0,-armLen2,.14),null,0,PI/2,0);
     }
    }else if(arch==='specialist'){
     // Baguette de tambour ou lance de forge ardente
     cyl(.03,.035,1.25,7,WOOD,v(0,-armLen2,.48),k,null,PI/2,0,0);
     const tip=new THREE.Mesh(sph(.11,8,6),new THREE.MeshBasicMaterial({toneMapped:false,color:id==='cv_soufflet'?'#ff6614':'#e6c88a'}));
     tip.position.set(0,-armLen2,1.12);k.add(tip);
     if(id==='cv_soufflet')glow('#ff6614',.65,tip.position,k,.8);
    }else if(L.wp==='spear'){
     cyl(.028,.028,2.35,7,WOOD,v(0,-armLen2,.55),k,null,PI/2,0,0);
     cone(.065,.36,5,STEEL,v(0,-armLen2,1.82),k,null,PI/2,0,0);
    }else{
     // Épée longue forgée à double tranchant + garde croisée
     box(.055,.028,1.18,STEEL,v(0,-armLen2,.72),k);
     box(.30,.055,.055,GOLD,v(0,-armLen2,.14),k);
     box(.07,.07,.09,GOLD,v(0,-armLen2,-.04),k);
    }
   }else{
    // MAIN GAUCHE : BOUCLIERS / ARC / TAMBOUR !
    if(arch==='brute'){
     // Énorme bouclier porte de mine en bois ferré + clous
     box(.68,1.15,.09,WOOD,v(-.10,-armLen2+.12,.22),k,0,-.18,0);
     box(.72,.12,.11,IRON,v(-.10,-armLen2+.48,.23),k,0,-.18,0);
     box(.72,.12,.11,IRON,v(-.10,-armLen2-.24,.23),k,0,-.18,0);
     cone(.08,.20,5,STEEL,v(-.10,-armLen2+.12,.32),k,null,PI/2,0,0);
    }else if(arch==='archer'){
     // Grand arc recourbé en main gauche
     obj(new THREE.TorusGeometry(.52,.028,6,14,PI*1.15),WOOD,k,v(0,-armLen2,.16),null,0,PI/2,-PI*.58);
    }else if(L.shield||arch==='knight'||arch==='skeleton'){
     // Écu héraldique biseauté (chevalier) ou fissuré (squelette)
     box(.52,.68,.06,arch==='skeleton'?WOOD:A,v(-.06,-armLen2+.14,.18),k,0,-.15,0);
     box(.56,.08,.07,GOLD,v(-.06,-armLen2+.44,.19),k,0,-.15,0);
     box(.10,.16,.09,GOLD,v(-.06,-armLen2+.14,.22),k,0,-.15,0);
    }
   }
   bi.add(g);return g;
  };
  const armL=mkArm(-1),armR=mkArm(1);

  // Accessoires dorsaux / frontaux uniques : Carquois (archer), Tambour sanglé (tambour), Soufflet (souffleur)
  if(arch==='archer'){
   cyl(.09,.07,.62,8,LEATH,v(-.16,by+torsoH*.58,-.24),bi,null,.18,0,.35);
   for(let f=0;f<3;f++)cone(.035,.16,4,C3,v(-.24+f*.05,by+torsoH*.92,-.26),bi,null,.18,0,.35);
  }else if(id==='cv_tambour'){
   cyl(.28,.28,.34,12,WOOD,v(0,by+.16,.34),bi,null,.28,0,0);
   cyl(.26,.26,.04,12,BONE,v(0,by+.32,.39),bi,null,.28,0,0);
  }else if(id==='cv_soufflet'){
   box(.42,.48,.24,IRON,v(0,by+torsoH*.55,-.28),bi);
   const co=new THREE.Mesh(sph(.14,8,6),new THREE.MeshBasicMaterial({toneMapped:false,color:'#ff6a14'}));
   co.position.set(0,by+torsoH*.84,-.28);bi.add(co);
  }

  // ==================== 4. JAMBES ARTICULÉES + BOTTES / GRÈVES ====================
  const legX=(arch==='brute'||arch==='warlord'||arch==='golem')?.22*W:.16*W;
  const legL1=by*.50,legL2=by*.48;
  const legMat=arch==='skeleton'?BONE:isGol?A:isArm?A:C2;
  const bootMat=arch==='skeleton'?BONE:isGol?A:isArm?STEEL:LEATH;

  const mkLeg=s=>{
   const g=G(),k=G();
   g.position.set(s*legX,by,0);
   const rL=arch==='skeleton'?.038:arch==='golem'?.16*T:.10*torsoW;
   limb(v(0,0,0),v(0,-legL1,.03),rL,rL*.84,legMat,g,8);
   k.position.set(0,-legL1,.03);g.add(k);g.k=k;
   limb(v(0,0,0),v(0,-legL2,-.02),rL*.84,rL*.72,bootMat,k,8);
   box(.16*torsoW,.11,.32*W,bootMat,v(0,-legL2-.02,.07),k);
   fig.add(g);return g;
  };
  const legL=mkLeg(-1),legR=mkLeg(1);

  // ==================== 5. CAPE DYNAMIQUE & ASSEMBLAGE ====================
  const tsg=[];
  const wantCape=L.cape||arch==='knight'||arch==='warlord'||arch==='mystic'||arch==='assassin';
  for(let k=0;k<3;k++){
   const g=G();g.position.set(0,k?-.38:shY-.04,k?0:-.22);
   (k?tsg[k-1]:bi).add(g);tsg.push(g);
   if(wantCape){
    const p=new THREE.PlaneGeometry((.66+k*.14)*torsoW,.42,2,1);
    p.translate(0,-.21,0);
    put(g,C2,p);
   }
  }
  const wing0=()=>{const g=G(),h=G();g.add(h);g.h=h;g.rotation.order='YXZ';bi.add(g);return g};
  const wingL=wing0(),wingR=wing0();

  bk.forEach(b=>{
   const o=new THREE.Mesh(b.gs.length>1?mergeGeo(b.gs):b.gs[0],b.mat);
   o.castShadow=o.receiveShadow=true;
   b.par.add(o);
  });

  const blob=new THREE.Mesh(new THREE.CircleGeometry(.92*size,20),new THREE.MeshBasicMaterial({toneMapped:false,map:T3.glowTex,color:'#000000',transparent:true,opacity:.55,depthWrite:false}));
  blob.rotation.x=-PI/2;blob.position.y=.03;outer.add(blob);
  const base=new THREE.Mesh(new THREE.RingGeometry(1.06,1.15,48),BM(TEAMC[team],.7));
  base.rotation.x=-PI/2;base.position.y=.04;outer.add(base);
  const bub=new THREE.Mesh(sph(1.7*size,18,14),BM('#8fd0ff',.18));
  bub.position.set(0,1.3*size,0);bub.visible=false;outer.add(bub);
  const halo=new THREE.Group();halo.position.y=3*size;outer.add(halo);halo.visible=false;
  for(let k=0;k<3;k++){
   const o=new THREE.Mesh(new THREE.OctahedronGeometry(.13),new THREE.MeshBasicMaterial({toneMapped:false,color:'#ffe14d'}));
   o.position.set(Math.cos(k*2.1)*.45,0,Math.sin(k*2.1)*.45);halo.add(o);
  }

  return{
   neck:nk[0],nsg:nk,tsg,outer,inner,fig,body,by,head,armL,armR,legL,legR,
   kn:[armL.k,armR.k,legL.k,legR.k],handR,eyes,jaw,sn,tail:tsg[0],wingL,wingR,wh:[wingL.h,wingR.h],
   ch,blob,mats,bub,halo,base,size,fly:0,fk:1,tk:0,ly:0,ph:Math.random()*6,hum:1,arch
  };
 }

 window.Ennemis3D={
  init(ctx){E=ctx},
  build,
  detectArchetype
 };
})();
