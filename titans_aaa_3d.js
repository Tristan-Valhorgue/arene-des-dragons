/* Arène des Dragons — les 5 Titans : matière, souffle, poids, taille (window.TitansAAA3D)
   AFFICHAGE SEUL : aucune règle, aucune durée du jeu n'est changée ici.
   Refait pour les Titans « à squelette » (models/creatures2/ti_*.glb, posés par creatures.js) :
   1. matière   : un seul programme pour les cinq (clé « creat2|ti1 »). La lueur peinte respire lentement, zone par zone, monte à la
                  charge du cataclysme ; centre plus chaud ; plaques humides ; lumière à travers les membranes ; pieds plus sombres.
                  Aucun contour lumineux : le liseré ne vient plus que du ciel.
   2. ce qui sort du corps : 72 grains au plus par Titan (fumée et braises, brume et gouttes, spores et feuilles, poussière et rayons,
                  ombre et étoiles aspirées), une seule matière pour tous. Ils partent de vrais points de la peau (là où elle luit).
   3. poids     : respiration ample, appui qui change, tête et cou en retard, queue et ailes qui traînent, attaques avec élan,
                  impact et retour lent, jamais décollé du sol, sort de terre au lieu de tomber du ciel.
   4. taille    : hauteur voulue par Titan (REG.*.h), à l'affichage seulement.
   Plus d'anneaux, de cerceaux, d'obélisques ni de contours néon. L'ancien Titan (models/titans_aaa) ne sert que si le nouveau manque.
   Contrat : dress(tid,bi,cl,mats) ancien modèle ; dressV2(m,peau,matiere,id,e) nouveau ; attente(m,id) pendant le chargement ;
   etat(m,{…}) combat ; taille(m,mode) ; geste(u,nom,B) élan d'une attaque ; plaques(m,on) carapace ; step(t,dt) à chaque image. */
