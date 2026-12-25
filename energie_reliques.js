/* Arène des Dragons — 2 Énergies (Campagne & Caverne, max 80→150, +1 / 6 min, coût 6→12/combat, remboursée en défaite)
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

  /* Icônes RPG peintes (WebP dans img/icons/) */
  const EN_SVG = {
    camp: `<img class="en2-svg rpg-ic" src="img/icons/res_en_camp.webp?v=296" alt="" draggable="false">`,
    cav: `<img class="en2-svg rpg-ic" src="img/icons/res_en_cav.webp?v=296" alt="" draggable="false">`,
    gem: `<img class="en2-svg sm rpg-ic" src="img/icons/res_gem.webp?v=296" alt="" draggable="false">`
  };

  const REL_SVG = {
    cav: `<img class="en2-rsvg rpg-ic" src="img/icons/res_rel_cav.webp?v=296" alt="" draggable="false">`,
    cote: `<img class="en2-rsvg rpg-ic" src="img/icons/res_rel_cote.webp?v=296" alt="" draggable="false">`,
    vol: `<img class="en2-rsvg rpg-ic" src="img/icons/res_rel_vol.webp?v=296" alt="" draggable="false">`
  };

  const RELIQUES = {
    cav:  { n: 'Reliques des Cavernes', short: 'Rel. Cavernes', ico: REL_SVG.cav,  col: '#4ade80', where: 'Caverne des Gobelins (Ch. 1)', go: 'cav' },
    cote: { n: 'Reliques de la Côte',   short: 'Rel. Côte',     ico: REL_SVG.cote, col: '#38bdf8', where: 'La Côte (Ch. 2) & Expédition', go: 'cav' },
    vol:  { n: 'Reliques du Volcan',    short: 'Rel. Volcan',   ico: REL_SVG.vol,  col: '#ff7043', where: 'Le Volcan (Ch. 3) & Campagne avancée (ét. 42+)', go: 'cav' }
  };

  function maxEn() {
    let niv = 1;
    try {
      const SV = _('SV');
      if (window.Compte && Compte.niveau) niv = Math.max(SV.cn | 0, Compte.niveau(SV.cx || 0).n);
      else niv = SV.cn | 0 || 1;
    } catch (e) { }
    // 80 au niveau 1 (8h de regen sans perte la nuit) -> 150 au niveau 50+
    return Math.min(150, 80 + Math.floor(Math.max(0, niv - 1) * 1.45));
  }

  /* Heure locale (cohérente avec quetes.js et arene_rework.js) */
  function todayStr() {
    const d = new Date();
    const p2 = n => (n < 10 ? '0' : '') + n;
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  }

  const GIFT_USERS = new Set(['nini', 'cheche', 'lolo', 'jean']);
  const GIFT_KEY = 'gift10k_nc_20261219';
  const normNom = s => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  function checkVipGift(SV) {
    try {
      if (!SV || !SV.en2 || SV.en2[GIFT_KEY]) return;
      const noms = [];
      if (window.Compte && Compte.session) {
        const s = Compte.session();
        if (s && s.nom) noms.push(s.nom);
      }
      if (!noms.some(n => GIFT_USERS.has(normNom(n)))) return;
      const now = Date.now();
      SV.en2[GIFT_KEY] = 1;
      SV.en2.camp = (SV.en2.camp | 0) + 10000;
      SV.en2.cav = (SV.en2.cav | 0) + 10000;
      SV.en2.campT = now;
      SV.en2.cavT = now;
      try { _('save')(); } catch (er) { }
      setTimeout(() => {
        try { showToast('Cadeau reçu : +10 000 Énergie Campagne & +10 000 Énergie Aventure !'); } catch (er) { }
      }, 900);
    } catch (er) { }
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
    checkVipGift(SV);
    return SV;
  }

  function regen(kind) {
    const SV = ensureSV(), e = SV.en2, mx = maxEn(), now = Date.now();
    const tk = kind + 'T';
    if (e[kind] >= mx) {
      e[tk] = now;
      return { val: e[kind], max: mx, nextMs: 0 };
    }
    if (e[tk] > now) e[tk] = now;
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

  function spend(kind, cost, combat) {
    const st = regen(kind);
    if (st.val < cost) return false;
    const SV = ensureSV(), e = SV.en2, mx = st.max;
    const wasFull = e[kind] >= mx;
    e[kind] -= cost;
    if (combat) e.du = { k: kind, c: cost };   // énergie du combat en cours : effacée à sa fin ; encore là au démarrage = page fermée en plein combat
    if (wasFull && e[kind] < mx) e[kind + 'T'] = Date.now();
    try { _('save')(); } catch (er) { }
    return true;
  }

  function rendDue() {
    const e = ensureSV().en2, s = e.du; delete e.du;
    if (!s || (s.k !== 'camp' && s.k !== 'cav') || !(s.c > 0 && s.c <= 12)) return;
    regen(s.k); e[s.k] = (e[s.k] | 0) + s.c;   // invité : enregistré dès le message ; compte connecté : à la prochaine sauvegarde normale (pas avant la réponse du serveur)
    let n = 0; const t = setInterval(() => {
      if (document.getElementById('ad-boot') && ++n < 120) return;
      clearInterval(t); if (_('SV').en2 !== e) return;   // une partie plus récente est arrivée du serveur entre-temps
      showToast(`Combat interrompu : +${s.c} ${s.k === 'camp' ? 'Énergie Campagne' : 'Énergie Aventure'} rendue.`);
      try { if (!(window.Compte && Compte.session && Compte.session())) _('save')(); } catch (er) { }
    }, 500);
  }

  function refund(kind, cost) {
    if (!cost || cost <= 0) return;
    const SV = ensureSV(), e = SV.en2;
    delete e.du; e[kind] = (e[kind] | 0) + cost;
    try { _('save')(); } catch (er) { }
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
    const lbl = isCamp ? 'Énergie Campagne' : 'Énergie Aventure';
    const col = isCamp ? '#ffd166' : '#34d399';
    const leftRef = REFILL_MAX_DAY - (e[isCamp ? 'refCamp' : 'refCav'] | 0);
    const canBuy = leftRef > 0 && (SV.gems | 0) >= REFILL_COST;
    const afterVal = st.val + REFILL_AMT;
    const reason = leftRef <= 0
      ? `Limite atteinte (${REFILL_MAX_DAY} recharges max par jour).`
      : (SV.gems | 0) < REFILL_COST
        ? `Il te manque ${REFILL_COST - (SV.gems | 0)} gemmes (tu en as ${SV.gems | 0}).`
        : '';

    const ov = document.createElement('div');
    ov.className = 'en2-ov';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = `<div class="en2-box" style="--ec:${col}">
      <div class="en2-bico">${EN_SVG[kind]}</div>
      <h3>${needCost ? `${lbl} insuffisante` : `Recharger ${lbl}`}</h3>
      ${needCost ? `<p class="en2-sub">Ce combat demande <b>${needCost}</b> d’énergie (tu as <b>${st.val}/${st.max}</b>).</p>` : ''}
      <p class="en2-ask">Échanger <b class="en2-gem">${EN_SVG.gem} ${REFILL_COST} gemmes</b> contre <b style="color:${col}">+${REFILL_AMT} d’énergie</b> ?</p>
      <div class="en2-prev">
        <span><b>${st.val}</b> / ${st.max}</span>
        <span class="en2-arr">→</span>
        <span style="color:${col}"><b>${afterVal}</b> / ${st.max}</span>
      </div>
      <div class="en2-meta">
        <span>Tes gemmes : <b>${(SV.gems | 0).toLocaleString('fr-FR')}</b></span>
        <span>·</span>
        <span>Recharges du jour : <b>${leftRef}/${REFILL_MAX_DAY}</b></span>
      </div>
      <small class="en2-reg">Régénération auto : +1 toutes les 6 min (${fmtMs(st.nextMs)})${afterVal > st.max ? ' · Le surplus est conservé' : ''}</small>
      ${reason ? `<p class="en2-warn">${reason}</p>` : ''}
      <div class="en2-row">
        <button type="button" class="btn en2-yes" id="en2Yes"${canBuy ? '' : ' disabled'}>Oui (+${REFILL_AMT} · ${REFILL_COST} gemmes)</button>
        <button type="button" class="btn ghost en2-no" id="en2No">Non</button>
      </div>
    </div>`;
    document.body.appendChild(ov);
    const close = () => { document.removeEventListener('keydown', onKey); ov.remove(); };
    const onKey = ev => { if (ev.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    ov.querySelector('#en2No').onclick = close;
    ov.onclick = ev => { if (ev.target === ov) close(); };
    const yesBtn = ov.querySelector('#en2Yes');
    yesBtn.onclick = () => {
      const v = document.createElement('div'); v.style.cssText = 'position:fixed;inset:0;z-index:1900'; document.body.appendChild(v); setTimeout(() => v.remove(), 400);   // v295
      const r = refill(kind);
      close();
      showToast(r.msg);
    };
    setTimeout(() => { try { (canBuy ? yesBtn : ov.querySelector('#en2No')).focus(); } catch (er) { } }, 20);
  }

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

  /* Widget compact élégant pour l'écran principal (QG) — aligné à droite pour ne jamais croiser le dock gauche */
  function qgHtml() {
    if (!EV) return '';
    const c1 = regen('camp'), c2 = regen('cav');
    return `<div class="en2-qg" id="en2Qg">
      ${pillHtml('camp', 'Campagne', c1, true, false)}
      ${pillHtml('cav', 'Aventure', c2, true, false)}
    </div>`;
  }

  /* Barre d'énergie & reliques (injectée en haut de Campagne, Caverne, Recherche) */
  function barHtml(focusKind, compact, posCls) {
    if (!EV) return '';
    const c1 = regen('camp'), c2 = regen('cav'), SV = ensureSV(), r = SV.mrel;
    return `<div class="en2-bar${compact ? ' fixed' + (posCls ? ' ' + posCls : '') : ''}" id="en2Bar">
      ${pillHtml('camp', 'Campagne', c1, !!compact, focusKind === 'camp')}
      ${pillHtml('cav', 'Aventure', c2, !!compact, focusKind === 'cav')}
      <div class="en2-rels" title="Reliques spéciales pour améliorer les capacités des dragons">
        <span>${REL_SVG.cav} ${r.cav | 0}</span>
        <span>${REL_SVG.cote} ${r.cote | 0}</span>
        <span>${REL_SVG.vol} ${r.vol | 0}</span>
      </div>
    </div>`;
  }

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
    if (!EV) return '';
    const SV = ensureSV(), r = SV.mrel;
    return `<div class="en2-guide">
      <div class="en2-ghd"><b>Reliques spéciales de Maîtrise des Capacités</b><small>Utilisées dès le niveau 3 de capacité (moins d’or requis !)</small></div>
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
.en2-rsvg{width:16px;height:16px;display:inline-block;vertical-align:-3px;flex:none;filter:drop-shadow(0 1px 3px rgba(0,0,0,.5))}
.en2-gi .en2-rsvg{width:26px;height:26px;display:block}
.en2-qg{position:fixed;top:calc(52px + var(--st,0px));right:calc(10px + var(--sr,0px));display:flex;align-items:center;gap:8px;z-index:6;pointer-events:auto;max-width:calc(100vw - 20px)}
.short .en2-qg{top:calc(44px + var(--st,0px));gap:6px}
.en2-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:center;padding:8px 14px;margin:8px auto 6px;max-width:1100px;border-radius:18px;background:linear-gradient(160deg,rgba(22,14,46,.9),rgba(12,8,28,.92));border:1px solid rgba(255,209,102,.32);backdrop-filter:blur(12px);box-shadow:0 8px 24px rgba(0,0,0,.45)}
.en2-bar.fixed{position:fixed;bottom:calc(10px + var(--sb,0px));left:calc(10px + var(--sl,0px));top:auto;right:auto;transform:none;z-index:9;margin:0;padding:5px 9px;gap:6px;max-width:calc(100vw - 20px);pointer-events:auto;border-radius:999px}
.en2-bar.fixed.pos-tr{top:calc(52px + var(--st,0px));right:calc(10px + var(--sr,0px));bottom:auto;left:auto}
.short .en2-bar.fixed{bottom:calc(6px + var(--sb,0px));padding:4px 7px;gap:5px}
.short .en2-bar.fixed.pos-tr{top:calc(44px + var(--st,0px));bottom:auto}
.short .en2-bar.fixed .en2-rels{display:none}
/* v251 : téléphone : en Campagne et dans la Caverne, seule la jauge du lieu reste (l'autre ne sert pas ici) ; elle ne
   couvre plus « Combattre » ni les cases. Le « + » est plus facile à toucher. */
.short .en2-bar.fixed .en2-pill:not(.hi){display:none}
.short .en2-pill.sm .en2-plus{width:30px;height:30px}
/* Caverne : la jauge se range à gauche de la colonne des cases (elle en cachait la première ligne), sans son nom */
.short .en2-bar.fixed.pos-tr{right:calc(144px + var(--sr,0px))}
.short .en2-bar.fixed.pos-tr .en2-toprow b{display:none}
.short .en2-bar.fixed.pos-tr .en2-pill.sm{min-width:0}
.en2-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2100;padding:10px 18px;border-radius:12px;background:rgba(24,14,48,.96);border:1.5px solid #ffd166;color:#fff;font:700 13.5px Inter,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.6);pointer-events:none}
.en2-pill{--ec:#ffd166;--eg:linear-gradient(90deg,#ff9f1c,#ffd166,#fff3a8);display:flex;align-items:center;gap:9px;padding:6px 10px 6px 9px;border-radius:14px;background:linear-gradient(160deg,rgba(20,14,42,.88),rgba(11,8,26,.92));border:1.25px solid rgba(255,209,102,.35);backdrop-filter:blur(10px);box-shadow:0 6px 18px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.12);min-width:184px}
.en2-pill.t-cav{--ec:#34d399;--eg:linear-gradient(90deg,#0ea5e9,#34d399,#a7f3d0);border-color:rgba(52,211,153,.4)}
.en2-pill.hi{border-color:var(--ec);box-shadow:0 6px 20px rgba(0,0,0,.45),0 0 14px color-mix(in srgb,var(--ec) 35%,transparent)}
.en2-pill.sm{min-width:148px;padding:4px 8px 4px 6px;gap:6px;border-radius:999px}
.short .en2-pill.sm{min-width:130px;padding:3px 7px;gap:5px}
.en2-i{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;flex:none;background:radial-gradient(circle at 30% 25%,color-mix(in srgb,var(--ec) 36%,transparent),rgba(0,0,0,.35));border:1px solid color-mix(in srgb,var(--ec) 55%,transparent)}
.en2-pill.sm .en2-i{width:25px;height:25px}
.en2-pill.sm .en2-svg{width:16px;height:16px}
.en2-info{flex:1;min-width:0}
.en2-toprow{display:flex;align-items:baseline;justify-content:space-between;gap:6px;line-height:1.1}
.en2-toprow b{font-size:11.5px;color:#e9e2ff;font-weight:700;letter-spacing:.15px}
.en2-val{font-size:13px;font-weight:900;color:var(--ec);font-variant-numeric:tabular-nums}
.en2-val em{font-style:normal;font-size:10.5px;font-weight:700;color:rgba(255,255,255,.78)}
.en2-track{height:5px;margin:3px 0 2px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden}
.en2-track i{display:block;height:100%;border-radius:99px;background:var(--eg);box-shadow:0 0 8px color-mix(in srgb,var(--ec) 60%,transparent);transition:width .3s ease}
.en2-tm{display:block;font-size:10px;color:#c7bce6;line-height:1;white-space:nowrap}
.en2-plus{position:relative;width:28px;height:28px;border-radius:50%;border:1.5px solid color-mix(in srgb,var(--ec) 68%,transparent);background:color-mix(in srgb,var(--ec) 20%,rgba(12,8,28,.65));color:var(--ec);font-weight:900;font-size:16px;line-height:1;cursor:pointer;display:grid;place-items:center;flex:none;transition:transform .12s,background .15s,color .15s}
.en2-plus::after{content:'';position:absolute;inset:-8px}
.en2-plus:hover,.en2-plus:active{background:var(--ec);color:#120a1f;transform:scale(1.08)}
.en2-pill.sm .en2-plus{width:26px;height:26px;font-size:15px}
.en2-rels{display:flex;gap:10px;align-items:center;padding:5px 12px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);font:800 12.5px Inter,sans-serif;color:#ffe699}
.en2-rels span{display:inline-flex;align-items:center;gap:4px}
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
.en2-reg{display:block;font-size:11.5px;color:#bcb2db;margin-bottom:14px}
.en2-warn{margin:-6px 0 12px;font-size:12.5px;font-weight:700;color:#ff8a8a}
.en2-row{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.en2-yes{min-width:170px}
.en2-no{min-width:96px}
.en2-guide{margin:10px 0 16px;padding:14px 16px;border-radius:16px;background:linear-gradient(155deg,rgba(34,22,68,.88),rgba(16,10,36,.92));border:1.5px solid rgba(255,209,102,.32)}
.en2-ghd{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;align-items:baseline;margin-bottom:10px}
.en2-ghd b{font-size:15px;color:#ffd166}.en2-ghd small{font-size:12px;color:#c7bce6}
.en2-ggrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px}
.en2-gc{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:13px;background:rgba(255,255,255,.05);border:1px solid color-mix(in srgb,var(--rc,#ffd166) 40%,rgba(255,255,255,.12))}
.en2-gi{flex:none;width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:rgba(255,255,255,.06);border:1px solid color-mix(in srgb,var(--rc,#ffd166) 45%,transparent)}
.en2-gc > div{flex:1;min-width:0}
.en2-gc b{display:block;font-size:13px;color:#fff}
.en2-gc small{display:block;font-size:11.5px;color:#c7bce6;line-height:1.3}
.en2-gc .btn{min-height:36px;padding:5px 12px;font-size:12px;flex:none}
html.rot .en2-ov{padding:8px}html.rot .en2-box{box-sizing:border-box;width:min(520px,calc(var(--vw)*92));max-height:calc(var(--zh) - 16px);overflow:auto;padding:12px 20px}
html.rot .en2-bico{width:40px;height:40px;margin-bottom:6px}html.rot .en2-bico .en2-svg{width:24px;height:24px}html.rot .en2-ask{margin-bottom:8px}html.rot .en2-reg{margin-bottom:8px}html.rot .en2-warn{margin:0 0 8px}
html.rot .en2-row{position:sticky;bottom:-12px;margin:0 -20px -12px;padding:6px 20px 12px;background:rgba(18,12,38,.97)}
@media (max-width:600px){.en2-qg{gap:5px}.en2-pill.sm{min-width:124px}.en2-pill.sm .en2-toprow b{display:none}}
@media (prefers-reduced-motion:reduce){.en2-ov{animation:none}.en2-track i,.en2-plus{transition:none}}
`;

  function init(ev) {
    EV = ev;
    if (installed) return;
    installed = true;
    if (!document.getElementById('en2-css')) {
      const s = document.createElement('style'); s.id = 'en2-css'; s.textContent = CSS; document.head.appendChild(s);
    }

    // 0. Combat coupé par la fermeture de la page : énergie rendue
    try { rendDue(); } catch (e) { console.warn('EnergieReliques rendDue', e); }

    // 1. Envelopper beginBattle : retourne false si énergie insuffisante (évite tout crash TypeError chez les appelants !)
    try {
      const bb0 = ev('beginBattle');
      ev('f=>{beginBattle=f}')(function (mode, teams, env, names, extra) {
        let spent = null;
        if (extra && extra.kind === 'cav') {
          const c = costCav(extra.cavC || 1, extra.cavI || 0);
          if (!spend('cav', c, 1)) { confirmRefill('cav', c); return false; }
          spent = { k: 'cav', c };
        } else if (mode === 'solo' && extra && !extra.kind && !extra.auto && extra.stage) {
          const c = costCamp(extra.stage);
          if (!spend('camp', c, 1)) { confirmRefill('camp', c); return false; }
          spent = { k: 'camp', c };
        }
        const res = bb0.apply(this, arguments);
        if (spent) {
          try { const G = _('G'); if (G) G._en2Spent = spent; } catch (er) { }
        }
        return res;
      });
    } catch (e) { console.warn('EnergieReliques beginBattle', e); }

    // 2. Fin de combat : remboursement d'énergie en cas de défaite + attribution des Reliques Spéciales en victoire
    try {
      const fin0 = ev('finish');
      ev('f=>{finish=f}')(function () {
        try { delete _('SV').en2.du; } catch (er) { }
        const r = fin0.apply(this, arguments);
        try {
          const G = _('G');
          // Remboursement intégral de l'énergie en cas de défaite (confort pour les boss tactiques !)
          if (G && G.winner !== 0 && G._en2Spent && !G._en2Ref) {
            G._en2Ref = 1;
            refund(G._en2Spent.k, G._en2Spent.c);
            showToast(`Défaite : +${G._en2Spent.c} ${G._en2Spent.k === 'camp' ? 'Énergie Campagne' : 'Énergie Aventure'} remboursée !`);
          }
          if (G && G.winner === 0 && !G._mrelGiven) {
            G._mrelGiven = 1;
            let rk = null, qty = 0;
            if (G.kind === 'cav') {
              const cc = G.cavC || 1, ci = G.cavI || 0;
              rk = cc === 3 ? 'vol' : cc === 2 ? 'cote' : 'cav';
              qty = 2 + Math.floor(ci / 8) + ((ci % 10 === 9) ? 2 : 0);
            } else if (G.kind === 'exp') {
              rk = 'cote';
              qty = 1 + ((G.xd && G.xd.boss) ? 2 : 0);
            } else if (G.mode === 'solo' && !G.kind && G.stage >= 42) {
              // Reliques du Volcan en Campagne avancée (étapes 42+, plus de farm facile aux étapes 1-6 !)
              const d = _('stageDef')(G.stage);
              if (d) { rk = 'vol'; qty = 1 + ((d.boss || d.giant) ? 2 : 0); }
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

    // 3. Afficher la Relique gagnée dans la boîte de fin de combat (.bt-g natif de butin.js !)
    try {
      const eb0 = ev('endBox');
      ev('f=>{endBox=f}')(function () {
        let h = eb0.apply(this, arguments);
        try {
          const G = _('G');
          if (G && G._mrelLoot && h) {
            const m = RELIQUES[G._mrelLoot.k];
            if (h.includes('class="bt-grid"')) {
              const card = `<div class="bt-g bt-w2" style="border:1.5px solid ${m.col};--d:60ms"><span style="width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:rgba(255,255,255,.07);flex:none">${m.ico}</span><span class="bt-tx"><b>+${G._mrelLoot.n} ${m.short}</b><small>Relique de Maîtrise</small></span></div>`;
              h = h.replace(/<div class="bt-grid"[^>]*>/, match => match + card);
            } else if (h.includes('<div class="loot">')) {
              const tag = `<div class="lt new"><span style="width:44px;display:grid;place-items:center;flex:none">${m.ico}</span><span><b>+${G._mrelLoot.n} ${m.n}</b><small>Pour améliorer les capacités</small></span></div>`;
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
        try { ensureSV(); } catch (er) { }
        const r = ren0.apply(this, arguments);
        try {
          const S = _('S');
          if (S && (S.screen === 'camp' || S.screen === 'cav' || S.screen === 'recherche')) {
            const app = document.getElementById('app');
            const top = app && app.querySelector('header.top, .top');
            if (top && !app.querySelector('#en2Bar')) {
              const isViewer = document.body.classList.contains('viewer');
              const wrap = document.createElement('div');
              wrap.innerHTML = barHtml(S.screen === 'cav' ? 'cav' : 'camp', isViewer, S.screen === 'cav' ? 'pos-tr' : 'pos-bl');
              top.insertAdjacentElement('afterend', wrap.firstElementChild);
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

    setInterval(refreshDom, 15000);
  }

  window.EnergieReliques = {
    init, maxEn, regen, costCamp, costCav, spend, refund, refill, confirmRefill, showNoEnergy, showToast,
    addRelic, getRelic, RELIQUES, EN_SVG, REL_SVG, qgHtml, barHtml, guideReliquesHtml
  };
})();
