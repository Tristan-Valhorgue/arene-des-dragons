/* Arène des Dragons — Récompense d'or & animation cérémonielle de passage de niveau de compte.
   Module autonome : ne modifie pas compte.js.
   À chaque niveau de compte franchi :
   - Donne de l'or qui scale avec le niveau (500 + 150 * niv, ×2 tous les 5 niveaux !)
   - Déclenche une animation légère 100 % CSS GPU (0 canvas 2D supplémentaire, 0 backdrop-filter
     sur mobile, 0 fuite de requestAnimationFrame) pour rester ultra-fluide sur téléphone. */
(function () {
  'use strict';
  let _ = null, installed = false;
  let activeNivClose = null, activeExpClose = null, nivTimer = 0;

  const goldForLevel = l => {
    const base = 500 + (l | 0) * 150;
    return (l % 5 === 0) ? base * 2 : base;
  };

  const CSS = `
.niv-ov{position:fixed;inset:0;z-index:1800;display:grid;place-items:center;padding:16px;background:radial-gradient(ellipse at 50% 45%,rgba(46,24,86,.92),rgba(8,4,18,.95));cursor:pointer;animation:nivFadeIn .28s ease-out;overflow:hidden}
.niv-ov.out{opacity:0;transition:opacity .38s ease;pointer-events:none}
.niv-glow{position:absolute;left:50%;top:50%;width:min(76vmin,540px);height:min(76vmin,540px);transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle,rgba(255,209,102,.32) 0%,rgba(199,125,255,.14) 44%,transparent 72%);pointer-events:none;z-index:0}
.niv-sparks{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:1}
.niv-pt{position:absolute;left:50%;top:50%;border-radius:50%;will-change:transform,opacity;animation:nivBurst var(--d,1.3s) cubic-bezier(.16,.84,.3,1) var(--dl,0s) forwards}
.niv-pt.coin{width:14px;height:14px;background:radial-gradient(circle at 32% 28%,#fff6c4,#ffd166 55%,#b86b00 100%);box-shadow:0 0 8px rgba(255,209,102,.7)}
.niv-pt.dot{width:7px;height:7px;background:var(--c,#fff4bd);box-shadow:0 0 8px var(--c,#fff4bd)}
@keyframes nivBurst{0%{transform:translate(-50%,-50%) scale(.4);opacity:1}70%{opacity:1}100%{transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) scale(.9);opacity:0}}
.niv-card{position:relative;z-index:2;width:min(460px,92vw);padding:26px 24px 22px;border-radius:24px;text-align:center;background:linear-gradient(165deg,rgba(46,28,92,.98),rgba(18,10,40,.99));border:2px solid rgba(255,214,102,.85);box-shadow:0 22px 54px rgba(0,0,0,.72),0 0 42px rgba(255,195,70,.3),inset 0 1px 0 rgba(255,255,255,.28);animation:nivPop .48s cubic-bezier(.18,1.28,.32,1)}
.niv-tag{display:inline-block;padding:4px 14px;border-radius:99px;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#1c1004;background:linear-gradient(90deg,#ffe28a,#ffae34);box-shadow:0 4px 14px rgba(255,195,70,.4);margin-bottom:10px}
.niv-badge{position:relative;width:112px;height:112px;margin:4px auto 12px;display:grid;place-items:center;border-radius:50%;background:radial-gradient(circle at 35% 28%,#fff4bd,#ffd166 48%,#c47a12 100%);box-shadow:0 0 0 4px rgba(255,230,150,.45),0 0 32px rgba(255,209,102,.7),inset 0 -6px 14px rgba(90,42,0,.45);animation:nivBadge 1.8s ease-in-out infinite}
.niv-badge::before{content:"";position:absolute;inset:-9px;border-radius:50%;border:2px dashed rgba(255,220,120,.65);animation:nivSpinBadge 12s linear infinite}
.niv-badge small{display:block;font-size:11px;font-weight:800;letter-spacing:.08em;color:#4a2600;text-transform:uppercase;line-height:1.1;margin-bottom:0}
.niv-badge b{display:block;font:400 48px/1 Anton,Impact,sans-serif;color:#1d0d00;text-shadow:0 2px 0 rgba(255,245,200,.7)}
.niv-ttl{margin:0 0 4px;font:400 clamp(26px,5vw,36px)/1.05 Anton,Impact,sans-serif;color:#ffd166;text-shadow:0 3px 0 #1c0308,0 0 20px rgba(255,209,102,.4)}
.niv-sub{margin:0 0 16px;font-size:13.5px;color:#d9d0f2}
.niv-rews{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-bottom:14px}
.niv-rew{flex:1 1 115px;padding:11px 12px;border-radius:14px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16);opacity:0;transform:translateY(12px) scale(.92);animation:nivRewIn .4s ease-out forwards}
.niv-rew.gold{border-color:rgba(255,209,102,.7);background:linear-gradient(160deg,rgba(255,209,102,.2),rgba(255,159,67,.08))}
.niv-rew.gem{border-color:rgba(91,180,255,.55);background:linear-gradient(160deg,rgba(91,180,255,.16),rgba(91,149,255,.06))}
.niv-rew.cof{border-color:rgba(199,125,255,.65);background:linear-gradient(160deg,rgba(199,125,255,.2),rgba(130,70,220,.08))}
.niv-rew .ico{display:flex;justify-content:center;margin-bottom:6px}
.niv-rew .ico img,.exsim-it .ei img{width:40px;height:40px;border-radius:10px;object-fit:cover;box-shadow:0 3px 10px rgba(0,0,0,.55),0 0 0 1.5px rgba(255,216,130,.45)}
.niv-rew b{display:block;font-size:17px;font-weight:800;color:#fff}
.niv-rew.gold b{color:#ffe082}
.niv-rew small{display:block;font-size:11.5px;color:#cfc5ec}
.niv-hint{font-size:12px;color:rgba(255,255,255,.62);margin:0}
@keyframes nivFadeIn{from{opacity:0}to{opacity:1}}
@keyframes nivPop{0%{opacity:0;transform:scale(.62) translateY(22px)}100%{opacity:1;transform:none}}
@keyframes nivSpinBadge{to{transform:rotate(360deg)}}
@keyframes nivBadge{0%,100%{transform:scale(1)}50%{transform:scale(1.05)}}
@keyframes nivRewIn{to{opacity:1;transform:none}}
@media (max-height:460px){
  .niv-card{padding:14px 16px 12px;border-radius:18px}
  .niv-badge{width:76px;height:76px;margin:2px auto 6px}
  .niv-badge b{font-size:34px}
  .niv-sub{margin-bottom:10px;font-size:12.5px}
  .niv-rew{padding:7px 9px}
}
html.rot .niv-ov{padding:6px}
html.rot .niv-card{width:min(460px,calc(var(--vw)*92));max-height:calc(var(--zh) - 12px);overflow:auto;box-sizing:border-box;padding:14px 16px 12px;border-radius:18px}
html.rot .niv-badge{width:76px;height:76px;margin:2px auto 6px}
html.rot .niv-badge b{font-size:34px}
html.rot .niv-sub{margin-bottom:10px;font-size:12.5px}
html.rot .niv-rew{padding:7px 9px}
`;

  function ensureCss() {
    if (!document.getElementById('niv-rew-css')) {
      const st = document.createElement('style');
      st.id = 'niv-rew-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
  }

  function sparksHtml(count, palette) {
    let h = '';
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 110 + Math.random() * 170;
      const dx = Math.round(Math.cos(ang) * dist);
      const dy = Math.round(Math.sin(ang) * dist - 20);
      const dur = (0.95 + Math.random() * 0.65).toFixed(2);
      const dl = (Math.random() * 0.16).toFixed(2);
      const isCoin = i % 2 === 0;
      const col = palette[i % palette.length];
      h += `<i class="niv-pt ${isCoin ? 'coin' : 'dot'}" style="--dx:${dx}px;--dy:${dy}px;--d:${dur}s;--dl:${dl}s;--c:${col}"></i>`;
    }
    return h;
  }

  function playAnimation(fromLvl, toLvl, gold, gems, chests) {
    ensureCss();
    // Ferme proprement toute animation précédente (zéro timer / RAF orphelin !)
    if (activeNivClose) { try { activeNivClose(true); } catch (e) { } activeNivClose = null; }
    document.querySelectorAll('.cniv').forEach(el => el.remove());
    document.querySelectorAll('.niv-ov').forEach(el => el.remove());

    const isPalier = chests > 0 || (toLvl % 5 === 0);
    const ov = document.createElement('div');
    ov.className = 'niv-ov';
    ov.innerHTML = `
      <div class="niv-glow"></div>
      <div class="niv-sparks">${sparksHtml(18, ['#ffd166', '#fff4bd', '#c77dff'])}</div>
      <div class="niv-card">
        <span class="niv-tag">${isPalier ? '★ PALIER DE COMPTE ★' : '✦ NIVEAU SUPÉRIEUR ✦'}</span>
        <div class="niv-badge"><div><small>NIV.</small><b id="nivNum">${fromLvl}</b></div></div>
        <h2 class="niv-ttl">Niveau ${toLvl} atteint !</h2>
        <p class="niv-sub">${isPalier ? 'Bonus de palier ×2 or débloqué !' : 'Ta puissance de dresseur grandit.'}</p>
        <div class="niv-rews">
          <div class="niv-rew gold" style="animation-delay:.14s">
            <span class="ico"><img src="img/icons/res_gold.webp?v=296" alt=""></span>
            <b id="nivGold">+0</b>
            <small>Pièces d’or</small>
          </div>
          ${gems > 0 ? `<div class="niv-rew gem" style="animation-delay:.24s">
            <span class="ico"><img src="img/icons/res_gem.webp?v=296" alt=""></span>
            <b>+${gems}</b>
            <small>Gemmes</small>
          </div>` : ''}
          ${chests > 0 ? `<div class="niv-rew cof" style="animation-delay:.34s">
            <span class="ico"><img src="img/icons/sh_chest_argent.webp?v=296" alt=""></span>
            <b>+${chests}</b>
            <small>Coffre${chests > 1 ? 's' : ''} d’argent</small>
          </div>` : ''}
        </div>
        <p class="niv-hint">Touche n’importe où pour continuer</p>
      </div>
    `;
    document.body.appendChild(ov);

    const numEl = ov.querySelector('#nivNum');
    const goldEl = ov.querySelector('#nivGold');
    const t0 = performance.now();
    let raf = 0, alive = true, autoT = 0, sfxT = 0;

    // Compteur léger uniquement sur 900 ms puis s'arrête complètement (0 charge continue)
    function tick(now) {
      if (!alive) return;
      const el = now - t0;
      const p = Math.min(1, el / 850);
      const ease = 1 - Math.pow(1 - p, 3);
      if (goldEl) goldEl.textContent = '+' + Math.round(gold * ease).toLocaleString('fr-FR');
      if (numEl && el >= 240) numEl.textContent = toLvl;
      if (p < 1) raf = requestAnimationFrame(tick);
      else { raf = 0; if (numEl) numEl.textContent = toLvl; }
    }
    raf = requestAnimationFrame(tick);

    try {
      const sfx = _('sfx');
      if (window.SonMoment && SonMoment.joue('compte', { palier: isPalier, coffre: chests > 0, sur: 1 })) { /* v356 */ }
      else if (sfx) {
        sfx('lvl');
        sfxT = setTimeout(() => { try { if (alive) sfx('chest'); } catch (e) { } }, 220);
      }
    } catch (e) { }

    const close = immediate => {
      if (!alive) return;
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      clearTimeout(autoT);
      clearTimeout(sfxT);
      if (activeNivClose === close) activeNivClose = null;
      if (immediate) { ov.remove(); return; }
      ov.classList.add('out');
      setTimeout(() => ov.remove(), 390);
    };
    activeNivClose = close;
    ov.addEventListener('click', () => { if (window.SonMoment) SonMoment.tais('compte', 700); close(false); });
    autoT = setTimeout(() => close(false), 4500);
  }

  let pendingSave = false;
  function checkLevelUp(prevLvl) {
    try {
      const SV = _('SV');
      if (!SV || !window.Compte || !Compte.niveau) return;
      const nowLvl = Math.max(SV.cn | 0, Compte.niveau(SV.cx || 0).n);
      if (SV.cnGold == null) SV.cnGold = prevLvl || 1;
      const from = Math.max(prevLvl || 1, SV.cnGold | 0);
      if (nowLvl <= from) return;

      let gold = 0, gems = 0, chests = 0;
      for (let l = from + 1; l <= nowLvl; l++) {
        gold += goldForLevel(l);
        gems += 10; // aligné sur compte.js (recompense = 10 gemmes / niveau)
        if (l % 5 === 0) chests += 1;
      }
      SV.gold = (SV.gold | 0) + gold;
      SV.cnGold = nowLvl;

      // Ne JAMAIS forcer un render() synchrone au milieu de checkEnd() ou Quetes.etat() :
      // on sauvegarde proprement après le tour courant et on joue l'animation juste ensuite.
      if (!pendingSave) {
        pendingSave = true;
        setTimeout(() => {
          pendingSave = false;
          try { _('save')(); } catch (e) { }
        }, 60);
      }
      clearTimeout(nivTimer);
      nivTimer = setTimeout(() => playAnimation(from, nowLvl, gold, gems, chests), 420);
    } catch (e) { console.warn('NiveauRecompense', e); }
  }

  function init(ev) {
    _ = ev;
    if (installed) return;
    installed = true;
    try {
      const SV = _('SV');
      if (SV && SV.cnGold == null && window.Compte && Compte.niveau) {
        SV.cnGold = Math.max(SV.cn | 0, Compte.niveau(SV.cx || 0).n);
      }
    } catch (e) { }

    if (window.Compte) {
      ['combat', 'quete'].forEach(fnName => {
        const orig = Compte[fnName];
        if (typeof orig !== 'function') return;
        Compte[fnName] = function () {
          let before = 1;
          try { const SV = _('SV'); before = Math.max(SV.cn | 0, Compte.niveau(SV.cx || 0).n); } catch (e) { }
          const res = orig.apply(this, arguments);
          checkLevelUp(before);
          return res;
        };
      });
    }
  }

  const EXP_CSS = `
.exsim-ov{position:fixed;inset:0;z-index:1850;display:grid;place-items:center;padding:16px;background:radial-gradient(ellipse at 50% 42%,rgba(16,52,88,.93),rgba(8,5,18,.96));cursor:pointer;animation:nivFadeIn .26s ease-out;overflow:hidden}
.exsim-ov.out{opacity:0;transition:opacity .36s ease;pointer-events:none}
.exsim-card{position:relative;z-index:2;width:min(540px,94vw);max-height:90vh;overflow:auto;padding:24px 24px 20px;border-radius:24px;text-align:center;background:linear-gradient(165deg,rgba(22,36,74,.98),rgba(12,10,32,.99));border:2px solid rgba(110,225,255,.72);box-shadow:0 22px 54px rgba(0,0,0,.72),0 0 42px rgba(79,216,255,.24),inset 0 1px 0 rgba(255,255,255,.22);animation:nivPop .46s cubic-bezier(.18,1.25,.32,1);cursor:default}
html.rot .exsim-card{width:min(540px,calc(var(--vw)*94));max-height:calc(var(--zh)*.94);padding:12px 20px}html.rot .exsim-tag{margin-bottom:6px}html.rot .exsim-sub{margin-bottom:8px}html.rot .exsim-track{margin-bottom:10px}html.rot .exsim-grid{margin-bottom:10px}
.exsim-tag{display:inline-block;padding:4px 14px;border-radius:99px;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#061a2b;background:linear-gradient(90deg,#9be8ff,#ffd166);margin-bottom:10px}
.exsim-card h2{margin:0 0 4px;font:400 clamp(24px,4.5vw,34px)/1.05 Anton,Impact,sans-serif;color:#fff;text-shadow:0 3px 0 #091426}
.exsim-sub{margin:0 0 14px;font-size:13.5px;color:#b8d7f5}
.exsim-track{display:flex;justify-content:center;gap:6px;margin:0 auto 16px;flex-wrap:wrap}
.exsim-nd{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font:800 12px Inter,sans-serif;background:rgba(255,255,255,.08);border:1.5px solid rgba(255,255,255,.18);color:rgba(255,255,255,.45);transition:transform .28s,background .28s,border-color .28s,color .28s}
.exsim-nd.done{background:rgba(56,229,140,.22);border-color:#38e58c;color:#9ef7c4}
.exsim-nd.lit{background:linear-gradient(135deg,#ffe28a,#ffae34);border-color:#fff5c2;color:#1c1004;transform:scale(1.16);box-shadow:0 0 14px rgba(255,209,102,.7)}
.exsim-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(132px,1fr));gap:10px;margin-bottom:16px}
.exsim-it{padding:12px 10px;border-radius:15px;background:rgba(255,255,255,.07);border:1.5px solid rgba(255,255,255,.14);opacity:0;transform:translateY(14px) scale(.92);animation:nivRewIn .38s ease-out forwards}
.exsim-it.pearl{border-color:rgba(120,230,255,.6);background:linear-gradient(160deg,rgba(79,216,255,.2),rgba(30,90,160,.1))}
.exsim-it.gold{border-color:rgba(255,209,102,.65);background:linear-gradient(160deg,rgba(255,209,102,.2),rgba(180,100,20,.1))}
.exsim-it.steel{border-color:rgba(148,163,184,.55);background:linear-gradient(160deg,rgba(148,163,184,.18),rgba(51,65,85,.12))}
.exsim-it.boss{border-color:rgba(255,209,102,.9);background:linear-gradient(160deg,rgba(255,195,70,.3),rgba(199,125,255,.16));box-shadow:0 0 18px rgba(255,209,102,.25)}
.exsim-it .ei{display:flex;justify-content:center;margin-bottom:6px}
.exsim-it b{display:block;font-size:18px;font-weight:800;color:#fff}
.exsim-it.gold b{color:#ffe28a}.exsim-it.pearl b{color:#9beeff}
.exsim-it small{display:block;font-size:11.5px;color:#cbd5e1;margin-top:2px}
.exsim-btn{margin-top:4px;min-width:190px}
@media(max-height:820px){html:not(.short):not(.rot):not(.w759) .exsim-card{width:min(700px,94vw)}}html.short:not(.rot) .exsim-card{width:min(760px,94vw);max-height:94vh;padding:12px 18px}html.rot .exsim-card{width:min(760px,calc(var(--vw)*94))}html.short .exsim-tag{margin-bottom:5px}html.short .exsim-sub{margin-bottom:6px}html.short .exsim-track{margin-bottom:8px}html.short .exsim-nd{width:25px;height:25px}html.short .exsim-grid{grid-template-columns:repeat(auto-fit,minmax(66px,1fr));gap:6px;margin-bottom:7px}html.short .exsim-it{padding:6px 3px}html.short .exsim-btn{position:sticky;bottom:0;z-index:3;margin-top:0;padding-top:0;padding-bottom:0;height:44px}
`;

  function showExpSim(tot) {
    ensureCss();
    if (!document.getElementById('exsim-css')) {
      const st = document.createElement('style');
      st.id = 'exsim-css';
      st.textContent = EXP_CSS;
      document.head.appendChild(st);
    }
    if (activeExpClose) { try { activeExpClose(true); } catch (e) { } activeExpClose = null; }
    document.querySelectorAll('.exsim-ov').forEach(el => el.remove());

    const from = Math.max(0, (tot.fromNode | 0));
    const to = Math.min(10, from + (tot.steps | 0));
    const exIco = p => `<img src="${p}" alt="" draggable="false">`;
    const items = [];
    if (tot.pearl) items.push({ cls: 'pearl', ico: exIco('img/icons/res_pearl.webp?v=296'), id: 'exPearl', val: tot.pearl, lbl: 'Perles' });
    if (tot.gold) items.push({ cls: 'gold', ico: exIco('img/icons/res_gold.webp?v=296'), id: 'exGold', val: tot.gold, lbl: 'Pièces d’or' });
    if (tot.steel) items.push({ cls: 'steel', ico: exIco('img/icons/res_steel.webp?v=296'), id: 'exSteel', val: tot.steel, lbl: 'Acier' });
    if (tot.frN) items.push({ cls: '', ico: exIco('img/icons/sh_frag_0.webp?v=296'), val: tot.frN, lbl: 'Fragments' });
    if (tot.relCote) items.push({ cls: 'pearl', ico: exIco('img/icons/res_rel_cote.webp?v=296'), val: tot.relCote, lbl: tot.relCote > 1 ? 'Reliques' : 'Relique' });
    if (tot.gears) items.push({ cls: '', ico: exIco('img/icons/gear_ecailles.webp?v=296'), val: tot.gears, lbl: tot.gears > 1 ? 'Modules' : 'Module' });
    if (tot.rgN) items.push({ cls: '', ico: exIco('img/icons/sh_forge_caisse.webp?v=296'), val: tot.rgN, lbl: tot.rgN > 1 ? 'Morceaux' : 'Morceau' });
    if (tot.chest) items.push({ cls: 'boss', ico: exIco('img/icons/sh_chest_or.webp?v=296'), val: tot.chest, lbl: 'Coffre d’or !' });

    const trackHtml = Array.from({ length: 10 }, (_, i) =>
      `<span class="exsim-nd${i < from ? ' done' : ''}" data-nd="${i}">${i === 9 ? '<i class="pic pic-cou"></i>' : (i + 1)}</span>`
    ).join('');

    const ov = document.createElement('div');
    ov.className = 'exsim-ov';
    ov.innerHTML = `
      <div class="niv-glow"></div>
      <div class="niv-sparks">${sparksHtml(16, ['#ffd166', '#7ee8ff', '#ffffff'])}</div>
      <div class="exsim-card">
        <span class="exsim-tag">${tot.chest ? '★ EXPÉDITION TERMINÉE ★' : 'SIMULATION D’EXPÉDITION'}${tot.pal ? ' · PALIER ' + tot.pal : ''}</span>
        <h2>${tot.steps} étape${tot.steps > 1 ? 's' : ''} simulée${tot.steps > 1 ? 's' : ''} !</h2>
        <p class="exsim-sub">${tot.chest ? 'Sarn est vaincu ! Ses chasseurs ne pilleront plus les nids. Voici tout ton butin de la Côte des Naufrageurs.' : from + 1 === to ? `Étape ${to} validée instantanément.` : `Étapes ${from + 1} à ${to} validées instantanément.`}</p>
        <div class="exsim-track">${trackHtml}</div>
        <div class="exsim-grid">
          ${items.map((it, idx) => `<div class="exsim-it ${it.cls}" style="animation-delay:${(0.12 + idx * 0.08).toFixed(2)}s">
            <span class="ei">${it.ico}</span>
            <b${it.id ? ` id="${it.id}"` : ''}>+${it.id ? '0' : it.val.toLocaleString('fr-FR')}</b>
            <small>${it.lbl}</small>
          </div>`).join('')}
        </div>
        <button type="button" class="btn big exsim-btn" id="exSimOk">Récupérer le butin</button>
      </div>
    `;
    document.body.appendChild(ov);

    const timers = [];
    for (let i = from; i < to; i++) {
      timers.push(setTimeout(() => {
        const nd = ov.querySelector(`.exsim-nd[data-nd="${i}"]`);
        if (nd) nd.classList.add('lit');
      }, 120 + (i - from) * 90));
    }

    const pEl = ov.querySelector('#exPearl'), gEl = ov.querySelector('#exGold'), sEl = ov.querySelector('#exSteel');
    const t0 = performance.now();
    let raf = 0, alive = true;
    function tick(now) {
      if (!alive) return;
      const p = Math.min(1, (now - t0) / 850);
      const ease = 1 - Math.pow(1 - p, 3);
      if (pEl) pEl.textContent = '+' + Math.round((tot.pearl || 0) * ease).toLocaleString('fr-FR');
      if (gEl) gEl.textContent = '+' + Math.round((tot.gold || 0) * ease).toLocaleString('fr-FR');
      if (sEl) sEl.textContent = '+' + Math.round((tot.steel || 0) * ease).toLocaleString('fr-FR');
      if (p < 1) raf = requestAnimationFrame(tick);
      else raf = 0;
    }
    raf = requestAnimationFrame(tick);

    try {
      const sfx = _('sfx');
      if (sfx) {
        sfx('chest');
        if (tot.chest) timers.push(setTimeout(() => { try { if (alive) sfx('lvl'); } catch (e) { } }, 260));
      }
    } catch (e) { }

    const close = immediate => {
      if (!alive) return;
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      if (activeExpClose === close) activeExpClose = null;
      if (immediate) { ov.remove(); return; }
      ov.classList.add('out');
      setTimeout(() => ov.remove(), 380);
    };
    activeExpClose = close;
    ov.querySelector('#exSimOk').addEventListener('click', () => close(false));
    ov.addEventListener('click', e => { if (e.target === ov) close(false); });
  }

  window.ExpSimFX = { show: showExpSim };

  window.NiveauRecompense = {
    init,
    goldForLevel,
    test: (lvl = 52) => playAnimation(lvl - 1, lvl, goldForLevel(lvl), 10, lvl % 5 === 0 ? 1 : 0)
  };
})();
