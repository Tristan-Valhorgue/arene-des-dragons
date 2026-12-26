/* Arène des Dragons — Animations & fiches explicatives Boutique (Forge, Fragments, Tome de maître, Recyclage) */
(function () {
  'use strict';

  let _ev = null;
  const _ = c => { try { return _ev ? _ev(c) : null; } catch (e) { return null; } };

  const RAR_META = [
    { name: 'COMMUN',     short: 'Gris',       col: '#94a3b8', bg: 'rgba(148,163,184,.18)', glow: 'rgba(148,163,184,.45)' },
    { name: 'PEU COMMUN', short: 'Vert',       col: '#4ade80', bg: 'rgba(74,222,128,.18)',  glow: 'rgba(74,222,128,.55)'  },
    { name: 'ÉPIQUE',     short: 'Violet',     col: '#c084fc', bg: 'rgba(192,132,252,.22)', glow: 'rgba(192,132,252,.72)' },
    { name: 'LÉGENDAIRE', short: 'Or',         col: '#ffd166', bg: 'rgba(255,209,102,.24)', glow: 'rgba(255,209,102,.88)' }
  ];

  const SET_COLORS = [
    '#ff6b35', // 0 Braise
    '#38bdf8', // 1 Givre
    '#4ade80', // 2 Sylve
    '#2dd4bf', // 3 Zéphyr
    '#a855f7', // 4 Ombre
    '#fbbf24', // 5 Aurore
    '#f59e0b', // 6 Titan
    '#60a5fa', // 7 Foudre
    '#22d3ee', // 8 Corail
    '#f43f5e', // 9 Obsidienne
    '#ef4444', // 10 Chasseur
    '#e879f9'  // 11 Ancien
  ];

  const SLOT_ROLE = [
    'Augmente l’Attaque (ATQ)',
    'Augmente les Points de Vie (PV)',
    'Augmente la Vitesse (VIT)',
    'Augmente la Défense (DÉF)',
    'Bonus secondaire d’Attaque (ATQ)',
    'Bonus secondaire de Points de Vie (PV)'
  ];

  function injectCSS() {
    if (document.getElementById('sfx-shop-css')) return;
    const st = document.createElement('style');
    st.id = 'sfx-shop-css';
    st.textContent = `
      .sfx-ov{position:fixed;inset:0;z-index:2147483300;background:radial-gradient(circle at 50% 42%,rgba(28,14,58,.86),rgba(6,3,16,.94));backdrop-filter:blur(9px);display:flex;align-items:center;justify-content:center;padding:16px;animation:sfxFade .22s ease-out}
      @keyframes sfxFade{from{opacity:0}to{opacity:1}}
      .sfx-stage{position:relative;width:min(460px,95vw);display:flex;flex-direction:column;align-items:center}

      /* Phase 1 : Charge / Forge */
      .sfx-charge{position:relative;display:flex;flex-direction:column;align-items:center;gap:16px;padding:34px 20px;text-align:center}
      .sfx-orb{position:relative;width:174px;height:174px;border-radius:28px;padding:4px;background:linear-gradient(145deg,var(--rc,#ffd166),rgba(255,255,255,.15),var(--rc,#ffd166));box-shadow:0 0 60px var(--rg,rgba(255,209,102,.7)),0 18px 42px rgba(0,0,0,.75);animation:sfxShake .55s ease-in-out infinite}
      .sfx-orb img{width:100%;height:100%;object-fit:cover;border-radius:24px;display:block}
      .sfx-ring{position:absolute;inset:-22px;border-radius:50%;border:2.5px solid var(--rc,#ffd166);opacity:.85;animation:sfxRing .65s ease-out infinite}
      .sfx-ring.r2{inset:-40px;border-style:dashed;opacity:.5;animation:sfxSpin 2.2s linear infinite}
      .sfx-charge-txt{font:400 24px/1.1 Anton,Impact,sans-serif;letter-spacing:1.2px;color:#fff7d6;text-transform:uppercase;text-shadow:0 0 22px var(--rg,rgba(255,209,102,.8))}
      @keyframes sfxShake{0%,100%{transform:scale(1) rotate(0)}20%{transform:scale(1.06) rotate(-4deg)}40%{transform:scale(1.1) rotate(4deg)}60%{transform:scale(1.08) rotate(-3deg)}80%{transform:scale(1.13) rotate(3deg)}}
      @keyframes sfxRing{from{transform:scale(.78);opacity:.95}to{transform:scale(1.42);opacity:0}}
      @keyframes sfxSpin{to{transform:rotate(360deg)}}

      /* Flash & particules */
      .sfx-flash{position:fixed;inset:0;pointer-events:none;background:radial-gradient(circle at 50% 45%,#fff 0%,var(--rc,#ffd166) 32%,transparent 72%);opacity:0;animation:sfxBoom .55s ease-out forwards;z-index:2147483305}
      @keyframes sfxBoom{0%{opacity:.95;transform:scale(.4)}45%{opacity:.65;transform:scale(1.15)}100%{opacity:0;transform:scale(1.6)}}
      .sfx-sparks{position:absolute;inset:0;pointer-events:none;overflow:visible}
      .sfx-sp{position:absolute;left:50%;top:38%;width:8px;height:8px;border-radius:50%;background:var(--sc,#ffd166);box-shadow:0 0 12px var(--sc,#ffd166);animation:sfxSp .95s cubic-bezier(.16,.84,.3,1) forwards}
      @keyframes sfxSp{0%{transform:translate(-50%,-50%) scale(1.2);opacity:1}100%{transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) scale(0);opacity:0}}

      /* Phase 2 : Carte Révélation */
      .sfx-card{position:relative;width:100%;border-radius:24px;overflow:hidden;border:2px solid var(--rc,#ffd166);background:radial-gradient(circle at 50% 0%,var(--rb,rgba(255,209,102,.2)),transparent 55%),linear-gradient(168deg,#27154d 0%,#140b2b 58%,#0d071d 100%);box-shadow:0 0 56px var(--rg,rgba(255,209,102,.48)),0 24px 62px rgba(0,0,0,.82);animation:sfxPop .38s cubic-bezier(.22,1.28,.36,1) both;color:#fff}
      @keyframes sfxPop{from{opacity:0;transform:scale(.76) translateY(20px)}to{opacity:1;transform:none}}
      .sfx-rays{position:absolute;left:50%;top:96px;width:440px;height:440px;margin:-220px 0 0 -220px;background:conic-gradient(from 0deg,transparent 0 18deg,var(--rg,rgba(255,209,102,.24)) 20deg 26deg,transparent 28deg 54deg,var(--rg,rgba(255,209,102,.24)) 56deg 62deg,transparent 64deg 90deg,var(--rg,rgba(255,209,102,.24)) 92deg 98deg,transparent 100deg 126deg,var(--rg,rgba(255,209,102,.24)) 128deg 134deg,transparent 136deg 162deg,var(--rg,rgba(255,209,102,.24)) 164deg 170deg,transparent 172deg 198deg,var(--rg,rgba(255,209,102,.24)) 200deg 206deg,transparent 208deg 234deg,var(--rg,rgba(255,209,102,.24)) 236deg 242deg,transparent 244deg 270deg,var(--rg,rgba(255,209,102,.24)) 272deg 278deg,transparent 280deg 306deg,var(--rg,rgba(255,209,102,.24)) 308deg 314deg,transparent 316deg 342deg,var(--rg,rgba(255,209,102,.24)) 344deg 350deg,transparent 352deg 360deg);opacity:.55;animation:sfxSpin 16s linear infinite;pointer-events:none}
      .sfx-top{position:relative;z-index:2;padding:20px 20px 14px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px}
      .sfx-kicker{display:inline-flex;align-items:center;gap:6px;padding:4px 13px;border-radius:99px;background:var(--rb,rgba(255,209,102,.18));border:1px solid var(--rc,#ffd166);color:var(--rc,#ffd166);font:900 11px/1 Inter,sans-serif;letter-spacing:1.3px;text-transform:uppercase}
      .sfx-art-wrap{position:relative;width:146px;height:146px;border-radius:22px;overflow:hidden;border:2.5px solid var(--rc,#ffd166);background:#120826;box-shadow:0 0 36px var(--rg,rgba(255,209,102,.55)),0 12px 26px rgba(0,0,0,.6);margin:4px 0}
      .sfx-art-wrap.portrait img{object-position:center 16%}
      .sfx-art-wrap img{width:100%;height:100%;object-fit:cover;display:block}
      .sfx-slot-pill{position:absolute;right:7px;bottom:7px;display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border-radius:9px;background:rgba(10,5,24,.88);border:1px solid var(--rc,#ffd166);color:#fff;font:800 10.5px/1 Inter,sans-serif}
      .sfx-slot-pill svg{width:13px;height:13px}
      .sfx-title{margin:2px 0 0;font:400 26px/1.08 Anton,Impact,sans-serif;letter-spacing:.6px;color:#fff;text-shadow:0 2px 14px rgba(0,0,0,.7)}
      .sfx-sub{margin:0;font-size:13px;color:#d6cef0;line-height:1.4}

      .sfx-body{position:relative;z-index:2;padding:0 20px 20px;display:flex;flex-direction:column;gap:10px}
      .sfx-stats{display:flex;flex-direction:column;gap:7px;padding:12px 14px;border-radius:15px;background:rgba(8,4,20,.65);border:1px solid rgba(255,255,255,.1)}
      .sfx-row{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:13px}
      .sfx-row span{color:#b9b0da;font-weight:600}
      .sfx-row b{color:#fff;font-weight:800;text-align:right}
      .sfx-row b.hi{color:var(--rc,#ffd166);font-size:14.5px}
      .sfx-row b.up{color:#4ade80;font-size:14px}
      .sfx-setbox{padding:10px 13px;border-radius:13px;background:rgba(255,209,102,.08);border:1px dashed rgba(255,209,102,.38);font-size:12.5px;color:#f5ebff;line-height:1.42;text-align:left}
      .sfx-setbox b{color:#ffd166}

      /* Level up badge Tome */
      .sfx-lvjump{display:inline-flex;align-items:center;gap:10px;padding:7px 16px;border-radius:99px;background:rgba(192,132,252,.18);border:1.5px solid #ffd166;font:900 16px/1 Inter,sans-serif;color:#fff}
      .sfx-lvjump .old{color:#c4b5fd;font-weight:700}
      .sfx-lvjump .arr{color:#ffd166}
      .sfx-lvjump .nw{color:#fde047;font-size:19px;text-shadow:0 0 14px rgba(253,224,71,.7)}

      /* Boutons */
      .sfx-btns{display:flex;gap:10px;margin-top:4px}
      .sfx-btn{flex:1;padding:12px 14px;border-radius:13px;border:1px solid rgba(255,248,200,.72);background:linear-gradient(180deg,#ffe899 0%,#f7be38 52%,#df8b12 100%);color:#1c0e02;font:900 14px/1 Inter,sans-serif;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.7),0 6px 18px rgba(245,158,11,.36);transition:transform .14s,filter .14s}
      .sfx-btn:hover{filter:brightness(1.08);transform:translateY(-1px)}
      .sfx-btn.sec{flex:0.85;background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.22);color:#efeaff;box-shadow:none;font-weight:700}
      .sfx-btn.sec:hover{background:rgba(255,255,255,.15)}

      /* Recyclage gros compteur */
      .sfx-biggain{font:400 44px/1 Anton,Impact,sans-serif;letter-spacing:1px;color:#7fd8ff;text-shadow:0 0 26px rgba(56,189,248,.75);margin:4px 0}
      @media (max-height:520px){
        .sfx-art-wrap{width:106px;height:106px}
        .sfx-top{padding:12px 16px 8px;gap:5px}
        .sfx-body{padding:0 16px 14px;gap:7px}
        .sfx-title{font-size:21px}
        .sfx-ov{overflow-y:auto;align-items:flex-start;padding:10px}
        .sfx-stage{margin:auto;zoom:.8}
        .sfx-ov .sfx-art-wrap{width:72px;height:72px}
      }
      html.rot .sfx-top{padding:12px 16px 8px;gap:5px}
      html.rot .sfx-body{padding:0 16px 14px;gap:7px}
      html.rot .sfx-title{font-size:21px}
      html.rot .sfx-ov{overflow-y:auto;align-items:flex-start;padding:10px}
      html.rot .sfx-stage{margin:auto;zoom:.8}
      html.rot .sfx-ov .sfx-art-wrap{width:72px;height:72px}
    `;
    document.head.appendChild(st);
  }

  function closeModal() {
    const old = document.getElementById('sfx-shop-ov');
    if (old) old.remove();
  }

  function spawnSparks(container, color, count) {
    const wrap = document.createElement('div');
    wrap.className = 'sfx-sparks';
    for (let i = 0; i < count; i++) {
      const sp = document.createElement('i');
      sp.className = 'sfx-sp';
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const dist = 95 + Math.random() * 145;
      sp.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
      sp.style.setProperty('--dy', Math.round(Math.sin(ang) * dist) + 'px');
      sp.style.setProperty('--sc', i % 3 === 0 ? '#ffffff' : color);
      sp.style.animationDelay = (Math.random() * 0.14).toFixed(2) + 's';
      wrap.appendChild(sp);
    }
    container.appendChild(wrap);
  }

  function openSequence({ chargeImg, chargeLabel, rc, rb, rg, delayMs, buildCard, onBind, sfxReveal }) {
    injectCSS();
    closeModal();
    const sfx = _('sfx');
    if (sfx) sfx('click');

    const ov = document.createElement('div');
    ov.id = 'sfx-shop-ov';
    ov.className = 'sfx-ov';
    ov.style.setProperty('--rc', rc);
    ov.style.setProperty('--rb', rb);
    ov.style.setProperty('--rg', rg);

    const stage = document.createElement('div');
    stage.className = 'sfx-stage';
    stage.innerHTML = `<div class="sfx-charge">
      <div class="sfx-orb">
        <div class="sfx-ring"></div>
        <div class="sfx-ring r2"></div>
        <img src="${chargeImg}" alt="">
      </div>
      <div class="sfx-charge-txt">${chargeLabel}</div>
    </div>`;
    ov.appendChild(stage);
    document.body.appendChild(ov);

    let revealed = false;
    const reveal = () => {
      if (revealed || !ov.isConnected) return;
      revealed = true;
      const fl = document.createElement('div');
      fl.className = 'sfx-flash';
      fl.style.setProperty('--rc', rc);
      document.body.appendChild(fl);
      setTimeout(() => fl.remove(), 600);

      if (sfx) sfx(sfxReveal || 'win');
      stage.innerHTML = buildCard();
      spawnSparks(stage, rc, 22);
      if (onBind) onBind(ov, closeModal);
    };

    const timer = setTimeout(reveal, delayMs || 580);
    ov.addEventListener('click', e => {
      if (!revealed) { clearTimeout(timer); reveal(); return; }
      if (e.target === ov) closeModal();
    });
    const onKey = e => {
      if (e.key === 'Escape') { closeModal(); window.removeEventListener('keydown', onKey); }
    };
    window.addEventListener('keydown', onKey);
  }

  /* 1. Animation Forge (Caisse de forge / Caisse de maître) & Fragments (10 fragments) */
  function showModule(g, opts) {
    if (!g) return;
    const GS = _('GS'), SETS = _('SETS'), GI = _('GI'), fmt = _('fmt'), gval = _('gval'), gsec = _('gsec'), setN = _('setN');
    const SV = _('SV'), X = _('X'), render = _('render'), S = _('S');
    const meta = RAR_META[g.r] || RAR_META[0];
    const slot = GS[g.s] || ['Module', 'atk', 'ATQ', 1];
    const setObj = SETS[g.t];
    const setName = setObj ? setN(g.t) : 'Classique';
    const setFull = setObj ? setObj[0] : '';
    const mainStat = fmt(slot[1], gval(g));
    const secStat = setObj ? fmt(setObj[1], gsec(g)) : null;
    const bonus3 = setObj ? Object.entries(setObj[2]).map(([k, v]) => fmt(k, v)).join(' · ') : '';

    const src = (opts && opts.source) || 'forge1';
    const chargeImg = src === 'frag'
      ? `img/shop/frag_${g.t}.webp`
      : (src === 'forge3' ? 'img/shop/forge_maitre.webp' : 'img/shop/forge_caisse.webp');
    const chargeLabel = src === 'frag'
      ? `Fusion des 10 fragments ${setName}…`
      : (src === 'forge3' ? 'Forge de Maître en cours…' : 'Forge du module en cours…');

    const canReforge = src === 'frag'
      ? (SV && (SV.fr[g.t] || 0) >= 10)
      : (src === 'forge3' ? (SV && SV.steel >= 180) : (SV && SV.steel >= 60));
    const reforgeCmd = src === 'frag' ? `gcraft:${g.t}` : (src === 'forge3' ? 'forge:3' : 'forge:1');
    const reforgeLbl = src === 'frag' ? 'Reforger (10 frag.)' : (src === 'forge3' ? 'Reforger (180 acier)' : 'Reforger (60 acier)');

    openSequence({
      chargeImg,
      chargeLabel,
      rc: meta.col,
      rb: meta.bg,
      rg: meta.glow,
      delayMs: g.r >= 2 ? 680 : 540,
      sfxReveal: g.r >= 2 ? 'win' : 'coin',
      buildCard: () => `<div class="sfx-card">
        <div class="sfx-rays"></div>
        <div class="sfx-top">
          <span class="sfx-kicker">Module ${meta.name} · ${meta.short}</span>
          <div class="sfx-art-wrap">
            <img src="img/shop/frag_${g.t}.webp" alt="Série ${setName}">
            <span class="sfx-slot-pill">${GI && GI[g.s] ? GI[g.s] : ''}${slot[0]}</span>
          </div>
          <h3 class="sfx-title">${slot[0]} ${setFull}</h3>
          <p class="sfx-sub">${SLOT_ROLE[g.s] || 'Équipement pour tes dragons'} · ajouté à ta réserve de modules.</p>
        </div>
        <div class="sfx-body">
          <div class="sfx-stats">
            <div class="sfx-row"><span>Emplacement</span><b>${slot[0]}</b></div>
            <div class="sfx-row"><span>Statistique principale</span><b class="hi">${mainStat}</b></div>
            ${secStat ? `<div class="sfx-row"><span>Bonus Série ${setName}</span><b class="up">${secStat}</b></div>` : ''}
          </div>
          ${bonus3 ? `<div class="sfx-setbox"><b>Bonus de Série (3 pièces ${setName}) :</b> équipe 3 modules de cette série sur un même dragon pour débloquer <b>${bonus3}</b> en plus !</div>` : ''}
          <div class="sfx-btns">
            <button type="button" class="sfx-btn sec" id="sfx-eq">Équiper un dragon</button>
            ${canReforge ? `<button type="button" class="sfx-btn sec" id="sfx-again">${reforgeLbl}</button>` : ''}
            <button type="button" class="sfx-btn" id="sfx-ok">Super !</button>
          </div>
        </div>
      </div>`,
      onBind: (ov, close) => {
        const ok = ov.querySelector('#sfx-ok');
        const eq = ov.querySelector('#sfx-eq');
        const ag = ov.querySelector('#sfx-again');
        if (ok) ok.onclick = close;
        if (eq) eq.onclick = () => {
          close();
          if (S && render) { S.screen = 'dragons'; render(); }
        };
        if (ag) ag.onclick = () => { close(); if (X) X(reforgeCmd); };
      }
    });
  }

  /* 2. Animation Tome de Maître (Reliques) */
  function showTome(info) {
    if (!info || !info.id) return;
    const byId = _('byId'), ARTD = _('ARTD') || 'img/dragons/', SV = _('SV'), X = _('X'), dPlaf = _('dPlaf'), MAXLVL = _('MAXLVL') || 90;
    const c = byId && byId(info.id);
    if (!c) return;

    const hasNext = SV && SV.medal >= 45 && SV.team.some(id => SV.owned[id] && SV.owned[id].l < Math.min(MAXLVL, dPlaf ? dPlaf() : MAXLVL));
    const dHp = Math.max(0, Math.round(info.hp2 - info.hp1));
    const dAtk = Math.max(0, Math.round(info.atk2 - info.atk1));
    const dPow = Math.max(0, Math.round(info.pow2 - info.pow1));

    openSequence({
      chargeImg: 'img/shop/rel_tome.webp',
      chargeLabel: 'Ouverture du Tome de Maître…',
      rc: '#ffd166',
      rb: 'rgba(192,132,252,.24)',
      rg: 'rgba(255,209,102,.78)',
      delayMs: 580,
      sfxReveal: 'win',
      buildCard: () => `<div class="sfx-card">
        <div class="sfx-rays"></div>
        <div class="sfx-top">
          <span class="sfx-kicker">Tome de Maître · +1 Niveau</span>
          <div class="sfx-art-wrap portrait">
            <img src="${ARTD}${c.id}-bd.webp" alt="${c.name}">
          </div>
          <h3 class="sfx-title">${c.name}</h3>
          <div class="sfx-lvjump">
            <span class="old">Niv. ${info.lv1}</span>
            <span class="arr">➜</span>
            <span class="nw">Niv. ${info.lv2}</span>
          </div>
        </div>
        <div class="sfx-body">
          <div class="sfx-stats">
            <div class="sfx-row"><span>Points de Vie (PV)</span><b>${Math.round(info.hp1).toLocaleString('fr-FR')} ➜ <span style="color:#4ade80">${Math.round(info.hp2).toLocaleString('fr-FR')} (+${dHp})</span></b></div>
            <div class="sfx-row"><span>Attaque (ATQ)</span><b>${Math.round(info.atk1).toLocaleString('fr-FR')} ➜ <span style="color:#4ade80">${Math.round(info.atk2).toLocaleString('fr-FR')} (+${dAtk})</span></b></div>
            <div class="sfx-row"><span>Puissance totale</span><b class="hi">${Math.round(info.pow1).toLocaleString('fr-FR')} ➜ ${Math.round(info.pow2).toLocaleString('fr-FR')} (+${dPow})</b></div>
          </div>
          <div class="sfx-setbox"><b>Effet du Tome :</b> fait automatiquement progresser le dragon le moins élevé de ton équipe active, sans dépenser d’or.</div>
          <div class="sfx-btns">
            ${hasNext ? '<button type="button" class="sfx-btn sec" id="sfx-again">Autre Tome (45 méd.)</button>' : ''}
            <button type="button" class="sfx-btn" id="sfx-ok">Continuer</button>
          </div>
        </div>
      </div>`,
      onBind: (ov, close) => {
        const ok = ov.querySelector('#sfx-ok');
        const ag = ov.querySelector('#sfx-again');
        if (ok) ok.onclick = close;
        if (ag) ag.onclick = () => { close(); if (X) X('rel:tome'); };
      }
    });
  }

  /* 3. Animation Recyclage rapide */
  function showRecycle(count, steel) {
    if (!count || !steel) return;
    openSequence({
      chargeImg: 'img/shop/forge_recyclage.webp',
      chargeLabel: `Fonte de ${count} module${count > 1 ? 's' : ''} gris…`,
      rc: '#38bdf8',
      rb: 'rgba(56,189,248,.18)',
      rg: 'rgba(56,189,248,.65)',
      delayMs: 480,
      sfxReveal: 'coin',
      buildCard: () => `<div class="sfx-card">
        <div class="sfx-rays"></div>
        <div class="sfx-top">
          <span class="sfx-kicker">Recyclage terminé</span>
          <div class="sfx-art-wrap">
            <img src="img/shop/forge_recyclage.webp" alt="Acier fondu">
          </div>
          <div class="sfx-biggain">+${steel.toLocaleString('fr-FR')} ACIER</div>
          <p class="sfx-sub">${count} module${count > 1 ? 's' : ''} gris fondu${count > 1 ? 's' : ''} et transformé${count > 1 ? 's' : ''} en acier de forge.</p>
        </div>
        <div class="sfx-body">
          <div class="sfx-setbox"><b>À quoi sert l’acier ?</b> Forge de nouvelles <b>Caisses de maître</b> (180 acier) ou améliore le niveau de tes meilleurs modules équipés (+20% par niveau).</div>
          <div class="sfx-btns">
            <button type="button" class="sfx-btn" id="sfx-ok">Parfait !</button>
          </div>
        </div>
      </div>`,
      onBind: (ov, close) => {
        const ok = ov.querySelector('#sfx-ok');
        if (ok) ok.onclick = close;
      }
    });
  }

  function setColor(i) {
    return SET_COLORS[i % SET_COLORS.length] || '#c084fc';
  }

  window.ShopFX = {
    init(ev) { _ev = ev; },
    showModule,
    showTome,
    showRecycle,
    setColor
  };
})();
