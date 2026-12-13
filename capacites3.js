/* Arène des Dragons — 3ème capacité hors ultime (special2) sur 10 dragons emblématiques + animations 3D dédiées.
   Fichier autonome : sans lui, les dragons gardent leurs 3 capacités classiques. */
(function () {
  'use strict';

  function init(ev) {
    const _ = c => ev(c);
    const byId = _('byId'), hit = _('hit'), foes = _('foes'), allies = _('allies'),
      addEff = _('addEff'), heal = _('heal'), shield = _('shield'), tm = _('tm'),
      en = _('en'), dispel = _('dispel'), cleanse = _('cleanse'), RND = () => _('RND')();

    const SP2 = {
      brasero: {
        n: 'Nova de Braise', cd: 4, t: 'allEnemies',
        d: '115% de dégâts à tous, BRÛLURE (2 tours) et +15% de jauge de tour.',
        f: u => { foes(u).forEach(x => { if (hit(u, x, 1.15).ok) addEff(x, 'burn', 2) }); tm(u, 15, 1) },
        a: ['quake', { c: ['#ff5a1f', '#ffd166'] }]
      },
      pyroclaste: {
        n: 'Éruption Tellurique', cd: 4, t: 'allEnemies',
        d: '95% de dégâts à tous, DÉF− (2 tours) et Protection de 14% à tous tes alliés.',
        f: u => { foes(u).forEach(x => { if (hit(u, x, .95).ok) addEff(x, 'defDown', 2) }); allies(u).forEach(a => shield(a, .14)) },
        a: ['quake', { c: ['#ff7a1a', '#5a2a1a'] }]
      },
      givrelame: {
        n: 'Lame Boréale', cd: 4, t: 'enemy',
        d: 'Retire les bonus de la cible, 155% de dégâts et −35% de jauge de tour.',
        f: (u, t) => { dispel(t); if (hit(u, t, 1.55).ok) tm(t, -35) },
        a: ['bolt', { c: ['#8fd8ff', '#ffffff'] }]
      },
      maelstrom: {
        n: 'Tourbillon Abyssal', cd: 4, t: 'allEnemies',
        d: '95% de dégâts à tous, ATQ− (2 tours) et +20% de jauge à tes alliés.',
        f: u => { foes(u).forEach(x => { if (hit(u, x, .95).ok) addEff(x, 'offDown', 2) }); allies(u).forEach(a => tm(a, 20, 1)) },
        a: ['wave', { c: ['#3aa6e8', '#a8e0d2'] }]
      },
      sylve: {
        n: 'Brise Régénérante', cd: 4, t: 'ally',
        d: 'Soigne un allié de 32%, retire ses malus et lui donne +35% de jauge de tour.',
        f: (u, t) => { heal(t, .32); cleanse(t, 9); tm(t, 35, 1) },
        a: ['bloom', { c: ['#7bd66b', '#ff9ad5'] }]
      },
      rocaille: {
        n: 'Bastion de Granit', cd: 4, t: 'allAllies',
        d: 'Tous tes alliés gagnent Protection de 18% et DÉF+ (2 tours).',
        f: u => allies(u).forEach(a => { shield(a, .18); addEff(a, 'defUp', 2) }),
        a: ['aura', { c: ['#9a8f80', '#b7f36b'] }]
      },
      prisme: {
        n: 'Réfraction Chromatique', cd: 3, t: 'allEnemies',
        d: '110% de dégâts à tous, DÉF− (2 tours) et +15 d’énergie à tous tes alliés.',
        f: u => { foes(u).forEach(x => { if (hit(u, x, 1.1).ok) addEff(x, 'defDown', 2) }); allies(u).forEach(a => en(a, 15, 1)) },
        a: ['beam', { c: ['#ff6ad5', '#5be0ff', '#ffd166'] }]
      },
      orfeo: {
        n: 'Rempart Solaire', cd: 4, t: 'enemy',
        d: '130% de dégâts, 65% de chance d’ÉTOURDIR (1 tour) et se soigne de 16%.',
        f: (u, t) => { if (hit(u, t, 1.3).ok && RND() < .65) addEff(t, 'stun', 1); heal(u, .16) },
        a: ['charge', { c: ['#ffd166', '#ffffff'] }]
      },
      erebe: {
        n: 'Chaînes du Néant', cd: 4, t: 'enemy',
        d: 'Retire les bonus, 140% de dégâts, vole 25 d’énergie et gagne Protection de 15%.',
        f: (u, t) => { dispel(t); if (hit(u, t, 1.4).ok) { en(t, -25, 1); en(u, 25, 1) } shield(u, .15) },
        a: ['devour', { c: ['#7a2ad0', '#ff3bd0'] }]
      },
      umbrielle: {
        n: 'Siphon d’Âme', cd: 4, t: 'enemy',
        d: '125% de dégâts, POISON (2 tours) et soigne tous tes alliés de 16%.',
        f: (u, t) => { if (hit(u, t, 1.25).ok) addEff(t, 'scandal', 2); allies(u).forEach(a => heal(a, .16)) },
        a: ['bolt', { c: ['#c77dff', '#7dffb0'] }]
      }
    };

    for (const id in SP2) {
      const c = byId(id);
      if (c) c.special2 = SP2[id];
    }
  }

  window.Capacites3 = { init };
})();
