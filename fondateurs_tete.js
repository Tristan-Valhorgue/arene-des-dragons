/* Arène des Dragons — Sculpteur 3D Royal : Têtes, Mâchoires & Couronnes des 5 Fondateurs Primordiaux
   (Pyrothar, Océanar, Sylvérian, Aurélios, Nocthéris) — Three.js r128. */
(function () {
  'use strict';

  /* ==================== GÉOMÉTRIES PROCÉDURALES PARTAGÉES ==================== */

  function extrude(T, shape, depth, bevel) {
    const b = bevel == null ? 0.006 : bevel;
    const geo = new T.ExtrudeGeometry(shape, {
      depth: depth,
      bevelEnabled: b > 0,
      bevelThickness: b,
      bevelSize: b * 0.85,
      bevelSegments: 1,
      curveSegments: 6
    });
    geo.translate(0, 0, -depth * 0.5);
    geo.computeVertexNormals();
    return geo;
  }

  // Helper d'ajout en ordre Euler 'ZYX' (applique Ry d'abord puis Rz en espace monde pour éventer proprement en ±X)
  function addZYX(add, geo, mat, par, pos, rot, sc) {
    const o = add(geo, mat, par, pos, null, sc);
    o.rotation.order = 'ZYX';
    if (rot) o.rotation.set(rot[0], rot[1], rot[2]);
    return o;
  }

  // Lame profilée effilée dans XY (pointe vers +Y, courbée vers -X -> en rot.y = -PI/2 : balayée vers -Z)
  function mkSweptBlade(T, len, wBase, sweep, depth, bevel) {
    const sh = new T.Shape();
    sh.moveTo(-wBase * 0.55, 0);
    sh.quadraticCurveTo(-wBase * 0.65 - sweep * 0.35, len * 0.52, -sweep, len);
    sh.quadraticCurveTo(wBase * 0.25 - sweep * 0.45, len * 0.45, wBase * 0.48, 0);
    sh.closePath();
    return extrude(T, sh, depth || 0.018, bevel);
  }

  // Écusson frontal / plaque de museau : épaule large vers +Y (front), pointe effilée vers -Y (museau/menton)
  function mkShieldPlate(T, w, h, depth, bevel) {
    const sh = new T.Shape();
    sh.moveTo(0, h * 0.46);
    sh.lineTo(w * 0.5, h * 0.16);
    sh.lineTo(w * 0.34, -h * 0.28);
    sh.lineTo(0, -h * 0.58);
    sh.lineTo(-w * 0.34, -h * 0.28);
    sh.lineTo(-w * 0.5, h * 0.16);
    sh.closePath();
    return extrude(T, sh, depth || 0.022, bevel);
  }

  // Ailette / lame latérale profilée (racine en (0,0), pointe balayée vers -X -> en rot.y = -PI/2 - s*yaw : vers -Z et ±X)
  function mkCheekBlade(T, len, hBase, curveY, depth) {
    const sh = new T.Shape();
    sh.moveTo(0.02, hBase * 0.45);
    sh.quadraticCurveTo(-len * 0.45, hBase * 0.55 + curveY * 0.4, -len, curveY);
    sh.quadraticCurveTo(-len * 0.52, -hBase * 0.45 + curveY * 0.2, 0.01, -hBase * 0.55);
    sh.closePath();
    return extrude(T, sh, depth || 0.014, 0.004);
  }

  // Étoile facettée à N pointes (alternant pointes cardinales et diagonales si alt=true)
  function mkStarGeo(T, pts, rOut, rIn, depth, alt) {
    const sh = new T.Shape();
    const total = pts * 2;
    for (let i = 0; i < total; i++) {
      const a = (i * Math.PI) / pts + Math.PI * 0.5;
      let r = i % 2 === 0 ? rOut : rIn;
      if (alt && i % 2 === 0 && (i / 2) % 2 === 1) r = rOut * 0.72;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
    }
    sh.closePath();
    return extrude(T, sh, depth || 0.022, 0.006);
  }

  // Croissant lunaire effilé vers le haut (XY, ventre en -Y, cornes vers +Y)
  function mkCrescentGeo(T, R, yBot, depth) {
    const sh = new T.Shape();
    const aRight = Math.PI * 0.16;
    const aLeft = -Math.PI * 1.16;
    const steps = 18;
    const xTip = Math.cos(aRight) * R;
    const yTip = Math.sin(aRight) * R;

    // Arc extérieur (pointe droite -> ventre bas -> pointe gauche)
    for (let i = 0; i <= steps; i++) {
      const a = aRight + (aLeft - aRight) * (i / steps);
      const x = Math.cos(a) * R, y = Math.sin(a) * R;
      if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
    }

    // Arc intérieur exact reliant (-xTip, yTip) -> (0, yBot) -> (+xTip, yTip)
    const cy = (xTip * xTip + yTip * yTip - yBot * yBot) / (2 * (yTip - yBot));
    const rIn = cy - yBot;
    let inStart = Math.atan2(yTip - cy, -xTip);
    const inEnd = Math.atan2(yTip - cy, xTip);
    if (inStart > inEnd) inStart -= Math.PI * 2;

    for (let i = 1; i < steps; i++) {
      const a = inStart + (inEnd - inStart) * (i / steps);
      sh.lineTo(Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
    }
    sh.closePath();
    return extrude(T, sh, depth || 0.024, 0.007);
  }

  // Arceau frontal / diadème en U incurvé dans XZ (sommet de l'arc vers +Z)
  function mkTiaraArch(T, rx, rz, h, thick) {
    const sh = new T.Shape();
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * (0.12 + 0.76 * (i / n));
      const x = Math.cos(a) * rx, y = Math.sin(a) * rz;
      if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
    }
    for (let i = n; i >= 0; i--) {
      const a = Math.PI * (0.12 + 0.76 * (i / n));
      const x = Math.cos(a) * (rx - thick), y = Math.sin(a) * (rz - thick * 1.15);
      sh.lineTo(x, y);
    }
    sh.closePath();
    const g = extrude(T, sh, h, 0.004);
    g.rotateX(Math.PI * 0.5);
    return g;
  }

  /* ==================== 1. PYROTHAR (fond_feu) — EMPEREUR DU BRASIER ==================== */
  function buildFeu(head, jaw, ctx) {
    const { T, PI, ME, add, seg, pal } = ctx;
    const obs = pal.plate;
    const gold = pal.gold;
    const magma = pal.glow;
    const ember = ME('#ff5500', '#ff3300', 2.25, { roughness: 0.14, metalness: 0.25 });

    // 1) Plaque frontale articulée en obsidienne + cœur de braise + arêtes sourcilières (au-dessus des yeux y >= 0.20)
    const browKeyGeo = mkShieldPlate(T, 0.22, 0.19, 0.030, 0.007);
    add(browKeyGeo, obs, head, [0, 0.248, 0.155], [-PI * 0.5 + 0.34, 0, 0]);
    add(new T.OctahedronGeometry(0.038, 0), ember, head, [0, 0.268, 0.178], [0.28, PI * 0.25, 0], [0.85, 1.25, 0.55]);

    const browWingGeo = mkCheekBlade(T, 0.22, 0.052, 0.032, 0.020);
    for (const s of [-1, 1]) {
      // Arche sourcilière haute, évasée vers l'extérieur, bien au-dessus de l'œil (±0.178, 0.075, +0.21)
      addZYX(add, browWingGeo, obs, head, [s * 0.145, 0.215, 0.205], [0, -PI * 0.5 - s * 0.28, -s * 0.22]);
    }

    // 3 plaques chevauchantes le long de l'arête nasale (z = +0.30..+0.62, jamais autour du nez)
    const nasalGeo = mkShieldPlate(T, 0.145, 0.145, 0.022, 0.005);
    const nasalSteps = [
      { z: 0.30, y: 0.176, sc: [1.05, 1.00, 1.00] },
      { z: 0.44, y: 0.118, sc: [0.88, 0.92, 0.95] },
      { z: 0.58, y: 0.064, sc: [0.70, 0.82, 0.85] }
    ];
    nasalSteps.forEach(p => {
      add(nasalGeo, obs, head, [0, p.y, p.z], [-PI * 0.5 + 0.41, 0, 0], p.sc);
    });

    // Filigrane d'or martelé courant sur l'arête nasale
    seg([0, 0.262, 0.18], [0, 0.165, 0.40], 0.014, 0.011, gold, head, 6);
    seg([0, 0.165, 0.40], [0, 0.068, 0.65], 0.011, 0.005, gold, head, 6);

    // 2) Couronne impériale à 5 pointes balayées en arrière (obsidienne + lames de magma incandescent)
    const bandGeo = mkTiaraArch(T, 0.23, 0.18, 0.040, 0.030);
    add(bandGeo, gold, head, [0, 0.235, -0.05], [-0.28, PI, 0]);

    const crownSpecs = [
      { s:  0, x:  0.00, y: 0.245, z: -0.09, len: 0.44, w: 0.095, sw: 0.24, yaw: 0.00, fan: 0.00, hot: 1 },
      { s: -1, x: -0.10, y: 0.235, z: -0.10, len: 0.35, w: 0.078, sw: 0.20, yaw: 0.16, fan: 0.24, hot: 1 },
      { s:  1, x:  0.10, y: 0.235, z: -0.10, len: 0.35, w: 0.078, sw: 0.20, yaw: 0.16, fan: 0.24, hot: 1 },
      { s: -1, x: -0.19, y: 0.195, z: -0.08, len: 0.25, w: 0.065, sw: 0.16, yaw: 0.30, fan: 0.54, hot: 0 },
      { s:  1, x:  0.19, y: 0.195, z: -0.08, len: 0.25, w: 0.065, sw: 0.16, yaw: 0.30, fan: 0.54, hot: 0 }
    ];
    crownSpecs.forEach(sp => {
      const rot = [0, -PI * 0.5 - sp.s * sp.yaw, -sp.s * sp.fan];
      addZYX(add, mkSweptBlade(T, sp.len, sp.w, sp.sw, 0.022, 0.005), obs, head, [sp.x, sp.y, sp.z], rot);
      if (sp.hot) {
        addZYX(add, mkSweptBlade(T, sp.len * 0.85, sp.w * 0.42, sp.sw * 0.84, 0.010, 0.002), magma, head, [sp.x, sp.y + 0.018, sp.z + 0.026], rot);
      }
    });

    // 3) Doubles ailettes de joue dorées encadrant la mâchoire (y ≈ -0.06, évasées vers l'extérieur)
    const cheekObsGeo = mkCheekBlade(T, 0.27, 0.082, 0.028, 0.018);
    const cheekGoldGeo = mkCheekBlade(T, 0.24, 0.030, 0.014, 0.022);
    for (const s of [-1, 1]) {
      const rot = [0, -PI * 0.5 - s * 0.42, s * 0.12];
      addZYX(add, cheekObsGeo, obs, head, [s * 0.175, -0.062, 0.025], rot);
      addZYX(add, cheekGoldGeo, gold, head, [s * 0.182, -0.072, 0.030], rot);
    }

    // 4) Mentonnière blindée & barbiche-pointe de magma sur m.jaw (s'ouvre lors des rugissements !)
    if (jaw) {
      add(mkShieldPlate(T, 0.18, 0.22, 0.028, 0.006), obs, jaw, [0, -0.095, 0.40], [-PI * 0.5 - 0.13, 0, 0]);
      add(mkShieldPlate(T, 0.13, 0.17, 0.018, 0.004), gold, jaw, [0, -0.108, 0.42], [-PI * 0.5 - 0.13, 0, 0]);
      seg([0, -0.105, 0.43], [0, -0.225, 0.60], 0.026, 0.004, ember, jaw, 6);
    }
  }

  /* ==================== 2. OCÉANAR (fond_eau) — SOUVERAIN DES MARÉES ==================== */
  function buildEau(head, jaw, ctx) {
    const { T, PI, ME, add, seg, pal } = ctx;
    const sapph = pal.plate;
    const silver = pal.silver;
    const glow = pal.glow;
    const glow2 = pal.glow2;
    const finWeb = ME('#22d3ee', '#0ea5e9', 1.35, {
      transparent: true, opacity: 0.72, side: T.DoubleSide, roughness: 0.12, metalness: 0.22
    });
    const iceGem = ME('#c8f7ff', '#38bdf8', 1.85, {
      transparent: true, opacity: 0.92, roughness: 0.08, metalness: 0.28
    });

    // 1) Diadème frontal sculpté en platine-argent + diamant de glace facetté + crête nasale
    const tiaraGeo = mkTiaraArch(T, 0.215, 0.145, 0.036, 0.026);
    add(tiaraGeo, silver, head, [0, 0.238, 0.08], [0.22, 0, 0]);

    // Joyau frontal diamant-glace & deux cristaux latéraux
    add(new T.OctahedronGeometry(0.048, 0), iceGem, head, [0, 0.268, 0.185], [0.32, PI * 0.25, 0], [0.76, 1.38, 0.55]);
    for (const s of [-1, 1]) {
      add(new T.OctahedronGeometry(0.028, 0), glow2, head, [s * 0.105, 0.248, 0.145], [0.25, PI * 0.25, -s * 0.35], [0.65, 1.35, 0.55]);
    }

    // Crête nasale saphir & arête platine
    add(mkShieldPlate(T, 0.115, 0.24, 0.020, 0.005), sapph, head, [0, 0.145, 0.37], [-PI * 0.5 + 0.42, 0, 0]);
    seg([0, 0.245, 0.20], [0, 0.062, 0.63], 0.012, 0.004, silver, head, 6);

    // 2) Couronne-nageoire bioluminescente à 7 rayons derrière le crâne
    const finFan = new T.Group();
    finFan.position.set(0, 0.205, -0.10);
    finFan.rotation.x = -0.58;
    head.add(finFan);

    const rayAngles = [-0.96, -0.64, -0.32, 0, 0.32, 0.64, 0.96];
    const rayLens   = [0.33, 0.42, 0.50, 0.57, 0.50, 0.42, 0.33];
    const tips = [];

    for (let i = 0; i < 7; i++) {
      const a = PI * 0.5 + rayAngles[i];
      const r0 = 0.035, r1 = rayLens[i];
      const p0 = [Math.cos(a) * r0, Math.sin(a) * r0, 0];
      const p1 = [Math.cos(a) * r1, Math.sin(a) * r1, 0];
      seg(p0, p1, 0.012, 0.0035, silver, finFan, 6);
      tips.push({ a, r: r1, x: p1[0], y: p1[1] });
    }

    // Membrane palmée festonnée reliant exactement les 7 rayons
    const webSh = new T.Shape();
    webSh.moveTo(tips[0].x, tips[0].y);
    for (let i = 0; i < tips.length - 1; i++) {
      const tA = tips[i], tB = tips[i + 1];
      const midA = (tA.a + tB.a) * 0.5;
      const midR = Math.min(tA.r, tB.r) * 0.78;
      webSh.quadraticCurveTo(Math.cos(midA) * midR, Math.sin(midA) * midR, tB.x, tB.y);
    }
    webSh.lineTo(Math.cos(tips[6].a) * 0.04, Math.sin(tips[6].a) * 0.04);
    webSh.lineTo(Math.cos(tips[0].a) * 0.04, Math.sin(tips[0].a) * 0.04);
    webSh.closePath();
    add(new T.ShapeGeometry(webSh, 5), finWeb, finFan, [0, 0, -0.003]);

    // 3) Nageoires de joue cristallines + barbillons abyssaux fluides (via ctx.seg)
    const cheekFinGeo = mkCheekBlade(T, 0.28, 0.095, -0.025, 0.009);
    for (const s of [-1, 1]) {
      // Nageoire de joue translucide évasée vers l'extérieur + arête platine
      addZYX(add, cheekFinGeo, finWeb, head, [s * 0.172, -0.055, 0.02], [0, -PI * 0.5 - s * 0.48, s * 0.14]);
      seg([s * 0.172, -0.032, 0.03], [s * 0.34, -0.068, -0.22], 0.011, 0.003, silver, head, 6);

      // Barbillon abyssal fluide partant du museau (z = +0.55 -> +0.13, x = ±0.13 -> ±0.43)
      const b0 = [s * 0.132, -0.058, 0.55];
      const b1 = [s * 0.255, -0.075, 0.41];
      const b2 = [s * 0.365, -0.098, 0.27];
      const b3 = [s * 0.430, -0.072, 0.13];
      seg(b0, b1, 0.014, 0.010, glow, head, 6);
      seg(b1, b2, 0.010, 0.007, glow, head, 6);
      seg(b2, b3, 0.007, 0.003, glow2, head, 6);
    }

    // 4) Plaque de mâchoire inférieure en saphir & argent sur m.jaw
    if (jaw) {
      add(mkShieldPlate(T, 0.165, 0.23, 0.024, 0.005), sapph, jaw, [0, -0.092, 0.39], [-PI * 0.5 - 0.12, 0, 0]);
      seg([0, -0.106, 0.22], [0, -0.118, 0.61], 0.013, 0.005, silver, jaw, 6);
    }
  }

  /* ==================== 3. SYLVÉRIAN (fond_nature) — GARDIEN DES ORIGINES ==================== */
  function buildNature(head, jaw, ctx) {
    const { T, PI, M, add, seg, pal } = ctx;
    const jade = pal.plate;
    const gold = pal.gold;
    const emerald = pal.glow;
    const bark = M('#4b3019', { metalness: 0.18, roughness: 0.62 });

    // 1) Ramures royales 3D multi-branches (bois sculpté + andouillers dorés + anneaux-lianes + émeraudes)
    const vineRingGeo = new T.TorusGeometry(0.038, 0.008, 6, 10);
    const emCrystalGeo = new T.OctahedronGeometry(0.036, 0);

    for (const s of [-1, 1]) {
      const p0 = [s * 0.125, 0.215, -0.05];
      const p1 = [s * 0.275, 0.455, -0.14];
      const p2 = [s * 0.475, 0.755, -0.25];
      const p3 = [s * 0.650, 1.050, -0.35];

      // Perche principale en bois ancien sculpté
      seg(p0, p1, 0.036, 0.029, bark, head, 7);
      seg(p1, p2, 0.029, 0.021, bark, head, 7);
      seg(p2, p3, 0.021, 0.006, bark, head, 6);

      // 3 andouillers secondaires dorés élancés
      seg(p1, [s * 0.355, 0.595, 0.035], 0.016, 0.004, gold, head, 6);   // andouiller frontal
      seg(p2, [s * 0.345, 0.960, -0.17], 0.015, 0.004, gold, head, 6);   // pointe intérieure
      seg(p2, [s * 0.685, 0.870, -0.20], 0.014, 0.004, gold, head, 6);   // pointe latérale

      // Anneau-liane d'or enserrant la fourche principale
      add(vineRingGeo, gold, head, [p1[0], p1[1], p1[2]], [0.55, s * 0.35, -s * 0.55]);

      // Cristaux d'émeraude facettés nichés dans les fourches des ramures
      add(emCrystalGeo, emerald, head, [p1[0] + s * 0.01, p1[1] + 0.048, p1[2] + 0.02], [0.25, PI * 0.25, -s * 0.22], [0.75, 1.45, 0.65]);
      add(emCrystalGeo, emerald, head, [p2[0] - s * 0.01, p2[1] + 0.048, p2[2] + 0.01], [0.18, PI * 0.25, s * 0.18], [0.68, 1.38, 0.60]);
    }

    // 2) Écu frontal en jade sculpté & or + pierre-cœur d'émeraude + crêtes de joues feuillues
    add(mkShieldPlate(T, 0.21, 0.28, 0.026, 0.006), jade, head, [0, 0.202, 0.240], [-PI * 0.5 + 0.43, 0, 0]);
    seg([0, 0.262, 0.14], [0, 0.082, 0.58], 0.012, 0.005, gold, head, 6);
    add(new T.OctahedronGeometry(0.045, 0), emerald, head, [0, 0.262, 0.168], [0.30, PI * 0.25, 0], [0.85, 1.22, 0.52]);

    // Crêtes de joues feuillues évasées vers l'extérieur (jade sculpté, bien en dessous des yeux)
    const leafCheekGeo = mkCheekBlade(T, 0.26, 0.092, 0.045, 0.016);
    for (const s of [-1, 1]) {
      addZYX(add, leafCheekGeo, jade, head, [s * 0.175, -0.058, 0.015], [0, -PI * 0.5 - s * 0.44, s * 0.14]);
    }

    // 3) Mentonnière moussue bordée d'or sur m.jaw
    if (jaw) {
      add(mkShieldPlate(T, 0.175, 0.22, 0.026, 0.006), jade, jaw, [0, -0.095, 0.40], [-PI * 0.5 - 0.13, 0, 0]);
      add(mkShieldPlate(T, 0.135, 0.185, 0.016, 0.004), gold, jaw, [0, -0.109, 0.425], [-PI * 0.5 - 0.13, 0, 0]);
    }
  }

  /* ==================== 4. AURÉLIOS (fond_lumiere) — LAME DE LA PREMIÈRE AUBE ==================== */
  function buildLumiere(head, jaw, ctx) {
    const { T, PI, add, seg, pal } = ctx;
    const ivory = pal.plate;
    const gold = pal.gold;
    const sunGlow = pal.glow;
    const pureGlow = pal.glow2;

    // 1) Heaume-crête de paladin en ivoire & or + diadème solaire radiant (z = +0.16)
    add(mkShieldPlate(T, 0.165, 0.34, 0.024, 0.005), ivory, head, [0, 0.158, 0.34], [-PI * 0.5 + 0.42, 0, 0]);
    seg([0, 0.258, 0.15], [0, 0.068, 0.65], 0.013, 0.004, gold, head, 6);

    // Arches sourcilières dorées de paladin (hautes au-dessus des yeux y >= 0.20, évasées vers l'extérieur)
    const browArchGeo = mkCheekBlade(T, 0.23, 0.048, 0.045, 0.018);
    for (const s of [-1, 1]) {
      addZYX(add, browArchGeo, gold, head, [s * 0.145, 0.218, 0.21], [0, -PI * 0.5 - s * 0.30, -s * 0.18]);
    }

    // Joyau diadème soleil radiant sur le front (z = +0.16)
    add(mkStarGeo(T, 8, 0.064, 0.028, 0.014, true), gold, head, [0, 0.268, 0.16], [-0.42, 0, 0]);
    add(new T.OctahedronGeometry(0.032, 0), pureGlow, head, [0, 0.275, 0.172], [0.35, PI * 0.25, 0], [0.85, 1.1, 0.55]);

    // 2) Auréole Solaire Séraphique ornée à 12 rayons derrière le crâne ([0, 0.30, -0.36])
    const halo = new T.Group();
    halo.position.set(0, 0.30, -0.36);
    halo.rotation.x = -0.16;
    head.add(halo);

    // Double anneau filigrane or & blanc lumineux
    add(new T.TorusGeometry(0.38, 0.014, 6, 26), gold, halo);
    add(new T.TorusGeometry(0.28, 0.010, 6, 22), pureGlow, halo);

    // 12 lances solaires alternées (6 longues en or + 6 intermédiaires blanc-or incandescent)
    const spearGeo = new T.OctahedronGeometry(1, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6 + PI * 0.5; // i=0 plein haut (+Y), i=6 plein bas (-Y)
      const isLong = i % 2 === 0;
      const len = i === 6 ? 0.08 : (isLong ? 0.23 : 0.14);
      const rMid = 0.38 + len * 0.52;
      const w = isLong ? 0.024 : 0.017;
      add(
        spearGeo,
        isLong ? gold : sunGlow,
        halo,
        [Math.cos(a) * rMid, Math.sin(a) * rMid, 0],
        [0, 0, a - PI * 0.5],
        [w, len * 0.62, 0.010]
      );
    }

    // 3) Petites crêtes d'oreilles ailées flanquant les tempes (x = ±0.24, évasées vers l'extérieur)
    const earWingGeo = mkCheekBlade(T, 0.24, 0.078, 0.095, 0.013);
    const earRimGeo  = mkCheekBlade(T, 0.22, 0.026, 0.095, 0.016);
    for (const s of [-1, 1]) {
      const rot = [0, -PI * 0.5 - s * 0.52, -s * 0.24];
      addZYX(add, earWingGeo, ivory, head, [s * 0.235, 0.095, -0.06], rot);
      addZYX(add, earRimGeo, gold, head, [s * 0.242, 0.115, -0.055], rot);
    }

    // 4) Mentonnière dorée de paladin sur m.jaw
    if (jaw) {
      add(mkShieldPlate(T, 0.17, 0.22, 0.024, 0.005), ivory, jaw, [0, -0.092, 0.40], [-PI * 0.5 - 0.12, 0, 0]);
      add(mkShieldPlate(T, 0.125, 0.19, 0.016, 0.004), gold, jaw, [0, -0.106, 0.435], [-PI * 0.5 - 0.12, 0, 0]);
    }
  }

  /* ==================== 5. NOCTHÉRIS (fond_ombre) — GARDIEN DU PREMIER CRÉPUSCULE ==================== */
  function buildOmbre(head, jaw, ctx) {
    const { T, PI, ME, add, seg, pal } = ctx;
    const amy = pal.plate;
    const silver = pal.silver;
    const violetGlow = pal.glow;
    const starCore = pal.glow2;
    const starBlast = ME('#d8b4fe', '#a855f7', 2.2, { roughness: 0.10, metalness: 0.30 });

    // 1) Couronne Croissant Lune-Argent ([0, 0.42, -0.12]) berçant une étoile d'améthyste à 8 pointes
    const crescentGeo = mkCrescentGeo(T, 0.205, -0.130, 0.024);
    add(crescentGeo, silver, head, [0, 0.435, -0.12], [-0.20, 0, 0]);

    // Pont-diadème & étais d'argent reliant solidement le croissant au sommet du crâne
    seg([0, 0.235, -0.07], [0, 0.285, -0.095], 0.022, 0.016, amy, head, 6);
    for (const s of [-1, 1]) {
      seg([s * 0.105, 0.238, -0.08], [s * 0.135, 0.315, -0.11], 0.010, 0.005, silver, head, 6);
    }

    // Étoile d'améthyste facettée à 8 pointes flottant nettement dans le creux du croissant
    const star8Geo = mkStarGeo(T, 8, 0.105, 0.033, 0.022, true);
    add(star8Geo, starBlast, head, [0, 0.495, -0.110], [-0.18, 0, 0]);
    add(new T.OctahedronGeometry(0.030, 0), starCore, head, [0, 0.495, -0.100], [0.2, PI * 0.25, 0], [0.9, 0.9, 0.65]);

    // 2) Visière sourcilière de bal masqué (améthyste & argent) + arête nasale (sans jamais cacher les yeux)
    add(mkShieldPlate(T, 0.145, 0.31, 0.022, 0.005), amy, head, [0, 0.162, 0.33], [-PI * 0.5 + 0.42, 0, 0]);
    seg([0, 0.248, 0.16], [0, 0.065, 0.63], 0.011, 0.004, silver, head, 6);
    add(new T.OctahedronGeometry(0.030, 0), violetGlow, head, [0, 0.258, 0.182], [0.32, PI * 0.25, 0], [0.72, 1.32, 0.52]);

    // Ailes de visière sourcilière s'élançant haut au-dessus des yeux (y >= 0.20, évasées vers l'extérieur)
    const maskWingGeo = mkCheekBlade(T, 0.25, 0.056, 0.065, 0.016);
    const maskTrimGeo = mkCheekBlade(T, 0.24, 0.020, 0.068, 0.019);
    for (const s of [-1, 1]) {
      const rot = [0, -PI * 0.5 - s * 0.34, -s * 0.22];
      addZYX(add, maskWingGeo, amy, head, [s * 0.135, 0.212, 0.215], rot);
      addZYX(add, maskTrimGeo, silver, head, [s * 0.138, 0.228, 0.218], rot);
    }

    // 3) Doubles lames de joue en argent balayées vers l'arrière (y ≈ -0.055, évasées vers l'extérieur)
    const cheekAmyGeo = mkCheekBlade(T, 0.28, 0.070, 0.035, 0.014);
    const cheekSilGeo = mkCheekBlade(T, 0.29, 0.024, 0.028, 0.017);
    for (const s of [-1, 1]) {
      const rot = [0, -PI * 0.5 - s * 0.46, s * 0.10];
      addZYX(add, cheekAmyGeo, amy, head, [s * 0.175, -0.055, 0.025], rot);
      addZYX(add, cheekSilGeo, silver, head, [s * 0.182, -0.066, 0.030], rot);
    }

    // 4) Pointe de menton d'ombre bordée d'argent sur m.jaw
    if (jaw) {
      add(mkShieldPlate(T, 0.16, 0.21, 0.024, 0.005), amy, jaw, [0, -0.094, 0.39], [-PI * 0.5 - 0.12, 0, 0]);
      seg([0, -0.102, 0.45], [0, -0.195, 0.64], 0.018, 0.003, silver, jaw, 6);
      add(new T.OctahedronGeometry(0.022, 0), violetGlow, jaw, [0, -0.112, 0.36], [0.2, PI * 0.25, 0], [0.8, 1.2, 0.5]);
    }
  }

  /* ==================== POINT D'ENTRÉE DU MODULE ==================== */
  function build(m, c, ctx) {
    if (!m || !m.head || !c || !ctx) return;
    const head = m.head;
    const jaw = m.jaw || null;
    switch (c.id) {
      case 'fond_feu':     buildFeu(head, jaw, ctx);     break;
      case 'fond_eau':     buildEau(head, jaw, ctx);     break;
      case 'fond_nature':  buildNature(head, jaw, ctx);  break;
      case 'fond_lumiere': buildLumiere(head, jaw, ctx); break;
      case 'fond_ombre':   buildOmbre(head, jaw, ctx);   break;
    }
  }

  window.FondateursTete = { build };
})();
