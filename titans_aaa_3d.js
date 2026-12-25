/* Arène des Dragons — Refonte 3D & Shaders AAA des 5 Titans Primordiaux (window.TitansAAA3D)
   Transforme les 5 Titans (Gorgefonte, Ondulame, Sylvorne, Aurélith, Nocthérax) en véritables boss divins :
   1. Shaders GPU animés sur leurs matériaux GLB (veines de lave pulsantes, caustiques abyssales, sève vivante,
      iridescence solaire, nébuleuse du néant) + Fresnel Rim-Light HDR + relief micro-PBR
   2. Structures 3D architecturales animées sur mesure (auto-proportionnées via Box3) :
      - Gorgefonte : 6 obélisques d'obsidienne/magma en orbite + anneaux de forge incandescents + cœur de fournaise
      - Ondulame   : rubans de vortex abyssal hélicoïdaux + 5 cristaux de marée en lévitation + perles lumineuses
      - Sylvorne   : 6 monolithes runiques d'émeraude en couronne + cœur de l'Arbre-Monde + anneaux de sève d'or
      - Aurélith   : astrolabe solaire céleste à 3 anneaux contre-rotatifs (16 rayons d'or + soleil captif) + 4 prismes
      - Nocthérax  : singularité trou noir / éclipse (horizon noir + disque d'accrétion pourpre/violet + étoiles brisées)
   3. Aura Niagara 100 % GPU (vertex shader) dédiée autour de chaque Titan — 60 FPS PC & mobile, 0 fuite mémoire. */
