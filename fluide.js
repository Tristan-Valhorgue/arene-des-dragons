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
  var F = window.Fluide = { K: tactile ? 6 : 7, PIN: tactile ? 400 : 900, pre: { etat: 'attente', total: 0, faits: 0, rates: 0, ms: 0, seuil: 0 }, lum: { n: 0, masquees: 0, hausses: 0 }, v: '326' };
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
     pk.N1 = programmes du premier écran d'un nouveau joueur (le Prologue), pk.A1 = ceux d'un joueur qui revient (l'accueil).
     pk.G = où sert chaque programme : { « écran/combat/mode » : [numéros] } ; pk.M1 = les M1 premiers forment tout le parcours d'un nouveau joueur.
     v311 : le navigateur ne garde qu'un nombre limité de programmes (environ 460 mesurés sur ordinateur, sans doute moins sur
     téléphone) et jette les plus anciens. On n'en prépare donc que F.MAX d'avance (premier écran, puis SUITE_N ou SUITE_A dans
     l'ordre), et le reste au bon moment : à l'entrée d'un écran, les combats qu'il ouvre (VERS). Un programme préparé depuis moins
     de F.GARDE programmes est considéré comme encore gardé. */
  F.MAX = tactile ? 280 : 320; F.GARDE = tactile ? 100 : 160;
  var SUITE_N = ['battle/hist', 'home//', 'open//', 'battle//solo', 'camp//', 'battle//duel'],
    SUITE_A = ['battle//solo', 'camp//', 'dj//', 'pvp//', 'exp//', 'cav//', 'tit//', 'open//', 'guilde//', 'battle/hist', 'battle//duel'],
    VERS = { home: [], camp: ['battle//solo', 'cine//', 'battle//duel'], cav: ['battle/cav'], dj: ['battle/dj'], tit: ['tit//', 'battle/tit'], exp: ['battle/exp'],
      pvp: ['battle/arena5', 'battle//duel'], duel: ['battle//duel'], guilde: ['battle/raid', 'guilde//'], h2: ['battle/hist', 'battle/h2'] },
    /* écrans de passage : ce qu'ils vont montrer passe devant, la préparation en cours continue derrière (hm : fenêtre du Mode Histoire) */
    PASSAGE = { chests: ['open//'], hist: ['cine//'], hm: ['battle/hist', 'battle//solo', 'cine//'] };
  /* fenêtre du Mode Histoire : ses propres combats jusqu'à l'étape 30, ceux de la Campagne ensuite */
  function passage(e) { var s = e === 'hm' && partie(); return s && Math.max(s.stage | 0, s.histStage | 0) >= 30 ? ['battle//solo', 'cine//', 'battle/hist'] : PASSAGE[e]; }
  /* qualité « bas » (pas d'ombres) : celle du moment, dite par index.html (F.bas) ; avant qu'il soit là, celle de la partie */
  function enBas(s) { try { if (F.bas) return F.bas() ? 1 : 0; } catch (e) { } return s && s.q === 0 ? 1 : 0; }
  function ordre(pk) {
    var s = partie(), bas = enBas(s), P = pk.P, i, vu = {}, o = [];
    var neuf = !s || (!s.prologueDone && !(s.stage | 0) && !(s.cx | 0));
    function bon(i) { var e = P[i]; return e && !vu[i] && (e[3] === 2 || e[3] === bas) && (neuf || !e[4]) && (e[5] === undefined || e[5] === 2 || e[5] === (tactile ? 1 : 0)); }
    function ajoute(d) { for (var j = 0; j < d.length; j++) if (bon(d[j])) { vu[d[j]] = 1; o.push(d[j]); } }
    // First visible frame, captured on r128 with pack 318. The old N1 also contains
    // battle programs, and A1 includes later menus. Preserve them in the second wave.
    var first = (neuf ? pk.N1 : pk.A1) || [];
    if (F.v === '326' && pk.n === 1510 && !bas && F.K === (tactile ? 6 : 7)) {
      var front = neuf
        ? (tactile ? [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,234]
                   : [203,204,205,206,207,208,209,210,211,212,213,11,214,215,216,217,218,219,220,221,222,223,224,225,226,227,228,229,29,28,230,231,232,33,31,32,233,234])
        : (tactile ? [423,491,492,493,494,1352,462,276,1339,37,38,39,235,324,237,325,326,236,239,441,393,242,442,443,444,445,446,348,349,447,427,428,429,430,331,448,352,449,395,450,391,431,432,433,434,451,452,435,439,453,436,437,438,440,290,274,358,359,454,361,279,455,247,363,364,272,365,282,366,283,285,286,287,288,289]
                   : [477,478,479,480,481,1338,482,276,1339,37,38,39,235,324,237,325,326,236,239,342,241,242,343,344,345,346,347,348,349,350,327,328,329,330,331,351,352,353,246,354,238,332,335,334,333,336,337,355,356,357,338,339,340,341,290,274,358,359,360,361,279,362,247,363,272,364,365,282,366,283,285,286,287,288,289]);
      ajoute(front.filter(function (n) { return juste(pk,n); }));
    }
    var threshold = o.length;
    ajoute(first.filter(function (n) { return juste(pk,n); }));
    var vague2 = o.length;                           // fin de la deuxième vague du premier écran (le reste de A1 / N1)
    var seuil = threshold || o.length;
    if (neuf) for (i = 0; i < (pk.M1 | 0); i++) if (juste(pk, i)) ajoute([i]);       // la suite de son parcours : accueil, premiers combats
    ajoute(groupes(pk, neuf ? SUITE_N : SUITE_A));
    o = o.slice(0, Math.max(F.MAX, seuil));
    var LO = pk.L.indexOf('#define USE_SHADOWMAP');
    function ombre(e) { for (var j = 0; j < e[1].length; j += 2) if (LO >= e[1][j] && LO < e[1][j] + e[1][j + 1]) return true; return false; }
    F.pre.seuil = seuil; o.vague2 = Math.min(vague2, o.length);
    /* demande : un programme éclairé au nombre du moment, demandé par le lieu, est bon même s'il n'a été relevé que sur l'autre sorte d'appareil (même texte) */
    o.bon = function (i, lieu) { var e = P[i]; return !!e && (enBas(s) ? e[3] > 0 || !ombre(e) : e[3] !== 1) && !e[4] && ((lieu && pk.K && pk.K[i] === F.K) || e[5] === undefined || e[5] === 2 || e[5] === (tactile ? 1 : 0)); };
    o.lourds = (pk.G || {})['lourd//'] || [];     // les programmes d'effets des combats, très longs à fabriquer (2 s chacun)
    return o;
  }
  /* Un programme éclairé ne sert qu'avec exactement son nombre de lumières (pk.K ; 0 = pas éclairé). Son jumeau = le même (pk.C = familles)
     au nombre du moment ; undefined s'il n'a jamais été relevé. */
  function juste(pk, i) { return !pk.K || !pk.K[i] || pk.K[i] === F.K; }
  function jumeau(pk, i) {
    if (juste(pk, i)) return i;
    if (!pk.J) { pk.J = {}; for (var j = 0; j < pk.K.length; j++) if (pk.K[j]) pk.J[pk.C[j] + '/' + pk.K[j]] = j; }
    return pk.J[pk.C[i] + '/' + F.K];
  }
  /* les programmes de ces endroits (débuts d'étiquettes), au nombre de lumières du moment ; pk.H = les lieux qui le font monter : ceux d'après en plus */
  function groupes(pk, noms) {
    var o = [], G = pk.G || {}, H = (pk.H || [])[tactile ? 1 : 0] || {}, i, j, k, n, m;
    for (i = 0; i < noms.length; i++) for (k in G) if (k.indexOf(noms[i]) === 0) for (j = 0; j < G[k].length; j++) {
      n = G[k][j]; m = jumeau(pk, n);
      if (m !== undefined) o.push(m);
      if (m !== n && pk.K[n] > F.K && (H[k] || []).indexOf(pk.K[n]) >= 0) o.push(n);
    }
    return o;
  }
  /* où est le joueur : F.ou est posé par index.html ; '' tant que le Prologue n'est pas fini (tout est déjà dans l'ordre de départ) */
  function ecran() { try { return F.ou ? F.ou() || '' : ''; } catch (e) { return ''; } }
  /* depuis l'accueil : d'abord les écrans des lieux débloqués (leurs combats sont demandés en y entrant) ; un joueur du début ira surtout en Histoire */
  function depuisAccueil() {
    var D = window.Debloc, ouvert = function (k) { try { return !D || !D.ok || !!D.ok(k); } catch (e) { return true; } };
    var combats = ['battle/hist', 'battle//solo'], lieux = ['camp//'], tard = ['tit'].filter(ouvert);
    ['cav', 'dj', 'pvp', 'exp'].forEach(function (k) { if (ouvert(k)) lieux.push(k + '//'); });
    return ['lourd//'].concat(ouvert('cav') ? lieux.concat(combats) : combats.concat(lieux)).concat(tard.map(function (k) { return k + '//'; }), ['cine//']);
  }
  function prechauffe(pk) {
    var pre = F.pre, cv, gl, ext;
    try {
      cv = document.createElement('canvas'); cv.width = cv.height = 8;
      gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: false });
      ext = gl && gl.getExtension('KHR_parallel_shader_compile');
    } catch (e) { }
    if (!gl || !ext) { pre.etat = 'sans extension'; return; }
    var L = pk.L, P = pk.P, file = ordre(pk), urgent = [], fait = {}, compte = 0, marche = true, dernier = '', passe = '', presse = 0, nbLum = F.K, K0 = tactile ? 6 : 7;
    pre.total = file.length; pre.etat = 'en cours';
    var t0 = performance.now(), vol = [], suiv = 0, perdu = false;
    /* prépare en priorité les programmes de ces endroits (débuts d'étiquettes), sauf ceux que le navigateur a encore ;
       suite : ce qui était en cours continue derrière. hk = tout ce qui a été relevé avec le nombre de lumières du moment, s'il a monté :
       à l'accueil il passe devant ; ailleurs, d'abord ce qui sert au lieu avec ce nombre de lumières, puis hk, puis le reste du lieu */
    F.demande = function (noms, suite) {
      if (perdu) return 0;
      var reste = suite ? urgent : [], hk = F.K !== K0 ? groupes(pk, ['K' + F.K + '//']) : [], d = groupes(pk, noms), lieu = {}, vu = {}, i, x;
      for (i = 0; i < d.length; i++) lieu[d[i]] = 1;
      d = passe === 'home' ? hk.concat(d) : d.filter(function (n) { return hk.indexOf(n) >= 0; }).concat(hk, d);
      urgent = [];
      for (i = 0; i < d.length && urgent.length < F.MAX; i++) {
        x = d[i];
        if (vu[x] || !file.bon(x, lieu[x]) || (fait[x] && compte - fait[x] < F.GARDE) || (!suite && file.indexOf(x) >= suiv && file.indexOf(x) < file.vague2)) continue;   /* v320 : la deuxième vague, qui passe devant, les soumet déjà */
        vu[x] = 1; urgent.push(x);
      }
      presse = suite ? urgent.length : 0;              // écran de passage : le joueur va cliquer, on prépare fort (rien à regarder derrière)
      for (i = 0; i < reste.length; i++) if (!vu[reste[i]]) urgent.push(reste[i]);
      pre.demandes = (pre.demandes || 0) + 1; pre.urgent = urgent.length;
      if (urgent.length && !marche) { marche = true; pre.etat = 'en cours'; pompe(); }
      return urgent.length;
    };
    /* v320 : le premier écran EN ENTIER est prêt (liste de tête puis deuxième vague, par exemple le combat du Prologue derrière le film d'ouverture) */
    F.vague = function () { return perdu || (suiv >= file.vague2 && !vol.some(function (x) { return x[5]; })); };
    function premier() { return pre.faits + pre.rates >= pre.seuil; }     // le premier écran est prêt : la suite peut commencer
    (function guette() {
      if (perdu) return;
      var e = ecran();
      if (premier() || PASSAGE[e]) {
        /* un combat très éclairé a fait monter F.K : tout sera refabriqué avec ce nombre de lumières ; la liste du lieu est redemandée juste après */
        if (F.K !== nbLum) { nbLum = F.K; dernier = passe = ''; try { F.demande([]); } catch (x) { } }
        /* dernier = dernier lieu ou combat : un menu sans liste (boutique, dragons…) ne compte pas, en revenir ne redemande rien */
        if (e && e !== passe) {
          passe = e;
          try {
            if (PASSAGE[e]) { if (urgent.length) dernier = ''; F.demande(passage(e), 1); }     // liste du lieu coupée en route : reprise au retour
            else if (e !== dernier && (VERS[e] || e === 'battle')) { dernier = e; if (VERS[e]) F.demande(e === 'home' ? depuisAccueil() : VERS[e]); }
          } catch (x) { }
        }
      }
      setTimeout(guette, 200);
    })();
    cv.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); perdu = true; pre.etat = 'contexte perdu'; }, { once: true });
    cv.addEventListener('webglcontextrestored', function () {
      pre.faits = pre.rates = 0;                                    // 3 s de répit (le jeu refait sa scène), 3 reprises au plus par visite
      if ((pre.pertes = (pre.pertes | 0) + 1) < 4) setTimeout(function () { prechauffe(pk); }, 3000);
    }, { once: true });
    function texte(pl) { var o = [], i, j; for (i = 0; i < pl.length; i += 2) for (j = 0; j < pl[i + 1]; j++) o.push(L[pl[i] + j]); return o.join('\n'); }
    function lance(n) {
      var e = P[n]; fait[n] = ++compte;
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
        if (fini || performance.now() - x[4] > 30000) { try { gl.deleteShader(x[1]); gl.deleteShader(x[2]); gl.deleteProgram(x[0]); } catch (e) { } vol.splice(i, 1); pre.faits++; }
      }
      // sous le rideau de chargement on charge fort ; ensuite doucement, pour ne pas gêner l'image
      // Do not fill the GPU queue with the next scene during first-frame presentation.
      if (premier() && !urgent.length && !vol.length && !(F.hate > 0) && document.getElementById('ad-boot')) {
        setTimeout(pompe, 50); return;
      }
      var hate = F.hate > 0 && suiv < file.vague2;        // v320 : écran d'attente du film d'ouverture, rien ne s'anime : rythme du rideau
      var lot = document.hidden ? 0 : (hate || (!premier() && document.getElementById('ad-boot')) ? F.LOT_RIDEAU || 8 : presse && urgent.length ? F.LOT_PRESSE || 8 : urgent.length || suiv < file.vague2 ? F.LOT_URGENT || (tactile ? 3 : 5) : F.LOT_JEU || 2), n, w;
      /* les programmes très longs ne prennent la place de personne */
      function part(n, w) { try { x = lance(n); x[3] = file.lourds.indexOf(n) >= 0; x[4] = performance.now(); x[5] = w; vol.push(x); return x[3] ? 0 : 1; } catch (e) { pre.rates++; return 0; } }
      var legers = vol.filter(function (x) { return !x[3]; }).length, bout = premier() ? file.length : pre.seuil;
      // Bound the CPU time spent feeding WebGL, including expensive effects.
      var deadline = performance.now() + (premier() && !hate ? 3 : 8), submitted = 0;
      while (legers < lot && (urgent.length || suiv < bout)) {
        if (submitted && (performance.now() >= deadline || submitted >= lot)) break;
        if (urgent.length && (presse || suiv >= file.vague2 || (file.lourds.indexOf(urgent[0]) >= 0 && !vol.some(function (x) { return x[3]; })))) { n = urgent.shift(); w = 0; if (presse) presse--; } else {   /* la deuxième vague du premier écran passe devant les demandes des lieux */ n = file[suiv++]; w = suiv <= file.vague2; if (fait[n] || (pk.K && pk.K[n] && pk.K[n] < F.K)) { pre.faits++; continue; } }
        legers += part(n, w); submitted++;
      }
      if (submitted) try { gl.flush(); } catch (e) { }
      if (suiv >= file.length && !urgent.length && !vol.length) {   // au repos : F.demande relance
        pre.etat = 'fini'; pre.ms = pre.ms || Math.round(performance.now() - t0); marche = false;
        return;
      }
      setTimeout(pompe, document.hidden ? 400 : vol.length >= lot || (suiv >= bout && !urgent.length) ? 14 : 0);
    }
    pompe();
  }
  /* v320 : F.pret() = le premier écran en entier est prêt, ou il n'y a rien à attendre (pas de paquet, pas d'extension, contexte perdu, préchauffage coupé).
     F.quandPret(cb, maxMs) : appelle cb dès que c'est prêt, au plus tard après maxMs. Sert à la fin du film d'ouverture d'un nouveau joueur : depuis que le
     rideau n'attend plus les programmes du combat du Prologue, un film passé tout de suite lançait le combat sans eux (11 s d'écran figé). */
  F.pret = function () { var p = F.pre; return p.etat === 'en cours' ? !F.vague || !!F.vague() : p.etat !== 'attente' || !window.fetch || /[?&]prechauffe=0/.test(location.search); };
  F.quandPret = function (cb, maxMs) {
    var t0 = performance.now(); F.hate = (F.hate | 0) + 1;
    (function tour() {
      var ok = true; try { ok = F.pret(); } catch (e) { }
      if (ok || performance.now() - t0 >= maxMs) { F.hate--; cb(); } else setTimeout(tour, 40);
    })();
  };
  try {
    if (window.fetch && !/[?&]prechauffe=0/.test(location.search)) {
      // Regenerate the gzip copy when bumping the pack version. Older browsers use JSON.
      function original() { return fetch(PACK).then(function (r) { return r.ok ? r.json() : null; }); }
      function compact() {
        return fetch('shaders.' + F.v + '.gz').then(function (r) {
          if (!r.ok || !r.body) throw Error('pack');
          if (r.headers.get('Content-Encoding') === 'gzip') return r.json();
          return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
        });
      }
      (window.DecompressionStream ? compact().catch(original) : original()).then(function (pk) {
        if (pk && pk.L && pk.P) prechauffe(pk); else F.pre.etat = 'sans paquet';
      }).catch(function () { F.pre.etat = 'sans paquet'; });
    }
  } catch (e) { }

  F.budget = budget; F.registre = function () { return REG.map(lit).filter(Boolean); };
})();
