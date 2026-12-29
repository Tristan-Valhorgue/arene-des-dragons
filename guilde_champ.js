/* guilde_champ.js — les champs de bataille du Raid de guilde (window.Champ).
   Six lieux : r_volcan, r_abysse, r_valkor, r_glaciaris, r_neant, r_abysmalis. Un vrai terrain avec du relief, des ouvrages de siège,
   deux armées de soldats (purement décoratives, hors simulation), des feux, des fumées, des volées. Aucun plateau rond, aucun anneau.
     Champ.monte(raid, parent, {tel, phase}) -> { hauteur, bornes, camps, points, armee, frame, jouer, detruire, pret }
     Champ.salle(ev, nom)  : appelé par buildEnv ; « guerre#<raid> » = le même lieu au pied du boss (phase 2), centré sur l'arène du combat
     Champ.precharge(raid) : télécharge modèles et images d'avance (sinon ils arrivent pendant que le terrain est déjà là)
     Champ.TEINTES         : lumière, ciel et brume de chaque lieu
   Repère du terrain : x de gauche (alliés) à droite (ennemis), z vers la caméra, 1 unité = 1 m. */
(function () {
  'use strict';
  const PI = Math.PI, DOS = 'models/guerre/', RAD = PI / 180;
  let EV = null; const _ = c => EV(c), sur = (c, d) => { try { return EV ? EV(c) : d; } catch (e) { return d; } };
  const borne = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, lis = (a, b, x) => { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const suite = g => { let a = (g * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hs = (x, y) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const br = (x, y) => { const a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return mix(mix(hs(a, b), hs(a + 1, b), u), mix(hs(a, b + 1), hs(a + 1, b + 1), u), v); };
  const fbm = (x, y, n) => { let s = 0, a = .5, k = 0; for (let i = 0; i < n; i++) { s += a * br(x, y); k += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; } return s / k; };
  const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };            // couleur de page → lumière linéaire (le jeu le fait dans THREE.Color)
  const aff = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };  // couleur telle qu'à l'écran

  /* ================================================================ fichiers : lus une seule fois, à la demande ================================================================ */
  const F = { obj: null, sol: null, att: {}, img: {} };
  const lu = {};
  function lis3D(cle, nom) {
    return F.att[cle] || (F.att[cle] = fetch(DOS + nom).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => { F[cle] = glb(b); return true; }).catch(() => { delete F.att[cle]; console.warn('champ : ' + nom + ' absent, formes simples à la place'); return false; }));
  }
  function glb(buf) {
    const dv = new DataView(buf), nj = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, nj))), o0 = 20 + nj + 8, R = {};
    const TA = { 5120: Int8Array, 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NB = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
    const acc = (i, n) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView]; return new TA[a.componentType](buf, o0 + (v.byteOffset || 0), a.count * (n || NB[a.type])); };
    j.meshes.forEach(m => {
      const p = m.primitives[0], q = p.attributes, a = j.accessors[q.POSITION];
      R[m.name] = { p: acc(q.POSITION), n: acc(q.NORMAL, 4), u: acc(q.TEXCOORD_0), c: acc(q.COLOR_0), i: acc(p.indices), h: a.max[1], r: Math.max(Math.hypot(a.min[0], a.min[2]), Math.hypot(a.max[0], a.max[2])) };
    });
    return R;
  }
  let GRIS = null;
  /* image partagée : tant qu'elle n'est pas arrivée, un gris uni ; rendue à la carte graphique au départ, gardée côté page */
  function image(nom, o) {
    if (F.img[nom]) return F.img[nom];
    const t = new THREE.Texture(); t.wrapS = t.wrapT = o && o.net ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.flipY = !(o && o.brut); t.encoding = o && o.coul ? THREE.sRGBEncoding : THREE.LinearEncoding; t.anisotropy = 4;
    const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.fillStyle = (o && o.att) || '#808080'; x.fillRect(0, 0, 4, 4); t.image = c; t.needsUpdate = true; t.name = 'guerre-' + nom;
    const im = new Image(); t.fini = new Promise(ok => { im.onload = () => { t.dispose(); t.image = im; t.needsUpdate = true; ok(true); }; im.onerror = () => { delete F.img[nom]; ok(false); }; }); if (window.Compact) Compact.img(im, DOS + nom, () => t.flipY); else im.src = DOS + nom; return F.img[nom] = t;
  }
  const NRM = '#8080e0';
  /* bruit qui se répète sans couture, fait une fois : r et g = grands nuages, b = grain, a = veines */
  let BRUIT = null;
  function bruit() {
    if (BRUIT) return BRUIT;
    const S = 256, d = new Uint8Array(S * S * 4), per = (x, y, f, g) => { const a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const h = (i, k) => hs(((i % f) + f) % f + g * 131, ((k % f) + f) % f + g * 77); return mix(mix(h(a, b), h(a + 1, b), u), mix(h(a, b + 1), h(a + 1, b + 1), u), v); };
    const o = (x, y, f, n, g) => { let s = 0, a = .5, k = 0; for (let i = 0; i < n; i++) { s += a * per(x * f, y * f, f, g + i); k += a; a *= .55; f *= 2; } return s / k; };
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = i / S, y = j / S, k = (j * S + i) * 4, a = o(x, y, 4, 6, 1), b = o(x, y, 4, 6, 9); d[k] = borne((a - .5) * 2 + .5, 0, 1) * 255; d[k + 1] = borne((b - .5) * 2 + .5, 0, 1) * 255; d[k + 2] = o(x, y, 16, 4, 21) * 255; d[k + 3] = borne(1 - Math.abs(o(x, y, 6, 5, 31) - .5) * 9, 0, 1) * 255;
    }
    const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; t.name = 'guerre-bruit'; return BRUIT = t;
  }
  /* armoiries des deux camps, dessinées une fois : à gauche l'Alliance (tour et ailes), à droite la Brume Noire (couronne et œil) */
  let BLASON = null;
  function blason() {
    if (BLASON) return BLASON;
    const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d'), R = suite(5);
    const fond = (X, a, b, o) => { const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(X, 0, 256, 512); x.strokeStyle = o; x.lineWidth = 10; x.strokeRect(X + 16, 14, 224, 470); };
    fond(0, '#3f5f97', '#2b4270', '#b49a5a'); fond(256, '#6d2019', '#3a100e', '#1c1010');
    x.save(); x.translate(128, 215); x.fillStyle = '#d9c07c'; x.beginPath(); x.moveTo(-26, 70); x.lineTo(-20, -30); x.lineTo(-34, -30); x.lineTo(-34, -62); x.lineTo(-18, -62); x.lineTo(-18, -48); x.lineTo(-7, -48); x.lineTo(-7, -62); x.lineTo(7, -62); x.lineTo(7, -48); x.lineTo(18, -48); x.lineTo(18, -62); x.lineTo(34, -62); x.lineTo(34, -30); x.lineTo(20, -30); x.lineTo(26, 70); x.fill();
    [-1, 1].forEach(s => { x.beginPath(); x.moveTo(s * 30, 46); x.quadraticCurveTo(s * 52, -40, s * 104, -84); x.quadraticCurveTo(s * 96, -44, s * 102, -20); x.quadraticCurveTo(s * 84, -14, s * 84, 12); x.quadraticCurveTo(s * 64, 12, s * 60, 38); x.closePath(); x.fill(); }); x.fillStyle = '#2b4270'; x.fillRect(-7, -14, 14, 34); x.restore();
    x.save(); x.translate(384, 215); x.fillStyle = '#d8cbb4'; x.beginPath(); x.moveTo(-86, 22); x.quadraticCurveTo(0, -56, 86, 22); x.quadraticCurveTo(0, 82, -86, 22); x.fill(); x.fillStyle = '#1a0a0a'; x.beginPath(); x.ellipse(0, 18, 15, 38, 0, 0, 7); x.fill(); x.fillStyle = '#d8cbb4'; for (let k = -2; k <= 2; k++) { x.beginPath(); x.moveTo(k * 32 - 12, -44 + k * k * 5); x.lineTo(k * 40, -112 + k * k * 9); x.lineTo(k * 32 + 12, -44 + k * k * 5); x.fill(); } x.restore();
    for (let i = 0; i < 420; i++) { x.globalAlpha = .05 + .10 * R(); x.fillStyle = R() < .7 ? '#120c08' : '#cbb994'; const a = R() * 512, b = 200 + 312 * Math.sqrt(R()); x.beginPath(); x.ellipse(a, b, 4 + 26 * R(), 2 + 12 * R(), R() * 3, 0, 7); x.fill(); } x.globalAlpha = 1;
    x.globalCompositeOperation = 'destination-out'; for (const X of [0, 256]) { x.beginPath(); x.moveTo(X, 512); for (let i = 0; i <= 16; i++) x.lineTo(X + i * 16, 470 + 26 * R() - (i % 5 === 2 ? 34 * R() : 0)); x.lineTo(X + 256, 512); x.fill(); for (let i = 0; i < 3; i++) { x.beginPath(); x.ellipse(X + 40 + 176 * R(), 250 + 200 * R(), 5 + 9 * R(), 8 + 18 * R(), R(), 0, 7); x.fill(); } }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.name = 'guerre-blason'; return BLASON = t;
  }
  const LIB = () => { Object.values(F.img).forEach(t => t.dispose()); if (BRUIT) BRUIT.dispose(); if (BLASON) BLASON.dispose(); };      // place rendue à la carte graphique (renvoyées au besoin)

  /* ================================================================ lumière et ciel de chaque lieu ================================================================ */
  const TEINTES = {
    r_volcan: { nom: 'Bastion du Magma', soleil: [[-.72, .44, .40], '#ffd9bb', 2.5], hemi: ['#8f939e', '#46392f', 1.35], contre: '#b99a86', brume: ['#4d4644', .0058], ciel: ['#26262d', '#7a5546', '#19181c', '#5f5552', '#ff9a55'], feu: [[.55, .10, -.8], '#ff6a34', .55], ibl: .85, pluie: ['cendre', .8], etal: [1.02, .98, .96], x: 1.12 },
    r_abysse: { nom: 'Citadelle des Abysses', soleil: [[-.55, .42, -.35], '#dfe6ea', 2.0], hemi: ['#94a6b2', '#3e4140', 1.35], contre: '#a9c6d6', brume: ['#77868d', .0068], ciel: ['#3d4a55', '#a3afb2', '#333c45', '#8c989d', '#f2efe2'], feu: [[.8, .05, -.6], '#ff8a3c', .16], ibl: 1., pluie: ['pluie', 1], etal: [.93, .99, 1.05], x: 1.06 },
    r_valkor: { nom: 'Catacombes de Valkor', soleil: [[-.62, .50, .10], '#cfdcdf', 2.2], hemi: ['#8a969a', '#3b3d33', 1.55], contre: '#b4c6bf', brume: ['#4a5450', .0072], ciel: ['#1a2326', '#6b7872', '#161c1e', '#5e6a64', '#e8efe4'], feu: [[.7, .06, -.7], '#5fdc8f', .22], ibl: .85, pluie: ['spores', .5], etal: [.98, 1.01, .98], x: 1.25 },
    r_glaciaris: { nom: 'Banquise de Glaciaris', soleil: [[.55, .22, -.62], '#ffd9ae', 2.4], hemi: ['#8fa9c6', '#6d7f92', 1.2], contre: '#c4d6e6', brume: ['#8fa1b3', .0066], ciel: ['#48617f', '#d3c1b2', '#5a6b80', '#b3bcc6', '#ffe0b0'], feu: [[.6, .08, -.75], '#ffc38a', .4], ibl: .95, pluie: ['neige', 1], etal: [.97, .99, 1.04], x: .98 },
    r_neant: { nom: 'Trône du Roi Damné', soleil: [[-.55, .52, .22], '#a3b4d6', 2.0], hemi: ['#67718c', '#3a2c26', 1.6], contre: '#b98f78', brume: ['#2c2a33', .0074], ciel: ['#0c0f18', '#4a3430', '#0d0d12', '#4c3a38', '#a9b8d8'], feu: [[.35, .05, -.9], '#ff7a38', .6], ibl: .85, pluie: ['braises', .9], etal: [1.0, .97, 1.0], x: 1.3 },
    r_abysmalis: { nom: "Abîme d'Abysmalis", soleil: [[-.60, .48, .15], '#cbc4dc', 2.1], hemi: ['#767390', '#35293a', 1.5], contre: '#a08fc4', brume: ['#36323f', .0066], ciel: ['#14121c', '#544c60', '#14121a', '#514a5e', '#cdbcf5'], feu: [[.75, -.02, -.65], '#8a6cf0', .16], ibl: .9, pluie: ['cendre', .7], etal: [1., .96, 1.05], x: 1.28 }
  };

  const CIEL_VS = 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  const CIEL_FS = `precision highp float;varying vec3 vD;uniform sampler2D uBr;uniform vec3 uHaut,uHor,uN1,uN2,uSC,uS,uFD,uFC;uniform float uT,uLin,uEc,uF;
void main(){vec3 d=normalize(vD);float e=d.y;vec3 c=mix(uHor,uHaut,pow(clamp(e,0.,1.),.42));float s=max(dot(d,uS),0.);
 vec2 p=d.xz/(max(e,0.)+.16);vec2 w=vec2(uT*.0016,uT*.0007);float a=texture2D(uBr,p*.055+w).r,b=texture2D(uBr,p*.13+w*2.1+a*.06).g,g=texture2D(uBr,p*.42-w+b*.05).b;
 float n=a*.55+b*.33+g*.18,m=smoothstep(.34,.62,n),ep=smoothstep(.45,.85,n);
 vec3 nu=mix(uN2,uN1,ep);nu+=uSC*(pow(s,5.)*.40+pow(s,28.)*.55)*(1.-ep*.72);nu*=.82+.36*g;
 c+=uSC*(pow(s,420.)*3.+pow(s,40.)*.4+pow(s,5.)*.20);c=mix(c,nu,m*smoothstep(-.02,.13,e));
 float f=max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uFD.x,0.,uFD.z))),0.);float bas=exp(-max(e,0.)*7.);c+=uFC*uF*pow(f,6.)*bas*(.55+.9*b);c+=uFC*uF*.35*pow(f,3.)*m*(1.-ep)*exp(-max(e,0.)*3.);
 c+=vec3(.62,.68,.85)*uEc*(.25+.9*ep)*smoothstep(-.05,.2,e)*(.4+.8*texture2D(uBr,p*.09+uEc*.01).g);
 c=mix(c,uHor,smoothstep(.09,-.01,e)*.75);c=max(c,0.);
 if(uLin>0.){c*=uLin;float M=max(max(c.r,c.g),max(c.b,1e-6));float E=clamp(ceil(log2(M)),-128.,127.);gl_FragColor=vec4(c/exp2(E),(E+128.)/255.);}else gl_FragColor=vec4(pow(c,vec3(.4545)),1.);}`;
  function ciel(X) {
    const T = X.T, u = { uBr: { value: bruit() }, uT: X.uT, uLin: { value: 0 }, uEc: X.uEc, uF: { value: T.feu[2] } }, v = a => new THREE.Vector3().fromArray(a), n = a => ({ value: v(a).normalize() });
    ['uHaut', 'uHor', 'uN1', 'uN2', 'uSC'].forEach((k, i) => u[k] = { value: v(lin(T.ciel[i])) }); u.uS = n(T.soleil[0]); u.uFD = n(T.feu[0]); u.uFC = { value: v(lin(T.feu[1])) };
    const fab = l => new THREE.ShaderMaterial({ vertexShader: CIEL_VS, fragmentShader: CIEL_FS, side: THREE.BackSide, depthWrite: false, fog: false, uniforms: l ? Object.assign({}, u, { uLin: { value: 0 } }) : u });
    const m = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), fab()); m.renderOrder = -10; m.frustumCulled = false; m.raycast = () => { }; X.ciel = m; X.racine.add(m);
    return { clone: () => fab(1) };      // pour iblRT : une matière neuve sur les mêmes réglages (clone() recopierait l'image de bruit)
  }

  /* ================================================================ terrain ================================================================ */
  const X0 = -72, X1 = 72, Z0 = -52, Z1 = 44, LOIN = 290;
  function axe(a, b) { const c = []; for (let v = a; v <= b; v++) c.push(v); const av = [], ap = []; let p = 1.35, v = a; while (v > -LOIN) { v -= p; av.push(v); p *= 1.11; } if (av.length % 2) av.push(v - p); p = 1.35; v = b; while (v < LOIN) { v += p; ap.push(v); p *= 1.11; } if (ap.length % 2) ap.push(v + p); return Float64Array.from(av.reverse().concat(c, ap)); }
  const AX = axe(X0, X1), AZ = axe(Z0, Z1), NX = AX.length, NZ = AZ.length, DX = AX.indexOf(X0), DZ = AZ.indexOf(Z0);
  const cas = (A, d, a, b, v) => { if (v >= a && v < b) return d + Math.floor(v - a); if (v <= A[0]) return 0; if (v >= A[A.length - 1]) return A.length - 2; let l = 0, h = A.length - 1; while (h - l > 1) { const m = (l + h) >> 1; if (A[m] <= v) l = m; else h = m; } return l; };
  /* ce que les creux et les bosses modifient : y hauteur, b part de la 2e matière, n noirci, m mouillé, l lueur */
  const cratere = (x0, z0, r, p, br_) => (x, z, o) => { const dx = x - x0, dz = z - z0; if (dx * dx + dz * dz > r * r * 4) return; const a = Math.atan2(dz, dx), q = Math.hypot(dx, dz) / r / (1 + .16 * Math.sin(a * 3 + x0) + .09 * Math.sin(a * 7 + z0)); o.y += p * (q < 1 ? -(1 - q * q) * .92 + .34 * lis(.55, 1, q) : .34 * Math.exp(-(q - 1) * 4.2)); o.n = Math.max(o.n, (br_ === undefined ? .75 : br_) * lis(1.55, .3, q)); if (q < .5) o.m = Math.max(o.m, .75 * lis(.5, .2, q)); };
  const dSeg = (x, z, a, b) => { const ux = b[0] - a[0], uz = b[1] - a[1], k = borne(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz), 0, 1); return [Math.hypot(x - a[0] - ux * k, z - a[1] - uz * k), k]; };
  const dPoly = (x, z, P) => { let d = 1e9; for (let i = 0; i < P.length - 1; i++) { const q = dSeg(x, z, P[i], P[i + 1])[0]; if (q < d) d = q; } return d; };
  const boite2 = (P, m) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; P.forEach(p => { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }); return (x, z) => x < a - m || x > b + m || z < c - m || z > d + m; };
  const tranchee = (P, w, p) => { const hors = boite2(P, w * 3); return (x, z, o) => { if (hors(x, z)) return; const d = dPoly(x, z, P) + (br(x * .7, z * .7) - .5) * .5; if (d > w * 3) return; o.y += -p * lis(w, w * .45, d) + p * .42 * Math.exp(-Math.pow((d - w * 1.55) / (w * .5), 2)); o.b = mix(o.b, 0, lis(w * 2.4, w, d)); o.n = Math.max(o.n, .45 * lis(w * 1.3, w * .5, d)); o.m = Math.max(o.m, .6 * lis(w * .8, w * .3, d)); }; };
  const route = (P, w, o2) => { const hors = boite2(P, w * 2.2); return (x, z, o) => { if (hors(x, z)) return; const d = dPoly(x, z, P) + (br(x * .4, z * .4) - .5) * 1.4; const k = lis(w * 1.7, w * .7, d); if (k <= 0) return; o.y = mix(o.y, o.y0 * .35 + (o2.y || 0), k * .8); if (o2.b !== undefined) o.b = mix(o.b, o2.b, k * (.65 + .5 * br(x * .8, z * .8))); o.n = Math.max(o.n, k * (o2.n || 0)); const s = Math.abs(d - w * .42); o.y -= .13 * lis(.6, .1, s) * k; o.m = Math.max(o.m, (o2.m === undefined ? .55 : o2.m) * lis(.8, .2, s) * k); }; };
  const canal = (P, w, fond, l, n) => { const hors = boite2(P, w * 4); return (x, z, o) => { if (hors(x, z)) return; const d = dPoly(x, z, P) + (br(x * .35, z * .35) - .5) * w * .5; if (d > w * 4) return; const k = lis(w * 1.35, w * .8, d); o.y = mix(o.y + .5 * Math.exp(-Math.pow((d - w * 1.6) / (w * .5), 2)), fond, k); o.b = Math.max(o.b, lis(w * 2, w, d)); o.n = Math.max(o.n, (n === undefined ? .7 : n) * lis(w * 2.6, w, d)); o.l = Math.max(o.l, l * lis(w * 2.3, w * .85, d)); }; };
  const talus = (P, w, h) => { const hors = boite2(P, w * 2); return (x, z, o) => { if (hors(x, z)) return; o.y += h * lis(w, 0, dPoly(x, z, P)) * (.7 + .6 * br(x * .3, z * .3)); }; };

  function terrain(X) {
    const L = X.L, H = new Float32Array(NX * NZ), S = new Float32Array(NX * NZ * 4), o = { y: 0, y0: 0, b: 0, n: 0, m: 0, l: 0 }, P = X.phase === 2 ? X.L.boss : null;
    const M = L.reliefs(X); let hP = 0;
    const calc = (x, z) => {
      o.b = o.n = o.m = o.l = 0; o.y = (fbm(x * .045 + 3, z * .045 + 7, 4) - .5) * 2.6 + (fbm(x * .22, z * .22, 3) - .5) * .75; L.base(x, z, o); o.y0 = o.y;
      for (let i = 0; i < M.length; i++) M[i](x, z, o);
    };
    if (P) { let s = 0; for (let k = 0; k < 16; k++) { calc(P[0] + Math.cos(k) * 7, P[1] + Math.sin(k) * 5); s += o.y; } hP = borne(s / 16, -1, 1.2); }
    for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
      const x = AX[i], z = AZ[j]; calc(x, z);
      if (P) { const d = Math.hypot((x - P[0]) * .92, z - P[1] + 1), q = lis(27, 16, d + (br(x * .3, z * .3) - .5) * 3); o.y = mix(o.y, hP + (fbm(x * .3, z * .3, 2) - .5) * .04, q); o.l *= 1 - q; o.m *= 1 - .8 * q; o.n = mix(o.n, .35 * br(x * .25 + 9, z * .25), q); }
      H[k] = o.y; S[k * 4] = o.b; S[k * 4 + 1] = o.n; S[k * 4 + 2] = o.m; S[k * 4 + 3] = o.l;
    }
    X.hP = hP; X.H = H;
    const pas = X.tel ? 2 : 1, nx = Math.floor((NX - 1) / pas) + 1, nz = Math.floor((NZ - 1) / pas) + 1, pos = new Float32Array(nx * nz * 3), nor = new Int8Array(nx * nz * 4), s4 = new Uint8Array(nx * nz * 4), R = X.L.roche === undefined ? 1 : X.L.roche;
    const h = (i, j) => H[borne(j, 0, NZ - 1) * NX + borne(i, 0, NX - 1)];
    for (let j = 0, v = 0; j < nz; j++) for (let i = 0; i < nx; i++, v++) {
      const a = i * pas, b = j * pas, k = b * NX + a; pos[v * 3] = AX[a]; pos[v * 3 + 1] = H[k]; pos[v * 3 + 2] = AZ[b];
      const i0 = Math.max(0, a - pas), i1 = Math.min(NX - 1, a + pas), j0 = Math.max(0, b - pas), j1 = Math.min(NZ - 1, b + pas); let gx = (h(i1, b) - h(i0, b)) / (AX[i1] - AX[i0]), gz = (h(a, j1) - h(a, j0)) / (AZ[j1] - AZ[j0]); const l = 1 / Math.hypot(gx, gz, 1);
      nor[v * 4] = -gx * l * 127; nor[v * 4 + 1] = l * 127; nor[v * 4 + 2] = -gz * l * 127;
      const cr = borne(1 + (H[k] * 4 - h(i0, b) - h(i1, b) - h(a, j0) - h(a, j1)) * .22 / pas, .45, 1.15);       // creux plus sombres
      s4[v * 4] = borne(Math.max(S[k * 4], R * lis(.86, .70, l)), 0, 1) * 255; s4[v * 4 + 1] = borne(1 - (1 - S[k * 4 + 1]) * Math.min(1, cr), 0, 1) * 255; s4[v * 4 + 2] = borne(S[k * 4 + 2], 0, 1) * 255; s4[v * 4 + 3] = borne(S[k * 4 + 3], 0, 1) * 255;
    }
    const ix = new Uint32Array((nx - 1) * (nz - 1) * 6); let q = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; ix[q++] = a; ix[q++] = a + nx; ix[q++] = a + 1; ix[q++] = a + 1; ix[q++] = a + nx; ix[q++] = a + nx + 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aS', new THREE.BufferAttribute(s4, 4, true)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 420);
    const t = L.tex, im = (n, c) => image(n + (c ? '' : '_n') + '.webp', { att: c ? L.attente : NRM }), u = { uA: { value: im(t[0], 1) }, uB: { value: im(t[1], 1) }, uNA: { value: im(t[0]) }, uNB: { value: im(t[1]) }, uBr: { value: bruit() }, uTA: { value: new THREE.Vector3().fromArray(L.teinte[0]) }, uTB: { value: new THREE.Vector3().fromArray(L.teinte[1]) }, uLu: { value: new THREE.Vector3().fromArray(lin(L.lueur || '#ff5a14')) }, uLq: { value: new THREE.Vector2(...(L.lq || [-1.9, 1.7])) }, uT: X.uT, uEch: { value: new THREE.Vector2(1 / (L.ech ? L.ech[0] : 6), 1 / (L.ech ? L.ech[1] : 8)) } };
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, envMapIntensity: .55 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u); s.vertexShader = 'attribute vec4 aS;varying vec4 vS;varying vec3 vP;varying float vRa;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=aS;vP=position;vRa=smoothstep(.80,.55,normal.y);');
      s.fragmentShader = 'uniform sampler2D uA,uB,uNA,uNB,uBr;uniform vec3 uTA,uTB,uLu;uniform float uT;uniform vec2 uEch,uLq;varying vec4 vS;varying vec3 vP;varying float vRa;vec3 gN;float gR;float gE;\n' + s.fragmentShader
        .replace('#include <map_fragment>', `vec2 pa=vP.xz*uEch.x,pb=vP.xz*uEch.y;vec4 z1=texture2D(uBr,vP.xz*.011),z2=texture2D(uBr,vP.zx*.043+.37);
vec3 a1=texture2D(uA,pa).rgb,a2=texture2D(uA,vec2(pa.y,-pa.x)*.37+.21).rgb;vec3 ca=mix(a1,a2*(.55+.95*a1.g),.42);vec2 pr=vec2(vP.x*.8+vP.z*.6,vP.y*1.15+z2.r*2.)*uEch.y*.55;vec3 cb=mix(texture2D(uB,pb).rgb,texture2D(uB,pr).rgb,vRa);cb*=.70+.75*texture2D(uB,pb.yx*.29+.4).g;cb*=1.-vRa*.30*smoothstep(.35,.65,texture2D(uBr,vec2(vP.y*.035,z1.g*.12)).g);
float lw=smoothstep(.36,.64,vS.x+(cb.g-ca.g)*.35*step(.02,vS.x)+(z2.b-.5)*.42*step(.02,vS.x)-.0);
vec3 na=texture2D(uNA,pa).rgb,nb=mix(texture2D(uNB,pb).rgb,texture2D(uNB,pr).rgb,vRa),nn=mix(na,nb,lw);vec3 co=mix(pow(ca,vec3(2.2))*uTA,pow(cb,vec3(2.2))*uTB,lw);
co*=.62+.76*z1.r;co=mix(co,co*vec3(1.12,1.,.86),z1.g*.5);float no=clamp(vS.y*(.72+.6*z2.r),0.,1.);co*=1.-.80*no;
float mo=clamp(vS.z*(.55+.9*z2.g),0.,1.),fl=smoothstep(.45,.80,mo+(z2.b-.5)*.35-(nn.x+nn.y-1.)*.15);co*=1.-.42*mo;gR=mix(max(nn.b,.60),.23,fl*.90);gN=vec3(nn.x*2.-1.,0.,nn.y*2.-1.)*(1.-.88*fl)*mix(.95,.70,lw);
gE=vS.w*vS.w*(.55+.9*z2.a)*pow(smoothstep(uLq.x+uLq.y,uLq.x-.1,vP.y),1.6);diffuseColor.rgb*=co;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(gN,0.)).xyz);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=uLu*gE*(.85+.15*sin(uT*1.7+vP.x*.3+vP.z*.2));');
    }; m.customProgramCacheKey = () => 'champ-sol';
    const o3 = new THREE.Mesh(g, m); o3.receiveShadow = true; o3.raycast = () => { }; o3.name = 'champ-sol'; X.monde.add(o3); X.tris += ix.length / 3;
    X.hauteur = (x, z) => { const i = cas(AX, DX, X0, X1, x), j = cas(AZ, DZ, Z0, Z1, z), u = borne((x - AX[i]) / (AX[i + 1] - AX[i]), 0, 1), v = borne((z - AZ[j]) / (AZ[j + 1] - AZ[j]), 0, 1), k = j * NX + i, a = H[k], b = H[k + 1], c = H[k + NX], d = H[k + NX + 1]; return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); };
  }

  /* ---------------- liquides : lave, mer, gouffre (une surface plate, un programme) */
  const LIQ_FS = `precision highp float;uniform sampler2D uBr;uniform vec3 uC1,uC2,uC3,uFog,uS;uniform float uT,uFd,uG;varying vec3 vP;varying vec3 vW;
void main(){vec2 p=vP.xz;vec3 c;vec3 v=normalize(cameraPosition-vW);
#if TYPE==0
 vec2 q=p*.021;vec4 a=texture2D(uBr,q+vec2(uT*.0022,uT*.0009)),b=texture2D(uBr,q*2.7-vec2(uT*.0031,0.)+a.rg*.10);float f=texture2D(uBr,p*.05+a.gr*.12+vec2(uT*.003,0.)).a;float cr=smoothstep(.30,.62,a.r*.5+b.g*.6);c=mix(uC2,uC1*(.6+b.b*1.2),cr);c+=mix(uC2*1.3,uC3,f)*pow(f,2.2)*(1.3-1.0*cr);c*=.95+.10*sin(uT*.9+a.r*20.);
#elif TYPE==1
 vec4 a=texture2D(uBr,p*.018+vec2(uT*.010,uT*.004)),b=texture2D(uBr,p*.055-vec2(uT*.018,uT*.010)),d=texture2D(uBr,p*.16+vec2(uT*.03,0.)+b.rg*.1);vec3 n=normalize(vec3((a.r-.5)*.7+(b.g-.5)*.5,1.,(a.g-.5)*.7+(b.r-.5)*.5));float fr=pow(1.-max(dot(v,n),0.),4.);c=mix(uC1,uC2,clamp(fr*.9+.10*a.r,0.,1.));float sp=pow(max(dot(reflect(-v,n),uS),0.),60.);c+=vec3(.9,.95,1.)*sp*.5;
 float ho=smoothstep(.60,.78,a.r*.4+b.g*.45+d.b*.3);c=mix(c,uC3,ho*.5);float r=vP.y;c=mix(c,uC3,smoothstep(.30,.05,abs(fract(uG*.12-uT*.05)-.5))*0.);
#else
 vec4 a=texture2D(uBr,p*.008+vec2(uT*.0012,0.)),b=texture2D(uBr,p*.021-vec2(0.,uT*.002)+a.rg*.2);c=mix(uC1,uC2,smoothstep(.35,.75,a.r*.6+b.g*.5));c+=uC3*pow(smoothstep(.55,.95,b.r*.6+a.g*.5),2.);
#endif
 c=pow(max(c,0.),vec3(.4545));float D=length(cameraPosition-vW);c=mix(c,uFog,1.-exp(-uFd*uFd*D*D));gl_FragColor=vec4(c,1.);}`;
  function liquide(X, type, y, cols, x0, x1, z0, z1) {
    const v = h => ({ value: new THREE.Vector3().fromArray(lin(h)) }), m = new THREE.ShaderMaterial({ defines: { TYPE: type }, vertexShader: 'varying vec3 vP;varying vec3 vW;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vec4 w=vec4(vP,1.);vW=w.xyz;vP=position;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: LIQ_FS, fog: false, uniforms: { uBr: { value: bruit() }, uC1: v(cols[0]), uC2: v(cols[1]), uC3: v(cols[2]), uFog: { value: new THREE.Vector3().fromArray(aff(X.T.brume[0])) }, uS: { value: new THREE.Vector3().fromArray(X.T.soleil[0]).normalize() }, uT: X.uT, uFd: { value: X.T.brume[1] }, uG: { value: 0 } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const o = new THREE.Mesh(g, m); o.raycast = () => { }; o.name = 'champ-liquide'; X.monde.add(o); X.tris += 2; return o;
  }

  /* ================================================================ matière des objets et des soldats (un atlas de 16 matières) ================================================================ */
  const SOLDAT_GL = `attribute vec4 aC;varying vec4 vC;varying vec3 vNM;
#ifdef SOLDAT
attribute vec4 aI,aJ;uniform float uT;varying float vTe;
vec2 rot2(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c-p.y*s,p.x*s+p.y*c);}
/* aI : état, phase, vitesse, instant du dernier changement ; aJ : teinte, arme (0 lance, 1 lame, 2 arc, 3 cavalier, 4 hache), échelle, côté de la chute */
void soldat(inout vec3 p,inout vec3 n){
 float k=floor(aC.a*64.+.5),part=floor(k*.5),e=aI.x,ph=aI.y,vt=aI.z,t=uT+ph*9.,arme=aJ.y;bool chev=arme>2.5&&arme<3.5;vTe=mix(1.,aJ.x,mod(k,2.));
 bool ma=e>.5&&e<1.5,ch=e>1.5&&e<2.5,me=e>2.5&&e<3.5,ti=e>3.5&&e<4.5,mo=e>4.5&&e<5.5,fu=e>5.5&&e<6.5,pa=e>6.5;
 float w=uT*vt*(chev?2.6:4.1)+ph*6.283,sw=sin(w),A=ma?.42:(ch||fu)?.86:0.,a=0.;vec3 pv=vec3(0.,.5,0.);float dx=0.;
 float cy=fract(t*(.62+.3*ph)),fr=smoothstep(.0,.34,cy)*(1.-smoothstep(.36,.46,cy)),co=smoothstep(.36,.44,cy)*(1.-smoothstep(.50,.92,cy));   // élan, coup
 if(part==1.)a=A*sw;else if(part==2.)a=-A*sw;
 else if(part==3.){pv=vec3(0.,.8,.16);
  if(arme<.5){a=ma?.05*sw:(ch||pa)?-1.18+.05*sw:me?-1.22+.10*fr:fu?.5*sw:.015*sin(t*1.3)+(ph>.8?.16*max(0.,sin(t*4.)):0.);if(me)dx=-.10*fr+.26*co;if(ch)dx=.10;}
  else if(arme<1.5||arme>3.5){a=ma?-.35*sw:ch?.55+.25*sw:me?1.15*fr-1.25*co:fu?.8*sw:pa?.5:.04*sin(t*1.2)+(ph>.86?.7*max(0.,sin(t*3.)):0.);}
  else if(arme<2.5){float cq=fract(t*.24);if(ti){dx=-.13*smoothstep(.12,.55,cq)*(1.-smoothstep(.60,.62,cq));}else{a=(ma||ch)?-.5+.3*sw:-.75;}}
 }
 else if(part==4.){pv=vec3(0.,.8,-.16);if(arme>1.5&&arme<2.5)a=ti?.0:-.55+.25*sw*A;else a=ma?-.12*sw:(ch||pa)?.42:me?.30+.25*fr-.15*co:fu?-.7*sw:0.;}
 else if(part==5.){pv=vec3(-.09,.82,0.);a=-(.08+.55*min(1.,vt*.22)*step(.5,A*3.))+.10*sin(p.y*9.-t*7.+ph*9.)*(.82-p.y);}
 else if(part>5.5&&part<9.5){bool av=part<7.5;pv=vec3(av?.29:-.39,.66,0.);float d=(part==6.||part==9.)?0.:(ch||fu)?.7:3.14;a=((ch||fu)?.80:ma?.40:0.)*sin(w+d+((ch||fu)&&!av?2.2:0.));}
 else if(part==10.){pv=vec3(-.04,1.2,.16);a=ch?-.02+.03*sw:me?.10-.2*co:1.18;}
 else if(part==12.){pv=vec3(.34,.78,0.);a=((ch||fu)?-.18:0.)+((ma||ch||fu)?.10*sin(w+1.):.07*sin(t*.9));}
 if(a!=0.){p.xy=rot2(p.xy-pv.xy,a)+pv.xy;n.xy=rot2(n.xy,a);}p.x+=dx;
 bool ja=part==1.||part==2.||(part>5.5&&part<9.5);
 if(!chev&&!ja){float l=ch?-.24:fu?-.34:me?-.10-.26*co+.10*fr:ti?.10:pa?-.16:(ma?-.05:.015*sin(t*1.1));p.xy=rot2(p.xy-vec2(0.,.48),l)+vec2(0.,.48);n.xy=rot2(n.xy,l);}
 if(chev&&(part==10.||part==11.||part==5.||part==12.||part==0.)){float l=(ch||fu)?.055*sin(w+.6):0.;p.xy=rot2(p.xy-vec2(0.,.66),l)+vec2(0.,.66);n.xy=rot2(n.xy,l);}
 if(me)p.x+=.16*co*(chev?0.:1.)-.05*fr;
 if(A>0.)p.y+=(chev?.075:.035)*A*abs(cos(w));
 if(mo){float q=clamp((uT-aI.w)/(chev?.8:.55),0.,1.);q=q*q;if(chev){float r=1.45*q*aJ.w;p.zy=rot2(p.zy,r);n.zy=rot2(n.zy,r);p.y+=.10*q;}else{float r=(aJ.w>0.?1.50:-1.46)*q;p.xy=rot2(p.xy,r);n.xy=rot2(n.xy,r);p.y+=.095*q;}}
}
#endif
`;
  /* atlas_n : relief dans rouge / vert, rugosité dans bleu. La hauteur de la normale se recalcule, sinon le métal et la glace s'éclairent à l'envers. */
  const RELIEF_GL = THREE.ShaderChunk.normal_fragment_maps.replace(/vec3 mapN\s*=[^;]+;/, 'vec3 mapN=vec3(nT.rg*2.-1.,0.);mapN.z=sqrt(max(.04,1.-dot(mapN.xy,mapN.xy)));');
  function matObjets(X, soldat) {
    const at = image('atlas.webp', { coul: 1, brut: 1, net: 1, att: '#6b6258' }), an = image('atlas_n.webp', { brut: 1, net: 1, att: NRM }), N = X.L.poudre || ['#6a5f52', .0], u = { uT: X.uT, uPo: { value: new THREE.Vector4(...lin(N[0]), N[1]) }, uFe: { value: 1 } };
    const m = new THREE.MeshStandardMaterial({ map: at, normalMap: an, roughness: 1, metalness: 0, envMapIntensity: .7 }); m.normalScale.set(soldat ? .5 : 1.1, soldat ? -.5 : -1.1); if (soldat) m.defines = Object.assign(m.defines || {}, { SOLDAT: 1 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u); s.vertexShader = SOLDAT_GL + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 pS=position;\n#ifdef SOLDAT\nsoldat(pS,objectNormal);\nvNM=normalize(mat3(instanceMatrix)*objectNormal);\n#else\nvNM=objectNormal;\n#endif').replace('#include <begin_vertex>', 'vec3 transformed=pS;\n#ifdef SOLDAT\ntransformed*=smoothstep(2.7,3.2,length((modelViewMatrix*instanceMatrix*vec4(0.,1.1,0.,1.)).xyz));\n#endif\nvC=vec4(pow(aC.rgb,vec3(2.2)),aC.a);');
      s.fragmentShader = 'varying vec4 vC;varying vec3 vNM;uniform vec4 uPo;uniform float uT,uFe;\n#ifdef SOLDAT\nvarying float vTe;\n#endif\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nvec3 nT=texture2D(normalMap,vUv).rgb;diffuseColor.rgb*=vC.rgb;\n#ifdef SOLDAT\ndiffuseColor.rgb*=vTe*1.22;\n#else\nfloat ng=uPo.a*smoothstep(.42,.80,vNM.y+(nT.r+nT.g-1.)*.55);diffuseColor.rgb=mix(diffuseColor.rgb,uPo.rgb*(.35+.65*min(1.,vC.g*1.4)),ng);\n#endif')
        .replace('#include <roughnessmap_fragment>', '\n#ifdef SOLDAT\nfloat roughnessFactor=clamp(nT.b+.20,.52,1.);\n#else\nfloat roughnessFactor=clamp(nT.b,.2,1.);\n#endif\n').replace('#include <metalnessmap_fragment>', 'vec2 cel=floor(vUv*4.);float metalnessFactor=cel.y==1.&&cel.x<1.5?.42*(1.-smoothstep(.55,.8,nT.b)):0.;')
        .replace('#include <normal_fragment_maps>', RELIEF_GL).replace('#include <emissivemap_fragment>', '#ifndef SOLDAT\nif(vC.a>.01){float br=pow(texture2D(map,vUv).g,2.2);totalEmissiveRadiance+=vec3(1.,.26,.05)*vC.a*uFe*(.02+34.*br)*(.8+.2*sin(uT*5.+vUv.x*60.));}\n#endif');
    }; m.customProgramCacheKey = () => 'champ-objet' + (soldat ? '-s' : ''); m.userData.u = u; return m;
  }
  function matOmbre(X) {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.defines = Object.assign(m.defines || {}, { SOLDAT: 1 });
    m.onBeforeCompile = s => { s.uniforms.uT = X.uT; s.vertexShader = SOLDAT_GL + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position,nS=vec3(0.,1.,0.);soldat(transformed,nS);'); }; m.customProgramCacheKey = () => 'champ-ombre'; return m;
  }

  /* ---------------- objets posés : on note tout, puis on soude par blocs quand les modèles sont là */
  function objets(X) {
    const L = [], rel = X.hauteur, B = X.L.boss;
    X.pose = (nom, x, z, o) => { o = o || {}; if (X.tel && o.pc) return; L.push(Object.assign({ nom, x, z }, o)); };
    X.soude = () => {
      const O = F.obj; if (!O || X.mort) return; const M4 = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), v = new THREE.Vector3(), N3 = new THREE.Matrix3(), blocs = {};
      L.forEach(o => {
        const g = O[o.nom]; if (!g) return; const s = o.s || 1, h = g.h * (o.sy || s) + (o.dy || 0);
        if (X.phase === 2 && !o.loin) { const d = Math.hypot(o.x - B[0], o.z - B[1]) - Math.min(6, g.r * s); if (d < 13 && !(h < .5 && d > 8)) return; if (d < 20 && h > 2.6) return; if (o.z > B[1] + 5 && d < 46 && h > 1.9) return; }
        if (X.phase === 1 && !o.loin && !o.force) { if (Math.abs(o.z) < 21 && Math.abs(o.x) < 45 && h > 3.6) return; if (o.z > 27 && h > 3.4 && Math.abs(o.x) < 56) return; }
        const k = o.loin ? 'loin' : (o.x < -14 ? 'a' : o.x < 22 ? 'b' : 'c'); (blocs[k] = blocs[k] || []).push([g, o, s]);
      });
      X.blocs.forEach(b => { X.monde.remove(b); b.geometry.dispose(); }); X.blocs = [];
      if (!X.mObj) X.mObj = matObjets(X, 0);
      Object.keys(blocs).forEach(k => {
        let nv = 0, ni = 0; blocs[k].forEach(([g]) => { nv += g.p.length / 3; ni += g.i.length; }); const p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), u = new Uint16Array(nv * 2), c = new Uint8Array(nv * 4), I = new Uint32Array(ni); let a = 0, b = 0;
        blocs[k].forEach(([g, o, s]) => {
          const y = (o.y !== undefined ? o.y : rel(o.x, o.z)) + (o.dy || 0); E.set((o.rx || 0) * RAD, (o.r || 0) * RAD, (o.rz || 0) * RAD, 'YXZ'); Q.setFromEuler(E); M4.compose(v.set(o.x, y, o.z), Q, new THREE.Vector3(o.sx || s, o.sy || s, o.sz || s)); N3.getNormalMatrix(M4);
          const e = M4.elements, f = N3.elements, q = g.p.length / 3, t = o.t || [1, 1, 1];
          for (let i = 0; i < q; i++) {
            const x = g.p[i * 3], Y = g.p[i * 3 + 1], z = g.p[i * 3 + 2], j = (a + i) * 3, w = (a + i) * 4; p[j] = e[0] * x + e[4] * Y + e[8] * z + e[12]; p[j + 1] = e[1] * x + e[5] * Y + e[9] * z + e[13]; p[j + 2] = e[2] * x + e[6] * Y + e[10] * z + e[14];
            const nx = g.n[i * 4], ny = g.n[i * 4 + 1], nz = g.n[i * 4 + 2]; let A = f[0] * nx + f[3] * ny + f[6] * nz, D = f[1] * nx + f[4] * ny + f[7] * nz, G = f[2] * nx + f[5] * ny + f[8] * nz; const l = 127 / (Math.hypot(A, D, G) || 1); n[w] = A * l; n[w + 1] = D * l; n[w + 2] = G * l;
            c[w] = Math.min(255, g.c[w - a * 4] * t[0]); c[w + 1] = Math.min(255, g.c[w - a * 4 + 1] * t[1]); c[w + 2] = Math.min(255, g.c[w - a * 4 + 2] * t[2]); c[w + 3] = g.c[w - a * 4 + 3];
          }
          u.set(g.u, a * 2); for (let i = 0; i < g.i.length; i++) I[b + i] = g.i[i] + a; a += q; b += g.i.length;
        });
        const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(n, 4, true)); G.setAttribute('uv', new THREE.BufferAttribute(u, 2, true)); G.setAttribute('aC', new THREE.BufferAttribute(c, 4, true)); G.setIndex(new THREE.BufferAttribute(I, 1)); G.computeBoundingSphere();
        const m = new THREE.Mesh(G, X.mObj); m.castShadow = k !== 'loin'; m.receiveShadow = true; m.raycast = () => { }; m.name = 'champ-objets-' + k; X.monde.add(m); X.blocs.push(m); X.tris += ni / 3; X.trisObj = (X.trisObj || 0) + ni / 3;
      });
    };
  }
  /* objet qui bouge (bras de catapulte, tour de siège, pierre) : un InstancedMesh par modèle */
  function mobile(X, nom, n) {
    const m = { n, m: null, M: [] }; for (let i = 0; i < n; i++) m.M.push(new THREE.Matrix4().makeScale(0, 0, 0));
    m.fait = () => { if (m.m || !F.obj || !F.obj[nom] || X.mort) return; const g = F.obj[nom], G = geo(g), o = new THREE.InstancedMesh(G, X.mObj || (X.mObj = matObjets(X, 0)), n); o.castShadow = !X.tel; o.frustumCulled = false; o.raycast = () => { }; o.name = 'champ-' + nom; m.m = o; m.M.forEach((k, i) => o.setMatrixAt(i, k)); o.instanceMatrix.needsUpdate = true; X.monde.add(o); X.tris += g.i.length / 3 * n; };
    m.met = (i, M) => { m.M[i].copy(M); if (m.m) { m.m.setMatrixAt(i, M); m.m.instanceMatrix.needsUpdate = true; } }; X.mobiles.push(m); return m;
  }
  function geo(g) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(g.p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(g.n, 4, true)); G.setAttribute('uv', new THREE.BufferAttribute(g.u, 2, true)); G.setAttribute('aC', new THREE.BufferAttribute(g.c, 4, true)); G.setIndex(new THREE.BufferAttribute(g.i, 1)); G.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500); return G; }

  /* ---------------- étendards : une étoffe qui claque au vent, un seul dessin pour tous */
  function etendards(X) {
    const L = []; X.etendard = (x, z, camp, o) => { o = o || {}; if (o.mat !== false) X.pose('hampe', x, z, { s: o.s || 1, y: o.y, r: o.r || 0, t: o.t }); L.push([x, z, camp, o]); };
    X.finEtendards = () => {
      const n = L.length; if (!n) return; const nx = X.tel ? 5 : 7, ny = X.tel ? 6 : 9, g = new THREE.PlaneGeometry(1.36, 2.5, nx, ny); g.translate(0, -1.25, 0); const a = new Float32Array(n * 4), m = new THREE.MeshStandardMaterial({ map: blason(), roughness: .95, metalness: 0, side: THREE.DoubleSide, alphaTest: .5, envMapIntensity: .6 });
      m.onBeforeCompile = s => { s.uniforms.uT = X.uT; s.vertexShader = 'attribute vec4 aF;uniform float uT;varying float vPl;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvUv.x=vUv.x*.5+aF.x*.5;').replace('#include <begin_vertex>', 'vec3 transformed=position;float q=-position.y/2.5,ph=aF.y,on=sin(q*5.5-uT*(4.2+aF.w)+ph+position.x*1.8)*.30*q+sin(q*11.-uT*7.3+ph*2.+position.x*3.)*.10*q;float so=q*q*(1.05+.35*sin(uT*.9+ph));transformed.z+=on+so*1.15;transformed.y+=so*.42;transformed.x+=on*.18;vPl=on;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(-.5*cos(-position.y*2.2-uT*4.2+aF.y+position.x*1.8),.45*cos(-position.y*2.2-uT*4.2+aF.y+position.x*1.8)*min(1.,-position.y),1.));'); s.fragmentShader = 'varying float vPl;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=.86+vPl*1.1;'); }; m.customProgramCacheKey = () => 'champ-etoffe';
      const o = new THREE.InstancedMesh(g, m, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), R = suite(77);
      L.forEach(([x, z, c, p], i) => { const s = p.s || 1, y = (p.y !== undefined ? p.y : X.hauteur(x, z)) + (p.h || 4.55) * s; E.set(0, (p.r || 0) * RAD + PI / 2 + (R() - .5) * .3, 0); Q.setFromEuler(E); M.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(s, s * (p.l || 1), s)); o.setMatrixAt(i, M); a.set([c === 'allies' ? 0 : 1, R() * 6.28, 0, R() * 1.4], i * 4); });
      g.setAttribute('aF', new THREE.InstancedBufferAttribute(a, 4)); o.frustumCulled = false; o.raycast = () => { }; o.name = 'champ-etendards'; o.visible = !!X.pretOk; X.drapeaux = o; X.monde.add(o); X.tris += nx * ny * 2 * n;
    };
  }

  /* ================================================================ les armées ================================================================ */
  /* types demandés → modèles (allié, ennemi) ; tout autre mot donne le fantassin du camp */
  const TYPES = { lance: ['al_lance', 'en_noir'], lancier: ['al_lance', 'en_noir'], piquier: ['al_lance', 'en_noir'], epee: ['al_epee', 'en_mort'], fantassin: ['al_epee', 'en_mort'], garde: ['al_epee', 'en_noir'], archer: ['al_archer', 'en_archer'], arc: ['al_archer', 'en_archer'], cavalier: ['al_cavalier', 'en_brute'], cavalerie: ['al_cavalier', 'en_brute'], brute: ['al_epee', 'en_brute'], mort: ['al_epee', 'en_mort'], noir: ['al_lance', 'en_noir'] };
  const ARME = { al_lance: 0, en_noir: 0, al_epee: 1, en_mort: 1, al_archer: 2, en_archer: 2, al_cavalier: 3, en_brute: 4 }, TAILLE = { al_lance: 1.78, al_epee: 1.80, al_archer: 1.74, al_cavalier: 1.86, en_brute: 2.18, en_noir: 1.96, en_mort: 1.76, en_archer: 1.78 };
  const GARDE = 0, MARCHE = 1, CHARGE = 2, MELEE = 3, TIR = 4, MORT = 5, FUITE = 6, PARE = 7, PC_MAX = { al_lance: 225, al_epee: 200, al_archer: 64, al_cavalier: 34, en_brute: 54, en_noir: 205, en_mort: 215, en_archer: 64 };
  let SECOURS = null;
  function secours() {   // soldat simple si le fichier manque : trois volumes et une lance
    if (SECOURS) return SECOURS; const p = [], n = [], u = [], c = [], I = [], bo = (x, y, z, a, b, d, cel, col, part) => { [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(N => { const k = p.length / 3, t = N[0] ? [0, 1, 0] : [1, 0, 0], w = [N[1] * t[2] - N[2] * t[1], N[2] * t[0] - N[0] * t[2], N[0] * t[1] - N[1] * t[0]]; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j]) => { p.push(x + (N[0] + t[0] * i + w[0] * j) * a / 2, y + (N[1] + t[1] * i + w[1] * j) * b / 2, z + (N[2] + t[2] * i + w[2] * j) * d / 2); n.push(N[0] * 127, N[1] * 127, N[2] * 127, 0); u.push((cel % 4 + .3 + .2 * i) / 4 * 65535, ((cel >> 2) + .3 + .2 * j) / 4 * 65535); c.push(col[0], col[1], col[2], (part * 2 + (cel === 9 ? 1 : 0)) * 4); }); I.push(k, k + 1, k + 2, k, k + 2, k + 3); }); };
    bo(0, .65, 0, .2, .38, .3, 9, [150, 150, 160], 0); bo(0, .93, 0, .13, .15, .13, 5, [230, 230, 235], 0); bo(0, .25, -.08, .1, .5, .1, 10, [170, 150, 140], 1); bo(0, .25, .08, .1, .5, .1, 10, [170, 150, 140], 2); bo(.13, .8, .2, .03, 1.5, .03, 1, [200, 190, 180], 3); bo(.13, .62, -.24, .05, .4, .24, 9, [150, 150, 160], 4);
    return SECOURS = { p: new Float32Array(p), n: new Int8Array(n), u: new Uint16Array(u), c: new Uint8Array(c), i: new Uint16Array(I), h: 1.55, r: .4 };
  }
  const teint = (g, t) => Object.assign({}, g, { c: g.c.map((v, i) => i % 4 === 3 ? v : v * t[i % 4]) });
  function armees(X) {
    const BO = X.phase === 2 ? X.L.boss : null, POOL = {}, REG = [], tel = X.tel, KN = tel ? .5 : 1, R = suite(41), D = new THREE.Object3D(); let mSol = null, mOmb = null, tache = null, nT = 0; const TOTAL = Object.values(PC_MAX).reduce((a, b) => a + b, 0);
    const reserve = nom => { if (POOL[nom]) return POOL[nom]; const max = Math.max(6, Math.ceil(PC_MAX[nom] * (tel ? .58 : 1))); return POOL[nom] = { nom, max, S: [], m: null, I: null, J: null }; };
    const monteP = P => {
      if (P.m || X.mort || !X.solPret) return; const src = F.sol ? F.sol[P.nom + (tel ? '_b' : '')] || F.sol[P.nom] : teint(secours(), /^en_/.test(P.nom) ? [.62, .24, .20] : [.42, .52, .78]), G = geo(src); P.I = new THREE.InstancedBufferAttribute(new Float32Array(P.max * 4), 4); P.J = new THREE.InstancedBufferAttribute(new Float32Array(P.max * 4), 4); P.I.setUsage(THREE.DynamicDrawUsage); G.setAttribute('aI', P.I); G.setAttribute('aJ', P.J);
      if (tel) {
        if (!mSol) mSol = matObjets(X, 1); P.tri = src.i.length / 3; const loin = allege(geo(src), .115) || geo(src); loin.boundingSphere = G.boundingSphere;
        P.m = { count: 0, instanceMatrix: { array: new Float32Array(P.max * 16) }, geometry: { dispose() { } } }; P.v = [geo(src), loin].map((g, i) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(P.max * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(P.max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', a); g.setAttribute('aJ', b); const o = new THREE.InstancedMesh(g, mSol, P.max); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.count = 0; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.raycast = () => { }; o.name = 'champ-' + P.nom + (i ? '-loin' : ''); X.monde.add(o); return { o, a, b }; });
        P.S.forEach((s, i) => { ecritJ(P, i, s); s.sale = 1; }); return;
      }
      if (!mSol) { mSol = matObjets(X, 1); if (!tel) mOmb = matOmbre(X); } const o = new THREE.InstancedMesh(G, mSol, P.max); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.count = 0; o.frustumCulled = false; o.castShadow = !tel; o.receiveShadow = !tel; if (mOmb) o.customDepthMaterial = mOmb; o.raycast = () => { }; o.name = 'champ-' + P.nom; P.m = o; X.monde.add(o); P.tri = src.i.length / 3; P.S.forEach((s, i) => { ecritJ(P, i, s); s.sale = 1; });
    };
    const ecritJ = (P, i, s) => { if (P.J) { P.J.setXYZW(i, s.te, ARME[P.nom], 1, s.cote); P.J.needsUpdate = true; } };
    /* un soldat : prend une place libre, sinon celle du plus ancien tombé */
    const nait = (P, r, x, z, cap) => {
      let s = null, i = P.S.length; if (i < P.max) { s = { P, i }; P.S.push(s); } else { let t = 1e9; for (const k of P.S) if ((k.libre || k.e === MORT) && k.t0 < t) { t = k.t0; s = k; } if (!s) return null; }
      Object.assign(s, { r, x, z, y: X.hauteur(x, z) + (r.haut || 0), cap, ph: R(), te: .78 + .44 * R(), ec: TAILLE[P.nom] * (.94 + .12 * R()), e: GARDE, v: 0, t0: X.uT.value, cote: R() < .6 ? 1 : -1, tx: x, tz: z, bx: 0, bz: 0, adv: null, att: 0, libre: 0, sale: 1, enf: 0, tr: (R() - .5) * .16 }); ecritJ(P, s.i, s); return s;
    };
    const etat = (s, e, v) => { if (s.e !== e) { s.e = e; s.t0 = X.uT.value; s.sale = 1; } if (v !== undefined && Math.abs(s.v - v) > .05) { s.v = v; s.sale = 1; } };
    const tue = s => { if (s.e === MORT) return; const r = s.r; r.viv = r.viv.filter(k => k !== s); if (s.adv) { if (s.adv.adv === s) s.adv.adv = null; s.adv = null; } etat(s, MORT, 0); s.y = X.hauteur(s.x, s.z) + (r.haut || 0); r.morts.push(s); };
    /* place dans la formation : rangs perpendiculaires au cap, décalés d'un demi-pas */
    const rang = (r, i) => { const f = r.front, l = Math.floor(i / f), k = i % f, n = Math.min(f, r.viv.length - l * f); const u = (k - (n - 1) / 2 + (l % 2) * .5) * r.esp + (r.J[i % r.J.length] - .5) * .55, d = -l * r.prof + (r.J[(i * 7 + 3) % r.J.length] - .5) * .5, c = Math.cos(r.cap), s = Math.sin(r.cap); return [r.x + c * d + s * u, r.z - s * d + c * u]; };
    // cap : angle autour de y, 0 = regarde vers +x ; avancer = (cos, -sin)
    const vers = (x0, z0, x1, z1) => Math.atan2(-(z1 - z0), x1 - x0);
    function regiment(camp, type, n, x, z, o) {
      o = o || {}; const en = camp === 'ennemis' || camp === 'ennemi' ? 1 : 0, nom = (TYPES[type] || TYPES.epee)[en], P = reserve(nom), cav = nom === 'al_cavalier', nv = Math.max(1, Math.round(n * KN));
      const r = { camp: en ? 'ennemis' : 'allies', nom, type, n0: n, x, z, cap: o.cap !== undefined ? o.cap : en ? PI : 0, esp: (o.esp || (cav ? 2.5 : nom === 'en_brute' ? 1.9 : 1.35)) * (tel ? 1.14 : 1), prof: o.prof || (cav ? 3.6 : 1.7), front: Math.max(1, o.front ? Math.round(o.front * (tel ? .7 : 1)) : Math.ceil(Math.sqrt(nv * 2.6))), haut: o.haut || 0, viv: [], morts: [], ordre: 'garde', v: 1.4, J: Array.from({ length: 31 }, R), but: null, cible: null, usure: o.usure === undefined ? 1 : o.usure, renfort: o.renfort || null, tC: 0, logi: n };
      for (let i = 0; i < nv; i++) { r.viv.length = i + 1; const p = rang(r, i); r.viv.length = i; const s = nait(P, r, p[0], p[1], r.cap); if (!s) break; r.viv.push(s); } r.k = r.viv.length ? n / r.viv.length : 1;
      const A = {
        r, camp: r.camp, type,
        va(x1, z1, v) { r.ordre = 'va'; r.v = v || 1.6; r.but = [x1, z1]; r.cible = null; if (Math.hypot(x1 - r.x, z1 - r.z) > .5) r.cap = vers(r.x, r.z, x1, z1); return A; },
        attaque(c, v) { r.ordre = 'attaque'; r.cible = c && c.r ? c.r : c || null; r.v = v || (cav ? 7.5 : 3.6); r.contact = 0; return A; },
        tire(c, feu) { r.ordre = 'tir'; r.cible = c && c.r ? c.r : c || null; r.feu = feu; r.tC = X.uT.value + .5 + R() * 2; const q = lieuDe(r.cible); if (q) r.cap = vers(r.x, r.z, q[0], q[1]); return A; },
        garde(cap) { r.ordre = 'garde'; if (cap !== undefined) r.cap = cap; return A; },
        pare() { r.ordre = 'pare'; return A; },
        fuit(v) { r.ordre = 'fuite'; r.v = v || 4.2; r.viv.forEach(s => { s.tx = s.x + (en ? 1 : -1) * (30 + 25 * R()); s.tz = s.z + (R() - .5) * 26; s.adv = null; s.att = R() * .9; }); return A; },
        pertes(k) { k = Math.min(r.logi, Math.max(0, k)); r.logi -= k; let m = r.viv.length - Math.ceil(r.logi / r.k); while (m-- > 0 && r.viv.length) { const V = r.viv, a = V[(R() * Math.min(V.length, r.front)) | 0]; tue(a); } return A; },
        vivants() { return Math.round(r.logi); }, pos() { return { x: r.x, z: r.z }; }, retire() { r.fini = 1; r.viv.concat(r.morts).forEach(s => { s.libre = 1; s.sale = 1; s.e = MORT; s.ec = 0; }); r.viv = []; r.morts = []; const i = REG.indexOf(A); if (i >= 0) REG.splice(i, 1); }
      }; REG.push(A); if (X.solPret) monteP(P); return A;
    }
    const lieuDe = c => !c ? null : c.viv ? [c.x, c.z] : c.pos ? (c = c.pos(), [c.x, c.z]) : [c.x, c.z];
    function mene(A, dt, T) {
      const r = A.r, V = r.viv; if (!V.length && !r.renfort) return; let mx = 0, mz = 0;
      if (r.ordre === 'va') { const dx = r.but[0] - r.x, dz = r.but[1] - r.z, d = Math.hypot(dx, dz), p = Math.min(d, r.v * dt); if (d > .05) { r.x += dx / d * p; r.z += dz / d * p; } else { r.ordre = 'garde'; } }
      if (r.ordre === 'attaque') {
        const q = lieuDe(r.cible); if (!q) r.ordre = 'garde'; else {
          const dx = q[0] - r.x, dz = q[1] - r.z, d = Math.hypot(dx, dz) || 1, c = r.cible, por = 3.2 + V.length / r.front * r.prof * .35 + (c.viv ? c.viv.length / c.front * c.prof * .35 : 0);
          if (d > por && !r.contact) { r.cap = vers(r.x, r.z, q[0], q[1]); r.x += dx / d * r.v * dt; r.z += dz / d * r.v * dt; }
          else if (!r.contact) { r.contact = T; if (c.viv && c.ordre !== 'attaque' && c.ordre !== 'fuite') { c.ordre = 'attaque'; c.cible = r; c.contact = T; c.v = 2.4; } }
        }
      }
      if (r.ordre === 'tir' && T > r.tC && V.length) { r.tC = T + 4.2 + R() * 2.4; const q = lieuDe(r.cible); if (q) { const n = V.length; for (let i = 0; i < n; i++) { const s = V[i]; X.fleche(s.x + Math.cos(s.cap) * .5, s.y + 1.35, s.z - Math.sin(s.cap) * .5, q[0] + (R() - .5) * 9, q[1] + (R() - .5) * 8, r.feu || 0, R() * .7); } } }
      const cont = r.ordre === 'attaque' && r.contact, C = cont && r.cible && r.cible.viv ? r.cible : null;
      if (cont && T > r.tC) {   // la mêlée : appariements, chutes
        r.tC = T + .35 + R() * .5; if (C) { V.forEach(s => { if (!s.adv && C.viv.length) { let m = null, d = 1e9; for (let k = 0; k < 5; k++) { const c = C.viv[(R() * C.viv.length) | 0], e = Math.hypot(c.x - s.x, c.z - s.z) + (c.adv ? 6 : 0); if (e < d) { d = e; m = c; } } if (m && !m.adv) { s.adv = m; m.adv = s; const k = .5 + (R() - .5) * .3; s.lx = m.lx = mix(s.x, m.x, k); s.lz = m.lz = mix(s.z, m.z, k); } else if (m) { s.lx = m.x + (R() - .5) * 2.4; s.lz = m.z + (R() - .5) * 2.4; s.bade = T + 2; } } }); }
        if (r.usure && R() < .5 * r.usure * Math.min(1, V.length / 8)) { const L = V.filter(s => s.e === MELEE); if (L.length) { const s = L[(R() * L.length) | 0]; if (r.renfort || V.length > 3) { tue(s); if (!r.renfort) r.logi = Math.max(0, r.logi - r.k); if (R() < .4) X.poussiere(s.x, s.z, .7); } } }
      }
      if (r.renfort) {   // front permanent : les tombés sont remplacés par l'arrière
        for (let i = r.morts.length - 1; i >= 0; i--) { const s = r.morts[i], a = T - s.t0; if (a > 7 + s.ph * 7) { s.enf += dt * .16; s.sale = 1; if (s.enf > .5) { r.morts.splice(i, 1); s.libre = 1; const P = s.P, e = r.renfort, k = nait2(P, s, r, e[0] + (R() - .5) * (e[2] || 5), e[1] + (R() - .5) * (e[3] || 9)); V.push(k); } } }
      }
      const co = Math.cos(r.cap), si = Math.sin(r.cap); let i = 0;
      for (const s of V) {
        const k = i++; let vit = 0, al = GARDE, cap = r.cap, tx, tz;
        if (r.ordre === 'fuite') { if ((s.att -= dt) > 0) { continue; } tx = s.tx; tz = s.tz; vit = r.v * (.85 + .4 * s.ph); al = FUITE; }
        else if (cont && C) { if (s.adv) { const a = s.adv, d = Math.hypot(a.x - s.x, a.z - s.z) || 1, g = r.nom === 'al_cavalier' || a.r.nom === 'al_cavalier' ? 1.7 : 1.0, ux = (s.x - a.x) / d, uz = (s.z - a.z) / d; tx = s.lx + ux * g * .62; tz = s.lz + uz * g * .62; cap = vers(s.x, s.z, a.x, a.z); al = d < g * 2.4 ? MELEE : CHARGE; vit = al === MELEE ? 1.1 : r.v * (.8 + .4 * s.ph); if (al === MELEE) { s.lx += Math.sin(T * .7 + s.ph * 20) * .12 * dt; s.lz += Math.cos(T * .6 + s.ph * 31) * .12 * dt; } } else if (s.lx !== undefined) { tx = s.lx; tz = s.lz; vit = 2.6; al = CHARGE; cap = vers(s.x, s.z, C.x, C.z); if (Math.hypot(tx - s.x, tz - s.z) < .6) al = MELEE; } else { const p = rang(r, k); tx = p[0]; tz = p[1]; vit = 2; al = MARCHE; } }
        else if (cont) { const q = lieuDe(r.cible), a = s.ph * 6.28; tx = q[0] + Math.cos(a) * (1.5 + 3 * ((s.ph * 7) % 1)); tz = q[1] + Math.sin(a) * (1.5 + 3 * ((s.ph * 11) % 1)); vit = r.v; al = CHARGE; cap = vers(s.x, s.z, q[0], q[1]); if (Math.hypot(tx - s.x, tz - s.z) < .5) al = MELEE; }
        else { const p = rang(r, k); tx = p[0]; tz = p[1]; const va = r.ordre === 'va' || r.ordre === 'attaque'; vit = va ? r.v * 1.15 : Math.max(1.6, r.v * .8); al = va ? (r.v > 2.6 ? CHARGE : MARCHE) : r.ordre === 'tir' ? TIR : r.ordre === 'pare' ? PARE : GARDE; }
        const dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz); let e = al;
        if (d > (s.va ? .08 : .45)) { s.va = 1; const p = Math.min(d, vit * (.86 + .28 * s.ph) * dt); s.x += dx / d * p; s.z += dz / d * p; if (BO) { const bx = s.x - BO[0], bz = s.z - BO[1], q = Math.hypot(bx * .86, bz); if (q < 14.5) { s.x = BO[0] + bx * 14.5 / (q || 1); s.z = BO[1] + bz * 14.5 / (q || 1); } } if (al !== MELEE) { cap = vers(0, 0, dx, dz); if (al === GARDE || al === TIR || al === PARE) e = MARCHE; if (e === MARCHE && vit > 2.6) e = CHARGE; } s.y = X.hauteur(s.x, s.z) + r.haut; if (al !== MELEE) etat(s, e, vit); else etat(s, MELEE, .6); s.sale = 1; }
        else { s.va = 0; etat(s, al === MARCHE || al === CHARGE || al === FUITE ? GARDE : al, 0); cap += s.tr; if (r.ordre === 'fuite') { s.ec = Math.max(0, s.ec - dt); s.sale = 1; } }
        let da = cap - s.cap; da -= Math.round(da / (2 * PI)) * 2 * PI; if (Math.abs(da) > .01) { s.cap += da * Math.min(1, dt * 7); s.sale = 1; } mx += s.x; mz += s.z;
      }
      if (cont && V.length) { r.x = mix(r.x, mx / V.length, .05); r.z = mix(r.z, mz / V.length, .05); }
    }
    const nait2 = (P, s, r, x, z) => { Object.assign(s, { r, x, z, y: X.hauteur(x, z), cap: r.cap, e: CHARGE, v: r.v, t0: X.uT.value, adv: null, lx: undefined, libre: 0, enf: 0, sale: 1, va: 1, ph: R(), ec: TAILLE[P.nom] * (.94 + .12 * R()) }); ecritJ(P, s.i, s); return s; };
    const ombres = () => { const g = new THREE.CircleGeometry(1, 8); g.rotateX(-PI / 2); const m = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); tache = new THREE.InstancedMesh(g, m, Math.ceil(TOTAL * .58) + 16); tache.frustumCulled = false; tache.raycast = () => { }; tache.renderOrder = 1; tache.name = 'champ-taches'; X.monde.add(tache); };
    let tour = 0, dtA = 0;
    return {
      regiment, regiments: REG, pret() { X.solPret = 1; Object.values(POOL).forEach(monteP); }, tue,
      frame(T, dt) {
        dt = Math.min(dt, .1); dtA += dt; if (tel && (tour ^= 1)) return; for (let i = REG.length - 1; i >= 0; i--) mene(REG[i], dtA, T); dtA = 0; let nt = 0; if (tel && !tache && X.solPret) ombres();
        for (const k in POOL) { const P = POOL[k]; if (!P.m) continue; const M = P.m.instanceMatrix.array, I = P.I.array; let ch = 0; P.m.count = P.S.length;
          for (let i = 0; i < P.S.length; i++) { const s = P.S[i]; if (tache && s.ec > 0 && s.e !== MORT) { const a = tache.instanceMatrix.array, j = nt++ * 16; a.fill(0, j, j + 16); const q = P.nom === 'al_cavalier' ? 1.1 : .52; a[j] = q; a[j + 5] = 1; a[j + 10] = q * .8; a[j + 12] = s.x + .15; a[j + 13] = s.y + .06; a[j + 14] = s.z; a[j + 15] = 1; } if (!s.sale) continue; ch = 1; s.sale = 0; const j = i * 16, e = s.ec, c = Math.cos(s.cap) * e, q = Math.sin(s.cap) * e; M[j] = c; M[j + 1] = 0; M[j + 2] = -q; M[j + 3] = 0; M[j + 4] = 0; M[j + 5] = e; M[j + 6] = 0; M[j + 7] = 0; M[j + 8] = q; M[j + 9] = 0; M[j + 10] = c; M[j + 11] = 0; M[j + 12] = s.x; M[j + 13] = s.y - s.enf; M[j + 14] = s.z; M[j + 15] = 1; const w = i * 4; I[w] = s.e; I[w + 1] = s.ph; I[w + 2] = s.v; I[w + 3] = s.t0; }
          if (ch) { P.m.instanceMatrix.needsUpdate = true; P.I.needsUpdate = true; } }
        if (tache) { tache.count = nt; tache.instanceMatrix.needsUpdate = true; }
      },
      cadre(fr, cam) {
        const c = cam.matrixWorld.elements, w = X.monde.position, tx = c[12] - w.x, tz = c[14] - w.z, F_ = 1 / Math.tan(cam.fov * RAD / 2), l2 = 13 * F_ * 13 * F_;
        for (const k in POOL) { const P = POOL[k]; if (!P.v) continue; const M = P.m.instanceMatrix.array, I = P.I.array, J = P.J.array, V = P.v; let n0 = 0, n1 = 0;
          for (let i = 0; i < P.S.length; i++) { const s = P.S[i]; if (s.ec <= 0) continue; BO_.center.set(s.x + w.x, s.y + .9 + w.y, s.z + w.z); BO_.radius = 1.7 * s.ec; if (!fr.intersectsSphere(BO_)) continue; const e = (s.x - tx) * (s.x - tx) + (s.z - tz) * (s.z - tz) > l2 ? 1 : 0, v = V[e], j = e ? n1++ : n0++, a = v.o.instanceMatrix.array; for (let q = 0; q < 16; q++) a[j * 16 + q] = M[i * 16 + q]; for (let q = 0; q < 4; q++) { v.a.array[j * 4 + q] = I[i * 4 + q]; v.b.array[j * 4 + q] = J[i * 4 + q]; } }
          [n0, n1].forEach((n, e) => { const v = V[e]; v.o.visible = n > 0; v.o.count = n; if (n) { v.o.instanceMatrix.needsUpdate = v.a.needsUpdate = v.b.needsUpdate = true; } }); }
      },
      /* balaye : une déflagration jette à terre les soldats proches */
      souffle(x, z, r) { let n = 0; REG.forEach(A => A.r.viv.slice().forEach(s => { if (n < 14 && Math.hypot(s.x - x, s.z - z) < r && !A.r.haut) { n++; tue(s); if (!A.r.renfort) A.r.logi = Math.max(0, A.r.logi - A.r.k); } })); return n; },
      compte() { let n = 0; for (const k in POOL) n += POOL[k].S.filter(s => !s.libre).length; return n; }, triangles() { let n = 0; for (const k in POOL) n += (POOL[k].tri || 0) * POOL[k].S.length; return n; },
      libere() { for (const k in POOL) { const P = POOL[k]; if (P.m) P.m.geometry.dispose(); } if (mSol) mSol.dispose(); if (mOmb) mOmb.dispose(); if (tache) { tache.geometry.dispose(); tache.material.dispose(); } }
    };
  }
  /* petit groupe d'hommes en une seule forme : quatre silhouettes par copie */
  const GRAP = {};
  function grappe(g, k) {
    if (GRAP[k]) return GRAP[k]; const nv = g.p.length / 3, ni = g.i.length, o = { p: new Float32Array(nv * k * 3), n: new Int8Array(nv * k * 4), u: new Uint16Array(nv * k * 2), c: new Uint8Array(nv * k * 4), i: new Uint16Array(ni * k) }, D = [[-.35, -.32, .3, 1], [.33, -.38, -.4, .95], [-.12, .36, .15, 1.05], [.52, .30, -.2, .98]];
    for (let q = 0; q < k; q++) { const [dx, dz, a, s] = D[q], C = Math.cos(a), S = Math.sin(a); for (let v = 0; v < nv; v++) { const j = (q * nv + v) * 3, w = (q * nv + v) * 4, x = g.p[v * 3], z = g.p[v * 3 + 2], nx = g.n[v * 4], nz = g.n[v * 4 + 2]; o.p[j] = (x * C + z * S) * s + dx; o.p[j + 1] = g.p[v * 3 + 1] * s; o.p[j + 2] = (z * C - x * S) * s + dz; o.n[w] = nx * C + nz * S; o.n[w + 1] = g.n[v * 4 + 1]; o.n[w + 2] = nz * C - nx * S; } o.u.set(g.u, q * nv * 2); o.c.set(g.c, q * nv * 4); for (let v = 0; v < ni; v++) o.i[q * ni + v] = g.i[v] + q * nv; }
    return GRAP[k] = o;
  }
  /* armées lointaines : des carrés d'hommes à l'horizon, un dessin */
  function lointains(X) {
    const L = []; X.masse = (x, z, l, p, camp, r) => L.push([x, z, l, p, camp, r || 0]);
    X.finMasses = () => { if (X.tel && !X.masseSeule) { const T = L.slice(); X.masseSeule = 1; ['allies', 'ennemis'].forEach(c => { L.length = 0; T.forEach(m => { if ((m[4] === 'allies') === (c === 'allies')) L.push(m); }); X.finMasses(); }); return; }
      if (!F.sol || !F.sol.lointain || X.mort || !L.length) return; const pts = [], R = suite(9), e = X.tel ? 3.1 : 2.5; L.forEach(([x, z, l, p, c, r]) => { const a = r * RAD, C = Math.cos(a), S = Math.sin(a); for (let i = -l / 2; i < l / 2; i += e) for (let j = -p / 2; j < p / 2; j += e * 1.15) { if (R() < .10) continue; const u = i + (R() - .5) * 1.1, v = j + (R() - .5) * 1.1; pts.push([x + u * C + v * S, z - u * S + v * C, c, a + (c === 'allies' ? 0 : PI)]); } });
      const n = Math.min(pts.length, X.tel ? 90 : 900), G = geo(grappe(F.sol.lointain, X.tel ? 3 : 4)), I = new Float32Array(n * 4), J = new Float32Array(n * 4), m = new THREE.InstancedMesh(G, X.mLoin = matObjets(X, 1), n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), A = new THREE.Color(.36, .42, .56), B = new THREE.Color(.24, .15, .14), c = new THREE.Color();
      for (let i = 0; i < n; i++) { const p = pts[Math.floor(i * pts.length / n)], s = 1.72 + .25 * R(); E.set(0, p[3], 0); Q.setFromEuler(E); M.compose(V.set(p[0], X.hauteur(p[0], p[1]), p[1]), Q, Sc.set(s, s, s)); m.setMatrixAt(i, M); I.set([0, R(), 0, 0], i * 4); J.set([.7 + .5 * R(), 1, 1, 1], i * 4); m.setColorAt(i, c.copy(p[2] === 'allies' ? A : B).multiplyScalar(.75 + .5 * R())); }
      G.setAttribute('aI', new THREE.InstancedBufferAttribute(I, 4)); G.setAttribute('aJ', new THREE.InstancedBufferAttribute(J, 4)); m.frustumCulled = !!X.tel; if (X.tel) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; pts.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }); G.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, X.hauteur((x0 + x1) / 2, (z0 + z1) / 2) + 1, (z0 + z1) / 2), Math.hypot(x1 - x0, z1 - z0) / 2 + 8); } m.raycast = () => { }; m.name = 'champ-lointains'; X.monde.add(m); X.tris += n * G.index.count / 3; X.nLoin = n * (X.tel ? 3 : 4);
    };
  }

  /* ================================================================ fumées, feux, poussière, brume : un seul dessin (alpha prémultiplié : la fumée couvre, le feu éclaire) ================================================================ */
  const PART_VS = `attribute vec4 iA,iB,iC,iD;uniform float uT;uniform vec3 uVent;varying vec2 vU;varying vec4 vD;varying vec3 vK;varying float vF;uniform float uFd;
