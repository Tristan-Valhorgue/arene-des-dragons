/* Arène des Dragons — Refonte 3D & Shaders AAA pour TOUS les Dragons Jouables (window.DragonsAAA3D)
   S'applique directement sur les 54 modèles 3D sculptés Blender v2 (creatures.js) ET les dragons procéduraux :
   1. Lumen PBR : boost IBL envMapIntensity + relief spéculaire humide/métallique adapté à chaque élément
   2. Shader GPU élémentaire animé (chaîné proprement sur la matière creatures.js sans casser crRim/emissiveMap) :
      - Feu     : veines de magma incandescentes pulsantes + rim volcanique
      - Eau     : caustiques océaniques glissant sur les écailles humides + rim cyan
      - Nature  : sève d'émeraude et reflets dorés ascendants + rim forêt
      - Lumière : reflet or bruni & champagne cristallin (anti-surexposition Bloom) + rim solaire
      - Ombre   : nébuleuse améthyste + étoiles rondes scintillantes + rim astral
   3. Halos dorsaux 3D contre-rotatifs (Épiques & Légendaires) auto-calibrés sur la BoundingBox réelle du GLB
   4. Auras Niagara 100 % GPU (Rares, Épiques & Légendaires) — 60 FPS PC & mobile, 0 fuite mémoire. */
