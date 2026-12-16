/* Arène des Dragons — Modèles 3D Sculptés & Animations Uniques des 10 Boss Exclusifs du Donjon (v166).
   Chaque boss possède une architecture 3D, une silhouette, une animation d'attente (djAnim)
   et des animations d'attaque (basic / special / ult / phase skills) 100 % uniques. */
(function () {
  'use strict';
  let EV = null;
  const _ = c => EV(c);
  const PI = Math.PI;

  /* ==================== HELPERS GÉOMÉTRIE & MATÉRIAUX ==================== */
  function mkRig(team, size, baseMul) {
    const T3 = _('T3'), BM = _('BM'), TEAMC = _('TEAMC');
    const G = () => new THREE.Group();
    const outer = G(), inner = G(), fig = G(), body = G(), bi = G(), head = G(), ch = G();
    const by = 1.05;
    outer.add(inner); inner.add(fig); fig.add(body); body.add(bi);
    fig.scale.setScalar(size);
    body.position.set(0, by, 0);
    bi.position.set(0, -by, 0);
    ch.position.set(0, 1.6, 0); bi.add(ch);
    const nk = [G(), G(), G()];
    nk[0].position.set(0, 2.0, 0); bi.add(nk[0]); nk[0].add(nk[1]); nk[1].add(nk[2]);
    head.position.set(0, 0.22, 0); nk[2].add(head);
    const eyes = G(), jaw = G(), sn = new THREE.Object3D(), handR = new THREE.Object3D();
    head.add(eyes); head.add(jaw); head.add(sn); bi.add(handR);
    sn.position.set(0, 0, 0.35); handR.position.set(0.6, 1.5, 0.4);
    const wing0 = () => { const g = G(), h = G(); g.add(h); g.h = h; bi.add(g); return g; };
    const wingL = wing0(), wingR = wing0();
    const armL = G(), armR = G(), legL = G(), legR = G();
    armL.k = G(); armR.k = G(); legL.k = G(); legR.k = G();
    bi.add(armL, armR); fig.add(legL, legR);
    const tsg = [G(), G(), G()]; bi.add(tsg[0]); tsg[0].add(tsg[1]); tsg[1].add(tsg[2]);

    const blob = new THREE.Mesh(
      new THREE.CircleGeometry(1.05 * size, 24),
      new THREE.MeshBasicMaterial({ toneMapped: false, map: T3.glowTex, color: '#000000', transparent: true, opacity: 0.58, depthWrite: false })
    );
    blob.rotation.x = -PI / 2; blob.position.y = 0.03; outer.add(blob);

    const base = new THREE.Mesh(new THREE.RingGeometry(1.12 * (baseMul || 1), 1.24 * (baseMul || 1), 48), BM(TEAMC[team] || '#ff5a5f', 0.75));
    base.rotation.x = -PI / 2; base.position.y = 0.04; outer.add(base);

    const bub = new THREE.Mesh(new THREE.SphereGeometry(1.85 * size, 18, 14), BM('#8fd0ff', 0.18));
    bub.position.set(0, 1.45 * size, 0); bub.visible = false; outer.add(bub);

    const halo = G(); halo.position.y = 3.15 * size; outer.add(halo); halo.visible = false;
    for (let k = 0; k < 3; k++) {
      const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.14), new THREE.MeshBasicMaterial({ toneMapped: false, color: '#ffe14d' }));
      o.position.set(Math.cos(k * 2.1) * 0.5, 0, Math.sin(k * 2.1) * 0.5);
      halo.add(o);
    }

    const mats = [];
    const M = (color, opt) => {
      const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0.15, envMapIntensity: 1.0 }, opt || {}));
      m.userData.e = m.emissive ? m.emissive.clone() : new THREE.Color(0x000000);
      mats.push(m);
      return m;
    };
    const ME = (color, em, ei, opt) => M(color, Object.assign({ emissive: em || color, emissiveIntensity: ei == null ? 1.15 : ei, roughness: 0.25, metalness: 0.2 }, opt || {}));
    const glow = (col, sc, p, par, op) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        toneMapped: false, map: T3.glowTex, color: col, blending: THREE.AdditiveBlending,
        transparent: true, opacity: op == null ? 0.72 : op, depthWrite: false
      }));
      sp.scale.setScalar(sc);
      if (p) sp.position.set(p[0], p[1], p[2]);
      (par || bi).add(sp);
      return sp;
    };
    const addM = (geo, mat, par, pos, rot, sc) => {
      const o = new THREE.Mesh(geo, mat);
      if (pos) o.position.set(pos[0], pos[1], pos[2]);
      if (rot) o.rotation.set(rot[0], rot[1], rot[2]);
      if (sc) o.scale.set(sc[0], sc[1], sc[2]);
      o.castShadow = true; o.receiveShadow = true;
      (par || bi).add(o);
      return o;
    };

    const m = {
      neck: nk[0], nsg: nk, tsg, outer, inner, fig, body, bi, by, head, armL, armR, legL, legR,
      kn: [armL.k, armR.k, legL.k, legR.k], handR, eyes, jaw, sn, tail: tsg[0],
      wingL, wingR, wh: [wingL.h, wingR.h], ch, blob, mats, bub, halo, base, size,
      fly: 0, fk: 1, tk: 0, ly: 0, ph: Math.random() * 6, g: outer, djBoss: 1
    };
    return { m, G, M, ME, glow, addM };
  }

  /* ==================== 10 ARCHITECTURES 3D UNIQUES ==================== */
  function buildValkor(team, mul) {
    // Roi-Liche Squelettique : cage thoracique d'ivoire, couronne d'or flottante, cape déchirée, sceptre-faux, 3 crânes orbitaux
    const { m, G, M, ME, glow, addM } = mkRig(team, 1.18 * mul);
    const bone = M('#d9d2c5', { roughness: 0.55, metalness: 0.08 });
    const dark = M('#160e24', { roughness: 0.75, side: THREE.DoubleSide });
    const gold = M('#eab308', { metalness: 0.88, roughness: 0.22, envMapIntensity: 1.5 });
    const vio = ME('#c084fc', '#a855f7', 1.4);
    const eyeM = ME('#ffd166', '#ffd166', 1.9);

    // Robe spectrale flottante
    addM(new THREE.CylinderGeometry(0.28, 0.72, 1.45, 10, 1, true), dark, m.bi, [0, 0.85, 0]);
    addM(new THREE.TorusGeometry(0.68, 0.06, 6, 18), vio, m.bi, [0, 0.16, 0], [PI / 2, 0, 0]);
    // Colonne + cage thoracique d'ivoire
    addM(new THREE.CylinderGeometry(0.11, 0.13, 1.15, 8), bone, m.bi, [0, 1.5, -0.05]);
    for (let i = 0; i < 4; i++) {
      addM(new THREE.TorusGeometry(0.28 - i * 0.025, 0.032, 6, 16, PI * 1.45), bone, m.bi, [0, 1.42 + i * 0.15, 0.02], [PI / 2, 0, -PI * 0.22], [1.15, 0.9, 1]);
    }
    // Phylactère violet pulsant dans la cage thoracique
    const heart = addM(new THREE.OctahedronGeometry(0.16), vio, m.ch, [0, 0.06, 0.08]);
    glow('#a855f7', 1.1, [0, 0.06, 0.08], m.ch, 0.75);

    // Épaulières royales à pointes d'or
    [-1, 1].forEach(s => {
      addM(new THREE.SphereGeometry(0.25, 10, 8), dark, m.bi, [s * 0.56, 2.02, 0], [0, 0, s * -0.25], [1.15, 0.82, 1.05]);
      addM(new THREE.ConeGeometry(0.08, 0.52, 5), gold, m.bi, [s * 0.68, 2.26, 0], [0, 0, s * -0.45]);
      addM(new THREE.ConeGeometry(0.06, 0.34, 5), gold, m.bi, [s * 0.52, 2.28, 0.1], [0.2, 0, s * -0.18]);
    });
    // Cape royale déchirée
    const cape = G(); cape.position.set(0, 2.05, -0.26); m.bi.add(cape);
    [-0.36, 0, 0.36].forEach((x, idx) => {
      addM(new THREE.ConeGeometry(0.28, 1.75 - Math.abs(idx - 1) * 0.22, 4), dark, cape, [x, -0.82, -0.08], [0.16, 0, x * -0.35], [1, 1, 0.16]);
    });

    // Tête de Crâne + Couronne d'Or Flottante
    addM(new THREE.SphereGeometry(0.24, 12, 10), bone, m.head, [0, 0.08, 0], null, [0.92, 1.05, 1.0]);
    addM(new THREE.BoxGeometry(0.22, 0.12, 0.18), bone, m.head, [0, -0.12, 0.08]);
    [-1, 1].forEach(s => {
      addM(new THREE.SphereGeometry(0.055, 8, 6), dark, m.head, [s * 0.085, 0.06, 0.18]);
      addM(new THREE.SphereGeometry(0.032, 8, 6), eyeM, m.eyes, [s * 0.085, 0.06, 0.21]);
      glow('#ffd166', 0.34, [s * 0.085, 0.06, 0.23], m.eyes, 0.8);
    });
    const crown = G(); crown.position.set(0, 0.42, 0); m.head.add(crown);
    addM(new THREE.TorusGeometry(0.26, 0.032, 6, 18), gold, crown, [0, 0, 0], [PI / 2, 0, 0]);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2;
      addM(new THREE.ConeGeometry(0.045, k % 2 ? 0.26 : 0.38, 4), gold, crown, [Math.cos(a) * 0.25, 0.14, Math.sin(a) * 0.25]);
    }

    // Bras + Sceptre-Faux d'os et d'améthyste
    m.armR.position.set(0.62, 1.92, 0.08);
    addM(new THREE.CylinderGeometry(0.055, 0.045, 0.65, 7), bone, m.armR, [0, -0.28, 0.12], [0.4, 0, -0.1]);
    const staff = G(); staff.position.set(0.08, -0.52, 0.36); m.armR.add(staff);
    addM(new THREE.CylinderGeometry(0.035, 0.045, 2.55, 7), gold, staff, [0, 0.35, 0]);
    addM(new THREE.OctahedronGeometry(0.2), vio, staff, [0, 1.66, 0]);
    addM(new THREE.TorusGeometry(0.32, 0.03, 6, 16, PI * 1.25), bone, staff, [0.16, 1.56, 0], [0, 0, -0.4]);
    glow('#c084fc', 0.9, [0, 1.66, 0], staff, 0.85);
    m.handR.position.set(0.7, 2.2, 0.45);
    m.sn.position.set(0, 0.1, 0.35);

    m.armL.position.set(-0.62, 1.92, 0.08);
    addM(new THREE.CylinderGeometry(0.055, 0.045, 0.62, 7), bone, m.armL, [0, -0.28, 0.15], [0.55, 0, 0.15]);

    // 3 Crânes Spectraux Orbitaux
    const orb = G(); orb.position.set(0, 1.85, 0); m.bi.add(orb);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * PI * 2, sg = G();
      sg.position.set(Math.cos(a) * 1.12, Math.sin(k * 2) * 0.25, Math.sin(a) * 1.12);
      addM(new THREE.SphereGeometry(0.11, 8, 7), bone, sg);
      addM(new THREE.SphereGeometry(0.028, 6, 5), vio, sg, [-0.04, 0.02, 0.09]);
      addM(new THREE.SphereGeometry(0.028, 6, 5), vio, sg, [0.04, 0.02, 0.09]);
      glow('#a855f7', 0.45, [0, 0, 0], sg, 0.55);
      orb.add(sg);
    }

    m.djAnim = (t) => {
      const p = t + m.ph;
      m.body.position.y = m.by + 0.18 + Math.sin(p * 2.1) * 0.1;
      crown.rotation.y = p * 0.9;
      crown.position.y = 0.42 + Math.sin(p * 3.1) * 0.05;
      orb.rotation.y = -p * 1.25;
      heart.rotation.y = p * 2.2;
      heart.scale.setScalar(1 + Math.sin(p * 4) * 0.12);
      cape.rotation.x = 0.12 + Math.sin(p * 2.4) * 0.08;
      m.armR.rotation.x = Math.sin(p * 1.8) * 0.09;
      m.armL.rotation.x = -0.2 + Math.cos(p * 1.8) * 0.12;
      m.head.rotation.y = Math.sin(p * 0.9) * 0.16;
    };
    return m;
  }

  function buildGlaciaris(team, mul) {
    // Colosse de Glace Cristallin : torse facetté flottant, cœur glacier, épaules-glaciers, anneau de 6 lances de glace orbitales
    const { m, G, M, ME, glow, addM } = mkRig(team, 1.22 * mul);
    const ice = M('#5cc8ff', { roughness: 0.14, metalness: 0.35, envMapIntensity: 1.6, transparent: true, opacity: 0.9 });
    const deep = M('#0e3254', { roughness: 0.28, metalness: 0.5, envMapIntensity: 1.4 });
    const coreM = ME('#e0f7ff', '#38bdf8', 1.6);

    // Socle tourbillon de givre + jambes monolithes flottantes
    addM(new THREE.TorusGeometry(0.75, 0.07, 6, 20), coreM, m.fig, [0, 0.15, 0], [PI / 2, 0, 0]);
    [-1, 1].forEach(s => {
      addM(new THREE.ConeGeometry(0.24, 0.95, 5), deep, m.fig, [s * 0.36, 0.56, 0], [PI, 0, s * 0.12]);
      addM(new THREE.OctahedronGeometry(0.18), ice, m.fig, [s * 0.36, 0.95, 0.06]);
    });

    // Torse cristallin massif facetté
    addM(new THREE.DodecahedronGeometry(0.62, 0), deep, m.bi, [0, 1.65, 0], [0, 0.4, 0], [1.18, 1.12, 0.88]);
    addM(new THREE.ConeGeometry(0.42, 0.85, 5), ice, m.bi, [0, 1.08, 0], [PI, 0, 0]);
    const core = addM(new THREE.OctahedronGeometry(0.24), coreM, m.ch, [0, 0.08, 0.34]);
    glow('#38bdf8', 1.35, [0, 0.08, 0.36], m.ch, 0.85);

    // Épaules-Pics Glaciaires asymétriques
    [-1, 1].forEach(s => {
      addM(new THREE.ConeGeometry(0.28, 0.98, 5), ice, m.bi, [s * 0.78, 2.22, -0.05], [-0.15, s * 0.4, s * -0.35]);
      addM(new THREE.ConeGeometry(0.18, 0.65, 5), coreM, m.bi, [s * 0.95, 2.02, 0.12], [0.1, 0, s * -0.65]);
    });

    // Tête heaume-cristal + visière cyan
    addM(new THREE.OctahedronGeometry(0.32), deep, m.head, [0, 0.14, 0], [0, PI / 4, 0], [0.95, 1.15, 0.95]);
    addM(new THREE.BoxGeometry(0.36, 0.08, 0.14), coreM, m.eyes, [0, 0.16, 0.24]);
    glow('#7dd3fc', 0.65, [0, 0.16, 0.28], m.eyes, 0.85);
    [-0.14, 0, 0.14].forEach((x, idx) => {
      addM(new THREE.ConeGeometry(0.06, idx === 1 ? 0.56 : 0.38, 4), ice, m.head, [x, 0.52, -0.05], [-0.15, 0, x * -1.4]);
    });

    // Gantelets de glacier
    [-1, 1].forEach(s => {
      const a = s > 0 ? m.armR : m.armL;
      a.position.set(s * 0.82, 1.82, 0.05);
      addM(new THREE.OctahedronGeometry(0.22), deep, a, [0, -0.25, 0.08], null, [0.9, 1.35, 0.9]);
      addM(new THREE.ConeGeometry(0.22, 0.68, 5), ice, a, [s * 0.04, -0.74, 0.24], [0.55, 0, 0]);
    });

    // 6 Lances de Glace Orbitales
    const ring = G(); ring.position.set(0, 1.75, 0); m.bi.add(ring);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2;
      const sp = addM(new THREE.ConeGeometry(0.075, 0.92, 4), k % 2 ? ice : coreM, ring, [Math.cos(a) * 1.25, (k % 2 ? 0.22 : -0.18), Math.sin(a) * 1.25], [0, -a, 0.18]);
      sp.userData.bY = sp.position.y;
    }

    m.djAnim = (t) => {
      const p = t + m.ph;
      m.body.position.y = m.by + 0.14 + Math.sin(p * 1.8) * 0.09;
      ring.rotation.y = p * 1.15;
      ring.children.forEach((c, i) => { c.position.y = c.userData.bY + Math.sin(p * 3 + i) * 0.12; });
      core.rotation.y = p * 2.4; core.rotation.x = p * 1.3;
      m.armL.rotation.x = Math.sin(p * 1.6) * 0.12;
      m.armR.rotation.x = -Math.sin(p * 1.6) * 0.12;
      m.head.rotation.y = Math.sin(p * 0.8) * 0.14;
    };
    return m;
  }

  function buildMalefor(team, mul) {
    // Inquisiteur Maléfor : Archonte cuirassé fer-noir & or, 6 ailes-lames métalliques, halo de jugement, grande épée solaire
    const { m, G, M, ME, glow, addM } = mkRig(team, 1.2 * mul);
    const steel = M('#221c30', { metalness: 0.88, roughness: 0.24, envMapIntensity: 1.5 });
    const gold = M('#fbbf24', { metalness: 0.9, roughness: 0.18, envMapIntensity: 1.7 });
    const blaze = ME('#fff6cc', '#ffd166', 1.65);

    // Jambes cuirassées
    [-1, 1].forEach(s => {
      addM(new THREE.CylinderGeometry(0.14, 0.11, 0.95, 8), steel, m.fig, [s * 0.24, 0.52, 0]);
      addM(new THREE.BoxGeometry(0.18, 0.14, 0.34), gold, m.fig, [s * 0.24, 0.08, 0.08]);
    });
    // Cuirasse gothique + tabard
    addM(new THREE.CylinderGeometry(0.42, 0.26, 0.98, 8), steel, m.bi, [0, 1.56, 0], null, [1.15, 1, 0.82]);
    addM(new THREE.BoxGeometry(0.28, 0.85, 0.06), gold, m.bi, [0, 1.02, 0.22]);
    addM(new THREE.OctahedronGeometry(0.16), blaze, m.ch, [0, 0.05, 0.3]);
    glow('#ffd166', 0.95, [0, 0.05, 0.32], m.ch, 0.72);

    // Heaume cathédrale + visière en T lumineuse + Halo de Jugement
    addM(new THREE.CylinderGeometry(0.18, 0.24, 0.42, 8), steel, m.head, [0, 0.1, 0]);
    addM(new THREE.ConeGeometry(0.22, 0.46, 6), gold, m.head, [0, 0.48, -0.02]);
    addM(new THREE.BoxGeometry(0.3, 0.055, 0.08), blaze, m.eyes, [0, 0.12, 0.2]);
    addM(new THREE.BoxGeometry(0.055, 0.22, 0.08), blaze, m.eyes, [0, 0.02, 0.2]);
    glow('#fde047', 0.55, [0, 0.1, 0.25], m.eyes, 0.8);

    const jHalo = G(); jHalo.position.set(0, 2.25, -0.32); m.bi.add(jHalo);
    addM(new THREE.TorusGeometry(0.58, 0.038, 6, 28), gold, jHalo);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * PI * 2;
      addM(new THREE.ConeGeometry(0.04, 0.28, 4), blaze, jHalo, [Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0], [0, 0, a - PI / 2]);
    }

    // 6 Ailes-Lames d'acier & d'or (3 par côté)
    const bladesL = G(), bladesR = G();
    bladesL.position.set(-0.35, 1.85, -0.24); bladesR.position.set(0.35, 1.85, -0.24);
    m.bi.add(bladesL, bladesR);
    [-1, 1].forEach(s => {
      const par = s < 0 ? bladesL : bladesR;
      for (let i = 0; i < 3; i++) {
        const bg = G();
        bg.rotation.z = s * (-0.35 - i * 0.36);
        bg.rotation.y = s * -0.28;
        addM(new THREE.BoxGeometry(0.14, 1.45 - i * 0.18, 0.03), steel, bg, [s * 0.22, 0.72, 0]);
        addM(new THREE.BoxGeometry(0.05, 1.48 - i * 0.18, 0.04), blaze, bg, [s * 0.29, 0.74, 0]);
        par.add(bg);
      }
    });

    // Bras droit + Grande Épée Solaire
    m.armR.position.set(0.56, 1.88, 0.06);
    addM(new THREE.CylinderGeometry(0.09, 0.08, 0.65, 8), steel, m.armR, [0, -0.3, 0.12], [0.45, 0, -0.15]);
    const sword = G(); sword.position.set(0.08, -0.5, 0.44); sword.rotation.x = 0.28; m.armR.add(sword);
    addM(new THREE.BoxGeometry(0.12, 2.15, 0.04), gold, sword, [0, 0.95, 0]);
    addM(new THREE.BoxGeometry(0.05, 2.05, 0.055), blaze, sword, [0, 0.95, 0]);
    addM(new THREE.BoxGeometry(0.56, 0.1, 0.1), gold, sword, [0, -0.05, 0]);
    glow('#ffd166', 0.8, [0, 1.5, 0], sword, 0.65);

    m.armL.position.set(-0.56, 1.88, 0.06);
    addM(new THREE.CylinderGeometry(0.09, 0.08, 0.62, 8), steel, m.armL, [0, -0.3, 0.12], [0.35, 0, 0.15]);

    m.djAnim = (t) => {
      const p = t + m.ph;
      m.body.position.y = m.by + 0.1 + Math.sin(p * 2.2) * 0.07;
      jHalo.rotation.z = p * 0.75;
      bladesL.rotation.y = 0.2 + Math.sin(p * 2.5) * 0.16;
      bladesR.rotation.y = -0.2 - Math.sin(p * 2.5) * 0.16;
      m.armR.rotation.x = Math.sin(p * 1.9) * 0.1;
      m.head.rotation.y = Math.sin(p * 0.8) * 0.12;
    };
    return m;
  }

  function buildThalassor(team, mul) {
    // Hydre des Profondeurs : corps serpentin enroulé + 3 COUS ET TÊTES INDÉPENDANTS articulés à nageoires bioluminescentes !
    const { m, G, M, ME, glow, addM } = mkRig(team, 1.24 * mul, 1.25);
    const scale = M('#0a2d42', { roughness: 0.32, metalness: 0.25, envMapIntensity: 1.3 });
    const belly = M('#165b73', { roughness: 0.45 });
    const finM = ME('#2dd4bf', '#14b8a6', 0.95, { side: THREE.DoubleSide, transparent: true, opacity: 0.88 });
    const eyeM = ME('#99f6e4', '#5eead4', 1.8);

    // Base tourbillon marin + corps serpentin lové
    addM(new THREE.TorusGeometry(0.95, 0.12, 8, 28), finM, m.fig, [0, 0.12, 0], [PI / 2, 0, 0]);
    addM(new THREE.TorusGeometry(0.76, 0.28, 10, 22), scale, m.fig, [0, 0.35, -0.1], [PI / 2, 0, 0], [1.15, 0.95, 1]);
    addM(new THREE.SphereGeometry(0.62, 14, 12), scale, m.bi, [0, 0.95, 0], null, [1.22, 0.95, 1.15]);
    addM(new THREE.SphereGeometry(0.48, 12, 10), belly, m.bi, [0, 0.9, 0.22], null, [1.0, 0.85, 0.85]);

    // Queue marine dressée à l'arrière
    const tail = G(); tail.position.set(0, 0.65, -0.68); m.bi.add(tail);
    for (let i = 0; i < 4; i++) {
      addM(new THREE.SphereGeometry(0.26 - i * 0.045, 9, 8), scale, tail, [0, i * 0.26, -i * 0.28]);
    }
    addM(new THREE.ConeGeometry(0.36, 0.65, 4), finM, tail, [0, 1.12, -1.12], [-0.6, 0, 0], [1, 1, 0.15]);

    // 3 COUS ET TÊTES D'HYDRE INDÉPENDANTS !
    const hydraHeads = [];
    const cfg = [
      { x: 0, y: 1.32, z: 0.18, len: 1.18, yaw: 0, tilt: 0.15, sc: 1.12 },
      { x: -0.52, y: 1.18, z: 0.1, len: 1.02, yaw: -0.45, tilt: 0.22, sc: 0.92 },
      { x: 0.52, y: 1.18, z: 0.1, len: 1.02, yaw: 0.45, tilt: 0.22, sc: 0.92 }
    ];
    cfg.forEach((c, idx) => {
      const ng = G(); ng.position.set(c.x, c.y, c.z); ng.rotation.y = c.yaw; m.bi.add(ng);
      // 3 segments de cou sinueux
      const segs = 3;
      let cur = ng;
      for (let s = 0; s < segs; s++) {
        const sg = G(); sg.position.set(0, s === 0 ? 0 : c.len / segs, s === 0 ? 0 : 0.12);
        addM(new THREE.CylinderGeometry(0.14 * c.sc, 0.18 * c.sc, c.len / segs + 0.08, 9), scale, sg, [0, (c.len / segs) * 0.5, 0]);
        addM(new THREE.ConeGeometry(0.08, 0.28, 4), finM, sg, [0, (c.len / segs) * 0.5, -0.18], [-0.5, 0, 0], [0.25, 1, 1]);
        cur.add(sg); cur = sg;
      }
      // Tête serpentine à crocs & collerette abyssale
      const hd = G(); hd.position.set(0, c.len / segs + 0.05, 0.12); cur.add(hd);
      addM(new THREE.ConeGeometry(0.24 * c.sc, 0.62 * c.sc, 6), scale, hd, [0, 0.05, 0.22], [PI / 2, 0, 0], [1, 1, 0.72]);
      addM(new THREE.BoxGeometry(0.22 * c.sc, 0.09 * c.sc, 0.42 * c.sc), belly, hd, [0, -0.09, 0.18], [0.16, 0, 0]);
      // Collerette bioluminescente
      [-1, 1].forEach(s => {
        addM(new THREE.ConeGeometry(0.22 * c.sc, 0.46 * c.sc, 4), finM, hd, [s * 0.26 * c.sc, 0.06, -0.04], [0, 0, s * -1.15], [1, 1, 0.14]);
        addM(new THREE.SphereGeometry(0.042 * c.sc, 7, 6), eyeM, hd, [s * 0.12 * c.sc, 0.09, 0.26]);
        glow('#5eead4', 0.34 * c.sc, [s * 0.12 * c.sc, 0.09, 0.28], hd, 0.8);
      });
      hydraHeads.push({ ng, hd, idx, yaw: c.yaw });
    });
    m.sn.position.set(0, 2.55, 0.85);

    m.djAnim = (t) => {
      const p = t + m.ph;
      m.body.position.y = m.by + Math.sin(p * 2.0) * 0.06;
      tail.rotation.y = Math.sin(p * 2.4) * 0.26;
      hydraHeads.forEach((h, i) => {
        h.ng.rotation.x = 0.12 + Math.sin(p * 2.3 + i * 2.1) * 0.14;
        h.ng.rotation.z = Math.cos(p * 1.9 + i * 1.7) * 0.12;
        h.hd.rotation.y = Math.sin(p * 1.5 + i * 2.4) * 0.24;
      });
    };
    return m;
  }

  function buildMycora(team, mul) {
    // Reine des Spores : Arachnide-Fongique à 6 pattes articulées, gigantesque chapeau de champignon lumineux, sacs à spores
    const { m, G, M, ME, glow, addM } = mkRig(team, 1.2 * mul, 1.2);
    const chitin = M('#163022', { roughness: 0.38, metalness: 0.2 });
    const capM = M('#4c1d95', { roughness: 0.42, metalness: 0.12 });
    const lime = ME('#a3e635', '#84cc16', 1.45);
    const mag = ME('#e879f9', '#c084fc', 1.35);

    // 6 Pattes d'arachnide articulées
    const legs = [];
    for (let i = 0; i < 6; i++) {
      const side = i < 3 ? -1 : 1, row = i % 3;
      const lg = G();
      lg.position.set(side * 0.46, 0.92, (row - 1) * 0.42);
      lg.rotation.y = side * (row - 1) * 0.42;
      addM(new THREE.CylinderGeometry(0.06, 0.09, 0.85, 6), chitin, lg, [side * 0.36, 0.18, 0], [0, 0, side * -1.1]);
      addM(new THREE.CylinderGeometry(0.04, 0.065, 1.15, 6), chitin, lg, [side * 0.82, -0.32, 0], [0, 0, side * 0.22]);
      addM(new THREE.SphereGeometry(0.08, 7, 6), lime, lg, [side * 0.72, 0.32, 0]);
      m.bi.add(lg);
      legs.push({ lg, side, row });
    }

    // Abdomen bulbeux + sacs à spores bioluminescents
    addM(new THREE.SphereGeometry(0.62, 14, 12), chitin, m.bi, [0, 1.18, -0.25], null, [1.05, 0.85, 1.25]);
    [[-0.35, 1.32, -0.6], [0.35, 1.32, -0.6], [0, 1.48, -0.78]].forEach(p => {
      addM(new THREE.SphereGeometry(0.18, 10, 8), mag, m.bi, p);
      glow('#c084fc', 0.65, p, m.bi, 0.6);
    });

    // Gigantesque Chapeau de Champignon Lumineux sur le dos !
    const cap = G(); cap.position.set(0, 1.85, -0.15); m.bi.add(cap);
    addM(new THREE.SphereGeometry(1.12, 18, 12, 0, PI * 2, 0, PI * 0.54), capM, cap, [0, 0, 0], null, [1.1, 0.68, 1.1]);
    addM(new THREE.CylinderGeometry(0.95, 0.35, 0.18, 16), lime, cap, [0, 0.02, 0]);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * PI * 2, r = k === 0 ? 0 : 0.68;
      addM(new THREE.SphereGeometry(k === 0 ? 0.16 : 0.12, 8, 6), k % 2 ? lime : mag, cap, [Math.cos(a) * r, k === 0 ? 0.72 : 0.45, Math.sin(a) * r]);
    }
    glow('#84cc16', 1.6, [0, 0.1, 0], cap, 0.65);

    // Tête florale-insectoïde à 4 yeux verts + mandibules
    m.head.position.set(0, -0.65, 0.62);
    addM(new THREE.SphereGeometry(0.32, 12, 10), chitin, m.head, [0, 0, 0], null, [1.05, 0.9, 1.1]);
    [[-0.14, 0.08, 0.28], [0.14, 0.08, 0.28], [-0.07, 0.18, 0.26], [0.07, 0.18, 0.26]].forEach(p => {
      addM(new THREE.SphereGeometry(0.045, 7, 6), lime, m.eyes, p);
    });
    glow('#a3e635', 0.55, [0, 0.1, 0.32], m.eyes, 0.8);
    [-1, 1].forEach(s => {
      addM(new THREE.ConeGeometry(0.07, 0.36, 5), mag, m.head, [s * 0.2, -0.1, 0.32], [0.85, 0, s * 0.35]);
    });

    // Nuage de spores flottantes
    const spores = G(); spores.position.set(0, 1.6, 0); m.bi.add(spores);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * PI * 2;
      addM(new THREE.SphereGeometry(0.065, 6, 5), k % 2 ? lime : mag, spores, [Math.cos(a) * 1.25, (k % 3 - 1) * 0.35, Math.sin(a) * 1.25]);
    }

    m.djAnim = (t) => {
      const p = t + m.ph;
      m.body.position.y = m.by + Math.sin(p * 2.5) * 0.07;
      cap.scale.set(1 + Math.sin(p * 3) * 0.04, 1 - Math.sin(p * 3) * 0.04, 1 + Math.sin(p * 3) * 0.04);
      spores.rotation.y = p * 0.85;
      legs.forEach((l, i) => { l.lg.rotation.z = Math.sin(p * 3.2 + i * 1.1) * 0.08; });
      m.head.rotation.y = Math.sin(p * 1.4) * 0.16;
    };
    return m;
  }

  function buildVulkrag(team, mul) {
    // Titan de l'Enclume : Colosse de basalte fissuré de lave, cage-fournaise dans le torse, cheminées d'épaule, marteau-enclume géant
    const { m, G, M, ME, glow, addM } = mkRig(team, 1.26 * mul, 1.25);
    const rock = M('#1f1514', { roughness: 0.82, metalness: 0.25 });
    const iron = M('#382b2e', { metalness: 0.85, roughness: 0.32 });
    const lava = ME('#ff7a1a', '#ff4500', 1.65);
    const gold = ME('#fde047', '#f59e0b', 1.4);

    // Piliers-jambes massifs
    [-1, 1].forEach(s => {
      addM(new THREE.CylinderGeometry(0.24, 0.3, 0.98, 7), rock, m.fig, [s * 0.42, 0.48, 0]);
      addM(new THREE.BoxGeometry(0.32, 0.16, 0.44), iron, m.fig, [s * 0.42, 0.08, 0.08]);
    });

    // Torse-Fournaise colossale + grille de fer + cœur de magma
    addM(new THREE.BoxGeometry(1.36, 1.15, 0.96), rock, m.bi, [0, 1.56, 0]);
    addM(new THREE.SphereGeometry(0.42, 12, 10), lava, m.ch, [0, 0.0, 0.28]);
    for (let i = -2; i <= 2; i++) {
      addM(new THREE.BoxGeometry(0.06, 0.62, 0.08), iron, m.ch, [i * 0.13, 0.0, 0.52]);
    }
    glow('#ff5a14', 1.5, [0, 0.0, 0.45], m.ch, 0.85);

    // Épaules-Cheminées Volcaniques
    [-1, 1].forEach(s => {
      addM(new THREE.DodecahedronGeometry(0.44, 0), rock, m.bi, [s * 0.92, 2.02, 0]);
      addM(new THREE.CylinderGeometry(0.16, 0.22, 0.58, 7), iron, m.bi, [s * 0.84, 2.48, -0.1], [0, 0, s * -0.18]);
      glow('#ff6a2a', 0.85, [s * 0.88, 2.8, -0.1], m.bi, 0.78);
    });

    // Tête Masque de Forge cornu
    addM(new THREE.BoxGeometry(0.46, 0.48, 0.46), iron, m.head, [0, 0.12, 0.06]);
    addM(new THREE.BoxGeometry(0.34, 0.09, 0.08), gold, m.eyes, [0, 0.14, 0.31]);
    glow('#fbbf24', 0.6, [0, 0.14, 0.34], m.eyes, 0.85);
    [-1, 1].forEach(s => {
      addM(new THREE.ConeGeometry(0.09, 0.58, 5), lava, m.head, [s * 0.34, 0.36, 0.02], [0.2, 0, s * -0.75]);
    });

    // Bras massifs + Marteau-Enclume Incandescent
    m.armR.position.set(0.98, 1.85, 0.08);
    addM(new THREE.CylinderGeometry(0.22, 0.18, 0.92, 7), rock, m.armR, [0, -0.38, 0.16], [0.42, 0, -0.12]);
    const hammer = G(); hammer.position.set(0.08, -0.75, 0.46); hammer.rotation.x = 0.25; m.armR.add(hammer);
    addM(new THREE.CylinderGeometry(0.065, 0.075, 2.15, 7), iron, hammer, [0, 0.55, 0]);
    addM(new THREE.BoxGeometry(0.56, 0.52, 0.95), rock, hammer, [0, 1.56, 0]);
    addM(new THREE.BoxGeometry(0.6, 0.14, 0.98), lava, hammer, [0, 1.56, 0]);
    glow('#ff6a2a', 1.15, [0, 1.56, 0], hammer, 0.78);

    m.armL.position.set(-0.98, 1.85, 0.08);
    addM(new THREE.CylinderGeometry(0.22, 0.18, 0.92, 7), rock, m.armL, [0, -0.38, 0.14], [0.3, 0, 0.12]);
    addM(new THREE.DodecahedronGeometry(0.25, 0), lava, m.armL, [0, -0.82, 0.28]);

    m.djAnim = (t) => {
      const p = t + m.ph;
      m.body.position.y = m.by + Math.sin(p * 1.8) * 0.06;
      m.armR.rotation.x = Math.sin(p * 1.8) * 0.12;
      m.armL.rotation.x = -Math.sin(p * 1.8) * 0.1;
      m.head.rotation.y = Math.sin(p * 0.7) * 0.12;
    };
    return m;
  }

  function buildChronovex(team, mul) {
    // Maître des Sabliers : Entité astrale flottante — Sablier d'obsidienne & d'or + 3 Anneaux d'Astrolabe contre-rotatifs + aiguilles
    const { m, G, M, ME, glow, addM } = mkRig(team, 1.2 * mul);
    const obs = M('#141030', { metalness: 0.82, roughness: 0.22, envMapIntensity: 1.5 });
    const gold = M('#fbbf24', { metalness: 0.92, roughness: 0.16, envMapIntensity: 1.8 });
    const ind = ME('#818cf8', '#6366f1', 1.5);
    const sand = ME('#fef08a', '#fde047', 1.7);

    // Sablier central en lévitation (corps de l'entité !)
    const hg = G(); hg.position.set(0, 1.65, 0); m.bi.add(hg);
    addM(new THREE.ConeGeometry(0.46, 0.78, 8), obs, hg, [0, 0.42, 0], [PI, 0, 0]);
    addM(new THREE.ConeGeometry(0.46, 0.78, 8), obs, hg, [0, -0.42, 0]);
    addM(new THREE.ConeGeometry(0.32, 0.56, 8), sand, hg, [0, 0.34, 0], [PI, 0, 0]);
    addM(new THREE.ConeGeometry(0.32, 0.56, 8), sand, hg, [0, -0.34, 0]);
    addM(new THREE.CylinderGeometry(0.54, 0.54, 0.08, 12), gold, hg, [0, 0.84, 0]);
    addM(new THREE.CylinderGeometry(0.54, 0.54, 0.08, 12), gold, hg, [0, -0.84, 0]);
    glow('#fde047', 1.45, [0, 0, 0], hg, 0.8);

    // 3 Anneaux d'Astrolabe géants contre-rotatifs
    const r1 = G(), r2 = G(), r3 = G();
    r1.position.set(0, 1.65, 0); r2.position.set(0, 1.65, 0); r3.position.set(0, 1.65, 0);
    m.bi.add(r1, r2, r3);
    addM(new THREE.TorusGeometry(1.18, 0.045, 6, 36), gold, r1);
    addM(new THREE.TorusGeometry(0.95, 0.036, 6, 32), ind, r2);
    addM(new THREE.TorusGeometry(1.42, 0.03, 6, 40), gold, r3);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * PI * 2;
      addM(new THREE.OctahedronGeometry(k % 3 === 0 ? 0.11 : 0.06), k % 3 === 0 ? sand : ind, r1, [Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0]);
    }
    // Aiguilles d'horloge flottantes
    addM(new THREE.BoxGeometry(0.06, 0.92, 0.04), sand, r2, [0, 0.42, 0.08]);
    addM(new THREE.BoxGeometry(0.05, 0.62, 0.04), gold, r2, [0.28, 0, 0.08], [0, 0, -PI / 2]);

    // Tête céleste flottante (couronne d'étoile + œil temporel)
    m.head.position.set(0, 0.72, 0);
    addM(new THREE.OctahedronGeometry(0.28), obs, m.head, [0, 0, 0]);
    addM(new THREE.SphereGeometry(0.12, 10, 8), sand, m.eyes, [0, 0, 0.22]);
    glow('#fde047', 0.65, [0, 0, 0.24], m.eyes, 0.9);
    addM(new THREE.TorusGeometry(0.38, 0.03, 6, 20), gold, m.head, [0, 0, 0], [PI / 2, 0, 0]);

    // 2 Mains runiques détachées
    [-1, 1].forEach(s => {
      const a = s > 0 ? m.armR : m.armL;
      a.position.set(s * 1.15, 1.65, 0.45);
      addM(new THREE.OctahedronGeometry(0.18), gold, a);
      addM(new THREE.TorusGeometry(0.28, 0.025, 6, 16), ind, a);
    });

    m.djAnim = (t) => {
      const p = t + m.ph;
      m.body.position.y = m.by + 0.26 + Math.sin(p * 2.0) * 0.14;
      r1.rotation.z = p * 0.95; r1.rotation.y = Math.sin(p * 0.6) * 0.35;
      r2.rotation.z = -p * 1.4; r2.rotation.x = 0.55 + Math.cos(p * 0.7) * 0.25;
      r3.rotation.x = PI / 2 + Math.sin(p * 0.5) * 0.3; r3.rotation.z = p * 0.65;
      hg.rotation.y = p * 0.7;
      m.armL.position.y = 1.65 + Math.sin(p * 2.6) * 0.18;
      m.armR.position.y = 1.65 + Math.cos(p * 2.6) * 0.18;
    };
    return m;
  }

  function buildNyxaroth(team, mul) {
    // Dévoreur d'Âmes : Faucheur du Néant à capuche géante, 3 yeux cramoisis, FAUX D'ÉNERGIE GÉANTE, 4 feux follets d'âmes
    const { m, G, M, ME, glow, addM } = mkRig(team, 1.24 * mul);
    const cloak = M('#120620', { roughness: 0.72, side: THREE.DoubleSide });
    const trim = M('#4c1d95', { metalness: 0.6, roughness: 0.3 });
    const vio = ME('#c084fc', '#a855f7', 1.45);
    const crim = ME('#fb7185', '#f43f5e', 1.75);

    // Manteau spectral flottant en spirale
    addM(new THREE.ConeGeometry(0.86, 2.05, 10, 1, true), cloak, m.bi, [0, 1.15, 0]);
    addM(new THREE.TorusGeometry(0.8, 0.055, 6, 20), vio, m.bi, [0, 0.18, 0], [PI / 2, 0, 0]);
    addM(new THREE.CylinderGeometry(0.44, 0.28, 0.9, 8), trim, m.bi, [0, 1.72, 0]);

    // Capuche profonde + visage de néant à 3 yeux cramoisis
    addM(new THREE.SphereGeometry(0.36, 12, 10), cloak, m.head, [0, 0.14, -0.04], null, [1, 1.15, 1.12]);
    addM(new THREE.ConeGeometry(0.34, 0.68, 8), cloak, m.head, [0, 0.42, -0.22], [-0.75, 0, 0]);
    addM(new THREE.SphereGeometry(0.24, 10, 8), M('#040108', { roughness: 1 }), m.head, [0, 0.1, 0.1]);
    [[-0.1, 0.1, 0.28], [0.1, 0.1, 0.28], [0, 0.22, 0.27]].forEach(p => {
      addM(new THREE.SphereGeometry(0.036, 7, 6), crim, m.eyes, p);
    });
    glow('#f43f5e', 0.65, [0, 0.14, 0.3], m.eyes, 0.85);

    // FAUX GÉANTE DU NÉANT (lame courbe d'énergie violette & cramoisie)
    m.armR.position.set(0.66, 1.9, 0.12);
    const scythe = G(); scythe.position.set(0.15, -0.35, 0.42); scythe.rotation.z = -0.25; m.armR.add(scythe);
    addM(new THREE.CylinderGeometry(0.04, 0.05, 3.05, 7), trim, scythe, [0, 0.72, 0]);
    addM(new THREE.TorusGeometry(0.76, 0.09, 6, 20, PI * 0.78), vio, scythe, [-0.55, 2.02, 0], [0, 0, -0.35], [1.25, 0.85, 0.35]);
    addM(new THREE.TorusGeometry(0.8, 0.04, 6, 20, PI * 0.78), crim, scythe, [-0.55, 2.02, 0], [0, 0, -0.35], [1.25, 0.85, 0.35]);
    glow('#f43f5e', 1.25, [-0.75, 2.32, 0], scythe, 0.78);

    // 4 Feux Follets d'Âmes Orbitaux
    const souls = G(); souls.position.set(0, 1.55, 0); m.bi.add(souls);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * PI * 2, sg = G();
      sg.position.set(Math.cos(a) * 1.18, (k % 2 ? 0.32 : -0.22), Math.sin(a) * 1.18);
      addM(new THREE.SphereGeometry(0.11, 8, 7), k % 2 ? crim : vio, sg);
      glow(k % 2 ? '#f43f5e' : '#c084fc', 0.6, [0, 0, 0], sg, 0.75);
      souls.add(sg);
    }

    m.djAnim = (t) => {
      const p = t + m.ph;
      m.body.position.y = m.by + 0.22 + Math.sin(p * 2.0) * 0.12;
      souls.rotation.y = p * 1.35;
      m.armR.rotation.x = Math.sin(p * 1.7) * 0.14;
      m.armR.rotation.z = Math.cos(p * 1.4) * 0.08;
      m.head.rotation.y = Math.sin(p * 0.9) * 0.15;
    };
    return m;
  }

  function buildSylvanok(team, mul) {
    // Cœur Maudit : Tréant Ancien Corrompu — tronc d'écorce noueux, cœur cristal vert/violet dans la poitrine ouverte, ramure de bois & cristaux
    const { m, G, M, ME, glow, addM } = mkRig(team, 1.25 * mul, 1.25);
    const bark = M('#241a15', { roughness: 0.92, metalness: 0.05 });
    const moss = M('#166534', { roughness: 0.78 });
    const emr = ME('#4ade80', '#22c55e', 1.4);
    const corr = ME('#c084fc', '#a855f7', 1.55);

    // 4 Racines-Pattes noueuses
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * PI * 2 + PI / 4;
      addM(new THREE.CylinderGeometry(0.16, 0.24, 1.05, 6), bark, m.fig, [Math.cos(a) * 0.44, 0.45, Math.sin(a) * 0.44], [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]);
    }

    // Tronc fendu abritant le Cœur Maudit
    addM(new THREE.CylinderGeometry(0.48, 0.62, 1.42, 7), bark, m.bi, [0, 1.45, -0.08]);
    [-0.38, 0.38].forEach(x => {
      addM(new THREE.CylinderGeometry(0.16, 0.22, 1.25, 6), bark, m.bi, [x, 1.55, 0.26], [0, 0, x * 0.35]);
    });
    const heart = addM(new THREE.OctahedronGeometry(0.32), corr, m.ch, [0, -0.02, 0.28], null, [0.95, 1.25, 0.95]);
    glow('#a855f7', 1.45, [0, -0.02, 0.34], m.ch, 0.85);
    glow('#22c55e', 1.05, [0, -0.02, 0.36], m.ch, 0.55);

    // Tête masque d'écorce + Ramure colossale de branches & cristaux maudits
    addM(new THREE.CylinderGeometry(0.28, 0.32, 0.52, 7), bark, m.head, [0, 0.14, 0.08]);
    [-1, 1].forEach(s => {
      addM(new THREE.SphereGeometry(0.055, 7, 6), corr, m.eyes, [s * 0.12, 0.18, 0.32]);
      glow('#c084fc', 0.4, [s * 0.12, 0.18, 0.35], m.eyes, 0.85);
      // Branches-ramures géantes
      addM(new THREE.CylinderGeometry(0.06, 0.14, 1.15, 6), bark, m.head, [s * 0.48, 0.72, -0.05], [-0.15, 0, s * -0.58]);
      addM(new THREE.CylinderGeometry(0.04, 0.08, 0.75, 5), bark, m.head, [s * 0.82, 1.16, 0.05], [0.1, 0, s * -0.2]);
      addM(new THREE.OctahedronGeometry(0.16), emr, m.head, [s * 0.92, 1.46, 0.08]);
      addM(new THREE.OctahedronGeometry(0.13), corr, m.head, [s * 0.56, 1.12, 0.12]);
    });

    // Bras-Griffes asymétriques géants
    [-1, 1].forEach(s => {
      const a = s > 0 ? m.armR : m.armL;
      a.position.set(s * 0.78, 1.85, 0.1);
      addM(new THREE.CylinderGeometry(0.18, 0.14, 1.05, 6), bark, a, [s * 0.08, -0.42, 0.18], [0.35, 0, s * -0.22]);
      addM(new THREE.SphereGeometry(0.2, 8, 6), moss, a, [s * 0.16, -0.05, 0]);
      for (let c = -1; c <= 1; c++) {
        addM(new THREE.ConeGeometry(0.05, 0.48, 4), emr, a, [s * 0.22 + c * 0.1, -1.02, 0.36], [0.7, 0, 0]);
      }
    });

    m.djAnim = (t) => {
      const p = t + m.ph;
      m.body.position.y = m.by + Math.sin(p * 1.6) * 0.05;
      heart.rotation.y = p * 1.9;
      heart.scale.setScalar(1 + Math.sin(p * 3.5) * 0.1);
      m.armL.rotation.x = Math.sin(p * 1.5) * 0.14;
      m.armR.rotation.x = -Math.sin(p * 1.5) * 0.14;
      m.head.rotation.y = Math.sin(p * 0.7) * 0.14;
    };
    return m;
  }

  function buildAbysmalis(team, mul) {
    // Empereur du Donjon : Souverain Suprême en armure d'obsidienne & or, Double Halo d'Éclipse Cramoisi, 4 Lames Impériales flottantes
    const { m, G, M, ME, glow, addM } = mkRig(team, 1.3 * mul, 1.3);
    const obs = M('#0d0516', { metalness: 0.88, roughness: 0.2, envMapIntensity: 1.7 });
    const gold = M('#fbbf24', { metalness: 0.92, roughness: 0.16, envMapIntensity: 1.8 });
    const crim = ME('#ff3a6a', '#e11d48', 1.75);
    const solar = ME('#fef08a', '#ffd166', 1.7);

    // Socle runique impérial flottant
    addM(new THREE.TorusGeometry(1.05, 0.05, 6, 36), crim, m.fig, [0, 0.12, 0], [PI / 2, 0, 0]);
    addM(new THREE.TorusGeometry(0.76, 0.03, 6, 28), gold, m.fig, [0, 0.2, 0], [PI / 2, 0, 0]);

    // Armure impériale lévitante + cape royale cramoisie
    addM(new THREE.CylinderGeometry(0.46, 0.28, 1.12, 12), obs, m.bi, [0, 1.62, 0], null, [1.18, 1, 0.86]);
    addM(new THREE.TorusGeometry(0.44, 0.045, 8, 22), gold, m.bi, [0, 2.04, 0], [PI / 2, 0, 0], [1.12, 0.9, 1]);
    addM(new THREE.TorusGeometry(0.32, 0.04, 8, 20), gold, m.bi, [0, 1.12, 0], [PI / 2, 0, 0]);
    addM(new THREE.ConeGeometry(0.58, 1.02, 12, 1, true), obs, m.bi, [0, 0.72, 0]);
    addM(new THREE.ConeGeometry(0.74, 1.85, 6, 1, true), M('#450a1e', { roughness: 0.65, side: THREE.DoubleSide }), m.bi, [0, 1.25, -0.26], [0.16, 0, 0], [1.1, 1, 0.25]);
    addM(new THREE.OctahedronGeometry(0.22), crim, m.ch, [0, 0.08, 0.36]);
    glow('#ff3a6a', 1.4, [0, 0.08, 0.4], m.ch, 0.85);

    // Épaulières draconiques-impériales sculptées en double plaques
    [-1, 1].forEach(s => {
      addM(new THREE.SphereGeometry(0.32, 12, 10), obs, m.bi, [s * 0.66, 2.02, 0], [0, 0, s * -0.25], [1.2, 0.82, 1.0]);
      addM(new THREE.ConeGeometry(0.2, 0.72, 6), obs, m.bi, [s * 0.78, 2.24, 0], [0, 0, s * -0.52]);
      addM(new THREE.ConeGeometry(0.1, 0.56, 5), gold, m.bi, [s * 0.86, 2.38, 0.08], [0.15, 0, s * -0.4]);
    });

    // Heaume draconique-impérial multi-pièces + Couronne Cosmique
    addM(new THREE.SphereGeometry(0.28, 14, 12), obs, m.head, [0, 0.14, 0.02], null, [0.92, 1.12, 1.15]);
    addM(new THREE.ConeGeometry(0.18, 0.34, 6), obs, m.head, [0, 0.02, 0.24], [PI / 2, 0, 0], [1, 1, 0.65]);
    addM(new THREE.BoxGeometry(0.34, 0.06, 0.1), gold, m.head, [0, 0.24, 0.24]);
    [-1, 1].forEach(s => {
      addM(new THREE.ConeGeometry(0.075, 0.78, 6), gold, m.head, [s * 0.24, 0.46, -0.06], [-0.35, 0, s * -0.44]);
      addM(new THREE.ConeGeometry(0.045, 0.44, 5), crim, m.head, [s * 0.32, 0.22, -0.02], [-0.15, 0, s * -0.82]);
      addM(new THREE.SphereGeometry(0.045, 8, 6), solar, m.eyes, [s * 0.11, 0.15, 0.29]);
      glow('#ffd166', 0.38, [s * 0.11, 0.15, 0.33], m.eyes, 0.9);
    });
    const crown = G(); crown.position.set(0, 0.58, 0); m.head.add(crown);
    addM(new THREE.TorusGeometry(0.32, 0.032, 8, 24), solar, crown, [0, 0, 0], [PI / 2, 0, 0]);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2;
      addM(new THREE.ConeGeometry(0.04, 0.24, 4), k % 2 ? crim : solar, crown, [Math.cos(a) * 0.32, 0.12, Math.sin(a) * 0.32]);
    }

    // Double Halo d'Éclipse Cramoisi derrière le dos
    const ecl1 = G(), ecl2 = G();
    ecl1.position.set(0, 1.95, -0.42); ecl2.position.set(0, 1.95, -0.42);
    m.bi.add(ecl1, ecl2);
    addM(new THREE.TorusGeometry(1.18, 0.055, 6, 36), crim, ecl1);
    addM(new THREE.TorusGeometry(0.88, 0.035, 6, 32), gold, ecl2);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * PI * 2;
      addM(new THREE.ConeGeometry(0.06, 0.38, 4), crim, ecl1, [Math.cos(a) * 1.32, Math.sin(a) * 1.32, 0], [0, 0, a - PI / 2]);
    }

    // 4 Lames Impériales Flottantes en éventail
    const blades = [];
    [-1.35, -0.78, 0.78, 1.35].forEach((x, idx) => {
      const bg = G();
      bg.position.set(x, 1.85 + (idx === 1 || idx === 2 ? 0.35 : -0.1), -0.15);
      bg.rotation.z = -x * 0.25;
      addM(new THREE.BoxGeometry(0.12, 1.65, 0.035), obs, bg);
      addM(new THREE.BoxGeometry(0.05, 1.68, 0.05), idx % 2 ? crim : solar, bg);
      addM(new THREE.BoxGeometry(0.34, 0.08, 0.08), gold, bg, [0, -0.62, 0]);
      m.bi.add(bg);
      blades.push({ bg, bY: bg.position.y, idx });
    });

    m.djAnim = (t) => {
      const p = t + m.ph;
      m.body.position.y = m.by + 0.26 + Math.sin(p * 2.0) * 0.12;
      ecl1.rotation.z = p * 0.8;
      ecl2.rotation.z = -p * 1.35;
      crown.rotation.y = p * 1.2;
      blades.forEach(b => {
        b.bg.position.y = b.bY + Math.sin(p * 2.8 + b.idx * 1.4) * 0.16;
      });
      m.head.rotation.y = Math.sin(p * 0.8) * 0.14;
    };
    return m;
  }

  const BUILDERS = {
    dj_valkor: buildValkor,
    dj_glaciaris: buildGlaciaris,
    dj_malefor: buildMalefor,
    dj_thalassor: buildThalassor,
    dj_mycora: buildMycora,
    dj_vulkrag: buildVulkrag,
    dj_chronovex: buildChronovex,
    dj_nyxaroth: buildNyxaroth,
    dj_sylvanok: buildSylvanok,
    dj_abysmalis: buildAbysmalis
  };

  function build(c, team, mul) {
    if (!c || !BUILDERS[c.id]) return null;
    try { return BUILDERS[c.id](team, mul || 1); }
    catch (e) { console.error('DonjonBoss3D.build', c.id, e); return null; }
  }

  /* ==================== ANIMATIONS D'ATTAQUE 3D UNIQUES PAR BOSS ==================== */
  function helpers() {
    return {
      V3: _('V3'), mk: _('mk'), grp: _('grp'), rm: _('rm'), tw: _('tw'), wait: _('wait'),
      lin: _('lin'), easeIn: _('easeIn'), easeOut: _('easeOut'), back: _('back'),
      BM: _('BM'), LM: _('LM'), sph: _('sph'), cyl: _('cyl'), box: _('box'),
      upos: _('upos'), wp: _('wp'), foes: _('foes'), foeC: _('foeC'), faceTo: _('faceTo'),
      runTo: _('runTo'), near: _('near'), pose: _('pose'), hopU: _('hopU'), squash: _('squash'),
      shake: _('shake'), flash: _('flash'), ringFx: _('ringFx'), burstAt: _('burstAt'),
      pillar: _('pillar'), beam: _('beam'), bolt: _('bolt'), slash: _('slash'), crack: _('crack'),
      spikesAt: _('spikesAt'), fly: _('fly')
    };
  }

  async function animValkor(u, t, ap, k) {
    const h = helpers();
    if (k === 'basic') {
      // Attaque de base : Trait Nécrotique (magie améthyste + éclairs + débuffs)
      await h.faceTo(u, h.upos(t));
      await h.tw(220, p => { u.m.inner.position.y = p * 0.55; }, h.easeOut);
      const orb = h.grp();
      h.mk(h.sph(0.28, 12, 10), h.BM('#c084fc', 1, true), orb);
      h.mk(h.sph(0.46, 10, 8), h.BM('#7e22ce', 0.45, true), orb);
      const from = h.wp(u, 2.2), to = h.wp(t, 1.2);
      h.bolt(from, to, '#c084fc', 0.08);
      await h.fly(orb, from, to, 360, 0.45, m => h.burstAt(m.position, '#a855f7', 1, 2), h.easeIn);
      h.rm(orb);
      h.ringFx(h.upos(t), '#c084fc', 3.4, 520);
      h.ringFx(h.upos(t), '#ffd166', 2.2, 420);
      h.burstAt(to, '#c084fc', 16);
      h.shake(260);
      ap(); h.squash(t, 0.3, 300);
      await h.tw(200, p => { u.m.inner.position.y = 0.55 * (1 - p); }, h.easeIn);
      return;
    }
    if (k === 'special') {
      // 4e attaque : Fauche Latérale à la hallebarde sur 180° frappant TOUT le monde !
      const tg = h.foes(u), dst = h.foeC(u).clone().lerp(h.upos(u), 0.32);
      await h.runTo(u, dst, 340);
      await h.faceTo(u, h.foeC(u));
      const arc1 = h.mk(new THREE.TorusGeometry(4.8, 0.24, 8, 32, PI * 1.15), h.BM('#c084fc', 0.95, true));
      const arc2 = h.mk(new THREE.TorusGeometry(5.2, 0.10, 6, 32, PI * 1.15), h.BM('#ffd166', 1, true));
      arc1.position.copy(h.wp(u, 1.35)); arc1.rotation.x = PI / 2;
      arc2.position.copy(h.wp(u, 1.35)); arc2.rotation.x = PI / 2;
      let hitDone = false;
      await h.tw(420, p => {
        const ang = -1.4 + p * PI * 1.9;
        u.m.inner.rotation.y = ang;
        arc1.rotation.z = ang; arc2.rotation.z = ang;
        const sc = 0.65 + p * 0.55;
        arc1.scale.setScalar(sc); arc2.scale.setScalar(sc);
        if (p > 0.45 && !hitDone) {
          hitDone = true;
          h.shake(620); h.flash('#a855f755');
          tg.forEach(x => {
            h.slash(x, '#c084fc'); h.slash(x, '#ffd166');
            h.ringFx(h.upos(x), '#a855f7', 3.0, 480);
            h.burstAt(h.wp(x, 1.1), '#c084fc', 14);
            h.hopU(x, 0.55, 360);
          });
          ap();
        }
      }, h.easeIn);
      u.m.inner.rotation.y = 0;
      h.rm(arc1); h.rm(arc2);
      await h.wait(220);
      return;
    }
    // Ultime : Décret du Phylactère (éclipse améthyste + siphon d'âmes + explosion runique)
    const tg = h.foes(u);
    await h.faceTo(u, h.foeC(u));
    await h.tw(320, p => { u.m.inner.position.y = p * 2.1; }, h.easeOut);
    const c0 = h.foeC(u);
    h.ringFx(c0, '#c084fc', 11.5, 1100);
    h.ringFx(c0, '#ffd166', 7.5, 950);
    // Flux d'âmes aspirés de chaque dragon vers le phylactère de Valkor
    tg.forEach((x, i) => {
      const soul = h.mk(h.sph(0.24, 8, 6), h.BM('#e879f9', 1, true));
      h.fly(soul, h.wp(x, 1.3), h.wp(u, 3.3), 420 + i * 50, 1.2, m => h.burstAt(m.position, '#c084fc', 1, 2), h.easeIn).then(() => h.rm(soul));
    });
    await h.wait(460);
    // Explosion du Phylactère + piliers spectraux sur toute l'équipe
    h.shake(920); h.flash('#a855f777');
    tg.forEach(x => {
      h.pillar(h.upos(x), '#a855f7', 12, 1.25, 820, 0.6);
      h.ringFx(h.upos(x), '#ffd166', 4.2, 620);
      h.burstAt(h.wp(x, 1.2), '#c084fc', 20);
      h.squash(x, 0.5, 420);
    });
    ap();
    await h.tw(300, p => { u.m.inner.position.y = 2.1 * (1 - p); }, h.easeIn);
  }

  async function animGlaciaris(u, t, ap, k) {
    const h = helpers(), tg = k === 'basic' ? [t] : h.foes(u);
    await h.faceTo(u, h.upos(tg[0] || t));
    // Salve de lances de glace cristallines depuis l'anneau orbital
    await h.tw(240, p => { u.m.inner.rotation.y = p * PI * 2; }, h.lin);
    u.m.inner.rotation.y = 0;
    tg.forEach((x, i) => {
      const sp = h.mk(new THREE.ConeGeometry(0.16, 1.8, 5), h.BM('#7dd3fc', 0.95, true));
      sp.rotation.x = PI / 2;
      const from = h.wp(u, 2.4).add(new h.V3((i - 1) * 0.8, 0.5, 0));
      h.fly(sp, from, h.wp(x, 1.0), 340 + i * 65, 0.25, m => h.burstAt(m.position, '#e0f7ff', 1, 2), h.easeIn).then(() => {
        h.rm(sp); h.spikesAt(h.upos(x), '#38bdf8', k === 'ult' ? 7 : 4); h.ringFx(h.upos(x), '#e0f7ff', 3.2, 520);
      });
    });
    await h.wait(360); h.shake(k === 'ult' ? 700 : 320); if (k === 'ult') h.flash('#38bdf866');
    ap(); await h.wait(280);
  }

  async function animMalefor(u, t, ap, k) {
    const h = helpers(), tg = k === 'basic' ? [t] : h.foes(u);
    await h.faceTo(u, h.upos(tg[0] || t));
    // Pluie d'épées dorées tombant du ciel + entaille solaire
    await h.tw(260, p => { u.m.inner.position.y = p * 1.4; }, h.easeOut);
    tg.forEach((x, i) => {
      const sw = h.mk(h.box(0.14, 2.4, 0.06), h.BM('#ffd166', 1, true));
      h.fly(sw, h.wp(x, 12), h.wp(x, 0.6), 360 + i * 70, 0, m => h.burstAt(m.position, '#fef08a', 1, 2), h.easeIn).then(() => {
        h.rm(sw); h.slash(x, '#ffd166'); h.pillar(h.upos(x), '#fde047', 10, 0.8, 650, 0.5); h.ringFx(h.upos(x), '#ffffff', 3.2, 480);
      });
    });
    await h.wait(380); h.shake(k === 'ult' ? 750 : 360); h.flash('#ffd16655');
    ap(); tg.forEach(x => h.squash(x, 0.4, 380));
    await h.tw(240, p => { u.m.inner.position.y = 1.4 * (1 - p); }, h.easeIn);
  }

  async function animThalassor(u, t, ap, k) {
    const h = helpers(), tg = k === 'basic' ? [t] : h.foes(u);
    await h.faceTo(u, h.upos(tg[0] || t));
    // Triple faisceau hydro-abyssal convergent depuis les 3 têtes !
    const p0 = h.wp(u, 2.6);
    const offs = [new h.V3(0, 0.4, 0.5), new h.V3(-0.9, 0.1, 0.3), new h.V3(0.9, 0.1, 0.3)];
    await h.tw(220, p => { u.m.body.rotation.x = -0.25 * p; }, h.easeOut);
    tg.forEach((x, i) => {
      const dst = h.wp(x, 1.1);
      offs.forEach((o, j) => h.beam(p0.clone().add(o), dst, j === 0 ? '#5eead4' : '#0ea5e9', j === 0 ? 0.22 : 0.14, 460));
      h.ringFx(h.upos(x), '#2dd4bf', 3.8, 600);
      h.burstAt(dst, '#38bdf8', 14);
    });
    await h.wait(220); h.shake(k === 'ult' ? 820 : 380); if (k === 'ult') h.flash('#2dd4bf55');
    ap(); tg.forEach(x => h.hopU(x, 0.65, 420));
    await h.tw(220, p => { u.m.body.rotation.x = -0.25 * (1 - p); }, h.easeIn);
  }

  async function animMycora(u, t, ap, k) {
    const h = helpers(), tg = k === 'basic' ? [t] : h.foes(u);
    await h.faceTo(u, h.upos(tg[0] || t));
    // Éruption de spores bioluminescentes + champignons explosifs sous les cibles
    await h.tw(240, p => { u.m.inner.scale.set(1 + 0.16 * Math.sin(p * PI), 1 - 0.14 * Math.sin(p * PI), 1 + 0.16 * Math.sin(p * PI)); }, h.lin);
    u.m.inner.scale.setScalar(1);
    tg.forEach((x, i) => {
      const orb = h.mk(h.sph(0.28, 8, 6), h.BM(i % 2 ? '#c084fc' : '#84cc16', 0.95, true));
      h.fly(orb, h.wp(u, 2.2), h.wp(x, 0.8), 380 + i * 60, 2.2, m => h.burstAt(m.position, '#a3e635', 1, 2), h.easeIn).then(() => {
        h.rm(orb); h.ringFx(h.upos(x), '#84cc16', 3.6, 560); h.ringFx(h.upos(x), '#c084fc', 2.4, 480); h.burstAt(h.wp(x, 1), '#a3e635', 16);
      });
    });
    await h.wait(400); h.shake(k === 'ult' ? 680 : 300);
    ap(); await h.wait(260);
  }

  async function animVulkrag(u, t, ap, k) {
    const h = helpers(), tg = k === 'basic' ? [t] : h.foes(u);
    const dst = k === 'basic' ? h.near(u, t, 2.6) : h.foeC(u);
    await h.runTo(u, dst, 360);
    // Saut colossale & Frappe d'Enclume fissurant le sol de magma !
    await h.tw(280, p => { u.m.inner.position.y = Math.sin(p * PI) * 2.2; u.m.armR.rotation.x = -1.8 * Math.sin(p * PI); }, h.easeIn);
    u.m.inner.position.y = 0; u.m.armR.rotation.x = 0;
    h.shake(k === 'ult' ? 920 : 520); h.flash('#ff6a2a66');
    h.crack(h.upos(u), '#ff6a2a', k === 'ult' ? 8.5 : 5.2, 1200, 10);
    h.ringFx(h.upos(u), '#fde047', k === 'ult' ? 11 : 6, 750);
    tg.forEach(x => { h.pillar(h.upos(x), '#ff5a14', 8, 1.0, 680, 0.5); h.burstAt(h.wp(x, 1), '#fde047', 16); h.hopU(x, 0.8, 450); });
    ap(); await h.wait(320);
  }

  async function animChronovex(u, t, ap, k) {
    const h = helpers(), tg = k === 'basic' ? [t] : h.foes(u);
    await h.faceTo(u, h.upos(tg[0] || t));
    // Cadran d'horloge géant doré déployé sous les cibles + rayons temporels
    const c0 = k === 'basic' ? h.upos(t) : h.foeC(u);
    const dial = h.grp(); dial.position.set(c0.x, 0.14, c0.z); dial.rotation.x = -PI / 2;
    h.mk(new THREE.RingGeometry(3.4, 3.65, 48), h.BM('#fde047', 0.95, true), dial);
    h.mk(new THREE.RingGeometry(2.1, 2.22, 36), h.BM('#818cf8', 0.9, true), dial);
    const hand = h.mk(h.box(0.14, 3.2, 0.05), h.BM('#ffffff', 1, true), dial);
    hand.position.y = 1.4;
    await h.tw(440, p => { dial.rotation.z = -p * PI * 3; dial.scale.setScalar(0.2 + 0.8 * Math.min(1, p * 3)); }, h.easeOut);
    tg.forEach(x => {
      h.beam(h.wp(u, 2.3), h.wp(x, 1.2), '#818cf8', 0.2, 420);
      h.beam(h.wp(u, 2.3), h.wp(x, 1.2), '#fde047', 0.1, 420);
      h.burstAt(h.wp(x, 1.2), '#fde047', 14);
    });
    h.shake(k === 'ult' ? 700 : 340); if (k === 'ult') h.flash('#818cf855');
    ap(); await h.wait(280); h.rm(dial);
  }

  async function animNyxaroth(u, t, ap, k) {
    const h = helpers(), tg = k === 'basic' ? [t] : h.foes(u);
    const dst = k === 'basic' ? h.near(u, t, 2.7) : h.foeC(u);
    await h.runTo(u, dst, 340);
    // Croissant de Faux géant balayant l'arène !
    const arc = h.mk(new THREE.TorusGeometry(k === 'basic' ? 2.4 : 4.6, 0.22, 6, 26, PI * 1.15), h.BM('#f43f5e', 0.95, true));
    arc.position.copy(h.wp(u, 1.4)); arc.rotation.x = PI / 2;
    let done = false;
    await h.tw(360, p => {
      u.m.inner.rotation.y = -1.2 + p * PI * 2.2;
      arc.rotation.z = p * PI * 2.2;
      arc.scale.setScalar(0.6 + p * 0.7);
      if (p > 0.45 && !done) {
        done = true; h.shake(k === 'ult' ? 850 : 420); h.flash('#f43f5e55');
        tg.forEach(x => { h.slash(x, '#f43f5e'); h.slash(x, '#c084fc'); h.burstAt(h.wp(x, 1.2), '#a855f7', 16); });
        ap();
      }
    }, h.easeIn);
    u.m.inner.rotation.y = 0; h.rm(arc); await h.wait(240);
  }

  async function animSylvanok(u, t, ap, k) {
    const h = helpers(), tg = k === 'basic' ? [t] : h.foes(u);
    await h.faceTo(u, h.upos(tg[0] || t));
    // Frappe de racines faisant jaillir des cages de ronces & cristaux maudits sous chaque cible
    await h.tw(240, p => { u.m.body.rotation.x = -0.35 * p; }, h.easeOut);
    await h.tw(110, p => { u.m.body.rotation.x = -0.35 + 0.65 * p; }, h.easeIn);
    h.shake(k === 'ult' ? 780 : 380);
    h.crack(h.upos(u), '#22c55e', 6.5, 1000, 8);
    tg.forEach(x => {
      h.spikesAt(h.upos(x), '#22c55e', 5);
      h.spikesAt(h.upos(x), '#a855f7', 4);
      h.ringFx(h.upos(x), '#4ade80', 3.4, 560);
      h.burstAt(h.wp(x, 1.1), '#c084fc', 14);
      h.hopU(x, 0.55, 380);
    });
    ap(); await h.tw(200, p => { u.m.body.rotation.x = 0.3 * (1 - p); }, h.easeOut);
  }

  async function animAbysmalis(u, t, ap, k) {
    const h = helpers(), tg = k === 'basic' ? [t] : h.foes(u);
    await h.faceTo(u, h.upos(tg[0] || t));
    // Éclipse Impériale + 4 Lames volantes convergeant en croix sur les cibles !
    await h.tw(280, p => { u.m.inner.position.y = p * 1.8; }, h.easeOut);
    const c0 = k === 'basic' ? h.wp(t, 1.4) : h.foeC(u).clone().setY(1.4);
    h.ringFx(c0.clone().setY(0.1), '#ff3a6a', k === 'ult' ? 12 : 6, 850);
    tg.forEach((x, i) => {
      const dst = h.wp(x, 1.2);
      [-1, 1].forEach(s => {
        const bl = h.mk(h.box(0.14, 2.2, 0.05), h.BM(s > 0 ? '#ff3a6a' : '#ffd166', 1, true));
        bl.rotation.z = s * 0.78;
        h.fly(bl, dst.clone().add(new h.V3(s * 5, 6, 0)), dst, 340 + i * 60, 0, m => h.burstAt(m.position, '#ff3a6a', 1, 2), h.easeIn).then(() => {
          h.rm(bl); h.slash(x, '#ff3a6a'); h.slash(x, '#ffd166'); h.pillar(h.upos(x), '#ff3a6a', 11, 1.1, 720, 0.55);
        });
      });
    });
    await h.wait(360); h.shake(k === 'ult' ? 980 : 480); h.flash('#ff3a6a66');
    ap(); tg.forEach(x => h.squash(x, 0.5, 440));
    await h.tw(260, p => { u.m.inner.position.y = 1.8 * (1 - p); }, h.easeIn);
  }

  const ANIMS = {
    dj_valkor: animValkor,
    dj_glaciaris: animGlaciaris,
    dj_malefor: animMalefor,
    dj_thalassor: animThalassor,
    dj_mycora: animMycora,
    dj_vulkrag: animVulkrag,
    dj_chronovex: animChronovex,
    dj_nyxaroth: animNyxaroth,
    dj_sylvanok: animSylvanok,
    dj_abysmalis: animAbysmalis
  };

  function getAnim(id, k) {
    const fn = ANIMS[id];
    if (!fn) return null;
    return (u, t, ap) => fn(u, t, ap, k);
  }

  /* Animation VFX rapide lors du déclenchement d'une des 5 capacités de phase */
  function playSkill(boss, skKey, col) {
    try {
      if (!boss || !boss.m) return;
      const h = helpers(), p = h.upos(boss);
      if (skKey === 'portalSpawn') {
        // 3e attaque de Valkor : Portail des Catacombes 3D tournoyant !
        const pg = h.grp();
        pg.position.set(p.x - 1.6, 1.85, p.z + 1.2);
        h.mk(new THREE.CircleGeometry(1.55, 32), h.BM('#0b0416', 0.92, false), pg);
        const r1 = h.mk(new THREE.TorusGeometry(1.65, 0.14, 8, 36), h.BM('#a855f7', 0.98, true), pg);
        const r2 = h.mk(new THREE.TorusGeometry(1.25, 0.07, 6, 30), h.BM('#ffd166', 0.95, true), pg);
        pg.scale.setScalar(0.05);
        h.tw(950, q => {
          const s = q < 0.2 ? q / 0.2 : q > 0.8 ? (1 - q) / 0.2 : 1;
          pg.scale.setScalar(Math.max(0.04, s));
          r1.rotation.z = q * PI * 4; r2.rotation.z = -q * PI * 6;
          if (Math.random() < 0.35) h.burstAt(pg.position, '#c084fc', 2, 2);
        }, h.lin).then(() => h.rm(pg));
        h.ringFx(p, '#c084fc', 7.5, 800);
        h.shake(300);
        return;
      }
      if (skKey === 'necroRevive') {
        // 2e attaque de Valkor : Nécromancie Souveraine (piliers d'âmes violets)
        h.ringFx(p, '#c084fc', 8.5, 900);
        h.pillar(p, '#a855f7', 12, 1.6, 850, 0.55);
        h.burstAt(h.wp(boss, 2.2), '#e879f9', 24);
        h.tw(420, q => { boss.m.inner.position.y = Math.sin(q * PI) * 1.4; }, h.lin);
        h.shake(320);
        return;
      }
      if (skKey === 'halberdSweep') {
        // 4e attaque de Valkor : Fauche Latérale 180°
        const arc = h.mk(new THREE.TorusGeometry(5.0, 0.22, 8, 32, PI * 1.15), h.BM('#c084fc', 0.95, true));
        arc.position.copy(h.wp(boss, 1.35)); arc.rotation.x = PI / 2;
        h.tw(420, q => { arc.rotation.z = -1.2 + q * PI * 2; arc.scale.setScalar(0.6 + q * 0.6); }, h.easeIn).then(() => h.rm(arc));
        h.foes(boss).forEach(x => { h.slash(x, '#c084fc'); h.slash(x, '#ffd166'); });
        h.shake(460);
        return;
      }
      h.ringFx(p, col || '#ffd166', 6.5, 720);
      h.pillar(p, col || '#ffd166', 10, 1.3, 680, 0.45);
      h.burstAt(h.wp(boss, 1.8), col || '#ffd166', 18);
      h.tw(320, q => { boss.m.inner.position.y = Math.sin(q * PI) * 0.9; }, h.lin);
    } catch (e) { }
  }

  function init(ev) { EV = ev; }
  window.DonjonBoss3D = { init, build, getAnim, playSkill };
})();
