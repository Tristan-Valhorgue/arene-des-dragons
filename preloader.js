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
    'models/qg_uhq/tex/stone_nrm.jpg?v=135',
    'models/qg_uhq/tex/stone_rgh.jpg?v=135',
    'models/qg_uhq/tex/wood_nrm.jpg?v=135',
    'models/qg_uhq/tex/wood_rgh.jpg?v=135',
    'models/qg_uhq/tex/metal_nrm.jpg?v=135',
    'models/qg_uhq/tex/metal_rgh.jpg?v=135',
    'models/qg_uhq/tex/cloth_nrm.jpg?v=135',
    'models/qg_uhq/tex/cloth_rgh.jpg?v=135'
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
  function lance() { const f = premierFn; premierFn = null; if (f) { try { f(); } catch (e) { try { console.error('premier écran', e); } catch (x) { } } } }
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const image = () => new Promise(r => { let ok = false; const f = () => { if (!ok) { ok = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 400); });
  /* attend le préchauffage du premier écran (window.Fluide.pre : faits >= seuil), au plus maxMs */
  async function chauffe(maxMs, de, a, label) {
    const t0 = performance.now();
    for (;;) {
      const p = window.Fluide && Fluide.pre, dt = performance.now() - t0;
      if (done || !p || dt > maxMs) return;
      if (p.etat !== 'attente' && p.etat !== 'en cours') return;
      if (p.etat === 'en cours' && p.faits >= p.seuil) return;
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

  function finish() {
    if (done) return;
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
    return fetch(url, { cache: 'force-cache' })
      .then(r => r.ok ? r.arrayBuffer() : null)
      .catch(() => null);
  }

  async function run(ev) {
    const _ = c => { try { return ev ? ev(c) : null; } catch (e) { return null; } };
    try { const p0 = parseInt((document.getElementById('ad-boot-pct') || {}).textContent, 10); if (p0 > 8 && p0 < 60) base0 = p0; } catch (e) { }
    window.__bootPris = 1;   // v282 : le filet du rideau (petit script d'index.html) sait que le chargement a démarré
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
    const isFresh = SV && !SV.prologueDone && !(SV.stage | 0) && !(SV.cx | 0);
    const teamIds = isFresh
      ? ['brasero', 'maelstrom', 'sylve']
      : (SV && Array.isArray(SV.team) ? SV.team : ['brasero', 'maelstrom', 'sylve']).filter(Boolean).slice(0, 5);
    const dragonGlbs = teamIds.map(id => (window.Creat && Creat.url) ? Creat.url(id) : `models/creatures2/${id}.glb?v=147`);

    /* v251 : un nouveau joueur commence par le combat du Prologue, pas par l'accueil. Ses 6 dragons passent donc avant
       les bâtiments de l'accueil (environ 12 Mo) : sur un réseau lent ils arrivaient en dernier. */
    const allUrls = isFresh ? dragonGlbs.concat(PBR_TEX, QG_GLBS) : PBR_TEX.concat(QG_GLBS, dragonGlbs);
    /* v283 : le Prologue affiche le vrai modèle d'Abysmalis (6 Mo). Pour un nouveau joueur il part en premier, seul, et il est
       monté dès qu'il est reçu ; s'il n'est pas là à temps, le jeu montre l'Empereur dessiné en code puis le remplace. */
    const BOSS0 = 'models/ennemis_aaa/dj_abysmalis.glb', BOSS = window.Boss3D && Boss3D.fichier ? Boss3D.fichier('dj_abysmalis', BOSS0) : BOSS0;
    const bossPret = () => { try { return _('B3OK.dj_abysmalis') === 1; } catch (e) { return true; } };
    if (isFresh) fetchQuiet(BOSS).then(() => { try { _("b3One(R.find(x=>x.id==='dj_abysmalis'))"); } catch (e) { } });
    /* v290 : ce que montre la première scène (sol et fond de l'arène, icônes des 15 attaques, 6 portraits : 0,75 Mo) part tout de suite */
    const EL5 = ['feu', 'eau', 'nature', 'lumiere', 'ombre'];
    const SCENE1 = ['img/decors/nuit-sol' + (window.Decor && Decor.PETIT ? '-1024' : '') + '.webp', 'img/decors/nuit-fond.webp', 'img/decors/nuit-sol-lueur.webp', 'img/dragons/dj_abysmalis-pp.webp?v=296']
      .concat(EL5.map(e => 'img/dragons/fond_' + e + '-pp.webp?v=296'), ...EL5.map(e => [1, 2, 3].map(n => 'img/attaques/fond_' + e + '-' + n + '.webp')));
    const DECOR1 = ['models/nuit.glb', 'models/aaa/pilier.glb', 'models/aaa/mur.glb', 'models/aaa/cristal.glb', 'models/aaa/arbre_mort.glb'];   // les objets de l'arène (2,6 Mo) : juste après Abysmalis
    if (isFresh) SCENE1.forEach(fetchQuiet);
    /* v290 : tant que la première scène attend son boss, decors.js et aaa.js retiennent le préchargement des décors des autres mondes (9 Mo qui passaient avant lui) */
    if (isFresh) { window.__sceneUne = 1; setTimeout(() => { window.__sceneUne = 0; }, 30000); }

    /* v279 : nouveau joueur lancé directement dans le Prologue. Les Fondateurs sont dessinés en code et le boss a un dessin
       de secours : le rideau n'attend plus les 12 Mo de l'accueil. Ils sont téléchargés ensuite, en
       arrière-plan et deux par deux, pendant le Prologue : l'accueil les trouve dans le cache du navigateur à la fin. */
    if (premierFn && premierNeuf) {
      await chauffe(6000, 16, 66, 'Éveil des Cinq Fondateurs…');
      for (let w = 0; w < 50 && !done && !bossPret() && performance.now() - tRun < 9000; w++) { setProgress(66 + w * .14, 'Abysmalis sort de l’Abîme…'); await pause(100); }   /* v289 : jusqu'à 5 s (avant : 1,5 s), sans dépasser 9 s depuis le début (v290) */   // v283 : jusqu'à 1,5 s de plus si le boss finit d'arriver
      /* « Passer » touché pendant l'attente : le Prologue est déjà lancé, mais les téléchargements de fond ci-dessous restent à faire */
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
    /* joueur qui revient : l'accueil est construit dès que ses programmes de rendu sont prêts (3,5 s au plus), pendant que ses fichiers se téléchargent */
    const ecran = chauffe(3500, 14, 14, null).then(lance);
    const total = allUrls.length;
    let loaded = 0;

    // Préchargement parallèle par lots de 6 pour ne pas saturer le navigateur
    const concurrency = 6;
    let cursor = 0;
    async function worker() {
      while (cursor < total && !done) {
        const idx = cursor++;
        const url = allUrls[idx];
        await fetchQuiet(url);
        loaded++;
        const ratio = loaded / total;
        const pct = 15 + ratio * 72;
        const stepLabel = isFresh ? (ratio < 0.2 ? 'Éveil de tes dragons 3D…' : ratio < 0.5 ? 'Chargement des textures haute définition…' : 'Construction de la Citadelle 3D…') :
          ratio < 0.30 ? 'Chargement des textures haute définition…' :
          ratio < 0.72 ? 'Construction de la Citadelle 3D…' :
                         'Éveil de tes dragons 3D…';
        setProgress(pct, stepLabel);
      }
    }

    const workers = [];
    for (let i = 0; i < concurrency; i++) workers.push(worker());
    await Promise.all(workers);
    await ecran;
    if (done) return;

    // Attend que tous les bâtiments 3D du QG soient parsés & montés (max 3 s) pour éviter tout pop-in / freeze après le rideau
    setProgress(88, 'Assemblage de la Citadelle 3D…');
    try {
      if (window.QG3D && QG3D.whenReady) {
        await Promise.race([QG3D.whenReady(), new Promise(r => setTimeout(r, 3000))]);
      }
    } catch (e) { }
    if (done) return;

    // Précharge les dragons dans Creat + le coffre 3D AAA
    setProgress(91, 'Compilation des shaders WebGL…');
    try { if (window.Creat && Creat.pre) Creat.pre(teamIds); } catch (e) { }
    try { if (window.AAA && AAA.charge) AAA.charge('coffre', () => {}); } catch (e) { }

    // Laisse 6 frames WebGL s'exécuter pour chauffer les shaders avant d'ouvrir le rideau
    for (let f = 0; f < 6; f++) {
      await new Promise(r => requestAnimationFrame(r));
      setProgress(92 + f * 1.3, 'Finalisation du rendu 3D…');
    }
    finish();
  }

  window.Preloader = { run, finish, setProgress, premier };
})();
