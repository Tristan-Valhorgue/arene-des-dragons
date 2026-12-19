/* Arène des Dragons — « Atelier d'équipement » : où trouver chaque série de pièces, y aller en un clic pour simuler,
   et faire monter une pièce de couleur (Gris → Vert → Violet → Or).
   Fichier séparé : le jeu marche sans lui (chaque accroche de index.html est gardée par window.Atelier).
   Ce n'est PAS un second système : la couleur d'une pièce = son rang r (0 à 3) déjà sauvegardé ; monter d'une couleur
   passe par la commande du jeu « gfu » (« Assimiler » : FRC fragments de la série) ; renforcer passe par « gup » (acier) ;
   la simulation reste celle du jeu (cartes de simulation, boutons « Simuler » de la fiche d'étape).
   Une seule règle neuve : FONDRE des pièces libres en double pour obtenir des fragments de leur série.
   Aucune clé de sauvegarde neuve, aucune règle de combat changée (duel en ligne, arène classée, serveur : rien).
   Commandes (attribut data-x) :
     atlo[:onglet[:pièce]]  ouvrir (onglet « ou » ou « up »)     atlt:<onglet>   changer d'onglet
     atls:<pièce>           choisir une pièce                      atlx            fermer la carte de la pièce
     atlgo:<étape>[:série]  « J'y vais » (étape déjà gagnée)       atlfo:<pièce>   fondre les doubles proposés
     atlup:<pièce>          monter d'une couleur (= gfu du jeu)    atlrf:<pièce>   renforcer +1 (= gup du jeu)
     atlret                 retour à l'écran d'où l'on vient       atleq[:pièce]   ouvrir l'écran Équipement (avec cette pièce)
   Les gestes qui changent la partie (fondre, monter, renforcer) sont ignorés pendant ANTI ms après le précédent :
   un double appui ne fait jamais deux actions, même si la carte se redessine sous le doigt. */
