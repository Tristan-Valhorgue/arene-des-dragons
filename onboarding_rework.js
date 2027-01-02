/* Arène des Dragons — Refonte du début de jeu, Prologue 3D Nihil, Mode Histoire permanent,
   Cadeau du Jour (7 jours) & Tutoriel interactif avec cercle animé + doigt qui clique (window.Onboarding). */
(function () {
  'use strict';

  let EV = null;
  const J = n => { try { return EV ? EV(n) : null; } catch (e) { return null; } };
  const st = {
    inPrologue: false,
    proLaunched: false,
    proCrushing: false,
    histOpen: false,
    dailyOpen: false,
    cssDone: false,
    ptrTarget: null
  };

  /* ==================== CADEAU DU JOUR (CALENDRIER 7 JOURS AAA) ==================== */
  const onbImg = (p, cls = '') => `<img class="onb-art${cls ? ' ' + cls : ''}" src="${p}" alt="" loading="lazy" draggable="false">`;
  const DAILY_SVG = {
    gift: onbImg('img/icons/dock_cadeau.webp?v=296', 'hd'),
    d1: onbImg('img/icons/sh_chest_bois.webp?v=296'),
    d2: onbImg('img/icons/res_steel.webp?v=296'),
    d3: onbImg('img/icons/sh_chest_argent.webp?v=296'),
    d4: onbImg('img/icons/sh_gems_320.webp?v=296'),
    d5: onbImg('img/icons/gear_ecailles.webp?v=296'),
    d6: onbImg('img/icons/sh_chest_or.webp?v=296'),
    d7: onbImg('img/icons/sh_chest_legende.webp?v=296', 'gr')
  };
  const DAILY_GIFTS = [
    { day: 1, title: 'Jour 1', desc: '400 or + 1 Coffre en bois', col: '#d4a373', ico: DAILY_SVG.d1, give: (SV) => { SV.gold += 400; SV.chests.bois = (SV.chests.bois | 0) + 1; } },
    { day: 2, title: 'Jour 2', desc: '20 acier + 12 perles', col: '#94a3b8', ico: DAILY_SVG.d2, give: (SV) => { SV.steel += 20; SV.pearl += 12; } },
    { day: 3, title: 'Jour 3', desc: '1 Coffre d’argent + 2 à 4 morceaux de pièces', col: '#cbd5e1', ico: DAILY_SVG.d3, give: (SV) => { SV.chests.argent = (SV.chests.argent | 0) + 1; if (window.Rangs && Rangs.coffreLoot) Rangs.coffreLoot('or'); } },
    { day: 4, title: 'Jour 4', desc: '12 gemmes + 800 or', col: '#38bdf8', ico: DAILY_SVG.d4, give: (SV) => { SV.gems += 12; SV.gold += 800; } },
    { day: 5, title: 'Jour 5', desc: '1 Module + 25 acier', col: '#818cf8', ico: DAILY_SVG.d5, give: (SV) => { SV.steel += 25; try { J('rollGear')(2); } catch (e) { } } },
    { day: 6, title: 'Jour 6', desc: '1 Coffre d’or + 20 perles', col: '#ffd166', ico: DAILY_SVG.d6, give: (SV) => { SV.chests.or = (SV.chests.or | 0) + 1; SV.pearl += 20; } },
    { day: 7, title: 'Jour 7 · Grand Prix', desc: '1 Coffre Légendaire + 25 gemmes', col: '#c084fc', grand: 1, ico: DAILY_SVG.d7, give: (SV) => { SV.chests.legende = (SV.chests.legende | 0) + 1; SV.gems += 25; } }
  ];

  function todayStr() {
    const d = new Date();
    const p2 = n => (n < 10 ? '0' : '') + n;
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  }

  function dailyState(SV) {
    if (!SV) return { ready: false, idx: 0, claimed: 0 };
    const dg = SV.dailyGift || { day: '', streak: 0 };
    const t = todayStr();
    const ready = !dg.day || t > dg.day;
    const idx = ready ? ((dg.streak | 0) % 7) : (((dg.streak | 0) + 6) % 7);
    return { ready, idx, streak: dg.streak | 0, day: dg.day };
  }

  function claimDailyGift() {
    const SV = J('SV'), save = J('save'), sfx = J('sfx'), render = J('render'), S = J('S');
    if (!SV) return;
    const ds = dailyState(SV);
    if (!ds.ready) return;
    const g = DAILY_GIFTS[ds.idx];
    g.give(SV);
    SV.dailyGift = { day: todayStr(), streak: (ds.streak | 0) + 1 };
    if (sfx) sfx('chest');
    if (S) S.toast = `Cadeau du ${g.title} récupéré : ${g.desc} !`;
    if (save) save();
    openDailyModal();
    if (render) render();
    updateOverlays();
  }

  function openDailyModal() {
    const SV = J('SV');
    if (!SV) return;
    st.dailyOpen = true;
    injectCSS();
    removeEl('onb-daily-modal');
    const ds = dailyState(SV);
    const doneCount = ds.ready ? (ds.streak % 7) : ((ds.streak % 7) || 7);
    const pct = Math.round((doneCount / 7) * 100);
    const cards = DAILY_GIFTS.map((g, i) => {
      const done = i < doneCount;
      const cur = ds.ready && i === ds.idx;
      return `<div class="od-card${g.grand ? ' grand' : ''}${done ? ' done' : ''}${cur ? ' cur' : ''}" style="--dc:${g.col}">
        <span class="od-d">${g.title}</span>
        <span class="od-ic">${g.ico}</span>
        <div class="od-txt">
          <small>${g.desc}</small>
          ${done ? '<em class="ok">✓ Reçu</em>' : cur ? '<em class="go">Disponible !</em>' : '<em>À venir</em>'}
        </div>
      </div>`;
    }).join('');
    const el = document.createElement('div');
    el.id = 'onb-daily-modal';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.innerHTML = `<div id="onb-daily-panel">
      <div class="oh-top"><h2 style="display:flex;align-items:center;gap:10px">${DAILY_SVG.gift} Cadeau du Jour</h2><button class="oh-x" id="onb-daily-close">Fermer</button></div>
      <div class="od-prog">
        <span>Série hebdomadaire : <b>${doneCount} / 7 jours</b></span>
        <div class="od-pbar"><i style="width:${pct}%"></i></div>
      </div>
      <div class="od-grid">${cards}</div>
      <div class="od-foot">
        ${ds.ready
          ? `<button class="oh-go" id="onb-daily-claim">Récupérer le cadeau du ${DAILY_GIFTS[ds.idx].title}</button>`
          : `<span class="od-wait">✓ Cadeau d’aujourd’hui récupéré — reviens demain !</span>`}
      </div>
    </div>`;
    document.body.appendChild(el);
    const close = () => { st.dailyOpen = false; removeEl('onb-daily-modal'); };
    document.getElementById('onb-daily-close').onclick = close;
    el.onclick = ev => { if (ev.target === el) close(); };
    const bc = document.getElementById('onb-daily-claim');
    if (bc) bc.onclick = claimDailyGift;
  }

  /* ==================== CSS ==================== */
  function injectCSS() {
    if (st.cssDone) return;
    st.cssDone = true;
    const s = document.createElement('style');
    s.id = 'onb-css';
    s.textContent = `
/* Phase Histoire uniquement : cache les lieux non ouverts */
body.onb-story-only .qg-pin:not([data-x="qg:sanctuaire"]),
body.onb-story-only .hubl [data-go]:not([data-go="chests"]):not([data-go="dragons"]):not([data-go="acct"]),
body.onb-story-only [data-go="camp"],
body.onb-story-only [data-go="shop"],
body.onb-story-only [data-go="exp"],
body.onb-story-only [data-go="cav"],
body.onb-story-only [data-go="dj"],
body.onb-story-only [data-go="pvp"],
body.onb-story-only [data-go="duel"],
body.onb-story-only [data-go="tri"],
body.onb-story-only [data-go="tit"],
body.onb-story-only [data-go="guilde"],
body.onb-story-only [data-go="atelier"],
body.onb-story-only [data-go="quests"] { display: none !important; pointer-events: none !important; }

/* Bulle de tutoriel (texte inline parfaitement fluide !) */
#onb-tut{position:fixed;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:70;
  width:min(540px,calc(100vw - 24px));background:linear-gradient(155deg,rgba(26,16,56,.96),rgba(14,9,32,.97));
  border:2px solid #ffd166;border-radius:16px;padding:12px 16px;color:#fff6ec;
  box-shadow:0 8px 34px rgba(0,0,0,.65),0 0 24px rgba(255,209,102,.28);font-family:Inter,system-ui,sans-serif;
  display:flex;align-items:center;gap:12px;animation:onbIn .3s cubic-bezier(.2,1.4,.4,1) both}
#onb-tut.top{bottom:auto;top:64px}
html.rot #onb-tut:not(.cbt){--w:min(540px,calc(var(--zw) - 172px));width:var(--w);left:min(50%,calc(var(--zw) - 162px - var(--w) / 2))}
/* v250 : pendant un combat la bulle est petite et tient entre le journal (à gauche) et la vie du boss (à droite) */
#onb-tut.cbt{width:min(430px,calc(100vw - 24px));padding:7px 11px;gap:9px;top:60px;border-width:1.5px}
#onb-tut.cbt .onb-ic{width:26px;height:26px;font-size:13px}
#onb-tut.cbt .onb-tx > b{font-size:12.5px;margin-bottom:1px}
#onb-tut.cbt .onb-tx p{font-size:11.5px;line-height:1.35}
#onb-tut.cbt .onb-skip{padding:3px 9px}
html.short #onb-tut.cbt{--w:min(330px,calc(100% - 350px));top:auto;bottom:4px;width:var(--w);left:calc(100% - 6px - var(--w) / 2);gap:8px;padding:5px 8px}
body:has(#jgch) #onb-tut.cbt,body:has(#jgch) #onb-ptr{display:none}
html.short #onb-tut.cbt .onb-ic{display:none}
html.short #onb-tut.cbt .onb-tx>b{font-size:12px;margin:0}
html.short #onb-tut.cbt .onb-tx p{font-size:10.5px;line-height:1.25}
#onb-pro-banner{display:none}
body:has(#onb-pro-titre) :is(.logbox,.lb){visibility:hidden}
/* grand écran : la bulle va dans la barre du bas, à droite des attaques (place libre), et ne cache plus rien du combat */
@media (min-width:1040px){html:not(.short) #onb-tut.cbt{top:auto;bottom:10px;left:calc(100% - 172px);width:320px;flex-wrap:wrap;gap:4px 8px;padding:8px 11px}
html:not(.short) #onb-tut.cbt .onb-ic{display:none}
html:not(.short) #onb-tut.cbt .onb-act{flex-direction:row;margin-left:auto}}
@media (min-width:1040px) and (max-width:1429px){html:not(.short) body.battle:has(#onb-tut.cbt) .act{padding-right:344px}}
/* téléphone : le butin d'une étape d'Histoire sur 2 colonnes, pour que « Étape suivante » reste à l'écran */
html.short .endbox .loot.hloot{grid-template-columns:1fr 1fr;gap:6px;margin:8px 0}
html.short .endbox .loot.hloot .lt{padding:6px 8px;font-size:13px}
#onb-tut .onb-ic{flex:none;width:38px;height:38px;border-radius:50%;background:linear-gradient(135deg,#ffd166,#ff8c00);
  color:#1a0f2e;display:grid;place-items:center;font-weight:900;font-size:19px;box-shadow:0 0 14px rgba(255,209,102,.5)}
#onb-tut .onb-tx{flex:1 1 auto;min-width:0}
#onb-tut .onb-tx > b{display:block;font-size:14.5px;font-weight:800;color:#ffd166;margin-bottom:3px}
#onb-tut .onb-tx p{margin:0;font-size:13px;line-height:1.45;color:#eee8ff}
#onb-tut .onb-tx p b{display:inline;font-weight:800;color:#ffe08a}
#onb-tut .onb-tx p i{display:inline;color:#bfe6ff;font-style:normal;font-weight:700}
#onb-tut .onb-act{flex:none;display:flex;flex-direction:column;gap:5px}
#onb-tut .onb-btn{border:none;border-radius:999px;padding:6px 13px;font:800 12px Inter,system-ui,sans-serif;cursor:pointer;
  background:linear-gradient(180deg,#ffe08a,#f59e0b);color:#1f1100}
#onb-tut .onb-skip{border:1px solid rgba(255,255,255,.25);border-radius:999px;padding:4px 10px;font:700 11px Inter,system-ui,sans-serif;
  cursor:pointer;background:transparent;color:#c9bfe0}

/* 3. telephone : fenetre du Mode Histoire plus serree, « Jouer » en haut du chapitre */
html.short #onb-hist-modal{padding:6px}
html.short #onb-hist-panel{max-height:calc(var(--zh,100vh) - 12px);padding:8px 12px}
html.short .oh-top{margin-bottom:5px}
html.short .oh-top h2{font-size:19px}
html.short .oh-act{padding:6px 10px;margin-bottom:6px;gap:6px}
html.short .oh-cine{padding:4px 9px;font-size:11px}
html.short .oh-acts-nav{margin-bottom:6px}
html.short .oh-atab{padding:4px 10px}
html.short .oh-sub{display:none}
html.short .oh-ch{align-items:flex-start;padding:8px 10px;gap:10px}
html.short #onb-tut .onb-btn,html.short #onb-tut .onb-skip{min-height:36px}
#onb-tut .onb-btn.vise{animation:onbVise 1.1s ease-in-out infinite}
@keyframes onbVise{0%,100%{box-shadow:0 0 0 0 rgba(255,209,102,.9)}50%{box-shadow:0 0 0 6px rgba(255,209,102,.2)}}

/* Pointeur de tutoriel : cercle lumineux qui tourne/pulse + doigt qui clique ! */
#onb-ptr{position:fixed;z-index:72;pointer-events:none;transform:translate(-50%,-50%)}
#onb-ptr .onb-ring{position:absolute;left:50%;top:50%;width:84px;height:84px;margin:-42px 0 0 -42px;border-radius:50%;
  border:3px dashed #ffd166;box-shadow:0 0 18px rgba(255,209,102,.75),inset 0 0 14px rgba(255,209,102,.35);
  animation:onbSpin 2.6s linear infinite}
#onb-ptr .onb-ring2{position:absolute;left:50%;top:50%;width:66px;height:66px;margin:-33px 0 0 -33px;border-radius:50%;
  border:2.5px solid #ffae42;animation:onbRipple 1.2s ease-out infinite}
#onb-ptr .onb-hand{position:absolute;left:14px;top:14px;width:40px;height:40px;filter:drop-shadow(0 4px 8px rgba(0,0,0,.75));
  animation:onbTap .95s ease-in-out infinite;transform-origin:top left}
@keyframes onbSpin{to{transform:rotate(360deg)}}
@keyframes onbRipple{0%{transform:scale(.85);opacity:1}100%{transform:scale(1.45);opacity:0}}
@keyframes onbTap{0%,100%{transform:translate(8px,8px) scale(1)}45%{transform:translate(-2px,-2px) scale(.88)}}

#onb-pro-banner{position:fixed;right:16px;top:110px;z-index:68;pointer-events:none;
  padding:6px 15px;border-radius:999px;background:rgba(16,8,34,.88);border:1.5px solid #c77dff;
  color:#f5eaff;font:800 12px Inter,system-ui,sans-serif;letter-spacing:.04em;box-shadow:0 4px 20px rgba(155,77,255,.4)}

/* CTA central pendant la phase Histoire uniquement */
body:has(.qg-rules) #onb-tut{display:none!important}body:has(.qg-modal-bg) #onb-hist-cta{display:none!important}#onb-hist-cta{position:fixed;left:50%;top:40%;transform:translate(-50%,-50%);z-index:35;
  display:flex;flex-direction:column;align-items:center;gap:4px;padding:14px 28px;border-radius:20px;border:2.5px solid #ffd166;
  background:linear-gradient(160deg,rgba(62,28,108,.96),rgba(24,11,48,.96));color:#fff6ec;font-family:Inter,system-ui,sans-serif;
  box-shadow:0 10px 36px rgba(0,0,0,.65),0 0 32px rgba(255,209,102,.45);cursor:pointer;animation:onbPulse 1.8s ease-in-out infinite}
#onb-hist-cta b{font:400 22px/1.1 Anton,Impact,sans-serif;color:#ffd166;letter-spacing:.03em}
#onb-hist-cta small{font:700 12.5px Inter,system-ui,sans-serif;color:#e9dcff}

/* Masque l'ancien bouton flottant Histoire à deux sur le QG */
.h2flot{display:none!important}
/* Barre permanente sur le QG : Mode Histoire (grand visuel doré) + Quêtes du jour + Cadeau du jour */
#onb-qg-dock{position:fixed;left:calc(12px + var(--sl,0px));top:calc(62px + var(--st,0px));z-index:50;display:flex;flex-direction:column;gap:8px;font-family:Inter,system-ui,sans-serif}
#onb-qg-dock button{position:relative;display:flex;align-items:center;gap:10px;padding:10px 16px;border-radius:14px;
  border:1.5px solid rgba(255,209,102,.65);background:linear-gradient(155deg,rgba(32,18,64,.93),rgba(14,8,32,.95));
  color:#fff6ec;font:800 13.5px Inter,system-ui,sans-serif;cursor:pointer;box-shadow:0 5px 18px rgba(0,0,0,.55);
  transition:transform .14s,border-color .14s,box-shadow .14s;text-align:left}
#onb-qg-dock button:hover{border-color:#ffd166;transform:translateY(-1px) scale(1.02)}
#onb-qg-dock button.oh-hero{min-width:220px;padding:13px 16px;border-radius:18px;border:2px solid #ffd166;
  background:linear-gradient(145deg,rgba(72,32,126,.95),rgba(24,11,48,.96));
  box-shadow:0 10px 30px rgba(0,0,0,.62),0 0 24px rgba(255,209,102,.32)}
#onb-qg-dock button.oh-hero:hover{box-shadow:0 12px 34px rgba(0,0,0,.68),0 0 32px rgba(255,209,102,.52)}
#onb-qg-dock .oh-hico{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;font-size:22px;flex:none;
  background:radial-gradient(circle,rgba(255,209,102,.35),rgba(255,179,71,.08));border:1.5px solid rgba(255,209,102,.7);
  color:#ffd166;text-shadow:0 0 12px rgba(255,209,102,.7)}
#onb-qg-dock .oh-htxt{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
#onb-qg-dock .oh-htxt b{font:400 19px/1.05 Anton,Impact,sans-serif;color:#ffd166;letter-spacing:.5px;text-shadow:0 2px 6px rgba(0,0,0,.45)}
#onb-qg-dock .oh-htxt small{font:700 11px Inter,sans-serif;color:#e5dcf8}
#onb-qg-dock .oh-arr{font-size:19px;font-weight:900;color:#ffd166;opacity:.85}
#onb-qg-dock .od-row{display:flex;flex-direction:column;gap:7px}
#onb-qg-dock .od-ico{font-size:16px;line-height:1}
#onb-qg-dock .od-row button:has(.od-dot){padding-right:24px}
#onb-qg-dock .od-dot{position:absolute;top:-6px;right:-6px;min-width:19px;height:19px;padding:0 5px;border-radius:99px;background:#ff3b5c;
  color:#fff;font:900 11px/19px Inter,sans-serif;text-align:center;box-shadow:0 0 0 2px #140b26;animation:onbBounce 1.2s infinite}
html.short #onb-qg-dock{left:calc(8px + var(--sl,0px));top:calc(46px + var(--st,0px));gap:5px}
/* v251 : le menu de gauche ne passe plus devant une fenêtre de l'accueil (Règles, Sanctuaire…) */
body:has(.qg-modal-bg) #onb-qg-dock{visibility:hidden}
html.short #onb-qg-dock button{padding:6px 10px;border-radius:11px;font-size:11.5px;gap:6px}html.short #onb-qg-dock .od-row button:has(.od-dot){padding-right:24px}
html.short #onb-qg-dock button.oh-hero{min-width:0;padding:7px 10px;border-radius:12px}
html.short #onb-qg-dock .oh-hico{width:26px;height:26px;font-size:15px;border-radius:8px}
html.short #onb-qg-dock .oh-htxt b{font-size:14px}
html.short #onb-qg-dock .oh-htxt small,html.short #onb-qg-dock .oh-arr{display:none}
html.short #onb-qg-dock .od-row{gap:5px}
html.short #onb-qg-dock .od-ico{font-size:14px}
/* v338 : la Boutique, juste sous l'Histoire, en or plein. Quêtes et Cadeau partagent une ligne pour garder la hauteur d'avant. */
#onb-qg-dock button.oh-shop{padding:9px 16px 9px 10px;border-color:#fff0b8;color:#3a1602;overflow:hidden;
  background:linear-gradient(180deg,#ffe48f 0%,#ffc247 46%,#f0922a 100%);
  box-shadow:0 10px 28px rgba(0,0,0,.55),0 0 26px rgba(255,178,60,.55),inset 0 1px 0 rgba(255,255,255,.75)}
#onb-qg-dock button.oh-shop:hover{border-color:#fff;box-shadow:0 12px 32px rgba(0,0,0,.6),0 0 36px rgba(255,190,80,.8),inset 0 1px 0 rgba(255,255,255,.85)}
#onb-qg-dock .oh-shop::after{content:'';position:absolute;top:-30%;bottom:-30%;left:-40%;width:26%;transform:skewX(-20deg);pointer-events:none;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.62),transparent);animation:ohReflet 5.5s ease-in-out 1.5s infinite}
@keyframes ohReflet{0%,72%{left:-40%}100%{left:125%}}
#onb-qg-dock .oh-coffre{width:46px;height:42px;flex:none;display:grid;place-items:center}
#onb-qg-dock .oh-coffre img{width:54px;height:54px;max-width:none;object-fit:contain;display:block;filter:drop-shadow(0 3px 5px rgba(70,25,0,.55))}
#onb-qg-dock .oh-shop .oh-htxt b{color:#441a02;text-shadow:0 1px 0 rgba(255,255,255,.5)}
#onb-qg-dock .oh-shop .oh-htxt small{color:#5f2c06;font-weight:800}
#onb-qg-dock .oh-shop .oh-arr{color:#5a2604}
#onb-qg-dock .od-row{display:grid;grid-template-columns:1fr 1fr}
#onb-qg-dock #onb-btn-evt,#onb-qg-dock .od-row:not(:has(#onb-btn-quests)) #onb-btn-daily{grid-column:1/-1}
#onb-qg-dock #onb-btn-quests,#onb-qg-dock .od-row:has(#onb-btn-quests) #onb-btn-daily{padding-left:12px;padding-right:12px;gap:8px;white-space:nowrap}
html.short #onb-qg-dock button.oh-shop{padding:4px 10px 4px 6px}
html.short #onb-qg-dock .oh-coffre{width:30px;height:27px}
html.short #onb-qg-dock .oh-coffre img{width:36px;height:36px}
html.short #onb-qg-dock #onb-btn-quests,html.short #onb-qg-dock .od-row:has(#onb-btn-quests) #onb-btn-daily{padding-left:8px;padding-right:8px;gap:5px}
@media(prefers-reduced-motion:reduce){#onb-qg-dock .oh-shop::after{animation:none;display:none}}
@keyframes onbBounce{50%{transform:scale(1.2)}}
@media(prefers-reduced-motion:reduce){#onb-hist-cta,#onb-qg-dock .od-dot{animation:none!important}#onb-qg-dock button{transition:none!important}}

/* Modales Histoire & Cadeau du jour */
#onb-hist-modal,#onb-daily-modal{position:fixed;inset:0;z-index:80;background:rgba(8,4,20,.88);backdrop-filter:blur(6px);
  display:grid;place-items:center;padding:14px;font-family:Inter,system-ui,sans-serif;color:#fff6ec}
#onb-hist-panel,#onb-daily-panel{width:min(820px,100%);max-height:calc(100vh - 28px);overflow:auto;background:linear-gradient(160deg,#1f133e,#110a24);
  border:2px solid #ffd166;border-radius:20px;padding:18px 20px;box-shadow:0 14px 48px rgba(0,0,0,.75)}
.oh-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}
.oh-top h2{margin:0;font:400 26px/1.1 Anton,Impact,sans-serif;color:#ffd166}
.oh-sub{margin:0 0 12px;font-size:13px;color:#d6ccf0;line-height:1.42}
.oh-act{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:12px 15px;margin-bottom:14px;border-radius:14px;
  background:linear-gradient(135deg,rgba(124,58,237,.22),rgba(255,209,102,.1));border:1.5px solid rgba(255,209,102,.42)}
.oh-act-l b{display:block;font:800 13.5px Inter,sans-serif;color:#ffd166;letter-spacing:.03em;text-transform:uppercase}
.oh-gems{display:flex;align-items:center;gap:7px;margin-top:6px}
.oh-gem{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:11px;border:1.5px solid rgba(255,255,255,.22);
  background:rgba(255,255,255,.06);color:rgba(255,255,255,.35)}
.oh-gem.on{border-color:var(--gc,#ffd166);background:color-mix(in srgb,var(--gc,#ffd166) 28%,#120826);color:#fff;box-shadow:0 0 12px var(--gc,#ffd166)}
.oh-gems span.oh-gtxt{font:800 12px Inter,sans-serif;color:#eee8ff;margin-left:4px}
.oh-act-r{display:flex;flex-wrap:wrap;gap:8px}
.oh-cine{border:1.5px solid rgba(255,209,102,.55);background:rgba(255,209,102,.12);color:#ffe8a3;border-radius:999px;padding:7px 13px;
  font:800 12px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap}
.oh-cine:hover{background:rgba(255,209,102,.24);border-color:#ffd166}
.oh-cine:disabled{opacity:.38;cursor:default}
.oh-acts-nav{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 12px}
.oh-atab{border:1.5px solid rgba(255,255,255,.18);background:rgba(255,255,255,.05);color:#cfc5eb;border-radius:999px;padding:6px 13px;font:800 12px Inter,system-ui,sans-serif;cursor:pointer}
.oh-atab.on{border-color:#ffd166;background:rgba(255,209,102,.18);color:#ffe8a3;box-shadow:0 0 14px rgba(255,209,102,.22)}
.oh-list{display:grid;gap:11px}
.oh-ch{display:flex;align-items:center;gap:14px;padding:13px 15px;border-radius:15px;
  background:rgba(255,255,255,.05);border:1.5px solid rgba(255,255,255,.12)}
.oh-ch.cur{border-color:#ffd166;background:linear-gradient(135deg,rgba(255,209,102,.12),rgba(255,255,255,.04));box-shadow:0 0 22px rgba(255,209,102,.14)}
.oh-ch.done{border-color:#5fbf4e;background:rgba(95,191,78,.09)}
.oh-ch.lock{opacity:.52}
.oh-por{flex:none;width:58px;height:58px;border-radius:14px;overflow:hidden;border:2px solid var(--ec,#ffd166);
  background:rgba(0,0,0,.35);box-shadow:0 0 14px color-mix(in srgb,var(--ec,#ffd166) 35%,transparent)}
.oh-por .por{width:100%;height:100%;border:none;margin:0}
.oh-ch.lock .oh-por{filter:grayscale(1) brightness(.6)}
.oh-body{flex:1 1 auto;min-width:0}
.oh-body b{display:block;font-size:15px;color:#fff6ec}
.oh-body small{display:block;font-size:12px;color:#cfc5eb;margin-top:2px}
.oh-lore{margin:5px 0 6px;font-size:12px;line-height:1.38;color:#dfd7f5;opacity:.92}
.oh-steps{display:flex;align-items:center;gap:5px;margin:4px 0 6px}
.oh-dot{width:20px;height:18px;border-radius:6px;display:grid;place-items:center;font:800 10px Inter,sans-serif;
  background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16);color:#9ca3af}
.oh-dot.ok{background:rgba(95,191,78,.28);border-color:#5fbf4e;color:#d8ffd0}
.oh-dot.cur{background:rgba(255,209,102,.28);border-color:#ffd166;color:#fff3c4;box-shadow:0 0 8px rgba(255,209,102,.4)}
.oh-dot.boss{width:auto;padding:0 6px}
.oh-rew{display:inline-block;font-size:11.5px;font-weight:800;color:#ffd166}
.oh-btns{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:6px}
.oh-go{flex:none;border:none;border-radius:999px;padding:9px 18px;font:800 13px Inter,system-ui,sans-serif;
  background:linear-gradient(180deg,#ffe08a,#f59e0b);color:#1f1100;cursor:pointer;white-space:nowrap}
.oh-go:disabled{opacity:.45;cursor:default}
.oh-x{border:1.5px solid rgba(255,255,255,.3);background:transparent;color:#fff;border-radius:999px;padding:6px 14px;font:700 13px Inter,system-ui,sans-serif;cursor:pointer}
@media(max-width:600px){.oh-ch{flex-wrap:wrap}.oh-btns{width:100%;flex-direction:row;justify-content:flex-end}}
html.rot .oh-ch{flex-wrap:nowrap}html.rot .oh-btns{width:auto;flex-direction:column;justify-content:flex-start}

.od-prog{display:flex;align-items:center;gap:12px;margin:0 0 14px;padding:8px 14px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,209,102,.22);font-size:12.5px;color:#dfd7f7}
.od-prog b{color:#ffd166}
.od-pbar{flex:1;height:7px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden}
.od-pbar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#f59e0b,#ffd166,#c084fc);box-shadow:0 0 10px rgba(255,209,102,.45)}
.od-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:11px;margin-bottom:16px}
.od-card{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;gap:7px;padding:14px 10px 12px;border-radius:16px;
  background:linear-gradient(165deg,rgba(42,26,82,.75),rgba(18,11,38,.92));border:1.5px solid color-mix(in srgb,var(--dc,#ffd166) 32%,rgba(255,255,255,.12));
  box-shadow:0 8px 22px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.1);overflow:hidden}
.od-card::before{content:'';position:absolute;inset:0 0 auto 0;height:3px;background:linear-gradient(90deg,transparent,var(--dc,#ffd166),transparent);opacity:.85}
.od-card.grand{grid-column:span 2;flex-direction:row;text-align:left;padding:14px 18px;gap:16px;
  background:linear-gradient(135deg,rgba(124,58,237,.35),rgba(46,16,101,.88) 55%,rgba(245,158,11,.22));
  border-color:rgba(255,209,102,.65);box-shadow:0 10px 28px rgba(0,0,0,.45),0 0 24px rgba(192,132,252,.22)}
.od-card.grand .od-d{position:absolute;top:9px;right:12px;padding:2px 9px;border-radius:99px;background:linear-gradient(90deg,#ffe08a,#f59e0b);color:#1f1100;font-size:10.5px}
.od-card.grand .od-ic{width:64px;height:64px}
.od-card.grand .od-ic svg{width:52px;height:52px}
.od-card.grand small{font-size:13.5px;font-weight:800;color:#fff7e6}
.od-card.cur{border-color:#ffd166;background:linear-gradient(165deg,rgba(255,209,102,.2),rgba(32,18,68,.95));box-shadow:0 0 24px rgba(255,209,102,.35)}
.od-card.done{border-color:rgba(95,191,78,.55);background:linear-gradient(165deg,rgba(34,74,46,.32),rgba(16,12,34,.88))}
.od-d{font:800 11px Inter,sans-serif;color:var(--dc,#ffd166);text-transform:uppercase;letter-spacing:.6px}
.od-ic{width:50px;height:50px;border-radius:14px;display:grid;place-items:center;flex:none;
  background:radial-gradient(circle at 35% 30%,color-mix(in srgb,var(--dc,#ffd166) 28%,transparent),rgba(8,5,20,.55));
  border:1px solid color-mix(in srgb,var(--dc,#ffd166) 42%,transparent)}
.od-ic svg,.od-ic img.onb-art{width:46px;height:46px;display:block;border-radius:11px;object-fit:cover;box-shadow:0 4px 12px rgba(0,0,0,.55),0 0 0 1.5px rgba(255,216,130,.38)}
.od-card.grand .od-ic img.onb-art{width:58px;height:58px;border-radius:13px;box-shadow:0 4px 16px rgba(192,132,252,.5),0 0 0 2px #ffd166}
.onb-art.hd{width:30px;height:30px;border-radius:8px;object-fit:cover;flex:none;box-shadow:0 2px 8px rgba(0,0,0,.5),0 0 0 1px rgba(255,209,102,.5)}
#onb-qg-dock .oh-hico{overflow:hidden;padding:0}
#onb-qg-dock .oh-hico img{width:100%;height:100%;object-fit:cover;display:block;border-radius:inherit}
#onb-qg-dock .od-ico{display:inline-flex;align-items:center}
#onb-qg-dock .od-ico img{width:20px;height:20px;border-radius:5px;object-fit:cover;display:block;box-shadow:0 1px 4px rgba(0,0,0,.6),0 0 0 1px rgba(255,216,130,.35)}
html.short .od-ic img.onb-art{width:32px;height:32px;border-radius:8px}
html.short .od-card.grand .od-ic img.onb-art{width:40px;height:40px}
html.short #onb-qg-dock .od-ico img{width:16px;height:16px}
.od-txt{display:flex;flex-direction:column;gap:4px;min-width:0}
.od-card small{font-size:12px;font-weight:700;color:#f3eeff;line-height:1.28}
.od-card em{font-style:normal;font-size:11px;font-weight:800;color:#9ca3af}
.od-card em.ok{color:#7cf2a3}
.od-card em.go{color:#ffd166}
.od-foot{display:flex;justify-content:center}
.od-wait{padding:7px 16px;border-radius:99px;background:rgba(124,242,163,.12);border:1px solid rgba(124,242,163,.35);font-size:12.5px;color:#9bf7be;font-weight:700}
@media(max-width:640px){.od-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.od-card.grand{grid-column:span 2}}
/* v251 : cadeau du jour sur téléphone couché : cartes plus basses, et le bouton reste toujours visible en bas */
html.short #onb-daily-panel{padding:10px 14px 0;max-height:calc(var(--zh,100vh) - 16px)}
html.short #onb-daily-panel .oh-top{margin-bottom:6px}
html.short .od-grid{gap:7px;margin-bottom:6px}
html.short .od-card{padding:8px 8px 7px;gap:4px;border-radius:12px}
html.short .od-ic{width:34px;height:34px;border-radius:10px}
html.short .od-ic svg{width:26px;height:26px}
html.short .od-card.grand{padding:8px 14px}
html.short .od-card.grand .od-ic{width:44px;height:44px}
html.short .od-card.grand .od-ic svg{width:34px;height:34px}
html.short .od-card small{font-size:11px;line-height:1.2}
html.short .od-foot{position:sticky;bottom:0;z-index:2;padding:8px 0 10px;background:linear-gradient(180deg,rgba(20,12,43,0),#150d2c 34%)}

/* Carte de transition dramatique « 1 000 ANS PLUS TARD… » entre le Scellement d'Abysmalis et la Cinématique 01 */
#onb-timecard{position:fixed;inset:0;z-index:2147483500;background:#030108;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;padding:24px;font-family:Inter,system-ui,sans-serif;opacity:0;animation:onbTcIn .55s ease forwards}
#onb-timecard.out{opacity:0!important;transition:opacity .55s ease}
#onb-timecard small{font:800 13px/1 Inter,sans-serif;letter-spacing:.28em;text-transform:uppercase;color:#c084fc}
#onb-timecard h1{margin:0;font:400 clamp(36px,7vw,76px)/1.05 Anton,Impact,sans-serif;letter-spacing:.06em;color:#fff7e8;text-shadow:0 0 38px rgba(192,132,252,.55),0 6px 24px rgba(0,0,0,.9)}
#onb-timecard p{margin:4px 0 0;max-width:560px;font:600 16px/1.5 Inter,sans-serif;color:#d8ccf0}
@keyframes onbTcIn{to{opacity:1}}

@keyframes onbIn{from{opacity:0;transform:translate(-50%,14px) scale(.95)}to{opacity:1;transform:translate(-50%,0) scale(1)}}
@keyframes onbPulse{0%,100%{transform:translate(-50%,-50%) scale(1)}50%{transform:translate(-50%,-50%) scale(1.04)}}
`;
    document.head.appendChild(s);
  }

  function getHistStage(SV) {
    if (!SV) return 0;
    return Math.max(SV.histCh1Done ? 6 : 0, SV.histStage | 0);
  }

  function isFreshSave(SV) {
    if (!SV) return false;
    if (SV.prologueDone) return false;
    if ((SV.stage | 0) > 0 || (SV.histStage | 0) > 0 || (SV.cx | 0) > 0 || SV.pvp || SV.guild) return false;
    /* v282 : SV.ct (compteurs de quêtes) monte pendant le Prologue lui-même : ne plus le regarder, sinon recharger au milieu du Prologue le faisait perdre pour toujours */
    return true;
  }

  function isStoryOnlyPhase(SV) {
    if (!SV) return false;
    // Un joueur déjà avancé (campagne commencée, 4+ dragons, ou XP > 300) ne doit JAMAIS avoir les boutons du QG masqués !
    if ((SV.stage | 0) >= 1) return false;
    if (SV.owned && Object.keys(SV.owned).length >= 4) return false;
    if ((SV.xp | 0) >= 300) return false;
    if (SV.histCh1Done || getHistStage(SV) >= 6) return false;
    if (SV.debl && SV.debl.acq && SV.debl.acq.camp) return false;
    return true;
  }

  /* ==================== 1. LES 5 FONDATEURS PRIMORDIAUX & PROLOGUE 3D VS ABYSMALIS ==================== */
  const PRO_FOUNDERS = ['fond_feu', 'fond_eau', 'fond_nature', 'fond_lumiere', 'fond_ombre'];
  const PRO_BOSS = 'dj_abysmalis';
  const PRO_BOSS_SCALE = 1.22, PRO_CAM = [1.14, 0.45];
  let _foundersReg = false;

  function registerFounders() {
    const ART = J('ART');
    if (ART) {
      Object.assign(ART, { fond_feu: 32, fond_eau: 30, fond_nature: 34, fond_lumiere: 34, fond_ombre: 34, dj_abysmalis: 30 });
    }
    if (_foundersReg) return;
    const R = J('R'), hit = J('hit'), addEff = J('addEff'), heal = J('heal'), shield = J('shield'), tm = J('tm'), allies = J('allies'), foes = J('foes'), dispel = J('dispel');
    if (!R || !hit) return;
    _foundersReg = true;
    const list = [
      {
        id: 'fond_feu', name: 'Pyrothar, Premier du Brasier', role: 'Fondateur · Feu', el: 'feu', rar: 'L', cls: 'Attaquant', npc: 1, x: 1, fondateur: 1,
        hp: 2600, atk: 245, def: 78, spd: 260, crit: 0.35,
        look: { c: '#5c180e', c2: '#ffb830', c3: '#ff5214', wc: '#8c220c', eye: '#ffd166', horn: 'curved', wing: 'big', tip: 'spade', spk: 'cone', size: 1.32, neck: 1.24, tailL: 1.35, glow: 1 },
        basic:   { n: 'Griffe de Caldeira', t: 'enemy', d: '160 % de dégâts + BRÛLURE.', f: (u, t) => { if (hit(u, t, 1.6).ok) addEff(t, 'burn', 2); }, a: ['claw', { c: ['#ff5214', '#ffd166'] }] },
        special: { n: 'Météore Royal', cd: 2, t: 'enemy', d: '240 % de dégâts + DÉF−.', f: (u, t) => { if (hit(u, t, 2.4).ok) { addEff(t, 'burn', 2); addEff(t, 'defDown', 2); } }, a: ['proj', { c: ['#ff5214', '#ffd166'], arc: 0 }] },
        ult:     { n: 'Jugement de la Première Flamme', t: 'enemy', d: 'Cataclysme de magma royal (420 % + BRÛLURE & DÉF−).', f: (u, t) => { if (hit(u, t, 4.2).ok) { addEff(t, 'burn', 3); addEff(t, 'defDown', 2); } }, a: ['meteor', { c: ['#ff5214', '#ffd166'] }] },
        passive: { n: 'Couronne de Braise', d: 'Premier Souverain du Brasier · Il y a 1 000 ans.' }
      },
      {
        id: 'fond_eau', name: 'Océanar, Souverain des Marées', role: 'Fondateur · Eau', el: 'eau', rar: 'L', cls: 'Contrôle', npc: 1, x: 1, fondateur: 1,
        hp: 2550, atk: 225, def: 82, spd: 252, crit: 0.30,
        look: { c: '#134875', c2: '#b8f2ff', c3: '#38bdf8', wc: '#1b6aa8', eye: '#7ee8ff', horn: 'crystal', wing: 'fin', tip: 'fin', spk: 'crystal', size: 1.30, neck: 1.32, tailL: 1.42, glow: 1 },
        basic:   { n: 'Croc des Abysses', t: 'enemy', d: '150 % de dégâts et −20 % jauge.', f: (u, t) => { if (hit(u, t, 1.5).ok) tm(t, -20); }, a: ['bite', { c: ['#38bdf8', '#e0f7ff'] }] },
        special: { n: 'Maelström Primordial', cd: 2, t: 'enemy', d: '220 % de dégâts + ATQ−.', f: (u, t) => { if (hit(u, t, 2.2).ok) { addEff(t, 'offDown', 2); tm(t, -30); } }, a: ['wave', { c: ['#38bdf8', '#b8f2ff'] }] },
        ult:     { n: 'Déluge des Origines', t: 'enemy', d: 'Raz-de-marée saphir (390 % + −40 % jauge).', f: (u, t) => { if (hit(u, t, 3.9).ok) { tm(t, -40); addEff(t, 'offDown', 2); } }, a: ['storm', { c: ['#38bdf8', '#e0f7ff'] }] },
        passive: { n: 'Diadème des Profondeurs', d: 'Premier Souverain des Marées · Il y a 1 000 ans.' }
      },
      {
        id: 'fond_nature', name: 'Sylvérian, Gardien des Origines', role: 'Fondateur · Nature', el: 'nature', rar: 'L', cls: 'Soutien', npc: 1, x: 1, fondateur: 1,
        hp: 2800, atk: 215, def: 88, spd: 240, crit: 0.28,
        look: { c: '#1d5c32', c2: '#d4af37', c3: '#4ade80', wc: '#2a7a46', eye: '#a3ff88', horn: 'curved', wing: 'leaf', tip: 'leaf', spk: 'thorn', size: 1.32, bulk: 1.12, tailL: 1.30, glow: 1 },
        basic:   { n: 'Ronce Millénaire', t: 'enemy', d: '150 % de dégâts + Poison.', f: (u, t) => { if (hit(u, t, 1.5).ok) addEff(t, 'scandal', 2); }, a: ['proj', { c: ['#4ade80', '#ffd166'] }] },
        special: { n: 'Sève des Fondateurs', cd: 2, t: 'allAllies', d: 'Soigne et protège les 5 Fondateurs.', f: (u) => { allies(u).forEach(a => { heal(a, 0.25); shield(a, 0.22); addEff(a, 'offUp', 2); }); }, a: ['aura', { c: ['#4ade80', '#ffd166'] }] },
        ult:     { n: 'Courroux de l’Arbre-Monde', t: 'enemy', d: '360 % de dégâts + soin et bouclier aux alliés.', f: (u, t) => { hit(u, t, 3.6); allies(u).forEach(a => { heal(a, 0.2); shield(a, 0.2); }); }, a: ['bloom', { c: ['#4ade80', '#ffd166'] }] },
        passive: { n: 'Ramures d’Émeraude', d: 'Premier Gardien de la Forêt · Il y a 1 000 ans.' }
      },
      {
        id: 'fond_lumiere', name: 'Aurélios, Lame de la Première Aube', role: 'Fondateur · Lumière', el: 'lumiere', rar: 'L', cls: 'Meneur', npc: 1, x: 1, fondateur: 1,
        hp: 2650, atk: 240, def: 84, spd: 272, crit: 0.35,
        look: { c: '#f2eadc', c2: '#ffd166', c3: '#ffffff', wc: '#ffe7a0', eye: '#fff8d6', horn: 'curved', wing: 'feather', tip: 'star', spk: 'fin', size: 1.34, neck: 1.25, tailL: 1.32, glow: 1 },
        basic:   { n: 'Éclat du Zénith', t: 'enemy', d: '160 % de dégâts et +15 % jauge.', f: (u, t) => { hit(u, t, 1.6); tm(u, 15, 1); }, a: ['beam', { c: ['#ffd166', '#ffffff'] }] },
        special: { n: 'Serment de l’Aube', cd: 2, t: 'allAllies', d: 'ATQ+ et +25 % jauge aux 5 Fondateurs.', f: (u) => { allies(u).forEach(a => { addEff(a, 'offUp', 2); if (a !== u) tm(a, 25, 1); }); }, a: ['aura', { c: ['#ffd166', '#ffffff'] }] },
        ult:     { n: 'Sentence Solaire', t: 'enemy', d: 'Rayon séraphique pur (440 % + Purge & DÉF−).', f: (u, t) => { dispel(t); if (hit(u, t, 4.4).ok) addEff(t, 'defDown', 2); }, a: ['beam', { c: ['#ffd166', '#ffffff'] }] },
        passive: { n: 'Auréole Primordiale', d: 'Première Lame de l’Aube · Il y a 1 000 ans.' }
      },
      {
        id: 'fond_ombre', name: 'Nocthéris, Gardien du Premier Crépuscule', role: 'Fondateur · Ombre', el: 'ombre', rar: 'L', cls: 'Attaquant', npc: 1, x: 1, fondateur: 1,
        hp: 2550, atk: 245, def: 78, spd: 248, crit: 0.35,
        look: { c: '#351d66', c2: '#d8e2f0', c3: '#c084fc', wc: '#4f2894', eye: '#e9d5ff', horn: 'curved', wing: 'bat', tip: 'star', spk: 'crystal', size: 1.30, neck: 1.24, tailL: 1.35, glow: 1 },
        basic:   { n: 'Griffe de Minuit', t: 'enemy', d: '160 % de dégâts + DÉF−.', f: (u, t) => { if (hit(u, t, 1.6).ok) addEff(t, 'defDown', 2); }, a: ['claw', { c: ['#c084fc', '#e2e8f0'] }] },
        special: { n: 'Voile d’Argent', cd: 2, t: 'enemy', d: '235 % de dégâts + ATQ−.', f: (u, t) => { if (hit(u, t, 2.35).ok) { addEff(t, 'offDown', 2); addEff(t, 'defDown', 2); } }, a: ['proj', { c: ['#c084fc', '#e2e8f0'], arc: 0 }] },
        ult:     { n: 'Éclipse des Fondateurs', t: 'enemy', d: 'Frappe lunaire souveraine (420 % + DÉF− & ATQ−).', f: (u, t) => { if (hit(u, t, 4.2).ok) { addEff(t, 'defDown', 2); addEff(t, 'offDown', 2); } }, a: ['devour', { c: ['#c084fc', '#e2e8f0'] }] },
        passive: { n: 'Croissant d’Argent', d: 'Ancêtre noble d’Érèbe et Nihil · Il y a 1 000 ans.' }
      }
    ];
    list.forEach(d => { if (!R.some(x => x.id === d.id)) R.push(d); });
  }

  /* Ornements 3D royaux sculptés & textures PBR dédiées aux 5 Fondateurs (délégués à fondateurs_3d.js) */
  function dressFounder3D(m, c) {
    if (!m || !c) return;
    if (window.Fondateurs3D && typeof Fondateurs3D.dress === 'function') {
      Fondateurs3D.dress(m, c);
    }
  }

  function proCam(on) {
    try {
      const T3 = J('T3'), c = T3 && T3.cam0; if (!c) return;
      proVue(on);
      if (on && !c.proRecul) { c.multiplyScalar(PRO_CAM[0]); c.y += PRO_CAM[1]; c.proRecul = 1; }
      else if (!on && c.proRecul) { c.y -= PRO_CAM[1]; c.multiplyScalar(1 / PRO_CAM[0]); c.proRecul = 0; }
    } catch (e) { }
  }
  /* au telephone, le combat est remonte de 16 % (resize) : pendant le Prologue il ne l'est que de 4 % */
  function proVue(on) {
    try {
      const T3 = J('T3'), c = T3 && T3.camera, v = c && c.view; if (!v || !v.enabled) return;
      const y = v.fullHeight * 0.04;
      if (on && document.documentElement.classList.contains('short')) { if (Math.abs(v.offsetY - y) > .5) { c.proVo = v.offsetY; v.offsetY = y; c.updateProjectionMatrix(); } }
      else if (c.proVo != null) { if (Math.abs(v.offsetY - y) <= .5) { v.offsetY = c.proVo; c.updateProjectionMatrix(); } c.proVo = null; }
    } catch (e) { }
  }
  function proReady() { return true; }

  let opening=false;
  function startPrologue(afterOpening=false) {
    if(opening)return true;
    registerFounders();
    const SV = J('SV'), S = J('S'), beginBattle = J('beginBattle'), render = J('render'), byId = J('byId');
    if (!SV || !S || !beginBattle || st.inPrologue) return false;
    if(!afterOpening&&window.Chroniques3D&&J('V')){
      opening=true;
      try{
        if(Chroniques3D.open(J,()=>{opening=false;if(J('SV')===SV&&J('S').screen==='home')startPrologue(true)}))return true;
      }catch(err){console.warn('Prologue 3D',err)}
      opening=false;
    }
    st.inPrologue = true;
    st.proLaunched = true;
    st.proCrushing = false;
    st.proTutFerme = false;
    st.proVus = new Set(); st.proAct = null;
    st.histOpen = false;
    removeEl('onb-hist-modal');
    removeEl('onb-daily-modal');

    // Les 5 Fondateurs Primordiaux (1 de chaque élément, niveau max, ultimes prêts à 100 % !)
    const heroes = PRO_FOUNDERS.map(id => ({ id, l: 90, s: 5, en0: 100 }));
    // Le vrai boss ultime du Donjon : Abysmalis (échelle boss 1.35 : imposant mais 100 % cadré à l'écran !)
    const bossId = (byId && byId(PRO_BOSS)) ? PRO_BOSS : 'nihil';
    const boss = [{ id: bossId, l: 75, boss: true, sc: 1.35, eh: 23, ax: 0.48, k: 99 }];
    beginBattle('solo', [heroes, boss], 'nuit', ['Les 5 Fondateurs', 'Abysmalis'], {
      kind: 'prologue',
      stage: 0,
      waves: [boss],
      wave: 0
    });
    const G = J('G');
    if (G) {
      G.log = ['<b>PROLOGUE · IL Y A 1 000 ANS</b> — Abysmalis, jadis humain, prend la forme des dragons qu’il a massacrés. Ses neuf Seigneurs marchent sur les Clans. Incarne les <b>5 Fondateurs</b> et scelle leur empereur !'];
      try {
        const un = (G.units || []).find(u => u.team === 1);
        if (un && un.m && un.m.base) un.m.base.scale.setScalar(PRO_BOSS_SCALE);
      } catch (e) { }
      proCam(true);
      // Laisser le premier rendu et ses shaders passer avant le téléchargement du film.
      setTimeout(() => { if (st.inPrologue && !st.proCrushing && J('G') === G) window.Scellement?.prepare?.(); }, 1800);
    }
    try {
      const banner = J('banner');
      if (banner) { let n = 0; const quand = () => { if (!st.inPrologue) return; if (document.querySelector('#ad-boot,#abyss-opening') && ++n < 100) { setTimeout(quand, 150); return; } setTimeout(() => { if (st.inPrologue) banner('IL Y A 1 000 ANS · ABYSMALIS', 1, 'Déchaîne les ultimes des 5 Fondateurs pour le sceller !'); const t = st.inPrologue && [...document.querySelectorAll('#fx .cast.ult')].pop(); if (t) { t.id = 'onb-pro-titre'; document.addEventListener('click', () => t.remove(), { once: true, capture: true }); } }, 350); }; setTimeout(quand, 350); }
    } catch (e) { }
    if (render) render();
    updateOverlays();
    return true;
  }

  function showTimeJumpCard(onDone) {
    removeEl('onb-timecard');
    const tc = document.createElement('div');
    tc.id = 'onb-timecard';
    tc.innerHTML = `<small>Chroniques de la Citadelle</small><h1>1 000 ANS PLUS TARD…</h1><p>Les descendants des Cinq Fondateurs ont oublié leur serment. La guerre des Clans embrase le monde.</p>`;
    document.body.appendChild(tc);
    setTimeout(() => {
      try { if (onDone) onDone(); } catch (e) { console.error('Onboarding carton', e); }
      // Le carton ne s'efface qu'une fois la cinématique opaque (appareil lent : son fondu démarre en retard) : le village ne se voit pas à travers.
      const sort = n => {
        const c = document.querySelector('.caaa-ov');
        if (c && n < 60 && +getComputedStyle(c).opacity < .99) { setTimeout(sort, 50, n + 1); return; }
        tc.classList.add('out');
        setTimeout(() => tc.remove(), 560);
      };
      setTimeout(sort, 420, 0);
    }, 2800);
  }

  async function triggerAbysmalisSeal() {
    if (st.proCrushing) return;
    st.proCrushing = true;
    const G = J('G'), SV = J('SV');
    /* plus aucun tour ni clic pendant la scene (checkEnd() rend la main tant que G.waving) */
    if (G) { G.waving = true; G.busy = true; G.sel = null; }
    removeEl('onb-tut'); removeEl('onb-ptr'); st.ptrTarget = null;
    try { const r0 = J('render'); if (r0) r0(); } catch (e) { }
    try {
      const banner = J('banner'), shake = J('shake'), flash = J('flash'), wait = J('wait'), sfx = J('sfx'), leave = J('leave'), save = J('save'), render = J('render'), wp = J('wp');
      /* v290 : la vraie scène du Scellement (scellement.js, ≈ 12 s). Elle rend la main avec le même état que l'ancien bloc
         (Abysmalis à terre, G.over, G.winner = 0). Sans ce fichier : l'ancienne scène courte, telle quelle. */
      if (window.Scellement && Scellement.joue) {
        await Scellement.joue({ J, G, st });
      } else {
        if (banner) banner('« PAR LES CINQ ÉLÉMENTS — SCELLEZ-LE ! »', 0, 'Les Cinq Fondateurs unissent leurs flammes contre Abysmalis');
        if (sfx) sfx('ult');
        if (wait) await wait(550);

        // 5 rayons élémentaires des 5 Fondateurs convergent sur Abysmalis !
        const bossU = G && G.units ? G.units.find(u => u.team === 1) : null;
        const bossPos = bossU && wp ? wp(bossU, 1.4) : null;
        const cols = ['#ff6a2a', '#38bdf8', '#4ade80', '#ffd166', '#c084fc'];
        if (flash) flash('#ffd166aa');
        if (shake) shake(1200);
        if (window.Vfx && bossPos && G && G.units) {
          G.units.filter(u => u.team === 0).forEach((u, idx) => {
            try {
              const c = cols[idx % cols.length];
              if (Vfx.beam && wp) Vfx.beam(wp(u, 1.8), bossPos, c, 0.28, 750);
              if (Vfx.impact) Vfx.impact(bossPos, c, 14);
            } catch (e) { }
          });
        }
        if (wait) await wait(650);

        // Abysmalis s'enfonce dans le puits d'obsidienne du Donjon !
        if (bossU) {
          bossU.hp = 0; bossU.dead = true;
          if (bossU.m && bossU.m.outer) {
            const y0 = bossU.m.outer.position.y;
            for (let k = 1; k <= 18; k++) {
              bossU.m.outer.position.y = y0 - (k / 18) * 6.5;
              bossU.m.outer.rotation.y += 0.22;
              if (wait) await wait(32);
            }
          }
        }
        if (flash) flash('#ffffffcc');
        if (sfx) sfx('win');
        if (banner) banner('ABYSMALIS EST SCELLÉ AU FOND DU DONJON', 0, 'Le Puits se referme… la paix des Cinq Fondateurs commence.');
        if (G) { G.over = true; G.winner = 0; }
        if (wait) await wait(1650);
      }

      st.inPrologue = false;
      if (SV) {
        SV.prologueDone = 1;
        if (!SV.tutStep) SV.tutStep = 1;
        SV.hist = SV.hist || { v: {}, p: {}, off: 0, lib: [] };
        SV.hist.v = SV.hist.v || {};
        SV.hist.v.ouverture = 1;
        if (save) save();
      }
      proCam(false);
      /* v279 : le carton noir d'abord, l'accueil ensuite. La construction de l'accueil 3D (1 à 4 s d'image figée la première fois)
         se fait derrière le carton, au lieu de figer la fin du combat. Le carton rappelle onDone bien après (2,8 s). */
      setTimeout(() => { try { if (leave) leave('home'); } catch (e) { console.error('Onboarding accueil', e); } }, 640);

      // Transition cinéma « 1 000 ANS PLUS TARD… » -> Cinématique 01 (Nihil brise le Donjon & Pacte de Sang)
      window.FilmsPacte?.prepare?.(1);
      showTimeJumpCard(() => {
        const afterOpen = () => {
          if (SV) { SV.tutStep = Math.max(SV.tutStep || 0, 2); if (save) save(); }
          if (render) render();
          updateOverlays();
        };
        if (window.CineAAA && CineAAA.play) {
          CineAAA.play('cine_01', { auto: true }).then(afterOpen);
        } else if (window.Histoire && Histoire.jouer) {
          Histoire.jouer('ouverture', { ensuite: afterOpen });
        } else {
          afterOpen();
        }
      });
    } catch (e) {
      console.error('Onboarding seal', e);
      st.inPrologue = false;
      if (SV) SV.prologueDone = 1;
      try { J('leave')('home'); } catch (_) { }
    }
  }
  const triggerNihilCrush = triggerAbysmalisSeal;

  /* appele par next() avant de donner le tour suivant : memes conditions que la surveillance ci-dessous */
  function finPrologue() {
    const G = J('G');
    if (!st.inPrologue || st.proCrushing || !G || G.kind !== 'prologue') return false;
    if (!st.proVus) st.proVus = new Set();
    if (G.active && G.active.team === 0) st.proVus.add(G.active);
    const boss = (G.units || []).find(u => u.team === 1), vivants = (G.units || []).filter(u => u.team === 0 && !u.dead);
    if (!(!boss || boss.dead || boss.hp <= boss.max * 0.2 || st.proVus.size >= vivants.length || (G.turn | 0) >= 11)) return false;
    triggerAbysmalisSeal();
    return true;
  }

  /* ==================== 2. ÉCRAN DÉDIÉ « HISTOIRE » (PROGRESSION PROPRE SV.histStage, INDÉPENDANTE DE LA CAMPAGNE) ==================== */
  /* v250 : le Chapitre 1 est celui où l'on apprend. Ses ennemis gardent leurs attaques, mais ont moins de vie et de
     force que dans la Campagne (qui garde ses chiffres) : un débutant aux dragons de niveau 1 doit pouvoir le finir.
     [vie, force] par étape, réglés au banc d'essai essais/v250/banc.py (voir CLAUDE.md, 19/12).
     v294 : le début du Chapitre 2 (étapes 7 à 9, et un peu la 11) aussi, sinon l'étape 9 arrête presque tous les nouveaux joueurs.
     Les étapes 10 et 12 se gagnent déjà sans aide (mesures : essais/v294/equil/RAPPORT.md). */
  const HIST_EASE = { 1: [.7, .85], 2: [.6, .78], 3: [.5, .65], 4: [.55, .7], 5: [.41, .59], 6: [.34, .47], 7: [.95, .96], 8: [.82, .88], 9: [.64, .76], 11: [.92, .95] };
  // Chaque territoire a ses éclaireurs, sa meute, ses chasseurs et sa garde.
  // Les rôles reviennent au fil du chapitre, jusqu'à la garde du chef.
  const HIST_GARDES = [
    ['gobelin', 'salamandre', 'chasseur', 'orque'],
    ['forban', 'loup', 'harpon', 'ours'],
    ['bandit', 'sanglier', 'basilic', 'moussu'],
    ['aigle', 'griffon', 'mage', 'chevalier'],
    ['corbeau', 'chauvesouris', 'assassin', 'sentinelle'],
    ['forban', 'bandit', 'crocodile', 'harpon'],
    ['bandit', 'basilic', 'sorciere', 'sanglier'],
    ['aigle', 'loup', 'berserker', 'ours'],
    ['gobelin', 'salamandre', 'chasseur', 'golem'],
    ['squelette', 'chauvesouris', 'assassin', 'sentinelle']
  ];

  function chapitresHistoire() {
    const liste = J('STORY');
    return window.SermentCombat && liste ? liste.slice(0,15).concat(SermentCombat.chapitres) : liste;
  }
  function histEncounter(d) {
    if (d.s >= 91 && window.SermentCombat) return SermentCombat.etape(d);
    let waves = d.waves.map(w => w.slice());
    const caps = d.caps.slice(), z = HIST_EASE[d.s];
    let text = d.text;
    if (HIST_GARDES[d.w]) {
      const [scout, pack, hunter, guard] = HIST_GARDES[d.w];
      // Reprendre le niveau et le gabarit du poste (nuée, champion…), jamais le boss.
      const line = (n, ...ids) => ids.map((id, i) => ({ ...waves[n][i], id }));
      switch (d.i) {
        case 0: waves = [line(0, scout), line(1, scout, guard)]; break;
        case 1: waves = [line(0, pack, pack, pack), line(1, hunter, pack)]; break;
        case 2: waves = [line(0, scout, guard), waves[1].filter(x => x.boss)]; break;
        case 3: waves = [line(0, hunter, scout)]; break;
        case 4: waves = [line(0, scout, scout), line(1, hunter, guard), [{ ...waves[2].find(x => x.ch), id: guard }]]; break;
        case 5: waves = [line(0, guard), waves[1]]; break;
      }
      if (d.s === 2) text = 'Les jeunes salamandres du Brasier défendent leur nid. Un chasseur veille sur elles.';
      if (d.s === 38) waves = [line(0, scout, 'chamane', scout), line(1, 'chamane', guard)];
    } else if (d.acte3) {
      // Laisser au geôlier tous ses auxiliaires (lanternes, automates…).
      // Le lieutenant est séparé de ses deux sentinelles.
      switch (d.i) {
        case 0: waves[0] = waves[0].slice(0, 2); break;
        case 1: waves[0] = waves[0].slice(0, 3); break;
        case 2: waves[1] = waves[1].filter(x => x.boss); break;
        case 3:
          waves[0] = waves[0].slice(0, 2);
          if (d.s === 76) {
            text = 'Les loups de givre surgissent de la neige et frappent les premiers.';
            caps[0] = 'Les loups de givre';
          }
          break;
        case 4: waves[1] = waves[1].filter(x => !x.mn); break;
        case 5: waves[0] = waves[0].slice(0, 2); break;
      }
    } else if (d.w >= 15) {
      // Acte IV : trois relais d'avant-garde, puis les escouades de boss intactes.
      const front = waves[0].concat(waves[1]);
      const third = Math.floor(front.length / 3);
      waves.splice(0, 2, front.slice(0, third), front.slice(third, 2 * third), front.slice(2 * third));
      const prelude = caps[0].split(' · ')[0];
      caps.splice(0, 2, ...[1, 2, 3].map(n => prelude + ' · ' + n + '/3'));
    }
    if (z) waves = waves.map(w => w.map(x => ({ ...x, hx: (x.hx || 1) * z[0], ax: (x.ax || 1) * z[1] })));
    return { ...d, waves, caps, text, ids: waves[waves.length - 1].map(x => x.id) };
  }

  /* v361 : LE film d'une étape : '' ou un seul nom, jamais deux. Début d'un chapitre à sa première étape, face à face avant le boss ;
     deux départs ont deux films : ils prennent chacun leur étape (1 : le Lieur et ses trois œufs, 2 : la montagne du Brasier ;
     61 : Nihil au bord du puits, 62 : la flotte morte). La fin d'un chapitre se voit après la victoire (nextFromStoryVictory). */
  const CINE_CH = { 0: 'cine_03', 1: 'cine_04', 2: 'cine_05', 3: 'cine_06', 4: 'cine_07', 5: 'cine_08' };
  function filmEtape(s) {
    const SV = J('SV'), H = window.Histoire;
    if (!SV || !H || !H.vu || (H._etat && H._etat().off) || s < 1 || s > 100) return '';
    if (s >= 91) return H.vu('serment-' + s) ? '' : 'serment-' + s;
    const w = ((s - 1) / 6) | 0, k = (s - 1) % 6, a = SV.cineAAA || {}, debut = c => CINE_CH[c] && !a[CINE_CH[c]] ? CINE_CH[c] : (c >= 10 ? 'c2-' : '') + 'monde-' + c;
    const L = s === 1 ? ['cine_02', debut(0)] : s === 2 ? [debut(0)] : s === 61 ? ['epilogue', debut(10)] : s === 62 ? [debut(10)] : k === 0 ? [debut(w)] : k === 5 ? [(w >= 10 ? 'c2-' : '') + 'boss-' + w] : [];
    return L.find(id => /^cine_/.test(id) ? !a[id] && !!window.CineAAA : !H.vu(id)) || '';
  }
  /* la fin du chapitre qu'on vient de gagner, si elle n'a pas encore été vue */
  function filmFin(s) {
    const H = window.Histoire, w = s / 6 - 1;
    if (s % 6 || s > 90 || !H || !H.jouer || !H.vu || (H._etat && H._etat().off)) return '';
    const id = (w >= 10 ? 'c2-fin-' : 'fin-') + w;
    return H.vu(id) ? '' : id;
  }

  function startStoryStage(sNum, skipCine) {
    if (window.Guilde && Guilde.pris && Guilde.pris()) return;   // un combat de groupe a commencé pendant la scène
    const SV = J('SV'), stageDef = J('stageDef'), beginBattle = J('beginBattle'), gearB = J('gearB');
    const STV = J('STV') || [], banner = J('banner'), render = J('render'), V = J('V');
    const maxSt = (J('NSTAGE') | 0) || 100;
    if (!SV || !stageDef || !beginBattle) return;
    sNum = Math.max(1, Math.min(maxSt, sNum | 0));
    if (sNum > getHistStage(SV) + 1) return;
    if (!(SV.team || []).some(id => SV.owned[id])) {
      const go = J('leave'); if (go) go('dragons');
      if (window.EnergieReliques) EnergieReliques.showToast('Ton équipe est vide : ajoute un dragon, puis relance l’étape.');
      return;
    }
    // Le film de cette étape (un seul, voir filmEtape), puis le combat
    if (!skipCine) {
      const suite = () => startStoryStage(sNum, true), id = filmEtape(sNum);
      if (sNum >= 91) { if (window.Histoire?.serment?.(sNum, suite)) return; }
      else if (/^cine_/.test(id)) { CineAAA.play(id, { auto: true, seule: 1, couvre: 1, film: 1 }).then(suite); return; }
      else if (id) { Histoire.jouer(id, { ensuite: suite }); return; }
    }
    const waitBoss = J('b3Att');
    if (sNum > 60 && !(sNum === 100 && window.SermentCombat) && waitBoss && waitBoss(sNum, () => startStoryStage(sNum, true))) return;
    const d = histEncounter(stageDef(sNum));
    const team = (SV.team || []).filter(id => SV.owned[id]).slice(0, 5).map(id => ({
      id, l: SV.owned[id].l, s: SV.owned[id].s, g: gearB ? gearB(id) : 0
    }));
    if (!team.length) return;
    const chNum = Math.floor((sNum - 1) / 6) + 1;
    const stepInCh = ((sNum - 1) % 6) + 1;
    const chapterSize = Math.min(6, (J('NSTAGE') || 100) - 6 * (chNum - 1));
    if (beginBattle('solo', [team, d.waves[0]], d.env, ['Toi', 'l’ennemi'], {
      kind: 'hist',
      histStage: sNum,
      stage: sNum,
      xd: d,
      waves: d.waves,
      wave: 0,
      envv: STV[(sNum - 1) % 6] || 0
    }) === false) return;
    const G = J('G');
    if (G) {
      if (d.amb) G.units.forEach(u => { if (u.team) u.tm = 60; });
      G.log = [`<b>Mode Histoire · Chapitre ${chNum} · Étape ${stepInCh}/${chapterSize}</b> - ${d.title}`, d.text, d.caps[0]];
      if (V && banner) {
        const g = G;
        setTimeout(() => { if (J('G') === g) banner(`HISTOIRE · CH. ${chNum}`, 1, `${d.title} (${stepInCh}/${chapterSize})`); }, 500);
      }
    }
    if (render) render();
  }

  function finHist(win) {
    const G = J('G'), SV = J('SV'), stageDef = J('stageDef'), stageLoot = J('stageLoot'), qct = J('qct'), save = J('save');
    if (!G || !SV) return;
    const sNum = G.histStage | 0;
    const cur = getHistStage(SV);
    if (win) {
      const d = stageDef(sNum);
      const first = sNum > cur;
      // Le Dernier Serment remplace le lot du boss de Campagne, déjà doté d’un coffre mythique.
      const loot = sNum === 100 && window.SermentFinal ? { ...d, first: { gold: 0, gems: 0, chest: null }, again: { ...d.again, gems: 0 } } : d;
      const rw = !window.Limites || Limites.prend('hist', first) ? stageLoot(loot, first, false, true) : { first: false, entr: 1, gold: 0, gems: 0, steel: 0, sim: 0, chest: null, gear: null, fr: null, rg: null };   // v336 : combats rejoués limités par jour
      rw.hist = 1;
      rw.histStage = sNum;
      if (qct && d.giant) qct('boss');
      if (first) {
        SV.histStage = Math.max(SV.histStage | 0, sNum);

        const chDone = Math.floor(sNum / 6);
        if (sNum % 6 === 0 && chDone <= 5) SV.sermentQG = chDone;
        SV.histChests = SV.histChests || {};
        if (sNum % 6 === 0 && chDone >= 1 && chDone <= 5 && !SV.histChests[chDone]) {
          SV.histChests[chDone] = 1;
          SV.chests.or = (SV.chests.or | 0) + 1;
          rw.histChest = chDone;
          if (chDone === 1 && !SV.histCh1Done) {
            SV.histCh1Done = 1;
            rw.campUnlocked = 1;
          }
        }
      }
      if (sNum === 100 && window.SermentFinal) {
        rw.serment = SermentFinal.accorder(SV);
        if (first && !SV.hist?.off) setTimeout(() => {
          if (J('G') === G && J('S').screen === 'battle' && !G.epilogue) nextFromStoryVictory(100);
        }, 1700);
      }
      G.rew = rw;
      if (save) save();
    } else {
      G.rew = { hist: 1, lost: true, histStage: sNum };
    }
  }

  function nextFromStoryVictory(prevStage) {
    if (+prevStage === 100 && window.SermentFinal) {
      const g = J('G'), sv = J('SV');
      if (!g?.rew?.hist || g.rew.lost || g.epilogue || getHistStage(sv) < 100) return;
      g.epilogue = true;
      return SermentFinal.jouer(sv, () => { if (J('SV') === sv && J('G') === g) J('leave')('home'); });
    }
    const maxSt = (J('NSTAGE') | 0) || 100;
    const nextNum = (prevStage | 0) + 1;
    /* v361 : la fin du chapitre, puis le village (la tour du clan s'y relève). Le film du chapitre suivant ne part plus derrière :
       il s'ouvre quand le joueur lance la première étape. */
    const fin = filmFin(prevStage | 0);
    if (fin) { Histoire.jouer(fin, { ensuite: () => J('leave')('home') }); return; }
    if (nextNum <= maxSt) startStoryStage(nextNum);
    else leaveToStory();
  }

  function finHistBox() {
    const G = J('G'), r = (G && G.rew) || {}, curLt = J('curLt'), gearLt = J('gearLt'), frLt = J('frLt'), simLt = J('simLt');
    const sNum = r.histStage | 0;
    const chNum = Math.floor((sNum - 1) / 6) + 1;
    const stepInCh = ((sNum - 1) % 6) + 1;
    const chapterSize = Math.min(6, (J('NSTAGE') || 100) - 6 * (chNum - 1));
    if (r.lost) {
      /* v250 : la défaite dit quoi faire et y mène d'un clic (coffres d'abord tant qu'ils garantissent un dragon) */
      const SVd = J('SV') || {}, nCh = J('nChests') ? (J('nChests')() | 0) : 0, nT = (SVd.team || []).filter(id => SVd.owned && SVd.owned[id]).length, nO = Object.keys(SVd.owned || {}).length;
      const coffreDabord = nCh > 0 && (((SVd.firstChests | 0) < 2 && nAutres(SVd) > 0) || nT < 5);
      const conseil = (nCh > 0 ? `Tu as <b>${nCh} coffre${nCh > 1 ? 's' : ''}</b> à ouvrir${(SVd.firstChests | 0) < 2 && nAutres(SVd) > 0 ? ' : un <b>nouveau dragon</b> t’y attend' : ''}. ` : '')
        + (nT < 5 && nO > nT ? `Ton équipe peut compter <b>5 dragons</b> (tu en alignes ${nT}). ` : '')
        + 'Monte le <b>niveau</b> de tes dragons avec ton or, puis retente l’étape.';
      const bDr = `<button class="btn${coffreDabord ? '' : ' big'}" data-go="dragons">Améliorer mes dragons</button>`, bCo = nCh > 0 ? `<button class="btn${coffreDabord ? ' big' : ''}" data-go="chests">Ouvrir mes coffres (${nCh})</button>` : '';
      return `<div class="endbox t1"><h2>Défaite · Histoire Ch. ${chNum} (${stepInCh}/${chapterSize})</h2><p>${conseil}</p><div class="rowb">${coffreDabord ? bCo + bDr : bDr + bCo}<button class="btn" onclick="Onboarding.startStoryStage(${sNum},true)">Réessayer</button><button class="btn ghost" data-go="home">QG</button></div></div>`;
    }
    const maxStV = (J('NSTAGE') | 0) || 100;
    const nextLabel = sNum >= maxStV ? 'Voir le Dernier Serment' : filmFin(sNum) ? 'Voir la fin du chapitre ▶' : sNum === 60 ? `Étape 61 · ${chapitresHistoire()[10].s[0][0]} ▶` : sNum === 96 ? 'Le Panthéon ▶' : sNum % 6 === 0 ? `Chapitre ${chNum + 1} ▶` : `Étape suivante (${stepInCh + 1}/${chapterSize})`;
    const story = chapitresHistoire()[chNum - 1];
    const resolution = sNum === 100 ? (r.serment ? '<p class="story">Gardien des Cinq · 100 000 or · 500 gemmes · 1 coffre mythique<br>Citadelle réunifiée · Abysmalis est banni dans son royaume.<br>Va l’y affronter : Donjon, étages 21 à 30, après l’étage 20. La Campagne héroïque s’ouvre après le mode Difficile.</p>' : '') : stepInCh === chapterSize && sNum > 90 ? `<p class="story">${story.o}</p>` : sNum === 60 ? '<p class="story">Nihil est libre. Abysmalis lâche son armée sur nos côtes : la traversée commence.</p>' : '';
    const conseil = r.first && sNum===1 && nChestsDispo() ? '<p class="story">Tes deux premières ouvertures ordinaires garantissent deux nouvelles recrues. Complète ton équipe avant la prochaine bataille.</p><button class="btn big" data-go="chests">Ouvrir mes coffres</button>' :
      r.first && sNum===3 ? '<p class="story">Avant le col, renforce Maelström avec ton or. Son élément Eau te donnera l’avantage sur le Brasier.</p><button class="btn" data-go="dragons">Renforcer mon équipe</button>' :
      r.first && sNum===6 ? '<p class="story">Le Brasier a relevé la première tour de ta citadelle. Deux coffres d’or t’attendent au Sanctuaire.</p><button class="btn big" onclick="Onboarding.premierSerment()">Voir le Serment et ouvrir mes coffres</button>' : '';
    function nChestsDispo(){return (J('SV').firstChests||0)<2&&J('nChests')()>0}
    const nextBtn = `<button class="btn big" onclick="Onboarding.nextFromStoryVictory(${sNum})">${nextLabel}</button>`;
    let CHd = null, nChV = 0; try { CHd = J('CH'); nChV = J('nChests') ? (J('nChests')() | 0) : 0; } catch (e) { }
    const extraBanner = r.campUnlocked
      ? `<p class="story" style="color:#7cf2a3"><b>✦ Premier Serment arraché !</b> +1 Coffre d’or · Campagne 1 à 6 ouverte · L’Histoire continue au <b>chapitre 2</b>.</p>`
      : r.histChest
        ? `<p class="story" style="color:#ffd166"><b><img class="rpg-ic xs" src="img/icons/sh_chest_or.webp?v=296" alt="" draggable="false"> Chapitre ${r.histChest} terminé !</b> +1 Coffre d’or garanti ajouté à tes coffres !</p>`
        : '';
    return `<div class="endbox t0"><h2>Victoire · Histoire Ch. ${chNum} (${stepInCh}/${chapterSize})</h2>${extraBanner}${r.first && stepInCh === chapterSize && chNum > 1 ? `<p class="story">Campagne · Monde ${chNum} ouvert (étapes ${sNum-chapterSize+1} à ${sNum}).</p>` : ''}${resolution}
      <div class="loot hloot">${r.gold && curLt ? curLt(r.gold, '', 'or') : ''}${r.gems ? `<div class="lt gold" style="animation-delay:.06s"><span class="coin gm"></span><span><b>+${r.gems} gemme${r.gems > 1 ? 's' : ''}</b></span></div>` : ''}${r.chest && CHd && CHd[r.chest] ? `<div class="lt new" style="animation-delay:.08s"><span class="chest sm" style="--c:${CHd[r.chest].c}"><i></i></span><span><b>1 ${CHd[r.chest].n}</b><small>${r.histChest ? 'Butin du boss' : 'À ouvrir dans tes coffres'}</small></span></div>` : ''}${r.pearl && curLt ? curLt(r.pearl, 'pe', 'perles', .1) : ''}${r.steel && curLt ? curLt(r.steel, 'st', 'acier', .15) : ''}${r.gear && gearLt ? gearLt(r.gear, .25) : ''}${r.fr && frLt ? frLt(r.fr, .3) : ''}${r.sim && simLt ? simLt(r.sim, .35) : ''}${r.histChest ? `<div class="lt new"><span class="chest sm" style="--c:#ffd166"><i></i></span><span><b>1 Coffre d’or</b><small>Récompense du Chapitre ${r.histChest}</small></span></div>` : ''}</div>
      ${window.Limites ? Limites.ligne(G) : ''}${conseil}<div class="rowb">${nextBtn}${nChV > 0 && !(conseil && (sNum===1||sNum===6)) ? `<button class="btn" data-go="chests">Ouvrir mes coffres (${nChV})</button>` : ''}<button class="btn ghost" onclick="Onboarding.leaveToStory()">Mode Histoire</button><button class="btn ghost" data-go="home">QG</button></div></div>`;
  }

  function leaveToStory() {
    const leave = J('leave');
    if (leave) leave('home');
    setTimeout(() => openStoryModal(), 120);
  }

  function openStoryModal(actFilter) {
    const SV = J('SV'), STORY = chapitresHistoire(), WORLDS = J('WORLDS');
    const byId = J('byId'), pic = J('pic'), ELS = J('ELS') || {};
    if (!SV || !STORY) return;
    st.histOpen = true;
    injectCSS();
    removeEl('onb-hist-modal');
    const stage = getHistStage(SV);
    const sealCols = ['#ff6a2a', '#3aa6e8', '#5fbf4e', '#ffd84d', '#a06be0'];
    const sealNames = ['Brasier', 'Marées', 'Forêt', 'Aube', 'Nuit'];
    const shardsDone = Math.min(5, Math.floor(stage / 6));
    const gemsHtml = sealCols.map((c, i) =>
      `<span class="oh-gem${i < shardsDone ? ' on' : ''}" style="--gc:${c}" title="Serment ${sealNames[i]}">✦</span>`
    ).join('') + `<span class="oh-gtxt">${shardsDone} / 5 Serments d’Union</span>`;

    const ACTS = [
      { id: 0, title: 'Acte I — Le Sang des Clans', sub: 'Ch. 1–5 · Unir les 5 Clans brisés par le Pacte', from: 0, to: 5 },
      { id: 1, title: 'Acte II — La Coalition des Peuples', sub: 'Ch. 6–10 · Rallier toutes les races, briser le Pacte', from: 5, to: 10 },
      { id: 2, title: 'Acte III — La Marée d’Abysmalis', sub: 'Ch. 11–15 · La guerre contre l’armée d’Abysmalis', from: 10, to: 15 },
      { id: 3, title: 'Acte IV — Le Dernier Serment', sub: 'Étapes 91–99 · Gravir le Panthéon, puis bannir Abysmalis à l’étape 100', from: 15, to: STORY.length }
    ].filter(a => a.from < STORY.length);
    const curActDef = stage < 30 ? 0 : stage < 60 ? 1 : stage < 90 ? 2 : 3;
    const actIdx = (typeof actFilter === 'number' && ACTS[actFilter]) ? actFilter : Math.min(ACTS.length - 1, curActDef);
    const curAct = ACTS[actIdx] || ACTS[0];

    const el = document.createElement('div');
    el.id = 'onb-hist-modal';
    const actTabs = ACTS.map(a => `<button type="button" class="oh-atab${a.id === actIdx ? ' on' : ''}" data-oh-act="${a.id}">${a.title.split(' — ')[0]}</button>`).join('');
    const rows = STORY.slice(curAct.from, curAct.to).map((ch, relIdx) => {
      const idx = curAct.from + relIdx;
      const base = idx * 6;
      const chLen = (ch.s && ch.s.length) || 6;
      const done = stage >= base + chLen;
      const unlocked = stage >= base;
      const prog = Math.max(0, Math.min(chLen, stage - base));
      const nextSt = Math.min(base + chLen, stage + 1);
      const cls = done ? 'done' : unlocked ? 'cur' : 'lock';
      const wRow = (WORLDS && WORLDS[idx]) || [];
      const wName = idx === 15 ? 'La Citadelle' : idx === 16 ? 'Le Panthéon' : wRow[1] || ('Chapitre ' + (idx + 1));
      const bossId = idx === 16 ? 'dj_abysmalis' : idx === 15 ? 'boss_chevalier_neant' : wRow[2] || '';
      let bossC = null;
      try { if (byId && bossId) bossC = byId(bossId); } catch (e) { }
      const elCol = (bossC && ELS[bossC.el] && ELS[bossC.el].c) || sealCols[idx % 5] || '#ffd166';
      const porHtml = bossC && pic ? `<div class="oh-por" style="--ec:${elCol}">${pic(bossC)}</div>` : '';
      const loreTxt = ch.i ? (ch.i.length > 175 ? ch.i.slice(0, 172).trim() + '…' : ch.i) : '';
      const stepsHtml = Array.from({ length: chLen }, (_, k) => k + 1).map(n => {
        const sCls = n <= prog ? 'ok' : (unlocked && n === prog + 1) ? 'cur' : '';
        return `<span class="oh-dot${sCls ? ' ' + sCls : ''}${n === chLen ? ' boss' : ''}">${n === chLen ? 'Boss' : n}</span>`;
      }).join('');
      const cineMap = { 0: 'cine_03', 1: 'cine_04', 2: 'cine_05', 3: 'cine_06', 4: 'cine_07', 5: 'cine_08', 9: 'cine_10' };
      const cineId = (idx === 9 && !done) ? 'monde-9' : cineMap[idx] || (idx < 10 ? (done ? ('fin-' + idx) : ('monde-' + idx)) : idx < 15 ? (done ? 'c2-fin-' : 'c2-monde-') + idx : '');
      const btnPlay = unlocked
        ? `<button class="oh-go" data-onb-st="${done ? base + chLen : nextSt}">${done ? 'Rejouer sans butin' : `Jouer · Étape ${prog + 1}/${chLen}`}</button>`
        : `<button class="oh-go" disabled>Verrouillé</button>`;
      const btnCine = idx === 16 && done && window.SermentFinal ? '<button class="oh-cine" data-onb-cine="serment">▶ Le Dernier Serment</button>' : !cineId ? '' : `<button class="oh-cine" data-onb-cine="${cineId}"${unlocked ? '' : ' disabled'}>▶ Cinématique</button>`;
      const rewTxt = idx < 5 ? `<img class="rpg-ic xs" src="img/icons/sh_chest_or.webp?v=296" alt="" draggable="false"> 1 Coffre d’or garanti${done ? ' ✓' : ''}` : `<img class="rpg-ic xs" src="img/icons/qg_camp.webp?v=296" alt="" draggable="false"> ${idx < 10 ? 'Chapitre de la Coalition' : idx < 15 ? 'La Marée d’Abysmalis' : idx === 15 ? 'Les portes du Panthéon' : 'Gardien des Cinq · 1 coffre mythique'}${done ? ' ✓' : ''}`;
      return `<div class="oh-ch ${cls}">
        ${porHtml}
        <div class="oh-body">
          <b>${ch.t}</b>
          <small>${wName} · ${idx === 16 ? "Boss : Abysmalis" : idx === 15 ? "Les gardiens du seuil" : "Boss : " + ch.s[chLen - 1][0]}${idx === 0 && !done ? ' · Ouvre les étapes 1 à 6 de Campagne' : ''}</small>
          ${loreTxt ? `<p class="oh-lore">${loreTxt}</p>` : ''}
          <div class="oh-steps">${stepsHtml}</div>
          <span class="oh-rew">${rewTxt}</span>
        </div>
        <div class="oh-btns">
          ${btnPlay}
          ${btnCine}
        </div>
      </div>`;
    }).join('');
    el.innerHTML = `<div id="onb-hist-panel">
      <div class="oh-top"><h2>✦ Le Pacte de l’Abîme</h2>${window.Limites && stage > 0 ? Limites.puce('hist') : ''}<button class="oh-x" id="onb-hist-close">Fermer</button></div>
      <div class="oh-act">
        <div class="oh-act-l">
          <b>${curAct.title}</b>
          <div class="oh-gems">${gemsHtml}</div>
        </div>
        <div class="oh-act-r">
          <button class="oh-cine" id="onb-replay-open">▶ Cinématique d’ouverture</button>
          ${window.CineAAA ? '<button class="oh-cine" id="onb-cine-gal">▶ Les 10 cinématiques</button>' : ''}
          <button class="oh-cine" id="onb-replay-pro"><img class="rpg-ic xs" src="img/icons/qg_camp.webp?v=296" alt="" draggable="false"> Rejouer le Prologue (5 Fondateurs)</button>
          ${(window.Histoire2 && (!window.Debloc || Debloc.ok('h2'))) ? '<button class="oh-cine" id="onb-h2-open">Histoire à deux</button>' : ''}
        </div>
      </div>
      <div class="oh-acts-nav">${actTabs}</div>
      <p class="oh-sub"><b>Histoire</b> · ${curAct.sub}. Chaque chapitre terminé ouvre le monde correspondant en Campagne.</p>
      <div class="oh-list">${rows}</div>
    </div>`;
    document.body.appendChild(el);
    document.getElementById('onb-hist-close').onclick = () => { st.histOpen = false; removeEl('onb-hist-modal'); };
    el.querySelectorAll('[data-oh-act]').forEach(b => {
      b.onclick = () => openStoryModal(+b.dataset.ohAct);
    });
    const bOpen = document.getElementById('onb-replay-open');
    if (bOpen) bOpen.onclick = () => {
      st.histOpen = false;
      removeEl('onb-hist-modal');
      if (window.CineAAA) CineAAA.play('cine_01');
      else if (window.Histoire && Histoire.jouer) Histoire.jouer('ouverture');
    };
    const bGal = document.getElementById('onb-cine-gal');
    if (bGal) bGal.onclick = () => {
      st.histOpen = false;
      removeEl('onb-hist-modal');
      if (window.CineAAA) CineAAA.x('gal');
    };
    const bH2 = document.getElementById('onb-h2-open');
    if (bH2) bH2.onclick = () => {
      st.histOpen = false;
      removeEl('onb-hist-modal');
      try { J('leave')('h2'); } catch (e) { }
    };
    const bPro = document.getElementById('onb-replay-pro');
    if (bPro) bPro.onclick = () => {
      st.histOpen = false;
      removeEl('onb-hist-modal');
      startPrologue();
    };
    el.querySelectorAll('[data-onb-cine]').forEach(b => {
      b.onclick = () => {
        const cid = b.dataset.onbCine;
        st.histOpen = false;
        removeEl('onb-hist-modal');
        if (cid === 'serment' && getHistStage(SV) >= 100) return SermentFinal.jouer(SV, () => openStoryModal(actIdx));
        if (/^cine_\d+$/.test(cid) && window.CineAAA) {
          CineAAA.play(cid, { film: 1 });
        } else if (window.Histoire && Histoire.jouer) {
          Histoire.jouer(cid);
        }
      };
    });
    el.querySelectorAll('[data-onb-st]').forEach(b => {
      b.onclick = () => {
        const sNum = +b.dataset.onbSt;
        st.histOpen = false;
        removeEl('onb-hist-modal');
        startStoryStage(sNum);
      };
    });
  }

  function startStoryChapter() {
    const SV = J('SV');
    if (!SV) return;
    const maxSt = (J('NSTAGE') | 0) || 100;
    const nextStage = Math.max(1, Math.min(maxSt, getHistStage(SV) + 1));
    startStoryStage(nextStage);
  }

  function checkChapterChest() {
    const SV = J('SV'), save = J('save'), S = J('S');
    if (!SV) return;
    const stage = getHistStage(SV);
    SV.histChests = SV.histChests || {};
    for (let ch = 1; ch <= 5; ch++) {
      if (stage >= ch * 6 && !SV.histChests[ch]) {
        SV.histChests[ch] = 1;
        SV.chests.or = (SV.chests.or | 0) + 1;
        if (ch === 1 && !SV.histCh1Done) {
          SV.histCh1Done = 1;
          if (S) S.toast = 'Chapitre 1 terminé ! +1 Coffre d’or · La Campagne est maintenant débloquée !';
        } else if (S) {
          S.toast = `Chapitre ${ch} terminé ! +1 Coffre d’or d’Histoire ajouté à tes coffres.`;
        }
        if (save) save();
      }
    }
  }

  /* ==================== 3. POINTEUR ANIMÉ (CERCLE + DOIGT QUI CLIQUE) ==================== */
  function removeEl(id) { const el = document.getElementById(id); if (el) el.remove(); }

  const HAND_SVG = `<svg class="onb-hand" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M11 4.5C11 3.1 12.1 2 13.5 2C14.9 2 16 3.1 16 4.5V15.5L17.6 14.3C18.6 13.6 20 13.8 20.8 14.8C21.3 15.4 21.5 16.1 21.4 16.8L22.9 16C24 15.4 25.3 15.8 25.9 16.9C26.2 17.4 26.3 18 26.2 18.6L27.5 18.2C28.7 17.8 30 18.5 30.3 19.7C30.4 20.1 30.5 20.6 30.5 21V24.5C30.5 29.7 26.3 34 21 34H17C12.8 34 9.5 31.3 8.1 27.3L5.6 20.4C5.1 19 5.8 17.5 7.2 17C8.4 16.5 9.8 17.1 10.4 18.2L11 19.3V4.5Z" fill="#fff6ec" stroke="#1d1138" stroke-width="2.2" stroke-linejoin="round"/>
  </svg>`;

  function positionPointer(selector) {
    if (!selector) { removeEl('onb-ptr'); st.ptrTarget = null; return; }
    const target = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!target) { removeEl('onb-ptr'); st.ptrTarget = null; return; }
    const rect = target.getBoundingClientRect();
    if (!rect || rect.width < 8 || rect.height < 8) { removeEl('onb-ptr'); return; }
    let ptr = document.getElementById('onb-ptr');
    if (!ptr) {
      ptr = document.createElement('div');
      ptr.id = 'onb-ptr';
      ptr.innerHTML = `<span class="onb-ring"></span><span class="onb-ring2"></span>${HAND_SVG}`;
      document.body.appendChild(ptr);
    }
    /* cible dans la bulle : le bouton lui-meme clignote, pas de main (elle cachait « Passer le tuto ») */
    if (target.closest('#onb-tut')) { removeEl('onb-ptr'); target.classList.add('vise'); st.ptrTarget = selector; return; }
    let px = rect.left + rect.width / 2, py = rect.top + rect.height / 2;
    /* v265 : page tournée (html.rot) : un élément « fixed » se place dans le repère de la page tournée, pas dans celui de l'écran */
    if (document.documentElement.classList.contains('rot')) { const h = document.body.offsetHeight; [px, py] = [py, h - px]; }
    ptr.style.left = Math.round(px) + 'px';
    ptr.style.top = Math.round(py) + 'px';
    const sk = document.getElementById('onb-skip'), hd = ptr.querySelector('.onb-hand');
    if (hd) {
      let gene = false;
      if (sk) { const a = sk.getBoundingClientRect(), h = hd.getBoundingClientRect(); gene = h.left < a.right + 12 && h.right > a.left - 12 && h.top < a.bottom + 12 && h.bottom > a.top - 12; }
      const tx = document.querySelector('#onb-tut .onb-tx');
      if (tx && !gene) { const a = tx.getBoundingClientRect(), h = hd.getBoundingClientRect(); gene = h.left < a.right && h.right > a.left && h.top < a.bottom && h.bottom > a.top; }
      hd.style.visibility = gene ? 'hidden' : '';
    }
    st.ptrTarget = selector;
  }

  /* v294 : coffres du joueur, magique (hors règle des 2 premiers coffres) et autres */
  const nMagique = SV => ((SV && SV.chests && SV.chests.magique) | 0);
  const nAutres = SV => Object.entries((SV && SV.chests) || {}).reduce((n, [k, v]) => k === 'magique' ? n : n + (v | 0), 0);
  function showTut(title, body, opts = {}) {
    injectCSS();
    let box = document.getElementById('onb-tut');
    if (!box) {
      box = document.createElement('div');
      box.id = 'onb-tut';
      document.body.appendChild(box);
    }
    box.className = (opts.top ? 'top' : '') + (opts.cbt ? ' cbt' : '');
    const sig = [title, body, opts.cta || '', opts.skipLabel || ''].join('|');
    if (box.dataset.k !== sig) { box.dataset.k = sig; box.innerHTML = `
      <div class="onb-ic">✦</div>
      <div class="onb-tx"><b>${title}</b><p>${body}</p></div>
      <div class="onb-act">
        ${opts.cta ? `<button class="onb-btn" id="onb-cta">${opts.cta}</button>` : ''}
        <button class="onb-skip" id="onb-skip">${opts.skipLabel || 'Passer le tutoriel'}</button>
      </div>`; }
    const btnCta = document.getElementById('onb-cta');
    if (btnCta && opts.onCta) btnCta.onclick = opts.onCta;
    const btnSkip = document.getElementById('onb-skip');
    if (btnSkip) btnSkip.onclick = () => {
      /* v247 : avec onSkip, le bouton ne ferme que la bulle en cours (le tutoriel continue ensuite) */
      if (opts.onSkip) { try { opts.onSkip(); } catch (e) { } removeEl('onb-tut'); removeEl('onb-ptr'); st.ptrTarget = null; return; }
      const SV = J('SV'), save = J('save');
      if (SV) { SV.tutDone = 1; if (save) save(); }
      removeEl('onb-tut');
      removeEl('onb-ptr');
      st.ptrTarget = null;   // v251 : sinon la main et l'anneau reviennent sur le bouton 250 ms plus tard
    };
    positionPointer(opts.pointTo || null);
  }

  /* ==================== 4. MISE À JOUR DES OVERLAYS ==================== */
  function updateOverlays() {
    const SV = J('SV'), S = J('S'), G = J('G');
    if (!SV || !S) return;
    injectCSS();
    if (S.screen === 'home' && !bootBlocking() && getHistStage(SV) >= 100 && !SV.sermentFinal && window.SermentFinal?.accorder(SV)) J('save')();
    checkChapterChest();

    // Sécurité anti-softlock si le joueur a quitté le Prologue manuellement
    if (st.inPrologue && (S.screen !== 'battle' || !G || G.kind !== 'prologue')) {
      st.inPrologue = false;
      st.proCrushing = false;
    }

    // Spawn direct sur le Prologue uniquement quand l'écran de chargement / connexion est fermé !
    if (S.screen === 'home' && isFreshSave(SV) && !st.inPrologue && !bootBlocking()) {
      if (J('V')) { st.proLaunched = false; startPrologue(); return; }
    }

    const storyOnly = S.screen === 'home' && isStoryOnlyPhase(SV);
    document.body.classList.toggle('onb-story-only', !!storyOnly);

    // 1. Pendant le Prologue
    if (st.inPrologue && S.screen === 'battle' && G && G.kind === 'prologue') {
      removeEl('onb-qg-dock');
      removeEl('onb-hist-cta');
      let b = document.getElementById('onb-pro-banner');
      if (!b) {
        b = document.createElement('div');
        b.id = 'onb-pro-banner';
        document.body.appendChild(b);
      }
      b.textContent = 'PROLOGUE · IL Y A 1 000 ANS · Les 5 Fondateurs contre Abysmalis';
      if (G.busy && G.active && G.active.team === 0) st.proTutFerme = true;
      if (!SV.tutDone && !st.proCrushing && !st.proTutFerme) {
        const abTarget = document.querySelector('button[data-ab="ult"]:not(:disabled)') || document.querySelector('button[data-ab="special"]:not(:disabled)') || document.querySelector('button[data-ab="basic"]:not(:disabled)');
        showTut('Prologue — Scelle Abysmalis !',
          'Déchaîne les <b>Ultimes</b> des <b>5 Fondateurs Primordiaux</b> pour écraser <b>Abysmalis</b> et l’enfermer dans le Donjon !',
          { top: true, cbt: true, skipLabel: 'Fermer', onSkip: () => { st.proTutFerme = true; }, pointTo: abTarget });
      } else {
        removeEl('onb-tut'); removeEl('onb-ptr'); st.ptrTarget = null;
      }
      return;
    } else {
      removeEl('onb-pro-banner');
    }

    // 2. Sur le QG : Dock permanent (Grand Mode Histoire + Quêtes du jour + Cadeau du jour)
    const histActif = !!(window.Histoire && Histoire.actif && Histoire.actif());
    if (S.screen === 'home' && !isFreshSave(SV) && !histActif) {
      let dock = document.getElementById('onb-qg-dock');
      const ds = dailyState(SV);
      const qrFn = J('qready');
      const qr = qrFn ? (qrFn() | 0) : 0;
      const hsNow = getHistStage(SV);
      const maxStD = (J('NSTAGE') | 0) || 100;
      const chIdx = Math.floor(hsNow / 6) + 1;
      const stInCh = (hsNow % 6) + 1;
      const actLbl = hsNow < 30 ? 'Acte I' : hsNow < 60 ? 'Acte II' : hsNow < 90 ? 'Acte III' : 'Acte IV';
      const histSub = hsNow >= maxStD ? 'Histoire complète terminée ✓' : `${actLbl} · Ch. ${chIdx} (${stInCh}/${hsNow >= 96 ? 4 : 6})`;
      const showHistBtn = !storyOnly;
      const questsOk = !window.Debloc || Debloc.ok('quests');
      const evN = window.Evenements ? Evenements.activeCount() : 0;
      const dockKey = `${ds.ready ? 1 : 0}:${showHistBtn ? 1 : 0}:${questsOk ? 1 : 0}:${qr}:${hsNow}:${evN}`;
      if (!dock) {
        dock = document.createElement('div');
        dock.id = 'onb-qg-dock';
        document.body.appendChild(dock);
      }
      if (dock.dataset.k !== dockKey) {
        dock.dataset.k = dockKey;
        dock.innerHTML = `
          ${showHistBtn ? `<button id="onb-btn-hist" class="oh-hero">
            <span class="oh-hico">${onbImg('img/icons/dock_histoire.webp?v=296')}</span>
            <span class="oh-htxt"><b>${hsNow>=maxStD?'HISTOIRE':'CONTINUER L’HISTOIRE'}</b><small>${histSub}</small></span>
            <span class="oh-arr">›</span>
          </button>
          <button id="onb-btn-shop" class="oh-hero oh-shop" aria-label="Boutique">
            <span class="oh-coffre"><img src="img/icons/sh_chest_magique.webp" alt="" draggable="false"></span>
            <span class="oh-htxt"><b>BOUTIQUE</b><small>Coffres, dragons et gemmes</small></span>
            <span class="oh-arr">›</span>
          </button>` : ''}
          <div class="od-row">
            <button id="onb-btn-evt"><span class="od-ico">${onbImg('img/icons/dock_evt.webp?v=296')}</span> Événements${evN ? `<span class="od-dot">${evN}</span>` : ''}</button>
            ${questsOk ? `<button id="onb-btn-quests" aria-label="Quêtes du jour"><span class="od-ico">${onbImg('img/icons/dock_quetes.webp?v=296')}</span> Quêtes${qr > 0 ? `<span class="od-dot">${qr}</span>` : ''}</button>` : ''}
            <button id="onb-btn-daily" aria-label="Cadeau du jour"><span class="od-ico">${onbImg('img/icons/dock_cadeau.webp?v=296')}</span> Cadeau${ds.ready ? '<span class="od-dot">!</span>' : ''}</button>
          </div>`;
        const bh = document.getElementById('onb-btn-hist');
        if (bh) bh.onclick = () => openStoryModal();
        const bs = document.getElementById('onb-btn-shop');
        if (bs) bs.onclick = () => {
          const S0 = J('S'), render = J('render'), sfx = J('sfx');
          try { if (sfx) sfx('ui'); } catch (e) { }
          if (S0) { S0.screen = 'shop'; if (render) render(); }
        };
        const be = document.getElementById('onb-btn-evt');
        if (be) be.onclick = () => {
          const S0 = J('S'), render = J('render'), sfx = J('sfx');
          try { if (sfx) sfx('ui'); } catch (e) { }
          if (S0) { S0.screen = 'evt'; if (render) render(); }
        };
        const bq = document.getElementById('onb-btn-quests');
        if (bq) bq.onclick = () => {
          const S0 = J('S'), render = J('render'), sfx = J('sfx');
          try { if (sfx) sfx('ui'); } catch (e) { }
          if (S0) { S0.screen = 'quests'; if (render) render(); }
        };
        document.getElementById('onb-btn-daily').onclick = () => openDailyModal();
      }
      if (window.Installer) Installer.accueil(showHistBtn);
    } else {
      if (window.Installer) Installer.accueil(false);
      removeEl('onb-qg-dock');
    }

    // 3. Gros CTA central pendant la phase Histoire uniquement
    if (storyOnly && SV.prologueDone && !histActif) {
      let cta = document.getElementById('onb-hist-cta');
      if (!cta) {
        cta = document.createElement('button');
        cta.id = 'onb-hist-cta';
        document.body.appendChild(cta);
      }
      const nextSt = Math.min(6, getHistStage(SV) + 1);
      if (cta.dataset.k !== String(nextSt)) { cta.dataset.k = nextSt; cta.innerHTML = `<b>✦ MODE HISTOIRE</b><small>Chapitre 1 · Étape ${nextSt}/6 (touche pour jouer)</small>`; }
      cta.onclick = () => openStoryModal();
    } else {
      removeEl('onb-hist-cta');
    }

    // 4. Tutoriel guidé pas-à-pas avec cercle animé + doigt qui clique
    if (SV.tutDone || histActif || st.histOpen || st.dailyOpen || document.querySelector('.fsov')) {
      removeEl('onb-tut');
      removeEl('onb-ptr');
      st.ptrTarget = null;
      return;
    }

    const hs = getHistStage(SV);
    if (st.guideG && st.guideG !== G) st.guideG = null;   // « Compris » ne vaut que pour le combat en cours
    if (S.screen === 'battle' && G && G.mode === 'solo' && G.kind === 'hist' && hs < 2 && !G.over && st.guideG !== G) {
      const abTarget = document.querySelector('button[data-ab="ult"]:not(:disabled)') || document.querySelector('button[data-ab="special"]:not(:disabled)') || document.querySelector('button[data-ab="basic"]:not(:disabled)');
      showTut('Guide de combat',
        'Touche un <b>ennemi</b> pour le viser, puis une <b>attaque</b> en bas. L’<b>Ultime</b> se lance quand l’énergie est à 100 %. <i>Feu › Nature › Eau › Feu.</i>',
        { top: true, cbt: true, skipLabel: 'Compris', onSkip: () => { st.guideG = J('G'); }, pointTo: abTarget });
    } else if (S.screen === 'chests' && (SV.firstChests | 0) < 2 && (nAutres(SV) > 0 || !nMagique(SV))) {
      const chBtn = document.querySelector('button[data-chest]:not(:disabled)');
      /* v294 : plus rien à ouvrir = le tutoriel passe à la suite (ou se tait une fois l'Histoire commencée) */
      if (chBtn) {
        showTut('Ouvre ton coffre !',
          'Touche <b>Ouvrir</b> : tes <b>2 premiers coffres</b>' + (nMagique(SV) ? ' (hors coffre mythique)' : '') + ' garantissent un <b>nouveau dragon</b> !',
          { pointTo: chBtn });
      } else if (hs === 0) {
        showTut('Retourne au village',
          'Tu n’as plus de coffre à ouvrir. Touche <b>← Menu</b> : la suite t’attend dans le <b>Mode Histoire</b>.',
          { pointTo: document.querySelector('#app header.top [data-go="home"]') });
      } else {
        removeEl('onb-tut');
        removeEl('onb-ptr');
        st.ptrTarget = null;
      }
    } else if (S.screen === 'home' && SV.prologueDone) {
      const nCh = J('nChests') ? J('nChests')() : 0;
      const ds = dailyState(SV);
      if (hs > 0 && nAutres(SV) > 0 && (SV.firstChests | 0) < 2) {
        showTut('Ouvre ton coffre !',
          'Tu as un coffre prêt ! Tes <b>2 premiers coffres</b>' + (nMagique(SV) ? ' (hors coffre mythique)' : '') + ' garantissent un <b>nouveau dragon</b> et de l’équipement.',
          { cta: 'Ouvrir mes coffres', onCta: () => { try { J('leave')('chests'); } catch (e) { } }, pointTo: '#onb-cta' });
      } else if (hs === 0) {
        showTut('Chapitre 1 — La Colère du Brasier',
          'Nihil a scellé un Pacte de Sang avec Abysmalis : les cinq Clans se déchirent ! Touche <b>Mode Histoire</b> pour forger l’Union et ouvrir les six premières étapes de Campagne.',
          { cta: 'Ouvrir l’Histoire', onCta: () => openStoryModal(), pointTo: document.getElementById('onb-hist-cta') ? '#onb-hist-cta' : '#onb-btn-hist' });
      } else if (hs===6 && SV.premiereCampagne && !SV.stage) {
        showTut('Le premier monde est ouvert','Teste ton équipe en Campagne ou continue le récit au chapitre 2.',{cta:'Jouer la Campagne',onCta:()=>J('leave')('camp'),pointTo:'[data-go="camp"]'});
      } else if (ds.ready && (hs >= 6 || SV.stage > 0)) {
        showTut('Récupère ton Cadeau du Jour !',
          'Chaque jour un nouveau cadeau t’attend dans <b style="white-space:nowrap"><img class="rpg-ic xs" src="img/icons/dock_cadeau.webp?v=296" alt="" draggable="false"> Cadeau du jour</b> (jusqu’à un <b>Coffre Légendaire</b> au 7e jour) !',
          { cta: 'Ouvrir le cadeau', onCta: () => openDailyModal(), pointTo: '#onb-btn-daily' });
      } else if (hs >= 1 && (SV.firstChests | 0) >= 1 && !SV.tutEquipSeen) {
        showTut('Améliore et équipe tes dragons',
          hs >= 6 ? 'Dans <b>Mes dragons</b>, monte le niveau de ton équipe et équipe tes dragons.' : 'Dans <b>Mes dragons</b>, utilise ton or pour renforcer Maelström. Son élément Eau est efficace contre le Feu du Brasier.',
          {
            cta: 'Voir mes dragons',
            onCta: () => { SV.tutEquipSeen = 1; try { J('save')(); J('leave')('dragons'); } catch (e) { } },
            pointTo: '[data-x="qg:sanctuaire"]'
          });
      } else {
        removeEl('onb-tut');
        removeEl('onb-ptr');
      }
    } else {
      removeEl('onb-tut');
      removeEl('onb-ptr');
    }
  }

  function bootBlocking() {
    return !!(document.getElementById('ad-boot') || document.querySelector('.cpov'));
  }

  let pollId = 0;
  function startWatcher() {
    if (pollId) return;
    pollId = setInterval(() => {
      try {
        const G = J('G'), S = J('S'), SV = J('SV');
        proCam(!!(S && S.screen === 'battle' && G && G.kind === 'prologue'));
        if (st.inPrologue && S && S.screen === 'battle' && G && G.kind === 'prologue' && !st.proCrushing) {
          const bossU = (G.units || []).find(u => u.team === 1);
          // Protège les 5 Fondateurs pendant le Prologue et déclenche le Scellement dès qu'Abysmalis plie !
          const eq = (G.units || []).filter(u => u.team === 0);
          eq.forEach(u => { if (!u.dead && u.hp < u.max * 0.35) u.hp = Math.round(u.max * 0.55); });
          /* v278 : le Scellement part quand les 5 Fondateurs ont joué (ou qu'Abysmalis plie) */
          if (!st.proVus) st.proVus = new Set();
          if (st.proAct && st.proAct !== G.active && st.proAct.team === 0) st.proVus.add(st.proAct);
          st.proAct = G.active || st.proAct;
          const bossLow = !bossU || bossU.dead || bossU.hp <= bossU.max * 0.2;
          if (bossLow || st.proVus.size >= eq.filter(u => !u.dead).length || (G.turn | 0) >= 12) triggerAbysmalisSeal();
          else if (st.ptrTarget) positionPointer(st.ptrTarget);
        } else if (S && S.screen === 'home' && isFreshSave(SV) && !st.inPrologue && !bootBlocking()) {
          startPrologue();
        } else {
          if (S && S.screen === 'home' && !bootBlocking()) updateOverlays();
          if (st.ptrTarget) positionPointer(st.ptrTarget);
        }
      } catch (e) { }
    }, 250);
  }

  function init(ev) {
    EV = ev;
    injectCSS();
    registerFounders();
    try { const SV0 = J('SV'); if (SV0 && isFreshSave(SV0)) proReady(); } catch (e) { }
    startWatcher();

    const app = document.getElementById('app');
    if (app && window.MutationObserver) {
      let raf = 0;
      new MutationObserver(() => {
        if (raf) return;
        raf = requestAnimationFrame(() => { raf = 0; updateOverlays(); });
      }).observe(app, { childList: true, subtree: false });
    }

    setTimeout(() => {
      const SV = J('SV'), S = J('S');
      if (SV && S && S.screen === 'home' && isFreshSave(SV) && !bootBlocking()) {
        startPrologue();
      } else {
        updateOverlays();
      }
    }, 180);
  }

  window.Onboarding = {
    init,
    registerFounders,
    dressFounder3D,
    startPrologue,
    triggerAbysmalisSeal,
    triggerNihilCrush,
    finPrologue,
    openStoryModal,
    openDailyModal,
    claimDailyGift,
    startStoryChapter,
    startStoryStage,
    filmEtape,
    filmFin,
    nextFromStoryVictory,
    _ease: HIST_EASE,
    finHist,
    finHistBox,
    premierSerment(){
      const go=()=>{J('SV').premiereCampagne=1;J('save')();J('leave')('chests')};
      if(window.Histoire?.jouer&&!Histoire._etat?.()?.off)Histoire.jouer('fin-0',{ensuite:go});
      else go();
    },
    leaveToStory,
    updateOverlays,
    getHistStage: () => getHistStage(J('SV')),
    isStoryOnlyPhase: () => isStoryOnlyPhase(J('SV'))
  };
})();