(function () {
  'use strict';
  if (!window.THREE) return;

  const T = THREE, PI = Math.PI;
  const U_TIME = { value: 0 };
  const ACTIVE = [];

  const CFG = {
    ti_gorgefonte: { c1: '#ff5214', c2: '#ffbe3b', dark: '#24100d', metal: '#d98a1c', rim: '#ff7a2a', rimK: 0.52, ei1: 1.35, ei2: 1.20, mode: 0, vy: 1.35, swirl: 1.2 },
    ti_ondulame:   { c1: '#0284c7', c2: '#38bdf8', dark: '#082848', metal: '#94a3b8', rim: '#22d3ee', rimK: 0.36, ei1: 0.92, ei2: 0.98, mode: 1, vy: 0.85, swirl: 1.9 },
    ti_sylvorne:   { c1: '#22c55e', c2: '#eab308', dark: '#1a3d24', metal: '#d99b1e', rim: '#8be04a', rimK: 0.48, ei1: 1.25, ei2: 1.10, mode: 2, vy: 0.65, swirl: 1.1 },
    ti_aurelith:   { c1: '#d98a12', c2: '#f5b82e', dark: '#c9a66b', metal: '#b87810', rim: '#f5b82e', rimK: 0.16, ei1: 0.48, ei2: 0.55, mode: 3, vy: 0.95, swirl: 1.35 },
    ti_noctherax:  { c1: '#a855f7', c2: '#f43f5e', dark: '#140826', metal: '#cbd5e1', rim: '#c084fc', rimK: 0.65, ei1: 1.45, ei2: 1.35, mode: 4, vy: -0.58, swirl: 2.2 }
  };

  /* v296 : Aurélith, ce que devient la couleur de son corps [r, v, b] (avant : 0.68 partout, presque blanc sur les Cieux) */
  const AUR = [0.26, 0.2, 0.12];

  /* ==================== 1. SHADER GPU ÉLÉMENTAIRE ANIMÉ SUR LES MATÉRIAUX GLB ==================== */
  function injectTitanShader(mat, cfg) {
    if (!mat || !mat.isMeshStandardMaterial || mat.userData._titAaa) return;
    mat.userData._titAaa = 1;
    const prev = mat.onBeforeCompile;
    const pk = mat.customProgramCacheKey;
    const dflt = prev === THREE.Material.prototype.onBeforeCompile;
    const key = (dflt ? '' : (pk ? pk.call(mat) : 'p')) + '|titaaa' + cfg.mode;

    const uC1 = { value: new T.Color(cfg.c1) };
    const uC2 = { value: new T.Color(cfg.c2) };
    const uRim = { value: new T.Color(cfg.rim) };

    mat.onBeforeCompile = function (sh, r) {
      if (!dflt) prev.call(this, sh, r);
      sh.uniforms.uTitT = U_TIME;
      sh.uniforms.uTitC1 = uC1;
      sh.uniforms.uTitC2 = uC2;
      sh.uniforms.uTitRim = uRim;

      sh.vertexShader = 'varying vec3 vTitP;\n' + sh.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvTitP = position;'
      );

      let elemCode = '';
      if (cfg.mode === 0) {
        // Gorgefonte : fissures de magma incandescentes qui respirent sur le basalte
        elemCode = `
          float _v1 = sin(vTitP.x * 7.5 + sin(vTitP.y * 5.2 - uTitT * 1.4) * 1.8);
          float _v2 = cos(vTitP.z * 7.2 + cos(vTitP.y * 6.0 + uTitT * 1.1) * 1.6);
          float _crack = pow(clamp(1.0 - abs(_v1 * _v2), 0.0, 1.0), 10.0);
          float _pulse = 0.65 + 0.35 * sin(uTitT * 2.6 - vTitP.y * 2.2);
          vec3 _elemGlow = mix(uTitC1, uTitC2, _crack) * (_crack * 0.92 * _pulse);
        `;
      } else if (cfg.mode === 1) {
        // Ondulame : caustiques océaniques bioluminescentes qui glissent sur les écailles
        elemCode = `
          float _w1 = sin(vTitP.y * 6.5 - uTitT * 2.4 + sin(vTitP.x * 4.5) * 1.5);
          float _w2 = sin((vTitP.x + vTitP.z) * 5.8 + uTitT * 1.9);
          float _caust = pow(clamp((_w1 * 0.5 + 0.5) * (_w2 * 0.5 + 0.5), 0.0, 1.0), 4.2);
          vec3 _elemGlow = mix(uTitC1, uTitC2, _caust) * (_caust * 0.45);
        `;
      } else if (cfg.mode === 2) {
        // Sylvorne : sève d'émeraude et reflets dorés vivants qui montent dans l'écorce
        elemCode = `
          float _s1 = sin(vTitP.y * 4.8 - uTitT * 1.6 + vTitP.x * 3.0) * 0.5 + 0.5;
          float _s2 = sin(vTitP.z * 6.2 + uTitT * 1.1) * 0.5 + 0.5;
          float _sap = pow(_s1 * _s2, 3.6);
          vec3 _elemGlow = mix(uTitC1, uTitC2, _s1 * 0.45) * (_sap * 0.58);
        `;
      } else if (cfg.mode === 3) {
        // Aurélith : reflet or bruni & champagne cristallin (zéro surexposition bloom sur fond cieux)
        elemCode = `
          float _sh = sin(vTitP.y * 5.5 - uTitT * 2.2 + vTitP.z * 3.5) * 0.5 + 0.5;
          float _p = pow(_sh, 3.6) * (0.7 + 0.3 * sin(uTitT * 2.8));
          vec3 _elemGlow = mix(uTitC1, uTitC2, _sh) * (_p * 0.16);
        `;
      } else {
        // Nocthérax : veines cosmiques améthyste & étoiles rondes scintillantes (sans pixels carrés)
        elemCode = `
          float _n1 = sin(vTitP.x * 7.5 + uTitT * 1.5) * cos(vTitP.y * 6.8 - uTitT * 1.2);
          float _n2 = sin(vTitP.z * 8.2 - uTitT * 1.9);
          float _void = pow(clamp(abs(_n1 * _n2), 0.0, 1.0), 4.2);
          vec2 _sc = vTitP.xy * 9.5 + vec2(vTitP.z * 3.1, -vTitP.z * 2.7);
          vec2 _id = floor(_sc);
          vec2 _gv = fract(_sc) - 0.5;
          float _h = fract(sin(dot(_id, vec2(127.1, 311.7))) * 43758.5453);
          float _tw = 0.55 + 0.45 * sin(uTitT * 3.2 + _h * 25.0);
          float _dot = smoothstep(0.24, 0.04, length(_gv)) * step(0.84, _h) * _tw;
          vec3 _elemGlow = mix(uTitC1, uTitC2, _void) * (_void * 0.85) + mix(uTitC1, uTitC2, fract(_h * 7.3)) * (_dot * 0.95);
        `;
      }

      sh.fragmentShader = sh.fragmentShader
        .replace(
          'void main() {',
          'uniform float uTitT;uniform vec3 uTitC1,uTitC2,uTitRim;varying vec3 vTitP;\nvoid main() {'
        )
        .replace(
          '#include <tonemapping_fragment>',
          `{
            vec3 _tn = normalize(normal);
            vec3 _tv = normalize(vViewPosition);
            float _tfr = pow(clamp(1.0 - abs(dot(_tn, _tv)), 0.0, 1.0), 2.8);
            ${elemCode}
            gl_FragColor.rgb += _elemGlow + uTitRim * (_tfr * ${cfg.rimK.toFixed(2)});
          }
          #include <tonemapping_fragment>`
        );
    };
    mat.customProgramCacheKey = () => key;
    if (cfg.mode === 3) {
      // Préserve tout le relief cristallin d'Aurélith sous le Bloom du biome Cieux
      if (mat.color) { mat.color.r *= AUR[0]; mat.color.g *= AUR[1]; mat.color.b *= AUR[2]; }
      if (mat.emissiveIntensity != null) mat.emissiveIntensity = Math.min(mat.emissiveIntensity, 0.1);
      if (mat.roughness != null) mat.roughness = Math.max(0.28, Math.min(0.68, mat.roughness * 0.95));
      if (mat.metalness != null) mat.metalness = Math.min(0.62, Math.max(mat.metalness, 0.32));
      if (mat.envMapIntensity != null) mat.envMapIntensity = 0.82;
    } else {
      if (mat.roughness != null) mat.roughness = Math.max(0.18, Math.min(0.62, mat.roughness * 0.82));
      if (mat.metalness != null) mat.metalness = Math.min(0.75, Math.max(mat.metalness, 0.22));
      if (mat.envMapIntensity != null) mat.envMapIntensity = Math.max(mat.envMapIntensity, 1.45);
    }
    mat.needsUpdate = true;
  }

  /* ==================== 2. AURA NIAGARA 100 % GPU DÉDIÉE AU TITAN ==================== */
  function makeTitanAura(cfg, rad, hMax, count) {
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * PI * 2;
      const r = rad * (0.45 + Math.random() * 0.85);
      pos[i * 3]     = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.random() * hMax;
      pos[i * 3 + 2] = Math.sin(a) * r;
      seed[i * 3]     = a;
      seed[i * 3 + 1] = 0.6 + Math.random() * 0.9;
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
        uSw: { value: cfg.swirl }
      },
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime, uH, uVy, uSw;
        varying float vMix, vA;
        void main() {
          float t = uTime * aSeed.y;
          float ang = aSeed.x + t * uSw * 0.45;
          float r = length(position.xz) * (0.82 + 0.25 * sin(t * 1.4 + aSeed.x));
          vec3 p = vec3(cos(ang) * r, mod(position.y + t * uVy + uH * 4.0, uH), sin(ang) * r);
          float hn = p.y / max(0.1, uH);
          vA = smoothstep(0.0, 0.16, hn) * (1.0 - smoothstep(0.75, 1.0, hn)) * (0.6 + 0.4 * sin(t * 3.0 + aSeed.x));
          vMix = aSeed.z;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp((10.0 + 12.0 * aSeed.z) / max(1.5, -mv.z) * 2.0, 2.0, 14.0);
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
          float c = pow(1.0 - d, 2.2);
          vec3 col = mix(uC1, uC2, vMix);
          col = mix(col, vec3(1.0), pow(1.0 - d, 4.5) * 0.35);
          gl_FragColor = vec4(col, c * vA * 0.65);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    const pts = new T.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    return pts;
  }

  /* ==================== 3. STRUCTURES 3D ARCHITECTURALES ANIMÉES PAR TITAN ==================== */
  function dress(tid, bi, cl, mats) {
    const cfg = CFG[tid];
    if (!cfg || !bi || !cl) return;

    // 1. Upgrade PBR + Shader élémentaire animé sur tous les matériaux du GLB
    cl.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(m => injectTitanShader(m, cfg));
    });

    // 2. Mesure exacte en espace LOCAL de `bi` (évite l'échelle/position monde de `outer`!)
    bi.remove(cl);
    cl.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(cl);
    bi.add(cl);
    const sz = new T.Vector3(); box.getSize(sz);
    const ctr = new T.Vector3(); box.getCenter(ctr);
    const minY = isFinite(box.min.y) ? box.min.y : 0;
    const H = Math.max(1.6, sz.y);
    const R = Math.max(0.75, Math.max(sz.x, sz.z) * 0.52);

    const g = new T.Group();
    g.name = 'tit_aaa_' + tid;
    bi.add(g);

    const M = (col, opt) => {
      const m = new T.MeshStandardMaterial(Object.assign({ color: col, roughness: 0.24, metalness: 0.82, envMapIntensity: 1.45 }, opt || {}));
      m.userData.e = m.emissive ? m.emissive.clone() : new T.Color(0);
      if (mats) mats.push(m);
      return m;
    };
    const ME = (col, em, ei, opt) => M(col, Object.assign({ emissive: em || col, emissiveIntensity: ei == null ? 1.25 : ei, roughness: 0.18, metalness: 0.35 }, opt || {}));
    const add = (geo, mat, par, pos, rot, sc) => {
      const o = new T.Mesh(geo, mat);
      if (pos) o.position.set(pos[0], pos[1], pos[2]);
      if (rot) o.rotation.set(rot[0], rot[1], rot[2]);
      if (sc) o.scale.set(sc[0], sc[1], sc[2]);
      par.add(o);
      return o;
    };

    const mDark = M(cfg.dark, { metalness: 0.68, roughness: 0.32 });
    const mMet = M(cfg.metal, { metalness: 0.92, roughness: 0.18 });
    const mGlow1 = ME(cfg.c1, cfg.c1, cfg.ei1);
    const mGlow2 = ME(cfg.c2, cfg.c2, cfg.ei2);
    const anims = [];

    /* --- 1. GORGEFONTE : Obélisques volcaniques en orbite + Halo de Forge dorsal + Anneau de Braise --- */
    if (tid === 'ti_gorgefonte') {
      const ringA = new T.Group(); ringA.position.set(ctr.x, minY + H * 0.56, ctr.z); ringA.userData.orbite = 1; g.add(ringA);
      const backHalo = new T.Group(); backHalo.position.set(ctr.x, minY + H * 0.68, ctr.z - R * 0.58); g.add(backHalo);
      const ringB = new T.Group(); ringB.position.set(ctr.x, minY + 0.14, ctr.z); g.add(ringB);

      // 6 obélisques d'obsidienne fissurée de magma en orbite autour du colosse
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * PI * 2;
        const rad = R * 1.42;
        const ob = new T.Group();
        ob.position.set(Math.cos(a) * rad, Math.sin(i * 1.7) * 0.22, Math.sin(a) * rad);
        ob.rotation.y = -a;
        ob.rotation.z = 0.2;
        add(new T.OctahedronGeometry(0.16, 0), mDark, ob, [0, 0, 0], null, [0.55, 2.3, 0.55]);
        add(new T.OctahedronGeometry(0.10, 0), i % 2 ? mGlow1 : mGlow2, ob, [0, 0.04, 0], null, [0.65, 1.55, 0.65]);
        ringA.add(ob);
      }

      // Double anneau de forge incandescent cadré derrière les épaules
      const f1 = add(new T.TorusGeometry(R * 0.92, 0.042, 8, 36), mMet, backHalo);
      const f2 = add(new T.TorusGeometry(R * 0.72, 0.026, 8, 32), mGlow1, backHalo);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * PI * 2;
        add(new T.ConeGeometry(0.048, 0.28, 4), k % 2 ? mGlow2 : mGlow1, f1, [Math.cos(a) * R * 1.0, Math.sin(a) * R * 1.0, 0], [0, 0, a - PI / 2]);
      }

      // Anneau inférieur de braise au sol
      add(new T.TorusGeometry(R * 1.24, 0.030, 6, 36), mGlow1, ringB, [0, 0, 0], [PI / 2, 0, 0]);

      anims.push(t => {
        ringA.rotation.y = t * 0.48;
        f1.rotation.z = t * 0.65;
        f2.rotation.z = -t * 1.1;
        ringB.rotation.y = -t * 0.32;
      });
    }

    /* --- 2. ONDULAME : Rubans de Vortex Saphir Hélicoïdaux + Cristaux de Marée en Lévitation --- */
    else if (tid === 'ti_ondulame') {
      const mAqua = ME('#0369a1', '#0284c7', 0.85, { transparent: true, opacity: 0.48, side: T.DoubleSide });
      const mIce  = ME('#0ea5e9', '#38bdf8', 0.98, { transparent: true, opacity: 0.68 });
      const vort = new T.Group(); vort.position.set(ctr.x, minY, ctr.z); g.add(vort);

      // 3 rubans hélicoïdaux d'eau saphir cristalline qui s'enroulent autour du serpent
      for (let s = 0; s < 3; s++) {
        const pts = [];
        const baseA = (s / 3) * PI * 2;
        for (let k = 0; k <= 24; k++) {
          const f = k / 24;
          const ang = baseA + f * PI * 2.5;
          const rad = R * (1.32 - f * 0.40);
          pts.push(new T.Vector3(Math.cos(ang) * rad, 0.14 + f * H * 0.86, Math.sin(ang) * rad));
        }
        const curve = new T.CatmullRomCurve3(pts);
        add(new T.TubeGeometry(curve, 32, 0.038, 6, false), s === 0 ? mIce : mAqua, vort);
      }

      // 5 cristaux saphir & perles lumineuses en orbite haute autour du capuchon
      const crown = new T.Group(); crown.position.set(ctr.x, minY + H * 0.76, ctr.z); crown.userData.orbite = 1; g.add(crown);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2;
        const rad = R * 1.05;
        add(new T.OctahedronGeometry(0.14, 0), i % 2 ? mIce : mDark, crown, [Math.cos(a) * rad, Math.sin(i * 2) * 0.18, Math.sin(a) * rad], [0.2, a, 0.3], [0.52, 1.9, 0.52]);
        add(new T.SphereGeometry(0.06, 8, 6), mGlow2, crown, [Math.cos(a + 0.32) * rad * 0.88, 0.10, Math.sin(a + 0.32) * rad * 0.88]);
      }

      anims.push(t => {
        vort.rotation.y = t * 0.72;
        crown.rotation.y = -t * 0.55;
        crown.position.y = minY + H * 0.76 + Math.sin(t * 2.0) * 0.10;
      });
    }

    /* --- 3. SYLVORNE : Couronne de Monolithes Runiques d'Émeraude + Cœur de l'Arbre-Monde --- */
    else if (tid === 'ti_sylvorne') {
      const crown = new T.Group(); crown.position.set(ctr.x, minY + H * 0.88, ctr.z); crown.userData.orbite = 1; g.add(crown);
      const baseR = new T.Group(); baseR.position.set(ctr.x, minY + 0.12, ctr.z); g.add(baseR);

      // Cœur d'émeraude sacré + double anneau d'or flottant au-dessus des bois
      const heart = add(new T.OctahedronGeometry(0.19, 0), mGlow1, crown, [0, 0.34, 0], null, [0.85, 1.45, 0.85]);
      const hRing = add(new T.TorusGeometry(0.36, 0.024, 8, 28), mMet, crown, [0, 0.34, 0], [PI * 0.35, 0, 0]);

      // 6 monolithes d'écorce & émeraude gravés en orbite autour du cerf
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * PI * 2;
        const rad = R * 1.28;
        const mG = new T.Group();
        mG.position.set(Math.cos(a) * rad, -H * 0.18 + Math.sin(i * 1.9) * 0.14, Math.sin(a) * rad);
        mG.rotation.y = -a;
        add(new T.BoxGeometry(0.12, 0.44, 0.09), mDark, mG);
        add(new T.OctahedronGeometry(0.095, 0), i % 2 ? mGlow1 : mGlow2, mG, [0, 0.28, 0], null, [0.7, 1.4, 0.7]);
        crown.add(mG);
      }

      // Anneaux ascendants de sève dorée
      const s1 = add(new T.TorusGeometry(R * 1.18, 0.024, 6, 36), mGlow2, baseR, [0, 0, 0], [PI / 2, 0, 0]);
      const s2 = add(new T.TorusGeometry(R * 0.98, 0.020, 6, 32), mGlow1, baseR, [0, 0.42, 0], [PI / 2, 0, 0]);

      heart.userData.reste = hRing.userData.reste = 1;
      anims.push(t => {
        crown.rotation.y = t * 0.38;
        heart.rotation.y = -t * 1.4;
        hRing.rotation.z = t * 0.9;
        hRing.rotation.x = PI * 0.35 + Math.sin(t * 1.5) * 0.25;
        s1.position.y = ((t * 0.55) % 1) * H * 0.85;
        s2.position.y = (((t * 0.55) + 0.5) % 1) * H * 0.85;
      });
    }

    /* --- 4. AURÉLITH : Astrolabe Solaire Céleste (3 Anneaux Contre-Rotatifs + 16 Rayons + 4 Prismes) --- */
    else if (tid === 'ti_aurelith') {
      const astro = new T.Group();
      astro.position.set(ctr.x, minY + H * 0.66, ctr.z - R * 0.46);
      g.add(astro);

      // Soleil captif central + 3 anneaux d'astrolabe dorés
      const sun = add(new T.IcosahedronGeometry(0.24, 1), mGlow1, astro);
      const r1 = new T.Group(); astro.add(r1);
      const r2 = new T.Group(); astro.add(r2);
      const r3 = new T.Group(); astro.add(r3);

      const rad1 = R * 0.88;
      add(new T.TorusGeometry(rad1, 0.036, 8, 40), mMet, r1);
      add(new T.TorusGeometry(rad1 * 0.74, 0.024, 8, 36), mGlow1, r2);
      add(new T.TorusGeometry(rad1 * 0.54, 0.018, 6, 32), mGlow2, r3);

      // 16 rayons solaires alternés sur le grand anneau
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * PI * 2;
        const len = k % 2 === 0 ? 0.42 : 0.22;
        add(new T.ConeGeometry(0.032, len, 4), k % 2 === 0 ? mGlow1 : mMet, r1, [Math.cos(a) * (rad1 + len * 0.48), Math.sin(a) * (rad1 + len * 0.48), 0], [0, 0, a - PI / 2]);
      }

      // 4 prismes solaires en orbite autour d'Aurélith
      const prisms = new T.Group(); prisms.position.set(ctr.x, minY + H * 0.52, ctr.z); prisms.userData.orbite = 1; g.add(prisms);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * PI * 2;
        const rad = R * 1.28;
        add(new T.OctahedronGeometry(0.14, 0), i % 2 ? mMet : mGlow1, prisms, [Math.cos(a) * rad, Math.sin(i * 1.5) * 0.20, Math.sin(a) * rad], [0, a, 0.3], [0.65, 1.9, 0.65]);
      }

      anims.push(t => {
        r1.rotation.z = t * 0.42;
        r2.rotation.z = -t * 0.78; r2.rotation.x = Math.sin(t * 0.6) * 0.35;
        r3.rotation.y = t * 1.25; r3.rotation.x = PI * 0.25;
        sun.scale.setScalar(1 + Math.sin(t * 3.2) * 0.08);
        prisms.rotation.y = -t * 0.55;
      });
    }

    /* --- 5. NOCTHÉRAX : Singularité Trou Noir / Éclipse + Disque d'Accrétion + Étoiles Brisées --- */
    else if (tid === 'ti_noctherax') {
      const mVoid = new T.MeshBasicMaterial({ color: '#030108', toneMapped: false });
      const ecl = new T.Group();
      ecl.position.set(ctr.x, minY + H * 0.72, ctr.z - R * 0.44);
      g.add(ecl);

      // Sphère d'horizon des événements (noir absolu) + couronne violette/cramoisi
      add(new T.SphereGeometry(R * 0.36, 16, 12), mVoid, ecl);
      const disc1 = add(new T.TorusGeometry(R * 0.58, 0.044, 8, 40), mGlow1, ecl, null, [0.22, 0, 0]);
      const disc2 = add(new T.TorusGeometry(R * 0.78, 0.026, 8, 40), mGlow2, ecl, null, [1.18, 0.35, 0]);
      const cres  = add(new T.TorusGeometry(R * 0.96, 0.030, 8, 36, PI * 1.35), mMet, ecl, null, [0, 0, PI * 0.8]);

      // 6 fragments d'étoiles dévorées en orbite chaotique
      const stars = new T.Group(); stars.position.set(ctr.x, minY + H * 0.56, ctr.z); stars.userData.orbite = 1; g.add(stars);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * PI * 2;
        const rad = R * (1.16 + (i % 2) * 0.24);
        add(new T.OctahedronGeometry(0.12, 0), i % 2 ? mGlow2 : mGlow1, stars, [Math.cos(a) * rad, Math.sin(i * 2.1) * 0.30, Math.sin(a) * rad], [i, i * 0.7, 0]);
      }

      anims.push(t => {
        disc1.rotation.z = t * 1.15;
        disc2.rotation.z = -t * 0.85; disc2.rotation.y = t * 0.45;
        cres.rotation.z = PI * 0.8 + Math.sin(t * 0.7) * 0.25;
        stars.rotation.y = t * 0.75;
        stars.rotation.x = Math.sin(t * 0.5) * 0.18;
      });
    }

    // 3. Aura Niagara 100 % GPU dédiée autour du Titan
    const aura = makeTitanAura(cfg, R * 1.25, H * 1.22, 95);
    aura.position.set(ctr.x, minY, ctr.z);
    g.add(aura);

    const act = { bi, g, anims, cam: null, orb: [] };
    aura.onBeforeRender = (r, s, cam) => { act.cam = cam; };
    g.traverse(o => { if (o.userData.orbite) o.children.forEach(x => { if (!x.userData.reste) act.orb.push({ x, s: x.scale.clone(), c: o }); }); });
    ACTIVE.push(act);
  }

  /* v296 : ORBITE = [début, fin] de l'effacement, de -1 (derrière le corps) à 1 (juste devant) */
  const ORBITE = [-0.15, 0.3], _w = new T.Vector3(), _c = new T.Vector3(), _k = new T.Vector3();
  function degage(a) {
    if (!a.cam || !a.orb.length) return;
    _k.setFromMatrixPosition(a.cam.matrixWorld);
    a.orb.forEach(q => {
      q.c.getWorldPosition(_c); q.x.getWorldPosition(_w);
      const dx = _w.x - _c.x, dz = _w.z - _c.z, kx = _k.x - _c.x, kz = _k.z - _c.z;
      const f = (dx * kx + dz * kz) / Math.max(1e-4, Math.hypot(dx, dz) * Math.hypot(kx, kz));
      const p = Math.max(0, Math.min(1, (f - ORBITE[0]) / (ORBITE[1] - ORBITE[0]))), v = 1 - p * p * (3 - 2 * p);
      q.x.visible = v > .02; q.x.scale.copy(q.s).multiplyScalar(Math.max(.02, v));
    });
  }

  function step(t, dt) {
    U_TIME.value = t || 0;
    for (let i = ACTIVE.length - 1; i >= 0; i--) {
      const a = ACTIVE[i];
      if (!a.bi || !a.g || !a.g.parent) {
        ACTIVE.splice(i, 1);
        continue;
      }
      let r = a.g; while (r.parent) r = r.parent;
      if (!r.isScene) { if ((a.off = (a.off || 0) + 1) > 600) ACTIVE.splice(i, 1); continue; }
      a.off = 0;
      for (let k = 0; k < a.anims.length; k++) a.anims[k](U_TIME.value);
      degage(a);
    }
  }

  window.TitansAAA3D = { dress, step };
})();
