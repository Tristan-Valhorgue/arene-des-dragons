/* Arène des Dragons — RANGS D'ÉQUIPEMENT (0 à 9), pièces fabriquées avec des morceaux gagnés en campagne,
   et écran « Recherche » (où trouver une pièce, y aller en un clic).
   Demande du propriétaire du 14/12 (« oui c'est ça lance ») ; cahier des charges : essais/rangs/SPEC.md (§ 11 = corrections du critique).
   Fichier séparé : le jeu marche sans lui (chaque accroche de index.html est gardée par window.Rangs).
   Sauvegarde : une seule clé neuve, SV.rg = { v, m:{pièce:morceaux}, d:{dragon:{r,c}}, vu, n, ar, arn, arv, vp }
     m : morceaux possédés · d[id].r : rang atteint · d[id].c : cases déjà fabriquées du rang suivant (bits)
     vu : annonce vue · n : montées faites · ar/arn/arv : rattrapage des anciennes parties (fait / morceaux donnés / message vu)
     vp : rang déjà signalé « prêt » par dragon (pour ne dire « X peut passer au rang N » qu'une fois)
   Le bonus du rang s'ajoute dans gearB(id) du jeu (mêmes unités que les modules : ATQ et PV en %, DÉF et VIT en points) :
   il compte donc partout (campagne, Donjon, Aventure, Titans, Guilde, duel, classé, puissance).
   Commandes (attribut data-x, préfixe « rg ») :
     rgfab:<dragon>:<case|all>  fabriquer      rgup:<dragon>  monter de rang     rgdr:<dragon>  ouvrir la fiche du dragon
     rgsee:<pièce>  Recherche sur une pièce    rgsee:manque:<dragon>  Recherche « Pour mon équipe »
     rgopen:<pièce>  déplier une pièce         rgf:<filtre>  rgp:<palier>        rgo:<étape>  « Y aller »
     rgret  retour     rgann  fermer l'annonce     rgarok  fermer le message du rattrapage
   Tous les chiffres sont des choix de Claude, à valider par le propriétaire. Aucun nom, dessin ni tableau repris d'un autre jeu. */
