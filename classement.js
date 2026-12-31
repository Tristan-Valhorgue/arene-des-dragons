/* Arène des Dragons — pseudo + arène classée en différé.
   Deux classements séparés : 3 contre 3 et 5 contre 5. Dans les deux, les dragons combattent tels qu'ils sont
   (niveaux, étoiles, équipement réels, depuis le 12/12) ; en 5 contre 5 chaque chef a en plus tous ses paliers.
   Chaque format a ses points, sa défense, son tableau, son journal et ses attaques du jour (côté serveur : ?f=5).
   Chacun pose une équipe de défense (3 ou 5 dragons, le premier est le chef) ; les autres l'attaquent quand ils veulent,
   la défense étant jouée par l'ordinateur ; victoire ou défaite fait bouger les points des deux joueurs.
   Fichier séparé : le jeu marche sans lui (chaque accroche de index.html est gardée par window.Classement).
   Serveur : dossier arene-serveur (FastAPI + SQLite). Le jeu ne garde que l'identifiant public et le jeton
   secret donnés par le serveur (dans la sauvegarde SV.cl), jamais de mot de passe ni d'e-mail. */
(function () {
  'use strict';
  /* Adresse du serveur de classement, ex. 'https://arene.exemple.fr'. VIDE = pas encore de serveur :
     l'écran annonce le classement et propose l'entraînement contre des robots locaux, sans rien envoyer. */
  const URL = 'https://arene.tcnrenov.fr';

  /* ---------- CHIFFRES (à valider par le propriétaire) ----------
     Les points, la variation, les attaques par jour et les robots du classement sont réglés côté serveur
     (arene-serveur/app.py, en haut). Ici : ce que le jeu donne et ses délais. */
  const CHIFFRES = {
    victoire: { or: 80, gemmes: 2 },       // attaque classée gagnée
    defaite: { or: 25, gemmes: 0 },         // attaque classée perdue (rien pour un abandon)
    entrainement: { or: 0, gemmes: 0 },     // combat contre un robot local : aucune récompense
    robots: [['Facile', 0.8], ['Égal', 1], ['Coriace', 1.2]],   // robots d'entraînement : × puissance de ton trio
    delai: 9000                              // ms d'attente d'une réponse du serveur
  };
  const NOMS_ROBOTS = ['Braise-Vieille', 'Petit-Givre', 'Mousse-Lente', 'Dame-Brume', 'Corne-Noire', 'Lune-Rousse',
    'Roc-Pâle', 'Vent-Doux', 'Hurle-Tempête', 'Sombre-Marée', 'Forge-Ardente', 'Œil-de-Jade'];
  const PSEUDO_OK = /^[0-9A-Za-zÀ-ÖØ-öø-ÿŒœ_-]{3,16}$/;

  let B = null;           // pont vers le jeu (installé par le patch)
  const E = { vue: 'choix', onglet: 'att', moi: null, adv: null, tab: null, jr: null, regles: null, msg: '', bad: 0,
    busy: 0, conf: null, edit: 0, attPick: 0, selDef: null, entr: null, vus: [], f: 0, vieux: 0 };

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
      if (r.status === 401 && id && ident() === id) { delete cl().ids[b]; E.moi = null; B.save() }   // identité perdue (serveur remis à zéro)
      throw err(d.code || 'http', d.erreur || ('Erreur ' + r.status), r.status, d);
    }
    return d;
  }
  const dodo = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- format : 3 contre 3 ou 5 contre 5 ---------- */
  const nOwned = () => Object.keys(SV().owned || {}).filter(possede).length;
  function fmt() { if (!E.f) { const f = cl().f; E.f = f === 5 && nOwned() >= 5 ? 5 : 3 } return E.f }
  const q = (f, sep) => f === 5 ? (sep || '?') + 'f=5' : '';         // le 3 contre 3 garde les adresses d'avant
  const cinqOk = () => !!(E.regles && Array.isArray(E.regles.formats) && E.regles.formats.includes(5));
  function changerFormat(f) {
    f = f === 5 ? 5 : 3; if (f === 5 && nOwned() < 5) return dire('Le 5 contre 5 demande 5 dragons débloqués.', 1);
    E.f = f; cl().f = f; B.save();
    E.moi = E.adv = E.tab = E.jr = null; E.vus = []; E.conf = null; E.selDef = null; E.attPick = 0; E.msg = ''; E.bad = 0; E.vieux = 0;
    if (!defIds()) { E.onglet = 'def'; E.selDef = trioDefaut() }        // pas encore de défense dans ce format : on commence par elle
    if (E.vue === 'entrainement') { E.entr = robotsLocaux(); return B.render() }
    B.render(); if (E.vue === 'classee' && ident()) charger(E.onglet);
  }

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
  function specDe(id, f) {
    const o = SV().owned[id], x = { id, l: o.l | 0 || 1, s: o.s | 0 };
    let g = null; try { g = B.gearB(id) } catch (e) { }
    if (g && (g.atk || g.hp || g.spd || g.def)) x.g = { atk: +g.atk || 0, hp: +g.hp || 0, spd: +g.spd || 0, def: +g.def || 0 };
    return x;
  }
  function trioDefaut() {
    const n = fmt(), t = ((n === 5 ? SV().pvp5 : null) || SV().team || []).filter(possede).slice(0, n);
    const ids = Object.keys(SV().owned || {}).filter(possede);
    if (n === 5) ids.sort((a, b) => B.pOwn(b) - B.pOwn(a));
    for (const id of ids) if (t.length < n && !t.includes(id)) t.push(id);
    return t.slice(0, n);
  }
  const kDef = () => fmt() === 5 ? 'def5' : 'def', kAtt = () => fmt() === 5 ? 'att5' : 'att';
  const defIds = () => { const c = cl(), n = fmt(); const t = (c[kDef()] || []).filter(possede).slice(0, n); return t.length === n ? t : null };
  function attIds() { const c = cl(), n = fmt(); let t = (c[kAtt()] || []).filter(possede).slice(0, n); if (t.length < n) t = defIds() || trioDefaut(); return t }
  const pTrio = ids => ids.reduce((a, id) => a + B.pOwn(id), 0);
  const puiss = ids => pTrio(ids);                                   // puissance affichée : la vraie, dans les deux formats
  const tpo = () => null;                                             // choix d'équipe : vraie puissance, vrai niveau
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
    const f = fmt(), joueur = ident();
    E.busy = 1; rafraichir();
    try {
      await envoyer();
      if (ident() !== joueur) { E.busy = 0; return rafraichir() }
      if (f === 5 && !cinqOk()) E.regles = await api('GET', '/api/regles');
      if (f === 5 && !cinqOk()) { E.vieux = 1; E.moi = null; E.busy = 0; return rafraichir() }   // serveur pas encore à jour
      const profil = await api('GET', '/api/moi' + q(f));
      if (ident() !== joueur || fmt() !== f) { E.busy = 0; return rafraichir() }
      E.moi = profil;
      if (f === 5 && E.moi.format !== 5) { E.vieux = 1; E.moi = null; E.busy = 0; return rafraichir() }
      E.vieux = 0;
      // défense : à jour avec les niveaux / étoiles / équipement actuels (envoi automatique si elle a changé)
      const d = defIds();
      if (d) { const eq = d.map(id => specDe(id, f)); if (!memeEquipe(eq, E.moi.equipe)) E.moi = await api('PUT', '/api/moi/equipe' + q(f), { equipe: eq }) }
      if (E.moi.pseudo && E.moi.pseudo !== SV().name) { SV().name = E.moi.pseudo; B.save() }
      if (!E.regles) try { E.regles = await api('GET', '/api/regles') } catch (e) { }
      if (quoi === 'att' && E.moi.equipe) { const r = await api('GET', '/api/adversaires' + q(f)); E.adv = r.adversaires; E.vus = E.adv.map(x => x.id) }
      if (quoi === 'tab') E.tab = await api('GET', '/api/classement' + q(f));
      if (quoi === 'jr') E.jr = await api('GET', '/api/journal' + (saison() && window.AreneStats ? '?revanches=1' + q(f, '&') : q(f)));
      suivreLigue();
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
      if (!defIds()) { E.onglet = 'def'; E.selDef = trioDefaut(); rafraichir(); if (fmt() === 5) charger('def') } else charger('att');
    } catch (e) { E.busy = 0; dire(e.message, 1) }
  }
  async function changerPseudo(nom) {
    nom = String(nom || '').trim().normalize('NFC');
    if (!PSEUDO_OK.test(nom)) return dire('Le pseudo doit faire 3 à 16 caractères : lettres (accents permis), chiffres, _ ou -.', 1);
    E.busy = 1; rafraichir();
    try { const r = await api('PUT', '/api/moi/pseudo', { pseudo: nom }); if (E.moi) E.moi.pseudo = r.pseudo; SV().name = r.pseudo; B.save(); E.edit = 0; E.busy = 0; dire('Pseudo changé : ' + r.pseudo + '.') }
    catch (e) { E.busy = 0; dire(e.message, 1) }
  }
  async function poserDefense() {
    const f = fmt(), t = (E.selDef || []).filter(possede);
    if (t.length !== f) return dire(`Choisis ${f} dragons.`, 1);
    if (f === 5 && !cinqOk()) return dire('Le serveur du classement ne connaît pas encore le 5 contre 5.', 1);
    E.busy = 1; rafraichir();
    try {
      E.moi = await api('PUT', '/api/moi/equipe' + q(f), { equipe: t.map(id => specDe(id, f)) });
      cl()[kDef()] = t.slice(); B.save(); E.busy = 0; E.selDef = null;
      E.adv = null; E.msg = 'Défense enregistrée : elle sera jouée par l’ordinateur quand on t’attaquera.'; E.bad = 0; rafraichir();
    } catch (e) { E.busy = 0; dire(e.message, 1) }
  }
  async function autres() {
    E.busy = 1; rafraichir();
    try { const r = await api('GET', '/api/adversaires?sauf=' + encodeURIComponent(E.vus.slice(-9).join(',')) + q(fmt(), '&')); E.adv = r.adversaires; E.vus = E.vus.concat(E.adv.map(x => x.id)).slice(-12); E.msg = '' }
    catch (e) { E.msg = e.message; E.bad = 1 }
    E.busy = 0; rafraichir();
  }

  /* ---------- combat ---------- */
  function lancer(mine, theirs, nom, info) {
    const envs = B.envs(), env = envs[Math.random() * envs.length | 0] || 'volcan', f = info.f = fmt();
    const foes = theirs.filter(x => x && B.byId(x.id)).slice(0, f).map(x =>   // niveaux, étoiles, équipement donnés par le serveur
      ({ id: x.id, l: x.l | 0 || 1, s: x.s | 0, g: x.g ? { atk: +x.g.atk || 0, hp: +x.g.hp || 0, spd: +x.g.spd || 0, def: +x.g.def || 0 } : 0 }));
    E.conf = null; E.msg = '';
    /* 5 contre 5 : comme le duel en ligne, tous les paliers de chef pour les deux équipes (inchangé le 12/12). camps.js ne lit le palier
       qu'au départ du combat (Camps.depart, appelé pendant beginBattle) : on le fixe le temps de cet appel seulement. */
    const C = window.Camps, pal = f === 5 && C, avant = pal ? C.palTest : null;
    if (pal) C.palTest = { 0: C.PALIER_EN_LIGNE || 3, 1: C.PALIER_EN_LIGNE || 3 };
    try { B.beginBattle('rank', [mine.slice(0, f).map(x => Object.assign({}, x, { g: x.g || 0 })), foes], env, [pseudo().slice(0, 16), String(nom).slice(0, 16)], { cl: info }) }
    finally { if (pal) C.palTest = avant }
  }
  async function attaquer(i, revanche) {
    const a = revanche ? E.jr && E.jr.defenses[i] : E.adv && E.adv[i]; if (!a || E.busy) return;
    if (revanche && (!a.revanche || !a.ticket || !E.moi || !E.moi.equipe || E.moi.attaques <= 0)) return;
    const f = fmt(), mine = attIds(); if (mine.length !== f) return dire(`Il te faut ${f} dragons pour attaquer.`, 1);
    E.busy = 1; rafraichir();
    try {
      await envoyer();
      if (cl().enc && cl().enc.b === base()) throw err('attente', 'Un résultat reste à envoyer. Réessaie une fois la connexion rétablie.');
      const t = revanche ? await api('POST', '/api/revanche/' + encodeURIComponent(a.ticket) + q(f), {})
        : await api('POST', '/api/attaques' + q(f), { defenseur: a.id });
      if (f === 5 && t.format !== 5) throw err('vieux', 'Le serveur du classement ne connaît pas encore le 5 contre 5.');
      const c = cl(); c.enc = { b: base(), t: t.ticket, d: Date.now(), min: t.duree_min | 0, adv: t.adversaire.pseudo, gain: t.gain, perte: t.perte, v: null };
      if (window.AreneStats) c.enc.bilan = window.AreneStats.depart(t.ticket, f, mine);
      E.jr = null; B.save(); E.busy = 0;
      if (E.moi) E.moi.attaques = t.attaques;
      lancer(mine.map(id => specDe(id, f)), t.adversaire.equipe, t.adversaire.pseudo, { ticket: t.ticket, gain: t.gain, perte: t.perte, adv: t.adversaire.pseudo, robot: t.adversaire.robot });
    } catch (e) { E.busy = 0; E.conf = null; dire(e.message, 1) }
  }
  /* résultat en attente (SV.cl.enc) : envoyé dès que possible, jamais avant la durée minimale */
  let enCours = null;
  function envoyer() { if (!enCours) enCours = envoyer0().finally(() => { enCours = null }); return enCours }
  async function envoyer0() {
    const c = cl(), e = c.enc, joueur = ident(); if (!e || e.v == null || e.b !== base() || !joueur) return null;
    const reste = e.d + (e.min + 1) * 1000 - Date.now(); if (reste > 0) await dodo(Math.min(reste, 60000));
    if (c !== cl() || joueur !== ident()) return null;
    let out;
    try {
      const r = await api('POST', `/api/attaques/${encodeURIComponent(e.t)}/resultat`, { victoire: !!e.v });
      if (c !== cl() || joueur !== ident()) return null;
      out = { va: r.va, ok: 1 };
      if ((r.format || 3) === fmt()) { E.moi = r; out.mouvement = suivreLigue() }
    }
    catch (er) {
      if (er.code === 'reseau' || er.st >= 500 || er.st === 429 || er.code === 'jeton') return { attente: 1 };   // on garde, renvoi plus tard
      out = { va: er.d && er.d.va, refus: er.message };   // ticket déjà compté, expiré, trop rapide : on l'oublie
    }
    if (cl() === c && c.enc && c.enc.t === e.t) {
      if (out.ok && e.bilan && window.AreneStats) window.AreneStats.valider(c, e.bilan);
      delete c.enc; B.save()
    }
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
    const c = cl(); if (c.enc && c.enc.t === i.ticket) { c.enc.v = win; c.enc.f = Date.now(); if (window.AreneStats) c.enc.bilan = window.AreneStats.bilan(G, win) }
    B.save();
    envoyer().then(o => {
      G.rew.etat = !o ? 'perdu' : o.attente ? 'attente' : o.refus ? 'refus' : 'ok';
      if (o && o.va != null) G.rew.va = o.va; if (o && o.refus) G.rew.refus = o.refus;
      if (o && o.mouvement) G.rew.mouvement = o.mouvement;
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
          const c = cl(); if (c.enc && c.enc.t === G.cl.ticket) { c.enc.v = false; c.enc.f = Date.now(); if (window.AreneStats) c.enc.bilan = window.AreneStats.bilan(G, false); B.save() }
          E.msg = `Combat quitté : compté comme une défaite (${plus(-(G.cl.perte | 0))} points).`; E.bad = 0;
          envoyer().then(() => { E.adv = null; charger(E.onglet) });
        }
        return 'pvp';
      }
      if (to === 'pvp' && !(G.cl && G.cl.local)) { E.adv = null; setTimeout(() => charger(E.onglet), 0) }
      return to;
    }
    if (to === 'pvp' && S.screen !== 'pvp') { E.vue = 'choix'; E.msg = ''; E.conf = null; E.edit = 0 }
    return to;
  }

  /* ---------- entraînement (robots locaux, rien n'est envoyé) ---------- */
  // plafonds d'équipement (mêmes valeurs que equipement_max du serveur et GMAX du jeu)
  const GMAX = { atk: 220, hp: 270, spd: 136, def: 179 };
  // puissance d'une fiche {id,l,s,g} : même calcul que pOwn() du jeu (équipement compris)
  function puissX(x) {
    const c = B.byId(x.id), g = x.g || { atk: 0, hp: 0, spd: 0, def: 0 };
    return Math.round(B.power(c, x.l, x.s || 0) * (1 + (g.atk * .55 + g.hp * .3) / 100) + g.spd * 1.2 + g.def * 2);
  }
  function robotsLocaux() {
    const noms = NOMS_ROBOTS.slice().sort(() => Math.random() - .5);
    // 3 ou 5 contre 5 : robots réglés sur la vraie puissance de ton équipe (× 0,8 / 1 / 1,2).
    // Niveau d'abord ; au niveau maximum, étoiles puis équipement, pour que Facile < Égal < Coriace reste vrai
    // même contre une équipe très forte (niveau 90, 5 étoiles, équipée).
    const n = fmt(), mes = attIds(), cible = pTrio(mes) / Math.max(1, mes.length), et = Math.round(mes.reduce((a, id) => a + (SV().owned[id].s | 0), 0) / Math.max(1, mes.length));
    const pool = B.R.filter(c => !c.npc && !c.mob && c.rar !== 'L');   // !c.mob : les créatures de mobs_campagne.js ne sont pas des dragons jouables
    const regler = (id, but) => {
      const x = { id, l: 1, s: et };
      while (x.l < B.MAXLVL && puissX({ id, l: x.l + 1, s: x.s }) <= but) x.l++;
      if (x.l >= B.MAXLVL) {
        while (x.s < 5 && puissX({ id, l: x.l, s: x.s + 1 }) <= but) x.s++;
        let k = 0; const gk = k => ({ atk: Math.round(GMAX.atk * k) / 100, hp: Math.round(GMAX.hp * k) / 100, spd: Math.round(GMAX.spd * k) / 100, def: Math.round(GMAX.def * k) / 100 });
        while (k < 100 && puissX({ id, l: x.l, s: x.s, g: gk(k + 1) }) <= but) k++;
        if (k) x.g = gk(k);
      }
      return x;
    };
    return CHIFFRES.robots.map(([niv, f], k) => {
      const ids = []; while (ids.length < n && ids.length < pool.length) { const c = pool[Math.random() * pool.length | 0]; if (!ids.includes(c.id)) ids.push(c.id) }
      return { pseudo: noms[k], niv, equipe: ids.map(id => regler(id, cible * f)) };
    });
  }

  /* ---------- clics ---------- */
  function action(a, v) {
    if (a === 'signaler') {
      const ligne = E.tab?.lignes?.find(x => x.pseudo === v && !x.moi && !x.robot);
      if (ligne && ident() && window.GuildeEcrans?.signaler)
        GuildeEcrans.signaler(v, {source:'classement', format:fmt(), nom:v}, api);
      return;
    }
    if (a === 'prime') return reclamer(+v);
    if (a === 'rev') return attaquer(+v, true);
    if (E.busy && ['tab', 'go', 'poser', 'autres', 'reessai', 'edit'].includes(a)) return;
    if (a === 'fmt') { if (!E.busy) changerFormat(+v); return }
    if (a === 'chef5') { const [k, id] = v.split(':'), t = k === 'def' ? E.selDef : cl()[kAtt()] = attIds().slice(); const i = t ? t.indexOf(id) : -1; if (i > 0) { t.splice(i, 1); t.unshift(id); B.save() } return B.render() }
    if (a === 'mode') { E.vue = v; E.msg = ''; E.conf = null; E.edit = 0; if (v === 'classee' && !E.busy) { E.regles = null; E.vieux = 0; E.moi = E.adv = E.jr = E.tab = null; if (ident()) charger(E.onglet) } if (v === 'entrainement') E.entr = robotsLocaux(); return B.render() }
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
      return lancer(attIds().map(id => specDe(id)), r.equipe, r.pseudo, { local: 1, adv: r.pseudo, niv: r.niv });
    }
    if (a === 'nouv') { E.entr = robotsLocaux(); return B.render() }
    if (a === 'reessai') { E.msg = ''; E.bad = 0; return charger(E.onglet) }
  }
  function choisir(attr, id) {
    const n = fmt();
    if (attr === 'cld') { const t = E.selDef || (E.selDef = (defIds() || []).slice()); const i = t.indexOf(id); if (i >= 0) t.splice(i, 1); else if (t.length < n) t.push(id); return B.render() }
    if (attr === 'cla') { const c = cl(); const t = (c[kAtt()] || attIds()).filter(possede).slice(0, n); const i = t.indexOf(id); if (i >= 0) t.splice(i, 1); else if (t.length < n) t.push(id); c[kAtt()] = t; B.save(); return B.render() }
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

  /* ---------- saisons : le serveur décide des paliers et des gains ---------- */
  function saison() {
    const s = E.moi && E.moi.saison;
    return s && Array.isArray(s.ligues) && s.ligues.length && ident() ? s : null;
  }
  const cleFormat = () => [base(), ident().id, fmt()].join('/');
  function suivreLigue() {
    const s = saison(); if (!s) return;
    const c = cl(), k = cleFormat(), ligues = c.ligues || (c.ligues = {});
    const avant = ligues[k], rang = s.ligues.findIndex(x => x.nom === s.ligue);
    if (rang < 0 || (avant && avant.numero === s.numero && avant.rang === rang)) return;
    ligues[k] = { numero: s.numero, rang }; B.save();
    if (!avant || avant.numero !== s.numero) return;
    const msg = (rang > avant.rang ? 'Promotion en ligue ' : 'Rétrogradation en ligue ') + s.ligue;
    if (window.SonMoment) SonMoment.joue(rang > avant.rang ? 'ligue' : 'recul', { suite: 1 });
    E.msg = msg; E.bad = 0;
    return msg;
  }
  function primes(s) {
    const etats = (cl().primes || {})[cleFormat()] || {};
    const liste = new Map((s.recompenses || []).map(x => [x.numero, x]));
    // Une demande acceptée dont la réponse s’est perdue ne figure plus dans la liste serveur.
    for (const x of Object.values(etats)) if (x && x.cle) liste.set(x.numero, x);
    return [...liste.values()].filter(x => etats[x.numero] !== true);
  }
  const butinSaison = x => `${Number(x.or).toLocaleString('fr-FR')} or · ${Number(x.gemmes)} gemmes`;
  async function reclamer(numero) {
    const s = saison(); if (E.busy || !s || !Number.isSafeInteger(numero)) return;
    const lot = primes(s).find(x => x.numero === numero); if (!lot) return;
    const sv = SV(), id = ident(), f = fmt(), k = cleFormat(), c = cl();
    const registre = c.primes || (c.primes = {}), etats = registre[k] || (registre[k] = {});
    E.busy = 1; E.msg = ''; E.bad = 0; rafraichir();
    try {
      if (!etats[numero]) {
        const cle = Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join('');
        etats[numero] = { numero, cle, ligue: lot.ligue, or: lot.or, gemmes: lot.gemmes };
        B.save();
      }
      const { cle } = etats[numero];
      const r = await api('POST', '/api/saisons/' + numero + '/recompense' + q(f), { cle });
      if (SV() !== sv || ident() !== id || c !== cl() || etats[numero].cle !== cle) return;
      if (r.numero !== numero || ![r.or, r.gemmes].every(x => Number.isSafeInteger(x) && x >= 0))
        throw err('prime', 'Récompense non confirmée. Réessaie dans un instant.');
      etats[numero] = true; sv.gold += r.or; sv.gems += r.gemmes; B.save();
      if (window.SonMoment) SonMoment.joue('recompense');
      E.msg = `Saison ${numero} · ${r.ligue} — Tu reçois ${butinSaison(r)}.`;
    } catch (e) {
      if (SV() !== sv || ident() !== id) return;
      if (e.code === 'prix_retire') { etats[numero] = true; B.save() }
      E.msg = e.message; E.bad = 1;
    } finally { E.busy = 0; rafraichir() }
  }

  /* ---------- affichage ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const por = id => { const c = B.byId(id); return c ? B.pic(c) : '' };
  const tete = (t, retour) => B.nav(t, 'pvp', retour || 'Arène').replace('data-go="pvp"', 'data-cl="mode:choix"');
  const note = () => E.msg ? `<p class="note${E.bad ? ' bad' : ''} clmsg" role="status">${esc(E.msg)}${E.bad && base() ? ' <button class="btn ghost clmini" data-cl="reessai">Réessayer</button>' : ''}</p>` : '';
  function trio(eq, niv) {
    return `<span class="cltrio${(eq || []).length > 3 ? ' c5' : ''}">${(eq || []).map((x, k) => { const id = x.id || x, c = B.byId(id); if (!c) return ''; const l = x.l; return `<span class="clm${k === 0 ? ' chef' : ''}" title="${esc(c.name)}${l ? ' · niv. ' + l : ''}">${B.pic(c)}${niv && l ? `<i>${l}</i>` : ''}</span>` }).join('')}</span>`;
  }

  function vueChoix() {
    return tete('Arène en ligne', 'Menu').replace('data-cl="mode:choix"', 'data-go="home"') + `<main class="pg clp">
    <div class="clch">
     <button class="clcard" data-cl="mode:direct"><b>Duel en direct (code)</b><span>3 contre 3 ou 5 contre 5 en même temps, chacun sur son appareil. Crée une partie et envoie le code à ton adversaire.</span></button>
     <button class="clcard hot" data-cl="mode:classee"><b>Arène classée</b><span>3 contre 3 ou 5 contre 5, un classement pour chaque. Pose ton équipe de défense, attaque celles des autres quand tu veux : chaque combat fait monter ou descendre ton classement.</span></button>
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
  /* choix du format + aide « chef » pour le 5 contre 5 */
  function formats() {
    const f = fmt(), n5 = nOwned() >= 5;
    return `<div class="sortbar clfmt" role="group" aria-label="Format">${[3, 5].map(k => `<button class="chip${f === k ? ' on' : ''}" data-cl="fmt:${k}"${k === 5 && !n5 || E.busy ? ' disabled' : ''}>${k} contre ${k}</button>`).join('')}${n5 ? '' : '<small class="sub">Le 5 contre 5 demande 5 dragons débloqués.</small>'}</div>`;
  }
  const regle5 = () => `<p class="sub cl5r">5 contre 5 : les dragons combattent tels qu’ils sont (niveau, étoiles, équipement) et chaque chef a tous ses paliers (comme le duel en ligne).</p>`;
  function chef5(kind, list) {   // barre du chef de camps.js (palier « en ligne »), ses boutons rebranchés sur notre liste
    if (fmt() !== 5 || !window.Camps || !Camps.barre || !list || !list.length) return '';
    try { return Camps.barre('pvp', list).replace(/data-x="cpchef:pvp:/g, `data-cl="chef5:${kind}:`) } catch (e) { return '' }
  }
  function vueVieux() {
    return `<div class="clvide"><h2>Le 5 contre 5 classé arrive bientôt</h2>
    <p class="sub">Le serveur du classement n’est pas encore à jour pour le 5 contre 5. Ton classement 3 contre 3 marche toujours.</p>
    <div class="rowb l"><button class="btn big" data-cl="fmt:3">Classé 3 contre 3</button><button class="btn ghost" data-cl="mode:entrainement">S’entraîner à 5 contre des robots</button><button class="btn ghost" data-cl="reessai">Réessayer</button></div></div>`;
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
  const insignes = { Bronze: 'bronze', Argent: 'argent', Or: 'or', Platine: 'platine', Diamant: 'diamant', 'Maître': 'maitre', 'Légende': 'legende' };
  const couleursLigue = { bronze: '#efac77', argent: '#dce3f2', or: '#ffcf62', platine: '#74deff', diamant: '#aabaff', maitre: '#d4a3ff', legende: '#ffea84' };
  const couleurLigue = nom => Object.hasOwn(insignes, nom) ? couleursLigue[insignes[nom]] : 'var(--gold)';
  const insigne = nom => Object.hasOwn(insignes, nom) ? `<img alt="" width="44" height="44" src="img/icons/rank_${insignes[nom]}.webp?v=296">` : '';
  function bandeauSaison() {
    const s = saison(); if (!s) return '';
    const i = s.ligues.findIndex(x => x.nom === s.ligue), ici = s.ligues[i], suite = s.ligues[i + 1];
    if (!ici) return '';
    const lot = s.ligues.find(x => x.nom === s.meilleure) || ici;
    const pts = Number(E.moi.points), restant = Math.max(0, s.fin - s.maintenant);
    const temps = restant >= 86400 ? Math.floor(restant / 86400) + ' j ' + Math.floor(restant % 86400 / 3600) + ' h' : hm(restant);
    const pct = suite ? Math.max(0, Math.min(100, (pts - ici.seuil) * 100 / Math.max(1, suite.seuil - ici.seuil))) : 100;
    return `<section class="clsaison" style="--ligue:${couleurLigue(s.ligue)}" aria-label="Saison classée">
      <div class="clpalier">${insigne(s.ligue)}<span><small>Saison ${esc(s.numero)} · fin dans ${temps}</small><strong>${esc(s.ligue)}</strong></span></div>
      <div class="clobjectif"><b>${suite ? `Encore ${Math.max(0, suite.seuil - pts)} pts pour passer en ${esc(suite.nom)}` : 'Ligue maximale'}</b>
        <div class="clbarre" role="progressbar" aria-label="Progression en ${esc(s.ligue)}" aria-valuenow="${Math.floor(pct)}"><div style="width:${pct}%"></div></div>
        <small>${i ? `Rétrogradation en ${esc(s.ligues[i - 1].nom)} sous ${Number(ici.seuil)} pts` : 'Aucune rétrogradation en Bronze'}</small></div>
      <details class="clpaliers"><summary>Record · ${esc(lot.nom)} · ${Number(s.record)} pts${s.meilleur_rang ? ' · Meilleur rang #' + Number(s.meilleur_rang) : ''} — Récompenses</summary>
        <p>Saison de 28 jours, jusqu’au ${new Date(s.fin * 1000).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}. Tes points de départ pour la prochaine saison seront à mi-chemin entre ton score final et 1 000.</p>
        <p>${s.participe ? 'Ta récompense de fin de saison est garantie, même en cas de rétrogradation.' : 'Termine une attaque classée pour obtenir la récompense de fin de saison.'} La meilleure ligue atteinte détermine le gain.</p>
        <ol>${s.ligues.map(x => `<li${x === lot ? ' class="record"' : ''}>${insigne(x.nom)}<b>${esc(x.nom)}</b><span>${Number(x.seuil)} pts</span><span>${butinSaison(x)}</span></li>`).join('')}</ol>
      </details>
      <small class="clgain">${s.participe ? 'Fin de saison' : 'Après une attaque'} · ${butinSaison(lot)}</small>
      ${primes(s).map(x => `<button class="btn clprime" data-cl="prime:${Number(x.numero)}"${E.busy ? ' disabled' : ''}>Saison ${Number(x.numero)} · ${esc(x.ligue)} — Récupérer ${butinSaison(x)}</button>`).join('')}
    </section>`;
  }
  function hall(t) {
    if (!Array.isArray(t.hall)) return '';
    return `<details class="clhall"><summary>Hall des champions · ${fmt()} contre ${fmt()}</summary>
      ${t.hall.length ? `<ol>${t.hall.map(x => `<li><small>Saison ${Number(x.numero)}</small><b>#${Number(x.rang)} · ${esc(x.pseudo)}</b><span>${esc(x.ligue)} · ${Number(x.points)} pts</span></li>`).join('')}</ol>`
        : '<p class="sub">Les podiums apparaîtront ici dès la fin de la première saison disputée.</p>'}
    </details>`;
  }
  function ongletDef() {
    const m = E.moi, sel = E.selDef, f = fmt();
    if (sel) {
      return `<p class="sub">Choisis ${f} dragons dans l’ordre : le premier est le <b>chef</b>. Ils défendent avec leurs niveaux, étoiles et équipement du moment (mis à jour tout seuls quand ils progressent)${f === 5 ? ', avec tous les paliers de chef' : ''}.</p>
      <div class="clsel">${[0, 1, 2, 3, 4].slice(0, f).map(k => { const id = sel[k], c = id && B.byId(id); return `<span class="clslot${k === 0 ? ' chef' : ''}">${c ? B.pic(c) + `<small>${esc(c.name)}</small>` : '<small>?</small>'}${k === 0 ? '<i>Chef</i>' : ''}</span>` }).join('')}
      <span class="rowb l"><button class="btn" data-cl="poser"${sel.length === f && !E.busy ? '' : ' disabled'}>Enregistrer ma défense</button>${m && m.equipe ? '<button class="btn ghost" data-cl="defno">Annuler</button>' : ''}</span></div>
      ${chef5('def', sel)}${B.teamPick('data-cld', sel, f, tpo())}`;
    }
    if (!m || !m.equipe) return `<p class="sub">Tu n’as pas encore d’équipe de défense.</p><div class="rowb l"><button class="btn big" data-cl="defedit">Choisir ma défense</button></div>`;
    const bl = m.bilan || {};
    return `<div class="cldef">${trio(m.equipe, 1)}<span><b>Ma défense${f === 5 ? ' à 5' : ''}</b><small>Puissance ${pTrio(m.equipe.map(x => x.id).filter(possede))} · jouée par l’ordinateur quand on t’attaque</small><small>Défenses : ${bl.defenses_gagnees | 0} gagnée${bl.defenses_gagnees > 1 ? 's' : ''}, ${bl.defenses_perdues | 0} perdue${bl.defenses_perdues > 1 ? 's' : ''}</small></span></div>
    <div class="rowb l"><button class="btn" data-cl="defedit">Changer ma défense</button></div>`;
  }
  function origine(robot) {
    if (robot == null) return '';
    return robot ? '<i class="clbot">Robot</i>' : '<i class="clbot clhum">Joueur</i>';
  }
  function ongletAtt() {
    const m = E.moi;
    if (m && !m.equipe) return `<p class="sub">Pose d’abord ton équipe de défense : tu apparaîtras dans le classement et tu pourras attaquer.</p><div class="rowb l"><button class="btn big" data-cl="tab:def">Ma défense</button></div>`;
    const mes = attIds(), sans = m && m.attaques <= 0;
    const f = fmt();
    let h = `<div class="clatt"><span class="cllab">${f === 5 ? 'Mon équipe d’attaque' : 'Mon trio d’attaque'}</span>${trio(mes.map(id => specDe(id)), 1)}<small>Puissance ${puiss(mes)}</small><button class="btn ghost clmini" data-cl="attpick">${E.attPick ? 'Fermer' : 'Changer'}</button></div>`;
    if (E.attPick) h += chef5('att', mes) + B.teamPick('data-cla', mes, f, tpo());
    if (sans) h += `<p class="note bad clmsg">Plus d’attaques aujourd’hui : elles reviennent à minuit (dans ${hm(m.recharge)}).</p>`;
    if (!E.adv) return h + `<p class="sub">${E.busy ? 'Recherche d’adversaires…' : ''}</p>`;
    if (!E.adv.length) return h + '<p class="sub">Aucun adversaire pour l’instant.</p>';
    h += `<div class="cladv">${E.adv.map((a, i) => `<div class="clcarte${E.conf === i ? ' on' : ''}">
      <div class="clqui"><b>${esc(a.pseudo)}</b>${origine(a.robot)}<small>${a.points} pts</small></div>
      ${trio(a.equipe, 1)}
      <div class="clvar"><span class="up">Victoire ${plus(a.gain)}</span><span class="dn">Défaite ${plus(-a.perte)}</span></div>
      ${E.conf === i ? `<p class="clwarn">Quitter un combat commencé compte comme une défaite.</p><div class="rowb l"><button class="btn" data-cl="go:${i}"${E.busy || mes.length < f ? ' disabled' : ''}>Lancer le combat</button><button class="btn ghost" data-cl="conf:">Annuler</button></div>`
        : `<button class="btn" data-cl="conf:${i}"${sans || E.busy ? ' disabled' : ''}>Attaquer</button>`}</div>`).join('')}</div>
    <div class="rowb l"><button class="btn ghost" data-cl="autres"${E.busy ? ' disabled' : ''}>Autres adversaires</button><button class="btn ghost" data-cl="mode:entrainement">Entraînement (sans points)</button></div>`;
    return h;
  }
  function ongletTab() {
    const t = E.tab; if (!t) return `<p class="sub">${E.busy ? 'Chargement du classement…' : ''}</p>`;
    const dedans = t.lignes.some(x => x.moi);
    const nom = x => x.moi || x.robot || !window.GuildeEcrans?.signaler || !ident() ? `<b>${esc(x.pseudo)}</b>` :
      `<button class="cl-signal" data-cl="signaler:${esc(x.pseudo)}" aria-label="Signaler ${esc(x.pseudo)}" title="Signaler ce joueur"><b>${esc(x.pseudo)}</b> ⚑</button>`;
    return hall(t) + `<p class="sub">${t.total} équipe${t.total > 1 ? 's' : ''} classée${t.total > 1 ? 's' : ''}. L’ordinateur joue toutes les défenses, y compris celles des joueurs.</p>
    <ol class="cltab">${t.lignes.map(x => `<li data-rang="${Number(x.rang)}" class="${x.moi ? 'moi' : ''}"><span class="clr">${x.rang}</span><span class="cln">${nom(x)}${x.moi ? '' : origine(x.robot)}${x.moi ? '<i class="clyou">toi</i>' : ''}</span>${trio(x.equipe)}<span class="clp2">${x.ligue ? `<small style="color:${couleurLigue(x.ligue)}">${esc(x.ligue)}</small>` : ''}${x.points}</span></li>`).join('')}
    ${!dedans && t.moi && t.moi.rang ? `<li class="moi sep"><span class="clr">${t.moi.rang}</span><span class="cln"><b>${esc(t.moi.pseudo)}</b><i class="clyou">toi</i></span><span></span><span class="clp2">${t.moi.points}</span></li>` : ''}</ol>`;
  }
  function ongletJr() {
    const j = E.jr; if (!j) return `<p class="sub">${E.busy ? 'Chargement…' : ''}</p>`;
    const L = (l, f) => l.length ? `<ul class="cljr">${l.map(f).join('')}</ul>` : '<p class="sub">Rien pour l’instant.</p>';
    return `<h3 class="clh3">Mes défenses</h3>${L(j.defenses, (x, i) => `<li><span>${ilya(x.quand)}</span><span><b>${esc(x.adversaire)}</b> t’a attaqué : ${x.victoire_adverse ? 'ta défense a perdu' : 'ta défense a gagné'}${window.AreneStats ? window.AreneStats.revanche(x, i, E.busy || !E.moi || !E.moi.equipe || E.moi.attaques <= 0, fmt(), B) : ''}</span><b class="${x.variation >= 0 ? 'up' : 'dn'}">${plus(x.variation)}</b></li>`)}
    <h3 class="clh3">Mes attaques</h3>${L(j.attaques, x => `<li><span>${ilya(x.quand)}</span><span>contre <b>${esc(x.adversaire)}</b> : ${x.victoire ? 'victoire' : x.abandon ? 'défaite (abandon)' : 'défaite'}</span><b class="${x.variation >= 0 ? 'up' : 'dn'}">${plus(x.variation)}</b></li>`)}`;
  }
  function vueClassee() {
    if (!base()) return vueAttente();
    if (!ident()) return vuePseudo();
    if (E.vieux && fmt() === 5) return tete('Arène classée') + `<main class="pg clp">${formats()}${note()}${vueVieux()}</main>`;
    if (!E.moi && !E.busy && !E.msg) setTimeout(() => charger(E.onglet), 0);
    const o = E.onglet, T = [['att', 'Attaquer'], ['def', 'Ma défense'], ['tab', 'Classement'], ['jr', 'Journal']];
    if (window.AreneStats) T.push(['stats', 'Stats']);
    const p = o === 'stats' && window.AreneStats ? window.AreneStats.vue(cl(), fmt(), B) : o === 'def' ? ongletDef() : o === 'tab' ? ongletTab() : o === 'jr' ? ongletJr() : ongletAtt();
    return tete('Arène classée') + `<main class="pg clp">${formats()}${entete()}${note()}${bandeauSaison()}${fmt() === 5 ? regle5() : ''}
    <div class="sortbar cltabs" role="tablist">${T.map(([k, n]) => `<button class="chip${o === k ? ' on' : ''}" role="tab" aria-selected="${o === k}" data-cl="tab:${k}"${E.busy ? ' disabled' : ''}>${n}</button>`).join('')}</div>
    <section class="clpan">${p}</section></main>`;
  }
  function vueEntr() {
    if (!E.entr) E.entr = robotsLocaux();
    const mes = attIds(), f = fmt();
    return tete('Entraînement') + `<main class="pg clp">${formats()}<p class="sub">Combats contre des robots, sans points ni récompense, sans rien envoyer. ${f === 5 ? 'Ton équipe' : 'Ton trio'} : ${trio(mes.map(id => specDe(id)), 1)} puissance ${puiss(mes)} <button class="btn ghost clmini" data-cl="attpick">${E.attPick ? 'Fermer' : 'Changer'}</button></p>
    ${f === 5 ? regle5() : ''}${E.attPick ? chef5('att', mes) + B.teamPick('data-cla', mes, f, tpo()) : ''}${note()}
    <div class="cladv">${E.entr.map((r, i) => `<div class="clcarte"><div class="clqui"><b>${esc(r.pseudo)}</b><i class="clbot">robot</i><small>${r.niv}</small></div>${trio(r.equipe, 1)}<small class="sub">Puissance ${r.equipe.reduce((a, x) => a + puissX(x), 0)}</small><button class="btn" data-cl="entr:${i}"${mes.length < f ? ' disabled' : ''}>Combattre</button></div>`).join('')}</div>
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
    if (r.mouvement) pts += `<p class="clres" role="status">${esc(r.mouvement)}</p>`;
    const f5 = i.f === 5 ? ' · 5 contre 5' : '';
    const loot = !i.local && (r.or || r.gemmes) ? `<div class="loot">${r.or ? `<div class="lt gold"><span class="coin"></span><span><b>+${r.or} or</b></span></div>` : ''}${r.gemmes ? `<div class="lt gold" style="animation-delay:.12s"><span class="coin gm"></span><span><b>+${r.gemmes} gemmes</b></span></div>` : ''}</div>` : '';
    return `<div class="endbox t${w ? 0 : 1}"><h2>${w ? 'Victoire' : 'Défaite'}</h2><p>Contre <b>${esc(i.adv || G.names[1])}</b>${f5} · ${G.turn} tour${G.turn > 1 ? 's' : ''}.</p>${pts}${loot}
    <div class="rowb"><button class="btn big" data-cl="retour">${i.local ? 'Entraînement' : 'Arène classée'}</button><button class="btn ghost" data-go="home">Menu</button></div></div>`;
  }
  function decore(h, G) {
    if (!G || G.mode !== 'rank') return h;
    const tag = `<span class="phz clphz">${G.cl && G.cl.local ? 'Entraînement' : 'Arène classée'}${G.cl && G.cl.f === 5 ? ' · 5 contre 5' : ''}</span>`;
    h = h.replace(/(<div class="turn[^"]*">)/, '$1' + tag);
    if (!(G.cl && G.cl.local)) h = h.replace('Confirmer : quitter ?', 'Quitter = défaite ?').replace('>Sûr ?<', '>Défaite ?<');
    return h;
  }
  function regle() {
    const n = E.regles && E.regles.attaques_jour;
    return `<li><b>Arène classée.</b> Deux classements séparés : 3 contre 3 (tes dragons tels qu’ils sont) et 5 contre 5 (tes dragons tels qu’ils sont aussi, avec tous les paliers de chef). Dans chacun, pose une équipe de défense, attaque celles des autres quand tu veux (${n ? n + ' attaques' : 'un nombre limité d’attaques'} par jour et par format) : la défense est jouée par l’ordinateur, chaque combat fait bouger les points des deux joueurs. Quitter un combat commencé compte comme une défaite. Le classement enregistre sur le serveur du jeu ton pseudo, ton équipe de défense et les résultats de tes combats, rien d’autre.</li>`;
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
.cltrio{display:inline-flex;gap:6px;vertical-align:middle}.cltrio.c5{gap:3px}.cltrio.c5 .clm .por{width:32px;height:32px}
.clfmt{padding:6px 0 2px!important;display:flex;gap:8px;align-items:center;flex-wrap:wrap}.cl5r{margin:4px 0!important;font-size:13px}
.cltab .cltrio.c5 .clm .por{width:26px;height:26px}.clm{position:relative;display:inline-block}.clm .por{width:38px;height:38px}
.clm i{position:absolute;right:-5px;bottom:-4px;font:800 11px Inter,sans-serif;font-style:normal;background:#1c1238;color:var(--gold);border:1px solid var(--gold);border-radius:8px;padding:0 4px}
.clm.chef .por{box-shadow:0 0 0 3px var(--gold)}
.clatt,.cldef{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:8px 10px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid var(--line);margin:4px 0 8px}
.cldef>span:last-child{display:grid;gap:2px}.cldef small,.clatt small{color:var(--muted);font-size:13px}.cllab{font-weight:800}
.cladv{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin:8px 0}
.clcarte{display:grid;gap:8px;align-content:start;padding:10px 12px;border-radius:14px;border:2px solid var(--line);background:rgba(255,255,255,.06)}
.clcarte.on{border-color:var(--gold)}.clcarte .btn{min-height:44px}
.clqui{display:flex;gap:6px;align-items:baseline;flex-wrap:wrap}.clqui b{font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:150px}.clqui small{margin-left:auto;color:var(--gold);font-weight:800;font-size:14px}
.clbot,.clyou{font:800 11px Inter,sans-serif;font-style:normal;padding:1px 7px;border-radius:99px;background:rgba(255,255,255,.14);color:var(--muted)}.clyou{background:var(--gold);color:#1c1238}
.clbot.clhum{background:#96e8ce1c;color:#a6f4d8}.clbot{color:#e0d9eb}.cltab .cln i{flex:none}
@media(max-width:480px){.cltab .cln{flex-direction:column;align-items:flex-start;gap:2px}.cltab .cln b{max-width:100%}}
.clvar{display:flex;gap:10px;font-weight:800;font-size:14px}.up{color:#7dff9d}.dn{color:#ff9d8a}
.clwarn{margin:0;font-size:13px;color:#ffd0a8;font-weight:700}
.clsel{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:6px 0 10px}
.clslot{position:relative;display:grid;justify-items:center;gap:2px;width:78px;padding:6px 4px;border-radius:12px;border:2px dashed var(--line);font-size:12px}
.clslot .por{width:46px;height:46px}.clslot.chef{border-color:var(--gold)}.clslot i{position:absolute;top:-9px;font:800 11px Inter,sans-serif;font-style:normal;background:var(--gold);color:#1c1238;border-radius:99px;padding:0 7px}
.cltab{list-style:none;margin:6px 0;padding:0;display:grid;gap:4px}
.cltab .cl-signal{display:flex;align-items:center;gap:6px;min-height:40px;min-width:0;background:transparent;border:0;padding:0;color:#e3cda9;font:inherit;cursor:pointer}
.cltab .cl-signal b{color:#fff4dc}.cltab .cl-signal:hover b,.cltab .cl-signal:focus-visible b{text-decoration:underline}
.cltab li{display:grid;grid-template-columns:40px minmax(0,1fr) auto 64px;gap:8px;align-items:center;padding:4px 10px;border-radius:12px;background:rgba(255,255,255,.05);min-height:46px}
.cltab li.moi{background:rgba(255,209,102,.18);border:1px solid var(--gold)}.cltab li.sep{margin-top:8px}
.cltab .clr{font:400 20px Anton,Impact,sans-serif;color:var(--muted);text-align:center}.cltab .cln{display:flex;gap:6px;align-items:center;min-width:0}
.cltab [data-rang="1"]{--medaille:#ffda75}
.cltab [data-rang="2"]{--medaille:#d2dfef}
.cltab [data-rang="3"]{--medaille:#edab82}
.cltab :is([data-rang="1"],[data-rang="2"],[data-rang="3"]) .clr{display:grid;place-items:center;justify-self:center;width:30px;height:34px;background:linear-gradient(145deg,#fff5db,var(--medaille) 60%,#0003),var(--medaille);color:#241920;clip-path:polygon(0 0,100% 0,100% 75%,50% 100%,0 75%);padding-bottom:4px;box-sizing:border-box}
.cltab .clp2{font-variant-numeric:tabular-nums}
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
.clsaison,.clhall{border:1px solid #e6b36066;border-radius:14px;background:linear-gradient(115deg,#442e28de,#211928ee 55%,#161827eb);padding:10px 14px;margin:8px 0}
.clsaison{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:6px 18px;font-size:14px}
.clpalier{display:flex;align-items:center;gap:8px}.clpalier strong,.clp2 small{display:block}.clpalier strong{font:400 22px Anton,Impact,sans-serif;color:var(--ligue)}
.clsaison{box-shadow:inset 3px 0 var(--ligue)}.clpalier img{filter:drop-shadow(0 2px 6px #0009)}
.clpalier small,.clobjectif small,.clp2 small{color:var(--muted);font-size:12px}
.clbarre{height:6px;margin:5px 0;background:#ffffff25;border-radius:8px;overflow:hidden}.clbarre div{height:100%;background:linear-gradient(90deg,var(--ligue),#fff1c8)}
.clpaliers,.clprime{grid-column:1/-1}.clgain{grid-column:1/-1;color:var(--gold);font-size:13px}
.clpaliers summary,.clhall summary{cursor:pointer;color:var(--gold);font-weight:700;padding:5px 0}
.clpaliers ol,.clhall ol{padding:0;list-style:none;margin:0}.clpaliers li,.clhall li{display:grid;grid-template-columns:30px 1fr 1fr 2fr;gap:6px;align-items:center;border-top:1px solid var(--line);padding:6px 0}.clpaliers li.record{color:var(--gold)}.clpaliers li img{width:28px;height:28px}.clhall li{grid-template-columns:auto minmax(0,1fr) auto;overflow-wrap:anywhere}
.clpaliers li span:last-child{text-align:right}.clprime{white-space:normal!important}
@media(max-width:640px){
 .clsaison{grid-template-columns:1fr;padding:8px 10px}.clpalier span{display:flex;flex-direction:row-reverse;align-items:center;gap:12px}.clpalier img{width:34px;height:34px}
 .clpaliers li{grid-template-columns:30px 1fr auto}.clpaliers li span:last-child{grid-column:2/-1;text-align:left}
 .clhall li{grid-template-columns:auto minmax(0,1fr)}.clhall li span{grid-column:2}
 .cltab li{grid-template-columns:30px minmax(0,1fr) 60px}.cltab li>:nth-child(3){grid-column:2/-1;grid-row:2}.cltab li .clp2{grid-column:3;grid-row:1}
 .clhd .clst{flex:1;padding:5px 8px;min-width:0}.clme{flex-basis:100%}.cljr li{grid-template-columns:minmax(0,1fr) 44px}.cljr li>span:first-child{grid-column:1/-1}
 html.short .cladv{grid-template-columns:repeat(auto-fit,minmax(210px,1fr))}
}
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
  /* suppression du compte (compte.js) : le pseudo, l'équipe et les points quittent aussi le classement du serveur */
  const inscrit = () => !!(B && ident());
  async function retirer() {
    const b = base(), i = ident(); if (!i) return false;
    try { await api('DELETE', '/api/moi') } catch (er) { if (er.st !== 401) throw er }   // 401 : déjà parti
    const x = cl().ids[b]; if (x && x.id === i.id) delete cl().ids[b];   // la partie a pu changer pendant l'attente
    E.moi = null; return true;
  }
  window.Classement = { applyRoster(kind,ids){
    const t=[...new Set(ids)].filter(possede).slice(0,fmt());
    if(kind==='cld')E.selDef=t;
    else if(kind==='cla'){cl()[kAtt()]=t;B.save()}
    B.render();
  }, active: () => !!B && !B.S.pvp && (E.vue === 'classee' || E.vue === 'entrainement'), init, vue, saison, fin, finBox, quitte, decore, regle, CHIFFRES, base, pseudo, inscrit, retirer };
})();
