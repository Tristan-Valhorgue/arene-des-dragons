/* Arène des Dragons — chat de guilde (window.GuildeChat). Protocole : PROTOCOLE_CHAT.md.
   Un seul élément (#gc), posé dans la page une fois pour toutes et jamais refait par render() : brouillon, défilement et saisie restent.
   Trois places : l'onglet Chat de la Guilde (grand panneau), une petite fenêtre par-dessus n'importe quel écran, tout l'écran au téléphone.
   Les nouveautés arrivent par la liaison de guilde_groupe.js ; aucune minuterie tant qu'elle est là. Ancien serveur : route
   /api/guilde/entraide, 40 messages relus de temps en temps, et ce qu'il ne sait pas faire est caché.
   Tout texte de joueur passe par textContent. */
(function () {
  'use strict';
  const ROUTE = '/api/guilde/chat', ANCIENNE = '/api/guilde/entraide';
  let EV = null, st = null;
  const _ = c => EV(c);
  const DE = document.documentElement;
  const DELAI = { ouvert: 15000, ferme: 60000, ancienOuvert: 6000, ancienFerme: 60000, sonde: 5000, lu: 3000, ecrit: 3000, ecritFin: 6000, apercu: 4000, suite: 300 };
  const REACTIONS = { flamme: 'Flamme', coeur: 'J’adore', rire: 'Trop drôle', larme: 'Triste', epees: 'Au combat', couronne: 'Bravo' };
  const RARETE = { C: 'Commun', R: 'Rare', E: 'Épique' }, RARETES = { C: 'Communs', R: 'Rares', E: 'Épiques' };

  /* ==================== la conversation ==================== */
  const vide = () => ({
    mode: '', clan: null, moi: '', chef: false, rev: null, der: 0, lu: 0, nl: 0, nm: 0, charge: 0, plus: 0, l: new Map(), ids: [], offres: new Map(), gens: [], sil: null,
    nom: '', sigle: '', reac: [], rar: {}, max: { texte: 500, lignes: 10, eclats: 5 }, att: [], recus: new Map(), ecrit: new Map(), tampon: [], vol: null, page: 0, erreur: '', recul: 0, direct: false, absentT: 0
  });
  let C = vide();
  const U = { ouvert: '', volet: '', rep: null, sep: 0, vus: 0, luOuv: 0, ap: null, apT: 0, apAtt: null, appui: 0, menu: null, anime: 0, ecritT: 0, ecritOn: 0, luT: 0, luDit: 0, aide: { vue: 'liste', rar: 'C', ch: '', pr: '', q: 1 }, sur: 0, occupe: 0, men: null, vig: 0, retour: null };
  const T = {};
  const memeNom = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();
  const connecte = () => !!(window.Compte && Compte.enLigne());
  const monNom = () => { try { return Compte.session().nom } catch (e) { return '' } };
  const neuf = () => C.mode === 'neuf';
  const G_ = () => (window.Groupe && Groupe._) || null;
  const lienOk = () => { const g = G_(); return !!g && g.L.lien === 'ok' };
  const direct = () => C.direct && lienOk();
  const LS = { lis: k => { try { return localStorage.getItem(k) } catch (e) { return null } }, pose: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch (e) { } } };
  const apercus = () => LS.lis('arene-chat-apercus') !== '0';
  const actif = () => connecte() && (C.mode === 'neuf' || C.mode === 'ancien');

  /* ---------- lire ---------- */
  function oublie() {            // autre compte ou plus de guilde
    clearTimeout(T.lire); clearTimeout(T.sonde); clearTimeout(T.lu); T.lu = 0; clearTimeout(T.file); clearTimeout(T.ecrit);
    C = vide(); U.luDit = 0; U.luRate = 0; U.rep = null; U.sep = 0; U.vus = 0; U.apAtt = null; cacheApercu(); if (R) { ferme(1); N.clear(); D.lignes.textContent = ''; U.brDe = ''; D.champ.value = ''; tailleChamp() } majBoutons();
  }
  function delai() {
    if (document.hidden || !connecte() || C.mode === 'rien') return 0;
    if (neuf() && direct()) return U.ouvert && !C.charge ? 4000 : 0;      // liaison là : rien à relire, sauf si l'ouverture a échoué
    if (C.mode === 'ancien') return U.ouvert ? DELAI.ancienOuvert : DELAI.ancienFerme;
    return U.ouvert ? DELAI.ouvert : DELAI.ferme;
  }
  function prochain() { clearTimeout(T.lire); T.lire = 0; const d = delai(); if (d) T.lire = setTimeout(() => relit(), Math.max(d, C.recul)) }
  /* route inconnue du serveur : c'est l'ancien (ou un retour en arrière), pas un refus */
  const absent = e => (e.st === 404 && e.code !== 'pas_de_guilde') || e.st === 405;
  /* une seule lecture à la fois ; rend toujours la main, même en échec */
  function relit() {
    if (C.vol) return C.vol; const c = C; c.volT = Date.now();
    const p = (async () => {
      try {
        if (c.mode === 'ancien' && Date.now() - c.absentT < 600000) await litAncien(c);
        else {
          const suite_ = c.charge && c.mode === 'neuf' && c.rev != null; let d = null;
          try { d = await Compte.appel('GET', ROUTE + (suite_ ? '?depuis=' + c.rev + '&clan=' + encodeURIComponent(c.clan) : '')) }
          catch (e) {
            if (!absent(e)) throw e; if (c !== C) return; if (C.direct) { c.refais = 1; return }      // la liaison vient de parler : le nouveau serveur est là
            const change_ = c.mode !== 'ancien'; if (change_) { c.mode = 'ancien'; c.rev = null; c.charge = 0; U.sep = 0 } c.absentT = Date.now(); await litAncien(c); if (change_ && c === C && c.charge) reprendAttente();
          }
          if (d && c === C) !suite_ || d.tout ? tout(d) : rattrape(d);
        }
        if (c === C) { C.erreur = ''; C.recul = 0 }
      } catch (e) {
        if (c !== C) return;
        if (e.code === 'pas_de_guilde' || e.st === 401 || e.code === 'hors') { C.mode = 'rien'; if (U.ouvert && U.ouvert !== 'onglet') ferme() }
        else { C.erreur = 'La conversation ne répond pas.'; C.recul = Math.min(120000, (C.recul || 7500) * 2) }
      }
    })().finally(() => {
      if (c !== C) return; C.vol = null;
      const t = C.tampon; C.tampon = []; t.forEach(change); purge();
      if (C.refais) { const r = C.refais; C.refais = 0; if (r === 2) C.rev = null; if (r === 2 || U.ouvert || C.att.length) relit() }
      else if (C.vise > C.rev && C.charge && !C.erreur) { C.vise = 0; relit() }      // lecture partie avant une coupure : il en manque peut-être
      majBoutons(); if (U.ouvert) { if (U.attend && C.charge) premier(); else { dessine(); vu() } } prochain();
    });
    c.vol = p; return p;
  }
  /* les membres et leurs portraits, gardés sur l'appareil pour l'aperçu d'un message reçu avant la première ouverture */
  const CG = 'arene-chat-gens';
  function membres(l) { C.gens = l; try { LS.pose(CG, JSON.stringify([C.clan, l.map(g => ({ n: g.n, chef: g.chef, a: g.a, niv: g.niv }))])) } catch (e) { } }
  /* la couronne a changé de tête : mes commandes suivent, et une lecture complète rapporte les joueurs suspendus */
  function roles() {
    const g = C.gens.find(g => memeNom(g.n, C.moi)); if (!g || !neuf() || !!g.chef === !!C.chef) return; C.chef = !!g.chef; if (!C.charge) return;
    C.rev = null; if (C.vol) C.refais = 2; else relit();
  }
  function membresGardes() { if (C.gens.length) return; try { const [c, l] = JSON.parse(LS.lis(CG)) || []; if (c === C.clan && Array.isArray(l)) C.gens = l } catch (e) { } }
  function nomme_(g) { C.nom = g.nom || ''; C.sigle = g.sigle || '' }
  function entete(d) {
    if (d.guilde) nomme_(d.guilde);
    if (Array.isArray(d.gens)) membres(d.gens); if (Array.isArray(d.silences)) C.sil = d.silences;
    if (d.lu != null) { C.lu = Math.max(C.lu, d.lu); C.nl = d.nl | 0; C.nm = d.nm | 0 }
  }
  function tout(d) {
    const att = C.att, change_ = C.clan != null && C.clan !== d.clan;
    C.mode = 'neuf'; C.clan = d.clan; C.moi = d.moi || monNom(); C.chef = !!d.chef; C.rev = d.rev; C.charge = 1; C.plus = d.plus ? 1 : 0; if (change_) { C.lu = 0; U.vus = 0; C.recus.clear(); C.ecrit.clear() }
    C.l = new Map(); (d.e || []).forEach(l => C.l.set(l.id, l)); C.ids = [...C.l.keys()].sort((a, b) => a - b);
    C.offres = new Map((d.offres || []).map(l => [l.id, l])); C.reac = (d.reactions || Object.keys(REACTIONS)).filter(r => REACTIONS[r]); C.rar = d.dragons || {}; if (d.max) C.max = d.max;
    C.der = Math.max(d.der | 0, C.ids[C.ids.length - 1] | 0); entete(d);
    const cles = new Set((d.e || []).map(l => l.c).filter(Boolean)); C.att = att.filter(a => a.clan === C.clan && !cles.has(a.cle) && !(a.anc && (d.e || []).some(l => l.n === C.moi && l.m === a.texte && l.d >= a.t / 1000 - 8)));
    reprendAttente();
  }
  function rattrape(d) { const n = applique(d.e, d.x, 1); C.rev = d.rev; if (d.der != null) C.der = Math.max(C.der, d.der); entete(d); suite(n); roles() }
  /* un changement reçu par la liaison ou rendu par un envoi : la règle des numéros du protocole, § 2 */
  function change(m) {
    if (C.vol) { C.tampon.push(m); return }
    if (m.clan != null && C.clan != null && m.clan !== C.clan) { C.charge = 0; relit(); return }
    if (C.rev != null && m.rev <= C.rev) return;
    if (C.charge && m.av > C.rev) { relit(); return }
    const n = applique(m.e, m.x, 0); C.rev = m.rev; if (Array.isArray(m.gens)) membres(m.gens); suite(n); roles();
  }
  function range(id) { let i = C.ids.length; while (i && C.ids[i - 1] > id) i--; C.ids.splice(i, 0, id) }
  function applique(e, x, sansCompte) {
    const neufs = [];
    (e || []).forEach(l => {
      if (!l || typeof l.id !== 'number') return; const nouveau = l.id > C.der;
      if (l.g === 'don') C.offres.set(l.id, l);
      if (l.c && l.n === C.moi) { const i = C.att.findIndex(a => a.cle === l.c); if (i >= 0) { C.att.splice(i, 1); gardeAttente() } }
      if (C.charge) { if (C.l.has(l.id)) C.l.set(l.id, l); else if (nouveau || !C.plus || !C.ids.length || l.id > C.ids[0]) { C.l.set(l.id, l); range(l.id) } }
      if (!nouveau) return; C.der = l.id; neufs.push(l); C.ecrit.delete(l.n);
      if (!sansCompte && l.n !== C.moi && (l.g === 'msg' || l.g === 'don')) { const m = (l.men || []).includes(C.moi) ? 1 : 0; C.nl++; C.nm += m; C.recus.set(l.id, m) }
    });
    const parti = new Set(x || []);
    if (parti.size) {
      let flou = 0;
      parti.forEach(id => {
        const l = C.l.get(id); let m = C.recus.get(id); if (m == null && l && l.n !== C.moi && l.g !== 'vie') m = (l.men || []).includes(C.moi) ? 1 : 0;
        if (!sansCompte && id > C.lu) { if (m != null) { C.nl = Math.max(0, C.nl - 1); C.nm = Math.max(0, C.nm - m) } else if (!l && C.nl) flou = 1 } C.recus.delete(id); C.l.delete(id); C.offres.delete(id);
      });
      if (flou) recompte(); if (U.ap && parti.has(U.ap.id)) cacheApercu(); if (U.apAtt && parti.has(U.apAtt.id)) U.apAtt = null;
      C.ids = C.ids.filter(id => !parti.has(id)); C.l.forEach((l, id) => { if (l.rep && parti.has(l.rep.id)) C.l.set(id, Object.assign({}, l, { rep: { id: l.rep.id } })) });
      if (U.rep && parti.has(U.rep.id)) repond(null); if (U.menu && parti.has(U.menu)) fermeMenu();
    }
    return neufs;
  }
  async function litAncien(c) {
    const d = await Compte.appel('GET', ANCIENNE); if (c !== C) return; if (C.direct) { c.refais = 1; return }      // le nouveau serveur est arrivé entre-temps
    const moi = monNom(), premierFois = !C.charge || C.clan !== d.clan, cle = 'arene-chat-lu:' + moi.toLowerCase() + ':' + d.clan;
    C.mode = 'ancien'; C.moi = moi; C.clan = d.clan; C.chef = !!d.chef; C.sil = Array.isArray(d.silences) ? d.silences : null; C.rar = d.dragons || {}; C.max = { texte: 200, lignes: 1, eclats: 5 }; C.plus = 0; C.reac = [];
    const L = (Array.isArray(d.lignes) ? d.lignes : []).map(o => o.cherche ? { id: o.id, g: 'don', n: o.moi ? moi : o.nom, d: o.date, ch: o.cherche, pr: o.propose || '', q: o.n, ok: o.accepte ? 1 : 0 } : o.texte ? { id: o.id, g: 'msg', n: o.moi ? moi : o.nom, d: o.date, m: o.texte } : null).filter(Boolean);
    const der = L.reduce((a, l) => Math.max(a, l.id), 0), avant = C.der, neufs = premierFois ? [] : L.filter(l => l.id > avant).sort((a, b) => a.id - b.id);
    C.l = new Map(L.map(l => [l.id, l])); C.ids = [...C.l.keys()].sort((a, b) => a - b); C.offres = new Map(L.filter(l => l.g === 'don').map(l => [l.id, l])); C.der = Math.max(avant, der); C.charge = 1;
    const lu = LS.lis(cle); if (lu == null) LS.pose(cle, C.lu || der); C.lu = lu == null ? C.lu || der : Math.max(C.lu, +lu || 0);
    C.nl = L.filter(l => l.id > C.lu && l.n !== moi).length; C.nm = 0;
    C.att = C.att.filter(a => a.clan === C.clan && !(a.t && L.some(l => l.g === 'msg' && l.n === moi && l.m === a.texte && l.d >= a.t / 1000 - 8)));
    suite(neufs);
  }
  /* remonter dans l'historique, sans que la lecture saute */
  async function remonte() {
    if (!neuf() || !C.plus || C.page || !C.ids.length || C.vol) return; const c = C; C.page = 1; dessine();
    try {
      const d = await Compte.appel('GET', ROUTE + '?avant=' + C.ids[0]); if (c !== C || d.clan !== C.clan) return;
      (d.e || []).forEach(l => { if (!C.l.has(l.id)) { C.l.set(l.id, l); range(l.id) } }); C.plus = d.plus ? 1 : 0; C.page = 0;
      if (U.sep) U.sep = nonLu() || U.sep; dessine();      // des non lus plus anciens viennent peut-être d'arriver : le repère remonte
    } catch (e) { if (c === C) { C.page = 0; C.pageT = Date.now(); dessine() } }
  }
  /* ce qui suit l'arrivée de lignes : lecture, compteur, aperçu, voix du lecteur d'écran */
  function suite(neufs) {
    const autres = neufs.filter(l => l.n !== C.moi && (l.g === 'msg' || l.g === 'don'));
    if (U.ouvert && !U.attend) {
      const bas = auBas() && !document.hidden;
      if (!bas && autres.length && !U.sep) { U.sep = autres[0].id; U.luOuv = U.sep - 1 }
      U.anime = 1; dessine(bas); U.anime = 0;
      if (autres.length) { const l = autres[autres.length - 1]; D.sr.textContent = l.n + ' : ' + resume(l) } if (bas) vu();
    } else if (autres.length && !U.ouvert) apercu(autres);
    majBoutons();
  }

  /* ---------- lu / non lu ---------- */
  const nonLu = () => C.ids.find(i => { const l = C.l.get(i); return i > U.luOuv && l.n !== C.moi && l.g !== 'vie' }) || 0;      // premier message non lu à l'ouverture
  const ligneDe = id => { const l = C.l.get(id); return l && N.get(l.n === C.moi && l.c ? 'k' + l.c : 'l' + id) };
  /* jusqu'où le fil est passé sous les yeux du joueur ; ce qui reste dessous se compte sur le bouton « n nouveaux » */
  function regarde() {
    if (!U.ouvert || U.attend || document.hidden) return; if (auBas()) { U.vus = Math.max(U.vus, C.der); return } const bas = D.fil.scrollTop + D.fil.clientHeight + 6;
    for (let i = C.ids.length - 1; i >= 0 && C.ids[i] > U.vus; i--) { const n = ligneDe(C.ids[i]); if (n && n.e.offsetTop + n.e.offsetHeight <= bas) { U.vus = C.ids[i]; return } }
  }
  function dessous() { let n = 0; for (let i = C.ids.length - 1; i >= 0 && C.ids[i] > U.vus; i--) { const l = C.l.get(C.ids[i]); if (l.n !== C.moi && l.g !== 'vie') n++ } return n }
  const auBas = () => { const f = D.fil; return f.scrollHeight - f.scrollTop - f.clientHeight < 48 };
  function vu() {
    if (!U.ouvert || U.attend || document.hidden || !auBas()) return; C.recus.clear();
    if (C.der <= C.lu && !C.nl) return; C.lu = Math.max(C.lu, C.der); C.nl = C.nm = 0; majBoutons();
    if (C.mode === 'ancien') return LS.pose('arene-chat-lu:' + monNom().toLowerCase() + ':' + C.clan, C.lu);
    if (!T.lu) T.lu = setTimeout(envoieLu, Math.max(0, U.luT + DELAI.lu - Date.now()));
  }
  /* un message retiré que cette page n'a jamais eu : comptait-il dans les non lus ? Le serveur le dit (redire le même repère rend les vrais nombres) */
  function recompte() {
    clearTimeout(T.compte); T.compte = setTimeout(() => {
      const c = C, der = C.der, lu = C.lu; if (!neuf() || !C.nl) return;
      Compte.appel('POST', ROUTE, { clan: C.clan, action: 'lu', id: Math.max(1, lu) }).then(d => { if (c !== C || C.lu !== lu || d.nl == null) return; if (C.der !== der) return recompte(); C.nl = d.nl | 0; C.nm = d.nm | 0; majBoutons() }).catch(() => { });
    }, 800);
  }
  function envoieLu() { clearTimeout(T.lu); T.lu = 0; if (!neuf() || C.lu <= U.luDit) return; U.luDit = C.lu; U.luT = Date.now(); Compte.appel('POST', ROUTE, { clan: C.clan, action: 'lu', id: C.lu }).then(() => { U.luRate = 0 }).catch(() => { U.luDit = 0; if (!T.lu && neuf() && U.luRate < 5) T.lu = setTimeout(envoieLu, 5000 * ++U.luRate) }) }

  /* ---------- écrire ---------- */
  const cle = () => { try { return crypto.randomUUID() } catch (e) { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 14) } };
  const cleAtt = () => 'arene-chat-attente:' + monNom().toLowerCase();
  function gardeAttente() { const l = C.att.filter(a => a.etat !== 'recu').map(a => ({ cle: a.cle, clan: a.clan, texte: a.texte, vig: a.vig, rep: a.rep, t: a.t })); LS.pose(cleAtt(), l.length && neuf() ? JSON.stringify(l) : null) }
  function reprendAttente() {      // page rechargée pendant un envoi : même clé, donc jamais deux fois
    if (!C.repris) { C.repris = 1; try { (JSON.parse(LS.lis(cleAtt()) || '[]') || []).forEach(a => { if (a && a.cle && a.clan === C.clan && Date.now() - a.t < 36 * 3600e3 && !C.att.some(b => b.cle === a.cle) && ![...C.l.values()].some(l => l.c === a.cle)) C.att.push(Object.assign(a, { etat: 'envoi' })) }) } catch (e) { } gardeAttente() }
    C.att.forEach(a => { if (a.etat === 'echec') a.etat = 'envoi' }); file();
  }
  function envoie(o) {
    C.att.push(Object.assign({ cle: cle(), clan: C.clan, rep: U.rep ? { id: U.rep.id, n: U.rep.n, m: resume(U.rep).slice(0, 90) } : null, t: Date.now(), etat: 'envoi' }, o));
    repond(null); U.sep = 0; gardeAttente(); U.anime = 1; dessine(1); U.anime = 0; son('ui'); file();
  }
  /* accepté par le serveur, pas encore relu : affiché comme envoyé, jamais renvoyé, puis remplacé par la vraie ligne */
  const recu = (a, d) => { a.vol = 0; a.etat = 'recu'; a.rev = d && d.rev; a.recuT = Date.now(); if (C.att.includes(a)) gardeAttente() };
  function purge() { if (C.charge) C.att = C.att.filter(a => a.etat !== 'recu' || (neuf() ? a.rev != null && a.rev > C.rev : a.recuT > (C.volT || 0))) }
  async function file() {          // un envoi à la fois, dans l'ordre
    if (C.enCours || C.att.some(z => z.vol)) return; const c = C, a = C.att.find(z => z.etat === 'envoi'); if (!a) return; clearTimeout(T.file); if (a.anc && neuf() && !C.charge) return;      // parti par l'ancienne route sans réponse : relire d'abord
    const w = Math.max((a.essaiT || 0) + 1000, C.mode === 'ancien' ? (C.ditT || 0) + 3300 : 0) - Date.now(); if (w > 0) { T.file = setTimeout(file, w); return }      // jamais deux essais du même message dans la même seconde
    if (C.mode === 'ancien' && !a.texte) { a.etat = 'refus'; a.err = 'Les vignettes ne passent pas pour l’instant.'; if (U.ouvert) dessine(); return file() }
    C.enCours = 1; a.vol = 1; a.essaiT = Date.now(); let attente = 0;
    try {
      if (C.mode === 'ancien') {
        a.anc = 1; C.ditT = Date.now(); await Compte.appel('POST', ANCIENNE, { action: 'dire', texte: a.texte, clan: C.clan }); C.ditT = Date.now(); recu(a);
        if (c === C && C.vol) await C.vol; if (c === C && C.att.includes(a)) await relit(); if (c === C) { C.att = C.att.filter(z => z !== a); U.anime = 0 }
      } else {
        const b = { clan: a.clan, action: a.vig ? 'vignette' : 'dire', cle: a.cle }; if (a.vig) b.vig = a.vig; else b.texte = a.texte; if (a.rep) b.rep = a.rep.id;
        const d = await Compte.appel('POST', ROUTE, b); recu(a, d); if (c === C) { if (d.rev != null) change(d); if (d.deja && !(d.e || []).length && !C.vol) C.att = C.att.filter(z => z !== a); purge() }
      }
    } catch (e) {
      a.vol = 0; if (c === C) {
        if (e.code === 'trop_vite') attente = ((e.d && e.d.attente) || 3) * 1000 + 200;
        else if (e.code === 'trop_de_requetes') attente = 60000;
        else if (C.mode === 'ancien' && e.st === 409 && /trois secondes/.test(e.msg || '')) attente = 3300;
        else if (e.st === 403 && e.code === 'silence') { C.att = C.att.filter(z => z !== a); rendTexte(a); avis(e.msg || 'L’écriture est suspendue pour l’instant.', 1); if (!direct()) relit() }
        else if (e.code === 'guilde_changee') { C.att = C.att.filter(z => z !== a); rendTexte(a); C.charge = 0; relit() }
        else if (neuf() && absent(e)) { attente = 5000; await (C.vol || relit()) }      // le serveur est revenu en arrière : le message partira par l'ancienne route
        else if (e.st && e.st < 500) { a.etat = 'refus'; a.err = e.msg || 'Message refusé.' }
        else { a.etat = 'echec'; if (C.mode === 'ancien') C.vol || await relit() }
      }
    } finally { c.enCours = 0 }
    if (c !== C) { file(); return } gardeAttente(); if (U.ouvert) dessine(); if (C.att.some(z => z.etat === 'envoi')) attente && neuf() ? T.file = setTimeout(file, attente) : attente ? T.file = setTimeout(file, Math.min(attente, 3300)) : file();
  }
  function rendTexte(a) { if (!R || U.brDe !== cleBr()) { try { if (a.texte && !sessionStorage.getItem(cleBr())) sessionStorage.setItem(cleBr(), a.texte) } catch (e) { } return } if (a.texte && !D.champ.value.trim()) { D.champ.value = a.texte; tailleChamp() } if (a.rep && C.l.has(a.rep.id)) repond(C.l.get(a.rep.id)) }
  async function agit(b, d) {     // réaction ou suppression
    const c = C; try { const r = await Compte.appel('POST', ROUTE, Object.assign({ clan: C.clan }, b)); if (c === C && r.rev != null) change(r) }
    catch (e) { if (c !== C) return; avis(e.msg || d || 'Ça n’est pas passé. Réessaie.', 1); C.charge = 1; if (e.code === 'message_absent' || !e.st) relit(); if (b.action === 'reagir') { const l = C.l.get(b.id); if (l && l._re) { l.re = l._re; delete l._re; dessine() } } }
  }
  function reagit(id, r) {
    const l = C.l.get(id); if (!l || l.g !== 'msg' || !neuf()) return; const avant = l.re || [], mien = avant.find(x => x.q.includes(C.moi)), r2 = mien && mien.r === r ? '' : r; if (r2 && ditMuet()) return;
    let re = avant.map(x => ({ r: x.r, q: x.q.filter(n => n !== C.moi) })).filter(x => x.q.length);
    if (r2) { const o = re.find(x => x.r === r2); o ? o.q.push(C.moi) : re.push({ r: r2, q: [C.moi] }); re.sort((a, b) => C.reac.indexOf(a.r) - C.reac.indexOf(b.r)) }
    C.l.set(id, Object.assign({}, l, { re, _re: avant })); dessine(auBas()); son('ui'); agit({ action: 'reagir', id, r: r2 });
  }
  async function modere(b) { try { await Compte.appel('POST', ANCIENNE, Object.assign({ clan: C.clan }, b)); if (!direct()) relit(); avis(b.action === 'masquer' ? 'Message retiré.' : b.action === 'silence' ? 'Écriture suspendue 15 minutes.' : 'Il peut écrire de nouveau.') } catch (e) { avis(e.msg || 'Ça n’est pas passé. Réessaie.', 1) } }
  /* éclats : la seule voie est Compte.entraide (version de la sauvegarde vérifiée des deux côtés) */
  async function eclats(b, dit) {
    if (U.occupe) return false; U.occupe = 1; dessine(); let ok = false;
    try {
      await Compte.entraide(Object.assign({ clan: C.clan }, b), delta => { const sv = _('SV'); sv.sh = sv.sh || {}; for (const id in delta) { const n = delta[id]; if (n > 0 && b.action !== 'annuler') _('addSh')(id, n); else { sv.sh[id] = (sv.sh[id] || 0) + n; if (n > 0) _('addSh')(id, 0) } } });
      ok = true; son(b.action === 'demander' ? 'ui' : 'coin'); avis(dit); if (!direct()) relit();
    } catch (e) { avis((e.d && e.d.erreur) || e.msg || (e.code ? 'Échange non confirmé. Attends un instant avant de recommencer.' : e.message) || 'Ça n’est pas passé.', 1); relit() }
    U.occupe = 0; U.sur = 0; dessine(); return ok;
  }

  /* ---------- « écrit… » ---------- */
  function jecris(on) {
    if (!direct()) return; const n = Date.now(); if (on ? n - U.ecritT < DELAI.ecrit : !U.ecritOn) return;
    U.ecritT = on ? n : 0; U.ecritOn = on ? 1 : 0; G_().dit({ t: 'ecrit', o: on ? 1 : 0 });
  }
  function ecrivent() {
    clearTimeout(T.ecrit); const n = Date.now(); let min = 0; C.ecrit.forEach((t, k) => { if (t <= n) C.ecrit.delete(k); else min = Math.min(min || t, t) });
    if (min) T.ecrit = setTimeout(ecrivent, min - n + 20); if (!U.ouvert) return;
    const l = [...C.ecrit.keys()]; D.ecr.classList.toggle('la', !!l.length); if (l.length) D.ecrT.textContent = l.length === 1 ? l[0] + ' écrit' : l.length === 2 ? l[0] + ' et ' + l[1] + ' écrivent' : l.length + ' membres écrivent';
  }

  /* ---------- appelé par guilde_groupe.js ---------- */
  function lien(e) {
    clearTimeout(T.sonde); C.direct = false;
    if (e === 'oubli') { oublie(); prochain(); return }
    if (e === 'guilde') { oublie(); C.mode = 'rien'; prochain(); majBoutons(); try { if (_('S').screen === 'guilde') Guilde.x('refresh'); else Guilde._etat().srv.t = 0 } catch (x) { } return }      // renvoyé ou parti : l'écran Guilde se relit tout de suite
    if (e === 'ok') { if (C.mode === 'rien') C.mode = ''; T.sonde = setTimeout(() => { if (!C.direct) relit() }, DELAI.sonde) }   // pas de « chat_etat » : ancien serveur ?
    else { C.ecrit.clear(); ecrivent() }
    prochain(); if (U.ouvert) etatTete();
  }
  function recoit(m) {
    const t = m.t; if (t === 'chat') { change(m); return true }
    if (t === 'chat_etat') {
      clearTimeout(T.sonde); const autre = C.clan != null && C.clan !== m.clan; C.direct = true; C.mode = 'neuf'; C.recul = 0; C.erreur = '';
      if (autre) oublieFil(); else if (C.charge && C.rev == null) { const a = C.att; oublieFil(); C.att = a }      // l'ancien serveur vient d'être remplacé : tout relire, en gardant ce qui n'est pas parti
      if (m.guilde) nomme_(m.guilde); C.clan = m.clan; C.moi = m.moi || monNom(); C.lu = Math.max(C.lu, m.lu | 0); membresGardes();
      C.vise = m.rev; if (C.charge && m.rev !== C.rev) relit(); else if (!C.charge) { C.rev = m.rev; C.der = m.der | 0; C.nl = m.nl | 0; C.nm = m.nm | 0; if (U.ouvert || C.att.length || LS.lis(cleAtt())) relit() }
      if (C.charge) reprendAttente(); prochain(); majBoutons(); if (U.ouvert) etatTete(); return true;
    }
    if (t === 'chat_lu') { C.lu = Math.max(C.lu, m.lu | 0); C.recus.forEach((x, id) => { if (id <= C.lu) C.recus.delete(id) }); C.nl = m.nl | 0; C.nm = m.nm | 0; majBoutons(); return true }
    if (t === 'chat_gens') { if (Array.isArray(m.gens)) { membres(m.gens); roles() } if (U.ouvert) dessine(); return true }
    if (t === 'chat_sil') { C.sil = Array.isArray(m.silences) ? m.silences : []; if (U.ouvert) dessine(); return true }
    if (t === 'ecrit') { const n = String(m.n || '').slice(0, 24); if (n && n !== C.moi) { m.o ? C.ecrit.set(n, Date.now() + DELAI.ecritFin) : C.ecrit.delete(n); ecrivent() } return true }
    return false;
  }
  function oublieFil() { const m = C.mode, d = C.direct; C = vide(); C.mode = m; C.direct = d; U.rep = null; U.sep = 0; U.vus = 0 }
  function hall() { if (U.ouvert) { gens(); etatTete(); cartes() } }

  /* ==================== dessin ==================== */
  let R = null; const D = {}, N = new Map();
  const h = (t, c, ...k) => { const e = document.createElement(t); if (c) e.className = c; for (const x of k) if (x != null && x !== false) e.append(x.nodeType ? x : String(x)); return e };
  const html = s => { const t = document.createElement('template'); t.innerHTML = s; return t.content.firstChild };
  const btn = (c, a, lib, ...k) => { const b = h('button', c, ...k); b.type = 'button'; b.dataset.a = a; if (lib) { b.setAttribute('aria-label', lib); b.title = lib } return b };
  const S = (p, c) => `<svg class="gc-i${c ? ' ' + c : ''}" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const IC = {
    bulle: '<path class="p" d="M5 4h14a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-7l-5 4.200V17H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"/><path class="t" d="M7.500 10.600h.01M12 10.600h.01M16.500 10.600h.01"/>',
    retour: '<path d="M15 4l-8 8 8 8"/>', croix: '<path d="M5 5l14 14M19 5L5 19"/>', envoi: '<path class="p" d="M3 20.500l19-8.500L3 3.500l2.500 7L14 12l-8.500 1.500z"/>', rep: '<path d="M10 6L4 11.500 10 17M4.500 11.500H14a6 6 0 0 1 6 6v1.500"/>',
    sourire: '<circle cx="11.500" cy="12.500" r="8.500"/><path d="M8 14.500c1.800 2.600 5.200 2.600 7 0M8.700 9.800h.01M14.300 9.800h.01M19 2v5M21.500 4.500h-5"/>', points: '<path class="t" d="M5 12h.01M12 12h.01M19 12h.01"/>', copie: '<path d="M9 9h11v12H9zM15 9V3H4v12h5"/>',
    drapeau: '<path d="M5 22V3M5 4h13l-3 4.500L18 13H5"/>', corb: '<path d="M4 7h16M9 7V4h6v3M6.500 7l1 14h9l1-14M10.500 11v6M13.500 11v6"/>', oeil: '<path d="M3 3l18 18M10 5.300A10 10 0 0 1 22 12a14 14 0 0 1-3 3.800M6 7a14 14 0 0 0-4 5c2.500 5 7 7.500 12 6.300"/>',
    muet: '<path d="M5 11a7 7 0 0 0 11 5.700M19 11a7 7 0 0 1-.5 2.600M12 18v4M9 6a3 3 0 0 1 6 0v5M3 3l18 18"/>', horloge: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.500l3.500 2"/>', coche: '<path d="M4 12.500l5.500 5.500L20 6.500"/>', alerte: '<circle cx="12" cy="12" r="9.500"/><path d="M12 6.500v7M12 17.300h.01"/>',
    gens: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4.500 3-7 7-7s7 2.500 7 7M16 4.300a4 4 0 0 1 0 7.400M18.500 14.500c2.300 1 3.500 3.300 3.500 6.500"/>', eclat: '<path class="p" d="M12 1.500l6 7-6 14-6-14z"/><path class="l" d="M6 8.500h12M12 1.500l-2.500 7L12 22.500l2.500-14z"/>', reg: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.700"/><circle cx="8" cy="17" r="2.700"/>',
    vig: '<path d="M4 3h16a1 1 0 0 1 1 1v10l-7 7H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM21 14h-6a1 1 0 0 0-1 1v6"/><path d="M8.500 9.500h.01M14.500 9.500h.01M8 13c1.500 1.800 4 2 5.500 1"/>', bas: '<path d="M12 4v15M5 12.500l7 7 7-7"/>', ech: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>', porte: '<path d="M10 4H5v16h5M14 8l4 4-4 4M9 12h9"/>', entre: '<path d="M14 4h5v16h-5M10 8l4 4-4 4M3 12h11"/>', cible: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>', plus: '<path d="M12 5v14M5 12h14"/>', moins: '<path d="M5 12h14"/>', epees: '<path d="M4 4l11 11M20 4L9 15M4 4h3.500M4 4v3.500M20 4h-3.500M20 4v3.500M6 13l5 5M18 13l-5 5M8 16l-4 4M16 16l4 4"/>'
  };
  const ic = (n, c) => html(S(IC[n], (n === 'bulle' || n === 'envoi' || n === 'eclat' ? 'plein ' : '') + (c || '')));
  const reac = r => html(`<svg class="gc-r" viewBox="0 0 32 32" aria-hidden="true"><use href="#gcr-${r}"/></svg>`);
  const byId = id => { try { return _('byId')(id) } catch (e) { return null } };
  const nomD = id => { const c = byId(id); return c ? c.name : 'dragon' };
  const de = n => (/^[aeiouyàâéèêëîïôöûüh]/i.test(n) ? 'd’' : 'de ') + n;
  const nEcl = n => n + (n > 1 ? ' éclats' : ' éclat');
  /* pic() du jeu dessine un visage de secours tant que ses images ne sont pas prêtes : ici l'image d'abord, le secours seulement si elle manque */
  const portrait = id => { const c = byId(id), s = h('span', 'gc-pp'); if (!c) return s; const p = h('span', 'por r' + c.rar), im = new Image(); im.alt = ''; im.decoding = 'async'; im.draggable = false; im.onerror = () => { s.textContent = ''; try { s.append(html(_('pic')(c))) } catch (e) { } }; im.src = _('ppU')(id); p.append(im); s.append(p); return s };
  const COUL = ['#ff8f8f', '#ffb066', '#ffe070', '#b6ef6e', '#6fe8a8', '#6fdcf0', '#8fb8ff', '#c9a2ff', '#ff9ad8', '#dfe3ee', '#f0c9a0', '#ffc7c7', '#d7f5b0', '#a8efe0', '#b9d4ff', '#e6cfff', '#ffc0ea', '#d0b36a', '#8fcf8f', '#b0b6f5'];      // dix bien distinctes, puis dix plus pâles
  const somme = n => { let x = 0; for (const c of n) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x % 10 };
  /* chaque membre garde sa couleur ; deux membres ne partagent la même qu'au-delà de vingt */
  function teinte(n) {
    n = String(n).toLowerCase(); if (C.coulDe !== C.gens) {
      C.coulDe = C.gens; C.coul = new Map(); const pris = new Set();
      C.gens.map(g => String(g.n).toLowerCase()).sort().forEach(k => { const a = somme(k); let i = a, e = 0; while (pris.has(i) && ++e < 20) i = (a + 3 * e) % 10 + (e < 10 ? 0 : 10); pris.add(i); C.coul.set(k, COUL[i]) });
    } return C.coul.get(n) || COUL[somme(n)];
  }
  function tete(n) {              // portrait d'un membre : son premier dragon, sinon son initiale
    let id = ''; if (n === C.moi) { try { const sv = _('SV'); id = (sv.team || []).find(i => sv.owned[i]) || '' } catch (e) { } } else { const g = C.gens.find(x => x.n === n); id = (g && g.a) || '' }
    if (id && byId(id)) return portrait(id); const s = h('span', 'gc-pp ini', String(n || '?').slice(0, 1).toUpperCase()); s.style.setProperty('--c', teinte(n)); return s;
  }
  const chefDe = n => C.gens.some(g => g.n === n && g.chef) || (!C.gens.length && n === C.moi && C.chef) || (() => { try { return Guilde._etat().srv.v.membres.some(m => m.role === 'chef' && memeNom(m.nom, n)) } catch (e) { return false } })();
  const heure = d => new Date(d * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const cleJour = d => { const x = new Date(d * 1000); return x.getFullYear() + '-' + x.getMonth() + '-' + x.getDate() };
  function jour(d) {
    const k = cleJour(d), n = Date.now() / 1000; if (k === cleJour(n)) return 'Aujourd’hui'; const h_ = new Date(); h_.setDate(h_.getDate() - 1); if (k === cleJour(h_ / 1000)) return 'Hier';
    const x = new Date(d * 1000), o = { day: 'numeric', month: 'long' }; if (x.getFullYear() !== new Date().getFullYear()) o.year = 'numeric'; return x.toLocaleDateString('fr-FR', o);
  }
  const resume = l => l.g === 'don' ? `cherche ${nEcl(l.q)} ${de(nomD(l.ch))}` : l.vig ? 'Vignette ' + nomD(l.vig) : String(l.m || '').replace(/\s+/g, ' ');
  /* texte avec les @Nom des membres mis en couleur */
  function texte(m) {
    const f = document.createDocumentFragment(), noms = [...new Set(C.gens.map(g => g.n).concat(C.moi || []))].filter(Boolean).sort((a, b) => b.length - a.length).map(n => n.replace(/[^\w-]/g, '\\$&'));
    if (!noms.length) { f.append(m); return f } const re = new RegExp('@(' + noms.join('|') + ')(?![\\w-])', 'gi'); let i = 0, x;
    while ((x = re.exec(m))) { if (x.index > i) f.append(m.slice(i, x.index)); f.append(h('span', 'gc-at' + (memeNom(x[1], C.moi) ? ' moi' : ''), x[0])); i = x.index + x[0].length } if (i < m.length) f.append(m.slice(i)); return f;
  }

  const arrivees = L => { const n = L.length, r = n - 3; return (n < 5 ? L.slice(0, -1).join(', ') + ' et ' + L[n - 1] : L.slice(0, 3).join(', ') + ' et ' + r + ' autres') + ' ont rejoint la guilde.' };

  /* ---------- une ligne ---------- */
  function articles() {
    const out = []; let j = '', p = null; const ajoute = o => { o.sig = JSON.stringify([o.t, o.s]); out.push(o); return o };
    if (C.ids.length || C.att.length) ajoute(C.plus ? { k: 'haut', t: 'charge', s: C.page } : { k: 'haut', t: 'debut', s: neuf() ? 1 : 0 });
    const jourSi = d => { const k = cleJour(d); if (k !== j) { j = k; ajoute({ k: 'j' + k, t: 'jour', s: jour(d), d }); p = null } };
    C.ids.forEach(id => {
      const l = C.l.get(id); jourSi(l.d); if (U.sep && id >= U.sep && !out.sep) { out.sep = 1; ajoute({ k: 'sep', t: 'sep', s: 1 }); p = null }
      if (l.g === 'vie') {
        p = null; const v = out[out.length - 1];
        if (l.k === 'arrivee' && l.n && v && v.t === 'vie' && v.l.k === 'arrivee' && v.l.n) { v.noms = (v.noms || [v.l.n]).concat(l.n); v.s = [v.l, v.noms]; v.sig = JSON.stringify([v.t, v.s]); return }   // plusieurs arrivées de suite : une seule ligne
        ajoute({ k: 'l' + id, t: 'vie', l, s: l }); return;
      }
      if (l.g === 'don') { p = null; ajoute({ k: 'l' + id, t: 'don', l, s: [l, etatDon(l), U.sur === 'f' + id, U.occupe, (C.gens.find(g => g.n === l.n) || {}).a] }); return }
      const moi = l.n === C.moi, suit = p && p.l.n === l.n && l.d - p.l.d < DELAI.suite; if (suit) { p.fin = 0; p.sig = JSON.stringify([p.t, p.s, 0]) }
      p = ajoute({ k: moi && l.c ? 'k' + l.c : 'l' + id, t: 'msg', l, moi, suit: suit ? 1 : 0, fin: 1, s: [l, suit ? 1 : 0, moi ? '' : (C.gens.find(g => g.n === l.n) || {}).a, chefDe(l.n), moi ? '' : teinte(l.n), l.rep && l.rep.n ? teinte(l.rep.n) : ''] });
    });
    C.att.forEach(a => {
      jourSi(a.t / 1000); const suit = p && p.l.n === C.moi && a.t / 1000 - p.l.d < DELAI.suite; if (suit) { p.fin = 0; p.sig = JSON.stringify([p.t, p.s, 0]) }
      p = ajoute({ k: 'k' + a.cle, t: 'msg', moi: 1, a, suit: suit ? 1 : 0, fin: 1, l: { id: 0, g: 'msg', n: C.moi, d: a.t / 1000, m: a.texte || '', vig: a.vig, rep: a.rep }, s: [a.etat, a.err, a.texte, a.vig, a.rep, lienOk(), suit ? 1 : 0] });
    });
    return out;
  }
  function citation(r, titre) {
    const q = btn('gc-cit', r.n ? 'aller' : '', r.n ? 'Aller au message de ' + r.n : ''); q.dataset.id = r.id; q.style.setProperty('--c', r.n ? teinte(r.n) : '#8f84ad');
    if (!r.n) { q.classList.add('mort'); q.append(h('span', '', 'Message supprimé')); return q }
    if (r.vig) q.append(portrait(r.vig)); const s = h('span', 'gc-cit-t', h('b', '', titre || (r.n === C.moi ? 'Toi' : r.n)), h('span', '', r.vig ? 'Vignette ' + nomD(r.vig) : r.m || '')); q.append(s); return q;
  }
  function construit(o) {
    const l = o.l;
    if (o.t === 'jour') return h('p', 'gc-jour', h('span', '', o.s));
    if (o.t === 'sep') return h('p', 'gc-sep', h('span', '', 'Nouveaux messages'));
    if (o.t === 'charge') return h('p', 'gc-haut', h('i', 'gc-tourne'), 'On remonte la conversation…');
    if (o.t === 'debut') return h('p', 'gc-haut', o.s ? 'Début de la conversation. Les messages sont gardés 30 jours.' : 'Les 40 derniers messages de la guilde.');
    if (o.t === 'vie') { const i = { arrivee: 'entre', creation: 'entre', depart: 'porte', objectif: 'cible', don: 'eclat', echange: 'ech' }[l.k]; return h('p', 'gc-vie', h('span', '', l.k === 'chef' ? html('<i class="pic pic-cou"></i>') : ic(i || 'cible'), h('span', '', o.noms ? arrivees(o.noms) : l.m || ''), h('time', '', heure(l.d)))) }
    const e = h('article', 'gc-m' + (o.moi || l.n === C.moi ? ' moi' : '') + (o.suit ? ' suit' : '') + (o.fin === 0 ? '' : ' fin')); e.dataset.id = l.id || 0; const moi = l.n === C.moi;
    if (!moi) e.append(o.suit ? h('span', 'gc-pp rien') : tete(l.n));
    if (o.t === 'don') { e.classList.add('fin'); e.append(h('div', 'gc-col', carte(l, 'f'))); return e }
    const b = h('div', 'gc-b' + (l.vig ? ' vig' : '') + ((l.men || []).includes(C.moi) && !moi ? ' pourmoi' : '')), at = o.a, su = !at || at.etat === 'recu';
    if (!moi && !o.suit) { const n = h('b', 'gc-n', l.n); n.style.setProperty('--c', teinte(l.n)); if (chefDe(l.n)) { const c = html('<i class="pic pic-cou" role="img" aria-label="chef"></i>'); c.title = 'Chef de la guilde'; n.append(c) } b.append(n) }
    if (l.rep) b.append(citation(l.rep));
    const t = h('span', 'gc-h', heure(l.d)); if (moi) { const s = su ? 'coche' : at.etat === 'envoi' ? 'horloge' : 'alerte', i = ic(s); i.setAttribute('aria-hidden', 'false'); i.setAttribute('role', 'img'); i.setAttribute('aria-label', su ? 'Envoyé' : at.etat === 'envoi' ? 'Envoi en cours' : 'Non envoyé'); t.append(i) }
    if (l.vig) { const c = byId(l.vig), v = h('figure', 'gc-v'); if (c) { const im = new Image(); im.loading = 'lazy'; im.alt = 'Vignette ' + c.name; im.draggable = false; im.src = 'img/dragons/' + c.id + '-bd.webp'; im.onerror = () => { im.onerror = null; im.src = 'img/dragons/' + c.id + '-pp.webp' }; v.append(im, h('figcaption', '', c.name)) } else v.append(h('figcaption', '', 'Vignette')); v.append(t); b.append(v) }
    else { const p = h('p', 'gc-t'); p.append(texte(String(l.m || '')), t); b.append(p); const code = codeGroupe(l); if (code && !moi) { const j = btn('btn gc-petit', 'code', '', ic('epees'), 'Rejoindre'); j.dataset.b = code; b.append(j) } }
    const col = h('div', 'gc-col'), lig = h('div', 'gc-lig', b); col.append(lig);
    if (!at) {
      const o_ = h('div', 'gc-out'); if (neuf()) o_.append(btn('', 'reagirici', 'Réagir', ic('sourire')), btn('', 'repondre', 'Répondre', ic('rep'))); o_.append(btn('', 'menu', 'Options du message de ' + (moi ? 'toi' : l.n), ic('points'))); lig.append(o_);
      if (l.re && l.re.length) { const r = h('div', 'gc-res'); l.re.forEach(x => { if (!REACTIONS[x.r]) return; const c = btn('gc-chip' + (x.q.includes(C.moi) ? ' on' : ''), 'chip', REACTIONS[x.r] + ' : ' + x.q.join(', '), reac(x.r), h('b', '', x.q.length)); c.dataset.r = x.r; c.setAttribute('aria-pressed', x.q.includes(C.moi)); r.append(c) }); col.append(r) }
    } else if (su) { } else if (at.etat !== 'envoi') { const k = h('p', 'gc-ko', at.err || (lienOk() || C.mode === 'ancien' ? 'Non envoyé.' : 'Pas de connexion, il partira dès le retour.'), at.etat === 'refus' && !at.texte ? null : btn('gc-lien', 'relance', '', at.etat === 'echec' ? 'Réessayer' : 'Reprendre le texte'), btn('gc-lien', 'jette', '', 'Supprimer')); k.dataset.cle = at.cle; col.append(k); e.classList.add('ko') } else e.classList.add('part');
    e.append(col); return e;
  }
  /* appel au groupe (« … code ABCDE ») : bouton seulement s'il est récent */
  const codeGroupe = l => { const x = /^Groupe de (?:Raid|Campagne)\b.* : code ([A-Z]{5})$/.exec(l.m || ''); return x && Date.now() / 1000 - l.d < 1800 ? x[1] : '' };

  /* ---------- carte d'éclats ---------- */
  function etatDon(l) {
    const sv = _('SV'), sh = (sv.sh && sv.sh[l.ch]) || 0, max = id => sv.owned && sv.owned[id] && sv.owned[id].s >= 5; let but = 10; try { but = _('shNeed')(l.ch) } catch (e) { }
    return { sh, but, max: !!max(l.ch), non: l.n === C.moi ? '' : sh < l.q ? (sh ? `Il t’en manque ${l.q - sh}` : 'Tu n’en as pas') : l.pr && max(l.pr) ? nomD(l.pr) + ' a déjà 5 étoiles' : '' };
  }
  function jauge(sh, but, max) { const j = h('div', 'gc-jauge'), b = h('i'); b.style.width = (max ? 100 : Math.min(100, sh / but * 100)) + '%'; j.append(h('div', '', b), h('small', '', max ? `Tu en as ${sh}, déjà 5 étoiles` : `Tu en as ${sh} sur ${but}`)); return j }
  function carte(l, ou) {
    const moi = l.n === C.moi, e = etatDon(l), c = byId(l.ch), k = h('div', 'gc-carte r' + (c ? c.rar : 'C') + (l.ok ? ' ok' : '')), sur = U.sur === ou + l.id; k.dataset.ou = ou; k.dataset.id = l.id;
    const t = h('div', 'gc-carte-h', h('span', '', h('b', '', moi ? 'Toi' : l.n), moi ? (l.ok ? ', tes éclats sont là' : ' cherches') : l.pr ? ' propose un échange' : ' cherche des éclats'), h('time', '', heure(l.d))); if (moi && !l.ok) t.firstChild.lastChild.textContent = l.pr ? ', ton échange' : ', ta demande';
    const im = h('div', 'gc-carte-i', portrait(l.ch)); if (l.pr && !l.ok) im.append(ic('ech'), portrait(l.pr));
    k.append(t, h('div', 'gc-carte-c', im, h('div', '', h('strong', '', `${nEcl(l.q)} ${de(nomD(l.ch))}`), h('small', '', l.ok ? 'Quelqu’un a répondu à ta demande.' : l.pr ? `contre ${nEcl(l.q)} ${de(nomD(l.pr))}` : `${RARETE[c && c.rar] || ''} · don, sans contrepartie`))));
    if (!moi) k.append(jauge(e.sh, e.but, e.max));
    const a = h('div', 'gc-carte-a'), B = (cl, act, tx, no) => { const b = btn('btn' + cl, act, '', tx); b.disabled = !!(no || U.occupe); a.append(b); return b };
    if (moi) { if (l.ok) B('', 'retirer', `Récupérer ${nEcl(l.q)}`); else { a.append(h('small', '', l.ail ? 'Déposée dans ton ancienne guilde.' : 'En attente d’une réponse.')); B(' ghost', 'annuler', 'Annuler') } }
    else if (e.non) a.append(h('em', '', e.non))
    else if (sur) { a.append(h('small', '', l.pr ? 'Échanger pour de bon ?' : 'Donner pour de bon ?')); B(' ghost', 'nondon', 'Non'); B('', 'ouidon', 'Oui') }
    else B('', 'don', l.pr ? 'Échanger' : 'Donner');
    if (moi && l.ok) a.style.gridColumn = '1/-1'; k.append(a); return k;
  }

  /* ---------- le fil ---------- */
  /* lignes à l'écran et leur place, d'abord celles qu'on voit en entier : la première encore là après une mise à jour reprend sa place */
  function reperes() {
    const y = D.fil.scrollTop, H = y + D.fil.clientHeight, L = [];
    N.forEach((n, k) => { if (k[0] !== 'l' && k[0] !== 'k') return; const p = n.e.offsetTop; if (p + n.e.offsetHeight > y && p < H) L.push([p - y, k]) }); return L.sort((a, b) => (a[0] < 0) - (b[0] < 0) || a[0] - b[0]);
  }
  function recale(L) { for (const [p, k] of L) { const n = N.get(k); if (!n) continue; const d = n.e.offsetTop - D.fil.scrollTop - p; if (d) D.fil.scrollTop += d; return } }
  function dessine(bas) {
    if (!R || !U.ouvert) return; if (bas === undefined) bas = auBas(); const lus = bas ? [] : reperes(), items = C.charge ? articles() : [], vus = new Set(), box = D.lignes; let ref = box.firstChild;
    items.forEach(o => {
      vus.add(o.k); let n = N.get(o.k);
      if (!n || n.sig !== o.sig) {
        const e = construit(o); if (n) { const f = n.e.contains(document.activeElement) && document.activeElement.dataset.a; if (ref === n.e) ref = e; n.e.replaceWith(e); if (f) { const z = e.querySelector(`[data-a="${f}"]`); z && z.focus({ preventScroll: true }) } } else if (U.anime && o.l) e.classList.add('neuf');
        N.set(o.k, n = { e, sig: o.sig });
      }
      if (n.e !== ref) box.insertBefore(n.e, ref); else ref = ref.nextSibling;
    });
    N.forEach((n, k) => { if (!vus.has(k)) { n.e.remove(); N.delete(k) } });
    const rien = C.charge && !C.att.length && ![...C.l.values()].some(l => l.g !== 'vie'); D.vide.hidden = !(rien || !C.charge); if (!C.charge || rien) accueil(rien);
    if (bas) D.fil.scrollTop = D.fil.scrollHeight; else recale(lus); U.bas = auBas(); bouton(); etatTete(); gens(); aide(); cartes(); pied(); ecrivent();
  }
  function accueil(rien) {
    const k = rien ? 'vide' : C.erreur && !C.vol ? 'erreur' : C.mode === 'rien' ? 'rien' : 'charge'; if (D.vide.dataset.k === k) return; D.vide.dataset.k = k; D.vide.textContent = '';
    if (k === 'charge') D.vide.append(h('i', 'gc-tourne'), h('p', '', 'On ouvre la conversation…'));
    else if (k === 'erreur') D.vide.append(h('h4', '', 'La conversation ne répond pas'), h('p', '', 'Vérifie ta connexion. On réessaie tout seul dans un instant.'), btn('btn', 'relit', '', 'Réessayer'));
    else if (k === 'rien') D.vide.append(h('h4', '', 'Pas de guilde'), h('p', '', 'Rejoins une guilde pour discuter avec ses membres.'));
    else {
      const f = h('div', 'gc-vide-d'); ['gaia', 'brasero', 'givrelame'].forEach(id => byId(id) && f.append(portrait(id)));
      D.vide.append(f, h('h4', '', 'La conversation commence ici'), h('p', '', 'Personne n’a encore parlé. Dis bonjour à ta guilde.'),
        h('div', 'gc-vide-b', btn('gc-mot', 'mot', '', 'Salut tout le monde !'), btn('gc-mot', 'mot', '', 'Qui vient en Raid ce soir ?'), btn('gc-mot', 'demande', '', ic('eclat'), 'Demander des éclats')));
    }
  }
  function bouton() { regarde(); const v = !auBas(), n = v ? dessous() : 0; D.bas.classList.toggle('la', v && !D.vide.offsetParent); D.basT.textContent = n ? n + (n > 1 ? ' nouveaux' : ' nouveau') : ''; D.bas.classList.toggle('n', !!n); D.bas.setAttribute('aria-label', n ? n + (n > 1 ? ' nouveaux messages' : ' nouveau message') + ', descendre' : 'Descendre au dernier message') }

  /* ---------- en-tête, membres ---------- */
  function presents() {            // [{n, chef, a, niv, o, e}] en ligne d'abord ; la liaison directe fait foi
    const g = window.Groupe ? Groupe.etat() : { membres: [], lien: '' }, M = new Map(g.membres.map(m => [m.nom.toLowerCase(), m])), moi = C.moi || monNom(); let L = C.gens;
    if (!L.length) L = g.membres.map(m => ({ n: m.nom, chef: chefDe(m.nom) ? 1 : 0, a: '', niv: m.niveau, o: m.enLigne ? 1 : 0 })).concat({ n: moi, chef: C.chef ? 1 : 0, a: '', niv: 0, o: 1 });
    return L.map(x => { const m = M.get(x.n.toLowerCase()), soi = x.n === moi; return { n: x.n, chef: x.chef, soi, niv: (m && m.niveau) || x.niv || 0, o: soi || (g.lien === 'ok' && m ? m.enLigne : !!x.o), e: m ? m.occupe : '' } }).sort((a, b) => b.o - a.o || b.chef - a.chef || a.n.localeCompare(b.n));
  }
  function etatTete() {
    if (!R) return; let nom = C.nom, sig = C.sigle; try { const g = Guilde._etat().srv.v.guilde; nom = nom || g.nom; sig = sig || g.sigle } catch (e) { } if (C.clan) { const k = 'arene-chat-nom', v = LS.lis(k) || ''; if (nom && v !== C.clan + '|' + nom) LS.pose(k, C.clan + '|' + nom); else if (!nom && v.startsWith(C.clan + '|')) nom = v.slice(C.clan.length + 1) } nom = nom || 'Chat de guilde'; const L = presents(), on = L.filter(x => x.o), coupe = neuf() && !lienOk() && C.charge;
    D.nom.textContent = nom; D.bl.textContent = sig || ''; D.bl.hidden = !sig; D.sous.textContent = C.erreur && C.charge ? 'Hors connexion, on réessaie' : coupe ? 'Reconnexion…' : on.length + ' en ligne'; D.sous.classList.toggle('coupe', !!(coupe || C.erreur));
    const k = on.slice(0, 4).map(x => x.n).join() + on.length + C.gens.map(g => g.a).join(); if (D.av._k !== k) { D.av._k = k; D.av.textContent = ''; on.slice(0, 4).forEach(x => D.av.append(tete(x.n))); if (on.length > 4) D.av.append(h('span', 'gc-pp ini plus', '+' + (on.length - 4))) }
    const n = [...C.offres.values()].filter(l => l.n !== C.moi ? !etatDon(l).non : l.ok).length; D.offN.textContent = n || ''; D.offN.hidden = !n;
  }
  function gens() {
    if (!R || !U.ouvert) return; const L = presents(), sil = C.sil || [], k = JSON.stringify([L, sil, C.chef, C.gens]); if (D.gens._k === k) return; D.gens._k = k; const y = D.gens.scrollTop; D.gens.textContent = '';
    const on = L.filter(x => x.o); D.gensN.textContent = on.length + ' / ' + L.length;
    const ligne = x => {
      const s = sil.find(z => memeNom(z.nom, x.n)), b = btn('gc-g' + (x.o ? ' la' : ''), x.soi ? '' : 'citer', x.soi ? '' : 'Écrire à ' + x.n), t = tete(x.n); t.append(h('u', x.e ? 'oc' : '')); b.dataset.n = x.n; if (x.soi) b.disabled = true;
      const n = h('b', '', x.n); if (x.chef) { const c = html('<i class="pic pic-cou" role="img" aria-label="chef"></i>'); n.append(c) }
      b.append(t, h('span', '', n, h('small', '', s ? 'Lecture seule jusqu’à ' + heure(s.fin) : (x.soi ? 'toi' : x.o ? x.e === 'combat' ? 'en combat' : x.e === 'groupe' ? 'dans un groupe' : 'en ligne' : 'hors ligne') + (x.niv ? ' · niv. ' + x.niv : ''))));
      if (!s || !C.chef) return b; const r = btn('gc-lien', 'retablir', '', 'Rétablir'); r.dataset.n = s.nom; return h('div', 'gc-g2', b, r);
    };
    on.forEach(x => D.gens.append(ligne(x))); const off = L.filter(x => !x.o); if (off.length) { D.gens.append(h('p', 'gc-st', 'Hors ligne')); off.forEach(x => D.gens.append(ligne(x))) } D.gens.scrollTop = y;
  }

  /* ---------- entraide : demandes en cours, et choix d'un dragon dans une grille ---------- */
  function aide() {
    if (!R || !U.ouvert) return; const A = U.aide, sv = _('SV'), L = [...C.offres.values()].sort((a, b) => (b.n === C.moi) - (a.n === C.moi) || b.id - a.id), mienne = L.find(l => l.n === C.moi); if (mienne && A.vue !== 'liste') A.vue = 'liste';
    const k = JSON.stringify([A, L, L.map(etatDon), U.sur, U.occupe, C.charge, A.vue === 'liste' ? 0 : sv.sh, C.gens.map(g => g.a)]); if (D.aide._k === k) return; D.aide._k = k; const y = D.aide.scrollTop, memeVue = D.aide._v === A.vue; D.aide._v = A.vue; D.aide.textContent = ''; D.aideT.textContent = A.vue === 'liste' ? 'Entraide' : 'Demander des éclats'; D.aideR.hidden = A.vue === 'liste';
    if (A.vue === 'liste') {
      if (!mienne && C.charge) D.aide.append(btn('btn gc-dem', 'demande', '', ic('eclat'), 'Demander des éclats'));
      if (!L.length) D.aide.append(h('p', 'gc-note', 'Aucune demande en cours. Un dragon à faire monter ? Demande ses éclats à la guilde.'));
      L.forEach(l => D.aide.append(carte(l, 'a'))); D.aide.append(h('p', 'gc-note', 'Une demande à la fois, de 1 à 5 éclats de même rareté, hors légendaires. Les éclats que tu proposes sont réservés jusqu’à la réponse.')); D.aide.scrollTop = memeVue ? y : 0; return;
    }
    const max = id => sv.owned && sv.owned[id] && sv.owned[id].s >= 5, sh = id => (sv.sh && sv.sh[id]) || 0, besoin = id => { try { return _('shNeed')(id) } catch (e) { return 10 } }, ids = Object.keys(C.rar).filter(id => byId(id));
    const case_ = (id, on, act, sous) => { const b = btn('gc-case' + (on ? ' on' : ''), act, '', portrait(id), h('b', '', nomD(id)), h('small', '', sous)); b.dataset.b = id; b.setAttribute('aria-pressed', !!on); return b };
    if (!A.ch) {
      const on = h('div', 'gc-ong'); Object.keys(RARETES).forEach(r => { const b = btn(A.rar === r ? 'on' : '', 'rar', '', RARETES[r]); b.dataset.b = r; b.setAttribute('aria-pressed', A.rar === r); on.append(b) });
      const g = h('div', 'gc-grille'); ids.filter(id => C.rar[id] === A.rar && !max(id)).sort((a, b) => (besoin(a) - sh(a)) - (besoin(b) - sh(b)) || nomD(a).localeCompare(nomD(b))).forEach(id => { const c = case_(id, 0, 'choix', sh(id) + ' / ' + besoin(id)), j = h('i', 'gc-mj'), b = h('i'); b.style.width = Math.min(100, sh(id) / besoin(id) * 100) + '%'; j.append(b); c.append(j); g.append(c) });
      D.aide.append(on, g.childElementCount ? g : h('p', 'gc-note', 'Tous tes dragons de cette rareté ont déjà cinq étoiles.'));
    } else {
      const c = byId(A.ch), lim = A.pr ? Math.min(5, sh(A.pr)) : 5; A.q = Math.max(1, Math.min(lim, A.q));
      const q = h('div', 'gc-q'); const m = btn('', 'moins', 'Moins', ic('moins')), p = btn('', 'plus', 'Plus', ic('plus')); m.disabled = A.q <= 1; p.disabled = A.q >= lim; q.append(m, h('output', '', A.q), p);
      const g = h('div', 'gc-grille petite'), don = btn('gc-case don' + (A.pr ? '' : ' on'), 'offre', '', h('span', 'gc-pp', ic('eclat')), h('b', '', 'Rien'), h('small', '', 'un don')); don.dataset.b = ''; don.setAttribute('aria-pressed', !A.pr); g.append(don);
      ids.filter(id => id !== A.ch && C.rar[id] === C.rar[A.ch] && sh(id) > 0).sort((a, b) => sh(b) - sh(a)).forEach(id => g.append(case_(id, A.pr === id, 'offre', sh(id) + ' en stock')));
      const env = btn('btn gc-dem', 'deposer', '', A.pr ? `Proposer ${A.q} contre ${A.q}` : `Demander ${nEcl(A.q)}`); env.disabled = !!U.occupe;
      D.aide.append(h('div', 'gc-choisi r' + c.rar, portrait(A.ch), h('div', '', h('strong', '', c.name), h('small', '', RARETE[c.rar]), jauge(sh(A.ch), besoin(A.ch))), btn('gc-lien', 'autre', '', 'Changer')), h('div', 'gc-lq', h('b', '', 'Combien'), q), h('b', 'gc-tt', 'En échange, je propose'), g, env);
    }
    D.aide.scrollTop = memeVue ? y : 0;
  }

  /* ---------- cartes au-dessus du champ : invitation reçue, mon groupe ---------- */
  function cartes() {
    if (!R || !U.ouvert || !window.Groupe) return; const e = Groupe.etat(), g = e.groupe, v = e.invitations[0], cib = (m, c) => { try { if (m === 'raid') return 'Raid · ' + Guilde.RAIDS[c.raid].name + ', ' + Guilde.TIERS[c.tier].name; return 'Campagne · étape ' + c.etape } catch (x) { return m === 'raid' ? 'Raid' : 'Campagne' } };
    const k = v ? 'v' + v.id + v.nb : g ? 'g' + g.id + g.joueurs.length + g.mode + JSON.stringify(g.cible) + g.enCombat : ''; if (D.cartes._k === k) { if (v) { const r = D.cartes.querySelector('time'); if (r) r.textContent = v.reste + ' s' } return invT(v) } D.cartes._k = k; D.cartes.textContent = ''; D.cartes.hidden = !k; if (!k) return;
    if (v) { const o = btn('btn', 'rejoindre', '', 'Rejoindre'), n = btn('btn ghost', 'plustard', '', 'Plus tard'); o.dataset.b = n.dataset.b = v.id; D.cartes.append(ic('epees'), h('div', '', h('b', '', v.de + ' t’invite'), h('small', '', cib(v.mode, v.cible) + ' · ' + v.nb + (v.nb > 1 ? ' joueurs · ' : ' joueur · '), h('time', '', v.reste + ' s'))), n, o); return invT(v) }
    D.cartes.append(ic('epees'), h('div', '', h('b', '', 'Ton groupe, ' + g.joueurs.length + ' sur ' + g.max), h('small', '', cib(g.mode, g.cible)))); if (!g.enCombat && g.joueurs.length < g.max) D.cartes.append(btn('btn', 'appel', '', 'Appeler la guilde')); D.cartes.append(btn('btn ghost', 'groupe', '', 'Voir'));
  }
  function invT(v) { clearTimeout(T.inv); if (v && U.ouvert) T.inv = setTimeout(cartes, 1000) }

  /* ---------- champ ---------- */
  const muet = () => { const m = !C.chef && (C.sil || []).find(s => memeNom(s.nom, C.moi)); return m && m.fin * 1000 > Date.now() ? m : null };
  const ditMuet = () => { const m = muet(); if (m) avis('Écriture suspendue jusqu’à ' + heure(m.fin) + '.', 1); return !!m };
  function pied() {
    const m = muet(), mu = !!m; R.classList.toggle('muet', mu); if (mu && U.rep) repond(null); D.form.hidden = mu; D.muet.hidden = !mu; clearTimeout(T.muet); if (mu) { D.muetT.textContent = `Le chef a suspendu ton écriture jusqu’à ${heure(m.fin)}. Tu peux lire et échanger des éclats.`; T.muet = setTimeout(() => dessine(), Math.min(2e9, m.fin * 1000 - Date.now() + 500)) }
    D.bvig.hidden = !neuf(); D.champ.maxLength = C.max.texte; const t = D.champ.value, n = C.max.texte - t.length; D.env.disabled = !t.trim() || !C.charge; D.cpt.textContent = n <= 60 ? n : ''; D.cpt.classList.toggle('peu', n <= 15);
  }
  function tailleChamp() { const c = D.champ; c.style.height = 'auto'; const max = R.classList.contains('bas') ? 62 : U.ouvert === 'plein' ? 86 : 118; c.style.height = Math.min(max, c.scrollHeight + 2) + 'px'; c.style.overflowY = c.scrollHeight + 2 > max ? 'auto' : 'hidden' }
  function repond(l) { U.rep = l || null; D.cite.hidden = !l; D.cite.textContent = ''; if (l) { const c = citation({ id: l.id, n: l.n, m: resume(l), vig: l.vig }, 'Réponse à ' + (l.n === C.moi ? 'toi' : l.n)); D.cite.append(ic('rep'), c, btn('gc-ic', 'sansrep', 'Ne plus répondre', ic('croix'))) } }
  function mentions() {
    const c = D.champ, x = /(^|\s)@([\w-]*)$/.exec(c.value.slice(0, c.selectionStart)); let L = [];
    if (x) L = presents().filter(m => !m.soi && m.n.toLowerCase().startsWith(x[2].toLowerCase())).slice(0, 6);
    if (x && L.length === 1 && memeNom(L[0].n, x[2])) L = [];      // le nom est complet : Entrée envoie
    U.men = L.length ? { de: c.selectionStart - x[2].length, l: L.map(m => m.n), i: 0 } : null; D.men.hidden = !U.men; D.men.textContent = ''; c.setAttribute('aria-expanded', !!U.men);
    if (U.men) L.forEach((m, i) => { const b = btn(i ? '' : 'on', 'nomme', '', tete(m.n), h('b', '', m.n), h('small', '', m.o ? 'en ligne' : '')); b.dataset.n = m.n; b.setAttribute('role', 'option'); D.men.append(b) });
  }
  function nomme(n) { const c = D.champ, m = U.men; if (!m) return; const a = c.value.slice(0, m.de) + n + ' ', b = c.value.slice(c.selectionStart).replace(/^\s/, ''); c.value = (a + b).slice(0, C.max.texte); c.focus(); c.setSelectionRange(a.length, a.length); mentions(); tailleChamp(); pied() }
  function dis() {
    let t = D.champ.value.replace(/\r/g, '').trim(); if (!t || !C.charge) return; t = C.max.lignes > 1 ? t.split('\n').slice(0, C.max.lignes).join('\n') : t.replace(/\s+/g, ' ');
    D.champ.value = ''; U.men = null; D.men.hidden = true; tailleChamp(); jecris(0); envoie({ texte: t.slice(0, C.max.texte) }); garde();
  }
  const cleBr = () => 'arene-chat-brouillon:' + monNom().toLowerCase();
  const garde = () => { clearTimeout(T.garde); const k = cleBr(); T.garde = setTimeout(() => { try { const v = D.champ.value; if (k !== cleBr()) return; v ? sessionStorage.setItem(k, v) : sessionStorage.removeItem(k) } catch (e) { } }, 300) };
  function repriseBrouillon() { const k = cleBr(); if (U.brDe === k) return; U.brDe = k; let v = ''; try { v = sessionStorage.getItem(k) || '' } catch (e) { } D.champ.value = v; tailleChamp() }      // autre compte : son brouillon à lui
  function vignettes(on) {
    U.vig = on ? 1 : 0; D.vig.hidden = !on; D.bvig.setAttribute('aria-expanded', !!on); D.bvig.classList.toggle('on', !!on); if (!on) return; D.champ.blur();
    const sv = _('SV'), ids = Object.keys(sv.owned || {}).filter(id => { const c = byId(id); return c && !c.npc && !c.mob }), k = ids.join(); if (D.vigL._k === k) return; D.vigL._k = k; D.vigL.textContent = '';
    ids.sort((a, b) => 'LERC'.indexOf(byId(a).rar) - 'LERC'.indexOf(byId(b).rar) || nomD(a).localeCompare(nomD(b))).forEach(id => { const b = btn('', 'vignette', 'Envoyer ' + nomD(id)), im = new Image(); im.loading = 'lazy'; im.alt = ''; im.src = 'img/dragons/' + id + '-bd.webp'; im.onerror = () => { im.onerror = null; im.src = 'img/dragons/' + id + '-pp.webp' }; b.dataset.b = id; b.append(im, h('span', '', nomD(id))); D.vigL.append(b) });
    if (auBas()) requestAnimationFrame(() => { D.fil.scrollTop = D.fil.scrollHeight });
  }

  /* ---------- menu d'un message ---------- */
  const rot = () => DE.classList.contains('rot');
  /* place d'un élément dans le panneau, dans le sens du jeu (la page est tournée d'un quart de tour au téléphone tenu debout) */
  function place(e, dans) { const r = e.getBoundingClientRect(), z = (dans || R).getBoundingClientRect(); return rot() ? { x: r.top - z.top, y: z.right - r.right, w: r.height, h: r.width } : { x: r.left - z.left, y: r.top - z.top, w: r.width, h: r.height } }
  function menu(id, genre, ancre) {
    const l = C.l.get(id); if (!l || l.g === 'vie') return; fermeMenu(); U.menu = id; U.retour = ancre && ancre.tagName === 'BUTTON' ? ancre : null; const moi = l.n === C.moi, m = D.menu, peutModerer = C.sil != null, parle = neuf() && !muet(); m.textContent = '';
    if (l.g === 'msg' && parle) { const r = h('div', 'gc-choix'), q = (l.re || []).find(x => x.q.includes(C.moi)); C.reac.forEach(k => { const b = btn(q && q.r === k ? 'on' : '', 'react', REACTIONS[k], reac(k)); b.dataset.r = k; b.setAttribute('aria-pressed', !!(q && q.r === k)); r.append(b) }); m.append(r) }
    if (genre !== 'react') {
      const a = h('div', 'gc-acts'), B = (act, i, t, c) => { const b = btn(c || '', act, '', ic(i), t); b.removeAttribute('title'); a.append(b) };
      if (l.g === 'msg' && parle) B('repondre', 'rep', 'Répondre'); if (l.g === 'msg' && !l.vig) B('copier', 'copie', 'Copier'); if (moi && neuf() && l.g === 'msg') B('effacer', 'corb', 'Supprimer', 'non');
      if (!moi && peutModerer && l.g === 'msg') B('signaler', 'drapeau', 'Signaler'); if (C.chef && !moi && peutModerer && l.g === 'msg') { B('masquer', 'oeil', 'Retirer le message', 'non'); B('silence', 'muet', 'Suspendre 15 min', 'non') } if (C.chef && moi && !neuf() && peutModerer && l.g === 'msg') B('masquer', 'oeil', 'Retirer le message', 'non');
      if (a.childElementCount) m.append(a);
    }
    if (!m.childElementCount) { U.menu = null; return } m.dataset.id = id; m.hidden = false; D.voile.hidden = false;
    const n = N.get(moi && l.c ? 'k' + l.c : 'l' + id), b = n && (n.e.querySelector('.gc-b') || n.e.querySelector('.gc-carte')), W = R.clientWidth, H = R.clientHeight, w = m.offsetWidth, hh = m.offsetHeight; if (b) n.e.classList.add('choisi'); U.choisi = n && n.e;
    if (b) { const p = place(b); let x = moi ? p.x + p.w - w : p.x, y = p.y - hh - 8; if (y < 8) y = p.y + p.h + 8; if (y + hh > H - 8) y = Math.max(8, H - hh - 8); m.style.left = Math.max(8, Math.min(W - w - 8, x)) + 'px'; m.style.top = y + 'px' }
    const f = m.querySelector('button'); f && f.focus({ preventScroll: true });
  }
  function fermeMenu() { if (!R || (D.menu.hidden && D.reg.hidden)) return false; D.menu.hidden = D.reg.hidden = D.voile.hidden = true; if (U.choisi) { U.choisi.classList.remove('choisi'); U.choisi = null } U.menu = null; const r = U.retour; U.retour = null; if (r && r.isConnected) r.focus({ preventScroll: true }); return true }
  function volet(v) { U.volet = v || ''; R.dataset.volet = U.volet; if (v) { vignettes(0); D.voile2.hidden = false } else D.voile2.hidden = true }
  function avis(t, mal) { if (!R) return; if (!U.ouvert) return; D.avis.textContent = t || ''; D.avis.classList.toggle('mal', !!mal); D.avis.classList.add('la'); clearTimeout(T.avis); T.avis = setTimeout(() => D.avis.classList.remove('la'), 2600 + Math.min(4000, String(t).length * 45)) }
  function aller(id) { const l = C.l.get(id); if (!l) { if (C.plus) avis('Ce message est plus haut dans la conversation : remonte pour le voir.'); return } const n = N.get(l.n === C.moi && l.c ? 'k' + l.c : 'l' + id); if (!n) return; const p = place(n.e, D.fil); D.fil.scrollTop += p.y - Math.max(20, (D.fil.clientHeight - p.h) / 3); n.e.classList.remove('vise'); void n.e.offsetWidth; n.e.classList.add('vise') }

  const A = {
    fermer: () => ferme(), relit: () => { C.recul = 0; D.vide.dataset.k = ''; relit(); accueil(0) }, bas: () => { D.fil.scrollTop = D.fil.scrollHeight; vu(); bouton() },
    gens: () => volet(U.volet === 'gens' ? '' : 'gens'), aide: () => { volet(U.volet === 'aide' ? '' : 'aide') }, sansvolet: () => volet(''), voile: () => fermeMenu(),
    reglages: b => { if (!D.reg.hidden) return fermeMenu(); fermeMenu(); D.reg.hidden = D.voile.hidden = false; U.retour = b; const i = D.reg.querySelector('[role=switch]'); i.setAttribute('aria-checked', apercus()); i.focus() },
    apercus: b => { LS.pose('arene-chat-apercus', apercus() ? '0' : '1'); b.setAttribute('aria-checked', apercus()) },
    menu: b => menu(idDe(b), '', b), reagirici: b => menu(idDe(b), 'react', b), react: b => { const id = U.menu; fermeMenu(); reagit(id, b.dataset.r) }, chip: b => reagit(idDe(b), b.dataset.r),
    repondre: b => { const l = C.l.get(U.menu || idDe(b)); U.retour = null; fermeMenu(); if (l) { repond(l); D.champ.focus() } }, sansrep: () => { repond(null); D.champ.focus() }, aller: b => aller(+b.dataset.id),
    copier: () => { const l = C.l.get(U.menu); fermeMenu(); if (l) copie(l.m) }, signaler: () => { const l = C.l.get(U.menu); U.retour = null; fermeMenu(); if (l && window.GuildeEcrans) GuildeEcrans.signaler(l.n, { source: 'message', clan: C.clan, id: l.id }, Compte.appel, l.m, null) },
    effacer: b => sur(b, 'Supprimer ?', () => agit({ action: 'effacer', id: +D.menu.dataset.id })), masquer: b => sur(b, 'Retirer ?', () => modere({ action: 'masquer', id: +D.menu.dataset.id })), silence: b => sur(b, 'Suspendre ?', () => modere({ action: 'silence', id: +D.menu.dataset.id })), retablir: b => modere({ action: 'retablir', nom: b.dataset.n }),
    relance: b => { const a = C.att.find(z => z.cle === b.parentNode.dataset.cle); if (!a) return; if (a.etat === 'refus') { C.att = C.att.filter(z => z !== a); rendTexte(a); gardeAttente(); D.champ.focus() } else a.etat = 'envoi'; dessine(); file(); pied() }, jette: b => { C.att = C.att.filter(z => z.cle !== b.parentNode.dataset.cle); gardeAttente(); dessine() },
    don: b => { U.sur = b.closest('.gc-carte').dataset.ou + idDe(b); dessine() }, nondon: () => { U.sur = 0; dessine() }, ouidon: b => { const l = C.offres.get(idDe(b)); if (l) eclats({ action: 'accepter', id: l.id }, l.pr ? `Échange fait : ${nEcl(l.q)} ${de(nomD(l.pr))} pour toi.` : `Merci ! ${nEcl(l.q)} pour ${l.n}.`) },
    retirer: b => { const l = C.offres.get(idDe(b)); if (l) eclats({ action: 'retirer', id: l.id }, `${nEcl(l.q)} ${de(nomD(l.ch))} dans ta réserve.`) }, annuler: b => { const l = C.offres.get(idDe(b)); if (l) eclats({ action: 'annuler', id: l.id }, l.pr ? 'Demande annulée, tes éclats sont revenus.' : 'Demande annulée.') },
    demande: () => { if ([...C.offres.values()].some(l => l.n === C.moi)) { if (R.classList.contains('etroit')) volet('aide'); return } Object.assign(U.aide, { vue: 'form', ch: '', pr: '', q: 3 }); if (R.classList.contains('etroit')) volet('aide'); aide() }, aideretour: () => { U.aide.ch ? U.aide.ch = '' : U.aide.vue = 'liste'; aide() },
    rar: b => { U.aide.rar = b.dataset.b; aide() }, choix: b => { Object.assign(U.aide, { ch: b.dataset.b, pr: '', q: 3 }); aide() }, autre: () => { U.aide.ch = ''; aide() }, offre: b => { U.aide.pr = b.dataset.b; aide() }, moins: () => { U.aide.q--; aide() }, plus: () => { U.aide.q++; aide() },
    deposer: async () => { const a = U.aide; if (await eclats({ action: 'demander', cherche: a.ch, propose: a.pr, n: a.q }, 'Ta demande est dans la conversation.')) { a.vue = 'liste'; a.ch = a.pr = ''; if (R.classList.contains('etroit')) volet(''); dessine(1) } },
    mot: b => { D.champ.value = b.textContent; tailleChamp(); pied(); D.champ.focus() }, citer: b => { if (ditMuet()) return; const n = b.dataset.n; if (R.classList.contains('etroit')) volet(''); const c = D.champ; c.value = (c.value && !/\s$/.test(c.value) ? c.value + ' ' : c.value) + '@' + n + ' '; tailleChamp(); pied(); c.focus() }, nomme: b => nomme(b.dataset.n),
    vignettes: () => vignettes(!U.vig), vignette: b => { vignettes(0); envoie({ vig: b.dataset.b }) },
    rejoindre: b => { U.versG = Date.now(); Groupe.x('gRejoindre', b.dataset.b) }, plustard: b => Groupe.x('gRefuser', b.dataset.b), code: b => { U.versG = Date.now(); Groupe.x('gCode', b.dataset.b) }, groupe: () => { const g = Groupe.etat().groupe; if (g) { if (U.ouvert !== 'onglet') ferme(); Guilde._ouvre(g.mode === 'raid' ? 'raid' : 'camp') } },
    appel: () => { const g = Groupe.etat().groupe; if (!g) return; let c = ''; try { c = g.mode === 'raid' ? `Raid ${Guilde.RAIDS[g.cible.raid].name}, ${Guilde.TIERS[g.cible.tier].name}` : `Campagne, étape ${g.cible.etape}` } catch (e) { c = g.mode === 'raid' ? 'Raid' : 'Campagne' } envoie({ texte: `Groupe de ${c}, ${g.joueurs.length} sur ${g.max} : code ${g.code}` }) }
  };
  const idDe = b => { const e = b.closest('[data-id]'); return e ? +e.dataset.id : 0 };
  function sur(b, t, f) { if (b.dataset.sur) { U.retour = null; const id = U.menu; if (id) f(); fermeMenu(); return } b.dataset.sur = 1; b.classList.add('sur'); b.lastChild.textContent = t }
  function copie(t) { const ok = () => avis('Message copié.'); const sec = () => { const a = h('textarea'); a.value = t; a.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.append(a); a.select(); let r = false; try { r = document.execCommand('copy') } catch (e) { } a.remove(); r ? ok() : avis('Copie impossible sur cet appareil.', 1) }; try { if (navigator.clipboard && isSecureContext) return navigator.clipboard.writeText(t).then(ok, sec) } catch (e) { } sec() }
  function son(n) { try { _('sfx')(n) } catch (e) { } }

  /* ==================== ouvrir, fermer, se placer ==================== */
  function monte() {
    if (R) return; const s = h('style'); s.id = 'gc-css'; s.textContent = CSS; document.head.append(s); document.body.append(html(SPRITE));
    R = h('section', 'gc'); R.id = 'gc'; R.hidden = true; R.setAttribute('role', 'dialog'); R.setAttribute('aria-label', 'Chat de la guilde'); R.tabIndex = -1;
    const q = (k, e) => (D[k] = e);
    const cote = (cl, titre, k, extra) => { const x = q(k + 'X', btn('gc-ic gc-fx', 'sansvolet', 'Fermer', ic('croix'))), t = q(k + 'T', h('span', '', titre)); return h('aside', 'gc-cote ' + cl, h('header', '', ...(extra || []), h('h3', '', t), q(k + 'N', h('small')), x), q(k, h('div', 'gc-liste'))) };
    const gensC = cote('gc-gens', 'En ligne', 'gens'), aideC = cote('gc-aide', 'Entraide', 'aide', [q('aideR', btn('gc-ic', 'aideretour', 'Retour', ic('retour')))]);
    const tete_ = h('header', 'gc-tete', q('fer', btn('gc-ic', 'fermer', 'Fermer le chat', ic('retour', 'ret'), ic('croix', 'cx'))), q('bl', h('span', 'gc-bl')), h('div', 'gc-titre', q('nom', h('b')), q('sous', h('small'))), q('av', btn('gc-av', 'gens', 'Voir les membres')), (() => { const b = btn('gc-pil', 'aide', 'Entraide : dons et échanges d’éclats', ic('eclat'), h('span', '', 'Entraide')); b.append(q('offN', h('em'))); return b })(), btn('gc-ic', 'reglages', 'Réglages du chat', ic('reg')));
    q('fil', h('div', 'gc-fil', q('lignes', h('div', 'gc-lignes')), q('vide', h('div', 'gc-vide')))); D.fil.tabIndex = 0; D.fil.setAttribute('role', 'log'); D.fil.setAttribute('aria-live', 'off'); D.fil.setAttribute('aria-label', 'Conversation');
    q('bas', btn('gc-bas', 'bas', '', q('basT', h('span')), ic('bas'))); q('avis', h('p', 'gc-avis')); D.avis.setAttribute('role', 'status'); q('ecr', h('div', 'gc-ecr', h('span', '', h('i'), h('i'), h('i')), q('ecrT', h('b'))));
    q('cartes', h('div', 'gc-grp')); D.cartes.hidden = true;
    q('champ', h('textarea')); Object.assign(D.champ, { rows: 1, placeholder: 'Écris à ta guilde', autocomplete: 'off', enterKeyHint: 'send' }); D.champ.setAttribute('aria-label', 'Écrire à la guilde'); D.champ.setAttribute('autocapitalize', 'sentences');
    q('bvig', btn('gc-ic', 'vignettes', 'Vignettes de dragons', ic('vig'))); q('env', h('button', 'gc-env', ic('envoi'))); D.env.type = 'submit'; D.env.setAttribute('aria-label', 'Envoyer'); D.env.disabled = true;
    q('form', h('form', 'gc-form', D.bvig, h('div', 'gc-champ', D.champ, q('cpt', h('small'))), D.env)); q('muet', h('div', 'gc-muet', ic('muet'), q('muetT', h('p')))); D.muet.hidden = true;
    q('men', h('div', 'gc-men')); D.men.hidden = true; D.men.setAttribute('role', 'listbox'); D.men.setAttribute('aria-label', 'Membres'); q('cite', h('div', 'gc-rep')); D.cite.hidden = true;
    q('vig', h('div', 'gc-vig', q('vigL', h('div')))); D.vig.hidden = true;
    const pied_ = h('footer', 'gc-pied', D.men, D.cite, D.form, D.muet, D.vig);
    q('menu', h('div', 'gc-menu')); D.menu.hidden = true; D.menu.setAttribute('role', 'group'); D.menu.setAttribute('aria-label', 'Actions sur le message'); q('voile', btn('gc-voile', 'voile', '')); D.voile.hidden = true; D.voile.tabIndex = -1; D.voile.setAttribute('aria-hidden', 'true'); q('voile2', btn('gc-voile v2', 'sansvolet', '')); D.voile2.hidden = true; D.voile2.tabIndex = -1; D.voile2.setAttribute('aria-hidden', 'true');
    q('reg', h('div', 'gc-menu gc-reg', (() => { const b = btn('', 'apercus', '', h('span', '', h('b', '', 'Aperçus des messages'), h('small', '', 'Un nouveau message s’affiche 4 secondes, sauf en combat.')), h('i')); b.setAttribute('role', 'switch'); return b })(), h('p', '', 'La conversation est visible par toute la guilde. N’y donne jamais ton vrai nom, ton adresse ni un mot de passe.'))); D.reg.hidden = true;
    q('sr', h('p', 'gc-sr')); D.sr.setAttribute('aria-live', 'polite');
    R.append(gensC, h('div', 'gc-centre', tete_, h('div', 'gc-corps', D.fil, D.ecr, D.avis, D.bas), D.cartes, pied_), aideC, D.voile2, D.voile, D.menu, D.reg, D.sr); document.body.append(R);
    try { sessionStorage.removeItem('arene-chat-brouillon') } catch (e) { }

    /* rien ne remonte jusqu'au jeu : ni clic, ni touche, ni glissé sur la 3D */
    ['click', 'pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'wheel', 'keyup', 'keypress', 'dblclick'].forEach(t => R.addEventListener(t, e => e.stopPropagation(), { passive: true }));
    R.addEventListener('click', e => {
      if (U.appui) return; const b = e.target.closest('[data-a]'); if (b && R.contains(b)) { const f = A[b.dataset.a]; if (f && !b.disabled) f(b); return }
      if (DE.classList.contains('touch') || matchMedia('(hover:none)').matches) { const m = e.target.closest('.gc-b,.gc-chip'); if (m && !e.target.closest('a,button')) menu(idDe(m)) }
    });
    R.addEventListener('contextmenu', e => { if (U.appui) return e.preventDefault(); const m = e.target.closest('.gc-b'); if (m && !String(getSelection())) { e.preventDefault(); menu(idDe(m)) } });
    R.addEventListener('keydown', e => {
      e.stopPropagation(); if (e.isComposing) return;
      if (e.key === 'Escape') { e.preventDefault(); if (fermeMenu()) return; if (U.men) { U.men = null; D.men.hidden = true; return } if (U.vig) { vignettes(0); D.champ.focus(); return } if (U.volet) return volet(''); if (U.rep) return repond(null); ferme(); return }
      if (!D.menu.hidden && /^Arrow/.test(e.key)) { const L = [...D.menu.querySelectorAll('button')], i = L.indexOf(document.activeElement); e.preventDefault(); L[(i + (/Right|Down/.test(e.key) ? 1 : L.length - 1)) % L.length].focus(); return }
      if (!D.menu.hidden && e.key === 'Tab') { fermeMenu(); return }
      if (e.target !== D.champ) return; const m = U.men;
      if (m && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); m.i = (m.i + (e.key === 'ArrowDown' ? 1 : m.l.length - 1)) % m.l.length; [...D.men.children].forEach((b, i) => b.classList.toggle('on', i === m.i)); return }
      if (m && (e.key === 'Tab' || e.key === 'Enter') && !e.shiftKey) { e.preventDefault(); nomme(m.l[m.i]); return }
      if (e.key === 'Enter' && (!e.shiftKey || C.max.lignes < 2)) { e.preventDefault(); dis() }
    });
    R.addEventListener('pointerdown', () => { U.appui = 0; clearTimeout(T.appui) }, { capture: true, passive: true }); doigts(); D.form.addEventListener('submit', e => { e.preventDefault(); dis(); if (U.ouvert !== 'plein' || document.activeElement === D.env) D.champ.focus() });
    D.env.addEventListener('pointerdown', e => { if (document.activeElement === D.champ) e.preventDefault() });      // au téléphone, le clavier reste ouvert
    D.champ.addEventListener('input', () => { tailleChamp(); pied(); mentions(); garde(); jecris(D.champ.value.trim() ? 1 : 0) });
    D.champ.addEventListener('focus', () => { if (U.vig) vignettes(0); setTimeout(placer, 60) }); D.champ.addEventListener('blur', () => { jecris(0); setTimeout(placer, 60) });
    D.fil.addEventListener('scroll', () => { if (D.fil.scrollTop < 160 && C.plus && Date.now() - (C.pageT || 0) > 3000) remonte(); if (U.taille === taille()) U.bas = auBas(); vu(); bouton() }, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(() => { U.taille = taille(); if (U.ouvert && U.bas) D.fil.scrollTop = D.fil.scrollHeight }).observe(D.fil);      // le pied grandit (réponse, vignettes, clavier) : on reste en bas
  }
  /* au doigt : glisser un message vers la droite pour y répondre, appui long pour son menu. Le défilement reste au navigateur (touch-action). */
  function doigts() {
    let g = null; const ou = t => rot() ? [t.clientY, -t.clientX] : [t.clientX, t.clientY], opt = { passive: true };
    const fin = () => { if (!g) return; clearTimeout(g.t); g.lig.style.transform = ''; g.m.classList.remove('glisse', 'pret'); g = null }, retient = () => { U.appui = 1; clearTimeout(T.appui) };
    D.fil.addEventListener('touchstart', e => {
      fin(); U.appui = 0; const m = e.touches.length === 1 && e.target.closest('.gc-m'), l = m && C.l.get(+m.dataset.id), lig = m && m.querySelector('.gc-lig'); if (!l || l.g !== 'msg' || !lig) return;
      const [x, y] = ou(e.touches[0]); g = { m, l, lig, x, y, dx: 0, on: 0 }; const long = () => { const id = g && !g.on && g.l.id; fin(); if (!id) return; retient(); menu(id) }; g.t = setTimeout(() => { if (g) g.t = setTimeout(long, 40) }, 440);      // téléphone lent : laisse d'abord passer un glissé en retard
    }, opt);
    D.fil.addEventListener('touchmove', e => {
      if (!g) return; const [x, y] = ou(e.touches[0]), dx = x - g.x, dy = Math.abs(y - g.y);
      if (!g.on) { if (dy > 9 && dy >= Math.abs(dx) || dx < -9) return fin(); if (dx > 6 || dy > 6) clearTimeout(g.t); if (dx < 12) return; if (!neuf() || muet()) return fin(); g.on = 1; clearTimeout(g.t); g.m.classList.add('glisse') }
      g.dx = Math.max(0, Math.min(72, dx - 12)); g.lig.style.transform = `translateX(${g.dx}px)`; g.m.classList.toggle('pret', g.dx >= 44);
    }, opt);
    D.fil.addEventListener('touchend', () => { if (U.appui) T.appui = setTimeout(() => { U.appui = 0 }, 350); if (!g) return; const l = g.on && g.dx >= 44 && g.l, on = g.on; fin(); if (on) { retient(); T.appui = setTimeout(() => { U.appui = 0 }, 350) } if (l) { repond(l); D.champ.focus() } }, opt);
    D.fil.addEventListener('touchcancel', () => { fin(); U.appui = 0 }, opt);
  }
  const taille = () => D.fil.clientWidth + 'x' + D.fil.clientHeight;
  /* la fenêtre reste dans la partie visible de l'écran : le clavier du téléphone ne cache jamais le champ */
  function placer() {
    if (!R || !U.ouvert) return; const vv = window.visualViewport, H = DE.clientHeight || innerHeight, r = rot(); let a = 0, b = 0; const bas = auBas();
    if (vv && Math.abs((vv.scale || 1) - 1) < .01) { a = Math.max(0, vv.offsetTop); b = Math.max(0, H - vv.offsetTop - vv.height) } if (a + b < 60) a = b = 0; const s = R.style, px = n => Math.round(n) + 'px';
    s.setProperty('--gh', r ? '0px' : px(a)); s.setProperty('--gb', r ? '0px' : px(b)); s.setProperty('--gg', r ? px(a) : '0px'); s.setProperty('--gd', r ? px(b) : '0px');
    if (U.ouvert === 'onglet') { const t = document.querySelector('.gld-top'); s.setProperty('--gt', px(t ? t.offsetHeight : 65)) } else if (U.ouvert === 'fenetre') { const t = document.querySelector('#app header.top'); s.setProperty('--gt', px(t ? t.offsetHeight : 0)) }
    const w = R.clientWidth, hh = R.clientHeight; R.classList.toggle('etroit', w < 1000); R.classList.toggle('serre', w < 560); R.classList.toggle('bas', hh < 270); R.classList.toggle('clavier', a + b > 0); tailleChamp(); if (bas) D.fil.scrollTop = D.fil.scrollHeight; bouton();
  }
  const vueLibre = () => { const p = DE.classList.contains('short') || rot() || parseFloat(getComputedStyle(DE).getPropertyValue('--zw')) < 700; return p ? 'plein' : 'fenetre' };
  function ouvre(vue) {
    if (!connecte()) return; monte(); const deja = U.ouvert; vue = vue === 'onglet' ? (vueLibre() === 'plein' ? 'plein' : 'onglet') : vueLibre(); U.enOnglet = arguments[0] === 'onglet' ? 1 : 0; cacheApercu(); U.apAtt = null;
    if (deja === vue) { placer(); return } U.ouvert = vue; R.dataset.vue = vue; R.hidden = false; document.body.classList.add('gc-ouvert'); document.body.dataset.gcvue = vue; volet(''); vignettes(0);
    if (!deja) { const vv = window.visualViewport; U.vv = vv; if (vv) { vv.addEventListener('resize', placer); vv.addEventListener('scroll', placer) } addEventListener('resize', placer) }
    placer(); try { if (!Guilde._etat().srv.v) Guilde.redessine && 0 } catch (e) { }
    if (deja) { dessine(); return } U.sep = 0; U.attend = 1; repriseBrouillon();
    if (C.mode === 'rien') C.mode = ''; if (C.charge) { premier(); if (!direct()) relit() } else { dessine(); relit() } prochain();
    if (vue === 'fenetre') D.champ.focus({ preventScroll: true }); else if (vue === 'plein') R.focus({ preventScroll: true });
  }
  async function premier(pret) {   // première image du fil : au premier message non lu, sinon en bas
    if (!pret && neuf() && C.plus && C.nl && C.ids[0] > C.lu) {      // le premier non lu est plus haut que la page reçue (200 messages gardés : 3 pages de plus au pire)
      const c = C; for (let i = 0; i < 4 && c === C && U.ouvert && U.attend && C.plus && C.ids[0] > C.lu; i++) { const n = C.ids.length; await remonte(); if (C.ids.length === n) break }
      if (c !== C || !U.ouvert || !U.attend) return;
    }
    U.attend = 0; U.luOuv = U.vus = C.lu; const id = C.nl ? nonLu() : 0; U.sep = id; U.attend = 1; dessine(1); U.attend = 0;
    if (id) { const n = N.get('sep'); if (n) { const p = place(n.e, D.fil); if (p.y < 8) D.fil.scrollTop += p.y - 24 } } U.bas = auBas(); bouton(); vu();
  }
  function ferme(muet) {
    if (!R || !U.ouvert) return; const onglet = U.enOnglet; if (!muet) { vu(); envoieLu(); jecris(0) } fermeMenu(); volet(''); vignettes(0); U.ouvert = ''; U.enOnglet = 0; R.hidden = true; document.body.classList.remove('gc-ouvert'); delete document.body.dataset.gcvue; clearTimeout(T.inv);
    const vv = U.vv; if (vv) { vv.removeEventListener('resize', placer); vv.removeEventListener('scroll', placer) } removeEventListener('resize', placer); U.sep = 0; prochain(); majBoutons();
    if (!muet && onglet && st && st.tab === 'chat') { try { Guilde.x('tab', st.avantChat && st.avantChat !== 'chat' ? st.avantChat : 'hub') } catch (e) { } } else if (!muet) { const b = document.querySelector('#gc-bulle:not([hidden]),.gc-puce'); b && b.offsetParent !== null && b.focus({ preventScroll: true }) }
  }
  /* après chaque render() du jeu : l'onglet Chat est-il là, l'écran permet-il la fenêtre ? */
  function apres() {
    if (!EV) return; const hote = document.querySelector('.gc-hote'), sc = _('S').screen;
    if (hote) { if (!U.enOnglet || !U.ouvert) { if (U.ouvert) ferme(1); ouvre('onglet') } else if (U.ouvert === 'onglet') placer(); else if (vueLibre() !== U.ouvert) ouvre('onglet') }
    else if (U.ouvert && (U.enOnglet || sc === 'battle' || sc === 'open' || (U.versG && Date.now() - U.versG < 12000 && window.Groupe && Groupe.etat().groupe))) { U.versG = 0; ferme(1) }      // « Rejoindre » mène à l'écran du groupe : le chat s'efface
    else if (U.ouvert) placer();
    if (U.ap) { if (ap.classList.contains('gauche') !== (sc === 'home')) cacheApercu(); else surveille() } majBoutons();
  }

  /* ==================== bulle, pastille, aperçu ==================== */
  const pastille = () => actif() ? C.nl : 0;
  const nbT = n => n > 99 ? '99+' : String(n);
  const puceHTML = () => `<button class="gc-puce${C.nm ? ' pourmoi' : ''}" type="button" data-gc="1" aria-label="Chat de guilde${C.nl ? ', ' + C.nl + ' non lus' : ''}" title="Chat de guilde">${S(IC.bulle, 'plein')}<em${C.nl ? '' : ' hidden'}>${nbT(C.nl)}</em></button>`;
  let bulle = null;
  function majBoutons() {
    if (!EV) return; const on = actif(), sc = _('S') && _('S').screen, c = document.querySelector('#app header.top .cpuce'); let p = document.querySelector('#app .gc-puce');
    if (on && c && !p) { c.insertAdjacentHTML('beforebegin', puceHTML()); p = c.previousElementSibling } else if (p && !on) p.remove();
    if (!bulle && on) { bulle = html(puceHTML()); bulle.id = 'gc-bulle'; bulle.className = 'gc-puce'; styleBulle(); document.body.append(bulle) }
    [p, bulle].forEach(b => { if (!b) return; const e = b.querySelector('em'); e.hidden = !C.nl; e.textContent = nbT(C.nl); b.classList.toggle('pourmoi', C.nm > 0); b.setAttribute('aria-label', 'Chat de guilde' + (C.nl ? ', ' + C.nl + ' non lus' : '')) });
    if (bulle) bulle.hidden = !(on && sc === 'home');
  }
  function styleBulle() { if (document.getElementById('gc-css0')) return; const s = h('style'); s.id = 'gc-css0'; s.textContent = CSS0; document.head.append(s) }
  /* moments où rien ne doit s'afficher : combat, film, coffre, fenêtre ouverte (même règle que les invitations, plus stricte) */
  const VOILES = '.qg-modal-bg,#archipel.flying,#etc,#fmo,.niv-ov,.cniv,.dbov,.cpov,.chap,.caaa-ov,.mbov,.rg-ov,.mai-ov,#onb-tut,#onb-daily-modal,#onb-hist-modal,.nini-gift-bg,#veille';      // vol libre, cérémonies, annonces, panneaux de l'accueil
  function calme() { try { if (document.querySelector(VOILES)) return false; const s = _('S').screen; if (s === 'battle' || s === 'open' || s === 'h2') return false; if (window.Guilde && Guilde._phase && Guilde._phase()) return false; const g = G_(); return g && g.calme ? g.calme() : true } catch (e) { return false } }
  let ap = null;
  /* le dernier message reçu (une mention passe devant) ; si ce n'est pas le moment, il attend une minute au plus que l'écran se libère */
  function apercu(L) {
    if (!apercus()) return; const moi = l => (l.men || []).includes(C.moi), pour = L.filter(moi), l = pour.length ? pour[pour.length - 1] : L[L.length - 1], o = { id: l.id, l, pm: pour.length > 0, t: Date.now() };
    if (calme()) { U.apAtt = null; montreApercu(o) } else if (o.pm || !(U.apAtt && U.apAtt.pm)) patiente(o);
  }
  function patiente(o) {
    U.apAtt = o; clearTimeout(T.apA); T.apA = setTimeout(function voit() {
      const o = U.apAtt; if (!o) return; if (U.ouvert || !apercus() || !C.nl || Date.now() - o.t > 60000) { U.apAtt = null; return }
      if (calme()) { U.apAtt = null; montreApercu(o) } else T.apA = setTimeout(voit, 700);
    }, 700);
  }
  function montreApercu(o) {
    const l = o.l, pm = o.pm; cacheApercu(); styleBulle(); U.ap = o; U.apT = Date.now();
    if (!ap) { ap = h('button', 'gc-apercu'); ap.type = 'button'; ap.id = 'gc-apercu'; ap.dataset.gc = '1'; document.body.append(ap) }
    ap.textContent = ''; ap.append(tete(l.n), h('span', '', h('b', '', l.n), h('span', '', resume(l)))); if (C.nl > 1 && _('S').screen !== 'home') ap.append(h('em', '', nbT(C.nl))); ap.classList.toggle('pourmoi', pm); ap.classList.toggle('gauche', _('S').screen === 'home');
    ap.classList.add('la'); T.ap = setTimeout(cacheApercu, DELAI.apercu); if (pm || Date.now() - (U.sonT || 0) > DELAI.apercu) { U.sonT = Date.now(); son(pm ? 'lvl' : 'ui') }      // plusieurs messages de suite : un seul son
    T.apV = setInterval(surveille, 200);
  }
  /* un film, un vol, un panneau commence : l'aperçu s'efface, et reviendra s'il venait d'apparaître */
  function surveille() { const o = U.ap; if (!o || calme()) return; const bref = Date.now() - U.apT < 1500; cacheApercu(); if (bref) patiente(o) }
  function cacheApercu() { clearTimeout(T.ap); clearInterval(T.apV); U.ap = null; if (ap) ap.classList.remove('la') }

  function init(e) {
    if (EV) return; EV = e._; st = e.st; styleBulle(); Object.assign(DELAI, window.__chat || {});
    if (window.Compte && Compte.puce) { const p0 = Compte.puce; Compte.puce = () => (actif() && _('S').screen !== 'home' && _('S').screen !== 'battle' ? puceHTML() : '') + p0() }
    document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-gc]'); if (!b) return; ev.stopPropagation(); ev.preventDefault(); son('ui'); if (U.ouvert && !U.enOnglet) ferme(); else ouvre() }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(T.lire); jecris(0); return } if (U.ouvert) { bouton(); vu() } if (delai() && connecte() && (C.mode || U.ouvert)) relit(); else prochain() });
    addEventListener('online', () => { C.recul = 0; if (C.att.length) reprendAttente(); prochain() }); addEventListener('pagehide', () => { if (U.ouvert) envoieLu() });
    if (lienOk()) lien('ok');
  }

  /* ==================== allure ==================== */
  const SPRITE = `<svg id="gc-sprite" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="gca" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb52e"/><stop offset="1" stop-color="#e2341d"/></linearGradient><linearGradient id="gcb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7d9c"/><stop offset="1" stop-color="#c81e4a"/></linearGradient>
