/* Arène des Dragons — comptes joueurs (nom + mot de passe) et niveau de compte.
   Fichier séparé : le jeu marche sans lui (chaque accroche de index.html est gardée par window.Compte).
   Pas de serveur pour l'instant : les comptes vivent dans le navigateur (localStorage), derrière
   l'interface « Stock » ci-dessous, qui n'a qu'une seule réalisation : « local ».
   Le mot de passe n'est jamais gardé : seule une empreinte PBKDF2-SHA256 salée (310 000 tours) l'est. */
(function () {
  'use strict';
  const PFX = 'arene-compte:',          // un enregistrement par compte : arene-compte:<nom en minuscules>
    KSES = 'arene-compte-session',      // { n: nom en minuscules, j: jeton aléatoire } : rester connecté
    KINV = 'arene-compte-invite',       // partie d'invité mise de côté pendant qu'un compte est connecté
    ITER = 310000, TE = new TextEncoder(),
    NOM_OK = /^[A-Za-z0-9_-]{3,16}$/;
  const ls = {
    get(k) { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v) } catch (e) { return null } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch (e) { return false } },
    del(k) { try { localStorage.removeItem(k) } catch (e) { } }
  };
  const b64 = a => { let s = ''; for (let i = 0; i < a.length; i++)s += String.fromCharCode(a[i]); return btoa(s) },
    unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)),
    hasard = n => crypto.getRandomValues(new Uint8Array(n)),
    copie = o => JSON.parse(JSON.stringify(o));
  async function empreinte(cle, mdp, sel, iter) {
    const base = await crypto.subtle.importKey('raw', TE.encode(mdp), 'PBKDF2', false, ['deriveBits']),
      m = TE.encode('arene-dragons|compte|' + cle + '|'), s = new Uint8Array(m.length + sel.length); s.set(m); s.set(sel, m.length);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: s, iterations: iter, hash: 'SHA-256' }, base, 256));
  }
  const egal = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++)d |= a[i] ^ b[i]; return d === 0 };
  const erreur = (code) => { const e = new Error(code); e.code = code; return e };

  /* ---------- Stock « local » : create / sign in / save / load / sign out / change password ----------
     Une session = { nom, cle, jeton }. Un futur stock distant doit offrir exactement ces méthodes
     (en promesses) : creer, connecter, reprendre, sauver, charger, deconnecter, changerMdp, existe, liste. */
  const local = {
    nom: 'local',
    existe(cle) { return !!ls.get(PFX + cle) },
    liste() {
      const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(PFX) === 0) { const r = ls.get(k); if (r && r.nom) out.push(r.nom) } } } catch (e) { }
      return out.sort((a, b) => a.localeCompare(b));
    },
    async creer(nom, mdp, partie) {
      const cle = nom.toLowerCase(); if (this.existe(cle)) throw erreur('pris');
      const sel = hasard(16), h = await empreinte(cle, mdp, sel, ITER), jeton = b64(hasard(18));
      const rec = { v: 1, nom, sel: b64(sel), it: ITER, h: b64(h), j: jeton, cree: Date.now(), vu: Date.now(), partie: copie(partie) };
      if (!ls.set(PFX + cle, rec)) throw erreur('plein');
      ls.set(KSES, { n: cle, j: jeton });
      return { nom, cle, jeton };
    },
    async connecter(nom, mdp) {
      const cle = nom.toLowerCase(), rec = ls.get(PFX + cle); if (!rec) throw erreur('inconnu');
      const h = await empreinte(cle, mdp, unb64(rec.sel), rec.it || ITER); if (!egal(h, unb64(rec.h))) throw erreur('mdp');
      if (!rec.j) rec.j = b64(hasard(18)); rec.vu = Date.now(); ls.set(PFX + cle, rec); ls.set(KSES, { n: cle, j: rec.j });
      return { nom: rec.nom, cle, jeton: rec.j };
    },
    /* au chargement de la page : la session tient si le jeton gardé correspond à celui du compte */
    reprendre() {
      const s = ls.get(KSES); if (!s || !s.n || !s.j) return null;
      const rec = ls.get(PFX + s.n); if (!rec || !rec.j || rec.j !== s.j) { ls.del(KSES); return null }
      return { nom: rec.nom, cle: s.n, jeton: s.j };
    },
    sauver(ses, partie) {
      const rec = ls.get(PFX + ses.cle); if (!rec || rec.j !== ses.jeton) return false;
      rec.partie = partie; rec.vu = Date.now(); return ls.set(PFX + ses.cle, rec);
    },
    charger(ses) { const rec = ls.get(PFX + ses.cle); return rec && rec.j === ses.jeton ? rec.partie : null },
    deconnecter(ses) {
      const rec = ls.get(PFX + ses.cle); if (rec && rec.j === ses.jeton) { rec.j = null; ls.set(PFX + ses.cle, rec) }
      ls.del(KSES);
    },
    async changerMdp(ses, ancien, nouveau) {
      const rec = ls.get(PFX + ses.cle); if (!rec || rec.j !== ses.jeton) throw erreur('session');
      const h = await empreinte(ses.cle, ancien, unb64(rec.sel), rec.it || ITER); if (!egal(h, unb64(rec.h))) throw erreur('mdp');
      const sel = hasard(16), h2 = await empreinte(ses.cle, nouveau, sel, ITER);
      rec.sel = b64(sel); rec.it = ITER; rec.h = b64(h2); rec.j = b64(hasard(18)); ls.set(PFX + ses.cle, rec); ls.set(KSES, { n: ses.cle, j: rec.j });
      return { nom: rec.nom, cle: ses.cle, jeton: rec.j };
    }
  };
  const Stock = local;

  /* ---------- niveau de compte ----------
     XP pour passer du niveau n au niveau n+1 : 40 + 10 n (50, 60, 70…). Niveau 100 au plus (53 460 XP au total). */
  const NMAX = 100, besoin = n => 40 + 10 * n;
  function niveau(xp) {
    let n = 1, x = Math.max(0, Math.floor(xp || 0));
    while (n < NMAX && x >= besoin(n)) { x -= besoin(n); n++ }
    return { n, dans: x, pour: n < NMAX ? besoin(n) : 0, max: n >= NMAX };
  }
  const XP = {
    camp: s => 20 + Math.floor(s / 2),   // 1re victoire d'une étape de campagne (20 à 50)
    campBis: 5,                          // étape déjà faite
    exp: 15, expBoss: 40,                // expédition (combat, boss final)
    dj: f => 30 + 5 * f, djBis: 10,      // donjon : 1er passage d'un étage (35 à 80), puis 10
    tri: 40, triBis: 10,                 // épreuves légendaires
    pvp: 25,                             // victoire en ligne
    quete: 15,                           // palier de quête récupéré
    dragon: 5                            // (rétroactif) chaque dragon possédé en plus des 3 du départ
  };
  /* récompense d'une montée de niveau : 10 gemmes, et un coffre d'argent tous les 5 niveaux */
  const recompense = n => ({ gems: 10, argent: n % 5 === 0 ? 1 : 0 });

  let B = null, ses = null, etat = { onglet: 'cx', msg: '', bad: 0, busy: 0, nom: '', mdp: 0 }, dernier = null;
  const SV = () => B.SV;

  function retro(sv) {
    if (sv.cxr) return 0;
    let x = 0; const ct = sv.ct || {}, st = Math.max(0, sv.stage | 0), dj = Math.max(0, sv.dj | 0);
    for (let s = 1; s <= st; s++)x += XP.camp(s);
    for (let f = 1; f <= dj; f++)x += XP.dj(f);
    const tr = Object.values(sv.tr || {}).reduce((a, b) => a + (b | 0), 0); x += tr * XP.tri;
    x += Math.max(0, (ct.win | 0) - st - dj - tr) * XP.campBis;
    x += Object.values(sv.qd || {}).reduce((a, b) => a + (b | 0), 0) * XP.quete;
    x += Math.max(0, Object.keys(sv.owned || {}).length - 3) * XP.dragon;
    x += Math.min(10, (sv.ex && sv.ex.node) | 0) * XP.exp;
    x += (ct.pvp | 0) * 10;
    sv.cx = (sv.cx | 0) + x; sv.cxr = 1; sv.cn = niveau(sv.cx).n;
    return x;
  }
  /* ajoute de l'XP ; renvoie les niveaux gagnés (récompenses déjà versées) */
  function gagner(n) {
    const sv = SV(); if (!n) return [];
    const avant = niveau(sv.cx).n; sv.cx = (sv.cx | 0) + n; const apres = niveau(sv.cx).n, gains = [];
    for (let l = Math.max(avant, sv.cn || 1) + 1; l <= apres; l++) {
      const r = recompense(l); sv.gems += r.gems; if (r.argent) sv.chests.argent = (sv.chests.argent | 0) + r.argent; gains.push({ l, r });
    }
    sv.cn = Math.max(sv.cn || 1, apres);
    if (gains.length) setTimeout(() => annonce(gains), 350);
    return gains;
  }
  function annonce(gains) {
    const g = gains[gains.length - 1], gem = gains.reduce((a, x) => a + x.r.gems, 0), ar = gains.reduce((a, x) => a + x.r.argent, 0);
    const d = document.createElement('div'); d.className = 'cniv';
    d.innerHTML = `<small>Niveau de compte</small><b>Niveau ${g.l} !</b><span>+${gem} gemmes${ar ? ` · +${ar} coffre${ar > 1 ? 's' : ''} d’argent` : ''}</span>`;
    document.body.appendChild(d); setTimeout(() => d.remove(), 3200);
    try { B.sfx('lvl') } catch (e) { }
  }

  /* ---------- branchement sur le jeu ---------- */
  function choisirPartie() {
    ses = Stock.reprendre();
    if (ses) {
      const p = Stock.charger(ses), cur = SV();
      // la copie de travail du jeu (localStorage du jeu) appartient à ce compte : on garde la plus récente
      if (p && p.owned && (p.rev || 0) > (cur.rev || 0)) B.charger(copie(p));
    }
    const x = retro(SV()); if (x) { B.save(); B.toast(`Niveau de compte ${niveau(SV().cx).n}, calculé d’après ta progression (${x} XP).`) }
    else if (ses) Stock.sauver(ses, copie(SV()));
  }
  function reglages(sv) { const o = {}; ['q', 'qlock', 'qfix', 'snd', 'cine', 'auto'].forEach(k => { if (sv[k] != null) o[k] = sv[k] }); return o }
  function adopter(p) { // remplace la partie en cours par p (déjà normalisable)
    const r = reglages(SV()); B.charger(Object.assign(copie(p), r)); retro(SV()); B.save();
  }
  const dire = (t, bad) => { etat.msg = t; etat.bad = bad ? 1 : 0; etat.busy = 0; B.render() };
  const MSG = {
    inconnu: 'Aucun compte à ce nom sur cet appareil. Un compte créé sur un autre appareil n’est pas encore visible ici.',
    mdp: 'Mot de passe incorrect.', pris: 'Ce nom de joueur est déjà pris sur cet appareil.',
    plein: 'Le navigateur refuse d’enregistrer (mémoire pleine ou navigation privée).', session: 'Session expirée : reconnecte-toi.'
  };
  const lire = id => { const e = document.getElementById(id); return e ? e.value : '' };
  function verifNom(n) { return NOM_OK.test(n) ? '' : 'Le nom doit faire 3 à 16 caractères : lettres sans accent, chiffres, _ ou -.' }

  async function soumettre(f) {
    if (etat.busy) return;
    if (!(window.crypto && crypto.subtle)) return dire('Ce navigateur ne sait pas chiffrer : ouvre le jeu dans un navigateur récent.', 1);
    if (f === 'cx' || f === 'cr') {
      const nom = lire('cpn').trim(), mdp = lire('cpm'), mdp2 = lire('cpm2'); etat.nom = nom;
      const e = verifNom(nom) || (mdp.length < 6 ? 'Le mot de passe doit faire au moins 6 caractères.' : '') || (f === 'cr' && mdp !== mdp2 ? 'Les deux mots de passe ne sont pas identiques.' : '');
      if (e) return dire(e, 1);
      etat.busy = 1; etat.msg = ''; B.render();
      try {
        if (f === 'cr') {
          ses = await Stock.creer(nom, mdp, SV()); B.save();
          dire(`Compte « ${nom} » créé. Ta partie actuelle lui est rattachée.`);
        } else {
          const s = await Stock.connecter(nom, mdp), p = Stock.charger(s);
          if (!ses) ls.set(KINV, copie(SV()));           // la partie d'invité est mise de côté, rendue à la déconnexion
          else Stock.sauver(ses, copie(SV()));
          ses = s; if (p && p.owned) adopter(p); else B.save();
          dire(`Bon retour, ${s.nom} !`);
        }
      } catch (er) { dire(MSG[er && er.code] || 'Échec inattendu : réessaie.', 1) }
      return;
    }
    if (f === 'pw' && ses) {
      const a = lire('cpa'), n = lire('cpm'), n2 = lire('cpm2');
      const e = n.length < 6 ? 'Le nouveau mot de passe doit faire au moins 6 caractères.' : n !== n2 ? 'Les deux nouveaux mots de passe ne sont pas identiques.' : '';
      if (e) return dire(e, 1);
      etat.busy = 1; etat.msg = ''; B.render();
      try { ses = await Stock.changerMdp(ses, a, n); etat.mdp = 0; dire('Mot de passe changé.') }
      catch (er) { dire(er && er.code === 'mdp' ? 'Mot de passe actuel incorrect.' : (MSG[er && er.code] || 'Échec inattendu : réessaie.'), 1) }
    }
  }
  function action(a, v) {
    if (a === 'tab') { etat.onglet = v; etat.msg = ''; return B.render() }
    if (a === 'pre') { etat.onglet = 'cx'; etat.nom = v; etat.msg = ''; B.render(); const p = document.getElementById('cpm'); if (p) p.focus(); return }
    if (a === 'mdp') { etat.mdp = etat.mdp ? 0 : 1; etat.msg = ''; return B.render() }
    if (a === 'out' && ses) {
      Stock.sauver(ses, copie(SV())); const n = ses.nom; Stock.deconnecter(ses); ses = null;
      const inv = ls.get(KINV); ls.del(KINV);
      adopter(inv && inv.owned ? inv : B.fresh());
      etat.onglet = 'cx'; etat.nom = n; etat.mdp = 0; return dire(`Déconnecté. Ta partie reste enregistrée dans le compte « ${n} ».`);
    }
  }
  document.addEventListener('submit', e => {
    const f = e.target && e.target.closest && e.target.closest('form[data-cpf]'); if (!f) return;
    e.preventDefault(); e.stopPropagation(); soumettre(f.dataset.cpf);
  }, true);
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('[data-cpt]'); if (!b || b.disabled) return;
    e.preventDefault(); try { B.sfx('ui') } catch (er) { } const [a, v] = b.dataset.cpt.split(':'); action(a, v);
  }, true);

  /* ---------- affichage ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function avatar() { const sv = SV(), id = (sv.team || []).find(i => sv.owned[i]) || Object.keys(sv.owned || {})[0]; try { return id ? B.portrait(id) : '' } catch (e) { return '' } }
  function barre(nv) { return `<i class="cpb"><i style="width:${nv.max ? 100 : Math.round(nv.dans / nv.pour * 100)}%"></i></i>` }
  function puce() {
    if (!B) return ''; const nv = niveau(SV().cx);
    return `<button class="cpuce${ses ? ' on' : ''}" data-go="compte" aria-label="Compte : ${ses ? esc(ses.nom) : 'se connecter'}, niveau ${nv.n}">${avatar()}<span class="cpt"><b>${ses ? esc(ses.nom) : 'Se connecter'}</b><small>Niv. ${nv.n}</small>${barre(nv)}</span></button>`;
  }
  function stats() {
    const sv = SV(), ct = sv.ct || {}, tot = B.nDragons(), tr = Object.values(sv.tr || {}).reduce((a, b) => a + (b | 0), 0);
    return `<div class="cpst">${[['Victoires', ct.win | 0], ['Dragons', `${Object.keys(sv.owned).length} / ${tot}`], ['Campagne', `${sv.stage | 0} / ${B.NSTAGE}`], ['Donjon', `${sv.dj | 0} / 10`], ['Missions légendaires', tr], ['Combats en ligne', ct.pvp | 0]].map(([k, v]) => `<span><small>${k}</small><b>${v}</b></span>`).join('')}</div>`;
  }
  function vue() {
    const nv = niveau(SV().cx), b = etat.busy, msg = etat.msg ? `<p class="note${etat.bad ? ' bad' : ''}" role="status">${esc(etat.msg)}</p>` : '',
      ici = '<p class="sub cpici">Pour l’instant, ton compte est enregistré sur cet appareil seulement.</p>',
      fich = `<p class="sub">Changer d’appareil : <button class="btn ghost" data-go="acct">Sauvegarde dans un fichier (e-mail + mot de passe)</button></p>`;
    let h;
    if (ses) {
      h = `<div class="cphead">${avatar()}<div><h2>${esc(ses.nom)}</h2><p class="sub">Niveau de compte <b>${nv.n}</b>${nv.max ? ' (maximum)' : ''}</p>${barre(nv)}<p class="sub">${nv.max ? 'Niveau maximum atteint.' : `${nv.dans} / ${nv.pour} XP · encore ${nv.pour - nv.dans} XP avant le niveau ${nv.n + 1}`}</p></div></div>
      ${msg}${stats()}
      <div class="rowb l"><button class="btn" data-cpt="mdp">Changer le mot de passe</button><button class="btn ghost" data-cpt="out">Se déconnecter</button></div>
      ${etat.mdp ? `<form class="cpf" data-cpf="pw" autocomplete="on"><input type="text" name="username" autocomplete="username" value="${esc(ses.nom)}" hidden readonly><div class="accf"><label>Mot de passe actuel<input id="cpa" type="password" autocomplete="current-password" required></label><label>Nouveau mot de passe, 6 caractères au moins<input id="cpm" type="password" autocomplete="new-password" minlength="6" required></label><label>Confirme le nouveau<input id="cpm2" type="password" autocomplete="new-password" minlength="6" required></label></div><div class="rowb l"><button class="btn big" type="submit"${b ? ' disabled' : ''}>${b ? 'Vérification…' : 'Changer'}</button></div></form>` : ''}
      ${ici}${fich}`;
    } else {
      const cr = etat.onglet === 'cr', autres = Stock.liste();
      h = `<p class="lead">Tu joues en <b>invité</b> (niveau de compte ${nv.n}). Crée un compte pour garder ta partie sous ton nom : ta partie actuelle lui sera rattachée.</p>
      <div class="sortbar cptabs" role="tablist"><button class="chip${cr ? '' : ' on'}" role="tab" aria-selected="${!cr}" data-cpt="tab:cx">Connexion</button><button class="chip${cr ? ' on' : ''}" role="tab" aria-selected="${cr}" data-cpt="tab:cr">Créer un compte</button></div>
      ${msg}
      <form class="cpf" data-cpf="${cr ? 'cr' : 'cx'}" autocomplete="on"><div class="accf">
      <label>Nom de joueur<input id="cpn" name="username" type="text" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="16" required value="${esc(etat.nom || '')}" placeholder="3 à 16 caractères"></label>
      <label>Mot de passe${cr ? ', 6 caractères au moins' : ''}<input id="cpm" name="password" type="password" autocomplete="${cr ? 'new-password' : 'current-password'}" minlength="6" required></label>
      ${cr ? '<label>Confirme le mot de passe<input id="cpm2" name="password2" type="password" autocomplete="new-password" minlength="6" required></label>' : ''}
      </div><div class="rowb l"><button class="btn big" type="submit"${b ? ' disabled' : ''}>${b ? 'Vérification…' : cr ? 'Créer mon compte' : 'Se connecter'}</button><button class="btn ghost" type="button" data-go="home">Jouer en invité</button></div></form>
      ${autres.length && !cr ? `<p class="sub">Comptes sur cet appareil : ${autres.map(n => `<button class="chip" type="button" data-cpt="pre:${esc(n)}">${esc(n)}</button>`).join(' ')}</p>` : ''}
      ${ici}${fich}`;
    }
    return B.nav('Compte') + `<main class="pg cpage">${h}<p class="sub cpxp">XP de compte : victoires en campagne, expédition, donjon, épreuves et arène en ligne (moins pour une étape déjà faite), et paliers de quête. Chaque niveau rapporte 10 gemmes, et un coffre d’argent tous les 5 niveaux.</p></main>`;
  }
  /* fin de combat : XP selon le mode (appelé une fois, juste après finish()) */
  function combat(G) {
    if (!G || G.cxp != null) return; G.cxp = 0;
    if (G.auto || G.mode === 'duel') return;
    const r = G.rew || {}; if (r.lost) return;
    let n = 0;
    if (G.mode === 'pvp') n = r.win ? XP.pvp : 0;
    else if (G.mode !== 'solo') return;
    else if (G.kind === 'dj') n = r.first ? XP.dj(r.f || 1) : XP.djBis;
    else if (G.kind === 'exp') n = r.last ? XP.expBoss : XP.exp;
    else if (G.kind) n = r.unlock || r.gold >= 300 ? XP.tri : XP.triBis;   // épreuves : 300 or = première réussite de la mission
    else if (G.winner === 0) n = r.first ? XP.camp(G.stage | 0) : XP.campBis;
    if (!n) return;
    G.cxp = n; G.cxl = gagner(n).map(g => g.l); B.save();
  }
  function decore(h, G) {
    if (!G || !G.over || !G.cxp) return h;
    const i = h.indexOf('class="endbox'), j = i < 0 ? -1 : h.indexOf('</h2>', i); if (j < 0) return h;
    const l = G.cxl && G.cxl.length ? ` · <b>niveau ${G.cxl[G.cxl.length - 1]} !</b>` : '';
    return h.slice(0, j + 5) + `<p class="cxpgain">+${G.cxp} XP de compte${l}</p>` + h.slice(j + 5);
  }
  function quete() { gagner(XP.quete) }          // le jeu sauvegarde juste après
  function avant(sv) { if (sv && !sv.cxr) retro(sv) }
  function sauve(sv) { if (ses) Stock.sauver(ses, copie(sv)) }

  const CSS = `
.cpuce{display:inline-flex;align-items:center;gap:8px;flex:none;max-width:220px;padding:4px 12px 4px 4px;border-radius:999px;background:rgba(14,10,28,.78);border:1px solid rgba(255,255,255,.18);color:var(--ink,#fff);font:inherit;cursor:pointer;backdrop-filter:blur(6px);text-align:left;min-height:44px;pointer-events:auto;position:relative;z-index:6}
.cpuce:hover{border-color:var(--gold,#ffd166)}.cpuce.on{border-color:rgba(255,209,102,.55)}
.cpuce .por{width:34px;height:34px;flex:none;display:block}
.cpt{display:grid;grid-template-columns:auto auto;column-gap:8px;align-items:baseline;min-width:0}
.cpt b{font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:110px}
.cpt small{font-size:12px;font-weight:800;color:var(--gold,#ffd166);white-space:nowrap}
.cpb{display:block;grid-column:1/-1;height:4px;border-radius:4px;background:rgba(255,255,255,.16);overflow:hidden;margin-top:3px;min-width:60px}
.cpb>i{display:block;height:100%;background:linear-gradient(90deg,#ffd166,#ff9f43);border-radius:4px}
.hubtop .cpuce{margin-left:8px}.top .cpuce{margin-left:auto}
.cpage .cphead{display:flex;gap:16px;align-items:center;margin:8px 0 12px}.cpage .cphead .por{width:72px;height:72px;flex:none;display:block}
.cpage .cphead h2{margin:0}.cpage .cphead>div{flex:1;min-width:0}.cpage .cphead .cpb{height:8px;max-width:420px}
.cpst{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin:12px 0}
.cpst span{display:grid;padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.07);border:1px solid var(--line,rgba(255,255,255,.15))}
.cpst small{color:var(--muted,#bbb);font-size:12px}.cpst b{font-size:18px}
.cptabs{margin:6px 0 4px;display:flex;gap:8px}.cpage .cpici{font-weight:700}.cpage .cpxp{opacity:.8;font-size:13px;margin-top:22px}
.cpage .accf{grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}
.cxpgain{color:#ffd166!important;font-weight:800;margin:2px 0 6px!important}
.cniv{position:fixed;left:50%;top:10%;transform:translateX(-50%);z-index:1000;pointer-events:none;text-align:center;padding:14px 30px;border-radius:20px;background:rgba(40,26,80,.95);border:3px solid #ffd166;box-shadow:0 10px 40px rgba(0,0,0,.6);animation:cniv 3.2s ease-out forwards}
.cniv small{display:block;font-weight:800;font-size:13px;color:#cfc3ff;letter-spacing:.04em;text-transform:uppercase}
.cniv b{display:block;font:400 clamp(28px,5vw,48px) Anton,Impact,sans-serif;color:#ffd166;text-shadow:0 3px 0 #1c0308}
.cniv span{display:block;font-weight:800;color:#fff}
@keyframes cniv{0%{opacity:0;transform:translate(-50%,-14px) scale(.9)}10%{opacity:1;transform:translate(-50%,0) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-8px)}}
html.short .cpuce{padding:2px 10px 2px 2px;min-height:36px;gap:6px}html.short .cpuce .por{width:28px;height:28px}
html.short .cpt b{max-width:92px;font-size:12px}html.short .cpt small{font-size:11px}html.short .cpb{min-width:44px;margin-top:2px}
html.short .hubtop .logo{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}
html.short .hubtop .cpuce{margin-left:4px}
:where(html.w759) .hubtop .cpuce{margin:6px 0 0}
`;
  function init(bridge) {
    B = bridge;
    const st = document.createElement('style'); st.id = 'compte-css'; st.textContent = CSS; document.head.appendChild(st);
    try { choisirPartie() } catch (e) { console.warn('Compte :', e) }
  }
  window.Compte = { init, puce, vue, combat, decore, quete, avant, sauve, niveau, besoin, XP, stock: () => Stock, session: () => ses && { nom: ses.nom } };
})();
