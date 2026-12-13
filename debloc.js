/* Arène des Dragons — lieux débloqués par le niveau de compte (Caverne 10, Donjon 15, Titans 20 : DEBLOC de index.html).
   1) Tant qu'un lieu n'est pas ouvert (window.Debloc.ok(k) faux : niveau pas atteint ET mode jamais commencé), il
      n'apparaît pas sur l'accueil : étiquette / bouton cachés, bâtiment 3D gardé comme simple décor (plus cliquable).
   2) Le jour où il s'ouvre, au retour sur l'accueil : annonce plein écran courte (passable d'un toucher), puis
      pastille « Nouveau » sur le lieu jusqu'à la première visite.
   Mémoire dans la sauvegarde : SV.debl = { cav|dj|tit : 1 annonce jouée, pas encore visité ; 2 visité }.
   Une partie qui n'a pas encore SV.debl (partie d'avant ce fichier) : les lieux déjà ouverts sont marqués 2, sans annonce.
   Branché par index.html (patch_debloc) : DeblocUI.init(eval) au démarrage, DeblocUI.apres() après chaque rendu.
   Ne touche pas qg_3d.js : travaille sur le HTML rendu ([data-go]) et sur les groupes 3D (userData.go).
   Sans ce fichier, les lieux fermés restent affichés avec un cadenas (comme en v94). */
(() => {
  'use strict';
  let EV = null;
  const _ = n => EV(n);
  const K = ['cav', 'dj', 'tit'];
  const NOM = { cav: ['la Caverne des gobelins', 'Caverne des gobelins'], dj: ['le Donjon', 'Donjon'], tit: ['l’Antre des Titans', 'Antre des Titans'] };
  const SVG = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const ICO = {   // mêmes pictogrammes que les étiquettes du QG
    cav: SVG('<path d="M4 20a8 8 0 0 1 16 0"/><path d="M8 20a4 4 0 0 1 8 0"/>'),
    dj: SVG('<path d="M6 21V7l2-2h8l2 2v14"/><path d="M6 7h12M10 21v-5a2 2 0 0 1 4 0v5"/>'),
    tit: SVG('<circle cx="12" cy="12" r="7"/><path d="M12 5v4M12 15v4M5 12h4M15 12h4"/>')
  };
  const DUREE = 2600;          // durée d'une annonce (ms)
  const st = { file: [], ov: null };

  const ok = k => { try { return !window.Debloc || Debloc.ok(k) } catch (e) { return true } };
  /* SV.debl, créé au besoin : une partie qui l'ignore encore marque « déjà vus » les lieux déjà ouverts */
  function memo() {
    const SV = _('SV');
    if (!SV.debl || typeof SV.debl !== 'object') { SV.debl = {}; K.forEach(k => { if (ok(k)) SV.debl[k] = 2 }) }
    return SV.debl;
  }

  /* accueil : cache les lieux fermés, pastille « Nouveau », bâtiments 3D fermés non cliquables */
  function masquer() {
    const d = memo(), app = _('app');
    if (app) app.querySelectorAll('[data-go]').forEach(el => {
      const k = el.dataset.go; if (K.indexOf(k) < 0) return;
      if (!ok(k)) { el.style.display = 'none'; el.setAttribute('aria-hidden', 'true'); el.tabIndex = -1; return }
      if (d[k] === 1 && el.hasAttribute('data-h') && !el.querySelector('.dbnew')) {
        if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
        el.classList.add('dbon');
        el.insertAdjacentHTML('beforeend', '<span class="dbnew">Nouveau</span>');
      }
    });
    try {
      const T3 = _('T3');
      if (T3 && T3.view) T3.view.children.forEach(g => {
        const u = g.userData, go = u.go || u.dbgo; if (K.indexOf(go) < 0) return;
        if (!ok(go)) { if (u.go) { u.dbgo = u.go; delete u.go } }
        else if (u.dbgo) { u.go = u.dbgo; delete u.dbgo }
      });
    } catch (e) { }
  }

  /* l'annonce plein écran (une par lieu, à la suite) */
  function jouer() {
    if (st.ov || !st.file.length) return;
    if (document.querySelector('.cpov,.cniv') || _('S').screen !== 'home') { setTimeout(jouer, 700); return }   // après l'annonce « Niveau n ! » de compte.js
    const k = st.file.shift(), n = (window.Debloc && Debloc.seuils && Debloc.seuils[k]) || '';
    const d = document.createElement('div');
    d.className = 'dbov'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-live', 'assertive'); d.dataset.k = k;
    d.innerHTML = `<div class="dbray"></div><div class="dbbox"><div class="dbico">${ICO[k]}</div><small>Nouveau lieu</small><b>${NOM[k][1]}</b>`
      + `<span>Niveau ${n} : tu as débloqué ${NOM[k][0]}</span><em>Touche pour continuer</em></div>`;
    document.body.appendChild(d); st.ov = d;
    try { _('sfx')('lvl') } catch (e) { }
    let t = 0;
    const fin = e => {
      if (e) { e.preventDefault(); e.stopPropagation() }
      if (st.ov !== d) return;
      clearTimeout(t); st.ov = null; d.classList.add('out'); removeEventListener('keydown', cle, true);
      setTimeout(() => d.remove(), 260);
      eclat(k);
      setTimeout(jouer, st.file.length ? 320 : 0);
    };
    const cle = e => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') fin(e) };
    t = setTimeout(fin, DUREE);
    d.addEventListener('click', fin);
    addEventListener('keydown', cle, true);
  }
  /* le lieu apparaît : petit éclat de lumière sur son bâtiment et sur son étiquette */
  function eclat(k) {
    try {
      const app = _('app'), el = app && app.querySelector(`[data-h][data-go="${k}"]`);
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
      if (K.indexOf(S.screen) >= 0 && d[S.screen] === 1) { d[S.screen] = 2; _('save')() }   // première visite
      if (S.screen !== 'home') return;
      const neuf = K.filter(k => ok(k) && !d[k]);
      if (neuf.length) { neuf.forEach(k => { d[k] = 1; st.file.push(k) }); _('save')() }
      masquer();
      if (st.file.length) setTimeout(jouer, 450);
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
.dbbox em{font-style:normal;font-size:12px;opacity:.6;margin-top:8px}
.dbnew{position:absolute;top:-9px;right:-10px;z-index:2;padding:2px 7px;border-radius:999px;background:#ff4d6d;color:#fff;
 font:800 10px/1.3 Inter,system-ui,sans-serif;letter-spacing:.02em;box-shadow:0 0 0 2px rgba(14,10,28,.9);animation:dbpastille 1.4s ease-in-out infinite;pointer-events:none}
.dbon{border-color:#ffd166!important;box-shadow:0 0 14px rgba(255,209,102,.55)}
.dbpop{animation:dbpop 1.1s ease-out}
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
    try { memo() } catch (e) { }
  }
  window.DeblocUI = { init, apres, masquer };
})();
