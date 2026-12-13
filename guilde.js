/* Arène des Dragons — Guilde & Raid Coop 3D (Phase 1 Auto 10 dragons sur grand plateau 3D -> Phase 2 Manuel avec les survivants).
   Fichier autonome : sans lui, index.html fonctionne normalement. */
(function () {
  'use strict';
  let EV = null;
  const _ = c => EV(c);

  const CSS = `
.gld-pg{padding:10px 14px 28px;max-width:960px;margin:0 auto;color:#f5f0ff}
.gld-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 12px}
.gld-hero{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;background:linear-gradient(135deg,rgba(44,30,82,.85),rgba(18,13,36,.92));border:1.5px solid rgba(255,209,102,.38);margin-bottom:12px}
.gld-crest{width:52px;height:52px;border-radius:14px;background:linear-gradient(145deg,#ffd166,#b86b14);color:#1b102c;font:900 18px/52px Inter,sans-serif;text-align:center;flex:none;box-shadow:0 4px 16px rgba(255,179,71,.35)}
.gld-hero h2{margin:0;font-size:18px;color:#fff6dc}.gld-hero p{margin:3px 0 0;font-size:12px;color:rgba(235,228,255,.78)}
.gld-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-bottom:12px}
.gld-card{padding:12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12)}
.gld-card h3{margin:0 0 6px;font-size:14.5px;color:#ffd166}
.gld-inp{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(10,6,22,.7);color:#fff;font:600 13px Inter,sans-serif;margin-bottom:8px}
.gld-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:11px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);margin-bottom:6px}
.gld-row.on{border-color:#ffd166;background:rgba(255,209,102,.12)}
.gld-row b{font-size:13px}.gld-row small{display:block;font-size:11px;color:rgba(230,222,255,.7)}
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

  /* ---------- guildes proposées & raids ---------- */
  const PUBLIC_GUILDS = [
    { id: 'g_aube', name: 'Ligue de l’Aube', tag: 'AUBE', code: 'AUBE42', desc: 'Chasseurs de Titans & Raids quotidiens.', members: [
      { name: 'Lyra', role: 'Chef', team: ['aurore', 'solarion', 'brasero', 'sylve', 'givrelame'] },
      { name: 'Kaelen', role: 'Officier', team: ['fulgur', 'orfeo', 'rocaille', 'maelstrom', 'miasme'] },
      { name: 'Soren', role: 'Membre', team: ['pyroclaste', 'ossuaire', 'celeste', 'scorie', 'brasero'] }
    ] },
    { id: 'g_braise', name: 'Forge des Dragons', tag: 'FORG', code: 'FORG88', desc: 'Entraide campagne, donjon et raids volcaniques.', members: [
      { name: 'Drakon', role: 'Chef', team: ['brasero', 'pyroclaste', 'scorie', 'rocaille', 'orfeo'] },
      { name: 'Mira', role: 'Officier', team: ['givrelame', 'maelstrom', 'sylve', 'fulgur', 'miasme'] }
    ] },
    { id: 'g_ombre', name: 'Veilleurs du Néant', tag: 'NEAN', code: 'NEAN99', desc: 'Élite 5★ pour les Raids ultimes.', members: [
      { name: 'Vex', role: 'Chef', team: ['ossuaire', 'miasme', 'celeste', 'fulgur', 'givrelame'] },
      { name: 'Nyx', role: 'Officier', team: ['aurore', 'orfeo', 'brasero', 'sylve', 'rocaille'] }
    ] }
  ];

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

  const st = { tab: 'raid', raidIdx: 0, allyIdx: 0, myTeam: null, note: '', active: false, raid: null };

  function ensureSave() {
    const SV = _('SV');
    if (!SV.guild) SV.guild = null;
    if (SV.guild && !SV.guild.m) SV.guild.m = { m1: 0, m2: 0, m3: 0, cl: {} };
    return SV.guild;
  }

  function prog(k, n = 1) {
    const g = ensureSave(); if (!g) return;
    g.m[k] = (g.m[k] || 0) + n;
  }

  function validIds(ids) {
    const byId = _('byId');
    return (ids || []).filter(id => !!byId(id));
  }

  /* ---------- PHASE 1 : GRAND PLATEAU 3D AUTO-BATTLE (10 DRAGONS ALLIÉS) ---------- */
  function startRaidAuto() {
    const SV = _('SV'), g = ensureSave(); if (!g) return;
    const raidDef = RAIDS[st.raidIdx] || RAIDS[0];
    const ally = g.members[st.allyIdx] || g.members[0];
    const myIds = (st.myTeam || SV.team || []).filter(id => SV.owned[id]).slice(0, 5);
    if (!myIds.length) { st.note = 'Choisis au moins 1 dragon pour le Raid.'; _('render')(); return; }
    const allyIds = validIds(ally ? ally.team : ['brasero', 'givrelame', 'sylve', 'rocaille', 'fulgur']).slice(0, 5);
    const lv = Math.max(4, Math.round(myIds.reduce((a, id) => a + SV.owned[id].l, 0) / myIds.length) + raidDef.lvOff);

    prog('m1', 1);
    _('save')();

    const byId = _('byId'), statMul = _('statMul'), buildModel = _('buildModel'), T3 = _('T3'), V = _('V');
    const mkUnit = (id, side, idx, owner) => {
      const c = byId(id);
      const o = owner === 'me' ? SV.owned[id] : { l: lv, s: 2 };
      const mul = statMul(c, o.l, o.s);
      const maxHp = Math.round(c.hp * mul * (side === 0 ? 1.15 : 0.72));
      const atk = Math.round(c.atk * mul * (side === 0 ? 1.05 : 0.62));
      return { id, tpl: c, side, idx, owner, lv: o.l, s: o.s, hp: maxHp, max: maxHp, atk, cd: 0.4 + Math.random() * 0.9, dead: false, m: null, home: new THREE.Vector3(), en: 0 };
    };

    const myUnits = myIds.map((id, i) => mkUnit(id, 0, i, 'me'));
    const allyUnits = allyIds.map((id, i) => mkUnit(id, 0, i + 5, 'ally'));
    const enemyIds = raidDef.waves[0].concat(raidDef.waves[1]);
    const foeUnits = enemyIds.map((id, i) => mkUnit(id, 1, i, 'foe'));

    st.raid = {
      def: raidDef,
      allyName: ally ? ally.name : 'Allié',
      lv,
      speed: 1,
      myUnits,
      allyUnits,
      allies: myUnits.concat(allyUnits),
      foes: foeUnits,
      projs: [],
      log: `Phase 1 Auto : 10 dragons chargent ${raidDef.name} !`,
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
        const row = i < 5 ? 0 : 1, col = i % 5;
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
    const card = u => `<div class="raid-u${u.owner === 'ally' ? ' ally' : ''}${u.dead ? ' ko' : ''}"><b>${u.tpl.name}</b><i><em style="width:${Math.round(u.hp / u.max * 100)}%"></em></i></div>`;
    return `<div class="raid-top">
      <div class="raid-pill">RAID AUTO · ${R.def.name} <small>${aliveA}/10 alliés · ${aliveF} ennemis</small></div>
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
    const SV = _('SV'), tspec = _('tspec'), beginBattle = _('beginBattle');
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
      xd: { def: R.def, allySurv, mySurv: ids.length }
    });
    const G = _('G');
    G.log = [`<b>Phase 2 Manuelle — ${R.def.bossName}</b> (${ids.length}/5 survivants · soutien guilde : ${allySurv} alliés).`];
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
  function vue() {
    if (st.active && st.raid) {
      const R = st.raid;
      return `<div class="raid-hud" id="raid-live">${raidHudInner(R, R.allies.filter(u => !u.dead).length, R.foes.filter(u => !u.dead).length)}</div>`;
    }

    const SV = _('SV'), nav = _('nav'), esc = _('esc'), pic = _('pic'), byId = _('byId'), pOwn = _('pOwn');
    const g = ensureSave();
    const note = st.note ? `<p class="toast">${esc(st.note)}</p>` : '';
    st.note = '';

    if (!g) {
      return nav('Guilde') + `<main class="gld-pg">${note}
        <div class="gld-grid">
          <div class="gld-card">
            <h3>Créer une Guilde</h3>
            <input id="gld-name" class="gld-inp" maxlength="24" placeholder="Nom de ta guilde (ex: Gardiens du Feu)">
            <input id="gld-tag" class="gld-inp" maxlength="4" placeholder="Blason 3-4 lettres (ex: FEU)">
            <button class="btn big" data-x="gld:create">Créer ma Guilde</button>
          </div>
          <div class="gld-card">
            <h3>Rejoindre par code</h3>
            <input id="gld-code" class="gld-inp" maxlength="8" placeholder="Code d’invitation (ex: AUBE42)">
            <button class="btn big" data-x="gld:joinCode">Rejoindre</button>
          </div>
        </div>
        <h3>Guildes ouvertes</h3>
        ${PUBLIC_GUILDS.map(pg => `<div class="gld-row"><div><b>[${pg.tag}] ${pg.name}</b><small>${pg.desc} · ${pg.members.length} membres · code ${pg.code}</small></div><button class="btn" data-x="gld:join:${pg.id}">Rejoindre</button></div>`).join('')}
      </main>`;
    }

    const myTeam = st.myTeam = (st.myTeam || SV.team || []).filter(id => SV.owned[id]).slice(0, 5);
    let body = '';

    if (st.tab === 'raid') {
      const ally = g.members[st.allyIdx] || g.members[0];
      body = `<p class="story"><b>Raid Coop 3D :</b> engage tes 5 dragons avec les 5 dragons d’un allié de guilde (10 dragons au total). Ils combattent d’abord <b>en auto sur un grand plateau 3D</b>, puis tu affrontes le Boss <b>en manuel avec tes dragons survivants</b> !</p>
        <h3>1. Choisis le Raid</h3>
        <div class="gld-bosses">${RAIDS.map((r, i) => `<button class="gld-bcard${st.raidIdx === i ? ' on' : ''}" data-x="gld:rb:${i}"><b>${r.name}</b><small>${r.sub}</small><small>Butin : ${r.rew.gold} or · ${r.rew.pearl} perles · ${r.rew.medal} méd.</small></button>`).join('')}</div>
        <h3>2. Choisis ton allié de guilde (5 dragons)</h3>
        ${g.members.map((m, i) => `<div class="gld-row${st.allyIdx === i ? ' on' : ''}"><div><b>${esc(m.name)}</b><small>${m.role} · 5 dragons : ${validIds(m.team).map(id => byId(id).name).join(', ')}</small></div><button class="btn${st.allyIdx === i ? '' : ' ghost'}" data-x="gld:ally:${i}">${st.allyIdx === i ? 'Sélectionné' : 'Choisir'}</button></div>`).join('')}
        <h3>3. Tes 5 dragons pour le Raid <small>(${myTeam.length}/5)</small></h3>
        <div class="pick">${Object.keys(SV.owned).sort((a, b) => pOwn(b) - pOwn(a)).map(id => {
          const c = byId(id), on = myTeam.includes(id);
          return `<button class="pk${on ? ' on' : ''}" data-x="gld:pk:${id}"${!on && myTeam.length >= 5 ? ' disabled' : ''}>${pic(c)}<b>${c.name}</b><small>Niv. ${SV.owned[id].l} · ${SV.owned[id].s}★</small></button>`;
        }).join('')}</div>
        <div class="rowb"><button class="btn big" data-x="gld:goRaid"${myTeam.length ? '' : ' disabled'}>Lancer le Raid 3D (10 dragons)</button></div>`;
    } else if (st.tab === 'missions') {
      body = MISSIONS.map(ms => {
        const cur = Math.min(ms.goal, g.m[ms.id] || 0), done = cur >= ms.goal, cl = !!(g.m.cl && g.m.cl[ms.id]);
        const rTxt = Object.entries(ms.rew).map(([k, v]) => `+${v} ${k === 'gold' ? 'or' : k === 'pearl' ? 'perles' : k === 'gems' ? 'gemmes' : k === 'steel' ? 'acier' : 'médailles'}`).join(' · ');
        return `<div class="gld-card" style="margin-bottom:8px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <div><b>${ms.t}</b><small style="display:block;color:rgba(235,228,255,.72)">${cur}/${ms.goal} · ${rTxt}</small></div>
            <button class="btn${done && !cl ? ' big' : ' ghost'}" data-x="gld:claim:${ms.id}"${done && !cl ? '' : ' disabled'}>${cl ? 'Récupéré' : done ? 'Récupérer' : 'En cours'}</button>
          </div>
          <div class="gld-mbar"><i style="width:${Math.round(cur / ms.goal * 100)}%"></i></div>
        </div>`;
      }).join('');
    } else {
      body = `<div class="gld-row on"><div><b>${esc(SV.name || 'Toi')} (Toi)</b><small>Chef / Membre · ${Object.keys(SV.owned).length} dragons</small></div><span class="chip on">En ligne</span></div>` +
        g.members.map(m => `<div class="gld-row"><div><b>${esc(m.name)}</b><small>${m.role} · Escouade Raid : ${validIds(m.team).map(id => byId(id).name).join(', ')}</small></div></div>`).join('') +
        `<div class="rowb" style="margin-top:12px"><button class="btn ghost" data-x="gld:leave">Quitter la guilde</button></div>`;
    }

    return nav('Guilde') + `<main class="gld-pg">${note}
      <div class="gld-hero">
        <div class="gld-crest">${esc(g.tag)}</div>
        <div><h2>${esc(g.name)}</h2><p>Code d’invitation : <b>${esc(g.code)}</b> · ${g.members.length + 1} membres</p></div>
      </div>
      <div class="gld-tabs">
        <button class="chip${st.tab === 'raid' ? ' on' : ''}" data-x="gld:tab:raid">Raid Coop 3D</button>
        <button class="chip${st.tab === 'missions' ? ' on' : ''}" data-x="gld:tab:missions">Missions Coop</button>
        <button class="chip${st.tab === 'members' ? ' on' : ''}" data-x="gld:tab:members">Membres</button>
      </div>
      ${body}
    </main>`;
  }

  function x(a, b) {
    const SV = _('SV');
    if (a === 'create') {
      const nmEl = document.getElementById('gld-name'), tgEl = document.getElementById('gld-tag');
      const name = (nmEl && nmEl.value.trim()) || 'Ordre des Dragons';
      const tag = ((tgEl && tgEl.value.trim()) || name.slice(0, 4)).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'DRAG';
      const code = tag.slice(0, 3) + String(100 + Math.floor(Math.random() * 899));
      SV.guild = { id: 'g_' + Date.now(), name, tag, code, members: JSON.parse(JSON.stringify(PUBLIC_GUILDS[0].members)), m: { m1: 0, m2: 0, m3: 0, cl: {} } };
      st.note = `Guilde « ${name} » créée ! Code : ${code}.`;
      _('save')(); return _('render')();
    }
    if (a === 'join') {
      const pg = PUBLIC_GUILDS.find(p => p.id === b) || PUBLIC_GUILDS[0];
      SV.guild = { id: pg.id, name: pg.name, tag: pg.tag, code: pg.code, members: JSON.parse(JSON.stringify(pg.members)), m: { m1: 0, m2: 0, m3: 0, cl: {} } };
      st.note = `Tu as rejoint « ${pg.name} » !`;
      _('save')(); return _('render')();
    }
    if (a === 'joinCode') {
      const el = document.getElementById('gld-code'), code = (el && el.value.trim().toUpperCase()) || '';
      const pg = PUBLIC_GUILDS.find(p => p.code === code) || PUBLIC_GUILDS[0];
      SV.guild = { id: pg.id, name: code ? `Guilde ${code}` : pg.name, tag: (code || pg.tag).slice(0, 4), code: code || pg.code, members: JSON.parse(JSON.stringify(pg.members)), m: { m1: 0, m2: 0, m3: 0, cl: {} } };
      st.note = `Tu as rejoint la guilde (${SV.guild.code}) !`;
      _('save')(); return _('render')();
    }
    if (a === 'leave') { SV.guild = null; st.note = 'Tu as quitté ta guilde.'; _('save')(); return _('render')(); }
    if (a === 'tab') { st.tab = b; return _('render')(); }
    if (a === 'rb') { st.raidIdx = +b || 0; return _('render')(); }
    if (a === 'ally') { st.allyIdx = +b || 0; return _('render')(); }
    if (a === 'pk') {
      const t = st.myTeam || []; const i = t.indexOf(b);
      if (i >= 0) t.splice(i, 1); else if (t.length < 5) t.push(b);
      st.myTeam = t; return _('render')();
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
      const g = ensureSave(), ms = MISSIONS.find(m => m.id === b);
      if (!g || !ms || (g.m[ms.id] || 0) < ms.goal || g.m.cl[ms.id]) return;
      g.m.cl[ms.id] = 1;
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
  }

  window.Guilde = { init, vue, x, actif, frame, apres, fin, finBox };
})();
