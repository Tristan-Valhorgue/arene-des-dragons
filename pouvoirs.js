/* Arène des Dragons — pouvoirs hors du commun (window.Pouvoirs).
   Fracture, coup fatal (et Marque), Relève (résurrection), Mutisme, Glas, Larcin, Miroir, Sursis, Permutation,
   Chaîne d'âmes, Don de braise. Branché par essais/patch_pouvoirs.py ; sans ce fichier, le jeu marche comme avant.
   Lisible : graphisme/pouvoirs.json. Tous les chiffres sont dans CH ci-dessous.
   Arène en ligne : aucun Math.random ici (le hasard passe par B.rnd(), celui du combat), aucun choix du joueur
   (la Relève prend toujours l'allié tombé le plus fort), rien ne dépend de la sauvegarde. */
(function () {
  'use strict';
  let B = null;

  /* ---------- chiffres ---------- */
  const CH = {
    fract: 2,        // tours sans jouer
    soude: 3,        // tours d'immunité (Fracture et ÉTOURDI) après une Fracture
    fractBoss: -50,  // boss : jauge perdue à la place
    fauche: .25,     // seuil par défaut du coup fatal (part des PV max)
    marque: .5,      // seuil du coup fatal sur une cible MARQUÉE
    faucheBoss: .10, // boss : part des PV max retirée à la place
    glasBoss: .20,   // boss : part des PV max perdue quand le glas sonne
    miroir: .25,     // part des dégâts renvoyée
    chaine: .30,     // part des dégâts partagée entre enchaînés
    permBoss: .08,   // boss : PV volés à la place de l'échange
    sursis: 1,       // nombre de fois où un Sursis peut retenir un même dragon dans un combat (sans limite, un Corail seul à 1 PV ne tombait jamais)
    sursisMax: 12,   // tours de combat pendant lesquels l'effet peut encore retenir après son premier sauvetage (un dragon sans cesse ralenti ne joue jamais, donc son Sursis ne s'usait jamais)
    donPv: .20, donEn: 50   // Don de braise : PV donnés, énergie reçue par l'allié le plus fort
  };

  /* ---------- nouveaux effets (ajoutés à la table EFF du jeu) ---------- */
  const EFX = {
    fract: { l: 'FRACTURE', buff: 0, d: 'Ne peut plus jouer' },
    muet: { l: 'MUET', buff: 0, d: 'Seulement l’attaque de base (compétence et ultime bloquées)' },
    glas: { l: 'GLAS', buff: 0, d: 'Tombe quand le compte arrive à zéro, sauf si on retire ce malus' },
    marque: { l: 'MARQUÉ', buff: 0, d: 'Un coup fatal l’achève dès 50% de PV' },
    chaine: { l: 'CHAÎNE', buff: 0, d: 'Partage 30% des coups reçus avec les autres enchaînés' },
    miroir: { l: 'MIROIR', buff: 1, d: 'Renvoie 25% des dégâts reçus' },
    sursis: { l: 'SURSIS', buff: 1, d: 'Ne peut pas tomber sous 1 PV. Sert une seule fois par combat' }
  };

  /* ---------- lexique (fiche du dragon, règles) ---------- */
  const MECA = {
    fract: ['Fracture', 'la cible ne joue plus pendant 2 tours ; ensuite elle est RESSOUDÉE 3 tours (ni Fracture ni ÉTOURDI). Un boss résiste : il perd 50% de jauge et prend DÉF−.'],
    fauche: ['Coup fatal', 'achève d’un coup une cible tombée sous le seuil indiqué (50% si elle est MARQUÉE). Contre un boss : 10% de ses PV max en plus à la place.'],
    marque: ['Marque', 'MARQUÉ : un coup fatal peut achever la cible dès 50% de PV.'],
    releve: ['Relève', 'ramène l’allié tombé le plus fort avec une partie de ses PV, sans bonus ni énergie. Une seule fois par combat et par équipe (renaissance comprise).'],
    muet: ['Mutisme', 'MUET : seulement l’attaque de base. Un boss n’est jamais muet plus d’un tour.'],
    glas: ['Glas', 'la cible tombe à la fin de son 3e tour si personne ne lui retire ce malus. Ne se cumule pas. Contre un boss : 20% de ses PV max à la place.'],
    larcin: ['Larcin', 'vole tous les bonus de la cible et les garde.'],
    miroir: ['Miroir', 'MIROIR : renvoie 25% des dégâts reçus à l’attaquant.'],
    sursis: ['Sursis', 'SURSIS : ne peut pas tomber sous 1 PV tant que dure l’effet. Une fois qu’il a retenu un dragon, ce dragon ne peut plus en recevoir jusqu’à la fin du combat, et l’effet s’arrête au plus tard 12 tours de combat après.'],
    permute: ['Permutation', 'échange ses PV (en %) avec ceux de la cible, seulement si c’est à son avantage. Contre un boss : vole 8% de ses PV max.'],
    chaine: ['Chaîne d’âmes', 'quand un adversaire enchaîné est frappé, les autres enchaînés perdent 30% de ces dégâts.'],
    don: ['Don de braise', 'le lanceur donne 20% de ses PV max : l’allié le plus fort gagne 50 d’énergie et ATQ+ (2 tours).']
  };

  /* ---------- outils ---------- */
  const G = () => B.G;
  const isBoss = u => !!(u.boss || u.giant);
  const N = u => B.N(u);
  const son = (n, o) => { try { if (B.V) B.sfx(n, o) } catch (e) { } };
  const get = (u, k) => u.eff.find(e => e.k === k);

  /* ---------- les mécaniques ---------- */
  const P = {
    fracture(u, t, n) {
      if (!t || t.dead) return false;
      if (isBoss(t)) { B.tm(t, CH.fractBoss); B.addEff(t, 'defDown', 2); B.pop(t, 'RÉSISTE À LA FRACTURE', 'info'); B.log(`${N(t)} résiste à la Fracture : jauge −50% et DÉF−.`); return false }
      if (t.pvSoude > 0) { B.pop(t, 'RESSOUDÉ : IMMUNISÉ', 'info'); return false }
      B.addEff(t, 'fract', n || CH.fract); son('crit');
      B.log(`${N(t)} est fracturé : il ne peut plus jouer (${n || CH.fract} tours).`); return true;
    },
    marque(t, n) { if (t && !t.dead) B.addEff(t, 'marque', n || 2) },
    fauche(u, t, s) {
      if (!t || t.dead || !u || u.dead) return false;
      let seuil = (s || CH.fauche) + (u.cx && u.cx.fau || 0);
      if (B.has(t, 'marque')) seuil = Math.max(seuil, CH.marque);
      if (t.hp > t.max * seuil) return false;
      son('swipe');
      if (isBoss(t)) { B.pop(t, 'COUP FATAL RÉDUIT', 'crit'); B.log(`Coup fatal sur ${N(t)} : un boss ne tombe pas d’un coup.`); B.dmg(t, Math.round(t.max * CH.faucheBoss), true, 'coup fatal'); return t.dead }
      B.pop(t, 'COUP FATAL', 'crit'); B.log(`${N(u)} porte le coup fatal à ${N(t)} !`);
      t.sh = 0; B.dmg(t, Math.max(1, Math.ceil(t.hp)), true, 'coup fatal'); return t.dead;
    },
    releve(u, part) {
      const g = G(), R = (g.cp && g.cp.ren) || (g.pvRel = g.pvRel || {});
      if (R[u.team]) return false;
      const morts = g.units.filter(x => x.team === u.team && x.dead && x !== u);
      if (!morts.length) return false;
      const x = morts.slice().sort((a, b) => b.atk - a.atk || g.units.indexOf(a) - g.units.indexOf(b))[0];
      R[u.team] = 1;
      x.dead = false; x.hp = Math.max(1, Math.round(x.max * part)); x.eff = []; x.sh = 0; x.tm = 0; x.en = 0; x.cd = 0; x.cpSeve = 0; x.pvSoude = 0;
      try { B.refait(x) } catch (e) { console.error('releve', e) }
      B.pop(x, 'RELÈVE', 'heal'); son('lvl'); B.log(`${N(u)} relève ${N(x)} (${Math.round(part * 100)}% de ses PV).`); return true;
    },
    muet(t, n) { if (!t || t.dead) return; B.addEff(t, 'muet', isBoss(t) ? 1 : n || 2); const e = get(t, 'muet'); if (e && isBoss(t)) e.n = 1; son('debuff') },
    glas(u, t) {
      if (!t || t.dead) return false;
      if (B.has(t, 'glas')) { B.pop(t, 'GLAS DÉJÀ POSÉ', 'info'); return false }
      B.addEff(t, 'glas', 3); son('debuff'); B.log(`Le glas sonne pour ${N(t)} : il tombera dans 3 tours si on ne le retire pas.`); return true;
    },
    larcin(u, t) {
      if (!t || t.dead || u.dead) return false;
      const bs = (t.eff || []).filter(e => B.EFF[e.k] && B.EFF[e.k].buff); if (!bs.length) return false;
      t.eff = (t.eff || []).filter(e => !B.EFF[e.k] || !B.EFF[e.k].buff);
      let pris = 0; bs.forEach(b => { if (refuse(u, b.k)) return; pris++; const e = get(u, b.k); if (e) e.n = Math.max(e.n, b.n); else u.eff.push({ k: b.k, n: b.n, fresh: true }) });
      B.pop(t, 'BONUS VOLÉS', 'debuff'); if (pris) B.pop(u, 'LARCIN', 'buff'); son('coin');
      B.log(`${N(u)} vole ${bs.length} bonus à ${N(t)}.`); return true;
    },
    permute(u, t) {
      if (!t || t.dead || u.dead) return false;
      if (isBoss(t)) { const v = Math.round(t.max * CH.permBoss); B.dmg(t, v, false, 'permutation'); B.heal(u, v / u.max); return false }
      const ru = u.hp / u.max, rt = t.hp / t.max; if (ru >= rt) return false;
      u.hp = Math.max(1, Math.round(rt * u.max)); t.hp = Math.max(1, Math.round(ru * t.max));
      B.pop(u, 'PERMUTATION', 'heal'); B.pop(t, 'PERMUTATION', 'debuff'); son('swipe');
      B.log(`${N(u)} échange ses PV avec ${N(t)} (${Math.round(ru * 100)}% ↔ ${Math.round(rt * 100)}%).`); return true;
    },
    don(u) {
      if (u.dead) return;
      const a = B.allies(u).filter(x => x !== u && !x.dead).sort((x, y) => y.atk - x.atk)[0]; if (!a) return;
      const c = Math.min(Math.round(u.max * CH.donPv), Math.max(0, Math.ceil(u.hp) - 1)); if (c > 0) { u.hp -= c; B.pop(u, '−' + c + ' (don)', 'dmg') }
      B.en(a, CH.donEn); B.addEff(a, 'offUp', 2); son('heal'); B.log(`${N(u)} donne ${c} PV : ${N(a)} gagne ${CH.donEn} d’énergie et ATQ+.`);
    },
    chaine(t, n) { if (t && !t.dead) B.addEff(t, 'chaine', n || 2) }
  };

  /* ---------- compétences modifiées ----------
     w : la compétence d'origine est jouée puis l'ajout (texte + effet) ; sinon r remplace tout (d + f).
     tag : ce que l'ordinateur doit savoir pour bien s'en servir. */
  const top = (u, l) => l.slice().sort((a, b) => b.atk - a.atk)[0];
  const POUV = {
    scorie: { special: { tag: 'marque', d: '110% de dégâts, BRÛLURE et MARQUÉ (2 tours).', f: (u, t, f0) => { f0(u, t); P.marque(t, 2) } } },
    ignis: { ult: { tag: 'releve', d: '170% de dégâts à tous les adversaires. Relève l’allié tombé le plus fort avec 40% de ses PV (une fois par combat pour l’équipe) ; sinon se soigne de 30%.',
      f: u => { B.foes(u).forEach(x => B.hit(u, x, 1.7)); if (!P.releve(u, .4)) B.heal(u, .3) } } },
    kaldera: { ult: { tag: 'fract', w: ' FRACTURE l’adversaire à la plus forte attaque (2 tours).', f: u => { const f = top(u, B.foes(u)); if (f) P.fracture(u, f, 2) } } },
    ignivar: { special: { tag: 'don', w: ' Puis Ignivar donne 20% de ses PV : l’allié le plus fort gagne 50 d’énergie et ATQ+.', f: u => P.don(u) } },
    pyrrhos: { ult: { tag: 'fauche', w: ' Coup fatal : achève la cible sous 30% de PV (50% si MARQUÉE).', f: (u, t) => P.fauche(u, t, .30) } },
    givrelame: { ult: { tag: 'fract', d: '140% de dégâts à tous, 25% de chance de FRACTURE chacun (2 tours).',
      f: u => B.foes(u).forEach(t => { if (B.hit(u, t, 1.4).ok && B.rnd() < .25) P.fracture(u, t, 2) }) } },
    corail: { ult: { tag: 'sursis', w: ' Tous les alliés gagnent SURSIS (1 tour).', f: u => B.allies(u).forEach(a => B.addEff(a, 'sursis', 1)) } },
    leviathan: { ult: { tag: 'muet', w: ' Tous deviennent MUETS (1 tour).', f: u => B.foes(u).forEach(t => P.muet(t, 1)) } },
    thalassa: { special: { tag: 'miroir', w: ' Gagne MIROIR (2 tours).', f: u => B.addEff(u, 'miroir', 2) } },
    nerys: { special: { tag: 'fract', d: '130% de dégâts et FRACTURE (2 tours).', f: (u, t) => { if (B.hit(u, t, 1.3).ok) P.fracture(u, t, 2) } } },
    ronce: { ult: { tag: 'chaine', w: ' Les adversaires sont ENCHAÎNÉS (2 tours) : 30% des coups reçus par l’un frappent les autres.', f: u => B.foes(u).forEach(t => P.chaine(t, 2)) } },
    sequoia: { special: { tag: 'miroir', w: ' Gagne aussi MIROIR (1 tour).', f: u => B.addEff(u, 'miroir', 1) } },
    sylvaris: { ult: { tag: 'fauche', w: ' Coup fatal : achève la cible sous 25% de PV (50% si MARQUÉE).', f: (u, t) => P.fauche(u, t, .25) } },
    lueur: { special: { tag: 'muet', d: '100% de dégâts, ATQ− (2 tours) et MUET (1 tour).', f: (u, t) => { if (B.hit(u, t, 1).ok) { B.addEff(t, 'offDown', 2); P.muet(t, 1) } } } },
    prisme: { ult: { tag: 'miroir', w: ' Gagne MIROIR (2 tours).', f: u => B.addEff(u, 'miroir', 2) } },
    celeste: { ult: { tag: 'releve', w: ' Relève l’allié tombé le plus fort avec 50% de ses PV (une fois par combat pour l’équipe).', f: u => P.releve(u, .5) } },
    solarion: { special: { tag: 'sursis', w: ' Gagne SURSIS (1 tour).', f: u => B.addEff(u, 'sursis', 1) } },
    astrae: { ult: { tag: 'releve', w: ' Relève l’allié tombé le plus fort avec 30% de ses PV (une fois par combat pour l’équipe).', f: u => P.releve(u, .3) } },
    suie: { ult: { tag: 'fauche', w: ' Coup fatal : achève la cible sous 25% de PV (50% si MARQUÉE).', f: (u, t) => P.fauche(u, t, .25) } },
    ossuaire: { special: { tag: 'fauche', d: '190% de dégâts. Coup fatal : achève la cible sous 25% de PV (50% si MARQUÉE). Si la cible tombe, rejoue immédiatement.',
      f: (u, t) => { B.hit(u, t, 1.9); if (!t.dead) P.fauche(u, t, .25); if (t.dead && !u.dead) { B.tm(u, 100); B.log(`${N(u)} rejoue !`) } } } },
    erebe: { special: { tag: 'miroir', w: ' Gagne aussi MIROIR (2 tours).', f: u => B.addEff(u, 'miroir', 2) } },
    nihil: { special: { tag: 'fract', d: 'Retire les buffs de la cible, 170% de dégâts et FRACTURE (2 tours).', f: (u, t) => { B.dispel(t); if (B.hit(u, t, 1.7).ok) P.fracture(u, t, 2) } } },
    noxar: { special: { tag: 'permute', pre: 1, w: ' D’abord, si Noxar a moins de PV (en %) que la cible, il échange leurs PV.', f: (u, t) => P.permute(u, t) } },
    miasme: { special: { tag: 'larcin', d: 'Vole tous les bonus de la cible, retire sa Protection, 110% de dégâts et POISON (2 tours).',
      f: (u, t) => { P.larcin(u, t); t.sh = 0; if (B.hit(u, t, 1.1).ok) B.addEff(t, 'scandal', 2) } } },
    nocturne: { ult: { tag: 'marque', w: ' Tous sont MARQUÉS (2 tours).', f: u => B.foes(u).forEach(t => P.marque(t, 2)) } },
    umbrielle: { ult: { tag: 'sursis', w: ' Tous les alliés gagnent SURSIS (1 tour).', f: u => B.allies(u).forEach(a => B.addEff(a, 'sursis', 1)) } }
  };
  /* mécaniques montrées dans le lexique de chaque fiche (en plus des tags) */
  const LEX = { pyrrhos: ['marque'], sylvaris: ['marque'], suie: ['marque'], ossuaire: ['marque'], nocturne: ['fauche'], scorie: ['fauche'], kaldera: [], nerys: [], nihil: [] };

  /* ---------- rôles (archétypes) : chaque dragon a un rôle net, des chiffres qui suivent et un passif visible ----------
     st : multiplicateurs de PV et d'ATQ, ajouts de DÉF et de VIT (puissance totale à peu près gardée : PV × ATQ ≈ 1). */
  const ROLES = {
    rempart: { n: 'Rempart', c: '#7cc4ff', d: 'Énormément de PV. Un tour sur deux, prend à sa place le coup visé sur un allié affaibli (sous 40 % de PV).', st: { hp: 1.35, atk: .78, def: 12, spd: 0 } },
    furtif: { n: 'Furtif', c: '#c9a6ff', d: 'Peu de PV, 25 % d’esquive, frappe fort. Après une esquive, son coup suivant est un critique assuré.', st: { hp: .8, atk: 1.2, def: -4, spd: 6 } },
    chargeur: { n: 'Chargeur', c: '#ff9a5a', d: 'Gagne une charge à chacun de ses tours et à chaque coup reçu (5 au plus). Son ultime fait +12 % de dégâts par charge, puis la charge repart à zéro.', st: { hp: 1.05, atk: .95, def: 0, spd: -4 } },
    soigneur: { n: 'Soigneur', c: '#7cf2a3', d: 'Ses soins et protections sont 25 % plus forts. Quand un allié passe sous 30 % de PV, il accourt : +30 % de jauge.', st: { hp: 1.1, atk: .85, def: 5, spd: 0 } },
    entraveur: { n: 'Entraveur', c: '#ffd166', d: 'Ses malus (ATQ−, DÉF−, poison, brûlure, marque, chaîne) durent un tour de plus.', st: { hp: 1, atk: 1, def: 0, spd: 4 } },
    frappeur: { n: 'Frappeur', c: '#ff6a6a', d: '+20 % de dégâts contre les cibles qui ont encore plus de 70 % de PV : il ouvre le combat.', st: { hp: .9, atk: 1.12, def: 0, spd: 0 } }
  };
  const ROLE = {
    brasero: 'frappeur', ronce: 'frappeur', prisme: 'frappeur', astrae: 'frappeur', pyrrhos: 'frappeur', ignivar: 'frappeur',
    givrelame: 'entraveur', maelstrom: 'entraveur', miasme: 'entraveur', leviathan: 'entraveur', mycelia: 'entraveur', nocturne: 'entraveur', nerys: 'entraveur', sylvaris: 'entraveur',
    rocaille: 'rempart', pyroclaste: 'rempart', corail: 'rempart', sequoia: 'rempart', thalassa: 'rempart', solarion: 'rempart', orfeo: 'rempart', erebe: 'rempart',
    sylve: 'soigneur', celeste: 'soigneur', bruine: 'soigneur', gaia: 'soigneur', aurore: 'soigneur', yggra: 'soigneur', umbrielle: 'soigneur',
    fulgur: 'furtif', scorie: 'furtif', lueur: 'furtif', suie: 'furtif', aurea: 'furtif', noxar: 'furtif',
    ossuaire: 'chargeur', ignis: 'chargeur', kaldera: 'chargeur', abysse: 'chargeur', nihil: 'chargeur',
    /* 12/12 : les dix des coffres */ fumerolle: 'frappeur', lierre: 'frappeur', calcine: 'chargeur', simulacre: 'chargeur',
    remous: 'entraveur', hantise: 'entraveur', thalweg: 'rempart', bouture: 'rempart', clairon: 'furtif', gnomon: 'soigneur'
  };
  const RC = { esquive: .25, chMax: 5, chPar: .12, soin: 1.25, accourt: 30, frappe: 1.2, frappeSeuil: .7 };
  const roleOf = u => !u || u.pvOff || u.pvSansRole ? null : ROLE[u.tpl.id] || null;
  const ENTRAVE = { offDown: 1, defDown: 1, scandal: 1, burn: 1, marque: 1, chaine: 1 };
  /* avant chaque coup : le rempart intercepte (attaques sur une seule cible seulement) */
  function intercepte(u, t) {
    const g = G(); if (!g || g.pvTy !== 'enemy' || !u || u.team === t.team || g.jas || t.hp >= t.max * .4 || roleOf(t) === 'rempart') return t;
    const r = g.units.find(x => x.team === t.team && !x.dead && x !== t && roleOf(x) === 'rempart' && !x.pvGarde && !B.has(x, 'fract') && !B.has(x, 'stun'));
    if (!r) return t;
    r.pvGarde = 2; B.pop(r, 'PROTÈGE ' + t.tpl.name.toUpperCase(), 'buff'); son('buff'); B.log(`${N(r)} s’interpose et protège ${N(t)}.`);
    return r;
  }
  function esquive(t) { if (roleOf(t) === 'furtif' && !t.dead) { t.pvCrit = 1; B.pop(t, 'ESQUIVE ! CRITIQUE ASSURÉ', 'buff') } }
  const critAssure = u => !!(u && u.pvCrit && roleOf(u) === 'furtif');
  function soin(t, p) { const g = G(), a = g && g.active; return a && a.team === t.team && roleOf(a) === 'soigneur' ? p * RC.soin : p }
  function duree(t, k, n) { const g = G(), a = g && g.active; return a && a.team !== t.team && ENTRAVE[k] && roleOf(a) === 'entraveur' ? n + 1 : n }
  function charge(u, n) { if (roleOf(u) !== 'chargeur' || u.dead) return; const v = Math.min(RC.chMax, (u.pvCh || 0) + n); if (v !== (u.pvCh || 0)) { u.pvCh = v; B.pop(u, `CHARGE ${v}/${RC.chMax}`, 'info') } }
  /* multiplicateur de dégâts lié au rôle (appelé par Camps.mul) */
  function mul(u, t) {
    let m = 1; const r = roleOf(u), g = G();
    if (r === 'chargeur' && g && g.inUlt && u.pvUltCh) m *= 1 + RC.chPar * u.pvUltCh;
    if (r === 'frappeur' && t.hp >= t.max * RC.frappeSeuil) m *= RC.frappe;
    return m;
  }
  function roleTxt(id) { const r = ROLES[ROLE[id]]; return r ? r : null }
  function roleHtml(c) { const r = roleTxt(c.id); return r ? `<div class="pvr" style="--r:${r.c}"><b>Rôle : ${r.n}</b><small>${r.d}</small></div>` : '' }
  function roleMini(id) { const r = roleTxt(id); return r ? `<i class="pvrm" style="--r:${r.c}">${r.n}</i>` : '' }

  /* ---------- crochets du moteur ---------- */
  /* début de tour : vrai = le dragon passe son tour (Fracture) */
  function saute(u) {
    if (u.pvGarde > 0) u.pvGarde--; charge(u, 1);
    const e = get(u, 'fract'); if (!e) return false;
    u.eff = u.eff.filter(x => x.k !== 'stun');
    B.pop(u, 'FRACTURÉ', 'debuff'); B.log(`${N(u)} est fracturé et ne peut pas jouer.`);
    if (e.n <= 1) { u.pvSoude = CH.soude; u.pvSoudeF = 1 }
    return true;
  }
  /* fin de tour (avant le décompte des effets) : Glas, RESSOUDÉ */
  function fin(u) {
    const g = G(); if (g) g.pvTy = null;
    if (u.pvUltCh) { B.log(`${N(u)} libère ${u.pvUltCh} charge${u.pvUltCh > 1 ? 's' : ''}.`); u.pvUltCh = 0; u.pvCh = 0 }
    if (u.dead) return;
    if (u.pvSoude > 0) { if (u.pvSoudeF) u.pvSoudeF = 0; else u.pvSoude-- }
    const e = get(u, 'glas');
    if (e && !e.fresh && e.n <= 1) {
      u.eff = u.eff.filter(x => x !== e); son('death');
      if (isBoss(u)) { B.pop(u, 'GLAS', 'crit'); B.log(`Le glas sonne : ${N(u)} résiste mais perd 20% de ses PV.`); B.dmg(u, Math.round(u.max * CH.glasBoss), false, 'glas'); return }
      B.pop(u, 'LE GLAS SONNE', 'crit'); B.log(`Le glas sonne : ${N(u)} tombe.`); u.sh = 0; B.dmg(u, Math.max(1, Math.ceil(u.hp)), false, 'glas');
    }
  }
  /* appelé par die() : vrai = sauvé */
  function sauve(t) {
    const e = get(t, 'sursis'); if (!e) return false;
    const g = G(), tour = g ? g.turn | 0 : 0;
    if (!e.v) { e.v = 1; e.vt = tour; t.pvSur = (t.pvSur | 0) + 1 }   // un même effet peut retenir plusieurs coups : il ne compte qu’une fois
    else if (tour - (e.vt | 0) > CH.sursisMax) { t.eff = t.eff.filter(x => x !== e); return false }
    t.hp = 1; B.pop(t, 'SURSIS', 'heal'); B.log(`${N(t)} tient bon grâce au Sursis.`); son('heal'); return true;
  }
  /* appelé par addEff() et par Larcin : vrai = ce dragon a déjà été retenu par un Sursis, il n’en reçoit plus (l’effet en cours finit normalement) */
  function refuse(t, k) {
    if (k !== 'sursis') return false;
    if ((t.pvSur | 0) >= CH.sursis) { B.pop(t, 'SURSIS DÉJÀ UTILISÉ', 'info'); return true }
    const e = get(t, k); if (e) e.v = 0; return false;
  }
  /* après un coup porté : Miroir, Chaîne */
  function apres(u, t, dealt) {
    const g = G(); if (!g || !u || !t) return;
    if (u.pvCrit) u.pvCrit = 0;
    if (u.team !== t.team && !t.dead) {
      charge(t, 1);
      if (t.hp < t.max * .3 && !t.pvAcc) { const s = B.allies(t).find(a => a !== t && roleOf(a) === 'soigneur'); if (s) { t.pvAcc = 1; B.tm(s, RC.accourt, 1); B.pop(s, 'ACCOURT VERS ' + t.tpl.name.toUpperCase(), 'heal') } }
    }
    if (dealt <= 0 || u.team === t.team || g.pvRic) return;
    g.pvRic = 1;
    try {
      if (B.has(t, 'miroir') && !u.dead) { const v = Math.max(1, Math.round(dealt * CH.miroir)); B.pop(t, 'MIROIR', 'buff'); son('hit'); B.dmg(u, v, false, 'miroir', t) }
      if (B.has(t, 'chaine')) g.units.forEach(o => { if (o !== t && !o.dead && o.team === t.team && B.has(o, 'chaine')) B.dmg(o, Math.max(1, Math.round(dealt * CH.chaine)), false, 'chaîne', u) });
    } finally { g.pvRic = 0 }
  }
  /* compétence bloquée par MUET */
  const bloque = (u, k) => !!u && k !== 'basic' && B.has(u, 'muet');
  /* au début de use() : une action bloquée devient une attaque de base (même résultat sur les deux appareils) */
  function garde(u, k, t) {
    const g = G();
    if (u && bloque(u, k)) { const v = B.targets(u, 'basic'); k = 'basic'; t = t && v.includes(t) ? t : v.slice().sort((a, b) => a.hp / a.max - b.hp / b.max)[0] || t }
    if (g && u && u.tpl && u.tpl[k]) { g.pvTy = u.tpl[k].t; if (k === 'ult' && roleOf(u) === 'chargeur' && u.pvCh) { u.pvUltCh = u.pvCh; B.pop(u, `CHARGE ${u.pvCh}/${RC.chMax} LIBÉRÉE`, 'crit') } }
    return [k, t];
  }
  /* RESSOUDÉ (pas un effet : ni volé ni retiré) */
  function pastilles(u) {
    const r = roleOf(u), R0 = r && ROLES[r];
    return (R0 ? `<span class="ef k-role" style="--r:${R0.c}" title="${R0.d}">${R0.n.toUpperCase()}${r === 'chargeur' ? ` ${u.pvCh || 0}/${RC.chMax}` : ''}</span>` : '')
      + (u.pvSoude > 0 ? `<span class="ef buff k-soude" title="Immunisé contre FRACTURE et ÉTOURDI">RESSOUDÉ ${u.pvSoude}</span>` : '');
  }

  /* ---------- l'ordinateur ---------- */
  const tagOf = (u, k) => { const p = POUV[u.tpl.id]; return p && p[k] && !u.pvOff ? p[k].tag : null };
  const NETTOIE = /retire (tous )?(leurs |les |un )?débuffs?/i;
  function ia(u, k, t) {
    const g = G(); if (!g || u.pvOff) return [k, t];
    const pret = x => x === 'ult' ? u.en >= 100 : x === 'special' ? u.cd === 0 : true;
    const ok = x => pret(x) && !bloque(u, x);
    const al = B.allies(u);
    /* 1. Relève : un allié est tombé et l'équipe n'a pas encore relevé */
    const R = (g.cp && g.cp.ren) || g.pvRel || {};
    if (!R[u.team] && g.units.some(x => x.team === u.team && x.dead)) for (const x of ['ult', 'special']) if (tagOf(u, x) === 'releve' && ok(x)) return [x, u];
    /* 2. un allié sous GLAS (1 ou 2 tours) ou FRACTURE : nettoyer si possible */
    const enDanger = al.some(a => { const e = get(a, 'glas'); return (e && e.n <= 2) || B.has(a, 'fract') });
    if (enDanger) for (const x of ['special', 'ult']) if (ok(x) && NETTOIE.test(u.tpl[x].d) && /all|self/.test(u.tpl[x].t)) return [x, u];
    if (!ok(k)) { k = 'basic'; }
    /* chargeur : garde son ultime tant qu'il a moins de 3 charges (sauf pour achever une cible très basse) */
    if (k === 'ult' && roleOf(u) === 'chargeur' && (u.pvCh || 0) < 3 && !B.foes(u).some(x => x.hp < x.max * .2)) k = ok('special') ? 'special' : 'basic';
    const ty = u.tpl[k].t, tag = tagOf(u, k);
    if (ty !== 'enemy') return [k, ty === 'ally' ? t : u];
    const vs = B.targets(u, k); if (!vs.length) return [k, t];
    let best = vs.includes(t) ? t : vs[0];
    const sc = x => {
      let s = 0;
      if (tag === 'fauche') { const sl = Math.max(.25 + (u.cx && u.cx.fau || 0), B.has(x, 'marque') ? .5 : 0); s += x.hp <= x.max * (sl + .15) ? 3 : 0; s -= x.hp / x.max }
      else if (tag === 'fract') s += (x.pvSoude > 0 || B.has(x, 'fract') ? -3 : 0) + (x === t ? .5 : 0) + x.atk / 1000;
      else if (tag === 'glas') s += (B.has(x, 'glas') ? -3 : 0) + (x === t ? .5 : 0);
      else if (tag === 'muet') s += (B.has(x, 'muet') ? -1 : 0) + (x.en >= 70 ? .3 : 0) + (x === t ? .5 : 0);
      else if (tag === 'larcin') s += (x.eff || []).filter(e => B.EFF[e.k] && B.EFF[e.k].buff).length;
      else if (tag === 'permute') s += x.hp / x.max - u.hp / u.max;
      else return null;
      return s;
    };
    if (vs.length > 1 && tag && sc(vs[0]) !== null) best = vs.slice().sort((a, b) => sc(b) - sc(a) || vs.indexOf(a) - vs.indexOf(b))[0];
    /* éviter de frapper un MIROIR si une autre cible existe (attaques sur une cible) */
    if (B.has(best, 'miroir') && !(tag && sc(best) !== null)) { const o = vs.filter(x => !B.has(x, 'miroir')); if (o.length) best = o.slice().sort((a, b) => a.hp / a.max - b.hp / b.max)[0] }
    /* finir une cible qu'un coup fatal peut achever */
    if (!tag) { const f = vs.find(x => B.has(x, 'marque') && x.hp < x.max * .5); if (f) best = f }
    return [k, best];
  }

  /* ---------- affichage ---------- */
  function tags(id) { const p = POUV[id]; const l = p ? Object.values(p).map(a => a.tag) : []; (LEX[id] || []).forEach(x => l.push(x)); if (l.includes('fract')) l.push('fract'); return [...new Set(l)] }
  function fiche(c) {
    if (!c || c.npc) return '';
    const l = tags(c.id); if (!l.length) return '';
    return `<div class="pvf"><b>Pouvoirs hors du commun</b>${l.map(k => `<small><i>${MECA[k][0]}</i> : ${MECA[k][1]}</small>`).join('')}</div>`;
  }
  function regles() {
    return `<li><b>Pouvoirs hors du commun.</b> Fracture (la cible ne joue plus 2 tours, puis RESSOUDÉE), coup fatal (achève sous un seuil, plus haut si MARQUÉE), Relève (un allié tombé revient, une fois par combat et par équipe), MUET, GLAS (tombe dans 3 tours si on ne le retire pas), Larcin, MIROIR, SURSIS (ne peut pas tomber sous 1 PV ; ne retient un même dragon qu’une fois par combat), Permutation, Chaîne d’âmes, Don de braise. Les boss y résistent : ils subissent un effet réduit.</li>`;
  }
  const CSS = `.ef.k-fract{background:#6b2a12;border-color:#ff9a5a}.ef.k-glas{background:#2a1238;border-color:#c77dff}.ef.k-muet{background:#333a44}.ef.k-marque{background:#5a1020;border-color:#ff5a7a}.ef.k-chaine{background:#2f2a18}.ef.k-miroir{background:#1d4a5c;border-color:#9fe8ff}.ef.k-sursis{background:#4a3d10;border-color:#ffd166}.ef.k-soude{background:#3a3a3a;border-color:#cfc4b0}
.ef.k-role{background:rgba(0,0,0,.35);border:1px solid var(--r);color:var(--r);font-weight:800}
.ef.k-role{order:9}html.short .ef.k-role{font-size:8px;padding:0 2px;letter-spacing:-.2px}
.pvr{border-left:4px solid var(--r);border-radius:8px;padding:5px 9px;margin:6px 0;background:rgba(255,255,255,.05);display:grid;gap:2px;font-size:13px}.pvr b{color:var(--r)}.pvr small{font-size:12px;line-height:1.3}
.pvrm{display:block;font-style:normal;font-size:9px;font-weight:800;color:var(--r);line-height:1.1}
.pvf{border:1px solid rgba(255,122,64,.5);border-radius:10px;padding:6px 9px;margin:6px 0;background:rgba(255,122,64,.08);display:grid;gap:3px;font-size:13px}.pvf small{font-size:12px;line-height:1.3}.pvf i{font-style:normal;font-weight:800;color:#ffb37a}`;

  /* ---------- installation : avant Jauge.init (qui ajuste ensuite les dégâts des compétences à assist) ---------- */
  function init(b) {
    B = b;
    Object.keys(EFX).forEach(k => { if (!B.EFF[k]) B.EFF[k] = EFX[k] });
    /* chiffres par rôle (gardés une fois : c.pvSt) */
    for (const id in ROLE) {
      const c = B.byId(id), r = ROLES[ROLE[id]]; if (!c || c.npc || c.pvSt) continue;
      c.pvSt = { hp: c.hp, atk: c.atk, def: c.def, spd: c.spd, evade: c.evade };
      c.hp = Math.round(c.hp * r.st.hp); c.atk = Math.round(c.atk * r.st.atk); c.def = Math.max(10, c.def + r.st.def); c.spd = c.spd + r.st.spd;
      if (ROLE[id] === 'furtif') c.evade = RC.esquive;
    }
    for (const id in POUV) {
      const c = B.byId(id); if (!c) continue;
      for (const k in POUV[id]) {
        const a = c[k], p = POUV[id][k]; if (!a || a.pv) continue;
        const f0 = a.f;
        if (p.d) { const fr = p.f; a.f = function (u, t) { if (u.pvOff) return f0.apply(this, arguments); return fr(u, t, f0) }; a.d = p.d }
        else if (p.pre) { const fr = p.f; a.f = function (u, t) { if (!u.pvOff) fr(u, t); return f0.apply(this, arguments) }; a.d = a.d.replace(/\s*$/, '') + p.w }
        else { const fr = p.f; a.f = function (u, t) { const r = f0.apply(this, arguments); if (!u.pvOff) fr(u, t); return r }; a.d = a.d.replace(/\s*$/, '') + p.w }
        a.pv = 1;
      }
    }
    if (!document.getElementById('pvcss')) { const st = document.createElement('style'); st.id = 'pvcss'; st.textContent = CSS; document.head.appendChild(st) }
  }

  window.Pouvoirs = { init, saute, fin, sauve, refuse, apres, bloque, garde, pastilles, ia, fiche, regles, tags, P, CH, POUV, MECA, EFX,
    intercepte, esquive, critAssure, soin, duree, mul, roleOf, roleHtml, roleMini, ROLES, ROLE, RC };
})();
