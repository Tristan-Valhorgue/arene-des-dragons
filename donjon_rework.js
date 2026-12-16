/* Arène des Dragons — Rework Tactique du Donjon (v163).
   ZERO boost artificiel de PV ou d'ATQ : toute la difficulté vient de mécaniques techniques,
   de vrais panels de 3 capacités variées par boss, de spawns d'alliés en 3D, de charges interruptibles
   (bouclier à briser), de marques, de vols de buffs et de synergies de salle uniques sur les 30 étages ! */
(function () {
  'use strict';
  let EV = null;
  const _ = c => EV(c);

  /* ==================== BIBLIOTHÈQUE D'ARCHÉTYPES DE CAPACITÉS TACTIQUES ====================
     Chaque boss possède un panel de 3 compétences distinctes qu'il alterne intelligemment :
     - summon  : invoque 2 alliés en 3D sur les emplacements libres du terrain (tant qu'ils vivent, le boss est protégé !)
     - charge  : prépare une attaque dévastatrice avec un Bouclier de Concentration -> si le joueur casse le bouclier avant son tour, le Boss est ÉTOURDI (interrompu !)
     - mark    : marque un dragon précis ("CIBLE MARQUÉE") -> au tour suivant, frappe chirurgicale (le joueur doit protéger/soigner ce dragon)
     - counter : posture de Riposte (1 tour) -> riposte si on tape le boss (le joueur doit taper les sbires ou se buffer)
     - steal   : vole les buffs de ton équipe et les applique au Boss + augmente les temps de recharge ennemis
     - combo   : Tour A pose Poison/Brûlure, Tour B détonne UNIQUEMENT sur les dragons encore affaiblis
     - tempo   : manipule la jauge de tour (fige le plus rapide / échange les jauges / accélère les sbires)
     - drain   : siphonne l'énergie ou transfère les PV des sbires vers le boss
     - dispel  : purge les boucliers/buffs + retarde les recharges (cd + 1)
     - freeze  : gèle le dragon le plus rapide et repousse la jauge */

  const FLOORS = {
    // PROFONDEUR I — LES CRYPTES SCELLÉES (1–10)
    1:  { title: 'Krag’Or, Chef de Horde', col: '#ff7a3a', rule: 'Appel de la Horde',
          ruleD: 'Tant que des renforts sont en vie, Krag’Or subit -40 % de dégâts.',
          summons: ['gobelin', 'chamane'],
          panel: [
            { k: 'summon', n: 'Cor de guerre', d: 'Invoque 2 renforts (Gobelin & Chamane) en 3D sur le terrain.' },
            { k: 'mark',   n: 'Défi du chef', d: 'Marque un dragon ; au prochain tour, frappe lourde sur la cible marquée.' },
            { k: 'tempo',  n: 'Tambours de charge', d: 'Donne +45 % jauge de tour à tous ses alliés invoqués.' }
          ]},
    2:  { title: 'Boréas, Cœur de Givre', col: '#60a5fa', rule: 'Blizzard tactique',
          ruleD: 'Brise son Bouclier de Givre pendant sa Charge pour l’interrompre et l’étourdir !',
          summons: ['loup', 'givreux'],
          panel: [
            { k: 'freeze', n: 'Souffle polaire', d: 'Gèle ton dragon le plus rapide et retire 25 % de jauge à l’équipe.' },
            { k: 'charge', n: 'Avalanche chargée', d: 'Charge 1 tour sous Bouclier : brise le bouclier pour l’interrompre !' },
            { k: 'summon', n: 'Meute glacée', d: 'Invoque 2 bêtes de givre qui ralentissent ton équipe.' }
          ]},
    3:  { title: 'Gorgoroth, l’Insatiable', col: '#a3e635', rule: 'Festin tactique',
          ruleD: 'Se soigne si tu laisses ses sbires survivre jusqu’à son tour de Festin.',
          summons: ['bandit', 'sorciere'],
          panel: [
            { k: 'summon', n: 'Rappel des pillards', d: 'Invoque 2 sbires sur le terrain.' },
            { k: 'drain',  n: 'Festin dévorant', d: 'Sacrifie 1 sbire blessé pour se soigner + gagner un bouclier.' },
            { k: 'dispel', n: 'Écrasement', d: 'Brise les boucliers alliés et pose DÉF− (2 tours).' }
          ]},
    4:  { title: 'Sire Valérion, Serment Brisé', col: '#ffd166', rule: 'Posture de Duel',
          ruleD: 'Quand il lève son Égide (Riposte), tape ses gardes ou soigne-toi au lieu de le frapper !',
          summons: ['pretresse', 'chevalier'],
          panel: [
            { k: 'summon',  n: 'Garde du Temple', d: 'Invoque 1 Prêtresse et 1 Chevalier en renfort.' },
            { k: 'counter', n: 'Posture d’Égide', d: 'Riposte pendant 1 tour si attaqué : focus les gardes ou buff ton équipe !' },
            { k: 'steal',   n: 'Jugement sacré', d: 'Vole 1 buff à tes dragons et retarde leur compétence spéciale (+1 tour).' }
          ]},
    5:  { title: 'Marée, Léviathan des Catacombes', col: '#38bdf8', rule: 'Cycle des Marées (Géant)',
          ruleD: 'Alterne Invocation de corsaires, Charge Tsunami interruptible et Purge des buffs.',
          summons: ['harpon', 'crocodile'],
          panel: [
            { k: 'summon', n: 'Appel des abysses', d: 'Invoque 2 créatures abyssales sur les flancs.' },
            { k: 'charge', n: 'Tsunami en préparation', d: 'Lève un Bouclier de Marée : brise-le avant son tour pour annuler le Tsunami !' },
            { k: 'dispel', n: 'Ressac purificateur', d: 'Retire les buffs de ton équipe et pose DÉF−.' }
          ]},
    6:  { title: 'Vespera, Dard d’Émeraude', col: '#4ade80', rule: 'Alchimie Venimeuse',
          ruleD: 'Ses détonations ne blessent que les dragons empoisonnés : purifie ou protège-les !',
          summons: ['cobra', 'chauvesouris'],
          panel: [
            { k: 'comboA', n: 'Nuage de spores', d: 'Pose Poison sur 2 dragons aléatoires (sans gros dégâts directs).' },
            { k: 'comboB', n: 'Détonation toxique', d: 'Fait exploser tous les Poisons actifs (étourdit les cibles touchées).' },
            { k: 'summon', n: 'Nuée venimeuse', d: 'Invoque 2 bêtes venimeuses rapides.' }
          ]},
    7:  { title: 'Malakor, Maître des Os', col: '#c084fc', rule: 'Lien Nécromantique',
          ruleD: 'Tant que ses Squelettes vivent, Malakor dévie -45 % des dégâts reçus.',
          summons: ['squelette', 'assassin'],
          panel: [
            { k: 'summon', n: 'Relèvement des morts', d: 'Invoque 2 morts-vivants (Squelette & Assassin) en 3D.' },
            { k: 'drain',  n: 'Siphon d’âmes', d: 'Vole 25 d’énergie à 2 dragons et soigne ses sbires.' },
            { k: 'mark',   n: 'Doigt de mort', d: 'Marque un dragon fragile ; frappe lourde au tour suivant si non protégé.' }
          ]},
    8:  { title: 'Sarn, Corsaire des Abysses', col: '#38bdf8', rule: 'Sabotage Pirate',
          ruleD: 'Vole l’énergie et retarde les compétences : joue vite tes ultimes avant sa bordée !',
          summons: ['forban', 'corbeau'],
          panel: [
            { k: 'summon', n: 'Équipage à l’abordage', d: 'Invoque 2 pirates rapides sur le pont.' },
            { k: 'steal',  n: 'Pillage d’énergie', d: 'Vole 30 d’énergie à tes dragons les plus chargés.' },
            { k: 'tempo',  n: 'Manœuvre éclair', d: 'Accélère tout son équipage (+40 % jauge) et recule ton équipe.' }
          ]},
    9:  { title: 'Tusk’ar, Colosse de Givre', col: '#93c5fd', rule: 'Charge Sismique',
          ruleD: 'Annonce ses charges 1 tour avant : brise son bouclier pour le faire tomber à genoux !',
          summons: ['givreux', 'ours'],
          panel: [
            { k: 'charge',  n: 'Piétinement chargé', d: 'Bouclier de Charge : brise-le pour l’étourdir 1 tour !' },
            { k: 'dispel',  n: 'Brise-rempart', d: 'Détruit tous les boucliers alliés et repousse la jauge de 25 %.' },
            { k: 'counter', n: 'Peau de glacier', d: 'Posture de Riposte 1 tour : renvoie une onde de givre si frappé.' }
          ]},
    10: { title: 'Nihil, Ombre des Cryptes', col: '#a855f7', rule: 'Éclipse Tactique (Géant)',
          ruleD: 'Enchaîne Invocation d’Échos, Surcharge d’énergie et Charge du Néant interruptible.',
          summons: ['sentinelle', 'mage'],
          panel: [
            { k: 'summon', n: 'Échos du Néant', d: 'Invoque 2 gardiens du Néant qui le protègent (-40 % dégâts subis).' },
            { k: 'steal',  n: 'Faille d’énergie', d: 'Vole 1 buff + 25 énergie et augmente les recharges (+1 tour).' },
            { k: 'charge', n: 'Singularité chargée', d: 'Prépare l’Éclipse sous Bouclier : brise-le pour l’interrompre !' }
          ]},

    // PROFONDEUR II — LES FORGES ENGLOUTIES (11–20)
    11: { title: 'Ignis-Fer, Golem d’Obsidienne', col: '#ff6a2a', rule: 'Fournaise Réactive',
          ruleD: 'Alterne Posture de Magma (Riposte brûlante) et Charge volcanique à interrompre.',
          summons: ['salamandre', 'forban'],
          panel: [
            { k: 'counter', n: 'Carapace en fusion', d: 'Posture de Riposte 1 tour : brûle tout attaquant.' },
            { k: 'summon',  n: 'Éclats de magma', d: 'Invoque 2 créatures de feu sur le terrain.' },
            { k: 'charge',  n: 'Marteau de lave', d: 'Bouclier de Charge : brise-le pour interrompre le séisme !' }
          ]},
    12: { title: 'Pyra-Sting, Manticore Cendrée', col: '#fb923c', rule: 'Double Détonation',
          ruleD: 'Pose Brûlure + Poison puis détonne les statuts restants.',
          summons: ['hyene', 'sorciere'],
          panel: [
            { k: 'comboA', n: 'Pluie de braises', d: 'Pose Brûlure et Poison sur 2 dragons.' },
            { k: 'comboB', n: 'Ignition cendrée', d: 'Détonne tous les statuts actifs + étourdit.' },
            { k: 'mark',   n: 'Traque aérienne', d: 'Marque ton dragon le plus rapide pour une frappe ciblée.' }
          ]},
    13: { title: 'Brimstone, Troll des Forges', col: '#f97316', rule: 'Forge Vivante',
          ruleD: 'Invoque des Prêtresses qui le soignent : élimine-les en priorité !',
          summons: ['pretresse', 'berserker'],
          panel: [
            { k: 'summon', n: 'Forgerons alliés', d: 'Invoque 1 Prêtresse et 1 Berserker en 3D.' },
            { k: 'drain',  n: 'Souffle de forge', d: 'Transfère de la vitalité et pose Régénération.' },
            { k: 'dispel', n: 'Coup de masse', d: 'Brise les boucliers et pose DÉF−.' }
          ]},
    14: { title: 'Aurélion, Griffon Solaire', col: '#fbbf24', rule: 'Maîtrise du Tempo',
          ruleD: 'Manipule l’ordre des tours : contrôle sa vitesse ou utilise la riposte !',
          summons: ['aigle', 'lancier'],
          panel: [
            { k: 'tempo',  n: 'Vent solaire', d: 'Retire 35 % de jauge à tes 2 dragons les plus rapides.' },
            { k: 'summon', n: 'Escorte ailée', d: 'Invoque 2 gardes rapides sur les flancs.' },
            { k: 'mark',   n: 'Piqué aveuglant', d: 'Marque un dragon puis plonge dessus au tour suivant.' }
          ]},
    15: { title: 'Kaldera, Cœur du Volcan', col: '#ef4444', rule: 'Éruption Contrôlée (Géant)',
          ruleD: 'Alterne Renforts de lave, Combo Brûlure et Charge Éruptive interruptible !',
          summons: ['salamandre', 'golem'],
          panel: [
            { k: 'summon', n: 'Enfants du cratère', d: 'Invoque 2 gardiens de lave qui le protègent (-40 % dégâts).' },
            { k: 'comboA', n: 'Pluie de cendres', d: 'Embrase 3 dragons (Brûlure 2 tours).' },
            { k: 'charge', n: 'Éruption chargée', d: 'Bouclier volcanique : brise-le pour étourdir Kaldera !' }
          ]},
    16: { title: 'Médusor, Basilic Pétrifiant', col: '#84cc16', rule: 'Regard Tactique',
          ruleD: 'Pétrifie ton plus gros attaquant et détonne les poisons.',
          summons: ['cobra', 'assassin'],
          panel: [
            { k: 'freeze', n: 'Regard de pierre', d: 'Pétrifie (étourdit) ton dragon le plus dangereux.' },
            { k: 'comboA', n: 'Venin acide', d: 'Pose Poison + DÉF− sur 2 dragons.' },
            { k: 'comboB', n: 'Morsure fatale', d: 'Détonne les statuts et vole 20 énergie.' }
          ]},
    17: { title: 'Sarn, Amiral de Braise', col: '#f97316', rule: 'Flotte de Guerre',
          ruleD: 'Invoque son équipage et pille ton énergie pour bloquer tes ultimes.',
          summons: ['harpon', 'sorciere'],
          panel: [
            { k: 'summon', n: 'Renforts du navire', d: 'Invoque 2 flibustiers en 3D.' },
            { k: 'steal',  n: 'Sabotage total', d: 'Vole 30 énergie + retarde les spéciales (+1 tour).' },
            { k: 'charge', n: 'Canon principal', d: 'Charge sa bordée sous Bouclier : brise-le pour annuler !' }
          ]},
    18: { title: 'Vulcanok, Ogre Forgeron', col: '#ef4444', rule: 'Briseur d’Armures',
          ruleD: 'Punit les boucliers et alterne Posture de Riposte + Marque d’Enclume.',
          summons: ['berserker', 'chamane'],
          panel: [
            { k: 'dispel',  n: 'Coup d’enclume', d: 'Détruit tous les boucliers alliés et inflige DÉF−.' },
            { k: 'counter', n: 'Garde d’acier', d: 'Posture de Riposte 1 tour : ne le frappe pas directement !' },
            { k: 'mark',    n: 'Fer rouge', d: 'Marque une cible pour une frappe écrasante au tour suivant.' }
          ]},
    19: { title: 'Aegis-Sol, Paladin d’Or Fondu', col: '#ffd166', rule: 'Phalange Sacrée',
          ruleD: 'Vole tes buffs et protège ses alliés : disperse ses protections !',
          summons: ['chevalier', 'pretresse'],
          panel: [
            { k: 'summon',  n: 'Ordre d’Or', d: 'Invoque 1 Chevalier et 1 Prêtresse.' },
            { k: 'steal',   n: 'Confiscation divine', d: 'Vole jusqu’à 2 buffs à ton équipe.' },
            { k: 'counter', n: 'Mur rayonnant', d: 'Posture de Riposte 1 tour + bouclier léger.' }
          ]},
    20: { title: 'Léviathan Bouillant', col: '#38bdf8', rule: 'Geyser Tactique (Géant)',
          ruleD: 'Alterne Nuée abyssale, Purge de buffs et Charge Geyser interruptible !',
          summons: ['crocodile', 'harpon'],
          panel: [
            { k: 'summon', n: 'Marée vivante', d: 'Invoque 2 créatures abyssales en renfort.' },
            { k: 'dispel', n: 'Vapeur brûlante', d: 'Purge tous les buffs alliés et pose Brûlure.' },
            { k: 'charge', n: 'Geyser colossal', d: 'Charge 1 tour sous Bouclier : brise-le pour l’étourdir !' }
          ]},

    // PROFONDEUR III — L'ABÎME SANS ÉTOILES (21–30)
    21: { title: 'Vex’Mor, Nécromancien Abyssal', col: '#a855f7', rule: 'Armée des Ombres',
          ruleD: 'Invoque sans cesse des spectres qui réduisent ses dégâts subis de 45 %.',
          summons: ['squelette', 'sorciere'],
          panel: [
            { k: 'summon', n: 'Légion spectrale', d: 'Invoque 2 morts-vivants en 3D.' },
            { k: 'drain',  n: 'Moisson d’âmes', d: 'Absorbe la vie des sbires et pose Poison.' },
            { k: 'steal',  n: 'Malédiction', d: 'Vole 1 buff et retarde les compétences spéciales.' }
          ]},
    22: { title: 'Krono-X, Sentinelle Astrale', col: '#818cf8', rule: 'Paradoxe Temporel',
          ruleD: 'Manipule l’ordre des tours et charge une onde temporelle interruptible.',
          summons: ['mage', 'chasseur'],
          panel: [
            { k: 'tempo',  n: 'Arrêt du temps', d: 'Met à 0 % la jauge de tes 2 dragons les plus rapides.' },
            { k: 'charge', n: 'Faille chronale', d: 'Bouclier temporel : brise-le avant son tour pour l’étourdir !' },
            { k: 'summon', n: 'Anomalies astrales', d: 'Invoque 2 gardiens temporels.' }
          ]},
    23: { title: 'Kryos, Yéti du Zéro Absolu', col: '#38bdf8', rule: 'Glaciation Tactique',
          ruleD: 'Alterne Gel ciblé, Posture de Glace et Meute polaire.',
          summons: ['givreux', 'loup'],
          panel: [
            { k: 'freeze',  n: 'Zéro absolu', d: 'Gèle ton dragon le plus rapide et retire 30 % de jauge.' },
            { k: 'counter', n: 'Miroir de givre', d: 'Posture de Riposte 1 tour : gèle qui le frappe.' },
            { k: 'summon',  n: 'Meute du blizzard', d: 'Invoque 2 créatures polaires.' }
          ]},
    24: { title: 'Umbra, Panthère du Néant', col: '#c084fc', rule: 'Chasse Prédatrice',
          ruleD: 'Marque toujours ton dragon le plus blessé : garde un soin ou bouclier prêt !',
          summons: ['assassin', 'corbeau'],
          panel: [
            { k: 'mark',   n: 'Marque du prédateur', d: 'Marque ton dragon le plus blessé (exécution au tour suivant).' },
            { k: 'tempo',  n: 'Foulée d’ombre', d: 'Gagne +45 % jauge et vole 20 énergie.' },
            { k: 'summon', n: 'Ombre jumelle', d: 'Invoque 2 assassins rapides.' }
          ]},
    25: { title: 'Gaïa Corrompue', col: '#22c55e', rule: 'Forêt Vivante (Géant)',
          ruleD: 'Invoque des pousses soigneuses + Combo Poison + Charge de Ronces à briser !',
          summons: ['moussu', 'pretresse'],
          panel: [
            { k: 'summon', n: 'Éveil des ronces', d: 'Invoque 2 gardiens végétaux qui la protègent (-40 % dégâts).' },
            { k: 'comboA', n: 'Pollen corrompu', d: 'Pose Poison sur 3 dragons.' },
            { k: 'charge', n: 'Floraison fatale', d: 'Bouclier de ronces : brise-le pour interrompre son soin/AoE !' }
          ]},
    26: { title: 'Krag’Void, Chef de Guerre Abyssal', col: '#e879f9', rule: 'Horde du Vide',
          ruleD: 'Invoque des guerriers et accélère toute sa horde.',
          summons: ['orque', 'berserker'],
          panel: [
            { k: 'summon', n: 'Portail de horde', d: 'Invoque 2 guerriers du Vide.' },
            { k: 'tempo',  n: 'Cri abyssal', d: 'Donne +50 % jauge à tous ses alliés.' },
            { k: 'mark',   n: 'Cible prioritaire', d: 'Marque un dragon pour un assaut concentré.' }
          ]},
    27: { title: 'Nyx-Aile, Griffon du Crépuscule', col: '#a855f7', rule: 'Tempête de Purge',
          ruleD: 'Vole tes buffs, brise tes boucliers et contrôle la jauge de tour.',
          summons: ['aigle', 'lancier'],
          panel: [
            { k: 'steal',  n: 'Vol crépusculaire', d: 'Vole 2 buffs à ton équipe + retarde les recharges.' },
            { k: 'dispel', n: 'Rafale d’ombre', d: 'Brise les boucliers et pose ATQ−.' },
            { k: 'tempo',  n: 'Envol nocturne', d: 'Réduit la jauge alliée de 30 % et s’accélère.' }
          ]},
    28: { title: 'Arcanus, Archimage du Néant', col: '#6366f1', rule: 'Surcharge Arcanique',
          ruleD: 'Punit l’énergie stockée et charge des sorts massifs à interrompre !',
          summons: ['necro', 'sorciere'],
          panel: [
            { k: 'steal',  n: 'Implosion de mana', d: 'Brûle 35 énergie à chaque dragon (dégâts selon l’énergie).' },
            { k: 'charge', n: 'Nova arcanique', d: 'Charge sous Bouclier magique : brise-le pour l’étourdir !' },
            { k: 'summon', n: 'Apprentis du Néant', d: 'Invoque 2 mages sombres.' }
          ]},
    29: { title: 'Séraphine Brisée, Céleste Déchue', col: '#fde047', rule: 'Jugement Alterné',
          ruleD: 'Alterne Posture Céleste (Riposte), Garde d’Anges et Rayon chargé interruptible.',
          summons: ['paladin', 'pretresse'],
          panel: [
            { k: 'summon',  n: 'Chœur déchu', d: 'Invoque 2 gardiens célestes.' },
            { k: 'counter', n: 'Halo de riposte', d: 'Posture de Riposte 1 tour : ne la frappe pas directement !' },
            { k: 'charge',  n: 'Supernova brisée', d: 'Bouclier stellaire : brise-le avant son tour pour l’interrompre !' }
          ]},
    30: { title: 'Érèbe, Souverain de l’Abîme', col: '#ff3a6a', rule: 'Maître de l’Abîme (Boss Final)',
          ruleD: 'Combine TOUTES les tactiques : Invocation de gardes, Vol de buffs, Marque fatale et Charge du Néant !',
          summons: ['necro', 'sentinelle'],
          panel: [
            { k: 'summon', n: 'Garde de l’Abîme', d: 'Invoque 2 gardiens d’élite (réduisent de 40 % les dégâts sur Érèbe).' },
            { k: 'steal',  n: 'Couronne du Néant', d: 'Vole les buffs + 30 énergie et retarde les spéciales.' },
            { k: 'charge', n: 'Cataclysme absolu', d: 'Bouclier du Néant : brise-le en 1 tour pour l’étourdir, sinon déchaînement !' }
          ]}
  };

  const info = f => FLOORS[f] || FLOORS[((f - 1) % 30) + 1] || FLOORS[1];

  function injectCSS() {
    if (document.getElementById('djr-css')) return;
    const s = document.createElement('style');
    s.id = 'djr-css';
    s.textContent = `
.djr-tags{display:flex;flex-direction:column;gap:4px;margin:7px 0 4px}
.djr-tag{padding:5px 8px;border-radius:9px;font-size:11px;line-height:1.3;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05)}
.djr-tag.rule{border-color:rgba(255,209,102,.48);background:rgba(255,209,102,.09)}
.djr-tag.kit{border-color:color-mix(in srgb,var(--dc,#c084fc) 50%,transparent);background:color-mix(in srgb,var(--dc,#c084fc) 10%,transparent)}
.djr-tag b{color:#ffd166;margin-right:4px}
.djr-kit-row{display:block;margin-top:2px;color:#ede7ff}
.djr-kit-row em{font-style:normal;font-weight:800;color:var(--dc,#e9d5ff)}
.djr-hud{position:fixed;bottom:calc(156px + var(--sb,0px));left:50%;transform:translateX(-50%);z-index:11;max-width:min(580px,calc(100vw - 24px));
  padding:6px 14px;border-radius:999px;background:rgba(12,7,26,.88);border:1.5px solid color-mix(in srgb,var(--dc,#ffd166) 70%,transparent);
  color:#fff6ec;font:700 11.5px/1.25 Inter,system-ui,sans-serif;pointer-events:none;box-shadow:0 6px 20px rgba(0,0,0,.55);
  display:flex;align-items:center;gap:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.djr-hud.alert{border-color:#ff5a5f;background:rgba(56,12,24,.92);box-shadow:0 0 18px rgba(255,90,95,.45)}
.djr-hud b{color:var(--dc,#ffd166);font-weight:900}
.djr-hud span{color:#e6ddfa;overflow:hidden;text-overflow:ellipsis}
`;
    document.head.appendChild(s);
  }

  function fxBurst(u, col) {
    try {
      if (!_('V') || !u || !u.m) return;
      const p = _('wp')(u, 1.3);
      _('ringFx')(p.clone().setY(0.2), col, u.giant ? 6.5 : 4.2, 650);
      _('burstAt')(p, col, 14, 1);
      _('shake')(200);
    } catch (e) { }
  }

  /* ==================== SPAWN D'ALLIÉS 3D EN PLEIN COMBAT ==================== */
  function spawnAdds(G, boss, fi) {
    const byId = _('byId'), mkUnit = _('mkUnit'), buildChar = _('buildChar'), V = _('V');
    const existingAdds = G.units.filter(x => x.team === 1 && !x.dead && x !== boss);
    if (existingAdds.length >= 2) return false; // max 2 sbires simultanés pour garder la lisibilité
    const usedSlots = new Set(G.units.filter(x => x.team === 1 && !x.dead).map(x => x.slot));
    const freeSlots = [0, 1, 2, 3, 4].filter(s => !usedSlots.has(s) && s !== boss.slot);
    const pool = fi.summons || ['gobelin', 'sorciere'];
    let spawned = 0;

    for (let i = 0; i < 2 && freeSlots.length && (existingAdds.length + spawned) < 2; i++) {
      const id = pool[i % pool.length];
      if (!byId(id)) continue;
      const slot = freeSlots.shift();
      const lvl = Math.max(1, (boss.lvl | 0) - 4);
      const spec = { id, l: lvl, mn: true, k: 700 + ((G.turn | 0) * 10) + i };
      const nu = mkUnit(spec, 1, slot);
      nu._djrAdd = 1;
      nu.tm = 35;
      G.units.push(nu);
      if (V && buildChar) {
        try {
          nu.m = buildChar(nu);
          fxBurst(nu, fi.col || '#ffd166');
        } catch (e) { }
      }
      spawned++;
    }
    if (spawned > 0) {
      try {
        _('pop')(boss, `+${spawned} RENFORT${spawned > 1 ? 'S' : ''}`, 'debuff');
        _('log')(`<b style="color:${fi.col}">✦ ${fi.title} invoque ${spawned} renfort${spawned > 1 ? 's' : ''} en 3D !</b>`);
      } catch (e) { }
      return true;
    }
    return false;
  }

  /* ==================== DÉMARRAGE (ZÉRO BOOST PV/ATQ !) ==================== */
  function onStart(G) {
    if (!G || G.kind !== 'dj') return;
    const f = G.fl | 0, fi = info(f);
    G.djr = { f, fi, idx: 0, charging: 0, counter: 0, markUid: '', alert: '' };
  }

  /* ==================== EXÉCUTION DU PANEL DE CAPACITÉS DU BOSS ==================== */
  function execSkill(G, boss, fi, sk) {
    const heroes = G.units.filter(u => u.team === 0 && !u.dead);
    if (!heroes.length || boss.dead) return;
    const dmg = _('dmg'), addEff = _('addEff'), heal = _('heal'), pop = _('pop'), log = _('log');
    const col = fi.col || '#ffd166';
    const st = G.djr;

    fxBurst(boss, col);
    pop(boss, sk.n.toUpperCase(), 'debuff');
    log(`<b style="color:${col}">✦ ${fi.title} utilise ${sk.n} !</b> ${sk.d}`);

    switch (sk.k) {
      case 'summon': {
        if (!spawnAdds(G, boss, fi)) {
          // Si les sbires sont déjà là, le boss les booste en jauge et bouclier !
          G.units.filter(x => x.team === 1 && !x.dead && x !== boss).forEach(a => {
            a.tm = Math.min(95, (a.tm || 0) + 40);
            a.sh = (a.sh || 0) + Math.round(a.max * 0.25);
          });
        }
        break;
      }
      case 'charge': {
        st.charging = 1;
        boss.sh = Math.max(boss.sh || 0, Math.round(boss.max * 0.14));
        st.alert = `⚡ ${sk.n} — Brise le bouclier du Boss avant son tour pour l’interrompre !`;
        pop(boss, 'CHARGE ! BRISE LE BOUCLIER', 'debuff');
        break;
      }
      case 'mark': {
        const tgt = heroes.slice().sort((a, b) => (a.hp / a.max) - (b.hp / b.max))[0];
        if (tgt) {
          st.markUid = tgt.uid;
          st.alert = `🎯 ${tgt.tpl.name} est MARQUÉ ! Protège ou soigne ce dragon !`;
          pop(tgt, 'CIBLE MARQUÉE', 'debuff');
        }
        break;
      }
      case 'counter': {
        st.counter = 1;
        boss.sh = (boss.sh || 0) + Math.round(boss.max * 0.08);
        st.alert = `🛡 Posture de RIPOSTE active — Ne frappe pas le Boss ce tour !`;
        pop(boss, 'POSTURE RIPOSTE', 'info');
        break;
      }
      case 'steal': {
        let stolen = 0;
        heroes.forEach(h => {
          const buffs = (h.eff || []).filter(e => _('EFF')[e.k] && _('EFF')[e.k].buff);
          if (buffs.length && stolen < 2) {
            const b = buffs[0];
            h.eff = h.eff.filter(e => e !== b);
            addEff(boss, b.k, 2);
            stolen++;
            pop(h, 'BUFF VOLÉ', 'debuff');
          }
          h.en = Math.max(0, (h.en || 0) - 25);
          if (h.cd > 0) h.cd++;
        });
        boss.en = Math.min(100, (boss.en || 0) + 25);
        break;
      }
      case 'comboA': {
        const pick = heroes.slice().sort(() => Math.random() - 0.5).slice(0, Math.min(3, heroes.length));
        pick.forEach(h => {
          addEff(h, G.fl === 15 || G.fl === 11 ? 'burn' : 'scandal', 2);
          if (G.fl === 12) addEff(h, 'burn', 2);
        });
        st.alert = `☠ Statuts posés ! Purifie tes dragons avant la Détonation !`;
        break;
      }
      case 'comboB': {
        let hits = 0;
        heroes.forEach(h => {
          const aff = (h.eff || []).some(e => e.k === 'scandal' || e.k === 'burn');
          if (aff) {
            hits++;
            dmg(h, Math.round(boss.atk * 1.1), false, 'détonation');
            if (!h.dead) addEff(h, 'stun', 1);
          }
        });
        if (!hits) { pop(boss, 'ESQUIVÉ (0 STATUT)', 'info'); log('Aucun dragon affaibli : la détonation échoue !'); }
        break;
      }
      case 'tempo': {
        const fast = heroes.slice().sort((a, b) => (b.tm || 0) - (a.tm || 0)).slice(0, 2);
        fast.forEach(h => { h.tm = Math.max(0, (h.tm || 0) - 45); pop(h, 'TEMPO −45%', 'debuff'); });
        G.units.filter(x => x.team === 1 && !x.dead).forEach(a => { a.tm = Math.min(95, (a.tm || 0) + 35); });
        break;
      }
      case 'freeze': {
        const fast = heroes.slice().sort((a, b) => b.tpl.spd - a.tpl.spd)[0];
        if (fast) { addEff(fast, 'stun', 1); pop(fast, 'GELÉ', 'debuff'); }
        heroes.forEach(h => { h.tm = Math.max(0, (h.tm || 0) - 25); });
        break;
      }
      case 'drain': {
        const add = G.units.find(x => x.team === 1 && !x.dead && x !== boss);
        if (add) {
          const take = Math.round(add.hp * 0.5);
          add.hp = Math.max(1, add.hp - take);
          heal(boss, 0.10);
          boss.sh = (boss.sh || 0) + Math.round(boss.max * 0.10);
          pop(boss, 'TRANSFERT', 'heal');
        } else {
          heroes.slice(0, 2).forEach(h => { h.en = Math.max(0, (h.en || 0) - 25); addEff(h, 'scandal', 2); });
        }
        break;
      }
      case 'dispel': {
        heroes.forEach(h => {
          const hadSh = (h.sh || 0) > 0;
          h.sh = 0;
          h.eff = (h.eff || []).filter(e => !(_('EFF')[e.k] && _('EFF')[e.k].buff));
          if (hadSh) pop(h, 'BOUCLIER BRISÉ', 'debuff');
          addEff(h, 'defDown', 2);
        });
        break;
      }
    }
  }

  /* ==================== HOOK DE FIN DE TOUR (CONTRE-JEU INTERACTIF !) ==================== */
  function onEndTurn(u) {
    const G = _('G');
    if (!G || G.kind !== 'dj' || G.over) return;
    if (!G.djr) onStart(G);
    const st = G.djr, fi = st.fi;
    const boss = G.units.find(x => x.team === 1 && !x.dead && (x.boss || x.giant));
    if (!boss) return;

    // 1. Vérification Charge Interruptible : si un héros vient de briser le bouclier du boss en charge -> INTERROMPU !
    if (st.charging && (boss.sh || 0) <= 0 && u && u.team === 0) {
      st.charging = 0;
      st.alert = '';
      try {
        _('addEff')(boss, 'stun', 1);
        _('addEff')(boss, 'defDown', 2);
        _('pop')(boss, 'CHARGE INTERROMPUE !', 'info');
        _('log')(`<b style="color:#7cf2a3">✦ Bouclier brisé ! ${fi.title} est interrompu et étourdi !</b>`);
      } catch (e) { }
      return;
    }

    // 2. Posture de Riposte : si un héros attaque le Boss pendant sa Posture de Riposte -> contre-attaque !
    if (st.counter && u && u.team === 0 && !u.dead && boss.hp < (st.bossHpSnap || boss.max)) {
      try {
        _('dmg')(u, Math.round(boss.atk * 0.72), false, 'riposte');
        _('pop')(u, 'RIPOSTE !', 'debuff');
        if (G.fl === 11) _('addEff')(u, 'burn', 2);
        if (G.fl === 23) _('addEff')(u, 'stun', 1);
      } catch (e) { }
    }
    st.bossHpSnap = boss.hp;

    // 3. Protection par les sbires invoqués : si le Boss a des renforts vivants, il reçoit un léger bouclier tactique
    const addsAlive = G.units.filter(x => x.team === 1 && !x.dead && x !== boss);
    if (addsAlive.length && u && u.team === 0 && !st.charging) {
      st.alert = `🛡 ${addsAlive.length} renfort${addsAlive.length > 1 ? 's' : ''} actif${addsAlive.length > 1 ? 's' : ''} — Élimine-les pour exposer ${fi.title} !`;
    } else if (!st.charging && !st.counter && !st.markUid) {
      st.alert = '';
    }

    // 4. Tour du Boss : résout d'abord Charge/Marque, puis exécute la prochaine compétence de son Panel !
    if (u === boss && !boss.dead) {
      st.counter = 0;

      // Résolution d'une Charge non interrompue
      if (st.charging) {
        st.charging = 0;
        st.alert = '';
        fxBurst(boss, '#ff3a6a');
        try {
          _('pop')(boss, 'DÉCHAÎNEMENT !', 'debuff');
          _('log')(`<b style="color:#ff5a5f">🔥 ${fi.title} libère son attaque chargée (non interrompue) !</b>`);
          G.units.filter(h => h.team === 0 && !h.dead).forEach(h => {
            _('dmg')(h, Math.round(boss.atk * 1.15), false, 'charge');
          });
        } catch (e) { }
        return;
      }

      // Résolution d'une Cible Marquée
      if (st.markUid) {
        const tgt = G.units.find(h => h.uid === st.markUid && !h.dead);
        st.markUid = '';
        st.alert = '';
        if (tgt) {
          fxBurst(tgt, fi.col);
          try {
            _('dmg')(tgt, Math.round(boss.atk * 1.35), true, 'cible marquée');
            _('pop')(tgt, 'EXÉCUTION MARQUÉE', 'debuff');
          } catch (e) { }
        }
      }

      // Exécute la compétence suivante du Panel (rotation variée de 3 capacités !)
      const panel = fi.panel || [];
      if (panel.length) {
        const sk = panel[st.idx % panel.length];
        st.idx++;
        execSkill(G, boss, fi, sk);
      }
    }
  }

  /* ==================== BANDEAU TACTIQUE EN COMBAT (TÉLÉGRAPHE LA PROCHAINE ATTAQUE) ==================== */
  function decoreCombat(html, G) {
    if (!G || G.kind !== 'dj' || G.over) return html;
    const fi = info(G.fl | 0);
    const st = G.djr || { idx: 0, alert: '' };
    const nextSk = (fi.panel || [])[st.idx % Math.max(1, (fi.panel || []).length)];
    const hasAlert = !!st.alert;
    const txt = hasAlert ? st.alert : `Prochaine capacité : ${nextSk ? nextSk.n : fi.rule}`;
    return html + `<div class="djr-hud${hasAlert ? ' alert' : ''}" style="--dc:${fi.col}"><b>Étage ${G.fl} · ${fi.rule}</b><span>${txt}</span></div>`;
  }

  /* Fiche complète des 3 capacités du Boss sur l'écran 3D du Donjon */
  function cardHtml(f) {
    const fi = info(f);
    const kit = (fi.panel || []).map((sk, i) => `<span class="djr-kit-row"><em>${i + 1}. ${sk.n}</em> — ${sk.d}</span>`).join('');
    return `<div class="djr-tags" style="--dc:${fi.col}">
      <div class="djr-tag rule"><b>Salle · ${fi.rule} :</b>${fi.ruleD}</div>
      <div class="djr-tag kit"><b>Panel du Boss :</b>${kit}</div>
    </div>`;
  }

  function init(ev) {
    EV = ev;
    injectCSS();
  }

  window.DonjonBosses = { init, info, cardHtml, onStart, onEndTurn, decoreCombat, FLOORS };
})();
