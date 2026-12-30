/* Arène des Dragons — paquets.js (v323) : la même image, avec deux à trois fois moins d'ordres de dessin.
   Chargé juste après fluide.js. Ne change aucune règle, aucun modèle, aucune couleur : seulement la façon de dessiner.

   1. PAQUETS. Les objets FIXES du décor qui ont la même matière (dalles, lanternes, murets, buissons…) étaient dessinés un par un :
      l'accueil envoyait 486 ordres par image, et c'est ce nombre (pas le HTML, pas la résolution) qui limitait les téléphones.
      Ici ils sont réunis, une fois immobiles, dans un seul maillage. Les objets d'origine RESTENT dans la scène (calque 31, que la
      caméra ne regarde pas) : clics, animations et nettoyages du jeu les retrouvent comme avant. À chaque image on vérifie qu'aucun n'a
      bougé, changé de matière, été caché ou retiré ; sinon son paquet est défait AVANT que l'image soit dessinée.
      Le paquet reprend une matière existante : aucun nouveau programme de rendu à fabriquer (voir fluide.js).
   2. HALOS. Les lueurs (THREE.Sprite) d'une même sorte partent en un seul dessin, relues à chaque image.
   3. OMBRES. L'ombre des objets immobiles est gardée dans une carte à part et recopiée ; seuls ceux qui bougent sont redessinés.
      Avant : tout le village ou toute l'arène était redessiné dans l'ombre à chaque image.
   4. EFFETS. Un effet dont le programme de rendu n'est pas prêt entre en scène quelques images plus tard au lieu de figer l'écran.
   5. NETTETÉ. Si la carte graphique ne suit pas, l'image perd quelques points de définition, écran par écran, et seulement si ça accélère.

   Couper pour comparer : adresse de la page + ?paquets=0, ou Paquets.regle(0). État : Paquets.etat(). */
