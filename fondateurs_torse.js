/* Arène des Dragons — Sculpteur 3D Torse, Cou & Queue des 5 Dragons Fondateurs Primordiaux
   (Pyrothar, Océanar, Sylvérian, Aurélios, Nocthéris).
   - Plastrons royaux stratifiés, gorgerin sculpté, cœur élémentaire lumineux, écailles ventrales articulées
   - Plaques de gorge en chevrons & crêtes dorsales élémentaires continues (nsg[0..2] -> ctx.bi)
   - Chevrons dorsaux de queue articulés (tsg[1..6]) & arme/couronne caudale sur mesure (tsg[7..8]) */
(function () {
  'use strict';

  /* ==================== GÉOMÉTRIES PARAMÉTRIQUES SCULPTÉES ==================== */

  /* Plaque d'armure gothique galbée épousant exactement la courbure anatomique (56 triangles) */
  function armorPlate(T, wTop, wBot, h, thick, curveX, curveY, vDrop, ridge) {
    const g = new T.BoxGeometry(1, 1, thick, 4, 2, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const ux = p.getX(i);          // -0.5 .. +0.5
      const uy = p.getY(i);          // -0.5 .. +0.5
      const uz = p.getZ(i);          // -thick/2 .. +thick/2
      const ny = uy + 0.5;           // 0 (bas) .. 1 (haut)
      const w = wBot + (wTop - wBot) * ny;
      const px = ux * w;
      const center = 1 - Math.min(1, Math.abs(ux) * 2);
      const py = uy * h - center * (1 - ny) * (vDrop || 0);
      const keel = uz > 0 ? center * (ridge || thick * 0.5) : 0;
      const pz = uz + keel - px * px * (curveX || 0) - py * py * (curveY || 0);
      p.setXYZ(i, px, py, pz);
    }
    g.computeVertexNormals();
    return g;
  }

  /* Forme 2D fermée -> ExtrudeGeometry biseautée centrée */
  function makeShape(T, pts, holePts) {
    const sh = new T.Shape();
    sh.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
    sh.closePath();
    if (holePts && holePts.length >= 3) {
      const h = new T.Path();
      h.moveTo(holePts[0][0], holePts[0][1]);
      for (let i = 1; i < holePts.length; i++) h.lineTo(holePts[i][0], holePts[i][1]);
      h.closePath();
      sh.holes.push(h);
    }
    return sh;
  }

  function extrudeXY(T, pts, depth, bev, holePts) {
    const b = bev == null ? 0.009 : bev;
    const g = new T.ExtrudeGeometry(makeShape(T, pts, holePts), {
      depth: depth,
      bevelEnabled: b > 0,
      bevelThickness: b,
      bevelSize: b * 0.85,
      bevelSegments: 1,
      curveSegments: 4
    });
    g.translate(0, 0, -depth * 0.5);
    g.computeVertexNormals();
    return g;
  }

  /* Lame verticale dans le plan YZ (x2 -> +Z, y2 -> +Y, épaisseur selon X) */
  function extrudeYZ(T, pts, depth, bev, holePts) {
    const g = extrudeXY(T, pts, depth, bev, holePts);
    g.rotateY(-Math.PI * 0.5);
    g.computeVertexNormals();
    return g;
  }

  /* Lame horizontale dans le plan XZ (x2 -> +X, y2 -> +Z, épaisseur selon Y) */
  function extrudeXZ(T, pts, depth, bev, holePts) {
    const g = extrudeXY(T, pts, depth, bev, holePts);
    g.rotateX(Math.PI * 0.5);
    g.computeVertexNormals();
    return g;
  }

  /* Étoile / soleil sacré 2D à N branches */
  function starPts(n, rOut, rIn) {
    const pts = [];
    for (let i = 0; i < n * 2; i++) {
      const a = (i * Math.PI) / n;
      const r = (i & 1) ? rIn : rOut;
      pts.push([Math.sin(a) * r, Math.cos(a) * r]);
    }
    return pts;
  }

  /* ==================== PROFILS ÉLÉMENTAIRES DES CRÊTES DORSALES ==================== */

  const TORSO_CREST_PTS = {
    fond_feu:     [[0.12, -0.02], [0.04, 0.14], [-0.04, 0.25], [-0.18, 0.34], [-0.11, 0.18], [-0.21, 0.20], [-0.13, 0.06], [-0.15, -0.02]],
    fond_eau:     [[0.14, -0.02], [0.06, 0.13], [-0.05, 0.26], [-0.22, 0.33], [-0.14, 0.15], [-0.20, 0.05], [-0.14, -0.02]],
    fond_nature:  [[0.11, -0.02], [0.05, 0.12], [-0.02, 0.29], [-0.14, 0.32], [-0.10, 0.16], [-0.16, 0.08], [-0.12, -0.02]],
    fond_lumiere: [[0.13, -0.02], [0.05, 0.15], [-0.06, 0.31], [-0.20, 0.36], [-0.13, 0.21], [-0.19, 0.16], [-0.12, 0.07], [-0.14, -0.02]],
    fond_ombre:   [[0.10, -0.02], [0.03, 0.16], [-0.08, 0.34], [-0.17, 0.30], [-0.10, 0.14], [-0.14, -0.02]]
  };

  const NECK_CREST_PTS = {
    fond_feu:     [[0.02, 0.14], [-0.07, 0.08], [-0.21, 0.00], [-0.30, -0.14], [-0.15, -0.10], [-0.21, -0.20], [0.02, -0.14]],
    fond_eau:     [[0.02, 0.15], [-0.09, 0.09], [-0.24, -0.02], [-0.31, -0.16], [-0.16, -0.14], [0.02, -0.15]],
    fond_nature:  [[0.02, 0.13], [-0.07, 0.09], [-0.24, 0.02], [-0.27, -0.12], [-0.14, -0.09], [-0.18, -0.18], [0.02, -0.13]],
    fond_lumiere: [[0.02, 0.15], [-0.08, 0.10], [-0.22, -0.01], [-0.32, -0.15], [-0.17, -0.11], [-0.22, -0.20], [0.02, -0.14]],
    fond_ombre:   [[0.02, 0.13], [-0.09, 0.07], [-0.28, -0.06], [-0.24, -0.17], [-0.12, -0.10], [0.02, -0.13]]
  };

  /* ==================== 1. PLASTRON, GORGERIN, CŒUR & ÉCAILLES VENTRALES ==================== */
  function buildTorso(id, B, ctx, finMat) {
    const { T, PI, add, bi, pal } = ctx;

    // 1. Gorgerin royal épousant exactement la base du cou (0, 1.41, 0.59)
    const gorgetGeo = new T.TorusGeometry(0.34, 0.036, 7, 16);
    add(gorgetGeo, pal.trim, bi, [0, 1.41, 0.59], [PI * 0.5 + 0.52, 0, 0], [0.96 * B, 1.0, 1.0]);

    // 2. Plastron supérieur stratifié (galbé entre x = -0.28*B .. +0.28*B, loin des épaules ±0.34*B)
    const upChestGeo = armorPlate(T, 0.54 * B, 0.38 * B, 0.34, 0.034, 1.55, 0.35, 0.095, 0.03);
    add(upChestGeo, pal.plate, bi, [0, 1.21, 0.77], [0.44, 0, 0]);

    // 3. Second niveau de cuirasse pectorale superposée sous le plastron
    const loChestGeo = armorPlate(T, 0.43 * B, 0.30 * B, 0.28, 0.030, 1.65, 0.30, 0.085, 0.025);
    add(loChestGeo, id === 'fond_lumiere' ? pal.accent : pal.plate, bi, [0, 0.96, 0.70], [0.80, 0, 0]);

    // 4. Sertissage métallique du cœur élémentaire sur le sternum (0, 1.22, 0.825)
    if (id === 'fond_lumiere') {
      const sunHole = [];
      for (let i = 7; i >= 0; i--) {
        const a = (i * PI * 2) / 8;
        sunHole.push([Math.sin(a) * 0.072, Math.cos(a) * 0.072]);
      }
      const bezelGeo = extrudeXY(T, starPts(8, 0.155, 0.095), 0.022, 0.005, sunHole);
      add(bezelGeo, pal.gold, bi, [0, 1.22, 0.822], [0.44, 0, 0]);
    } else if (id === 'fond_ombre') {
      const cresGeo = new T.TorusGeometry(0.115, 0.024, 6, 12, PI * 1.38);
      add(cresGeo, pal.silver, bi, [0, 1.22, 0.822], [0.44, 0, -PI * 0.19]);
    } else if (id === 'fond_feu') {
      const caldGeo = new T.TorusGeometry(0.115, 0.025, 6, 8);
      add(caldGeo, pal.gold, bi, [0, 1.22, 0.822], [0.44, 0, PI * 0.125]);
    } else if (id === 'fond_eau') {
      const tideGeo = new T.TorusGeometry(0.11, 0.022, 6, 12);
      add(tideGeo, pal.silver, bi, [0, 1.22, 0.822], [0.44, 0, 0], [0.92, 1.15, 1]);
    } else {
      const vineGeo = new T.TorusGeometry(0.115, 0.024, 6, 10);
      add(vineGeo, pal.gold, bi, [0, 1.22, 0.822], [0.44, 0, 0], [0.94, 1.14, 1]);
    }

    // 5. Cœur élémentaire lumineux facetté incrusté dans le sternum
    const coreSc = id === 'fond_nature' ? [0.95, 1.16, 0.56]
      : id === 'fond_eau' ? [0.84, 1.28, 0.52]
      : [0.88, 1.24, 0.54];
    add(new T.OctahedronGeometry(0.088, 0), pal.glow, bi, [0, 1.22, 0.834], [0.44, 0, 0], coreSc);

    // 6-8. 3 écailles ventrales cuirassées superposées épousant le ventre (z = +0.45 .. -0.10)
    const scutes = [
      { pos: [0, 0.77, 0.45],  rx: 1.14, wt: 0.36 * B, wb: 0.28 * B, h: 0.25, cx: 1.75, mat: pal.trim },
      { pos: [0, 0.70, 0.17],  rx: 1.44, wt: 0.35 * B, wb: 0.26 * B, h: 0.26, cx: 1.70, mat: pal.plate },
      { pos: [0, 0.77, -0.10], rx: 1.66, wt: 0.31 * B, wb: 0.22 * B, h: 0.24, cx: 1.85, mat: pal.trim }
    ];
    for (let i = 0; i < scutes.length; i++) {
      const s = scutes[i];
      const g = armorPlate(T, s.wt, s.wb, s.h, 0.026, s.cx, 0.25, 0.07, 0.022);
      add(g, s.mat, bi, s.pos, [s.rx, 0, 0]);
    }

    // 9-11. Crête dorsale royale sur ctx.bi (centrée |x| <= 0.10, dégagée des ailes ±0.20*B)
    const crestPts = TORSO_CREST_PTS[id] || TORSO_CREST_PTS.fond_feu;
    const isEau = id === 'fond_eau';
    const crestMat = isEau ? finMat
      : id === 'fond_feu' ? pal.glow
      : id === 'fond_lumiere' ? pal.trim
      : pal.glow;
    const dorsalSpecs = [
      { pos: [0, 1.67, 0.34],  sc: [1.0, 1.08, 1.06], rx: 0.06 },
      { pos: [0, 1.65, 0.08],  sc: [1.0, 1.00, 1.00], rx: -0.06 },
      { pos: [0, 1.58, -0.18], sc: [0.95, 0.88, 0.92], rx: -0.14 }
    ];
    for (let i = 0; i < dorsalSpecs.length; i++) {
      const d = dorsalSpecs[i];
      const g = extrudeYZ(T, crestPts, isEau ? 0.016 : 0.032, isEau ? 0.004 : 0.008);
      const mesh = add(g, i === 1 && id !== 'fond_eau' ? pal.trim : crestMat, bi, d.pos, [d.rx, 0, 0], d.sc);
      if (isEau) mesh.castShadow = false;
    }
  }

  /* ==================== 2. PLAQUES DE GORGE & CRÊTE DORSALE DU COU ==================== */
  function buildNeck(id, m, NK, ctx, finMat) {
    if (!m.nsg || m.nsg.length < 3) return;
    const { T, add, pal } = ctx;
    const isEau = id === 'fond_eau';
    const neckPts = NECK_CREST_PTS[id] || NECK_CREST_PTS.fond_feu;
    const crestMat = isEau ? finMat : (id === 'fond_lumiere' ? pal.glow2 : pal.glow);

    // Coordonnées Frenet exactes de chaque segment nsg[0..2] (colle 100% à la peau quel que soit NK)
    const segs = [
      {
        tPos: [0, 0.19 * NK - 0.13, 0.10 * NK + 0.255],
        dPos: [0, 0.19 * NK + 0.10, 0.10 * NK - 0.235],
        rx: 0.48, wt: 0.38, wb: 0.28, h: 0.24 * NK, cx: 2.3, sc: 1.05, mat: pal.plate
      },
      {
        tPos: [0, 0.18 * NK - 0.04, 0.036 * NK + 0.21],
        dPos: [0, 0.18 * NK + 0.03, 0.036 * NK - 0.195],
        rx: 0.20, wt: 0.29, wb: 0.21, h: 0.23 * NK, cx: 3.0, sc: 0.92, mat: pal.trim
      },
      {
        tPos: [0, 0.13 * NK - 0.09, 0.08 * NK + 0.15],
        dPos: [0, 0.13 * NK + 0.08, 0.08 * NK - 0.145],
        rx: 0.56, wt: 0.23, wb: 0.16, h: 0.19 * NK, cx: 3.7, sc: 0.78, mat: pal.plate
      }
    ];

    for (let i = 0; i < 3; i++) {
      const s = segs[i];
      const par = m.nsg[i];
      if (!par) continue;

      // Chevron cuirassé de gorge (+Z)
      const tGeo = armorPlate(T, s.wt, s.wb, s.h, 0.022, s.cx, 0.20, 0.065, 0.020);
      add(tGeo, s.mat, par, s.tPos, [s.rx, 0, 0]);

      // Crête dorsale / crinière élémentaire (-Z/+Y)
      const dGeo = extrudeYZ(T, neckPts, isEau ? 0.015 : 0.028, isEau ? 0.004 : 0.007);
      const dm = add(dGeo, i === 1 && !isEau ? pal.trim : crestMat, par, s.dPos, [s.rx, 0, 0], [1, s.sc, s.sc]);
      if (isEau) dm.castShadow = false;
    }
  }

  /* ==================== 3. ARMURE DE QUEUE & FINIAL ÉLÉMENTAIRE ROYAL ==================== */
  function buildTail(id, m, TL, ctx, finMat) {
    if (!m.tsg || m.tsg.length < 9) return;
    const { T, PI, add, pal } = ctx;
    const tr = [0.30, 0.26, 0.22, 0.185, 0.15, 0.115, 0.085, 0.055, 0.022];

    // 1. Chevrons dorsaux articulés sur tsg[1..6] (pointe gothique orientée vers -Z)
    for (let k = 1; k <= 6; k++) {
      const par = m.tsg[k];
      if (!par) continue;
      const r = tr[k];
      const g = armorPlate(T, r * 2.1, r * 1.12, 0.23 * TL, 0.020, 0.46 / r, 0.15, 0.055, 0.024);
      const mat = (k & 1) ? pal.plate : pal.trim;
      add(g, mat, par, [0, r * 0.88, -0.07 * TL], [-PI * 0.5 + 0.14, 0, PI]);
    }

    // 2. Virole / manchon royal cannelé sur tsg[7] reliant l'armure de queue à l'arme caudale
    const t7 = m.tsg[7];
    if (t7) {
      const sockGeo = new T.CylinderGeometry(0.052, 0.076, 0.28 * TL, 6, 1);
      add(sockGeo, pal.trim, t7, [0, 0.01, -0.14 * TL], [PI * 0.5, 0, 0]);
    }

    // 3. Arme / couronne caudale sculptée sur mesure sur tsg[8]
    const t8 = m.tsg[8];
    if (!t8) return;
    // Masque l'embout primitif de buildDragon (tsg[8] ne contient aucun os enfant)
    for (let i = 0; i < t8.children.length; i++) {
      if (t8.children[i].isMesh) t8.children[i].visible = false;
    }

    if (id === 'fond_feu') {
      // Pyrothar : Hallebarde de guerre volcanique en obsidienne & magma sertie d'or bruni
      const guardPts = [
        [0, 0.02], [0.12, -0.02], [0.27, -0.12], [0.17, -0.17], [0.08, -0.11],
        [0, -0.14], [-0.08, -0.11], [-0.17, -0.17], [-0.27, -0.12], [-0.12, -0.02]
      ];
      const bladePts = [
        [0, -0.06], [0.15, -0.14], [0.33, -0.32], [0.24, -0.44], [0.29, -0.54], [0.13, -0.68],
        [0, -0.84], [-0.13, -0.68], [-0.29, -0.54], [-0.24, -0.44], [-0.33, -0.32], [-0.15, -0.14]
      ];
      const magmaPts = [
        [0, -0.12], [0.10, -0.26], [0.15, -0.38], [0.08, -0.52],
        [0, -0.76], [-0.08, -0.52], [-0.15, -0.38], [-0.10, -0.26]
      ];
      const ridgePts = [
        [-0.04, 0.02], [-0.24, 0.12], [-0.52, 0.09], [-0.80, 0.02], [-0.50, -0.06], [-0.20, -0.07]
      ];
      add(extrudeXZ(T, guardPts, 0.042, 0.008), pal.gold, t8, [0, 0.02, 0], [0.08, 0, 0]);
      add(extrudeXZ(T, bladePts, 0.026, 0.008), pal.obs, t8, [0, 0.02, 0], [0.08, 0, 0]);
      add(extrudeXZ(T, magmaPts, 0.042, 0.006), pal.glow, t8, [0, 0.02, 0], [0.08, 0, 0]);
      add(extrudeYZ(T, ridgePts, 0.024, 0.006), pal.gold, t8, [0, 0.02, 0], [0.08, 0, 0]);
    } else if (id === 'fond_eau') {
      // Océanar : Nageoire-trident saphir translucide bioluminescente aux rayons cyan
      const tridentPts = [
        [0, 0.02], [0.10, -0.04], [0.28, -0.22], [0.32, -0.44], [0.22, -0.30], [0.11, -0.18], [0.05, -0.26],
        [0, -0.48], [-0.05, -0.26], [-0.11, -0.18], [-0.22, -0.30], [-0.32, -0.44], [-0.28, -0.22], [-0.10, -0.04]
      ];
      const memPts = [
        [0, -0.08], [0.18, -0.16], [0.38, -0.38], [0.40, -0.64], [0.22, -0.52], [0.14, -0.68],
        [0, -0.90], [-0.14, -0.68], [-0.22, -0.52], [-0.40, -0.64], [-0.38, -0.38], [-0.18, -0.16]
      ];
      const vertPts = [
        [-0.06, 0.02], [-0.22, 0.22], [-0.52, 0.28], [-0.86, 0.06], [-0.56, -0.12], [-0.22, -0.12]
      ];
      const rayPts = [
        [0, -0.10], [0.06, -0.22], [0.26, -0.52], [0.07, -0.34], [0.03, -0.78],
        [0, -0.84], [-0.03, -0.78], [-0.07, -0.34], [-0.26, -0.52], [-0.06, -0.22]
      ];
      add(extrudeXZ(T, tridentPts, 0.032, 0.006), pal.silver, t8, [0, 0.02, 0], [0.08, 0, 0]);
      const mH = add(extrudeXZ(T, memPts, 0.012, 0.003), finMat, t8, [0, 0.02, 0], [0.08, 0, 0]);
      const mV = add(extrudeYZ(T, vertPts, 0.012, 0.003), finMat, t8, [0, 0.02, 0], [0.08, 0, 0]);
      const mR = add(extrudeXZ(T, rayPts, 0.024, 0.004), pal.glow2, t8, [0, 0.02, 0], [0.08, 0, 0]);
      mH.castShadow = mV.castShadow = mR.castShadow = false;
    } else if (id === 'fond_nature') {
      // Sylvérian : Couronne de racines dorées entrelacées berçant un cristal-fleur d'émeraude ardent
      const calyxPts = [
        [0, 0.02], [0.16, -0.06], [0.30, -0.24], [0.16, -0.22], [0.20, -0.42], [0.08, -0.30],
        [0, -0.38], [-0.08, -0.30], [-0.20, -0.42], [-0.16, -0.22], [-0.30, -0.24], [-0.16, -0.06]
      ];
      const crownOut = [
        [0, -0.04], [0.18, -0.14], [0.27, -0.36], [0.19, -0.58],
        [0, -0.72], [-0.19, -0.58], [-0.27, -0.36], [-0.18, -0.14]
      ];
      const crownHole = [
        [0, -0.14], [-0.13, -0.24], [-0.16, -0.38], [-0.11, -0.52],
        [0, -0.60], [0.11, -0.52], [0.16, -0.38], [0.13, -0.24]
      ];
      const vertOut = [
        [-0.04, 0.00], [-0.14, 0.18], [-0.36, 0.25], [-0.58, 0.18],
        [-0.72, 0.00], [-0.58, -0.16], [-0.36, -0.22], [-0.14, -0.16]
      ];
      const vertHole = [
        [-0.14, 0.00], [-0.24, -0.11], [-0.38, -0.14], [-0.52, -0.10],
        [-0.60, 0.00], [-0.52, 0.11], [-0.38, 0.15], [-0.24, 0.12]
      ];
      add(extrudeXZ(T, calyxPts, 0.028, 0.006), pal.plate, t8, [0, 0.02, 0], [0.10, 0, 0]);
      add(extrudeXZ(T, crownOut, 0.032, 0.007, crownHole), pal.gold, t8, [0, 0.02, 0], [0.10, 0, 0]);
      add(extrudeYZ(T, vertOut, 0.032, 0.007, vertHole), pal.gold, t8, [0, 0.02, 0], [0.10, 0, 0]);
      add(new T.OctahedronGeometry(0.15, 0), pal.glow, t8, [0, 0.06, -0.38], [0.10, 0, PI * 0.25], [0.88, 0.88, 1.85]);
    } else if (id === 'fond_lumiere') {
      // Aurélios : Lance solaire séraphique dorée & étoile-auréole radiante à 4 branches
      const wingGuardPts = [
        [0, 0.02], [0.14, -0.04], [0.34, -0.18], [0.28, -0.27], [0.36, -0.36], [0.16, -0.30], [0.07, -0.20],
        [0, -0.24], [-0.07, -0.20], [-0.16, -0.30], [-0.36, -0.36], [-0.28, -0.27], [-0.34, -0.18], [-0.14, -0.04]
      ];
      const spearPts = [
        [0, -0.04], [0.10, -0.24], [0.13, -0.44], [0.07, -0.68],
        [0, -0.92], [-0.07, -0.68], [-0.13, -0.44], [-0.10, -0.24]
      ];
      add(extrudeXZ(T, wingGuardPts, 0.028, 0.006), pal.gold, t8, [0, 0.02, 0], [0.08, 0, 0]);
      add(extrudeXZ(T, spearPts, 0.030, 0.008), pal.plate, t8, [0, 0.02, 0], [0.08, 0, 0]);
      add(new T.TorusGeometry(0.22, 0.022, 6, 18), pal.gold, t8, [0, 0.05, -0.34], [PI * 0.5 + 0.08, 0, 0]);
      add(extrudeXZ(T, starPts(4, 0.23, 0.055), 0.050, 0.006), pal.glow2, t8, [0, 0.05, -0.34], [0.08, 0, 0]);
    } else {
      // Nocthéris (fond_ombre) : Faux-croissant tranchant d'argent lunaire & étoile d'améthyste lumineuse
      const hiltPts = [
        [0, 0.02], [0.12, -0.04], [0.24, -0.16], [0.11, -0.15], [0.05, -0.24],
        [0, -0.18], [-0.05, -0.24], [-0.11, -0.15], [-0.24, -0.16], [-0.12, -0.04]
      ];
      const scytheBodyPts = [
        [-0.05, 0.04], [-0.18, 0.24], [-0.46, 0.34], [-0.72, 0.24], [-0.82, 0.02],
        [-0.70, -0.24], [-0.62, -0.04], [-0.52, 0.13], [-0.30, 0.15], [-0.14, 0.00]
      ];
      const scytheEdgePts = [
        [-0.16, 0.26], [-0.46, 0.38], [-0.75, 0.27], [-0.86, 0.02],
        [-0.72, -0.28], [-0.76, -0.02], [-0.68, 0.20], [-0.46, 0.30], [-0.21, 0.21]
      ];
      add(extrudeXZ(T, hiltPts, 0.032, 0.006), pal.silver, t8, [0, 0.02, 0], [0.06, 0, 0]);
      add(extrudeYZ(T, scytheBodyPts, 0.026, 0.007), pal.plate, t8, [0, 0.02, 0], [0.06, 0, 0]);
      add(extrudeYZ(T, scytheEdgePts, 0.030, 0.005), pal.silver, t8, [0, 0.02, 0], [0.06, 0, 0]);
      add(extrudeYZ(T, starPts(4, 0.145, 0.038), 0.046, 0.006), pal.glow, t8, [0, 0.005, -0.39], [0.06, 0, 0]);
    }
  }

  /* ==================== POINT D'ENTRÉE PRINCIPAL ==================== */
  function build(m, c, ctx) {
    if (!m || !c || !ctx || !ctx.bi) return;
    const id = c.id || 'fond_feu';
    const look = c.look || {};
    const B = look.bulk || 1;
    const NK = look.neck || 1;
    const TL = look.tailL || 1;

    // Matériau de nageoire translucide bioluminescente dédié à Océanar (enregistré dans m.mats via ctx.ME)
    const finMat = id === 'fond_eau'
      ? ctx.ME('#22d3ee', '#0ea5e9', 1.55, { transparent: true, opacity: 0.78, roughness: 0.08, metalness: 0.15, side: ctx.T.DoubleSide })
      : null;

    buildTorso(id, B, ctx, finMat);
    buildNeck(id, m, NK, ctx, finMat);
    buildTail(id, m, TL, ctx, finMat);
  }

  window.FondateursTorse = { build };
})();
