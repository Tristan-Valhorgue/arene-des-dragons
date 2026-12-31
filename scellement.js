/* Arène des Dragons — scellement.js (v290) : la scène du Scellement d'Abysmalis, à la fin du Prologue (window.Scellement).
   Demande du propriétaire : « rallonge un peu la scène du scellement, fais une vraie animation ».

   Appelée par triggerAbysmalisSeal() d'onboarding_rework.js :   await Scellement.joue({ J, G, st })
   (J = l'accès aux variables du grand script, G = le combat du Prologue). La promesse est TOUJOURS résolue, jamais rejetée.

   Le film (12,1 s en temps réel, quelle que soit la vitesse ×1 / ×2 / ×3 du jeu) :
     0,0  le décor s'assombrit (OmbreMoteur.nuit + un voile au sol), l'interface se range d'un coup, plan large ;
          0,3 bandeau « PAR LES CINQ ÉLÉMENTS » ; le sceau se trace au sol (double cercle, graduations, écriture)
     1,3  toutes les 0,55 s un Fondateur s'élève (chacun à sa hauteur) et projette son rayon (feu, eau, nature, lumière,
          ombre) qui reste allumé ; à chaque rayon sa rune s'allume et une branche de l'étoile se dessine
     4,2  les cinq rayons montent se rejoindre en un astre d'or au-dessus d'Abysmalis ; cinq chaînes, chacune de la couleur
          de sa rune, partent des glyphes et s'enroulent sur lui ; il se débat (cinq soubresauts de plus en plus forts)
     6,8  le sceau tourne, le Puits noir s'ouvre, les chaînes tendues tirent Abysmalis vers le bas, lentement ;
          sa tête passe sous le sol vers 9,1 s, une griffe dépasse encore, puis est happée
     9,3  le Puits se referme d'un coup : éclair, colonne d'or, deux ondes de choc, couronne d'étincelles ; le sceau reste
          gravé, incandescent, les cinq runes allumées, des braises montent ; 9,55 bandeau « ABYSMALIS EST SCELLÉ »
    10,6  retour au calme : la lumière revient, plan large sans texte          12,1  fin (le Prologue reprend la main)

   Règles tenues : aucune lumière ajoutée ou retirée (fluide.js) ; matières simples qui s'éclairent seules (MeshBasicMaterial,
   SpriteMaterial, PointsMaterial), textures dessinées au canevas (256 px au plus) ; tout ce qui est créé est retiré et libéré à
   la fin, même si la scène est coupée (combat quitté, erreur, « Passer le Prologue ») ; garde de temps absolue (15 s réelles).
   « Passer le Prologue » : confirmé AVANT la scène -> version courte (≈ 3,6 s : la fin seulement) ; confirmé PENDANT -> saut à
   la fermeture du Puits.   Réglages : Scellement.TF (temps forts), Scellement.etat (compteurs de contrôle). */
