/* Arène des Dragons — pseudo + arène classée en différé.
   Chacun pose une équipe de défense (3 dragons, le premier est le chef) ; les autres l'attaquent quand ils veulent,
   la défense étant jouée par l'ordinateur ; victoire ou défaite fait bouger les points des deux joueurs.
   Fichier séparé : le jeu marche sans lui (chaque accroche de index.html est gardée par window.Classement).
   Serveur : dossier arene-serveur (FastAPI + SQLite). Le jeu ne garde que l'identifiant public et le jeton
   secret donnés par le serveur (dans la sauvegarde SV.cl), jamais de mot de passe ni d'e-mail. */
(function () {
  'use strict';
  /* Adresse du serveur de classement, ex. 'https://arene.exemple.fr'. VIDE = pas encore de serveur :
     l'écran annonce le classement et propose l'entraînement contre des robots locaux, sans rien envoyer. */
  const URL = 'https://arene.tcnrenov.fr';

  /* ---------- CHIFFRES (à valider par Tristan) ----------
     Les points, la variation, les attaques par jour et les robots du classement sont réglés côté serveur
     (arene-serveur/app.py, en haut). Ici : ce que le jeu donne et ses délais. */
  const CHIFFRES = {
    victoire: { or: 120, gemmes: 2 },       // attaque classée gagnée
    defaite: { or: 40, gemmes: 0 },         // attaque classée perdue (rien pour un abandon)
    entrainement: { or: 0, gemmes: 0 },     // combat contre un robot local : aucune récompense
    robots: [['Facile', 0.8], ['Égal', 1], ['Coriace', 1.2]],   // robots d'entraînement : × puissance de ton trio
    delai: 9000                              // ms d'attente d'une réponse du serveur
  };
  const NOMS_ROBOTS = ['Braise-Vieille', 'Petit-Givre', 'Mousse-Lente', 'Dame-Brume', 'Corne-Noire', 'Lune-Rousse',
    'Roc-Pâle', 'Vent-Doux', 'Hurle-Tempête', 'Sombre-Marée', 'Forge-Ardente', 'Œil-de-Jade'];
  const PSEUDO_OK = /^[0-9A-Za-zÀ-ÖØ-öø-ÿŒœ_-]{3,16}$/;

  let B = null;           // pont vers le jeu (installé par le patch)
  const E = { vue: 'choix', onglet: 'att', moi: null, adv: null, tab: null, jr: null, regles: null, msg: '', bad: 0,
    busy: 0, conf: null, edit: 0, attPick: 0, selDef: null, entr: null, vus: [] };

  /* ---------- serveur ---------- */
  const local = h => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(h);
  function base() {
    try {   // essais : ?cl=http://127.0.0.1:<port>, accepté seulement quand la page elle-même est en local
      const q = new URLSearchParams(location.search).get('cl');
      if (q && local(location.hostname)) { const u = new window.URL(q); if (local(u.hostname) && /^https?:$/.test(u.protocol)) return u.origin }
    } catch (e) { }
    return URL ? URL.replace(/\/+$/, '') : '';
  }
  const SV = () => B.SV;
  function cl() { const sv = SV(); if (!sv.cl || typeof sv.cl !== 'object') sv.cl = {}; const c = sv.cl; if (!c.ids || typeof c.ids !== 'object') c.ids = {}; return c }
  const ident = () => { const b = base(); const x = b && cl().ids[b]; return x && x.id && x.jeton ? x : null };
  const err = (code, m, st, d) => { const e = new Error(m); e.code = code; e.st = st || 0; e.d = d || {}; return e };
  async function api(meth, chemin, corps) {
    const b = base(); if (!b) throw err('hors', 'Pas de serveur de classement.');
    const h = {}, id = ident(); if (corps) h['Content-Type'] = 'application/json';
    if (id) h.Authorization = 'Bearer ' + id.id + '.' + id.jeton;
    const ac = new AbortController(), to = setTimeout(() => ac.abort(), CHIFFRES.delai);
    let r;
    try { r = await fetch(b + chemin, { method: meth, headers: h, body: corps ? JSON.stringify(corps) : undefined, signal: ac.signal, cache: 'no-store', credentials: 'omit', mode: 'cors' }) }
    catch (e) { throw err('reseau', 'Serveur du classement injoignable : vérifie ta connexion et réessaie.') }
    finally { clearTimeout(to) }
    let d = {}; try { d = await r.json() } catch (e) { }
    if (!r.ok) {
      if (r.status === 401 && id) { delete cl().ids[b]; E.moi = null; B.save() }   // identité perdue (serveur remis à zéro)
      throw err(d.code || 'http', d.erreur || ('Erreur ' + r.status), r.status, d);
    }
    return d;
  }
  const dodo = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- pseudo ---------- */
  const nomCompte = () => { try { const s = window.Compte && Compte.session && Compte.session(); return s && s.nom || '' } catch (e) { return '' } };
  function pseudo() { return SV().name || nomCompte() || 'Toi' }
  function pseudoPropose() {
    const n = (SV().name || '').trim().replace(/\s+/g, '-');
    if (PSEUDO_OK.test(n)) return n;
    const c = nomCompte(); return PSEUDO_OK.test(c) ? c : '';
  }

  /* ---------- équipes ---------- */
  const possede = id => !!(SV().owned && SV().owned[id] && B.byId(id));
  function specDe(id) {
    const o = SV().owned[id], x = { id, l: o.l | 0 || 1, s: o.s | 0 };
    let g = null; try { g = B.gearB(id) } catch (e) { }
    if (g && (g.atk || g.hp || g.spd || g.def)) x.g = { atk: +g.atk || 0, hp: +g.hp || 0, spd: +g.spd || 0, def: +g.def || 0 };
    return x;
  }
  function trioDefaut() {
    const t = (SV().team || []).filter(possede);
    for (const id of Object.keys(SV().owned || {})) if (t.length < 3 && !t.includes(id) && possede(id)) t.push(id);
    return t.slice(0, 3);
  }
  const defIds = () => { const c = cl(); const t = (c.def || []).filter(possede).slice(0, 3); return t.length === 3 ? t : null };
  function attIds() { const c = cl(); let t = (c.att || []).filter(possede).slice(0, 3); if (t.length < 3) t = defIds() || trioDefaut(); return t }
  const pTrio = ids => ids.reduce((a, id) => a + B.pOwn(id), 0);
  const memeEquipe = (a, b) => JSON.stringify((a || []).map(x => [x.id, x.l, x.s || 0, x.g ? [x.g.atk, x.g.hp, x.g.spd, x.g.def].map(v => Math.round(v * 10)) : 0])) === JSON.stringify((b || []).map(x => [x.id, x.l, x.s || 0, x.g ? [x.g.atk, x.g.hp, x.g.spd, x.g.def].map(v => Math.round(v * 10)) : 0]));

  /* ---------- messages ---------- */
  function dire(t, bad) { E.msg = t || ''; E.bad = bad ? 1 : 0; rafraichir() }
  function rafraichir() { const S = B && B.S; if (S && S.screen === 'pvp') B.render() }
  const plus = n => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n);
  function ilya(t) {
    const s = Math.max(0, Date.now() / 1000 - t);
    return s < 90 ? 'à l’instant' : s < 3600 ? `il y a ${Math.round(s / 60)} min` : s < 86400 ? `il y a ${Math.round(s / 3600)} h` : `il y a ${Math.round(s / 86400)} j`;
  }
  const hm = s => { s = Math.max(0, s | 0); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min` };

  /* ---------- chargements ---------- */
  async function charger(quoi) {
    if (!ident()) return;
    E.busy = 1; rafraichir();
    try {
      await envoyer();
      E.moi = await api('GET', '/api/moi');
      // défense : à jour avec les niveaux / étoiles / équipement actuels (envoi automatique si elle a changé)
      const d = defIds();
      if (d) { const eq = d.map(specDe); if (!memeEquipe(eq, E.moi.equipe)) E.moi = await api('PUT', '/api/moi/equipe', { equipe: eq }) }
      if (E.moi.pseudo && E.moi.pseudo !== SV().name) { SV().name = E.moi.pseudo; B.save() }
      if (!E.regles) try { E.regles = await api('GET', '/api/regles') } catch (e) { }
      if (quoi === 'att' && E.moi.equipe) { const r = await api('GET', '/api/adversaires'); E.adv = r.adversaires; E.vus = E.adv.map(x => x.id) }
      if (quoi === 'tab') E.tab = await api('GET', '/api/classement');
      if (quoi === 'jr') E.jr = await api('GET', '/api/journal');
      if (E.bad) { E.msg = ''; E.bad = 0 }
    } catch (e) { E.msg = e.message; E.bad = 1 }
    E.busy = 0; rafraichir();
  }
  async function entrer(nom) {
    nom = String(nom || '').trim().normalize('NFC');
    if (!PSEUDO_OK.test(nom)) return dire('Le pseudo doit faire 3 à 16 caractères : lettres (accents permis), chiffres, _ ou -.', 1);
    E.busy = 1; E.msg = ''; rafraichir();
    try {
      const r = await api('POST', '/api/joueurs', { pseudo: nom });
      cl().ids[base()] = { id: r.id, jeton: r.jeton }; SV().name = r.pseudo; B.save();
      E.moi = r; E.busy = 0; E.msg = `Bienvenue dans l’arène classée, ${r.pseudo} !`; E.bad = 0;
      if (!defIds()) { E.onglet = 'def'; E.selDef = trioDefaut(); rafraichir() } else charger('att');
    } catch (e) { E.busy = 0; dire(e.message, 1) }
  }
  async function changerPseudo(nom) {
    nom = String(nom || '').trim().normalize('NFC');
    if (!PSEUDO_OK.test(nom)) return dire('Le pseudo doit faire 3 à 16 caractères : lettres (accents permis), chiffres, _ ou -.', 1);
    E.busy = 1; rafraichir();
    try { E.moi = await api('PUT', '/api/moi/pseudo', { pseudo: nom }); SV().name = E.moi.pseudo; B.save(); E.edit = 0; E.busy = 0; dire('Pseudo changé : ' + E.moi.pseudo + '.') }
    catch (e) { E.busy = 0; dire(e.message, 1) }
  }
  async function poserDefense() {
    const t = (E.selDef || []).filter(possede);
    if (t.length !== 3) return dire('Choisis 3 dragons.', 1);
    E.busy = 1; rafraichir();
    try {
      E.moi = await api('PUT', '/api/moi/equipe', { equipe: t.map(specDe) });
      cl().def = t.slice(); B.save(); E.busy = 0; E.selDef = null;
      E.adv = null; E.msg = 'Défense enregistrée : elle sera jouée par l’ordinateur quand on t’attaquera.'; E.bad = 0; rafraichir();
    } catch (e) { E.busy = 0; dire(e.message, 1) }
  }
  async function autres() {
    E.busy = 1; rafraichir();
    try { const r = await api('GET', '/api/adversaires?sauf=' + encodeURIComponent(E.vus.slice(-9).join(','))); E.adv = r.adversaires; E.vus = E.vus.concat(E.adv.map(x => x.id)).slice(-12); E.msg = '' }
    catch (e) { E.msg = e.message; E.bad = 1 }
    E.busy = 0; rafraichir();
  }

  /* ---------- combat ---------- */
  function lancer(mine, theirs, nom, info) {
    const envs = B.envs(), env = envs[Math.random() * envs.length | 0] || 'volcan';
    const foes = theirs.filter(x => x && B.byId(x.id)).slice(0, 3).map(x => ({ id: x.id, l: x.l | 0 || 1, s: x.s | 0, g: x.g ? { atk: +x.g.atk || 0, hp: +x.g.hp || 0, spd: +x.g.spd || 0, def: +x.g.def || 0 } : 0 }));
    E.conf = null; E.msg = '';
    B.beginBattle('rank', [mine.map(x => Object.assign({}, x, { g: x.g || 0 })), foes], env, [pseudo().slice(0, 16), String(nom).slice(0, 16)], { cl: info });
  }
  async function attaquer(i) {
    const a = E.adv && E.adv[i]; if (!a || E.busy) return;
    const mine = attIds(); if (mine.length !== 3) return dire('Il te faut 3 dragons pour attaquer.', 1);
    E.busy = 1; rafraichir();
    try {
      await envoyer();
      const t = await api('POST', '/api/attaques', { defenseur: a.id });
      const c = cl(); c.enc = { b: base(), t: t.ticket, d: Date.now(), min: t.duree_min | 0, adv: t.adversaire.pseudo, gain: t.gain, perte: t.perte, v: null };
      B.save(); E.busy = 0;
      if (E.moi) E.moi.attaques = t.attaques;
      lancer(mine.map(specDe), t.adversaire.equipe, t.adversaire.pseudo, { ticket: t.ticket, gain: t.gain, perte: t.perte, adv: t.adversaire.pseudo, robot: t.adversaire.robot });
    } catch (e) { E.busy = 0; E.conf = null; dire(e.message, 1) }
  }
  /* résultat en attente (SV.cl.enc) : envoyé dès que possible, jamais avant la durée minimale */
  let enCours = null;
  function envoyer() { if (!enCours) enCours = envoyer0().finally(() => { enCours = null }); return enCours }
  async function envoyer0() {
    const c = cl(), e = c.enc; if (!e || e.v == null || e.b !== base() || !ident()) return null;
    const reste = e.d + (e.min + 1) * 1000 - Date.now(); if (reste > 0) await dodo(Math.min(reste, 60000));
    let out;
    try { const r = await api('POST', `/api/attaques/${encodeURIComponent(e.t)}/resultat`, { victoire: !!e.v }); out = { va: r.va, ok: 1 }; E.moi = r }
    catch (er) {
      if (er.code === 'reseau' || er.st >= 500 || er.st === 429 || er.code === 'jeton') return { attente: 1 };   // on garde, renvoi plus tard
      out = { va: er.d && er.d.va, refus: er.message };   // ticket déjà compté, expiré, trop rapide : on l'oublie
    }
    if (cl().enc && cl().enc.t === e.t) { delete cl().enc; B.save() }
    E.adv = null;
    return out;
  }
  function fin(G) {
    if (!G || G.rew) return;
    const win = G.winner === 0, i = G.cl || {};
    if (i.local) { G.rew = { win, local: 1 }; return }
    const r = win ? CHIFFRES.victoire : CHIFFRES.defaite, sv = SV();
    sv.gold += r.or; sv.gems += r.gemmes; try { B.qct('pvp') } catch (e) { }
    G.rew = { win, or: r.or, gemmes: r.gemmes, etat: 'envoi' };
    const c = cl(); if (c.enc && c.enc.t === i.ticket) { c.enc.v = win; c.enc.f = Date.now() }
    B.save();
    envoyer().then(o => {
      G.rew.etat = !o ? 'perdu' : o.attente ? 'attente' : o.refus ? 'refus' : 'ok';
      if (o && o.va != null) G.rew.va = o.va; if (o && o.refus) G.rew.refus = o.refus;
      if (B.G === G) B.render();
    });
  }
  function quitte(to) {
    const G = B.G, S = B.S;
    if (G && G.mode === 'rank') {
      E.vue = G.cl && G.cl.local ? 'entrainement' : 'classee';
      if (!G.over) {                                   // combat classé quitté = défaite
        G.over = true;
        if (!(G.cl && G.cl.local)) {
          const c = cl(); if (c.enc && c.enc.t === G.cl.ticket) { c.enc.v = false; c.enc.f = Date.now(); B.save() }
          E.msg = `Combat quitté : compté comme une défaite (${plus(-(G.cl.perte | 0))} points).`; E.bad = 0;
          envoyer().then(() => { E.adv = null; charger(E.onglet) });
        }
        return 'pvp';
      }
      if (to === 'pvp') { E.adv = null; setTimeout(() => charger(E.onglet), 0) }
      return to;
    }
    if (to === 'pvp' && S.screen !== 'pvp') { E.vue = 'choix'; E.msg = ''; E.conf = null; E.edit = 0 }
    return to;
  }

  /* ---------- entraînement (robots locaux, rien n'est envoyé) ---------- */
  function robotsLocaux() {
    const mes = attIds(), cible = pTrio(mes) / 3, et = Math.round(mes.reduce((a, id) => a + (SV().owned[id].s | 0), 0) / 3);
    const pool = B.R.filter(c => !c.npc && c.rar !== 'L');
    const noms = NOMS_ROBOTS.slice().sort(() => Math.random() - .5);
    return CHIFFRES.robots.map(([niv, f], k) => {
      const ids = []; while (ids.length < 3 && ids.length < pool.length) { const c = pool[Math.random() * pool.length | 0]; if (!ids.includes(c.id)) ids.push(c.id) }
      const eq = ids.map(id => { const c = B.byId(id); let l = 1; while (l < B.MAXLVL && B.power(c, l + 1, et) <= cible * f) l++; return { id, l, s: et } });
      return { pseudo: noms[k], niv, equipe: eq };
    });
  }

  /* ---------- clics ---------- */
  function action(a, v) {
    if (a === 'mode') { E.vue = v; E.msg = ''; E.conf = null; E.edit = 0; if (v === 'classee' && ident()) charger(E.onglet); if (v === 'entrainement') E.entr = robotsLocaux(); return B.render() }
    if (a === 'tab') { E.onglet = v; E.msg = ''; E.conf = null; E.attPick = 0; B.render(); return charger(v) }
    if (a === 'edit') { E.edit = E.edit ? 0 : 1; E.msg = ''; return B.render() }
    if (a === 'poser') return poserDefense();
    if (a === 'defedit') { E.selDef = (defIds() || trioDefaut()).slice(); return B.render() }
    if (a === 'defno') { E.selDef = null; return B.render() }
    if (a === 'conf') { E.conf = v === '' ? null : +v; return B.render() }
    if (a === 'go') return attaquer(+v);
    if (a === 'autres') return autres();
    if (a === 'attpick') { E.attPick = E.attPick ? 0 : 1; return B.render() }
    if (a === 'retour') { E.vue = (B.G && B.G.cl && B.G.cl.local) ? 'entrainement' : 'classee'; return B.leave('pvp') }
    if (a === 'entr') {
      const r = E.entr && E.entr[+v]; if (!r) return;
      return lancer(attIds().map(specDe), r.equipe, r.pseudo, { local: 1, adv: r.pseudo, niv: r.niv });
    }
    if (a === 'nouv') { E.entr = robotsLocaux(); return B.render() }
    if (a === 'reessai') { E.msg = ''; E.bad = 0; return charger(E.onglet) }
  }
  function choisir(attr, id) {
    if (attr === 'cld') { const t = E.selDef || (E.selDef = (defIds() || []).slice()); const i = t.indexOf(id); if (i >= 0) t.splice(i, 1); else if (t.length < 3) t.push(id); return B.render() }
    if (attr === 'cla') { const c = cl(); const t = (c.att || attIds()).filter(possede).slice(0, 3); const i = t.indexOf(id); if (i >= 0) t.splice(i, 1); else if (t.length < 3) t.push(id); c.att = t; B.save(); return B.render() }
  }
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('[data-cl],[data-cld],[data-cla]'); if (!b || b.disabled || !B) return;
    e.preventDefault(); e.stopPropagation(); try { B.sfx('ui') } catch (er) { }
    if (b.dataset.cld) return choisir('cld', b.dataset.cld);
    if (b.dataset.cla) return choisir('cla', b.dataset.cla);
    const k = b.dataset.cl, j = k.indexOf(':'); action(j < 0 ? k : k.slice(0, j), j < 0 ? '' : k.slice(j + 1));
  }, true);
  document.addEventListener('submit', e => {
    const f = e.target && e.target.closest && e.target.closest('form[data-clf]'); if (!f || !B) return;
    e.preventDefault(); e.stopPropagation(); const v = (f.querySelector('input') || {}).value;
    if (f.dataset.clf === 'entrer') entrer(v); else if (f.dataset.clf === 'pseudo') changerPseudo(v);
  }, true);

  /* ---------- affichage ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const por = id => { const c = B.byId(id); return c ? B.pic(c) : '' };
  const tete = (t, retour) => B.nav(t, 'pvp', retour || 'Arène').replace('data-go="pvp"', 'data-cl="mode:choix"');
  const note = () => E.msg ? `<p class="note${E.bad ? ' bad' : ''} clmsg" role="status">${esc(E.msg)}${E.bad && base() ? ' <button class="btn ghost clmini" data-cl="reessai">Réessayer</button>' : ''}</p>` : '';
  function trio(eq, niv) {
    return `<span class="cltrio">${(eq || []).map((x, k) => { const id = x.id || x, c = B.byId(id); if (!c) return ''; return `<span class="clm${k === 0 ? ' chef' : ''}" title="${esc(c.name)}${x.l ? ' · niv. ' + x.l : ''}">${B.pic(c)}${niv && x.l ? `<i>${x.l}</i>` : ''}</span>` }).join('')}</span>`;
  }

  function vueChoix() {
    return tete('Arène en ligne', 'Menu').replace('data-cl="mode:choix"', 'data-go="home"') + `<main class="pg clp">
    <div class="clch">
     <button class="clcard" data-cl="mode:direct"><b>Duel en direct (code)</b><span>3 contre 3 ou 5 contre 5 en même temps, chacun sur son appareil. Crée une partie et envoie le code à ton adversaire.</span></button>
     <button class="clcard hot" data-cl="mode:classee"><b>Arène classée</b><span>Pose ton équipe de défense, attaque celles des autres quand tu veux : chaque combat fait monter ou descendre ton classement.</span></button>
    </div></main>`;
  }
  function vueAttente() {
    return tete('Arène classée') + `<main class="pg clp"><div class="clvide"><h2>Le classement arrive bientôt</h2>
    <p class="sub">Le serveur du classement n’est pas encore en ligne : aucun combat classé pour l’instant.</p>
    <p class="sub">En attendant, entraîne-toi contre des robots. Rien n’est envoyé nulle part, aucun point ne bouge.</p>
    <div class="rowb l"><button class="btn big" data-cl="mode:entrainement">S’entraîner contre des robots</button><button class="btn ghost" data-cl="mode:direct">Duel en direct (code)</button></div></div></main>`;
  }
  function vuePseudo() {
    const b = E.busy;
    return tete('Arène classée') + `<main class="pg clp"><h2 class="clh2">Choisis ton pseudo</h2>
    <p class="sub">C’est le nom que les autres joueurs verront dans le classement. Tu pourras le changer.</p>${note()}
    <form class="clf" data-clf="entrer" autocomplete="off"><input id="clpn" maxlength="16" value="${esc(pseudoPropose())}" placeholder="3 à 16 caractères" autocapitalize="none" spellcheck="false" aria-label="Pseudo"><button class="btn big" type="submit"${b ? ' disabled' : ''}>${b ? 'Un instant…' : 'Entrer dans l’arène'}</button></form>
    <p class="sub clpriv">Le serveur du jeu enregistre ton pseudo, ton équipe de défense et les résultats de tes combats, rien d’autre (ni e-mail, ni mot de passe).</p></main>`;
  }
  function entete() {
    const m = E.moi, b = E.busy;
    const att = m ? `${m.attaques}/${m.attaques_jour}` : '…';
    return `<div class="clhd">
     <span class="clme">${E.edit ? `<form class="clf in" data-clf="pseudo" autocomplete="off"><input id="clpn2" maxlength="16" value="${esc(m ? m.pseudo : SV().name)}" aria-label="Nouveau pseudo"><button class="btn" type="submit"${b ? ' disabled' : ''}>OK</button><button class="btn ghost" type="button" data-cl="edit">Annuler</button></form>`
        : `<b>${esc(m ? m.pseudo : SV().name || '…')}</b><button class="btn ghost clmini" data-cl="edit" title="Changer de pseudo">Changer</button>`}</span>
     <span class="clst"><small>Rang</small><b>${m && m.rang ? '#' + m.rang : '—'}</b></span>
     <span class="clst"><small>Points</small><b>${m ? m.points : '…'}</b></span>
     <span class="clst"><small>Attaques</small><b>${att}</b></span></div>`;
  }
  function ongletDef() {
    const m = E.moi, sel = E.selDef;
    if (sel) {
      return `<p class="sub">Choisis 3 dragons dans l’ordre : le premier est le <b>chef</b>. Ils défendent avec leurs niveaux, étoiles et équipement du moment (mis à jour tout seuls quand ils progressent).</p>
      <div class="clsel">${[0, 1, 2].map(k => { const id = sel[k], c = id && B.byId(id); return `<span class="clslot${k === 0 ? ' chef' : ''}">${c ? B.pic(c) + `<small>${esc(c.name)}</small>` : '<small>?</small>'}${k === 0 ? '<i>Chef</i>' : ''}</span>` }).join('')}
      <span class="rowb l"><button class="btn" data-cl="poser"${sel.length === 3 && !E.busy ? '' : ' disabled'}>Enregistrer ma défense</button>${m && m.equipe ? '<button class="btn ghost" data-cl="defno">Annuler</button>' : ''}</span></div>
      ${B.teamPick('data-cld', sel, 3)}`;
    }
    if (!m || !m.equipe) return `<p class="sub">Tu n’as pas encore d’équipe de défense.</p><div class="rowb l"><button class="btn big" data-cl="defedit">Choisir ma défense</button></div>`;
    const bl = m.bilan || {};
    return `<div class="cldef">${trio(m.equipe, 1)}<span><b>Ma défense</b><small>Puissance ${pTrio(m.equipe.map(x => x.id).filter(possede))} · jouée par l’ordinateur quand on t’attaque</small><small>Défenses : ${bl.defenses_gagnees | 0} gagnée${bl.defenses_gagnees > 1 ? 's' : ''}, ${bl.defenses_perdues | 0} perdue${bl.defenses_perdues > 1 ? 's' : ''}</small></span></div>
    <div class="rowb l"><button class="btn" data-cl="defedit">Changer ma défense</button></div>`;
  }
  function ongletAtt() {
    const m = E.moi;
    if (m && !m.equipe) return `<p class="sub">Pose d’abord ton équipe de défense : tu apparaîtras dans le classement et tu pourras attaquer.</p><div class="rowb l"><button class="btn big" data-cl="tab:def">Ma défense</button></div>`;
    const mes = attIds(), sans = m && m.attaques <= 0;
    let h = `<div class="clatt"><span class="cllab">Mon trio d’attaque</span>${trio(mes.map(specDe), 1)}<small>Puissance ${pTrio(mes)}</small><button class="btn ghost clmini" data-cl="attpick">${E.attPick ? 'Fermer' : 'Changer'}</button></div>`;
    if (E.attPick) h += B.teamPick('data-cla', mes, 3);
    if (sans) h += `<p class="note bad clmsg">Plus d’attaques aujourd’hui : elles reviennent à minuit (dans ${hm(m.recharge)}).</p>`;
    if (!E.adv) return h + `<p class="sub">${E.busy ? 'Recherche d’adversaires…' : ''}</p>`;
    if (!E.adv.length) return h + '<p class="sub">Aucun adversaire pour l’instant.</p>';
    h += `<div class="cladv">${E.adv.map((a, i) => `<div class="clcarte${E.conf === i ? ' on' : ''}">
      <div class="clqui"><b>${esc(a.pseudo)}</b>${a.robot ? '<i class="clbot">robot</i>' : ''}<small>${a.points} pts</small></div>
      ${trio(a.equipe, 1)}
      <div class="clvar"><span class="up">Victoire ${plus(a.gain)}</span><span class="dn">Défaite ${plus(-a.perte)}</span></div>
      ${E.conf === i ? `<p class="clwarn">Quitter un combat commencé compte comme une défaite.</p><div class="rowb l"><button class="btn" data-cl="go:${i}"${E.busy || mes.length < 3 ? ' disabled' : ''}>Lancer le combat</button><button class="btn ghost" data-cl="conf:">Annuler</button></div>`
        : `<button class="btn" data-cl="conf:${i}"${sans || E.busy ? ' disabled' : ''}>Attaquer</button>`}</div>`).join('')}</div>
    <div class="rowb l"><button class="btn ghost" data-cl="autres"${E.busy ? ' disabled' : ''}>Autres adversaires</button><button class="btn ghost" data-cl="mode:entrainement">Entraînement (sans points)</button></div>`;
    return h;
  }
  function ongletTab() {
    const t = E.tab; if (!t) return `<p class="sub">${E.busy ? 'Chargement du classement…' : ''}</p>`;
    const dedans = t.lignes.some(x => x.moi);
    return `<p class="sub">${t.total} équipe${t.total > 1 ? 's' : ''} classée${t.total > 1 ? 's' : ''}. Les robots tiennent compagnie en attendant d’autres joueurs.</p>
    <ol class="cltab">${t.lignes.map(x => `<li class="${x.moi ? 'moi' : ''}"><span class="clr">${x.rang}</span><span class="cln"><b>${esc(x.pseudo)}</b>${x.robot ? '<i class="clbot">robot</i>' : ''}${x.moi ? '<i class="clyou">toi</i>' : ''}</span>${trio(x.equipe)}<span class="clp2">${x.points}</span></li>`).join('')}
    ${!dedans && t.moi && t.moi.rang ? `<li class="moi sep"><span class="clr">${t.moi.rang}</span><span class="cln"><b>${esc(t.moi.pseudo)}</b><i class="clyou">toi</i></span><span></span><span class="clp2">${t.moi.points}</span></li>` : ''}</ol>`;
  }
  function ongletJr() {
    const j = E.jr; if (!j) return `<p class="sub">${E.busy ? 'Chargement…' : ''}</p>`;
    const L = (l, f) => l.length ? `<ul class="cljr">${l.map(f).join('')}</ul>` : '<p class="sub">Rien pour l’instant.</p>';
    return `<h3 class="clh3">Mes défenses</h3>${L(j.defenses, x => `<li><span>${ilya(x.quand)}</span><span><b>${esc(x.adversaire)}</b> t’a attaqué : ${x.victoire_adverse ? 'ta défense a perdu' : 'ta défense a gagné'}</span><b class="${x.variation >= 0 ? 'up' : 'dn'}">${plus(x.variation)}</b></li>`)}
    <h3 class="clh3">Mes attaques</h3>${L(j.attaques, x => `<li><span>${ilya(x.quand)}</span><span>contre <b>${esc(x.adversaire)}</b> : ${x.victoire ? 'victoire' : x.abandon ? 'défaite (abandon)' : 'défaite'}</span><b class="${x.variation >= 0 ? 'up' : 'dn'}">${plus(x.variation)}</b></li>`)}`;
  }
  function vueClassee() {
    if (!base()) return vueAttente();
    if (!ident()) return vuePseudo();
    if (!E.moi && !E.busy && !E.msg) setTimeout(() => charger(E.onglet), 0);
    const o = E.onglet, T = [['att', 'Attaquer'], ['def', 'Ma défense'], ['tab', 'Classement'], ['jr', 'Journal']];
    const p = o === 'def' ? ongletDef() : o === 'tab' ? ongletTab() : o === 'jr' ? ongletJr() : ongletAtt();
    return tete('Arène classée') + `<main class="pg clp">${entete()}${note()}
    <div class="sortbar cltabs" role="tablist">${T.map(([k, n]) => `<button class="chip${o === k ? ' on' : ''}" role="tab" aria-selected="${o === k}" data-cl="tab:${k}">${n}</button>`).join('')}</div>
    <section class="clpan">${p}</section></main>`;
  }
  function vueEntr() {
    if (!E.entr) E.entr = robotsLocaux();
    const mes = attIds();
    return tete('Entraînement') + `<main class="pg clp"><p class="sub">Combats contre des robots, sans points ni récompense, sans rien envoyer. Ton trio : ${trio(mes.map(specDe), 1)} puissance ${pTrio(mes)} <button class="btn ghost clmini" data-cl="attpick">${E.attPick ? 'Fermer' : 'Changer'}</button></p>
    ${E.attPick ? B.teamPick('data-cla', mes, 3) : ''}${note()}
    <div class="cladv">${E.entr.map((r, i) => `<div class="clcarte"><div class="clqui"><b>${esc(r.pseudo)}</b><i class="clbot">robot</i><small>${r.niv}</small></div>${trio(r.equipe, 1)}<small class="sub">Puissance ${r.equipe.reduce((a, x) => a + B.power(B.byId(x.id), x.l, x.s), 0)}</small><button class="btn" data-cl="entr:${i}"${mes.length < 3 ? ' disabled' : ''}>Combattre</button></div>`).join('')}</div>
    <div class="rowb l"><button class="btn ghost" data-cl="nouv">Autres robots</button>${base() ? '<button class="btn ghost" data-cl="mode:classee">Arène classée</button>' : ''}</div></main>`;
  }
  function vue() {
    if (!B) return '';
    const S = B.S;
    if (S.pvp || E.vue === 'direct') return '';
    if (E.vue === 'classee') return vueClassee();
    if (E.vue === 'entrainement') return vueEntr();
    return vueChoix();
  }
  function finBox(G) {
    const r = G.rew || {}, i = G.cl || {}, w = G.winner === 0;
    let pts = '';
    if (i.local) pts = '<p class="sub">Entraînement : aucun point ne bouge.</p>';
    else if (r.etat === 'envoi') pts = `<p class="clres">Envoi du résultat… <small>(${w ? 'victoire ' + plus(i.gain) : 'défaite ' + plus(-i.perte)} points annoncés)</small></p>`;
    else if (r.etat === 'ok' && r.va != null) pts = `<p class="clres ${r.va >= 0 ? 'up' : 'dn'}">${plus(r.va)} points</p>`;
    else if (r.etat === 'refus') pts = `<p class="clres dn">${esc(r.refus)}${r.va != null ? ` (${plus(r.va)} points)` : ''}</p>`;
    else pts = `<p class="clres">Résultat gardé sur ton appareil : il partira à la prochaine ouverture de l’arène classée (${w ? plus(i.gain) : plus(-i.perte)} points annoncés).</p>`;
    const loot = !i.local && (r.or || r.gemmes) ? `<div class="loot">${r.or ? `<div class="lt gold"><span class="coin"></span><span><b>+${r.or} or</b></span></div>` : ''}${r.gemmes ? `<div class="lt gold" style="animation-delay:.12s"><span class="coin gm"></span><span><b>+${r.gemmes} gemmes</b></span></div>` : ''}</div>` : '';
    return `<div class="endbox t${w ? 0 : 1}"><h2>${w ? 'Victoire' : 'Défaite'}</h2><p>Contre <b>${esc(i.adv || G.names[1])}</b> · ${G.turn} tour${G.turn > 1 ? 's' : ''}.</p>${pts}${loot}
    <div class="rowb"><button class="btn big" data-cl="retour">${i.local ? 'Entraînement' : 'Arène classée'}</button><button class="btn ghost" data-go="home">Menu</button></div></div>`;
  }
  function decore(h, G) {
    if (!G || G.mode !== 'rank') return h;
    const tag = `<span class="phz clphz">${G.cl && G.cl.local ? 'Entraînement' : 'Arène classée'}</span>`;
    h = h.replace(/(<div class="turn[^"]*">)/, '$1' + tag);
    if (!(G.cl && G.cl.local)) h = h.replace('Confirmer : quitter ?', 'Quitter = défaite ?').replace('>Sûr ?<', '>Défaite ?<');
    return h;
  }
  function regle() {
    const n = E.regles && E.regles.attaques_jour;
    return `<li><b>Arène classée.</b> Pose une équipe de défense de 3 dragons, attaque celles des autres quand tu veux (${n ? n + ' attaques' : 'un nombre limité d’attaques'} par jour) : la défense est jouée par l’ordinateur, chaque combat fait bouger les points des deux joueurs. Quitter un combat commencé compte comme une défaite. Le classement enregistre sur le serveur du jeu ton pseudo, ton équipe de défense et les résultats de tes combats, rien d’autre.</li>`;
  }

  const CSS = `
.clp{max-width:980px}
.clch{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;margin:18px 0}
.clcard{display:grid;gap:8px;text-align:left;padding:18px 20px;min-height:120px;border-radius:18px;border:2px solid var(--line);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer}
.clcard b{font:400 26px Anton,Impact,sans-serif;letter-spacing:.02em}.clcard span{color:var(--muted);font-size:15px;line-height:1.35}
.clcard:hover,.clcard:focus-visible{border-color:var(--gold)}.clcard.hot{border-color:rgba(255,209,102,.6);background:linear-gradient(135deg,rgba(255,209,102,.16),rgba(255,128,72,.1))}
.clhd{display:flex;flex-wrap:wrap;gap:8px;align-items:stretch;margin:6px 0 4px}
.clme{display:flex;align-items:center;gap:8px;flex:1 1 200px;min-width:0;padding:6px 10px;border-radius:12px;background:rgba(255,255,255,.07);border:1px solid var(--line)}
.clme>b{font-size:20px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.clst{display:grid;padding:6px 14px;border-radius:12px;background:rgba(255,255,255,.07);border:1px solid var(--line);min-width:84px}
.clst small{color:var(--muted);font-size:12px}.clst b{font-size:20px;color:var(--gold)}
.clmini{padding:6px 12px!important;min-height:40px!important;font-size:13px!important}
.clf{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}.clf.in{margin:0;flex-wrap:nowrap}
.clf input{font:inherit;font-size:17px;padding:10px 12px;min-height:44px;border-radius:10px;border:1px solid var(--line);background:rgba(0,0,0,.35);color:var(--ink);min-width:0;width:220px}
.clf.in input{width:150px;font-size:15px;padding:6px 10px}
.cltabs{padding:8px 0 4px!important}.clpan{margin-top:6px}
.clmsg{margin:6px 0!important}.clpriv{font-size:13px;opacity:.85}.clh2{margin:12px 0 4px}.clh3{margin:12px 0 6px;font-size:17px}
.cltrio{display:inline-flex;gap:6px;vertical-align:middle}.clm{position:relative;display:inline-block}.clm .por{width:38px;height:38px}
.clm i{position:absolute;right:-5px;bottom:-4px;font:800 11px Inter,sans-serif;font-style:normal;background:#1c1238;color:var(--gold);border:1px solid var(--gold);border-radius:8px;padding:0 4px}
.clm.chef .por{box-shadow:0 0 0 3px var(--gold)}
.clatt,.cldef{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:8px 10px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid var(--line);margin:4px 0 8px}
.cldef>span:last-child{display:grid;gap:2px}.cldef small,.clatt small{color:var(--muted);font-size:13px}.cllab{font-weight:800}
.cladv{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin:8px 0}
.clcarte{display:grid;gap:8px;align-content:start;padding:10px 12px;border-radius:14px;border:2px solid var(--line);background:rgba(255,255,255,.06)}
.clcarte.on{border-color:var(--gold)}.clcarte .btn{min-height:44px}
.clqui{display:flex;gap:6px;align-items:baseline;flex-wrap:wrap}.clqui b{font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:150px}.clqui small{margin-left:auto;color:var(--gold);font-weight:800;font-size:14px}
.clbot,.clyou{font:800 11px Inter,sans-serif;font-style:normal;padding:1px 7px;border-radius:99px;background:rgba(255,255,255,.14);color:var(--muted)}.clyou{background:var(--gold);color:#1c1238}
.clvar{display:flex;gap:10px;font-weight:800;font-size:14px}.up{color:#7dff9d}.dn{color:#ff9d8a}
.clwarn{margin:0;font-size:13px;color:#ffd0a8;font-weight:700}
.clsel{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:6px 0 10px}
.clslot{position:relative;display:grid;justify-items:center;gap:2px;width:78px;padding:6px 4px;border-radius:12px;border:2px dashed var(--line);font-size:12px}
.clslot .por{width:46px;height:46px}.clslot.chef{border-color:var(--gold)}.clslot i{position:absolute;top:-9px;font:800 11px Inter,sans-serif;font-style:normal;background:var(--gold);color:#1c1238;border-radius:99px;padding:0 7px}
.cltab{list-style:none;margin:6px 0;padding:0;display:grid;gap:4px}
.cltab li{display:grid;grid-template-columns:40px minmax(0,1fr) auto 64px;gap:8px;align-items:center;padding:4px 10px;border-radius:12px;background:rgba(255,255,255,.05);min-height:46px}
.cltab li.moi{background:rgba(255,209,102,.18);border:1px solid var(--gold)}.cltab li.sep{margin-top:8px}
.cltab .clr{font:400 20px Anton,Impact,sans-serif;color:var(--muted);text-align:center}.cltab .cln{display:flex;gap:6px;align-items:center;min-width:0}
.cltab .cln b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cltab .clp2{text-align:right;font-weight:800;color:var(--gold)}
.cltab .clm .por{width:30px;height:30px}
.cljr{list-style:none;margin:0;padding:0;display:grid;gap:4px}.cljr li{display:grid;grid-template-columns:90px minmax(0,1fr) 48px;gap:8px;align-items:center;padding:6px 10px;border-radius:10px;background:rgba(255,255,255,.05);font-size:14px}
.cljr li>span:first-child{color:var(--muted);font-size:13px}.cljr li>b{text-align:right}
.clvide{max-width:620px;margin:22px auto;text-align:left}.clvide h2{margin:0 0 8px}
.clres{font-weight:800;font-size:18px;margin:6px 0}.clres small{font-weight:600;font-size:13px;color:var(--muted)}.clres.up{color:#7dff9d;font-size:24px}.clres.dn{color:#ff9d8a}
.clphz{background:#3f7fe0!important;color:#fff!important}
html.short .clp{padding:4px 12px 30px}
html.short .clcard{min-height:96px;padding:12px 14px}html.short .clcard b{font-size:24px}html.short .clcard span{font-size:15px}
html.short .clme>b{font-size:19px}html.short .clst{padding:3px 10px;min-width:70px}html.short .clst small{font-size:14px}html.short .clst b{font-size:19px}
html.short .clmini{min-height:50px!important;font-size:14px!important}
html.short .chip,html.short .clcarte .btn,html.short .clf .btn,html.short .clp .rowb .btn{min-height:50px}
html.short .sub,html.short .clwarn,html.short .clvar,html.short .clqui small,html.short .cldef small,html.short .clatt small,html.short .cljr li,html.short .cljr li>span:first-child{font-size:14px}
html.short .clbot,html.short .clyou,html.short .clm i,html.short .clslot i{font-size:13.5px}
html.short .cladv{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
html.short .clcarte{padding:8px 10px;gap:6px}
html.short .cltab li{min-height:50px}
`;
  function init(bridge) {
    B = bridge;
    const st = document.createElement('style'); st.id = 'classement-css'; st.textContent = CSS; document.head.appendChild(st);
    try {
      const c = cl();
      if (c.enc && c.enc.v == null) { c.enc.v = false; c.enc.f = Date.now(); B.save() }   // combat interrompu (page fermée) = défaite
      if (B.S.pcode) E.vue = 'direct';
      if (c.enc && base()) setTimeout(() => envoyer().then(o => { if (o && !o.attente && B.S.toast == null && o.va != null) { B.S.toast = `Combat classé en attente envoyé : ${plus(o.va)} points.`; B.render() } }), 1500);
    } catch (e) { console.warn('Classement :', e) }
  }
  window.Classement = { init, vue, fin, finBox, quitte, decore, regle, CHIFFRES, base, pseudo };
})();