(function () {
  'use strict';
  let EV = null; const C = {};
  const J = n => EV(n), F = n => C[n] || (C[n] = EV(n));   // J : valeur vivante (SV, S…) ; F : fonction du jeu (gardée)

  /* ======================= CHIFFRES — à valider par le propriétaire ======================= */
  const ELS_ = ['feu', 'eau', 'nature', 'lumiere', 'ombre'];
  const FAMS = ['frappe', 'vif', 'garde', 'appui'];
  const FAMN = { frappe: 'Frappe', vif: 'Vif', garde: 'Garde', appui: 'Appui' };
  const FAMD = { frappe: 'attaque', vif: 'vitesse', garde: 'défense', appui: 'soutien' };
  const MP = [4, 8, 15];                                               // repère composants par palier I, II, III
  const OR = [250, 500, 900, 1600, 2600, 4000, 6000, 8500, 12000];     // or pour monter au rang 1..9
  const NIVMIN = [1, 8, 16, 24, 32, 40, 50, 60, 70];                  // niveau du dragon minimum pour le rang 1..9
  const GAIN = r => r <= 3 ? [4, 5, 2, 1] : r <= 6 ? [4, 5, 3, 2] : [5, 6, 4, 3];   // par montée : ATQ %, PV %, DÉF, VIT
  const TILT = { frappe: { atk: 1.2, hp: .9, def: 1, spd: 1 }, vif: { atk: 1.05, hp: .9, def: .8, spd: 1.5 },
    garde: { atk: .8, hp: 1.2, def: 1.3, spd: .8 }, appui: { atk: .9, hp: 1.1, def: 1.1, spd: 1.2 } };
  const COM = [[1, 1], [1, 2], [2, 2], [2, 3], [3, 3]];               // pièce commune des étapes 5 et 6 de chaque monde (§ 3.1)
  const CHANCE = [.18, .35];                                          // chance d'un morceau en plus (étape normale, Ancien)
  const CLASSES = {                                                   // classe du dragon (chaîne entière) -> famille (§ 1.1)
    frappe: 'Attaquant,Destructeur,Exécuteur,Fléau,Kamikaze,Bagarreur,Berserker,Empoisonneur,Parasite,Imitateur,Brute',
    vif: 'Assassin,Prédateur,Vitesse,Saboteur,Contrôle,Éclaireuse,Maître du tempo,Déplaceur de malus',
    garde: 'Tank,Rempart,Gardien,Gardienne,Cuirassé,Paladin,Protecteur,Protectrice,Increvable',
    appui: 'Soutien,Soigneur,Soigneuse,Meneur,Meneuse,Héraut,Gardien du temps,Contrôle de masse' };
  /* ================================================================================== */

  const PALC = ['#c98a4b', '#cfd8e6', '#ffd166'], PALN = ['I', 'II', 'III'], PALM = ['brut', 'taillé', 'ancestral'];
  const ROLEC = { frappe: '#ffd9a8', vif: '#9be7ff', garde: '#b9c3d6', appui: '#9ef0a8' };
  const NOMS = {
    e1feu: 'Escarbille', e1eau: 'Perle d’écume', e1nature: 'Graine-de-roche', e1lumiere: 'Paillette d’astre', e1ombre: 'Grain d’ébène',
    e2feu: 'Lingot ardent', e2eau: 'Cristal de houle', e2nature: 'Ambre noueux', e2lumiere: 'Lentille solaire', e2ombre: 'Onyx murmurant',
    e3feu: 'Emblème de fournaise', e3eau: 'Emblème des marées', e3nature: 'Emblème des racines', e3lumiere: 'Emblème de l’aube', e3ombre: 'Emblème du crépuscule',
    r1frappe: 'Croc ébréché', r1vif: 'Plume rêche', r1garde: 'Plaque de carapace', r1appui: 'Mousse-baume',
    r2frappe: 'Lame d’os', r2vif: 'Penne d’orage', r2garde: 'Bouclier d’écorce', r2appui: 'Fiole de rosée',
    r3frappe: 'Croc-roi', r3vif: 'Rémige céleste', r3garde: 'Carapace millénaire', r3appui: 'Goutte de sève-mère',
    c1: 'Lanière de cuir', c2: 'Boucle de cuivre', c3: 'Rivet de fer', c4: 'Maille d’argent', c5: 'Fermoir gravé',
    c6: 'Clou d’étoile', c7: 'Fil d’or', c8: 'Pierre de lune', c9: 'Insigne des neuf' };
  /* les 36 pièces, dans l'ordre d'affichage : palier I (5 éléments, 4 rôles, 3 communes), puis II, puis III */
  const PIECES = [], PI = {};
  [1, 2, 3].forEach(p => {
    ELS_.forEach(el => PIECES.push({ id: 'e' + p + el, k: 'e', p, el }));
    FAMS.forEach(f => PIECES.push({ id: 'r' + p + f, k: 'r', p, f }));
    [1, 2, 3].forEach(j => PIECES.push({ id: 'c' + (3 * (p - 1) + j), k: 'c', p, i: 3 * (p - 1) + j }));
  });
  PIECES.forEach(o => { o.n = NOMS[o.id]; PI[o.id] = o });
  const POOL = [1, 2, 3].map(p => PIECES.filter(o => o.p === p).map(o => o.id));   // tirage « chance » : 12 pièces du palier

  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const CLS = {}; Object.keys(CLASSES).forEach(f => CLASSES[f].split(',').forEach(c => { CLS[norm(c)] = f }));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nf = n => { const r = Math.round(n * 10) / 10; return String(r).replace('.', ',') };
  const ent = n => Math.round(n).toLocaleString('fr-FR');
  const pl = (n, s, p) => n > 1 ? (p || s + (/au$/.test(s) ? 'x' : 's')) : s;
  const pal = r => r > 0 ? Math.ceil(r / 3) : 0;                    // palier d'un rang (0 pour le rang 0)

  /* ---------- familles, éléments ---------- */
  const FC = {};
  function famille(c) {
    if (!c) return 'frappe';
    if (FC[c.id]) return FC[c.id];
    let f = CLS[norm(c.cls)];
    if (!f) { const hp = +c.hp || 0, atk = +c.atk || 1, spd = +c.spd || 0; f = hp / atk >= 18 ? 'garde' : spd >= 128 ? 'vif' : 'frappe' }
    return (FC[c.id] = f);
  }
  const elem = c => c && ELS_.includes(c.el) ? c.el : 'feu';
  const dragon = id => { try { return F('byId')(id) } catch (e) { return null } };
  const nomD = id => { const c = dragon(id); return c ? c.name : id };

  /* ---------- sauvegarde ---------- */
  function sv() {
    const SV = J('SV'); if (!SV) return null;
    let g = SV.rg;
    if (!g || typeof g !== 'object' || Array.isArray(g)) { g = SV.rg = { v: 1, m: {}, d: {}, vu: 0, n: 0, ar: 1, arn: 0, arv: 1, vp: {} }; rattrapage(SV, g) }
    /* sauvegarde abîmée : on répare ce qui manque, sans effacer les rangs ni redonner le rattrapage */
    if (!g.m || typeof g.m !== 'object') g.m = {};
    if (!g.d || typeof g.d !== 'object') g.d = {};
    if (!g.vp || typeof g.vp !== 'object') g.vp = {};
    return g;
  }
  /* Ancienne partie (déjà des étapes gagnées) : une seule fois, les morceaux sûrs d'un rejeu de chaque étape gagnée (§ 11.3 n° 7). */
  function rattrapage(SV, g) {
    const st = Math.min(SV.stage | 0, nbEtapes()); let n = 0;
    for (let s = 1; s <= st; s++) surs(s).forEach(([p, k]) => { g.m[p] = (g.m[p] | 0) + k; n += k });
    g.arn = n; g.arv = n ? 0 : 1;
    if (n) g.vu = 0;
  }
  const nbEtapes = () => { try { return +J('NSTAGE') || 90 } catch (e) { return 90 } };
  const nivCompte = () => { try { return window.Debloc && Debloc.niv ? Debloc.niv() : window.Compte && Compte.niveau ? Compte.niveau(J('SV').cx).n : 99 } catch (e) { return 99 } };

  /* ---------- recette (6 équipements distincts par rang, chacun crafté avec 2 à 3 composants ×2 à ×4) ---------- */
  const EQ_SLOTS = [
    { id: 'griffe', n: 'Griffe' },
    { id: 'ecaille', n: 'Écaille' },
    { id: 'aile', n: 'Aile' },
    { id: 'coeur', n: 'Cœur' },
    { id: 'corne', n: 'Corne' },
    { id: 'sceau', n: 'Sceau' }
  ];
  function recette6(id, r) {
    const c = dragon(id), p = pal(r), e = 'e' + p + elem(c), f = famille(c), rf = 'r' + p + f;
    const fAlt = FAMS[(FAMS.indexOf(f) + 1) % FAMS.length], rf2 = 'r' + p + fAlt;
    const eAlt = 'e' + p + ELS_[(ELS_.indexOf(elem(c)) + 2) % ELS_.length];
    const cm = 'c' + r, cm2 = 'c' + Math.max(1, r - 1);
    const qLo = p === 1 ? 3 : p === 2 ? 6 : 12;
    const qMid = p === 1 ? 4 : p === 2 ? 8 : 16;
    const qHi = p === 1 ? 5 : p === 2 ? 10 : 20;
    return [
      { slot: EQ_SLOTS[0], main: e, ing: [[e, qLo], [rf, qLo]] },
      { slot: EQ_SLOTS[1], main: rf, ing: [[rf, qLo], [cm, qLo]] },
      { slot: EQ_SLOTS[2], main: cm, ing: [[e, qLo], [cm, qMid]] },
      { slot: EQ_SLOTS[3], main: e, ing: [[e, qHi], [rf, qMid], [cm, qLo]] },
      { slot: EQ_SLOTS[4], main: rf2, ing: [[eAlt, qLo], [rf2, qMid], [cm2, qLo]] },
      { slot: EQ_SLOTS[5], main: cm, ing: [[e, qHi], [rf, qHi], [cm, qMid]] }
    ];
  }
  /* compatibilité : liste plate de composants principaux */
  function recette(id, r) { return recette6(id, r).map(x => x.main) }
  const BC = {};
  function bonusR(f, r) {                       // cumul du rang r pour la famille f (arrondi à 0,1)
    const k = f + r; if (BC[k]) return BC[k];
    const b = { atk: 0, hp: 0, def: 0, spd: 0 };
    for (let i = 1; i <= r; i++) { const x = GAIN(i); b.atk += x[0]; b.hp += x[1]; b.def += x[2]; b.spd += x[3] }
    const t = TILT[f]; for (const s in b) b[s] = Math.round(b[s] * t[s] * 10) / 10;
    return (BC[k] = b);
  }
  const rangDe = (id, SV) => { const g = SV && SV.rg, d = g && g.d && g.d[id]; return d ? d.r | 0 : 0 };
  function bonus(id, r) {
    const R = r != null ? r : rangDe(id, J('SV'));
    return R > 0 ? bonusR(famille(dragon(id)), Math.min(9, R)) : { atk: 0, hp: 0, def: 0, spd: 0 };
  }
  /* appelé par gearB(id) du jeu (juste avant l'arrondi) ; SV est passé pour éviter un détour par le pont */
  function ajoute(id, b, SV) {
    const r = rangDe(id, SV || J('SV')); if (!(r > 0) || !b) return b;
    const x = bonusR(famille(dragon(id)), Math.min(9, r));
    b.atk += x.atk; b.hp += x.hp; b.def += x.def; b.spd += x.spd;
    return b;
  }
  const bonusTxt = b => [b.atk ? `+${nf(b.atk)} % ATQ` : '', b.hp ? `+${nf(b.hp)} % PV` : '', b.def ? `+${nf(b.def)} DÉF` : '', b.spd ? `+${nf(b.spd)} VIT` : ''].filter(Boolean).join(' · ');

  /* ---------- où tombent les morceaux (§ 3.1) ---------- */
  /* les deux tirages sûrs d'un rejeu de l'étape s : [[pièce, morceaux], [pièce, morceaux]] */
  function surs(s) {
    const a = Math.max(0, Math.min(2, Math.floor((s - 1) / 30))), p = a + 1, k = (s - 1) % 6 + 1, wa = Math.floor((s - 1) / 6) % 5;
    const e = 'e' + p + ELS_[(s - 1) % 5], r2 = k <= 4 ? 'r' + p + FAMS[k - 1] : 'c' + (3 * a + COM[wa][k - 5]);
    const l = [[e, k === 6 ? 2 : 1], [r2, k === 6 ? 2 : 1]];
    if (wa === 1 && k <= 4) l.push(['c' + (3 * a + 2), 1]);   /* pièce commune des rangs 2, 5, 8 dès les étapes 7-10, 37-40, 67-70 */
    return l;
  }
  /* étapes où la pièce p tombe à coup sûr (calculé depuis la règle, pas recopié) */
  const OU = {};
  function ou(p) {
    const N = nbEtapes(), k = p + '|' + N; if (OU[k]) return OU[k];
    const l = []; for (let s = 1; s <= N; s++) { const t = surs(s).find(x => x[0] === p); if (t) l.push({ s, n: t[1] }) }
    return (OU[k] = l);
  }
  /* Une victoire (ou une carte de simulation) de l'étape d : verse les morceaux dans SV.rg.m.
     Renvoie [{p, n}] (+ .pret = dragons qui viennent de pouvoir passer au rang suivant). */
  function gain(d, first, simu, histoire = false) {
    const g = sv(); if (!g || !d) return null;
    const s = d.s | 0; if (s < 1) return null;
    const k = (s - 1) % 6 + 1, a = Math.max(0, Math.min(2, Math.floor((s - 1) / 30))), L = {};
    surs(s).forEach(([p, n]) => { L[p] = (L[p] | 0) + n + (first ? 1 : 0) });
    if (!histoire && Math.random() < CHANCE[k === 6 ? 1 : 0]) { const P = POOL[a], p = P[Math.random() * P.length | 0]; L[p] = (L[p] | 0) + 1 }
    const out = Object.keys(L).map(p => { g.m[p] = (g.m[p] | 0) + L[p]; return { p, n: L[p] } });
    out.pret = nouveauxPrets(g);
    return out;
  }
  /* dragons qui viennent de devenir « prêts » (jamais signalés pour ce rang), équipe d'abord ; marqués comme signalés */
  function nouveauxPrets(g) {
    const SV = J('SV'), l = [];
    mesDragons().forEach(id => { const r = rangDe(id, SV) + 1; if (r <= 9 && g.vp[id] !== r && pret(id)) { g.vp[id] = r; l.push(id) } });
    return l;
  }
  function etapeTxt(d) {
    if (!d || !(d.s >= 1)) return '';
    const k = (d.s - 1) % 6 + 1, l = surs(d.s), first = (d.s | 0) > (J('SV').stage | 0);
    return `<span class="rg-etx"><b>Pièces d’équipement :</b> ${l.map(([p, n]) => `<span class="rg-eti">${ico(p, 18)}${esc(PI[p].n)} ×${n + (first ? 1 : 0)}</span>`).join(' ')}`
      + ` · ${k === 6 ? '1 chance sur 2' : '1 chance sur 4'} d’un autre morceau${first ? ' <small>(1re victoire : +1 par pièce)</small>' : ''}.</span>`;
  }

  /* ---------- état d'un dragon ---------- */
  function mesDragons() {
    const SV = J('SV'), own = Object.keys(SV.owned || {}), team = (SV.team || []).filter(id => SV.owned[id]);
    return team.concat(own.filter(id => !team.includes(id)));
  }
  const dd = id => { const g = sv(); return g.d[id] || { r: 0, c: 0 } };
  /* Butin de composants de craft pour coffres & expéditions (progression exigeante : ~1 semaine pour rang 9) */
  function coffreLoot(type) {
    const g = sv(); if (!g) return [];
    const st = (J('SV') && J('SV').stage) | 0;
    const a = Math.max(0, Math.min(2, Math.floor(st / 30)));
    const nTypes = type === 'magique' ? 3 : (type === 'legende' || type === 'or') ? 2 : 1;
    const pool = POOL[a] || POOL[0];
    const out = [];
    for (let i = 0; i < nTypes; i++) {
      const p = pool[Math.floor(Math.random() * pool.length)];
      const qty = type === 'magique' ? 2 + (Math.random() < 0.4 ? 1 : 0) : (type === 'legende' || type === 'or') ? 1 + (Math.random() < 0.5 ? 1 : 0) : 1;
      g.m[p] = (g.m[p] | 0) + qty;
      out.push({ p, n: qty, nom: PI[p].n });
    }
    return out;
  }
  /* morceaux qu'il faut pour les cases vides du rang suivant : {composant: quantité} */
  function besoin(id) {
    const d = dd(id); if (d.r >= 9) return {};
    const r = d.r + 1, rc = recette6(id, r), need = {};
    rc.forEach((eq, i) => {
      if (!(d.c >> i & 1)) eq.ing.forEach(([p, q]) => { need[p] = (need[p] | 0) + q });
    });
    return need;
  }
  function pret(id) {
    const SV = J('SV'), o = SV.owned[id]; if (!o) return false;
    const d = dd(id); if (d.r >= 9) return false;
    if ((o.l | 0) < NIVMIN[d.r]) return false;
    const g = sv(), need = besoin(id);
    return Object.keys(need).every(p => (g.m[p] | 0) >= need[p]);
  }
  const ouvert = () => { const g = sv(); return !!g && (g.vu || g.n > 0 || nivCompte() >= 2 || mesDragons().some(pret)) };
  /* « Pour mon équipe » : pour chaque pièce, morceaux qu'il faut pour l'équipe (cases vides du rang suivant) et qui */
  function manque() {
    const SV = J('SV'), team = (SV.team || []).filter(id => SV.owned[id]), ids = team.length ? team : mesDragons().slice(0, 5), need = {}, who = {};
    ids.forEach(id => { const b = besoin(id); Object.keys(b).forEach(p => { need[p] = (need[p] | 0) + b[p]; (who[p] = who[p] || []).push(id) }) });
    return { need, who };
  }

  /* ---------- icônes (dessinées ici, aucune image) ---------- */
  const mixC = (a, b, t) => { const h = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)), A = h(a), B = h(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('') };
  const DK = 'rgba(20,10,40,.55)', LT = 'rgba(255,255,255,.55)';
  function dessin(o) {
    if (o.k === 'e') {
      let c = '#ff6a2a'; try { c = F('ELS')[o.el].c } catch (e) { }
      if (o.p === 1) return `<path d="M15 6l8 6-2 12-9 2-4-11z" fill="${c}"/><path d="M15 6l-1 9 7 9M14 15l-6 0" fill="none" stroke="${DK}" stroke-width="1.2"/><path d="M15 6l-7 9" stroke="${LT}" stroke-width="1.4" fill="none"/>`;
      if (o.p === 2) return `<path d="M16 5l9 11-9 11-9-11z" fill="${c}"/><path d="M7 16h18M16 5l-4 11 4 11M16 5l4 11-4 11" fill="none" stroke="${DK}" stroke-width="1"/><path d="M16 5l-4 11H7z" fill="rgba(255,255,255,.45)"/>`;
      return `<circle cx="16" cy="16" r="9.6" fill="${c}"/><circle cx="16" cy="16" r="7.4" fill="none" stroke="${DK}" stroke-width="1"/><path d="M16 10.5v11M12.4 13.2l3.6 3 3.6-3M13 20.6h6" fill="none" stroke="${DK}" stroke-width="1.7" stroke-linecap="round"/><path d="M10 12a7 7 0 0 1 5-4" stroke="${LT}" stroke-width="1.3" fill="none"/>`;
    }
    if (o.k === 'r') {
      const c = ROLEC[o.f], g = o.p > 1 ? `<path d="${o.p > 2 ? 'M19.5 21.5l3-2M18.5 24l3-2' : 'M19.5 22.5l3-2'}" stroke="${DK}" stroke-width="1.4" stroke-linecap="round"/>` : '';
      if (o.f === 'frappe') return `<path d="M10.5 6.5c7 .5 12 6.5 10.6 14.5-.6 3-2.6 5-5 5.5.8-5.2-1-10.2-5.6-13.6z" fill="${c}"/><path d="M12 9c4 1.5 6.5 5 6.8 9" stroke="${LT}" stroke-width="1.2" fill="none"/>${g}`;
      if (o.f === 'vif') return `<path d="M23 5.5c-8.5 2-13 9.5-13 17.5l2 2.2c6.5-2.2 11.5-9.5 11-19.7z" fill="${c}"/><path d="M11.5 25l9.5-17.5M14 19l-3-1M16 15.5l-2.6-1.2M18 12l-2.2-1.2" stroke="${DK}" stroke-width="1.1" fill="none"/>${g}`;
      if (o.f === 'garde') return `<path d="M8 10c5-3.2 11-3.2 16 0v6c0 5.2-4 9-8 10.5-4-1.5-8-5.3-8-10.5z" fill="${c}"/><path d="M11 12.4c3-1.6 7-1.6 10 0" stroke="${LT}" stroke-width="1.5" fill="none"/>${g}`;
      return `<path d="M16 5.5c4.2 6.2 7.2 9.2 7.2 13.4a7.2 7.2 0 0 1-14.4 0c0-4.2 3-7.2 7.2-13.4z" fill="${c}"/><path d="M12.8 18.4a3.4 3.4 0 0 0 2.2 4.2" stroke="${LT}" stroke-width="1.5" fill="none"/>${g}`;
    }
    const c = mixC('#9a6233', '#ffd166', (o.i - 1) / 8), s = `stroke="${c}" fill="none" stroke-linecap="round"`;
    switch (o.i) {
      case 1: return `<path d="M7 21.5l13.5-12 4.5 4.5-13.5 12z" fill="${c}"/><circle cx="12.4" cy="19.6" r="1.2" fill="#1d1436"/><circle cx="16" cy="16.4" r="1.2" fill="#1d1436"/><circle cx="19.6" cy="13.2" r="1.2" fill="#1d1436"/>`;
      case 2: return `<rect x="8.5" y="10" width="15" height="12" rx="3.2" ${s} stroke-width="3"/><path d="M16 10v12" ${s} stroke-width="2.2"/><path d="M16 16h7" ${s} stroke-width="1.6"/>`;
      case 3: return `<ellipse cx="16" cy="22.5" rx="8" ry="2.6" fill="rgba(0,0,0,.35)"/><rect x="14.3" y="16" width="3.4" height="7" fill="${c}"/><path d="M8.5 17.5a7.5 6.8 0 0 1 15 0z" fill="${c}"/><path d="M11 15a5 4 0 0 1 4-3" stroke="${LT}" stroke-width="1.3" fill="none"/>`;
      case 4: { let h = ''; [[11, 11], [16, 11], [21, 11], [13.5, 15.5], [18.5, 15.5], [11, 20], [16, 20], [21, 20]].forEach(([x, y]) => { h += `<circle cx="${x}" cy="${y}" r="2.6" ${s} stroke-width="1.6"/>` }); return h }
      case 5: return `<path d="M7.5 16.5h6.5a3.2 3.2 0 0 0 0-6.4h-2" ${s} stroke-width="2.6"/><path d="M24.5 15.5H18a3.2 3.2 0 0 0 0 6.4h2" ${s} stroke-width="2.6"/><circle cx="16" cy="16" r="1.8" fill="${c}"/>`;
      case 6: return `<path d="M16 5.5l1.7 3.7 4 .4-3 2.6.9 3.9L16 14.1l-3.6 2 .9-3.9-3-2.6 4-.4z" fill="${c}"/><path d="M16 16.5v9.5" ${s} stroke-width="2.4"/>`;
      case 7: return `<path d="M16 16m-1 0a1 1 0 1 1 2 0a3 3 0 1 1-6 0a5 5 0 1 1 10 0a7 7 0 1 1-14 0" ${s} stroke-width="1.9"/>`;
      case 8: return `<path d="M20.5 6.5a9.6 9.6 0 1 0 0 19a7.6 7.6 0 1 1 0-19z" fill="${c}"/><circle cx="22.5" cy="11" r="1" fill="${LT}"/>`;
      default: { let h = `<path d="M16 5.5l9 4v7.2c0 5-4 8.2-9 10-5-1.8-9-5-9-10V9.5z" fill="${c}"/>`; for (let i = 0; i < 9; i++) h += `<circle cx="${12.4 + (i % 3) * 3.6}" cy="${11.6 + Math.floor(i / 3) * 3.8}" r="1.1" fill="#1d1436"/>`; return h }
    }
  }
  function ico(p, t) {
    const o = PI[p]; if (!o) return '';
    const sz = t || 32, star = o.p === 3 ? '<path d="M26.5 1.8l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="#ffd166" stroke="#1d1436" stroke-width=".6"/>' : '';
    return `<svg class="rg-ico" viewBox="0 0 32 32" width="${sz}" height="${sz}" aria-hidden="true"><circle cx="16" cy="16" r="14.5" fill="#1d1436" stroke="${PALC[o.p - 1]}" stroke-width="2"/>${dessin(o)}${star}</svg>`;
  }
  /* écusson du rang (chiffre dans la couleur du palier) */
  function ecusson(r, t) {
    const col = r > 0 ? PALC[pal(r) - 1] : '#8a80a8', sz = t || 26;
    return `<svg class="rg-ecu" viewBox="0 0 24 28" width="${sz * 24 / 28}" height="${sz}" aria-hidden="true"><path d="M12 1.2l10 4v8.2c0 6.8-4.6 10.8-10 13.4C6.6 24.2 2 20.2 2 13.4V5.2z" fill="${col}" stroke="#1d1436" stroke-width="1.4"/><path d="M12 3.6l7.6 3v6.8c0 5.4-3.6 8.6-7.6 10.7" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1"/><text x="12" y="18.6" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="12.5" font-weight="900" fill="#1d1436">${r}</text></svg>`;
  }
  const genre = o => o.k === 'e' ? `Pièce ${o.el === 'lumiere' ? 'de Lumière' : o.el === 'ombre' ? 'd’Ombre' : o.el === 'eau' ? 'd’Eau' : o.el === 'nature' ? 'de Nature' : 'de Feu'}` : o.k === 'r' ? `Pièce de rôle ${FAMN[o.f]}` : 'Pièce commune';

  /* ---------- bloc « Équipement » de la fiche d'un dragon ---------- */
  function bloc(id) {
    const SV = J('SV'), S = J('S'), g = sv(), o = SV && SV.owned[id];
    if (!g || !o || !ouvert()) return '';
    const c = dragon(id), d = dd(id), r = d.r, f = famille(c), b = bonus(id, r);
    const pips = Array.from({ length: 9 }, (_, i) => `<i class="${i < r ? 'p' + pal(i + 1) : ''}${i === r ? ' nx' : ''}"></i>`).join('');
    const msg = S.rgmsg && S.rgmsg.id === id ? `<p class="rg-msg">${S.rgmsg.t}</p>` : '';
    let h = `<div class="gear rg-bloc"><div class="rg-h">${ecusson(r)}<span><b>Rang d’équipement ${r}/9</b><small>${FAMN[f]} (${FAMD[f]}) · ${esc(ELS_name(elem(c)))}</small></span></div>
<div class="rg-pips" aria-label="Rang ${r} sur 9">${pips}</div>${msg}
<p class="rg-bon">${r ? `Bonus : <b>${bonusTxt(b)}</b>` : 'Aucun bonus pour l’instant.'}${r < 9 ? `<small>Rang ${r + 1} : ${bonusTxt(bonus(id, r + 1))}</small>` : ''}</p>`;
    if (r >= 9) return h + `<p class="rg-max">Rang maximum</p></div>` + (plan(), '');
    const R = r + 1, rc = recette6(id, R), plein = rc.every((eq, i) => d.c >> i & 1);
    const dispo = {}; Object.keys(g.m).forEach(p => { dispo[p] = g.m[p] | 0 });
    let nfab = 0, npeut = 0;
    const cases = rc.map((eq, i) => {
      const on = d.c >> i & 1;
      const ok = !on && eq.ing.every(([p, q]) => (dispo[p] | 0) >= q);
      if (ok) { eq.ing.forEach(([p, q]) => { dispo[p] -= q }); nfab++ }
      const peut = !on && eq.ing.every(([p, q]) => (g.m[p] | 0) >= q);
      if (peut) npeut++;
      const firstMiss = !on ? (eq.ing.find(([p, q]) => (g.m[p] | 0) < q) || eq.ing[0])[0] : eq.main;
      const ingHtml = on ? '<small class="rg-cs">forgé ✓</small>' : `<div class="rg-ings">${eq.ing.map(([p, q]) => {
        const have = g.m[p] | 0;
        return `<span class="rg-ing${have >= q ? ' ok' : ''}" title="${esc(PI[p].n)}">${ico(p, 16)}<b>${Math.min(have, q)}/${q}</b></span>`;
      }).join('')}</div>${peut ? `<button class="btn rg-fb" data-x="rgfab:${id}:${i}">Forger</button>` : `<button class="btn ghost rg-fb" data-x="rgsee:${firstMiss}">Trouver</button>`}`;
      return `<div class="rg-case${on ? ' on' : peut ? ' ok' : ''}">${ico(eq.main, 30)}<small class="rg-cn">${esc(eq.slot.n)}</small>${ingHtml}</div>`;
    }).join('');
    const need = besoin(id), man = Object.keys(need).map(p => [p, need[p] - (g.m[p] | 0)]).filter(x => x[1] > 0);
    const nv = (o.l | 0) >= NIVMIN[r], or = (SV.gold | 0) >= OR[r];
    const vides = rc.filter((eq, i) => !(d.c >> i & 1)).length, nman = vides - nfab;
    const raison = !plein ? (nman > 0 ? `Il manque ${nman} ${pl(nman, 'pièce')}${nfab ? ` · ${nfab} à forger` : ''}` : `${nfab} ${pl(nfab, 'pièce')} à forger`) : !nv ? `Niveau ${NIVMIN[r]} requis` : !or ? `Pas assez d’or (${ent(OR[r] - (SV.gold | 0))} manquants)` : '';
    const fait = rc.filter((eq, i) => d.c >> i & 1).length;
    h += `<div class="rg-sub"><span>6 pièces du rang ${R} <b>${fait}/6</b></span><i class="rg-jg"><i style="width:${Math.round(fait / 6 * 100)}%"></i></i></div>
<div class="rg-cases">${cases}</div>`;
    if (npeut > nfab) h += '<p class="rg-man">Certaines pièces utilisent les mêmes morceaux : tu ne peux pas toutes les forger.</p>';
    if (nfab > 1) h += `<button class="btn rg-all" data-x="rgfab:${id}:all">Tout forger (${nfab})</button>`;
    if (man.length) h += `<p class="rg-man">Il te manque : ${man.map(([p, n]) => `${esc(PI[p].n)} (${n})`).join(', ')} <button class="btn ghost rg-rch" data-x="rgsee:manque:${id}">Rechercher</button></p>`;
    h += `<button class="btn big rg-up" data-x="rgup:${id}"${raison ? ' disabled' : ''}>Monter au rang ${R} · ${ent(OR[r])} or</button>${raison ? `<p class="rg-why">${raison}</p>` : ''}</div>`;
    plan();
    return h;
  }
  const ELS_name = el => { try { return F('ELS')[el].n } catch (e) { return el } };

  /* ---------- écran « Recherche » ---------- */
  const FILTRES = [['manque', 'Pour mon équipe'], ['tout', 'Tout'], ['feu', 'Feu'], ['eau', 'Eau'], ['nature', 'Nature'], ['lumiere', 'Lumière'], ['ombre', 'Ombre'], ['role', 'Rôle'], ['com', 'Communes']];
  const RETOUR = { dragon: 'Fiche', home: 'Menu', camp: 'Campagne', equip: 'Modules', atelier: 'Atelier', dragons: 'Mes dragons', shop: 'Boutique', quests: 'Quêtes' };
  function vue() {
    const g = sv(), S = J('S'), SV = J('SV'), nav = F('nav');
    if (!g) return nav('Recherche');
    const M = manque();
    if (!S.rgf) S.rgf = Object.keys(M.need).some(p => (g.m[p] | 0) < M.need[p]) ? 'manque' : 'tout';
    const back = S.rgback && S.rgback !== 'recherche' && S.rgback !== 'battle' ? S.rgback : 'home';
    let head = nav('Recherche', back, RETOUR[back] || 'Retour');
    if (back === 'dragon' && S.view) head = head.replace(`data-go="dragon"`, `data-x="rgdr:${esc(S.view)}"`);
    const q = norm(S.rgq || ''), f = S.rgf, pp = S.rgp | 0;
    const missing=o=>Math.max(0,(M.need[o.id]|0)-(g.m[o.id]|0));
    const craft=o=>(g.m[o.id]|0)>=MP[o.p-1];
    const garde = o => (!S.rgStock||(S.rgStock==='craft'?craft(o):S.rgStock==='missing'?missing(o)>0:(g.m[o.id]|0)>0)) && (!pp || o.p === pp) && (f === 'tout' ? true : f === 'manque' ? (M.need[o.id] | 0) > 0 : f === 'role' ? o.k === 'r' : f === 'com' ? o.k === 'c' : o.k === 'e' && o.el === f);
    let l = PIECES.filter(garde);
    if (f === 'manque') l.sort((a, b) => (((g.m[a.id] | 0) >= M.need[a.id]) - ((g.m[b.id] | 0) >= M.need[b.id])) || a.p - b.p);
    const compare={name:(a,b)=>a.n.localeCompare(b.n,'fr'),stock:(a,b)=>(g.m[b.id]|0)-(g.m[a.id]|0),need:(a,b)=>missing(b)-missing(a),tier:(a,b)=>b.p-a.p};
    if(compare[S.rgOrder])l.sort(compare[S.rgOrder]);
    if(S.rgRev)l.reverse();
    const rows=l.map(o=>ligne(o,g,M,SV,S,q,1)).join('')+PIECES.filter(o=>!l.includes(o)).map(o=>ligne(o,g,M,SV,S,q,0)).join('');
    const dropdown=(key,opts)=>`<select aria-label="${opts[0][1]}" data-rg-choice="${key}">${opts.map(([id,n])=>`<option value="${id}" ${S[key]===id?'selected':''}>${n}</option>`).join('')}</select>`;
    const chips = FILTRES.map(([k, n]) => `<button class="chip${f === k ? ' on' : ''}" data-x="rgf:${k}">${n}</button>`).join('')
      + `<span class="rg-sep"></span>` + [1, 2, 3].map(p => `<button class="chip rg-pc${pp === p ? ' on' : ''}" data-x="rgp:${p}" title="Palier ${PALN[p - 1]} (${PALM[p - 1]}), rangs ${3 * p - 2} à ${3 * p}"><i style="background:${PALC[p - 1]}"></i>${PALN[p - 1]}</button>`).join('');
    const vide = f === 'manque' ? 'Ton équipe n’a besoin d’aucune pièce pour son rang suivant. Choisis « Tout » pour voir toutes les pièces.' : 'Aucune pièce avec ces filtres.';
    const modOk = window.Atelier && (!window.Debloc || !Debloc.ok || Debloc.ok('atelier'));
    const t0 = (SV.team || []).find(id => SV.owned[id]) || Object.keys(SV.owned || {})[0];
    const aide = `<div class="rg-aide"><p>Les <b>modules</b> (griffes, écailles, ailes…) ne tombent plus en campagne : Donjon, Caverne, Expédition, épreuves et forge.</p>
${modOk ? '<button class="btn ghost" data-x="atlo">Où trouver les modules</button>' : ''}${window.Equip && t0 ? `<button class="btn ghost" data-x="eqo:${esc(t0)}">Mes modules</button>` : ''}</div>`;
    plan();
    return head + `<div class="rg-wrap"><div class="ax-hero"><div><small>ARSENAL &nbsp; / &nbsp; CAMPAGNE</small><h2>Pièces et matériaux</h2><p>Choisis une pièce pour voir les étapes qui rapportent ses morceaux.</p></div><div><strong>${PIECES.filter(o=>missing(o)>0).length}</strong> à compléter · <strong>${PIECES.filter(craft).length}</strong> prêtes à forger</div></div>
<div class="rg-bar ax-bar"><input id="rg-q" class="rg-q" type="search" placeholder="Pièce, dragon, monde, étape…" value="${esc(S.rgq||'')}" autocomplete="off" aria-label="Rechercher une pièce">
${dropdown('rgStock',[['','Tous les stocks'],['missing','Manque à l’équipe'],['have','En stock'],['craft','Prêt à forger']])}
${dropdown('rgOrder',[['','Priorité'],['need','Manquants'],['stock','Stock'],['tier','Palier'],['name','Nom']])}
<button data-x="rgrev" aria-label="Inverser le tri">${S.rgRev?'↑':'↓'}</button><button data-x="rgreset">Effacer</button><output id="rg-count" aria-live="polite"></output>
<div class="rg-chips">${chips}</div></div>
<p class="rg-res"><span>${SV.sim} ${pl(SV.sim, 'carte')} de simulation</span><span>Étape atteinte : <b>${Math.min(nbEtapes(), (SV.stage | 0) + 1)}</b></span></p>
<div class="rg-list">${rows}<p class="sub rg-vide" data-v="${esc(vide)}" hidden>${vide}</p></div>${aide}</div>`;
  }
  function ligne(o, g, M, SV, S, q, dedans) {
    const x = g.m[o.id] | 0, y = M.need[o.id] | 0, ok = y > 0 && x >= y, open = S.rgo === o.id, who = (M.who[o.id] || []).slice(0, 3);
    const n=norm([o.n,genre(o),PALN[o.p-1],...(M.who[o.id]||[]).map(id=>dragon(id)?.name),...ou(o.id).map(e=>'étape '+e.s+' '+(J('WORLDS')?.[Math.floor((e.s-1)/6)]?.[1]||''))].join(' '));
    const hid=!dedans||!q.split(/\s+/).every(word=>n.includes(word));
    const head = `<button class="rg-rh" data-x="rgopen:${o.id}" aria-expanded="${open}">${ico(o.id, 36)}<span class="rg-rt"><b>${esc(o.n)}</b><i class="ax-meter" style="--pct:${Math.min(100,x*100/(y||MP[o.p-1]))}%"></i><small>${genre(o)} · palier ${PALN[o.p - 1]}</small></span>
<span class="rg-rn"><small>Tu as</small><b>${x}</b></span><span class="rg-rn${ok ? ' ok' : ''}"><small>Il en faut</small><b>${y || '—'}</b></span>
<span class="rg-who">${who.map(id => F('pic')(dragon(id))).join('')}</span><i class="rg-chev">${open ? '▾' : '▸'}</i></button>`;
    let corps = '';
    if (open) {
      const L = ou(o.id), st = SV.stage | 0, rapide = (L.filter(e => e.s <= st).reduce((m, e) => !m || e.n >= m.n ? e : m, null) || {}).s;   /* le plus de morceaux, puis la plus haute */
      corps = `<div class="rg-ets">${L.map(e => {
        const won = e.s <= st, next = e.s === st + 1, w = Math.floor((e.s - 1) / 6), W = J('WORLDS'), wn = W && W[w] ? W[w][1] : 'Monde ' + (w + 1);
        const enCost = window.EnergieReliques ? EnergieReliques.costCamp(e.s) : 6;
        const gainTxt = `Gain : +${e.n} ${pl(e.n, 'morceau')} (+${e.n + 1} 1re fois) · or · acier${w === 0 ? ' · <img class="rpg-ic xs" src="img/icons/res_rel_vol.webp?v=296" alt="" draggable="false"> Relique Volcan' : ''} · <img class="rpg-ic xs" src="img/icons/res_en_camp.webp?v=296" alt="" draggable="false"> ${enCost} énergie`;
        const bt = won ? `<button class="btn" data-x="rgo:${e.s}"><img class="rpg-ic xs" src="img/icons/qg_camp.webp?v=296" alt="" draggable="false"> Y aller (<img class="rpg-ic xs" src="img/icons/res_en_camp.webp?v=296" alt="" draggable="false"> ${enCost})</button><button class="btn ghost" data-x="sim:${e.s}:1"${SV.sim < 1 ? ' disabled' : ''}>Simuler ×1</button>`
          : next ? `<button class="btn" data-x="rgo:${e.s}"><img class="rpg-ic xs" src="img/icons/qg_camp.webp?v=296" alt="" draggable="false"> Y aller (<img class="rpg-ic xs" src="img/icons/res_en_camp.webp?v=296" alt="" draggable="false"> ${enCost})</button>` : `<button class="btn ghost" disabled>Verrouillé</button>`;
        return `<div class="rg-st${won ? ' won' : next ? ' nx' : ' lock'}"><span class="rg-sx"><b>Étape ${e.s}</b> · ${esc(wn)}${e.s === rapide ? ' <em>★ Recommandée</em>' : ''}<small>${gainTxt}${!won && !next ? ` · Débloque d’abord l’étape ${e.s - 1}` : ''}</small></span><span class="rg-sb">${bt}</span></div>`;
      }).join('')}<p class="rg-ptx"><b>Guide simple :</b> il faut <b>${MP[o.p - 1]} morceaux</b> pour forger cette pièce (${x >= MP[o.p - 1] ? '<b style="color:#7cf2a3">prêt !</b>' : `il t’en manque <b>${Math.max(0, MP[o.p - 1] - x)}</b>`}). Touche <b>Y aller</b> ou <b>Simuler ×1</b> pour en gagner directement.</p></div>`;
    }
    return `<div class="rg-row${ok ? ' ok' : ''}${open ? ' on' : ''}" data-n="${esc(n)}" data-in="${dedans ? 1 : 0}"${hid ? ' hidden' : ''}>${head}${corps}</div>`;
  }

  /* ---------- écran de butin (butin.js) ---------- */
  /* r = récompense d'un combat (r.rg = [{p,n}]) ou cumul d'une simulation (T.rg = {p:n}, T.rgp = [dragons prêts]) */
  function butinItems(r) {
    const L = []; if (!r || !EV) return L;
    try {
      const src = r.rg; if (!src) return L;
      const lst = Array.isArray(src) ? src : Object.keys(src).map(p => ({ p, n: src[p] }));
      lst.forEach(o => { if (PI[o.p] && o.n > 0) L.push({ t: 'rg', p: o.p, n: o.n }) });
      const pr = (Array.isArray(src) ? src.pret : r.rgp) || [], vus = {};
      pr.filter(id => !vus[id] && (vus[id] = 1)).slice(0, 2).forEach(id => L.push({ t: 'rgpret', id, r: rangDe(id, J('SV')) + 1 }));
    } catch (e) { }
    return L;
  }
  /* une tuile de l'écran de butin ; st = attribut style du butin (délai d'apparition) ; ov = dans la fenêtre de simulation */
  function lt(it, st, ov) {
    st = st || '';
    if (it.t === 'rg') { const o = PI[it.p];
      return `<div class="bt-g rg-btg" ${st}><span class="rg-bti">${ico(it.p, 34)}</span><span class="bt-tx"><b class="bt-n">+${it.n}<i class="rg-u"> ${pl(it.n, 'morceau')}</i></b><small>${esc(o.n)}</small></span></div>` }
    if (it.t === 'rgpret') { const c = dragon(it.id); if (!c) return '';
      return `<div class="bt-g bt-new bt-w2 rg-btp" ${st}>${F('pic')(c)}<span class="bt-tx"><b>Pièces prêtes</b><small>${esc(c.name)} · rang ${it.r}</small></span><button class="btn" ${ov ? 'data-btx' : 'data-x'}="rgdr:${esc(it.id)}">Voir</button></div>` }
    return '';
  }

  /* ---------- actions ---------- */
  function x(c, a, b) {
    if (!EV || !c || c.slice(0, 2) !== 'rg') return false;
    const S = J('S'), SV = J('SV'), g = sv(); if (!g) return true;
    const save = () => { try { F('save')() } catch (e) { } }, render = () => F('render')(), sfx = n => { try { F('sfx')(n) } catch (e) { } };
    if (c === 'rgfab') {
      if (!SV.owned[a]) return true;
      const d = g.d[a] || (g.d[a] = { r: 0, c: 0 }); if (d.r >= 9) return true;
      const rc = recette6(a, d.r + 1), idx = b === 'all' ? rc.map((_, i) => i) : [+b];
      const faits = [];
      idx.forEach(i => {
        const eq = rc[i];
        if (eq && !(d.c >> i & 1) && eq.ing.every(([p, q]) => (g.m[p] | 0) >= q)) {
          eq.ing.forEach(([p, q]) => { g.m[p] -= q });
          d.c |= 1 << i;
          faits.push(eq.slot.n);
        }
      });
      if (faits.length) { sfx('coin'); S.rgmsg = { id: a, t: faits.length > 1 ? `${faits.length} pièces forgées.` : `Pièce forgée : ${esc(faits[0])}.` }; save() }
      render(); return true;
    }
    if (c === 'rgup') {
      const o = SV.owned[a]; if (!o) return true;
      const d = g.d[a] || (g.d[a] = { r: 0, c: 0 }); if (d.r >= 9) return true;
      const rc = recette6(a, d.r + 1), plein = rc.every((eq, i) => d.c >> i & 1);
      if (!plein || (o.l | 0) < NIVMIN[d.r] || (SV.gold | 0) < OR[d.r]) { render(); return true }
      SV.gold -= OR[d.r]; d.r++; d.c = 0; g.n = (g.n | 0) + 1; g.vu = 1;
      S.rgmsg = { id: a, t: `${esc(nomD(a))} passe au rang d’équipement ${d.r} !` }; S.bump = true;
      sfx('lvl'); if (window.SonMoment) SonMoment.joue('forge', { n: d.r }); try { F('lvlFx')() } catch (e) { } save(); render(); return true;
    }
    if (c === 'rgsee') {
      if (S.screen !== 'recherche') S.rgback = S.screen === 'battle' ? 'home' : S.screen;
      if(a==='manque'||PI[a]){S.rgStock='';S.rgp=0}
      if (a === 'manque') { S.rgf = 'manque'; S.rgo = null; S.rgq = '' }
      else if (PI[a]) { S.rgo = a; S.rgf = 'tout'; S.rgp = 0; S.rgq = '' }
      S.rgsc = 1; S.modal = null; F('leave')('recherche'); return true;
    }
    if (c === 'rgopen') { S.rgo = S.rgo === a ? null : a; if (S.rgo) S.rgsc = 1; render(); return true }
    if(c==='rgreset'){Object.assign(S,{rgf:'tout',rgp:0,rgq:'',rgStock:'',rgOrder:'',rgRev:false});render();return true}
    if(c==='rgrev'){S.rgRev=!S.rgRev;render();return true}
    if (c === 'rgf') { S.rgf = a; render(); return true }
    if (c === 'rgp') { S.rgp = (S.rgp | 0) === +a ? 0 : +a; render(); return true }
    if (c === 'rgo') {
      const s = +a; if (!(s >= 1 && s <= (SV.stage | 0) + 1 && s <= nbEtapes())) return true;
      S.stage = s; S.simr = null; S.rgch = { p: S.rgo, s }; F('leave')('camp'); return true;
    }
    if (c === 'rgret') { const to = S.rgback || 'home'; if (to === 'dragon' && S.view) return x('rgdr', S.view); F('leave')(to === 'recherche' ? 'home' : to); return true }
    if (c === 'rgdr') {
      if (!dragon(a)) return true;
      if (!g.vu) { g.vu = 1; save() }
      S.view = a; S.modal = null; S.rgmsg = null; F('leave')('dragon');
      try { F('showDragon')(a, false); render() } catch (e) { }
      return true;
    }
    if (c === 'rgann') { g.vu = 1; save(); render(); return true }
    if (c === 'rgarok') { g.arv = 1; save(); render(); return true }
    return false;
  }

  /* la ligne dépliée ne doit pas passer sous la barre du haut (collante) : on redescend la page de ce qu'il faut */
  function sousBarre(o) {
    const hd = document.querySelector('header.top'); if (!hd) return;
    for (let k = 0; k < 2; k++) {
      const d = o.getBoundingClientRect().top - (hd.getBoundingClientRect().bottom + 8); if (d >= 0) return;
      let sc = o.parentElement; while (sc && sc !== document.body && !(sc.scrollHeight > sc.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
      (sc && sc !== document.body ? sc : document.scrollingElement || document.documentElement).scrollTop += d;
    }
  }
  /* ---------- après chaque rendu ---------- */
  function apres() {
    if (!EV) return;
    let S, SV, g; try { S = J('S'); SV = J('SV'); g = sv() } catch (e) { return }
    if (!S || !SV || !g) return;
    css();
    const app = document.getElementById('app'); if (!app) return;
    if (S.screen !== 'dragon' && S.rgmsg && S.rgmsg.id !== S.view) S.rgmsg = null;
    if (S.screen === 'battle') return;
    const ouv = ouvert(), prets = ouv ? mesDragons().filter(pret) : [];
    /* Sanctuaire : 5e carte « Recherche » ; carte Atelier : « modules » */
    app.querySelectorAll('.qg-grid').forEach(gr => {
      const at = gr.querySelector('.qg-card[data-go="atelier"] small'); if (at && !at.dataset.rg) { at.dataset.rg = 1; at.textContent = `${SV.gear.length} ${pl(SV.gear.length, 'module')} · où les trouver, les améliorer` }
      if (ouv && !gr.querySelector('[data-go="recherche"]')) {
        const ng = Object.keys(g.m).reduce((a, p) => a + (g.m[p] | 0), 0);
        gr.insertAdjacentHTML('beforeend', `<button class="qg-card rg-qc" data-go="recherche"><span class="ci">${LOUPE}</span><span><b>Recherche</b><small>${ng} ${pl(ng, 'morceau')} · où trouver les pièces d’équipement</small></span></button>`);
      }
    });
    /* pastille « ! » quand un rang est prêt */
    if (prets.length) app.querySelectorAll('[data-go="dragons"],[data-x="qg:sanctuaire"]').forEach(el => { if (!el.querySelector('.rg-pt')) { el.classList.add('rg-has'); el.insertAdjacentHTML('beforeend', '<span class="rg-pt" title="Un dragon peut monter de rang d’équipement">!</span>') } });
    /* cartes de « Mes dragons » : petit écusson du rang (jamais dans l'écran Classé : il n'a pas ces cartes) */
    if (ouv) app.querySelectorAll('.eq-rep[data-x^="eqo:"]').forEach(el => {
      const id = el.dataset.x.slice(4), r = rangDe(id, SV), p = prets.includes(id);
      if ((r || p) && !(el.nextElementSibling && el.nextElementSibling.classList.contains('rg-mini')))
        el.insertAdjacentHTML('afterend', `<span class="rg-mini" title="Rang d’équipement ${r}/9${p ? ' · prêt à monter' : ''}">${ecusson(r, 18)}${p ? '<b>!</b>' : ''}</span>`);
    });
    /* écran Recherche : filtre pendant la saisie, sans redessiner (le curseur reste dans le champ) */
    const q = app.querySelector('#rg-q');
    if (q && !q.dataset.rg) {
      q.dataset.rg = 1;
      /* l'écran a été redessiné pendant la saisie (annonce, gain…) : on rend le curseur au champ */
      if (S.rgqt && Date.now() - S.rgqt < 2500 && (!document.activeElement || document.activeElement === document.body)) { q.focus(); try { q.setSelectionRange(q.value.length, q.value.length) } catch (e) { } }
      app.querySelectorAll('[data-rg-choice]').forEach(el=>el.onchange=()=>{S[el.dataset.rgChoice]=el.value;F('render')()});
      const filter=()=>{
        const words=norm(q.value).split(/\s+/),L=[...app.querySelectorAll('.rg-row')],ok=r=>words.every(w=>r.dataset.n.includes(w));
        let vus=L.filter(r=>r.dataset.in==='1'&&ok(r)),dehors=!vus.length&&!!q.value.trim();
        if(dehors)vus=L.filter(ok);
        const count=vus.length;L.forEach(r=>{r.hidden=!vus.includes(r)});
        const v=app.querySelector('.rg-vide');v.hidden=count>0&&!dehors;v.textContent=!q.value.trim()?v.dataset.v:count?'Rien dans tes filtres. Trouvé dans les autres pièces :':'Aucune pièce ne correspond à « '+q.value.trim()+' ».';
        app.querySelector('#rg-count').textContent=count+' pièce'+(count===1?'':'s');
      };
      q.addEventListener('input',()=>{S.rgq=q.value;S.rgqt=Date.now();filter()});filter();
    }
    if (S.screen === 'recherche' && S.rgsc) { S.rgsc = 0; const o = app.querySelector('.rg-row.on'); if (o) requestAnimationFrame(() => { try { o.scrollIntoView({ block: 'nearest' }); sousBarre(o) } catch (e) { } }) }
    /* campagne, venu par « Y aller » : bandeau « on cherche » sous le titre de l'étape */
    if (S.screen === 'camp' && S.rgch) {
      if (S.rgch.s !== S.stage) S.rgch = null;
      else if (S.rgch.p && PI[S.rgch.p]) {
        const t = app.querySelector('.fiche h2, .stagebox h2');
        if (t && !app.querySelector('.rg-cherche')) t.insertAdjacentHTML('afterend', `<div class="rg-cherche">${ico(S.rgch.p, 26)}<span>On cherche : <b>${esc(PI[S.rgch.p].n)}</b> · tu en as ${g.m[S.rgch.p] | 0}</span><button class="btn ghost" data-x="rgsee:${S.rgch.p}">← Recherche</button></div>`);
      }
    }
    /* fenêtres : rattrapage d'une ancienne partie, puis annonce (au 1er rang prêt, ou au niveau de compte 3 au plus tard) */
    const ecr = ['home', 'camp', 'dragons', 'dragon', 'equip', 'recherche'].includes(S.screen) && !S.modal,
      gene = document.querySelector('.dbov,.cpov,.cniv,.bt-ov'), ok = ecr && !gene && !document.querySelector('.rg-ov');
    /* une autre annonce est à l'écran (nouveau lieu, niveau de compte) : on repasse quand elle est partie */
    if (ecr && gene && (g.arn > 0 && !g.arv || !g.vu) && !apres.t) apres.t = setTimeout(function re() {
      apres.t = 0; if (document.querySelector('.dbov,.cpov,.cniv,.bt-ov')) { apres.t = setTimeout(re, 900); return }
      try { if (J('S').screen === S.screen) F('render')() } catch (e) { }
    }, 900);
    if (ok && g.arn > 0 && !g.arv) {
      app.insertAdjacentHTML('beforeend', `<div class="rg-ov" role="dialog" aria-label="Équipement des dragons"><div class="rg-box">${ecusson(0, 44)}<small>Nouveau</small><b>L’équipement de tes dragons</b>
<p>Tu as déjà gagné <b>${Math.min(SV.stage | 0, nbEtapes())} ${pl(SV.stage | 0, 'étape')}</b> de campagne : voici <b>${g.arn} morceaux</b> de pièces pour commencer.</p>
<p class="rg-bx">Fabrique les pièces d’un dragon, puis fais-le monter de rang : ses statistiques augmentent à chaque rang (9 rangs).</p>
<div class="rowb"><button class="btn big" data-x="rgarok">Merci !</button></div></div></div>`);
    } else if (ok && !g.vu && (prets.length || nivCompte() >= 3) && mesDragons().length) {
      const id = prets[0] || mesDragons()[0], c = dragon(id);
      app.insertAdjacentHTML('beforeend', `<div class="rg-ov" role="dialog" aria-label="Nouveau : l’équipement de tes dragons"><div class="rg-box">${F('pic')(c)}<small>Nouveau</small><b>L’équipement de tes dragons !</b>
<p>Tes victoires en campagne donnent des <b>morceaux</b>. Avec eux, fabrique les pièces d’un dragon, puis fais-le monter de <b>rang d’équipement</b> : ses statistiques augmentent à chaque rang (9 rangs).</p>
${prets[0] ? `<p class="rg-bx"><b>${esc(c.name)}</b> a déjà de quoi fabriquer les pièces du rang ${rangDe(id, SV) + 1}.</p>` : ''}
<div class="rowb"><button class="btn big" data-x="rgdr:${esc(id)}">Voir ${esc(c.name)}</button><button class="btn ghost" data-x="rgann">Plus tard</button></div></div></div>`);
    }
  }

  /* ---------- mise en page (le jeu réduit les écrans des téléphones bas : zoom annulé pour nos blocs, comme equip.js) ---------- */
  const plan = () => { if (!plan.f) plan.f = requestAnimationFrame(() => { plan.f = 0; ajuste() }) };
  const zoomDe = el => { let z = 1; for (let e = el.parentElement; e; e = e.parentElement) { const v = parseFloat(getComputedStyle(e).zoom); if (v && v !== 1) z *= v } return z };
  function contre(els) { els.forEach(e => { e.style.zoom = ''; const z = zoomDe(e); if (z < .99) e.style.zoom = (1 / z).toFixed(4) }) }
  function ajuste() { contre([...document.querySelectorAll('.rg-wrap,.rg-bloc')]) }

  const LOUPE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l3-4 3 4-3 4z"/><circle cx="14" cy="13" r="5.5"/><path d="M18 17l4 4"/></svg>';
  const CSS = `
.rg-bloc{margin:12px 0;padding:10px 12px;border-radius:14px;background:rgba(16,10,32,.55);border:1px solid rgba(255,209,102,.35)}
.rg-h{display:flex;align-items:center;gap:10px}.rg-h b{display:block;font-size:16px;color:#ffd166}.rg-h small{display:block;font-size:12px;color:var(--muted,#d9d0f2)}
.rg-ecu{flex:none;display:block}
.rg-pips{display:grid;grid-template-columns:repeat(9,1fr);gap:3px;margin:8px 0 6px}.rg-pips i{height:7px;border-radius:4px;background:rgba(255,255,255,.12)}
.rg-pips i.p1{background:#c98a4b}.rg-pips i.p2{background:#cfd8e6}.rg-pips i.p3{background:#ffd166}.rg-pips i.nx{box-shadow:inset 0 0 0 1.5px #ffd166}
.rg-bon{margin:4px 0 8px;font-size:13px;line-height:1.35}.rg-bon b{color:#fff6ec}.rg-bon small{display:block;color:var(--muted,#d9d0f2);font-size:12px}
.rg-msg{margin:4px 0;padding:6px 10px;border-radius:10px;background:rgba(95,216,255,.16);border:1px solid #5fd8ff;color:#bfefff;font-weight:800;font-size:13px}
.rg-max{margin:6px 0 2px;font-weight:900;color:#ffd166;text-align:center;font-size:16px}
.rg-sub{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--muted,#d9d0f2)}.rg-sub b{color:#fff}
.rg-jg{flex:1;height:8px;border-radius:6px;background:rgba(255,255,255,.12);overflow:hidden}.rg-jg>i{display:block;height:100%;background:linear-gradient(90deg,#ffd166,#ff9f43)}
.rg-cases{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:6px;margin:8px 0}
.rg-case{display:grid;justify-items:center;align-content:start;gap:2px;padding:6px 4px;border-radius:11px;background:rgba(255,255,255,.05);border:1px dashed rgba(255,255,255,.22);text-align:center}
.rg-case .rg-ico{opacity:.45;filter:grayscale(.6)}.rg-case.on{border-style:solid;border-color:#ffd166;background:rgba(255,209,102,.12)}.rg-case.on .rg-ico,.rg-case.ok .rg-ico{opacity:1;filter:none}
.rg-case.ok{border-color:#7cf2a3;border-style:solid}
.rg-cn{font-size:11px;line-height:1.15;color:#fff;min-height:2.3em;display:flex;align-items:center}.rg-cs{font-size:11px;color:var(--muted,#d9d0f2);font-weight:800}.rg-case.on .rg-cs{color:#ffd166}
.rg-fb{min-height:32px;padding:4px 8px;font-size:12px;width:100%}
.rg-all{width:100%;margin:0 0 6px}
.rg-man{margin:4px 0 8px;font-size:12.5px;line-height:1.4;color:var(--muted,#d9d0f2)}.rg-rch{min-height:32px;padding:4px 10px;font-size:12px;margin-left:4px}
.rg-up{width:100%}.rg-why{margin:4px 0 0;text-align:center;font-size:12.5px;color:#ffb38a;font-weight:700}
.rg-wrap{max-width:920px;margin:0 auto;padding:8px 12px 30px;text-align:left}
.rg-lead{margin:6px 0 10px;font-size:14px;color:var(--muted,#d9d0f2);line-height:1.4}
.rg-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:6px}
.rg-q{flex:1 1 240px;min-height:42px;padding:8px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.25);background:rgba(16,10,32,.8);color:#fff;font:600 15px Inter,system-ui,sans-serif}
.rg-q:focus{outline:2px solid #ffd166;outline-offset:1px}
.rg-chips{display:flex;flex-wrap:wrap;gap:6px;flex:1 1 100%}.rg-chips .chip{min-height:38px;padding:6px 12px}
.rg-sep{width:1px;align-self:stretch;background:rgba(255,255,255,.2);margin:0 2px}
.rg-pc i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:-1px}
.rg-res{display:flex;gap:14px;flex-wrap:wrap;margin:4px 0 8px;font-size:13px;color:var(--muted,#d9d0f2)}
.rg-list{display:grid;gap:6px}
.rg-row{border-radius:13px;background:rgba(16,10,32,.72);border:1px solid rgba(255,255,255,.12);overflow:hidden}
.rg-row.ok{border-color:#7cf2a3;background:rgba(40,90,60,.35)}.rg-row.on{border-color:#ffd166}
.rg-rh{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto auto auto;align-items:center;gap:10px;width:100%;min-height:52px;padding:6px 10px;background:none;border:0;color:#fff;text-align:left;cursor:pointer;font:inherit}
.rg-rt b{display:block;font-size:15px}.rg-rt small{display:block;font-size:12px;color:var(--muted,#d9d0f2)}
.rg-rn{display:grid;justify-items:center;min-width:56px}.rg-rn small{font-size:10.5px;color:var(--muted,#d9d0f2);text-transform:uppercase;letter-spacing:.03em}.rg-rn b{font-size:17px}.rg-rn.ok b{color:#7cf2a3}
.rg-who{display:flex;min-width:20px}.rg-who .por{width:26px;height:26px;margin-left:-6px}.rg-who .por:first-child{margin-left:0}
.rg-chev{font-style:normal;color:#ffd166;font-size:16px;width:12px}
.rg-ets{padding:2px 10px 10px;display:grid;gap:5px}
.rg-st{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.06)}
.rg-st.lock{opacity:.62}.rg-st em{font-style:normal;font-size:11px;font-weight:800;color:#1c1238;background:#7cf2a3;border-radius:99px;padding:1px 8px;margin-left:4px}
.rg-sx b{font-size:14px}.rg-sx small{display:block;font-size:12px;color:var(--muted,#d9d0f2)}
.rg-sb{display:flex;gap:6px;flex-wrap:wrap}.rg-sb .btn{min-height:38px;padding:6px 12px;font-size:13px}
.rg-ptx{margin:2px 0 0;font-size:12px;color:var(--muted,#d9d0f2)}
.rg-aide{margin-top:12px;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.06);display:flex;flex-wrap:wrap;gap:8px;align-items:center}.rg-aide p{margin:0;flex:1 1 260px;font-size:13px;color:var(--muted,#d9d0f2)}
.rg-etx{display:inline}.rg-eti{display:inline-flex;align-items:center;gap:3px;margin-right:4px;white-space:nowrap}.rg-eti .rg-ico{vertical-align:middle}
.rg-cherche{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0;padding:6px 10px;border-radius:12px;background:rgba(124,242,163,.14);border:1px solid #7cf2a3;font-size:13px}.rg-cherche .btn{min-height:34px;padding:4px 10px;font-size:12px;margin-left:auto}
.rg-has{position:relative}.rg-pt{position:absolute;top:-6px;right:-6px;width:20px;height:20px;border-radius:50%;background:#ff5b6e;color:#fff;font:900 13px/20px Inter,system-ui,sans-serif;text-align:center;box-shadow:0 0 0 2px rgba(14,10,28,.9);pointer-events:none;animation:rgpouls 1.4s ease-in-out infinite}
.rg-mini{display:inline-flex;align-items:center;gap:1px;margin-left:4px;vertical-align:middle}.rg-mini b{color:#ff5b6e;font-weight:900;font-size:13px}
.rg-bti{flex:none;display:grid;place-items:center}
.rg-u{font-size:.62em;font-style:normal;font-weight:700;opacity:.85}
.rg-btp{align-items:center}.rg-btp .btn{margin-left:auto;min-height:36px;padding:5px 12px;font-size:13px}
.rg-ov{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:12px;background:rgba(6,4,16,.72)}
.rg-box{width:min(440px,100%);max-height:calc(var(--zh,100vh) - 24px);overflow:auto;display:grid;justify-items:center;gap:6px;text-align:center;padding:16px 18px;border-radius:18px;background:rgba(40,26,80,.97);border:3px solid #ffd166;box-shadow:0 0 40px rgba(255,209,102,.4);animation:rgin .35s cubic-bezier(.2,1.4,.4,1) both}
.rg-box .por{width:64px;height:64px}.rg-box small{font-size:11px;font-weight:900;text-transform:uppercase;letter-spacing:.06em;color:#ffd166}.rg-box>b{font:400 26px/1.1 Anton,Impact,sans-serif;color:#fff6ec}
.rg-box p{margin:0;font-size:14px;line-height:1.4}.rg-box .rg-bx{color:#bfefff}.rg-box .rowb{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:4px}
@keyframes rgin{from{opacity:0;transform:scale(.85)}}
@keyframes rgpouls{50%{transform:scale(1.15)}}
html.short .rg-wrap{padding:4px 8px 20px}html.short .rg-lead{font-size:12.5px;margin:2px 0 6px}
html.short .rg-bar{flex-wrap:nowrap;gap:6px}html.short .rg-q{flex:0 0 200px;min-height:40px;font-size:14px}
html.short .rg-chips{flex:1 1 auto;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}html.short .rg-chips .chip{flex:none;min-height:40px;font-size:13px}
html.short .rg-res{margin:2px 0 6px;font-size:12px}
html.short .rg-rh{min-height:44px;gap:8px;padding:4px 8px}html.short .rg-rt b{font-size:14px}html.short .rg-rt small{font-size:11px}
html.short .rg-rn{min-width:48px}html.short .rg-rn b{font-size:15px}
html.short .rg-box{padding:10px 14px;gap:4px}html.short .rg-box>b{font-size:21px}html.short .rg-box p{font-size:12.5px}html.short .rg-box .por{width:46px;height:46px}
.rg-ings{display:flex;flex-wrap:wrap;gap:3px;justify-content:center;margin:2px 0}.rg-ing{display:inline-flex;align-items:center;gap:2px;font-size:10.5px;padding:1px 4px;border-radius:6px;background:rgba(255,255,255,.07);color:#d9d0f2}.rg-ing.ok{background:rgba(95,191,78,.22);color:#b7f36b}.rg-ing b{font-weight:800}
@media (max-width:560px){.rg-rh{grid-template-columns:auto minmax(0,1fr) auto auto auto}.rg-who{display:none}}
@media (prefers-reduced-motion:reduce){.rg-pt,.rg-box{animation:none}}
`;
  function css() { if (!document.getElementById('rg-css')) { const s = document.createElement('style'); s.id = 'rg-css'; s.textContent = CSS; document.head.appendChild(s) } }

  function init(ev) { EV = ev; css() }
  window.Rangs = {
    init, sv, ouvert, famille, elem, recette, recette6, coffreLoot, bonus, ajoute, gain, etapeTxt, ou, surs, manque, besoin, pret, bloc, vue, x, apres,
    ico, ecusson, butinItems, lt,
    modtx: () => { try { return J('MODTX') } catch (e) { return null } },
    PIECES, MP, OR, NIVMIN, GAIN, TILT, COM
  };
})();
