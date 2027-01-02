/* Arène des Dragons — lieux débloqués par le niveau de compte (tableau DEBLOC d'index.html, le seul à modifier :
   Expédition 5, Quêtes 5, Caverne 10, Atelier 10, Guilde 12, Donjon 15, Arène 20, Duel local 20, Épreuves 25, Titans 30).
   1) Tant qu'un lieu n'est pas ouvert (window.Debloc.ok(k) faux : niveau pas atteint ET mode jamais commencé), il
      n'apparaît nulle part : étiquette, bouton, carte, icône cachés sur l'accueil ET sur les autres écrans ; bâtiment 3D gardé
      comme simple décor (plus cliquable). index.html renvoie de toute façon à l'accueil un écran fermé (debGarde).
   2) Le jour où il s'ouvre, au retour sur l'accueil : annonce plein écran courte (passable d'un toucher), UNE par niveau
      (les autres lieux du même niveau sont cités dessous), puis pastille « Nouveau » jusqu'à la première visite.
   3) Une ligne discrète sur l'accueil : « Prochain lieu : X au niveau N ».
   Mémoire dans la sauvegarde : SV.debl = { v:2, <lieu> : 1 annonce jouée, pas encore visité ; 2 visité }.
   Une partie sans SV.debl.v = 2 (partie d'avant ce fichier) est migrée par index.html (debMig, au début de chaque rendu) :
   elle garde tout ce que la v109 lui ouvrait, marqué 2, sans annonce. Le repli ci-dessous (memo) ne sert que sans debMig.
   Une annonce n'est pas jouée pour un lieu déjà visité ; elle attend la fin de « Niveau n ! » et des scènes d'histoire.
   Branché par index.html (patch_debloc) : DeblocUI.init(eval) au démarrage, DeblocUI.apres() après chaque rendu.
   Sans ce fichier, les lieux fermés ne sont plus cachés, mais restent inaccessibles (debGarde d'index.html). */
