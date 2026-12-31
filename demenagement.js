/* Arène des Dragons — le jeu a sa propre adresse (areneddra.fr). Sur l'ancienne adresse (page GitHub), une carte propose d'y aller avec sa partie.
   Le navigateur range la partie par adresse : sans ce passage, un joueur sans compte repartirait de zéro.
   L'ancienne page ouvre https://areneddra.fr/reprise.html, qui demande la partie ; elle n'est donnée qu'à cette adresse-là, de page à page, sans passer par un serveur.
   Rien ne s'affiche tant que la nouvelle adresse ne répond pas « ouvert » (ouvert.json). Fichier séparé : le jeu marche sans lui. */
(function () {
  'use strict';
  const D = document, L = location, LOCAL = /^(localhost|127\.0\.0\.1)$/.test(L.hostname), T = new URLSearchParams(L.search).get('demenage');   // ?demenage=http://127.0.0.1:<port> : essai sur le PC
  const NEUF = /\.github\.io$/.test(L.hostname) ? 'https://areneddra.fr' : LOCAL && T && /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(T) ? T : '';
  if (!NEUF || /[?&](c|h2|achat)=/.test(L.search)) return;   // une invitation à jouer n'est jamais interrompue
  const cles = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^(arene-|ad_)/.test(k) && k !== 'arene-dragons-v1-onglet') o[k] = localStorage.getItem(k) } return o };
  let fen = null;
  addEventListener('message', e => {
    if (e.origin !== NEUF || !fen || e.source !== fen) return;
    if (e.data === 'arene:pret') { let o = {}; try { o = cles() } catch (x) { } fen.postMessage({ arene: 'partie', cles: o }, NEUF) }
    if (e.data === 'arene:recu') { const m = D.querySelector('#dem p'); if (m) m.textContent = 'Ta partie est arrivée sur areneddra.fr. Continue là-bas : ce que tu ferais ici ne suivrait plus.' }
  });
  function carte() {
    if (D.getElementById('dem')) return;
    const s = D.createElement('style'), d = D.createElement('section');
    s.textContent = '#dem{box-sizing:border-box;position:fixed;left:50%;bottom:max(16px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9000;width:min(440px,calc(100vw - 24px));padding:14px 16px;border:1px solid #ffd166;border-radius:16px;background:rgba(18,10,38,.96);color:#fff6ec;font:500 14.5px/1.45 Inter,system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.55)}#dem h2{margin:0 0 4px;font:400 20px/1.2 Anton,Impact,sans-serif;color:#ffd166}#dem p{margin:0 0 10px}#dem div{display:flex;gap:8px;flex-wrap:wrap}#dem button{min-height:44px;padding:9px 16px;border-radius:12px;font:700 14.5px/1.2 Inter,system-ui,sans-serif;cursor:pointer;border:1px solid rgba(255,255,255,.3);background:transparent;color:#fff6ec}#dem .oui{flex:1 1 auto;background:linear-gradient(#ffd97a,#f0a526);border-color:#ffe9b0;color:#2a1606}#dem button:focus-visible{outline:3px solid #fff;outline-offset:2px}';
    d.id = 'dem'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Nouvelle adresse du jeu');
    d.innerHTML = '<h2>Le jeu a sa propre adresse</h2><p>Retrouve l’Arène des Dragons sur <b>areneddra.fr</b>. Ta partie et ton compte te suivent.</p><div><button type="button" class="oui">Y aller avec ma partie</button><button type="button" class="non">Plus tard</button></div>';
    d.querySelector('.oui').onclick = () => { fen = window.open(NEUF + '/reprise.html', '_blank'); if (!fen) L.href = NEUF + '/reprise.html' };
    d.querySelector('.non').onclick = () => { d.remove(); try { sessionStorage.setItem('arene-dem', '1') } catch (e) { } };
    D.head.appendChild(s); D.body.appendChild(d);
  }
  const libre = () => D.body.dataset.sc === 'home' && !D.getElementById('ad-boot') && !D.querySelector('video,[role="dialog"],[aria-modal="true"],.ad-aide,#onb-coach');
  function guette() { let vu = 0; const h = setInterval(() => { if (D.hidden) return; vu = libre() ? vu + 1 : 0; if (vu >= 4) { clearInterval(h); carte() } }, 1000) }
  function demande() {
    try { if (sessionStorage.getItem('arene-dem')) return } catch (e) { }
    fetch(NEUF + '/ouvert.json', { cache: 'no-store', credentials: 'omit' }).then(r => r.ok ? r.json() : null).then(j => { if (j && j.ouvert === 1) guette() }).catch(() => { });
  }
  if (D.readyState === 'complete') setTimeout(demande, 3000); else addEventListener('load', () => setTimeout(demande, 3000));
})();
