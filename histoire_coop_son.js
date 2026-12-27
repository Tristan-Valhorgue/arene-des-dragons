/* Arène des Dragons — Musiques et Bruitages du Mode Histoire Coop (« Le Sceau a deux portes »).
   Fichier 100 % autonome (Web Audio procédural, zéro fichier externe requis) :
   - 6 thèmes musicaux d'ambiance bouclés (1 par chapitre : Nuit, Port, Forêt, Banquise, Forge, Sourdine)
   - Effet signature « étouffement de Sourdine » (filtre passe-bas + baisse de volume pendant « Chut. »)
   - 14 bruitages sur-mesure : chut, bocal_aspire, bocal_brise, dedoublement, cloche_muette, baillon,
     pancarte, rugissement_duo, carapace, hydre_echo, pic_givre, coup_enclume, porte_sceau, echo_gris.
   API :
     HistoireCoopSon.musique(ch)      -> lance le thème du chapitre 1..6 (bouclé)
     HistoireCoopSon.stopMusique()    -> fondu de sortie propre
     HistoireCoopSon.etouffer(ms)     -> étouffe la musique (« Chut. » de Sourdine)
     HistoireCoopSon.sfx(id, opts)    -> joue un des 14 bruitages du mode histoire
*/
(() => {
  'use strict';
  const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
  let _ctx = null, _master = null, _musBus = null, _musFilt = null, _sfxBus = null, _rev = null, _noise = null;
  let _musTimer = null, _musCh = 0, _musStep = 0;

  function ensureCtx() {
    /* un seul moteur audio pour tout le jeu ; rien quand le son est coupé, la page cachée ou le jeu en veille */
    if (window.MixClans && (!MixClans.ctx || document.hidden || (window.Veille && Veille.on))) return false;
    if (_ctx && _master) {
      if (_ctx.state === 'suspended') { try { _ctx.resume(); } catch (e) {} }
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      _ctx = (window.MixClans && MixClans.ctx) || new AC();
      const comp = _ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 4;
      _master = _ctx.createGain(); _master.gain.value = 0.85;
      _master.connect(comp); comp.connect(window.VieSon ? VieSon.sortie(_ctx) : _ctx.destination);

      // Bus musique avec filtre passe-bas pour l'effet « Chut. » de Sourdine
      _musFilt = _ctx.createBiquadFilter();
      _musFilt.type = 'lowpass'; _musFilt.frequency.value = 14000; _musFilt.Q.value = 0.7;
      _musBus = _ctx.createGain(); _musBus.gain.value = 0.34;
      _musBus.connect(_musFilt); _musFilt.connect(window.VieSon ? VieSon.sortie(_ctx, 1) : _master);

      // Bus SFX + réverbération cathédrale légère
      _sfxBus = _ctx.createGain(); _sfxBus.gain.value = 0.82;
      _sfxBus.connect(_master);
      const sr = _ctx.sampleRate, rLen = Math.floor(sr * 1.4);
      const ir = _ctx.createBuffer(2, rLen, sr);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        for (let i = 0; i < rLen; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rLen, 2.8);
      }
      const conv = _ctx.createConvolver(); conv.buffer = ir;
      const wet = _ctx.createGain(); wet.gain.value = 0.28;
      conv.connect(wet); wet.connect(_master);
      _rev = conv;

      // Bruit blanc/rose partagé
      _noise = _ctx.createBuffer(1, sr * 2, sr);
      const nd = _noise.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < nd.length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.950 * b2 + w * 0.048;
        nd[i] = (b0 + b1 + b2 + w * 0.18) * 1.6;
      }
      return true;
    } catch (e) { return false; }
  }

  function tone(freq, dur, type, vol, bus, delay = 0, freqEnd = null, wet = false) {
    if (!ensureCtx()) return;
    const t = _ctx.currentTime + delay;
    const o = _ctx.createOscillator(), g = _ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(Math.max(24, freq), t);
    if (freqEnd != null) o.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.025, dur * 0.15));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || _sfxBus);
    if (wet && _rev) g.connect(_rev);
    o.start(t); o.stop(t + dur + 0.04);
  }

  function noiseBurst(dur, fStart, fEnd, q, vol, delay = 0, filterType = 'bandpass', wet = false) {
    if (!ensureCtx() || !_noise) return;
    const t = _ctx.currentTime + delay;
    const src = _ctx.createBufferSource(); src.buffer = _noise;
    const flt = _ctx.createBiquadFilter(); flt.type = filterType; flt.Q.value = q || 1.2;
    flt.frequency.setValueAtTime(fStart, t);
    if (fEnd != null) flt.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), t + dur);
    const g = _ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.04, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(_sfxBus);
    if (wet && _rev) g.connect(_rev);
    src.start(t, Math.random() * 0.8, dur + 0.05);
  }

  /* ---------- ÉTOUFFEMENT SIGNATURE DE SOURDINE (« Chut. ») ---------- */
  function etouffer(ms = 1400) {
    if (!ensureCtx() || !_musFilt || !_musBus) return;
    const t = _ctx.currentTime, s = ms / 1000;
    _musFilt.frequency.cancelScheduledValues(t);
    _musFilt.frequency.setValueAtTime(_musFilt.frequency.value, t);
    _musFilt.frequency.exponentialRampToValueAtTime(240, t + 0.12);
    _musFilt.frequency.setValueAtTime(240, t + Math.max(0.2, s - 0.35));
    _musFilt.frequency.exponentialRampToValueAtTime(14000, t + s);
    _musBus.gain.cancelScheduledValues(t);
    _musBus.gain.setValueAtTime(_musBus.gain.value, t);
    _musBus.gain.linearRampToValueAtTime(0.09, t + 0.12);
    _musBus.gain.linearRampToValueAtTime(0.34, t + s);
  }

  /* ---------- 6 THÈMES MUSICAUX PROCÉDURAUX (1 PAR CHAPITRE) ---------- */
  const THEMES = {
    // Ch. 1 : Arène, la nuit (carillon brisé & cordes graves)
    1: { tempo: 520, bass: [45, 45, 44, 41, 45, 45, 48, 44], mel: [69, 0, 72, 71, 69, 0, 64, 68], waveB: 'triangle', waveM: 'sine' },
    // Ch. 2 : Le port brumeux (harpe aquatique & corne de brume)
    2: { tempo: 480, bass: [43, 43, 47, 48, 43, 43, 46, 45], mel: [67, 71, 74, 0, 72, 71, 67, 0], waveB: 'sine', waveM: 'triangle' },
    // Ch. 3 : La forêt des spores (marimba creux & flûte spectrale)
    3: { tempo: 430, bass: [40, 43, 45, 43, 40, 42, 47, 45], mel: [64, 67, 71, 67, 69, 64, 62, 64], waveB: 'triangle', waveM: 'sine' },
    // Ch. 4 : La banquise (cloches de givre cristallines)
    4: { tempo: 540, bass: [48, 48, 46, 44, 48, 51, 46, 43], mel: [79, 0, 75, 79, 84, 0, 77, 75], waveB: 'sine', waveM: 'sine' },
    // Ch. 5 : La forge du volcan (pulsation d'enclume sourde)
    5: { tempo: 390, bass: [38, 38, 41, 38, 43, 41, 38, 37], mel: [62, 0, 65, 62, 69, 68, 65, 0], waveB: 'sawtooth', waveM: 'triangle' },
    // Ch. 6 : L'Arène sous l'Arène — Sourdine (Voix Haute Or + Voix Basse Violette)
    6: { tempo: 360, bass: [36, 36, 43, 41, 39, 39, 41, 38], mel: [72, 75, 79, 75, 84, 82, 79, 74], waveB: 'sawtooth', waveM: 'triangle' }
  };

  function stopMusique() {
    if (_musTimer) { clearInterval(_musTimer); _musTimer = null; }
    _musCh = 0;
  }

  function musique(ch) {
    const id = Math.max(1, Math.min(6, +ch || 1));
    if (!ensureCtx()) return false;
    if (_musCh === id && _musTimer) return true;
    stopMusique();
    _musCh = id; _musStep = 0;
    const T = THEMES[id];
    const tick = () => {
      if (!_musCh || !_ctx) return;
      const i = _musStep++ % T.bass.length;
      const b = T.bass[i], m = T.mel[i];
      if (b) tone(NOTE(b), T.tempo / 1000 * 1.45, T.waveB, id >= 5 ? 0.18 : 0.24, _musBus, 0, null, true);
      if (m) tone(NOTE(m), T.tempo / 1000 * 1.25, T.waveM, 0.16, _musBus, 0.02, null, true);
      // Touche de chapitre spécifique
      if (id === 4 && i % 2 === 0) tone(NOTE(m ? m + 12 : 84), 0.7, 'sine', 0.06, _musBus, 0.06, null, true);
      if (id === 5 && i % 2 === 0) noiseBurst(0.14, 720, 260, 4.0, 0.08, 0, 'bandpass', true);
      if (id === 6 && i % 4 === 0) tone(NOTE(b + 19), 0.9, 'sine', 0.10, _musBus, 0.04, null, true);
    };
    tick();
    _musTimer = setInterval(tick, T.tempo);
    return true;
  }

  /* ---------- 14 BRUITAGES SIGNATURE DU MODE HISTOIRE ---------- */
  const SFX = {
    chut() {
      etouffer(1500);
      noiseBurst(0.65, 3600, 1900, 3.2, 0.32, 0, 'bandpass', true);
      tone(210, 0.55, 'sine', 0.12, _sfxBus, 0.08, 120, true);
    },
    bocal_aspire() {
      // Aspiration tourbillonnante de la voix -> *plop* du bouchon de verre
      tone(320, 0.75, 'sine', 0.22, _sfxBus, 0, 1180, true);
      tone(480, 0.70, 'triangle', 0.16, _sfxBus, 0.05, 1480, true);
      noiseBurst(0.72, 600, 2800, 2.2, 0.22, 0, 'bandpass', true);
      // Bouchon qui se ferme
      tone(520, 0.09, 'sine', 0.34, _sfxBus, 0.76, 180, false);
      tone(1680, 0.22, 'sine', 0.16, _sfxBus, 0.78, 1620, true);
    },
    bocal_brise() {
      // Verre qui éclate + libération d'un accord doré
      for (let k = 0; k < 5; k++) tone(2100 + k * 420, 0.16, 'triangle', 0.14, _sfxBus, k * 0.025, 1200 + k * 150, true);
      noiseBurst(0.28, 4200, 1400, 1.4, 0.26, 0, 'highpass', true);
      [60, 64, 67, 72].forEach((n, i) => tone(NOTE(n), 0.85, 'sine', 0.14, _sfxBus, 0.08 + i * 0.04, null, true));
    },
    dedoublement() {
      // Déchirure spectrale : Voix Haute or (aigu) + Voix Basse violette (grave)
      noiseBurst(0.55, 1400, 480, 1.8, 0.26, 0, 'bandpass', true);
      tone(NOTE(76), 0.95, 'triangle', 0.22, _sfxBus, 0.06, NOTE(81), true);
      tone(NOTE(40), 1.05, 'sawtooth', 0.22, _sfxBus, 0.06, NOTE(36), true);
    },
    cloche_muette() {
      // Impact métallique étouffé qui meurt trop vite (cloche fissurée/muette)
      tone(440, 0.24, 'triangle', 0.30, _sfxBus, 0, 392, false);
      tone(622, 0.18, 'sine', 0.18, _sfxBus, 0, 560, false);
      noiseBurst(0.16, 1200, 380, 3.0, 0.22, 0, 'bandpass', false);
    },
    baillon() {
      // Verrou de fer lourd
      tone(140, 0.22, 'sawtooth', 0.28, _sfxBus, 0, 70, false);
      tone(880, 0.14, 'square', 0.12, _sfxBus, 0.02, 520, false);
      noiseBurst(0.18, 900, 300, 2.0, 0.24, 0, 'bandpass', true);
    },
    pancarte() {
      // Pop de pancarte en bois de Clairon !
      tone(260, 0.08, 'triangle', 0.32, _sfxBus, 0, 680, false);
      tone(580, 0.07, 'sine', 0.24, _sfxBus, 0.06, 420, false);
      noiseBurst(0.06, 1800, 900, 2.0, 0.14, 0.02, 'bandpass', false);
    },
    rugissement_duo() {
      // Le Rugissement à deux voix : puissance harmonique Or + Violet !
      tone(NOTE(36), 1.65, 'sawtooth', 0.32, _sfxBus, 0, NOTE(31), true);
      tone(NOTE(48), 1.55, 'sawtooth', 0.24, _sfxBus, 0.05, NOTE(43), true);
      tone(NOTE(67), 1.50, 'triangle', 0.26, _sfxBus, 0.08, NOTE(72), true);
      tone(NOTE(72), 1.50, 'sine', 0.22, _sfxBus, 0.12, NOTE(79), true);
      noiseBurst(1.45, 900, 2400, 1.1, 0.36, 0.05, 'bandpass', true);
      noiseBurst(0.95, 220, 75, 0.9, 0.34, 0.18, 'lowpass', true);
    },
    carapace() {
      // Claquement de plaques de carapace + éclats minéraux
      tone(190, 0.25, 'triangle', 0.32, _sfxBus, 0, 95, true);
      for (let k = 0; k < 3; k++) noiseBurst(0.14, 1600 - k * 250, 500, 2.4, 0.22, k * 0.07, 'bandpass', true);
    },
    hydre_echo() {
      // Triple morsure spectrale muette
      for (let k = 0; k < 3; k++) {
        noiseBurst(0.22, 1800, 420, 2.0, 0.24, k * 0.14, 'bandpass', true);
        tone(170 - k * 18, 0.18, 'sawtooth', 0.18, _sfxBus, k * 0.14, 90, true);
      }
    },
    pic_givre() {
      // Cristallisation glaciale + éclatement cristallin
      [76, 80, 83, 88].forEach((n, i) => tone(NOTE(n), 0.38, 'sine', 0.16, _sfxBus, i * 0.045, NOTE(n + 2), true));
      noiseBurst(0.45, 4800, 1800, 2.5, 0.26, 0.12, 'highpass', true);
      tone(110, 0.35, 'triangle', 0.28, _sfxBus, 0.24, 55, true);
    },
    coup_enclume() {
      // Enclume monumentale sourde + onde sismique
      tone(95, 0.72, 'sine', 0.42, _sfxBus, 0, 38, true);
      tone(520, 0.48, 'triangle', 0.28, _sfxBus, 0, 465, true);
      tone(785, 0.38, 'square', 0.12, _sfxBus, 0, 710, true);
      noiseBurst(0.55, 650, 120, 1.2, 0.36, 0, 'lowpass', true);
    },
    porte_sceau() {
      // Ouverture colossale de la porte du bas du Sceau
      noiseBurst(1.4, 240, 85, 0.9, 0.34, 0, 'lowpass', true);
      [48, 55, 60, 67].forEach((n, i) => tone(NOTE(n), 1.35, 'triangle', 0.16, _sfxBus, 0.2 + i * 0.12, null, true));
    },
    echo_gris() {
      noiseBurst(0.55, 950, 320, 2.2, 0.22, 0, 'bandpass', true);
      tone(220, 0.48, 'sine', 0.14, _sfxBus, 0, 145, true);
    }
  };

  function sfx(id) {
    if (window.MixClans && !MixClans.value('fx') || !ensureCtx()) return false;
    const fn = SFX[id];
    if (!fn) return false;
    try { fn(); return true; } catch (e) { return false; }
  }

  window.HistoireCoopSon = {
    musique, stopMusique, etouffer, sfx,
    listeSfx: () => Object.keys(SFX),
    chapitres: [1, 2, 3, 4, 5, 6]
  };
})();
