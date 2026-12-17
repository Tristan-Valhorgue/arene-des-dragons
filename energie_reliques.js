/* Arène des Dragons — 2 Énergies (Campagne & Caverne, max 60→140, +1 / 6 min, coût 6→12/combat)
   + 3 Reliques Spéciales de Maîtrise (Caverne, Côte, Volcan).
   Module autonome branché via EnergieReliques.init(__c => eval(__c)). */
(function () {
  'use strict';
  let EV = null, installed = false;
  const _ = c => EV(c);

  const REGEN_MS = 6 * 60 * 1000; // 1 énergie toutes les 6 minutes
  const REFILL_AMT = 60;
  const REFILL_COST = 50;
  const REFILL_MAX_DAY = 4;

  /* Vraies icônes SVG d'énergie (zéro emoji pioche !) */
  const EN_SVG = {
    camp: `<svg class="en2-svg" viewBox="0 0 24 24" fill="none"><defs><linearGradient id="enG1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff3a8"/><stop offset="55%" stop-color="#ffd166"/><stop offset="100%" stop-color="#ff8c1a"/></linearGradient></defs><path d="M13.6 2L4.5 13.4h6.3L9.8 22l9.7-11.8h-6.4L13.6 2z" fill="url(#enG1)" stroke="#fff7d6" stroke-width="1.3" stroke-linejoin="round"/></svg>`,
    cav: `<svg class="en2-svg" viewBox="0 0 24 24" fill="none"><defs><linearGradient id="enG2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ccfbf1"/><stop offset="50%" stop-color="#34d399"/><stop offset="100%" stop-color="#0ea5e9"/></linearGradient></defs><path d="M12 2.2l6.8 6.4-2.5 11.4L12 22l-4.3-2-2.5-11.4L12 2.2z" fill="url(#enG2)" stroke="#e0f2fe" stroke-width="1.25" stroke-linejoin="round"/><path d="M12.6 6.4L8.8 12h3.1l-.6 4.8 3.9-5.7h-3.1l.5-4.7z" fill="#06283d" opacity=".88"/></svg>`,
    gem: `<svg class="en2-svg sm" viewBox="0 0 24 24" fill="none"><path d="M7 4h10l5 6-10 11L2 10l5-6z" fill="#38bdf8" stroke="#bae6fd" stroke-width="1.5" stroke-linejoin="round"/><path d="M2 10h20M7 4l2.5 6L12 21l2.5-11L17 4" stroke="#e0f2fe" stroke-width="1" opacity=".75"/></svg>`
  };

  const RELIQUES = {
    cav:  { n: 'Reliques des Cavernes', short: 'Rel. Cavernes', ico: '🔮', col: '#4ade80', where: 'Caverne des Gobelins (Ch. 1)', go: 'cav' },
    cote: { n: 'Reliques de la Côte',   short: 'Rel. Côte',     ico: '🐚', col: '#38bdf8', where: 'La Côte (Ch. 2) & Expédition', go: 'cav' },
    vol:  { n: 'Reliques du Volcan',    short: 'Rel. Volcan',   ico: '🔥', col: '#ff7043', where: 'Le Volcan (Ch. 3) & Terres de braise', go: 'cav' }
  };

  function maxEn() {
    let niv = 1;
    try {
      const SV = _('SV');
      if (window.Compte && Compte.niveau) niv = Math.max(SV.cn | 0, Compte.niveau(SV.cx || 0).n);
      else niv = SV.cn | 0 || 1;
    } catch (e) { }
    // 60 au niveau 1 -> 140 au niveau 50+
    return Math.min(140, 60 + Math.floor(Math.max(0, niv - 1) * 1.65));
  }

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function ensureSV() {
    const SV = _('SV');
    const mx = maxEn(), now = Date.now(), td = todayStr();
    if (!SV.en2 || typeof SV.en2 !== 'object') {
      SV.en2 = { camp: mx, campT: now, cav: mx, cavT: now, refCamp: 0, refCav: 0, day: td };
    }
    const e = SV.en2;
    if (e.day !== td) { e.day = td; e.refCamp = 0; e.refCav = 0; }
    if (typeof e.camp !== 'number') { e.camp = mx; e.campT = now; }
    if (typeof e.cav !== 'number') { e.cav = mx; e.cavT = now; }
    if (!SV.mrel || typeof SV.mrel !== 'object') SV.mrel = { cav: 0, cote: 0, vol: 0 };
    ['cav', 'cote', 'vol'].forEach(k => { if (typeof SV.mrel[k] !== 'number') SV.mrel[k] = 0; });
    return SV;
  }

  function regen(kind) {
    const SV = ensureSV(), e = SV.en2, mx = maxEn(), now = Date.now();
    const tk = kind + 'T';
    if (e[kind] >= mx) {
      e[tk] = now;
      return { val: e[kind], max: mx, nextMs: 0 };
    }
    const elapsed = Math.max(0, now - (e[tk] || now));
    const gained = Math.floor(elapsed / REGEN_MS);
    if (gained > 0) {
      e[kind] = Math.min(mx, e[kind] + gained);
      e[tk] = e[kind] >= mx ? now : (e[tk] + gained * REGEN_MS);
    }
    const nextMs = e[kind] >= mx ? 0 : Math.max(0, REGEN_MS - (now - e[tk]));
    return { val: e[kind], max: mx, nextMs };
  }

  function fmtMs(ms, short) {
    if (!ms || ms <= 0) return 'Pleine';
    const s = Math.ceil(ms / 1000), m = Math.floor(s / 60), r = s % 60;
    const t = `${m}m${String(r).padStart(2, '0')}`;
    return short ? `+1 · ${t}` : `+1 dans ${m}m ${String(r).padStart(2, '0')}s`;
  }

  /* Coût en énergie : 6 à 12 selon la difficulté */
  function costCamp(stage) {
    const s = stage | 0;
    if (s <= 10) return 6;
    if (s <= 20) return 8;
    if (s <= 35) return 10;
    return 12;
  }
  function costCav(cavC, cavI) {
    const c = cavC | 0, i = cavI | 0;
    if (c >= 3) return i >= 15 ? 12 : 10;
    if (c === 2) return i >= 15 ? 10 : 8;
    if (i < 6) return 6;
    if (i < 14) return 8;
    if (i < 22) return 10;
    return 12;
  }

  function spend(kind, cost) {
    const st = regen(kind);
    if (st.val < cost) return false;
    const SV = ensureSV(), e = SV.en2, mx = st.max;
    const wasFull = e[kind] >= mx;
    e[kind] -= cost;
    if (wasFull && e[kind] < mx) e[kind + 'T'] = Date.now();
    try { _('save')(); } catch (er) { }
    return true;
  }

  function refill(kind) {
    const SV = ensureSV(), e = SV.en2;
    const rk = kind === 'camp' ? 'refCamp' : 'refCav';
    if ((e[rk] | 0) >= REFILL_MAX_DAY) return { ok: false, msg: `Limite atteinte (${REFILL_MAX_DAY} recharges/jour).` };
    if ((SV.gems | 0) < REFILL_COST) return { ok: false, msg: `Il te faut ${REFILL_COST} gemmes.` };
    SV.gems -= REFILL_COST;
    e[kind] = (e[kind] | 0) + REFILL_AMT;
    e[rk] = (e[rk] | 0) + 1;
    try { _('sfx')('chest'); _('save')(); _('render')(); } catch (er) { }
    return { ok: true, msg: `+${REFILL_AMT} énergie ajoutée !` };
  }

  function addRelic(kind, qty) {
    const SV = ensureSV();
    SV.mrel[kind] = (SV.mrel[kind] | 0) + (qty | 0);
    return qty | 0;
  }
  function getRelic(kind) {
    return ensureSV().mrel[kind] | 0;
  }

  function showToast(msg) {
    document.querySelectorAll('.en2-toast').forEach(x => x.remove());
    const d = document.createElement('div');
    d.className = 'en2-toast';
    d.textContent = msg;
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 2800);
  }

  /* Pop-up de confirmation « 50 gemmes pour +60 énergie — Oui / Non » */
  function confirmRefill(kind, needCost) {
    document.querySelectorAll('.en2-ov').forEach(x => x.remove());
    const st = regen(kind), SV = ensureSV(), e = SV.en2;
    const isCamp = kind === 'camp';
    const lbl = isCamp ? 'Énergie Campagne' : 'Énergie Caverne';
    const col = isCamp ? '#ffd166' : '#34d399';
    const leftRef = REFILL_MAX_DAY - (e[isCamp ? 'refCamp' : 'refCav'] | 0);
    const canBuy = leftRef > 0 && (SV.gems | 0) >= REFILL_COST;
    const reason = leftRef <= 0
      ? `Limite atteinte (${REFILL_MAX_DAY} recharges max par jour).`
      : (SV.gems | 0) < REFILL_COST
        ? `Il te manque ${REFILL_COST - (SV.gems | 0)} gemmes (tu en as ${SV.gems | 0}).`
        : '';

    const ov = document.createElement('div');
    ov.className = 'en2-ov';
    ov.innerHTML = `<div class="en2-box" style="--ec:${col}">
      <div class="en2-bico">${EN_SVG[kind]}</div>
      <h3>${needCost ? `${lbl} insuffisante` : `Recharger ${lbl}`}</h3>
      ${needCost ? `<p class="en2-sub">Ce combat demande <b>${needCost}</b> d’énergie (tu as <b>${st.val}/${st.max}</b>).</p>` : ''}
      <p class="en2-ask">Échanger <b class="en2-gem">${EN_SVG.gem} ${REFILL_COST} gemmes</b> contre <b style="color:${col}">+${REFILL_AMT} d’énergie</b> ?</p>
      <div class="en2-prev">
        <span><b>${st.val}</b> / ${st.max}</span>
        <span class="en2-arr">→</span>
        <span style="color:${col}"><b>${st.val + REFILL_AMT}</b> / ${st.max}</span>
      </div>
      <div class="en2-meta">
        <span>Tes gemmes : <b>${(SV.gems | 0).toLocaleString('fr-FR')}</b></span>
        <span>·</span>
        <span>Recharges du jour : <b>${leftRef}/${REFILL_MAX_DAY}</b></span>
      </div>
      <small class="en2-reg">Régénération auto : +1 toutes les 6 min (${fmtMs(st.nextMs)})</small>
      ${reason ? `<p class="en2-warn">${reason}</p>` : ''}
      <div class="en2-row">
        <button type="button" class="btn en2-yes" id="en2Yes"${canBuy ? '' : ' disabled'}>Oui (+${REFILL_AMT} · ${REFILL_COST} gemmes)</button>
        <button type="button" class="btn ghost en2-no" id="en2No">Non</button>
      </div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#en2No').onclick = () => ov.remove();
    ov.onclick = ev => { if (ev.target === ov) ov.remove(); };
    ov.querySelector('#en2Yes').onclick = () => {
      const r = refill(kind);
      ov.remove();
      showToast(r.msg);
    };
  }

  /* Alias conservé pour compatibilité */
  function showNoEnergy(kind, cost) {
    confirmRefill(kind, cost);
  }

  /* Pill d'énergie réutilisable (avec jauge colorée + bouton +) */
  function pillHtml(k, nom, st, compact, highlight) {
    const pct = Math.max(0, Math.min(100, Math.round((st.val / Math.max(1, st.max)) * 100)));
    const cls = `en2-pill t-${k}${highlight ? ' hi' : ''}${compact ? ' sm' : ''}`;
    return `<div class="${cls}" data-en2-k="${k}">
      <span class="en2-i">${EN_SVG[k]}</span>
      <div class="en2-info">
        <div class="en2-toprow"><b>${nom}</b><span class="en2-val">${st.val}<em>/${st.max}</em></span></div>
        <div class="en2-track"><i style="width:${pct}%"></i></div>
        <small class="en2-tm">${fmtMs(st.nextMs, compact)}</small>
      </div>
      <button type="button" class="en2-plus" data-en2-ref="${k}" title="Recharger +${REFILL_AMT} énergie (${REFILL_COST} gemmes)" aria-label="Recharger ${nom}">+</button>
    </div>`;
  }

  /* Widget compact élégant pour l'écran principal (QG) */
  function qgHtml() {
    const c1 = regen('camp'), c2 = regen('cav');
    return `<div class="en2-qg" id="en2Qg">
      ${pillHtml('camp', 'Campagne', c1, true, false)}
      ${pillHtml('cav', 'Caverne', c2, true, false)}
    </div>`;
  }

  /* Barre d'énergie & reliques (injectée en haut de Campagne, Caverne, Recherche) */
  function barHtml(focusKind) {
    const c1 = regen('camp'), c2 = regen('cav'), SV = ensureSV(), r = SV.mrel;
    return `<div class="en2-bar" id="en2Bar">
      ${pillHtml('camp', 'Campagne', c1, false, focusKind === 'camp')}
      ${pillHtml('cav', 'Caverne', c2, false, focusKind === 'cav')}
      <div class="en2-rels" title="Reliques spéciales pour améliorer les capacités des dragons">
        <span>🔮 ${r.cav | 0}</span>
        <span>🐚 ${r.cote | 0}</span>
        <span>🔥 ${r.vol | 0}</span>
      </div>
    </div>`;
  }

  /* Mise à jour légère des compteurs d'énergie sans re-render complet */
  function refreshDom() {
    if (!EV) return;
    document.querySelectorAll('[data-en2-k]').forEach(el => {
      const k = el.getAttribute('data-en2-k');
      const st = regen(k);
      const compact = el.classList.contains('sm');
      const pct = Math.max(0, Math.min(100, Math.round((st.val / Math.max(1, st.max)) * 100)));
      const v = el.querySelector('.en2-val');
      const tr = el.querySelector('.en2-track i');
      const tm = el.querySelector('.en2-tm');
      if (v) v.innerHTML = `${st.val}<em>/${st.max}</em>`;
      if (tr) tr.style.width = pct + '%';
      if (tm) tm.textContent = fmtMs(st.nextMs, compact);
    });
  }

  /* Guide clair des 3 Reliques pour l'écran Recherche */
  function guideReliquesHtml() {
    const SV = ensureSV(), r = SV.mrel;
    return `<div class="en2-guide">
      <div class="en2-ghd"><b>✨ Reliques spéciales de Maîtrise des Capacités</b><small>Utilisées dès le niveau 3 de capacité (moins d’or requis !)</small></div>
      <div class="en2-ggrid">
        ${Object.entries(RELIQUES).map(([k, m]) => `<div class="en2-gc" style="--rc:${m.col}">
          <span class="en2-gi">${m.ico}</span>
          <div><b>${m.n}</b><small>En stock : <b style="color:${m.col}">${r[k] | 0}</b> · Où : ${m.where}</small></div>
          <button type="button" class="btn ghost" data-go="${m.go}">Y aller</button>
        </div>`).join('')}
      </div>
    </div>`;
  }

  const CSS = `
.en2-svg{width:22px;height:22px;display:block;flex:none;filter:drop-shadow(0 2px 5px rgba(0,0,0,.55))}
.en2-svg.sm{width:15px;height:15px;display:inline-block;vertical-align:-2px}
.en2-qg{position:fixed;top:calc(52px + var(--st,0px));left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;z-index:6;pointer-events:auto;max-width:calc(100vw - 16px)}
.short .en2-qg{top:calc(44px + var(--st,0px));gap:6px}
.en2-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:center;padding:8px 14px;margin:8px auto 6px;max-width:1100px;border-radius:18px;background:linear-gradient(160deg,rgba(22,14,46,.9),rgba(12,8,28,.92));border:1px solid rgba(255,209,102,.32);backdrop-filter:blur(12px);box-shadow:0 8px 24px rgba(0,0,0,.45)}
.en2-bar.fixed{position:fixed;top:calc(54px + var(--st,0px));left:50%;transform:translateX(-50%);z-index:9;margin:0;max-width:calc(100vw - 24px);pointer-events:auto}
.en2-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2100;padding:10px 18px;border-radius:12px;background:rgba(24,14,48,.96);border:1.5px solid #ffd166;color:#fff;font:700 13.5px Inter,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.6);pointer-events:none}
.en2-pill{--ec:#ffd166;--eg:linear-gradient(90deg,#ff9f1c,#ffd166,#fff3a8);display:flex;align-items:center;gap:9px;padding:6px 10px 6px 9px;border-radius:14px;background:linear-gradient(160deg,rgba(20,14,42,.86),rgba(11,8,26,.9));border:1.25px solid rgba(255,209,102,.32);backdrop-filter:blur(10px);box-shadow:0 6px 18px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.12);min-width:186px}
.en2-pill.t-cav{--ec:#34d399;--eg:linear-gradient(90deg,#0ea5e9,#34d399,#a7f3d0);border-color:rgba(52,211,153,.38)}
.en2-pill.hi{border-color:var(--ec);box-shadow:0 6px 20px rgba(0,0,0,.45),0 0 14px color-mix(in srgb,var(--ec) 35%,transparent)}
.en2-pill.sm{min-width:154px;padding:5px 8px 5px 7px;gap:7px;border-radius:999px}
.short .en2-pill.sm{min-width:136px;padding:4px 7px;gap:5px}
.en2-i{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;flex:none;background:radial-gradient(circle at 30% 25%,color-mix(in srgb,var(--ec) 36%,transparent),rgba(0,0,0,.35));border:1px solid color-mix(in srgb,var(--ec) 55%,transparent)}
.en2-pill.sm .en2-i{width:26px;height:26px}
.en2-pill.sm .en2-svg{width:17px;height:17px}
.en2-info{flex:1;min-width:0}
.en2-toprow{display:flex;align-items:baseline;justify-content:space-between;gap:6px;line-height:1.1}
.en2-toprow b{font-size:11.5px;color:#e9e2ff;font-weight:700;letter-spacing:.15px}
.en2-val{font-size:13px;font-weight:900;color:var(--ec);font-variant-numeric:tabular-nums}
.en2-val em{font-style:normal;font-size:10.5px;font-weight:700;color:rgba(255,255,255,.6)}
.en2-track{height:5px;margin:3px 0 2px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden}
.en2-track i{display:block;height:100%;border-radius:99px;background:var(--eg);box-shadow:0 0 8px color-mix(in srgb,var(--ec) 60%,transparent);transition:width .3s ease}
.en2-tm{display:block;font-size:10px;color:#b8add8;line-height:1;white-space:nowrap}
.en2-plus{width:26px;height:26px;border-radius:50%;border:1.5px solid color-mix(in srgb,var(--ec) 65%,transparent);background:color-mix(in srgb,var(--ec) 18%,rgba(12,8,28,.6));color:var(--ec);font-weight:900;font-size:16px;line-height:1;cursor:pointer;display:grid;place-items:center;flex:none;transition:transform .12s,background .15s,color .15s}
.en2-plus:hover,.en2-plus:active{background:var(--ec);color:#120a1f;transform:scale(1.08)}
.en2-pill.sm .en2-plus{width:24px;height:24px;font-size:15px}
.en2-rels{display:flex;gap:8px;align-items:center;padding:6px 12px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);font:800 12.5px Inter,sans-serif;color:#ffe699}
.en2-ov{position:fixed;inset:0;z-index:1900;display:grid;place-items:center;padding:16px;background:rgba(6,4,16,.82);backdrop-filter:blur(7px);animation:en2In .16s ease-out}
@keyframes en2In{from{opacity:0}to{opacity:1}}
.en2-box{width:min(430px,92vw);padding:22px 24px;border-radius:20px;text-align:center;background:linear-gradient(160deg,rgba(36,24,72,.98),rgba(14,9,32,.98));border:2px solid var(--ec,#ffd166);box-shadow:0 22px 60px rgba(0,0,0,.72),0 0 30px color-mix(in srgb,var(--ec,#ffd166) 22%,transparent)}
.en2-bico{width:54px;height:54px;margin:0 auto 10px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 30% 25%,color-mix(in srgb,var(--ec,#ffd166) 35%,transparent),rgba(0,0,0,.4));border:1.5px solid color-mix(in srgb,var(--ec,#ffd166) 70%,transparent)}
.en2-bico .en2-svg{width:32px;height:32px}
.en2-box h3{margin:0 0 8px;font-size:21px;color:#fff7e6}
.en2-sub{margin:0 0 8px;font-size:13.5px;color:#ffb4b4}
.en2-ask{margin:0 0 12px;font-size:15px;color:#ece5ff;line-height:1.4}
.en2-gem{color:#7fd8ff;white-space:nowrap}
.en2-prev{display:inline-flex;align-items:center;gap:12px;padding:7px 16px;margin-bottom:10px;border-radius:12px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);font-size:15px;color:#e8e0ff;font-variant-numeric:tabular-nums}
.en2-arr{color:#ffd166;font-weight:900}
.en2-meta{display:flex;justify-content:center;gap:8px;font-size:12.5px;color:#c7bce6;margin-bottom:4px}
.en2-meta b{color:#fff}
.en2-reg{display:block;font-size:11.5px;color:#9d92c0;margin-bottom:14px}
.en2-warn{margin:-6px 0 12px;font-size:12.5px;font-weight:700;color:#ff8a8a}
.en2-row{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.en2-yes{min-width:170px}
.en2-no{min-width:96px}
.en2-guide{margin:10px 0 16px;padding:14px 16px;border-radius:16px;background:linear-gradient(155deg,rgba(34,22,68,.88),rgba(16,10,36,.92));border:1.5px solid rgba(255,209,102,.32)}
.en2-ghd{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;align-items:baseline;margin-bottom:10px}
.en2-ghd b{font-size:15px;color:#ffd166}.en2-ghd small{font-size:12px;color:#c7bce6}
.en2-ggrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px}
.en2-gc{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:13px;background:rgba(255,255,255,.05);border:1px solid color-mix(in srgb,var(--rc,#ffd166) 40%,rgba(255,255,255,.12))}
.en2-gi{font-size:24px;flex:none}
.en2-gc > div{flex:1;min-width:0}
.en2-gc b{display:block;font-size:13px;color:#fff}
.en2-gc small{display:block;font-size:11.5px;color:#c7bce6;line-height:1.3}
.en2-gc .btn{min-height:34px;padding:5px 11px;font-size:12px;flex:none}
`;

  function init(ev) {
    EV = ev;
    if (installed) return;
    installed = true;
    if (!document.getElementById('en2-css')) {
      const s = document.createElement('style'); s.id = 'en2-css'; s.textContent = CSS; document.head.appendChild(s);
    }

    // 1. Envelopper beginBattle uniquement (pas de double dépense)
    try {
      const bb0 = ev('beginBattle');
      ev('f=>{beginBattle=f}')(function (mode, teams, env, names, extra) {
        if (extra && extra.kind === 'cav') {
          const c = costCav(extra.cavC || 1, extra.cavI || 0);
          if (!spend('cav', c)) { confirmRefill('cav', c); return; }
        } else if (mode === 'solo' && extra && !extra.kind && !extra.auto && extra.stage) {
          const c = costCamp(extra.stage);
          if (!spend('camp', c)) { confirmRefill('camp', c); return; }
        }
        return bb0.apply(this, arguments);
      });
    } catch (e) { console.warn('EnergieReliques beginBattle', e); }

    // 2. Attribuer les Reliques Spéciales en fin de combat Caverne / Côte / Volcan / Campagne Volcan / Expédition
    try {
      const fin0 = ev('finish');
      ev('f=>{finish=f}')(function () {
        const r = fin0.apply(this, arguments);
        try {
          const G = _('G');
          if (G && G.winner === 0 && !G._mrelGiven) {
            G._mrelGiven = 1;
            let rk = null, qty = 0;
            if (G.kind === 'cav') {
              const cc = G.cavC || 1, ci = G.cavI || 0;
              rk = cc === 3 ? 'vol' : cc === 2 ? 'cote' : 'cav';
              qty = 2 + Math.floor(ci / 8) + ((ci % 10 === 9) ? 2 : 0);
            } else if (G.kind === 'exp') {
              rk = 'cote';
              qty = 2 + ((G.xd && G.xd.boss) ? 3 : 0);
            } else if (G.mode === 'solo' && !G.kind && G.stage) {
              const d = _('stageDef')(G.stage);
              if (d && d.w === 0) { rk = 'vol'; qty = 1 + (d.boss ? 2 : 0); }
            }
            if (rk && qty > 0) {
              addRelic(rk, qty);
              G._mrelLoot = { k: rk, n: qty };
              _('save')();
            }
          }
        } catch (er) { }
        return r;
      });
    } catch (e) { console.warn('EnergieReliques finish', e); }

    // 3. Afficher la Relique gagnée dans la boîte de fin de combat (compatible Butin .bt-grid ET .loot !)
    try {
      const eb0 = ev('endBox');
      ev('f=>{endBox=f}')(function () {
        let h = eb0.apply(this, arguments);
        try {
          const G = _('G');
          if (G && G._mrelLoot && h) {
            const m = RELIQUES[G._mrelLoot.k];
            if (h.includes('class="bt-grid"')) {
              const card = `<div class="bt-it new" style="border-color:${m.col}"><span style="font-size:28px;line-height:1">${m.ico}</span><b>+${G._mrelLoot.n}</b><small>${m.short}</small></div>`;
              h = h.replace(/<div class="bt-grid"[^>]*>/, match => match + card);
            } else if (h.includes('<div class="loot">')) {
              const tag = `<div class="lt new"><span style="font-size:26px;width:44px;text-align:center;flex:none">${m.ico}</span><span><b>+${G._mrelLoot.n} ${m.n}</b><small>Pour améliorer les capacités</small></span></div>`;
              h = h.replace('<div class="loot">', '<div class="loot">' + tag);
            }
          }
        } catch (er) { }
        return h;
      });
    } catch (e) { console.warn('EnergieReliques endBox', e); }

    // 4. Injecter la barre d'énergie sur Campagne / Caverne / Recherche
    try {
      const ren0 = ev('render');
      ev('f=>{render=f}')(function () {
        const r = ren0.apply(this, arguments);
        try {
          const S = _('S');
          if (S && (S.screen === 'camp' || S.screen === 'cav' || S.screen === 'recherche')) {
            const app = document.getElementById('app');
            const top = app && app.querySelector('header.top, .top');
            if (top && !app.querySelector('#en2Bar')) {
              const wrap = document.createElement('div');
              wrap.innerHTML = barHtml(S.screen === 'cav' ? 'cav' : 'camp');
              const bar = wrap.firstElementChild;
              if (document.body.classList.contains('viewer')) bar.classList.add('fixed');
              top.insertAdjacentElement('afterend', bar);
            }
            if (S.screen === 'recherche' && app && !app.querySelector('.en2-guide')) {
              const pg = app.querySelector('.rg-wrap, main, .pg');
              if (pg) {
                const g = document.createElement('div');
                g.innerHTML = guideReliquesHtml();
                pg.insertAdjacentElement('afterbegin', g.firstElementChild);
              }
            }
          }
        } catch (er) { }
        return r;
      });
    } catch (e) { console.warn('EnergieReliques render', e); }

    // 5. Clic sur « + » -> Pop-up de confirmation Oui / Non (50 gemmes pour +60 énergie)
    document.addEventListener('click', e => {
      const btn = e.target && e.target.closest && e.target.closest('[data-en2-ref]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      confirmRefill(btn.getAttribute('data-en2-ref'), 0);
    });

    // Rafraîchit les compteurs et chronos d'énergie toutes les 15s
    setInterval(refreshDom, 15000);
  }

  window.EnergieReliques = {
    init, maxEn, regen, costCamp, costCav, spend, refill, confirmRefill, showNoEnergy, showToast,
    addRelic, getRelic, RELIQUES, EN_SVG, qgHtml, barHtml, guideReliquesHtml
  };
})();
