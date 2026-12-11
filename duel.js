/* Arène des Dragons — duel en direct par code, relayé par le serveur du jeu (window.Duel).
   Le serveur ne fait que recopier la « présence » de chaque joueur chez l'autre (pseudo, équipe, graine, actions) :
   chaque appareil calcule le combat de son côté, exactement comme avant. Pas de compte, rien de gardé sur le serveur.
   Sans ce fichier (ou si le serveur ne répond pas), le jeu reprend la liaison directe PeerJS d'avant (codes à 4 lettres).
   Codes du serveur : 5 lettres. Adresse du serveur : constante SERVEUR ; ?srv=http://localhost:PORT accepté seulement
   quand la page elle-même est servie en local (essais). */
(function () {
  'use strict';
  const SERVEUR = 'https://arene.tcnrenov.fr';
  const ATTENTE_CREATION = 6000;      // ms : sans réponse du serveur, on passe à la liaison directe
  const CLE_LOCALE = 'arene-duel';    // place en cours (pour prévenir l'autre si la page est rechargée)
  let B = null;
  const D = { ws: null, ouvert: false, code: '', cle: '', place: -1, f: 3, veut: false, pret: false, msg: '', bad: 0,
    pair: null, la: false, vuPair: false, parti: false, essais: 0, reco: 0, moiSrv: null, pingT: 0, creT: 0, info: null };

  function base() {
    try {
      const q = new URLSearchParams(location.search).get('srv');
      if (q && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /^http:\/\/(localhost|127\.0\.0\.1):\d{2,5}$/.test(q)) return q;
    } catch (e) { }
    return SERVEUR;
  }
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
    ws.onopen = () => { if (D.ws !== ws) return; D.ouvert = true; tx(premier); clearInterval(D.pingT); D.pingT = setInterval(() => tx({ t: 'ping' }), 20000) };
    ws.onmessage = e => { if (D.ws !== ws) return; let m; try { m = JSON.parse(e.data) } catch (er) { return } recu(m) };
    ws.onclose = ev => {
      if (D.ws !== ws) return;
      D.ws = null; D.ouvert = false; clearInterval(D.pingT);
      if (!D.veut) return;
      if (!D.code) return echec('net');                                  // jamais entré dans un salon
      if (ev.code === 4400 || ev.code === 4409 || ev.code === 4410) return;  // erreur annoncée, place reprise, salon fermé
      peers(); B.render();
      relancer();
    };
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
      const enJeu = B.G && B.G.mode === 'pvp' && !B.G.over;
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
      if (m.p) { D.vuPair = true; D.parti = false } else if (D.vuPair && s.pvp && s.pvp.state === 'play') D.parti = true;
      D.pair = m.p; D.la = !!m.la;
      return peers();
    }
  }
  function fermer() {
    clearTimeout(D.reco); clearTimeout(D.creT); clearInterval(D.pingT);
    const ws = D.ws; D.ws = null; D.ouvert = false;
    if (ws) try { ws.close() } catch (e) { }
  }
  function remise() { D.code = ''; D.cle = ''; D.place = -1; D.pair = null; D.la = false; D.vuPair = false; D.parti = false; D.essais = 0; D.pret = false }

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
    if (D.parti) return 'Ton adversaire a quitté la partie. Tu peux quitter (pas de récompense).';
    if (coupe()) return 'Connexion perdue, reconnexion en cours… Si rien ne revient, quitte la partie.';
    return 'Ton adversaire n’est plus connecté (téléphone en veille ?). On l’attend encore quelques minutes ; tu peux aussi quitter.';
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

  function init(b) {
    B = b;
    if (!dispo()) return;
    prevenirDepart();
    const reveil = () => { if (D.veut && D.code && !D.ws) { D.essais = 0; relancer() } };
    addEventListener('online', reveil);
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

  window.Duel = { init, dispo, creer, rejoindre, envoyer, quitter, coupe, texte, absent, enErreur, info, infoHtml, formatInvite, base, get etat() { return D } };
})();
