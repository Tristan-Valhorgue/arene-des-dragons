/* Arène des Dragons — Enrichissement graphique HD des environnements (env_hd.js).
   Ajoute sans toucher à la logique du jeu :
   - Bordure d'arène 3D sculptée adaptée à chaque biome (pierres, obsidienne, glace, marbre, runes, bois/roche)
   - Éléments héroïques de pourtour : braseros enflammés, lanternes runiques, cristaux pulsants, torches de plage, colonnettes célestes
   - Ciels & phénomènes atmosphériques : aurores boréales animées (glacier), rayons divins, écume de vagues (plage), braises & lucioles
   - Vie ambiante : oiseaux / mouettes en vol circulaire, papillons / lucioles dansantes, fanions & flammes animées
   - Micro-détails de transition sol/arène (galets, fleurs, cristaux, coquillages, braises) pour supprimer toute coupure nette.
   Sans ce fichier, le jeu fonctionne exactement comme avant. */
(() => {
  if (!window.THREE) return;
  const T = window.THREE;
  const PI = Math.PI, TAU = PI * 2;
  const PETIT = (window.matchMedia && matchMedia('(pointer:coarse)').matches) || Math.min(screen.width, screen.height) < 700;

  let _ctx = null;
  function init(ctx) { _ctx = ctx; }

  const rng = seed => {
    let s = (seed | 0) || 1337;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  };

  /* Helper : fusionne une liste de géométries dans un seul BufferGeometry (1 seul draw call) */
  function merge(gs) {
    if (!gs || !gs.length) return null;
    if (_ctx && _ctx.mergeGeo) return _ctx.mergeGeo(gs);
    return gs[0];
  }

  function xf(g, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    if (_ctx && _ctx.TG) return _ctx.TG(g, x, y, z, sx, sy, sz, rx, ry, rz);
    const m = new T.Matrix4().compose(
      new T.Vector3(x, y, z),
      new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
      new T.Vector3(sx, sy, sz)
    );
    g.applyMatrix4(m);
    return g;
  }

  /* 1. BORDURE SCULPTÉE DE L'ARÈNE + MICRO-DÉTAILS DE TRANSITION */
  function buildArenaCurb(E, name, AR, H, anims, R) {
    const rEdge = 13.38 * AR;
    const isHub = name === 'hub';
    if (isHub) return; // le QG a son propre sol dallé dans qg_3d.js

    const PAL = {
      volcan:  { base: '#2c2024', accent: '#ff6a1a', rough: .78, metal: .15, glow: 1.4, nBlocks: 36, jagged: 1 },
      glacier: { base: '#b8e2f8', accent: '#62d4ff', rough: .14, metal: .12, glow: 0.9, nBlocks: 34, jagged: 1 },
      foret:   { base: '#6e725e', accent: '#7ad854', rough: .88, metal: .02, glow: 0.5, nBlocks: 38, jagged: 0 },
      cieux:   { base: '#ece4d4', accent: '#f5c85c', rough: .32, metal: .35, glow: 0.8, nBlocks: 40, jagged: 0 },
      nuit:    { base: '#28243c', accent: '#a864ff', rough: .62, metal: .22, glow: 1.5, nBlocks: 36, jagged: 1 },
      plage:   { base: '#9e8e74', accent: '#64d8d2', rough: .84, metal: .04, glow: 0.4, nBlocks: 34, jagged: 0 }
    };
    const P = PAL[name] || PAL.foret;
    const count = PETIT ? Math.round(P.nBlocks * 0.72) : P.nBlocks;
    const gBase = [], gAccent = [], gExtra = [];

    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + (R() - 0.5) * 0.04;
      const rad = rEdge + (R() - 0.5) * 0.25;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      // Laisse l'avant-plan côté caméra discret (plus bas) pour ne jamais gêner la vue
      const front = z > 7.5 * AR && Math.abs(x) < 11 * AR;
      const hMul = front ? 0.38 : 1.0;

      if (name === 'volcan') {
        const w = 1.6 + R() * 0.9, h = (0.42 + R() * 0.55) * hMul, d = 0.85 + R() * 0.45;
        gBase.push(xf(new T.DodecahedronGeometry(0.65, 0), x, h * 0.35, z, w, h, d, R() * 0.3, -a, R() * 0.3));
        if (i % 3 === 0 && !front) {
          // Veine de magma entre les blocs
          gAccent.push(xf(new T.BoxGeometry(0.85, 0.09, 0.22), x * 0.985, 0.06, z * 0.985, 1, 1, 1, 0, -a + PI / 2, 0));
        }
      } else if (name === 'glacier') {
        const w = 1.5 + R() * 0.8, h = (0.45 + R() * 0.7) * hMul;
        gBase.push(xf(new T.OctahedronGeometry(0.62, 0), x, h * 0.35, z, w, h, 0.9, R() * 0.25, -a, R() * 0.25));
        if (i % 4 === 0 && !front) {
          gAccent.push(xf(new T.ConeGeometry(0.24, 1.35 + R() * 0.7, 5), x * 1.04, 0.55, z * 1.04, 1, 1, 1, (R() - 0.5) * 0.35, R() * 3, (R() - 0.5) * 0.35));
        }
      } else if (name === 'cieux') {
        // Bordure de marbre taillé + liseré d'or
        const segLen = (TAU * rEdge) / count * 0.92;
        gBase.push(xf(new T.BoxGeometry(segLen, 0.36 * hMul, 0.72), x, 0.14 * hMul, z, 1, 1, 1, 0, -a + PI / 2, 0));
        gAccent.push(xf(new T.BoxGeometry(segLen * 0.96, 0.09 * hMul, 0.80), x, 0.32 * hMul, z, 1, 1, 1, 0, -a + PI / 2, 0));
        if (i % 5 === 0 && !front) {
          gBase.push(xf(new T.CylinderGeometry(0.22, 0.26, 1.35, 10), x * 1.02, 0.72, z * 1.02));
          gAccent.push(xf(new T.SphereGeometry(0.24, 10, 8), x * 1.02, 1.52, z * 1.02));
        }
      } else if (name === 'nuit') {
        const w = 1.45 + R() * 0.7, h = (0.4 + R() * 0.5) * hMul;
        gBase.push(xf(new T.BoxGeometry(w, h, 0.72), x, h * 0.36, z, 1, 1, 1, (R() - 0.5) * 0.14, -a + PI / 2, (R() - 0.5) * 0.1));
        if (i % 4 === 0 && !front) {
          gAccent.push(xf(new T.OctahedronGeometry(0.28, 0), x * 1.03, 0.7 + R() * 0.4, z * 1.03, 0.7, 2.2, 0.7, (R() - 0.5) * 0.3, R() * 3, (R() - 0.5) * 0.3));
        }
      } else if (name === 'plage') {
        // Galets côtiers + pieux de bois corde
        gBase.push(xf(new T.DodecahedronGeometry(0.55 + R() * 0.28, 0), x, 0.16 * hMul, z, 1.5, 0.55 * hMul, 1.1, R() * 0.3, -a, R() * 0.3));
        if (i % 5 === 0 && !front) {
          gExtra.push(xf(new T.CylinderGeometry(0.14, 0.18, 1.25 + R() * 0.3, 8), x * 1.03, 0.55, z * 1.03, 1, 1, 1, (R() - 0.5) * 0.18, 0, (R() - 0.5) * 0.18));
        }
      } else {
        // Forêt : pierres moussues + petites fleurs / pousses
        gBase.push(xf(new T.DodecahedronGeometry(0.58 + R() * 0.26, 0), x, 0.18 * hMul, z, 1.45, 0.58 * hMul, 1.05, R() * 0.25, -a, R() * 0.25));
        if (i % 3 === 0 && !front) {
          gAccent.push(xf(new T.IcosahedronGeometry(0.24 + R() * 0.12, 0), x * 1.02, 0.38, z * 1.02, 1.2, 0.55, 1.2));
        }
      }
    }

    if (gBase.length) {
      const mBase = new T.MeshStandardMaterial({
        color: P.base, roughness: P.rough, metalness: P.metal,
        flatShading: !!P.jagged, envMapIntensity: name === 'glacier' ? 1.5 : 0.65
      });
      const mb = new T.Mesh(merge(gBase), mBase);
      mb.castShadow = true; mb.receiveShadow = true;
      E.add(mb);
    }
    if (gAccent.length) {
      const mAcc = new T.MeshStandardMaterial({
        color: P.accent,
        emissive: P.accent,
        emissiveIntensity: P.glow,
        roughness: 0.32, metalness: name === 'cieux' ? 0.72 : 0.15
      });
      const ma = new T.Mesh(merge(gAccent), mAcc);
      E.add(ma);
      if (name === 'volcan' || name === 'nuit' || name === 'glacier') {
        anims.push(t => { mAcc.emissiveIntensity = P.glow * (0.78 + 0.28 * Math.sin(t * 2.2)); });
      }
    }
    if (gExtra.length) {
      const mEx = new T.MeshStandardMaterial({ color: '#5c4028', roughness: 0.88 });
      const mx = new T.Mesh(merge(gExtra), mEx);
      mx.castShadow = true; mx.receiveShadow = true;
      E.add(mx);
    }
  }

  /* 2. ÉLÉMENTS HÉROÏQUES DE POURTOUR : BRASEROS, LANTERNES, TORCHES, OBÉLISQUES */
  function buildHeroProps(E, name, AR, H, anims, glowTex) {
    if (name === 'hub') return;
    // 6 positions en arc de cercle derrière et sur les flancs de l'arène (jamais devant la caméra)
    const angles = [-2.65, -2.15, -1.72, -1.42, -0.98, -0.48];
    const rProp = 14.35 * AR;
    const flames = [];
    const lights = [];

    const propStyle = {
      volcan:  { col: '#2a1f22', trim: '#8c4824', flame: '#ff6a18', flame2: '#ffd25a', lCol: '#ff7426', h: 1.65 },
      glacier: { col: '#7fa8c4', trim: '#c8f0ff', flame: '#6ce4ff', flame2: '#e0fbff', lCol: '#70dcff', h: 1.85 },
      foret:   { col: '#5a442c', trim: '#c8a654', flame: '#ffe074', flame2: '#a8ff78', lCol: '#ffd86b', h: 2.35 },
      cieux:   { col: '#f0e6d2', trim: '#e8bc4a', flame: '#fff0a8', flame2: '#ffb8e0', lCol: '#ffe6a4', h: 2.20 },
      nuit:    { col: '#221c34', trim: '#7c52cc', flame: '#b46cff', flame2: '#5af0ff', lCol: '#9a62ff', h: 2.15 },
      plage:   { col: '#5a3d24', trim: '#b88e44', flame: '#ff8a2a', flame2: '#ffe278', lCol: '#ff9436', h: 2.10 }
    }[name] || { col: '#5a442c', trim: '#c8a654', flame: '#ffe074', flame2: '#fff', lCol: '#ffd86b', h: 2.0 };

    const gBody = [], gTrim = [];
    angles.forEach((a, idx) => {
      const x = Math.cos(a) * rProp, z = Math.sin(a) * rProp;
      const y = Math.max(0, H ? H(x, z) : 0);
      const h = propStyle.h;

      if (name === 'foret') {
        // Lanterne sylvestre sur potence en bois sculpté
        gBody.push(xf(new T.CylinderGeometry(0.10, 0.16, h, 8), x, y + h * 0.5, z));
        gBody.push(xf(new T.BoxGeometry(0.10, 0.10, 0.65), x, y + h - 0.1, z, 1, 1, 1, 0, -a + PI / 2, 0));
        gTrim.push(xf(new T.CylinderGeometry(0.20, 0.14, 0.34, 6), x * 0.97, y + h - 0.32, z * 0.97));
      } else if (name === 'plage') {
        // Torche de pirate en bambou/bois cerclé de fer
        gBody.push(xf(new T.CylinderGeometry(0.11, 0.14, h, 8), x, y + h * 0.5, z));
        gTrim.push(xf(new T.CylinderGeometry(0.26, 0.14, 0.32, 8), x, y + h + 0.08, z));
      } else if (name === 'glacier' || name === 'nuit') {
        // Obélisque / pilier runique surmonté d'un cristal flottant
        gBody.push(xf(new T.CylinderGeometry(0.28, 0.44, h * 0.78, 6), x, y + h * 0.39, z));
        gTrim.push(xf(new T.CylinderGeometry(0.46, 0.52, 0.22, 6), x, y + 0.11, z));
      } else {
        // Brasero monumental (volcan & cieux)
        gBody.push(xf(new T.CylinderGeometry(0.32, 0.48, h * 0.72, 10), x, y + h * 0.36, z));
        gTrim.push(xf(new T.CylinderGeometry(0.64, 0.34, 0.38, 10), x, y + h * 0.80, z));
      }

      // Flamme / cristal lumineux animé au sommet
      const fy = y + h + (name === 'foret' ? -0.32 : 0.28);
      const fx = name === 'foret' ? x * 0.97 : x;
      const fz = name === 'foret' ? z * 0.97 : z;

      const coreMat = new T.MeshBasicMaterial({ color: propStyle.flame2, toneMapped: false });
      const coreGeo = (name === 'glacier' || name === 'nuit')
        ? new T.OctahedronGeometry(0.26, 0)
        : new T.ConeGeometry(0.24, 0.62, 7);
      const core = new T.Mesh(coreGeo, coreMat);
      core.position.set(fx, fy, fz);
      E.add(core);

      const halo = new T.Sprite(new T.SpriteMaterial({
        map: glowTex, color: propStyle.flame, transparent: true, opacity: 0.72,
        blending: T.AdditiveBlending, depthWrite: false, toneMapped: false
      }));
      halo.position.set(fx, fy + 0.08, fz);
      halo.scale.set(1.9, 2.1, 1);
      E.add(halo);
      flames.push({ core, halo, y0: fy, ph: idx * 1.17, rot: (name === 'glacier' || name === 'nuit') });

      // 2 lumières ponctuelles douces (une à gauche, une à droite) pour éclairer les bords de l'arène
      if (!PETIT && (idx === 1 || idx === 4)) {
        const pl = new T.PointLight(propStyle.lCol, 1.15, 22);
        pl.position.set(fx, fy + 0.6, fz);
        E.add(pl);
        lights.push({ pl, ph: idx * 2.1 });
      }
    });

    if (gBody.length) {
      const m1 = new T.Mesh(merge(gBody), new T.MeshStandardMaterial({ color: propStyle.col, roughness: 0.76, metalness: 0.18 }));
      m1.castShadow = true; m1.receiveShadow = true;
      E.add(m1);
    }
    if (gTrim.length) {
      const m2 = new T.Mesh(merge(gTrim), new T.MeshStandardMaterial({ color: propStyle.trim, roughness: 0.34, metalness: 0.65 }));
      m2.castShadow = true;
      E.add(m2);
    }

    anims.push(t => {
      for (const f of flames) {
        const w = Math.sin(t * 5.2 + f.ph) * 0.12 + Math.sin(t * 8.7 + f.ph * 2) * 0.06;
        if (f.rot) {
          f.core.position.y = f.y0 + Math.sin(t * 2.1 + f.ph) * 0.14;
          f.core.rotation.y = t * 1.4 + f.ph;
          f.halo.position.y = f.core.position.y;
          f.halo.scale.setScalar(1.85 + Math.sin(t * 3 + f.ph) * 0.25);
        } else {
          f.core.scale.set(1 + w * 0.6, 1 + w * 1.6, 1 + w * 0.6);
          f.halo.scale.set(1.8 + w * 1.2, 2.1 + w * 1.8, 1);
        }
      }
      for (const l of lights) {
        l.pl.intensity = 1.05 + Math.sin(t * 6.3 + l.ph) * 0.22;
      }
    });
  }

  /* 3. PHÉNOMÈNES ATMOSPHÉRIQUES PAR BIOME (AURORE BORÉALE, ÉCUME DE VAGUES, RAYONS, ÉTOILES) */
  function buildAtmosphere(E, name, AR, anims, glowTex, R) {
    if (name === 'glacier') {
      // Aurore boréale shader ondulante dans le ciel arctique
      const aurGeo = new T.CylinderGeometry(118, 132, 34, 48, 1, true, -PI * 0.88, PI * 0.76);
      const aurMat = new T.ShaderMaterial({
        uniforms: { uT: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `
          uniform float uT; varying vec2 vUv;
          void main(){
            float w1 = sin(vUv.x * 16.0 + uT * 0.55) * 0.5 + 0.5;
            float w2 = sin(vUv.x * 29.0 - uT * 0.85 + vUv.y * 3.0) * 0.5 + 0.5;
            float curtain = pow(w1 * 0.65 + w2 * 0.35, 1.8);
            float vFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.32, vUv.y);
            float hFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
            vec3 c1 = vec3(0.18, 0.95, 0.68);
            vec3 c2 = vec3(0.32, 0.65, 1.0);
            vec3 c3 = vec3(0.68, 0.38, 1.0);
            vec3 col = mix(c1, c2, vUv.y);
            col = mix(col, c3, smoothstep(0.55, 0.95, vUv.y) * 0.7);
            gl_FragColor = vec4(col, curtain * vFade * hFade * 0.42);
          }`,
        transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false
      });
      const aur = new T.Mesh(aurGeo, aurMat);
      aur.position.set(0, 44, 0);
      E.add(aur);
      anims.push(t => { aurMat.uniforms.uT.value = t; });
    }

    if (name === 'plage') {
      // Anneaux d'écume de vagues qui lèchent le rivage
      const foamRings = [];
      for (let i = 0; i < 3; i++) {
        const m = new T.MeshBasicMaterial({
          color: '#e8fbff', transparent: true, opacity: 0.32,
          depthWrite: false, side: T.DoubleSide, toneMapped: false
        });
        const r0 = 26 * AR + i * 3.5;
        const mesh = new T.Mesh(new T.RingGeometry(r0, r0 + 0.95, 64), m);
        mesh.rotation.x = -PI / 2;
        mesh.position.y = -0.35 + i * 0.02;
        E.add(mesh);
        foamRings.push({ mesh, m, ph: i * 2.1 });
      }
      anims.push(t => {
        for (const f of foamRings) {
          const p = (t * 0.24 + f.ph) % 1;
          const sc = 1.08 - p * 0.16;
          f.mesh.scale.set(sc, sc, 1);
          f.m.opacity = Math.sin(p * PI) * 0.38;
        }
      });
    }

    if (name === 'cieux') {
      // Anneaux célestes dorés lévitant doucement autour de l'île
      const ringMat = new T.MeshStandardMaterial({
        color: '#ffe290', emissive: '#ffbe44', emissiveIntensity: 0.65,
        roughness: 0.25, metalness: 0.85
      });
      const r1 = new T.Mesh(new T.TorusGeometry(22 * AR, 0.14, 8, 72), ringMat);
      r1.rotation.x = PI / 2 + 0.12;
      r1.position.y = 4.5;
      E.add(r1);
      anims.push(t => { r1.rotation.z = t * 0.08; r1.position.y = 4.5 + Math.sin(t * 0.5) * 0.6; });
    }

    if (name === 'nuit') {
      // Halo lunaire + étoiles filantes occasionnelles
      const starGeo = new T.ConeGeometry(0.12, 4.5, 4);
      starGeo.rotateZ(PI / 2);
      const starMat = new T.MeshBasicMaterial({ color: '#d8e4ff', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
      const shooter = new T.Mesh(starGeo, starMat);
      E.add(shooter);
      anims.push(t => {
        const cyc = (t * 0.14) % 1;
        if (cyc < 0.14) {
          const p = cyc / 0.14;
          shooter.position.set(-45 + p * 85, 36 - p * 14, -75);
          shooter.rotation.z = -0.18;
          starMat.opacity = Math.sin(p * PI) * 0.85;
        } else {
          starMat.opacity = 0;
        }
      });
    }

    if (name === 'volcan') {
      // Colonnes de chaleur / braises lumineuses au loin autour de l'arène
      const nEmber = PETIT ? 6 : 10;
      const spires = [];
      for (let i = 0; i < nEmber; i++) {
        const a = -PI * 0.92 + (i / (nEmber - 1)) * PI * 0.84;
        const r = 20 * AR + R() * 14;
        const s = new T.Sprite(new T.SpriteMaterial({
          map: glowTex, color: i % 2 ? '#ff6a1a' : '#ffaa38',
          transparent: true, opacity: 0.22, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false
        }));
        s.position.set(Math.cos(a) * r, 3.5 + R() * 3, Math.sin(a) * r);
        s.scale.set(4.5, 9.5, 1);
        E.add(s);
        spires.push({ s, ph: R() * TAU });
      }
      anims.push(t => {
        for (const sp of spires) sp.s.material.opacity = 0.16 + 0.12 * Math.sin(t * 2.1 + sp.ph);
      });
    }
  }

  /* 4. VIE AMBIANTE : OISEAUX / MOUETTES EN VOL, LUCIOLES / PAPILLONS */
  function buildWildlife(E, name, AR, anims, glowTex, R) {
    // Oiseaux en vol circulaire (forêt, QG, plage, cieux)
    /* lot qg 19/12 : l'accueil (hub) a ses propres oiseaux dans qg_3d.js (silhouettes en un seul objet) : on n'y ajoute plus les
       7 oiseaux à deux rectangles noirs. Le hasard est tiré comme avant pour que la suite (lucioles) ne bouge pas.
       Dans les autres mondes : même oiseau, mais l'aile est effilée au lieu d'être un rectangle (une géométrie pour tous). */
    if (name === 'hub') { for (let i = 0; i < (PETIT ? 4 : 7) * 5; i++) R(); }
    if (name === 'foret' || name === 'plage' || name === 'cieux') {
      const birdCount = PETIT ? 4 : 7;
      const bCol = name === 'plage' || name === 'cieux' ? '#ffffff' : '#3a302a';
      const bMat = new T.MeshBasicMaterial({ color: bCol, side: T.DoubleSide });
      const flock = [];
      const wGeo = new T.BufferGeometry();
      wGeo.setAttribute('position', new T.Float32BufferAttribute([0, 0.07, 0, 0, -0.06, 0, 0.36, 0.085, 0, 0, -0.06, 0, 0.34, -0.015, 0, 0.36, 0.085, 0, 0.36, 0.085, 0, 0.34, -0.015, 0, 0.72, 0.0, 0], 3));
      for (let i = 0; i < birdCount; i++) {
        const g = new T.Group();
        const wL = new T.Mesh(wGeo, bMat);
        const wR = new T.Mesh(wGeo, bMat);
        wR.scale.x = -1;
        g.add(wL, wR);
        E.add(g);
        flock.push({
          g, wL, wR,
          rad: (18 + R() * 18) * AR,
          h: 11 + R() * 9,
          spd: 0.16 + R() * 0.10,
          ph: R() * TAU,
          flap: 5.5 + R() * 2.5
        });
      }
      anims.push(t => {
        for (const b of flock) {
          const a = t * b.spd + b.ph;
          b.g.position.set(Math.cos(a) * b.rad, b.h + Math.sin(t * 1.2 + b.ph) * 0.9, Math.sin(a) * b.rad - 6);
          b.g.rotation.y = -a;
          const fl = Math.sin(t * b.flap + b.ph) * 0.58;
          b.wL.rotation.z = fl;
          b.wR.rotation.z = -fl;
        }
      });
    }

    // Lucioles / papillons / étincelles dansantes près du bord de l'arène
    const nFF = PETIT ? 12 : 22;
    const ffCol = {
      volcan: '#ff9632', glacier: '#9ef0ff', foret: '#d8ff66',
      hub: '#ffe678', cieux: '#ffd4f0', nuit: '#c688ff', plage: '#fff2a8'
    }[name] || '#ffe678';
    const ffPos = new Float32Array(nFF * 3);
    const ffMeta = [];
    for (let i = 0; i < nFF; i++) {
      const a = R() * TAU, rad = (12.2 + R() * 5.2) * AR, y = 0.6 + R() * 2.8;
      ffPos[i * 3] = Math.cos(a) * rad;
      ffPos[i * 3 + 1] = y;
      ffPos[i * 3 + 2] = Math.sin(a) * rad;
      ffMeta.push({ a, rad, y, spd: (R() - 0.5) * 0.25, ph: R() * TAU });
    }
    const ffGeo = new T.BufferGeometry();
    ffGeo.setAttribute('position', new T.BufferAttribute(ffPos, 3));
    const ffMat = new T.PointsMaterial({
      color: ffCol, size: name === 'volcan' ? 0.42 : 0.34,
      map: glowTex, transparent: true, opacity: 0.92,
      blending: T.AdditiveBlending, depthWrite: false, toneMapped: false
    });
    E.add(new T.Points(ffGeo, ffMat));
    anims.push(t => {
      for (let i = 0; i < nFF; i++) {
        const m = ffMeta[i];
        const a = m.a + t * m.spd;
        ffPos[i * 3] = Math.cos(a) * m.rad;
        ffPos[i * 3 + 1] = m.y + Math.sin(t * 2.2 + m.ph) * 0.45;
        ffPos[i * 3 + 2] = Math.sin(a) * m.rad;
      }
      ffGeo.attributes.position.needsUpdate = true;
      ffMat.opacity = 0.68 + 0.28 * Math.sin(t * 3.1);
    });
  }

  /* 5. MONUMENTS & MICRO-DÉTAILS SIGNATURE PAR BIOME */
  function buildBiomeLandmarks(E, name, AR, H, anims, glowTex, R) {
    if (name === 'hub') return;
    const yAt = (x, z) => Math.max(0, H ? H(x, z) : 0);

    if (name === 'glacier') {
      // Arche de glace monumentale en arrière-plan + stalactites + noyau de givre flottant
      const z0 = -18.8 * AR, y0 = yAt(0, z0);
      const iceM = new T.MeshStandardMaterial({
        color: '#c8f0ff', emissive: '#2288cc', emissiveIntensity: 0.32,
        roughness: 0.08, metalness: 0.14, transparent: true, opacity: 0.88, flatShading: true, envMapIntensity: 1.8
      });
      const gIce = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10, a = u * PI;
        const px = Math.cos(a) * 6.8, py = y0 + Math.sin(a) * 7.6;
        const s = 1.25 - Math.sin(a) * 0.25;
        gIce.push(xf(new T.OctahedronGeometry(s, 0), px, py, z0, 1.0, 1.45, 0.9, R() * 0.2, a, R() * 0.2));
        if (i >= 2 && i <= 8) {
          // Stalactites pendantes sous l'arche
          gIce.push(xf(new T.ConeGeometry(0.22, 1.2 + R() * 1.1, 5), px, py - 1.1, z0, 1, 1, 1, PI, 0, 0));
        }
      }
      // Grappes de cristaux de glace sur les flancs
      [-15.5 * AR, 15.5 * AR].forEach((sx, si) => {
        const sz = -8.5 * AR, sy = yAt(sx, sz);
        for (let k = 0; k < 5; k++) {
          const ang = k * 1.2 + si, ht = 1.6 + R() * 2.4;
          gIce.push(xf(new T.ConeGeometry(0.35 + R() * 0.25, ht, 6), sx + Math.cos(ang) * 1.1, sy + ht * 0.45, sz + Math.sin(ang) * 1.1, 1, 1, 1, (R() - 0.5) * 0.4, ang, (R() - 0.5) * 0.4));
        }
      });
      const arch = new T.Mesh(merge(gIce), iceM);
      arch.castShadow = true;
      E.add(arch);

      const core = new T.Mesh(new T.OctahedronGeometry(0.75, 0), new T.MeshBasicMaterial({ color: '#aef4ff', toneMapped: false }));
      core.position.set(0, y0 + 5.2, z0);
      E.add(core);
      const cg = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: '#4ad8ff', transparent: true, opacity: 0.65, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
      cg.position.copy(core.position); cg.scale.setScalar(5.5); E.add(cg);
      anims.push(t => {
        core.rotation.y = t * 0.9; core.rotation.x = Math.sin(t * 0.7) * 0.3;
        core.position.y = y0 + 5.2 + Math.sin(t * 1.6) * 0.35;
        cg.position.y = core.position.y;
      });
    }

    if (name === 'foret') {
      // Grappes de champignons bioluminescents + fougères 3D en éventail + stèles runiques moussues
      const gStem = [], gCap = [], gFern = [], gStone = [];
      const angles = [-2.55, -2.0, -1.57, -1.14, -0.60, -2.85, -0.30];
      angles.forEach((a, idx) => {
        const rad = (13.9 + (idx % 2) * 1.1) * AR;
        const cx = Math.cos(a) * rad, cz = Math.sin(a) * rad, cy = yAt(cx, cz);
        // 3 champignons par grappe
        for (let k = 0; k < 3; k++) {
          const ox = cx + (R() - 0.5) * 1.4, oz = cz + (R() - 0.5) * 1.4, sc = 0.45 + R() * 0.55;
          gStem.push(xf(new T.CylinderGeometry(0.08 * sc, 0.13 * sc, 0.75 * sc, 7), ox, cy + 0.35 * sc, oz));
          gCap.push(xf(new T.SphereGeometry(0.42 * sc, 10, 7, 0, TAU, 0, PI * 0.58), ox, cy + 0.68 * sc, oz, 1.15, 0.65, 1.15));
        }
        // Fougères 3D en éventail
        for (let f = 0; f < 5; f++) {
          const fa = (f / 5) * TAU + R() * 0.4;
          gFern.push(xf(new T.ConeGeometry(0.32, 1.15, 3), cx + Math.cos(fa) * 0.7, cy + 0.25, cz + Math.sin(fa) * 0.7, 1.2, 1.0, 0.25, 0.85, fa, 0));
        }
      });
      // 2 stèles runiques anciennes encadrant le fond
      [-6.5, 6.5].forEach(sx => {
        const sz = -16.8 * AR, sy = yAt(sx, sz);
        gStone.push(xf(new T.BoxGeometry(1.35, 3.8, 0.65), sx, sy + 1.8, sz, 1, 1, 1, 0, sx < 0 ? 0.25 : -0.25, sx < 0 ? 0.06 : -0.06));
      });
      if (gStem.length) E.add(new T.Mesh(merge(gStem), new T.MeshStandardMaterial({ color: '#e8dfc8', roughness: 0.82 })));
      if (gCap.length) {
        const capM = new T.MeshStandardMaterial({ color: '#58e8b8', emissive: '#28c898', emissiveIntensity: 0.95, roughness: 0.35 });
        E.add(new T.Mesh(merge(gCap), capM));
        anims.push(t => { capM.emissiveIntensity = 0.75 + 0.32 * Math.sin(t * 2.0); });
      }
      if (gFern.length) E.add(new T.Mesh(merge(gFern), new T.MeshStandardMaterial({ color: '#3f8a36', roughness: 0.85, side: T.DoubleSide })));
      if (gStone.length) {
        const sm = new T.Mesh(merge(gStone), new T.MeshStandardMaterial({ color: '#787e6c', roughness: 0.88 }));
        sm.castShadow = true; sm.receiveShadow = true; E.add(sm);
      }
    }

    if (name === 'cieux') {
      // Astrolabe céleste doré monumental en arrière-plan + pétales de cerisier 3D flottants
      const z0 = -19.2 * AR, y0 = yAt(0, z0) + 6.4;
      const goldM = new T.MeshStandardMaterial({ color: '#ffe082', emissive: '#ffaa30', emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.88 });
      const ast1 = new T.Mesh(new T.TorusGeometry(3.8, 0.16, 10, 48), goldM);
      const ast2 = new T.Mesh(new T.TorusGeometry(2.7, 0.12, 8, 40), goldM);
      const sunC = new T.Mesh(new T.OctahedronGeometry(0.95, 1), new T.MeshBasicMaterial({ color: '#fff8d4', toneMapped: false }));
      ast1.position.set(0, y0, z0); ast2.position.set(0, y0, z0); sunC.position.set(0, y0, z0);
      E.add(ast1, ast2, sunC);
      const sg = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: '#ffdf88', transparent: true, opacity: 0.65, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
      sg.position.set(0, y0, z0); sg.scale.setScalar(9.0); E.add(sg);

      // Pétales roses dérivant doucement
      const nPet = PETIT ? 18 : 34;
      const pGeo = new T.PlaneGeometry(0.28, 0.18);
      const pMat = new T.MeshBasicMaterial({ color: '#ffb8da', side: T.DoubleSide, transparent: true, opacity: 0.88 });
      const petals = [];
      for (let i = 0; i < nPet; i++) {
        const m = new T.Mesh(pGeo, pMat);
        const px = (R() - 0.5) * 32 * AR, py = 1 + R() * 11, pz = (R() - 0.5) * 28 * AR;
        m.position.set(px, py, pz);
        E.add(m);
        petals.push({ m, x0: px, y0: py, z0: pz, ph: R() * TAU, spd: 0.4 + R() * 0.5 });
      }
      anims.push(t => {
        ast1.rotation.y = t * 0.35; ast1.rotation.x = Math.sin(t * 0.3) * 0.4;
        ast2.rotation.y = -t * 0.52; ast2.rotation.z = t * 0.28;
        sunC.rotation.y = t * 0.8;
        for (const p of petals) {
          p.m.position.y = ((p.y0 - t * p.spd) % 11 + 11) % 11 + 0.5;
          p.m.position.x = p.x0 + Math.sin(t * 1.1 + p.ph) * 1.6;
          p.m.rotation.set(t * 1.4 + p.ph, t * 0.9, p.ph);
        }
      });
    }

    if (name === 'nuit') {
      // Grande lune spectrale + double halo dans le ciel + éclats runiques en lévitation + feux follets
      const moon = new T.Mesh(new T.SphereGeometry(7.2, 24, 18), new T.MeshBasicMaterial({ color: '#e6e8ff', toneMapped: false, fog: false }));
      moon.position.set(34, 48, -110);
      E.add(moon);
      const mh = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: '#8a74ff', transparent: true, opacity: 0.52, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
      mh.position.copy(moon.position); mh.scale.setScalar(34); E.add(mh);

      // Éclats d'améthyste en lévitation derrière l'arène + feux follets
      const shards = [];
      const shMat = new T.MeshStandardMaterial({ color: '#9c64ff', emissive: '#6a28e8', emissiveIntensity: 1.25, roughness: 0.15, flatShading: true });
      for (let i = 0; i < 6; i++) {
        const a = -2.45 + i * 0.38, rad = 17.5 * AR;
        const m = new T.Mesh(new T.OctahedronGeometry(0.55 + (i % 2) * 0.3, 0), shMat);
        m.scale.set(0.65, 2.1, 0.65);
        const yBase = 2.6 + (i % 3) * 1.1;
        m.position.set(Math.cos(a) * rad, yBase, Math.sin(a) * rad);
        E.add(m);
        shards.push({ m, yBase, ph: i * 1.1 });
      }
      anims.push(t => {
        for (const s of shards) {
          s.m.position.y = s.yBase + Math.sin(t * 1.5 + s.ph) * 0.55;
          s.m.rotation.y = t * 0.7 + s.ph;
        }
      });
    }

    if (name === 'plage') {
      // Phare côtier avec faisceau tournant + voilier pirate au loin sur les vagues + étoiles de mer & barils
      const px = 21 * AR, pz = -23 * AR, py = yAt(px, pz);
      const tower = new T.Group();
      tower.position.set(px, py, pz);
      const stM = new T.MeshStandardMaterial({ color: '#d8cfc0', roughness: 0.85 });
      const rdM = new T.MeshStandardMaterial({ color: '#9e2e24', roughness: 0.75 });
      const b1 = new T.Mesh(new T.CylinderGeometry(1.15, 1.55, 6.2, 12), stM); b1.position.y = 3.1; b1.castShadow = true;
      const b2 = new T.Mesh(new T.CylinderGeometry(1.25, 1.25, 1.1, 12), rdM); b2.position.y = 3.8;
      const top = new T.Mesh(new T.ConeGeometry(1.35, 1.6, 12), rdM); top.position.y = 7.4;
      const lamp = new T.Mesh(new T.CylinderGeometry(0.82, 0.82, 0.9, 10), new T.MeshBasicMaterial({ color: '#fff2b0', toneMapped: false })); lamp.position.y = 6.35;
      const beam = new T.Mesh(new T.ConeGeometry(2.8, 22, 12, 1, true), new T.MeshBasicMaterial({ color: '#ffe89c', transparent: true, opacity: 0.14, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
      beam.rotation.z = PI / 2; beam.position.set(11, 0, 0);
      const piv = new T.Group(); piv.position.y = 6.35; piv.add(beam);
      tower.add(b1, b2, lamp, top, piv);
      E.add(tower);

      // Voilier pirate au loin qui tangue doucement
      const ship = new T.Group();
      ship.position.set(-34 * AR, -0.6, -42 * AR);
      ship.rotation.y = 0.65;
      const wdM = new T.MeshStandardMaterial({ color: '#4a2e1a', roughness: 0.88 });
      const slM = new T.MeshStandardMaterial({ color: '#efe6d0', roughness: 0.9, side: T.DoubleSide });
      const hull = new T.Mesh(new T.BoxGeometry(2.8, 1.6, 7.2), wdM); hull.position.y = 0.6;
      const mast = new T.Mesh(new T.CylinderGeometry(0.14, 0.18, 7.5, 7), wdM); mast.position.y = 4.2;
      const sail = new T.Mesh(new T.PlaneGeometry(4.2, 4.4), slM); sail.position.set(0, 4.6, 0.25);
      ship.add(hull, mast, sail);
      E.add(ship);

      // Petites étoiles de mer / coquillages sur le bord du sable
      const gStar = [];
      for (let i = 0; i < 10; i++) {
        const a = -2.7 + (i / 9) * 2.3, r = (13.6 + R() * 1.4) * AR;
        gStar.push(xf(new T.OctahedronGeometry(0.24, 0), Math.cos(a) * r, 0.08, Math.sin(a) * r, 1.3, 0.28, 1.3, 0, R() * 3, 0));
      }
      E.add(new T.Mesh(merge(gStar), new T.MeshStandardMaterial({ color: '#ff7e5f', roughness: 0.65 })));

      anims.push(t => {
        piv.rotation.y = t * 0.55;
        ship.rotation.z = Math.sin(t * 0.85) * 0.06;
        ship.position.y = -0.6 + Math.sin(t * 1.1) * 0.25;
      });
    }

    if (name === 'volcan') {
      // Chaînes d'obsidienne forgées reliant les braseros + geysers de braises au loin
      const angles = [-2.65, -2.15, -1.72, -1.42, -0.98, -0.48];
      const rProp = 14.35 * AR;
      const gChain = [];
      for (let i = 0; i < angles.length - 1; i++) {
        const a0 = angles[i], a1 = angles[i + 1];
        const x0 = Math.cos(a0) * rProp, z0 = Math.sin(a0) * rProp;
        const x1 = Math.cos(a1) * rProp, z1 = Math.sin(a1) * rProp;
        for (let k = 1; k <= 7; k++) {
          const u = k / 8;
          const cx = x0 + (x1 - x0) * u, cz = z0 + (z1 - z0) * u;
          const cy = 1.25 - Math.sin(u * PI) * 0.45;
          gChain.push(xf(new T.TorusGeometry(0.14, 0.045, 5, 8), cx, cy, cz, 1, 1, 1, k % 2 ? 0 : PI / 2, -a0, 0));
        }
      }
      if (gChain.length) {
        E.add(new T.Mesh(merge(gChain), new T.MeshStandardMaterial({ color: '#30282c', roughness: 0.42, metalness: 0.72 })));
      }
    }
  }

  /* ---------- lot m3d « foret » 20/12 : la Forêt ancienne refaite pour aller avec des dragons réalistes ----------
     Avant : arbres du kit AAA à gros feuillage rond (6, mesh fusionné de aaa.js), troncs = cylindres à la texture de roche,
     feuillage en cartes clairsemées, sol vert uni et brillant, plaine vide au-delà de 50 m.
     Maintenant (tout fabriqué en code, aucun fichier neuf) : arbres anciens à troncs écorcés avec racines et branches, couronne de
     cartes de feuillage sur un cœur sombre (même méthode que l'accueil, lot qg), sous-bois (fougères, buissons, rochers moussus,
     troncs couchés), lisière lointaine en silhouettes, brume entre les plans, sol de sous-bois (terre, mousse, feuilles mortes)
     par recoloration des sommets du terrain. Rien de haut n'est posé dans le couloir de la caméra (repère du monde, pas de l'objet :
     le décor tourne selon la variante ENVV). Les anciens arbres du jeu (troncs + cartes) sont retirés après la construction. */
  let FTX = null;   // textures partagées (faites une fois : le nettoyage du jeu ne libère pas les images)
  function foretTextures() {
    if (FTX) return FTX;
    let sd = 77123; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const gr = v => { v = Math.max(0, Math.min(255, v | 0)); return 'rgb(' + v + ',' + v + ',' + v + ')'; };
    const cut = t => { t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; };
    // feuilles
    let c = cv(256, 256), x = c.getContext('2d');
    for (let i = 0; i < 230; i++) {
      const a = rn() * TAU, r = Math.sqrt(rn()) * 256 * 0.44, l = 256 * (0.045 + rn() * 0.055);
      x.save(); x.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); x.rotate(rn() * TAU);
      x.fillStyle = gr(105 + rn() * 150); x.beginPath(); x.moveTo(-l, 0); x.quadraticCurveTo(0, -l * 0.62, l, 0); x.quadraticCurveTo(0, l * 0.62, -l, 0); x.fill();
      x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 1; x.beginPath(); x.moveTo(-l, 0); x.lineTo(l, 0); x.stroke(); x.restore();
    }
    const leaf = cut(new T.CanvasTexture(c));
    // fougère : frondes arquées à folioles
    c = cv(256, 256); x = c.getContext('2d');
    for (let f = 0; f < 7; f++) {
      const ang = -1.15 + f / 6 * 2.3 + (rn() - 0.5) * 0.2, len = 150 + rn() * 70, bx = 128, by = 252;
      const cx = bx + Math.sin(ang) * len * 0.55, cy = by - Math.cos(ang) * len * 0.75, ex = bx + Math.sin(ang) * len * 1.0 + Math.sin(ang) * 25, ey = by - Math.cos(ang) * len * 0.78 + len * 0.18 * Math.abs(Math.sin(ang));
      const P = t => [(1 - t) * (1 - t) * bx + 2 * (1 - t) * t * cx + t * t * ex, (1 - t) * (1 - t) * by + 2 * (1 - t) * t * cy + t * t * ey];
      x.strokeStyle = gr(120); x.lineWidth = 2.2; x.beginPath(); for (let t = 0; t <= 1.001; t += 0.05) { const p = P(t); t ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); } x.stroke();
      for (let t = 0.12; t < 0.98; t += 0.045) {
        const p = P(t), q = P(Math.min(1, t + 0.02)), th = Math.atan2(q[1] - p[1], q[0] - p[0]), L = (1 - t * 0.78) * 30 + 5;
        for (const sg of [-1, 1]) { x.save(); x.translate(p[0], p[1]); x.rotate(th + sg * 1.15); x.fillStyle = gr(140 + t * 110 + rn() * 25); x.beginPath(); x.ellipse(L * 0.5, 0, L * 0.5, 3.1, 0, 0, TAU); x.fill(); x.restore(); }
      }
    }
    const fern = cut(new T.CanvasTexture(c));
    // écorce : stries verticales, crevasses
    c = cv(128, 256); x = c.getContext('2d');
    x.fillStyle = '#6a5440'; x.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 110; i++) {
      const bx = rn() * 128, w = 1 + rn() * 4.5, v = rn(); x.fillStyle = v < 0.55 ? 'rgba(30,20,12,' + (0.25 + rn() * 0.35) + ')' : 'rgba(190,165,130,' + (0.10 + rn() * 0.16) + ')';
      x.beginPath(); let y0 = rn() * 256; const len = 40 + rn() * 120; x.moveTo(bx, y0);
      for (let k = 1; k <= 8; k++) x.lineTo(bx + Math.sin(k * 0.9 + bx) * 2.2 + w * (k % 2 ? 1 : 0.3), y0 + len * k / 8);
      x.lineTo(bx - w, y0 + len); x.lineTo(bx - w, y0); x.fill();
    }
    for (let i = 0; i < 26; i++) { x.fillStyle = 'rgba(20,14,8,.35)'; x.fillRect(rn() * 128, rn() * 256, 6 + rn() * 14, 1.5); }
    const bark = new T.CanvasTexture(c); bark.encoding = T.sRGBEncoding; bark.wrapS = bark.wrapT = T.RepeatWrapping; bark.anisotropy = PETIT ? 2 : 4; bark.needsUpdate = true;
    // silhouette d'arbre lointain : tronc + couronne de masses claires en haut
    c = cv(256, 384); x = c.getContext('2d');
    x.fillStyle = gr(70); x.beginPath(); x.moveTo(112, 384); x.lineTo(120, 190); x.lineTo(136, 190); x.lineTo(146, 384); x.fill();
    const blobs = [[128, 110, 86], [74, 150, 60], [182, 152, 62], [100, 70, 56], [160, 66, 56], [128, 40, 44], [60, 108, 40], [198, 108, 40]];
    blobs.forEach(([bx, by, r]) => { const g = x.createRadialGradient(bx - r * 0.3, by - r * 0.4, r * 0.1, bx, by, r); g.addColorStop(0, gr(235)); g.addColorStop(1, gr(120)); x.fillStyle = g; x.beginPath(); x.arc(bx, by, r, 0, TAU); x.fill(); });
    for (let i = 0; i < 150; i++) { const a = rn() * TAU, rr = 40 + rn() * 70, bx = 128 + Math.cos(a) * rr * 1.1, by = 100 + Math.sin(a) * rr * 0.9, r = 8 + rn() * 14; x.fillStyle = gr(100 + rn() * 130); x.beginPath(); x.arc(bx, by, r, 0, TAU); x.fill(); }
    const sil = cut(new T.CanvasTexture(c));
    // litière : feuilles mortes ocre / brunes, brindilles, taches de mousse (multiplie la couleur des sommets du terrain)
    c = cv(256, 256); x = c.getContext('2d'); x.fillStyle = 'rgb(236,238,224)'; x.fillRect(0, 0, 256, 256);
    const tons = ['rgb(255,222,160)', 'rgb(236,190,135)', 'rgb(215,205,170)', 'rgb(200,232,160)', 'rgb(190,170,130)', 'rgb(255,240,200)'];
    for (let i = 0; i < 210; i++) {
      const px = rn() * 256, py = rn() * 256, l = 5 + rn() * 11;
      for (const [ox, oy] of [[0, 0], [-256, 0], [256, 0], [0, -256], [0, 256]]) {
        x.save(); x.translate(px + ox, py + oy); x.rotate(rn() * TAU); x.fillStyle = tons[(rn() * tons.length) | 0]; x.globalAlpha = 0.55 + rn() * 0.4;
        x.beginPath(); x.moveTo(-l, 0); x.quadraticCurveTo(0, -l * 0.55, l, 0); x.quadraticCurveTo(0, l * 0.55, -l, 0); x.fill(); x.restore();
      }
    }
    x.globalAlpha = 1; x.strokeStyle = 'rgba(110,86,58,.4)'; x.lineWidth = 1.2;
    for (let i = 0; i < 40; i++) { const px = rn() * 240, py = rn() * 240, a = rn() * TAU, l = 6 + rn() * 14; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
    const lit = new T.CanvasTexture(c); lit.wrapS = lit.wrapT = T.RepeatWrapping; lit.encoding = T.sRGBEncoding; lit.anisotropy = PETIT ? 2 : 4; lit.needsUpdate = true;
    return (FTX = { leaf, fern, bark, sil, lit });
  }

  function foretRefaite(E, AR, H, anims, glowTex) {
    const TX = foretTextures();
    let sd = 4242017; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647, RR = (a, b) => a + rn() * (b - a);
    const th = E.rotation.y || 0, cth = Math.cos(th), sth = Math.sin(th);
    const dansCamera = (x, z) => { const xw = x * cth + z * sth, zw = -x * sth + z * cth; return zw > 5.5 * AR && Math.abs(xw) < 19 * AR; };   // couloir de la caméra (repère du monde)
    const k0 = PETIT ? 0.8 : 1;
    const C = h => new T.Color(h).convertSRGBToLinear();   // le jeu travaille en linéaire : ses couleurs d'objets sont converties
    const v = new T.Vector3(), m4 = new T.Matrix4(), q4 = new T.Quaternion(), e3 = new T.Euler(), s3 = new T.Vector3();
    const lot = () => ({ P: [], N: [], U: [], C: [], I: [] });
    const jeu = () => ({ F: lot(), W: lot(), K: lot(), G: lot(), R: lot() });   // feuilles, bois, cœurs, herbe/fougères, rochers
    const proches = jeu(), loin = jeu();
    // carte de feuillage (plan l×h ancré en (ax,ay), normales « en boule » autour de (ox,oy,oz) ou verticales), teinte c entre k0 (bas) et k1 (haut)
    const carte = (L, cx, cy, cz, l, h, ax, ay, rx, ry, rz, ox, oy, oz, haut, c, kb, kh) => {
      const n0 = L.P.length / 3; m4.compose(v.set(cx, cy, cz), q4.setFromEuler(e3.set(rx, ry, rz, 'YXZ')), s3.set(1, 1, 1));
      [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, w]) => {
        v.set((u - ax) * l, (w - ay) * h, 0).applyMatrix4(m4); L.P.push(v.x, v.y, v.z);
        if (haut) L.N.push(haut[0], haut[1], haut[2]);
        else { const dx = v.x - ox, dy = v.y - oy, dz = v.z - oz, d = Math.hypot(dx, dy, dz) || 1; L.N.push(dx / d, dy / d, dz / d); }
        L.U.push(u, w); const k = w ? kh : kb; L.C.push(c.r * k, c.g * k, c.b * k);
      });
      L.I.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3, n0, n0 + 2, n0 + 1, n0, n0 + 3, n0 + 2);
    };
    // tube le long d'une ligne brisée (tronc, branche, racine, tronc couché) ; moussu en bas
    const tube = (L, pts, rad, rs, cBas, cHaut, vRep) => {
      const n = pts.length, b0 = L.P.length / 3; let cum = 0;
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], tg = b.clone().sub(a).normalize();
        const ref = Math.abs(tg.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0);
        const sd1 = new T.Vector3().crossVectors(tg, ref).normalize(), up = new T.Vector3().crossVectors(sd1, tg).normalize();
        if (i) cum += pts[i].distanceTo(pts[i - 1]);
        const f = i / (n - 1);
        for (let j = 0; j <= rs; j++) {
          const ang = j / rs * TAU, d = sd1.clone().multiplyScalar(Math.cos(ang)).add(up.clone().multiplyScalar(Math.sin(ang)));
          L.P.push(pts[i].x + d.x * rad[i], pts[i].y + d.y * rad[i], pts[i].z + d.z * rad[i]); L.N.push(d.x, d.y, d.z);
          L.U.push(j / rs * 2, cum * (vRep || 0.5));
          const k = 0.8 + 0.3 * Math.abs(Math.sin(ang * 1.5 + i)), cc = cBas.clone().lerp(cHaut, Math.min(1, f * 1.6));
          L.C.push(cc.r * k, cc.g * k, cc.b * k);
        }
      }
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < rs; j++) {
        const a = b0 + i * (rs + 1) + j, b = a + 1, c = a + rs + 1, d = c + 1; L.I.push(a, c, b, b, c, d);
      }
    };
    // ellipsoïde plein (cœur sombre d'une couronne, buisson, rocher) : normales = direction depuis le centre
    const ico = new T.IcosahedronGeometry(1, 1), icoP = ico.attributes.position, icoN = icoP.count;
    const ball = (L, x, y, z, sx, sy, sz, ry, c, kb, kh, bruit) => {
      const n0 = L.P.length / 3; m4.compose(v.set(x, y, z), q4.setFromEuler(e3.set(0, ry, 0)), s3.set(sx, sy, sz));
      // sommets partagés par position (l'icosphère n'est pas indexée) pour garder des normales lisses et des bosses cohérentes
      const map = new Map();
      for (let i = 0; i < icoN; i++) {
        const px = icoP.getX(i), py = icoP.getY(i), pz = icoP.getZ(i), key = Math.round(px * 100) + ',' + Math.round(py * 100) + ',' + Math.round(pz * 100);
        let id = map.get(key);
        if (id === undefined) {
          id = L.P.length / 3 - n0; map.set(key, id);
          const bump = bruit ? 1 + (Math.sin(px * 5.1 + py * 3.7) * Math.cos(pz * 4.3 + px * 2.1)) * bruit : 1;
          v.set(px * bump, py * bump, pz * bump).applyMatrix4(m4); L.P.push(v.x, v.y, v.z);
          const ny = py, k = kb + (kh - kb) * (ny * 0.5 + 0.5);
          L.N.push(px, py, pz); L.U.push(px * 0.5 + 0.5, py * 0.5 + 0.5); L.C.push(c.r * k, c.g * k, c.b * k);
        }
        L.I.push(n0 + id);
      }
    };
    const geoDe = L => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(L.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(L.N, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(L.U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(L.C, 3));
      g.setIndex(L.P.length / 3 > 65535 ? new T.Uint32BufferAttribute(L.I, 1) : new T.Uint16BufferAttribute(L.I, 1));
      g.computeBoundingSphere(); return g;
    };
    // places : anneau [r0,r1], hors du couloir de la caméra, pas deux arbres collés
    const place = (n, r0, r1, dmin, deja) => {
      const out = [], off = rn(); let g = 0;
      while (out.length < n && g++ < n * 60) {
        const a = ((g * 0.6180339887 + off) % 1) * TAU + RR(-0.08, 0.08), r = RR(r0, r1) * AR, x = Math.cos(a) * r, z = Math.sin(a) * r;   // angles bien répartis (suite de la section d'or)
        if (dansCamera(x, z)) continue; const h = H(x, z); if (h < -1.2 || h > 14) continue;
        if ((deja || []).concat(out).some(p => Math.hypot(p[0] - x, p[2] - z) < dmin)) continue;
        out.push([x, h, z]);
      }
      return out;
    };
    const PAL = [['#33702f', '#4c8c38', '#68a040'], ['#2b6a38', '#428640', '#5c9c46'], ['#56802c', '#76a238', '#98b444']].map(p => p.map(C));
    const bois0 = C('#b9a587'), bois1 = C('#cdbb9c'), mousse = C('#7f9a58'), coeur = C('#27441f');
    // ----- arbre ancien
    const arbre = (J, x, y, z, s, pal) => {
      const Lf = J.F, Lw = J.W, Lk = J.K, ht = RR(2.7, 4.0) * s, lean = RR(-0.25, 0.25) * s, lz = RR(-0.25, 0.25) * s;
      const pts = [new T.Vector3(x, y - 0.35, z), new T.Vector3(x + lean * 0.3, y + ht * 0.14, z + lz * 0.3), new T.Vector3(x + lean * 0.7, y + ht * 0.55, z + lz * 0.7), new T.Vector3(x + lean, y + ht, z + lz)];
      tube(Lw, pts, [0.78 * s, 0.46 * s, 0.34 * s, 0.25 * s], 8, mousse.clone().lerp(bois0, 0.45), bois1, 0.5);
      const nr = 3 + (rn() > 0.5 ? 1 : 0), r0 = rn() * TAU;
      for (let i = 0; i < nr; i++) {
        const a = r0 + i / nr * TAU + RR(-0.3, 0.3), dx = Math.cos(a), dz = Math.sin(a);
        tube(Lw, [new T.Vector3(x + dx * 0.2 * s, y + 0.75 * s, z + dz * 0.2 * s), new T.Vector3(x + dx * 0.75 * s, y + 0.18 * s, z + dz * 0.75 * s), new T.Vector3(x + dx * 1.35 * s, y - 0.22 * s, z + dz * 1.35 * s)], [0.24 * s, 0.15 * s, 0.07 * s], 5, mousse.clone().lerp(bois0, 0.3), bois0, 0.6);
      }
      const cx = x + lean, cy = y + ht + 1.15 * s, cz = z + lz;
      // cœurs sombres : la couronne n'est jamais transparente
      ball(Lk, cx, cy - 0.15 * s, cz, 2.0 * s, 1.4 * s, 2.0 * s, rn() * 3, coeur.clone().lerp(pal[0], 0.35), 0.8, 1.15, 0.12);
      ball(Lk, cx + RR(-0.7, 0.7) * s, cy + 0.45 * s, cz + RR(-0.7, 0.7) * s, 1.45 * s, 1.0 * s, 1.45 * s, rn() * 3, coeur.clone().lerp(pal[1], 0.3), 0.85, 1.2, 0.12);
      const nc = PETIT ? 13 : 18;
      for (let i = 0; i < nc; i++) {
        const top = i === nc - 1, a = i / (nc - 1) * TAU * 2.3 + RR(-0.4, 0.4), el = top ? 1.35 : RR(-0.25, 0.95), r = (top ? 0.6 : RR(1.3, 2.3)) * s;
        const px = cx + Math.cos(a) * Math.cos(el) * r, py = cy + Math.sin(el) * r * 0.95, pz = cz + Math.sin(a) * Math.cos(el) * r;
        const kk = 0.72 + 0.34 * Math.max(0, Math.min(1, (py - cy + 1.2 * s) / (2.6 * s)));
        const d = RR(2.2, 3.0) * s;
        for (let j = 0; j < 3; j++) carte(Lf, px + RR(-0.15, 0.15) * s, py + RR(-0.1, 0.15) * s, pz + RR(-0.15, 0.15) * s, d, d, 0.5, 0.5, RR(-0.5, 0.5), j * 1.047 + RR(0, 0.5), 0, cx, cy - 0.7 * s, cz, null, pal[(i + j) % 3], kk * RR(0.84, 0.96), kk * RR(1.0, 1.1));
        if (i % 4 === 0 && !top) tube(Lw, [pts[3], new T.Vector3((px + pts[3].x) / 2, (py + pts[3].y) / 2 - 0.3 * s, (pz + pts[3].z) / 2), new T.Vector3(px * 0.92 + cx * 0.08, py - 0.3 * s, pz * 0.92 + cz * 0.08)], [0.12 * s, 0.075 * s, 0.035 * s], 5, bois0, bois1, 0.6);
      }
    };
    const fougere = (J, x, y, z, s) => {
      const ry = rn() * 3, c = C('#4d8a34');
      for (let j = 0; j < 3; j++) carte(J.G, x, y + 0.02, z, s * 1.7, s * 1.2, 0.5, 0.0, -0.22 - RR(0, 0.2), ry + j * 1.047, 0, 0, 0, 0, [0, 1, 0], c.clone().lerp(C('#6fa23c'), rn() * 0.6), 0.62, 1.12);
    };
    const buisson = (J, x, y, z, s) => {
      const c = PAL[(rn() * 3) | 0][1];
      ball(J.K, x, y + 0.38 * s, z, 0.95 * s, 0.62 * s, 0.9 * s, rn() * 3, coeur.clone().lerp(c, 0.4), 0.8, 1.15, 0.1);
      for (let j = 0; j < 4; j++) { const a = j * 1.57 + rn(); carte(J.F, x + Math.cos(a) * 0.5 * s, y + 0.5 * s, z + Math.sin(a) * 0.5 * s, 1.5 * s, 1.25 * s, 0.5, 0.5, RR(-0.25, 0.25), RR(0, 3.1), 0, x, y - 0.3 * s, z, null, c, RR(0.75, 0.85), RR(1.0, 1.12)); }
    };
    const rocher = (J, x, y, z, s) => {
      const g = RR(0.3, 0.42), c = new T.Color(g, g * 0.96, g * 0.88);
      // pierre grise, mousse en haut : couleur par sommet (kb bas sombre, kh haut) puis calotte de mousse
      ball(J.R, x, y + 0.34 * s, z, 1.1 * s, 0.68 * s, 0.95 * s, rn() * 3, c, 0.6, 1.0, 0.22);
      ball(J.R, x + RR(-0.1, 0.1) * s, y + 0.62 * s, z + RR(-0.1, 0.1) * s, 0.95 * s, 0.34 * s, 0.82 * s, rn() * 3, mousse.clone().lerp(C('#6e9a38'), rn() * 0.5), 0.7, 1.15, 0.2);
    };
    const tronc = (J, x, y, z, s) => {
      const a = rn() * TAU, dx = Math.cos(a), dz = Math.sin(a), L = RR(3.2, 5) * s, pts = [];
      for (let i = 0; i < 4; i++) { const f = i / 3, px = x + dx * (f - 0.5) * L, pz = z + dz * (f - 0.5) * L; pts.push(new T.Vector3(px, H(px, pz) + 0.3 * s, pz)); }
      tube(J.W, pts, [0.3 * s, 0.34 * s, 0.33 * s, 0.26 * s], 7, mousse.clone().lerp(bois0, 0.35), bois0, 0.45);
      ball(J.R, pts[1].x, pts[1].y + 0.25 * s, pts[1].z, 0.5 * s, 0.14 * s, 0.34 * s, a, mousse, 0.7, 1.1, 0.15);
    };

    // ----- peuplement
    const nA = Math.round(92 * k0), nL = Math.round(74 * k0);
    const gros = place(8, 21.5, 36, 6.5);                       // les gros arbres, près de l'ancienne rangée d'arbres du kit
    gros.forEach(p => arbre(proches, p[0], p[1], p[2], RR(1.5, 1.95), PAL[(rn() * 3) | 0]));
    const moy = place(nA - 8, 23.5, 58, 3.6, gros);
    moy.forEach(p => arbre(proches, p[0], p[1], p[2], RR(1.15, 1.6), PAL[(rn() * 3) | 0]));
    const lointains = place(nL, 58, 96, 5.2, gros.concat(moy));
    lointains.forEach(p => arbre(loin, p[0], p[1], p[2], RR(1.5, 2.2), PAL[(rn() * 3) | 0]));
    place(Math.round(78 * k0), 17.4, 46, 0.9).forEach(p => fougere(proches, p[0], p[1], p[2], RR(0.8, 1.5)));
    place(Math.round(18 * k0), 20, 52, 4).forEach(p => buisson(proches, p[0], p[1], p[2], RR(0.9, 1.6)));
    place(Math.round(12 * k0), 19.5, 55, 5).forEach(p => rocher(proches, p[0], p[1], p[2], RR(0.9, 2.2)));
    place(3, 22, 38, 6).forEach(p => tronc(proches, p[0], p[1], p[2], RR(1, 1.3)));
    place(Math.round(14 * k0), 60, 90, 6).forEach(p => rocher(loin, p[0], p[1], p[2], RR(2, 4)));

    // ----- matières
    const WU = { value: 0 }; anims.push(t => { WU.value = t; });
    const vent = (m, k) => {
      m.customProgramCacheKey = () => 'foretVent' + k;
      m.onBeforeCompile = s => {
        s.uniforms.uTf = WU;
        s.vertexShader = 'uniform float uTf;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ww=sin(uTf*1.3+position.x*.35+position.z*.27)*.6+sin(uTf*2.9+position.x*1.7+position.z)*.25;transformed.x+=ww*' + k.toFixed(3) + '*uv.y;transformed.z+=ww*' + (k * 0.6).toFixed(3) + '*uv.y;');
      };
    };
    const mFeuille = () => { const m = new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, map: TX.leaf, alphaTest: 0.4, roughness: 0.85, envMapIntensity: 0.4 }); vent(m, 0.1); return m; };
    const mFougere = () => { const m = new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, map: TX.fern, alphaTest: 0.45, roughness: 0.9, envMapIntensity: 0.3 }); vent(m, 0.12); return m; };   // pas de DoubleSide : les deux faces sont déjà dans l'index, DoubleSide inverserait la normale et noircirait le dos
    const mBois = () => new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, map: TX.bark, roughness: 0.93, envMapIntensity: 0.35 });
    const mCoeur = () => new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.95, envMapIntensity: 0.3 });
    const depthDe = (t, at) => new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: t, alphaTest: at });
    const monte = (J, ombre) => {
      const ajoute = (L, mat, cast, dep) => {
        if (!L.I.length) return; const o = new T.Mesh(geoDe(L), mat);
        o.castShadow = cast && ombre; o.receiveShadow = true; o.raycast = () => {}; if (dep && ombre) o.customDepthMaterial = dep; E.add(o);
      };
      ajoute(J.F, mFeuille(), true, depthDe(TX.leaf, 0.4)); ajoute(J.W, mBois(), true); ajoute(J.K, mCoeur(), true); ajoute(J.R, mCoeur(), true);
      if (J.G.I.length) ajoute(J.G, mFougere(), false);
    };
    monte(proches, true); monte(loin, false);

    // ----- lisière lointaine : silhouettes dressées, face au centre, brume les fond dans le panorama
    {
      const Lb = lot(), nb = Math.round(46 * k0);
      for (let i = 0; i < nb; i++) {
        const a = (i + RR(-0.3, 0.3)) / nb * TAU, r = RR(104, 140), h = RR(22, 40), w = h * 0.62, x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (dansCamera(x, z)) continue;
        const col = C(['#274f2c', '#2f5c30', '#3a6a35', '#35592d'][i % 4]), n0 = Lb.P.length / 3, y0 = H(x, z) - 1, ca = Math.cos(a + Math.PI / 2), sa = Math.sin(a + Math.PI / 2);
        [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(([u, hh]) => { Lb.P.push(x + ca * u * w / 2, y0 + hh * h, z + sa * u * w / 2); Lb.N.push(0, 1, 0); Lb.U.push((u + 1) / 2, hh); const k = 0.8 + hh * 0.3; Lb.C.push(col.r * k, col.g * k, col.b * k); });
        Lb.I.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3);
      }
      if (Lb.I.length) {
        const o = new T.Mesh(geoDe(Lb), new T.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, map: TX.sil, alphaTest: 0.4, side: T.DoubleSide }));
        o.frustumCulled = false; o.raycast = () => {}; E.add(o);
      }
    }
    // ----- brume entre les plans (peu, très légère)
    for (let i = 0, nm = 0; i < nm; i++) {
      const a = RR(-0.15, 3.3), r = RR(32, 66) * AR, x = Math.cos(a) * r, z = -Math.sin(a) * r;
      if (dansCamera(x, z)) continue;
      const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: '#d4e8b8', transparent: true, opacity: RR(0.09, 0.14), depthWrite: false, toneMapped: false }));
      s.position.set(x, RR(2.2, 5), z); s.scale.set(RR(22, 34), RR(7, 11), 1); E.add(s);
    }

    // ----- nettoyage et sol : après la construction du décor par le jeu (les anciens arbres sont ajoutés après enrich())
    let fait = false;
    const apres = () => {
      if (fait || !E.parent) return; fait = true;
      E.children.slice().forEach(o => {
        if (!o.isMesh || !o.material || !o.geometry) return;
        const m = o.material, hx = m.color ? m.color.getHexString() : '', n = o.geometry.attributes.position.count;
        const feuilleJeu = m.alphaTest === 0.4 && o.customDepthMaterial && m.map && !m.vertexColors && o.castShadow;
        const troncJeu = !m.alphaTest && m.map && m.roughness > 0.8 && hx === '110904' && o.castShadow;
        if (feuilleJeu || troncJeu) { E.remove(o); o.geometry.dispose(); m.dispose(); if (o.customDepthMaterial) o.customDepthMaterial.dispose(); }
      });
      // l'herbe du décor (cartes découpées à .5, sans ombre) : vert citron trop vif sur un sol de sous-bois → olive plus sombre
      E.children.forEach(o => { const m = o.material; if (o.isMesh && m && m.alphaTest === 0.5 && m.map && !o.castShadow && !m.vertexColors && o.geometry.index && o.geometry.index.count > 600) { m.color.setRGB(m.color.r * 0.78, m.color.g * 0.72, m.color.b * 0.62); } });
      // sol de sous-bois : terre, mousse sombre, feuilles mortes (la couleur des sommets du terrain est réécrite, sans coût de dessin)
      const ter = E.children.find(o => o.isMesh && o.material && o.material.vertexColors && o.geometry.attributes.color && o.geometry.attributes.position.count > 5000);
      if (ter) {
        const P = ter.geometry.attributes.position, Cc = ter.geometry.attributes.color, hs = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
        const vn = (x, z) => { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz); return (hs(ix, iz) * (1 - ux) + hs(ix + 1, iz) * ux) * (1 - uz) + (hs(ix, iz + 1) * (1 - ux) + hs(ix + 1, iz + 1) * ux) * uz; };
        for (let i = 0; i < P.count; i++) {
          const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z) / AR; if (r < 13) continue;
          const n1 = vn(x * 0.16, z * 0.16) * 0.65 + vn(x * 0.45 + 9, z * 0.45 - 4) * 0.35, k = Math.min(1, (r - 13) / 8);
          const R0 = Cc.getX(i), G0 = Cc.getY(i), B0 = Cc.getZ(i), L = (R0 + G0 + B0) / 3;
          // base : vert plus sombre et moins vif ; terre brune où le bruit est haut ; mousse profonde où il est bas
          let rr = R0 * 0.62, gg = G0 * 0.55, bb = B0 * 0.42;
          const terre = Math.max(0, n1 - 0.46) * 2.6 * k, mous = Math.max(0, 0.42 - n1) * 2 * k;
          rr += (L * 1.05 - rr) * Math.min(1, terre); gg += (L * 0.72 - gg) * Math.min(1, terre); bb += (L * 0.42 - bb) * Math.min(1, terre);
          rr *= 1 - mous * 0.35; gg *= 1 - mous * 0.12; bb *= 1 - mous * 0.35;
          Cc.setXYZ(i, rr, gg, bb);
        }
        Cc.needsUpdate = true;
        const mt = ter.material, ancienne = mt.map;
        if (ancienne) { TX.lit.repeat.copy(ancienne.repeat); mt.map = TX.lit; mt.needsUpdate = true; }
      }
    };
    Promise.resolve().then(apres);
    anims.push(() => { if (!fait) apres(); });
  }

  /* Point d'entrée appelé depuis buildEnv() dans index.html */
  function enrich(E, name, AR, W, H, anims, glowTex) {
    if (!E || W) return; // En combat + QG (pas sur la carte du monde)
    const R = rng(name.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
    try { buildArenaCurb(E, name, AR, H, anims, R); } catch (e) {}
    try { buildHeroProps(E, name, AR, H, anims, glowTex); } catch (e) {}
    try { buildAtmosphere(E, name, AR, anims, glowTex, R); } catch (e) {}
    try { buildWildlife(E, name, AR, anims, glowTex, R); } catch (e) {}
    try { buildBiomeLandmarks(E, name, AR, H, anims, glowTex, R); } catch (e) {}
    if (name === 'foret') { try { foretRefaite(E, AR, H, anims, glowTex); } catch (e) { console.error('foret refaite', e); } }   // lot m3d foret 20/12
  }

  window.EnvHD = { init, enrich };
})();