<linearGradient id="gcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe680"/><stop offset="1" stop-color="#f79a1c"/></linearGradient><linearGradient id="gcd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9e2ff"/><stop offset="1" stop-color="#4a78cf"/></linearGradient>
<linearGradient id="gce" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".55" stop-color="#ffc53d"/><stop offset="1" stop-color="#c47a12"/></linearGradient><linearGradient id="gcf" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f7fbff"/><stop offset=".5" stop-color="#c3cfe2"/><stop offset=".51" stop-color="#8f9fbb"/><stop offset="1" stop-color="#b8c5da"/></linearGradient></defs>
<symbol id="gcr-flamme" viewBox="0 0 32 32"><path fill="url(#gca)" stroke="#7a1608" stroke-width="1.200" d="M17.500 1.800c.6 5.600 8.500 9 8.500 17.700a10 10 0 0 1-20 0c0-4.300 2-6.800 3.800-9 .4 2.200 1.400 3.500 2.700 4 -.4-5 1.400-10 5-12.700z"/><path fill="#ffe86b" d="M16.700 15.500c.5 3 4.300 4.700 4.300 8.500a4.900 4.900 0 0 1-9.800 0c0-2.500 1.500-3.700 2.300-5.300.6 1.100 1.200 1.500 1.800 1.600-.2-1.800.3-3.400 1.400-4.800z"/></symbol>
<symbol id="gcr-coeur" viewBox="0 0 32 32"><path fill="url(#gcb)" stroke="#6d0c26" stroke-width="1.200" d="M16 28.500C6.500 21.800 2.500 16.700 2.500 11.300a7 7 0 0 1 13.500-2.500 7 7 0 0 1 13.500 2.500c0 5.400-4 10.500-13.500 17.200z"/><path fill="none" stroke="#ffd7e0" stroke-width="2.200" stroke-linecap="round" d="M6.500 11.500c0-2 1.200-3.400 3-3.700"/></symbol>
<symbol id="gcr-rire" viewBox="0 0 32 32"><path fill="#fff3d6" stroke="#5b3a86" stroke-width="1.100" d="M9.500 8.500C6 7.200 4 4.200 4 .8c4 .7 7.300 2.900 8.800 6.200zM22.500 8.500C26 7.200 28 4.200 28 .8c-4 .7-7.300 2.900-8.800 6.200z"/><path fill="#a566e8" stroke="#4b2577" stroke-width="1.100" d="M5.500 13.500L.8 14.500l3.700 4zM26.500 13.500l4.700 1-3.700 4z"/><path fill="url(#gcg)" stroke="#8a4b05" stroke-width="1.200" d="M16 5c7.200 0 12 4.700 12 11.700C28 24.500 22.700 30 16 30S4 24.500 4 16.700C4 9.700 8.800 5 16 5z"/><path fill="none" stroke="#5a2c02" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round" d="M8.300 12.200l4.700 2.300-4.700 2.300M23.700 12.200L19 14.500l4.700 2.300"/><path fill="#7a1631" stroke="#4d0a1c" stroke-width="1" d="M8.500 19h15c0 5.300-3.300 8.500-7.500 8.500S8.500 24.300 8.500 19z"/><path fill="#fff" d="M10 19.500h3.200l-1.600 3zM18.800 19.500H22l-1.600 3z"/><path fill="#ff7d9c" d="M11.700 25.500c2-2.500 6.600-2.500 8.600 0-2.300 2.300-6.300 2.300-8.600 0z"/></symbol>
<symbol id="gcr-larme" viewBox="0 0 32 32"><path fill="#fff3d6" stroke="#5b3a86" stroke-width="1.100" d="M9.500 9C5.500 9.300 2.500 7.700.8 4.600c4-.7 8.200 0 11 2.700zM22.500 9c4 .3 7-1.300 8.700-4.400-4-.7-8.200 0-11 2.700z"/><path fill="url(#gcd)" stroke="#1f3f86" stroke-width="1.200" d="M16 5c7.200 0 12 4.700 12 11.700C28 24.500 22.700 30 16 30S4 24.500 4 16.700C4 9.700 8.800 5 16 5z"/><path fill="none" stroke="#14265e" stroke-width="2.100" stroke-linecap="round" d="M7.700 13.300l4.600-2M24.300 13.300l-4.600-2M11.500 25.200c1.800-3 7.200-3 9 0"/><ellipse cx="10.800" cy="16.800" rx="2" ry="2.500" fill="#14265e"/><ellipse cx="21.200" cy="16.800" rx="2" ry="2.500" fill="#14265e"/><path fill="#fff" stroke="#3c73c4" stroke-width="1" d="M24 18.500c2.100 3 3 4.500 3 6.200a3 3 0 0 1-6 0c0-1.700.9-3.200 3-6.200z"/></symbol>
<symbol id="gcr-epees" viewBox="0 0 32 32"><g id="gcs" transform="rotate(45 16 16)"><path fill="url(#gcf)" stroke="#33405c" stroke-width="1" d="M16-1.500l2.500 3.500v18h-5V2z"/><path fill="url(#gce)" stroke="#6b430a" stroke-width="1" d="M9.800 20h12.400v2.900H9.800zM14.400 22.900h3.200v6h-3.200z"/><circle cx="16" cy="30.700" r="2.200" fill="url(#gce)" stroke="#6b430a"/></g><g transform="rotate(-45 16 16)"><path fill="url(#gcf)" stroke="#33405c" stroke-width="1" d="M16-1.500l2.500 3.500v18h-5V2z"/><path fill="url(#gce)" stroke="#6b430a" stroke-width="1" d="M9.800 20h12.400v2.900H9.800zM14.400 22.900h3.200v6h-3.200z"/><circle cx="16" cy="30.700" r="2.200" fill="url(#gce)" stroke="#6b430a"/></g></symbol>
<symbol id="gcr-couronne" viewBox="0 0 32 32"><path fill="url(#gce)" stroke="#6b430a" stroke-width="1.200" stroke-linejoin="round" d="M2.500 9l7 5.500L16 4l6.500 10.500L29.500 9l-3 15h-21z"/><path fill="url(#gce)" stroke="#6b430a" stroke-width="1.200" d="M5.500 24.500h21v4h-21z"/><circle cx="16" cy="4" r="2" fill="#ff5a6e" stroke="#6b430a"/><circle cx="2.900" cy="8.800" r="1.700" fill="#6ec8ff" stroke="#6b430a"/><circle cx="29.100" cy="8.800" r="1.700" fill="#6ec8ff" stroke="#6b430a"/><path fill="#c12c4c" d="M16 16l2.600 3.300L16 22.600l-2.600-3.300z"/></symbol></svg>`;

  /* boutons et aperçu : posés dès le départ, sur tous les écrans */
  const CSS0 = `
