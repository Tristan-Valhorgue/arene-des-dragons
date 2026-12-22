/* Arène des Dragons — Modèles 3D Royaux Sculptés & Textures PBR des 5 Dragons Fondateurs Primordiaux
   (Pyrothar, Océanar, Sylvérian, Aurélios, Nocthéris).
   Enrichit directement le squelette articulé du dragon (buildDragon) pour conserver 100 % des animations
   de vol, respiration, rugissement et attaques tout en offrant 5 silhouettes impériales uniques. */
(function () {
  'use strict';

  const TEX_CACHE = {};

  /* ==================== 1. TEXTURES PBR PROCÉDURALES 512x512 PAR FONDATEUR ==================== */
  function getFounderMaps(id) {
    if (TEX_CACHE[id]) return TEX_CACHE[id];
    const SZ = 512;
    const cCol = document.createElement('canvas'); cCol.width = cCol.height = SZ;
    const cLum = document.createElement('canvas'); cLum.width = cLum.height = SZ;
    const xC = cCol.getContext('2d'), xL = cLum.getContext('2d');

    const PAL = {
      fond_feu:     { base: '#4a170e', hi: '#8c2c14', edge: '#1f0805', vein: '#ff6a14', vein2: '#ffd166', lum: '#ff5500' },
      fond_eau:     { base: '#124673', hi: '#277ab8', edge: '#072038', vein: '#38bdf8', vein2: '#e0f7ff', lum: '#22d3ee' },
      fond_nature:  { base: '#1a5730', hi: '#348c50', edge: '#0c2916', vein: '#4ade80', vein2: '#facc15', lum: '#22c55e' },
      fond_lumiere: { base: '#f3ebd8', hi: '#ffffff', edge: '#c4a86b', vein: '#f5b82e', vein2: '#fff7d6', lum: '#ffca42' },
      fond_ombre:   { base: '#2c1854', hi: '#522c96', edge: '#130926', vein: '#cbd5e1', vein2: '#c084fc', lum: '#a855f7' }
    }[id] || { base: '#333', hi: '#666', edge: '#111', vein: '#ffd166', vein2: '#fff', lum: '#ffd166' };

    xC.fillStyle = PAL.base; xC.fillRect(0, 0, SZ, SZ);
    xL.fillStyle = '#000000'; xL.fillRect(0, 0, SZ, SZ);

    // Écailles draconiques royales en quinconce + veines élémentaires incandescentes
    const rows = 14, cols = 10, rw = SZ / cols, rh = SZ / rows;
    for (let r = -1; r <= rows; r++) {
      for (let c = -1; c <= cols; c++) {
        const cx = (c + (r & 1) * 0.5) * rw;
        const cy = r * rh;
        const g = xC.createRadialGradient(cx, cy - rh * 0.12, rw * 0.06, cx, cy, rw * 0.72);
        g.addColorStop(0, PAL.hi);
        g.addColorStop(0.62, PAL.base);
        g.addColorStop(1, PAL.edge);
        xC.fillStyle = g;
        xC.beginPath();
        xC.moveTo(cx, cy - rh * 0.55);
        xC.quadraticCurveTo(cx + rw * 0.56, cy - rh * 0.1, cx + rw * 0.44, cy + rh * 0.45);
        xC.lineTo(cx, cy + rh * 0.68);
        xC.lineTo(cx - rw * 0.44, cy + rh * 0.45);
        xC.quadraticCurveTo(cx - rw * 0.56, cy - rh * 0.1, cx, cy - rh * 0.55);
        xC.closePath();
        xC.fill();

        const hot = ((r * 7 + c * 13) % 4) === 0;
        xC.strokeStyle = hot ? PAL.vein2 : PAL.vein;
        xC.lineWidth = hot ? 2.4 : 1.25;
        xC.globalAlpha = id === 'fond_lumiere' ? 0.6 : (hot ? 0.85 : 0.42);
        xC.stroke();
        xC.globalAlpha = 1;

        if (hot || id === 'fond_feu') {
          xL.strokeStyle = hot ? PAL.vein2 : PAL.lum;
          xL.lineWidth = id === 'fond_feu' ? 2.2 : 1.6;
          xL.globalAlpha = hot ? 0.9 : 0.42;
          xL.beginPath();
          xL.moveTo(cx - rw * 0.42, cy + rh * 0.42);
          xL.lineTo(cx, cy + rh * 0.66);
          xL.lineTo(cx + rw * 0.42, cy + rh * 0.42);
          xL.stroke();
          xL.globalAlpha = 1;
        }
      }
    }

    // Filigranes royaux subtils le long de la colonne
    xC.strokeStyle = PAL.vein2;
    xL.strokeStyle = PAL.lum;
    for (let k = 0; k < 4; k++) {
      const rx = (k + 0.5) * (SZ / 4);
      xC.globalAlpha = 0.25; xC.lineWidth = 2.4;
      xC.beginPath(); xC.moveTo(rx, 0); xC.lineTo(rx, SZ); xC.stroke();
      xL.globalAlpha = 0.35; xL.lineWidth = 1.8;
      xL.beginPath(); xL.moveTo(rx, 0); xL.lineTo(rx, SZ); xL.stroke();
    }
    xC.globalAlpha = 1; xL.globalAlpha = 1;

    const mkTex = (cv, srgb) => {
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(2.4, 2.4);
      if (srgb) t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 4;
      t.needsUpdate = true;
      return t;
    };
    return (TEX_CACHE[id] = { col: mkTex(cCol, true), lum: mkTex(cLum, true) });
  }

  /* ==================== 2. SCULPTURE 3D IMPÉRIALE PAR FONDATEUR ==================== */
  function dress(m, c) {
    if (!m || !c || !window.THREE) return;
    const T = THREE, PI = Math.PI;
    const mats = m.mats || [];
    const maps = getFounderMaps(c.id);

    // Applique les textures PBR royales sur la peau du dragon SANS double-assombrissement vertexColors !
    m.outer.traverse(o => {
      if (o.isSkinnedMesh && o.material) {
        const mt = o.material;
        mt.vertexColors = false;
        mt.color.set('#ffffff');
        mt.map = maps.col;
        mt.emissiveMap = maps.lum;
        mt.emissive = new T.Color('#ffffff');
        mt.emissiveIntensity = c.id === 'fond_feu' ? 0.82 : c.id === 'fond_lumiere' ? 0.24 : 0.52;
        mt.roughness = c.id === 'fond_lumiere' ? 0.28 : c.id === 'fond_eau' ? 0.26 : 0.36;
        mt.metalness = c.id === 'fond_lumiere' ? 0.38 : c.id === 'fond_feu' ? 0.32 : 0.24;
        mt.needsUpdate = true;
        if (mt.userData) mt.userData.e = mt.emissive.clone();
      }
    });

    const M = (col, opt) => {
      const mt = new T.MeshStandardMaterial(Object.assign({ color: col, roughness: 0.28, metalness: 0.8, envMapIntensity: 1.45 }, opt || {}));
      mt.userData.e = mt.emissive ? mt.emissive.clone() : new T.Color(0x000000);
      mats.push(mt);
      return mt;
    };
    const ME = (col, em, ei, opt) => M(col, Object.assign({ emissive: em || col, emissiveIntensity: ei == null ? 1.5 : ei, roughness: 0.16, metalness: 0.35 }, opt || {}));
    const add = (geo, mat, par, pos, rot, sc) => {
      const o = new T.Mesh(geo, mat);
      if (pos) o.position.set(pos[0], pos[1], pos[2]);
      if (rot) o.rotation.set(rot[0], rot[1], rot[2]);
      if (sc) o.scale.set(sc[0], sc[1], sc[2]);
      o.castShadow = true;
      par.add(o);
      return o;
    };

    // IMPORTANT : buildDragon ne retourne pas m.bi, mais m.ch (chB) est enfant direct de bi !
    const head = m.head || m.body;
    const bi = (m.ch && m.ch.parent) ? m.ch.parent : m.body;
    const armL = m.armL;
    const armR = m.armR;
    const nk = m.nsg || [];
    const tsg = m.tsg || [];

    const gold = M('#f0b92b', { metalness: 0.92, roughness: 0.18 });
    const silver = M('#d8e2f0', { metalness: 0.9, roughness: 0.16 });
    const obs = M('#221114', { metalness: 0.72, roughness: 0.3 });

    // Helper : gorgerin + écusson pectoral épousant parfaitement le poitrail du dragon (jamais un gros cylindre!)
    const addChestArmor = (plateMat, trimMat, gemMat) => {
      // Collier royal autour de la base du cou (bi: np[0] = (0, 1.42, 0.62))
      add(new T.TorusGeometry(0.31, 0.042, 8, 20), trimMat, bi, [0, 1.42, 0.56], [PI * 0.36, 0, 0], [1.08, 0.92, 1]);
      // Plastron pectoral profilé en V plaqué sur l'avant du torse (poitrail = (0, 1.2, 0.3), avant = z 0.76)
      add(new T.SphereGeometry(0.36, 10, 8), plateMat, bi, [0, 1.18, 0.56], [0.18, 0, 0], [1.05, 1.05, 0.62]);
      add(new T.ConeGeometry(0.24, 0.42, 4), trimMat, bi, [0, 1.02, 0.74], [PI + 0.2, PI / 4, 0], [1.15, 1, 0.35]);
      // Gemme de cœur élémentaire sertie sur le poitrail
      add(new T.OctahedronGeometry(0.115), gemMat, bi, [0, 1.22, 0.80], [0, 0, 0], [0.85, 1.25, 0.65]);
    };

    // Helper : épaulières royales fixées directement sur armL et armR (bougent avec les pattes avant !)
    const addPauldrons = (plateMat, trimMat, spikeMat, style) => {
      [[-1, armL], [1, armR]].forEach(([s, arm]) => {
        if (!arm) return;
        add(new T.SphereGeometry(0.23, 10, 8), plateMat, arm, [s * 0.06, 0.10, 0.02], [0, 0, -s * 0.22], [0.95, 0.82, 1.22]);
        add(new T.TorusGeometry(0.21, 0.028, 6, 16), trimMat, arm, [s * 0.06, 0.10, 0.02], [0, PI / 2, 0]);
        if (style === 'spike') {
          add(new T.ConeGeometry(0.06, 0.40, 5), spikeMat, arm, [s * 0.18, 0.28, -0.02], [-0.2, 0, -s * 0.55]);
          add(new T.ConeGeometry(0.04, 0.28, 5), trimMat, arm, [s * 0.14, 0.30, 0.10], [0.12, 0, -s * 0.32]);
        } else if (style === 'fin') {
          add(new T.ConeGeometry(0.065, 0.46, 4), spikeMat, arm, [s * 0.16, 0.28, -0.06], [-0.55, 0, -s * 0.48], [0.42, 1, 1.45]);
        } else if (style === 'crystal') {
          add(new T.OctahedronGeometry(0.14), spikeMat, arm, [s * 0.15, 0.26, 0.0], [0, 0, -s * 0.42], [0.65, 1.45, 0.65]);
        } else if (style === 'wing') {
          add(new T.ConeGeometry(0.055, 0.44, 4), spikeMat, arm, [s * 0.16, 0.30, -0.04], [-0.32, 0, -s * 0.4], [0.4, 1, 1.35]);
          add(new T.ConeGeometry(0.045, 0.32, 4), trimMat, arm, [s * 0.22, 0.22, 0.04], [-0.1, 0, -s * 0.72], [0.4, 1, 1.2]);
        }
      });
    };

    /* ---------- 1. PYROTHAR — EMPEREUR DU BRASIER (Obsidienne, Or martelé & Magma) ---------- */
    if (c.id === 'fond_feu') {
      const magma = ME('#ff6a14', '#ff4500', 1.9);
      const amber = ME('#ffd166', '#ff9900', 1.65);

      // Couronne impériale de 5 pointes d'obsidienne et de magma balayées vers l'arrière (derrière le front, jamais sur le museau !)
      [-2, -1, 0, 1, 2].forEach(i => {
        const h = i === 0 ? 0.50 : Math.abs(i) === 1 ? 0.58 : 0.42;
        const mSp = i === 0 ? amber : magma;
        add(new T.ConeGeometry(0.052, h, 5), obs, head, [i * 0.095, 0.26 + (2 - Math.abs(i)) * 0.035, -0.06 - Math.abs(i) * 0.04], [-0.55, 0, -i * 0.24]);
        add(new T.ConeGeometry(0.032, h * 0.76, 5), mSp, head, [i * 0.095, 0.32 + (2 - Math.abs(i)) * 0.035, -0.11 - Math.abs(i) * 0.04], [-0.55, 0, -i * 0.24]);
      });
      // Joyau frontal de braise en V entre les arcades
      add(new T.OctahedronGeometry(0.075), amber, head, [0, 0.23, 0.14], [0, 0, 0], [0.7, 1.2, 0.55]);

      addChestArmor(obs, gold, magma);
      addPauldrons(obs, gold, magma, 'spike');

      // Crête dorsale incandescente le long du cou et du dos
      nk.forEach((n, idx) => add(new T.ConeGeometry(0.045, 0.34 + idx * 0.05, 4), magma, n, [0, 0.20, -0.20], [-0.75, 0, 0]));
      for (let k = 0; k < 4; k++) add(new T.ConeGeometry(0.058, 0.40 - k * 0.04, 4), k % 2 ? amber : magma, bi, [0, 1.68 - k * 0.04, 0.26 - k * 0.22], [-0.45, 0, 0]);
      if (tsg[4]) add(new T.OctahedronGeometry(0.22), magma, tsg[4], [0, 0.04, -0.22], [0, 0, 0], [0.65, 0.65, 1.5]);
    }

    /* ---------- 2. OCÉANAR — SOUVERAIN DES MARÉES (Saphir, Platine & Crêtes Abyssales) ---------- */
    else if (c.id === 'fond_eau') {
      const saph = M('#0e497a', { metalness: 0.72, roughness: 0.22 });
      const aqua = ME('#38bdf8', '#0ea5e9', 1.75, { transparent: true, opacity: 0.92 });
      const ice = ME('#e0f7ff', '#7ee8ff', 1.65, { transparent: true, opacity: 0.88 });

      // Diadème royal de cristaux saphir en éventail + nageoires-joues bioluminescentes
      [-2, -1, 0, 1, 2].forEach(i => {
        const h = i === 0 ? 0.64 : Math.abs(i) === 1 ? 0.50 : 0.36;
        add(new T.ConeGeometry(0.048, h, 4), i === 0 ? ice : aqua, head, [i * 0.10, 0.26, -0.08 - Math.abs(i) * 0.04], [-0.48, 0, -i * 0.28], [0.55, 1, 1.4]);
      });
      [-1, 1].forEach(s => {
        add(new T.ConeGeometry(0.055, 0.44, 4), aqua, head, [s * 0.24, 0.05, -0.10], [-0.3, s * 0.4, -s * 1.15], [0.4, 1, 1.5]);
      });
      add(new T.OctahedronGeometry(0.075), ice, head, [0, 0.23, 0.14], [0, 0, 0], [0.7, 1.3, 0.55]);

      addChestArmor(saph, silver, ice);
      addPauldrons(saph, silver, aqua, 'fin');

      nk.forEach((n, idx) => add(new T.ConeGeometry(0.045, 0.40 + idx * 0.05, 4), ice, n, [0, 0.22, -0.22], [-0.8, 0, 0], [0.35, 1, 1.5]));
      for (let k = 0; k < 5; k++) add(new T.ConeGeometry(0.052, 0.48 - k * 0.04, 4), k % 2 ? ice : aqua, bi, [0, 1.70 - k * 0.04, 0.30 - k * 0.20], [-0.6, 0, 0], [0.35, 1, 1.6]);
      if (tsg[4]) add(new T.ConeGeometry(0.22, 0.78, 4), aqua, tsg[4], [0, 0.04, -0.32], [-PI / 2, 0, 0], [0.35, 1, 1.4]);
    }

    /* ---------- 3. SYLVÉRIAN — GARDIEN DES ORIGINES (Jade, Or vivant & Ramures d'Émeraude) ---------- */
    else if (c.id === 'fond_nature') {
      const bark = M('#5a3e24', { metalness: 0.25, roughness: 0.55 });
      const jade = M('#1b663c', { metalness: 0.48, roughness: 0.3 });
      const emer = ME('#4ade80', '#22c55e', 1.85);
      const leafG = ME('#facc15', '#ca8a04', 1.25);

      // Grandes ramures de cerf dorées/écorce sculptées + cristaux d'émeraude sertis !
      [-1, 1].forEach(s => {
        const ant = new T.Group();
        ant.position.set(s * 0.16, 0.20, -0.08);
        add(new T.CylinderGeometry(0.038, 0.065, 0.68, 7), bark, ant, [s * 0.18, 0.30, -0.06], [-0.24, 0, -s * 0.48]);
        add(new T.CylinderGeometry(0.026, 0.042, 0.48, 6), gold, ant, [s * 0.38, 0.66, -0.14], [-0.14, 0, -s * 0.16]);
        add(new T.CylinderGeometry(0.022, 0.034, 0.38, 6), bark, ant, [s * 0.24, 0.58, 0.06], [0.28, 0, -s * 0.65]);
        add(new T.OctahedronGeometry(0.115), emer, ant, [s * 0.26, 0.48, -0.04], [0.2, 0.4, 0], [0.7, 1.4, 0.7]);
        add(new T.OctahedronGeometry(0.085), emer, ant, [s * 0.40, 0.84, -0.12], [0, 0.2, 0.3], [0.7, 1.35, 0.7]);
        add(new T.TorusGeometry(0.068, 0.016, 6, 12), leafG, ant, [s * 0.16, 0.26, -0.04], [PI / 2, 0, 0]);
        head.add(ant);
      });
      add(new T.OctahedronGeometry(0.085), emer, head, [0, 0.23, 0.14], [0, 0, 0], [0.75, 1.25, 0.65]);

      addChestArmor(jade, gold, emer);
      addPauldrons(jade, gold, emer, 'crystal');

      for (let k = 0; k < 4; k++) add(new T.OctahedronGeometry(0.12 - k * 0.012), emer, bi, [0, 1.66 - k * 0.03, 0.24 - k * 0.22], [-0.4, 0, 0], [0.6, 1.5, 0.6]);
    }

    /* ---------- 4. AURÉLIOS — LAME DE LA PREMIÈRE AUBE (Ivoires, Or Séraphique & Auréole Solaire) ---------- */
    else if (c.id === 'fond_lumiere') {
      const ivory = M('#f8f3e8', { metalness: 0.38, roughness: 0.22 });
      const solar = ME('#ffd166', '#ffb703', 1.85);
      const pure = ME('#ffffff', '#fff7d6', 1.65);

      // Joyau solaire frontal en V (propre, pas de cercle sur le museau)
      add(new T.OctahedronGeometry(0.085), solar, head, [0, 0.24, 0.14], [0, 0, 0], [0.75, 1.3, 0.55]);

      // Auréole solaire séraphique finement ciselée juste derrière la tête (8 rayons d'or)
      const haloG = new T.Group();
      haloG.position.set(0, 0.28, -0.34);
      add(new T.TorusGeometry(0.46, 0.025, 8, 32), gold, haloG);
      add(new T.TorusGeometry(0.36, 0.014, 6, 28), pure, haloG);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * PI * 2;
        const len = k % 2 === 0 ? 0.30 : 0.17;
        add(new T.ConeGeometry(0.032, len, 4), k % 2 === 0 ? solar : gold, haloG, [Math.cos(a) * (0.46 + len * 0.45), Math.sin(a) * (0.46 + len * 0.45), 0], [0, 0, a - PI / 2]);
      }
      head.add(haloG);

      addChestArmor(ivory, gold, solar);
      addPauldrons(gold, ivory, pure, 'wing');

      for (let k = 0; k < 4; k++) add(new T.ConeGeometry(0.048, 0.38 - k * 0.03, 4), gold, bi, [0, 1.68 - k * 0.03, 0.24 - k * 0.22], [-0.55, 0, 0], [0.4, 1, 1.4]);
    }

    /* ---------- 5. NOCTHÉRIS — GARDIEN DU PREMIER CRÉPUSCULE (Améthyste, Argent lunaire & Étoile) ---------- */
    else if (c.id === 'fond_ombre') {
      const ameth = M('#2d1858', { metalness: 0.72, roughness: 0.24 });
      const vio = ME('#c084fc', '#a855f7', 1.9);
      const moon = ME('#e2e8f0', '#94a3b8', 0.95);

      // Croissant lunaire d'argent encadrant une étoile améthyste à 4 pointes entre les cornes
      const cres = new T.Group();
      cres.position.set(0, 0.36, -0.10);
      add(new T.TorusGeometry(0.36, 0.042, 8, 28, PI * 1.28), moon, cres, [0, 0.12, 0], [0, 0, PI * 0.86]);
      add(new T.OctahedronGeometry(0.115), vio, cres, [0, 0.24, 0]);
      add(new T.ConeGeometry(0.032, 0.34, 4), vio, cres, [0, 0.42, 0]);
      add(new T.ConeGeometry(0.032, 0.34, 4), vio, cres, [0, 0.06, 0], [PI, 0, 0]);
      add(new T.ConeGeometry(0.026, 0.28, 4), vio, cres, [0.16, 0.24, 0], [0, 0, -PI / 2]);
      add(new T.ConeGeometry(0.026, 0.28, 4), vio, cres, [-0.16, 0.24, 0], [0, 0, PI / 2]);
      head.add(cres);

      addChestArmor(ameth, silver, vio);
      addPauldrons(ameth, silver, vio, 'spike');

      nk.forEach((n, idx) => add(new T.ConeGeometry(0.042, 0.32 + idx * 0.04, 4), vio, n, [0, 0.22, -0.20], [-0.65, 0, 0]));
      for (let k = 0; k < 4; k++) add(new T.ConeGeometry(0.05, 0.36 - k * 0.03, 4), k % 2 ? silver : vio, bi, [0, 1.66 - k * 0.03, 0.24 - k * 0.22], [-0.55, 0, 0]);
    }
  }

  window.Fondateurs3D = { dress };
})();
