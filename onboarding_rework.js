/* Arène des Dragons — Refonte du début de jeu, Prologue 3D Nihil, Histoire d'abord & Tutoriel guidé (window.Onboarding).
   1. Nouvelle partie : spawn direct en combat 3D — 5 Légendaires niveau max (Solarion, Astraé, Gaia, Léviathan, Kaldera)
      vs Nihil géant (Boss du Néant). Après 2 tours joués par le joueur, Nihil déclenche son cataclysme scénarisé
      et écrase l'équipe, puis enchaîne directement sur la cinématique 3D d'ouverture.
   2. Au QG au début : UNIQUEMENT l'Histoire (+ Coffres/Mes dragons guidés par le tuto) tant que le Chapitre 1
      d'Histoire n'est pas terminé. Une fois le Chapitre 1 terminé, la Campagne se débloque.
   3. Chaque chapitre d'Histoire terminé (étapes 6, 12, 18, 24, 30) offre un coffre bonus dédié.
   4. Tutoriel interactif pas-à-pas : combat (cible, attaque, compétence, ultime, éléments), coffres, dragons/équipement. */
(function () {
  'use strict';

  let EV = null;
  const J = n => { try { return EV ? EV(n) : null; } catch (e) { return null; } };
  const st = {
    inPrologue: false,
    proTurns: 0,
    proCrushing: false,
    tutStep: 0,
    cssDone: false
  };

  function injectCSS() {
    if (st.cssDone) return;
    st.cssDone = true;
    const s = document.createElement('style');
    s.id = 'onb-css';
    s.textContent = `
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
  padding:7px 18px;border-radius:999px;background:rgba(16,8,34,.86);border:1.5px solid #c77dff;
  color:#f5eaff;font:800 12.5px Inter,system-ui,sans-serif;letter-spacing:.04em;box-shadow:0 4px 20px rgba(155,77,255,.4)}
#onb-hist-cta{position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:35;
  display:flex;align-items:center;gap:10px;padding:10px 22px;border-radius:999px;border:2px solid #ffd166;
  background:linear-gradient(180deg,#ffcf56,#e68a00);color:#1c0f00;font:900 15px Inter,system-ui,sans-serif;
  box-shadow:0 6px 26px rgba(0,0,0,.55),0 0 24px rgba(255,209,102,.55);cursor:pointer;animation:onbPulse 1.6s ease-in-out infinite}
@keyframes onbIn{from{opacity:0;transform:translate(-50%,14px) scale(.95)}to{opacity:1;transform:translate(-50%,0) scale(1)}}
@keyframes onbPulse{0%,100%{transform:translateX(-50%) scale(1)}50%{transform:translateX(-50%) scale(1.05)}}
`;
    document.head.appendChild(s);
  }

  function isFreshSave(SV) {
    if (!SV) return false;
    if (SV.prologueDone) return false;
    if ((SV.stage | 0) > 0 || (SV.cx | 0) > 0 || SV.name || SV.pvp || SV.guild) return false;
    const ct = SV.ct || {};
    if (Object.keys(ct).some(k => (ct[k] | 0) > 0)) return false;
    return true;
  }

  function isStoryOnlyPhase(SV) {
    if (!SV) return false;
    if (SV.histCh1Done || (SV.stage | 0) >= 6) return false;
    if (SV.debl && SV.debl.acq && SV.debl.acq.camp) return false;
    return !!SV.prologueDone;
  }

  /* ==================== 1. PROLOGUE 3D : 5 LÉGENDAIRES MAX VS NIHIL GÉANT ==================== */
  function startPrologue() {
    const SV = J('SV'), S = J('S'), beginBattle = J('beginBattle'), render = J('render');
    if (!SV || !S || !beginBattle) return false;
    st.inPrologue = true;
    st.proTurns = 0;
    st.proCrushing = false;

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
    const G = J('G'), SV = J('SV'), S = J('S');
    try {
      const banner = J('banner'), shake = J('shake'), flash = J('flash'), wait = J('wait'), sfx = J('sfx'), leave = J('leave'), save = J('save'), render = J('render');
      if (banner) banner('« LE SCEAU SE BRISE ! »', 1, 'Nihil déchaîne le Néant');
      if (sfx) sfx('ult');
      if (wait) await wait(700);
      if (flash) flash('#7a2ad0aa');
      if (shake) shake(1100);
      // Effet 3D d'explosion sombre sur l'arène
      if (window.Vfx && G && G.units) {
        G.units.filter(u => u.team === 0).forEach(u => {
          try { Vfx.impact(J('wp')(u, 1.2), '#9333ea', 16); } catch (e) { }
        });
      }
      if (wait) await wait(450);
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
      if (wait) await wait(900);

      // Marquer le prologue terminé + donner un 1er coffre en bois de bienvenue
      st.inPrologue = false;
      if (SV) {
        SV.prologueDone = 1;
        if (!SV.tutStep) SV.tutStep = 1;
        if (save) save();
      }
      if (leave) leave('home');

      // Enchaîner directement sur la cinématique 3D d'ouverture (Histoire)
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
      }, 250);
    } catch (e) {
      console.error('Onboarding crush', e);
      st.inPrologue = false;
      if (SV) SV.prologueDone = 1;
      try { J('leave')('home'); } catch (_) { }
    }
  }

  /* ==================== 2. LANCER LE CHAPITRE 1 D'HISTOIRE DIRECTEMENT ==================== */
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
    // Chapitres 1 à 5 (étapes 6, 12, 18, 24, 30) : 1 coffre d'or bonus par chapitre complété !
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

    // 1. Pendant le Prologue : bandeau + surveillance du nombre de tours pour déclencher la défaite scénarisée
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
    if (S.screen === 'home' && isStoryOnlyPhase(SV)) {
      // Masquer les boutons de lieux non encore ouverts (tout sauf Histoire, Coffres s'il y en a, et Mes dragons)
      const app = document.getElementById('app');
      if (app) {
        app.querySelectorAll('[data-go]').forEach(el => {
          const go = el.dataset.go;
          const allow = go === 'chests' || go === 'dragons' || go === 'histoire' || go === 'acct';
          if (!allow) el.style.display = 'none';
        });
      }
      // Bouton principal « Histoire — Chapitre 1 (étape X/6) »
      let cta = document.getElementById('onb-hist-cta');
      if (!cta) {
        cta = document.createElement('button');
        cta.id = 'onb-hist-cta';
        document.body.appendChild(cta);
      }
      const nextSt = Math.min(6, (SV.stage | 0) + 1);
      cta.innerHTML = `✦ Histoire · Chapitre 1 (Étape ${nextSt}/6)`;
      cta.onclick = () => startStoryChapter();
    } else {
      removeEl('onb-hist-cta');
    }

    // 3. Tutoriel guidé pas-à-pas (hors prologue)
    if (SV.tutDone) { removeEl('onb-tut'); return; }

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
          'Nihil a brisé le Sceau ! Lance le <b>Chapitre 1 de l’Histoire</b> pour gagner tes premiers coffres et débloquer la <b>Campagne</b>.',
          { cta: 'Jouer le Chapitre 1', onCta: () => startStoryChapter() });
      } else if ((SV.stage | 0) >= 1 && (SV.firstChests | 0) >= 1 && !SV.tutEquipSeen) {
        showTut('Améliore et équipe tes dragons',
          'Dans <b>Mes dragons</b>, monte leur niveau et forge leurs <b>6 équipements de rang</b> (chacun se craft avec 2 à 3 composants gagnés en combat et dans les coffres).',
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

  /* Surveillance légère des tours du Prologue (après 3 actions joueur, Nihil écrase l'équipe) */
  let pollId = 0;
  function startWatcher() {
    if (pollId) return;
    pollId = setInterval(() => {
      try {
        const G = J('G'), S = J('S');
        if (st.inPrologue && S && S.screen === 'battle' && G && G.kind === 'prologue' && !G.over && !st.proCrushing) {
          if ((G.turn | 0) >= 4) {
            triggerNihilCrush();
          }
        }
      } catch (e) { }
    }, 350);
  }

  function init(ev) {
    EV = ev;
    injectCSS();
    startWatcher();

    // Brancher sur les rendus du jeu via MutationObserver léger sur #app
    const app = document.getElementById('app');
    if (app && window.MutationObserver) {
      let raf = 0;
      new MutationObserver(() => {
        if (raf) return;
        raf = requestAnimationFrame(() => { raf = 0; updateOverlays(); });
      }).observe(app, { childList: true, subtree: false });
    }

    // Si partie toute neuve -> spawn direct sur le combat Prologue 3D !
    setTimeout(() => {
      const SV = J('SV'), S = J('S');
      if (SV && S && S.screen === 'home' && isFreshSave(SV)) {
        startPrologue();
      } else {
        updateOverlays();
      }
    }, 900);
  }

  window.Onboarding = {
    init,
    startPrologue,
    triggerNihilCrush,
    startStoryChapter,
    updateOverlays,
    isStoryOnlyPhase: () => isStoryOnlyPhase(J('SV'))
  };
})();
