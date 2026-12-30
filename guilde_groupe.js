/* Arène des Dragons — Guilde en direct : liaison, membres en ligne, groupes de 1 à 5, invitations (window.Groupe).
   Une seule liaison par joueur (serveur : /api/guilde/direct, voir serveur/PROTOCOLE.md), ouverte sur tous les écrans dès que le
   compte est connecté et membre d'une guilde. Ce fichier ne calcule aucun combat : il tient le groupe, publie ce que je suis
   (« présence ») et transporte la liste numérotée des coups. Le combat lui-même est dans guilde.js.

   Clés de présence (8 lettres au plus) : fx mes dragons, ok = prêt pour (mode, cible, n° de combat), r empreinte des règles,
   xh page cachée, cr n° du combat où je suis, sp vitesse (celui qui mène), rq « j'ai besoin de l'état du combat », sn l'état envoyé,
   dx fin de la bataille du Raid, fi combat fini chez moi, ab combat abandonné, so je joue un Raid seul. */
(function () {
  'use strict';
  let EV = null;
  const _ = c => EV(c);

  /* dragons par joueur, chef servi en premier, puis les autres par place */
  const QUOTA = {
    camp: { 2: [3, 2], 3: [2, 2, 1], 4: [2, 1, 1, 1], 5: [1, 1, 1, 1, 1] },
    raid: { 1: [5], 2: [5, 5], 3: [4, 3, 3], 4: [3, 3, 2, 2], 5: [2, 2, 2, 2, 2] }
  };
  /* butin de groupe, selon le nombre de joueurs au départ */
  const BONUS = { 1: 1, 2: 1.3, 3: 1.35, 4: 1.4, 5: 1.45 };
  const MAX = 5;
  const DELAI = { ping: 25000, absent: 6000, cache: 10000, depart: 25000, veille: 300000, err: 7000 };   // ms ; window.__groupe = {…} pour les essais

  const L = {                    // la liaison
    ws: null, lien: 'non', cle: '', url: '', connu: 0, essai: 0, apres: 0, t0: 0, ping: 0, moi: '', max: MAX,
    bloc: '', blocT: 0, err: '', errT: 0, coupe: 0, vers: 0, k: undefined, invite: ''
  };
  const D = { hall: [], inv: [], g: null, p: {}, c: null, laT: {}, xhT: {}, moiP: {} };   // hall, invitations, groupe, présences, combat
  let ban = null, banSig = '', maintenant = () => Date.now();

  const nomNet = s => (window.nomNet ? window.nomNet(s) : String(s || '').replace(/[<>]/g, '').slice(0, 16));
  const esc = s => _('esc')(s);
  const ent = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : (d === undefined ? a : d) };
  const memeNom = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();
  const Gu = () => window.Guilde || {};

  /* ==================== liaison ==================== */
  function jeton() {
    try {
      if (!window.Compte || !Compte.enLigne()) return null;
      const s = JSON.parse(localStorage.getItem('arene-compte-session')); if (!s || !s.n) return null;
      const en = (JSON.parse(localStorage.getItem('arene-compte:' + s.n)) || {}).en;
      if (!en || !en.j || !/^https?:\/\//.test(en.o || '')) return null;
      return { o: en.o.replace(/\/+$/, ''), j: en.j, n: s.n };
    } catch (e) { return null }
  }
  function dit(o) {
    if (!L.ws || L.ws.readyState !== 1 || L.lien !== 'ok') return false;
    try { L.ws.send(JSON.stringify(o)); return true } catch (e) { return false }
  }
  function erreur(t) { L.err = String(t || '').slice(0, 160); L.errT = maintenant(); maj() }
  function plusTard(ms) { L.apres = maintenant() + ms }
  function raccroche(ms) {      // coupure : la même place attend 10 minutes sur le serveur
    L.essai = Math.min(6, L.essai + 1); plusTard(ms != null ? ms : Math.min(30000, 500 * Math.pow(2, L.essai)));
  }
  function ferme(code) {
    const w = L.ws; L.ws = null; if (w) { w.onclose = w.onmessage = w.onerror = w.onopen = null; try { w.close(code || 1000) } catch (e) { } }
  }
  const chat = (f, a) => { try { const G = window.GuildeChat; return !!(G && G[f](a)) } catch (e) { console.error('GuildeChat.' + f, e); return false } };
  function oublie() {           // autre compte, plus de guilde : plus rien ne vaut
    ferme(); D.hall = []; D.inv = []; sorti(); L.lien = 'non'; L.essai = 0; L.apres = 0; L.connu = 0; L.bloc = ''; L.moi = ''; L.k = undefined; D.moiP = {}; chat('lien', 'oubli');
  }
  function sorti() {
    const c = D.c; D.g = null; D.p = {}; D.laT = {}; D.xhT = {}; D.c = null; L.k = undefined;
    if (c && !c.fini) { c.mort = 1; jeu('_coupe', c) }
  }
  function jeu(f) { try { const G = Gu(); if (typeof G[f] === 'function') return G[f].apply(G, [].slice.call(arguments, 1)) } catch (e) { console.error('Groupe.' + f, e) } }

  function ouvre(j) {
    L.lien = 'connexion'; L.url = j.o; L.t0 = maintenant();
    if (!L.connu) {             // le serveur a-t-il cette fonction ? (une demande, une fois)
      const cle = L.cle;
      fetch(j.o + '/api/guilde/direct', { cache: 'no-store' }).then(r => {
        if (L.cle !== cle) return;
        if (r.status === 404 || r.status === 405) { L.lien = 'absent'; plusTard(600000); return maj() }
        if (!r.ok) throw 0;
        L.connu = 1; ouvre(j);
      }).catch(() => { if (L.cle === cle) { L.lien = 'non'; raccroche(); maj() } });
      plusTard(20000); return maj();
    }
    let w; try { w = new WebSocket(j.o.replace(/^http/, 'ws') + '/api/guilde/direct') } catch (e) { L.lien = 'non'; return raccroche() }
    ferme(); L.ws = w; plusTard(20000);
    w.onopen = () => {
      let niv = 0; try { niv = Compte.niveau(_('SV').cx).n } catch (e) { }
      const b = { t: 'bonjour', jeton: j.j, v: _('PVPV'), niv: ent(niv, 1, 100) }; if (L.k) b.k = L.k; if (window.GuildeChat) b.chat = 1;
      try { w.send(JSON.stringify(b)) } catch (e) { }
    };
    w.onmessage = e => { if (L.ws !== w) return; let m; try { m = JSON.parse(e.data) } catch (x) { return } if (m && typeof m === 'object') try { recoit(m, w) } catch (x) { console.error('Groupe', m.t, x) } };
    w.onerror = () => { };
    w.onclose = e => {
      if (L.ws !== w) return; L.ws = null; const c = e.code; if (L.lien === 'ok') L.coupe = maintenant();
      L.lien = 'non';
      if (c === 4401 || c === 4403 || c === 4400) { L.bloc = 'session'; L.blocT = maintenant(); if (c === 4401) erreur('Ta session a expiré : reconnecte-toi à ton compte.') }
      else if (c === 4404) { L.bloc = 'guilde'; L.blocT = maintenant(); D.hall = []; D.inv = []; sorti() }
      else if (c === 4409) { L.bloc = 'ailleurs'; L.blocT = maintenant() }
      else raccroche(c === 4429 ? 60000 : null);
      chat('lien', c === 4404 ? 'guilde' : 'non'); maj();
    };
    maj();
  }

  /* ==================== messages reçus ==================== */
  function recoit(m, w) {
    const t = m.t;
    if (t === 'echo') { try { w.send('{"t":"echo"}') } catch (e) { } return }
    if (t === 'pong') return;
    if (t === 'bienvenue') {
      L.lien = 'ok'; L.essai = 0; L.coupe = 0; L.ping = maintenant(); L.moi = nomNet(m.n); L.max = ent(m.max, 1, 10, MAX); L.bloc = '';
      if (!m.groupe) sorti();
      chat('lien', 'ok'); occupeDit = null; return maj();
    }
    if (t === 'hall') { D.hall = (Array.isArray(m.m) ? m.m : []).slice(0, 60); return maj() }
    if (t === 'inv') {
      const n = maintenant();
      D.inv = (Array.isArray(m.l) ? m.l : []).slice(0, 8).map(v => ({ id: String(v.id || '').slice(0, 40), de: nomNet(v.de), mode: v.mode === 'raid' ? 'raid' : 'camp', cible: cible(v.mode, v.cible), nb: ent(v.nb, 1, 10), fin: n + ent(v.r, 0, 600) * 1000 }));
      return maj();
    }
    if (/^(chat|ecrit)/.test(t) && chat('recoit', m)) return;
    if (t === 'groupe' || t === 'g') return groupe(m, t === 'groupe');
    if (t === 'p') { presence(ent(m.i, 0, 99), m.p); return }
    if (t === 'sorti') {
      const dit = m.code; sorti();
      if (dit === 'exclu' || dit === 'version' || dit === 'ferme' || dit === 'guilde') erreur(m.erreur || 'Tu n’es plus dans ce groupe.');
      return maj();
    }
    if (t === 'combat') {
      const g = D.g; if (!g) return;
      if (m.on) { g.cb = 1; g.run = ent(m.run, 0, 1e9); combat(g.run, m.d, m.js, 0) }
      else { g.cb = 0; if (D.c && D.c.run === m.run) D.c.fini = 1 }
      return maj();
    }
    if (t === 'aj' || t === 'aj_ok' || t === 'aj_ko') return coups(m);
    if (t === 'err') {
      if (m.sur === 'combat' || m.sur === 'aj') L.lance = 0;
      if (m.sur !== 'etat' && m.sur !== 'occupe' && m.sur !== 'p') erreur(m.erreur || 'Le serveur a refusé.');
      return;
    }
    if (t === 'fin' && m.erreur && m.code !== 'ailleurs') erreur(m.erreur);
  }
  function cible(mode, c) {
    c = c && typeof c === 'object' ? c : {};
    if (mode !== 'raid') return { etape: ent(c.etape, 1, 999) };
    const R = Gu().RAIDS || [], T = Gu().TIERS || [], i = typeof c.raid === 'string' && !/^\d+$/.test(c.raid) ? Math.max(0, R.findIndex(r => r.id === c.raid)) : ent(c.raid, 0, Math.max(0, R.length - 1));
    return { raid: i, tier: ent(c.tier, 0, Math.max(0, T.length - 1)) };
  }
  function groupe(m, entier) {
    const av = D.g, neuf = !av || av.id !== m.id; if (!entier && neuf) return;
    const n = maintenant(), g = { id: String(m.id), code: String(m.c || '').replace(/[^A-Z]/gi, '').slice(0, 8), mode: m.mode === 'raid' ? 'raid' : 'camp', cible: cible(m.mode, m.cible), chef: ent(m.chef, 0, 99), max: ent(m.max, 1, 10, MAX), cb: m.cb ? 1 : 0, run: ent(m.run, 0, 1e9), inv: Array.isArray(m.inv) ? m.inv.slice(0, 30) : [] };
    g.moi = entier ? ent(m.moi, 0, 99) : av.moi;
    g.pl = (Array.isArray(m.pl) ? m.pl : []).slice(0, 10).map(o => ({ i: ent(o.i, 0, 99), n: nomNet(o.n), niv: ent(o.niv, 0, 100), la: o.la ? 1 : 0 })).sort((a, b) => a.i - b.i);
    if (neuf) { D.p = {}; D.laT = {}; D.xhT = {} }
    const la = {}; g.pl.forEach(o => {
      la[o.i] = 1; const q = av && !neuf && av.pl.find(z => z.i === o.i);
      if (q && q.n !== o.n) { delete D.p[o.i]; delete D.xhT[o.i] }
      if (o.la) delete D.laT[o.i]; else if (!D.laT[o.i]) D.laT[o.i] = n;
    });
    Object.keys(D.p).forEach(i => { if (!la[i]) delete D.p[i] });
    D.g = g;
    if (entier) {
      if (m.k) L.k = String(m.k);
      (m.pl || []).forEach(o => { if (o && o.i !== g.moi) { D.p[o.i] = {}; presence(o.i, o.p, 1) } });
      // ma présence : le serveur a peut-être gardé celle d'avant un rechargement
      const lui = ((m.pl || []).find(o => o && o.i === g.moi) || {}).p || {}, diff = {};
      if (!D.moiP.r) Object.assign(D.moiP, { r: empreinte(), fx: jeu('specs') || '' });
      D.moiP.xh = document.hidden ? 1 : undefined; if (neuf) ['ok', 'cr', 'ab', 'rq', 'sn', 'dx', 'fi', 'so', 'sp'].forEach(k => { delete D.moiP[k] });
      Object.keys(lui).forEach(k => { if (D.moiP[k] == null) diff[k] = null }); Object.keys(D.moiP).forEach(k => { if (D.moiP[k] != null && lui[k] !== D.moiP[k]) diff[k] = D.moiP[k] });
      if (Object.keys(diff).length) dit({ t: 'p', p: diff });
      if (neuf && lui.fi === g.run) { D.moiP.fi = g.run; if (diff.fi === null) dit({ t: 'p', p: { fi: g.run } }) }   // ce combat-là, je l'ai déjà fini
      if (g.run && m.d && (g.cb || (D.c && D.c.run === g.run))) {
        const j = m.li && m.li.j; const memo = D.c && D.c.run === g.run && !neuf;
        if (!memo) combat(g.run, m.d, m.js, neuf || !!(D.c && D.c.parti));   // page rechargée : on propose de reprendre sa place
        const c = D.c; if (c && c.run === g.run) { if (!g.cb) c.fini = 1; range(c, 0, j && j.e, j && j.i); renvoie(c); jeu('pump') }
      }
      if (neuf && L.vers) { L.vers = 0; jeu('_ouvre', g.mode) }
    }
    const ev = m.ev; if (ev && ev.k === 'refuse' && ev.n) erreur(nomNet(ev.n) + ' ne peut pas venir pour l’instant.');
    maj();
  }
  function presence(i, p, muet) {
    if (!p || typeof p !== 'object' || !D.g || i === D.g.moi) return; const q = D.p[i] = D.p[i] || {};
    for (const k in p) if (/^[A-Za-z0-9_]{1,8}$/.test(k)) { if (p[k] == null) delete q[k]; else if (typeof p[k] !== 'object') q[k] = typeof p[k] === 'string' ? p[k].slice(0, 8000) : p[k] }
    if (q.xh) { if (!D.xhT[i]) D.xhT[i] = maintenant() } else delete D.xhT[i];
    if (muet) return; if ('sn' in p || 'rq' in p || 'dx' in p || 'cr' in p || 'fi' in p) jeu('pump');
    if ('fx' in p || 'ok' in p || 'r' in p || 'so' in p || 'cr' in p) maj();
  }
  /* publie ce qui change dans ma présence (undefined ou null = efface) */
  function pose(o) {
    const d = {}; for (const k in o) { const v = o[k] == null ? undefined : o[k]; if (D.moiP[k] !== v) { if (v === undefined) delete D.moiP[k]; else D.moiP[k] = v; d[k] = v === undefined ? null : v } }
    if (D.g && Object.keys(d).length) dit({ t: 'p', p: d });
  }

  /* ==================== combat : transport de la liste des coups ==================== */
  function combat(run, d, js, revient) {
    if (D.c && (D.c.parti || D.c.seulA) && d && d.k === 'boss') revient = 1;      // j'avais quitté la bataille : on ne me tire pas de force devant le boss
    const c = { run, d: d && typeof d === 'object' ? d : {}, js: Array.isArray(js) ? js : [], L: [], I: [], att: null, moi: D.g.moi, t0: maintenant(), fini: 0, mort: 0 };
    D.c = c; L.lance = 0; jeu('_combat', c, revient);
  }
  function range(c, de, e, i) {
    if (!Array.isArray(e)) return; e.forEach((x, k) => { if (typeof x === 'string' && x.length <= 96) { c.L[de + k] = x; c.I[de + k] = parseInt(String(i || '')[k], 10) } });
    if (c.att && c.L[c.att.n] !== undefined) c.att = null;
  }
  function coups(m) {
    const c = D.c; if (!c || m.r !== c.run || m.l !== 'j') return;
    if (m.t === 'aj') { const n = ent(m.n, 0, 1e6); if (Array.isArray(m.e)) { const i = ent(m.i, 0, 9); range(c, n, m.e, m.e.map(() => i).join('')) } }
    else if (m.t === 'aj_ok') { const a = c.att; if (a && m.n > a.n) { c.att = null; c.L[a.n] = a.e; c.I[a.n] = c.moi } }
    else if (m.code === 'pris') { range(c, ent(m.de, 0, 1e6), m.e, m.i); c.att = null }
    else if (m.code === 'trou') return dit({ t: 'etat' });
    else if (m.code === 'vieux') { c.att = null; if (D.c === c) { c.mort = 1; jeu('_coupe', c) } }
    jeu('pump');
  }
  function renvoie(c) { const a = c && c.att; if (a) { a.t = maintenant(); dit({ t: 'aj', l: 'j', r: c.run, n: a.n, e: [a.e] }) } }
  function propose(c, n, e) {
    if (!c || c.mort || c.L[n] !== undefined || (c.att && c.att.n === n)) return;
    c.att = { n, e, t: 0 }; renvoie(c);
  }
  const nomPlace = i => { const o = D.g && D.g.pl.find(z => z.i === i); return o ? o.n : '' };
  /* un joueur suit-il vraiment ce combat ? (connecté, page visible, dans le combat) */
  function actif(i, c) {
    c = c || D.c; if (!c || !D.g) return false; const n = maintenant();
    if (i === D.g.moi) return !c.parti;
    const o = D.g.pl.find(z => z.i === i); if (!o) return false; const p = D.p[i] || {};
    if (!o.la) return n - (D.laT[i] || 0) < DELAI.absent && p.cr === c.run;
    if (D.xhT[i] && n - D.xhT[i] > DELAI.cache) return false;
    return p.cr === c.run || (p.cr == null && p.fi !== c.run && p.ab !== c.run && n - c.t0 < DELAI.depart);
  }
  /* celui qui joue les ennemis et les absents : le chef s'il suit, sinon la plus petite place qui suit */
  function meneur(c, sauf) {                      // sauf = la place qui tarde : c'est un autre écran qui joue ce tour
    if (!D.g) return -1; if (D.g.chef !== sauf && actif(D.g.chef, c)) return D.g.chef;
    const o = D.g.pl.find(z => z.i !== sauf && actif(z.i, c)); return o ? o.i : D.g.moi;
  }

  /* ==================== mes dragons, quotas, prêt ==================== */
  function quota(mode, n) { const q = (QUOTA[mode] || {})[n]; return q ? q.slice() : [] }
  function rangs(g) { const l = g.pl.map(o => o.i); return [g.chef].filter(i => l.includes(i)).concat(l.filter(i => i !== g.chef)) }
  function quotaDe(g, i) { const r = rangs(g), q = quota(g.mode, r.length); if (q.length) return q[r.indexOf(i)] | 0; return (quota(g.mode, g.mode === 'camp' ? 2 : 1)[0] | 0) || 5 }
  /* dragons d'un joueur (venus du réseau) : bornés comme en Arène */
  function lire(txt, max, place) {
    const byId = _('byId'), GM = _('GMAX'), ML = _('MAXLVL'), out = [], vu = {};
    const n = (v, a, b) => { v = +v; return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : a }, d = v => Math.round(v * 10) / 10;
    String(txt || '').slice(0, 2000).split(',').forEach(e => {
      const a = e.split('~'), id = a[0], c = /^[a-z0-9_]+$/i.test(id) ? byId(id) : null; if (!c || c.npc || c.mob || vu[id] || out.length >= max) return; vu[id] = 1;
      const g = { atk: d(n(a[3], 0, GM.atk)), hp: d(n(a[4], 0, GM.hp)), spd: d(n(a[5], 0, GM.spd)), def: d(n(a[6], 0, GM.def)) }, ms = String(a[7] || '1111');
      out.push({ id, l: Math.round(n(a[1], 1, ML)), s: Math.round(n(a[2], 0, 5)), g: g.atk || g.hp || g.spd || g.def ? g : 0, m: [0, 1, 2, 3].map(j => Math.round(n(ms[j], 1, 7))), k: place * 100 + out.length, gOwn: place });
    });
    return out;
  }
  const fxDe = i => (D.g && i === D.g.moi ? D.moiP.fx : (D.p[i] || {}).fx) || '';
  const jetonPret = g => g.mode + ':' + (g.mode === 'raid' ? g.cible.raid + '.' + g.cible.tier : g.cible.etape) + ':' + g.run;
  const pretDe = (g, i) => i === g.chef || (i === g.moi ? D.moiP.ok : (D.p[i] || {}).ok) === jetonPret(g);
  function empreinte() {
    try { let t = String(_('pvpR')()) + JSON.stringify([QUOTA, jeu('regles')]), h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36) } catch (e) { return '?' }
  }
  function lancable(g) {
    const n = g.pl.length, moi = D.moiP;
    if (g.cb) return 'Le combat est en cours.';
    if (g.mode === 'camp' && n < 2) return 'Il faut au moins 2 joueurs : invite un membre.';
    if (!quota(g.mode, n).length) return 'Trop de joueurs pour ce mode.';
    if (g.mode === 'camp') { const x = jeu('etapeMax') || 1; if (g.moi === g.chef && g.cible.etape > x) return 'Tu n’as pas encore ouvert cette étape.' }
    for (const o of g.pl) {
      if (o.i === g.moi) { if (!lire(moi.fx, 5, o.i).length) return 'Choisis au moins un dragon.'; continue }
      const p = D.p[o.i] || {};
      if (!o.la) return o.n + ' est déconnecté : attends son retour ou retire-le.';
      if (p.r && p.r !== moi.r) return o.n + ' n’a pas la même version du jeu : il doit recharger la page.';
      if (p.so) return o.n + ' finit un Raid seul.';
      if (!p.r || !lire(p.fx, 5, o.i).length) return o.n + ' choisit ses dragons.';
    }
    const a = g.pl.filter(o => !pretDe(g, o.i)); if (a.length) return a.length > 1 ? 'On attend ' + a.length + ' joueurs.' : a[0].i === g.moi ? 'Dis que tu es prêt.' : a[0].n + ' n’est pas encore prêt.';
    return '';
  }

  /* ==================== contrat lu par l'écran ==================== */
  function etat() {
    const n = maintenant(), g = D.g, inv = {};
    if (g) g.inv.forEach(v => { if (v && v.n) inv[nomNet(v.n).toLowerCase()] = v.e === 'refuse' ? 'refuse' : 'attente' });
    const e = {
      lien: L.lien, err: L.err && n - L.errT < DELAI.err ? L.err : L.bloc === 'ailleurs' ? 'Ton compte est ouvert sur une autre page : le groupe est là-bas.' : '',
      membres: D.hall.filter(m => m && !memeNom(m.n, L.moi)).map(m => { const nom = nomNet(m.n); return { nom, niveau: ent(m.niv, 0, 100), enLigne: !!m.o, occupe: m.e === 'combat' ? 'combat' : m.e === 'groupe' ? 'groupe' : '', invite: inv[nom.toLowerCase()] || '' } }),
      invitations: invitations().map(v => ({ id: v.id, de: v.de, mode: v.mode, cible: v.cible, nb: v.nb, reste: Math.max(0, Math.ceil((v.fin - n) / 1000)) })), groupe: null
    };
    if (g) {
      const pq = lancable(g);
      e.groupe = {
        id: g.id, code: g.code, mode: g.mode, chef: g.chef, moi: g.moi, max: g.max, cible: Object.assign({}, g.cible),
        joueurs: g.pl.map(o => { const q = quotaDe(g, o.i); return { place: o.i, nom: o.n, niveau: o.niv, la: !!o.la, pret: pretDe(g, o.i), quota: q, dragons: lire(fxDe(o.i), q, o.i).map(d => ({ id: d.id, l: d.l, s: d.s, m: d.m, g: d.g })) } }),
        peutLancer: g.moi === g.chef && !pq && L.lien === 'ok' && !L.lance, pourquoi: pq || (L.lien !== 'ok' ? 'Liaison coupée, on se reconnecte…' : g.moi !== g.chef ? 'Le chef peut lancer.' : ''), enCombat: !!g.cb || g.pl.some(o => (D.p[o.i] || {}).so)
      };
    }
    return e;
  }
  const invitations = () => { const n = maintenant(); return D.inv.filter(v => v.id && v.fin > n) };
  let majT = 0;
  function maj() { if (majT) return; majT = setTimeout(() => { majT = 0; try { bandeau() } catch (e) { console.error('Groupe.bandeau', e) } jeu('redessine'); chat('hall') }, 60) }

  /* ==================== boutons ==================== */
  function x(a, b) {
    const g = D.g, chef = g && g.moi === g.chef; L.err = '';
    if (a === 'gReprendre') { L.bloc = ''; L.essai = 0; L.apres = 0; vie(); return maj() }
    if (a === 'gCopier') { if (g) jeu('_copier', g.code); return }
    if (a === 'gDragons') return jeu('ouvrirEquipe');
    if (L.lien !== 'ok') return erreur(L.lien === 'absent' ? 'Les groupes ne sont pas encore ouverts sur le serveur.' : 'Pas de liaison avec la guilde pour l’instant.');
    if (a === 'gCreer') {
      const mode = b === 'raid' ? 'raid' : 'camp', c = jeu('_cible', mode);
      if (!g) return dit({ t: 'ouvrir', mode, cible: c }); if (g.mode === mode) return maj();
      if (g.cb) return erreur('Le groupe est au combat.'); return chef ? dit({ t: 'cible', mode, cible: c }) : erreur('C’est le chef du groupe qui choisit.');
    }
    if (a === 'gInviter') { if (g) return dit({ t: 'inviter', n: String(b).slice(0, 24) }); return erreur('Forme d’abord un groupe.') }
    if (a === 'gRejoindre') { L.vers = 1; D.inv = D.inv.filter(v => v.id !== b); dit({ t: 'accepter', id: b }); return maj() }
    if (a === 'gRefuser') { D.inv = D.inv.filter(v => v.id !== b); dit({ t: 'refuser', id: b }); return maj() }
    if (a === 'gCode') {
      const el = document.getElementById('gld-live-code'), c = String(b || (el && el.value) || '').toUpperCase().replace(/[^A-Z]/g, '');
      if (c.length !== 5) return erreur('Un code de groupe fait 5 lettres.'); L.vers = 1; return dit({ t: 'rejoindre', c });
    }
    if (!g) return;
    if (a === 'gQuitter') { dit({ t: 'quitter' }); sorti(); return maj() }
    if (a === 'gPret') { pose({ ok: pretDe(g, g.moi) ? null : jetonPret(g), fx: jeu('specs') || '' }); return maj() }
    if (!chef) return;
    if (a === 'gExclure') return dit({ t: 'exclure', i: ent(b, 0, 99) });
    if (a === 'gCible') { const s = String(b), r = s.indexOf('.') >= 0; return dit({ t: 'cible', mode: r ? 'raid' : 'camp', cible: cible(r ? 'raid' : 'camp', r ? { raid: +s.split('.')[0], tier: +s.split('.')[1] } : { etape: +s }) }) }
    if (a === 'gLancer') return lance();
  }
  /* le chef lance : les équipes, l'ordre et la graine partent dans d ; le combat ne commence qu'au message du serveur */
  function lance() {
    const g = D.g; pose({ fx: jeu('specs') || '' }); const pq = lancable(g); if (pq) return erreur(pq); if (L.lance) return;
    if (g.mode === 'raid' && g.pl.length === 1) return jeu('_raidSeul', g.cible);
    const o = rangs(g), d = { k: g.mode, s: (Math.random() * 1e9) | 0, o: o.join('.') };
    if (g.mode === 'raid') { d.ri = g.cible.raid; d.ti = g.cible.tier } else d.et = g.cible.etape;
    o.forEach(i => { d['f' + i] = String(fxDe(i)).split(',').slice(0, quotaDe(g, i)).join(',') });
    L.lance = maintenant(); dit({ t: 'combat', on: 1, d, pl: g.pl.map(z => z.i) }); maj();
  }
  function phase(c, d) { if (D.g && D.c === c && D.g.moi === D.g.chef && !c.suite) { c.suite = 1; dit({ t: 'combat', on: 1, d }) } }
  function finit(c) { if (D.g && D.c === c && D.g.moi === D.g.chef && D.g.cb && !c.clos) { c.clos = 1; dit({ t: 'combat', on: 0 }) } }

  /* ==================== bandeau posé par-dessus le jeu (invitations, retour au combat) ==================== */
  function calme() {
    try {
      const S = _('S'), G = _('G');
      if (!S || document.getElementById('ad-boot') || document.getElementById('onb-timecard') || document.hidden) return false;
      if (S.screen === 'open' && !(S.open && S.open.done)) return false;
      if (document.querySelector('#abyss-opening,dialog[open],.cp-confirm')) return false;
      if (G && S.screen === 'battle' && !G.over && (G.mode === 'pvp' || G.mode === 'rank' || G.kind === 'h2' || G.kind === 'raid' || G.kind === 'gcamp' || G.kind === 'prologue' || G.kind === 'arena5')) return false;
      if (window.CineAAA && CineAAA.isActive && CineAAA.isActive()) return false;
      if (window.Histoire && Histoire.actif && Histoire.actif()) return false;
      if (window.VolcanCine && VolcanCine.isPlaying && VolcanCine.isPlaying()) return false;
      if (window.Scellement && Scellement.actif) return false;
      if (window.Guerre && Guerre.actif && Guerre.actif()) return false;
      return true;
    } catch (e) { return false }
  }
  function texteCible(v) {
    try {
      if (v.mode === 'raid') { const r = Gu().RAIDS[v.cible.raid], t = Gu().TIERS[v.cible.tier]; return 'Raid : ' + r.name + ', ' + String(t.name) }
      return 'Campagne, étape ' + v.cible.etape;
    } catch (e) { return v.mode === 'raid' ? 'Raid' : 'Campagne' }
  }
  function bandeau() {
    let h = '', sig = '', reste = 0; const c = D.c, S = _('S');
    if (calme()) {
      const v = invitations()[0], ici = v && S.screen === 'guilde' && document.querySelector('.ge-inv');
      if (D.g && D.g.cb && c && !c.mort && !c.fini && c.parti && D.moiP.fi !== c.run && !jeu('_paye', c)) {
        sig = 'ret' + c.run; h = `<div><b>Ton groupe est au combat</b><small>Reviens avant la fin pour avoir ton butin.</small></div><button class="btn" data-g="gRetour">Reprendre ma place</button>`;
      } else if (v && !ici) {
        reste = Math.ceil((v.fin - maintenant()) / 1000); const G = _('G'), enc = G && !G.over && S.screen === 'battle';
        sig = v.id + (enc ? 'c' : '') + v.nb;
        h = `<div><b>${esc(v.de)} t’invite</b><small>${esc(texteCible(v))}${enc ? ' · ton combat s’arrêtera' : v.nb > 1 ? ' · ' + v.nb + ' joueurs' : ''}</small></div><button class="btn" data-g="gRejoindre" data-b="${esc(v.id)}">Rejoindre la partie</button><button class="btn ghost" data-g="gRefuser" data-b="${esc(v.id)}">Plus tard <i>${reste}</i></button>`;
      } else if (L.bloc === 'ailleurs' && S.screen === 'guilde') {
        sig = 'ail'; h = '<div><b>Ton compte est ouvert ailleurs</b><small>Un seul écran à la fois pour les groupes.</small></div><button class="btn" data-g="gReprendre">Reprendre ici</button>';
      }
    }
    if (!h) { banSig = ''; if (ban) { ban.classList.remove('la'); ban.innerHTML = '' } return }
    if (!ban) {
      ban = document.createElement('div'); ban.id = 'grp-ban'; ban.setAttribute('role', 'status'); document.body.appendChild(ban); { const i = new Image(); i.fetchPriority = 'high'; i.src = 'img/guilde/carte.webp' }
      ban.addEventListener('click', e => {
        const b = e.target.closest('[data-g]'); e.stopPropagation(); if (!b) return; try { _('sfx')('ui') } catch (z) { }
        if (b.dataset.g === 'gRetour') return jeu('_retour'); x(b.dataset.g, b.dataset.b || '');
      });
    }
    if (sig !== banSig) { banSig = sig; ban.innerHTML = h; ban.classList.add('la'); if (sig[0] !== 'r') try { _('sfx')('lvl') } catch (e) { } }
    else { const i = ban.querySelector('i'); if (i && reste) i.textContent = reste }
    ban.classList.toggle('cb', S.screen === 'battle');
  }
  const CSS = `
#grp-ban{position:fixed;left:50%;top:calc(64px + env(safe-area-inset-top,0px));transform:translate(-50%,-24px);opacity:0;pointer-events:none;z-index:9400;display:flex;align-items:center;gap:10px;max-width:min(620px,calc(var(--zw,100vw) - 16px));padding:9px 10px 9px 16px;border-radius:14px;
 background:linear-gradient(160deg,rgba(38,26,60,.97),rgba(18,12,32,.98));border:1px solid rgba(233,190,104,.75);box-shadow:0 10px 34px rgba(0,0,0,.55),0 0 0 3px rgba(233,190,104,.12);color:#f6efdf;font:600 14px/1.25 Inter,system-ui,sans-serif;transition:transform .28s ease,opacity .28s ease}
#grp-ban.la{opacity:1;transform:translate(-50%,0);pointer-events:auto}
#grp-ban>div{flex:1 1 auto;min-width:0}#grp-ban b{display:block;font-size:15px;color:#ffe3a1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#grp-ban small{display:block;font-size:12.5px;font-weight:500;color:#d8cfe6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#grp-ban .btn{flex:none;min-height:40px;padding:7px 14px;font-size:14px;margin:0}#grp-ban .btn i{font-style:normal;opacity:.75;margin-left:4px;display:inline-block;min-width:1.3em;text-align:right;font-variant-numeric:tabular-nums}
html.short #grp-ban,html.rot #grp-ban{top:calc(52px + env(safe-area-inset-top,0px));padding:6px 7px 6px 13px;gap:8px;max-width:min(560px,calc(var(--zw,100vw) - 12px))}
html.short #grp-ban b,html.rot #grp-ban b{font-size:14px}html.short #grp-ban small,html.rot #grp-ban small{font-size:12px}html.short #grp-ban .btn,html.rot #grp-ban .btn{min-height:38px;padding:6px 12px;font-size:13px}
#grp-ban:has([data-g="gRejoindre"]){flex-wrap:wrap;border-radius:18px}
#grp-ban .btn[data-g="gRejoindre"]{min-height:48px;font-size:16px;padding:10px 16px;flex:1 0 auto}
@media(max-width:540px){#grp-ban:has([data-g="gRejoindre"])>div{flex-basis:100%}}
#grp-ban.cb small{white-space:normal}
.gld-bossbar{left:auto!important;right:12px;transform:none!important;bottom:auto!important;top:176px;width:300px;box-sizing:border-box}html.short .gld-bossbar,html.rot .gld-bossbar{top:138px;width:250px;padding:5px 10px}html.short .gld-bb-marks,html.rot .gld-bb-marks{display:none}
#gld-tour{font-size:13px;white-space:nowrap}#gld-tour .btn{min-height:32px;padding:4px 10px;font-size:12.5px;margin:0}
html:not(.short):not(.rot) #gld-tour.bas{bottom:calc(136px + var(--sb,0px))}html.short #gld-tour.bas,html.rot #gld-tour.bas{bottom:calc(72px + var(--sb,0px))}html.short .gld-bossbar,html.rot .gld-bossbar{top:auto;right:auto!important;left:calc(8px + var(--sl,0px))!important;bottom:calc(64px + var(--sb,0px))!important;width:auto;padding:2px 9px;border-width:1px;box-shadow:none}html.short .gld-bossbar .gld-bb-top,html.rot .gld-bossbar .gld-bb-top{margin:0;gap:9px}html.short .gld-bossbar .gld-bb-track,html.rot .gld-bossbar .gld-bb-track,html.rot .gld-bossbar .gld-bb-marks{display:none}html.short body:has(.gld-bossbar) .lb.giant{width:min(280px,31%)!important}html.short body:has(.gld-bossbar) .lb.giant .row b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}body:has(.gld-bossbar) #cpann{left:12px;transform:none;width:min(460px,46%)}html.short body:has(.gld-bossbar) #cpann{width:calc(69% - 32px);max-width:420px}html.short #hud:has(.lb:nth-of-type(11)) .lb:not(.giant):not(.dead){width:45px!important;padding-left:3px;padding-right:3px}
@media(prefers-reduced-motion:reduce){#grp-ban{transition:none}}`;

  /* ==================== chaque seconde ==================== */
  let occupeDit = null, hierGuilde = 0, cacheT = 0;
  function vie() {
    const n = maintenant(), j = jeton(), cle = j ? j.o + '|' + j.n + '|' + j.j : '';
    if (cle !== L.cle) { oublie(); L.cle = cle; maj() }
    if (!j) return;
    if (document.hidden) { cacheT = cacheT || n } else cacheT = 0;
    const dort = cacheT && n - cacheT > DELAI.veille && !D.g;      // page cachée depuis longtemps, sans groupe : on raccroche
    if (dort) { if (L.ws) { ferme(); L.lien = 'non' } return }
    const s = (Gu()._etat && Gu()._etat().srv) || {}, gu = s.v ? (s.v.guilde ? s.v.guilde.code || 1 : 0) : null;
    if (gu !== null && gu !== hierGuilde) { hierGuilde = gu; if (gu && L.bloc === 'guilde') { L.bloc = ''; L.apres = 0 } }
    if (!L.ws && !L.bloc && n >= L.apres) ouvre(j);
    if (L.ws && L.lien !== 'ok' && n - L.t0 > 20000) { ferme(); L.lien = 'non'; raccroche() }
    if (L.lien === 'ok') {
      if (n - L.ping > DELAI.ping) { L.ping = n; dit({ t: 'ping' }) }
      const o = occupe(); if (o !== occupeDit) { occupeDit = o; dit({ t: 'occupe', o }) }
      const a = D.c && D.c.att; if (a && n - a.t > 4000) renvoie(D.c);
      if (L.lance && n - L.lance > 8000) { L.lance = 0; maj() }
    }
    const g = D.g; if (g && g.moi !== g.chef && D.moiP.ok && !g.cb && ailleurs()) { pose({ ok: null }); maj() }
    if (D.inv.length || banSig || (D.c && D.c.parti)) { if (D.inv.some(v => v.fin <= n)) { D.inv = invitations(); maj() } bandeau() }
  }
  function ailleurs() { const G = _('G'), S = _('S'); return !!(G && S.screen === 'battle' && !G.over && !G.gcoop) }   // un autre combat : je ne suis plus prêt
  function occupe() { try { return ailleurs() || (D.moiP.so ? 1 : 0) ? 1 : 0 } catch (e) { return 0 } }

  function init(ev) {
    if (EV) return; EV = ev; const s = document.createElement('style'); s.id = 'grp-css'; s.textContent = CSS; document.head.appendChild(s); Object.assign(DELAI, window.__groupe || {});
    setInterval(() => { try { vie() } catch (e) { console.error('Groupe', e) } }, 1000);
    document.addEventListener('visibilitychange', () => {
      pose({ xh: document.hidden ? 1 : null });
      if (!document.hidden) { cacheT = 0; if (!L.ws && !L.bloc) { L.apres = Math.min(L.apres, maintenant()); L.essai = 0 } try { vie() } catch (e) { } jeu('pump') }
    });
    addEventListener('online', () => { if (!L.ws && !L.bloc) { L.apres = 0; try { vie() } catch (e) { } } });
    addEventListener('pageshow', e => { if (e.persisted && L.ws && L.ws.readyState > 1) { L.ws = null; L.lien = 'non'; L.apres = 0 } });
    setTimeout(vie, 1500);
  }

  window.Groupe = {
    init, QUOTA, BONUS, quota, etat, x,
    /* réservé à guilde.js : combat à plusieurs */
    _: { D, L, pose, propose, actif, meneur, lire, rangs, quotaDe, nomPlace, phase, finit, maj, erreur, dit, calme, DELAI, seul: v => pose({ so: v ? 1 : null }), equipe: () => { if (D.g) pose({ fx: jeu('specs') || '' }); maj() } }
  };
})();
