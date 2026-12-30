/* Arène des Dragons — Moteur AAA WebGL v2 (window.MoteurAAA)
   Connecte les 5 briques équivalentes UE5 nativement en Three.js r128 (100 % navigateur + mobile 60 FPS) :
   1. LUMEN-LIKE     : Éclairage indirect PBR (bounce), Fresnel Rim-Light HDR sur dragons & boss GLB, God-Rays volumétriques, Bloom cinéma
   2. NIAGARA-LIKE   : Double couche GPU (520+ particules météo/braises/neige/lucioles + nappes de brume volumétrique au sol 100 % shader)
   3. CHAOS-LIKE     : Débris de roche & cristaux 3D physiques (InstancedMesh, gravité, rebonds) + cratères lumineux fissurés + ondes de choc 3D
   4. SEQUENCER-LIKE : Hit-stop / bullet-time sur impact d'ultime, FOV punch caméra, onde chromatique & flou cinétique radial
   5. DRACO/NANITE   : Décodeur GLB compressé KHR_draco_mesh_compression à la demande + upgrade PBR/Rim-Light auto sur tous les .glb */
(function () {
  'use strict';
  if (!window.THREE) return;

  let EV = null;
  const J = c => { try { return EV ? EV(c) : null; } catch (e) { return null; } };

  const U = {
    rimCol: { value: new THREE.Color('#9ec5ff') },
    rimInt: { value: 0.68 },
    bounceCol: { value: new THREE.Color('#3a2f5a') },
    bounceInt: { value: 0.28 },
    time: { value: 0 },
    shock: { value: 0 },
    chroma: { value: 0 }
  };

  let inited = false;
  let rootGrp = null;

  /* ==================== 1. LUMEN-LIKE : FRESNEL RIM-LIGHT + BOUNCE INDIRECT + GOD-RAYS ==================== */
  function injectRim(mat, mult) {
    if (!mat || !mat.isMeshStandardMaterial || mat.userData._aaaRim || mat.userData.qgRac) return;
    mat.userData._aaaRim = 1;
    const prev = mat.onBeforeCompile;
    const pk = mat.customProgramCacheKey;
    const dflt = prev === THREE.Material.prototype.onBeforeCompile;
    const kMul = mult == null ? 1.0 : mult;
    const key = (dflt ? '' : (pk ? pk.call(mat) : 'p')) + '|aaarim' + (kMul !== 1 ? kMul.toFixed(1) : '');
    mat.onBeforeCompile = function (sh, r) {
      if (!dflt) prev.call(this, sh, r);
      sh.uniforms.uAaaRimC = U.rimCol;
      sh.uniforms.uAaaRimI = U.rimInt;
      sh.uniforms.uAaaBncC = U.bounceCol;
      sh.uniforms.uAaaBncI = U.bounceInt;
      sh.fragmentShader = sh.fragmentShader
        .replace(
          'void main() {',
          'uniform vec3 uAaaRimC,uAaaBncC;uniform float uAaaRimI,uAaaBncI;\nvoid main() {'
        )
        .replace(
          '#include <tonemapping_fragment>',
          `{
            vec3 _rn = normalize(normal);
            vec3 _rv = normalize(vViewPosition);
            float _fr = pow(clamp(1.0 - abs(dot(_rn, _rv)), 0.0, 1.0), 2.9);
            float _up = clamp(_rn.y * 0.5 + 0.5, 0.0, 1.0);
            vec3 _rimAdd = uAaaRimC * (_fr * uAaaRimI * ${kMul.toFixed(2)} * (0.42 + 0.58 * _up));
            vec3 _bncAdd = uAaaBncC * ((1.0 - _up) * uAaaBncI * 0.52);
            gl_FragColor.rgb += _rimAdd + _bncAdd;
          }
          #include <tonemapping_fragment>`
        );
    };
    mat.customProgramCacheKey = () => key;
    if (mat.envMapIntensity != null) mat.envMapIntensity = Math.max(mat.envMapIntensity, 1.32);
    mat.needsUpdate = true;
  }

  function enhanceModel(obj, mult) {
    if (!obj || !window.THREE) return;
    obj.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(m => {
        if (m && m.isMeshStandardMaterial && !m.transparent) injectRim(m, mult);
      });
    });
  }

  /* ==================== 2. NIAGARA-LIKE : PARTICULES GPU + BRUME AU SOL + GOD-RAYS ==================== */
  let atmoGrp = null;
  let atmoPts = null;
  let atmoTheme = '';
  const ATMO_PRESETS = {
    nuit:    { c1: '#c084fc', c2: '#67e8f9', mist: '#6d3cb8', ray: '#a884ff', rayOp: 0.11, vy: 1.35, vx: 0.45, swirl: 1.4, sz: 0.44, op: 0.78 },
    donjon:  { c1: '#f43f5e', c2: '#a855f7', mist: '#7c1d4e', ray: '#ff6090', rayOp: 0.12, vy: 1.65, vx: 0.35, swirl: 1.8, sz: 0.48, op: 0.82 },
    volcan:  { c1: '#ff6a14', c2: '#ffd166', mist: '#b83c10', ray: '#ff9640', rayOp: 0.14, vy: 2.45, vx: 0.90, swirl: 2.0, sz: 0.52, op: 0.88 },
    glacier: { c1: '#e0f7ff', c2: '#7ee8ff', mist: '#5ca9d6', ray: '#b8e8ff', rayOp: 0.10, vy: -1.85, vx: 1.55, swirl: 0.9, sz: 0.42, op: 0.78 },
    foret:   { c1: '#ffe885', c2: '#86efac', mist: '#5aa664', ray: '#ffe9a8', rayOp: 0.12, vy: 0.65, vx: 0.30, swirl: 1.1, sz: 0.38, op: 0.72 },
    hub:     { c1: '#ffe599', c2: '#ffd166', mist: '#d8b470', ray: '#ffdf96', rayOp: 0.065, vy: 0.42, vx: 0.35, swirl: 0.85, sz: 0.28, op: 0.42 },
    cieux:   { c1: '#fff4bd', c2: '#ffd166', mist: '#e8d8a8', ray: '#fff0b8', rayOp: 0.14, vy: 1.15, vx: 0.55, swirl: 1.2, sz: 0.44, op: 0.76 },
    plage:   { c1: '#e0f7ff', c2: '#ffe599', mist: '#7ac6d8', ray: '#ffe9b8', rayOp: 0.09, vy: 0.55, vx: 1.25, swirl: 0.8, sz: 0.36, op: 0.58 },
    caverne: { c1: '#5be0ff', c2: '#c084fc', mist: '#3d6ea8', ray: '#7ce0ff', rayOp: 0.12, vy: 0.85, vx: 0.25, swirl: 1.0, sz: 0.40, op: 0.72 }
  };

  /* v296 : part gardée des rayons du ciel (rayOp), par décor : ils blanchissaient le fond des décors clairs */
  const RAYK = { glacier: 0.22, foret: 0.3, cieux: 0.22, plage: 0.22, nuit: 0.6, volcan: 0.6, donjon: 0.85, caverne: 0.6 };

  function makeGodRayMat(hex, opacity) {
    const c = new THREE.Color(hex);
    return new THREE.ShaderMaterial({
      uniforms: { uC: { value: c }, uO: { value: opacity }, uT: U.time },
      vertexShader: `
        varying vec3 vN, vV; varying float vY;
        void main() {
          vY = uv.y;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform vec3 uC; uniform float uO, uT;
        varying vec3 vN, vV; varying float vY;
        void main() {
          float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
          float vFade = smoothstep(0.0, 0.32, vY) * (1.-smoothstep(0.22,1.0,vY));
          float shimmer = 0.85 + 0.15 * sin(uT * 0.9 + vY * 4.0);
          gl_FragColor = vec4(uC, uO * edge * vFade * shimmer);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
  }

  function buildAtmosphere(envName) {
    const T3 = J('T3');
    const QL = J('QL');
    if (!T3 || !T3.scene || !rootGrp) return;
    const key = String(envName || 'nuit').split('#')[0];
    const preset = ATMO_PRESETS[key] || ATMO_PRESETS.nuit;

    try {
      if (T3.rim && T3.rim.color) U.rimCol.value.copy(T3.rim.color);
      if (T3.hemi && T3.hemi.groundColor) U.bounceCol.value.copy(T3.hemi.groundColor);
      U.rimInt.value = (key === 'nuit' || key === 'donjon' || key === 'volcan') ? 0.78 : (key === 'hub' ? 0.36 : 0.56);
      U.bounceInt.value = key === 'hub' ? 0.18 : 0.32;
    } catch (e) { }

    clearEffects();
    if (atmoGrp && atmoTheme === key) return;
    atmoTheme = key;
    if (atmoGrp) {
      atmoGrp.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      rootGrp.remove(atmoGrp);
      atmoGrp = null;
      atmoPts = null;
    }

    atmoGrp = new THREE.Group();
    const q = QL == null ? 2 : QL;

    // Couche 1 : Particules GPU météo/élémentaires
    const count = key === 'hub' ? (q >= 2 ? 140 : q === 1 ? 80 : 36) : (q >= 2 ? 560 : q === 1 ? 280 : 110);
    const span = key === 'hub' ? 46 : 26;
    const hMax = key === 'hub' ? 18 : 13;

    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3]     = (Math.random() - 0.5) * span * 2;
      pos[i * 3 + 1] = Math.random() * hMax;
      pos[i * 3 + 2] = (Math.random() - 0.5) * span * 1.6;
      seed[i * 3]     = Math.random() * 6.283;
      seed[i * 3 + 1] = 0.55 + Math.random() * 0.95;
      seed[i * 3 + 2] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: U.time,
        uC1: { value: new THREE.Color(preset.c1) },
        uC2: { value: new THREE.Color(preset.c2) },
        uVel: { value: new THREE.Vector3(preset.vx, preset.vy, preset.swirl) },
        uSpan: { value: span },
        uH: { value: hMax },
        uSz: { value: preset.sz },
        uOp: { value: preset.op },
        uK: { value: 520 }
      },
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime, uSpan, uH, uSz, uK;
        uniform vec3 uVel;
        varying float vMix, vAlpha;
        void main() {
          float t = uTime * aSeed.y;
          vec3 p = position;
          p.y = mod(p.y + t * uVel.y + uH * 4.0, uH);
          p.x = mod(p.x + t * uVel.x + sin(t * 0.9 + aSeed.x) * uVel.z + uSpan, uSpan * 2.0) - uSpan;
          p.z += cos(t * 0.75 + aSeed.x * 1.3) * uVel.z * 0.7;
          float hNorm = p.y / uH;
          vAlpha = smoothstep(0.0, 0.14, hNorm) * (1.0 - smoothstep(0.78, 1.0, hNorm)) * (0.55 + 0.45 * sin(t * 2.6 + aSeed.x));
          vMix = aSeed.z;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(uSz * (0.65 + 0.75 * aSeed.z) * uK / max(1.0, -mv.z), 1.5, 20.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform vec3 uC1, uC2;
        uniform float uOp;
        varying float vMix, vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          float core = pow(1.0 - d, 2.1);
          vec3 col = mix(uC1, uC2, vMix);
          col = mix(col, vec3(1.0), pow(1.0 - d, 5.0) * 0.55);
          gl_FragColor = vec4(col, core * vAlpha * uOp);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    atmoPts = new THREE.Points(geo, mat);
    atmoPts.frustumCulled = false;
    atmoPts.renderOrder = 4;
    atmoGrp.add(atmoPts);

    // Couche 2 : Brume volumétrique rasante au sol (100 % GPU) sur les arènes de combat
    if (q >= 1 && key !== 'hub') {
      const mc = q >= 2 ? 42 : 20;
      const mp = new Float32Array(mc * 3), ms = new Float32Array(mc * 3);
      for (let i = 0; i < mc; i++) {
        const a = Math.random() * 6.283, rad = 3.0 + Math.random() * 14.0;
        mp[i * 3] = Math.cos(a) * rad;
        mp[i * 3 + 1] = 0.45 + Math.random() * 1.1;
        mp[i * 3 + 2] = Math.sin(a) * rad * 0.72;
        ms[i * 3] = Math.random() * 6.283;
        ms[i * 3 + 1] = 0.25 + Math.random() * 0.35;
        ms[i * 3 + 2] = 3.2 + Math.random() * 3.4;
      }
      const mg = new THREE.BufferGeometry();
      mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
      mg.setAttribute('aSeed', new THREE.BufferAttribute(ms, 3));
      const mm = new THREE.ShaderMaterial({
        uniforms: { uTime: U.time, uC: { value: new THREE.Color(preset.mist) }, uK: { value: 520 } },
        vertexShader: `
          attribute vec3 aSeed; uniform float uTime, uK; varying float vA;
          void main() {
            float t = uTime * aSeed.y;
            vec3 p = position;
            p.x += sin(t + aSeed.x) * 2.2;
            p.z += cos(t * 0.8 + aSeed.x) * 1.6;
            vA = 0.14 * (0.6 + 0.4 * sin(t * 1.3 + aSeed.x));
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_PointSize = clamp(aSeed.z * uK / max(2.0, -mv.z), 12.0, 140.0);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          precision highp float; uniform vec3 uC; varying float vA;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            if (d > 1.0) discard;
            float a = pow(1.0 - d, 2.2) * vA;
            gl_FragColor = vec4(uC, a);
          }
        `,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
      });
      const mist = new THREE.Points(mg, mm);
      mist.frustumCulled = false;
      mist.renderOrder = 2;
      mist.userData.isMist = 1;
      atmoGrp.add(mist);
    }

    // Couche 3 : God-Rays volumétriques doux depuis le ciel (Lumen-like)
    if (q >= 1) {
      const rMat = makeGodRayMat(preset.ray, preset.rayOp * (RAYK[key] || 1));
      const rGeo = new THREE.CylinderGeometry(key === 'hub' ? 3.2 : 1.5, key === 'hub' ? 8.5 : 4.2, key === 'hub' ? 36 : 22, 14, 1, true);
      const spots = key === 'hub'
        ? [[-14, 16, -12, 0.22, -0.34], [6, 17, -18, 0.18, -0.30], [22, 16, -6, 0.20, -0.32]]
        : [[-6.5, 10, -4.5, 0.16, -0.28], [0.5, 10.5, -6.0, 0.14, -0.25], [6.5, 10, -4.0, 0.16, -0.28]];
      spots.forEach(([x, y, z, rx, rz]) => {
        const ray = new THREE.Mesh(rGeo, rMat);
        ray.position.set(x, y, z);
        ray.rotation.set(rx, 0, rz);
        ray.frustumCulled = false;
        ray.renderOrder = 3;
        atmoGrp.add(ray);
      });
    }

    rootGrp.add(atmoGrp);
  }

  /* ==================== 3. CHAOS-LIKE : DÉBRIS 3D, CRATÈRES FISSURÉS & ONDES DE CHOC 3D ==================== */
  const MAX_DEBRIS = 96;
  let debrisMesh = null;
  const debrisPool = [];
  const _dObj = new THREE.Object3D();
  const _dCol = new THREE.Color();

  const MAX_CRATERS = 8;
  const craters = [];
  const MAX_WAVES = 6;
  const waves = [];
  let craterTex = null;

  /* v296 effets : fissures au sol et éclats de pierre des coups critiques et des ultimes.
     vie (ms) et taille (m) de la fissure, force = clarté la plus haute, pierre = teinte des éclats, teinte = couleur du bord et du fil de la fissure par élément */
  const CRACK = { vie: 2000, taille: 5.6, force: 0.95, pierre: '#a89c92', teinte: { feu: ['255,120,40', '255,240,190'], eau: ['130,215,255', '255,255,255'], nature: ['130,200,50', '240,255,190'], lumiere: ['255,190,70', '255,252,230'], ombre: ['150,70,255', '250,205,255'] } };
  /* le dessin : [branches, écart de direction par pas, largeur, chance de ramifier, angle des rameaux, longueur mini, longueur en plus, halo au centre] */
  const CRACK_D = {
    feu: [15, .75, 2.3, .42, .7, 70, 44, .5],        // braises : cassures irrégulières, points chauds
    eau: [12, .16, 2.5, .85, 1.05, 84, 32, .34],     // givre : aiguilles droites à barbes régulières
    nature: [11, .85, 2.7, .55, .8, 74, 42, .3],     // racines : tortueuses, plus épaisses à la base
    lumiere: [18, .22, 2.3, .25, .5, 56, 62, .5],    // rayons brisés, longueurs inégales
    ombre: [13, 1.15, 2.4, .6, 1.2, 66, 50, .16]     // néant : éclairs cassés, centre presque vide
  };
  let elParCouleur = null;
  function elDe(col) {
    if (!elParCouleur) { const E = J('ELS'); elParCouleur = {}; if (E) for (const k in E) elParCouleur[E[k].c] = k; }
    const F = J('FXU');
    return elParCouleur[col] || (F && F.tpl && CRACK_D[F.tpl.el] ? F.tpl.el : 'feu');
  }
  function makeCraterTex(el) {
    if (!craterTex) craterTex = {};
    if (!CRACK_D[el]) el = 'feu';
    if (craterTex[el]) return craterTex[el];
    const S = 256, c = S / 2, D = CRACK_D[el], cv = document.createElement('canvas'); cv.width = cv.height = S;
    const x = cv.getContext('2d');
    let sd = 7 + el.length * 131 + el.charCodeAt(0) * 17; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;   // hasard à part : le même dessin sur tous les écrans
    const g = x.createRadialGradient(c, c, 1, c, c, S * .44);
    const teint = CRACK.teinte[el], h = o => 'rgba(' + teint[0] + ',' + o + ')';
    g.addColorStop(0, h(D[7])); g.addColorStop(.3, h(D[7] * .28)); g.addColorStop(1, h(0));
    x.fillStyle = g; x.fillRect(0, 0, S, S); x.lineCap = 'round';
    const T = [], trait = (ax, ay, bx, by, w, o) => T.push([ax, ay, bx, by, w, o]);
    const br = (px, py, a, l, w, d) => {
      const n = el === 'nature' ? 11 : 7;
      for (let i = 0; i < n; i++) {
        const f = 1 - i / n; a += (R() - .5) * D[1];
        const qx = px + Math.cos(a) * l / n, qy = py + Math.sin(a) * l / n;
        if (Math.hypot(qx - c, qy - c) > S * .485) return;
        trait(px, py, qx, qy, Math.max(.55, w * f), .9 * f + .08);
        if (el === 'feu' && d === 0 && R() < .22) trait(qx, qy, qx + .1, qy, 3 + R() * 2.5, .85);
        px = qx; py = qy;
        if (d < 2 && i > 0) {
          if (el === 'eau' && d === 0) { br(px, py, a + D[4], l * .24 * f + 4, w * .55, 2); br(px, py, a - D[4], l * .24 * f + 4, w * .55, 2); }
          else if (R() < D[3]) br(px, py, a + (R() < .5 ? -1 : 1) * D[4] * (.7 + R() * .6), l * .42 * f + 7, w * .6, d + 1);
        }
      }
    };
    for (let i = 0; i < D[0]; i++) { const a = i / D[0] * 6.283 + (R() - .5) * .3; br(c + Math.cos(a) * 6, c + Math.sin(a) * 6, a, D[5] + R() * D[6], D[2], 0); }
    // quatre passes : la pierre ouverte (sombre, elle se lit sur les sols clairs), la lueur, le bord à la couleur de l'élément, puis le fil brûlant
    [['16,9,14', 2, 2.6, .72], [teint[0], 3.4, 0, .16], [teint[0], 1.35, 0, 1], [teint[1], .4, 0, .9]].forEach(([k, f, plus, o]) => T.forEach(t => {
      x.strokeStyle = 'rgba(' + k + ',' + t[5] * o + ')'; x.lineWidth = t[4] * f + plus; x.beginPath(); x.moveTo(t[0], t[1]); x.lineTo(t[2], t[3]); x.stroke();
    }));
    const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; t.needsUpdate = true;
    return (craterTex[el] = t);
  }
  /* éclat de pierre : l'octaèdre est cabossé (les sommets d'un même coin bougent ensemble), même nombre de triangles */
  const coins = [];
  function cabosse(geo) {
    const p = geo.attributes.position, K = {}; let n = 3;
    for (let i = 0; i < p.count; i++) {
      const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 100)).join();
      const nouveau = !K[k];
      const d = K[k] || (K[k] = [0, 1, 2].map(j => Math.sin(++n * 12.9 + j * 4.1)));
      p.setXYZ(i, p.getX(i) + d[0] * .055, p.getY(i) + d[1] * .055, p.getZ(i) + d[2] * .055);
      if (nouveau) coins.push(p.getX(i), p.getY(i), p.getZ(i));
    }
    p.needsUpdate = true; geo.computeVertexNormals();
  }

  // Le sommet le plus bas varie avec la rotation et le fondu de chaque éclat.
  function toucheSol(d, e, sec) {
    if (d.y > .55) return;
    let bas = 0;
    for (let j = 0; j < coins.length; j += 3) {
      bas = Math.min(bas, e[1] * coins[j] + e[5] * coins[j + 1] + e[9] * coins[j + 2]);
    }
    const contact = .025 - bas;
    if (d.y > contact) return;
    e[13] = d.y = contact;
    if (d.vy < -Math.max(.5, 23 * sec)) {
      d.vy *= -.45;
      d.vx *= .68; d.vz *= .68;
      d.vrx *= .6; d.vry *= .6; d.vrz *= .6;
    } else {
      d.vy = d.vrx = d.vry = d.vrz = 0;
      const frein = Math.exp(-10 * sec);
      d.vx *= frein; d.vz *= frein;
    }
  }

  function initChaos() {
    if (!rootGrp || debrisMesh) return;
    // Éclats anguleux de roche/cristal (plus de grosses boules !)
    const rockGeo = new THREE.OctahedronGeometry(0.15, 0);
    cabosse(rockGeo);
    const rockMat = new THREE.MeshStandardMaterial({
      color: CRACK.pierre,
      roughness: 0.94,
      metalness: 0.04,
      flatShading: true
    });
    debrisMesh = new THREE.InstancedMesh(rockGeo, rockMat, MAX_DEBRIS);
    debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    debrisMesh.castShadow = true;
    debrisMesh.frustumCulled = false;
    _dObj.scale.setScalar(0);
    _dObj.updateMatrix();
    for (let i = 0; i < MAX_DEBRIS; i++) {
      debrisMesh.setMatrixAt(i, _dObj.matrix);
      debrisMesh.setColorAt(i, _dCol.set('#5a5068'));
      debrisPool.push({
        life: 0, l0: 1,
        x: 0, y: -10, z: 0,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vrx: 0, vry: 0, vrz: 0,
        sc: 1
      });
    }
    debrisMesh.instanceMatrix.needsUpdate = true;
    if (debrisMesh.instanceColor) debrisMesh.instanceColor.needsUpdate = true;
    rootGrp.add(debrisMesh);

    const cGeo = new THREE.PlaneGeometry(1, 1);
    const tex = makeCraterTex('feu');
    ['eau', 'nature', 'lumiere', 'ombre'].forEach(makeCraterTex);   // dessinées une fois pour toutes, partagées
    for (let i = 0; i < MAX_CRATERS; i++) {
      const m = new THREE.Mesh(
        cGeo,
        new THREE.MeshBasicMaterial({
          map: tex,
          color: '#ffd166',
          transparent: true,
          opacity: 0,
          depthWrite: false,
          toneMapped: false
        })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.145;
      m.renderOrder = 4;
      m.visible = false;
      rootGrp.add(m);
      craters.push({ mesh: m, life: 0, l0: 3400, maxSc: 4.5 });
    }

    // Ondes de choc fines & incisives (RingGeometry fine + gradient, plus de gros donuts épais)
    const wGeo = new THREE.RingGeometry(0.91, 1.0, 56);
    for (let i = 0; i < MAX_WAVES; i++) {
      const w = new THREE.Mesh(
        wGeo,
        new THREE.MeshBasicMaterial({
          color: '#ffd166',
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          toneMapped: false
        })
      );
      w.rotation.x = -Math.PI / 2;
      w.position.y = 0.18;
      w.renderOrder = 5;
      w.visible = false;
      rootGrp.add(w);
      waves.push({ mesh: w, life: 0, l0: 680, maxR: 6.5 });
    }
  }

  // Réutiliser la trace de cette cible, puis une place libre ou la plus effacée.
  function traceImpact(pool, pos) {
    let libre, ancienne;
    for (const tr of pool) {
      if (tr.life <= 0) { if (!libre) libre = tr; continue }
      const p = tr.mesh.position;
      if ((pos.x - p.x) ** 2 + (pos.z - p.z) ** 2 < .16) return tr;
      if (!ancienne || tr.life / tr.l0 < ancienne.life / ancienne.l0) ancienne = tr;
    }
    return libre || ancienne;
  }

  function spawnImpact(pos, col, power) {
    if (!inited || !pos) return;
    const QL = J('QL');
    if (QL === 0) return;
    const pwr = Math.max(0.4, Math.min(2.2, power == null ? 1.0 : power));
    const count = Math.round((QL >= 2 ? 26 : 14) * pwr);
    const elemCol = new THREE.Color(col || '#ffd166');
    const el = elDe(col);
    const stoneCol = new THREE.Color('#8a8078'), sombre = new THREE.Color('#544c50');
    const hotCol = stoneCol.clone().lerp(elemCol, 0.55);   // un éclat sur six seulement garde la couleur de l'élément

    let spawned = 0;
    for (let i = 0; i < MAX_DEBRIS && spawned < count; i++) {
      const d = debrisPool[i];
      if (d.life > 0) continue;
      const a = Math.random() * Math.PI * 2;
      const spd = (2.6 + Math.random() * 5.2) * Math.sqrt(pwr);
      d.life = d.l0 = 1450 + Math.random() * 900;
      d.x = pos.x + Math.cos(a) * (0.45 + Math.random() * 0.4);
      d.y = Math.max(0.32, (pos.y || 0) * 0.3 + 0.45 + Math.random() * 0.5);
      d.z = pos.z + Math.sin(a) * (0.45 + Math.random() * 0.4);
      d.vx = Math.cos(a) * spd;
      d.vy = (4.6 + Math.random() * 5.8) * Math.sqrt(pwr);
      d.vz = Math.sin(a) * spd;
      d.rx = Math.random() * 6; d.ry = Math.random() * 6; d.rz = Math.random() * 6;
      d.vrx = (Math.random() - 0.5) * 14;
      d.vry = (Math.random() - 0.5) * 14;
      d.vrz = (Math.random() - 0.5) * 14;
      d.sc = (0.45 + Math.random() * 0.72) * (0.85 + pwr * 0.18);
      d.ax = 0.6 + Math.random() * 0.6;
      d.ay = 0.55 + Math.random() * 0.75;
      d.az = 0.5 + Math.random() * 0.6;
      _dObj.position.set(d.x, d.y, d.z);
      _dObj.rotation.set(d.rx, d.ry, d.rz);
      _dObj.scale.set(d.sc * d.ax, d.sc * d.ay, d.sc * d.az);
      _dObj.updateMatrix();
      debrisMesh.setMatrixAt(i, _dObj.matrix);
      _dCol.copy(spawned % 6 === 0 ? hotCol : spawned % 2 ? stoneCol : sombre);
      debrisMesh.setColorAt(i, _dCol);
      spawned++;
    }
    if (spawned) {
      debrisMesh.instanceMatrix.needsUpdate = true;
      if (debrisMesh.instanceColor) debrisMesh.instanceColor.needsUpdate = true;
    }

    // Cratère lumineux fissuré au sol (visible dès la frame 0)
    const cr = traceImpact(craters, pos);
    if (cr) {
      cr.life = cr.l0 = CRACK.vie + pwr * 200;
      cr.maxSc = CRACK.taille + pwr * 2.1;
      cr.mesh.material.map = makeCraterTex(el);
      cr.mesh.position.set(pos.x, 0.145, pos.z);
      cr.mesh.rotation.z = Math.random() * Math.PI * 2;
      cr.mesh.material.color.set('#ffffff');
      cr.mesh.material.opacity = CRACK.force;
      cr.mesh.scale.setScalar(cr.maxSc * 0.72);
      cr.mesh.visible = true;
    }

    // Onde de choc 3D en expansion rapide
    const wv = traceImpact(waves, pos);
    if (wv) {
      wv.life = wv.l0 = 640 + pwr * 180;
      wv.maxR = 4.8 + pwr * 2.8;
      wv.mesh.position.set(pos.x, 0.18, pos.z);
      wv.mesh.material.color.set(col || '#ffd166');
      wv.mesh.material.opacity = 0.92;
      wv.mesh.scale.setScalar(1.2);
      wv.mesh.visible = true;
    }

    // Flash lumineux dynamique PointLight (Lumen dynamic bounce)
    const T3 = J('T3');
    if (T3 && T3.fl) {
      T3.fl.color.set(col || '#ffd166');
      T3.fl.position.set(pos.x, Math.max(1.4, (pos.y || 0) + 1.2), pos.z);
      T3.fl.intensity = Math.max(T3.fl.intensity, 3.8 * pwr);
    }
  }

  /* ==================== 4. SEQUENCER-LIKE : HIT-STOP, FOV PUNCH & ONDE CHROMATIQUE ==================== */
  let hitStopRem = 0;
  let fovPunch = 0;
  let fovBase = 58;
  let fxUpgraded = false;

  function upgradePostFX() {
    if (fxUpgraded) return;
    const FX = J('FX');
    if (!FX || !FX.on || !FX.comp || !FX.comp.uniforms) return;
    fxUpgraded = true;
    FX.comp.uniforms.uShock = U.shock;
    FX.comp.uniforms.uChroma = U.chroma;
    FX.comp.fragmentShader =
      'precision highp float;varying vec2 vU;' +
      'uniform sampler2D t,b1,b2;uniform float uT,uShock,uChroma;uniform vec2 uPx;uniform vec3 uG;' +
      'float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}' +
      'void main(){' +
      '  vec2 q=vU-.5; float r=length(q); vec2 dir=r>1e-4?q/r:vec2(0.);' +
      '  vec2 uv=vU;' +
      '  vec3 c;' +
      '  if(uChroma>0.001){' +
      '    float ca=uChroma*0.0042*smoothstep(0.14,0.82,r);' +
      '    c=vec3(texture2D(t,uv+dir*ca).r,texture2D(t,uv).g,texture2D(t,uv-dir*ca).b);' +
      '    if(uShock>0.001){' +
      '      vec3 bR=(texture2D(t,uv-dir*uShock*0.010).rgb+texture2D(t,uv-dir*uShock*0.020).rgb)*0.5;' +
      '      c=mix(c,bR,uShock*0.26*smoothstep(0.24,0.85,r));' +
      '    }' +
      '  }else{' +
      '    c=texture2D(t,uv).rgb;' +
      '  }' +
      '  vec3 n=texture2D(t,uv+vec2(uPx.x,0.)).rgb+texture2D(t,uv-vec2(uPx.x,0.)).rgb+texture2D(t,uv+vec2(0.,uPx.y)).rgb+texture2D(t,uv-vec2(0.,uPx.y)).rgb;' +
      '  c=clamp(c+(c-n*.25)*.48,0.,1.);' +
      '  float bMul=1.0+uShock*0.48;' +
      '  c+=(texture2D(b1,uv).rgb*.45+texture2D(b2,uv).rgb*.58)*bMul*(1.-.55*dot(c,vec3(.33)));' +
      '  c*=mix(.68,1.,(1.-smoothstep(.26,.84,length(q*vec2(1.,.82)))));' +
      '  c=mix(c,c*c*(3.-2.*c),.22);' +
      '  float l=dot(c,vec3(.299,.587,.114));' +
      '  c*=mix(uG,vec3(1.),smoothstep(0.,.7,l));' +
      '  c=mix(vec3(l),c,1.08);' +
      '  c+=(hs(uv*731.+uT)-.5)*.015;' +
      '  gl_FragColor=vec4(c,1.);' +
      '}';
    FX.comp.needsUpdate = true;
  }

  function ultImpact(pos, col, power) {
    const pwr = power == null ? 1.4 : power;
    spawnImpact(pos, col, pwr);
    U.shock.value = Math.min(0.85, Math.max(U.shock.value, 0.55 * pwr));
    U.chroma.value = Math.min(0.85, Math.max(U.chroma.value, 0.55 * pwr));
    fovPunch = Math.min(7.5, 4.5 * pwr);
    hitStopRem = 115;
    try {
      const T3 = J('T3');
      if (T3 && T3.camera) fovBase = T3.camera.fov < 52 ? 58 : T3.camera.fov;
    } catch (e) { }
  }

  function critImpact(pos, col) {
    spawnImpact(pos, col, 0.72);
    U.chroma.value = Math.max(U.chroma.value, 0.36);
    U.shock.value = Math.max(U.shock.value, 0.30);
    fovPunch = Math.max(fovPunch, 2.4);
  }

  /* ==================== 5. DRACO / NANITE-LIKE : CHARGEUR GLB COMPRESSÉ À LA DEMANDE ==================== */
  let dracoReady = null;
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = res;
      s.onerror = rej;
      document.head.appendChild(s);
    });
  }
  function getDracoLoader() {
    if (dracoReady) return dracoReady;
    dracoReady = (async () => {
      try {
        if (!THREE.GLTFLoader) {
          await loadScript('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js');
        }
        if (!THREE.DRACOLoader) {
          await loadScript('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/DRACOLoader.js');
        }
        const gltf = new THREE.GLTFLoader();
        const draco = new THREE.DRACOLoader();
        draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/draco/gltf/');
        gltf.setDRACOLoader(draco);
        return gltf;
      } catch (e) {
        return null;
      }
    })();
    return dracoReady;
  }

  function parseDracoGLB(arrayBuffer) {
    return getDracoLoader().then(loader => {
      if (!loader) return null;
      return new Promise(resolve => {
        loader.parse(arrayBuffer, '', gltf => {
          const sc = gltf && gltf.scene;
          if (sc) enhanceModel(sc, 1.15);
          resolve(sc || null);
        }, () => resolve(null));
      });
    });
  }

  /* ==================== BOUCLE FRAME (60 FPS, ZERO GC) ==================== */
  function step(t, dt) {
    if (!inited) return;
    const sec = Math.min(0.05, (dt || 16) / 1000);
    U.time.value = (t || 0);

    if (U.shock.value > 0.001) U.shock.value *= Math.exp(-sec * 6.0);
    else U.shock.value = 0;
    if (U.chroma.value > 0.001) U.chroma.value *= Math.exp(-sec * 7.2);
    else U.chroma.value = 0;

    if (hitStopRem > 0) hitStopRem -= (dt || 16);   /* v283 : la vitesse du jeu (ts) n'est plus touchée ici */

    const T3 = J('T3');
    if (T3 && T3.camera) {
      if (fovPunch > 0.02) {
        fovPunch *= Math.exp(-sec * 9.0);
        const targetFov = Math.max(44, Math.min(68, fovBase - fovPunch));
        if (Math.abs(T3.camera.fov - targetFov) > 0.05) {
          T3.camera.fov = targetFov;
          T3.camera.updateProjectionMatrix();
        }
      }
      const h = (T3.renderer && T3.renderer.domElement && T3.renderer.domElement.height) || 720;
      const uK = h / (2 * Math.tan((T3.camera.fov * Math.PI) / 360));
      if (atmoPts && atmoPts.material && atmoPts.material.uniforms.uK) atmoPts.material.uniforms.uK.value = uK;
      if (atmoGrp) {
        atmoGrp.children.forEach(ch => {
          if (ch.userData && ch.userData.isMist && ch.material && ch.material.uniforms.uK) ch.material.uniforms.uK.value = uK;
        });
      }
    }

    // Physique Chaos : débris 3D balistiques
    if (debrisMesh) {
      let dirty = false;
      for (let i = 0; i < MAX_DEBRIS; i++) {
        const d = debrisPool[i];
        if (d.life <= 0) continue;
        dirty = true;
        d.life -= (dt || 16);
        if (d.life <= 0) {
          _dObj.position.set(0, -20, 0);
          _dObj.scale.setScalar(0);
          _dObj.updateMatrix();
          debrisMesh.setMatrixAt(i, _dObj.matrix);
          continue;
        }
        d.vy -= 19.5 * sec;
        d.x += d.vx * sec;
        d.y += d.vy * sec;
        d.z += d.vz * sec;
        d.rx += d.vrx * sec;
        d.ry += d.vry * sec;
        d.rz += d.vrz * sec;
        const fade = Math.min(1, d.life / 450);
        _dObj.position.set(d.x, d.y, d.z);
        _dObj.rotation.set(d.rx, d.ry, d.rz);
        _dObj.scale.set(d.sc * (d.ax || 0.7) * fade, d.sc * (d.ay || 1.4) * fade, d.sc * (d.az || 0.5) * fade);
        _dObj.updateMatrix();
        toucheSol(d, _dObj.matrix.elements, sec);
        debrisMesh.setMatrixAt(i, _dObj.matrix);
      }
      if (dirty) debrisMesh.instanceMatrix.needsUpdate = true;
    }

    // Cratères fissurés
    for (let i = 0; i < craters.length; i++) {
      const cr = craters[i];
      if (cr.life <= 0) continue;
      cr.life -= (dt || 16);
      if (cr.life <= 0) { cr.mesh.visible = false; continue; }
      const p = 1 - cr.life / cr.l0;
      const sc = p < 0.08 ? cr.maxSc * (0.72 + 0.28 * (p / 0.08)) : cr.maxSc;
      cr.mesh.scale.setScalar(sc);
      cr.mesh.material.opacity = Math.max(0, Math.min(CRACK.force, (1 - p) * 1.45));
    }

    // Ondes de choc 3D
    for (let i = 0; i < waves.length; i++) {
      const wv = waves[i];
      if (wv.life <= 0) continue;
      wv.life -= (dt || 16);
      if (wv.life <= 0) { wv.mesh.visible = false; continue; }
      const p = 1 - wv.life / wv.l0;
      const ease = 1 - Math.pow(1 - p, 2.4);
      wv.mesh.scale.setScalar(1.2 + ease * wv.maxR);
      wv.mesh.material.opacity = Math.max(0, (1 - p) * 0.92);
    }
  }

  const tempMeshes = [];
  function clearEffects() {
    for (let i = 0; i < craters.length; i++) { craters[i].life = 0; craters[i].mesh.visible = false; }
    for (let i = 0; i < waves.length; i++) { waves[i].life = 0; waves[i].mesh.visible = false; }
    if (debrisMesh) {
      _dObj.position.set(0, -20, 0);
      _dObj.scale.setScalar(0);
      _dObj.updateMatrix();
      for (let i = 0; i < MAX_DEBRIS; i++) {
        debrisPool[i].life = 0;
        debrisMesh.setMatrixAt(i, _dObj.matrix);
      }
      debrisMesh.instanceMatrix.needsUpdate = true;
    }
    while (tempMeshes.length) {
      const tm = tempMeshes.pop();
      if (tm && rootGrp) rootGrp.remove(tm);
      if (tm && tm.geometry) tm.geometry.dispose();
      if (tm && tm.material) tm.material.dispose();
    }
    U.shock.value = 0; U.chroma.value = 0; hitStopRem = 0; fovPunch = 0;
  }

  // Pilier/rayon lumineux 3D cinématique temporaire (pour démonstration Sequencer / scellement)
  function spawnPillar(pos, col, rad, h) {
    if (!rootGrp || !pos) return;
    const mat = makeGodRayMat(col || '#ffd166', 0.85);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rad || 1.1, (rad || 1.1) * 1.6, h || 18, 18, 1, true), mat);
    mesh.position.set(pos.x, (h || 18) * 0.48, pos.z);
    mesh.renderOrder = 6;
    rootGrp.add(mesh);
    tempMeshes.push(mesh);
    return mesh;
  }

  function init(ev) {
    EV = ev;
    const T3 = J('T3');
    if (!T3 || !T3.scene || inited) return;
    inited = true;
    rootGrp = new THREE.Group();
    rootGrp.name = 'moteur_aaa';
    T3.scene.add(rootGrp);
    initChaos();
    upgradePostFX();
    buildAtmosphere(T3.envName || 'hub');
  }

  window.MoteurAAA = {
    init,
    onEnv: buildAtmosphere,
    enhanceModel,
    impact: spawnImpact,
    ultImpact,
    critImpact,
    spawnPillar,
    step,
    clear: clearEffects,
    parseDracoGLB,
    _ev: J
  };
})();
