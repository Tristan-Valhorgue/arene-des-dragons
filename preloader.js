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
  ].map(id => `models/qg_uhq/${id}.glb?v=201`);

  let done = false;
  let curPct = 8;

  function setProgress(pct, label) {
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
    const tipEl = document.getElementById('ad-boot-tip');
    if (tipEl) tipEl.textContent = TIPS[Math.floor(Math.random() * TIPS.length)];

    // Bouton "Passer" discret après 4 s + sécurité absolue à 9 s (jamais bloqué !)
    const skipBtn = document.getElementById('ad-boot-skip');
    if (skipBtn) skipBtn.onclick = finish;
    setTimeout(() => { if (!done && skipBtn) skipBtn.style.opacity = '1'; }, 4000);
    setTimeout(() => { if (!done) finish(); }, 9500);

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
    const allUrls = isFresh ? ['models/ennemis_aaa/dj_abysmalis.glb'].concat(dragonGlbs, PBR_TEX, QG_GLBS) : PBR_TEX.concat(QG_GLBS, dragonGlbs);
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
        if (isFresh && idx === 0) { try { _("b3One(R.find(x=>x.id==='dj_abysmalis'))"); } catch (e) { } }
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

  window.Preloader = { run, finish, setProgress };
})();
