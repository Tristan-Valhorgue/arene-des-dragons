/* Arène des Dragons — Sculpteur 3D des Ailes Impériales des 5 Dragons Fondateurs Primordiaux
   (Pyrothar, Océanar, Sylvérian, Aurélios, Nocthéris).
   - Génère des textures PBR 512x512 procédurales (Albedo + Emissive) alignées sur les UV réels des membranes
   - Sculptures 3D attachées à k (épaule/coude/avant-bras) et h (poignet/ergot/pointes de doigts) :
     miroir symétrique automatique et battement 100 % synchronisé avec idleAnim et les ultimes. */
(function () {
  'use strict';

  const WING_TEX_CACHE = {};

  // Coordonnées locales exactes des polygones d'ailes de buildDragon (index.html)
  const WB_STD = [
    [0, 0], [0.60, 0.44], [1.15, 0.72],
    [2.35, 1.00], [2.02, 0.52], [2.25, 0.20], [1.82, -0.02],
    [1.80, -0.45], [1.40, -0.40], [1.22, -0.78], [0.86, -0.42], [0.55, -0.52], [0.12, -0.30]
  ];
  const WB_FEATHER = [
    [0, 0], [0.55, 0.50], [1.10, 0.78],
    [2.10, 1.00], [1.75, 0.62], [2.00, 0.50], [1.60, 0.30],
    [1.85, 0.05], [1.40, -0.05], [1.50, -0.40], [1.05, -0.30], [1.00, -0.60], [0.60, -0.40], [0.25, -0.50]
  ];

  // PRNG déterministe (Mulberry32) pour des textures constantes et reproductibles
  function makeRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ==================== 1. TEXTURES PBR 512x512 PAR FONDATEUR (CACHÉES) ==================== */
  function getWingTextures(id, T) {
    if (WING_TEX_CACHE[id]) return WING_TEX_CACHE[id];
    if (typeof document === 'undefined') return null;

    const SZ = 512;
    const cCol = document.createElement('canvas'); cCol.width = cCol.height = SZ;
    const cLum = document.createElement('canvas'); cLum.width = cLum.height = SZ;
    const xC = cCol.getContext('2d');
    const xL = cLum.getContext('2d');

    const isFe = id === 'fond_lumiere';
    const WP = isFe ? WB_FEATHER : WB_STD;
    // Correspondance exacte avec memb() : u = x/2.4, v = (y+0.8)/1.85, flipY = true -> cy = (1-v)*SZ
    const P = (x, y) => [(x / 2.4) * SZ, (1 - (y + 0.8) / 1.85) * SZ];
    const V = i => P(WP[i][0], WP[i][1]);

    const shoulder = V(0), elbow = V(1), wrist = V(2);
    const tips = [V(3), V(5), V(7), V(9)];
    const scallops = isFe ? [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] : [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

    const traceBorder = ctx => {
      ctx.beginPath();
      scallops.forEach((idx, i) => {
        const pt = V(idx);
        if (i === 0) ctx.moveTo(pt[0], pt[1]);
        else ctx.lineTo(pt[0], pt[1]);
      });
    };

    const seedMap = { fond_feu: 101, fond_eau: 202, fond_nature: 303, fond_lumiere: 404, fond_ombre: 505 };
    const rnd = makeRng(seedMap[id] || 777);

    xL.fillStyle = '#000000';
    xL.fillRect(0, 0, SZ, SZ);
    xC.lineCap = xL.lineCap = 'round';
    xC.lineJoin = xL.lineJoin = 'round';

    if (id === 'fond_feu') {
      /* --- PYROTHAR : Cuir volcanique charbon-cramoisi, veines de lave en fusion & bordures braises d'or --- */
      const bg = xC.createLinearGradient(0, 0, SZ * 0.9, SZ);
      bg.addColorStop(0, '#160706');
      bg.addColorStop(0.28, '#2d0c09');
      bg.addColorStop(0.65, '#59160d');
      bg.addColorStop(0.88, '#8f240e');
      bg.addColorStop(1, '#c94312');
      xC.fillStyle = bg;
      xC.fillRect(0, 0, SZ, SZ);

      // Grain de cuir brûlé et stries thermiques
      for (let i = 0; i < 320; i++) {
        const gx = rnd() * SZ, gy = rnd() * SZ, gr = 4 + rnd() * 18;
        xC.fillStyle = rnd() > 0.45 ? 'rgba(18,4,3,0.22)' : 'rgba(140,35,12,0.14)';
        xC.beginPath();
        xC.ellipse(gx, gy, gr, gr * 0.45, rnd() * Math.PI, 0, Math.PI * 2);
        xC.fill();
      }

      // Lueur diffuse de braise vers la bordure inférieure
      const lg = xL.createRadialGradient(wrist[0], wrist[1] + 120, 40, wrist[0] + 60, SZ * 0.78, SZ * 0.75);
      lg.addColorStop(0, 'rgba(90,18,0,0.28)');
      lg.addColorStop(0.7, 'rgba(210,45,0,0.22)');
      lg.addColorStop(1, 'rgba(255,95,12,0.45)');
      xL.fillStyle = lg;
      xL.fillRect(0, 0, SZ, SZ);

      // Rivières de lave ramifiées depuis le poignet et le coude
      const drawLavaBranch = (x0, y0, x1, y1, w, depth) => {
        const mx = (x0 + x1) * 0.5 + (rnd() - 0.5) * 34;
        const my = (y0 + y1) * 0.5 + (rnd() - 0.5) * 34;
        const strokeQuad = (ctx, col, lw, a) => {
          ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = lw;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
          ctx.restore();
        };
        strokeQuad(xC, '#ff4500', w * 2.1, 0.55);
        strokeQuad(xC, '#ff9a1f', w * 1.15, 0.85);
        strokeQuad(xC, '#fff0a8', w * 0.5, 0.92);
        strokeQuad(xL, '#ff3300', w * 2.8, 0.72);
        strokeQuad(xL, '#ff8c14', w * 1.4, 0.92);
        strokeQuad(xL, '#fff4bd', w * 0.55, 0.98);

        if (depth > 0) {
          for (let b = 0; b < 2; b++) {
            const bx = mx + (rnd() - 0.35) * 95;
            const by = my + (rnd() - 0.25) * 105;
            drawLavaBranch(mx, my, bx, by, w * 0.56, depth - 1);
          }
        }
      };

      tips.forEach((t, idx) => {
        drawLavaBranch(wrist[0], wrist[1], t[0], t[1], 3.8 - idx * 0.35, 2);
      });
      drawLavaBranch(elbow[0], elbow[1], V(11)[0], V(11)[1], 3.2, 2);
      drawLavaBranch(shoulder[0] + 20, shoulder[1], V(12)[0], V(12)[1], 2.8, 1);

      // Cellules volcaniques craquelées entre les doigts
      for (let i = 0; i < 3; i++) {
        const a = tips[i], b = tips[i + 1];
        for (let k = 1; k <= 3; k++) {
          const f = k / 4;
          const ax = wrist[0] + (a[0] - wrist[0]) * f, ay = wrist[1] + (a[1] - wrist[1]) * f;
          const bx = wrist[0] + (b[0] - wrist[0]) * f, by = wrist[1] + (b[1] - wrist[1]) * f;
          drawLavaBranch(ax, ay, bx, by, 1.7, 0);
        }
      }

      // Bordure festonnée incandescente & filigrane d'or brûlé
      traceBorder(xC); xC.strokeStyle = '#ff6a14'; xC.lineWidth = 14; xC.stroke();
      traceBorder(xC); xC.strokeStyle = '#ffd166'; xC.lineWidth = 5; xC.stroke();
      traceBorder(xL); xL.strokeStyle = '#ff4500'; xL.lineWidth = 16; xL.stroke();
      traceBorder(xL); xL.strokeStyle = '#ffd978'; xL.lineWidth = 5.5; xL.stroke();

      // Braises étincelantes
      for (let i = 0; i < 65; i++) {
        const ex = rnd() * SZ, ey = rnd() * SZ, er = 1.2 + rnd() * 2.8;
        xC.fillStyle = '#ffd166'; xC.beginPath(); xC.arc(ex, ey, er, 0, Math.PI * 2); xC.fill();
        xL.fillStyle = '#ffae2b'; xL.beginPath(); xL.arc(ex, ey, er * 1.4, 0, Math.PI * 2); xL.fill();
      }
    } else if (id === 'fond_eau') {
      /* --- OCÉANAR : Nageoires saphir translucides, rayons turquoise bioluminescents & vagues runiques --- */
      const bg = xC.createLinearGradient(0, 0, SZ, SZ);
      bg.addColorStop(0, '#051a36');
      bg.addColorStop(0.35, '#0b3d6e');
      bg.addColorStop(0.72, '#146da3');
      bg.addColorStop(1, '#26a9cf');
      xC.fillStyle = bg;
      xC.fillRect(0, 0, SZ, SZ);

      // Rayons de nageoire nacrés rayonnant depuis le poignet et le coude
      for (let i = 0; i < 42; i++) {
        const ox = i < 14 ? elbow[0] : wrist[0];
        const oy = i < 14 ? elbow[1] : wrist[1];
        const ang = i < 14 ? (1.05 + (i / 14) * 1.25) : (-0.15 + ((i - 14) / 28) * 1.85);
        const len = 280 + rnd() * 240;
        const ex = ox + Math.cos(ang) * len, ey = oy + Math.sin(ang) * len;
        const hot = (i % 3) === 0;
        xC.strokeStyle = hot ? 'rgba(186,242,255,0.52)' : 'rgba(56,189,248,0.26)';
        xC.lineWidth = hot ? 2.6 : 1.4;
        xC.beginPath(); xC.moveTo(ox, oy); xC.lineTo(ex, ey); xC.stroke();
        if (hot) {
          xL.strokeStyle = 'rgba(34,211,238,0.62)';
          xL.lineWidth = 2.6;
          xL.beginPath(); xL.moveTo(ox, oy); xL.lineTo(ex, ey); xL.stroke();
        }
      }

      // Nervures principales turquoise bioluminescentes sur les 4 doigts
      tips.forEach(t => {
        xC.strokeStyle = '#7ee8ff'; xC.lineWidth = 5;
        xC.beginPath(); xC.moveTo(wrist[0], wrist[1]); xC.lineTo(t[0], t[1]); xC.stroke();
        xL.strokeStyle = '#0ea5e9'; xL.lineWidth = 10;
        xL.beginPath(); xL.moveTo(wrist[0], wrist[1]); xL.lineTo(t[0], t[1]); xL.stroke();
        xL.strokeStyle = '#d8f8ff'; xL.lineWidth = 3.5;
        xL.beginPath(); xL.moveTo(wrist[0], wrist[1]); xL.lineTo(t[0], t[1]); xL.stroke();
      });

      // Vagues runiques aqua ondulantes à travers les baies de la membrane
      for (let w = 0; w < 6; w++) {
        const r = 75 + w * 56;
        const drawWave = (ctx, col, lw, a) => {
          ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = lw;
          ctx.beginPath();
          for (let s = 0; s <= 40; s++) {
            const ang = -0.15 + (s / 40) * 1.95;
            const rip = Math.sin(s * 0.9 + w * 1.4) * 9;
            const px = wrist[0] + Math.cos(ang) * (r + rip);
            const py = wrist[1] + Math.sin(ang) * (r + rip);
            if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke(); ctx.restore();
        };
        drawWave(xC, '#d8e8f8', 2.2, 0.52);
        drawWave(xL, '#38bdf8', 4.8, 0.48);
        drawWave(xL, '#e0faff', 1.8, 0.78);
      }

      // Liseré platine & écume lumineuse sur la bordure festonnée
      traceBorder(xC); xC.strokeStyle = '#38bdf8'; xC.lineWidth = 12; xC.stroke();
      traceBorder(xC); xC.strokeStyle = '#e6f7ff'; xC.lineWidth = 4; xC.stroke();
      traceBorder(xL); xL.strokeStyle = '#22d3ee'; xL.lineWidth = 14; xL.stroke();
      traceBorder(xL); xL.strokeStyle = '#e0ffff'; xL.lineWidth = 4.2; xL.stroke();

      // Perles bioluminescentes
      for (let i = 0; i < 75; i++) {
        const bx = rnd() * SZ, by = rnd() * SZ, br = 1.2 + rnd() * 3.0;
        xC.fillStyle = 'rgba(224,250,255,0.75)'; xC.beginPath(); xC.arc(bx, by, br, 0, Math.PI * 2); xC.fill();
        xL.fillStyle = 'rgba(126,232,255,0.88)'; xL.beginPath(); xL.arc(bx, by, br * 1.35, 0, Math.PI * 2); xL.fill();
      }
    } else if (id === 'fond_nature') {
      /* --- SYLVÉRIAN : Ailes-feuilles émeraude botaniques, nervures dorées & pollen lumineux --- */
      const bg = xC.createLinearGradient(0, 0, SZ, SZ);
      bg.addColorStop(0, '#0a2917');
      bg.addColorStop(0.32, '#144d2b');
      bg.addColorStop(0.70, '#22753f');
      bg.addColorStop(1, '#3da158');
      xC.fillStyle = bg;
      xC.fillRect(0, 0, SZ, SZ);

      // Texture organique de chlorophylle et feuilles superposées
      for (let i = 0; i < 160; i++) {
        const lx = rnd() * SZ, ly = rnd() * SZ, lr = 8 + rnd() * 22;
        xC.fillStyle = rnd() > 0.5 ? 'rgba(74,222,128,0.10)' : 'rgba(8,32,18,0.18)';
        xC.beginPath();
        xC.ellipse(lx, ly, lr, lr * 0.38, rnd() * Math.PI, 0, Math.PI * 2);
        xC.fill();
      }

      // Nervures botaniques pennées (feuilles royales) le long de chaque doigt et du bras
      const drawLeafRib = (p0, p1, pairs) => {
        const dx = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dx, dy) || 1;
        const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
        // Nervure centrale dorée + sève émeraude lumineuse
        xC.strokeStyle = '#e5b83b'; xC.lineWidth = 4.2;
        xC.beginPath(); xC.moveTo(p0[0], p0[1]); xC.lineTo(p1[0], p1[1]); xC.stroke();
        xL.strokeStyle = '#22c55e'; xL.lineWidth = 8.5;
        xL.beginPath(); xL.moveTo(p0[0], p0[1]); xL.lineTo(p1[0], p1[1]); xL.stroke();
        xL.strokeStyle = '#bbf7d0'; xL.lineWidth = 2.6;
        xL.beginPath(); xL.moveTo(p0[0], p0[1]); xL.lineTo(p1[0], p1[1]); xL.stroke();

        for (let k = 1; k <= pairs; k++) {
          const f = k / (pairs + 1);
          const bx = p0[0] + dx * f, by = p0[1] + dy * f;
          const vlen = (1 - Math.abs(f - 0.45)) * 58;
          for (const side of [-1, 1]) {
            const ex = bx + (ux * 0.65 + nx * side * 0.78) * vlen;
            const ey = by + (uy * 0.65 + ny * side * 0.78) * vlen;
            const cx = bx + (ux * 0.25 + nx * side * 0.55) * vlen;
            const cy = by + (uy * 0.25 + ny * side * 0.55) * vlen;
            xC.strokeStyle = 'rgba(240,196,65,0.68)'; xC.lineWidth = 1.8;
            xC.beginPath(); xC.moveTo(bx, by); xC.quadraticCurveTo(cx, cy, ex, ey); xC.stroke();
            xL.strokeStyle = 'rgba(74,222,128,0.52)'; xL.lineWidth = 2.1;
            xL.beginPath(); xL.moveTo(bx, by); xL.quadraticCurveTo(cx, cy, ex, ey); xL.stroke();
          }
        }
      };

      tips.forEach(t => drawLeafRib(wrist, t, 6));
      drawLeafRib(elbow, V(11), 5);
      drawLeafRib(shoulder, V(12), 4);

      // Filigrane botanique doré & émeraude sur le bord festonné
      traceBorder(xC); xC.strokeStyle = '#15803d'; xC.lineWidth = 13; xC.stroke();
      traceBorder(xC); xC.strokeStyle = '#f0c43e'; xC.lineWidth = 4.6; xC.stroke();
      traceBorder(xL); xL.strokeStyle = '#4ade80'; xL.lineWidth = 11; xL.stroke();
      traceBorder(xL); xL.strokeStyle = '#fde047'; xL.lineWidth = 3.2; xL.stroke();

      // Paillettes de pollen lumineux émeraude et or
      for (let i = 0; i < 95; i++) {
        const px = rnd() * SZ, py = rnd() * SZ, pr = 1.2 + rnd() * 2.8;
        const goldDot = rnd() > 0.45;
        xC.fillStyle = goldDot ? '#fde047' : '#86efac';
        xC.beginPath(); xC.arc(px, py, pr, 0, Math.PI * 2); xC.fill();
        xL.fillStyle = goldDot ? '#facc15' : '#4ade80';
        xL.beginPath(); xL.arc(px, py, pr * 1.45, 0, Math.PI * 2); xL.fill();
      }
    } else if (id === 'fond_lumiere') {
      /* --- AURÉLIOS : Ailes d'ange ivoire-blanc lumineux, plumes sculptées trempées dans l'or liquide --- */
      const bg = xC.createLinearGradient(0, 0, SZ, SZ);
      bg.addColorStop(0, '#fffdf7');
      bg.addColorStop(0.45, '#f7efe0');
      bg.addColorStop(0.80, '#efdba8');
      bg.addColorStop(1, '#e6b83c');
      xC.fillStyle = bg;
      xC.fillRect(0, 0, SZ, SZ);

      // Lueur solaire douce globale
      const sunG = xL.createRadialGradient(wrist[0], wrist[1], 15, wrist[0] + 70, wrist[1] + 140, SZ * 0.85);
      sunG.addColorStop(0, 'rgba(255,244,200,0.65)');
      sunG.addColorStop(0.5, 'rgba(255,210,102,0.28)');
      sunG.addColorStop(1, 'rgba(245,178,42,0.52)');
      xL.fillStyle = sunG;
      xL.fillRect(0, 0, SZ, SZ);

      // Fonction de tracé d'une plume angélique détaillée (rachis, barbes, pointe d'or liquide)
      const drawFeather = (x0, y0, ang, len, wid, goldTip) => {
        xC.save(); xC.translate(x0, y0); xC.rotate(ang);
        const fg = xC.createLinearGradient(0, 0, len, 0);
        fg.addColorStop(0, '#fffef9');
        fg.addColorStop(1 - goldTip, '#f7f0e2');
        fg.addColorStop(1 - goldTip * 0.55, '#f5c74c');
        fg.addColorStop(1, '#ffd96b');

        xC.fillStyle = fg;
        xC.beginPath();
        xC.moveTo(0, 0);
        xC.bezierCurveTo(len * 0.25, -wid, len * 0.78, -wid * 0.85, len, 0);
        xC.bezierCurveTo(len * 0.78, wid * 0.85, len * 0.25, wid, 0, 0);
        xC.closePath();
        xC.fill();

        // Ombre champagne entre plumes pour le relief
        xC.strokeStyle = 'rgba(180,145,82,0.45)';
        xC.lineWidth = 1.4;
        xC.stroke();

        // Barbes fines diagonales
        xC.strokeStyle = 'rgba(218,175,78,0.34)';
        xC.lineWidth = 1;
        for (let b = 0.14; b < 0.92; b += 0.085) {
          const bx = len * b, bw = wid * Math.sin(b * Math.PI) * 0.88;
          xC.beginPath();
          xC.moveTo(bx, 0); xC.lineTo(bx + len * 0.05, -bw);
          xC.moveTo(bx, 0); xC.lineTo(bx + len * 0.05, bw);
          xC.stroke();
        }
        // Rachis doré central
        xC.strokeStyle = '#f5cb5c';
        xC.lineWidth = 1.8;
        xC.beginPath(); xC.moveTo(0, 0); xC.lineTo(len * 0.95, 0); xC.stroke();
        xC.restore();

        // Émissif sur la pointe d'or liquide et le rachis
        xL.save(); xL.translate(x0, y0); xL.rotate(ang);
        const eg = xL.createLinearGradient(len * 0.45, 0, len, 0);
        eg.addColorStop(0, 'rgba(255,220,120,0)');
        eg.addColorStop(0.55, 'rgba(255,205,72,0.55)');
        eg.addColorStop(1, 'rgba(255,245,195,0.95)');
        xL.fillStyle = eg;
        xL.beginPath();
        xL.moveTo(len * 0.45, 0);
        xL.bezierCurveTo(len * 0.65, -wid * 0.72, len * 0.85, -wid * 0.65, len, 0);
        xL.bezierCurveTo(len * 0.85, wid * 0.65, len * 0.65, wid * 0.72, len * 0.45, 0);
        xL.closePath();
        xL.fill();
        xL.strokeStyle = 'rgba(255,235,165,0.68)';
        xL.lineWidth = 1.6;
        xL.beginPath(); xL.moveTo(0, 0); xL.lineTo(len * 0.96, 0); xL.stroke();
        xL.restore();
      };

      // Rangée de rémiges primaires (poignet -> éventail extérieur)
      for (let i = 0; i < 16; i++) {
        const t = i / 15;
        const ang = -0.28 + t * 1.82;
        const len = 250 + Math.sin(t * Math.PI * 0.75) * 95;
        drawFeather(wrist[0] - 8, wrist[1] + 6, ang, len, 22, 0.34);
      }
      // Rangée de rémiges secondaires (bras épaule -> coude -> poignet)
      for (let i = 0; i < 13; i++) {
        const t = i / 12;
        const ox = shoulder[0] + (wrist[0] - shoulder[0]) * t;
        const oy = shoulder[1] + (wrist[1] - shoulder[1]) * t;
        const ang = 1.15 + (1 - t) * 0.42;
        drawFeather(ox, oy, ang, 220 + t * 65, 20, 0.30);
      }
      // Rangée de tectrices dorées (couvertures supérieures)
      for (let i = 0; i < 11; i++) {
        const t = i / 10;
        const ox = shoulder[0] + (wrist[0] - shoulder[0]) * t * 1.05;
        const oy = shoulder[1] + (wrist[1] - shoulder[1]) * t * 1.05;
        drawFeather(ox, oy, 0.95 + (1 - t) * 0.35, 115 + t * 35, 16, 0.45);
      }

      // Rayons solaires sacrés depuis le poignet + bordure d'or liquide
      for (let r = 0; r < 12; r++) {
        const a = -0.3 + (r / 11) * 2.1;
        xL.strokeStyle = 'rgba(255,244,196,0.55)';
        xL.lineWidth = 2.2;
        xL.beginPath(); xL.moveTo(wrist[0], wrist[1]); xL.lineTo(wrist[0] + Math.cos(a) * 165, wrist[1] + Math.sin(a) * 165); xL.stroke();
      }
      traceBorder(xC); xC.strokeStyle = '#f0b92b'; xC.lineWidth = 10; xC.stroke();
      traceBorder(xL); xL.strokeStyle = '#ffe58f'; xL.lineWidth = 10; xL.stroke();
    } else {
      /* --- NOCTHÉRIS (fond_ombre) : Nuit cosmique améthyste, nébuleuses violettes, constellations & dentelle d'argent --- */
      const bg = xC.createLinearGradient(0, 0, SZ, SZ);
      bg.addColorStop(0, '#090414');
      bg.addColorStop(0.35, '#190b38');
      bg.addColorStop(0.72, '#2d145c');
      bg.addColorStop(1, '#481d80');
      xC.fillStyle = bg;
      xC.fillRect(0, 0, SZ, SZ);

      // Voiles de nébuleuse cosmique violette-orchidée
      for (let n = 0; n < 14; n++) {
        const nx = 60 + rnd() * (SZ - 100), ny = 60 + rnd() * (SZ - 100);
        const nr = 55 + rnd() * 110;
        const ng = xC.createRadialGradient(nx, ny, 4, nx, ny, nr);
        const violet = n % 2 === 0;
        ng.addColorStop(0, violet ? 'rgba(192,132,252,0.34)' : 'rgba(99,102,241,0.28)');
        ng.addColorStop(0.55, violet ? 'rgba(139,92,246,0.14)' : 'rgba(67,56,202,0.12)');
        ng.addColorStop(1, 'rgba(0,0,0,0)');
        xC.fillStyle = ng; xC.fillRect(0, 0, SZ, SZ);

        const nl = xL.createRadialGradient(nx, ny, 2, nx, ny, nr * 0.85);
        nl.addColorStop(0, violet ? 'rgba(168,85,247,0.42)' : 'rgba(129,140,248,0.28)');
        nl.addColorStop(1, 'rgba(0,0,0,0)');
        xL.fillStyle = nl; xL.fillRect(0, 0, SZ, SZ);
      }

      // Nervures argent-lune le long des doigts
      tips.forEach(t => {
        xC.strokeStyle = 'rgba(216,226,245,0.65)'; xC.lineWidth = 3.2;
        xC.beginPath(); xC.moveTo(wrist[0], wrist[1]); xC.lineTo(t[0], t[1]); xC.stroke();
        xL.strokeStyle = 'rgba(192,132,252,0.75)'; xL.lineWidth = 4.5;
        xL.beginPath(); xL.moveTo(wrist[0], wrist[1]); xL.lineTo(t[0], t[1]); xL.stroke();
      });

      // Constellations d'argent reliées dans chaque baie de l'aile
      const starPts = [];
      for (let s = 0; s < 34; s++) {
        starPts.push([45 + rnd() * (SZ - 90), 55 + rnd() * (SZ - 110)]);
      }
      xC.strokeStyle = 'rgba(226,232,240,0.48)'; xC.lineWidth = 1.25;
      xL.strokeStyle = 'rgba(203,213,225,0.58)'; xL.lineWidth = 1.5;
      for (let i = 0; i < starPts.length; i++) {
        for (let j = i + 1; j < starPts.length; j++) {
          const d = Math.hypot(starPts[i][0] - starPts[j][0], starPts[i][1] - starPts[j][1]);
          if (d > 28 && d < 92) {
            xC.beginPath(); xC.moveTo(starPts[i][0], starPts[i][1]); xC.lineTo(starPts[j][0], starPts[j][1]); xC.stroke();
            xL.beginPath(); xL.moveTo(starPts[i][0], starPts[i][1]); xL.lineTo(starPts[j][0], starPts[j][1]); xL.stroke();
          }
        }
      }

      // Étoiles scintillantes à 4 branches & poussière stellaire
      const drawStar4 = (ctx, x, y, r, col) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.25, y - r * 0.25);
        ctx.lineTo(x + r, y); ctx.lineTo(x + r * 0.25, y + r * 0.25);
        ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.25, y + r * 0.25);
        ctx.lineTo(x - r, y); ctx.lineTo(x - r * 0.25, y - r * 0.25);
        ctx.closePath(); ctx.fill();
      };
      starPts.forEach((pt, idx) => {
        const sr = idx % 3 === 0 ? 7.5 : 4.5;
        drawStar4(xC, pt[0], pt[1], sr, '#f8fafc');
        drawStar4(xL, pt[0], pt[1], sr * 1.15, idx % 4 === 0 ? '#e9d5ff' : '#ffffff');
      });
      for (let i = 0; i < 140; i++) {
        const sx = rnd() * SZ, sy = rnd() * SZ, sr = 0.7 + rnd() * 1.6;
        xC.fillStyle = 'rgba(241,245,249,0.8)'; xC.beginPath(); xC.arc(sx, sy, sr, 0, Math.PI * 2); xC.fill();
        xL.fillStyle = rnd() > 0.4 ? '#e2e8f0' : '#c084fc'; xL.beginPath(); xL.arc(sx, sy, sr * 1.2, 0, Math.PI * 2); xL.fill();
      }

      // Croissants lunaires astraux gravés dans les membranes
      [[155, 290, 14], [335, 220, 16], [285, 365, 13]].forEach(([mx, my, mr]) => {
        const drawCrescent = (ctx, col) => {
          ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.arc(mx, my, mr, 0.4, Math.PI * 1.7); ctx.stroke();
          ctx.restore();
        };
        drawCrescent(xC, '#e2e8f0');
        drawCrescent(xL, '#d8b4fe');
      });

      // Dentelle d'argent & lueur améthyste sur le bord festonné
      traceBorder(xC); xC.strokeStyle = '#7e22ce'; xC.lineWidth = 12; xC.stroke();
      traceBorder(xC); xC.strokeStyle = '#e2e8f0'; xC.lineWidth = 3.6; xC.setLineDash([7, 4]); xC.stroke(); xC.setLineDash([]);
      traceBorder(xL); xL.strokeStyle = '#a855f7'; xL.lineWidth = 13; xL.stroke();
      traceBorder(xL); xL.strokeStyle = '#f1f5f9'; xL.lineWidth = 3.4; xL.setLineDash([7, 4]); xL.stroke(); xL.setLineDash([]);
    }

    const mkTex = cv => {
      const t = new T.CanvasTexture(cv);
      t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
      t.encoding = T.sRGBEncoding;
      t.anisotropy = 4;
      t.needsUpdate = true;
      return t;
    };

    return (WING_TEX_CACHE[id] = { col: mkTex(cCol), lum: mkTex(cLum) });
  }

  /* ==================== 2. SCULPTURE 3D DES AILES IMPÉRIALES ==================== */
  function build(m, c, ctx) {
    if (!m || !c || !ctx) return;
    const { T, PI, add, seg, pal } = ctx;
    const id = c.id;
    const isFe = id === 'fond_lumiere';
    const tex = getWingTextures(id, T);

    // Coordonnées locales exactes dans k et h
    const elbow = isFe ? [0.55, 0.50] : [0.60, 0.44];
    const wrist = isFe ? [1.10, 0.78] : [1.15, 0.72];
    const fingers = isFe
      ? [[1.00, 0.22], [0.90, -0.28], [0.75, -0.73], [0.40, -1.18]]
      : [[1.20, 0.28], [1.10, -0.52], [0.65, -1.17], [0.07, -1.50]];

    const armAng = Math.atan2(elbow[1], elbow[0]);
    const foreAng = Math.atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]);
    const armNx = -Math.sin(armAng), armNy = Math.cos(armAng);
    const foreNx = -Math.sin(foreAng), foreNy = Math.cos(foreAng);

    // Géométries partagées entre aile gauche et aile droite (légères & optimisées mobile)
    const gShoulderPlate = new T.OctahedronGeometry(0.115, 0);
    const gShoulderRing = new T.TorusGeometry(0.095, 0.022, 6, 12);
    const gElbowGuard = new T.OctahedronGeometry(0.095, 0);
    const gWristCuff = new T.CylinderGeometry(0.078, 0.088, 0.13, 8);
    const gWristGem = new T.OctahedronGeometry(0.055, 0);

    // Crête de coude élémentaire
    const gElbowCrest = id === 'fond_ombre'
      ? new T.TorusGeometry(0.085, 0.018, 6, 10, PI * 1.25)
      : id === 'fond_eau'
        ? new T.OctahedronGeometry(0.085, 0)
        : new T.ConeGeometry(0.048, 0.24, 6);

    // Ergot / griffe de poignet élémentaire
    const gThumbBase = new T.ConeGeometry(0.048, 0.19, 6);
    const gThumbTip = id === 'fond_ombre'
      ? new T.TorusGeometry(0.105, 0.022, 6, 12, PI * 1.18)
      : id === 'fond_eau'
        ? new T.OctahedronGeometry(0.095, 0)
        : id === 'fond_nature'
          ? new T.OctahedronGeometry(0.078, 0)
          : new T.ConeGeometry(0.036, 0.26, 6);

    // Ornements de pointes de doigts élémentaires
    const gTip = id === 'fond_lumiere'
      ? new T.ConeGeometry(0.044, 0.34, 6)
      : id === 'fond_feu'
        ? new T.ConeGeometry(0.034, 0.24, 6)
        : id === 'fond_eau'
          ? new T.OctahedronGeometry(0.068, 0)
          : id === 'fond_nature'
            ? new T.OctahedronGeometry(0.062, 0)
            : new T.OctahedronGeometry(0.060, 0);

    const seenMats = new Set();
    const upgradeMembrane = root => {
      if (!tex || !root) return;
      root.traverse(o => {
        if (!o.isMesh || !o.material || o.material.side !== T.DoubleSide) return;
        const mt = o.material;
        if (seenMats.has(mt)) return;
        seenMats.add(mt);

        mt.side = T.DoubleSide;
        mt.color.set('#ffffff');
        mt.map = tex.col;
        mt.emissiveMap = tex.lum;
        mt.emissive = new T.Color('#ffffff');
        if (id === 'fond_feu') {
          mt.emissiveIntensity = 1.15; mt.roughness = 0.44; mt.metalness = 0.24;
        } else if (id === 'fond_eau') {
          mt.emissiveIntensity = 1.05; mt.roughness = 0.20; mt.metalness = 0.30;
          mt.transparent = true; mt.opacity = 0.88;
        } else if (id === 'fond_nature') {
          mt.emissiveIntensity = 0.92; mt.roughness = 0.36; mt.metalness = 0.22;
        } else if (id === 'fond_lumiere') {
          mt.emissiveIntensity = 0.68; mt.roughness = 0.24; mt.metalness = 0.36;
        } else {
          mt.emissiveIntensity = 1.08; mt.roughness = 0.34; mt.metalness = 0.32;
        }
        mt.userData = mt.userData || {};
        mt.userData.e = mt.emissive.clone();
        mt.needsUpdate = true;
      });
    };

    const wings = [m.wingL, m.wingR];
    for (let wi = 0; wi < wings.length; wi++) {
      const w = wings[wi];
      if (!w || !w.children || !w.children.length) continue;
      const k = w.children[0];
      const h = w.h;
      if (!k || !h) continue;

      // 1) Mise à niveau PBR des membranes (k + h)
      upgradeMembrane(k);
      upgradeMembrane(h);

      // 2) Fermoir d'épaule blindé + anneau de filigrane sur k (0.05, 0.04, 0.02)
      add(gShoulderPlate, pal.plate, k, [0.05, 0.04, 0.02], [0, 0, armAng], [1.45, 0.95, 0.62]);
      add(gShoulderRing, pal.trim, k, [0.06, 0.045, 0.022], [0.25, 0.55, armAng], [1.15, 0.95, 0.9]);

      // 3) Poutres de bord d'attaque renforcées (épaule -> coude -> poignet)
      seg(
        [0.04 + armNx * 0.048, 0.03 + armNy * 0.048, 0.022],
        [elbow[0] + armNx * 0.042, elbow[1] + armNy * 0.042, 0.022],
        0.036, 0.028, pal.trim, k, 6
      );
      seg(
        [elbow[0] + foreNx * 0.038, elbow[1] + foreNy * 0.038, 0.022],
        [wrist[0] - 0.02 + foreNx * 0.032, wrist[1] - 0.01 + foreNy * 0.032, 0.022],
        0.030, 0.022, pal.trim, k, 6
      );

      // 4) Protège-coude blindé + crête élémentaire sur k
      const midAng = (armAng + foreAng) * 0.5;
      add(gElbowGuard, pal.plate, k, [elbow[0], elbow[1] + 0.022, 0.024], [0, 0, midAng], [1.35, 0.85, 0.62]);
      if (id === 'fond_ombre') {
        add(gElbowCrest, pal.trim, k, [elbow[0] - 0.03, elbow[1] + 0.095, 0.024], [0, 0, 0.45], [1.0, 1.0, 0.8]);
      } else if (id === 'fond_eau') {
        add(gElbowCrest, pal.glow, k, [elbow[0] - 0.03, elbow[1] + 0.11, 0.024], [0, 0, 0.35], [0.55, 1.85, 0.45]);
      } else if (id === 'fond_lumiere') {
        add(gElbowCrest, pal.gold, k, [elbow[0] - 0.02, elbow[1] + 0.115, 0.024], [0, 0, -0.35], [0.75, 1.15, 0.35]);
      } else {
        add(gElbowCrest, id === 'fond_feu' ? pal.glow : pal.trim, k, [elbow[0] - 0.03, elbow[1] + 0.12, 0.024], [0, 0, 0.32], [0.85, 1.0, 0.55]);
      }

      // 5) Gantelet de poignet orné + gemme cœur sur h (0, 0, 0.02)
      add(gWristCuff, pal.plate, h, [0.02, 0.01, 0.018], [0, 0, foreAng - PI * 0.5], [1.0, 1.0, 0.72]);
      add(gWristGem, pal.glow, h, [0.02, 0.02, 0.056], [0, 0, PI * 0.25], [1.05, 1.05, 0.52]);

      // 6) Ergot de poignet courbé (signature élémentaire unique) sur h
      if (id === 'fond_feu') {
        // Griffe-lame courbe magma-or
        add(gThumbBase, pal.obs, h, [0.01, 0.11, 0.02], [0, 0, -0.18], [1.0, 1.0, 0.62]);
        add(gThumbTip, pal.glow, h, [0.095, 0.26, 0.02], [0, 0, -0.78], [0.95, 1.05, 0.45]);
      } else if (id === 'fond_eau') {
        // Éperon cristallin de saphir-glace serti en platine
        add(gThumbBase, pal.silver, h, [0.01, 0.095, 0.02], [0, 0, -0.15], [0.95, 0.9, 0.65]);
        add(gThumbTip, pal.glow, h, [0.07, 0.24, 0.022], [0, 0, -0.42], [0.62, 2.2, 0.48]);
      } else if (id === 'fond_nature') {
        // Épine-fleur émeraude sertie d'or vivant
        add(gThumbBase, pal.gold, h, [0.01, 0.105, 0.02], [0, 0, -0.22], [0.9, 1.05, 0.62]);
        add(gThumbTip, pal.glow, h, [0.075, 0.22, 0.024], [0, 0, -0.45], [0.85, 1.75, 0.62]);
      } else if (id === 'fond_lumiere') {
        // Crête séraphique dorée profilée le long du bord d'attaque
        add(gThumbBase, pal.gold, h, [0.03, 0.11, 0.022], [0, 0, -0.42], [1.05, 1.15, 0.45]);
        add(gThumbTip, pal.glow2, h, [0.15, 0.22, 0.024], [0, 0, -0.95], [0.88, 1.25, 0.34]);
      } else {
        // Croissant-lame lunaire en argent-lune + cristal stellaire améthyste
        add(gThumbTip, pal.silver, h, [0.04, 0.16, 0.022], [0, 0, -0.35], [1.05, 1.05, 0.65]);
        add(gThumbBase, pal.glow, h, [0.08, 0.18, 0.024], [0, 0, -0.72], [0.62, 0.95, 0.42]);
      }

      // 7) Renfort métallique de bord d'attaque sur le doigt principal (Doigt 1)
      const f1 = fingers[0];
      seg(
        [0.05, 0.03, 0.02],
        [f1[0] * 0.84, f1[1] * 0.84 + 0.02, 0.02],
        0.024, 0.010, pal.trim, h, 6
      );

      // 8) Ornements lumineux de pointes sur les 4 doigts extérieurs (alignés sur chaque phalange)
      for (let fi = 0; fi < fingers.length; fi++) {
        const fx = fingers[fi][0], fy = fingers[fi][1];
        const flen = Math.hypot(fx, fy) || 1;
        const ux = fx / flen, uy = fy / flen;
        const fang = Math.atan2(uy, ux) - PI * 0.5;
        const sz = fi === 0 ? 1.12 : fi === 1 ? 1.0 : fi === 2 ? 0.88 : 0.76;

        if (id === 'fond_lumiere') {
          // Lames de plumes primaires dorées sculptées pour Aurélios
          add(gTip, fi < 2 ? pal.gold : pal.glow, h, [fx + ux * 0.10 * sz, fy + uy * 0.10 * sz, 0.015], [0, 0, fang], [1.15 * sz, 1.08 * sz, 0.28]);
        } else if (id === 'fond_feu') {
          // Pointes de braise incandescente pour Pyrothar
          add(gTip, fi < 2 ? pal.glow : pal.glow2, h, [fx + ux * 0.08 * sz, fy + uy * 0.08 * sz, 0.015], [0, 0, fang], [0.95 * sz, 1.05 * sz, 0.55]);
        } else if (id === 'fond_eau') {
          // Cristaux de nageoire saphir bioluminescents pour Océanar
          add(gTip, fi % 2 === 0 ? pal.glow : pal.glow2, h, [fx + ux * 0.08 * sz, fy + uy * 0.08 * sz, 0.015], [0, 0, fang], [0.55 * sz, 2.05 * sz, 0.42]);
        } else if (id === 'fond_nature') {
          // Pointes de feuilles d'or & éclats d'émeraude pour Sylvérian
          add(gTip, fi % 2 === 0 ? pal.glow : pal.gold, h, [fx + ux * 0.075 * sz, fy + uy * 0.075 * sz, 0.015], [0, 0, fang], [0.72 * sz, 1.85 * sz, 0.34]);
        } else {
          // Pointes stellaires améthyste & aiguilles astrales pour Nocthéris
          add(gTip, fi % 2 === 0 ? pal.glow : pal.silver, h, [fx + ux * 0.08 * sz, fy + uy * 0.08 * sz, 0.015], [0, 0, fang], [0.52 * sz, 2.15 * sz, 0.44]);
        }
      }
    }
  }

  window.FondateursAiles = { build };
})();