(function () {
  'use strict';

  /* ======================= CHIFFRES — tous à valider par Tristan ======================= */
  const COULEURS = ['Gris', 'Vert', 'Violet', 'Or'];               // noms des 4 rangs r = 0..3 du jeu (à valider)
  const TEINTES = ['#aab3bd', '#5fd47a', '#c77dff', '#ffd166'];    // rang 1 : bleu -> VERT (à valider ; remettre '#5b95ff' pour garder le bleu)
  const FONTE = [2, 4, 8, 16];      // fragments de sa série rendus par une pièce libre fondue, selon sa couleur (à valider)
                                    // règle simple : « 4 pièces d'une couleur ≈ 1 cran » (coût d'un cran dans le jeu : FRC = 8, 16, 30)
  const INV_MAX = 90;               // copie du plafond d'inventaire de rollGear (au-delà, la plus faible pièce libre est recyclée)
  // Copies des règles du jeu (lues dans index.html, à garder égales ; contrôlées par essais/atelier/essai.py) :
  const CHANCES = [[80, 18, 2, 0], [55, 35, 9, 1], [30, 42, 23, 5], [10, 35, 40, 15]];   // = W de rollGear (% gris/vert/violet/or)
  const TIER = d => Math.max(0, Math.min(3, Math.floor((d.s - 1) / 8) + (d.giant ? 1 : 0)));   // = 1er argument de rollGear dans stageLoot
  const ANTI = 450;                 // ms entre deux gestes qui changent la partie (anti double appui)
  const ALERTE = 6;                 // « inventaire presque plein » à partir de INV_MAX - ALERTE pièces
  const VISEE = 2;                 // « meilleur endroit » = plus forte chance d'une pièce de la série en Violet ou mieux
  /* ===================================================================================== */

  let J = null;                     // () => objet neuf avec les variables du jeu (pont posé par essais/patch_atelier.py)
  const st = () => { const S = J().S; if (!S.atl) S.atl = { tab: 'ou', sel: null, go: null, t: null, from: 'home', msg: null, flash: null, t0: 0, rec: null }; return S.atl };
  const piece = i => J().SV.gear.find(q => q.i === +i);
  const ent = n => Math.round(n).toLocaleString('fr-FR');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nomD = id => { const c = J().byId(id); return c ? c.name : id };
  const libre = q => !q.on;
  const equipe = () => { const g = J(); return g.SV.team.filter(id => g.SV.owned[id]) };

  /* ---------- où trouver : une ligne par étape (cache) ---------- */
  let cache = null;
  function etapes() {
    const g = J(), N = +g.NSTAGE || 0, key = [N, g.SV.stage, g.WSET.length, g.WORLDS.length].join('|');
    if (cache && cache.key === key) return cache.l;
    const l = [];
    for (let s = 1; s <= N; s++) {
      let d; try { d = g.stageDef(s) } catch (e) { continue }
      if (!d || !g.WSET[d.w] || !g.WORLDS[d.w]) continue;          // monde pas encore branché (campagne 2 en cours)
      const sets = d.giant ? g.WSET[d.w].concat(11) : g.WSET[d.w].slice();
      l.push({ s, w: d.w, giant: !!d.giant, lvl: d.lvl, title: d.title, sets, tier: TIER(d) });
    }
    cache = { key, l };
    return l;
  }
  const pSerie = (e, t) => { const n = e.sets.filter(x => x === t).length; return n / e.sets.length };
  const pgcd = (a, b) => b ? pgcd(b, a % b) : a;
  /* « 1 pièce sur 3 » : part des pièces de l'étape e qui sont de la série t */
  function part(e, t) {
    const n = e.sets.filter(x => x === t).length, d = e.sets.length, k = pgcd(n, d) || 1;
    return !n ? '' : n === d ? 'toutes les pièces' : `${n / k} pièce${n / k > 1 ? 's' : ''} sur ${d / k}`;
  }
  /* liste lisible d'étapes : suites consécutives regroupées (« 55 à 60 »), au plus max morceaux */
  function plages(l, max = 3) {
    const out = []; let a = null, b = null;
    l.forEach(s => { if (a != null && s === b + 1) b = s; else { if (a != null) out.push([a, b]); a = b = s } });
    if (a != null) out.push([a, b]);
    return out.slice(0, max).map(([x, y]) => x === y ? '' + x : y === x + 1 ? x + ', ' + y : x + ' à ' + y).join(', ') + (out.length > max ? '…' : '');
  }
  const pMieux = (tier, r) => CHANCES[tier].slice(r).reduce((a, b) => a + b, 0) / 100;
  /* meilleure étape GAGNÉE pour la série t : P(série) × P(Violet ou mieux) ; à égalité, la plus loin */
  function meilleure(t) {
    const g = J(); let b = null, bv = -1;
    etapes().forEach(e => { if (e.s > g.SV.stage) return; const p = pSerie(e, t); if (!p) return; const v = p * pMieux(e.tier, VISEE) + p * 1e-6; if (v > bv - 1e-12) { bv = v; b = e } });
    return b;
  }
  const premiere = t => etapes().find(e => pSerie(e, t) > 0) || null;
  /* meilleur endroit tout court (n'importe quelle série) : couleur moyenne la plus haute, à égalité la plus loin */
  function meilleurTout() {
    const g = J(); let b = null, bv = -1;
    etapes().forEach(e => { if (e.s > g.SV.stage) return; const v = CHANCES[e.tier].reduce((a, c, r) => a + c * r, 0); if (v >= bv) { bv = v; b = e } });
    return b;
  }

  /* ---------- fonte ---------- */
  // pièces que l'on peut fondre pour la pièce p : libres, même série, couleur ≤ celle de p, jamais renforcées, jamais p elle-même
  const fondables = p => J().SV.gear.filter(q => q !== p && libre(q) && q.t === p.t && q.r <= p.r && !q.l).sort((a, b) => a.r - b.r || a.i - b.i);
  function choixFonte(p) {
    const g = J(); if (!g.SETS[p.t] || p.r >= 3) return [];
    const manque = g.FRC[p.r] - (g.SV.fr[p.t] || 0); if (manque <= 0) return [];
    const out = []; let n = 0;
    for (const q of fondables(p)) { if (n >= manque) break; out.push(q); n += FONTE[q.r] }
    return out;
  }
  const valFonte = l => l.reduce((a, q) => a + FONTE[q.r], 0);

  /* ---------- actions ---------- */
  function x(c, a, b) {
    if (!J || !c || c.slice(0, 3) !== 'atl') return false;
    const g = J(), A = st();
    if (c === 'atlo') {
      A.tab = a === 'up' ? 'up' : 'ou'; A.sel = b != null && piece(b) ? +b : null; A.msg = null; A.go = null; A.flash = null;
      // depuis la campagne, on y est venu par « J'y vais » : le retour garde l'écran d'origine (Menu ou Équipement)
      if (g.S.screen === 'equip') A.from = 'equip';
      else if (g.S.screen === 'camp') { if (A.from !== 'equip') A.from = 'home' }
      else if (g.S.screen !== 'atelier') A.from = 'home';
      g.leave('atelier'); return true;
    }
    if (c === 'atleq') {                                                  // vers l'écran Équipement (equip.js)
      if (!window.Equip) return true;
      const p = a != null && a !== '' ? piece(a) : null, team = equipe(), own = Object.keys(g.SV.owned);
      const vide = k => team.find(id => !g.gearOf(id).some(q => q.s === k));
      let d = p ? (p.on || vide(p.s)) : team.find(id => g.gearOf(id).length < g.GS.length);
      d = d || team[0] || own[0]; if (!d) return true;
      g.X('eqo:' + d);
      const E = g.S.eq; if (E && p) { E.k = p.s; E.sel = p.i; g.render() }
      return true;
    }
    if (c === 'atlforge') { g.S.tab = 1; g.S.note = null; g.leave('shop'); return true }   // Boutique, onglet Forge
    if (c === 'atlret') { const to = A.from || 'home'; A.go = null; g.leave(to === 'atelier' ? 'home' : to); return true }
    if (c === 'atlgo') {
      const s = +a; if (!(s >= 1 && s <= g.SV.stage)) return true;
      A.go = s; A.t = b != null && b !== '' ? +b : null; A.rec = null; g.S.stage = s; g.S.simr = null; g.leave('camp'); return true;
    }
    if (g.S.screen !== 'atelier') return false;
    if (c === 'atlfo' || c === 'atlup' || c === 'atlrf') {              // anti double appui
      const now = Date.now(); if (now - (A.t0 || 0) < ANTI) return true; A.t0 = now;
    }
    A.msg = null; A.flash = null;
    if (c === 'atlt') { A.tab = a === 'up' ? 'up' : 'ou'; A.sel = null }
    else if (c === 'atls') { A.sel = A.sel === +a ? null : +a }
    else if (c === 'atlx') { A.sel = null }
    else if (c === 'atlfo') {
      const p = piece(a); if (p) {
        const l = choixFonte(p), n = valFonte(l);
        if (l.length) {
          g.SV.gear = g.SV.gear.filter(q => !l.includes(q));            // même règle que addFr du jeu pour les fragments
          g.SV.fr[p.t] = (g.SV.fr[p.t] || 0) + n;
          A.msg = `${l.length} module${l.length > 1 ? 's' : ''} fondu${l.length > 1 ? 's' : ''} : +${n} fragments ${g.setN(p.t)}.`;
          g.sfx('coin'); g.save();
        }
      }
    }
    else if (c === 'atlup') {
      const p = piece(a); if (p) {
        const r0 = p.r; g.X('gfu:' + p.i);                               // commande du jeu : mêmes contrôles, compte pour les quêtes
        const q = piece(a);
        if (q && q.r > r0) { A.msg = `${g.GS[q.s][0]} ${g.setN(q.t)} passe en ${COULEURS[q.r]} !`; A.flash = q.i; g.sfx('lvl') }
        A.sel = +a;
      }
    }
    else if (c === 'atlrf') {
      const p = piece(a); if (p) {
        const l0 = p.l; g.X('gup:' + p.i);
        const q = piece(a); if (q && q.l > l0) A.msg = `${g.GS[q.s][0]} ${g.setN(q.t)} renforcé : +${q.l}.`;
        A.sel = +a;
      }
    }
    else return false;
    g.render();
    return true;
  }

  /* ---------- affichage ---------- */
  const ico = (p, cls = '') => `<span class="gic r${p.r} atl-ic ${cls}">${J().GI[p.s]}${p.l ? `<i>+${p.l}</i>` : ''}</span>`;
  const coul = r => `<b class="atl-c c${r}">${COULEURS[r]}</b>`;
  const bonus = t => { const g = J(); return Object.entries(g.SETS[t][2]).map(([k, v]) => g.fmt(k, v)).join(', ') };
  function barre(tier) {
    const W = CHANCES[tier];
    return `<span class="atl-bar" aria-label="${W.map((v, r) => COULEURS[r] + ' ' + v + ' %').join(', ')}">${W.map((v, r) => v ? `<i class="c${r}" style="width:${v}%"></i>` : '').join('')}</span>`
      + `<small class="atl-pc">${W.map((v, r) => v ? `<span class="c${r}">${COULEURS[r]} ${v} %</span>` : '').join('')}</small>`;
  }
  function lieu(e) { const g = J(); return `Étape <b>${e.s}</b> · ${esc(g.WORLDS[e.w][1])} · niv. ${e.lvl}${e.giant ? ' · géante' : ''}` }

  /* « Où trouver les modules » (rangs d'équipement, SPEC § 6.5) : les modules ne tombent plus en campagne.
     Chances lues dans MODTX de index.html (Rangs.modtx), niveau de compte qui ouvre chaque lieu lu dans Debloc. */
  const LIEUX = [
    { n: 'Expédition', d: 'Côte des naufrageurs, 10 combats par jour · séries Chasseur et Corail', k: 'exp', a: 'exp', b: 'expB', go: 'exp', ex: ['combats', 'dernier combat'] },
    { n: 'Épreuves légendaires', d: 'missions des dragons exclusifs · séries Ancien et Chasseur', k: 'tri', a: 'tri', go: 'tri' },
    { n: 'Donjon', d: '30 étages · séries Ancien et Chasseur', k: 'dj', a: 'dj', go: 'dj' },
    { n: 'Caverne des gobelins', d: 'Aventure, chapitre 1 · séries au hasard', k: 'cav', a: 'cav', b: 'cavB', go: 'cav', ex: ['rencontres', 'boss'] },
    { n: 'La Côte', d: 'Aventure, chapitre 2 · séries au hasard', k: 'cav', a: 'cote', b: 'coteB', go: 'cav', ex: ['rencontres', 'boss'] },
    { n: 'Le Volcan', d: 'Aventure, chapitre 3 · séries au hasard', k: 'cav', a: 'volc', b: 'volcB', go: 'cav', ex: ['rencontres', 'boss'] },
    { n: 'Antre des Titans', d: 'selon ta part des dégâts · séries Ancien et Chasseur', k: 'tit', go: 'tit', t: 'selon ta part des dégâts' },
    { n: 'Raid de Guilde', d: 'récompense du raid · séries Ancien et Chasseur', k: 'guilde', go: 'guilde', t: 'récompense du raid' },
    { n: 'Forge (Boutique)', d: 'avec l’acier gagné partout, campagne comprise', forge: 1 } ];
  function ongletModules() {
    const g = J(); let T = null; try { T = window.Rangs && Rangs.modtx ? Rangs.modtx() : null } catch (e) { }
    const D = window.Debloc, ouvre = k => !k || !D || !D.ok || D.ok(k), seuil = k => D && D.seuils && D.seuils[k];
    const pc = (k, f) => { const t = T && T[k]; return t ? t[f ? 0 : 1] + ' %' : '?' };
    const rows = LIEUX.map(L => {
      let ch;
      if (L.forge) ch = `Caisse de forge <b>${T ? 60 : 45} acier</b> · caisse de maître <b>${T ? 180 : 140} acier</b>`;
      else if (L.t) ch = L.t;
      else if (L.a === 'exp') ch = `${L.ex[0]} : <b>${pc(L.a, 1)}</b> · ${L.ex[1]} : <b>${pc(L.b, 1)}</b>`;
      else ch = `1re victoire : <b>${pc(L.a, 1)}</b> · rejouer : <b>${pc(L.a, 0)}</b>` + (L.b ? ` · ${L.ex[1]} : <b>${pc(L.b, 1)}</b> puis <b>${pc(L.b, 0)}</b>` : '');
      const ok = ouvre(L.k), bt = L.forge ? '<button class="btn atl-go" data-x="atlforge">Y aller</button>'
        : ok ? `<button class="btn atl-go" data-go="${L.go}">Y aller</button>` : `<button class="btn ghost atl-go" disabled>Niveau ${seuil(L.k) || '?'}</button>`;
      return `<div class="atl-row${ok ? '' : ' atl-ferme'}"><div class="atl-tx"><b>${esc(L.n)}</b> <small>${esc(L.d)}</small><span class="atl-lieu">${ch}</span>${ok ? '' : `<small class="atl-note">S’ouvre au niveau de compte ${seuil(L.k) || '?'}.</small>`}</div>${bt}</div>`;
    }).join('');
    const rg = window.Rangs ? `<div class="atl-cb"><button class="btn" data-x="rgsee:">Pièces d’équipement (rang) → Recherche</button></div>` : '';
    return `<div class="atl-cons"><p>Les <b>modules</b> (griffes, écailles, ailes, cœur, cornes, collier) ne tombent plus en campagne : la campagne donne des morceaux de <b>pièces d’équipement</b> pour le rang des dragons. Les modules se gagnent ici :</p>${rg}</div>`
      + `<div class="atl-list">${rows}</div><p class="atl-pied">Chances par victoire. Les modules et leurs séries comptent toujours, en plus du rang d’équipement.</p>`;
  }
  function ongletOu() {
    const g = J(), team = equipe(), tg = team.reduce((a, id) => a.concat(g.gearOf(id)), []);
    const vides = team.length * g.GS.length - tg.length, gris = tg.filter(q => q.r === 0).length;
    const best = meilleurTout();
    let h = `<div class="atl-cons">`;
    const nLib = g.SV.gear.filter(libre).length;
    const eqb = window.Equip && team.length && (vides > 0 && nLib) ? `<button class="btn ghost atl-eqgo" data-x="atleq">Équiper mon équipe (${nLib} pièce${nLib > 1 ? 's' : ''} libre${nLib > 1 ? 's' : ''})</button>` : '';
    if (best) h += `<p>Ton équipe : <b>${vides}</b> emplacement${vides > 1 ? 's' : ''} vide${vides > 1 ? 's' : ''}, <b>${gris}</b> pièce${gris > 1 ? 's' : ''} grise${gris > 1 ? 's' : ''}.<br>Meilleur endroit pour toi : ${lieu(best)}</p>${barre(best.tier)}<div class="atl-cb"><button class="btn big" data-x="atlgo:${best.s}">J'y vais</button>${eqb}</div>`;
    else h += `<p>Gagne d’abord l’étape 1 de la campagne : ensuite tu pourras la <b>simuler</b> pour récupérer des pièces sans combattre.</p><button class="btn big" data-go="camp">Aller à la campagne</button>`;
    h += `</div>`;
    const nT = {}; tg.forEach(q => { nT[q.t] = (nT[q.t] || 0) + 1 });
    const ord = g.SETS.map((_, t) => t).sort((a, b) => (nT[b] || 0) - (nT[a] || 0) || a - b);
    const E = etapes();
    /* série qui ne tombe pas dans tout un monde (Ancien) : dire exactement où, calculé depuis les étapes du jeu */
    const noteRare = t => {
      if (!E.some(e => e.giant && e.sets.includes(t) && !g.WSET[e.w].includes(t))) return '';   // séries d'un monde : rien à dire
      const l = E.filter(e => e.sets.includes(t)); if (!l.length) return '';
      const gt = l.filter(e => e.giant).map(e => e.s), no = l.filter(e => !e.giant).map(e => e.s);
      const a = gt.length ? `toutes les étapes géantes (${gt.slice(0, 3).join(', ')}${gt.length > 3 ? '…' : ''})` : '';
      const b = no.length ? `les étapes ${plages(no)}` : '';
      return `<small class="atl-note">Tombe sur ${[a, b].filter(Boolean).join(' et sur ')}.</small>`;
    };
    const rows = ord.map(t => {
      const m = meilleure(t), p0 = premiere(t), mine = g.SV.gear.filter(q => q.t === t), port = mine.filter(q => q.on).length, fr = g.SV.fr[t] || 0;
      const qui = noteRare(t);
      const ou = m ? `<span class="atl-lieu">${lieu(m)} · <em class="atl-part">${part(m, t)} de cette série</em></span>${barre(m.tier)}` : `<span class="atl-lieu">${p0 ? `À partir de l’étape <b>${p0.s}</b> · ${esc(g.WORLDS[p0.w][1])}` : 'Pas encore dans la campagne'}</span>`;
      return `<div class="atl-row${nT[t] ? ' mien' : ''}"><div class="atl-tx"><b>${esc(g.setN(t))}</b> <small>3 pièces : ${bonus(t)}</small>${ou}${qui}
<small class="atl-has">Tu en as : <b>${mine.length}</b>${port ? ` (${port} portée${port > 1 ? 's' : ''})` : ''} · <b>${fr}</b> fragment${fr > 1 ? 's' : ''}${nT[t] ? ` · <span class="atl-eqp">ton équipe en porte ${nT[t]}</span>` : ''}</small></div>
${m ? `<button class="btn atl-go" data-x="atlgo:${m.s}:${t}">J'y vais</button>` : `<button class="btn ghost atl-go" disabled>Étape ${p0 ? p0.s : '?'}</button>`}</div>`;
    }).join('');
    return h + `<div class="atl-list">${rows}</div><p class="atl-pied">Chaque étape donne une pièce au hasard parmi les 6 emplacements, dans l’une de ses séries. Plus l’étape est loin, plus les couleurs sont belles. « J'y vais » ouvre l’étape : appuie sur <b>Simuler</b>.</p>`;
  }

  function lignesUp() {
    const g = J(), team = equipe(), A = st();
    const tri = (a, b) => b.r - a.r || b.l - a.l || a.s - b.s;
    const pt = team.reduce((a, id) => a.concat(g.gearOf(id).sort((x, y) => x.s - y.s)), []);
    const autres = g.SV.gear.filter(q => q.on && !team.includes(q.on)).sort(tri), libres = g.SV.gear.filter(libre).sort(tri);
    /* « prêt » / « avec la fonte » : les fragments et les pièces à fondre sont communs à toute la série.
       On les attribue dans l'ordre de la liste (équipe d'abord) : une même réserve n'est jamais promise deux fois. */
    const reste = {}, prises = new Set(), etat = new Map();
    pt.concat(autres, libres).forEach(p => {
      if (p.r >= 3 || !g.SETS[p.t]) return;
      const need = g.FRC[p.r]; if (!(p.t in reste)) reste[p.t] = g.SV.fr[p.t] || 0;
      if (reste[p.t] >= need) { reste[p.t] -= need; etat.set(p.i, 'ok'); prises.add(p.i); return }
      if (prises.has(p.i)) return;                                     // déjà promise à la fonte d'une autre pièce
      const l = []; let n = reste[p.t];
      for (const q of fondables(p)) { if (n >= need) break; if (prises.has(q.i) || etat.has(q.i)) continue; l.push(q); n += FONTE[q.r] }
      if (n >= need) { l.forEach(q => prises.add(q.i)); reste[p.t] = n - need; etat.set(p.i, 'fo'); prises.add(p.i) }
    });
    const row = p => {
      const fr = g.SV.fr[p.t] || 0, max = p.r >= 3 || !g.SETS[p.t], need = max ? 0 : g.FRC[p.r], ok = etat.get(p.i) === 'ok', fo = etat.get(p.i) === 'fo';
      const w = p.on ? g.byId(p.on) : null;
      return `<button class="atl-it r${p.r}${A.sel === p.i ? ' on' : ''}${A.flash === p.i ? ' flash' : ''}" data-x="atls:${p.i}">${ico(p)}
<span class="atl-tx"><b>${esc(g.GS[p.s][0])} · ${esc(g.setN(p.t))}</b><small>${COULEURS[p.r]}${p.l ? ' +' + p.l : ''} · ${esc(g.gtxt(p))}</small></span>
<span class="atl-nx">${max ? coul(3) + '<small>au maximum</small>' : `<em class="c${p.r + 1}">→ ${COULEURS[p.r + 1]}</em><small class="${ok ? 'ok' : fo ? 'fo' : ''}">${fr}/${need}${ok ? ' prêt' : fo ? ' avec la fonte' : ''}</small>`}</span>
${w ? `<span class="atl-who" title="Porté par ${esc(w.name)}">${g.pic(w)}</span>` : '<span class="atl-who libre">libre</span>'}</button>`;
    };
    const bloc = (t, l) => l.length ? `<h4 class="atl-h">${t} <small>${l.length}</small></h4>` + l.map(row).join('') : '';
    const h = bloc('Portés par ton équipe', pt) + bloc('Portés par tes autres dragons', autres) + bloc('Libres', libres);
    return h ? `<p class="atl-tip">Les fragments sont communs à toute une série : « prêt » n’apparaît que sur les modules que ta réserve peut vraiment payer.</p>` + h :'<p class="sub">Aucun module pour l’instant. Les modules se gagnent au Donjon, à la Caverne, en Expédition, aux épreuves ou à la forge.</p>';
  }

  function carte() {
    const g = J(), A = st(), p = A.sel != null ? piece(A.sel) : null;
    if (!p) return `<section class="atl-card atl-none"><p class="sub">Touche un module pour voir comment le faire monter de couleur.</p></section>`;
    const max = p.r >= 3 || !g.SETS[p.t], fr = g.SV.fr[p.t] || 0, need = max ? 0 : g.FRC[p.r], w = p.on || null;
    const m = null, up = g.upCost(p), sN = esc(g.setN(p.t)),
      srcF = t => t === 10 || t === 8 ? 'de l’Expédition' : t === 11 ? 'du Donjon et des épreuves' : 'de la fonte des modules libres';
    let h = `<div class="atl-ch">${ico(p, 'xl')}<div><b>${esc(g.GS[p.s][0])} ${esc(g.SETS[p.t] ? g.SETS[p.t][0] : '')}</b><small>${COULEURS[p.r]}${p.l ? ' +' + p.l : ''} · ${w ? 'porté par ' + esc(nomD(w)) : 'libre'}</small></div><button class="atl-xx" data-x="atlx" aria-label="Fermer">×</button></div>`;
    let lien = true;                                    // bouton « Fragments … : étape N » en bas (sauf s'il est déjà l'action principale)
    if (max) {
      h += `<p class="atl-big">${coul(p.r)} <span>couleur maximale</span></p>`;
    } else {
      // avant -> après : changement temporaire du rang, toujours remis (try / finally)
      const av = { m: g.gval(p), s: g.gsec(p), pu: w ? g.pOwn(w) : 0 }; let ap;
      try { p.r++; ap = { m: g.gval(p), s: g.gsec(p), pu: w ? g.pOwn(w) : 0 } } finally { p.r-- }
      const k1 = g.GS[p.s][1], k2 = g.SETS[p.t][1];
      const ligne = (n, a, b, txt) => `<tr><th>${n}</th><td>${txt(a)}</td><td>→</td><td>${txt(b)}</td></tr>`;
      h += `<p class="atl-big">${coul(p.r)} <span>→</span> ${coul(p.r + 1)}</p>
<div class="atl-cmpz"><div class="atl-dd">${ico(p)}<span>→</span>${ico(Object.assign({}, p, { r: p.r + 1 }))}</div>
<table class="atl-cmp"><tbody>${ligne('Statistique', av.m, ap.m, v => g.fmt(k1, v))}${ligne('Série ' + sN, av.s, ap.s, v => g.fmt(k2, v))}${w ? `<tr class="pu"><th>Puissance ${window.deNom ? deNom(esc(nomD(w))) : 'de ' + esc(nomD(w))}</th><td>${ent(av.pu)}</td><td>→</td><td>${ent(ap.pu)}</td></tr>` : ''}</tbody></table></div>`;
      // L'étape à faire maintenant, juste sous le coût : jamais cachée par un bouton collant.
      let pas = `<p class="atl-cout">Coût : <b>${need} fragments ${sN}</b> · tu en as <b>${fr}</b></p><span class="atl-jg"><i style="width:${Math.min(100, Math.round(fr / need * 100))}%"></i></span>`;
      const monte = (cls) => `<button class="btn ${cls}" data-x="atlup:${p.i}"${fr < need ? ' disabled' : ''}>Passer en ${COULEURS[p.r + 1]}</button>`;
      const l = fr < need ? choixFonte(p) : [];
      if (fr >= need) pas += monte('big atl-main');
      else if (l.length) {
        const n = valFonte(l), ass = fr + n >= need, pl = l.length > 1;
        pas += `<div class="atl-fo"><p><b>Il te manque ${need - fr} fragment${need - fr > 1 ? 's' : ''}.</b> Tu peux fondre ${pl ? 'ces ' + l.length + ' modules libres' : 'ce module libre'} de la série ${sN} (couleur égale ou plus basse, jamais renforcé${pl ? 's' : ''}). Un module fondu disparaît.</p>
<ul>${l.map(q => `<li class="${q.r ? 'coul' : ''}">${ico(q)}<span>${esc(g.GS[q.s][0])} · ${COULEURS[q.r]} <small>+${FONTE[q.r]}</small>${q.r ? ' <em>module ' + COULEURS[q.r] + ' : tu pourrais le porter</em>' : ''}</span></li>`).join('')}</ul>
<button class="btn big atl-main" data-x="atlfo:${p.i}">Fondre ${pl ? 'ces ' + l.length + ' modules' : 'ce module'} (+${n} fragments)</button>${ass ? '' : `<small class="atl-fo-n">Ça ne suffira pas encore : il en manquera ${need - fr - n}.</small>`}</div>` + monte('ghost atl-sec');
      } else {
        pas += `<p class="atl-manque">Il te manque <b>${need - fr} fragment${need - fr > 1 ? 's' : ''} ${sN}</b>. Ils viennent ${srcF(p.t)}.</p>`
          + (m ? `<button class="btn big atl-main" data-x="atlgo:${m.s}:${p.t}">Chercher des fragments ${sN} : étape ${m.s}</button>` : '') + monte('ghost atl-sec');
        lien = !m;
      }
      h += `<div class="atl-step">${pas}</div>`;
    }
    const eq = !w && window.Equip ? `<button class="btn ghost" data-x="atleq:${p.i}">Équiper sur un dragon</button>` : '';
    h += `<div class="atl-more"><button class="btn ghost" data-x="atlrf:${p.i}"${p.l >= 5 || g.SV.steel < up ? ' disabled' : ''}>${p.l >= 5 ? 'Renforcement max (+5)' : `Renforcer +${p.l + 1} · ${up} acier`}</button>`
      + (m && lien ? `<button class="btn ghost" data-x="atlgo:${m.s}:${p.t}">Fragments ${sN} : étape ${m.s}</button>` : '') + eq + `</div>
<p class="atl-aide">${g.SV.steel} acier · Renforcer : +20 % des statistiques du module, sans changer sa couleur. Les fragments de série viennent de l’Expédition, du Donjon, des épreuves, ou de la fonte des modules.</p>`;
    return `<section class="atl-card">${h}</section>`;
  }

  function vue() {
    const g = J(), A = st();
    if (A.sel != null && !piece(A.sel)) A.sel = null;
    A.go = null;
    const back = A.from === 'equip' ? ['equip', 'Équipement'] : A.from === 'camp' ? ['camp', 'Campagne'] : ['home', 'Menu'];
    const inv = g.SV.gear.length;
    const tabs = `<div class="atl-tabs" role="tablist"><button class="atl-tab${A.tab === 'ou' ? ' on' : ''}" data-x="atlt:ou" role="tab">Où trouver les modules</button><button class="atl-tab${A.tab === 'up' ? ' on' : ''}" data-x="atlt:up" role="tab">Améliorer</button></div>
<p class="atl-res"><span>${g.SV.sim} carte${g.SV.sim > 1 ? 's' : ''} de simulation</span><span>${g.SV.steel} acier</span><span class="${inv >= INV_MAX - 6 ? 'plein' : ''}">Inventaire ${inv}/${INV_MAX}</span></p>${A.msg ? `<p class="toast atl-msg">${A.msg}</p>` : ''}`;
    const corps = A.tab === 'up' ? `<div class="atl-up${A.sel != null ? ' sel' : ''}"><div class="atl-list">${lignesUp()}</div>${carte()}</div>` : ongletModules();
    plan();
    return g.nav('Atelier des modules', back[0], back[1]) + `<div class="atl atl-on-${A.tab}"><div class="atl-in">${tabs}${corps}</div></div>`;
  }

  /* ---------- fiche d'étape (campagne), quand on vient de l'Atelier ----------
     Les boutons « Simuler ×1 / ×5 » du jeu sont remontés tout en haut de la fiche, avec un retour à l'Atelier. */
  function decore(h) {
    if (!J) return h;
    const g = J(), A = st();
    if (g.S.screen !== 'camp' || !A.go) return h;
    if (g.S.stage !== A.go) { A.go = null; return h }
    let d; try { d = g.stageDef(A.go) } catch (e) { return h }
    const ti = `<h2>${d.title}</h2>`, i = h.indexOf(ti); if (i < 0) return h;
    const m = h.match(/<div class="simb">[\s\S]*?<\/div>/), simb = m ? m[0] : '';
    if (m) h = h.replace(simb, '');
    const e = etapes().find(x => x.s === A.go), pt = e && A.t != null ? part(e, A.t) : '';
    const quoi = A.t != null && g.SETS[A.t] ? `on cherche : <b>${esc(g.setN(A.t))}</b>${pt && pt !== 'toutes les pièces' ? ` (ici ${pt})` : ''}` : 'on cherche des modules';
    const inv = g.SV.gear.length, plein = inv >= INV_MAX - ALERTE;
    const alerte = plein ? `<p class="atl-plein">Inventaire ${inv >= INV_MAX ? 'plein' : 'presque plein'} : au-delà de ${INV_MAX}, chaque nouvelle pièce recycle en acier ta pièce libre la plus faible. Fonds d’abord tes pièces en trop à l’Atelier.</p>` : '';
    const rec = A.rec && A.rec.n ? `<p class="atl-plein">${A.rec.n} pièce${A.rec.n > 1 ? 's' : ''} libre${A.rec.n > 1 ? 's' : ''} recyclée${A.rec.n > 1 ? 's' : ''} : +${A.rec.a} acier (compté dans les gains).</p>` : '';
    const bloc = `<div class="atl-go-b"><div class="atl-go-h"><button class="btn ghost" data-x="atlo">← Atelier</button><span>${quoi} · <span class="${plein ? 'atl-inv-p' : ''}">inventaire ${inv}/${INV_MAX}</span></span></div>${simb}${alerte}${rec}</div>`;
    const j = h.indexOf(ti);
    return h.slice(0, j + ti.length) + bloc + h.slice(j + ti.length);
  }

  /* ---------- entrées ---------- */
  /* appelé par stageLoot (patch) quand l'inventaire plein a fait recycler une pièce libre : n acier */
  function recy(n) { if (!J || !(n > 0)) return; try { const A = st(); A.rec = A.rec || { n: 0, a: 0 }; A.rec.n++; A.rec.a += n } catch (e) { } }
  const bouton = () => { if (J) st().go = null; return '<button class="btn ghost hot" data-x="atlo">Atelier</button>' };
  const carteAccueil = () => '<button class="mbtn" data-x="atlo"><b>Atelier des modules</b><span>Trouver et améliorer tes modules</span></button>';
  /* Dans l'écran Équipement (equip.js, pas modifié) : un bouton « Atelier » sous « Équiper le meilleur »,
     et « Améliorer à l'Atelier » dans la fiche d'une pièce. On ajoute ces boutons au texte rendu par Equip.vue. */
  function habilleEquip() {
    const E = window.Equip; if (!E || E.__atl) return;
    const v0 = E.vue; E.__atl = 1;
    E.vue = function () {
      let h = v0.apply(this, arguments);
      try {
        h = h.replace('aria-label="Rareté">', 'aria-label="Couleur">').replace('>Raretés</option>', '>Couleurs</option>');
        h = h.replace('<p class="eq-regle">', '<button class="btn atl-eqb" data-x="atlo">Atelier : où trouver et améliorer les modules</button><p class="eq-regle">');
        const S = J().S, sel = S.eq && S.eq.sel;
        if (sel != null && piece(sel)) h = h.replace('<div class="eq-more">', `<button class="btn atl-eqb" data-x="atlo:up:${sel}">Améliorer à l’Atelier</button><div class="eq-more">`);
      } catch (e) { }
      return h;
    };
  }

  /* ---------- mise en page (comme equip.js : hauteur calée sur l'écran, zoom des petits écrans annulé) ---------- */
  const plan = () => { if (!plan.f) plan.f = requestAnimationFrame(() => { plan.f = 0; ajuste() }) };
  const zoomDe = el => { let z = 1; for (let e = el.parentElement; e; e = e.parentElement) { const v = parseFloat(getComputedStyle(e).zoom); if (v && v !== 1) z *= v } return z };
  function ajuste() {
    const w = document.querySelector('.atl'); if (!w) return;
    w.style.zoom = ''; const z0 = zoomDe(w); if (z0 < .99) w.style.zoom = (1 / z0).toFixed(4);
    const DE = document.documentElement, rot = DE.classList.contains('rot'), H = rot ? innerWidth : innerHeight;
    const r = w.getBoundingClientRect(), haut = rot ? innerWidth - r.right : r.top;
    w.style.height = Math.max(240, H - haut - 2) + 'px';
    const f = document.querySelector('.atl-it.flash'); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'nearest' });
  }

  const T = TEINTES;
  const CSS = `
.gic.r1,.gs.r1,.gi.r1,.eq-sl.r1,.eq-it.r1,.bt-eq.r1,.atl-it.r1{--g:${T[1]}!important}.eq-rep i.r1{background:${T[1]}!important}
.bt-g:not(.bt-eq)>.gic.r1,.gic.gsim{--g:#5b95ff!important}
.atl{box-sizing:border-box;width:100%;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:6px 10px 14px}
.atl-in{max-width:1180px;margin:0 auto;width:100%;box-sizing:border-box}
.atl-tabs{position:sticky;top:0;z-index:3;display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:4px 0 6px;background:linear-gradient(#150e2c 80%,rgba(21,14,44,0))}
.atl-tab{all:unset;box-sizing:border-box;text-align:center;min-height:46px;padding:10px;border-radius:12px;font:800 15px Inter,system-ui,sans-serif;background:rgba(255,255,255,.07);border:1px solid var(--line);cursor:pointer}
.atl-tab.on{background:var(--gold);color:#1c1238;border-color:var(--gold)}
.atl-tab:focus-visible,.atl-it:focus-visible,.atl-xx:focus-visible{outline:3px solid var(--gold);outline-offset:2px}
.atl-res{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;color:var(--muted);margin:2px 0 6px}.atl-res .plein{color:#ff9d8a;font-weight:700}
.atl-msg{margin:4px 0 8px;font-size:13px;padding:7px 10px}
.atl-cons{border-radius:14px;padding:10px 12px;margin:0 0 10px;background:linear-gradient(120deg,rgba(106,63,208,.45),rgba(192,57,43,.35));border:1px solid rgba(255,209,102,.45)}
.atl-cons p{margin:0 0 6px;font-size:14px;line-height:1.4}.atl-cons .btn{margin:8px 0 0;width:100%}
.atl-list{display:grid;gap:6px;align-content:start}
.atl-row{display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:12px;background:rgba(16,10,32,.78);border:1px solid var(--line)}
.atl-row.mien{border-color:rgba(124,242,163,.55)}
.atl-tx{flex:1;min-width:0;display:grid;gap:2px;line-height:1.25}.atl-tx>b{font-size:15px}.atl-tx small{font-size:12px;color:var(--muted)}
.atl-row .atl-tx>small:first-of-type{font-size:12px}
.atl-lieu{font-size:13px}.atl-lieu b{color:var(--gold)}.atl-note{font-style:italic}.atl-has b{color:var(--ink)}.atl-eqp{color:#7cf2a3}
.atl-go{flex:none;min-height:46px;min-width:96px;width:auto;margin:0;padding:6px 14px}
.atl-bar{display:flex;height:8px;border-radius:99px;overflow:hidden;background:rgba(255,255,255,.08);margin:3px 0 1px;max-width:340px}
.atl-bar i{display:block;height:100%}.atl-bar i.c0{background:${T[0]}}.atl-bar i.c1{background:${T[1]}}.atl-bar i.c2{background:${T[2]}}.atl-bar i.c3{background:${T[3]}}
.atl-pc{display:flex;flex-wrap:wrap;gap:2px 9px;font-size:11px!important}
.c0{color:${T[0]}}.atl .c1,.atl-pc .c1{color:${T[1]}}.atl .c2{color:${T[2]}}.atl .c3{color:${T[3]}}
.atl-pied{font-size:12px;color:var(--muted);margin:10px 2px 0;line-height:1.4}
.atl-h{margin:10px 0 2px;font:800 12px Inter,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}.atl-h small{opacity:.7}
.atl-it{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:8px;min-height:52px;padding:4px 8px;border-radius:10px;background:rgba(16,10,32,.78);border-left:5px solid var(--g,${T[0]});cursor:pointer;min-width:0}
.atl-it.r2{--g:${T[2]}}.atl-it.r3{--g:${T[3]}}.atl-it.on{background:rgba(255,209,102,.2);box-shadow:inset 0 0 0 2px var(--gold)}
.atl-it.flash{animation:atlfl 1.2s ease-out 2}
@keyframes atlfl{0%{box-shadow:0 0 0 0 var(--g),inset 0 0 30px var(--g)}100%{box-shadow:0 0 0 14px transparent,inset 0 0 0 transparent}}
.atl-it .atl-tx b{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.atl-it .atl-tx small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.atl-nx{flex:none;display:grid;text-align:right;line-height:1.2;min-width:74px}.atl-nx em{font-style:normal;font-weight:800;font-size:13px}.atl-nx small{font-size:11px;color:var(--muted)}
.atl-nx small.ok{color:#7cf2a3;font-weight:700}.atl-nx small.fo{color:#ffd166}
.atl-who{flex:none;width:32px;height:32px;display:grid;place-items:center}.atl-who .por{width:32px;height:32px}.atl-who.libre{font-size:11px;color:var(--muted)}
.atl-ic{position:relative;width:36px;height:36px;border-radius:9px;padding:6px;box-sizing:border-box;flex:none}.atl-ic svg{width:100%;height:100%}
.atl-ic i{position:absolute;right:-5px;bottom:-5px;font:800 11px/1 Inter,sans-serif;font-style:normal;padding:2px 3px;border-radius:6px;background:#1c1238;color:#fff}
.atl-ic.xl{width:52px;height:52px;padding:9px}
.atl-up{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,380px);gap:10px;align-items:start}
.atl-card{position:sticky;top:58px;border-radius:14px;padding:10px 12px;background:#1a1133;border:1px solid var(--gold);box-shadow:0 0 0 2px rgba(255,209,102,.25)}
.atl-card.atl-none{border-color:var(--line);box-shadow:none;text-align:center;background:rgba(16,10,32,.7)}
.atl-ch{display:flex;gap:10px;align-items:flex-start}.atl-ch>div{flex:1;min-width:0;display:grid;line-height:1.25}.atl-ch b{font-size:15px}.atl-ch small{font-size:12px;color:var(--muted)}
.atl-xx{all:unset;flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:10px;font-size:26px;cursor:pointer;background:rgba(255,255,255,.08)}
.atl-big{font:400 30px/1.1 Anton,Impact,sans-serif;letter-spacing:.02em;margin:10px 0 4px;text-align:center}.atl-big span{color:var(--muted);font-size:20px}
.atl-c{font-weight:400}.atl-c.c0{color:${T[0]}}.atl-c.c1{color:${T[1]}}.atl-c.c2{color:${T[2]}}.atl-c.c3{color:${T[3]}}
.atl-dd{display:flex;justify-content:center;align-items:center;gap:12px;margin:2px 0 6px;color:var(--muted)}
.atl-cmp{width:100%;border-collapse:collapse;font-size:13px;margin:2px 0}.atl-cmp th{text-align:left;font-weight:600;color:var(--muted);padding:2px 0}
.atl-cmp td{text-align:right;padding:2px 3px;font-variant-numeric:tabular-nums;white-space:nowrap}.atl-cmp td:nth-child(3){color:var(--muted);text-align:center}.atl-cmp td:last-child{color:#7cf2a3;font-weight:700}
.atl-cmp tr.pu th,.atl-cmp tr.pu td{font-weight:800;border-top:1px solid var(--line);padding-top:4px}
.atl-cout{font-size:13px;margin:8px 0 3px}.atl-jg{display:block;height:8px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden}.atl-jg i{display:block;height:100%;background:var(--gold)}
.atl-fo{margin:8px 0 0;padding:8px;border-radius:10px;background:rgba(255,209,102,.1);border:1px solid rgba(255,209,102,.4)}.atl-fo p{font-size:12px;margin:0 0 4px;line-height:1.35}
.atl-fo ul{list-style:none;margin:0 0 4px;padding:0;display:flex;flex-wrap:wrap;gap:6px}.atl-fo li{display:flex;align-items:center;gap:5px;font-size:12px}.atl-fo li .atl-ic{width:28px;height:28px;padding:4px}.atl-fo small{color:#7cf2a3;font-weight:700}
.atl-card .btn{width:100%;margin:6px 0 0;min-height:46px}
.atl-card:not(.atl-none){display:flex;flex-direction:column}
.atl-ch{order:0}.atl-big{order:1}.atl-cmpz{order:2}.atl-step{order:3}.atl-more{order:4}.atl-aide{order:5}
.atl-card .btn.atl-main{font-size:16px;line-height:1.2}.atl-card .btn.atl-sec{min-height:40px;font-size:13px;opacity:.85}
.atl-fo li.coul span{color:#ffd166}.atl-fo li em{font-style:normal;font-size:11px;color:#ff9d8a}
.atl-fo-n{display:block;font-size:11px;color:var(--muted);margin-top:3px}
.atl-manque{font-size:13px;margin:8px 0 0;line-height:1.35}
.atl-tip{font-size:11px;color:var(--muted);margin:2px 2px 4px;line-height:1.35}
.atl-part{font-style:normal;color:var(--muted);font-size:12px}
.atl-cb{display:grid;gap:6px}.atl-cons .atl-cb .btn{margin:2px 0 0}
.atl-plein{margin:6px 0 0;font-size:12px;line-height:1.35;color:#ff9d8a}.atl-inv-p{color:#ff9d8a;font-weight:700}
.atl-more{display:grid;grid-template-columns:1fr 1fr;gap:6px}.atl-more .btn{font-size:12px;min-height:44px;padding:6px 8px}
.atl-aide{font-size:11px;color:var(--muted);margin:6px 0 0;line-height:1.35}
.atl-eqb{width:100%;margin:6px 0 0;min-height:42px;font-size:13px}
.atl-go-b{position:sticky;top:0;z-index:4;margin:4px 0 8px;padding:6px 8px;border-radius:12px;background:#22184a;border:1px solid var(--gold);box-shadow:0 6px 14px rgba(0,0,0,.45)}
.atl-go-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--muted)}.atl-go-h b{color:var(--gold)}
.atl-go-h .btn{width:auto;margin:0;min-height:40px;padding:4px 12px;font-size:13px}
.atl-go-b .simb{margin:6px 0 0}.atl-go-b .simb .btn{min-height:44px;flex:1 1 110px;margin:0;font-size:15px}
@media (max-width:899px){
 .atl-up{grid-template-columns:minmax(0,1fr)}
 .atl-up>.atl-card.atl-none{display:none}
 .atl-up>.atl-card{position:fixed;z-index:20;inset:max(6px,var(--st,0px)) max(6px,var(--sr,0px)) 6px max(6px,var(--sl,0px));overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;max-width:560px;margin:0 auto}
 html.rot .atl-up>.atl-card{inset:6px}
}
html.short .atl{padding:3px 6px 10px}html.short .atl-tab{min-height:44px;padding:8px}html.short .atl-cons{padding:8px 10px}
html.short .atl-row{padding:6px 8px}
html.short .atl-step{order:2}html.short .atl-cmpz{order:3}html.short .atl-big{margin:4px 0 2px;font-size:26px}
@media (max-height:500px){.atl-step{order:2}.atl-cmpz{order:3}.atl-big{margin:4px 0 2px;font-size:26px}}
`;
  function init(f) {
    J = f;
    let s = document.getElementById('atl-css');
    if (!s) { s = document.createElement('style'); s.id = 'atl-css'; s.textContent = CSS }
    (document.head || document.documentElement).appendChild(s);      // toujours en dernier (teinte du rang 1)
    if (!init.ok) { init.ok = 1; addEventListener('resize', plan) }
    habilleEquip();
  }
  // Après l'init des autres modules (Equip, Butin posent leur style à leur init) : remettre notre feuille en dernier.
  addEventListener('load', () => { const s = document.getElementById('atl-css'); if (s) (document.head || document.documentElement).appendChild(s); habilleEquip() });

  window.Atelier = {
    init, x, vue, decore, bouton, carte: carteAccueil, recy, COULEURS, TEINTES, FONTE, CHANCES,
    // pour les essais : calculs purs, sans rien changer
    _etapes: () => etapes(), _meilleure: t => meilleure(t), _choixFonte: i => { const p = piece(i); return p ? choixFonte(p).map(q => q.i) : [] }
  };
})();
