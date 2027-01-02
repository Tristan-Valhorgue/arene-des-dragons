/* Arène des Dragons — Cérémonie cinématique 3D de déblocage d'un nouveau dragon (window.DeblocDragon).
   Se déclenche automatiquement à chaque nouveau dragon débloqué (coffre simple, Ouvrir tous, éclats, boutique).
   v336 : la carte est précédée du film de libération de CE dragon (img/deblocages/<id>.mp4, 5 s, muet), seulement au premier déblocage ;
   il se revoit depuis la fiche. Lecteur commun : FilmMoment.joue (films_moments.js). Sans film (économie de données, animations réduites,
   ligne trop lente, fichier absent) la carte s'affiche seule, comme avant. */
(function () {
  'use strict';

  let EV = null;
  const J = n => { try { return EV ? EV(n) : null; } catch (e) { return null; } };

  const Q = [];
  let busy = false;
  let deferred = false;
  let autoTimer = 0;
  let cssInjected = false;

  const ddEl = k => `<img class="rpg-ic xs" src="img/icons/el_${k}.webp?v=296" alt="" draggable="false">`;
  const EL_CFG = {
    feu:     { col: '#ff6b35', col2: '#ffd166', icon: ddEl('feu'), style: 'ember' },
    eau:     { col: '#38bdf8', col2: '#bae6fd', icon: ddEl('eau'), style: 'crystal' },
    nature:  { col: '#4ade80', col2: '#bef264', icon: ddEl('nature'), style: 'petal' },
    lumiere: { col: '#fbbf24', col2: '#fef08a', icon: ddEl('lumiere'), style: 'star' },
    ombre:   { col: '#a855f7', col2: '#e879f9', icon: ddEl('ombre'), style: 'wisp' }
  };

  const RAR_CFG = {
    C: { label: 'COMMUN',     col: '#94a3b8', glow: 'rgba(148,163,184,.55)', tier: 1 },
    R: { label: 'RARE',       col: '#38bdf8', glow: 'rgba(56,189,248,.65)',  tier: 2 },
    E: { label: 'ÉPIQUE',     col: '#c084fc', glow: 'rgba(192,132,252,.75)', tier: 3 },
    L: { label: 'LÉGENDAIRE', col: '#fbbf24', glow: 'rgba(251,191,36,.85)',  tier: 4 }
  };

  const CSS = `
#dd-ov{position:fixed;inset:0;z-index:12000;overflow:hidden;user-select:none;-webkit-user-select:none;
  font-family:Inter,system-ui,sans-serif;color:#fff;pointer-events:auto;opacity:0;transition:opacity .28s ease}
#dd-ov.on{opacity:1}
body.dd3d #gl{display:block}body.dd3d #app{visibility:hidden}
#dd-ov *{box-sizing:border-box}
#dd-ov .dd-vig{position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(180deg,rgba(6,4,18,.82) 0%,transparent 16%),
    radial-gradient(ellipse 68% 72% at 34% 52%,transparent 22%,rgba(6,4,16,.48) 68%,rgba(3,2,10,.88) 100%)}
#dd-ov .dd-cv{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#dd-ov .dd-flash{position:absolute;inset:0;pointer-events:none;opacity:0;
  background:radial-gradient(circle at 34% 52%,#fff 0,var(--el,#ffd166) 38%,transparent 75%)}
#dd-ov .dd-top{position:absolute;top:max(18px,env(safe-area-inset-top));left:22px;right:22px;
  display:flex;align-items:center;justify-content:space-between;gap:12px;pointer-events:none;z-index:3}
#dd-ov .dd-kicker{display:inline-flex;align-items:center;gap:10px;padding:7px 16px;border-radius:999px;
  background:rgba(10,6,24,.78);border:1px solid color-mix(in srgb,var(--rc,#ffd166) 65%,#fff);
  box-shadow:0 0 22px var(--rg,rgba(255,209,102,.45));backdrop-filter:blur(8px);
  font-size:12px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:#fff;
  transform:translateY(-18px);opacity:0;transition:transform .45s cubic-bezier(.22,1,.36,1),opacity .4s}
#dd-ov.reveal .dd-kicker{transform:translateY(0);opacity:1}
#dd-ov .dd-kicker b{color:var(--rc,#ffd166)}
#dd-ov .dd-cnt{padding:2px 8px;border-radius:99px;background:rgba(255,255,255,.14);font-size:11px;letter-spacing:.4px}
#dd-ov .dd-skipall{pointer-events:auto;padding:8px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.25);
  background:rgba(12,8,28,.74);color:#e2daf7;font-size:12px;font-weight:700;cursor:pointer;backdrop-filter:blur(8px);
  transition:background .15s,border-color .15s,transform .15s}
#dd-ov .dd-skipall:hover{background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.5);transform:scale(1.03)}

#dd-ov .dd-card{position:absolute;right:max(24px,env(safe-area-inset-right));top:50%;width:min(410px,calc(100vw - 40px));
  max-height:calc(100vh - 100px);overflow-y:auto;padding:22px 22px 20px;border-radius:20px;
  background:linear-gradient(160deg,rgba(19,12,42,.90),rgba(10,6,24,.94));
  border:1.5px solid color-mix(in srgb,var(--rc,#ffd166) 68%,rgba(255,255,255,.35));
  box-shadow:0 20px 60px rgba(0,0,0,.72),0 0 36px var(--rg,rgba(255,209,102,.3));
  backdrop-filter:blur(12px);z-index:4;
  transform:translate(48px,-50%) scale(.94);opacity:0;
  transition:transform .58s cubic-bezier(.22,1.12,.36,1),opacity .45s ease}
#dd-ov.reveal .dd-card{transform:translate(0,-50%) scale(1);opacity:1}

#dd-ov .dd-head{display:flex;align-items:center;gap:14px;margin-bottom:14px}
#dd-ov .dd-por{position:relative;width:78px;height:78px;border-radius:16px;flex:0 0 78px;overflow:hidden;
  background:radial-gradient(circle,color-mix(in srgb,var(--el,#ffd166) 35%,#140b2c),#0b0618);
  border:2px solid var(--rc,#ffd166);box-shadow:0 0 22px var(--rg,rgba(255,209,102,.5))}
#dd-ov .dd-por img{width:100%;height:100%;object-fit:cover;display:block}
#dd-ov .dd-por .por{width:100%;height:100%}
#dd-ov .dd-titles{min-width:0;flex:1}
#dd-ov .dd-pills{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px}
#dd-ov .dd-rar{display:inline-flex;align-items:center;padding:3px 9px;border-radius:99px;font-size:10px;font-weight:900;
  letter-spacing:1.1px;background:color-mix(in srgb,var(--rc,#ffd166) 22%,rgba(10,6,24,.85));
  border:1px solid var(--rc,#ffd166);color:var(--rc,#ffd166)}
#dd-ov.is-L .dd-rar{background:linear-gradient(90deg,#fbbf24,#fef08a,#f59e0b);color:#1a0f2e;border-color:#fff6c4;
  box-shadow:0 0 16px rgba(251,191,36,.75)}
#dd-ov .dd-el{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:99px;font-size:11px;font-weight:700;
  background:color-mix(in srgb,var(--el,#ffd166) 20%,rgba(255,255,255,.06));
  border:1px solid color-mix(in srgb,var(--el,#ffd166) 55%,transparent);color:#f3eeff}
#dd-ov .dd-role{display:inline-flex;align-items:center;padding:3px 8px;border-radius:99px;font-size:11px;font-weight:600;
  background:rgba(255,255,255,.08);color:#d4cce8}

#dd-ov .dd-name{margin:0;font:400 32px/1.02 Anton,Impact,sans-serif;letter-spacing:.6px;
  text-shadow:0 2px 0 rgba(0,0,0,.45),0 0 22px var(--rg,rgba(255,209,102,.55))}
#dd-ov.is-L .dd-name{background:linear-gradient(180deg,#fff9db 10%,#ffd166 55%,#f59e0b 100%);
  -webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:none;filter:drop-shadow(0 2px 10px rgba(251,191,36,.45))}

#dd-ov .dd-desc{margin:0 0 14px;font-size:13px;line-height:1.42;color:#d6cef0}
#dd-ov .dd-rev{margin:-6px 0 12px;font-size:12px;font-weight:700;color:var(--rc,#ffd166)}
html.short #dd-ov .dd-rev{margin:-3px 0 8px}
#dd-ov .dd-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px}
#dd-ov .dd-st{padding:8px 6px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.09);
  text-align:center;transform:translateY(12px);opacity:0;transition:transform .38s ease,opacity .38s ease}
#dd-ov.reveal .dd-st{transform:translateY(0);opacity:1}
#dd-ov.reveal .dd-st:nth-child(2){transition-delay:.07s}
#dd-ov.reveal .dd-st:nth-child(3){transition-delay:.14s}
#dd-ov.reveal .dd-st:nth-child(4){transition-delay:.21s}
#dd-ov .dd-st span{display:block;font-size:10px;font-weight:700;letter-spacing:.7px;color:#b8aed6;margin-bottom:2px}
#dd-ov .dd-st b{font-size:16px;font-weight:800;color:#fff;font-variant-numeric:tabular-nums}

#dd-ov .dd-ult{padding:10px 12px;border-radius:12px;margin-bottom:16px;
  background:linear-gradient(135deg,color-mix(in srgb,var(--el,#ffd166) 15%,rgba(255,255,255,.04)),rgba(255,255,255,.03));
  border:1px solid color-mix(in srgb,var(--el,#ffd166) 42%,rgba(255,255,255,.12))}
#dd-ov .dd-ult small{display:block;font-size:10px;font-weight:800;letter-spacing:1px;text-transform:uppercase;
  color:var(--el,#ffd166);margin-bottom:3px}
#dd-ov .dd-ult strong{display:block;font-size:14px;color:#fff;margin-bottom:2px}
#dd-ov .dd-ult p{margin:0;font-size:12px;line-height:1.38;color:#cfc7e8}

#dd-ov .dd-act{display:flex;gap:10px;align-items:center}
#dd-ov .dd-next{flex:1;min-height:46px;padding:10px 18px;border:none;border-radius:12px;cursor:pointer;
  font-size:15px;font-weight:800;letter-spacing:.3px;color:#1a1033;
  background:linear-gradient(180deg,#ffe596,#f5b224);
  box-shadow:0 6px 22px rgba(245,178,36,.45),inset 0 1px 0 rgba(255,255,255,.65);
  transition:transform .14s,filter .14s}
#dd-ov .dd-next:hover{transform:translateY(-1px);filter:brightness(1.06)}
#dd-ov .dd-next:active{transform:translateY(1px)}
#dd-ov .dd-hint{position:absolute;left:24px;bottom:max(16px,env(safe-area-inset-bottom));font-size:12px;
  color:rgba(255,255,255,.62);pointer-events:none;z-index:3;text-shadow:0 1px 6px rgba(0,0,0,.8)}

@media (max-width:860px){
  #dd-ov .dd-card{right:12px;left:12px;width:auto;top:auto;bottom:max(14px,env(safe-area-inset-bottom));
    transform:translateY(40px) scale(.96);padding:16px}
  #dd-ov.reveal .dd-card{transform:translateY(0) scale(1)}
  #dd-ov .dd-name{font-size:26px}
  #dd-ov .dd-hint{display:none}
}
#dd-ov.plat{background:rgba(8,4,20,.84)}
#dd-ov .dd-ill{position:absolute;left:34%;top:52%;transform:translate(-50%,-50%);height:70%;max-width:46%;object-fit:contain;border-radius:22px;
  border:2px solid var(--rc,#ffd166);box-shadow:0 0 60px var(--rg,rgba(255,209,102,.45)),0 20px 60px rgba(0,0,0,.6)}
@media (max-width:860px){#dd-ov .dd-ill{left:50%;top:27%;height:34%;max-width:80%}}
html.short #dd-ov .dd-ill{left:27%;top:55%;height:76%;max-width:44%}
#dd-ov .dd-act{position:sticky;bottom:0}
html.short #dd-ov .dd-top{top:8px;left:12px;right:12px}
html.short #dd-ov .dd-card{left:auto;right:10px;top:48px;bottom:8px;width:min(340px,calc(var(--vw)*48));max-height:none;padding:10px 12px 0;transform:translateX(40px)}
html.short #dd-ov.reveal .dd-card{transform:none}
html.short #dd-ov .dd-head{gap:10px;margin-bottom:8px}
html.short #dd-ov .dd-por{width:52px;height:52px;flex-basis:52px;border-radius:12px}
html.short #dd-ov .dd-pills{gap:4px;margin-bottom:3px}
html.short #dd-ov .dd-name{font-size:22px}
html.short #dd-ov .dd-desc{margin-bottom:8px;font-size:12px}
html.short #dd-ov .dd-stats{gap:5px;margin-bottom:8px}
html.short #dd-ov .dd-st{padding:4px 2px}
html.short #dd-ov .dd-ult{padding:6px 9px;margin-bottom:4px}
html.short #dd-ov .dd-act{margin:0 -12px;padding:8px 12px 10px;background:#0c0820}
html.short #dd-ov .dd-next{min-height:44px}
html.short #dd-ov .dd-hint{display:none}
`;

  function injectCSS() {
    if (cssInjected) return;
    cssInjected = true;
    const s = document.createElement('style');
    s.id = 'debloc-dragon-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  /* ---------- Animation 3D sur la scène réelle ---------- */
  function play3DShowcase(c, ec, rc) {
    try {
      const V = J('V'), T3 = J('T3'), VW = J('VW'), ELENV = J('ELENV'), ELS = J('ELS');
      const viewClear = J('viewClear'), buildModel = J('buildModel'), mk = J('mk'), BM = J('BM');
      const tw = J('tw'), back = J('back'), easeOut = J('easeOut'), ringFx = J('ringFx'), pillar = J('pillar');
      const burstAt = J('burstAt'), roar = J('roar'), shake = J('shake'), V3 = J('V3');
      if (!V || !T3 || !VW || !viewClear || !buildModel) return;
      /* v294 : page ordinaire (Quêtes, Boutique…) : on montre la scène 3D et on cache la page le temps de la cérémonie */
      if (!document.body.classList.contains('viewer') && !document.body.classList.contains('battle')) document.body.classList.add('dd3d');

      viewClear((ELENV && ELENV[c.el]) || 'nuit');
      const m = buildModel(c.look, 0, 1.22);
      m.base.visible = false;
      m.home = new V3(0, 0, 0);
      m.ry = 0.25;
      T3.view.add(m.outer);

      // Décale légèrement le dragon vers la gauche sur grand écran pour laisser respirer la fiche à droite
      const wide = window.innerWidth > 860 || document.documentElement.classList.contains('short');
      m.outer.position.set(wide ? -1.45 : 0, 0, 0);

      VW.u = { m, team: 0, dead: false, tpl: c, eff: [], sh: 0, en: 0 };
      VW.chest = null;
      VW.r = 6.8 * Math.max(1, (m.size || 1) * (c.look.neck || 1) * 0.92);
      VW.h = 1.55 * (m.size || 1);
      VW.a = 0.36;

      // Cercle runique élémentaire + anneau de rareté au sol
      const cx = wide ? -1.45 : 0;
      const r1 = mk(new THREE.RingGeometry(1.75, 2.02, 56), BM(ec.col, 0.85), T3.view);
      r1.rotation.x = -Math.PI / 2; r1.position.set(cx, 0.05, 0);
      const r2 = mk(new THREE.RingGeometry(2.35, 2.48, 56), BM(rc.col, 0.72), T3.view);
      r2.rotation.x = -Math.PI / 2; r2.position.set(cx, 0.06, 0);

      // Entrée aérienne / éclosion 3D spectaculaire
      const p0 = new V3(cx, 0, 0);
      m.inner.scale.setScalar(0.01);
      m.inner.position.y = 4.2;
      m.fly = 1;

      if (ringFx) {
        ringFx(p0, ec.col, 5.8, 900);
        ringFx(p0, rc.col, 4.0, 680);
      }
      if (pillar) pillar(p0, ec.col, 12, 1.15, 1150, 0.20);
      if (burstAt) {
        burstAt(new V3(cx, 1.1, 0), ec.col, 16, 2.4);
        burstAt(new V3(cx, 1.4, 0), ec.col2, 12, 1.8);
      }
      if (shake) shake(rc.tier >= 3 ? 460 : 280);

      if (tw && back && easeOut) {
        tw(620, p => {
          m.inner.scale.setScalar(Math.max(0.01, p));
          m.inner.position.y = 4.2 * (1 - easeOut(p));
        }, back).then(() => {
          m.inner.position.y = 0;
          m.fly = 0;
          if (ringFx) ringFx(p0, '#ffffff', 4.6, 520);
          if (roar && VW.u && VW.u.m === m) roar(VW.u);
        });
      } else {
        m.inner.scale.setScalar(1);
        m.inner.position.y = 0;
        m.fly = 0;
      }
    } catch (e) {
      console.warn('DeblocDragon 3D:', e);
    }
  }

  /* ---------- Particules 2D élémentaires + onde de rareté ---------- */
  function startCanvasFX(cv, ec, rc) {
    const ctx = cv.getContext('2d');
    if (!ctx) return () => {};
    let W = 0, H = 0, alive = true, raf = 0;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const large = () => W > 860 || document.documentElement.classList.contains('short');
    const cx = () => (large() ? W * (document.documentElement.classList.contains('short') ? 0.27 : 0.34) : W * 0.5);
    const cy = () => (large() ? H * 0.50 : H * 0.34);

    // Particules ambiantes élémentaires + éclats d'explosion initiale
    const parts = [];
    const N = rc.tier >= 4 ? 72 : rc.tier >= 3 ? 54 : 42;
    for (let i = 0; i < N; i++) {
      const burst = i < N * 0.55;
      const a = Math.random() * Math.PI * 2;
      const spd = burst ? (120 + Math.random() * 280) : (18 + Math.random() * 48);
      parts.push({
        burst,
        x: burst ? cx() : Math.random() * W,
        y: burst ? cy() : Math.random() * H,
        vx: burst ? Math.cos(a) * spd : (Math.random() - 0.5) * 26,
        vy: burst ? Math.sin(a) * spd - 35 : -spd * (ec.style === 'petal' ? 0.55 : 1),
        sz: burst ? (2.5 + Math.random() * 4.5) : (1.8 + Math.random() * 3.4),
        life: burst ? (0.7 + Math.random() * 0.85) : 99,
        age: 0,
        col: i % 3 === 0 ? rc.col : (i % 2 === 0 ? ec.col : ec.col2),
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 4
      });
    }

    const t0 = performance.now();
    let prev = t0;
    function tick(now) {
      if (!alive) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;
      const t = Math.max(0, (now - t0) / 1000);
      ctx.clearRect(0, 0, W, H);

      const ox = cx(), oy = cy();

      // Onde de choc circulaire à l'ouverture (subtile, non éblouissante)
      if (t < 0.95) {
        const p = Math.min(1, Math.max(0, t / 0.95));
        const r = Math.max(1, 30 + (1 - Math.pow(1 - p, 3)) * Math.min(W, H) * 0.44);
        ctx.save();
        ctx.globalAlpha = (1 - p) * 0.72;
        ctx.strokeStyle = rc.col;
        ctx.lineWidth = Math.max(1.5, 7 * (1 - p));
        ctx.beginPath();
        ctx.arc(ox, oy, r, 0, Math.PI * 2);
        ctx.stroke();
        if (rc.tier >= 3 && t > 0.12) {
          const p2 = Math.min(1, Math.max(0, (t - 0.12) / 0.83));
          const r2 = Math.max(1, 20 + (1 - Math.pow(1 - p2, 3)) * Math.min(W, H) * 0.34);
          ctx.globalAlpha = (1 - p2) * 0.55;
          ctx.strokeStyle = ec.col;
          ctx.lineWidth = Math.max(1, 4.5 * (1 - p2));
          ctx.beginPath();
          ctx.arc(ox, oy, r2, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Rayons coniques légers derrière le dragon 3D
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(t * 0.22);
      const rayN = rc.tier >= 4 ? 12 : 8;
      const maxR = Math.min(W, H) * 0.38;
      ctx.globalAlpha = Math.min(0.14, t * 0.25);
      for (let i = 0; i < rayN; i++) {
        const a = (i / rayN) * Math.PI * 2;
        ctx.fillStyle = i % 2 === 0 ? ec.col : rc.col;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, maxR, a, a + 0.085);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Particules élémentaires
      for (const p of parts) {
        p.age += dt;
        if (p.burst) {
          if (p.age >= p.life) continue;
          p.vx *= 0.96;
          p.vy = p.vy * 0.96 + 40 * dt;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (!p.burst) {
          if (p.y < -12) { p.y = H + 12; p.x = Math.random() * W; }
          if (p.x < -12) p.x = W + 12;
          if (p.x > W + 12) p.x = -12;
        }
        const alpha = p.burst ? Math.max(0, 1 - p.age / p.life) : (0.32 + 0.28 * Math.sin(t * 2.5 + p.rot));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.col;
        if (ec.style === 'star' || rc.tier >= 4) {
          ctx.beginPath();
          ctx.moveTo(0, -p.sz * 1.4); ctx.lineTo(p.sz * 0.45, -p.sz * 0.45);
          ctx.lineTo(p.sz * 1.4, 0); ctx.lineTo(p.sz * 0.45, p.sz * 0.45);
          ctx.lineTo(0, p.sz * 1.4); ctx.lineTo(-p.sz * 0.45, p.sz * 0.45);
          ctx.lineTo(-p.sz * 1.4, 0); ctx.lineTo(-p.sz * 0.45, -p.sz * 0.45);
          ctx.closePath(); ctx.fill();
        } else if (ec.style === 'crystal') {
          ctx.beginPath();
          ctx.moveTo(0, -p.sz * 1.3); ctx.lineTo(p.sz * 0.75, 0);
          ctx.lineTo(0, p.sz * 1.3); ctx.lineTo(-p.sz * 0.75, 0);
          ctx.closePath(); ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.sz, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }

  /* ---------- Films de libération (v336) ---------- */
  const FILMS = new Set(('brasero maelstrom sylve scorie bruine rocaille ronce lueur suie givrelame pyroclaste corail mycelia fulgur prisme miasme nocturne orfeo ' +
    'ossuaire ignis abysse sequoia aurore kaldera leviathan gaia celeste erebe astrae nihil pyrrhos ignivar thalassa nerys yggra sylvaris solarion aurea noxar umbrielle ' +
    'fumerolle calcine remous thalweg bouture lierre clairon gnomon hantise simulacre cendrelys mordeseve nacrelune').split(' '));
  const FM = () => window.FilmMoment && window.FilmMoment.prepare ? window.FilmMoment : null;

  /* On sait quels dragons vont sortir : le serveur est réveillé tout de suite (GitHub met 1 à 3 s à retrouver un gros fichier oublié),
     puis le premier film arrive en entier, sans gêner celui du coffre. */
  let jeton = 0, tAppel = 0;
  function appelle(ids, ms) {
    const F = FM(), n = ++jeton;
    clearTimeout(tAppel);
    if (!F || !F.possible()) return;
    const L = ids.filter(id => FILMS.has(id)).map(id => 'libre-' + id);
    if (!L.length) return;
    F.reveille(L.slice(0, 6));
    tAppel = setTimeout(() => F.calme(2500).then(() => { if (n === jeton) F.prepare(L[0]); }), ms || 0);
  }

  /* Rend « fini », « passe », « tout » ou « non » (pas de film) */
  let sec = -1e9;                                          /* dernier film qui n'est pas venu : les suivants n'attendent presque plus */
  function introduction(id, reste, o) {
    const F = FM(), byId = J('byId'), c = byId ? byId(id) : null;
    if (!F || !c || !FILMS.has(id)) return Promise.resolve('non');
    const R = J('RARS') || {}, E = J('ELS') || {};
    return F.joue('libre-' + id, Object.assign({ muet: 1, reste, delai: performance.now() - sec < 60000 ? 1500 : 5000, titre: c.name,
      texte: 'Dragon ' + ((R[c.rar] || {}).n || '').toLowerCase() + ' · ' + ((E[c.el] || {}).n || c.el) }, o)).then(r => { if (r === 'non') sec = performance.now(); return r; });
  }

  /* Un film seul, sans la carte (Côte des Brisants, Épreuves légendaires) */
  async function film(id, o) {
    o = o || {};
    if (o.apres) { appelle([id]); await new Promise(r => setTimeout(r, o.apres)); for (let i = 0; i < 30 && document.querySelector('.niv-ov'); i++) await new Promise(r => setTimeout(r, 200)); if (o.garde && !o.garde()) return 'non'; }
    jeton++;
    return introduction(id, 1, { garde: o.garde });
  }

  /* Bouton de la fiche : le joueur le demande, donc même en économie de données ; plus de patience sur une ligne lente */
  let relecture = false;
  async function revoir(id, bouton) {
    if (relecture || busy) return;
    relecture = true;
    try {
      const r = await introduction(id, 1, { force: 1, delai: 12000 });
      if (r === 'non' && bouton) bouton.textContent = 'Cinématique indisponible · Réessayer';
    } finally { relecture = false; }
  }

  /* ---------- Joue la cérémonie pour UN dragon : son film, puis sa carte ---------- */
  async function showOne(id, idx, total, suivant, voile, libre = () => true) {
    const byId = J('byId'), c = byId ? byId(id) : null;
    if (!c) return 'next';
    injectCSS();
    jeton++;
    const vu = introduction(id, total - idx, { garde: libre }).catch(() => 'non');
    if (suivant) appelle([suivant], 300);
    const res = await vu;
    if (res === 'tout' || !libre()) return 'skipall';
    if (voile) voile(1);
    try { return await carte(c, idx, total, res === 'non' && FILMS.has(id), res === 'fini'); }
    finally { if (voile) voile(0); }
  }

  function carte(c, idx, total, manque, film) {
    return new Promise(resolve => {
      const ELS = J('ELS'), ART = J('ART'), pic = J('pic'), sfx = J('sfx'), statMul = J('statMul');

      const ec = EL_CFG[c.el] || EL_CFG.lumiere;
      const rc = RAR_CFG[c.rar] || RAR_CFG.C;
      const elName = (ELS && ELS[c.el] && ELS[c.el].n) || c.el;
      const mul = statMul ? statMul(c, 1, 0) : 1;
      const hp = Math.round((c.hp || 100) * mul);
      const atk = Math.round((c.atk || 20) * mul);
      const def = Math.round((c.def || 10) * mul);
      const spd = Math.round((c.spd || 100));

      const porHtml = pic ? pic(c) : '';

      const ultHtml = c.ult
        ? `<div class="dd-ult"><small>✦ Capacité Ultime</small><strong>${esc(c.ult.n)}</strong><p>${esc(c.ult.d || '')}</p></div>`
        : '';

      const rem = total - idx;
      const nextLabel = rem > 1 ? `Dragon suivant (${idx + 1}/${total}) →` : 'Accueillir ce dragon';

      const ov = document.createElement('div');
      ov.id = 'dd-ov';
      ov.className = 'is-' + (c.rar || 'C');
      ov.style.setProperty('--el', ec.col);
      ov.style.setProperty('--rc', rc.col);
      ov.style.setProperty('--rg', rc.glow);
      ov.innerHTML = `
        <div class="dd-vig"></div>
        <canvas class="dd-cv"></canvas>
        <div class="dd-flash"></div>
        <div class="dd-top">
          <div class="dd-kicker">✦ <b>Nouveau dragon débloqué</b>${total > 1 ? `<span class="dd-cnt">${idx + 1} / ${total}</span>` : ''}</div>
          ${total > 1 ? `<button type="button" class="dd-skipall">Tout passer (${rem})</button>` : ''}
        </div>
        <aside class="dd-card">
          <div class="dd-head">
            <div class="dd-por">${porHtml}</div>
            <div class="dd-titles">
              <div class="dd-pills">
                <span class="dd-rar">${rc.label}</span>
                <span class="dd-el">${ec.icon} ${esc(elName)}</span>
                ${c.role ? `<span class="dd-role">${esc(c.role)}</span>` : ''}
              </div>
              <h2 class="dd-name">${esc(c.name)}</h2>
            </div>
          </div>
          ${c.desc ? `<p class="dd-desc">${esc(c.desc)}</p>` : ''}
          ${manque ? '<p class="dd-rev">Sa cinématique t’attend sur sa fiche.</p>' : ''}
          <div class="dd-stats">
            <div class="dd-st"><span>PV</span><b>${hp}</b></div>
            <div class="dd-st"><span>ATQ</span><b>${atk}</b></div>
            <div class="dd-st"><span>DÉF</span><b>${def}</b></div>
            <div class="dd-st"><span>VIT</span><b>${spd}</b></div>
          </div>
          ${ultHtml}
          <div class="dd-act">
            <button type="button" class="dd-next">${nextLabel}</button>
          </div>
        </aside>
        <div class="dd-hint">Glisse pour le faire tourner</div>
      `;

      const prev = document.getElementById('dd-ov');
      if (prev) prev.remove();
      document.body.appendChild(ov);

      // Lance le dragon en 3D + effets sonores + particules 2D
      const S = J('S'), B = document.body.classList, plat = !!J('V') && (B.contains('battle') || (B.contains('viewer') && !(S && (S.screen === 'open' || S.screen === 'dragon'))));
      if (plat) {   // v295 : cette page montre déjà une scène 3D (accueil, Guilde, carte…) : on ne la vide pas, le dragon est montré par son illustration
        ov.classList.add('plat');
        const ART = J('ART'), im = document.createElement('img');
        im.className = 'dd-ill'; im.alt = ''; im.onerror = () => im.remove();
        if (ART && ART[c.id]) { im.src = (J('ARTD') || 'img/dragons/') + c.id + '.webp'; ov.insertBefore(im, ov.querySelector('.dd-top')); }
        const h = ov.querySelector('.dd-hint'); if (h) h.remove();
      } else play3DShowcase(c, ec, rc);
      const stopFX = startCanvasFX(ov.querySelector('.dd-cv'), ec, rc);
      try {
        if (window.SonMoment && SonMoment.joue('dragon', { c, film, repli: rc.tier >= 4 ? 'win' : 'lvl' })) { /* v356 : impact, élément, rugissement (sauf si le film vient de le faire entendre) */ }
        else if (sfx) {
          sfx(rc.tier >= 4 ? 'win' : 'lvl');
          setTimeout(() => { try { sfx('cast', c.el); } catch (e) {} }, 220);
        }
      } catch (e) {}

      // Flash subtil + apparition immédiate garantie (sans dépendre d'un rAF lent)
      void ov.offsetWidth;
      ov.classList.add('on');
      /* v336 : un double-toucher sur « Passer » ne ferme pas aussi la carte qui vient d'arriver ; « Tout passer », sous le même doigt, attend un peu plus */
      let ne = performance.now() + 700; requestAnimationFrame(() => requestAnimationFrame(() => { ne = Math.min(ne, performance.now()); }));   /* compté depuis la première image affichée (0,7 s après au plus) */
      const tot = (e, ms) => e.isTrusted && (e.repeat || e.timeStamp - ne < ms);
      const fl = ov.querySelector('.dd-flash');
      if (fl) {
        fl.style.transition = 'opacity .12s ease-out';
        fl.style.opacity = rc.tier >= 3 ? '0.42' : '0.28';
        setTimeout(() => {
          fl.style.transition = 'opacity .55s ease-out';
          fl.style.opacity = '0';
        }, 140);
      }
      setTimeout(() => ov.classList.add('reveal'), 180);

      let done = false;
      function close(action) {
        if (done) return;
        done = true;
        window.removeEventListener('keydown', onKey, true);
        stopFX(); if (window.SonMoment) SonMoment.arrete(250);
        try { if (sfx) sfx('ui'); } catch (e) {}
        ov.classList.remove('on');
        setTimeout(() => { ov.remove(); document.body.classList.remove('dd3d'); resolve(action); }, 240);
      }

      const onKey = e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (!tot(e, 450)) close('next'); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!tot(e, 900)) close('skipall'); }
      };
      window.addEventListener('keydown', onKey, true);

      const btnNext = ov.querySelector('.dd-next');
      if (btnNext) btnNext.addEventListener('click', e => { e.stopPropagation(); if (!tot(e, 450)) close('next'); });
      const btnSkip = ov.querySelector('.dd-skipall');
      if (btnSkip) btnSkip.addEventListener('click', e => { e.stopPropagation(); if (!tot(e, 900)) close('skipall'); });
    });
  }

  /* ---------- File d'attente ---------- */
  function defer(v) {
    deferred = !!v;
    if (deferred) clearTimeout(autoTimer);
    else if (Q.length && !busy) { clearTimeout(autoTimer); autoTimer = setTimeout(tente, 220); }
  }

  function file(id) {
    if (!id) return;
    if (!Q.includes(id)) Q.push(id);
    const S = J('S');
    if (!busy) appelle(Q, deferred ? 600 : 0);
    if (deferred || (S && S.screen === 'open')) return;
    clearTimeout(autoTimer);
    autoTimer = setTimeout(tente, S && S.screen === 'battle' ? 1400 : 220);   // v361 : le dernier coup se voit d'abord
  }

  /* une cérémonie d'étoile ou un autre film est à l'écran : ce dragon attend son tour */
  function tente() {
    const S = J('S'), g = J('G');
    if (document.querySelector('#etc,.niv-ov,.dbov,.cpov,.caaa-ov,.hs:not(.sort)') || FM() && FM().actif() || S && (S.screen === 'battle' && g && !g.over || S.screen === 'open' && S.open && !S.open.done)) { autoTimer = setTimeout(tente, 300); return; }
    flush();
  }

  function hasPending() {
    return Q.length > 0;
  }

  /* voile(1) juste avant chaque carte, voile(0) juste après : le coffre ouvert reste derrière les films */
  async function flush(voile) {
    deferred = false;
    clearTimeout(autoTimer);
    if (busy || !Q.length) return;
    busy = true;
    try {
      const batch = Q.splice(0, Q.length), G0 = J('G'), libre = () => { const S = J('S'); return !(S && S.screen === 'battle' && J('G') !== G0); };   /* un combat de guilde commence : tout s'efface */
      for (let i = 0; i < batch.length; i++) {
        const res = await showOne(batch[i], i, batch.length, batch[i + 1], voile, libre);
        if (res === 'skipall') {                            /* « Tout passer » : les films suivants ne se téléchargent plus */
          jeton++; clearTimeout(tAppel);
          if (FM()) batch.slice(i + 1).forEach(id => FM().oublie('libre-' + id));
          break;
        }
      }
    } finally {
      busy = false;
      if (Q.length && !deferred) { clearTimeout(autoTimer); autoTimer = setTimeout(tente, 220); }   /* un dragon arrivé pendant ce temps-là n'est pas oublié */
    }
  }

  function init(ev) {
    EV = ev;
    injectCSS();
  }

  window.DeblocDragon = {
    occupe: () => busy,
    init,
    film,
    revoir,
    prepare: id => appelle([id]),
    a: id => FILMS.has(id),
    defer,
    file,
    flush,
    hasPending,
    essai: id => showOne(id, 0, 1)
  };
})();
