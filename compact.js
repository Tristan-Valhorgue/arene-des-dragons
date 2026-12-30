/* compact.js (v324) : lit les modèles 3D resserrés et décode leurs images à côté.
   1) Fichiers .glb resserrés (« ARN1 », faits par essais/v324/compacte.py) : nombres arrondis au pas utile et rangés par différences, images en WebP,
      images communes à plusieurs modèles rangées une seule fois dans models/tex/. fetch('….glb').arrayBuffer() rend un .glb ordinaire, refait dans un
      travailleur à part : aucun lecteur de modèle n'a changé, et un .glb ordinaire passe tel quel (rien à faire pour un nouveau modèle).
   2) Images des modèles et textures de THREE.TextureLoader : décodées à côté (createImageBitmap) au lieu de figer l'image au moment de l'envoi à la carte graphique.
   Couper pour comparer : ?bitmap=0 (images seulement). État : Compact.etat(). */
(function () {
  'use strict';
  if (window.Compact) return;
  var tactile = false; try { tactile = matchMedia('(pointer:coarse)').matches; } catch (e) { }
  var S = { ouverts: 0, ms: 0, direct: 0, rates: 0, images: 0, envoyees: 0, lentes: 0, octets: 0 }, C = window.Compact = { stats: S, etat: function () { return JSON.stringify(S); } };

  /* ---------- 1. modèles ---------- */
  /* Fonction autonome : son texte part aussi dans le travailleur. buf = fichier resserré, com = { adresse: ArrayBuffer } */
  function table(buf) {
    var h = new DataView(buf), lj = h.getUint32(8, true), lt = h.getUint32(12, true);
    return JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20 + lj, lt)));
  }
  function refait(buf, T, com) {
    var h = new DataView(buf), tot = h.getUint32(4, true), lj = h.getUint32(8, true), lt = h.getUint32(12, true), lb = h.getUint32(16, true), b = new Uint8Array(buf), o = 20 + lj + lt, out = new ArrayBuffer(tot), d = new DataView(out), B = 28 + lj, R = null;
    d.setUint32(0, 0x46546C67, true); d.setUint32(4, 2, true); d.setUint32(8, tot, true); d.setUint32(12, lj, true); d.setUint32(16, 0x4E4F534A, true); d.setUint32(20 + lj, lb, true); d.setUint32(24 + lj, 0x004E4942, true);
    new Uint8Array(out).set(new Uint8Array(buf, 20, lj), 20);
    /* une composante : différences en zigzag, un paquet d'octets par poids */
    function suite(a, c, n, nc, k, pas) {
      var i, z, v = 0, p1 = o + n, p2 = o + 2 * n, p3 = o + 3 * n, j = c;
      if (k === 1) for (i = 0; i < n; i++, j += nc) { z = b[o + i]; v += (z >>> 1) ^ -(z & 1); a[j] = v * pas; }
      else if (k === 2) for (i = 0; i < n; i++, j += nc) { z = b[o + i] | b[p1 + i] << 8; v += (z >>> 1) ^ -(z & 1); a[j] = v * pas; }
      else for (i = 0; i < n; i++, j += nc) { z = (b[o + i] | b[p1 + i] << 8 | b[p2 + i] << 16 | (k > 3 ? b[p3 + i] << 24 : 0)) >>> 0; v += (z >>> 1) ^ -(z & 1); a[j] = v * pas; }
      o += k * n;
    }
    for (var q = 0; q < T.length; q++) {
      var t = T[q], P = B + t[0], g = t[3], o0 = o, n = t[4], a, i, c, z;
      if (g === 0) new Uint8Array(out, P, t[1]).set(b.subarray(o, o + t[2]));
      else if (g === 1) { a = new Float32Array(out, P, n * t[5]); for (c = 0; c < t[5]; c++) suite(a, c, n, t[5], t[7][c], t[6]); }
      else if (g === 2) {
        a = new Float32Array(out, P, n * 3); var m = 1 / ((1 << (t[5] - 1)) - 1), x, y, s, l; suite(a, 0, n, 3, t[6][0], m); suite(a, 1, n, 3, t[6][1], m);
        for (i = 0; i < n * 3; i += 3) { x = a[i]; y = a[i + 1]; z = 1 - Math.abs(x) - Math.abs(y); s = z < 0 ? -z : 0; x += x >= 0 ? -s : s; y += y >= 0 ? -s : s; l = 1 / Math.sqrt(x * x + y * y + z * z); a[i] = x * l; a[i + 1] = y * l; a[i + 2] = z * l; }
      } else if (g === 3) {
        var N = t[5], k = t[6], haut = 0; a = n === 2 ? new Uint16Array(out, P, N) : new Uint32Array(out, P, N);
        for (i = 0; i < N; i++) { z = b[o + i]; if (k > 1) z |= b[o + N + i] << 8; if (k > 2) z |= b[o + 2 * N + i] << 16; if (k > 3) z = (z | b[o + 3 * N + i] << 24) >>> 0; a[i] = haut - z; if (z === 0) haut++; }
      } else if (g === 4) { a = n === 1 ? new Uint8Array(out, P, t[5] * t[6]) : n === 2 ? new Uint16Array(out, P, t[5] * t[6]) : new Uint32Array(out, P, t[5] * t[6]); for (c = 0; c < t[6]; c++) suite(a, c, t[5], t[6], t[7][c], 1); }
      else if (g === 5) { z = com[t[4]]; if (!z || z.byteLength !== t[1]) throw Error('image commune ' + t[4]); new Uint8Array(out, P, t[1]).set(new Uint8Array(z)); }
      else if (g === 6) {
        if (!R) { R = new Float32Array(256); for (i = 0; i < 256; i++) R[i] = (i / 255) * (i / 255); }
        var e = new Uint8Array(n * t[5]); a = new Float32Array(out, P, n * t[5]); for (c = 0; c < t[5]; c++) suite(e, c, n, t[5], t[6][c], 1); for (i = 0; i < a.length; i++) a[i] = R[e[i]];
      } else throw Error('genre ' + g);
      o = o0 + t[2];
    }
    return out;
  }
  /* une même image commune demandée par plusieurs modèles à la fois ne part qu'une fois ; ensuite le cache du navigateur la rend (son nom change si elle change) */
  function communes(T, base, prendre, vol) {
    var com = {}, L = [];
    T.forEach(function (t) {
      if (t[3] !== 5 || com[t[4]] === null) return; var a = t[4]; com[a] = null;
      L.push((vol[a] || (vol[a] = prendre(base + a, { cache: 'force-cache' }).then(function (r) { if (!r.ok) throw Error(a); return r.arrayBuffer(); }).then(function (x) { setTimeout(function () { delete vol[a]; }, 4000); return x; }, function (e) { delete vol[a]; throw e; }))).then(function (x) { com[a] = x; }));
    });
    return Promise.all(L).then(function () { return com; });
  }
  var prendre0 = window.fetch, prendre = function (u, o) { return prendre0.call(window, u, o); }, BASE = new URL('.', document.baseURI).href, vol = {}, W = null, att = {}, num = 0;
  function resserre(buf) { return buf && buf.byteLength > 24 && new DataView(buf).getUint32(0, true) === 0x314E5241; }
  function direct(buf) { S.direct++; var T = table(buf); return communes(T, BASE, prendre, vol).then(function (com) { return refait(buf, T, com); }); }
  function travailleur() {
    if (W !== null) return W;
    W = 0;
    try {
      var src = table + ';' + refait + ';' + communes + ';var vol={},base=' + JSON.stringify(BASE) + ';onmessage=function(e){var n=e.data[0],b=e.data[1],t0=performance.now(),d=0;Promise.resolve().then(function(){var T=table(b);return communes(T,base,function(u,o){return fetch(u,o)},vol).then(function(c){t0=performance.now();var r=refait(b,T,c);postMessage([n,r,performance.now()-t0],[r])})}).catch(function(x){postMessage([n,null,String(x),b],[b])})}';
      var u = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); W = new Worker(u);
      W.onmessage = function (e) { var a = att[e.data[0]]; if (!a) return; delete att[e.data[0]]; clearTimeout(a[2]); if (e.data[1]) { S.ouverts++; S.ms += e.data[2]; a[0](e.data[1]); } else { S.rates++; direct(e.data[3]).then(a[0], a[1]); } };
      W.onerror = function () { W = 0; Object.keys(att).forEach(function (n) { var a = att[n]; delete att[n]; clearTimeout(a[2]); a[1](Error('travailleur')); }); };
    } catch (e) { W = 0; }
    return W;
  }
  function ouvre(buf) {
    if (!resserre(buf)) return Promise.resolve(buf);
    var w = travailleur(); if (!w) return direct(buf);
    return new Promise(function (ok, ko) {
      var n = ++num, copie = buf.slice(0), fini = 0;                       // copie gardée le temps du travail : si le travailleur tombe, on refait ici
      function secours() { if (fini) return; fini = 1; delete att[n]; direct(copie).then(ok, ko); }
      att[n] = [function (r) { if (fini) return; fini = 1; copie = null; ok(r); }, secours, setTimeout(secours, 20000)]; w.postMessage([n, buf], [buf]);
    });
  }
  C.ouvre = ouvre;
  window.fetch = function (u) {
    var p = prendre0.apply(window, arguments), a = typeof u === 'string' ? u : u && (u.url || String(u));
    if (!a || !/\.glb(\?|$)/.test(a)) return p;
    return p.then(function (r) { if (r.ok) { var lire = r.arrayBuffer.bind(r); r.arrayBuffer = function () { return lire().then(ouvre); }; } return r; });
  };
  /* mettre un fichier en réserve dans le cache du navigateur sans le décoder (avec ses images communes) */
  C.chauffe = function (u) {
    return prendre(u, { cache: 'force-cache' }).then(function (r) { return r.ok ? r.arrayBuffer() : null; }).then(function (b) { return resserre(b) ? communes(table(b), BASE, prendre, vol) : b; });
  };

  /* ---------- 2. images ---------- */
  /* C.img(image, adresse, retournée ?) : comme image.src = adresse, mais décodée à côté. retournée = flipY de la texture (ou une fonction qui le dit à l'arrivée) */
  C.img = function (im, u) { im.src = u; };
  /* Safari avant la 17 et Firefox avant la 98 : réglages de createImageBitmap absents ou faux (même règle que three.js) → ancien chemin */
  var ua = navigator.userAgent, vs = /Version\/(\d+)/.exec(ua), vf = /Firefox\/(\d+)/.exec(ua), pomme = /iPhone|iPad|iPod/.test(ua) || /^((?!chrome|android).)*safari/i.test(ua);
  if (/[?&]bitmap=0/.test(location.search) || !window.createImageBitmap || !window.HTMLImageElement || (pomme && !(vs && +vs[1] >= 17)) || (vf && +vf[1] < 98)) return;
  var D = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src'); if (!D || !D.set) return;
  var LUS = new Map(), BM = new WeakMap(), poids = 0, cours = 0, MAX = tactile ? 64e6 : 200e6, creer = URL.createObjectURL, jeter = URL.revokeObjectURL, OPT = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, OPTY = { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY' };
  function lache(im) { var x = BM.get(im); if (!x) return; BM.delete(im); poids -= x.n; S.octets = poids; try { x.b.close(); } catch (e) { } }
  function garde(im, b, y) {
    var n = b.width * b.height * 4; lache(im); if (n > MAX - poids) { b.close(); return; }
    BM.set(im, { b: b, n: n, y: y }); poids += n; S.images++; S.octets = poids;
    setTimeout(function () { var x = BM.get(im); if (x && x.b === b) lache(im); }, 30000);            // jamais montrée : la mémoire est rendue, l'image d'origine reste
  }
  C.garde = garde;
  C.vue = function (im) { var x = BM.get(im); return x && !x.y ? x.b : im; };
  /* trop d'images déjà décodées qui attendent d'être montrées : la suivante prend l'ancien chemin (elle sera décodée au moment de servir) */
  function decode(blob, y) {
    if (poids + cours * 4.2e6 > MAX) return Promise.reject(0);
    cours++; var p; try { p = createImageBitmap(blob, y ? OPTY : OPT); } catch (e) { p = Promise.reject(e); }
    return p.then(function (x) { cours--; return x; }, function (e) { cours--; throw e; });
  }
  URL.createObjectURL = function (b) { var u = creer.call(URL, b); if (b && b.size > 2500 && /^image\/(webp|jpe?g|png)$/.test(b.type)) LUS.set(u, b); return u; };
  URL.revokeObjectURL = function (u) { LUS.delete(u); return jeter.call(URL, u); };
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    configurable: true, enumerable: D.enumerable, get: D.get, set: function (v) {
      var b = LUS.size && typeof v === 'string' && LUS.get(v), im = this, fini = 0;
      if (!b) { D.set.call(im, v); return; }
      function pose() { if (fini) return; fini = 1; D.set.call(im, v); }
      decode(b, 0).then(function (x) { if (fini) x.close(); else garde(im, x, 0); pose(); }, pose); setTimeout(pose, 5000);
    }
  });
  C.img = function (im, u, y) {
    prendre(u, { priority: 'low' }).then(function (r) { if (!r.ok) throw 0; return r.blob(); })   /* même rang qu'une image ordinaire : ne passe pas devant le code et les modèles */.then(function (b) {
      var f = !!(typeof y === 'function' ? y() : y), w = creer.call(URL, b), fini = function () { im.removeEventListener('load', fini); im.removeEventListener('error', fini); jeter.call(URL, w); };
      im.addEventListener('load', fini); im.addEventListener('error', fini);
      return decode(b, f).then(function (x) { garde(im, x, f); }, function () { }).then(function () { D.set.call(im, w); });
    }).catch(function () { D.set.call(im, u); });
  };
  var TL = window.THREE && THREE.TextureLoader;
  if (TL) {
    var charge = TL.prototype.load;
    TL.prototype.load = function (url, ok, avance, ko) {
      if (typeof url !== 'string' || /^(data|blob|https?):/.test(url) || this.path) return charge.apply(this, arguments);
      var t = new THREE.Texture(), im = new Image(), m = this.manager, u = m.resolveURL(url);
      im.onload = function () { t.image = im; t.format = /\.jpe?g($|\?)/i.test(url) ? THREE.RGBFormat : THREE.RGBAFormat; t.needsUpdate = true; if (ok) ok(t); m.itemEnd(u); };
      im.onerror = function (e) { if (ko) ko(e); m.itemError(u); m.itemEnd(u); };
      m.itemStart(u); C.img(im, u, function () { return t.flipY; }); return t;
    };
  }
  /* l'envoi à la carte graphique prend l'image déjà décodée ; les réglages qui ne vont pas avec elle reprennent l'ancien chemin */
  [window.WebGL2RenderingContext, window.WebGLRenderingContext].forEach(function (K) {
    if (!K) return;
    ['texImage2D', 'texSubImage2D'].forEach(function (nom) {
      var f = K.prototype[nom];
      K.prototype[nom] = function () {
        var k = arguments.length - 1, im = arguments[k], x = im instanceof HTMLImageElement ? BM.get(im) : null;
        if (x) {
          if (!!this.getParameter(this.UNPACK_FLIP_Y_WEBGL) === !!x.y && !this.getParameter(this.UNPACK_PREMULTIPLY_ALPHA_WEBGL)) { var a = Array.prototype.slice.call(arguments); a[k] = x.b; f.apply(this, a); S.envoyees++; lache(im); return; }
          S.lentes++;
        }
        return f.apply(this, arguments);
      };
    });
  });
  var K2 = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype, dess = K2 && K2.drawImage;
  if (dess) K2.drawImage = function (im) {
    var x = im instanceof HTMLImageElement ? BM.get(im) : null; if (!x || x.y) return dess.apply(this, arguments);
    var a = Array.prototype.slice.call(arguments); a[0] = x.b; dess.apply(this, a); S.envoyees++; lache(im);
  };
})();
