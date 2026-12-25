/* Arène des Dragons — fluide.js (v279) : plus de gels dus aux « programmes de rendu » (shaders).
   Chargé juste après three.js, avant tout le reste. Trois mesures, sans toucher aux règles du jeu :

   1. NOMBRE DE LUMIÈRES FIXE. three.js refabrique le programme de CHAQUE matière éclairée dès que le nombre de lumières
      ponctuelles de la scène change (accueil 5, combat 6, 7 quand une attaque en ajoute une : gels de 2 à 4 s).
      Ici chaque image est rendue avec exactement Fluide.K lumières ponctuelles (7 sur ordinateur, 6 sur écran tactile :
      le plus grand nombre relevé en jeu hors Antre des Titans) : s'il en manque, des lumières éteintes (noires, intensité 0)
      complètent. S'il y en a trop, les lumières déjà éteintes (intensité 0) sont retirées le temps de l'image ; s'il en reste
      trop, Fluide.K monte pour le reste de la visite (une refabrication, comme avant ce fichier : Titans, 9 lumières).
      Une lumière allumée n'est JAMAIS masquée : l'image est la même qu'avant.
   2. PROGRAMMES GARDÉS. three.js détruit un programme quand la dernière matière qui s'en sert est libérée, puis le
      refabrique au prochain objet identique (838 fabrications pour 149 programmes différents en 3 minutes de jeu).
      Ici un programme fabriqué reste en mémoire.
   3. PRÉCHAUFFAGE. Le fichier shaders.pack.json contient le texte des programmes relevés pendant de vraies parties.
      Dès l'ouverture de la page ils sont fabriqués EN ARRIÈRE-PLAN et en parallèle par le navigateur, dans un petit
      canevas à part (extension KHR_parallel_shader_compile : rien ne bloque l'image). Le navigateur garde le résultat :
      quand le jeu demande ensuite le même programme, il l'obtient en quelques millisecondes au lieu de 100 à 1000.
      Si l'extension manque, si le fichier manque ou si un texte ne correspond plus : rien ne se passe, le jeu marche
      comme avant.

   Réglages et état : window.Fluide (K, pre = avancement du préchauffage, lum = dernier compte de lumières). */