(function () {
  'use strict';
  if (!window.THREE) return;
  const T = THREE, PI = Math.PI, V3 = T.Vector3;
  const U_T = { value: 0 }, ACTIFS = [];
  const PETIT = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches), NB = PETIT ? 48 : 72;
  const CALME = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const borne = (x, a, b) => x < a ? a : x > b ? b : x, doux = x => { x = borne(x, 0, 1); return x * x * (3 - 2 * x); };
  /* hasard à part : jamais Math.random (contrôles à hasard figé) */
  let GR = 90210; const alea = () => { GR = (Math.imul(GR, 1664525) + 1013904223) >>> 0; return GR / 4294967296; }, entre = (a, b) => a + (b - a) * alea();

  /* h : hauteur du sommet du modèle à l'écran, en unités du monde [PC, téléphone couché, Antre]
     lum : force de la lueur peinte ; ao : force de l'ombre des creux (1,55 pour tous les autres modèles) ; hum : plaques humides ; mb : lumière à travers les membranes ; rim : reste du liseré (ciel)
     pier : assombrit la pierre seule, pas la lave (la lumière du Volcan la délavait)
     tete : tête relevée (négatif) en combat, teteA dans l'Antre (caméra au ras du sol) ; vis : angle dont la tête est sculptée tournée vers +x (elle regarde la caméra du combat) ; visA : rotation du cou qui la remet de face dans l'Antre
     sol : hauteur sur laquelle le bas s'assombrit ; r : durée d'une respiration (s) ; amp : ampleur de la vie */
  const REG = {
    ti_gorgefonte: { h: [8.2, 8.7, 8.4], dr: .6, ch: [.36, .14, .2, .1], c: '#ff5a1c', chaud: '#ff9c3c', lum: 1.1, ao: 1.3, pier: .95, tete: -.16, teteA: .15, vis: .66, visA: -.6, hum: 0, mb: 0, rim: .5, sol: 1.1, r: 5.0, amp: 1, pous: '#7a4a30' },
    ti_ondulame: { h: [7.9, 7.8, 8.8], ch: [.12, .3, .04, .36], lev: .4, c: '#2a9fd0', chaud: '#c8f6ff', lum: 2.1, ao: 1.2, hum: .85, mb: .8, rim: .5, sol: .8, r: 5.8, amp: 1, pous: '#8fa3ad' },
    ti_sylvorne: { h: [9.0, 9.4, 9.2], dr: .35, ch: [-.08, .36, .22, .26], c: '#8bbf4a', chaud: '#f3ffb8', lum: 2.4, ao: 1.15, hum: .18, mb: .7, rim: .5, sol: .9, r: 4.7, amp: .9, pous: '#6d6448' },
    ti_aurelith: { h: [8.2, 8.9, 8.8], dr: .35, ch: [.08, .34, .2, .26], c: '#e8a93a', chaud: '#fff3cf', lum: 1.0, ao: 1.25, pier: .84, hum: .1, mb: .95, rim: .4, sol: .8, r: 4.9, amp: 1, pous: '#cbbfa4' },
    ti_noctherax: { h: [8.2, 9.2, 8.8], ch: [.1, .32, .2, .26], c: '#8a5cff', chaud: '#e8dcff', lum: 2.1, ao: 1.15, hum: .25, mb: .85, rim: .6, sol: .9, r: 5.4, amp: 1, pous: '#4b4456' }
  };

  /* ==================== 1. MATIÈRE ==================== */
  const BRUIT = 'float tiBr(vec3 p){return .5+.25*(sin(p.x*1.7+sin(p.y*2.3+p.z))+sin(p.z*1.9+sin(p.x*1.3+p.y*1.1)));}\n';
  const LU = ' totalEmissiveRadiance += emissiveColor.rgb * ( diffuse.r + diffuse.g + diffuse.b ) / 3.0;';
  /* l'éclair du coup reçu suit la matière et les bords : le corps ne devient plus une silhouette unie */
  const LU2 = ` totalEmissiveRadiance *= .1 + .9 * dot( diffuseColor.rgb, vec3( .4 ) ) + .55 * pow( 1. - saturate( dot( normal, normalize( vViewPosition ) ) ), 2. );
 float tiE = max( emissiveColor.r, max( emissiveColor.g, emissiveColor.b ) );
 float tiZ = .5 + .9 * smoothstep( .2, .85, tiBr( vTi.xyz * 1.3 + vec3( 0., -uTiT * .21, uTiT * .08 ) ) );
 vec3 tiC = emissiveColor.rgb * mix( .45, 1.12, smoothstep( .04, .55, tiE ) );
 tiC = mix( tiC, uTiH * tiE * 1.15, smoothstep( .3, 1., tiE ) * clamp( .22 + .5 * uTiG.y, 0., .85 ) );
 totalEmissiveRadiance += ( tiC * ( uTiG.x * tiZ + uTiG.y ) * ( 1. - .88 * tiKr ) + uTiH * vec3( .8, .28, .08 ) * tiKb * uTiK * .55 ) * ( diffuse.r + diffuse.g + diffuse.b ) / 3.0;`;
  const RIM = 'totalEmissiveRadiance += crRim.rgb * crRim.a * rimF';
  const RIM2 = 'totalEmissiveRadiance += crRim.rgb * crRim.a * rimF * smoothstep( -.15, .85, dot( normal, ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz ) )';
  const MEMB = `
#if NUM_DIR_LIGHTS > 0
 totalEmissiveRadiance += diffuseColor.rgb * directionalLights[ 0 ].color * ( vTm * uTiM.x * saturate( .25 - dot( normal, directionalLights[ 0 ].direction ) ) );
#endif
`;
  function rempl(s, a, b) { if (s.indexOf(a) < 0) { console.warn('titans_aaa_3d.js : repère absent du programme', a.slice(0, 60)); return s; } return s.replace(a, () => b); }
  function matiere(mat, id, v) {
    if (mat.userData.ti) return; mat.userData.ti = 1;
    const R = REG[id], prev = mat.onBeforeCompile, cle = mat.customProgramCacheKey, li = mat.userData.li || [1, .85, .7, .35];
    v.uG = { value: new T.Vector2(R.lum, 0) }; v.uM = { value: new T.Vector4(R.mb, R.hum, 0, R.pier || 1) }; v.uH = { value: new T.Color(R.chaud) }; v.uS = { value: R.sol }; v.uK = { value: 0 };
    if (R.ao) mat.aoMapIntensity = R.ao;
    const k0 = cle.call(mat);
    mat.onBeforeCompile = function (s, r) {
      prev.call(this, s, r);
      s.uniforms.uTiT = U_T; s.uniforms.uTiG = v.uG; s.uniforms.uTiM = v.uM; s.uniforms.uTiH = v.uH; s.uniforms.uTiS = v.uS; s.uniforms.uTiK = v.uK;
      if (s.uniforms.crRim) s.uniforms.crRim.value.w = li[3] * R.rim;
      s.vertexShader = 'attribute float aMb;\nvarying vec4 vTi;\nvarying float vTm;\n' + rempl(s.vertexShader, '#include <project_vertex>',
        '#include <project_vertex>\n vTi = vec4( position, ( modelMatrix * vec4( transformed, 1. ) ).y );\n vTm = aMb;');
      let f = s.fragmentShader;
      f = rempl(f, '#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= uTiM.w * mix( .42, 1., smoothstep( -.05, uTiS, vTi.w ) );\n float tiN = tiBr( vTi.xyz * 2.1 ) * .55 + tiBr( vTi.zxy * 5.7 ) * .3 + tiBr( vTi.yzx * 13. ) * .15, tiKr = smoothstep( .0, .07, uTiK * 1.12 - tiN ), tiKb = tiKr * ( 1. - smoothstep( .07, .2, uTiK * 1.12 - tiN ) );\n diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .03, .026, .025 ) + diffuseColor.rgb * .1, tiKr * .92 );');
      f = rempl(f, '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n { float tiW = uTiM.y * smoothstep( .3, .72, tiBr( vTi.xyz * 2.6 + vec3( 0., uTiT * .12, 0. ) ) );\n roughnessFactor *= 1. - .62 * tiW; diffuseColor.rgb *= 1. - .18 * tiW;\n roughnessFactor = mix( roughnessFactor, .12, uTiM.z ); metalnessFactor = mix( metalnessFactor, .9, uTiM.z ); }');
      f = rempl(f, LU, LU2); f = rempl(f, RIM, RIM2);
      f = rempl(f, '#include <lights_physical_fragment>', MEMB + '#include <lights_physical_fragment>');
      s.fragmentShader = 'uniform float uTiT, uTiS, uTiK;\nuniform vec2 uTiG;\nuniform vec4 uTiM;\nuniform vec3 uTiH;\nvarying vec4 vTi;\nvarying float vTm;\n' + BRUIT + f;
    };
    mat.customProgramCacheKey = () => k0 + '|ti1';
    mat.needsUpdate = true;
  }
  /* part de membrane de chaque sommet (aile, voile) : creatures.js met le dos des membranes après la moitié droite, puis tout en miroir */
  function membranes(geo, e) {
    if (geo.attributes.aMb) return;
    const n = geo.attributes.position.count, A = new Uint8Array(n), mb = e && e.x && e.x.membrane;
    if (mb && e.x.miroir) { const nh = n / 2, nm = mb[3], v0 = mb[2], d = nh - nm; for (let k = 0; k < nm; k++) A[v0 + k] = A[d + k] = A[nh + v0 + k] = A[nh + d + k] = 255; }
    geo.setAttribute('aMb', new T.BufferAttribute(A, 1, true));
  }

  /* ==================== 2. POINTS DE DÉPART SUR LA PEAU ==================== */
  function reserve(L, x, n, max) { if (L.length < max) L.push(x); else { const k = alea() * n | 0; if (k < max) L[k] = x; } }
  function ancres(e, geo) {
    if (e.ti) return e.ti;
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, uv = geo.attributes.uv, J = geo.attributes.skinIndex.array, W = geo.attributes.skinWeight.array, n = P.length / 3;
    const ku = uv.normalized ? (uv.array.BYTES_PER_ELEMENT === 1 ? 255 : 65535) : 1; let D = null; const S = 256;
    if (e.im && e.im.lum) try { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); const CV = window.Compact && Compact.vue; x.drawImage(CV ? CV(e.im.lum) : e.im.lum, 0, 0, S, S);   /* sans consommer l'image déjà décodée : elle sert ensuite à la carte graphique */
      D = x.getImageData(0, 0, S, S).data; } catch (err) { D = null; }
    const ys = []; let H = 0; for (let i = 0; i < n; i += 7) ys.push(P[i * 3 + 1]); ys.sort((a, b) => a - b);
    const bas = ys[ys.length * .004 | 0]; H = ys[Math.min(ys.length - 1, ys.length * .9985 | 0)]; const h = H - bas;
    const A = { bas, haut: H, chaud: [], dessus: [], dessous: [], tout: [], poit: null, pied: [1e9, -1e9, 1e9, -1e9] }, c = [0, 0, 0, 0], poids = [0, 0, 0, 0];
    for (let i = 0; i < n; i += 4) {   /* un sommet sur quatre suffit : 340 points au plus sont gardés */
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], ny = N[i * 3 + 1], q = (y - bas) / h; let b = 0; for (let k = 1; k < 4; k++) if (W[i * 4 + k] > W[i * 4 + b]) b = k;
      const a = { b: J[i * 4 + b], x: x + N[i * 3] * .02, y: y + ny * .02, z: z + N[i * 3 + 2] * .02, q }; let l = 0;
      if (D) { const u = uv.array[i * 2] / ku, w = uv.array[i * 2 + 1] / ku, o = ((borne(w - Math.floor(w), 0, .9999) * S | 0) * S + (borne(u - Math.floor(u), 0, .9999) * S | 0)) * 4; l = Math.max(D[o], D[o + 1], D[o + 2]) / 255; }
      if (l > .3) { reserve(A.chaud, a, ++c[0], 90); if (z > 0 && Math.abs(x) < .16 * h && q > .25 && q < .75) { const p = l * (.2 + Math.max(0, N[i * 3 + 2])); poids[0] += p * x; poids[1] += p * y; poids[2] += p * z; poids[3] += p; } }
      if (ny > .5 && q > .42) reserve(A.dessus, a, ++c[1], 70);
      if (ny < -.35 && q > .3) reserve(A.dessous, a, ++c[2], 70);
      if (!(i % 5)) reserve(A.tout, a, ++c[3], 90);
      if (q < .1) { const F = A.pied; F[0] = Math.min(F[0], x); F[1] = Math.max(F[1], x); F[2] = Math.min(F[2], z); F[3] = Math.max(F[3], z); }
    }
    if (poids[3] > .5) A.poit = { x: 0, y: poids[1] / poids[3], z: poids[2] / poids[3] + .12 };
    if (!A.chaud.length) A.chaud = A.tout; if (!A.dessus.length) A.dessus = A.tout; if (!A.dessous.length) A.dessous = A.tout;
    return e.ti = A;
  }

  /* ==================== 3. LES GRAINS (une seule matière) ==================== */
  const U_H = { value: 720 };
  /* aD : taille (monde), genre (0 fumée, 1 point chaud, 2 goutte, 3 feuille, 4 rayons), tour, opacité du fond (0 = lumière ajoutée, 1 = matière opaque) */
  const MAT = new T.ShaderMaterial({
    uniforms: { uH: U_H }, transparent: true, depthWrite: false, premultipliedAlpha: true,
    vertexShader: `attribute vec4 aD;attribute vec4 aC;uniform float uH;varying vec4 vC;varying vec3 vD;
void main(){vC=aC;vD=aD.yzw;vec4 mv=modelViewMatrix*vec4(position,1.);
 gl_PointSize=aC.a>.002?clamp(aD.x*uH*projectionMatrix[1][1]/max(.6,-mv.z),1.,420.):0.;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `precision mediump float;varying vec4 vC;varying vec3 vD;
void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p),a=0.;if(vC.a<.002)discard;
 if(vD.x<.5){if(r>1.)discard;float n=sin(p.x*3.1+vD.y+sin(p.y*2.7+vD.y*1.7))*sin(p.y*3.4-vD.y*1.3+sin(p.x*2.1-vD.y));float k=1.-r;a=k*k*(3.-2.*k)*(.62+.5*n);}
 else if(vD.x<1.5){if(r>1.)discard;a=pow(1.-r,2.6)*1.5;}
 else if(vD.x<2.5){a=smoothstep(1.,.15,length(vec2(p.x*4.2,p.y)));}
 else if(vD.x<3.5){float c=cos(vD.y),s=sin(vD.y);vec2 q=vec2(c*p.x-s*p.y,s*p.x+c*p.y);q.y*=2.1+1.5*sin(vD.y*2.3);a=smoothstep(.95,.8,length(q));}
 else{if(r>1.)discard;float g=atan(p.y,p.x),f=.5+.5*sin(g*5.+vD.y*1.3+sin(g*2.-vD.y)*1.4),e=.5+.5*sin(g*8.-vD.y*.9);a=pow(1.-r,1.7)*(.3+.7*f*f*(.4+.6*e));}
 a=clamp(a,0.,1.)*vC.a;gl_FragColor=vec4(vC.rgb*a,a*vD.z);}`
  });
  MAT.dispose = () => { };   /* partagée par tous les Titans, gardée toute la visite */
  function nuage(m) {
    const g = new T.BufferGeometry(), at = (k, n) => { const a = new T.BufferAttribute(new Float32Array(NB * n), n); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    const n = { p: at('position', 3), d: at('aD', 4), c: at('aC', 4), L: [], i: 1, acc: {} };
    for (let i = 0; i < NB; i++) n.L.push({ on: 0 });
    const o = n.o = new T.Points(g, MAT); o.frustumCulled = false; o.renderOrder = 4; o.userData.sansPaquet = true; o.name = 'ti_grains';
    o.matrixAutoUpdate = false; o.updateMatrixWorld = function () { this.matrixWorld.identity(); }; o.raycast = () => { };
    o.onBeforeRender = r => { const t = r.getRenderTarget(); U_H.value = (t ? t.height : r.domElement.height) * .5; };
    m.outer.add(o); return n;
  }
  const _c1 = new T.Color(), _c2 = new T.Color(), COUL = {};
  const coul = c => COUL[c] || (COUL[c] = new T.Color(c));
  /* o : {g genre, t0,t1 taille au début / à la fin, vie, a opacité, f fond, c0,c1 couleurs, v [x,y,z], gr pesanteur, fr freinage, tb remous, vers cible, sol} */
  function grain(n, x, y, z, o, place) {
    let k = place; if (k == null) { k = -1; for (let j = 0; j < NB - 1; j++) { const q = 1 + (n.i + j) % (NB - 1); if (!n.L[q].on) { k = q; break; } } if (k < 0) return null; n.i = k; }
    const L = n.L[k]; L.on = 1; L.o = o; L.t = 0; L.but = null; L.vie = o.vie * entre(.75, 1.25); L.x = x; L.y = y; L.z = z; { const s = n.s || 1; L.vx = o.v[0] * s; L.vy = o.v[1] * s; L.vz = o.v[2] * s; L.k = entre(.75, 1.25) * s; } L.r = alea() * 6.28; L.vr = entre(-1, 1); return L;
  }
  function avance(n, dt) {
    const p = n.p.array, d = n.d.array, c = n.c.array; let vif = 0;
    for (let i = 0; i < NB; i++) {
      const L = n.L[i]; if (!L.on) { if (c[i * 4 + 3]) c[i * 4 + 3] = 0; continue; }
      const o = L.o; L.t += dt; let q = L.t / L.vie;
      if (q >= 1) { L.on = 0; c[i * 4 + 3] = 0; continue; } vif++;
      const f = Math.max(0, 1 - (o.fr || 0) * dt); L.vx *= f; L.vy = L.vy * f - (o.gr || 0) * dt; L.vz *= f;
      if (o.tb) { L.vx += Math.sin(L.t * 2.3 + L.r) * o.tb * dt; L.vy += Math.sin(L.t * 3.1 + L.r * 2) * o.tb * .4 * dt; L.vz += Math.cos(L.t * 1.9 + L.r * 1.7) * o.tb * dt; }
      if (L.but) { const w = q * q * 9 * dt; L.x += (L.but.x - L.x) * Math.min(1, w); L.y += (L.but.y - L.y) * Math.min(1, w); L.z += (L.but.z - L.z) * Math.min(1, w); }
      L.x += L.vx * dt; L.y += L.vy * dt; L.z += L.vz * dt;
      if (o.sol && L.y < .06) { if (o.g === 2) { L.on = 0; c[i * 4 + 3] = 0; continue; } L.y = .06; if (L.vy < 0) L.vy = 0; }
      p[i * 3] = L.x; p[i * 3 + 1] = L.y; p[i * 3 + 2] = L.z;
      d[i * 4] = (o.t0 + (o.t1 - o.t0) * Math.sqrt(q)) * L.k; d[i * 4 + 1] = o.g; d[i * 4 + 2] = L.r + L.t * (o.vr || .35) * (o.g === 4 ? 1 : L.vr); d[i * 4 + 3] = o.f;
      const a = coul(o.c0), b = coul(o.c1 || o.c0), e = Math.min(1, q * (o.cv || 1)); c[i * 4] = a.r + (b.r - a.r) * e; c[i * 4 + 1] = a.g + (b.g - a.g) * e; c[i * 4 + 2] = a.b + (b.b - a.b) * e;
      c[i * 4 + 3] = o.a * Math.min(1, q * 7) * (1 - doux((q - .45) / .55)) * (L.f == null ? 1 : L.f);
    }
    n.p.needsUpdate = n.d.needsUpdate = n.c.needsUpdate = true; n.o.visible = vif > 0;
  }
  const M4 = new T.Matrix4(), _a = new V3(), _b = new V3(), _q = new T.Quaternion();
  function monde(v, a, out) { const s = v.peau.skeleton; M4.multiplyMatrices(s.bones[a.b].matrixWorld, s.boneInverses[a.b]); return out.set(a.x, a.y, a.z).applyMatrix4(M4); }
  const un = L => L[alea() * L.length | 0];
  /* débit irrégulier : `r` grains par seconde en moyenne, par bouffées */
  function debit(v, k, r, dt, f) { const A = v.n.acc; if (!A[k]) A[k] = entre(0, 1); const w = .55 + .9 * Math.pow(.5 + .5 * Math.sin(v.t * .83 + k.length * 1.7 + Math.sin(v.t * .37) * 2.2), 1.6); A[k] += r * w * dt * (window.Fluide && Fluide.bas && Fluide.bas() ? .45 : PETIT ? .62 : 1); let n = 0; while (A[k] >= 1 && n++ < 4) { A[k] -= entre(.6, 1.4); f(); } if (A[k] > 1) A[k] = 0; }
  /* grain qui reste : son âge ne bouge pas, ses rayons tournent lentement (20 pi : retour exact du dessin, et petit angle pour les cartes graphiques en 16 bits) */
  function tient(L, dt) { L.t = .2 * L.vie; L.r = (L.r + .22 * dt) % 62.8319; }
  const SOUFFLE = {
    ti_gorgefonte(v, A, dt, K) {
      debit(v, 'fumee', 5.5 * (1 + .5 * K), dt, () => { const a = monde(v, un(alea() < .6 ? A.dessus : A.chaud), _a); grain(v.n, a.x, a.y, a.z, { g: 0, t0: .5, t1: 2.3, vie: 3.2, a: .30, f: .85, c0: '#a4522a', c1: '#2f2825', cv: 4, v: [entre(-.15, .15), entre(.55, 1.05), entre(-.15, .15)], fr: .25, tb: .5 }); });
      debit(v, 'braise', 8 * (1 + 1.4 * K), dt, () => { const a = monde(v, un(A.chaud), _a); grain(v.n, a.x, a.y, a.z, { g: 1, t0: .17, t1: .06, vie: 1.9, a: 1, f: 0, c0: '#ffc46a', c1: '#ff3d0c', v: [entre(-.4, .4), entre(.5, 1.5), entre(-.4, .4)], gr: -.55, fr: .6, tb: 2.4 }); });
    },
    ti_ondulame(v, A, dt, K) {
      debit(v, 'brume', 3.6 * (1 + .7 * K), dt, () => { const a = monde(v, un(A.tout), _a), g = Math.atan2(a.z - v.m.outer.position.z, a.x - v.m.outer.position.x); grain(v.n, a.x, Math.max(.35, a.y * .32), a.z, { g: 0, t0: 1.0, t1: 3.1, vie: 4.2, a: .20, f: .55, c0: '#b9d2de', c1: '#7f98a6', v: [Math.cos(g) * .35, -.1, Math.sin(g) * .35], fr: .2, tb: .25, sol: 1 }); });
      debit(v, 'goutte', 7 * (1 + 1.2 * K), dt, () => { const a = monde(v, un(A.dessous), _a); grain(v.n, a.x, a.y, a.z, { g: 2, t0: .2, t1: .26, vie: 1.4, a: .85, f: .35, c0: '#dff4ff', v: [0, -.1, 0], gr: 8.5, sol: 1 }); });
    },
    ti_sylvorne(v, A, dt, K) {
      debit(v, 'spore', 5.5 * (1 + 1.2 * K), dt, () => { const a = monde(v, un(alea() < .5 ? A.dessus : A.chaud), _a); grain(v.n, a.x, a.y, a.z, { g: 1, t0: .1, t1: .15, vie: 4.6, a: .85, f: 0, c0: '#f0ffb4', c1: '#9cc451', v: [entre(-.2, .2), entre(.05, .4), entre(-.2, .2)], fr: .4, tb: .8 }); });
      debit(v, 'feuille', 1.5 * (1 + K), dt, () => { const a = monde(v, un(A.dessus), _a); grain(v.n, a.x, a.y, a.z, { g: 3, t0: .26, t1: .24, vie: 4.8, a: .95, f: 1, c0: un(['#8d9a3c', '#b08a34', '#6f8a3a', '#c29a44']), v: [entre(-.2, .2), .1, entre(-.2, .2)], gr: .55, fr: .7, tb: 2.1, vr: 2.2, sol: 1 }); });
    },
    ti_aurelith(v, A, dt, K) {
      debit(v, 'poussiere', 7 * (1 + 1.5 * K), dt, () => { const a = monde(v, un(A.chaud), _a); grain(v.n, a.x, a.y, a.z, { g: 1, t0: .13, t1: .08, vie: 3.4, a: .9, f: 0, c0: '#fff0c0', c1: '#e0a040', v: [entre(-.25, .25), entre(.1, .5), entre(-.25, .25)], fr: .5, tb: .7 }); });
      const p = poitrine(v, A, _a); let L = v.n.L[0]; if (!L.on) L = grain(v.n, p.x, p.y, p.z, { g: 4, t0: 1, t1: 1, vie: 1, a: 1, f: 0, c0: '#ffdc94', v: [0, 0, 0], vr: .22 }, 0);
      if (L) { tient(L, dt); L.x = p.x; L.y = p.y; L.z = p.z; L.k = (3.4 + 2.6 * K) * v.ech * (v.sc ? v.m.outer.scale.y : 1); L.f = v.vif * (.15 + .1 * v.br + .5 * K); }
    },
    ti_noctherax(v, A, dt, K) {
      debit(v, 'ombre', 6 * (1 + .5 * K), dt, () => { const a = monde(v, un(alea() < .6 ? A.dessous : A.tout), _a); grain(v.n, a.x, a.y, a.z, { g: 0, t0: .6, t1: 2.1, vie: 2.6, a: .42, f: 1, c0: '#120a20', c1: '#0a0612', v: [entre(-.2, .2), -.55, entre(-.2, .2)], gr: .35, fr: .3, tb: .4, sol: 1 }); });
      debit(v, 'etoile', 5 * (1 + 2.6 * K), dt, () => { const p = poitrine(v, A, _a), g = alea() * 6.28, r = entre(2.4, 4.2) * v.ech, y = entre(.3, 3.4) * v.ech; const L = grain(v.n, p.x + Math.cos(g) * r, y + p.y * .25, p.z + Math.sin(g) * r, { g: 1, t0: .16, t1: .07, vie: 2.1, a: 1, f: 0, c0: '#d9c8ff', c1: '#8a5cff', v: [-Math.sin(g) * .9, 0, Math.cos(g) * .9], fr: .2 }); if (L) L.but = { x: p.x, y: p.y, z: p.z }; });
    }
  };
  function poitrine(v, A, out) { const m = v.m, b = m.ch && m.ch.parent || m.body, s = v.peau.skeleton, i = s.bones.indexOf(b); if (A.poit && i >= 0) return monde(v, { b: i, x: A.poit.x, y: A.poit.y, z: A.poit.z }, out); m.ch.getWorldPosition(out); m.outer.getWorldDirection(_b); return out.addScaledVector(_b, .5 * v.ech); }
  /* poussière du sol soulevée autour d'un point (impact, pas, sortie de terre) */
  function poussiere(v, x, z, n, r, force, coul, al) {
    if (!v.n) return; const c = coul || REG[v.id].pous;
    for (let i = 0; i < n; i++) { const g = alea() * 6.28, q = entre(.3, 1) * r; grain(v.n, x + Math.cos(g) * q, .15, z + Math.sin(g) * q, { g: 0, t0: .5, t1: 1.9 + .8 * force, vie: 1.3 + .5 * force, a: al || .34, f: .8, c0: c, c1: c, v: [Math.cos(g) * 1.6 * force, entre(.3, .9) * force, Math.sin(g) * 1.6 * force], fr: 1.7, tb: .4 }); }
  }

  /* ==================== 4. LE POIDS ==================== */
  /* décalage ajouté le temps de calculer la matrice : le jeu ne le voit jamais (même principe que creatures.js et vie_mouvement.js) */
  function accroche(o) {
    if (!o) return null; if (o._ti) return o._ti;
    const d = o._ti = { x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, s: 0 }, f = o.updateMatrix;
    o.updateMatrix = function () {
      if (!d.x && !d.y && !d.z && !d.px && !d.py && !d.pz && !d.s) return f.call(this);
      const r = this.rotation, p = this.position, e = this.scale, x = r.x, y = r.y, z = r.z, a = p.x, b = p.y, c = p.z, sx = e.x, sy = e.y, sz = e.z;
      r.set(x + d.x, y + d.y, z + d.z); p.set(a + d.px, b + d.py, c + d.pz); if (d.s) e.set(sx * (1 + d.s), sy * (1 + d.s * .7), sz * (1 + d.s * 1.3));
      f.call(this); r.set(x, y, z); p.set(a, b, c); if (d.s) e.set(sx, sy, sz);
    };
    return d;
  }
  /* ressort : renvoie le retard (valeur montrée - valeur du jeu) */
  function suit(v, k, but, w, z, dt) { let s = v.r[k]; if (!s) s = v.r[k] = { s: but, v: 0 }; const n = Math.max(1, Math.ceil(dt / .012)), h = dt / n; for (let i = 0; i < n; i++) { s.v += ((but - s.s) * w * w - 2 * z * w * s.v) * h; s.s += s.v * h; } return s.s - but; }

  /* élan (A) puis coup (F) de chaque attaque ; ms : du départ à l'impact (mêmes durées que boss_attaques_3d.js)
     b corps [x,y,z], n cou (par segment), ny, h tête [x,y,z], j mâchoire, r / l bras ou patte avant [x,y,z], rk / lk coude, w racine d'aile, o main d'aile ouverte, py hauteur du corps */
  const GESTES = {
    titan_gorgefonte_forge: { ms: 440, m: 1, A: { b: [-.3, 0, 0], r: [-2.45, 0, -.2], l: [-2.45, 0, .2], rk: .55, lk: .55, h: [-.28, 0, 0], j: .35, py: .04 }, F: { b: [.55, 0, 0], r: [-.95, 0, -.1], l: [-.95, 0, .1], rk: .1, lk: .1, h: [.1, 0, 0], j: .5, py: -.12 } },
    titan_gorgefonte_catapulte: { ms: 330, m: 0, A: { b: [-.18, -.5, 0], r: [.75, 0, .25], rk: 1.0, l: [-.5, 0, 0], h: [0, .4, 0], j: .1 }, F: { b: [.34, .3, 0], r: [-1.9, 0, -.1], rk: .1, l: [.3, 0, 0], h: [0, -.25, 0], j: .45, py: -.05 } },
    titan_ondulame_abyssal: { ms: 480, m: 1, A: { b: [-.22, 0, 0], n: -.15, h: [.32, 0, 0], j: .5, r: [.2, 0, 0], l: [.2, 0, 0] }, F: { b: [.2, 0, 0], n: .2, h: [-.12, 0, 0], j: .4, py: -.05 } },
    titan_ondulame_vague: { ms: 400, m: 0, A: { b: [-.1, .3, 0], n: -.1, ny: .16, h: [.14, 0, 0], j: .2 }, F: { b: [.12, -.14, 0], n: .13, ny: -.07, h: [-.05, 0, 0], j: .5 } },
    titan_sylvorne_ramure: { ms: 490, m: 1, A: { b: [-.1, 0, 0], n: -.12, h: [.1, 0, 0] }, F: { b: [.16, 0, 0], n: .13, h: [.2, 0, 0], r: [-.12, 0, 0], l: [-.12, 0, 0], py: -.06 } },
    titan_sylvorne_foret: { ms: 460, m: 1, A: { b: [-.42, 0, 0], r: [-.75, 0, 0], l: [-.5, 0, 0], rk: .95, lk: .8, n: .04, h: [.3, 0, 0] }, F: { b: [.1, 0, 0], r: [-.08, 0, 0], l: [-.08, 0, 0], n: .06, h: [.1, 0, 0], py: -.06 } },
    titan_aurelith_soleil: { ms: 520, m: 0, A: { b: [-.22, 0, 0], r: [.2, 0, 0], l: [.2, 0, 0], n: -.09, h: [-.1, 0, 0], w: .25, o: .9 }, F: { b: [.1, 0, 0], r: [-.1, 0, 0], l: [-.1, 0, 0], n: .06, h: [.05, 0, 0], j: .35, w: .4, o: 1.45, py: .08 } },
    titan_aurelith_jugement: { ms: 440, m: 0, A: { b: [-.12, 0, 0], r: [.1, 0, 0], l: [.1, 0, 0], n: -.12, h: [-.05, 0, 0], w: .15, o: .5 }, F: { b: [.12, 0, 0], r: [-.12, 0, 0], l: [-.12, 0, 0], n: .14, h: [-.08, 0, 0], j: .5, w: .05, o: .8, py: .1 } },
    titan_noctherax_devoreur: { ms: 560, m: 1, A: { b: [-.25, 0, 0], r: [.22, 0, 0], l: [.22, 0, 0], n: -.15, h: [.18, 0, 0], j: .65, w: .25, o: .9 }, F: { b: [.28, 0, 0], r: [-.28, 0, 0], l: [-.28, 0, 0], n: .17, h: [-.12, 0, 0], j: -.05, w: -.05, o: .3, py: -.06 } },
    titan_noctherax_fracture: { ms: 420, m: 1, A: { b: [-.22, -.2, 0], r: [-1.35, 0, .3], rk: .7, l: [.2, 0, 0], n: -.05, j: .2 }, F: { b: [.13, .25, 0], r: [-.1, 0, -.25], rk: 0, l: [-.13, 0, 0], n: .17, j: .5, py: .1 } }
  };
  const K3 = ['b', 'h', 'r', 'l'], K1 = ['n', 'ny', 'j', 'rk', 'lk', 'w', 'o', 'py'];
  const zero = () => ({ b: [0, 0, 0], h: [0, 0, 0], r: [0, 0, 0], l: [0, 0, 0], n: 0, ny: 0, j: 0, rk: 0, lk: 0, w: 0, o: 0, py: 0 });
  function mele(o, G, a, f) { const A = G.A, F = G.F; for (const k of K3) for (let i = 0; i < 3; i++) o[k][i] = (A[k] ? A[k][i] : 0) * a + (F[k] ? F[k][i] : 0) * f; for (const k of K1) o[k] = (A[k] || 0) * a + (F[k] || 0) * f; }
  function geste(u, nom, B) {
    const v = u && u.m && u.m._tiV, D = GESTES[nom]; if (!v || !v.peau || !D || !B || !B.tw || u.dead) return; const no = v.gn = (v.gn || 0) + 1; v.G = D;
    B.tw(D.ms, p => { if (v.gn !== no) return; v.ga = doux(p / .64) * (1 - Math.pow(borne((p - .72) / .28, 0, 1), 2)); v.gf = Math.pow(borne((p - .72) / .28, 0, 1), 2); v.elan = p; }, x => x).then(() => {
      if (v.gn !== no) return; v.elan = 0; v.eclat = Math.max(v.eclat, .8); if (D.m) frappe(v, 1);
      return B.tw(1150, p => { if (v.gn !== no) return; v.ga = 0; v.gf = 1 - doux((p - .1) / .9); }, x => x);
    }).catch(() => { v.ga = v.gf = 0; });
  }
  /* le poids touche le sol : poussière sous les mains ou les pattes avant */
  function frappe(v, f) {
    const m = v.m; for (const o of [m.armR, m.armL]) { const q = o && (o.k || o); if (!q) continue; q.getWorldPosition(_a); poussiere(v, _a.x, _a.z, PETIT ? 4 : 6, .9, f); }
    if (window.VieMouv && VieMouv.pas) VieMouv.pas(m, .5 * f);
  }

  function vivre(m, v) {
    const A = o => accroche(o);
    v.O = { outer: A(m.outer), inner: A(m.inner), body: A(m.body), ch: A(m.ch), head: A(m.head), jaw: A(m.jaw), r: A(m.armR), l: A(m.armL), rk: A(m.armR && m.armR.k), lk: A(m.armL && m.armL.k), jr: A(m.legR && m.legR.k), jl: A(m.legL && m.legL.k), cr: A(m.legR), cl: A(m.legL),
      n: (m.nsg || []).map(A), t: (m.tsg || []).map(A), wr: A(m.wingR), wl: A(m.wingL), hr: A(m.wh && m.wh[0]), hl: A(m.wh && m.wh[1]) };
    v.P = zero(); v.ga = v.gf = 0; v.r = {}; v.u = alea(); v.irr = 1; v.ap = 0; v.apB = alea() < .5 ? 1 : -1; v.apT = entre(2, 5); v.yaw = m.outer.rotation.y; v.yl = v.yv = 0; v.q = v.O.t.map(() => 0); v.bat = entre(0, 9);
  }
  /* respiration : on prend l'air plus vite qu'on ne le rend, avec un temps d'arrêt en bas */
  const souffle = u => u < .38 ? doux(u / .38) : u < .44 ? 1 : u < .88 ? 1 - doux((u - .44) / .44) : 0;
  function bouge(v, t, dt) {
    const m = v.m, O = v.O, R = REG[v.id], u = m.vieU, mort = !!(u && u.dead), a = R.amp * (CALME ? .4 : 1), hum = !!m.hum, G = v.P;
    /* mort : tous les décalages s'effacent, le jeu fait la chute */
    v.w += ((mort ? 0 : 1) - v.w) * (1 - Math.exp(-dt * (mort ? 9 : 3))); const w = v.w;
    v.u += dt / (R.r * v.irr) * (1 + .7 * v.K + .5 * (v.elan || 0)); if (v.u >= 1) { v.u -= Math.floor(v.u); v.irr = entre(.84, 1.22); }
    const br = v.br = souffle(v.u); v.brl += (br - v.brl) * (1 - Math.exp(-dt * 2.6)); const b = br - .5, bl = v.brl - .5;
    /* l'appui passe d'un côté à l'autre, à intervalles irréguliers ; on entend et on voit le poids se poser */
    v.apT -= dt; if (v.apT <= 0 && !mort) { v.apB = -v.apB / Math.abs(v.apB) * entre(.55, 1); v.apT = entre(4, 9.5); v.apS = 1; }
    const ap0 = v.ap; suit(v, 'ap', v.apB, 1.9, .82, dt); v.ap = v.r.ap.s; const ap = v.ap * a;
    if (v.apS && Math.abs(v.ap - v.apB) < .22) { v.apS = 0; const o = v.apB > 0 ? (m.legR || m.outer) : (m.legL || m.outer), q = o.k || o; if (o.visible !== false) { q.getWorldPosition(_a); poussiere(v, _a.x, _a.z, 2, .35, .35); } if (window.VieMouv && VieMouv.pas) VieMouv.pas(m, .16); }
    const lent = Math.sin(t * .31 + v.bat + Math.sin(t * .17 + v.bat) * 1.8), lent2 = Math.sin(t * .47 + v.bat * 2 + Math.sin(t * .23) * 1.5);
    /* il pivote d'un bloc, avec retard : le jeu tourne en 140 ms, on ne montre qu'une masse qui suit */
    let da = m.outer.rotation.y - v.yaw; v.yaw = m.outer.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > 1.6) da = 0; v.yl = borne(v.yl - da, -.95, .95); v.yv += (-v.yl * 42 - v.yv * 11) * dt; v.yl += v.yv * dt; const tour = v.yl;
    if (v.G) mele(G, v.G, v.ga * (v.mode === 'tel' ? REG[v.id].dr || 1 : 1), v.gf); /* dr : au téléphone couché il se dresse moins, la tête reste sous l'en-tête */
    const rb = borne(suit(v, 'bx', m.body.rotation.x, 9.5, .5, dt), -.4, .4), rr = borne(suit(v, 'rx', m.armR.rotation.x, 10.5, .5, dt), -.7, .7), rl = borne(suit(v, 'lx', m.armL.rotation.x, 10.5, .5, dt), -.7, .7), rh = borne(suit(v, 'hy', m.head.rotation.y, 3.4, .8, dt), -.45, .45), rj = borne(suit(v, 'jx', m.jaw.rotation.x, 13, .55, dt), -.4, .4);
    const cz = borne(suit(v, 'cz', 0, 7.2, .36, dt), -.16, .16), cx = borne(suit(v, 'cx', 0, 6.4, .34, dt), -.18, .18), tz = borne(suit(v, 'tz', 0, 4.6, .4, dt), -.22, .22), tx = borne(suit(v, 'tx', 0, 4.2, .4, dt), -.26, .26);
    const e = O.body, bx = (-.028 * a * b + rb + G.b[0] + cz), bz = -.022 * ap;
    e.x = w * bx; e.y = w * (.02 * a * lent + .012 * ap + tour * .25 + G.b[1] + cx); e.z = w * bz; e.px = w * .035 * ap; e.py = w * (.022 * a * b + G.py - .012 * Math.abs(ap));
    O.inner.y = w * tour * .75;
    O.ch.s = w * .035 * a * b;
    const nn = O.n.length || 1, F = [1.2, 1, .8], av = v.mode === 'antre' ? R.visA || 0 : 0;   /* Antre : la tête revient de face */
    O.n.forEach((o, i) => { const g = m.nsg[i], ry = borne(suit(v, 'n' + i, g.rotation.y, 4.2 - i * .5, .8, dt), -.4, .4); o.x = w * (.018 * a * bl * (i ? -1 : 1) + G.n * (F[i] || 1) + .012 * a * lent2); o.y = w * (ry + G.ny + .02 * a * lent + .5 * av / nn); o.z = w * -.012 * ap; });
    O.head.x = w * (-.6 * rb / (hum ? 1.4 : 1) + .024 * a * bl + .02 * a * lent2 + G.h[0] - (hum ? 0 : bx * .25) + tz + ((v.mode === 'antre' ? R.teteA : R.tete) || 0)); O.head.y = w * (rh + G.h[1] + tx + .5 * av); O.head.z = w * (.02 * ap + G.h[2]);
    O.jaw.x = w * (rj + Math.max(0, .055 * a * (.35 - br)) + G.j);
    /* bras (humain) : ils pendent et suivent ; pattes avant : elles restent sous l'épaule quand le corps penche */
    const tn = hum ? 0 : -1;
    O.r.x = w * (rr + G.r[0] + tn * (bx - G.b[0]) + (hum ? .05 * a * bl : 0)); O.l.x = w * (rl + G.l[0] + tn * (bx - G.b[0]) + (hum ? .04 * a * bl : 0));
    O.r.z = w * (G.r[2] - (hum ? -.028 * a * b : bz)); O.l.z = w * (G.l[2] - (hum ? .028 * a * b : bz)); O.r.y = w * G.r[1]; O.l.y = w * G.l[1];
    O.rk.x = w * (G.rk + (hum ? .05 * a * bl : 0)); O.lk.x = w * (G.lk + (hum ? .04 * a * bl : 0));
    if (O.jr && O.jl) { const p = Math.max(0, -ap) * .1, q = Math.max(0, ap) * .1; O.cr.x = w * -p * .5; O.jr.x = w * p; O.cl.x = w * -q * .5; O.jl.x = w * q; }
    /* queue, cape : chaque segment suit le précédent avec retard */
    let q = borne((v.yv * .06 + tour * .5) - .05 * ap, -.5, .5); O.t.forEach((o, i) => { v.q[i] += (q - v.q[i]) * (1 - Math.exp(-dt * (4.4 - .25 * i))); q = v.q[i]; o.y = w * (q * (hum ? .25 : .34) + .022 * a * Math.sin(t * .43 + v.bat - i * .5 + lent)); o.x = w * (hum ? -.06 * rb - .02 * a * bl : -.05 * rb + .012 * a * Math.sin(t * .37 - i * .42 + v.bat)); });
    if (m.wh && m.wh[0]) { const o = .05 * a * bl + borne(-rb * .35, -.1, .2) + G.w + .1 * v.K, h = .07 * a * bl + G.o + .25 * v.K; O.wr.z = w * (o + .02 * ap); O.wl.z = w * (-o + .02 * ap); O.hr.z = w * h; O.hl.z = w * h; }
    /* un colosse ne décolle pas et recule peu quand on le frappe */
    if (!mort) { m.fly = 0; O.inner.py = -m.inner.position.y; O.inner.pz = -.6 * m.inner.position.z; O.inner.x = -.55 * m.inner.rotation.x; } else chute(v, dt);
    entree(v, dt);
  }
  /* coup reçu : la masse encaisse du côté d'où il vient, la tête suit avec retard (appelé par vie_mouvement.js, VieMouv.coup) */
  function choc(m, A) {
    const v = m && m._tiV; if (!v || !v.O || CALME) return; let x = 0, z = 1, f = .55;
    if (A && A.m && A.m.outer && A.m !== m) { _a.copy(A.m.outer.position).sub(m.outer.position); const r = m.outer.rotation.y, l = Math.hypot(_a.x, _a.z) || 1, dx = _a.x / l, dz = _a.z / l; x = dx * Math.cos(r) - dz * Math.sin(r); z = dx * Math.sin(r) + dz * Math.cos(r); f = 1; }
    const P = (k, d) => { const s = v.r[k] || (v.r[k] = { s: 0, v: 0 }); s.v = borne(s.v + d * f, -1.5, 1.5); };
    P('cz', -.95 * z); P('cx', -.9 * x); P('tz', -.6 * z); P('tx', -.95 * x);
  }
  /* mort, dans les mêmes temps que le jeu (1,1 s de chute, 0,65 s au sol, 1 s d'enfoncement) : ses pattes cèdent, il s'affaisse de tout son
     poids ; Gorgefonte tombe à genoux puis en avant. Le jeu, lui, le couchait sur le flanc, pattes en l'air. ch : [basculement avant, sur le flanc, affaissement (part de la hauteur), cou qui s'allonge vers l'avant (par segment)] */
  function chute(v, dt) {
    const m = v.m, O = v.O, R0 = REG[v.id], C = R0.ch, I = O.inner, p = m.inner.position.y;
    /* l'avancement se lit dans la pose que deathAnim (index.html) écrit à chaque image : même vitesse de combat, même arrêt sur image du dernier coup */
    const va = !m.vieU || m.vieU.fell, a = va ? borne(m.kn[0].rotation.x / 1.15, 0, 1) : 0, s = va ? borne(m.inner.rotation.z / (PI * .45), 0, 1) : 0, e = s * (1 + .24 * s * (1 - s));
    if (!v.sol) v.y0 = p; if (s >= .999) v.sol = 1; const enf = Math.max(0, v.y0 - p) * 1.6;
    I.x = C[0] * (.12 * a * a + .88 * e * e) - m.inner.rotation.x; if (R0.lev) I.x -= R0.lev * borne(enf / (.55 * v.H), 0, 1); if (enf > .06 && !v.enfP) { v.enfP = 1; poussiere(v, m.outer.position.x, m.outer.position.z, PETIT ? 7 : 12, 2.4, .9, 0, .5); } I.z = C[1] * e - m.inner.rotation.z; I.py = -v.H * C[2] * (.55 * a * a + .45 * e) - enf - p; I.pz = m.hum ? 0 : .05 * v.H * e;
    /* la tête reste visible : elle se tourne du côté de la caméra (cs) et ne passe jamais sous le corps */
    if (v.cs == null) { const cam = v.E && v.E.cam; if (cam) { _a.copy(cam.position); m.outer.worldToLocal(_a); const az = Math.atan2(_a.x, _a.z); let gy = m.head.rotation.y; for (const g of m.nsg || []) gy += g.rotation.y; v.cs = R0.vis ? borne(az - R0.vis - gy, -.8, .8) : borne(az / .8, -1, 1); } } const cs = v.cs || 0;
    if (m.hum) { /* il tombe à genoux (tibias repliés, cuisses d'aplomb), puis bascule sur ses poings, tête relevée */
      const g = .35 * a + .65 * e; O.cr.x = -C[0] * e - .12 * g; O.cl.x = -C[0] * e + .2 * g; O.jr.x = 1.5 * g; O.jl.x = 1.25 * g;
      O.r.x = -.95 * e; O.l.x = -.7 * e; O.r.z = -.12 * e; O.l.z = .2 * e; O.rk.x = -.2 * e; O.lk.x = -.3 * e; const nn = O.n.length || 1; for (const o of O.n) { o.x = -.5 * a + (.12 * a * (1 - e) - .3 * e) / nn; o.y = .4 * cs * e / nn; } O.ch.x = -.12 * e; O.head.x = (R0.tete || 0) - .28 * a - .32 * e; O.head.y = .6 * cs * e; O.jaw.x = .25 * e; }
    else { /* les pattes se plient sous lui (hanche en avant, genou en arrière), elles ne partent plus en l'air */ O.cr.x = -1.15 * a; O.cl.x = -1.0 * a; O.r.x = -.45 * a; O.l.x = -.35 * a; if (O.jr) { O.jr.x = .6 * a; O.jl.x = .45 * a; } O.rk.x = 1.1 * a; O.lk.x = 1.0 * a; O.hr.z = .55 * e; O.hl.z = .25 * e; O.wr.z = -.3 * e; O.wl.z = .15 * e;
      for (const o of O.n) { o.x = (C[3] - .5) * a; o.z = .06 * e; } O.head.x = (-.35 - C[3] * O.n.length * .8) * a - .15 * e; O.jaw.x = -.15 * a; O.head.z = .3 * e; O.head.y = .32 * cs * e; }
  }
  /* début d'assaut : le jeu fait voler tout le monde jusqu'à sa place ; le Titan, lui, sort de terre à cette place, dans le même temps */
  function entree(v, dt) {
    const m = v.m, h = m.home, O = v.O.outer; if (!h || v.ent === 2) return; const p = m.outer.position, d = Math.hypot(p.x - h.x, p.z - h.z), s = 1 - borne(d / 7.6, 0, 1);
    if (!v.ent) { if (d > 3) v.ent = 1; else if ((v.entT = (v.entT || 0) + dt) > 3) v.ent = 2; if (v.ent !== 1) return; }
    if (d < .04 && p.y < .06) { v.ent = 2; O.px = O.py = O.pz = 0; poussiere(v, h.x, h.z, PETIT ? 8 : 14, 2.2, 1.1); return; }
    const k = doux(s); O.px = h.x - p.x + Math.sin(v.t * 41) * .05 * (1 - k); O.pz = h.z - p.z; O.py = -p.y - v.H * 1.04 * (1 - k);
    debit(v, 'terre', PETIT ? 24 : 34, dt, () => poussiere(v, h.x, h.z, 1, 2.4, 1.1, v.id === 'ti_noctherax' && '#8d86a8', .5));
  }

  /* ==================== 5. TAILLE ==================== */
  function taille(m, mode) {
    const v = m && m._tiV; if (!v || !v.peau) return 0; if (v.k0 == null) v.k0 = m.fig.scale.x;
    /* sans mode (Chroniques, vitrines…) : taille d'origine, c'est la scène qui cadre */
    const A = v.A, R = REG[v.id], h = mode ? R.h[mode === 'tel' ? 1 : mode === 'antre' ? 2 : 0] : v.k0 * (A.haut - A.bas); v.mode = mode || '';
    const k = h / (A.haut - A.bas); m.fig.scale.setScalar(k); m.fig.position.y = -A.bas * k - .012 * h; v.H = h; v.ech = h / 6;
    m.dky = h + .45; m.hk = Math.max(1, h / (3.3 * m.size));
    /* ombre de contact : l'empreinte réelle des appuis, élargie */
    const F = A.pied; if (m.blob && F[1] > F[0]) { const g = m.blob.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const r = g.boundingSphere.radius || 1, X = Math.max(.32, (F[1] - F[0]) / 2) * k, Z = Math.max(.32, (F[3] - F[2]) / 2) * k; m.blob.scale.set(X * 2.05 / r, Math.min(Z, X * 2.2) * 2.05 / r, 1); m.contactX = m.blob.scale.x; m.contactY = m.blob.scale.y; m.blob.position.z = borne((F[2] + F[3]) / 2, -.6, .6) * k; }
    if (m.bub) m.bub.position.y = h * .5;
    return h;
  }

  /* ==================== 6. BRANCHEMENTS ==================== */
  function neuf(m, id) { let v = m._tiV; if (v) return v; v = m._tiV = { m, id, t: 0, K: 0, x: REG[id].lum, eclat: 0, vif: 1, w: 1, br: 0, brl: .5, ech: 1, H: 6, E: null, n: nuage(m) }; ACTIFS.push(v); return v; }
  /* pendant que le modèle arrive : de la poussière au ras du sol, jamais le dessin de secours */
  function attente(m, id) { if (!REG[id] || !m || !m.outer) return; neuf(m, id); }
  function dressV2(m, peau, mat, id, e) {
    if (!REG[id] || !m || !peau) return; const v = neuf(m, id); v.peau = peau; v.mat = mat; v.e = e;
    v.A = ancres(e || (e = {}), peau.geometry); membranes(peau.geometry, e); matiere(mat, id, v); if (m.bub) m.bub.material.opacity = 0; if (m.base) try { Object.defineProperty(m.base, 'visible', { configurable: true, get: () => false, set() { } }); } catch (er) { m.base.visible = false; }   /* le cercle « à lui de jouer » passait sous ses pieds : sa fiche s'encadre déjà */
   
    vivre(m, v); taille(m, v.mode || (m.vieU ? 'pc' : '')); if (m.surPose) try { m.surPose(); } catch (er) { console.error('TitansAAA3D (taille)', id, er); }
  }
  /* combat (titans.js, à chaque image) : cata 0..1, urg, rup 0..1, ph 1..3, fur 0..1, car, mir, ecl */
  function etat(m, o) { const v = m && m._tiV; if (v) v.E = o; }
  function eclat(m, f) { const v = m && m._tiV; if (v) v.eclat = Math.max(v.eclat, f || 1); }

  /* carapace de scories : de vraies plaques de basalte posées sur la peau, qui suivent les articulations (plus rien n'orbite) */
  let geoPl = null;
  let geoFa = null;
  function roche(f) {   /* f : la même roche, à facettes franches */
    if (f) { if (!geoFa) { geoFa = roche().clone(); geoFa.computeVertexNormals(); geoFa._tiShared = 1; } return geoFa; }
    if (geoPl) return geoPl; geoPl = new T.DodecahedronGeometry(1, 2); const a = geoPl.attributes.position, S = new Map(), cl = [];
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = .82 + .2 * Math.sin(x * 3.1 + y * 2.3 + .6) * Math.sin(z * 2.7 - y * 1.9) + .09 * Math.sin(x * 8 - z * 7 + y * 5); cl.push(x.toFixed(3) + '|' + y.toFixed(3) + '|' + z.toFixed(3)); a.setXYZ(i, x * k, y * k * .86, z * k); }
    geoPl.computeVertexNormals(); const n = geoPl.attributes.normal;
    for (let i = 0; i < a.count; i++) { let q = S.get(cl[i]); if (!q) S.set(cl[i], q = new V3()); q.x += n.getX(i); q.y += n.getY(i); q.z += n.getZ(i); }
    for (let i = 0; i < a.count; i++) { _a.copy(S.get(cl[i])).normalize().multiplyScalar(.75); _a.x += n.getX(i) * .45; _a.y += n.getY(i) * .45; _a.z += n.getZ(i) * .45; _a.normalize(); n.setXYZ(i, _a.x, _a.y, _a.z); }
    geoPl._tiShared = 1; return geoPl;
  }
  function plaques(m, on, mat) {
    const v = m && m._tiV; if (!v || !v.peau) return false;
    if (on && !v.pl) {
      roche();
      const s = v.peau.skeleton, tete = b => { for (let o = s.bones[b]; o; o = o.parent) if (o === m.head || (m.nsg || []).indexOf(o) >= 0) return true; return false; }, L = v.A.tout.concat(v.A.dessus).filter(a => a.q > .34 && a.q < .95 && !tete(a.b)), C = []; v.pl = [];
      for (let k = 0; k < 14 && L.length; k++) { let mx = -1, ch = null; for (const a of L) { let d = 9; for (const c of C) d = Math.min(d, Math.hypot(a.x - c.x, a.y - c.y, a.z - c.z)); d *= .7 + .6 * (a.z > -.05 ? 1 : .3); if (d > mx) { mx = d; ch = a; } } if (!ch) break; C.push(ch); }
      const h = v.A.haut - v.A.bas;
      C.forEach((a, i) => { const o = new T.Mesh(geoPl, mat); const b = s.bones[a.b]; _a.set(a.x, a.y, a.z).applyMatrix4(s.boneInverses[a.b]); o.position.copy(_a); o.userData.r = h * entre(.045, .078); o.rotation.set(entre(-.5, .5), Math.atan2(a.x, a.z), entre(-.6, .6)); o.castShadow = true; o.userData.sansPaquet = true; b.add(o); v.pl.push(o); });
      v.plA = 0;
    }
    if (v.pl) v.pl.forEach(o => { o.visible = on; if (on && !v.plA) o.scale.setScalar(.001); });   /* jamais une plaque à sa taille brute, même une image */
    if (!on) v.plA = 0; return true;
  }
  function stepPl(v, dt) { if (!v.pl || !v.pl[0] || !v.pl[0].visible) return; v.plA = Math.min(1, v.plA + dt / .55); v.pl.forEach((o, i) => { const q = doux(v.plA * 1.7 - i * .05); o.scale.set(o.userData.r * 1.25 * q + .001, o.userData.r * .95 * q + .001, o.userData.r * .55 * q + .001); }); }

  /* sc : scène à part (Chroniques), qui a sa propre boucle ; ses Titans ne bougent que par elle */
  function step(t, dt, sc) {
    U_T.value = t || 0; const s = Math.min(.05, Math.max(.001, (dt || 16) / 1000));
    for (let i = ACTIFS.length - 1; i >= 0; i--) {
      const v = ACTIFS[i], m = v.m; let r = m.outer; while (r.parent) r = r.parent;
      if (!r.isScene) { if ((v.hors = (v.hors || 0) + 1) > 600 || v.vu) { ACTIFS.splice(i, 1); if (v.n) { v.n.o.geometry.dispose(); if (v.n.o.parent) v.n.o.parent.remove(v.n.o); v.n = null; } m._tiV = v.peau ? v : null; } continue; }
      if (sc ? r !== sc : v.sc) continue; if (sc) v.sc = 1;
      v.vu = 1; v.t += s;
      try { pas(v, t || 0, s); } catch (e) { console.error('TitansAAA3D', v.id, e); ACTIFS.splice(i, 1); }
    }
  }
  function pas(v, t, dt) {
    const m = v.m, u = m.vieU, mort = !!(u && u.dead), E = v.E || {}, R = REG[v.id];
    v.n.s = v.sc ? v.H * m.outer.scale.y / 8.4 : 1;
    if (!v.peau) { if (v.t > .2 && !mort && m.outer.visible && !(m.fig && m.fig.visible)) debit(v, 'arrive', 9, dt, () => poussiere(v, m.outer.position.x, m.outer.position.z, 1, 1.8, .5)); avance(v.n, dt); return; }
    /* charge : cataclysme, garde qui cède, phases, fureur ; monte vite, retombe lentement */
    const but = mort ? 0 : borne((E.cata || 0) * (E.urg ? 1.15 : .7) + .35 * (E.rup || 0) + ((E.ph || 1) - 1) * .16 + .3 * (E.fur || 0) + (E.ecl ? .5 : 0) + .5 * (v.elan || 0), 0, 1.5);
    v.K += (but - v.K) * (1 - Math.exp(-dt * (but > v.K ? 2.6 : .9))); v.eclat *= Math.exp(-dt * 2.4);
    v.vif += ((mort ? 0 : 1) - v.vif) * (1 - Math.exp(-dt * (mort ? .9 : 4)));
    bouge(v, t, dt); stepPl(v, dt);
    const n1 = .5 + .5 * Math.sin(t * .71 + v.bat + Math.sin(t * .29 + v.bat) * 2.1), sg = Math.pow(.5 + .5 * Math.sin(t * 2.3 + Math.sin(t * 1.27) * 1.9), 2);
    v.uG.value.set(R.lum * (.62 + .3 * v.brl + .16 * n1) * v.vif, (v.K * (.6 + .5 * sg) + .9 * v.eclat) * v.vif);
    /* carapace : une croûte de scories gagne tout le corps par plaques, en une seconde ; brisée, elle tombe d'un coup */
    v.kr = (v.kr || 0) + borne((E.car && !mort ? .9 : 0) - (v.kr || 0), -dt * 5, dt * .95); v.uK.value = v.kr;
    v.mir = (v.mir || 0) + ((E.mir && !mort ? 1 : 0) - (v.mir || 0)) * (1 - Math.exp(-dt * 4)); v.uM.value.z = .85 * v.mir;
    const f = SOUFFLE[v.id]; if (f && !(v.ent === 1)) { if (!mort) f(v, v.A, dt, borne(v.K + v.eclat * .4 + v.mir * .5, 0, 1.6)); else if (v.n.L[0].on && v.n.L[0].o.g === 4) { tient(v.n.L[0], dt); v.n.L[0].f = .15 * v.vif; if (v.vif < .02) v.n.L[0].on = 0; } }
    if (mort && v.sol && !v.chu) { v.chu = 1; poussiere(v, m.outer.position.x, m.outer.position.z, PETIT ? 10 : 18, 2.6, 1.3); }
    avance(v.n, dt);
  }

  /* ==================== 7. ANCIEN MODÈLE (secours) ==================== */
  function dress(tid, bi, cl) { if (!REG[tid] || !cl) return; cl.traverse(o => { if (o.isMesh && o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.envMapIntensity != null) m.envMapIntensity = Math.max(m.envMapIntensity, 1.1); }); }); }

  window.TitansAAA3D = { dress, dressV2, attente, etat, eclat, choc, taille, geste, plaques, roche, step, REG, GESTES, a: id => !!REG[id], grains: () => ACTIFS.map(v => v.n ? v.n.L.filter(l => l.on).length : 0), _A: ACTIFS };
})();
