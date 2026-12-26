/* Arène des Dragons : la bataille du Raid de guilde (1re phase). window.Guerre
   Deux moitiés qui ne se mélangent pas : la SIMULATION (pas fixe de 1/20 s, un hasard à graine, ni image, ni horloge, ni réglage lu)
   et la MISE EN SCÈNE, qui montre ce que la simulation raconte. Même graine + mêmes équipes + mêmes ordres = même résultat sur tous les écrans. */
(function () {
  'use strict';
  /* ================================================================ la simulation ================================================================ */
  const DT = 1 / 20, sq = Math.sqrt, abs = Math.abs, min = Math.min, max = Math.max;
  const pas = s => Math.round(s * 20);                                     // secondes -> pas
  const alea = g => { let s = (g >>> 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 } };
  /* réglages, mesurés par banc.js : [vie, attaque] des ennemis selon le nombre de dragons alliés, puis par Tier */
  const REG = {
    n: { 1: [.05, .16], 2: [.14, .30], 3: [.24, .42], 4: [.35, .55], 5: [.47, .68], 6: [.57, .75], 7: [.68, .82], 8: [.78, .88], 9: [.89, .94], 10: [1, 1] },
    tier: { 1: [2.1, .62], 2: [1.8, .49], 3: [1.0, .25] },
    acte: [[20, 27], [21, 29], [19, 32]],                                  // durée la plus courte et la plus longue de chaque temps (s)
    ordre: { C: { dure: 7, rech: 24 }, V: { dure: 0, rech: 18 }, T: { dure: 6, rech: 24 } }, delai: 8, ultime: 2.7
  };
  const LOURD = /^(Tank|Gardien|Gardienne|Rempart|Cuirassé|Protectrice|Bagarreur|Berserker|Paladin|Increvable)$/, SOIN = /^(Soigneuse|Soutien|Héraut|Gardien du temps)$/, TIR = /^(Contrôle|Contrôle de masse|Saboteur|Maître du tempo|Empoisonneur|Imitateur|Parasite|Déplaceur de malus)$/;
  const RAPACE = { aigle: 1, griffon: 1, corbeau: 1, chauvesouris: 1, manticore: 1 };
  /* le métier de chacun sur le champ de bataille : volant qui pique, lourd qui enfonce, tireur en appui, soigneur derrière */
  const metier = (c, camp) => {
    const L = c.look || {};
    if (!camp) return LOURD.test(c.cls) || L.wing === 'none' ? 'lourd' : SOIN.test(c.cls) ? 'soin' : TIR.test(c.cls) ? 'tir' : 'vol';
    if (RAPACE[c.id] || !L.k) return 'vol';
    return c.basic && c.basic.a && /proj|bolt|storm/.test(String(c.basic.a[0])) || /^(sorciere|mage|necro|chamane|pretresse|givreux|cobra|salamandre|harpon|basilic)$/.test(c.id) ? 'tir' : 'lourd';
  };
  const VOIES = [-3, 9, -12, 3, 16, -8, 13, -16, 6, 19];                   // couloirs (z) des dragons alliés
  const E1 = [[23, 1], [26, -8], [27, 10], [31, -15], [32, 4], [33, 17]], E2 = [[23, -23], [27, -25], [19, -25], [25, 27], [30, 28], [20, 29]], E3 = [[40, -3], [41, 4], [38, 9], [38, -9]];
  const LIMX = { r_volcan: 34 };

  function creeSim(o) {
    const r = alea(o.seed), n = o.allies.length, T = o.tier, fn = REG.n[min(10, max(1, n))], ft = REG.tier[T.id] || REG.tier[1], XM = LIMX[o.raid.id] || 42;
    const S = { p: 0, acte: 1, ta: 0, front: 0, porte: 100, sA: 2400, sE: 3600, sA0: 2400, sE0: 3600, U: [], ev: [], vol: [], eff: { C: -1, T: -1 }, dispo: { C: 0, V: 0, T: 0 }, men: null, ultLibre: pas(5), fini: 0, gagne: 0, faits: [], n, niveau: o.niveau };
    const neuf = (spec, camp, i, x, z, vague) => {
      const c = o.byId(spec.id), m = o.mul(c, spec.l, spec.s || 0), pv = Math.round(c.hp * m * (camp ? .85 * T.p1Hp * fn[0] * ft[0] : 1.05)), L = c.look || {};
      const u = { i: S.U.length, rang: i, camp, id: spec.id, c, role: metier(c, camp), hp: pv, max: pv, atk: c.atk * m * (camp ? .78 * T.p1Atk * fn[1] * ft[1] : 1), cd: .6 + r() * 1.7, en: camp ? Math.floor(r() * 35) : spec.en0 | 0, x, z, h: 0, vx: 0, vz: 0, vh: 0, e: 0, te: 0, ci: -1, bx: x, bz: z, vague, on: vague === 1 || !camp, mort: 0, etourdi: 0, passe: 0, cote: i % 2 ? 1 : -1, r: 1.5 * (L.size || 1) * (L.bulk > 1.2 ? 1.15 : 1) };
      u.air = u.role === 'vol' || (!camp && u.role !== 'lourd'); u.h0 = u.role === 'vol' ? 7.5 + (i % 3) * 1.5 : 4.6 + (i % 2) * 1.2; u.voie = VOIES[i % 10]; S.U.push(u); return u;
    };
    const REC = [[-22, 0], [-26, 1], [-27, 2], [-21, 3], [-24, 4], [-30, 5], [-31, 6], [-25, 7], [-33, 8], [-32, 9]];
    o.allies.forEach((s, i) => { const u = neuf(s, 0, i, REC[i % 10][0] - (metier(o.byId(s.id), 0) === 'soin' ? 8 : 0), VOIES[i % 10], 1); u.place = s.place | 0; u.en = Math.floor(r() * 35); if (u.air) u.h = u.h0 });
    const V = o.raid.waves, foe = (id, i, P, v) => o.byId(id) && neuf({ id, l: o.niveau, s: T.id }, 1, i, P[i % P.length][0], P[i % P.length][1], v);
    V[0].forEach((id, i) => foe(id, i, E1, 1)); V[1].forEach((id, i) => foe(id, i, E2, 2)); (o.raid.extraFoes || []).slice(0, T.p1Extra).forEach((id, i) => foe(id, i, E3, 3));
    const A = S.A = S.U.filter(u => !u.camp), E = S.E = S.U.filter(u => u.camp);
    const viv = L => L.filter(u => u.on && !u.mort), dit = (k, d) => { d = d || {}; d.k = k; d.p = S.p; S.ev.push(d) };
    const act = c => S.p < S.eff[c];

    /* se déplacer : une vitesse voulue, une accélération limitée ; ça donne des virages, pas des glissades */
    const va = (u, x, z, v, acc, arr) => {
      const dx = x - u.x, dz = z - u.z, d = sq(dx * dx + dz * dz), k = d > .01 ? (arr ? v * min(1, d / arr) : v) / d : 0; let ax = dx * k - u.vx, az = dz * k - u.vz; const a = sq(ax * ax + az * az), m = acc * DT; if (a > m) { ax *= m / a; az *= m / a }
      u.vx += ax; u.vz += az; u.x += u.vx * DT; u.z += u.vz * DT; return d;
    };
    const haut = (u, h, v) => { const d = h - u.h; u.vh += max(-30 * DT, min(30 * DT, max(-v, min(v, d * 2.4)) - u.vh)); u.h = max(0, u.h + u.vh * DT) };
    const ecart = (a, b) => { const dx = a.x - b.x, dz = a.z - b.z; return sq(dx * dx + dz * dz) };
    const choix = (u, f) => { let m = null, s = 1e9; for (const c of u.camp ? A : E) { if (!c.on || c.mort) continue; const k = ecart(u, c) + f(c); if (k < s) { s = k; m = c } } return m };
    const vises = (c, moi) => { let k = 0; for (const u of moi.camp ? E : A) if (u !== moi && !u.mort && u.ci === c.i) k++; return k };

    const coup = (u, c, mult, ult, brut) => {
      if (c.mort || S.fini) return; let d = brut || max(6, Math.round(u.atk * mult * (.85 + r() * .32)));
      if (c.camp) { if (act('C')) d = Math.round(d * 1.28) } else { if (act('T')) d = Math.round(d * .58); if (act('C')) d = Math.round(d * 1.1) }
      c.hp = max(0, c.hp - d); dit('coup', { u: u ? u.i : -1, c: c.i, d, ult: ult ? 1 : 0 });
      if (c.hp <= 0) { c.mort = S.p; c.ci = -1; dit('mort', { u: u ? u.i : -1, c: c.i }); if (c.camp) S.sE -= 70; else S.sA -= 60 }
    };
    const zone = (u, x, z, rayon, mult, sauf, ult) => { for (const c of u.camp ? A : E) if (c.on && !c.mort && c !== sauf) { const dx = c.x - x, dz = c.z - z; if (dx * dx + dz * dz < rayon * rayon) coup(u, c, mult, ult) } };
    const part = (u, c, dur, mult, type, ult) => { S.vol.push({ a: S.p + max(1, dur), u: u.i, c: c.i, m: mult, type, ult: ult ? 1 : 0 }); dit(type, { u: u.i, c: c.i, n: max(1, dur), ult: ult ? 1 : 0 }) };
    const energie = u => { if (u.en >= 100 && (u.camp || S.p >= S.ultLibre)) { u.en = 0; if (!u.camp) S.ultLibre = S.p + pas(REG.ultime); dit('ultime', { u: u.i }); return 1 } u.en = min(100, u.en + (u.en >= 100 ? 0 : 34)); return 0 };

    /* le volant : guette, pique, souffle en passant, dégage en virage, revient */
    const volant = u => {
      const s = u.camp ? 1 : -1, vm = act('C') && !u.camp ? 1.2 : 1;
      if (u.e === 0) {
        const sx = S.front + s * (13 + (u.rang % 3) * 4.5), sz = u.camp ? u.bz * .8 : u.voie; va(u, max(-46, min(XM + 4, sx)) + ((S.p + u.i * 23) % 120 < 60 ? 2.5 : -2.5), sz, 9, 12, 6); haut(u, u.h0, 6);
        if ((u.cd -= DT) > 0) return; u.passe++; const foule = !u.camp && u.passe % 3 === 0 || (u.camp && u.passe % 4 === 0), c = foule ? null : choix(u, u.camp ? x => (x.role === 'soin' ? -10 : x.role === 'tir' ? -6 : 0) + vises(x, u) * 9 : x => (x.role === 'tir' ? -5 : 0) + vises(x, u) * 8);
        u.ult = c ? energie(u) : 0; u.ci = c ? c.i : -1; if (!c) { u.fx = S.front - s * (6 + r() * 9); u.fz = u.z * .5 + (r() - .5) * 22 } u.e = 1; u.te = 0; dit('pique', { u: u.i, c: u.ci, ult: u.ult }); return;
      }
      u.te++; const c = u.ci >= 0 ? S.U[u.ci] : null;
      if (u.e === 1) {
        if (c && c.mort) { u.ci = -1; u.fx = c.x; u.fz = c.z }
        const x = u.ci >= 0 ? c.x + c.vx * .35 : u.fx, z = u.ci >= 0 ? c.z + c.vz * .35 : u.fz, monte = u.ult && u.te < 16, d = va(u, x, z, (monte ? 7 : 18) * vm, monte ? 14 : 30);
        const cible = u.ci >= 0 ? c.h : 0; haut(u, monte ? 15 : d > 17 ? max(u.h, u.h0 + 1.5) : cible + 2.7 + d * .16, 15);
        if (d < 8.5 || u.te > 90) { u.e = 2; u.te = 0; const v = sq(u.vx * u.vx + u.vz * u.vz) || 1; u.dx = u.vx / v; u.dz = u.vz / v; dit('souffle', { u: u.i, c: u.ci, x, z, ult: u.ult }) } return;
      }
      if (u.e === 2) {
        va(u, u.x + u.dx * 12, u.z + u.dz * 12, 15 * vm, 20); haut(u, max(2.6, (c ? c.h : 0) + 2.8), 6);
        if (u.te === 6) { if (c && !c.mort) { coup(u, c, u.ult ? 4.3 : 2.25, u.ult); zone(u, c.x, c.z, u.ult ? 11 : 4.5, u.ult ? 1.9 : .5, c, u.ult) } else { if (u.camp) S.sA -= 45; else S.sE -= 75; dit('fauche', { u: u.i, x: u.fx === undefined ? u.x : u.fx, z: u.fz === undefined ? u.z : u.fz }) } }
        if (u.te > 11) { u.e = 3; u.te = 0; u.cote = u.z > 4 ? -1 : u.z < -4 ? 1 : u.cote } return;
      }
      if (u.e === 3) { va(u, u.x + u.dx * 5 + s * 6, u.z + u.cote * 13, 16, 20); haut(u, u.h0 + 4.5, 12); if (u.te > 20) { u.e = 4; u.te = 0 } return }
      const sx = S.front + s * (13 + (u.rang % 3) * 4.5), d = va(u, sx, u.camp ? u.bz * .8 : u.voie, 15, 17, 8); haut(u, u.h0, 7); if (d < 8 || u.te > 90) { u.e = 0; u.te = 0; u.cd = (u.camp ? 1.5 : .9) + r() * 1.1; u.ci = -1 }
    };
    /* le lourd : court sur l'ennemi le plus proche, le heurte, se bat au corps à corps ; blessé, il se replie une fois derrière la ligne */
    const lourd = u => {
      const s = u.camp ? 1 : -1, vm = act('C') && !u.camp ? 1.4 : 1; if (u.etourdi > S.p) { u.vx *= .7; u.vz *= .7; return }
      if (u.e === 5) { u.te++; const d = va(u, S.front + s * 25, u.z * .7, 8.5, 18, 5); if (!u.camp) u.hp = min(u.max, u.hp + u.max * .02 * DT); if (u.te > 110 || (d < 3 && u.te > 60)) { u.e = 0; u.te = 0; dit('revient', { u: u.i }) } return }
      if (u.hp < u.max * .28 && !u.repli && (u.camp ? r() < .4 : 1)) { u.repli = 1; u.e = 5; u.te = 0; u.ci = -1; dit('repli', { u: u.i }); return } else if (u.hp < u.max * .28) u.repli = 1;
      u.cd -= DT; let c = u.ci >= 0 ? S.U[u.ci] : null; if (!c || c.mort || (S.p + u.i) % 30 === 0) { c = choix(u, x => (x.air ? 13 : 0) + (vises(x, u) > 1 ? 60 : vises(x, u) * 9) + abs(x.z - (u.camp ? u.bz * .7 : u.voie)) * .35 - (x.i === u.ci ? 5 : 0)); if (c && vises(c, u) > 1) c = null; u.ci = c ? c.i : -1; if (!u.choc) u.te = 0 }
      const lim = u.camp ? S.front - 16 : S.front + 15;
      if (!c || (!u.camp && c.x > lim + 9)) {                               // personne à portée : il tient la ligne, ou cogne la porte
        const but = !u.camp && S.acte === 3 && !viv(E).length ? XM : S.front + s * 5; va(u, but, (u.camp ? u.bz * .7 : u.voie) + ((S.p + u.i * 17) % 90 < 45 ? 2.5 : -2.5), 6.5 * vm, 16, 4); u.choc = 0;
        if (u.cd <= 0 && abs(u.x - but) < 7) { u.cd = 2.2 + r(); if (u.camp) S.sA -= 25; else S.sE -= 45; dit('laboure', { u: u.i, x: u.x - s * 3, z: u.z }) } return;
      }
      const por = u.r + c.r + 1.5, d = ecart(u, c), vol = c.air && c.h > 3.2;
      if (vol) { if (d > 13) va(u, c.x, c.z, 7 * vm, 18, 3); else { va(u, u.x, u.z, 0, 22); if (u.cd <= 0 && d < 20) { const k = energie(u); part(u, c, Math.ceil(d / 24 / DT), k ? 1.9 : .8, 'jet', k); u.cd = 2.3 + r() * 1.1 } } return }
      if (d > por) { u.te++; va(u, c.x, c.z, (u.te > 12 ? 9.2 : 6.5) * vm, 17, 2.4); return }
      if (!u.choc && u.te > 14) { u.choc = 1; c.etourdi = max(c.etourdi, S.p + 11); dit('choc', { u: u.i, c: c.i, x: (u.x + c.x) / 2, z: (u.z + c.z) / 2 }); coup(u, c, .75, 0); u.cd = .7; u.vx *= .2; u.vz *= .2; return }
      u.choc = 1; va(u, u.x, u.z, 0, 24); if (u.cd <= 0) { const k = energie(u); part(u, c, k ? 10 : 6, k ? 1.9 : .95, 'griffe', k); u.cd = 1.75 + r() * 1.05 }
    };
    /* le tireur : reste à distance, change de place, tire ; le soigneur : derrière, relève le plus blessé */
    const tireur = u => {
      const s = u.camp ? 1 : -1, soin = u.role === 'soin'; if (u.etourdi > S.p) { u.vx *= .7; u.vz *= .7; return }
      const pl = Math.floor((S.p + u.i * 31) / 84) % 3 - 1, rec = soin ? 23 : u.camp ? 12 : 17; let bx = S.front + s * (rec + (u.rang % 2) * 4) + pl * 2.5, bz = (u.camp ? u.bz * .75 : u.voie) + pl * 4.5;
      if (u.camp && u.vague === 3) bx = min(XM, bx + 4); va(u, max(-48, min(XM + 2, bx)), bz, u.air ? 8 : 6, 12, 5); if (u.air) haut(u, u.h0 + (pl ? .8 : 0), 4);
      if ((u.cd -= DT) > 0) return;
      if (soin) { let m = null, b = .82; for (const a of u.camp ? E : A) if (a.on && !a.mort && a.hp / a.max < b) { b = a.hp / a.max; m = a } if (m) { const k = energie(u); if (k) { for (const a of viv(u.camp ? E : A)) part(u, a, 14, 1.5, 'soin', 1) } else part(u, m, 9 + Math.ceil(ecart(u, m) / 30 / DT), 1.7, 'soin', 0); u.cd = 3.1 + r(); return } }
      const c = choix(u, x => vises(x, u) * 7 + (u.camp && x.role === 'soin' ? -5 : 0)); if (!c) { u.cd = 1; return } const d = ecart(u, c); if (d > 48) { u.cd = .5; return }
      u.ci = c.i; const k = energie(u); part(u, c, 4 + Math.ceil(d / 32 / DT), (k ? 2.7 : 1.2) * (soin ? .7 : 1), 'tir', k); u.cd = 2.35 + r() * 1.15;
    };

    const debutActe = a => { S.acte = a; S.ta = S.p; S.men = null; S.mf = 0; E.forEach(u => { if (u.vague === a && !u.on) { u.on = true; u.ne = S.p } }); dit('acte', { a }) };
    const annonce = (type, dans) => { S.men = { type, a: S.p + pas(dans), z: (r() - .5) * 14 }; dit('menace', { type, n: pas(dans), z: S.men.z }) };
    const ordre = (code, place) => {
      if (!REG.ordre[code] || S.fini || S.p < S.dispo[code]) return 0; S.dispo[code] = S.p + pas(REG.ordre[code].rech); if (REG.ordre[code].dure) S.eff[code] = S.p + pas(REG.ordre[code].dure); S.faits.push([S.p, code, place]);
      let d = {}; if (code === 'V') { const L = viv(E); let m = null, k = -1; for (const a of L) { let q = 0; for (const b of L) if (ecart(a, b) < 13) q += b.ne && S.p - b.ne < 170 ? 3 : 1; if (q > k) { k = q; m = a } } const x = m ? m.x : S.front + 14, z = m ? m.z : 0; S.vol.push({ a: S.p + 26, type: 'volee', x, z }); d = { x, z } }
      dit('ordre', Object.assign({ code, place }, d)); return 1;
    };

    /* un pas de 1/20 s. `ordres` : ceux qui sont datés de ce pas, déjà rangés */
    S.pas = ordres => {
      if (S.fini) return; S.p++; S.ev = []; const ta = (S.p - S.ta) * DT;
      if (ordres) for (const q of ordres) ordre(q[1], q[2]);
      for (const u of S.U) { if (!u.on || u.mort) continue; if (u.role === 'vol') volant(u); else if (u.role === 'lourd') lourd(u); else tireur(u); if (S.fini) return }
      const sol = S.U; for (let i = 0; i < sol.length; i++) { const a = sol[i]; if (!a.on || a.mort) continue; for (let j = i + 1; j < sol.length; j++) { const b = sol[j]; if (!b.on || b.mort || a.air !== b.air) continue; const m = (a.r + b.r) * (a.camp === b.camp ? 1.55 : 1) + (a.air ? 1.6 : 0), dx = b.x - a.x, dz = b.z - a.z; if (abs(dx) > m || abs(dz) > m || (a.air && abs(a.h - b.h) > 3)) continue; const d = sq(dx * dx + dz * dz) || .1; if (d < m) { const k = (m - d) / d * .11; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k } } a.x = max(-52, min(a.air ? XM + 7 : XM, a.x)); a.z = max(a.air ? -25 : -18, min(a.air ? 31 : 24, a.z)) }
      for (let i = 0; i < S.vol.length; i++) {
        const v = S.vol[i]; if (v.a > S.p) continue; S.vol.splice(i--, 1);
        if (v.type === 'volee') { dit('volee', { x: v.x, z: v.z }); S.sE -= 150; for (const c of E) if (c.on && !c.mort) { const dx = c.x - v.x, dz = c.z - v.z; if (dx * dx + dz * dz < 190) { const fl = c.ne && S.p - c.ne < 170; coup(null, c, 0, 0, Math.round(c.max * (fl ? .13 : .07))); c.etourdi = max(c.etourdi, S.p + 14) } } continue }
        const u = S.U[v.u], c = S.U[v.c]; if (c.mort) continue;
        if (v.type === 'soin') { const g = Math.round(min(c.max - c.hp, u.atk * v.m * (u.camp ? .5 : 1))); c.hp += g; dit('soigne', { u: v.u, c: v.c, d: g }); continue }
        coup(u, c, v.m, v.ult); if (v.ult) zone(u, c.x, c.z, 10, v.m * .45, c, 1); else if (v.type === 'griffe' && !u.camp) zone(u, c.x, c.z, 4.5, .3, c, 0); if (S.fini) return;
      }
      /* menaces annoncées trois secondes avant : tenir la ligne les amortit */
      if (!S.men && !S.mf && ta > [0, 8, 13, 6][S.acte]) { S.mf = 1; annonce(S.acte === 2 ? 'pierres' : 'fleches', 3.2) }
      if (S.men && S.p >= S.men.a) { const m = S.men; S.men = null; dit('tombe', { type: m.type, z: m.z }); S.sA -= act('T') ? 40 : 170; for (const a of A) if (!a.mort && (m.type === 'fleches' || abs(a.z - m.z) < 9)) coup(null, a, 0, 0, Math.round(a.max * (m.type === 'fleches' ? .075 : .15) * (act('T') ? .5 : 1))) }
      const vA = viv(A), vE = viv(E); let nA = 0, nE = 0; for (const u of vA) nA += .4 + .6 * u.hp / u.max; for (const u of vE) nE += .4 + .6 * u.hp / u.max;
      const rap = nA / n - nE / 6, vise = [0, -1, 5, 24][S.acte] + max(-6, min(6, rap * 9)) + (act('C') ? 6 : 0) - (S.men && 0) + (S.acte === 3 ? (100 - S.porte) * .06 : 0), dv = vise - S.front; S.front += max(-1.6, min(act('T') ? .6 : S.acte === 3 ? 3.4 : 2.2, dv)) * DT;
      S.sE -= (9 + (act('C') ? 22 : 0) + max(0, rap) * 10) * DT; S.sA -= (act('T') ? 2 : 6 + (act('C') ? 8 : 0) + max(0, -rap) * 9) * DT; S.sA = max(260, S.sA); S.sE = max(180, S.sE);
      if (S.acte === 3 && ta > 3.5) S.porte = max(0, S.porte - (2.35 + 1.5 * vA.length / n + (vE.length ? 0 : 5)) * (act('C') ? 2.1 : 1) * DT);
      S.conseil = S.men ? 'T' : S.acte === 2 && ta < 6 ? 'V' : S.acte === 3 && ta > 3 && !S.men && (S.mf || ta < 4) ? 'C' : S.acte === 1 && ta > 1.5 && ta < 6 ? 'C' : vE.length > 2 && ta > 12 ? 'V' : '';
      if (!vA.length) { S.fini = S.p; S.gagne = 0; dit('fin', { gagne: 0 }); return }
      const [mi, ma] = REG.acte[S.acte - 1];
      if (S.acte < 3) { if ((ta > mi && vE.length <= 1) || ta > ma) { dit('cede', { a: S.acte }); debutActe(S.acte + 1) } } else if (S.porte <= 0 || ta > ma) { S.porte = 0; S.fini = S.p; S.gagne = 1; dit('fin', { gagne: 1 }) }
    };
    S.act = act; S.reg = REG;
    /* « niveau|total|rang~vie%~énergie,… » : le résultat que le chef publie */
    S.dx = () => `${o.niveau}|${n}|` + A.filter(u => !u.mort).map(u => `${u.rang}~${max(15, min(100, Math.round(u.hp / u.max * 100)))}~${min(100, Math.round(u.en))}`).join(',');
    debutActe(1); return S;
  }
  /* rejoue une bataille jusqu'au pas `fin` (ou jusqu'au bout) avec une liste d'ordres [pas, code, place] rangée */
  function deroule(cfg, ordres, fin) { const S = creeSim(cfg); let k = 0; while (!S.fini && S.p < (fin === undefined ? 4000 : fin)) { const p = S.p + 1, L = []; while (k < ordres.length && ordres[k][0] <= p) { if (ordres[k][0] === p) L.push(ordres[k]); k++ } S.pas(L) } return S }
  const range = L => L.sort((a, b) => a[0] - b[0] || a[2] - b[2] || (a[1] < b[1] ? -1 : 1));

  /* ================================================================ la mise en scène ================================================================ */
  let EV = null, B = null, abonne = null; const _ = c => EV(c), PI = Math.PI;
  const borne = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, lis = (a, b, x) => { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }, essai = (c, d) => { try { return _(c) } catch (e) { return d } };
  const hz = Math.random;                                                  // hasard d'image seulement : jamais lu par la simulation
  const LIEU = {
    r_volcan: ['La Brume Noire a rendu Kaldera à sa colère.', 'Son armée tient le rempart. Il faut sa porte.'],
    r_abysse: ['Léviathan a fermé la grève à tous les Clans.', 'Sa garde attend derrière la digue.', 'Digue', 'L’assaut de la digue', 'La digue est rompue.'],
    r_valkor: ['Dans le ravin d’ossuaire, les morts se relèvent.', 'Valkor les compte un par un.', 'Passage', 'L’assaut du passage', 'Le passage est ouvert.'],
    r_glaciaris: ['La Sentinelle du Puits a gelé la plaine.', 'Rien ne passe ses murs de glace.'],
    r_neant: ['Le Roi Damné n’a pas oublié les nids brûlés.', 'Sa légion barre la ville en ruine.'],
    r_abysmalis: ['L’Empereur de l’Abîme n’a pas de haine. Il a faim.', 'Sa garde tient la dernière porte.']
  };
  const TEMPS = ['', 'Le premier choc', 'La contre-attaque', 'L’assaut de la porte'];
  const PAL = { feu: { c: [1, .55, .18, .95], v: [1, .28, .06, .9], f: [.16, .13, .12, .55] }, eau: { c: [.45, .85, 1, .9], v: [.16, .5, .95, .85], f: [.62, .74, .82, .42] }, nature: { c: [.6, 1, .32, .85], v: [.2, .75, .2, .85], f: [.25, .32, .16, .5] }, lumiere: { c: [1, .9, .5, .95], v: [1, .68, .2, .9], f: [.7, .62, .42, .35] }, ombre: { c: [.72, .36, 1, .9], v: [.42, .1, .8, .9], f: [.10, .05, .15, .72] } };

  /* ---------- particules de la bataille : la matière des fumées du champ, avec sa propre réserve ---------- */
  function particules(C, tel) {
    const src = C.groupe && C.groupe.children.find(o => o.name === 'champ-fumees'); if (!src) return { put() { }, frame() { }, libere() { } };
    const N = tel ? 260 : 820, g = new THREE.InstancedBufferGeometry(), at = {}; g.setAttribute('position', src.geometry.getAttribute('position').clone()); g.setIndex(src.geometry.index.clone());
    ['iA', 'iB', 'iC', 'iD'].forEach(n => { at[n] = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); at[n].setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, at[n]) }); for (let i = 0; i < N; i++) at.iA.array[i * 4 + 3] = -1e4; g.instanceCount = N;
    const m = new THREE.Mesh(g, src.material); m.frustumCulled = false; m.raycast = () => { }; m.renderOrder = 5; m.name = 'guerre-feux'; C.groupe.add(m); let k = 0, sale = 0;
    return {
      m, put(x, y, z, vx, vy, vz, L, s0, s1, type, c, retard) { const j = (k = (k + 1) % N) * 4, a = at.iA.array, b = at.iB.array, d = at.iC.array, e = at.iD.array; a[j] = x; a[j + 1] = y; a[j + 2] = z; a[j + 3] = C.X.uT.value + (retard || 0); b[j] = vx; b[j + 1] = vy; b[j + 2] = vz; b[j + 3] = L; d[j] = s0; d[j + 1] = s1; d[j + 2] = type; d[j + 3] = hz(); e[j] = c[0]; e[j + 1] = c[1]; e[j + 2] = c[2]; e[j + 3] = c[3]; sale = 1 },
      frame() { if (sale) { for (const n in at) at[n].needsUpdate = true; sale = 0 } }, libere() { if (m.parent) m.parent.remove(m); g.dispose() }
    };
  }
  const sol = (x, z) => B.C.hauteur(x, z);

  /* ---------- un combattant à l'écran ---------- */
  const TAILLE = 1.32, _p = window.THREE ? new THREE.Vector3() : null, _q = window.THREE ? new THREE.Vector3() : null;
  function habille(u) {
    let m = null; try { m = _('buildModel')(u.c.look, u.camp, TAILLE * (u.camp ? 1.12 : 1)) } catch (e) { console.warn('bataille : modèle', u.id, e); return null }
    if (m.base) m.base.visible = false; if (m.blob) m.blob.visible = false; m.outer.rotation.order = 'YXZ'; m.outer.traverse(o => { if (o.isMesh) o.raycast = () => { } }); _('T3').view.add(m.outer);
    const v = { u, m, x: u.x, z: u.z, y: 0, h: u.h, sy: null, yaw: u.camp ? -PI / 2 : PI / 2, roul: 0, tang: 0, ph: hz() * 6, vit: 0, att: 0, attD: 0, gueule: 0, recul: 0, t0: 0, ox: 0, oz: 0, px: u.x, pz: u.z, phh: u.h, vx: 0, vz: 0 };
    if (B.tel || essai('QL', 1) < 1) { const o = new THREE.Mesh(B.gOmb, B.mOmb); o.raycast = () => { }; o.renderOrder = 1; _('T3').view.add(o); v.omb = o } return v;
  }
  /* à cette échelle, les lueurs d'arène (liseré, voile animé, aura) font « jouet lumineux » : on les baisse pour que la bête tienne dans la lumière du champ de bataille */
  function calme(m) {
    if (window.Champ && Champ.terne) try { Champ.terne(m.outer, .45) } catch (e) { }
    m.outer.traverse(o => { if (o.isPoints || o.isSprite) o.visible = false; if (!o.isMesh || !o.material) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(q => { if (q.userData.gw || !q.isMeshStandardMaterial) return; q.userData.gw = 1; B.neuf = 1; ['map', 'normalMap', 'emissiveMap', 'roughnessMap'].forEach(n => { if (q[n] && q[n].image && B.tex.indexOf(q[n]) < 0) B.tex.push(q[n]) }); q.emissiveIntensity *= .6; if (q.color) q.color.multiplyScalar(.84); if (!q.userData._drgAaa) return; const f = q.onBeforeCompile, cle = q.customProgramCacheKey; let fait = 0; q.onBeforeCompile = function (s, r) { f.call(this, s, r); const u = s.uniforms.uDrgK; if (u && !fait) { fait = 1; u.value.multiplyScalar(.4) } }; q.customProgramCacheKey = cle; q.needsUpdate = true }) });
  }
  /* où regarde-t-il : devant lui quand il avance, sur sa cible quand il se bat ; et comment il se penche */
  function montre(v, dt, T, x, z, h, vx, vz, vh, cible) {
    const m = v.m; if (!m) return; const vit = Math.hypot(vx, vz), air = h > .8, ramp = sol(x, z); v.sy = v.sy === null ? ramp : mix(v.sy, ramp, Math.min(1, dt * (air ? 2.5 : 9)));
    v.x = x; v.z = z; v.h = h; v.y = v.sy + h; v.vit = mix(v.vit, vit, Math.min(1, dt * 8));
    let but = v.yaw; if (vit > (air ? 4.5 : 1.4)) but = Math.atan2(vx, vz); else if (cible) but = Math.atan2(cible.x - x, cible.z - z);
    let d = but - v.yaw; d -= Math.round(d / (2 * PI)) * 2 * PI; const tour = borne(d * 7, -(air ? 3.4 : 5), air ? 3.4 : 5); v.yaw += tour * dt;
    v.roul = mix(v.roul, air ? borne(-tour * .30 * Math.min(1, vit / 9), -.95, .95) : 0, Math.min(1, dt * 5)); v.tang = mix(v.tang, air ? borne(-Math.atan2(vh, Math.max(5, vit)) * .85 + (vit > 6 ? .06 : -.10), -.65, .75) : 0, Math.min(1, dt * 6));
    let av = 0, pi = 0; if (v.att > 0) { v.att -= dt; const q = 1 - Math.max(0, v.att) / v.attD; pi = q < .42 ? -.34 * lis(0, .42, q) : mix(-.34, .26, lis(.42, .62, q)) * (1 - lis(.72, 1, q)); av = (q < .42 ? -.5 * lis(0, .42, q) : mix(-.5, 1.5, lis(.42, .6, q)) * (1 - lis(.7, 1, q))) } if (v.recul > 0) { v.recul -= dt; av -= 1.1 * Math.sin(borne(v.recul / .28, 0, 1) * PI) }
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw), o = m.outer; o.position.set(x + s * av, v.y, z + c * av); o.rotation.set(v.tang + pi, v.yaw, v.roul); m.fly = air ? 1 : 0;
    _p.set(cible ? cible.x : x + s * 9, (cible ? cible.y || 0 : v.y) + 1, cible ? cible.z : z + c * 9); try { _('idleAnim')(m, T * (air ? .72 : 1) + v.ph, _p) } catch (e) { }
    if (air && m.wingR && vh < -3.5 && vit > 8) { const k = lis(3.5, 9, -vh), R = m.wingR.rotation, L = m.wingL.rotation; R.z = mix(R.z, .22, k); L.z = mix(L.z, -.22, k); R.y = mix(R.y, -.55, k); L.y = mix(L.y, .55, k) }   // piqué : ailes tenues
    if (!air && v.vit > .8 && m.legL && m.kn) { v.pas = (v.pas || 0) + v.vit * dt * (1.75 / Math.max(.6, m.size || 1)); try { _('gait')(m, v.pas, borne(v.vit / 5, .35, 1.15)) } catch (e) { } if (v.vit > 6 && hz() < dt * 5) B.C.jouer('poussiere', { x, z, force: .8 }) }
    if (v.gueule > 0) { v.gueule -= dt; if (m.jaw) m.jaw.rotation.x = .62 * Math.min(1, v.gueule * 8); if (m.head) m.head.rotation.x = .12 } else if (m.jaw && v.gueule < 0) { m.jaw.rotation.x = 0; v.gueule = 0 }
    if (v.omb) { v.omb.position.set(x, ramp + .07, z); const k = (m.size || 1) * (1.1 + h * .03); v.omb.scale.set(k, k, k) }
  }
  const attaque = (v, d) => { v.att = v.attD = d };
  const bouche = v => { if (v.m && v.m.sn && v.m.sn.getWorldPosition) { v.m.sn.getWorldPosition(_q); return [_q.x, _q.y, _q.z] } const s = Math.sin(v.yaw), c = Math.cos(v.yaw); return [v.x + s * 1.6, v.y + 2, v.z + c * 1.6] };
  const corps = v => [v.x, v.y + (v.h > .8 ? .9 : 1.5) * (v.m && v.m.size || 1), v.z];

  /* ---------- effets ---------- */
  function boum(el, x, z, y, f) {                                          // l'impact d'une attaque, dans la couleur de l'élément
    const P = PAL[el] || PAL.feu, F = B.F, k = B.tel ? .5 : 1; F.put(x, y + .4, z, 0, 0, 0, .22 + .1 * f, 1.2 * f, 4.6 * f, 5, P.c); if (y - sol(x, z) < 2.6) for (let i = 0; i < 4 * k; i++) { const a = hz() * 6.28; F.put(x, sol(x, z) + .3, z, Math.cos(a) * 2.6 * f, 1.6 * hz(), Math.sin(a) * 2.6 * f, 1.2 + hz(), .8 * f, 2.8 * f, 2, (B.C.X && B.C.X.L.poussiere || [.42, .36, .3]).concat(.4)) }
    for (let i = 0; i < 6 * k * f; i++) { const a = hz() * 6.28, v = (2 + 4 * hz()) * f; F.put(x, y, z, Math.cos(a) * v, 1.5 + 5 * hz(), Math.sin(a) * v, .35 + .3 * hz(), .55 * f, 0, el === 'feu' ? 1.4 : 5, el === 'feu' ? [1, 1, 1, .9] : P.v) } F.put(x, y + .5, z, 0, 1.2, 0, 1.6 + hz(), .8 * f, 3.2 * f, 0, P.f);
  }
  /* un trait lancé : il vole, laisse une traînée, et frappe */
  function trait(el, v, w, dur, ult, soin) { const a = bouche(v); B.traits.push({ el, a, w, t: 0, d: Math.max(.12, dur), ult, soin, e: 0, arc: soin ? 3.5 : ult ? 2 : 1.1, jet: 0 }); return B.traits[B.traits.length - 1] }
  function traits(dt) {
    for (let i = B.traits.length - 1; i >= 0; i--) {
      const t = B.traits[i]; t.t += dt; const q = Math.min(1, t.t / t.d), b = corps(t.w), x = mix(t.a[0], b[0], q), z = mix(t.a[2], b[2], q), y = mix(t.a[1], b[1], q) + t.arc * 4 * q * (1 - q), P = PAL[t.el] || PAL.feu, f = t.ult ? 1.45 : t.jet ? .5 : 1;
      if ((t.e -= dt) <= 0) { t.e = B.tel ? .05 : .026; if (t.soin) { B.F.put(x, y, z, 0, .3, 0, .45, .8, 0, 5, [.5, 1, .55, .8]); if (hz() < .5) B.F.put(x + hz() - .5, y + hz() - .5, z, 0, 1, 0, .7, .22, 0, 5, [.9, 1, .7, .9]) } else if (t.jet) B.F.put(x, y, z, 0, 0, 0, .34, .45, .9, 2, [.42, .37, .31, .5]); else { B.F.put(x, y, z, 0, 0, 0, .13, 1.3 * f, .6 * f, 5, [P.c[0], P.c[1], P.c[2], .55]); B.F.put(x, y, z, (hz() - .5) * 1.6, .5, (hz() - .5) * 1.6, .42, 1.1 * f, .1, t.el === 'feu' ? 1.4 : 5, t.el === 'feu' ? [1, 1, 1, .9] : P.v); if (hz() < .4) B.F.put(x, y, z, 0, .5, 0, .9, .6 * f, 1.9 * f, t.el === 'eau' ? 3 : 0, P.f) } }
      if (q >= 1) { B.traits.splice(i, 1); if (t.soin) { for (let k = 0; k < (B.tel ? 5 : 11); k++) { const a = hz() * 6.28, r = 1.6 * hz(); B.F.put(b[0] + Math.cos(a) * r, b[1] - 1 + hz(), b[2] + Math.sin(a) * r, 0, 2 + hz() * 2, 0, .7 + .4 * hz(), .4, 0, 5, [.5, 1, .5, .85]) } } else if (t.jet) B.C.jouer('poussiere', { x: b[0], z: b[2], force: .7 }); else boum(t.el, b[0], b[2], b[1], t.ult ? 2 : 1) }
    }
  }
  /* le souffle : un jet continu de la gueule vers le sol, qui balaie en passant */
  function souffle(v, x, z, ult) { B.souffles.push({ v, x, z, t: 0, d: ult ? .95 : .6, ult, e: 0, el: v.u.c.el }); v.gueule = ult ? 1 : .65 }
  function souffles(dt) {
    for (let i = B.souffles.length - 1; i >= 0; i--) {
      const s = B.souffles[i]; s.t += dt; if (s.t > s.d || !s.v.m || s.v.u.mort) { B.souffles.splice(i, 1); continue } if ((s.e -= dt) > 0) continue; s.e = B.tel ? .045 : .02;
      const b = bouche(s.v), k = s.t / s.d, q = Math.sin(s.v.yaw), w = Math.cos(s.v.yaw), tx = s.x + q * mix(-3, 5, k), tz = s.z + w * mix(-3, 5, k), ty = sol(tx, tz) + .6, dx = tx - b[0], dy = ty - b[1], dz = tz - b[2], d = Math.hypot(dx, dy, dz) || 1, V = s.ult ? 34 : 27, L = Math.min(.8, d / V), P = PAL[s.el] || PAL.feu, f = s.ult ? 1.55 : 1;
      for (let j = 0; j < (s.ult ? 3 : 2); j++) { const e = .11; B.F.put(b[0], b[1], b[2], (dx / d + (hz() - .5) * e) * V, (dy / d + (hz() - .5) * e) * V, (dz / d + (hz() - .5) * e) * V, L * (.9 + .3 * hz()), .5 * f, 2.7 * f, s.el === 'feu' ? 1.5 : 5, s.el === 'feu' ? [1, 1, 1, .95] : j ? P.v : P.c) }
      if (s.el === 'ombre' || s.el === 'eau') B.F.put(b[0], b[1], b[2], dx / d * V * .8, dy / d * V * .8, dz / d * V * .8, L * 1.2, .5, 2.6 * f, s.el === 'eau' ? 3 : 0, P.f);
      if (k > .3) { B.F.put(tx + (hz() - .5) * 2.5, ty, tz + (hz() - .5) * 2.5, 0, 2.4, 0, .6 + .4 * hz(), 1.8 * f, 0, s.el === 'feu' ? 1.4 : 5, s.el === 'feu' ? [1, 1, 1, .95] : P.v, L * .8); if (hz() < .35) B.F.put(tx, ty + .5, tz, 0, 1.4, 0, 2.2, 1.2 * f, 4.4 * f, 0, P.f, L) }
    }
  }
  /* l'ultime frappe : chaque élément a sa façon de labourer le sol */
  function grandCoup(el, x, z) {
    const C = B.C, F = B.F, P = PAL[el] || PAL.feu, n = B.tel ? .5 : 1; boum(el, x, z, sol(x, z) + 1, 2.6); C.jouer('impact', { x, z, force: 1.3, type: el === 'feu' ? 'feu' : '' });
    if (el === 'feu') { if (C.X && C.X.pierre) for (let i = 0; i < 4 * n; i++) C.X.pierre(x - 14 - hz() * 8, 30 + hz() * 8, z + (hz() - .5) * 16, x + (hz() - .5) * 13, z + (hz() - .5) * 11, 1) }
    else if (el === 'eau') for (let i = 0; i < 22 * n; i++) { const a = i / (22 * n) * 6.28; F.put(x + Math.cos(a) * 2, sol(x, z) + .5, z + Math.sin(a) * 2, Math.cos(a) * 9, 5 + 3 * hz(), Math.sin(a) * 9, 1.1, 1.4, 4.2, 3, [.75, .88, .95, .7]); F.put(x + Math.cos(a) * 2, sol(x, z) + .5, z + Math.sin(a) * 2, Math.cos(a) * 7, 8 * hz(), Math.sin(a) * 7, .8, 1, 0, 5, P.v) }
    else if (el === 'nature') for (let i = 0; i < 26 * n; i++) { const a = hz() * 6.28, r = 8 * hz(); F.put(x + Math.cos(a) * r, sol(x, z) + .2, z + Math.sin(a) * r, 0, 7 + 6 * hz(), 0, 1.1, .6, 0, 4, [.16, .13, .06, 1], hz() * .4); F.put(x + Math.cos(a) * r, sol(x, z) + .5, z + Math.sin(a) * r, 0, 4 + 3 * hz(), 0, .9, .9, 0, 5, P.c, hz() * .4) }
    else if (el === 'lumiere') { C.jouer('eclair', { force: 1 }); for (let i = 0; i < 26 * n; i++) F.put(x + (hz() - .5) * 1.6, sol(x, z) + i * 1.1 / n, z + (hz() - .5) * 1.6, 0, 3, 0, .75, 3.4, .4, 5, i % 3 ? P.v : P.c) }
    else for (let i = 0; i < 24 * n; i++) { const a = hz() * 6.28, r = 10; F.put(x + Math.cos(a) * r, sol(x, z) + 1 + hz() * 3, z + Math.sin(a) * r, -Math.cos(a) * 13, .4, -Math.sin(a) * 13, .7, 1.4, 3.4, 0, [.07, .03, .11, .85]); F.put(x + Math.cos(a) * r, sol(x, z) + 1 + hz() * 3, z + Math.sin(a) * r, -Math.cos(a) * 13, .4, -Math.sin(a) * 13, .7, .9, 0, 5, P.v) }
  }

  /* ---------- les régiments du centre : ils suivent la ligne de front, chargent, tiennent, cèdent ---------- */
  function lignes() {
    const A = B.C.armee; if (!A) return; const R = B.reg = { a: [], e: [], plus: [] };
    R.a = [A.regiment('allies', 'lance', 42, -21, 3, { front: 12 }), A.regiment('allies', 'epee', 30, -23, -11, { front: 9 }), A.regiment('allies', 'epee', 24, -25, 15, { front: 8 })];
    const M = B.cfg.raid.id === 'r_valkor' ? 'mort' : 'noir'; R.e = [A.regiment('ennemis', M, 40, 24, 2, { front: 12 }), A.regiment('ennemis', 'mort', 34, 27, -11, { front: 10 }), A.regiment('ennemis', 'noir', 26, 28, 14, { front: 8 })];
  }
  const vivR = L => L.filter(r => r.vivants() > 2 && r.r.ordre !== 'fuite' && !r.r.fini);
  function melee(v) { const R = B.reg; if (!R) return; const a = vivR(R.a), e = vivR(R.e); a.forEach((r, i) => { const c = e[i % (e.length || 1)]; if (c) { r.attaque(c, v || 4.4); c.attaque(r, v || 4.2) } else r.va(B.S.front + 6, r.pos().z, 2.6) }) }
  function renforts(acte) {
    const A = B.C.armee, R = B.reg; if (!R) return; const f = B.S.front, M = B.cfg.raid.id === 'r_valkor' ? 'mort' : 'noir';
    vivR(R.e).forEach(r => { if (hz() < .8) r.fuit() }); R.a = vivR(R.a); R.e = [];
    if (acte === 2) { R.e.push(A.regiment('ennemis', 'brute', 12, 32, -22, { front: 6 }), A.regiment('ennemis', M, 34, 34, 21, { front: 10 }), A.regiment('ennemis', 'mort', 30, 38, 0, { front: 10 })); R.a.push(A.regiment('allies', 'lance', 32, f - 34, 14, { front: 11 }), A.regiment('allies', 'epee', 26, f - 36, -10, { front: 9 })) }
    else { const P = B.porte; R.e.push(A.regiment('ennemis', M, 38, P.x - 9, P.z - 6, { front: 12 }), A.regiment('ennemis', 'brute', 10, P.x - 11, P.z + 8, { front: 5 }), A.regiment('ennemis', 'mort', 30, P.x - 8, P.z + 2, { front: 10 })); R.a.forEach(r => { r.r.v = 5.8; }); R.a.push(A.regiment('allies', 'lance', 40, P.x - 29, P.z + 3, { front: 12 }), A.regiment('allies', 'epee', 34, P.x - 31, P.z - 8, { front: 11 }), A.regiment('allies', 'epee', 28, P.x - 32, P.z + 12, { front: 9 })); B.C.jouer('assaut') }
    melee(acte === 3 ? 4.2 : 4.8);
  }
  function suisLignes() {                                                   // une fois par seconde : ceux qui n'ont plus d'adversaire en trouvent un autre, ou avancent avec le front
    const R = B.reg; if (!R || B.S.eff.T > B.S.p) return; const a = vivR(R.a), e = vivR(R.e);
    a.forEach(r => { const c = r.r.cible; if (r.r.ordre === 'attaque' && c && c.viv && c.viv.length > 2 && c.ordre !== 'fuite') return; if (e.length) { const c = e[(hz() * e.length) | 0], p = r.pos(), q = c.pos(); r.attaque(c, Math.hypot(p.x - q.x, p.z - q.z) > 14 ? 6.2 : 4) } else { const p = r.pos(), x = B.S.front + 5; if (Math.abs(p.x - x) > 3) r.va(x, p.z * .9, 2.6) } });
    e.forEach(r => { const c = r.r.cible; if (r.r.ordre === 'attaque' && c && c.viv && c.viv.length > 2) return; if (a.length) r.attaque(a[(hz() * a.length) | 0], 3.6) });
    if (a.length + e.length < 9 && B.S.sE > 700 && hz() < .3 && !B.S.fini) { const n = B.C.armee.regiment('ennemis', hz() < .5 ? 'mort' : 'noir', 24, 40, (hz() - .5) * 18, { front: 8 }); R.e.push(n); if (a.length) n.attaque(a[0], 4.2) }
    if (a.length < 3 && B.S.sA > 700 && !B.S.fini) { const n = B.C.armee.regiment('allies', hz() < .5 ? 'lance' : 'epee', 26, B.S.front - 34, (hz() - .5) * 22, { front: 9 }); R.a.push(n); if (e.length) n.attaque(e[0], 4.4); else n.va(B.S.front, n.pos().z, 3) }
  }

  /* ---------- sons fabriqués par le navigateur : cor de guerre, tambours ---------- */
  const son = (n, el) => { try { if (B && !document.hidden) _('sfx')(n, el) } catch (e) { } };
  const audio = () => { const A = essai('AU'), S = essai('SV'); return A && A.ctx && A.ctx.state === 'running' && A.sg && S && S.snd && !document.hidden ? A : null };
  const voie = A => { if (!B) return A.sg; if (!B.voie) { B.voie = A.ctx.createGain(); B.voie.connect(A.sg) } return B.voie };
  function cor(grave) {
    const A = audio(); if (!A) return; const c = A.ctx, t = c.currentTime + .03, f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(1150, t + .5); f.frequency.linearRampToValueAtTime(420, t + 2.3); f.Q.value = 1.2; f.connect(g); g.connect(voie(A));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.20, t + .22); g.gain.setValueAtTime(.20, t + 1.5); g.gain.linearRampToValueAtTime(0, t + 2.5);
    [[1, 0], [1.006, 0], [.5, 0], [1.5, .75]].forEach(([k, d], i) => { const o = c.createOscillator(), h = c.createGain(), b = grave ? 87 : 116.5; o.type = 'sawtooth'; o.frequency.setValueAtTime(b * k * .94, t + d); o.frequency.linearRampToValueAtTime(b * k, t + d + .16); h.gain.value = i === 3 ? .45 : .6; o.connect(h); h.connect(f); o.start(t + d); o.stop(t + 2.6) });
  }
  function tambours(motif, force) {                                         // motif : instants (s) des coups
    const A = audio(); if (!A) return; const c = A.ctx, t0 = c.currentTime + .03;
    motif.forEach((d, i) => { const t = t0 + d, o = c.createOscillator(), g = c.createGain(), v = (force || 1) * (i % 4 ? .34 : .5); o.type = 'sine'; o.frequency.setValueAtTime(118, t); o.frequency.exponentialRampToValueAtTime(44, t + .16); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + .55); o.connect(g); g.connect(voie(A)); o.start(t); o.stop(t + .6) });
  }

  /* ---------- ce que la simulation raconte -> ce qu'on voit ---------- */
  const temps = a => a === 3 && (LIEU[B.cfg.raid.id] || [])[3] || TEMPS[a];
  const NOMO = { C: 'Charge', V: 'Volée', T: 'Tenir la ligne' };
  const qui = p => { const j = B.cfg.joueurs[p]; return j && B.cfg.joueurs.length > 1 ? (j.moi ? 'Toi' : j.nom) : '' };
  function dis(t, fort) { B.jn = t; B.jt = 0; B.jf = fort ? 1 : 0; B.sale = 1 }
  function montreEv(e) {
    const V = B.V, v = e.u >= 0 ? V[e.u] : null, w = e.c >= 0 ? V[e.c] : null, C = B.C;
    if (e.k === 'pique') { if (v && !v.u.camp && B.plan.k !== 'ult' && B.T - B.tsui > 7) (B.tsui = B.T, propose('suite', { v, w, dur: 2.6 }, 1)) }
    else if (e.k === 'souffle') { if (v) { souffle(v, e.x, e.z, e.ult); son(e.ult ? 'ult' : 'cast', v.u.c.el) } }
    else if (e.k === 'fauche') { if (C.armee) C.armee.souffle(e.x, e.z, 4.5); if (hz() < .5) C.jouer('impact', { x: e.x, z: e.z, force: .55, type: v && v.u.c.el === 'feu' ? 'feu' : '' }) }
    else if (e.k === 'tir' || e.k === 'soin' || e.k === 'jet') { if (v && w) { attaque(v, .5); if (e.k !== 'jet') v.gueule = .4; const t = trait(v.u.c.el, v, w, e.n * DT, e.ult, e.k === 'soin'); if (e.k === 'jet') { t.jet = e.ult ? 0 : 1; t.arc = 1.8 } if (hz() < .4 || e.ult) son(e.k === 'soin' ? 'heal' : 'cast', v.u.c.el) } }
    else if (e.k === 'griffe') { if (v) { attaque(v, e.ult ? .75 : .5); v.gueule = .35; if (hz() < .45) son('swipe') } }
    else if (e.k === 'laboure') { if (v) { attaque(v, .55); v.gueule = .35; if (C.armee) C.armee.souffle(e.x, e.z, 3.4); C.jouer('poussiere', { x: e.x, z: e.z, force: 1.5 }) } }
    else if (e.k === 'choc') { C.jouer('poussiere', { x: e.x, z: e.z, force: 2.4 }); if (C.armee) C.armee.souffle(e.x, e.z, 3.2); if (w) w.recul = .28; if (C.X) C.X.secousse = Math.max(C.X.secousse, .35); son('hit'); if (v && !v.u.camp && hz() < .6) propose('choc', { x: e.x, z: e.z, dur: 2.4 }, 1) }
    else if (e.k === 'coup') {
      if (w) { w.recul = .28; w.blesse = 1.6; if (v && v.u.role === 'lourd' && !e.ult) { const b = corps(w); B.F.put((b[0] + v.x) / 2, b[1], (b[2] + v.z) / 2, 0, 0, 0, .16, .7, 2.6, 5, (PAL[v.u.c.el] || PAL.feu).c); for (let i = 0; i < 3; i++) B.F.put(b[0], b[1], b[2], (hz() - .5) * 8, 3 + 3 * hz(), (hz() - .5) * 8, .35, .28, 0, 5, [1, .8, .4, .9]); if (hz() < .3) son('hit') }
        if (e.ult && v && !v.gc) { v.gc = 1; grandCoup(v.u.c.el, w.x, w.z); setTimeout(() => { v.gc = 0 }, 900) } }
    }
    else if (e.k === 'mort') { if (w) { w.tombe = 0; w.vy = 0; if (w.h < 1) C.jouer('poussiere', { x: w.x, z: w.z, force: 2 }); B.F.put(w.x, w.y + 1.5, w.z, 0, 1, 0, 1.8, 1.4, 5, 0, [.1, .09, .09, .75]); son('death') } const c = w && w.u; if (c) dis(c.camp ? `Ennemi abattu : ${c.c.name}${v ? ' (' + v.u.c.name + ')' : ''}.` : `${c.c.name} est à terre.`, !c.camp) }
    else if (e.k === 'ultime') { if (v) { const n = v.u.c.ult && v.u.c.ult.n; if (!v.u.camp) { if ((B.vus[v.u.i] || 0) < 1 && B.T - B.tult > 9 && (!B.solo || hz() < .8)) { B.vus[v.u.i] = (B.vus[v.u.i] || 0) + 1; B.tult = B.T; propose('ult', { v, dur: 2.3 }, 0) } B.ult = { n: v.u.c.name, t: n || 'Ultime', c: (essai('ELS', {})[v.u.c.el] || {}).c || '#ffd166', d: 2.2 }; dis(`${v.u.c.name} déchaîne son ultime.`); B.sale = 1 } const P = PAL[v.u.c.el] || PAL.feu; for (let i = 0; i < (B.tel ? 8 : 18); i++) { const a = hz() * 6.28; B.F.put(v.x + Math.cos(a) * 5, v.y + 1 + hz() * 3, v.z + Math.sin(a) * 5, -Math.cos(a) * 9, .6, -Math.sin(a) * 9, .5, .6, 0, 5, P.v, hz() * .3) } } }
    else if (e.k === 'menace') { B.men = { type: e.type, t: e.n * DT }; dis(e.type === 'fleches' ? 'Les archers ennemis bandent leurs arcs. Tiens la ligne !' : 'Les catapultes ennemies nous visent. Tiens la ligne !', 1); const d = Math.max(0, e.n * DT - 1.5); B.plus.push([d, () => { if (e.type === 'fleches') { for (let i = -1; i < 2; i++) C.jouer('volee', { camp: 'ennemis', n: B.tel ? 40 : 95, feu: 1, de: { x: 44, z: i * 13 }, vers: { x: B.S.front - 19, z: i * 12 }, ecart: 9 }) } else for (let i = 0; i < 4; i++) C.jouer('catapulte', { camp: 'ennemis', vers: { x: B.S.front - 13 - i * 6, z: e.z + (hz() - .5) * 9 }, feu: i % 2 }) }]) }
    else if (e.k === 'tombe') { B.men = null; if (e.type === 'pierres') { for (let i = 0; i < 3; i++) C.jouer('impact', { x: B.S.front - 13 - i * 7, z: e.z + (hz() - .5) * 9, force: 1.3, type: i ? '' : 'feu' }) } else for (let i = 0; i < 6; i++) C.jouer('poussiere', { x: B.S.front - 12 - hz() * 18, z: (hz() - .5) * 34, force: 1 }); son('hit') }
    else if (e.k === 'ordre') { const p = qui(e.place); B.fx = { c: e.code, d: 1.1 }; B.sale = 1; cor(); tambours([0, .16, .32, .6], 1);
      if (e.code === 'V') { dis((p ? p + ' : v' : 'V') + 'olée de flèches !', 1); C.jouer('volee', { camp: 'allies', n: B.tel ? 70 : 170, feu: 1, de: { x: B.S.front - 30, z: 6 }, vers: { x: e.x, z: e.z }, ecart: 8 }); propose('vers', { x: e.x, z: e.z, dur: 2.6 }, 0) }
      else if (e.code === 'C') { dis((p ? p + ' : c' : 'C') + 'hargez !', 1); if (B.reg && C.armee) { const E = vivR(B.reg.e), r = C.armee.regiment('allies', 'cavalier', 15, B.S.front - 36, 20, { front: 5 }); B.reg.a.push(r); if (E.length) r.attaque(E[0], 9.5); else r.va(B.S.front + 8, 6, 9); vivR(B.reg.a).forEach(q => { q.r.v = Math.max(q.r.v, 5.4) }) } propose('derriere', { dur: 3 }, 0) }
      else { dis((p ? p + ' : b' : 'B') + 'oucliers levés !', 1); if (B.reg) vivR(B.reg.a).forEach(r => { if (r.r.ordre !== 'attaque' || !r.r.contact) r.pare() }) } }
    else if (e.k === 'volee') { for (let i = 0; i < 3; i++) C.jouer('impact', { x: e.x + (hz() - .5) * 14, z: e.z + (hz() - .5) * 14, force: .6, type: 'feu' }); if (C.armee) C.armee.souffle(e.x, e.z, 6); son('hit') }
    else if (e.k === 'repli') { if (v) dis(v.u.camp ? `${v.u.c.name} recule derrière ses lignes.` : `${v.u.c.name} se replie, blessé.`) }
    else if (e.k === 'revient') { if (v && !v.u.camp) dis(`${v.u.c.name} revient au combat.`) }
    else if (e.k === 'cede') { dis('Leur ligne cède !', 1) }
    else if (e.k === 'acte' && e.a > 1) { B.carton = { t: temps(e.a), s: e.a === 2 ? 'Ils nous prennent par les flancs' : 'En avant, avant qu’ils se reforment', d: 2.6 }; B.sale = 1; renforts(e.a); cor(e.a === 2); tambours([0, .22, .44, .66, 1.1, 1.32], 1); propose(e.a === 2 ? 'flancs' : 'porte', { dur: 3.4 }, 0) }
  }

  /* ================================================================ la caméra ================================================================ */
  /* elle reste du même côté (z positif) : les nôtres à gauche, l'ennemi à droite. Jamais sous le sol, jamais dans le rempart. */
  const PLANS = {
    large: (t, d, f) => [f - 9 + Math.sin(t * .13) * 4, 12.5, 33, f + 4, 2, 0, 45],
    flanc: (t, d, f) => [f - 4 + t * .8, 6.4, 24, f + 3, 3, -2, 48],
    duel: (t, d) => { const v = d.v, w = d.w, k = (v.m && v.m.size || 1.3), mx = w ? mix(v.x, w.x, .45) : v.x + 3, mz = w ? mix(v.z, w.z, .45) : v.z, e = w ? borne(Math.hypot(w.x - v.x, w.z - v.z), 4, 16) : 5, r = 7 * k + e * .75; return [mx - r * .42 + t * .9, sol(mx, mz) + v.h * .55 + 3.2 + e * .16, mz + r, mx + 1, sol(mx, mz) + v.h * .8 + 2, mz - 1, 48] },
    derriere: (t, d, f) => [f - 40 + t * 1.5, 12, 18, f + 10, 1.5, -1, 48],
    biais: (t, d, f) => [f + 17 - t * .7, 9, 30, f - 4, 2.5, -1, 46],
    haut: (t, d, f) => [f - 24, 27, 30, f + 6, 0, -2, 46],
    suite: (t, d) => { const v = d.v; if (Math.sin(v.yaw) < .15) return PLANS.duel(t, d); const w = d.w && !d.w.u.mort ? d.w : null, s = Math.sin(v.yaw), c = Math.cos(v.yaw), k = (v.m && v.m.size || 1.3); return [v.x - s * 11 * k + 1.5, v.y + 3.2 * k, v.z - c * 11 * k + 3.5, mix(v.x + s * 9, w ? w.x : v.x + s * 9, .5), v.y + .2, mix(v.z + c * 9, w ? w.z : v.z + c * 9, .5), 56] },
    ult: (t, d, f) => { const v = d.v, k = (v.m && v.m.size || 1.3); if (v.u.role === 'vol' && t > 1.1) return PLANS.suite(t, d); return [v.x - 4.5 * k + t * 1.3, v.y + 2.1 * k, v.z + 8.6 * k - t * .5, v.x + 3.4 * k, v.y + 1.1 * k, v.z - 1.5, 48] },
    choc: (t, d) => [d.x - 7 + t, 4.2 + sol(d.x, d.z), d.z + 14, d.x, 2.4 + sol(d.x, d.z), d.z, 46],
    vers: (t, d, f) => [mix(f - 16, d.x - 15, lis(0, 1.6, t)), 12, mix(28, d.z + 22, lis(0, 1.6, t)), d.x, 1, d.z, 46],
    flancs: (t, d, f) => [f - 14 + t * 2, 14, 20 + t * 2, 30, 1, mix(-22, 22, lis(.3, 3, t)), 52],
    porte: (t) => { const p = B.porte; return [p.x - 35 + t * 1.6, 11, p.z + 22, p.x - 11, 2.2, p.z, 50] }
  };
  /* l'allié le plus intéressant à regarder : un lourd au contact d'abord, sinon un tireur qui vise ; jamais deux fois de suite le même */
  function vedette() { let m = null, s = -1; for (const v of B.V) { const u = v.u; if (u.camp || u.mort || !v.m || u.ci < 0 || v === B.dv0) continue; const w = B.V[u.ci], d = Math.hypot(w.x - v.x, w.z - v.z); if (w.u.mort || d > 26) continue; const k = (u.role === 'lourd' ? 3 : u.role === 'tir' ? 1.4 : u.role === 'vol' ? 1 : .4) + hz() * 1.5 - d * .04; if (k > s) { s = k; m = { v, w } } } if (m) B.dv0 = m.v; return m }
  const COUPE = { ult: 1, duel: 1, suite: 1, choc: 1, derriere: 1, porte: 1, flancs: 1, biais: 1 };
  function propose(k, d, rang) { const P = B.plan; if (B.large || !P || B.etat !== 'bataille') return; if (rang > 0 && (P.t < P.d.dur * .8 || B.calme > 0)) return; if (rang === 0 && P.rang === 0 && P.t < 1.2 && k !== 'ult') return; plan(k, d, rang) }
  function plan(k, d, rang) { B.plan = { k, d: d || {}, t: 0, rang: rang || 0 }; if (COUPE[k] || !B.cam.ok) B.cam.coupe = 1; if (k === 'ult' || k === 'suite') B.calme = 3 }
  function camera(dt) {
    const T3 = _('T3'), c = T3.camera, K = B.cam, P = B.plan, f = B.fv; B.calme = Math.max(0, (B.calme || 0) - dt); P.t += dt;
    if (B.etat === 'bataille') { if (B.large) { if (P.k !== 'haut') plan('haut', { dur: 1e9 }, 9) } else if (P.t > (P.d.dur || 5)) { const L = ['duel', 'duel', 'flanc', 'duel', 'biais', 'derriere']; let k = P.k !== 'large' && P.k !== 'flanc' && P.k !== 'biais' ? (hz() < .65 ? 'large' : 'flanc') : L[(hz() * L.length) | 0], d2 = {}; if (k === 'duel') { d2 = vedette(); if (!d2) { k = P.k === 'flanc' ? 'large' : 'flanc'; d2 = {} } } d2.dur = k === 'large' ? 5 + hz() * 1.5 : 4.2; plan(k, d2, 2) } }
    const q = P.f ? P.f(P.t) : PLANS[P.k](P.t, P.d, f), XM = B.xcam, tel = c.aspect || 1.7; let x = borne(q[0], -57, XM), z = borne(q[2], P.f ? -30 : -8, 46), y = q[1]; const g = Math.max(sol(x, z), sol(x + 1.5, z - 2), sol(x, z - 4)); if (!P.f || !P.abs) y = Math.max(y, g + 2.3);
    if (!P.f || P.gare) { let l = 0; for (const w of B.V) { if (!w.m || !w.m.outer.visible || w === P.d.v || w === P.d.w) continue; const R = (/^(large|flancs?|biais|porte)$/.test(P.k) ? 9 : 5.5) + 3.4 * (w.m.size || 1), e = Math.hypot(w.x - x, w.y + 1.5 - y, w.z - z); if (e < R) l = Math.max(l, (R - e) * 1.15 + Math.max(0, w.y - y) * .5) } K.leve = K.coupe ? l : mix(K.leve || 0, l, Math.min(1, dt * (l > (K.leve || 0) ? 7 : 3))); y += K.leve; z += K.leve * .55 }
    const v = K.coupe ? 1 : 1 - Math.exp(-dt * (P.k === 'suite' ? 6 : P.f ? 14 : 2.3)); if (K.coupe) { K.p.set(x, y, z); K.l.set(q[3], q[4], q[5]); K.f = q[6] } else { K.p.x = mix(K.p.x, x, v); K.p.y = mix(K.p.y, y, (K.leve || 0) > 1 && y > K.p.y ? Math.max(v, 1 - Math.exp(-dt * 5)) : v); K.p.z = mix(K.p.z, z, v); K.l.x = mix(K.l.x, q[3], v); K.l.y = mix(K.l.y, q[4], v); K.l.z = mix(K.l.z, q[5], v); K.f = mix(K.f, q[6], v) } K.coupe = 0; K.ok = 1; K.p.y = Math.max(K.p.y, sol(K.p.x, K.p.z) + 2);
    const s = borne(B.C.secousse || 0, 0, 1) * (B.tel ? .22 : .3); c.position.set(K.p.x + (hz() - .5) * s, K.p.y + (hz() - .5) * s, K.p.z + (hz() - .5) * s); c.lookAt(K.l); if (!P.bl) { P.bl = []; const s = P.d.v; if (s && s.m) for (const w of B.V) { if (!w.m || w === s || w === P.d.w || w.u.mort) continue; const a = s.x - K.p.x, b = s.y + 1.4 - K.p.y, e = s.z - K.p.z, i = w.x - K.p.x, j = w.y + 1.4 * w.m.size - K.p.y, o = w.z - K.p.z, q = (i * a + j * b + o * e) / (a * a + b * b + e * e); if (q > 0 && Math.hypot(i, j, o) < 4.6 * w.m.size || q > .05 && q < .82 && Math.hypot(i - a * q, j - b * q, o - e * q) < 1.7 * w.m.size) P.bl.push(w) } } for (const w of B.V) if (w.m && w.m.outer.visible && w !== P.d.v && (P.bl.indexOf(w) >= 0 || Math.hypot(w.x - K.p.x, w.y + 1.4 * w.m.size - K.p.y, w.z - K.p.z) < Math.max(1.8 + 2.3 * w.m.size, P.pres || 0))) { w.m.outer.visible = false; if (w.omb) w.omb.visible = false } const fov = K.f * (tel < 1 ? 1.25 : 1); if (Math.abs(c.fov - fov) > .01 || c.view) { c.fov = fov; if (c.clearViewOffset) c.clearViewOffset(); c.updateProjectionMatrix() }
  }

  /* ================================================================ l'ouverture ================================================================ */
  const dejaVue = id => { const j = new Date(), c = id + j.getFullYear() + '-' + j.getMonth() + '-' + j.getDate(); let l = ''; try { l = localStorage.getItem('arene-guerre-vues') || ''; if (l.indexOf(c) < 0) localStorage.setItem('arene-guerre-vues', (l.split(',').filter(x => x.indexOf('' + j.getFullYear() + '-' + j.getMonth() + '-' + j.getDate()) > 0).concat(c)).join(',')) } catch (e) { } return l.indexOf(c) >= 0 };
  function ouverture() {
    const id = B.cfg.raid.id, L = LIEU[id] || ['', ''], court = B.court, P = B.porte, cr = B.crete, V = B.V; B.etat = 'ouverture'; B.to = 0;
    const etapes = court ? [
      [0, () => { plan('o', {}, 9); B.plan.f = t => [-52 + t * 6, 17 - t * 2.2, 33 - t * 2, 12, 2, -1, 48]; B.titre = { n: B.cfg.raid.name, s: B.cfg.tier.name, l: L[0] }; B.sale = 1; cor() }],
      [2.6, () => { B.titre = null; B.sale = 1; plan('o2', {}, 9); B.plan.f = t => [-49 + t * 3, 8, 18 - t, 14, 4, -1, 56]; B.cam.coupe = 1; charge() }], [4.4, () => bataille()]
    ] : [
      [0, () => { plan('o', {}, 9); B.plan.f = t => { const k = lis(0, 4.2, t); return [mix(-56, -31, k), mix(26, 9.5, k), mix(34, 27, k), mix(4, 14, k), mix(1, 3, k), -2, 48] }; tambours([0, .5, 1, 1.25, 1.5, 2, 2.5, 2.75, 3, 3.5], .8) }],
      [.7, () => { B.titre = { n: B.cfg.raid.name, s: B.cfg.tier.name, l: L[0] }; B.sale = 1; cor() }],
      [4.0, () => { B.titre = null; B.sale = 1; plan('o2', {}, 9); B.cam.coupe = 1; B.plan.f = t => [mix(-13, -22, lis(0, 3.4, t)), 4.2 + t * .35, mix(25, 22, lis(0, 3.4, t)), mix(-24, -29, lis(0, 3.4, t)), 5.2, 1, 52]; B.sous = `${B.S.n} dragon${B.S.n > 1 ? 's' : ''}, une seule ligne.`; B.plan.gare = 1; tambours([0, .5, 1, 1.25, 1.5, 2, 2.5, 2.75], .9) }],
      [7.3, () => { B.sous = L[1]; B.sale = 1; plan('o3', {}, 9); B.cam.coupe = 1; B.plan.f = t => [mix(9, 14, lis(0, 3, t)), 3.6, mix(17, 13, lis(0, 3, t)), P.x - 9, 3.4, P.z + 1, 44]; cor(1) }],
      [10.1, () => { B.sous = ''; B.sale = 1; const b = B.boss; if (b && b.m) { b.on = 1; b.x = cr.x; b.z = cr.z; b.h = B.hcrete; b.vol = 1 } plan('o4', {}, 9); B.cam.coupe = 1; B.plan.f = t => [cr.x - 17 + t * 1.3, sol(cr.x, cr.z) + B.hcrete + 2.2, cr.z + 20 - t, cr.x, sol(cr.x, cr.z) + B.hcrete + 4.2, cr.z, 44]; B.plan.pres = 13; if (B.C.X) B.C.jouer('eclair', { force: 1 }) }],
      [10.7, () => { if (B.boss) { B.boss.gueule = 1.3; son('ult', B.boss.c.el) } }],
      [12.4, () => { B.sous = 'Pour les cinq Clans, en avant !'; B.sale = 1; if (B.boss) B.boss.on = 0; plan('o5', {}, 9); B.cam.coupe = 1; B.plan.gare = 1; B.plan.f = t => [-50 + t * 5, 11.5 - t, 21 - t, 12, 2.5, -1, 52]; cor(); tambours([0, .18, .36, .54, .72, .9, 1.08, 1.26, 1.5], 1.1); charge() }],
      [14.6, () => bataille()]
    ];
    B.etapes = etapes; B.ouv = court ? 4.4 : 14.6;
  }
  function charge() { melee(5.2) }
  function bataille() { B.etat = 'bataille'; B.titre = null; B.sous = ''; B.etapes = null; B.acc = 0; if (B.boss) B.boss.on = 0; B.carton = { t: TEMPS[1], s: 'Tiens la ligne, choisis le bon moment', d: 2.4 }; if (B.plan.k[0] === 'o') { plan('derriere', { dur: 3.2 }, 2); B.cam.coupe = 0 } musique(); B.sale = 1; if (!B.regOk) { B.regOk = 1; melee(5) } }
  const musique = () => { try { _('auScene')() } catch (e) { } };
  /* pendant l'ouverture, chacun rejoint sa place : les volants arrivent de derrière et se posent en vol, les lourds montent en ligne, l'ennemi sort de sa porte */
  function placeOuv(v, t) {
    const u = v.u, c = B.court; if (u.camp) { if (u.vague !== 1) return null; const a = c ? 0 : 6.9 + (u.rang % 6) * .22, k = lis(a, a + (c ? 1.4 : 3.4), t), P = B.porte; return [mix(P.x - 1, u.x, k), mix(P.z + (u.rang % 3 - 1) * 1.6, u.z, k), u.air ? mix(9, u.h0, k) : 0] }
    const r = u.rang; if (u.air) { const a = c ? -.5 : 2.4 + (r % 5) * .42, k = lis(a, a + 3.1, t); return [mix(u.x - 46, u.x, k), u.z + (1 - k) * (u.z > 0 ? 16 : -10), mix(25, u.h, lis(a, a + 3.3, t))] } const a = c ? -1 : 2.8 + (r % 4) * .3, k = lis(a, a + 3.4, t); return [mix(u.x - 13, u.x, k), u.z, 0];
  }

  /* ================================================================ le chef sort ================================================================ */
  function sceneBoss() {
    B.etat = 'boss'; B.to = 0; B.men = null; const P = B.porte, D = B.pboss, X = B.C, n = String(B.cfg.raid.bossName || '').split(' · '); musique(); B.titre = null; B.carton = null; B.sale = 1; dis('');
    B.etapes = [
      [0, () => { plan('b1', {}, 9); B.cam.coupe = 1; B.plan.f = t => [P.x - 25 + t, 6.5, P.z + 15, P.x - 2, 4, P.z, 46]; X.jouer('repli', { camp: 'ennemis' }); B.sous = (LIEU[B.cfg.raid.id] || [])[4] || 'La porte est tombée.'; B.sale = 1; cor() }],
      [.35, () => { for (let i = 0; i < 3; i++) X.jouer('impact', { x: P.x - 1 - hz() * 3, z: P.z + (i - 1) * 3, force: 1.5, type: 'feu' }); X.jouer('fumee', { x: P.x - 1, z: P.z, force: 1.8 }); son('hit') }],
      [1.5, () => { const b = B.boss; if (b && b.m) { b.on = 1; b.de = [P.x + 1, P.z, 0]; b.vers = [D.x, D.z]; b.saut = 0; b.vol = 0 } B.sous = ''; B.sale = 1; tambours([0, .45, .9, 1.35], 1.3); X.jouer('eclair', { force: 1 }) }],
      [2.3, () => { plan('b2', {}, 9); B.cam.coupe = 1; B.plan.f = t => [D.x - 13 + t * .7, 4.4, D.z + 20 - t * .7, D.x + 1, mix(9, 4.2, lis(0, .8, t)), D.z, 50] }],
      [3.05, () => { X.jouer('onde', { x: D.x, z: D.z, r: 15 }); X.jouer('impact', { x: D.x, z: D.z, force: 1.7 }); if (X.X) X.X.secousse = 1; son('crit'); B.ligne = 1 }],
      [3.6, () => { if (B.boss) B.boss.gueule = 1.6; son('ult', B.boss && B.boss.c.el); B.titre = { n: n[0], s: n[1] || '', l: '', boss: 1 }; B.sale = 1 }],
      [5.7, () => { B.noir = 1; B.sale = 1 }], [6.3, () => termine()]
    ]; B.ouv = 6.3;
  }
  function perdu() { B.etat = 'perdu'; B.to = 0; B.men = null; B.sale = 1; musique(); plan('p', {}, 9); const f = B.fv; B.plan.f = t => [f - 22 - t, 9 + t * 1.2, 26 + t, f - 12, 1.5, 0, 46]; B.titre = { n: 'La ligne est rompue', s: '', l: 'Le Raid s’arrête ici, mais tu connais le terrain.' }; if (B.C.jouer) B.C.jouer('repli', { camp: 'allies' }); cor(1); B.etapes = [[3.0, () => { B.noir = 1; B.sale = 1 }], [3.6, () => termine()]]; B.ouv = 3.6 }
  function termine() { if (!B || B.rendu) return; B.rendu = 1; B.etapes = null; B.etat = 'attente'; B.sale = 1; const f = B.cfg.fin, dx = B.S.dx(); B.resultat = dx; try { f && f(dx) } catch (e) { console.error('bataille : fin', e) } }

  /* ================================================================ l'écran ================================================================ */
  const CSS = `.gw{position:fixed;inset:0;z-index:8;pointer-events:none;font-family:Inter,system-ui,sans-serif;color:#f4ecd8;--hx:calc(10px + var(--sl,0px));--hd:calc(10px + var(--sr,0px));user-select:none;-webkit-user-select:none}
.gw button{font:inherit;color:inherit;cursor:pointer;pointer-events:auto;touch-action:manipulation}.gw button:focus-visible{outline:3px solid #ffd166;outline-offset:2px}
.gw-h{position:absolute;left:0;right:0;top:0;padding:calc(8px + var(--st,0px)) var(--hd) 26px var(--hx);display:grid;grid-template-columns:minmax(0,1fr) minmax(210px,420px) minmax(0,1fr);gap:14px;align-items:start;background:linear-gradient(rgba(8,6,10,.78),rgba(8,6,10,0))}
.gw-l b{display:block;font:800 16px/1.15 Cinzel,Georgia,serif;letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gw-l small{font-size:12.5px;color:#cfc3aa}
.gw-f{display:grid;grid-template-columns:1fr auto 1fr;gap:4px 9px;align-items:center;font-size:12.5px;font-weight:700}.gw-f .t{text-align:center;font-weight:600;color:#e9dcbf;white-space:nowrap}.gw-f .e{text-align:right}.gw-f i{display:block;height:7px;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.18);overflow:hidden}.gw-f i em{display:block;height:100%;width:100%;transform-origin:0 0;transition:transform .5s}.gw-f .a em{background:#5b8fd6}.gw-f .b em{background:#c2442f;transform-origin:100% 0}.gw-f .p{grid-column:1/-1;display:flex;align-items:center;gap:8px;color:#e9dcbf}.gw-f .p i{flex:1}.gw-f .p em{background:#d8a24a}
.gw-o button{min-width:42px}.gw-o{display:flex;gap:6px;justify-content:flex-end;flex-wrap:nowrap}.gw-o button{min-height:40px;padding:0 12px;border-radius:6px;border:1px solid rgba(255,236,196,.28);background:rgba(18,14,16,.74);font-size:13px;font-weight:600;white-space:nowrap}.gw-o button.on{background:#e9dcbf;color:#1b1410}.gw-o span{align-self:center;font-size:12.5px;color:#cfc3aa;white-space:nowrap}
.gw-b{position:absolute;left:0;right:0;bottom:0;padding:34px var(--hd) calc(10px + var(--sb,0px)) var(--hx);display:flex;align-items:flex-end;justify-content:space-between;gap:12px;background:linear-gradient(rgba(8,6,10,0),rgba(8,6,10,.72))}
.gw-e{display:flex;gap:6px 14px;flex-wrap:wrap;align-items:flex-end;min-width:0}.gw-j>small{display:block;font-size:12px;font-weight:700;color:#cfc3aa;margin-bottom:3px;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gw-j.moi>small{color:#9cc3ff}.gw-j>div{display:flex;gap:4px}
.gw-u{position:relative;width:46px}.gw-u .por{display:block;width:46px;height:46px;border-radius:5px;overflow:hidden;border:1px solid rgba(255,255,255,.35)}.gw-u .por img,.gw-u .por svg{width:100%;height:100%;object-fit:cover;display:block}.gw-u i{display:block;height:5px;margin-top:2px;background:rgba(0,0,0,.6);overflow:hidden}.gw-u i em{display:block;height:100%;background:#7fcf6a;transform-origin:0 0;transition:transform .3s}.gw-u i.n{height:3px;margin-top:1px}.gw-u i.n em{background:#e7c35a}.gw-u.bas i em{background:#e08a3a}.gw-u.ko .por{filter:grayscale(1) brightness(.5)}.gw-u.ko::after{content:"";position:absolute;left:8px;right:8px;top:22px;height:3px;background:#c2442f;transform:rotate(-38deg)}
.gw-r{display:flex;gap:8px;flex:none}.gw-r button{position:relative;width:78px;height:78px;border-radius:8px;border:1px solid rgba(255,236,196,.4);background:linear-gradient(#3a2b22,#1d1512);overflow:hidden;padding:7px 2px 5px;font-size:12.5px;font-weight:700;line-height:1.1;display:flex;flex-direction:column;align-items:center;justify-content:space-between}.gw-r svg{width:32px;height:32px}.gw-r .att svg{visibility:hidden}.gw-r button>s{position:absolute;inset:0;background:rgba(6,5,8,.72);transform-origin:50% 100%;transform:scaleY(0);pointer-events:none}.gw-r button>u{position:absolute;inset:0;display:grid;place-items:center;font-size:21px;text-decoration:none;color:#fff;text-shadow:0 1px 4px #000}.gw-r button.sert{border-color:#ffd166;box-shadow:0 0 0 2px #ffd166}.gw-r button.sert svg{color:#ffd166}.gw-r button.agit{background:linear-gradient(#7a5a22,#3c2a12)}.gw-r button:active{transform:translateY(1px)}
.gw-jn{position:absolute;left:50%;bottom:calc(98px + var(--sb,0px));transform:translateX(-50%);max-width:min(560px,60%);font-size:14px;font-weight:600;text-shadow:0 1px 3px #000,0 0 8px #000;text-align:center;transition:opacity .4s}.gw-jn.f{color:#ffd9a0}
.gw-ct{position:absolute;left:0;right:0;top:21%;text-align:center;text-shadow:0 2px 10px #000,0 0 3px #000;animation:gwct .5s both}.gw-ct b{display:block;font:800 32px/1.1 Cinzel,Georgia,serif}.gw-ct small{font-size:16px;color:#eadfc6}
.gw-ul{position:absolute;left:var(--hx);top:30%;text-shadow:0 2px 10px #000,0 0 3px #000;animation:gwul .28s both}.gw-ul small{display:block;font-size:15px;font-weight:700}.gw-ul b{font:800 27px/1.1 Cinzel,Georgia,serif}
.gw-ba{position:absolute;left:0;right:0;height:11%;background:#050407}.gw-ba.h{top:0}.gw-ba.l{bottom:0}.gw-ti{position:absolute;left:7%;bottom:18%;max-width:74%;text-shadow:0 2px 12px #000,0 0 3px #000;animation:gwct .7s both}.gw-ti b{display:block;font:800 46px/1.05 Cinzel,Georgia,serif}.gw-ti small{display:block;font-size:17px;font-weight:700;color:#e7c35a;margin-top:4px}.gw-ti p{margin:7px 0 0;font-size:17px;line-height:1.35}
.gw-so{position:absolute;left:0;right:0;bottom:calc(3.2% + var(--sb,0px));text-align:center;font-size:18px;font-weight:600;padding:0 130px}.gw .gw-pa{position:absolute;right:var(--hd);bottom:calc(2.4% + var(--sb,0px));min-height:44px;min-width:92px;border-radius:6px;border:1px solid rgba(255,236,196,.35);background:rgba(18,14,16,.8);font-size:14px;font-weight:700}
.gw-no{position:absolute;inset:0;background:#050407;opacity:0;transition:opacity .55s}.gw-no.on{opacity:1}.gw-at{position:absolute;inset:0;display:grid;place-items:center;font-size:17px;font-weight:600}
.gw-q{position:absolute;inset:0;display:grid;place-items:center;background:rgba(5,4,7,.6);pointer-events:auto}.gw-q>div{width:min(380px,88%);padding:18px;border-radius:8px;background:#1e1714;border:1px solid rgba(255,236,196,.35);text-align:center}.gw-q b{font-size:18px}.gw-q p{margin:6px 0 14px;font-size:14.5px;color:#e2d6bc}.gw-q button{min-height:46px;padding:0 18px;margin:0 4px;border-radius:6px;border:1px solid rgba(255,236,196,.35);background:#33261f;font-weight:700;font-size:14.5px}.gw-q button.p{background:#e9dcbf;color:#1b1410}
.gw-v{position:absolute;left:0;top:0;width:46px;height:5px;margin:0 0 0 -23px;background:rgba(0,0,0,.62);overflow:hidden;display:none}.gw-v em{display:block;height:100%;background:#7fb0ff;transform-origin:0 0}.gw-v.e em{background:#df5a43}.gw-v.m em{background:#8fe07a}
@keyframes gwct{from{opacity:0;transform:translateY(9px)}}@keyframes gwul{from{opacity:0;transform:translateX(-24px)}}
html.short .gw-h{padding-top:calc(5px + var(--st,0px));gap:8px;grid-template-columns:minmax(0,1fr) minmax(190px,270px) auto}html.short .gw-l b{font-size:14px}html.short .gw-l small{font-size:12px}html.short .gw-f{font-size:12px;gap:2px 7px}html.short .gw-f i{height:6px}html.short .gw-o{gap:4px}html.short .gw-o button{padding:0 9px;font-size:12.5px;min-height:38px}
html.short .gw-u,html.short .gw-u .por{width:34px}html.short .gw-u .por{height:34px}html.short .gw-u.ko::after{top:16px;left:5px;right:5px}html.short .gw-u i{height:4px}html.short .gw-e{gap:3px 9px}html.short .gw-r{gap:6px}html.short .gw-r button{width:62px;height:62px;font-size:12px;padding:4px 1px}html.short .gw-r svg{width:27px;height:27px}html.short .gw-jn{bottom:calc(76px + var(--sb,0px));font-size:13px}html.short .gw-ct{top:19%}html.short .gw-ct b{font-size:23px}html.short .gw-ct small{font-size:14px}html.short .gw-ul b{font-size:21px}html.short .gw-ti b{font-size:31px}html.short .gw-ti p,html.short .gw-ti small{font-size:14.5px}html.short .gw-so{font-size:14.5px;padding:0 110px}html.short .gw-b{padding-top:18px;padding-bottom:calc(6px + var(--sb,0px))}
html.w700:not(.short) .gw-h{grid-template-columns:minmax(0,1fr) auto;gap:8px}html.w700:not(.short) .gw-f{grid-column:1/-1;grid-row:2}html.w700:not(.short) .gw-o button{padding:0 9px;font-size:12.5px}html.w700:not(.short) .gw-o{gap:4px}html.w560:not(.short) .gw-h{grid-template-columns:1fr}html.w560:not(.short) .gw-f{grid-row:auto}html.w560:not(.short) .gw-b{flex-direction:column;align-items:stretch}html.w560:not(.short) .gw-r{justify-content:center}html.w560:not(.short) .gw-u,html.w560:not(.short) .gw-u .por{width:40px}html.w560:not(.short) .gw-u .por{height:40px}html.w560:not(.short) .gw-jn{bottom:190px;max-width:88%}html.w560:not(.short) .gw-so{padding:0 110px 0 12px;text-align:left}html.w560:not(.short) .gw-ti b{font-size:32px}
@media(prefers-reduced-motion:reduce){.gw-ct,.gw-ul,.gw-ti{animation:none}}`;
  const ICO = { C: '<path d="M4 25 21 8M21 8l-1 7M21 8l-7 1M9 27l-4-4M15 26l11-3-3-7"/>', V: '<path d="M6 26 24 8M24 8h-7M24 8v7M5 17l9-9M14 8H9M14 8v5M17 27l9-9M26 18h-5M26 18v5"/>', T: '<path d="M16 4 6 8v8c0 6 4 10 10 13 6-3 10-7 10-13V8L16 4zM16 9v15M10 14h12"/>' };
  const svg = k => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`;
  const bt = (x, t, c, l) => `<button data-x="gld:gw:${x}"${c ? ` class="${c}"` : ''}${l ? ` aria-label="${l}"` : ''}>${t}</button>`, mil = n => String(Math.round(n / 10) * 10).replace(/(\d)(?=(\d{3})+$)/g, '$1 ');
  const peutPasser = () => !!B.cfg.chefIci || B.cfg.joueurs.length < 2;
  function interieur() {
    const e = _('esc'), S = B.S, R = B.cfg.raid, T = B.cfg.tier, pic = _('pic'), film = B.etat !== 'bataille', tel = document.documentElement.classList.contains('short');
    const q = B.quitte ? `<div class="gw-q" role="dialog" aria-label="Quitter la bataille"><div><b>Quitter la bataille ?</b><p>Le Raid s’arrête ici pour toi, sans butin.</p>${bt('reste', 'Continuer', 'p')}${bt('part', 'Quitter')}</div></div>` : '';
    if (B.etat === 'attente') return `<div class="gw-no on"></div><div class="gw-at">${B.cfg.joueurs.length > 1 && !B.cfg.chefIci ? 'On attend le chef du groupe…' : 'Le chef ennemi approche…'}</div>${q}`;
    if (film) { const t = B.titre; return `<div class="gw-ba h"></div><div class="gw-ba l"></div>${t ? `<div class="gw-ti"><b>${e(t.n)}</b>${t.s ? `<small>${e(t.s)}</small>` : ''}${t.l ? `<p>${e(t.l)}</p>` : ''}</div>` : ''}${B.sous ? `<div class="gw-so">${e(B.sous)}</div>` : ''}${peutPasser() ? `<button class="gw-pa" data-x="gld:gw:passe">Passer</button>` : ''}<div class="gw-no${B.noir ? ' on' : ''}"></div>${q}` }
    const J = B.cfg.joueurs.map((j, p) => { const L = S.A.filter(u => u.place === p); return L.length ? `<div class="gw-j${j.moi ? ' moi' : ''}">${B.cfg.joueurs.length > 1 ? `<small>${e(j.moi ? 'Toi' : j.nom)}</small>` : ''}<div>${L.map(u => `<div class="gw-u" id="gw-u${u.i}" aria-label="${e(u.c.name)}">${pic(u.c)}<i><em></em></i><i class="n"><em></em></i></div>`).join('')}</div></div>` : '' }).join('');
    return `${S.U.map(u => `<div class="gw-v${u.camp ? ' e' : B.cfg.joueurs[u.place] && B.cfg.joueurs[u.place].moi ? ' m' : ''}" id="gw-v${u.i}"><em></em></div>`).join('')}
