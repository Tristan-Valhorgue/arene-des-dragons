/* Arène des Dragons — Guilde & Raid Coop 3D (Phase 1 Auto 10 dragons sur grand plateau 3D -> Phase 2 Manuel avec les survivants).
   Fichier autonome : sans lui, index.html fonctionne normalement.
   Les guildes sont gardées sur le serveur du jeu (routes /api/guilde…), liées au COMPTE (window.Compte : enLigne, appel).
   Il faut être connecté à son compte en ligne pour être dans une guilde. Rien de la guilde n'est gardé dans la partie :
   seulement la progression des missions et l'équipe de raid choisie (SV.guildM). */
(function () {
  'use strict';
  let EV = null;
  const _ = c => EV(c);

  const CSS = `
.gld-pg{padding:10px 14px 28px;max-width:960px;margin:0 auto;color:#f5f0ff}
.gld-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 12px}
.gld-hero{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;background:linear-gradient(135deg,rgba(44,30,82,.85),rgba(18,13,36,.92));border:1.5px solid rgba(255,209,102,.38);margin-bottom:12px;flex-wrap:wrap}
.gld-crest{width:52px;height:52px;border-radius:14px;background:linear-gradient(145deg,#ffd166,#b86b14);color:#1b102c;font:900 18px/52px Inter,sans-serif;text-align:center;flex:none;box-shadow:0 4px 16px rgba(255,179,71,.35)}
.gld-hero h2{margin:0;font-size:18px;color:#fff6dc}.gld-hero p{margin:3px 0 0;font-size:12px;color:rgba(235,228,255,.78)}
.gld-hero .gld-hx{flex:1 1 200px;min-width:0}
.gld-code{font:900 15px/1 ui-monospace,Consolas,monospace;letter-spacing:.12em;color:#ffd166}
.gld-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-bottom:12px}
.gld-card{padding:12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12)}
.gld-card h3{margin:0 0 6px;font-size:14.5px;color:#ffd166}
.gld-card p{margin:0 0 8px;font-size:12.5px;color:rgba(235,228,255,.82)}
.gld-inp{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(10,6,22,.7);color:#fff;font:600 13px Inter,sans-serif;margin-bottom:8px}
.gld-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:11px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);margin-bottom:6px}
.gld-row.on{border-color:#ffd166;background:rgba(255,209,102,.12)}
.gld-row b{font-size:13px}.gld-row small{display:block;font-size:11px;color:rgba(230,222,255,.7)}
.gld-row .gld-act{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.gld-warn{padding:8px 12px;border-radius:11px;background:rgba(255,90,95,.14);border:1px solid rgba(255,90,95,.45);font-size:12.5px;margin:0 0 10px}
.gld-info{padding:8px 12px;border-radius:11px;background:rgba(110,180,255,.10);border:1px solid rgba(110,180,255,.35);font-size:12.5px;margin:0 0 10px}
.gld-mbar{height:7px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden;margin:5px 0}
.gld-mbar i{display:block;height:100%;background:linear-gradient(90deg,#ffd166,#7cf2a3)}
.gld-bosses{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;margin-bottom:10px}
.gld-bcard{padding:10px;border-radius:13px;border:1.5px solid rgba(255,255,255,.14);background:rgba(20,14,38,.72);cursor:pointer;text-align:left;color:#fff}
.gld-bcard.on{border-color:#ffd166;background:rgba(255,209,102,.14)}
.gld-bcard b{display:block;font-size:13.5px;color:#ffd166}.gld-bcard small{display:block;font-size:11px;color:rgba(235,228,255,.78);margin-top:2px}
/* HUD du Raid Auto 3D */
.raid-hud{position:fixed;inset:0;pointer-events:none;z-index:8;font-family:Inter,system-ui,sans-serif}
.raid-top{position:fixed;top:calc(6px + var(--st,0px));left:calc(8px + var(--sl,0px));right:calc(8px + var(--sr,0px));display:flex;align-items:center;justify-content:space-between;gap:8px;pointer-events:auto}
.raid-pill{padding:5px 12px;border-radius:99px;background:rgba(12,8,26,.82);border:1.5px solid rgba(255,209,102,.5);color:#fff6dc;font:800 12px/1.2 Inter,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.5)}
.raid-pill small{color:#7cf2a3;font-weight:700;margin-left:6px}
.raid-tools{display:flex;gap:6px}
.raid-bot{position:fixed;left:calc(8px + var(--sl,0px));right:calc(8px + var(--sr,0px));bottom:calc(8px + var(--sb,0px));display:flex;align-items:flex-end;justify-content:space-between;gap:8px;pointer-events:none}
.raid-team{display:flex;gap:5px;flex-wrap:wrap;pointer-events:auto}
.raid-u{width:64px;padding:4px 5px;border-radius:10px;background:rgba(12,8,26,.82);border:1px solid rgba(110,180,255,.45);color:#fff;font-size:10px;text-align:center}
.raid-u.ally{border-color:rgba(124,242,163,.45)}
.raid-u.ko{opacity:.42;filter:grayscale(1);border-color:rgba(255,90,95,.4)}
.raid-u b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10px}
.raid-u i{display:block;height:4px;border-radius:99px;background:rgba(255,255,255,.16);overflow:hidden;margin-top:3px}
.raid-u i em{display:block;height:100%;background:#5eead4}
.raid-u.ko i em{background:#ff5a5f}
.raid-log{max-width:260px;padding:6px 10px;border-radius:10px;background:rgba(12,8,26,.78);border:1px solid rgba(255,255,255,.14);font-size:11px;color:#efe9ff;line-height:1.3}
`;

  /* ---------- raids ---------- */
  const RAIDS = [
    { id: 'r_volcan', name: 'Bastion du Magma', sub: 'Vagues de cendres · Boss Géant Kaldera', env: 'volcan', lvOff: -1,
      waves: [['orque', 'gobelin', 'hyene', 'bandit', 'orque'], ['troll', 'berserker', 'forban', 'sorciere']],
      boss: 'pyroclaste', bossName: 'Colosse du Magma', gh: 5.0, rew: { gold: 900, pearl: 25, medal: 30, steel: 28, tier: 2 } },
    { id: 'r_abysse', name: 'Citadelle des Abysses', sub: 'Garde abyssale · Boss Géant Léviathan', env: 'plage', lvOff: 1,
      waves: [['forban', 'harpon', 'crocodile', 'forban', 'corbeau'], ['givreux', 'troll', 'harpon', 'mage']],
      boss: 'maelstrom', bossName: 'Souverain des Abysses', gh: 5.5, rew: { gold: 1300, pearl: 38, medal: 45, steel: 40, tier: 3 } },
    { id: 'r_neant', name: 'Trône du Néant', sub: 'Légion d’ombres · Boss Géant Nihil', env: 'nuit', lvOff: 3,
      waves: [['squelette', 'assassin', 'chauvesouris', 'mage', 'squelette'], ['chevalier', 'sentinelle', 'necro', 'panthere']],
      boss: 'nihil', bossName: 'Seigneur du Néant', gh: 6.2, rew: { gold: 1900, pearl: 55, medal: 70, steel: 55, tier: 3 } }
  ];

  const MISSIONS = [
    { id: 'm1', t: 'Lancer 1 Raid coop avec un allié', goal: 1, rew: { gold: 600, pearl: 15 } },
    { id: 'm2', t: 'Vaincre 1 Boss de Raid en phase manuelle', goal: 1, rew: { gold: 1200, pearl: 30, gems: 30 } },
    { id: 'm3', t: 'Terrasser 10 ennemis sur le plateau 3D', goal: 10, rew: { steel: 45, medal: 25 } }
  ];

  /* Allié de secours quand aucun autre membre n'a prêté d'équipe : ce n'est PAS un joueur (dit à l'écran). */
  const MERCENAIRE = { nom: 'Mercenaire', ids: ['brasero', 'givrelame', 'sylve', 'rocaille', 'fulgur'], s: 2 };
  const RECHARGE = 30000;   // jamais plus d'un chargement de la guilde toutes les 30 s (hors bouton « Rafraîchir » et actions)

  /* srv : la guilde telle que le serveur l'a renvoyée (en mémoire seulement, jamais dans la sauvegarde).
     v : undefined = jamais chargée, sinon la « vue de guilde » ({guilde:null} ou {guilde, moi, membres}). */
  const st = {
    tab: 'raid', raidIdx: 0, allyNom: '', note: '', noteBad: 0, active: false, raid: null,
    srv: { v: undefined, t: 0, busy: 0, err: '', qui: '' },
    f: {}, pend: 0, conf: { kick: '', leave: 0 }, envoye: '', rate: '', pret: 0, pretMsg: '', act: 0
  };

  /* ---------- sauvegarde : seulement les missions et l'équipe de raid ---------- */
  function ensureSave() {
    const SV = _('SV');
    if (SV.guild) {   // ancienne guilde de démonstration (membres inventés) : retirée, la progression des missions est gardée
      const m = (SV.guild.m && typeof SV.guild.m === 'object') ? SV.guild.m : {};
      SV.guildM = { m1: m.m1 | 0, m2: m.m2 | 0, m3: m.m3 | 0, cl: Object.assign({}, m.cl || {}), t: [] };
      SV.guild = null;
      st.note = 'Ton ancienne guilde n’était qu’une démonstration : ses membres n’étaient pas de vrais joueurs. Elle a été retirée, ta progression des missions est gardée. Crée une vraie guilde ou rejoins celle d’un ami avec son code.';
      st.noteBad = 0;
      try { _('save')() } catch (e) { }
    }
    if (!SV.guildM || typeof SV.guildM !== 'object') SV.guildM = { m1: 0, m2: 0, m3: 0, cl: {}, t: [] };
    const gm = SV.guildM;
    if (!gm.cl || typeof gm.cl !== 'object') gm.cl = {};
    if (!Array.isArray(gm.t)) gm.t = [];
    return gm;
  }
  const dansGuilde = () => !!(st.srv.v && st.srv.v.guilde);

  function prog(k, n = 1) {
    if (!dansGuilde()) return;   // les missions ne comptent que dans une vraie guilde
    const gm = ensureSave();
    gm[k] = (gm[k] || 0) + n;
  }

  function validIds(ids) {
    const byId = _('byId');
    return (ids || []).filter(id => !!byId(id));
  }

  /* ---------- liaison avec le compte et le serveur ---------- */
  const C = () => window.Compte || null;
  const aLApi = () => { const c = C(); return !!(c && typeof c.appel === 'function' && typeof c.enLigne === 'function') };
  const enLigne = () => { try { return aLApi() && !!C().enLigne() } catch (e) { return false } };
  const monNom = () => { try { const s = C() && C().session(); return s ? s.nom : '' } catch (e) { return '' } };
  const memeNom = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();

  const MSG = {
    reseau: 'Serveur injoignable : vérifie ta connexion et réessaie.',
    hors: 'Il faut être connecté à ton compte en ligne.',
    session: 'Session expirée : reconnecte-toi.',
    trop_de_requetes: 'Trop de requêtes : patiente un peu.'
  };
  function msgDe(er) {
    if (!er) return 'Échec inattendu : réessaie.';
    if (MSG[er.code]) return MSG[er.code];
    if (er.msg) return er.msg;   // message du serveur, pour le joueur (fiche, 1.6)
    if (er.st >= 500) return 'Le serveur a un souci : réessaie dans un moment.';
    return 'Échec inattendu : réessaie.';
  }
  const injoignable = er => !!er && (er.code === 'reseau' || er.code === 'hors' || er.st >= 500 || er.st === 429);

  /* redessine l'écran Guilde quand une réponse arrive, sans gêner le joueur (raid, saisie en cours) */
  function redessiner() {
    let S; try { S = _('S') } catch (e) { return }
    if (!S || S.screen !== 'guilde' || st.active) return;
    const a = document.activeElement;
    if (a && a.classList && a.classList.contains('gld-inp')) { st.pend = 1; return }
    st.pend = 0; _('render')();
  }

  /* garde la vue renvoyée par le serveur ; change d'utilisateur = on oublie tout */
  function garder(d) {
    if (!d || typeof d !== 'object' || !('guilde' in d)) return;
    st.srv.v = d; st.srv.t = Date.now(); st.srv.err = '';
    if (!d.guilde) { st.envoye = ''; st.allyNom = '' }
  }
  function verifierQui() {
    const n = monNom().toLowerCase();
    if (st.srv.qui !== n) { st.srv = { v: undefined, t: 0, busy: 0, err: '', qui: n }; st.envoye = ''; st.rate = ''; st.allyNom = ''; st.conf = { kick: '', leave: 0 } }
  }

  function charger(force) {
    if (!enLigne() || st.srv.busy) return;
    if (!force && st.srv.t && Date.now() - st.srv.t < RECHARGE) return;
    const qui = st.srv.qui;
    st.srv.busy = 1; st.srv.t = Date.now();   // t posé dès le départ : une erreur ne relance pas en boucle
    C().appel('GET', '/api/guilde').then(d => {
      if (st.srv.qui !== qui) return;
      garder(d);
      if (dansGuilde()) preter(false);
    }, er => {
      if (st.srv.qui !== qui) return;
      if (er && er.st === 401) st.srv.err = 'session';
      else if (er && (er.st === 404 || er.st === 405)) st.srv.err = 'absent';   // serveur sans les routes de guilde
      else st.srv.err = injoignable(er) ? 'injoignable' : (er && er.code) || 'injoignable';
    }).then(() => { if (st.srv.qui === qui) st.srv.busy = 0; redessiner() });
  }

  /* action sur la guilde : la réponse du serveur EST la nouvelle vue */
  function agir(meth, chemin, corps, ok) {
    if (st.act) return;
    if (!enLigne()) { st.note = MSG.hors; st.noteBad = 1; return _('render')() }
    st.act = 1; _('render')();
    const qui = st.srv.qui;
    C().appel(meth, chemin, corps).then(d => {
      if (st.srv.qui !== qui) return;
      garder(d);
      st.note = typeof ok === 'function' ? ok(d) : ok; st.noteBad = 0;
      if (dansGuilde()) preter(false);
    }, er => {
      if (st.srv.qui !== qui) return;
      if (er && er.st === 401) st.srv.err = 'session';
      if (er && er.code === 'pas_de_guilde') { st.srv.t = 0; charger(true) }
      if (er && (er.st === 404 || er.st === 405) && !er.msg) st.srv.err = 'absent';
      st.note = msgDe(er); st.noteBad = 1;
    }).then(() => { st.act = 0; try { _('sfx')('ui') } catch (e) { } redessiner() });
  }

  /* ---------- équipe prêtée à la guilde (5 dragons, forme {id,l,s,g?} comme le classement) ---------- */
  function idsPret() {
    const SV = _('SV'), pOwn = _('pOwn'), gm = ensureSave();
    const ids = [];
    gm.t.concat(SV.team || []).forEach(id => { if (SV.owned[id] && ids.indexOf(id) < 0 && ids.length < 5) ids.push(id) });
    if (ids.length < 5) Object.keys(SV.owned).filter(id => ids.indexOf(id) < 0 && !!_('byId')(id)).sort((a, b) => pOwn(b) - pOwn(a)).forEach(id => { if (ids.length < 5) ids.push(id) });
    return ids.length === 5 ? ids : null;
  }
  function specsPret(ids) {
    const r1 = x => Math.round((+x || 0) * 10) / 10;
    return _('tspec')(ids).map(s => {
      const o = { id: s.id, l: s.l | 0, s: s.s | 0 }, g = s.g || {};
      const gg = { atk: r1(g.atk), hp: r1(g.hp), spd: r1(g.spd), def: r1(g.def) };
      if (gg.atk || gg.hp || gg.spd || gg.def) o.g = gg;
      return o;
    });
  }
  function niveauCompte() {
    try { const n = C().niveau(_('SV').cx).n; return n >= 1 && n <= 100 ? n : null } catch (e) { return null }
  }
  /* envoie l'équipe si elle a changé depuis le dernier envoi (ou toujours si force) */
  function preter(force) {
    if (!enLigne() || !dansGuilde() || st.pret) return;
    const ids = idsPret();
    if (!ids) { st.pretMsg = 'Il te faut 5 dragons pour prêter une équipe à ta guilde.'; return }
    const corps = { equipe: specsPret(ids), niveau: niveauCompte() }, txt = JSON.stringify(corps);
    if (!force && (txt === st.envoye || txt === st.rate)) return;   // rate : déjà refusé / échoué, pas de nouvel essai en boucle
    const qui = st.srv.qui;
    st.pret = 1;
    C().appel('PUT', '/api/guilde/equipe', corps).then(d => {
      if (st.srv.qui !== qui) return;
      st.envoye = txt; st.rate = ''; st.pretMsg = ''; garder(d);
    }, er => {
      if (st.srv.qui !== qui) return;
      st.rate = txt;
      if (er && er.st === 401) st.srv.err = 'session';
      else if (er && er.code === 'pas_de_guilde') { st.srv.t = 0; setTimeout(() => charger(true), 0) }
      st.pretMsg = 'Équipe non prêtée : ' + msgDe(er);
    }).then(() => { st.pret = 0; redessiner() });
  }

  let tPret = 0;
  function preterBientot() {
    clearTimeout(tPret);
    tPret = setTimeout(() => { tPret = 0; if (!st.active) preter(false) }, 1500);
  }

  /* membres de la guilde (soi compris) et alliés possibles (les autres, avec une équipe prêtée) */
  function membres() { const v = st.srv.v; return (v && v.guilde && Array.isArray(v.membres)) ? v.membres : [] }
  function moi() { const v = st.srv.v; return (v && v.moi) || { nom: monNom(), role: 'membre' } }
  function allies() {
    const me = moi().nom;
    return membres().filter(m => !memeNom(m.nom, me) && Array.isArray(m.equipe) && m.equipe.length);
  }
  function allieChoisi() {
    const l = allies();
    return l.find(m => memeNom(m.nom, st.allyNom)) || l[0] || null;
  }

  /* ---------- PHASE 1 : GRAND PLATEAU 3D AUTO-BATTLE (10 DRAGONS ALLIÉS) ---------- */
  function startRaidAuto() {
    const SV = _('SV'), gm = ensureSave(); if (!dansGuilde()) return;
    const raidDef = RAIDS[st.raidIdx] || RAIDS[0];
    const ally = allieChoisi();
    const myIds = gm.t.filter(id => SV.owned[id]).slice(0, 5);
    if (!myIds.length) { st.note = 'Choisis au moins 1 dragon pour le Raid.'; st.noteBad = 1; _('render')(); return; }
    const byId = _('byId');
    const lv = Math.max(4, Math.round(myIds.reduce((a, id) => a + SV.owned[id].l, 0) / myIds.length) + raidDef.lvOff);
    // allié réel : SES dragons, SES niveaux et étoiles (envoyés par son jeu) ; sinon le mercenaire (pas un joueur)
    const allySpecs = ally
      ? ally.equipe.filter(s => s && byId(s.id)).slice(0, 5).map(s => ({ id: s.id, l: Math.max(1, s.l | 0), s: Math.max(0, s.s | 0) }))
      : validIds(MERCENAIRE.ids).slice(0, 5).map(id => ({ id, l: lv, s: MERCENAIRE.s }));

    preter(false);   // l'équipe prêtée suit le choix du joueur (envoi en fond, ne bloque pas le raid)
    if (ally) prog('m1', 1);   // la mission « raid avec un allié » ne compte pas avec le mercenaire
    _('save')();

    const statMul = _('statMul'), buildModel = _('buildModel'), T3 = _('T3'), V = _('V');
    const mkUnit = (id, side, idx, owner, spec) => {
      const c = byId(id);
      const o = owner === 'me' ? SV.owned[id] : spec ? { l: spec.l, s: spec.s } : { l: lv, s: 2 };
      const mul = statMul(c, o.l, o.s);
      const maxHp = Math.round(c.hp * mul * (side === 0 ? 1.15 : 0.72));
      const atk = Math.round(c.atk * mul * (side === 0 ? 1.05 : 0.62));
      return { id, tpl: c, side, idx, owner, lv: o.l, s: o.s, hp: maxHp, max: maxHp, atk, cd: 0.4 + Math.random() * 0.9, dead: false, m: null, home: new THREE.Vector3(), en: 0 };
    };

    const myUnits = myIds.map((id, i) => mkUnit(id, 0, i, 'me'));
    const allyUnits = allySpecs.map((spec, i) => mkUnit(spec.id, 0, i + 5, 'ally', spec));
    const enemyIds = raidDef.waves[0].concat(raidDef.waves[1]);
    const foeUnits = enemyIds.map((id, i) => mkUnit(id, 1, i, 'foe'));

    st.raid = {
      def: raidDef,
      allyName: ally ? ally.nom : 'Mercenaire (pas un joueur)',
      mercenaire: !ally,
      lv,
      speed: 1,
      myUnits,
      allyUnits,
      allies: myUnits.concat(allyUnits),
      foes: foeUnits,
      projs: [],
      log: `Phase 1 Auto : ${myUnits.length + allyUnits.length} dragons chargent ${raidDef.name} !`,
      done: false,
      timer: 0
    };
    st.active = true;

    if (V) {
      _('viewClear')(raidDef.env);
      const view = T3.view;
      // Grand plateau de combat 3D : dalle centrale + piliers runiques + bordures
      const rk = _('rockMaps')();
      const plat = new THREE.Mesh(
        new THREE.BoxGeometry(34, 0.7, 20),
        new THREE.MeshStandardMaterial({ color: '#4c4558', map: rk.col, normalMap: rk.nrm, roughness: 0.85 })
      );
      plat.position.set(0, -0.35, 0); plat.receiveShadow = true; view.add(plat);
      const lineM = new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.35 });
      const midLine = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 18), lineM);
      midLine.rotation.x = -Math.PI / 2; midLine.position.set(0, 0.03, 0); view.add(midLine);

      // Placement des 10 dragons alliés sur 2 rangées à gauche (x = -6.5 et -11.5)
      st.raid.allies.forEach((u, i) => {
        const row = u.owner === 'me' ? 0 : 1, col = u.owner === 'me' ? i : i - myUnits.length;
        const x = row === 0 ? -6.2 : -11.4, z = (col - 2) * 3.2;
        const m = buildModel(u.tpl.look, 0, 0.82);
        m.base.visible = false;
        m.outer.position.set(x, 0, z);
        m.outer.rotation.y = Math.PI / 2;
        view.add(m.outer);
        u.m = m; u.home.set(x, 0, z);
      });

      // Placement des défenseurs ennemis sur 2 rangées à droite (x = +6.5 et +11.5)
      st.raid.foes.forEach((u, i) => {
        const row = i < 5 ? 0 : 1, col = i % 5;
        const x = row === 0 ? 6.4 : 11.4, z = (col - 2) * 3.2;
        const m = buildModel(u.tpl.look, 1, 0.82);
        m.base.visible = false;
        m.outer.position.set(x, 0, z);
        m.outer.rotation.y = -Math.PI / 2;
        view.add(m.outer);
        u.m = m; u.home.set(x, 0, z);
      });

      const c = T3.camera;
      c.fov = 48; c.clearViewOffset(); c.updateProjectionMatrix();
    }

    _('render')();
  }

  function spawnProj(from, to, col) {
    const T3 = _('T3'), V = _('V');
    if (!V || !st.raid) return;
    const sp = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 10),
      new THREE.MeshBasicMaterial({ toneMapped: false, color: col })
    );
    sp.position.copy(from).add(new THREE.Vector3(0, 1.3, 0));
    T3.view.add(sp);
    st.raid.projs.push({ m: sp, a: sp.position.clone(), b: to.clone().add(new THREE.Vector3(0, 1.2, 0)), p: 0, col });
  }

  function frame(t, dt) {
    const R = st.raid;
    if (!st.active || !R) return;
    const T3 = _('T3'), c = T3.camera, V = _('V');
    const step = Math.min(0.08, (dt / 1000) * R.speed);
    R.timer += step;

    if (V) {
      _('stepFx')(t, dt);
      const ang = Math.sin(t * 0.18) * 0.18;
      c.position.set(Math.sin(ang) * 26, 15.5, Math.cos(ang) * 25 + 2);
      c.lookAt(0, 1.2, 0);
      R.allies.concat(R.foes).forEach((u, i) => {
        if (!u.m) return;
        if (u.dead) {
          u.m.outer.position.y = Math.max(-1.6, u.m.outer.position.y - step * 2.5);
          u.m.outer.rotation.z = Math.min(Math.PI / 2, u.m.outer.rotation.z + step * 3.2);
          return;
        }
        _('idleAnim')(u.m, t + i * 0.7, c.position);
        u.m.outer.position.lerp(u.home, Math.min(1, step * 6));
      });
      // Projectiles 3D
      for (let i = R.projs.length - 1; i >= 0; i--) {
        const pr = R.projs[i];
        pr.p += step * 2.8;
        pr.m.position.lerpVectors(pr.a, pr.b, Math.min(1, pr.p));
        pr.m.position.y += Math.sin(Math.min(1, pr.p) * Math.PI) * 1.4;
        if (pr.p >= 1) {
          _('burstAt')(pr.b, pr.col, 8, 1);
          T3.view.remove(pr.m);
          R.projs.splice(i, 1);
        }
      }
      _('draw')(c);
    }

    if (R.done) return;

    const aliveA = R.allies.filter(u => !u.dead);
    const aliveF = R.foes.filter(u => !u.dead);
    const aliveMe = R.myUnits.filter(u => !u.dead);

    if (!aliveF.length || !aliveMe.length) {
      R.done = true;
      setTimeout(() => launchManualPhase(), 900);
      return;
    }

    const ELS = _('ELS');
    let dirty = false;
    aliveA.concat(aliveF).forEach(u => {
      u.cd -= step;
      if (u.cd > 0) return;
      u.cd = 0.75 + Math.random() * 0.65;
      const pool = u.side === 0 ? aliveF.filter(x => !x.dead) : aliveA.filter(x => !x.dead);
      if (!pool.length) return;
      const tgt = pool[Math.random() * pool.length | 0];
      const dmg = Math.max(12, Math.round(u.atk * (0.82 + Math.random() * 0.36)));
      // Empêche le wipe total de ton dernier dragon pour permettre de jouer le Boss en manuel (à 15% PV mini)
      if (tgt.owner === 'me' && R.myUnits.filter(x => !x.dead).length === 1 && tgt.hp - dmg <= 0) {
        tgt.hp = Math.max(1, Math.round(tgt.max * 0.15));
      } else {
        tgt.hp = Math.max(0, tgt.hp - dmg);
      }
      u.en = Math.min(100, u.en + 18);
      if (u.m) u.m.outer.position.x += (u.side === 0 ? 1.4 : -1.4);
      spawnProj(u.home, tgt.home, (ELS[u.tpl.el] && ELS[u.tpl.el].c) || '#ffd166');
      if (tgt.hp <= 0 && !tgt.dead) {
        tgt.dead = true;
        if (tgt.side === 1) { prog('m3', 1); R.log = `${u.tpl.name} terrasse ${tgt.tpl.name} !` }
        else R.log = `${tgt.tpl.name} est K.O. !`;
        dirty = true;
      }
    });

    if (dirty || Math.floor(R.timer * 3) !== Math.floor((R.timer - step) * 3)) updateHud();
  }

  function updateHud() {
    const R = st.raid; if (!R) return;
    const el = document.getElementById('raid-live'); if (!el) return;
    const aliveA = R.allies.filter(u => !u.dead).length;
    const aliveF = R.foes.filter(u => !u.dead).length;
    el.innerHTML = raidHudInner(R, aliveA, aliveF);
  }

  function raidHudInner(R, aliveA, aliveF) {
    const esc = _('esc');
    const card = u => `<div class="raid-u${u.owner === 'ally' ? ' ally' : ''}${u.dead ? ' ko' : ''}"><b>${u.tpl.name}</b><i><em style="width:${Math.round(u.hp / u.max * 100)}%"></em></i></div>`;
    return `<div class="raid-top">
      <div class="raid-pill">RAID AUTO · ${R.def.name} <small>${aliveA}/${R.allies.length} alliés · ${aliveF} ennemis · allié : ${esc(R.allyName)}</small></div>
      <div class="raid-tools">
        <button class="btn ghost" data-x="gld:spd">×${R.speed}</button>
        <button class="btn" data-x="gld:skip">Phase Boss →</button>
        <button class="btn ghost" data-x="gld:abort">Quitter</button>
      </div>
    </div>
    <div class="raid-bot">
      <div class="raid-team">${R.myUnits.map(card).join('')}</div>
      <div class="raid-log">${R.log}</div>
    </div>`;
  }

  /* ---------- PHASE 2 : PASSAGE AU COMBAT MANUEL AVEC LES DRAGONS SURVIVANTS ---------- */
  function launchManualPhase() {
    const R = st.raid; if (!R) return;
    st.active = false;
    const tspec = _('tspec'), beginBattle = _('beginBattle'), esc = _('esc');
    const survivors = R.myUnits.filter(u => !u.dead);
    const ids = survivors.length ? survivors.map(u => u.id) : [R.myUnits[0].id];
    const hpMap = {}; const enMap = {};
    survivors.forEach(u => { hpMap[u.id] = Math.max(0.12, u.hp / u.max); enMap[u.id] = Math.min(100, u.en) });
    if (!survivors.length) { hpMap[ids[0]] = 0.2; enMap[ids[0]] = 50; }

    const allySurv = R.allyUnits.filter(u => !u.dead).length;
    const bossWave = [{ id: R.def.boss, l: R.lv + 1, giant: true, gh: Math.max(3.2, R.def.gh - allySurv * 0.22), k: 99 }];
    const playerSpecs = tspec(ids).map(x => Object.assign(x, { hp0: hpMap[x.id] || 1, en0: enMap[x.id] || 0 }));

    st.raid = null;
    beginBattle('solo', [playerSpecs, bossWave], R.def.env, ['Toi (survivants)', R.def.bossName], {
      kind: 'raid',
      waves: [bossWave],
      wave: 0,
      stage: 0,
      xd: { def: R.def, allySurv, mySurv: ids.length, allyName: R.allyName }
    });
    const G = _('G');
    G.log = [`<b>Phase 2 Manuelle — ${R.def.bossName}</b> (${ids.length}/5 survivants · soutien de ${esc(R.allyName)} : ${allySurv} dragons).`];
    if (_('V')) {
      const g = G;
      setTimeout(() => { if (_('G') === g) _('banner')('PHASE MANUELLE', 1, `${R.def.bossName} · ${ids.length} survivants`) }, 450);
    }
    _('render')();
  }

  function fin(win) {
    const G = _('G'), SV = _('SV'), def = G.xd.def;
    if (win) {
      prog('m2', 1);
      const rw = { gold: def.rew.gold, pearl: def.rew.pearl, medal: def.rew.medal, steel: def.rew.steel, gear: _('rollGear')(def.rew.tier, [11, 10]) };
      SV.gold += rw.gold; SV.pearl += rw.pearl; SV.medal = (SV.medal | 0) + rw.medal; SV.steel += rw.steel;
      G.rew = rw;
    } else {
      G.rew = { lost: true };
    }
    _('save')();
  }

  function finBox() {
    const G = _('G'), r = G.rew || {};
    if (r.lost) {
      return `<div class="endbox t1"><h2>Raid échoué</h2><p>Le Boss de Raid a repoussé vos dragons survivants. Renforce ton équipe ou choisis un autre allié de guilde.</p><div class="rowb"><button class="btn big" data-go="guilde">Retour Guilde</button><button class="btn ghost" data-go="home">QG</button></div></div>`;
    }
    return `<div class="endbox t0"><h2>Boss de Raid vaincu !</h2><p class="story">Victoire coopérative pour la guilde ! Le butin est partagé.</p>
      <div class="loot">${_('curLt')(r.gold, '', 'or')}${_('curLt')(r.pearl, 'pe', 'perles', .1)}${_('curLt')(r.medal, 'md', 'médailles', .15)}${_('curLt')(r.steel, 'st', 'acier', .2)}${_('gearLt')(r.gear, .3)}</div>
      <div class="rowb"><button class="btn big" data-go="guilde">Guilde & Raid</button><button class="btn ghost" data-go="home">QG</button></div></div>`;
  }

  /* ---------- VUE GUILDE ---------- */
  const jjmm = sec => { try { const d = new Date((+sec || 0) * 1000); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) } catch (e) { return '?' } };
  function equipeTxt(eq) {
    const byId = _('byId'), esc = _('esc');
    if (!Array.isArray(eq) || !eq.length) return 'n’a pas encore prêté d’équipe';
    return eq.map(s => { const c = s && byId(s.id); return c ? `${esc(c.name)} niv. ${s.l | 0} ${s.s | 0}★` : 'dragon inconnu (mets le jeu à jour)' }).join(' · ');
  }

  function vue() {
    if (st.active && st.raid) {
      const R = st.raid;
      return `<div class="raid-hud" id="raid-live">${raidHudInner(R, R.allies.filter(u => !u.dead).length, R.foes.filter(u => !u.dead).length)}</div>`;
    }

    const SV = _('SV'), nav = _('nav'), esc = _('esc'), pic = _('pic'), byId = _('byId'), pOwn = _('pOwn');
    const gm = ensureSave();
    verifierQui();
    const note = st.note ? `<p class="toast"${st.noteBad ? ' style="background:rgba(255,90,95,.22)"' : ''}>${esc(st.note)}</p>` : '';
    st.note = ''; st.noteBad = 0;
    const val = id => esc(st.f[id] || '');
    const page = h => nav('Guilde') + `<main class="gld-pg">${note}${h}</main>`;

    /* 1. pas connecté au compte en ligne (ou jeu sans les guildes en ligne) */
    if (!enLigne()) {
      if (C() && !aLApi()) return page(`<div class="gld-card"><h3>Guildes en ligne</h3><p>Les guildes en ligne demandent une version plus récente du jeu : recharge la page.</p></div>`);
      const sesOk = !!monNom();
      const exp = st.srv.err === 'session' ? '<p class="gld-warn">Session expirée : reconnecte-toi.</p>' : '';
      return page(`${exp}<div class="gld-card"><h3>Guildes en ligne</h3>
        <p>Les guildes se jouent en ligne : connecte-toi à ton compte pour créer une guilde ou rejoindre celle d’un ami.</p>
        ${sesOk ? '<p>Ton compte n’est pas encore relié au serveur sur cet appareil : ouvre l’écran du compte et retape ton mot de passe.</p>' : ''}
        <div class="rowb l"><button class="btn big" data-go="compte">${sesOk ? 'Mon compte' : 'Se connecter'}</button></div></div>`);
    }

    charger(false);   // à l'ouverture de l'écran (au plus une fois toutes les 30 s)
    const v = st.srv.v, err = st.srv.err;

    /* 2-4. chargement, serveur pas à jour, serveur injoignable */
    if (v === undefined) {
      if (err === 'absent') return page(`<div class="gld-card"><h3>Guildes en ligne</h3><p>Les guildes en ligne arrivent bientôt sur le serveur.</p></div>`);
      if (err) return page(`<p class="gld-warn">${err === 'session' ? 'Session expirée : reconnecte-toi.' : 'Serveur injoignable : impossible de charger ta guilde.'}</p>
        <div class="rowb l"><button class="btn" data-x="gld:refresh"${st.srv.busy ? ' disabled' : ''}>Réessayer</button></div>`);
      return page(`<div class="gld-card"><p>Chargement de ta guilde…</p></div>`);
    }
    if (v.guilde) preterBientot();   // équipe changée depuis le dernier envoi : partira dans 1,5 s (un seul envoi pour plusieurs clics)
    const bandeau = err ? `<p class="gld-warn">Serveur injoignable : la liste n’est peut-être pas à jour.</p>` : '';
    const occ = st.act ? ' disabled' : '';

    /* 6. pas de guilde : créer ou rejoindre */
    if (!v.guilde) {
      return page(`${bandeau}
        <div class="gld-grid">
          <div class="gld-card">
            <h3>Créer une Guilde</h3>
            <input id="gld-name" class="gld-inp" maxlength="20" autocomplete="off" placeholder="Nom : 3 à 20 caractères (ex : Gardiens du Feu)" value="${val('gld-name')}">
            <input id="gld-tag" class="gld-inp" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="Sigle : 2 à 4 lettres ou chiffres (ex : FEU)" value="${val('gld-tag')}">
            <button class="btn big" data-x="gld:create"${occ}>Créer ma Guilde</button>
          </div>
          <div class="gld-card">
            <h3>Rejoindre avec un code</h3>
            <p>Demande le code d’invitation (6 caractères) à un membre de la guilde.</p>
            <input id="gld-code" class="gld-inp" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code d’invitation (ex : K7MQ2X)" value="${val('gld-code')}">
            <button class="btn big" data-x="gld:joinCode"${occ}>Rejoindre</button>
          </div>
        </div>
        <p class="gld-info">Ton nom de compte (« ${esc(monNom())} ») sera visible des membres de ta guilde.</p>`);
    }

    /* 7. dans une guilde */
    const g = v.guilde, me = moi(), chef = me.role === 'chef', mb = membres();
    let body = '';

    if (st.tab === 'raid') {
      const myTeam = gm.t = gm.t.filter(id => SV.owned[id]).slice(0, 5);
      const al = allies(), ally = allieChoisi();
      if (ally) st.allyNom = ally.nom;
      const sansEquipe = mb.filter(m => !memeNom(m.nom, me.nom) && !(Array.isArray(m.equipe) && m.equipe.length));
      body = `<p class="story"><b>Raid Coop 3D :</b> engage tes 5 dragons avec les 5 dragons prêtés par un membre de ta guilde (10 dragons au total). Ils combattent d’abord <b>en auto sur un grand plateau 3D</b>, puis tu affrontes le Boss <b>en manuel avec tes dragons survivants</b> !</p>
        <h3>1. Choisis le Raid</h3>
        <div class="gld-bosses">${RAIDS.map((r, i) => `<button class="gld-bcard${st.raidIdx === i ? ' on' : ''}" data-x="gld:rb:${i}"><b>${r.name}</b><small>${r.sub}</small><small>Butin : ${r.rew.gold} or · ${r.rew.pearl} perles · ${r.rew.medal} méd.</small></button>`).join('')}</div>
        <h3>2. Choisis ton allié de guilde (5 dragons)</h3>
        ${al.length ? al.map(m => { const on = ally && memeNom(ally.nom, m.nom); return `<div class="gld-row${on ? ' on' : ''}"><div><b>${esc(m.nom)}</b><small>${m.role === 'chef' ? 'Chef' : 'Membre'}${m.niveau ? ` · Niv. de compte ${m.niveau | 0}` : ''} · ${equipeTxt(m.equipe)}</small></div><button class="btn${on ? '' : ' ghost'}" data-x="gld:ally:${esc(m.nom)}">${on ? 'Sélectionné' : 'Choisir'}</button></div>` }).join('')
          : `<div class="gld-row on"><div><b>Mercenaire — pas un joueur</b><small>Aucun autre membre n’a encore prêté d’équipe : ${validIds(MERCENAIRE.ids).map(id => byId(id).name).join(', ')} (${MERCENAIRE.s}★). La mission « raid avec un allié » ne compte pas avec lui.</small></div></div>`}
        ${sansEquipe.length ? `<p class="gld-info">Pas encore d’équipe prêtée : ${sansEquipe.map(m => esc(m.nom)).join(', ')}. Elle arrive dès qu’ils ouvrent la Guilde dans leur jeu.</p>` : ''}
        <h3>3. Tes 5 dragons pour le Raid <small>(${myTeam.length}/5)</small></h3>
        <p class="gld-info" style="margin-top:-2px">Ces dragons sont aussi l’équipe que tu prêtes aux membres de ta guilde.${st.pretMsg ? ' ' + esc(st.pretMsg) : ''}</p>
        <div class="pick">${Object.keys(SV.owned).filter(id => !!byId(id)).sort((a, b) => pOwn(b) - pOwn(a)).map(id => {
          const c = byId(id), on = myTeam.includes(id);
          return `<button class="pk${on ? ' on' : ''}" data-x="gld:pk:${id}"${!on && myTeam.length >= 5 ? ' disabled' : ''}>${pic(c)}<b>${c.name}</b><small>Niv. ${SV.owned[id].l} · ${SV.owned[id].s}★</small></button>`;
        }).join('')}</div>
        <div class="rowb"><button class="btn big" data-x="gld:goRaid"${myTeam.length ? '' : ' disabled'}>Lancer le Raid 3D (${myTeam.length + (ally ? Math.min(5, ally.equipe.length) : 5)} dragons)</button></div>`;
    } else if (st.tab === 'missions') {
      body = MISSIONS.map(ms => {
        const cur = Math.min(ms.goal, gm[ms.id] || 0), done = cur >= ms.goal, cl = !!(gm.cl && gm.cl[ms.id]);
        const rTxt = Object.entries(ms.rew).map(([k, v]) => `+${v} ${k === 'gold' ? 'or' : k === 'pearl' ? 'perles' : k === 'gems' ? 'gemmes' : k === 'steel' ? 'acier' : 'médailles'}`).join(' · ');
        return `<div class="gld-card" style="margin-bottom:8px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <div><b>${ms.t}</b><small style="display:block;color:rgba(235,228,255,.72)">${cur}/${ms.goal} · ${rTxt}${ms.id === 'm1' ? ' · pas avec le mercenaire' : ''}</small></div>
            <button class="btn${done && !cl ? ' big' : ' ghost'}" data-x="gld:claim:${ms.id}"${done && !cl ? '' : ' disabled'}>${cl ? 'Récupéré' : done ? 'Récupérer' : 'En cours'}</button>
          </div>
          <div class="gld-mbar"><i style="width:${Math.round(cur / ms.goal * 100)}%"></i></div>
        </div>`;
      }).join('');
    } else {
      const tri = mb.slice().sort((a, b) => (memeNom(b.nom, me.nom) ? 1 : 0) - (memeNom(a.nom, me.nom) ? 1 : 0));
      body = tri.map(m => {
        const soi = memeNom(m.nom, me.nom), conf = memeNom(st.conf.kick, m.nom);
        const btn = chef && !soi ? `<div class="gld-act"><button class="btn${conf ? '' : ' ghost'}" data-x="gld:kick:${esc(m.nom)}"${occ}>${conf ? 'Confirmer le renvoi' : 'Renvoyer'}</button></div>` : '';
        return `<div class="gld-row${soi ? ' on' : ''}"><div><b>${esc(m.nom)}${soi ? ' (toi)' : ''}</b><small>${m.role === 'chef' ? 'Chef' : 'Membre'}${m.niveau ? ` · Niv. de compte ${m.niveau | 0}` : ''} · arrivé le ${jjmm(m.rejoint)}</small><small>${equipeTxt(m.equipe)}</small></div>${btn}</div>`;
      }).join('') +
        `<div class="rowb" style="margin-top:12px">${chef ? `<button class="btn ghost" data-x="gld:newcode"${occ}>Changer le code d’invitation</button>` : ''}<button class="btn${st.conf.leave ? '' : ' ghost'}" data-x="gld:leave"${occ}>${st.conf.leave ? 'Confirmer : quitter la guilde' : 'Quitter la guilde'}</button></div>` +
        (st.conf.leave && chef && mb.length > 1 ? '<p class="gld-info">Tu es chef : le membre le plus ancien deviendra chef.</p>' : '') +
        (st.conf.leave && mb.length <= 1 ? '<p class="gld-info">Tu es seul : la guilde sera effacée et son code ne marchera plus.</p>' : '') +
        (chef ? '<p class="gld-info">Changer le code : l’ancien code ne marche plus (utile après un renvoi).</p>' : '');
    }

    return page(`${bandeau}
      <div class="gld-hero">
        <div class="gld-crest">${esc(g.sigle)}</div>
        <div class="gld-hx"><h2>${esc(g.nom)}</h2><p>Code d’invitation : <span class="gld-code">${esc(g.code)}</span> · ${mb.length} / ${(g.max | 0) || 20} membres · tu es ${chef ? 'chef' : 'membre'}</p></div>
        <div class="gld-act" style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn ghost" data-x="gld:copy">Copier le code</button><button class="btn ghost" data-x="gld:refresh"${st.srv.busy ? ' disabled' : ''}>${st.srv.busy ? 'Chargement…' : 'Rafraîchir'}</button></div>
      </div>
      <div class="gld-tabs">
        <button class="chip${st.tab === 'raid' ? ' on' : ''}" data-x="gld:tab:raid">Raid Coop 3D</button>
        <button class="chip${st.tab === 'missions' ? ' on' : ''}" data-x="gld:tab:missions">Missions Coop</button>
        <button class="chip${st.tab === 'members' ? ' on' : ''}" data-x="gld:tab:members">Membres (${mb.length})</button>
      </div>
      ${body}`);
  }

  function copier(t) {
    const ok = () => { st.note = `Code ${t} copié : envoie-le à ton ami.`; st.noteBad = 0; _('render')() };
    const secours = () => {
      try {
        const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(ta); ta.select(); const r = document.execCommand('copy'); ta.remove();
        if (r) return ok();
      } catch (e) { }
      st.note = `Copie impossible ici : note le code ${t}.`; st.noteBad = 1; _('render')();
    };
    try { if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t).then(ok, secours) } catch (e) { }
    secours();
  }

  function x(a, b) {
    const SV = _('SV');
    if (a !== 'kick') st.conf.kick = '';
    if (a !== 'leave') st.conf.leave = 0;
    if (a === 'create') {
      const nom = (st.f['gld-name'] || '').trim(), sigle = (st.f['gld-tag'] || '').trim().toUpperCase();
      if (nom.length < 3 || nom.length > 20) { st.note = 'Le nom de guilde doit faire 3 à 20 caractères.'; st.noteBad = 1; return _('render')() }
      if (!/^[A-Z0-9]{2,4}$/.test(sigle)) { st.note = 'Le sigle doit faire 2 à 4 lettres ou chiffres, sans accent.'; st.noteBad = 1; return _('render')() }
      return agir('POST', '/api/guildes', { nom, sigle }, d => { st.f['gld-name'] = ''; st.f['gld-tag'] = ''; st.tab = 'members'; return `Guilde « ${d.guilde.nom} » créée ! Code d’invitation : ${d.guilde.code}.` });
    }
    if (a === 'joinCode') {
      const code = (st.f['gld-code'] || '').toUpperCase().replace(/[\s-]+/g, '');
      if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) { st.note = 'Un code d’invitation fait 6 caractères (lettres et chiffres).'; st.noteBad = 1; return _('render')() }
      return agir('POST', '/api/guildes/rejoindre', { code }, d => { st.f['gld-code'] = ''; st.tab = 'members'; return `Tu as rejoint « ${d.guilde.nom} » !` });
    }
    if (a === 'leave') {
      if (!st.conf.leave) { st.conf.leave = 1; return _('render')() }
      st.conf.leave = 0;
      return agir('POST', '/api/guilde/quitter', {}, 'Tu as quitté ta guilde.');
    }
    if (a === 'kick') {
      if (!memeNom(st.conf.kick, b)) { st.conf.kick = b; return _('render')() }
      st.conf.kick = '';
      return agir('POST', '/api/guilde/renvoyer', { nom: b }, `${b} a été renvoyé de la guilde.`);
    }
    if (a === 'newcode') return agir('POST', '/api/guilde/code', {}, d => `Nouveau code d’invitation : ${d.guilde.code}. L’ancien ne marche plus.`);
    if (a === 'refresh') { st.rate = ''; charger(true); return _('render')() }
    if (a === 'copy') { const v = st.srv.v; if (v && v.guilde) copier(v.guilde.code); return }
    if (a === 'tab') { st.tab = b; return _('render')(); }
    if (a === 'rb') { st.raidIdx = +b || 0; return _('render')(); }
    if (a === 'ally') { st.allyNom = b || ''; return _('render')(); }
    if (a === 'pk') {
      const gm = ensureSave(), t = gm.t; const i = t.indexOf(b);
      if (i >= 0) t.splice(i, 1); else if (t.length < 5 && SV.owned[b]) t.push(b);
      _('save')(); return _('render')();
    }
    if (a === 'goRaid') return startRaidAuto();
    if (a === 'spd' && st.raid) { st.raid.speed = st.raid.speed === 1 ? 2 : st.raid.speed === 2 ? 3 : 1; return updateHud(); }
    if (a === 'skip' && st.raid) {
      // Résolution rapide de la fin de la phase auto avant le passage manuel au Boss
      st.raid.foes.forEach(f => { if (!f.dead) { f.dead = true; f.hp = 0; prog('m3', 1); } });
      st.raid.done = true;
      return launchManualPhase();
    }
    if (a === 'abort') { st.active = false; st.raid = null; return _('render')(); }
    if (a === 'claim') {
      const gm = ensureSave(), ms = MISSIONS.find(m => m.id === b);
      if (!dansGuilde() || !ms || (gm[ms.id] || 0) < ms.goal || gm.cl[ms.id]) return;
      gm.cl[ms.id] = 1;
      if (ms.rew.gold) SV.gold += ms.rew.gold;
      if (ms.rew.pearl) SV.pearl += ms.rew.pearl;
      if (ms.rew.gems) SV.gems += ms.rew.gems;
      if (ms.rew.steel) SV.steel += ms.rew.steel;
      if (ms.rew.medal) SV.medal = (SV.medal | 0) + ms.rew.medal;
      st.note = 'Récompense de mission coop récupérée !';
      _('sfx')('lvl'); _('save')(); return _('render')();
    }
  }

  function actif() { return st.active && !!st.raid && _('S').screen === 'guilde'; }
  function apres() { if (!actif() && st.active) { st.active = false; st.raid = null; } }

  function init(ev) {
    EV = ev;
    if (!document.getElementById('gld-css')) {
      const s = document.createElement('style'); s.id = 'gld-css'; s.textContent = CSS; document.head.appendChild(s);
    }
    // la saisie est gardée en mémoire : un nouveau dessin de l'écran ne l'efface pas
    document.addEventListener('input', e => {
      const t = e.target; if (t && t.classList && t.classList.contains('gld-inp') && t.id) st.f[t.id] = t.value;
    }, true);
    // réponse arrivée pendant une saisie : on redessine quand la saisie est finie (délai : laisser passer un clic en cours)
    document.addEventListener('focusout', e => {
      const t = e.target; if (!st.pend || !t || !t.classList || !t.classList.contains('gld-inp')) return;
      setTimeout(() => { if (st.pend) redessiner() }, 400);
    }, true);
  }

  window.Guilde = { init, vue, x, actif, frame, apres, fin, finBox, _etat: () => st };
})();
