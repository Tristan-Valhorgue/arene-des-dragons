/* Arène des Dragons — Récompense d'or & animation cérémonielle de passage de niveau de compte.
   Module autonome : ne modifie pas compte.js.
   À chaque niveau de compte franchi :
   - Donne de l'or qui scale avec le niveau (500 + 150 * niv, ×2 tous les 5 niveaux !)
   - Déclenche une belle animation plein écran avec rayons dorés, fontaine de pièces sur canvas et récap des récompenses. */
(function () {
  'use strict';
  let _ = null, installed = false;

  const goldForLevel = l => {
    const base = 500 + (l | 0) * 150;
    return (l % 5 === 0) ? base * 2 : base;
  };

  const CSS = `
.niv-ov{position:fixed;inset:0;z-index:1800;display:grid;place-items:center;padding:16px;background:radial-gradient(ellipse at 50% 45%,rgba(52,28,96,.82),rgba(8,4,18,.9));backdrop-filter:blur(6px);cursor:pointer;animation:nivFadeIn .32s ease-out}
.niv-ov.out{opacity:0;transition:opacity .45s ease;pointer-events:none}
.niv-cv{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0}
.niv-rays{position:fixed;left:50%;top:50%;width:min(130vmax,1100px);height:min(130vmax,1100px);transform:translate(-50%,-50%);background:repeating-conic-gradient(from 0deg,rgba(255,209,102,.16) 0deg 10deg,transparent 10deg 24deg);mask-image:radial-gradient(circle,rgba(0,0,0,.95) 0%,transparent 65%);-webkit-mask-image:radial-gradient(circle,rgba(0,0,0,.95) 0%,transparent 65%);pointer-events:none;animation:nivSpin 18s linear infinite;z-index:0}
.niv-card{position:relative;z-index:2;width:min(460px,92vw);padding:26px 24px 22px;border-radius:24px;text-align:center;background:linear-gradient(165deg,rgba(46,28,92,.96),rgba(18,10,40,.98));border:2px solid rgba(255,214,102,.85);box-shadow:0 24px 70px rgba(0,0,0,.7),0 0 60px rgba(255,195,70,.35),inset 0 1px 0 rgba(255,255,255,.28);animation:nivPop .58s cubic-bezier(.18,1.32,.32,1)}
.niv-tag{display:inline-block;padding:4px 14px;border-radius:99px;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#1c1004;background:linear-gradient(90deg,#ffe28a,#ffae34);box-shadow:0 4px 14px rgba(255,195,70,.4);margin-bottom:10px}
.niv-badge{position:relative;width:116px;height:116px;margin:4px auto 12px;display:grid;place-items:center;border-radius:50%;background:radial-gradient(circle at 35% 28%,#fff4bd,#ffd166 48%,#c47a12 100%);box-shadow:0 0 0 4px rgba(255,230,150,.45),0 0 38px rgba(255,209,102,.75),inset 0 -6px 14px rgba(90,42,0,.45);animation:nivBadge 1.8s ease-in-out infinite}
.niv-badge::before{content:"";position:absolute;inset:-9px;border-radius:50%;border:2px dashed rgba(255,220,120,.65);animation:nivSpin 12s linear infinite}
.niv-badge small{display:block;font-size:11px;font-weight:800;letter-spacing:.08em;color:#4a2600;text-transform:uppercase;margin-bottom:-6px}
.niv-badge b{display:block;font:400 50px/1 Anton,Impact,sans-serif;color:#1d0d00;text-shadow:0 2px 0 rgba(255,245,200,.7)}
.niv-ttl{margin:0 0 4px;font:400 clamp(26px,5vw,36px)/1.05 Anton,Impact,sans-serif;color:#ffd166;text-shadow:0 3px 0 #1c0308,0 0 22px rgba(255,209,102,.45)}
.niv-sub{margin:0 0 16px;font-size:13.5px;color:#d9d0f2}
.niv-rews{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-bottom:14px}
.niv-rew{flex:1 1 115px;padding:11px 12px;border-radius:14px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16);opacity:0;transform:translateY(12px) scale(.92);animation:nivRewIn .42s ease-out forwards}
.niv-rew.gold{border-color:rgba(255,209,102,.7);background:linear-gradient(160deg,rgba(255,209,102,.2),rgba(255,159,67,.08));box-shadow:0 0 18px rgba(255,209,102,.18)}
.niv-rew.gem{border-color:rgba(91,180,255,.55);background:linear-gradient(160deg,rgba(91,180,255,.16),rgba(91,149,255,.06))}
.niv-rew.chest{border-color:rgba(199,125,255,.65);background:linear-gradient(160deg,rgba(199,125,255,.2),rgba(130,70,220,.08))}
.niv-rew .ico{font-size:24px;line-height:1;display:block;margin-bottom:4px}
.niv-rew b{display:block;font-size:17px;font-weight:800;color:#fff}
.niv-rew.gold b{color:#ffe082}
.niv-rew small{display:block;font-size:11.5px;color:#cfc5ec}
.niv-hint{font-size:12px;color:rgba(255,255,255,.6);margin:0}
@keyframes nivFadeIn{from{opacity:0}to{opacity:1}}
@keyframes nivPop{0%{opacity:0;transform:scale(.55) translateY(28px)}100%{opacity:1;transform:none}}
@keyframes nivSpin{to{transform:translate(-50%,-50%) rotate(360deg)}}
@keyframes nivBadge{0%,100%{transform:scale(1)}50%{transform:scale(1.05)}}
@keyframes nivRewIn{to{opacity:1;transform:none}}
`;

  function ensureCss() {
    if (!document.getElementById('niv-rew-css')) {
      const st = document.createElement('style');
      st.id = 'niv-rew-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
  }

  function playAnimation(fromLvl, toLvl, gold, gems, chests) {
    ensureCss();
    // Supprimer le petit bandeau basique .cniv de compte.js pour éviter un doublon
    document.querySelectorAll('.cniv').forEach(el => el.remove());
    document.querySelectorAll('.niv-ov').forEach(el => el.remove());

    const isPalier = chests > 0 || (toLvl % 5 === 0);
    const ov = document.createElement('div');
    ov.className = 'niv-ov';
    ov.innerHTML = `
      <div class="niv-rays"></div>
      <canvas class="niv-cv"></canvas>
      <div class="niv-card">
        <span class="niv-tag">${isPalier ? '★ PALIER DE COMPTE ★' : '✦ NIVEAU SUPÉRIEUR ✦'}</span>
        <div class="niv-badge"><div><small>NIV.</small><b id="nivNum">${fromLvl}</b></div></div>
        <h2 class="niv-ttl">Niveau ${toLvl} atteint !</h2>
        <p class="niv-sub">${isPalier ? 'Bonus de palier ×2 or débloqué !' : 'Ta puissance de dresseur grandit.'}</p>
        <div class="niv-rews">
          <div class="niv-rew gold" style="animation-delay:.16s">
            <span class="ico">🪙</span>
            <b id="nivGold">+0</b>
            <small>Pièces d’or</small>
          </div>
          ${gems > 0 ? `<div class="niv-rew gem" style="animation-delay:.28s">
            <span class="ico">💎</span>
            <b>+${gems}</b>
            <small>Gemmes</small>
          </div>` : ''}
          ${chests > 0 ? `<div class="niv-rew chest" style="animation-delay:.40s">
            <span class="ico">🎁</span>
            <b>+${chests}</b>
            <small>Coffre${chests > 1 ? 's' : ''} d’argent</small>
          </div>` : ''}
        </div>
        <p class="niv-hint">Clique n’importe où pour continuer</p>
      </div>
    `;
    document.body.appendChild(ov);

    // Compteur animé du niveau + de l'or
    const numEl = ov.querySelector('#nivNum');
    const goldEl = ov.querySelector('#nivGold');
    const t0 = performance.now();

    // Fontaine de pièces d'or & étincelles sur canvas
    const cv = ov.querySelector('.niv-cv');
    const ctx = cv.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => { cv.width = window.innerWidth * dpr; cv.height = window.innerHeight * dpr; };
    resize();

    const parts = [];
    const W = () => cv.width / dpr, H = () => cv.height / dpr;
    const cx0 = W() / 2, cy0 = H() / 2;
    for (let i = 0; i < 46; i++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const spd = 220 + Math.random() * 420;
      const isCoin = i < 28;
      parts.push({
        x: cx0 + (Math.random() - 0.5) * 60,
        y: cy0 + (Math.random() - 0.5) * 40,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        r: isCoin ? (7 + Math.random() * 6) : (2.5 + Math.random() * 3),
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 10,
        coin: isCoin,
        col: isCoin ? '#ffd166' : (i % 2 ? '#fff4bd' : '#c77dff'),
        a: 1
      });
    }

    let raf = 0, alive = true, last = t0;
    function frame(now) {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const el = now - t0;

      // Compteur or & niveau
      const pGold = Math.min(1, el / 900);
      const ease = 1 - Math.pow(1 - pGold, 3);
      if (goldEl) goldEl.textContent = '+' + Math.round(gold * ease).toLocaleString('fr-FR');
      if (numEl) numEl.textContent = el < 280 ? fromLvl : toLvl;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, W(), H());
      for (const p of parts) {
        p.vy += (p.coin ? 680 : 240) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (el > 2800) p.a = Math.max(0, p.a - dt * 1.1);
        if (p.a <= 0) continue;
        ctx.save();
        ctx.globalAlpha = p.a;
        ctx.translate(p.x, p.y);
        if (p.coin) {
          const sx = Math.cos(p.rot);
          ctx.scale(Math.max(0.18, Math.abs(sx)), 1);
          ctx.beginPath();
          ctx.arc(0, 0, p.r, 0, Math.PI * 2);
          ctx.fillStyle = '#ffd166';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#b86b00';
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(-p.r * 0.25, -p.r * 0.25, p.r * 0.28, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.fill();
        } else {
          ctx.fillStyle = p.col;
          ctx.beginPath();
          ctx.arc(0, 0, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    try { const sfx = _('sfx'); sfx('lvl'); setTimeout(() => { try { sfx('chest'); } catch (e) { } }, 220); } catch (e) { }

    const close = () => {
      if (!alive) return;
      alive = false;
      cancelAnimationFrame(raf);
      ov.classList.add('out');
      setTimeout(() => ov.remove(), 460);
    };
    ov.addEventListener('click', close);
    setTimeout(close, 4800);
  }

  function checkLevelUp(prevLvl) {
    try {
      const SV = _('SV');
      if (!SV || !window.Compte || !Compte.niveau) return;
      const nowLvl = Math.max(SV.cn | 0, Compte.niveau(SV.cx || 0).n);
      if (SV.cnGold == null) { SV.cnGold = Math.max(prevLvl || 1, nowLvl); return; }
      const from = Math.max(prevLvl || 1, SV.cnGold | 0);
      if (nowLvl <= from) return;

      let gold = 0, gems = 0, chests = 0;
      for (let l = from + 1; l <= nowLvl; l++) {
        gold += goldForLevel(l);
        gems += 10;
        if (l % 5 === 0) chests += 1;
      }
      SV.gold = (SV.gold | 0) + gold;
      SV.cnGold = nowLvl;
      try { _('save')(); _('render')(); } catch (e) { }
      setTimeout(() => playAnimation(from, nowLvl, gold, gems, chests), 360);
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

  window.NiveauRecompense = {
    init,
    goldForLevel,
    test: (lvl = 52) => playAnimation(lvl - 1, lvl, goldForLevel(lvl), 10, lvl % 5 === 0 ? 1 : 0)
  };
})();