(function () {
  'use strict';
  if (!window.THREE) return;

  const T = THREE, PI = Math.PI;
  const U_TIME = { value: 0 };
  const ACTIVE = [];

  const EL_CFG = {
    feu:     { c1: '#ff5214', c2: '#ffbe3b', met: '#d98a1c', dark: '#28110c', rim: '#ff7b29', rimK: 0.46, mode: 0, vy: 0.85, sw: 1.35 },
    eau:     { c1: '#0284c7', c2: '#38bdf8', met: '#94a3b8', dark: '#092746', rim: '#38bdf8', rimK: 0.44, mode: 1, vy: 0.58, sw: 1.85 },
    nature:  { c1: '#22c55e', c2: '#eab308', met: '#c99324', dark: '#173822', rim: '#7cf282', rimK: 0.44, mode: 2, vy: 0.52, sw: 1.15 },
    lumiere: { c1: '#d98a12', c2: '#f5b82e', met: '#c98e1a', dark: '#d6c198', rim: '#ffd166', rimK: 0.24, mode: 3, vy: 0.68, sw: 1.40 },
    ombre:   { c1: '#a855f7', c2: '#f43f5e', met: '#cbd5e1', dark: '#170a2b', rim: '#c084fc', rimK: 0.58, mode: 4, vy: -0.42, sw: 2.05 }
  };

  const RAR_K = { C: 0.48, R: 0.72, E: 0.96, L: 1.18 };

  /* ==================== 1. SHADER GPU ÉLÉMENTAIRE ANIMÉ (CHAÎNÉ SUR CREATURES.JS) ==================== */
  function injectDragonShader(mat, cfg, rk, isV2) {
    if (!mat || !mat.isMeshStandardMaterial || mat.userData._drgAaa || mat.userData._titAaa) return;
    mat.userData._drgAaa = 1;
    const prev = mat.onBeforeCompile;
    const pk = mat.customProgramCacheKey;
    const dflt = prev === T.Material.prototype.onBeforeCompile;
    const tierTag = rk >= 1.05 ? 'L' : rk >= 0.85 ? 'E' : rk >= 0.6 ? 'R' : 'C';
    const key = (dflt ? '' : (pk ? pk.call(mat) : 'p')) + '|drgv3_' + cfg.mode;

    const uC1 = { value: new T.Color(cfg.c1) };
    const uC2 = { value: new T.Color(cfg.c2) };
    const uRim = { value: new T.Color(cfg.rim) };
    const kGlow = (cfg.mode === 3 ? 0.24 : 0.68) * rk;
    const kRim = cfg.rimK * (0.65 + rk * 0.42);
    const uK = { value: new T.Vector2(kGlow, kRim) };

    mat.onBeforeCompile = function (sh, r) {
      if (!dflt) prev.call(this, sh, r);
      sh.uniforms.uDrgT = U_TIME;
      sh.uniforms.uDrgC1 = uC1;
      sh.uniforms.uDrgC2 = uC2;
      sh.uniforms.uDrgRim = uRim;
      sh.uniforms.uDrgK = uK;

      sh.vertexShader = 'varying vec3 vDrgP;\n' + sh.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvDrgP = position;'
      );

      let elemCode = '';
      if (cfg.mode === 0) {
        // Feu : veines de magma vivantes qui respirent dans les écailles
        elemCode = `
          float _d1 = sin(vDrgP.x * 8.5 + sin(vDrgP.y * 6.0 - uDrgT * 1.9) * 1.6);
          float _d2 = cos(vDrgP.z * 8.0 + cos(vDrgP.y * 6.8 + uDrgT * 1.4) * 1.5);
          float _cr = pow(clamp(1.0 - abs(_d1 * _d2), 0.0, 1.0), 10.5);
          float _pl = 0.62 + 0.38 * sin(uDrgT * 2.6 - vDrgP.y * 2.6);
          vec3 _dGlow = mix(uDrgC1, uDrgC2, _cr) * (_cr * (uDrgK.x * 1.15) * _pl);
        `;
      } else if (cfg.mode === 1) {
        // Eau : caustiques océaniques bioluminescentes sur les écailles humides
        elemCode = `
          float _w1 = sin(vDrgP.y * 7.5 - uDrgT * 2.5 + sin(vDrgP.x * 5.0) * 1.4);
          float _w2 = sin((vDrgP.x + vDrgP.z) * 6.8 + uDrgT * 2.0);
          float _ca = pow(clamp((_w1 * 0.5 + 0.5) * (_w2 * 0.5 + 0.5), 0.0, 1.0), 4.0);
          vec3 _dGlow = mix(uDrgC1, uDrgC2, _ca) * (_ca * (uDrgK.x * 0.78));
        `;
      } else if (cfg.mode === 2) {
        // Nature : sève d'émeraude et reflets dorés vivants
        elemCode = `
          float _s1 = sin(vDrgP.y * 5.8 - uDrgT * 1.7 + vDrgP.x * 3.6) * 0.5 + 0.5;
          float _s2 = sin(vDrgP.z * 6.8 + uDrgT * 1.2) * 0.5 + 0.5;
          float _sp = pow(_s1 * _s2, 3.6);
          vec3 _dGlow = mix(uDrgC1, uDrgC2, _s1 * 0.45) * (_sp * (uDrgK.x * 0.82));
        `;
      } else if (cfg.mode === 3) {
        // Lumière : éclat champagne & or bruni irisé (zéro surexposition Bloom)
        elemCode = `
          float _sh = sin(vDrgP.y * 6.2 - uDrgT * 2.3 + vDrgP.z * 4.0) * 0.5 + 0.5;
          float _pr = pow(_sh, 3.6) * (0.7 + 0.3 * sin(uDrgT * 2.6));
          vec3 _dGlow = mix(uDrgC1, uDrgC2, _sh) * (_pr * (uDrgK.x * 0.88));
        `;
      } else {
        // Ombre : nébuleuse améthyste + étoiles rondes cosmiques scintillantes
        elemCode = `
          float _n1 = sin(vDrgP.x * 8.2 + uDrgT * 1.6) * cos(vDrgP.y * 7.2 - uDrgT * 1.3);
          float _n2 = sin(vDrgP.z * 8.8 - uDrgT * 2.0);
          float _vd = pow(clamp(abs(_n1 * _n2), 0.0, 1.0), 4.0);
          vec2 _sc = vDrgP.xy * 10.5 + vec2(vDrgP.z * 3.2, -vDrgP.z * 2.8);
          vec2 _id = floor(_sc);
          vec2 _gv = fract(_sc) - 0.5;
          float _h = fract(sin(dot(_id, vec2(127.1, 311.7))) * 43758.5453);
          float _tw = 0.55 + 0.45 * sin(uDrgT * 3.1 + _h * 24.0);
          float _st = smoothstep(0.24, 0.04, length(_gv)) * step(0.84, _h) * _tw;
          vec3 _dGlow = mix(uDrgC1, uDrgC2, _vd) * (_vd * (uDrgK.x * 0.98)) + mix(uDrgC1, uDrgC2, fract(_h * 7.1)) * (_st * (uDrgK.x * 1.15));
        `;
      }

      sh.fragmentShader = sh.fragmentShader
        .replace(
          'void main() {',
          'uniform float uDrgT;uniform vec3 uDrgC1,uDrgC2,uDrgRim;uniform vec2 uDrgK;varying vec3 vDrgP;\nvoid main() {'
        )
        .replace(
          '#include <tonemapping_fragment>',
          `{
            vec3 _dn = normalize(normal);
            vec3 _dv = normalize(vViewPosition);
            float _dfr = pow(clamp(1.0 - abs(dot(_dn, _dv)), 0.0, 1.0), 2.5);
            ${elemCode}
            gl_FragColor.rgb += _dGlow + uDrgRim * (_dfr * uDrgK.y);
          }
          #include <tonemapping_fragment>`
        );
    };
    mat.customProgramCacheKey = () => key;

    // Lumen IBL & micro-spéculaire PBR sur la matière Blender v2
    if (isV2) {
      mat.envMapIntensity = cfg.mode === 3 ? 1.05 : (cfg.mode === 1 ? 1.55 : 1.38);
    } else {
      if (mat.roughness != null) mat.roughness = Math.max(0.20, Math.min(0.55, mat.roughness * 0.82));
      if (mat.envMapIntensity != null) mat.envMapIntensity = cfg.mode === 3 ? 1.05 : 1.32;
    }
    mat.needsUpdate = true;
  }

  /* ==================== 2. AURA NIAGARA 100 % GPU POUR DRAGONS R / E / L ==================== */
  function makeDragonAura(cfg, rad, hMax, count) {
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * PI * 2;
      const r = rad * (0.48 + Math.random() * 0.78);
      pos[i * 3]     = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.random() * hMax;
      pos[i * 3 + 2] = Math.sin(a) * r;
      seed[i * 3]     = a;
      seed[i * 3 + 1] = 0.65 + Math.random() * 0.85;
      seed[i * 3 + 2] = Math.random();
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new T.BufferAttribute(seed, 3));
    const mat = new T.ShaderMaterial({
      uniforms: {
        uTime: U_TIME,
        uC1: { value: new T.Color(cfg.c1) },
        uC2: { value: new T.Color(cfg.c2) },
        uH: { value: hMax },
        uVy: { value: cfg.vy },
        uSw: { value: cfg.sw }
      },
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime, uH, uVy, uSw;
        varying float vMix, vA;
        void main() {
          float t = uTime * aSeed.y;
          float ang = aSeed.x + t * uSw * 0.55;
          float r = length(position.xz) * (0.85 + 0.22 * sin(t * 1.6 + aSeed.x));
          vec3 p = vec3(cos(ang) * r, mod(position.y + t * uVy + uH * 4.0, uH), sin(ang) * r);
          float hn = p.y / max(0.1, uH);
          vA = smoothstep(0.0, 0.16, hn) * (1.0 - smoothstep(0.75, 1.0, hn)) * (0.6 + 0.4 * sin(t * 3.2 + aSeed.x));
          vMix = aSeed.z;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp((10.0 + 13.0 * aSeed.z) / max(1.4, -mv.z) * 2.2, 2.5, 16.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform vec3 uC1, uC2;
        varying float vMix, vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          float c = pow(1.0 - d, 2.1);
          vec3 col = mix(uC1, uC2, vMix);
          col = mix(col, vec3(1.0), pow(1.0 - d, 4.2) * 0.42);
          gl_FragColor = vec4(col, c * vA * 0.78);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    const pts = new T.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    pts.userData.cr2 = 1;
    pts.raycast = function () { };
    geo._mkN = 1; pts._mkG = geo;   /* v289 : rendue par rm() */
    return pts;
  }

  /* ==================== 3. STRUCTURE 3D DORSALE & AURA CALIBRÉE SUR LA BOUNDING BOX ==================== */
  function attachEffects(m, parentObj, c, boxLocal) {
    if (!parentObj || !c || !EL_CFG[c.el]) return;
    // Supprimer un éventuel ancien rig AAA avant de poser le nouveau (ex. passage procédural -> GLB v2)
    const oldName = 'drg_aaa_' + c.id;
    m.outer.traverse(o => {
      if (o.name === oldName && o.parent) o.parent.remove(o);
    });

    const el = c.el;
    const cfg = EL_CFG[el];
    const rar = c.rar || 'C';
    const isLight = el === 'lumiere';

    // Dimensions réelles du dragon dans le repère local de `parentObj`
    let cx = 0, cz = 0, minY = 0, H = 2.15, R = 0.95;
    if (boxLocal && isFinite(boxLocal.min.y) && isFinite(boxLocal.max.y)) {
      const sz = new T.Vector3(); boxLocal.getSize(sz);
      const ctr = new T.Vector3(); boxLocal.getCenter(ctr);
      cx = ctr.x;
      cz = ctr.z;
      minY = Math.max(0, boxLocal.min.y);
      H = Math.max(1.4, Math.min(3.4, sz.y));
      R = Math.max(0.65, Math.min(1.55, Math.max(sz.x, sz.z) * 0.42));
    }

    const g = new T.Group();
    g.name = oldName;
    g.userData.cr2 = 1;
    parentObj.add(g);

    const anims = [];
    const M = (col, opt) => {
      const mt = new T.MeshStandardMaterial(Object.assign({ color: col, roughness: 0.22, metalness: 0.88, envMapIntensity: 1.5 }, opt || {}));
      mt.userData.e = mt.emissive ? mt.emissive.clone() : new T.Color(0);
      if (m.mats) m.mats.push(mt);
      return mt;
    };
    const ME = (col, em, ei) => M(col, { emissive: em || col, emissiveIntensity: ei == null ? (isLight ? 0.55 : 1.35) : ei, roughness: 0.16, metalness: 0.30 });
    const add = (geo, mat, par, pos, rot, sc) => {
      const o = new T.Mesh(geo, mat);
      o.userData.cr2 = 1;
      o.raycast = function () { };
      geo._mkN = (geo._mkN || 0) + 1; o._mkG = geo;   /* v289 : rendue par rm() */
      if (pos) o.position.set(pos[0], pos[1], pos[2]);
      if (rot) o.rotation.set(rot[0], rot[1], rot[2]);
      if (sc) o.scale.set(sc[0], sc[1], sc[2]);
      par.add(o);
      return o;
    };

    const mMet = M(cfg.met, { metalness: 0.92, roughness: 0.18 });
    const mDark = M(cfg.dark, { metalness: 0.65, roughness: 0.32 });
    const mGlow1 = ME(cfg.c1, cfg.c1, isLight ? 0.50 : 1.35);
    const mGlow2 = ME(cfg.c2, cfg.c2, isLight ? 0.58 : 1.25);

    // 1) Halo dorsal élémentaire contre-rotatif (Épiques & Légendaires, hors Fondateurs déjà équipés)
    if (!c.fondateur && (rar === 'E' || rar === 'L')) {
      const hy = minY + H * 0.72;
      const hz = cz - R * 0.52;
      const hRad = Math.max(0.46, Math.min(0.76, R * 0.64));
      const halo = new T.Group();
      halo.position.set(cx, hy, hz);
      halo.userData.cr2 = 1;
      g.add(halo);

      if (rar === 'E') {
        const r1 = add(new T.TorusGeometry(hRad * 0.88, 0.022, 6, 32), mMet, halo);
        const r2 = new T.Group(); r2.userData.cr2 = 1; halo.add(r2);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * PI * 2;
          add(new T.OctahedronGeometry(0.065, 0), k % 2 ? mGlow2 : mGlow1, r2,
            [Math.cos(a) * hRad * 0.94, Math.sin(a) * hRad * 0.94, 0], [0, 0, a], [0.65, 1.55, 0.65]);
        }
        anims.push(t => {
          r1.rotation.z = t * 0.55;
          r2.rotation.z = -t * 0.90;
          halo.position.y = hy + Math.sin(t * 2.1) * 0.04;
        });
      } else {
        // Légendaire : double couronne élémentaire souveraine + éclats orbitaux
        const r1 = new T.Group(); r1.userData.cr2 = 1; halo.add(r1);
        const r2 = new T.Group(); r2.userData.cr2 = 1; halo.add(r2);
        if (el === 'ombre') {
          add(new T.TorusGeometry(hRad * 1.06, 0.026, 8, 36, PI * 1.38), mMet, r1, null, [0, 0, PI * 0.8]);
          add(new T.TorusGeometry(hRad * 0.78, 0.018, 6, 32), mGlow1, r2, null, [0.32, 0, 0]);
        } else {
          add(new T.TorusGeometry(hRad * 1.02, 0.026, 8, 36), mMet, r1);
          add(new T.TorusGeometry(hRad * 0.76, 0.018, 6, 32), mGlow1, r2);
        }
        const nSp = el === 'lumiere' ? 12 : 6;
        for (let k = 0; k < nSp; k++) {
          const a = (k / nSp) * PI * 2;
          const len = (el === 'lumiere' && k % 2 === 0) ? 0.25 : 0.17;
          add(new T.ConeGeometry(0.028, len, 4), k % 2 === 0 ? mGlow2 : mMet, r1,
            [Math.cos(a) * (hRad * 1.02 + len * 0.45), Math.sin(a) * (hRad * 1.02 + len * 0.45), 0],
            [0, 0, a - PI / 2]);
        }
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * PI * 2 + 0.4;
          add(new T.OctahedronGeometry(0.062, 0), k % 2 ? mGlow1 : mDark, r2,
            [Math.cos(a) * hRad * 0.78, Math.sin(a) * hRad * 0.78, 0.03]);
        }
        // Anneau d'aura élémentaire discret au ras du sol
        const gr = add(new T.TorusGeometry(R * 1.02, 0.016, 6, 36), mGlow1, g, [cx, minY + 0.06, cz], [PI / 2, 0, 0]);
        anims.push(t => {
          r1.rotation.z = t * 0.48;
          r2.rotation.z = -t * 0.92;
          r2.rotation.x = Math.sin(t * 0.8) * 0.26;
          halo.position.y = hy + Math.sin(t * 2.0) * 0.05;
          gr.rotation.z = -t * 0.35;
        });
      }
    }

    // 2) Aura Niagara 100 % GPU (Rares : 14, Épiques : 26, Légendaires : 42)
    let ql = 2; try { const q = window.MoteurAAA && MoteurAAA._ev ? MoteurAAA._ev('QL') : null; if (typeof q === 'number') ql = q; } catch (e) { }
    if ((rar === 'R' || rar === 'E' || rar === 'L') && ql >= 1) {
      const cnt = rar === 'L' ? (ql >= 2 ? 42 : 22) : rar === 'E' ? (ql >= 2 ? 26 : 14) : (ql >= 2 ? 14 : 8);
      const aura = makeDragonAura(cfg, R * 1.08, H * 1.15, cnt);
      aura.position.set(cx, minY + 0.08, cz);
      g.add(aura);
    }

    if (anims.length) ACTIVE.push({ par: parentObj, g, anims });
  }

  function isPlayableDragon(c) {
    if (!c || !c.id || !c.el || !EL_CFG[c.el]) return false;
    if (c.mob || (c.look && c.look.k)) return false;
    if (/^(ti_|dj_|boss_|hist_|ct_|vc_)/.test(c.id)) return false;
    return true;
  }

  /* Appelé par buildModel (index.html) pour tous les dragons (procéduraux, Fondateurs & préparation Creat v2) */
  function dress(m, c) {
    if (!m || !m.outer || !isPlayableDragon(c)) return;
    m._tpl = c;
    // Si creatures.js va poser le vrai GLB Blender v2 pour ce dragon, on attend dressV2
    if (window.Creat && Creat.actif && Creat.dispo && Creat.dispo(c.id)) return;

    const cfg = EL_CFG[c.el];
    const rk = RAR_K[c.rar || 'C'] || 0.5;
    const visited = new Set();
    m.outer.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(mat => {
        if (!mat || visited.has(mat) || !mat.isMeshStandardMaterial) return;
        visited.add(mat);
        if (mat.roughness != null && mat.roughness <= 0.06 && mat.emissiveIntensity >= 0.4) return;
        injectDragonShader(mat, cfg, rk, false);
      });
    });
    const par = (m.ch && m.ch.parent) || m.fig || m.outer;
    attachEffects(m, par, c, null);
  }

  /* Appelé directement par creatures.js une fois le vrai SkinnedMesh Blender v2 monté ! */
  function dressV2(m, skinMesh, mat, id) {
    if (!m || !skinMesh || !mat) return;
    let c = m._tpl;
    if (!c && window.MoteurAAA && MoteurAAA._ev) {
      try { const byId = MoteurAAA._ev('byId'); if (byId) c = byId(id); } catch (e) {}
    }
    if (!isPlayableDragon(c)) return;

    const cfg = EL_CFG[c.el];
    const rk = RAR_K[c.rar || 'C'] || 0.5;
    injectDragonShader(mat, cfg, rk, true);

    // Mesure exacte de la géométrie Blender en espace local de m.fig !
    let box = null;
    try {
      if (skinMesh.geometry) {
        if (!skinMesh.geometry.boundingBox) skinMesh.geometry.computeBoundingBox();
        box = skinMesh.geometry.boundingBox;
      }
    } catch (e) {}

    attachEffects(m, m.fig || m.outer, c, box);
  }

  function step(t, dt) {
    U_TIME.value = t || 0;
    for (let i = ACTIVE.length - 1; i >= 0; i--) {
      const a = ACTIVE[i];
      if (!a.par || !a.g || !a.g.parent) {
        ACTIVE.splice(i, 1);
        continue;
      }
      let r = a.g; while (r.parent) r = r.parent;
      if (!r.isScene) { if ((a.off = (a.off || 0) + 1) > 600) ACTIVE.splice(i, 1); continue; }
      a.off = 0;
      for (let k = 0; k < a.anims.length; k++) a.anims[k](U_TIME.value);
    }
  }

  window.DragonsAAA3D = { dress, dressV2, step };
})();
