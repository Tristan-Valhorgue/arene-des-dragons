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
  const DAILY_SVG = {
    gift: `<svg viewBox="0 0 36 36" width="26" height="26" fill="none" style="flex:none"><rect x="5" y="15" width="26" height="17" rx="3" fill="#c026d3" stroke="#f5d0fe" stroke-width="1.6"/><rect x="3" y="10" width="30" height="6" rx="2" fill="#e879f9" stroke="#fae8ff" stroke-width="1.5"/><path d="M18 10v22M18 10c-2-5-8-6-8-2s6 2 8 2zm0 0c2-5 8-6 8-2s-6 2-8 2z" stroke="#ffd166" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    d1: `<svg viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="18" fill="#ffd166" stroke="#fff4c4" stroke-width="2.2"/><circle cx="24" cy="24" r="13" stroke="#92400e" stroke-width="1.5" stroke-dasharray="3 2" opacity=".6"/><path d="M24 13l3.2 6.5 7.2 1-5.2 5.1 1.2 7.2L24 29.4l-6.4 3.4 1.2-7.2-5.2-5.1 7.2-1z" fill="#fff7d6" stroke="#b45309" stroke-width="1.4"/></svg>`,
    d2: `<svg viewBox="0 0 48 48" fill="none"><circle cx="20" cy="25" r="12" fill="#94a3b8" stroke="#e2e8f0" stroke-width="2.2"/><circle cx="20" cy="25" r="5" fill="#1e1b4b" stroke="#cbd5e1" stroke-width="1.8"/><path d="M20 9v4M20 37v4M4 25h4M32 25h4M9 14l3 3M28 33l3 3M31 14l-3 3M12 33l-3 3" stroke="#e2e8f0" stroke-width="3" stroke-linecap="round"/><circle cx="35" cy="17" r="7.5" fill="#7ee8ff" stroke="#e0f7ff" stroke-width="1.8"/><circle cx="32.5" cy="14.5" r="2.2" fill="#fff" opacity=".85"/></svg>`,
    d3: `<svg viewBox="0 0 48 48" fill="none"><rect x="7" y="18" width="34" height="21" rx="4" fill="#94a3b8" stroke="#f1f5f9" stroke-width="2.2"/><path d="M7 22h34M12 18l3-7h18l3 7" fill="#cbd5e1" stroke="#f8fafc" stroke-width="2" stroke-linejoin="round"/><rect x="20" y="21" width="8" height="8" rx="2" fill="#ffd166" stroke="#fff3b0" stroke-width="1.5"/></svg>`,
    d4: `<svg viewBox="0 0 48 48" fill="none"><path d="M14 9h20l9 11-19 22L5 20l9-11z" fill="#38bdf8" stroke="#bae6fd" stroke-width="2.2" stroke-linejoin="round"/><path d="M5 20h38M14 9l5 11 5 22 5-22 5-11" stroke="#e0f2fe" stroke-width="1.6" opacity=".8"/></svg>`,
    d5: `<svg viewBox="0 0 48 48" fill="none"><path d="M24 5l16 6v12c0 10.5-6.8 17.5-16 20-9.2-2.5-16-9.5-16-20V11l16-6z" fill="#6366f1" stroke="#c7d2fe" stroke-width="2.4"/><path d="M24 12l7 7-7 14-7-14 7-7z" fill="#a5b4fc" stroke="#fff" stroke-width="1.4"/></svg>`,
    d6: `<svg viewBox="0 0 48 48" fill="none"><rect x="7" y="18" width="34" height="21" rx="4" fill="#d97706" stroke="#ffe8a3" stroke-width="2.2"/><path d="M7 22h34M11 18l4-8h18l4 8" fill="#fbbf24" stroke="#fff3b0" stroke-width="2" stroke-linejoin="round"/><rect x="20" y="20" width="8" height="9" rx="2" fill="#fff7d6" stroke="#92400e" stroke-width="1.5"/><path d="M24 5v3M12 7l2 2M36 7l-2 2" stroke="#ffd166" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    d7: `<svg viewBox="0 0 56 56" fill="none"><circle cx="28" cy="28" r="24" fill="#c084fc" opacity=".2"/><rect x="9" y="21" width="38" height="24" rx="5" fill="#7c3aed" stroke="#ffd166" stroke-width="2.5"/><path d="M9 26h38M14 21l4-9h20l4 9" fill="#a855f7" stroke="#ffe8a3" stroke-width="2.2" stroke-linejoin="round"/><rect x="23" y="23" width="10" height="11" rx="2.5" fill="#ffd166" stroke="#fff7d6" stroke-width="1.8"/><path d="M28 5v4M14 8l3 3M42 8l-3 3M6 17l3 1M50 17l-3 1" stroke="#ffd166" stroke-width="2.4" stroke-linecap="round"/></svg>`
  };
  const DAILY_GIFTS = [
    { day: 1, title: 'Jour 1', desc: '400 or + 1 Coffre en bois', col: '#d4a373', ico: DAILY_SVG.d1, give: (SV) => { SV.gold += 400; SV.chests.bois = (SV.chests.bois | 0) + 1; } },
    { day: 2, title: 'Jour 2', desc: '20 acier + 12 perles', col: '#94a3b8', ico: DAILY_SVG.d2, give: (SV) => { SV.steel += 20; SV.pearl += 12; } },
    { day: 3, title: 'Jour 3', desc: '1 Coffre d’argent + 3 morceaux de pièces', col: '#cbd5e1', ico: DAILY_SVG.d3, give: (SV) => { SV.chests.argent = (SV.chests.argent | 0) + 1; if (window.Rangs && Rangs.coffreLoot) Rangs.coffreLoot('or'); } },
    { day: 4, title: 'Jour 4', desc: '12 gemmes + 800 or', col: '#38bdf8', ico: DAILY_SVG.d4, give: (SV) => { SV.gems += 12; SV.gold += 800; } },
    { day: 5, title: 'Jour 5', desc: '1 Module Rare + 25 acier', col: '#818cf8', ico: DAILY_SVG.d5, give: (SV) => { SV.steel += 25; try { J('rollGear')(2); } catch (e) { } } },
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
/* v250 : pendant un combat la bulle est petite et tient entre le journal (à gauche) et la vie du boss (à droite) */
#onb-tut.cbt{width:min(430px,calc(100vw - 24px));padding:7px 11px;gap:9px;top:60px;border-width:1.5px}
#onb-tut.cbt .onb-ic{width:26px;height:26px;font-size:13px}
#onb-tut.cbt .onb-tx > b{font-size:12.5px;margin-bottom:1px}
#onb-tut.cbt .onb-tx p{font-size:11.5px;line-height:1.35}
#onb-tut.cbt .onb-skip{padding:3px 9px}
html.short #onb-tut.cbt{top:44px;width:min(380px,calc(100vw - 24px))}
/* grand écran : la bulle va dans la barre du bas, à droite des attaques (place libre), et ne cache plus rien du combat */
@media (min-width:1040px){html:not(.short) #onb-tut.cbt{top:auto;bottom:10px;left:calc(100% - 172px);width:320px;flex-wrap:wrap;gap:4px 8px;padding:8px 11px}
html:not(.short) #onb-tut.cbt .onb-ic{display:none}
html:not(.short) #onb-tut.cbt .onb-act{flex-direction:row;margin-left:auto}}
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

#onb-pro-banner{position:fixed;left:50%;top:58px;transform:translateX(-50%);z-index:68;pointer-events:none;
  padding:7px 18px;border-radius:999px;background:rgba(16,8,34,.88);border:1.5px solid #c77dff;
  color:#f5eaff;font:800 12.5px Inter,system-ui,sans-serif;letter-spacing:.04em;box-shadow:0 4px 20px rgba(155,77,255,.4)}

/* CTA central pendant la phase Histoire uniquement */
#onb-hist-cta{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:35;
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
#onb-qg-dock .od-dot{position:absolute;top:-6px;right:-6px;min-width:19px;height:19px;padding:0 5px;border-radius:99px;background:#ff3b5c;
  color:#fff;font:900 11px/19px Inter,sans-serif;text-align:center;box-shadow:0 0 0 2px #140b26;animation:onbBounce 1.2s infinite}
html.short #onb-qg-dock{left:calc(8px + var(--sl,0px));top:calc(46px + var(--st,0px));gap:5px}
/* v251 : le menu de gauche ne passe plus devant une fenêtre de l'accueil (Règles, Sanctuaire…) */
body:has(.qg-modal-bg) #onb-qg-dock{visibility:hidden}
html.short #onb-qg-dock button{padding:6px 10px;border-radius:11px;font-size:11.5px;gap:6px}
html.short #onb-qg-dock button.oh-hero{min-width:0;padding:7px 10px;border-radius:12px}
html.short #onb-qg-dock .oh-hico{width:26px;height:26px;font-size:15px;border-radius:8px}
html.short #onb-qg-dock .oh-htxt b{font-size:14px}
html.short #onb-qg-dock .oh-htxt small,html.short #onb-qg-dock .oh-arr{display:none}
html.short #onb-qg-dock .od-row{gap:5px}
html.short #onb-qg-dock .od-ico{font-size:14px}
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
.od-ic svg{width:38px;height:38px;display:block;filter:drop-shadow(0 3px 6px rgba(0,0,0,.45))}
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

@keyframes onbIn{from{opacity:0;transform:translate(-50%,14px) scale(.95)}to{opacity:1;transform:translate(-50%,0) scale(1)}}
@keyframes onbPulse{0%,100%{transform:translate(-50%,-50%) scale(1)}50%{transform:translate(-50%,-50%) scale(1.04)}}
`;
    document.head.appendChild(s);
  }

  function getHistStage(SV) {
    if (!SV) return 0;
    if (typeof SV.histStage !== 'number') {
      // Toujours 0 au départ : ne copie JAMAIS SV.stage (Campagne) dans l'Histoire !
      SV.histStage = 0;
    }
    return SV.histStage | 0;
  }

  function isFreshSave(SV) {
    if (!SV) return false;
    if (SV.prologueDone) return false;
    if ((SV.stage | 0) > 0 || (SV.histStage | 0) > 0 || (SV.cx | 0) > 0 || SV.pvp || SV.guild) return false;
    const ct = SV.ct || {};
    if (Object.keys(ct).some(k => (ct[k] | 0) > 0)) return false;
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

  /* ==================== 1. PROLOGUE 3D : 5 LÉGENDAIRES MAX VS NIHIL GÉANT ==================== */
  /* v250 : le Prologue attend que ses 6 dragons soient lus (12 s au plus après le premier appel), sinon le combat
     démarre devant des cercles vides. Les modèles sont demandés dès le démarrage, pendant l'écran de chargement. */
  const PRO_IDS = ['solarion', 'astrae', 'gaia', 'leviathan', 'kaldera', 'nihil'];
  /* Nihil est un géant (taille 2) : seules ses pattes tenaient dans l'image. Pendant le Prologue il mesure 1,35 et la
     caméra du combat recule (T3.cam0 : × PRO_CAM[0], + PRO_CAM[1] en hauteur) ; proCam(false) défait exactement ce recul. */
  const PRO_NIHIL = 1.35, PRO_CAM = [1.45, 1];
  function proCam(on) {
    try {
      const T3 = J('T3'), c = T3 && T3.cam0; if (!c) return;
      if (on && !c.proRecul) { c.multiplyScalar(PRO_CAM[0]); c.y += PRO_CAM[1]; c.proRecul = 1; }
      else if (!on && c.proRecul) { c.y -= PRO_CAM[1]; c.multiplyScalar(1 / PRO_CAM[0]); c.proRecul = 0; }
    } catch (e) { }
  }
  function proReady() {
    try {
      if (!window.Creat || !Creat.pret || !Creat.pre || !J('V')) return true;
      if (!st.proWait) st.proWait = Date.now();
      Creat.pre(PRO_IDS);
      return Date.now() - st.proWait > 12000 || PRO_IDS.every(id => Creat.pret(id));
    } catch (e) { return true; }
  }

  function startPrologue() {
    const SV = J('SV'), S = J('S'), beginBattle = J('beginBattle'), render = J('render');
    if (!SV || !S || !beginBattle || st.inPrologue) return false;
    if (!proReady()) return false;
    st.inPrologue = true;
    st.proLaunched = true;
    st.proCrushing = false;
    st.proTutFerme = false;
    st.histOpen = false;
    removeEl('onb-hist-modal');
    removeEl('onb-daily-modal');

    const heroes = ['solarion', 'astrae', 'gaia', 'leviathan', 'kaldera'].map(id => ({
      id, l: 60, s: 5, en0: 90
    }));
    const boss = [{ id: 'nihil', l: 99, giant: true, gh: 55, ax: 1.8, k: 99 }];
    beginBattle('solo', [heroes, boss], 'nuit', ['tes 5 Légendaires', 'Nihil'], {
      kind: 'prologue',
      stage: 0,
      waves: [boss],
      wave: 0
    });
    const G = J('G');
    if (G) {
      G.log = ['<b>PROLOGUE — La Chute du Sceau</b> : Affronte Nihil avec les 5 dragons Légendaires !'];
      try { const un = (G.units || []).find(u => u.team === 1); if (un && un.m && un.m.base) un.m.base.scale.setScalar(PRO_NIHIL); } catch (e) { }
      proCam(true);
    }
    try {
      const banner = J('banner');
      if (banner) setTimeout(() => { if (st.inPrologue) banner('NIHIL · LE NÉANT', 1, 'Prologue — Utilise tes ultimes !'); }, 350);
    } catch (e) { }
    if (render) render();
    updateOverlays();
    return true;
  }

  async function triggerNihilCrush() {
    if (st.proCrushing) return;
    st.proCrushing = true;
    const G = J('G'), SV = J('SV');
    try {
      const banner = J('banner'), shake = J('shake'), flash = J('flash'), wait = J('wait'), sfx = J('sfx'), leave = J('leave'), save = J('save'), render = J('render');
      if (banner) banner('« LE SCEAU SE BRISE ! »', 1, 'Nihil déchaîne le Néant');
      if (sfx) sfx('ult');
      if (wait) await wait(650);
      if (flash) flash('#7a2ad0aa');
      if (shake) shake(1100);
      if (window.Vfx && G && G.units) {
        G.units.filter(u => u.team === 0).forEach(u => {
          try { Vfx.impact(J('wp')(u, 1.2), '#9333ea', 16); } catch (e) { }
        });
      }
      if (wait) await wait(420);
      if (G && G.units) {
        G.units.forEach(u => {
          if (u.team === 0) {
            u.hp = 0; u.dead = true;
            try { if (u.m && u.m.inner) u.m.inner.rotation.z = 1.1; } catch (e) { }
          }
        });
        G.over = true;
        G.winner = 1;
      }
      if (flash) flash('#0a0418cc');
      if (wait) await wait(850);

      st.inPrologue = false;
      if (SV) {
        SV.prologueDone = 1;
        if (!SV.tutStep) SV.tutStep = 1;
        if (save) save();
      }
      proCam(false);
      if (leave) leave('home');

      setTimeout(() => {
        if (window.Histoire && Histoire.jouer) {
          Histoire.jouer('ouverture', {
            ensuite: () => {
              if (SV) { SV.tutStep = Math.max(SV.tutStep || 0, 2); if (save) save(); }
              if (render) render();
              updateOverlays();
            }
          });
        } else {
          if (render) render();
          updateOverlays();
        }
      }, 220);
    } catch (e) {
      console.error('Onboarding crush', e);
      st.inPrologue = false;
      if (SV) SV.prologueDone = 1;
      try { J('leave')('home'); } catch (_) { }
    }
  }

  /* ==================== 2. ÉCRAN DÉDIÉ « HISTOIRE » (PROGRESSION PROPRE SV.histStage, INDÉPENDANTE DE LA CAMPAGNE) ==================== */
  /* v250 : le Chapitre 1 est celui où l'on apprend. Ses ennemis gardent leurs attaques, mais ont moins de vie et de
     force que dans la Campagne (qui garde ses chiffres) : un débutant aux dragons de niveau 1 doit pouvoir le finir.
     [vie, force] par étape, réglés au banc d'essai essais/v250/banc.py (voir CLAUDE.md, 19/12). */
  const HIST_EASE = { 1: [.7, .85], 2: [.6, .78], 3: [.5, .65], 4: [.55, .7], 5: [.45, .65], 6: [.36, .5] };
  function histWaves(sNum, waves) {
    const z = HIST_EASE[sNum];
    if (!z || (z[0] === 1 && z[1] === 1)) return waves;
    return waves.map(w => w.map(x => Object.assign({}, x, { hx: (x.hx || 1) * z[0], ax: (x.ax || 1) * z[1] })));
  }

  function startStoryStage(sNum, skipCine) {
    const SV = J('SV'), stageDef = J('stageDef'), beginBattle = J('beginBattle'), gearB = J('gearB');
    const STV = J('STV') || [], banner = J('banner'), render = J('render'), V = J('V');
    if (!SV || !stageDef || !beginBattle) return;
    sNum = Math.max(1, Math.min(30, sNum | 0));
    // Force les cinématiques du Mode Histoire MÊME quand on enchaîne les niveaux (et indépendamment de la Campagne) :
    // - Début de chapitre (étapes 1, 7, 13, 19, 25) -> scène 'monde-w'
    // - Avant le boss de chapitre (étapes 6, 12, 18, 24, 30) -> scène 'boss-w'
    if (!skipCine && window.Histoire && Histoire.jouer) {
      const w = ((sNum - 1) / 6) | 0;
      const stepInCh0 = (sNum - 1) % 6;
      const cid = stepInCh0 === 0 ? ('monde-' + w) : stepInCh0 === 5 ? ('boss-' + w) : '';
      if (cid) {
        const he = Histoire._etat ? Histoire._etat() : null;
        if (!he || !he.off) {
          Histoire.jouer(cid, { ensuite: () => startStoryStage(sNum, true) });
          return;
        }
      }
    }
    const d0 = stageDef(sNum), d = Object.assign({}, d0, { waves: histWaves(sNum, d0.waves) });
    const team = (SV.team || []).filter(id => SV.owned[id]).slice(0, 5).map(id => ({
      id, l: SV.owned[id].l, s: SV.owned[id].s, g: gearB ? gearB(id) : 0
    }));
    if (!team.length) return;
    const chNum = Math.floor((sNum - 1) / 6) + 1;
    const stepInCh = ((sNum - 1) % 6) + 1;
    beginBattle('solo', [team, d.waves[0]], d.env, ['Toi', 'l’ennemi'], {
      kind: 'hist',
      histStage: sNum,
      stage: sNum,
      waves: d.waves,
      wave: 0,
      envv: STV[(sNum - 1) % 6] || 0
    });
    const G = J('G');
    if (G) {
      if (d.amb) G.units.forEach(u => { if (u.team) u.tm = 60; });
      G.log = [`<b>Mode Histoire · Chapitre ${chNum} · Étape ${stepInCh}/6</b> — ${d.title}`];
      if (V && banner) {
        const g = G;
        setTimeout(() => { if (J('G') === g) banner(`HISTOIRE · CH. ${chNum}`, 1, `${d.title} (${stepInCh}/6)`); }, 500);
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
      const rw = stageLoot(d, first);
      rw.hist = 1;
      rw.histStage = sNum;
      if (qct) { qct('win'); if (d.giant) qct('boss'); }
      if (first) {
        SV.histStage = sNum; // UNIQUEMENT SV.histStage ! Ne touche JAMAIS à SV.stage (Campagne)
        const chDone = Math.floor(sNum / 6);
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
      G.rew = rw;
      if (save) save();
    } else {
      G.rew = { hist: 1, lost: true, histStage: sNum };
    }
  }

  function nextFromStoryVictory(prevStage) {
    const nextNum = (prevStage | 0) + 1;
    // Si on vient de vaincre le Boss d'un chapitre (6, 12, 18, 24, 30), force la cinématique de fin de chapitre ('fin-w')
    // (et 'epilogue' après le chapitre 5) AVANT d'enchaîner sur le chapitre suivant !
    if (prevStage % 6 === 0 && window.Histoire && Histoire.jouer) {
      const w = ((prevStage / 6) | 0) - 1;
      const he = Histoire._etat ? Histoire._etat() : null;
      if (!he || !he.off) {
        const afterFin = () => {
          if (prevStage >= 30) {
            Histoire.jouer('epilogue', { ensuite: () => leaveToStory() });
          } else {
            startStoryStage(nextNum);
          }
        };
        Histoire.jouer('fin-' + w, { ensuite: afterFin });
        return;
      }
    }
    if (nextNum <= 30) startStoryStage(nextNum);
    else leaveToStory();
  }

  function finHistBox() {
    const G = J('G'), r = (G && G.rew) || {}, curLt = J('curLt'), gearLt = J('gearLt'), frLt = J('frLt'), simLt = J('simLt');
    const sNum = r.histStage | 0;
    const chNum = Math.floor((sNum - 1) / 6) + 1;
    const stepInCh = ((sNum - 1) % 6) + 1;
    if (r.lost) {
      /* v250 : la défaite dit quoi faire et y mène d'un clic (coffres d'abord tant qu'ils garantissent un dragon) */
      const SVd = J('SV') || {}, nCh = J('nChests') ? (J('nChests')() | 0) : 0, nT = (SVd.team || []).filter(id => SVd.owned && SVd.owned[id]).length, nO = Object.keys(SVd.owned || {}).length;
      const coffreDabord = nCh > 0 && ((SVd.firstChests | 0) < 2 || nT < 5);
      const conseil = (nCh > 0 ? `Tu as <b>${nCh} coffre${nCh > 1 ? 's' : ''}</b> à ouvrir${(SVd.firstChests | 0) < 2 ? ' : un <b>nouveau dragon</b> t’y attend' : ''}. ` : '')
        + (nT < 5 && nO > nT ? `Ton équipe peut compter <b>5 dragons</b> (tu en alignes ${nT}). ` : '')
        + 'Monte le <b>niveau</b> de tes dragons avec ton or, puis retente l’étape.';
      const bDr = `<button class="btn${coffreDabord ? '' : ' big'}" data-go="dragons">Améliorer mes dragons</button>`, bCo = nCh > 0 ? `<button class="btn${coffreDabord ? ' big' : ''}" data-go="chests">Ouvrir mes coffres (${nCh})</button>` : '';
      return `<div class="endbox t1"><h2>Défaite · Histoire Ch. ${chNum} (${stepInCh}/6)</h2><p>${conseil}</p><div class="rowb">${coffreDabord ? bCo + bDr : bDr + bCo}<button class="btn" onclick="Onboarding.startStoryStage(${sNum},true)">Réessayer</button><button class="btn ghost" data-go="home">QG</button></div></div>`;
    }
    const nextLabel = sNum >= 30 ? 'Voir l’Épilogue ✨' : sNum % 6 === 0 ? `Cinématique & Chapitre ${chNum + 1} ▶` : `Étape suivante (${stepInCh + 1}/6)`;
    const nextBtn = `<button class="btn big" onclick="Onboarding.nextFromStoryVictory(${sNum})">${nextLabel}</button>`;
    let CHd = null, nChV = 0; try { CHd = J('CH'); nChV = J('nChests') ? (J('nChests')() | 0) : 0; } catch (e) { }
    const extraBanner = r.campUnlocked
      ? `<p class="story" style="color:#7cf2a3"><b>✦ Chapitre 1 terminé !</b> +1 Coffre d’or · La <b>Campagne</b> est maintenant débloquée (et repart à son propre niveau 1) !</p>`
      : r.histChest
        ? `<p class="story" style="color:#ffd166"><b>🎁 Chapitre ${r.histChest} terminé !</b> +1 Coffre d’or garanti ajouté à tes coffres !</p>`
        : '';
    return `<div class="endbox t0"><h2>Victoire · Histoire Ch. ${chNum} (${stepInCh}/6)</h2>${extraBanner}
      <div class="loot hloot">${r.gold && curLt ? curLt(r.gold, '', 'or') : ''}${r.gems ? `<div class="lt gold" style="animation-delay:.06s"><span class="coin gm"></span><span><b>+${r.gems} gemme${r.gems > 1 ? 's' : ''}</b></span></div>` : ''}${r.chest && CHd && CHd[r.chest] ? `<div class="lt new" style="animation-delay:.08s"><span class="chest sm" style="--c:${CHd[r.chest].c}"><i></i></span><span><b>1 ${CHd[r.chest].n}</b><small>${r.histChest ? 'Butin du boss' : 'À ouvrir dans tes coffres'}</small></span></div>` : ''}${r.pearl && curLt ? curLt(r.pearl, 'pe', 'perles', .1) : ''}${r.steel && curLt ? curLt(r.steel, 'st', 'acier', .15) : ''}${r.gear && gearLt ? gearLt(r.gear, .25) : ''}${r.fr && frLt ? frLt(r.fr, .3) : ''}${r.sim && simLt ? simLt(r.sim, .35) : ''}${r.histChest ? `<div class="lt new"><span class="chest sm" style="--c:#ffd166"><i></i></span><span><b>1 Coffre d’or</b><small>Récompense du Chapitre ${r.histChest}</small></span></div>` : ''}</div>
      <div class="rowb">${nextBtn}${nChV > 0 ? `<button class="btn" data-go="chests">Ouvrir mes coffres (${nChV})</button>` : ''}<button class="btn ghost" onclick="Onboarding.leaveToStory()">Mode Histoire</button><button class="btn ghost" data-go="home">QG</button></div></div>`;
  }

  function leaveToStory() {
    const leave = J('leave');
    if (leave) leave('home');
    setTimeout(() => openStoryModal(), 120);
  }

  function openStoryModal() {
    const SV = J('SV'), STORY = J('STORY'), WORLDS = J('WORLDS');
    const byId = J('byId'), pic = J('pic'), ELS = J('ELS') || {};
    if (!SV || !STORY) return;
    st.histOpen = true;
    injectCSS();
    removeEl('onb-hist-modal');
    const stage = getHistStage(SV);
    const sealCols = ['#ff6a2a', '#3aa6e8', '#5fbf4e', '#ffd84d', '#a06be0'];
    const sealNames = ['Feu', 'Eau', 'Nature', 'Lumière', 'Ombre'];
    const shardsDone = Math.min(5, Math.floor(stage / 6));
    const gemsHtml = sealCols.map((c, i) =>
      `<span class="oh-gem${i < shardsDone ? ' on' : ''}" style="--gc:${c}" title="Éclat ${sealNames[i]}">✦</span>`
    ).join('') + `<span class="oh-gtxt">${shardsDone} / 5 éclats du Sceau</span>`;

    const el = document.createElement('div');
    el.id = 'onb-hist-modal';
    const rows = STORY.slice(0, 5).map((ch, idx) => {
      const base = idx * 6;
      const done = stage >= base + 6;
      const unlocked = stage >= base;
      const prog = Math.max(0, Math.min(6, stage - base));
      const nextSt = Math.min(base + 6, stage + 1);
      const cls = done ? 'done' : unlocked ? 'cur' : 'lock';
      const wRow = (WORLDS && WORLDS[idx]) || [];
      const wName = wRow[1] || ('Monde ' + (idx + 1));
      const bossId = wRow[2] || '';
      let bossC = null;
      try { if (byId && bossId) bossC = byId(bossId); } catch (e) { }
      const elCol = (bossC && ELS[bossC.el] && ELS[bossC.el].c) || sealCols[idx] || '#ffd166';
      const porHtml = bossC && pic ? `<div class="oh-por" style="--ec:${elCol}">${pic(bossC)}</div>` : '';
      const loreTxt = ch.i ? (ch.i.length > 155 ? ch.i.slice(0, 152).trim() + '…' : ch.i) : '';
      const stepsHtml = [1, 2, 3, 4, 5, 6].map(n => {
        const sCls = n <= prog ? 'ok' : (unlocked && n === prog + 1) ? 'cur' : '';
        return `<span class="oh-dot${sCls ? ' ' + sCls : ''}${n === 6 ? ' boss' : ''}">${n === 6 ? 'Boss' : n}</span>`;
      }).join('');
      const cineId = done ? ('fin-' + idx) : ('monde-' + idx);
      const btnPlay = unlocked
        ? `<button class="oh-go" data-onb-st="${done ? base + 6 : nextSt}">${done ? 'Rejouer le boss' : `Jouer · Étape ${prog + 1}/6`}</button>`
        : `<button class="oh-go" disabled>Verrouillé</button>`;
      const btnCine = `<button class="oh-cine" data-onb-cine="${cineId}"${unlocked ? '' : ' disabled'}>▶ Cinématique</button>`;
      return `<div class="oh-ch ${cls}">
        ${porHtml}
        <div class="oh-body">
          <b>${ch.t}</b>
          <small>${wName} · Boss : ${bossC ? bossC.name : 'Ancien'}${idx === 0 && !done ? ' · Débloque la Campagne !' : ''}</small>
          ${loreTxt ? `<p class="oh-lore">${loreTxt}</p>` : ''}
          <div class="oh-steps">${stepsHtml}</div>
          <span class="oh-rew">🎁 Récompense : 1 Coffre d’or garanti${done ? ' ✓' : ''}</span>
        </div>
        <div class="oh-btns">
          ${btnPlay}
          ${btnCine}
        </div>
      </div>`;
    }).join('');
    el.innerHTML = `<div id="onb-hist-panel">
      <div class="oh-top"><h2>✦ Mode Histoire</h2><button class="oh-x" id="onb-hist-close">Fermer</button></div>
      <div class="oh-act">
        <div class="oh-act-l">
          <b>Acte I — La Chute du Sceau</b>
          <div class="oh-gems">${gemsHtml}</div>
        </div>
        <div class="oh-act-r">
          <button class="oh-cine" id="onb-replay-open">▶ Cinématique d’ouverture</button>
          ${window.CineAAA ? '<button class="oh-cine" id="onb-cine-gal">🎬 Les 10 Cinématiques</button>' : ''}
          <button class="oh-cine" id="onb-replay-pro">⚔ Rejouer le Prologue (Nihil)</button>
          ${(window.Histoire2 && (!window.Debloc || Debloc.ok('h2'))) ? '<button class="oh-cine" id="onb-h2-open">Histoire à deux</button>' : ''}
        </div>
      </div>
      <p class="oh-sub">Progression propre au <b>Mode Histoire</b> (indépendante de la Campagne). Termine le <b>Chapitre 1</b> pour débloquer la <b>Campagne</b> ! Chaque chapitre offre un <b>Coffre d’or</b>, et tes <b>2 premiers coffres</b> garantissent un <b>nouveau dragon à coup sûr</b>.</p>
      <div class="oh-list">${rows}</div>
    </div>`;
    document.body.appendChild(el);
    document.getElementById('onb-hist-close').onclick = () => { st.histOpen = false; removeEl('onb-hist-modal'); };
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
        const m = /^monde-(\d+)$/.exec(cid);
        if (m && window.CineAAA && +m[1] >= 0 && +m[1] < 5) {
          CineAAA.play('cine_0' + (+m[1] + 3));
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
    const nextStage = Math.max(1, Math.min(30, getHistStage(SV) + 1));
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
    let px = rect.left + rect.width / 2, py = rect.top + rect.height / 2;
    /* v265 : page tournée (html.rot) : un élément « fixed » se place dans le repère de la page tournée, pas dans celui de l'écran */
    if (document.documentElement.classList.contains('rot')) { const h = document.body.offsetHeight; [px, py] = [py, h - px]; }
    ptr.style.left = Math.round(px) + 'px';
    ptr.style.top = Math.round(py) + 'px';
    st.ptrTarget = selector;
  }

  function showTut(title, body, opts = {}) {
    injectCSS();
    let box = document.getElementById('onb-tut');
    if (!box) {
      box = document.createElement('div');
      box.id = 'onb-tut';
      document.body.appendChild(box);
    }
    box.className = (opts.top ? 'top' : '') + (opts.cbt ? ' cbt' : '');
    box.innerHTML = `
      <div class="onb-ic">✦</div>
      <div class="onb-tx"><b>${title}</b><p>${body}</p></div>
      <div class="onb-act">
        ${opts.cta ? `<button class="onb-btn" id="onb-cta">${opts.cta}</button>` : ''}
        <button class="onb-skip" id="onb-skip">${opts.skipLabel || 'Passer le tuto'}</button>
      </div>`;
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
      b.textContent = 'PROLOGUE · Affronte Nihil avec tes 5 Légendaires !';
      if (!SV.tutDone && !st.proCrushing && !st.proTutFerme) {
        const abTarget = document.querySelector('button[data-ab="ult"]:not(:disabled)') || document.querySelector('button[data-ab="special"]:not(:disabled)') || document.querySelector('button[data-ab="basic"]:not(:disabled)');
        showTut('Prologue — Découvre le combat !',
          'Clique sur une attaque en bas (de base, spéciale ou <b>Ultime</b>) pour frapper <b>Nihil</b> !',
          { top: true, cbt: true, skipLabel: 'Fermer', onSkip: () => { st.proTutFerme = true; }, pointTo: abTarget });
      } else {
        removeEl('onb-ptr');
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
      const chIdx = Math.min(5, Math.floor(hsNow / 6) + 1);
      const stInCh = Math.min(6, (hsNow % 6) + 1);
      const histSub = hsNow >= 30 ? '5/5 Chapitres terminés ✓' : `Chapitre ${chIdx} · Étape ${stInCh}/6`;
      const showHistBtn = !storyOnly;
      const questsOk = !window.Debloc || Debloc.ok('quests');
      const dockKey = `${ds.ready ? 1 : 0}:${showHistBtn ? 1 : 0}:${questsOk ? 1 : 0}:${qr}:${hsNow}`;
      if (!dock) {
        dock = document.createElement('div');
        dock.id = 'onb-qg-dock';
        document.body.appendChild(dock);
      }
      if (dock.dataset.k !== dockKey) {
        dock.dataset.k = dockKey;
        dock.innerHTML = `
          ${showHistBtn ? `<button id="onb-btn-hist" class="oh-hero">
            <span class="oh-hico">✦</span>
            <span class="oh-htxt"><b>MODE HISTOIRE</b><small>${histSub}</small></span>
            <span class="oh-arr">›</span>
          </button>` : ''}
          <div class="od-row">
            <button id="onb-btn-evt"><span class="od-ico">📅</span> Événements${window.Evenements && Evenements.activeCount() ? `<span class="od-dot">${Evenements.activeCount()}</span>` : ''}</button>
            ${questsOk ? `<button id="onb-btn-quests"><span class="od-ico">📜</span> Quêtes du jour${qr > 0 ? `<span class="od-dot">${qr}</span>` : ''}</button>` : ''}
            <button id="onb-btn-daily"><span class="od-ico">🎁</span> Cadeau du jour${ds.ready ? '<span class="od-dot">!</span>' : ''}</button>
          </div>`;
        const bh = document.getElementById('onb-btn-hist');
        if (bh) bh.onclick = () => openStoryModal();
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
    } else {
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
      cta.innerHTML = `<b>✦ MODE HISTOIRE</b><small>Chapitre 1 · Étape ${nextSt}/6 (Clique pour jouer)</small>`;
      cta.onclick = () => openStoryModal();
    } else {
      removeEl('onb-hist-cta');
    }

    // 4. Tutoriel guidé pas-à-pas avec cercle animé + doigt qui clique
    if (SV.tutDone || histActif || st.histOpen || st.dailyOpen) {
      removeEl('onb-tut');
      removeEl('onb-ptr');
      return;
    }

    const hs = getHistStage(SV);
    if (st.guideG && st.guideG !== G) st.guideG = null;   // « Compris » ne vaut que pour le combat en cours
    if (S.screen === 'battle' && G && G.mode === 'solo' && G.kind !== 'prologue' && hs < 2 && !G.over && st.guideG !== G) {
      const abTarget = document.querySelector('button[data-ab="ult"]:not(:disabled)') || document.querySelector('button[data-ab="special"]:not(:disabled)') || document.querySelector('button[data-ab="basic"]:not(:disabled)');
      showTut('Guide de combat',
        'Touche un <b>ennemi</b> pour le viser, puis une <b>attaque</b> en bas. L’<b>Ultime</b> se lance quand l’énergie est à 100 %. <i>Feu › Nature › Eau › Feu.</i>',
        { top: true, cbt: true, skipLabel: 'Compris', onSkip: () => { st.guideG = J('G'); }, pointTo: abTarget });
    } else if (S.screen === 'chests' && (SV.firstChests | 0) < 2) {
      const chBtn = document.querySelector('button[data-chest]:not(:disabled)');
      showTut('Ouvre ton coffre !',
        'Clique sur <b>Ouvrir</b> : tes <b>2 premiers coffres</b> garantissent un <b>nouveau dragon à coup sûr</b> !',
        { pointTo: chBtn });
    } else if (S.screen === 'home' && SV.prologueDone) {
      const nCh = J('nChests') ? J('nChests')() : 0;
      const ds = dailyState(SV);
      if (nCh > 0 && (SV.firstChests | 0) < 2) {
        showTut('Ouvre ton coffre !',
          'Tu as un coffre prêt ! Tes <b>2 premiers coffres</b> garantissent un <b>nouveau dragon à coup sûr</b> + de l’équipement.',
          { cta: 'Ouvrir mes coffres', onCta: () => { try { J('leave')('chests'); } catch (e) { } }, pointTo: '#onb-cta' });
      } else if (hs === 0) {
        showTut('Chapitre 1 — L’Histoire commence',
          'Nihil a brisé le Sceau ! Clique sur <b>Mode Histoire</b> pour jouer le Chapitre 1, gagner des coffres et débloquer la <b>Campagne</b>.',
          { cta: 'Ouvrir l’Histoire', onCta: () => openStoryModal(), pointTo: document.getElementById('onb-hist-cta') ? '#onb-hist-cta' : '#onb-btn-hist' });
      } else if (ds.ready) {
        showTut('Récupère ton Cadeau du Jour !',
          'Chaque jour un nouveau cadeau t’attend dans <b>🎁 Cadeau du jour</b> (jusqu’à un <b>Coffre Légendaire</b> au 7e jour) !',
          { cta: 'Ouvrir le cadeau', onCta: () => openDailyModal(), pointTo: '#onb-btn-daily' });
      } else if (hs >= 1 && (SV.firstChests | 0) >= 1 && !SV.tutEquipSeen) {
        showTut('Améliore et équipe tes dragons',
          'Dans <b>Mes dragons</b> (Sanctuaire), monte leur niveau et forge leurs <b>6 équipements de rang</b>.',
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
        if (st.inPrologue && S && S.screen === 'battle' && G && G.kind === 'prologue' && !G.over && !st.proCrushing) {
          if ((G.turn | 0) >= 4) triggerNihilCrush();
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
    startPrologue,
    triggerNihilCrush,
    openStoryModal,
    openDailyModal,
    claimDailyGift,
    startStoryChapter,
    startStoryStage,
    nextFromStoryVictory,
    _ease: HIST_EASE,
    finHist,
    finHistBox,
    leaveToStory,
    updateOverlays,
    getHistStage: () => getHistStage(J('SV')),
    isStoryOnlyPhase: () => isStoryOnlyPhase(J('SV'))
  };
})();
