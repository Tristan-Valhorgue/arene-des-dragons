/* Arène des Dragons — duel en direct par code, relayé par le serveur du jeu (window.Duel).
   Le serveur ne fait que recopier la « présence » de chaque joueur chez l'autre (pseudo, équipe, graine, actions) :
   chaque appareil calcule le combat de son côté, exactement comme avant. Pas de compte, rien de gardé sur le serveur.
   Sans ce fichier (ou si le serveur ne répond pas), le jeu reprend la liaison directe PeerJS d'avant (codes à 4 lettres).
   Codes du serveur : 5 lettres. Adresse du serveur : constante SERVEUR ; ?srv=http://localhost:PORT accepté seulement
   quand la page elle-même est servie en local (essais). */
(function () {
  'use strict';
  const SERVEUR = 'https://arene.tcnrenov.fr';
  const ATTENTE_CREATION = 12000;      // ms : sans réponse du serveur, on passe à la liaison directe
  const CLE_LOCALE = 'arene-duel';    // place en cours (pour prévenir l'autre si la page est rechargée)
  let B = null;
  const D = { ws: null, ouvert: false, code: '', cle: '', place: -1, f: 3, veut: false, pret: false, msg: '', bad: 0,
    pair: null, la: false, vuPair: false, parti: false, essais: 0, reco: 0, moiSrv: null, pingT: 0, creT: 0, info: null,
    frais: false, vu: 0, sonde: 0, sondeT: 0 };   // frais : présence de l'autre reçue depuis la dernière (re)connexion ; vu : dernier message reçu ; sonde : vérification de la liaison en cours

  function base() {
    try {
      const q = new URLSearchParams(location.search).get('srv');
      if (q && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /^http:\/\/(localhost|127\.0\.0\.1):\d{2,5}$/.test(q)) return q;
    } catch (e) { }
    return SERVEUR;
  }
  const SONDE_MS = 5000;
  const dispo = () => !window.__nosrv && typeof WebSocket !== 'undefined' && !!base();
  const S = () => B.S, NET = () => B.NET;

  function peers() {
    const N = NET();
    N.peers = D.pair && D.la && D.ouvert ? [{ id: 'srv' + (1 - D.place), p: D.pair }] : [];
    B.netChanged();
  }
  function garder(o) { try { if (o) localStorage.setItem(CLE_LOCALE, JSON.stringify(o)); else localStorage.removeItem(CLE_LOCALE) } catch (e) { } }
  function tx(m) { if (D.ws && D.ouvert) try { D.ws.send(JSON.stringify(m)) } catch (e) { } }

  function ouvrir(premier) {
    let ws;
    try { ws = new WebSocket(base().replace(/^http/, 'ws') + '/api/duel') } catch (e) { return echec('net') }
    D.ws = ws;
    ws.onopen = () => { if (D.ws !== ws) return; D.ouvert = true; D.frais = false; D.sonde = 0; D.vu = Date.now(); tx(premier); clearInterval(D.pingT); D.pingT = setInterval(() => { if (D.ws !== ws) return; if (Date.now() - D.vu > 30000) sonder(0); else tx({ t: 'ping' }) }, 20000) };
    ws.onmessage = e => {
      if (D.ws !== ws) return;
      D.vu = Date.now(); let m; try { m = JSON.parse(e.data) } catch (er) { return }
      const so = m && m.t === 'pong' ? D.sonde : 0; if (so) { D.sonde = 0; clearTimeout(D.sondeT) }   /* seul le pong termine une vérification : il arrive après tout ce qui attendait */
      recu(m);
      if (so && B && D.ws === ws) try { B.netChanged() } catch (er) { }
    };
    ws.onclose = ev => {
      if (D.ws !== ws) return;
      D.ws = null; D.ouvert = false; D.frais = false; D.sonde = 0; clearTimeout(D.sondeT); clearInterval(D.pingT);
      if (!D.veut) return;
      if (!D.code) return echec('net');                                  // jamais entré dans un salon
      if (ev.code === 4409 || ev.code === 4410) {                           // place reprise, salon fermé
        if (B.G && B.G.mode === 'pvp' && !B.G.over) { D.veut = false; garder(null); D.parti = true; peers(); B.render() }
        return;
      }
      if (ev.code === 4400) return;                                        // erreur annoncée
      peers(); B.render();
      relancer();
    };
  }
  /* la liaison répond-elle ? (retour sur la page, début de mon tour, long silence) : sans message sous 5 s, elle est tenue pour morte */
  function sonder(age) {
    const ws = D.ws; if (!ws || !D.ouvert || !D.code || D.sonde || Date.now() - D.vu < (age || 0)) return;
    D.sonde = Date.now(); tx({ t: 'ping' }); clearTimeout(D.sondeT);
    D.sondeT = setTimeout(() => { if (D.ws === ws && D.sonde) morte(ws) }, SONDE_MS);
  }
  function morte(ws) {
    if (D.ws !== ws) return;
    D.ws = null; D.ouvert = false; D.frais = false; D.sonde = 0; clearInterval(D.pingT);
    try { ws.close() } catch (e) { }
    if (!D.veut || !D.code) return;
    peers(); B.render(); D.essais = 0; relancer();
  }
  function relancer() {
    clearTimeout(D.reco);
    if (!D.veut || !D.code || D.ws) return;
    const ms = Math.min(5000, 500 * Math.pow(2, D.essais++));
    D.reco = setTimeout(() => { if (D.veut && D.code && !D.ws) ouvrir({ t: 'reprendre', c: D.code, k: D.cle }) }, ms);
  }
  function echec(pourquoi) {
    const s = S(), P = s.pvp;
    clearTimeout(D.creT);
    if (P && P.host && !D.code && pourquoi === 'net' && B.p2p()) {        // serveur muet : liaison directe d'avant
      fermer(); NET().kind = 'p2p'; D.msg = ''; return B.pvpJoin(B.pcode(), true);
    }
    fermer();
    if (P && !(B.G && B.G.mode === 'pvp')) s.pvp = null;
    D.msg = pourquoi === 'net' ? 'Le serveur du jeu ne répond pas. Vérifie ta connexion et réessaie.' : pourquoi;
    D.bad = 1; B.render();
  }
  function recu(m) {
    const s = S();
    if (m.t === 'pong') return;
    if (m.t === 'err') {
      D.veut = false; garder(null);
      const enJeu = B.G && B.G.mode === 'pvp' && !B.G.over || !!(s.pvp && s.pvp.state === 'fin');
      if (enJeu) { D.ouvert = false; D.parti = true; peers(); return B.render() }
      return echec(m.erreur || 'Erreur du serveur.');
    }
    if (m.t === 'salon') {
      clearTimeout(D.creT);
      const neuf = !D.code;
      D.code = m.c; D.cle = m.k; D.place = m.place; D.f = m.f; D.essais = 0; D.msg = ''; D.bad = 0;
      garder({ c: m.c, k: m.k, b: base(), t: Date.now() });
      if (neuf) {
        if (!D.veut) return;
        D.pret = true;
        return B.pvpJoin(m.c, m.place === 0, m.f);
      }
      return;
    }
    if (m.t === 'moi') {                       // reconnexion : on renvoie notre présence entière (et on efface le reste)
      const p = {}, srv = m.p || {}, me = NET().me;
      for (const k in srv) if (!(k in me)) p[k] = null;
      Object.assign(p, me); tx({ t: 'p', p });
      return;
    }
    if (m.t === 'pair') {
      if (m.p) { D.vuPair = true; D.parti = false } else if (D.vuPair && s.pvp && (s.pvp.state === 'play' || s.pvp.state === 'fin')) D.parti = true;
      if (m.p && m.p.n != null) m.p.n = window.nomNet(m.p.n);      // nom de l'autre joueur : nettoyé dès l'arrivée
      D.pair = m.p; D.la = !!m.la; D.frais = true;
      return peers();
    }
  }
  function fermer() {
    clearTimeout(D.reco); clearTimeout(D.creT); clearInterval(D.pingT);
    const ws = D.ws; D.ws = null; D.ouvert = false; D.frais = false; D.sonde = 0; clearTimeout(D.sondeT);
    if (ws) try { ws.close() } catch (e) { }
  }
  function remise() { D.code = ''; D.cle = ''; D.place = -1; D.pair = null; D.la = false; D.vuPair = false; D.parti = false; D.essais = 0; D.pret = false; D.frais = false }

  /* ---------- appelé par le jeu ---------- */
  function creer(f) {
    fermer(); remise(); D.veut = true; D.msg = ''; D.bad = 0;
    S().pvp = { code: '', host: true, state: 'wait', f, conn: 1 }; B.render();
    D.creT = setTimeout(() => { if (!D.code) echec('net') }, ATTENTE_CREATION);
    ouvrir({ t: 'creer', v: B.PVPV, f });
  }
  function rejoindre(code) {
    fermer(); remise(); D.veut = true; D.msg = ''; D.bad = 0;
    S().pvp = { code, host: false, state: 'wait', conn: 1 }; B.render();
    D.creT = setTimeout(() => { if (!D.code) echec('net') }, ATTENTE_CREATION);
    ouvrir({ t: 'rejoindre', c: code, v: B.PVPV });
  }
  function envoyer(patch) { if (D.code) tx({ t: 'p', p: patch }) }
  function quitter() {
    const avait = D.veut || D.ws; D.veut = false;
    if (D.ouvert && D.code) tx({ t: 'quitter' });
    fermer(); remise(); garder(null);
    if (avait) NET().peers = [];
  }
  const coupe = () => !!(B && D.code && !D.ouvert && S().pvp);
  function texte() {
    if (!B) return '';
    const P = S().pvp;
    if (!P) return D.msg || 'Le serveur du jeu relie vos deux appareils, sans compte. Crée une partie, puis envoie le lien ou le code à ton adversaire.';
    if (!D.code) return P.host ? 'Création de la partie…' : 'Connexion à la partie…';
    if (!D.ouvert) return 'Connexion perdue, reconnexion en cours…';
    if (D.pair && D.la && D.pair.c === P.code) return 'Adversaire connecté.';
    return P.host ? 'Partie ouverte, en attente de l’adversaire.' : 'En attente de l’hôte de la partie…';
  }
  function absent() {
    if (D.parti) return 'Ton adversaire a quitté la partie : l’ordinateur joue à sa place.';
    if (coupe()) return 'Connexion perdue, reconnexion en cours… Si ça dure, l’ordinateur jouera à ta place.';
    return 'Ton adversaire a perdu la connexion : l’ordinateur va jouer à sa place.';
  }
  const enErreur = () => !!(D.bad && D.msg);

  /* ---------- ce que voit l'invité avant de rejoindre ---------- */
  function info(code) {
    code = String(code || '').toUpperCase();
    if (!dispo() || code.length !== 5) { if (D.info) { D.info = null; B.render() } return }
    if (D.info && D.info.code === code) return;
    D.info = { code, attente: 1 }; B.render();
    fetch(base() + '/api/duel/' + code, { cache: 'no-store' }).then(r => r.json().then(j => [r.ok, j])).then(([ok, j]) => {
      if (!D.info || D.info.code !== code) return;
      D.info = ok ? { code, f: j.f === 5 ? 5 : 3, v: j.v, hote: j.hote || '', libre: !!j.libre } : { code, err: 1 };
      B.render();
    }).catch(() => { if (D.info && D.info.code === code) { D.info = { code, net: 1 }; B.render() } });
  }
  function formatInvite() { if (!B) return 0; const s = S(), c = String(s.pcode || '').toUpperCase(); return D.info && D.info.code === c && D.info.f ? D.info.f : 0 }
  function infoHtml() {
    if (!B) return '';
    const i = D.info, c = String(S().pcode || '').toUpperCase(); if (!i || i.code !== c) return '';
    const esc = s => String(s).replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x]);
    if (i.attente) return '<p class="sub">Recherche de la partie…</p>';
    if (i.err) return '<p class="sub bad">Aucune partie ouverte avec ce code.</p>';
    if (i.net) return '<p class="sub bad">Le serveur du jeu ne répond pas.</p>';
    const v = i.v !== B.PVPV ? ' <b>Attention : vous n’avez pas la même version du jeu, rechargez la page tous les deux.</b>' : '';
    return `<p class="sub">Partie ${i.hote ? 'de <b>' + esc(i.hote) + '</b>' : 'trouvée'} · <b>${i.f} contre ${i.f}</b>${i.libre ? '' : ' · déjà complète'}.${v}</p>`;
  }

  /* ---------- page rechargée en pleine partie : on prévient l'autre joueur proprement ---------- */
  function prevenirDepart() {
    let o = null; try { o = JSON.parse(localStorage.getItem(CLE_LOCALE) || 'null') } catch (e) { }
    garder(null);
    if (!o || !o.c || !o.k || o.b !== base() || Date.now() - (o.t || 0) > 3 * 3600e3) return;
    try {
      const ws = new WebSocket(base().replace(/^http/, 'ws') + '/api/duel');
      ws.onopen = () => ws.send(JSON.stringify({ t: 'reprendre', c: o.c, k: o.k }));
      ws.onmessage = e => { try { if (JSON.parse(e.data).t === 'salon') { ws.send('{"t":"quitter"}'); setTimeout(() => ws.close(), 300) } else ws.close() } catch (er) { ws.close() } };
      setTimeout(() => { try { ws.close() } catch (e) { } }, 8000);
    } catch (e) { }
  }

  /* ---------- revanche : « Rejouer » dans le même salon, sans nouveau code + score de la rencontre ----------
     Rien de nouveau côté serveur : tout passe par la présence de chaque joueur, relayée par le salon.
       rj = numéro de la manche que le joueur veut jouer (prêt) ; -numéro = il refuse ; absent = pas encore décidé.
       w  = vainqueur de chaque manche, dans l'ordre (0 = hôte, 1 = invité) : le score se lit pareil des deux côtés.
       sg = numéro de la manche que la graine « s » de l'hôte prépare (l'invité attend la bonne graine).
     Chaque joueur renvoie ses équipes (t, t5 : fiches à jour) et remet ses actions (a) à zéro quand il se dit prêt. */
  const RECOMP_JOUR = window.Limites ? Limites.max('duel') : 10;           // duels en ligne récompensés par jour sur cet appareil (À VALIDER PAR LE PROPRIÉTAIRE)
  const CLE_JOUR = 'arene-duel-jour', CLE_HISTO = 'arene-duel-histo', HISTO_MAX = 40, LENT = 60000;
  const RV = { t0: 0, to: 0 };
  const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : d } catch (e) { return d } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } };
  const jour = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const pl = (n, m) => n + ' ' + m + (n > 1 ? 's' : '');
  /* récompense : la même qu'avant, mais au plus RECOMP_JOUR duels récompensés par jour (le score compte toujours) */
  function plafond() {
    const s = window.Compte && Compte.session && Compte.session(), cle = s ? CLE_JOUR + ':' + s.nom : CLE_JOUR;   // un compteur par compte
    const j = lsGet(cle, {}), n = j.j === jour() ? j.n | 0 : 0;
    lsSet(cle, { j: jour(), n: n + 1 });
    return n >= RECOMP_JOUR ? { gold: 0, gems: 0, plafond: 1 } : {};
  }
  function adv() {
    const P = B && S().pvp; if (!P) return null;
    return (NET().peers || []).find(x => x.id === P.oid && x.p && x.p.c === P.code) || null;
  }
  function score() {
    const P = S().pvp, o = adv(); if (!P) return [0, 0];
    const w = [P.w || '', o && typeof o.p.w === 'string' ? o.p.w : ''].sort((a, b) => b.length - a.length)[0];
    return [0, 1].map(k => w.split('').filter(c => +c === k).length);
  }
  function etatRv() {
    const P = S().pvp, o = adv(), g = (P.g || 1) + 1, me = NET().me;
    return { o, g, moi: me.rj === g, lui: !!o && o.p.rj === g, non: !!o && o.p.rj === -g, parti: D.parti || !o,
      fini: !o || (typeof o.p.w === 'string' ? o.p.w : '').length >= (P.w || '').length };   // fini : l'autre a terminé la manche lui aussi
  }
  function finManche(G) {
    if (!B) return;
    const P = S().pvp; if (!P || G.rvf) return; G.rvf = 1;
    P.g = P.g || 1; P.w = (P.w || '') + (G.winner === 1 ? 1 : 0); P.nm = G.names.slice(); P.me = G.me; P.state = 'fin'; RV.t0 = 0;
    B.netSet({ w: P.w });
    const h = lsGet(CLE_HISTO, {}), k = String(P.nm[1 - P.me] || 'Adversaire').slice(0, 16), x = Array.isArray(h[k]) ? h[k] : [0, 0, 0];
    x[G.winner === G.me ? 0 : 1]++; x[2] = Date.now(); h[k] = x;
    const ks = Object.keys(h).sort((a, b) => (h[b][2] || 0) - (h[a][2] || 0)); ks.slice(HISTO_MAX).forEach(z => delete h[z]);
    lsSet(CLE_HISTO, h);
  }
  /* fiche de chaque dragon (niveau, étoiles, équipement) : les deux appareils construisent les mêmes unités */
  const fiche = l => B.pvpFi ? B.pvpFi(l) : l.join(',');
  const peut5 = o => Object.keys(B.SV.owned || {}).length >= 5 && !!o && String(o.p.t5 || '').split(',').filter(Boolean).length >= 5;
  function demarrer(o, g) {
    const P = S().pvp; P.g = g; P.state = 'play'; RV.t0 = 0; clearTimeout(RV.to);
    B.pvpStart(o);
    if (P.state !== 'play') { P.g = g - 1; P.state = 'fin' }
  }
  /* appelé par netChanged pendant l'entre-deux-manches : démarre quand les deux sont prêts */
  function revanche() {
    if (!B) return false;
    const P = S().pvp; if (!P || P.state !== 'fin') return false;
    const e = etatRv();
    if (e.moi && e.lui && !e.parti && (P.host || e.o.p.sg === e.g)) { demarrer(e.o, e.g); return true }
    const s = S(); if (s.screen === 'pvp' || (s.screen === 'battle' && B.G && B.G.over)) B.render();
    return true;
  }
  function pret() {
    const P = S().pvp; if (!P || P.state !== 'fin') return;
    const e = etatRv(); if (e.parti || !e.fini || B.pvpTeam(P.f || 3).length < (P.f || 3)) return B.render();
    const p = { rj: e.g, a: '' };
    if (P.host) {
      const f = P.f === 5 && peut5(e.o) ? 5 : 3, ev = B.envs(); P.f = f;
      Object.assign(p, { f, t: fiche(B.pvpTeam(f)), s: Math.random() * 1e9 | 0, e: ev[Math.random() * Math.min(5, ev.length) | 0], sg: e.g });
    } else Object.assign(p, { t: fiche(B.pvpTeam(3)), t5: fiche(B.pvpTeam(5)) });   // fiches refaites à chaque manche (dragon monté entre-temps)
    RV.t0 = Date.now(); clearTimeout(RV.to); RV.to = setTimeout(() => { if (S().pvp && S().pvp.state === 'fin') revanche() }, LENT + 500);
    B.netSet(p); revanche();
  }
  function action(a) {
    const P = S().pvp, e = P && P.state === 'fin' ? etatRv() : null;
    if (a === 'pret') return pret();
    if (a === 'non' && e) { B.netSet({ rj: -e.g }); return B.render() }
    if (a === 'annuler' && e) { RV.t0 = 0; B.netSet({ rj: null }); return B.render() }
    if (a === 'equipe') return B.leave('pvp');
    if ((a === 'f3' || a === 'f5') && P && P.host && e && !e.moi) { P.f = a === 'f5' && peut5(e.o) ? 5 : 3; B.netSet({ f: P.f }); return B.render() }
    if (a === 'quitter') { B.pvpLeave(); return B.G ? B.leave('pvp') : B.render() }
  }
  const garde = to => { const P = B && S().pvp; return to === 'pvp' && !!P && P.state === 'fin' };
  /* zone des boutons et du score, refaite à chaque affichage (l'écran de gains garde le reste de la boîte en mémoire) */
  function zone(enVue) {
    const P = S().pvp;
    if (!P || !P.nm) return '<button class="btn big" data-go="pvp">Nouvelle partie</button><button class="btn ghost" data-go="home">Menu</button>';
    const e = etatRv(), sc = score(), a = esc(P.nm[1 - P.me]), G = B.G;
    let h = `<span class="rvsc">${esc(P.nm[P.me])} <b>${sc[P.me]} – ${sc[1 - P.me]}</b> ${a}</span>`;
    const hi = lsGet(CLE_HISTO, {})[String(P.nm[1 - P.me]).slice(0, 16)];
    if (G && G.mode === 'pvp' && G.rew && G.rew.plafond) h += `<span class="rvmsg">Plus de récompense aujourd’hui (${RECOMP_JOUR} duels en ligne par jour) : le score compte toujours.</span>`;
    const eq = enVue ? '' : '<button class="btn ghost" data-rv="equipe">Changer d’équipe</button>';
    const f = P.f || 3, n = B.pvpTeam(f).length, inc = n < f ? ' disabled' : '';   // équipe incomplète : pas de « Prêt »
    if (inc && !e.parti && !e.moi) h += `<span class="rvmsg bad">Ton équipe de ${f} n’est pas complète (${n}/${f}) : ${enVue ? 'touche tes dragons ci-dessous' : 'touche « Changer d’équipe »'}.</span>`;
    if (P.host && f === 5 && e.o && !peut5(e.o) && !e.parti) h += `<span class="rvmsg">${a} n’a pas 5 dragons prêts : la manche se jouera en 3 contre 3 s’il ne complète pas son équipe.</span>`;
    if (e.parti) h += D.parti ? `<span class="rvmsg bad">${a} a quitté la rencontre.</span><button class="btn big" data-rv="quitter">Nouvelle partie</button>` : `<span class="rvmsg bad">${D.ouvert ? a + ' a perdu la connexion : il verra la fin du combat à son retour.' : 'Connexion perdue, reconnexion en cours…'}</span><button class="btn" data-rv="quitter">Quitter</button>`;
    else if (e.non) h += `<span class="rvmsg">${a} ne veut pas rejouer.</span>${e.moi ? '' : `<button class="btn" data-rv="pret"${inc}>Proposer quand même</button>`}<button class="btn big" data-rv="quitter">Quitter</button>`;
    else if (!e.fini && !e.moi) h += `<span class="rvmsg">${a} termine le combat…</span>`;
    else if (e.lui && !e.moi) h += `<span class="rvmsg hot">${a} veut rejouer !</span><button class="btn big" data-rv="pret"${inc}>Accepter</button>${eq}<button class="btn ghost" data-rv="non">Refuser</button>`;
    else if (e.moi) h += `<span class="rvmsg">En attente de ${a}…${RV.t0 && Date.now() - RV.t0 > LENT ? ' Pas de réponse pour l’instant : tu peux attendre ou quitter.' : ''}</span><button class="btn ghost" data-rv="annuler">Annuler</button>`;
    else h += `<button class="btn big" data-rv="pret"${inc}>Rejouer</button>${eq}`;
    if (!e.parti && !e.non) h += '<button class="btn ghost" data-rv="quitter">Quitter</button>';
    if (hi && hi[0] + hi[1] > 0) h += `<span class="rvhi">Contre ${a}, sur cet appareil : ${pl(hi[0], 'victoire')}, ${pl(hi[1], 'défaite')}.</span>`;
    return h;
  }
  function finBoutons(G) { return S().pvp ? '<div class="rowb rvrow"><span class="rvz"></span></div>' : '<div class="rowb"><button class="btn big" data-go="pvp">Nouvelle partie</button><button class="btn ghost" data-go="home">Menu</button></div>' }
  function decore(h, G) {
    try {
      if (!G) return h;
      if (G.mode === 'pvp') {
        if (G.over) return h.replace('<span class="rvz"></span>', `<span class="rvz">${zone()}</span>`);
        const P = S().pvp;
        if (P && (P.g || 1) > 1 && P.nm) { const sc = score(); h = h.replace(/(<div class="turn[^"]*">)/, `$1<span class="phz rvtag">Manche ${P.g} · ${sc[P.me]}–${sc[1 - P.me]}</span>`) }
      } else if (G.mode === 'duel' && !G.over) {
        const d = S().dsc; if (d && d.k === G.names.join('|') && d.w[0] + d.w[1] > 0) h = h.replace(/(<div class="turn[^"]*">)/, `$1<span class="phz rvtag">${d.w[0]}–${d.w[1]}</span>`);
      }
    } catch (e) { }
    return h;
  }
  /* écran de l'arène en ligne entre deux manches : changer d'équipe (et de format pour l'hôte), puis « Prêt » */
  function vue() {
    if (!B) return '';
    const s = S(), P = s.pvp;
    if (!B || !P || P.state !== 'fin' || (B.G && B.G.mode === 'pvp' && !B.G.over)) return '';
    const e = etatRv(), o = e.o, a = esc((P.nm || [])[1 - P.me] || 'Adversaire');
    if (!P.host && o && (+o.p.f === 3 || +o.p.f === 5)) P.f = +o.p.f;
    const f = P.f || 3, team = B.pvpTeam(f), ok5 = P.host && peut5(o);
    const fmt = P.host ? `<div class="names"><span class="sub">Format</span>${[3, 5].map(k => `<button class="btn${f === k ? '' : ' ghost'}" data-rv="f${k}"${k === 5 && !ok5 || e.moi ? ' disabled' : ''}>${k} contre ${k}</button>`).join('')}${ok5 ? '' : '<small class="sub">5 contre 5 : il faut 5 dragons de chaque côté.</small>'}</div>`
      : `<p class="sub">Format choisi par ${a} : <b>${f} contre ${f}</b>.</p>`;
    const choix = e.moi ? `<div class="pick">${team.map(id => { const c = B.byId(id); return c ? `<span class="pk on">${B.pic(c)}<b>${esc(c.name)}</b></span>` : '' }).join('')}</div>`
      : `${window.Camps && Camps.barre ? Camps.barre('pvp', team) : ''}${B.teamPick('data-pvp', team, 99, {capacity:f})}<p class="sub">${team.length >= f ? 'Équipe complète : touche un autre dragon pour remplacer le moins puissant (le chef reste).' : 'Touche tes dragons pour former l’équipe ; le premier est le chef.'}</p>`;
    return B.nav('Revanche') + `<section class="pg rvpg"><h2>Rencontre contre ${a}</h2>${fmt}
    <h3 class="h3c">${f === 5 ? 'Ton équipe de 5' : 'Ton trio'} <small>${team.length}/${f} · puissance ${team.reduce((a, id) => a + (B.pOwn ? B.pOwn(id) : 0), 0)}</small></h3>${choix}
    <div class="rowb rvrow"><span class="rvz">${zone(1)}</span></div></section>`;
  }
  function scoreLocal(G) { if (G && G.over) finLocal(G); const d = S().dsc; return d && d.k === G.names.join('|') ? `<span class="rvsc">${esc(G.names[0])} <b>${d.w[0]} – ${d.w[1]}</b> ${esc(G.names[1])}</span>` : '' }
  function finLocal(G) {
    if (G.dsc) return; G.dsc = 1;
    const s = S(), k = G.names.join('|'); if (!s.dsc || s.dsc.k !== k) s.dsc = { k, w: [0, 0] };
    s.dsc.w[G.winner === 1 ? 1 : 0]++;
  }
  const CSS = `.rvz{display:contents}.rvrow{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;align-items:center;margin-top:12px}
.rvsc{flex-basis:100%;text-align:center;font-weight:800;font-size:18px;margin:2px 0}.rvsc b{font:400 26px Anton,Impact,sans-serif;color:var(--gold);margin:0 8px}
.rvmsg{flex-basis:100%;text-align:center;font-weight:700;font-size:15px}.rvmsg.hot{color:var(--gold)}.rvmsg.bad{color:#ff9d8a}
.rvhi{flex-basis:100%;text-align:center;font-size:13px;color:var(--muted)}.rvtag{background:#6a3fe0!important;color:#fff!important}
html.short .rvsc{font-size:15px}html.short .rvsc b{font-size:21px}html.short .rvmsg{font-size:14px}`;
  let rvPret = false;
  function initRevanche() {
    if (rvPret) return; rvPret = true;
    const st = document.createElement('style'); st.id = 'duel-rv-css'; st.textContent = CSS; document.head.appendChild(st);
    document.addEventListener('click', e => {
      const b = e.target && e.target.closest && e.target.closest('[data-rv]'); if (!b || b.disabled || !B) return;
      e.preventDefault(); e.stopPropagation(); try { B.sfx('ui') } catch (er) { }
      action(b.dataset.rv);
    }, true);
  }

  function init(b) {
    B = b;
    initRevanche();
    if (!dispo()) return;
    prevenirDepart();
    const reveil = () => { if (D.veut && D.code && !D.ws) { D.essais = 0; relancer() } else if (D.veut && D.code && D.ouvert) sonder(0) };
    addEventListener('online', reveil);
    addEventListener('offline', () => { if (D.veut && D.code && D.ouvert) sonder(0) });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reveil() });
    // le code tapé et le pseudo survivent aux réaffichages ; 5 lettres = on montre la partie avant de rejoindre
    document.addEventListener('input', e => {
      const t = e.target; if (!t || !t.id) return;
      if (t.id === 'pc') { const v = t.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5); B.S.pcode = v; if (v.length === 5) info(v); else if (D.info) { D.info = null; B.render(); const n = document.getElementById('pc'); if (n) { n.focus(); n.setSelectionRange(99, 99) } } }
      if (t.id === 'pn') B.S.pname = t.value;
    }, true);
    // en 5 contre 5, « nommer chef » range l'équipe de 5 (camps.js ne connaît que celle de 3)
    document.addEventListener('click', e => {
      const x = e.target && e.target.closest && e.target.closest('[data-x^="cpchef:pvp:"]'); if (!x || B.pvpF() !== 5) return;
      e.preventDefault(); e.stopPropagation();
      const id = x.dataset.x.slice(12), SV = B.SV, t = B.pvpTeam(5).slice(), i = t.indexOf(id);
      if (i > 0) { t.splice(i, 1); t.unshift(id) } SV.pvp5 = t; B.save(); B.render();
    }, true);
    if (B.S.pcode && B.S.pcode.length === 5) info(B.S.pcode);
  }

  window.Duel = { init, dispo, creer, rejoindre, envoyer, quitter, coupe, sonde: sonder, texte, absent, enErreur, info, infoHtml, formatInvite, base, get etat() { return D },
    plafond, finManche, finLocal, finBoutons, scoreLocal, garde, revanche, vue, decore, score, RECOMP_JOUR };
})();