(() => {
  'use strict';
  let EV = null;
  const _ = n => EV(n);
  /* ordre = priorité : dans une annonce qui ouvre plusieurs lieux d'un coup, le premier est le titre */
  const K = ['camp', 'exp', 'h2', 'quests', 'cav', 'atelier', 'dj', 'pvp', 'duel', 'tri', 'guilde', 'tit'];
  const NOM = {   // [avec article, titre court]
    camp: ['la Campagne', 'Campagne'], exp: ['l’Expédition', 'Expédition'], h2: ['l’Histoire à deux', 'Histoire à deux'], quests: ['les Quêtes', 'Quêtes'], cav: ['la Caverne des gobelins', 'Caverne des gobelins'],
    atelier: ['l’Atelier d’équipement', 'Atelier'], guilde: ['la Guilde', 'Guilde'], dj: ['le Donjon', 'Donjon'],
    pvp: ['l’Arène en ligne', 'Arène'], duel: ['le Duel local', 'Duel local'], tri: ['les Épreuves légendaires', 'Épreuves légendaires'],
    tit: ['l’Antre des Titans', 'Antre des Titans']
  };
  /* écran -> lieu (copie de DEBECR d'index.html, lue dans window.Debloc.ecr quand elle existe) */
  const ECR0 = { camp: 'camp', exp: 'exp', quests: 'quests', cav: 'cav', atelier: 'atelier', guilde: 'guilde', dj: 'dj', pvp: 'pvp', duel: 'duel', draft: 'duel', tri: 'tri', camps: 'tri', tit: 'tit' };
  const ecr = () => (window.Debloc && Debloc.ecr) || ECR0;
  const seuil = k => (window.Debloc && Debloc.seuils && Debloc.seuils[k]) || 0;
  const SVG = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const ICO = {   // mêmes pictogrammes que les étiquettes du QG
    camp: SVG('<path d="M4 20l5-12 4 6 3-4 4 10H4z"/>'),
    exp: SVG('<path d="M3 17l2 3h14l2-3H3z"/><path d="M12 4v13M12 4l6 9h-6"/>'),
    h2: SVG('<path d="M4 6h8v6H7l-3 3zM20 10h-6v6h4l2 2z"/>'),
    quests: SVG('<path d="M6 4h11a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M8 9h8M8 13h8M8 17h5"/>'),
    cav: SVG('<path d="M4 20a8 8 0 0 1 16 0"/><path d="M8 20a4 4 0 0 1 8 0"/>'),
    atelier: SVG('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.2 2.2-3-3z"/>'),
    guilde: SVG('<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/>'),
    dj: SVG('<path d="M6 21V7l2-2h8l2 2v14"/><path d="M6 7h12M10 21v-5a2 2 0 0 1 4 0v5"/>'),
    pvp: SVG('<path d="M5 19L19 5M14 5h5v5M5 5l14 14"/>'),
    duel: SVG('<path d="M5 19L19 5M14 5h5v5M5 5l14 14"/>'),
    tri: SVG('<path d="M3 10l9-6 9 6"/><path d="M5 10v9M9 10v9M15 10v9M19 10v9M3 19h18"/>'),
    tit: SVG('<circle cx="12" cy="12" r="7"/><path d="M12 5v4M12 15v4M5 12h4M15 12h4"/>')
  };
  /* le Sanctuaire du QG regroupe Mes dragons, Atelier, Quêtes, Coffres : il porte la pastille de ce qui est neuf dedans */
  const SANCT = ['quests', 'atelier'];
  const DUREE = 2800;          // durée d'une annonce (ms)
  const st = { file: [], ov: null };

  const ok = k => { try { return !window.Debloc || !!Debloc.ok(k) } catch (e) { return true } };
  /* SV.debl, créé au besoin ; une partie d'avant cette version (sans v:2) marque « déjà vus » les lieux déjà ouverts */
  function memo() {
    const SV = _('SV');
    if (!SV.debl || typeof SV.debl !== 'object') SV.debl = {};
    const d = SV.debl;
    if (d.v !== 2) { K.forEach(k => { if (ok(k) && !d[k]) d[k] = 2 }); d.v = 2 }
    return d;
  }
  /* lieu commandé par un élément cliquable (null = toujours ouvert) */
  function lieuDe(el) {
    const go = el.dataset.go;
    if (go) return ecr()[go] || null;
    const x = el.dataset.x || '';
    if (/^atl(o|eq)?(:|$)/.test(x) && x !== 'atlret') return 'atelier';
    return null;
  }
  /* prochain lieu à ouvrir (le plus petit seuil pas encore atteint) */
  function prochain() {
    let best = null;
    K.forEach(k => { if (!ok(k) && seuil(k) && (!best || seuil(k) < seuil(best))) best = k });
    return best;
  }

  /* tous les écrans : cache ce qui mène à un lieu fermé ; accueil : pastilles, bâtiments 3D, ligne « Prochain lieu » */
  function masquer() {
    const d = memo(), app = _('app'), S = _('S'), home = S.screen === 'home';
    if (!app) return;
    let neuf = 0;
    app.querySelectorAll('[data-go],[data-x^="atl"]').forEach(el => {
      const k = lieuDe(el); if (!k) return;
      if (!ok(k)) { el.style.display = 'none'; el.setAttribute('aria-hidden', 'true'); el.tabIndex = -1; return }
      if (home && d[k] === 1) { if (SANCT.indexOf(k) >= 0) neuf = 1; pastille(el) }
    });
    if (!home) return;
    if (neuf) { const s = app.querySelector('[data-x="qg:sanctuaire"]'); if (s) pastille(s) }
    try {
      const T3 = _('T3');
      if (T3 && T3.view) T3.view.children.forEach(g => {
        const u = g.userData, go = u.go || u.dbgo, k = go && ecr()[go]; if (!k) return;
        if (!ok(k)) { if (u.go) { u.dbgo = u.go; delete u.go } }
        else if (u.dbgo) { u.go = u.dbgo; delete u.dbgo }
      });
    } catch (e) { }
    indice(app);
  }
  function pastille(el) {
    if (el.querySelector('.dbnew')) return;
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.classList.add('dbon');
    el.insertAdjacentHTML('beforeend', `<span class="dbnew${el.querySelector('.qgb,.qbdg,.badge') ? ' g' : ''}">Nouveau</span>`);
  }
  /* « Prochain lieu : X au niveau N » (une ligne) */
  function indice(app) {
    const k = prochain(); if (!k) return;
    const t = k === 'camp' ? 'Prochain lieu : <b>Campagne</b>, à la fin du Chapitre 1 de l’Histoire' : `Prochain lieu : <b>${NOM[k][1]}</b> au niveau ${seuil(k)}${Debloc.histoire(k)?' · Histoire ch. '+Debloc.histoire(k)/6+' terminé':''}`;
    const h = app.querySelector('.qg-hint');
    if (h) { if (!h.classList.contains('dbh')) { h.classList.add('dbh'); h.innerHTML = `<span class="dbh0">${h.innerHTML}</span><span class="dbnx">${t}</span>` } return }
    if (app.querySelector('.dbnx')) return;
    const m = app.querySelector('.menu,.hubl');
    if (m) m.insertAdjacentHTML('afterend', `<p class="dbnx dbnxp">${t}</p>`);
  }

  /* l'annonce plein écran (une par niveau, à la suite) */
  function jouer() {
    if (st.ov) return;
    /* un lieu déjà visité entre-temps (le joueur a cliqué l'étiquette avant l'annonce) n'est plus annoncé */
    const dv = memo(); st.file = st.file.filter(x => dv[x] !== 2);
    if (!st.file.length) return;
    let hist = false; try { hist = !!(window.Histoire && Histoire.actif && Histoire.actif()) } catch (e) { }
    if (hist || document.querySelector('.cpov,.cniv,.niv-ov,.caaa-ov,#etc,#fmo,#dd-ov') || _('S').screen !== 'home') { setTimeout(jouer, 700); return }   // après l'annonce « Niveau n ! » (compte.js / niveau_recompense.js) et les scènes d'histoire
    const k = st.file.shift(), n = seuil(k), aussi = st.file.filter(x => seuil(x) === n);
    st.file = st.file.filter(x => seuil(x) !== n);
    const d = document.createElement('div');
    d.className = 'dbov'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-live', 'assertive'); d.dataset.k = k;
    d.innerHTML = `<div class="dbray"></div><div class="dbbox"><div class="dbico">${ICO[k] || ''}</div><small>Nouveau lieu</small><b>${NOM[k][1]}</b>`
      + `<span>${k === 'camp' ? '' : `Niveau ${n} : `}${k === 'camp' ? 'Tu' : 'tu'} as débloqué ${NOM[k][0]}</span>`
      + (aussi.length ? `<i>Et aussi : ${aussi.map(x => NOM[x][1]).join(', ')}</i>` : '')
      + `<em>Touche pour continuer</em></div>`;
    document.body.appendChild(d); st.ov = d;
    try { if (!(window.SonMoment && SonMoment.joue('mode'))) _('sfx')('lvl') } catch (e) { }
    let t = 0;
    const fin = e => {
      if (e) { e.preventDefault(); e.stopPropagation() }
      if (st.ov !== d) return;
      clearTimeout(t); if (window.SonMoment) SonMoment.arrete(500); st.ov = null; d.classList.add('out'); removeEventListener('keydown', cle, true);
      setTimeout(() => d.remove(), 260);
      [k].concat(aussi).forEach(eclat);
      setTimeout(jouer, st.file.length ? 320 : 0);
    };
    const cle = e => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') fin(e) };
    t = setTimeout(fin, DUREE + 500 * aussi.length);
    d.addEventListener('click', fin);
    addEventListener('keydown', cle, true);
  }
  /* le lieu apparaît : petit éclat de lumière sur son bâtiment et sur son étiquette (ou sur le Sanctuaire) */
  function eclat(k) {
    try {
      const app = _('app'); if (!app) return;
      let el = null;
      app.querySelectorAll('[data-h]').forEach(e => { if (!el && e.dataset.go && ecr()[e.dataset.go] === k) el = e });
      if (!el && SANCT.indexOf(k) >= 0) el = app.querySelector('[data-h][data-x="qg:sanctuaire"]');
      if (el) { el.classList.remove('dbpop'); void el.offsetWidth; el.classList.add('dbpop') }
      const HUB = _('HUB'), p = el && HUB && HUB.lm && HUB.lm[+el.dataset.h];
      if (p && _('V')) { const b = _('burstAt'); b(p.clone(), '#ffd166', 14, 0); setTimeout(() => b(p.clone(), '#fff1b8', 8, 1), 180) }
    } catch (e) { }
  }

  /* après chaque rendu du jeu */
  function apres() {
    if (!EV) return;
    try {
      const S = _('S'), d = memo();
      if (S.screen === 'battle') return;
      const ks = ecr()[S.screen];
      if (ks && d[ks] === 1) { d[ks] = 2; _('save')() }   // première visite
      if (S.screen === 'home') {
        const neuf = K.filter(k => ok(k) && !d[k]);
        if (neuf.length) { neuf.forEach(k => { d[k] = 1; st.file.push(k) }); _('save')(); if (window.SonMoment) SonMoment.prepare('mode') }
      }
      masquer();
      if (S.screen === 'home' && st.file.length) setTimeout(jouer, 450);
    } catch (e) { console.warn('Debloc :', e) }
  }

  const CSS = `
.dbov{position:fixed;inset:0;z-index:1900;display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:pointer;
 background:radial-gradient(circle at 50% 46%,rgba(70,44,130,.9),rgba(8,4,20,.95) 70%);animation:dbfond .35s ease-out both}
.dbov.out{animation:dbsort .26s ease-in forwards}
.dbray{position:absolute;left:50%;top:46%;width:170vmax;height:170vmax;margin:-85vmax 0 0 -85vmax;border-radius:50%;opacity:.4;
 background:repeating-conic-gradient(from 0deg,rgba(255,209,102,.55) 0deg 7deg,transparent 7deg 22deg);
 -webkit-mask:radial-gradient(circle,#000 4%,transparent 52%);mask:radial-gradient(circle,#000 4%,transparent 52%);animation:dbtour 9s linear infinite}
.dbbox{position:relative;display:grid;justify-items:center;gap:6px;padding:0 18px;text-align:center;color:#fff;animation:dbin .5s cubic-bezier(.2,1.5,.4,1) both}
.dbico{width:min(112px,22vh);height:min(112px,22vh);display:grid;place-items:center;border-radius:50%;color:#ffd166;margin-bottom:6px;
 background:radial-gradient(circle,rgba(255,209,102,.28),rgba(40,26,80,.95) 70%);border:3px solid #ffd166;box-shadow:0 0 40px rgba(255,209,102,.65);animation:dbpouls 1.3s ease-in-out infinite}
.dbico svg{width:56%;height:56%}
.dbbox small{font-weight:800;font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#cfc3ff}
.dbbox b{font:400 clamp(30px,6vw,58px)/1.05 Anton,Impact,sans-serif;color:#ffd166;text-shadow:0 3px 0 #1c0308,0 0 26px rgba(255,209,102,.5)}
.dbbox span{font-weight:800;font-size:clamp(15px,2.4vw,20px)}
.dbbox i{font-style:normal;font-weight:700;font-size:clamp(13px,2vw,16px);color:#cfc3ff}
.dbbox em{font-style:normal;font-size:12px;opacity:.6;margin-top:8px}
.dbnew{position:absolute;top:-9px;right:-10px;z-index:2;padding:2px 7px;border-radius:999px;background:#ff4d6d;color:#fff;
 font:800 10px/1.3 Inter,system-ui,sans-serif;letter-spacing:.02em;box-shadow:0 0 0 2px rgba(14,10,28,.9);animation:dbpastille 1.4s ease-in-out infinite;pointer-events:none}
.dbnew.g{right:auto;left:-10px}
.dbon{border-color:#ffd166!important;box-shadow:0 0 14px rgba(255,209,102,.55)}
.dbpop{animation:dbpop 1.1s ease-out}
.qg-hint.dbh{display:flex;flex-direction:column;gap:2px}
.qg-hint .dbnx{color:#ffe7a6;font-weight:700}.qg-hint .dbnx b,.dbnxp b{color:#ffd166}
.short .qg-hint.dbh{display:block}.short .qg-hint.dbh .dbh0{display:none}
.dbnxp{margin:8px auto 0;text-align:center;font-size:13px;opacity:.85}
@keyframes dbfond{from{opacity:0}to{opacity:1}}
@keyframes dbsort{to{opacity:0}}
@keyframes dbtour{to{transform:rotate(360deg)}}
@keyframes dbin{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}
@keyframes dbpouls{50%{box-shadow:0 0 70px rgba(255,209,102,.9)}}
@keyframes dbpastille{50%{filter:brightness(1.35)}}
@keyframes dbpop{0%{box-shadow:0 0 0 0 rgba(255,209,102,.95)}100%{box-shadow:0 0 0 22px rgba(255,209,102,0)}}
html.short .dbbox{gap:3px}html.short .dbico{margin-bottom:2px}
@media (prefers-reduced-motion:reduce){.dbray,.dbico,.dbnew{animation:none}}
`;
  function init(ev) {
    EV = ev;
    if (!document.getElementById('debloc-css')) { const s = document.createElement('style'); s.id = 'debloc-css'; s.textContent = CSS; document.head.appendChild(s) }
    // SV.debl est préparé au premier rendu (apres), une fois la partie et le niveau de compte chargés
  }
  window.DeblocUI = { init, apres, masquer, prochain, nom: k => (NOM[k] || [''])[0] };
})();
