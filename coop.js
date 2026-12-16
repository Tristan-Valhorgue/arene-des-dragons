/* Arène des Dragons — Histoire à deux : le salon à deux par-dessus duel.js (window.Coop).
   Le serveur du jeu ne fait que recopier la « présence » de chacun chez l'autre (comme l'arène en ligne) : chaque
   appareil recalcule le combat avec la même graine, les mêmes fiches et la même suite d'actions.
   Clés de présence (≤ 8 lettres) : mo 'h2' (hôte), hv H2V, hr empreinte des règles, n pseudo, h hôte, v PVPV, r pvpR,
   hc chapitre de l'invité, fx fiches, ok équipe prête, et étape (hôte) « n:type:ch.cb », dx réglage du combat (hôte),
   pr étape où l'on est prêt, a mes actions « n#e.e.e », ai actions des ennemis (hôte), au mon Auto,
   ps position de l'hôte au salon « chapitre:étape:faites » (pour que l'invité voie le même parcours « Tu es ici »).
   Une entrée d'action : <index du dragon actif><b|s|d|u><index de la cible>~<chk>[_<assistant>].
   Seul (sans réseau) : les mêmes étapes tournent sur l'appareil, rien n'est envoyé.
   Branché par histoire2.js (Coop.init(ev) appelé depuis Histoire2.init). Ne touche pas au serveur. */
