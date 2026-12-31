/* Arène des Dragons : étage 30 du Donjon, « Les dix Seigneurs » (v336).
   Deux phases, sans gardiens : cinq Seigneurs ensemble, puis les cinq autres (le vrai Abysmalis est parmi eux).
   Ce fichier se pose par-dessus donjon_rework.js (window.DonjonBosses) et ne change QUE l'étage 30 : les autres étages passent tout droit.
   Entre les deux phases, c'est la règle ordinaire du jeu entre deux vagues (nextWave d'index.html) : chaque dragon debout récupère 15 % de ses PV,
   perd ses malus, garde ses bonus, son énergie et sa jauge ; les dragons tombés restent à terre.
   Chaque Seigneur garde ses trois attaques (fiches de donjon_rework.js) et a UNE capacité à lui, lancée à la fin de son tour. */
(function () {
  'use strict';
  const B = window.DonjonBosses; if (!B) return;
  let EV = null;
  const _ = c => EV(c);

  /* ==================== RÉGLAGES DE L'ÉTAGE 30 (tout est ici ; mesures dans essais/v336/dix/RAPPORT.md) ====================
     seigneurs, un par ligne :
       phase     1 ou 2
       pv, atq   PV et attaque réels du combat (pas des multiplicateurs) ; repère : un dragon au plafond a 27 000 à 120 000 PV et 2 300 à 7 400 d'attaque
       vit, def  vitesse et défense (def absente = celle de sa fiche). Vitesses basses exprès : c'est « elan » qui les fait jouer, après tes dragons
       taille    grandeur du modèle 3D (1 = un dragon ordinaire ; un boss seul est à 1,4, un géant à 2). Les plus petits se placent devant
       premiere  sa capacité part à la fin de son 1er, 2e… tour ; cadence = puis tous les combien de ses tours
       force     dégâts de la capacité, en multiple de son attaque (dégâts directs, la défense n'y change rien)
     restants  selon le nombre de Seigneurs encore debout, [elan, coup] :
                 elan = jauge de tour gagnée par CHAQUE Seigneur debout après le tour d'un de tes dragons ;
                        à cinq, ne pas dépasser 11 : à 12, des dragons lents tombent avant d'avoir joué une fois (mesuré) ;
                 coup = multiplicateur de leur attaque. Plus ils tombent, plus les survivants jouent vite et frappent fort : le combat reste tendu jusqu'au bout.
     recharge  au début d'une phase, attente (en tours) avant l'attaque spéciale de chacun, par place : sans cela les cinq frappent toute l'équipe d'entrée.
     plafonds  communs à tous les Seigneurs, pour que l'équipe ne soit jamais enfermée :
       retard    jauge de tour qu'un dragon peut perdre, au plus, entre deux de ses tours (tous les Seigneurs ensemble)
       etourdis  dragons étourdis en même temps, au plus ; immunite = tours joués avant qu'un même dragon puisse l'être de nouveau
       ripostes  dégâts de riposte (carapace, parade) qu'un dragon peut prendre pour une action, même s'il touche les cinq
       suite     tours de Seigneurs d'affilée, au plus : ensuite le dragon le plus avancé joue
       repit     l'inverse : tours de dragons d'affilée, au plus, avant qu'un Seigneur joue (une équipe qui vole la jauge ne les réduit pas au silence)
       ultime    après l'ultime d'un Seigneur, nombre de tours de dragons avant qu'un autre puisse lancer le sien
     fureur    si la phase traîne : après « apres » tours, l'attaque des Seigneurs monte de « par » à chaque tour (ton équipe, elle, gagne 3 % par tour après 60) */
  const DIX = {
    seigneurs: {
      dj_valkor:    { phase: 1, pv: 980000, atq: 11000, vit: 72, taille: 1.02, premiere: 1, cadence: 1, retourPv: .25 },
      dj_mycora:    { phase: 1, pv: 910000, atq: 10000, vit: 80, taille: 1.02, premiere: 2, cadence: 3, force: 2.2, cibles: 3 },
      dj_malefor:   { phase: 1, pv: 930000, atq: 11700, vit: 82, taille: 1.02, premiere: 2, cadence: 2, force: 1.8 },
      dj_glaciaris: { phase: 1, pv: 910000, atq: 9200, vit: 68, taille: 1.12, premiere: 1, cadence: 4, force: 1.5, bouclier: .10, retard: 8 },
      dj_thalassor: { phase: 1, pv: 950000, atq: 12600, vit: 76, taille: 1.12, premiere: 2, cadence: 3, force: 2.2, cibles: 3 },
      dj_nyxaroth:  { phase: 2, pv: 860000, atq: 13000, vit: 134, taille: 1.02, premiere: 1, cadence: 2, seuil: .6 },
      dj_chronovex: { phase: 2, pv: 840000, atq: 13000, vit: 130, taille: 1.02, premiere: 2, cadence: 3, retard: 12, elan: 10, soin: .03 },
      dj_vulkrag:   { phase: 2, pv: 910000, atq: 17500, vit: 116, taille: 1.02, premiere: 1, cadence: 3, cibles: 2 },
      dj_sylvanok:  { phase: 2, pv: 910000, atq: 11400, vit: 118, taille: 1.12, premiere: 2, cadence: 3, part: .2, cibles: 3, soin: .04 },
      dj_abysmalis: { phase: 2, pv: 1000000, atq: 4200, vit: 138, taille: 1.24, premiere: 2, cadence: 2, force: 3.2, cibles: 4, colere: { seuil: .4, cadence: 1, vit: 14 } }
    },
    restants: { 5: [11, 1.25], 4: [24, 1.13], 3: [27, 1.13], 2: [32, 1.17], 1: [38, 1.2] },
    recharge: [3, 2, 4, 3, 4],
    plafonds: { retard: 25, etourdis: 1, immunite: 3, ripostes: 1, suite: 4, repit: 4, ultime: 3 },
    fureur: { apres: 40, par: .05 }
  };

  /* ---------- noms et capacités (textes affichés) ---------- */
  const pc = v => Math.round(v * 100) + ' %';
  const SIG = {
    dj_valkor:    { nom: 'Valkor',     skin: 'necroRevive',   n: 'Relève des morts',     d: c => `Une seule fois : relève un Seigneur tombé avec ${pc(c.retourPv)} de ses PV.` },
    dj_glaciaris: { nom: 'Glaciaris',  skin: 'iceReflect',    n: 'Carapace de givre',    d: c => 'Se couvre d’une Protection : tant qu’elle tient, la frapper blesse et ralentit ton dragon.' },
    dj_mycora:    { nom: 'Mycora',     skin: 'sporeEggs',     n: 'Pluie de spores',      d: c => `Fait éclater le poison qui n’a pas été purifié avant son tour, puis empoisonne ${c.cibles} dragons.` },
    dj_malefor:   { nom: 'Maléfor',    skin: 'duelLock',      n: 'Duel d’Inquisition',   d: c => 'Défie ton dragon le plus fort : un autre dragon qui frappe Maléfor prend une parade.' },
    dj_thalassor: { nom: 'Thalassor',  skin: 'hydraTriple',   n: 'Morsures en série',    d: c => `Mord ${c.cibles} dragons différents.` },
    dj_vulkrag:   { nom: 'Vulkrag',    skin: 'lavaAura',      n: 'Sol brûlant',          d: c => `Brûle ${c.cibles} dragons ; jusqu’à son prochain tour, frapper Vulkrag brûle ton dragon.` },
    dj_chronovex: { nom: 'Chronovex',  skin: 'timeRewind',    n: 'Rembobinage',          d: c => `Retarde toute ton équipe (jauge −${c.retard} %) et avance la sienne.` },
    dj_nyxaroth:  { nom: 'Nyxaroth',   skin: 'mark',          n: 'Marque d’exécution',   d: c => `Marque ton dragon le plus faible. À son tour suivant, il lui arrache la moitié de ses PV, sauf s’il a une Protection ou au moins ${pc(c.seuil)} de ses PV.` },
    dj_sylvanok:  { nom: 'Sylvanok',   skin: 'rootLink',      n: 'Racines parasites',    d: c => `Prend ${pc(c.part)} de leurs PV à ${c.cibles} dragons, les empoisonne et se soigne.` },
    dj_abysmalis: { nom: 'Abysmalis',  skin: 'imperialBlades', n: 'Jugement des 4 Lames', d: c => `${c.cibles} lames qui traversent les Protections.${c.colere ? ` Sous ${pc(c.colere.seuil)} de ses PV, il les lance à chaque tour.` : ''}` }
  };
  const ETAGE = 30, PHASES = 2;
  const TITRES = ['Cinq Seigneurs d’abord', 'Les cinq autres Seigneurs'];
  const ids = p => Object.keys(DIX.seigneurs).filter(i => DIX.seigneurs[i].phase === p);
  const col = id => (B0.info(ORDRE.indexOf(id) + 1) || {}).col || '#ffd166';
  const ORDRE = B.FLOOR_BOSS.slice(0, 10);
  const liste = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1];
  const noms = p => ORDRE.filter(i => ids(p).includes(i)).map(i => SIG[i].nom);

  /* ---------- petits outils ---------- */
  const est = G => !!(G && G.kind === 'dj' && G.xd && G.xd.dix);          // ce combat est-il celui des dix Seigneurs ? (un ancien combat d'étage 30 ne l'est pas)
  const debout = G => G.units.filter(u => u.team === 1 && !u.dead);
  const equipe = G => G.units.filter(u => u.team === 0 && !u.dead);
  const a = (u, k) => (u.eff || []).some(e => e.k === k);
  const pop = (u, t, c) => { try { _('pop')(u, t, c || 'debuff'); } catch (e) { } };
  const dire = (h, c) => { try { _('log')(`<b style="color:${c || '#ffd166'}">${h}</b>`); } catch (e) { } };
  const son = n => { try { if (window.DonjonAudio) DonjonAudio.sfx(n); } catch (e) { } };
  const hasard = l => { const r = _('RND'), t = l.slice(); for (let i = t.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [t[i], t[j]] = [t[j], t[i]]; } return t; };
  /* Accroches pour la mise en scène (vides ici). Appelées sans attendre ; une erreur dedans ne casse jamais le combat.
     phase(G, n, unites) : les cinq Seigneurs de la phase n viennent d'être posés · capacite(G, u, cle, cibles) · chute(G, u, reste) · releve(G, valkor, u) · colere(G, u) */
  const scene = { phase: null, capacite: null, chute: null, releve: null, colere: null };
  const joue = (k, ...x) => { try { if (scene[k]) scene[k](...x); } catch (e) { console.warn('DonjonDix.scene.' + k, e); } };

  /* plafonds communs */
  function retarde(t, v) {
    if (!t || t.dead || v <= 0) return 0;
    const p = Math.min(v, DIX.plafonds.retard - (t._dxVol || 0));
    if (p <= 0) { pop(t, 'TEMPS TENU', 'info'); return 0; }
    const x = t.tm || 0; _('tm')(t, -p); const r = x - (t.tm || 0); t._dxVol = (t._dxVol || 0) + r; return r;
  }
  function etourdit(G, t) {
    if (!t || t.dead || t._dxGel > 0 || a(t, 'stun') || a(t, 'fract')) return false;
    if (equipe(G).filter(h => a(h, 'stun') || a(h, 'fract')).length >= DIX.plafonds.etourdis) return false;
    _('addEff')(t, 'stun', 1); if (!a(t, 'stun')) return false;
    t._dxGel = DIX.plafonds.immunite + 1; return true;                    // + 1 : le tour perdu compte
  }
  const defie = (G, x) => x.duel ? equipe(G).find(h => h.uid === x.duel) : null;   // le dragon défié par Maléfor, s'il est encore debout
  function blesse(G, t, v, src) { if (t && !t.dead && v > 0) _('dmg')(t, Math.round(v), false, src); }

  /* ---------- fiches de combat : mêmes attaques, sans ce qui dépassait à cinq ---------- */
  function fiche(u, c) {
    const id = u.tpl.id, s = SIG[id], T = u.tpl, hit = _('hit'), foes = _('foes'), addEff = _('addEff'), heal = _('heal');
    const G = () => _('G'), neuf = { name: s.nom, spd: c.vit || T.spd, passive: { n: s.n, d: s.d(c) } };
    if (c.def) neuf.def = c.def;
    const att = (k, f, d) => { neuf[k] = Object.assign({}, T[k], { f }, d ? { d } : null); };
    if (id === 'dj_valkor') {
      att('special', x => foes(x).forEach(t => { if (hit(x, t, 1.05).ok) { addEff(t, 'defDown', 2); retarde(t, 12); } }), 'Grand coup de hallebarde sur toute l’équipe : DÉF− et jauge −12 %.');
      att('ult', x => { foes(x).forEach(t => { if (hit(x, t, 1.55).ok) { addEff(t, 'scandal', 2); addEff(t, 'defDown', 2); } }); heal(x, .05); }, 'Explosion du phylactère : poison et DÉF− sur toute l’équipe, Valkor récupère 5 % de ses PV.');
    } else if (id === 'dj_glaciaris') {
      att('basic', (x, t) => { if (hit(x, t, 1.08).ok) retarde(t, 12); }, '108 % de dégâts et jauge −12 %.');
      att('ult', x => { const l = foes(x).filter(t => hit(x, t, 1.38).ok); l.forEach(t => retarde(t, 15)); const g = hasard(l.filter(t => !t.dead)).find(t => etourdit(G(), t)); if (g) pop(g, 'GELÉ'); }, 'Gel profond : toute l’équipe est retardée, un dragon est étourdi.');
    } else if (id === 'dj_chronovex') {
      att('basic', (x, t) => { if (hit(x, t, 1.12).ok) retarde(t, 8); });
      att('special', x => foes(x).forEach(t => { if (hit(x, t, .86).ok) { retarde(t, 8); addEff(t, 'offDown', 2); } }));
    } else if (id === 'dj_abysmalis') {
      att('ult', x => { foes(x).forEach(t => { if (hit(x, t, 1.8).ok) { addEff(t, 'offDown', 2); addEff(t, 'defDown', 2); } }); heal(x, .05); });
    }
    /* un seul ultime de Seigneur à la fois */
    const U = neuf.ult || T.ult, f0 = U.f;
    neuf.ult = Object.assign({}, U, { f: (x, t) => { const g = G(); try { return f0(x, t); } finally { if (g && g.dix) g.dix.ultime = DIX.plafonds.ultime; } } });
    return Object.assign(Object.create(T), neuf);
  }
  const etat = (u, c) => ({ c, n: 0, atq: u.atk, vu: u.hp, carapace: 0, duel: '', sol: 0, marque: '', releve: 0, colere: 0 });
  function pose(G, l) {
    l.forEach((u, i) => {
      const c = DIX.seigneurs[u.tpl.id]; if (!c || u.dx) return;
      u.dx = etat(u, c); u.tpl = fiche(u, c); u.cd = DIX.recharge[i % DIX.recharge.length] || 0;
    });
    l.forEach(u => { if (u.dx) u.atk = u.dx.atq * coup(l.length); });
  }

  const coup = n => (DIX.restants[n] || [0, 1])[1];

  /* ---------- étage 30 : les deux vagues ---------- */
  function dix(d) {
    const byId = _('byId'), mul = _('statMul');
    const vague = p => ids(p).map((id, i) => {
      const c = DIX.seigneurs[id], b = byId(id), m = mul(b, d.L, 0);
      return { id, l: d.L, boss: true, eh: 1, hx: c.pv / (b.hp * m), ax: c.atq / (b.atk * m * 1.15), vs: c.taille, k: 300 + p * 10 + i };
    });
    if (ORDRE.some(i => !byId(i))) return d;                              // un Seigneur manque : on garde l'ancien étage 30
    return Object.assign(d, { waves: [vague(1), vague(2)], caps: TITRES.slice(), dix: `Dix Seigneurs en deux phases · niveau ${d.L}` });
  }

  function depart(G) {
    if (!est(G)) return;
    G.djr = null;
    G.dix = { phase: 1, ultime: 0, suite: 0, repit: 0, fureur: 0, tombes: 0, releves: 0, poison: [] };
    pose(G, G.units.filter(u => u.team === 1));
    try { if (window.DonjonReliques) DonjonReliques.onBattleStart(G); } catch (e) { }
    try { if (window.DonjonAudio) DonjonAudio.startMusic(1); } catch (e) { }
    joue('phase', G, 1, G.units.filter(u => u.team === 1));
    precharge(G);
  }
  /* appelée par nextWave (index.html), juste après la pose de la vague suivante */
  function vague(G, nu) {
    if (!est(G)) return;
    if (!G.dix) depart(G);
    const X = G.dix; X.phase = (G.wave | 0) + 1; X.ultime = DIX.plafonds.ultime; X.suite = 0; X.repit = 0; X.fureur = 0; X.tombes = 0;
    pose(G, nu);
    equipe(G).forEach(h => { h._dxVol = 0; });
    dire(`Les cinq premiers Seigneurs sont tombés. ${liste(noms(2))} descendent ensemble.`, '#ff3a6a');
    dire('Cette fois, ce n’est pas un écho : Abysmalis est là, dans son royaume.', '#ffd166');
    try { if (window.DonjonAudio) DonjonAudio.setPhase(2); } catch (e) { }
    joue('phase', G, X.phase, nu);
  }
  /* pendant la phase 1, va chercher doucement les modèles 3D de la phase 2 (un toutes les 2,5 s) */
  function precharge(G) {
    try { if (!_('V')) return; } catch (e) { return; }
    const l = ids(2).slice(); let n = 0;
    const t = setInterval(() => {
      let g = null; try { g = _('G'); } catch (e) { }
      if (g !== G || G.over || !l.length || ++n > 60) return clearInterval(t);
      if (n < 3) return;                                                  // laisse d'abord entrer les cinq premiers
      try { _('b3One')(_('byId')(l.shift())); } catch (e) { }
    }, 2500);
  }

  /* ---------- les dix capacités ---------- */
  const CAP = {
    dj_glaciaris(G, u, c, X) {
      u.sh = Math.max(u.sh || 0, Math.round(u.max * c.bouclier)); u.dx.carapace = 1; son('freeze'); pop(u, 'CARAPACE', 'buff'); return [];
    },
    dj_mycora(G, u, c, X) {                                                // seulement le poison posé avant son tour : on a le temps de purifier
      const pris = equipe(G).filter(h => a(h, 'scandal') && X.poison.includes(h.uid));
      pris.forEach(h => { blesse(G, h, u.atk * c.force, 'spores'); });
      const l = hasard(equipe(G)).sort((x, y) => (a(x, 'scandal') ? 1 : 0) - (a(y, 'scandal') ? 1 : 0)).slice(0, c.cibles);
      l.forEach(h => _('addEff')(h, 'scandal', 2)); return pris.concat(l);
    },
    dj_malefor(G, u) {
      const h = equipe(G).sort((x, y) => (y.atk || 0) - (x.atk || 0))[0]; if (!h) return [];
      u.dx.duel = h.uid; son('sweep'); pop(h, 'DUEL AVEC MALÉFOR'); return [h];
    },
    dj_thalassor(G, u, c) {
      const l = hasard(equipe(G)).slice(0, c.cibles); l.forEach(h => blesse(G, h, Math.min(h.max * .28, u.atk * c.force), 'morsure')); return l;
    },
    dj_vulkrag(G, u, c) {
      u.dx.sol = 1; const l = hasard(equipe(G)).slice(0, c.cibles); l.forEach(h => _('addEff')(h, 'burn', 2)); pop(u, 'SOL BRÛLANT'); return l;
    },
    dj_chronovex(G, u, c) {
      son('rewind'); const l = equipe(G); l.forEach(h => retarde(h, c.retard)); _('heal')(u, c.soin); u.tm = Math.min(95, (u.tm || 0) + c.elan); return l;
    },
    dj_nyxaroth(G, u) {
      const h = equipe(G).sort((x, y) => x.hp / x.max - y.hp / y.max)[0]; if (!h) return [];
      u.dx.marque = h.uid; pop(h, 'MARQUÉ PAR NYXAROTH'); return [h];
    },
    dj_sylvanok(G, u, c) {
      const l = hasard(equipe(G)).slice(0, c.cibles); l.forEach(h => { blesse(G, h, h.max * c.part, 'racines'); if (!h.dead) _('addEff')(h, 'scandal', 2); });
      _('heal')(u, c.soin); return l;
    },
    dj_abysmalis(G, u, c) {
      son('sweep'); const T = [];
      for (let i = 0; i < c.cibles; i++) {
        const l = equipe(G); if (!l.length) break;
        const h = hasard(l.filter(x => !T.includes(x)).length ? l.filter(x => !T.includes(x)) : l)[0]; T.push(h); h.sh = 0;
        blesse(G, h, u.atk * c.force, 'lame ' + (i + 1));
        if (!h.dead && i === c.cibles - 1) _('addEff')(h, 'defDown', 2);
      }
      return T;
    }
  };
  /* Valkor : une fois dans le combat, dès qu'un Seigneur est tombé */
  function releve(G, v) {
    const c = v.dx.c, morts = G.units.filter(x => x.team === 1 && x.dead && x.dx && x !== v);
    if (v.dx.releve || !morts.length) return false;
    const x = morts.sort((p, q) => q.dx.atq - p.dx.atq)[0], tpl = x.tpl;
    v.dx.releve = 1; G.dix.releves++;
    x.dead = false; x.hp = Math.max(1, Math.round(x.max * c.retourPv)); x.sh = 0; x.tm = 0; x.en = 0; x.cd = 1; x.eff = []; x.hurt = 0; x.fell = 0;
    x.atk = x.dx.atq; x.dx = etat(x, x.dx.c); x.dx.n = 1; x.tpl = tpl;
    try { if (_('V') && x.m) { _('rm')(x.m.outer); x.m = _('buildChar')(x); } } catch (e) { console.warn('DonjonDix.releve', e); }
    son('revive'); pop(x, 'RELEVÉ PAR VALKOR', 'heal');
    dire(`Valkor relève ${x.tpl.name} d’entre les morts ! Il ne peut le faire qu’une fois.`, col('dj_valkor'));
    skin(v, 'necroRevive'); joue('releve', G, v, x); return true;
  }
  function skin(u, k) {
    try { if (_('V') && u.m && window.DonjonBoss3D && DonjonBoss3D.playSkill) DonjonBoss3D.playSkill(u, k, col(u.tpl.id)); } catch (e) { }
  }

  /* fin du tour d'un Seigneur */
  function tourSeigneur(G, u) {
    const x = u.dx, c = x.c, id = u.tpl.id;
    x.n++; x.duel = ''; x.sol = 0;
    if (x.carapace && (u.sh || 0) <= 0) x.carapace = 0;
    if (c.colere && !x.colere && u.hp <= u.max * c.colere.seuil) {
      x.colere = 1; u.tpl = Object.assign(Object.create(u.tpl), { spd: u.tpl.spd + c.colere.vit });
      pop(u, 'COLÈRE'); dire(`${u.tpl.name} entre en colère : il joue plus vite et lance ses lames à chaque tour.`, col(id));
      try { if (window.DonjonAudio) DonjonAudio.setPhase(3); } catch (e) { }
      joue('colere', G, u);
    }
    if (x.marque) {                                                        // Nyxaroth : la marque posée au tour d'avant
      const h = G.units.find(z => z.uid === x.marque && !z.dead); x.marque = '';
      if (h && ((h.sh || 0) > 0 || h.hp >= h.max * c.seuil)) { pop(h, 'EXÉCUTION DÉJOUÉE', 'buff'); dire(`${h.tpl.name} échappe à l’exécution.`, '#7cf2a3'); }
      else if (h) { pop(h, 'EXÉCUTION'); _('dmg')(h, Math.round(h.max), true, 'exécution');   // au Donjon, un coup ne prend jamais plus de 52 % des PV (dmg d'index.html) : sous 50 %, il tue
        skin(u, 'mark'); joue('capacite', G, u, 'execution', [h]); return; }
    }
    if (id === 'dj_valkor') { releve(G, u); return; }
    const cad = x.colere ? c.colere.cadence : c.cadence;
    if (x.n < c.premiere || (x.n - c.premiere) % cad || !equipe(G).length) return;
    const s = SIG[id]; pop(u, s.n.toUpperCase()); dire(`${s.nom} : ${s.n}.${x.dit ? '' : ' ' + s.d(c)}`, col(id)); x.dit = 1;   // expliquée en entier la première fois seulement
    skin(u, s.skin); joue('capacite', G, u, s.skin, CAP[id](G, u, c, G.dix) || []);
  }

  /* fin du tour d'un dragon : ce que lui coûte d'avoir frappé un Seigneur sur ses gardes */
  function ripostes(G, h) {
    const R = [];
    debout(G).forEach(b => {
      const x = b.dx; if (!x || b.hp + (b.sh || 0) >= x.vu) return;        // pas touché pendant ce tour
      const c = x.c;
      if (x.sol && !h.dead) _('addEff')(h, 'burn', 2);
      if (x.carapace) R.push({ b, v: b.atk * c.force, src: 'carapace', retard: c.retard });
      if (x.duel !== h.uid && defie(G, x)) R.push({ b, v: b.atk * c.force, src: 'parade' });
    });
    R.sort((p, q) => q.v - p.v).slice(0, DIX.plafonds.ripostes).forEach(r => {
      if (h.dead) return; pop(h, r.src === 'parade' ? 'PARADE !' : 'RENVOI !'); blesse(G, h, r.v, r.src); if (r.retard) retarde(h, r.retard);
    });
  }

  function finTour(u) {
    const G = _('G');
    try { if (window.DonjonReliques) DonjonReliques.onEndTurn(u); } catch (e) { }
    if (G.over) { try { if (window.DonjonAudio) DonjonAudio.stopMusic(); } catch (e) { } return; }
    if (!G.dix) depart(G);
    const X = G.dix;
    if (u && u.team === 0) {
      X.suite = 0; X.repit++; if (X.ultime > 0) X.ultime--;
      if (!u.dead) ripostes(G, u);
      u._dxVol = 0; if (u._dxGel > 0) u._dxGel--;
      const L = debout(G), g = (DIX.restants[L.length] || [0])[0]; if (g) L.forEach(b => { b.tm = Math.min(95, (b.tm || 0) + g); });
    } else if (u && u.dx) {
      X.suite++; X.repit = 0; if (!u.dead) tourSeigneur(G, u);
    }
    /* chutes */
    G.units.forEach(b => {
      if (!b.dx || !b.dead || b.dx.chute) return; b.dx.chute = 1; X.tombes++; const r = debout(G).length;
      if (r) dire(`${b.tpl.name} tombe. ${r > 1 ? `Il reste ${r} Seigneurs` : 'Il en reste un'}.`, '#7cf2a3');
      joue('chute', G, b, r);
    });
    /* fureur, un seul ultime à la fois, jamais plus de « suite » tours de Seigneurs d'affilée */
    const L = debout(G), t = G.turn - (G.t0 || 0) - DIX.fureur.apres;
    if (t > 0 && L.length) { if (!X.fureur) dire('Les Seigneurs perdent patience : leurs coups montent à chaque tour.', '#ff3a6a'); X.fureur = t * DIX.fureur.par; }
    L.forEach(b => {
      const x = b.dx; if (!x) return;
      b.atk = x.atq * coup(L.length) * (1 + X.fureur); if (x.carapace && (b.sh || 0) <= 0) { x.carapace = 0; pop(b, 'CARAPACE BRISÉE', 'info'); }
      if (X.ultime > 0) b.en = Math.min(b.en || 0, 99); x.vu = b.hp + (b.sh || 0);
    });
    X.poison = equipe(G).filter(h => a(h, 'scandal')).map(h => h.uid);
    if (X.suite >= DIX.plafonds.suite) {
      const h = equipe(G).filter(z => !a(z, 'stun') && !a(z, 'fract')).sort((p, q) => (q.tm || 0) - (p.tm || 0))[0];
      if (h) h.tm = Math.max(100, ...L.map(b => (b.tm || 0) + 1));
    }
    if (X.repit >= DIX.plafonds.repit && L.length) {
      const b = L.slice().sort((p, q) => (q.tm || 0) - (p.tm || 0))[0];
      b.tm = Math.max(100, ...equipe(G).map(h => (h.tm || 0) + 1));
    }
    if (!L.length && X.phase >= PHASES) try { if (window.DonjonAudio) DonjonAudio.stopMusic(); } catch (e) { }
  }

  /* ---------- ce que le joueur doit savoir maintenant (bandeau, étiquettes, mode Auto) ---------- */
  function alertes(G) {
    const R = [], nom = id => { const h = G.units.find(z => z.uid === id); return h && !h.dead ? h.tpl.name : ''; };
    debout(G).forEach(b => {
      const x = b.dx; if (!x) return; const c = x.c;
      if (x.marque && nom(x.marque)) R.push({ u: b, k: 'marque', p: 4, cible: x.marque, t: `Nyxaroth vise ${nom(x.marque)} : soigne-le à ${pc(c.seuil)} ou donne-lui une Protection.` });
      if (x.duel && nom(x.duel)) R.push({ u: b, k: 'duel', p: 3, cible: x.duel, t: `Duel : seul ${nom(x.duel)} frappe Maléfor sans parade.` });
      if (x.carapace) R.push({ u: b, k: 'carapace', p: 2, t: 'Carapace de Glaciaris : la frapper blesse ton dragon.' });
      if (b.tpl.id === 'dj_mycora' && x.n + 1 >= c.premiere && !((x.n + 1 - c.premiere) % c.cadence)) {
        const l = G.dix.poison.map(nom).filter(Boolean); if (l.length) R.push({ u: b, k: 'spores', p: 2.5, t: `Poison : purifie ${l.length > 2 ? 'ton équipe' : liste(l)} avant le tour de Mycora.` });
      }
      if (x.sol) R.push({ u: b, k: 'sol', p: 1, t: 'Sol brûlant : frapper Vulkrag brûle ton dragon.' });
    });
    return R.sort((p, q) => q.p - p.p);
  }
  function marques(u) {
    let G = null; try { G = _('G'); } catch (e) { } if (!est(G) || !G.dix || u.dead) return '';
    const t = (c, l, d) => `<span class="ef ${c}" title="${d}">${l}</span>`;
    if (u.team === 0) return alertes(G).filter(x => x.cible === u.uid).map(x => t('debuff', x.k === 'duel' ? 'DUEL' : 'EXÉCUTION', x.t)).join('');
    const x = u.dx; if (!x) return '';
    return (x.carapace ? t('buff', 'CARAPACE', SIG.dj_glaciaris.d(x.c)) : '') + (defie(G, x) ? t('buff', 'DUEL', SIG.dj_malefor.d(x.c)) : '') + (x.sol ? t('buff', 'SOL BRÛLANT', SIG.dj_vulkrag.d(x.c)) : '')
      + (x.colere ? t('buff', 'COLÈRE', 'Il joue plus vite et lance ses lames à chaque tour') : '') + (u.tpl.id === 'dj_valkor' && !x.releve ? t('buff', 'RELÈVE', SIG.dj_valkor.d(x.c)) : '');
  }
  /* mode Auto : moins envie de taper un Seigneur sur ses gardes quand un autre est à portée (aiTurn d'index.html) */
  function evite(u, x) {
    if (!x || !x.dx || u.team !== 0) return 0;
    return (x.dx.carapace ? .8 : 0) + (x.dx.duel !== u.uid && defie(_('G'), x.dx) ? .6 : 0);
  }

  /* ---------- branchement sur DonjonBosses : l'étage 30 seulement ---------- */
  const B0 = {}; ['init', 'djDef', 'info', 'cardHtml', 'onStart', 'onEndTurn', 'decoreCombat', 'recit'].forEach(k => { B0[k] = B[k]; });
  B.init = ev => { EV = ev; return B0.init(ev); };
  B.djDef = f => { const d = B0.djDef(f); try { return d && d.f === ETAGE ? dix(d) : d; } catch (e) { console.warn('DonjonDix.djDef', e); return d; } };
  const capa = p => ORDRE.filter(i => ids(p).includes(i)).map(i => ({ k: SIG[i].skin, n: SIG[i].n, d: `${SIG[i].nom} : ${SIG[i].d(DIX.seigneurs[i])}` }));
  B.info = f => {
    const i = B0.info(f); if (!i || i.f !== ETAGE) return i;
    return Object.assign({}, i, { title: 'Les dix Seigneurs', rule: 'Cinq, puis les cinq autres', ruleD: 'Deux combats à la suite, sans gardiens. Entre les deux, tes dragons debout récupèrent 15 % de leurs PV ; ceux qui sont tombés ne reviennent pas.', summons: [], maxAdds: 0, skills: capa(1).concat(capa(2)), p1: capa(1), p2: capa(2), p3: [] });
  };
  B.cardHtml = f => {
    const i = B.info(f); if (!i || i.f !== ETAGE) return B0.cardHtml(f);
    const ch = B.djDef(f).first.chest, R = window.DonjonReliques;
    const coffre = ch ? ` · <img class="rpg-ic xs" src="img/icons/sh_chest_${ch}.webp?v=296" alt="" draggable="false"> 1 Coffre ${ch === 'legende' ? 'Légendaire' : 'd’or'}` : '';
    const ph = p => `<span class="djr-ph"><em>Phase ${p} :</em> ${ORDRE.filter(x => ids(p).includes(x)).map(x => `<b style="color:${col(x)}">${SIG[x].nom}</b>${SIG[x].n}`).join(' · ')}</span>`;
    return `<div class="djr-tags" style="--dc:${i.col}"><div class="djr-tag rule"><b>Les dix Seigneurs : ${i.rule.toLowerCase()}</b> · ${i.ruleD}${coffre}</div>
      <div class="djr-tag kit">${ph(1)}${ph(2)}</div>${R && R.badgeHtml ? R.badgeHtml(i.bossId) : ''}${R && R.buttonHtml ? `<div style="margin-top:5px">${R.buttonHtml()}</div>` : ''}</div>`;
  };
  B.onStart = G => est(G) ? depart(G) : B0.onStart(G);
  B.onEndTurn = u => { let G = null; try { G = _('G'); } catch (e) { } return est(G) ? finTour(u) : B0.onEndTurn(u); };
  B.decoreCombat = (h, G) => {
    if (!est(G)) return B0.decoreCombat(h, G);
    if (G.over || !G.dix) return h;
    const n = debout(G).length, al = alertes(G)[0];
    const t = al ? al.t : G.waving ? 'Les cinq autres Seigneurs arrivent.' : n > 1 ? 'Fais-les tomber un par un : moins ils sont, plus ils jouent vite.' : 'Plus qu’un Seigneur debout.';
    return h + `<div class="djr-hud${al ? ' alert' : ''}" style="--dc:${al ? col(al.u.tpl.id) : '#ff3a6a'}"><i>Phase ${G.dix.phase}/${PHASES} · ${n} debout</i><span>${t}</span></div>`;
  };
  B.recit = f => f === ETAGE ? '<p class="story">Les dix Seigneurs sont tombés, et Abysmalis avec eux, au cœur de son propre royaume.</p>' : B0.recit ? B0.recit(f) : '';

  /* écran de défaite (endBoxDj d'index.html) : jusqu'où on est allé, et un conseil vrai */
  function defaite(G) {
    if (!est(G) || !G.dix) return '';
    const L = debout(G), p = G.dix.phase;
    return `Tu es tombé en phase ${p} sur 2 : il restait ${L.length > 1 ? L.length + ' Seigneurs debout' : liste(L.map(u => u.tpl.name)) || 'un Seigneur'}. ${p > 1 ? 'Arrive en phase 2 avec tes cinq dragons debout et tes ultimes prêts.' : 'Vise toujours le même Seigneur jusqu’à sa chute, et garde un ou deux Soigneurs.'}`;
  }

  window.DonjonDix = { REGLAGE: DIX, defaite, SIG, scene, est, vague, marques, evite, alertes, ids, noms, col, debout, precharge };
})();
