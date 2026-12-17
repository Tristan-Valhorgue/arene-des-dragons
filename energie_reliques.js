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

  function fmtMs(ms) {
    if (!ms || ms <= 0) return 'Pleine';
    const s = Math.ceil(ms / 1000), m = Math.floor(s / 60), r = s % 60;
    return `+1 dans ${m}m ${String(r).padStart(2, '0')}s`;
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

  /* Popup claire si énergie insuffisante */
  function showNoEnergy(kind, cost) {
    document.querySelectorAll('.en2-ov').forEach(x => x.remove());
    const st = regen(kind), SV = ensureSV(), e = SV.en2;
    const lbl = kind === 'camp' ? 'Énergie Campagne' : 'Énergie Caverne';
    const ico = kind === 'camp' ? '⚡' : '⛏️';
    const leftRef = REFILL_MAX_DAY - (e[kind === 'camp' ? 'refCamp' : 'refCav'] | 0);
    const ov = document.createElement('div');
    ov.className = 'en2-ov';
    ov.innerHTML = `<div class="en2-box">
      <h3>${ico} ${lbl} insuffisante</h3>
      <p>Ce combat coûte <b>${cost}</b> d’énergie (tu en as <b>${st.val}/${st.max}</b>).<br><small>Régénération : +1 toutes les 6 min · ${fmtMs(st.nextMs)}</small></p>
      <div class="en2-row">
        <button type="button" class="btn" id="en2Ref"${leftRef > 0 && SV.gems >= REFILL_COST ? '' : ' disabled'}>+${REFILL_AMT} énergie · ${REFILL_COST} 💎 (${leftRef}/${REFILL_MAX_DAY})</button>
        <button type="button" class="btn ghost" id="en2Cls">Fermer</button>
      </div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#en2Cls').onclick = () => ov.remove();
    ov.onclick = ev => { if (ev.target === ov) ov.remove(); };
    ov.querySelector('#en2Ref').onclick = () => {
      const r = refill(kind);
      ov.remove();
      showToast(r.msg);
    };
  }

  /* Barre d'énergie & reliques (injectée proprement en haut de Campagne, Caverne, Recherche) */
  function barHtml(focusKind) {
    const c1 = regen('camp'), c2 = regen('cav'), SV = ensureSV(), r = SV.mrel;
    const pill = (k, ico, nom, st) => `<div class="en2-pill${focusKind === k ? ' hi' : ''}">
      <span class="en2-i">${ico}</span>
      <div><b>${nom} : ${st.val}/${st.max}</b><small>${fmtMs(st.nextMs)}</small></div>
      <button type="button" class="en2-plus" data-en2-ref="${k}" title="Recharger +${REFILL_AMT} (${REFILL_COST} gemmes)">+</button>
    </div>`;
    return `<div class="en2-bar" id="en2Bar">
      ${pill('camp', '⚡', 'Campagne', c1)}
      ${pill('cav', '⛏️', 'Caverne', c2)}
      <div class="en2-rels" title="Reliques spéciales pour améliorer les capacités des dragons">
        <span>🔮 ${r.cav | 0}</span>
        <span>🐚 ${r.cote | 0}</span>
        <span>🔥 ${r.vol | 0}</span>
      </div>
    </div>`;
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
.en2-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:center;padding:7px 12px;margin:8px auto 6px;max-width:1100px;border-radius:16px;background:rgba(16,10,34,.86);border:1px solid rgba(255,209,102,.28);backdrop-filter:blur(10px);box-shadow:0 6px 20px rgba(0,0,0,.4)}
.en2-bar.fixed{position:fixed;top:calc(54px + var(--st,0px));left:50%;transform:translateX(-50%);z-index:9;margin:0;max-width:calc(100vw - 24px);pointer-events:auto}
.en2-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2100;padding:10px 18px;border-radius:12px;background:rgba(24,14,48,.96);border:1.5px solid #ffd166;color:#fff;font:700 13.5px Inter,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.6);pointer-events:none}
.en2-pill{display:flex;align-items:center;gap:8px;padding:5px 10px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12)}
.en2-pill.hi{border-color:rgba(255,209,102,.65);background:rgba(255,209,102,.12)}
.en2-i{font-size:18px;line-height:1}
.en2-pill b{display:block;font-size:12.5px;color:#fff;line-height:1.15}
.en2-pill small{display:block;font-size:10.5px;color:#b9aed8}
.en2-plus{width:26px;height:26px;border-radius:8px;border:1px solid rgba(255,209,102,.55);background:rgba(255,209,102,.18);color:#ffd166;font-weight:800;font-size:16px;line-height:1;cursor:pointer;display:grid;place-items:center}
.en2-plus:hover{background:#ffd166;color:#1c1004}
.en2-rels{display:flex;gap:8px;align-items:center;padding:5px 12px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);font:800 12.5px Inter,sans-serif;color:#ffe699}
.en2-ov{position:fixed;inset:0;z-index:1900;display:grid;place-items:center;padding:16px;background:rgba(6,4,16,.8);backdrop-filter:blur(6px)}
.en2-box{width:min(420px,92vw);padding:20px 22px;border-radius:18px;text-align:center;background:linear-gradient(160deg,rgba(36,24,72,.98),rgba(16,10,36,.98));border:2px solid #ffd166;box-shadow:0 18px 50px rgba(0,0,0,.65)}
.en2-box h3{margin:0 0 8px;font-size:22px;color:#ffd166}.en2-box p{margin:0 0 14px;font-size:14px;color:#d9d0f2}
.en2-row{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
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

    // 1 & 2. Envelopper beginBattle uniquement (là où le combat démarre vraiment : fini la double dépense sur dialogues/préchargements !)
    try {
      const bb0 = ev('beginBattle');
      ev('f=>{beginBattle=f}')(function (mode, teams, env, names, extra) {
        if (extra && extra.kind === 'cav') {
          const c = costCav(extra.cavC || 1, extra.cavI || 0);
          if (!spend('cav', c)) { showNoEnergy('cav', c); return; }
        } else if (mode === 'solo' && extra && !extra.kind && !extra.auto && extra.stage) {
          const c = costCamp(extra.stage);
          if (!spend('camp', c)) { showNoEnergy('camp', c); return; }
        }
        return bb0.apply(this, arguments);
      });
    } catch (e) { console.warn('EnergieReliques beginBattle', e); }

    // 3. Attribuer les Reliques Spéciales en fin de combat Caverne / Côte / Volcan / Campagne Volcan / Expédition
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
              // Chapitre 1 (Volcan / Terres de braise : étapes 1-6) ou étapes avancées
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

    // 4. Afficher la Relique gagnée dans la boîte de fin de combat (compatible Butin .bt-grid ET .loot !)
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

    // 5. Injecter la barre d'énergie sur Campagne / Caverne / Recherche (position fixe en mode 3D viewer !)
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

    document.addEventListener('click', e => {
      const btn = e.target && e.target.closest && e.target.closest('[data-en2-ref]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const k = btn.getAttribute('data-en2-ref');
      const r = refill(k);
      showToast(r.msg);
    });
  }

  window.EnergieReliques = {
    init, maxEn, regen, costCamp, costCav, spend, refill, showNoEnergy, showToast,
    addRelic, getRelic, RELIQUES, barHtml, guideReliquesHtml
  };
})();
