/* Arène des Dragons — jauge d'ultime variée et capacités d'assistance (window.Jauge).
   Branché par essais/patch_jauge.py (à appliquer APRÈS patch_camps). Sans ce fichier, le jeu marche exactement comme avant.
   Aucun accès réseau, aucun Math.random : le hasard passe par RND() du jeu (mêmes tirages sur les deux appareils en ligne).

   Tout ce qui se règle est dans les 5 tables ci-dessous :
   - SOURCES : ce qui remplit la jauge, avec les montants (énergie, l'ultime est prête à 100) ;
   - JAUGE   : la source principale de chacun des 40 dragons recrutables ;
   - PNJ     : la règle des adversaires qui ne se recrutent pas (selon leur type) ;
   - ASSIST  : les compétences qui appellent un allié (choisi, au hasard, ou toute l'équipe) ;
   - LIENS   : les paires et trios nommés de dragons précis (assist à 100 % quand l'un d'eux lance son ultime).
   Règle commune : la jauge ne gagne rien pendant son propre ultime (comme avant). Un assist n'en déclenche jamais un autre. */
(function () {
  'use strict';

  /* ---------- 1. sources de jauge ---------- */
  const BASE = { basic: 14, special: 9, recu: 6 };      // gain de tout le monde (avant : 28 / 18 / 12)
  const ANCIEN = { basic: 28, special: 18, recu: 12 };   // règle d'avant, gardée pour les boss et adversaires spéciaux
  const SOURCES = {
    inflige: { c: 'dégâts', d: 'les dégâts infligés', v: .8, cap: 18, capA: 26 },          // v × % des PV max de la cible retirés, plafonné par coup et par action
    subit:   { c: 'coups reçus', d: 'les coups reçus', v: .8, cap: 14 },                 // v × % de ses PV max perdus, plafonné par coup
    soin:    { c: 'soins', d: 'les soins et protections donnés', v: 1.15, capA: 36 },        // v × % des PV max soignés ou protégés, plafonné par action
    crit:    { c: 'critiques', d: 'ses coups critiques (+30), et un peu chaque coup porté (+6)', v: 30, coup: 6, capA: 60 }, // par coup critique / par coup porté
    effet:   { c: 'effets', d: 'les effets posés (bonus aux alliés, malus aux adversaires)', v: 15, capA: 45 }, // par effet posé
    chute:   { c: 'K.O.', d: 'les adversaires mis sous 50 % de PV (+8) ou terrassés (+25), et chaque allié qui tombe (+20)', bas: 8, kill: 25, ami: 20 },
    tempo:   { c: 'tours', d: 'chaque tour joué (+15) et chaque esquive (+20)', v: 15, esq: 20 }
  };
  const ASSISTANT = 5;          // énergie fixe gagnée par le dragon qui assiste (ses dégâts d'assist ne remplissent pas sa jauge)

  /* ---------- 2. source principale des 40 dragons (variée dans chaque camp) ---------- */
  const JAUGE = {
    /* Brasier */ brasero: 'crit', scorie: 'tempo', pyroclaste: 'subit', ignis: 'chute', kaldera: 'inflige', pyrrhos: 'effet', ignivar: 'effet',
    /* Marées  */ givrelame: 'effet', maelstrom: 'chute', bruine: 'soin', abysse: 'crit', corail: 'subit', leviathan: 'inflige', thalassa: 'soin', nerys: 'tempo',
    /* Forêt   */ rocaille: 'subit', sylve: 'soin', ronce: 'inflige', mycelia: 'effet', sequoia: 'subit', gaia: 'tempo', yggra: 'soin', sylvaris: 'chute',
    /* Aube    */ fulgur: 'tempo', orfeo: 'subit', celeste: 'soin', lueur: 'effet', prisme: 'inflige', aurore: 'effet', astrae: 'chute', solarion: 'subit', aurea: 'tempo',
    /* Nuit    */ miasme: 'effet', ossuaire: 'chute', suie: 'crit', nocturne: 'tempo', erebe: 'subit', nihil: 'subit', noxar: 'crit', umbrielle: 'soin',
    /* 12/12 : les dix des coffres */ fumerolle: 'subit', calcine: 'inflige', remous: 'effet', thalweg: 'subit', bouture: 'chute', lierre: 'inflige',
    clairon: 'tempo', gnomon: 'soin', hantise: 'effet', simulacre: 'crit'
  };

  /* ---------- 3. adversaires non recrutables : selon leur type (champ cls du jeu) ---------- */
  const PNJ = { Combattant: 'inflige', Rempart: 'subit', 'Lanceur de sorts': 'effet', Assassin: 'crit', Soutien: 'soin', Meneur: 'tempo' };
  // tout autre adversaire (boss géants, Marée-Noire, bêtes sans type) garde l'ancienne règle : 'ancien'

  /* ---------- 4. assists : compétence, forme, force de l'attaque de base de l'assistant, baisse de la compétence ---------- */
  // m : 'choix' (le joueur touche l'allié ; ordinateur : l'allié debout à la plus forte attaque), 'hasard', 'tous'
  // p : part de l'attaque de base de l'assistant ; r : coefficient appliqué aux dégâts de la compétence elle-même (compensation)
  const ASSIST = {
    brasero:   { k: 'special', m: 'hasard', p: .60, r: .80 },
    maelstrom: { k: 'special', m: 'hasard', p: .60, r: .80 },
    sylve:     { k: 'special', m: 'hasard', p: .60, r: 1 },
    fulgur:    { k: 'special', m: 'hasard', p: .70, r: .80 },
    nocturne:  { k: 'special', m: 'hasard', p: .60, r: .85 },
    abysse:    { k: 'special', m: 'choix', p: .70, r: .80 },
    ronce:     { k: 'special', m: 'choix', p: .70, r: .80 },
    suie:      { k: 'special', m: 'choix', p: .60, r: .80 },
    orfeo:     { k: 'special', m: 'choix', p: .60, r: 1 },     // l'allié qui reçoit l'Offrande est celui qui assiste
    nerys:     { k: 'ult', m: 'choix', p: .80, r: .85 },
    ignivar:   { k: 'ult', m: 'tous', p: .40, r: .85 },
    gaia:      { k: 'ult', m: 'tous', p: .50, r: .85 },
    astrae:    { k: 'ult', m: 'tous', p: .45, r: .85 },
    umbrielle: { k: 'ult', m: 'tous', p: .40, r: .85 },
    clairon:   { k: 'ult', m: 'tous', p: .35, r: .85 },     // Fanfare : toute l'équipe frappe avec lui
    lierre:    { k: 'special', m: 'choix', p: .60, r: .85 }
  };

  /* ---------- 5. liens variés : déclencheurs et effets différents selon la paire / trio ---------- */
  const LIEN_P = 1;
  const LIEN_TXT = {
    ult_assist: l => `quand l’un lance son ultime, les autres présents frappent aussi (${Math.round((l.p || LIEN_P) * 100)} %)`,
    crit_tempo: () => 'quand l’un réussit un coup critique, le partenaire gagne +25 % de jauge et +10 d’énergie',
    soin_prot: () => 'quand l’un soigne ou protège, les autres gagnent Protection de 10 % et +15 % de jauge',
    tank_aura: () => 'quand l’un encaisse un coup, le partenaire gagne +12 d’énergie et soigne le plus blessé de 8 %',
    debuff_en: () => 'quand l’un pose un malus, le partenaire gagne +12 d’énergie et +15 % de jauge',
    debuff_tm: () => 'quand l’un pose un malus, le partenaire gagne +18 % de jauge et ralentit les ennemis (−10 %)',
    kill_fureur: () => 'quand l’un terrasse un ennemi, le partenaire gagne ATQ+ (2 tours) et +35 % de jauge',
    esq_boost: () => 'quand l’un esquive une attaque, le partenaire gagne +30 % de jauge et +15 d’énergie'
  };
  const LIENS = [
    { n: 'Braises jumelles', ids: ['brasero', 'scorie'], ty: 'crit_tempo' },
    { n: 'Forge ancienne', ids: ['ignivar', 'pyrrhos', 'kaldera'], ty: 'ult_assist' },
    { n: 'Courants profonds', ids: ['abysse', 'leviathan'], ty: 'debuff_en' },
    { n: 'Racines mêlées', ids: ['sylve', 'sequoia', 'yggra'], ty: 'soin_prot' },
    { n: 'Lames de minuit', ids: ['suie', 'noxar'], ty: 'kill_fureur' },
    { n: 'Cour dorée', ids: ['orfeo', 'aurore'], ty: 'tank_aura' },
    { n: 'Glace et ténèbres', ids: ['givrelame', 'nocturne'], ty: 'debuff_tm' },
    { n: 'Venins mêlés', ids: ['mycelia', 'miasme'], ty: 'debuff_en' },
    { n: 'Ciel d’orage', ids: ['fulgur', 'maelstrom'], ty: 'esq_boost' },
    { n: 'Aube et Néant', ids: ['astrae', 'nihil'], ty: 'ult_assist' },
    { n: 'Vapeur et cendre', ids: ['fumerolle', 'calcine'], ty: 'tank_aura' },
    { n: 'Lierre et ronces', ids: ['lierre', 'ronce'], ty: 'crit_tempo' },
    { n: 'Faux jour', ids: ['gnomon', 'simulacre'], ty: 'soin_prot' },
    { n: 'Bastion d’ombre', ids: ['erebe', 'umbrielle'], ty: 'tank_aura' }
  ];

  /* ====================================================================== */
  let B = null, ctx = null;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const G = () => B.G;

  function src(u) {
    const T = u.tpl, s = JAUGE[T.id];
    if (s) return s;
    if (T.npc) return PNJ[T.cls] || 'ancien';
    return 'ancien';
  }
  const gagne = (u, v) => { if (u && !u.dead && v > 0) B.en(u, Math.round(v), 1) };
  const enUlt = u => { const g = G(); return g && g.inUlt && ctx && ctx.u === u };     // pendant son propre ultime : rien
  function plafond(key, u, v, cap) {                      // plafond par action (ctx) pour la source de u
    if (!cap || !ctx || ctx.u !== u) return v;
    const deja = ctx.sum[key] || 0, ok = Math.max(0, Math.min(v, cap - deja));
    ctx.sum[key] = deja + ok; return ok;
  }

  /* --- crochets appelés par le jeu --- */
  function av(u, k, t) { ctx = { u, k, t, sum: {} } }

  function agir(u, k, ult) {                               // remplace en(u, basic?28:18) à la fin de l'action
    ctx = null;
    if (ult) return;
    const s = src(u), b = s === 'ancien' ? ANCIEN : BASE;
    gagne(u, k === 'basic' ? b.basic : b.special);
    if (s === 'tempo') gagne(u, SOURCES.tempo.v);
  }

  function declLien(u, ty) {
    const g = G(); if (!g || g.jas || g.jgL || !u || u.dead) return;
    const ls = lienDe(u.tpl.id).filter(l => l.ty === ty); if (!ls.length) return;
    g.jgL = 1;
    try {
      ls.forEach(l => poolDe(u).forEach(a => {
        if (!l.ids.includes(a.tpl.id)) return;
        if (ty === 'crit_tempo') { if (B.tm) B.tm(a, 25, 1); gagne(a, 10); B.pop(a, 'LIEN · TEMPO', 'buff') }
        else if (ty === 'soin_prot') { if (B.shield) B.shield(a, .1); if (B.tm) B.tm(a, 15, 1); B.pop(a, 'LIEN · ÉGIDE', 'buff') }
        else if (ty === 'tank_aura') { gagne(a, 12); if (B.heal) { const w = B.allies(u).filter(x => !x.dead).sort((p, q) => p.hp / p.max - q.hp / q.max)[0]; if (w) B.heal(w, .08) } B.pop(a, 'LIEN · BASTION', 'buff') }
        else if (ty === 'debuff_en') { gagne(a, 12); if (B.tm) B.tm(a, 15, 1); B.pop(a, 'LIEN · SYNERGIE', 'buff') }
        else if (ty === 'debuff_tm') { if (B.tm) { B.tm(a, 18, 1); g.units.filter(x => !x.dead && x.team !== u.team).forEach(x => B.tm(x, -10)) } B.pop(a, 'LIEN · ENTRAVE', 'buff') }
        else if (ty === 'kill_fureur') { if (B.addEff) B.addEff(a, 'offUp', 2); if (B.tm) B.tm(a, 35, 1); B.pop(a, 'LIEN · FUREUR', 'buff') }
        else if (ty === 'esq_boost') { if (B.tm) B.tm(a, 30, 1); gagne(a, 15); B.pop(a, 'LIEN · ÉCLAIR', 'buff') }
      }));
    } finally { g.jgL = 0 }
  }
  function coup(u, t, dealt, crit) {                       // remplace en(t,12,1) dans hit()
    const g = G(), st = src(t);
    /* celui qui reçoit */
    if (!t.dead) {
      if (st === 'ancien') gagne(t, ANCIEN.recu);
      else {
        gagne(t, BASE.recu);
        if (st === 'subit') { const S = SOURCES.subit; gagne(t, Math.min(S.cap, S.v * dealt / t.max * 100)) }
      }
      if (dealt > 0) declLien(t, 'tank_aura');
    }
    /* celui qui frappe (pas l'assistant, pas pendant son ultime) */
    if (!u || u.dead || g.jas || enUlt(u)) return;
    if (crit) declLien(u, 'crit_tempo');
    const su = src(u);
    if (su === 'inflige') { const S = SOURCES.inflige; gagne(u, plafond('inflige', u, Math.min(S.cap, S.v * dealt / t.max * 100), S.capA)) }
    else if (su === 'crit') { const S = SOURCES.crit; gagne(u, plafond('crit', u, S.coup + (crit ? S.v : 0), S.capA)) }
    else if (su === 'chute' && !t.dead && t.hp / t.max <= .5 && (t.hp + dealt) / t.max > .5) gagne(u, SOURCES.chute.bas);
  }

  function soin(t, v) {                                    // soins (heal) et protections (shield)
    const g = G(); if (!ctx || !g || g.jas) return;
    const u = ctx.u; if (u.team !== t.team) return;
    if (!ctx.sl) { ctx.sl = 1; declLien(u, 'soin_prot') }
    if (src(u) !== 'soin' || enUlt(u)) return;
    const S = SOURCES.soin; gagne(u, plafond('soin', u, S.v * v / t.max * 100, S.capA));
  }

  function eff(t, k) {                                     // effet posé (après les immunités)
    const g = G(); if (!ctx || !g || g.jas) return;
    const u = ctx.u;
    if (t.team !== u.team && !ctx.dl) { ctx.dl = 1; declLien(u, 'debuff_en'); declLien(u, 'debuff_tm') }
    if (src(u) !== 'effet' || enUlt(u)) return;
    const S = SOURCES.effet; gagne(u, plafond('effet', u, S.v, S.capA));
  }

  function mort(t) {                                       // un dragon vient de tomber
    const g = G(); if (!g || !g.units) return;
    const C = SOURCES.chute;
    if (ctx && !g.jas && ctx.u.team !== t.team) {
      declLien(ctx.u, 'kill_fureur');
      if (src(ctx.u) === 'chute' && !enUlt(ctx.u)) gagne(ctx.u, C.kill);
    }
    g.units.forEach(a => { if (a !== t && !a.dead && a.team === t.team && src(a) === 'chute') gagne(a, C.ami) });
  }

  function esq(t) { declLien(t, 'esq_boost'); if (src(t) === 'tempo') gagne(t, SOURCES.tempo.esq) }

  /* ---------- assists ---------- */
  function lienDe(id) { return LIENS.filter(l => l.ids.includes(id)) }
  function poolDe(u) { return B.allies(u).filter(a => a !== u && !a.dead) }

  function assist(u, k, t) {
    const g = G(); if (!g || g.jas || u.dead || window.Jauge.off) { if (g) g.asel = null; return }   // Jauge.off : coupe les assists (essais)
    const list = [];
    if (k === 'ult') lienDe(u.tpl.id).filter(l => !l.ty || l.ty === 'ult_assist').forEach(l => poolDe(u).forEach(a => { if (l.ids.includes(a.tpl.id) && !list.some(x => x.a === a)) list.push({ a, p: l.p || LIEN_P, l: l.n }) }));
    const A = ASSIST[u.tpl.id];
    if (A && A.k === k) {
      const pool = poolDe(u).filter(a => !list.some(x => x.a === a) && (!A.parmi || A.parmi.includes(a.tpl.id)));
      if (pool.length) {
        if (A.m === 'tous') pool.slice(0, A.max > 0 ? A.max : pool.length).forEach(a => list.push({ a, p: A.p }));
        else if (A.m === 'hasard') list.push({ a: pool[B.rnd() * pool.length | 0], p: A.p });
        else {
          let a = g.asel && pool.includes(g.asel) ? g.asel : (t && t.team === u.team && pool.includes(t) ? t : null);
          if (!a) a = pool.slice().sort((x, y) => y.atk - x.atk)[0];
          list.push({ a, p: A.p });
        }
      }
    }
    g.asel = null;
    if (!list.length) return;
    const cible0 = t && t.team !== u.team && !t.dead ? t : null;
    /* spectacle : avec la 3D, les textes flottants de chaque assistant sont mis de côté et rejoués par
       l'animation (B.asJoue, après l'attaque principale). La logique, les dégâts et les tirages ne changent pas. */
    const vis = !!(B.asJoue && B.V && B.pops && !window.__assistSansAnim), rec = [];   // __assistSansAnim : essais seulement
    g.jas = 1;
    try {
      for (const x of list) {
        const a = x.a; if (a.dead || g.over) continue;
        const vs = B.targets(a, 'basic'); if (!vs.length) break;
        const tg = cible0 && !cible0.dead && vs.includes(cible0) ? cible0 : vs.slice().sort((p, q) => p.hp / p.max - q.hp / q.max)[0];
        const n0 = vis ? B.pops.length : 0;
        B.log(`${B.N(a)} assiste${x.l ? ` (lien ${esc(x.l)})` : ''} !`); B.pop(a, x.l ? 'LIEN' : 'ASSIST', 'buff');
        const pre = vis ? B.pops.splice(n0) : null;
        const sv = a.atk, pv = sv * x.p, k0 = a.atkK || 1; a.atk = pv; a.atkK = k0 * (x.p > 0 ? x.p : 1);
        try { a.tpl.basic.f(a, tg) } catch (e) { console.error('assist', a.tpl.id, e) } finally { a.atk = a.atk === pv || !(x.p > 0) ? sv : a.atk / x.p; a.atkK = k0 }
        gagne(a, ASSISTANT);
        if (vis) rec.push({ a, tg, l: x.l || '', pre, hit: B.pops.splice(n0) });
      }
    } finally { g.jas = 0 }
    if (rec.length) (g.asq = g.asq || []).push(rec);
  }

  /* --- choix de l'allié (joueur humain) : appelé au début de doAct ; vrai = on attend le choix --- */
  let pass = 0;
  function choix(k, t) {
    const g = G(); if (pass) { pass = 0; return false }
    ferme();
    if (!g || !g.active) return false;
    const u = g.active, A = ASSIST[u.tpl.id];
    g.asel = null;
    if (!A || A.k !== k || A.m !== 'choix' || B.isAI(u)) return false;
    if (t && t.team === u.team && t !== u) return false;                 // Offrande : l'allié ciblé assiste
    const pool = poolDe(u).filter(a => !A.parmi || A.parmi.includes(a.tpl.id));
    if (pool.length < 2) { g.asel = pool[0] || null; return false }      // un seul allié : pas besoin de demander
    const box = document.createElement('div');
    box.id = 'jgch'; box.className = 'jgch t' + u.team;
    box.innerHTML = `<p><b>Qui assiste ?</b> <small>${esc(u.tpl[k].n)} · l’allié frappe aussi la cible (${Math.round(A.p * 100)} % de son attaque de base)</small></p>
      <div class="jgl">${pool.map(a => `<button type="button" data-jg="${a.uid}">${B.pic(a.tpl)}<span>${esc(a.tpl.name)}<small>ATQ ${Math.round(a.atk)}</small></span></button>`).join('')}
      <button type="button" class="jgno" data-jg="x">Annuler</button></div>`;
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-jg]'); if (!b) return;
      e.stopPropagation(); const v = b.dataset.jg; ferme();
      const G2 = G(); if (G2 !== g || g.over || g.busy || g.active !== u) return;
      if (v === 'x') return B.render();
      g.asel = g.units.find(x => String(x.uid) === v) || null;
      pass = 1; B.doAct(k, t);
    });
    document.body.appendChild(box);
    return true;
  }
  function ferme() { const o = document.getElementById('jgch'); if (o) o.remove() }

  /* --- arène en ligne : l'allié choisi voyage avec l'action (« b3xyz » + « _4 ») --- */
  function code() { const g = G(); return g && g.asel ? '_' + g.units.indexOf(g.asel) : '' }
  function lire(a) {
    const g = G(), i = a.indexOf('_');
    if (i < 0) { if (g) g.asel = null; return a }
    if (g) g.asel = g.units[+a.slice(i + 1)] || null;
    return a.slice(0, i);
  }

  /* ---------- affichage ---------- */
  function phrase(id, tpl) {
    const s = JAUGE[id] || (tpl && tpl.npc ? PNJ[tpl.cls] : null);
    if (!s) return '';
    return `Se remplit surtout avec ${SOURCES[s].d} ; un peu aussi à chaque attaque et chaque coup reçu.`;
  }
  function tag(u) { const s = src(u); return s === 'ancien' ? '' : ' · ' + SOURCES[s].c }
  function txtAssist(A, a) {
    const p = Math.round(A.p * 100) + ' %', cib = a && a.t === 'enemy' ? 'la cible' : 'l’adversaire le plus affaibli';
    return A.m === 'choix' ? `un allié de ton choix frappe aussi ${cib} avec son attaque de base (${p})`
      : A.m === 'hasard' ? `un allié au hasard frappe aussi ${cib} avec son attaque de base (${p})`
        : `tous tes autres dragons frappent aussi avec leur attaque de base (${p} chacun)`;
  }
  function ab(c, h) {                                      // fiche : complète la liste des compétences
    if (!c || c.npc) return h;
    const p = phrase(c.id, c), A = ASSIST[c.id], L = lienDe(c.id), SV = B.SV, nom = id => (B.byId(id) || {}).name || id;
    let x = '';
    if (p) x += `<p class="jgf"><b>Jauge d’ultime :</b> ${p.charAt(0).toLowerCase() + p.slice(1)}</p>`;
    if (A) x += `<p class="jgf"><b>Assist (${A.k === 'ult' ? 'ultime' : 'compétence spéciale'}) :</b> ${txtAssist(A, c[A.k])}.</p>`;
    L.forEach(l => {
      const descL = (LIEN_TXT[l.ty || 'ult_assist'] || LIEN_TXT.ult_assist)(l);
      x += `<div class="jgf jglien"><b>Lien « ${esc(l.n)} »</b> <small>${descL}</small><span class="jgp">${l.ids.filter(i => i !== c.id).map(i => { const o = B.byId(i), own = SV && SV.owned && SV.owned[i];
        return `<span class="jgm${own ? '' : ' off'}" title="${esc(nom(i))}${own ? '' : ' (pas encore à toi)'}">${o ? B.pic(o) : ''}<small>${esc(nom(i))}</small></span>` }).join('')}</span></div>`;
    });
    return h + x;
  }
  function regles() {
    return `<li><b>Jauge d’ultime.</b> Chaque dragon la remplit à sa façon : dégâts infligés, coups reçus, soins, coups critiques, effets posés, adversaires mis à terre ou tours joués (voir sa fiche). Tout le monde gagne aussi un peu à chaque attaque et chaque coup reçu.</li>
<li><b>Assists.</b> Certaines compétences appellent un allié (choisi, au hasard, ou toute l’équipe) qui frappe aussi la cible avec son attaque de base, moins fort. Les liens (paires ou trios de dragons précis) frappent à 100 % quand l’un d’eux lance son ultime. Un assist n’en déclenche jamais un autre.</li>`;
  }

  /* ---------- démarrage : descriptions et compensation des compétences ---------- */
  const arr5 = v => Math.max(5, Math.round(v / 5) * 5);
  /* assists des ennemis (ex. caverne.js) : fusionne une table dans ASSIST ; parmi = alliés permis, max = assistants au plus (mode 'tous') */
  function assistPNJ(table) {
    Object.keys(table || {}).forEach(id => { ASSIST[id] = Object.assign({ r: 1 }, table[id]); if (B) prepare(id) });
  }
  function prepare(id) {
      const c = B.byId(id), A = ASSIST[id]; if (!c || !c[A.k] || c[A.k].jgPrep) return;
      const a = c[A.k]; a.jgPrep = 1;
      if (A.r < 1) {
        const f0 = a.f, r = A.r;
        a.f = function (u, t) { const s = u.atk, p = s * r, k0 = u.atkK || 1; u.atk = p; u.atkK = k0 * (r > 0 ? r : 1); try { return f0.apply(this, arguments) } finally { u.atk = u.atk === p || !(r > 0) ? s : u.atk / r; u.atkK = k0 } };
        a.d = a.d.replace(/(\d+)% de dégâts/g, (m, n) => arr5(+n * r) + '% de dégâts');
      }
      a.d = a.d.replace(/\s*$/, '') + ' Assist : ' + txtAssist(A, a) + '.';
  }
  function init(b) {
    B = b;
    Object.keys(ASSIST).forEach(prepare);
    if (!document.getElementById('jgcss')) {
      const st = document.createElement('style'); st.id = 'jgcss';
      st.textContent = `.jgf{margin:6px 0;font-size:13px;line-height:1.35}.jgf b{color:var(--gold)}
.jglien{display:block;padding:6px 8px;border:1px solid var(--line);border-radius:10px;background:rgba(255,255,255,.04)}
.jglien small{display:block;color:var(--muted);font-size:12px}.jgp{display:flex;gap:8px;margin-top:4px;flex-wrap:wrap}
.jgm{display:grid;justify-items:center;font-size:11px;gap:2px}.jgm .por{width:40px;height:40px}.jgm.off{opacity:.45;filter:grayscale(1)}
.jgch{position:fixed;left:50%;bottom:8px;transform:translateX(-50%);z-index:60;width:min(640px,calc(100vw - 16px));box-sizing:border-box;padding:8px 10px;border-radius:14px;border:2px solid var(--gold);background:rgba(22,13,44,.96);box-shadow:0 8px 30px rgba(0,0,0,.6);font-size:13px}
.jgch p{margin:0 0 6px}.jgch p small{display:block;color:var(--muted);font-size:11px}
.jgch .jgl{display:flex;gap:8px;flex-wrap:wrap}
.jgch button{display:flex;align-items:center;gap:6px;min-height:44px;min-width:44px;padding:4px 10px 4px 4px;border-radius:10px;border:2px solid var(--line);background:rgba(255,255,255,.08);color:inherit;font:inherit;font-size:13px;cursor:pointer}
.jgch button:hover,.jgch button:focus-visible{border-color:var(--gold)}
.jgch button .por{width:36px;height:36px;flex:none}.jgch button span{display:grid;text-align:left;font-weight:700}.jgch button small{font-weight:400;color:var(--muted);font-size:11px}
.jgch .jgno{margin-left:auto;padding:4px 14px}`;
      document.head.appendChild(st);
    }
  }

  window.Jauge = { init, assistPNJ, av, agir, coup, soin, eff, mort, esq, assist, choix, ferme, code, lire, tag, ab, regles, phrase, src, SOURCES, BASE, ANCIEN, JAUGE, PNJ, ASSIST, LIENS, LIEN_P, ASSISTANT };
})();