(function () {
  'use strict';
  if (typeof THREE === 'undefined' || window.Fluide) return;
  var tactile = false; try { tactile = matchMedia('(pointer:coarse)').matches; } catch (e) { }
  var F = window.Fluide = { K: tactile ? 6 : 7, PIN: tactile ? 400 : 900, pre: { etat: 'attente', total: 0, faits: 0, rates: 0, ms: 0, seuil: 0 }, lum: { n: 0, masquees: 0, hausses: 0 }, v: '296' };
  try { if (/[?&]fluide=0/.test(location.search)) { F.off = 1; return; } } catch (e) { }

  /* ------------------------------------------------------------------ 1. lumières ponctuelles : registre + budget */
  /* le registre ne retient pas les lumières (références faibles) : un décor jeté avec ses lumières est rendu à la mémoire */
  var REG = [], P0 = THREE.PointLight, FAIBLE = typeof WeakRef === 'function';
  function inscrit(l) { if (!l.__fl) { l.__fl = 1; REG.push(FAIBLE ? new WeakRef(l) : l); } }
  function lit(x) { return FAIBLE ? x.deref() : x; }
  try {
    var PL = function (c, i, d, k) { var l = new P0(c, i, d, k); inscrit(l); return l; };
    PL.prototype = P0.prototype;                    // instanceof THREE.PointLight reste vrai
    try { P0.prototype.constructor = PL; } catch (e) { }   // clone() et copy() passent aussi par le registre
    THREE.PointLight = PL;
  } catch (e) { }

  function pads(scene) {
    var p = scene.userData.__flPads;
    if (!p) {
      p = scene.userData.__flPads = [];
    }
    while (p.length < F.K) { var l = new P0(0x000000, 0, 1); l.name = 'fl_pad'; l.__flPad = 1; l.__fl = 1; l.visible = false; p.push(l); }
    for (var j = 0; j < p.length; j++) if (p[j].parent !== scene) scene.add(p[j]);
    return p;
  }
  var ACT = [], CACHE = [], tour = 0;
  function racine(l) { var o = l; while (o.parent) { if (!o.visible) return null; o = o.parent; } return o.visible ? o : null; }
  /* Avant chaque rendu d'une scène : ramène à K lumières ponctuelles. Renvoie la liste à rétablir après le rendu (ou null). */
  function budget(scene) {
    if (!scene || !scene.isScene) return null;
    var ud = scene.userData, i, l;
    if ((ud.__flT = (ud.__flT || 0) + 1) % 240 === 0) {   // filet, compté par scène : lumières créées sans passer par THREE.PointLight
      try { scene.traverse(function (o) { if (o.isPointLight && !o.__fl) inscrit(o); }); } catch (e) { }
    }
    if (++tour % 2400 === 0) REG = REG.filter(function (x) {   // ménage : lumières disparues ; sans WeakRef, celles dont le décor est détaché depuis 3 passages
      var o = lit(x); if (!o) return false; if (FAIBLE) return true;
      var r = o; while (r.parent) r = r.parent;
      if (r.isScene) { o.__flSeul = 0; return true; }
      if ((o.__flSeul = (o.__flSeul || 0) + 1) < 3) return true;
      o.__fl = 0; return false;                       // le filet la reprendra si son décor revient en scène
    });
    ACT.length = 0;
    for (i = 0; i < REG.length; i++) { l = lit(REG[i]); if (l && l.parent && racine(l) === scene) ACT.push(l); }
    if (!ACT.length && !ud.__flPads) return null;   // scène sans lumière ponctuelle (portraits…) : on n'y touche pas
    var n = ACT.length, K = F.K, p;
    F.lum.n = n;
    CACHE.length = 0;
    if (n > K) {
      /* trop de lumières : celles qui sont éteintes (intensité 0, sans ombre) ne changent rien à l'image, on les retire le temps du rendu */
      for (i = 0; i < ACT.length && n > K; i++) { l = ACT[i]; if (!(l.intensity > 0) && !l.castShadow) { l.visible = false; CACHE.push(l); n--; } }
      /* il reste trop de lumières ALLUMÉES : on n'en masque aucune, le budget monte pour le reste de la visite */
      if (n > K) { F.K = K = n; F.lum.hausses++; }
    }
    F.lum.masquees = CACHE.length;
    p = pads(scene);
    for (i = 0; i < p.length; i++) p[i].visible = i < K - n;
    return CACHE.length ? CACHE : null;
  }
  function retablit(c) { if (c) for (var i = 0; i < c.length; i++) c[i].visible = true; }

  /* ------------------------------------------------------------------ 2. programmes gardés + branchement du moteur */
  function garde(r) {
    try {
      var P = r.info && r.info.programs;
      if (!P || P.__fl) return;
      P.__fl = 1;
      var pousse = P.push;
      P.push = function (p) { try { if (p && this.length < F.PIN) p.usedTimes++; } catch (e) { } return pousse.apply(this, arguments); };
    } catch (e) { }
  }
  function branche(r) {
    if (!r || r.__fl) return r;
    r.__fl = 1;
    garde(r);
    var rendu = r.render, compile = r.compile;
    r.render = function (scene, camera) {
      garde(r);
      var c = null;
      try { c = budget(scene); } catch (e) { }
      try { return rendu.apply(r, arguments); } finally { retablit(c); }
    };
    if (compile) r.compile = function (scene, camera) {
      garde(r);
      var c = null;
      try { c = budget(scene); } catch (e) { }
      try { return compile.apply(r, arguments); } finally { retablit(c); }
    };
    return r;
  }
  try {
    var R0 = THREE.WebGLRenderer;
    var WR = function (p) { return branche(new R0(p)); };
    WR.prototype = R0.prototype;
    THREE.WebGLRenderer = WR;
  } catch (e) { }

  /* ------------------------------------------------------------------ 3. préchauffage en arrière-plan */
  var PACK = 'shaders.pack.json?v=' + F.v;
  function partie() { try { return JSON.parse(localStorage.getItem('arene-dragons-v1') || 'null'); } catch (e) { return null; } }
  /* Ordre de préparation = ordre des besoins du joueur. pk.P = [vertex, fragment, attributs, qualité, prologue seul, appareil] ;
     qualité : 0 = avec ombres, 1 = sans ombres (qualité « bas »), 2 = les deux ; appareil : 0 = ordinateur, 1 = tactile, 2 = les deux
     (le nombre de lumières n'est pas le même : un programme relevé sur l'un ne sert à rien sur l'autre).
     pk.N1 = programmes du premier écran d'un nouveau joueur (le Prologue), pk.A1 = ceux d'un joueur qui revient (l'accueil). */
  function ordre(pk) {
    var s = partie(), bas = s && s.q === 0 ? 1 : 0, P = pk.P, i, vu = {}, o = [];
    var neuf = !s || (!s.prologueDone && !(s.stage | 0) && !(s.cx | 0));
    function bon(i) { var e = P[i]; return e && !vu[i] && (e[3] === 2 || e[3] === bas) && (neuf || !e[4]) && (e[5] === undefined || e[5] === 2 || e[5] === (tactile ? 1 : 0)); }
    var d = (neuf ? pk.N1 : pk.A1) || [];
    for (i = 0; i < d.length; i++) if (bon(d[i])) { vu[d[i]] = 1; o.push(P[d[i]]); }
    F.pre.seuil = o.length;
    for (i = 0; i < P.length; i++) if (bon(i)) { vu[i] = 1; o.push(P[i]); }
    return o;
  }
  function prechauffe(pk) {
    var pre = F.pre, cv, gl, ext;
    try {
      cv = document.createElement('canvas'); cv.width = cv.height = 8;
      gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: false });
      ext = gl && gl.getExtension('KHR_parallel_shader_compile');
    } catch (e) { }
    if (!gl || !ext) { pre.etat = 'sans extension'; return; }
    var L = pk.L, file = ordre(pk);
    pre.total = file.length; pre.etat = 'en cours';
    var t0 = performance.now(), vol = [], suiv = 0, perdu = false;
    cv.addEventListener('webglcontextlost', function () { perdu = true; pre.etat = 'contexte perdu'; });
    function texte(pl) { var o = [], i, j; for (i = 0; i < pl.length; i += 2) for (j = 0; j < pl[i + 1]; j++) o.push(L[pl[i] + j]); return o.join('\n'); }
    function lance(e) {
      var v = gl.createShader(gl.VERTEX_SHADER), f = gl.createShader(gl.FRAGMENT_SHADER), p = gl.createProgram(), i;
      gl.shaderSource(v, texte(e[0])); gl.compileShader(v);
      gl.shaderSource(f, texte(e[1])); gl.compileShader(f);
      gl.attachShader(p, v); gl.attachShader(p, f);
      if (e[2]) for (i = 0; i < e[2].length; i++) gl.bindAttribLocation(p, e[2][i][0], e[2][i][1]);
      gl.linkProgram(p);
      return [p, v, f];
    }
    function pompe() {
      if (perdu) return;
      var i, x;
      for (i = vol.length - 1; i >= 0; i--) {
        x = vol[i];
        var fini = true;
        try { fini = gl.getProgramParameter(x[0], ext.COMPLETION_STATUS_KHR); } catch (e) { }
        if (fini) { try { gl.deleteShader(x[1]); gl.deleteShader(x[2]); gl.deleteProgram(x[0]); } catch (e) { } vol.splice(i, 1); pre.faits++; }
      }
      // sous le rideau de chargement on charge fort ; ensuite doucement, pour ne pas gêner l'image
      var lot = document.hidden ? 0 : (document.getElementById('ad-boot') ? F.LOT_RIDEAU || 8 : F.LOT_JEU || 2);
      while (vol.length < lot && suiv < file.length) { try { vol.push(lance(file[suiv])); } catch (e) { pre.rates++; } suiv++; }
      try { gl.flush(); } catch (e) { }
      if (suiv >= file.length && !vol.length) {
        pre.etat = 'fini'; pre.ms = Math.round(performance.now() - t0);
        try { var lc = gl.getExtension('WEBGL_lose_context'); if (lc) lc.loseContext(); } catch (e) { }
        return;
      }
      setTimeout(pompe, vol.length >= lot ? 14 : 0);
    }
    pompe();
  }
  try {
    if (window.fetch && !/[?&]prechauffe=0/.test(location.search)) {
      fetch(PACK).then(function (r) { return r.ok ? r.json() : null; }).then(function (pk) {
        if (pk && pk.L && pk.P) prechauffe(pk); else F.pre.etat = 'sans paquet';
      }).catch(function () { F.pre.etat = 'sans paquet'; });
    }
  } catch (e) { }

  F.budget = budget; F.registre = function () { return REG.map(lit).filter(Boolean); };
})();
