/* Arène des Dragons — Refonte du début de jeu, Prologue 3D Nihil, Mode Histoire dédié & Tutoriel guidé (window.Onboarding).
   1. Nouvelle partie / Reset : spawn DIRECT en combat 3D (avant toute cinématique !) — 5 Légendaires niveau max
      (Solarion, Astraé, Gaia, Léviathan, Kaldera) vs Nihil géant (Boss du Néant).
      Après 2-3 actions jouées, Nihil écrase l'équipe puis enchaîne directement sur la cinématique 3D d'ouverture.
   2. Au QG au début : UNIQUEMENT l'Histoire (+ Sanctuaire pour Coffres/Mes dragons) tant que le Chapitre 1
      d'Histoire n'est pas terminé. La Campagne, la Boutique et tous les autres lieux sont masqués/verrouillés.
   3. Écran dédié « Histoire » listant les 5 Chapitres, leur coffre d'or garanti et le lancement direct des étapes.
   4. Tutoriel interactif pas-à-pas (combat, coffres, dragons/équipement). */
(function () {
  'use strict';

  let EV = null;
  const J = n => { try { return EV ? EV(n) : null; } catch (e) { return null; } };
  const st = {
    inPrologue: false,
    proLaunched: false,
    proCrushing: false,
    histOpen: false,
    cssDone: false
  };

  function injectCSS() {
    if (st.cssDone) return;
    st.cssDone = true;
    const s = document.createElement('style');
    s.id = 'onb-css';
    s.textContent = `
/* Phase Histoire uniquement : cache TOUTES les épingles 3D et boutons de lieux non encore ouverts (résiste au raf de qg_3d.js) */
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

#onb-tut{position:fixed;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:70;
  width:min(540px,calc(100vw - 24px));background:linear-gradient(155deg,rgba(26,16,56,.96),rgba(14,9,32,.97));
  border:2px solid #ffd166;border-radius:16px;padding:12px 16px;color:#fff6ec;
  box-shadow:0 8px 34px rgba(0,0,0,.65),0 0 24px rgba(255,209,102,.28);font-family:Inter,system-ui,sans-serif;
  display:flex;align-items:center;gap:12px;animation:onbIn .3s cubic-bezier(.2,1.4,.4,1) both}
#onb-tut.top{bottom:auto;top:64px}
#onb-tut .onb-ic{flex:none;width:38px;height:38px;border-radius:50%;background:linear-gradient(135deg,#ffd166,#ff8c00);
  color:#1a0f2e;display:grid;place-items:center;font-weight:900;font-size:19px;box-shadow:0 0 14px rgba(255,209,102,.5)}
#onb-tut .onb-tx{flex:1 1 auto;min-width:0}
#onb-tut .onb-tx b{display:block;font-size:14px;color:#ffd166;margin-bottom:2px}
#onb-tut .onb-tx p{margin:0;font-size:12.5px;line-height:1.38;color:#eee8ff}
#onb-tut .onb-act{flex:none;display:flex;flex-direction:column;gap:5px}
#onb-tut .onb-btn{border:none;border-radius:999px;padding:6px 13px;font:800 12px Inter,system-ui,sans-serif;cursor:pointer;
  background:linear-gradient(180deg,#ffe08a,#f59e0b);color:#1f1100}
#onb-tut .onb-skip{border:1px solid rgba(255,255,255,.25);border-radius:999px;padding:4px 10px;font:700 11px Inter,system-ui,sans-serif;
  cursor:pointer;background:transparent;color:#c9bfe0}
#onb-pro-banner{position:fixed;left:50%;top:58px;transform:translateX(-50%);z-index:68;pointer-events:none;
  padding:7px 18px;border-radius:999px;background:rgba(16,8,34,.88);border:1.5px solid #c77dff;
  color:#f5eaff;font:800 12.5px Inter,system-ui,sans-serif;letter-spacing:.04em;box-shadow:0 4px 20px rgba(155,77,255,.4)}
#onb-hist-cta{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:35;
  display:flex;flex-direction:column;align-items:center;gap:4px;padding:14px 28px;border-radius:20px;border:2.5px solid #ffd166;
  background:linear-gradient(160deg,rgba(62,28,108,.96),rgba(24,11,48,.96));color:#fff6ec;font-family:Inter,system-ui,sans-serif;
  box-shadow:0 10px 36px rgba(0,0,0,.65),0 0 32px rgba(255,209,102,.45);cursor:pointer;animation:onbPulse 1.8s ease-in-out infinite}
#onb-hist-cta b{font:400 22px/1.1 Anton,Impact,sans-serif;color:#ffd166;letter-spacing:.03em}
#onb-hist-cta small{font:700 12.5px Inter,system-ui,sans-serif;color:#e9dcff}
#onb-hist-modal{position:fixed;inset:0;z-index:80;background:rgba(8,4,20,.88);backdrop-filter:blur(6px);
  display:grid;place-items:center;padding:14px;font-family:Inter,system-ui,sans-serif;color:#fff6ec}
#onb-hist-panel{width:min(760px,100%);max-height:calc(100vh - 28px);overflow:auto;background:linear-gradient(160deg,#1f133e,#110a24);
  border:2px solid #ffd166;border-radius:20px;padding:18px 20px;box-shadow:0 14px 48px rgba(0,0,0,.75)}
#onb-hist-panel .oh-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}
#onb-hist-panel h2{margin:0;font:400 26px/1.1 Anton,Impact,sans-serif;color:#ffd166}
#onb-hist-panel .oh-sub{margin:0 0 14px;font-size:13px;color:#d6ccf0;line-height:1.4}
#onb-hist-panel .oh-list{display:grid;gap:10px}
#onb-hist-panel .oh-ch{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-radius:14px;
  background:rgba(255,255,255,.05);border:1.5px solid rgba(255,255,255,.12)}
#onb-hist-panel .oh-ch.cur{border-color:#ffd166;background:rgba(255,209,102,.1)}
#onb-hist-panel .oh-ch.done{border-color:#5fbf4e;background:rgba(95,191,78,.09)}
#onb-hist-panel .oh-ch.lock{opacity:.52}
#onb-hist-panel .oh-ch b{display:block;font-size:15px;color:#fff6ec}
#onb-hist-panel .oh-ch small{display:block;font-size:12px;color:#cfc5eb;margin-top:2px}
#onb-hist-panel .oh-rew{display:inline-block;margin-top:4px;font-size:11.5px;font-weight:800;color:#ffd166}
#onb-hist-panel .oh-go{flex:none;border:none;border-radius:999px;padding:9px 18px;font:800 13px Inter,system-ui,sans-serif;
  background:linear-gradient(180deg,#ffe08a,#f59e0b);color:#1f1100;cursor:pointer}
#onb-hist-panel .oh-go:disabled{opacity:.45;cursor:default}
#onb-hist-panel .oh-x{border:1.5px solid rgba(255,255,255,.3);background:transparent;color:#fff;border-radius:999px;padding:6px 14px;font:700 13px Inter,system-ui,sans-serif;cursor:pointer}
@keyframes onbIn{from{opacity:0;transform:translate(-50%,14px) scale(.95)}to{opacity:1;transform:translate(-50%,0) scale(1)}}
@keyframes onbPulse{0%,100%{transform:translate(-50%,-50%) scale(1)}50%{transform:translate(-50%,-50%) scale(1.04)}}
`;
    document.head.appendChild(s);
  }

  function isFreshSave(SV) {
    if (!SV) return false;
    if (SV.prologueDone) return false;
    if ((SV.stage | 0) > 0 || (SV.cx | 0) > 0 || SV.pvp || SV.guild) return false;
    const ct = SV.ct || {};
    if (Object.keys(ct).some(k => (ct[k] | 0) > 0)) return false;
    return true;
  }

  function isStoryOnlyPhase(SV) {
    if (!SV) return false;
    if (SV.histCh1Done || (SV.stage | 0) >= 6) return false;
    if (SV.debl && SV.debl.acq && SV.debl.acq.camp) return false;
    return true;
  }

  /* ==================== 1. PROLOGUE 3D : 5 LÉGENDAIRES MAX VS NIHIL GÉANT ==================== */
  function startPrologue() {
    const SV = J('SV'), S = J('S'), beginBattle = J('beginBattle'), render = J('render');
    if (!SV || !S || !beginBattle || st.inPrologue) return false;
    st.inPrologue = true;
    st.proLaunched = true;
    st.proCrushing = false;
    st.histOpen = false;
    removeEl('onb-hist-modal');

    const heroes = ['solarion', 'astrae', 'gaia', 'leviathan', 'kaldera'].map(id => ({
      id, l: 60, s: 5, en0: 90
    }));
    const boss = [{ id: 'nihil', l: 99, giant: true, gh: 55, ax: 1.8, k: 99 }];
    beginBattle('solo', [heroes, boss], 'nuit', ['Les 5 Anciens', 'Nihil · Seigneur du Néant'], {
      kind: 'prologue',
      stage: 0,
      waves: [boss],
      wave: 0
    });
    const G = J('G');
    if (G) {
      G.log = ['<b>PROLOGUE — La Chute du Sceau</b> : Affronte Nihil avec les 5 dragons Légendaires !'];
    }
    try {
      const banner = J('banner');
      if (banner) setTimeout(() => { if (st.inPrologue) banner('NIHIL · LE NÉANT', 1, 'Prologue — Utilise tes ultimes !'); }, 350);
    } catch (e) { }
    if (render) render();
    updateOverlays();
    return true;
  }

  /* Défaite scénarisée : Nihil pulvérise les 5 Légendaires -> Cinématique 3D d'ouverture -> QG Histoire */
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

  /* ==================== 2. ÉCRAN DÉDIÉ « HISTOIRE » (5 CHAPITRES + COFFRES) ==================== */
  function openStoryModal() {
    const SV = J('SV'), STORY = J('STORY'), WORLDS = J('WORLDS'), startSolo = J('startSolo');
    if (!SV || !STORY) return;
    st.histOpen = true;
    injectCSS();
    removeEl('onb-hist-modal');
    const stage = SV.stage | 0;
    const el = document.createElement('div');
    el.id = 'onb-hist-modal';
    const rows = STORY.slice(0, 5).map((ch, idx) => {
      const base = idx * 6;
      const done = stage >= base + 6;
      const unlocked = stage >= base;
      const prog = Math.max(0, Math.min(6, stage - base));
      const nextSt = Math.min(base + 6, stage + 1);
      const cls = done ? 'done' : unlocked ? 'cur' : 'lock';
      const wName = (WORLDS && WORLDS[idx] && WORLDS[idx][1]) || ('Monde ' + (idx + 1));
      const btn = unlocked
        ? `<button class="oh-go" data-onb-st="${done ? base + 6 : nextSt}">${done ? 'Rejouer le boss' : `Jouer · Étape ${prog + 1}/6`}</button>`
        : `<button class="oh-go" disabled>Verrouillé</button>`;
      return `<div class="oh-ch ${cls}">
        <div>
          <b>${ch.t}</b>
          <small>${wName} · ${prog}/6 étapes${idx === 0 && !done ? ' · Débloque la Campagne à la fin !' : ''}</small>
          <span class="oh-rew">Récompense du chapitre : 1 Coffre d’or garanti${done ? ' ✓' : ''}</span>
        </div>
        ${btn}
      </div>`;
    }).join('');
    el.innerHTML = `<div id="onb-hist-panel">
      <div class="oh-top"><h2>Mode Histoire</h2><button class="oh-x" id="onb-hist-close">Fermer</button></div>
      <p class="oh-sub">Progresse dans les 5 chapitres de l’Histoire du Sceau. Chaque chapitre terminé offre un <b>Coffre d’or</b>, et tes <b>2 premiers coffres</b> garantissent un <b>nouveau dragon à coup sûr</b> ! Termine le <b>Chapitre 1</b> pour débloquer la <b>Campagne</b>.</p>
      <div class="oh-list">${rows}</div>
    </div>`;
    document.body.appendChild(el);
    document.getElementById('onb-hist-close').onclick = () => { st.histOpen = false; removeEl('onb-hist-modal'); };
    el.querySelectorAll('[data-onb-st]').forEach(b => {
      b.onclick = () => {
        const sNum = +b.dataset.onbSt;
        st.histOpen = false;
        removeEl('onb-hist-modal');
        if (startSolo) startSolo(sNum);
      };
    });
  }

  function startStoryChapter() {
    const SV = J('SV'), startSolo = J('startSolo');
    if (!SV || !startSolo) return;
    const nextStage = Math.max(1, Math.min(6, (SV.stage | 0) + 1));
    startSolo(nextStage);
  }

  /* ==================== 3. COFFRE BONUS À CHAQUE CHAPITRE D'HISTOIRE TERMINÉ ==================== */
  function checkChapterChest() {
    const SV = J('SV'), save = J('save'), S = J('S');
    if (!SV) return;
    const stage = SV.stage | 0;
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

  /* ==================== 4. OVERLAYS : TUTORIEL GUIDÉ + QG HISTOIRE SEULE ==================== */
  function removeEl(id) { const el = document.getElementById(id); if (el) el.remove(); }

  function showTut(title, body, opts = {}) {
    injectCSS();
    let box = document.getElementById('onb-tut');
    if (!box) {
      box = document.createElement('div');
      box.id = 'onb-tut';
      document.body.appendChild(box);
    }
    box.className = opts.top ? 'top' : '';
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
      const SV = J('SV'), save = J('save');
      if (SV) { SV.tutDone = 1; if (save) save(); }
      removeEl('onb-tut');
    };
  }

  function updateOverlays() {
    const SV = J('SV'), S = J('S'), G = J('G');
    if (!SV || !S) return;
    injectCSS();
    checkChapterChest();

    // Détection immédiate d'une partie neuve ou d'un Reset -> spawn DIRECT sur le combat Prologue !
    if (S.screen === 'home' && isFreshSave(SV) && !st.inPrologue && !st.proLaunched) {
      if (J('V')) {
        startPrologue();
        return;
      }
    }
    // Si le joueur vient de faire un Reset en pleine session, réarmer proLaunched
    if (isFreshSave(SV) && !st.inPrologue && S.screen === 'home' && st.proLaunched && !(G && G.kind === 'prologue')) {
      st.proLaunched = false;
      startPrologue();
      return;
    }

    const storyOnly = S.screen === 'home' && isStoryOnlyPhase(SV);
    document.body.classList.toggle('onb-story-only', !!storyOnly);

    // 1. Pendant le Prologue
    if (st.inPrologue && S.screen === 'battle' && G && G.kind === 'prologue') {
      let b = document.getElementById('onb-pro-banner');
      if (!b) {
        b = document.createElement('div');
        b.id = 'onb-pro-banner';
        document.body.appendChild(b);
      }
      b.textContent = 'PROLOGUE · Affronte Nihil avec les 5 Anciens !';
      removeEl('onb-hist-cta');
      if (!SV.tutDone && !st.proCrushing) {
        showTut('Prologue — Découvre le combat !',
          'Clique sur une attaque en bas (de base, spéciale ou <b>Ultime</b>) pour frapper <b>Nihil</b> !',
          { top: true, skipLabel: 'Fermer' });
      }
      return;
    } else {
      removeEl('onb-pro-banner');
    }

    // 2. Phase « Histoire uniquement » au QG (avant la fin du Chapitre 1)
    if (storyOnly && SV.prologueDone && !(window.Histoire && Histoire.actif && Histoire.actif())) {
      let cta = document.getElementById('onb-hist-cta');
      if (!cta) {
        cta = document.createElement('button');
        cta.id = 'onb-hist-cta';
        document.body.appendChild(cta);
      }
      const nextSt = Math.min(6, (SV.stage | 0) + 1);
      cta.innerHTML = `<b>✦ MODE HISTOIRE</b><small>Chapitre 1 · Étape ${nextSt}/6 (Clique pour jouer)</small>`;
      cta.onclick = () => openStoryModal();
    } else {
      removeEl('onb-hist-cta');
    }

    // 3. Tutoriel guidé pas-à-pas
    if (SV.tutDone || (window.Histoire && Histoire.actif && Histoire.actif())) { removeEl('onb-tut'); return; }

    if (S.screen === 'battle' && G && G.mode === 'solo' && G.kind !== 'prologue' && (SV.stage | 0) < 2) {
      showTut('Guide de combat',
        '<b>1)</b> Clique un ennemi pour le cibler. <b>2)</b> L’<b>Attaque de base</b> charge l’énergie, la <b>Spéciale</b> a un effet fort, et l’<b>Ultime</b> se déclenche à 100 % ! <i>Feu &gt; Nature &gt; Eau &gt; Feu · Lumière ↔ Ombre.</i>',
        { top: true });
    } else if (S.screen === 'home' && SV.prologueDone) {
      const nCh = J('nChests') ? J('nChests')() : 0;
      if (nCh > 0 && (SV.firstChests | 0) < 2) {
        showTut('Ouvre ton coffre d’Histoire !',
          'Tu as un coffre prêt ! Tes <b>2 premiers coffres</b> garantissent un <b>nouveau dragon à coup sûr</b> + de l’équipement et des composants de craft.',
          { cta: 'Ouvrir mes coffres', onCta: () => { try { J('leave')('chests'); } catch (e) { } } });
      } else if ((SV.stage | 0) === 0) {
        showTut('Chapitre 1 — L’Histoire commence',
          'Nihil a brisé le Sceau ! Ouvre le <b>Mode Histoire</b> pour jouer le Chapitre 1, gagner des coffres et débloquer la <b>Campagne</b>.',
          { cta: 'Ouvrir l’Histoire', onCta: () => openStoryModal() });
      } else if ((SV.stage | 0) >= 1 && (SV.firstChests | 0) >= 1 && !SV.tutEquipSeen) {
        showTut('Améliore et équipe tes dragons',
          'Dans <b>Mes dragons</b> (Sanctuaire), monte leur niveau et forge leurs <b>6 équipements de rang</b>.',
          {
            cta: 'Voir mes dragons',
            onCta: () => {
              SV.tutEquipSeen = 1; try { J('save')(); J('leave')('dragons'); } catch (e) { }
            }
          });
      } else {
        removeEl('onb-tut');
      }
    } else {
      removeEl('onb-tut');
    }
  }

  let pollId = 0;
  function startWatcher() {
    if (pollId) return;
    pollId = setInterval(() => {
      try {
        const G = J('G'), S = J('S'), SV = J('SV');
        if (st.inPrologue && S && S.screen === 'battle' && G && G.kind === 'prologue' && !G.over && !st.proCrushing) {
          if ((G.turn | 0) >= 4) triggerNihilCrush();
        } else if (S && S.screen === 'home' && isFreshSave(SV) && !st.inPrologue) {
          startPrologue();
        }
      } catch (e) { }
    }, 250);
  }

  function init(ev) {
    EV = ev;
    injectCSS();
    startWatcher();

    const app = document.getElementById('app');
    if (app && window.MutationObserver) {
      let raf = 0;
      new MutationObserver(() => {
        if (raf) return;
        raf = requestAnimationFrame(() => { raf = 0; updateOverlays(); });
      }).observe(app, { childList: true, subtree: false });
    }

    // Lancement très rapide (120ms) pour passer AVANT toute cinématique d'ouverture !
    setTimeout(() => {
      const SV = J('SV'), S = J('S');
      if (SV && S && S.screen === 'home' && isFreshSave(SV)) {
        startPrologue();
      } else {
        updateOverlays();
      }
    }, 120);
  }

  window.Onboarding = {
    init,
    startPrologue,
    triggerNihilCrush,
    openStoryModal,
    startStoryChapter,
    updateOverlays,
    isStoryOnlyPhase: () => isStoryOnlyPhase(J('SV'))
  };
})();
