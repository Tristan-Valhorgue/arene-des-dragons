/* Arène des Dragons — Moteur d'attaques 3D des dragons de Lumière (window.LumiereMoteur).
   Couvre les 9 dragons de Lumière jouables : Fulgur, Orféo, Céleste, Lueur, Prisme,
   Aurore, Astraé, Clairon et Gnomon (toutes leurs capacités : basic, special, special2, ult + SIG).
   Affichage seulement : aucune règle de combat, aucun dégât, aucun tirage ne change.
   Mobile-friendly (812×375), zéro fuite GPU (nettoyage automatique de chaque groupe). */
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

  /* ==================== TEXTURES PROCÉDURALES EN CACHE ==================== */
  const TEX = {};
  function getTex(key, builder) {
    if (TEX[key]) return TEX[key];
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const ctx = cv.getContext('2d');
    builder(ctx, 256);
    const t = new THREE.CanvasTexture(cv);
    t.needsUpdate = true;
    TEX[key] = t;
    return t;
  }

  function texStar() {
    return getTex('star', (ctx, S) => {
      const c = S / 2;
      const g = ctx.createRadialGradient(c, c, 0, c, c, c);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.18, 'rgba(255,250,220,0.9)');
      g.addColorStop(0.5, 'rgba(255,220,140,0.22)');
      g.addColorStop(1, 'rgba(255,220,140,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
      // 4-point diffraction spikes
      ctx.save();
      ctx.translate(c, c);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        const lg = ctx.createLinearGradient(0, 0, c * 0.95, 0);
        lg.addColorStop(0, 'rgba(255,255,255,0.95)');
        lg.addColorStop(0.35, 'rgba(255,245,200,0.55)');
        lg.addColorStop(1, 'rgba(255,245,200,0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.lineTo(c * 0.95, 0);
        ctx.lineTo(0, 5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    });
  }

  function texMandala() {
    return getTex('mandala', (ctx, S) => {
      const c = S / 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(c, c, c * 0.92, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(c, c, c * 0.78, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(c, c, c * 0.45, 0, Math.PI * 2); ctx.stroke();
      // 8-point sacred star
      ctx.lineWidth = 2.2;
      for (let k = 0; k < 2; k++) {
        ctx.beginPath();
        for (let i = 0; i <= 4; i++) {
          const a = (i * Math.PI) / 2 + (k * Math.PI) / 4;
          const x = c + Math.cos(a) * c * 0.78;
          const y = c + Math.sin(a) * c * 0.78;
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // 16 radiant ticks
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * c * 0.78, c + Math.sin(a) * c * 0.78);
        ctx.lineTo(c + Math.cos(a) * c * 0.92, c + Math.sin(a) * c * 0.92);
        ctx.stroke();
      }
      const g = ctx.createRadialGradient(c, c, 0, c, c, c * 0.5);
      g.addColorStop(0, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
    });
  }

  function texSundial() {
    return getTex('sundial', (ctx, S) => {
      const c = S / 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(c, c, c * 0.92, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(c, c, c * 0.72, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(c, c, c * 0.22, 0, Math.PI * 2); ctx.stroke();
      // 12 hour markers
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6 - Math.PI / 2;
        const major = i % 3 === 0;
        ctx.lineWidth = major ? 5 : 2.5;
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * c * (major ? 0.66 : 0.74), c + Math.sin(a) * c * (major ? 0.66 : 0.74));
        ctx.lineTo(c + Math.cos(a) * c * 0.92, c + Math.sin(a) * c * 0.92);
        ctx.stroke();
      }
      // 12 subtle radial spokes
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * c * 0.22, c + Math.sin(a) * c * 0.22);
        ctx.lineTo(c + Math.cos(a) * c * 0.72, c + Math.sin(a) * c * 0.72);
        ctx.stroke();
      }
    });
  }

  function texHexShield() {
    return getTex('hex', (ctx, S) => {
      const c = S / 2;
      const g = ctx.createRadialGradient(c, c, c * 0.2, c, c, c);
      g.addColorStop(0, 'rgba(255,255,255,0.08)');
      g.addColorStop(0.75, 'rgba(255,255,255,0.32)');
      g.addColorStop(1, 'rgba(255,255,255,0.85)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2;
      const r = 24, dx = r * 1.5, dy = r * Math.sqrt(3);
      for (let x = -r; x < S + r; x += dx) {
        const col = Math.round(x / dx);
        for (let y = -r; y < S + r; y += dy) {
          const yy = y + (col % 2 ? dy / 2 : 0);
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3;
            const px = x + Math.cos(a) * r;
            const py = yy + Math.sin(a) * r;
            i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
    });
  }

  function texGlow() {
    return getTex('glow', (ctx, S) => {
      const c = S / 2;
      const g = ctx.createRadialGradient(c, c, 0, c, c, c);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.3, 'rgba(255,255,255,0.65)');
      g.addColorStop(0.65, 'rgba(255,255,255,0.16)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
    });
  }

  /* ==================== HELPERS SCÈNE & PRIMITIVES 3D ==================== */
  function fxRoot() {
    const T3 = H.T3();
    return (T3 && T3.fx) || (T3 && T3.scene);
  }

  function makeGroup() {
    const g = new THREE.Group();
    const root = fxRoot();
    if (root) root.add(g);
    const disposables = [];
    g._track = o => {
      if (!o) return o;
      disposables.push(o);
      return o;
    };
    g._clean = () => {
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

  function addMat(color, opacity = 0.9, map = null, side = THREE.DoubleSide) {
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

  function flashLight(pos, color, intensity = 3.2, dur = 360) {
    const T3 = H.T3();
    if (!T3 || !T3.fl) return;
    const fl = T3.fl;
    fl.color.set(color);
    fl.position.set(pos.x, Math.max(1.5, pos.y + 1.5), pos.z);
    fl.intensity = intensity;
    H.tw(dur, p => {
      fl.intensity = intensity * (1 - p);
    }, H.easeOut);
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

  function cibles(u, t, ab) {
    if (ab && (ab.t === 'allEnemies')) return H.foes(u);
    if (ab && (ab.t === 'allAllies')) return H.allies(u);
    if (ab && ab.t === 'self') return [u];
    if (ab && ab.t === 'ally') return t && !t.dead ? [t] : [u];
    return t && !t.dead ? [t] : H.foes(u).slice(0, 1);
  }

  /* Crée un faisceau volumétrique double couche (cœur blanc + halo coloré) orienté de A vers B */
  function makeBeam(grp, a, b, r, col, op = 0.92) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = Math.max(0.05, dir.length());
    const holder = new THREE.Group();
    holder.position.copy(a);
    const outerGeo = new THREE.CylinderGeometry(r * 0.7, r * 1.15, len, 12, 1, true);
    outerGeo.translate(0, len / 2, 0);
    const outerMat = addMat(col, op * 0.65);
    const outer = grp._track(new THREE.Mesh(outerGeo, outerMat));

    const coreGeo = new THREE.CylinderGeometry(r * 0.28, r * 0.42, len, 10, 1, true);
    coreGeo.translate(0, len / 2, 0);
    const coreMat = addMat(0xffffff, op);
    const core = grp._track(new THREE.Mesh(coreGeo, coreMat));

    holder.add(outer, core);
    holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    grp.add(holder);
    return { holder, outer, core, outerMat, coreMat };
  }

  /* Pilier vertical céleste (sol -> ciel) */
  function makePillar(grp, pos, r, h, col, op = 0.85) {
    const holder = new THREE.Group();
    holder.position.set(pos.x, 0.05, pos.z);
    const g1 = new THREE.CylinderGeometry(r * 0.85, r * 1.25, h, 14, 1, true);
    g1.translate(0, h / 2, 0);
    const m1 = addMat(col, op * 0.6);
    const outer = grp._track(new THREE.Mesh(g1, m1));

    const g2 = new THREE.CylinderGeometry(r * 0.32, r * 0.5, h, 10, 1, true);
    g2.translate(0, h / 2, 0);
    const m2 = addMat(0xffffff, op * 0.95);
    const core = grp._track(new THREE.Mesh(g2, m2));

    holder.add(outer, core);
    grp.add(holder);
    return { holder, m1, m2 };
  }

  /* Éclair 3D en zigzag entre A et B (+ branches secondaires) */
  function makeLightning(grp, a, b, col, segs = 9, jitter = 0.65, width = 0.12) {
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
        p.addScaledVector(up, rs() * 1.4 * amp);
      }
      pts.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const gCore = new THREE.TubeGeometry(curve, segs * 2, width * 0.55, 5, false);
    const mCore = addMat(0xffffff, 0.98);
    const gHalo = new THREE.TubeGeometry(curve, segs * 2, width * 1.55, 5, false);
    const mHalo = addMat(col, 0.55);
    holder.add(grp._track(new THREE.Mesh(gCore, mCore)), grp._track(new THREE.Mesh(gHalo, mHalo)));
    grp.add(holder);
    return { holder, mCore, mHalo };
  }

  /* Mandala / Cadran au sol animé */
  function makeGroundDisc(grp, pos, r, col, tex, op = 0.85) {
    const geo = new THREE.PlaneGeometry(r * 2, r * 2);
    const mat = addMat(col, op, tex);
    const mesh = grp._track(new THREE.Mesh(geo, mat));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, 0.09, pos.z);
    grp.add(mesh);
    return { mesh, mat };
  }

  /* Anneau 3D (onde de choc ou onde sonore) */
  function makeRing(grp, pos, r, tube, col, op = 0.9, horizontal = true) {
    const geo = new THREE.TorusGeometry(r, tube, 8, 28);
    const mat = addMat(col, op);
    const mesh = grp._track(new THREE.Mesh(geo, mat));
    mesh.position.copy(pos);
    if (horizontal) mesh.rotation.x = Math.PI / 2;
    grp.add(mesh);
    return { mesh, mat };
  }

  /* Cristal 3D facetté (Prisme) */
  function makeCrystal(grp, pos, sx, sy, col, op = 0.92) {
    const geo = new THREE.OctahedronGeometry(1, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: op,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = grp._track(new THREE.Mesh(geo, mat));
    mesh.scale.set(sx, sy, sx);
    mesh.position.copy(pos);
    // noyau brillant
    const cGeo = new THREE.OctahedronGeometry(0.55, 0);
    const cMat = addMat(0xffffff, op);
    const core = grp._track(new THREE.Mesh(cGeo, cMat));
    mesh.add(core);
    grp.add(mesh);
    return { mesh, mat, cMat };
  }

  /* Sprite étoile 4 branches (flare) */
  function makeStarSprite(grp, pos, size, col, op = 0.95) {
    const mat = new THREE.SpriteMaterial({
      map: texStar(),
      color: col,
      transparent: true,
      opacity: op,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sp = grp._track(new THREE.Sprite(mat));
    sp.position.copy(pos);
    sp.scale.set(size, size, 1);
    grp.add(sp);
    return { sp, mat };
  }

  /* Dôme protecteur hexagonal (Orféo / soutiens) */
  function makeDome(grp, pos, r, col, op = 0.72) {
    const geo = new THREE.SphereGeometry(r, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const mat = addMat(col, op, texHexShield());
    const mesh = grp._track(new THREE.Mesh(geo, mat));
    mesh.position.set(pos.x, 0.05, pos.z);
    grp.add(mesh);
    return { mesh, mat };
  }

  /* Pluie / Gerbe de particules lumineuses (étoiles, plumes ou lucioles) */
  function spawnSparkles(grp, center, count, col, opts = {}) {
    const list = [];
    const tex = opts.star ? texStar() : texGlow();
    const spread = opts.spread || 1.6;
    const up = opts.up !== undefined ? opts.up : 2.8;
    const grav = opts.grav !== undefined ? opts.grav : 2.2;
    const sz = opts.size || 0.55;
    for (let i = 0; i < count; i++) {
      const c = Array.isArray(col) ? col[i % col.length] : col;
      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: c,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const sp = grp._track(new THREE.Sprite(mat));
      const ang = R(0, Math.PI * 2);
      const rad = R(0.1, spread * 0.5);
      sp.position.set(center.x + Math.cos(ang) * rad, center.y + R(-0.2, 0.6), center.z + Math.sin(ang) * rad);
      const s0 = sz * R(0.65, 1.35);
      sp.scale.set(s0, s0, 1);
      grp.add(sp);
      list.push({
        sp, mat, s0,
        vx: Math.cos(ang) * R(0.4, spread * 1.4),
        vy: R(up * 0.4, up * 1.2),
        vz: Math.sin(ang) * R(0.4, spread * 1.4),
        grav,
        sway: R(0, 6.28),
        swayAmp: opts.sway || 0
      });
    }
    return {
      step(dt, p) {
        const fade = p < 0.2 ? p / 0.2 : Math.max(0, 1 - (p - 0.2) / 0.8);
        for (const it of list) {
          it.vy -= it.grav * dt;
          it.sp.position.x += (it.vx + Math.sin(p * 10 + it.sway) * it.swayAmp) * dt;
          it.sp.position.y = Math.max(0.08, it.sp.position.y + it.vy * dt);
          it.sp.position.z += it.vz * dt;
          it.mat.opacity = fade * 0.95;
          const sc = it.s0 * (0.4 + 0.6 * fade);
          it.sp.scale.set(sc, sc, 1);
        }
      }
    };
  }

  /* ==================== 1. FULGUR (Dragon de foudre — Vitesse) ==================== */
  REG.fulgur = {
    /* Étincelle : boule de plasma électrique + arc en zigzag */
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        await H.pose(u, { b: -0.25 }, 130);
        H.jaw(u, 1);
        const a = H.mouthP(u), b = H.wp(t, 1.15);
        const orb = makeStarSprite(grp, a, 1.4, 0x3ad6ff, 1);
        const bolts = [];
        await H.tw(280, p => {
          orb.sp.position.lerpVectors(a, b, p);
          orb.sp.position.y += Math.sin(p * Math.PI) * 0.45;
          orb.sp.scale.setScalar(1.3 + Math.sin(p * 24) * 0.25);
          if (p > 0.25 && bolts.length === 0) {
            bolts.push(makeLightning(grp, a, b, 0x3ad6ff, 8, 0.55, 0.08));
          }
        }, H.lin);
        doHit();
        H.shake(180);
        flashLight(b, '#3ad6ff', 3.0, 260);
        const ring = makeRing(grp, sol(t), 0.3, 0.09, 0xffd84d, 0.95);
        const spk = spawnSparkles(grp, b, n2(10, 18), [0x3ad6ff, 0xfff27a, 0xffffff], { star: 1, spread: 2.2, up: 3.2 });
        let last = 0;
        await H.tw(340, p => {
          const dt = (p - last) * 0.34; last = p;
          ring.mesh.scale.setScalar(1 + p * 4.5);
          ring.mat.opacity = 1 - p;
          orb.mat.opacity = Math.max(0, 1 - p * 3);
          bolts.forEach(bl => { bl.mCore.opacity = 1 - p; bl.mHalo.opacity = 0.55 * (1 - p); });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.jaw(u, 0); H.pose(u, { b: 0 }, 120); grp._clean(); }
    },

    /* Éclair fulgurant : lance de foudre tombant du ciel + chaîne électrique accélérant les alliés */
    special: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        const tgt = H.wp(t, 1.1), groundT = sol(t);
        await H.faceTo(u, H.upos(t));
        await H.pose(u, { b: -0.4, r: -0.9, l: -0.9 }, 220);
        H.jaw(u, 1);
        const sky = new THREE.Vector3(tgt.x, 11.5, tgt.z);
        const charge = makeStarSprite(grp, H.wp(u, 1.5), 0.5, 0xfff27a, 1);
        const disc = makeGroundDisc(grp, groundT, 2.2, 0x3ad6ff, texMandala(), 0);
        await H.tw(280, p => {
          charge.sp.scale.setScalar(0.5 + p * 2.2);
          disc.mat.opacity = p * 0.85;
          disc.mesh.rotation.z = p * 3.5;
        }, H.easeOut);
        // Frappe de foudre céleste (triple éclair en zigzag)
        const b1 = makeLightning(grp, sky, groundT, 0x3ad6ff, 12, 0.9, 0.16);
        const b2 = makeLightning(grp, sky.clone().add(new THREE.Vector3(0.8, 0, -0.5)), groundT, 0xffd84d, 10, 0.75, 0.11);
        const pil = makePillar(grp, groundT, 0.65, 11.5, 0x3ad6ff, 0.75);
        const ring = makeRing(grp, groundT, 0.4, 0.12, 0xfff27a, 1);
        // Chaîne électrique vers les autres alliés (boost jauge de tour)
        const allies = H.allies(u).filter(a => a !== u && !a.dead);
        const allyBolts = allies.map(al => makeLightning(grp, H.wp(u, 1.2), H.wp(al, 1.2), 0xffd84d, 7, 0.4, 0.07));
        const allyRings = allies.map(al => makeRing(grp, sol(al), 0.35, 0.08, 0x3ad6ff, 0.9));
        doHit();
        H.flash('#b8f4ff88');
        H.shake(420);
        H.hopU(t, 1.1, 400);
        flashLight(tgt, '#3ad6ff', 4.5, 420);
        const spk = spawnSparkles(grp, tgt, n2(14, 24), [0x3ad6ff, 0xfff27a, 0xffffff], { star: 1, spread: 2.8, up: 4.5 });
        let last = 0;
        await H.tw(560, p => {
          const dt = (p - last) * 0.56; last = p;
          const flick = 0.65 + 0.35 * Math.sin(p * 45);
          b1.mCore.opacity = (1 - p) * flick; b1.mHalo.opacity = 0.6 * (1 - p);
          b2.mCore.opacity = (1 - p) * flick; b2.mHalo.opacity = 0.5 * (1 - p);
          pil.m1.opacity = 0.6 * (1 - p); pil.m2.opacity = 0.9 * (1 - p);
          pil.holder.scale.set(1 + p * 0.8, 1, 1 + p * 0.8);
          ring.mesh.scale.setScalar(1 + p * 7.5); ring.mat.opacity = 1 - p;
          disc.mat.opacity = (1 - p) * 0.85; disc.mesh.rotation.z += dt * 4;
          charge.mat.opacity = Math.max(0, 1 - p * 3);
          allyBolts.forEach(bl => { bl.mCore.opacity = 1 - p; bl.mHalo.opacity = 0.5 * (1 - p); });
          allyRings.forEach(ar => { ar.mesh.scale.setScalar(1 + p * 3.8); ar.mat.opacity = 1 - p; ar.mesh.position.y = 0.1 + p * 1.4; });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.jaw(u, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    },

    /* Tempête : orage céleste doré-cyan sur tout le camp ennemi + accélération des alliés */
    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u), als = H.allies(u);
      const ctr = zone(fs);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, ctr);
        u.m.fly = 1;
        H.pose(u, { b: -0.45, r: -1.15, l: -1.15 }, 320);
        const halo = makeRing(grp, H.wp(u, 1.4), 1.4, 0.08, 0x3ad6ff, 0.9, false);
        const disc = makeGroundDisc(grp, ctr, 5.2, 0xffd84d, texMandala(), 0);
        await H.tw(440, p => {
          u.m.inner.position.y = p * 3.8;
          halo.mesh.position.copy(H.wp(u, 1.4));
          halo.mesh.rotation.z = p * 6;
          halo.mesh.scale.setScalar(0.6 + p * 1.1);
          disc.mat.opacity = p * 0.8;
          disc.mesh.rotation.z = -p * 3;
        }, H.easeOut);

        H.jaw(u, 1);
        const bolts = [], pillars = [], rings = [];
        fs.forEach((f, i) => {
          const P = sol(f);
          const sky = new THREE.Vector3(P.x + rs() * 1.5, 13, P.z + rs() * 1.5);
          bolts.push(makeLightning(grp, sky, P, i % 2 ? 0xffd84d : 0x3ad6ff, 12, 1.0, 0.16));
          bolts.push(makeLightning(grp, sky.clone().add(new THREE.Vector3(rs() * 2, 0, rs() * 2)), P, 0xffffff, 9, 0.7, 0.09));
          pillars.push(makePillar(grp, P, 0.65, 12.5, 0x3ad6ff, 0.7));
          rings.push(makeRing(grp, P, 0.4, 0.12, 0xffd84d, 0.95));
        });
        const bigWave = makeRing(grp, ctr, 0.6, 0.16, 0x3ad6ff, 1);
        const allyAuras = als.map(a => makePillar(grp, sol(a), 0.75, 4.2, 0xffd84d, 0.5));
        doHit();
        H.flash('#d6fbff99');
        H.shake(760);
        fs.forEach(f => H.hopU(f, 1.25, 480));
        flashLight(ctr, '#3ad6ff', 5.5, 580);
        const spk = spawnSparkles(grp, ctr.clone().setY(1.4), n2(22, 36), [0x3ad6ff, 0xfff27a, 0xffffff], { star: 1, spread: 4.5, up: 5.5 });
        let last = 0;
        await H.tw(720, p => {
          const dt = (p - last) * 0.72; last = p;
          u.m.inner.position.y = (1 - Math.min(1, p * 1.5)) * 3.8;
          const flick = 0.6 + 0.4 * Math.sin(p * 55);
          bolts.forEach(bl => { bl.mCore.opacity = (1 - p) * flick; bl.mHalo.opacity = 0.55 * (1 - p); });
          pillars.forEach(pl => { pl.m1.opacity = 0.65 * (1 - p); pl.m2.opacity = 0.9 * (1 - p); pl.holder.scale.set(1 + p, 1, 1 + p); });
          rings.forEach(rg => { rg.mesh.scale.setScalar(1 + p * 6); rg.mat.opacity = 1 - p; });
          bigWave.mesh.scale.setScalar(1 + p * 12); bigWave.mat.opacity = 1 - p;
          disc.mat.opacity = 0.8 * (1 - p); disc.mesh.rotation.z -= dt * 3;
          halo.mat.opacity = Math.max(0, 1 - p * 2.5);
          allyAuras.forEach(al => { al.m1.opacity = 0.45 * (1 - p); al.m2.opacity = 0.5 * (1 - p); al.holder.scale.set(1 + p * 0.5, 1 + p * 0.4, 1 + p * 0.5); });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.jaw(u, 0); u.m.fly = 0; u.m.inner.position.set(0, 0, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
  };

  /* ==================== 2. ORFÉO (Rempart d'or — Tank, 4 capacités) ==================== */
  REG.orfeo = {
    /* Écu d'or : frappe de bouclier doré + dôme de protection sur l'allié blessé */
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        const tgt = H.wp(t, 1.1);
        await H.faceTo(u, H.upos(t));
        await H.pose(u, { b: -0.3 }, 140);
        // Bouclier doré projeté vers la cible
        const shieldGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.14, 6);
        const shieldMat = addMat(0xffd166, 0.92, texHexShield());
        const shield = grp._track(new THREE.Mesh(shieldGeo, shieldMat));
        shield.rotation.x = Math.PI / 2;
        const a = H.wp(u, 1.2);
        shield.position.copy(a);
        grp.add(shield);
        await H.tw(280, p => {
          shield.position.lerpVectors(a, tgt, p);
          shield.rotation.z = p * 8;
        }, H.easeIn);
        doHit();
        H.shake(220);
        flashLight(tgt, '#ffd166', 3.0, 280);
        const ring = makeRing(grp, sol(t), 0.35, 0.1, 0xffd166, 0.95);
        const selfDome = makeDome(grp, sol(u), 1.35, 0xffd166, 0.65);
        const spk = spawnSparkles(grp, tgt, n2(8, 14), [0xffd166, 0xffffff, 0x39d98a], { star: 1, spread: 2.0, up: 2.6 });
        let last = 0;
        await H.tw(380, p => {
          const dt = (p - last) * 0.38; last = p;
          shield.scale.setScalar(1 + p * 0.8); shieldMat.opacity = 1 - p;
          ring.mesh.scale.setScalar(1 + p * 4.5); ring.mat.opacity = 1 - p;
          selfDome.mat.opacity = 0.65 * (1 - p); selfDome.mesh.scale.setScalar(0.85 + p * 0.35);
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0 }, 120); grp._clean(); }
    },

    /* Égide royale (SOUTIEN PUR) : rempart sacré + dômes hexagonaux d'or sur tous les alliés */
    special: async (u, t, ap) => {
      const grp = makeGroup();
      const als = H.allies(u);
      const U = sol(u);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.pose(u, { b: -0.35, r: -0.9, l: -0.9 }, 240);
        const mandala = makeGroundDisc(grp, U, 3.4, 0xffd166, texMandala(), 0);
        const bigDome = makeDome(grp, U, 2.2, 0xffd166, 0);
        const wave = makeRing(grp, U, 0.5, 0.12, 0xffffff, 0.95);
        await H.tw(320, p => {
          mandala.mat.opacity = p * 0.9; mandala.mesh.rotation.z = p * 2.2;
          bigDome.mat.opacity = p * 0.72; bigDome.mesh.scale.setScalar(0.5 + p * 0.65);
          wave.mesh.scale.setScalar(1 + p * 8); wave.mat.opacity = 1 - p;
        }, H.easeOut);
        doHit();
        flashLight(U, '#ffd166', 4.0, 480);
        const domes = als.map(a => makeDome(grp, sol(a), 1.45, 0xffd166, 0.72));
        const rings = als.map(a => makeRing(grp, sol(a), 1.2, 0.08, 0x39d98a, 0.85));
        const spk = spawnSparkles(grp, U.clone().setY(1.2), n2(14, 24), [0xffd166, 0xffffff, 0x39d98a], { star: 1, spread: 3.6, up: 3.4, grav: -0.6 });
        let last = 0;
        await H.tw(640, p => {
          const dt = (p - last) * 0.64; last = p;
          mandala.mat.opacity = 0.9 * (1 - p); mandala.mesh.rotation.z += dt * 1.8;
          bigDome.mat.opacity = 0.72 * (1 - p);
          domes.forEach(d => { d.mat.opacity = 0.72 * (1 - p); d.mesh.rotation.y += dt * 1.5; });
          rings.forEach(r => { r.mesh.position.y = 0.1 + p * 2.0; r.mat.opacity = 0.85 * (1 - p); });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    },

    /* Rempart Solaire (special2) : charge héroïque avec bouclier solaire géant + onde d'étourdissement */
    special2: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        const start = H.upos(u).clone();
        const tgt = H.upos(t).clone();
        await H.faceTo(u, tgt);
        const shield = makeGroundDisc(grp, H.wp(u, 1.2), 1.5, 0xffd166, texMandala(), 0.92);
        shield.mesh.rotation.set(0, 0, 0);
        shield.mesh.lookAt(tgt.x, 1.2, tgt.z);
        const dir = new THREE.Vector3().subVectors(tgt, start);
        const stop = start.clone().addScaledVector(dir, 0.72);
        await H.tw(320, p => {
          const q = p * p;
          u.m.outer.position.lerpVectors(start, stop, q);
          const sp = H.wp(u, 1.2).addScaledVector(dir.clone().normalize(), 1.1);
          shield.mesh.position.copy(sp);
          shield.mesh.rotation.z = p * 9;
        }, H.lin);
        doHit();
        H.flash('#fff0b088');
        H.shake(460);
        H.hopU(t, 1.25, 420);
        flashLight(H.wp(t, 1.2), '#ffd166', 4.5, 420);
        const wave = makeRing(grp, sol(t), 0.5, 0.14, 0xffd166, 1);
        const pil = makePillar(grp, sol(t), 0.9, 6.5, 0xffd166, 0.7);
        const healAura = makePillar(grp, sol(u), 0.8, 3.8, 0x39d98a, 0.55);
        const spk = spawnSparkles(grp, H.wp(t, 1.3), n2(14, 24), [0xffd166, 0xffffff], { star: 1, spread: 2.8, up: 4.0 });
        let last = 0;
        await H.tw(500, p => {
          const dt = (p - last) * 0.5; last = p;
          shield.mat.opacity = 1 - p; shield.mesh.scale.setScalar(1 + p * 0.9);
          wave.mesh.scale.setScalar(1 + p * 7.5); wave.mat.opacity = 1 - p;
          pil.m1.opacity = 0.6 * (1 - p); pil.m2.opacity = 0.85 * (1 - p);
          healAura.m1.opacity = 0.55 * (1 - p); healAura.m2.opacity = 0.5 * (1 - p);
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); grp._clean(); }
    },

    /* Forteresse dorée (SOUTIEN PUR ultime) : cathédrale de piliers d'or + mandalas + dômes sur toute l'équipe */
    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const als = H.allies(u);
      const ctr = zone(als);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.pose(u, { b: -0.4, r: -1.1, l: -1.1 }, 320);
        const mandala = makeGroundDisc(grp, ctr, 5.2, 0xffd166, texMandala(), 0);
        // 6 piliers de cathédrale en cercle autour du camp allié
        const cathPillars = [];
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const P = new THREE.Vector3(ctr.x + Math.cos(a) * 4.2, 0.05, ctr.z + Math.sin(a) * 3.6);
          cathPillars.push(makePillar(grp, P, 0.42, 9.5, i % 2 ? 0xffd166 : 0xffffff, 0));
        }
        await H.tw(440, p => {
          mandala.mat.opacity = p * 0.92; mandala.mesh.rotation.z = p * 2.0;
          cathPillars.forEach((pl, i) => {
            pl.m1.opacity = p * 0.65; pl.m2.opacity = p * 0.85;
            pl.holder.scale.y = 0.1 + p * 0.9;
          });
        }, H.easeOut);
        doHit();
        H.flash('#fff4cc77');
        flashLight(ctr, '#ffd166', 5.0, 620);
        const domes = als.map(a => makeDome(grp, sol(a), 1.65, 0xffd166, 0.8));
        const allyPil = als.map(a => makePillar(grp, sol(a), 0.7, 7.5, 0xffd166, 0.65));
        const bigRing = makeRing(grp, ctr, 0.8, 0.16, 0xffd166, 1);
        const spk = spawnSparkles(grp, ctr.clone().setY(1.2), n2(20, 34), [0xffd166, 0xffffff, 0xff9ad5], { star: 1, spread: 4.8, up: 4.5, grav: -0.8 });
        let last = 0;
        await H.tw(780, p => {
          const dt = (p - last) * 0.78; last = p;
          mandala.mat.opacity = 0.92 * (1 - p); mandala.mesh.rotation.z += dt * 1.6;
          bigRing.mesh.scale.setScalar(1 + p * 9); bigRing.mat.opacity = 1 - p;
          cathPillars.forEach(pl => { pl.m1.opacity = 0.65 * (1 - p); pl.m2.opacity = 0.85 * (1 - p); });
          domes.forEach(d => { d.mat.opacity = 0.8 * (1 - p); d.mesh.rotation.y += dt * 2; });
          allyPil.forEach(pl => { pl.m1.opacity = 0.65 * (1 - p); pl.m2.opacity = 0.85 * (1 - p); });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
  };

  /* ==================== 3. CÉLESTE (Dragon astral — Soutien Légendaire) ==================== */
  REG.celeste = {
    /* Rayon purificateur : étoile filante lavande-or + spirale purificatrice sur l'allié */
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        await H.pose(u, { b: -0.25 }, 130);
        const a = H.mouthP(u), b = H.wp(t, 1.15);
        const star = makeStarSprite(grp, a, 1.6, 0xf5c9e2, 1);
        const beam = makeBeam(grp, a, b, 0.24, 0xbfd8ff, 0);
        await H.tw(280, p => {
          star.sp.position.lerpVectors(a, b, p);
          star.sp.position.y += Math.sin(p * Math.PI) * 0.7;
          beam.outerMat.opacity = Math.sin(p * Math.PI) * 0.55;
          beam.coreMat.opacity = Math.sin(p * Math.PI) * 0.9;
        }, H.lin);
        doHit();
        flashLight(b, '#ece6f7', 2.8, 280);
        const spk = spawnSparkles(grp, b, n2(10, 16), [0xffffff, 0xf5c9e2, 0x7aa8ff], { star: 1, spread: 2.0, up: 2.8 });
        let last = 0;
        await H.tw(320, p => {
          const dt = (p - last) * 0.32; last = p;
          star.mat.opacity = 1 - p; star.sp.scale.setScalar(1.6 + p * 1.4);
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0 }, 120); grp._clean(); }
    },

    /* Bénédiction astrale (SOUTIEN PUR) : astrolabe céleste géant en rotation + colonnes de soin blanc-rose */
    special: async (u, t, ap) => {
      const grp = makeGroup();
      const als = H.allies(u), ctr = zone(als);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.pose(u, { b: -0.35, r: -0.9, l: -0.9 }, 240);
        // Astrolabe 3D (3 anneaux inclinés en rotation au-dessus du camp allié)
        const astro = new THREE.Group();
        astro.position.set(ctr.x, 3.6, ctr.z);
        grp.add(astro);
        const r1 = makeRing(grp, new THREE.Vector3(), 2.8, 0.07, 0xffd98a, 0.9, false);
        const r2 = makeRing(grp, new THREE.Vector3(), 2.2, 0.06, 0xf5c9e2, 0.85, false);
        const r3 = makeRing(grp, new THREE.Vector3(), 1.6, 0.05, 0x7aa8ff, 0.85, false);
        r2.mesh.rotation.x = Math.PI / 3; r3.mesh.rotation.y = Math.PI / 3;
        astro.add(r1.mesh, r2.mesh, r3.mesh);
        const disc = makeGroundDisc(grp, ctr, 4.4, 0xf5c9e2, texMandala(), 0);
        await H.tw(360, p => {
          astro.scale.setScalar(0.2 + p * 0.8);
          r1.mesh.rotation.z = p * 3; r2.mesh.rotation.y = p * 4; r3.mesh.rotation.x = p * 5;
          disc.mat.opacity = p * 0.82; disc.mesh.rotation.z = -p * 1.8;
        }, H.easeOut);
        doHit();
        flashLight(ctr, '#f5c9e2', 4.0, 520);
        const pils = als.map(a => makePillar(grp, sol(a), 0.72, 6.2, 0xf5c9e2, 0.65));
        const spk = spawnSparkles(grp, ctr.clone().setY(1.2), n2(16, 28), [0xffffff, 0xf5c9e2, 0xffd98a, 0x7aa8ff], { star: 1, spread: 4.2, up: 3.8, grav: -0.9 });
        let last = 0;
        await H.tw(680, p => {
          const dt = (p - last) * 0.68; last = p;
          r1.mesh.rotation.z += dt * 2.5; r2.mesh.rotation.y += dt * 3.5; r3.mesh.rotation.x += dt * 4.0;
          r1.mat.opacity = 0.9 * (1 - p); r2.mat.opacity = 0.85 * (1 - p); r3.mat.opacity = 0.85 * (1 - p);
          disc.mat.opacity = 0.82 * (1 - p); disc.mesh.rotation.z -= dt * 1.5;
          pils.forEach(pl => { pl.m1.opacity = 0.65 * (1 - p); pl.m2.opacity = 0.85 * (1 - p); });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    },

    /* Jugement céleste : double séquence — bénédiction astrale sur alliés + pluie d'étoiles sur ennemis */
    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const als = H.allies(u), fs = H.foes(u);
      const ctrA = zone(als), ctrF = zone(fs);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        u.m.fly = 1;
        H.pose(u, { b: -0.45, r: -1.2, l: -1.2 }, 340);
        const discA = makeGroundDisc(grp, ctrA, 4.6, 0xf5c9e2, texMandala(), 0);
        const discF = makeGroundDisc(grp, ctrF, 4.8, 0x7aa8ff, texMandala(), 0);
        await H.tw(440, p => {
          u.m.inner.position.y = p * 4.2;
          discA.mat.opacity = p * 0.85; discA.mesh.rotation.z = p * 2.2;
          discF.mat.opacity = p * 0.85; discF.mesh.rotation.z = -p * 2.5;
        }, H.easeOut);
        // Étoiles filantes qui plongent du ciel sur chaque ennemi
        const meteors = fs.map(f => {
          const P = sol(f);
          const start = new THREE.Vector3(P.x + rs() * 2.5, 13.5, P.z - 2.0);
          const sp = makeStarSprite(grp, start, 2.4, 0xfff4b0, 1);
          return { sp, start, end: P };
        });
        await H.tw(320, p => {
          meteors.forEach(m => m.sp.sp.position.lerpVectors(m.start, m.end, p * p));
        }, H.lin);
        doHit();
        H.flash('#fff4e888');
        H.shake(680);
        fs.forEach(f => H.hopU(f, 1.15, 440));
        flashLight(ctrF, '#fff4b0', 5.0, 560);
        const fPils = fs.map(f => makePillar(grp, sol(f), 0.75, 11.5, 0x7aa8ff, 0.8));
        const aPils = als.map(a => makePillar(grp, sol(a), 0.72, 6.8, 0xf5c9e2, 0.7));
        const wave = makeRing(grp, ctrF, 0.7, 0.16, 0xfff4b0, 1);
        const spk = spawnSparkles(grp, ctrF.clone().setY(1.2), n2(18, 32), [0xfff4b0, 0xf5c9e2, 0x7aa8ff, 0xffffff], { star: 1, spread: 4.5, up: 4.8 });
        let last = 0;
        await H.tw(720, p => {
          const dt = (p - last) * 0.72; last = p;
          u.m.inner.position.y = (1 - Math.min(1, p * 1.4)) * 4.2;
          meteors.forEach(m => { m.sp.mat.opacity = Math.max(0, 1 - p * 3); });
          fPils.forEach(pl => { pl.m1.opacity = 0.8 * (1 - p); pl.m2.opacity = 0.9 * (1 - p); pl.holder.scale.set(1 + p * 0.8, 1, 1 + p * 0.8); });
          aPils.forEach(pl => { pl.m1.opacity = 0.7 * (1 - p); pl.m2.opacity = 0.8 * (1 - p); });
          wave.mesh.scale.setScalar(1 + p * 10); wave.mat.opacity = 1 - p;
          discA.mat.opacity = 0.85 * (1 - p); discF.mat.opacity = 0.85 * (1 - p);
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); u.m.fly = 0; u.m.inner.position.set(0, 0, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
  };

  /* ==================== 4. LUEUR (Dragonnet luciole — Soutien) ==================== */
  REG.lueur = {
    /* Étincelle vive : essaim de lucioles vives qui tourbillonnent vers la cible */
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        const a = H.mouthP(u), b = H.wp(t, 1.1);
        const flies = [];
        for (let i = 0; i < 6; i++) {
          flies.push({ sp: makeStarSprite(grp, a, 0.85, i % 2 ? 0xe8ffb0 : 0x39d98a, 1), ph: i * 1.1, rad: R(0.35, 0.8) });
        }
        await H.tw(320, p => {
          flies.forEach(fl => {
            fl.sp.sp.position.lerpVectors(a, b, p);
            const env = Math.sin(p * Math.PI);
            fl.sp.sp.position.x += Math.cos(p * 12 + fl.ph) * fl.rad * env;
            fl.sp.sp.position.y += Math.sin(p * 12 + fl.ph) * fl.rad * env + env * 0.5;
          });
        }, H.lin);
        doHit();
        flashLight(b, '#e8ffb0', 2.6, 260);
        const spk = spawnSparkles(grp, b, n2(10, 16), [0xe8ffb0, 0x39d98a, 0xffffff], { star: 1, spread: 2.0, up: 2.5 });
        let last = 0;
        await H.tw(300, p => {
          const dt = (p - last) * 0.3; last = p;
          flies.forEach(fl => fl.sp.mat.opacity = 1 - p);
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); grp._clean(); }
    },

    /* Éblouissement : flash stellaire 8 branches aveuglant + anneaux concentriques */
    special: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        const b = H.wp(t, 1.3);
        await H.faceTo(u, H.upos(t));
        await H.pose(u, { b: -0.3 }, 180);
        const orb = makeStarSprite(grp, H.wp(u, 1.4), 0.5, 0xe8ffb0, 1);
        await H.tw(280, p => {
          orb.sp.position.lerpVectors(H.wp(u, 1.4), b, p);
          orb.sp.scale.setScalar(0.5 + p * 2.2);
        }, H.easeIn);
        doHit();
        H.flash('#f4ffce99');
        H.shake(320);
        H.hopU(t, 1.0, 360);
        flashLight(b, '#ffffff', 5.0, 420);
        const flare = makeStarSprite(grp, b, 5.5, 0xffffff, 1);
        const r1 = makeRing(grp, b, 0.4, 0.08, 0xe8ffb0, 0.95, false);
        const r2 = makeRing(grp, b, 0.4, 0.06, 0x39d98a, 0.9, true);
        const spk = spawnSparkles(grp, b, n2(14, 24), [0xffffff, 0xe8ffb0, 0x39d98a], { star: 1, spread: 3.0, up: 3.4 });
        let last = 0;
        await H.tw(500, p => {
          const dt = (p - last) * 0.5; last = p;
          orb.mat.opacity = Math.max(0, 1 - p * 3);
          flare.sp.scale.setScalar(5.5 * (1 - p * 0.4)); flare.mat.opacity = 1 - p;
          r1.mesh.scale.setScalar(1 + p * 6.5); r1.mat.opacity = 1 - p; r1.mesh.rotation.z = p * 4;
          r2.mesh.scale.setScalar(1 + p * 7.5); r2.mat.opacity = 1 - p;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0 }, 120); grp._clean(); }
    },

    /* Feu d'artifice : véritable bouquet final de fusées et rosaces multicolores 3D */
    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u), als = H.allies(u), ctr = zone(fs);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, ctr);
        await H.pose(u, { b: -0.4 }, 220);
        // 4 fusées qui montent au-dessus du camp ennemi
        const cols = [0xffe66d, 0x39d98a, 0x5be0ff, 0xff7ad5];
        const rockets = cols.map((col, i) => {
          const start = H.wp(u, 1.3);
          const apex = new THREE.Vector3(ctr.x + (i - 1.5) * 1.9, R(3.2, 4.6), ctr.z + rs() * 2.0);
          return { sp: makeStarSprite(grp, start, 1.3, col, 1), start, apex, col };
        });
        await H.tw(380, p => {
          rockets.forEach(rk => {
            rk.sp.sp.position.lerpVectors(rk.start, rk.apex, p);
            rk.sp.sp.position.y += Math.sin(p * Math.PI) * 1.1;
          });
        }, H.easeOut);
        doHit();
        H.flash('#fff8cc88');
        H.shake(540);
        fs.forEach(f => H.hopU(f, 1.1, 420));
        flashLight(ctr, '#ffe66d', 5.0, 520);
        // Explosion en 4 rosaces de feux d'artifice
        const bursts = rockets.map(rk => spawnSparkles(grp, rk.apex, n2(10, 18), [rk.col, 0xffffff], { star: 1, spread: 3.4, up: 3.0, grav: 3.6, size: 0.75 }));
        const rings = rockets.map(rk => makeRing(grp, rk.apex, 0.35, 0.08, rk.col, 0.95, false));
        const allySpk = spawnSparkles(grp, zone(als).setY(1.2), n2(10, 16), [0xe8ffb0, 0x39d98a, 0xffffff], { star: 1, spread: 3.5, up: 3.2, grav: -0.6 });
        let last = 0;
        await H.tw(780, p => {
          const dt = (p - last) * 0.78; last = p;
          rockets.forEach(rk => rk.sp.mat.opacity = Math.max(0, 1 - p * 4));
          rings.forEach(rg => { rg.mesh.scale.setScalar(1 + p * 7.5); rg.mat.opacity = 1 - p; });
          bursts.forEach(bs => bs.step(dt, p));
          allySpk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0 }, 140); grp._clean(); }
    }
  };

  /* ==================== 5. PRISME (Dragon de cristal — 4 capacités, icône arc-en-ciel) ==================== */
  const RAINBOW = [0xff4d6d, 0xffb347, 0xffe66d, 0x5be0ff, 0x7aa8ff, 0xd67dff];
  REG.prisme = {
    /* Éclat : lance de cristal réfractée qui éclate en prismes */
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        const a = H.mouthP(u), b = H.wp(t, 1.15);
        const cry = makeCrystal(grp, a, 0.25, 0.8, 0x8ff0ff, 0.95);
        cry.mesh.lookAt(b);
        await H.tw(280, p => {
          cry.mesh.position.lerpVectors(a, b, p);
          cry.mesh.rotation.z = p * 10;
        }, H.lin);
        doHit();
        H.shake(180);
        flashLight(b, '#c9a8f0', 3.0, 280);
        const spk = spawnSparkles(grp, b, n2(12, 20), RAINBOW, { star: 1, spread: 2.4, up: 3.0 });
        let last = 0;
        await H.tw(320, p => {
          const dt = (p - last) * 0.32; last = p;
          cry.mat.opacity = 1 - p; cry.cMat.opacity = 1 - p; cry.mesh.scale.multiplyScalar(1.03);
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); grp._clean(); }
    },

    /* Rayon prismatique : grand cristal central en lévitation qui réfracte un faisceau blanc en éventail arc-en-ciel */
    special: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        const a = H.mouthP(u), b = H.wp(t, 1.2);
        const mid = new THREE.Vector3().lerpVectors(a, b, 0.45).add(new THREE.Vector3(0, 1.2, 0));
        await H.faceTo(u, H.upos(t));
        await H.pose(u, { b: -0.35 }, 200);
        const prism = makeCrystal(grp, mid, 0.65, 1.35, 0xffffff, 0.92);
        await H.tw(240, p => {
          prism.mesh.scale.set(0.65 * p, 1.35 * p, 0.65 * p);
          prism.mesh.rotation.y = p * 4;
        }, H.easeOut);
        H.jaw(u, 1);
        // Faisceau blanc pur vers le prisme
        const inBeam = makeBeam(grp, a, mid, 0.28, 0xffffff, 0.95);
        // Réfraction arc-en-ciel vers la cible principale et tous les autres ennemis
        const outBeams = [];
        const targets = [t, ...fs.filter(x => x !== t)];
        targets.forEach((f, idx) => {
          const fp = H.wp(f, 1.15);
          const count = idx === 0 ? 3 : 1;
          for (let j = 0; j < count; j++) {
            const col = RAINBOW[(idx * 2 + j) % RAINBOW.length];
            const off = idx === 0 ? new THREE.Vector3((j - 1) * 0.25, (j - 1) * 0.2, 0) : new THREE.Vector3();
            outBeams.push(makeBeam(grp, mid, fp.clone().add(off), idx === 0 ? 0.24 : 0.16, col, 0.9));
          }
        });
        doHit();
        H.flash('#e8d6ff77');
        H.shake(420);
        fs.forEach(f => H.hopU(f, f === t ? 1.2 : 0.75, 380));
        flashLight(mid, '#8ff0ff', 4.5, 440);
        const spk = spawnSparkles(grp, b, n2(16, 26), RAINBOW, { star: 1, spread: 3.2, up: 3.8 });
        let last = 0;
        await H.tw(540, p => {
          const dt = (p - last) * 0.54; last = p;
          prism.mesh.rotation.y += dt * 7;
          prism.mat.opacity = 0.92 * (1 - p); prism.cMat.opacity = 1 - p;
          inBeam.outerMat.opacity = 0.65 * (1 - p); inBeam.coreMat.opacity = 1 - p;
          outBeams.forEach(ob => { ob.outerMat.opacity = 0.65 * (1 - p); ob.coreMat.opacity = 0.95 * (1 - p); });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.jaw(u, 0); H.pose(u, { b: 0 }, 140); grp._clean(); }
    },

    /* Réfraction Chromatique (special2) : 6 miroirs de cristal autour de l'arène croisant des lasers arc-en-ciel */
    special2: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u), ctr = zone(fs);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, ctr);
        await H.pose(u, { b: -0.35, r: -0.9, l: -0.9 }, 220);
        const mirrors = [];
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const P = new THREE.Vector3(ctr.x + Math.cos(a) * 4.4, 2.6, ctr.z + Math.sin(a) * 3.8);
          mirrors.push({ c: makeCrystal(grp, P, 0.45, 1.05, RAINBOW[i], 0), pos: P, col: RAINBOW[i] });
        }
        await H.tw(320, p => {
          mirrors.forEach((m, i) => {
            m.c.mat.opacity = p * 0.92; m.c.cMat.opacity = p;
            m.c.mesh.rotation.y = p * 5 + i;
          });
        }, H.easeOut);
        // Toile géométrique de lasers croisés sur les ennemis
        const beams = [];
        mirrors.forEach((m, i) => {
          const next = mirrors[(i + 2) % 6];
          beams.push(makeBeam(grp, m.pos, next.pos, 0.14, m.col, 0.85));
          const f = fs[i % fs.length];
          if (f) beams.push(makeBeam(grp, m.pos, H.wp(f, 1.1), 0.22, m.col, 0.92));
        });
        doHit();
        H.flash('#d8f4ff88');
        H.shake(480);
        fs.forEach(f => H.hopU(f, 1.1, 400));
        flashLight(ctr, '#ff6ad5', 4.5, 480);
        const ring = makeRing(grp, ctr, 0.6, 0.14, 0x5be0ff, 0.95);
        const spk = spawnSparkles(grp, ctr.clone().setY(1.4), n2(18, 30), RAINBOW, { star: 1, spread: 4.0, up: 4.2 });
        let last = 0;
        await H.tw(580, p => {
          const dt = (p - last) * 0.58; last = p;
          mirrors.forEach(m => { m.c.mat.opacity = 0.92 * (1 - p); m.c.cMat.opacity = 1 - p; m.c.mesh.rotation.y += dt * 6; });
          beams.forEach(bm => { bm.outerMat.opacity = 0.6 * (1 - p); bm.coreMat.opacity = 0.92 * (1 - p); });
          ring.mesh.scale.setScalar(1 + p * 9); ring.mat.opacity = 1 - p;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    },

    /* Spectre total (ult) : prisme géant céleste + cascade de 7 colonnes spectrales + pluie de diamants */
    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u), ctr = zone(fs);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, ctr);
        u.m.fly = 1;
        H.pose(u, { b: -0.45, r: -1.2, l: -1.2 }, 360);
        const giantPrism = makeCrystal(grp, new THREE.Vector3(ctr.x, 4.8, ctr.z), 1.25, 2.2, 0xffffff, 0);
        const orbiters = RAINBOW.map((col, i) => ({
          c: makeCrystal(grp, ctr.clone().setY(4.2), 0.35, 0.85, col, 0.9),
          a0: (i / RAINBOW.length) * Math.PI * 2,
          col
        }));
        const disc = makeGroundDisc(grp, ctr, 5.4, 0xc9a8f0, texMandala(), 0);
        await H.tw(520, p => {
          u.m.inner.position.y = p * 3.4;
          giantPrism.mat.opacity = p * 0.92; giantPrism.cMat.opacity = p;
          giantPrism.mesh.rotation.y = p * 6;
          orbiters.forEach(o => {
            const a = o.a0 + p * 5.2;
            o.c.mesh.position.set(ctr.x + Math.cos(a) * 3.2, 4.2 + Math.sin(a * 2) * 0.55, ctr.z + Math.sin(a) * 2.8);
            o.c.mesh.rotation.y = -a * 2;
          });
          disc.mat.opacity = p * 0.88; disc.mesh.rotation.z = p * 3.2;
        }, H.easeOut);

        H.jaw(u, 1);
        const pils = fs.map((f, i) => makePillar(grp, sol(f), 0.82, 11.5, RAINBOW[i % RAINBOW.length], 0.85));
        const specBeams = orbiters.map((o, i) => makeBeam(grp, giantPrism.mesh.position, new THREE.Vector3(ctr.x + Math.cos(o.a0) * 3.8, 0.1, ctr.z + Math.sin(o.a0) * 3.2), 0.24, o.col, 0.9));
        const bigWave = makeRing(grp, ctr, 0.8, 0.18, 0x8ff0ff, 1);
        doHit();
        H.flash('#ffffff99');
        H.shake(820);
        fs.forEach(f => H.hopU(f, 1.3, 500));
        flashLight(ctr, '#8ff0ff', 6.0, 640);
        const spk = spawnSparkles(grp, ctr.clone().setY(1.8), n2(24, 40), RAINBOW, { star: 1, spread: 5.0, up: 5.5 });
        let last = 0;
        await H.tw(780, p => {
          const dt = (p - last) * 0.78; last = p;
          u.m.inner.position.y = (1 - Math.min(1, p * 1.4)) * 4.4;
          giantPrism.mesh.rotation.y += dt * 8;
          giantPrism.mat.opacity = 0.92 * (1 - p); giantPrism.cMat.opacity = 1 - p;
          orbiters.forEach(o => { o.c.mat.opacity = 0.9 * (1 - p); o.c.cMat.opacity = 1 - p; });
          pils.forEach(pl => { pl.m1.opacity = 0.85 * (1 - p); pl.m2.opacity = 0.95 * (1 - p); pl.holder.scale.set(1 + p * 0.9, 1, 1 + p * 0.9); });
          specBeams.forEach(bm => { bm.outerMat.opacity = 0.65 * (1 - p); bm.coreMat.opacity = 0.9 * (1 - p); });
          bigWave.mesh.scale.setScalar(1 + p * 12); bigWave.mat.opacity = 1 - p;
          disc.mat.opacity = 0.88 * (1 - p); disc.mesh.rotation.z += dt * 3;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.jaw(u, 0); u.m.fly = 0; u.m.inner.position.set(0, 0, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
  };

  /* ==================== 6. AURORE (Dragon de l'aube — Soutien) ==================== */
  function makeAuroraCurtain(grp, ctr, col1, col2) {
    const geo = new THREE.PlaneGeometry(9.5, 4.2, 20, 4);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uT: { value: 0 },
        uA: { value: 0 },
        uC1: { value: new THREE.Color(col1) },
        uC2: { value: new THREE.Color(col2) }
      },
      vertexShader: `
        uniform float uT;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.z += sin(uv.x * 8.0 + uT * 3.5) * 0.9;
          p.y += cos(uv.x * 5.0 - uT * 2.5) * 0.25;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        uniform float uT, uA;
        uniform vec3 uC1, uC2;
        varying vec2 vUv;
        void main() {
          float edgeX = sin(vUv.x * 3.14159);
          float edgeY = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
          float rib = 0.55 + 0.45 * sin(vUv.x * 26.0 + uT * 4.0);
          vec3 col = mix(uC1, uC2, vUv.y);
          float a = edgeX * edgeY * rib * uA;
          if (a < 0.01) discard;
          gl_FragColor = vec4(col * 1.25, a);
        }`
    });
    const mesh = grp._track(new THREE.Mesh(geo, mat));
    mesh.position.set(ctr.x, 3.6, ctr.z - 1.2);
    grp.add(mesh);
    return { mesh, mat };
  }

  REG.aurore = {
    /* Rayon du matin : ruban d'aube rose-or */
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        const a = H.mouthP(u), b = H.wp(t, 1.15);
        const orb = makeStarSprite(grp, a, 1.5, 0xffc9a0, 1);
        await H.tw(290, p => {
          orb.sp.position.lerpVectors(a, b, p);
          orb.sp.position.y += Math.sin(p * Math.PI) * 0.65;
        }, H.lin);
        doHit();
        flashLight(b, '#ffc9a0', 2.8, 260);
        const spk = spawnSparkles(grp, b, n2(10, 16), [0xff9ec4, 0xffd166, 0xfff4e0], { star: 1, spread: 2.0, up: 2.8, sway: 1.5 });
        let last = 0;
        await H.tw(320, p => {
          const dt = (p - last) * 0.32; last = p;
          orb.mat.opacity = 1 - p;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); grp._clean(); }
    },

    /* Aube (SOUTIEN PUR) : rideaux d'aurore boréale rose-or ondulants + plumes d'aube sur les alliés */
    special: async (u, t, ap) => {
      const grp = makeGroup();
      const als = H.allies(u), ctr = zone(als);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.pose(u, { b: -0.35, r: -0.9, l: -0.9 }, 240);
        const c1 = makeAuroraCurtain(grp, ctr, '#ff9ec4', '#ffd166');
        const c2 = makeAuroraCurtain(grp, ctr.clone().add(new THREE.Vector3(0, 0.5, 1.4)), '#ffc9a0', '#fff4e0');
        c2.mesh.rotation.y = 0.25;
        await H.tw(320, p => {
          c1.mat.uniforms.uT.value = p * 2; c1.mat.uniforms.uA.value = p * 0.85;
          c2.mat.uniforms.uT.value = p * 2 + 1; c2.mat.uniforms.uA.value = p * 0.65;
        }, H.easeOut);
        doHit();
        flashLight(ctr, '#ffd166', 4.0, 520);
        const rings = als.map(a => makeRing(grp, sol(a), 1.1, 0.08, 0xffd166, 0.9));
        const spk = spawnSparkles(grp, ctr.clone().setY(1.2), n2(16, 28), [0xff9ec4, 0xffd166, 0xfff4e0], { star: 1, spread: 4.5, up: 3.4, grav: -0.6, sway: 1.8 });
        let last = 0;
        await H.tw(720, p => {
          const dt = (p - last) * 0.72; last = p;
          c1.mat.uniforms.uT.value += dt * 3; c1.mat.uniforms.uA.value = 0.85 * (1 - p);
          c2.mat.uniforms.uT.value += dt * 3; c2.mat.uniforms.uA.value = 0.65 * (1 - p);
          rings.forEach(r => { r.mesh.position.y = 0.1 + p * 2.4; r.mat.opacity = 0.9 * (1 - p); r.mesh.scale.setScalar(1 + p * 0.6); });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    },

    /* Zénith (SOUTIEN PUR ultime) : lever de soleil majestueux au zénith + grands voiles d'aurore + mandala d'or */
    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const als = H.allies(u), ctr = zone(als);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.pose(u, { b: -0.45, r: -1.15, l: -1.15 }, 320);
        const sunGeo = new THREE.SphereGeometry(1.4, 20, 14);
        const sunMat = addMat(0xfff0b0, 0.95);
        const sun = grp._track(new THREE.Mesh(sunGeo, sunMat));
        sun.position.set(ctr.x, 1.0, ctr.z - 2.6);
        grp.add(sun);
        const sunHalo = makeStarSprite(grp, sun.position.clone(), 5.5, 0xffd166, 0.9);
        const c1 = makeAuroraCurtain(grp, ctr, '#ff9ec4', '#ffd166');
        const c2 = makeAuroraCurtain(grp, ctr.clone().add(new THREE.Vector3(0, 0.6, 1.6)), '#ffd166', '#ffffff');
        const disc = makeGroundDisc(grp, ctr, 5.2, 0xffd166, texMandala(), 0);
        await H.tw(480, p => {
          sun.position.y = 1.0 + p * 3.8;
          sunHalo.sp.position.copy(sun.position);
          sunHalo.sp.scale.setScalar(3.0 + p * 4.5);
          c1.mat.uniforms.uT.value = p * 2.5; c1.mat.uniforms.uA.value = p * 0.9;
          c2.mat.uniforms.uT.value = p * 2.5 + 1.5; c2.mat.uniforms.uA.value = p * 0.75;
          disc.mat.opacity = p * 0.9; disc.mesh.rotation.z = p * 2.0;
        }, H.easeOut);
        doHit();
        H.flash('#fff2d088');
        flashLight(ctr, '#ffd166', 5.5, 640);
        const pils = als.map(a => makePillar(grp, sol(a), 0.8, 7.5, 0xffd166, 0.75));
        const wave = makeRing(grp, ctr, 0.7, 0.16, 0xff9ec4, 1);
        const spk = spawnSparkles(grp, ctr.clone().setY(1.4), n2(22, 36), [0xffd166, 0xff9ec4, 0xffffff], { star: 1, spread: 5.0, up: 4.5, grav: -0.8, sway: 2.0 });
        let last = 0;
        await H.tw(780, p => {
          const dt = (p - last) * 0.78; last = p;
          sunMat.opacity = 0.95 * (1 - p); sunHalo.mat.opacity = 0.9 * (1 - p);
          c1.mat.uniforms.uT.value += dt * 3; c1.mat.uniforms.uA.value = 0.9 * (1 - p);
          c2.mat.uniforms.uT.value += dt * 3; c2.mat.uniforms.uA.value = 0.75 * (1 - p);
          disc.mat.opacity = 0.9 * (1 - p); disc.mesh.rotation.z += dt * 1.5;
          pils.forEach(pl => { pl.m1.opacity = 0.75 * (1 - p); pl.m2.opacity = 0.9 * (1 - p); });
          wave.mesh.scale.setScalar(1 + p * 10); wave.mat.opacity = 1 - p;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
  };

  /* ==================== 7. ASTRAÉ (Étoile vive — Légendaire Meneuse) ==================== */
  REG.astrae = {
    /* Trait d'aube : javelot stellaire ultra-rapide + traînée d'étoiles */
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        const a = H.mouthP(u), b = H.wp(t, 1.15);
        const beam = makeBeam(grp, a, b, 0.22, 0xffd98a, 0.95);
        const star = makeStarSprite(grp, a, 1.8, 0xffffff, 1);
        await H.tw(240, p => {
          star.sp.position.lerpVectors(a, b, p);
          beam.outerMat.opacity = 0.7 * (1 - p * 0.3);
        }, H.easeIn);
        doHit();
        H.shake(200);
        flashLight(b, '#ffd98a', 3.2, 260);
        const spk = spawnSparkles(grp, b, n2(10, 18), [0xffffff, 0xffd98a, 0x5be0ff], { star: 1, spread: 2.2, up: 3.0 });
        let last = 0;
        await H.tw(300, p => {
          const dt = (p - last) * 0.3; last = p;
          beam.outerMat.opacity = 0.5 * (1 - p); beam.coreMat.opacity = 1 - p;
          star.mat.opacity = 1 - p; star.sp.scale.setScalar(1.8 + p * 1.5);
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); grp._clean(); }
    },

    /* Constellation : 7 étoiles reliées par des lignes d'or tracées dans le ciel qui font pleuvoir des rayons stellaires */
    special: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u), als = H.allies(u), ctr = zone(fs);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, ctr);
        await H.pose(u, { b: -0.4, r: -1.0, l: -1.0 }, 240);
        // 7 étoiles de la constellation en arc céleste
        const coords = [
          [-3.4, 3.8, -1.0], [-1.9, 4.7, 0.3], [-0.3, 4.2, -0.5], [1.1, 5.0, 0.6],
          [2.5, 4.5, -0.2], [3.3, 3.6, 0.8], [0.4, 3.4, 1.1]
        ].map(([x, y, z]) => new THREE.Vector3(ctr.x + x, y, ctr.z + z));
        const stars = coords.map(p => makeStarSprite(grp, p, 0.1, 0xfff1c2, 1));
        const links = [];
        for (let i = 0; i < coords.length - 1; i++) {
          links.push(makeBeam(grp, coords[i], coords[i + 1], 0.06, 0xffd98a, 0));
        }
        await H.tw(380, p => {
          stars.forEach((st, i) => {
            const q = Math.max(0, Math.min(1, (p - i * 0.08) * 2.6));
            st.sp.scale.setScalar(0.1 + q * 1.9);
          });
          links.forEach((lk, i) => {
            const q = Math.max(0, Math.min(1, (p - i * 0.09) * 2.4));
            lk.outerMat.opacity = q * 0.65; lk.coreMat.opacity = q * 0.9;
          });
        }, H.easeOut);
        // Pluie de rayons stellaires de la constellation vers chaque ennemi
        const rays = fs.map((f, i) => makeBeam(grp, coords[i % coords.length], H.wp(f, 1.0), 0.28, i % 2 ? 0x5be0ff : 0xffd98a, 0.95));
        const allyCrowns = als.map(a => makeRing(grp, H.wp(a, 2.2), 0.85, 0.06, 0xffd98a, 0.9));
        doHit();
        H.flash('#fff6d688');
        H.shake(480);
        fs.forEach(f => H.hopU(f, 1.15, 420));
        flashLight(ctr, '#ffd98a', 4.8, 480);
        const spk = spawnSparkles(grp, ctr.clone().setY(1.4), n2(16, 28), [0xffffff, 0xffd98a, 0x5be0ff], { star: 1, spread: 4.2, up: 4.4 });
        let last = 0;
        await H.tw(600, p => {
          const dt = (p - last) * 0.6; last = p;
          stars.forEach(st => st.mat.opacity = 1 - p);
          links.forEach(lk => { lk.outerMat.opacity = 0.65 * (1 - p); lk.coreMat.opacity = 0.9 * (1 - p); });
          rays.forEach(ry => { ry.outerMat.opacity = 0.7 * (1 - p); ry.coreMat.opacity = 0.95 * (1 - p); });
          allyCrowns.forEach(cr => { cr.mat.opacity = 0.9 * (1 - p); cr.mesh.rotation.z += dt * 4; });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    },

    /* Supernova : implosion stellaire puis détonation cosmique + colonnes blanches-cyan + vague de soin alliée */
    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u), als = H.allies(u), ctr = zone(fs);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, ctr);
        u.m.fly = 1;
        H.pose(u, { b: -0.5, r: -1.25, l: -1.25 }, 380);
        const novaPos = new THREE.Vector3(ctr.x, 4.4, ctr.z);
        const coreGeo = new THREE.SphereGeometry(1.0, 20, 16);
        const coreMat = addMat(0xffffff, 0.98);
        const core = grp._track(new THREE.Mesh(coreGeo, coreMat));
        core.position.copy(novaPos);
        grp.add(core);
        const halo = makeStarSprite(grp, novaPos, 2.0, 0x5be0ff, 0.95);
        // Implosion (l'étoile se contracte juste avant d'exploser)
        await H.tw(540, p => {
          u.m.inner.position.y = p * 4.8;
          const sc = p < 0.75 ? 0.3 + p * 2.2 : 1.95 - (p - 0.75) * 6.2;
          core.scale.setScalar(Math.max(0.25, sc));
          halo.sp.scale.setScalar(Math.max(0.8, sc * 3.5));
        }, H.easeIn);
        // EXPLOSION SUPERNOVA !
        doHit();
        H.flash('#ffffffbb');
        H.shake(920);
        fs.forEach(f => H.hopU(f, 1.35, 520));
        flashLight(novaPos, '#5be0ff', 6.5, 680);
        const cross = makeStarSprite(grp, novaPos, 11.5, 0xfff1c2, 1);
        const wave1 = makeRing(grp, novaPos, 0.8, 0.22, 0x5be0ff, 1, true);
        const wave2 = makeRing(grp, novaPos, 0.8, 0.18, 0xffd98a, 1, false);
        const pils = fs.map(f => makePillar(grp, sol(f), 0.9, 12.5, 0x5be0ff, 0.88));
        const allyHeal = als.map(a => makePillar(grp, sol(a), 0.75, 5.5, 0xffd98a, 0.65));
        const spk = spawnSparkles(grp, novaPos, n2(26, 44), [0xffffff, 0xffd98a, 0x5be0ff], { star: 1, spread: 6.2, up: 4.0, grav: 1.8 });
        let last = 0;
        await H.tw(840, p => {
          const dt = (p - last) * 0.84; last = p;
          u.m.inner.position.y = (1 - Math.min(1, p * 1.4)) * 4.8;
          core.scale.setScalar(0.3 + p * 5.2); coreMat.opacity = Math.max(0, 1 - p * 1.6);
          halo.mat.opacity = 0.95 * (1 - p);
          cross.sp.scale.setScalar(11.5 * (1 - p * 0.35)); cross.mat.opacity = 1 - p;
          wave1.mesh.scale.setScalar(1 + p * 14); wave1.mat.opacity = 1 - p;
          wave2.mesh.scale.setScalar(1 + p * 12); wave2.mat.opacity = 1 - p; wave2.mesh.rotation.y += dt * 3;
          pils.forEach(pl => { pl.m1.opacity = 0.88 * (1 - p); pl.m2.opacity = 0.95 * (1 - p); });
          allyHeal.forEach(pl => { pl.m1.opacity = 0.65 * (1 - p); pl.m2.opacity = 0.75 * (1 - p); });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); u.m.fly = 0; u.m.inner.position.set(0, 0, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
  };

  /* ==================== 8. CLAIRON (Dragonnet héraut — drag2) ==================== */
  REG.clairon = {
    /* Note claire : anneau sonore doré projeté comme un boomerang acoustique */
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        const a = H.mouthP(u), b = H.wp(t, 1.1);
        const r1 = makeRing(grp, a, 0.45, 0.08, 0xffd97a, 0.95, false);
        r1.mesh.lookAt(b);
        await H.tw(280, p => {
          r1.mesh.position.lerpVectors(a, b, p);
          r1.mesh.scale.setScalar(0.8 + p * 1.4);
        }, H.lin);
        doHit();
        H.shake(170);
        flashLight(b, '#ffd97a', 2.8, 260);
        const spk = spawnSparkles(grp, b, n2(8, 14), [0xffd97a, 0xffffff, 0x5be0ff], { star: 1, spread: 2.0, up: 2.6 });
        let last = 0;
        await H.tw(300, p => {
          const dt = (p - last) * 0.3; last = p;
          r1.mesh.scale.setScalar(2.2 + p * 2.5); r1.mat.opacity = 1 - p;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); grp._clean(); }
    },

    /* Sonnerie (SOUTIEN PUR) : 3 grands anneaux sonores dorés en cône + halo de charge sur l'allié le plus fort */
    special: async (u, t, ap) => {
      const grp = makeGroup();
      const others = H.allies(u).filter(a => a !== u && !a.dead).sort((a, b) => b.atk - a.atk);
      const hero = others[0] || u;
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.pose(u, { b: -0.45 }, 220);
        H.jaw(u, 1);
        const mouth = H.mouthP(u);
        const sonic = [0, 1, 2].map(i => makeRing(grp, mouth.clone().add(new THREE.Vector3(0, i * 0.4, 0)), 0.5, 0.09, i % 2 ? 0xffffff : 0xffd97a, 0.95, true));
        await H.tw(320, p => {
          sonic.forEach((rg, i) => {
            const q = Math.max(0, Math.min(1, p * 1.4 - i * 0.2));
            rg.mesh.position.y = mouth.y + q * 3.8;
            rg.mesh.scale.setScalar(0.6 + q * 4.2);
            rg.mat.opacity = (1 - q) * 0.95;
          });
        }, H.easeOut);
        doHit();
        flashLight(H.wp(hero, 1.4), '#ffd97a', 4.2, 460);
        const pil = makePillar(grp, sol(hero), 0.85, 8.5, 0xffd97a, 0.8);
        const hRing = makeRing(grp, sol(hero), 0.4, 0.12, 0xffffff, 1);
        const spk = spawnSparkles(grp, H.wp(hero, 1.2), n2(14, 24), [0xffd97a, 0xffffff, 0x5be0ff], { star: 1, spread: 2.8, up: 4.0, grav: -0.5 });
        let last = 0;
        await H.tw(580, p => {
          const dt = (p - last) * 0.58; last = p;
          pil.m1.opacity = 0.8 * (1 - p); pil.m2.opacity = 0.9 * (1 - p);
          hRing.mesh.scale.setScalar(1 + p * 6.5); hRing.mat.opacity = 1 - p;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.jaw(u, 0); H.pose(u, { b: 0 }, 140); grp._clean(); }
    },

    /* Fanfare (ult) : onde de choc sonore en 5 anneaux dorés géants qui balayent le camp ennemi + bannières alliées */
    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u), als = H.allies(u), ctr = zone(fs);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, ctr);
        await H.pose(u, { b: -0.45, r: -1.0, l: -1.0 }, 280);
        H.jaw(u, 1);
        const a = H.mouthP(u), b = ctr.clone().setY(1.4);
        const waves = [0, 1, 2, 3, 4].map(i => {
          const r = makeRing(grp, a, 0.55 + i * 0.12, 0.1, i % 2 ? 0xffffff : 0xffd97a, 0.95, false);
          r.mesh.lookAt(b);
          return r;
        });
        await H.tw(420, p => {
          waves.forEach((w, i) => {
            const q = Math.max(0, Math.min(1, p * 1.35 - i * 0.08));
            w.mesh.position.lerpVectors(a, b, q);
            w.mesh.scale.setScalar(0.8 + q * 4.8);
          });
        }, H.easeOut);
        doHit();
        H.flash('#fff2b088');
        H.shake(640);
        fs.forEach(f => H.hopU(f, 1.15, 440));
        flashLight(ctr, '#ffd97a', 5.2, 540);
        const bigRing = makeRing(grp, ctr, 0.7, 0.18, 0xffd97a, 1);
        const aPils = als.map(al => makePillar(grp, sol(al), 0.7, 6.2, 0xffd97a, 0.65));
        const spk = spawnSparkles(grp, b, n2(18, 30), [0xffd97a, 0xffffff, 0x5be0ff], { star: 1, spread: 4.5, up: 4.5 });
        let last = 0;
        await H.tw(660, p => {
          const dt = (p - last) * 0.66; last = p;
          waves.forEach(w => { w.mat.opacity = 0.95 * (1 - p); w.mesh.scale.multiplyScalar(1.015); });
          bigRing.mesh.scale.setScalar(1 + p * 11); bigRing.mat.opacity = 1 - p;
          aPils.forEach(pl => { pl.m1.opacity = 0.65 * (1 - p); pl.m2.opacity = 0.8 * (1 - p); });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.jaw(u, 0); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
  };

  /* ==================== 9. GNOMON (Dragon cadran solaire — drag2) ==================== */
  function makeClockHands(grp, ctr, r, col) {
    const holder = new THREE.Group();
    holder.position.set(ctr.x, 0.14, ctr.z);
    const gLong = new THREE.BoxGeometry(0.18, 0.05, r * 0.88);
    gLong.translate(0, 0, -r * 0.44);
    const mLong = addMat(0xffffff, 0.95);
    const hLong = grp._track(new THREE.Mesh(gLong, mLong));

    const gShort = new THREE.BoxGeometry(0.24, 0.05, r * 0.58);
    gShort.translate(0, 0, -r * 0.29);
    const mShort = addMat(col, 0.95);
    const hShort = grp._track(new THREE.Mesh(gShort, mShort));

    holder.add(hLong, hShort);
    grp.add(holder);
    return { holder, hLong, hShort, mLong, mShort };
  }

  REG.gnomon = {
    /* Rayon oblique : aiguille dorée de cadran solaire qui tranche la cible */
    basic: async (u, t, ap) => {
      const grp = makeGroup();
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.faceTo(u, H.upos(t));
        const a = H.mouthP(u), b = H.wp(t, 1.15);
        const beam = makeBeam(grp, a, b, 0.2, 0xffd166, 0.92);
        const disc = makeGroundDisc(grp, sol(t), 1.6, 0x5be0ff, texSundial(), 0.85);
        await H.tw(260, p => {
          disc.mesh.rotation.z = p * 4;
          disc.mesh.scale.setScalar(0.4 + p * 0.8);
        }, H.easeOut);
        doHit();
        H.shake(180);
        flashLight(b, '#ffd166', 2.8, 260);
        const spk = spawnSparkles(grp, b, n2(10, 16), [0xffd166, 0x5be0ff, 0xffffff], { star: 1, spread: 2.0, up: 2.8 });
        let last = 0;
        await H.tw(320, p => {
          const dt = (p - last) * 0.32; last = p;
          beam.outerMat.opacity = 0.6 * (1 - p); beam.coreMat.opacity = 1 - p;
          disc.mat.opacity = 0.85 * (1 - p); disc.mesh.rotation.z += dt * 3;
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); grp._clean(); }
    },

    /* Heure juste (SOUTIEN PUR) : cadran solaire géant sous le camp allié, aiguilles tournant à l'envers */
    special: async (u, t, ap) => {
      const grp = makeGroup();
      const als = H.allies(u), ctr = zone(als);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.pose(u, { b: -0.35, r: -0.85, l: -0.85 }, 220);
        const dial = makeGroundDisc(grp, ctr, 4.4, 0xffd166, texSundial(), 0);
        const hands = makeClockHands(grp, ctr, 4.1, 0x5be0ff);
        await H.tw(380, p => {
          dial.mat.opacity = p * 0.92;
          hands.hLong.rotation.y = p * Math.PI * 3.5; // rembobinage inverse !
          hands.hShort.rotation.y = p * Math.PI * 1.2;
        }, H.easeOut);
        doHit();
        flashLight(ctr, '#5be0ff', 4.0, 500);
        const pils = als.map(a => makePillar(grp, sol(a), 0.72, 6.2, 0x5be0ff, 0.65));
        const spk = spawnSparkles(grp, ctr.clone().setY(1.0), n2(16, 26), [0xffd166, 0x5be0ff, 0xffffff], { star: 1, spread: 4.2, up: 3.6, grav: -0.8 });
        let last = 0;
        await H.tw(640, p => {
          const dt = (p - last) * 0.64; last = p;
          hands.hLong.rotation.y += dt * 4;
          dial.mat.opacity = 0.92 * (1 - p);
          hands.mLong.opacity = 0.95 * (1 - p); hands.mShort.opacity = 0.95 * (1 - p);
          pils.forEach(pl => { pl.m1.opacity = 0.65 * (1 - p); pl.m2.opacity = 0.8 * (1 - p); });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    },

    /* Midi juste (ult) : immense cadran solaire sur toute l'arène, aiguilles rejoignant Midi dans un flash zénithal */
    ult: async (u, t, ap) => {
      const grp = makeGroup();
      const fs = H.foes(u), als = H.allies(u);
      const ctr = new THREE.Vector3(0, 0.06, 0);
      const ctrF = zone(fs);
      let hit = false; const doHit = () => { if (!hit) { hit = true; ap(); } };
      try {
        await H.pose(u, { b: -0.45, r: -1.15, l: -1.15 }, 320);
        const dial = makeGroundDisc(grp, ctr, 7.6, 0xffd166, texSundial(), 0);
        const hands = makeClockHands(grp, ctr, 7.2, 0x5be0ff);
        hands.hLong.rotation.y = Math.PI * 1.4;
        hands.hShort.rotation.y = -Math.PI * 0.7;
        // Les deux aiguilles convergent exactement vers 0 (MIDI JUSTE !)
        await H.tw(540, p => {
          dial.mat.opacity = p * 0.95;
          const ease = 1 - Math.pow(1 - p, 2.5);
          hands.hLong.rotation.y = Math.PI * 1.4 * (1 - ease);
          hands.hShort.rotation.y = -Math.PI * 0.7 * (1 - ease);
        }, H.lin);
        // MIDI JUSTE : grand pilier zénithal + rembobinage temporel sur les alliés
        doHit();
        H.flash('#fff8d099');
        H.shake(760);
        fs.forEach(f => H.hopU(f, 1.2, 460));
        flashLight(ctrF, '#ffd166', 5.8, 620);
        const fPils = fs.map(f => makePillar(grp, sol(f), 0.85, 12.5, 0xffd166, 0.88));
        const aPils = als.map(a => makePillar(grp, sol(a), 0.75, 7.0, 0x5be0ff, 0.7));
        const wave = makeRing(grp, ctr, 1.0, 0.2, 0xffd166, 1);
        const spk = spawnSparkles(grp, ctrF.clone().setY(1.4), n2(22, 36), [0xffd166, 0x5be0ff, 0xffffff], { star: 1, spread: 5.2, up: 4.8 });
        let last = 0;
        await H.tw(780, p => {
          const dt = (p - last) * 0.78; last = p;
          dial.mat.opacity = 0.95 * (1 - p);
          hands.mLong.opacity = 0.95 * (1 - p); hands.mShort.opacity = 0.95 * (1 - p);
          wave.mesh.scale.setScalar(1 + p * 10); wave.mat.opacity = 1 - p;
          fPils.forEach(pl => { pl.m1.opacity = 0.88 * (1 - p); pl.m2.opacity = 0.95 * (1 - p); });
          aPils.forEach(pl => { pl.m1.opacity = 0.7 * (1 - p); pl.m2.opacity = 0.85 * (1 - p); });
          spk.step(dt, p);
        }, H.easeOut);
      } finally { doHit(); H.pose(u, { b: 0, r: 0, l: 0 }, 150); grp._clean(); }
    }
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
          return spec[k](u, t, ap);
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
        'shake', 'flash', 'hopU', 'ANIM', 'SIG', 'A', 'U', 'melee'
      ];
      for (const n of noms) { try { H[n] = ev(n); } catch (e) {} }
      for (const n of ['tw', 'lin', 'faceTo', 'pose', 'jaw', 'upos', 'wp', 'mouthP', 'foes', 'allies', 'ANIM']) {
        if (!H[n]) throw new Error('LumiereMoteur pont manquant: ' + n);
      }
      ok = true;
      for (const id in REG) install(id);

      // Intercepte Cine.pick pour les 9 dragons Lumière (special, special2, ult)
      if (window.Cine && Cine.pick) {
        const p0 = Cine.pick;
        Cine.pick = function (u, k, ab) {
          const cf = p0.apply(this, arguments);
          try {
            const id = u && u.tpl && u.tpl.id;
            const spec = id && REG[id];
            if (spec && (k === 'special' || k === 'special2' || k === 'ult') && spec[k] && u.m && ab && actif(id) && !(u.giant || u.boss || u.tpl.boss)) {
              const fn = (a, b, ap) => spec[k](a, b, ap);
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
    get jeu() { return H; }
  };
})();
