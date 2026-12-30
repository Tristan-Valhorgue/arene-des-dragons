/* Arène des Dragons — dix nouveaux dragons des coffres (12/12/2026).
   window.Dragons2 : ajoute(b) pousse les 10 dragons dans R (appelé par index.html juste après les légendaires LG),
   puis 4 crochets appelés par le moteur : tour(u) au début de chaque tour, mort(t) quand un dragon tombe,
   partage(u,t,d) avant qu'un coup soit encaissé, lance(u,k) quand une attaque est lancée.
   Tous les tirages passent par B.rnd() (même combat des deux côtés en ligne). Rien n'est lu dans la sauvegarde. */
(function () {
  'use strict';
  let B = null;
  const IDS = ['fumerolle', 'calcine', 'remous', 'thalweg', 'bouture', 'lierre', 'clairon', 'gnomon', 'hantise', 'simulacre'];

  /* ---------- réglages (chiffres à valider par le propriétaire) ---------- */
  const K = {
    boum: .9,          // Fumerolle : explosion à sa chute (part de son ATQ, sur chaque adversaire)
    soupape: .12,      // Fumerolle : PV sacrifiés par Soupape (part des PV max)
    rage: .8, rageMax: .6,   // Calcine : +0,8 % de dégâts par % de PV perdu, +60 % au plus
    pacte: .2,         // Calcine : part des PV actuels sacrifiée par Pacte de braise
    courant: .25, courantFort: .5, courantPris: .7,  // Thalweg : part des coups pris aux alliés, part encaissée
    repousse: 2, repoussePv: .35,                   // Bouture : tours de son équipe avant de repousser, PV au retour
    volMax: .4,        // Lierre : ATQ volée au plus (part de son ATQ de départ)
    cauchemar: .08,    // Hantise : PV max perdus par malus (ultime) ; boss : le tiers
    reflet: 25, echo: 25, usurpe: 1.25     // Simulacre : énergie quand un adversaire lance son ultime ; Clairon : jauge quand un allié lance le sien
  };
  /* malus qu'Hantise sait déplacer (Fracture, Glas, Mutisme ont leurs propres règles : jamais déplacés) */
  const MOBILE = ['offDown', 'defDown', 'scandal', 'burn', 'stun', 'marque', 'chaine'];
  const EFX = { courant: { l: 'COURANT', buff: 1, d: 'Prend 50 % des coups reçus par ses alliés' } };

  const isBoss = u => !!(u && (u.boss || u.giant));
  const debuffs = u => (u && Array.isArray(u.eff) ? u.eff : []).filter(e => B.EFF[e.k] && !B.EFF[e.k].buff);
  const autres = u => B.allies(u).filter(a => a !== u);
  const fortA = l => l.slice().sort((a, b) => b.atk - a.atk)[0];

  /* sacrifice de PV (jamais mortel) */
  function paie(u, v) {
    const c = Math.min(Math.round(v), Math.max(0, Math.ceil(u.hp) - 1)); if (c <= 0) return 0;
    u.hp -= c; B.pop(u, '−' + c, 'dmg'); B.log(`${B.N(u)} sacrifie ${c} PV.`); return c;
  }
  /* Lierre : vol d'attaque gardé pour le combat */
  function vole(u, t, p) {
    if (!t || t.dead || u.dead) return 0;
    const ku = u.atkK || 1, kt = t.atkK || 1;   /* v260 : facteur posé par les enveloppes (assist, maîtrise) le temps du coup */
    if (u.d2a0 == null) u.d2a0 = u.atk / ku;
    const reste = Math.round(u.d2a0 * K.volMax) - (u.d2vol || 0); if (reste <= 0) return 0;
    const x = Math.min(reste, Math.round(t.atk / kt * p * (isBoss(t) ? .5 : 1))); if (x <= 0) return 0;
    t.atk -= x * kt; u.atk += x * ku; u.d2vol = (u.d2vol || 0) + x;
    B.pop(t, '−' + x + ' ATQ', 'debuff'); B.pop(u, '+' + x + ' ATQ', 'buff'); B.log(`${B.N(u)} vole ${x} ATQ à ${B.N(t)}.`); return x;
  }
  /* Hantise : déplace un malus d'un allié vers un adversaire */
  function deplace(de, vers) {
    const e = de.eff.find(x => MOBILE.includes(x.k)); if (!e) return false;
    de.eff.splice(de.eff.indexOf(e), 1); B.pop(de, '−' + ((B.EFF[e.k] && B.EFF[e.k].l) || e.k), 'buff');
    if (vers && !vers.dead) B.addEff(vers, e.k, Math.max(1, e.n)); return true;
  }
  /* Bouture : retour en jeu */
  function repousse(x) {
    x.dead = false; x.hp = Math.max(1, Math.round(x.max * K.repoussePv)); x.eff = []; x.sh = 0; x.tm = 0; x.en = 0; x.cd = 0; x.cpSeve = 0; x.pvSoude = 0; x.d2rep = 0;
    try { B.refait(x) } catch (e) { console.error('repousse', e) }
    B.pop(x, 'REPOUSSE', 'heal'); B.sfx('lvl'); B.log(`${B.N(x)} repousse de sa graine (${Math.round(K.repoussePv * 100)}% de ses PV).`);
  }

  /* ---------- les dix dragons ---------- */
  function liste() {
    const { hit, addEff, heal, shield, tm, en, pop, log, N, foes, allies, rnd, has, cleanse, weakest } = B;
    return [
      /* ===== Brasier ===== */
      { id: 'fumerolle', name: 'Fumerolle', role: 'Dragonnet de vapeur', el: 'feu', rar: 'C', cls: 'Kamikaze', hp: 1000, atk: 120, def: 30, spd: 118,
        look: { c: '#5d6068', c2: '#ffb36b', c3: '#ff6a2a', wc: '#8a8f98', eye: '#ffd166', horn: 'rock', wing: 'small', tip: 'club', spk: 'rock', size: .95, bulk: 1.15, snout: .85, glow: 1, bg: '#ff8a3a' },
        basic: { n: 'Jet de vapeur', t: 'enemy', d: '100% de dégâts. 30% de chance d’infliger DÉF− (2 tours).', f: (u, t) => { if (hit(u, t, 1).ok && rnd() < .3) addEff(t, 'defDown', 2) }, a: ['proj', { c: ['#ffffff', '#ffb36b'], arc: 0 }] },
        special: { n: 'Soupape', cd: 3, t: 'enemy', d: 'Sacrifie 12% de ses PV max : 170% de dégâts et BRÛLURE (2 tours).', f: (u, t) => { paie(u, u.max * K.soupape); if (hit(u, t, 1.7).ok) addEff(t, 'burn', 2) }, a: ['charge', { c: ['#ff6a2a'] }] },
        ult: { n: 'Geyser', t: 'allEnemies', d: '150% de dégâts à tous les adversaires ; 220% si Fumerolle a moins de 50% de PV.', f: u => { const m = u.hp < u.max * .5 ? 2.2 : 1.5; foes(u).forEach(x => hit(u, x, m)) }, a: ['storm', { c: ['#ffffff', '#ff6a2a'] }] },
        passive: { n: 'Dernier souffle', d: 'Quand il tombe, il explose : 90% de son ATQ en dégâts à tous les adversaires et BRÛLURE (1 tour).' } },
      { id: 'calcine', name: 'Calcine', role: 'Dragonne de cendre', el: 'feu', rar: 'E', cls: 'Berserker', hp: 1340, atk: 130, def: 38, spd: 114,
        look: { c: '#1d1716', c2: '#ff4a1a', c3: '#ffb08a', wc: '#3a1a14', eye: '#ff4a1a', horn: 'bone', wing: 'bone', tip: 'sting', spk: 'cone', ribs: 1, size: 1.08, neck: 1.15, tailL: 1.2, glow: 1, bg: '#7a1a0c' },
        basic: { n: 'Griffe de cendre', t: 'enemy', d: '110% de dégâts.', f: (u, t) => hit(u, t, 1.1), a: ['claw', { c: ['#ff4a1a'] }] },
        special: { n: 'Pacte de braise', cd: 3, t: 'allAllies', d: 'Sacrifie 20% de ses PV actuels : ATQ+ (2 tours), 40% de jauge de tour et 20 d’énergie.', f: u => { paie(u, u.hp * K.pacte); addEff(u, 'offUp', 2); tm(u, 40); en(u, 20) }, a: ['aura', { c: ['#ff4a1a', '#1d1716'] }] },
        ult: { n: 'Cœur calciné', t: 'enemy', d: '260% de dégâts. Se soigne de 30% des dégâts infligés.', f: (u, t) => { const r = hit(u, t, 2.6); if (r.ok && !u.dead) heal(u, r.dealt * .3 / u.max) }, a: ['meteor', { c: ['#ff4a1a', '#ffb08a'] }] },
        passive: { n: 'Rage de braise', d: 'Plus elle est blessée, plus elle frappe : +0,8% de dégâts par % de PV perdu (+60% au plus).' },
        cp: { atq(u) { return 1 + Math.min(K.rageMax, (1 - u.hp / u.max) * 100 * K.rage / 100) } } },
      /* ===== Marées ===== */
      { id: 'remous', name: 'Remous', role: 'Dragon des contre-courants', el: 'eau', rar: 'R', cls: 'Maître du tempo', hp: 1130, atk: 104, def: 42, spd: 122,
        look: { c: '#1f6f7a', c2: '#bff3ea', c3: '#5be0c8', wc: '#2a8a8a', eye: '#e9fffb', horn: 'fin', wing: 'fin', tip: 'fin', spk: 'fin', stripes: 1, neck: 1.3, tailL: 1.5, size: 1.02, bg: '#1f6f7a' },
        basic: { n: 'Vague de fond', t: 'enemy', d: '95% de dégâts. La cible perd 15% de jauge de tour.', f: (u, t) => { if (hit(u, t, .95).ok) tm(t, -15) }, a: ['proj', { c: ['#5be0c8', '#bff3ea'], arc: 0 }] },
        special: { n: 'Marée inverse', cd: 3, t: 'enemy', d: '110% de dégâts, puis échange la jauge de tour de la cible avec celle de ton dragon le plus en retard.',
          f: (u, t) => { hit(u, t, 1.1); if (t.dead || t.giant || t.tpl.d2fixe) return; const a = allies(u).slice().sort((x, y) => x.tm - y.tm)[0]; if (!a || a.tm >= t.tm) return; const v = t.tm; t.tm = a.tm; a.tm = v; pop(t, 'MARÉE INVERSE', 'debuff'); pop(a, 'MARÉE INVERSE', 'buff'); log(`${N(u)} échange la jauge de ${N(t)} et de ${N(a)}.`) }, a: ['bolt', { c: ['#5be0c8', '#1f6f7a'] }] },
        ult: { n: 'Reflux', t: 'allEnemies', d: '160% de dégâts à tous. Chaque adversaire perd ses bonus, et 15% de jauge de tour par bonus perdu.',
          f: u => foes(u).forEach(x => { hit(u, x, 1.6); if (x.dead) return; const n = (x.eff || []).filter(e => B.EFF[e.k] && B.EFF[e.k].buff).length; if (!n) return; x.eff = x.eff.filter(e => !B.EFF[e.k] || !B.EFF[e.k].buff); pop(x, 'REFLUX', 'debuff'); tm(x, -15 * n) }), a: ['storm', { c: ['#5be0c8', '#1f6f7a'] }] },
        passive: { n: 'Remous', d: 'Quand on le frappe, l’attaquant perd 10% de jauge de tour.' },
        cp: { hurt(t, u) { if (!u.dead) tm(u, -10, 1) } } },
      { id: 'thalweg', name: 'Thalweg', role: 'Dragon des grands fonds', el: 'eau', rar: 'L', cls: 'Protectrice', hp: 1500, atk: 98, def: 56, spd: 100,
        look: { c: '#0d2a3a', c2: '#6fa8b8', c3: '#a8f0ff', wc: '#163a4e', eye: '#a8f0ff', horn: 'rock', wing: 'big', tip: 'club', spk: 'rock', size: 1.32, bulk: 1.25, neck: .9, glow: 1, bg: '#0d2a3a' },
        basic: { n: 'Houle sourde', t: 'enemy', d: '90% de dégâts. Gagne une Protection de 6% de ses PV.', f: (u, t) => { hit(u, t, .9); shield(u, .06) }, a: ['claw', { c: ['#a8f0ff'] }] },
        special: { n: 'Grand fond', cd: 3, t: 'allAllies', d: 'PROVOC et DÉF+ (2 tours), et se soigne de 12%.', f: u => { addEff(u, 'taunt', 2); addEff(u, 'defUp', 2); heal(u, .12) }, a: ['aura', { c: ['#a8f0ff', '#0d2a3a'] }] },
        ult: { n: 'Fosse', t: 'allEnemies', d: '170% de dégâts à tous. Pendant 2 tours, prend 50% des coups reçus par ses alliés (COURANT).', f: u => { foes(u).forEach(x => hit(u, x, 1.7)); addEff(u, 'courant', 2) }, a: ['storm', { c: ['#a8f0ff', '#0d2a3a'] }] },
        passive: { n: 'Courant partagé', d: 'Tant qu’elle est debout, elle prend 25% de chaque coup reçu par ses alliés et n’en encaisse que 70%.' } },
      /* ===== Forêt ===== */
      { id: 'bouture', name: 'Bouture', role: 'Dragonnet bourgeon', el: 'nature', rar: 'C', cls: 'Increvable', hp: 1200, atk: 94, def: 46, spd: 106,
        look: { c: '#7a9a3a', c2: '#f2e6b0', c3: '#ff9ec4', wc: '#a8d060', eye: '#ffffff', horn: 'antler', wing: 'leaf', tip: 'leaf', spk: 'leaf', moss: 1, size: .9, hs: 1.05, bg: '#5fbf4e' },
        basic: { n: 'Pique-graine', t: 'enemy', d: '100% de dégâts. 30% de chance de POISON (2 tours).', f: (u, t) => { if (hit(u, t, 1).ok && rnd() < .3) addEff(t, 'scandal', 2) }, a: ['proj', { c: ['#a8d060', '#ff9ec4'], arc: 1 }] },
        special: { n: 'Semis', cd: 3, t: 'allAllies', d: 'Soigne tous tes dragons de 12%. Gagne une Protection de 10% de ses PV.', f: u => { allies(u).forEach(a => heal(a, .12)); shield(u, .1) }, a: ['bloom', { c: ['#a8d060', '#ff9ec4'] }] },
        ult: { n: 'Floraison', t: 'allEnemies', d: '150% de dégâts à tous. Tes dragons gagnent RÉGÉN (2 tours).', f: u => { foes(u).forEach(x => hit(u, x, 1.5)); allies(u).forEach(a => addEff(a, 'regen', 2)) }, a: ['bloom', { c: ['#ff9ec4', '#a8d060'] }] },
        passive: { n: 'Repousse', d: 'La première fois qu’il tombe, s’il reste un allié debout, il repousse au bout de 2 tours de son équipe avec 35% de ses PV.' } },
      { id: 'lierre', name: 'Lierre', role: 'Dragon grimpant', el: 'nature', rar: 'R', cls: 'Parasite', hp: 1050, atk: 108, def: 38, spd: 114,
        look: { c: '#24452a', c2: '#9ad16b', c3: '#d6ff8a', wc: '#33603a', eye: '#ffe14d', horn: 'curved', wing: 'leaf', tip: 'sting', spk: 'leaf', stripes: 1, neck: 1.4, tailL: 1.6, bg: '#24452a' },
        basic: { n: 'Vrille', t: 'enemy', d: '100% de dégâts. Vole 4% de l’ATQ de la cible.', f: (u, t) => { if (hit(u, t, 1).ok) vole(u, t, .04) }, a: ['bite', { c: ['#9ad16b'] }] },
        special: { n: 'Étreinte', cd: 3, t: 'enemy', d: '130% de dégâts. Vole 10% de l’ATQ de la cible.', f: (u, t) => { if (hit(u, t, 1.3).ok) vole(u, t, .1) }, a: ['charge', { c: ['#9ad16b'] }] },
        ult: { n: 'Envahissement', t: 'allEnemies', d: '170% de dégâts à tous. Vole 6% de l’ATQ de chacun.', f: u => foes(u).forEach(x => { if (hit(u, x, 1.7).ok) vole(u, x, .06) }), a: ['aoeRain', { c: ['#9ad16b', '#d6ff8a'] }] },
        passive: { n: 'Greffe', d: 'Garde pour tout le combat l’ATQ qu’il vole (+40% de son ATQ au plus) ; la cible la perd. Un boss n’en perd que la moitié.' } },
      /* ===== Aube ===== */
      { id: 'clairon', name: 'Clairon', role: 'Dragonnet héraut', el: 'lumiere', rar: 'C', cls: 'Héraut', hp: 950, atk: 95, def: 30, spd: 134,
        look: { c: '#e8b440', c2: '#fff3c4', c3: '#ffffff', wc: '#ffd97a', eye: '#3a6bff', horn: 'crown', wing: 'sleek', tip: 'star', spk: 'fin', metal: 1, size: .9, bg: '#ffd84d' },
        basic: { n: 'Note claire', t: 'enemy', d: '90% de dégâts. Un autre de tes dragons, au hasard, gagne 10% de jauge de tour.', f: (u, t) => { hit(u, t, .9); const o = autres(u); if (o.length) tm(o[Math.floor(rnd() * o.length)], 10) }, a: ['beam', { c: ['#ffffff', '#ffd97a'] }] },
        special: { n: 'Sonnerie', cd: 4, t: 'allAllies', d: 'Ton dragon le plus fort (pas Clairon) rejoue aussitôt, avec ATQ+ (1 tour).', f: u => { const a = fortA(autres(u)); if (!a) return; tm(a, 100); addEff(a, 'offUp', 1); log(`${N(u)} sonne : ${N(a)} rejoue aussitôt.`) }, a: ['aura', { c: ['#ffd97a', '#ffffff'] }] },
        ult: { n: 'Fanfare', t: 'allEnemies', d: '120% de dégâts à tous. Tes dragons gagnent ATQ+ (2 tours), les autres 30% de jauge de tour.', f: u => { foes(u).forEach(x => hit(u, x, 1.2)); allies(u).forEach(a => { addEff(a, 'offUp', 2); if (a !== u) tm(a, 30, 1) }) }, a: ['nova', { c: ['#ffffff', '#ffd97a'] }] },
        passive: { n: 'Écho de cuivre', d: 'Chaque fois qu’un de ses alliés lance son ultime, Clairon gagne 25% de jauge de tour.' } },
      { id: 'gnomon', name: 'Gnomon', role: 'Dragon cadran solaire', el: 'lumiere', rar: 'E', cls: 'Gardien du temps', hp: 1300, atk: 106, def: 48, spd: 118, d2fixe: 1,
        look: { c: '#d9c8a0', c2: '#8a6a3a', c3: '#ffd166', wc: '#f5e7c0', eye: '#5be0ff', horn: 'halo', wing: 'crystal', tip: 'gem', spk: 'crystal', stars: 1, size: 1.12, bg: '#6a5416' },
        basic: { n: 'Rayon oblique', t: 'enemy', d: '95% de dégâts. 30% de chance d’infliger ATQ− (2 tours).', f: (u, t) => { if (hit(u, t, .95).ok && rnd() < .3) addEff(t, 'offDown', 2) }, a: ['beam', { c: ['#ffd166', '#5be0ff'] }] },
        special: { n: 'Heure juste', cd: 3, t: 'allAllies', d: 'Soigne ton dragon le plus blessé de 22% et retire un malus à chacun de tes dragons.', f: u => { const w = weakest(allies(u)); if (w) heal(w, .22); allies(u).forEach(a => cleanse(a, 1)) }, a: ['bless', { c: ['#ffd166', '#ffffff'] }] },
        ult: { n: 'Midi juste', t: 'allEnemies', d: '130% de dégâts à tous. Remet chacun de tes dragons debout aux PV qu’il avait au début du tour précédent de Gnomon (s’il en avait plus), et retire un malus.',
          f: u => { foes(u).forEach(x => hit(u, x, 1.3)); allies(u).forEach(a => { const ref = a.d2h0 != null ? a.d2h0 : a.d2h1; if (ref != null && ref > a.hp) heal(a, (ref - a.hp) / a.max); cleanse(a, 1) }); log(`${N(u)} ramène l’heure : tes dragons retrouvent leurs PV d’avant.`) }, a: ['nova', { c: ['#ffd166', '#5be0ff'] }] },
        passive: { n: 'Heure fixe', d: 'Rien ne peut lui faire perdre de jauge de tour. Au début de chacun de ses tours, il retient les PV de ses alliés (pour Midi juste).' },
        onTurn: u => allies(u).forEach(a => { a.d2h0 = a.d2h1; a.d2h1 = a.hp }) },
      /* ===== Nuit ===== */
      { id: 'hantise', name: 'Hantise', role: 'Dragon spectre', el: 'ombre', rar: 'R', cls: 'Déplaceur de malus', hp: 1100, atk: 118, def: 36, spd: 124,
        look: { c: '#4a5a6a', c2: '#c9d6e0', c3: '#7dffd6', wc: '#6a7a8a', eye: '#7dffd6', horn: 'bat', wing: 'bone', tip: 'sting', spk: 'fin', glow: 1, neck: 1.35, tailL: 1.4, bg: '#2c1a4a' },
        basic: { n: 'Frôlement', t: 'enemy', d: '100% de dégâts. 50% de chance d’infliger ATQ− (2 tours).', f: (u, t) => { if (hit(u, t, 1).ok && rnd() < .5) addEff(t, 'offDown', 2) }, a: ['proj', { c: ['#7dffd6', '#c9d6e0'], arc: 0 }] },
        special: { n: 'Possession', cd: 3, t: 'enemy', d: 'Retire à tes dragons leurs malus (ATQ−, DÉF−, poison, brûlure, étourdi, marque, chaîne) et les pose sur la cible. Puis 100% de dégâts.',
          f: (u, t) => { let n = 0; allies(u).forEach(a => { while (deplace(a, t)) n++ }); if (n) log(`${N(u)} déplace ${n} malus sur ${N(t)}.`); hit(u, t, 1) }, a: ['devour', { c: ['#7dffd6', '#4a5a6a'] }] },
        ult: { n: 'Cauchemar', t: 'allEnemies', d: '150% de dégâts à tous. Chaque adversaire perd encore 8% de ses PV max par malus qu’il porte (le tiers contre un boss).',
          f: u => foes(u).forEach(x => { hit(u, x, 1.5); if (x.dead) return; const n = debuffs(x).length; if (n) B.dmg(x, Math.max(1, Math.round(x.max * K.cauchemar * (isBoss(x) ? 1 / 3 : 1) * n)), false, 'cauchemar') }), a: ['devour', { c: ['#7dffd6', '#2c1a4a'] }] },
        passive: { n: 'Hanter', d: 'Au début de chacun de ses tours, retire un malus à l’allié qui en a le plus et le pose sur l’adversaire à la plus forte attaque.' },
        onTurn: u => { const a = allies(u).filter(x => x.eff.some(e => MOBILE.includes(e.k))).sort((x, y) => debuffs(y).length - debuffs(x).length)[0]; if (!a) return; const f = fortA(foes(u)); if (deplace(a, f)) { pop(u, 'HANTER', 'buff'); log(`${N(u)} hante : un malus de ${N(a)} passe sur ${N(f)}.`) } } },
      { id: 'simulacre', name: 'Simulacre', role: 'Dragon des faux-semblants', el: 'ombre', rar: 'L', cls: 'Imitateur', hp: 1320, atk: 130, def: 46, spd: 118,
        look: { c: '#2a2230', c2: '#e0d0f0', c3: '#ffffff', wc: '#4a3a5a', eye: '#ffffff', horn: 'crystal', wing: 'feather', tip: 'crystal', spk: 'crystal', glow: 1, size: 1.16, neck: 1.2, bg: '#2c1a4a' },
        basic: { n: 'Faux pas', t: 'enemy', d: '105% de dégâts. Vole 10% de jauge de tour à la cible.', f: (u, t) => { if (hit(u, t, 1.05).ok && !t.dead) { const v = t.tpl.d2fixe ? 0 : Math.min(10, t.tm); if (v > 0) { tm(t, -v, 1); tm(u, v, 1) } } }, a: ['claw', { c: ['#e0d0f0'] }] },
        special: { n: 'Masque', cd: 3, t: 'enemy', d: '120% de dégâts. Copie les bonus de la cible sur Simulacre (sans les lui retirer).',
          f: (u, t) => { const bs = (t.eff || []).filter(e => B.EFF[e.k] && B.EFF[e.k].buff).map(e => [e.k, e.n]); hit(u, t, 1.2); bs.forEach(([k, n]) => addEff(u, k, n)) }, a: ['bolt', { c: ['#ffffff', '#4a3a5a'] }] },
        ult: { n: 'Usurpation', t: 'enemy', d: 'Lance l’ultime de l’adversaire à la plus forte attaque, avec 125% de sa propre force. Sans modèle à copier : 320% de dégâts.',
          f: (u, t) => {
            const m = fortA(foes(u).filter(x => !isBoss(x) && x.tpl.ult && x.tpl.ult.f && x.tpl.id !== 'simulacre'));
            if (!m) { hit(u, t, 3.2); return }
            const ab = m.tpl.ult; log(window.estAdv && estAdv(u) ? `${N(u)} usurpe l’ultime de ${N(m)} !` : `${N(u)} usurpe <i>${ab.n}</i> de ${N(m)} !`); pop(u, 'USURPATION', 'buff');
            const cible = ab.t === 'ally' ? weakest(allies(u)) : (t && !t.dead && t.team !== u.team ? t : foes(u)[0]);
            const a0 = u.atk; u.atk = a0 * K.usurpe; try { if (cible || ab.t !== 'enemy') ab.f(u, cible) } finally { u.atk = u.atk - a0 * K.usurpe + a0 }
          }, a: ['nova', { c: ['#ffffff', '#2a2230'] }] },
        passive: { n: 'Reflet', d: 'Chaque fois qu’un adversaire lance son ultime, Simulacre gagne 25 d’énergie.' } }
    ];
  }

  /* ---------- installation (appelée par index.html après les légendaires) ---------- */
  function ajoute(b) {
    B = b;
    Object.keys(EFX).forEach(k => { if (!B.EFF[k]) B.EFF[k] = EFX[k] });
    liste().forEach(c => { if (!B.R.some(x => x.id === c.id)) B.R.push(c) });
  }

  /* ---------- crochets du moteur ---------- */
  function tour(u) {
    const g = B.G; if (!g) return;
    g.units.forEach(x => {
      if (!x.d2rep || x.team !== u.team || x === u) return;
      if (!x.dead) { x.d2rep = 0; return }
      if (--x.d2rep <= 0) repousse(x);
    });
  }
  function mort(t) {
    const g = B.G; if (!g || !t.dead) return;
    const id = t.tpl.id;
    if (id === 'bouture') { if (t.d2rep0) t.d2rep = 0; else { t.d2rep0 = 1; if (B.alive(t.team).length) { t.d2rep = K.repousse; B.pop(t, 'GRAINE', 'heal'); B.log(`${B.N(t)} laisse une graine : il repoussera dans ${K.repousse} tours de son équipe.`) } } }
    if (id === 'fumerolle' && !t.d2boum) {
      t.d2boum = 1; const fs = B.alive(1 - t.team); if (!fs.length) return;
      B.log(`${B.N(t)} explose !`); B.sfx('crit');
      fs.forEach(x => { if (x.dead) return; const d = Math.max(1, Math.round(t.atk * K.boum * B.DMG * B.elemMul(t.tpl.el, x.tpl.el) * 100 / (100 + x.tpl.def))); B.dmg(x, d, false, 'explosion', t); B.addEff(x, 'burn', 1, t) });
    }
  }
  function partage(u, t, d) {
    if (!u || !t || u.team === t.team || d <= 0) return d;
    const g = B.G, w = g && g.units.find(x => !x.dead && x !== t && x.team === t.team && x.tpl.id === 'thalweg');
    if (!w) return d;
    const part = Math.round(d * (B.has(w, 'courant') ? K.courantFort : K.courant)); if (part <= 0) return d;
    const pris = Math.max(1, Math.round(part * K.courantPris));
    B.dmg(w, pris, false, 'courant partagé', u); if (!w.dead) B.en(w, Math.min(8, Math.round(pris / w.max * 80)), 1);
    return d - part;
  }
  function lance(u, k) {
    if (k !== 'ult') return; const g = B.G; if (!g) return;
    g.units.forEach(x => {
      if (x.dead || x === u) return;
      if (x.tpl.id === 'clairon' && x.team === u.team) { B.tm(x, K.echo, 1); B.pop(x, 'ÉCHO', 'buff') }
      if (x.tpl.id === 'simulacre' && x.team !== u.team) { B.en(x, K.reflet, 1); B.pop(x, 'REFLET', 'buff') }
    });
  }

  window.Dragons2 = { IDS, K, ajoute, tour, mort, partage, lance, liste: () => B ? liste() : [] };
})();
