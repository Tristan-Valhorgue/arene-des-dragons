/* Arène des Dragons — Animations 3D & Effets du Mode Histoire Coop (« Le Sceau a deux portes »).
   Fichier 100 % autonome, sans dépendance obligatoire : sans lui, le jeu reste inchangé.
   Couvre toutes les priorités du mode histoire :
   - Habillages : habillerSourdine(u), habillerEcho(u), habillerBaillon(u), creerClocheMuette(pos)
   - Sourdine   : sourdineChut(u, targets), sourdineAspirerVoix(u, target), sourdineDedoubler(u), sourdineFormeDeployee(u)
   - Ch. 1      : sireBaillonFrappe(u, target), clocheMuetteOnde(bellOrPos, targets)
   - Clairon    : claironPancarte(u, texte, dureeMs)  // ex. "JE SUIS CALME."
   - Final Coop : rugissementDeuxVoix(dragonHaut, dragonBas, boss)
   - Boss Échos : echoCarapaxPlaques(u, target), echoHydreMorsure(u, targets),
                  echoWendigoPicGivre(u, target), echoVulcanorEnclume(u, targets)
*/
(() => {
  'use strict';
  let _ctx = null;
  function init(ctx) { _ctx = ctx; }

  const T = () => window.THREE;
  const fxRoot = () => (_ctx && _ctx.T3 && _ctx.T3.fx) || null;
  const sfx = id => { if (window.HistoireCoopSon) HistoireCoopSon.sfx(id); };
  const shake = amt => { if (_ctx && _ctx.T3) _ctx.T3.shake = Math.max(_ctx.T3.shake || 0, amt); };

  function posOf(u, yOff = 1.4) {
    const TH = T();
    if (!TH) return null;
    if (!u) return new TH.Vector3(0, yOff, 0);
    if (u.isVector3) return u.clone();
    if (Array.isArray(u)) return new TH.Vector3(u[0], (u[1] || 0) + yOff, u[2]);
    if (u.m && u.m.outer) {
      const p = new TH.Vector3();
      u.m.outer.getWorldPosition(p);
      p.y += yOff * (u.m.size || 1);
      return p;
    }
    if (u.position) return u.position.clone().add(new TH.Vector3(0, yOff, 0));
    return new TH.Vector3(0, yOff, 0);
  }

  function mouthOf(u) {
    const TH = T();
    if (u && u.m && u.m.sn) {
      const p = new TH.Vector3();
      u.m.sn.getWorldPosition(p);
      return p;
    }
    return posOf(u, 1.9);
  }

  function animate(durMs, onStep, onDone) {
    return new Promise(resolve => {
      const t0 = performance.now();
      const tick = now => {
        const p = Math.min(1, (now - t0) / Math.max(1, durMs));
        try { onStep(p, (now - t0) / 1000); } catch (e) {}
        if (p < 1) requestAnimationFrame(tick);
        else {
          try { if (onDone) onDone(); } catch (e) {}
          resolve();
        }
      };
      requestAnimationFrame(tick);
    });
  }

  function cleanObj(o) {
    if (!o) return;
    if (o.parent) o.parent.remove(o);
    o.traverse && o.traverse(c => {
      if (c.geometry) c.geometry.dispose();
      if (c.material) {
        const ms = Array.isArray(c.material) ? c.material : [c.material];
        ms.forEach(m => { if (m.map && m.map._coopTmp) m.map.dispose(); m.dispose(); });
      }
    });
  }

  /* ---------- HELPER : BOCAL DE VOIX 3D (verre + bouchon liège + orbe lumineux) ---------- */
  function creerBocal(colHex = '#ffd166', scale = 1) {
    const TH = T(), g = new TH.Group();
    const glass = new TH.Mesh(
      new TH.CylinderGeometry(0.24, 0.22, 0.56, 14),
      new TH.MeshStandardMaterial({ color: '#d8e6f2', roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.42 })
    );
    const neck = new TH.Mesh(
      new TH.CylinderGeometry(0.15, 0.18, 0.12, 12),
      new TH.MeshStandardMaterial({ color: '#d8e6f2', roughness: 0.15, transparent: true, opacity: 0.52 })
    );
    neck.position.y = 0.32;
    const cork = new TH.Mesh(
      new TH.CylinderGeometry(0.14, 0.11, 0.14, 10),
      new TH.MeshStandardMaterial({ color: '#8a5e38', roughness: 0.9 })
    );
    cork.position.y = 0.40;
    const orb = new TH.Mesh(
      new TH.OctahedronGeometry(0.14, 1),
      new TH.MeshBasicMaterial({ color: colHex, toneMapped: false })
    );
    g.add(glass, neck, cork, orb);
    g.userData.orb = orb;
    g.userData.cork = cork;
    g.scale.setScalar(scale);
    return g;
  }

  /* ==================== 1. HABILLAGES DES MODÈLES EXISTANTS ==================== */
  function desaturerUnite(u, tint = '#8a8c98', scaleMul = 1) {
    const TH = T();
    if (!TH || !u || !u.m || !u.m.outer) return;
    if (scaleMul !== 1) u.m.outer.scale.multiplyScalar(scaleMul);
    const tc = new TH.Color(tint);
    u.m.outer.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(m => {
        if (m.color) {
          const lum = m.color.r * 0.3 + m.color.g * 0.59 + m.color.b * 0.11;
          m.color.setRGB(lum * tc.r * 1.35, lum * tc.g * 1.35, lum * tc.b * 1.35);
        }
        if (m.emissive) m.emissive.multiplyScalar(0.35);
      });
    });
  }

  function habillerEcho(u) {
    desaturerUnite(u, '#8c909c', 1.04);
    sfx('echo_gris');
  }

  function habillerSourdine(u) {
    const TH = T();
    if (!TH || !u || !u.m || !u.m.outer) return null;
    desaturerUnite(u, '#7c788a', 1.32);
    const orbit = new TH.Group();
    orbit.name = 'sourdine_bocaux';
    const cols = ['#ffd166', '#b87aff', '#7cf0ff', '#ff9466'];
    const jars = [];
    for (let i = 0; i < 4; i++) {
      const j = creerBocal(cols[i], 0.9);
      const a = (i / 4) * Math.PI * 2;
      j.position.set(Math.cos(a) * 1.65, 2.2 + (i % 2) * 0.45, Math.sin(a) * 1.65);
      orbit.add(j);
      jars.push({ j, a, y0: j.position.y });
    }
    u.m.outer.add(orbit);
    u._sourdineOrbit = orbit;
    if (_ctx && _ctx.T3 && _ctx.T3.envAnim) {
      _ctx.T3.envAnim.push(t => {
        if (!orbit.parent) return;
        orbit.rotation.y = t * 0.65;
        jars.forEach((o, i) => { o.j.position.y = o.y0 + Math.sin(t * 2.4 + i) * 0.18; });
      });
    }
    return orbit;
  }

  function habillerBaillon(u) {
    const TH = T();
    if (!TH || !u || !u.m) return null;
    const parent = u.m.head || u.m.outer;
    const gag = new TH.Group();
    const ir = new TH.MeshStandardMaterial({ color: '#3a3844', metalness: 0.78, roughness: 0.34 });
    const bar = new TH.Mesh(new TH.BoxGeometry(0.56, 0.22, 0.32), ir);
    bar.position.set(0, -0.06, 0.24);
    const lock = new TH.Mesh(new TH.OctahedronGeometry(0.11, 0), new TH.MeshBasicMaterial({ color: '#a864ff', toneMapped: false }));
    lock.position.set(0, -0.06, 0.42);
    gag.add(bar, lock);
    parent.add(gag);
    return gag;
  }

  function creerClocheMuette(pos) {
    const TH = T(), root = fxRoot();
    if (!TH || !root) return null;
    const g = new TH.Group();
    const p = posOf(pos, 2.6);
    g.position.copy(p);
    const iron = new TH.MeshStandardMaterial({ color: '#4c4a58', metalness: 0.72, roughness: 0.42 });
    const rim = new TH.MeshStandardMaterial({ color: '#2b2834', metalness: 0.65, roughness: 0.5 });
    const body = new TH.Mesh(new TH.CylinderGeometry(0.32, 0.76, 1.05, 16), iron);
    const lip = new TH.Mesh(new TH.TorusGeometry(0.76, 0.11, 8, 20), rim);
    lip.rotation.x = Math.PI / 2; lip.position.y = -0.52;
    const top = new TH.Mesh(new TH.SphereGeometry(0.32, 12, 8), iron);
    top.position.y = 0.52;
    // Fissure lumineuse muette violette
    const crack = new TH.Mesh(new TH.BoxGeometry(0.05, 0.78, 0.16), new TH.MeshBasicMaterial({ color: '#9c74ff', toneMapped: false }));
    crack.position.set(0, -0.1, 0.52); crack.rotation.z = 0.22;
    g.add(body, lip, top, crack);
    root.add(g);
    if (_ctx && _ctx.T3 && _ctx.T3.envAnim) {
      _ctx.T3.envAnim.push(t => { if (g.parent) g.rotation.z = Math.sin(t * 1.4) * 0.08; });
    }
    return g;
  }

  /* ==================== 2. SOURDINE : « CHUT », BOCAL, DÉDOUBLEMENT ==================== */
  function sourdineChut(caster, targets = []) {
    const TH = T(), root = fxRoot();
    if (!TH || !root) return Promise.resolve();
    sfx('chut');
    const cPos = posOf(caster, 2.1);
    const g = new TH.Group();
    root.add(g);

    // Doigt spectral « Chut » dressé devant le visage
    const fMat = new TH.MeshStandardMaterial({ color: '#d8d4e8', emissive: '#8a74c8', emissiveIntensity: 0.85, roughness: 0.3 });
    const finger = new TH.Mesh(new TH.CylinderGeometry(0.07, 0.09, 0.95, 10), fMat);
    finger.position.copy(cPos).add(new TH.Vector3(0, 0.15, 0.65));
    g.add(finger);

    // Onde de silence gris-argent qui s'étend sur toute l'arène
    const ringMat = new TH.MeshBasicMaterial({ color: '#c4b8e8', transparent: true, opacity: 0.88, side: TH.DoubleSide, toneMapped: false });
    const ring = new TH.Mesh(new TH.RingGeometry(0.6, 1.05, 40), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cPos.x, 0.25, cPos.z);
    g.add(ring);

    // Sceaux de silence sur chaque cible
    const seals = (Array.isArray(targets) ? targets : [targets]).filter(Boolean).map(t => {
      const s = new TH.Mesh(new TH.TorusGeometry(0.45, 0.06, 8, 20), new TH.MeshBasicMaterial({ color: '#b494ff', transparent: true, opacity: 0, toneMapped: false }));
      s.position.copy(mouthOf(t));
      g.add(s);
      return s;
    });

    return animate(1250, p => {
      finger.position.y = cPos.y + 0.15 + Math.sin(p * Math.PI) * 0.35;
      const sc = 0.6 + p * 16.0;
      ring.scale.set(sc, sc, 1);
      ringMat.opacity = 0.88 * (1 - p);
      seals.forEach(s => {
        s.material.opacity = Math.sin(p * Math.PI) * 0.95;
        s.rotation.z = p * 4.0;
      });
    }, () => cleanObj(g));
  }

  function sourdineAspirerVoix(caster, target, opts = {}) {
    const TH = T(), root = fxRoot();
    if (!TH || !root) return Promise.resolve();
    sfx('bocal_aspire');
    const pSrc = mouthOf(target), pDst = posOf(caster, 2.2);
    const col = opts.color || '#ffd166';
    const g = new TH.Group(); root.add(g);

    const jar = creerBocal(col, 1.35);
    jar.position.copy(pDst).lerp(pSrc, 0.35);
    jar.userData.orb.scale.setScalar(0.05);
    g.add(jar);

    // 14 perles sonores dorées aspirées en spirale de la gueule de la cible jusque dans le bocal !
    const beads = [];
    for (let i = 0; i < 14; i++) {
      const b = new TH.Mesh(new TH.SphereGeometry(0.11 + (i % 3) * 0.04, 8, 8), new TH.MeshBasicMaterial({ color: col, toneMapped: false }));
      g.add(b);
      beads.push({ b, off: i / 14 });
    }

    return animate(1350, p => {
      const jp = jar.position;
      beads.forEach(({ b, off }) => {
        const u = Math.max(0, Math.min(1, (p * 1.4 - off * 0.55)));
        b.position.lerpVectors(pSrc, jp, u);
        const ang = u * 10 + off * 6;
        const rad = Math.sin(u * Math.PI) * 0.65;
        b.position.x += Math.cos(ang) * rad;
        b.position.y += Math.sin(ang) * rad;
        b.visible = u > 0 && u < 0.98;
      });
      const fill = Math.max(0.05, Math.min(1.25, (p - 0.15) * 1.6));
      jar.userData.orb.scale.setScalar(fill);
      jar.userData.cork.position.y = p < 0.72 ? 0.68 : 0.40;
      if (p > 0.75) {
        jar.position.lerp(pDst, (p - 0.75) / 0.25);
      }
      jar.rotation.y = p * 3.0;
    }, () => cleanObj(g));
  }

  function sourdineDedoubler(caster) {
    const TH = T(), root = fxRoot();
    if (!TH || !root) return Promise.resolve();
    sfx('dedoublement');
    shake(0.35);
    const cPos = posOf(caster, 1.8);
    const g = new TH.Group(); root.add(g);

    const mkHalf = col => {
      const m = new TH.Mesh(
        new TH.ConeGeometry(0.75, 2.6, 12),
        new TH.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.82, toneMapped: false })
      );
      m.position.copy(cPos);
      g.add(m);
      return m;
    };
    const haute = mkHalf('#ffd166'); // Voix Haute (Or)
    const basse = mkHalf('#9b4dff'); // Voix Basse (Violet)
    const beam = new TH.Mesh(
      new TH.CylinderGeometry(0.09, 0.09, 1, 10),
      new TH.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, toneMapped: false })
    );
    beam.rotation.z = Math.PI / 2;
    beam.position.copy(cPos);
    g.add(beam);

    return animate(1450, p => {
      const sep = Math.sin(Math.min(1, p * 1.3) * Math.PI * 0.5) * 3.2;
      haute.position.set(cPos.x - sep, cPos.y + Math.sin(p * Math.PI) * 0.8, cPos.z);
      basse.position.set(cPos.x + sep, cPos.y + Math.sin(p * Math.PI) * 0.8, cPos.z);
      beam.scale.set(1, Math.max(0.1, sep * 2), 1);
      beam.position.y = haute.position.y;
      const fade = p > 0.75 ? (1 - p) / 0.25 : 1;
      haute.material.opacity = 0.82 * fade;
      basse.material.opacity = 0.82 * fade;
      beam.material.opacity = 0.9 * fade;
    }, () => cleanObj(g));
  }

  function sourdineFormeDeployee(caster) {
    const TH = T(), root = fxRoot();
    if (!TH || !root) return Promise.resolve();
    sfx('porte_sceau');
    shake(0.55);
    const cPos = posOf(caster, 2.2);
    const g = new TH.Group(); root.add(g);

    // 6 ailes spectrales déployées (Or + Violet)
    const wings = [];
    for (let i = 0; i < 6; i++) {
      const s = i % 2 === 0 ? -1 : 1;
      const col = i % 2 === 0 ? '#ffd166' : '#a855f7';
      const w = new TH.Mesh(
        new TH.PlaneGeometry(3.4, 1.25),
        new TH.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.72, side: TH.DoubleSide, blending: TH.AdditiveBlending, depthWrite: false, toneMapped: false })
      );
      w.position.set(cPos.x + s * 2.1, cPos.y + (Math.floor(i / 2) - 1) * 0.9, cPos.z - 0.3);
      w.rotation.z = s * (0.25 + (Math.floor(i / 2) - 1) * 0.35);
      g.add(w);
      wings.push(w);
    }
    return animate(1600, p => {
      const sc = Math.min(1, p * 2.2);
      wings.forEach((w, i) => {
        w.scale.set(sc, sc * (0.85 + 0.2 * Math.sin(p * 12 + i)), 1);
        w.material.opacity = 0.72 * (p > 0.78 ? (1 - p) / 0.22 : 1);
      });
    }, () => cleanObj(g));
  }

  /* ==================== 3. SIRE BÂILLON & CLOCHE MUETTE (CH. 1) ==================== */
  function sireBaillonFrappe(caster, target) {
    const TH = T(), root = fxRoot();
    if (!TH || !root) return Promise.resolve();
    sfx('baillon');
    shake(0.28);
    const pT = posOf(target, 1.3);
    const g = new TH.Group(); root.add(g);
    const ir = new TH.MeshStandardMaterial({ color: '#444252', metalness: 0.8, roughness: 0.3 });
    const chains = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const c = new TH.Mesh(new TH.CylinderGeometry(0.08, 0.08, 3.2, 8), ir);
      c.position.set(pT.x + Math.cos(a) * 1.4, pT.y, pT.z + Math.sin(a) * 1.4);
      c.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      g.add(c);
      chains.push(c);
    }
    const ring = new TH.Mesh(new TH.TorusGeometry(0.95, 0.10, 8, 24), new TH.MeshBasicMaterial({ color: '#a874ff', transparent: true, opacity: 0.9, toneMapped: false }));
    ring.rotation.x = Math.PI / 2; ring.position.copy(pT); g.add(ring);

    return animate(950, p => {
      const sc = Math.min(1, p * 3.0);
      chains.forEach(c => c.scale.set(1, sc, 1));
      ring.scale.setScalar(1.8 - sc * 0.8);
      ring.material.opacity = 0.9 * (1 - p);
    }, () => cleanObj(g));
  }

  function clocheMuetteOnde(bellOrPos, targets = []) {
    const TH = T(), root = fxRoot();
    if (!TH || !root) return Promise.resolve();
    sfx('cloche_muette');
    shake(0.24);
    const bp = posOf(bellOrPos, 2.2);
    const g = new TH.Group(); root.add(g);
    const rings = [0, 1, 2].map(i => {
      const m = new TH.MeshBasicMaterial({ color: i === 1 ? '#b088ff' : '#8a889c', transparent: true, opacity: 0, side: TH.DoubleSide, toneMapped: false });
      const r = new TH.Mesh(new TH.RingGeometry(0.55, 0.95, 32), m);
      r.rotation.x = -Math.PI / 2;
      r.position.set(bp.x, 0.35 + i * 0.25, bp.z);
      g.add(r);
      return { r, m, off: i * 0.18 };
    });
    return animate(1100, p => {
      if (bellOrPos && bellOrPos.rotation) bellOrPos.rotation.z = Math.sin(p * 18) * 0.42 * (1 - p);
      rings.forEach(({ r, m, off }) => {
        const u = Math.max(0, Math.min(1, (p - off) / (1 - off)));
        r.scale.setScalar(0.5 + u * 12.5);
        m.opacity = u > 0 ? Math.sin(u * Math.PI) * 0.82 : 0;
      });
    }, () => cleanObj(g));
  }

  /* ==================== 4. CLAIRON ET SES PANCARTES 3D ==================== */
  function claironPancarte(unit, texte = 'JE SUIS CALME.', dureeMs = 2600) {
    const TH = T(), root = fxRoot();
    if (!TH || !root) return Promise.resolve();
    sfx('pancarte');
    const pBase = posOf(unit, 2.65);
    const g = new TH.Group();
    g.position.copy(pBase);
    root.add(g);

    // Canvas haute netteté pour le texte de la pancarte
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 192;
    const cx = cv.getContext('2d');
    cx.fillStyle = '#f6e7c4';
    cx.fillRect(10, 10, 492, 172);
    cx.strokeStyle = '#684424';
    cx.lineWidth = 14;
    cx.strokeRect(10, 10, 492, 172);
    cx.fillStyle = '#24140a';
    cx.font = '900 44px Inter, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(String(texte || 'JE SUIS CALME.').slice(0, 26), 256, 98);
    const tex = new TH.CanvasTexture(cv);
    tex._coopTmp = 1;

    const board = new TH.Mesh(
      new TH.BoxGeometry(2.55, 0.96, 0.08),
      [
        new TH.MeshStandardMaterial({ color: '#6b4628', roughness: 0.85 }),
        new TH.MeshStandardMaterial({ color: '#6b4628', roughness: 0.85 }),
        new TH.MeshStandardMaterial({ color: '#6b4628', roughness: 0.85 }),
        new TH.MeshStandardMaterial({ color: '#6b4628', roughness: 0.85 }),
        new TH.MeshBasicMaterial({ map: tex, toneMapped: false }),
        new TH.MeshBasicMaterial({ map: tex, toneMapped: false })
      ]
    );
    board.position.y = 0.65;
    const stick = new TH.Mesh(new TH.CylinderGeometry(0.055, 0.065, 1.15, 8), new TH.MeshStandardMaterial({ color: '#6b4628', roughness: 0.9 }));
    stick.position.y = -0.25;
    g.add(board, stick);

    return animate(dureeMs, p => {
      // Pop rebondissant cartoon au début, petit balancement, disparition douce
      const pop = p < 0.14 ? Math.sin((p / 0.14) * Math.PI * 0.65) * 1.12 : (p > 0.88 ? (1 - p) / 0.12 : 1.0);
      g.scale.setScalar(Math.max(0.01, pop));
      g.rotation.z = Math.sin(p * 10) * 0.05;
      if (_ctx && _ctx.T3 && _ctx.T3.camera) g.lookAt(_ctx.T3.camera.position);
    }, () => cleanObj(g));
  }

  /* ==================== 5. LE RUGISSEMENT À DEUX VOIX (COUP FINAL COOP) ==================== */
  function rugissementDeuxVoix(dragonHaut, dragonBas, boss) {
    const TH = T(), root = fxRoot();
    if (!TH || !root) return Promise.resolve();
    sfx('rugissement_duo');
    const pH = mouthOf(dragonHaut);
    const pB = mouthOf(dragonBas);
    const pMid = pH.clone().add(pB).multiplyScalar(0.5);
    const pT = posOf(boss, 2.0);
    const dir = pT.clone().sub(pMid), len = Math.max(2, dir.length());
    const g = new TH.Group(); root.add(g);

    // Double hélice sonore : faisceau Or (Voix Haute) + faisceau Violet (Voix Basse)
    const beamGrp = new TH.Group();
    beamGrp.position.copy(pMid);
    beamGrp.lookAt(pT);
    g.add(beamGrp);

    const bGold = new TH.Mesh(new TH.CylinderGeometry(0.32, 0.52, len, 14, 1, true), new TH.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0, blending: TH.AdditiveBlending, depthWrite: false, side: TH.DoubleSide, toneMapped: false }));
    bGold.rotation.x = Math.PI / 2; bGold.position.set(-0.28, 0.15, len * 0.5);
    const bViol = new TH.Mesh(new TH.CylinderGeometry(0.32, 0.52, len, 14, 1, true), new TH.MeshBasicMaterial({ color: '#a855f7', transparent: true, opacity: 0, blending: TH.AdditiveBlending, depthWrite: false, side: TH.DoubleSide, toneMapped: false }));
    bViol.rotation.x = Math.PI / 2; bViol.position.set(0.28, -0.15, len * 0.5);
    const bCore = new TH.Mesh(new TH.CylinderGeometry(0.18, 0.28, len, 12, 1, true), new TH.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, blending: TH.AdditiveBlending, depthWrite: false, side: TH.DoubleSide, toneMapped: false }));
    bCore.rotation.x = Math.PI / 2; bCore.position.set(0, 0, len * 0.5);
    beamGrp.add(bGold, bViol, bCore);

    // 6 anneaux harmoniques qui foncent le long du faisceau
    const rings = [];
    for (let i = 0; i < 6; i++) {
      const rm = new TH.MeshBasicMaterial({ color: i % 2 ? '#ffd166' : '#c084fc', transparent: true, opacity: 0, side: TH.DoubleSide, blending: TH.AdditiveBlending, depthWrite: false, toneMapped: false });
      const r = new TH.Mesh(new TH.TorusGeometry(0.95 + (i % 2) * 0.35, 0.08, 8, 24), rm);
      beamGrp.add(r);
      rings.push({ r, rm, off: i / 6 });
    }

    // Éclats de bocaux brisés sur Sourdine au climax !
    const shards = [];
    for (let i = 0; i < 18; i++) {
      const sh = new TH.Mesh(new TH.OctahedronGeometry(0.16, 0), new TH.MeshBasicMaterial({ color: i % 2 ? '#ffe48c' : '#d8b4ff', transparent: true, opacity: 0, toneMapped: false }));
      sh.position.copy(pT);
      g.add(sh);
      shards.push({ sh, vx: (Math.random() - 0.5) * 7, vy: 2 + Math.random() * 5, vz: (Math.random() - 0.5) * 7 });
    }

    let broke = false;
    return animate(2100, p => {
      const fireK = p < 0.22 ? p / 0.22 : (p > 0.82 ? (1 - p) / 0.18 : 1);
      bGold.material.opacity = 0.85 * fireK;
      bViol.material.opacity = 0.85 * fireK;
      bCore.material.opacity = 0.95 * fireK;
      beamGrp.rotation.z = p * 14.0;
      if (p > 0.25 && p < 0.8) shake(0.5);
      rings.forEach(({ r, rm, off }) => {
        const u = (p * 2.4 + off) % 1;
        r.position.z = u * len;
        r.scale.setScalar(0.6 + u * 1.4);
        rm.opacity = fireK * Math.sin(u * Math.PI) * 0.9;
      });
      if (p > 0.55) {
        if (!broke) { broke = true; sfx('bocal_brise'); shake(0.75); }
        const u = (p - 0.55) / 0.45;
        shards.forEach(s => {
          s.sh.position.set(pT.x + s.vx * u, pT.y + s.vy * u - 4.5 * u * u, pT.z + s.vz * u);
          s.sh.rotation.set(u * 8, u * 6, 0);
          s.sh.material.opacity = 1 - u;
        });
      }
    }, () => cleanObj(g));
  }

  /* ==================== 6. EFFETS DES 4 BOSS ÉCHOS (CH. 2 À 5) ==================== */
  function echoCarapaxPlaques(caster, target) {
    const TH = T(), root = fxRoot();
    if (!TH || !root) return Promise.resolve();
    sfx('carapace');
    const pC = posOf(caster, 1.5), pT = posOf(target, 1.3);
    const g = new TH.Group(); root.add(g);
    const plMat = new TH.MeshStandardMaterial({ color: '#8a8e9c', roughness: 0.45, metalness: 0.35, flatShading: true });
    const plates = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pl = new TH.Mesh(new TH.CylinderGeometry(0.45, 0.45, 0.14, 6), plMat);
      pl.rotation.x = Math.PI / 2;
      pl.position.set(pC.x + Math.cos(a) * 1.8, pC.y + (i % 2 - 0.5) * 0.6, pC.z + Math.sin(a) * 1.8);
      g.add(pl);
      plates.push({ pl, a, p0: pl.position.clone() });
    }
    return animate(1200, p => {
      if (p < 0.45) {
        const u = p / 0.45;
        plates.forEach(o => { o.pl.rotation.y = o.a + u * 2.5; o.pl.scale.setScalar(0.5 + u * 0.6); });
      } else {
        const u = (p - 0.45) / 0.55;
        plates.forEach(o => {
          o.pl.position.lerpVectors(o.p0, pT, u);
          o.pl.rotation.z = u * 10;
        });
        if (u > 0.85) shake(0.32);
      }
    }, () => cleanObj(g));
  }

  function echoHydreMorsure(caster, targets = []) {
    const TH = T(), root = fxRoot();
    if (!TH || !root) return Promise.resolve();
    sfx('hydre_echo');
    const pC = posOf(caster, 1.8);
    const list = (Array.isArray(targets) ? targets : [targets]).filter(Boolean);
    const pT = list.length ? posOf(list[0], 1.3) : pC.clone().add(new TH.Vector3(0, 0, 5));
    const g = new TH.Group(); root.add(g);
    const heads = [-1, 0, 1].map((s, idx) => {
      const m = new TH.Mesh(new TH.ConeGeometry(0.48, 1.5, 7), new TH.MeshBasicMaterial({ color: '#9ea2b0', transparent: true, opacity: 0.78, toneMapped: false }));
      m.position.copy(pC).add(new TH.Vector3(s * 1.1, 0.3, 0));
      m.lookAt(pT); m.rotateX(Math.PI / 2);
      g.add(m);
      return { m, p0: m.position.clone(), off: idx * 0.16 };
    });
    return animate(1150, p => {
      heads.forEach(({ m, p0, off }) => {
        const u = Math.max(0, Math.min(1, (p - off) / 0.55));
        const lung = Math.sin(u * Math.PI);
        m.position.lerpVectors(p0, pT, lung);
        m.material.opacity = 0.78 * (1 - p * 0.6);
      });
      if (p > 0.35 && p < 0.75) shake(0.26);
    }, () => cleanObj(g));
  }

  function echoWendigoPicGivre(caster, target) {
    const TH = T(), root = fxRoot();
    if (!TH || !root) return Promise.resolve();
    sfx('pic_givre');
    const pT = posOf(target, 0);
    const g = new TH.Group(); root.add(g);
    const iceMat = new TH.MeshStandardMaterial({ color: '#bfe8ff', emissive: '#48a4d8', emissiveIntensity: 0.45, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.88, flatShading: true });
    const spire = new TH.Mesh(new TH.ConeGeometry(1.15, 4.6, 6), iceMat);
    spire.position.set(pT.x, -2.3, pT.z);
    g.add(spire);
    // Cristaux latéraux
    const subs = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const s = new TH.Mesh(new TH.ConeGeometry(0.42, 2.2, 5), iceMat);
      s.position.set(pT.x + Math.cos(a) * 0.9, -1.1, pT.z + Math.sin(a) * 0.9);
      s.rotation.set(Math.sin(a) * 0.35, a, -Math.cos(a) * 0.35);
      g.add(s);
      subs.push(s);
    }
    return animate(1350, p => {
      const rise = p < 0.28 ? p / 0.28 : 1;
      spire.position.y = -2.3 + rise * 4.4;
      subs.forEach(s => { s.position.y = -1.1 + rise * 2.0; });
      if (p > 0.22 && p < 0.35) shake(0.45);
      if (p > 0.72) {
        const u = (p - 0.72) / 0.28;
        iceMat.opacity = 0.88 * (1 - u);
        spire.scale.setScalar(1 + u * 0.35);
      }
    }, () => cleanObj(g));
  }

  function echoVulcanorEnclume(caster, targets = []) {
    const TH = T(), root = fxRoot();
    if (!TH || !root) return Promise.resolve();
    const list = (Array.isArray(targets) ? targets : [targets]).filter(Boolean);
    const pT = list.length ? posOf(list[0], 0) : new TH.Vector3(0, 0, 0);
    const g = new TH.Group(); root.add(g);

    // Enclume monumentale cendrée-métal
    const anv = new TH.Group();
    const ir = new TH.MeshStandardMaterial({ color: '#46444e', metalness: 0.82, roughness: 0.34 });
    const glow = new TH.MeshBasicMaterial({ color: '#ff8a38', toneMapped: false });
    const base = new TH.Mesh(new TH.BoxGeometry(2.1, 0.75, 1.3), ir);
    const waist = new TH.Mesh(new TH.BoxGeometry(1.3, 0.85, 0.95), ir); waist.position.y = 0.75;
    const top = new TH.Mesh(new TH.BoxGeometry(2.8, 0.65, 1.35), ir); top.position.y = 1.45;
    const horn = new TH.Mesh(new TH.ConeGeometry(0.55, 1.45, 8), ir); horn.rotation.z = -Math.PI / 2; horn.position.set(1.95, 1.5, 0);
    const rune = new TH.Mesh(new TH.BoxGeometry(0.6, 0.22, 1.40), glow); rune.position.y = 0.75;
    anv.add(base, waist, top, horn, rune);
    anv.position.set(pT.x, 12.0, pT.z);
    g.add(anv);

    const waveM = new TH.MeshBasicMaterial({ color: '#c4b8b0', transparent: true, opacity: 0, side: TH.DoubleSide, toneMapped: false });
    const wave = new TH.Mesh(new TH.RingGeometry(0.8, 1.55, 36), waveM);
    wave.rotation.x = -Math.PI / 2; wave.position.set(pT.x, 0.15, pT.z);
    g.add(wave);

    let hit = false;
    return animate(1400, p => {
      if (p < 0.38) {
        const u = (p / 0.38) ** 2.4;
        anv.position.y = 12.0 * (1 - u) + 0.4;
      } else {
        if (!hit) { hit = true; sfx('coup_enclume'); shake(0.75); }
        anv.position.y = 0.4;
        const u = (p - 0.38) / 0.62;
        wave.scale.setScalar(0.8 + u * 11.0);
        waveM.opacity = 0.88 * (1 - u);
        if (u > 0.65) anv.scale.setScalar(1 - (u - 0.65) / 0.35);
      }
    }, () => cleanObj(g));
  }

  window.HistoireCoopFX = {
    init,
    // Habillages & accessoires
    habillerSourdine, habillerEcho, habillerBaillon, creerClocheMuette, creerBocal,
    // Gestes Sourdine
    sourdineChut, sourdineAspirerVoix, sourdineDedoubler, sourdineFormeDeployee,
    // Chapitre 1 & Clairon
    sireBaillonFrappe, clocheMuetteOnde, claironPancarte,
    // Final Coop
    rugissementDeuxVoix,
    // Boss Échos (Ch. 2–5)
    echoCarapaxPlaques, echoHydreMorsure, echoWendigoPicGivre, echoVulcanorEnclume
  };
})();
