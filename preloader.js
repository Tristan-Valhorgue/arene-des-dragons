/* Arène des Dragons — Écran de chargement initial réel (window.Preloader).
   Précharge les textures PBR, les bâtiments 3D UHQ du QG, les dragons de l'équipe et chauffe WebGL
   avant d'afficher le jeu pour éviter tout freeze / pop-in au démarrage. */
(function () {
  'use strict';

  const TIPS = [
    'Astuce : utilise le bouton « Ouvrir tous » pour ouvrir tous tes coffres d’un coup en 3D !',
    'Astuce : sauvegarde jusqu’à 3 compositions favorites dans le sélecteur d’équipe.',
    'Astuce : en Arène 5v5, réclame chaque jour ta récompense de Rang (Bronze → Légende).',
    'Astuce : dans le Donjon, abats les 3 Têtes de Thalassor pour exposer son Corps !',
    'Astuce : le 1er emplacement de ton équipe est le ★ Chef et active son aura pour tout le combat.', 'Chronique : il y a mille ans, les Cinq Fondateurs ont scellé Abysmalis au fond du Donjon.'
  ];

  const PBR_TEX = [
    'models/qg_uhq/tex/stone_nrm.webp?v=135',
    'models/qg_uhq/tex/stone_rgh.webp?v=135',
    'models/qg_uhq/tex/wood_nrm.webp?v=135',
    'models/qg_uhq/tex/wood_rgh.webp?v=135',
    'models/qg_uhq/tex/metal_nrm.webp?v=135',
    'models/qg_uhq/tex/metal_rgh.webp?v=135',
    'models/qg_uhq/tex/cloth_nrm.webp?v=135',
    'models/qg_uhq/tex/cloth_rgh.webp?v=135'
  ];

  const QG_GLBS = [
    'sanctuaire', 'guilde', 'dj', 'pvp', 'exp', 'cav', 'camp', 'shop', 'tri',
    'maison_a', 'maison_b', 'tour_garde', 'fontaine'
  ].map(id => `models/qg_uhq/${id}.glb?v=293`);

  let done = false;
  let curPct = 8;

  /* v279 : le premier écran (accueil, ou Prologue pour un nouveau joueur) n'est plus construit dès l'ouverture : index.html le
     confie à premier(fn, neuf) et il est lancé ici, quand les programmes de rendu préparés en arrière-plan par fluide.js sont
     prêts (ou après quelques secondes). lance() ne l'appelle qu'une fois ; finish() l'appelle toujours avant d'ouvrir le rideau. */
  let premierFn = null, premierNeuf = false;
  function premier(fn, neuf) { premierFn = fn; premierNeuf = !!neuf; }
  function lance() { const f = premierFn; premierFn = null; if (f) { try { f(); } catch (e) { try { console.error('premier écran', e); } catch (x) { } } if (premierNeuf && !document.getElementById('abyss-opening')) window.MusCine?.fin(); } }
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const image = () => new Promise(r => { let ok = false; const f = () => { if (!ok) { ok = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 400); });
  /* attend le préchauffage du premier écran (window.Fluide.pre : faits >= seuil), au plus maxMs */
  async function chauffe(maxMs, de, a, label) {
    const t0 = performance.now();
    for (;;) {
      const p = window.Fluide && Fluide.pre, dt = performance.now() - t0;
      if (done || !p || dt > maxMs) return;
      if (p.etat !== 'attente' && p.etat !== 'en cours') return;
      if (p.etat === 'en cours' && p.faits + (p.rates || 0) >= p.seuil) return;
      const k = p.etat === 'en cours' && p.seuil ? Math.min(1, p.faits / p.seuil) : 0;
      setProgress(de + (a - de) * Math.max(k, Math.min(1, dt / maxMs) * .5), label);
      await pause(50);
    }
  }

  let base0 = 0;
  function setProgress(pct, label) {
    if (base0) pct = base0 + (100 - base0) * pct / 100;   // v282 : la barre repart d'où le filet du rideau l'a laissée
    curPct = Math.max(curPct, Math.min(100, Math.round(pct)));
    const bar = document.getElementById('ad-boot-fill');
    const txt = document.getElementById('ad-boot-txt');
    const num = document.getElementById('ad-boot-pct');
    if (bar) bar.style.width = curPct + '%';
    if (txt && label) txt.textContent = label;
    if (num) num.textContent = curPct + ' %';
  }

  /* v356 : un navigateur refuse tout son tant que le joueur n'a rien touché. Un nouveau joueur voyait donc l'ouverture d'Abysmalis en silence.
     Si personne n'a encore appuyé quand elle est prête : « Toucher pour commencer », sur l'image du rideau. Un appui pendant le chargement suffit
     (la musique part aussitôt, pas d'écran en plus) ; son coupé dans les réglages : pas d'écran non plus (musique coupée : écran gardé si l'arrivée est le film avec ses voix). */
  let acces = () => null, titreEn = null, permisSur = false, presse = false, reveille = false;   /* reveille : un appui a touché le moteur du son lui-même, il va démarrer (parfois 1 à 3 s plus tard sur un appareil chargé) */
  const NON = ['Escape', 'Tab', 'Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'ContextMenu'];   /* ces touches n'ouvrent pas le son, ou servent à autre chose */
  const utile = e => e.type !== 'keydown' || !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !NON.includes(e.key) && !/^F\d+$/.test(e.key);
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(n => addEventListener(n, e => { if (e.isTrusted && utile(e)) { presse = true; try { if (acces('AU.ctx')) reveille = true; } catch (x) { } } }, { passive: true, capture: true }));
  const appuye = () => navigator.userActivation ? navigator.userActivation.hasBeenActive : presse;
  async function permis() {
    const son = () => { const a = acces('AU'); return a && a.ctx; };
    if (!window.MusCine || !(acces('SV.snd') >= (window.FilmHistoire ? 1 : 2)) || !document.getElementById('ad-boot')) return true;
    if (appuye()) { acces('auWake()'); if (reveille) return true; }
    for (let k = 0; k < 8; k++) { if (!son() || son().state === 'running') return true; if (k > 1 && !appuye()) return false; await pause(40); }
    return false;
  }
  function titre() {
    const el = document.getElementById('ad-boot');
    if (titreEn || !el) return titreEn || Promise.resolve();
    return titreEn = new Promise(rend => {
      const s = document.createElement('style'), b = document.createElement('button');
      s.textContent = '#ad-boot.titre{cursor:pointer}#ad-boot.titre .ab-dock,#ad-boot.titre .ab-skip,#ad-boot.titre .ab-ring{visibility:hidden}' +
        '#ad-boot-go{position:absolute;left:50%;bottom:clamp(34px,13vh,120px);transform:translateX(-50%);z-index:4;min-height:56px;padding:15px clamp(26px,5vw,46px);border-radius:99px;border:2px solid #ffd166;white-space:nowrap;' +
        'background:linear-gradient(180deg,rgba(58,30,92,.94),rgba(18,9,38,.96));color:#fff3cf;font:800 clamp(17px,2.1vw,23px)/1.1 Inter,system-ui,sans-serif;letter-spacing:.02em;cursor:pointer;box-shadow:0 14px 40px rgba(0,0,0,.65);animation:abGo 2.2s ease-in-out infinite}' +
        '#ad-boot-go:hover{background:linear-gradient(180deg,rgba(84,44,128,.96),rgba(30,14,60,.97))}#ad-boot-go:focus-visible{outline:2px solid rgba(255,247,222,.9);outline-offset:5px}#ad-boot.titre h1{padding-top:.16em;margin-top:-.16em}' +
        '@keyframes abGo{50%{box-shadow:0 14px 40px rgba(0,0,0,.65),0 0 0 9px rgba(255,209,102,.2),0 0 44px rgba(255,209,102,.5)}}' +
        'html.short #ad-boot-go,html.rot #ad-boot-go{bottom:26px;min-height:50px;padding:12px 30px;font-size:18px}html.rot #ad-boot.titre .ab-crest-wrap{width:68px;height:68px;margin-bottom:0}html.rot #ad-boot.titre h1{font-size:28px}@media (prefers-reduced-motion:reduce){#ad-boot-go{animation:none}}';
      b.type = 'button'; b.id = 'ad-boot-go'; b.textContent = 'Toucher pour commencer';
      el.append(s, b); el.classList.add('titre'); try { b.focus({ preventScroll: true }); } catch (e) { }
      try { window.Chroniques3D?.prepareFilm?.(); } catch (e) { }   /* le film se charge pendant l'attente : il part avec la musique */
      const go = e => {
        if (!utile(e)) return;
        if (e.type === 'keydown') e.preventDefault();
        el.removeEventListener('click', go); removeEventListener('keydown', go, true);
        acces('auWake()'); b.disabled = true; b.style.animation = 'none'; titreEn = null; permisSur = true; rend();
      };
      el.addEventListener('click', go); addEventListener('keydown', go, true);
    });
  }
  const annonce = () => !!(window.Demenage && Demenage.retient());   /* v359, ancienne adresse du jeu : « Le jeu passe sur areneddra.fr » est à l'écran ; rien ne commence derrière */
  let enSeuil = 0, enAnnonce = 0;   /* la page peut sortir d'un long gel avec toutes ses minuteries échues : celle d'index.html (12 s) attend dès la vérification, pas seulement une fois l'écran affiché */
  async function seuil() { enSeuil = 1; try { while (annonce()) await pause(150); if (!permisSur && (titreEn || window.Demenage && Demenage.vue || !(await permis()))) await titre(); } finally { permisSur = true; enSeuil = 0; } }

  function finish() {
    if (done || enAnnonce) return;
    if (annonce()) { enAnnonce = 1; const h = setInterval(() => { if (annonce()) return; clearInterval(h); enAnnonce = 0; finish(); }, 150); return; }
    if (premierFn && premierNeuf && !permisSur) { seuil().then(finish); return; }
    done = true;
    lance();
    setProgress(100, 'Prêt !');
    const el = document.getElementById('ad-boot');
    if (!el) return;
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => { if (el.parentNode) el.remove(); }, 460);
    }, 180);
  }

  function fetchQuiet(url) {
    if (window.Compact && /\.glb(\?|$)/.test(url)) return Compact.chauffe(url).catch(() => null);
    return fetch(url, { cache: 'force-cache' })
      .then(r => r.ok ? r.arrayBuffer() : null)
      .catch(() => null);
  }

  async function run(ev) {
    const _ = c => { try { return ev ? ev(c) : null; } catch (e) { return null; } };
    try { const p0 = parseInt((document.getElementById('ad-boot-pct') || {}).textContent, 10); if (p0 > 8 && p0 < 60) base0 = p0; } catch (e) { }
    acces = _; window.__bootPris = 1;   // v282 : le filet du rideau (petit script d'index.html) sait que le chargement a démarré
    const tipEl = document.getElementById('ad-boot-tip');
    if (tipEl) { const s = _('SV') || {}, deb = !s.owned || Math.max(s.stage | 0, s.histStage | 0) < 6, L = deb ? ['Astuce : Feu bat Nature, Nature bat Eau, Eau bat Feu.', 'Astuce : l’ultime d’un dragon se lance quand sa jauge est à 100 %.', TIPS[4], TIPS[5]] : TIPS; tipEl.textContent = L[Math.floor(Math.random() * L.length)]; }   // v295 : pas de Donjon ni d’Arène 5v5 pour un débutant

    // Bouton "Passer" discret après 4 s + sécurité absolue à 9 s (jamais bloqué !)
    const skipBtn = document.getElementById('ad-boot-skip');
    if (skipBtn) skipBtn.onclick = finish;
    setTimeout(() => { if (!done && skipBtn) skipBtn.style.opacity = '1'; }, 4000);
    const tRun = performance.now(); let enLancement = 0;
    setTimeout(() => { if (!done && !enLancement) finish(); }, 10500);
    setTimeout(() => { if (!done) finish(); }, 14000);

    await Promise.resolve();   // v279 : laisse le script principal finir (c'est lui qui appelle premier())
    if (done) return;
    setProgress(14, 'Chargement des textures PBR & décors 3D…');

    // Récupère la liste des dragons à précharger (Prologue pour les nouveaux joueurs, équipe active sinon)
    const SV = _('SV');
    const isFresh = premierFn ? premierNeuf : !!(SV && !SV.prologueDone && !(SV.stage | 0) && !(SV.cx | 0));
    const teamIds = isFresh
      ? ['brasero', 'maelstrom', 'sylve']
      : (SV && Array.isArray(SV.team) ? SV.team : ['brasero', 'maelstrom', 'sylve']).filter(Boolean).slice(0, 5);
    const dragonGlbs = teamIds.map(id => (window.Creat && Creat.url) ? Creat.url(id) : `models/creatures2/${id}.glb?v=147`);

    /* v251 : un nouveau joueur commence par le combat du Prologue, pas par l'accueil. Ses 6 dragons passent donc avant
       les bâtiments de l'accueil (environ 12 Mo) : sur un réseau lent ils arrivaient en dernier. */
    const allUrls = dragonGlbs.concat(PBR_TEX, QG_GLBS);
    // Boss3D already fetches, parses and caches the model. Start it immediately.
    const bossPret = () => _('B3OK.dj_abysmalis') === 1;
    if (isFresh) _("b3One(R.find(x=>x.id==='dj_abysmalis'))");
    /* v290 : ce que montre la première scène (sol et fond de l'arène, icônes des 15 attaques, 6 portraits : 0,75 Mo) part tout de suite */
    const EL5 = ['feu', 'eau', 'nature', 'lumiere', 'ombre'];
    const SCENE1 = ['img/decors/nuit-sol' + (window.Decor && Decor.PETIT ? '-1024' : '') + '.webp', 'img/decors/nuit-fond.webp', 'img/decors/nuit-sol-lueur.webp', 'img/dragons/dj_abysmalis-pp.webp?v=296']
      .concat(EL5.map(e => 'img/dragons/fond_' + e + '-pp.webp?v=296'), ...EL5.map(e => [1, 2, 3].map(n => 'img/attaques/fond_' + e + '-' + n + '.webp')));
    const DECOR1 = ['models/nuit.glb', 'models/aaa/pilier.glb', 'models/aaa/mur.glb', 'models/aaa/cristal.glb', 'models/aaa/arbre_mort.glb'];   // les objets de l'arène (2,6 Mo) : juste après Abysmalis
    if (isFresh) SCENE1.forEach(fetchQuiet);
    if (isFresh && premierFn) { _('auInit()'); window.MusCine?.scene('ouverture'); }   /* v356 : la musique de l'ouverture est prête, elle part au premier appui. Après les demandes ci-dessus : créer le moteur du son bloque la page 0,1 à 0,3 s */
    /* v290 : tant que la première scène attend son boss, decors.js et aaa.js retiennent le préchargement des décors des autres mondes (9 Mo qui passaient avant lui) */
    if (isFresh) { window.__sceneUne = 1; setTimeout(() => { window.__sceneUne = 0; }, 30000); }

    /* v279 : nouveau joueur lancé directement dans le Prologue. Les Fondateurs sont dessinés en code et le boss a un dessin
       de secours : le rideau n'attend plus les 12 Mo de l'accueil. Ils sont téléchargés ensuite, en
       arrière-plan et deux par deux, pendant le Prologue : l'accueil les trouve dans le cache du navigateur à la fin. */
    if (premierFn && premierNeuf) {
      // The 7 s opening uses a separate renderer. Battle shaders can finish during it.
      const intro = !!window.Chroniques3D?.open;
      if (intro) window.Fondateurs3D?.prepareOpening?.();
      await chauffe(intro ? 1800 : 3200, 16, 66, 'Éveil des Cinq Fondateurs.'); if (!intro && !done && window.Fluide && Fluide.quandPret) await new Promise(r => Fluide.quandPret(r, Math.max(0, 3200 - (performance.now() - tRun))));   /* v320 : le film attend ses propres programmes (1,8 s au plus, le plafond donné à Abysmalis) */
      const budget = intro ? 1800 : 3500;
      while (!done && !bossPret() && performance.now() - tRun < budget) {
        setProgress(16 + 54 * (performance.now() - tRun) / budget, 'Abysmalis');
        await pause(60);
      }
      /* « Passer » touché pendant l'attente : le Prologue est déjà lancé, mais les téléchargements de fond ci-dessous restent à faire */
      if (!done) await seuil();
      if (!done) {
        setProgress(74, 'Il y a mille ans…');
        enLancement = 1; lance();
        for (let f = 0; f < 5 && !done; f++) { await image(); setProgress(78 + f * 4, 'Il y a mille ans…'); }
        finish();
      }
      await pause(2500);
      for (let w = 0; w < 80 && !bossPret() && !_('SV.prologueDone||(window.Scellement&&Scellement.actif)'); w++) await pause(200);   /* v290 : Abysmalis (6 Mo) d'abord ; les fichiers de fond attendent qu'il soit monté (16 s au plus, ou jusqu'au Scellement si le Prologue est passé) */
      window.__sceneUne = 0;
      /* v282 : les images et la voix des deux cinématiques qui suivent le Prologue passent en premier (1,2 Mo) : sur un réseau
         lent elles n'étaient pas arrivées et les cinématiques défilaient sur fond noir, sans voix. */
      const CINE = [];
      for (const c of ['c01', 'c02']) for (const n of [1, 2, 3]) CINE.push('img/cine/' + c + '_' + n + '.webp');
      for (const n of [1, 2, 3]) CINE.push('snd/cine/c01_' + n + '.mp3');
      if (_('SV.snd') >= 2) CINE.push(...['sceau', 'siege', 'lieur'].map(n => 'snd/cine/ost-' + n + '.mp3?v=356'));
      allUrls.unshift(...CINE, ...DECOR1);
      let k = 0;
      const fond = async () => { while (k < allUrls.length) { const u = allUrls[k++]; await fetchQuiet(u); await pause(120); } };
      /* une fois tout reçu (pendant le carton ou les cinématiques) : les 3 dragons de départ et le coffre sont montés d'avance */
      Promise.all([fond(), fond()]).then(() => {
        try { if (window.Creat && Creat.pre) Creat.pre(teamIds); } catch (e) { }
        try { if (window.AAA && AAA.charge) AAA.charge('coffre', () => { }); } catch (e) { }
      });
      return;
    }
    // Prepare the actual village while shaders compile. Its team and chest can wait.
    const village = window.QG3D && QG3D.prepare && _('V')
      ? QG3D.prepare(k => {
          if (!done) setProgress(16 + k * 65, 'Construction de la Citadelle 3D.');
        }).catch(() => {})
      : Promise.resolve();
    await chauffe(2600, 15, 69, null);
    if (done) return;
    lance();
    if (done) return;
    setProgress(85, 'Assemblage de la Citadelle 3D.');
    await Promise.race([village, pause(3000)]);
    for (let f = 0; f < 3 && !done; f++) {
      await image();
      setProgress(90 + f * 3, 'Finalisation du rendu 3D.');
    }
    finish();
    // Give the first visible frame priority over optional work.
    setTimeout(() => {
      if (document.hidden || _('S.screen') !== 'home') return;
      try { if (window.Creat && Creat.pre) Creat.pre(teamIds); } catch (e) { }
      try { if (window.AAA && AAA.charge) AAA.charge('coffre', () => {}); } catch (e) { }
    }, 850);
  }

  window.Preloader = { run, finish, setProgress, premier, attend: () => !!(enSeuil || titreEn || annonce()) };
})();
