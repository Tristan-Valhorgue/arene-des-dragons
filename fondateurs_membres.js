/* Arène des Dragons — Sculpteur 3D Royal : Membres, Épaulières, Brassards, Cuissards, Grèves & Griffes
   des 5 Dragons Fondateurs Primordiaux (Pyrothar, Océanar, Sylvérian, Aurélios, Nocthéris).
   - Monté fidèlement sur m.armL/R, m.armL/R.k, m.legL/R, m.legL/R.k (suit 100 % des animations).
   - Géométries fusionnées par os et matériau (~22-26 meshes/dragon, zéro flottement, mobile-friendly). */
(function () {
  'use strict';

  function build(m, c, ctx) {
    if (!m || !c || !ctx || !ctx.T) return;
    const { T, PI, M, ME, add, pal } = ctx;
    const id = c.id || 'fond_feu';

    const UP = new T.Vector3(0, 1, 0);
    const AX_X = new T.Vector3(1, 0, 0);

    /* ==================== OUTILS DE SCULPTURE PROCÉDURALE ==================== */

    // Fusionne plusieurs BufferGeometries en un seul mesh propre (zéro fuite mémoire)
    function mergeGeos(list) {
      const clean = [];
      let total = 0;
      for (let i = 0; i < list.length; i++) {
        const src = list[i];
        if (!src) continue;
        const g = src.index ? src.toNonIndexed() : src;
        if (!g.getAttribute('normal')) g.computeVertexNormals();
        const pos = g.getAttribute('position');
        if (!pos || pos.count === 0) {
          if (g !== src) g.dispose();
          src.dispose();
          continue;
        }
        clean.push({ g, src, count: pos.count });
        total += pos.count;
      }
      if (!total) return null;

      const pArr = new Float32Array(total * 3);
      const nArr = new Float32Array(total * 3);
      let off = 0;
      for (let i = 0; i < clean.length; i++) {
        const { g, src, count } = clean[i];
        pArr.set(g.getAttribute('position').array, off * 3);
        nArr.set(g.getAttribute('normal').array, off * 3);
        off += count;
        if (g !== src) g.dispose();
        src.dispose();
      }
      const out = new T.BufferGeometry();
      out.setAttribute('position', new T.BufferAttribute(pArr, 3));
      out.setAttribute('normal', new T.BufferAttribute(nArr, 3));
      out.computeBoundingSphere();
      return out;
    }

    // Transforme une géométrie (échelle strictement positive -> normales toujours sortantes)
    function xf(geo, pos, rot, sc) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      if (g !== geo) geo.dispose();
      const mat = new T.Matrix4();
      const q = new T.Quaternion();
      if (rot) q.setFromEuler(new T.Euler(rot[0], rot[1], rot[2], 'XYZ'));
      const p = pos ? new T.Vector3(pos[0], pos[1], pos[2]) : new T.Vector3();
      const s = sc ? new T.Vector3(Math.abs(sc[0]), Math.abs(sc[1]), Math.abs(sc[2])) : new T.Vector3(1, 1, 1);
      mat.compose(p, q, s);
      g.applyMatrix4(mat);
      return g;
    }

    // Tube / corne / griffe / lame / liane courbée à section elliptique & transport parallèle
    function curvedTube(pts, radii, segs, ex, ey, flatNormals) {
      const rs = segs || 6;
      const sx = ex == null ? 1 : ex;
      const sy = ey == null ? 1 : ey;
      const n = pts.length;
      if (n < 2) return null;

      const V = pts.map(p => new T.Vector3(p[0], p[1], p[2]));
      const tans = [], norms = [], binorms = [];
      for (let i = 0; i < n; i++) {
        const prev = V[Math.max(0, i - 1)];
        const next = V[Math.min(n - 1, i + 1)];
        const t = new T.Vector3().subVectors(next, prev);
        if (t.lengthSq() < 1e-8) t.copy(UP);
        else t.normalize();
        tans.push(t);
      }

      const ref = Math.abs(tans[0].y) > 0.9 ? AX_X : UP;
      const n0 = new T.Vector3().crossVectors(ref, tans[0]).normalize();
      const b0 = new T.Vector3().crossVectors(tans[0], n0).normalize();
      norms.push(n0);
      binorms.push(b0);

      for (let i = 1; i < n; i++) {
        const q = new T.Quaternion().setFromUnitVectors(tans[i - 1], tans[i]);
        const ni = norms[i - 1].clone().applyQuaternion(q).normalize();
        const bi = new T.Vector3().crossVectors(tans[i], ni).normalize();
        norms.push(ni);
        binorms.push(bi);
      }

      const rings = [];
      for (let i = 0; i < n; i++) {
        const ring = [];
        const r = radii[i];
        for (let j = 0; j < rs; j++) {
          const a = (j / rs) * PI * 2;
          const ca = Math.cos(a) * r * sx;
          const sa = Math.sin(a) * r * sy;
          ring.push(new T.Vector3(
            V[i].x + norms[i].x * ca + binorms[i].x * sa,
            V[i].y + norms[i].y * ca + binorms[i].y * sa,
            V[i].z + norms[i].z * ca + binorms[i].z * sa
          ));
        }
        rings.push(ring);
      }

      const pos = [];
      const pushTri = (a, b, c) => {
        pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      };

      // Parois latérales (winding CCW sortant vérifié : (B x T) = +N)
      for (let i = 0; i < n - 1; i++) {
        const rA = rings[i], rB = rings[i + 1];
        for (let j = 0; j < rs; j++) {
          const jn = (j + 1) % rs;
          if (radii[i] > 1e-4) pushTri(rA[j], rA[jn], rB[j]);
          if (radii[i + 1] > 1e-4) pushTri(rA[jn], rB[jn], rB[j]);
        }
      }
      // Capot de base
      if (radii[0] > 1e-4) {
        const c0 = V[0], r0 = rings[0];
        for (let j = 0; j < rs; j++) pushTri(c0, r0[(j + 1) % rs], r0[j]);
      }
      // Capot de pointe
      if (radii[n - 1] > 1e-4) {
        const cN = V[n - 1], rN = rings[n - 1];
        for (let j = 0; j < rs; j++) pushTri(cN, rN[j], rN[(j + 1) % rs]);
      }

      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geo.computeVertexNormals();
      if (!flatNormals && pos.length > 0) {
        // Normales douces déjà propres sur maillage non-indexé (aspect facetté net sur low-poly)
      }
      return geo;
    }

    // Segment cylindrique orienté entre deux points 3D
    function segGeo(a, b, r1, r2, rs) {
      return curvedTube([a, b], [r1, r2], rs || 7, 1, 1);
    }

    // Coque d'armure sculptée étanche (épaulière, cuissard, genouillère)
    function armorShell(rx, ry, rz, s, opts) {
      const o = opts || {};
      const g = new T.SphereGeometry(1, o.w || 10, o.h || 7);
      const p = g.getAttribute('position');
      const v = new T.Vector3();
      const keel = o.keel || 0;
      const flare = o.flare || 0;
      const innerFlat = o.innerFlat == null ? 0.55 : o.innerFlat;
      const point = o.point || 0;
      const scallop = o.scallop || 0;
      const arch = o.arch || 0;

      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const sx = v.x * s; // > 0 = face externe, < 0 = face interne vers le corps
        if (sx < 0) v.x *= innerFlat;

        // Crête royale supérieure
        if (keel && v.y > -0.1) {
          const ridge = Math.max(0, 1 - Math.abs(v.z) * 1.35) * Math.max(0, v.y + 0.1);
          v.y += keel * ridge;
          v.x += s * keel * 0.35 * ridge;
        }
        // Évasement gothique du rebord inférieur
        if (flare && v.y < -0.15) {
          const f = (-v.y - 0.15) * flare;
          v.x += s * f * (sx > 0 ? 0.9 : 0.2);
          v.z *= 1 + f * 0.45;
        }
        // Pointe externe acérée (Ombre / Feu)
        if (point && sx > 0.25) {
          const tip = Math.pow(sx - 0.25, 1.3) * Math.max(0, 1 - Math.abs(v.z) * 1.1);
          v.x += s * tip * point;
          v.y += tip * point * 0.48;
          v.z -= tip * point * 0.28;
        }
        // Cannelures coquillages (Eau)
        if (scallop && sx > 0) {
          const wave = Math.cos(Math.atan2(v.z, v.y) * 5) * scallop * sx;
          v.x += s * wave;
          v.y += wave * 0.4;
        }
        // Arche cathédrale (Lumière)
        if (arch && v.y > 0) {
          v.y += arch * Math.pow(v.y, 1.6) * (1 - Math.abs(v.z) * 0.5);
        }

        v.x *= rx;
        v.y *= ry;
        v.z *= rz;
        p.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeVertexNormals();
      return g;
    }

    // Cristal prismatique facetté (émeraude, saphir, améthyste, solaire)
    function crystalGeo(r, h, sides) {
      const sd = sides || 5;
      const g = curvedTube(
        [[0, -h * 0.18, 0], [0, 0, 0], [0, h * 0.66, 0], [0, h, 0]],
        [0.001, r * 0.92, r, 0.001],
        sd, 1, 1, true
      );
      return g;
    }

    // Gemme runique losange facettée
    function gemGeo(rx, ry, rz) {
      return xf(new T.OctahedronGeometry(1, 0), null, null, [rx, ry, rz]);
    }

    // Lame / plume / nageoire plate et courbée
    function bladeGeo(pts, widths, thick, segs) {
      const ratio = thick || 0.26;
      return curvedTube(pts, widths, segs || 6, ratio, 1.0, true);
    }

    // Brassard ou grève profilée reliant deux points avec nervure externe
    function cuffGeo(a, b, r1, r2, s, ridgeAmt) {
      const va = new T.Vector3(a[0], a[1], a[2]);
      const vb = new T.Vector3(b[0], b[1], b[2]);
      const p1 = va.clone().lerp(vb, 0.18);
      const p2 = va.clone().lerp(vb, 0.55);
      const p3 = va.clone().lerp(vb, 0.85);
      const g = curvedTube(
        [
          [va.x, va.y, va.z],
          [p1.x, p1.y, p1.z],
          [p2.x, p2.y, p2.z],
          [p3.x, p3.y, p3.z],
          [vb.x, vb.y, vb.z]
        ],
        [r1 * 1.06, r1 * 0.98, (r1 + r2) * 0.52, r2 * 0.98, r2 * 1.07],
        10, 1.05, 1.0
      );
      if (ridgeAmt) {
        const pos = g.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          if (x * s > 0.04) {
            pos.setX(i, x + s * ridgeAmt * Math.min(1, (x * s) * 8));
          }
        }
        g.computeVertexNormals();
      }
      return g;
    }

    // Anneau métallique orienté le long d'un segment
    function ringAt(pt, dir, R, tube, segR) {
      const t = new T.Vector3(dir[0], dir[1], dir[2]).normalize();
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), t);
      const g = new T.TorusGeometry(R, tube, 6, segR || 12);
      const nonIdx = g.toNonIndexed();
      g.dispose();
      const mat = new T.Matrix4().compose(new T.Vector3(pt[0], pt[1], pt[2]), q, new T.Vector3(1, 1, 1));
      nonIdx.applyMatrix4(mat);
      return nonIdx;
    }

    // Matériau secondaire spécifique au Fondateur (nageoire translucide / écorce / or)
    const finMat = id === 'fond_eau'
      ? ME('#5eead4', '#22d3ee', 1.45, { transparent: true, opacity: 0.78, roughness: 0.14, metalness: 0.2, side: T.DoubleSide })
      : null;

    function commit(list, mat, parent) {
      const geo = mergeGeos(list);
      if (geo) add(geo, mat, parent);
    }

    /* ==================== 1. ÉPAULIÈRES ROYALES (m.armL & m.armR) ==================== */
    function buildPauldron(arm, s) {
      const gPlate = [], gTrim = [], gGlow = [], gAlt = [];

      if (id === 'fond_feu') {
        // Pyrothar : Épaulière volcanique stratifiée en obsidienne & or martelé + doubles cornes de magma
        gPlate.push(xf(
          armorShell(0.24, 0.16, 0.25, s, { keel: 0.28, flare: 0.35, point: 0.25 }),
          [s * 0.06, 0.10, 0.02], [0.08, s * 0.12, -s * 0.18]
        ));
        // Lame articulée intermédiaire
        gPlate.push(xf(
          armorShell(0.21, 0.10, 0.21, s, { flare: 0.42, innerFlat: 0.45 }),
          [s * 0.07, -0.06, -0.02], [0.22, s * 0.08, -s * 0.12]
        ));
        // Lame inférieure protégeant le haut du bras
        gPlate.push(xf(
          armorShell(0.17, 0.08, 0.17, s, { flare: 0.3, innerFlat: 0.4 }),
          [s * 0.06, -0.18, -0.05], [0.26, s * 0.05, -s * 0.08]
        ));

        // Bordures en or martelé + arête dorsale + rivets
        gTrim.push(curvedTube([
          [s * 0.01, 0.01, 0.24], [s * 0.22, 0.00, 0.14],
          [s * 0.27, 0.02, -0.02], [s * 0.19, 0.01, -0.20]
        ], [0.022, 0.028, 0.028, 0.020], 6));
        gTrim.push(curvedTube([
          [s * 0.04, 0.22, 0.20], [s * 0.11, 0.27, 0.02], [s * 0.09, 0.23, -0.18]
        ], [0.020, 0.030, 0.020], 6));
        gTrim.push(curvedTube([
          [s * 0.03, -0.11, 0.17], [s * 0.22, -0.12, 0.04], [s * 0.16, -0.11, -0.17]
        ], [0.016, 0.020, 0.015], 6));
        // Rivets d'or
        gTrim.push(xf(new T.OctahedronGeometry(0.024, 0), [s * 0.23, -0.05, 0.08]));
        gTrim.push(xf(new T.OctahedronGeometry(0.022, 0), [s * 0.21, -0.16, 0.02]));

        // Doubles pointes courbées de magma incandescent + faille de lave entre les étages
        gGlow.push(curvedTube([
          [s * 0.11, 0.21, 0.05], [s * 0.24, 0.34, -0.02],
          [s * 0.35, 0.45, -0.14], [s * 0.40, 0.51, -0.24]
        ], [0.052, 0.038, 0.020, 0.002], 6, 0.85, 1.1));
        gGlow.push(curvedTube([
          [s * 0.16, 0.14, -0.09], [s * 0.29, 0.23, -0.20],
          [s * 0.38, 0.29, -0.32]
        ], [0.040, 0.024, 0.002], 6, 0.85, 1.1));
        // Faille de lave incandescente entre le dôme et la lame
        gGlow.push(curvedTube([
          [s * 0.05, -0.01, 0.20], [s * 0.22, -0.02, 0.05], [s * 0.18, -0.01, -0.16]
        ], [0.014, 0.020, 0.012], 5));

      } else if (id === 'fond_eau') {
        // Océanar : Épaulière coquillage saphir cannelée + filigranes d'argent + nageoires cyan translucides
        gPlate.push(xf(
          armorShell(0.24, 0.15, 0.25, s, { scallop: 0.10, flare: 0.30, innerFlat: 0.5 }),
          [s * 0.06, 0.09, 0.02], [0.06, s * 0.14, -s * 0.16]
        ));
        // Seconde vague articulée
        gPlate.push(xf(
          armorShell(0.19, 0.09, 0.20, s, { scallop: 0.08, flare: 0.35, innerFlat: 0.42 }),
          [s * 0.07, -0.08, -0.03], [0.24, s * 0.08, -s * 0.10]
        ));

        // Filigranes d'argent ciselé + arêtes de nageoires
        gTrim.push(curvedTube([
          [s * 0.01, 0.03, 0.24], [s * 0.21, 0.01, 0.15],
          [s * 0.26, 0.04, -0.02], [s * 0.17, 0.06, -0.21]
        ], [0.018, 0.024, 0.022, 0.016], 6));
        // Arête d'argent soutenant la nageoire principale
        gTrim.push(curvedTube([
          [s * 0.08, 0.20, 0.09], [s * 0.19, 0.29, -0.08], [s * 0.27, 0.35, -0.32]
        ], [0.022, 0.016, 0.005], 6));
        gTrim.push(curvedTube([
          [s * 0.13, 0.11, -0.02], [s * 0.25, 0.16, -0.18], [s * 0.30, 0.17, -0.37]
        ], [0.018, 0.012, 0.004], 6));
        // Serti goutte d'eau sur l'épaule
        gTrim.push(ringAt([s * 0.23, 0.08, 0.06], [s * 0.9, 0.2, 0.3], 0.052, 0.012, 10));

        // Cristal saphir glacé central
        gGlow.push(xf(crystalGeo(0.038, 0.14, 5), [s * 0.23, 0.09, 0.06], [0.2, s * 0.3, -s * 1.15]));
        // Nageoires-lames cyan bioluminescentes translucides balayant vers l'arrière
        gAlt.push(bladeGeo([
          [s * 0.09, 0.18, 0.07], [s * 0.21, 0.28, -0.10],
          [s * 0.29, 0.33, -0.28], [s * 0.33, 0.30, -0.44]
        ], [0.055, 0.095, 0.075, 0.005], 0.18, 6));
        gAlt.push(bladeGeo([
          [s * 0.14, 0.09, -0.02], [s * 0.25, 0.14, -0.17],
          [s * 0.32, 0.13, -0.35], [s * 0.34, 0.08, -0.46]
        ], [0.045, 0.075, 0.055, 0.004], 0.18, 6));

      } else if (id === 'fond_nature') {
        // Sylvérian : Épaulière jade-écorce feuillue + lianes d'or vivantes + grappe de cristaux d'émeraude
        gPlate.push(xf(
          armorShell(0.23, 0.15, 0.24, s, { keel: 0.18, flare: 0.32, point: 0.18 }),
          [s * 0.06, 0.09, 0.02], [0.08, s * 0.14, -s * 0.15]
        ));
        // Sépale d'écorce sculptée inférieure
        gAlt.push(xf(
          armorShell(0.20, 0.10, 0.20, s, { flare: 0.38, innerFlat: 0.45 }),
          [s * 0.07, -0.07, -0.02], [0.24, s * 0.06, -s * 0.12]
        ));

        // Lianes d'or vivantes enroulées autour de l'épaulière et fleurissant sur le rebord
        gTrim.push(curvedTube([
          [s * 0.00, 0.03, 0.24], [s * 0.18, 0.07, 0.17],
          [s * 0.26, 0.02, 0.02], [s * 0.21, -0.08, -0.14], [s * 0.12, -0.17, -0.05]
        ], [0.017, 0.022, 0.020, 0.017, 0.010], 6));
        gTrim.push(curvedTube([
          [s * 0.04, 0.18, 0.17], [s * 0.15, 0.22, 0.04],
          [s * 0.23, 0.14, -0.11], [s * 0.17, 0.04, -0.21]
        ], [0.014, 0.020, 0.018, 0.010], 6));
        // Feuilles dorées décoratives
        gTrim.push(bladeGeo([
          [s * 0.22, 0.03, 0.12], [s * 0.28, -0.01, 0.17], [s * 0.29, -0.05, 0.22]
        ], [0.012, 0.032, 0.002], 0.25, 5));

        // Grappe royale de 3 cristaux d'émeraude luminescents
        gGlow.push(xf(crystalGeo(0.052, 0.28, 5), [s * 0.11, 0.19, 0.02], [-0.28, s * 0.15, -s * 0.46]));
        gGlow.push(xf(crystalGeo(0.038, 0.21, 5), [s * 0.17, 0.15, -0.07], [-0.52, s * 0.28, -s * 0.68]));
        gGlow.push(xf(crystalGeo(0.034, 0.17, 5), [s * 0.08, 0.17, 0.11], [0.22, -s * 0.18, -s * 0.38]));

      } else if (id === 'fond_lumiere') {
        // Aurélios : Épaulière paladin albâtre & or séraphique + triple plumage d'aile angélique
        gPlate.push(xf(
          armorShell(0.24, 0.16, 0.24, s, { arch: 0.26, flare: 0.28, innerFlat: 0.52 }),
          [s * 0.06, 0.09, 0.02], [0.06, s * 0.10, -s * 0.16]
        ));
        // Fauld inférieur d'albâtre
        gPlate.push(xf(
          armorShell(0.19, 0.09, 0.19, s, { flare: 0.30, innerFlat: 0.45 }),
          [s * 0.06, -0.07, -0.02], [0.22, s * 0.06, -s * 0.10]
        ));
        // Triple plumes d'aileron sculptées en ivoire sur l'épaule
        gPlate.push(bladeGeo([
          [s * 0.10, 0.21, 0.05], [s * 0.22, 0.34, -0.08],
          [s * 0.32, 0.44, -0.24], [s * 0.37, 0.48, -0.38]
        ], [0.042, 0.072, 0.056, 0.004], 0.22, 6));
        gPlate.push(bladeGeo([
          [s * 0.14, 0.15, -0.02], [s * 0.26, 0.25, -0.15],
          [s * 0.34, 0.30, -0.30], [s * 0.38, 0.30, -0.40]
        ], [0.036, 0.060, 0.044, 0.004], 0.22, 6));
        gPlate.push(bladeGeo([
          [s * 0.16, 0.09, -0.09], [s * 0.26, 0.14, -0.22],
          [s * 0.33, 0.15, -0.35]
        ], [0.030, 0.048, 0.004], 0.22, 6));

        // Cadre doré paladin + rachis d'or des 3 plumes + médaillon solaire
        gTrim.push(curvedTube([
          [s * 0.01, 0.02, 0.24], [s * 0.22, 0.01, 0.14],
          [s * 0.27, 0.03, -0.02], [s * 0.19, 0.02, -0.20]
        ], [0.022, 0.028, 0.026, 0.020], 6));
        gTrim.push(curvedTube([
          [s * 0.03, 0.22, 0.20], [s * 0.11, 0.27, 0.03], [s * 0.11, 0.22, -0.16]
        ], [0.018, 0.026, 0.018], 6));
        // Rachis dorés sur les plumes
        gTrim.push(curvedTube([
          [s * 0.10, 0.22, 0.05], [s * 0.23, 0.35, -0.08], [s * 0.35, 0.46, -0.32]
        ], [0.016, 0.012, 0.005], 5));
        gTrim.push(curvedTube([
          [s * 0.14, 0.16, -0.02], [s * 0.26, 0.25, -0.15], [s * 0.36, 0.30, -0.36]
        ], [0.014, 0.010, 0.004], 5));
        gTrim.push(ringAt([s * 0.22, 0.09, 0.07], [s * 0.9, 0.15, 0.35], 0.055, 0.013, 10));

        // Joyau solaire rayonnant à la base des plumes
        gGlow.push(xf(gemGeo(0.042, 0.058, 0.038), [s * 0.23, 0.09, 0.07], [0.1, s * 0.35, -s * 0.2]));
        gGlow.push(xf(gemGeo(0.022, 0.045, 0.022), [s * 0.11, 0.24, 0.06], [0.3, 0, -s * 0.4]));

      } else {
        // Nocthéris (fond_ombre) : Épaulière gothique améthyste pointue + croissant d'argent lunaire + lames cristal violet
        gPlate.push(xf(
          armorShell(0.24, 0.15, 0.24, s, { keel: 0.22, flare: 0.34, point: 0.42 }),
          [s * 0.06, 0.09, 0.02], [0.08, s * 0.14, -s * 0.16]
        ));
        gPlate.push(xf(
          armorShell(0.19, 0.09, 0.19, s, { flare: 0.35, point: 0.28, innerFlat: 0.42 }),
          [s * 0.07, -0.08, -0.02], [0.24, s * 0.06, -s * 0.10]
        ));

        // Filigrane d'argent lunaire + croissant lunaire sculpté sur la crête
        gTrim.push(curvedTube([
          [s * 0.01, 0.01, 0.24], [s * 0.23, 0.02, 0.14],
          [s * 0.31, 0.09, -0.03], [s * 0.20, 0.03, -0.20]
        ], [0.018, 0.024, 0.022, 0.016], 6));
        // Croissant lunaire d'argent berçant la lame de cristal
        gTrim.push(curvedTube([
          [s * 0.06, 0.27, 0.16], [s * 0.14, 0.20, 0.04],
          [s * 0.18, 0.19, -0.09], [s * 0.15, 0.28, -0.21]
        ], [0.005, 0.024, 0.024, 0.005], 6));

        // Doubles lames cristallines violettes en croissant
        gGlow.push(bladeGeo([
          [s * 0.13, 0.21, 0.01], [s * 0.24, 0.33, -0.09],
          [s * 0.34, 0.43, -0.22], [s * 0.38, 0.49, -0.34]
        ], [0.045, 0.062, 0.040, 0.003], 0.25, 6));
        gGlow.push(bladeGeo([
          [s * 0.19, 0.13, -0.08], [s * 0.30, 0.21, -0.20],
          [s * 0.37, 0.25, -0.33]
        ], [0.034, 0.044, 0.003], 0.25, 6));
        // Étoile astrale enchâssée sur la lame inférieure
        gGlow.push(xf(gemGeo(0.026, 0.044, 0.026), [s * 0.21, -0.07, 0.04], [0.2, s * 0.2, -s * 0.2]));
      }

      commit(gPlate, pal.plate, arm);
      commit(gTrim, pal.trim, arm);
      commit(gGlow, pal.glow, arm);
      if (gAlt.length) {
        const altMat = id === 'fond_eau' ? finMat : pal.accent;
        commit(gAlt, altMat, arm);
      }
    }

    /* ==================== 2 & 3. BRASSARDS, ÉPERONS DE COUDE & GRIFFES ÉLÉMENTAIRES (m.armL/R.k) ==================== */
    function buildForearmAndClaws(armK, s) {
      const gPlate = [], gTrim = [], gGlow = [], gAlt = [];

      // Avant-bras : coude (0,0,0) r=0.12 -> poignet (0,-0.50,+0.14) r=0.07
      // Brassard profilé centré vers [0, -0.26, +0.08]
      const ridgeAmt = id === 'fond_feu' || id === 'fond_ombre' ? 0.028 : 0.018;
      gPlate.push(cuffGeo([0, -0.09, 0.025], [0, -0.44, 0.125], 0.132, 0.094, s, ridgeAmt));

      // Plaque dorsale de gantelet liant le poignet à la patte avant
      gPlate.push(xf(
        armorShell(0.115, 0.055, 0.125, s, { keel: 0.16, innerFlat: 0.85 }),
        [0, -0.56, 0.23], [0.46, 0, 0]
      ));

      // Anneaux métalliques de bordure (coude & poignet) + serti runique externe
      const dirArm = [0, -0.50, 0.14];
      gTrim.push(ringAt([0, -0.10, 0.028], dirArm, 0.136, 0.015, 10));
      gTrim.push(ringAt([0, -0.43, 0.122], dirArm, 0.098, 0.014, 10));

      // Filigrane signature sur le brassard
      if (id === 'fond_nature') {
        // Liane d'or en spirale autour du brassard
        gTrim.push(curvedTube([
          [s * 0.08, -0.11, 0.11], [s * 0.13, -0.22, 0.07],
          [s * 0.06, -0.33, 0.18], [-s * 0.06, -0.41, 0.17]
        ], [0.013, 0.015, 0.014, 0.011], 5));
      } else {
        // Nervure longitudinale externe + serti de gemme
        gTrim.push(segGeo([s * 0.132, -0.12, 0.04], [s * 0.102, -0.42, 0.13], 0.015, 0.012, 5));
      }
      gTrim.push(ringAt([s * 0.122, -0.26, 0.085], [s * 0.95, 0.15, 0.25], 0.038, 0.010, 8));

      // Gemme runique luminescente au cœur du brassard
      gGlow.push(xf(gemGeo(0.028, 0.048, 0.032), [s * 0.128, -0.26, 0.088], [-0.27, s * 0.2, 0]));

      // Éperon / Lame / Nageoire arrière de coude ancrée à [0, -0.02, -0.12]
      gTrim.push(xf(new T.CylinderGeometry(0.028, 0.044, 0.08, 7), [0, -0.02, -0.10], [-1.25, 0, 0]));
      if (id === 'fond_feu') {
        gPlate.push(bladeGeo([
          [0, -0.02, -0.11], [s * 0.02, 0.03, -0.22], [s * 0.03, 0.10, -0.31]
        ], [0.038, 0.030, 0.003], 0.35, 6));
        gGlow.push(curvedTube([
          [0, -0.01, -0.13], [s * 0.02, 0.05, -0.25], [s * 0.03, 0.13, -0.35]
        ], [0.024, 0.016, 0.002], 5));
      } else if (id === 'fond_eau') {
        gTrim.push(curvedTube([
          [0, -0.02, -0.11], [s * 0.02, 0.04, -0.24], [s * 0.03, 0.10, -0.36]
        ], [0.016, 0.011, 0.003], 5));
        gAlt.push(bladeGeo([
          [0, -0.03, -0.11], [s * 0.02, 0.02, -0.23], [s * 0.03, 0.06, -0.37]
        ], [0.046, 0.068, 0.004], 0.18, 6));
      } else if (id === 'fond_nature') {
        gGlow.push(xf(crystalGeo(0.032, 0.21, 5), [0, -0.02, -0.12], [-1.15, s * 0.1, 0]));
        gGlow.push(xf(crystalGeo(0.022, 0.14, 5), [s * 0.02, -0.05, -0.13], [-1.45, s * 0.22, 0]));
      } else if (id === 'fond_lumiere') {
        gPlate.push(bladeGeo([
          [0, -0.02, -0.11], [s * 0.02, 0.05, -0.23], [s * 0.03, 0.12, -0.35]
        ], [0.038, 0.052, 0.004], 0.22, 6));
        gGlow.push(curvedTube([
          [0, -0.01, -0.12], [s * 0.02, 0.06, -0.25], [s * 0.03, 0.13, -0.36]
        ], [0.014, 0.012, 0.002], 5));
      } else {
        // fond_ombre : lame-croissant d'argent & violet
        gTrim.push(bladeGeo([
          [0, -0.02, -0.11], [s * 0.02, 0.04, -0.23], [s * 0.03, 0.13, -0.34]
        ], [0.034, 0.040, 0.003], 0.26, 6));
        gGlow.push(curvedTube([
          [0, -0.03, -0.13], [s * 0.02, 0.02, -0.26], [s * 0.03, 0.11, -0.37]
        ], [0.020, 0.018, 0.002], 5));
      }

      // 3 Griffes élémentaires de gantelet par patte avant (x = -0.14, 0, +0.14 ; y = -0.67, z = +0.46..+0.57)
      const toes = [-0.14, 0, 0.14];
      for (let i = 0; i < 3; i++) {
        const tx = toes[i];
        const mid = i === 1;
        const zBase = mid ? 0.39 : 0.37;
        const zTip = mid ? 0.59 : 0.55;
        const rBase = mid ? 0.040 : 0.034;

        // Douille métallique d'armure enserrant l'orteil
        gTrim.push(segGeo(
          [tx, -0.640, zBase - 0.06],
          [tx * 1.03, -0.646, zBase + 0.04],
          rBase * 1.08, rBase * 0.96, 6
        ));

        // Griffe courbée acérée et luminescente
        gGlow.push(curvedTube([
          [tx * 1.02, -0.646, zBase + 0.02],
          [tx * 1.05, -0.642, (zBase + zTip) * 0.50],
          [tx * 1.08, -0.664, zTip - 0.03],
          [tx * 1.10, -0.694, zTip + 0.02]
        ], [rBase * 0.88, rBase * 0.68, rBase * 0.36, 0.002], 6, 0.72, 1.15));
      }

      commit(gPlate, pal.plate, armK);
      commit(gTrim, pal.trim, armK);
      commit(gGlow, pal.glow, armK);
      if (gAlt.length) commit(gAlt, finMat || pal.accent, armK);
    }

    /* ==================== 4A. CUISSARDS ROYAUX DES PATTES ARRIÈRE (m.legL & m.legR) ==================== */
    function buildThighCuisse(leg, s) {
      const gPlate = [], gTrim = [], gGlow = [], gAlt = [];

      // Cuisse : (0,-0.10,+0.05) r=0.19 -> genou (0,-0.50,+0.20) r=0.125 (pente rotX ≈ -0.36)
      // Plaque externe épousant [s * 0.08, -0.22, +0.10]
      const shOpts = id === 'fond_eau'
        ? { scallop: 0.09, flare: 0.25, innerFlat: 0.45 }
        : id === 'fond_ombre'
          ? { keel: 0.18, point: 0.28, flare: 0.28, innerFlat: 0.45 }
          : id === 'fond_lumiere'
            ? { arch: 0.20, flare: 0.25, innerFlat: 0.48 }
            : { keel: 0.20, flare: 0.30, innerFlat: 0.45 };

      gPlate.push(xf(
        armorShell(0.145, 0.22, 0.19, s, shOpts),
        [s * 0.09, -0.22, 0.10], [-0.35, s * 0.12, -s * 0.08]
      ));
      // Garde-hanche supérieur profilé
      gPlate.push(xf(
        armorShell(0.13, 0.10, 0.15, s, { flare: 0.25, innerFlat: 0.4 }),
        [s * 0.10, -0.09, 0.04], [-0.22, s * 0.10, -s * 0.15]
      ));

      // Bordure métallique et arête du cuissard
      gTrim.push(curvedTube([
        [s * 0.05, -0.05, 0.21], [s * 0.21, -0.14, 0.18],
        [s * 0.21, -0.32, 0.14], [s * 0.12, -0.41, 0.23]
      ], [0.016, 0.022, 0.020, 0.015], 6));
      gTrim.push(ringAt([s * 0.21, -0.22, 0.11], [s * 0.96, 0.12, 0.20], 0.046, 0.011, 8));

      // Gemme élémentaire centrale sur le cuissard
      gGlow.push(xf(gemGeo(0.032, 0.056, 0.038), [s * 0.22, -0.22, 0.11], [-0.35, s * 0.18, 0]));

      // Accent signature du Fondateur sur la cuisse
      if (id === 'fond_feu') {
        gGlow.push(curvedTube([
          [s * 0.17, -0.15, -0.02], [s * 0.26, -0.12, -0.12], [s * 0.30, -0.08, -0.21]
        ], [0.030, 0.018, 0.002], 5));
      } else if (id === 'fond_eau') {
        gAlt.push(bladeGeo([
          [s * 0.16, -0.17, 0.02], [s * 0.24, -0.18, -0.11], [s * 0.26, -0.22, -0.25]
        ], [0.042, 0.064, 0.004], 0.18, 6));
      } else if (id === 'fond_nature') {
        gGlow.push(xf(crystalGeo(0.028, 0.15, 5), [s * 0.19, -0.13, 0.01], [-0.65, s * 0.2, -s * 0.55]));
      } else if (id === 'fond_lumiere') {
        gPlate.push(bladeGeo([
          [s * 0.16, -0.14, 0.02], [s * 0.24, -0.11, -0.11], [s * 0.27, -0.10, -0.23]
        ], [0.034, 0.046, 0.003], 0.22, 5));
      } else {
        gTrim.push(curvedTube([
          [s * 0.18, -0.15, 0.02], [s * 0.24, -0.22, -0.07], [s * 0.21, -0.31, -0.02]
        ], [0.005, 0.018, 0.005], 5));
      }

      commit(gPlate, pal.plate, leg);
      commit(gTrim, pal.trim, leg);
      commit(gGlow, pal.glow, leg);
      if (gAlt.length) commit(gAlt, finMat || pal.accent, leg);
    }

    /* ==================== 4B. GRÈVES DE TIBIA & ÉPERONS DE JARRET (m.legL/R.k) ==================== */
    function buildShinGreave(legK, s) {
      const gPlate = [], gTrim = [], gGlow = [], gAlt = [];

      // Tibia : genou (0,0,0) -> jarret (0,-0.34,-0.30) -> cheville (0,-0.50,-0.20)
      // Genouillère profilée couvrant l'avant du genou
      gPlate.push(xf(
        armorShell(0.115, 0.105, 0.115, s, { keel: 0.22, innerFlat: 0.85 }),
        [0, -0.02, 0.06], [0.45, 0, 0]
      ));

      // Grève blindée le long du tibia centrée vers [0, -0.20, -0.16]
      gPlate.push(cuffGeo([0, -0.05, -0.04], [0, -0.33, -0.29], 0.125, 0.095, s, 0.018));

      // Bordures métalliques : crête de genouillère + bague de jarret
      const dirShin = [0, -0.34, -0.30];
      gTrim.push(ringAt([0, -0.07, -0.06], dirShin, 0.126, 0.014, 10));
      gTrim.push(ringAt([0, -0.32, -0.28], dirShin, 0.098, 0.015, 10));
      gTrim.push(curvedTube([
        [0, 0.05, 0.12], [0, -0.02, 0.16], [0, -0.10, 0.07]
      ], [0.012, 0.020, 0.012], 5));

      // Éperon élémentaire arrière de jarret ancré au jarret -> [0, -0.34, -0.44]
      gTrim.push(xf(new T.CylinderGeometry(0.026, 0.042, 0.09, 7), [0, -0.34, -0.34], [-1.45, 0, 0]));
      if (id === 'fond_feu') {
        gPlate.push(bladeGeo([
          [0, -0.34, -0.33], [0, -0.33, -0.44], [0, -0.28, -0.54]
        ], [0.036, 0.028, 0.003], 0.34, 6));
        gGlow.push(curvedTube([
          [0, -0.34, -0.35], [0, -0.32, -0.46], [0, -0.26, -0.57]
        ], [0.024, 0.016, 0.002], 5));
      } else if (id === 'fond_eau') {
        gTrim.push(curvedTube([
          [0, -0.34, -0.33], [0, -0.32, -0.46], [0, -0.27, -0.58]
        ], [0.015, 0.010, 0.003], 5));
        gAlt.push(bladeGeo([
          [0, -0.34, -0.33], [0, -0.34, -0.45], [0, -0.31, -0.59]
        ], [0.044, 0.068, 0.004], 0.18, 6));
      } else if (id === 'fond_nature') {
        gGlow.push(xf(crystalGeo(0.032, 0.22, 5), [0, -0.34, -0.34], [-1.42, 0, 0]));
        gGlow.push(xf(crystalGeo(0.022, 0.14, 5), [s * 0.02, -0.37, -0.35], [-1.68, s * 0.18, 0]));
      } else if (id === 'fond_lumiere') {
        gPlate.push(bladeGeo([
          [0, -0.34, -0.33], [0, -0.31, -0.45], [0, -0.26, -0.57]
        ], [0.036, 0.050, 0.004], 0.22, 6));
        gGlow.push(curvedTube([
          [0, -0.33, -0.34], [0, -0.30, -0.46], [0, -0.25, -0.58]
        ], [0.014, 0.012, 0.002], 5));
      } else {
        gTrim.push(bladeGeo([
          [0, -0.34, -0.33], [0, -0.31, -0.45], [0, -0.24, -0.56]
        ], [0.034, 0.042, 0.003], 0.26, 6));
        gGlow.push(curvedTube([
          [0, -0.35, -0.35], [0, -0.33, -0.47], [0, -0.25, -0.58]
        ], [0.020, 0.016, 0.002], 5));
      }

      // Griffes élémentaires assorties sur la patte arrière (y = -0.56, z = +0.20..+0.27, zéro draw-call en plus)
      const hToes = [-0.12, 0, 0.12];
      for (let i = 0; i < 3; i++) {
        const tx = hToes[i];
        const mid = i === 1;
        const z0 = mid ? 0.12 : 0.10;
        const z1 = mid ? 0.27 : 0.23;
        const r = mid ? 0.032 : 0.027;
        gTrim.push(segGeo([tx, -0.535, z0 - 0.04], [tx, -0.540, z0 + 0.03], r * 1.05, r * 0.92, 5));
        gGlow.push(curvedTube([
          [tx, -0.540, z0 + 0.02],
          [tx * 1.04, -0.542, (z0 + z1) * 0.52],
          [tx * 1.08, -0.572, z1]
        ], [r * 0.85, r * 0.55, 0.002], 5, 0.72, 1.1));
      }

      commit(gPlate, pal.plate, legK);
      commit(gTrim, pal.trim, legK);
      commit(gGlow, pal.glow, legK);
      if (gAlt.length) commit(gAlt, finMat || pal.accent, legK);
    }

    /* ==================== ASSEMBLAGE SUR LES 4 MEMBRES ARTICULÉS ==================== */
    const arms = [[m.armL, -1], [m.armR, 1]];
    for (let i = 0; i < arms.length; i++) {
      const [arm, s] = arms[i];
      if (!arm) continue;
      buildPauldron(arm, s);
      if (arm.k) buildForearmAndClaws(arm.k, s);
    }

    const legs = [[m.legL, -1], [m.legR, 1]];
    for (let i = 0; i < legs.length; i++) {
      const [leg, s] = legs[i];
      if (!leg) continue;
      buildThighCuisse(leg, s);
      if (leg.k) buildShinGreave(leg.k, s);
    }
  }

  window.FondateursMembres = { build };
})();
