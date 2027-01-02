/* Arène des Dragons — quêtes du jour (window.Quetes).
   Chaque jour (heure de l'appareil), 10 quêtes tirées parmi les MODELES ci-dessous, adaptées à l'avancement.
   Tout l'état vit dans SV.qj (suit la partie, donc le compte). La progression se lit surtout sur les compteurs
   que le jeu tient déjà (SV.ct.win, sim, up, forge, boss, SV.stage, niveaux des dragons) : écart depuis le relevé du matin.
   Sans ce fichier, le jeu marche comme avant (toutes les accroches sont gardées par window.Quetes). */
(function () {
  'use strict';

  /* =================== RÉCOMPENSES (à régler ici) =================== */
  /* « or » = OR_BASE + OR_PAR_NIVEAU × niveaux de compte acquis (arrondi à 10), fixé au tirage du matin.
     Pour comparer : rejouer une étape gagnée rapporte 24 + 12 × étape en or (× 1,6 sur un géant) et 1 gemme. */
  const OR_BASE = 300, OR_PAR_NIVEAU = 24;
  /* récompense de chaque modèle : TOUTES les quêtes du jour donnent de l'or (+ ressources) */
  const RECOMP = {
    win3:  { or: 1.1, acier: 12, sim: 2 },
    win6:  { or: 1.6, gemmes: 6, coffre: 'bois' },
    elem:  { or: 1.0, gemmes: 6, perles: 8 },
    ult:   { or: 1.0, gemmes: 5, acier: 10 },
    boss:  { or: 1.4, perles: 16, coffre: 'bois' },
    sim:   { or: 1.0, acier: 28 },
    coffre:{ or: 1.0, gemmes: 6, perles: 10 },
    up:    { or: 1.1, acier: 25, gemmes: 4 },
    forge: { or: 1.2, perles: 15, gemmes: 5 },
    exp:   { or: 1.1, perles: 14, acier: 15 },
    dj:    { or: 1.3, perles: 16, sim: 2 },
    lvl:   { or: 1.4, acier: 15 }
  };
  const BONUS = { coffre: 'legende', or: 2.0, gemmes: 12, acier: 25, perles: 15 }; // les 10 quêtes du jour faites -> Coffre Légendaire + or !
  const SERIE = { jours: 7, coffre: 'magique', gemmes: 25 };                      // tous les 7 jours « 10 sur 10 » -> Coffre Mythique !
  /* XP de compte : comme un palier de quête (Compte.quete, 15 XP) par quête, et une fois pour le bonus */

  /* =================== MODÈLES DE QUÊTES =================== */
  /* k : identifiant, g : groupe (deux quêtes d'un même groupe ne sortent pas le même jour), p : poids du tirage,
     n : objectif, t : texte, v : valeur mesurée (on compte l'écart depuis le relevé du matin), ok : faisable pour ce joueur */
  const ct = k => ((B.SV.ct || {})[k]) | 0;
  /* jamais une quête du jour vers un lieu encore fermé (niveau de compte : DEBLOC d'index.html, debloc.js) */
  const ouvert = k => { try { return !window.Debloc || !!Debloc.ok(k) } catch (e) { return true } };
  const lvSum = () => Object.values(B.SV.owned || {}).reduce((a, o) => a + (o.l | 0), 0);
  const nCh = () => Object.values(B.SV.chests || {}).reduce((a, b) => a + (b | 0), 0);
  const elsOwned = () => [...new Set(Object.keys(B.SV.owned || {}).map(id => { const c = B.byId(id); return c && c.el }).filter(Boolean))];
  const MODELES = [
    ...[
      ['match', 4, 'Terminer 4 combats sans simulation'],
      ['debout', 5, 'Cumuler 5 survivants lors de victoires'],
      ['net', 1, 'Gagner sans perdre de dragon'],
      ['vague', 2, 'Remporter 2 combats en solo'],
      ['deploiement', 12, 'Déployer 12 dragons au total en combat'],
      ['reserve', 1, 'Consulter la collection de dragons'],
      ['inventaire', 1, 'Consulter tes coffres'],
      ['endurant', 2, 'Gagner 2 combats avec un dragon à plus de la moitié de ses PV']
    ].map(([k,n,t]) => ({ k, n, t, g:k, p:1, v:() => ct('qj_'+k), ok:() => true })),
    { k: 'win3', g: 'win', p: 3, n: 3, t: 'Gagner 3 combats', v: () => ct('win'), ok: () => true },
    { k: 'win6', g: 'win', p: 2, n: 6, t: 'Gagner 6 combats', v: () => ct('win'), ok: sv => B.niveau() >= 5 },
    { k: 'elem', g: 'elem', p: 3, n: 2, t: 'Gagner 2 combats avec un dragon %e dans l’équipe', v: q => ct('qj_el_' + q.el), ok: () => elsOwned().length > 0 },
    { k: 'ult', g: 'ult', p: 3, n: 4, t: 'Déclencher 4 ultimes', v: () => ct('qj_ult'), ok: () => true },
    { k: 'boss', g: 'boss', p: 2, n: 1, t: 'Vaincre 1 Ancien, géant ou boss de donjon', v: () => ct('boss'), ok: sv => (sv.histStage >= 6 || sv.stage >= 6 || ouvert('dj')) },
    // Une expédition ne prend des cartes que pour les étapes déjà gagnées à un palier où Sarn tient encore (ensuite, c'est gratuit).
    { k: 'sim', g: 'sim', p: 2, n: 5, t: 'Utiliser 5 cartes de simulation', v: () => ct('sim'), ok: sv => (sv.sim | 0) >= 5 &&
      ((ouvert('camp') && sv.stage >= 1) || (ouvert('exp') && (g => g < 10 && g - (sv.ex?.node || 0) >= 5)((sv.ex?.gagne?.[sv.ex?.pal || 1]) | 0))) },
    { k: 'coffre', g: 'coffre', p: 2, n: 1, t: 'Ouvrir 1 coffre', v: () => ct('qj_coffre'), ok: sv => nCh() > 0 },
    { k: 'up', g: 'forge', p: 2, n: 2, t: 'Améliorer 2 fois un module à la forge', v: () => ct('up'), ok: sv => (sv.gear || []).reduce((n,g) => n + Math.max(0, 5 - (g.l | 0)), 0) >= 2 && (sv.steel | 0) >= 20 },
    { k: 'forge', g: 'forge', p: 1, n: 1, t: 'Forger 1 module avec des fragments', v: () => ct('forge'), ok: sv => Object.values(sv.fr || {}).some(n => n >= 10) },
    { k: 'exp', g: 'mode', p: 2, n: 2, t: 'Gagner 2 combats d’expédition', v: () => ct('qj_exp'), ok: sv => ouvert('exp') && (sv.ex?.node || 0) <= 8 },
    { k: 'dj', g: 'mode', p: 2, n: 1, t: 'Gagner 1 combat au Donjon', v: () => ct('qj_dj'), ok: () => ouvert('dj') },
    { k: 'lvl', g: 'lvl', p: 2, n: 3, t: 'Faire gagner 3 niveaux à tes dragons', v: () => lvSum(), ok: sv => Object.values(sv.owned || {}).reduce((sum,o) => sum + Math.max(0, Math.min(B.MAXLVL, window.Debloc && Debloc.plaf ? Debloc.plaf() : 99) - o.l), 0) >= 3 }
  ];

  let B = null, msg = '';                         // pont vers le jeu (donné par index.html) ; message après une réclamation
  const ELN = { feu: 'Feu', eau: 'Eau', nature: 'Nature', lumiere: 'Lumière', ombre: 'Ombre' };

  /* ---------- dates (heure de l'appareil) ---------- */
  const p2 = n => (n < 10 ? '0' : '') + n;
  const jour = (d = new Date()) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  function reste() {
    const d = new Date(), m = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1), s = Math.max(0, (m - d) / 1000 | 0);
    const h = s / 3600 | 0, mn = (s % 3600) / 60 | 0;
    return h ? `${h} h ${p2(mn)}` : `${mn} min`;
  }

  /* ---------- tirage fixé par la date ---------- */
  function graine(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
  function alea(seed) { let a = seed; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  const orDu = sv => Math.round((OR_BASE + OR_PAR_NIVEAU * Math.max(0, B.niveau() - 1)) / 10) * 10;
  function prix(k, sv) {
    const r = RECOMP[k] || { or: .45 }, o = {};
    if (r.or) o.gold = Math.round(orDu(sv) * r.or / 10) * 10;
    if (r.gemmes) o.gems = r.gemmes; if (r.acier) o.steel = r.acier; if (r.perles) o.pearl = r.perles;
    if (r.sim) o.sim = r.sim; if (r.coffre) o.chest = r.coffre;
    return o;
  }
  function tirer(j, deja = []) {
    const sv = B.SV, r = alea(graine('arene-qj-' + j)), pool = MODELES.filter(m => { try { return m.ok(sv) } catch (e) { return false } }), out = deja.slice(), grp = new Set(deja.map(q => def(q.k)?.g));
    while (out.length < 10 && pool.length) {
      const dispo = pool.filter(m => !grp.has(m.g)); if (!dispo.length) break;
      let x = r() * dispo.reduce((a, m) => a + m.p, 0), m = dispo[0];
      for (const d of dispo) { x -= d.p; if (x < 0) { m = d; break } }
      grp.add(m.g); pool.splice(pool.indexOf(m), 1);
      const q = { k: m.k, n: m.n, r: prix(m.k, sv), c: 0 };
      if (m.k === 'elem') { const e = elsOwned().sort(); q.el = e[r() * e.length | 0] }
      q.b = m.v(q) | 0; out.push(q);
    }
    return out;
  }

  /* ---------- état du jour (SV.qj) ---------- */
  /* SV.qj = { j: 'AAAA-MM-JJ', l: [{k, n, el?, b: relevé du matin, r: récompense, c: réclamée}], bo: bonus réclamé,
              sr: jours « 10 sur 10 » de la série en cours (0 à 6), tot: total de jours « 10 sur 10 » } */
  function etat() {
    const sv = B.SV, t = jour();
    let q = sv.qj;
    if (!q || typeof q !== 'object' || !Array.isArray(q.l) || typeof q.j !== 'string') q = sv.qj = { j: '', l: [], bo: 0, sr: 0, tot: 0 };
    if (t > q.j) {                                   // nouveau jour (si l'horloge recule, on garde les quêtes en cours)
      const oldJ = q.j, oldSt = { l: q.l.slice(), prime: q.prime, bo: q.bo, sr: q.sr, tot: q.tot };
      // Mettre à jour q.j et q.l AVANT reportHier() pour empêcher toute ré-entrance si xp() déclenche un rendu !
      q.j = t; q.l = tirer(t); q.bo = 0; q.prime = bonusObj(sv);
      const gain = oldJ ? reportHier(oldSt, q) : '';
      if (gain) B.toast('Quêtes du jour d’hier non réclamées, ajoutées : ' + gain + '.');
      setTimeout(() => { try { B.save(); } catch (e) { } }, 0);
    } else if (Array.isArray(q.l)) {
      if (!q.prime) q.prime = bonusObj(sv);
      if (q.l.length < 10 && q.j === t) {
        q.l = tirer(t, q.l);
        setTimeout(() => B.save(), 0);
      }
      // Garantit que même les quêtes déjà tirées aujourd'hui donnent de l'or
      q.l.forEach(it => {
        if (it && it.r && !it.r.gold) {
          const mul = (RECOMP[it.k] && RECOMP[it.k].or) || 1;
          it.r.gold = Math.round(orDu(sv) * mul / 10) * 10;
        }
      });
    }
    return q;
  }
  const def = k => MODELES.find(m => m.k === k);
  function prog(q) { const m = def(q.k); if (!m) return 0; let v = 0; try { v = (m.v(q) | 0) - (q.b | 0) } catch (e) { } return Math.max(0, Math.min(q.n, v)) }
  const fait = q => prog(q) >= q.n;
  const tousFaits = st => st.l.length > 0 && st.l.every(fait);

  /* ---------- récompenses ---------- */
  function verser(o) {
    const sv = B.SV;
    if (o.gold) sv.gold += o.gold; if (o.gems) sv.gems += o.gems; if (o.steel) sv.steel += o.steel;
    if (o.pearl) sv.pearl += o.pearl; if (o.sim) sv.sim += o.sim;
    if (o.chest) { sv.chests = sv.chests || {}; sv.chests[o.chest] = (sv.chests[o.chest] | 0) + 1 }
  }
  const CHN = { bois: 'coffre en bois', argent: 'coffre d’argent', or: 'coffre d’or', legende: 'coffre légendaire', magique: 'coffre mythique' };
  function bonusObj(sv) {
    return { gold: Math.round(orDu(sv) * BONUS.or / 10) * 10, gems: BONUS.gemmes, steel: BONUS.acier, pearl: BONUS.perles, chest: BONUS.coffre };
  }
  function txt(o) {
    const a = [];
    if (o.gold) a.push(o.gold.toLocaleString('fr-FR') + ' or'); if (o.gems) a.push(o.gems + ' gemmes'); if (o.steel) a.push(o.steel + ' acier');
    if (o.pearl) a.push(o.pearl + ' perles'); if (o.sim) a.push(o.sim + ' carte' + (o.sim > 1 ? 's' : '') + ' de simulation');
    if (o.chest) a.push('1 ' + CHN[o.chest]);
    return a.join(' + ');
  }
  const xp = () => { if (window.Compte && Compte.quete) Compte.quete('jour') };
  function bonusVerse(st) {
    const bo = st.prime || bonusObj(B.SV);
    verser(bo); st.bo = 1; xp();
    st.tot = (st.tot | 0) + 1; st.sr = (st.sr | 0) + 1;
    let s = txt(bo);
    if (st.sr >= SERIE.jours) { st.sr = 0; verser({ chest: SERIE.coffre, gems: SERIE.gemmes }); s += ' + série de ' + SERIE.jours + ' jours : 1 ' + CHN[SERIE.coffre] + ' + ' + SERIE.gemmes + ' gemmes' }
    return s;
  }
  /* choix : ce qui était fait mais pas réclamé la veille est versé au changement de jour (rien n'est perdu) */
  function reportHier(st, target) {
    const a = [];
    st.l.forEach(q => { if (!q.c && fait(q)) { verser(q.r); q.c = 1; xp(); a.push(txt(q.r)) } });
    if (!st.bo && tousFaits(st)) {
      a.push(bonusVerse(st));
      if (target) { target.sr = st.sr; target.tot = st.tot; }
    }
    return a.join(' + ');
  }
  function reclamer(i) {
    const st = etat(), q = st.l[i]; if (!q || q.c || !fait(q)) return;
    verser(q.r); q.c = 1; xp(); msg = '+' + txt(q.r) + '.'; B.sfx('lvl'); B.save(); B.render();
  }
  function bonus() {
    const st = etat(); if (st.bo || !tousFaits(st)) return;
    msg = 'Bonus du jour : +' + bonusVerse(st) + '.'; B.sfx('chest'); B.save(); B.render();
  }

  /* ---------- ce que le jeu appelle ---------- */
  function init(b) { B = b; css() }
  function visite(to) {
    if (!B || (to !== 'dragons' && to !== 'chests')) return;
    const k = to === 'dragons' ? 'reserve' : 'inventaire';
    if (!etat().l.some(q => q.k === k && !q.c && !fait(q))) return;
    ev('qj_' + k); B.save();
  }
  function pret() {                                         // nombre de choses à réclamer (pastille du bouton Quêtes)
    if (!B) return 0; try {
      const st = etat(); let n = st.l.filter(q => !q.c && fait(q)).length;
      if (!st.bo && tousFaits(st)) n++;
      return n;
    } catch (e) { return 0 }
  }
  function ev(k, n) { if (!B) return; const sv = B.SV; sv.ct = sv.ct || {}; sv.ct[k] = (sv.ct[k] | 0) + (n || 1) }
  const moi = G => G.mode === 'pvp' ? G.me : 0;
  function ult(u, G) { if (!B || !G || G.auto || (G.mode !== 'solo' && G.mode !== 'pvp') || u.team !== moi(G)) return; ev('qj_ult') }
  function combat(G) {                                      // appelé une fois, juste après finish()
    if (!B || !G || G.auto || G.qjv || (G.mode !== 'solo' && G.mode !== 'pvp')) return; G.qjv = 1;
    const al = G.units.filter(u => u.team === moi(G) && u.tpl);
    ev('qj_match');
    if (al.length) ev('qj_deploiement', al.length);
    if (G.winner !== moi(G)) { B.save(); return; }
    const vivants = al.filter(u => !u.dead && u.hp > 0);
    if (vivants.length) ev('qj_debout', vivants.length);
    if (al.length && al.length === vivants.length) ev('qj_net');
    if (vivants.some(u => u.hp > u.max / 2)) ev('qj_endurant');
    if (G.mode === 'solo') ev('qj_vague');
    const els = new Set(G.units.filter(u => u.team === moi(G) && u.tpl).map(u => u.tpl.el));
    els.forEach(e => ev('qj_el_' + e));
    if (G.mode === 'solo' && G.kind === 'exp') ev('qj_exp');
    if (G.mode === 'solo' && G.kind === 'dj') ev('qj_dj');
    B.save();
  }
  function x(a) { if (a === 'b') return bonus(); return reclamer(+a) }

  /* ---------- écran ---------- */
  function vue() {
    if (!B) return '';
    const m0 = msg; msg = '';
    const st = etat(), t = jour(), avance = st.j > t, all = tousFaits(st), allc = all, bo = st.prime || bonusObj(B.SV);
    const ligne = (q, i) => {
      const m = def(q.k), v = prog(q), ok = v >= q.n && !q.c, w = Math.round(v / q.n * 100);
      const tt = (m ? m.t : q.k).replace('%e', `<span class="el" style="--e:${elc(q.el)}">${ELN[q.el] || q.el}</span>`);
      return `<div class="qi qjq${q.c ? ' done' : ''}${ok ? ' qjok' : ''}"><span class="qt"><b>${tt}</b><small>${q.c ? 'Récompense reçue' : `${v} / ${q.n}`} · <span class="qjr">${txt(q.r)}</span></small><i class="qb"><i style="width:${w}%"></i></i></span>`
        + `<button class="btn${ok ? '' : ' ghost'}" data-x="qj:${i}"${ok ? '' : ' disabled'}>${q.c ? 'Reçue' : ok ? 'Réclamer' : 'En cours'}</button></div>`;
    };
    const dots = Array.from({ length: SERIE.jours }, (_, i) => `<i class="${i < (st.sr | 0) ? 'on' : ''}"></i>`).join('');
    return `<section class="qjbox"><h3>Quêtes du jour <small class="qjt">${avance ? 'horloge de l’appareil en arrière : les quêtes restent celles du ' + st.j.split('-').reverse().join('/') : 'nouvelles dans <span data-qjt>' + reste() + '</span>'}</small></h3>${m0 ? `<p class="note">${m0}</p>` : ''}
<div class="ql qjl">${st.l.map(ligne).join('') || '<p class="sub">Aucune quête du jour pour l’instant.</p>'}
<div class="qi qjb${st.bo ? ' done' : ''}${allc && !st.bo ? ' qjok' : ''}"><span class="qt"><b>Les 10 quêtes du jour</b><small>${st.bo ? 'Bonus reçu' : `${st.l.filter(fait).length} / ${st.l.length}`} · <span class="qjr">${txt(bo)}</span></small><span class="qjs" title="Série">${dots}<small>Série ${st.sr | 0}/${SERIE.jours} : 1 ${CHN[SERIE.coffre]} et ${SERIE.gemmes} gemmes au ${SERIE.jours}e jour complet (un jour manqué n’efface rien)</small></span></span>`
      + `<button class="btn${allc && !st.bo ? '' : ' ghost'}" data-x="qj:b"${allc && !st.bo ? '' : ' disabled'}>${st.bo ? 'Reçu' : allc ? 'Bonus' : 'En cours'}</button></div></div></section>`;
  }
  const elc = e => ({ feu: '#ff6a2a', eau: '#3aa6e8', nature: '#5fbf4e', lumiere: '#ffd84d', ombre: '#a06be0' })[e] || '#fff';

  /* compte à rebours et passage de minuit sur l'écran des quêtes */
  setInterval(() => {
    if (!B) return; const s = document.querySelectorAll('[data-qjt]'); if (!s.length) return;
    const st = B.SV.qj; if (st && jour() > st.j && B.ecran() === 'quests') return B.render();
    s.forEach(e => e.textContent = reste());
  }, 20000);

  function css() {
    if (document.getElementById('qj-css')) return;
    const st = document.createElement('style'); st.id = 'qj-css';
    st.textContent = `
.qjbox{margin:6px 0 4px}.qjbox .note{margin:4px 0 8px}.qjbox h3{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px}
.qjt{font:600 14px Inter,system-ui,sans-serif;color:var(--muted);letter-spacing:0}
.qjl .qi{border-color:rgba(255,209,102,.35);background:rgba(255,209,102,.06)}
.qjl .qi.qjok{border-color:var(--gold);box-shadow:0 0 0 1px rgba(255,209,102,.35) inset}
.qjl .qi.done{opacity:.6}
.qjl .qt small{font-size:14px}.qjl .qt b{font-size:15px}
.qjr{color:var(--gold);font-weight:700}
.qjl .btn{min-height:50px;min-width:110px;padding:8px 14px;font-size:15px}
.qjs{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-top:2px}
.qjs i{width:14px;height:14px;border-radius:50%;border:1px solid var(--gold);background:rgba(255,255,255,.06);flex:none}
.qjs i.on{background:var(--gold)}
.qjs small{flex-basis:100%;font-size:12px!important;opacity:.88}
.qjl .el{font-size:inherit}`;
    document.head.appendChild(st);
  }

  window.Quetes = { init, visite, pret, vue, x, ult, combat, ev, MODELES, RECOMP, BONUS, SERIE, _jour: jour, _etat: () => B && etat(), _prog: prog };
})();