.gc-puce{position:relative;flex:none;display:grid;place-items:center;width:44px;height:44px;padding:0;border-radius:50%;border:1px solid rgba(255,209,102,.6);background:linear-gradient(180deg,#372760,#170f30);color:#ffd98a;cursor:pointer;pointer-events:auto;box-shadow:0 3px 10px rgba(0,0,0,.4)}
.gc-puce .gc-i{width:24px;height:24px}.gc-puce:hover{border-color:#ffe6b0;background:linear-gradient(180deg,#4a357f,#22163f)}.gc-puce:focus-visible{outline:3px solid #ffd166;outline-offset:2px}
.gc-puce em{position:absolute;top:-5px;right:-6px;min-width:20px;height:20px;padding:0 5px;box-sizing:border-box;border-radius:99px;background:#e5414e;color:#fff;font:800 12px/20px Inter,system-ui,sans-serif;text-align:center;box-shadow:0 0 0 2px #170f30}.gc-puce em[hidden]{display:none}
.gc-puce.pourmoi{border-color:#ffd166;box-shadow:0 0 0 3px rgba(255,209,102,.35),0 3px 10px rgba(0,0,0,.4)}
.top .gc-puce{margin-left:auto}.top .gc-puce+.cpuce{margin-left:0}html.short .top .gc-puce{width:50px;height:50px;margin-top:-8px;margin-bottom:-8px}html.short .top .gc-puce .gc-i{width:27px;height:27px}html.short .top .gc-puce em{top:-1px}
.gc-i{fill:none;stroke:currentColor;stroke-width:2.200;stroke-linecap:round;stroke-linejoin:round;flex:none}.gc-i .t{stroke-width:3.400}.gc-i.plein .p{fill:currentColor;stroke:none}.gc-i.plein .t{stroke:#241645;stroke-width:2.800}.gc-i.plein .l{stroke:#241645;stroke-width:1;opacity:.5}
#gc-bulle{position:fixed;z-index:7;left:calc(16px + var(--sl,0px));bottom:calc(44px + var(--sb,0px));width:58px;height:58px}#gc-bulle[hidden],body.gc-ouvert #gc-bulle,body.battle #gc-bulle,body.cine #gc-bulle{display:none}#gc-bulle .gc-i{width:31px;height:31px}#gc-bulle em{top:-3px;right:-3px;min-width:22px;height:22px;font-size:13px;line-height:22px}
html.short #gc-bulle{left:calc(10px + var(--sl,0px));bottom:calc(12px + var(--sb,0px));width:50px;height:50px}html.short #gc-bulle .gc-i{width:26px;height:26px}
body.gc-ouvert .gc-apercu,body.cine .gc-apercu,body.gc-ouvert .qg-hint{display:none}
body:has(.qg-modal-bg) :is(#gc-bulle,.gc-apercu){display:none}
body.gc-ouvert #grp-ban:has([data-g=gRejoindre]){display:none}
.gc-apercu{position:fixed;z-index:9300;top:calc(66px + var(--st,0px));right:calc(14px + var(--sr,0px));display:flex;align-items:center;gap:10px;width:min(340px,calc(var(--zw,100vw) - 28px));padding:9px 14px 9px 9px;border-radius:16px;border:1px solid rgba(255,224,170,.4);background:linear-gradient(180deg,#33255c,#171031);color:#f4eeff;font:500 14px/1.35 Inter,system-ui,sans-serif;text-align:left;cursor:pointer;box-shadow:0 12px 34px rgba(0,0,0,.5);opacity:0;visibility:hidden;transform:translateY(-10px);transition:opacity .18s,transform .22s,visibility 0s .2s}
.gc-apercu.la{opacity:1;visibility:visible;transform:none;transition:opacity .18s,transform .22s}.gc-apercu.gauche{top:auto;right:auto;left:calc(84px + var(--sl,0px));bottom:calc(44px + var(--sb,0px));transform:translateX(-10px)}.gc-apercu.gauche.la{transform:none}html.short .gc-apercu.gauche{left:calc(68px + var(--sl,0px));bottom:calc(10px + var(--sb,0px))}html.short .gc-apercu:not(.gauche){top:calc(50px + var(--st,0px))}html.short .gc-apercu{width:min(300px,calc(var(--zw,100vw) - 90px));padding:6px 12px 6px 7px;font-size:13px}
.gc-apercu>span:not(.gc-pp){flex:1;min-width:0}.gc-apercu>span>b{display:block;color:#ffe6b0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gc-apercu>span>span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}html.short .gc-apercu>span>span{-webkit-line-clamp:1}.gc-apercu>em{flex:none;min-width:20px;padding:0 6px;border-radius:99px;background:#e5414e;color:#fff;font:800 12px/20px Inter,sans-serif;text-align:center}.gc-apercu.pourmoi{border-color:#ffd166;box-shadow:0 0 0 3px rgba(255,209,102,.25),0 12px 34px rgba(0,0,0,.5)}
.gc-pp{position:relative;display:block;width:38px;height:38px;flex:none}.gc-pp .por{display:block;width:100%;height:100%;margin:0;border-radius:50%;box-sizing:border-box}.gc-pp .por img,.gc-pp .por svg{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover}
.gc-pp.ini{display:grid;place-items:center;border-radius:50%;background:radial-gradient(circle at 35% 25%,#4a3a7c,#241a45);box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--c,#cbb8ff) 60%,transparent);color:var(--c,#e8ddff);font:400 18px/1 Anton,Impact,sans-serif}
@media(prefers-reduced-motion:reduce){.gc-apercu{transition:none}}
html.rot #ge-signalement{position:fixed;left:50%;top:50%;right:auto;bottom:auto;margin:0;max-width:none;width:min(490px,calc(var(--vw)*92));max-height:calc(var(--vh)*92);transform:translate(-50%,-50%) rotate(90deg)}
html.short #ge-signalement{padding:10px 18px 0;overflow:auto}html.short #ge-signalement h2{min-height:0;margin:9px 0 6px}html.short #ge-signalement :is(blockquote,p){margin:7px 0;font-size:13px;line-height:1.35}html.short #ge-signalement blockquote{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;max-height:none;overflow:hidden}html.short #ge-signalement form>.btn{position:sticky;bottom:10px;width:100%;margin:2px 0 12px;box-shadow:0 0 0 10px #18132c}
@media print{#gc-bulle{display:none}}`;

  const ECAILLES = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='38' viewBox='0 0 44 38'%3E%3Cg fill='none' stroke='%23cdb9ff' stroke-opacity='.055' stroke-width='1.500'%3E%3Cpath d='M0 0c0 12 10 19 22 19S44 12 44 0M-22 19c0 12 10 19 22 19s22-7 22-19M22 19c0 12 10 19 22 19s22-7 22-19'/%3E%3C/g%3E%3C/svg%3E\")";
  const CSS = `
.gc{--or:#ffd166;--dim:#b9aed6;position:fixed;z-index:1400;display:grid;grid-template-columns:236px minmax(0,1fr) 326px;box-sizing:border-box;overflow:hidden;color:#f4eeff;font:400 15px/1.42 Inter,system-ui,sans-serif;background:linear-gradient(180deg,#21183f,#120c26);border:1px solid rgba(255,224,170,.28);border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.6);contain:layout paint;outline:0;pointer-events:auto;-webkit-tap-highlight-color:transparent;text-align:left}
.gc[hidden],.gc [hidden]{display:none!important}.gc *{box-sizing:border-box}.gc p,.gc h3,.gc h4,.gc figure{margin:0}.gc button{font:inherit;color:inherit;cursor:pointer}.gc button:disabled{cursor:default}
.gc :focus-visible{outline:2px solid var(--or);outline-offset:1px}.gc .gc-fil:focus-visible{outline-offset:-3px}
.gc[data-vue=onglet]{z-index:45;top:max(calc(var(--gt,65px) + 12px),calc(var(--gh,0px) + 8px));bottom:calc(14px + var(--sb,0px) + var(--gb,0px));left:max(16px,calc((var(--zw,100vw) - 1480px)/2));right:max(16px,calc((var(--zw,100vw) - 1480px)/2))}
.gc[data-vue=fenetre]{top:max(calc(var(--gt,0px) + 10px),calc(var(--gh,0px) + 8px),calc(var(--zh,100vh) - 700px - var(--gb,0px)));bottom:calc(16px + var(--gb,0px));right:16px;width:420px}
body[data-sc=home] .gc[data-vue=fenetre]{right:auto;left:16px;top:max(16px,calc(var(--gh,0px) + 8px),calc(var(--zh,100vh) - 610px - var(--gb,0px)))}
.gc[data-vue=plein]{top:var(--gh,0px);bottom:var(--gb,0px);left:var(--gg,0px);right:var(--gd,0px);border:0;border-radius:0}
.gc.etroit{grid-template-columns:minmax(0,1fr)}
/* colonnes de côté : volets quand la place manque */
.gc-cote{display:flex;flex-direction:column;min-height:0;min-width:0;background:rgba(9,6,22,.42)}.gc-gens{border-right:1px solid rgba(255,224,170,.14)}.gc-aide{border-left:1px solid rgba(255,224,170,.14)}
.gc-cote>header{flex:none;display:flex;align-items:center;gap:8px;min-height:60px;padding:0 14px}.gc-cote h3{font:400 20px/1.2 Anton,Impact,sans-serif;letter-spacing:.02em;color:#ffe6b0}.gc-cote>header small{margin-left:auto;color:var(--dim);font-size:13px;font-weight:600;font-variant-numeric:tabular-nums}.gc-cote>header .gc-ic:first-child{margin-left:-8px}
.gc-liste{flex:1;min-height:0;overflow:hidden auto;padding:0 12px 14px;scrollbar-width:thin;scrollbar-color:rgba(255,224,170,.35) transparent;overscroll-behavior:contain}.gc-gens .gc-liste{padding:0 8px 12px}
.gc .gc-fx{display:none;margin-left:auto}.gc.etroit .gc-fx{display:grid;margin-left:4px}.gc.etroit .gc-aide .gc-fx{margin-left:auto}
.gc.etroit .gc-cote{display:none;position:absolute;z-index:6;top:0;bottom:0;width:min(360px,88%);background:linear-gradient(180deg,#2a1f50,#150e2c);box-shadow:0 0 50px rgba(0,0,0,.7)}.gc.etroit .gc-gens{left:0}.gc.etroit .gc-aide{right:0}.gc.etroit.serre .gc-cote{width:100%}
.gc[data-volet=gens] .gc-gens,.gc[data-volet=aide] .gc-aide{display:flex}
.gc-voile{position:absolute;inset:0;z-index:7;border:0;background:rgba(8,5,20,.35);cursor:default}.gc-voile.v2{z-index:5;background:rgba(8,5,20,.6)}.gc:not(.etroit) .gc-voile.v2{display:none}
.gc-g{display:flex;align-items:center;gap:10px;width:100%;min-height:50px;padding:5px 8px;border:0;border-radius:12px;background:transparent;text-align:left;opacity:.62}.gc-g.la{opacity:1}.gc-g:not(:disabled):hover{background:rgba(255,255,255,.07)}.gc-g>span:last-child{min-width:0;flex:1}.gc-g b{display:block;font-weight:650;font-size:14.500px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gc-g small{display:block;color:var(--dim);font-size:12.500px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gc-g .gc-pp{width:36px;height:36px}.gc-g .gc-pp u{position:absolute;right:-2px;bottom:-1px;width:12px;height:12px;border-radius:50%;background:#6a608a;border:2px solid #1b1336}.gc-g.la .gc-pp u{background:#7cf2a3}.gc-g.la .gc-pp u.oc{background:#ffb454}
.gc .pic-cou{color:var(--or);margin-left:5px}.gc-g2{display:flex;align-items:center}.gc-g2 .gc-g{flex:1;min-width:0}.gc-st{padding:14px 8px 4px;font-size:12.500px;font-weight:700;color:#8f84ad}
.gc-lien{flex:none;min-height:40px;padding:0 8px;border:0;background:transparent;color:#ffdf9c!important;font-weight:700!important;font-size:13.500px!important;text-decoration:underline;text-underline-offset:3px}
/* en-tête */
.gc-centre{display:flex;flex-direction:column;min-width:0;min-height:0}
.gc-tete{flex:none;display:flex;align-items:center;gap:6px;min-height:60px;padding:6px 10px 6px 8px;border-bottom:1px solid rgba(255,224,170,.14);background:rgba(9,6,22,.3)}
.gc-ic{flex:none;display:grid;place-items:center;width:42px;height:42px;padding:0;border:0;border-radius:12px;background:transparent;color:#d9cff0!important}.gc-ic:hover,.gc-ic.on{background:rgba(255,255,255,.1);color:#ffe6b0!important}.gc-ic .gc-i{width:23px;height:23px}
.gc-tete .ret{display:none}.gc[data-vue=plein] .gc-tete .ret{display:block}.gc[data-vue=plein] .gc-tete .cx{display:none}.gc[data-vue=onglet] .gc-tete>.gc-ic:first-child{display:none}.gc[data-vue=onglet] .gc-tete{padding-left:18px}.gc[data-vue=fenetre] .gc-tete>.gc-ic:first-child{order:9}.gc[data-vue=fenetre] .gc-tete{padding-left:16px}
.gc-bl{flex:none;display:grid;place-items:center;width:32px;height:36px;padding-bottom:4px;margin-right:2px;background:linear-gradient(160deg,#d9a437,#8a4d12);clip-path:polygon(0 0,100% 0,100% 68%,50% 100%,0 68%);color:#fff8e4;font:400 12px/1 Anton,Impact,sans-serif;letter-spacing:.02em}.gc.serre .gc-bl{display:none}.gc-titre{flex:1;min-width:0}.gc-titre b{display:block;font:400 21px/1.2 Anton,Impact,sans-serif;letter-spacing:.02em;color:#fff3d6;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gc-titre small{display:block;color:#a9ecbf;font-size:12.500px;font-weight:600;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gc-titre small.coupe{color:#ffc27a}
.gc-av{display:none;align-items:center;min-height:42px;padding:0 6px 0 14px;border:0;border-radius:12px;background:transparent}.gc.etroit .gc-av{display:flex}.gc-av:hover{background:rgba(255,255,255,.08)}.gc-av .gc-pp{width:30px;height:30px;margin-left:-9px;border-radius:50%;box-shadow:0 0 0 2px #21183f}.gc-av .gc-pp.ini{font-size:14px;box-shadow:0 0 0 2px #21183f,inset 0 0 0 1.500px color-mix(in srgb,var(--c,#cbb8ff) 60%,transparent)}.gc-av .plus{font:700 12px Inter,sans-serif;color:#e8ddff}
.gc-pil{display:none;align-items:center;gap:7px;min-height:42px;padding:0 13px;border:1px solid rgba(255,209,102,.4);border-radius:99px;background:rgba(255,209,102,.1);color:#ffe6b0!important;font-weight:700!important;font-size:14px!important;white-space:nowrap}.gc.etroit .gc-pil{display:flex}.gc-pil:hover{background:rgba(255,209,102,.2)}.gc-pil .gc-i{width:18px;height:18px;color:var(--or)}.gc-pil em{min-width:20px;padding:0 5px;border-radius:99px;background:#e5414e;color:#fff;font:800 12px/20px Inter,sans-serif;text-align:center}.gc.serre .gc-pil>span{display:none}.gc.serre .gc-av .gc-pp:nth-child(n+4):not(.plus){display:none}
/* le fil */
.gc-corps{position:relative;flex:1;min-height:0;display:flex;background:radial-gradient(120% 70% at 50% 0,rgba(94,66,168,.28),transparent 70%),${ECAILLES}}
.gc-fil{flex:1;min-width:0;overflow:hidden auto;overflow-anchor:none;padding:10px 18px 28px;scrollbar-width:thin;scrollbar-color:rgba(255,224,170,.35) transparent;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column}.gc-fil>.gc-lignes{margin-top:auto;display:flex;flex-direction:column}.gc-fil>.gc-vide:not([hidden]){flex:none;margin:auto 0}
.gc-jour{display:flex;justify-content:center;padding:14px 0 10px}.gc-jour span{padding:3px 14px;border-radius:99px;background:rgba(9,6,22,.6);color:#d9cff0;font:400 13.500px/1.5 Anton,Impact,sans-serif;letter-spacing:.04em}
.gc-sep{display:flex;align-items:center;gap:12px;padding:12px 0 8px;color:#ffcf6b;font-size:12.500px;font-weight:700}.gc-sep:before,.gc-sep:after{content:"";flex:1;height:1px;background:linear-gradient(90deg,transparent,rgba(255,207,107,.6))}.gc-sep:after{transform:scaleX(-1)}
.gc-haut{display:flex;align-items:center;justify-content:center;gap:8px;padding:10px 0 0;color:#9d92bd;font-size:12.500px;text-align:center}
.gc-tourne{flex:none;width:18px;height:18px;border-radius:50%;border:2.500px solid rgba(255,209,102,.25);border-top-color:var(--or);animation:gcT .9s linear infinite}@keyframes gcT{to{transform:rotate(1turn)}}
.gc-vie{display:flex;justify-content:center;padding:7px 0}.gc-vie>span{display:inline-flex;align-items:center;gap:8px;max-width:100%;color:#c0b5dc;font-size:13px}.gc-vie>span>span{min-width:0;overflow-wrap:anywhere}.gc-vie .gc-i,.gc-vie .pic{width:15px;height:15px;color:#d8b567;margin:0}.gc-vie time{flex:none;color:#8a7fa9;font-size:11.500px}
.gc-m{position:relative;display:flex;align-items:flex-start;gap:9px;margin-top:12px;border-radius:14px}.gc-m.suit{margin-top:3px}.gc-m.moi{justify-content:flex-end}.gc-m>.gc-pp{margin-top:2px}.gc-m>.rien{height:1px}
.gc-col{display:flex;flex-direction:column;align-items:flex-start;min-width:0;max-width:min(600px,82%)}.moi>.gc-col{align-items:flex-end}.gc.serre .gc-col{max-width:86%}
.gc-lig{position:relative;max-width:100%}
.gc-b{min-width:0;padding:8px 12px 7px;border-radius:16px;background:linear-gradient(180deg,#372a66,#2c2154);box-shadow:inset 0 0 0 1px rgba(255,255,255,.07),0 2px 5px rgba(0,0,0,.22);overflow-wrap:anywhere}
.gc-m:not(.moi):not(.suit) .gc-b{border-top-left-radius:5px}.gc-m.suit:not(.moi) .gc-b{border-top-left-radius:7px}.gc-m:not(.moi):not(.fin) .gc-b{border-bottom-left-radius:7px}
.gc-m.moi .gc-b{background:linear-gradient(180deg,#7c5019,#603a10);box-shadow:inset 0 0 0 1px rgba(255,209,102,.32),0 2px 5px rgba(0,0,0,.22);color:#fff6e2}.gc-m.moi:not(.suit) .gc-b{border-top-right-radius:5px}.gc-m.moi.suit .gc-b{border-top-right-radius:7px}.gc-m.moi:not(.fin) .gc-b{border-bottom-right-radius:7px}
.gc-b.pourmoi{background:linear-gradient(180deg,#4d3868,#3c2a55);box-shadow:inset 0 0 0 1.500px rgba(255,209,102,.75),0 0 16px rgba(255,209,102,.14)}
.gc-n{display:block;margin-bottom:1px;color:var(--c);font-size:13.500px;font-weight:700;line-height:1.35}.gc-t{white-space:pre-wrap;user-select:text;-webkit-user-select:text}.gc-t:after{content:"";display:block;clear:both}
.gc-h{float:right;display:inline-flex;align-items:center;gap:4px;margin:6px -2px -2px 12px;color:#aa9fcb;font-size:11.500px;line-height:1.3;font-variant-numeric:tabular-nums;user-select:none;-webkit-user-select:none}.moi .gc-h{color:#e8c98f}.gc-h .gc-i{width:13px;height:13px;stroke-width:2.800}
.gc-at{padding:0 3px;border-radius:5px;background:rgba(143,211,255,.16);color:#a9dcff;font-weight:650}.gc-at.moi{background:#ffd166;color:#2a1700}.gc-m.moi .gc-at{background:rgba(255,240,200,.18);color:#ffe9b5}
.gc-cit{display:flex;align-items:center;gap:8px;width:100%;min-height:40px;margin:2px 0 5px;padding:4px 10px;border:0;border-left:3px solid var(--c);border-radius:4px 9px 9px 4px;background:rgba(9,6,22,.34);text-align:left}.gc-cit:hover{background:rgba(9,6,22,.5)}.gc-cit-t{min-width:0;flex:1}.gc-cit-t b{display:block;color:var(--c);font-size:12.500px;font-weight:700;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gc-cit-t span{display:block;color:#d6cbee;font-size:13px;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.moi .gc-cit-t span{color:#f1dfbd}.gc-cit .gc-pp{width:30px;height:30px}.gc-cit.mort{min-height:30px;color:#a99fc4!important;font-style:italic;font-size:13px!important;pointer-events:none}
/* vignette de dragon */
.gc-b.vig{width:280px;max-width:100%;padding:4px}.gc-b.vig .gc-n{padding:3px 8px 3px}.gc-b.vig .gc-cit{margin:4px 0;}.gc-v{position:relative;width:100%;aspect-ratio:64/30;border-radius:12px;overflow:hidden;background:#120c26}.gc-v img{display:block;width:100%;height:100%;object-fit:cover}.gc-v:after{content:"";position:absolute;inset:40% 0 0;background:linear-gradient(transparent,rgba(9,5,20,.85))}.gc-v figcaption{position:absolute;z-index:1;left:11px;bottom:5px;color:#fff3d6;font:400 18px/1.25 Anton,Impact,sans-serif;letter-spacing:.03em;text-shadow:0 1px 4px #000}.gc-v .gc-h{position:absolute;z-index:1;right:10px;bottom:7px;margin:0;color:#efe6ff}
/* réactions */
.gc-r{display:block;width:20px;height:20px;overflow:visible}.gc-res{display:flex;flex-wrap:wrap;gap:4px;margin:-5px 8px 0;position:relative;z-index:1}.gc-chip{position:relative;display:inline-flex;align-items:center;gap:5px;min-height:28px;padding:2px 9px 2px 6px;border:1px solid rgba(255,255,255,.14);border-radius:99px;background:#1d1539;font-size:13px!important}.gc-chip:before{content:"";position:absolute;inset:-6px -2px}.gc-chip b{font-weight:700;font-variant-numeric:tabular-nums}.gc-chip.on{border-color:var(--or);background:#4a3413}.gc-chip:hover{border-color:#ffe6b0}
.gc-out{position:absolute;z-index:2;left:calc(100% + 4px);top:50%;display:flex;transform:translateY(-50%);opacity:0;pointer-events:none;transition:opacity .12s}.moi .gc-out{left:auto;right:calc(100% + 4px)}.gc.serre .gc-out{left:auto;right:6px;top:auto;bottom:calc(100% - 13px);transform:none;border-radius:11px;background:#3d2f70;box-shadow:inset 0 0 0 1px rgba(255,224,170,.3),0 4px 12px rgba(0,0,0,.4)}.gc-out button{display:grid;place-items:center;width:34px;height:40px;padding:0;border:0;border-radius:9px;background:transparent;color:#a99fc4}.gc-out button:hover{background:rgba(255,255,255,.1);color:#ffe6b0}.gc-out .gc-i{width:19px;height:19px}.gc.serre .gc-out button{height:32px}.gc-m:hover .gc-out,.gc-m:focus-within .gc-out,.gc-m.choisi .gc-out{opacity:1;pointer-events:auto}.gc.muet .gc-out :is([data-a=reagirici],[data-a=repondre]){display:none}@media(hover:none){.gc-out{display:none}.gc-t{user-select:none;-webkit-user-select:none}}html.touch .gc-out{display:none}
.gc-m.choisi .gc-b{box-shadow:inset 0 0 0 1.500px #ffe6b0}
.gc-m.part .gc-b{opacity:.78}.gc-ko{display:flex;align-items:center;gap:2px 4px;flex-wrap:wrap;justify-content:flex-end;color:#ffb0a8;font-size:13px}.gc-m.ko .gc-b{box-shadow:inset 0 0 0 1.500px #ff7b70}.gc-m.ko .gc-h{color:#ffc3bb}
/* carte d'éclats */
.gc-carte{--r:#b8c0cc;width:min(350px,100%);padding:11px 13px 12px;border-radius:15px;background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.025)),#231a45;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--r) 45%,transparent),0 4px 14px rgba(0,0,0,.28)}.gc-carte.rR{--r:#5b95ff}.gc-carte.rE{--r:#c77dff}.gc-carte.ok{--r:#7cf2a3;background:linear-gradient(180deg,rgba(124,242,163,.16),rgba(124,242,163,.04)),#231a45}.gc-m .gc-carte{width:350px;max-width:100%}.gc-aide .gc-carte{width:100%;margin-top:10px}
.gc-carte-h{display:flex;align-items:baseline;justify-content:space-between;gap:8px;color:#d3c8ec;font-size:13px}.gc-carte-h>span{min-width:0;overflow-wrap:anywhere}.gc-carte-h b{color:#fff;font-weight:700}.gc-carte-h time{flex:none;color:#9d92bd;font-size:11.500px}
.gc-carte-c{display:flex;align-items:center;gap:12px;margin:9px 0}.gc-carte-c>div:last-child{min-width:0;flex:1}.gc-carte-i{display:flex;align-items:center;gap:5px;flex:none}.gc-carte-i .gc-pp{width:58px;height:58px}.gc-carte-i .gc-pp:nth-child(3){width:46px;height:46px}.gc-carte-i .gc-i{width:17px;height:17px;color:var(--or)}.gc-carte strong,.gc-choisi strong{display:block;font:400 18.500px/1.2 Anton,Impact,sans-serif;letter-spacing:.015em;color:#fff3d6;text-wrap:balance}.gc-carte small{color:#c0b5dc;font-size:12.500px;line-height:1.35}.gc-carte-c small{display:block;margin-top:2px}
.gc-jauge>div{height:7px;border-radius:9px;background:rgba(9,6,22,.6);overflow:hidden}.gc-jauge i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#e9a93a,#ffe08a)}.gc-jauge small{display:block;margin-top:4px;color:var(--dim);font-size:12.500px}
.gc-carte{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;column-gap:14px}.gc-carte-h,.gc-carte-c,.gc-carte-a:has(small){grid-column:1/-1}.gc-carte-a{display:flex;align-items:center;justify-content:flex-end;gap:8px}.gc-carte-a small{flex:1}.gc-carte-a:has(small){margin-top:8px}.gc-carte-a em{max-width:150px;padding:4px 0;color:#c9bee6;font-style:normal;font-weight:650;font-size:13px;text-align:right;text-wrap:balance}.gc .btn{font-weight:750;min-height:42px;margin:0;padding:6px 16px;border-radius:11px;font-size:14.500px;white-space:nowrap}.gc .btn:disabled{opacity:.6;filter:none;white-space:normal}.gc-carte-a[style]>.btn{flex:1}.gc .btn.gc-petit{display:inline-flex;align-items:center;gap:7px;margin-top:7px}.gc-petit .gc-i{width:17px;height:17px}
/* vide */
.gc-vide{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;text-align:center;color:#cfc4ea}.gc-vide h4{font:400 24px/1.2 Anton,Impact,sans-serif;letter-spacing:.02em;color:#ffe6b0;text-wrap:balance}.gc-vide p{max-width:56ch}.gc-vide-d{display:flex;align-items:center;margin-bottom:4px}.gc-vide-d .gc-pp{width:66px;height:66px;margin:0 -7px}.gc-vide-d .gc-pp:nth-child(2){width:90px;height:90px;z-index:1}.gc-vide-b{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:8px}
.gc-mot{display:inline-flex;align-items:center;gap:7px;min-height:42px;padding:0 15px;border:1px solid rgba(255,224,170,.32);border-radius:99px;background:rgba(255,255,255,.06);font-weight:600!important;font-size:14px!important}.gc-mot:hover{background:rgba(255,209,102,.16);border-color:var(--or)}.gc-mot .gc-i{width:17px;height:17px;color:var(--or)}
/* bas : nouveaux, écrit, groupe */
.gc-bas{position:absolute;right:16px;bottom:12px;z-index:2;display:flex;align-items:center;gap:7px;min-width:42px;min-height:42px;padding:0 11px;border:1px solid rgba(255,224,170,.35);border-radius:99px;background:#2c2154;box-shadow:0 5px 16px rgba(0,0,0,.45);font-weight:700!important;font-size:14px!important;opacity:0;visibility:hidden;transform:translateY(8px);transition:opacity .15s,transform .15s,visibility 0s .15s}.gc-bas.la{opacity:1;visibility:visible;transform:none;transition:opacity .15s,transform .15s}.gc-bas .gc-i{width:19px;height:19px}.gc-bas.n{background:linear-gradient(180deg,#ffd98a,#e9a93a);border-color:#fff0c4;color:#2a1700!important;padding:0 14px 0 16px}.gc-bas span:empty{display:none}
.gc-avis{position:absolute;z-index:3;top:10px;left:50%;max-width:calc(100% - 28px);width:max-content;padding:9px 16px;border-radius:12px;background:#17102f;border:1px solid rgba(255,209,102,.6);color:#fff6dc;font-size:14px;font-weight:650;box-shadow:0 8px 24px rgba(0,0,0,.5);opacity:0;visibility:hidden;transform:translate(-50%,-10px);transition:opacity .15s,transform .15s,visibility 0s .15s}.gc-avis.la{opacity:1;visibility:visible;transform:translate(-50%,0);transition:opacity .15s,transform .15s}.gc-avis.mal{border-color:#ff7b80;color:#ffdfe0}
.gc-ecr{position:absolute;z-index:1;left:12px;bottom:4px;display:flex;align-items:center;gap:7px;max-width:calc(100% - 130px);height:20px;padding:0 10px;border-radius:99px;background:#1b1336;color:#d3c8ec;font-size:12.500px;line-height:20px;opacity:0;visibility:hidden;pointer-events:none;transition:opacity .15s,visibility 0s .15s}.gc-ecr.la{opacity:1;visibility:visible;transition:opacity .15s}.gc-ecr b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gc-ecr span{display:flex;gap:4px}.gc-ecr i{width:6px;height:6px;border-radius:50%;background:var(--or)}.gc-ecr.la i{animation:gcP 1.100s infinite}.gc-ecr i:nth-child(2){animation-delay:.15s!important}.gc-ecr i:nth-child(3){animation-delay:.3s!important}@keyframes gcP{0%,60%,100%{opacity:.35;transform:none}30%{opacity:1;transform:translateY(-3px)}}
.gc-grp{flex:none;display:flex;align-items:center;gap:10px;margin:0 12px 8px;padding:9px 10px 9px 14px;border-radius:14px;background:linear-gradient(90deg,#5a3813,#2d1f4b);box-shadow:inset 0 0 0 1px rgba(255,209,102,.6)}.gc-grp>div{flex:1;min-width:0}.gc-grp b{display:block;color:#fff2cf;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gc-grp small{display:block;color:#eadfff;font-size:13px;overflow:hidden;text-overflow:ellipsis}.gc-grp>.gc-i{width:22px;height:22px;color:var(--or)}.gc-grp .btn{flex:none;padding:6px 13px}.gc.serre .gc-grp{flex-wrap:wrap}.gc.serre .gc-grp>div{flex:1 0 70%}.gc.serre .gc-grp .btn{flex:1}
/* pied */
.gc-pied{flex:none;padding:10px 12px calc(12px + var(--gp,0px));border-top:1px solid rgba(255,224,170,.14);background:rgba(9,6,22,.45)}.gc[data-vue=plein] .gc-pied{padding-left:calc(10px + var(--sl,0px));padding-right:calc(10px + var(--sr,0px));padding-bottom:calc(4px + var(--sb,0px));padding-top:4px}.gc.clavier .gc-pied{padding-bottom:6px!important}
.gc-form{display:flex;align-items:flex-end;gap:7px}.gc-champ{position:relative;flex:1;min-width:0;display:flex}.gc-champ textarea{flex:1;min-width:0;width:100%;min-height:44px;max-height:118px;padding:10px 14px;border:1px solid rgba(255,224,170,.26);border-radius:22px;background:#0f0a20;color:#fff8ea;font:400 16px/1.36 Inter,system-ui,sans-serif;resize:none;outline:0!important;overflow-y:hidden;scrollbar-width:thin;user-select:text;-webkit-user-select:text}.gc-champ textarea::placeholder{color:#9287b1}.gc-champ textarea:focus{border-color:var(--or);box-shadow:0 0 0 3px rgba(255,209,102,.16)}.gc-champ small{position:absolute;right:14px;top:-8px;padding:0 6px;border-radius:6px;background:#0f0a20;color:#cdbff0;font-size:11.500px;font-weight:700}.gc-champ small:empty{display:none}.gc-champ small.peu{color:#ff9d92}
.gc-env{flex:none;display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:linear-gradient(180deg,#ffe08a,#e9a02c);color:#2a1700!important;box-shadow:0 3px 9px rgba(0,0,0,.35);transition:transform .1s}.gc-env .gc-i{width:22px;height:22px;transform:translateX(1px)}.gc-env:active{transform:scale(.93)}.gc-env:disabled{background:#3a2f5e;color:#8c81ad!important;box-shadow:none}
.gc-muet{display:flex;align-items:center;gap:12px;min-height:44px;color:#ffd9a8;font-size:14px}.gc-muet .gc-i{width:22px;height:22px}
.gc-rep{display:flex;align-items:center;gap:8px;margin-bottom:8px}.gc-rep>.gc-i{width:20px;height:20px;color:var(--or)}.gc-rep .gc-cit{flex:1;min-width:0;margin:0}
.gc-men{display:flex;flex-direction:column;margin-bottom:8px;border-radius:13px;background:#2a1f50;box-shadow:inset 0 0 0 1px rgba(255,224,170,.26);overflow:hidden}.gc-men button{display:flex;align-items:center;gap:10px;min-height:42px;padding:3px 12px;border:0;background:transparent;text-align:left}.gc-men .gc-pp{width:30px;height:30px}.gc-men b{font-weight:650}.gc-men small{margin-left:auto;color:#a9ecbf;font-size:12.500px}.gc-men .on,.gc-men button:hover{background:rgba(255,209,102,.16)}
.gc[data-vue=plein] .gc-men{flex-direction:row;overflow:auto hidden;scrollbar-width:none}.gc[data-vue=plein] .gc-men button{flex:none}.gc[data-vue=plein] .gc-men small{display:none}
.gc-vig{margin:10px -12px -12px;border-top:1px solid rgba(255,224,170,.14);background:rgba(9,6,22,.5)}.gc-vig>div{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:8px;max-height:232px;padding:12px;overflow:hidden auto;scrollbar-width:thin;scrollbar-color:rgba(255,224,170,.35) transparent;overscroll-behavior:contain}.gc-vig button{position:relative;height:58px;padding:0;border:1px solid rgba(255,224,170,.22);border-radius:11px;background:#120c26;overflow:hidden}.gc-vig button:hover,.gc-vig button:focus-visible{border-color:var(--or)}.gc-vig img{display:block;width:100%;height:100%;object-fit:cover}.gc-vig span{position:absolute;left:0;right:0;bottom:0;padding:12px 7px 2px;background:linear-gradient(transparent,rgba(9,5,20,.92));color:#fff3d6;font-size:12px;font-weight:700;line-height:1.4;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gc[data-vue=plein] .gc-vig{margin:7px 0 0;border:0;background:none}.gc[data-vue=plein] .gc-vig>div{grid-template-columns:none;grid-auto-flow:column;grid-template-rows:repeat(2,54px);grid-auto-columns:112px;max-height:none;padding:0 0 4px;overflow:auto hidden;gap:6px}.gc[data-vue=plein] .gc-vig button{height:54px}
/* menu d'un message, réglages */
.gc-menu{position:absolute;z-index:8;max-width:calc(100% - 16px);padding:7px;border-radius:16px;background:#2f2358;box-shadow:inset 0 0 0 1px rgba(255,224,170,.34),0 14px 40px rgba(0,0,0,.6)}.gc-choix{display:flex;gap:2px}.gc-choix button{display:grid;place-items:center;width:46px;height:46px;padding:0;border:0;border-radius:12px;background:transparent;transition:transform .1s}.gc-choix .gc-r{width:30px;height:30px}.gc-choix button:hover{background:rgba(255,255,255,.1);transform:scale(1.12)}.gc-choix .on{background:rgba(255,209,102,.24);box-shadow:inset 0 0 0 1.500px var(--or)}
.gc-acts{display:grid;grid-template-columns:1fr 1fr;gap:2px}.gc-choix+.gc-acts{margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,.12)}.gc-acts button{display:flex;align-items:center;gap:9px;min-height:42px;padding:0 12px 0 10px;border:0;border-radius:10px;background:transparent;font-size:14px!important;font-weight:600!important;white-space:nowrap;text-align:left}.gc-acts button:hover{background:rgba(255,255,255,.1)}.gc-acts .gc-i{width:19px;height:19px;color:#cbbcf0}.gc-acts .non{color:#ffb9b0}.gc-acts .non .gc-i{color:#ff9d92}.gc-acts .sur{background:#a32e3a!important;color:#fff}.gc-acts .sur .gc-i{color:#fff}
.gc-reg{top:64px;right:10px;width:min(330px,calc(100% - 20px));padding:8px}.gc-reg>button{display:flex;align-items:center;gap:14px;width:100%;padding:9px;border:0;border-radius:11px;background:transparent;text-align:left}.gc-reg>button:hover{background:rgba(255,255,255,.08)}.gc-reg b{display:block;font-weight:650}.gc-reg small,.gc-reg p{color:#c9bee6;font-size:13px;line-height:1.4}.gc-reg p{padding:9px 9px 5px;margin-top:6px!important;border-top:1px solid rgba(255,255,255,.12)}.gc-reg button>i{flex:none;position:relative;width:46px;height:27px;border-radius:99px;background:#554979;transition:background .15s}.gc-reg button>i:after{content:"";position:absolute;top:3px;left:3px;width:21px;height:21px;border-radius:50%;background:#fff;transition:transform .15s}.gc-reg [aria-checked=true]>i{background:#e9a93a}.gc-reg [aria-checked=true]>i:after{transform:translateX(19px)}
/* demande d'éclats */
.gc-dem{display:flex!important;align-items:center;justify-content:center;gap:9px;width:100%;min-height:46px!important}.gc-dem .gc-i{width:18px;height:18px}.gc-note{padding:12px 3px 2px;color:#b3a8d1;font-size:13px;line-height:1.45}
.gc-ong{display:flex;gap:4px;margin-bottom:10px;padding:4px;border-radius:13px;background:rgba(9,6,22,.5)}.gc-ong button{flex:1;min-height:40px;padding:0 4px;border:0;border-radius:10px;background:transparent;color:#cdc2e8;font-weight:650;font-size:14px}.gc-ong .on{background:linear-gradient(180deg,#ffd98a,#e9a93a);color:#2a1700}
.gc-grille{display:grid;grid-template-columns:repeat(auto-fill,minmax(86px,1fr));gap:7px}.gc-case{display:flex;flex-direction:column;align-items:center;min-width:0;padding:9px 5px 7px;border:1.500px solid rgba(255,255,255,.08);border-radius:13px;background:rgba(255,255,255,.045)}.gc-case:hover{border-color:rgba(255,224,170,.5);background:rgba(255,255,255,.08)}.gc-case.on{border-color:var(--or);background:rgba(255,209,102,.15)}.gc-case .gc-pp{width:52px;height:52px;margin-bottom:6px}.gc-case b{max-width:100%;font-weight:650;font-size:13px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gc-case small{color:var(--dim);font-size:12px;font-variant-numeric:tabular-nums}.gc-mj{display:block;width:82%;height:4px;margin-top:4px;border-radius:9px;background:rgba(9,6,22,.7);overflow:hidden}.gc-mj i{display:block;height:100%;background:linear-gradient(90deg,#e9a93a,#ffe08a)}.gc-case.don .gc-pp{display:grid;place-items:center;border-radius:50%;background:rgba(255,209,102,.12);color:var(--or)}.gc-case.don .gc-i{width:24px;height:24px}
.gc-choisi{display:flex;align-items:center;gap:12px}.gc-choisi .gc-pp{width:72px;height:72px}.gc-choisi>div{flex:1;min-width:0}.gc-choisi small{color:var(--dim);font-size:12.500px}.gc-choisi .gc-jauge{margin-top:5px}.gc-lq{display:flex;align-items:center;justify-content:space-between;margin:14px 0 12px}.gc-lq>b,.gc-tt{font-weight:650;font-size:14.500px}.gc-tt{display:block;margin-bottom:8px}.gc-q{display:flex;align-items:center;gap:4px;padding:3px;border-radius:99px;background:rgba(9,6,22,.55)}.gc-q button{display:grid;place-items:center;width:42px;height:42px;padding:0;border:0;border-radius:50%;background:#4a3a7c}.gc-q button:disabled{opacity:.35}.gc-q .gc-i{width:19px;height:19px}.gc-q output{min-width:34px;font:400 23px/1 Anton,Impact,sans-serif;text-align:center;color:#ffe6b0}.gc-aide .gc-grille+.gc-dem{margin-top:14px;position:sticky;bottom:0;z-index:1;box-shadow:0 0 0 1px #1a1236,0 -8px 14px 4px #1a1236,0 16px 0 6px #1a1236!important}
.gc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
/* arrivée d'un message, message visé */
@media(prefers-reduced-motion:no-preference){.gc-m.neuf .gc-b,.gc-m.neuf .gc-carte{animation:gcN .2s ease-out}@keyframes gcN{from{opacity:0;transform:translateY(9px)}}.gc-m.vise{animation:gcV 1.600s ease-out}@keyframes gcV{0%,35%{background:rgba(255,209,102,.26)}}.gc[data-vue=fenetre]{animation:gcO .16s ease-out}@keyframes gcO{from{opacity:0;transform:translateY(12px)}}}
@media(prefers-reduced-motion:reduce){.gc *{transition:none!important;animation:none!important}.gc-m.vise .gc-b{outline:2px solid var(--or)}}
/* téléphone */
.gc[data-vue=plein] .gc-tete{min-height:40px;padding:0 calc(8px + var(--sr,0px)) 0 calc(4px + var(--sl,0px))}.gc[data-vue=plein] .gc-tete :is(.gc-ic,.gc-av,.gc-pil){height:40px;min-height:40px}.gc[data-vue=plein] .gc-pil{border:4px solid transparent;border-width:4px 0;background-clip:padding-box;box-shadow:inset 0 0 0 1px rgba(255,209,102,.45)}.gc[data-vue=plein] .gc-bl{width:26px;height:29px;padding-bottom:3px;font-size:10px}.gc[data-vue=plein] .gc-av .gc-pp{width:28px;height:28px}.gc[data-vue=plein] .gc-titre{display:flex;align-items:baseline;gap:10px}.gc[data-vue=plein] .gc-titre b{font-size:18px}.gc[data-vue=plein] .gc-fil{padding:4px calc(14px + var(--sr,0px)) 24px calc(14px + var(--sl,0px))}.gc[data-vue=plein] .gc-m>.gc-pp{width:34px;height:34px}.gc[data-vue=plein] .gc-cote>header{min-height:48px}.gc[data-vue=plein] .gc-reg{top:44px}.gc[data-vue=plein] .gc-jour{padding:8px 0 5px}.gc[data-vue=plein] .gc-m:not(.suit){margin-top:9px}
.gc[data-vue=plein] .gc-vide{gap:6px;padding:4px}.gc[data-vue=plein] .gc-vide h4{font-size:20px}.gc[data-vue=plein] .gc-vide-d .gc-pp{width:44px;height:44px}.gc[data-vue=plein] .gc-vide-d .gc-pp:nth-child(2){width:60px;height:60px}.gc[data-vue=plein] .gc-vide-b{margin-top:4px}
.gc[data-vue=plein] .gc-cote{padding-left:var(--sl,0px);padding-right:var(--sr,0px)}.gc[data-vue=plein] .gc-aide{width:min(400px,88%)}
/* clavier ouvert, il reste peu de hauteur : l'en-tête s'efface, le champ et les derniers messages restent */
.gc.bas .gc-tete,.gc.bas .gc-grp,.gc.bas .gc-vide-d,.gc.bas .gc-vide p,.gc.bas .gc-vide-b{display:none}.gc.bas .gc-pied{padding-top:5px}.gc.bas .gc-form{align-items:center}.gc.bas .gc-champ textarea{min-height:42px;padding:8px 14px}.gc.bas .gc-env{width:42px;height:42px}.gc.bas .gc-rep{margin-bottom:4px}.gc.bas .gc-fil{padding-top:0;padding-bottom:20px}.gc.bas .gc-ecr{bottom:1px;height:18px;line-height:18px}.gc.bas .gc-cit{min-height:36px}
/* téléphone tenu debout : la page est tournée d'un quart de tour, un doigt ne fait défiler que ce qui le peut dans les deux sens */
html.rot .gc :is(.gc-fil,.gc-liste,.gc-men,.gc-vig>div){overflow:auto}html.rot .gc :is(.gc-lignes,.gc-liste>*){overflow-x:clip}
/* au doigt : glisser pour répondre */
.gc-m{touch-action:pan-y}html.rot .gc-m{touch-action:pan-x}.gc-m .gc-lig{transition:transform .16s}.gc-m.glisse .gc-lig{transition:none}
.gc-m.glisse .gc-lig:before{content:"";position:absolute;right:calc(100% + 9px);top:50%;width:30px;height:30px;margin-top:-15px;border-radius:50%;background:rgba(255,209,102,.18) center/18px no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23ffd166' stroke-width='2.400' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M10 6L4 11.500 10 17M4.500 11.500H14a6 6 0 0 1 6 6v1.500'/%3E%3C/svg%3E");opacity:.5}.gc-m.pret .gc-lig:before{opacity:1;box-shadow:0 0 0 2px var(--or)}`;

  window.GuildeChat = { init, lien, recoit, hall, ouvre, ferme, apres, pastille, icone: () => S(IC.bulle, 'plein ge-im'), get etat() { return { mode: C.mode, clan: C.clan, moi: C.moi, rev: C.rev, der: C.der, lu: C.lu, nl: C.nl, nm: C.nm, nb: C.ids.length, plus: C.plus, charge: C.charge, att: C.att.map(a => ({ etat: a.etat, texte: a.texte })), direct: direct(), ouvert: U.ouvert, minuterie: !!T.lire } }, _: { C: () => C, U, T, relit, DELAI } };
})();
