/* Arène des Dragons — Rework du Donjon (30 étages uniques, Boss forts & capacités signatures variées).
   window.DonjonBosses : branché proprement sur index.html et donjon.js. */
(function () {
  'use strict';
  let EV = null;
  const _ = c => EV(c);

  /* ==================== 30 ÉTAGES UNIQUES : MODIFICATEUR DE SALLE + BOSS SIGNATURE ==================== */
  const FLOORS = {
    // PROFONDEUR I — LES CRYPTES SCELLÉES (1–10)
    1:  { title: 'Krag’Or, Brise-Crânes', rule: 'Cri de guerre', ruleD: 'Les ennemis commencent chaque vague avec +25 % de jauge de tour.',
          sig: 'Frénésie sanglante', sigD: 'Tous les 2 tours : gagne +18 % ATQ permanent et un bouclier de guerre.', col: '#ff7a3a', mech: 'frenzy', cd: 2 },
    2:  { title: 'Boréas, Cœur de Givre', rule: 'Blizzard souterrain', ruleD: 'Tous les 3 tours du boss, le givre retire 25 % de jauge à tes dragons.',
          sig: 'Carapace de Glace', sigD: 'Pose un bouclier massif (20 % PV) et étourdit ton dragon le plus rapide.', col: '#60a5fa', mech: 'frost', cd: 3 },
    3:  { title: 'Gorgoroth, l’Insatiable', rule: 'Festin macabre', ruleD: 'À chaque mort sur le terrain, le Boss récupère 14 % de ses PV max.',
          sig: 'Écrasement sismique', sigD: 'Tous les 2 tours : onde de choc AoE qui brise la DÉF (2 tours).', col: '#a3e635', mech: 'quake', cd: 2 },
    4:  { title: 'Sire Valérion, Serment Brisé', rule: 'Jugement d’acier', ruleD: 'Le Boss gagne +20 énergie à chaque tour pour spammer son ultime.',
          sig: 'Égide sacrée', sigD: 'Tous les 3 tours : gros bouclier + frappe punitive sur ton dragon le plus sain.', col: '#ffd166', mech: 'aegis', cd: 3 },
    5:  { title: 'Marée, Léviathan des Catacombes', rule: 'Marée montante (Géant)', ruleD: 'À 50 % PV : se purifie, récupère 18 % PV et déclenche un raz-de-marée.',
          sig: 'Tsunami abyssal', sigD: 'Tous les 3 tours : purge les buffs de ton équipe, inflige DÉF− et lourds dégâts AoE.', col: '#38bdf8', mech: 'tsunami', cd: 3, giant: 1 },
    6:  { title: 'Vespera, Dard d’Émeraude', rule: 'Brume toxique', ruleD: 'Un dragon aléatoire subit Poison dès le début de chaque vague.',
          sig: 'Détonation venimeuse', sigD: 'Tous les 2 tours : fait exploser les poisons (dégâts bonus + étourdissement).', col: '#4ade80', mech: 'venom', cd: 2 },
    7:  { title: 'Malakor, Maître des Os', rule: 'Terre maudite', ruleD: 'Le Boss draine la vitalité de ton équipe à chaque tour.',
          sig: 'Pacte d’outre-tombe', sigD: 'Tous les 3 tours : drain de vie AoE (se soigne) + ATQ− et Poison.', col: '#c084fc', mech: 'drain', cd: 3 },
    8:  { title: 'Sarn, Corsaire des Abysses', rule: 'Embuscade pirate', ruleD: 'Les ennemis commencent avec +35 % jauge de tour.',
          sig: 'Bordée de canons', sigD: 'Tous les 2 tours : 3 salves aléatoires qui volent 25 d’énergie à chaque impact.', col: '#38bdf8', mech: 'salvo', cd: 2 },
    9:  { title: 'Tusk’ar, Colosse de Givre', rule: 'Sol tremblant', ruleD: 'Chaque tour du Boss repousse la jauge de tour de tes dragons de 20 %.',
          sig: 'Charge imparable', sigD: 'Tous les 3 tours : détruit tous les boucliers alliés et gagne DÉF+ & Régénération.', col: '#93c5fd', mech: 'shatter', cd: 3 },
    10: { title: 'Nihil, Ombre des Cryptes', rule: 'Éclipse totale (Géant)', ruleD: 'Phases à 65 % et 30 % PV : bouclier du Néant + onde de choc.',
          sig: 'Singularité du Néant', sigD: 'Tous les 3 tours : absorbe 25 énergie à toute ton équipe et inflige ATQ− / DÉF−.', col: '#a855f7', mech: 'eclipse', cd: 3, giant: 1 },

    // PROFONDEUR II — LES FORGES ENGLOUTIES (11–20)
    11: { title: 'Ignis-Fer, Golem d’Obsidienne', rule: 'Peau de magma', ruleD: 'Brûle un dragon aléatoire à chaque tour du Boss.',
          sig: 'Marteau volcanique', sigD: 'Tous les 2 tours : frappe AoE brûlante + bouclier de lave.', col: '#ff6a2a', mech: 'magma', cd: 2 },
    12: { title: 'Pyra-Sting, Manticore Cendrée', rule: 'Double fléau', ruleD: 'Cumule Brûlure et Poison sur tes dragons.',
          sig: 'Pluie de dards', sigD: 'Tous les 2 tours : pose Brûlure + Poison et détonne sur les cibles affaiblies.', col: '#fb923c', mech: 'venom', cd: 2 },
    13: { title: 'Brimstone, Troll des Forges', rule: 'Régénération extrême', ruleD: 'Le Boss se soigne de 10 % PV tous les 2 tours.',
          sig: 'Rage de fer', sigD: 'Gagne +20 % ATQ et Régénération à chaque cycle.', col: '#f97316', mech: 'regenRage', cd: 2 },
    14: { title: 'Aurélion, Griffon Solaire', rule: 'Vitesse supersonique', ruleD: 'Le Boss regagne +35 % jauge de tour après chaque action.',
          sig: 'Plongeon aveuglant', sigD: 'Tous les 2 tours : étourdit un dragon et réduit l’ATQ de toute l’équipe.', col: '#fbbf24', mech: 'swift', cd: 2 },
    15: { title: 'Kaldera, Cœur du Volcan', rule: 'Éruption cyclique (Géant)', ruleD: 'À 50 % PV : Armure de lave + météo volcanique permanente.',
          sig: 'Cataclysme de magma', sigD: 'Tous les 3 tours : embrase toute ton équipe (Brûlure + AoE croissant).', col: '#ef4444', mech: 'eruption', cd: 3, giant: 1 },
    16: { title: 'Médusor, Basilic Pétrifiant', rule: 'Regard de pierre', ruleD: 'Étourdit le dragon ayant la plus haute ATQ tous les 3 tours.',
          sig: 'Morsure corrosive', sigD: 'Pose DÉF− + Poison et inflige de lourds dégâts perforants.', col: '#84cc16', mech: 'petrify', cd: 3 },
    17: { title: 'Sarn, Amiral de Braise', rule: 'Tempête de poudre', ruleD: 'Vole 25 énergie à chaque salve pour charger son ultime.',
          sig: 'Déluge de canons', sigD: 'Tous les 2 tours : 4 tirs aléatoires + gain ATQ+.', col: '#f97316', mech: 'salvo', cd: 2 },
    18: { title: 'Vulcanok, Ogre Forgeron', rule: 'Coup d’enclume', ruleD: 'Punit les protections : détruit les boucliers et double les dégâts dessus.',
          sig: 'Forge sanglante', sigD: 'Tous les 2 tours : brise les boucliers + onde de choc DÉF−.', col: '#ef4444', mech: 'shatter', cd: 2 },
    19: { title: 'Aegis-Sol, Paladin d’Or Fondu', rule: 'Mur de flammes', ruleD: 'Commence avec un bouclier massif et riposte en brûlant.',
          sig: 'Sanctuaire incandescent', sigD: 'Tous les 3 tours : bouclier 22 % PV + Brûlure sur toute ton équipe.', col: '#ffd166', mech: 'aegis', cd: 3 },
    20: { title: 'Léviathan Bouillant', rule: 'Geyser sous-marin (Géant)', ruleD: 'Phases à 60 % et 25 % PV : purge tes buffs + tsunami brûlant.',
          sig: 'Raz-de-marée thermique', sigD: 'Tous les 3 tours : AoE + Brûlure + DÉF− et soin de 10 % PV.', col: '#38bdf8', mech: 'tsunami', cd: 3, giant: 1 },

    // PROFONDEUR III — L'ABÎME SANS ÉTOILES (21–30)
    21: { title: 'Vex’Mor, Nécromancien Abyssal', rule: 'Malédiction du Vide', ruleD: 'Draine 8 % PV max de toute ton équipe tous les 3 tours.',
          sig: 'Moisson d’âmes', sigD: 'Vol de vie massif AoE + Poison sur les survivants.', col: '#a855f7', mech: 'drain', cd: 3 },
    22: { title: 'Krono-X, Sentinelle Astrale', rule: 'Distorsion temporelle', ruleD: 'Réinitialise à 0 % la jauge de tes 2 dragons les plus rapides.',
          sig: 'Arrêt du temps', sigD: 'Tous les 2 tours : fige la jauge alliée et gagne +40 % jauge.', col: '#818cf8', mech: 'chrono', cd: 2 },
    23: { title: 'Kryos, Yéti du Zéro Absolu', rule: 'Gel éternel', ruleD: 'Gèle jusqu’à 2 dragons aléatoires à chaque blizzard.',
          sig: 'Tombeau de glace', sigD: 'Tous les 3 tours : bouclier 24 % PV + étourdissement glacial.', col: '#38bdf8', mech: 'frost', cd: 3 },
    24: { title: 'Umbra, Panthère du Néant', rule: 'Exécution furtive', ruleD: 'Traque ton dragon le plus blessé avec +60 % dégâts.',
          sig: 'Griffe fatale', sigD: 'Tous les 2 tours : exécution ciblée + regagne +45 % jauge de tour.', col: '#c084fc', mech: 'execute', cd: 2 },
    25: { title: 'Gaïa Corrompue', rule: 'Racines étouffantes (Géant)', ruleD: 'À 50 % PV : bouclier de ronces massif + régénération.',
          sig: 'Floraison toxique', sigD: 'Tous les 3 tours : Poison AoE + soin de 12 % PV + réduction de jauge.', col: '#22c55e', mech: 'corrupt', cd: 3, giant: 1 },
    26: { title: 'Krag’Void, Chef de Guerre Abyssal', rule: 'Horde éternelle', ruleD: 'Gagne +22 % ATQ cumulable tous les 2 tours !',
          sig: 'Fureur du Néant', sigD: 'AoE brutal qui s’amplifie à chaque cycle.', col: '#e879f9', mech: 'frenzy', cd: 2 },
    27: { title: 'Nyx-Aile, Griffon du Crépuscule', rule: 'Cyclone d’ombre', ruleD: 'Purge tous tes buffs et gagne +35 % jauge après chaque tour.',
          sig: 'Tempête crépusculaire', sigD: 'Tous les 2 tours : purge + ATQ− + double frappe rapide.', col: '#a855f7', mech: 'swift', cd: 2 },
    28: { title: 'Arcanus, Archimage du Néant', rule: 'Surcharge arcanique', ruleD: 'Inflige des dégâts bonus selon l’énergie accumulée par tes dragons !',
          sig: 'Implosion de mana', sigD: 'Tous les 2 tours : brûle 35 énergie à chacun et convertit en dégâts.', col: '#6366f1', mech: 'overload', cd: 2 },
    29: { title: 'Séraphine Brisée, Céleste Déchue', rule: 'Jugement stellaire', ruleD: 'Alterne Bouclier céleste massif et Rayon ignorant la défense.',
          sig: 'Supernova brisée', sigD: 'Tous les 3 tours : bouclier 22 % PV + rayon AoE perforant.', col: '#fde047', mech: 'aegis', cd: 3 },
    30: { title: 'Érèbe, Souverain de l’Abîme', rule: 'Trinité du Néant (Boss Final)', ruleD: '3 phases (100 % / 65 % / 30 % PV) : drain, éclipse AoE, puis cataclysme final.',
          sig: 'Couronne du Néant', sigD: 'Tous les 2 tours : absorbe 30 énergie, purge les buffs et déchaîne le Néant.', col: '#ff3a6a', mech: 'eclipse', cd: 2, giant: 1 }
  };

  const info = f => FLOORS[f] || FLOORS[((f - 1) % 30) + 1] || FLOORS[1];

  /* Injecte le CSS du bandeau tactique en combat et de la fiche de boss dans le Donjon 3D */
  function injectCSS() {
    if (document.getElementById('djr-css')) return;
    const s = document.createElement('style');
    s.id = 'djr-css';
    s.textContent = `
.djr-tags{display:flex;flex-direction:column;gap:4px;margin:7px 0 4px}
.djr-tag{padding:5px 8px;border-radius:9px;font-size:11.5px;line-height:1.3;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05)}
.djr-tag.rule{border-color:rgba(255,209,102,.45);background:rgba(255,209,102,.09)}
.djr-tag.sig{border-color:color-mix(in srgb,var(--dc,#c084fc) 55%,transparent);background:color-mix(in srgb,var(--dc,#c084fc) 11%,transparent)}
.djr-tag b{color:#ffd166;margin-right:4px}
.djr-tag.sig b{color:var(--dc,#e9d5ff)}
.djr-hud{position:fixed;bottom:calc(156px + var(--sb,0px));left:50%;transform:translateX(-50%);z-index:11;max-width:min(520px,calc(100vw - 24px));
  padding:6px 13px;border-radius:999px;background:rgba(12,7,26,.86);border:1.5px solid color-mix(in srgb,var(--dc,#ffd166) 65%,transparent);
  color:#fff6ec;font:700 11.5px/1.25 Inter,system-ui,sans-serif;pointer-events:none;box-shadow:0 6px 20px rgba(0,0,0,.55);
  display:flex;align-items:center;gap:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.djr-hud b{color:var(--dc,#ffd166);font-weight:900}
.djr-hud span{color:#e6ddfa;overflow:hidden;text-overflow:ellipsis}
`;
    document.head.appendChild(s);
  }

  /* ==================== EFFETS DE DÉPART DE VAGUE & BOOST BOSS FORT ==================== */
  function onStart(G) {
    if (!G || G.kind !== 'dj') return;
    const f = G.fl | 0, fi = info(f);
    G.djr = { f, fi, turns: 0, p65: 0, p50: 0, p30: 0 };
    applyWaveRule(G, fi);
  }

  function applyWaveRule(G, fi) {
    if (!G || !fi) return;
    const foes = G.units.filter(u => u.team === 1 && !u.dead);
    const heroes = G.units.filter(u => u.team === 0 && !u.dead);
    // Boost de robustesse & identité sur le Boss de l'étage
    foes.forEach(u => {
      if (u.boss || u.giant) {
        u.max = Math.round(u.max * 1.32);
        u.hp = u.max;
        u.atk = Math.round(u.atk * 1.18);
        if (fi.mech === 'aegis') u.sh = Math.round(u.max * 0.18);
      }
      if (fi.mech === 'frenzy') u.tm = Math.min(95, (u.tm || 0) + 25);
      if (fi.mech === 'salvo') u.tm = Math.min(95, (u.tm || 0) + 35);
    });
    if (fi.mech === 'venom' && heroes.length) {
      const t = heroes[Math.floor(Math.random() * heroes.length)];
      try { _('addEff')(t, 'scandal', 2); _('pop')(t, 'BRUME TOXIQUE', 'debuff'); } catch (e) { }
    }
  }

  /* ==================== DÉCLENCHEMENT DES CAPACITÉS SIGNATURES DU BOSS ==================== */
  function fxBurst(u, col) {
    try {
      if (!_('V') || !u || !u.m) return;
      const p = _('wp')(u, 1.3);
      _('ringFx')(p.clone().setY(0.2), col, u.giant ? 6.5 : 4.2, 650);
      _('burstAt')(p, col, 14, 1);
      _('shake')(220);
    } catch (e) { }
  }

  function triggerSignature(G, boss, fi) {
    const heroes = G.units.filter(u => u.team === 0 && !u.dead);
    if (!heroes.length || boss.dead) return;
    const dmg = _('dmg'), addEff = _('addEff'), heal = _('heal'), pop = _('pop'), log = _('log');
    const col = fi.col || '#ffd166';
    fxBurst(boss, col);
    pop(boss, fi.sig.toUpperCase(), 'debuff');
    log(`<b style="color:${col}">✦ ${fi.title} — ${fi.sig} !</b>`);

    switch (fi.mech) {
      case 'frenzy': {
        boss.atk *= 1.18;
        boss.sh = (boss.sh || 0) + Math.round(boss.max * 0.12);
        const t = heroes[Math.floor(Math.random() * heroes.length)];
        dmg(t, Math.round(boss.atk * 0.95), false, 'frénésie');
        break;
      }
      case 'frost': {
        boss.sh = (boss.sh || 0) + Math.round(boss.max * 0.20);
        const fast = heroes.slice().sort((a, b) => b.tpl.spd - a.tpl.spd)[0];
        if (fast) { addEff(fast, 'stun', 1); pop(fast, 'GELÉ', 'debuff'); }
        heroes.forEach(h => { h.tm = Math.max(0, (h.tm || 0) - 25); });
        break;
      }
      case 'quake': {
        heroes.forEach(h => {
          dmg(h, Math.round(boss.atk * 0.72), false, 'séisme');
          if (!h.dead) addEff(h, 'defDown', 2);
        });
        break;
      }
      case 'aegis': {
        boss.sh = (boss.sh || 0) + Math.round(boss.max * 0.22);
        addEff(boss, 'defUp', 2);
        const healthiest = heroes.slice().sort((a, b) => b.hp - a.hp)[0];
        if (healthiest) dmg(healthiest, Math.round(boss.atk * 1.25), false, 'jugement');
        if (G.fl === 19) heroes.forEach(h => { if (!h.dead) addEff(h, 'burn', 2); });
        break;
      }
      case 'tsunami': {
        heroes.forEach(h => {
          h.eff = (h.eff || []).filter(e => !(_('EFF')[e.k] && _('EFF')[e.k].buff));
          dmg(h, Math.round(boss.atk * 0.82), false, 'tsunami');
          if (!h.dead) { addEff(h, 'defDown', 2); if (G.fl >= 20) addEff(h, 'burn', 2); }
        });
        if (G.fl >= 20) heal(boss, 0.10);
        break;
      }
      case 'venom': {
        heroes.forEach(h => {
          const hasPois = (h.eff || []).some(e => e.k === 'scandal' || e.k === 'burn');
          if (hasPois) {
            dmg(h, Math.round(boss.atk * 1.15), false, 'détonation');
            if (!h.dead && Math.random() < 0.45) addEff(h, 'stun', 1);
          } else {
            addEff(h, 'scandal', 2);
            if (G.fl >= 12) addEff(h, 'burn', 2);
          }
        });
        break;
      }
      case 'drain': {
        let drained = 0;
        heroes.forEach(h => {
          const d = Math.round(h.max * 0.09 + boss.atk * 0.45);
          dmg(h, d, false, 'drain');
          drained += d;
          if (!h.dead) { addEff(h, 'offDown', 2); addEff(h, 'scandal', 2); }
        });
        boss.hp = Math.min(boss.max, boss.hp + Math.round(drained * 0.45));
        pop(boss, 'DRAIN DE VIE', 'heal');
        break;
      }
      case 'salvo': {
        const shots = G.fl >= 17 ? 4 : 3;
        for (let i = 0; i < shots; i++) {
          const aliveH = heroes.filter(h => !h.dead);
          if (!aliveH.length) break;
          const t = aliveH[Math.floor(Math.random() * aliveH.length)];
          dmg(t, Math.round(boss.atk * 0.68), false, 'salve');
          if (!t.dead) { t.en = Math.max(0, (t.en || 0) - 25); boss.en = Math.min(100, (boss.en || 0) + 15); }
        }
        break;
      }
      case 'shatter': {
        heroes.forEach(h => {
          const hadSh = (h.sh || 0) > 0;
          h.sh = 0;
          dmg(h, Math.round(boss.atk * (hadSh ? 1.25 : 0.7)), false, hadSh ? 'brise-bouclier' : 'choc');
          if (!h.dead) { h.tm = Math.max(0, (h.tm || 0) - 20); addEff(h, 'defDown', 2); }
        });
        addEff(boss, 'defUp', 2);
        break;
      }
      case 'eclipse': {
        heroes.forEach(h => {
          h.en = Math.max(0, (h.en || 0) - 28);
          h.eff = (h.eff || []).filter(e => !(_('EFF')[e.k] && _('EFF')[e.k].buff));
          dmg(h, Math.round(boss.atk * 0.85), false, 'néant');
          if (!h.dead) { addEff(h, 'offDown', 2); addEff(h, 'defDown', 2); }
        });
        boss.en = Math.min(100, (boss.en || 0) + 35);
        break;
      }
      case 'magma': {
        boss.sh = (boss.sh || 0) + Math.round(boss.max * 0.14);
        heroes.forEach(h => {
          dmg(h, Math.round(boss.atk * 0.74), false, 'magma');
          if (!h.dead) addEff(h, 'burn', 2);
        });
        break;
      }
      case 'regenRage': {
        heal(boss, 0.10);
        boss.atk *= 1.16;
        addEff(boss, 'regen', 2);
        break;
      }
      case 'swift': {
        boss.tm = Math.min(95, (boss.tm || 0) + 35);
        heroes.forEach(h => {
          if (G.fl >= 27) h.eff = (h.eff || []).filter(e => !(_('EFF')[e.k] && _('EFF')[e.k].buff));
          addEff(h, 'offDown', 2);
        });
        const t = heroes[Math.floor(Math.random() * heroes.length)];
        if (t) { dmg(t, Math.round(boss.atk * 0.9), false, 'plongeon'); if (!t.dead) addEff(t, 'stun', 1); }
        break;
      }
      case 'eruption': {
        boss.atk *= 1.10;
        heroes.forEach(h => {
          dmg(h, Math.round(boss.atk * 0.88), false, 'éruption');
          if (!h.dead) addEff(h, 'burn', 3);
        });
        break;
      }
      case 'petrify': {
        const strongest = heroes.slice().sort((a, b) => b.atk - a.atk)[0];
        if (strongest) {
          addEff(strongest, 'stun', 1); addEff(strongest, 'defDown', 2);
          dmg(strongest, Math.round(boss.atk * 1.15), false, 'pétrification');
        }
        break;
      }
      case 'chrono': {
        const sorted = heroes.slice().sort((a, b) => (b.tm || 0) - (a.tm || 0)).slice(0, 2);
        sorted.forEach(h => { h.tm = 0; pop(h, 'TEMPS FIGÉ', 'debuff'); });
        boss.tm = Math.min(95, (boss.tm || 0) + 40);
        break;
      }
      case 'execute': {
        const low = heroes.slice().sort((a, b) => (a.hp / a.max) - (b.hp / b.max))[0];
        if (low) {
          dmg(low, Math.round(boss.atk * 1.55), true, 'exécution');
          boss.tm = Math.min(95, (boss.tm || 0) + 45);
        }
        break;
      }
      case 'corrupt': {
        heal(boss, 0.12);
        heroes.forEach(h => {
          h.tm = Math.max(0, (h.tm || 0) - 20);
          dmg(h, Math.round(boss.atk * 0.72), false, 'ronces');
          if (!h.dead) addEff(h, 'scandal', 2);
        });
        break;
      }
      case 'overload': {
        heroes.forEach(h => {
          const en = Math.min(100, h.en || 0);
          const bonus = Math.round(boss.atk * (0.55 + en / 95));
          h.en = Math.max(0, en - 35);
          dmg(h, bonus, false, 'surcharge');
        });
        break;
      }
    }
  }

  /* Appelé à la fin de chaque tour dans index.html (endTurn) */
  function onEndTurn(u) {
    const G = _('G');
    if (!G || G.kind !== 'dj' || G.over) return;
    if (!G.djr) onStart(G);
    const st = G.djr, fi = st.fi;

    // Si on vient de passer à la vague du Boss (wave 1), on applique le boost du Boss une fois
    const boss = G.units.find(x => x.team === 1 && !x.dead && (x.boss || x.giant));
    if (boss && !boss._djrBoosted) {
      boss._djrBoosted = 1;
      applyWaveRule(G, fi);
    }
    if (!boss) return;

    // Seuils de phase pour les Boss Géants (5, 10, 15, 20, 25, 30)
    const ratio = boss.hp / boss.max;
    if (fi.giant && ratio <= 0.65 && !st.p65 && (G.fl === 10 || G.fl === 20 || G.fl === 30)) {
      st.p65 = 1;
      boss.sh = (boss.sh || 0) + Math.round(boss.max * 0.22);
      boss.eff = (boss.eff || []).filter(e => _('EFF')[e.k] && _('EFF')[e.k].buff);
      try { _('pop')(boss, 'PHASE II · ÉVEIL', 'debuff'); _('log')(`<b style="color:${fi.col}">⚡ ${fi.title} passe en Phase II !</b>`); } catch (e) { }
      triggerSignature(G, boss, fi);
    } else if (fi.giant && ratio <= 0.50 && !st.p50 && (G.fl === 5 || G.fl === 15 || G.fl === 25)) {
      st.p50 = 1;
      boss.sh = (boss.sh || 0) + Math.round(boss.max * 0.24);
      try { _('heal')(boss, 0.14); _('pop')(boss, 'PHASE II · DÉCHAÎNÉ', 'debuff'); _('log')(`<b style="color:${fi.col}">⚡ ${fi.title} déchaîne sa Phase II !</b>`); } catch (e) { }
      triggerSignature(G, boss, fi);
    } else if (fi.giant && ratio <= 0.30 && !st.p30 && (G.fl === 10 || G.fl === 20 || G.fl === 30)) {
      st.p30 = 1;
      boss.atk *= 1.25;
      boss.en = 100;
      try { _('pop')(boss, 'PHASE III · CATACLYSME', 'debuff'); _('log')(`<b style="color:${fi.col}">🔥 ${fi.title} entre en Phase III (+25 % ATQ) !</b>`); } catch (e) { }
      triggerSignature(G, boss, fi);
    }

    // Festin macabre (étage 3) : si une unité vient de mourir
    if (fi.mech === 'quake' && G.fl === 3) {
      const deadCount = G.units.filter(x => x.dead).length;
      if (deadCount > (st.deadSeen | 0)) {
        st.deadSeen = deadCount;
        try { _('heal')(boss, 0.14); _('pop')(boss, 'FESTIN +14%', 'heal'); } catch (e) { }
      }
    }

    // Déclenchement cyclique de la capacité signature du Boss
    if (u === boss && !boss.dead) {
      st.turns++;
      if (st.turns % (fi.cd || 3) === 0) {
        triggerSignature(G, boss, fi);
      }
    }
  }

  /* Bandeau tactique en combat */
  function decoreCombat(html, G) {
    if (!G || G.kind !== 'dj' || G.over) return html;
    const fi = info(G.fl | 0);
    const turns = (G.djr && G.djr.turns) | 0;
    const cd = fi.cd || 3;
    const left = cd - (turns % cd);
    return html + `<div class="djr-hud" style="--dc:${fi.col}"><b>Étage ${G.fl} · ${fi.rule}</b><span>${fi.sig} dans ${left} tour${left > 1 ? 's' : ''}</span></div>`;
  }

  /* Bloc HTML injecté sur la fiche 3D de l'étage dans donjon.js */
  function cardHtml(f) {
    const fi = info(f);
    return `<div class="djr-tags" style="--dc:${fi.col}">
      <div class="djr-tag rule"><b>Salle · ${fi.rule} :</b>${fi.ruleD}</div>
      <div class="djr-tag sig"><b>Boss · ${fi.sig} :</b>${fi.sigD}</div>
    </div>`;
  }

  function init(ev) {
    EV = ev;
    injectCSS();
  }

  window.DonjonBosses = { init, info, cardHtml, onStart, onEndTurn, decoreCombat, FLOORS };
})();
