/* Arène des Dragons — comptes joueurs (nom + mot de passe), niveau de compte, et partie gardée en ligne.
   Fichier séparé : le jeu marche sans lui (chaque accroche de index.html est gardée par window.Compte).
   Les comptes vivent toujours dans le navigateur (localStorage, stock « local » ci-dessous).
   Si SERVEUR est rempli, la partie d'un compte est en plus gardée sur le serveur du jeu (arene-serveur, routes
   /api/compte…) : même nom + même mot de passe sur l'ordinateur et sur le téléphone = même partie.
   Le mot de passe n'est jamais gardé ni envoyé : sur l'appareil, une empreinte PBKDF2-SHA256 salée (310 000 tours) ;
   vers le serveur, seulement une « clé de connexion » PBKDF2-SHA256 (310 000 tours, sel fixe tiré du nom), et
   seulement à la création, à la connexion, au changement de mot de passe et à la suppression.
   Un invité (pas connecté) n'envoie rien d'ici ; presence.js envoie, lui, un signal « Invité ». SERVEUR vide = aucune requête, comme avant. */
(function () {
  'use strict';
  /* Adresse du serveur des comptes, ex. 'https://arene.tcnrenov.fr'. VIDE = comptes sur l'appareil seulement.
     Ne plus la changer une fois publiée : le lien avec le compte en ligne est rangé par adresse. */
  const SERVEUR = 'https://arene.tcnrenov.fr';
  /* délais de la synchronisation (millisecondes) */
  const SYNC = {
    attente: 4000,        // après une sauvegarde, on attend un peu (plusieurs sauvegardes = un seul envoi)
    ecart: 15000,         // jamais plus d'un envoi toutes les 15 s
    delai: 10000,         // réponse attendue au plus
    verif: 120000,        // page visible : on regarde toutes les 2 minutes si un autre appareil a joué
    reessai: [20000, 60000, 180000, 300000],   // serveur injoignable : on réessaie de plus en plus lentement
    keepalive: 60000      // au-delà (octets), l'envoi « page quittée » n'est pas possible (limite des navigateurs)
  };
  const PFX = 'arene-compte:',          // un enregistrement par compte : arene-compte:<nom en minuscules>
    KSES = 'arene-compte-session',      // { n: nom en minuscules, j: jeton aléatoire } : rester connecté
    KINV = 'arene-compte-invite',       // partie d'invité mise de côté pendant qu'un compte est connecté
    KSEC = 'arene-compte-secours:',     // parties mises de côté lors d'un choix entre deux parties (jamais effacées seules)
    SECMAX = 4,
    ITER = 310000, TE = new TextEncoder(),
    NOM_OK = /^[A-Za-z0-9_-]{3,16}$/;
  /* copie d'un compte refusée par le navigateur (mémoire pleine) : elle attend ici, elle est relue à la place de l'ancienne et réécrite dès que possible */
  const refus = {};
  const ls = {
    get(k) { try { const v = k in refus ? refus[k] : localStorage.getItem(k); return v == null ? null : JSON.parse(v) } catch (e) { return null } },
    set(k, v) { const t = JSON.stringify(v); try { localStorage.setItem(k, t); delete refus[k]; return true } catch (e) { if (k.indexOf(PFX) === 0) refus[k] = t; return false } },
    del(k) { delete refus[k]; try { localStorage.removeItem(k) } catch (e) { } }
  };
  const b64 = a => { let s = ''; for (let i = 0; i < a.length; i++)s += String.fromCharCode(a[i]); return btoa(s) },
    unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)),
    hasard = n => crypto.getRandomValues(new Uint8Array(n)),
    copie = o => JSON.parse(JSON.stringify(o));
  async function empreinte(cle, mdp, sel, iter) {
    const base = await crypto.subtle.importKey('raw', TE.encode(mdp), 'PBKDF2', false, ['deriveBits']),
      m = TE.encode('arene-dragons|compte|' + cle + '|'), s = new Uint8Array(m.length + sel.length); s.set(m); s.set(sel, m.length);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: s, iterations: iter, hash: 'SHA-256' }, base, 256));
  }
  /* clé de connexion envoyée au serveur : même mot de passe + même nom = même clé sur tous les appareils */
  async function cleConnexion(nom, mdp) {
    const base = await crypto.subtle.importKey('raw', TE.encode(mdp), 'PBKDF2', false, ['deriveBits']);
    return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: TE.encode('arene-des-dragons|compte|' + nom.toLowerCase()), iterations: ITER, hash: 'SHA-256' }, base, 256)));
  }
  const egal = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++)d |= a[i] ^ b[i]; return d === 0 };
  const erreur = (code, msg) => { const e = new Error(code); e.code = code; if (msg) e.msg = msg; return e };

  /* ---------- Stock « local » : les comptes de cet appareil ---------- */
  const local = {
    nom: 'local',
    existe(cle) { return !!ls.get(PFX + cle) },
    liste() {
      const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(PFX) === 0) { const r = ls.get(k); if (r && r.nom) out.push(r.nom) } } } catch (e) { }
      return out.sort((a, b) => a.localeCompare(b));
    },
    async creer(nom, mdp, partie, pret) {   // pret : dernier contrôle juste avant d'écrire (le calcul du mot de passe est long)
      const cle = nom.toLowerCase(); if (this.existe(cle)) throw erreur('pris');
      const sel = hasard(16), h = await empreinte(cle, mdp, sel, ITER), jeton = b64(hasard(18));
      const rec = { v: 1, nom, sel: b64(sel), it: ITER, h: b64(h), j: jeton, cree: Date.now(), vu: Date.now(), partie: partie ? copie(partie) : null };
      if (pret) pret();
      if (!ls.set(PFX + cle, rec)) { ls.del(PFX + cle); throw erreur('plein') }
      ls.set(KSES, { n: cle, j: jeton });
      return { nom, cle, jeton };
    },
    /* vrai / faux : le mot de passe correspond-il à l'empreinte gardée sur cet appareil ? */
    async verifie(rec, mdp) { return egal(await empreinte(rec.nom.toLowerCase(), mdp, unb64(rec.sel), rec.it || ITER), unb64(rec.h)) },
    async connecter(nom, mdp) {
      const cle = nom.toLowerCase(), rec = ls.get(PFX + cle); if (!rec) throw erreur('inconnu');
      if (!(await this.verifie(rec, mdp))) throw erreur('mdp');
      return this.ouvrir(cle);
    },
    ouvrir(cle) {   // ouvre la session (mot de passe déjà vérifié)
      const rec = ls.get(PFX + cle); if (!rec.j) rec.j = b64(hasard(18)); rec.vu = Date.now(); ls.set(PFX + cle, rec); ls.set(KSES, { n: cle, j: rec.j });
      return { nom: rec.nom, cle, jeton: rec.j };
    },
    /* le mot de passe a changé sur un autre appareil : l'empreinte de cet appareil suit */
    async remplacerMdp(cle, mdp) {
      const sel = hasard(16), h = b64(await empreinte(cle, mdp, sel, ITER)), rec = ls.get(PFX + cle);   // lu après le calcul, même raison
      rec.sel = b64(sel); rec.it = ITER; rec.h = h; ls.set(PFX + cle, rec);
    },
    /* au chargement de la page : la session tient si le jeton gardé correspond à celui du compte */
    reprendre() {
      const s = ls.get(KSES); if (!s || !s.n || !s.j) return null;
      const rec = ls.get(PFX + s.n); if (!rec || !rec.j || rec.j !== s.j) { ls.del(KSES); return null }
      return { nom: rec.nom, cle: s.n, jeton: s.j };
    },
    sauver(ses, partie) {
      const rec = ls.get(PFX + ses.cle); if (!rec || rec.j !== ses.jeton) return false;
      rec.partie = partie; rec.vu = Date.now(); return ls.set(PFX + ses.cle, rec);
    },
    charger(ses) { const rec = ls.get(PFX + ses.cle); return rec && rec.j === ses.jeton ? rec.partie : null },
    deconnecter(ses) {
      const rec = ls.get(PFX + ses.cle); if (rec && rec.j === ses.jeton) { rec.j = null; ls.set(PFX + ses.cle, rec) }
      ls.del(KSES);
    },
    supprimer(cle) { ls.del(PFX + cle); const s = ls.get(KSES); if (s && s.n === cle) ls.del(KSES) },
    async changerMdp(ses, ancien, nouveau, sansVerif) {
      let rec = ls.get(PFX + ses.cle); if (!rec || rec.j !== ses.jeton) throw erreur('session');
      if (!sansVerif && !(await this.verifie(rec, ancien))) throw erreur('mdp');
      const sel = hasard(16), h2 = await empreinte(ses.cle, nouveau, sel, ITER);
      rec = ls.get(PFX + ses.cle); if (!rec || rec.j !== ses.jeton) throw erreur('session');   // relu : une sauvegarde a pu passer pendant le calcul
      rec.sel = b64(sel); rec.it = ITER; rec.h = b64(h2); rec.j = b64(hasard(18)); ls.set(PFX + ses.cle, rec); ls.set(KSES, { n: ses.cle, j: rec.j });
      return { nom: rec.nom, cle: ses.cle, jeton: rec.j };
    }
  };
  const Stock = local;

  /* ---------- niveau de compte ----------
     XP pour passer du niveau n au niveau n+1 : 40 + 10 n (50, 60, 70…). Niveau 100 au plus (53 460 XP au total). */
  const NMAX = 100, besoin = n => 40 + 10 * n;
  function niveau(xp) {
    let n = 1, x = Math.max(0, Math.floor(xp || 0));
    while (n < NMAX && x >= besoin(n)) { x -= besoin(n); n++ }
    return { n, dans: x, pour: n < NMAX ? besoin(n) : 0, max: n >= NMAX };
  }
  const XP = {
    camp: s => 20 + Math.floor(s / 2),   // 1re victoire d'une étape de campagne (20 à 50)
    campBis: 5,                          // étape déjà faite
    exp: 15, expBoss: 40,                // expédition (combat, boss final)
    dj: f => 30 + 5 * f, djBis: 10,      // donjon : 1er passage d'un étage (35 à 80), puis 10
    tri: 40, triBis: 10,                 // épreuves légendaires
    pvp: 25,                             // victoire en ligne
    quete: 15,                           // palier de quête récupéré
    dragon: 5                            // (rétroactif) chaque dragon possédé en plus des 3 du départ
  };
  /* récompense d'une montée de niveau : 10 gemmes, et un coffre d'argent tous les 5 niveaux */
  const recompense = n => ({ gems: 10, argent: n % 5 === 0 ? 1 : 0 });

  let B = null, ses = null, etat = { onglet: 'cx', msg: '', bad: 0, busy: 0, nom: '', mdp: 0, sup: 0 }, dernier = null;
  const SV = () => B.SV;

  function retro(sv) {
    if (sv.cxr) return 0;
    let x = 0; const ct = sv.ct || {}, st = Math.max(0, sv.stage | 0), dj = Math.max(0, sv.dj | 0);
    for (let s = 1; s <= st; s++)x += XP.camp(s);
    for (let f = 1; f <= dj; f++)x += XP.dj(f);
    const tr = Object.values(sv.tr || {}).reduce((a, b) => a + (b | 0), 0); x += tr * XP.tri;
    x += Math.max(0, (ct.win | 0) - st - dj - tr) * XP.campBis;
    x += Object.values(sv.qd || {}).reduce((a, b) => a + (b | 0), 0) * XP.quete;
    x += Math.max(0, Object.keys(sv.owned || {}).length - 3) * XP.dragon;
    x += Math.min(10, (sv.ex && sv.ex.node) | 0) * XP.exp;
    x += (ct.pvp | 0) * 10;
    sv.cx = (sv.cx | 0) + x; sv.cxr = 1; sv.cn = niveau(sv.cx).n;
    return x;
  }
  /* ajoute de l'XP ; renvoie les niveaux gagnés (récompenses déjà versées) */
  function gagner(n) {
    const sv = SV(); if (!n) return [];
    const avant = niveau(sv.cx).n; sv.cx = (sv.cx | 0) + n; const apres = niveau(sv.cx).n, gains = [];
    for (let l = Math.max(avant, sv.cn || 1) + 1; l <= apres; l++) {
      const r = recompense(l); sv.gems += r.gems; if (r.argent) sv.chests.argent = (sv.chests.argent | 0) + r.argent; gains.push({ l, r });
    }
    sv.cn = Math.max(sv.cn || 1, apres);
    if (gains.length) setTimeout(() => annonce(gains), 350);
    return gains;
  }
  function annonce(gains) {
    const g = gains[gains.length - 1], gem = gains.reduce((a, x) => a + x.r.gems, 0), ar = gains.reduce((a, x) => a + x.r.argent, 0);
    const d = document.createElement('div'); d.className = 'cniv';
    d.innerHTML = `<small>Niveau de compte</small><b>Niveau ${g.l} !</b><span>+${gem} gemmes${ar ? ` · +${ar} coffre${ar > 1 ? 's' : ''} d’argent` : ''}</span>`;
    document.body.appendChild(d); setTimeout(() => d.remove(), 3200);
    if (!window.NiveauRecompense) try { B.sfx('lvl') } catch (e) { }   /* v356 : son annonce, juste après, a son propre son */
  }

  /* =====================================================================================================
     PARTIE EN LIGNE
     Dans l'enregistrement du compte (arene-compte:<nom>), rec.en = { o: adresse du serveur, j: jeton de session,
     v: version en ligne sur laquelle la partie de l'appareil est basée (null = jamais comparée), sale: 1 si la partie
     de l'appareil a changé depuis, pris: 1 si le nom est pris en ligne par un autre mot de passe, maj, t }.
     ===================================================================================================== */
  const estLocal = h => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(h);
  function base() {
    try {   // essais : ?cs=http://127.0.0.1:<port>, accepté seulement quand la page elle-même est en local
      const q = new URLSearchParams(location.search).get('cs');
      if (q && estLocal(location.hostname)) { const u = new window.URL(q); if (estLocal(u.hostname) && /^https?:$/.test(u.protocol)) return u.origin }
    } catch (e) { }
    return SERVEUR ? SERVEUR.replace(/\/+$/, '') : '';
  }
  /* L : état de la synchronisation, en mémoire seulement (k = clé de connexion gardée le temps de la page, pour
     finir une mise en ligne quand le serveur était injoignable ; jamais écrite nulle part) */
  const L = { etat: '', gen: 0, tm: 0, vol: 0, encore: 0, dernier: 0, echecs: 0, k: null, conflit: null, silence: 0, minuteur: 0, distant: 0, ouvert: 0, lien: 0, plein: 0 };
  const perdue = () => !!window.__ongPerdu;   // le jeu est ouvert dans une autre fenêtre : celle-ci n'enregistre plus, donc ne synchronise plus
  const recDe = () => ses ? ls.get(PFX + ses.cle) : null;
  const refusee = () => !!ses && (PFX + ses.cle) in refus;   // la copie du compte n'a pas pu être écrite sur cet appareil
  /* change de session : plus rien de l'ancienne ne compte (minuteur, envoi en route, choix ouvert, clé gardée) */
  function poser(s) {
    ses = s; clearTimeout(L.tm); document.querySelectorAll('.cpov').forEach(x => x.remove());
    Object.assign(L, { etat: '', tm: 0, vol: 0, encore: 0, echecs: 0, k: null, conflit: null, distant: 0, lien: 0, plein: 0 });
  }
  /* à prendre avant chaque attente : la réponse ne vaut que si la session qui l'a demandée est toujours ouverte dans cette page
     (pas de déconnexion, d'autre compte, de mot de passe changé ni d'autre onglet entre-temps), qu'elle soit bonne ou mauvaise */
  function garde() { const s = ses; return () => !!s && ses === s && !perdue() }
  /* le serveur répond de nouveau : le minuteur d'un essai lointain (jusqu'à 5 minutes) ne retient plus le prochain envoi */
  function repondu() { L.echecs = 0; clearTimeout(L.tm); L.tm = 0; if (L.etat === 'hors_ligne') L.etat = 'attente' }
  function en() { const r = recDe(), b = base(); return r && b && r.en && r.en.o === b ? r.en : null }
  function majEn(f) {   // modifie rec.en (créé au besoin) et l'enregistre
    const r = recDe(), b = base(); if (!r || !b) return null;
    if (!r.en || r.en.o !== b) r.en = { o: b, j: null, v: null, sale: 0 };
    f(r.en); ls.set(PFX + ses.cle, r); return r.en;
  }
  async function api(meth, chemin, corps, jeton, keepalive) {
    const b = base(); if (!b) throw erreur('hors');
    const h = {}; if (corps) h['Content-Type'] = 'application/json'; if (jeton) h.Authorization = 'Bearer ' + jeton;
    const ac = new AbortController(), to = setTimeout(() => ac.abort(), SYNC.delai);
    let r;
    try { r = await fetch(b + chemin, { method: meth, headers: h, body: corps ? JSON.stringify(corps) : undefined, signal: ac.signal, cache: 'no-store', credentials: 'omit', mode: 'cors', keepalive: !!keepalive }) }
    catch (e) { throw erreur('reseau') }
    finally { clearTimeout(to) }
    let d = {}; try { d = await r.json() } catch (e) { }
    if (r.status === 503 && d.code === 'maintenance') window.Assistance?.maintenance(true);
    if (!r.ok) { const e = erreur(d.code || 'http', d.erreur); e.st = r.status; e.d = d; throw e }
    return d;
  }
  const horsLigne = er => er && (er.code === 'reseau' || er.code === 'hors' || (er.st >= 500) || er.code === 'trop_de_requetes');

  /* comparaison de deux parties, sans le compteur de sauvegardes ni les réglages propres à l'appareil */
  const VOLUMES = ['volMusic', 'volFx', 'lastMusic', 'lastFx'];   // curseurs du son : à chaque appareil les siens, comme snd
  const IGNORE = { rev: 1, q: 1, qlock: 1, qfix: 1, snd: 1, cine: 1, auto: 1, volMusic: 1, volFx: 1, lastMusic: 1, lastFx: 1 };
  function stable(o, haut) {
    if (Array.isArray(o)) return '[' + o.map(x => stable(x)).join(',') + ']';
    if (o && typeof o === 'object') return '{' + Object.keys(o).filter(k => !(haut && IGNORE[k]) && o[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + stable(o[k])).join(',') + '}';
    return JSON.stringify(o);
  }
  const pareil = (a, b) => !!a && !!b && stable(a, 1) === stable(b, 1);

  /* moment sûr pour remplacer la partie (jamais en plein combat, ouverture de coffre ou choix d'équipe) */
  function sur() {
    if (document.querySelector('.cpov')) return false;
    try { const S = B.S; if (S) return ['battle', 'open', 'draft'].indexOf(S.screen) < 0 }
    catch (e) { }
    return !!document.querySelector('main.cpage');   // sans l'accroche : seulement depuis l'écran du compte
  }
  function surEcranCompte() { try { if (B.S) return B.S.screen === 'compte' } catch (e) { } return !!document.querySelector('main.cpage') }
  function rafraichir() {   // met à jour la ligne d'état de l'écran du compte, sans tout redessiner (formulaires intacts)
    const p = document.getElementById('cpsync'); if (p) p.outerHTML = ligneEtat();
  }
  const mettre = e => { L.etat = e; rafraichir() };

  function adopterSilencieux(p) {   // remplace la partie sans la compter comme une nouveauté de cet appareil
    L.silence++; try { adopter(p) } finally { L.silence-- }
  }
  function adopterDistant(d, annoncer) {
    const avant = recDe() && recDe().partie, change = !pareil(avant, d.partie);
    if (change) adopterSilencieux(d.partie);
    L.gen++;   // un envoi en cours ne doit pas marquer « à jour » une partie qu'il n'a pas envoyée
    majEn(x => { x.v = d.version; x.maj = d.maj; x.sale = 0; x.t = Date.now(); delete x.dt });
    L.distant = 0; mettre('a_jour');
    if (change && annoncer) { if (sur()) B.render(); bulle('Partie mise à jour depuis un autre appareil.') }
    return change;
  }
  function perdSession() {   // jeton refusé (déconnecté ailleurs, mot de passe changé, compte supprimé)
    majEn(x => { x.j = null }); clearTimeout(L.tm); L.tm = 0; mettre('session');
  }

  function marque(p) {   // empreinte courte d'une partie (sans le compteur ni les réglages de l'appareil, comme pareil())
    const s = stable(p, 1); let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) }
    return s.length + '.' + (a >>> 0).toString(36) + (b >>> 0).toString(36);
  }
  function monEnvoi(d) {
    const e = en(); if (!d || !d.partie || !e || !Array.isArray(e.dt) || e.dt.indexOf(marque(d.partie)) < 0) return false;
    majEn(x => { x.v = d.version; x.maj = d.maj; x.sale = 1; delete x.dt }); return true;
  }
  function planifier() {
    const e = en(); if (!e || !e.j || L.conflit || L.etat === 'trop_gros') return;
    if (L.etat !== 'hors_ligne') mettre('attente');
    if (L.tm || L.vol) { if (L.vol) L.encore = 1; return }
    L.tm = setTimeout(() => { L.tm = 0; relancer() }, Math.max(SYNC.attente, L.dernier + SYNC.ecart - Date.now()));
  }
  function reessayer() {
    clearTimeout(L.tm); const d = SYNC.reessai[Math.min(L.echecs, SYNC.reessai.length) - 1] || SYNC.reessai[0];
    L.tm = setTimeout(() => { L.tm = 0; relancer() }, d);
  }
  async function envoyer(keepalive) {
    const ok = garde(), e = en(), rec = recDe();
    if (perdue() || !e || !e.j || !e.sale || e.v == null || L.conflit || !rec || !rec.partie) return;   // v inconnue : suivre() décide d'abord
    if (L.vol) { L.encore = 1; return }
    const texte = JSON.stringify(rec.partie); if (keepalive && texte.length > SYNC.keepalive) keepalive = false;
    L.vol = 1; L.dernier = Date.now(); const g = L.gen; clearTimeout(L.tm); L.tm = 0; mettre('envoi');
    const mq = marque(rec.partie); majEn(x => { x.dt = (Array.isArray(x.dt) ? x.dt.filter(m => m !== mq) : []).concat(mq).slice(-3) });
    try {
      const d = await api('PUT', '/api/compte/partie', { base: e.v == null ? 0 : e.v, partie: rec.partie }, e.j, keepalive);
      if (!ok()) return;
      const x = majEn(x => { x.v = d.version; x.maj = d.maj; x.t = Date.now(); delete x.dt; if (L.gen === g) x.sale = 0 });
      L.echecs = 0; mettre(x && x.sale ? 'attente' : 'a_jour');
      if (rec.partie.guildM && window.Bastion) queueMicrotask(() => Bastion.synchronise());
      if (rec.partie.evt?.saisons) queueMicrotask(() => window.SaisonsEvenements?.synchronise());
    } catch (er) {
      if (!ok()) return;
      if (er.code === 'conflit') {
        const d = er.d || {};
        if (pareil(recDe().partie, d.partie)) { majEn(x => { x.v = d.version; x.maj = d.maj; x.sale = 0 }); mettre('a_jour') }   // c'était déjà la même
        else if (monEnvoi(d)) { L.encore = 1; mettre('attente') }
        else conflit(d);
      } else if (er.st === 401) perdSession();
      else if (er.code === 'trop_gros') mettre('trop_gros');
      else { L.echecs++; mettre('hors_ligne'); reessayer() }
    } finally {
      if (ok()) {
        L.vol = 0;
        if (L.encore) { L.encore = 0; const x = en(); if (x && x.sale) planifier() }
      }
    }
  }
  /* regarde si un autre appareil a joué (lecture légère), et charge sa partie si celle de l'appareil n'a rien de neuf */
  async function verifier() {
    const ok = garde(), e = en(); if (!ses || !e || !e.j || L.vol || L.conflit || document.hidden || perdue()) return;
    let d;
    try { d = await api('GET', '/api/compte', null, e.j) }
    catch (er) { if (!ok()) return; if (er.st === 401) perdSession(); else if (horsLigne(er)) { L.echecs++; mettre('hors_ligne'); reessayer() } return }
    if (!ok() || L.vol || (en() || {}).v !== e.v) return;   // un envoi est parti entre-temps : cette lecture est dépassée
    repondu();
    await suivre(d, true);
  }
  async function suivre(d, annoncer) {   // d = { version, maj } du serveur
    const ok = garde(), e = en(), rec = recDe(); if (!e || !rec) return;
    if (d.version === e.v) { if (e.sale) planifier(); else mettre('a_jour'); return }
    if (d.version === 0 || (e.v != null && d.version < e.v)) {   // rien en ligne (ou base remise à zéro) : on envoie
      majEn(x => { x.v = d.version; x.sale = 1 }); return envoyer();
    }
    if (!sur()) { L.distant = 1; mettre('distant'); clearTimeout(L.tm); L.tm = setTimeout(() => { L.tm = 0; verifier() }, 5000); return }
    let p; try { p = await api('GET', '/api/compte/partie', null, e.j) }
    catch (er) { if (!ok()) return; if (er.st === 401) perdSession(); else { mettre('hors_ligne'); reessayer() } return }
    if (!ok()) return;
    const x = en(), loc = recDe().partie;
    if (!p.partie || x.v !== e.v) return;   // base changée entre-temps (envoi reçu, choix fait) : cette lecture est dépassée
    if (!loc || !loc.owned || pareil(loc, p.partie)) return adopterDistant(p, annoncer);
    if (x.sale && monEnvoi(p)) return envoyer();
    if (x.v != null && !x.sale) { if (sur()) return adopterDistant(p, annoncer); L.distant = 1; return mettre('distant') }
    conflit(p);
  }
  function relancer() {   // serveur revenu, page revenue, minuteur
    if (!ses || !base() || perdue()) return;
    const e = en(), ok = garde();
    if (refusee() && ls.set(PFX + ses.cle, recDe())) rafraichir();   // de la place est revenue sur l'appareil : la copie du compte est enfin écrite
    if (L.lien) return;
    if ((!e || !e.j) && L.k) return L.lien = 1, lier(L.k).finally(() => { if (ok()) L.lien = 0 }).then(r => {   // compte enfin en ligne (ou nom pris) : le message d'attente ne vaut plus
      if (!r) return; if (/Serveur injoignable/.test(etat.msg)) etat.msg = '';
      if (surEcranCompte() && !etat.busy && !etat.mdp && !etat.sup) B.render(); else rafraichir();
    }, () => { });
    if (!e || !e.j) return;
    if (e.sale && e.v != null && !L.conflit) envoyer(); else verifier();
  }

  /* relie la session ouverte sur cet appareil au compte en ligne du même nom (k = clé de connexion).
     Renvoie 'lie', 'mis_en_ligne' ou 'pris' ; lève une erreur si le serveur ne répond pas. */
  async function lier(k) {
    if (!ses) return '';
    const ok = garde(), nom = ses.nom; let d;
    try { d = await api('POST', '/api/comptes/connexion', { nom, cle: k }) }
    catch (er) {
      if (!ok()) return '';
      if (er.code === 'compte_inconnu') {
        try { d = await api('POST', '/api/comptes', { nom, cle: k }) }
        catch (e2) {
          if (!ok()) return '';
          if (e2.code === 'nom_pris') { majEn(x => { x.pris = 1; x.j = null }); L.k = null; mettre('pris'); return 'pris' }
          if (horsLigne(e2)) { L.k = k; L.echecs++; mettre('hors_ligne'); reessayer() }
          throw e2;
        }
        if (!ok()) return '';
        L.k = null; majEn(x => { x.j = d.jeton; x.v = 0; x.sale = 1; x.pris = 0 });
        await envoyer(); return 'mis_en_ligne';
      }
      if (er.code === 'mdp') { majEn(x => { x.pris = 1; x.j = null }); L.k = null; mettre('pris'); return 'pris' }
      if (horsLigne(er)) { L.k = k; L.echecs++; mettre('hors_ligne'); reessayer() }
      throw er;
    }
    if (!ok()) return '';
    L.k = null; repondu();
    majEn(x => { x.j = d.jeton; x.pris = 0 });
    await suivre(d, false);
    return 'lie';
  }

  /* ---------- deux parties : la fenêtre de choix ---------- */
  function resume(p) {
    p = p || {}; const o = p.owned || {};
    return { niv: niveau(p.cx).n, dr: Object.keys(o).length, st: p.stage | 0, or: Math.floor(+p.gold || 0), gem: Math.floor(+p.gems || 0), vic: (p.ct && p.ct.win) | 0 };
  }
  function secours(partie, de) {
    if (!ses || !partie) return true;
    const k = KSEC + ses.cle, l = ls.get(k) || [];
    l.unshift({ t: Date.now(), de, partie: copie(partie) });
    while (l.length > SECMAX) l.pop();
    while (l.length && !ls.set(k, l)) l.pop();   // mémoire pleine : on garde ce qui tient
    return l.length > 0;   // faux : même celle-ci n'a pas pu être gardée
  }
  function conflit(d) {
    L.conflit = { distant: d.partie, version: d.version, maj: d.maj }; clearTimeout(L.tm); L.tm = 0; mettre('conflit');
    montrerConflit();
  }
  function montrerConflit() {
    if (!L.conflit || document.querySelector('.cpov')) return;
    if (!sur() || document.getElementById('dem')) { setTimeout(montrerConflit, 3000); return }
    const rec = recDe(); if (!rec) { L.conflit = null; return }
    const ici = resume(rec.partie), la = resume(L.conflit.distant);
    const carte = (titre, r, quand, v) => `<div class="cpcarte"><h3>${titre}</h3><ul>
      <li><small>Niveau de compte</small><b>${r.niv}</b></li><li><small>Dragons</small><b>${r.dr}</b></li>
      <li><small>Campagne</small><b>étape ${r.st}</b></li><li><small>Victoires</small><b>${r.vic}</b></li>
      <li><small>Or · gemmes</small><b>${r.or} · ${r.gem}</b></li><li><small>Dernière partie</small><b>${quand}</b></li></ul>
      <button class="btn${v === 'ici' ? '' : ' ghost'}" data-cpt="garde:${v}">Garder celle-ci</button></div>`;
    const d = document.createElement('div'); d.className = 'cpov'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'cpovt');
    d.innerHTML = `<div class="cpbox"><h2 id="cpovt">Deux parties existent pour ce compte</h2>
      <p class="sub">« ${esc(ses.nom)} » a avancé à deux endroits : sur cet appareil et en ligne (sur un autre appareil). Choisis celle que tu continues. L’autre n’est pas effacée : elle est mise de côté sur cet appareil (écran du compte, « Parties mises de côté »).</p>
      <div class="cpdeux">${carte('Sur cet appareil', ici, quand(rec.vu), 'ici')}${carte('En ligne', la, L.conflit.maj ? quand(L.conflit.maj * 1000) : '?', 'ligne')}</div></div>`;
    document.body.appendChild(d);
    const b = d.querySelector('button'); if (b) b.focus();
  }
  function choisir(v) {
    const c = L.conflit, rec = recDe(); if (!c || !rec) return;
    document.querySelectorAll('.cpov').forEach(x => x.remove());
    if (!(v === 'ligne' ? secours(rec.partie, 'appareil') : secours(c.distant, 'en ligne'))) return bulle('Mémoire de cet appareil pleine : l’autre partie ne peut pas être mise de côté. Libère de la place, puis choisis (écran du compte).');
    L.conflit = null;
    if (v === 'ligne') {
      adopterDistant({ partie: c.distant, version: c.version, maj: c.maj }, false);
      bulle('Partie en ligne chargée. Celle de cet appareil est mise de côté.');
    } else {
      majEn(x => { x.v = c.version; x.sale = 1; delete x.dt }); envoyer();
      bulle('Partie de cet appareil gardée. Celle qui était en ligne est mise de côté sur cet appareil.');
    }
    B.render();
  }
  /* petit message de quelques secondes, visible sur tous les écrans (les messages du jeu ne s'affichent qu'à l'accueil) */
  function bulle(t) {
    document.querySelectorAll('.cpbulle').forEach(x => x.remove());
    const d = document.createElement('div'); d.className = 'cpbulle'; d.setAttribute('role', 'status'); d.textContent = t;
    document.body.appendChild(d); setTimeout(() => d.remove(), 4500);
  }
  function reprendreSecours(i) {
    if (!ses) return; const k = KSEC + ses.cle, l = ls.get(k) || [], x = l[i]; if (!x) return;
    const l0 = copie(l); l.splice(i, 1); ls.set(k, l);
    if (!secours(copie(SV()), 'appareil')) { ls.set(k, l0); return dire(MSG.plein, 1) }
    adopter(x.partie);   // vraie nouveauté : elle partira en ligne
    dire('Partie reprise. Celle d’avant est à son tour mise de côté.');
  }

  /* ---------- branchement sur le jeu ---------- */
  function choisirPartie() {
    ses = Stock.reprendre(); let retard = 0;
    if (ses) {
      const p = Stock.charger(ses), cur = SV();
      // copie du compte plus ancienne que le jeu (écriture refusée à la dernière visite) : ces progrès ne sont peut-être pas en ligne
      if (p && (cur.rev || 0) > (p.rev || 0) && !pareil(p, cur)) retard = 1;
      // la copie de travail du jeu (localStorage du jeu) appartient à ce compte : on garde la plus récente
      if (p && p.owned && (p.rev || 0) > (cur.rev || 0)) B.charger(copie(p));
    }
    const x = retro(SV()); if (x) { B.save(); B.toast(`Niveau de compte ${niveau(SV().cx).n}, calculé d’après ta progression (${x} XP).`) }
    else if (ses) Stock.sauver(ses, copie(SV()));
    if (retard && en()) majEn(e => { e.sale = 1 });
  }
  function reglages(sv) { const o = {}; ['q', 'qlock', 'qfix', 'snd', 'cine', 'auto', ...VOLUMES].forEach(k => { if (sv[k] != null) o[k] = sv[k] }); return o }
  function adopter(p) { // remplace la partie en cours par p (déjà normalisable)
    const r = reglages(SV()), n = copie(p); VOLUMES.forEach(k => delete n[k]); B.charger(Object.assign(n, r)); retro(SV()); B.save();
  }
  /* entre dans le compte s (mot de passe vérifié) : la partie d'invité est mise de côté, celle du compte est chargée */
  function entrer(s) {
    if (ses && ses.cle === s.cle) return poser(s);
    // la partie d'invité est mise de côté, rendue à la déconnexion ; si le navigateur refuse, on n'entre pas : elle serait perdue
    if (!ses && ((PFX + s.cle) in refus || !ls.set(KINV, copie(SV())))) { Stock.deconnecter(s); throw erreur('plein') }
    L.silence++;
    try {
      const p = Stock.charger(s);
      if (ses) Stock.sauver(ses, copie(SV()));
      poser(s); if (p && p.owned) adopter(p); else B.save();
    } finally { L.silence-- }
  }
  function rendInvite() {   // la partie d'invité revient. Sa mise de côté est effacée AVANT (mémoire pleine : c'est sa place qui permet d'écrire la partie), et remise si cette page n'a plus la main (rien n'a été écrit)
    const inv = ls.get(KINV); ls.del(KINV);
    L.silence++; try { adopter(inv && inv.owned ? inv : B.fresh()) } finally { L.silence-- }
    if (inv && perdue()) ls.set(KINV, inv);
  }
  const dire = (t, bad) => { etat.msg = t; etat.bad = bad ? 1 : 0; etat.busy = 0; B.render() };
  const PERDUE = 'Le jeu est ouvert dans un autre onglet : touche « Reprendre ici », tout en haut, puis recommence.';
  const MSG = {
    inconnu: 'Aucun compte à ce nom sur cet appareil. Un compte créé sur un autre appareil n’est pas encore visible ici.',
    inconnu_partout: 'Aucun compte à ce nom, ni sur cet appareil ni en ligne.',
    mdp: 'Mot de passe incorrect.', pris: 'Ce nom de joueur est déjà pris sur cet appareil.',
    pris_en_ligne: 'Ce nom de joueur est déjà pris en ligne. Choisis-en un autre.',
    perdue: PERDUE,
    plein: 'Le navigateur refuse d’enregistrer (mémoire pleine ou navigation privée).', session: 'Session expirée : reconnecte-toi.',
    reseau: 'Serveur injoignable : vérifie ta connexion et réessaie.', hors_ligne_mdp: 'Il faut être en ligne pour changer le mot de passe de ce compte (il est gardé en ligne).'
  };
  const msgDe = er => (er && (MSG[er.code] || (er.code === 'bloque' || er.code === 'trop_de_connexions' ? `${er.msg} (${Math.ceil(((er.d && er.d.attente) || 60) / 60)} min)` : er.msg))) || 'Échec inattendu : réessaie.';
  const lire = id => { const e = document.getElementById(id); return e ? e.value : '' };
  function verifNom(n) { return NOM_OK.test(n) ? '' : 'Le nom doit faire 3 à 16 caractères : lettres sans accent, chiffres, _ ou -.' }

  /* connexion avec un serveur : le compte peut être sur l'appareil, en ligne, ou les deux */
  async function connexionEnLigne(nom, mdp) {
    const cle = nom.toLowerCase(), rec = ls.get(PFX + cle), ok = rec ? await local.verifie(rec, mdp) : null, k = await cleConnexion(nom, mdp);
    if (perdue()) throw erreur('perdue');
    if (ok) {   // bon mot de passe pour le compte de l'appareil : on entre tout de suite, puis on relie au compte en ligne
      entrer(local.ouvrir(cle));
      let r = '';
      try { r = await lier(k) } catch (er) { if (horsLigne(er)) return `Bon retour, ${ses.nom} ! Serveur injoignable : ta partie sera mise en ligne dès qu’il répondra.`; return `Bon retour, ${ses.nom} ! ${msgDe(er)}` }
      if (r === 'pris') return `Bon retour, ${ses.nom} ! Ce nom est déjà pris en ligne avec un autre mot de passe : ta partie reste jouable ici (voir plus bas pour la mettre en ligne).`;
      if (r === 'mis_en_ligne') return `Bon retour, ${ses.nom} ! Ton compte est maintenant gardé en ligne.`;
      return `Bon retour, ${ses.nom} !`;
    }
    let d;
    try { d = await api('POST', '/api/comptes/connexion', { nom, cle: k }) }
    catch (er) {
      if (er.code === 'compte_inconnu') throw erreur(rec ? 'mdp' : 'inconnu_partout');
      throw er;
    }
    if (perdue()) throw erreur('perdue');
    let p = null;
    if (!rec) {   // compte en ligne, rien sur cet appareil : on le télécharge
      if (d.version > 0) p = await api('GET', '/api/compte/partie', null, d.jeton);
      if (perdue()) throw erreur('perdue');
      const s = await local.creer(d.nom, mdp, p && p.partie, () => { if (perdue()) throw erreur('perdue') });
      const r = ls.get(PFX + cle); r.en = { o: base(), j: d.jeton, v: p ? p.version : null, sale: 0, maj: p && p.maj }; ls.set(PFX + cle, r);
      ls.set(KSES, { n: cle, j: s.jeton });
      entrer(s);
      if (!p) { majEn(x => { x.v = 0; x.sale = 1 }); await envoyer() } else mettre('a_jour');
      return p ? `Bienvenue, ${d.nom} ! Ta partie en ligne est chargée sur cet appareil.` : `Bienvenue, ${d.nom} ! Ta partie actuelle est rattachée à ton compte.`;
    }
    // le mot de passe a changé sur un autre appareil : l'empreinte d'ici suit
    await local.remplacerMdp(cle, mdp);
    if (perdue()) throw erreur('perdue');
    entrer(local.ouvrir(cle));
    majEn(x => { x.j = d.jeton; x.pris = 0 });
    await suivre(d, false);
    return `Bon retour, ${ses.nom} ! Mot de passe mis à jour sur cet appareil.`;
  }
  async function creationEnLigne(nom, mdp) {
    const k = await cleConnexion(nom, mdp); let d = null;
    try { d = await api('POST', '/api/comptes', { nom, cle: k }) }
    catch (er) { if (er.code === 'nom_pris') throw erreur('pris_en_ligne'); if (!horsLigne(er)) throw er }
    poser(await Stock.creer(nom, mdp, SV())); B.save();
    if (!d) { L.k = k; L.echecs = 1; mettre('hors_ligne'); reessayer(); return `Compte « ${nom} » créé sur cet appareil. Serveur injoignable : il sera mis en ligne dès qu’il répondra (garde cette page ouverte, sinon reconnecte-toi plus tard).` }
    majEn(x => { x.j = d.jeton; x.v = 0; x.sale = 1 }); await envoyer();
    return `Compte « ${nom} » créé et gardé en ligne. Ta partie actuelle lui est rattachée.`;
  }

  async function soumettre(f) {
    if (etat.busy) return;
    if (perdue()) return dire(PERDUE, 1);
    if (!(window.crypto && crypto.subtle)) return dire('Ce navigateur ne sait pas chiffrer : ouvre le jeu dans un navigateur récent.', 1);
    const enLigne = !!base();
    if (f === 'cx' || f === 'cr') {
      const nom = lire('cpn').trim(), mdp = lire('cpm'), mdp2 = lire('cpm2'); etat.nom = nom;
      const e = verifNom(nom) || (mdp.length < 6 ? 'Le mot de passe doit faire au moins 6 caractères.' : '') || (f === 'cr' && mdp !== mdp2 ? 'Les deux mots de passe ne sont pas identiques.' : '');
      if (e) return dire(e, 1);
      etat.busy = 1; etat.msg = ''; B.render();
      try {
        if (f === 'cr') {
          if (Stock.existe(nom.toLowerCase())) throw erreur('pris');
          if (enLigne) return dire(await creationEnLigne(nom, mdp));
          poser(await Stock.creer(nom, mdp, SV())); B.save();
          dire(`Compte « ${nom} » créé. Ta partie actuelle lui est rattachée.`);
        } else {
          if (enLigne) return dire(await connexionEnLigne(nom, mdp));
          entrer(await Stock.connecter(nom, mdp));
          dire(`Bon retour, ${ses.nom} !`);
        }
      } catch (er) { dire(msgDe(er), 1) }
      return;
    }
    if (f === 'act' && ses) {   // session ouverte sans lien en ligne : on retape le mot de passe
      const mdp = lire('cpx'); if (mdp.length < 6) return dire('Le mot de passe doit faire au moins 6 caractères.', 1);
      etat.busy = 1; etat.msg = ''; B.render();
      try { dire(await connexionEnLigne(ses.nom, mdp)) } catch (er) { dire(msgDe(er), 1) }
      return;
    }
    if (f === 'ren' && ses) {   // nom pris en ligne : mettre la partie en ligne sous un autre nom
      const nom = lire('cpr').trim(), mdp = lire('cpx2'), e = verifNom(nom) || (mdp.length < 6 ? 'Le mot de passe doit faire au moins 6 caractères.' : '');
      if (e) return dire(e, 1);
      if (Stock.existe(nom.toLowerCase())) return dire(MSG.pris, 1);
      etat.busy = 1; etat.msg = ''; B.render();
      try {
        const k = await cleConnexion(nom, mdp);
        let d; try { d = await api('POST', '/api/comptes', { nom, cle: k }) } catch (er) { throw er.code === 'nom_pris' ? erreur('pris_en_ligne') : er }
        const ancien = ses.cle, partie = copie(SV());
        poser(await Stock.creer(nom, mdp, partie));
        local.supprimer(ancien);   // la partie déménage sous le nouveau nom (elle n'est pas perdue)
        majEn(x => { x.j = d.jeton; x.v = 0; x.sale = 1 }); B.save(); await envoyer();
        dire(`Ta partie est maintenant gardée en ligne sous le nom « ${nom} ». Utilise ce nom sur tes autres appareils.`);
      } catch (er) { dire(msgDe(er), 1) }
      return;
    }
    if (f === 'sup' && ses) {   // supprimer le compte (mot de passe retapé)
      const mdp = lire('cpd'); etat.busy = 1; etat.msg = ''; B.render();
      try {
        const rec = recDe(), e = en(), n = ses.nom;
        if (e && e.j) {
          await api('POST', '/api/compte/supprimer', { cle: await cleConnexion(ses.nom, mdp) }, e.j);
        } else if (!(await local.verifie(rec, mdp))) throw erreur('mdp');
        else if (enLigne && e && !e.pris && e.v != null) throw erreur('session', 'Ce compte est aussi en ligne : reconnecte-le d’abord (mot de passe ci-dessus), puis supprime-le.');
        local.supprimer(ses.cle); ls.del(KSEC + ses.cle); poser(null);
        const K = window.Classement, avecCla = !!(K && K.inscrit && K.inscrit()), retrait = avecCla ? K.retirer().catch(() => false) : false;
        rendInvite();
        etat.sup = 0; etat.onglet = 'cx'; etat.nom = '';
        if (avecCla) { etat.msg = `Compte « ${n} » supprimé.`; etat.bad = 0; B.render() }   // l'écran quitte le compte tout de suite
        const cla = !avecCla ? '' : (await retrait) ? ' Ton pseudo est aussi retiré du classement.' : ' Ton pseudo n’a pas pu être retiré du classement.';
        dire(e && e.j ? `Compte « ${n} » supprimé, en ligne et sur cet appareil. Les autres appareils gardent leur copie, sans lien en ligne.${cla}` : `Compte « ${n} » supprimé de cet appareil.${cla}`);
      } catch (er) { dire(er && er.code === 'session' && er.msg ? er.msg : msgDe(er), 1) }
      return;
    }
    if (f === 'pw' && ses) {
      const a = lire('cpa'), n = lire('cpm'), n2 = lire('cpm2');
      const e = n.length < 6 ? 'Le nouveau mot de passe doit faire au moins 6 caractères.' : n !== n2 ? 'Les deux nouveaux mots de passe ne sont pas identiques.' : '';
      if (e) return dire(e, 1);
      etat.busy = 1; etat.msg = ''; B.render();
      try {
        const x = en();
        if (x && x.j) {   // compte en ligne : le serveur d'abord (les autres appareils devront retaper le nouveau)
          let d; try { d = await api('PUT', '/api/compte/cle', { ancienne: await cleConnexion(ses.nom, a), nouvelle: await cleConnexion(ses.nom, n) }, x.j) }
          catch (er) { if (horsLigne(er)) throw erreur('hors_ligne_mdp'); throw er }
          if (perdue()) return dire('Mot de passe changé en ligne. ' + PERDUE, 1);
          poser(await Stock.changerMdp(ses, a, n, true)); const y = majEn(y => { y.j = d.jeton }); if (y && y.sale) planifier();
          etat.mdp = 0; return dire('Mot de passe changé. Sur tes autres appareils, reconnecte-toi avec le nouveau.');
        }
        if (x && x.v != null && !x.pris) throw erreur('hors_ligne_mdp');
        poser(await Stock.changerMdp(ses, a, n)); etat.mdp = 0; dire('Mot de passe changé.');
      }
      catch (er) { dire(er && er.code === 'mdp' ? 'Mot de passe actuel incorrect.' : msgDe(er), 1) }
    }
  }
  async function action(a, v) {
    if (a === 'tab') { etat.onglet = v; etat.msg = ''; return B.render() }
    if (a === 'pre') { etat.onglet = 'cx'; etat.nom = v; etat.msg = ''; B.render(); const p = document.getElementById('cpm'); if (p) p.focus(); return }
    if (a === 'mdp') { etat.mdp = etat.mdp ? 0 : 1; etat.sup = 0; etat.msg = ''; return B.render() }
    if (a === 'sup') { etat.sup = etat.sup ? 0 : 1; etat.mdp = 0; etat.msg = ''; return B.render() }
    if (perdue()) { document.querySelectorAll('.cpov').forEach(x => x.remove()); L.conflit = null; return dire(PERDUE, 1) }
    if (a === 'garde') return choisir(v);
    if (a === 'voir') return montrerConflit();
    if (a === 'sec') return reprendreSecours(+v);
    if (a === 'charge') { L.distant = 0; return verifier() }
    if (a === 'sync') { L.echecs = 0; return relancer() }
    if (a === 'out' && ses) {
      etat.busy = 1; B.render();
      Stock.sauver(ses, copie(SV()));
      const e = en();
      if (e && e.j && L.etat !== 'hors_ligne') {   // dernier envoi si besoin, puis fermeture de la session en ligne de cet appareil
        for (let i = 0; i < 40 && L.vol; i++) await new Promise(r => setTimeout(r, 250));   // un envoi est déjà en route
        if (en() && en().sale && !L.conflit) { try { await envoyer() } catch (er) { } }
        if (perdue()) return dire(PERDUE, 1);
        const j = en() && en().j; if (j && !(refusee() && en().sale)) { try { await api('POST', '/api/compte/deconnexion', {}, j) } catch (er) { } }
      }
      if (perdue()) return dire(PERDUE, 1);
      const parti = !!(e && e.j && en() && en().v != null && !en().sale), plein = refusee();
      if (plein && !parti) { relancer(); return dire('Déconnexion annulée : la mémoire de cet appareil est pleine et tes derniers progrès ne sont pas encore en ligne. Ils seraient perdus. Libère de la place ou attends que le serveur réponde, puis recommence.', 1) }
      if (e && e.j) majEn(x => { x.j = null });   // hors ligne : la session reste ouverte sur le serveur (effacée au plafond ou après 180 jours)
      const n = ses.nom; Stock.deconnecter(ses); poser(null); rendInvite();
      etat.onglet = 'cx'; etat.nom = n; etat.mdp = 0; etat.sup = 0;
      return dire(`Déconnecté. Ta partie reste enregistrée dans le compte « ${n} »${parti ? plein ? ' en ligne (mémoire de cet appareil pleine : la copie d’ici n’est pas à jour)' : ' (sur cet appareil et en ligne)' : e && e.j ? ' sur cet appareil. Tes derniers progrès n’ont pas pu partir en ligne : ils partiront à ta prochaine connexion ici' : ''}.`);
    }
  }
  document.addEventListener('submit', e => {
    const f = e.target && e.target.closest && e.target.closest('form[data-cpf]'); if (!f) return;
    e.preventDefault(); e.stopPropagation(); soumettre(f.dataset.cpf);
  }, true);
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('[data-cpt]'); if (!b || b.disabled) return;
    e.preventDefault(); try { B.sfx('ui') } catch (er) { } const k = b.dataset.cpt, i = k.indexOf(':'); action(i < 0 ? k : k.slice(0, i), i < 0 ? '' : k.slice(i + 1));
  }, true);
  /* page cachée / quittée : dernier envoi ; page revenue : on regarde si un autre appareil a joué */
  function cache() { const e = en(); if (ses && e && e.j && e.sale && !L.conflit && !L.vol) envoyer(true) }
  document.addEventListener('visibilitychange', () => { if (!base() || !ses) return; if (document.hidden) cache(); else relancer() });
  addEventListener('pagehide', () => { if (base() && ses) cache() });
  addEventListener('online', () => { if (base() && ses) { L.echecs = 0; relancer() } });

  /* ---------- affichage ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function quand(t) {
    if (!t) return '?'; const s = Math.round((Date.now() - t) / 1000);
    if (s < 60) return 'à l’instant'; if (s < 3600) return `il y a ${Math.round(s / 60)} min`; if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
    try { return new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) } catch (e) { return '?' }
  }
  function avatar() { const sv = SV(), id = (sv.team || []).find(i => sv.owned[i]) || Object.keys(sv.owned || {})[0]; try { return id ? B.portrait(id) : '' } catch (e) { return '' } }
  function barre(nv) { return `<i class="cpb"><i style="width:${nv.max ? 100 : Math.round(nv.dans / nv.pour * 100)}%"></i></i>` }
  function puce() {
    if (!B) return ''; const nv = niveau(SV().cx);
    return `<button class="cpuce${ses ? ' on' : ''}" data-go="compte" aria-label="Compte : ${ses ? esc(ses.nom) : 'se connecter'}, niveau ${nv.n}">${avatar()}<span class="cpt"><b>${ses ? esc(ses.nom) : 'Se connecter'}</b><small>Niv. ${nv.n}</small>${barre(nv)}</span></button>`;
  }
  function stats() {
    const sv = SV(), ct = sv.ct || {}, tot = B.nDragons(), tr = Object.values(sv.tr || {}).reduce((a, b) => a + (b | 0), 0);
    return `<div class="cpst">${[['Victoires', ct.win | 0], ['Dragons', `${Object.keys(sv.owned).length} / ${tot}`], ['Campagne', `${sv.stage | 0} / ${B.NSTAGE}`], ['Donjon', `${sv.dj | 0} / 30`], ['Missions légendaires', tr], ['Combats en ligne', ct.pvp | 0]].map(([k, v]) => `<span><small>${k}</small><b>${v}</b></span>`).join('')}</div>`;
  }
  /* ligne d'état de la sauvegarde en ligne (id cpsync : mise à jour sans redessiner l'écran) */
  function ligneEtat() {
    if (!base() || !ses) return '<p id="cpsync" hidden></p>';
    const e = en(), s = L.etat;
    let t, cls = '', btn = '';
    if (L.conflit || s === 'conflit') { t = 'deux parties différentes : choisis laquelle garder.'; cls = ' bad'; btn = '<button class="btn" data-cpt="voir">Choisir</button>' }
    else if ((!e || (!e.j && !e.pris)) && !L.k) { t = s === 'session' ? 'session fermée (mot de passe changé ou déconnexion ailleurs) : retape ton mot de passe ci-dessous.' : 'pas encore activée sur cet appareil : retape ton mot de passe ci-dessous.'; cls = ' bad' }
    else if (e && e.pris) { t = 'ce nom est déjà pris en ligne avec un autre mot de passe : ta partie est gardée sur cet appareil seulement.'; cls = ' bad' }
    else if (!e || (!e.j && L.k)) { t = 'hors ligne : le compte sera mis en ligne dès que le serveur répondra.'; btn = '<button class="btn ghost" data-cpt="sync">Réessayer</button>' }
    else if (s === 'distant' || L.distant) { t = 'une partie plus récente (jouée sur un autre appareil) est en ligne.'; btn = '<button class="btn" data-cpt="charge">La charger</button>' }
    else if (s === 'hors_ligne') { t = `hors ligne : ta partie est gardée sur cet appareil${e.sale ? ' et partira dès que le serveur répondra' : ''}.`; btn = '<button class="btn ghost" data-cpt="sync">Réessayer</button>' }
    else if (s === 'trop_gros') { t = 'partie trop grosse pour le serveur : elle reste gardée sur cet appareil.'; cls = ' bad' }
    else if (s === 'envoi') t = 'envoi en cours…';
    else if (e.sale || s === 'attente') t = 'en attente d’envoi (quelques secondes).';
    else t = `à jour${e.t ? ` (${quand(e.t)})` : ''}.`;
    if (refusee()) { cls = ' bad'; t += ` Mémoire de cet appareil pleine : la copie de ton compte n’a pas pu y être écrite. ${e && e.j && !e.sale ? 'Libère de la place.' : 'Garde cette page ouverte et libère de la place.'}` }
    return `<p id="cpsync" class="cpsync${cls}" role="status"><span><b>En ligne :</b> ${t}</span>${btn}</p>`;
  }
  function formesEnLigne() {
    if (!base() || !ses) return '';
    const e = en(), b = etat.busy;
    if (e && e.pris) return `<form class="cpf" data-cpf="ren" autocomplete="on"><p class="sub">Pour retrouver cette partie sur tes autres appareils, mets-la en ligne sous un autre nom (elle quitte le nom « ${esc(ses.nom)} » sur cet appareil) :</p><div class="accf">
      <label>Nouveau nom de joueur<input id="cpr" name="username" type="text" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="16" required placeholder="3 à 16 caractères"></label>
      <label>Mot de passe, 6 caractères au moins<input id="cpx2" name="password" type="password" autocomplete="new-password" minlength="6" required></label></div>
      <div class="rowb l"><button class="btn" type="submit"${b ? ' disabled' : ''}>${b ? 'Vérification…' : 'Mettre en ligne sous ce nom'}</button></div></form>`;
    if ((!e || !e.j) && !L.k) return `<form class="cpf" data-cpf="act" autocomplete="on"><input type="text" name="username" autocomplete="username" value="${esc(ses.nom)}" hidden readonly><div class="accf cpact">
      <label>Retape ton mot de passe pour activer la sauvegarde en ligne<input id="cpx" type="password" autocomplete="current-password" minlength="6" required></label></div>
      <div class="rowb l"><button class="btn" type="submit"${b ? ' disabled' : ''}>${b ? 'Vérification…' : 'Activer'}</button></div></form>`;
    return '';
  }
  function secoursHTML() {
    if (!ses) return ''; const l = ls.get(KSEC + ses.cle) || []; if (!l.length) return '';
    return `<details class="cpsec"><summary>Parties mises de côté (${l.length})</summary><ul>${l.map((x, i) => { const r = resume(x.partie); return `<li><span>${x.de === 'en ligne' ? 'Venue d’en ligne' : 'De cet appareil'}, mise de côté ${quand(x.t)} · niveau ${r.niv} · ${r.dr} dragons · étape ${r.st}</span><button class="btn ghost" data-cpt="sec:${i}">Reprendre celle-ci</button></li>` }).join('')}</ul><p class="sub">Reprendre une partie met celle en cours de côté à son tour.</p></details>`;
  }
  const CONF = '<a href="confidentialite.html" target="_blank" rel="noopener" style="color:var(--gold,#ffd166)">Confidentialité et mentions</a>';
  /* 1 : partie déjà gardée en ligne (ou invité) ; 0 : compte pas encore en ligne ; -1 : nom pris en ligne par un autre */
  const enLigneDit = () => { const e = en(); return !ses || (e && e.j) ? 1 : e && e.pris ? -1 : e && e.v != null ? 1 : 0 };
  function vue() {
    const nv = niveau(SV().cx), b = etat.busy, enLigne = !!base(), msg = etat.msg ? `<p class="note${etat.bad ? ' bad' : ''}" role="status">${esc(etat.msg)}</p>` : '',
      ici = enLigne ? '<p class="sub cpici">' + (enLigneDit() < 0 ? '' : !enLigneDit() ? 'Une fois ton compte en ligne, tu retrouveras ta partie sur un autre appareil en te connectant avec le même nom et le même mot de passe. ' : (ses ? 'Ton compte est gardé en ligne' : 'Un compte garde ta partie en ligne') + ' : sur un autre appareil, connecte-toi avec le même nom et le même mot de passe pour retrouver ta partie. ') + 'Mot de passe oublié : impossible à retrouver (il n’y a pas d’e-mail), note-le bien.</p>'
        : '<p class="sub cpici">Pour l’instant, ton compte est enregistré sur cet appareil seulement.</p>',
      fich = enLigne ? `<p class="sub">${enLigneDit() < 1 ? '' : 'Pour changer d’appareil, rien à télécharger : connecte-toi simplement avec ton nom et ton mot de passe. '}<button class="btn ghost" data-go="acct">Copie de secours dans un fichier (facultatif)</button></p>`
        : `<p class="sub">Changer d’appareil : <button class="btn ghost" data-go="acct">Sauvegarde dans un fichier (e-mail + mot de passe)</button></p>`;
    let h;
    if (ses) {
      if (enLigne && L.conflit) setTimeout(montrerConflit, 0);
      h = `<div class="cphead">${avatar()}<div><h2>${esc(ses.nom)}</h2><p class="sub">Niveau de compte <b>${nv.n}</b>${nv.max ? ' (maximum)' : ''}</p>${barre(nv)}<p class="sub">${nv.max ? 'Niveau maximum atteint.' : `${nv.dans} / ${nv.pour} XP · encore ${nv.pour - nv.dans} XP avant le niveau ${nv.n + 1}`}</p></div></div>
      ${msg}${ligneEtat()}${formesEnLigne()}${stats()}
      <div class="rowb l"><button class="btn" data-cpt="mdp">Changer le mot de passe</button><button class="btn ghost" data-cpt="out"${b ? ' disabled' : ''}>Se déconnecter</button>${enLigne ? '<button class="btn ghost cpdel" data-cpt="sup">Supprimer le compte</button>' : ''}</div>
      ${etat.mdp ? `<form class="cpf" data-cpf="pw" autocomplete="on"><input type="text" name="username" autocomplete="username" value="${esc(ses.nom)}" hidden readonly><div class="accf"><label>Mot de passe actuel<input id="cpa" type="password" autocomplete="current-password" required></label><label>Nouveau mot de passe, 6 caractères au moins<input id="cpm" type="password" autocomplete="new-password" minlength="6" required></label><label>Confirme le nouveau<input id="cpm2" type="password" autocomplete="new-password" minlength="6" required></label></div><div class="rowb l"><button class="btn big" type="submit"${b ? ' disabled' : ''}>${b ? 'Vérification…' : 'Changer'}</button></div></form>` : ''}
      ${etat.sup ? `<form class="cpf" data-cpf="sup" autocomplete="off"><p class="note bad">Supprimer le compte efface sa partie en ligne et sur cet appareil. ${window.Classement && Classement.inscrit && Classement.inscrit() ? 'Ton pseudo est aussi retiré du classement en ligne. ' : ''}C’est définitif.</p><div class="accf cpact"><label>Retape ton mot de passe pour confirmer<input id="cpd" type="password" autocomplete="current-password" required></label></div><div class="rowb l"><button class="btn" type="submit"${b ? ' disabled' : ''}>${b ? 'Vérification…' : 'Supprimer définitivement'}</button><button class="btn ghost" type="button" data-cpt="sup">Annuler</button></div></form>` : ''}
      ${secoursHTML()}${ici}${fich}${enLigne ? `<p class="sub">${CONF}</p>` : ''}`;
    } else {
      const cr = etat.onglet === 'cr', autres = Stock.liste();
      h = `<p class="lead">Tu joues en <b>invité</b> (niveau de compte ${nv.n}). Ta partie est gardée seulement dans ce navigateur : effacer ses données la perd. Crée un compte pour ${enLigne ? 'la garder aussi en ligne, sous ton nom' : 'la garder sous ton nom'} : ta partie actuelle lui sera rattachée.</p>
      <div class="sortbar cptabs" role="tablist"><button class="chip${cr ? '' : ' on'}" role="tab" aria-selected="${!cr}" data-cpt="tab:cx">Connexion</button><button class="chip${cr ? ' on' : ''}" role="tab" aria-selected="${cr}" data-cpt="tab:cr">Créer un compte</button></div>
      ${msg}
      <form class="cpf" data-cpf="${cr ? 'cr' : 'cx'}" autocomplete="on"><div class="accf">
      <label>Nom de joueur<input id="cpn" name="username" type="text" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="16" required value="${esc(etat.nom || '')}" placeholder="3 à 16 caractères"></label>
      <label>Mot de passe${cr ? ', 6 caractères au moins' : ''}<input id="cpm" name="password" type="password" autocomplete="${cr ? 'new-password' : 'current-password'}" minlength="6" required></label>
      ${cr ? '<label>Confirme le mot de passe<input id="cpm2" name="password2" type="password" autocomplete="new-password" minlength="6" required></label>' : ''}
      </div>${cr && enLigne ? `<p class="sub cpconf">Le serveur garde ton nom de joueur, une empreinte de ton mot de passe (jamais le mot de passe) et ta partie. Prends un nom inventé, pas ton vrai nom. Si tu es jeune, demande d’abord à un parent. Tu peux supprimer ton compte quand tu veux, depuis cet écran. ${CONF}</p>` : ''}<div class="rowb l"><button class="btn big" type="submit"${b ? ' disabled' : ''}>${b ? 'Vérification…' : cr ? 'Créer mon compte' : 'Se connecter'}</button><button class="btn ghost" type="button" data-go="home">Jouer en invité</button></div></form>
      ${autres.length && !cr ? `<p class="sub">Comptes sur cet appareil : ${autres.map(n => `<button class="chip" type="button" data-cpt="pre:${esc(n)}">${esc(n)}</button>`).join(' ')}</p>` : ''}
      ${ici}${fich}`;
    }
    return B.nav('Compte') + `<main class="pg cpage">${h}<p>${window.Assistance?.bouton() || ''}</p><p class="sub cpxp">XP de compte : victoires en Mode Histoire, campagne, expédition, donjon, épreuves et arène en ligne (moins pour une étape déjà faite), et paliers de quête. Chaque niveau rapporte de l’or, 10 gemmes, et un coffre d’argent tous les 5 niveaux.</p></main>`;
  }
  /* fin de combat : XP selon le mode (appelé une fois, juste après finish()) */
  function combat(G) {
    if (!G || G.cxp != null) return; G.cxp = 0;
    if (G.auto || G.mode === 'duel') return;
    const r = G.rew || {}; if (r.lost || r.entrainement || (G.mode === 'solo' && G.kind !== 'h2' && G.winner === 1) || r.entr || r.plafond || (G.kind === 'tit' && !r.compte && !r.first)) return;   // v336 : ni Titans ni duels au-delà de la limite du jour
    let n = 0;
    if (G.mode === 'pvp') n = r.win ? XP.pvp : 0;
    else if (G.mode !== 'solo') return;
    else if (G.kind === 'dj') n = r.first ? XP.dj(r.f || 1) : XP.djBis;
    else if (G.kind === 'exp') n = r.last ? XP.expBoss : XP.exp;
    else if (G.kind === 'h2') n = r.cxp | 0;   // Histoire à deux : XP calculée par histoire2.js (combat 25, boss 50 au ch. 1 ; 25 % en rejouant)
    else if (G.kind) n = r.unlock || r.gold >= 300 ? XP.tri : XP.triBis;   // épreuves : 300 or = première réussite de la mission
    else if (G.winner === 0) n = r.first ? XP.camp(G.stage | 0) : XP.campBis;
    if (!n) return;
    G.cxp = n; G.cxl = gagner(n).map(g => g.l); B.save();
  }
  function decore(h, G) {
    if (!G || !G.over || !G.cxp) return h;
    const i = h.indexOf('class="endbox'), j = i < 0 ? -1 : h.indexOf('</h2>', i); if (j < 0) return h;
    const l = G.cxl && G.cxl.length ? ` · <b>niveau ${G.cxl[G.cxl.length - 1]} !</b>` : '';
    return h.slice(0, j + 5) + `<p class="cxpgain">+${G.cxp} XP de compte${l}</p>` + h.slice(j + 5);
  }
  function quete() { gagner(XP.quete) }          // le jeu sauvegarde juste après
  function avant(sv) { if (sv && !sv.cxr) retro(sv) }
  /* après chaque sauvegarde du jeu : copie dans le compte, et envoi en ligne différé */
  function sauve(sv) {
    if (!ses) return;
    Stock.sauver(ses, copie(sv));
    if (!refusee()) L.plein = 0;
    else if (!L.plein) { L.plein = 1; rafraichir(); bulle(`Mémoire de cet appareil pleine : la copie de ton compte n’a pas pu être enregistrée. ${enLigne() ? 'Ta progression part en ligne : garde le jeu ouvert.' : 'Libère de la place.'}`) }
    if (L.silence || !base()) return;
    const e = en(); if (!e) return;
    L.gen++;
    if (!e.sale) majEn(x => { x.sale = 1 });
    if (e.j) planifier();
  }

  const CSS = `
.cpuce{display:inline-flex;align-items:center;gap:8px;flex:none;max-width:220px;padding:4px 12px 4px 4px;border-radius:999px;background:rgba(14,10,28,.78);border:1px solid rgba(255,255,255,.18);color:var(--ink,#fff);font:inherit;cursor:pointer;backdrop-filter:blur(6px);text-align:left;min-height:44px;pointer-events:auto;position:relative;z-index:6}
.cpuce:hover{border-color:var(--gold,#ffd166)}.cpuce.on{border-color:rgba(255,209,102,.55)}
.cpuce .por{width:34px;height:34px;flex:none;display:block}
.cpt{display:grid;grid-template-columns:auto auto;column-gap:8px;align-items:baseline;min-width:0}
.cpt b{font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:110px}
.cpt small{font-size:12px;font-weight:800;color:var(--gold,#ffd166);white-space:nowrap}
.cpb{display:block;grid-column:1/-1;height:4px;border-radius:4px;background:rgba(255,255,255,.16);overflow:hidden;margin-top:3px;min-width:60px}
.cpb>i{display:block;height:100%;background:linear-gradient(90deg,#ffd166,#ff9f43);border-radius:4px}
.hubtop .cpuce{margin-left:8px}.top .cpuce{margin-left:auto}
.cpage .cphead{display:flex;gap:16px;align-items:center;margin:8px 0 12px}.cpage .cphead .por{width:72px;height:72px;flex:none;display:block}
.cpage .cphead h2{margin:0}.cpage .cphead>div{flex:1;min-width:0}.cpage .cphead .cpb{height:8px;max-width:420px}
.cpst{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin:12px 0}
.cpst span{display:grid;padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.07);border:1px solid var(--line,rgba(255,255,255,.15))}
.cpst small{color:var(--muted,#bbb);font-size:12px}.cpst b{font-size:18px}
.cptabs{margin:6px 0 4px;display:flex;gap:8px}.cpage .cpici{font-weight:700}.cpage .cpxp{opacity:.8;font-size:13px;margin-top:22px}
.cpage .accf{grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}
.cpage .accf.cpact{grid-template-columns:minmax(0,420px)}
.cpsync{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:8px 0;padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid var(--line,rgba(255,255,255,.15));font-size:14px;color:var(--ink,#fff)}
.cpsync span{flex:1 1 240px}.cpsync.bad{border-color:rgba(255,157,138,.6)}.cpsync .btn{padding:6px 14px;font-size:14px}
.cpdel{opacity:.8}
.cpsec{margin:12px 0;padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid var(--line,rgba(255,255,255,.15))}
.cpsec summary{cursor:pointer;font-weight:800}.cpsec ul{list-style:none;margin:8px 0;padding:0;display:grid;gap:8px}
.cpsec li{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;font-size:14px}.cpsec .btn{padding:6px 12px;font-size:13px}
.cpov{position:fixed;inset:0;z-index:2000;display:flex;align-items:center;justify-content:center;padding:10px;background:rgba(6,3,14,.86)}
.cpbox{max-width:760px;width:100%;max-height:100%;overflow:auto;box-sizing:border-box;padding:18px 20px;border-radius:18px;background:rgba(30,20,60,.98);border:2px solid #ffd166;box-shadow:0 10px 40px rgba(0,0,0,.6);color:var(--ink,#fff)}
.cpbox h2{margin:0 0 6px;font-size:22px}.cpbox .sub{margin:0 0 12px}
.cpdeux{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.cpcarte{display:grid;gap:8px;padding:12px;border-radius:14px;background:rgba(255,255,255,.07);border:1px solid var(--line,rgba(255,255,255,.18))}
.cpcarte h3{margin:0;font-size:17px;color:#ffd166}.cpcarte ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:4px 10px}
.cpcarte li{display:grid}.cpcarte small{font-size:12px;color:var(--muted,#bbb)}.cpcarte b{font-size:15px}
html.short .cpbox{padding:10px 14px}html.short .cpbox h2{font-size:17px}html.short .cpbox .sub{font-size:12px;margin-bottom:8px}
html.short .cpcarte{padding:8px 10px;gap:6px}html.short .cpcarte ul{grid-template-columns:1fr 1fr 1fr}html.short .cpcarte b{font-size:13px}html.short .cpcarte .btn{padding:6px 10px;font-size:13px}
.cpbulle{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:1500;pointer-events:none;max-width:min(92vw,520px);padding:10px 18px;border-radius:14px;background:rgba(30,20,60,.96);border:2px solid #ffd166;color:#fff;font-weight:800;font-size:14px;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.5);animation:cniv 4.5s ease-out forwards}
.cxpgain{color:#ffd166!important;font-weight:800;margin:2px 0 6px!important}
.cniv{position:fixed;left:50%;top:10%;transform:translateX(-50%);z-index:1000;pointer-events:none;text-align:center;padding:14px 30px;border-radius:20px;background:rgba(40,26,80,.95);border:3px solid #ffd166;box-shadow:0 10px 40px rgba(0,0,0,.6);animation:cniv 3.2s ease-out forwards}
.cniv small{display:block;font-weight:800;font-size:13px;color:#cfc3ff;letter-spacing:.04em;text-transform:uppercase}
.cniv b{display:block;font:400 clamp(28px,5vw,48px) Anton,Impact,sans-serif;color:#ffd166;text-shadow:0 3px 0 #1c0308}
.cniv span{display:block;font-weight:800;color:#fff}
@keyframes cniv{0%{opacity:0;transform:translate(-50%,-14px) scale(.9)}10%{opacity:1;transform:translate(-50%,0) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-8px)}}
html.short .cpuce{padding:2px 10px 2px 2px;min-height:36px;gap:6px}html.short .cpuce .por{width:28px;height:28px}
html.short .cpt b{max-width:92px;font-size:12px}html.short .cpt small{font-size:11px}html.short .cpb{min-width:44px;margin-top:2px}
html.short .hubtop .logo{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}
html.short .hubtop .cpuce{margin-left:4px}
:where(html.w759) .hubtop .cpuce{margin:6px 0 0}
`;
  function init(bridge) {
    B = bridge;
    const st = document.createElement('style'); st.id = 'compte-css'; st.textContent = CSS; document.head.appendChild(st);
    try { choisirPartie() } catch (e) { console.warn('Compte :', e) }
    if (base() && ses) {   // compte connecté et serveur prévu : un coup d'œil en ligne, puis régulièrement
      const e = en();
      if (e && e.j) setTimeout(relancer, 1200); else L.etat = e && e.pris ? 'pris' : 'a_activer';
    }
    L.minuteur = setInterval(() => { if (base() && ses && !document.hidden && !L.vol && !L.tm) relancer() }, SYNC.verif);
  }
  /* pour les autres fichiers (guilde.js) : connecté au compte en ligne ? et appel au serveur avec la session du compte,
     sans jamais donner le jeton. Rejette comme api() : { code, st, msg }. Session refusée (401) : perdSession(). */
  const enLigne = () => !!(ses && en() && en().j);
  async function appel(meth, chemin, corps) {
    const e = en(), s = ses; if (!ses || !e || !e.j) throw erreur('hors');
    let d;
    try { d = await api(meth, chemin, corps, e.j) }
    catch (er) { if (er.st === 401 && er.code === 'session' && !perdue() && (en() || {}).j === e.j) perdSession(); throw er }
    if (!ses || ses.cle !== s.cle) throw erreur('session', 'Le compte a changé : réponse ignorée.');
    return d;
  }
  // Un transfert passe par la version synchronisée du compte avant toute modification locale.
  async function mouvementGuilde(route,b,appliquer){
    if(perdue()||L.conflit||L.vol)throw Error('Synchronisation en cours. Réessaie dans un instant.');
    const ok=garde(),avant=en(),sv=B.SV;
    if(avant?.sale)await envoyer();
    const e=en();
    if(e?.j!==avant?.j||B.SV!==sv)throw Error('Compte modifié. Rouvre la guilde.');
    if(!e?.j||e.v==null||e.sale||L.vol||L.conflit||perdue())throw Error('Synchronise ta partie avant l’échange.');
    L.vol=1;
    try{
      const d=await appel('POST',route,{...b,base:e.v});
      if(en()?.j!==e.j||sv!==B.SV||perdue())throw Error('Compte modifié. Recharge la sauvegarde en ligne.');
      if(d.version!==e.v+1||!Number.isFinite(d.maj))throw Error('Synchronisation non confirmée. Recharge la sauvegarde en ligne.');
      majEn(x=>{x.v=d.version;x.maj=d.maj;x.t=Date.now()});
      appliquer(d.delta);
      B.save();
    }finally{
      if(ok()){L.vol=0;L.encore=0;if(en()?.sale)planifier()}
    }
  }
  const entraide = (b, appliquer) => mouvementGuilde('/api/guilde/entraide', b, appliquer);
  const coffreGuilde = (clan, semaine) => mouvementGuilde('/api/guilde/bastion',
    { action: 'coffre', clan, semaine }, () => { B.SV.chests ||= {}; B.SV.chests.or = (B.SV.chests.or || 0) + 1 });
  // L'API inscrit la prime dans la copie serveur et renvoie le mouvement à reproduire.
  const primeEvenement = (id, cycle) => mouvementGuilde('/api/evenements/collectif', { id, cycle }, delta => {
    const sv = B.SV;
    if (id === 'siege' && delta?.tokens === 150) {
      sv.guildM ||= {};
      sv.guildM.tokens = (sv.guildM.tokens || 0) + delta.tokens;
    } else if (id === 'abys' && delta?.magique === 1) {
      sv.chests ||= {};
      sv.chests.magique = (sv.chests.magique || 0) + delta.magique;
    } else throw Error('Vérifie ta récompense dans la sauvegarde en ligne.');
  });
  window.Compte = { primeEvenement, baseSupport: base, entraide, coffreGuilde, init, puce, vue, combat, decore, quete, avant, sauve, niveau, besoin, XP, stock: () => Stock, session: () => ses && { nom: ses.nom }, enLigne, enAttente: () => !!L.k, distant: () => !!L.distant, appel };
})();
