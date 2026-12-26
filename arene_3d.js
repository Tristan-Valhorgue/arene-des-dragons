/* Arène des Dragons — Scène 3D Colisée & habillage RPG pour l'écran « Arène en ligne ».
   Fichier séparé et 100 % optionnel : sans lui, l'écran fonctionne exactement comme avant.
   Ne touche pas à compte.js ni à classement.js. */
(() => {
  'use strict';

  let B = null;
  let live = false;
  let root = null;
  let dragons = [];
  let embers = null;
  let emberPos = null;
  let emberSpd = null;
  let flames = [];
  let runeRing = null;
  let clashOrb = null;
  let hoverSide = 0; // -1 = Duel (gauche), 0 = neutre, +1 = Classée (droite)
  let camBias = 0;
  let savedBg = null;
  let savedFog = null;
  let savedFov = 58;
  let monFog = null;   // v296 : le brouillard de l'Arène ; s'il n'est plus en place à la sortie, un autre écran a déjà posé le sien
  let texRune = null, texCiel = null;   // v296 : dessinées une fois, gardées

  const SVG_DUEL = '<svg class="a3d-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2" fill="none" stroke="#6cc4ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.5 17.5L21 6V3h-3L6.5 14.5M11 19l-6-6M8 16l-4 4M5 21l-2-2" fill="none" stroke="#b8e4ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const SVG_RANK = '<svg class="a3d-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18h18l-1.5-10-4.5 4-3-6-3 6-4.5-4L3 18z" fill="rgba(255,209,102,.25)" stroke="#ffd166" stroke-width="2" stroke-linejoin="round"/><path d="M4 21h16" stroke="#ff9f43" stroke-width="2.2" stroke-linecap="round"/></svg>';

  const CSS = `
body.arene3d #app{background:transparent!important}
body.arene3d .top{background:linear-gradient(180deg,rgba(10,12,24,.82),rgba(10,12,24,.45));backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border-bottom:1px solid rgba(255,209,102,.18)}
body.arene3d .clp{background:transparent!important;max-width:980px;margin:0 auto;position:relative;z-index:2}

/* Écran principal de choix : cartes ancrées proprement en bas sur PC et mobile 812×375 */
body.arene3d-choix .clp{min-height:0!important;padding:0!important;pointer-events:none}
body.arene3d-choix .clch{
  pointer-events:auto;position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:12;
  display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:0;width:min(860px,94vw);
}

body.arene3d .clcard{
  position:relative;overflow:hidden;
  display:grid;grid-template-columns:46px 1fr;grid-template-rows:auto auto;column-gap:12px;row-gap:4px;align-items:center;
  padding:14px 18px;min-height:92px;border-radius:16px;
  border:1.5px solid rgba(108,196,255,.45);
  background:linear-gradient(160deg,rgba(14,22,42,.82),rgba(10,14,28,.90));
  box-shadow:0 12px 30px rgba(0,0,0,.55),inset 0 1px 0 rgba(160,220,255,.28),0 0 22px rgba(72,160,255,.16);
  backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
  transition:transform .22s ease,border-color .22s ease,box-shadow .22s ease;
}
body.arene3d .clcard::after{
  content:'';position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.10) 48%,transparent 66%);
  transform:translateX(-110%);transition:transform .55s ease;
}
body.arene3d .clcard:hover,body.arene3d .clcard:focus-visible{
  transform:translateY(-4px);
  border-color:#78ccff;
  box-shadow:0 16px 36px rgba(0,0,0,.65),inset 0 1px 0 rgba(200,235,255,.45),0 0 28px rgba(84,180,255,.38);
}
body.arene3d .clcard:hover::after{transform:translateX(110%)}

body.arene3d .clcard.hot{
  border-color:rgba(255,209,102,.65);
  background:linear-gradient(160deg,rgba(42,26,14,.84),rgba(20,14,24,.90));
  box-shadow:0 12px 30px rgba(0,0,0,.58),inset 0 1px 0 rgba(255,232,160,.36),0 0 26px rgba(255,176,64,.22);
}
body.arene3d .clcard.hot:hover,body.arene3d .clcard.hot:focus-visible{
  border-color:#ffd166;
  box-shadow:0 16px 38px rgba(0,0,0,.68),inset 0 1px 0 rgba(255,244,190,.55),0 0 34px rgba(255,190,72,.44);
}

body.arene3d .a3d-ico-wrap{
  grid-row:1 / span 2;width:44px;height:44px;border-radius:12px;
  display:flex;align-items:center;justify-content:center;
  background:radial-gradient(circle at 30% 25%,rgba(108,196,255,.28),rgba(20,38,72,.65));
  border:1px solid rgba(120,200,255,.42);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 4px 12px rgba(0,0,0,.4);
}
body.arene3d .clcard.hot .a3d-ico-wrap{
  background:radial-gradient(circle at 30% 25%,rgba(255,209,102,.32),rgba(72,38,14,.68));
  border-color:rgba(255,209,102,.55);
}
body.arene3d .a3d-ico{width:24px;height:24px;display:block}

body.arene3d .clcard b{
  grid-column:2;font:400 22px Anton,Impact,sans-serif;letter-spacing:.03em;color:#f6f9ff;
  text-shadow:0 2px 8px rgba(0,0,0,.65);line-height:1.1;
}
body.arene3d .clcard.hot b{color:#ffe6a3}
body.arene3d .clcard span{
  grid-column:2;color:rgba(222,232,248,.86);font-size:12.5px;line-height:1.32;
}

/* Sous-vues (Duel code, Classement, Défense) : fond verre fumé lisible sur la scène 3D */
body.arene3d:not(.arene3d-choix) .clp,
body.arene3d:not(.arene3d-choix) .poster{
  background:rgba(10,13,26,.74)!important;
  backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);
  border-radius:16px;border:1px solid rgba(255,255,255,.10);
  margin-top:10px;
}

/* Format téléphone paysage (812x375) : ultra compact et zéro scroll */
@media (max-height:460px){
  body.arene3d-choix .clch{bottom:8px;gap:10px;width:min(760px,95vw)}
  body.arene3d .clcard{padding:8px 12px;min-height:62px;grid-template-columns:34px 1fr;column-gap:9px;row-gap:2px}
  body.arene3d .a3d-ico-wrap{width:34px;height:34px;border-radius:9px}
  body.arene3d .a3d-ico{width:19px;height:19px}
  body.arene3d .clcard b{font-size:17px}
  body.arene3d .clcard span{font-size:11px;line-height:1.22}
}
`;

  function injectCss() {
    if (document.getElementById('arene-3d-css')) return;
    const st = document.createElement('style');
    st.id = 'arene-3d-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function actif() {
    return !!(B && B.V && B.S && B.S.screen === 'pvp');
  }

  function pickChampions() {
    const owned = (B.SV && B.SV.owned) ? Object.keys(B.SV.owned) : [];
    const preferLeft = owned.includes('brasero') ? 'brasero' : (owned[0] || 'brasero');
    const preferRight = (preferLeft !== 'bruine') ? 'bruine' : (owned.find(id => id !== preferLeft) || 'givrelame');
    return [B.byId(preferLeft) || B.R[0], B.byId(preferRight) || B.R[1]];
  }

  function buildRuneTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const x = c.getContext('2d');
    const cx = 256, cy = 256;
    x.clearRect(0, 0, 512, 512);

    // Double cercle runique lumineux
    const drawRing = (r, w, col) => {
      x.beginPath();
      x.arc(cx, cy, r, 0, Math.PI * 2);
      x.lineWidth = w;
      x.strokeStyle = col;
      x.stroke();
    };
    drawRing(236, 5, 'rgba(255,209,102,0.85)');
    drawRing(218, 2, 'rgba(120,205,255,0.65)');
    drawRing(168, 3, 'rgba(255,180,80,0.55)');

    // Glyphes radiaux
    x.save();
    x.translate(cx, cy);
    for (let i = 0; i < 24; i++) {
      x.rotate(Math.PI / 12);
      x.fillStyle = i % 2 === 0 ? 'rgba(255,220,130,0.85)' : 'rgba(125,210,255,0.75)';
      x.fillRect(-3, -234, 6, 14);
      if (i % 3 === 0) {
        x.beginPath();
        x.moveTo(0, -206);
        x.lineTo(7, -190);
        x.lineTo(0, -176);
        x.lineTo(-7, -190);
        x.closePath();
        x.fill();
      }
    }
    x.restore();

    const tx = new THREE.CanvasTexture(c);
    tx.needsUpdate = true;
    return tx;
  }

  // Panorama fixe vu depuis le centre du dôme. La caméra regarde vers -Z (u = .75).
  // Plusieurs plans d'arcades dans la brume sans géométrie supplémentaire.
  function twilight() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const ctx = c.getContext('2d');
    const sky = ctx.createLinearGradient(0, 174, 0, 310);
    sky.addColorStop(0, '#0c1027');
    sky.addColorStop(.38, '#394376');
    sky.addColorStop(.64, '#d58a77');
    sky.addColorStop(1, '#16142a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 512);
    const moon = ctx.createRadialGradient(768, 236, 4, 768, 236, 75);
    moon.addColorStop(0, '#fff3ce');
    moon.addColorStop(.14, 'rgba(255,215,181,.52)');
    moon.addColorStop(1, 'rgba(255,170,130,0)');
    ctx.fillStyle = moon;
    ctx.fillRect(690, 158, 156, 156);
    for (let layer = 0; layer < 2; layer++) {
      const pitch = layer ? 32 : 16;
      const y = layer ? 258 : 249;
      const w = pitch * .34;
      ctx.fillStyle = layer ? '#25213b' : '#654762';
      ctx.fillRect(0, y, 1024, 4);
      for (let i = 0; i <= 1024; i += pitch) {
        ctx.beginPath();
        ctx.moveTo(i - pitch / 2, y + 2);
        ctx.lineTo(i + pitch / 2, y + 2);
        ctx.lineTo(i + pitch / 2, y + 36);
        ctx.lineTo(i + w, y + 36);
        ctx.arc(i, y + w + 5, w, 0, Math.PI, true);
        ctx.lineTo(i - w, y + 36);
        ctx.lineTo(i - pitch / 2, y + 36);
        ctx.fill();
        ctx.fillRect(i - pitch / 2 - 2, y - 4, 4, 4);
      }
      ctx.fillRect(0, y + 35, 1024, 220);
    }
    const texture = new THREE.CanvasTexture(c);
    texture.encoding = THREE.sRGBEncoding;
    return texture;
  }

  // Les joints, ombres de contact et reflets du cerclage sont cuits sur les disques.
  const surfaces = new Map();
  function stoneSurface(accent) {
    if (surfaces.has(accent)) return surfaces.get(accent);
    const c = document.createElement('canvas');
    c.width = c.height = accent ? 128 : 512;
    const ctx = c.getContext('2d');
    const r = c.width / 2;
    ctx.translate(r, r);
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    shade.addColorStop(0, accent ? '#161425' : '#66536a');
    shade.addColorStop(.7, '#463b52');
    shade.addColorStop(.95, accent || '#302a44');
    shade.addColorStop(1, '#261d31');
    ctx.fillStyle = shade;
    ctx.fillRect(-r, -r, 2*r, 2*r);
    ctx.strokeStyle = 'rgba(12,9,24,.75)';
    ctx.lineWidth = 1.5;
    for (let band = 1; band <= 4; band++) {
      const radius = r * band / 4;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
      if (band === 1 || accent) continue;
      ctx.rotate(.18);
      for (let n = 0; n < band * 6; n++) {
        ctx.rotate(Math.PI / (band * 3));
        ctx.beginPath();
        ctx.moveTo(0, radius - r/4);
        ctx.lineTo(0, radius);
        ctx.stroke();
      }
    }
    const texture = new THREE.CanvasTexture(c);
    texture.encoding = THREE.sRGBEncoding;
    surfaces.set(accent, texture);
    return texture;
  }

  function buildScene() {
    const T3 = B.T3;
    B.clr(T3.env);
    T3.envName = ''; T3.envAnim = [];   // v296 : le décor vient d'être vidé, il devra être reconstruit (avant : la fiche d'un dragon restait sur un fond vide)
    B.clr(T3.units);
    B.clr(T3.fx);
    B.clr(T3.view);
    if (T3.ring) T3.ring.visible = false;
    if (T3.tring) T3.tring.visible = false;

    savedBg = T3.scene.background;
    savedFog = T3.scene.fog;
    savedFov = T3.camera.fov;

    T3.scene.background = new THREE.Color('#13162e');
    T3.scene.fog = monFog = new THREE.FogExp2('#151936', 0.022);
    T3.camera.fov = 48;
    T3.camera.updateProjectionMatrix();

    root = new THREE.Group();
    T3.view.add(root);
    dragons = [];
    flames = [];

    // 0. Dôme de ciel crépusculaire du Colisée (dégradé nuit royale -> halo horizon)
    const skyTx = texCiel || (texCiel = twilight());
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(42, 20, 14),
      new THREE.MeshBasicMaterial({ map: skyTx, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })
    );
    root.add(skyDome);

    // 1. Lumières dramatiques de Colisée (Bleu Duel à gauche, Or Classé à droite)
    const amb = new THREE.HemisphereLight('#94b8ff', '#40263a', 0.84);
    const keyL = new THREE.PointLight('#4ea8ff', 2.8, 26);
    keyL.position.set(-5.8, 5.2, 4.5);
    const keyR = new THREE.PointLight('#ffb84d', 2.8, 26);
    keyR.position.set(5.8, 5.2, 4.5);
    const front = new THREE.DirectionalLight('#fff2e0', 0.95);
    front.position.set(0, 6.5, 9);
    const rim = new THREE.DirectionalLight('#ffe3c3', 1.65);
    rim.position.set(0, 4, -8);
    root.add(amb, keyL, keyR, front, rim);

    // 2. Plateforme circulaire du Colisée (gradins de pierre + dallage central)
    const matStone = new THREE.MeshStandardMaterial({ color: '#26243a', roughness: 0.85, metalness: 0.15 });
    const matTrim = new THREE.MeshStandardMaterial({ color: '#463b52', roughness: 0.65, metalness: 0.35 });
    const matGold = new THREE.MeshStandardMaterial({ color: '#c89b3c', roughness: 0.38, metalness: 0.72 });

    const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 0.55, 40), matStone);
    baseDisc.position.y = -0.275;
    baseDisc.receiveShadow = true;
    root.add(baseDisc);

    const paving = accent => new THREE.MeshStandardMaterial({
      map: stoneSurface(accent), roughness: .56, metalness: .24
    });
    const innerDisc = new THREE.Mesh(new THREE.CylinderGeometry(4.35, 4.55, 0.16, 40), paving(null));
    innerDisc.position.y = 0.08;
    root.add(innerDisc);

    const goldRim = new THREE.Mesh(new THREE.TorusGeometry(4.45, 0.065, 10, 48), matGold);
    goldRim.rotation.x = Math.PI / 2;
    goldRim.position.y = 0.16;
    root.add(goldRim);

    // Anneau runique rotatif sur le sol de l'arène
    const runeMat = new THREE.MeshBasicMaterial({
      map: texRune || (texRune = buildRuneTexture()),
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    runeRing = new THREE.Mesh(new THREE.PlaneGeometry(8.1, 8.1), runeMat);
    runeRing.rotation.x = -Math.PI / 2;
    runeRing.position.y = 0.175;
    root.add(runeRing);

    // 3. Socles lumineux des deux camps (Bleu à gauche, Or à droite)
    const mkPad = (x, col) => {
      const g = new THREE.Group();
      g.position.set(x, 0.16, 0.15);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.52, 0.12, 24), paving(col));
      pad.position.y = 0.06;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.42, 0.045, 8, 32),
        new THREE.MeshBasicMaterial({ color: col })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.13;
      g.add(pad, ring);
      root.add(g);
    };
    mkPad(-2.15, '#4db8ff');
    mkPad(2.15, '#ffd166');

    // 4. 6 Piliers antiques en demi-cercle + braseros enflammés
    const pilGeo = new THREE.CylinderGeometry(0.28, 0.34, 4.4, 10);
    const capGeo = new THREE.BoxGeometry(0.95, 0.28, 0.95);
    const bowlGeo = new THREE.CylinderGeometry(0.42, 0.24, 0.32, 10);
    const flameGeo = new THREE.ConeGeometry(0.24, 0.75, 8);
    const glowTex = B.glowT ? B.glowT('#ffaa44') : null;

    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (0.14 + (i / 5) * 0.72);
      const r = 6.35;
      const px = Math.cos(a) * r;
      const pz = -Math.sin(a) * r + 0.6;
      const isLeft = px < 0;
      const fCol = isLeft ? '#54baff' : '#ff9a3c';

      const pg = new THREE.Group();
      pg.position.set(px, 0, pz);

      const pil = new THREE.Mesh(pilGeo, matStone);
      pil.position.y = 2.2;
      const cap = new THREE.Mesh(capGeo, matTrim);
      cap.position.y = 4.45;
      const bowl = new THREE.Mesh(bowlGeo, matGold);
      bowl.position.y = 4.72;
      const flame = new THREE.Mesh(
        flameGeo,
        new THREE.MeshBasicMaterial({ color: fCol, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending })
      );
      flame.position.y = 5.18;
      flames.push({ m: flame, ph: i * 1.1 });

      pg.add(pil, cap, bowl, flame);
      if (glowTex) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glowTex,
          color: fCol,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }));
        sp.position.y = 5.15;
        sp.scale.set(2.1, 2.1, 1);
        pg.add(sp);
      }
      root.add(pg);
    }

    // 5. Cristal / Vortex d'affrontement au centre arrière
    const orbG = new THREE.Group();
    orbG.position.set(0, 2.35, -1.35);
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({ color: '#ffe49e', wireframe: false, transparent: true, opacity: 0.85 })
    );
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.025, 8, 32),
      new THREE.MeshBasicMaterial({ color: '#6cc4ff', transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending })
    );
    orbG.add(core, halo);
    root.add(orbG);
    clashOrb = { g: orbG, core, halo };

    // 6. Deux dragons 3D face à face (utilisent automatiquement les modèles Blender AAA !)
    const [cL, cR] = pickChampions();
    const mL = B.buildModel(cL.look, 0, 1.0);
    if (mL.base) mL.base.visible = false;
    mL.outer.position.set(-2.15, 0.28, 0.15);
    mL.outer.rotation.y = Math.PI * 0.42;
    root.add(mL.outer);
    dragons.push({ m: mL, ph: 0 });

    const mR = B.buildModel(cR.look, 1, 1.15);
    if (mR.base) mR.base.visible = false;
    mR.outer.position.set(2.15, 0.28, 0.15);
    mR.outer.rotation.y = -Math.PI * 0.42;
    root.add(mR.outer);
    dragons.push({ m: mR, ph: 1.7 });

    // 7. Nuage de braises / étincelles flottantes (90 particules GPU légères)
    const N = 90;
    emberPos = new Float32Array(N * 3);
    emberSpd = new Float32Array(N);
    const cols = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 1.2 + Math.random() * 6.8;
      emberPos[i * 3] = Math.cos(ang) * rad;
      emberPos[i * 3 + 1] = Math.random() * 6.0;
      emberPos[i * 3 + 2] = Math.sin(ang) * rad - 1.0;
      emberSpd[i] = 0.45 + Math.random() * 0.75;
      const blue = emberPos[i * 3] < 0;
      cols[i * 3] = blue ? 0.42 : 1.0;
      cols[i * 3 + 1] = blue ? 0.78 : 0.76;
      cols[i * 3 + 2] = blue ? 1.0 : 0.34;
    }
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    eg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const em = new THREE.PointsMaterial({
      size: 0.13,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    embers = new THREE.Points(eg, em);
    root.add(embers);
  }

  function enter() {
    if (live || !B || !B.V) return;
    live = true;
    hoverSide = 0;
    camBias = 0;
    buildScene();
  }

  function leave() {
    if (!live) return;
    live = false;
    document.body.classList.remove('arene3d', 'arene3d-choix');
    if (B && B.T3) {
      if (root && root.parent) { root.parent.remove(root); try { B.clr(root) } catch (e) { } }
      const encore = B.T3.scene.fog === monFog; monFog = null;
      root = null;
      dragons = [];
      flames = [];
      embers = null;
      runeRing = null;
      clashOrb = null;
      if (encore) {
        if (savedBg !== null) B.T3.scene.background = savedBg;
        if (savedFog !== null) B.T3.scene.fog = savedFog;
        B.T3.camera.fov = savedFov || 58;
        B.T3.camera.updateProjectionMatrix();
      }
    }
  }

  function decorateDom() {
    const isPvp = actif();
    document.body.classList.toggle('arene3d', isPvp);
    const ch = isPvp ? document.querySelector('#app .clch') : null;
    document.body.classList.toggle('arene3d-choix', !!ch);
    if (!ch) return;

    ch.querySelectorAll('.clcard').forEach(btn => {
      if (!btn.querySelector('.a3d-ico-wrap')) {
        const isHot = btn.classList.contains('hot');
        const wrap = document.createElement('i');
        wrap.className = 'a3d-ico-wrap';
        wrap.innerHTML = isHot ? SVG_RANK : SVG_DUEL;
        btn.prepend(wrap);
      }
      if (!btn.dataset.a3dBind) {
        btn.dataset.a3dBind = '1';
        const side = btn.classList.contains('hot') ? 1 : -1;
        btn.addEventListener('mouseenter', () => { hoverSide = side; });
        btn.addEventListener('focus', () => { hoverSide = side; });
        btn.addEventListener('mouseleave', () => { hoverSide = 0; });
        btn.addEventListener('blur', () => { hoverSide = 0; });
      }
    });
  }

  function apres() {
    if (actif()) {
      if (!live) enter();
      decorateDom();
    } else if (live) {
      leave();
    }
  }

  function frame(t, dt) {
    if (!live || !B || !B.T3) return;
    const T3 = B.T3;
    const dts = Math.min(0.05, dt || 0.016);

    // Animer les deux dragons en face-à-face
    for (let i = 0; i < dragons.length; i++) {
      const d = dragons[i];
      if (B.idleAnim) B.idleAnim(d.m, t + d.ph, 0, false);
    }

    // Rotation douce de l'anneau runique
    if (runeRing) runeRing.rotation.z = t * 0.14;

    // Flammes des 6 braseros
    for (let i = 0; i < flames.length; i++) {
      const f = flames[i];
      const s = 0.88 + Math.sin(t * 7.5 + f.ph) * 0.16;
      f.m.scale.set(0.92 + Math.cos(t * 6 + f.ph) * 0.1, s, 0.92 + Math.sin(t * 5.2 + f.ph) * 0.1);
      f.m.rotation.y = t * 1.4 + f.ph;
    }

    // Cristal central
    if (clashOrb) {
      clashOrb.g.position.y = 2.35 + Math.sin(t * 2.1) * 0.16;
      clashOrb.core.rotation.y = t * 1.2;
      clashOrb.core.rotation.x = t * 0.7;
      clashOrb.halo.rotation.z = -t * 1.6;
      clashOrb.halo.rotation.x = Math.PI * 0.35 + Math.sin(t * 1.3) * 0.25;
    }

    // Braises montantes
    if (embers && emberPos) {
      const N = emberSpd.length;
      for (let i = 0; i < N; i++) {
        emberPos[i * 3 + 1] += emberSpd[i] * dts;
        emberPos[i * 3] += Math.sin(t * 1.4 + i) * 0.08 * dts;
        if (emberPos[i * 3 + 1] > 6.2) emberPos[i * 3 + 1] = 0.2;
      }
      embers.geometry.attributes.position.needsUpdate = true;
    }

    // Caméra orbitale douce + légère inclinaison vers la carte survolée
    camBias += (hoverSide * 1.35 - camBias) * Math.min(1, dts * 4.5);
    const sway = Math.sin(t * 0.32) * 0.75;
    T3.camera.position.set(sway + camBias, 3.25 + Math.sin(t * 0.45) * 0.12, 9.6);
    T3.camera.lookAt(camBias * 0.35, 1.45, -0.3);
    T3.renderer.render(T3.scene, T3.camera);
  }

  window.Arene3D = {
    init(ctx) {
      B = ctx;
      injectCss();
    },
    actif,
    apres,
    frame,
    leave,
  };
})();