(function () {
  'use strict';
  var T = window.THREE; if (!T || window.Paquets) return;
  var P = window.Paquets = { on: 1, err: 0 };
  try { if (/[?&]paquets=0/.test(location.search)) P.on = 0; } catch (e) { }

  var BIT = 1 << 31, PAS = 10, CALME = 3, MAXV = 65535, BUDGET = 9000;   // calque des originaux ; images entre deux inventaires ; inventaires sans changement avant de grouper ; sommets par paquet ; sommets préparés par image
  var T3 = null, R = null, gl = null, G = null, SUP = 0, F32 = Math.fround, rien = function () { };
  var LOTS = [], HALOS = [], FIXES = [], FILE = null, REC = new WeakMap();
  var OMB = { rt: null, ok: false, cle: [], copie: false, bain: 0, repos: 0, n: 0 };

  /* le lancer de rayon du jeu (clic sur un bâtiment, caméra qui évite le décor) voit toujours les originaux */
  try { var R0 = T.Raycaster, RC = function (a, b, c, d) { var r = new R0(a, b, c, d); r.layers.mask |= BIT; return r; }; RC.prototype = R0.prototype; T.Raycaster = RC; } catch (e) { }
  /* la copie d'un original regroupé est un objet normal */
  try { var c0 = T.Object3D.prototype.copy; T.Object3D.prototype.copy = function () { var r = c0.apply(this, arguments); if (this.layers.mask === BIT) this.layers.mask = 1; return r; }; } catch (e) { }

  /* ------------------------------------------------------------------ ce qu'on retient d'un objet */
  var NB = ['version', 'opacity', 'emissiveIntensity', 'roughness', 'metalness', 'envMapIntensity', 'alphaTest', 'side', 'transparent', 'visible', 'blending', 'depthWrite', 'depthTest', 'flatShading', 'aoMapIntensity', 'polygonOffsetFactor'],
    TX = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'envMap', 'lightMap'];
  function photo(m) {
    var a = [], i; for (i = 0; i < NB.length; i++) a.push(m[NB[i]]); for (i = 0; i < TX.length; i++) a.push(m[TX[i]]);
    var c = m.color, e = m.emissive, n = m.normalScale; a.push(c ? c.r : 0, c ? c.g : 0, c ? c.b : 0, e ? e.r : 0, e ? e.g : 0, e ? e.b : 0, n ? n.x : 0, n ? n.y : 0); return a;
  }
  function memeMat(m, a) {
    var i, k = NB.length, j = TX.length; for (i = 0; i < k; i++) if (m[NB[i]] !== a[i]) return false; for (i = 0; i < j; i++) if (m[TX[i]] !== a[k + i]) return false;
    var c = m.color, e = m.emissive, n = m.normalScale; k += j;
    return !(c && (c.r !== a[k] || c.g !== a[k + 1] || c.b !== a[k + 2]) || e && (e.r !== a[k + 3] || e.g !== a[k + 4] || e.b !== a[k + 5]) || n && (n.x !== a[k + 6] || n.y !== a[k + 7]));
  }
  /* deux matières jumelles ont-elles toujours les mêmes valeurs ? (pendant un ultime, le jeu assombrit tout le décor d'un coup : elles changent ensemble) */
  function jumelles(m, q) {
    var i; for (i = 1; i < NB.length; i++) if (m[NB[i]] !== q[NB[i]]) return false; for (i = 0; i < TX.length; i++) if (m[TX[i]] !== q[TX[i]]) return false;
    return !(m.color && !m.color.equals(q.color) || m.emissive && !m.emissive.equals(q.emissive) || m.normalScale && !m.normalScale.equals(q.normalScale));
  }
  function memePos(e, a) { return e[12] === a[12] && e[13] === a[13] && e[14] === a[14] && e[0] === a[0] && e[1] === a[1] && e[2] === a[2] && e[4] === a[4] && e[5] === a[5] && e[6] === a[6] && e[8] === a[8] && e[9] === a[9] && e[10] === a[10]; }   // les 4 autres valeurs valent toujours 0, 0, 0, 1
  function fiche(o) { var r = REC.get(o); if (!r) REC.set(o, r = { o: o, mw: [], mat: null, ph: null, geo: null, vp: -1, vi: -1, cs: false, rs: false, ro: 0, sd: 0, n: -1, no: 0, chg: 0, lot: null, fixe: false, sig: null }); return r; }
  /* objet retourné comme dans un miroir ? */
  function miroir(o) { var e = o.matrixWorld.elements; return e[0] * (e[5] * e[10] - e[6] * e[9]) - e[4] * (e[1] * e[10] - e[2] * e[9]) + e[8] * (e[1] * e[6] - e[2] * e[5]) < 0; }
  function vers(a) { return a ? (a.isInterleavedBufferAttribute ? a.data.version : a.version) : 0; }
  /* même forme, même place : tout ce qui compte pour l'ombre */
  function place(r) {
    var o = r.o, g = o.geometry, m = o.material;
    return m === r.mat && g === r.geo && vers(g.attributes.position) === r.vp && vers(g.index) === r.vi && o.castShadow === r.cs && m.visible && m.side === r.sd && memePos(o.matrixWorld.elements, r.mw);
  }
  function pareil(r) { var o = r.o; return place(r) && o.receiveShadow === r.rs && o.renderOrder === r.ro && (SUP && r.mat.isMeshStandardMaterial ? r.mat.version === r.ph[0] && charpente(r.mat, r.ph) : memeMat(r.mat, r.ph)); }
  function retient(r) {
    var o = r.o, g = o.geometry, e = o.matrixWorld.elements; for (var i = 0; i < 16; i++) r.mw[i] = e[i];
    r.mat = o.material; r.ph = photo(r.mat); r.geo = g; r.vp = vers(g.attributes.position); r.vi = vers(g.index); r.cs = o.castShadow; r.rs = o.receiveShadow; r.ro = o.renderOrder; r.sd = r.mat.side; r.sig = null;
  }
  /* visible à l'écran : lui et tous ses parents, jusqu'à la scène */
  function visible(o) { while (o) { if (!o.visible) return false; if (o === T3.scene) return true; o = o.parent; } return false; }

  /* ------------------------------------------------------------------ peut-on le regrouper, et avec qui ? */
  /* matières modifiées à la main qui raisonnent en coordonnées du monde ou de la caméra : le regroupement ne change pas leur calcul */
  var SURES = /^(qglum_[\d.]+_[\d.]+)?(\|qgrac)?(\|aaarim[\d.]*)?$/, OBC = T.Material.prototype.onBeforeCompile, OBR = T.Object3D.prototype.onBeforeRender;
  var SANS = { uuid: 1, id: 1, name: 1, version: 1, userData: 1, _listeners: 1, type: 1, onBeforeCompile: 1, customProgramCacheKey: 1 };
  var TEINTES = { color: 1, roughness: 1, metalness: 1, emissive: 1, emissiveIntensity: 1, envMapIntensity: 1, normalScale: 1 };
  function signeMat(m, mob) {
    var s = m.type, k, v, lib = SUP && m.isMeshStandardMaterial;
    if (!mob && m.onBeforeCompile !== OBC) { var c = ''; try { c = String(m.customProgramCacheKey()); } catch (e) { return ''; } if (!c || !SURES.test(c)) return ''; s += '~' + c; }
    for (k in m) {
      if (SANS[k] || lib && TEINTES[k] || !Object.prototype.hasOwnProperty.call(m, k)) continue; v = m[k];
      if (v === null || v === undefined) continue;
      if (typeof v === 'function') return '';
      if (typeof v === 'object') {
        if (v.isTexture) s += ';' + k + '=t' + v.uuid; else if (v.isColor) s += ';' + k + '=' + v.r + ',' + v.g + ',' + v.b; else if (v.isVector2) s += ';' + k + '=' + v.x + ',' + v.y;
        else if (k === 'defines' || k === 'extensions') s += ';' + k + JSON.stringify(v); else if (Array.isArray(v) && !v.length) continue; else return '';
      } else s += ';' + k + '=' + v;
    }
    return s;
  }
  /* un tableau de sommets, tel que la carte graphique le lirait : nombres simples, sans entrelacement ni compression */
  function tab(a) {
    var n = a.count, s = a.itemSize, i, j, r, src, pas = s, dec = 0, k = 1;
    if (!a.isInterleavedBufferAttribute && !a.normalized && a.array instanceof Float32Array) return a.array;
    if (a.isInterleavedBufferAttribute) { src = a.data.array; pas = a.data.stride; dec = a.offset; } else src = a.array;
    if (a.normalized) k = src instanceof Uint8Array ? 1 / 255 : src instanceof Int8Array ? 1 / 127 : src instanceof Uint16Array ? 1 / 65535 : src instanceof Int16Array ? 1 / 32767 : 1;
    r = new Float32Array(n * s); for (i = 0; i < n; i++) for (j = 0; j < s; j++) r[i * s + j] = Math.max(-1, src[i * pas + dec + j] * k); return k === 1 ? brut(r, src, n, s, pas, dec) : r;
  }
  function brut(r, src, n, s, pas, dec) { for (var i = 0; i < n; i++) for (var j = 0; j < s; j++) r[i * s + j] = src[i * pas + dec + j]; return r; }
  function lisible(a, s) { return !a || a.itemSize === s && !a.isInstancedBufferAttribute && !(a.data && a.data.isInstancedInterleavedBuffer); }
  function signe(o) {
    var m = o.material, g = o.geometry, A = g.attributes, d = g.drawRange;
    if (!m.isMeshStandardMaterial && !m.isMeshBasicMaterial && !m.isMeshLambertMaterial || m.isMeshPhysicalMaterial) return '';
    if (m.transparent || m.wireframe || m.skinning || m.vertexTangents && A.tangent || m.clippingPlanes || m.displacementMap || m.bumpMap || o.layers.mask !== 1 && o.layers.mask !== BIT) return '';
    if (o.onBeforeRender !== OBR || o.customDepthMaterial || o.customDistanceMaterial || g.isInstancedBufferGeometry || (g.morphAttributes && g.morphAttributes.position)) return '';
    if (!A.position || !lisible(A.position, 3) || !lisible(A.normal, 3) || !lisible(A.uv, 2) || !lisible(A.uv2, 2) || A.color && !lisible(A.color, 3) && !lisible(A.color, 4)) return '';
    if (d.start !== 0 || d.count !== Infinity && d.count < (g.index ? g.index.count : A.position.count)) return '';
    if (A.position.count > MAXV) return '';
    var s = signeMat(m); if (!s) return '';
    return s + '|' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + (A.normal ? 1 : 0) + (m.vertexColors && A.color ? A.color.itemSize : 0) + '|' + o.renderOrder;
  }

  /* morceaux qui bougent (ennemis en pièces détachées) : seules les matières dont on connaît la retouche, écrite en repère de l'objet, sont admises */
  var MOB = /^(\|ennlis(\|foeFinish1)?)?(\|aaarim[\d.]*)?$/;
  function signeMob(o) {
    var m = o.material, g = o.geometry, A = g.attributes, d = g.drawRange, s, c = '', e;
    if (!SUP || !m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.transparent || m.wireframe || m.skinning || m.vertexTangents && A.tangent || m.clippingPlanes || m.displacementMap || m.bumpMap || m.aoMap || m.lightMap) return '';
    if (m.onBeforeCompile !== OBC) { try { c = String(m.customProgramCacheKey()); } catch (x) { return ''; } if (!c || !MOB.test(c)) return ''; }
    if (o.layers.mask !== 1 && o.layers.mask !== BIT || o.onBeforeRender !== OBR || o.customDepthMaterial || g.isInstancedBufferGeometry || g.morphAttributes && g.morphAttributes.position || !A.position || !A.normal || !lisible(A.position, 3) || !lisible(A.normal, 3) || !lisible(A.uv, 2) || A.color && m.vertexColors && !lisible(A.color, 3) || A.enemyEdge && !lisible(A.enemyEdge, 1)) return '';
    if (d.start !== 0 || d.count !== Infinity && d.count < (g.index ? g.index.count : A.position.count) || A.position.count > 9000) return '';
    e = o.matrixWorld.elements;   // un objet cisaillé (étirement en biais) aurait des ombres propres un peu fausses : on le laisse seul
    if (biais(e)) return '';
    s = signeMat(m, c.replace(/.+/, 'mob')); if (!s) return ''; return 'M' + c + s + '|' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + (m.vertexColors && A.color ? 1 : 0) + '|' + o.renderOrder;
  }
  function biais(e) {
    var a = Math.hypot(e[0], e[1], e[2]), b = Math.hypot(e[4], e[5], e[6]), c = Math.hypot(e[8], e[9], e[10]), k = .02;
    return Math.abs(e[0] * e[4] + e[1] * e[5] + e[2] * e[6]) > k * a * b || Math.abs(e[0] * e[8] + e[1] * e[9] + e[2] * e[10]) > k * a * c || Math.abs(e[4] * e[8] + e[5] * e[9] + e[6] * e[10]) > k * b * c;
  }

  /* ------------------------------------------------------------------ fabriquer un paquet, un peu à chaque image */
  var M3 = new T.Matrix3();
  function commence(L) {
    var nv = 0, ni = 0, uv = false, uv2 = false, co = 0, ms = [], sup = false;
    L.forEach(function (r) { if (ms.indexOf(r.mat) < 0) ms.push(r.mat); });
    if (L.mob) sup = true; else if (SUP && ms[0].isMeshStandardMaterial) sup = ms.some(function (m) { return !jumelles(m, ms[0]); });
    L.forEach(function (r) { var g = r.geo, A = g.attributes; nv += A.position.count; ni += g.index ? g.index.count : A.position.count; if (A.uv) uv = true; if (A.uv2 && (r.mat.aoMap || r.mat.lightMap)) uv2 = true; if (r.mat.vertexColors && A.color) co = A.color.itemSize; });
    var n = !!L[0].geo.attributes.normal;
    var ed = L.mob && L.some(function (r) { return r.geo.attributes.enemyEdge; });
    return { L: L, mob: !!L.mob, ed: ed ? new Float32Array(nv) : null, M: ms, q: sup ? new Float32Array(nv) : null, i: 0, v: 0, k: 0, p: new Float32Array(nv * 3), n: n ? new Float32Array(nv * 3) : null, uv: uv ? new Float32Array(nv * 2) : null, uv2: uv2 ? new Float32Array(nv * 2) : null, c: co ? new Float32Array(nv * co) : null, co: co, ix: nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni) };
  }
  function ajoute(F, r) {
    var g = r.geo, A = g.attributes, e = r.mw, p = tab(A.position), n = A.normal && tab(A.normal), N = A.position.count, i, j, x, y, z, q, b = F.v * 3, l;
    if (F.mob) { F.p.set(p.subarray(0, N * 3), b); F.n.set(n.subarray(0, N * 3), b); if (F.ed && A.enemyEdge) F.ed.set(tab(A.enemyEdge).subarray(0, N), F.v); }
    else for (i = 0; i < N; i++) { j = i * 3; x = p[j]; y = p[j + 1]; z = p[j + 2]; F.p[b + j] = e[0] * x + e[4] * y + e[8] * z + e[12]; F.p[b + j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; F.p[b + j + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
    if (F.n && n && !F.mob) {
      q = M3.getNormalMatrix(r.o.matrixWorld).elements;
      for (i = 0; i < N; i++) { j = i * 3; x = n[j]; y = n[j + 1]; z = n[j + 2]; var X = q[0] * x + q[3] * y + q[6] * z, Y = q[1] * x + q[4] * y + q[7] * z, Z = q[2] * x + q[5] * y + q[8] * z; l = Math.sqrt(X * X + Y * Y + Z * Z) || 1; F.n[b + j] = X / l; F.n[b + j + 1] = Y / l; F.n[b + j + 2] = Z / l; }
    }
    if (F.uv && A.uv) F.uv.set(tab(A.uv).subarray(0, N * 2), F.v * 2);
    if (F.uv2 && A.uv2) F.uv2.set(tab(A.uv2).subarray(0, N * 2), F.v * 2);
    if (F.c && A.color) F.c.set(tab(A.color).subarray(0, N * F.co), F.v * F.co);
    var I = g.index ? g.index.array : null, C = g.index ? g.index.count : N, k = F.k, v = F.v, inv = miroir(r.o);   // objet retourné comme dans un miroir : les faces changent de sens
    for (i = 0; i < C; i++) F.ix[k + i] = v + (I ? I[i] : i);
    if (inv) for (i = 0; i + 2 < C; i += 3) { x = F.ix[k + i + 1]; F.ix[k + i + 1] = F.ix[k + i + 2]; F.ix[k + i + 2] = x; }
    if (F.q) F.q.fill(F.mob ? F.i : F.M.indexOf(r.mat), F.v, F.v + N);
    F.v += N; F.k += C;
  }
  function pose(F) {
    var g = new T.BufferGeometry(), r = F.L[0], cull = true;
    g.setIndex(new T.BufferAttribute(F.ix, 1)); g.setAttribute('position', new T.BufferAttribute(F.p, 3)); if (F.n) g.setAttribute('normal', new T.BufferAttribute(F.n, 3));
    if (F.uv) g.setAttribute('uv', new T.BufferAttribute(F.uv, 2)); if (F.uv2) g.setAttribute('uv2', new T.BufferAttribute(F.uv2, 2)); if (F.c) g.setAttribute('color', new T.BufferAttribute(F.c, F.co));
    if (F.q) g.setAttribute('aPq', new T.BufferAttribute(F.q, 1));
    if (F.ed) g.setAttribute('enemyEdge', new T.BufferAttribute(F.ed, 1));
    if (F.mob) g.boundingSphere = new T.Sphere(new T.Vector3(), 1e6); else g.computeBoundingSphere();
    var lot = { mob: F.mob, m: null, L: F.L, sig: r.sig, M: F.M, V: F.M.map(function (m) { return m.version; }), H: F.M.map(photo), cs: r.cs, U: null, pret: 0, prog: null, on: false }, m = lot.m = new T.Mesh(g, F.mob ? articulee(lot) : F.q ? teintee(lot) : r.mat);
    m.name = 'paquet'; m.castShadow = false; m.receiveShadow = r.rs; m.renderOrder = r.ro; m.matrixAutoUpdate = false; m.raycast = rien; m.userData.lot = F.q ? lot : null;
    F.L.forEach(function (q) { if (!q.o.frustumCulled) cull = false; q.lot = lot; }); if (F.mob) cull = false; m.frustumCulled = cull; G.add(m); LOTS.push(lot);
    if (F.mob) { lot.S = F.L.map(function (q) { return miroir(q.o); }); lot.n = F.L.length; }
    if (F.q) { m.frustumCulled = false; lot.cull = cull; if (!F.mob) teinte(lot); } else prend(lot);
  }
  /* le paquet remplace ses objets à l'écran et dans l'ombre */
  function prend(lot) {
    var r = lot.L.filter(Boolean)[0]; lot.on = true; lot.L.forEach(function (q) { if (!q) return; q.o.layers.mask = BIT; q.fixe = false; }); if (lot.U) lot.m.frustumCulled = lot.cull;
    lot.m.castShadow = r.cs; FIXES = FIXES.filter(function (q) { return q.fixe; }); if (r.cs && !lot.mob) OMB.ok = false;
  }
  function rend(lot) { lot.on = false; lot.pret = 0; lot.L.forEach(function (q) { if (!q) return; if (q.o.layers.mask === BIT) q.o.layers.mask = 1; q.no = 0; }); lot.m.frustumCulled = false; if (lot.m.castShadow) { lot.m.castShadow = false; if (!lot.mob) OMB.ok = false; } }

  /* ------------------------------------------------------------------ couleurs différentes dans un même paquet */
  /* Chaque sommet porte le numéro de sa matière ; couleur, rugosité, métal, lueur, reflets et relief sont lus dans un petit tableau rempli à chaque
     image à partir des matières d'origine : un flambeau qui vacille ou un décor qui s'assombrit restent exacts.
     Le programme de rendu est nouveau : il est fabriqué en arrière-plan (KHR_parallel_shader_compile), les objets d'origine restant à l'écran jusque-là. */
  var NM = 40, ATT = { attente: 1 }, arme = false, GP = null, DEF = '#define diffuse vPa.rgb\n#define roughness vPa.a\n#define metalness vPb.a\n#define emissive vPb.rgb\n#define normalScale vPc.xy\nvoid main() {';
  function teintee(lot) {
    var b = lot.M[0], u = b.userData, m, cle = b.onBeforeCompile !== OBC ? String(b.customProgramCacheKey()) : '', obc = b.onBeforeCompile;
    b.userData = {}; try { m = b.clone(); } finally { b.userData = u; }
    lot.U = { value: new Float32Array(NM * 12) };
    m.onBeforeCompile = function (s, r) {
      if (cle) obc.call(this, s, r); s.uniforms.uPq = lot.U;
      s.vertexShader = 'attribute float aPq;uniform vec4 uPq[' + NM * 3 + '];varying vec4 vPa,vPb,vPc;\n' + s.vertexShader.replace('void main() {', 'void main() {\nint iPq=int(aPq+.5)*3;vPa=uPq[iPq];vPb=uPq[iPq+1];vPc=uPq[iPq+2];');
      s.fragmentShader = 'varying vec4 vPa,vPb,vPc;\n' + s.fragmentShader.replace('#include <envmap_common_pars_fragment>', '#include <envmap_common_pars_fragment>\n#define envMapIntensity vPc.z').replace('void main() {', DEF);
    };
    m.customProgramCacheKey = function () { return cle + '|pq1'; }; return m;
  }
  function teinte(lot) {
    var a = lot.U.value, i, k, m, c, e, n, x;
    for (i = 0; i < lot.M.length; i++) {
      m = lot.M[i]; c = m.color; e = m.emissive; n = m.normalScale; x = m.emissiveIntensity; k = i * 12;
      a[k] = c.r; a[k + 1] = c.g; a[k + 2] = c.b; a[k + 3] = m.roughness; a[k + 4] = e.r * x; a[k + 5] = e.g * x; a[k + 6] = e.b * x; a[k + 7] = m.metalness;
      x = m.side === T.BackSide ? -1 : 1; a[k + 8] = n.x * x; a[k + 9] = n.y * x; a[k + 10] = m.envMapIntensity;
    }
  }
  /* Morceaux mobiles : le sommet reste dans le repère de son morceau, le tableau donne en plus sa place du moment (3 lignes) et les réglages propres aux
     ennemis (creatures_boss_3d.js : uFoeSurface, uEnnK). 7 lignes par morceau ; NO morceaux au plus. */
  var NO = 22, TETE = '', PLACE_N = '#include <beginnormal_vertex>\n{vec3 _a=uPq[iPq+4].xyz,_b=uPq[iPq+5].xyz,_c=uPq[iPq+6].xyz;objectNormal/=max(vec3(1e-12),_a*_a+_b*_b+_c*_c);objectNormal=vec3(dot(_a,objectNormal),dot(_b,objectNormal),dot(_c,objectNormal));}',
    PLACE_P = '#include <begin_vertex>\n{vec4 _p=vec4(transformed,1.);transformed=vec3(dot(uPq[iPq+4],_p),dot(uPq[iPq+5],_p),dot(uPq[iPq+6],_p));}';
  function reglages(m) { var s = { uniforms: {}, vertexShader: '', fragmentShader: '' }; if (m.onBeforeCompile !== OBC) try { m.onBeforeCompile(s, R); } catch (e) { } return s.uniforms; }
  function articulee(lot) {
    var b = lot.M[0], u = b.userData, m, cle = b.onBeforeCompile !== OBC ? String(b.customProgramCacheKey()) : '', obc = b.onBeforeCompile;
    b.userData = {}; try { m = b.clone(); } finally { b.userData = u; } if (b.extensions) m.extensions = b.extensions;
    lot.U = { value: new Float32Array(NO * 28) }; lot.X = lot.L.map(function (r) { return reglages(r.mat); }); TETE = 'attribute float aPq;uniform vec4 uPq[' + NO * 7 + '];\n';
    m.onBeforeCompile = function (s, r) {
      if (cle) obc.call(this, s, r); s.uniforms.uPq = lot.U;
      s.vertexShader = TETE + 'varying vec4 vPa,vPb,vPc,vPd;\n' + s.vertexShader.replace('void main() {', 'void main() {\nint iPq=int(aPq+.5)*7;vPa=uPq[iPq];vPb=uPq[iPq+1];vPc=uPq[iPq+2];vPd=uPq[iPq+3];').replace('#include <beginnormal_vertex>', PLACE_N).replace('#include <begin_vertex>', PLACE_P);
      s.fragmentShader = 'varying vec4 vPa,vPb,vPc,vPd;\n' + s.fragmentShader.replace('#include <envmap_common_pars_fragment>', '#include <envmap_common_pars_fragment>\n#define envMapIntensity vPc.z').replace('uniform vec4 uFoeSurface;', '').replace('uniform float uEnnK;', '').replace('void main() {', '#define uFoeSurface vPd\n#define uEnnK vPc.w\n' + DEF);
    };
    m.customProgramCacheKey = function () { return cle + '|pq2'; };
    var d = lot.m2 = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); d.side = b.side; d.shadowSide = b.shadowSide;
    d.onBeforeCompile = function (s) { s.uniforms.uPq = lot.U; s.vertexShader = TETE + s.vertexShader.replace('void main() {', 'void main() {\nint iPq=int(aPq+.5)*7;').replace('#include <begin_vertex>', PLACE_P); };
    d.customProgramCacheKey = function () { return 'pqombre'; }; return m;
  }
  /* un morceau s'en va (ennemi vaincu, matière qui devient transparente) : il redevient un objet ordinaire, le paquet continue sans lui */
  function quitte(lot, i) { var r = lot.L[i]; lot.L[i] = null; lot.n--; if (r.o.layers.mask === BIT) r.o.layers.mask = 1; r.lot = null; r.n = -1; r.no = 0; r.chg++; }
  function anime(lot) {
    var a = lot.U.value, i, j, k, r, m, c, e, n, x, X, w, v;
    for (i = 0; i < lot.L.length; i++) {
      r = lot.L[i]; k = i * 28; v = r && visible(r.o); if (r && (r.o.material !== r.mat || r.o.geometry !== r.geo || r.o.castShadow !== r.cs || r.o.receiveShadow !== r.rs || r.mat.version !== r.ph[0] || !charpente(r.mat, r.ph) || !v && !dansScene(r.o) || miroir(r.o) !== lot.S[i])) { if (P.pourquoi) P.pourquoi(r, 'mobile'); quitte(lot, i); r = null; }
      if (!r || !v) { for (j = 16; j < 28; j++) a[k + j] = 0; continue; }
      m = r.mat; c = m.color; e = m.emissive; n = m.normalScale; x = m.emissiveIntensity; X = lot.X[i]; w = r.o.matrixWorld.elements;
      a[k] = c.r; a[k + 1] = c.g; a[k + 2] = c.b; a[k + 3] = m.roughness; a[k + 4] = e.r * x; a[k + 5] = e.g * x; a[k + 6] = e.b * x; a[k + 7] = m.metalness;
      x = m.side === T.BackSide ? -1 : 1; a[k + 8] = n.x * x; a[k + 9] = n.y * x; a[k + 10] = m.envMapIntensity; a[k + 11] = X.uEnnK ? X.uEnnK.value : 0;
      if (X.uFoeSurface) { x = X.uFoeSurface.value; a[k + 12] = x.x; a[k + 13] = x.y; a[k + 14] = x.z; a[k + 15] = x.w; }
      for (j = 0; j < 3; j++) { a[k + 16 + j * 4] = w[j]; a[k + 17 + j * 4] = w[4 + j]; a[k + 18 + j * 4] = w[8 + j]; a[k + 19 + j * 4] = w[12 + j]; }
    }
    return lot.n > 1;
  }
  function dansScene(o) { while (o.parent) o = o.parent; return o === T3.scene; }
  /* tout le reste de la matière doit être resté tel quel */
  function charpente(m, a) {   // les mêmes noms, dans l'ordre de NB puis TX, moins ceux de TEINTES : écrit en clair, car c'est lu pour chaque matière à chaque image
    return m.version === a[0] && m.opacity === a[1] && m.alphaTest === a[6] && m.side === a[7] && m.transparent === a[8] && m.visible === a[9] && m.blending === a[10] && m.depthWrite === a[11] && m.depthTest === a[12] && m.flatShading === a[13] && m.aoMapIntensity === a[14] && m.polygonOffsetFactor === a[15]
      && m.map === a[16] && m.normalMap === a[17] && m.roughnessMap === a[18] && m.metalnessMap === a[19] && m.emissiveMap === a[20] && m.aoMap === a[21] && m.alphaMap === a[22] && m.envMap === a[23] && m.lightMap === a[24];
  }
  function branche() {
    var ext = gl.getExtension('KHR_parallel_shader_compile'); if (!ext || !R.capabilities.isWebGL2 || !R.properties || !R.info.programs || R.capabilities.maxVertexUniforms < 250) return;
    GP = gl.getProgramParameter; SUP = 1; if (R.capabilities.maxVertexUniforms >= 512) NO = 48;
    gl.getProgramParameter = function (p, q) { if (arme && q !== 37297 && !GP.call(gl, p, 37297)) { arme = p; throw ATT; } return GP.call(gl, p, q); };
    var f = R.renderBufferDirect;
    R.renderBufferDirect = function (cam, scene, g, m, o, gr) {
      if (!g.pqVu) g.pqVu = 1;
      var lot = o.userData.lot; if (!lot || m !== o.material && m !== o.customDepthMaterial) { if (!m.transparent || scene !== T3.scene || !LEVE) f.apply(R, arguments); else if (!douce(f, arguments, m)) return; if (o.userData.halo) o.userData.halo.pret = 1; return; }
      if (m !== o.material) return ombre(lot, f, arguments, m);
      if (!lot.on && (lot.pret || o.castShadow)) return;                                    // prêt : les objets d'origine laissent la place à l'image suivante
      if (lot.prog && !GP.call(gl, lot.prog, 37297)) return lot.on ? remplace(lot, cam, scene, f) : undefined;
      if (lot.prog) { var p = lot.prog; lot.prog = null; if (!GP.call(gl, p, 35714)) { SUP = 0; P.err++; console.warn('paquets : programme refusé', gl.getProgramInfoLog(p)); return lot.on ? remplace(lot, cam, scene, f) : undefined; } }
      var ck = R.debug.checkShaderErrors; arme = true; R.debug.checkShaderErrors = false;
      try { f.apply(R, arguments); if (!lot.on) { if (lot.m2) o.customDepthMaterial = lot.m2; if (lot.m2 && lot.cs && T3.dl.castShadow) o.castShadow = true; else lot.pret = 1; } }
      catch (e) { if (e !== ATT) throw e; lot.prog = arme; R.properties.get(m).__version = -1; P.prog = (P.prog | 0) + 1; if (lot.on) remplace(lot, cam, scene, f); }
      finally { arme = false; R.debug.checkShaderErrors = ck; }
    };
  }
  /* 4. EFFETS. Une lueur, une flamme, un éclair (matière transparente) dont le programme n'a jamais servi figeait l'image, le temps de le fabriquer,
     en plein coup. Ici il se fabrique à côté et l'effet entre en scène dès qu'il est prêt (d'ordinaire 2 à 6 images plus tard, 1,5 s au plus). */
  var LEVE = 0, DOUX = 1500, ATTENTE = 2200;
  function leve() { if (!LEVE && !document.getElementById('ad-boot')) LEVE = performance.now() || 1; }
  function douce(f, a, m) {
    var rt = R.getRenderTarget(); if (rt && !rt.isWebGLMultisampleRenderTarget) { f.apply(R, a); return 1; }
    var q = R.properties.get(m), n;
    if (q.pqA) { if (!GP.call(gl, q.pqA, 37297) && performance.now() - q.pqT < DOUX) { P.sautes = (P.sautes | 0) + 1; return 0; } q.pqF = performance.now() - q.pqT >= DOUX; if (!q.pqF && !GP.call(gl, q.pqA, 35714)) console.error('THREE.WebGLProgram: shader error (effet) :', gl.getProgramInfoLog(q.pqA)); q.pqA = null; }
    if (q.pqF) { q.pqF = false; f.apply(R, a); return 1; }
    var ck = R.debug.checkShaderErrors; arme = true; R.debug.checkShaderErrors = false;
    try { f.apply(R, a); return 1; } catch (e) { if (e !== ATT) throw e; n = R.properties.get(m); n.pqA = arme; n.pqT = performance.now(); n.__version = -1; P.doux = (P.doux | 0) + 1; return 0; } finally { arme = false; R.debug.checkShaderErrors = ck; }
  }
  /* l'ombre d'un paquet mobile a son propre petit programme : préparé de la même façon, une fois celui des couleurs prêt */
  function ombre(lot, f, a, m) {
    if (lot.prog2) { var p = lot.prog2; if (!GP.call(gl, p, 37297)) return; lot.prog2 = null; if (!GP.call(gl, p, 35714)) { SUP = 0; P.err++; console.warn('paquets : ombre refusée', gl.getProgramInfoLog(p)); return; } }
    var ck = R.debug.checkShaderErrors; arme = true; R.debug.checkShaderErrors = false;
    try { f.apply(R, a); if (!lot.on) lot.pret = 1; } catch (e) { if (e !== ATT) throw e; lot.prog2 = arme; R.properties.get(m).__version = -1; P.prog = (P.prog | 0) + 1; } finally { arme = false; R.debug.checkShaderErrors = ck; }
  }
  /* le nombre de lumières a changé en plein jeu : le temps de refaire le programme, les objets d'origine sont dessinés à la place du paquet */
  function remplace(lot, cam, scene, f) {
    arme = false; lot.rend = 1;
    lot.L.forEach(function (r) { if (!r || !r.geo.pqVu || !visible(r.o)) return; r.o.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, r.o.matrixWorld); r.o.normalMatrix.getNormalMatrix(r.o.modelViewMatrix); f.call(R, cam, scene, r.geo, r.mat, r.o, null); });
  }
  function defait(lot) {
    var i = LOTS.indexOf(lot); if (i >= 0) LOTS.splice(i, 1);
    lot.L.forEach(function (r) { if (!r) return; if (r.o.layers.mask === BIT) r.o.layers.mask = 1; if (r.lot === lot) r.lot = null; r.n = -1; r.no = 0; });
    G.remove(lot.m); lot.m.geometry.dispose(); if (lot.U) lot.m.material.dispose(); if (lot.m.customDepthMaterial) lot.m.customDepthMaterial.dispose(); if (lot.m.castShadow && !lot.mob) OMB.ok = false;
  }

  /* ------------------------------------------------------------------ les lueurs : un dessin par sorte */
  var VS = 'attribute vec3 aC;attribute vec2 aS;attribute vec4 aK;varying vec2 vH;varying vec4 vK;\n#include <fog_pars_vertex>\nvoid main(){vH=uv;vK=aK;vec4 mvPosition=viewMatrix*vec4(aC,1.);mvPosition.xy+=position.xy*aS;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    FS = 'uniform sampler2D tH;varying vec2 vH;varying vec4 vK;\n#include <common>\n#include <fog_pars_fragment>\nvoid main(){vec4 x=texture2D(tH,vH);\n#ifdef SRGB\nx=sRGBToLinear(x);\n#endif\ngl_FragColor=vK*x;\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n#include <fog_fragment>\n}';
  function signeHalo(o) {
    var m = o.material, x = m.map, c = o.center;
    if (!x || !m.transparent || m.rotation !== 0 || m.sizeAttenuation === false || m.alphaTest || m.alphaMap || m.onBeforeCompile !== OBC || o.onBeforeRender !== OBR || c.x !== .5 || c.y !== .5 || m.blending === T.CustomBlending || m.premultipliedAlpha) return '';
    if (x.encoding !== T.LinearEncoding && x.encoding !== T.sRGBEncoding || x.offset.x || x.offset.y || x.repeat.x !== 1 || x.repeat.y !== 1 || x.rotation || x.flipY !== true && x.isDataTexture) return '';
    /* par case de 16 m : le jeu trie les objets transparents d'après leur centre, une lueur doit garder son tour devant ou derrière l'eau */
    var e = o.matrixWorld.elements; return Math.round(e[12] / 16) + ',' + Math.round(e[14] / 16) + '|' + x.uuid + '|' + m.blending + (m.depthTest ? 1 : 0) + (m.depthWrite ? 1 : 0) + (m.fog === false ? 0 : 1) + (m.toneMapped === false ? 0 : 1) + '|' + o.renderOrder;
  }
  function halo(sig, L) {
    var n = L.length, q = L[0].material, g = new T.BufferGeometry(), p = new Float32Array(n * 12), uv = new Float32Array(n * 8), ix = new Uint16Array(n * 6), i, j, C = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]];
    for (i = 0; i < n; i++) { for (j = 0; j < 4; j++) { p[(i * 4 + j) * 3] = C[j][0]; p[(i * 4 + j) * 3 + 1] = C[j][1]; uv[(i * 4 + j) * 2] = C[j][0] + .5; uv[(i * 4 + j) * 2 + 1] = C[j][1] + .5; } j = i * 4; ix.set([j, j + 1, j + 2, j, j + 2, j + 3], i * 6); }
    g.setIndex(new T.BufferAttribute(ix, 1)); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    [['aC', 3], ['aS', 2], ['aK', 4]].forEach(function (a) { var b = new T.BufferAttribute(new Float32Array(n * 4 * a[1]), a[1]); b.setUsage(T.DynamicDrawUsage); g.setAttribute(a[0], b); });
    var m = new T.ShaderMaterial({ uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { tH: { value: null } }]), vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: q.depthTest, depthWrite: q.depthWrite, blending: q.blending, fog: q.fog !== false, toneMapped: q.toneMapped !== false, defines: q.map.encoding === T.sRGBEncoding ? { SRGB: 1 } : {} });
    m.uniforms.tH.value = q.map;
    var o = new T.Mesh(g, m), h = { m: o, L: L, sig: sig, map: q.map, bl: q.blending }; o.name = 'halos'; o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = L[0].renderOrder; o.raycast = rien; G.add(o); HALOS.push(h);
    o.userData.halo = h; h.on = 0; h.pret = SUP ? 0 : 1; L.forEach(function (s) { s.__pqH = h; }); if (!relit(h)) eteint(h);
  }
  function eteint(h) { var i = HALOS.indexOf(h); if (i >= 0) HALOS.splice(i, 1); h.L.forEach(function (s) { if (s.layers.mask === BIT) s.layers.mask = 1; if (s.__pqH === h) s.__pqH = null; }); G.remove(h.m); h.m.geometry.dispose(); h.m.material.dispose(); }
  function relit(h) {
    var A = h.m.geometry.attributes, c = A.aC.array, s = A.aS.array, k = A.aK.array, L = h.L, n = L.length, i, j, o, m, e, a, b, x = 0, y = 0, z = 0, q, u = false, v = false, w = false;
    if (h.pret && !h.on) { h.on = 1; for (i = 0; i < n; i++) L[i].layers.mask = BIT; }   // avant : taille nulle, les lueurs d'origine restent à l'écran
    for (i = 0; i < n; i++) {
      o = L[i]; m = o.material; if (!m || m.map !== h.map || m.blending !== h.bl || m.rotation !== 0 || o.renderOrder !== h.m.renderOrder || o.layers.mask !== (h.on ? BIT : 1)) return false;
      e = o.matrixWorld.elements; a = b = 0;
      if (m.visible && m.opacity > 0 && visible(o)) { a = Math.sqrt(e[0] * e[0] + e[1] * e[1] + e[2] * e[2]); b = Math.sqrt(e[4] * e[4] + e[5] * e[5] + e[6] * e[6]); } else { j = o; while (j.parent) j = j.parent; if (j !== T3.scene) return false; }   // caché : taille nulle ; retiré de la scène : on défait
      if (!h.on) a = b = 0; x += e[12]; y += e[13]; z += e[14];
      /* seul ce qui a changé est réécrit, et seuls les tableaux touchés repartent vers la carte graphique */
      q = i * 12; if (c[q] !== F32(e[12]) || c[q + 1] !== F32(e[13]) || c[q + 2] !== F32(e[14])) { u = true; for (j = 0; j < 12; j += 3) { c[q + j] = e[12]; c[q + j + 1] = e[13]; c[q + j + 2] = e[14]; } }
      q = i * 8; if (s[q] !== F32(a) || s[q + 1] !== F32(b)) { v = true; for (j = 0; j < 8; j += 2) { s[q + j] = a; s[q + j + 1] = b; } }
      q = i * 16; e = m.color; if (k[q] !== F32(e.r) || k[q + 1] !== F32(e.g) || k[q + 2] !== F32(e.b) || k[q + 3] !== F32(m.opacity)) { w = true; for (j = 0; j < 16; j += 4) { k[q + j] = e.r; k[q + j + 1] = e.g; k[q + j + 2] = e.b; k[q + j + 3] = m.opacity; } }
    }
    if (u) A.aC.needsUpdate = true; if (v) A.aS.needsUpdate = true; if (w) A.aK.needsUpdate = true; e = h.m.matrixWorld.elements; e[12] = x / n; e[13] = y / n; e[14] = z / n; return true;   // la place moyenne ne sert qu'à l'ordre des objets transparents
  }

  /* Ce qui est posé à plat au sol (chemins, ombres douces, eau, cercles) est dessiné avant les autres objets transparents. Le jeu les triait d'après leur
     centre : une lueur plus lointaine que le milieu d'une grande plaque de sol passait dessous et s'éteignait, puis revenait quand la caméra tournait. */
  function plat(o) {
    if (o.__pqT > P.im) return o.__pqP; o.__pqT = P.im + 60 + (o.id & 31); o.__pqP = 0;
    var g = o.geometry, m = o.material, b, x, y, z, k, e; if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !g || !g.attributes || !g.attributes.position || !m || m.blending !== T.NormalBlending) return 0;
    k = g.__pqA; if (k === undefined) { if (!g.boundingBox) g.computeBoundingBox(); b = g.boundingBox; x = b.max.x - b.min.x; y = b.max.y - b.min.y; z = b.max.z - b.min.z; e = Math.max(x, y, z) * .02; k = g.__pqA = y < e ? 1 : z < e ? 2 : x < e ? 0 : -1; }
    e = o.matrixWorld.elements; if (k < 0 || e[13] > .6) return 0; k *= 4; return o.__pqP = Math.abs(e[k + 1]) > .985 * Math.sqrt(e[k] * e[k] + e[k + 1] * e[k + 1] + e[k + 2] * e[k + 2]) ? 1 : 0;
  }
  function tri(a, b) { return a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (P.on ? plat(b.object) - plat(a.object) : 0) || b.z - a.z || a.id - b.id; }

  /* ------------------------------------------------------------------ inventaire de la scène */
  function inventaire() {
    var pile = [T3.scene], o, i, c, r, H = {}, S = {}, fx = 0;
    while (pile.length) {
      o = pile.pop(); if (!o.visible || o === G || o === T3.units || o === T3.fx || o.isLight || o.userData.sansPaquet) continue;
      c = o.children; for (i = 0; i < c.length; i++) pile.push(c[i]);
      if (o.isSprite) { if (!o.__pqH) { if (o.layers.mask === BIT) o.layers.mask = 1; i = o.layers.mask === 1 ? signeHalo(o) : ''; if (i) (S[i] = S[i] || []).push(o); } continue; }
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || !o.material || Array.isArray(o.material)) continue;
      r = fiche(o); if (r.lot) continue;
      if (o.layers.mask === BIT) o.layers.mask = 1;
      if (r.n < 0) { retient(r); r.n = r.no = 0; continue; }
      i = CALME * (1 + 2 * Math.min(6, r.chg));
      if (!pareil(r)) {
        if (!place(r)) { if (r.no >= CALME) r.chg++; if (r.fixe) { r.fixe = false; fx = 1; } r.no = 0; } else r.no++;
        retient(r); r.n = 0;
      } else { r.n++; r.no++; }
      if (r.cs && !r.fixe && r.no >= i && !o.isInstancedMesh && !o.isSkinnedMesh && !o.customDepthMaterial && !(o.geometry.morphAttributes && o.geometry.morphAttributes.position) && o.onBeforeRender === OBR) { r.fixe = true; FIXES.push(r); OMB.ok = false; }
      if (r.n < i) continue;
      if (o.isInstancedMesh || o.isSkinnedMesh) continue;
      if (r.sig === null) r.sig = signe(o);
      if (r.sig) (H[r.sig] = H[r.sig] || []).push(r);
    }
    if (fx) { FIXES = FIXES.filter(function (q) { return q.fixe; }); OMB.ok = false; }
    /* une nouvelle lueur de la même sorte : la sorte entière est refaite avec elle */
    for (i in S) { var h = HALOS.filter(function (q) { return q.sig === i; })[0], L = S[i]; if (h) { L = h.L.concat(L); eteint(h); } if (L.length > 1) halo(i, L.slice(0, 4000)); }
    if (!FILE) {
      var best = null; for (i in H) if (H[i].length > 1 && (!best || H[i].length > best.length)) best = H[i];
      if (best) { best.sort(function (a, b) { return a.mat.id - b.mat.id; }); var nv = 0, Q = []; var nm = 0, dm = null; for (i = 0; i < best.length; i++) { nv += best[i].geo.attributes.position.count; if (best[i].mat !== dm) { dm = best[i].mat; nm++; } if (nv > MAXV || nm > NM) break; Q.push(best[i]); } if (Q.length > 1) FILE = commence(Q); }
    }
  }
  /* les morceaux d'ennemis : immobiles ou non, il suffit que leur forme et leur matière ne changent pas */
  function inventaireMob() {
    var pile = [T3.units], H = {}, o, i, c, r, best = null;
    while (pile.length) {
      o = pile.pop(); if (!o.visible || o.userData.sansPaquet) continue; c = o.children; for (i = 0; i < c.length; i++) pile.push(c[i]);
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !o.geometry || !o.material || Array.isArray(o.material) || !o.material.isMeshStandardMaterial) continue;
      r = fiche(o); if (r.lot) continue; if (o.layers.mask === BIT) o.layers.mask = 1;
      if (r.n < 0 || o.material !== r.mat || o.geometry !== r.geo || o.castShadow !== r.cs || o.receiveShadow !== r.rs || r.mat.version !== r.ph[0] || !charpente(r.mat, r.ph)) { if (!o.geometry.attributes.position) continue; if (r.n >= CALME) r.chg++; retient(r); r.n = 0; continue; }
      if (++r.n < CALME * (1 + 2 * Math.min(6, r.chg))) continue;
      if (r.sig === null) r.sig = signeMob(o); if (r.sig) (H[r.sig] = H[r.sig] || []).push(r);
    }
    for (i in H) if (H[i].length > 1 && (!best || H[i].length > best.length)) best = H[i];
    if (best) { best = best.slice(0, NO); best.mob = 1; FILE = commence(best); }
  }
  function avanceFile() {
    var F = FILE, v0 = F.v, r;
    while (F.i < F.L.length) { r = F.L[F.i]; if (r.lot || !(F.mob ? r.o.geometry === r.geo && r.o.material === r.mat && dansScene(r.o) : pareil(r)) || !visible(r.o)) { r.n = -1; FILE = null; return; } ajoute(F, r); F.i++; if (F.v - v0 > BUDGET) return; }
    for (var i = 0; i < F.L.length; i++) { r = F.L[i]; if (r.lot || !(F.mob ? r.o.geometry === r.geo && r.o.material === r.mat && dansScene(r.o) : pareil(r)) || !visible(r.o)) { r.n = -1; FILE = null; return; } }
    FILE = null; pose(F);
  }
  function verifie() {
    var i, j, L, r, q, mal;
    for (i = LOTS.length - 1; i >= 0; i--) {
      q = LOTS[i]; L = q.L; mal = false;
      if (q.mob) { if (!SUP || !anime(q)) defait(q); else if (q.rend) { q.rend = 0; rend(q); } else if (q.pret && !q.on) prend(q); continue; }
      for (j = 0; j < L.length; j++) { r = L[j]; if (!visible(r.o) || !place(r) || r.o.receiveShadow !== r.rs || r.o.renderOrder !== r.ro) { if (P.pourquoi) P.pourquoi(r, 'paquet'); r.chg++; mal = true; } }
      for (j = 0; !mal && j < q.M.length; j++) if (q.M[j].version !== q.V[j] || (q.U ? !charpente(q.M[j], q.H[j]) : j && !jumelles(q.M[j], q.M[0]))) { if (P.pourquoi) P.pourquoi(L[0], 'jumelles'); mal = true; }
      if (mal || q.U && !SUP) defait(q); else if (q.U) { teinte(q); if (q.rend) { q.rend = 0; rend(q); } else if (q.pret && !q.on) prend(q); }
    }
    for (i = HALOS.length - 1; i >= 0; i--) if (!relit(HALOS[i])) eteint(HALOS[i]);
    for (i = FIXES.length - 1; i >= 0; i--) { r = FIXES[i]; if (!visible(r.o) || !place(r)) { if (P.pourquoi) P.pourquoi(r, 'ombre'); r.fixe = false; r.chg++; r.n = -1; FIXES.splice(i, 1); OMB.ok = false; } }
  }
  function toutDefait() { while (LOTS.length) defait(LOTS[0]); while (HALOS.length) eteint(HALOS[0]); FIXES.forEach(function (r) { r.fixe = false; r.n = -1; }); FIXES = []; FILE = null; OMB.ok = false; }
  /* le champ de bataille de la guilde range et allège déjà ses objets lui-même */
  function ailleurs() { try { return !!(window.Guerre && Guerre.actif && Guerre.actif()); } catch (e) { return false; } }
  function avant(cam) {
    if (!P.on || ailleurs()) { if (LOTS.length || HALOS.length || FIXES.length) toutDefait(); return; }
    if (!LEVE) leve(); verifie();
    if (cam !== T3.camera) return;
    /* juste après l'ouverture, les dragons de l'équipe arrivent et la fenêtre de l'Histoire prépare le combat : on n'y ajoute rien */
    if (!LEVE || performance.now() - LEVE < ATTENTE || document.getElementById('onb-hist-modal')) return;
    if (FILE) avanceFile();
    if (++P.im % PAS === 0) inventaire(); else if (SUP && P.im % PAS === 5 && !FILE && T3.units) inventaireMob();
  }

  /* ------------------------------------------------------------------ ombres : la part immobile est gardée */
  function cleOmbre(dl) {
    var c = dl.shadow.camera, a = dl.matrixWorld.elements, b = dl.target.matrixWorld.elements, L = [a[12], a[13], a[14], b[12], b[13], b[14], c.left, c.right, c.top, c.bottom, c.near, c.far, dl.shadow.mapSize.x, dl.shadow.mapSize.y], C = OMB.cle, i, ok = C.length === L.length;
    for (i = 0; ok && i < L.length; i++) if (L[i] !== C[i]) ok = false; if (!ok) OMB.cle = L; return ok;
  }
  function copieOmbre() {
    var cl = R.clear;
    R.clear = function () {
      if (!OMB.copie || R.getRenderTarget() !== T3.dl.shadow.map) return cl.apply(R, arguments);
      OMB.copie = false; var p = R.properties, s = R.state, m = T3.dl.shadow.map, a = p.get(OMB.rt).__webglFramebuffer, b = p.get(m).__webglFramebuffer, w = m.width, h = m.height;
      s.bindFramebuffer(36008, a); s.bindFramebuffer(36009, b); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, 16640, 9728); s.bindFramebuffer(36008, null); s.bindFramebuffer(36160, b);
    };
  }
  function ombres(sm) {
    var sr = sm.render;
    sm.render = function (lum, scene, cam) {
      var dl = T3.dl, sh = dl.shadow, map = sh.map, i, n, L, D, moi = this, args = arguments;
      function normal() { return sr.apply(moi, args); }
      if (!P.on || !OMB.n || !sm.enabled || !sm.autoUpdate || sm.type === T.VSMShadowMap || scene !== T3.scene || lum.length !== 1 || lum[0] !== dl || !map || !sh.autoUpdate) return normal();
      if (OMB.repos > 0) { OMB.repos--; return normal(); }
      if (!cleOmbre(dl)) OMB.ok = false;
      L = FIXES.map(function (r) { return r.o; }); for (i = 0; i < LOTS.length; i++) if (LOTS[i].m.castShadow && !LOTS[i].mob) L.push(LOTS[i].m);
      if (L.length < 3) return normal();
      if (!OMB.ok) {
        /* trop de changements d'affilée (décor qui se construit, lumière qui tourne) : dessin ordinaire pendant une seconde */
        var t = performance.now(); if (t - OMB.bain < 250) { OMB.repos = 30; OMB.bain = t; return normal(); } OMB.bain = t;
        if (!OMB.rt || OMB.rt.width !== map.width || OMB.rt.height !== map.height) { if (OMB.rt) OMB.rt.dispose(); OMB.rt = new T.WebGLRenderTarget(map.width, map.height, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, format: T.RGBAFormat }); }
        D = []; n = new Set(L); scene.traverse(function (o) { if (o.castShadow && !o.isLight && !n.has(o)) { D.push(o); o.castShadow = false; } });
        try { sh.map = OMB.rt; normal(); OMB.ok = true; P.bains = (P.bains | 0) + 1; } finally { sh.map = map; for (i = 0; i < D.length; i++) D[i].castShadow = true; }
      }
      for (i = 0; i < L.length; i++) L[i].castShadow = false;
      OMB.copie = true; try { return normal(); } finally { OMB.copie = false; for (i = 0; i < L.length; i++) L[i].castShadow = true; }
    };
  }

  /* ------------------------------------------------------------------ 5. netteté souple */
  /* Quand c'est la carte graphique qui n'arrive pas à suivre (moins de 47 images par seconde alors que le jeu a fini son travail bien avant), l'image
     est dessinée avec un peu moins de points, par crans ; si le cran n'a rien accéléré (téléphone bridé à 30 images par seconde, par exemple), on revient
     en arrière et on n'y touche plus sur cet écran (ni ailleurs après deux essais pour rien). Jamais sous un point par point d'écran sur téléphone, 0,77 sur ordinateur. Chaque écran a son réglage. */
  var NET = { on: 1, k: 1, base: 1, reel: null, e: null, K: {}, non: {}, D: [], J: [], n: 0, t: 0, av: 0, kv: 1, vain: 0, fini: 0, crans: [1, .85, .72, .6, .5], libre: null };
  function milieu(a) { return a.slice().sort(function (x, y) { return x - y; })[a.length >> 1]; }
  function nette(k) { if (Math.abs(k - NET.k) < .005) return; NET.k = k; NET.reel.call(R, NET.base * k); NET.n = -12; P.crans = (P.crans | 0) + 1; }
  function netteInit() {
    NET.base = R.getPixelRatio(); NET.reel = R.setPixelRatio;
    R.setPixelRatio = function (v) { if (v === undefined) return; if (v !== NET.base) { NET.base = v; NET.K = {}; NET.non = {}; NET.k = 1; NET.av = 0; NET.n = -12; } NET.reel.call(R, v * NET.k); };
  }
  function netteSuit() {
    var t = performance.now(), d = t - NET.t, e = document.body.dataset.sc || '', dm, jm, k, bas; NET.t = t;
    if (!NET.on || !P.on || NET.libre && !NET.libre()) { if (NET.k !== 1) nette(1); return; }
    if (e !== NET.e) { NET.e = e; NET.av = 0; NET.D.length = NET.J.length = 0; nette(NET.K[e] || 1); NET.n = -40; return; }
    if (d > 250 || document.hidden) { NET.n = -12; NET.D.length = NET.J.length = 0; return; }
    if (NET.n < 0) { NET.n++; return; }
    NET.D.push(d); NET.J.push(t - (document.timeline && document.timeline.currentTime || t)); if (NET.D.length < 50) return;
    dm = milieu(NET.D); jm = milieu(NET.J); NET.D.length = NET.J.length = 0; P.net = [Math.round(dm * 10) / 10, Math.round(jm * 10) / 10, NET.k];
    if (NET.av) { if (dm > NET.av * .93) { NET.non[e] = 1; NET.K[e] = NET.kv; nette(NET.kv); if (++NET.vain > 1) NET.fini = 1; } NET.av = 0; return; }
    if (NET.fini || NET.non[e] || dm < 21 || jm > dm * .55) return;
    bas = (NET.base > 1 ? 1 : .77) / NET.base; k = NET.crans.filter(function (x) { return x < NET.k - .005; })[0]; if (!k || NET.k <= bas + .005) return;
    NET.av = dm; NET.kv = NET.k; NET.K[e] = Math.max(k, bas); nette(NET.K[e]);
  }

  /* ------------------------------------------------------------------ branchement */
  P.im = 0;
  P.init = function (t3) {
    if (T3 || !t3 || !t3.renderer || !t3.scene) return;
    T3 = t3; R = t3.renderer; gl = R.getContext(); G = new T.Group(); G.name = 'paquets'; G.matrixAutoUpdate = false; T3.scene.add(G);
    var av = T3.scene.onBeforeRender;
    T3.scene.onBeforeRender = function (r, s, cam) {
      if (typeof av === 'function') av.apply(this, arguments);
      if (P.err > 3) return;
      try { avant(cam); } catch (e) { P.err++; try { toutDefait(); } catch (x) { } if (P.err > 3) { P.on = 0; } console.warn('paquets :', e); }
    };
    try { branche(); } catch (e) { SUP = 0; }
    if (R.setTransparentSort) R.setTransparentSort(tri);
    try { netteInit(); var ap = T3.scene.onAfterRender; T3.scene.onAfterRender = function (r, s, cam) { if (typeof ap === 'function') ap.apply(this, arguments); if (LEVE && cam === T3.camera) netteSuit(); }; } catch (e) { NET.on = 0; }
    if (R.capabilities.isWebGL2 && R.properties && R.state && R.state.bindFramebuffer) try { OMB.n = 1; copieOmbre(); ombres(R.shadowMap); } catch (e) { OMB.n = 0; }
    try { R.domElement.addEventListener('webglcontextrestored', function () { try { toutDefait(); OMB.rt = null; OMB.copie = false; if (SUP) gl.getExtension('KHR_parallel_shader_compile'); if (OMB.n) ombres(R.shadowMap); } catch (e) { P.on = 0; } }); } catch (e) { }
  };
  P.dedans = function () { return { LOTS: LOTS, HALOS: HALOS, FIXES: FIXES, REC: REC, OMB: OMB, signe: signe, pareil: pareil, visible: visible }; };
  P.nettete = NET;
  P.regle = function (v) { P.on = v ? 1 : 0; if (!v && T3) toutDefait(); };
  P.etat = function () { return { on: P.on, err: P.err, paquets: LOTS.length, actifs: LOTS.filter(function (l) { return l.on; }).length, teintes: LOTS.filter(function (l) { return l.U; }).length, programmes: P.prog | 0, nettete: P.net, crans: P.crans | 0, effetsPrepares: P.doux | 0, dessinsSautes: P.sautes | 0, objets: LOTS.reduce(function (n, l) { return n + (l.mob ? l.n : l.L.length); }, 0), halos: HALOS.map(function (h) { return h.L.length; }), ombresFixes: FIXES.length + LOTS.filter(function (l) { return l.on && !l.mob && l.m.castShadow; }).length, mobiles: LOTS.filter(function (l) { return l.mob; }).map(function (l) { return l.n + (l.on ? '' : '?'); }), bains: P.bains | 0, enCours: !!FILE }; };
})();