(() => {
  'use strict';
  let EV = null;
  const _ = n => EV(n);
  const ABS = 10 * 60 * 1000;          // ms : au salon, partenaire déconnecté depuis plus longtemps = parti (place libérée par le serveur)
  const ABS_JEU = 25 * 1000;           // ms : pendant le chapitre (page fermée, rechargée, réseau coupé) = parti, l'autre finit seul
  const L2K = { b: 'basic', s: 'special', d: 'special2', u: 'ult' }, K2L = { basic: 'b', special: 's', special2: 'd', ult: 'u' };
  const RX = /^(\d+)([bsduv])(\d+)~([0-9a-z]{3})(?:_(\d+))?$/;

  /* état du salon (une seule partie à la fois) */
  const C = {
    on: 0,          // dans un salon en ligne
    solo: 0,        // partie seule (aucun réseau)
    host: 0, moi: 0, code: '',
    seul: 0,        // le partenaire est parti (ou écart) : on finit seul
    pp: null,       // dernière présence connue du partenaire (gardée après son départ : ses actions déjà reçues restent jouables)
    et: null,       // étape courante {n, t, ch, cb}
    dx: '',         // réglage du combat courant
    pr: 0,          // mon « prêt »
    fait: {},       // étapes déjà lancées ici
    a: [], ai: [],  // mes actions / actions ennemies (hôte) du combat courant
    laT: 0, incT: 0, msg: '', err: '', attenteJ: 0, raison: '',
    vuL: 0          // invité : hôte déjà vu au salon (sans étape ou étape 'l') : le chapitre lancé ensuite n'est pas une arrivée en pleine partie
  };
  const D = () => (window.Duel ? Duel.etat : {});
  const H2 = () => window.Histoire2;

  /* ---------- présence ---------- */
  function set(p) { if (C.on) _('netSet')(p) }
  function partenaire() { return C.on ? C.pp : null }
  const local = () => !C.on || !!C.seul;

  /* ---------- entrer / sortir ---------- */
  function prepNet() { const S = _('S'); S.h2net = 1; window.__nop2p = true; C.err = ''; C.msg = '' }
  function creer() {
    if (!window.Duel || !Duel.dispo() || _('NET').kind !== 'srv') { C.err = 'Le serveur du jeu ne répond pas : tu peux jouer seul.'; return _('render')() }
    quitter(true); prepNet(); C.attenteJ = Date.now();
    Duel.creer(5);
  }
  function rejoindre(code) {
    code = String(code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
    if (code.length !== 5) { C.err = 'Le code fait 5 lettres.'; return _('render')() }
    if (!window.Duel || !Duel.dispo() || _('NET').kind !== 'srv') { C.err = 'Le serveur du jeu ne répond pas : tu peux jouer seul.'; return _('render')() }
    quitter(true); prepNet(); C.attenteJ = Date.now();
    Duel.rejoindre(code);
  }
  function seulDebut() {
    quitter(true); reset(); C.solo = 1; C.host = 1; C.moi = 0; C.seul = 1;
  }
  function reset() {
    if (C.attSc) { clearTimeout(C.attSc); C.attSc = 0 }
    Object.assign(C, { on: 0, solo: 0, host: 0, moi: 0, code: '', seul: 0, pp: null, et: null, dx: '', pr: 0, fait: {}, a: [], ai: [], laT: 0, incT: 0, raison: '', eq: '', res: null, tard: 0, vuL: 0 });
  }
  /* quitte le salon (sans rien dire si discret) */
  function quitter(discret) {
    const S = _('S'), etait = C.on || S.h2net;
    if (C.on || S.h2net) { try { if (window.Duel) Duel.quitter() } catch (e) { } }
    S.h2net = 0; window.__nop2p = false;
    if (S.pvp && (S.pvp.state === 'h2' || S.pvp.state === 'wait')) S.pvp = null;
    if (etait) { const N = _('NET'); ['mo', 'hv', 'hr', 'hc', 'fx', 'ok', 'et', 'dx', 'pr', 'a', 'ai', 'au', 'in', 'rt', 'ps', 'n', 'h', 'v', 'r'].forEach(k => { delete N.me[k] }) }
    reset();
    if (!discret) _('render')();
  }

  /* appelé par pvpJoin (duel.js) quand le serveur nous a placé dans le salon */
  function join(code, host) {
    const S = _('S'), SV = _('SV');
    reset(); C.on = 1; C.code = code; C.host = host ? 1 : 0; C.moi = host ? 0 : 1; C.attenteJ = 0;
    S.pvp = Object.assign(S.pvp || {}, { code, host: !!host, state: 'h2', f: 5 });
    const h = H2();
    _('netSet')({ mo: host ? 'h2' : null, hv: h.H2V, hr: h.empreinte(), n: (SV.name || 'Joueur').slice(0, 16), h: host ? 1 : 0, v: _('PVPV'), r: _('pvpR')(),
      hc: host ? null : ((SV.h2 && SV.h2.c) | 0) || 1, ps: host ? h.posTxt() : null, fx: h.fiches(C.moi), ok: 0, et: null, dx: null, pr: 0, a: '', ai: '', au: 0, in: null, rt: null,
      t: null, t5: null, f: null, s: null, e: null });
    S.screen = 'h2'; _('render')();
    change();
  }

  /* ---------- à chaque présence reçue (netChanged) et toutes les secondes ---------- */
  function change() {
    if (!C.on) return;
    const d = D();
    if (d.pair) C.pp = d.pair; else C.incT = 0;
    const p = d.pair;
    // contrôles à l'arrivée du partenaire
    if (p && p.v != null && C.seul && C.on && C.host && (!C.et || C.et.t === 'l') && d.la && p.mo !== 'h2') { C.seul = 0; C.msg = '' }   // un nouveau partenaire au salon
    if (p && p.v != null && !C.seul && p.hv == null) {   // présence pas encore complète (le jeu d'en face écrit ses champs en deux fois)
      if (!C.incT) C.incT = Date.now();
      if (Date.now() - C.incT < 8000) return redessine();
    }
    if (p && p.hv != null) C.incT = 0;
    // invité : l'hôte est vu au salon (pas encore d'étape, ou retour au choix du chapitre)
    if (!C.host && p && p.hv != null && d.la) { const e0 = lireEt(p.et); if (!e0 || e0.t === 'l') C.vuL = 1 }
    if (p && p.v != null && !C.seul) {
      if (!C.host && p.mo !== 'h2') return refus('Ce code est un duel d’arène, pas une Histoire à deux. Ouvre l’Arène pour le rejoindre.');
      if (C.host && p.mo) return refus('Deux hôtes dans le même salon : recréez une partie.');
      if (p.hv !== H2().H2V || p.hr !== H2().empreinte() || (p.r || '') !== _('pvpR')() || p.v !== _('PVPV')) {
        // version du mode (H2V) : on sait qui est en retard ; sinon (mêmes H2V, règles différentes) : les deux rechargent
        const nom = p.n ? String(p.n).slice(0, 16) : 'Ton partenaire';
        return refus(+p.hv < H2().H2V ? nom + ' n’a pas la dernière version du jeu : ' + nom + ' doit recharger la page (Ctrl+F5), puis vous recommencez.'
          : +p.hv > H2().H2V ? 'Ton jeu n’est pas à jour : recharge la page (Ctrl+F5), puis vous recommencez.'
          : 'Vous n’avez pas la même version du jeu : rechargez la page tous les deux (Ctrl+F5).');
      }
    }
    // erreur du serveur pendant la partie (trop de messages…) = départ
    if (d.bad && d.msg && !C.seul) return depart('err', d.msg);
    if (!C.seul) {
      if (d.vuPair && !d.pair) return depart('parti');
      if (d.pair && !d.la) { if (!C.laT) C.laT = Date.now(); else if (Date.now() - C.laT > (C.et && C.et.t !== 'l' ? ABS_JEU : ABS)) return depart('absent') }
      else C.laT = 0;
    }
    // invité : l'hôte a basculé seul pendant notre combat (coupure trop longue de notre côté) : on finit seul aussi
    if (!C.host && !C.seul && p && d.la && p.in === 0 && enCombat()) return depart('coupe');
    // hôte : l'invité est revenu (page rechargée) et saute l'étape en cours : on la finit seul, il rentre au combat suivant
    if (C.host && !C.seul && p && d.la && C.et && C.et.t !== 'l' && +p.rt === C.et.n) return depart('retour');
    if (!C.host && !C.seul) suivre();
    if (C.host) avancer();
    pump();
    redessine();
  }
  function redessine() {
    const S = _('S');
    if (window.Histoire && Histoire._H && Histoire._H.on) return;
    if (S.screen === 'h2' || (S.screen === 'battle' && _('G') && _('G').kind === 'h2')) _('render')();
  }
  function refus(txt) {
    quitter(true); C.err = txt; const S = _('S'); S.screen = 'h2'; _('render')();
  }
  /* un combat h2 de l'étape courante est-il en cours sur cet appareil ? */
  function enCombat() { const G = _('G'); return !!(C.et && C.et.t === 'c' && C.fait[C.et.n] && G && G.kind === 'h2' && G.coop && G.coop.n === C.et.n && !G.over) }
  /* départ du partenaire : on garde ce qu'on a reçu, on finit seul */
  function depart(pourquoi, msg) {
    if (C.seul) return;
    C.seul = 1; C.raison = pourquoi;
    const pp = C.pp, nom = (pp && pp.n) || 'Ton partenaire';
    const auSalon = !C.et || C.et.t === 'l';
    C.msg = pourquoi === 'err' ? 'Liaison coupée par le serveur (' + (msg || 'erreur') + ') : tu finis seul.'
      : auSalon ? nom + ' est parti. En attente d’un partenaire…'
      : pourquoi === 'coupe' ? 'Liaison avec ' + nom + ' coupée trop longtemps : tu finis seul et tu reprends ses dragons.'
      : pourquoi === 'retour' ? nom + ' est revenu : il rejoint au prochain combat (d’ici là, tu joues ses dragons).'
      : pourquoi === 'ecart' ? 'Tu finis seul : tu reprends les dragons ' + (/^[aeiouyàâäéèêëîïôöùûüœæ]/i.test(nom) ? 'd’' : 'de ') + nom + '.'
      : nom + ' a quitté la partie : tu finis seul et tu reprends ses dragons.';
    // l'invité devient l'arbitre : il n'y a plus d'hôte. L'hôte garde le salon ouvert (l'invité peut revenir au prochain combat).
    if (!C.host || pourquoi === 'err') { try { Duel.quitter() } catch (e) { } const S = _('S'); S.h2net = 0; window.__nop2p = false; C.on = 0; C.host = 1 }
    else set({ in: 0 });   // l'hôte reste dans le salon : un invité qui revient attend le prochain combat
    const G = _('G'); if (G && G.kind === 'h2' && G.coop) { G.coop.seul = 1; if (!G.over) { try { _('pop')(G.units[0], 'PARTENAIRE PARTI', 'info') } catch (e) { } } }
    try { _('toast') } catch (e) { }
    pump(); avancer();
    redessine();
  }

  /* ---------- étapes ---------- */
  const lireEt = s => { const m = /^(\d+):([scl]):(\d+)\.(\d+)$/.exec(String(s || '')); return m ? { n: +m[1], t: m[2], ch: +m[3], cb: +m[4] } : null };
  const ecrEt = e => e.n + ':' + e.t + ':' + e.ch + '.' + e.cb;
  /* invité : suit l'étape de l'hôte */
  function suivre() {
    const p = C.pp; if (!p) return;
    const e = lireEt(p.et);
    if (!e) return;
    // on arrive (ou on revient, page rechargée) en plein chapitre : on saute cette étape, l'hôte la finit seul.
    // Pas au lancement normal depuis le salon : l'invité y a vu l'hôte sans étape (C.vuL) ou s'y est déclaré prêt (ok).
    if (!C.et && e.t !== 'l' && !C.vuL && !_('NET').me.ok) {
      C.et = e; C.dx = String(p.dx || ''); C.tard = 1; C.fait[e.n] = 1;
      C.msg = 'Partie en cours chez ' + (p.n || 'l’hôte') + ' : tu entres au prochain combat.';
      set({ rt: e.n }); return redessine();
    }
    if (!C.et || e.n !== C.et.n) { C.et = e; C.dx = String(p.dx || ''); lancerEtape() }
  }
  /* hôte (ou seul) : passe à l'étape suivante quand tout le monde est prêt */
  function avancer() {
    if (!C.host || !C.et) return;
    const e = C.et; if (e.t === 'l') return;
    if (C.pr < e.n) return;
    const p = C.on && !C.seul ? C.pp : null;
    if (p) { const pr = +p.pr || 0; if (pr < e.n) return }
    // le partenaire revient après un départ (hôte seul) : il rentre au prochain combat s'il est prêt
    if (C.seul && C.on) {
      const q = D().pair;
      if (q && D().la && q.hv === H2().H2V && q.hr === H2().empreinte() && q.v === _('PVPV') && (q.r || '') === _('pvpR')() && q.fx && q.mo !== 'h2') { C.seul = 0; C.msg = (q.n || 'Ton partenaire') + ' est revenu.' }
    }
    const h = H2();
    const nx = h.etapeSuivante(e, C.res && C.res.n === e.n ? C.res.win : null);
    if (!nx) return;
    publierEtape(nx);
  }
  function publierEtape(nx) {
    const h = H2();
    nx.n = (C.et ? C.et.n : 0) + 1;
    if (nx.t === 'c') { const eq = equipe(); C.eq = eq }
    C.et = nx; C.dx = nx.t === 'c' ? h.reglage(nx, C.eq, deux()) : '';
    const pa = { et: ecrEt(nx), dx: C.dx || null, in: deux() ? 1 : 0 };
    if (nx.t === 'l' && C.on) pa.ps = h.posTxt(nx.ch || 0);   // fin du chapitre : position à jour pour l'invité (parcours du salon)
    set(pa);
    lancerEtape();
  }
  const deux = () => C.on && !C.seul && !!C.pp && !!C.pp.fx && !!D().pair;
  /* l'équipe du combat : à deux, fiches de l'hôte puis de l'invité ; seul après un départ, la même équipe qu'avant
     (les dragons du partenaire : c'est toi qui les joues, ou l'Auto si elle est allumée) ; partie seule : les dragons choisis (6, ou moins si on en a moins) */
  function equipe() {
    const h = H2();
    if (deux()) return [h.fiches(0), String(C.pp.fx || '')].filter(Boolean).join(',');
    if (C.eq) return C.eq;
    return h.fiches(C.solo ? 's' : C.moi);
  }
  /* hôte : « Commencer » / « Continuer » (chapitre ch, à l'étape e0 : reprise après un arrêt ; par défaut l'ouverture) */
  function commencer(ch, e0) {
    const h = H2(); if (!C.host) return;
    const nb = s => String(s || '').split(',').filter(Boolean).length;
    if (C.on && !C.seul) { const p = C.pp; if (!p || !p.ok || !D().la || nb(h.fiches(0)) + nb(p.fx) > h.TAILLE.max) return }
    C.dsS = {};
    publierEtape(e0 && e0.ch === ch && /^[sc]$/.test(e0.t) ? { t: e0.t, ch, cb: e0.cb } : { t: 's', ch, cb: 0 });
  }
  /* joue l'étape courante sur cet appareil */
  function lancerEtape() {
    const e = C.et; if (!e || C.fait[e.n]) return;
    const h = H2();
    if (e.t === 'l') { C.fait[e.n] = 1; return _('render')() }
    if (e.t === 's') { C.fait[e.n] = 1; return h.scene(e, () => pret(e.n)) }
    if (e.t === 'c') {
      if (!C.dx) return;
      // une scène joue encore ici (partenaire en avance, revenu après un départ) : le combat attend la fin de la scène
      if (window.Histoire && Histoire._H && Histoire._H.on) { if (!C.attSc) C.attSc = setTimeout(() => { C.attSc = 0; lancerEtape() }, 400); return }
      if (!C.host && !(C.pp && C.pp.in === 1 && h.dxMoi(C.dx, C.moi))) { C.msg = 'Combat en cours chez ' + ((C.pp && C.pp.n) || 'l’hôte') + ' : tu entres au prochain.'; return redessine() }
      C.fait[e.n] = 1; C.a = []; C.ai = []; C.tard = 0;
      // l'équipe du combat est gardée des deux côtés : si l'autre part, ses dragons restent (en Auto) aux combats suivants
      C.eq = String(C.dx.split(';')[1] || '').split(',').map(x => x.split('~').slice(0, 9).join('~')).filter(Boolean).join(',') || C.eq;
      set({ a: e.n + '#', ai: C.host ? e.n + '#' : null, rt: null });
      return h.combat(e, C.dx, { moi: C.moi, seul: local() ? 1 : 0, deux: deux() ? 1 : 0, host: C.host, n: e.n });
    }
  }
  /* « prêt » : fin d'une scène, ou « Continuer / Réessayer » après un combat */
  function pret(n) {
    n = n || (C.et && C.et.n) || 0;
    if (C.pr >= n) return;
    C.pr = n; set({ pr: n });
    if (C.host) avancer();
    redessine();
  }
  /* retour au choix du chapitre (fin de chapitre) */
  function salon() { if (C.host) publierEtape({ t: 'l', ch: 0, cb: 0 }) }

  /* ---------- actions ---------- */
  /* faut-il attendre le réseau pour cette unité ? */
  function attend(u) {
    if (local()) return false;
    if (u.team === 0) return u.own !== C.moi && !u.h2ia;
    return !C.host;
  }
  function entree(u, k, t, main) {
    const G = _('G'), J = window.Jauge;
    return G.units.indexOf(u) + K2L[k] + G.units.indexOf(t || u) + '~' + _('chk')() + (main && J ? J.code() : '');
  }
  /* enregistre une action locale (avant use) */
  function publie(u, k, t, main) {
    if (local() || !C.et) return;
    const e = entree(u, k, t, main);
    if (u.team === 1 || u.h2ia) { if (!C.host) return; C.ai.push(e); set({ ai: C.et.n + '#' + C.ai.join('.') }) }
    else { C.a.push(e); set({ a: C.et.n + '#' + C.a.join('.') }) }
  }
  function liste(s, n) { s = String(s || ''); const i = s.indexOf('#'); if (i < 0 || +s.slice(0, i) !== n) return []; return s.slice(i + 1).split('.').filter(Boolean) }
  /* joue la prochaine action reçue, si c'est à elle */
  function pump() {
    const G = _('G'); if (!G || G.kind !== 'h2' || !G.waitNet || G.over || G.desync) return;
    const u = G.active; if (!u) return;
    if (!attend(u)) { G.waitNet = false; return H2().iaJoue(u) }
    const p = C.pp, n = G.coop.n; if (!p) return;
    const ia = u.team === 1 || u.h2ia, L = liste(ia ? p.ai : p.a, n), i = ia ? (G.rcai | 0) : (G.rc | 0);
    let a = L[i];
    if (!a) { if (C.seul) { G.waitNet = false; return H2().iaJoue(u) } return }
    const m = RX.exec(a);
    const k = m && L2K[m[2]], t = m && G.units[+m[3]];
    const bad = () => { G.desync = 1; console.warn('Histoire à deux : écart', a, _('chk')()); _('render')() };
    if (!m || !k || +m[1] !== G.units.indexOf(u) || !u.tpl[k] || !t || t.dead) return bad();
    if ((k === 'special' && u.cd > 0) || (k === 'special2' && (u.cd2 | 0) > 0) || (k === 'ult' && u.en < 100)) return bad();
    const ty = u.tpl[k].t; if ((ty === 'enemy' || ty === 'ally') && !_('targets')(u, k).includes(t)) return bad();
    if (m[4] !== _('chk')()) return bad();
    if (ia) G.rcai = i + 1; else G.rc = i + 1;
    if (window.Jauge) Jauge.lire(a); else G.asel = null;
    G.waitNet = false;
    _('use')(k, t);
  }
  /* « Finir seul » après un écart */
  function finirSeul() {
    const G = _('G');
    depart('ecart');
    if (G && G.kind === 'h2') { G.desync = 0; G.coop.seul = 1; if (G.waitNet) pump() }
    redessine();
  }

  function init(ev) {
    EV = ev;
    setInterval(() => { try { if (C.on) change() } catch (e) { console.warn('Coop :', e) } }, 1000);
    // un hôte qui ferme l'onglet prévient (duel.js envoie déjà « quitter » au rechargement suivant)
    addEventListener('pagehide', () => { try { if (C.on && window.Duel) Duel.quitter() } catch (e) { } });
  }

  window.Coop = {
    init, creer, rejoindre, seulDebut, quitter, join, change, depart, commencer, pret, salon, attend, publie, pump, finirSeul, set,
    partenaire, local, lireEt, publierEtape, lancer: lancerEtape,
    get C() { return C }, get etat() { return C }
  };
})();
