/* Arène des Dragons : étage 30 du Donjon, mise en scène des deux phases (v336).
   Le combat est dans donjon_dix.js ; ici, rien ne change aux règles : la place et la grandeur des dix Seigneurs, leurs cinq barres en haut
   de l'écran, le passage de la phase 1 à la phase 2, et la préparation des modèles pour que ce passage ne fige pas l'image.
   Aucune matière ni lumière ajoutée : les couleurs de la salle existante sont changées, puis tout repart à neuf au combat suivant. */
(function () {
  'use strict';
  const B = window.DonjonBosses, X = window.DonjonDix; if (!B || !X) return;
  let EV = null;
  const _ = c => EV(c);

  /* ==================== RÉGLAGES (affichage seulement) ==================== */
  /* un Seigneur par ligne : x (0 = milieu de la salle), z (plus grand = plus près de nous ; positif = premier rang, nom sous les pieds), grandeur du modèle */
  const PLACES = {
    dj_valkor: [2.9, 3.4, 1.08], dj_mycora: [6.9, 2.7, 1.02], dj_malefor: [11, 3.4, 1.14], dj_glaciaris: [4.9, -5, 1.3], dj_thalassor: [10.6, -5.2, 1.42],
    dj_nyxaroth: [2.9, 3.4, 1], dj_chronovex: [6.7, 3.2, 1.1], dj_vulkrag: [10.8, 3.2, 1.2], dj_sylvanok: [11.4, -4.2, 1.34], dj_abysmalis: [6, -4.9, 1.54]
  };
  /* passage de phase, en millisecondes à la vitesse ×1 : tomber = la salle s'éteint, entrer = les cinq autres arrivent. Une vitesse plus grande ne l'accélère pas au-delà de « vite » */
  const PASSAGE = { tomber: 1450, entrer: 2350, vite: 1.6 };
  /* arrivée de chacun : heure de départ, durée, façon (ombre et terre = sort du sol, ciel = descend, chute = tombe, vol = vient de la grande porte) */
  const ENTREE = { dj_nyxaroth: [60, 520, 'ombre'], dj_chronovex: [300, 620, 'ciel'], dj_vulkrag: [620, 420, 'chute'], dj_sylvanok: [760, 640, 'terre'], dj_abysmalis: [900, 860, 'vol'] };
  /* couleurs de la salle en phase 2 : le royaume d'Abysmalis, nuit froide et violette (la phase 1 garde les couleurs de l'étage) */
  const NUIT = { ciel: '#9fb0ee', sol: '#1d1a38', ki: 1.0, jour: '#d5dcff', kd: 1.42, dos: '#a58bff', kr: 1.7, brume: '#0a0a1c', runes: '#a58bff', mur: '#55659c', halo: '#7a6cf0', feu: '#8a5cff', braise: '#7f5cff' };
  /* modèles trop sombres dans cette nuit : leur image est éclaircie d'autant (1 = inchangée) */
  const CLAIR = { dj_nyxaroth: 1.8, dj_abysmalis: 1.35, dj_sylvanok: 1.5, dj_chronovex: 1.3 };
  const COURT = { dj_valkor: 'Relève', dj_mycora: 'Spores', dj_malefor: 'Duel', dj_glaciaris: 'Carapace', dj_thalassor: 'Morsures', dj_nyxaroth: 'Marque', dj_chronovex: 'Rembobinage', dj_vulkrag: 'Sol brûlant', dj_sylvanok: 'Racines', dj_abysmalis: 'Lames' };
  for (const i in PLACES) if (X.REGLAGE.seigneurs[i]) X.REGLAGE.seigneurs[i].taille = PLACES[i][2];

  /* ---------- outils ---------- */
  const bor = (v, a, b) => v < a ? a : v > b ? b : v, dx = (a, b, v) => { v = bor((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, mel = (a, b, k) => a + (b - a) * k;
  const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
  const page = () => { try { return _('G'); } catch (e) { return null; } };
  const son = n => { try { if (window.DonjonAudio) DonjonAudio.sfx(n); } catch (e) { } };
  const panne = (e, ou) => console.warn('DixScene, ' + ou, e);

  /* ---------- places, points de vie courts ---------- */
  const P0 = {}; for (const i in PLACES) { P0[i] = [PLACES[i][0], PLACES[i][1]]; P0[i].av = PLACES[i][1] > 0; }
  function place(u) { if (!u || u.team !== 1 || !P0[u.tpl.id] || !X.est(page())) return null; return P0[u.tpl.id]; }
  function pv(u) { if (!u.dx) return ''; const v = Math.ceil(u.hp); return v >= 1e6 ? (v / 1e6).toFixed(1).replace('.', ',') + ' M' : v >= 1e4 ? Math.round(v / 1000) + ' k' : ''; }

  /* le bas d'une étiquette du second rang ne monte jamais sous les cinq barres (placeLabels0, à chaque image) : haut sur ordinateur, bas au téléphone (0 = réglage du jeu) */
  let ICI = false;                                                        // vrai tant que l'écran montre ce combat (mis à jour à chaque affichage)
  function haut() { return ICI ? 182 : -1e9; }
  function bas(u) { return ICI ? (u.team ? 106 : 131) : 0; }
  function eclaircit(u) { const k = CLAIR[u.tpl.id]; if (k && u.m && u.m.mats && !u.m._dxC) { u.m._dxC = 1; u.m.mats.forEach(x => { if (x.color) x.color.multiplyScalar(k); }); } }

  /* ---------- les cinq barres du haut ---------- */
  function prepare(u, G) {                                               // ce que ce Seigneur prépare : t = phrase, c = version courte (téléphone), k = aspect
    const x = u.dx, c = x.c, id = u.tpl.id, n = COURT[id], nom = i => { const h = G.units.find(z => z.uid === i && !z.dead); return h ? h.tpl.name : ''; };
    if (id === 'dj_valkor') return x.releve ? { t: 'Relève déjà utilisée', c: 'Relève utilisée', k: 'fini' } : G.units.some(z => z.team === 1 && z.dead) ? { t: 'Relève un mort à son tour', c: 'Relève : à son tour', k: 'pret' } : { t: 'Relève en réserve', c: 'Relève en réserve', k: '' };
    if (x.marque && nom(x.marque)) return { t: 'Exécute ' + nom(x.marque), c: 'Exécute ' + nom(x.marque), k: 'danger' };
    if (x.duel && nom(x.duel)) return { t: 'Duel avec ' + nom(x.duel), c: 'Duel : ' + nom(x.duel), k: 'actif' };
    if (x.carapace) return { t: 'Carapace levée', c: 'Carapace levée', k: 'actif' };
    if (x.sol) return { t: 'Sol brûlant autour de lui', c: 'Sol brûlant actif', k: 'actif' };
    const cad = Math.max(1, x.colere && c.colere ? c.colere.cadence : c.cadence); let d = 1;
    for (; d < 12; d++) { const m = x.n + d; if (m >= c.premiere && !((m - c.premiere) % cad)) break; }
    return d === 1 ? { t: n + ' à son tour', c: (id === 'dj_chronovex' ? 'Rembobine' : n) + ' à son tour', k: 'pret' } : { t: `${n} dans ${d} tours`, c: `${id === 'dj_chronovex' ? 'Rembobine' : n} : ${d} tours`, k: '' };
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function barres(G) {
    const L = G.units.filter(u => u.team === 1 && u.dx).sort((a, b) => (P0[a.tpl.id] || [0])[0] - (P0[b.tpl.id] || [0])[0]); if (!L.length) return '';
    const vis = G.tg && G.tg[0], n = G.dix.phase;
    return `<div class="dxs-bar p${n}" role="group" aria-label="Phase ${n} sur 2"><div class="dxs-ph"><b>Phase ${n}</b><span>sur 2</span></div>${L.map(u => {
      const q = u.dead ? 0 : bor(u.hp / u.max * 100, 0, 100), s = u.dead ? 0 : bor((u.sh || 0) / u.max * 100, 0, 100), p = u.dead ? { t: 'Tombé', c: 'Tombé', k: 'fini' } : prepare(u, G);
      return `<button type="button" class="dxs-b${u.dead ? ' mort' : ''}${u === G.active ? ' joue' : ''}${!u.dead && u.uid === vis ? ' vise' : ''} ${p.k}" data-uid="${u.uid}" tabindex="-1" style="--dc:${X.col(u.tpl.id)}" aria-label="${esc(X.SIG[u.tpl.id].nom + ' · ' + X.SIG[u.tpl.id].n + ' : ' + X.SIG[u.tpl.id].d(u.dx.c))}"><span class="dxs-n"><b>${esc(u.tpl.name)}</b><em>${u.dead ? 'K.O.' : Math.max(1, Math.round(q)) + ' %'}</em></span><span class="dxs-v"><i style="width:${q}%"></i>${s ? `<s style="width:${s}%"></s>` : ''}</span><span class="dxs-g"><i style="width:${u.dead ? 0 : bor(u.tm || 0, 0, 100)}%"></i></span><small><u>${esc(p.t)}</u><u>${esc(p.c)}</u></small></button>`;
    }).join('')}</div>`;
  }
  const deco0 = B.decoreCombat;
  B.decoreCombat = (h, G) => {
    const r = deco0(h, G); ICI = X.est(G) && !!G.dix; if (!ICI || G.over) return r;
    try { if (G.dix.phase === 2 && !P) nuit(G); return `${h}<div class="dxs-haut">${barres(G)}${r.slice(h.length)}</div>`; } catch (e) { panne(e, 'barres'); return r; }
  };

  /* ---------- fiche de l'étage 30 : les deux équipes de Seigneurs, en portraits ---------- */
  const carte0 = B.cardHtml;
  B.cardHtml = f => {
    const h = carte0(f); if (f !== 30 || !/class="djr-tags"/.test(h)) return h;
    try {
      const l = p => `<div class="dxs-fr p${p}"><em>Phase ${p}</em>${X.ids(p).slice().sort((a, b) => P0[a][0] - P0[b][0]).map(i => `<span style="--dc:${X.col(i)}" title="${esc(X.SIG[i].nom + ' : ' + X.SIG[i].n)}">${_('pic')(_('byId')(i))}<small>${esc(X.SIG[i].nom)}</small></span>`).join('')}</div>`;
      return h.replace(/(<div class="djr-tags"[^>]*>)/, `$1<div class="dxs-fiche">${l(1)}${l(2)}</div>`);
    } catch (e) { panne(e, 'fiche'); return h; }
  };

  /* ---------- lumière de la salle : 0 = couleurs de l'étage, 1 = nuit de la phase 2 ; noir = part éteinte ---------- */
  let C = null;                                                          // les couleurs d'origine et celles d'arrivée, relevées sur la salle en place
  function releveSalle() {
    const T3 = _('T3'), sc = T3.scene, S = T3.env.userData.salle, K = c => new THREE.Color(c), L = [];
    const suit = (c, vers, sombre) => { if (c) L.push({ c, a: c.clone(), b: K(vers), s: sombre }); }, brume = c => { suit(c, NUIT.brume, .6); L[L.length - 1].b.convertLinearToSRGB(); };   // la brume et le fond sont réglés en couleur d'écran (salle, donjon.js)
    suit(T3.hemi.color, NUIT.ciel, 0); suit(T3.hemi.groundColor, NUIT.sol, 0); suit(T3.dl.color, NUIT.jour, 0); suit(T3.rim.color, NUIT.dos, .55);
    if (sc.fog) brume(sc.fog.color); if (sc.background && sc.background.isColor && (!sc.fog || sc.background !== sc.fog.color)) brume(sc.background);
    if (S) {
      suit(S.rm.color, NUIT.runes, .7); suit(S.rm2.color, NUIT.runes, .7); suit(S.mur.color, NUIT.mur, .35); suit(S.halo.color, NUIT.halo, .8); suit(S.D.sm.color, NUIT.runes, 0);
      S.feux.forEach(F => [F.g, F.f, F.em].forEach(m => { if (m) suit(m.material.color, NUIT.feu, .8); })); S.feux.forEach(F => { if (F.f2) suit(F.f2.material.color, '#b9a4ff', .8); suit(F.c.material.color, '#eee8ff', .8); });
      S.lampes.forEach(l => suit(l.color, NUIT.braise, .8));
    }
    return C = { T3, S, L, env: T3.env.userData.salle, h: T3.lb.h, d: T3.lb.d, r: T3.rim.intensity };
  }
  const tmp = typeof THREE !== 'undefined' ? new THREE.Color() : null;
  function eclaire(k, noir) {
    if (!C) return; const n = noir || 0;
    for (const o of C.L) { tmp.copy(o.a).lerp(o.b, k); if (o.s) tmp.multiplyScalar(1 - o.s * n); o.c.copy(tmp); }
    const h = mel(C.h, NUIT.ki, k), d = mel(C.d, NUIT.kd, k); C.T3.hemi.intensity = h * (1 - .72 * n); C.T3.dl.intensity = d * (1 - .85 * n); C.T3.rim.intensity = mel(C.r, NUIT.kr, k) * (1 - .5 * n);
    if (!n) C.T3.lb = { h, d };
  }
  function porte(o) { if (!C || !C.S) return; C.S.D.L.rotation.y = -1.35 * o; C.S.D.R.rotation.y = 1.35 * o; }
  /* salle refaite pendant la phase 2 (changement de qualité, par exemple) : on repose la nuit */
  function nuit(G) { try { const T3 = _('T3'); if (!_('V') || !/^donjon#/.test(T3.envName || '') || (C && C.env === T3.env.userData.salle)) return; releveSalle(); eclaire(1, 0); porte(1); } catch (e) { panne(e, 'nuit'); } }

  /* ---------- le passage de la phase 1 à la phase 2 ---------- */
  let P = null;
  const corps = v => document.body.classList.toggle('dxs-passe', !!v);
  function boite(html) { let d = document.getElementById('dxs'); if (!d) { d = document.createElement('div'); d.id = 'dxs'; document.body.appendChild(d); } d.innerHTML = html; return d; }
  /* remplace later() d'index.html pendant ce changement de vague seulement ; faux = le jeu garde son minuteur */
  function attends(G, etape, fn) {
    if (!X.est(G)) return false;
    try { if (!_('V')) return false; } catch (e) { return false; }
    if (etape === 0) { try { debut(G); } catch (e) { panne(e, 'début'); P = P || { G, k: 1, e: 0 }; } }
    if (!P || P.G !== G) return false;
    const p = P; p.fn = fn; p.tm = setTimeout(() => suite(p), p.saute ? 50 : (etape ? PASSAGE.entrer : PASSAGE.tomber) / p.k); return true;
  }
  function suite(p) {
    if (P !== p || !p.fn) return; const fn = p.fn; p.fn = null;
    if (page() !== p.G || p.G.over) return fini(p);
    if (p.e++) fini(p);
    fn();
  }
  function debut(G) {
    let v = 1; try { v = _('speed') || 1; } catch (e) { }
    P = { G, k: bor(v, 1, PASSAGE.vite), e: 0, t0: performance.now(), t1: 0, ames: [], pas: 0, cam: !RM && !window.__cap };
    G.units.forEach(u => { if (u.team === 1 && u.m && u.m.home) P.ames.push({ u, h: u.m.home.clone(), c: X.col(u.tpl.id), t: 260 + 110 * P.ames.length }); });
    corps(1); boite('<button type="button" class="dxs-saute">Passer ›</button>'); releveSalle(); son('portal');
    C.T3.envAnim.push(P.im = () => { try { if (P) image(P); } catch (e) { panne(e, 'image'); } });
  }
  /* la vague est posée (nextWave) : vrai = c'est nous qui faisons entrer les cinq Seigneurs */
  function entree(G, nu) {
    if (!P || P.G !== G) return false;
    try {
      P.nu = nu.filter(u => u.m && u.m.home); P.t1 = performance.now(); P.ab = P.nu.find(u => u.tpl.id === 'dj_abysmalis'); P.nu.forEach(u => { eclaircit(u); pose(u, 0); });
      if (P.saute) annonce(); return true;
    } catch (e) { panne(e, 'entrée'); return false; }
  }
  function annonce() {
    if (P && P.dit) return; if (P) P.dit = 1;
    const d = boite((P && !P.saute ? '<button type="button" class="dxs-saute">Passer ›</button>' : '') + `<div class="dxs-ann${!P || P.saute ? ' vite' : ''}"><small>Phase 2 sur 2</small><b>Les cinq autres Seigneurs</b><span>Cette fois, Abysmalis est vraiment là</span></div>`), a = d.lastChild;
    setTimeout(() => { if (a.parentNode) a.remove(); }, !P || P.saute ? 1500 : 2000);
  }
  const VA = typeof THREE !== 'undefined' ? new THREE.Vector3() : null, VB = VA && new THREE.Vector3();
  const fx = (n, ...a) => { try { _(n)(...a); } catch (e) { panne(e, n); } };
  /* où est un Seigneur à la part q (0 à 1) de son arrivée ; une seule formule, on peut sauter à la fin quand on veut */
  function pose(u, q) {
    const m = u.m, h = m.home, o = m.outer, f = (ENTREE[u.tpl.id] || [0, 0, 'chute'])[2], r = 1 - q, H = 4.6 * Math.max(1, m.size || 1); let y = 0, x = h.x, z = h.z, ry = m.ry, tx = 0;
    if (f === 'terre' || f === 'ombre') y = -H * r * r * (f === 'terre' ? 1 : r);
    else if (f === 'ciel') y = 8 * r * r * r;
    else if (f === 'chute') y = 12 * (1 - q * q);
    else { const s = q * q * (3 - 2 * q); x = mel(0, h.x, s); z = mel(-23, h.z, 1 - Math.pow(r, 1.7)); y = 2.2 * r + 4.2 * Math.sin(Math.PI * Math.min(1, q * 1.04)) * (1 - .35 * q); ry = mel(Math.atan2(h.x, h.z + 23), m.ry, dx(.55, 1, q)); tx = .24 * Math.sin(Math.PI * q); }
    if (q <= 0) y = f === 'vol' ? 2.2 : -60;
    o.position.set(x, h.y + y, z); o.rotation.y = ry; m.fly = q > 0 && q < .94 && (f === 'vol' || f === 'ciel') ? 1 : 0; m.body.rotation.x = tx;
    if (f === 'vol') o.visible = q > 0;
  }
  function touche(u) {
    const h = u.m.home, c = X.col(u.tpl.id), f = ENTREE[u.tpl.id][2];
    fx('landingDust', u); fx('ringFx', h, f === 'ombre' ? '#a58bff' : c, f === 'vol' ? 9 : 4, f === 'vol' ? 700 : 480); fx('burstAt', VA.copy(h).setY(.3), c, f === 'vol' ? 14 : 9);
    if (f === 'vol') { fx('shake', 460); fx('flash', '#8f6bff'); fx('roar', u); try { _('sfx')('ult', 'ombre'); } catch (e) { } }
    else { fx('shake', f === 'chute' ? 260 : f === 'terre' ? 180 : 90); try { _('sfx')(f === 'ombre' || f === 'ciel' ? 'debuff' : 'hit'); } catch (e) { } }
  }
  /* une image du passage */
  function image(p) {
    const n = performance.now(), T3 = C.T3, foc = T3.foc; if (page() !== p.G) return;
    if (!p.t1) {                                                           // les cinq premiers s'effacent : la salle s'éteint, leurs âmes filent vers la porte
      const t = (n - p.t0) * p.k, q = dx(120, 1050, t); eclaire(0, q); porte(dx(1000, 1900, t) * .6);
      if (n - p.pas > 40) {
        p.pas = n; for (const a of p.ames) {
          const s = (t - a.t) / 1050; if (s <= 0 || s >= 1) continue; const e = s * s * (3 - 2 * s);
          VA.set(mel(a.h.x, 0, e * e), mel(.6, 3.4, Math.min(1, s * 2.2)) + .5 * Math.sin(s * 9 + a.t), mel(a.h.z, -23, e * e)); fx('pfx', VA, { n: 3, col: a.c, col2: '#ffffff', mix: .15, sp: .5, up: .5, g: -.6, drag: 1.2, tb: 2, life: 640, size: .8, spread: .6 });
        }
      }
      const s = dx(880, PASSAGE.tomber - 40, t); if (s) for (const a of p.ames) if (a.u.dead && a.u.m) a.u.m.outer.position.y = a.h.y - 3.4 * s * (a.u.m.size || 1);   // le dernier tombé s'enfonce dans l'ombre
      if (p.cam && t > 700) { const a = .34 * dx(700, PASSAGE.tomber, t); foc.p.set(1.5, 3.6, -14); foc.off.set(-1.2, 2.4, 20); foc.a = a; }
      return;
    }
    const t = (n - p.t1) * p.k, k = dx(700, 1900, t); eclaire(k, 1 - .45 * dx(0, 700, t) - .55 * dx(900, 1700, t)); if (t > 150) annonce(); porte(.6 + .4 * dx(0, 700, t));
    if (T3.fl && t < 1500) { T3.fl.color.set('#8f6bff'); T3.fl.position.set(0, 4.5, -19); T3.fl.intensity = 3.2 * dx(0, 500, t) * (1 - dx(1100, 1500, t)); }
    for (const u of p.nu) {
      const e = ENTREE[u.tpl.id] || [0, 500, 'chute'], q = bor((t - e[0]) / e[1], 0, 1); if (u._dxA) continue; if (q <= 0) continue;
      pose(u, q); if (q < 1 && (e[2] === 'terre' || e[2] === 'ombre') && n - (u._dxP || 0) > 90) { u._dxP = n; fx('smoke', VB.copy(u.m.home).setY(.3), 2, e[2] === 'ombre' ? '#2a1c4a' : '#4a4034', 1.5, .5); }
      if (q >= 1) { u._dxA = 1; touche(u); }
    }
    if (p.cam) {                                                          // la porte, puis Abysmalis, puis retour à la vue du combat
      const g = dx(850, 1500, t), l = 1 - dx(1950, PASSAGE.entrer, t), h = p.ab ? p.ab.m.home : VA.set(6, 0, -5);
      foc.p.set(mel(1.5, h.x - .6, g), mel(3.6, 3.1, g), mel(-14, h.z, g)); foc.off.set(mel(-1.2, -2.4, g), mel(2.4, 2.6, g), mel(20, 15, g)); foc.a = mel(.34, .5, g) * l;
    }
  }
  function fini(p) {                                                     // fin normale, passage sauté ou combat quitté : tout est remis d'aplomb
    if (P !== p) return; clearTimeout(p.tm); P = null; corps(0); const d = document.getElementById('dxs'), b = d && d.querySelector('.dxs-saute'), a = d && !p.saute && d.querySelector('.dxs-ann'); if (b) b.remove(); if (a) { setTimeout(() => a.classList.add('part'), 420); setTimeout(() => a.remove(), 680); }   // le joueur reprend la main : l'annonce s'efface
    if (page() !== p.G) { if (d) d.innerHTML = ''; if (p.cam && C) { C.T3.foc.a = 0; C.T3.foc.off.set(0, 3.4, 7.5); } return; }
    try {
      const T3 = C.T3, i = T3.envAnim.indexOf(p.im); if (i >= 0) T3.envAnim.splice(i, 1);
      (p.nu || []).forEach(u => { u._dxA = 0; pose(u, 1); u.m.outer.position.copy(u.m.home); u.m.outer.visible = true; u.m.fly = 0; u.m.body.rotation.x = 0; });
      eclaire(1, 0); porte(1); if (p.cam) { T3.foc.a = 0; T3.foc.off.set(0, 3.4, 7.5); }
    } catch (e) { panne(e, 'fin'); }
    setTimeout(() => { try { if (page() === p.G && !p.G.over && window.Boss3D && Boss3D.menage) Boss3D.menage(); } catch (e) { panne(e, 'ménage'); } }, 3000 / p.k);   // les modèles de la phase 1 quittent la carte graphique (au-delà de ce que le jeu garde toujours)
  }
  function passe() { const p = P; if (!p || p.saute || performance.now() - p.t0 < 450) return false; p.saute = 1; clearTimeout(p.tm); if (p.e) annonce(); suite(p); return true; }
  document.addEventListener('pointerdown', e => { if (!P || !document.body.classList.contains('battle')) return; const t = e.target; if (t && t.closest && t.closest('.top .tools,#cv-regle,.modal,dialog') && !t.closest('.dxs-saute')) return; if (passe()) { e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('keydown', e => { if (P && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') && passe()) { e.preventDefault(); e.stopPropagation(); } }, true);

  /* ---------- pendant la phase 1, on prépare les modèles de la phase 2 : images envoyées une par une à la carte graphique, puis chacun dessiné une fois sous le sol ---------- */
  X.scene.phase = (G, n) => { if (n === 1) prepareSuite(G); };
  function prepareSuite(G) {
    try { if (!_('V')) return; } catch (e) { return; }
    const L = X.ids(2).slice(); let m = null, tx = [], pas = 0, attente = 0;
    const range = () => { if (m) { try { _('rm')(m.outer); } catch (e) { } m = null; } };
    const h = setInterval(() => {
      try {
        if (page() !== G || G.over || G.wave > 0 || !L.length) { clearInterval(h); return range(); }
        if (document.hidden || (G.busy && ++attente < 12)) return; attente = 0;
        if (!m) {
          if (_('B3OK')[L[0]] !== 1) return; const t = _('byId')(L[0]), r = _('T3').renderer, vus = new Set();
          m = _('buildChar')({ uid: 'dxs-' + t.id, tpl: t, team: 1, slot: 0, boss: true, sc: PLACES[t.id][2], eff: [], hp: 1, max: 1, tm: 0, en: 0, sh: 0 });
          delete m.outer.userData.uid; m.outer.visible = false; m.outer.position.set(0, -60, 0);
          m.outer.traverse(o => { o.frustumCulled = false; (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach(x => { for (const k in x) if (x[k] && x[k].isTexture && x[k].image) vus.add(x[k]); }); });
          tx = [...vus].filter(x => !r.properties.get(x).__webglTexture); pas = 0;
        } else if (tx.length) _('T3').renderer.initTexture(tx.shift());
        else if (pas++ === 0) m.outer.visible = true;
        else if (pas > 3) { range(); L.shift(); }
      } catch (e) { clearInterval(h); range(); panne(e, 'préparation'); }
    }, 170);
  }

  /* ---------- Valkor relève un Seigneur : il remonte du sol au lieu d'apparaître d'un coup ---------- */
  X.scene.releve = (G, v, x) => {
    if (!_('V') || !x.m || !x.m.home) return; const m = x.m, h = m.home, y = 4.4 * Math.max(1, m.size || 1); fx('pillar', h, X.col('dj_valkor'), 9, 1.5, 900, .4); fx('ringFx', h, X.col('dj_valkor'), 5, 700);
    m.outer.position.y = h.y - y; _('tw')(700, p => { if (!x.dead) m.outer.position.y = h.y - y * (1 - p) * (1 - p); }, _('lin')).then(() => { fx('landingDust', x); });
  };

  /* ---------- style ---------- */
  const st = document.createElement('style'); st.id = 'dxs-css'; st.textContent = `
.dxs-haut{position:fixed;z-index:11;top:calc(66px + var(--st,0px));left:calc(24px + clamp(230px,calc(var(--vw,1vw)*21),400px));right:calc(74px + var(--sr,0px));max-width:1090px;margin:0 auto;pointer-events:none}
.dxs-bar{display:flex;gap:6px;align-items:stretch;font-family:Inter,system-ui,sans-serif}
html:not(.short):not(.rot) .dxs-haut .djr-hud{position:relative;bottom:auto;left:0;transform:none;width:max-content;max-width:min(520px,100%);margin-top:6px;box-sizing:border-box}
.dxs-ph{flex:none;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:4px 10px;border-radius:11px;background:rgba(12,7,26,.88);border:1.5px solid rgba(255,58,106,.7);color:#fff;line-height:1.1;white-space:nowrap}
.dxs-ph b{font-size:14px;font-weight:900}.dxs-ph span{font-size:11px;font-weight:700;color:#ffc2cf}.dxs-bar.p2 .dxs-ph{border-color:rgba(150,115,255,.85)}.dxs-bar.p2 .dxs-ph span{color:#d3c5ff}
.dxs-b{flex:1 1 0;min-width:0;display:block;margin:0;padding:5px 8px 5px;border-radius:11px;background:rgba(12,7,26,.88);border:1.5px solid color-mix(in srgb,var(--dc) 55%,transparent);color:#fff;font:inherit;text-align:left;cursor:pointer;pointer-events:auto;box-shadow:0 5px 16px rgba(0,0,0,.45)}
.dxs-n{display:flex;align-items:baseline;gap:5px;font-size:12.5px;font-weight:800;line-height:1.15}.dxs-n b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:800}.dxs-n em{font-style:normal;font-size:11.5px;color:#ffe9b8;font-variant-numeric:tabular-nums}
.dxs-v{position:relative;display:block;height:8px;margin:4px 0 3px;border-radius:99px;background:rgba(255,255,255,.15);overflow:hidden}.dxs-v i{position:absolute;left:0;top:0;bottom:0;border-radius:99px;background:linear-gradient(90deg,color-mix(in srgb,var(--dc) 72%,#000),var(--dc))}.dxs-v s{position:absolute;left:0;top:0;height:3px;border-radius:99px;background:#bfe6ff}
.dxs-g{display:block;height:3px;margin:0 0 3px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden}.dxs-g i{display:block;height:100%;border-radius:99px;background:#ffb84d}
.dxs-b small{display:block;font-size:11px;font-weight:700;line-height:1.2;color:#cfc6e6;overflow:hidden;white-space:nowrap}.dxs-b small u{text-decoration:none;display:block;overflow:hidden;text-overflow:ellipsis}.dxs-b small u+u{display:none}
.dxs-b.pret small{color:#ffd166}.dxs-b.actif small{color:#9fe3ff}.dxs-b.danger small{color:#ff9aa6}.dxs-b.danger{border-color:#ff5a5f;background:rgba(58,10,24,.92)}
.dxs-b.vise{border-color:#ffd166;box-shadow:0 0 0 1px #ffd166,0 5px 16px rgba(0,0,0,.45)}.dxs-b.joue{background:rgba(58,40,14,.94)}.dxs-b.mort{opacity:.62;filter:grayscale(1);cursor:default}.dxs-b.mort b{text-decoration:line-through}
body.battle:has(.dxs-bar) .djr-hud i,body.battle:has(.dxs-bar) #hud:not(.flat) .lb.t1.dead{display:none}
html:not(.short):not(.rot) body.battle:has(.dxs-bar) .logbox{left:12px;transform:none;width:clamp(230px,calc(var(--vw,1vw)*21),400px)!important;max-width:none!important;padding:6px 11px!important;font-size:12px;text-align:left}
html.short body.battle:has(.dxs-bar) .logbox,html.rot body.battle:has(.dxs-bar) .logbox{display:none}
html.short .dxs-haut,html.rot .dxs-haut{top:calc(46px + var(--st,0px));left:calc(8px + var(--sl,0px));right:calc(8px + var(--sr,0px))}html.short .dxs-bar{gap:4px}
html.short .dxs-ph{padding:2px 6px;border-radius:8px}html.short .dxs-ph b{font-size:10.5px}html.short .dxs-ph span{font-size:9.5px}
html.short .dxs-b{padding:2px 6px 3px;border-radius:8px;border-width:1px}html.short .dxs-n{font-size:10.5px}html.short .dxs-n em{font-size:10px}html.short .dxs-v{height:5px;margin:2px 0}html.short .dxs-v s{height:2px}html.short .dxs-g{height:2px;margin:0 0 1px}
html.short .dxs-b small{font-size:9.5px;letter-spacing:-.15px}html.short .dxs-b small u{display:none}html.short .dxs-b small u+u{display:block}
html.short body.battle:has(.dxs-bar) #hud:not(.flat) .lb.t1:not(.dead){width:74px!important;box-sizing:border-box;padding:2px 4px 3px}html.short body.battle:has(.dxs-bar) #hud:not(.flat) .lb.t1:not(.dead) .row{justify-content:center}html.short body.battle:has(.dxs-bar) #hud:not(.flat) .lb.t1:not(.dead) .row span,html.short body.battle:has(.dxs-bar) #hud:not(.flat) .lb.t1:not(.dead) .row .dot,html.short body.battle:has(.dxs-bar) #hud:not(.flat) .lb.t1:not(.dead)>:is(.hp,.tmb,.enb){display:none}
html.short body.battle:has(.dxs-bar) #hud:not(.flat) .lb.t1:not(.dead) .row b{display:block;font-size:11px;line-height:12px;overflow:visible;text-overflow:clip;white-space:nowrap}
html.short body.battle:has(.dxs-bar) .topan{top:calc(92px + var(--st,0px))}
html.short body.battle:has(.dxs-bar) .djr-hud{bottom:calc(49px + var(--sb,0px))}
body.dxs-passe #hud,body.dxs-passe .logbox,body.dxs-passe .djr-hud,body.dxs-passe .act,body.dxs-passe .dxs-bar,body.dxs-passe #cpann,body.dxs-passe #efx,body.dxs-passe .tobtn,body.dxs-passe .topan{opacity:0!important;pointer-events:none!important}
.dxs-bar,#hud{transition:opacity .25s}
#dxs{position:fixed;inset:0;z-index:60;pointer-events:none}body:not(.battle) #dxs{display:none}
.dxs-saute{position:absolute;right:calc(16px + var(--sr,0px));bottom:calc(16px + var(--sb,0px));padding:9px 18px;border-radius:99px;border:1.5px solid rgba(255,255,255,.5);background:rgba(12,7,26,.8);color:#fff;font:800 14px Inter,system-ui,sans-serif;pointer-events:auto;cursor:pointer}
.dxs-ann{position:absolute;left:50%;bottom:clamp(12px,7%,70px);transform:translateX(-50%);width:min(94%,860px);text-align:center;animation:dxsAnn 2s both}.dxs-ann.vite{bottom:auto;top:24%}
.dxs-ann small{display:block;font:800 clamp(14px,2.2vw,20px) Inter,system-ui,sans-serif;color:#d3c5ff;text-shadow:0 2px 8px #000,0 0 3px #000}
.dxs-ann b{display:block;font:400 clamp(30px,5.4vw,66px)/1.08 Anton,Impact,sans-serif;color:#ffd166;text-shadow:0 4px 22px #000,0 0 28px rgba(143,107,255,.7)}
.dxs-ann span{display:block;margin-top:4px;font:700 clamp(12.5px,1.7vw,18px) Inter,system-ui,sans-serif;color:#fff;text-shadow:0 2px 8px #000,0 0 3px #000}
html.short .dxs-saute{padding:7px 14px;font-size:12.5px}
.dxs-fiche{display:grid;gap:4px}.dxs-fr{display:grid;grid-template-columns:auto repeat(5,minmax(0,1fr));gap:4px;align-items:center;padding:4px 6px;border-radius:9px;border:1px solid rgba(255,58,106,.55);background:rgba(255,58,106,.12)}.dxs-fr.p2{border-color:rgba(150,115,255,.65);background:rgba(120,85,255,.16)}
.dxs-fr em{font:800 11.5px/1.1 Inter,system-ui,sans-serif;color:#ffc2cf;white-space:nowrap;margin-right:2px}.dxs-fr.p2 em{color:#d3c5ff}.dxs-fr span{min-width:0;text-align:center}.dxs-fr>span>.por{display:block;width:34px;height:34px;margin:0 auto;box-shadow:0 0 0 2px var(--dc)}
.dxs-fr small{display:block;margin-top:3px;font:700 10px/1.1 Inter,system-ui,sans-serif;color:#fff;white-space:nowrap}
html.short .dxs-fr{padding:3px 5px}html.short .dxs-fr>span>.por{width:28px;height:28px}html.short .dxs-fr small{display:none}html.short .dxs-fr em{font-size:10.5px}
.dxs-ann.part{animation:none;opacity:0;transition:opacity .22s}.dxs-ann.vite{animation-duration:1.5s}body.cine .dxs-ann{display:none}
body.cine :is(.dxs-haut,.djr-hud,.djr-bbar){opacity:0;transition:opacity .2s}
html:not(.short):not(.rot) body.battle:has(.dxs-bar) #cpann{top:calc(66px + var(--st,0px));left:12px;transform:none;width:clamp(230px,calc(var(--vw,1vw)*21),400px)}
@keyframes dxsAnn{0%{opacity:0;transform:translateX(-50%) scale(1.12)}9%{opacity:1;transform:translateX(-50%) scale(1)}78%{opacity:1}100%{opacity:0}}
@media(prefers-reduced-motion:reduce){.dxs-ann{animation:none}}`;
  document.head.appendChild(st);

  const init0 = B.init; B.init = ev => { EV = ev; return init0(ev); };
  window.DixScene = { place, pv, haut, bas, attends, entree, passe, barres, get enCours() { return !!P; }, PLACES, PASSAGE };
})();
