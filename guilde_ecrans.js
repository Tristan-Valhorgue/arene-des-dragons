/* Arène des Dragons — écrans de la Guilde (Bastion, Campagne, Raid, Guilde et Trésor, panneau de groupe).
   guilde.js garde l'état (st), la sauvegarde et le serveur ; ce fichier dessine et répond aux boutons d'écran.
   Le groupe vient de window.Groupe (guilde_groupe.js) : si ce fichier manque ou si le serveur n'a pas la fonction, lien = 'absent'. */
(function () {
  'use strict';
  let E = null, _ = null, st = null;
  const VIDE = { lien: 'absent', membres: [], invitations: [], groupe: null, err: '' };
  const nb = n => (Math.round(+n) || 0).toLocaleString('fr-FR');
  const esc = s => _('esc')(String(s == null ? '' : s));
  const arr = a => Array.isArray(a) ? a : [];
  const pl = (n, mot) => `${nb(n)} ${mot}${n > 1 ? 's' : ''}`;
  const im = (k, c) => `<img class="ge-im${c ? ' ' + c : ''}" src="img/icons/${k}.webp?v=296" alt="" draggable="false">`;
  const pic = p => `<i class="pic pic-${p}"></i>`;

  const CRAYON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19z"/></svg><span>Changer</span>';

  /* ---------- le groupe ---------- */
  function grp() {
    try {
      const e = window.Groupe && typeof Groupe.etat === 'function' && Groupe.etat();
      if (e) return { lien: e.lien || 'absent', membres: arr(e.membres), invitations: arr(e.invitations), groupe: e.groupe || null, err: e.err || '' };
    } catch (er) { }
    return VIDE;
  }
  function quota(mode, n) { try { return arr(Groupe.quota(mode, n)) } catch (e) { return [] } }
  function places(g) { if (g && g.max) return g.max | 0; try { return Math.max.apply(0, Object.keys(Groupe.QUOTA.raid).map(Number)) || 5 } catch (e) { return 5 } }
  const maxSeul = () => quota('raid', 1)[0] || 5;
  const iRaid = v => { const i = typeof v === 'string' && !/^\d+$/.test(v) ? E.RAIDS.findIndex(r => r.id === v) : +v; return E.RAIDS[i] ? i : 0 };
  const iTier = v => E.TIERS[+v] ? +v : 0;
  const chapitre = id => E.CAMP_COOP.find(c => c.stages.some(s => s.id === id)) || E.CAMP_COOP[0];
  const etape = id => { for (const c of E.CAMP_COOP) for (const s of c.stages) if (s.id === id) return s; return E.CAMP_COOP[0].stages[0] };
  const nbEtapes = () => E.CAMP_COOP.reduce((a, c) => a + c.stages.length, 0);
  const cibleTxt = (mode, c) => { c = c || {}; return mode === 'raid' ? `${E.RAIDS[iRaid(c.raid)].name}, ${E.TIERS[iTier(c.tier)].name}` : `étape ${c.etape | 0}, ${etape(c.etape | 0).n}` };
  const nomMode = m => m === 'raid' ? 'Raid' : 'Campagne';

  /* ---------- missions : du jour et de la semaine (les compteurs m1..m4 d'avant restent) ---------- */
  const QUOT = [
    { id: 'q1', k: 'don', t: 'Fais une offrande au Trésor', but: 1, rew: { gold: 200 }, jet: 15 },
    { id: 'q2', k: 'm1', t: 'Livre un Raid, seul ou en groupe', but: 1, rew: { gold: 300, pearl: 5 }, jet: 25 },
    { id: 'q3', k: 'm3', t: 'Terrasse 15 ennemis en Raid', but: 15, rew: { steel: 10, medal: 5 }, jet: 20 }
  ];
  const HEBDO = [
    { id: 'h1', k: 'm4', t: 'Gagne 4 étapes de Campagne', but: 4, rew: { gold: 1000, pearl: 25, medal: 30 }, jet: 100 },
    { id: 'h2', k: 'm2', t: 'Entame 3 boss de Raid à 25 % ou plus', but: 3, rew: { gold: 800, pearl: 20, gems: 10 }, jet: 100 },
    { id: 'h3', k: 'eq', t: 'Livre 3 combats en groupe', but: 3, rew: { steel: 40, medal: 20 }, jet: 80 }
  ];
  const MOTS = { gold: 'or', pearl: 'perles', gems: 'gemmes', steel: 'acier', medal: 'médailles' };
  const ICO = { gold: 'res_gold', pearl: 'res_pearl', gems: 'res_gem', steel: 'res_steel', medal: 'res_medal', tokens: 'res_guild_tok', chest: 'sh_chest_or' };
  const gain = (k, v) => `<span class="ge-g" title="${MOTS[k] || (k === 'chest' ? 'coffre d’or' : 'jetons de guilde')}">${im(ICO[k])}${k === 'chest' ? 'Coffre d’or' : nb(v)}</span>`;
  const gains = (r, jet) => Object.keys(r).filter(k => ICO[k] && r[k]).map(k => gain(k, r[k])).join('') + (jet ? gain('tokens', jet) : '');
  function semaine(d) {   // lundi de la semaine, AAAA-MM-JJ
    const x = d ? new Date(d) : new Date(), p = n => ('0' + n).slice(-2);
    x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate());
  }
  function periode(gm, champ, cle) {
    let o = gm[champ];
    const mal = !o || typeof o !== 'object' || typeof o.d !== 'string' || !o.p || typeof o.p !== 'object' || !o.c || typeof o.c !== 'object';
    // une horloge reculée ne redonne rien ; une date absurde (plus de 8 jours d'avance) est oubliée
    if (mal || o.d < cle || Date.parse(o.d) - Date.parse(cle) > 8 * 864e5) o = gm[champ] = { d: cle, p: {}, c: {} };
    return o;
  }
  function missionsSave(gm) { periode(gm, 'mj', E.gldToday()); periode(gm, 'mh', semaine()) }
  function compte(gm, k, n) {
    missionsSave(gm); const plus = q => { gm.mj.p[q] = (gm.mj.p[q] | 0) + n; gm.mh.p[q] = (gm.mh.p[q] | 0) + n };
    plus(k);
    if (k === 'm1' || k === 'm4') { const g = grp().groupe; if (g && arr(g.joueurs).length > 1) plus('eq') }
  }
  function listeMissions(gm) {
    missionsSave(gm);
    const f = (l, o, t) => l.map(m => { const n = Math.min(m.but, o.p[m.k] | 0); return { m, n, per: t, fait: n >= m.but, pris: !!o.c[m.id] } });
    const l = f(QUOT, gm.mj, 'j').concat(f(HEBDO, gm.mh, 's'));
    // une mission de l'ancienne liste, terminée et jamais réclamée, reste à prendre
    E.MISSIONS.forEach(a => { if ((gm[a.id] | 0) >= a.goal && !(gm.cl && gm.cl[a.id])) l.push({ m: { id: a.id, t: a.t, but: a.goal, rew: a.rew, jet: 100, anc: 1 }, n: a.goal, per: 'a', fait: true, pris: false }) });
    return l;
  }
  const aPrendre = gm => listeMissions(gm).filter(x => x.fait && !x.pris);
  function pret(gm) { return (Guilde.faitLe(gm.donDay, E.gldToday()) ? 0 : 1) + aPrendre(gm).length }
  function donne(gm, x) {
    const SV = _('SV'), m = x.m, r = m.rew;
    if (m.anc) gm.cl[m.id] = 1; else (x.per === 'j' ? gm.mj : gm.mh).c[m.id] = 1;
    SV.gold += r.gold | 0; SV.pearl = (SV.pearl | 0) + (r.pearl | 0); SV.gems += r.gems | 0; SV.steel = (SV.steel | 0) + (r.steel | 0); SV.medal = (SV.medal | 0) + (r.medal | 0);
    gm.tokens = (gm.tokens | 0) + m.jet; gm.gxp = (gm.gxp | 0) + (m.anc ? 40 : x.per === 'j' ? 15 : 60);
  }
  function offrande(gm) {
    const SV = _('SV'), td = E.gldToday(); if (Guilde.faitLe(gm.donDay, td)) return 0;
    gm.donDay = td; gm.tokens = (gm.tokens | 0) + 120; gm.gxp = (gm.gxp | 0) + 60; SV.gold += 600; compte(gm, 'don', 1); return 1;
  }

  /* ---------- morceaux communs ---------- */
  const portrait = (id, l, cls) => { const c = _('byId')(id); return c ? `<span class="ge-po${cls ? ' ' + cls : ''}" title="${esc(c.name)}${l ? ', niveau ' + (l | 0) : ''}">${_('pic')(c)}${l ? `<u>${l | 0}</u>` : ''}</span>` : '' };
  const ennemis = s => { const vus = {}, l = []; s.waves.forEach(w => w.forEach(x => { const id = typeof x === 'string' ? x : x.id; if (!vus[id]) { vus[id] = 1; l.push(id) } })); return l };
  function cadre(corps, o) {
    o = o || {};
    const v = st.srv.v, g = v && v.guilde, gm = g ? E.ensureSave() : null, now = Date.now(), n = gm ? E.ready() : 0;
    if (st.note) { st.noteAff = { t: st.note, bad: st.noteBad, fin: now + 4500 }; st.note = ''; st.noteBad = 0 }
    if (st.noteAff && st.noteAff.fin < now) st.noteAff = null;
    if (gm) window.Bastion?.actualiser();
    let nav = '';
    if (gm) {
      const e = grp(), gr = e.groupe, bq = window.GuildeBoutique && GuildeBoutique.pret ? (() => { try { return GuildeBoutique.pret() | 0 } catch (er) { return 0 } })() : 0;
      const ong = [['hub', 'Bastion', 'qg_sanctuaire', e.invitations.length], ['camp', 'Campagne', 'qg_camp', gr && gr.mode === 'camp' ? '•' : 0], ['raid', 'Raids', 'qg_pvp', gr && gr.mode === 'raid' ? '•' : 0], ['guild', 'Membres', 'qg_guilde', 0], ['shop', 'Trésor', 'qg_shop', n + bq + Number(eligible(collectif()))]];
      nav = `<nav class="ge-nav">${ong.map(t => `<button class="gld-tab${st.tab === t[0] ? ' on' : ''}" data-x="gld:tab:${t[0]}">${im(t[2])}<span>${t[1]}</span>${t[3] ? `<span class="gbdg${t[3] === '•' ? ' pt' : ''}">${t[3] === '•' ? '' : t[3]}</span>` : ''}</button>`).join('')}</nav>`;
    }
    const nv = gm ? E.gldLvlInfo(gm.gxp) : null;
    return `<div class="gld-wrap ge">
      <header class="gld-top" data-z="top">
        <button class="ge-ret" data-go="home" aria-label="Retour à l’accueil"><svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></svg><span>Accueil</span></button>
        ${g ? `<div class="ge-id"><span class="ge-bl">${esc(g.sigle)}</span><div><b>${esc(g.nom)}</b><small>Niveau ${nv.lv}<i class="ge-nv"><em style="width:${nv.pct}%"></em></i></small></div></div>` : `<div class="ge-id"><div><b>Bastion de Guilde</b><small>La citadelle de ta guilde</small></div></div>`}
        ${nav || '<i class="ge-nav"></i>'}
        ${gm ? `<span class="ge-jet" title="Jetons de guilde, à dépenser dans la Boutique de guilde">${im('res_guild_tok')}<b>${nb(gm.tokens | 0)}</b></span>` : ''}
      </header>
      <div class="ge-toasts" data-z="toast">${st.noteAff ? `<div class="gld-toast${st.noteAff.bad ? ' bad' : ''}">${esc(st.noteAff.t)}</div>` : ''}</div>
      <div class="gld-mid open ge-mid ge-t-${o.t || st.tab}">${corps}</div>
    </div>`;
  }
  const boite = (titre, corps) => `<section class="ge-seul gld-panel"><h3>${titre}</h3>${corps}</section>`;

  /* ---------- sans compte, serveur muet, sans guilde ---------- */
  function horsLigne() {
    return cadre(boite('Il te faut un compte en ligne', `<p>La Guilde se joue avec d’autres dresseurs : campagne à plusieurs, Raids, boutique de jetons. Ta partie reste la même, elle est seulement enregistrée en ligne.</p>
      <div class="ge-act"><button class="btn big" data-go="compte">${E.monNom() ? 'Ouvrir mon compte' : 'Me connecter'}</button><button class="btn ghost" data-go="home">Plus tard</button></div>`), { t: 'seul' });
  }
  function attente(err, busy) {
    if (!err) return cadre(boite('Bastion de Guilde', `<p class="ge-charge"><i></i>On ouvre les portes…</p>`), { t: 'seul' });
    return cadre(boite(err === 'session' ? 'Reconnecte-toi' : 'Le serveur ne répond pas', `<p>${err === 'session' ? 'Ta session a expiré. Reconnecte-toi pour retrouver ta guilde.' : 'Impossible de charger ta guilde pour l’instant. Rien n’est perdu : tes jetons et ta progression sont dans ta partie.'}</p>
      <div class="ge-act">${err === 'session' ? '<button class="btn big" data-go="compte">Me reconnecter</button>' : `<button class="btn big" data-x="gld:refresh"${busy ? ' disabled' : ''}>${busy ? 'On réessaie…' : 'Réessayer'}</button>`}<button class="btn ghost" data-go="home">Accueil</button></div>`), { t: 'seul' });
  }
  function sansGuilde() {
    const occ = st.act ? ' disabled' : '', val = id => esc(st.f[id] || '');
    return cadre(`<section class="ge-seul ge-deux gld-panel"><div><h3>Rejoindre une guilde</h3><p>Demande le code d’invitation (6 caractères) à un membre.</p>
        <input id="gld-code" class="gld-inp code" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="CODE" aria-label="Code d’invitation" value="${val('gld-code')}">
        <button class="btn big" data-x="gld:joinCode"${occ}>Rejoindre</button></div>
      <div><h3>Fonder la tienne</h3><p>Tu en seras le chef et tu recevras un code à partager.</p>
        <input id="gld-name" class="gld-inp" maxlength="20" autocomplete="off" placeholder="Nom de la guilde" aria-label="Nom de la guilde" value="${val('gld-name')}">
        <input id="gld-tag" class="gld-inp" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="Sigle, 2 à 4 lettres" aria-label="Sigle" value="${val('gld-tag')}">
        <button class="btn ghost" data-x="gld:create"${occ}>Fonder ma guilde</button></div></section>`, { t: 'seul' });
  }

  /* ---------- invitations reçues ---------- */
  function invitations(e) {
    if (!e.invitations.length) return '';
    return e.invitations.map(v => `<div class="ge-inv"><span class="ge-cd" role="timer" aria-label="Temps restant" data-cd="${esc(v.id)}"></span>
      <div><b>${esc(v.de)} t’invite</b><small>${nomMode(v.mode)} : ${esc(cibleTxt(v.mode, v.cible))}${v.nb ? ` · ${pl(v.nb | 0, 'joueur')} dans le groupe` : ''}</small></div>
      <button class="btn" data-x="gld:gRejoindre:${esc(v.id)}">Rejoindre la partie</button><button class="btn ghost" data-x="gld:gRefuser:${esc(v.id)}">Plus tard</button></div>`).join('');
  }

  /* ---------- liste « qui inviter » ---------- */
  function ligneMembre(m, e, large) {
    const g = e.groupe, dedans = g && arr(g.joueurs).some(j => E.memeNom(j.nom, m.nom)), plein = g && arr(g.joueurs).length >= places(g);
    const choix = !g && large && st.choix && E.memeNom(st.choix, m.nom);
    let b = '';
    if (m.enLigne && e.lien === 'ok') {
      if (dedans) b = '<em class="ok">Dans ton groupe</em>';
      else if (st.invApres && E.memeNom(st.invApres.nom, m.nom) || m.invite === 'attente') b = `<em>${pic('sab')} Invité</em>`;
      else if (m.invite === 'refuse') b = '<em class="non">Pas maintenant</em>';
      else if (m.occupe === 'combat') b = '';   // il finit d'abord son combat
      else if (g && g.enCombat || plein) b = `<button class="btn ghost" disabled>${plein ? 'Complet' : 'Inviter'}</button>`;
      else if (g) b = `<button class="btn" data-x="gld:gInviter:${esc(m.nom)}" aria-label="Inviter ${esc(m.nom)}">Inviter</button>`;
      else if (!choix) b = `<button class="btn" data-x="gld:choix:${esc(m.nom)}" aria-label="Inviter ${esc(m.nom)}">Inviter</button>`;
    }
    const etat = !m.enLigne ? 'hors ligne' : m.occupe === 'combat' ? 'en combat' : m.occupe === 'groupe' ? 'dans un groupe' : 'en ligne';
    return `<div class="ge-mb${m.enLigne ? ' la' : ''}"><i class="ge-pt${m.occupe ? ' oc' : ''}"></i><div><b>${esc(m.nom)}</b><small>${m.niveau ? `Niv. ${m.niveau | 0} · ` : ''}${etat}</small></div>${b}</div>${choix ? `<div class="ge-ch"><span>L’inviter pour</span><button class="btn" data-x="gld:inv:camp">Campagne</button><button class="btn" data-x="gld:inv:raid">Raid</button></div>` : ''}`;
  }
  const triMembres = l => l.slice().sort((a, b) => (b.enLigne ? 1 : 0) - (a.enLigne ? 1 : 0) || (a.occupe ? 1 : 0) - (b.occupe ? 1 : 0) || String(a.nom).localeCompare(String(b.nom)));

  /* ---------- LE PANNEAU DE GROUPE (Campagne et Raid) ---------- */
  function place(j, g, i) {
    const moi = j.place === g.moi, chef = j.place === g.chef, d = arr(j.dragons), q = Math.max(j.quota | 0, d.length);
    let ds = ''; for (let k = 0; k < q; k++) ds += d[k] ? portrait(d[k].id, d[k].l) : '<span class="ge-po vide"></span>';
    const etat = !j.la ? '<em class="non">Déconnecté</em>' : chef ? `<em class="or">${pic('cou')} Chef</em>` : j.pret ? '<em class="ok">Prêt</em>' : '<em>Se prépare</em>';
    return `<div class="ge-pl${moi ? ' moi' : ''}${j.pret || chef ? ' pret' : ''}${j.la ? '' : ' off'}"><div class="ge-pl-n"><b>${esc(j.nom)}</b><small>${moi ? 'toi' : 'niv. ' + (j.niveau | 0)}</small>${etat}</div>
      <div class="ge-pl-d">${ds}${moi && !g.enCombat ? `<button class="ge-mini" data-x="gld:gDragons" title="Changer mes dragons" aria-label="Changer mes dragons">${CRAYON}</button>` : g.moi === g.chef && !moi && !g.enCombat ? `<button class="ge-x" data-x="gld:gExclure:${j.place}" title="Retirer du groupe" aria-label="Retirer ${esc(j.nom)} du groupe">×</button>` : ''}</div></div>`;
  }
  function placeVide(txt, x, cls) { return `<button class="ge-pl vide${cls || ''}" data-x="${x}"><span class="ge-plus">+</span>${txt}</button>` }
  function monEquipe(mode, n) {
    const gm = E.ensureSave(), l = gm.t.slice(0, n);
    return `<div class="ge-pl moi"><div class="ge-pl-n"><b>${esc(E.monNom() || 'Toi')}</b><small>toi</small></div><div class="ge-pl-d">${l.map(id => portrait(id, _('SV').owned[id] && _('SV').owned[id].l)).join('')}<button class="ge-mini" data-x="gld:equipe" title="Changer mes dragons" aria-label="Changer mes dragons">${CRAYON}</button></div></div>`;
  }
  function panneau(mode) {
    const e = grp(), g = e.groupe, err = e.err ? `<p class="gld-warn">${esc(e.err)}</p>` : '';
    const code = `<div class="ge-code" style="flex-wrap:wrap"><input id="gld-live-code" class="gld-inp code" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="CODE" aria-label="Code du groupe" value="${esc(st.f['gld-live-code'] || '')}"><button class="btn ghost" data-x="gld:gCode">Rejoindre la partie</button></div>`;
    if (g && g.mode !== mode) {
      const ici = mode === 'raid' ? `${st.raidIdx}.${st.tierIdx}` : sel();
      return `<section class="ge-gr" data-z="gr"><h3>Ton groupe est au ${g.mode === 'raid' ? 'Raid' : 'combat ailleurs'}</h3><div class="ge-gr-c gld-def"><p>Ton groupe (${pl(arr(g.joueurs).length, 'joueur')}) prépare : ${nomMode(g.mode)}, ${esc(cibleTxt(g.mode, g.cible))}.</p></div>
        <div class="ge-bas"><button class="btn big" data-x="gld:tab:${g.mode}">Retrouver le groupe</button>${g.moi === g.chef && !g.enCombat ? `<button class="btn ghost" data-x="gld:gCible:${ici}">L’amener ici</button>` : ''}</div></section>`.replace('est au combat ailleurs', 'est en Campagne');
    }
    if (st.liste && e.lien === 'ok' && g) {
      const l = triMembres(e.membres.filter(m => !arr(g.joueurs).some(j => E.memeNom(j.nom, m.nom)))), on = l.filter(m => m.enLigne);
      return `<section class="ge-gr" data-z="gr"><h3>Inviter<button class="ge-x" data-x="gld:liste:0" aria-label="Fermer la liste">×</button></h3>
        <div class="ge-gr-c gld-def">${on.length ? on.map(m => ligneMembre(m, e)).join('') : '<p>Personne d’autre n’est en ligne pour l’instant.</p>'}${l.length > on.length ? `<p class="ge-st">Hors ligne</p>${l.filter(m => !m.enLigne).map(m => ligneMembre(m, e)).join('')}` : ''}</div>
        <div class="ge-bas"><p>Il n’apparaît pas ? Donne-lui le code <b class="ge-cod">${esc(g.code)}</b></p><button class="btn ghost" data-x="gld:liste:0">Retour au groupe</button></div></section>`;
    }
    if (g) {
      const js = arr(g.joueurs), n = js.length, max = places(g), chef = g.moi === g.chef, moi = js.find(j => j.place === g.moi) || {}, c = js.find(j => j.place === g.chef);
      const att = e.membres.filter(m => m.invite === 'attente' && !js.some(j => E.memeNom(j.nom, m.nom))).slice(0, max - n);
      let vides = att.map(m => `<div class="ge-pl att"><div class="ge-pl-n"><b>${esc(m.nom)}</b><em>${pic('sab')} Invitation envoyée</em></div></div>`).join('');
      if (n + att.length < max) vides += g.enCombat ? '<div class="ge-pl vide off">Place libre</div>' : placeVide('Inviter', 'gld:liste:1');
      const q = quota(g.mode, n), tot = q.reduce((a, b) => a + b, 0);
      const lance = g.mode === 'raid' ? 'Lancer le Raid' : `Lancer l’étape ${g.cible && g.cible.etape | 0}`;
      const bas = g.enCombat ? '<button class="btn big" disabled>Combat en cours…</button>'
        : chef ? `<button class="btn big" data-x="gld:gLancer"${g.peutLancer ? '' : ' disabled'}>${lance}</button><p>${g.peutLancer ? bonus(n) : esc(g.pourquoi || 'Le groupe n’est pas encore prêt.')}</p>`
          : `<button class="btn big${moi.pret ? ' ge-ok' : ''}" data-x="gld:gPret">${moi.pret ? 'Prêt ! (toucher pour annuler)' : 'Je suis prêt'}</button><p>${moi.pret ? `${esc(c ? c.nom : 'Le chef')} lance quand tout le monde est prêt.` : `Choisis tes dragons, puis préviens ${esc(c ? c.nom : 'le chef')}.`}</p>`;
      return `<section class="ge-gr" data-z="gr"><h3>Groupe <span>${n}/${max}</span><button class="ge-lien" data-x="gld:gCopier" title="Copier le code du groupe">Code <b class="ge-cod">${esc(g.code)}</b></button><button class="ge-lien" data-x="gld:gQuitter">Quitter</button></h3>
        ${tot ? `<p class="ge-qu">À ${pl(n, 'joueur')} : ${tot} dragons, dont <b>${moi.quota | 0} à toi</b>.</p>` : ''}
        <div class="ge-gr-c gld-def">${js.map((j, i) => place(j, g, i)).join('')}${vides}</div><div class="ge-bas">${err}${bas}</div></section>`;
    }
    /* pas de groupe */
    const inv = invitations(Object.assign({}, e, { invitations: e.invitations.filter(v => v.mode === mode) }));
    const absent = e.lien === 'absent' || e.lien === 'non', max = places(null), rd = mode === 'raid';
    let corps = monEquipe(mode, rd ? maxSeul() : (quota('camp', 2)[0] || 3));
    if (absent) corps += `<p class="ge-info">${e.lien === 'non' ? 'Les groupes ont besoin de la liaison avec le serveur : elle n’est pas ouverte.' : 'Les groupes ne sont pas encore ouverts sur le serveur du jeu.'} ${rd ? 'En attendant, tu peux attaquer seul.' : 'La Campagne se joue à plusieurs : elle ouvrira en même temps.'}</p>`;
    else if (!rd) corps += '<p class="ge-info">Crée un groupe, puis invite un membre en ligne ou partage le code.</p>';
    const former = absent ? '' : `<button class="btn${rd ? '' : ' big'}" data-x="gld:former:${mode}"${e.lien === 'connexion' ? ' disabled' : ''}>${e.lien === 'connexion' ? 'Connexion…' : 'Former un groupe'}</button>`;
    return `<section class="ge-gr" data-z="gr"><h3>${rd ? 'Ton équipe' : 'Ton groupe'}</h3>${inv}
      <p class="ge-qu">${rd ? 'Seul avec tes dragons, ou à plusieurs pour en aligner plus.' : 'La Campagne se joue de 2 à 5 joueurs.'}</p>
      <div class="ge-gr-c gld-def">${corps}</div>
      <div class="ge-bas">${err}<div class="ge-2b">${rd ? `<button class="btn big" data-x="gld:goRaid">Attaquer seul</button>` : ''}${former}</div>${absent ? '' : code}</div></section>`;
  }
  const bonus = n => n > 1 ? `Butin de groupe : +${Math.round((E.multiplicateur(n) - 1) * 100)} %.` : 'Prêt au départ.';

  /* ---------- Bastion ---------- */
  function raidMoment(gm) { for (let t = 0; t < E.TIERS.length; t++) for (let r = 0; r < E.RAIDS.length; r++) if ((gm.best[E.RAIDS[r].id + '_t' + E.TIERS[t].id] | 0) < 100) return [r, t]; return [E.RAIDS.length - 1, E.TIERS.length - 1] }
  /* Le serveur reste la seule source des points et du coffre collectif. */
  const collectif = () => window.Bastion?.etat() || null;
  const statut = () => esc(window.Bastion?.info() || '');
  const couleur = c => /^#[a-f0-9]{6}$/i.test(c) ? c : '#653ba1';
  const signes = { dragon: '🐉 Dragon', couronne: '👑 Couronne', flamme: '🔥 Flamme', etoile: '⭐ Étoile' };
  const dateCourte = t => t > 0 ? new Date(t * 1000).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'inconnue';
  const contribution = (b, nom) => arr(b?.membres).find(m => E.memeNom(m.nom, nom));
  const eligible = b => !!(b && b.objectif > 0 && b.total >= b.objectif && !b.recu && contribution(b, E.moi().nom)?.points > 0 && b.fin * 1000 > Date.now());
  function objectif(b) {
    if (!b) return `<div class="ge-objective"><small>${statut() || 'Objectif collectif indisponible pour le moment.'}</small></div>`;
    const manque = Math.max(0, b.objectif - b.total);
    const bilan = b.fin * 1000 <= Date.now() ? 'Semaine terminée' : manque ? `Encore ${pl(manque, 'point')}` : 'Objectif atteint';
    return `<div class="ge-objective">${bilan}<span>${nb(b.total)} / ${nb(b.objectif)} pts</span>
      <progress aria-label="Objectif collectif" value="${+b.total}" max="${+b.objectif}"></progress>
      <small>Fin le ${dateCourte(b.fin)} · Tes points : ${nb(contribution(b, E.moi().nom)?.points)}</small></div>`;
  }
  function banniere(b) {
    const n = Math.min(5, Math.max(1, b.niveau | 0)), signe = Object.prototype.hasOwnProperty.call(signes, b.embleme) ? signes[b.embleme] : signes.dragon;
    const tours = [46, 26, 66, 6, 86].slice(0, n).map((x, i) => {
      const h = [34, 24, 24, 16, 16][i];
      return `<g transform="translate(${x} ${51 - h})"><path fill="#69568a" stroke="#ffe2a2" d="M0 0h16v${h}H0z"/><path fill="var(--fanion)" stroke="#ffe2a2" d="M-2 0L8 -13 18 0Z"/><path stroke="#ffdb80" stroke-width="3" d="M8 5v6"/></g>`;
    }).join('');
    return `<section class="ge-fanion" style="--fanion:${couleur(b.couleur)}">
      <svg viewBox="0 0 108 54" aria-hidden="true"><path fill="#4a385b" stroke="#dfbc86" d="M5 51V40h98v11z"/>${tours}<path fill="#21182f" stroke="#ffdd91" d="M49 51V41q5-9 10 0v10"/></svg>
      <div><h3><span title="${signe}">${signe.split(' ')[0]}</span> Citadelle ${n}/5</h3>
      <small>Message du chef</small></div><p>${esc(b.message || 'Aucun message pour le moment.')}</p>
      ${E.moi().role === 'chef' ? '<button class="ge-lien" data-x="gld:fanion">Modifier la bannière et le message</button>' : ''}</section>`;
  }
  function personnaliser() {
    const b = collectif();
    if (!b || E.moi().role !== 'chef') return;
    const d = document.createElement('dialog');
    d.className = 'raid-manuel ge-edition';
    d.innerHTML = `<form><h2>Bannière de guilde</h2>
      <label>Emblème<select name="embleme">${Object.entries(signes).map(([k, v]) => `<option value="${k}"${k === b.embleme ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>Couleur<input name="couleur" type="color" value="${couleur(b.couleur)}"></label>
      <label>Message du chef · 180 caractères maximum<input name="message" maxlength="180" autocomplete="off"></label>
      <p role="status"></p><div><button type="button" class="btn ghost">Annuler</button><button type="submit" class="btn">Enregistrer</button></div></form>`;
    const form = d.querySelector('form'), envoyer = form.querySelector('[type=submit]');
    form.elements.message.value = b.message || '';
    d.onclose = () => d.remove();
    form.querySelector('[type=button]').onclick = () => d.close();
    form.onsubmit = async ev => {
      ev.preventDefault();
      if (envoyer.disabled) return;
      if (collectif()?.clan !== b.clan) { form.querySelector('p').textContent = 'Guilde indisponible. Rouvre la bannière.'; return }
      envoyer.disabled = true;
      try { await Bastion.personnaliser(Object.fromEntries(new FormData(form))); d.close() }
      catch (err) { form.querySelector('p').textContent = Bastion.info() || err.message; envoyer.disabled = false }
    };
    document.body.appendChild(d); d.showModal();
  }
  function historique(b) {
    if (!b) return '';
    const items = arr(b.historique).slice().sort((a, c) => c.date - a.date);
    return `<h4>Activité de la guilde</h4>${items.map(h => `<div class="ge-evenement"><small>${dateCourte(h.date)}${h.points > 0 ? ' · +' + nb(h.points) + ' pts' : ''}</small><b>${esc(h.nom)}</b> ${esc(h.texte)}</div>`).join('') || '<p>Aucune activité enregistrée.</p>'}`;
  }
  function bastion() {
    const gm = E.ensureSave(), e = grp(), g = e.groupe, n = pret(gm), fini = (gm.camp | 0) >= nbEtapes(), et = etape(Math.min(nbEtapes(), (gm.camp | 0) + 1)), rm = raidMoment(gm), rd = E.RAIDS[rm[0]], tr = E.TIERS[rm[1]], best = gm.best[rd.id + '_t' + tr.id] | 0;
    const carte = (img, t, s, b, cls) => `<div class="ge-af${cls || ''}"${img ? ` style="--im:url(${img})"` : ''}><div><b>${t}</b><small>${s}</small></div>${b}</div>`;
    const af = [], solo = !g && (e.lien === 'absent' || e.lien === 'non');
    if (g) af.push(carte('', g.enCombat ? 'Ton groupe est au combat' : `Ton groupe t’attend (${arr(g.joueurs).length}/${places(g)})`, `${nomMode(g.mode)} : ${esc(cibleTxt(g.mode, g.cible))}`, `<button class="btn" data-x="gld:tab:${g.mode}">Retrouver le groupe</button>`, ' gr'));
    if (!g && !solo) af.push(carte('img/guilde/carte.webp', fini ? 'Campagne terminée' : `Campagne : étape ${et.id}`, fini ? 'Rejoue une étape avec ta guilde.' : esc(et.n) + ' · 2 à 5 joueurs', `<button class="btn big" data-x="gld:tab:camp">${fini?'Rejouer':'Continuer'}</button>`, ' im'));
    if (!g) af.push(carte(`img/guilde/${rd.id}.webp`, `Raid : ${rd.name}`, `${tr.name} · ${best ? `record ${best} %` : 'jamais tenté'} · 1 à 5 joueurs`, `<button class="btn ${solo?'big':'ghost'}" data-x="gld:raidm:${rm[0]}.${rm[1]}">Voir le raid</button>`, ' im'));
    if (n) af.push(carte('', n > 1 ? `${n} récompenses à prendre` : 'Une récompense à prendre', !Guilde.faitLe(gm.donDay, E.gldToday()) ? 'L’offrande du jour est arrivée au Trésor.' : 'Missions accomplies.', '<button class="btn" data-x="gld:tout">Réclamer</button>', ' tr'));
    const b = collectif(), on = e.lien === 'ok' ? triMembres(e.membres.filter(m => m.enLigne && !E.memeNom(m.nom, E.moi().nom))) : [];
    const dr = `<h3>En ligne <span>${on.length}</span><button class="ge-lien" data-x="gld:tab:guild">Membres</button></h3>
      <div class="ge-gr-c gld-def">${on.slice(0, 3).map(m => ligneMembre(m, e, 1)).join('') || `<p>${e.lien === 'ok' ? 'Aucun autre membre connecté.' : 'Invitations indisponibles. Le raid solo reste accessible.'}</p>`}
      ${historique(b)}</div>`;
    return `<div class="ge-invs" data-z="inv">${invitations(e)}</div><div class="ge-hub"><section class="ge-faire" data-z="af"><div class="gld-def">${b ? banniere(b) : ''}${objectif(b)}${b && statut() ? `<div class="ge-objective"><small>${statut()}</small></div>` : ''}<div class="ge-raccourcis"><button class="btn ghost" data-x="gld:tab:shop">${eligible(b) ? "Voir le coffre" : "Coffre collectif"}</button><button class="btn ghost" data-x="gld:${g ? 'gDragons' : 'equipe'}"${g?.enCombat ? ' disabled' : ''}>Équipe</button></div><button class="btn" data-x="gld:salon">Chat · Dons et échanges</button>${af.join('')}</div></section><section class="ge-gr ge-la" data-z="la">${dr}${e.err ? `<div class="ge-bas"><p class="gld-warn">${esc(e.err)}</p></div>` : ''}</section></div>`;
  }

  /* ---------- Campagne ---------- */
  const PTS = [[11, 80], [17.5, 67], [11.5, 56], [20, 49], [27, 62], [35, 71], [40.5, 57], [49, 67], [56, 56], [61.5, 45], [69.5, 57], [75.5, 71], [82, 59], [87.5, 72], [93.5, 47]];
  function sel() {
    const g = grp().groupe, gm = E.ensureSave(), max = Math.min(nbEtapes(), (gm.camp | 0) + 1);
    if (g && g.mode === 'camp' && g.cible && g.cible.etape) return g.cible.etape | 0;
    if (!st.campSel || st.campSel > max) st.campSel = max;
    return st.campSel;
  }
  function campagne() {
    const gm = E.ensureSave(), fait = gm.camp | 0, tot = nbEtapes(), max = Math.min(tot, fait + 1), s = sel(), dej = gm.cw.includes(s), S = etape(s), ch = chapitre(s), g = grp().groupe, W = 1400, H = 672;
    const mul = E.multiplicateur(g && g.mode === 'camp' ? arr(g.joueurs).length : 1), or = E.gldLvlInfo(gm.gxp).goldPct;
    const butin = E.butinCamp(S, !dej, mul, or);
    const P = PTS.map(p => [p[0] * W / 100, p[1] * H / 100]);
    const trace = (a, b) => { let d = ''; for (let i = a; i < b; i++) { const p = P[i], q = P[i + 1], mx = (p[0] + q[0]) / 2, dy = (i % 2 ? 1 : -1) * 16; d += `M${p[0]} ${p[1]}Q${mx} ${(p[1] + q[1]) / 2 + dy} ${q[0]} ${q[1]}` } return d };
    const noeuds = []; E.CAMP_COOP.forEach(c => c.stages.forEach(x => {
      const p = PTS[x.id - 1] || [50, 50], lock = x.id > max, ok = x.id <= fait, boss = x.boss && x.waves[x.waves.length - 1][0].id;
      noeuds.push(`<button class="ge-nd${boss ? ' boss' : ''}${ok ? ' ok' : ''}${lock ? ' ver' : ''}${x.id === max && !ok ? ' ici' : ''}${x.id === s ? ' sel' : ''}" style="left:${p[0]}%;top:${p[1]}%" data-x="gld:campsel:${x.id}"${lock ? ' disabled' : ''} aria-label="Étape ${x.id}, ${esc(x.n)}${lock ? ', fermée' : ok ? ', gagnée' : ''}">${boss && _('byId')(boss) ? _('pic')(_('byId')(boss)) : ''}<b>${lock && !boss ? pic('cad') : x.id}</b></button>`);
    }));
    const prem = c => c.stages[0].id, chs = E.CAMP_COOP.map((c, i) => `<div class="ge-chn${prem(c) > max ? ' ver' : ''}" style="left:${[1.5, 35, 68][i]}%"><b>${esc(c.title.split(' — ')[1] || c.title)}</b><small>${Math.max(0, Math.min(c.stages.length, fait - prem(c) + 1))}/${c.stages.length}</small></div>`).join('');
    const nuit = max < 6 ? 'linear-gradient(90deg,transparent 33%,rgba(8,5,20,.72) 42%)' : max < 11 ? 'linear-gradient(90deg,transparent 65%,rgba(8,5,20,.72) 74%)' : 'none';
    const dg = g && g.mode === 'camp' ? [].concat.apply([], arr(g.joueurs).map(j => arr(j.dragons).map(d => d.l | 0))) : gm.t.map(id => (_('SV').owned[id] || {}).l | 0), moy = dg.length ? Math.max(5, Math.round(dg.reduce((a, b) => a + b, 0) / dg.length)) : 5;
    const nivE = Math.max(4, moy + (S.lvOff | 0)), nv = S.nv ? `Niveau conseillé : ${S.nv | 0}` : `Ennemis niveau ${nivE} environ`;
    return `<div class="ge-2c"><div class="ge-g"><div class="ge-carte" data-z="ca"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path class="a" d="${trace(0, tot - 1)}"/><path class="b" d="${trace(0, tot - 1)}"/><path class="c" d="${trace(0, Math.max(0, max - 1))}"/></svg><i class="ge-nuit" style="background:${nuit}"></i>${chs}${noeuds.join('')}</div>
      <section class="ge-et" data-z="et"><div class="ge-et-t"><h3>${S.id}. ${esc(S.n)}</h3><small>${pl(S.waves.length, 'vague')} · ${nv}${dej ? ' · déjà gagnée' : ''}</small><p>${esc(ch.desc)}</p></div>
        <div class="ge-et-e"><small>Ennemis</small><div>${ennemis(S).slice(0, 9).map(id => portrait(id)).join('')}</div></div>
        <div class="ge-et-r"><small>${dej ? 'Rejouer · sans jetons' : 'Première victoire'}${mul > 1 ? ' · groupe +' + Math.round((mul - 1) * 100) + ' %' : ''}${or ? ' · or de guilde +' + or + ' %' : ''}</small><div>${gains(butin)}</div></div></section></div>
      ${panneau('camp')}</div>`;
  }

  /* ---------- Raid ---------- */
  function cibleRaid() { const g = grp().groupe; return g && g.mode === 'raid' && g.cible ? [iRaid(g.cible.raid), iTier(g.cible.tier)] : [iRaid(st.raidIdx), iTier(st.tierIdx)] }
  const PAL = [[10, 'Bronze', 22], [25, 'Argent', 42], [50, 'Or', 65], [75, 'Platine', 88], [100, 'Vaincu', 115]];
  function raid() {
    const gm = E.ensureSave(), c = cibleRaid(), R = E.RAIDS[c[0]], T = E.TIERS[c[1]], rec = r => gm.best[r.id + '_t' + T.id] | 0, b = rec(R), m = T.rewMul;
    return `<div class="ge-2c"><div class="ge-g"><div class="ge-tiers" data-z="ti">${E.TIERS.map((t, i) => `<button class="${i === c[1] ? 'on' : ''}" style="--tc:${t.col}" data-x="gld:tier:${i}"><b>${t.name}</b><small><i>${t.sub} · </i>butin ×${String(t.rewMul).replace('.', ',')}</small></button>`).join('')}</div>
      <div class="ge-raids gld-def" data-z="ra">${E.RAIDS.map((r, i) => { const p = rec(r); return `<button class="ge-rd${i === c[0] ? ' on' : ''}" style="--im:url(img/guilde/${r.id}.webp)" data-x="gld:rb:${i}"><span class="ge-rd-t"><b>${r.name}</b><small>${esc(r.bossName.split(' · ')[0])}</small></span>${p ? `<span class="ge-rec${p >= 100 ? ' ok' : ''}">${p >= 100 ? 'Vaincu' : `Record ${p} %`}</span>` : ''}</button>` }).join('')}</div>
      <section class="ge-pal" data-z="pa"><div class="ge-pal-t"><h3>${R.name} <button type="button" class="raid-guide" data-x="gld:guideRaid">Règles</button></h3><small>${esc(R.technique || R.sub)}</small><div>${gains({ gold: R.rew.gold * m, pearl: R.rew.pearl * m, medal: R.rew.medal * m, steel: R.rew.steel * m }, Math.round(110 * m))}</div></div>
        <div class="ge-jauge"><div class="ge-jb"><i style="width:${b}%"></i>${PAL.map(p => `<u class="${b >= p[0] ? 'ok' : ''}" style="left:${p[0]}%"></u>`).join('')}</div><div class="ge-jt">${PAL.map(p => `<span class="${b >= p[0] ? 'ok' : ''}" style="left:${p[0]}%"><b>${p[0]}<i> %</i></b><i>${p[1]}</i></span>`).join('')}</div><small>Série ${E.RAIDS.filter(r=>rec(r)>=100).length}/${E.RAIDS.length} · Tous les boss vaincus = coffre mythique. Jetons sur nouveaux paliers uniquement.</small></div></section></div>
      ${panneau('raid')}</div>`;
  }

  /* ---------- Guilde et Trésor ---------- */
  function membres() {
    const g = st.srv.v.guilde, e = grp(), moi = E.moi(), chef = moi.role === 'chef', occ = st.act ? ' disabled' : '', b = collectif();
    const ms = E.membres().map(m => {
      const ami = e.membres.find(j => E.memeNom(j.nom, m.nom)), soi = E.memeNom(m.nom, moi.nom);
      const c = contribution(b, m.nom);
      return { m, soi, la: soi || !!ami?.enLigne, points: c?.points || 0, connexion: c?.connexion };
    }).sort((a, z) => z.points - a.points || z.la - a.la || a.m.nom.localeCompare(z.m.nom));
    let rang = 0;
    ms.forEach((m, i) => {
      if (!i || m.points !== ms[i - 1].points) rang = i + 1;
      m.rang = m.points > 0 ? rang : 0;
    });
    const disponibles = e.lien === 'ok' ? triMembres(e.membres.filter(m => m.enLigne && !E.memeNom(m.nom, moi.nom))) : [];
    return `<div class="ge-2c ge-tre ge-effectif">
      <section class="ge-gr" data-z="mb"><h3>Membres <span>${ms.length}/${(g.max | 0) || 20}</span>${chef ? `<button class="ge-lien" data-x="gld:gerer">${st.gerer ? 'Terminé' : 'Gérer'}</button>` : ''}</h3>
      <small>${b ? 'Classement des contributions de la semaine' : 'Classement temporairement indisponible'}</small>
      <div class="ge-gr-c gld-def">${ms.map(({ m, soi, la, points, connexion, rang }) => {
        const conf = E.memeNom(st.conf.kick, m.nom);
        return `<div class="ge-mb${soi ? ' ge-soi' : ''}${la ? ' la' : ''}">${b ? `<strong class="ge-rang" data-place="${rang}">${rang ? "#" + rang : "—"}</strong>` : ''}<i class="ge-pt"></i>
        <div><b>${esc(m.nom)}${soi ? ' (toi)' : ''}</b><small>${m.role === 'chef' ? 'Chef' : esc(m.role || 'membre')}${m.niveau ? ' · niv. ' + (m.niveau | 0) : ''}${m.rejoint ? ' · depuis le ' + E.jjmm(m.rejoint) : ''}</small>
        <small>${la ? 'En ligne' : 'Dernière connexion · ' + dateCourte(connexion)}</small></div>
        ${st.gerer && chef && !soi ? `<button class="btn${conf ? '' : ' ghost'}" data-x="gld:kick:${esc(m.nom)}"${occ}>${conf ? 'Confirmer' : 'Renvoyer'}</button>` : b ? `<strong>${nb(points)} pts</strong>` : ''}</div>`;
      }).join('')}</div></section>
      <section class="ge-gr" data-z="inviter"><h3>Inviter</h3><div class="ge-gr-c gld-def">
      <p>Pour rejoindre la guilde, partage ce code.</p><div class="ge-2b"><button class="btn ghost" data-x="gld:copy"><b class="ge-cod">${esc(g.code)}</b> Copier</button>${chef && st.gerer ? `<button class="btn ghost" data-x="gld:newcode"${occ}>Nouveau code</button>` : ''}</div>
      ${invitations(e)}<h4>Jouer ensemble</h4>${disponibles.map(m => ligneMembre(m, e, 1)).join('') || `<p>${e.lien === 'ok' ? 'Aucun autre membre connecté.' : 'Invitations de groupe indisponibles.'}</p>`}
      <button class="btn" data-x="gld:salon">Chat · Dons et échanges</button>
      <button class="ge-lien" data-x="gld:leave"${occ}>${st.conf.leave ? 'Toucher encore pour quitter la guilde' : 'Quitter la guilde'}</button></div></section></div>`;
  }
  let retrait = false;
  async function prendreCoffre() {
    if (retrait || !eligible(collectif())) return;
    retrait = true;
    try { await Bastion.coffre(); st.note = "Coffre d'or reçu !" }
    catch (err) { st.note = Bastion.info() || err.message; st.noteBad = 1 }
    finally { retrait = false; if (ici()) maj() }
  }
  function coffre(b) {
    const etat = !b ? '' : b.recu ? 'Déjà reçu cette semaine' : b.fin * 1000 <= Date.now() ? 'Semaine terminée' : b.total < b.objectif ? `Encore ${pl(b.objectif - b.total, 'point')}` : !eligible(b) ? 'Contribue pour le recevoir' : retrait ? 'Retrait en cours…' : "Recevoir mon coffre d’or";
    return `<section class="ge-gr" data-z="coffre"><h3>${im('sh_chest_or')} Coffre collectif</h3><div class="ge-gr-c gld-def">
      ${objectif(b)}<p>Une fois l’objectif atteint, chaque contributeur peut retirer un coffre d’or par semaine, toutes guildes confondues.</p>
      ${b ? `<button class="btn" data-x="gld:coffre"${!eligible(b) || retrait ? ' disabled' : ''}>${etat}</button><small role="status">${statut()}</small>` : ''}
      <h4>Gagner des points</h4><p><b>+10</b> par nouvelle étape de campagne</p><p><b>+1</b> par point de record gagné en raid</p><p><b>+5</b> par offrande ou don d’or, une fois chacun par jour UTC</p>
      <small>Chaque lundi à 0 h UTC, les points et la citadelle sont réinitialisés. La citadelle gagne un niveau tous les 25 points.</small></div></section>`;
  }
  function tresor() {
    const boutique = st.boutique && window.GuildeBoutique;
    const nav = `<nav class="ge-comptoir" aria-label="Trésor"><button class="btn${boutique ? ' ghost' : ''}" data-x="gld:comptoir:dons">Coffre et missions</button>${window.GuildeBoutique ? `<button class="btn${boutique ? '' : ' ghost'}" data-x="gld:comptoir:boutique">Boutique</button>` : ''}</nav>`;
    if (boutique) return nav + GuildeBoutique.vue();
    const gm = E.ensureSave(), SV = _('SV'), nv = E.gldLvlInfo(gm.gxp), td = E.gldToday(), l = listeMissions(gm);
    const f1 = Guilde.faitLe(gm.donDay, td), f2 = Guilde.faitLe(gm.donGoldDay, td);
    const mis = x => `<div class="ge-mi${x.pris ? ' pris' : ''}"><div><b>${x.m.t}</b><i class="ge-nv"><em style="width:${Math.round(x.n / x.m.but * 100)}%"></em></i><span class="ge-gs"><small>${x.n}/${x.m.but}</small>${gains(x.m.rew, x.m.jet)}</span></div>${x.pris ? '<em class="ok">Reçu</em>' : x.fait ? `<button class="btn" data-x="gld:claim:${x.m.id}">Réclamer</button>` : ''}</div>`;
    const bloc = (t, s, per) => { const k = l.filter(x => x.per === per); return k.length ? `<h4>${t}<small>${s}</small></h4>${k.map(mis).join('')}` : '' };

    return nav + `<div class="ge-2c ge-tre ge-collecte"><section class="ge-gr ge-large" data-z="tr"><h3>Missions <span>niveau ${nv.lv}</span><small>+${nv.goldPct} % d’or gagné en guilde</small></h3><div class="ge-gr-c gld-def">
        <div class="ge-xp"><i class="ge-nv"><em style="width:${nv.pct}%"></em></i><small>${nv.lv >= 20 ? 'Niveau maximal' : `${nb(nv.x)} / ${nb(nv.nxtReq)} points`}</small></div>
        <div class="ge-dons"><div class="ge-mi"><div><b>Offrande du jour</b><span class="ge-gs">${gains({ gold: 600 }, 120)}</span></div>${f1 ? '<em class="ok">Reçue</em>' : '<button class="btn" data-x="gld:don:free">Réclamer</button>'}</div>
          <div class="ge-mi"><div><b>Donner 2 000 or</b><span class="ge-gs">${gain('tokens', 220)}<small>et 3 reliques</small></span></div>${f2 ? '<em class="ok">Fait</em>' : `<button class="btn ghost" data-x="gld:don:gold"${SV.gold < 2000 ? ' disabled' : ''}>${SV.gold < 2000 ? 'Pas assez d’or' : 'Donner'}</button>`}</div></div>
        <div class="ge-miss">${bloc('Anciennes missions', 'à récupérer', 'a')}<div>${bloc('Aujourd’hui', 'nouvelles demain', 'j')}</div><div>${bloc('Cette semaine', 'nouvelles lundi', 's')}</div></div></div></section>
      ${coffre(collectif())}</div>`;

  }

  /* ---------- boutons d'écran ; répond vrai si le bouton est à nous ---------- */
  function dessine() { _('render')(); return true }
  function onglet(t) { if (st.tab !== t) { st.haut = 1; st.liste = 0; st.choix = '' } st.tab = t }
  function salon(){
    if(document.getElementById('entraide'))return;
    const box=document.createElement('dialog'),sv=_('SV'),route='/api/guilde/entraide';
    box.id='entraide';box.className='raid-manuel';box.style.width='min(590px,94vw)';
    box.innerHTML=`<form method="dialog"><button class="btn ghost" style="float:right">Fermer</button></form>
      <h2 id="titre-salon">Salon de guilde</h2><p role="status">Connexion…</p>
      <button class="btn ghost" id="reessayer" hidden>Actualiser</button>
      <section hidden><div id="fil" style="max-height:24vh;overflow:auto;overflow-wrap:anywhere"></div>
      <form id="discussion"><input maxlength="200" required aria-label="Message" placeholder="Écrire à la guilde"><button class="btn">Envoyer</button></form>
      <h3>Entraide</h3><div id="offres"></div>
      <form id="troc"><label>Je cherche <select name="cherche"></select></label>
      <label>Je propose <select name="propose"></select></label>
      <label>Quantité <input type="number" name="n" min="1" max="5" value="1" required style="width:60px"></label>
      <button class="btn">Déposer la demande</button></form>
      <small>Une demande à la fois, de 1 à 5 éclats de même rareté, hors légendaires. Les éclats proposés sont réservés jusqu’à acceptation ou annulation.</small></section>`;
    box.setAttribute('aria-labelledby','titre-salon');
    document.body.appendChild(box);box.showModal();
    const q=s=>box.querySelector(s),info=q('p'),form=q('#troc'),fil=q('#fil'),nom=id=>esc(_('byId')(id)?.name||id);
    const retry=q('#reessayer'),stock=id=>sv.sh?.[id]||0,max=id=>sv.owned?.[id]?.s>=5;
    const initial='40 derniers messages · Visibles par la guilde';
    let timer,occupe=false,choix=false,seq=0,lecture=false,clan,reprise=0;
    box.onclose=()=>{clearInterval(timer);box.remove()};
    async function lire(){
      if(!box.open||sv!==_('SV')||_('S').screen!=='guilde'){box.close();return}
      if(lecture)return;
      const i=++seq;lecture=true;
      try{
        const d=await Compte.appel('GET',route);
        if(!box.open||seq!==i)return;
        if(sv!==_('SV')||(choix&&clan!==d.clan)){box.close();return}
        clan=d.clan;
        if(!retry.hidden)info.textContent=initial;
        retry.hidden=true;reprise=0;
        if(!choix){
          choix=true;info.textContent=initial;
          q('section').hidden=false;
          const ids=Object.keys(d.dragons).filter(id=>_('byId')(id));
          form.elements.cherche.onchange=()=>{
            const {cherche,propose,n}=form.elements,avant=cherche.value;
            const lib={C:'Commun',R:'Rare',E:'Épique'};
            cherche.innerHTML=ids.filter(id=>!max(id)).map(id=>`<option value="${esc(id)}">${nom(id)} · ${lib[d.dragons[id]]} (${stock(id)})</option>`).join('');
            if(avant&&!max(avant))cherche.value=avant;
            propose.innerHTML='<option value="">Demande de don</option>'+ids.filter(id=>id!==cherche.value&&d.dragons[id]===d.dragons[cherche.value]&&stock(id)>0).map(id=>`<option value="${esc(id)}">${nom(id)} (${stock(id)} en stock)</option>`).join('');
            propose.onchange=()=>{n.max=propose.value?Math.min(5,stock(propose.value)):5};
            propose.onchange();
          };form.elements.cherche.onchange();
        }
        const bas=fil.scrollHeight-fil.scrollTop-fil.clientHeight<24;
        fil.innerHTML=d.lignes.filter(l=>l.texte).reverse().map(l=>`<p><small>${Number.isFinite(l.date)?new Date(l.date*1000).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):''}</small> <b>${l.moi?'Moi':esc(l.nom)}</b> · ${esc(l.texte)}</p>`).join('')||'Aucun message. Lance la discussion !';
        if(bas)fil.scrollTop=fil.scrollHeight;
        const offres=d.lignes.filter(l=>l.cherche);
        form.hidden=offres.some(l=>l.moi)||!form.elements.cherche.value;
        const html=offres.map(l=>{
          const mode=l.moi?l.accepte?'retirer':'annuler':'accepter';
          const manque=!l.moi&&(stock(l.cherche)<l.n?'Stock insuffisant':l.propose&&max(l.propose)?'Dragon reçu déjà à 5 ★':'');
          const details=l.accepte?'À récupérer':l.moi?'Ta demande en attente':esc(l.nom)+' recherche';
          return `<p><b>${details}</b> · ${l.n} × ${nom(l.cherche)} ${!l.accepte&&l.propose?'contre '+l.n+' × '+nom(l.propose):''}
            ${l.moi?'':'<small>Ton stock de '+nom(l.cherche)+' · '+stock(l.cherche)+'</small>'}
            <button class="btn" data-offre="${l.id}" data-mode="${mode}" data-confirm="Donner ${l.n} × ${nom(l.cherche)} à ${esc(l.nom)}${l.propose?' et recevoir '+l.n+' × '+nom(l.propose):' sans contrepartie'} ?" ${manque?'disabled':''}>${manque||(l.moi?l.accepte?'Récupérer':'Annuler':l.propose?'Échanger':'Donner')}</button></p>`;
        }).join('')||'<p>Aucune demande en attente.</p>';
        if(q('#offres')._html!==html){q('#offres').innerHTML=html;q('#offres')._html=html}
      }catch(e){
        if(i!==seq)return;
        info.textContent=e.d?.erreur||(e.st===404?'Salon indisponible sur ce serveur.':'Connexion interrompue. Actualise le salon.');
        reprise=[401,403,404].includes(e.st)?Infinity:Date.now()+15000;
        retry.hidden=false;
      }finally{if(i===seq)lecture=false}
    }
    async function envoyer(b){
      if(occupe||sv!==_('SV'))return;
      occupe=true;seq++;lecture=false;info.textContent='Envoi…';b.clan=clan;
      q('section').inert=true;
      try{
        if(b.action==='dire'){await Compte.appel('POST',route,b);q('#discussion input').value=''}
        else await Compte.entraide(b,delta=>{
          for(const [id,n] of Object.entries(delta))if(n>0)_('addSh')(id,n);else sv.sh[id]=(sv.sh[id]||0)+n;
          form.elements.cherche.onchange();
        });
        info.textContent='Enregistré.';await lire();
      }catch(e){
        info.textContent=e.d?.erreur||e.msg||(e.code?'Envoi non confirmé. Actualise le salon avant de réessayer.':e.message);
        retry.hidden=false;
      }finally{occupe=false;q('section').inert=false}
    }
    q('#discussion').onsubmit=e=>{e.preventDefault();envoyer({action:'dire',texte:q('#discussion input').value.trim()})};
    form.onsubmit=e=>{e.preventDefault();const p=Object.fromEntries(new FormData(form));envoyer({action:'demander',...p,n:+p.n})};
    retry.onclick=()=>{if(!occupe)lire()};
    q('#offres').onclick=e=>{
      const b=e.target.closest('[data-offre]');
      if(!b||b.disabled)return;
      if(b.dataset.mode==='accepter'&&!window.confirm(b.dataset.confirm))return;
      envoyer({action:b.dataset.mode,id:+b.dataset.offre});
    };
    timer=setInterval(()=>{if(!occupe&&Date.now()>=reprise&&!document.hidden)lire()},6000);lire();
  }
  function x(a, b) {
    if (a === 'fanion') { personnaliser(); return true }
    if (a === 'coffre') { prendreCoffre(); return true }
    if (a === 'comptoir' || a === 'buy' && b === 'va.guild') { st.boutique = b === 'boutique'; st.haut = 1; return dessine() }
    if (a === 'tab' && b === 'shop') st.boutique = false;
    if(a==='salon'){salon();return true}
    if (a === 'guideRaid') {
      const box = document.createElement('dialog');
      box.className = 'raid-manuel';
      box.innerHTML = `<form method="dialog"><h2>Le raid en deux temps</h2>
        <p><b>1 · La bataille.</b> Choisis le boss et la difficulté. Protège tes dragons pendant la mêlée. Les survivants affrontent ensuite le boss avec les PV qui leur restent.</p>
        <p><b>2 · Le boss.</b> Élimine le boss et ses gardes pour atteindre 100 %. Les ressources ordinaires se gagnent à chaque essai. La jauge mesure la part de ses PV retirée pendant cet essai. Même en cas de défaite, le meilleur palier atteint rapporte du butin dès 10 %.</p>
        ${E.RAIDS[cibleRaid()[0]].conseil ? '<p>' + esc(E.RAIDS[cibleRaid()[0]].conseil) + '</p>' : ''}
        <p>Part du butin de base de la difficulté choisie, avant bonus de groupe</p>
        ${PAL.map(([min, nom, part]) => `<div><b>${min} % · ${nom}</b><span>${part} %${min >= 75 ? ' + module' : ''}${min === 100 ? ' + coffre d’or' : ''}</span></div>`).join('')}
        <p>Les jetons et l’expérience de guilde récompensent uniquement les nouveaux paliers. Le module et le coffre d’or se gagnent une fois par boss et difficulté. Vaincs tous les boss dans une même difficulté pour recevoir un coffre mythique.</p>
        <button class="btn big">Compris</button></form>`;
      box.onclose = () => box.remove();
      document.body.appendChild(box); box.showModal(); return true;
    }
    const gm = E.ensureSave(), SV = _('SV'), g = grp().groupe, chef = g && g.moi === g.chef;
    const gele = () => { st.note = g.enCombat ? 'Le groupe est au combat.' : 'C’est le chef du groupe qui choisit.'; st.noteBad = 0; return dessine() };
    if (a === 'tab') { onglet(b); return dessine() }
    if (a === 'liste') { st.liste = b === '1' ? 1 : 0; return dessine() }
    if (a === 'choix') { st.choix = E.memeNom(st.choix, b) ? '' : b; return dessine() }
    if (a === 'inv') { const n = st.choix; st.choix = ''; if (n) st.invApres = { nom: n, t: Date.now() }; return x('former', b) }
    if (a === 'former') { const m = b.replace('+', ''); if (b !== m) st.liste = 1; else st.liste = 0; const l = st.liste; onglet(m); st.liste = l; E.x('gCreer', m); return dessine() }
    if (a === 'equipe') { window.Guilde && Guilde.ouvrirEquipe(); return true }
    if (a === 'gerer') { st.gerer = st.gerer ? 0 : 1; return dessine() }
    if (a === 'raidm') { const p = b.split('.'); if (!g) { st.raidIdx = iRaid(p[0]); st.tierIdx = iTier(p[1]) } onglet('raid'); return dessine() }
    if (a === 'campsel') {
      const n = Math.max(1, Math.min(nbEtapes(), +b || 1)); if (n > (gm.camp | 0) + 1) return true;
      if (g && g.mode === 'camp') { if (!chef || g.enCombat) return gele(); st.campSel = n; E.x('gCible', String(n)); return dessine() }
      st.campSel = n; return dessine();
    }
    if (a === 'tier' || a === 'rb') {
      const c = cibleRaid(); c[a === 'rb' ? 0 : 1] = a === 'rb' ? iRaid(b) : iTier(b);
      if (g && g.mode === 'raid') { if (!chef || g.enCombat) return gele(); E.x('gCible', c.join('.')) }
      st.raidIdx = c[0]; st.tierIdx = c[1]; return dessine();
    }
    if (a === 'tout' || a === 'claim' || a === 'don') {
      if (!E.dansGuilde()) return true;
      if (a === 'don' && b === 'gold') {
        const td = E.gldToday(); if (Guilde.faitLe(gm.donGoldDay, td) || SV.gold < 2000) return true;
        SV.gold -= 2000; gm.donGoldDay = td; gm.tokens = (gm.tokens | 0) + 220; gm.gxp = (gm.gxp | 0) + 120; compte(gm, 'don', 1);
        const rk = ['cav', 'cote', 'vol'][Math.floor(Math.random() * 3)]; if (window.EnergieReliques) EnergieReliques.addRelic(rk, 3);
        st.note = `Merci ! +220 jetons et 3 reliques ${{ cav: 'des Cavernes', cote: 'de la Côte', vol: 'du Volcan' }[rk]}.`;
      } else if (a === 'don') { if (!offrande(gm)) return true; st.note = 'Offrande reçue : +120 jetons et +600 or.' }
      else {
        const av = gm.tokens | 0; let n = 0;
        if (a === 'tout') n += offrande(gm);
        const l = aPrendre(gm).filter(o => a === 'tout' || o.m.id === b); l.forEach(o => { donne(gm, o); n++ });
        if (!n) return true;
        st.note = `${n > 1 ? `${n} récompenses reçues` : 'Récompense reçue'}, dont ${nb((gm.tokens | 0) - av)} jetons de guilde.`;
      }
      _('sfx')('lvl'); _('save')(); return dessine();
    }
    return false;
  }

  /* ---------- l'écran suit l'état sans tout redessiner : seules les zones [data-z] qui changent sont remplacées ---------- */
  let Z = null, appui = 0, vuGr = null, foc = null;
  const zones = h => { const t = document.createElement('template'); t.innerHTML = h; return [...t.content.querySelectorAll('[data-z]')] };
  const ici = () => { const S = _('S'); return S && S.screen === 'guilde' && !!document.querySelector('.ge') };
  function garde() { const a = document.activeElement; return a && a.classList && a.classList.contains('gld-inp') && a.id ? { id: a.id, s: a.selectionStart, f: a.selectionEnd } : null }
  function rends(f) { if (!f) return; const a = document.getElementById(f.id); if (a && document.activeElement !== a) { try { a.focus({ preventScroll: true }); a.setSelectionRange(f.s, f.f) } catch (e) { } } }
  function maj() {
    if (!ici() || appui) return;
    st.poll = 1; let h; try { h = window.Guilde.vue() } finally { st.poll = 0 }
    const N = zones(h), ici_ = [...document.querySelectorAll('.ge [data-z]')], noms = l => l.map(z => z.dataset.z).join();
    if (!Z) { Z = {}; if (st.html) zones(st.html).forEach(z => { Z[z.dataset.z] = z.outerHTML }) }
    if (noms(N) !== noms(ici_)) return _('render')();
    const f = garde();
    N.forEach((z, i) => {
      const k = z.dataset.z, s = z.outerHTML; if (Z[k] === s) return; Z[k] = s;
      const v = ici_[i], y = [...v.querySelectorAll('.gld-def')].concat(v.classList.contains('gld-def') ? v : []).map(d => d.scrollTop), ht = v.scrollTop;
      v.replaceWith(z); z.scrollTop = ht; [...z.querySelectorAll('.gld-def')].forEach((d, j) => { if (y[j]) d.scrollTop = y[j] });
    });
    rends(f); rebours();
  }
  function rebours() {
    const l = grp().invitations;
    document.querySelectorAll('.ge-cd').forEach(c => {
      const v = l.find(o => String(o.id) === c.dataset.cd);
      const r = v ? Math.max(0, Math.ceil(v.reste)) : 0;
      const t = r ? r + ' s' : '0 s';
      if (c.textContent === t) return;
      c.textContent = t;
      c.classList.toggle('urgent', r <= 5);
    });
  }
  function tic() {
    if (!E || !ici()) { return }
    const g = grp().groupe, id = g ? g.id : null;
    if (id !== vuGr) {   // on vient d'entrer dans un groupe : on l'ouvre
      if (id && vuGr !== undefined) onglet(g.mode === 'raid' ? 'raid' : 'camp');
      if (!id) st.liste = 0; vuGr = id; st.dernGr = id;
    }
    if (st.invApres) { const n = st.invApres; if (Date.now() - n.t > 12000) st.invApres = null; else if (g) { st.invApres = null; E.x('gInviter', n.nom) } }
    maj();
  }
  function avantVue() {
    if (st.poll) return;
    Z = null; foc = garde();
    if (vuGr === undefined) { const g = grp().groupe; if (g && st.dernGr !== g.id) onglet(g.mode === 'raid' ? 'raid' : 'camp') }   // groupe rejoint depuis un autre écran
  }
  function apres() {
    if (!ici()) { vuGr = undefined; return }
    if (vuGr === undefined) { const g = grp().groupe; vuGr = st.dernGr = g ? g.id : null }
    if (st.haut) { st.haut = 0; document.querySelectorAll('.ge .gld-def').forEach(d => { d.scrollTop = 0 }) }
    rends(foc); foc = null; rebours();
  }

  function init(e) {
    E = e; _ = e._; st = e.st;
    if (!document.getElementById('ge-css')) { const s = document.createElement('style'); s.id = 'ge-css'; s.textContent = CSS; document.head.appendChild(s) }
    addEventListener('pointerdown', () => { appui = 1; setTimeout(() => { appui = 0 }, 1500) }, true);
    ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => setTimeout(() => { appui = 0 }, 60), true));
    setInterval(() => { try { tic() } catch (er) { } }, 500);
  }
  /* dragons à montrer dans la cour du Bastion : ceux du groupe, sinon mon équipe */
  function dragonsCour() {
    const g = grp().groupe, l = [];
    if (g) arr(g.joueurs).forEach((j, i) => arr(j.dragons).forEach(d => l.push({ id: d.id, s: d.s | 0, j: i })));
    if (!l.length) E.ensureSave().t.forEach(id => l.push({ id, s: 0, j: 0 }));
    return l.slice(0, 10);
  }

  const CSS = `/* socle partagé avec la Boutique et le bandeau de combat */
#entraide [hidden]{display:none!important}
#entraide h2,#entraide h3{margin:0 0 8px;color:#ffda8b}
#entraide h3{margin-top:20px}
#entraide :is(#fil,#offres p){padding:10px 12px;border-radius:12px;background:#0d0a1e;border:1px solid #ffda8b33}
#entraide p{margin:5px 0;font-size:14px}
#entraide small,#entraide [role=status]{color:#cec3e8;font-size:13px}
#entraide #offres small{display:block}
#entraide .btn{min-height:40px;white-space:normal;margin:4px 0}
#entraide .btn:disabled{opacity:.68}
#entraide :is(#discussion,#troc){display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin:10px 0}
#entraide :is(input,select){max-width:100%;min-width:0;background:#100d23;border:1px solid #766594;border-radius:8px;color:#fff4dc;padding:8px;font:16px system-ui;min-height:42px}
#entraide #discussion input,#entraide #troc label{flex:1 1 175px;min-width:0}
#entraide #troc label{display:grid;gap:4px;font-size:14px}
#entraide #troc label:last-of-type{flex:0 1 80px}
.gld-wrap{position:fixed;inset:0;z-index:8;pointer-events:none;font-family:Inter,system-ui,sans-serif;color:#f4eeff;display:flex;flex-direction:column;font-size:14px;line-height:1.4}
.gld-wrap *{box-sizing:border-box}
.gld-top{pointer-events:auto;flex:none;display:flex;align-items:center;gap:14px;padding:calc(8px + var(--st,0px)) calc(16px + var(--sr,0px)) 8px calc(16px + var(--sl,0px));background:linear-gradient(180deg,rgba(10,6,22,.95),rgba(10,6,22,.8) 70%,rgba(10,6,22,.5));border-bottom:1px solid rgba(255,224,170,.16)}
.gld-mid{flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;padding:12px 16px calc(14px + var(--sb,0px));overflow:hidden;position:relative}
.gld-panel{pointer-events:auto;width:min(860px,100%);max-height:100%;overflow:auto;padding:16px 18px;border-radius:16px;background:linear-gradient(180deg,rgba(38,28,68,.94),rgba(16,11,34,.97));border:1px solid rgba(255,224,170,.2);box-shadow:0 16px 48px rgba(0,0,0,.55)}
.gld-panel-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}.gld-panel-h h3{margin:0;font-size:19px;color:#ffe6b0}
.gld-ico{width:18px;height:18px;object-fit:contain;display:inline-block;vertical-align:-4px;flex:none}
.gld-toast{padding:9px 18px;border-radius:12px;background:rgba(24,16,48,.96);border:1px solid rgba(255,209,102,.6);color:#fff6dc;font-weight:700;font-size:14px;box-shadow:0 8px 26px rgba(0,0,0,.55)}.gld-toast.bad{border-color:#ff7b80;color:#ffdfe0}
.gld-warn{padding:7px 11px;border-radius:9px;background:rgba(255,90,95,.18);border:1px solid rgba(255,110,115,.5);font-size:13px;color:#ffdcdd}
.gld-inp{min-height:42px;padding:8px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.24);background:rgba(8,5,18,.7);color:#fff;font:700 15px Inter,sans-serif}
.gld-inp:focus{border-color:#ffd166;outline:0}.gld-inp.code{width:118px;text-transform:uppercase;letter-spacing:.14em;text-align:center}.gld-inp::placeholder{color:rgba(230,222,255,.45);letter-spacing:.04em}
.gld-tab{position:relative;display:inline-flex;align-items:center;gap:7px;min-height:42px;padding:4px 14px 4px 9px;border:0;border-bottom:3px solid transparent;border-radius:10px 10px 0 0;background:transparent;color:#d9cff0;font:700 14.5px Inter,sans-serif;cursor:pointer;white-space:nowrap}
.gld-tab:hover{background:rgba(255,255,255,.07)}.gld-tab.on{color:#fff3d0;border-bottom-color:#ffd166;background:linear-gradient(0deg,rgba(255,209,102,.24),transparent)}
.gld-tab .ge-im{width:28px;height:28px}
.gld-tab .gbdg{min-width:18px;height:18px;padding:0 5px;border-radius:99px;background:#e5414e;color:#fff;font:800 11px/18px Inter,sans-serif;text-align:center}.gld-tab .gbdg.pt{min-width:10px;width:10px;height:10px;padding:0;background:#7cf2a3}
/* haut de l'écran */
.ge h3,.ge h4{margin:0;font-family:Anton,Impact,sans-serif;font-weight:400;letter-spacing:.02em;color:#ffe6b0;line-height:1.15}
.ge p{margin:0}.ge small{font-size:12.5px;color:#cdc2e8}.ge b{font-weight:700}
.ge-im{width:20px;height:20px;object-fit:contain;flex:none}
.ge-ret{display:inline-flex;align-items:center;gap:4px;min-height:42px;padding:0 12px 0 4px;border:0;background:transparent;color:#e9e1fb;font:700 14px Inter,sans-serif;cursor:pointer}.ge-ret svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}.ge-ret:hover{color:#ffd166}
.ge-id{display:flex;align-items:center;gap:10px;min-width:0;flex:0 1 auto}.ge-id>div{min-width:0}.ge-id b{display:block;max-width:220px;font-size:16px;color:#fff6e2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ge-id small{display:flex;align-items:center;gap:7px;white-space:nowrap}.ge-id .ge-nv{width:80px}
.ge-bl{display:grid;place-items:center;width:42px;height:48px;padding-bottom:5px;flex:none;background:linear-gradient(160deg,#d9a437,#8a4d12);clip-path:polygon(0 0,100% 0,100% 68%,50% 100%,0 68%);color:#fff8e4;font:400 15px Anton,Impact,sans-serif;letter-spacing:.03em;text-shadow:0 1px 2px rgba(0,0,0,.6)}
.ge-nv{display:block;height:6px;border-radius:9px;background:rgba(255,255,255,.16);overflow:hidden}.ge-nv em{display:block;height:100%;background:linear-gradient(90deg,#e9a93a,#ffe08a)}
.ge-nav{flex:1;display:flex;justify-content:center;gap:2px;min-width:0}
.ge-jet{display:inline-flex;align-items:center;gap:6px;font-size:16px;color:#fff}.ge-jet .ge-im{width:28px;height:28px}
.ge-toasts{position:absolute;top:calc(70px + var(--st,0px));left:0;right:0;z-index:6;display:flex;justify-content:center;pointer-events:none}
.ge .btn{min-height:38px;padding:6px 16px;border-radius:10px;font-size:14px;white-space:nowrap;flex:none}.ge .btn.big{min-height:50px;font-size:17px}.ge .btn:disabled{opacity:.5;filter:saturate(.4);cursor:default}
.ge-lien{border:0;background:transparent;color:#d9cef2;font:600 13px Inter,sans-serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:6px 4px}.ge-lien:hover{color:#ffd166}
.ge-cod{font:800 14px ui-monospace,Consolas,monospace;letter-spacing:.12em;color:#ffd98a}
.ge-act,.ge-2b{display:flex;gap:10px;flex-wrap:wrap}
.ge-charge{display:flex;align-items:center;gap:10px}.ge-charge i{width:18px;height:18px;border-radius:50%;border:3px solid rgba(255,209,102,.3);border-top-color:#ffd166;animation:geT 1s linear infinite}@keyframes geT{to{transform:rotate(1turn)}}
.ge-seul{width:min(520px,100%);display:flex;flex-direction:column;gap:14px;padding:24px 26px}.ge-seul h3{font-size:27px}.ge-seul p{font-size:15px;color:#ddd3f3}
.ge-deux{width:min(760px,100%);display:grid;grid-template-columns:1fr 1fr;gap:0}.ge-deux>div{display:flex;flex-direction:column;gap:11px;padding:0 24px 0 0}.ge-deux>div+div{padding:0 0 0 24px;border-left:1px solid rgba(255,255,255,.14)}.ge-deux .gld-inp{width:100%}.ge-deux .btn{margin-top:auto;align-self:flex-start}
/* colonnes */
.ge-2c{pointer-events:auto;display:grid;grid-template-columns:minmax(0,1fr) 384px;gap:14px;width:min(1560px,100%);height:100%;min-height:0}
.ge-g{display:flex;flex-direction:column;gap:12px;min-width:0;min-height:0}
.gld-def{overflow:hidden auto;min-height:0;scrollbar-width:thin;scrollbar-color:rgba(255,224,170,.35) transparent;overscroll-behavior:contain}
.ge-gr{pointer-events:auto;display:flex;flex-direction:column;gap:9px;min-width:0;min-height:0;max-height:100%;padding:14px;border-radius:16px;background:linear-gradient(180deg,rgba(38,28,68,.95),rgba(16,11,34,.97));border:1px solid rgba(255,224,170,.2);box-shadow:0 12px 34px rgba(0,0,0,.45)}
.ge-gr>h3{display:flex;align-items:center;gap:10px;font-size:21px;flex:none}.ge-gr>h3>span{color:#fff;opacity:.75}.ge-gr>h3>small{font:600 13px Inter,sans-serif}.ge-gr>h3>.ge-lien:first-of-type,.ge-gr>h3>.ge-x{margin-left:auto}
.ge-gr-c{flex:1 1 auto;display:flex;flex-direction:column;gap:7px;margin-right:-6px;padding-right:6px}
.ge-tiers i,.ge-jt i{font-style:normal}
.ge-qu{font-size:13.5px;color:#ddd3f3;flex:none}.ge-qu b{color:#ffd98a}
.ge-bas{flex:none;display:flex;flex-direction:column;gap:8px;padding-top:4px}.ge-bas>p{font-size:13px;color:#ddd3f3;text-align:center}.ge-bas>.btn.big{width:100%}.ge-bas .ge-2b>.btn{flex:1;min-height:50px}.ge-bas>.ge-lien{align-self:center}
.btn.ge-ok{background:linear-gradient(180deg,#8ff0b0,#3fae6d)!important;color:#06270f!important}
.ge-info{padding:10px 12px;border-left:3px solid #ffd166;background:rgba(255,209,102,.08);font-size:13.5px;color:#eee6ff}
.ge-code{display:flex;gap:8px;justify-content:center;align-items:center}.ge-code .gld-inp{margin:0}.ge .btn{margin:0}.ge .ge-code .btn{min-height:42px;margin:0}
.ge-x{width:32px;height:32px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.1);color:#f4eeff;font:700 19px/30px Inter,sans-serif;cursor:pointer;flex:none}.ge-x:hover{background:#b23a44}
/* une place du groupe */
.ge-pl{flex:0 0 auto;min-height:78px;display:flex;flex-direction:column;justify-content:center;gap:6px;width:100%;padding:7px 11px;border:0;border-left:4px solid rgba(255,255,255,.2);border-radius:5px 12px 12px 5px;background:rgba(255,255,255,.055);color:inherit;font:inherit;text-align:left}
.ge-pl.pret{border-left-color:#7cf2a3}.ge-pl.moi{background:linear-gradient(90deg,rgba(255,209,102,.17),rgba(255,209,102,.04))}.ge-pl.off{opacity:.6}
.ge-pl-n{display:flex;align-items:baseline;gap:7px;min-width:0}.ge-pl-n b{font-size:15px;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.ge-pl-n small{flex:none}
.ge em{font-style:normal}.ge-pl-n em,.ge-mb>em,.ge-mi>em{margin-left:auto;flex:none;font-size:13px;font-weight:700;color:#cdc2e8;white-space:nowrap}.ge em.ok{color:#8ff0b0}.ge em.or{color:#ffd98a}.ge em.non{color:#ffa3a6}
.ge-pl-d{display:flex;align-items:center;gap:6px}.ge-pl-d>button{margin-left:auto}
.ge-po{position:relative;display:block;width:42px;height:42px;flex:none}.ge-po .por{width:100%;height:100%;margin:0}.ge-po u{position:absolute;right:-3px;bottom:-3px;min-width:19px;padding:0 3px;border-radius:7px;background:#120b24;color:#fff;font:700 11px/16px Inter,sans-serif;text-align:center;text-decoration:none}
.ge-po.vide{border-radius:50%;border:2px dashed rgba(255,255,255,.28)}
.ge-mini{min-height:34px;padding:4px 12px;border-radius:9px;border:1px solid rgba(255,209,102,.55);background:rgba(255,209,102,.1);color:#ffe3a3;font:700 13px Inter,sans-serif;cursor:pointer}
.ge-mini svg{display:none;width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linejoin:round}
.ge-pl.vide{flex-direction:row;align-items:center;justify-content:flex-start;gap:12px;min-height:58px;border:1.5px dashed rgba(255,224,170,.34);background:rgba(0,0,0,.16);color:#e8def8;font-weight:700;font-size:14.5px}
button.ge-pl.vide{cursor:pointer}button.ge-pl.vide:hover{border-color:#ffd166;background:rgba(255,209,102,.1);color:#fff}.ge-pl.pale{opacity:.6}
.ge-plus{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:rgba(255,209,102,.18);color:#ffd98a;font:700 21px/1 Inter,sans-serif}
.ge-pl.att{min-height:58px;border-left-color:#ffd166}
/* membres, invitations */
.ge-mb{display:flex;align-items:center;gap:10px;min-height:50px;padding:5px 2px;border-bottom:1px solid rgba(255,255,255,.09)}.ge-mb>div{min-width:0;flex:1}.ge-mb b{display:block;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ge-mb small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ge-mb:not(.la) b{color:#b9afd3}
.ge-pt{width:10px;height:10px;border-radius:50%;background:#5d5478;flex:none}.la .ge-pt{background:#7cf2a3;box-shadow:0 0 8px rgba(124,242,163,.7)}.la .ge-pt.oc{background:#ffb454;box-shadow:none}
.ge-st{font-weight:700;font-size:13px;color:#a99fc4;padding-top:8px}
.ge-ch{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:rgba(255,209,102,.1)}.ge-ch span{flex:1 0 100%;font-size:13px}
.raid-manuel{width:min(490px,92vw);max-height:86dvh;overflow:auto;background:#18132c;color:#fff4dc;border:1px solid #d5ab60;border-radius:20px;padding:22px;font:16px/1.4 system-ui}.raid-manuel::backdrop{background:#050413cc}.raid-manuel form>div{display:flex;justify-content:space-between;gap:12px;border-top:1px solid #ffffff24;padding:5px 0}.raid-manuel b{color:#ffda8b}.raid-guide{background:#120e22;color:#ffdc94;border:1px solid #b19357;border-radius:9px;padding:6px 10px;cursor:pointer}
.raid-finale{isolation:isolate;position:relative;overflow:hidden;border-radius:14px;display:grid;place-content:end center;min-height:clamp(72px,18vh,172px);padding:10px;color:#ffe4a3;background:#130f22;border:1px solid #ac8545}.raid-finale strong{font-size:clamp(16px,3vh,26px);text-shadow:0 2px 6px black}.raid-finale:before,.raid-finale:after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(transparent,#100a1eef),var(--raid) center 40%/cover}.raid-finale:after{background:linear-gradient(110deg,transparent 35%,#ffd98699,transparent 65%);transform:translateX(110%)}
@media(prefers-reduced-motion:no-preference){.raid-finale:before{animation:raidReveal 1.6s ease-out}.raid-finale:after{animation:raidSweep 1.1s ease-out}}
@keyframes raidReveal{from{transform:scale(1.25);filter:brightness(1.8)}to{transform:scale(1)}}@keyframes raidSweep{from{transform:translateX(-110%)}}
.ge .ge-code .btn[data-x="gld:gCode"],.ge-inv .btn[data-x^="gld:gRejoindre"]{min-height:48px!important;font-size:16px!important;padding:10px 16px!important;white-space:normal}
.ge-inv{flex-wrap:wrap;pointer-events:auto;display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:14px;background:linear-gradient(90deg,#4a2f12,#271a3f);border:1px solid #ffd166;box-shadow:0 10px 30px rgba(0,0,0,.5)}.ge-inv>div{flex:1;min-width:0}.ge-inv b{display:block;font-size:16px;color:#fff2cf;overflow:hidden;text-overflow:ellipsis}.ge-inv small{color:#eadfff}
.ge-cd{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;border:2px solid #ffd166;font:400 16px Anton,Impact,sans-serif;color:#ffe6b0;flex:none}
.ge-cd.urgent{border-color:#ffab87;color:#ffcfb3;background:#602c23}
.ge-inv .ge-cd{width:auto;min-width:40px;padding-inline:5px;border-radius:20px;white-space:nowrap;box-sizing:border-box;font-variant-numeric:tabular-nums}
.ge-inv>div{flex-basis:160px;overflow-wrap:anywhere}
@media(max-width:520px){.ge-inv>div{flex-basis:60%}.ge-inv .btn{flex:auto}}
.ge-gr .ge-inv{flex-wrap:wrap;gap:8px;padding:9px 11px}.ge-gr .ge-inv>div{flex:1 0 60%}.ge-gr .ge-inv .btn{flex:1}
.ge-gr .ge-mb .btn{min-height:36px}
/* Bastion : la cour en 3D reste visible au milieu */
.ge-t-hub{flex-direction:column;justify-content:flex-start;align-items:stretch;gap:10px}
.ge-invs{display:flex;flex-direction:column;align-items:center;gap:8px;flex:none}.ge-invs .ge-inv{width:min(680px,100%)}
.ge-objective{display:grid;grid-template-columns:1fr auto;align-items:center;gap:6px;color:#ffe4a0;font-weight:800;font-size:15px;text-shadow:0 2px 6px black;padding:11px 15px;border-radius:12px;background:#100e20db}.ge-objective span{font-size:13px;color:#fff4e3}.ge-objective progress{grid-column:1/-1;width:100%;height:5px;border:0;border-radius:5px;overflow:hidden;accent-color:#e9b55b}.ge-objective progress::-webkit-progress-bar{background:#ffffff26}.ge-objective progress::-webkit-progress-value{background:linear-gradient(90deg,#c38537,#ffde85)}
.ge-hub .ge-af.im{border:1px solid #dcb26778;box-shadow:inset 0 -18px 34px #06061672;min-height:clamp(112px,19vh,168px)}.ge-hub .ge-af.im b{font-size:clamp(18px,2.4vh,24px);text-shadow:0 2px 5px #000}.ge-hub .ge-af .btn{min-height:44px;white-space:normal}.ge-hub .ge-af.gr{flex-wrap:wrap}.ge-hub .ge-af.gr .btn{width:100%}
html.short .ge-hub .ge-af.im{min-height:78px}html.short .ge-objective{padding:5px 10px;font-size:13px}
.ge-hub{flex:1;min-height:0;display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.ge-faire{pointer-events:auto;width:370px;max-height:100%;display:flex;min-height:0}.ge-faire>.gld-def{display:flex;flex-direction:column;gap:10px;width:100%}
.ge-af{position:relative;flex:none;display:flex;align-items:center;gap:12px;min-height:76px;padding:12px 14px;border-radius:14px;background:linear-gradient(180deg,rgba(38,28,68,.94),rgba(16,11,34,.96));border:1px solid rgba(255,224,170,.2);overflow:hidden}.ge-af>div{flex:1;min-width:0;text-shadow:0 1px 4px #000}
.ge-af b{display:block;font:400 19px/1.2 Anton,Impact,sans-serif;letter-spacing:.02em;color:#fff3d6}.ge-af small{color:#e6dcf8}
.ge-af.im{min-height:112px;align-items:flex-end;background:linear-gradient(180deg,rgba(12,7,26,.12),rgba(12,7,26,.92) 78%),var(--im) center/cover #1a1230}
.ge-af.tr{border-color:rgba(255,209,102,.65);background:linear-gradient(90deg,rgba(120,72,18,.96),rgba(38,24,60,.96))}.ge-af.gr{border-color:rgba(124,242,163,.55)}
.ge-la{width:318px}
/* Campagne : la carte */
.ge-carte{position:relative;flex:0 1 auto;width:100%;aspect-ratio:1400/672;min-height:0;border-radius:16px;overflow:hidden;background:url(img/guilde/carte.webp) center/100% 100% #1a1230;border:1px solid rgba(255,224,170,.3);box-shadow:0 12px 34px rgba(0,0,0,.5)}
.ge-carte svg{position:absolute;inset:0;width:100%;height:100%;z-index:2}.ge-carte path{fill:none;stroke-linecap:round;vector-effect:non-scaling-stroke}.ge-carte .a{stroke:rgba(18,9,24,.7);stroke-width:8}.ge-carte .b{stroke:rgba(236,226,255,.55);stroke-width:3;stroke-dasharray:1 9}.ge-carte .c{stroke:#ffd166;stroke-width:4}
.ge-nuit{position:absolute;inset:0;z-index:1}
.ge-chn{position:absolute;top:10px;z-index:3;max-width:31%;padding:5px 11px;border-radius:8px;background:rgba(12,7,26,.78);display:flex;gap:9px;align-items:baseline}.ge-chn b{font:400 15px Anton,Impact,sans-serif;letter-spacing:.02em;color:#ffe6b0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ge-chn small{flex:none}.ge-chn.ver b{color:#b9afd3}
.ge-nd{position:absolute;z-index:3;width:40px;height:40px;margin:-20px 0 0 -20px;padding:0;border-radius:50%;border:2.5px solid #f3e6c4;background:radial-gradient(circle at 35% 28%,#7a5a3a,#39241c);color:#fff;cursor:pointer;box-shadow:0 3px 8px rgba(0,0,0,.6);transition:transform .15s}.ge-nd>b{font:400 17px/1 Anton,Impact,sans-serif}
.ge-nd.ok{background:radial-gradient(circle at 35% 28%,#ffe39a,#c98518);color:#2a1700;border-color:#fff3d0}.ge-nd.ver{background:#2b2340;border-color:#8f84ad;color:#c5bada;cursor:default}
.ge-nd.boss{width:58px;height:58px;margin:-29px 0 0 -29px}.ge-nd.boss .por{position:absolute;inset:0;width:100%;height:100%;box-shadow:none}.ge-nd.boss>b{position:absolute;left:50%;bottom:-8px;transform:translateX(-50%);min-width:24px;padding:3px 5px;border-radius:7px;background:#120b24;color:#ffe6b0;font-size:14px}.ge-nd.boss.ver .por{filter:grayscale(1) brightness(.55)}
.ge-nd.ici{animation:geP 1.8s ease-in-out infinite}@keyframes geP{50%{box-shadow:0 0 0 9px rgba(255,209,102,.28),0 3px 8px rgba(0,0,0,.6)}}
.ge-nd.sel{border-color:#ffd166;outline:3px solid #fff;outline-offset:2px;transform:scale(1.12);z-index:4}
.ge-et{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1.2fr) minmax(0,1fr);gap:18px;align-items:start;align-content:start;padding:14px 18px;border-radius:16px;background:linear-gradient(180deg,rgba(38,28,68,.95),rgba(16,11,34,.97));border:1px solid rgba(255,224,170,.2);overflow:hidden auto;scrollbar-width:thin}
.ge-et h3{font-size:23px}.ge-et p{font-size:13.5px;color:#ddd3f3;margin-top:6px}.ge-et-e>div{display:flex;flex-wrap:wrap;gap:7px;margin-top:6px}.ge-et-r>div{display:flex;flex-wrap:wrap;gap:6px 12px;margin-top:6px}
.ge-g{min-width:0}.ge-g>*{min-width:0}
span.ge-g{display:inline-flex;flex-direction:row;align-items:center;gap:5px;font-weight:700;font-size:14.5px;color:#fff;white-space:nowrap}span.ge-g .ge-im{width:23px;height:23px}
/* Raid */
.ge-tiers{flex:none;display:grid;grid-template-columns:repeat(3,1fr);gap:0;border-radius:14px;overflow:hidden;border:1px solid rgba(255,224,170,.2);background:rgba(16,11,34,.96)}
.ge-tiers button{padding:9px 14px;border:0;border-bottom:4px solid transparent;background:transparent;color:#fff;text-align:left;cursor:pointer;font:inherit}.ge-tiers button+button{border-left:1px solid rgba(255,255,255,.1)}.ge-tiers b{display:block;font:400 18px/1.2 Anton,Impact,sans-serif;letter-spacing:.02em;color:var(--tc)}.ge-tiers .on{background:color-mix(in srgb,var(--tc) 20%,transparent);border-bottom-color:var(--tc)}
.ge-raids{flex:1 1 auto;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:minmax(120px,1fr);gap:10px}
.ge-rd{position:relative;display:block;padding:0;border:2px solid rgba(255,224,170,.22);border-radius:14px;overflow:hidden;background:var(--im) center/cover #1a1230;color:#fff;cursor:pointer;text-align:left;font:inherit}.ge-rd:hover{border-color:rgba(255,224,170,.6)}.ge-rd.on{border-color:#ffd166;box-shadow:0 0 0 2px rgba(255,209,102,.45),0 8px 24px rgba(0,0,0,.5)}
.ge-rd-t{position:absolute;left:0;right:0;bottom:0;padding:34px 12px 9px;background:linear-gradient(0deg,rgba(9,5,20,.94) 30%,transparent)}.ge-rd-t b{display:block;font:400 18px/1.2 Anton,Impact,sans-serif;letter-spacing:.02em;color:#fff3d6}.ge-rd-t small{color:#e6dcf8}
.ge-rec{position:absolute;top:8px;right:8px;padding:3px 9px;border-radius:7px;background:rgba(9,5,20,.84);font-size:12.5px;font-weight:700;color:#ffe6b0}.ge-rec.ok{background:#2c7d4c;color:#eafff0}
.ge-pal{flex:none;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:22px;padding:13px 18px;border-radius:16px;background:linear-gradient(180deg,rgba(38,28,68,.95),rgba(16,11,34,.97));border:1px solid rgba(255,224,170,.2)}
.ge-pal h3{font-size:21px}.ge-pal-t>div{display:flex;flex-wrap:wrap;gap:5px 13px;margin-top:7px}
.ge-jb{position:relative;height:12px;border-radius:9px;background:rgba(255,255,255,.14);margin-top:6px}.ge-jb i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#e9a93a,#ffe08a)}.ge-jb u{position:absolute;top:-3px;width:4px;height:18px;margin-left:-2px;border-radius:2px;background:#8f84ad}.ge-jb u.ok{background:#fff}
.ge-jt{position:relative;height:38px;margin-top:5px}.ge-jt span{position:absolute;transform:translateX(-50%);font-size:12.5px;line-height:1.25;text-align:center;color:#b9afd3;white-space:nowrap}.ge-jt span b{display:block}.ge-jt span:last-child{transform:translateX(-100%);text-align:right}.ge-jt .ok{color:#ffe6b0}
/* Trésor, membres */
.ge-tre{width:min(1240px,100%)}.ge-xp{display:flex;align-items:center;gap:12px;flex:none}.ge-xp .ge-nv{flex:1;height:10px}
.ge-dons,.ge-miss{display:grid;grid-template-columns:1fr 1fr;gap:6px 22px;flex:none}.ge-miss{margin-top:6px}.ge-miss>h4,.ge-miss>.ge-mi{grid-column:1/-1}
.ge h4{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:18px;padding:6px 0 4px}.ge h4 small{font:600 12.5px Inter,sans-serif}
.ge-mi{display:flex;align-items:center;gap:12px;min-height:64px;padding:9px 0;border-top:1px solid rgba(255,255,255,.11)}.ge-mi>div{flex:1;min-width:0}.ge-mi b{font-size:14.5px}.ge-mi .ge-nv{margin:6px 0 5px}.ge-mi.pris{opacity:.55}
.ge-gs{display:flex;flex-wrap:wrap;align-items:center;gap:3px 11px}.ge-gs .ge-g{font-size:13px}.ge-gs span.ge-g .ge-im{width:19px;height:19px}
/* fenêtre moyenne */
@media(max-width:1180px){.ge-id .ge-nv{display:none}.ge-id b{max-width:130px}}
@media(min-height:860px){html:not(.short) .ge-t-camp .ge-2c{max-height:790px}html:not(.short) .ge-t-raid .ge-2c{max-height:920px}html:not(.short) .ge-t-guild .ge-2c{max-height:660px}}
/* téléphone couché */
html.short .ge{font-size:12.5px;line-height:1.3}
html.short body .ge>.gld-top{gap:6px;padding:calc(3px + var(--st,0px)) calc(8px + var(--sr,0px)) 3px calc(4px + var(--sl,0px))}
html.short body .ge>.gld-mid{padding:6px calc(8px + var(--sr,0px)) calc(6px + var(--sb,0px)) calc(8px + var(--sl,0px))}
html.short .ge small,html.short .ge-id small{font-size:11.5px}
html.short .ge-ret{min-height:38px;padding:0 4px}html.short .ge-ret span,html.short .ge-id>div{display:none}html.short .ge-bl{width:32px;height:36px;font-size:12px}
html.short .gld-tab{min-height:38px;padding:2px 9px 2px 5px;gap:4px;font-size:13px}html.short .gld-tab .ge-im{width:22px;height:22px}html.short .gld-tab .gbdg{position:absolute;top:0;right:0;min-width:16px;height:16px;padding:0 4px;line-height:16px}html.short .gld-tab .gbdg.pt{min-width:9px;width:9px;height:9px;padding:0;top:3px;right:3px}
html.short .ge-jet{font-size:13px;gap:3px}html.short .ge-jet .ge-im{width:21px;height:21px}
html.short .ge-toasts{top:calc(46px + var(--st,0px))}html.short .gld-toast{font-size:13px;padding:7px 14px}
html.short .ge .btn{min-height:34px;padding:3px 11px;font-size:13px;border-radius:9px}html.short .ge .btn.big{min-height:40px;font-size:15px}
html.short .ge-lien{font-size:12px;padding:6px 3px;margin:-3px 0}html.short .ge-cod{font-size:13px}
html.short .ge-2c{grid-template-columns:minmax(0,1fr) clamp(262px,37%,330px);gap:8px}html.short .ge-g{gap:6px}
html.short span.ge-g{font-size:12px;gap:3px}html.short span.ge-g .ge-im,html.short .ge-gs span.ge-g .ge-im{width:17px;height:17px}
html.short .ge-gr{gap:5px;padding:7px 9px;border-radius:12px}html.short .ge-gr>h3{font-size:16px;gap:7px}html.short .ge-gr>h3>small{font-size:11.5px}html.short .ge-gr-c{gap:4px}
html.short .ge-qu,html.short .ge-bas>p,html.short .ge-info{font-size:12px}html.short .ge-bas{gap:4px;padding-top:1px}html.short .ge-bas .ge-2b{gap:6px}html.short .ge-bas .ge-2b>.btn{min-height:38px;padding:3px 6px}html.short .ge-info{padding:7px 9px}
html.short .ge-pl{flex-direction:row;align-items:center;justify-content:space-between;min-height:40px;padding:3px 7px;gap:5px}html.short .ge-pl-n{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 5px;flex:1 1 74px;min-width:62px;align-items:baseline}html.short .ge-pl-n b{font-size:12.5px;grid-column:1/-1}html.short .ge-pl-n small{display:none}html.short .ge-pl-n em{margin:0;font-size:11.5px;grid-column:1/-1}
html.short .ge-pl.moi .ge-pl-n small{display:none}html.short .ge-pl-d{gap:3px;flex:0 1 auto}
html.short .ge-po{width:28px;height:28px}html.short .ge-po u{font-size:11px;line-height:13px;min-width:16px;padding:0 2px;right:-2px;bottom:-4px}
html.short .ge-mini{display:grid;place-items:center;width:32px;min-height:32px;padding:0}html.short .ge-mini span{display:none}html.short .ge-mini svg{display:block}html.short .ge-pl.vide,html.short .ge-pl.att{justify-content:flex-start;min-height:36px;font-size:12.5px;gap:8px}html.short .ge-plus{width:24px;height:24px;font-size:17px}
html.short .ge-gr-c:has(>.ge-pl:nth-child(5)){gap:3px}html.short .ge-gr-c:has(>.ge-pl:nth-child(5))>.ge-pl{min-height:33px;padding-top:1px;padding-bottom:1px}
html.short .ge-x{width:28px;height:28px;line-height:26px;font-size:17px}
html.short .gld-inp{min-height:36px;padding:4px 8px;font-size:14px}html.short .gld-inp.code{width:92px}html.short .ge-code{gap:6px}html.short .ge .ge-code .btn{min-height:36px}
html.short .ge-mb{min-height:42px;gap:7px;padding:3px 0}html.short .ge-mb b{font-size:13px}html.short .ge-mb>em,html.short .ge-mi>em{font-size:12px}html.short .ge-gr .ge-mb .btn{min-height:32px}
html.short .ge-st{font-size:12px;padding-top:5px}html.short .ge-ch{padding:5px 7px;gap:5px}html.short .ge-ch span{font-size:12px;flex-basis:100%}
html.short .ge-inv{padding:5px 9px;gap:8px;border-radius:11px}html.short .ge-inv b{font-size:14px}html.short .ge-cd{width:30px;height:30px;font-size:13px}
html.short .ge-t-hub{gap:6px}html.short .ge-faire{width:36%}html.short .ge-la{width:min(33%,270px)}html.short .ge-faire>.gld-def{gap:6px}
html.short .ge-af{min-height:52px;padding:6px 10px;gap:8px;border-radius:11px}html.short .ge-af b{font-size:15px}html.short .ge-af.im{min-height:74px}
html.short .ge-chn{top:5px;padding:2px 7px;gap:6px}html.short .ge-chn b{font-size:12px}html.short .ge-carte{border-radius:11px}
html.short .ge-nd{width:28px;height:28px;margin:-14px 0 0 -14px;border-width:2px}html.short .ge-nd::after{content:"";position:absolute;inset:-7px}html.short .ge-nd>b{font-size:13px}html.short .ge-nd.boss{width:40px;height:40px;margin:-20px 0 0 -20px}html.short .ge-nd.boss>b{font-size:11.5px;min-width:19px;padding:2px 3px;bottom:-6px}
html.short .ge-et{gap:10px;padding:7px 11px;border-radius:12px}html.short .ge-et h3{font-size:16px}html.short .ge-et p{display:none}html.short .ge-et-e>div,html.short .ge-et-r>div{gap:3px 7px;margin-top:3px}
html.short .ge-tiers{border-radius:11px}html.short .ge-tiers i,html.short .ge-jt span>i{display:none}html.short .ge-tiers button{padding:4px 8px;border-bottom-width:3px}html.short .ge-tiers b{font-size:14px}html.short .ge-tiers small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html.short .ge-raids{gap:6px;grid-auto-rows:minmax(74px,1fr)}html.short .ge-rd{border-radius:10px}html.short .ge-rd-t{padding:18px 7px 4px}html.short .ge-rd-t b{font-size:13px}html.short .ge-rec{top:4px;right:4px;padding:1px 6px;font-size:11.5px}
html.short .ge-pal{gap:12px;padding:6px 11px;border-radius:12px;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}html.short .ge-pal h3{font-size:15px}html.short .ge-pal small{display:none}html.short .ge-pal-t>div{gap:2px 8px;margin-top:3px}html.short .ge-jb{height:8px;margin-top:4px}html.short .ge-jb u{height:14px}html.short .ge-jt{height:15px;margin-top:3px}html.short .ge-jt span{font-size:11px;line-height:1.2}
html.short .ge-dons,html.short .ge-miss{gap:2px 14px}html.short .ge h4{font-size:15px;padding:3px 0 1px}html.short .ge h4 small{font-size:11.5px}html.short .ge-mi{min-height:44px;padding:5px 0;gap:7px}html.short .ge-mi b{font-size:12.5px;line-height:1.2;display:block}html.short .ge-mi .ge-nv{height:4px;margin:3px 0}html.short .ge-gs{gap:1px 7px}
html.short .ge-seul{padding:14px 18px;gap:9px}html.short .ge-seul h3{font-size:20px}html.short .ge-seul p{font-size:13px}html.short .ge-deux{gap:0}html.short .ge-deux>div{gap:7px}
@media(max-width:720px){html.short .ge-jt b i{display:none}html.short .ge-bas .ge-2b>.btn,html.short .ge-bas .ge-2b>.btn.big{font-size:13px;padding:3px 2px}html.short .ge h4{font-size:14px;gap:4px;white-space:nowrap}html.short .ge-qu b{white-space:nowrap}html.short .ge-po{width:24px;height:24px}html.short .ge-pl-d{gap:1px;flex:none}html.short .ge-pl{padding:3px 5px}html.short .ge-pl-n{min-width:52px}html.short .ge-dons,html.short .ge-miss{gap:2px 9px}html.short .ge h4 small{letter-spacing:-.02em}html.short .ge-chn{padding:2px 5px;gap:4px}html.short .ge-chn b{font-size:11.5px}html.short .ge-mini{width:29px}html.short .ge-2c{grid-template-columns:minmax(0,1fr) 268px}}
.ge-fanion{display:grid;grid-template-columns:30% auto;align-items:center;gap:6px 10px;padding:12px;border:1px solid #e8be7d88;border-radius:14px;background:linear-gradient(125deg,#18112c44,#160d2bed 55%),var(--fanion);overflow-wrap:anywhere;text-shadow:0 1px 5px #090615}
.ge-fanion svg{width:100%}.ge-fanion h3{font-size:20px}.ge-fanion p,.ge-fanion button,.ge-objective small{grid-column:1/-1}.ge-fanion button{justify-self:start}
.ge-objective small{font-weight:500}.ge-faire>.gld-def>*{flex:none}
.ge-effectif .ge-rang{min-width:28px;text-align:center;color:#d7cde0;font-variant-numeric:tabular-nums}
.ge-effectif [data-place="1"]{color:#ffda75}.ge-effectif [data-place="2"]{color:#d2dfef}.ge-effectif [data-place="3"]{color:#edab82}
.ge-effectif .ge-soi{background:linear-gradient(90deg,#ffcf621a,transparent);border-radius:8px}
.ge-objective span{text-align:right;font-variant-numeric:tabular-nums}
.ge-collecte [data-x="gld:coffre"]:enabled{box-shadow:0 0 15px #f4bc4c38}
.ge-evenement{border-top:1px solid #ffdc971f;padding:6px 0;overflow-wrap:anywhere}.ge-evenement small{display:block;color:#ffdc97}
.ge-edition label{display:grid;margin:10px 0;gap:5px}.ge-edition input,.ge-edition select{min-width:0;width:100%;box-sizing:border-box;font:16px system-ui;border-radius:9px;border:1px solid #ffdc9777;background:#120d24;color:#fff4dc;height:42px;padding:4px 8px;user-select:text}
.ge-raccourcis,.ge-comptoir{display:flex;justify-content:center;gap:6px;flex:none;pointer-events:auto}.ge-raccourcis .btn{flex:1;padding-inline:5px}
.ge-t-shop{flex-direction:column;gap:6px}.ge-t-shop .ge-collecte{flex:1;max-height:680px}.ge-t-shop .gbq{min-height:0}
.ge-effectif .ge-gr-c>*,.ge-collecte .ge-gr-c>*,.ge-la .ge-gr-c>*{flex:none}.ge-effectif strong,.ge-collecte p b{color:#ffdc97}.ge-effectif .ge-mb small{white-space:normal}.ge-effectif .ge-gr-c>.btn,.ge-collecte .ge-gr-c>.btn{white-space:normal}
.ge-t-hub>.ge-invs:empty{display:none}.ge-t-hub>.ge-invs .ge-inv{flex:none}.ge-t-hub>.ge-invs{max-height:32%;overflow:auto;pointer-events:auto}
@media(max-width:1120px){.ge-collecte .ge-dons,.ge-collecte .ge-miss{grid-template-columns:1fr}.ge-ret span,.gld-top .ge-id>div{display:none}.ge-nav .gld-tab{padding-inline:6px}}
@media(max-width:900px){.ge-nav .gld-tab .ge-im,.gld-top .ge-id{display:none}.ge-collecte h3 small{display:none}html.short .ge-hub .ge-faire{width:42%}html.short .ge-hub .ge-la{width:39%}.ge-fanion{padding:7px}.ge-fanion h3{font-size:16px}.ge-collecte .ge-gr-c .btn{padding-inline:6px}}
@media(max-width:620px){.ge-nav .gld-tab,html.short .ge-nav .gld-tab{font-size:11px;padding-inline:3px}.ge-jet{display:none}.ge .ge-effectif,.ge .ge-collecte,html.short .ge .ge-effectif,html.short .ge .ge-collecte{grid-template-columns:1fr;grid-template-rows:auto auto;overflow-y:auto;align-content:start}.ge-collecte .ge-gr:last-child{grid-row:1}.ge .ge-tre .ge-gr,.ge .ge-tre .ge-gr-c{overflow:visible;min-height:auto;max-height:none}.ge .ge-hub{display:grid;grid-template-columns:1fr;overflow-y:auto;pointer-events:auto;align-content:start}.ge .ge-hub .ge-faire,.ge .ge-hub .ge-la,html.short .ge .ge-hub .ge-faire,html.short .ge .ge-hub .ge-la{width:100%;max-height:none;min-height:auto}.ge .ge-hub .gld-def{overflow:visible}.ge .gld-top{gap:4px;padding-inline:4px}.ge .gld-tab .gbdg{position:absolute;top:0;right:0;font-size:10px;line-height:13px;height:13px;min-width:13px}.ge .ge-ret{padding:0}.ge .ge-fanion svg{max-width:100px}}
`;
  // milieu de la place laissée libre entre les deux colonnes du Bastion, en part de la largeur (la caméra s'y centre)
  let mil = 0, milT = 0;
  function milieu() {
    if (Date.now() - milT > 400) { milT = Date.now(); const h = document.querySelector('.ge-hub'), a = h && h.querySelector('.ge-faire'), b = h && h.querySelector('.ge-la'); mil = a && b && h.offsetWidth ? (a.offsetWidth - b.offsetWidth) / 2 / h.offsetWidth : 0 }
    return mil;
  }
  window.GuildeEcrans = { init, milieu, cadre, horsLigne, attente, sansGuilde, bastion, campagne, raid, tresor, membres, x, maj, avantVue, apres, compte, pret, missionsSave, dragonsCour, semaine, QUOT, HEBDO };
})();
