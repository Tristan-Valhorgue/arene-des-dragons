/* Arène des Dragons — le jeu a sa propre adresse (areneddra.fr). Sur l'ancienne adresse (page GitHub), un écran l'annonce dès l'ouverture, avec le lien, et emmène la partie du joueur (v359).
   Le navigateur range la partie par adresse : sans ce passage, un joueur sans compte repartirait de zéro.
   L'ancienne page ouvre https://areneddra.fr/reprise.html, qui demande la partie ; elle n'est donnée qu'à cette adresse-là, de page à page, sans passer par un serveur.
   Rien ne s'affiche tant que la nouvelle adresse ne répond pas « ouvert » (ouvert.json). Fichier séparé : le jeu marche sans lui. */
(function () {
  'use strict';
  const D = document, L = location, LOCAL = /^(localhost|127\.0\.0\.1)$/.test(L.hostname), T = new URLSearchParams(L.search).get('demenage');   // ?demenage=http://127.0.0.1:<port> : essai sur le PC
  const NEUF = /\.github\.io$/.test(L.hostname) ? 'https://areneddra.fr' : LOCAL && T && /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(T) ? T : '';
  if (!NEUF || /[?&](c|h2|achat)=/.test(L.search)) return;   // une invitation à jouer n'est jamais interrompue
  const cles = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^(arene-|ad_)/.test(k) && k !== 'arene-dragons-v1-onglet') o[k] = localStorage.getItem(k) } return o };
  let fen = null, venu = false, refus = false;
  addEventListener('message', e => {
    if (e.origin !== NEUF || !fen || e.source !== fen) return;
    if (e.data === 'arene:pret') { let o = {}; try { o = cles() } catch (x) { } fen.postMessage({ arene: 'partie', cles: o }, NEUF) }
    if (e.data === 'arene:recu') { const m = D.querySelector('#dem p'), b = D.querySelector('#dem .oui'); if (b) b.textContent = 'Ouvrir areneddra.fr'; venu = true; if (m) m.textContent = 'Ta partie est arrivée sur areneddra.fr. Continue là-bas : ce que tu ferais ici ne suivrait plus.' }
  });
  const partie = () => { try { const j = JSON.parse(localStorage.getItem('arene-dragons-v1') || 'null'); return !!(j && j.owned) } catch (e) { return false } };
  const la = () => D.getElementById('dem');
  /* le jeu qui se charge derrière (ou un film) ne reçoit aucune touche et ne prend pas la main tant que l'annonce est là : posé dès maintenant, donc avant tous ses écouteurs */
  addEventListener('keydown', e => {
    const d = la(); if (!d) return; e.stopImmediatePropagation();
    if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) d.querySelector('.non').click() }
    else if (e.key === 'Tab') { e.preventDefault(); const l = [...d.querySelectorAll('a,button')], n = l.indexOf(D.activeElement); l[n < 0 ? e.shiftKey ? l.length - 1 : 0 : (n + (e.shiftKey ? l.length - 1 : 1)) % l.length].focus() }
    else if ((e.key === 'Enter' || e.key === ' ') && !d.contains(D.activeElement)) { e.preventDefault(); d.focus({ preventScroll: true }) }
  }, true);
  addEventListener('keyup', e => { if (la()) e.stopImmediatePropagation() }, true);
  addEventListener('focusin', e => { const d = la(); if (d && !d.contains(e.target)) d.focus({ preventScroll: true }) }, true);
  const part = e => {                                       // avec une partie ici : la page de reprise l'emporte, quelle que soit la façon de cliquer ; sinon, un lien ordinaire
    if (e.type === 'auxclick' && e.button !== 1 || venu || !partie() || refus && e.currentTarget.className === 'adr') { if (e.currentTarget.tagName === 'BUTTON' && e.type === 'click') L.href = NEUF + '/'; return }
    e.preventDefault(); fen = window.open(NEUF + '/reprise.html', '_blank');
    if (!fen) { refus = true; la().querySelector('p').textContent = 'Ton navigateur a bloqué la nouvelle page. Autorise-la, puis touche de nouveau le bouton. Tu as un compte en ligne ? Ouvre areneddra.fr et connecte-toi : ta partie t’y attend.' }
  };
  function carte() {
    if (la()) return;
    const s = D.createElement('style'), d = D.createElement('section'), moi = partie(), avant = D.activeElement;
    s.textContent = '#dem{position:fixed;inset:0;z-index:2147483647;box-sizing:border-box;display:flex;overflow:auto;padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));background:radial-gradient(ellipse at 50% 0%,#4a3a7a,#2a1f4d 50%,#120c24);color:#fff6ec;font:500 clamp(15px,2.2vmin,19px)/1.45 Inter,system-ui,sans-serif;text-align:center;user-select:none;-webkit-user-select:none}#dem>div{margin:auto;width:min(620px,100%)}#dem h2{margin:0 0 .25em;font:400 clamp(28px,7vmin,54px)/1.1 Anton,Impact,sans-serif;letter-spacing:.02em;color:#ffd166}#dem p{margin:0 auto .9em;max-width:34em}#dem .oui{display:block;box-sizing:border-box;width:100%;padding:15px 18px;border:1px solid #ffe9b0;border-radius:16px;background:linear-gradient(#ffd97a,#f0a526);color:#2a1606;font:800 clamp(18px,3.4vmin,24px)/1.2 Inter,system-ui,sans-serif;text-decoration:none;cursor:pointer}#dem .adr{display:inline-block;margin:.7em 0 .2em;padding:6px 10px;color:#ffe3a1;font-weight:700;font-size:1.12em;text-underline-offset:4px;user-select:text;-webkit-user-select:text}#dem .non{display:block;min-height:44px;margin:.2em auto 0;padding:8px 16px;border:0;background:none;color:#cfc4ea;font:600 14px/1.2 Inter,system-ui,sans-serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer}#dem a:focus-visible,#dem button:focus-visible{outline:3px solid #fff;outline-offset:3px}';
    d.id = 'dem'; d.tabIndex = -1; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'dem-t');
    d.innerHTML = '<div><h2 id="dem-t">Le jeu passe sur areneddra.fr</h2><p aria-live="polite">L’Arène des Dragons a maintenant sa propre adresse. ' + (moi ? 'Ta partie et ton compte te suivent.' : 'Les nouveautés arrivent là-bas.') + '</p>' + (moi ? '<button type="button" class="oui">Y aller avec ma partie</button>' : '<a class="oui" href="' + NEUF + '/">Jouer sur areneddra.fr</a>') + '<a class="adr" href="' + NEUF + '/">https://areneddra.fr</a><button type="button" class="non">Rester ici pour cette fois</button></div>';
    d.querySelectorAll('.oui,.adr').forEach(a => { a.onclick = part; a.addEventListener('auxclick', part) });
    d.querySelector('.non').onclick = () => { d.remove(); s.remove(); try { sessionStorage.setItem('arene-dem', '1') } catch (e) { } try { if (avant && avant.isConnected) avant.focus({ preventScroll: true }) } catch (e) { } };
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'auxclick', 'wheel'].forEach(k => d.addEventListener(k, e => e.stopPropagation()));
    D.head.appendChild(s); D.body.appendChild(d); window.Demenage.vue = true; d.focus({ preventScroll: true });
  }
  /* le rideau de chargement (preloader.js) attend la réponse, 3 s au plus, puis que le joueur ait choisi : rien ne joue derrière l'annonce.
     Réponse plus tardive, ou jeu déjà parti : l'annonce attend un moment calme à l'accueil, jamais un film ni un combat */
  let attente = false; const limite = performance.now() + 3000;
  window.Demenage = { retient: () => !!la() || attente && performance.now() < limite };
  const rideau = () => { const r = D.getElementById('ad-boot'); return r && !r.classList.contains('out') && !D.querySelector('#fhi,#abyss-opening') };
  const libre = () => D.body.dataset.sc === 'home' && !D.getElementById('ad-boot') && !D.querySelector('video,[role="dialog"],[aria-modal="true"],.ad-aide,#onb-coach');
  function guette() { let vu = 0; const h = setInterval(() => { if (D.hidden) return; vu = libre() ? vu + 1 : 0; if (vu >= 4) { clearInterval(h); carte() } }, 1000) }
  function demande() {
    try { if (sessionStorage.getItem('arene-dem')) return } catch (e) { }
    attente = true;
    fetch(NEUF + '/ouvert.json', { cache: 'no-store', credentials: 'omit' }).then(r => r.ok ? r.json() : null).then(j => { attente = false; if (j && j.ouvert === 1) rideau() ? carte() : guette() }).catch(() => { attente = false });
  }
  if (D.body) demande(); else addEventListener('DOMContentLoaded', demande);
})();
