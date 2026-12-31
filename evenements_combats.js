/* Défis du calendrier. Les effets vivent sur le combat en cours, jamais sur
   les fiches du bestiaire ni dans la sauvegarde. Les gains sont gérés à part. */
(() => {
  'use strict';
  let trouver;
  const init = lire => { trouver = lire('byId') };
  const hebdo = [25, 50, 78], mensuel = [35, 60, 85];
  const seigneurs = ['pyrrhos', 'nerys', 'sylvaris', 'astrae', 'nihil'];
  const noms = ['Pyrrhos', 'Nérys', 'Sylvaris', 'Astraé', 'Nihil'];
  const mensuels = new Set(['eclipse', 'miroirs', 'guerre', 'abys']);
  const racine = id => id === 'ronce' || id === 'lierre';
  const pirate = id => id === 'harpon' || id === 'forban';
  const DELAI = 10, BRECHE = 25, SOIN = .12, FOUDRE = .85;
  const arr = x => Math.round(x * 1000) / 1000;
  // Multiplicateurs de PV puis d'ATQ pour les trois paliers. Une vague de
  // deux assaillants doit rester dangereuse face à cinq dragons. Les chefs
  // qui comptent sur la vitesse, le soin ou un délai ont moins de PV.
  const puissance = {
    fournaise: [[1.72, 2.34, 3.65], [1.38, 1.85, 2.79]],
    naufrage:  [[1.03, 1.15, 1.49], [.88, 1.14, 1.52]],
    foret:     [[1, 1.37, 2.65], [.89, 1.12, 2.32]],
    tempete:   [[.68, .94, 1.38], [.74, .96, 1.31]],
    siege:     [[1.72, 2.51, 4], [1.51, 2.04, 3.36]],
    marche:    [[1.13, 1.18, 1.92], [.96, 1, 1.45]],
    eclipse:   [[.75, 1.17, 1.52], [.75, 1.02, 1.32]],
    miroirs:   [[1.03, 1.07, 1.11], [1.02, 1.04, 1.06]],
    guerre:    [[1.46, 1.93, 1.97], [1.16, 1.52, 1.52]],
    abys:      [[.5, .76, 1.50], [.5, .62, 1.21]]
  };

  function preparer(id, tier, equipe) {
    if (!Number.isInteger(tier) || tier < 0 || tier > 2) throw RangeError('Palier de défi inconnu');
    const niveau = (mensuels.has(id) ? mensuel : hebdo)[tier];
    if (!Object.hasOwn(puissance, id)) throw RangeError('Défi inconnu');
    const pv = puissance[id][0][tier], atk = puissance[id][1][tier];
    const waves = [], caps = [];
    const defi = { id, tier, tours: 0, sansSoin: id === 'fournaise' };
    const vague = (titre, ...composition) => {
      caps.push(titre);
      waves.push(composition.map((x, i) => ({ ...x, k: waves.length * 10 + i + 1 })));
    };
    // mkUnit ajoute lui-même les multiplicateurs de chef. hx/ax modulent la
    // puissance du palier tandis que eh/gh donnent sa durée propre au duel.
    function unite(dragon, vie = 1, force = 1, vitesse = 0) {
      return {
        id: dragon, l: niveau, s: tier * 2, hx: arr(pv * vie), ax: arr(atk * force),
        g: { hp: 0, atk: 0, def: 0, spd: tier * 9 + vitesse }
      };
    }
    function chef(dragon, endurance, force = 1, vitesse = 0) {
      return { ...unite(dragon, 1, force, vitesse), boss: true, eh: endurance, s: 1 + tier * 2, en0: tier * 12 };
    }
    switch (id) {
      case 'fournaise':
        vague('Les premières braises', unite('gobelin', .76, .68), unite('scorie', .76, .65));
        vague('Les chiens de lave', unite('salamandre', .78, .68), unite('orque', .78, .66));
        vague('La garde du volcan', unite('fumerolle', .8, .71), unite('golem', .78, .66));
        vague('Les ailes de cendre', unite('pyroclaste', .84, .74), unite('brasero', .84, .72));
        vague('Le maître des flammes', chef('ignis', 2, .82), unite('scorie', .82, .72));
        break;
      case 'naufrage':
        defi.coque = 100;
        vague('Les corsaires de Sarn', chef('sarn', 2, .86), unite('harpon', 1.22, .89),
          unite('forban', 1.28, .9), ...(tier ? [unite('givreux', .9, .8)] : []));
        break;
      case 'foret':
        // Sylvanok vient du Donjon. On tempère sa vitesse de boss pour que
        // le joueur puisse briser le lien avec les deux racines à temps.
        vague('Les racines du cœur maudit', chef('dj_sylvanok', 2.45, .68, -88),
          unite('ronce', 1.08, .92), unite('lierre', 1.08, .92), ...(tier === 2 ? [unite('cobra', .82, .92)] : []));
        break;
      case 'tempete':
        vague('Le cœur de l’orage', chef('fulgur', 3.8, .97), unite('prisme', .92, .91),
          unite('lueur', .92, .9), ...(tier ? [unite('clairon', .88, .85)] : []));
        break;
      case 'siege':
        vague('La herse', unite('gobelin', .8, .7), unite('orque', .8, .7), unite('lancier', .8, .7));
        vague('La cour intérieure', unite('chevalier', .84, .75), unite('mage', .86, .76), unite('chasseur', .84, .75));
        vague('Le dernier rempart', chef('orquechef', 1.9, .86), unite('sentinelle', .9, .81),
          unite('necro', .87, .78), ...(tier === 2 ? [unite('lancier', .76, .68)] : []));
        break;
      case 'marche':
        vague('Les oubliés', chef('nocturne', 1.8), unite('miasme'),
          unite('suie'), unite('rocaille'), ...(tier ? [unite('hantise')] : []));
        break;
      case 'eclipse':
        seigneurs.forEach((nom, i) => vague(noms[i], chef(nom, 2.4 + .25 * i, .77 + .025 * i)));
        break;
      case 'miroirs': {
        defi.hp = Math.round((pv - 1) * 100);
        defi.atk = Math.round((atk - 1) * 100);
        vague('Les reflets', ...(equipe || []).slice(0, 5).map(({ id, l, s, g }) =>
          ({ id, l, s, g: g ? { ...g } : 0, hx: pv, ax: atk })));
        break;
      }
      case 'guerre': {
        const fronts = [
          ['L’avant-garde', 'pyroclaste', 'forban', 'givreux', 'salamandre', 'lancier'],
          ['Les gardiens du sanctuaire', 'sequoia', 'moussu', 'mycelia', 'orfeo', 'prisme'],
          ['Les anciens', 'erebe', 'nocturne', 'calcine', 'gnomon', 'abysse']
        ];
        const [titre, meneur, ...garde] = fronts[tier];
        vague(titre, chef(meneur, 1.75, 1.06), ...garde.map(x => unite(x, .92, .94)));
        break;
      }
      case 'abys':
        vague('La garde impériale', unite('sentinelle', .92, .75), unite('necro', .92, .8), unite('chevalier', .9, .77));
        vague('Abysmalis, le chasseur', chef('chasseur', 3.3, 1.1), unite('assassin', .98, .83));
        vague('Abysmalis, le dragon', { ...chef('dj_abysmalis', 4.6, .8, -62), giant: true, gh: 4.6 });
        break;
    }
    if (trouver && waves.some(w => w.some(x => !trouver(x.id)))) throw Error('Bestiaire du défi incomplet');
    return { waves, extra: { evtDefi: defi, xd: { caps } } };
  }

  function finTour(g, u, { heal, log, dmg, pop }) {
    const d = g?.evtDefi;
    if (!d || g.over || d.verdict != null || d.dernierTour === g.turn) return;
    d.dernierTour = g.turn;
    // v356 : un face-à-face de protecteurs durait des centaines de tours. Passé 200 tours dans une vague, l'adversaire s'épuise.
    const trop = g.turn - (g.t0 || 0) - 200;
    if (trop > 0 && u.team === 1 && !u.dead) {
      u.sh = 0;
      dmg(u, Math.round(u.max * Math.min(.25, .05 + trop * .002)), false, 'épuisement', u);
    }
    if (d.id === 'naufrage') {
      if (u.team === 1 && !u.dead && pirate(u.tpl.id)) {
        d.coque = Math.max(0, d.coque - BRECHE);
        pop(u, 'BRÈCHE', 'debuff');
        log(`La coque perd ${BRECHE} %. Il reste ${d.coque} %.`);
        if (!d.coque) { d.verdict = 1; log('Le navire sombre.') }
      } else if (u.team === 0 && ++d.tours >= DELAI && g.units.some(x => !x.team && !x.dead)) {
        d.verdict = 0;
        log('Le navire a rejoint la côte !');
      }
    } else if (d.id === 'foret' && u.team === 1 && !u.dead && racine(u.tpl.id)) {
      const boss = g.units.find(x => x.team === 1 && x.boss && !x.dead);
      if (boss && boss.hp < boss.max) {
        const avant = boss.hp;
        heal(boss, SOIN, u);
        if (boss.hp > avant) log(`${u.tpl.name} rend ${boss.hp - avant} PV à Sylvanok.`);
      }
    } else if (d.id === 'tempete' && u.team === 0) {
      const boss = g.units.find(x => x.team === 1 && x.tpl.id === 'fulgur' && !x.dead);
      if (!boss || ++d.tours < DELAI) return;
      d.tours = 0;
      pop(boss, 'DÉCHARGE', 'info');
      for (const cible of g.units) {
        if (cible.team === 0 && !cible.dead) dmg(cible, Math.round(cible.max * FOUDRE), false, 'foudre', boss);
      }
      log('La tempête frappe toute ton équipe !');
    }
  }

  function objectif(g, d) {
    const n = 1 + g.wave;
    switch (d.id) {
      case 'naufrage': return d.coque ? `Coque ${d.coque} % · ${d.tours}/${DELAI} tours` : 'Navire perdu';
      case 'tempete': return g.units.some(u => u.team && !u.dead && u.tpl.id === 'fulgur')
        ? `Décharge dans ${DELAI - d.tours} tour${DELAI - d.tours === 1 ? '' : 's'}` : 'Orage dissipé';
      case 'foret': {
        const sources = g.units.filter(u => u.team && !u.dead && racine(u.tpl.id));
        if (!g.units.some(u => u.team && !u.dead && u.boss)) return 'Sylvanok vaincu';
        return sources.length ? sources.map(u => u.tpl.name).join(' + ') + ' · soin 12 %' : 'Racines détruites';
      }
      case 'fournaise': return `Vague ${n}/5 · aucun soin entre vagues`;
      case 'siege': return `Siège ${n}/3 · ${g.xd.caps[g.wave]}`;
      case 'marche': return 'Dragons communs et rares';
      case 'eclipse': return `Éclipse ${n}/5 · ${noms[g.wave]}`;
      case 'miroirs': return `Reflets · PV +${d.hp} % · ATQ +${d.atk} %`;
      case 'guerre': return `Front ${d.tier + 1}/3 · ${g.xd.caps[0]}`;
      case 'abys': return `Phase ${n}/3 · ${['La garde', 'Le chasseur', 'Le dragon'][g.wave]}`;
      default: return '';
    }
  }

  // Réutiliser la première ligne du journal évite de couvrir une jauge sur
  // mobile, et respecte les masquages de l’interface pendant les cinématiques.
  function decore(html, g) {
    const d = g?.evtDefi;
    if (!d || g.over) return html;
    const texte = objectif(g, d);
    if (!texte) return html;
    const danger = (d.id === 'naufrage' && d.coque <= 25) || (d.id === 'tempete' && d.tours >= DELAI - 2);
    const ligne = `<li style="color:${danger ? '#ff9b80' : '#ffe09c'}">${texte}</li>`;
    return html.replace(/(<ol class="logbox">)([\s\S]*?)<\/ol>/, (bloc, entete, journal) =>
      entete + ligne + journal.split('</li>').slice(0, 2).filter(Boolean).map(s => s + '</li>').join('') + '</ol>');
  }
  window.EvenementsCombats = Object.freeze({ init, preparer, finTour, decore });
})();
