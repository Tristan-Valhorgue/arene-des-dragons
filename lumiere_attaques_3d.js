/* Arène des Dragons — Moteur d'attaques 3D haute précision des dragons de Lumière (window.LumiereMoteur).
   Conçu pour une lisibilité maximale : zéro surexposition blanche, shaders fresnel/rubans énergétiques,
   géométries facettées avec arêtes lumineuses, palettes riches et distinctes par dragon.
   Affichage seulement : aucune règle de combat, aucun dégât, aucun tirage ne change.
   v252 (19/12, étape 4 de l'audit) : le décor s'assombrit pendant l'attaque (dosé selon sa clarté), traits épaissis,
   couleurs franches, éclat « contre-jour » sur chaque unité touchée ; Auréa (3 attaques), Solarion (base, spéciale),
   Prisme (ultime) et Astraé (spéciale) quittent l'ancien système. Voir le bloc « v252 » plus bas.
   lum2 (20/12) : Astraé « Constellation », Auréa « Vent d'aurore », Lueur « Feu d'artifice », Clairon « Sonnerie » et
   Céleste « Rayon purificateur » refaites (bloc « lum2 » avant l'installation) : mêmes durées, même instant du coup. */
(() => {
  'use strict';

  let H = null;
  let ok = false;
  let TOUS_OFF = false;
  const OFF = new Set();
  const REG = {};
  const INST = {};
  const ORIG = {};

  const R = (a, b) => a + Math.random() * (b - a);
  const rs = () => Math.random() - 0.5;
  const LOW = () => !!(H && H.QL && H.QL() === 0);
  const n2 = (lo, hi) => (LOW() ? lo : hi);
  const actif = id => !TOUS_OFF && !OFF.has(id) && !!H && !!H.V();

  /* ==================== TEXTURES HAUTE PRÉCISION (512–1024px) ==================== */
  const TEX = {};
  const LWK = 2.2;   // v252 : épaisseur des traits des dessins au sol
  function getTex(key, builder, size = 256) {
    if (TEX[key]) return TEX[key];
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const ctx = cv.getContext('2d');
    builder(ctx, size);
    const t = new THREE.CanvasTexture(cv);
    t.anisotropy = 4;
    t.needsUpdate = true;
    TEX[key] = t;
    return t;
  }

  /* Étoile diamant ciselée à 8 branches ultra fines (cœur minuscule, zéro tache blanche) */
  function texStar() {
    return getTex('star_fine_v2', (ctx, S) => {
      const c = S / 2;
      // Cœur diamant minuscule et net (pas de gros rond blanc flou)
      const g = ctx.createRadialGradient(c, c, 0, c, c, c * 0.22);
      g.addColorStop(0, 'rgba(255,255,255,0.96)');
      g.addColorStop(0.28, 'rgba(255,255,255,0.52)');
      g.addColorStop(0.68, 'rgba(255,255,255,0.12)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);

      ctx.save();
      ctx.translate(c, c);
      // 4 aiguilles principales très fines
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        const lg = ctx.createLinearGradient(0, 0, c * 0.94, 0);
        lg.addColorStop(0, 'rgba(255,255,255,0.95)');
        lg.addColorStop(0.22, 'rgba(255,255,255,0.68)');
        lg.addColorStop(0.6, 'rgba(255,255,255,0.22)');
        lg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(0, -S * 0.011);
        ctx.lineTo(c * 0.94, 0);
        ctx.lineTo(0, S * 0.011);
        ctx.closePath();
        ctx.fill();
      }
      // 4 aiguilles diagonales délicates à 45°
      ctx.rotate(Math.PI / 4);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        const lg2 = ctx.createLinearGradient(0, 0, c * 0.52, 0);
        lg2.addColorStop(0, 'rgba(255,255,255,0.75)');
        lg2.addColorStop(0.5, 'rgba(255,255,255,0.25)');
        lg2.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = lg2;
        ctx.beginPath();
        ctx.moveTo(0, -S * 0.007);
        ctx.lineTo(c * 0.52, 0);
        ctx.lineTo(0, S * 0.007);
        ctx.closePath();
        ctx.fill();
      }
      // Fin anneau filigrane discret autour du cœur
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';
      ctx.lineWidth = S * 0.0045;
      ctx.beginPath();
      ctx.arc(0, 0, c * 0.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }, 512);
  }

  /* Particule fine losange / éclat de gemme taillée */
  function texSpark() {
    return getTex('spark_fine_v2', (ctx, S) => {
      const c = S / 2;
      const g = ctx.createRadialGradient(c, c, 0, c, c, c * 0.58);
      g.addColorStop(0, 'rgba(255,255,255,0.98)');
      g.addColorStop(0.32, 'rgba(255,255,255,0.58)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(c, c * 0.12);
      ctx.lineTo(c * 1.48, c);
      ctx.lineTo(c, c * 1.88);
      ctx.lineTo(c * 0.52, c);
      ctx.closePath();
      ctx.fill();
    }, 256);
  }

  /* Mandala sacré gravé 1024×1024 (filigrane d'orfèvrerie ultra net) */
  function texMandala() {
    return getTex('mandala_v252', (ctx, S) => {
      const c = S / 2;
      // Halo d'ombre subtil pour le contraste sur tout type de sol
      const bg = ctx.createRadialGradient(c, c, c * 0.14, c, c, c * 0.96);
      bg.addColorStop(0, 'rgba(8,10,22,0.34)');
      bg.addColorStop(0.76, 'rgba(8,10,22,0.56)');
      bg.addColorStop(1, 'rgba(8,10,22,0.0)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(c, c, c * 0.96, 0, Math.PI * 2); ctx.fill();
      // v252 : corps teinté (le dessin a de la matière, pas seulement des fils)
      const corps = ctx.createRadialGradient(c, c, 0, c, c, c * 0.93);
      corps.addColorStop(0, 'rgba(255,255,255,0.30)');
      corps.addColorStop(0.7, 'rgba(255,255,255,0.10)');
      corps.addColorStop(1, 'rgba(255,255,255,0.24)');
      ctx.fillStyle = corps;
      ctx.beginPath(); ctx.arc(c, c, c * 0.93, 0, Math.PI * 2); ctx.fill();

      // Cercles concentriques finement ciselés
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = (6.5) * LWK;
      ctx.beginPath(); ctx.arc(c, c, c * 0.93, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = (2.6) * LWK;
      ctx.beginPath(); ctx.arc(c, c, c * 0.895, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = (4.2) * LWK;
      ctx.beginPath(); ctx.arc(c, c, c * 0.79, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = (2.8) * LWK;
      ctx.beginPath(); ctx.arc(c, c, c * 0.52, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = (2.2) * LWK;
      ctx.beginPath(); ctx.arc(c, c, c * 0.24, 0, Math.PI * 2); ctx.stroke();

      // Double étoile octogonale sacrée
      ctx.lineWidth = (3.8) * LWK;
      for (let k = 0; k < 2; k++) {
        ctx.beginPath();
        for (let i = 0; i <= 4; i++) {
          const a = (i * Math.PI) / 2 + (k * Math.PI) / 4;
          const x = c + Math.cos(a) * c * 0.79;
          const y = c + Math.sin(a) * c * 0.79;
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // Pétales filigrane intérieurs (12 arcs délicats)
      ctx.strokeStyle = 'rgba(255,255,255,0.62)';
      ctx.lineWidth = (2.2) * LWK;
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const px = c + Math.cos(a) * c * 0.38;
        const py = c + Math.sin(a) * c * 0.38;
        ctx.beginPath();
        ctx.arc(px, py, c * 0.14, 0, Math.PI * 2);
        ctx.stroke();
      }
      // 48 graduations horlogères + 8 losanges cardinaux
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      for (let i = 0; i < 48; i++) {
        const a = (i * Math.PI) / 24;
        const major = i % 6 === 0;
        const mid = i % 3 === 0;
        ctx.lineWidth = (major ? 4.2 : (mid ? 2.6 : 1.6)) * LWK;
        const rIn = major ? 0.74 : (mid ? 0.81 : 0.845);
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * c * rIn, c + Math.sin(a) * c * rIn);
        ctx.lineTo(c + Math.cos(a) * c * 0.93, c + Math.sin(a) * c * 0.93);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.save();
        ctx.translate(c + Math.cos(a) * c * 0.86, c + Math.sin(a) * c * 0.86);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(11, 0); ctx.lineTo(0, 6); ctx.lineTo(-11, 0); ctx.lineTo(0, -6);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }, 1024);
  }

  /* Cadran solaire horloger 1024×1024 avec chiffres romains et rouages (Gnomon) */
  function texSundial() {
    return getTex('sundial_uhd', (ctx, S) => {
      const c = S / 2;
      const bg = ctx.createRadialGradient(c, c, c * 0.08, c, c, c * 0.96);
      bg.addColorStop(0, 'rgba(10,14,26,0.40)');
      bg.addColorStop(0.84, 'rgba(10,14,26,0.58)');
      bg.addColorStop(1, 'rgba(10,14,26,0)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(c, c, c * 0.96, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.96)';
      ctx.lineWidth = (8) * LWK;
      ctx.beginPath(); ctx.arc(c, c, c * 0.93, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = (3) * LWK;
      ctx.beginPath(); ctx.arc(c, c, c * 0.895, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = (4.5) * LWK;
      ctx.beginPath(); ctx.arc(c, c, c * 0.70, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = (3) * LWK;
      ctx.beginPath(); ctx.arc(c, c, c * 0.42, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = (3.5) * LWK;
      ctx.beginPath(); ctx.arc(c, c, c * 0.16, 0, Math.PI * 2); ctx.stroke();

      // 60 graduations de minutes
      for (let i = 0; i < 60; i++) {
        const a = (i * Math.PI) / 30;
        const maj = i % 5 === 0;
        ctx.lineWidth = (maj ? 4 : 1.8) * LWK;
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * c * (maj ? 0.65 : 0.68), c + Math.sin(a) * c * (maj ? 0.65 : 0.68));
        ctx.lineTo(c + Math.cos(a) * c * 0.72, c + Math.sin(a) * c * 0.72);
        ctx.stroke();
      }

      const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.font = 'bold 64px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6 - Math.PI / 2;
        const rx = c + Math.cos(a) * c * 0.815;
        const ry = c + Math.sin(a) * c * 0.815;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillText(romans[i], 0, 0);
        ctx.restore();
      }
      // Rayons solaires fins et rose des vents intérieure
      ctx.lineWidth = (2.4) * LWK;
      ctx.strokeStyle = 'rgba(255,255,255,0.48)';
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * c * 0.16, c + Math.sin(a) * c * 0.16);
        ctx.lineTo(c + Math.cos(a) * c * 0.65, c + Math.sin(a) * c * 0.65);
        ctx.stroke();
      }
    }, 1024);
  }

  /* Grille hexagonale biseautée 512×512 (boucliers et dômes d'Orféo) */
  function texHexShield() {
    return getTex('hex_uhd', (ctx, S) => {
      const r = 42, dx = r * 1.5, dy = r * Math.sqrt(3);
      for (let x = -r; x < S + r; x += dx) {
        const col = Math.round(x / dx);
        for (let y = -r; y < S + r; y += dy) {
          const yy = y + (col % 2 ? dy / 2 : 0);
          ctx.strokeStyle = 'rgba(255,255,255,0.92)';
          ctx.lineWidth = (4.2) * LWK;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3;
            const px = x + Math.cos(a) * r;
            const py = yy + Math.sin(a) * r;
            i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
          // Double filet intérieur délicat
          ctx.strokeStyle = 'rgba(255,255,255,0.36)';
          ctx.lineWidth = (1.6) * LWK;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3;
            const px = x + Math.cos(a) * (r * 0.78);
            const py = yy + Math.sin(a) * (r * 0.78);
            i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
    }, 512);
  }

  /* ==================== HELPERS SCÈNE & PRIMITIVES PRÉCISES ==================== */
  function fxRoot() {
    const T3 = H.T3();
    return (T3 && T3.fx) || (T3 && T3.scene);
  }

  function makeGroup() {
    const g = new THREE.Group();
    const root = fxRoot();
    if (root) root.add(g);
    try { g._g = H.G(); } catch (e) { g._g = null; }
    VIVANTS.add(g); veille();
    const disposables = [];
    g._track = o => { if (o) disposables.push(o); return o; };
    g._clean = () => {
      VIVANTS.delete(g);
      if (g.parent) g.parent.remove(g);
      for (const o of disposables) {
        try {
          if (o.geometry && o.geometry.dispose) o.geometry.dispose();
          if (o.material) {
            if (Array.isArray(o.material)) o.material.forEach(m => m && m.dispose && m.dispose());
            else if (o.material.dispose) o.material.dispose();
          }
        } catch (e) {}
      }
      disposables.length = 0;
    };
    return g;
  }

  function normMat(color, opacity = 0.85, map = null, side = THREE.DoubleSide) {
    const opt = { color, transparent: true, opacity, depthWrite: false, side };
    if (map) opt.map = map;
    return new THREE.MeshBasicMaterial(opt);
  }

  function addMat(color, opacity = 0.55, map = null, side = THREE.DoubleSide) {
    const opt = {
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side
    };
    if (map) opt.map = map;
    return new THREE.MeshBasicMaterial(opt);
  }

  /* v296 effets : lampe = part gardée de la force des lampes d'impact ; halo / hTaille = force et taille du halo de couleur sur chaque cible ; eclat = taille de l'éclat ; anneau = force de l'anneau au sol */
  const DOUX = { lampe: 0.6, halo: 0.42, hTaille: 0.72, eclat: 0.8, anneau: 0.6 };
  function flashLight(pos, color, intensity = 2.0, dur = 320) {
    intensity *= DOUX.lampe;
    const T3 = H.T3();
    if (!T3 || !T3.fl) return;
    const fl = T3.fl;
    fl.color.set(color);
    fl.position.set(pos.x, Math.max(1.5, pos.y + 1.5), pos.z);
    fl.intensity = intensity;
    H.tw(dur, p => { fl.intensity = intensity * (1 - p); }, H.easeOut);
  }

  function sol(u) {
    const p = H.upos(u);
    return new THREE.Vector3(p.x, 0.06, p.z);
  }

  function zone(units) {
    if (!units || !units.length) return new THREE.Vector3(0, 0.06, 0);
    let x = 0, z = 0;
    units.forEach(u => { const p = H.upos(u); x += p.x; z += p.z; });
    return new THREE.Vector3(x / units.length, 0.06, z / units.length);
  }

  /* Faisceau de précision à shader défilant + hélice énergétique spiralée (zéro cœur blanc opaque !) */
  function makeBeam(grp, a, b, r, col, op = 0.85, accentCol = null) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = Math.max(0.05, dir.length());
    r *= 1.45;   // v252
    const holder = new THREE.Group();
    holder.position.copy(a);
    const c1 = new THREE.Color(col);
    const c2 = new THREE.Color(accentCol || col).lerp(new THREE.Color(0xffe9a8), accentCol ? 0.14 : 0.28);

    // Gaine colorée translucide à bandes énergétiques défilantes (bord fresnel net)
    const outerGeo = new THREE.CylinderGeometry(r * 0.68, r * 0.96, len, 14, 1, true);
    outerGeo.translate(0, len / 2, 0);
    const outerMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uC1: { value: c1.clone() },
        uC2: { value: c2.clone() },
        uA: { value: op * 0.74 },
        uT: { value: 0 }
      },
      vertexShader: `
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uC1, uC2; uniform float uA, uT;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main() {
          float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.55);
          float rib1 = pow(0.5 + 0.5 * sin(vUv.y * 24.0 - uT * 15.0 + vUv.x * 18.85), 2.0);
          float rib2 = pow(0.5 + 0.5 * sin(vUv.y * 14.0 - uT * 9.0 - vUv.x * 12.56), 2.0);
          float streak = 0.55 + 0.3 * rib1 + 0.15 * rib2;
          float ends = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
          vec3 c = mix(uC1, uC2, rib1 * 0.65 + fres * 0.25);
          float a = (0.62 + 0.38 * fres) * streak * ends * uA;
          if (a < 0.02) discard;
          gl_FragColor = vec4(c, a);
        }`
    });
    const outer = grp._track(new THREE.Mesh(outerGeo, outerMat));

    // Filament interne ultra fin et TEINTÉ (8% du rayon, jamais un tube blanc opaque !)
    const coreGeo = new THREE.CylinderGeometry(r * 0.24, r * 0.3, len, 8, 1, true);
    coreGeo.translate(0, len / 2, 0);
    const coreMat = normMat(c2.clone().lerp(new THREE.Color(0xfffbe6), 0.38), op * 0.92);
    const core = grp._track(new THREE.Mesh(coreGeo, coreMat));
    const sheathGeo = new THREE.CylinderGeometry(r * 1.5, r * 1.8, len, 12, 1, true);
    sheathGeo.translate(0, len / 2, 0);
    const sheathMat = addMat(c1, op * 0.26);
    const sheath = grp._track(new THREE.Mesh(sheathGeo, sheathMat));
    sheath.renderOrder = 1; outer.renderOrder = 2; core.renderOrder = 3;

    // Ruban hélice spiralé fin autour du faisceau
    const hPts = [];
    const hSteps = LOW() ? 14 : 22;
    const turns = Math.max(1.5, Math.min(4.0, len * 0.45));
    for (let i = 0; i <= hSteps; i++) {
      const f = i / hSteps;
      const ang = f * Math.PI * 2 * turns;
      const hr = r * (1.28 + 0.22 * Math.sin(f * Math.PI));
      hPts.push(new THREE.Vector3(Math.cos(ang) * hr, f * len, Math.sin(ang) * hr));
    }
    const helixGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hPts), hSteps, Math.max(0.012, r * 0.13), 5, false);
    const helixMat = normMat(c2, op * 0.85);
    const helix = grp._track(new THREE.Mesh(helixGeo, helixMat));

    holder.add(sheath, outer, core, helix);
    holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    grp.add(holder);
    return {
      holder, outer, core, helix, outerMat, coreMat,
      setOpacity(v, t = 0) {
        outerMat.uniforms.uA.value = v * 0.74;
        outerMat.uniforms.uT.value = t;
        coreMat.opacity = v * 0.92;
        sheathMat.opacity = v * 0.26;
        helixMat.opacity = v * 0.85;
        helix.rotation.y = t * 1.4;
      }
    };
  }

  /* Pilier vertical translucide à filets lumineux spiralés (centre cristallin pour voir le dragon !) */
  function makePillar(grp, pos, r, h, col, op = 0.72, accentCol = null) {
    const holder = new THREE.Group();
    holder.position.set(pos.x, 0.06, pos.z);
    const cAcc = accentCol || 0xffc857;

    const g1 = new THREE.CylinderGeometry(r * 0.86, r * 1.1, h, 20, 1, true);
    g1.translate(0, h / 2, 0);
    const m1 = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uC1: { value: new THREE.Color(col) },
        uC2: { value: new THREE.Color(cAcc) },
        uA: { value: op * 0.88 },
        uT: { value: 0 }
      },
      vertexShader: `
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uC1, uC2; uniform float uA, uT;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main() {
          // Bord fresnel très fin, centre limpide pour voir 100% du dragon !
          float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.35);
          float rays = pow(0.5 + 0.5 * sin(vUv.x * 37.7 - vUv.y * 10.0 + uT * 2.8), 3.6);
          float spiral = pow(0.5 + 0.5 * sin(vUv.x * 18.85 + vUv.y * 16.0 - uT * 3.5), 4.0);
          float band = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
          vec3 c = mix(uC1, uC2, clamp(rays * 0.55 + spiral * 0.45, 0.0, 1.0));
          float a = (0.14 + rim * 0.7 + rays * 0.42 + spiral * 0.3) * band * uA;
          if (a < 0.02) discard;
          gl_FragColor = vec4(c, a);
        }`
    });
    const outer = grp._track(new THREE.Mesh(g1, m1));

    // 2 fins anneaux bicolores ascendants qui tournent en sens inverse
    const ringGeo = new THREE.TorusGeometry(r * 1.04, 0.06, 6, 32);
    const ringMat = normMat(col, op * 0.88);
    const ringMat2 = normMat(cAcc, op * 0.88);
    const ring1 = grp._track(new THREE.Mesh(ringGeo, ringMat));
    ring1.rotation.x = Math.PI / 2;
    ring1.position.y = h * 0.15;
    const ring2 = grp._track(new THREE.Mesh(ringGeo, ringMat2));
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = h * 0.52;

    holder.add(outer, ring1, ring2);
    const gc = new THREE.CylinderGeometry(r * 0.26, r * 0.4, h, 10, 1, true);
    gc.translate(0, h / 2, 0);
    const mc = addMat(cAcc, op * 0.3, texFadeV());
    const coreP = grp._track(new THREE.Mesh(gc, mc));
    const pool = makePool(grp, new THREE.Vector3(0, 0, 0), r * 4.4, col, op * 0.7);
    pool.mesh.position.set(0, 0.04, 0);
    holder.add(coreP, pool.mesh);
    grp.add(holder);
    return {
      holder, m1, ringMat, ring1, ring2,
      update(p, opScale = 1) {
        const v = (1 - p) * op * opScale;
        mc.opacity = v * 0.3; pool.mat.opacity = v * 0.6;
        m1.uniforms.uA.value = v * 0.88;
        m1.uniforms.uT.value = p * 5.2;
        ringMat.opacity = v * 0.95;
        ringMat2.opacity = v * 0.95;
        ring1.position.y = h * (0.12 + p * 0.65);
        ring2.position.y = h * (0.42 + p * 0.5);
        ring1.rotation.z = p * 3.5;
        ring2.rotation.z = -p * 4.2;
        ring1.scale.setScalar(1 + p * 0.22);
        ring2.scale.setScalar(1 + p * 0.28);
      }
    };
  }

  /* Éclair 3D ultra tranchant à âme teintée électrique + 3 ramifications fines (zéro tube blanc !) */
  function makeLightning(grp, a, b, col, segs = 11, jitter = 0.6, width = 0.048, fork = true) {
    const holder = new THREE.Group();
    const pts = [];
    const dir = new THREE.Vector3().subVectors(b, a);
    const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
    if (side.lengthSq() < 0.01) side.set(1, 0, 0);
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const p = new THREE.Vector3().lerpVectors(a, b, f);
      if (i > 0 && i < segs) {
        const amp = Math.sin(f * Math.PI) * jitter;
        p.addScaledVector(side, rs() * 2 * amp);
        p.addScaledVector(up, rs() * 1.2 * amp);
      }
      pts.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    // Âme fine teintée (jamais blanc pur 0xffffff) + gaine plasma saturée
    const coreTint = new THREE.Color(col).lerp(new THREE.Color(0xfff6d8), 0.66);
    const mCore = normMat(coreTint, 0.96);
    const mHalo = normMat(col, 0.62);
    const mGlow = addMat(col, 0.3);
    const tube = (w, m, ro, rad = 5) => { const o = grp._track(new THREE.Mesh(new THREE.TubeGeometry(curve, segs * 2, w, rad, false), m)); o.renderOrder = ro; return o; };
    holder.add(tube(width * 5.2, mGlow, 1, 6), tube(width * 2.3, mHalo, 2, 6), tube(width * 1.0, mCore, 3));
    // 3 branches secondaires fines et acérées
    if (fork && pts.length > 5) {
      for (const frac of [0.28, 0.52, 0.74]) {
        const idx = Math.min(pts.length - 2, Math.max(1, Math.floor(segs * frac)));
        const o = pts[idx];
        const end = o.clone().add(new THREE.Vector3(rs() * 2.1, -R(0.7, 1.7), rs() * 2.1));
        const mid = o.clone().lerp(end, 0.5).add(new THREE.Vector3(rs() * 0.45, rs() * 0.35, rs() * 0.45));
        const fc = new THREE.CatmullRomCurve3([o, mid, end]);
        const bh = grp._track(new THREE.Mesh(new THREE.TubeGeometry(fc, 6, width * 1.5, 5, false), mHalo)); bh.renderOrder = 2;
        const bc = grp._track(new THREE.Mesh(new THREE.TubeGeometry(fc, 6, width * 0.62, 4, false), mCore)); bc.renderOrder = 3;
        holder.add(bh, bc);
      }
    }
    grp.add(holder);
    return {
      holder, mCore, mHalo,
      setOpacity(v) { mCore.opacity = v * 0.96; mHalo.opacity = v * 0.62; mGlow.opacity = v * 0.3; }
    };
  }

  /* Mandala / Cadran au sol haute netteté (NormalBlending pour zéro surexposition) */
  function makeGroundDisc(grp, pos, r, col, tex, op = 0.88) {
    const geo = new THREE.PlaneGeometry(r * 2, r * 2);
    const mat = normMat(col, op, tex);
    const mesh = grp._track(new THREE.Mesh(geo, mat));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, 0.09, pos.z);
    grp.add(mesh);
    return { mesh, mat };
  }

  /* Anneau 3D ciselé à shader chatoyant bicolore (compatible .mat.opacity) */
  function makeRing(grp, pos, r, tube, col, op = 0.9, horizontal = true) {
    const geo = new THREE.TorusGeometry(r, horizontal ? Math.min(tube * 1.9, Math.max(tube * 0.9, r * 0.2)) : Math.min(tube * 1.25, r * 0.14), 8, 36);   // v252 : plus épais à plat ; debout (anneau d'impact qui grandit, parfois tout près de la caméra) presque comme avant
    const c1 = new THREE.Color(col);
    const c2 = c1.clone().lerp(new THREE.Color(0xffe599), 0.38);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uC1: { value: c1 },
        uC2: { value: c2 },
        uA: { value: op }
      },
      vertexShader: `
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uC1, uC2; uniform float uA;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main() {
          float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.2);
          float shimmer = 0.55 + 0.45 * sin(vUv.x * 37.7);
          vec3 col = mix(uC1, uC2, shimmer * 0.45 + rim * 0.35);
          float a = (0.76 + 0.24 * shimmer) * uA;
          if (a < 0.02) discard;
          gl_FragColor = vec4(col, a);
        }`
    });
    Object.defineProperty(mat, 'opacity', {
      get() { return mat.uniforms.uA.value; },
      set(v) { mat.uniforms.uA.value = v; }
    });
    const mesh = grp._track(new THREE.Mesh(geo, mat));
    mesh.position.copy(pos);
    if (horizontal) mesh.rotation.x = Math.PI / 2;
    grp.add(mesh);
    return { mesh, mat };
  }

  /* Cristal 3D facetté à shader gemme fresnel + arêtes dorées/teintées (zéro wireframe blanc brutal) */
  function makeCrystal(grp, pos, sx, sy, col, op = 0.85) {
    const geo = new THREE.OctahedronGeometry(1, 0);
    const cBase = new THREE.Color(col);
    const cRim = cBase.clone().lerp(new THREE.Color(0xffe9a8), 0.48);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uC1: { value: cBase },
        uC2: { value: cRim },
        uA: { value: op * 0.78 }
      },
      vertexShader: `
        varying vec3 vN; varying vec3 vV; varying float vY;
        void main() {
          vY = position.y;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uC1, uC2; uniform float uA;
        varying vec3 vN; varying vec3 vV; varying float vY;
        void main() {
          float ndv = abs(dot(normalize(vN), normalize(vV)));
          float fres = pow(1.0 - ndv, 1.8);
          float facet = smoothstep(0.15, 0.9, vY * 0.5 + 0.5);
          vec3 col = mix(uC1 * 0.85, uC2, fres * 0.65 + facet * 0.2);
          float a = (0.32 + 0.68 * fres) * uA;
          if (a < 0.02) discard;
          gl_FragColor = vec4(col, a);
        }`
    });
    const mesh = grp._track(new THREE.Mesh(geo, mat));
    mesh.scale.set(sx, sy, sx);
    mesh.position.copy(pos);

    const edgesGeo = new THREE.EdgesGeometry(geo);
    const edgesMat = new THREE.LineBasicMaterial({ color: cRim, transparent: true, opacity: op * 0.9 });
    const wire = grp._track(new THREE.LineSegments(edgesGeo, edgesMat));
    mesh.add(wire);

    grp.add(mesh);
    return {
      mesh, mat, edgesMat,
      setOpacity(v) { mat.uniforms.uA.value = v * 0.78; edgesMat.opacity = v * 0.9; }
    };
  }

  /* Sphère coronale solaire translucide à shader plasma + anneau filigrane (remplace toute boule opaque) */
  function makeSolarOrb(grp, pos, r, col1, col2, op = 0.9) {
    const holder = new THREE.Group();
    holder.position.copy(pos);
    const geo = new THREE.SphereGeometry(r, 24, 16);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uC1: { value: new THREE.Color(col1) },
        uC2: { value: new THREE.Color(col2) },
        uA: { value: op },
        uT: { value: 0 }
      },
      vertexShader: `
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uC1, uC2; uniform float uA, uT;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main() {
          float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.75);
          float swirl = 0.5 + 0.5 * sin(vUv.x * 18.85 + vUv.y * 12.0 - uT * 4.0) * cos(vUv.y * 14.0 + uT * 2.5);
          vec3 col = mix(uC1, uC2, clamp(fres * 0.72 + swirl * 0.35, 0.0, 1.0));
          float a = (0.34 + 0.66 * fres) * (0.78 + 0.22 * swirl) * uA;
          if (a < 0.02) discard;
          gl_FragColor = vec4(col, a);
        }`
    });
    const mesh = grp._track(new THREE.Mesh(geo, mat));
    const innerRing = makeRing(grp, new THREE.Vector3(), r * 1.28, 0.032, col2, op * 0.9, false);
    innerRing.mesh.rotation.x = Math.PI / 3;
    const lueur = makeGlow(grp, new THREE.Vector3(), r * 3.4, col2, op * 0.6);
    holder.add(mesh, innerRing.mesh, lueur.sp);
    grp.add(holder);
    return {
      holder, mesh, mat, innerRing,
      setOpacity(v, t = 0) {
        lueur.mat.opacity = v * 0.6;
        mat.uniforms.uA.value = v;
        mat.uniforms.uT.value = t;
        innerRing.mat.opacity = v * 0.9;
        innerRing.mesh.rotation.y = t * 2.2;
        innerRing.mesh.rotation.z = -t * 1.4;
      }
    };
  }

  /* Sprite étoile diamant ciselée (taille maîtrisée, teintée par la couleur du dragon) */
  function makeStarSprite(grp, pos, size, col, op = 0.9) {
    const mat = new THREE.SpriteMaterial({
      map: texStarBold(),
      color: col,
      transparent: true,
      opacity: op,
      depthWrite: false
    });
    const sp = grp._track(new THREE.Sprite(mat));
    sp.position.copy(pos);
    sp.scale.set(size, size, 1);
    grp.add(sp);
    return { sp, mat };
  }

  /* Dôme protecteur hexagonal à effet fresnel pur (centre limpide, grille dorée sans voile blanc) */
  function makeDome(grp, pos, r, col, op = 0.85) {
    const geo = new THREE.SphereGeometry(r, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const cBase = new THREE.Color(col);
    const cEdge = cBase.clone().lerp(new THREE.Color(0xffd166), 0.42);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uC: { value: cBase },
        uC2: { value: cEdge },
        uTex: { value: texHexShield() },
        uA: { value: op * 0.86 }
      },
      vertexShader: `
        varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vH;
        void main() {
          vUv = uv * 2.6;
          vH = position.y;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uC, uC2; uniform sampler2D uTex; uniform float uA;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vH;
        void main() {
          float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
          float hex = texture2D(uTex, fract(vUv)).a;
          float a = (0.1 + rim * 0.6 + hex * (0.42 + rim * 0.5)) * uA;
          if (a < 0.02) discard;
          vec3 c = mix(uC, uC2, hex * 0.55 + rim * 0.35);
          gl_FragColor = vec4(c, a);
        }`
    });
    const mesh = grp._track(new THREE.Mesh(geo, mat));
    mesh.position.set(pos.x, 0.05, pos.z);
    grp.add(mesh);
    return {
      mesh, mat,
      setOpacity(v) { mat.uniforms.uA.value = v * 0.86; }
    };
  }

  /* Particules fines scintillantes (éclats de gemmes et poussière d'étoiles) */
  function spawnSparkles(grp, center, count, col, opts = {}) {
    const list = [];
    const tex = opts.star ? texStarBold() : texSpark();
    const spread = opts.spread || 1.8;
    const up = opts.up !== undefined ? opts.up : 2.8;
    const grav = opts.grav !== undefined ? opts.grav : 2.6;
    const sz = (opts.size || 0.34) * 1.45;
    for (let i = 0; i < count; i++) {
      const c = Array.isArray(col) ? col[i % col.length] : col;
      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: c,
        transparent: true,
        opacity: 0.9,
        depthWrite: false
      });
      const sp = grp._track(new THREE.Sprite(mat));
      const ang = R(0, Math.PI * 2);
      const rad = R(0.15, spread * 0.45);
      sp.position.set(center.x + Math.cos(ang) * rad, center.y + R(-0.1, 0.6), center.z + Math.sin(ang) * rad);
      const s0 = sz * R(0.65, 1.25);
      sp.scale.set(s0, s0, 1);
      grp.add(sp);
      list.push({
        sp, mat, s0,
        vx: Math.cos(ang) * R(0.5, spread * 1.3),
        vy: R(up * 0.4, up * 1.15),
        vz: Math.sin(ang) * R(0.5, spread * 1.3),
        grav,
        sway: R(0, 6.28),
        swayAmp: opts.sway || 0
      });
    }
    return {
      step(dt, p) {
        const fade = p < 0.14 ? p / 0.14 : Math.max(0, 1 - (p - 0.14) / 0.86);
        for (const it of list) {
          it.vy -= it.grav * dt;
          it.sp.position.x += (it.vx + Math.sin(p * 10 + it.sway) * it.swayAmp) * dt;
          it.sp.position.y = Math.max(0.08, it.sp.position.y + it.vy * dt);
          it.sp.position.z += it.vz * dt;
          const twk = 0.72 + 0.28 * Math.sin(p * 24 + it.sway);
          it.mat.opacity = fade * twk * 0.9;
          const sc = it.s0 * (0.42 + 0.58 * fade) * (0.85 + 0.15 * twk);
          it.sp.scale.set(sc, sc, 1);
        }
      }
    };
  }

  /* ==================== v252 : MATIÈRE, CONTRASTE ET AMBIANCE (levier commun à toutes les attaques) ====================
     Constat de l'audit du 19/12 : traits fins blancs ou or pâle, invisibles sur le marbre blanc des Cieux.
     1. ambiance() : le DÉCOR s'assombrit le temps de l'attaque (dosé selon la clarté du décor, presque rien de nuit),
        par la fonction nuit() du moteur d'ombre (décor seul : ni les dragons, ni les effets, ni l'interface ; remise
        garantie par son garde-fou). Sans OmbreMoteur : pas d'assombrissement, le reste marche.
     2. eclats() : chaque unité VRAIMENT touchée reçoit un éclat « contre-jour » (contour sombre, corps de couleur
        franche, petit cœur clair), de la forme et des couleurs du dragon ; chaque allié soigné ou renforcé une lueur.
     3. suite() : effets de fin détachés (ils vivent après le retour de l'attaque, sans l'allonger) qui se rangent
        seuls : fin du fondu, minuterie de secours, changement de combat (balaie). */
  const PAL = {
    _:        { f: 'soleil',  body: '#ffb703', edge: '#9a4a00', core: '#fff6d0' },
    fulgur:   { f: 'eclair',  body: '#19b6ff', edge: '#0a3c96', core: '#fff3b0' },
    orfeo:    { f: 'hex',     body: '#f2b01e', edge: '#8a4a00', core: '#fff1b8' },
    celeste:  { f: 'etoile',  body: '#ff70a6', edge: '#6b21a8', core: '#fff0f6' },
    lueur:    { f: 'luciole', body: '#a6e22e', edge: '#0f6b3c', core: '#f6ffd0' },
    prisme:   { f: 'etoile',  body: '#22c8ff', edge: '#6a1fb0', core: '#ffffff' },
    aurore:   { f: 'soleil',  body: '#ff7a3d', edge: '#b01e5a', core: '#fff0c0' },
    astrae:   { f: 'etoile',  body: '#ffb703', edge: '#0b5ea8', core: '#fffbe0' },
    clairon:  { f: 'onde',    body: '#f59e0b', edge: '#1d4ed8', core: '#fff3c4' },
    gnomon:   { f: 'cadran',  body: '#e0a81c', edge: '#0b6fa8', core: '#fff3c4' },
    solarion: { f: 'croix',   body: '#ffb703', edge: '#a04a00', core: '#ffffff' },
    aurea:    { f: 'soleil',  body: '#ff8fb8', edge: '#c2410c', core: '#fff3c4' }
  };
  const palDe = id => PAL[id] || PAL._;

  function texGlow() {
    return getTex('glow_v252', (ctx, S) => {
      const c = S / 2, g = ctx.createRadialGradient(c, c, 0, c, c, c);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.22, 'rgba(255,255,255,0.66)');
      g.addColorStop(0.58, 'rgba(255,255,255,0.17)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    }, 128);
  }

  /* Étoile pleine à 4 grandes et 4 petites branches + halo (remplace l'étoile « aiguilles » invisible) */
  function texStarBold() {
    return getTex('star_bold_v252', (ctx, S) => {
      const c = S / 2;
      const g = ctx.createRadialGradient(c, c, 0, c, c, c * 0.82);
      g.addColorStop(0, 'rgba(255,255,255,0.9)');
      g.addColorStop(0.3, 'rgba(255,255,255,0.34)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
      ctx.translate(c, c); ctx.fillStyle = '#fff';
      const star = (R1, R2, rot) => {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) { const a = rot + i * Math.PI / 4, r = i % 2 ? R2 : R1; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.closePath(); ctx.fill();
      };
      star(c * 0.96, c * 0.15, 0);
      star(c * 0.5, c * 0.13, Math.PI / 4);
    }, 128);
  }

  /* Dégradé vertical (bas plein, haut fondu) pour les cœurs de colonnes */
  function texFadeV() {
    return getTex('fadev_v252', (ctx, S) => {
      const g = ctx.createLinearGradient(0, 0, 0, S);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
      g.addColorStop(0.92, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0.6)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    }, 64);
  }

  /* Éclat d'impact aux couleurs cuites dans l'image : contour sombre, corps franc, cœur clair. Une forme par dragon. */
  function texEclat(pal) {
    return getTex('eclat_' + pal.f + pal.body + pal.edge, (ctx, S) => {
      const c = S / 2;
      ctx.translate(c, c); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const pts = (n, R1, R2, rot, jit) => {
        const o = [];
        for (let i = 0; i < n * 2; i++) {
          const a = rot + i * Math.PI / n;
          const r = (i % 2 ? R2 : R1 * (1 + (jit || 0) * Math.sin(i * 2.7 + 1))) * c;
          o.push([Math.cos(a) * r, Math.sin(a) * r]);
        }
        return o;
      };
      const forme = (P, fill, lw) => {
        ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
        ctx.lineWidth = S * (lw || 0.05); ctx.strokeStyle = pal.edge; ctx.stroke();
        ctx.fillStyle = fill || pal.body; ctx.fill();
      };
      const rond = (r, fill, lw) => {
        ctx.beginPath(); ctx.arc(0, 0, r * c, 0, Math.PI * 2);
        if (lw) { ctx.lineWidth = S * lw; ctx.strokeStyle = pal.edge; ctx.stroke(); }
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      };
      const f = pal.f;
      if (f === 'eclair') { forme(pts(7, 0.8, 0.26, -1.2, 0.2)); forme(pts(5, 0.5, 0.2, 0.4, 0.15), pal.core, 0.02); }
      else if (f === 'hex') {
        forme(pts(3, 0.86, 0.86, 0)); forme(pts(3, 0.58, 0.58, 0), pal.core, 0.035);
        for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * c * 0.58, Math.sin(a) * c * 0.58); ctx.lineTo(Math.cos(a) * c * 0.86, Math.sin(a) * c * 0.86); ctx.lineWidth = S * 0.03; ctx.strokeStyle = pal.edge; ctx.stroke(); }
      }
      else if (f === 'etoile') { forme(pts(4, 0.55, 0.2, Math.PI / 4)); forme(pts(4, 0.9, 0.17, 0)); }
      else if (f === 'gemme') {
        forme([[0, -0.9 * c], [0.56 * c, 0], [0, 0.9 * c], [-0.56 * c, 0]]);
        forme([[0, -0.9 * c], [0.2 * c, 0], [0, 0.9 * c], [-0.2 * c, 0]], pal.core, 0.02);
        [['#ff2a6d', -1, -1], ['#ffd60a', 1, -1], ['#4361ee', -1, 1], ['#ff8c00', 1, 1]].forEach(q => forme([[q[1] * 0.62 * c, q[2] * 0.3 * c], [q[1] * 0.86 * c, q[2] * 0.52 * c], [q[1] * 0.56 * c, q[2] * 0.62 * c]], q[0], 0.025));
      }
      else if (f === 'luciole') {
        rond(0.42, pal.body, 0.05);
        for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.3; ctx.save(); ctx.translate(Math.cos(a) * c * 0.7, Math.sin(a) * c * 0.7); rond(0.13, i % 2 ? pal.core : pal.body, 0.035); ctx.restore(); }
      }
      else if (f === 'onde') {
        [0.84, 0.6].forEach((r, i) => { ctx.beginPath(); ctx.arc(0, 0, r * c, 0, Math.PI * 2); ctx.lineWidth = S * 0.11; ctx.strokeStyle = pal.edge; ctx.stroke(); ctx.lineWidth = S * 0.065; ctx.strokeStyle = i ? pal.body : '#3b82f6'; ctx.stroke(); });
        rond(0.3, pal.body, 0.04);
      }
      else if (f === 'cadran') {
        rond(0.84, pal.body, 0.06); rond(0.66, pal.core, 0.03);
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; ctx.beginPath(); ctx.moveTo(Math.cos(a) * c * 0.56, Math.sin(a) * c * 0.56); ctx.lineTo(Math.cos(a) * c * 0.74, Math.sin(a) * c * 0.74); ctx.lineWidth = S * (i % 3 ? 0.028 : 0.05); ctx.strokeStyle = pal.edge; ctx.stroke(); }
        forme([[0, -0.52 * c], [0.08 * c, 0], [0, 0.12 * c], [-0.08 * c, 0]], pal.edge, 0.02);
        forme([[0.4 * c, 0.09 * c], [0, 0.09 * c], [0, -0.07 * c]], '#22b8ff', 0.025);
      }
      else if (f === 'croix') { forme(pts(4, 0.92, 0.13, 0)); forme(pts(4, 0.4, 0.16, Math.PI / 4)); }
      else { forme(pts(12, 0.92, 0.52, 0)); }
      // petit cœur clair
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, c * 0.27);
      g.addColorStop(0, pal.core); g.addColorStop(0.5, pal.core); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 0.95; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, c * 0.27, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    }, 256);
  }

  /* Soleil levant (disque dégradé + rayons, contour cuit) */
  function texSoleil() {
    return getTex('soleil_v252', (ctx, S) => {
      const c = S / 2; ctx.translate(c, c); ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < 32; i++) { const a = i * Math.PI / 16, r = (i % 2 ? 0.6 : (i % 4 ? 0.82 : 0.97)) * c; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath();
      ctx.lineWidth = S * 0.022; ctx.strokeStyle = '#b0304a'; ctx.stroke();
      const gr = ctx.createRadialGradient(0, 0, c * 0.5, 0, 0, c * 0.97);
      gr.addColorStop(0, '#ffb21e'); gr.addColorStop(1, '#ff5f6d');
      ctx.fillStyle = gr; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, c * 0.56, 0, Math.PI * 2);
      ctx.lineWidth = S * 0.025; ctx.strokeStyle = '#c2410c'; ctx.stroke();
      const gd = ctx.createRadialGradient(0, -c * 0.1, 0, 0, 0, c * 0.56);
      gd.addColorStop(0, '#fffbe0'); gd.addColorStop(0.35, '#ffe066'); gd.addColorStop(0.8, '#ffb21e'); gd.addColorStop(1, '#ff8a3d');
      ctx.fillStyle = gd; ctx.fill();
    }, 512);
  }

  /* Plume d'or (Auréa) : rachis, barbes, contour cuit */
  function texPlume() {
    return getTex('plume_v252', (ctx, S) => {
      ctx.translate(S / 2, S / 2); ctx.lineJoin = 'round';
      const L = S * 0.46, W = S * 0.17;
      ctx.beginPath(); ctx.moveTo(0, -L);
      ctx.bezierCurveTo(W * 1.5, -L * 0.5, W * 1.3, L * 0.35, 0, L * 0.7);
      ctx.bezierCurveTo(-W * 1.1, L * 0.3, -W * 1.4, -L * 0.45, 0, -L);
      ctx.closePath();
      ctx.lineWidth = S * 0.04; ctx.strokeStyle = '#b4530a'; ctx.stroke();
      const g = ctx.createLinearGradient(0, -L, 0, L * 0.7);
      g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ffc233'); g.addColorStop(1, '#ff8fb8');
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = '#b4530a'; ctx.lineWidth = S * 0.022;
      ctx.beginPath(); ctx.moveTo(0, -L * 0.9); ctx.lineTo(0, L * 0.98); ctx.stroke();
      ctx.lineWidth = S * 0.012; ctx.strokeStyle = 'rgba(180,83,10,0.7)';
      for (let i = 0; i < 6; i++) { const y = -L * 0.6 + i * L * 0.2; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W * 0.8, y - L * 0.14); ctx.moveTo(0, y); ctx.lineTo(-W * 0.75, y - L * 0.14); ctx.stroke(); }
    }, 128);
  }

  /* Double chevron « ça accélère » (gain de jauge) */
  function texChevron() {
    return getTex('chevron_v252', (ctx, S) => {
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const trace = y => { ctx.beginPath(); ctx.moveTo(S * 0.18, y + S * 0.2); ctx.lineTo(S * 0.5, y); ctx.lineTo(S * 0.82, y + S * 0.2); };
      [S * 0.2, S * 0.5].forEach(y => { trace(y); ctx.lineWidth = S * 0.2; ctx.strokeStyle = '#9a4a00'; ctx.stroke(); trace(y); ctx.lineWidth = S * 0.11; ctx.strokeStyle = '#ffd23e'; ctx.stroke(); });
    }, 128);
  }

  function makeGlow(grp, pos, size, col, op = 0.8) {
    const mat = new THREE.SpriteMaterial({ map: texGlow(), color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending });
    const sp = grp._track(new THREE.Sprite(mat));
    sp.position.copy(pos); sp.scale.set(size, size, 1);
    grp.add(sp);
    return { sp, mat };
  }

  /* Flaque de lueur à plat sur le sol */
  function makePool(grp, pos, size, col, op = 0.7) {
    const mat = addMat(col, op, texGlow());
    const mesh = grp._track(new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, 0.1, pos.z);
    grp.add(mesh);
    return { mesh, mat };
  }

  /* Image à couleurs cuites (éclat, soleil, plume, chevron) : mélange normal, se voit sur sol blanc comme de nuit */
  function makeImg(grp, tex, pos, size, op = 1, devant = false) {
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: op, depthWrite: false, depthTest: !devant });
    const sp = grp._track(new THREE.Sprite(mat));
    sp.position.copy(pos); sp.scale.set(size, size, 1);
    if (devant) sp.renderOrder = 6;
    grp.add(sp);
    return { sp, mat };
  }

  /* Anneau plat au sol, bord sombre + corps franc */
  function makeFlatRing(grp, pos, r, colBody, colEdge, op = 0.9) {
    const holder = new THREE.Group();
    holder.position.set(pos.x, 0.11, pos.z);
    holder.rotation.x = -Math.PI / 2;
    const m1 = normMat(colEdge, op), m2 = normMat(colBody, op);
    const a = grp._track(new THREE.Mesh(new THREE.RingGeometry(r * 0.7, r * 1.04, 40), m1));
    const b = grp._track(new THREE.Mesh(new THREE.RingGeometry(r * 0.78, r * 0.97, 40), m2));
    b.position.z = 0.01;
    holder.add(a, b); grp.add(holder);
    return { mesh: holder, set opacity(v) { m1.opacity = v * 0.8; m2.opacity = v; } };
  }

  /* Bouquet de feu d'artifice : la fusée monte (premier quart), puis les étoiles s'ouvrent, ralentissent et retombent */
  function feuArtifice(g, pos, cols, retard = 0) {
    const n = n2(9, 14), L = [];
    const fusee = makeGlow(g, new THREE.Vector3(pos.x, 0.2, pos.z), 0.9, cols[0], 0);
    const coeur = makeGlow(g, pos, 0.1, cols[0], 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + R(-0.15, 0.15), el = R(-0.5, 0.5), v = R(2.6, 3.6);
      L.push({ s: makeStarSprite(g, pos, 0.01, cols[i % cols.length], 0), vx: Math.cos(a) * Math.cos(el) * v, vy: Math.sin(a) * Math.cos(el) * v, vz: Math.sin(el) * v * 0.6 });
    }
    return p => {
      const q = (p - retard) / (1 - retard);
      if (q <= 0) return;
      if (q < 0.25) { const f = q / 0.25; fusee.sp.position.y = 0.2 + (pos.y - 0.2) * (1 - (1 - f) * (1 - f)); fusee.mat.opacity = 0.95; return; }
      fusee.mat.opacity = 0;
      const t = (q - 0.25) / 0.75, e = 1 - Math.pow(1 - t, 2.2);
      coeur.sp.scale.setScalar(0.5 + e * 1.9); coeur.mat.opacity = 0.8 * Math.max(0, 1 - t * 2.4);
      L.forEach(o => {
        o.s.sp.position.set(pos.x + o.vx * e * 0.62, pos.y + o.vy * e * 0.62 - t * t * 0.9, pos.z + o.vz * e * 0.62);
        const k = 0.6 * (1 - t * 0.4); o.s.sp.scale.set(k, k, 1);
        o.s.mat.opacity = t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.4);
      });
    };
  }

  const VIVANTS = new Set();
  function balaie() {
    let G0 = null; try { G0 = H.G(); } catch (e) {}
    for (const g of Array.from(VIVANTS)) if (g._g !== G0 || !g.parent) g._clean();
  }
  /* Veille : tant qu'un effet vit, on repasse toutes les 2 s. Un combat coupé au milieu d'une attaque (le « finally » de l'attaque
     ne tourne alors jamais) est ainsi rangé tout seul, sans attendre la prochaine attaque de lumière. */
  let VEILLE = 0;
  function veille() {
    if (VEILLE) return;
    VEILLE = setTimeout(() => { VEILLE = 0; try { balaie(); } catch (e) {} if (VIVANTS.size) veille(); }, 2000);
  }

  /* Effet de fin détaché : build(g) monte l'effet et renvoie step(p, dt) ; vit ms (temps du jeu), puis se range. */
  function suite(ms, build) {
    let g = null, step = null, fini = false, to = 0, last = 0;
    const fin = () => { if (fini) return; fini = true; clearTimeout(to); if (g) g._clean(); };
    try { g = makeGroup(); step = build(g); } catch (e) { console.error('LumiereMoteur suite', e); fin(); return; }
    to = setTimeout(fin, ms * 3 + 2500);
    try {
      const pr = H.tw(ms, p => {
        if (fini) return;
        try { if (step) step(p, Math.max(0, p - last) * ms / 1000); } catch (e) { console.error('LumiereMoteur suite', e); fin(); }
        last = p;
      }, H.lin);
      if (pr && pr.then) pr.then(fin, fin); else fin();
    } catch (e) { fin(); }
  }

  const tailleU = x => Math.max(0.8, Math.min(2.2, ((x && x.m && x.m.size) || 0.95) / 0.95));

  /* Éclat d'impact sur une unité touchée (devant tout : il ne dure que 0,45 s) */
  function impact(pos, size, pal, retard = 0) {
    suite(450, g => {
      const P = pos.clone(), rot = R(0, 6.28);
      const glow = makeGlow(g, P, size * 1.8, pal.body, 0);
      glow.mat.depthTest = false; glow.sp.renderOrder = 5;
      const ecl = makeImg(g, texEclat(pal), P, size * 0.5, 0, true);
      const ring = makeFlatRing(g, P, size * 0.42, pal.body, pal.edge, 0);
      return p => {
        const q = (p - retard) / (1 - retard);
        if (q <= 0) return;
        const e = 1 - Math.pow(1 - q, 3);
        const s = size * (0.5 + e * 0.95) * DOUX.eclat;
        ecl.sp.scale.set(s, s, 1);
        ecl.mat.rotation = rot + q * 0.6;
        ecl.mat.opacity = q < 0.45 ? 1 : Math.max(0, 1 - (q - 0.45) / 0.55);
        const sg = size * (1.6 + e * 1.5) * DOUX.hTaille;
        glow.sp.scale.set(sg, sg, 1); glow.mat.opacity = DOUX.halo * (1 - q);
        ring.mesh.scale.setScalar(1 + e * 3.4); ring.opacity = DOUX.anneau * (1 - q);
      };
    });
  }

  /* Lueur de bienfait sur un allié soigné ou renforcé : flaque de lumière, anneau qui monte, étoiles qui s'élèvent */
  function bienfait(x, pal, retard = 0) {
    suite(620, g => {
      const S = sol(x), k = tailleU(x);
      const pool = makePool(g, S, 3.6 * k, pal.body, 0);
      const ring = makeFlatRing(g, S, 1.05 * k, pal.body, pal.edge, 0);
      const st = [0, 1, 2, 3].map(i => {
        const a = i * 1.57 + 0.5;
        const s = makeStarSprite(g, new THREE.Vector3(S.x + Math.cos(a) * 0.8 * k, 0.4, S.z + Math.sin(a) * 0.6 * k), 0.62, i % 2 ? pal.core : pal.body, 0);
        return { s, v: R(2.2, 3.2) };
      });
      return p => {
        const q = (p - retard) / (1 - retard);
        if (q <= 0) return;
        const f = q < 0.2 ? q / 0.2 : Math.max(0, 1 - (q - 0.2) / 0.8);
        pool.mat.opacity = 0.75 * f;
        ring.mesh.position.y = 0.11 + q * 1.9 * k; ring.opacity = 0.9 * f;
        st.forEach(o => { o.s.sp.position.y = 0.4 + q * o.v * k; o.s.mat.opacity = f; });
      };
    });
  }

  const etat = () => H.G().units.map(x => x.hp + (x.sh || 0) * 0.001 + (x.eff ? x.eff.length : 0) * 1e-6);

  /* Au coup : éclat sur chaque adversaire dont l'état a changé, lueur sur chaque allié dont l'état a changé */
  function eclats(id, k, u, e0) {
    const g = H.G(); if (!g || !g.units || !e0) return;
    const e1 = etat(), foes = [], amis = [];
    g.units.forEach((x, i) => { if (!x || !x.m || x.m.outer === undefined || e0[i] === e1[i]) return; (x.team !== u.team ? foes : amis).push(x); });
    const pal = palDe(id), big = k === 'ult' ? 1.2 : k === 'basic' ? 0.85 : 1, nf = foes.length;
    foes.slice(0, 6).forEach((x, i) => impact(H.wp(x, 1.25), (nf > 1 ? 1.7 : 2.1) * big * tailleU(x), pal, Math.min(0.3, i * 0.05)));
    amis.filter(x => x !== u || !nf).slice(0, 6).forEach((x, i) => bienfait(x, pal, Math.min(0.3, i * 0.05)));
  }

  /* Clarté du décor : 0 (nuit) .. 1 (Cieux), d'après le fond ou le brouillard (valeur d'origine si une ambiance tourne déjà) */
  function clarte() {
    try {
      const sc = H.T3().scene;
      let c = (sc.background && sc.background.isColor) ? sc.background : (sc.fog && sc.fog.color) || null;
      if (!c) return 0.6;
      const A = window.OmbreMoteur && OmbreMoteur._amb, sl = A && A.b && A.b.slots ? A.b.slots.find(x => x.c === c) : null;
      if (sl && sl.b) c = sl.b;
      return 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
    } catch (e) { return 0.6; }
  }
  const NUIT = { basic: [0.36, 0], special: [0.54, 0.12], special2: [0.54, 0.12], ult: [0.58, 0.2] };   // [décor clair, décor sombre]
  let NUIT_K = 1;
  /* Le décor s'assombrit (lui seul). Renvoie fin(ms) : à appeler dans finally. o.ms (≤ 2400), o.monte, o.k (part de la force) */
  function ambiance(id, k, o = {}) {
    try {
      const O = window.OmbreMoteur;
      if (!O || !O.nuit || !NUIT_K) return () => {};
      const d = NUIT[k] || NUIT.basic, L = clarte();
      const m = Math.max(0, Math.min(1, (L - 0.16) / 0.3));
      const f = (d[1] + (d[0] - d[1]) * m * m * (3 - 2 * m)) * NUIT_K * (o.k || 1);
      if (f < 0.04) return () => {};
      return O.nuit({ force: f, ms: Math.min(2400, o.ms || 2400), monte: o.monte || (k === 'basic' ? 110 : 200), retour: o.retour || 320,
        teinte: (REG[id] && REG[id].teinte) || '#16204e', tk: 0.32 }) || (() => {});
    } catch (e) { return () => {}; }
  }

  /* Le plan suit ces unités jusqu'au coup (cadrage v252 d'index.html ; sans effet sur une version plus ancienne) */
  function cadre(units) {
    try { const Rc = H.RECUL; if (Rc && Rc.on && !Rc.hit && units && units.length) Rc.B = units.filter(x => x && x.m && !x.dead); } catch (e) {}
  }

  /* Toute attaque du moteur passe par ici */
  async function joue(id, k, u, t, ap) {
    try { balaie(); } catch (e) {}
    const fin = ambiance(id, k);
    let vu = false;
    const ap2 = function () {
      if (vu) return ap.apply(this, arguments);
      vu = true;
      let e0 = null; try { e0 = etat(); } catch (e) {}
      const r = ap.apply(this, arguments);
      try { eclats(id, k, u, e0); } catch (e) { console.error('LumiereMoteur eclats', e); }
      return r;
    };
    try { return await REG[id][k](u, t, ap2); }
    finally {
      try {
        // ultime : le décor reste sombre pendant la fin de la cinématique (éclats détachés, signature de fin), puis revient seul
        if (k === 'ult') ambiance(id, k, { ms: H.SIG && H.SIG[id] && H.SIG[id].fin ? 1900 : 1100, monte: 30, retour: 450, k: 0.85 });
        fin(k === 'ult' ? 300 : 420);
      } catch (e) {}
    }
  }

  /* ==================== 1. FULGUR (Dragon de foudre — Cyan électrique & Or vif) ==================== */
  REG.fulgur = {
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        await H.pose(u, { b: -0.25 }, 130);
        H.jaw(u, 1);
        const a = H.mouthP(u), b = H.wp(t, 1.15);
        const orb = makeSolarOrb(grp, a, 0.34, 0x00c8ff, 0xffc300, 0.94);
        const bolts = [];
        await H.tw(290, p => {
          orb.holder.position.lerpVectors(a, b, p);
          orb.holder.position.y += Math.sin(p * Math.PI) * 0.45;
          orb.setOpacity(0.94, p * 6);
          if (p > 0.18 && bolts.length === 0) {
            bolts.push(makeLightning(grp, a, b, 0x00b4ff, 10, 0.52, 0.055, true));
            bolts.push(makeLightning(grp, a, b, 0xffc300, 9, 0.42, 0.036, false));
          }
        }, H.lin);
        doHit();
        H.shake(200);
        flashLight(b, '#00c8ff', 2.4, 280);
        const ring = makeRing(grp, sol(t), 0.42, 0.065, 0xffc300, 0.95);
        const ring2 = makeRing(grp, sol(t), 0.35, 0.055, 0x00c8ff, 0.92);
        const pil = makePillar(grp, sol(t), 0.72, 3.8, 0x00c8ff, 0.62, 0xffc300);
        const spk = spawnSparkles(grp, b, n2(14, 22), [0x00c8ff, 0xffc300, 0x7ae7ff], { star: 1, spread: 2.3, up: 3.4, size: 0.38 });
        let last = 0;
        await H.tw(360, p => {
          const dt = (p - last) * 0.36; last = p;
          ring.mesh.scale.setScalar(1 + p * 4.8); ring.mat.opacity = 1 - p;
          ring2.mesh.scale.setScalar(1 + p * 3.6); ring2.mat.opacity = (1 - p) * 0.9;
          orb.setOpacity(Math.max(0, 1 - p * 3), 6 + p * 4);
          pil.update(p, 1);
          bolts.forEach(bl => bl.setOpacity(1 - p));
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.jaw(u, 0); H.pose(u, { b: 0 }, 120); grp._clean(); }
    },

    special: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        const tgt = H.wp(t, 1.1), groundT = sol(t);
        await H.faceTo(u, H.upos(t));
        await H.pose(u, { b: -0.4, r: -0.85, l: -0.85 }, 210);
        H.jaw(u, 1);
        const sky = new THREE.Vector3(tgt.x, 9.5, tgt.z);
        const disc = makeGroundDisc(grp, groundT, 2.2, 0x00b8ff, texMandala(), 0);
        await H.tw(260, p => {
          disc.mat.opacity = p * 0.88; disc.mesh.rotation.z = p * 3.2;
        }, H.easeOut);
        // Double éclair ramifié ultra net (aucun pilier blanc opaque !)
        const b1 = makeLightning(grp, sky, groundT, 0x00b4ff, 12, 0.85, 0.1, true);
        const b2 = makeLightning(grp, sky.clone().add(new THREE.Vector3(0.9, 0, -0.4)), groundT, 0xffb703, 10, 0.65, 0.045, true);
        const ring = makeRing(grp, groundT, 0.4, 0.065, 0xffc300, 0.95);
        const allies = H.allies(u).filter(a => a !== u && !a.dead);
        const allyBolts = allies.map(al => makeLightning(grp, H.wp(u, 1.2), H.wp(al, 1.2), 0xffb703, 7, 0.35, 0.035, false));
        const allyRings = allies.map(al => makeRing(grp, sol(al), 0.75, 0.05, 0x00c8ff, 0.9));
        doHit();
        H.flash('#00c8ff16');
        H.shake(380);
        H.hopU(t, 1.05, 380);
        flashLight(tgt, '#00c8ff', 2.8, 360);
        const spk = spawnSparkles(grp, tgt, n2(14, 22), [0x00c8ff, 0xffc300, 0x90e0ef], { star: 1, spread: 2.6, up: 4.0, size: 0.36 });
        let last = 0;
        await H.tw(540, p => {
          const dt = (p - last) * 0.54; last = p;
          const flick = 0.65 + 0.35 * Math.sin(p * 42);
          b1.setOpacity((1 - p * p * p) * flick);
          b2.setOpacity((1 - p * p * p) * flick);
          ring.mesh.scale.setScalar(1 + p * 6.5); ring.mat.opacity = 1 - p;
          disc.mat.opacity = 0.88 * (1 - p); disc.mesh.rotation.z += dt * 3.5;
          allyBolts.forEach(bl => bl.setOpacity(1 - p));
          allyRings.forEach(ar => { ar.mesh.position.y = 0.1 + p * 1.6; ar.mat.opacity = 0.9 * (1 - p); });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.jaw(u, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    },

    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u), als = H.allies(u), ctr = zone(fs);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, ctr);
        u.m.fly = 1;
        H.pose(u, { b: -0.45, r: -1.1, l: -1.1 }, 300);
        const halo = makeRing(grp, H.wp(u, 1.4), 1.25, 0.055, 0x00c8ff, 0.92, false);
        const disc = makeGroundDisc(grp, ctr, 4.8, 0xffb703, texMandala(), 0);
        // Petits éclairs d'amorce précurseurs (aucun dégât encore !)
        const preBolts = [];
        await H.tw(440, p => {
          u.m.inner.position.y = p * 3.3;
          halo.mesh.position.copy(H.wp(u, 1.4));
          halo.mesh.rotation.z = p * 5;
          disc.mat.opacity = p * 0.88; disc.mesh.rotation.z = -p * 2.6;
          if (p > 0.35 && preBolts.length === 0) {
            for (let i = 0; i < Math.min(3, fs.length); i++) {
              const P = sol(fs[i]);
              preBolts.push(makeLightning(grp, new THREE.Vector3(P.x + rs() * 1.5, 9.5, P.z + rs() * 1.5), P, 0x48cae4, 8, 0.55, 0.026, false));
            }
          }
          preBolts.forEach(pb => pb.setOpacity(Math.max(0, (1 - p) * 0.85)));
        }, H.easeOut);
        preBolts.forEach(pb => pb.setOpacity(0));

        // GROS ÉCLAIR ZÉNITHAL PRINCIPAL + impacts synchronisés sur les dégâts !
        H.jaw(u, 1);
        const skyMain = new THREE.Vector3(ctr.x, 12.2, ctr.z);
        const mainBolts = [
          makeLightning(grp, skyMain, ctr, 0x00c8ff, 14, 1.05, 0.135, true),
          makeLightning(grp, skyMain.clone().add(new THREE.Vector3(0.75, 0, -0.55)), ctr, 0xffb703, 12, 0.85, 0.095, true)
        ];
        const bolts = [...mainBolts], rings = [];
        fs.forEach((f, i) => {
          const P = sol(f);
          const sky = new THREE.Vector3(P.x + rs() * 1.2, 10.8, P.z + rs() * 1.2);
          bolts.push(makeLightning(grp, sky, P, i % 2 ? 0xffb703 : 0x00b4ff, 11, 0.82, 0.068, true));
          rings.push(makeRing(grp, P, 0.48, 0.068, 0x00c8ff, 0.95));
        });
        const bigWave = makeRing(grp, ctr, 0.75, 0.095, 0xffb703, 0.96);
        const bigWave2 = makeRing(grp, ctr, 0.55, 0.075, 0x00c8ff, 0.92);
        const allyAuras = als.map(a => makePillar(grp, sol(a), 0.85, 3.8, 0xffb703, 0.6, 0x00c8ff));
        // Les dégâts tombent PILE sur le gros éclair !
        doHit();
        H.flash('#00c8ff16');
        H.shake(720);
        fs.forEach(f => H.hopU(f, 1.25, 480));
        flashLight(ctr, '#00c8ff', 3.4, 540);
        const spk = spawnSparkles(grp, ctr.clone().setY(1.3), n2(22, 36), [0x00c8ff, 0xffb703, 0x90e0ef], { star: 1, spread: 4.4, up: 5.0, size: 0.38 });
        let last = 0;
        await H.tw(720, p => {
          const dt = (p - last) * 0.72; last = p;
          u.m.inner.position.y = (1 - Math.min(1, p * 1.5)) * 3.3;
          const flick = 0.65 + 0.35 * Math.sin(p * 54);
          bolts.forEach(bl => bl.setOpacity((1 - p * p) * flick));
          rings.forEach(rg => { rg.mesh.scale.setScalar(1 + p * 5.4); rg.mat.opacity = 1 - p; });
          bigWave.mesh.scale.setScalar(1 + p * 10.0); bigWave.mat.opacity = 1 - p;
          bigWave2.mesh.scale.setScalar(1 + p * 8.2); bigWave2.mat.opacity = (1 - p) * 0.9;
          disc.mat.opacity = 0.88 * (1 - p); disc.mesh.rotation.z -= dt * 2.5;
          halo.mat.opacity = Math.max(0, 1 - p * 2.5);
          allyAuras.forEach(al => al.update(p, 1));
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.jaw(u, 0); u.m.fly = 0; u.m.inner.position.set(0, 0, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
  };

  /* ==================== 2. ORFÉO (Rempart d'or — Or royal & Émeraude, dômes translucides) ==================== */
  REG.orfeo = {
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        const tgt = H.wp(t, 1.1), a = H.wp(u, 1.2);
        await H.faceTo(u, H.upos(t));
        await H.pose(u, { b: -0.3 }, 140);
        // Disque bouclier hexagonal or ciselé + faisceau doré
        const shieldGeo = new THREE.CylinderGeometry(1.05, 1.05, 0.12, 6);
        const shieldMat = normMat(0xe6a817, 0.88, texHexShield());
        const shield = grp._track(new THREE.Mesh(shieldGeo, shieldMat));
        const rim = grp._track(new THREE.LineSegments(new THREE.EdgesGeometry(shieldGeo), new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.96 })));
        shield.add(rim);
        shield.rotation.x = Math.PI / 2;
        shield.position.copy(a);
        grp.add(shield);
        const trail = makeBeam(grp, a, tgt, 0.14, 0xe6a817, 0, 0x2ec4b6);
        await H.tw(290, p => {
          shield.position.lerpVectors(a, tgt, p);
          shield.rotation.z = p * 8;
          trail.setOpacity(Math.sin(p * Math.PI) * 0.85, p * 4);
        }, H.easeIn);
        doHit();
        H.shake(220);
        flashLight(tgt, '#e6a817', 2.4, 280);
        const ring = makeRing(grp, sol(t), 0.42, 0.068, 0xe6a817, 0.95);
        const ring2 = makeRing(grp, sol(t), 0.34, 0.055, 0x2ec4b6, 0.92);
        const selfDome = makeDome(grp, sol(u), 1.48, 0xe6a817, 0.9);
        const spk = spawnSparkles(grp, tgt, n2(12, 20), [0xffc300, 0x2ec4b6, 0xffe599], { star: 1, spread: 2.2, up: 3.0, size: 0.38 });
        let last = 0;
        await H.tw(400, p => {
          const dt = (p - last) * 0.4; last = p;
          shield.scale.setScalar(1 + p * 0.7); shieldMat.opacity = 0.88 * (1 - p); rim.material.opacity = 1 - p;
          trail.setOpacity(0.7 * (1 - p), 4 + p * 3);
          ring.mesh.scale.setScalar(1 + p * 4.8); ring.mat.opacity = 1 - p;
          ring2.mesh.scale.setScalar(1 + p * 3.6); ring2.mat.opacity = (1 - p) * 0.9;
          selfDome.setOpacity(0.9 * (1 - p)); selfDome.mesh.rotation.y += dt * 2;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0 }, 120); grp._clean(); }
    },

    special: async (u, t, ap) => {
      const grp = makeGroup();
      const als = H.allies(u), U = sol(u);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.pose(u, { b: -0.35, r: -0.85, l: -0.85 }, 220);
        const mandala = makeGroundDisc(grp, U, 3.0, 0xe6a817, texMandala(), 0);
        const wave = makeRing(grp, U, 0.5, 0.065, 0xffc300, 0.95);
        await H.tw(300, p => {
          mandala.mat.opacity = p * 0.9; mandala.mesh.rotation.z = p * 2.0;
          wave.mesh.scale.setScalar(1 + p * 7.5); wave.mat.opacity = 1 - p;
        }, H.easeOut);
        doHit();
        flashLight(U, '#e6a817', 2.5, 420);
        const domes = als.map(a => makeDome(grp, sol(a), 1.5, 0xe6a817, 0.9));
        const rings = als.map(a => makeRing(grp, sol(a), 1.25, 0.05, 0x2ec4b6, 0.9));
        const spk = spawnSparkles(grp, U.clone().setY(1.2), n2(14, 22), [0xffc300, 0x2ec4b6, 0xffe599], { star: 1, spread: 3.4, up: 3.0, grav: -0.6, size: 0.34 });
        let last = 0;
        await H.tw(640, p => {
          const dt = (p - last) * 0.64; last = p;
          mandala.mat.opacity = 0.9 * (1 - p); mandala.mesh.rotation.z += dt * 1.5;
          domes.forEach(d => { d.setOpacity(0.9 * (1 - p)); d.mesh.rotation.y += dt * 1.8; });
          rings.forEach(r => { r.mesh.position.y = 0.1 + p * 1.8; r.mat.opacity = 0.9 * (1 - p); });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    },

    special2: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        const start = H.upos(u).clone(), tgt = H.upos(t).clone();
        await H.faceTo(u, tgt);
        const shield = makeGroundDisc(grp, H.wp(u, 1.2), 1.35, 0xffb703, texMandala(), 0.92);
        shield.mesh.rotation.set(0, 0, 0);
        shield.mesh.lookAt(tgt.x, 1.2, tgt.z);
        const dir = new THREE.Vector3().subVectors(tgt, start);
        const stop = start.clone().addScaledVector(dir, 0.72);
        await H.tw(320, p => {
          const q = p * p;
          u.m.outer.position.lerpVectors(start, stop, q);
          shield.mesh.position.copy(H.wp(u, 1.2).addScaledVector(dir.clone().normalize(), 1.05));
          shield.mesh.rotation.z = p * 8;
        }, H.lin);
        doHit();
        H.flash('#ffb70316');
        H.shake(420);
        H.hopU(t, 1.2, 400);
        flashLight(H.wp(t, 1.2), '#ffb703', 2.8, 380);
        const wave = makeRing(grp, sol(t), 0.5, 0.08, 0xffb703, 0.95);
        const pil = makePillar(grp, sol(t), 0.95, 5.2, 0xffb703, 0.68, 0xfff0a0);
        const healDome = makeDome(grp, sol(u), 1.35, 0x2ec4b6, 0.85);
        const spk = spawnSparkles(grp, H.wp(t, 1.3), n2(14, 22), [0xffb703, 0xffe599, 0x2ec4b6], { star: 1, spread: 2.5, up: 3.6, size: 0.36 });
        let last = 0;
        await H.tw(500, p => {
          const dt = (p - last) * 0.5; last = p;
          shield.mat.opacity = 0.92 * (1 - p); shield.mesh.scale.setScalar(1 + p * 0.7);
          wave.mesh.scale.setScalar(1 + p * 6.5); wave.mat.opacity = 1 - p;
          pil.update(p, 1);
          healDome.setOpacity(0.85 * (1 - p));
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); grp._clean(); }
    },

    /* Forteresse dorée : cathédrale de colonnes dorées translucides + dômes hexagonaux nets sur chaque allié */
    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const als = H.allies(u), ctr = zone(als);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.pose(u, { b: -0.4, r: -1.05, l: -1.05 }, 300);
        const mandala = makeGroundDisc(grp, ctr, 4.8, 0xe6a817, texMandala(), 0);
        // 6 colonnes fines d'architecture dorée autour du camp allié
        const archPils = [];
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const P = new THREE.Vector3(ctr.x + Math.cos(a) * 4.0, 0.06, ctr.z + Math.sin(a) * 3.2);
          archPils.push(makePillar(grp, P, 0.32, 6.2, i % 2 ? 0xe6a817 : 0x2ec4b6, 0.65, 0xffe599));
        }
        await H.tw(420, p => {
          mandala.mat.opacity = p * 0.92; mandala.mesh.rotation.z = p * 1.8;
          archPils.forEach(pl => { pl.holder.scale.y = 0.1 + p * 0.9; pl.update(0, p); });
        }, H.easeOut);
        doHit();
        H.flash('#ffb70314');
        flashLight(ctr, '#e6a817', 3.0, 520);
        const domes = als.map(a => makeDome(grp, sol(a), 1.55, 0xffb703, 0.92));
        const allyRings = als.map(a => makeRing(grp, sol(a), 1.35, 0.055, 0x2ec4b6, 0.92));
        const bigRing = makeRing(grp, ctr, 0.8, 0.08, 0xffb703, 0.95);
        const spk = spawnSparkles(grp, ctr.clone().setY(1.2), n2(18, 30), [0xffc300, 0x2ec4b6, 0xff70a6], { star: 1, spread: 4.5, up: 4.0, grav: -0.7, size: 0.36 });
        let last = 0;
        await H.tw(760, p => {
          const dt = (p - last) * 0.76; last = p;
          mandala.mat.opacity = 0.92 * (1 - p); mandala.mesh.rotation.z += dt * 1.4;
          bigRing.mesh.scale.setScalar(1 + p * 7.5); bigRing.mat.opacity = 1 - p;
          archPils.forEach(pl => pl.update(p, 1));
          domes.forEach(d => { d.setOpacity(0.92 * (1 - p)); d.mesh.rotation.y += dt * 2.2; });
          allyRings.forEach(r => { r.mesh.position.y = 0.1 + p * 2.2; r.mat.opacity = 0.92 * (1 - p); });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
  };

  /* ==================== 3. CÉLESTE (Dragon astral — Rose stellaire, Indigo & Or) ==================== */
  REG.celeste = {
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        await H.pose(u, { b: -0.25 }, 130);
        const a = H.mouthP(u), b = H.wp(t, 1.15);
        const star = makeCrystal(grp, a, 0.3, 0.55, 0xff70a6, 0.95);
        const starGlow = makeStarSprite(grp, a, 1.1, 0xff70a6, 0.92);
        const beam = makeBeam(grp, a, b, 0.2, 0x6c63ff, 0, 0xff70a6);
        await H.tw(300, p => {
          star.mesh.position.lerpVectors(a, b, p);
          star.mesh.position.y += Math.sin(p * Math.PI) * 0.55;
          star.mesh.rotation.y = p * 10; star.mesh.rotation.z = p * 6;
          starGlow.sp.position.copy(star.mesh.position);
          beam.setOpacity(Math.sin(p * Math.PI) * 0.92, p * 4);
        }, H.lin);
        doHit();
        H.shake(180);
        flashLight(b, '#ff9ec4', 2.4, 280);
        const ring = makeRing(grp, sol(t), 0.42, 0.065, 0xff70a6, 0.95);
        const ring2 = makeRing(grp, b, 0.38, 0.055, 0x6c63ff, 0.92, false);
        const spk = spawnSparkles(grp, b, n2(14, 22), [0xff70a6, 0x6c63ff, 0xffd166], { star: 1, spread: 2.3, up: 3.1, size: 0.38 });
        let last = 0;
        await H.tw(360, p => {
          const dt = (p - last) * 0.36; last = p;
          star.setOpacity(1 - p); starGlow.mat.opacity = 0.92 * (1 - p);
          ring.mesh.scale.setScalar(1 + p * 4.8); ring.mat.opacity = 1 - p;
          ring2.mesh.scale.setScalar(1 + p * 4.0); ring2.mat.opacity = (1 - p) * 0.9; ring2.mesh.rotation.z = p * 4;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0 }, 120); grp._clean(); }
    },

    special: async (u, t, ap) => {
      const grp = makeGroup();
      const als = H.allies(u), ctr = zone(als);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.pose(u, { b: -0.35, r: -0.85, l: -0.85 }, 220);
        const astro = new THREE.Group();
        astro.position.set(ctr.x, 3.6, ctr.z);
        grp.add(astro);
        const r1 = makeRing(grp, new THREE.Vector3(), 2.5, 0.05, 0xffc300, 0.92, false);
        const r2 = makeRing(grp, new THREE.Vector3(), 1.95, 0.045, 0xff70a6, 0.9, false);
        const r3 = makeRing(grp, new THREE.Vector3(), 1.4, 0.04, 0x6c63ff, 0.9, false);
        r2.mesh.rotation.x = Math.PI / 3; r3.mesh.rotation.y = Math.PI / 3;
        astro.add(r1.mesh, r2.mesh, r3.mesh);
        const disc = makeGroundDisc(grp, ctr, 4.2, 0xff70a6, texMandala(), 0);
        await H.tw(360, p => {
          astro.scale.setScalar(0.25 + p * 0.75);
          r1.mesh.rotation.z = p * 3; r2.mesh.rotation.y = p * 4; r3.mesh.rotation.x = p * 5;
          disc.mat.opacity = p * 0.85; disc.mesh.rotation.z = -p * 1.8;
        }, H.easeOut);
        doHit();
        flashLight(ctr, '#ff70a6', 2.4, 460);
        const pils = als.map(a => makePillar(grp, sol(a), 0.8, 4.8, 0xff70a6, 0.62, 0xffd166));
        const spk = spawnSparkles(grp, ctr.clone().setY(1.2), n2(16, 26), [0xff70a6, 0xffd166, 0x6c63ff], { star: 1, spread: 4.0, up: 3.4, grav: -0.8, size: 0.36 });
        let last = 0;
        await H.tw(680, p => {
          const dt = (p - last) * 0.68; last = p;
          r1.mesh.rotation.z += dt * 2.5; r2.mesh.rotation.y += dt * 3.5; r3.mesh.rotation.x += dt * 4.0;
          r1.mat.opacity = 0.92 * (1 - p); r2.mat.opacity = 0.9 * (1 - p); r3.mat.opacity = 0.9 * (1 - p);
          disc.mat.opacity = 0.85 * (1 - p); disc.mesh.rotation.z -= dt * 1.4;
          pils.forEach(pl => pl.update(p, 1));
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    },

    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const als = H.allies(u), fs = H.foes(u);
      const ctrA = zone(als), ctrF = zone(fs);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        u.m.fly = 1;
        H.pose(u, { b: -0.45, r: -1.15, l: -1.15 }, 320);
        const discA = makeGroundDisc(grp, ctrA, 4.4, 0xff70a6, texMandala(), 0);
        const discF = makeGroundDisc(grp, ctrF, 4.4, 0x6c63ff, texMandala(), 0);
        await H.tw(420, p => {
          u.m.inner.position.y = p * 3.2;
          discA.mat.opacity = p * 0.88; discA.mesh.rotation.z = p * 2.2;
          discF.mat.opacity = p * 0.88; discF.mesh.rotation.z = -p * 2.5;
        }, H.easeOut);
        const meteors = fs.map(f => {
          const P = sol(f);
          const start = new THREE.Vector3(P.x + rs() * 2.2, 9.5, P.z - 1.5);
          return { c: makeCrystal(grp, start, 0.25, 0.75, 0xffc300, 0.95), start, end: P };
        });
        await H.tw(320, p => {
          meteors.forEach(m => { m.c.mesh.position.lerpVectors(m.start, m.end, p * p); m.c.mesh.rotation.y = p * 8; });
        }, H.lin);
        doHit();
        H.flash('#ff9ec414');
        H.shake(620);
        fs.forEach(f => H.hopU(f, 1.15, 420));
        flashLight(ctrF, '#6c63ff', 3.0, 520);
        const fPils = fs.map(f => makePillar(grp, sol(f), 0.85, 7.5, 0x6c63ff, 0.72, 0xffc300));
        const aPils = als.map(a => makePillar(grp, sol(a), 0.78, 5.2, 0xff70a6, 0.65, 0xffd166));
        const wave = makeRing(grp, ctrF, 0.7, 0.08, 0xffc300, 0.95);
        const spk = spawnSparkles(grp, ctrF.clone().setY(1.2), n2(18, 30), [0xffc300, 0xff70a6, 0x6c63ff], { star: 1, spread: 4.2, up: 4.5, size: 0.38 });
        let last = 0;
        await H.tw(700, p => {
          const dt = (p - last) * 0.7; last = p;
          u.m.inner.position.y = (1 - Math.min(1, p * 1.4)) * 3.2;
          meteors.forEach(m => m.c.setOpacity(Math.max(0, 1 - p * 3)));
          fPils.forEach(pl => pl.update(p, 1));
          aPils.forEach(pl => pl.update(p, 1));
          wave.mesh.scale.setScalar(1 + p * 8.5); wave.mat.opacity = 1 - p;
          discA.mat.opacity = 0.88 * (1 - p); discF.mat.opacity = 0.88 * (1 - p);
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); u.m.fly = 0; u.m.inner.position.set(0, 0, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
  };

  /* ==================== 4. LUEUR (Dragonnet luciole — Lime lumineux & Émeraude) ==================== */
  REG.lueur = {
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        const a = H.mouthP(u), b = H.wp(t, 1.1);
        const beam = makeBeam(grp, a, b, 0.16, 0x10b981, 0, 0xc2f970);
        const flies = [];
        for (let i = 0; i < 8; i++) {
          flies.push({ sp: makeStarSprite(grp, a, 0.62, i % 2 ? 0xc2f970 : 0x10b981, 0.95), ph: i * 0.85, rad: R(0.38, 0.85) });
        }
        await H.tw(320, p => {
          beam.setOpacity(Math.sin(p * Math.PI) * 0.85, p * 4);
          flies.forEach(fl => {
            fl.sp.sp.position.lerpVectors(a, b, p);
            const env = Math.sin(p * Math.PI);
            fl.sp.sp.position.x += Math.cos(p * 12 + fl.ph) * fl.rad * env;
            fl.sp.sp.position.y += Math.sin(p * 12 + fl.ph) * fl.rad * env + env * 0.5;
          });
        }, H.lin);
        doHit();
        H.shake(170);
        flashLight(b, '#a3e635', 2.4, 280);
        const r1 = makeRing(grp, sol(t), 0.4, 0.065, 0x10b981, 0.95);
        const r2 = makeRing(grp, b, 0.36, 0.055, 0xc2f970, 0.92, false);
        const spk = spawnSparkles(grp, b, n2(14, 22), [0xc2f970, 0x10b981, 0xfef08a], { star: 1, spread: 2.3, up: 3.0, size: 0.38 });
        let last = 0;
        await H.tw(360, p => {
          const dt = (p - last) * 0.36; last = p;
          beam.setOpacity(0.6 * (1 - p), 4 + p * 3);
          flies.forEach(fl => fl.sp.mat.opacity = 1 - p);
          r1.mesh.scale.setScalar(1 + p * 4.8); r1.mat.opacity = 1 - p;
          r2.mesh.scale.setScalar(1 + p * 4.0); r2.mat.opacity = (1 - p) * 0.9;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); grp._clean(); }
    },

    /* Éclat Luciole renforcé : sphère coronale émeraude + essaim en spirale + mandala + pilier + triple onde */
    special: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        const a = H.wp(u, 1.45), b = H.wp(t, 1.25), gT = sol(t);
        await H.faceTo(u, H.upos(t));
        await H.pose(u, { b: -0.35, r: -0.7, l: -0.7 }, 180);
        const orb = makeSolarOrb(grp, a, 0.56, 0x10b981, 0xc2f970, 0.95);
        const beam = makeBeam(grp, a, b, 0.19, 0x10b981, 0, 0xc2f970);
        const swarm = [];
        for (let i = 0; i < 6; i++) {
          swarm.push({ sp: makeStarSprite(grp, a, 0.58, i % 2 ? 0xc2f970 : 0xffd166, 0.95), ph: i * 1.05 });
        }
        const disc = makeGroundDisc(grp, gT, 2.7, 0x10b981, texMandala(), 0);
        await H.tw(320, p => {
          orb.holder.position.lerpVectors(a, b, p);
          orb.holder.position.y += Math.sin(p * Math.PI) * 0.65;
          orb.holder.scale.setScalar(0.75 + p * 0.6);
          orb.setOpacity(0.95, p * 6);
          beam.setOpacity(Math.sin(p * Math.PI) * 0.88, p * 5);
          disc.mat.opacity = p * 0.88; disc.mesh.rotation.z = p * 3.0;
          swarm.forEach(fl => {
            fl.sp.sp.position.copy(orb.holder.position);
            fl.sp.sp.position.x += Math.cos(p * 14 + fl.ph) * 0.85;
            fl.sp.sp.position.y += Math.sin(p * 14 + fl.ph) * 0.65;
          });
        }, H.easeIn);
        doHit();
        H.flash('#10b98116');
        H.shake(360);
        H.hopU(t, 1.12, 380);
        flashLight(b, '#10b981', 3.0, 420);
        const flare = makeStarSprite(grp, b, 2.8, 0xc2f970, 0.95);
        const pil = makePillar(grp, gT, 1.05, 5.8, 0x10b981, 0.72, 0xc2f970);
        const r1 = makeRing(grp, b, 0.45, 0.068, 0xc2f970, 0.96, false);
        const r2 = makeRing(grp, gT, 0.5, 0.072, 0x10b981, 0.95, true);
        const r3 = makeRing(grp, b, 0.42, 0.055, 0xffd166, 0.92, false);
        r3.mesh.rotation.x = Math.PI / 3;
        const spk = spawnSparkles(grp, b, n2(20, 30), [0xc2f970, 0x10b981, 0xfde047], { star: 1, spread: 3.4, up: 4.0, size: 0.42 });
        let last = 0;
        await H.tw(560, p => {
          const dt = (p - last) * 0.56; last = p;
          orb.setOpacity(Math.max(0, 1 - p * 3), 6 + p * 5);
          beam.setOpacity(Math.max(0, 0.75 * (1 - p * 1.8)), 5 + p * 4);
          swarm.forEach(fl => fl.sp.mat.opacity = Math.max(0, 1 - p * 2.5));
          flare.sp.scale.setScalar(2.8 * (1 - p * 0.35)); flare.mat.opacity = 0.95 * (1 - p);
          pil.update(p, 1);
          disc.mat.opacity = 0.88 * (1 - p); disc.mesh.rotation.z += dt * 3.0;
          r1.mesh.scale.setScalar(1 + p * 5.8); r1.mat.opacity = 1 - p; r1.mesh.rotation.z = p * 4;
          r2.mesh.scale.setScalar(1 + p * 7.2); r2.mat.opacity = 1 - p;
          r3.mesh.scale.setScalar(1 + p * 5.2); r3.mat.opacity = (1 - p) * 0.9; r3.mesh.rotation.y += dt * 4;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 130); grp._clean(); }
    },

    /* Miroir Prismatique raffiné : 5 miroirs losanges irisés flottants + faisceaux arc-en-ciel en zigzag */
    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u), als = H.allies(u), ctr = zone(fs);
      const tgts = fs.length ? fs : (t ? [t] : []);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, ctr);
        u.m.fly = 1;
        H.pose(u, { b: -0.35, r: -1.0, l: -1.0 }, 280);

        // 5 miroirs losanges irisés à bordure dorée (zéro halo blanc flou)
        const mirMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: { uT: { value: 0 }, uA: { value: 0 } },
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `
            uniform float uT, uA; varying vec2 vUv;
            void main() {
              vec2 q = abs(vUv * 2.0 - 1.0);
              float d = q.x + q.y;
              if (d > 1.0) discard;
              float rim = smoothstep(0.84, 0.99, d);
              float inner = smoothstep(0.68, 0.72, d) * (1.0 - smoothstep(0.74, 0.78, d));
              float sh = 0.5 + 0.5 * sin((vUv.x + vUv.y) * 14.0 - uT * 6.5);
              vec3 iri = 0.52 + 0.45 * cos(vec3(0.0, 2.05, 4.15) + vUv.x * 5.5 + uT * 2.8);
              vec3 gold = vec3(1.0, 0.82, 0.35);
              vec3 col = mix(iri * (0.78 + 0.25 * sh), gold, clamp(rim * 0.92 + inner * 0.6, 0.0, 1.0));
              float a = clamp((0.36 + rim * 0.62 + inner * 0.35) * uA, 0.0, 0.96);
              gl_FragColor = vec4(col, a);
            }`
        });
        const mirGeo = new THREE.PlaneGeometry(1, 1);
        const mirs = [], mPos = [];
        const rad = 4.5;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + 0.3;
          const P = new THREE.Vector3(ctr.x + Math.cos(a) * rad, 2.35 + (i % 2) * 1.25, ctr.z + Math.sin(a) * rad);
          const ms = grp._track(new THREE.Mesh(mirGeo, mirMat));
          ms.position.copy(P);
          ms.lookAt(ctr.x, 2.0, ctr.z);
          ms.scale.setScalar(0.05);
          grp.add(ms);
          mirs.push(ms);
          mPos.push(P);
        }
        const disc = makeGroundDisc(grp, ctr, 4.6, 0xc2f970, texMandala(), 0);
        await H.tw(420, p => {
          u.m.inner.position.y = p * 3.4;
          mirMat.uniforms.uT.value = p * 3;
          mirMat.uniforms.uA.value = p;
          mirs.forEach(ms => ms.scale.set(p * 1.55, p * 2.2, 1));
          disc.mat.opacity = p * 0.78; disc.mesh.rotation.z = p * 2.2;
        }, H.easeOut);

        // Parcours zigzag : bouche -> miroir -> ennemi -> miroir -> ennemi ... -> retour miroir 1
        H.jaw(u, 1);
        const zigCols = [0xc2f970, 0x00c8ff, 0xff4d8d, 0xffb703, 0x9b5de5, 0x10b981];
        const path = [H.mouthP(u)];
        for (let i = 0; i < 5; i++) {
          path.push(mPos[i]);
          const fo = tgts.length ? tgts[i % tgts.length] : null;
          path.push(fo ? H.wp(fo, 1.2) : ctr.clone().setY(1.2));
        }
        path.push(mPos[0]);

        const segs = [];
        for (let i = 0; i < path.length - 1; i++) {
          const col = zigCols[i % zigCols.length];
          const acc = zigCols[(i + 2) % zigCols.length];
          const bm = makeBeam(grp, path[i], path[i + 1], 0.085, col, 0, acc);
          bm.holder.visible = false;
          segs.push({ bm, end: path[i + 1], col, t0: (i / (path.length - 1)) * 0.48, fired: false });
        }
        const impactRings = [];
        const spkAll = [];
        const allySpk = spawnSparkles(grp, zone(als).setY(1.2), n2(12, 20), [0xc2f970, 0x10b981, 0xffd166], { star: 1, spread: 3.4, up: 3.2, grav: -0.6, size: 0.34 });
        const allyPils = als.map(a => makePillar(grp, sol(a), 0.76, 4.4, 0xc2f970, 0.55, 0x10b981));
        H.flash('#c2f97016');
        H.shake(580);
        flashLight(ctr, '#00c8ff', 3.0, 560);
        {
          const hauts = tgts.slice(0, 5).map((x, i) => H.wp(x, 1.9 + (i % 2) * 0.6));
          suite(1000, g => {
            const F = hauts.map((P, i) => feuArtifice(g, P, [zigCols[i % 6], zigCols[(i + 3) % 6]], i * 0.09));
            return p => F.forEach(f => f(p));
          });
        }

        let last = 0;
        await H.tw(780, p => {
          const dt = (p - last) * 0.78; last = p;
          mirMat.uniforms.uT.value = 3 + p * 6;
          const fade = p < 0.62 ? 1 : Math.max(0, 1 - (p - 0.62) / 0.38);
          mirMat.uniforms.uA.value = fade;
          disc.mat.opacity = 0.78 * fade; disc.mesh.rotation.z += dt * 2.2;
          segs.forEach(s => {
            if (p >= s.t0) {
              s.bm.holder.visible = true;
              s.bm.setOpacity(0.92 * fade, p * 6);
              if (!s.fired) {
                s.fired = true;
                impactRings.push({ r: makeRing(grp, s.end, 0.32, 0.048, s.col, 0.92, false), age: 0 });
                spkAll.push({ s: spawnSparkles(grp, s.end, n2(5, 8), [s.col, 0xffd166], { star: 1, spread: 1.8, up: 2.2, grav: 2.4, size: 0.32 }), age: 0 });
              }
            }
          });
          if (p > 0.32 && !hit) {
            doHit();
            tgts.forEach(x => H.hopU(x, 1.12, 420));
          }
          impactRings.forEach(ir => {
            ir.age = Math.min(1, ir.age + dt * 2.6);
            ir.r.mesh.scale.setScalar(1 + ir.age * 4.2);
            ir.r.mat.opacity = (1 - ir.age) * 0.9;
          });
          spkAll.forEach(sk => { sk.age = Math.min(1, sk.age + dt * 2.0); sk.s.step(dt, sk.age); });
          allySpk.step(dt, p);
          allyPils.forEach(pl => pl.update(p, 1));
          if (p > 0.68) {
            const q = (p - 0.68) / 0.32;
            u.m.inner.position.y = 3.4 * (1 - q);
          }
        }, H.lin);
      } finally { doHit(); H.jaw(u, 0); u.m.fly = 0; u.m.inner.position.set(0, 0, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 140); grp._clean(); }
    }
  };

  /* ==================== 5. PRISME (Dragon de cristal — Gemmes facettées & Arc-en-ciel saturé) ==================== */
  const RAINBOW = [0xff2a6d, 0xff8c00, 0xffd60a, 0x00c8ff, 0x4361ee, 0xc724b1];
  REG.prisme = {
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        const a = H.mouthP(u), b = H.wp(t, 1.15);
        const cry = makeCrystal(grp, a, 0.24, 0.72, 0x00c8ff, 0.92);
        cry.mesh.lookAt(b);
        await H.tw(280, p => {
          cry.mesh.position.lerpVectors(a, b, p);
          cry.mesh.rotation.z = p * 9;
        }, H.lin);
        doHit();
        H.shake(170);
        flashLight(b, '#c724b1', 2.2, 260);
        const spk = spawnSparkles(grp, b, n2(12, 18), RAINBOW, { star: 1, spread: 2.2, up: 2.8, size: 0.36 });
        let last = 0;
        await H.tw(320, p => {
          const dt = (p - last) * 0.32; last = p;
          cry.setOpacity(1 - p); cry.mesh.scale.multiplyScalar(1.02);
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); grp._clean(); }
    },

    /* Rayon prismatique : cristal facetté central + rayon d'entrée fin + éventail de 5 faisceaux arc-en-ciel distincts */
    special: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        const a = H.mouthP(u), b = H.wp(t, 1.2);
        const mid = new THREE.Vector3().lerpVectors(a, b, 0.48).add(new THREE.Vector3(0, 1.1, 0));
        await H.faceTo(u, H.upos(t));
        await H.pose(u, { b: -0.35 }, 190);
        const prism = makeCrystal(grp, mid, 0.52, 1.05, 0x00c8ff, 0.92);
        const ring = makeRing(grp, mid, 0.9, 0.04, 0xc724b1, 0.9, false);
        await H.tw(240, p => {
          prism.mesh.scale.set(0.52 * p, 1.05 * p, 0.52 * p);
          prism.mesh.rotation.y = p * 4;
          ring.mesh.rotation.x = p * 3;
        }, H.easeOut);
        H.jaw(u, 1);
        const inBeam = makeBeam(grp, a, mid, 0.14, 0x00c8ff, 0.9, 0x7ae7ff);
        const outBeams = [];
        const targets = [t, ...fs.filter(x => x !== t)];
        targets.forEach((f, idx) => {
          const fp = H.wp(f, 1.15);
          const count = idx === 0 ? 5 : 2;
          for (let j = 0; j < count; j++) {
            const col = RAINBOW[(idx * 2 + j) % RAINBOW.length];
            const spread = idx === 0 ? (j - 2) * 0.22 : (j - 0.5) * 0.18;
            outBeams.push(makeBeam(grp, mid, fp.clone().add(new THREE.Vector3(0, spread, spread * 0.6)), 0.095, col, 0.92));
          }
        });
        doHit();
        H.flash('#c724b114');
        H.shake(380);
        fs.forEach(f => H.hopU(f, f === t ? 1.15 : 0.75, 360));
        flashLight(mid, '#00c8ff', 2.8, 400);
        const spk = spawnSparkles(grp, b, n2(16, 26), RAINBOW, { star: 1, spread: 3.0, up: 3.5, size: 0.38 });
        let last = 0;
        await H.tw(540, p => {
          const dt = (p - last) * 0.54; last = p;
          prism.mesh.rotation.y += dt * 7; prism.setOpacity(0.92 * (1 - p));
          ring.mat.opacity = 0.9 * (1 - p); ring.mesh.scale.setScalar(1 + p * 1.4);
          inBeam.setOpacity(0.92 * (1 - p), p * 5);
          outBeams.forEach(ob => ob.setOpacity(0.92 * (1 - p), p * 6));
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.jaw(u, 0); H.pose(u, { b: 0 }, 140); grp._clean(); }
    },

    /* Réfraction Chromatique (special2) : 6 miroirs de cristal taillés + toile géométrique de lasers arc-en-ciel */
    special2: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u), ctr = zone(fs);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, ctr);
        await H.pose(u, { b: -0.35, r: -0.85, l: -0.85 }, 210);
        const mirrors = [];
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const P = new THREE.Vector3(ctr.x + Math.cos(a) * 4.0, 2.4, ctr.z + Math.sin(a) * 3.4);
          mirrors.push({ c: makeCrystal(grp, P, 0.38, 0.88, RAINBOW[i], 0), pos: P, col: RAINBOW[i] });
        }
        await H.tw(300, p => {
          mirrors.forEach((m, i) => { m.c.setOpacity(p * 0.92); m.c.mesh.rotation.y = p * 5 + i; });
        }, H.easeOut);
        const beams = [];
        mirrors.forEach((m, i) => {
          const next = mirrors[(i + 2) % 6];
          beams.push(makeBeam(grp, m.pos, next.pos, 0.085, m.col, 0.88));
          const f = fs[i % fs.length];
          if (f) beams.push(makeBeam(grp, m.pos, H.wp(f, 1.1), 0.12, m.col, 0.92));
        });
        doHit();
        H.flash('#00c8ff14');
        H.shake(440);
        fs.forEach(f => H.hopU(f, 1.1, 380));
        flashLight(ctr, '#ff2a6d', 2.8, 440);
        const ring = makeRing(grp, ctr, 0.6, 0.065, 0x00c8ff, 0.95);
        const spk = spawnSparkles(grp, ctr.clone().setY(1.4), n2(18, 28), RAINBOW, { star: 1, spread: 3.8, up: 3.8, size: 0.38 });
        let last = 0;
        await H.tw(560, p => {
          const dt = (p - last) * 0.56; last = p;
          mirrors.forEach(m => { m.c.setOpacity(0.92 * (1 - p)); m.c.mesh.rotation.y += dt * 6; });
          beams.forEach(bm => bm.setOpacity(0.9 * (1 - p), p * 5));
          ring.mesh.scale.setScalar(1 + p * 7.5); ring.mat.opacity = 1 - p;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
    /* ult (Spectre total) : plus bas, bloc v252 */
  };

  /* ==================== 6. AURORE (Dragon de l'aube — Rose corail, Pêche & Or) ==================== */
  function makeAuroraCurtain(grp, ctr, col1, col2) {
    const geo = new THREE.PlaneGeometry(8.8, 3.6, 22, 4);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uT: { value: 0 },
        uA: { value: 0 },
        uC1: { value: new THREE.Color(col1) },
        uC2: { value: new THREE.Color(col2) }
      },
      vertexShader: `
        uniform float uT; varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.z += sin(uv.x * 8.0 + uT * 3.2) * 0.8;
          p.y += cos(uv.x * 5.0 - uT * 2.4) * 0.22;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        uniform float uT, uA; uniform vec3 uC1, uC2; varying vec2 vUv;
        void main() {
          float edgeX = sin(vUv.x * 3.14159);
          float edgeY = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.14, vUv.y);
          float rib1 = 0.45 + 0.55 * sin(vUv.x * 28.0 + uT * 3.5);
          float rib2 = 0.5 + 0.5 * sin(vUv.x * 52.0 - uT * 4.8 + vUv.y * 5.0);
          float silk = rib1 * 0.72 + rib2 * 0.28;
          vec3 col = mix(uC1, uC2, clamp(vUv.y * 0.85 + rib2 * 0.25, 0.0, 1.0));
          float a = edgeX * edgeY * silk * uA * 0.74;
          if (a < 0.02) discard;
          gl_FragColor = vec4(col, a);
        }`
    });
    const mesh = grp._track(new THREE.Mesh(geo, mat));
    mesh.position.set(ctr.x, 3.2, ctr.z - 1.2);
    grp.add(mesh);
    return { mesh, mat };
  }

  REG.aurore = {
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        const a = H.mouthP(u), b = H.wp(t, 1.15);
        const orb = makeSolarOrb(grp, a, 0.38, 0xff4d8d, 0xffb703, 0.95);
        const beam = makeBeam(grp, a, b, 0.18, 0xff4d8d, 0, 0xffb703);
        await H.tw(300, p => {
          orb.holder.position.lerpVectors(a, b, p);
          orb.holder.position.y += Math.sin(p * Math.PI) * 0.55;
          orb.setOpacity(0.95, p * 5);
          beam.setOpacity(Math.sin(p * Math.PI) * 0.88, p * 4);
        }, H.lin);
        doHit();
        H.shake(170);
        flashLight(b, '#ff8fab', 2.4, 280);
        const ring = makeRing(grp, sol(t), 0.42, 0.065, 0xff4d8d, 0.95);
        const ring2 = makeRing(grp, b, 0.36, 0.055, 0xffb703, 0.92, false);
        const spk = spawnSparkles(grp, b, n2(14, 22), [0xff5d8f, 0xffb703, 0xffb3c6], { star: 1, spread: 2.3, up: 3.1, sway: 1.4, size: 0.38 });
        let last = 0;
        await H.tw(360, p => {
          const dt = (p - last) * 0.36; last = p;
          orb.setOpacity(1 - p, 5 + p * 4);
          beam.setOpacity(0.6 * (1 - p), 4 + p * 3);
          ring.mesh.scale.setScalar(1 + p * 4.8); ring.mat.opacity = 1 - p;
          ring2.mesh.scale.setScalar(1 + p * 4.0); ring2.mat.opacity = (1 - p) * 0.9;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); grp._clean(); }
    },

    special: async (u, t, ap) => {
      const grp = makeGroup();
      const als = H.allies(u), ctr = zone(als);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.pose(u, { b: -0.35, r: -0.85, l: -0.85 }, 220);
        const c1 = makeAuroraCurtain(grp, ctr, '#ff4d8d', '#ffb703');
        const c2 = makeAuroraCurtain(grp, ctr.clone().add(new THREE.Vector3(0, 0.4, 1.2)), '#ff9e64', '#ffd166');
        c2.mesh.rotation.y = 0.22;
        await H.tw(320, p => {
          c1.mat.uniforms.uT.value = p * 2; c1.mat.uniforms.uA.value = p;
          c2.mat.uniforms.uT.value = p * 2 + 1; c2.mat.uniforms.uA.value = p * 0.8;
        }, H.easeOut);
        doHit();
        flashLight(ctr, '#ff8fab', 2.5, 480);
        const rings = als.map(a => makeRing(grp, sol(a), 1.15, 0.055, 0xffb703, 0.92));
        const spk = spawnSparkles(grp, ctr.clone().setY(1.2), n2(16, 26), [0xff4d8d, 0xffb703, 0xffc8dd], { star: 1, spread: 4.2, up: 3.2, grav: -0.6, sway: 1.8, size: 0.36 });
        let last = 0;
        await H.tw(700, p => {
          const dt = (p - last) * 0.7; last = p;
          c1.mat.uniforms.uT.value += dt * 3; c1.mat.uniforms.uA.value = 1 - p;
          c2.mat.uniforms.uT.value += dt * 3; c2.mat.uniforms.uA.value = 0.8 * (1 - p);
          rings.forEach(r => { r.mesh.position.y = 0.1 + p * 2.2; r.mat.opacity = 0.92 * (1 - p); });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    },

    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const als = H.allies(u), ctr = zone(als);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.pose(u, { b: -0.42, r: -1.1, l: -1.1 }, 300);
        const sun = makeSolarOrb(grp, new THREE.Vector3(ctr.x, 1.0, ctr.z - 2.4), 1.05, 0xff9e00, 0xff4d8d, 0.92);
        const sunRing = makeRing(grp, sun.holder.position.clone(), 1.55, 0.048, 0xff4d8d, 0.9, false);
        const c1 = makeAuroraCurtain(grp, ctr, '#ff4d8d', '#ffb703');
        const c2 = makeAuroraCurtain(grp, ctr.clone().add(new THREE.Vector3(0, 0.5, 1.4)), '#ff9e64', '#ffd166');
        const disc = makeGroundDisc(grp, ctr, 4.8, 0xff9e64, texMandala(), 0);
        await H.tw(460, p => {
          sun.holder.position.y = 1.0 + p * 3.4;
          sun.setOpacity(0.92, p * 3.2);
          sunRing.mesh.position.copy(sun.holder.position); sunRing.mesh.rotation.z = p * 3;
          c1.mat.uniforms.uT.value = p * 2.5; c1.mat.uniforms.uA.value = p;
          c2.mat.uniforms.uT.value = p * 2.5 + 1.5; c2.mat.uniforms.uA.value = p * 0.85;
          disc.mat.opacity = p * 0.9; disc.mesh.rotation.z = p * 1.8;
        }, H.easeOut);
        doHit();
        H.flash('#ff9e6414');
        flashLight(ctr, '#ffb703', 3.0, 560);
        const pils = als.map(a => makePillar(grp, sol(a), 0.82, 5.8, 0xffb703, 0.65, 0xff4d8d));
        const wave = makeRing(grp, ctr, 0.7, 0.075, 0xff4d8d, 0.95);
        const spk = spawnSparkles(grp, ctr.clone().setY(1.3), n2(20, 32), [0xffb703, 0xff4d8d, 0xffd166], { star: 1, spread: 4.6, up: 4.0, grav: -0.7, sway: 2.0, size: 0.38 });
        let last = 0;
        await H.tw(740, p => {
          const dt = (p - last) * 0.74; last = p;
          sun.setOpacity(0.92 * (1 - p), 3.2 + p * 4.5); sunRing.mat.opacity = 0.9 * (1 - p);
          c1.mat.uniforms.uT.value += dt * 3; c1.mat.uniforms.uA.value = 1 - p;
          c2.mat.uniforms.uT.value += dt * 3; c2.mat.uniforms.uA.value = 0.85 * (1 - p);
          disc.mat.opacity = 0.9 * (1 - p); disc.mesh.rotation.z += dt * 1.4;
          pils.forEach(pl => pl.update(p, 1));
          wave.mesh.scale.setScalar(1 + p * 8.5); wave.mat.opacity = 1 - p;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
  };

  /* ==================== 7. ASTRAÉ (Étoile vive — Or stellaire & Cyan cosmique) ==================== */
  REG.astrae = {
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        const a = H.mouthP(u), b = H.wp(t, 1.15);
        const beam = makeBeam(grp, a, b, 0.2, 0xffb703, 0.94, 0x00c8ff);
        const star = makeCrystal(grp, a, 0.32, 0.52, 0x00c8ff, 0.95);
        const starGlow = makeStarSprite(grp, a, 1.05, 0xffc300, 0.92);
        await H.tw(270, p => {
          star.mesh.position.lerpVectors(a, b, p);
          star.mesh.rotation.y = p * 12; star.mesh.rotation.x = p * 8;
          starGlow.sp.position.copy(star.mesh.position);
          beam.setOpacity(0.94, p * 5);
        }, H.easeIn);
        doHit();
        H.shake(200);
        flashLight(b, '#ffb703', 2.5, 280);
        const r1 = makeRing(grp, sol(t), 0.42, 0.068, 0xffb703, 0.95);
        const r2 = makeRing(grp, b, 0.38, 0.055, 0x00c8ff, 0.92, false);
        const spk = spawnSparkles(grp, b, n2(14, 22), [0xffb703, 0x00c8ff, 0xffe599], { star: 1, spread: 2.4, up: 3.2, size: 0.38 });
        let last = 0;
        await H.tw(360, p => {
          const dt = (p - last) * 0.36; last = p;
          beam.setOpacity(0.94 * (1 - p), 5 + p * 5);
          star.setOpacity(1 - p); starGlow.mat.opacity = 0.92 * (1 - p);
          r1.mesh.scale.setScalar(1 + p * 4.8); r1.mat.opacity = 1 - p;
          r2.mesh.scale.setScalar(1 + p * 4.2); r2.mat.opacity = (1 - p) * 0.9;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); grp._clean(); }
    },

    /* special (Constellation) : plus bas, bloc v252 */

    /* Supernova Cosmique renforcée : sphère stellaire + 3 anneaux astrolabes + 6 rayons convergents -> explosion 6 rayons + météores + piliers */
    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u), als = H.allies(u), ctr = zone(fs);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, ctr);
        u.m.fly = 1;
        H.pose(u, { b: -0.45, r: -1.15, l: -1.15 }, 340);
        const novaPos = new THREE.Vector3(ctr.x, 3.8, ctr.z);
        const disc = makeGroundDisc(grp, ctr, 5.6, 0x00c8ff, texMandala(), 0);
        const core = makeSolarOrb(grp, novaPos, 1.15, 0x00c8ff, 0xffb703, 0.95);
        const astro1 = makeRing(grp, novaPos, 2.5, 0.068, 0xffb703, 0.95, true);
        const astro2 = makeRing(grp, novaPos, 2.0, 0.058, 0x00c8ff, 0.92, false);
        const astro3 = makeRing(grp, novaPos, 1.5, 0.05, 0xffd166, 0.92, false);
        astro2.mesh.rotation.x = Math.PI / 3;
        astro3.mesh.rotation.y = Math.PI / 3;

        // 6 rayons convergents aspirés vers la Supernova pendant l'implosion
        const inBeams = [];
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          const src = new THREE.Vector3(ctr.x + Math.cos(ang) * 5.2, 6.2 + (i % 2) * 2.0, ctr.z + Math.sin(ang) * 4.4);
          inBeams.push(makeBeam(grp, src, novaPos, 0.14, i % 2 ? 0xffb703 : 0x00c8ff, 0, i % 2 ? 0x00c8ff : 0xffd166));
        }

        await H.tw(540, p => {
          u.m.inner.position.y = p * 3.5;
          const sc = p < 0.72 ? 0.35 + p * 1.15 : 1.18 - (p - 0.72) * 3.1;
          core.holder.scale.setScalar(Math.max(0.25, sc));
          core.setOpacity(0.95, p * 5);
          const ringSc = p < 0.72 ? 1.15 - p * 0.2 : Math.max(0.25, 1.0 - (p - 0.72) * 2.6);
          astro1.mesh.scale.setScalar(ringSc); astro1.mesh.rotation.z = p * 6;
          astro2.mesh.scale.setScalar(ringSc); astro2.mesh.rotation.y = p * 8;
          astro3.mesh.scale.setScalar(ringSc); astro3.mesh.rotation.x = p * 9;
          disc.mat.opacity = p * 0.92; disc.mesh.rotation.z = p * 2.6;
          inBeams.forEach(bm => bm.setOpacity(Math.sin(p * Math.PI) * 0.85, p * 6));
        }, H.easeIn);

        // DÉTONATION SUPERNOVA : 6 faisceaux radiaux + pluie de cristaux + triple onde + grands piliers
        doHit();
        H.flash('#00c8ff16');
        H.shake(820);
        fs.forEach(f => H.hopU(f, 1.3, 500));
        flashLight(novaPos, '#00c8ff', 3.6, 620);

        const cross = makeStarSprite(grp, novaPos, 4.4, 0xffc300, 0.96);
        const outBeams = [];
        // Faisceaux vers chaque ennemi + 4 rayons célestes en croix
        fs.forEach((f, i) => {
          outBeams.push(makeBeam(grp, novaPos, H.wp(f, 1.0), 0.22, i % 2 ? 0xffb703 : 0x00c8ff, 0.95, i % 2 ? 0x00c8ff : 0xffd166));
        });
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
          const endP = new THREE.Vector3(ctr.x + Math.cos(ang) * 5.8, 0.2, ctr.z + Math.sin(ang) * 4.8);
          outBeams.push(makeBeam(grp, novaPos, endP, 0.16, i % 2 ? 0x00c8ff : 0xffb703, 0.9, 0xffd166));
        }
        const wave1 = makeRing(grp, ctr, 0.75, 0.1, 0x00c8ff, 0.96, true);
        const wave2 = makeRing(grp, novaPos, 0.65, 0.085, 0xffb703, 0.96, false);
        const wave3 = makeRing(grp, novaPos, 0.65, 0.075, 0x00c8ff, 0.92, false);
        wave3.mesh.rotation.y = Math.PI / 2;
        const pils = fs.map(f => makePillar(grp, sol(f), 1.05, 9.0, 0x00c8ff, 0.78, 0xffc300));
        const allyHeal = als.map(a => makePillar(grp, sol(a), 0.85, 5.4, 0xffb703, 0.68, 0x00c8ff));
        const spk = spawnSparkles(grp, novaPos, n2(28, 44), [0x00c8ff, 0xffb703, 0x90e0ef], { star: 1, spread: 5.8, up: 4.4, grav: 1.8, size: 0.44 });
        let last = 0;
        await H.tw(820, p => {
          const dt = (p - last) * 0.82; last = p;
          u.m.inner.position.y = (1 - Math.min(1, p * 1.4)) * 3.5;
          core.setOpacity(Math.max(0, 1 - p * 2.2), 5 + p * 6);
          astro1.mat.opacity = Math.max(0, 1 - p * 2.5);
          astro2.mat.opacity = Math.max(0, 1 - p * 2.5);
          astro3.mat.opacity = Math.max(0, 1 - p * 2.5);
          disc.mat.opacity = 0.92 * (1 - p); disc.mesh.rotation.z -= dt * 2.4;
          cross.sp.scale.setScalar(4.4 * (1 - p * 0.35)); cross.mat.opacity = 0.96 * (1 - p);
          outBeams.forEach(bm => bm.setOpacity(0.95 * (1 - p), p * 7));
          wave1.mesh.scale.setScalar(1 + p * 10.5); wave1.mat.opacity = 1 - p;
          wave2.mesh.scale.setScalar(1 + p * 9.0); wave2.mat.opacity = 1 - p; wave2.mesh.rotation.z += dt * 3;
          wave3.mesh.scale.setScalar(1 + p * 8.5); wave3.mat.opacity = (1 - p) * 0.9; wave3.mesh.rotation.x += dt * 3;
          pils.forEach(pl => pl.update(p, 1));
          allyHeal.forEach(pl => pl.update(p, 1));
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); u.m.fly = 0; u.m.inner.position.set(0, 0, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
  };

  /* ==================== 8. CLAIRON (Dragonnet héraut — Cuivre doré & Bleu royal) ==================== */
  REG.clairon = {
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        const a = H.mouthP(u), b = H.wp(t, 1.1);
        const waves = [0, 1, 2].map(i => {
          const r = makeRing(grp, a, 0.45 + i * 0.1, 0.068, i % 2 ? 0x3b82f6 : 0xf59e0b, 0.96, false);
          r.mesh.lookAt(b);
          return r;
        });
        await H.tw(310, p => {
          waves.forEach((rg, i) => {
            const q = Math.max(0, Math.min(1, p * 1.25 - i * 0.12));
            rg.mesh.position.lerpVectors(a, b, q);
            rg.mesh.scale.setScalar(0.85 + q * 1.85);
          });
        }, H.lin);
        doHit();
        H.shake(200);
        flashLight(b, '#f59e0b', 2.4, 280);
        const gRing = makeRing(grp, sol(t), 0.45, 0.068, 0x3b82f6, 0.95);
        const spk = spawnSparkles(grp, b, n2(14, 22), [0xf59e0b, 0x3b82f6, 0xfde047], { star: 1, spread: 2.3, up: 3.0, size: 0.38 });
        let last = 0;
        await H.tw(350, p => {
          const dt = (p - last) * 0.35; last = p;
          waves.forEach(rg => { rg.mesh.scale.multiplyScalar(1.03); rg.mat.opacity = 1 - p; });
          gRing.mesh.scale.setScalar(1 + p * 4.8); gRing.mat.opacity = 1 - p;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); grp._clean(); }
    },

    special: async (u, t, ap) => {
      const grp = makeGroup();
      const others = H.allies(u).filter(a => a !== u && !a.dead).sort((a, b) => b.atk - a.atk);
      const hero = others[0] || u;
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.pose(u, { b: -0.42 }, 210);
        H.jaw(u, 1);
        const mouth = H.mouthP(u);
        const sonic = [0, 1, 2].map(i => makeRing(grp, mouth.clone().add(new THREE.Vector3(0, i * 0.35, 0)), 0.45, 0.055, i % 2 ? 0x3b82f6 : 0xf59e0b, 0.95, true));
        await H.tw(310, p => {
          sonic.forEach((rg, i) => {
            const q = Math.max(0, Math.min(1, p * 1.4 - i * 0.2));
            rg.mesh.position.y = mouth.y + q * 3.2;
            rg.mesh.scale.setScalar(0.6 + q * 3.6);
            rg.mat.opacity = (1 - q) * 0.95;
          });
        }, H.easeOut);
        doHit();
        flashLight(H.wp(hero, 1.4), '#f59e0b', 2.5, 400);
        const pil = makePillar(grp, sol(hero), 0.9, 6.2, 0xf59e0b, 0.72, 0x3b82f6);
        const hRing = makeRing(grp, sol(hero), 0.45, 0.065, 0x3b82f6, 0.95);
        const spk = spawnSparkles(grp, H.wp(hero, 1.2), n2(14, 22), [0xf59e0b, 0x3b82f6, 0xfde047], { star: 1, spread: 2.5, up: 3.6, grav: -0.5, size: 0.36 });
        let last = 0;
        await H.tw(560, p => {
          const dt = (p - last) * 0.56; last = p;
          pil.update(p, 1);
          hRing.mesh.scale.setScalar(1 + p * 5.2); hRing.mat.opacity = 1 - p;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.jaw(u, 0); H.pose(u, { b: 0 }, 140); grp._clean(); }
    },

    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u), als = H.allies(u), ctr = zone(fs);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, ctr);
        await H.pose(u, { b: -0.42, r: -0.95, l: -0.95 }, 260);
        H.jaw(u, 1);
        const a = H.mouthP(u), b = ctr.clone().setY(1.4);
        const waves = [0, 1, 2, 3, 4].map(i => {
          const r = makeRing(grp, a, 0.5 + i * 0.1, 0.06, i % 2 ? 0x3b82f6 : 0xf59e0b, 0.95, false);
          r.mesh.lookAt(b);
          return r;
        });
        await H.tw(400, p => {
          waves.forEach((w, i) => {
            const q = Math.max(0, Math.min(1, p * 1.35 - i * 0.08));
            w.mesh.position.lerpVectors(a, b, q);
            w.mesh.scale.setScalar(0.8 + q * 4.0);
          });
        }, H.easeOut);
        doHit();
        H.flash('#f59e0b14');
        H.shake(580);
        fs.forEach(f => H.hopU(f, 1.15, 420));
        flashLight(ctr, '#f59e0b', 3.0, 480);
        const bigRing = makeRing(grp, ctr, 0.7, 0.085, 0xf59e0b, 0.95);
        const aPils = als.map(al => makePillar(grp, sol(al), 0.78, 5.2, 0xf59e0b, 0.62, 0x3b82f6));
        const spk = spawnSparkles(grp, b, n2(18, 28), [0xf59e0b, 0x3b82f6, 0xfde047], { star: 1, spread: 4.0, up: 4.2, size: 0.38 });
        let last = 0;
        await H.tw(640, p => {
          const dt = (p - last) * 0.64; last = p;
          waves.forEach(w => { w.mat.opacity = 0.95 * (1 - p); w.mesh.scale.multiplyScalar(1.012); });
          bigRing.mesh.scale.setScalar(1 + p * 8.5); bigRing.mat.opacity = 1 - p;
          aPils.forEach(pl => pl.update(p, 1));
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.jaw(u, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
  };

  /* ==================== 9. GNOMON (Dragon cadran solaire — Or antique & Cyan temporel) ==================== */
  function makeClockHands(grp, ctr, r, col) {
    const holder = new THREE.Group();
    holder.position.set(ctr.x, 0.14, ctr.z);
    // Aiguille longue effilée en or horloger
    const gLong = new THREE.ConeGeometry(0.11, r * 0.86, 4);
    gLong.rotateX(-Math.PI / 2);
    gLong.scale(1, 0.25, 1);
    gLong.translate(0, 0, -r * 0.43);
    const mLong = normMat(0xffd166, 0.94);
    const hLong = grp._track(new THREE.Mesh(gLong, mLong));

    // Aiguille courte effilée cyan temporel
    const gShort = new THREE.ConeGeometry(0.15, r * 0.56, 4);
    gShort.rotateX(-Math.PI / 2);
    gShort.scale(1, 0.25, 1);
    gShort.translate(0, 0, -r * 0.28);
    const mShort = normMat(col, 0.94);
    const hShort = grp._track(new THREE.Mesh(gShort, mShort));

    // Pivot central doré ciselé
    const hub = grp._track(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.08, 16), mLong));
    holder.add(hLong, hShort, hub);
    grp.add(holder);
    return { holder, hLong, hShort, mLong, mShort };
  }

  REG.gnomon = {
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        const a = H.mouthP(u), b = H.wp(t, 1.15), gT = sol(t);
        const beam = makeBeam(grp, a, b, 0.19, 0xd4a017, 0.95, 0x00b4ff);
        const disc = makeGroundDisc(grp, gT, 2.15, 0x00b4ff, texSundial(), 0.94);
        const hands = makeClockHands(grp, gT, 1.9, 0x00b4ff);
        await H.tw(290, p => {
          disc.mesh.rotation.z = p * 3.5;
          disc.mesh.scale.setScalar(0.5 + p * 0.65);
          hands.hLong.rotation.y = p * Math.PI * 3;
          beam.setOpacity(0.95, p * 5);
        }, H.easeOut);
        doHit();
        H.shake(190);
        flashLight(b, '#d4a017', 2.4, 280);
        const ring = makeRing(grp, gT, 0.45, 0.068, 0xffc300, 0.95);
        const spk = spawnSparkles(grp, b, n2(14, 22), [0xffc300, 0x00b4ff], { star: 1, spread: 2.3, up: 3.1, size: 0.38 });
        let last = 0;
        await H.tw(360, p => {
          const dt = (p - last) * 0.36; last = p;
          beam.setOpacity(0.95 * (1 - p), 5 + p * 5);
          disc.mat.opacity = 0.94 * (1 - p); disc.mesh.rotation.z += dt * 2.5;
          hands.hLong.rotation.y += dt * 4;
          hands.mLong.opacity = 0.94 * (1 - p); hands.mShort.opacity = 0.94 * (1 - p);
          ring.mesh.scale.setScalar(1 + p * 4.8); ring.mat.opacity = 1 - p;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); grp._clean(); }
    },

    /* Accélération Temporelle renforcée : double cadran (sol + horloge verticale en lévitation) + engrenages 3D + grands piliers */
    special: async (u, t, ap) => {
      const grp = makeGroup();
      const als = H.allies(u), ctr = zone(als);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.pose(u, { b: -0.35, r: -0.85, l: -0.85 }, 210);
        const dial = makeGroundDisc(grp, ctr, 4.8, 0xe6a817, texSundial(), 0);
        const hands = makeClockHands(grp, ctr, 4.4, 0x00b4ff);

        // Grand cadran horloger vertical en lévitation derrière les alliés pour une présence 3D immédiate !
        const skyDialPos = new THREE.Vector3(ctr.x, 3.3, ctr.z - 1.6);
        const skyDialGeo = new THREE.PlaneGeometry(5.2, 5.2);
        const skyDialMat = normMat(0x00c8ff, 0, texSundial());
        const skyDial = grp._track(new THREE.Mesh(skyDialGeo, skyDialMat));
        skyDial.position.copy(skyDialPos);
        grp.add(skyDial);
        const gear1 = makeRing(grp, skyDialPos, 2.75, 0.075, 0xffc300, 0, false);
        const gear2 = makeRing(grp, skyDialPos, 2.05, 0.058, 0x00c8ff, 0, false);
        const timeArc = makeSlashArc(grp, ctr.clone().setY(1.6), 4.2, 0xffc300, 0x00c8ff);
        timeArc.mesh.rotation.x = Math.PI / 2;

        await H.tw(420, p => {
          dial.mat.opacity = p * 0.94;
          skyDialMat.opacity = p * 0.88;
          skyDial.rotation.z = -p * 1.4;
          gear1.mat.opacity = p * 0.95; gear1.mesh.rotation.z = p * 3.5;
          gear2.mat.opacity = p * 0.92; gear2.mesh.rotation.z = -p * 5.0;
          hands.hLong.rotation.y = p * Math.PI * 4.0;
          hands.hShort.rotation.y = p * Math.PI * 1.5;
          timeArc.setOpacity(Math.sin(p * Math.PI) * 0.85);
          timeArc.mesh.rotation.z = p * Math.PI * 3.0;
        }, H.easeOut);
        doHit();
        H.flash('#00b4ff14');
        flashLight(ctr, '#00b4ff', 3.0, 520);
        const wave = makeRing(grp, ctr, 0.65, 0.085, 0xffc300, 0.96);
        const pils = als.map(a => makePillar(grp, sol(a), 0.95, 6.2, 0x00b4ff, 0.74, 0xffc300));
        const allyRings = als.map(a => makeRing(grp, sol(a), 1.3, 0.058, 0xffc300, 0.94));
        const spk = spawnSparkles(grp, ctr.clone().setY(1.4), n2(22, 34), [0xffc300, 0x00b4ff, 0x90e0ef], { star: 1, spread: 4.5, up: 4.0, grav: -0.7, size: 0.42 });
        let last = 0;
        await H.tw(680, p => {
          const dt = (p - last) * 0.68; last = p;
          hands.hLong.rotation.y += dt * 4.5;
          dial.mat.opacity = 0.94 * (1 - p);
          skyDialMat.opacity = 0.88 * (1 - p); skyDial.rotation.z -= dt * 1.8;
          gear1.mat.opacity = 0.95 * (1 - p); gear1.mesh.rotation.z += dt * 3.5;
          gear2.mat.opacity = 0.92 * (1 - p); gear2.mesh.rotation.z -= dt * 4.8;
          timeArc.setOpacity(Math.max(0, (1 - p * 2.0) * 0.7));
          hands.mLong.opacity = 0.94 * (1 - p); hands.mShort.opacity = 0.94 * (1 - p);
          wave.mesh.scale.setScalar(1 + p * 7.8); wave.mat.opacity = 1 - p;
          pils.forEach(pl => pl.update(p, 1));
          allyRings.forEach(rg => { rg.mesh.position.y = 0.1 + p * 2.4; rg.mat.opacity = 0.94 * (1 - p); });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    },

    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u), als = H.allies(u);
      const ctr = new THREE.Vector3(0, 0.06, 0), ctrF = zone(fs);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.pose(u, { b: -0.42, r: -1.1, l: -1.1 }, 300);
        const dial = makeGroundDisc(grp, ctr, 6.8, 0xe6a817, texSundial(), 0);
        const hands = makeClockHands(grp, ctr, 6.2, 0x00b4ff);
        hands.hLong.rotation.y = Math.PI * 1.4;
        hands.hShort.rotation.y = -Math.PI * 0.7;
        await H.tw(520, p => {
          dial.mat.opacity = p * 0.94;
          const ease = 1 - Math.pow(1 - p, 2.5);
          hands.hLong.rotation.y = Math.PI * 1.4 * (1 - ease);
          hands.hShort.rotation.y = -Math.PI * 0.7 * (1 - ease);
        }, H.lin);
        doHit();
        H.flash('#e6a81714');
        H.shake(680);
        fs.forEach(f => H.hopU(f, 1.2, 440));
        flashLight(ctrF, '#e6a817', 3.0, 540);
        const fPils = fs.map(f => makePillar(grp, sol(f), 0.92, 8.2, 0xe6a817, 0.74, 0xffe599));
        const aPils = als.map(a => makePillar(grp, sol(a), 0.8, 5.4, 0x00b4ff, 0.65, 0x90e0ef));
        const wave = makeRing(grp, ctr, 0.9, 0.08, 0xe6a817, 0.95);
        const spk = spawnSparkles(grp, ctrF.clone().setY(1.3), n2(20, 32), [0xffc300, 0x00b4ff], { star: 1, spread: 4.8, up: 4.4, size: 0.38 });
        let last = 0;
        await H.tw(740, p => {
          const dt = (p - last) * 0.74; last = p;
          dial.mat.opacity = 0.94 * (1 - p);
          hands.mLong.opacity = 0.96 * (1 - p); hands.mShort.opacity = 0.96 * (1 - p);
          wave.mesh.scale.setScalar(1 + p * 8.5); wave.mat.opacity = 1 - p;
          fPils.forEach(pl => pl.update(p, 1));
          aPils.forEach(pl => pl.update(p, 1));
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
  };

  /* ==================== 10. SOLARION (Lame du zénith — Épée céleste colossale en or & cyan) ==================== */
  function makeZenithSword(grp, pos) {
    const holder = new THREE.Group();
    holder.position.copy(pos);

    // Lame effilée biseautée à 4 facettes en shader Fresnel or/cyan (pointe vers le bas -Y)
    const bladeGeo = new THREE.ConeGeometry(0.46, 5.4, 4);
    bladeGeo.rotateX(Math.PI);
    bladeGeo.scale(1.0, 1.0, 0.24);
    bladeGeo.translate(0, -2.7, 0);
    const bladeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uC1: { value: new THREE.Color(0xffb703) },
        uC2: { value: new THREE.Color(0x5be0ff) },
        uA: { value: 0 },
        uT: { value: 0 }
      },
      vertexShader: `
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uC1, uC2; uniform float uA, uT;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main() {
          float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.55);
          float pulse = 0.5 + 0.5 * sin(vUv.y * 18.0 - uT * 9.0);
          vec3 col = mix(uC1, uC2, fres * 0.55 + pulse * 0.25);
          float a = (0.48 + 0.52 * fres) * uA;
          if (a < 0.02) discard;
          gl_FragColor = vec4(col, a);
        }`
    });
    const blade = grp._track(new THREE.Mesh(bladeGeo, bladeMat));
    const bladeEdgesMat = new THREE.LineBasicMaterial({ color: 0xffe89e, transparent: true, opacity: 0 });
    const bladeEdges = grp._track(new THREE.LineSegments(new THREE.EdgesGeometry(bladeGeo), bladeEdgesMat));
    blade.add(bladeEdges);

    // Nervure lumineuse centrale gravée
    const fullerGeo = new THREE.BoxGeometry(0.08, 4.1, 0.14);
    fullerGeo.translate(0, -2.1, 0);
    const fullerMat = normMat(0x5be0ff, 0);
    const fuller = grp._track(new THREE.Mesh(fullerGeo, fullerMat));

    // Garde ailée sculptée en or bruni
    const goldMat = normMat(0xe6a817, 0);
    const guardGeo = new THREE.BoxGeometry(2.1, 0.24, 0.28);
    const guard = grp._track(new THREE.Mesh(guardGeo, goldMat));
    const guardEdgesMat = new THREE.LineBasicMaterial({ color: 0xffe89e, transparent: true, opacity: 0 });
    guard.add(grp._track(new THREE.LineSegments(new THREE.EdgesGeometry(guardGeo), guardEdgesMat)));
    // 2 ailes latérales pointées vers le bas sur la garde
    [-1, 1].forEach(s => {
      const wingGeo = new THREE.ConeGeometry(0.22, 0.85, 4);
      wingGeo.rotateZ(s * 0.95);
      wingGeo.scale(1, 1, 0.35);
      const wing = grp._track(new THREE.Mesh(wingGeo, goldMat));
      wing.position.set(s * 1.15, -0.18, 0);
      guard.add(wing);
    });

    // Gemme cyan facettée au cœur de la garde
    const gem = makeCrystal(grp, new THREE.Vector3(0, 0, 0), 0.24, 0.34, 0x5be0ff, 0);
    holder.add(gem.mesh);

    // Poignée + pommeau doré
    const gripGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.15, 8);
    gripGeo.translate(0, 0.65, 0);
    const grip = grp._track(new THREE.Mesh(gripGeo, goldMat));
    const pommel = makeCrystal(grp, new THREE.Vector3(0, 1.38, 0), 0.22, 0.28, 0xffc300, 0);
    holder.add(pommel.mesh);

    holder.add(blade, fuller, guard, grip);
    grp.add(holder);
    return {
      holder,
      setOpacity(v, t = 0) {
        bladeMat.uniforms.uA.value = v * 0.92;
        bladeMat.uniforms.uT.value = t;
        bladeEdgesMat.opacity = v * 0.96;
        fullerMat.opacity = v * 0.88;
        goldMat.opacity = v * 0.94;
        guardEdgesMat.opacity = v * 0.92;
        gem.setOpacity(v);
        pommel.setOpacity(v);
      }
    };
  }

  function makeSlashArc(grp, pos, r, col1, col2) {
    const geo = new THREE.RingGeometry(r * 0.56, r, 36, 1, -Math.PI * 0.42, Math.PI * 0.84);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uC1: { value: new THREE.Color(col1) },
        uC2: { value: new THREE.Color(col2) },
        uA: { value: 0 }
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 uC1, uC2; uniform float uA; varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float rr = length(p);
          float edge = smoothstep(0.56, 0.78, rr) * smoothstep(1.0, 0.95, rr);
          float ang = atan(p.y, p.x);
          float taper = smoothstep(1.32, 0.1, abs(ang));
          vec3 col = mix(uC1, uC2, smoothstep(0.68, 0.96, rr));
          float a = edge * taper * uA;
          if (a < 0.02) discard;
          gl_FragColor = vec4(col, a);
        }`
    });
    const mesh = grp._track(new THREE.Mesh(geo, mat));
    mesh.position.copy(pos);
    grp.add(mesh);
    return { mesh, mat, setOpacity(v) { mat.uniforms.uA.value = v; } };
  }

  REG.solarion = {
    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u), ctr = zone(fs);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, ctr);
        u.m.fly = 1;
        H.pose(u, { b: -0.45, r: -1.15, l: -1.15 }, 300);

        const disc = makeGroundDisc(grp, ctr, 4.8, 0xffb703, texMandala(), 0);
        const skyAnchor = new THREE.Vector3(ctr.x, 7.6, ctr.z);
        const sword = makeZenithSword(grp, skyAnchor);
        sword.holder.scale.setScalar(0.2);
        const seal1 = makeRing(grp, new THREE.Vector3(ctr.x, 6.8, ctr.z), 1.9, 0.055, 0xffc300, 0, true);
        const seal2 = makeRing(grp, new THREE.Vector3(ctr.x, 6.2, ctr.z), 1.35, 0.045, 0x5be0ff, 0, true);

        // Phase 1 : Matérialisation de la Lame du Zénith dans les airs + armement du coup
        await H.tw(480, p => {
          u.m.inner.position.y = p * 3.2;
          const sc = 0.2 + p * 0.95;
          sword.holder.scale.setScalar(sc);
          sword.holder.rotation.y = p * 2.2;
          sword.holder.rotation.z = -p * 0.42;
          sword.setOpacity(p, p * 3);
          seal1.mat.opacity = p * 0.9; seal1.mesh.rotation.z = p * 3;
          seal2.mat.opacity = p * 0.85; seal2.mesh.rotation.z = -p * 4.5;
          disc.mat.opacity = p * 0.9; disc.mesh.rotation.z = p * 1.8;
        }, H.easeOut);

        // Phase 2 : Grand coup tranchant zénithal qui s'abat sur le camp ennemi !
        H.jaw(u, 1);
        const slash = makeSlashArc(grp, ctr.clone().setY(2.2), 4.6, 0xffb703, 0x5be0ff);
        slash.mesh.rotation.y = Math.atan2(H.upos(u).x - ctr.x, H.upos(u).z - ctr.z);
        await H.tw(240, p => {
          const q = p * p;
          sword.holder.position.y = 7.6 - q * 3.1;
          sword.holder.rotation.z = -0.42 + q * 1.55;
          sword.setOpacity(1, 3 + p * 4);
          slash.setOpacity(Math.sin(p * Math.PI) * 0.95);
          slash.mesh.rotation.z = -0.6 + q * 1.35;
          if (p > 0.62 && !hit) {
            doHit();
            H.flash('#ffb70316');
            H.shake(760);
            fs.forEach(f => H.hopU(f, 1.25, 480));
            flashLight(ctr, '#ffd166', 3.4, 540);
          }
        }, H.lin);
        doHit();

        // Phase 3 : Onde de choc dorée + fissure lumineuse + dissipation noble de la lame
        const wave1 = makeRing(grp, ctr, 0.7, 0.09, 0xffb703, 0.96);
        const wave2 = makeRing(grp, ctr, 0.55, 0.07, 0x5be0ff, 0.92);
        const foeRings = fs.map(f => makeRing(grp, sol(f), 0.42, 0.055, 0xffc300, 0.92));
        const spk = spawnSparkles(grp, ctr.clone().setY(1.4), n2(24, 38), [0xffc300, 0x5be0ff, 0xffe599], { star: 1, spread: 4.8, up: 4.6, size: 0.4 });
        let last = 0;
        await H.tw(680, p => {
          const dt = (p - last) * 0.68; last = p;
          u.m.inner.position.y = (1 - Math.min(1, p * 1.4)) * 3.2;
          sword.setOpacity(1 - p, 7 + p * 4);
          slash.setOpacity(Math.max(0, (1 - p * 2.2) * 0.85));
          seal1.mat.opacity = 0.9 * (1 - p); seal1.mesh.scale.setScalar(1 + p * 0.8);
          seal2.mat.opacity = 0.85 * (1 - p); seal2.mesh.scale.setScalar(1 + p * 1.1);
          disc.mat.opacity = 0.9 * (1 - p); disc.mesh.rotation.z += dt * 1.6;
          wave1.mesh.scale.setScalar(1 + p * 9.5); wave1.mat.opacity = 1 - p;
          wave2.mesh.scale.setScalar(1 + p * 7.8); wave2.mat.opacity = (1 - p) * 0.9;
          foeRings.forEach(rg => { rg.mesh.scale.setScalar(1 + p * 4.5); rg.mat.opacity = 1 - p; });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.jaw(u, 0); u.m.fly = 0; u.m.inner.position.set(0, 0, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
  };

  /* ==================== v252 : LES 7 ATTAQUES SORTIES DE L'ANCIEN SYSTÈME ====================
     Auréa (base, spéciale, ultime), Solarion (base, spéciale), Prisme (ultime), Astraé (spéciale).
     Le coup (ap) tombe au même instant qu'avant, aucune n'est plus longue : la fin des effets est détachée (suite). */
  const vOrig = (id, k, u) => (ORIG[id] && ORIG[id][k]) || defaut(u, k);
  const autres = u => H.allies(u).filter(a => a !== u && !a.dead && a.m);
  const vivants = l => (l || []).filter(x => x && !x.dead && x.m);
  const cote = u => { try { return H.side(u) || 1; } catch (e) { return 1; } };

  /* chevrons dorés qui montent au-dessus d'un allié : « sa jauge avance » */
  function chevrons(g, x, retard = 0) {
    const S = sol(x), k = tailleU(x);
    const c = makeImg(g, texChevron(), new THREE.Vector3(S.x, 1.5 * k, S.z), 1.25 * k, 0, true);
    return p => {
      const q = (p - retard) / (1 - retard);
      if (q <= 0) return;
      c.sp.position.y = (1.4 + q * 1.3) * k;
      c.mat.opacity = q < 0.2 ? q / 0.2 : q < 0.6 ? 1 : Math.max(0, 1 - (q - 0.6) / 0.4);
    };
  }

  /* plumes d'or qui volettent */
  function plumes(g, center, n, o = {}) {
    const L = [];
    for (let i = 0; i < n; i++) {
      const e = o.etale || 1.6;
      const im = makeImg(g, texPlume(), new THREE.Vector3(center.x + rs() * e, center.y + R(-0.3, 0.9), center.z + rs() * e * 0.6), R(0.6, 1.0) * (o.taille || 1), 0);
      L.push({ im, vx: (o.vx || 0) + rs() * 1.2, vy: R(0.6, 1.8) * (o.up === undefined ? 1 : o.up), vz: rs() * 0.8, w: R(-3, 3), r: R(0, 6.28), ph: R(0, 6.28) });
    }
    return (p, dt) => {
      const f = p < 0.15 ? p / 0.15 : Math.min(1, Math.max(0, 1 - (p - 0.5) / 0.5));
      L.forEach(q => {
        q.vy -= 2.2 * dt;
        q.im.sp.position.x += (q.vx + Math.sin(p * 9 + q.ph) * 0.9) * dt;
        q.im.sp.position.y = Math.max(0.15, q.im.sp.position.y + q.vy * dt);
        q.im.sp.position.z += q.vz * dt;
        q.r += q.w * dt; q.im.mat.rotation = q.r; q.im.mat.opacity = f;
      });
    };
  }

  /* Ruban de vent : tube qui ondule le long d'une courbe ; la « tête » file de 0 à 1 (t), le corps suit et s'efface */
  function makeRuban(grp, pts, larg, col1, col2) {
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, larg, 5, false);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uC1: { value: new THREE.Color(col1) }, uC2: { value: new THREE.Color(col2) }, uA: { value: 0 }, uT: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 uC1, uC2; uniform float uA, uT; varying vec2 vUv;
        void main() {
          float d = uT - vUv.x;
          float corps = smoothstep(-0.02, 0.03, d) * (1.0 - smoothstep(0.25, 0.62, d));
          float stries = 0.72 + 0.28 * sin(vUv.x * 60.0 - uT * 30.0 + vUv.y * 6.28);
          float a = corps * stries * uA;
          if (a < 0.02) discard;
          gl_FragColor = vec4(mix(uC2, uC1, smoothstep(0.0, 0.4, d)), a);
        }`
    });
    const mesh = grp._track(new THREE.Mesh(geo, mat));
    grp.add(mesh);
    return { mesh, mat, set(v, t) { mat.uniforms.uA.value = v; mat.uniforms.uT.value = t; } };
  }

  /* Éventail de rayons (additif, fondu vers les pointes) autour d'un soleil, dans le plan de l'écran */
  function makeRayons(grp, pos, len, col, n = 9) {
    const v = [], c = [];
    for (let i = 0; i < n; i++) {
      const a = -0.2 + (i / (n - 1)) * (Math.PI + 0.4), w = 0.06 + (i % 2) * 0.05;
      v.push(0, 0, 0, Math.cos(a - w) * len, Math.sin(a - w) * len, 0, Math.cos(a + w) * len, Math.sin(a + w) * len, 0);
      c.push(1, 1, 1, 0, 0, 0, 0, 0, 0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const mat = addMat(col, 0);
    mat.vertexColors = true;
    const mesh = grp._track(new THREE.Mesh(geo, mat));
    mesh.position.copy(pos);
    grp.add(mesh);
    return { mesh, mat, set(o, rot) { mat.opacity = o; mesh.rotation.z = (rot || 0) * 0.22; } };
  }

  /* Trait de constellation : ligne épaisse qui se tire de A vers B */
  function makeLien(grp, A, B, col) {
    const dir = new THREE.Vector3().subVectors(B, A), len = Math.max(0.05, dir.length());
    const holder = new THREE.Group();
    holder.position.copy(A);
    const g1 = new THREE.CylinderGeometry(0.075, 0.075, len, 6, 1, true); g1.translate(0, len / 2, 0);
    const g2 = new THREE.CylinderGeometry(0.22, 0.22, len, 6, 1, true); g2.translate(0, len / 2, 0);
    const m1 = normMat(col, 0), m2 = addMat(col, 0);
    holder.add(grp._track(new THREE.Mesh(g1, m1)), grp._track(new THREE.Mesh(g2, m2)));
    holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    holder.scale.y = 0.001;
    grp.add(holder);
    return { holder, set(q, o) { holder.scale.y = Math.max(0.001, q); m1.opacity = q > 0 ? o : 0; m2.opacity = q > 0 ? o * 0.45 : 0; } };
  }

  /* Arc-en-ciel : six demi-anneaux pleins, couleurs franches */
  function makeArcEnCiel(grp, pos, r, haut) {
    const holder = new THREE.Group();
    holder.position.copy(pos);
    const mats = RAINBOW.map((c, i) => {
      const m = normMat(c, 0);
      holder.add(grp._track(new THREE.Mesh(new THREE.TorusGeometry(Math.max(0.6, r - i * 0.3), 0.155, 6, 40, Math.PI), m)));
      return m;
    });
    grp.add(holder);
    const ky = haut / r;
    return { holder, set(o, grow) { mats.forEach(m => { m.opacity = o * 0.94; }); holder.scale.set(1, ky * (0.2 + 0.8 * grow), 1); } };
  }

  /* -------------------- AURÉA (Messagère de l'aube — rose d'aurore & or) -------------------- */
  REG.aurea = {
    teinte: '#2a1650',
    /* Rayon : trait d'aube rose et or qui s'allonge, trois anneaux qui filent le long, plumes à l'impact ;
       un double chevron doré sur chaque autre allié (ils gagnent de la jauge) */
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        H.jaw(u, 1);
        const a = H.mouthP(u), b = H.wp(t, 1.15);
        const sun = makeGlow(grp, a, 1.2, 0xffb23e, 0.9);
        const beam = makeBeam(grp, a, b, 0.17, 0xff5fa2, 0, 0xffc233);
        beam.holder.scale.y = 0.02;
        const an = [0, 1, 2].map(i => { const r = makeRing(grp, a, 0.36, 0.05, i % 2 ? 0xffc233 : 0xff5fa2, 0, false); r.mesh.lookAt(b); return r; });
        await H.tw(290, p => {
          beam.holder.scale.y = Math.min(1, 0.02 + p * 1.7);
          beam.setOpacity(0.95, p * 5);
          sun.sp.scale.setScalar(1.2 + p * 1.1);
          an.forEach((r, i) => {
            const f = p * 1.5 - i * 0.2;
            r.mesh.position.lerpVectors(a, b, Math.max(0, Math.min(1, f)));
            r.mesh.scale.setScalar(0.7 + Math.max(0, f) * 0.9);
            r.mat.opacity = f > 0 && f < 1 ? 0.95 : 0;
          });
        }, H.lin);
        doHit();
        H.shake(180);
        flashLight(b, '#ff8fb8', 2.4, 280);
        const al = autres(u);
        suite(640, g => {
          const pl = plumes(g, b, n2(4, 7), { etale: 1.2 });
          const ch = al.map((x, i) => chevrons(g, x, i * 0.08));
          return (p, dt) => { pl(p, dt); ch.forEach(f => f(p)); };
        });
        await H.tw(200, p => {
          beam.setOpacity(0.95 * (1 - p), 5 + p * 3); sun.mat.opacity = 0.9 * (1 - p);
          an.forEach(r => { r.mat.opacity = 0; });
        }, H.easeOut);
      } finally { doHit(); H.jaw(u, 0); grp._clean(); }
    },

    /* Vent d'aurore : des rubans de vent rose et or soufflent de derrière Auréa à travers ses alliés, plumes emportées,
       lueur d'aube derrière le camp, chevrons dorés sur chaque allié qui prend de l'avance */
    special: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        const al = autres(u), tous = vivants(H.allies(u)), ctr = zone(tous.length ? tous : [u]), s = cote(u);
        H.pose(u, { b: -0.32, r: -1.0, l: -1.0 }, 200);
        const aube = makeGlow(grp, new THREE.Vector3(ctr.x + s * 5.0, 2.4, ctr.z - 2.4), 8, 0xff9e4a, 0);
        const rub = [], nR = n2(4, 6);
        for (let i = 0; i < nR; i++) {
          const z = ctr.z + (i / (nR - 1) - 0.5) * 5.4, y = 0.9 + (i % 3) * 0.8, ph = i * 1.3, pts = [];
          for (let j = 0; j <= 6; j++) {
            const f = j / 6;
            pts.push(new THREE.Vector3(ctr.x + s * (6.5 - f * 12.5), y + Math.sin(f * 7.5 + ph) * 0.7 + f * f * 1.1, z + Math.cos(f * 5 + ph) * 0.7));
          }
          rub.push({ r: makeRuban(grp, pts, 0.11 + (i % 2) * 0.05, i % 2 ? 0xff7ab8 : 0xffb21e, 0xfff0b8), d: i * 0.07 });
        }
        await H.tw(380, p => {
          aube.mat.opacity = p * 0.75;
          rub.forEach(o => o.r.set(0.95, Math.max(0, p * 0.8 - o.d)));
        }, H.lin);
        doHit();
        flashLight(ctr, '#ffb21e', 2.2, 380);
        suite(720, g => {
          const pl = plumes(g, ctr.clone().setY(1.7), n2(6, 10), { etale: 3.4, vx: -s * 4.5, up: 0.5 });
          const ch = al.map((x, i) => chevrons(g, x, i * 0.07));
          return (p, dt) => { pl(p, dt); ch.forEach(f => f(p)); };
        });
        await H.tw(300, p => {
          aube.mat.opacity = 0.75 * (1 - p);
          rub.forEach(o => o.r.set(0.95 * (1 - p * 0.5), Math.max(0, 0.8 - o.d) + p * 0.85));
        }, H.lin);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    },

    /* Premier jour : le premier soleil se lève derrière le camp adverse (disque, rayons, halo), puis une colonne
       d'aube tombe sur chaque adversaire ; plumes autour d'Auréa (elle rejoue) */
    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = vivants(H.foes(u)), ctr = zone(fs.length ? fs : [t]);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        cadre(fs);
        await H.faceTo(u, ctr);
        H.pose(u, { b: -0.42, r: -1.1, l: -1.1 }, 260);
        H.jaw(u, 1);
        const SP = new THREE.Vector3(ctr.x, -1.8, ctr.z - 3.4);
        const halo = makeGlow(grp, SP, 15, 0xff7a3d, 0);
        const rays = makeRayons(grp, SP, 9.5, 0xffc233);
        const sun = makeImg(grp, texSoleil(), SP, 6.2, 1);
        const pool = makePool(grp, ctr, 13, 0xff9e4a, 0);
        await H.tw(400, p => {
          const e = 1 - Math.pow(1 - p, 2), y = -1.8 + e * 5.2;
          sun.sp.position.y = y; halo.sp.position.y = y; rays.mesh.position.y = y;
          sun.mat.rotation = p * 0.5;
          halo.mat.opacity = p * 0.85;
          rays.set(Math.max(0, p - 0.3) * 0.9, p * 0.8);
          pool.mat.opacity = p * 0.5;
        }, H.lin);
        doHit();
        H.flash('#ffb21e14');
        H.shake(560);
        fs.forEach(f => H.hopU(f, 1.15, 420));
        flashLight(ctr, '#ffb21e', 3.0, 500);
        const pils = fs.map(f => makePillar(grp, sol(f), 0.85, 6.5, 0xff8a3d, 0.8, 0xffd23e));
        const wave = makeFlatRing(grp, ctr, 1.0, '#ffb21e', '#c2410c', 0.95);
        const P0 = H.wp(u, 1.6);
        suite(680, g => plumes(g, P0, n2(5, 8), { etale: 1.6, up: 1.4 }));
        await H.tw(520, p => {
          sun.mat.rotation = 0.5 + p * 0.3;
          const s = 6.2 * (1 + p * 0.22); sun.sp.scale.set(s, s, 1); sun.mat.opacity = 1 - p * p;
          halo.mat.opacity = 0.85 * (1 - p); rays.set(0.63 * (1 - p), 0.8 + p * 0.5);
          pool.mat.opacity = 0.5 * (1 - p);
          pils.forEach(pl => pl.update(p, 1));
          wave.mesh.scale.setScalar(1 + p * 6.5); wave.opacity = 0.95 * (1 - p);
        }, H.easeOut);
      } finally { doHit(); H.jaw(u, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
  };

  /* -------------------- SOLARION : base et spéciale -------------------- */
  /* Taille : il va au contact comme avant (même animation, même instant du coup) ; au coup, deux croissants de lame
     (or, puis cyan) barrent la cible, étincelles, et un écu de lumière passe sur lui (sa protection) */
  function taille(u, t) {
    const P = H.wp(t, 1.35), k = tailleU(t), cam = H.T3().camera.position.clone();
    const vers = new THREE.Vector3().subVectors(cam, P).setY(0).normalize();
    const U = sol(u), ku = tailleU(u);
    H.shake(200);
    flashLight(P, '#ffc233', 2.4, 260);
    suite(470, g => {
      const holder = new THREE.Group();
      holder.position.copy(P).addScaledVector(vers, 1.0 * k);
      holder.lookAt(cam);
      g.add(holder);
      const s1 = makeSlashArc(g, new THREE.Vector3(), 2.5 * k, 0xffb703, 0xfff1b8);
      const s2 = makeSlashArc(g, new THREE.Vector3(), 2.0 * k, 0x22b8ff, 0xeafcff);
      [s1, s2].forEach(s => { holder.add(s.mesh); s.mesh.position.set(0, 0, 0); s.mesh.renderOrder = 4; s.mat.depthTest = false; });
      const dome = makeDome(g, U, 1.5 * ku, 0xffb703, 0);
      const spk = spawnSparkles(g, P, n2(8, 14), [0xffc233, 0x22b8ff, 0xfff1b8], { star: 1, spread: 2.4, up: 2.6, size: 0.3 });
      return (p, dt) => {
        const e = 1 - Math.pow(1 - Math.min(1, p * 2.4), 2);
        s1.mesh.rotation.z = 2.5 - e * 2.0; s1.setOpacity(p < 0.5 ? 1 : Math.max(0, 1 - (p - 0.5) / 0.5));
        s2.mesh.rotation.z = -0.6 + e * 1.8; s2.setOpacity(p < 0.4 ? 0.95 : Math.max(0, 0.95 * (1 - (p - 0.4) / 0.6)));
        dome.setOpacity(Math.sin(Math.min(1, p * 1.3) * Math.PI) * 0.95);
        spk.step(dt, p);
      };
    });
  }
  REG.solarion.basic = async (u, t, ap) => {
    let fait = false;
    const ap2 = function () {
      const r = ap.apply(this, arguments);
      if (!fait) { fait = true; try { taille(u, t); } catch (e) { console.error('LumiereMoteur taille', e); } }
      return r;
    };
    return vOrig('solarion', 'basic', u)(u, t, ap2);
  };

  /* Serment : le sceau du serment s'allume sous lui, l'épée de lumière paraît au-dessus de sa tête, file vers la
     cible et s'y plante ; onde or et cyan, colonne ; puis l'écu de lumière se referme sur lui (provocation) et le soigne */
  REG.solarion.special = async (u, t, ap) => {
    const grp = makeGroup();
    let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
    try {
      await H.faceTo(u, H.upos(t));
      const U = sol(u), T = sol(t), ku = tailleU(u);
      H.pose(u, { b: -0.4, r: -0.9, l: -0.9 }, 240);
      const sceau = makeGroundDisc(grp, U, 2.6 * ku, 0xffb703, texMandala(), 0);
      const haut = new THREE.Vector3(U.x, 5.4 * ku, U.z);
      const epee = makeZenithSword(grp, haut);
      epee.holder.scale.setScalar(0.1);
      const lueur = makeGlow(grp, haut, 5, 0xffc233, 0);
      await H.tw(340, p => {
        sceau.mat.opacity = p * 0.95; sceau.mesh.rotation.z = p * 1.6;
        epee.holder.scale.setScalar(0.1 + p * 0.5); epee.holder.rotation.y = p * 3.1; epee.setOpacity(p, p * 3);
        lueur.mat.opacity = p * 0.7;
      }, H.easeOut);
      H.jaw(u, 1);
      const a0 = haut.clone(), a1 = new THREE.Vector3(T.x, 6.3, T.z);
      await H.tw(380, p => {
        const q = Math.min(1, p / 0.6), d = Math.max(0, (p - 0.6) / 0.4);
        epee.holder.position.lerpVectors(a0, a1, q * q * (3 - 2 * q));
        epee.holder.position.y -= d * d * 3.4;
        epee.holder.rotation.y = 3.1 + p * 4; epee.setOpacity(1, 3 + p * 5);
        lueur.sp.position.copy(epee.holder.position);
        sceau.mesh.rotation.z = 1.6 + p * 1.2;
      }, H.lin);
      doHit();
      H.flash('#ffc23314');
      H.shake(420);
      H.hopU(t, 1.15, 380);
      flashLight(H.wp(t, 1.2), '#ffc233', 2.8, 380);
      const onde = makeFlatRing(grp, T, 0.8, '#ffb703', '#a04a00', 0.95), onde2 = makeFlatRing(grp, T, 0.55, '#22b8ff', '#0b5ea8', 0.9);
      const pil = makePillar(grp, T, 0.8, 6.0, 0xffb703, 0.8, 0xfff1b8);
      const dome = makeDome(grp, U, 1.7 * ku, 0xffb703, 0);
      const soin = spawnSparkles(grp, H.wp(u, 1.0), n2(8, 14), [0xffd23e, 0x7ef0a0, 0xfff1b8], { star: 1, spread: 1.8, up: 2.6, grav: -0.6, size: 0.3 });
      let last = 0;
      await H.tw(780, p => {
        const dt = (p - last) * 0.78; last = p;
        epee.setOpacity(Math.max(0, 1 - p * 1.6), 8 + p * 3); lueur.mat.opacity = 0.7 * Math.max(0, 1 - p * 2);
        onde.mesh.scale.setScalar(1 + p * 5.5); onde.opacity = 0.95 * (1 - p);
        onde2.mesh.scale.setScalar(1 + p * 4.2); onde2.opacity = 0.9 * (1 - p);
        pil.update(p, 1);
        sceau.mat.opacity = 0.95 * (1 - p); sceau.mesh.rotation.z += dt * 1.5;
        dome.setOpacity(Math.sin(Math.min(1, p * 1.25) * Math.PI) * 0.95); dome.mesh.rotation.y += dt * 2;
        soin.step(dt, p);
      }, H.easeOut);
    } finally { doHit(); H.jaw(u, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
  };

  /* -------------------- PRISME : ultime « Spectre total » -------------------- */
  /* Un grand prisme se forme en l'air entre Prisme et ses adversaires ; il y envoie un rayon de lumière blanche ;
     le prisme la décompose en six rayons de couleur qui balaient le sol jusqu'aux adversaires (le coup tombe quand
     ils sont posés) ; un arc-en-ciel se lève sur le camp adverse, le prisme vole en éclats de couleur */
  REG.prisme.ult = async (u, t, ap) => {
    const grp = makeGroup();
    const fs = vivants(H.foes(u)), ctr = zone(fs.length ? fs : [t]);
    let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
    try {
      cadre(fs);
      await H.faceTo(u, ctr);
      u.m.fly = 1;
      H.pose(u, { b: -0.4, r: -1.05, l: -1.05 }, 300);
      const U = H.upos(u);
      const PP = new THREE.Vector3(U.x + (ctr.x - U.x) * 0.55, 4.6, (U.z + ctr.z) / 2 - 0.8);
      const prism = makeCrystal(grp, PP, 0.05, 0.1, 0x7ad7ff, 0.95);
      const coeur = makeGlow(grp, PP, 2, 0xffffff, 0);
      const sat = RAINBOW.map((c, i) => ({ c: makeCrystal(grp, PP, 0.2, 0.42, c, 0), a: i * Math.PI / 3 }));
      const tourne = (a0, e) => sat.forEach(s => {
        const a = s.a + a0;
        s.c.mesh.position.set(PP.x + Math.cos(a) * 2.2 * e, PP.y + Math.sin(a * 2) * 0.4, PP.z + Math.sin(a) * 1.1 * e);
        s.c.mesh.rotation.y = a * 2;
      });
      await H.tw(420, p => {
        u.m.inner.position.y = p * 2.4;
        const e = 1 - Math.pow(1 - p, 2);
        prism.mesh.scale.set(1.05 * e + 0.01, 2.1 * e + 0.01, 1.05 * e + 0.01); prism.mesh.rotation.y = p * 3;
        tourne(p * 4, e); sat.forEach(s => s.c.setOpacity(p));
      }, H.lin);
      H.jaw(u, 1);
      const blanc = makeBeam(grp, H.mouthP(u), PP, 0.14, 0xffe9a8, 0, 0xffffff);
      blanc.holder.scale.y = 0.02;
      await H.tw(320, p => {
        blanc.holder.scale.y = Math.min(1, 0.02 + p * 2.2); blanc.setOpacity(0.95, p * 5);
        coeur.mat.opacity = p * 0.9; coeur.sp.scale.setScalar(2 + p * 2.4);
        prism.mesh.rotation.y = 3 + p * 5;
        tourne(4 + p * 5, 1);
      }, H.lin);
      const fan = RAINBOW.map((c, i) => {
        const f = fs.length ? fs[i % fs.length] : null;
        const B = f ? H.wp(f, 1.0) : ctr.clone().setY(1);
        const A0 = new THREE.Vector3(B.x + (PP.x - B.x) * 0.6, 0.15, B.z + 2.6 + (i - 2.5) * 0.4);
        const bm = makeBeam(grp, PP, B, 0.19, c, 0, 0xffffff);
        return { bm, A0, B, len: Math.max(0.05, PP.distanceTo(B)), d: i * 0.1 };
      });
      const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), cur = new THREE.Vector3();
      const vise = (o, q) => {
        cur.lerpVectors(o.A0, o.B, q); dir.subVectors(cur, PP);
        o.bm.holder.scale.y = dir.length() / o.len;
        o.bm.holder.quaternion.setFromUnitVectors(up, dir.normalize());
      };
      await H.tw(460, p => {
        blanc.setOpacity(0.95, 5 + p * 6); prism.mesh.rotation.y = 8 + p * 7;
        coeur.sp.scale.setScalar(4.4 + Math.sin(p * 20) * 0.4);
        fan.forEach(o => {
          const q = Math.max(0, Math.min(1, (p - o.d) / 0.42));
          if (q <= 0) return;
          vise(o, q * q * (3 - 2 * q)); o.bm.setOpacity(0.96, p * 7);
        });
        tourne(9 + p * 6, 1);
      }, H.lin);
      doHit();
      H.flash('#c724b114');
      H.shake(700);
      fs.forEach(f => H.hopU(f, 1.25, 460));
      flashLight(ctr, '#ff2a6d', 3.2, 520);
      let x0 = 1e9, x1 = -1e9;
      fs.forEach(f => { const p = H.upos(f); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); });
      const rA = Math.max(3.2, Math.min(5.0, (x1 - x0) / 2 + 1.6));
      const arc = makeArcEnCiel(grp, new THREE.Vector3(ctr.x, 0.1, ctr.z - 0.9), rA, 3.9);
      const spk = spawnSparkles(grp, PP, n2(22, 36), RAINBOW, { star: 1, spread: 4.2, up: 3.2, size: 0.36 });
      let last = 0;
      await H.tw(840, p => {
        const dt = (p - last) * 0.84; last = p;
        u.m.inner.position.y = (1 - Math.min(1, p * 1.3)) * 2.4;
        const f = Math.max(0, 1 - p * 2.2);
        blanc.setOpacity(0.95 * f, 11 + p * 4);
        fan.forEach(o => o.bm.setOpacity(0.96 * Math.max(0, 1 - p * 1.6), 7 + p * 6));
        prism.setOpacity(0.95 * f); prism.mesh.scale.multiplyScalar(1 + dt * 1.5);
        sat.forEach(s => s.c.setOpacity(f));
        coeur.mat.opacity = 0.9 * f;
        arc.set(p < 0.2 ? p / 0.2 : Math.min(1, Math.max(0, 1 - (p - 0.6) / 0.4)), Math.min(1, p * 2.4));
        spk.step(dt, p);
      }, H.lin);
    } finally { doHit(); H.jaw(u, 0); u.m.fly = 0; u.m.inner.position.set(0, 0, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
  };

  /* -------------------- ASTRAÉ : spéciale « Constellation » -------------------- */
  /* Une étoile s'allume au-dessus de chaque adversaire, des traits d'or les relient une à une : la figure se dessine ;
     achevée, elle s'embrase et chaque étoile lâche un trait sur son adversaire ; poussière d'étoiles ensuite */
  REG.astrae.special = async (u, t, ap) => {
    const grp = makeGroup();
    const fs = vivants(H.foes(u)), ctr = zone(fs.length ? fs : [t]);
    let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
    try {
      cadre(fs);
      await H.faceTo(u, ctr);
      H.pose(u, { b: -0.38, r: -1.0, l: -1.0 }, 240);
      const cibles = (fs.length ? fs : [t]).slice().sort((a, b) => H.upos(a).x - H.upos(b).x);
      const P = cibles.map((f, i) => { const p = H.upos(f), k = tailleU(f); return { p: new THREE.Vector3(p.x, (1.45 + (i % 2 ? 0.6 : 0)) * k, p.z + 0.75), f }; });
      if (P.length >= 2) {
        const a = P[0].p, b = P[P.length - 1].p;
        P.push({ p: new THREE.Vector3((a.x + b.x) / 2 + 0.6, Math.max(a.y, b.y) + 0.45, (a.z + b.z) / 2 + 0.2), f: null });
      }
      const n = P.length;
      const st = P.map((o, i) => ({
        o, d: (i / n) * 0.62,
        g: makeGlow(grp, o.p, 0.01, i % 2 ? 0x5be0ff : 0xffb703, 0.75),
        s: makeStarSprite(grp, o.p, 0.01, i % 2 ? 0x8fe9ff : 0xffc233, 1)
      }));
      const liens = [];
      if (n >= 2) for (let i = 0; i < (n === 2 ? 1 : n); i++) liens.push({ l: makeLien(grp, P[i].p, P[(i + 1) % n].p, 0xffc233), d: ((i + 0.6) / n) * 0.62 });
      await H.tw(520, p => {
        st.forEach(s => {
          const q = Math.max(0, Math.min(1, (p - s.d) / 0.22));
          const e = q < 0.7 ? (q / 0.7) * 1.3 : 1.3 - ((q - 0.7) / 0.3) * 0.3;
          s.s.sp.scale.setScalar(Math.max(0.01, 2.1 * e)); s.g.sp.scale.setScalar(Math.max(0.01, 3.6 * e));
        });
        liens.forEach(o => o.l.set(Math.max(0, Math.min(1, (p - o.d) / 0.25)), 0.95));
      }, H.lin);
      H.jaw(u, 1);
      const traits = st.filter(s => s.o.f).map((s, i) => {
        const b = makeBeam(grp, s.o.p, H.wp(s.o.f, 0.12), 0.12, i % 2 ? 0x22b8ff : 0xffb703, 0, 0xfff1b8);
        b.holder.scale.y = 0.02;
        return b;
      });
      await H.tw(340, p => {
        const fl = 1 + Math.sin(p * Math.PI) * 0.5;
        st.forEach(s => { s.s.sp.scale.setScalar(2.1 * fl); s.g.sp.scale.setScalar(3.6 * fl); });
        const q = Math.max(0, (p - 0.35) / 0.65);
        traits.forEach(b => { b.holder.scale.y = Math.max(0.02, q * q); b.setOpacity(q > 0 ? 0.96 : 0, p * 6); });
      }, H.lin);
      doHit();
      H.flash('#5be0ff14');
      H.shake(440);
      fs.forEach(f => H.hopU(f, 1.1, 380));
      flashLight(ctr, '#ffc233', 2.8, 420);
      const pts = P.map(o => o.p.clone());
      suite(620, g => {
        const sp = pts.map((q, i) => spawnSparkles(g, q, n2(3, 5), [0xffc233, 0x8fe9ff], { star: 1, spread: 1.3, up: 0.6, grav: 3.2, size: 0.3 }));
        return (p, dt) => sp.forEach(s => s.step(dt, p));
      });
      await H.tw(300, p => {
        traits.forEach(b => b.setOpacity(0.96 * (1 - p), 6 + p * 4));
        st.forEach(s => { s.s.mat.opacity = 1 - p; s.g.mat.opacity = 0.75 * (1 - p); });
        liens.forEach(o => o.l.set(1, 0.95 * (1 - p)));
      }, H.easeOut);
    } finally { doHit(); H.jaw(u, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
  };

  /* ==================== m3d/lum2 (20/12) : cinq attaques reprises pour qu'on comprenne leur nom ====================
     Astraé « Constellation » (figure d'étoiles reliées dans le ciel, puis chute des étoiles), Auréa « Vent d'aurore »
     (rideau d'aurore + rubans de vent épais + tourbillons), Lueur « Feu d'artifice » (fusées, bouquets en couleurs),
     Clairon « Sonnerie » (cône sonore, anneaux, notes de musique), Céleste « Rayon purificateur » (gros rayon + colonne
     de lumière + mandala). Affichage seulement : mêmes durées de tween, même instant du coup, mêmes appels de jeu. */
  function imgT(grp, tex, pos, size, col, op = 1, devant = false) {
    const mat = new THREE.SpriteMaterial({ map: tex, color: col, transparent: true, opacity: op, depthWrite: false, depthTest: !devant });
    const sp = grp._track(new THREE.Sprite(mat));
    sp.position.copy(pos); sp.scale.set(size, size, 1);
    if (devant) sp.renderOrder = 6;
    grp.add(sp);
    return { sp, mat };
  }

  /* Rend un sprite / une forme visible devant les dragons (sans test de profondeur) : pour les figures « dans le ciel »
     que le cadre du jeu ne laisse pas dégager au-dessus des têtes. */
  function devant(o) { const m = o.mat || o.material; if (m) m.depthTest = false; (o.sp || o.mesh || o).renderOrder = 6; return o; }

  /* Note de musique (croche ou double croche), contour sombre cuit, corps blanc : se teinte par la couleur du sprite */
  function texNote(dbl) {
    return getTex(dbl ? 'note2_lum2' : 'note1_lum2', (ctx, S) => {
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const tete = (x, y) => { ctx.beginPath(); ctx.ellipse(x, y, S * 0.15, S * 0.105, -0.45, 0, Math.PI * 2); };
      const dess = (col, w) => {
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = S * w;
        if (!dbl) {
          tete(S * 0.34, S * 0.78); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(S * 0.47, S * 0.74); ctx.lineTo(S * 0.47, S * 0.14); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(S * 0.47, S * 0.14); ctx.bezierCurveTo(S * 0.62, S * 0.3, S * 0.8, S * 0.36, S * 0.74, S * 0.6); ctx.stroke();
        } else {
          tete(S * 0.26, S * 0.8); ctx.fill(); ctx.stroke(); tete(S * 0.7, S * 0.7); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(S * 0.38, S * 0.76); ctx.lineTo(S * 0.38, S * 0.2); ctx.moveTo(S * 0.82, S * 0.66); ctx.lineTo(S * 0.82, S * 0.1); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(S * 0.38, S * 0.2); ctx.lineTo(S * 0.82, S * 0.1); ctx.lineTo(S * 0.82, S * 0.26); ctx.lineTo(S * 0.38, S * 0.36); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      };
      dess('#2a0f4a', 0.085); dess('#ffffff', 0.04);
    }, 128);
  }

  /* Le cadre du jeu ne laisse presque pas de ciel au-dessus des têtes (bandeaux de l'interface, caméra serrée) : une figure
     « dans le ciel » est donc ancrée à l'ÉCRAN (coordonnées -1..1 de la caméra), à la profondeur des adversaires, et recalculée
     à chaque image : elle reste lisible quel que soit le plan de caméra. */
  function ecran(nx, ny, dist) {
    const cam = H.T3().camera;
    cam.updateMatrixWorld();
    const v = new THREE.Vector3(nx, ny, 0.5).unproject(cam);
    return v.sub(cam.position).normalize().multiplyScalar(dist).add(cam.position);
  }
  const versEcran = P => P.clone().project(H.T3().camera);

  /* Trait fin dynamique (constellation, étoile filante) : âme pleine fine + gaine additive, vu devant tout ; place(A, B, q, o) */
  function makeTrait(grp, col, r1, r2) {
    const mk2 = r => { const g = new THREE.CylinderGeometry(r, r, 1, 6, 1, true); g.translate(0, 0.5, 0); return g; };
    const m1 = normMat(0xffe7a0, 0), m2 = addMat(col, 0);
    m1.depthTest = false; m2.depthTest = false;
    const e1 = grp._track(new THREE.Mesh(mk2(r1), m1)), e2 = grp._track(new THREE.Mesh(mk2(r2), m2));
    e1.renderOrder = 6; e2.renderOrder = 6;
    const holder = new THREE.Group(); holder.add(e1, e2); holder.scale.y = 0.001; grp.add(holder);
    const Y = new THREE.Vector3(0, 1, 0);
    return {
      place(A, B, q, o) {
        const d = new THREE.Vector3().subVectors(B, A), len = Math.max(0.05, d.length());
        holder.position.copy(A); holder.quaternion.setFromUnitVectors(Y, d.normalize());
        holder.scale.set(1, Math.max(0.001, len * q), 1);
        m1.opacity = q > 0 ? o : 0; m2.opacity = q > 0 ? o * 0.7 : 0;
      }
    };
  }

  /* ---------- ASTRAÉ : « Constellation » ---------- */
  const ET_TPL = [[-1, 0.1], [-0.68, 0.82], [-0.3, 0.34], [0.1, 1.0], [0.48, 0.42], [0.82, 0.96], [1, 0.46]];
  REG.astrae.special = async (u, t, ap) => {
    const grp = makeGroup();
    const fs = vivants(H.foes(u)), ctr = zone(fs.length ? fs : [t]);
    let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
    try {
      cadre(fs);
      await H.faceTo(u, ctr);
      H.pose(u, { b: -0.38, r: -1.0, l: -1.0 }, 240);
      const cibles = (fs.length ? fs : [t]).slice().sort((a, b) => H.upos(a).x - H.upos(b).x);
      const cam = H.T3().camera, dist = cam.position.distanceTo(new THREE.Vector3(ctr.x, 2, ctr.z));
      const sx = cibles.map(f => { const p = H.upos(f); return versEcran(new THREE.Vector3(p.x, 2.4, p.z)).x; });
      const nx0 = -0.6, nx1 = 0.84;
      const NY0 = 0.16, NY1 = 0.58, nS = LOW() ? 6 : 7;
      const COL = [0xffd23e, 0x7fe3ff];
      const E = ET_TPL.slice(0, nS).map(q => [nx0 + (q[0] + 1) / 2 * (nx1 - nx0), NY0 + q[1] * (NY1 - NY0)]);
      const ciel = imgT(grp, texGlow(), new THREE.Vector3(), 1, 0x0a1450, 0);
      const st = E.map((e, i) => ({
        e, d: (i / nS) * 0.66,
        g: devant(makeGlow(grp, new THREE.Vector3(), 0.01, COL[i % 2], 0.5)),
        s: devant(makeStarSprite(grp, new THREE.Vector3(), 0.01, i % 2 ? 0x7fe3ff : 0xffd23e, 1))
      }));
      const liens = [];
      for (let i = 0; i < nS - 1; i++) liens.push({ l: makeTrait(grp, 0xffc233, 0.028, 0.085), a: i, b: i + 1, d: st[i + 1].d - 0.04 });
      const traits = cibles.map(f => {
        let bi = 0; const fx = H.upos(f).x;
        const sxf = versEcran(new THREE.Vector3(fx, 2.4, H.upos(f).z)).x;
        let best = 1e9; E.forEach((e, i) => { const dd = Math.abs(e[0] - sxf); if (dd < best) { best = dd; bi = i; } });
        return { l: makeTrait(grp, 0xffc233, 0.04, 0.12), c: devant(makeStarSprite(grp, new THREE.Vector3(), 1.1 * (dist / 14), 0xfff1a8, 0)), bi, f, q: 0 };
      });
      let P = [];
      const pose = () => {
        P = E.map(e => ecran(e[0], e[1], dist));
        st.forEach((o, i) => { o.s.sp.position.copy(P[i]); o.g.sp.position.copy(P[i]); });
        ciel.sp.position.copy(ecran((nx0 + nx1) / 2, (NY0 + NY1) / 2, dist * 1.02));
      };
      const tendre = op => {
        liens.forEach(o => o.l.place(P[o.a], P[o.b], o.q, o.o));
        traits.forEach(o => { const B = H.wp(o.f, 0.9 * tailleU(o.f)); o.l.place(P[o.bi], B, o.q, o.q > 0 ? 0.96 * op : 0); o.c.sp.position.lerpVectors(P[o.bi], B, o.q); });
      };
      liens.forEach(o => { o.q = 0; o.o = 0.95; });
      const sc = dist / 14;   // tailles des étoiles : réglées pour une caméra à ~14 m
      ciel.sp.scale.set((nx1 - nx0) * dist * 1.0, 7.0 * sc, 1);
      await H.tw(520, p => {
        pose();
        ciel.mat.opacity = 0.55 * Math.min(1, p * 3);
        st.forEach((s, i) => {
          const q = Math.max(0, Math.min(1, (p - s.d) / 0.2));
          const e = q < 0.65 ? (q / 0.65) * 1.35 : 1.35 - ((q - 0.65) / 0.35) * 0.35;
          const tw = 1 + 0.08 * Math.sin(p * 40 + i * 2);
          s.s.sp.scale.setScalar(Math.max(0.01, 1.7 * sc * e * tw)); s.g.sp.scale.setScalar(Math.max(0.01, 2.7 * sc * e));
        });
        liens.forEach(o => { o.q = Math.max(0, Math.min(1, (p - o.d) / 0.16)); });
        tendre(1);
      }, H.lin);
      H.jaw(u, 1);
      await H.tw(340, p => {
        pose();
        const fl = 1 + Math.sin(p * Math.PI) * 0.45;
        st.forEach(s => { s.s.sp.scale.setScalar(1.7 * sc * fl); s.g.sp.scale.setScalar(2.7 * sc * fl); });
        liens.forEach(o => { o.q = 1; o.o = 0.95; });
        const q = Math.max(0, (p - 0.3) / 0.7);
        traits.forEach(o => { o.q = q * q; o.c.mat.opacity = q > 0 ? 1 : 0; });
        tendre(1);
      }, H.lin);
      doHit();
      H.flash('#5be0ff14');
      H.shake(440);
      fs.forEach(f => H.hopU(f, 1.1, 380));
      flashLight(ctr, '#ffc233', 2.8, 420);
      const pts = P.map(q => q.clone());
      suite(620, g => {
        const sp = pts.map(q => spawnSparkles(g, q, n2(2, 4), [0xffc233, 0x8fe9ff], { star: 1, spread: 1.3, up: 0.6, grav: 3.2, size: 0.3 }));
        return (p, dt) => sp.forEach(s => s.step(dt, p));
      });
      await H.tw(300, p => {
        pose();
        st.forEach(s => { s.s.mat.opacity = 1 - p; s.g.mat.opacity = 0.5 * (1 - p); });
        liens.forEach(o => { o.q = 1; o.o = 0.95 * (1 - p); });
        traits.forEach(o => { o.q = 1; o.c.mat.opacity = 1 - p; });
        tendre(1 - p);
        ciel.mat.opacity = 0.55 * (1 - p);
      }, H.easeOut);
    } finally { doHit(); H.jaw(u, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
  };

  /* ---------- AURÉA : « Vent d'aurore » ---------- */
  REG.aurea.special = async (u, t, ap) => {
    const grp = makeGroup();
    let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
    try {
      const al = autres(u), tous = vivants(H.allies(u)), ctr = zone(tous.length ? tous : [u]), s = cote(u);
      H.pose(u, { b: -0.32, r: -1.0, l: -1.0 }, 200);
      // rideau d'aurore (rose et or) derrière l'équipe, et lueur d'aube à l'horizon
      const rid = makeAuroraCurtain(grp, ctr, 0xff5fa2, 0xffc233);
      rid.mesh.scale.set(1.3, 1.25, 1);
      const aube = makeGlow(grp, new THREE.Vector3(ctr.x + s * 5.0, 2.4, ctr.z - 2.4), 9, 0xff9e4a, 0);
      // rubans de vent épais, en S, qui passent devant l'équipe (de derrière Auréa vers l'autre bout)
      const rub = [], nR = n2(3, 4);
      for (let i = 0; i < nR; i++) {
        const zl = ctr.z + 0.5 + (i / (nR - 1 || 1) - 0.35) * 3.6, y = 1.2 + (i % 3) * 0.95, ph = i * 1.4, pts = [];
        for (let j = 0; j <= 8; j++) {
          const f = j / 8;
          pts.push(new THREE.Vector3(ctr.x + s * (7 - f * 13.5), y + Math.sin(f * 7.2 + ph) * 1.0 + f * f * 1.0, zl + Math.cos(f * 4.6 + ph) * 0.9));
        }
        rub.push({ r: makeRuban(grp, pts, 0.25 + (i % 2) * 0.08, i % 2 ? 0xff7ab8 : 0xffb21e, 0xfff4cc), d: i * 0.08 });
      }
      // tourbillon de vent autour des trois premiers alliés
      const tou = al.slice(0, 3).map((x, i) => {
        const S = sol(x), k = tailleU(x), pts = [];
        for (let j = 0; j <= 14; j++) {
          const f = j / 14, a = f * Math.PI * 2 * 1.7 + i * 1.6;
          pts.push(new THREE.Vector3(S.x + Math.cos(a) * 0.9 * k * (1 - f * 0.25), 0.2 + f * 2.9 * k, S.z + Math.sin(a) * 0.9 * k * (1 - f * 0.25)));
        }
        return { r: makeRuban(grp, pts, 0.17, 0xff7ab8, 0xffffff), d: 0.1 + i * 0.07 };
      });
      await H.tw(380, p => {
        aube.mat.opacity = p * 0.7;
        rid.mat.uniforms.uA.value = p * 0.95; rid.mat.uniforms.uT.value = p * 1.5;
        rub.forEach(o => o.r.set(0.97, Math.max(0, p * 0.85 - o.d)));
        tou.forEach(o => o.r.set(0.97, Math.max(0, p * 1.0 - o.d)));
      }, H.lin);
      doHit();
      flashLight(ctr, '#ffb21e', 2.2, 380);
      suite(720, g => {
        const pl = plumes(g, ctr.clone().setY(1.7), n2(5, 8), { etale: 3.4, vx: -s * 4.5, up: 0.5 });
        const ch = al.map((x, i) => chevrons(g, x, i * 0.07));
        return (p, dt) => { pl(p, dt); ch.forEach(f => f(p)); };
      });
      await H.tw(300, p => {
        aube.mat.opacity = 0.7 * (1 - p);
        rid.mat.uniforms.uA.value = 0.95 * (1 - p); rid.mat.uniforms.uT.value = 1.5 + p * 1.2;
        rub.forEach(o => o.r.set(0.97 * (1 - p * 0.5), Math.max(0, 0.85 - o.d) + p * 0.9));
        tou.forEach(o => o.r.set(0.97 * (1 - p * 0.5), Math.max(0, 1.0 - o.d) + p * 0.9));
      }, H.lin);
    } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
  };

  /* ---------- LUEUR : « Feu d'artifice » ---------- */
  const FA_COL = [[0xffc233, 0xff3d7f], [0x22d3ee, 0xffffff], [0x4ade80, 0xd9f99d], [0xa78bfa, 0xf472b6], [0xfb923c, 0xfde047]];
  const lueurFeuLum2 = async (u, t, ap) => {
    const grp = makeGroup();
    const fs = H.foes(u), als = H.allies(u), ctr = zone(fs);
    const tgts = fs.length ? fs : (t ? [t] : []);
    let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
    try {
      await H.faceTo(u, ctr);
      u.m.fly = 1;
      H.pose(u, { b: -0.35, r: -1.0, l: -1.0 }, 280);
      const mouth = H.mouthP(u), cam = H.T3().camera;
      const nB = Math.min(tgts.length || 1, LOW() ? 4 : 5), cibB = tgts.slice(0, nB);
      // les bouquets sont ancrés à l'écran, au-dessus de la tête de chaque adversaire (le ciel du cadre est étroit) :
      // ils éclosent AVANT le coup (le plan se resserre au coup) et finissent de tomber en étincelles après
      const BU = cibB.map((f, i) => {
        const p = H.upos(f), k = tailleU(f), h = versEcran(new THREE.Vector3(p.x, 3.1 * k, p.z));
        return { f, nx: h.x, ny: Math.min(0.46, h.y + 0.17 + (i % 2) * 0.09), dist: cam.position.distanceTo(new THREE.Vector3(p.x, 2, p.z)), P: new THREE.Vector3(), cols: FA_COL[i % FA_COL.length], d0: 0.04 + i * 0.05 };
      });
      if (!BU.length) BU.push({ f: null, nx: 0, ny: 0.3, dist: 14, P: new THREE.Vector3(), cols: FA_COL[0], d0: 0.04 });
      // l'ancre suit la tête de l'adversaire tant que le bouquet n'a pas éclos (la caméra bouge encore), puis se fige à l'écran
      const place = ms => BU.forEach((b, i) => {
        if (b.f && ms < (b.d0 + 0.42) * 420) {
          const p = H.upos(b.f), k = tailleU(b.f), h = versEcran(new THREE.Vector3(p.x, 3.1 * k, p.z));
          b.nx = h.x; b.ny = Math.min(0.46, h.y + 0.17 + (i % 2) * 0.09); b.dist = cam.position.distanceTo(new THREE.Vector3(p.x, 2, p.z));
        }
        b.P.copy(ecran(b.nx, b.ny, b.dist));
      });
      place(0);
      // fusées : tête lumineuse + traînée d'étincelles, qui montent en arc depuis la bouche vers chaque point d'éclatement
      const nTr = LOW() ? 4 : 6;
      const fus = BU.map(b => ({ b, tete: devant(makeGlow(grp, mouth, 1.3, b.cols[0], 0)), tr: Array.from({ length: nTr }, () => devant(makeGlow(grp, mouth, 0.5, b.cols[1], 0))) }));
      const rpos = (b, q) => { const e = Math.max(0, Math.min(1, q)), v = new THREE.Vector3().lerpVectors(mouth, b.P, e); v.y += Math.sin(e * Math.PI) * 1.4; return v; };
      // bouquets : coque extérieure d'étoiles de couleur, coque intérieure de points brillants, éclair au centre
      const nO = LOW() ? 12 : 18, nI = LOW() ? 6 : 9;
      const dirs = n => Array.from({ length: n }, (_, i) => {
        const y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + R(0, 0.5);
        return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * 0.7);
      });
      const bq = BU.map(b => ({
        b, coeur: devant(makeGlow(grp, b.P, 0.1, b.cols[1], 0)),
        out: dirs(nO).map((d, i) => ({ d, s: devant(makeStarSprite(grp, b.P, 0.01, b.cols[i % 2], 0)) })),
        inn: dirs(nI).map(d => ({ d, g: devant(makeGlow(grp, b.P, 0.01, 0xffffff, 0)) }))
      }));
      const disc = makeGroundDisc(grp, ctr, 4.6, 0xc2f970, texMandala(), 0);
      const sc = Math.max(0.8, Math.min(1.5, BU[0].dist / 14));
      // ms = temps écoulé depuis le début de l'attaque (420 ms de montée + 780 ms d'éclosion)
      const anime = ms => {
        place(ms);
        fus.forEach(F => {
          const q = (ms / 420 - F.b.d0) / 0.42;
          if (q <= 0 || q >= 1.02) { F.tete.mat.opacity = 0; F.tr.forEach(g => { g.mat.opacity = 0; }); return; }
          F.tete.sp.position.copy(rpos(F.b, q)); F.tete.mat.opacity = 0.95;
          F.tr.forEach((g, i) => { const qq = q - (i + 1) * 0.05; g.sp.position.copy(rpos(F.b, qq)); g.mat.opacity = qq > 0 ? 0.85 * (1 - i / nTr) : 0; g.sp.scale.setScalar(0.55 * (1 - i / (nTr + 1))); });
        });
        bq.forEach(B => {
          const arr = (B.b.d0 + 0.42) * 420, q = Math.max(0, Math.min(1, (ms - arr) / 700));
          if (q <= 0) return;
          const e = 1 - Math.pow(1 - q, 2.3), vis = q < 0.62 ? 1 : Math.max(0, 1 - (q - 0.62) / 0.38), droop = q * q * 1.4 * sc;
          B.coeur.sp.scale.setScalar((0.8 + e * 4.2) * sc); B.coeur.mat.opacity = 0.95 * Math.max(0, 1 - q * 2.6);
          B.out.forEach(o => {
            o.s.sp.position.set(B.b.P.x + o.d.x * e * 3.4 * sc, B.b.P.y + o.d.y * e * 3.4 * sc - droop, B.b.P.z + o.d.z * e * 2.4 * sc);
            const sz = 1.25 * sc * (1 - q * 0.4); o.s.sp.scale.set(sz, sz, 1); o.s.mat.opacity = vis * (0.8 + 0.2 * Math.sin(ms * 0.06 + o.d.x * 9));
          });
          B.inn.forEach(o => {
            o.g.sp.position.set(B.b.P.x + o.d.x * e * 1.9 * sc, B.b.P.y + o.d.y * e * 1.9 * sc - droop * 0.8, B.b.P.z + o.d.z * e * 1.3 * sc);
            o.g.sp.scale.setScalar(1.0 * sc * (1 - q * 0.5)); o.g.mat.opacity = vis * 0.9;
          });
        });
      };
      await H.tw(420, p => {
        anime(p * 420);
        u.m.inner.position.y = p * 3.4;
        disc.mat.opacity = p * 0.6; disc.mesh.rotation.z = p * 2.2;
      }, H.easeOut);
      fus.forEach(F => { F.tete.mat.opacity = 0; F.tr.forEach(g => { g.mat.opacity = 0; }); });
      const allySpk = spawnSparkles(grp, zone(als).setY(1.2), n2(8, 14), [0xc2f970, 0x10b981, 0xffd166], { star: 1, spread: 3.4, up: 3.2, grav: -0.6, size: 0.34 });
      const allyPils = als.map(a => makePillar(grp, sol(a), 0.76, 4.4, 0xc2f970, 0.55, 0x10b981));
      H.flash('#c2f97016');
      H.shake(580);
      flashLight(ctr, '#00c8ff', 3.0, 560);
      suite(1000, g => {
        const sp = BU.map(b => spawnSparkles(g, b.P, n2(4, 6), [b.cols[0], b.cols[1], 0xfff1b8], { star: 1, spread: 1.8, up: 0.2, grav: 2.4, size: 0.3 }));
        return (p, dt) => sp.forEach(s => s.step(dt, p));
      });
      const rings = [], imp = [];
      let last = 0;
      await H.tw(780, p => {
        const dt = (p - last) * 0.78; last = p;
        anime(420 + p * 780);
        const fade = p < 0.62 ? 1 : Math.max(0, 1 - (p - 0.62) / 0.38);
        disc.mat.opacity = 0.6 * fade; disc.mesh.rotation.z += dt * 2.2;
        if (p > 0.32 && !hit) {
          doHit();
          tgts.forEach(x => H.hopU(x, 1.12, 420));
          cibB.forEach((f, i) => {
            const c = FA_COL[i % FA_COL.length];
            rings.push({ fl: makeFlatRing(grp, sol(f), 0.7, c[0], 0x14532d, 0.95), age: 0 });
            imp.push(spawnSparkles(grp, H.wp(f, 1.3), n2(5, 8), [c[0], c[1], 0xfff1b8], { star: 1, spread: 2.2, up: 2.4, grav: 2.2, size: 0.4 }));
          });
        }
        rings.forEach(r => { r.age = Math.min(1, r.age + dt * 2.2); r.fl.mesh.scale.setScalar(1 + r.age * 4.2); r.fl.opacity = (1 - r.age) * 0.9; });
        imp.forEach(m => m.step(dt, Math.min(1, Math.max(0, (p - 0.32) / 0.68))));
        allySpk.step(dt, p);
        allyPils.forEach(pl => pl.update(p, 1));
        if (p > 0.68) {
          const q = (p - 0.68) / 0.32;
          u.m.inner.position.y = 3.4 * (1 - q);
        }
      }, H.lin);
    } finally { doHit(); H.jaw(u, 0); u.m.fly = 0; u.m.inner.position.set(0, 0, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 140); grp._clean(); }
  };

  /* ---------- CLAIRON : « Sonnerie » ---------- */
  REG.clairon.special = async (u, t, ap) => {
    const grp = makeGroup();
    const others = H.allies(u).filter(a => a !== u && !a.dead).sort((a, b) => b.atk - a.atk);
    const hero = others[0] || u;
    let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
    try {
      await H.pose(u, { b: -0.42 }, 210);
      H.jaw(u, 1);
      const mouth = H.mouthP(u), s = cote(u);
      const tz = zone(others.length ? others : [u]);
      let d = new THREE.Vector3(tz.x - mouth.x, 0, tz.z - mouth.z);
      if (d.length() < 1.2) d.set(-s, 0, 0.25);
      d.normalize(); d.y = 0.12; d.normalize();
      // cône sonore (additif) qui part de la bouche vers l'équipe
      const L = 5.2, Rc = 2.6;
      const cg = new THREE.ConeGeometry(1, 1, 22, 1, true);
      const cm = addMat(0xffc233, 0);
      const cone = grp._track(new THREE.Mesh(cg, cm));
      cone.position.copy(mouth).addScaledVector(d, L / 2);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d);
      cone.scale.set(0.2, L, 0.2);
      grp.add(cone);
      // anneaux de son (debout, face à l'équipe), épais, jaune et bleu
      const nA = LOW() ? 3 : 4;
      const anns = Array.from({ length: nA }, (_, i) => { const r = makeRing(grp, mouth, 0.5, 0.11, i % 2 ? 0x2f6bff : 0xffa50a, 0, false); r.mesh.lookAt(mouth.clone().add(d)); return r; });
      // notes de musique qui giclent du clairon
      const nN = LOW() ? 3 : 5;
      const notes = Array.from({ length: nN }, (_, i) => ({
        n: imgT(grp, texNote(i % 2), mouth, 0.01, i % 3 ? 0xffc233 : 0x4f8bff, 0, true),
        d: i * 0.1, vy: R(0.8, 1.6), sw: R(-1, 1), ph: R(0, 6.28)
      }));
      const fl = makeFlatRing(grp, sol(u), 0.8, 0xffb703, 0x1d4ed8, 0);
      await H.tw(310, p => {
        cm.opacity = 0.34 * Math.min(1, p * 2);
        cone.scale.set(0.2 + Rc * Math.min(1, p * 1.2), L, 0.2 + Rc * Math.min(1, p * 1.2));
        anns.forEach((rg, i) => {
          const q = Math.max(0, Math.min(1, p * 1.35 - i * 0.14));
          rg.mesh.position.copy(mouth).addScaledVector(d, q * L * 0.95);
          rg.mesh.scale.setScalar(0.5 + q * 4.2);
          rg.mat.opacity = q > 0 ? (1 - q * 0.45) * 0.95 : 0;
        });
        notes.forEach(o => {
          const q = Math.max(0, p - o.d) / (1 - o.d);
          o.n.sp.position.copy(mouth).addScaledVector(d, q * L * 0.9); o.n.sp.position.y += q * o.vy + Math.sin(q * 6 + o.ph) * 0.25;
          o.n.sp.scale.setScalar(q > 0 ? 0.9 + q * 0.5 : 0.01); o.n.mat.opacity = q > 0 ? 1 : 0;
        });
        fl.mesh.scale.setScalar(1 + p * 3); fl.opacity = p * 0.9;
      }, H.easeOut);
      doHit();
      flashLight(H.wp(hero, 1.4), '#f59e0b', 2.5, 400);
      const pil = makePillar(grp, sol(hero), 0.9, 6.2, 0xf59e0b, 0.72, 0x3b82f6);
      const hRing = makeRing(grp, sol(hero), 0.45, 0.065, 0x3b82f6, 0.95);
      const spk = spawnSparkles(grp, H.wp(hero, 1.2), n2(10, 16), [0xf59e0b, 0x3b82f6, 0xfde047], { star: 1, spread: 2.5, up: 3.6, grav: -0.5, size: 0.36 });
      // une note monte au-dessus de chaque allié : « le son les galvanise »
      const alN = others.slice(0, 3).map((x, i) => ({ n: imgT(grp, texNote(i % 2), new THREE.Vector3(sol(x).x, 2.4 * tailleU(x), sol(x).z), 1.1, 0xffc233, 0, true), x, i }));
      let last = 0;
      await H.tw(560, p => {
        const dt = (p - last) * 0.56; last = p;
        pil.update(p, 1);
        hRing.mesh.scale.setScalar(1 + p * 5.2); hRing.mat.opacity = 1 - p;
        spk.step(dt, p);
        cm.opacity = 0.34 * (1 - p);
        anns.forEach(rg => { rg.mesh.scale.multiplyScalar(1.01); rg.mat.opacity = 0.95 * (1 - p) * 0.55; });
        notes.forEach(o => { o.n.mat.opacity = Math.max(0, 1 - p * 2); });
        fl.mesh.scale.setScalar(4 + p * 5); fl.opacity = 0.9 * (1 - p);
        alN.forEach(o => { o.n.mat.opacity = p < 0.2 ? p / 0.2 : Math.max(0, 1 - (p - 0.5) / 0.5); o.n.sp.position.y = (2.4 + p * 1.3) * tailleU(o.x); });
      }, H.easeOut);
    } finally { doHit(); H.jaw(u, 0); H.pose(u, { b: 0 }, 140); grp._clean(); }
  };

  /* ---------- CÉLESTE : « Rayon purificateur » ---------- */
  REG.celeste.basic = async (u, t, ap) => {
    const grp = makeGroup();
    let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
    try {
      await H.faceTo(u, H.upos(t));
      await H.pose(u, { b: -0.25 }, 130);
      const a = H.mouthP(u), b = H.wp(t, 1.15);
      const beam = makeBeam(grp, a, b, 0.3, 0xff4f96, 0, 0xfff0f6);
      beam.holder.scale.y = 0.02;
      const tete = makeStarSprite(grp, a, 1.9, 0xff4f96, 0.95);
      const halo = makeGlow(grp, a, 3.4, 0xff9fc8, 0.8);
      const orb = makeStarSprite(grp, a, 1.0, 0xffffff, 0.9);
      await H.tw(300, p => {
        const e = Math.min(1, 0.02 + p * 1.25);
        beam.holder.scale.y = e;
        beam.setOpacity(0.96, p * 5);
        const P = new THREE.Vector3().lerpVectors(a, b, e);
        tete.sp.position.copy(P); halo.sp.position.copy(P); orb.sp.position.copy(P);
        tete.sp.material.rotation = p * 6; halo.sp.scale.setScalar(3.4 + p * 1.6);
      }, H.lin);
      doHit();
      H.shake(180);
      flashLight(b, '#ff9ec4', 2.4, 280);
      const G0 = sol(t);
      const pil = makePillar(grp, G0, 1.0, 6.6, 0xff4f96, 0.8, 0xfff0f6);
      const disc = makeGroundDisc(grp, G0, 3.2, 0xff70a6, texMandala(), 0.8);
      const ring = makeRing(grp, G0, 0.42, 0.065, 0xff70a6, 0.95);
      const ring2 = makeRing(grp, b, 0.38, 0.055, 0x7c3aed, 0.92, false);
      const spk = spawnSparkles(grp, b, n2(12, 20), [0xff70a6, 0xfff0f6, 0xa78bfa, 0xffd166], { star: 1, spread: 2.0, up: 3.4, grav: -0.4, size: 0.38 });
      let last = 0;
      await H.tw(360, p => {
        const dt = (p - last) * 0.36; last = p;
        beam.setOpacity(0.96 * (1 - p), 4 + p * 3);
        tete.mat.opacity = 0.95 * (1 - p); halo.mat.opacity = 0.8 * (1 - p); orb.mat.opacity = 0.9 * (1 - p);
        pil.update(p, 1);
        disc.mat.opacity = 0.8 * (1 - p); disc.mesh.rotation.z = p * 2.4;
        ring.mesh.scale.setScalar(1 + p * 4.8); ring.mat.opacity = 1 - p;
        ring2.mesh.scale.setScalar(1 + p * 4.0); ring2.mat.opacity = (1 - p) * 0.9; ring2.mesh.rotation.z = p * 4;
        spk.step(dt, p);
      }, H.easeOut);
    } finally { doHit(); H.pose(u, { b: 0 }, 120); grp._clean(); }
  };

  /* ==================== INSTALLATION & BRANCHEMENT ==================== */
  function defaut(u, k) {
    const ab = u.tpl[k] || {}, A = H.A, U = H.U;
    const f = ab.a && (A[ab.a[0]] || U[ab.a[0]]);
    return f ? ((a, b, c) => f(a, b, c, ab.a[1])) : ((a, b, c) => H.melee(a, b, c));
  }

  function install(id) {
    if (INST[id] || !ok) return;
    const spec = REG[id];
    if (!spec) return;
    const ANIM = H.ANIM;
    ORIG[id] = {};
    for (const k of ['basic', 'special', 'special2', 'ult']) {
      if (!spec[k]) continue;
      const key = id + '.' + k;
      const orig = ANIM[key];
      ORIG[id][k] = orig || null;
      ANIM[key] = function (u, t, ap) {
        if (actif(id) && u && u.m && !(u.giant || u.boss || u.tpl.boss)) {
          return joue(id, k, u, t, ap);
        }
        return (orig || defaut(u, k))(u, t, ap);
      };
    }
    INST[id] = 1;
  }

  function init(ev) {
    if (ok) return;
    try {
      H = {};
      const dyn = { V: '()=>V', G: '()=>G', T3: '()=>T3', QL: '()=>QL' };
      for (const n in dyn) H[n] = ev(dyn[n]);
      const noms = [
        'tw', 'wait', 'lin', 'easeOut', 'easeIn', 'faceTo', 'pose', 'jaw',
        'upos', 'wp', 'mouthP', 'foes', 'allies', 'center', 'side',
        'shake', 'flash', 'hopU', 'ANIM', 'SIG', 'A', 'U', 'melee', 'RECUL', 'defCharge'
      ];
      for (const n of noms) { try { H[n] = ev(n); } catch (e) {} }
      for (const n of ['tw', 'lin', 'faceTo', 'pose', 'jaw', 'upos', 'wp', 'mouthP', 'foes', 'allies', 'ANIM']) {
        if (!H[n]) throw new Error('LumiereMoteur pont manquant: ' + n);
      }
      ok = true;
      // Fulgur : le gros éclair final est synchronisé avec les dégâts dans REG.fulgur.ult (évite un gros éclair post-dégâts sans impact)
      if (H.SIG && H.SIG.fulgur) H.SIG.fulgur.fin = null;
      for (const id in REG) install(id);
      // v252 : l'ambiance commence dès la charge de l'ultime (le décor s'assombrit avant que la lumière jaillisse)
      if (H.SIG) for (const id in REG) {
        if (!REG[id].ult) continue;
        const sg = H.SIG[id] || (H.SIG[id] = {}), c0 = sg.charge || null, dc = H.defCharge;
        if (!c0 && !dc) continue;
        sg.charge = function (u, t, col) {
          try { if (actif(id) && u && u.tpl && !(u.giant || u.boss || u.tpl.boss)) ambiance(id, 'ult'); } catch (e) {}
          return c0 ? c0.apply(this, arguments) : dc(u, col);
        };
      }

      if (window.Cine && Cine.pick) {
        const p0 = Cine.pick;
        Cine.pick = function (u, k, ab) {
          const cf = p0.apply(this, arguments);
          try {
            const id = u && u.tpl && u.tpl.id;
            const spec = id && REG[id];
            if (spec && (k === 'special' || k === 'special2' || k === 'ult') && spec[k] && u.m && ab && actif(id) && !(u.giant || u.boss || u.tpl.boss)) {
              const fn = (a, b, ap) => joue(id, k, a, b, ap);
              if (cf) fn.toString = () => String(cf);
              return fn;
            }
          } catch (e) { console.error('LumiereMoteur pick', e); }
          return cf;
        };
      }
    } catch (e) {
      ok = false;
      console.error('LumiereMoteur.init', e);
    }
  }

  window.LumiereMoteur = {
    init,
    ids: () => Object.keys(REG),
    off(x) { if (x === true || x === false) TOUS_OFF = x; else if (x) OFF.add(x); },
    on(x) { if (x === undefined) { TOUS_OFF = false; OFF.clear(); } else OFF.delete(x); },
    _reg: REG,
    vider() { for (const g of Array.from(VIVANTS)) g._clean(); },          // v252 : range tout effet encore en scène
    nuit(k) { NUIT_K = k === undefined ? 1 : Math.max(0, Math.min(1.4, +k || 0)); },   // v252 : force de l'assombrissement (0 = aucun)
    _clarte: clarte, _vivants: VIVANTS, _pal: PAL,
    get jeu() { return H; }
  };
})();