(function () {
  'use strict';
  if (window.Scellement) return;

  const ORDRE = ['feu', 'eau', 'nature', 'lumiere', 'ombre'];
  const COUL = ['#ff6a2a', '#38bdf8', '#4ade80', '#ffd166', '#c084fc'];
  /* temps forts, en secondes */
  const TF = { rayons: 1.3, pas: 0.55, astre: 4.2, chaines: 4.4, descente: 6.8, ferme: 9.3, bandeau2: 9.55, calme: 10.6, fin: 12.1, finCourte: 11.4, court: 7.8 };
  const SOUB = [4.85, 5.25, 5.65, 6.05, 6.42], FSOUB = [.55, .68, .8, .9, 1];   // les cinq soubresauts et leur force
  const LEVE = [.9, 1.7, 2.5, 1.5, 2.3];                                        // hauteur de vol de chaque Fondateur : cinq rayons distincts
  const QUEUE = 900, GARDE = 15000;
  const PI = Math.PI, TAU = PI * 2, A0 = PI;                                    // A0 : la pointe de l'étoile (rune du feu) vise les Fondateurs
  const c01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const smo = x => { x = c01(x); return x * x * (3 - 2 * x); };
  const eOut = x => { x = c01(x); return 1 - (1 - x) * (1 - x); };
  const eBack = x => { x = c01(x); const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const lerp = (a, b, k) => a + (b - a) * k;
  const ETAT = { jouees: 0, crees: 0, liberes: 0, active: false, derniere: null };
  let ACT = null, STYLE = false;

  function style() {
    if (STYLE) return; STYLE = true;
    try {
      const s = document.createElement('style'); s.id = 'scel-css';
      s.textContent = 'body.scel #hud,body.scel #efx{opacity:0!important}body.scel #hud,body.scel .top,body.scel .logbox,body.scel .act,body.scel::before{transition:none!important}' +
        'body.scel #onb-pro-banner,body.scel .tobtn,body.scel .topan,body.scel .bhp{display:none!important}' +
        'body.scel .cast.ult{top:12%}body.scel .cast.ult.long{top:12%}html.short body.scel .cast.ult,html.short body.scel .cast.ult.long{top:11%}' +
        '#scel-eclair{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}';
      document.head.appendChild(s);
    } catch (e) { }
  }

  /* ------------------------------------------------------------------ textures dessinées au canevas (256 px au plus)
     Toutes blanches (la couleur vient de la matière), sauf la griffe (couleurs écrites en valeurs « linéaires »). */
  function canevas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }
  function hasard(g) { let s = g; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  function dSceau(x) {   // double cercle, graduations, écriture runique, cercle du cœur
    const rnd = hasard(7);
    x.translate(128, 128); x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineCap = 'round'; x.shadowColor = 'rgba(255,255,255,.9)'; x.shadowBlur = 5;
    const circ = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); };
    circ(118, 5.5); circ(101, 3.6); circ(47, 3.4); circ(40, 1.8);
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * TAU, l = i % 5 === 0 ? 10 : 5; x.lineWidth = i % 5 === 0 ? 3.4 : 2;
      x.beginPath(); x.moveTo(Math.cos(a) * 101, Math.sin(a) * 101); x.lineTo(Math.cos(a) * (101 - l), Math.sin(a) * (101 - l)); x.stroke();
    }
    for (let i = 0; i < 30; i++) {
      x.save(); x.rotate((i + .5) / 30 * TAU); x.translate(0, -109.5); x.lineWidth = 2.6; x.beginPath();
      x.moveTo(-3 + rnd() * 2, -5); x.lineTo(-3 + rnd() * 6, 5);
      const k = 1 + (rnd() * 3 | 0);
      for (let j = 0; j < k; j++) { x.moveTo(-3 + rnd() * 6, -5 + rnd() * 10); x.lineTo(-3 + rnd() * 6, -5 + rnd() * 10); }
      x.stroke(); x.restore();
    }
    for (let i = 0; i < 5; i++) {
      const a = PI / 2 + (i + .5) * TAU / 5; x.lineWidth = 2;
      x.beginPath(); x.moveTo(Math.cos(a) * 47, Math.sin(a) * 47); x.lineTo(Math.cos(a) * 101, Math.sin(a) * 101); x.stroke();
      x.lineWidth = 2.2; x.beginPath(); x.arc(Math.cos(a) * 74, Math.sin(a) * 74, 7, 0, TAU); x.stroke();
    }
  }
  function dSpirale(x) {   // les bras du tourbillon (sans couronne claire au bord)
    x.translate(128, 128); x.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      const a0 = k / 6 * TAU;
      for (let j = 0; j < 56; j++) {
        const q = j / 56, q2 = (j + 1) / 56, r = 4 + q * 120, r2 = 4 + q2 * 120, a = a0 + q * 4.6, a2 = a0 + q2 * 4.6;
        x.strokeStyle = 'rgba(255,255,255,' + (0.9 * Math.sin(Math.pow(q, .7) * PI)).toFixed(3) + ')'; x.lineWidth = 2 + 13 * q * (1 - q) * 2;
        x.beginPath(); x.moveTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2); x.stroke();
      }
    }
  }
  function dRayon(x) {   // 64 de large (travers du rayon : une gaine douce) × 256 de long (défile)
    const rnd = hasard(11), g = x.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.2, 'rgba(255,255,255,.3)'); g.addColorStop(.5, 'rgba(255,255,255,1)');
    g.addColorStop(.8, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 256);
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 30; i++) {
      const px = rnd() * 64, py = rnd() * 256, l = 30 + rnd() * 90, w = 1.5 + rnd() * 4;
      x.fillStyle = 'rgba(0,0,0,' + (.14 + rnd() * .28).toFixed(3) + ')'; x.fillRect(px, py, w, l); x.fillRect(px, py - 256, w, l);
    }
  }
  function dChaine(x) {  // 128 × 64, se répète : un maillon ovale de face puis un maillon de chant (une barre)
    x.strokeStyle = '#fff'; x.lineCap = 'round'; x.shadowColor = 'rgba(255,255,255,.8)'; x.shadowBlur = 3;
    for (const d of [-128, 0, 128]) {
      x.lineWidth = 10; x.beginPath(); x.ellipse(38 + d, 32, 30, 20, 0, 0, TAU); x.stroke();
      x.lineWidth = 12; x.beginPath(); x.moveTo(66 + d, 32); x.lineTo(138 + d, 32); x.stroke();
    }
  }
  function dGriffe(x) {  // 128 × 128 : un avant-bras et une main griffue, noirs, cernés de rouge
    const P = new Path2D();
    P.moveTo(50, 128); P.quadraticCurveTo(52, 100, 47, 84); P.quadraticCurveTo(38, 76, 36, 62);                  // avant-bras, bord gauche, paume
    P.quadraticCurveTo(22, 50, 14, 28); P.quadraticCurveTo(26, 40, 43, 54);                                        // pouce (griffe 1)
    P.quadraticCurveTo(40, 30, 44, 6); P.quadraticCurveTo(50, 28, 55, 50);                                         // griffe 2
    P.quadraticCurveTo(60, 24, 70, 2); P.quadraticCurveTo(71, 28, 68, 50);                                         // griffe 3
    P.quadraticCurveTo(80, 30, 96, 12); P.quadraticCurveTo(90, 36, 80, 56);                                        // griffe 4
    P.quadraticCurveTo(96, 50, 112, 40); P.quadraticCurveTo(100, 62, 84, 70);                                      // griffe 5
    P.quadraticCurveTo(80, 82, 76, 88); P.quadraticCurveTo(74, 104, 80, 128); P.closePath();
    x.lineJoin = 'round'; x.lineCap = 'round';
    x.shadowColor = 'rgb(255,30,10)'; x.shadowBlur = 9; x.strokeStyle = 'rgb(255,14,8)'; x.lineWidth = 6; x.stroke(P); x.stroke(P);
    x.shadowBlur = 0; x.strokeStyle = 'rgb(255,60,20)'; x.lineWidth = 3; x.stroke(P);
    x.fillStyle = '#000'; x.fill(P);
    x.strokeStyle = 'rgba(255,14,8,.55)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(56, 124); x.quadraticCurveTo(60, 96, 56, 74); x.moveTo(70, 124); x.quadraticCurveTo(66, 100, 68, 80); x.stroke();
  }
  const RUNES = [
    x => { x.stroke(new Path2D('M32 12 C40 21 46 30 42 40 C40 47 35 50 32 50 C29 50 22 47 21 39 C20 32 26 28 27 21 C30 25 31 19 32 12 Z')); x.stroke(new Path2D('M32 35 C35 39 35 44 32 46 C29 44 29 39 32 35')); },
    x => { x.stroke(new Path2D('M32 12 C38 23 44 31 44 38 A12 12 0 1 1 20 38 C20 31 26 23 32 12 Z')); x.stroke(new Path2D('M25 40 q3.5 -4 7 0 t7 0')); },
    x => { x.stroke(new Path2D('M18 46 C18 28 30 16 47 16 C47 34 36 46 18 46 Z')); x.stroke(new Path2D('M18 46 L40 23 M27 37 L27 29 M33 31 L33 23 M27 37 L35 37 M33 31 L41 31')); },
    x => { x.beginPath(); x.arc(32, 32, 7, 0, TAU); x.stroke(); x.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; x.moveTo(32 + Math.cos(a) * 11.5, 32 + Math.sin(a) * 11.5); x.lineTo(32 + Math.cos(a) * 19, 32 + Math.sin(a) * 19); } x.stroke(); },
    x => { x.beginPath(); x.arc(32, 32, 15, .55, TAU - .55 - 1.0); x.arc(38.5, 27.5, 12, TAU - 1.95, 1.0, true); x.closePath(); x.stroke(); x.beginPath(); x.arc(41, 40, 1.6, 0, TAU); x.stroke(); }
  ];
  function dAtlas(x) {   // 256 × 256 : 5 runes (cases de 64 px) + un éclat à rayons (bas droite, 128 px)
    x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineCap = 'round'; x.lineJoin = 'round';
    for (let k = 0; k < 5; k++) {
      x.save(); x.translate((k % 4) * 64, (k / 4 | 0) * 64); x.shadowColor = 'rgba(255,255,255,.95)'; x.shadowBlur = 4;
      x.lineWidth = 2.8; x.beginPath(); x.arc(32, 32, 27, 0, TAU); x.stroke();
      x.lineWidth = 4; try { RUNES[k](x); } catch (e) { }
      x.restore();
    }
    const rnd = hasard(23);
    x.save(); x.beginPath(); x.rect(128, 128, 128, 128); x.clip(); x.translate(192, 192);
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU + rnd() * .2, l = 30 + rnd() * 30, w = 1.4 + rnd() * 2.6, g = x.createLinearGradient(0, 0, l, 0);
      g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.save(); x.rotate(a); x.fillStyle = g; x.beginPath(); x.moveTo(0, -w); x.lineTo(l, 0); x.lineTo(0, w); x.closePath(); x.fill(); x.restore();
    }
    x.restore();
  }
  function dLueur(x, w) {
    const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, w);
  }

  /* ------------------------------------------------------------------ la scène */
  function monte(ctx, resoudre) {
    const THREE = window.THREE; if (!THREE) return null;
    const Jx = ctx && typeof ctx.J === 'function' ? ctx.J : (typeof window.__ev === 'function' ? window.__ev : null);
    if (!Jx) return null;
    const J = n => { try { return Jx(n); } catch (e) { return null; } };
    const G = (ctx && ctx.G) || J('G'), T3 = J('T3');
    if (!G || !J('V') || !T3 || !T3.scene || !T3.camera || !T3.fx || !T3.foc || !Array.isArray(T3.envAnim)) return null;
    const boss = (G.units || []).find(u => u.team === 1);
    if (!boss || !boss.m || !boss.m.outer) return null;
    const banner = J('banner'), shake = J('shake'), sfx = J('sfx');
    const V3 = THREE.Vector3, cam = T3.camera;
    let petit = false; try { petit = matchMedia('(pointer:coarse)').matches || innerWidth < 900 || document.documentElement.classList.contains('short') || J('QL') === 0; } catch (e) { }

    const R = { geo: [], mat: [], tex: [] };
    const sc = { T: 0, etape: 0, fin: TF.fin, court: false, images: 0, t0: performance.now(), R };
    /* les couleurs sont écrites comme à l'écran : la sortie du jeu est en sRGB, on les donne donc en valeurs linéaires */
    const C = h => new THREE.Color(h).convertSRGBToLinear();
    const geo = g => { R.geo.push(g); return g; };
    const tex = (cv, rep) => { const t = new THREE.CanvasTexture(cv); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; R.tex.push(t); return t; };
    const matB = (col, op, map, add) => { const m = new THREE.MeshBasicMaterial({ toneMapped: false, color: C(col), transparent: true, opacity: op, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: add === false ? THREE.NormalBlending : THREE.AdditiveBlending }); if (map) m.map = map; R.mat.push(m); return m; };
    const matS = (col, op, map) => { const m = new THREE.SpriteMaterial({ toneMapped: false, map, color: C(col), transparent: true, opacity: op, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }); R.mat.push(m); return m; };
    const root = new THREE.Group(); root.name = 'scellement'; sc.root = root;
    const mesh = (g, m, ro, p) => { const o = new THREE.Mesh(g, m); o.renderOrder = ro || 0; o.frustumCulled = false; (p || root).add(o); return o; };
    const lutin = (m, ro) => { const o = new THREE.Sprite(m); o.renderOrder = ro || 0; root.add(o); return o; };

    /* --- repères --- */
    const bm = boss.m, bo = bm.outer;
    const ry0 = Number.isFinite(bm.ry) ? bm.ry : bo.rotation.y, es0 = bo.scale.x || 1;
    const hx = bm.home ? bm.home.x : bo.position.x, hz = bm.home ? bm.home.z : bo.position.z, y0 = bm.home ? bm.home.y : 0;
    let Hb = 0;                                                            // hauteur d'Abysmalis : la boîte de ses formes visibles
    try {
      const b = new THREE.Box3(), t = new THREE.Box3(); bo.updateWorldMatrix(true, true);
      bo.traverse(x => { if (!x.isMesh || !x.geometry || x === bm.base || x === bm.blob) return; for (let p = x; p && p !== bo; p = p.parent) if (!p.visible) return; if (!x.geometry.boundingBox) x.geometry.computeBoundingBox(); t.copy(x.geometry.boundingBox).applyMatrix4(x.matrixWorld); b.union(t); });
      if (!b.isEmpty()) Hb = b.max.y - b.min.y;
    } catch (e) { }
    const Href = 2.5 * ((bm.size || 2) / .95) * (bm.base && bm.base.scale ? bm.base.scale.y : 1);   // ≈ 6,5 m pour Abysmalis
    if (!(Hb > 2.5 && Hb < 12)) Hb = Href;
    Hb = Math.max(3.5, Math.min(9, Math.max(Href * .9, Math.min(Href * 1.08, Hb)))); sc.Hb = Hb;   // la boîte change un peu avec la pose du moment : on la borne
    const RB = Hb * .27;                                                    // rayon de son corps
    const RS = Math.max(4.2, Math.min(5.2, Hb * .68)), RV = RS * .8, RP = RS * .69;   // rayon du sceau, des runes, du Puits (80 % du cercle intérieur)
    const YA = Math.max(7.6, Math.min(8.5, Hb * 1.3));                      // hauteur de l'astre (1,3 fois Abysmalis debout, sous la bande noire) : il reste en l'air
    let Ht = Hb * .78;                                                      // hauteur de sa tête (les ailes et les cornes montent plus haut)
    try { const h = bm.head || bm.jaw || bm.sn; if (h && h.getWorldPosition) { const v = new THREE.Vector3(); h.getWorldPosition(v); const y = v.y - bo.position.y + .35; if (Number.isFinite(y)) Ht = Math.max(Hb * .62, Math.min(Hb * .92, y)); } } catch (e) { }
    sc.Ht = Ht;
    const fond = ORDRE.map((el, i) => (G.units || []).find(u => u.team === 0 && u.tpl && (u.tpl.id === 'fond_' + el || u.tpl.el === el) && u.m && u.m.outer) || null);
    const fond0 = fond.map(u => u ? { fly: 0, iy: 0, bx: 0 } : null);   // pose de repos (celle que home() remet) : la scène peut partir en plein coup
    const tRay = i => TF.rayons + i * TF.pas, tRune = i => tRay(i) + .22;
    let fxm = -hx, nf = 0, sfx0 = 0; fond.forEach(u => { if (u) { sfx0 += (u.m.home ? u.m.home.x : u.m.outer.position.x); nf++; } }); if (nf) fxm = sfx0 / nf;
    const sx = hx >= fxm ? 1 : -1, M = (hx + fxm) / 2;                    // côté du boss, milieu du terrain

    /* le rouge sur tout le corps d'Abysmalis : la lueur propre de ses matières, comme le fait hurtAnim() du jeu */
    const bmats = [];
    try { const vus = new Set(); (bm.mats || []).forEach(x => { if (!x || !x.emissive || !x.emissive.isColor || vus.has(x)) return; vus.add(x); const e = x.userData && x.userData.e && x.userData.e.isColor ? x.userData.e : x.emissive; bmats.push({ m: x, r: e.r, g: e.g, b: e.b }); }); } catch (e) { }
    let fRouge = 0;
    const rougit = f => { f = Math.round(f * 40) / 40; if (f === fRouge) return; fRouge = f; for (const o of bmats) try { o.m.emissive.setRGB(o.r + f, o.g + f * .13, o.b + f * .07); } catch (e) { } };

    /* --- textures et formes communes --- */
    const glowJeu = T3.glowTex && T3.glowTex.isTexture ? T3.glowTex : null;      // la lueur du jeu, partagée : jamais libérée ici
    const tLueur = glowJeu || tex(canevas(64, 64, x => dLueur(x, 64)));
    const tSceau = tex(canevas(256, 256, dSceau)), tSpir = tex(canevas(256, 256, dSpirale)), tAtlas = tex(canevas(256, 256, dAtlas));
    const tRayon = tex(canevas(64, 256, dRayon), true), tChaine = tex(canevas(128, 64, dChaine), true), tGriffe = tex(canevas(128, 128, dGriffe));
    const gCase = (u0, v0, u1, v1, sol) => { const g = new THREE.PlaneGeometry(1, 1), uv = g.attributes.uv; uv.setXY(0, u0, v1); uv.setXY(1, u1, v1); uv.setXY(2, u0, v0); uv.setXY(3, u1, v0); if (sol) g.rotateX(-PI / 2); return geo(g); };
    const gSol = gCase(0, 0, 1, 1, true);
    /* ruban le long de z (0 → 1), effilé aux deux bouts : rayons, traits de l'étoile */
    const gRuban = (() => {
      const g = new THREE.BufferGeometry(), zs = [0, .05, .88, 1], ws = [.45, 1, 1, .4], p = [], uv = [], ix = [];
      zs.forEach((z, i) => { p.push(-.5 * ws[i], 0, z, .5 * ws[i], 0, z); uv.push(0, z * 2.5, 1, z * 2.5); if (i < zs.length - 1) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); return geo(g);
    })();
    const gDisque = geo(new THREE.CircleGeometry(1, 48)); gDisque.rotateX(-PI / 2);
    const gBord = geo(new THREE.RingGeometry(.95, 1, 64)); gBord.rotateX(-PI / 2);
    const gCerne = geo(new THREE.RingGeometry(.9, 1, 48)); gCerne.rotateX(-PI / 2);
    const NA = 96, gAnneau = (() => {
      const g = new THREE.BufferGeometry(), p = new Float32Array((NA + 1) * 6), ix = [];
      for (let i = 0; i <= NA; i++) { const a = A0 + i / NA * TAU, c = Math.cos(a), s = Math.sin(a); p.set([c * .94, 0, s * .94, c * 1.0, 0, s * 1.0], i * 6); if (i < NA) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix); return geo(g);
    })();
    /* la dalle du sceau en éventail : elle se dévoile en tournant, comme un trait qui se trace */
    const NF = 90, gDalle = (() => {
      const g = new THREE.BufferGeometry(), p = [0, 0, 0], uv = [.5, .5], ix = [];
      for (let i = 0; i <= NF; i++) { const a = A0 + i / NF * TAU, b = PI / 2 + i / NF * TAU; p.push(Math.cos(a), 0, Math.sin(a)); uv.push(.5 + .5 * Math.cos(b), .5 - .5 * Math.sin(b)); if (i < NF) ix.push(0, i + 1, i + 2); }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); return geo(g);
    })();
    /* anneau doux dont le rayon et l'épaisseur changent à chaque image (ondes de choc) : la lueur du jeu lue en travers */
    const NO = 56, anneauDoux = (col, ro) => {
      const g = geo(new THREE.BufferGeometry()), p = new Float32Array((NO + 1) * 6), uv = new Float32Array((NO + 1) * 4), ix = [];
      for (let i = 0; i <= NO; i++) { uv.set([0, .5, 1, .5], i * 4); if (i < NO) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
      const m = mesh(g, matB(col, 0, tLueur), ro); m.visible = false;
      return { m, pose(r, ep, y) { const a = Math.max(0, r - ep), b = r + ep; for (let i = 0; i <= NO; i++) { const t = i / NO * TAU, c = Math.cos(t), s = Math.sin(t), k = i * 6; p[k] = hx + c * a; p[k + 1] = y; p[k + 2] = hz + s * a; p[k + 3] = hx + c * b; p[k + 4] = y; p[k + 5] = hz + s * b; } g.attributes.position.needsUpdate = true; } };
    };

    /* --- voile au sol (contraste, surtout au téléphone) et sol brûlé sous le sceau --- */
    const voile = mesh(gSol, matB('#000000', 0, tLueur, false), -3); voile.position.set(M, y0 + .03, 0); voile.scale.set(130, 1, 130);
    /* --- le sceau au sol --- */
    const sceau = new THREE.Group(); sceau.position.set(hx, y0, hz); root.add(sceau);
    const brule = mesh(gDalle, matB('#000000', 0, null, false), -2, sceau); brule.position.y = .045; brule.scale.set(RS * 1.07, 1, RS * 1.07);   // se dévoile avec le tracé (même éventail)
    const mAnneau = matB('#ffd166', 0), anneau = mesh(gAnneau, mAnneau, 0, sceau); anneau.scale.set(RS, 1, RS); anneau.position.y = .07;
    const mSceau = matB('#ffd166', 0, tSceau), dalle = mesh(gDalle, mSceau, 0, sceau); dalle.scale.set(RS * 128 / 118, 1, RS * 128 / 118); dalle.position.y = .06; dalle.geometry.setDrawRange(0, 0);
    const PV = [0, 1, 2, 3, 4].map(k => { const a = A0 + k * TAU / 5; return [Math.cos(a) * RV, Math.sin(a) * RV]; }), pv = k => PV[k];
    const cRune = COUL.map(h => C(h)), cFeu = C('#ff4a1a'), cBraise = C('#ffb347'), cOr = C('#ffd166'), cBlanc = C('#fff6dc');
    const traits = [], runes = [], glyphes = [], colonnes = [], attaches = [];
    for (let k = 0; k < 5; k++) {
      const [ax, az] = pv(k), [bx, bz] = pv((k + 2) % 5), L = Math.hypot(bx - ax, bz - az);
      const t = mesh(gRuban, matB('#ffe9a8', .95, tRayon), 0, sceau); t.position.set(ax, .075, az); t.rotation.y = Math.atan2(bx - ax, bz - az); t.scale.set(.5, 1, .001); t.userData.L = L; t.visible = false; traits.push(t);
      const u0 = (k % 4) * .25, v1 = 1 - (k / 4 | 0) * .25;
      const r = mesh(gCase(u0, v1 - .25, u0 + .25, v1, true), matB(COUL[k], 0, tAtlas), 0, sceau); r.position.set(ax, .09, az); r.scale.set(2.3, 1, 2.3); runes.push(r);
      const gl = mesh(gCase(u0, v1 - .25, u0 + .25, v1, false), matB(COUL[k], 0, tAtlas), 4); gl.scale.setScalar(1.9); glyphes.push(gl);
      const co = lutin(matS(COUL[k], 0, tLueur), 3); co.center.set(.5, 0); colonnes.push(co);
      attaches.push(lutin(matS(COUL[k], 0, tLueur), 8));
    }
    const plume = lutin(matS('#ffd166', 0, tLueur), 2);   // la pointe du trait qui dessine le cercle puis l'étoile

    /* --- les rayons des cinq Fondateurs --- */
    const rayons = fond.map((u, i) => {
      const g = new THREE.Group(), tourne = new THREE.Group(); g.visible = false; root.add(g); g.add(tourne);
      const o = { u, g, tourne, A: new V3(), B: new V3(), I: new V3(), tape: false };
      o.large = mesh(gRuban, matB(COUL[i], .6, tRayon), 5, tourne); o.coeur = mesh(gRuban, matB('#ffffff', .5, tRayon), 6, tourne); o.coeur.material.color.copy(C(COUL[i]).lerp(new THREE.Color(1, 1, 1), .78));
      o.gueule = lutin(matS(COUL[i], 0, tLueur), 7); o.bout = lutin(matS(COUL[i], 0, tLueur), 9); o.aura = lutin(matS(COUL[i], 0, tLueur), 2);
      return o;
    });

    /* --- l'astre des cinq éléments : un cœur d'or, petit, un halo large et faible ; ses cinq pointes sont les bouts des rayons --- */
    const astre = { halo: lutin(matS('#ffb347', 0, tLueur), 7), moyen: lutin(matS('#ffd166', 0, tLueur), 8), coeur: lutin(matS('#fff3c4', 0, tLueur), 8), raies: mesh(gCase(.5, 0, 1, .5, false), matB('#ffd166', 0, tAtlas), 7), P: new V3(hx, y0 + YA, hz) };
    const filet = (() => { const g = new THREE.Group(), tourne = new THREE.Group(); g.visible = false; root.add(g); g.add(tourne); return { g, tourne, m: mesh(gRuban, matB('#ffd166', 0, tRayon), 5, tourne) }; })();

    /* --- les chaînes : du glyphe de chaque rune au corps d'Abysmalis, où elles s'enroulent --- */
    const NS = petit ? 32 : 46, ND = petit ? 8 : 12, HW = petit ? .43 : .29;   // segments (dont ND pour la partie droite), demi-largeur
    const HCH = [.30, .44, .56, .37, .50];                                     // hauteur d'attache de chaque chaîne sur le corps
    const chaines = [0, 1, 2, 3, 4].map(k => {
      const g = new THREE.BufferGeometry(), p = new Float32Array((NS + 1) * 6), uv = new Float32Array((NS + 1) * 4), ix = [];
      for (let j = 0; j <= NS; j++) { uv.set([0, 0, 0, 1], j * 4); if (j < NS) { const a = j * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.setDrawRange(0, 0); geo(g);
      const m = mesh(g, matB(COUL[k], 0, tChaine), 7); m.visible = false;
      return { g, p, uv, m, pts: new Float32Array((NS + 1) * 3), ax: hx, az: hz, cx: hx, cy: 1, cz: hz };
    });

    /* --- le Puits : un disque noir, des bras sombres qui tournent, trois cernes qui plongent, un bord qui rougeoie --- */
    const puits = new THREE.Group(); puits.position.set(hx, y0, hz); puits.visible = false; root.add(puits);
    const pNoir = mesh(gDisque, matB('#05010a', 0, null, false), 1, puits); pNoir.position.y = .1;
    const pSpir1 = mesh(gSol, matB('#7a1030', 0, tSpir), 2, puits); pSpir1.position.y = .12;
    const pSpir2 = mesh(gSol, matB('#3b0a5c', 0, tSpir), 2, puits); pSpir2.position.y = .125;
    const cernes = [0, 1, 2].map(i => { const m = mesh(gCerne, matB('#4a1470', 0), 2, puits); m.position.y = .13; return m; });
    const pBord = mesh(gBord, matB('#ff3b2f', 0), 2, puits); pBord.position.y = .14;
    const pLueur = lutin(matS('#ff3b2f', 0, tLueur), 2);

    /* --- la griffe qui dépasse encore du Puits à la dernière demi-seconde --- */
    const gGriffe = geo(new THREE.PlaneGeometry(1, 1)); gGriffe.translate(0, .5, 0);
    const mGriffe = new THREE.MeshBasicMaterial({ toneMapped: false, map: tGriffe, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide }); R.mat.push(mGriffe);
    const griffe = mesh(gGriffe, mGriffe, 4); griffe.visible = false;

    /* --- fermeture : deux ondes de choc douces, une colonne d'or ; halo rouge derrière Abysmalis --- */
    const ondes = [anneauDoux('#ffe9b0', 3), anneauDoux('#ff3b2f', 3)];
    const colonne = lutin(matS('#ffd166', 0, tLueur), 9); colonne.center.set(.5, 0); colonne.position.set(hx, y0, hz); colonne.visible = false;
    const halo = lutin(matS('#ff3b2f', 0, tLueur), 1);

    /* --- poussières (un nuage de points) et étincelles (un second) --- */
    const NP = petit ? 90 : 140, pg = geo(new THREE.BufferGeometry()), pp = new Float32Array(NP * 3), pc = new Float32Array(NP * 3), rp = hasard(41);
    const cBr = ['#ff7a2a', '#ffb347', '#ff3a1a', '#ffd98a'].map(C);
    const PD = []; for (let i = 0; i < NP; i++) PD.push({ a: rp() * TAU, r: 2.2 + rp() * 5.5, y: .2 + rp() * 3.2, ph: rp(), v: .32 + rp() * .3, k: i % 5, c: cRune[i % 5], c2: cBr[i % 4] });
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3));
    const pMat = new THREE.PointsMaterial({ toneMapped: false, map: tLueur, size: petit ? .6 : .5, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }); R.mat.push(pMat);
    const points = new THREE.Points(pg, pMat); points.frustumCulled = false; points.renderOrder = 6; root.add(points);
    const NE = petit ? 64 : 100, eg = geo(new THREE.BufferGeometry()), ep = new Float32Array(NE * 3), ec = new Float32Array(NE * 3);
    const ES = []; for (let i = 0; i < NE; i++) { ES.push({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, t: 1, d: 0, g: 0, c: cRune[0] }); ep[i * 3 + 1] = -9; }
    eg.setAttribute('position', new THREE.BufferAttribute(ep, 3)); eg.setAttribute('color', new THREE.BufferAttribute(ec, 3));
    const eMat = new THREE.PointsMaterial({ toneMapped: false, map: tLueur, size: petit ? 1.6 : 1.35, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }); R.mat.push(eMat);
    const etinc = new THREE.Points(eg, eMat); etinc.frustumCulled = false; etinc.renderOrder = 8; root.add(etinc);
    let eSuiv = 0;
    /* n étincelles depuis P : vitesse v (m/s), part vers le haut, durée d (s), pesanteur g ; rad : en couronne autour de (hx, hz) */
    function etincelles(P, c, n, v, haut, d, g, rad) {
      n = petit ? Math.ceil(n * .7) : n;
      for (let k = 0; k < n; k++) {
        const s = ES[eSuiv]; eSuiv = (eSuiv + 1) % NE; const a = Math.random() * TAU, e = .5 + Math.random() * .7;
        if (rad) { const b = k / n * TAU + Math.random() * .3; s.x = hx + Math.cos(b) * rad; s.z = hz + Math.sin(b) * rad; s.y = P.y; s.vx = Math.cos(b) * v * e; s.vz = Math.sin(b) * v * e; s.vy = haut * (.4 + Math.random()); }
        else { s.x = P.x; s.y = P.y; s.z = P.z; s.vx = Math.cos(a) * v * e; s.vz = Math.sin(a) * v * e; s.vy = haut * (.3 + Math.random()) + (Math.random() - .5) * v * .6; }
        s.t = 0; s.d = d * (.6 + Math.random() * .6); s.g = g; s.c = c;
      }
    }

    const chauffe = lutin(matS('#ffffff', 0, tLueur), 0); chauffe.position.set(hx, y0 + 1, hz);   // le programme de rendu des lutins se prépare dès la première image, pas au premier rayon
    ETAT.crees += R.geo.length + R.mat.length + R.tex.length;
    T3.fx.add(root);   // sous T3.fx : jamais assombri par OmbreMoteur.nuit, vidé par le jeu si le combat est quitté

    /* l'éclair de la fermeture : un voile blanc de la scène, plein 0,08 s puis retombée en 0,35 s */
    let dEclair = null;
    try { const fx = document.getElementById('fx'); if (fx) { dEclair = document.createElement('div'); dEclair.id = 'scel-eclair'; fx.appendChild(dEclair); } } catch (e) { dEclair = null; }
    let oEclair = -1;
    const eclairPose = (o, c) => { if (!dEclair) return; o = Math.round(c01(o) * 50) / 50; if (o === oEclair) return; oEclair = o; try { dEclair.style.opacity = o; if (c) dEclair.style.background = c; } catch (e) { } };
    let tEclair = -9, kEclair = 0, cEclair = '#fff';
    const eclair = (c, k) => { tEclair = sc.T; kEclair = k === undefined ? .5 : k; cEclair = c || '#fff'; };

    /* --- caméra : plans (temps, point visé, place de la caméra) --- */
    const X = v => M + sx * v, BX = v => hx + sx * v, BZ = v => hz + v;
    const CAM = [
      [0.0, [X(-.3), 3.0, .6], [X(-.3), 9.6, 17.8]],                 // plan large : les cinq Fondateurs et Abysmalis
      [1.3, [X(-.6), 3.1, .6], [X(-.9), 9.2, 17.6]],
      [4.1, [X(1.0), 3.9, .8], [X(4.6), 7.0, 18.4]],                 // la caméra glisse vers Abysmalis pendant les rayons
      [4.9, [BX(-1.6), Hb * .72, BZ(-.6)], [BX(2.6), 3.7, BZ(12.2)]], // plan serré : l'astre, les chaînes, il se débat
      [5.5, [BX(-1.8), Hb * .72, BZ(-.7)], [BX(2.9), 3.6, BZ(12.0)]],
      [6.3, [X(.5), 3.6, 1.0], [BX(4.2), 3.5, BZ(13.4)]],            // trois-quarts bas : Fondateurs à gauche, Abysmalis et le sceau à droite
      [9.2, [X(.8), 3.0, 1.0], [BX(3.9), 3.2, BZ(12.7)]],
      [9.65, [X(.8), 2.4, 1.0], [BX(4.6), 4.8, BZ(14.4)]],           // la fermeture : on recule un peu pour voir l'onde
      [10.6, [X(.6), 2.6, .9], [BX(3.0), 6.6, BZ(15.5)]],
      [12.0, [X(.3), 2.8, .7], [X(.3), 9.6, 18.1]]];                 // retour au plan large
    function camera(T, aK) {
      let i = 0; while (i < CAM.length - 2 && T > CAM[i + 1][0]) i++;
      const A = CAM[i], B = CAM[i + 1], k = smo((T - A[0]) / (B[0] - A[0])), f = T3.foc;
      f.p.set(lerp(A[1][0], B[1][0], k), lerp(A[1][1], B[1][1], k), lerp(A[1][2], B[1][2], k));
      f.off.set(lerp(A[2][0], B[2][0], k) - f.p.x, lerp(A[2][1], B[2][1], k) - f.p.y, lerp(A[2][2], B[2][2], k) - f.p.z);
      /* l'image du combat est décalée vers le haut (place de la barre du bas) : pendant la scène la barre est rangée, on recentre */
      const v = cam.view; if (v && v.enabled && v.fullHeight) f.p.y += 2 * v.offsetY / v.fullHeight * Math.tan(cam.fov * PI / 360) * f.off.length();
      f.a = aK;
      if (Number.isFinite(T3.zk) && T3.zk !== 1) T3.zk = Math.abs(T3.zk - 1) < .004 ? 1 : T3.zk + (1 - T3.zk) * .12;   // une attaque coupée par la scène peut avoir laissé un zoom : on le rend
    }

    /* --- outils --- */
    const tmp = new V3(), tmp2 = new V3(), tmp3 = new V3(), camP = new V3(), vue = new V3();
    const bandeaux = [];
    const rangeBandeaux = () => { try { bandeaux.splice(0).forEach(o => { clearTimeout(o.id); try { Element.prototype.remove.call(o.d); } catch (e) { } }); } catch (e) { } };
    function bandeau(txt, eq, sous, ms) {
      try {
        if (!banner) return; banner(txt, eq, sous);
        const fx = document.getElementById('fx'), d = fx && fx.lastElementChild;
        if (!d || !d.classList || !d.classList.contains('cast')) return;
        d.style.animationDuration = ms + 'ms'; d.remove = function () { };   // banner() le retire à 1,5 s : la scène le garde le temps de le lire
        const o = { d, fin: sc.T + ms / 1000, id: setTimeout(() => { try { Element.prototype.remove.call(d); } catch (e) { } }, ms + 60) }; bandeaux.push(o);
      } catch (e) { }
    }
    const son = (n, o) => { try { if (sfx) sfx(n, o); } catch (e) { } };
    const secoue = ms => { try { if (shake) shake(ms); } catch (e) { } };
    /* la nuit sur le décor : OmbreMoteur.nuit ne tient que 2,5 s (et suit la vitesse du jeu) : relancée tant que la scène dure.
       Au téléphone le moteur retire 30 % de la force : on la demande plus haute pour retrouver le noir du PC. */
    const nuits = []; let tNuit = -99;
    function nuit(T) {
      if (T >= TF.calme - .35) { if (nuits.length) { nuits.splice(0).forEach(f => { try { f(600); } catch (e) { } }); } return; }
      const v = Math.max(1, +J('speed') || 1);
      if (T - tNuit < 1.9 / v) return;
      const premier = tNuit < 0; tNuit = T;
      try { if (window.OmbreMoteur && OmbreMoteur.nuit) { nuits.push(OmbreMoteur.nuit({ force: petit ? .85 : .64, ms: 2500, monte: premier && !sc.court ? 900 * v : 60, retour: 320, teinte: '#0d0720', tk: .42, desat: petit ? .42 : .3 })); if (nuits.length > 3) nuits.shift(); } } catch (e) { }
    }

    /* --- temps forts joués une fois --- */
    const CUES = [];
    const cue = (t, f, garde) => CUES.push({ t, f, garde: !!garde, fait: false });
    cue(0, () => {   // l'interface se range d'un coup, l'ancien bandeau est retiré ; le nouveau arrive 0,3 s après
      son('ult');
      try { document.querySelectorAll('#fx .cast').forEach(d => { try { Element.prototype.remove.call(d); } catch (e) { } }); } catch (e) { }
    });
    cue(.3, () => bandeau('« PAR LES CINQ ÉLÉMENTS — SCELLEZ-LE ! »', 0, 'Les Cinq Fondateurs unissent leurs éléments contre Abysmalis', 2000));
    fond.forEach((u, i) => cue(tRay(i), () => { son('cast', ORDRE[i]); secoue(150); if (u) etincelles(rayons[i].A, cRune[i], 6, 2.2, 1.5, .5, 2); }));
    cue(TF.astre, () => { secoue(260); eclair('#ffe9a8', .22); });
    cue(TF.chaines, () => { son('debuff'); });
    SOUB.forEach((t, j) => cue(t, () => { secoue(140 + 90 * FSOUB[j]); const c = chaines[j % 5]; tmp.set(c.cx, c.cy, c.cz); etincelles(tmp, cFeu, 22, 4.2 + 2 * FSOUB[j], 2.2, .6, 5); }));
    cue(TF.descente, () => { son('death'); secoue(420); eclair('#7a1030', .22); });
    cue(TF.ferme, () => {
      eclair('#ffffff', 1); secoue(700); son('crit'); boss.fell = 1;
      boss.hp = 0; boss.dead = true;
      tmp.set(hx, y0 + .25, hz); etincelles(tmp, cBraise, petit ? 44 : 40, 7.5, 3.2, .85, 6, RP * .9);   // la couronne d'étincelles part du bord
      for (let k = 0; k < 5; k++) { tmp.set(chaines[k].ax, y0 + 1.9, chaines[k].az); etincelles(tmp, cRune[k], 5, 2.6, 1.5, .5, 4); }
    }, true);
    cue(TF.bandeau2, () => { son('win'); bandeau('ABYSMALIS EST SCELLÉ AU FOND DU DONJON', 0, 'Le Puits se referme… la paix des Cinq Fondateurs commence.', 1700); }, true);

    /* --- une image --- */
    let aSceau = 0, dernier = performance.now(), defil = 0, aPuits = 0;
    function image(dt) {
      if (J('G') !== G) { couper('quitte'); return; }                       // le combat du Prologue n'est plus là : on range tout, tout de suite
      const now = performance.now(), reel = now - dernier; dernier = now;
      const adv = window.__cap ? (dt || 0) : Math.min(reel, 1000);   // contrôle accéléré : le temps du jeu (frame()) ; sinon le temps réel, quelle que soit la vitesse du jeu
      sc.T += Math.max(0, adv) / 1000; sc.images++;
      const T = sc.T, s = Math.max(0, adv) / 1000;
      if (sc.images === 4) chauffe.visible = false;
      if (sc.etape === 0 && T >= sc.fin) terminer();
      for (const c of CUES) if (!c.fait && T >= c.t) { c.fait = true; try { c.f(); } catch (e) { console.error('Scellement', e); } }
      nuit(T);
      for (let i = bandeaux.length - 1; i >= 0; i--) if (T >= bandeaux[i].fin) { const o = bandeaux.splice(i, 1)[0]; clearTimeout(o.id); try { Element.prototype.remove.call(o.d); } catch (e) { } }   // retirés à l'heure de la scène, même si les minuteries du navigateur traînent
      try { document.body.classList.add('cine', 'scel'); if (T3.ring) T3.ring.visible = false; if (T3.tring) T3.tring.visible = false; } catch (e) { }
      const gA = sc.court ? smo((T - TF.court) / .3) : 1;                           // version courte : tout arrive en fondu
      const ouvert = T < TF.ferme, tau = T - TF.descente, xd = c01(tau / (TF.ferme - TF.descente));
      const apres = T - TF.ferme, calme = smo((T - TF.calme) / 1.0);
      cam.getWorldPosition(camP);

      /* l'éclair (voile blanc ou teinté) */
      { const e = T - tEclair; eclairPose(e < 0 || e > .45 ? 0 : kEclair * (e < .08 ? 1 : 1 - (e - .08) / .37), cEclair); }

      /* le voile au sol et le sol brûlé sous le sceau */
      const tr = smo((T - .3) / 1.2);
      voile.material.opacity = (petit ? .5 : .24) * smo(T / .8) * (1 - calme) * gA;
      brule.material.opacity = (ouvert ? .5 * tr : lerp(.5, .82, smo(apres / .4))) * gA;

      /* Abysmalis : il encaisse, se débat (cinq soubresauts), puis les chaînes le tirent dans le Puits */
      let nRay = 0; for (let i = 0; i < 5; i++) if (T >= tRay(i) + .15) nRay++;
      const amp = T < TF.rayons ? 0 : T < TF.astre ? .028 * nRay : .05 + .04 * xd;
      let dx = 0, dyS = 0, dz = 0, rz = 0, rx = 0, rouge = 0, tens = 0;
      for (let j = 0; j < 5; j++) {
        const e = (T - SOUB[j]) / .42; if (e <= 0) continue;
        if (e < 1) { const f = FSOUB[j], b = Math.sin(PI * Math.pow(e, .55)), sg = j % 2 ? -1 : 1; dx += sg * .38 * f * b; dz += (j % 3 - 1) * .14 * f * b; dyS += .32 * f * Math.sin(PI * c01(e * 1.5)); rz += sg * .22 * f * b; rx += (j % 2 ? .2 : -.2) * f * b; }
        rouge = Math.max(rouge, c01(1 - (T - SOUB[j]) / .25)); tens = Math.max(tens, c01(1 - (T - SOUB[j]) / .32));
      }
      const kB = 1 - .1 * smo(xd / .8) - .15 * smo((xd - .84) / .16);                    // il ne rapetisse vraiment qu'à la toute fin
      /* la descente : lente, par à-coups légers ; la tête passe sous le sol à 9,1 s (xd = 0,92), puis il est happé d'un coup */
      const dy = -Ht * .83 * Math.max(0, Math.pow(Math.min(1, xd / .92), 1.05) - (xd < .9 ? .014 * Math.sin(xd * TAU * 5) : 0)) - (Hb * .8 - Ht * .83 + .6) * smo((xd - .92) / .08);
      const spin = TAU * 1.1 * xd * xd;
      const jx = amp * Math.sin(T * 47), jz = amp * Math.cos(T * 39);
      const bxv = hx + jx + dx, bzv = hz + jz + dz, byv = y0 + dy + dyS;
      if (ouvert) {
        if (T < TF.rayons) { const k = smo(T / 1.0); bo.position.x = lerp(bo.position.x, hx, k); bo.position.z = lerp(bo.position.z, hz, k); }
        else {
          bo.position.set(bxv, byv, bzv);
          bo.rotation.y = ry0 + spin; bo.rotation.z = rz + amp * .5 * Math.sin(T * 31); bo.rotation.x = rx + amp * .35 * Math.cos(T * 27);
          bo.scale.setScalar(es0 * kB);
        }
      } else { bo.position.set(hx, y0 - Math.max(6.5, Hb + 1.5), hz); bo.rotation.z = bo.rotation.x = 0; }
      rougit(ouvert ? Math.max(rouge * .8, tau > 0 ? .2 + .1 * Math.sin(T * 9) : 0) * gA : 0);
      {   /* le halo rouge DERRIÈRE lui (vu de la caméra) : sa silhouette noire se détache du décor */
        const e = !ouvert ? 0 : Math.max(rouge, tau > 0 ? .62 + .14 * Math.sin(T * 11) : T >= TF.chaines ? .3 * smo((T - TF.chaines) / .5) : 0);
        halo.visible = e > 0;
        if (halo.visible) {
          const cy = Math.max(.9, (Hb * .52 * kB + dy)); vue.set(bxv - camP.x, 0, bzv - camP.z).normalize();
          halo.position.set(bxv + vue.x * RB * 1.7, y0 + cy, bzv + vue.z * RB * 1.7); halo.scale.set(Hb * 1.55, Hb * (1.6 - .6 * xd), 1); halo.material.opacity = e * gA;
        }
      }

      /* le sceau : il se trace (double cercle, graduations), les runes s'allument, l'étoile se dessine, il tourne, puis reste gravé */
      const xs = c01(tau / (TF.ferme - TF.descente)); aSceau = (ouvert ? TAU * .8 * Math.pow(xs, 1.7) : TAU * .8);   // 4/5 de tour : l'étoile retrouve sa place
      sceau.rotation.y = -aSceau;
      let allume = 0; for (let k = 0; k < 5; k++) allume += smo((T - tRune(k)) / .4) / 5;
      const chaud = ouvert ? 0 : Math.max(0, 1 - apres / .5);
      const grave = ouvert ? 1 : .6 + .3 * Math.max(0, 1 - apres / 2.8) * (.5 + .5 * Math.cos(apres * TAU / 1.25));   // 0,9 à la fermeture, deux pulsations lentes, jamais sous 0,6
      anneau.geometry.setDrawRange(0, Math.floor(NA * tr) * 6); dalle.geometry.setDrawRange(0, Math.floor(NF * tr) * 3);
      const cS = tmp3;   // teinte du sceau : or pendant le rite, blanc au choc, puis rouge-orangé incandescent
      if (ouvert) cS.set(cOr.r, cOr.g, cOr.b); else cS.set(lerp(cFeu.r, cBlanc.r, chaud), lerp(lerp(cFeu.g, cBraise.g, .22), cBlanc.g, chaud), lerp(cFeu.b, cBlanc.b, chaud));
      mAnneau.color.setRGB(cS.x, cS.y, cS.z); mAnneau.opacity = (ouvert ? .9 : grave) * gA;
      mSceau.color.setRGB(cS.x, cS.y, cS.z); mSceau.opacity = (ouvert ? .5 + .45 * allume : grave) * gA;
      {   /* la pointe lumineuse du trait */
        const k = T < 1.5 ? tr : -1, a = A0 + k * TAU;
        plume.visible = k > 0 && k < 1; if (plume.visible) { plume.material.color.copy(cOr); plume.position.set(hx + Math.cos(a) * RS * .97, y0 + .15, hz + Math.sin(a) * RS * .97); plume.scale.setScalar(1.3); plume.material.opacity = .9 * gA; }
      }
      for (let k = 0; k < 5; k++) {
        const q = smo((T - tRune(k)) / .5), al = smo((T - tRune(k)) / .28), coup = Math.max(0, 1 - (T - tRune(k)) / .45) * (T >= tRune(k) ? 1 : 0);
        const t = traits[k]; t.visible = q > 0; t.scale.z = Math.max(.001, t.userData.L * q); t.scale.x = .5 + .3 * coup;
        if (q > 0 && q < 1 && ouvert) { const a = PV[k], b = PV[(k + 2) % 5]; plume.visible = true; plume.position.set(hx + lerp(a[0], b[0], q), y0 + .15, hz + lerp(a[1], b[1], q)); plume.scale.setScalar(1.5); plume.material.color.copy(cRune[k]); plume.material.opacity = .95 * gA; }
        if (ouvert) t.material.color.copy(cRune[k]).lerp(cOr, .65); else t.material.color.setRGB(lerp(cBraise.r, cBlanc.r, chaud), lerp(cBraise.g, cBlanc.g, chaud), lerp(cBraise.b, cBlanc.b, chaud));
        t.material.opacity = (ouvert ? .95 : grave) * gA;
        const r = runes[k]; r.scale.setScalar(2.3 * (1 + .7 * coup)); r.material.opacity = al * (ouvert ? 1 : Math.max(.5, chaud)) * gA;   // les runes restent allumées, chacune dans sa couleur
        const a = A0 + k * TAU / 5 + aSceau, wx = hx + Math.cos(a) * RV, wz = hz + Math.sin(a) * RV;
        const sor = ouvert ? 1 : Math.max(0, 1 - apres / .45);
        const g = glyphes[k]; g.position.set(wx, y0 + 2.0 + .12 * Math.sin(T * 2.2 + k), wz); g.quaternion.copy(cam.quaternion); g.scale.setScalar((petit ? 2.05 : 1.9) * (1 + .8 * coup)); g.material.opacity = .95 * al * sor * gA; g.visible = al * sor > 0;
        const co = colonnes[k]; co.position.set(wx, y0, wz); co.scale.set(1.0 + 1.4 * coup, 3.4 + 3.2 * coup, 1); co.material.opacity = (.16 + .6 * coup) * al * sor * gA; co.visible = al * sor > 0;
        chaines[k].ax = wx; chaines[k].az = wz;
      }

      /* l'astre : il naît quand les rayons se rejoignent, reste en l'air pendant toute la descente, éclate à la fermeture */
      const mA = smo((T - TF.astre) / .8), nA = eBack((T - TF.astre - .15) / .6);
      astre.P.set(hx + jx * .3, y0 + YA + .12 * Math.sin(T * 1.7), hz + jz * .3);
      {
        const vis = T >= TF.astre && apres < .22, boum = ouvert ? 1 : 1 + 7 * apres, o = ouvert ? 1 : Math.max(0, 1 - apres / .22);
        const k = nA * (1 + .06 * Math.sin(T * 13)) * boum;
        astre.halo.visible = astre.moyen.visible = astre.coeur.visible = astre.raies.visible = vis;
        if (vis) {
          astre.halo.position.copy(astre.P); astre.moyen.position.copy(astre.P); astre.coeur.position.copy(astre.P); astre.raies.position.copy(astre.P);
          astre.halo.scale.setScalar(8.5 * k); astre.halo.material.opacity = .34 * o * gA;
          astre.moyen.scale.setScalar(2.9 * k); astre.moyen.material.opacity = .6 * o * gA;
          astre.coeur.scale.setScalar(1.15 * k); astre.coeur.material.opacity = .95 * o * gA;
          astre.raies.quaternion.copy(cam.quaternion); astre.raies.rotateZ(T * .9); astre.raies.scale.setScalar(6.2 * k); astre.raies.material.opacity = .5 * o * gA;
        }
      }
      {   /* un filet d'or, fin, de l'astre vers Abysmalis */
        const on = T >= TF.chaines && ouvert; filet.g.visible = on;
        if (on) {
          tmp2.set(bxv, Math.max(y0 + .2, y0 + Hb * .9 * kB + dy), bzv); const len = Math.max(.01, astre.P.distanceTo(tmp2));
          filet.g.position.copy(astre.P); filet.g.lookAt(tmp2); filet.g.updateMatrixWorld(true);
          tmp.copy(camP); filet.g.worldToLocal(tmp); filet.tourne.rotation.z = Math.atan2(-tmp.x, tmp.y);
          filet.m.scale.set(.42, 1, len); filet.m.material.opacity = .24 * smo((T - TF.chaines) / .5) * gA;
        }
      }

      /* les rayons : de la gueule de chaque Fondateur vers Abysmalis (cinq points d'impact, tête dégagée), puis vers l'astre */
      defil -= s * 2.2; tRayon.offset.y = defil;
      const IY = [.36, .47, .58, .42, .53], IZ = [.5, .15, -.2, -.8, -1.1];
      for (let i = 0; i < 5; i++) {
        const o = rayons[i], u = o.u, t0 = tRay(i), on = !!u && T >= t0 && apres < .25;
        const pose = u ? smo((T - t0 + .3) / .5) * (1 - calme) : 0;
        if (u) {   // le Fondateur s'élève (ailes ouvertes), chacun à sa hauteur, et sa lueur s'allume
          const m = u.m, f0 = fond0[i];
          if (m.inner) m.inner.position.y = f0.iy + (LEVE[i] + .1 * Math.sin(T * 2.3 + i * 1.7)) * pose; if (m.body) m.body.rotation.x = f0.bx - .3 * pose; m.fly = pose > .04 ? 1 : f0.fly;
          const P = m.outer.position, e = on ? 1 : Math.max(0, pose * .5);
          o.aura.visible = pose > 0; o.aura.position.set(P.x, P.y + 1.7 * (m.size || 1.3) + LEVE[i] * pose, P.z); o.aura.scale.setScalar((5.2 + .6 * Math.sin(T * 9 + i)) * (m.size || 1.3) / 1.3); o.aura.material.opacity = .16 * pose * e * gA;
        }
        o.g.visible = on; o.gueule.visible = o.bout.visible = on;
        if (!on) continue;
        try { if (u.m.sn) u.m.sn.getWorldPosition(o.A); else { o.A.copy(u.m.outer.position); o.A.y += 2.4 + LEVE[i] * pose; } } catch (e) { o.A.copy(u.m.outer.position); o.A.y += 2.4; }
        o.I.set(bxv - sx * RB * .85, y0 + Hb * IY[i] * kB + dy + dyS, bzv + RB * IZ[i]);                 // son point d'impact sur le corps
        tmp.copy(o.A).sub(astre.P).normalize().multiplyScalar(.7).add(astre.P);                           // sa pointe sur l'astre
        o.B.copy(o.I).lerp(tmp, mA);
        const ext = eOut((T - t0) / .15), jet = Math.max(0, 1 - (T - t0) / .35), o1 = ouvert ? 1 : Math.max(0, 1 - apres / .25);
        if (!o.tape && T >= t0 + .14) { o.tape = true; if (T < t0 + .5) etincelles(o.I, cRune[i], 12, 3.4, 1.6, .5, 4); }   // la gerbe d'impact, de sa couleur
        tmp2.copy(o.A).lerp(o.B, ext); const len = Math.max(.01, o.A.distanceTo(tmp2));
        o.g.position.copy(o.A); o.g.lookAt(tmp2); o.g.updateMatrixWorld(true);
        tmp.copy(camP); o.g.worldToLocal(tmp); o.tourne.rotation.z = Math.atan2(-tmp.x, tmp.y);
        const w = (1.15 + .1 * Math.sin(T * 17 + i * 2)) * (.55 + .45 * ext) * (1 + .7 * jet) * (.35 + .65 * o1);
        const wf = w * lerp(1, .68, mA);                                                                  // réunis sur l'astre, ils s'affinent : cinq couleurs, pas une barre blanche
        o.large.scale.set(wf, 1, len); o.coeur.scale.set(wf * .25, 1, len); o.large.material.opacity = lerp(.6, .46, mA) * o1 * gA; o.coeur.material.opacity = lerp(.55, .18, mA) * o1 * gA;
        o.gueule.position.copy(o.A); o.gueule.scale.setScalar(2.2 + 2.2 * jet); o.gueule.material.opacity = .8 * o1 * gA;
        o.bout.position.copy(tmp2); o.bout.scale.setScalar(lerp(2.4 + 2 * jet, 1.05, mA)); o.bout.material.opacity = lerp(.8, .5, mA) * o1 * gA;
      }

      /* les chaînes : du glyphe de chaque rune au corps, une boucle autour de lui ; molles, elles se tendent à chaque soubresaut,
         puis restent tendues et le tirent ; à la fermeture elles claquent dans le Puits */
      const mou0 = tau > 0 ? 0 : lerp(.95, .4, c01((T - TF.chaines) / 2.2)) * (1 - tens);
      for (let k = 0; k < 5; k++) {
        const c = chaines[k], t0 = TF.chaines + k * .1, g = c01((T - t0) / .8), claque = ouvert ? 0 : c01(apres / .16);
        c.m.visible = g > 0 && claque < 1;
        const ph0 = Math.atan2(c.az - bzv, c.ax - bxv), hC = HCH[k] * Hb * kB, rC = RB * 1.12 * kB;
        c.cx = bxv + Math.cos(ph0) * rC; c.cz = bzv + Math.sin(ph0) * rC; c.cy = Math.max(y0 + .05, y0 + hC + dy + dyS);
        const at = attaches[k], aO = c.m.visible ? smo((T - t0) / .2) : 0;
        at.visible = aO > 0; if (at.visible) { at.position.set(c.ax, y0 + 2.0, c.az); at.scale.setScalar(.7 + .9 * tens + .1 * Math.sin(T * 13 + k)); at.material.opacity = (.45 + .4 * tens) * aO * gA; }
        if (!c.m.visible) continue;
        const P = c.pts, ay = y0 + 2.0, vib = tau > 0 ? .05 + .05 * xd : .09 * tens;
        for (let j = 0; j <= NS; j++) {
          let x, y, z;
          if (j <= ND) { const e = j / ND, cr = 4 * e * (1 - e); x = lerp(c.ax, c.cx, e); z = lerp(c.az, c.cz, e); y = lerp(ay, c.cy, e) - mou0 * cr + vib * cr * Math.sin(T * 46 + k * 2 + e * 9); }
          else { const e = (j - ND) / (NS - ND), ph = ph0 + e * TAU * .85, r = rC * (1 - .08 * e); x = bxv + Math.cos(ph) * r; z = bzv + Math.sin(ph) * r; y = Math.max(y0 - .4, y0 + (HCH[k] + .09 * e) * Hb * kB + dy + dyS); }
          P[j * 3] = x; P[j * 3 + 1] = y; P[j * 3 + 2] = z;
        }
        const hw = HW * (1 + .12 * tens); let lon = 0;
        for (let j = 0; j <= NS; j++) {
          const a = Math.max(0, j - 1) * 3, b = Math.min(NS, j + 1) * 3, i3 = j * 3;
          if (j) lon += Math.hypot(P[i3] - P[i3 - 3], P[i3 + 1] - P[i3 - 2], P[i3 + 2] - P[i3 - 1]);
          tmp.set(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]); tmp2.set(camP.x - P[i3], camP.y - P[i3 + 1], camP.z - P[i3 + 2]);
          tmp.cross(tmp2); const l = tmp.length() || 1; tmp.multiplyScalar(hw / l);
          c.p[j * 6] = P[i3] - tmp.x; c.p[j * 6 + 1] = P[i3 + 1] - tmp.y; c.p[j * 6 + 2] = P[i3 + 2] - tmp.z;
          c.p[j * 6 + 3] = P[i3] + tmp.x; c.p[j * 6 + 4] = P[i3 + 1] + tmp.y; c.p[j * 6 + 5] = P[i3 + 2] + tmp.z;
          const uu = lon / (hw * 4); c.uv[j * 4] = uu; c.uv[j * 4 + 2] = uu;
        }
        c.g.attributes.position.needsUpdate = true; c.g.attributes.uv.needsUpdate = true;
        const debut = Math.floor(NS * claque), finD = Math.floor(NS * eOut(g));
        c.g.setDrawRange(debut * 6, Math.max(0, finD - debut) * 6);
        c.m.material.opacity = (.92 + .08 * tens) * gA;
      }

      /* le Puits : noir, il s'ouvre, tourbillonne de plus en plus vite, se referme d'un coup */
      {
        const ouv = tau > 0 ? smo(tau / .8) : 0, ferm = ouvert ? 1 : Math.max(0, 1 - apres / .12), r = RP * ouv * ferm;
        puits.visible = r > .01; pLueur.visible = puits.visible;
        if (puits.visible) {
          aPuits += s * (PI * 1.15 + PI * 2.6 * xd);                                      // un demi-tour par seconde au début, deux tours à la fin
          pNoir.scale.set(r, 1, r); pNoir.material.opacity = .97 * Math.min(1, ouv * 2.5) * gA;
          pSpir1.scale.set(r * 2, 1, r * 2); pSpir1.rotation.y = -aPuits; pSpir1.material.opacity = .95 * ouv * gA;       // couleurs sombres (#7a1030, #3b0a5c), ajoutées sur le noir
          pSpir2.scale.set(r * 1.7, 1, r * 1.7); pSpir2.rotation.y = -aPuits * 1.6 + 1; pSpir2.material.opacity = .95 * ouv * gA;
          for (let i = 0; i < 3; i++) { const q = (tau * (.55 + .5 * xd) + i / 3) % 1, rr = r * (1 - .92 * q); cernes[i].scale.set(rr, 1, rr); cernes[i].material.opacity = .7 * Math.sin(q * PI) * ouv * gA; }
          pBord.scale.set(r * 1.02, 1, r * 1.02); pBord.material.opacity = (.8 + .2 * Math.sin(T * 15)) * ouv * gA;
          pLueur.position.set(hx, y0 + .2, hz); pLueur.scale.set(r * 3.4, r * 1.1, 1); pLueur.material.opacity = .22 * ouv * gA;
        }
      }

      /* la griffe : elle sort du Puits quand la tête disparaît, se crispe, est happée */
      {
        const a = T - 8.86, on = ouvert && a > 0; griffe.visible = on;
        if (on) {
          const h = a < .2 ? eBack(a / .2) : a < .33 ? 1 : Math.max(0, 1 - (a - .33) / .1), HG = Hb * .44;
          griffe.position.set(hx + sx * .25 + .07 * Math.sin(T * 60), y0 - HG * (1 - h) + .02, hz + .5); griffe.quaternion.copy(cam.quaternion); griffe.rotateZ(.12 * Math.sin(T * 38) - .1);
          griffe.scale.set(HG * .9, HG, 1); mGriffe.opacity = Math.min(1, a / .06) * gA;
        }
      }

      /* la fermeture : deux ondes de choc douces (blanc-or, puis rouge) et une colonne d'or */
      for (let i = 0; i < 2; i++) {
        const o = ondes[i], q = (apres - i * .15) / .6; o.m.visible = q > 0 && q < 1;
        if (o.m.visible) { o.pose(RP * .6 + eOut(q) * (14 + i * 2), lerp(.6, .1, q), y0 + .16); o.m.material.opacity = (i ? .7 : .8) * (1 - q); }
      }
      { const q = apres / .4; colonne.visible = q > 0 && q < 1; if (colonne.visible) { colonne.scale.set(5 - 3 * q, 22, 1); colonne.material.opacity = .9 * (1 - q) * (1 - q); } }

      /* les poussières : au-dessus des runes, puis aspirées par le Puits, puis braises (deux fois plus grosses) qui montent du sceau gravé */
      {
        const NB = Math.min(NP, 64);
        pMat.size = (petit ? .6 : .5) * (ouvert ? 1 : 2);
        for (let i = 0; i < NP; i++) {
          const d = PD[i], i3 = i * 3; let x = hx, y = -5, z = hz, b = 0, c = d.c;
          if (!ouvert) {                     // braises : une soixantaine, elles montent de 2 m
            if (i < NB) {
              const cy = ((T - TF.ferme) * d.v * .8 + d.ph) % 1, a = d.a + cy * .7, r = (i % 3 === 0 ? RS * (.15 + .8 * d.ph) : RS * (.92 + .1 * Math.sin(d.a * 5)));
              x = hx + Math.cos(a) * r; z = hz + Math.sin(a) * r; y = y0 + .1 + cy * (2.0 + d.y * .25); b = Math.sin(cy * PI) * Math.min(1, apres * 3) * .95; c = d.c2;
            }
          } else if (tau > 0) {              // aspirées
            const cy = (tau * d.v * 1.5 + d.ph) % 1, e = cy * cy, r = d.r * (1 - e) + .2, a = d.a + cy * 5.5 + tau * .8;
            x = hx + Math.cos(a) * r; z = hz + Math.sin(a) * r; y = y0 + .15 + d.y * (1 - e) * (1 - e); b = Math.sin(cy * PI) * Math.min(1, tau * 2);
          } else {                           // poussière au-dessus de chaque rune allumée
            const al = smo((T - tRune(d.k)) / .4);
            if (al > 0) { const cy = (T * d.v + d.ph) % 1, a = A0 + d.k * TAU / 5 + (d.ph - .5) * 1.25; x = hx + Math.cos(a) * RS * .98; z = hz + Math.sin(a) * RS * .98; y = y0 + .1 + cy * 2.4; b = Math.sin(cy * PI) * al * .85; }
          }
          b *= gA; pp[i3] = x; pp[i3 + 1] = y; pp[i3 + 2] = z; pc[i3] = c.r * b; pc[i3 + 1] = c.g * b; pc[i3 + 2] = c.b * b;
        }
        pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;
        for (let i = 0; i < NE; i++) {       // étincelles
          const e = ES[i], i3 = i * 3;
          if (e.t >= e.d) { ep[i3 + 1] = -9; ec[i3] = ec[i3 + 1] = ec[i3 + 2] = 0; continue; }
          e.t += s; e.vy -= e.g * s; const fr = Math.max(0, 1 - 1.6 * s); e.vx *= fr; e.vz *= fr; e.x += e.vx * s; e.y += e.vy * s; e.z += e.vz * s;
          if (e.y < y0 + .05) { e.y = y0 + .05; e.vy *= -.35; }
          const b = Math.pow(Math.max(0, 1 - e.t / e.d), .7) * gA; ep[i3] = e.x; ep[i3 + 1] = e.y; ep[i3 + 2] = e.z; ec[i3] = e.c.r * b; ec[i3 + 1] = e.c.g * b; ec[i3 + 2] = e.c.b * b;
        }
        eg.attributes.position.needsUpdate = true; eg.attributes.color.needsUpdate = true;
      }

      /* grondement pendant la lutte et la descente, caméra */
      if (T >= TF.chaines && ouvert && (T3.shake || 0) < 60) secoue(tau > 0 ? 150 : 90);
      camera(T, sc.court ? smo((T - TF.court) / .45) : smo(T / .9));
      if (sc.etape === 1 && now - sc.tQueue > QUEUE) nettoie();
    }

    /* --- fin, coupe, nettoyage --- */
    function etatFinal() {   // exactement ce que l'ancienne scène laissait : Abysmalis à terre, sous le sol, combat fini
      try { boss.hp = 0; boss.dead = true; boss.fell = 1; } catch (e) { }
      try { G.over = true; G.winner = 0; } catch (e) { }
    }
    function sousLeSol() { try { bo.position.set(hx, y0 - Math.max(6.5, Hb + 1.5), hz); bo.rotation.x = bo.rotation.z = 0; } catch (e) { } }
    function terminer() {    // fin normale : la main est rendue au Prologue, le sceau reste gravé le temps que le carton noir arrive
      if (sc.etape !== 0) return; sc.etape = 1; sc.tQueue = performance.now(); sc.duree = sc.tQueue - sc.t0;
      etatFinal(); rangeBandeaux();   // plus aucun texte de la scène quand le carton « 1 000 ans plus tard » arrive
      ETAT.derniere = { ms: Math.round(sc.duree), T: +sc.T.toFixed(2), images: sc.images, court: sc.court, coupe: false, Hb: +Hb.toFixed(2), Ht: +Ht.toFixed(2), mats: bmats.length };
      resoudre();
    }
    function couper(pourquoi) {   // combat quitté, erreur, garde de temps : tout de suite
      const jouait = sc.etape === 0;
      if (jouait) { sc.duree = performance.now() - sc.t0; etatFinal(); sousLeSol(); ETAT.derniere = { ms: Math.round(sc.duree), T: +sc.T.toFixed(2), images: sc.images, court: sc.court, coupe: pourquoi || true }; }
      nettoie(); if (jouait) resoudre();
    }
    function nettoie() {
      if (sc.etape === 2) return; sc.etape = 2;
      try { clearInterval(sc.veille); } catch (e) { }
      try { document.removeEventListener('click', surClic, true); } catch (e) { }
      try { const k = T3.envAnim.indexOf(crochet); if (k >= 0) T3.envAnim.splice(k, 1); } catch (e) { }
      try { nuits.splice(0).forEach(f => { try { f(150); } catch (e) { } }); } catch (e) { }
      rangeBandeaux();
      try { if (dEclair) { Element.prototype.remove.call(dEclair); dEclair = null; } } catch (e) { }
      try { fRouge = -1; for (const o of bmats) o.m.emissive.setRGB(o.r, o.g, o.b); } catch (e) { }
      try { if (root.parent) root.parent.remove(root); } catch (e) { }
      let n = 0;
      for (const g of R.geo) try { g.dispose(); n++; } catch (e) { }
      for (const m of R.mat) try { m.dispose(); n++; } catch (e) { }
      for (const t of R.tex) try { t.dispose(); n++; } catch (e) { }
      ETAT.liberes += n; R.geo.length = R.mat.length = R.tex.length = 0;
      try { fond.forEach((u, i) => { if (!u || !u.m) return; const f0 = fond0[i]; if (u.m.inner) u.m.inner.position.y = f0.iy; if (u.m.body) u.m.body.rotation.x = f0.bx; u.m.fly = f0.fly; }); } catch (e) { }
      try { const f = T3.foc; f.a = 0; f.off.set(0, 3.4, 7.5); T3.zk = 1; } catch (e) { }
      try { document.body.classList.remove('scel', 'cine'); } catch (e) { }
      ETAT.active = false; if (ACT === sc) ACT = null;
    }
    function passe() {       // « Passer le Prologue » confirmé pendant la scène : on saute à la fermeture du Puits
      if (sc.etape !== 0 || sc.T >= TF.ferme - .3) return;
      for (const c of CUES) if (!c.garde && c.t < TF.ferme) c.fait = true;
      rangeBandeaux(); sc.T = TF.ferme - .3; sc.fin = Math.min(sc.fin, TF.finCourte); eclair('#ffe9a8', .5);
    }
    const surClic = e => { try { const b = e.target && e.target.closest && e.target.closest('[data-act="quit"]'); if (b && G.quit) passe(); } catch (x) { } };
    const crochet = (t, dt) => { if (sc.etape === 2) return; try { image(dt); } catch (e) { console.error('Scellement', e); couper('erreur'); } };
    sc.passe = passe; sc.couper = couper;

    /* « Passer le Prologue » confirmé avant la scène (G.sortie ; G.quit seul = question posée) : version courte, la fin seulement */
    if ((ctx && ctx.court) || G.sortie) { sc.court = true; sc.T = TF.court; sc.fin = TF.finCourte; for (const c of CUES) if (!c.garde && c.t < TF.court) c.fait = true; eclair('#ffe9a8', .5); son('ult'); }

    style();
    T3.envAnim.push(crochet);
    document.addEventListener('click', surClic, true);
    /* garde indépendante de l'affichage : combat quitté, décor refait, page cachée (plus d'images), 15 s au plus */
    sc.veille = setInterval(() => {
      try {
        const S = J('S'), now = performance.now();
        if (J('G') !== G || !S || S.screen !== 'battle') return couper('quitte');
        { const d = now - (sc.tv || sc.t0); sc.tv = now; if (!document.hidden) sc.vu = (sc.vu || 0) + Math.min(d, 500); }
        if (sc.etape === 0 && sc.vu > GARDE) return couper('garde');
        if (sc.etape === 1 && now - sc.tQueue > QUEUE + 300) return nettoie();
        if (T3.envAnim.indexOf(crochet) < 0) T3.envAnim.push(crochet);
      } catch (e) { couper('erreur'); }
    }, 120);
    try { image(0); } catch (e) { console.error('Scellement', e); couper('erreur'); return sc; }
    return sc;
  }

  /* v356 : film absent, économie de données ou Prologue passé : les images du film se suivent, avec la même fin (avant : une scène 3D).
     Même mode d'emploi qu'une vidéo de 12 s, pour que film() s'en serve tel quel ; « ms » = durée réelle. */
  function livre(ms) {
    const d = document.createElement('div'), L = [1, 3, 4].map((n, i) => {
      const x = new Image(); x.alt = ''; x.src = 'img/film/scellement-' + n + '.webp?v=1';
      x.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;transition:opacity .7s;opacity:' + (i ? 0 : 1); d.append(x); return x;
    });
    let iv = 0, vu = false;
    d.currentTime = 0; d.paused = true; d.error = null; d.load = () => { };
    d.pause = () => { clearInterval(iv); d.paused = true; };
    d.play = () => {
      clearInterval(iv); d.paused = false;
      iv = setInterval(() => {
        if (document.hidden) return;
        d.currentTime += 1200 / ms; const k = Math.min(2, Math.floor(d.currentTime / 4)); L.forEach((x, i) => x.style.opacity = i === k ? 1 : 0);
        if (!vu) { vu = true; d.onplaying?.(); } d.ontimeupdate?.();
        if (d.currentTime >= 12) { d.pause(); d.onended?.(); }
      }, 100);
      return Promise.resolve();
    };
    return d;
  }
  // Le film est prêt pendant le combat.
  let reserve = null;
  function prepare() {
    window.MusCine?.prepare('sceau');
    const net = navigator.connection;
    if (reserve || net?.saveData || /2g$/.test(net?.effectiveType || '')) return;
    const v = document.createElement('video');
    v.muted = v.playsInline = v.disablePictureInPicture = true;
    v.preload = 'auto';
    const af = 'img/cine/scellement-abysmalis.mp4?v=328';
    v.src = window.FilmsPacte?.adresse?.(af) || af;
    reserve = v;
  }
  function libere(v) {
    v.onplaying = v.onended = v.onerror = v.ontimeupdate = null;
    v.pause(); v.removeAttribute('src'); v.load(); v.remove();
  }
  function film(ctx, v) {
    const G = ctx.G, boss = G.units.find(u => u.team === 1);
    const rideau = document.createElement('div');
    rideau.id = 'scel-film';
    rideau.style.cssText = 'position:fixed;inset:0;z-index:2147483590;background:#05030e;color:#ffe9b7;opacity:0;transition:opacity .22s';
    v.style.cssText = 'width:100%;height:100%;object-fit:contain;display:block';
    const commandes = document.createElement('div');
    commandes.style.cssText = 'position:absolute;top:max(3%,env(safe-area-inset-top));right:3%;display:flex;gap:8px';
    const bouton = t => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = t;
      b.style.cssText = 'background:#0b0a1bc9;color:white;border:1px solid #fff5;border-radius:22px;padding:12px 19px;font:600 14px system-ui;cursor:pointer';
      commandes.append(b); return b;
    };
    const pause = bouton('Pause'), passer = bouton('Passer ✕');
    const titre = document.createElement('div');
    titre.textContent = 'Abysmalis est scellé au fond du Donjon';
    titre.style.cssText = 'position:absolute;bottom:7%;width:100%;text-align:center;text-transform:uppercase;letter-spacing:.1em;font:700 clamp(14px,2.4vw,36px) Georgia;color:#fff4db;text-shadow:0 2px 6px black;opacity:0;transition:opacity .45s';
    rideau.append(v, commandes, titre); document.body.append(rideau);
    let timer, termine = false, suspendu = false, resolve;
    const sc = { promesse: new Promise(r => { resolve = r }), get T(){return v.currentTime}, passe: () => fin(true), couper: () => fin(true) };
    ACT = sc; ETAT.active = true;
    function fin(court, erreur = false) {
      if (termine) return;
      termine = true; clearTimeout(timer); window.removeEventListener('keydown', clavier, true);
      const t = v.currentTime;
      ACT = null; ETAT.active = false;
      if (erreur && t < 8) {
        libere(v); rideau.remove();
        resolve(joue({...ctx, sansFilm:true, court:t>2})); return;
      }
      boss.hp = 0; boss.dead = true; boss.fell = 1;
      if (boss.m?.outer) boss.m.outer.visible = false;
      G.over = true; G.winner = 0;
      ETAT.jouees++; ETAT.derniere = {film:true, T:t, court, coupe:erreur};
      // Le rideau noir reste le temps que le carton suivant soit opaque : sinon le combat réapparaît un quart de seconde.
      libere(v); commandes.remove(); titre.remove(); rideau.style.pointerEvents = 'none'; resolve();
      setTimeout(() => { rideau.style.opacity = '0'; setTimeout(() => rideau.remove(), 260); }, 620);
    }
    function surveille() {
      clearTimeout(timer);
      if (!suspendu && !termine) timer = setTimeout(() => fin(true,true), v.currentTime > 0 ? 4000 : 5000);
    }
    function lecture() {
      surveille();
      v.play().catch(e => { if (!suspendu && e.name !== 'AbortError') fin(true,true); });
    }
    function clavier(e) {
      e.stopImmediatePropagation();
      if (e.key === 'Escape') { e.preventDefault(); fin(true); }
    }
    window.addEventListener('keydown',clavier,true);
    pause.onclick = () => {
      suspendu = !suspendu; pause.textContent = suspendu ? 'Reprendre' : 'Pause';
      if (suspendu) { clearTimeout(timer); v.pause(); } else lecture();
    };
    passer.onclick = sc.passe;
    v.onplaying = () => { rideau.style.opacity = '1'; surveille(); };
    v.ontimeupdate = () => { if (v.currentTime >= 9.7) titre.style.opacity = '1'; if (!v.paused) surveille(); };
    v.onended = () => fin(false);
    v.onerror = () => fin(true,true);
    lecture(); return sc.promesse;
  }
  /* v356 */
  function enMusique(ctx) {
    window.MusCine?.scene('sceau'); window.MusCine?.prepare('siege');
    const fin = () => window.MusCine?.fin(9000);   /* scène en erreur : la musique du jeu revient quand même */
    let p; try { p = joue(ctx); } catch (e) { fin(); throw e; }
    return p.then(r => { fin(); return r; }, e => { fin(); throw e; });
  }
  function joue(ctx) {
    if (ACT && ACT.promesse) return ACT.promesse;
    if (!ctx?.sansFilm && !ctx?.court && ctx?.G?.kind === 'prologue' && !ctx.G.sortie) prepare();
    const v = reserve; reserve = null;
    if (v && !v.error && !ctx?.court && !ctx?.sansFilm && ctx?.G?.kind === 'prologue' && !ctx.G.sortie && ctx.G.units.some(u => u.team === 1)) return film(ctx,v);
    if (v) libere(v);
    if (ctx?.G?.units?.some(u => u.team === 1)) return film(ctx, livre(ctx.court ? 3400 : 8400));
    let libre = null; const pr = new Promise(r => { libre = r; });
    let rendu = false; const resoudre = () => { if (!rendu) { rendu = true; try { libre(); } catch (e) { } } };
    let sc = null;
    try { sc = monte(ctx, resoudre); } catch (e) { console.error('Scellement', e); sc = null; }
    if (!sc) {   // pas de 3D, pas de boss, erreur au montage : l'état final quand même, et un mot
      try {
        const G = (ctx && ctx.G) || null, b = G && G.units ? G.units.find(u => u.team === 1) : null;
        if (b) { b.hp = 0; b.dead = true; b.fell = 1; } if (G) { G.over = true; G.winner = 0; }
        const bn = ctx && typeof ctx.J === 'function' ? ctx.J('banner') : null; if (bn) bn('ABYSMALIS EST SCELLÉ AU FOND DU DONJON', 0, 'Le Puits se referme… la paix des Cinq Fondateurs commence.');
      } catch (e) { }
      setTimeout(resoudre, 1200); return pr;
    }
    ETAT.jouees++; ETAT.active = sc.etape !== 2; sc.promesse = pr; if (sc.etape !== 2) ACT = sc;
    return pr;
  }

  window.Scellement = {
    joue: enMusique, prepare, TF, etat: ETAT,
    passe() { if (ACT) ACT.passe(); },
    coupe() { if (ACT) ACT.couper('demande'); },
    get actif() { return !!ACT; }, get temps() { return ACT ? ACT.T : -1; }
  };
})();