<div class="gw-h"><div class="gw-l"><b>${e(R.name)}</b><small>${e(T.name)}</small></div>
<div class="gw-f"><span class="a0" id="gw-na"></span><span class="t">${S.acte}. ${temps(S.acte)}</span><span class="e" id="gw-ne"></span><i class="a"><em id="gw-fa"></em></i><span class="t" id="gw-t"></span><i class="b"><em id="gw-fe"></em></i>${S.acte === 3 ? '<div class="p"><span>' + ((LIEU[R.id] || [])[2] || 'Porte') + '</span><i><em id="gw-p"></em></i></div>' : ''}</div>
<div class="gw-o">${bt('cam', tel ? 'Vue' : 'Vue large', B.large ? 'on' : '', 'Vue large')}${B.cfg.chefIci || B.cfg.joueurs.length < 2 ? bt('vit', '×' + B.vit, B.vit > 1 ? 'on' : '', 'Vitesse ×' + B.vit) : `<span>×${B.vit}</span>`}${peutPasser() ? bt('saut', tel ? 'Boss' : 'Phase boss', '', 'Aller à la phase du boss') : ''}${bt('quit', 'Quitter')}</div></div>
${B.carton ? `<div class="gw-ct" style="animation-delay:-${(B.carton.d0 - B.carton.d || 0).toFixed(2)}s"><b>${e(B.carton.t)}</b><small>${e(B.carton.s)}</small></div>` : ''}${B.ult ? `<div class="gw-ul" style="animation-delay:-${(2.2 - B.ult.d).toFixed(2)}s"><small style="color:${B.ult.c}">${e(B.ult.n)}</small><b>${e(B.ult.t)}</b></div>` : ''}
<div class="gw-jn${B.jf ? ' f' : ''}" id="gw-jn" role="status">${e(B.jn || '')}</div>
<div class="gw-b"><div class="gw-e">${J}</div><div class="gw-r">${['C', 'V', 'T'].map(k => `<button data-x="gld:gw:${k}" id="gw-o${k}" aria-label="${NOMO[k]}">${svg(k)}<span>${k === 'T' ? 'Tenir' : NOMO[k]}</span><s></s><u></u></button>`).join('')}</div></div>${q}`;
  }
  function vue() { if (!B) return ''; return `<div class="gw" id="gw">${interieur()}</div>` }
  const met = (id, f) => { const e = document.getElementById(id); if (e) f(e) }, larg = (e, k) => { const v = `scaleX(${borne(k, 0, 1).toFixed(3)})`; if (e.dataset.k !== v) { e.dataset.k = v; e.style.transform = v } }, dit = (e, t) => { if (e.textContent !== t) e.textContent = t };
  function peint(dt) {
    const g = document.getElementById('gw'); if (!g) return; if (B.sale) { B.sale = 0; g.innerHTML = interieur(); B.tp = 0 } if (B.etat !== 'bataille') return; B.jt += dt; met('gw-jn', e => { e.style.opacity = B.jt > 3.6 ? 0 : 1 });
    if (B.V.length) barres(); if ((B.tp -= dt) > 0) return; B.tp = .12; const S = B.S, D = REG.ordre;
    met('gw-na', e => dit(e, mil(S.sA))); met('gw-ne', e => dit(e, mil(S.sE))); met('gw-fa', e => larg(e, S.sA / S.sA0)); met('gw-fe', e => larg(e, S.sE / S.sE0)); met('gw-p', e => larg(e, S.porte / 100)); met('gw-t', e => { const s = Math.floor(S.p * DT); dit(e, `${(s / 60) | 0}:${('0' + s % 60).slice(-2)}`) });
    S.A.forEach(u => met('gw-u' + u.i, e => { const k = u.mort ? 0 : u.hp / u.max, c = 'gw-u' + (u.mort ? ' ko' : k < .35 ? ' bas' : ''); if (e.className !== c) e.className = c; larg(e.children[1].firstChild, k); larg(e.children[2].firstChild, u.mort ? 0 : u.en / 100) }));
    ['C', 'V', 'T'].forEach(k => met('gw-o' + k, e => { const r = Math.max(0, S.dispo[k] - S.p), att = B.att[k] && B.att[k] > S.p, c = S.eff[k] > S.p ? 'agit' : r <= 0 && S.conseil === k ? 'sert' : r > 0 ? 'att' : ''; const c2 = c === 'agit' ? 'agit att' : c; if (e.className !== c2) e.className = c2; e.children[2].style.transform = `scaleY(${(r / pas(D[k].rech)).toFixed(3)})`; dit(e.children[3], att || r <= 0 ? '' : String(Math.ceil(r * DT))) }));
  }
  function barres() {
    const c = _('T3').camera, W = B.S.U; if (!window.THREE) return; W.forEach((u, i) => { const v = B.V[i], e = document.getElementById('gw-v' + i); if (!e) return; if (v && v.blesse > 0) v.blesse -= .016; const mont = v && v.m && u.on && !u.mort && !B.large && (!u.camp || v.blesse > 0) && B.plan.k !== 'ult'; if (!mont) { if (e.style.display !== 'none') e.style.display = 'none'; return }
      _p.set(v.x, v.y + 2.9 * (v.m.size || 1), v.z).project(c); if (_p.z > 1 || Math.abs(_p.x) > .97 || Math.abs(_p.y) > .8) { e.style.display = 'none'; return } e.style.display = 'block'; e.style.left = ((_p.x + 1) * 50).toFixed(2) + '%'; e.style.top = ((1 - _p.y) * 50).toFixed(2) + '%'; larg(e.firstChild, u.hp / u.max) });
  }

  /* ================================================================ le temps : horloge -> pas de simulation -> image ================================================================ */
  function cfgSim(o) { return { seed: o.seed >>> 0, niveau: o.niveau, tier: o.tier, raid: o.raid, byId: _('byId'), mul: _('statMul'), allies: [].concat.apply([], o.joueurs.map((j, p) => j.dragons.map(d => Object.assign({}, d, { place: p })))) } }
  function unPas(muet) {
    const S = B.S, p = S.p + 1, L = []; while (B.io < B.ordres.length && B.ordres[B.io][0] <= p) { if (B.ordres[B.io][0] === p) L.push(B.ordres[B.io]); B.io++ } const ac = S.acte;
    B.V.forEach(v => { v.px = v.u.x; v.pz = v.u.z; v.phh = v.u.h }); S.pas(L); if (S.acte !== ac) B.sale = 1; if (!muet) for (const e of S.ev) { try { if (B.C.jouer) montreEv(e) } catch (z) { console.warn('bataille : image', z) } } else for (const e of S.ev) if (e.k === 'acte' && B.reg && B.C.armee) renforts(e.a);
  }
  /* un ordre arrivé après son pas : la bataille est rejouée depuis le début avec lui, l'image rejoint en douceur */
  function rejoue() { const n = B.S.p, S = deroule(B.cs, B.ordres, n); if (B.V.length) B.V.forEach((v, i) => { const u = S.U[i]; v.ox = v.x - u.x; v.oz = v.z - u.z; v.u = u; v.px = u.x; v.pz = u.z; v.phh = u.h }); B.S = S; B.io = 0; while (B.io < B.ordres.length && B.ordres[B.io][0] <= S.p) B.io++; B.sale = 1 }
  function avance(s) {                                                      // s : secondes écoulées à l'horloge
    if (!B || B.etat === 'attente' || (B.quitte && B.cfg.joueurs.length < 2)) return; const saute = s > 1.2 || document.hidden;
    if (B.etat !== 'bataille') { B.to += s; while (B && B.etapes && B.etapes.length && B.to >= B.etapes[0][0]) { const e = B.etapes.shift(), av = B.etat, r = B.to - e[0]; e[1](); if (B && B.plan) B.plan.t = Math.min(r, .1); if (B && B.etat !== av) { s = B.etat === 'bataille' ? r : 0; if (B.etat !== 'bataille') B.to = r; break } } if (!B || B.etat !== 'bataille') return }
    B.acc += Math.min(s, 400) * B.vit * B.pousse; let g = saute ? 1e5 : 12; while (B.acc >= DT && g-- > 0 && !B.S.fini) { B.acc -= DT; unPas(saute) } if (g <= 0) B.acc = 0;
    for (let i = B.plus.length - 1; i >= 0; i--) { B.plus[i][0] -= s * B.vit; if (B.plus[i][0] <= 0) { const f = B.plus.splice(i, 1)[0][1]; if (!saute) f() } }
    if (B.carton && !B.carton.d0) B.carton.d0 = B.carton.d; if (B.carton && (B.carton.d -= s) <= 0) { B.carton = null; B.sale = 1 } if (B.ult && (B.ult.d -= s) <= 0) { B.ult = null; B.sale = 1 }
    if (B.S.fini) { if (saute) return termine(); if (!B.vueOk) return termine(); B.S.gagne ? sceneBoss() : perdu() }
  }
  const nu = { hauteur: () => 0, jouer() { return nu }, frame() { }, armee: null, X: null, groupe: null, detruire() { } };
  function dessine(T, dt) {
    const T3 = _('T3'), S = B.S, d = Math.min(dt, .08), a = B.etat === 'bataille' ? borne(B.acc / DT, 0, 1) : 1, rap = d * (B.etat === 'bataille' ? Math.min(2, B.vit) : 1); B.T += rap; B.fv = mix(B.fv, S.front, Math.min(1, d * 1.5));
    B.C.frame(T, rap); if (B.reg && B.etat === 'bataille' && (B.ts -= rap) <= 0) { B.ts = 1; suisLignes() }
    B.V.forEach((v, i) => {
      const u = v.u; if (!v.m) return; const etait = v.m.outer.visible; v.m.outer.visible = !!(u.on || (B.etat === 'ouverture' && u.vague === 1)); if (v.omb) v.omb.visible = v.m.outer.visible && !u.mort; if (!v.m.outer.visible) return; if (!etait) { v.sy = null }
      if (u.mort) return tombe(v, rap); let x, z, h, vx, vz, vh, c = u.ci >= 0 ? B.V[u.ci] : null;
      if (B.etat === 'ouverture') { const q = placeOuv(v, B.to), r = placeOuv(v, B.to + .05); x = q[0]; z = q[1]; h = q[2]; vx = (r[0] - q[0]) / .05; vz = (r[1] - q[1]) / .05; vh = (r[2] - q[2]) / .05; c = null }
      else if (B.etat === 'boss' && !u.camp) { const D = B.pboss, k = u.rang % 10, tx = D.x - 19 - (k % 3) * 5, tz = D.z + (k - 6) * 3.6, dx = tx - v.x, dz = tz - v.z, q = Math.hypot(dx, dz) || 1, s = Math.min(14, q * 1.6); vx = dx / q * s; vz = dz / q * s; x = v.x + vx * d; z = v.z + vz * d; vh = 0; h = mix(v.h, u.air ? u.h0 : 0, Math.min(1, d * 1.5)); c = { x: D.x, z: D.z, y: sol(D.x, D.z) + 3 } }
      else { v.ox *= Math.exp(-d * 3); v.oz *= Math.exp(-d * 3); x = mix(v.px, u.x, a) + v.ox; z = mix(v.pz, u.z, a) + v.oz; h = mix(v.phh, u.h, a); vx = u.vx; vz = u.vz; vh = u.vh; if (B.etat === 'boss' || B.etat === 'perdu') { vx = vz = vh = 0 } }
      montre(v, rap, B.T, x, z, h, vx, vz, vh, c);
    });
    if ((B.tc -= d) <= 0) { B.tc = B.nc++ < 16 ? .6 : 2; B.V.forEach(v => v.m && calme(v.m)); if (B.boss) calme(B.boss.m); if (B.neuf) { B.neuf = 0; try { T3.renderer.compile(T3.view, T3.camera) } catch (e) { } } }
    if (B.ntex < B.tex.length && T3.renderer.initTexture) { const x = B.tex[B.ntex++]; try { T3.renderer.initTexture(x) } catch (e) { } }   // les renforts sont prêts avant d'entrer en scène : pas d'à-coup
    chef(rap); traits(rap); souffles(rap); B.F.frame(); camera(d); if (!window.__gwMuet) _('draw')(T3.camera);
  }
  function tombe(v, dt) {
    const o = v.m.outer; v.tombe = (v.tombe || 0) + dt; if (v.y > v.sy + .15 && !v.pose) { v.vy = (v.vy || 0) - 17 * dt; v.y += v.vy * dt; v.x += Math.sin(v.yaw) * 4 * dt; v.z += Math.cos(v.yaw) * 4 * dt; v.sy = sol(v.x, v.z); o.rotation.z += dt * 2.6; o.rotation.x = Math.min(.9, o.rotation.x + dt); if (v.y <= v.sy + .15) { v.pose = 1; v.y = v.sy; B.C.jouer('impact', { x: v.x, z: v.z, force: 1 }) } }
    else { v.pose = 1; const k = Math.min(1, dt * 4), c = v.u.i % 2 ? 1.35 : -1.35; o.rotation.z = mix(o.rotation.z, c, k); o.rotation.x = mix(o.rotation.x, 0, k); v.y = v.sy + (v.m.size || 1) * .35 - Math.max(0, v.tombe - 6) * .5; if (v.tombe > 11) o.visible = false }
    o.position.set(v.x, v.y, v.z); v.m.fly = 0; if (v.tombe < 1.2) try { _('idleAnim')(v.m, B.T * .3 + v.ph, null) } catch (e) { }
  }
  /* le boss : aperçu au loin pendant l'ouverture, puis il franchit sa porte d'un bond */
  function chef(dt) {
    const b = B.boss; if (!b || !b.m) return; const o = b.m.outer; o.visible = !!b.on; if (!b.on) return; let x = b.x, z = b.z, y;
    if (b.de) { b.saut = Math.min(1, b.saut + dt / 1.5); const k = b.saut, q = k * k * (3 - 2 * k); x = mix(b.de[0], b.vers[0], q); z = mix(b.de[1], b.vers[1], q); y = mix(sol(b.de[0], b.de[1]), sol(b.vers[0], b.vers[1]), q) + 9 * 4 * k * (1 - k); o.rotation.x = k < 1 ? mix(-.3, .35, k) : mix(o.rotation.x, 0, dt * 6); b.m.fly = k < 1 ? 1 : 0; if (k >= 1 && !b.la) { b.la = 1 } } else y = sol(x, z) + b.h;
    o.position.set(x, y, z); o.rotation.y = -PI / 2 + (b.vol ? .75 : .35); try { _('idleAnim')(b.m, B.T * .7, null) } catch (e) { } if (b.gueule > 0) { b.gueule -= dt; if (b.m.jaw) b.m.jaw.rotation.x = .7 * Math.min(1, b.gueule * 5); if (b.m.head) b.m.head.rotation.x = -.25; if (B.C.X) B.C.X.secousse = Math.max(B.C.X.secousse, .35) }
  }
  function monte() {
    B.vueOk = false; B.V = []; B.C = nu; B.F = { put() { }, frame() { }, libere() { } }; if (!_('V') || !window.THREE) return; const T3 = _('T3'), id = B.cfg.raid.id;
    try {
      const en = T3.envName; _('viewClear')(en && essai('envKey')(en) === en ? en : 'nuit'); T3.camera.near = .3; const C = window.Champ && Champ.monte(id, T3.view, { phase: 1, tel: B.tel }); B.C = C || nu; if (C) B.F = particules(C, B.tel);
      const pt = C && C.points || {}, P = pt.porte || { x: 48, z: 0 }; B.porte = { x: P.x, z: P.z }; B.pboss = pt.boss || { x: 22, z: -4 }; const cr = Array.isArray(pt.crete) ? pt.crete[0] : pt.crete; B.crete = id === 'r_abysmalis' ? { x: 33, z: -17 } : cr || B.porte; B.hcrete = 0; B.xcam = (LIMX[id] || 42) - 1;
      B.gOmb = new THREE.CircleGeometry(1, 18); B.gOmb.rotateX(-PI / 2); B.mOmb = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      B.V = B.S.U.map(habille).map((v, i) => v || { u: B.S.U[i], m: null, x: 0, z: 0, y: 0, h: 0 }); const bc = _('byId')(B.cfg.raid.boss); if (bc) try { const m = _('buildModel')(bc.look, 1, id === 'r_abysmalis' ? 3.4 : 2.35); if (m.base) m.base.visible = false; if (m.blob) m.blob.visible = false; m.outer.rotation.order = 'YXZ'; m.outer.visible = false; T3.view.add(m.outer); B.boss = { c: bc, m, on: 0, h: 0, gueule: 0 } } catch (e) { console.warn('bataille : boss', e) }
      if (C) lignes(); B.vueOk = true;
    } catch (e) { console.error('bataille : décor', e); demonte(); B.V = []; B.C = nu; B.vueOk = false }
  }
  function demonte() {
    if (!B) return; try { B.V.forEach(v => { if (v.m) essai('rm', o => o.parent && o.parent.remove(o))(v.m.outer); if (v.omb && v.omb.parent) v.omb.parent.remove(v.omb) }); if (B.boss && B.boss.m) _('rm')(B.boss.m.outer); if (B.gOmb) { B.gOmb.dispose(); B.mOmb.dispose() } B.F.libere(); B.C.detruire(); B.V = []; B.boss = null; B.vueOk = false } catch (e) { console.warn('bataille : sortie', e) }
  }

  /* ================================================================ window.Guerre ================================================================ */
  let minuteur = 0;
  function horloge() { const n = performance.now(), s = (n - B.der) / 1000; B.der = n; return s > 0 ? s : 0 }
  function lancer(o) {
    if (!EV) init(window.MoteurAAA && MoteurAAA._ev); arreter(); if (!document.getElementById('gw-css')) { const s = document.createElement('style'); s.id = 'gw-css'; s.textContent = CSS; document.head.appendChild(s) }
    const js = o.joueurs && o.joueurs.length ? o.joueurs : [{ nom: '', moi: true, dragons: [] }], cfg = Object.assign({}, o, { joueurs: js }), cs = cfgSim(cfg);
    B = { cfg, cs, S: creeSim(cs), ordres: [], io: 0, acc: 0, vit: 1, pousse: 1, der: performance.now(), dv: performance.now(), T: 0, etat: '', to: 0, V: [], traits: [], souffles: [], plus: [], att: {}, fv: 0, cam: { p: new THREE.Vector3(), l: new THREE.Vector3(), f: 48, coupe: 1, ok: 0 }, plan: { k: 'large', d: {}, t: 0, rang: 9 }, large: 0, ts: 1, vus: {}, tex: [], ntex: 0, neuf: 0, tult: -9, tsui: 0, tc: 0, nc: 0, jt: 9, sale: 1, tel: essai('QL', 1) < 2 || !!essai('COARSE', false), moi: Math.max(0, js.findIndex(j => j.moi)) };
    if (!cs.allies.length) { const f = cfg.fin, dx = B.S.dx(); B = null; setTimeout(() => f && f(dx), 0); return false } B.court = dejaVue(cfg.raid.id); B.porte = { x: 48, z: 0 }; B.pboss = { x: 22, z: -4 }; B.crete = B.porte; B.hcrete = 0; B.xcam = 41;
    monte(); if (B.vueOk) ouverture(); else { B.etat = 'bataille'; B.plan = { k: 'large', d: {}, t: 0, rang: 2 } } musique(); B.der = performance.now(); clearInterval(minuteur); minuteur = setInterval(relais, 250); return true;
  }
  function relais() { if (!B) return clearInterval(minuteur); if (!window.__gwFilm && performance.now() - B.dv > 700) { avance(horloge()); if (B) peint(.25) } }   // 3D coupée ou page cachée : la bataille continue sans image
  function frame(t, dt) { if (!B) return; B.dv = performance.now(); const s = horloge(); avance(window.__guerreCap ? Math.min(s, window.__guerreCap) : s); if (!B) return; if (B.vueOk) dessine(t, Math.min(.1, s)); peint(Math.min(.1, s)) }
  function arreter() { if (!B) return; clearInterval(minuteur); demonte(); const b = B; B = null; if (b.voie) try { b.voie.gain.setTargetAtTime(0, b.voie.context.currentTime, .12); setTimeout(() => { try { b.voie.disconnect() } catch (e) { } }, 1200) } catch (e) { } const T3 = essai('T3'); if (T3) { T3.camera.near = .1; T3.camera.updateProjectionMatrix() } if (b.cfg.apres) try { b.cfg.apres() } catch (e) { } musique() }
  function pose(p, c, j) { const k = B.ordres.some(q => q[0] === p && q[1] === c && q[2] === j); if (k) return false; B.ordres.push([p, c, j]); range(B.ordres); if (p <= B.S.p) rejoue(); else { B.io = 0; while (B.io < B.ordres.length && B.ordres[B.io][0] <= B.S.p) B.io++ } return true }
  function donne(c) { if (B.etat !== 'bataille' || B.S.fini || !REG.ordre[c]) return; const p = B.S.p + REG.delai; if (B.S.dispo[c] > p || (B.att[c] || 0) > B.S.p) return; B.att[c] = p + 1; pose(p, c, B.moi); try { _('sfx')('ui') } catch (e) { } if (abonne) try { abonne({ pas: p, code: c, place: B.moi, liste: miens() }) } catch (e) { console.warn('ordre', e) } }
  const miens = () => B ? B.ordres.filter(q => q[2] === B.moi).map(q => q[0] + q[1]).join('.') : '';
  function phaseBoss() { if (!B || B.rendu) return; if (B.etat === 'boss' || B.etat === 'perdu') return termine(); while (!B.S.fini) unPas(true); termine() }
  function x(a, b) {
    if (!B) return; if (a === 'gw') a = b; if (REG.ordre[a]) return donne(a);
    if (a === 'cam') { B.large = B.large ? 0 : 1; if (!B.large) plan('large', { dur: 5 }, 2) } else if (a === 'vit') B.vit = B.vit === 1 ? 2 : B.vit === 2 ? 3 : 1; else if (a === 'saut') { if (peutPasser()) return phaseBoss() } else if (a === 'quit') B.quitte = 1; else if (a === 'reste') B.quitte = 0;
    else if (a === 'part') { const f = B.cfg.quitter; arreter(); return f && f() } else if (a === 'passe') { if (!peutPasser()) return; if (B.etat === 'ouverture') { bataille(); plan('large', { dur: 5 }, 2); B.cam.coupe = 1 } else if ((B.etat === 'boss' || B.etat === 'perdu') && peutPasser()) return termine() } B.sale = 1;
  }
  addEventListener('keydown', e => { if (!B || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test((e.target && e.target.tagName) || '')) return; const k = { 1: 'C', 2: 'V', 3: 'T', '&': 'C', 'é': 'V', '"': 'T' }[e.key]; if (k) donne(k) });
  function init(ev) { if (ev) EV = ev }
  window.Guerre = {
    init, lancer, actif: () => !!B, frame, vue, x, arreter, musique: () => !B ? '' : B.etat === 'bataille' ? 'battle' : B.etat === 'boss' || B.etat === 'attente' ? 'boss' : '',
    vitesse(v) { if (B && (v === 1 || v === 2 || v === 3) && v !== B.vit) { B.vit = v; B.sale = 1 } return B ? B.vit : 1 },
    /* ordres à plusieurs : voir CONTRAT_ORDRES.md */
    surOrdre(cb) { abonne = cb }, ordre(p, c, j) { if (!B || B.rendu || B.S.fini || !REG.ordre[c] || !(p > 0 && p < 3000) || !(j >= 0 && j < B.cfg.joueurs.length)) return false; if (B.ordres.reduce((a, q) => a + (q[2] === j ? 1 : 0), 0) >= 40) return false; return pose(p | 0, c, j | 0) },
    ordres: miens, recoit(j, liste) { let n = 0; String(liste || '').split('.').slice(0, 40).forEach(s => { const m = /^(\d{1,4})([CVT])$/.exec(s); if (m && window.Guerre.ordre(+m[1], m[2], j)) n++ }); return n },
    pas: () => B && B.etat === 'bataille' ? B.S.p : B && B.S.fini ? B.S.fini : 0, caler(p) { if (!B || B.etat !== 'bataille' || !(p > 0)) return; const d = p - B.S.p; B.pousse = d > 200 ? 4 : d > 16 ? 1.5 : d > 6 ? 1.12 : d < -60 ? .25 : d < -16 ? .75 : d < -6 ? .92 : 1 },
    /* à plusieurs, tout tient dans une courte chaîne publiée en présence et relue sans risque de doublon : « pas:vitesse:ordres » pour celui qui mène, « ::ordres » pour les autres */
    partage: () => !B ? '' : (B.cfg.chefIci ? window.Guerre.pas() + ':' + B.vit : ':') + ':' + miens(),
    suit(j, txt, mene) {
      if (!B || B.rendu) return; const a = String(txt || '').split(':'), p = +a[0] | 0; window.Guerre.recoit(j, a[2]); if (!mene || !B) return; if (a[1]) window.Guerre.vitesse(+a[1]);
      if (B.etat === 'ouverture' && p > 20) { bataille(); B.cam.coupe = 1 } if (!p && a[0] !== '' && B.etat === 'bataille') B.pousse = 0; else { const n = performance.now(); if (B.mp !== p) { B.mp = p; B.mt = n } window.Guerre.caler(n - B.mt > 3000 ? B.S.p : p) }   // position trop vieille (coupure) : allure normale
    },
    mene(v) { v = !!v; if (B && !!B.cfg.chefIci !== v) { B.cfg.chefIci = v; B.sale = 1; if (v) B.pousse = 1 } },
    resultat: () => B && B.resultat || '', _b: () => B, _sim: creeSim, _deroule: deroule, _reg: REG
  };
})();
