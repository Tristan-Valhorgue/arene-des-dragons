/* colisee.js — v296 : le décor propre à l'Arène 5 contre 5 (classée et partie privée) : un colisée au crépuscule.
   Tout est fait en code (aucun fichier 3D, aucune image neuve) : gradins en arc ouverts côté caméra, mur du podium et pilastres,
   arcade du fond, public en cartes plates, bannières aux couleurs des cinq éléments, braseros. Le ciel du soir et le sol peint
   sont ceux de l'ancien accueil (img/decors/hub-fond.webp, hub-sol.webp), le sol est teinté.
   Branchement : buildEnv('colisee') d'index.html appelle Colisee.salle(pont) ; si le fichier manque ou plante, le jeu garde un monde.
   Rien ici ne touche aux règles, aux durées ni au hasard du combat (aucun Math.random : le hasard du décor est une suite fixe). */
(function () {
  'use strict';
  /* ---------- réglages (tout se règle ici) ---------- */
  const REG = {
    atmo: 'hub',                      // ambiance de moteur_aaa.js empruntée tant qu'il n'a pas de ligne « colisee »
    ouverture: 68, plein: 100,        // degrés de part et d'autre de la caméra : rien avant « ouverture », gradins pleins après « plein »
    rSol: 13.35 * 1.25,               // rayon du sol peint (le même que dans les mondes)
    rPodium: 19.0, hPodium: 2.6,      // mur du podium
    rangs: 7, giron: 1.65, marche: 1.15,   // gradins : nombre de rangs, profondeur, hauteur d'un rang
    hArcade: 7.0, arches: 20,         // arcade du fond : hauteur, nombre d'arches
    /* teinte du sol peint. L'image du sol est ocre : sans correction forte, avec le soleil du soir, le sol sortait orange vif et les
       dragons de feu, orange ou dorés s'y perdaient. Ici il devient une pierre gris-mauve, moyenne : les dragons de feu, dorés, clairs
       et sombres s'en détachent tous (essais : reprise\sols.py, planches reprise\planches\sols_s1_*.jpg) */
    sol: [.30, .42, .90],
    solAttente: [.68, .59, .52],      // teinte de la pierre provisoire, tant que l'image du sol peint n'est pas arrivée (réseau lent)
    ciel: ['#24406e', '#ffb46e', '#5d5a4a'],
    brume: ['#b98f74', .0068],        // couleur et densité du brouillard
    hemi: ['#d9cff0', '#5a4438', .86], soleil: ['#ffe2c8', 1.25, [-.58, .70, .50]], contre: '#ffb890',
    etalonnage: [1.03, 1, .98],
    pierre: '#e4d2b4', pierre2: '#c6b08e', sable: '#a8957c', sable2: '#80705e', bronze: '#3a2b20',
    elements: ['#d8421c', '#2a8fd8', '#4fa62e', '#e8b830', '#7a3fd0'],   // feu, eau, nature, lumière, ombre
    public: [.80, .72, .72],          // teinte du public (cartes plates, non éclairées)
    feux: [146, 214, 180, 112, 248],  // braseros du podium (degrés ; 180 = fond). Les lampes suivent cet ordre
    /* lampes des braseros : nombre voulu selon la qualité (bas, moyen, haut). Jamais plus que ce que le nombre fixe de lumières de
       fluide.js laisse (7 sur ordinateur, 6 sur écran tactile) en gardant « marge » place libre ; « autres » = les lumières que le jeu
       allume de son côté en combat (2 lampes de scène, l'éclair des coups, la lumière des effets). Résultat : 1 lampe sur écran tactile,
       2 sur ordinateur en qualité haute. Une de trop et toutes les matières seraient refabriquées (un gel). */
    lampes: [1, 1, 2], marge: 1, autres: 4,
    lampe: ['#ff9a4a', 1.05, 30],     // couleur, force, portée
    /* ligne du colisée dans la table d'image du lot « rendu » (RDU d'index.html), posée seulement si cette table existe :
       1 partout = la lumière réglée ici est gardée telle quelle ; s:null = soleil du décor ; g = contraste ajouté au téléphone */
    rendu: { h: 1, d: 1, r: 1, e: 1, x: 1, t: 1, c: 1, s: null, hs: .92, hk: .8, g: 1.05 }
  };
  const RAD = Math.PI / 180;
  let EV = null, ETAT = null;
  const _ = c => EV(c);
  /* hasard fixe du décor (jamais Math.random) */
  function suite(g) { let s = g >>> 0 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

  /* ---------- petit assembleur de maillage : positions, normales, uv, couleurs par sommet ---------- */
  function Geo() {
    const P = [], N = [], U = [], C = [], I = [];
    const o = {
      n: () => I.length / 3,
      quad(a, b, c, d, n, uv, cols) {
        const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
        const x = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        const nn = Array.isArray(n[0]) ? n : [n, n, n, n], n0 = nn[0];
        if (Math.hypot(x[0], x[1], x[2]) < 1e-5) return;
        const k = P.length / 3, pts = [a, b, c, d];
        for (let i = 0; i < 4; i++) {
          P.push(pts[i][0], pts[i][1], pts[i][2]); N.push(nn[i][0], nn[i][1], nn[i][2]);
          U.push(uv ? uv[i][0] : 0, uv ? uv[i][1] : 0); const q = cols[i] || cols[0]; C.push(q[0], q[1], q[2]);
        }
        if (x[0] * n0[0] + x[1] * n0[1] + x[2] * n0[2] >= 0) I.push(k, k + 1, k + 2, k, k + 2, k + 3); else I.push(k, k + 2, k + 1, k, k + 3, k + 2);
      },
      tri(a, b, c, n, cols) {
        const k = P.length / 3, pts = [a, b, c];
        for (let i = 0; i < 3; i++) { P.push(pts[i][0], pts[i][1], pts[i][2]); N.push(n[0], n[1], n[2]); U.push(0, 0); const q = cols[i] || cols[0]; C.push(q[0], q[1], q[2]); }
        const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const x = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        if (x[0] * n[0] + x[1] * n[1] + x[2] * n[2] >= 0) I.push(k, k + 1, k + 2); else I.push(k, k + 2, k + 1);
      },
      fin() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
        g.setIndex(I); g.computeBoundingSphere(); return g;
      }
    };
    return o;
  }
  const pol = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
  const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const lis = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /* boîte posée au sol y0, tournée vers le centre : l = largeur (le long du mur), p = profondeur (vers le centre) */
  function boite(G, a, r, y0, l, h, p, col, kBas) {
    const t = [Math.cos(a), 0, -Math.sin(a)], n = [Math.sin(a), 0, Math.cos(a)], c = pol(a, r, y0);
    const pt = (u, v, w) => [c[0] + t[0] * u + n[0] * w, y0 + v, c[2] + t[2] * u + n[2] * w];
    const L = l / 2, D = p / 2, cb = mul(col, kBas == null ? .7 : kBas), ct = col;
    const f = (A, B, Cc, Dd, nn, cc) => G.quad(A, B, Cc, Dd, nn, [[0, y0 / 3.2], [l / 3.2, y0 / 3.2], [l / 3.2, (y0 + h) / 3.2], [0, (y0 + h) / 3.2]], cc);
    f(pt(-L, 0, -D), pt(L, 0, -D), pt(L, h, -D), pt(-L, h, -D), [-n[0], 0, -n[2]], [cb, cb, ct, ct]);   // face tournée vers le centre
    f(pt(-L, 0, D), pt(L, 0, D), pt(L, h, D), pt(-L, h, D), n, [cb, cb, ct, ct]);
    f(pt(-L, 0, -D), pt(-L, 0, D), pt(-L, h, D), pt(-L, h, -D), [-t[0], 0, -t[2]], [mul(cb, .9), mul(cb, .9), mul(ct, .9), mul(ct, .9)]);
    f(pt(L, 0, -D), pt(L, 0, D), pt(L, h, D), pt(L, h, -D), t, [mul(cb, .9), mul(cb, .9), mul(ct, .9), mul(ct, .9)]);
    f(pt(-L, h, -D), pt(L, h, -D), pt(L, h, D), pt(-L, h, D), [0, 1, 0], [ct, ct, ct, ct]);
  }
  /* vasque : tronc de cône ouvert vers le haut */
  function vasque(G, a, r, y0, rb, rh, h, col) {
    const c = pol(a, r, 0), n = 8;
    for (let i = 0; i < n; i++) {
      const u0 = i / n * 2 * Math.PI, u1 = (i + 1) / n * 2 * Math.PI, P = (u, rr, y) => [c[0] + Math.cos(u) * rr, y, c[2] + Math.sin(u) * rr];
      const um = (u0 + u1) / 2;
      G.quad(P(u0, rb, y0), P(u1, rb, y0), P(u1, rh, y0 + h), P(u0, rh, y0 + h), [Math.cos(um), -.4, Math.sin(um)], null, [mul(col, .55), mul(col, .55), col, col]);
      G.tri(P(u0, rh * .8, y0 + h * .62), P(u1, rh * .8, y0 + h * .62), [c[0], y0 + h * .62, c[2]], [0, 1, 0], [[.04, .02, .02], [.04, .02, .02], [.22, .07, .03]]);   // fond de braises sombre : la flamme fait la lumière
    }
  }

  /* ---------- images faites en code (deux, libérées avec leur matière) ---------- */
  function toile(w, h, dessin, rep) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; dessin(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; if (rep) t.wrapS = THREE.RepeatWrapping; return t;
  }
  function imgPublic() {
    /* spectateurs assis, vus de face : tête + épaules (plus larges que hauts, sinon de loin on lit des barres) ; quelques-uns debout, bras levés,
       quelques fanions aux couleurs des éléments. L'image se répète sans couture. */
    return toile(2048, 256, (x, W, H) => {
      const R = suite(4711), habits = ['#a8684a', '#b89466', '#8a5a44', '#c9a676', '#97826c', '#6f6a80', '#a05c46', '#cdb488', '#84775c', '#b3714c', '#66748a', '#96945a', '#e2d4b4', '#7d4c44', '#d9c7a0', '#efe6cf'],
        peaux = ['#dcae8a', '#c4916c', '#9e6c4e', '#ebc4a4', '#80583f'], vifs = REG.elements;
      x.clearRect(0, 0, W, H);
      const rang = (n, dy, ech, sombre) => {
        for (let i = 0; i < n; i++) {
          const debout = R() < .13, cx = (i + .5 + (R() - .5) * .5) * W / n, lw = (84 + R() * 22) * ech, rx = 19 * ech + R() * 3, ry = rx * 1.22,
            hh = ((debout ? 196 : 150) + R() * 26) * ech, top = H - hh + dy, ep = top + ry * 2 + 5 * ech;
          const col = habits[(R() * habits.length) | 0], peau = peaux[(R() * peaux.length) | 0], chev = ['rgba(40,24,16,.9)', 'rgba(96,66,40,.9)', 'rgba(150,120,80,.9)', 'rgba(60,58,62,.9)'][(R() * 4) | 0], fanion = R() < .09 ? vifs[(R() * 5) | 0] : null;
          for (let k = -1; k <= 1; k++) {
            const X = cx + k * W, corps = () => { x.beginPath(); x.moveTo(X - lw / 2, H); x.lineTo(X - lw / 2, ep + 26 * ech); x.quadraticCurveTo(X - lw / 2, ep, X - lw / 4, ep - 3);
              x.lineTo(X + lw / 4, ep - 3); x.quadraticCurveTo(X + lw / 2, ep, X + lw / 2, ep + 26 * ech); x.lineTo(X + lw / 2, H); x.closePath(); };
            x.fillStyle = col; corps(); x.fill();
            const g = x.createLinearGradient(0, ep, 0, H); g.addColorStop(0, 'rgba(255,220,170,.28)'); g.addColorStop(.35, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(24,12,10,.5)'); x.fillStyle = g; corps(); x.fill();
            if (debout) {
              x.strokeStyle = col; x.lineWidth = 15 * ech; x.lineCap = 'round';
              x.beginPath(); x.moveTo(X - lw * .4, ep + 14); x.lineTo(X - lw * .62, top - 6); x.moveTo(X + lw * .4, ep + 14); x.lineTo(X + lw * .66, top + 4); x.stroke();
            }
            if (sombre) { x.fillStyle = 'rgba(26,16,14,.36)'; corps(); x.fill(); }
            x.fillStyle = peau; x.beginPath(); x.ellipse(X, top + ry, rx, ry, 0, 0, 7); x.fill();
            x.fillStyle = chev; x.beginPath(); x.ellipse(X, top + ry * .8, rx * 1.05, ry * .86, 0, Math.PI * 1.02, Math.PI * 1.98); x.fill();
            if (sombre) { x.fillStyle = 'rgba(26,16,14,.36)'; x.beginPath(); x.ellipse(X, top + ry, rx * 1.05, ry * 1.02, 0, 0, 7); x.fill(); }
            if (fanion && !sombre) {
              x.strokeStyle = '#4a3a2c'; x.lineWidth = 4; x.beginPath(); x.moveTo(X + lw * .42, ep + 30); x.lineTo(X + lw * .42, top - 34); x.stroke();
              x.fillStyle = fanion; x.beginPath(); x.moveTo(X + lw * .42, top - 34); x.lineTo(X + lw * .42 + 44, top - 20); x.lineTo(X + lw * .42, top - 4); x.closePath(); x.fill();
            }
          }
        }
      };
      rang(19, -26, .86, 1); rang(17, 0, 1, 0);
    }, 1);
  }
  function imgPierre() {
    const t = toile(256, 256, (x, W, H) => {
      const R = suite(53);
      x.fillStyle = '#8f7f6c'; x.fillRect(0, 0, W, H);
      for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) {
        const k = .84 + R() * .16, xx = i * 128 + (j % 2) * 64, y = j * 64;
        x.fillStyle = 'rgb(' + [(255 * k) | 0, (250 * k) | 0, (242 * k) | 0].join(',') + ')'; x.fillRect(xx + 2, y + 2, 124, 60);
        x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(xx + 2, y + 2, 124, 5); x.fillStyle = 'rgba(70,50,36,.16)'; x.fillRect(xx + 2, y + 54, 124, 8);
        for (let n = 0; n < 5; n++) { x.fillStyle = 'rgba(90,70,50,' + (.05 + R() * .07) + ')'; x.fillRect(xx + 6 + R() * 100, y + 6 + R() * 44, 6 + R() * 22, 3 + R() * 6); }
      }
    }, 1); t.wrapT = THREE.RepeatWrapping; return t;
  }
  function imgArcade() {
    return toile(256, 512, (x, W, H) => {
      const R = suite(977);
      x.fillStyle = '#c9b391'; x.fillRect(0, 0, W, H);
      for (let j = 0; j < 16; j++) for (let i = -1; i < 5; i++) {   // appareil de pierre
        const y = j * 32, xx = i * 64 + (j % 2) * 32, k = .86 + R() * .2;
        x.fillStyle = 'rgba(' + [(214 * k) | 0, (190 * k) | 0, (152 * k) | 0].join(',') + ',1)'; x.fillRect(xx + 1, y + 1, 62, 30);
      }
      x.fillStyle = 'rgba(60,40,26,.5)'; for (let j = 0; j <= 16; j++) x.fillRect(0, j * 32, W, 2);
      /* attique : bandeau et petite baie carrée */
      x.fillStyle = '#e2cfab'; x.fillRect(0, 96, W, 16); x.fillStyle = '#8a7458'; x.fillRect(0, 112, W, 5);
      x.fillStyle = '#e8d6b2'; x.fillRect(0, 0, W, 14); x.fillStyle = '#7d684e'; x.fillRect(0, 14, W, 5);
      x.clearRect(W / 2 - 22, 38, 44, 44);
      x.strokeStyle = '#8a7458'; x.lineWidth = 5; x.strokeRect(W / 2 - 24, 36, 48, 48);
      /* l'arche : claveaux puis le vide */
      const cx = W / 2, r = 76, yc = 236;
      x.fillStyle = '#e6d3ae'; x.beginPath(); x.arc(cx, yc, r + 16, Math.PI, 0); x.lineTo(cx + r + 16, H); x.lineTo(cx - r - 16, H); x.closePath(); x.fill();
      x.strokeStyle = 'rgba(90,66,44,.55)'; x.lineWidth = 2; for (let i = 0; i <= 10; i++) { const u = Math.PI + i * Math.PI / 10; x.beginPath(); x.moveTo(cx + Math.cos(u) * r, yc + Math.sin(u) * r); x.lineTo(cx + Math.cos(u) * (r + 16), yc + Math.sin(u) * (r + 16)); x.stroke(); }
      x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(cx, yc, r, Math.PI, 0); x.lineTo(cx + r, H); x.lineTo(cx - r, H); x.closePath(); x.fill(); x.globalCompositeOperation = 'source-over';
      x.fillStyle = '#d9c39c'; x.fillRect(cx - 9, yc - r - 22, 18, 24);   // clef
      x.fillStyle = '#e2cfab'; x.fillRect(0, yc - 4, cx - r, 12); x.fillRect(cx + r, yc - 4, cx - r, 12);   // impostes
    }, 1);
  }

  /* ---------- la salle ---------- */
  function salle(ev) {
    if (ev) EV = ev; if (!EV || !window.THREE) return false;
    try {
      const T3 = _('T3'), clr = _('clr'), skyMat = _('skyMat'), iblRT = _('iblRT'), FX = _('FX'), WIND = _('WIND'), ptUpload = _('ptUpload'),
        THEMES = _('THEMES'), rockMaps = _('rockMaps'), glowT = _('glowT'), HK = _('HK'), q = _('QL') | 0;
      const Ev = T3.env, sc = T3.scene, C = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
      const B = THEMES.hub, T = Object.assign({}, B, {
        sky: REG.ciel, fog: REG.brume[0], fd: REG.brume[1], hemi: REG.hemi, dl: [REG.soleil[0], REG.soleil[1]], rim: REG.contre,
        g: { g: B.g.g, ring: '#ffd27a' }
      });
      clr(Ev); Ev.rotation.y = 0; T3.envAnim = []; T3.envName = 'colisee'; T3.theme = T;
      const an = f => T3.envAnim.push(f), put = (g, m) => { const o = new THREE.Mesh(g, m); Ev.add(o); return o; };
      /* lumière, brouillard, ciel du soir */
      sc.fog = new THREE.FogExp2(T.fog, T.fd); sc.fog.color.convertLinearToSRGB(); sc.background = sc.fog.color.clone();
      T3.hemi.color.set(T.hemi[0]); T3.hemi.groundColor.set(T.hemi[1]); T3.hemi.intensity = T.hemi[2] * HK;
      T3.dl.color.set(T.dl[0]); T3.dl.intensity = T.dl[1]; T3.lb = { h: T.hemi[2] * HK, d: T.dl[1] }; T3.rim.color.set(T.rim);
      T3.dl.position.set(REG.soleil[2][0], REG.soleil[2][1], REG.soleil[2][2]).normalize().multiplyScalar(30);
      const sky = skyMat(T); put(new THREE.SphereGeometry(190, 24, 14), sky);
      if (window.Decor) Decor.fond(Ev, 'hub', T, B);
      if (window.MoteurAAA) try { MoteurAAA.onEnv(REG.atmo); } catch (e) { }
      /* si la table d'image par décor existe (lot « rendu »), le colisée y déclare sa ligne ; sans elle il recevrait celle de la Nuit */
      try { const R = _("typeof RDU==='object'?RDU:null"); if (R && !R.colisee) { R.colisee = Object.assign({}, REG.rendu); if (window.EXPOD) window.EXPOD.colisee = REG.rendu.x; } } catch (e) { }
      an((t, dt) => { sky.uniforms.uT.value = t; WIND.value = t; if (T3.fl) T3.fl.intensity *= Math.exp(-dt * .007); ptUpload(dt); });
      try { const rt = iblRT(sky, T.ibl); if (T3.envRT) T3.envRT.dispose(); T3.envRT = rt; sc.environment = rt.texture; } catch (e) { sc.environment = null; }
      if (FX.comp) FX.comp.uniforms.uG.value.fromArray(REG.etalonnage);

      const rk = rockMaps(), PI = Math.PI, A0 = REG.ouverture * RAD, A1 = REG.plein * RAD, RP = REG.rPodium, HP = REG.hPodium, NR = REG.rangs,
        GI = REG.giron, MA = REG.marche, R0 = RP + .55, RF = R0 + NR * GI, YT = HP + NR * MA, RA = RF + .3, HA = REG.hArcade;
      const fa = a => lis(A0, A1, Math.abs(a > PI ? a - 2 * PI : a)), hp = a => HP * (.5 + .5 * fa(a));
      const NS = 60, pas = (2 * PI - 2 * A0) / NS, ang = i => A0 + i * pas;
      const P1 = C(REG.pierre), P2 = C(REG.pierre2), SA = C(REG.sable), SA2 = C(REG.sable2), BZ = C(REG.bronze);

      /* --- 1) toute la maçonnerie en UN maillage : sol de sable, bordure, podium, gradins, pilastres, corniche, socles, vasques --- */
      const G = Geo();
      {   // sable : trois couronnes, de plus en plus sombres vers le large
        const rs = [REG.rSol - .2, RP, 46, 170], cs = [mul(SA, 1.05), SA, mix(SA, SA2, .7), SA2], n = 40;
        for (let b = 0; b < 3; b++) for (let i = 0; i < n; i++) {
          const a0 = i / n * 2 * PI, a1 = (i + 1) / n * 2 * PI, p = [pol(a0, rs[b], 0), pol(a1, rs[b], 0), pol(a1, rs[b + 1], 0), pol(a0, rs[b + 1], 0)];
          G.quad(p[0], p[1], p[2], p[3], [0, 1, 0], p.map(v => [v[0] / 6, v[2] / 6]), [cs[b], cs[b], cs[b + 1], cs[b + 1]]);
        }
      }
      {   // bordure basse autour du sol peint (18 cm : rien de haut devant la caméra)
        const n = 64, r0 = REG.rSol + .06, r1 = r0 + .42, h = .18, c = mul(P1, .92), cb = mul(P1, .6);
        for (let i = 0; i < n; i++) {
          const a0 = i / n * 2 * PI, a1 = (i + 1) / n * 2 * PI, ni = a => [-Math.sin(a), 0, -Math.cos(a)], no = a => [Math.sin(a), 0, Math.cos(a)];
          G.quad(pol(a0, r0, 0), pol(a1, r0, 0), pol(a1, r0, h), pol(a0, r0, h), [ni(a0), ni(a1), ni(a1), ni(a0)], null, [cb, cb, c, c]);
          G.quad(pol(a0, r0, h), pol(a1, r0, h), pol(a1, r1, h), pol(a0, r1, h), [0, 1, 0], [[a0 * 5, 0], [a1 * 5, 0], [a1 * 5, .2], [a0 * 5, .2]], [c, c, c, c]);
          G.quad(pol(a0, r1, 0), pol(a1, r1, 0), pol(a1, r1, h), pol(a0, r1, h), [no(a0), no(a1), no(a1), no(a0)], null, [cb, cb, c, c]);
        }
      }
      /* profil des gradins à l'angle a : [rayon, hauteur, clarté] ; ils s'abaissent vers les deux bouts de l'arc */
      const profil = a => {
        const f = fa(a), h0 = hp(a), L = [[RP, 0, .62], [RP, h0, 1], [R0, h0, .8]];
        for (let k = 0; k < NR; k++) { const y = h0 + (k + 1) * MA * f; L.push([R0 + k * GI, y, 1.02 - (k % 2) * .05], [R0 + (k + 1) * GI, y, .72]); }
        const y = h0 + NR * MA * f; L.push([RF, y + 1.05, .95], [RF + .7, y + 1.05, .8]); return L;
      };
      for (let i = 0; i < NS; i++) {
        const a0 = ang(i), a1 = ang(i + 1), p0 = profil(a0), p1 = profil(a1);
        for (let j = 0; j < p0.length - 1; j++) {
          const dr = p0[j + 1][0] - p0[j][0], dy = (p0[j + 1][1] - p0[j][1] + p1[j + 1][1] - p1[j][1]) / 2, l = Math.hypot(dr, dy) || 1, nr = -dy / l, ny = dr / l;
          const riser = dr === 0, base = j === 0 ? P2 : (riser ? P1 : P2);
          const c0 = mul(base, p0[j][2]), c1 = mul(base, p0[j + 1][2]);
          const v0 = riser ? p0[j][1] / 3.2 : p0[j][0] / 3.2, v1 = riser ? p0[j + 1][1] / 3.2 : p0[j + 1][0] / 3.2;
          G.quad(pol(a0, p0[j][0], p0[j][1]), pol(a1, p1[j][0], p1[j][1]), pol(a1, p1[j + 1][0], p1[j + 1][1]), pol(a0, p0[j + 1][0], p0[j + 1][1]),
            [[Math.sin(a0) * nr, ny, Math.cos(a0) * nr], [Math.sin(a1) * nr, ny, Math.cos(a1) * nr], [Math.sin(a1) * nr, ny, Math.cos(a1) * nr], [Math.sin(a0) * nr, ny, Math.cos(a0) * nr]],
            [[a0 * 4.4, v0], [a1 * 4.4, v0], [a1 * 4.4, v1], [a0 * 4.4, v1]], [c0, c0, c1, c1]);
        }
        if (i % 2 === 0 && i > 0) boite(G, a0, RP - .13, 0, .7, hp(a0) + .02, .28, mul(P1, .98), .6); boite(G, a0, RP - .16, 0, .86, .32, .36, mul(P1, .9), .7);   // pilastres du podium
      }
      [A0, 2 * PI - A0].forEach((a, s) => {   // les deux bouts de l'arc : un mur de bout et un pylône à brasero
        const p = profil(a), t = s ? [Math.cos(a), 0, -Math.sin(a)] : [-Math.cos(a), 0, Math.sin(a)];
        for (let j = 1; j < p.length - 1; j++) G.quad(pol(a, p[j][0], 0), pol(a, p[j + 1][0], 0), pol(a, p[j + 1][0], p[j + 1][1]), pol(a, p[j][0], p[j][1]), t, null, [mul(P2, .6), mul(P2, .6), mul(P1, .95), mul(P1, .95)]);
        boite(G, a, RP + 1.1, 0, 2.5, 2.7, 2.5, P1, .6); boite(G, a, RP + 1.1, 2.7, 2.9, .3, 2.9, mul(P1, 1.05), .85);
        vasque(G, a, RP + 1.1, 3.0, .38, .95, .5, BZ);
      });
      /* corniche de l'arcade, piles de bout, mâts */
      for (let i = 0; i < NS; i++) {
        const a0 = ang(i), a1 = ang(i + 1); if (fa(a0) < .999 || fa(a1) < .999) continue;
        const y = YT + HA, c = mul(P1, 1.02), ni = a => [-Math.sin(a), 0, -Math.cos(a)];
        G.quad(pol(a0, RA - .3, y), pol(a1, RA - .3, y), pol(a1, RA - .3, y + .4), pol(a0, RA - .3, y + .4), [ni(a0), ni(a1), ni(a1), ni(a0)], [[a0 * 4.4, 0], [a1 * 4.4, 0], [a1 * 4.4, .12], [a0 * 4.4, .12]], [mul(c, .7), mul(c, .7), c, c]);
        G.quad(pol(a0, RA - .3, y + .4), pol(a1, RA - .3, y + .4), pol(a1, RA + .4, y + .4), pol(a0, RA + .4, y + .4), [0, 1, 0], null, [c, c, c, c]);
        G.quad(pol(a0, RA - .3, y), pol(a1, RA - .3, y), pol(a1, RA, y), pol(a0, RA, y), [0, -1, 0], null, [mul(c, .5), mul(c, .5), mul(c, .5), mul(c, .5)]);
      }
      /* l'arcade couvre l'arc où les gradins sont pleins : NA arches entre AD et 2π-AD (alignées sur les segments) */
      const iD = Math.ceil((A1 - A0) / pas - 1e-6), AD = ang(iD), AF = ang(NS - iD), NA = REG.arches, pa = (AF - AD) / NA, hpF = HP;
      [AD, AF].forEach(a => boite(G, a, RA, YT, 1.7, HA, 1.3, P1, .7));
      /* braseros du podium : socle + vasque */
      const feux = REG.feux.map(d => d * RAD), yFeu = hpF + .55 + .34;
      feux.forEach(a => { boite(G, a, RP + .27, hpF, .62, .55, .5, mul(P1, .95), .7); vasque(G, a, RP + .27, hpF + .55, .2, .52, .34, BZ); });
      for (let k = 0; k <= NA; k += 2) boite(G, AD + k * pa, RA, YT + HA + .4, .13, 2.7, .13, mul(BZ, 1.2), .9);   // mâts des fanions
      const tP = imgPierre(), mPierre = new THREE.MeshStandardMaterial({ map: tP, normalMap: rk.nrm, normalScale: new THREE.Vector2(.5, .5), vertexColors: true, roughness: .92, metalness: 0, envMapIntensity: .35 });
      mPierre.addEventListener('dispose', () => tP.dispose());
      const murs = put(G.fin(), mPierre); murs.receiveShadow = true; murs.name = 'colisee-pierre';

      /* --- 2) le sol peint de l'arène (celui de l'ancien accueil), teinté une fois, et son liseré --- */
      const mSol = new THREE.MeshStandardMaterial({ map: rk.col, normalMap: rk.nrm, normalScale: new THREE.Vector2(1.3, 1.3), roughness: .78, metalness: .02, envMapIntensity: .6 });
      mSol.color.setRGB(REG.solAttente[0], REG.solAttente[1], REG.solAttente[2]);
      const fl = put(new THREE.CircleGeometry(REG.rSol, 72), mSol); fl.position.y = .02; fl.rotation.x = -PI / 2; fl.receiveShadow = true;
      const teinte = () => mSol.color.setRGB(REG.sol[0], REG.sol[1], REG.sol[2]), map0 = mSol.map;
      if (window.Decor) Decor.sol(fl, 'hub', REG.sol);
      if (mSol.map !== map0) teinte(); else { const guet = () => { if (mSol.map !== map0) { teinte(); const k = T3.envAnim.indexOf(guet); if (k >= 0) T3.envAnim.splice(k, 1); } }; an(guet); }
      const rg = put(new THREE.RingGeometry(12.25 * 1.25, 12.25 * 1.25 + .17, 96), new THREE.MeshBasicMaterial({ toneMapped: false, color: T.g.ring, transparent: true, opacity: .5 }));
      rg.position.y = .035; rg.rotation.x = -PI / 2;

      /* --- 3) l'arcade du fond : une bande, une image à trous --- */
      {
        const g = Geo(), ni = a => [-Math.sin(a), 0, -Math.cos(a)], w = [1, 1, 1], b = [.62, .6, .6];
        for (let i = iD; i < NS - iD; i++) {
          const a0 = ang(i), a1 = ang(i + 1), u0 = (a0 - AD) / pa, u1 = (a1 - AD) / pa;
          g.quad(pol(a0, RA, YT), pol(a1, RA, YT), pol(a1, RA, YT + HA), pol(a0, RA, YT + HA), [ni(a0), ni(a1), ni(a1), ni(a0)], [[u0, 0], [u1, 0], [u1, 1], [u0, 1]], [b, b, w, w]);
        }
        const t = imgArcade(), m = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, alphaTest: .5, side: THREE.DoubleSide, roughness: .95, metalness: 0, envMapIntensity: .3 });
        m.addEventListener('dispose', () => t.dispose()); put(g.fin(), m).name = 'colisee-arcade';
      }

      /* --- 4) le public : cartes plates debout sur chaque rang, deux maillages qui se balancent à contretemps --- */
      const foule = [];
      {
        const t = imgPublic(), gs = [Geo(), Geo()], R = suite(31), w = [1, 1, 1];
        for (let k = 0; k < NR; k++) {
          const r = R0 + k * GI + .85, ph = R(), g = gs[k % 2], ni = a => [-Math.sin(a), 0, -Math.cos(a)], sh = mul(w, .82 + .18 * k / NR);
          for (let i = 1; i < NS - 1; i++) {
            const a0 = ang(i), a1 = ang(i + 1), y0 = hp(a0) + (k + 1) * MA * fa(a0), y1 = hp(a1) + (k + 1) * MA * fa(a1), u0 = a0 * r / 12.5 + ph, u1 = a1 * r / 12.5 + ph, h = 1.3;
            g.quad(pol(a0, r, y0), pol(a1, r, y1), pol(a1, r, y1 + h), pol(a0, r, y0 + h), [ni(a0), ni(a1), ni(a1), ni(a0)], [[u0, 0], [u1, 0], [u1, 1], [u0, 1]], [mul(sh, .8), mul(sh, .8), sh, sh]);
          }
        }
        const m = new THREE.MeshBasicMaterial({ map: t, vertexColors: true, alphaTest: .5 }); m.color.setRGB(REG.public[0], REG.public[1], REG.public[2]);
        m.addEventListener('dispose', () => t.dispose());
        gs.forEach((g, i) => { const o = put(g.fin(), m); o.name = 'colisee-public'; foule.push(o); });
      }

      /* --- 5) bannières aux couleurs des cinq éléments : podium, piles de l'arcade, fanions des mâts (un maillage) --- */
      {
        const g = Geo(), EL = REG.elements.map(C), or = C('#f2cf7a');
        const banniere = (a, r, yh, l, h, col) => {   // pendue contre un mur, pointe en bas, losange clair au milieu
          const t = [Math.cos(a), 0, -Math.sin(a)], n = [-Math.sin(a), 0, -Math.cos(a)], c = pol(a, r, 0), pt = (u, y, d) => [c[0] + t[0] * u + n[0] * (d || 0), y, c[2] + t[2] * u + n[2] * (d || 0)];
          col = mul(col, .86); const L = l / 2, cb = mul(col, .6), cl = mix(col, or, .55);
          g.quad(pt(-L, yh - h * .78), pt(L, yh - h * .78), pt(L, yh), pt(-L, yh), n, null, [cb, cb, col, col]);
          g.tri(pt(-L, yh - h * .78), pt(0, yh - h * .9), pt(-L, yh - h), n, [cb, cb, mul(cb, .9)]); g.tri(pt(L, yh - h * .78), pt(L, yh - h), pt(0, yh - h * .9), n, [cb, mul(cb, .9), cb]);
          g.tri(pt(-L, yh - h * .78), pt(L, yh - h * .78), pt(0, yh - h * .9), n, [cb, cb, cb]);
          g.quad(pt(-L, yh), pt(L, yh), pt(L, yh + .1), pt(-L, yh + .1), n, null, [or, or, or, or]);   // tringle dorée
          const s = l * .26, ym = yh - h * .4;
          g.quad(pt(0, ym - s * 1.3, .03), pt(s, ym, .03), pt(0, ym + s * 1.3, .03), pt(-s, ym, .03), n, null, [cl, cl, mix(cl, or, .5), cl]);
        };
        let e = 0;
        for (let i = iD; i < NS - iD; i++) if (i % 2) banniere(ang(i), RP - .07, HP - .28, 1.5, 1.95, EL[e++ % 5]);          // podium : une travée sur deux… entre deux pilastres
        for (let k = 1; k < NA; k += 2) banniere(AD + k * pa, RA - .1, YT + HA * .63, .95, 3.4, EL[e++ % 5]);          // piles de l'arcade
        for (let k = 0; k <= NA; k += 2) {                                                                              // fanions
          const a = AD + k * pa, col = EL[(k / 2) % 5], y = YT + HA + 3.05, t = [Math.cos(a), 0, -Math.sin(a)], c = pol(a, RA, 0), n = [-Math.sin(a), 0, -Math.cos(a)];
          g.tri([c[0], y, c[2]], [c[0], y - .95, c[2]], [c[0] + t[0] * 1.9, y - .55, c[2] + t[2] * 1.9], n, [col, mul(col, .75), mul(col, .85)]);
        }
        put(g.fin(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })).name = 'colisee-bannieres';
      }

      /* --- 6) flammes des braseros (lueurs additives) et lampes --- */
      const flammes = [];
      {
        const gl = glowT(), oc = C('#ff7a1a'), jc = C('#ffd98a');
        const lot = (L, y0, s) => {
          const g = Geo();
          L.forEach(([a, r]) => {
            const c = pol(a, r, 0), t = [Math.cos(a), 0, -Math.sin(a)], n = [Math.sin(a), 0, Math.cos(a)];
            [[1.5 * s, 2.9 * s, .75 * s, oc], [.7 * s, 1.5 * s, .42 * s, jc]].forEach(([l, h, yc, col]) => [t, n].forEach(d => {
              const p = (u, y) => [c[0] + d[0] * u, y, c[2] + d[2] * u];
              g.quad(p(-l, yc - h / 2), p(l, yc - h / 2), p(l, yc + h / 2), p(-l, yc + h / 2), [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [col, col, col, col]);
            }));
          });
          const m = new THREE.MeshBasicMaterial({ map: gl, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
          const o = put(g.fin(), m); o.position.y = y0; o.renderOrder = 3; o.name = 'colisee-flammes'; flammes.push(o);
        };
        lot(feux.slice(0, 3).map(a => [a, RP + .27]), yFeu, 1);
        lot(feux.slice(3).map(a => [a, RP + .27]), yFeu, 1);
        lot([[A0, RP + 1.1], [2 * PI - A0, RP + 1.1]], 3.5, 1.7);
      }
      /* les lampes naissent cachées : à la première image, animer() en allume autant que le budget de lumières le permet (voir REG.lampes) */
      const lampes = [];
      for (let i = 0; i < Math.min(REG.lampes[Math.max(0, Math.min(2, q))], feux.length); i++) {
        const L = new THREE.PointLight(REG.lampe[0], 0, REG.lampe[2], 1.5); L.visible = false; Ev.add(L); lampes.push(L);
      }
      ETAT = { foule, flammes, lampes, f0: REG.lampe[1], sc, n: -1, pos: i => pol(lampes.length && ETAT.n === 1 ? PI : feux[i], RP - 1.3, yFeu + .9) };
      an((t, dt) => animer(t, dt));
      return true;
    } catch (e) { console.warn('colisee', e); ETAT = null; return false; }
  }
  /* le public se balance, les flammes et les lampes vacillent (aucune couleur de matière n'est réécrite : l'assombrissement des attaques reste maître) */
  function animer(t) {
    const E = ETAT; if (!E) return;
    if (E.n < 0) {   // première image : combien de lampes le budget de lumières laisse-t-il ?
      let n = E.lampes.length;
      try {
        const F = window.Fluide;
        if (F && !F.off && F.K) {
          const vue = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; }; let autres = 0;
          E.sc.traverse(o => { if (o.isPointLight && !o.__flPad && E.lampes.indexOf(o) < 0 && vue(o)) autres++; });
          n = Math.min(n, F.K - REG.marge - Math.max(autres, REG.autres));
        }
      } catch (e) { }
      E.n = n = Math.max(0, n);
      E.lampes.forEach((L, i) => { const p = E.pos(i); L.position.set(p[0], p[1], p[2]); L.visible = i < n; });
    }
    E.foule.forEach((o, i) => { o.position.y = Math.sin(t * 2.3 + i * 2.1) * .045 + Math.sin(t * .7 + i) * .02; });
    E.flammes.forEach((o, i) => { const k = window.VieLum&&VieLum.on?.87+.13*VieLum.feu(t,i*1.9):.86 + .14 * Math.sin(t * 9.1 + i * 1.9) * Math.sin(t * 5.3 + i * .7) + .06 * Math.sin(t * 17 + i * 3); o.scale.y = k; o.material.opacity = .78 + .22 * (k - .8) / .26; });
    E.lampes.forEach((L, i) => { if (L.visible) L.intensity = E.f0 * (.9 + .1 * Math.sin(t * 8.3 + i * 2.4) + .05 * Math.sin(t * 13.7 + i)); });
  }
  /* tout rendre (le jeu le fait aussi de lui-même en changeant de décor : clr() du groupe du décor) */
  function liberer() {
    try { if (EV) { const T3 = _('T3'); if (T3 && T3.envName === 'colisee') { _('clr')(T3.env); T3.envAnim = []; T3.envName = ''; } } } catch (e) { }
    ETAT = null;
  }
  window.Colisee = { salle, construire: salle, animer, liberer, REG, etat: () => ETAT };
})();
