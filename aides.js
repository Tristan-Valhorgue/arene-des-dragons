/* Arène des Dragons — petites aides au bon moment (window.Aides).
   Demande du propriétaire : « faudra des explications pour les barres en haut et bas qu'on peut cacher + module équipement etc ».
   Une bulle (combat) ou une carte (menus) qui ne s'affiche qu'UNE fois par partie (SV.aides = { cle: 1 }).
   Jamais pendant le Prologue, une cinématique, le chargement, un combat en ligne, ni par-dessus une autre fenêtre.
   Relire : le bouton « ? » à côté du titre de l'écran, ou « Revoir les aides » dans les Règles du jeu.
   Affichage seulement : aucune règle, aucune fonction du jeu remplacée. Sans ce fichier, le jeu marche comme avant.
   Branché par : <script src="aides.js"> + Aides.init(__c=>eval(__c)). */
(() => {
  'use strict';
  let EV = null, pret = false, carte = null, attente = null;
  const D = document;
  const g = n => { try { return EV ? EV(n) : undefined } catch (e) { return undefined } };
  const q = s => D.querySelector(s);
  const visible = el => { if (!el) return false; const r = el.getBoundingClientRect(), c = getComputedStyle(el); return r.width > 2 && r.height > 2 && c.display !== 'none' && c.visibility !== 'hidden' && +c.opacity > .05 };
  const tactile = () => { try { return matchMedia('(pointer: coarse)').matches } catch (e) { return false } };

  /* ---------- ce qu'on explique ---------- */
  const ecran = n => () => { const S = g('S'); return !!S && S.screen === n };

  /* écran -> aide (sert aussi à placer le bouton « ? ») ; l'ordre donne la priorité */
  const AIDES = {
    barres: {
      titre: 'Masquer les barres',
      quand: () => {
        const S = g('S'), G = g('G'), SV = g('SV') || {};
        if (!SV.tutDone && Math.max(SV.histStage | 0, SV.stage | 0) < 2) return false;   // v295 : pas pendant les deux combats guidés
        return !!S && S.screen === 'battle' && !!G && !G.over && !!q('#app .brb');
      },
      /* un moment calme : au joueur de jouer, rien ne bouge */
      calme: () => { const G = g('G'); return !!G && !G.busy && !!G.active && G.active.team === 0 && !D.body.classList.contains('cine') },
      texte: () => tactile()
        ? 'Touche un œil pour masquer sa barre. Les attaques restent visibles.'
        : 'Chaque œil masque sa barre. B pour le bas, H pour le haut.'
    },
    modules: {
      titre: 'Les modules',
      quand: () => ecran('equip')() && !!q('#app .eq-wrap'),
      texte: () => 'Chaque dragon a 6 emplacements : les modules augmentent ses statistiques, et 3 modules d’une même série donnent un bonus. Touche un module pour le comparer puis l’équiper, ou touche « Équiper le meilleur ».'
    },
    fiche: {
      titre: 'Faire progresser ton dragon',
      quand: () => { const S = g('S'), SV = g('SV'); return !!S && S.screen === 'dragon' && !!SV && !!SV.owned[S.view] && !!q('#app .fiche') },
      texte: () => {
        const S = g('S'), SV = g('SV'), o = SV.owned[S.view], c = g('byId')(S.view), niv = +g('SP2NIV') || 0;
        let t = 'L’or monte son niveau, ses éclats lui donnent des étoiles.';
        const m = !!q('#app .fiche .mai'), r = !!q('#app .fiche .rg-bloc');
        if (m && r) t += ' Plus bas, la maîtrise améliore ses attaques et le rang d’équipement augmente ses statistiques.';
        else if (m) t += ' Plus bas, la maîtrise améliore ses attaques.';
        else if (r) t += ' Plus bas, le rang d’équipement augmente ses statistiques.';
        if (c && c.special2 && niv && o && o.l < niv) t += ` Son attaque « ${c.special2.n} » se débloque au niveau ${niv}.`;
        return t;
      }
    },
    equipe: {
      titre: 'Ton équipe',
      quand: () => !!q('#tui-mod') || (ecran('dragons')() && !!q('#app header.top')),
      texte: () => 'Le premier dragon de ton équipe est le Chef : sa « Capacité de chef », s’il en a une (voir sa fiche), aide ton équipe. ' +
        (q('#tui-mod') ? 'Touche un dragon pour l’ajouter ou le retirer.' : 'Le bouton « Équipe » d’un dragon l’ajoute ou le retire.')
    },
    energie: {
      titre: 'L’énergie',
      quand: () => { const S = g('S'); return !!S && (S.screen === 'camp' || S.screen === 'cav') && !!q('#app header.top') && !!window.EnergieReliques },
      texte: () => 'La Campagne coûte de l’Énergie Campagne, l’Aventure de l’Énergie Aventure : elles remontent avec le temps. Si tu perds ou si tu quittes un combat, l’énergie dépensée t’est rendue.'
    },
    reliques: {
      titre: 'Les reliques',
      quand: () => ecran('dj')() && !!q('#app .djrel-btn'),
      texte: () => 'Ta première victoire sur un boss du Donjon donne sa relique, mais elle ne s’équipe pas toute seule. Touche « Reliques » et choisis le dragon qui la porte.'
    }
  };

  /* ---------- quand se taire ---------- */
  const FENETRES = '#ad-boot,#fmo,#onb-timecard,.dbov,.niv-ov,.cniv,.cpov,.qg-modal-bg,#onb-tut,#onb-daily-modal,#onb-hist-modal,#djrel-ov,.dq-skip,.cv-skip,.hs,#veille,'
    + '.chap,.nini-gift-bg,#dd-ov,.en2-ov,#etc,.rg-ov,.mai-ov,.bs-ov,.sfx-ov,.caaa-ov,.exsim-ov,.mbov,.bt-ov,.h2cm,.cv-eq,.ti-eq';
  function interdit() {
    const S = g('S'), G = g('G');
    if (!S || !g('SV') || D.hidden || S.screen === 'open') return true;
    try { if (window.CineAAA && CineAAA.isActive && CineAAA.isActive()) return true } catch (e) { }
    try { if (window.Histoire && Histoire.actif && Histoire.actif()) return true } catch (e) { }
    try { if (window.VolcanCine && VolcanCine.isPlaying && VolcanCine.isPlaying()) return true } catch (e) { }
    if (S.screen === 'battle' && G) {
      if (G.kind === 'prologue' || G.mode === 'pvp') return true;
      try { if (window.Coop && Coop.etat && Coop.etat.on && !Coop.etat.solo) return true } catch (e) { }
    }
    return false;
  }
  /* une autre fenêtre du jeu est ouverte ? (liste connue + tout voile fixe qui couvre presque tout l'écran) */
  function fenetre() {
    if ([...D.querySelectorAll(FENETRES)].some(visible)) return true;
    const W = innerWidth * innerHeight;
    for (const el of D.body.children) {
      if (el.id === 'app' || el.id === 'tui-mod' || el.id === 'aides-box' || /^(CANVAS|SCRIPT|STYLE)$/.test(el.tagName)) continue;
      const c = getComputedStyle(el);
      if (c.position !== 'fixed' || c.display === 'none' || c.visibility === 'hidden' || c.pointerEvents === 'none' || +c.opacity < .05 || (+c.zIndex || 0) < 10) continue;
      const r = el.getBoundingClientRect();
      if (r.width * r.height > W * .45) return true;
    }
    return false;
  }

  /* ---------- mémoire ---------- */
  const vue = k => { const SV = g('SV'); return !!(SV && SV.aides && SV.aides[k]) };
  function noter(k) {
    try {
      const SV = g('SV'); if (!SV) return;
      if (!SV.aides || typeof SV.aides !== 'object') SV.aides = {};
      if (!SV.aides[k]) { SV.aides[k] = 1; g('save')() }
    } catch (e) { }
  }

  /* ---------- affichage ---------- */
  function fermer() { if (carte) { carte.el.remove(); carte = null } D.body.classList.remove('aides-oeil') }
  function ouvrir(k, relue) {
    fermer();
    const A = AIDES[k], el = D.createElement('div');
    el.id = 'aides-box'; el.dataset.k = k; el.className = k === 'barres' ? 'bulle' : 'carteaide';
    el.setAttribute('role', 'note');
    el.innerHTML = '<b></b><p></p><button type="button">Compris</button>';
    el.querySelector('b').textContent = A.titre;
    el.querySelector('p').textContent = A.texte();
    el.querySelector('button').addEventListener('click', e => { e.stopPropagation(); noter(k); fermer(); try { g('sfx')('ui') } catch (x) { } });
    ['pointerdown', 'click'].forEach(t => el.addEventListener(t, e => e.stopPropagation()));
    D.body.appendChild(el);
    carte = { k, el, vuDepuis: 0, relue: !!relue, place: '' };
    if (k === 'barres') D.body.classList.add('aides-oeil');
    placer(true);
  }

  /* la bulle des barres est collée à l'œil du bas ; une carte va là où elle gêne le moins de boutons */
  function placer(force) {
    if (!carte) return;
    const el = carte.el, rot = D.documentElement.classList.contains('rot');
    const W = innerWidth, H = innerHeight;
    if (carte.k === 'barres') {
      const oe = q('#app .brb');
      if (rot) { el.style.left = el.style.top = el.style.width = ''; el.classList.remove('cote'); return; }   // page tournée : place fixe (CSS html.rot)
      if (!oe) return;
      const r = oe.getBoundingClientRect();
      /* un onglet du jeu au bord droit, à hauteur de la bulle (liste des tours) : la bulle s'arrête avant */
      const bord = Math.min(W, ...[...D.querySelectorAll('button')].filter(b => !el.contains(b) && visible(b)).map(b => b.getBoundingClientRect())
        .filter(x => x.left > r.right + 60 && x.right <= W + 40 && x.bottom > r.top + r.height / 2 - 90).map(x => x.left));
      const place = bord - r.right - 22;
      /* de la place à droite de l'œil (ordinateur) : la bulle s'y met, sans rien couvrir de la barre */
      const cote = place >= 230;
      el.classList.toggle('cote', cote); el.style.width = cote ? Math.min(320, place) + 'px' : '';
      const w = el.offsetWidth, h = el.offsetHeight, cx = r.left + r.width / 2;
      if (cote) {
        const y = Math.max(8, Math.min(H - h - (H <= 480 ? 2 : 8), r.top + r.height / 2 - h / 2));
        el.style.left = r.right + 14 + 'px'; el.style.top = y + 'px';
        el.style.setProperty('--fy', Math.max(14, Math.min(h - 14, r.top + r.height / 2 - y)) + 'px');
        return;
      }
      const x = Math.max(8, Math.min(W - w - 8, cx - w * .7)), ab = q('#app > footer.act .abs'), sommet = Math.min(r.top, ...(ab ? [...ab.querySelectorAll('.ab')].map(b => b.getBoundingClientRect().top) : [])),
        y = Math.max(8, sommet - h - 14);
      el.style.left = x + 'px'; el.style.top = y + 'px';
      el.style.setProperty('--fx', Math.max(14, Math.min(w - 14, cx - x)) + 'px');
      return;
    }
    const taille = W + 'x' + H;
    if (rot) { el.style.left = el.style.top = el.style.width = ''; carte.place = null; return }   // page tournée : place fixe (CSS html.rot)
    if (!force && carte.place === taille) return;
    carte.place = taille;
    const w = el.offsetWidth, h = el.offsetHeight, m = 8, haut = 62;
    const coins = [[(W - w) / 2, H - h - m], [W - w - m, H - h - m], [m, H - h - m], [W - w - m, haut], [(W - w) / 2, haut], [m, haut]];
    const zone = q('#tui-mod') ? '#tui-mod button,#tui-mod input' : '#app button,#app select,#app input,#app [data-x],#app [data-go],#onb-qg-dock button';
    const boutons = [...D.querySelectorAll(zone)].filter(visible).map(b => b.getBoundingClientRect()).filter(r => r.bottom > 0 && r.top < H && r.right > 0 && r.left < W);
    /* v296 : textes et images de l'écran, comptés eux aussi (poids TXT) ; les boutons gardent le poids 1 */
    const TXT = .8, vus = [...D.querySelectorAll(q('#tui-mod') ? '#tui-mod *' : '#app *')].filter(e => (e.tagName === 'IMG' || [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim())) && visible(e)).slice(0, 700)
      .map(b => b.getBoundingClientRect()).filter(r => r.bottom > 0 && r.top < H && r.right > 0 && r.left < W && r.height < H * .7);
    /* places glissantes en plus des coins : la bulle peut se poser entre un panneau et une colonne de boutons */
    for (let x = m + 40; x < W - w - m; x += 40) coins.push([x, H - h - m], [x, haut]);
    let best = coins[0], score = Infinity;
    coins.forEach(([x, y], i) => {
      let s = i * 40;                                  // à gêne égale, garder l'ordre ci-dessus
      boutons.forEach(r => { s += Math.max(0, Math.min(x + w, r.right) - Math.max(x, r.left)) * Math.max(0, Math.min(y + h, r.bottom) - Math.max(y, r.top)) });
      vus.forEach(r => { s += TXT * Math.max(0, Math.min(x + w, r.right) - Math.max(x, r.left)) * Math.max(0, Math.min(y + h, r.bottom) - Math.max(y, r.top)) });
      if (s < score) { score = s; best = [x, y] }
    });
    el.style.left = Math.round(best[0]) + 'px'; el.style.top = Math.round(best[1]) + 'px';
  }

  /* le bouton « ? » à côté du titre : relire l'aide de l'écran */
  function aideEcran() {
    const S = g('S'); if (!S) return null;
    if (q('#tui-mod')) return 'equipe';
    return { equip: 'modules', dragon: 'fiche', dragons: 'equipe', camp: 'energie', cav: 'energie', dj: 'reliques' }[S.screen] || null;
  }
  function boutonAide() {
    const k = aideEcran(); if (!k || !AIDES[k].quand()) return;
    const hote = q('#tui-mod .tui-hd-r') || q('#app > header.top .tools');
    if (!hote || hote.querySelector('.aides-q')) return;
    const b = D.createElement('button');
    b.type = 'button'; b.className = 'aides-q'; b.textContent = '?';
    b.title = 'Revoir l’aide'; b.setAttribute('aria-label', 'Revoir l’aide de cet écran');
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (carte && carte.k === k) fermer(); else if (!fenetre()) ouvrir(k, true) });
    if (hote.classList.contains('tui-hd-r')) hote.insertBefore(b, hote.lastElementChild); else hote.appendChild(b);
  }
  /* dans les Règles du jeu : tout revoir */
  function boutonRegles() {
    const l = q('.qg-rules'); if (!l || !l.parentElement || l.parentElement.querySelector('.aides-tout')) return;
    const b = D.createElement('button');
    b.type = 'button'; b.className = 'aides-tout'; b.textContent = 'Revoir les aides';
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); revoir(); b.textContent = 'C’est noté : les aides reviendront'; b.disabled = true });
    l.parentElement.insertBefore(b, l);
  }

  function revoir(k) {
    try {
      const SV = g('SV'); if (!SV) return;
      if (k) { if (SV.aides) delete SV.aides[k] } else SV.aides = {};
      g('save')(); fermer(); attente = null;
    } catch (e) { }
  }

  /* ---------- le guetteur (4 fois par seconde) ---------- */
  const PAS = 250;
  function tour() {
    boutonRegles();
    const tm = q('#tui-mod');   // le choix d'équipe refait toute sa fenêtre à chaque toucher : le « ? » y est remis tout de suite
    if (tm && !tm._aidesObs && window.MutationObserver) { tm._aidesObs = 1; new MutationObserver(() => { try { if (!interdit()) boutonAide() } catch (e) { } }).observe(tm, { childList: true }) }
    const non = interdit() || fenetre();
    if (!interdit()) boutonAide();
    if (carte) {
      const A = AIDES[carte.k];
      if (!A.quand()) { if (!carte.relue && carte.vuDepuis > 0) noter(carte.k); fermer(); return }
      const cache = non || (!!A.calme && !A.calme()) || (!!q('#tui-mod') && carte.k !== 'equipe');
      carte.el.style.display = cache ? 'none' : '';
      D.body.classList.toggle('aides-oeil', !cache && carte.k === 'barres');
      if (cache) return;
      carte.vuDepuis += PAS;
      if (carte.vuDepuis >= 1500 && !carte.relue) noter(carte.k);       // vue pour de bon
      placer(carte.k === 'barres');
      return;
    }
    if (non) { attente = null; return }
    const tui = !!q('#tui-mod');
    const k = Object.keys(AIDES).find(n => { const A = AIDES[n]; return (!tui || n === 'equipe') && !vue(n) && A.quand() && (!A.calme || A.calme()) });
    if (!k) { attente = null; return }
    if (!attente || attente.k !== k) attente = { k, n: 0 };
    attente.n += PAS;
    if (attente.n >= 1000) { attente = null; ouvrir(k) }             // une seconde au calme avant de parler
  }

  const CSS = `
#aides-box{position:fixed;left:8px;top:8px;z-index:90;box-sizing:border-box;width:max-content;max-width:min(360px,calc(100vw - 16px));padding:10px 13px;border-radius:13px;
 background:linear-gradient(160deg,rgba(31,19,62,.98),rgba(17,10,36,.98));border:1.5px solid #ffd166;color:#f7f2ff;font:500 13.5px/1.4 Inter,system-ui,sans-serif;text-align:left;
 box-shadow:0 10px 30px rgba(0,0,0,.55);display:grid;grid-template-columns:1fr auto;gap:4px 10px;align-items:center}
#aides-box>b{grid-column:1/-1;color:#ffd166;font-weight:800;font-size:14px}
#aides-box>p{grid-column:1/-1;margin:0;color:#ece5ff}
#aides-box>button{grid-column:2;justify-self:end;min-height:34px;padding:6px 16px;border:0;border-radius:9px;background:linear-gradient(180deg,#ffe08a,#f0a91c);color:#1a1033;font:800 13px Inter,system-ui,sans-serif;cursor:pointer}
#aides-box.bulle{max-width:min(320px,calc(100vw - 16px))}
#aides-box.bulle::after{content:"";position:absolute;left:var(--fx,70%);bottom:-7px;width:11px;height:11px;margin-left:-6px;background:#130b28;border-right:1.5px solid #ffd166;border-bottom:1.5px solid #ffd166;transform:rotate(45deg)}
#aides-box.bulle.cote::after{left:-7px;bottom:auto;top:var(--fy,50%);margin:-6px 0 0;transform:rotate(135deg)}
html.short #aides-box{max-width:min(330px,calc(100vw - 16px));padding:8px 11px;font-size:12.5px;line-height:1.35}
html.short #aides-box>b{font-size:13px}
html.short #aides-box>button{min-height:32px;padding:5px 14px;font-size:12.5px}
/* Garder la bulle dans la bande des commandes, sous les pieds des combattants. */
html.short:not(.rot) #aides-box.bulle.cote{padding:5px 8px;gap:0 7px;font-size:12px;line-height:1.2}
html.short:not(.rot) #aides-box.bulle.cote>b{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
html.short:not(.rot) #aides-box.bulle.cote>p{grid-column:1;grid-row:1;text-wrap:pretty}
html.short:not(.rot) #aides-box.bulle.cote>button{grid-row:1;padding:5px 9px;min-height:36px}
html.rot #aides-box{left:50%;top:auto;bottom:10px;transform:translateX(-50%)}
html.rot #aides-box.bulle{bottom:auto;top:58px}
body:has(#tui-mod) #aides-box{z-index:11600}
html.rot #aides-box::after{display:none}
body.aides-oeil .brx{opacity:1;border-color:#ffd166;color:#ffd166;animation:aides-pouls 1.1s ease-in-out infinite}
@keyframes aides-pouls{0%,100%{box-shadow:0 0 0 0 rgba(255,209,102,.75)}50%{box-shadow:0 0 0 7px rgba(255,209,102,0)}}
.aides-q{flex:none;width:30px;height:30px;padding:0;margin:0 0 0 8px;border-radius:50%;border:1px solid rgba(255,209,102,.5);background:rgba(255,255,255,.07);color:#ffd166;font:800 15px/1 Inter,system-ui,sans-serif;cursor:pointer;vertical-align:middle;align-self:center}
html.short .aides-q{width:34px;height:34px;font-size:17px;margin-left:6px}
.aides-tout{display:block;margin:0 0 10px;padding:7px 14px;border-radius:9px;border:1px solid rgba(255,209,102,.5);background:rgba(255,255,255,.07);color:#ffd166;font:700 12.5px Inter,system-ui,sans-serif;cursor:pointer}
@media(prefers-reduced-motion:reduce){body.aides-oeil .brx{animation:none}}
`;

  function init(f) {
    if (pret) return; pret = true; EV = f;
    try {
      const st = D.createElement('style'); st.id = 'aides-css'; st.textContent = CSS; D.head.appendChild(st);
      let rate = 0;
      const id = setInterval(() => {
        try { tour(); rate = 0 }
        catch (e) { console.warn('Aides :', e); fermer(); if (++rate > 5) clearInterval(id) }   // en cas de panne : on se tait
      }, PAS);
      addEventListener('resize', () => { try { placer(true) } catch (e) { } });
      /* le « ? » est remis tout de suite après chaque réaffichage de l'écran (sinon il clignotait jusqu'au passage suivant de la minuterie) */
      try { const ap = D.getElementById('app'); if (ap && window.MutationObserver) new MutationObserver(() => { try { if (!interdit()) boutonAide() } catch (e) { } }).observe(ap, { childList: true }); } catch (e) { }
    } catch (e) { console.warn('Aides :', e) }
  }

  window.Aides = { init, revoir, get ouverte() { return carte ? carte.k : null }, cles: Object.keys(AIDES) };
})();