void main(){float L=abs(iB.w),ag=uT-iA.w,tr=0.;if(iB.w<0.){tr=floor(ag/L);ag=mod(ag,L);}float k=floor(iC.z),gl=fract(iC.z),q=ag/L,s1=fract(iC.w+tr*.618);
 if(ag<0.||ag>L||iA.w<-9e3){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec3 p=iA.xyz;float a=1.,ro=s1*6.283,s=mix(iC.x,iC.y,sqrt(q));
 if(k<.5){p+=iB.xyz*(1.-exp(-ag*.17))/.17+uVent*ag*(.35+.65*q);p.x+=sin(ag*.55+s1*9.)*.5*q;ro+=ag*.12*(s1-.5);a=smoothstep(0.,.07,q)*pow(1.-q,.75);}
 else if(k<1.5){p+=iB.xyz*ag;p.x+=(s1-.5)*.8*iC.x+uVent.x*ag*.5;p.z+=(fract(s1*7.3)-.5)*.6*iC.x;s=iC.x*(.55+.75*s1)*(1.-.62*q);ro=(s1-.5)*1.1+sin(ag*6.+s1*9.)*.12;a=smoothstep(0.,.12,q)*pow(1.-q,.8);}
 else if(k<2.5){p+=iB.xyz*(1.-exp(-ag*2.3))/2.3+uVent*ag*.45;a=smoothstep(0.,.05,q)*pow(1.-q,1.15);}
 else if(k<3.5){p+=iB.xyz*ag;p.x+=sin(uT*.11+s1*20.)*2.5;a=smoothstep(0.,.3,q)*smoothstep(1.,.7,q);ro=(s1-.5)*.5;}
 else if(k<4.5){p+=iB.xyz*ag;p.y-=8.5*ag*ag;s=iC.x;ro+=ag*7.;a=step(q,.98);}
 else{s=mix(iC.x,iC.y,1.-pow(1.-q,3.));a=pow(1.-q,2.);}
 vec4 m=modelMatrix*vec4(p,1.),v=viewMatrix*m;float c=cos(ro),n=sin(ro);vec2 o=position.xy;o=vec2(o.x*c-o.y*n,o.x*n+o.y*c)*s*(k>.5&&k<1.5?vec2(.72,1.25):k>2.5&&k<3.5?vec2(1.,.34):vec2(1.));v.xy+=o;
 if(k>3.5&&k<4.5)a*=smoothstep(3.,8.,-v.z);if(k<3.5&&k!=1.)a*=k>2.5?smoothstep(6.,26.,-v.z):smoothstep(1.2,7.,-v.z);
 vU=position.xy+.5;vD=vec4(iD.rgb,iD.a*a);vK=vec3(k,q,gl+floor(s1*4.)*2.);vF=1.-exp(-uFd*uFd*v.z*v.z);gl_Position=projectionMatrix*v;}`;
  const PART_FS = `precision highp float;varying vec2 vU;varying vec4 vD;varying vec3 vK;varying float vF;uniform sampler2D uFu;uniform vec3 uFog,uSol,uAmb;
void main(){float k=vK.x,q=vK.y,ce=floor(vK.z*.5),gl=vK.z-ce*2.;vec2 u=(vec2(mod(ce,2.),floor(ce*.5))+clamp(vU,.02,.98))*.5;vec4 t=texture2D(uFu,u);vec3 c;float a,co=1.;
 if(k<.5||(k>1.5&&k<3.5)){a=min(1.,t.b*1.28)*vD.a;c=vD.rgb*(uAmb*(.62+.5*t.r)+uSol*t.r*t.r*.95);c+=vec3(1.,.30,.06)*gl*(.25+t.g*1.3)*pow(1.-q,10.);if(k>2.5){a=vD.a*smoothstep(.02,.55,t.b)*t.b*1.2;c=vD.rgb*(uAmb*.9+uSol*.35);}}
 else if(k<1.5){float f=t.b*smoothstep(1.,.55,length(vU-.5)*1.7);a=f*vD.a;c=mix(vec3(1.7,.95,.38),vec3(1.05,.24,.035),smoothstep(.05,.75,q+(1.-t.r)*.45))*(1.+gl);co=.18;}
 else if(k<4.5){vec2 d=vU-.5;float m=0.,l=0.;for(int i=0;i<5;i++){float j=float(i),n=j*1.257+ce*1.9+sin(j*4.1+ce*2.3)*.4,z=dot(d,vec2(cos(n),sin(n)))/(.24+.17*fract(sin(j*7.7+ce*3.1)*43.7));if(z>m){m=z;l=j;}}a=step(m,1.)*vD.a;c=vD.rgb*(uAmb*.85+uSol*.55*fract(l*.38+.12));}
 else{float r=1.-length(vU-.5)*2.;a=max(r,0.);a=a*a*vD.a;c=vD.rgb;co=0.;}
 if(a<.004)discard;c=pow(max(c,0.),vec3(.4545));c=mix(c,uFog*(co<.5?0.:1.),vF*(co<.5?.7:1.));gl_FragColor=vec4(c*a,a*co);}`;
  const VOL_VS = `attribute vec4 iA,iB;uniform float uT,uFd;varying float vF,vFe;varying float vX;void main(){float d=abs(iB.w),q=(uT-iA.w)/d,h=length(iB.xz-iA.xz)*.20+1.5;if(q<0.||uT-iA.w>d+5.||iA.w<-9e3){gl_Position=vec4(2.,2.,2.,1.);return;}float f=iB.w<0.?1.:0.;q=min(q,1.);
 vec3 p=mix(iA.xyz,iB.xyz,q);p.y+=4.*h*q*(1.-q);vec3 t=normalize(iB.xyz-iA.xyz+vec3(0.,4.*h*(1.-2.*q),0.));vec3 w=normalize(cross(t,(viewMatrix*vec4(p,1.)).xyz*mat3(viewMatrix)));vec4 v=viewMatrix*modelMatrix*vec4(p,1.);
 vec3 o=t*position.x*1.15+w*position.y*max(.020,.0017*max(1.,-v.z))*(f>.5?1.8:1.);o*=smoothstep(3.5,10.,-v.z);vX=position.x+.5;vFe=f*(q<1.?1.:.35);vF=1.-exp(-uFd*uFd*v.z*v.z);gl_Position=projectionMatrix*viewMatrix*(modelMatrix*vec4(p,1.)+vec4(o,0.));}`;
  const VOL_FS = `precision highp float;varying float vF,vFe,vX;uniform vec3 uFog,uAmb;void main(){vec3 c=mix(vec3(.10,.075,.05),vec3(.62,.58,.50),step(vX,.16)+step(.95,vX)*.6)*(uAmb*.8+.35);c=mix(c,vec3(2.2,.85,.18),vFe*smoothstep(.35,1.,vX));c=pow(c,vec3(.4545));c=mix(c,uFog,vF*(1.-vFe*.8));gl_FragColor=vec4(c,1.);}`;
  const PLU_VS = `attribute vec3 iA;uniform float uT,uH;uniform vec3 uV,uBo;uniform vec4 uG;varying vec2 vU;varying float vF,vS;void main(){vec3 c=cameraPosition+vec3(0.,0.,0.);c-=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])*uBo.z*.5;float s=fract(iA.x*17.3+iA.y*5.1);vec3 v=uV*(.7+.6*s);vec3 p=iA*uBo+v*uT;p.x+=sin(uT*(.6+s)+s*30.)*uG.z;p.z+=cos(uT*(.5+s)+s*50.)*uG.z;p=mod(p-c+uBo*.5,uBo)-uBo*.5+c;
 vec3 t=normalize(uV+vec3(1e-4)),d=p-cameraPosition,w=normalize(cross(t,d));vec3 o;if(uG.y>uG.x*1.5)o=t*position.y*uG.y+w*position.x*uG.x;else o=(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*position.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*position.y)*uG.x*(.6+.8*s);
 vU=position.xy+.5;vS=s;float D=length(d);vF=smoothstep(1.5,5.,D)*smoothstep(uBo.z*.55,uBo.z*.3,D);gl_Position=projectionMatrix*viewMatrix*vec4(p+o,1.);}`;
  const PLU_FS = `precision highp float;varying vec2 vU;varying float vF,vS;uniform vec4 uC;uniform float uT,uAdd;void main(){float r=1.-length(vU-.5)*2.;float a=smoothstep(0.,.5,r)*uC.a*vF;a*=mix(1.,.45+.55*sin(uT*9.*vS+vS*40.),uAdd);if(a<.01)discard;gl_FragColor=vec4(uC.rgb*a,a*(1.-uAdd));}`;
  const PLUIES = { cendre: [340, [1.1, -1.0, .3], .10, .10, .5, [.26, .24, .24, .75], 0], pluie: [620, [-3.5, -21, 1.5], .022, 1.05, 0, [.72, .80, .86, .30], 0], neige: [680, [-2.6, -2.1, .8], .085, .085, .55, [.95, .97, 1, .85], 0], spores: [180, [.25, .22, .1], .085, .085, .7, [.42, .95, .62, .8], 1], braises: [260, [1.2, 1.5, .2], .075, .075, .8, [1, .48, .12, 1], 1] };

  function effets(X) {
    const tel = X.tel, N = tel ? 230 : 800, T = X.T, R = suite(63), cA = new Float32Array(N * 4), cB = new Float32Array(N * 4), cC = new Float32Array(N * 4), cD = new Float32Array(N * 4), at = {}, q4 = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
    const v3 = a => ({ value: new THREE.Vector3().fromArray(a) }), fog = v3(aff(T.brume[0])), so = lin(T.soleil[1]).map(v => v * T.soleil[2] * .34), am = lin(T.hemi[0]).map((v, i) => (v * .75 + lin(T.hemi[1])[i] * .5) * T.hemi[2] * .75);
    const g = q4(); [['iA', cA], ['iB', cB], ['iC', cC], ['iD', cD]].forEach(([n, a]) => { at[n] = new THREE.InstancedBufferAttribute(a, 4); at[n].setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, at[n]); }); for (let i = 0; i < N; i++) cA[i * 4 + 3] = -1e4; g.instanceCount = N;
    const prem = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, fog: false };
    X.vent = X.L.vent || [1.3, .25, .35]; const uFd = { value: T.brume[1] };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial(Object.assign({ vertexShader: PART_VS, fragmentShader: PART_FS, uniforms: { uT: X.uT, uFu: { value: image('fumee.webp', { att: '#000' }) }, uVent: v3(X.vent), uFog: fog, uSol: v3(so), uAmb: v3(am), uFd } }, prem))); m.frustumCulled = false; m.raycast = () => { }; m.renderOrder = 4; m.name = 'champ-fumees'; X.monde.add(m);
    let fixe = 0, tete = 0, sale = 0; const LIM = tel ? 150 : 560;
    const met = (i, x, y, z, vx, vy, vz, L, s0, s1, k, c, t0) => { const j = i * 4; cA[j] = x; cA[j + 1] = y; cA[j + 2] = z; cA[j + 3] = t0; cB[j] = vx; cB[j + 1] = vy; cB[j + 2] = vz; cB[j + 3] = L; cC[j] = s0; cC[j + 1] = s1; cC[j + 2] = k; cC[j + 3] = R(); cD[j] = c[0]; cD[j + 1] = c[1]; cD[j + 2] = c[2]; cD[j + 3] = c[3]; sale = 1; };
    X.toujours = (x, y, z, vx, vy, vz, L, s0, s1, k, c) => { if (fixe >= LIM) return; met(fixe++, x, y, z, vx, vy, vz, -L, s0, s1, k, c, -R() * L); };
    X.bouffee = (x, y, z, vx, vy, vz, L, s0, s1, k, c, r) => { const n = N - fixe; if (n < 1) return; met(fixe + (tete = (tete + 1) % n), x, y, z, vx, vy, vz, L, s0, s1, k, c, X.uT.value + (r || 0)); };
    /* colonne de fumée, avec ou sans feu au pied */
    const FUM = X.L.fumee || [.20, .18, .175];
    X.fumeeCol = (x, z, f, o) => { o = o || {}; const y = o.y !== undefined ? o.y : X.hauteur(x, z), n = Math.round((o.n || 18) * (tel ? .45 : 1)), c = (o.c || FUM).map(v => v * .72).concat(Math.min(1, (o.a || .78) * 1.12)), h = o.h || 1; for (let i = 0; i < n; i++) X.toujours(x + (R() - .5) * f * 1.2, y + f * .5, z + (R() - .5) * f, .3 * (R() - .5), (3.4 + R() * 1.3) * h, .3 * (R() - .5), 14 + 7 * R(), f * 2., f * (o.l || 8.5), .0 + (o.feu === false ? 0 : .42), c); };
    X.feu = (x, z, f, o) => { o = o || {}; const y = o.y !== undefined ? o.y : X.hauteur(x, z) + .15, n = Math.max(3, Math.round((o.n || 8) * (tel ? .6 : 1))); for (let i = 0; i < n; i++) X.toujours(x + (R() - .5) * f * 1.1, y + f * .35 * R(), z + (R() - .5) * f * .9, 0, f * (1.0 + .8 * R()), 0, .75 + .55 * R(), f * 1.7, 0, 1.25, [1, 1, 1, .95]); if (fixe < LIM) met(fixe++, x, y + f * 1.5, z, 0, 0, 0, -1e5, f * 5.4, f * 5.4, 5, [1, .36, .10, .26], -1); if (o.fum !== 0) X.fumeeCol(x, z, Math.max(.95, f * .8), Object.assign({ n: 15, a: f < 1.4 ? .5 : .85 }, o, { y: y + f * .9 })); };
    X.brumeBasse = (x, z, l, o) => { o = o || {}; X.toujours(x, X.hauteur(x, z) + (o.y || .8), z, .25 * (R() - .3), 0, 0, 16 + 10 * R(), l, l * 1.35, 3, (o.c || [.5, .56, .55]).concat(o.a || .34)); };
    X.poussiere = (x, z, f, c) => { const y = X.hauteur(x, z); c = (c || X.L.poussiere || [.42, .36, .30]).concat(.42); for (let i = 0; i < (tel ? 1 : 2); i++) X.bouffee(x + (R() - .5) * f, y + .25 * f, z + (R() - .5) * f, (R() - .5) * 1.4, .7 * R() * f, (R() - .5) * 1.4, 1.6 + R(), .9 * f, 3.4 * f, 2, c); };
    /* impact dans la terre : gerbe, mottes, fumée ; type « feu » : éclair et flammes */
    X.impact = (x, z, f, type) => { f = f || 1; const y = X.hauteur(x, z), t = X.L.terre || [.20, .15, .11], pc = tel ? .5 : 1, feu = type === 'feu'; for (let i = 0; i < 9 * pc; i++) { const a = R() * 6.28, v = 2.2 * R(); X.bouffee(x, y + .2, z, Math.cos(a) * v * f, (6 + 9 * R()) * f, Math.sin(a) * v * f, 1.5 + 1.1 * R(), 1.5 * f, (4. + 2.4 * R()) * f, 2 + (feu ? .6 : 0), t.concat(.92)); } for (let i = 0; i < 6 * pc; i++) { const a = R() * 6.28; X.bouffee(x, y + .3, z, Math.cos(a) * 3.6 * f, 1.1 * R(), Math.sin(a) * 3.6 * f, 1.9 + R(), 1.3 * f, 4.6 * f, 2, (X.L.poussiere || [.42, .36, .30]).concat(.50)); }
      for (let i = 0; i < 14 * pc; i++) { const a = R() * 6.28, v = (2 + 5 * R()) * f; X.bouffee(x, y + .2, z, Math.cos(a) * v, (5 + 7 * R()) * f, Math.sin(a) * v, 1.2 + .6 * R(), (.10 + .20 * R()) * f, 0, 4, t.map(v => v * .7).concat(1)); } if (feu) { X.bouffee(x, y + 1, z, 0, 0, 0, .35, 3 * f, 10 * f, 5, [1, .62, .28, .95]); for (let i = 0; i < 5; i++) X.bouffee(x + (R() - .5) * 2 * f, y + .3, z + (R() - .5) * 2 * f, 0, 2.4 * f, 0, .7 + .5 * R(), 2.2 * f, 0, 1.4, [1, 1, 1, .95], .05 * i); } for (let i = 0; i < 3 * pc; i++) X.bouffee(x + (R() - .5) * f, y + f, z, 0, 1.6, 0, 5 + 2 * R(), 1.6 * f, 6 * f, 0, FUM.concat(.5), .2); };
    /* volées */
    const Nf = tel ? 130 : 420, fA = new Float32Array(Nf * 4).fill(-1e4), fB = new Float32Array(Nf * 4).fill(1), gF = q4(), aA = new THREE.InstancedBufferAttribute(fA, 4), aB = new THREE.InstancedBufferAttribute(fB, 4); aA.setUsage(THREE.DynamicDrawUsage); aB.setUsage(THREE.DynamicDrawUsage); gF.setAttribute('iA', aA); gF.setAttribute('iB', aB); gF.instanceCount = Nf;
    const mF = new THREE.Mesh(gF, new THREE.ShaderMaterial({ vertexShader: VOL_VS, fragmentShader: VOL_FS, side: THREE.DoubleSide, fog: false, uniforms: { uT: X.uT, uFog: fog, uAmb: v3(am), uFd } })); mF.frustumCulled = false; mF.raycast = () => { }; mF.name = 'champ-fleches'; X.monde.add(mF); let iF = 0, saleF = 0;
    X.fleche = (x, y, z, x1, z1, feu, ret) => { const j = (iF = (iF + 1) % Nf) * 4, d = Math.hypot(x1 - x, z1 - z); fA[j] = x; fA[j + 1] = y; fA[j + 2] = z; fA[j + 3] = X.uT.value + (ret || 0); fB[j] = x1; fB[j + 1] = X.hauteur(x1, z1) + .25; fB[j + 2] = z1; fB[j + 3] = (d / 24 + .5) * (feu ? -1 : 1); saleF = 1; };
    X.volee = o => { const n = Math.round((o.n || 40) * (tel ? .4 : 1)), e = o.ecart || 9, y0 = o.y; for (let i = 0; i < n; i++) { const x = o.de.x + (R() - .5) * e * .6, z = o.de.z + (R() - .5) * e; X.fleche(x, y0 !== undefined ? y0 : X.hauteur(x, z) + 1.4, z, o.vers.x + (R() - .5) * e * 1.2, o.vers.z + (R() - .5) * e * 1.2, o.feu, R() * .8); } };
    /* ce qui tombe du ciel */
    const pl = PLUIES[T.pluie[0]], nP = Math.round(pl[0] * T.pluie[1] * (tel ? .32 : 1)), gP = q4(), pA = new Float32Array(nP * 3).map(() => R()); gP.setAttribute('iA', new THREE.InstancedBufferAttribute(pA, 3)); gP.instanceCount = nP; const bo = T.pluie[0] === 'pluie' ? [34, 22, 34] : [46, 26, 46];
    const mP = new THREE.Mesh(gP, new THREE.ShaderMaterial(Object.assign({ vertexShader: PLU_VS, fragmentShader: PLU_FS, side: THREE.DoubleSide, uniforms: { uT: X.uT, uH: { value: 0 }, uV: v3(pl[1]), uBo: v3(bo), uG: { value: new THREE.Vector4(pl[2], pl[3], pl[4], 0) }, uC: { value: new THREE.Vector4().fromArray(pl[5]) }, uAdd: { value: pl[6] } } }, prem))); mP.frustumCulled = false; mP.raycast = () => { }; mP.renderOrder = 5; mP.name = 'champ-air'; X.racine.add(mP);
    X.tris += N * 2 + Nf * 2 + nP * 2;
    X.effetsFrame = () => { if (sale) { sale = 0; for (const k in at) at[k].needsUpdate = true; } if (saleF) { saleF = 0; aA.needsUpdate = aB.needsUpdate = true; } };
  }

  /* ================================================================ engins : catapultes, tours de siège, balistes ================================================================ */
  function engins(X) {
    const C = [], Tr = [], P = [], M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4(), V = new THREE.Vector3(), R = suite(15); let bras = null, tours = null, pier = null;
    X.cata = (x, z, r, camp) => { X.pose('cata_base', x, z, { r }); C.push({ x, z, r: r * RAD, camp, t: -9, i: C.length, a: 0 }); };
    X.tour = (x, z, r) => { Tr.push({ x, z, r: (r || 0) * RAD, tx: x, tz: z, v: 0, i: Tr.length }); return Tr[Tr.length - 1]; };
    X.finEngins = () => { if (C.length) { bras = mobile(X, 'cata_bras', C.length); C.forEach(poseBras); } if (Tr.length) { tours = mobile(X, 'tour_siege', Tr.length); Tr.forEach(poseTour); } pier = mobile(X, 'pierre_cata', 8); };
    const poseBras = c => { const y = X.hauteur(c.x, c.z); M.makeRotationY(c.r); M.setPosition(c.x, y, c.z); M2.makeRotationZ(-c.a); M2.setPosition(0, 1.05, 0); M.multiply(M2); bras.met(c.i, M); }, poseTour = t => { M.makeRotationY(t.r); M.setPosition(t.x, X.hauteur(t.x, t.z) - .1, t.z); tours.met(t.i, M); };
    X.catas = C; X.tours = Tr;
    X.lance = (i, vers, feu) => { const c = C[i]; if (!c || X.uT.value - c.t < 3.4) return false; c.t = X.uT.value; c.vers = vers; c.feu = feu; c.parti = 0; return true; };
    X.pierre = (x, y, z, x1, z1, feu, ret) => { let j = P.findIndex(p => !p.vit); if (j < 0) { if (P.length >= 8) return; j = P.length; P.push({}); } const d = Math.hypot(x1 - x, z1 - z); P[j] = { vit: 1, j, x, y, z, x1, z1, y1: X.hauteur(x1, z1), t0: X.uT.value + (ret || 0), d: 1.1 + d / 26, h: 5 + d * .20, feu, tf: 0 }; };
    X.enginsFrame = (T, dt) => {
      C.forEach(c => { const q = T - c.t; if (q > 5) { if (c.a) { c.a = 0; bras && poseBras(c); } return; } c.a = q < .22 ? 1.62 * q * q / .0484 : q < .9 ? 1.62 + .06 * Math.sin((q - .22) * 30) * Math.exp(-(q - .22) * 6) : 1.62 * (1 - lis(.9, 4.6, q)); if (bras) poseBras(c); if (q > .17 && !c.parti) { c.parti = 1; const co = Math.cos(c.r), si = Math.sin(c.r); X.pierre(c.x - co * .3, X.hauteur(c.x, c.z) + 4.3, c.z + si * .3, c.vers.x, c.vers.z, c.feu); X.poussiere(c.x, c.z, 1.1); } });
      Tr.forEach(t => { if (!t.v) return; const dx = t.tx - t.x, dz = t.tz - t.z, d = Math.hypot(dx, dz); if (d < .05) { t.v = 0; return; } const p = Math.min(d, t.v * dt); t.x += dx / d * p; t.z += dz / d * p; if (tours) poseTour(t); if (R() < dt * 1.5) X.poussiere(t.x, t.z, 1.5); });
      if (pier) P.forEach(p => { if (!p.vit) return; const q = (T - p.t0) / p.d; if (q < 0) return; if (q >= 1) { p.vit = 0; M.makeScale(0, 0, 0); pier.met(p.j, M); X.impact(p.x1, p.z1, p.feu ? 1.25 : 1.1, p.feu ? 'feu' : ''); X.secousse = Math.max(X.secousse || 0, .5); if (X.armee) X.armee.souffle(p.x1, p.z1, 3.2); return; } const y = mix(p.y, p.y1, q) + 4 * p.h * q * (1 - q), x = mix(p.x, p.x1, q), z = mix(p.z, p.z1, q); M.makeRotationFromEuler(new THREE.Euler(q * 9, q * 5, 0)); V.set(x, y, z).add(X.monde.position); { const k = 1.25 * (X.T3 ? borne((X.T3.camera.position.distanceTo(V) - 7) / 9, 0, 1) : 1); M.scale(V.set(k, k, k)); } M.setPosition(x, y, z); pier.met(p.j, M); if (T > p.tf) { p.tf = T + (X.tel ? .10 : .045); if (p.feu) { X.bouffee(x, y, z, 0, .4, 0, .5, 1.5, 0, 1.6, [1, 1, 1, .95]); X.bouffee(x, y, z, 0, .3, 0, 2, .7, 2.6, 0, [.15, .14, .14, .55]); } else X.bouffee(x, y, z, 0, 0, 0, .7, .3, .9, 2, [.4, .37, .33, .28]); } });
    };
  }

  /* ================================================================ outils de composition ================================================================ */
  /* pose `nom` tous les `pas` mètres de A à B, l'axe z du modèle le long de la ligne ; face = 1 : sa face +X regarde à droite de A→B, -1 : à gauche */
  function rangee(X, nom, A, B, pas, o) { o = o || {}; const dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz), n = Math.max(1, Math.round(l / pas)), r = Math.atan2(dx, dz) / RAD + (o.dos ? 180 : 0), R = suite((A[0] * 31 + A[1] * 17 + 999) | 0), al = o.alea || 0; for (let i = 0; i < n; i++) { if (o.trou && R() < o.trou) continue; const k = (i + .5) / n, m = Array.isArray(nom) ? nom[(R() * nom.length) | 0] : nom; X.pose(m, A[0] + dx * k + (R() - .5) * al, A[1] + dz * k + (R() - .5) * al, Object.assign({}, o, { r: r + (R() - .5) * al * 14 + (o.dr || 0), s: (o.s || 1) * (1 + (R() - .5) * .12 * (al ? 1 : 0)), dy: (o.dy || 0) + (al ? -.05 : 0) })); } }
  /* sème des débris au hasard dans un rectangle */
  function seme(X, noms, n, x0, x1, z0, z1, g, o) { const R = suite(g); n = Math.round(n * (X.tel ? .55 : 1)); for (let i = 0; i < n; i++) X.pose(noms[(R() * noms.length) | 0], mix(x0, x1, R()), mix(z0, z1, R()), Object.assign({ r: R() * 360, s: .85 + .35 * R() }, o)); }
  const crateres = (n, g, x0, x1, z0, z1, k) => { const R = suite(g), L = []; for (let i = 0; i < n; i++) { const r = 1.3 + 3.1 * R() * R(); L.push(cratere(mix(x0, x1, R()), mix(z0, z1, R()), r, r * .36 * (k || 1))); } return L; };
  const montagnes = (x, z, d0, a, g) => { const d = Math.max(-z - d0, Math.abs(x) - d0 - 18, 0); if (d <= 0) return 0; let s = 0, k = 0, p = 1, f = .0105, w = 1; for (let i = 0; i < 5; i++) { const n = 1 - Math.abs(2 * br(x * f + g * 3.1 + i * 7, z * f - g * 1.7) - 1), q = n * n * w; s += q * p; k += p; w = borne(q * 1.6, 0, 1); p *= .52; f *= 2.1; } return lis(0, 80, d) * a * (.12 + 1.55 * s / k); };
  /* le bivouac des alliés, à gauche ; le même pour tous les lieux, posé autrement par la graine */
  function bivouac(X, g, o) {
    o = o || {}; const R = suite(g), x0 = o.x || -62; X.pose('pavillon', x0 - 2, -27, { r: 20 }); X.etendard(x0 + 2.5, -23.5, 'allies', { s: 1.25 }); X.etendard(x0 - 6, -22, 'allies', { s: 1.25 });
    for (let i = 0; i < 7; i++) X.pose('tente', x0 - 4 + (i % 3) * 7 + R() * 2, -34 - Math.floor(i / 3) * 6 + R() * 2, { r: -20 + R() * 50, s: 1 + R() * .15 }); for (let i = 0; i < 4; i++) X.pose('tente', x0 - 6 + (i % 2) * 8, 24 + (i >> 1) * 7, { r: 20 + R() * 40 });
    X.pose('feu_camp', x0 + 5, -29, {}); X.feu(x0 + 5, -29, .55, { n: 5, fum: 1, a: .35 }); X.pose('ratelier', x0 + 7, -24, { r: 70 }); X.pose('ratelier', x0 + 4, 20, { r: 100 }); X.pose('caisses', x0 + 9, -31, { r: 30 }); X.pose('caisses', x0 + 1, 17, { r: 200 }); X.pose('chariot', x0 + 11, -36, { r: 25 }); X.pose('chariot', x0 + 6, 29, { r: -60 });
  }
  /* front permanent : deux troupes qui se battent là, les tombés sont remplacés */
  /* réserves : des blocs d'hommes qui attendent, des colonnes qui montent au front */
  function reserves(X, L) { L.forEach(([camp, type, n, x, z, f, vx, vz]) => { const r = X.armee.regiment(camp, type, n, x, z, { front: f }); if (vx !== undefined) r.va(vx, vz, 1.5); }); }
  function front(X, x, z, a, b, l, o) { o = o || {}; const A = X.armee, B = X.L.boss, pres = X.phase === 2 && Math.abs(z - B[1]) < 14, g = pres && x < B[0], d = pres && x > B[0];      // au pied du boss, personne ne traverse l'arène : la relève arrive par le fond
    const r1 = A.regiment('allies', a[0], a[1], x - 5, z, { front: o.f || 9, renfort: d ? [x + 1, z - 19, 5, 4] : [x - (o.r || 24), z + (o.rz || 0), 5, l] }), r2 = A.regiment('ennemis', b[0], b[1], x + 5, z, { front: o.f || 9, renfort: g ? [x - 1, z - 19, 5, 4] : [x + (o.r || 24), z + (o.rz || 0), 5, l] }); r1.attaque(r2); r2.attaque(r1); return [r1, r2]; }
  const ALLIES = [[-27, -3], [-31, 8.5], [-32, -12.5], [-37, 2], [-38, 15.5], [-40, -7], [-43, -17.5], [-44, 9], [-47, -1], [-35, 21]].map(([x, z]) => ({ x, z }));
  const ENNEMIS = [[27, 2.5], [30, -9], [32, 12], [36, -17], [37, 4], [40, 19], [41, -6], [34, -2], [44, 11], [45, -14], [29, 19], [38, 12], [33, -20], [47, 3]].map(([x, z]) => ({ x, z }));

  /* ================================================================ les six lieux ================================================================ */
  const LIEUX = {
    /* --- Bastion du Magma : assaut d'un rempart de basalte, fossé de lave, pont --- */
    r_volcan: {
      tex: ['cendre', 'roche'], teinte: [[1.62, 1.86, 2.10], [1.02, 1.14, 1.26]], attente: '#3a3431', lueur: '#ff4a0c', boss: [24, -9], x1: 37, poudre: ['#4a423d', .45], terre: [.13, .105, .09], poussiere: [.36, .31, .28], fumee: [.14, .125, .12], vent: [1.5, .2, .4],
      base(x, z, o) { o.y += montagnes(x, z, 70, 46, 3); const v = Math.hypot(x - 40, z + 215); o.y += 95 * Math.max(0, 1 - v / 120) * (v < 14 ? .86 : 1); o.b = lis(.52, .70, fbm(x * .06, z * .06, 3)) * .6; const p = lis(47.5, 51.5, x) * lis(-46, -40, z), q = lis(-37.5, -41, z) * lis(-30, -18, x); o.y = mix(o.y, 2.2, Math.max(p, q) * lis(120, 70, Math.hypot(x, z))); },
      reliefs(X) { return crateres(46, 12, -40, 40, -26, 36).concat([route([[-72, 4], [-40, 2], [-12, 5], [14, -1], [40, -2], [60, -2]], 5, { b: 0, n: .30, m: .25 }), tranchee([[-20, -30], [-17, -18], [-21, -8], [-17, 3], [-20, 14], [-16, 26], [-19, 38]], 1.5, 1.5), tranchee([[17, 30], [20, 18], [16, 8]], 1.3, 1.2), canal([[45, 60], [44, 36], [45, 16], [44.5, -2], [45, -18], [42, -30], [30, -34], [12, -34.5], [-6, -36], [-24, -41], [-46, -58]], 2.7, -3, .62)]); },
      compose(X) {
        liquide(X, 0, -1.9, ['#1a100d', '#ff4408', '#ffc25a'], -160, 110, -120, 90);
        bivouac(X, 3); for (let i = 0; i < 8; i++) { const z = -29 + i * 8; if (z > -7 && z < 4) continue; X.pose(i === 6 ? 'rempart_ruine' : 'rempart', 53.5, z, { r: 0, y: 1.9, t: [.52, .51, .55] }); } X.pose('porte', 53, -2, { y: 2, t: [.56, .54, .57] }); X.pose('tour', 53, -38, { y: 1.6, t: [.52, .51, .55] }); X.pose('tour', 54, 33, { y: 1.6, t: [.52, .51, .55] });
        for (let i = 0; i < 6; i++) X.pose(i === 3 ? 'rempart_ruine' : 'rempart', 45 - i * 8, -41.5, { r: -90, y: 1.7, t: [.50, .50, .54] }); X.pose('tour', -3.5, -42, { y: 1.4, s: .92, t: [.5, .5, .54] }); X.pose('pont', 45.4, -2, { y: 1.1, sx: .82, t: [.52, .51, .55] });
        [[-16, -44], [-26, -47], [-38, -50], [60, -52], [22, -56], [6, -58]].forEach(([x, z], i) => X.pose('orgues', x, z, { s: 1.5 + (i % 3) * .5, r: i * 47, sy: 1.6 + (i % 2) * .8 })); [[-2, 33], [38, 32], [-31, 32], [22, -29], [-34, -30]].forEach(([x, z], i) => X.pose('rocher', x, z, { r: i * 80, s: .8 + (i % 3) * .2 }));
        rangee(X, 'tranchee_bord', [-20.6, -28], [-18.4, -18], 4, { dos: 1 }); X.cata(-47, -28, 8, 'allies'); X.cata(-50, 25, -8, 'allies'); X.cata(-42, 31, -10, 'allies'); X.cata(58, 14, 180, 'ennemis'); X.cata(20, -49, 200, 'ennemis');
        X.tour(9, -27.5, 0); X.tour(-25, 34, 0); X.pose('belier', 26, -1.5, { r: 2 }); X.pose('baliste', -30, -26, { r: 6 }); X.pose('baliste', -29, 28, { r: -6 });
        rangee(X, 'mantelet', [-12, -26], [-10, -14], 4.2, { alea: 1.4, dos: 0, dr: 0 }); rangee(X, 'mantelet', [-11, 12], [-12, 34], 4.4, { alea: 1.4 }); rangee(X, 'frise', [15, 34], [13, 12], 4, { alea: 1.5 }); rangee(X, 'frise', [12, -10], [15, -27], 4, { alea: 1.5 }); rangee(X, 'pieux', [36, 32], [35, 8], 4.3, { alea: .8 }); rangee(X, ['palissade', 'palissade_brisee'], [38, -12], [34, -29], 4, { alea: .5, dos: 1 }); rangee(X, 'gabions', [-23, 18], [-24, 32], 4.4, { alea: .8 });
        seme(X, ['armes_sol', 'lances_plantees', 'fleches', 'armes_sol', 'roue_cassee'], 46, -30, 40, -25, 38, 21); seme(X, ['charrette_brisee', 'poutres_brulees', 'gravats'], 11, -14, 36, -26, 34, 22); X.pose('echelle', 50.6, 17, { rz: 11, y: 0 }); X.pose('echelle', 50.6, 24, { rz: 12, y: 0 }); X.pose('echelle', 14, -37.4, { rx: 12, r: 0, y: .2 }); X.pose('echelle', 28, -37.6, { rx: 13, y: .2 });
        [[51.2, 6.5], [51.2, -10.5]].forEach(([x, z]) => X.etendard(x, z, 'ennemis', { s: 1.5, y: 7, r: 180, mat: false, h: 1.6 })); [[52, 14], [52, 28], [36, -41], [12, -41], [52, -22]].forEach(([x, z]) => X.etendard(x, z, 'ennemis', { s: 1.25, y: 9.2 })); [[-22, -20], [-21, 6], [-24, 26], [-46, 20], [-50, -14]].forEach(([x, z]) => X.etendard(x, z, 'allies')); X.etendard(30, 25, 'ennemis'); X.etendard(24, -24, 'ennemis');
        X.feu(22, -44, 1.9, { y: 8, a: .85 }); X.feu(55, 22, 2.0, { y: 8.6, a: .9 }); X.feu(33, 29, 1.1); X.feu(-2, -24, .9); X.feu(12, 33, 1.0); X.feu(-13, 36, .9); X.fumeeCol(40, -212, 26, { y: 78, n: 16, h: 1.9, l: 3.2, a: .9 }); X.fumeeCol(-8, -70, 5, { a: .5, feu: false }); X.fumeeCol(72, -30, 5, { a: .7 });
        X.masse(-84, -46, 34, 16, 'allies', -12); X.masse(-92, 10, 26, 30, 'allies'); X.masse(-40, -78, 46, 12, 'allies', -30); X.masse(86, -14, 26, 40, 'ennemis'); X.masse(34, -66, 50, 14, 'ennemis', -90);
      },
      guerre(X) {
        const A = X.armee; if (X.phase === 2) { front(X, 6, -30, ['epee', 26], ['mort', 26], 7); front(X, 38, -28.5, ['lance', 20], ['noir', 20], 5, { r: 16 }); front(X, -3, -12, ['lance', 22], ['brute', 11], 12, { r: 18 }); front(X, 49, 4, ['epee', 10], ['mort', 12], 10, { r: 12 }); }
        else { front(X, 3, -20, ['epee', 34], ['mort', 34], 9); front(X, 4, 27, ['lance', 34], ['noir', 32], 9); front(X, 20, 32, ['epee', 14], ['brute', 11], 6, { r: 16 }); A.regiment('allies', 'lance', 36, -52, -13, { front: 12 }); A.regiment('allies', 'cavalier', 14, -51, 32, { front: 7 }); A.regiment('ennemis', 'brute', 10, 49, 17, { front: 5 }).garde(PI); reserves(X, [['allies', 'epee', 36, -56, 8, 12], ['allies', 'lance', 30, -25, -24, 10, -8, -21], ['allies', 'epee', 28, -26, 28, 9, -8, 27], ['ennemis', 'noir', 40, 34, -26, 10, 20, -22], ['ennemis', 'mort', 40, 36, 24, 10, 20, 26]]); }
        X.archers.push(A.regiment('allies', 'archer', 24, -33, -28, { front: 12, prof: 2 }).tire({ x: 24, z: -26 }), A.regiment('allies', 'archer', 18, -34, 29, { front: 9 }).tire({ x: 26, z: 26 }, 1)); A.regiment('ennemis', 'archer', 12, 52, 20, { front: 2, haut: 0, esp: 2 }); X.archers.push(A.regiment('ennemis', 'archer', 20, 32, -41.4, { front: 20, esp: 1.9, cap: PI * 1.5, haut: X.phase === 2 ? 6.6 : 6.6 }).tire({ x: 0, z: -14 }, 1));
        X.cibles = [[22, -22], [30, 24], [40, 14], [14, -40], [36, -39], [8, 20]]; X.ciblesE = [[-14, -18], [-10, 24], [-24, 12], [2, -14]];
      }, points: { porte: [50, -2], pont: [45, -2], crete: [53, 14], route: [[-60, 4], [-12, 5], [40, -2]], breche: [53.5, 19] }
    },
    /* --- Citadelle des Abysses : débarquement sur une grève, barges échouées, digue --- */
    r_abysse: {
      tex: ['sable', 'roche'], teinte: [[1.45, 1.42, 1.38], [1.25, 1.25, 1.28]], attente: '#55504a', boss: [22, -4], poudre: ['#6b6a62', .25], terre: [.21, .19, .165], poussiere: [.5, .5, .48], fumee: [.19, .19, .195], vent: [-2., .1, .6],
      rive: (x, z) => Math.min(x + 50 + 3 * Math.sin(z * .11) + 2 * Math.sin(z * .037 + 1), z + 47 + 3 * Math.sin(x * .07) + (x > 30 ? (x - 30) * .1 : 0)),
      base(x, z, o) { const d = this.rive(x, z); o.y = o.y * .55 - 4.2 * lis(7, -12, d) + .35; o.m = Math.max(o.m, .78 * lis(10, 2, d)); o.y *= mix(1, .5, lis(9, 0, Math.abs(d))); const h = Math.max(lis(51.5, 54.5, x) * lis(-32, -28, z), lis(-34.5, -36.5, z) * lis(2, 6, x) * lis(-46, -43, z)); o.y = mix(o.y, 2.9, h); o.b = .9 * h; const i = Math.hypot((x - 60) / 1.3, z + 165); o.y += 34 * lis(75, 22, i) * (.6 + .7 * fbm(x * .05, z * .05, 3)); if (i < 80) o.b = 1; if (x > 75) o.y += lis(75, 150, x) * 16 * fbm(x * .03, z * .03, 3); },
      reliefs(X) { return crateres(40, 33, -38, 44, -27, 38, .9).concat([route([[-46, 2], [-20, 0], [10, 3], [48, 2]], 4.5, { m: .35, n: .15 }), tranchee([[12, -26], [15, -14], [12, -4]], 1.3, 1.1), tranchee([[14, 10], [17, 20], [13, 34]], 1.3, 1.1), talus([[-28, 40], [-22, 24], [-26, 10]], 5, 1.1), talus([[-6, -30], [2, -20]], 6, 1.2)]); },
      compose(X) {
        liquide(X, 1, -1.35, ['#1c2b31', '#8fa3ab', '#d5dddc'], -300, 300, -300, 300);
        [[-52, -30, 8], [-53, -14, -5], [-50.5, 4, 4], [-53, 19, -9], [-51, 34, 6]].forEach(([x, z, r], i) => X.pose(i === 1 ? 'barge_brulee' : 'barge', x, z, { r, dy: -.15, rz: 3 + i % 2 * 2 })); [[-68, -22, 12], [-74, 8, -4], [-80, -40, 20], [-70, 28, 2]].forEach(([x, z, r]) => X.pose('barge', x, z, { r, y: -1.55 })); [[-120, -60, 25, 1.5], [-150, 0, 10, 1.6], [-90, -120, 55, 1.4], [-30, -150, 80, 1.5], [-170, -110, 35, 1.7]].forEach(([x, z, r, s]) => X.pose('navire', x, z, { r, s, y: -1.2, loin: 1 })); X.pose('epave', -34, -33, { r: 35, s: 1.25 }); X.pose('epave', -12, 35, { r: -20 });
        for (let i = 0; i < 9; i++) { const z = -28 + i * 8; X.pose('digue', 54, z, { y: 0, t: [.92, .95, 1] }); } for (let i = 0; i < 6; i++) X.pose('digue', 46 - i * 8, -35.5, { r: -90, y: 0, t: [.92, .95, 1] }); X.pose('tour', 56, -37, { y: 1.5, t: [.8, .86, .9] }); X.pose('tour', 57, 37, { y: 1.5, t: [.8, .86, .9] }); X.pose('citadelle', 60, -168, { s: 1.35, y: 30, r: -12, loin: 1, t: [.9, 1, 1.1] }); rangee(X, 'palissade', [57, -24], [57, -4], 4, { dos: 0, dr: 180, y: 3 });
        rangee(X, 'herisson', [-22, -28], [-19, 36], 5.4, { alea: 3.5, s: 1.1 }); rangee(X, 'herisson', [-8, 34], [-6, -26], 6.5, { alea: 4, s: 1.05 }); rangee(X, 'pieux', [32, 34], [30, 12], 4.3, { alea: 1 }); rangee(X, 'pieux', [31, -10], [27, -28], 4.3, { alea: 1 }); rangee(X, 'frise', [20, 32], [21, 14], 4.2, { alea: 1.6 }); rangee(X, 'mantelet', [-16, -20], [-14, -8], 4.4, { alea: 1.6 }); rangee(X, 'mantelet', [-15, 14], [-17, 32], 4.4, { alea: 1.6 }); rangee(X, 'gabions', [40, 34], [39, 20], 4.4, { alea: .8 });
        X.cata(-43, -29, 4, 'allies'); X.cata(-42, 30, -6, 'allies'); X.cata(60, -14, 180, 'ennemis'); X.cata(60, 20, 175, 'ennemis'); X.pose('baliste', -36, 28, { r: -4 }); X.pose('baliste', 55.2, 6, { r: 180, y: 3.2 }); X.pose('baliste', 30, -36, { r: -100, y: 3.2 }); X.pose('belier', 28, 26, { r: 6 }); X.tour(-4, -27, 0);
        [[-30, -36], [-2, -41], [18, -33], [-38, 38], [44, -30]].forEach(([x, z], i) => X.pose('rocher', x, z, { s: 1.1 + i % 3 * .4, r: i * 77 })); X.pose('rocher_haut', 6, -58, { s: 1.6 }); X.pose('rocher_haut', -26, -62, { s: 1.3, r: 70 }); seme(X, ['armes_sol', 'lances_plantees', 'fleches', 'armes_sol', 'caisses'], 40, -36, 40, -28, 38, 31, {}); seme(X, ['poutres_brulees', 'charrette_brisee', 'roue_cassee'], 10, -20, 38, -28, 36, 32);
        [[-39, -22], [-41, 14], [-20, 2.5], [-24, 30], [-12, -24]].forEach(([x, z]) => X.etendard(x, z, 'allies')); [[55, -20], [55, 12], [55, 28], [38, -36.5], [14, -36.5]].forEach(([x, z]) => X.etendard(x, z, 'ennemis', { s: 1.25, y: 3.2 })); X.etendard(33, 5, 'ennemis');
        X.pose('echelle', 50.4, 14, { rz: 24, y: -.2, s: .62 }); X.pose('echelle', 50.4, 22, { rz: 25, y: -.2, s: .62 }); X.feu(-53, -14, 1.5, { a: .85 }); X.feu(57, 27, 1.6, { y: 3.4, a: .8 }); X.feu(20, -38, 1.3, { y: 3.4 }); X.feu(9, 24, 1); X.feu(-1, -22, .9); X.fumeeCol(-90, -118, 7, { y: 6, a: .7, n: 8 }); X.fumeeCol(64, -160, 9, { y: 55, a: .7, n: 8 }); for (let i = 0; i < 9; i++) X.brumeBasse(-60 + i * 18, -52 - (i % 3) * 14, 26, { c: [.72, .76, .78], a: .30, y: 1.5 });
        X.masse(76, 6, 26, 40, 'ennemis'); X.masse(30, -41.5, 40, 5, 'ennemis');
      },
      guerre(X) {
        const A = X.armee; if (X.phase === 2) { front(X, 2, -24, ['lance', 24], ['mort', 26], 6, { r: 18 }); front(X, 36, -25, ['epee', 20], ['noir', 20], 5, { r: 14 }); front(X, -5, 2, ['epee', 24], ['brute', 11], 14, { r: 18 }); front(X, 45, 6, ['lance', 12], ['mort', 14], 12, { r: 10 }); }
        else { front(X, 2, -21, ['lance', 32], ['mort', 34], 9); front(X, 6, 28, ['epee', 34], ['noir', 30], 9); front(X, 30, 31, ['lance', 12], ['brute', 10], 5, { r: 14 }); A.regiment('allies', 'epee', 34, -50, -21, { front: 7 }).va(-34, -23, 1.5); A.regiment('allies', 'lance', 26, -49, 26, { front: 9 }); A.regiment('allies', 'epee', 24, -44, 5, { front: 8 }); reserves(X, [['allies', 'lance', 36, -26, -25, 10, -9, -22], ['allies', 'epee', 30, -28, 28, 9, -8, 28], ['ennemis', 'noir', 40, 36, -22, 10, 18, -22], ['ennemis', 'mort', 40, 40, 24, 10, 20, 27]]); }
        X.archers.push(A.regiment('allies', 'archer', 22, -30, -29, { front: 11 }).tire({ x: 24, z: -22 }), A.regiment('allies', 'archer', 18, -30, 32, { front: 9 }).tire({ x: 26, z: 27 }), A.regiment('ennemis', 'archer', 24, 54.6, 12, { front: 24, esp: 1.7 }).tire({ x: 0, z: 18 }), A.regiment('ennemis', 'archer', 18, 28, -36.6, { front: 18, esp: 1.8, cap: PI * 1.5 }).tire({ x: -4, z: -16 }));
        X.cibles = [[26, -26], [32, 24], [44, 12], [42, -30], [14, 24]]; X.ciblesE = [[-18, -18], [-12, 26], [-30, 10], [-44, -24], [-2, -12]];
      }, points: { porte: [52, 2], crete: [55, 10], route: [[-46, 2], [-20, 0], [10, 3], [48, 2]], barges: [[-46, -30], [-47, 4], [-46, 34]] }
    },
    /* --- Catacombes de Valkor : ravin d'ossuaire, tombes ouvertes, brume basse --- */
    r_valkor: {
      tex: ['os', 'roche'], teinte: [[1.75, 1.75, 1.62], [1.7, 1.75, 1.62]], attente: '#3d3c37', boss: [22, -6], poudre: ['#4b5448', .35], terre: [.17, .165, .14], poussiere: [.40, .43, .39], fumee: [.16, .18, .165], vent: [.7, .1, .2], lueur: '#3fdc86', ech: [3.7, 12],
      base(x, z, o) { const n = (fbm(x * .05, z * .05, 3) - .5) * 14, f = 26 + 12 * fbm(x * .02, 4, 3); o.y += f * lis(-33 + n * .5, -47 + n * .5, z) + 24 * lis(58, 74, x + n * .5) * lis(-40, -20, z + 60) + 20 * lis(-70, -92, x + n) + montagnes(x, z, 90, 30, 8); if (z > 48) o.y += 5 * lis(48, 90, z); o.b = lis(.5, .66, fbm(x * .07, z * .07, 3)) * .6; },
      reliefs(X) { return crateres(26, 51, -36, 40, -26, 36, .9).concat([route([[-70, 0], [-30, 3], [0, -2], [30, 2], [60, 0]], 4.5, { b: .15, n: .2 }), tranchee([[-16, 30], [-19, 18], [-15, 8]], 1.4, 1.3), tranchee([[-17, -8], [-20, -18], [-16, -28]], 1.4, 1.3), talus([[4, -30], [16, -26]], 5, 1.4), talus([[8, 38], [22, 30]], 6, 1.3), canal([[40, -34], [24, -31], [8, -33]], 1.1, -1.4, .0, .5)]); },
      compose(X) {
        bivouac(X, 9); X.pose('crane_geant', 57, -3, { r: 180, s: 2.7, dy: -1.6, t: [.95, .97, .9] }); X.pose('crane_geant', 20, -40, { r: -95, s: 1.7, dy: -.9, t: [.8, .85, .8] }); X.pose('cotes_geantes', 2, -30.5, { r: 12, s: 1.1, dy: -.8, t: [.85, .9, .84] }); X.pose('cotes_geantes', 38, 32, { r: 160, s: .9, dy: -1.4, t: [.85, .9, .84] }); X.pose('cotes_geantes', -30, -42, { r: -30, s: 1.4, dy: 0, t: [.8, .85, .8] });
        [[36, -35, -70], [-14, -37, -95], [47, -24, 215], [48, 21, 170], [-42, -36, -80]].forEach(([x, z, r], i) => X.pose('mausolee', x, z, { r, s: 1.1 + i % 2 * .2, dy: -.2, t: [.8, .86, .82] })); [[10, -34], [-4, -35], [45, 30], [44, -31], [-24, -34], [28, -30]].forEach(([x, z], i) => X.pose('obelisque', x, z, { r: i * 40, rz: (i % 3 - 1) * 7, t: [.8, .85, .82] }));
        const R = suite(71); for (let i = 0; i < 46; i++) { const c = i % 3, x = [6, -10, 26][c] + (R() - .5) * 26, z = i % 2 ? 23 + R() * 14 : -22 - R() * 7; X.pose(R() < .6 ? 'stele' : 'stele_brisee', x, z, { r: 180 + (R() - .5) * 40, rx: (R() - .5) * 16, s: .85 + .5 * R(), pc: i > 26, t: [.85, .9, .86] }); } for (let i = 0; i < 13; i++) X.pose('fosse', -8 + (i % 7) * 6.5 + R() * 2, i < 7 ? 26 + R() * 8 : -20 - R() * 6, { r: (R() - .5) * 50, dy: .03, t: [.9, .95, .9] }); [[30, 10], [14, 30], [-6, -24], [42, -14], [36, 22], [19, -26], [-26, 33], [46, 9]].forEach(([x, z], i) => X.pose('tas_os', x, z, { r: i * 50, s: 1 + i % 3 * .3 })); [[-22, 34], [-2, -29], [40, 27], [31, -27], [-36, -31], [12, 36], [54, 14]].forEach(([x, z], i) => X.pose('arbre_mort', x, z, { r: i * 66, s: .95 + i % 3 * .22 }));
        rangee(X, 'frise', [12, 32], [15, 12], 4.2, { alea: 1.6 }); rangee(X, 'frise', [14, -12], [12, -27], 4.2, { alea: 1.6 }); rangee(X, ['palissade_brisee', 'palissade'], [35, 32], [33, 11], 4.1, { alea: .6 }); rangee(X, 'pieux', [-10, -27], [-8, -12], 4.4, { alea: 1 }); rangee(X, 'mantelet', [-12, 12], [-11, 34], 4.6, { alea: 1.5 }); rangee(X, 'gabions', [-23, -14], [-22, -28], 4.6, { alea: .8 });
        X.cata(-48, -26, 6, 'allies'); X.cata(-47, 28, -6, 'allies'); X.pose('baliste', -31, -24, { r: 5 }); X.pose('belier', 24, 27, { r: 4 }); X.tour(-26, 34, 0); seme(X, ['armes_sol', 'lances_plantees', 'fleches', 'armes_sol'], 44, -30, 42, -26, 38, 73); seme(X, ['charrette_brisee', 'poutres_brulees', 'gravats'], 8, -14, 34, -26, 34, 74); X.pose('citadelle', 95, -90, { s: .9, y: 24, r: -35, loin: 1, t: [.8, .95, .85] });
        [[-20, -21], [-22, 9], [-24, 27], [-48, -14], [-46, 18]].forEach(([x, z]) => X.etendard(x, z, 'allies')); [[41, -9], [42, 7], [34, 24], [26, -25], [47, 14]].forEach(([x, z]) => X.etendard(x, z, 'ennemis', { s: 1.15 }));
        [[8, 21], [28, 26], [16, -27], [38, -21]].forEach(([x, z]) => { X.pose('brasero', x, z, { s: 1.3 }); X.feu(x, z, .7, { y: X.hauteur(x, z) + 1.6, n: 5, fum: 0 }); }); X.feu(-4, 25, 1.0); X.feu(33, -26, 1.2, { a: .6 }); X.fumeeCol(10, -52, 5, { a: .5, feu: false }); for (let i = 0; i < 26; i++) X.brumeBasse(-50 + (i * 37 % 110), i % 3 ? -30 + (i * 53 % 12) : 24 + (i * 29 % 16), 17 + i % 4 * 5, { a: .42, c: [.46, .56, .52], y: .6 });
        X.masse(-84, 8, 26, 30, 'allies'); 
      },
      guerre(X) {
        const A = X.armee; if (X.phase === 2) { front(X, 0, -25, ['lance', 24], ['mort', 32], 6, { r: 18 }); front(X, 34, -26, ['epee', 18], ['mort', 24], 5, { r: 13 }); front(X, -5, 0, ['epee', 24], ['mort', 26], 14, { r: 18 }); front(X, 45, 4, ['lance', 10], ['noir', 12], 10, { r: 9 }); }
        else { front(X, 3, -20, ['lance', 32], ['mort', 40], 8); front(X, 4, 27, ['epee', 32], ['mort', 38], 9); front(X, 24, 32, ['lance', 14], ['brute', 9], 6, { r: 15 }); A.regiment('allies', 'lance', 34, -53, -8, { front: 9 }); A.regiment('allies', 'cavalier', 12, -52, 30, { front: 6 }); reserves(X, [['allies', 'epee', 32, -56, 9, 11], ['allies', 'lance', 30, -25, -22, 10, -8, -21], ['allies', 'epee', 28, -26, 26, 9, -8, 27], ['ennemis', 'mort', 60, 45, -3, 8, 30, -14], ['ennemis', 'mort', 40, 37, 22, 10, 20, 26]]); }
        X.archers.push(A.regiment('allies', 'archer', 22, -33, -25, { front: 11 }).tire({ x: 22, z: -23 }, 1), A.regiment('allies', 'archer', 18, -33, 28, { front: 9 }).tire({ x: 26, z: 26 }), A.regiment('ennemis', 'archer', 20, 40, 26, { front: 10 }).tire({ x: -4, z: 22 }), A.regiment('ennemis', 'archer', 16, 38, -25, { front: 8 }).tire({ x: -6, z: -20 }));
        X.cibles = [[24, -22], [30, 24], [40, 12], [38, -26], [12, 22]]; X.ciblesE = [];
      }, points: { porte: [45, -3], crete: [20, -31], route: [[-60, 0], [0, -2], [44, 0]], crane: [50, -3] }
    },
    /* --- Banquise de Glaciaris : plaine gelée, crevasses, congères, palissades de glace --- */
    r_glaciaris: {
      tex: ['neige', 'roche'], teinte: [[.82, .86, .92], [1.5, 1.75, 2.1]], attente: '#aab7c4', boss: [22, -5], poudre: ['#c9d6e2', .85], terre: [.62, .68, .74], poussiere: [.80, .85, .90], fumee: [.20, .20, .215], vent: [-2.2, .1, .5], lueur: '#4fb4ff', lq: [-6, 5],
      base(x, z, o) { o.y = o.y * .7 + Math.pow(Math.abs(br(x * .045 + 5, z * .09)), 1.6) * 1.7; o.y += montagnes(x, z, 72, 44, 21); const f = lis(-36, -40, z + 3 * br(x * .12, 2)) * lis(-14, -4, x); o.y += f * (9 + 7 * br(x * .09, z * .09)); o.b = Math.max(f * .9, .55 * lis(.60, .74, fbm(x * .05 + 9, z * .05, 3))); o.n = .10 * fbm(x * .1, z * .1, 2); },
      reliefs(X) { const fente = (P, w) => { const c = canal(P, w, -7, .55, 0); return (x, z, o) => { const n = o.n; c(x, z, o); o.n = n; }; }; return crateres(34, 63, -38, 42, -26, 36, .8).concat([route([[-72, 2], [-30, 0], [0, 4], [30, 0], [60, 1]], 5, { b: .35, n: .30, m: .3 }), tranchee([[-17, -30], [-20, -18], [-16, -8]], 1.4, 1.3), tranchee([[-18, 10], [-15, 22], [-19, 36]], 1.4, 1.3), fente([[-52, -44], [-30, -33], [-12, -35], [6, -31], [18, -34]], 1.5), fente([[2, 44], [9, 35], [24, 37], [36, 33], [52, 39]], 1.3), fente([[48, -30], [50, -16], [47, -10]], 1.1)]); },
      compose(X) {
        bivouac(X, 14); liquide(X, 2, -5.6, ['#04101c', '#0d3450', '#2f9fe0'], -70, 70, -60, 55); rangee(X, 'palissade_glace', [33, 32], [31, 8], 4, { alea: .5, dos: 0, s: 1.1 }); rangee(X, 'palissade_glace', [32, -9], [27, -29], 4, { alea: .5, s: 1.1 }); [[52, -12], [53, 9], [53, 24], [51, -27]].forEach(([x, z], i) => X.pose('seracs', x, z, { s: 1.5 + i % 2 * .4, r: i * 70 })); [[56, -2], [6, -44], [24, -46], [44, -42], [-20, -50], [40, 38], [58, 18]].forEach(([x, z], i) => X.pose('lames_glace', x, z, { s: 2 + i % 3 * .7, r: i * 55, dy: -.4 })); [[14, -38], [32, -39], [48, -37]].forEach(([x, z], i) => X.pose('seracs', x, z, { s: 1.9, r: 30 + i * 80 }));
        X.pose('porte', 52, 0, { t: [.72, .86, 1.02], dy: -.2 }); X.pose('tour', 54, -19, { t: [.72, .86, 1.02], dy: -1 }); X.pose('tour', 55, 17, { t: [.72, .86, 1.02], dy: -1 }); X.pose('citadelle', 40, -150, { s: 1.3, y: 14, r: -8, loin: 1, t: [1.1, 1.4, 1.7] }); X.pose('navire', -34, -70, { r: 25, rz: 9, rx: 13, s: 1.3, dy: -1.2, loin: 1 }); X.pose('navire', -120, -90, { r: 65, rz: -6, rx: -11, s: 1.4, dy: -1, loin: 1 });
        rangee(X, 'frise', [16, 30], [18, 10], 4.2, { alea: 1.6 }); rangee(X, 'frise', [17, -11], [14, -27], 4.2, { alea: 1.6 }); rangee(X, 'mantelet', [-12, -27], [-10, -13], 4.6, { alea: 1.5 }); rangee(X, 'mantelet', [-10, 12], [-12, 33], 4.6, { alea: 1.5 }); rangee(X, 'gabions', [-23, 16], [-24, 31], 4.6, { alea: .8 }); rangee(X, 'pieux', [7, -26], [9, -13], 4.4, { alea: 1 });
        X.cata(-47, -27, 6, 'allies'); X.cata(-46, 28, -6, 'allies'); X.cata(-52, 20, -2, 'allies'); X.cata(43, 25, 176, 'ennemis'); X.pose('baliste', -31, 27, { r: -5 }); X.pose('baliste', -30, -26, { r: 5 }); X.pose('belier', 24, -24, { r: -4 }); X.tour(-3, -28, 0); X.tour(-24, 34, 0); seme(X, ['armes_sol', 'lances_plantees', 'fleches', 'armes_sol', 'roue_cassee'], 44, -30, 42, -26, 38, 83); seme(X, ['charrette_brisee', 'poutres_brulees'], 9, -16, 36, -26, 34, 84); [[-34, 34], [18, -29], [41, -31]].forEach(([x, z], i) => X.pose('rocher', x, z, { r: i * 90 })); [[-32, -34], [-8, 38]].forEach(([x, z], i) => X.pose('arbre_mort', x, z, { r: i * 90 }));
        [[-21, -21], [-22, 7], [-25, 25], [-48, -14], [-46, 16], [-13, -19]].forEach(([x, z]) => X.etendard(x, z, 'allies')); [[37, 12], [36, -12], [44, 4], [42, -20], [34, 26]].forEach(([x, z]) => X.etendard(x, z, 'ennemis', { s: 1.2 }));
        X.feu(24, 30, 1.2, { a: .8 }); X.feu(-2, -23, .9); X.feu(40, 28, 1.0); X.feu(8, 24, .8); X.feu(12, -29, 1.1); X.fumeeCol(62, -20, 5, { a: .7 }); X.fumeeCol(-22, -64, 4, { a: .5, feu: false }); for (let i = 0; i < 12; i++) X.brumeBasse(-60 + i * 11, i % 2 ? -34 : 34, 20, { a: .30, c: [.8, .86, .92], y: .7 });
        X.masse(-86, 6, 28, 34, 'allies'); X.masse(-70, -56, 40, 12, 'allies', -20); X.masse(78, 2, 24, 40, 'ennemis');
      },
      guerre(X) {
        const A = X.armee; if (X.phase === 2) { front(X, 0, -25, ['lance', 26], ['noir', 24], 6, { r: 18 }); front(X, 36, -25, ['epee', 20], ['mort', 22], 6, { r: 13 }); front(X, -5, 1, ['epee', 24], ['brute', 12], 14, { r: 18 }); front(X, 44, 5, ['lance', 10], ['noir', 12], 10, { r: 8 }); }
        else { front(X, 3, -20, ['epee', 34], ['noir', 30], 9); front(X, 3, 26, ['lance', 34], ['mort', 36], 9); front(X, 24, 31, ['epee', 14], ['brute', 10], 6, { r: 15 }); A.regiment('allies', 'lance', 36, -53, -11, { front: 12 }); A.regiment('allies', 'cavalier', 14, -54, 30, { front: 7 }); A.regiment('ennemis', 'noir', 18, 43, 20, { front: 6 }); reserves(X, [['allies', 'epee', 36, -57, 8, 12], ['allies', 'lance', 30, -25, -23, 10, -8, -21], ['allies', 'epee', 28, -26, 27, 9, -8, 26], ['ennemis', 'noir', 36, 40, -18, 9, 20, -21], ['ennemis', 'mort', 40, 37, 24, 10, 19, 26]]); }
        X.archers.push(A.regiment('allies', 'archer', 24, -33, -26, { front: 12 }).tire({ x: 24, z: -22 }, 1), A.regiment('allies', 'archer', 18, -34, 30, { front: 9 }).tire({ x: 25, z: 25 }), A.regiment('ennemis', 'archer', 22, 38, 23, { front: 11 }).tire({ x: -4, z: 20 }), A.regiment('ennemis', 'archer', 18, 37, -24, { front: 9 }).tire({ x: -4, z: -18 }));
        X.cibles = [[24, -22], [30, 26], [38, 16], [34, -28], [14, 22]]; X.ciblesE = [[-14, 24], [-24, 14], [-8, 16]];
      }, points: { porte: [48, 0], crete: [30, 20], route: [[-60, 2], [0, 4], [48, 0]] }
    },
    /* --- Trône du Roi Damné : ville en ruine la nuit, rues, incendies --- */
    r_neant: {
      tex: ['cendre', 'pave'], teinte: [[1.4, 1.45, 1.48], [1.16, 1.22, 1.24]], attente: '#3b3835', roche: 0, boss: [20, -3], poudre: ['#3e3a3a', .4], terre: [.15, .13, .12], poussiere: [.36, .33, .32], fumee: [.12, .115, .12], vent: [1.0, .3, .3], ech: [6, 5],
      base(x, z, o) { o.y *= .42; const rue = Math.max(lis(9, 6, Math.abs(z - 1)), lis(7, 4.5, Math.abs(x + 12)), lis(7, 4.5, Math.abs(x - 22))), pl = lis(27, 21, Math.hypot(x - 20, (z + 3) * 1.1)); o.b = Math.max(rue, pl) * (.80 + .4 * fbm(x * .2, z * .2, 2)); o.y += .15 * (1 - Math.max(rue, pl)); o.y += montagnes(x, z, 95, 20, 5) + 15 * lis(-95, -135, z) * lis(90, 40, Math.abs(x - 30)); },
      reliefs(X) { return crateres(36, 91, -40, 44, -25, 37, .8).concat([route([[-72, 1], [60, 1]], 5, { n: .15, m: .5 }), tranchee([[-19, 12], [-17, 22], [-20, 36]], 1.3, 1.1)]); },
      compose(X) {
        const T1 = [.80, .78, .82], R = suite(17); bivouac(X, 22, { x: -64 });
        [[-44, -34, 0, 1], [-33, -33, 6, 0], [-22, -36, -4, 1], [-2, -33, 3, 1], [8.5, -34, -3, 0], [31, -33, 2, 1], [41, -35, -5, 1], [51, -33, 4, 0], [-39, -46, 0, 0], [-27, -48, 5, 1], [-4, -46, -3, 0], [6, -49, 0, 1], [32, -47, 5, 0], [43, -49, 0, 1], [56, -45, 0, 0], [57, -20, 90, 1], [58, -9, 86, 0], [58, 13, 92, 1], [57, 24, 90, 1], [58, 36, 85, 0], [69, -14, 90, 0], [70, 18, 90, 1], [-16, -58, 0, 0], [20, -62, 0, 0]].forEach(([x, z, r, k]) => X.pose(k ? 'maison_ruine' : 'maison', x, z, { r: r + 180 * (R() < .5 ? 1 : 0), s: 1.15, dy: -.15, t: T1 }));
        [[30, 26, 80], [6, 31, 10], [38, 34, 100], [-8, 35, 95], [-26, 33, 20], [44, 28, 5], [16, -27, 95], [36, -26, 88], [-14, -27, 80], [48, -26, 10]].forEach(([x, z, r]) => X.pose('pan_mur', x, z, { r, s: x > 40 ? 1.1 : .72, t: T1 })); X.pose('statue', 20, -31, { r: -90, s: 1.35, t: T1 }); [[-3, -27], [29, -27.5], [49, -4], [49, 6]].forEach(([x, z], i) => X.pose('colonne', x, z, { r: i * 60, s: 1.15, t: T1 })); X.pose('porte', 57, 1.5, { t: [.7, .68, .74], s: 1.1 }); X.pose('citadelle', 32, -140, { s: 1.55, y: 14, r: -6, loin: 1, t: [.75, .72, .85] });
        seme(X, ['gravats', 'gravats', 'poutres_brulees'], 24, -38, 48, -27, 38, 92); rangee(X, ['gabions', 'caisses', 'charrette_brisee', 'frise'], [14, 33], [16, 12], 3.4, { alea: 1.4 }); rangee(X, ['gabions', 'charrette_brisee', 'frise', 'caisses'], [15, -10], [13, -25], 3.4, { alea: 1.4 }); rangee(X, ['frise', 'pieux'], [34, 24], [33, 9], 4, { alea: 1 }); rangee(X, 'mantelet', [-12, 11], [-11, 32], 4.6, { alea: 1.5 }); rangee(X, 'mantelet', [-10, -24], [-9, -11], 4.6, { alea: 1.5 });
        X.cata(-47, -24, 5, 'allies'); X.cata(-46, 29, -5, 'allies'); X.pose('belier', 28, 2, { r: 1 }); X.pose('baliste', -30, 26, { r: -4 }); X.pose('baliste', 42, -17, { r: 170 }); X.tour(-26, 33, 0); seme(X, ['armes_sol', 'lances_plantees', 'fleches', 'armes_sol', 'roue_cassee'], 42, -30, 42, -26, 38, 93);
        [[-20, -18], [-21, 8], [-24, 24], [-48, -12], [-46, 16]].forEach(([x, z]) => X.etendard(x, z, 'allies')); [[52, -5], [52, 8], [26, -28], [12, -28], [40, 22], [38, -22]].forEach(([x, z]) => X.etendard(x, z, 'ennemis', { s: 1.25 }));
        X.feu(-2, -34, 2.2, { y: 4.2, a: .9 }); X.feu(41, -36, 2.4, { y: 4.4, a: .9 }); X.feu(-24, -47, 2.3, { y: 4, a: .85 }); X.feu(57, 25, 2.1, { y: 4.4, a: .9 }); X.feu(33, 30, 1.2); X.feu(9, 27, 1.0); X.feu(-6, 33, 1.0); X.feu(18, -26, .9); X.fumeeCol(70, -40, 6, { a: .8 }); X.fumeeCol(-50, -80, 7, { a: .8 }); X.fumeeCol(10, -96, 8, { a: .8, n: 8 }); X.fumeeCol(32, -140, 10, { y: 50, a: .7, n: 7, feu: false });
        X.masse(-88, 2, 28, 34, 'allies'); X.masse(76, 2, 16, 9, 'ennemis');
      },
      guerre(X) {
        const A = X.armee; if (X.phase === 2) { front(X, 0, -23, ['epee', 24], ['noir', 22], 5, { r: 18 }); front(X, 38, -21, ['lance', 18], ['mort', 22], 5, { r: 13 }); front(X, -7, 2, ['lance', 24], ['noir', 22], 12, { r: 18 }); front(X, 44, 4, ['epee', 12], ['brute', 7], 8, { r: 10 }); }
        else { front(X, 3, -20, ['epee', 32], ['noir', 30], 7); front(X, 3, 26, ['lance', 32], ['mort', 36], 8); front(X, 24, 32, ['epee', 12], ['brute', 9], 5, { r: 15 }); A.regiment('allies', 'lance', 34, -54, -9, { front: 9 }); A.regiment('allies', 'cavalier', 12, -53, 24, { front: 6 }); A.regiment('ennemis', 'noir', 24, 49, 13, { front: 6 }); reserves(X, [['allies', 'epee', 32, -57, 8, 11], ['allies', 'lance', 30, -25, -21, 9, -8, -20], ['allies', 'epee', 28, -26, 26, 9, -8, 26], ['ennemis', 'noir', 36, 47, -2, 7, 26, -16], ['ennemis', 'mort', 40, 37, 24, 10, 19, 26]]); }
        X.archers.push(A.regiment('allies', 'archer', 22, -33, -24, { front: 11 }).tire({ x: 24, z: -21 }, 1), A.regiment('allies', 'archer', 18, -33, 30, { front: 9 }).tire({ x: 25, z: 25 }, 1), A.regiment('ennemis', 'archer', 20, 40, 27, { front: 10 }).tire({ x: -4, z: 20 }, 1), A.regiment('ennemis', 'archer', 16, 38, -22, { front: 8 }).tire({ x: -5, z: -18 }));
        X.cibles = [[24, -24], [30, 28], [42, 20], [40, -30], [9, 29]]; X.ciblesE = [];
      }, points: { porte: [52, 1.5], crete: [20, -31], route: [[-60, 1], [0, 1], [52, 1]], trone: [20, -31] }
    },
    /* --- Abîme d'Abysmalis : chaussée brisée au bord du gouffre, chaînes du Scellement --- */
    r_abysmalis: {
      tex: ['cendre', 'pave'], teinte: [[1.35, 1.42, 1.42], [1.18, 1.26, 1.24]], attente: '#3a3640', boss: [21, -4], poudre: ['#3d3846', .35], terre: [.15, .13, .16], poussiere: [.36, .33, .40], fumee: [.13, .12, .15], vent: [.8, .5, .2], lueur: '#7a34e0', lq: [-30, 26], ech: [6, 5.5],
      base(x, z, o) { o.y *= .45; const n = (fbm(x * .11, z * .11, 4) - .5) * 13, m = Math.min(z + 33 + n, 42 - z + n * .7, 72 - Math.abs(x + 3) + n * .5 + (Math.abs(z) < 13 ? 40 : 0)); const g = lis(1.5, -7, m); o.y -= 46 * g * g + 5 * g; o.b = lis(.5, 2.5, m) * (.95 - .55 * lis(.52, .68, fbm(x * .09, z * .09, 3))); if (g > .02) o.b = 0; o.n = Math.max(o.n, .5 * lis(0, .6, g)); o.l = .9 * lis(.35, 1, g); const d = Math.hypot(x, z); o.y += 40 * lis(62, 18, Math.hypot((x - 44) / 1.4, z + 175)) * (.75 + .5 * fbm(x * .06, z * .06, 3)); o.y += 62 * lis(105, 190, d + 26 * fbm(x * .03, z * .03, 3)) * (.45 + .9 * fbm(x * .035, z * .035, 4)); },
      reliefs(X) { return crateres(30, 111, -40, 44, -24, 32, .8).concat([route([[-70, 1], [66, 1]], 6, { n: .1, m: .3 })]); },
      compose(X) {
        const T1 = [.78, .79, .84]; bivouac(X, 31, { x: -58 }); liquide(X, 2, -24, ['#07040f', '#2a0f4d', '#8f3cff'], -200, 200, -200, 200);
        X.pose('porte', 55, 1, { s: 1.35, t: [.66, .62, .76] }); X.pose('tour', 56, -17, { s: 1.15, t: [.66, .62, .76] }); X.pose('tour', 56, 20, { s: 1.15, t: [.66, .62, .76] }); X.pose('citadelle', 44, -175, { s: 1.5, y: 20, r: -8, loin: 1, t: [.75, .7, .9] });
        const PL = [[-34, -29], [-6, -31], [21, -30.5], [46, -30], [-20, 43], [36, 42]]; PL.forEach(([x, z], i) => X.pose('pilier_sceau', x, z, { r: i * 13, rz: i === 1 ? 5 : 0, s: i > 3 ? .3 : 1.05, dy: -.3, t: [.85, .8, .95], force: 1 }));
        const chaine = (a, b, fl, s) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.round((L + fl * .8) / (3.35 * s)); for (let i = 0; i < n; i++) { const k = (i + .5) / n, p = u => [mix(a[0], b[0], u), mix(a[1], b[1], u) - fl * 4 * u * (1 - u), mix(a[2], b[2], u)], q = p(k), e = p(k + .01), dx = e[0] - q[0], dy = e[1] - q[1], dz = e[2] - q[2]; X.pose('maillon', q[0], q[2], { y: q[1], r: Math.atan2(-dz, dx) / RAD, rz: Math.atan2(dy, Math.hypot(dx, dz)) / RAD, rx: i % 2 ? 90 : 0, s, force: 1, loin: X.phase === 2 ? 1 : 0 }); } };
        chaine([-34, 14, -30], [-6, 13.5, -32], 5, .8); chaine([-6, 13.5, -32], [21, 14, -31.5], 5, .8); chaine([21, 14, -31.5], [46, 14, -31], 5, .8); chaine([-6, 10, -33], [-30, -30, -84], 4, 1.25); chaine([21, 10, -33], [4, -34, -90], 4, 1.25); chaine([46, 10, -33], [38, -34, -92], 4, 1.25); chaine([-34, 10, -33], [-64, -30, -88], 4, 1.25); X.pose('pilier_sceau', 100, -118, { y: -30, s: 4.4, loin: 1, t: [.6, .56, .7] }); X.pose('pilier_sceau', -10, -140, { y: -34, s: 4.6, loin: 1, t: [.6, .56, .7] }); chaine([100, 38, -118], [-10, 36, -140], 16, 2.6);
        [[-22, -28, 0], [8, -28.5, 0], [34, -28, 0], [-44, -28, 0], [-12, 38, 0], [14, 38, 0], [44, 37, 0]].forEach(([x, z], i) => X.pose('dalles', x, z, { r: i * 60, s: 1.2 + i % 2 * .3, t: T1 })); [[-26, -26], [12, -26], [33, -26.5], [48, -13], [48, 14]].forEach(([x, z], i) => X.pose('colonne', x, z, { r: i * 60, s: 1.15, t: T1 })); [[49, -7], [49, 9]].forEach(([x, z]) => X.pose('obelisque', x, z, { s: 1.2, t: T1 })); seme(X, ['gravats', 'dalles', 'poutres_brulees'], 16, -34, 46, -24, 35, 112, { t: T1 });
        rangee(X, 'frise', [13, 31], [16, 11], 4.2, { alea: 1.5 }); rangee(X, 'frise', [15, -10], [13, -25], 4.2, { alea: 1.5 }); rangee(X, 'pieux', [34, 28], [33, 9], 4.3, { alea: 1 }); rangee(X, 'mantelet', [-11, 11], [-12, 32], 4.6, { alea: 1.5 }); rangee(X, 'mantelet', [-10, -24], [-9, -11], 4.6, { alea: 1.5 }); rangee(X, 'gabions', [-23, 15], [-24, 30], 4.6, { alea: .8 });
        X.cata(-46, -22, 4, 'allies'); X.cata(-45, 28, -6, 'allies'); X.cata(45, 25, 178, 'ennemis'); X.pose('baliste', -30, 25, { r: -4 }); X.pose('belier', 26, 2, { r: 1 }); X.tour(-25, 32, 0); seme(X, ['armes_sol', 'lances_plantees', 'fleches', 'armes_sol', 'roue_cassee'], 42, -30, 42, -24, 36, 113); seme(X, ['charrette_brisee'], 4, -14, 34, -22, 32, 114);
        [[-20, -18], [-21, 8], [-24, 25], [-46, -12], [-44, 16]].forEach(([x, z]) => X.etendard(x, z, 'allies')); [[50, -4], [50, 6], [40, 20], [38, -20], [32, 27]].forEach(([x, z]) => X.etendard(x, z, 'ennemis', { s: 1.25 }));
        X.feu(30, 29, 1.2, { a: .8 }); X.feu(8, 26, 1.0); X.feu(-4, -23, .9); X.feu(40, -24, 1.2, { a: .8 }); [[45, -5], [45, 8], [30, -25], [2, -26]].forEach(([x, z]) => { X.pose('brasero', x, z, { s: 1.4 }); X.feu(x, z, .7, { y: X.hauteur(x, z) + 1.7, n: 5, fum: 0 }); }); for (let i = 0; i < 16; i++) X.brumeBasse(-60 + i * 9, i % 2 ? -46 : -60, 28, { a: .36, c: [.42, .30, .62], y: 8 + (i % 4) * 5 }); X.fumeeCol(70, -34, 6, { a: .6, feu: false });
        X.masse(-82, 1, 26, 22, 'allies'); X.masse(74, 1, 20, 20, 'ennemis');
      },
      guerre(X) {
        const A = X.armee; if (X.phase === 2) { front(X, -1, -23, ['lance', 24], ['noir', 22], 5, { r: 18 }); front(X, 38, -21, ['epee', 18], ['mort', 22], 5, { r: 13 }); front(X, -6, 2, ['epee', 24], ['brute', 12], 13, { r: 18 }); front(X, 44, 3, ['lance', 10], ['noir', 12], 9, { r: 9 }); }
        else { front(X, 3, -19, ['lance', 32], ['noir', 30], 7); front(X, 3, 25, ['epee', 32], ['mort', 36], 8); front(X, 24, 30, ['epee', 12], ['brute', 10], 5, { r: 15 }); A.regiment('allies', 'lance', 34, -52, -7, { front: 9 }); A.regiment('allies', 'cavalier', 12, -51, 24, { front: 6 }); A.regiment('ennemis', 'noir', 22, 48, 15, { front: 6 }); reserves(X, [['allies', 'epee', 32, -55, 8, 11], ['allies', 'lance', 30, -25, -19, 9, -8, -19], ['allies', 'epee', 28, -26, 24, 9, -8, 25], ['ennemis', 'noir', 36, 47, -2, 7, 26, -15], ['ennemis', 'mort', 40, 37, 22, 10, 19, 25]]); }
        X.archers.push(A.regiment('allies', 'archer', 22, -33, -22, { front: 11 }).tire({ x: 24, z: -20 }, 1), A.regiment('allies', 'archer', 18, -33, 28, { front: 9 }).tire({ x: 25, z: 24 }), A.regiment('ennemis', 'archer', 20, 40, 25, { front: 10 }).tire({ x: -4, z: 20 }), A.regiment('ennemis', 'archer', 16, 38, -20, { front: 8 }).tire({ x: -5, z: -17 }));
        X.cibles = [[24, -22], [30, 26], [40, 18], [38, -26], [10, 24]]; X.ciblesE = [[-14, 22], [-24, 12]];
      }, points: { porte: [50, 1], crete: [21, -30], route: [[-60, 1], [0, 1], [50, 1]], gouffre: [10, -40] }
    }
  };
  /* au pied du boss, la bataille continue juste derrière l'arène */
  Object.values(LIEUX).forEach((L, i) => { L.derriere = X => { const T = [['epee', 'mort'], ['lance', 'noir'], ['epee', 'noir']][i % 3]; front(X, L.boss[0] - 1, L.boss[1] - 17.5, [T[0], 20], [T[1], 20], 3, { r: 26, rz: -3, f: 7 }); }; });

  /* ================================================================ écran tactile : le champ de bataille allégé ================================================================
     Rien ici ne touche à la bataille elle-même : seulement à ce qui part à la carte graphique (X.tel).
     1. une forme simplifiée des grands modèles et des soldats, prise quand la différence ne se voit plus (moins d'un point d'écran) ;
     2. les soldats hors du cadre ne sont pas dessinés ; 3. les ombres du décor sont calculées une seule fois, celles des combattants sont des taches au sol. */
  const LEGERES = new WeakMap(), FINESSE = [44, 25, 14];
  /* regroupe les points d'une même petite case (cel) : une seule position par case, donc jamais de trou ; les images, les os et la partie du corps suivent */
  function allege(G, cel) {
    const at = G.attributes, P = at.position, ix = G.index; if (!P || !ix || G.groups.length || (G.morphAttributes && Object.keys(G.morphAttributes).length)) return null; for (const n in at) if (at[n].isInterleavedBufferAttribute || at[n].isInstancedBufferAttribute) return null;
    const n = P.count, p = P.array, N = at.normal, U = at.uv, C = at.aC, cas = new Map(), grp = new Map(), ic = new Int32Array(n), ig = new Int32Array(n), S = [], K = [], rep = [], tri = []; let x0 = 1e9, y0 = 1e9, z0 = 1e9;
    for (let i = 0; i < n; i++) { x0 = Math.min(x0, p[i * 3]); y0 = Math.min(y0, p[i * 3 + 1]); z0 = Math.min(z0, p[i * 3 + 2]); }
    for (let i = 0; i < n; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], k = ((x - x0) / cel | 0) + ((y - y0) / cel | 0) * 512 + ((z - z0) / cel | 0) * 262144 + (C ? C.getW(i) & 255 : 0) * 134217728; let c = cas.get(k); if (c === undefined) { c = S.length; cas.set(k, c); S.push([0, 0, 0, 0]); K.push(i); } const s = S[c]; s[0] += x; s[1] += y; s[2] += z; s[3]++; ic[i] = c;
      let q = 0; if (N) { const a = N.getX(i), b = N.getY(i), d = N.getZ(i), A = Math.abs(a), B_ = Math.abs(b), D = Math.abs(d); q = A > B_ && A > D ? (a < 0 ? 0 : 1) : B_ > D ? (b < 0 ? 2 : 3) : d < 0 ? 4 : 5; } const u = U ? (Math.floor(U.getX(i) * 7) & 15) * 16 + (Math.floor(U.getY(i) * 7) & 15) : 0, j = c * 2048 + q * 256 + u; let g = grp.get(j); if (g === undefined) { g = rep.length; grp.set(j, g); rep.push(i); } ig[i] = g;
    }
    const I = ix.array, neuf = new Int32Array(rep.length).fill(-1), vus = []; for (let i = 0; i < I.length; i += 3) { const a = ic[I[i]], b = ic[I[i + 1]], c = ic[I[i + 2]]; if (a !== b && b !== c && a !== c) for (let k = 0; k < 3; k++) { const g = ig[I[i + k]]; if (neuf[g] < 0) { neuf[g] = vus.length; vus.push(rep[g]); } tri.push(neuf[g]); } }
    const L = new THREE.BufferGeometry(), m = vus.length; for (const nom in at) { const a = at[nom], w = a.itemSize, s = a.array, d = new s.constructor(m * w), os = nom === 'skinIndex' || nom === 'skinWeight'; for (let g = 0; g < m; g++) { const v = os ? K[ic[vus[g]]] : vus[g]; for (let k = 0; k < w; k++) d[g * w + k] = s[v * w + k]; } if (nom === 'position') for (let g = 0; g < m; g++) { const e = S[ic[vus[g]]]; d[g * 3] = e[0] / e[3]; d[g * 3 + 1] = e[1] / e[3]; d[g * 3 + 2] = e[2] / e[3]; } L.setAttribute(nom, new THREE.BufferAttribute(d, w, a.normalized)); }
    L.setIndex(new THREE.BufferAttribute(m > 65535 ? new Uint32Array(tri) : new Uint16Array(tri), 1)); L.boundingSphere = G.boundingSphere ? G.boundingSphere.clone() : null; L.userData.lourde = G; return L;
  }
  /* les formes simplifiées d'un modèle, faites une fois et gardées avec lui */
  function legeres(G) { let L = LEGERES.get(G); if (L === undefined) { L = null; if (G.index && G.index.count > 1500 && G.attributes.position) { if (!G.boundingSphere) G.computeBoundingSphere(); L = { R: G.attributes.skinIndex ? G.boundingSphere.radius : Math.max(.9, G.boundingSphere.radius), f: [] }; G.addEventListener('dispose', () => L.f.forEach(g => g && g.dispose())); } LEGERES.set(G, L); } return L; }
  function combattants(X) { if (X.phase === 2) return (sur('G&&G.units', null) || []).map(u => u.m); const b = window.Guerre && Guerre._b && Guerre._b(); return b ? b.V.map(v => v.m).concat(b.boss ? b.boss.m : null) : []; }
  function affine(X, cam) {
    const c = cam.matrixWorld.elements, q = X.vuA || (X.vuA = [1e9, 0, 0, 0]); if (Math.hypot(c[12] - q[0], c[13] - q[1], c[14] - q[2]) < 2.5 && Math.abs(cam.fov - q[3]) < 3 && ++X.vuN < 6) return; q[0] = c[12]; q[1] = c[13]; q[2] = c[14]; q[3] = cam.fov; X.vuN = 0;
    const F_ = X.T3.renderer.getSize(X.v2 || (X.v2 = new THREE.Vector2())).y / 2 / Math.tan(cam.fov * RAD / 2); let faites = 0, reste = 0; X.legers = X.legers || new Set();
    const D = combattants(X), KF = D.length > (X.phase === 2 ? 10 : 19) ? 1.4 : 1;                                       // raid à plusieurs : beaucoup de dragons, un cran plus tôt
    D.forEach(m => {
      if (!m || !m.outer || !m.outer.visible) return; const o = m.outer.position, d = Math.max(1, Math.hypot(o.x - c[12], o.y + 1 - c[13], o.z - c[14]) - 1.6 * (m.size || 1));
      m.outer.traverse(b => {
        if (!b.isMesh || !b.geometry || b.isInstancedMesh) return; const G = b.geometry.userData.lourde || b.geometry, L = legeres(G); if (!L) return; const e = b.matrixWorld.elements, s = Math.hypot(e[0], e[1], e[2]) * L.R * F_ / d; let k = -1; for (let i = 0; i < 3; i++) if (s / FINESSE[i] < (b.geometry === L.f[i] ? 1.75 : 1.45) * KF) k = i;
        if (k >= 0 && L.f[k] === undefined) { if (faites < (X.uT.value < 12 ? 3 : 1)) { faites++; let g = null; try { g = allege(G, L.R / FINESSE[k]); } catch (x) { } L.f[k] = g && g.index.count > 90 && g.index.count < G.index.count * .8 ? g : null; } else { reste = 1; while (k >= 0 && !L.f[k]) k--; } }
        while (k > 0 && L.f[k] === null) k--; const g = k >= 0 && L.f[k] || G; if (b.geometry !== g) { b.geometry = g; X.legers.add(b); if (g !== G) (X.legF = X.legF || new Set()).add(g); }
      });
    }); if (reste) X.vuN = 5;
  }
  /* les ombres du décor : calculées une fois, sans les combattants (eux ont une tache au sol) */
  function cuit(X) {
    const sm = X.T3.renderer.shadowMap, dl = X.T3.dl; if (!X.pretOk || !dl.castShadow) return;
    if (X.sans) { if (sm.needsUpdate) return; X.sans.forEach(o => { o.castShadow = true; }); X.sans = null; X.carte = dl.shadow.map; return; }
    if (!sm.autoUpdate && X.carte && X.carte === dl.shadow.map && X.cuitN === X.blocs.length) return;
    X.sans = []; X.cuitN = X.blocs.length; X.T3.scene.traverse(o => { if (o.isMesh && o.castShadow && !/^champ-objets/.test(o.name)) { o.castShadow = false; X.sans.push(o); } }); sm.autoUpdate = false; sm.needsUpdate = true;
  }
  /* juste avant chaque image : ce qui est dans le cadre, et avec quelle finesse */
  const FR = window.THREE ? new THREE.Frustum() : null, PV = window.THREE ? new THREE.Matrix4() : null, BO_ = window.THREE ? new THREE.Sphere() : null;
  function suitCamera(X) {
    const sc = X.T3.scene, av = sc.onBeforeRender; X.avOBR = av; X.obr = sc.onBeforeRender = function (r, s, cam) {
      if (typeof av === 'function') av.apply(this, arguments); if (X.mort || cam !== X.T3.camera) return;
      try { cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); FR.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); X.monde.updateMatrixWorld(); X.armee.cadre(FR, cam); affine(X, cam); cuit(X); } catch (e) { if (!X.dit) { X.dit = 1; console.warn('champ : allègement', e); } }
    };
  }
  function finAllege(X) {
    if (!X.obr) return; const sc = X.T3.scene; if (sc.onBeforeRender === X.obr) sc.onBeforeRender = X.avOBR; if (X.sans) X.sans.forEach(o => { o.castShadow = true; }); X.sans = null; X.T3.renderer.shadowMap.autoUpdate = true; if (X.legers) X.legers.forEach(b => { if (b.geometry && b.geometry.userData.lourde) b.geometry = b.geometry.userData.lourde; }); X.legers = null; if (X.legF) X.legF.forEach(g => g.dispose()); X.legF = null; X.obr = null;
  }

  /* ================================================================ des ennemis de chair et d'étoffe ================================================================
     Les humains du bestiaire portent leurs couleurs dans la forme : sous la lumière du champ de bataille, le rouge sombre devenait rose vif et le brun, mauve.
     Ici (Raid seulement) ces couleurs sont relues comme des couleurs d'écran, un peu ternies : cuir, laine, fer. */
  function terne(racine, lueur) {
    let n = 0; racine.traverse(o => {
      if (!o.isMesh || !o.material || Array.isArray(o.material)) return; const q = o.material; if (!q.isMeshStandardMaterial || q.transparent || q.userData.terne || q.userData._drgAaa || o.isSkinnedMesh) return; q.userData.terne = 1; n++; if (lueur && q.name !== 'eye') q.emissiveIntensity *= lueur; const f = q.onBeforeCompile, cle = q.customProgramCacheKey.call(q), drap = q.vertexColors && /^(cloth|iron)$/.test(q.name);
      q.onBeforeCompile = function (s, r) {
        f.call(this, s, r); const u = s.uniforms, gris = { value: new THREE.Color(.8, .78, .74) }; if (u.uEnnK) { u.uEnnK = { value: .10 }; u.uEnnC = gris; } if (u.uAaaRimI) { u.uAaaRimI = { value: .14 }; u.uAaaRimC = gris; }   // le liseré violet d'arène les faisait briller comme des jouets
        if (drap) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '{vec3 tC=pow(max(vColor.rgb,vec3(0.)),vec3(1.85));float tG=dot(tC,vec3(.3,.59,.11));diffuseColor.rgb*=mix(vec3(tG),tC,.70)*1.22;}');
      }; q.customProgramCacheKey = () => cle + (drap ? '|terne' : '|terni'); q.needsUpdate = true;
    }); return n;
  }

  /* ================================================================ montage ================================================================ */
  const VIFS = new Set();
  function lumiere(X) {
    const T3 = _('T3'), sc = T3.scene, T = X.T, HK = sur('HK', .5), dl = T3.dl, c = dl.shadow.camera; X.T3 = T3;
    X.avant = { fog: sc.fog, bg: sc.background, env: sc.environment, hc: T3.hemi.color.clone(), hg: T3.hemi.groundColor.clone(), hi: T3.hemi.intensity, dc: dl.color.clone(), di: dl.intensity, dp: dl.position.clone(), rc: T3.rim.color.clone(), ri: T3.rim.intensity, ex: T3.renderer.toneMappingExposure, lb: T3.lb, box: [c.left, c.right, c.top, c.bottom, c.near, c.far], bias: dl.shadow.bias, nb: dl.shadow.normalBias, vis: T3.env.visible };
    sc.fog = new THREE.FogExp2(T.brume[0], T.brume[1]); sc.fog.color.setRGB(...aff(T.brume[0])); sc.background = sc.fog.color.clone(); T3.hemi.color.set(T.hemi[0]); T3.hemi.groundColor.set(T.hemi[1]); T3.hemi.intensity = T.hemi[2] * HK; dl.color.set(T.soleil[1]); dl.intensity = T.soleil[2]; T3.lb = { h: T.hemi[2] * HK, d: T.soleil[2] }; T3.rim.color.set(T.contre); T3.rim.intensity = .45;
    X.dir = new THREE.Vector3().fromArray(T.soleil[0]).normalize(); dl.position.copy(X.dir).multiplyScalar(X.phase === 1 ? 95 : 30); const s = ciel(X);
    try { const rt = _('iblRT')(s, T.ibl); if (X.phase === 1) X.rt = rt; else { if (T3.envRT) T3.envRT.dispose(); T3.envRT = rt; } sc.environment = rt.texture; } catch (e) { sc.environment = null; console.warn('champ : reflets', e); }
    try { const FX = _('FX'); if (FX.comp) { X.avant.uG = FX.comp.uniforms.uG.value.toArray(); FX.comp.uniforms.uG.value.fromArray(T.etal); } } catch (e) { }
    if (X.phase === 1) { T3.env.visible = false; T3.renderer.toneMappingExposure = sur('EXPO', 1) * (sur('QL', 1) > 1 ? T.x : (1 + T.x) / 2 + .02); X.expo = T3.renderer.toneMappingExposure; }
    ambiance(X);
  }
  /* les particules et rayons d'ambiance des décors du jeu (moteur_aaa.js) n'ont rien à faire sur un champ de bataille : cachés tant qu'il est là */
  function ambiance(X, on) { const T3 = X.T3 || _('T3'); if (on) { (X.cache || []).forEach(o => { o.visible = true; }); X.cache = []; (X.lampes || []).forEach(([l, i]) => { l.intensity = i; }); X.lampes = []; return; } X.cache = X.cache || []; T3.scene.children.forEach(g => { if (g.name === 'moteur_aaa') g.children.forEach(o => { if (o.isGroup && o.visible) { o.visible = false; X.cache.push(o); } }); });
    X.lampes = T3.scene.children.filter(l => l.isPointLight && l.distance === 34 && l.position.y === 6 && Math.abs(l.position.x) === 11).map(l => [l, l.intensity]); X.lampes.forEach(([l, i]) => { l.intensity = X.phase === 1 ? 0 : i * .3; }); }   // les deux lampes de camp du jeu feraient des flaques bleues et rouges au sol
  const OMB = [60, 46];
  function ombres(X) { const dl = X.T3.dl, c = dl.shadow.camera; if (c.right !== OMB[0] || c.top !== OMB[1]) { c.left = -OMB[0]; c.right = OMB[0]; c.top = OMB[1]; c.bottom = -OMB[1]; c.near = 10; c.far = 210; c.updateProjectionMatrix(); dl.shadow.bias = -.0006; dl.shadow.normalBias = .06; } if (dl.position.lengthSq() < 8000) dl.position.copy(X.dir).multiplyScalar(95); if (X.T3.renderer.toneMappingExposure !== X.expo) X.T3.renderer.toneMappingExposure = X.expo; }
  function rend(X) {
    const a = X.avant, T3 = X.T3, sc = T3.scene, dl = T3.dl, c = dl.shadow.camera; ambiance(X, 1); sc.fog = a.fog; sc.background = a.bg; sc.environment = a.env; T3.hemi.color.copy(a.hc); T3.hemi.groundColor.copy(a.hg); T3.hemi.intensity = a.hi; dl.color.copy(a.dc); dl.intensity = a.di; dl.position.copy(a.dp); T3.rim.color.copy(a.rc); T3.rim.intensity = a.ri; T3.lb = a.lb; T3.renderer.toneMappingExposure = a.ex;
    [c.left, c.right, c.top, c.bottom, c.near, c.far] = a.box; c.updateProjectionMatrix(); dl.shadow.bias = a.bias; dl.shadow.normalBias = a.nb; T3.env.visible = a.vis; try { if (a.uG) _('FX').comp.uniforms.uG.value.fromArray(a.uG); } catch (e) { }
  }
  function precharge(raid) { const L = LIEUX[raid]; if (L && window.THREE) { L.tex.forEach(t => { image(t + '.webp', { coul: 0, att: L.attente }); image(t + '_n.webp', { att: NRM }); }); image('atlas.webp', { coul: 1, brut: 1, net: 1, att: '#6b6258' }); image('atlas_n.webp', { brut: 1, net: 1, att: NRM }); image('fumee.webp', { att: '#000' }); } return Promise.all([lis3D('obj', 'objets.glb'), lis3D('sol', 'soldats.glb')].concat(L ? ['atlas.webp', 'fumee.webp', L.tex[0] + '.webp', L.tex[1] + '.webp'].map(n => F.img[n] && F.img[n].fini) : [])); }

  function monte(raid, parent, o) {
    o = o || {}; const L = LIEUX[raid]; if (!L || !EV || !window.THREE) return null; const phase = o.phase === 2 ? 2 : 1;
    const X = { raid, L, T: TEINTES[raid], tel: o.tel !== undefined ? !!o.tel : sur('QL', 1) < 2 || !!sur('COARSE', false), phase, uT: { value: 0 }, uEc: { value: 0 }, racine: new THREE.Group(), monde: new THREE.Group(), blocs: [], mobiles: [], archers: [], cibles: [], ciblesE: [], tris: 0, mort: 0, amb: 1, secousse: 0 };
    X.racine.name = 'champ-' + raid; X.racine.add(X.monde); const demi = precharge(raid);
    try {
      lumiere(X); terrain(X); if (phase === 2) X.monde.position.set(-L.boss[0], -X.hP - .035, -L.boss[1]); objets(X); etendards(X); lointains(X); effets(X); engins(X); X.armee = armees(X); L.compose(X); X.finEtendards(); X.finEngins(); L.guerre(X); if (phase === 2) L.derriere(X);
      parent.add(X.racine); VIFS.add(X); if (X.tel) suitCamera(X); if (phase === 1) ombres(X);
      for (let i = 0; i < 70; i++) { X.uT.value += .12; X.armee.frame(X.uT.value, .12); X.armee.frame(X.uT.value, 0); }      // la bataille est déjà engagée à la première image
    } catch (e) { console.warn('champ', e); detruire(X); return null; }
    const R = suite(88), arrive = () => { if (X.mort) return; X.soude(); X.mobiles.forEach(m => m.fait()); X.finMasses(); X.armee.pret(); X.pretOk = 1; if (X.drapeaux) X.drapeaux.visible = true; };
    X.pret = (F.obj && F.sol) ? (arrive(), Promise.resolve(true)) : demi.then(() => { arrive(); return !!(F.obj && F.sol); });
    let tA = 1.2, tE = 5 + 8 * R(), ec = 0;
    const cote = c => c === 'ennemis' || c === 'ennemi' ? 'ennemis' : 'allies';
    /* la guerre continue toute seule : tirs de catapulte, volées, chutes de pierre, éclairs ; `amb` la règle de 0 à 1 */
    const vie = dt => {
      const T = X.uT.value; if (T > tA && X.amb > 0) { tA = T + (1.7 + 2.6 * R()) / X.amb; const C = X.catas; if (C.length && R() < .62) { const c = C[(R() * C.length) | 0], L_ = c.camp === 'allies' ? X.cibles : X.ciblesE; if (L_.length) { const q = L_[(R() * L_.length) | 0]; if (X.phase === 1 || Math.hypot(q[0] - L.boss[0], q[1] - L.boss[1]) > 17) X.lance(c.i, { x: q[0] + (R() - .5) * 7, z: q[1] + (R() - .5) * 6 }, R() < .6); } } else if (R() < .5) { const l = X.cibles.concat(X.ciblesE), q = l[(R() * l.length) | 0]; if (q && (X.phase === 1 || Math.hypot(q[0] - L.boss[0], q[1] - L.boss[1]) > 17)) X.impact(q[0] + (R() - .5) * 9, q[1] + (R() - .5) * 8, .8 + .4 * R(), R() < .35 ? 'feu' : ''); } }
      if (T > tE) { tE = T + 7 + 11 * R(); if (/abysse|neant|abysmalis|volcan/.test(raid)) ec = .5 + .5 * R(); } if (ec > .01) { ec *= Math.exp(-dt * 5); X.uEc.value = ec * (.6 + .4 * Math.sin(T * 60)); } else X.uEc.value = 0;
    };
    const P = p => p.x !== undefined ? p : { x: p[0], z: p[1] };
    const H = {
      hauteur: X.hauteur, bornes: { x0: -60, x1: L.x1 ? L.x1 + 2 : 60, z0: -26, z1: 38 }, camps: { allies: ALLIES.map(p => ({ x: p.x, z: p.z })), ennemis: ENNEMIS.map(p => ({ x: 27 + (p.x - 27) * ((L.x1 || 47) - 27) / 20, z: p.z })), boss: { x: 47, z: L.points.porte[1] } }, points: Object.assign({ engins: X.catas.map(c => ({ x: c.x, z: c.z, camp: c.camp })), boss: { x: L.boss[0], z: L.boss[1] } }, Object.keys(L.points).reduce((r, k) => { const v = L.points[k]; r[k] = Array.isArray(v[0]) ? v.map(P) : P(v); return r; }, {})),
      armee: X.armee, pret: X.pret, groupe: X.monde, X,
      frame(t, dt) {
        if (X.mort) return; dt = borne(dt === undefined ? .016 : dt, 0, .1); X.uT.value += dt; if (X.phase === 2 && X.uT.value > (X.tTe || 0)) { X.tTe = X.uT.value + .5; combattants(X).forEach(m => m && m.outer && terne(m.outer)); } X.dtS = dt; if (phase === 1) ombres(X); X.armee.frame(X.uT.value, dt); X.enginsFrame(X.uT.value, dt); vie(dt); X.effetsFrame(); X.secousse *= Math.exp(-dt * 5); H.secousse = X.secousse;
      },
      /* événements : volee {de,vers,n,feu,camp} · catapulte {i|de,vers,feu} · impact {x,z,force,type} · fumee {x,z,force} · poussiere {x,z,force} · eclair · onde {x,z,r} · assaut {vers} · repli {camp} · ambiance {k} */
      jouer(e, d) {
        d = d || {}; if (X.mort) return H; const c = cote(d.camp);
        if (e === 'volee') { const de = d.de || (X.archers.find(a => a.camp === c) || { pos: () => ({ x: c === 'allies' ? -34 : 38, z: 0 }) }).pos(); X.volee({ de, vers: d.vers || (c === 'allies' ? { x: 26, z: 0 } : { x: -20, z: 0 }), n: d.n || 60, feu: d.feu, ecart: d.ecart, y: d.y }); }
        else if (e === 'catapulte') { const v = d.vers || { x: 30, z: 0 }; if (d.de) X.pierre(d.de.x, X.hauteur(d.de.x, d.de.z) + 4, d.de.z, v.x, v.z, d.feu); else { const L_ = X.catas.filter(k => k.camp === c); if (d.i !== undefined ? !X.lance(d.i, v, d.feu) : !L_.some(k => X.lance(k.i, v, d.feu))) X.pierre(c === 'allies' ? -48 : 56, 7, 0, v.x, v.z, d.feu); } }
        else if (e === 'impact') { X.impact(d.x || 0, d.z || 0, d.force || 1, d.type); X.armee.souffle(d.x || 0, d.z || 0, 3 * (d.force || 1)); X.secousse = Math.max(X.secousse, .5 * (d.force || 1)); }
        else if (e === 'fumee') { for (let i = 0; i < 5; i++) X.bouffee(d.x || 0, X.hauteur(d.x || 0, d.z || 0) + .5, d.z || 0, 0, 1.8, 0, 6 + i, 1.4 * (d.force || 1), 7 * (d.force || 1), 0, [.16, .15, .15, .7], i * .35); }
        else if (e === 'poussiere') X.poussiere(d.x || 0, d.z || 0, d.force || 1); else if (e === 'eclair') ec = d.force || 1;
        else if (e === 'onde') { const r = d.r || 9, n = X.tel ? 12 : 26, y = X.hauteur(d.x || 0, d.z || 0), co = L.poussiere || [.4, .36, .3]; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; X.bouffee((d.x || 0) + Math.cos(a) * 1.5, y + .5, (d.z || 0) + Math.sin(a) * 1.5, Math.cos(a) * r * 2.1, .6, Math.sin(a) * r * 2.1, 1.7, 2, 6, 2, co.concat(.55)); } X.armee.souffle(d.x || 0, d.z || 0, r); X.secousse = Math.max(X.secousse, .9); }
        else if (e === 'assaut') { const v = d.vers || H.points.porte; X.tours.forEach(t => { t.tx = Math.min(v.x - 8, t.x + 26); t.v = .9; }); X.armee.regiments.slice().forEach(a => { if (a.camp === 'allies' && !a.r.renfort && a.r.ordre === 'garde') a.va(v.x - 14, a.r.z * .7, a.r.nom === 'al_cavalier' ? 7 : 3.4); }); }
        else if (e === 'repli') X.armee.regiments.slice().forEach(a => { if (a.camp === cote(d.camp || 'ennemis')) { a.r.renfort = null; a.fuit(); } }); else if (e === 'ambiance') X.amb = borne(d.k === undefined ? 1 : d.k, 0, 2);
        return H;
      },
      compte: () => ({ soldats: X.armee.compte(), lointains: X.nLoin || 0, triangles: Math.round(X.tris + X.armee.triangles()), objets: Math.round(X.trisObj || 0) }),
      detruire() { detruire(X); }
    };
    return H;
  }
  function detruire(X) {
    if (X.mort) return; X.mort = 1; VIFS.delete(X); finAllege(X); if (X.armee) X.armee.libere();
    X.racine.traverse(o => { if (o.isMesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); if (o.isInstancedMesh) o.dispose(); } }); [X.mObj, X.mLoin].forEach(m => m && m.dispose()); if (X.racine.parent) X.racine.parent.remove(X.racine);
    if (X.phase === 2) ambiance(X, 1); if (X.phase === 1 && X.avant) { rend(X); if (X.rt) X.rt.dispose(); } X.blocs = []; setTimeout(() => { if (!VIFS.size) LIB(); }, 1200);
  }

  /* ================================================================ le même lieu au pied du boss : buildEnv('guerre#<raid>') ================================================================ */
  let SALLE = null; const REPLI = { r_volcan: 'volcan', r_abysse: 'plage', r_glaciaris: 'glacier' };
  function salle(ev, nom) {
    if (ev) EV = ev; if (SALLE) { const s = SALLE; SALLE = null; s.detruire(); }
    if (typeof nom !== 'string' || nom.slice(0, 7) !== 'guerre#') return false; const raid = nom.slice(7).split('#')[0]; if (!LIEUX[raid] || !window.THREE) return false;
    try {
      const T3 = _('T3'), T = TEINTES[raid], B = _('THEMES').nuit; _('clr')(T3.env); T3.env.rotation.y = 0; T3.env.visible = true; Object.assign(T3.env.userData, { aaa: 'guerre', decor: 'guerre', dcamp: 'guerre' });   /* les kits d'aaa.js, decors.js et decors_campagne.js encore en chargement ne se posent plus ici */
      T3.envAnim = []; T3.envName = _('envKey')(nom);
      T3.theme = Object.assign({}, B, { fog: T.brume[0], fd: T.brume[1], sky: [T.ciel[0], T.ciel[1], T.ciel[2]], hemi: T.hemi, dl: [T.soleil[1], T.soleil[2]], rim: T.contre, g: { g: B.g.g, ring: B.g.ring } });
      const H = monte(raid, T3.env, { phase: 2 }); if (!H) { T3.envName = ''; return false; } SALLE = H; if (window.MoteurAAA && MoteurAAA.clear) try { MoteurAAA.clear(); } catch (e) { }
      const R = sur("typeof RDU==='object'?RDU:null"); if (R) { R.guerre = { h: 1, d: 1, r: 1, e: 1, x: T.x, t: (1 + T.x) / 2 + .02, c: 1, s: null, hs: .92, hk: .8, g: 1.05 }; if (window.EXPOD) window.EXPOD.guerre = T.x; }
      const W = sur('WIND'), pt = sur('ptUpload'); T3.envAnim.push((t, dt) => { if (W) W.value = t; if (T3.fl) T3.fl.intensity *= Math.exp(-dt * .007); if (pt) pt(dt); H.frame(t, dt > 1 ? dt / 1000 : dt); }); return true;
    } catch (e) { console.warn('champ', e); return false; }
  }

  window.Champ = { terne, monte, salle, precharge, TEINTES, repli: r => REPLI[r] || 'nuit', types: Object.keys(TYPES), raids: Object.keys(LIEUX), _vif: () => SALLE, _f: F };
})();
