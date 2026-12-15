/* Arène des Dragons — « Histoire à deux : La Voleuse de Voix » (window.Histoire2). Lot 1 : chapitre 1.
   Écran du mode (S.screen 'h2'), données des chapitres (CH), fiches des dragons, Lien du Sceau et difficulté adaptée,
   départ des combats (beginBattle('solo', …, {kind:'h2'})), règles du mode dans le combat (coups à la mesure de la
   cible, plafond par action, ciblage équitable, Sire Bâillon et ses Cloches), récompenses, sauvegarde SV.h2, Chroniques.
   Le réseau et les étapes sont dans coop.js (window.Coop) ; les cinématiques dans histoire2_scenes.js (window.H2Scenes).
   Branché par index.html (patch h2lot1) : Histoire2.init(eval) au démarrage, Histoire2.apres() après chaque rendu.
   Hasard des règles : RND() du combat seulement (mêmes tirages sur les deux appareils). Le choix des ennemis (Math.random)
   est fait par UN seul appareil (l'hôte, ou seul) puis transmis. Tous les chiffres : à valider par Tristan. */
(() => {
  'use strict';
  let EV = null;
  const _ = n => EV(n);
  const H2V = 1;                         // +1 à chaque changement de règle du mode (deux versions différentes ne jouent pas ensemble)
  const OR = '#ffd166', VIOLET = '#b48cff';

  /* ---------- difficulté (§5 de la SPEC ; chapitre 1 réglé par la mini-simulation du lot 1) ---------- */
  const K = {
    kpv: [2.15, 1.12],       // PV ennemis : kpv[0] × kpv[1]^(c−1)
    katq: [1.15, 1.07],      // ATQ ennemie : katq[0] × katq[1]^(c−1)
    eh: [2.8, 0.2],          // PV du boss : eh[0] + eh[1] × c (champ eh de l'unité) ; 4,8 au 1er essai : boss à 230 actions
    ppvMax: 0.80,            // PV ennemis : au moins 0,80 × la force du plus fort dragon (équipe déséquilibrée)
    cloche: 0.6,             // PV d'une Cloche muette : ×0,6 d'un ennemi normal
    lien: [0.6, 3],          // Lien : au moins 0,6 × la moyenne, au plus ×3
    mesure: [0.2, 5],        // coups à la mesure de la cible : borne
    cap: 0.30, capUlt: 0.45, // plafond par action (part des PV max)
    aide: [0.08, 0.76],      // aide après 2 défaites de suite : −8 % par défaite, 0,76 au plus bas
    maitrise: [0, 0.7],      // [PV ennemis, ATQ ennemie] (correction finale : la maîtrise ne gonfle plus les PV, combat plus court) : force × (1 + maitrise × (niveau moyen des capacités − 1))
    etoile: 0.05,            // force × (1 + etoile × étoiles) en plus de statMul (pouvoirs d'étoiles)
    vit: [0.75, 2],          // VIT ennemie = 0,75 × VIT d'équipement moyenne + 2 × c
    bossAtq: 1.60,           // ATQ de toute la vague du boss (chef + Cloches)
    solo: 0.92               // PV ennemis en partie seule (3 dragons)
  };
  /* ---------- chapitres ---------- */
  const GA = 'mob_gargouille_astre', FA = 'mob_faucheur_voile', OE = 'mob_oeil_abime', CN = 'mob_chevalier_neant';
  const CH = [
    { n: 1, titre: 'La cloche qui ne sonne plus', decor: 'nuit', coffre: 'argent',
      combats: [
        { nom: 'Les dragons de l’Ordre', vagues: [[GA, FA, OE, GA, FA]] },
        { nom: 'Le clocher envahi', pv: 0.92, vagues: [[FA, OE, GA, FA, OE]] },
        { nom: 'Sire Bâillon', boss: 1, vagues: [[GA, FA, GA, FA, GA]],
          chef: { id: CN, b: 'baillon', nom: 'Sire Bâillon' }, adds: { id: OE, nom: 'Cloche muette', role: 'cloche' } }
      ],
      scenes: { debut: 'h2_c1_debut', fin: 'h2_c1_fin' } }
  ];
  const NCH = 6;   // chapitres annoncés (les suivants arrivent aux prochains lots)
  const TITRES_PROCHAINS = ['La Criée des voix volées', 'La forêt qui chuchote', 'Les cris gelés', 'La forge du Silence', 'Les deux portes'];

  /* ---------- outils ---------- */
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const r3 = x => Math.round(x * 1000) / 1000;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const Co = () => window.Coop, CC = () => window.Coop.C;
  /* « de Bruno » / « d’Alice » (élision devant une voyelle ; le nom peut être déjà en HTML) */
  const de = n => (/^[aeiouyàâäéèêëîïôöùûüœæ]/i.test(String(n == null ? '' : n).replace(/^(<[^>]*>)+/, '')) ? 'd’' : 'de ') + n;
  const LIEUR2 = 'Élio';                 // nom du 2e Lieur en partie seule (pas un nom de dragon du jeu)
  function hash(txt) { let h = 2166136261; for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619) } return (h >>> 0).toString(36) }
  let EMP = '';
  function empreinte() {
    if (EMP) return EMP;
    const byId = _('byId'), ids = {};
    CH.forEach(c => c.combats.forEach(b => { b.vagues.forEach(v => v.forEach(i => ids[i] = 1)); if (b.chef) ids[b.chef.id] = 1; if (b.adds) ids[b.adds.id] = 1 }));
    const ab = a => a ? [a.n, a.t, a.cd, a.m, a.eff, a.ec, a.aoe, a.ally, a.shield] : 0;
    const mobs = Object.keys(ids).sort().map(i => { const c = byId(i) || {}; return [i, c.rar, c.el, c.hp, c.atk, c.def, c.spd, c.crit, ab(c.basic), ab(c.special), ab(c.ult)] });
    return (EMP = hash(JSON.stringify([H2V, K, CH, mobs])));
  }
  function mem() {
    const SV = _('SV');
    let h = SV.h2;
    if (!h || typeof h !== 'object') h = SV.h2 = { v: 1, c: 1, w: {}, vu: {}, ch: {}, ds: {}, j: { d: '', n: 0 }, r: '', t: {} };
    ['w', 'vu', 'ch', 'ds', 't'].forEach(k => { if (!h[k] || typeof h[k] !== 'object') h[k] = {} });
    if (!h.j || typeof h.j !== 'object') h.j = { d: '', n: 0 };
    if (!(h.c >= 1)) h.c = 1;
    return h;
  }
  const niveauCompte = () => { try { return window.Compte && Compte.niveau ? Compte.niveau(_('SV').cx).n : 1 } catch (e) { return 1 } };
  const ouvert = () => { try { return !window.Debloc || !!Debloc.ok('h2') } catch (e) { return true } };
  const jour = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() };

  /* ---------- équipes choisies ---------- */
  function possedes() { const SV = _('SV'), byId = _('byId'); return Object.keys(SV.owned).filter(id => byId(id) && !byId(id).npc) }
  function eqNet() { const h = mem(), own = possedes(); h.eq = (Array.isArray(h.eq) ? h.eq : []).filter(id => own.includes(id)).slice(0, 3); return h.eq }
  function eqSolo() { const h = mem(), own = possedes(); h.eqs = (Array.isArray(h.eqs) ? h.eqs : []).filter(id => own.includes(id)).slice(0, 3); return h.eqs }
  /* fiche = id~niveau~étoiles~atk~hp~spd~def~k~b.s.u.p (k = 100 × joueur + place) */
  function fiches(who, ids) {
    const SV = _('SV'), gearB = _('gearB'), r = v => Math.round((+v || 0) * 10) / 10;
    ids = ids || (who === 's' ? eqSolo() : eqNet());
    return ids.filter(id => SV.owned[id]).map((id, i) => {
      const o = SV.owned[id]; let g = null; try { g = gearB(id) } catch (e) { } g = g || {};
      const own = who === 's' ? (i < 2 ? 0 : 1) : who, m = (SV.cap && SV.cap[id]) || [];
      return [id, o.l | 0 || 1, o.s | 0, r(g.atk), r(g.hp), r(g.spd), r(g.def), own * 100 + i, [0, 1, 2, 3].map(j => clamp(m[j] | 0 || 1, 1, 5)).join('.')].join('~');
    }).join(',');
  }
  /* relit des fiches (bornes du jeu : MAXLVL, GMAX) */
  function lit(str) {
    const byId = _('byId'), MAXLVL = _('MAXLVL'), GMAX = _('GMAX'), out = [], vu = {};
    const n = (v, lo, hi) => { v = +v; return v === v && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo }, d = v => Math.round(v * 10) / 10;
    String(str || '').slice(0, 4000).split(',').forEach(e => {
      const a = e.split('~'), id = a[0], c = byId(id), k = Math.round(n(a[7], 0, 199));
      if (!c || c.npc || c.mob || vu[k] || out.length >= 5) return; vu[k] = 1;
      const g = { atk: d(n(a[3], 0, GMAX.atk)), hp: d(n(a[4], 0, GMAX.hp)), spd: d(n(a[5], 0, GMAX.spd)), def: d(n(a[6], 0, GMAX.def)) };
      const m = String(a[8] || '').split('.').map(v => Math.round(n(v, 1, 5))); while (m.length < 4) m.push(1);
      out.push({ id, l: Math.round(n(a[1], 1, MAXLVL)), s: Math.round(n(a[2], 0, 5)), g, k, m: m.slice(0, 4) });
    });
    return out;
  }

  /* ---------- difficulté adaptée : calculée UNE fois (hôte ou seul), envoyée dans dx ---------- */
  function force(f) {
    const c = _('byId')(f.id), sm = _('statMul')(c, f.l, f.s), g = f.g || {};
    const mt = Array.isArray(K.maitrise) ? K.maitrise : [K.maitrise, K.maitrise], mm = (f.m[0] + f.m[1] + f.m[2] + f.m[3]) / 4 - 1, et = 1 + K.etoile * (f.s | 0);
    const F = sm * (1 + (g.atk || 0) / 100) * (1 + mt[0] * mm) * et, T = sm * (1 + (g.hp || 0) / 100) * (100 + c.def + (g.def || 0)) / (100 + c.def) * (1 + mt[1] * mm) * et;
    return { F, T, P: Math.sqrt(F * T) };
  }
  function enDefaite(cle) { const h = mem(); return Math.max(h.ds[cle] | 0, (CC() && CC().dsS && CC().dsS[cle]) | 0) }
  /* dx = graine;fiches+lien;P_atq;vagues;aide */
  function reglage(e, eqStr, deux) {
    const ch = CH[e.ch - 1], cb = ch.combats[e.cb - 1], c = e.ch, byId = _('byId'), statMul = _('statMul');
    const eq = lit(eqStr); if (!eq.length) return '';
    const fs = eq.map(force), moy = fs.reduce((a, x) => a + x.P, 0) / fs.length;
    const L = fs.map(x => { const P2 = Math.min(Math.max(x.P, K.lien[0] * moy), K.lien[1] * x.P); return r3(Math.max(1, P2 / x.P)) });
    const F2 = fs.map((x, i) => x.F * L[i]), T2 = fs.map((x, i) => x.T * L[i]);
    const Ppv = Math.max(F2.reduce((a, x) => a + x, 0) / F2.length, K.ppvMax * Math.max(...F2));
    const Patq = Math.exp(T2.reduce((a, x) => a + Math.log(x), 0) / T2.length);
    const solo = !deux && Co() && CC().solo;
    const aide = Math.max(K.aide[1], 1 - K.aide[0] * Math.max(0, enDefaite(e.ch + '.' + e.cb) - 1));
    const kpv = K.kpv[0] * Math.pow(K.kpv[1], c - 1) * (solo ? K.solo : 1), katq = K.katq[0] * Math.pow(K.katq[1], c - 1);
    const lv = clamp(Math.round(eq.reduce((a, x) => a + x.l, 0) / eq.length) + (c - 1), 1, _('MAXLVL'));
    const spd = Math.round(K.vit[0] * eq.reduce((a, x) => a + (x.g.spd || 0), 0) / eq.length + K.vit[1] * c);
    const f = eq.length / 5, nE = Math.max(2, Math.round(4 * f)), nA = Math.max(1, Math.round(2 * f));
    const ennemi = (id, o) => {
      o = o || {}; const ce = byId(id), me = statMul(ce, lv, 0);
      let hx = Ppv * kpv * aide / me * (cb.pv || 1) * (o.mul || 1), ax = Ppv ? Patq * katq * aide / me * (o.boss ? K.bossAtq : 1) : 1;
      return [id, lv, r3(hx), r3(ax), spd, o.eh ? r3(o.eh) : 0, o.b || '', o.role || ''].join(':');
    };
    const vagues = cb.vagues.map(v => v.slice(0, nE).map(id => ennemi(id)));
    if (cb.boss) {
      const v2 = [ennemi(cb.chef.id, { b: cb.chef.b, eh: K.eh[0] + K.eh[1] * c, mul: f, boss: 1 })];
      for (let i = 0; i < nA; i++) v2.push(ennemi(cb.adds.id, { role: cb.adds.role, mul: K.cloche, boss: 1 }));
      vagues.push(v2);
    }
    const seed = (Math.random() * 1e9) | 0;
    const team = eq.map((x, i) => [x.id, x.l, x.s, x.g.atk, x.g.hp, x.g.spd, x.g.def, x.k, x.m.join('.'), L[i], r3(T2[i])].join('~')).join(',');
    return [seed, team, r3(Patq), vagues.map(v => v.join(',')).join('/'), r3(aide), deux ? 1 : 0].join(';');
  }
  function lireDx(dx) {
    const a = String(dx || '').split(';'); if (a.length < 6) return null;
    const team = a[1].split(',').map(e => { const b = e.split('~'), f = lit(b.slice(0, 9).join('~'))[0]; if (!f) return null; f.hx = clamp(+b[9] || 1, 1, 3); f.T = +b[10] || 1; return f }).filter(Boolean);
    const waves = a[3].split('/').map(v => v.split(',').map(e => { const b = e.split(':'); return { id: b[0], l: clamp(+b[1] | 0, 1, 120), hx: +b[2] || 1, ax: +b[3] || 1, spd: +b[4] || 0, eh: +b[5] || 0, b: b[6] || '', role: b[7] || '' } }));
    return { seed: +a[0] >>> 0, team, Patq: +a[2] || 1, waves, aide: +a[4] || 1, deux: a[5] === '1' };
  }
  const dxMoi = (dx, moi) => { const P = lireDx(dx); return !!P && P.team.some(f => Math.floor(f.k / 100) === moi) };

  /* ---------- étapes d'un chapitre : scène d'ouverture, 3 combats, scène de fin ---------- */
  function etapeSuivante(e, win) {
    if (e.t === 's' && e.cb === 0) return { t: 'c', ch: e.ch, cb: 1 };
    if (e.t === 'c') { if (win == null) return null; if (!win) return { t: 'c', ch: e.ch, cb: e.cb }; return e.cb < CH[e.ch - 1].combats.length ? { t: 'c', ch: e.ch, cb: e.cb + 1 } : { t: 's', ch: e.ch, cb: 9 } }
    if (e.t === 's') return { t: 'l', ch: 0, cb: 0 };
    return null;
  }
  /* noms des deux Lieurs (hôte, invité) vus d'ici */
  function noms() {
    const SV = _('SV'), C = CC(), me = (SV.name || 'Toi').slice(0, 16), pp = C.pp, autre = pp && pp.n ? String(pp.n).slice(0, 16) : '';
    if (C.solo || !autre) return C.solo ? [me, LIEUR2] : C.moi === 0 ? [me, autre || 'Lieur du Bas'] : [autre || 'Lieur du Haut', me];
    return C.moi === 0 ? [me, autre] : [autre, me];
  }
  /* ---------- cinématiques ---------- */
  function scene(e, fini) {
    const S = _('S'), h = mem(), ch = CH[e.ch - 1], id = e.cb === 0 ? ch.scenes.debut : ch.scenes.fin, f = window.H2Scenes && H2Scenes[id];
    let appele = false;
    const ok = () => { if (appele) return; appele = true; h.vu[id] = 1; try { if (window.Histoire) Histoire.page('h2-voleuse') } catch (er) { } _('save')(); S.screen = 'h2'; fini() };
    if (_('G')) _('leave')('h2'); else { S.screen = 'h2'; _('render')() }
    const off = (_('SV').hist && _('SV').hist.off) || (h.vu[id] && !S.h2revoir);
    if (!f || !window.Histoire || off) return setTimeout(ok, 30);
    const n = noms(), C = CC();
    let A = '', B = '';
    const ids = C.solo ? eqSolo() : [];
    if (C.solo) { A = ids[0]; B = ids[1] || ids[0] }
    else { const mine = eqNet(), pp = C.pp, autre = pp && pp.fx ? String(pp.fx).split(',').map(x => x.split('~')[0]) : []; A = C.moi === 0 ? mine[0] : autre[0]; B = C.moi === 0 ? autre[0] : mine[0]; A = A || B; B = B || A }
    const sc = f({ A, B, lieur: n[0], lieur2: n[1], moi: C.moi, solo: !!C.solo });
    try { Promise.resolve(Histoire.jouer(sc, { ensuite: ok, decor: ch.decor })).then(r => { if (r === false) ok() }, ok) } catch (er) { ok() }
  }

  /* ---------- départ d'un combat (les deux appareils, à partir de dx) ---------- */
  function combat(e, dx, o) {
    const P = lireDx(dx); if (!P) return;
    const SV = _('SV'), ch = CH[e.ch - 1], cb = ch.combats[e.cb - 1], h = mem();
    const team = P.team.map(f => ({ id: f.id, l: f.l, s: f.s, g: f.g.atk || f.g.hp || f.g.spd || f.g.def ? f.g : 0, m: f.m, k: f.k, hx: f.hx, ax: f.hx, h2: { own: Math.floor(f.k / 100), T: r3(f.T) } }));
    const waves = P.waves.map((w, wi) => w.map((x, i) => ({ id: x.id, l: x.l, s: 0, hx: x.hx, ax: x.ax, k: wi * 10 + i, g: x.spd ? { atk: 0, hp: 0, spd: x.spd, def: 0 } : 0,
      boss: x.eh > 0, eh: x.eh > 0 ? x.eh : undefined, h2: { role: x.role, b: x.b, nom: x.b === 'baillon' ? 'Sire Bâillon' : x.role === 'cloche' ? 'Cloche muette' : '' } })));
    const caps = cb.boss ? ['Les gardes de Sire Bâillon', 'Sire Bâillon et ses Cloches muettes'] : [cb.nom];
    const n = noms();
    try { _('b3Pre')('mob') } catch (er) { }
    _('beginBattle')('solo', [team, waves[0]], ch.decor, ['Les Lieurs', 'L’Ordre du Silence'], {
      kind: 'h2', waves, wave: 0, xd: { caps, quote: '' }, rnd: _('rng')(P.seed),
      coop: { moi: o.moi, seul: o.seul, deux: o.deux || P.deux ? 1 : 0, auto: !!h.au, n: o.n, host: o.host },
      h2: { ch: e.ch, cb: e.cb, cle: e.ch + '.' + e.cb, noms: n, boss: !!cb.boss }, h2Patq: P.Patq, h2vise: 0, h2bv: 0, h2bt: 0, rc: 0, rcai: 0
    });
    const G = _('G'); if (!G) return;
    G.log = [`<b>Chapitre ${e.ch} · ${esc(cb.nom)}</b> — ${G.waves.length > 1 ? 'phase 1/' + G.waves.length + ' : ' : ''}${esc(caps[0])}${P.aide < 1 ? ' · aide du Sceau : ennemis −' + Math.round((1 - P.aide) * 100) + ' %' : ''}`];
    if (_('V')) { const g = G; setTimeout(() => { if (_('G') === g) _('banner')(cb.nom, 1, 'Chapitre ' + e.ch + ' · combat ' + e.cb + '/' + ch.combats.length) }, 500) }
    if (Co()) Co().set({ au: h.au ? 1 : 0 });
    _('render')();
  }

  /* ---------- l'IA du mode (hôte ou seul ; aussi l'Auto des dragons de chacun) ---------- */
  function iaJoue(u) {
    const G = _('G'); if (!G || G.over || u.dead || G.active !== u) return;
    G.asel = null;
    const R = Math.random, al = _('allies')(u), targets = _('targets'), elemMul = _('elemMul');
    let k = u.en >= 100 && u.tpl.ult ? 'ult' : u.cd === 0 && u.tpl.special && R() < .65 ? 'special' : u.tpl.special2 && !(u.cd2 > 0) && R() < .75 ? 'special2' : u.cd === 0 && u.tpl.special ? 'special' : 'basic';
    if (!u.tpl[k]) k = 'basic';
    const hurt = al.some(a => a.hp / a.max < .8);
    if (k !== 'basic' && u.tpl[k].t === 'allAllies' && !hurt && /Soigne/.test(u.tpl[k].d || '') && !/Protection|jauge|ATQ/.test(u.tpl[k].d || '')) k = 'basic';
    const ty = u.tpl[k].t; let t = u;
    if (ty === 'enemy') {
      let vs = targets(u, k);
      if (u.team === 1) { const g = G.h2vise | 0, w = vs.filter(x => x.own === g); if (w.length) vs = w }   // ciblage équitable
      const sc = x => elemMul(u.tpl.el, x.tpl.el) * 1.5 - x.hp / x.max + R() * .6; t = vs.slice().sort((a, b) => sc(b) - sc(a))[0] || targets(u, k)[0];
    } else if (ty === 'ally') t = al.slice().sort((a, b) => b.atk - a.atk)[0] || u;
    if (window.Pouvoirs) { const z = Pouvoirs.ia(u, k, t); k = z[0]; t = z[1] }
    Co().publie(u, k, t, false);
    _('use')(k, t);
  }
  /* qui joue à la main ? (isAI d'index.html, en h2) */
  function isAI(u) {
    const G = _('G'), C = CC();
    if (u.team === 1 || u.h2ia) return true;
    if (C.solo) return !!(G && G.coop && G.coop.auto);
    if (u.own !== C.moi) return true;
    return !!(G && G.coop && G.coop.auto);
  }
  function auto() {
    const G = _('G'), h = mem(); if (!G || !G.coop) return;
    G.coop.auto = !G.coop.auto; h.au = G.coop.auto ? 1 : 0; _('save')(); Co().set({ au: h.au });
    const u = G.active;
    if (G.coop.auto && u && !G.busy && !G.over && u.team === 0 && !Co().attend(u)) { G.busy = true; G.sel = null; _('render')(); return _('later')(() => _('aiTurn')(u), 300) }
    _('render')();
  }

  /* ---------- règles du mode pendant le combat ---------- */
  const enH2 = () => { const G = _('G'); return G && G.kind === 'h2' ? G : null };
  /* début du tour d'une unité (Dragons2.tour) : Sire Bâillon */
  function tour(u) {
    const G = enH2(); if (!G || u.h2boss !== 'baillon') return;
    G.h2bt = (G.h2bt | 0) + 1;
    // les Cloches tuées reviennent au 4e tour du boss (même unité, 50 % des PV)
    G.units.forEach(c => {
      if (c.h2role !== 'cloche' || c.team !== 1) return;
      if (!c.dead) { c.h2mort = null; return }
      if (c.h2mort == null) { c.h2mort = G.h2bt; return }
      if (G.h2bt - c.h2mort >= 4) {
        Object.assign(c, { dead: false, hp: Math.max(1, Math.round(c.max * .5)), eff: [], sh: 0, tm: 0, en: 0, cd: 0, cd2: 0, h2mort: null });
        c.fell = 0; if (_('V') && c.m) { try { _('rm')(c.m.outer); c.m = _('buildChar')(c) } catch (er) { } }
        _('pop')(c, 'LA CLOCHE REVIENT', 'heal'); _('log')(`Une <b>Cloche muette</b> se remet à sonner (${Math.round(c.max * .5)} PV).`);
      }
    });
    const g = G.h2bv | 0; G.h2bv = 1 - g;
    if (G.h2bt % 3 !== 0) return;
    let vis = G.units.filter(x => x.team === 0 && !x.dead && x.own === g && !x.h2ia), grp = g;
    if (!vis.length) { grp = 1 - g; vis = G.units.filter(x => x.team === 0 && !x.dead && x.own === grp && !x.h2ia) }
    if (!vis.length) return;
    vis.forEach(x => _('addEff')(x, 'muet', 2));
    G.h2muet = grp;
    const nm = G.h2.noms[grp] || '';
    _('log')(`${_('N')(u)} bâillonne les dragons ${de('<b>' + esc(nm) + '</b>')} : MUETS. ${CC().solo ? 'Frappe une Cloche muette avec un dragon de l’autre moitié' : 'L’autre Lieur peut les libérer en frappant une Cloche muette'}.`);
    vis.forEach(x => _('pop')(x, 'BÂILLONNÉ', 'debuff'));
    try { _('sfx')('debuff') } catch (er) { }
    if (_('V')) { try { _('banner')('Bâillon !', 1, (CC().solo ? 'Moitié ' + (grp + 1) : esc(nm)) + ' : frappez une Cloche muette pour libérer') } catch (er) { } }
  }
  /* après chaque action (endTurn) : ciblage équitable, Cloches frappées */
  function apresAction(u) {
    const G = enH2(); if (!G) return;
    const l = G.h2last; G.h2last = null; const cl = G.h2cl; G.h2cl = null;
    if (!l || l.u !== u) return;
    const ab = u.tpl[l.k], ty = ab && ab.t;
    if (u.team === 1 && l.t && l.t.team === 0 && ty === 'enemy') G.h2vise = 1 - (G.h2vise | 0);
    if (cl && G.h2muet != null && cl.own !== G.h2muet) {
      const vis = G.units.filter(x => x.team === 0 && !x.dead && x.own === G.h2muet);
      let n = 0; vis.forEach(x => { const a = x.eff.length; x.eff = x.eff.filter(e => e.k !== 'muet'); if (x.eff.length !== a) { n++; _('pop')(x, 'LIBÉRÉ', 'buff') } });
      if (n) _('log')(`La Cloche résonne : les dragons ${de('<b>' + esc(G.h2.noms[G.h2muet] || '') + '</b>')} retrouvent leur voix !`);
      G.h2muet = null;
    }
  }
  /* dans hit(), juste avant dmg : coups à la mesure de la cible + plafond par action */
  function partage(pa0, ctx, u, t, d) {
    const G = enH2(); if (!G || !u || !t || u.team === t.team || d <= 0) return pa0.call(ctx, u, t, d);
    if (u.team === 1 && t.team === 0 && !t.h2ia && G.h2Patq && t.h2T) d = Math.max(1, Math.round(d * clamp(t.h2T / G.h2Patq, K.mesure[0], K.mesure[1])));
    if (u.team === 0 && t.h2role === 'cloche' && u.own != null) G.h2cl = { own: u.own };
    let r = pa0.call(ctx, u, t, d);
    if (t.team === 0 && !t.h2ia) {
      const cap = (G.inUlt && u.boss ? K.capUlt : K.cap) * t.max, P = G.h2pris || (G.h2pris = {}), p = P[t.uid] || 0;
      r = Math.max(0, Math.min(r, Math.round(cap - p))); P[t.uid] = p + r;
    }
    return r;
  }

  /* ---------- fin de combat : récompenses (chacun chez soi) ---------- */
  function fin(win) {
    const G = _('G'), SV = _('SV'), h = mem(), x = G.h2, cle = x.cle, c = x.ch, cb = CH[c - 1].combats[x.cb - 1];
    if (Co()) { CC().res = { n: G.coop.n, win }; if (!win) { CC().dsS = CC().dsS || {}; CC().dsS[cle] = (CC().dsS[cle] | 0) + 1 } else if (CC().dsS) CC().dsS[cle] = 0 }
    if (window.__h2sim) { G.rew = win ? { gold: 0 } : { lost: true }; return }
    if (!win) { h.ds[cle] = (h.ds[cle] | 0) + 1; G.rew = { lost: true }; _('save')(); return }
    h.ds[cle] = 0;
    const deja = !!h.w[cle]; h.w[cle] = 1;
    const n = niveauCompte(), boss = !!cb.boss;
    let gold = boss ? Math.min(6000, (300 + 60 * n) * (1 + .15 * (c - 1))) : (120 + 25 * n) * (1 + .15 * (c - 1));
    let xp = boss ? 40 + 10 * c : 20 + 5 * c;
    if (G.coop.deux) gold *= 1.2;
    const rw = { first: !deja, deux: !!G.coop.deux };
    if (deja) {
      if (h.j.d !== jour()) { h.j.d = jour(); h.j.n = 0 }
      if (h.j.n >= 10) { gold = 0; xp = 0; rw.plafond = 1 } else { h.j.n++; gold *= .25; xp *= .25; rw.rejoue = 1 }
    }
    rw.gold = Math.round(gold); rw.cxp = Math.round(xp);
    if (boss && !deja) { rw.gems = 20 + 10 * c; rw.chest = CH[c - 1].coffre; SV.gems += rw.gems; SV.chests[rw.chest] = (SV.chests[rw.chest] | 0) + 1 }
    if (boss) h.c = Math.max(h.c | 0, Math.min(7, c + 1));
    h.r = CC().moi === 0 ? 'haut' : 'bas';
    SV.gold += rw.gold; G.rew = rw; _('save')();
  }
  function finBox() {
    const G = _('G'), r = G.rew || {}, C = CC(), x = G.h2, ch = CH[x.ch - 1], cb = ch.combats[x.cb - 1], pp = C.pp, autre = pp && pp.n ? esc(pp.n) : 'ton partenaire';
    const enLigne = C.on && !C.seul, attendre = C.et && C.pr >= C.et.n && enLigne && !(pp && +pp.pr >= C.et.n);
    const curLt = _('curLt'), CHS = _('CH');
    let boutons;
    if (C.et && C.et.n > G.coop.n && C.on && !C.seul && C.et.t !== 'l') boutons = `<span class="h2att">${esc(C.msg || 'Combat en cours chez ' + autre + ' : tu entres au prochain.')}</span><button class="btn big" data-x="h2:ecran">OK</button><button class="btn ghost" data-x="h2:quitter">Quitter la partie</button>`;
    else if (!C.et || C.et.n !== G.coop.n) boutons = `<button class="btn big" data-x="h2:quitter">Retour</button>`;
    else if (attendre) boutons = `<span class="h2att">En attente ${de(autre)}…</span><button class="btn ghost" data-x="h2:quitter">Quitter la partie</button>`;
    else boutons = `<button class="btn big" data-x="h2:pret">${r.lost ? 'Réessayer' : x.cb < ch.combats.length ? 'Combat suivant' : 'Continuer'}</button><button class="btn ghost" data-x="h2:quitter">Quitter la partie</button>`;
    // l'état du partenaire est DANS la rangée de boutons : l'écran de butin (butin.js) garde la fenêtre en mémoire, seule cette rangée est remise à jour (voir endBox)
    const etat = enLigne && pp ? (pp.pr >= (C.et && C.et.n) ? `<span class="h2ok">${autre} : prêt(e) ✓</span>` : '') : '';
    if (r.lost) return `<div class="endbox t1"><h2>Défaite</h2><p>${esc(cb.nom)} vous a eus. ${C.solo ? 'Réessaie' : 'Réessayez'} : le Sceau aide un peu plus à chaque défaite de suite (à partir de la 2e).</p><div class="rowb">${etat}${boutons}</div></div>`;
    const lt = [];
    if (r.gold) lt.push(curLt(r.gold, '', 'or'));
    if (r.gems) lt.push(curLt(r.gems, 'gm', 'gemmes', .12));
    if (r.chest && CHS[r.chest]) lt.push(`<div class="lt new" style="animation-delay:.3s"><span class="chest sm" style="--c:${CHS[r.chest].c}"><i></i></span><span><b>${CHS[r.chest].n}</b></span></div>`);
    const note = r.plafond ? '<p class="sub">Plus de récompense aujourd’hui pour les combats rejoués (10 par jour).</p>' : r.rejoue ? '<p class="sub">Combat déjà gagné : 25 % de la récompense.</p>' : r.deux ? '<p class="sub">À deux : +20 % d’or.</p>' : '';
    return `<div class="endbox t0"><h2>Victoire</h2>${cb.boss ? '<p class="story">Sire Bâillon pose son épée. La cloche du Sceau tremble…</p>' : ''}<div class="loot">${lt.join('')}</div>${note}<div class="rowb">${etat}${boutons}</div></div>`;
  }

  /* ---------- l'écran du mode ---------- */
  const S0 = () => _('S');
  function pick(attr, list, max) { try { return _('teamPick')(attr, list, max) } catch (e) { return '' } }
  function vignettes(ids, coul) { const byId = _('byId'), pic = _('pic'); return ids.map(id => { const c = byId(id); return c ? `<span class="h2v" style="--o:${coul}" title="${esc(c.name)}">${pic(c)}<small>${esc(c.name)}</small></span>` : '' }).join('') }
  function vue() {
    const S = S0(), SV = _('SV'), C = CC(), h = mem(), nav = _('nav'), D = window.Duel ? Duel.etat : {};
    try { _('b3Pre')('mob') } catch (e) { }
    if (_('SV').debl && _('SV').debl.h2 === 1) { SV.debl.h2 = 2; _('save')() }
    let corps = '';
    const msg = [C.err, C.msg, (S.h2net && !C.on && D.bad && D.msg) ? D.msg + (/deux joueurs/.test(D.msg) ? ' Si tu étais dans cette partie (autre appareil, navigation privée), ta place y est encore réservée : demande à ton partenaire de quitter la partie et d’en créer une nouvelle.' : '') : ''].filter(Boolean).map(m => `<p class="h2msg">${esc(m)}</p>`).join('');
    const enCours = (C.on || C.solo) && C.et && C.et.t !== 'l';
    if (S.h2net && !C.on) {
      corps = `<section class="h2box"><p>${D.bad ? '' : 'Connexion au serveur du jeu…'}</p><div class="rowb"><button class="btn ghost" data-x="h2:annuler">Annuler</button></div></section>`;
    } else if (enCours) {
      const e = C.et, pp = C.pp, autre = pp && pp.n ? esc(pp.n) : 'ton partenaire';
      const txt = e.t === 's' ? (C.pr >= e.n ? (C.on && !C.seul ? `Cinématique terminée. En attente ${de(autre)}…` : 'Un instant…') : 'Cinématique…')
        : C.pr >= e.n ? `En attente ${de(autre)}…` : C.msg || 'Le combat se prépare…';
      corps = `<section class="h2box"><h3>Chapitre ${e.ch} · ${esc(CH[e.ch - 1].titre)}</h3><p>${txt}</p>
        ${e.t === 's' && C.pr < e.n && !(window.Histoire && Histoire._H && Histoire._H.on) ? '<button class="btn" data-x="h2:revoirsc">Voir la cinématique</button>' : ''}
        <div class="rowb"><button class="btn ghost" data-x="h2:quitter">Quitter la partie</button></div></section>`;
    } else if (C.on || C.solo) corps = salonHtml();
    else corps = accueilHtml();
    return nav('Histoire à deux') + `<main class="pg h2pg"><div class="h2tete"><h2>La Voleuse de Voix</h2><p class="sub">Une histoire à jouer à deux, chacun sur son appareil (ou seul). Chaque Lieur joue ses dragons ; l’ennemi s’adapte à votre équipe.</p></div>${msg}${corps}</main>`;
  }
  function chapitres() {
    const h = mem();
    return `<div class="h2chs">${CH.map(c => `<div class="h2ch on"><b>Chapitre ${c.n}</b><span>${esc(c.titre)}</span><small>${[1, 2, 3].map(i => mem().w[c.n + '.' + i] ? '●' : '○').join(' ')}${h.vu[c.scenes.fin] ? ' · fini' : ''}</small></div>`).join('')}${TITRES_PROCHAINS.map((t, i) => `<div class="h2ch lock"><b>Chapitre ${i + 2}</b><span>${esc(t)}</span><small>Bientôt</small></div>`).join('')}</div>`;
  }
  function accueilHtml() {
    const S = S0(), SV = _('SV'), lock = !ouvert(), lvl = (window.Debloc && Debloc.seuils && Debloc.seuils.h2) || 5;
    const code = (S.h2code || '').toUpperCase();
    return `${chapitres()}
    <section class="h2box"><label class="h2l">Ton pseudo <input id="h2n" class="h2in" maxlength="16" value="${esc(SV.name || '')}" placeholder="Lieur"></label>
     <div class="h2cols">
      <div class="h2col"><h3>Créer une partie à deux</h3><p class="sub">Tu reçois un code à envoyer à ton partenaire.</p>
       <button class="btn big" data-x="h2:creer"${lock ? ' disabled' : ''}>Créer</button>${lock ? `<small class="h2lock">Au niveau de compte ${lvl}</small>` : ''}</div>
      <div class="h2col"><h3>Rejoindre</h3><p class="sub">Tape le code reçu (5 lettres). Possible à tout niveau.</p>
       <div class="h2row"><input id="h2c" class="h2in code" maxlength="5" value="${esc(code)}" placeholder="CODE" autocomplete="off"><button class="btn big" data-x="h2:rejoindre">Rejoindre</button></div></div>
      <div class="h2col"><h3>Jouer seul</h3><p class="sub">3 dragons : les 2 premiers sont ta moitié « Haut », le 3e la moitié « Bas », jouée pour ${LIEUR2}, ton 2e Lieur.</p>
       <button class="btn" data-x="h2:seul"${lock ? ' disabled' : ''}>Jouer seul</button>${lock ? `<small class="h2lock">Au niveau de compte ${lvl}</small>` : ''}</div>
     </div></section>`;
  }
  function salonHtml() {
    const C = CC(), SV = _('SV'), D = window.Duel ? Duel.etat : {}, pp = C.pp, h = mem();
    if (C.solo) {
      const L = eqSolo(), ok = L.length >= Math.min(3, possedes().length);
      return `${chapitres()}<section class="h2box"><h3>Ton équipe : 3 dragons</h3><p class="sub">Les 2 premiers sont ta moitié « Haut » (or), le 3e la moitié « Bas » (violet), jouée pour ${LIEUR2}, ton 2e Lieur.</p>
        ${pick('data-h2p', L, 3)}
        <div class="rowb"><button class="btn big" data-x="h2:go"${ok ? '' : ' disabled'}>Commencer le chapitre 1</button><label class="h2rv"><input type="checkbox" data-x="h2:revoir"${S0().h2revoir ? ' checked' : ''}> Revoir les cinématiques</label><button class="btn ghost" data-x="h2:quitter">Retour</button></div></section>`;
    }
    const la = !!(D.pair && D.la), autre = pp && pp.n ? esc(pp.n) : '', L = eqNet();
    const sesIds = pp && pp.fx ? String(pp.fx).split(',').map(x => x.split('~')[0]).filter(Boolean) : [];
    const max = sesIds.length >= 3 ? 2 : 3, monOk = !!(_('NET').me.ok), sonOk = !!(pp && pp.ok && la), trop = L.length + sesIds.length > 5;
    const lien = location.origin + location.pathname + '?h2=' + C.code;
    const statut = pp && D.pair && pp.hv == null ? (C.host ? 'Connexion de ton partenaire…' : 'Connexion à l’hôte…') : !pp || !D.pair ? (C.host ? 'En attente de ton partenaire…' : 'Connexion à l’hôte…') : !la ? `${autre} se reconnecte…` : sonOk ? `${autre} : prêt(e) ✓` : `${autre} choisit ses dragons…`;
    const coul = C.moi === 0 ? OR : VIOLET, coulA = C.moi === 0 ? VIOLET : OR;
    return `<section class="h2box">
      <div class="h2code">${C.host ? `<span>Code de la partie</span><b>${esc(C.code)}</b><button class="btn ghost" data-x="h2:inviter">Copier le lien</button>` : `<span>Partie ${de(autre || 'l’hôte')}</span><b>${esc(C.code)}</b>`}</div>
      ${S0().h2inv ? `<p class="sub">${esc(S0().h2inv)}</p>` : ''}
      <p class="h2stat${sonOk ? ' ok' : ''}">${statut}</p>
      <div class="h2eq"><div><b style="color:${coul}">Toi : ${C.moi === 0 ? 'Lieur du Haut' : 'Lieur du Bas'}</b> ${vignettes(L, coul)}</div>${sesIds.length ? `<div><b style="color:${coulA}">${autre}</b> ${vignettes(sesIds, coulA)}</div>` : ''}</div>
      <h3>Tes dragons : ${max === 3 ? '2 ou 3' : '2'} (5 en tout dans l’équipe)</h3>
      ${pick('data-h2p', L, max)}
      <div class="rowb">${monOk ? `<button class="btn ghost" data-x="h2:pasPret">Changer</button>` : `<button class="btn big" data-x="h2:ok"${L.length ? '' : ' disabled'}>Prêt</button>`}
       ${C.host ? `<button class="btn big" data-x="h2:go"${monOk && sonOk && !trop ? '' : ' disabled'}>Commencer le chapitre 1</button>` : `<span class="h2att">${monOk ? 'L’hôte lance le chapitre.' : ''}</span>`}
       ${trop ? '<span class="h2att">5 dragons au plus : l’un de vous en retire un.</span>' : ''}
       <label class="h2rv"><input type="checkbox" data-x="h2:revoir"${S0().h2revoir ? ' checked' : ''}> Revoir les cinématiques</label>
       <button class="btn ghost" data-x="h2:quitter">Quitter la partie</button></div>
      <p class="sub">Lien d’invitation : <code>${esc(lien)}</code></p></section>`;
  }
  /* ---------- commandes (data-x="h2:…") ---------- */
  function nom() { const i = document.getElementById('h2n'), SV = _('SV'); if (i) { const v = i.value.trim().slice(0, 16); if (v && v !== SV.name) { SV.name = v; _('save')() } } }
  function x(a, b) {
    const S = S0(), C = CC(), render = _('render');
    if (a !== 'revoir') { C.err = '' }
    if (a === 'creer') { nom(); if (!ouvert()) return render(); return Co().creer() }
    if (a === 'rejoindre') { nom(); const i = document.getElementById('h2c'); const code = (i ? i.value : S.h2code || ''); S.h2code = code; return Co().rejoindre(code) }
    if (a === 'seul') { if (!ouvert()) return render(); Co().seulDebut(); return render() }
    if (a === 'ecran') { S.screen = 'h2'; if (_('G')) return _('leave')('h2'); return render() }   // fin de combat lue : retour à l'écran du mode, sans quitter la partie
    if (a === 'annuler' || a === 'quitter') { Co().quitter(true); C.msg = ''; S.h2inv = ''; if (_('G')) return _('leave')('h2'); S.screen = 'h2'; return render() }
    if (a === 'ok') { Co().set({ fx: fiches(C.moi), ok: 1 }); return render() }
    if (a === 'pasPret') { Co().set({ ok: 0 }); return render() }
    if (a === 'go') {
      if (C.solo) { if (!eqSolo().length) return render(); C.eq = ''; return Co().commencer(1) }
      return Co().commencer(1);
    }
    if (a === 'pret') return Co().pret();
    if (a === 'seulfin') return Co().finirSeul();
    if (a === 'revoir') { S.h2revoir = !S.h2revoir; return render() }
    if (a === 'revoirsc') { const e = C.et; if (e && e.t === 's') { C.fait[e.n] = 0; Co().lancer && Co().lancer() } return render() }
    if (a === 'inviter') {
      const u = location.origin + location.pathname + '?h2=' + C.code, ok = () => { S.h2inv = 'Lien copié : colle-le dans un message.'; render() };
      if (navigator.share) navigator.share({ title: 'Arène des Dragons — Histoire à deux', text: 'Rejoins mon Histoire à deux, code ' + C.code, url: u }).catch(() => { });
      else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(ok, () => { S.h2inv = u; render() }); else { S.h2inv = u; render() }
      return;
    }
    return render();
  }
  /* choix d'un dragon dans l'écran (data-h2p) */
  function choisir(id) {
    const C = CC(); if (!C.solo && _('NET').me.ok) return;
    const h = mem(), L = (C.solo ? eqSolo() : eqNet()).slice(), i = L.indexOf(id);
    const pp = C.pp, ses = pp && pp.fx ? String(pp.fx).split(',').length : 0, max = C.solo ? 3 : ses >= 3 ? 2 : 3;
    if (i >= 0) L.splice(i, 1); else if (L.length < max) L.push(id); else L[L.length - 1] = id;
    if (C.solo) h.eqs = L; else h.eq = L; _('save')();
    if (!C.solo) Co().set({ fx: fiches(C.moi), ok: 0 });
    _('render')();
  }

  /* ---------- combat : bandeau, Auto, attente, bordures ---------- */
  function decoreCombat(h, G) {
    const C = CC(), u = G.active, x = G.h2, n = x.noms || [];
    const nb = CH[x.ch - 1].combats.length, court = _('SHORT')(), ph = G.waves && G.waves.length > 1 ? (court ? ` · P${G.wave + 1}/${G.waves.length}` : ` · phase ${G.wave + 1}/${G.waves.length}`) : '';
    h = h.replace(/<span class="phz">Phase \d+\/\d+<\/span>/, '');
    h = h.replace(/<span class="phz stgt">[^<]*<\/span>/, `<span class="phz stgt" title="Histoire à deux">${court ? `Ch.${x.ch} · ${x.cb}/${nb}` : `Ch. ${x.ch} · combat ${x.cb}/${nb}`}${ph}</span>`);
    if (u && !G.over) {
      const qui = u.team === 0 ? `Tour ${de(`<b style="color:${u.own === 1 ? VIOLET : OR}">${esc(n[u.own] || '')}</b>`)} : ` : '<b class="c1">Ennemi</b> : ';
      h = h.replace(/Au tour de <b class="c\d">[^<]*<\/b> · /, qui);
    }
    h = h.replace(/<button class="btn[^"]*" data-act="auto"[^>]*>[^<]*<\/button>/, `<button class="btn ${G.coop.auto ? '' : 'ghost'}" data-act="auto" title="L’ordinateur joue TES dragons (pas ceux de ton partenaire)">${_('SHORT')() ? 'Auto' : 'Auto : ' + (G.coop.auto ? 'activé' : 'désactivé')}</button>`);
    let hint = '';
    const pp = C.pp, D = window.Duel ? Duel.etat : {}, autre = pp && pp.n ? esc(pp.n) : 'ton partenaire';
    if (G.desync) hint = `Les deux écrans ne sont plus d’accord. <button class="btn" data-x="h2:seulfin">Finir seul</button>`;
    else if (u && !G.over && u.team === 0 && !C.solo && u.own !== C.moi && !C.seul) hint = (D.pair && !D.la) ? `${autre} se reconnecte… On attend son retour.` : `Tour ${de(autre)} : on attend son choix…`;
    else if (u && !G.over && u.team === 0 && C.seul && !C.solo && u.own !== C.moi) hint = 'Ton partenaire est parti : ses dragons jouent en Auto.';
    else if (u && !G.over && u.team === 1 && G.waitNet) hint = 'L’ennemi joue…';
    // attente du réseau trop longue (partenaire en veille, liaison perdue) : on peut finir seul
    // (pendant le tour normal du partenaire, qui peut réfléchir : 90 s ; liaison qui flanche ou ennemi attendu de l'hôte : 30 s)
    const lim = u && u.team === 0 && !(D.pair && !D.la) ? 90000 : 30000;
    if (hint && !G.desync && G.waitNet && !G.over && C.on && !C.seul && G.h2wT && Date.now() - G.h2wT > lim) hint += ` <button class="btn ghost" data-x="h2:seulfin">Finir seul</button>`;
    if (hint) h = h.replace(/<p class="hint">[\s\S]*?<\/p>/, `<p class="hint">${hint}</p>`);
    if (C.msg && C.seul && !G.over) h = h.replace('<ol class="logbox">', `<p class="h2bandeau">${esc(C.msg)}</p><ol class="logbox">`);
    return h;
  }
  function apres() {
    try {
      const S = S0(), app = _('app'); if (!app) return;
      if (S.screen === 'battle') {
        const G = enH2(); if (!G) return;
        G.units.forEach(u => { if (u.team !== 0 || u.own == null) return; const el = app.querySelector(`.lb[data-uid="${u.uid}"]`); if (el) el.classList.add('h2o' + u.own) });
        return;
      }
      if (S.screen === 'home' && (ouvert() || ((_('SV').h2 || {}).w || {})['1.1']) && !app.querySelector('.h2home')) {
        const flat = app.querySelector('.menu [data-go="camp"]');
        if (flat) flat.insertAdjacentHTML('afterend', `<button class="mbtn h2home" data-go="h2"><b>Histoire à deux</b><span>La Voleuse de Voix · à deux ou seul</span></button>`);
        else if (app.querySelector('.qg-wrap')) app.insertAdjacentHTML('beforeend', `<button class="h2home h2flot" data-go="h2"><b>Histoire à deux</b><small>La Voleuse de Voix</small></button>`);
      }
    } catch (e) { console.warn('Histoire2 :', e) }
  }

  const CSS = `
.h2pg{max-width:1060px;margin:0 auto;padding:0 14px 40px}
.h2tete h2{margin:6px 0 2px;font:400 clamp(26px,4.4vw,40px)/1.1 Anton,Impact,sans-serif;color:${OR};letter-spacing:.02em}
.h2msg{background:rgba(255,120,90,.13);border:1px solid rgba(255,140,110,.5);border-radius:10px;padding:8px 12px;margin:8px 0;font-weight:700}
.h2box{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:12px 16px;margin:10px 0}
.h2box h3{margin:6px 0}
.h2chs{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:10px 0}
.h2ch{display:flex;flex-direction:column;gap:2px;border-radius:12px;padding:8px 10px;border:1px solid rgba(255,209,102,.5);background:linear-gradient(160deg,rgba(255,209,102,.14),rgba(180,140,255,.1))}
.h2ch b{color:${OR}}.h2ch small{opacity:.8}.h2ch.lock{opacity:.5;border-color:rgba(255,255,255,.15);background:rgba(255,255,255,.03)}.h2ch.lock b{color:#ddd}
.h2cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin-top:8px}
.h2col{display:flex;flex-direction:column;gap:6px;align-items:flex-start;background:rgba(0,0,0,.18);border-radius:12px;padding:10px 12px}
.h2col h3{margin:0}.h2col .sub{margin:0}.h2lock{opacity:.75}
.h2l{display:flex;align-items:center;gap:8px;font-weight:700}
.h2in{font:inherit;font-weight:700;background:rgba(0,0,0,.35);color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:10px;padding:8px 10px;min-height:40px;max-width:220px}
.h2in.code{text-transform:uppercase;letter-spacing:.25em;width:130px}
.h2row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.h2code{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.h2code b{font:400 34px/1 Anton,Impact,sans-serif;letter-spacing:.18em;color:${OR}}
.h2stat{font-weight:800}.h2stat.ok{color:#7cf2a3}.h2ok{color:#7cf2a3;font-weight:800}.h2att{font-weight:700;opacity:.9}
.h2eq{display:flex;flex-direction:column;gap:6px;margin:6px 0}.h2eq>div{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.h2v{display:inline-flex;align-items:center;gap:4px;border:2px solid var(--o);border-radius:10px;padding:2px 6px 2px 2px;background:rgba(0,0,0,.25)}
.h2v .por,.h2v img{width:34px;height:34px}.h2v small{font-weight:700}
.h2rv{display:inline-flex;align-items:center;gap:6px;font-size:14px;opacity:.9}
.h2box code{font-size:12px;word-break:break-all;opacity:.8}
.lb.h2o0::before,.lb.h2o1::before{content:'';position:absolute;left:-2px;top:3px;bottom:3px;width:5px;border-radius:3px;background:${OR};box-shadow:0 0 6px ${OR};pointer-events:none}
.lb.h2o1::before{background:${VIOLET};box-shadow:0 0 6px ${VIOLET}}
.h2bandeau{position:fixed;left:50%;top:58px;transform:translateX(-50%);z-index:30;background:rgba(40,20,70,.92);border:1px solid ${VIOLET};border-radius:999px;padding:4px 14px;font-weight:700;font-size:13px;pointer-events:none;max-width:92vw;text-align:center}
.h2flot{position:fixed;z-index:6;left:max(12px,var(--sl,0px));top:calc(64px + env(safe-area-inset-top,0px));display:flex;flex-direction:column;align-items:flex-start;gap:1px;
 font:inherit;color:#fff;cursor:pointer;border-radius:14px;padding:8px 14px;border:2px solid ${OR};background:linear-gradient(135deg,rgba(90,60,10,.9),rgba(60,30,110,.9));box-shadow:0 0 16px rgba(255,209,102,.45)}
.h2flot b{font:400 18px/1.1 Anton,Impact,sans-serif;letter-spacing:.03em;color:${OR}}.h2flot small{font-size:12px;opacity:.9}
html.short .h2flot{top:calc(50px + env(safe-area-inset-top,0px));padding:5px 10px}html.short .h2flot b{font-size:15px}html.short .h2flot small{display:none}
.hs.h2-pancarte .hs-carte h2{transform:rotate(-3deg);background:#d9b77c;-webkit-background-clip:border-box;background-clip:border-box;color:#2b1a08;-webkit-text-fill-color:#2b1a08;filter:none;
 font-family:'Segoe Print','Bradley Hand','Comic Sans MS',cursive;padding:.55em 1.1em;border-radius:6px;box-shadow:0 10px 30px rgba(0,0,0,.6),inset 0 0 0 3px #8a6a3a;letter-spacing:.02em;max-width:88vw;animation:none}
.hs.h2-pancarte .hs-carte p{font-style:italic;color:#e8d8b8}
/* téléphone couché (correction 2) : l'écran du mode tient sans défiler jusqu'aux boutons Créer / Rejoindre / Jouer seul */
html.short .h2pg{padding-bottom:10px}
html.short .h2tete h2{font-size:20px;margin:0}
html.short .h2tete .sub{display:none}
html.short .h2msg{padding:4px 10px;margin:4px 0;font-size:13px}
html.short .h2chs{display:flex;overflow-x:auto;gap:6px;margin:4px 0;scrollbar-width:none}
html.short .h2ch{flex:none;flex-direction:row;align-items:baseline;gap:6px;padding:3px 8px;border-radius:8px;font-size:12px}
html.short .h2ch.lock span{display:none}
html.short .h2ch small{font-size:11px}
html.short .h2box{padding:6px 10px;margin:4px 0}
html.short .h2box>.h2l .h2in{min-height:30px;padding:3px 8px}
html.short .h2cols{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:4px}
html.short .h2col{padding:6px 8px;gap:4px}
html.short .h2col h3{font-size:15px}
html.short .h2col .sub{font-size:11.5px;line-height:1.25}
html.short .h2col .btn{min-height:36px;padding:5px 14px}
html.short .h2in.code{width:92px;min-height:36px;padding:4px 8px;letter-spacing:.15em}
html.short .h2row{gap:6px}`;

  /* ---------- Chroniques ---------- */
  function chroniques() {
    try {
      if (!window.Histoire || !Histoire.ajouter || !window.H2Scenes) return;
      const SV = _('SV'), t = (SV.team || []).filter(id => SV.owned[id]), ctx = { A: t[0], B: t[1] || t[0], lieur: SV.name || 'Lieur', lieur2: LIEUR2, moi: 0, solo: true };
      const scenes = {}; ['h2_c1_debut', 'h2_c1_fin'].forEach(id => { const s = H2Scenes[id](ctx); scenes[id] = { titre: s.titre, musique: s.musique, plans: s.plans } });
      Histoire.ajouter({ scenes, pages: [{ id: 'h2-voleuse', titre: 'La Voleuse de Voix', debloque: 'manuel',
        texte: 'Sourdine, une ombre qui ne supporte plus le bruit, vole les voix : celle de Clairon d’abord, le soir où deux Lieurs entrent ensemble dans l’Arène. Le Sceau s’est tu. Pour le faire sonner de nouveau, il faut deux voix qui jouent ensemble.' }] });
    } catch (e) { console.warn('Histoire2 (Chroniques) :', e) }
  }

  /* ---------- branchement (eval d'index.html) ---------- */
  function init(ev) {
    EV = ev;
    if (!document.getElementById('h2-css')) { const s = document.createElement('style'); s.id = 'h2-css'; s.textContent = CSS; document.head.appendChild(s) }
    if (window.Coop) Coop.init(ev);
    const w = (n, f) => { const o = ev(n); ev('f=>{' + n + '=f}')(f(o)); };
    w('mkUnit', mk0 => function (x, team, slot) {
      const u = mk0(x, team, slot);
      if (x && x.h2) { const q = x.h2; if (q.own != null) u.own = q.own; if (q.T) u.h2T = q.T; if (q.role) u.h2role = q.role; if (q.b) u.h2boss = q.b; if (q.nom) u.tpl = Object.assign(Object.create(u.tpl), { name: q.nom }) }
      return u;
    });
    w('aiTurn', ai0 => function (u) {
      const G = enH2(); if (!G) return ai0(u);
      if (G.over || G.active !== u) return;
      if (Co().attend(u)) { G.busy = true; G.waitNet = true; G.h2wT = Date.now(); _('render')(); return Co().pump() }
      if (u.team === 0 && !isAI(u)) { G.busy = false; G.sel = null; _('autoTarget')(u); return _('render')() }
      iaJoue(u);
    });
    w('doAct', da0 => function (k, t) {
      const G = enH2(); if (!G) return da0(k, t);
      const u = G.active; if (!u || G.over || Co().attend(u) || isAI(u)) return;
      if (window.Jauge && Jauge.choix(k, t)) return;
      Co().publie(u, k, t, true); _('use')(k, t);
    });
    w('use', use0 => function (k, t) { const G = enH2(); if (G) G.h2last = { u: G.active, k, t }; return use0(k, t) });
    w('endTurn', et0 => function (u) { if (enH2()) { try { apresAction(u) } catch (e) { console.warn('Histoire2 :', e) } } return et0(u) });
    w('finish2', f0 => function () { const G = enH2(); if (G) { if (G.winner === 0) try { _('qct')('win') } catch (e) { } return fin(G.winner === 0) } return f0() });
    w('endBox2', b0 => function () { return enH2() ? finBox() : b0() });
    w('endBox', e0 => function () {
      let h = e0(); const G = enH2(); if (!G) return h;
      h = h.replace(/Épreuve · mission \d+/, `Histoire à deux · chapitre ${G.h2.ch} · combat ${G.h2.cb}/${CH[G.h2.ch - 1].combats.length}`);
      // butin.js fige la fenêtre de fin au 1er affichage (boutons compris) : on remet à jour la rangée de boutons
      // (partenaire prêt, attente, invité revenu pendant que l'hôte joue déjà l'étape suivante…)
      try {
        const f = finBox(), i = f.lastIndexOf('<div class="rowb">'), cur = i < 0 ? '' : f.slice(i, f.indexOf('</div>', i) + 6);
        if (G.h2act == null) G.h2act = cur;
        else if (cur && cur !== G.h2act && h.indexOf(G.h2act) >= 0) h = h.replace(G.h2act, () => cur);
      } catch (e) { console.warn('Histoire2 :', e) }
      return h;
    });
    w('vBattle', v0 => function () { let h = v0(); const G = enH2(); if (G) { try { h = decoreCombat(h, G) } catch (e) { console.warn('Histoire2 :', e) } } return h });
    w('leave', l0 => function (to) {
      const G = _('G'), S = S0();
      if (G && G.kind === 'h2' && to !== 'battle') {
        if (to === 'camp') to = 'h2';
        if (!G.over) Co().quitter(true);       // abandon en plein combat : le partenaire finit seul
      }
      if ((to === 'pvp' || to === 'duel') && S.h2net) Co().quitter(true);
      return l0(to);
    });
    w('X', x0 => function (v) { if (typeof v === 'string' && v.slice(0, 3) === 'h2:') { const p = v.split(':'); return x(p[1], p[2]) } return x0(v) });
    w('pvpJoin', pj0 => function (code, host, f) { if (S0().h2net) return Co().join(code, host, f); return pj0(code, host, f) });
    w('netChanged', nc0 => function () {
      const S = S0();
      if (S.h2net) { try { Co().change() } catch (e) { console.warn('Coop :', e) } return }
      // arène : un code d'Histoire à deux est refusé tout de suite
      const P = S.pvp, d = window.Duel ? Duel.etat : null;
      if (P && P.state === 'wait' && d && d.pair && d.pair.mo === 'h2') { try { Duel.quitter() } catch (e) { } S.pvp = null; S.toast = 'Ce code est une Histoire à deux : ouvre « Histoire à deux » pour le rejoindre.'; if (S.screen === 'pvp') _('render')(); return }
      return nc0();
    });
    const D2 = window.Dragons2;
    if (D2) {
      const tr0 = D2.tour, la0 = D2.lance, pa0 = D2.partage;
      D2.tour = function (u) { if (enH2()) { try { tour(u) } catch (e) { console.warn('Histoire2 :', e) } } return tr0.apply(this, arguments) };
      D2.lance = function (u, k) { const G = enH2(); if (G) G.h2pris = {}; return la0.apply(this, arguments) };
      D2.partage = function (u, t, d) { return partage(pa0, this, u, t, d) };
    }
    document.addEventListener('click', e => {
      const b = e.target && e.target.closest && e.target.closest('[data-h2p]'); if (!b || b.disabled) return;
      e.preventDefault(); e.stopPropagation(); try { _('sfx')('ui') } catch (er) { } choisir(b.dataset.h2p);
    }, true);
    document.addEventListener('input', e => { const t = e.target; if (t && t.id === 'h2c') { const v = t.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5); S0().h2code = v; if (t.value !== v) t.value = v } }, true);
    // pancartes de Clairon : classe posée sur #hs pendant le plan
    setInterval(() => { const H = window.Histoire && Histoire._H, el = document.getElementById('hs'); if (!el || !H) return; const p = H.on && H.sc && H.sc.plans && H.sc.plans[H.i]; el.classList.toggle('h2-pancarte', !!(p && p.pancarte)) }, 120);
    // lien d'invitation ?h2=CODE : écran du mode, code prêt à rejoindre (permis à tout niveau)
    try { const q = (new URLSearchParams(location.search).get('h2') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5); if (q.length === 5) { const S = S0(); S.h2code = q; S.screen = 'h2' } } catch (e) { }
    if (_('SV').h2) { try { setTimeout(() => _('b3Pre')('mob'), 3000) } catch (e) { } }
    chroniques();
  }

  window.Histoire2 = { init, vue, x, apres, auto, isAI, iaJoue, fiches, lit, reglage, lireDx, dxMoi, etapeSuivante, scene, combat, fin, finBox, empreinte,
    H2V, K, CH, get _ev() { return EV } };
})();
