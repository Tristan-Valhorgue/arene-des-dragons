/* Arène des Dragons — Orchestrateur 3D Royal des 5 Dragons Fondateurs Primordiaux
   (Pyrothar, Océanar, Sylvérian, Aurélios, Nocthéris).
   - Génère des textures PBR 512x512 (Albedo + Normal Map relief d'écailles + Emissive Veins) par Fondateur
   - Assemble 4 modules anatomiques dédiés :
     1) fondateurs_tete.js    (Têtes, mâchoires, couronnes, ramures, auréole, croissant lunaire)
     2) fondateurs_torse.js   (Plastrons stratifiés, gorgerins, crêtes dorsales/cou, queues royales)
     3) fondateurs_ailes.js   (Membranes PBR élémentaires, armatures, griffes d'aile, plumes/cristaux)
     4) fondateurs_membres.js (Épaulières, brassards, cuissards, grèves et griffes élémentaires)
   Conserve 100 % des animations du squelette articulé (vol, respiration, rugissement, attaques). */
(function () {
  'use strict';

  const TEX_CACHE = {};

  /* ==================== 1. TEXTURES PBR 512x512 (ALBEDO + NORMAL + EMISSIVE) ==================== */
  function getFounderMaps(id) {
    if (TEX_CACHE[id]) return TEX_CACHE[id];
    const SZ = 512;
    const cCol = document.createElement('canvas'); cCol.width = cCol.height = SZ;
    const cLum = document.createElement('canvas'); cLum.width = cLum.height = SZ;
    const cHgt = document.createElement('canvas'); cHgt.width = cHgt.height = SZ;
    const xC = cCol.getContext('2d'), xL = cLum.getContext('2d'), xH = cHgt.getContext('2d');

    const PAL = {
      fond_feu:     { base: '#4f180e', hi: '#9c3216', edge: '#1e0704', vein: '#ff6a14', vein2: '#ffd166', lum: '#ff5500' },
      fond_eau:     { base: '#124a78', hi: '#2b86c9', edge: '#072038', vein: '#38bdf8', vein2: '#e0f7ff', lum: '#22d3ee' },
      fond_nature:  { base: '#1b5c33', hi: '#389656', edge: '#0c2916', vein: '#4ade80', vein2: '#facc15', lum: '#22c55e' },
      fond_lumiere: { base: '#f4ece0', hi: '#ffffff', edge: '#c6aa6e', vein: '#f5b82e', vein2: '#fff7d6', lum: '#ffca42' },
      fond_ombre:   { base: '#2e1959', hi: '#5a31a6', edge: '#130926', vein: '#cbd5e1', vein2: '#c084fc', lum: '#a855f7' }
    }[id] || { base: '#333', hi: '#666', edge: '#111', vein: '#ffd166', vein2: '#fff', lum: '#ffd166' };

    xC.fillStyle = PAL.base; xC.fillRect(0, 0, SZ, SZ);
    xL.fillStyle = '#000000'; xL.fillRect(0, 0, SZ, SZ);
    xH.fillStyle = '#202020'; xH.fillRect(0, 0, SZ, SZ);

    const rows = 14, cols = 10, rw = SZ / cols, rh = SZ / rows;
    for (let r = -1; r <= rows; r++) {
      for (let c = -1; c <= cols; c++) {
        const cx = (c + (r & 1) * 0.5) * rw;
        const cy = r * rh;

        const pathScale = ctx => {
          ctx.beginPath();
          ctx.moveTo(cx, cy - rh * 0.56);
          ctx.quadraticCurveTo(cx + rw * 0.56, cy - rh * 0.1, cx + rw * 0.44, cy + rh * 0.46);
          ctx.lineTo(cx, cy + rh * 0.70);
          ctx.lineTo(cx - rw * 0.44, cy + rh * 0.46);
          ctx.quadraticCurveTo(cx - rw * 0.56, cy - rh * 0.1, cx, cy - rh * 0.56);
          ctx.closePath();
        };

        // Albedo
        const g = xC.createRadialGradient(cx, cy - rh * 0.1, rw * 0.05, cx, cy, rw * 0.72);
        g.addColorStop(0, PAL.hi);
        g.addColorStop(0.6, PAL.base);
        g.addColorStop(1, PAL.edge);
        xC.fillStyle = g;
        pathScale(xC);
        xC.fill();

        // Height (pour relief normal map 3D)
        const gh = xH.createRadialGradient(cx, cy - rh * 0.06, rw * 0.05, cx, cy + rh * 0.08, rw * 0.72);
        gh.addColorStop(0, '#f2f2f2');
        gh.addColorStop(0.7, '#999999');
        gh.addColorStop(1, '#141414');
        xH.fillStyle = gh;
        pathScale(xH);
        xH.fill();
        xH.strokeStyle = '#080808';
        xH.lineWidth = 2.5;
        xH.stroke();

        // Veines & filigranes royaux
        const hot = ((r * 7 + c * 13) % 4) === 0;
        xC.strokeStyle = hot ? PAL.vein2 : PAL.vein;
        xC.lineWidth = hot ? 2.4 : 1.25;
        xC.globalAlpha = id === 'fond_lumiere' ? 0.62 : (hot ? 0.86 : 0.42);
        xC.stroke();
        xC.globalAlpha = 1;

        if (hot || id === 'fond_feu') {
          xL.strokeStyle = hot ? PAL.vein2 : PAL.lum;
          xL.lineWidth = id === 'fond_feu' ? 2.2 : 1.65;
          xL.globalAlpha = hot ? 0.92 : 0.42;
          xL.beginPath();
          xL.moveTo(cx - rw * 0.42, cy + rh * 0.42);
          xL.lineTo(cx, cy + rh * 0.68);
          xL.lineTo(cx + rw * 0.42, cy + rh * 0.42);
          xL.stroke();
          xL.globalAlpha = 1;
        }
      }
    }

    // Dérivation Sobel -> Normal Map (256x256 rapide et ultra-nette)
    const NS = 256;
    const cNrm = document.createElement('canvas'); cNrm.width = cNrm.height = NS;
    const xN = cNrm.getContext('2d');
    const cTmp = document.createElement('canvas'); cTmp.width = cTmp.height = NS;
    const xT = cTmp.getContext('2d');
    xT.drawImage(cHgt, 0, 0, NS, NS);
    const src = xT.getImageData(0, 0, NS, NS).data;
    const out = xN.createImageData(NS, NS), d = out.data;
    const H = (x, y) => src[(((y + NS) % NS) * NS + ((x + NS) % NS)) * 4] / 255;
    for (let y = 0; y < NS; y++) {
      for (let x = 0; x < NS; x++) {
        const dx = (H(x + 1, y) - H(x - 1, y)) * 2.8;
        const dy = (H(x, y + 1) - H(x, y - 1)) * 2.8;
        const inv = 1 / Math.hypot(dx, dy, 1);
        const k = (y * NS + x) * 4;
        d[k]     = ((-dx * inv) * 0.5 + 0.5) * 255;
        d[k + 1] = ((-dy * inv) * 0.5 + 0.5) * 255;
        d[k + 2] = (inv * 0.5 + 0.5) * 255;
        d[k + 3] = 255;
      }
    }
    xN.putImageData(out, 0, 0);

    const mkTex = (cv, srgb) => {
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(2.4, 2.4);
      if (srgb) t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 4;
      t.needsUpdate = true;
      return t;
    };
    return (TEX_CACHE[id] = { col: mkTex(cCol, true), nrm: mkTex(cNrm, false), lum: mkTex(cLum, true) });
  }

  /* ==================== 2. ORCHESTRATION DES 4 SCULPTEURS ANATOMIQUES ==================== */
  function dress(m, c) {
    if (!m || !c || !window.THREE) return;
    const T = THREE, PI = Math.PI;
    const mats = m.mats || [];
    const maps = getFounderMaps(c.id);

    // Enrichit la peau articulée du dragon (Albedo + Normal Map relief + Emissive Veins)
    m.outer.traverse(o => {
      if (o.isSkinnedMesh && o.material) {
        const mt = o.material;
        mt.vertexColors = false;
        mt.color.set('#ffffff');
        mt.map = maps.col;
        mt.normalMap = maps.nrm;
        mt.normalScale = new T.Vector2(1.15, 1.15);
        mt.emissiveMap = maps.lum;
        mt.emissive = new T.Color('#ffffff');
        mt.emissiveIntensity = c.id === 'fond_feu' ? 0.85 : c.id === 'fond_lumiere' ? 0.25 : 0.55;
        mt.roughness = c.id === 'fond_lumiere' ? 0.26 : c.id === 'fond_eau' ? 0.24 : 0.34;
        mt.metalness = c.id === 'fond_lumiere' ? 0.40 : c.id === 'fond_feu' ? 0.34 : 0.26;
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
    const ME = (col, em, ei, opt) => M(col, Object.assign({ emissive: em || col, emissiveIntensity: ei == null ? 1.55 : ei, roughness: 0.16, metalness: 0.35 }, opt || {}));
    const FD = [];
    const add = (geo, mat, par, pos, rot, sc) => {
      const o = new T.Mesh(geo, mat);
      if (pos) o.position.set(pos[0], pos[1], pos[2]);
      if (rot) o.rotation.set(rot[0], rot[1], rot[2]);
      if (sc) o.scale.set(sc[0], sc[1], sc[2]);
      o.castShadow = true;
      par.add(o); FD.push(o);
      return o;
    };
    const UP = new T.Vector3(0, 1, 0);
    const seg = (a, b, r1, r2, mat, par, rs) => {
      const va = Array.isArray(a) ? new T.Vector3(a[0], a[1], a[2]) : a;
      const vb = Array.isArray(b) ? new T.Vector3(b[0], b[1], b[2]) : b;
      const d = new T.Vector3().subVectors(vb, va), len = d.length();
      if (len < 1e-4) return null;
      const g = new T.CylinderGeometry(r2, r1, len, rs || 8, 1);
      g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.normalize())));
      g.translate((va.x + vb.x) / 2, (va.y + vb.y) / 2, (va.z + vb.z) / 2);
      const o = new T.Mesh(g, mat);
      o.castShadow = true;
      par.add(o); FD.push(o);
      return o;
    };

    const gold = M('#f0b92b', { metalness: 0.92, roughness: 0.18 });
    const silver = M('#d8e2f0', { metalness: 0.9, roughness: 0.16 });
    const obs = M('#221114', { metalness: 0.72, roughness: 0.3 });

    const PALS = {
      fond_feu: {
        gold, silver, obs,
        plate: M('#241010', { metalness: 0.76, roughness: 0.28 }),
        trim: gold,
        glow: ME('#ff6a14', '#ff4500', 1.9),
        glow2: ME('#ffd166', '#ff9900', 1.65),
        accent: M('#7a1f10', { metalness: 0.55, roughness: 0.35 }),
        hex: { main: '#ff6a14', hi: '#ffd166', dark: '#241010' }
      },
      fond_eau: {
        gold, silver, obs,
        plate: M('#0f4b7e', { metalness: 0.74, roughness: 0.20 }),
        trim: silver,
        glow: ME('#38bdf8', '#0ea5e9', 1.75, { transparent: true, opacity: 0.92 }),
        glow2: ME('#e0f7ff', '#7ee8ff', 1.65, { transparent: true, opacity: 0.88 }),
        accent: M('#1565a8', { metalness: 0.62, roughness: 0.22 }),
        hex: { main: '#38bdf8', hi: '#e0f7ff', dark: '#0c3559' }
      },
      fond_nature: {
        gold, silver, obs,
        plate: M('#1b663c', { metalness: 0.48, roughness: 0.30 }),
        trim: gold,
        glow: ME('#4ade80', '#22c55e', 1.85),
        glow2: ME('#facc15', '#ca8a04', 1.3),
        accent: M('#5a3e24', { metalness: 0.22, roughness: 0.56 }),
        hex: { main: '#4ade80', hi: '#facc15', dark: '#143d24' }
      },
      fond_lumiere: {
        gold, silver, obs,
        plate: M('#f8f3e8', { metalness: 0.38, roughness: 0.20 }),
        trim: gold,
        glow: ME('#ffd166', '#ffb703', 1.85),
        glow2: ME('#ffffff', '#fff7d6', 1.65),
        accent: M('#e8cfa0', { metalness: 0.65, roughness: 0.22 }),
        hex: { main: '#ffd166', hi: '#ffffff', dark: '#f2eadc' }
      },
      fond_ombre: {
        gold, silver, obs,
        plate: M('#2d1858', { metalness: 0.74, roughness: 0.24 }),
        trim: silver,
        glow: ME('#c084fc', '#a855f7', 1.9),
        glow2: ME('#e2e8f0', '#94a3b8', 1.05),
        accent: M('#462285', { metalness: 0.62, roughness: 0.28 }),
        hex: { main: '#c084fc', hi: '#e2e8f0', dark: '#1f103d' }
      }
    };

    const bi = (m.ch && m.ch.parent) ? m.ch.parent : m.body;
    const ctx = { T, PI, M, ME, add, seg, bi, pal: PALS[c.id] || PALS.fond_feu };

    try { if (window.FondateursTete) FondateursTete.build(m, c, ctx); } catch (e) { console.error('FondateursTete', c.id, e); }
    try { if (window.FondateursTorse) FondateursTorse.build(m, c, ctx); } catch (e) { console.error('FondateursTorse', c.id, e); }
    try { if (window.FondateursAiles) FondateursAiles.build(m, c, ctx); } catch (e) { console.error('FondateursAiles', c.id, e); }
    try { if (window.FondateursMembres) FondateursMembres.build(m, c, ctx); } catch (e) { console.error('FondateursMembres', c.id, e); }
    if (!window.__fdSansFusion) try { fusion(T, FD); } catch (e) { console.error('Fondateurs fusion', c.id, e); }
  }

  /* v283 : les ornements d'un Fondateur (une centaine de petites pièces) sont soudés par os et par matière : même image,
     deux à trois fois moins d'objets à dessiner au Prologue, le premier écran d'un nouveau joueur. Aucune pièce n'est animée seule. */
  function fusion(T, L) {
    const G = new Map();
    for (let i = 0; i < L.length; i++) {
      const o = L[i], g = o.geometry, mt = o.material;
      if (!o.parent || o.children.length || !o.visible || !g || !g.attributes || !g.attributes.position || !mt || Array.isArray(mt) || mt.vertexColors) continue;
      if (o.isSkinnedMesh || (g.morphAttributes && Object.keys(g.morphAttributes).length)) continue;
      const k = o.parent.uuid + '|' + mt.uuid + '|' + (o.renderOrder || 0) + '|' + (o.castShadow ? 1 : 0) + '|' + (o.receiveShadow ? 1 : 0);
      let a = G.get(k); if (!a) G.set(k, a = []); a.push(o);
    }
    G.forEach(a => {
      if (a.length < 2) return;
      const parts = []; let n = 0;
      for (let i = 0; i < a.length; i++) {
        const o = a[i]; o.updateMatrix();
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        if (!g.attributes.normal) g.computeVertexNormals();
        g.applyMatrix4(o.matrix);
        if (o.matrix.determinant() < 0) {   /* pièce en miroir : on remet les triangles à l'endroit */
          ['position', 'normal', 'uv'].forEach(nm => {
            const at = g.attributes[nm]; if (!at) return; const A = at.array, s = at.itemSize;
            for (let v = 0; v + 2 < at.count; v += 3) for (let c = 0; c < s; c++) { const x = A[(v + 1) * s + c]; A[(v + 1) * s + c] = A[(v + 2) * s + c]; A[(v + 2) * s + c] = x; }
          });
        }
        parts.push(g); n += g.attributes.position.count;
      }
      const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let q = 0;
      for (let i = 0; i < parts.length; i++) {
        const g = parts[i], c = g.attributes.position.count;
        P.set(g.attributes.position.array, q * 3); N.set(g.attributes.normal.array, q * 3);
        if (g.attributes.uv && g.attributes.uv.itemSize === 2) U.set(g.attributes.uv.array, q * 2);
        q += c;
      }
      const bg = new T.BufferGeometry();
      bg.setAttribute('position', new T.BufferAttribute(P, 3)); bg.setAttribute('normal', new T.BufferAttribute(N, 3)); bg.setAttribute('uv', new T.BufferAttribute(U, 2));
      const o0 = a[0], par = o0.parent, me = new T.Mesh(bg, o0.material);
      me.castShadow = o0.castShadow; me.receiveShadow = o0.receiveShadow; me.renderOrder = o0.renderOrder;
      for (let i = 0; i < a.length; i++) par.remove(a[i]);
      par.add(me);
    });
  }

  window.Fondateurs3D = { dress };
})();
