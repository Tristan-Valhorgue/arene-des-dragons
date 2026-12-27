/* Arène des Dragons — Audio & Ambiance Épique des Boss du Donjon (v175).
   Moteur WebAudio 100 % procédural (zéro fichier externe, respecte SV.mute / état son du jeu) :
   - Musique de Boss dynamique en 3 Phases (Phase I 96 BPM -> Phase II 118 BPM -> Phase III 136 BPM)
   - Bruitages dédiés : portail (portal), résurrection (revive), fauche (sweep), changement de phase (phase),
     givre (freeze), temps/rembobinage (rewind), relique lootée (relic). */
(function () {
  'use strict';
  let EV = null;
  const _ = c => EV ? EV(c) : null;
  let ctx = null, playing = false, phase = 1, timer = null, step = 0, master = null, effets = null;

  function muted() {
    try {
      const SV = _('SV');
      return !!(SV && (SV.mute || !SV.snd));
    } catch (e) { return false; }
  }
  /* v247 : SV.snd vaut 0 (son coupé), 1 (bruitages seuls) ou 2 (bruitages et musique) */
  function sansMusique() {
    try { const SV = _('SV'); return muted() || !!(SV && (SV.snd | 0) < 2); } catch (e) { return false; }
  }

  /* vie : page cachée ou jeu en veille = aucun son, et surtout ne pas réveiller le moteur audio */
  function dort() { return !!window.VieSon && (document.hidden || !!(window.Veille && Veille.on)); }

  /* une seule musique à la fois : tant que celle du jeu (fichier du combat) joue, celle-ci attend */
  function jeuJoue() { try { const A = _('AU'); return !!(A && A.want && A.ctx && A.ctx.state === 'running'); } catch (e) { return false; } }

  function ensureCtx() {
    if (muted() || dort()) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const A = window.VieSon ? _('AU') : null;   /* vie : un seul moteur audio pour tout le jeu */
      ctx = A && A.ctx ? A.ctx : new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(window.VieSon ? VieSon.sortie(ctx, 1) : ctx.destination);
      effets = ctx.createGain();                  /* bruitages : curseur « Bruitages », encore entendus quand la musique est coupée */
      effets.gain.value = 0.22;
      effets.connect(window.VieSon ? VieSon.sortie(ctx) : ctx.destination);
    }
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      try { ctx.resume(); } catch (e) { }
    }
    return ctx;
  }

  function note(freq, dur, type, vol, t0, slideTo) {
    const c = ensureCtx();
    if (!c || !master) return;
    const now = t0 || c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol || 0.15, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g); g.connect(master);
    osc.start(now); osc.stop(now + dur + 0.03);
  }

  function drum(t0, heavy) {
    const c = ensureCtx();
    if (!c || !master) return;
    const now = t0 || c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 120 : 160, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + (heavy ? 0.28 : 0.14));
    g.gain.setValueAtTime(heavy ? 0.42 : 0.22, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.30 : 0.16));
    osc.connect(g); g.connect(master);
    osc.start(now); osc.stop(now + 0.34);
  }

  /* Séquence musicale sombre de Boss (gamme mineure harmonique en Ré : D2, F2, G2, A2, Bb2, C#3, D3) */
  const BASS = [73.42, 73.42, 87.31, 73.42, 98.00, 87.31, 69.30, 73.42];
  const LEAD = [293.66, 349.23, 440.00, 466.16, 440.00, 349.23, 277.18, 293.66];
  const ARP3 = [587.33, 698.46, 880.00, 932.33, 880.00, 698.46, 554.37, 587.33];

  function tickMusic() {
    if (!playing) return;
    const G = _('G');
    if (!G || G.kind !== 'dj' || G.over || sansMusique()) {
      stopMusic();
      return;
    }
    if (dort() || jeuJoue()) { timer = setTimeout(tickMusic, 500); return; }
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const i = step % 8;

    // Basse d'orgue / tambour de crypte (toutes phases)
    if (step % 2 === 0) drum(now, i === 0 || i === 4);
    note(BASS[i], 0.36, 'sawtooth', 0.14, now);
    note(BASS[i] * 2, 0.28, 'triangle', 0.08, now);

    // Phase II+ : ostinato tendu + percussions rapides
    if (phase >= 2) {
      drum(now + 0.12, false);
      note(LEAD[i], 0.22, 'square', 0.075, now);
    }
    // Phase III : chœur dramatique + arpège héroïque aigu
    if (phase >= 3) {
      note(ARP3[(step * 3) % 8], 0.16, 'triangle', 0.085, now);
      if (i === 0 || i === 4) note(LEAD[i] * 0.5, 0.52, 'sawtooth', 0.11, now);
    }

    step++;
    const bpm = phase >= 3 ? 138 : phase === 2 ? 118 : 96;
    const ms = Math.round(60000 / bpm / 2);
    timer = setTimeout(tickMusic, ms);
  }

  function startMusic(ph) {
    phase = Math.max(1, Math.min(3, ph | 0));
    if (sansMusique()) return;
    if (playing) return;
    playing = true;
    step = 0;
    tickMusic();
  }

  function setPhase(ph) {
    const np = Math.max(1, Math.min(3, ph | 0));
    if (np !== phase) {
      phase = np;
      sfx('phase');
    }
  }

  function stopMusic() {
    playing = false;
    if (timer) { clearTimeout(timer); timer = null; }
  }

  /* ==================== BRUITAGES DÉDIÉS AUX BOSS ==================== */
  function sfx(kind) {
    const c = ensureCtx();
    if (!c) return;
    const m = master; master = effets;
    try { bruit(kind, c.currentTime); } finally { master = m; }
  }
  function bruit(kind, now) {
    if (kind === 'phase') {
      // Cor de guerre grave + gong de transition de phase
      drum(now, true);
      note(98, 0.85, 'sawtooth', 0.24, now, 73.42);
      note(146.83, 0.75, 'sawtooth', 0.18, now + 0.06, 110);
      note(293.66, 0.55, 'triangle', 0.14, now + 0.12);
    } else if (kind === 'portal') {
      // Vortex grave ascendant + scintillement améthyste
      note(65, 0.7, 'sine', 0.22, now, 220);
      note(330, 0.45, 'triangle', 0.14, now + 0.12, 660);
      note(495, 0.35, 'sine', 0.12, now + 0.22, 880);
    } else if (kind === 'revive') {
      // Cloche de crypte + accord ascendant nécrotique
      [220, 261.63, 329.63, 440].forEach((f, idx) => note(f, 0.55, 'triangle', 0.15, now + idx * 0.08));
    } else if (kind === 'sweep') {
      // Sifflement tranchant de hallebarde
      note(520, 0.24, 'sawtooth', 0.20, now, 110);
      drum(now + 0.06, true);
    } else if (kind === 'freeze') {
      // Carillon cristallin de glace
      [1046.5, 1318.5, 1567.9, 2093].forEach((f, idx) => note(f, 0.28, 'sine', 0.12, now + idx * 0.045));
    } else if (kind === 'rewind') {
      // Effet temporel inversé (tick-tock + glissando)
      note(880, 0.18, 'square', 0.12, now, 220);
      note(440, 0.35, 'triangle', 0.15, now + 0.14, 1100);
    } else if (kind === 'relic') {
      // Fanfare dorée de Relique de Boss droppée !
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => note(f, 0.45, 'triangle', 0.18, now + idx * 0.09));
    }
  }

  function init(ev) { EV = ev; }
  window.DonjonAudio = { init, startMusic, setPhase, stopMusic, sfx };
})();
