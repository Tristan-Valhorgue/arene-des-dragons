/* Arène des Dragons : récompenses limitées par jour (v336, demandé : « il faut des limite de raid de tout »).
   UNE règle, la même partout :
   - on peut toujours jouer (sauf aux Titans : 10 combats par jour en tout, v359) ;
   - une première victoire (étape, étage, mission, nouveau palier de Raid) est toujours payée et n'entame pas la limite ;
   - un combat REJOUÉ ne paie qu'un certain nombre de fois par jour ; après, c'est de l'entraînement : rien à gagner, rien à perdre ;
   - un combat perdu ou abandonné n'entame pas la limite (seul le Raid paie même perdu, dès 10 % de dégâts : il compte donc dès qu'il paie).
   Le compteur est dans la partie (SV.eco, economie.js) et s'écrit dans la même sauvegarde que le butin : recharger la page ne le remet pas à zéro
   et ne paie pas deux fois. Il repart à 0 h UTC ; Titans, duels, défis et Histoire à deux gardent minuit, heure de l'appareil. */
(function () {
  'use strict';

  /* ==================== LE TABLEAU : le seul endroit à régler ====================
     n = nombre de combats rejoués payés par jour */
  const TABLEAU = {
    /* v356 : chiffres de GPT (31/12). Raids, Campagne de guilde, Donjon et Épreuves : compteur dans SV.eco (economie.js), repart à 0 h UTC. Histoire : rejouer ne rapporte rien */
    raid:  { n: 3,  nom: 'Raids de guilde' },            // reprise = 20 % des ressources (economie.js) ; tous les boss et toutes les difficultés ensemble, seul ou en groupe (guilde.js)
    gcamp: { n: 3,  nom: 'Campagne de guilde' },         // guilde.js
    dj:    { n: 3,  nom: 'Donjon' },                     // finishDj (index.html)
    tri:   { n: 3,  nom: 'Épreuves légendaires' },       // finish2 (index.html)
    hist:  { n: 0,  nom: 'Histoire' },                   // finHist (onboarding_rework.js)
    /* déjà limités avant la v336 : chiffres inchangés, chaque module garde son propre compteur mais lit son nombre ici */
    h2:    { n: 10, nom: 'Histoire à deux' },            // histoire2.js
    tit:   { n: 5, combats: 10, nom: 'Antre des Titans' },   // titans.js : n = combats payés par jour ; combats = combats en tout par jour (v359), ensuite retour le lendemain
    defi:  { n: 5,  nom: 'défis solo de l’Arène' },      // arene_rework.js
    duel:  { n: 10, nom: 'duels en ligne' }              // duel.js
  };
  /* Limités autrement, à régler chez eux (rien à changer ici) :
     Campagne, Caverne, Côte, Volcan et leurs simulations = énergie (energie_reliques.js) ; Expédition = 1 remise à neuf gratuite par jour (index.html) ;
     Événements = 3 essais par cycle (evenements.js, « tries ») ; Arène classée = attaques du jour données par le serveur (classement.js) ;
     quêtes, missions et offrandes = une fois par jour ou par semaine (quetes.js, guilde_ecrans.js) ; Boutique de guilde = stocks (guilde_boutique.js). */

  let partie = null;                                     // () => SV
  const p2 = n => (n < 10 ? '0' : '') + n;
  const jour = () => { const d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) };
  /* même jour, ou horloge reculée après coup : le compteur reste ; une date absurde (plus de 8 jours d'avance) ne bloque personne (règle de guilde.js) */
  const tient = (j, auj) => typeof j === 'string' && j >= auj && Date.parse(j) - Date.parse(auj) <= 8 * 864e5;
  const ECO = { raid: 1, gcamp: 1, dj: 1, tri: 1 }, eco = m => ECO[m] && window.Economie && partie && partie() ? Economie : null;
  const max = m => eco(m) ? eco(m).limite : TABLEAU[m] ? TABLEAU[m].n : 0;
  function lit() {                                       // ancienne partie sans SV.lim : compteurs à zéro
    const sv = partie && partie(), l = sv && sv.lim, auj = jour();
    if (!(l && typeof l === 'object' && l.n && typeof l.n === 'object' && tient(l.j, auj))) return null;
    if (l.j > auj) l.j = auj;                            // horloge avancée puis remise à l'heure : bloqué jusqu'à demain, pas plus longtemps
    return l;
  }
  const fait = m => { if (eco(m)) return max(m) - eco(m).reprises(partie(), m); const l = lit(), n = l ? +l.n[m] : 0; return n > 0 ? Math.min(max(m), Math.floor(n)) : 0 };
  const reste = m => max(m) - fait(m);
  /* à appeler une seule fois par combat gagné, juste avant de payer et d'enregistrer : vrai = payer, faux = entraînement */
  function prend(m, premiere) {
    const sv = partie && partie();
    if (premiere || !sv || !TABLEAU[m]) return true;
    if (eco(m)) return eco(m).reprendre(sv, m);
    if (reste(m) <= 0) return false;
    const n = fait(m) + 1;
    if (!lit()) sv.lim = { j: jour(), n: {} };
    sv.lim.n[m] = n; return true;
  }

  /* ---------- textes ---------- */
  const DERN = 'C’était la dernière récompense du jour. Tu peux continuer à t’entraîner.';
  const FINI = 'Entraînement : plus de récompense aujourd’hui, retour demain';
  /* avant le combat. o.premiere : victoire toujours payée ; o.palier : Raid dont le record peut encore monter */
  function puce(m, o) {
    o = o || {}; const r = reste(m), t = max(m);
    if (m === 'hist') return '<span class="limj">Une étape déjà gagnée se rejoue pour l’histoire, sans butin</span>';
    if (o.premiere) return `<span class="limj ok">${o.palier ? 'Premier palier' : 'Première victoire'} : toujours récompensé${o.palier ? '' : 'e'}</span>`;
    return r > 0 ? `<span class="limj">Récompenses aujourd’hui : encore <b>${r}</b> sur ${t}</span>`
      : `<span class="limj zero">${FINI}${o.palier ? '. Un nouveau palier reste récompensé' : ''}</span>`;
  }
  /* après le combat. r = G.rew ; r.entr = entraînement ; r.first ou r.neuf = première fois */
  function bilan(G) {
    const r = G && G.rew, m = G && G.kind;
    if (!r || r.lost || r.deja || !TABLEAU[m] || m === 'tit') return '';   // Titans : leur écran a déjà sa phrase
    if (m === 'h2' && !r.plafond) {                      // Histoire à deux : son compteur est à part (SV.h2.j)
      const sv = partie && partie(), n = max(m) - ((sv && sv.h2 && sv.h2.j && sv.h2.j.n) | 0);
      return !r.rejoue ? '' : n > 0 ? `Récompenses aujourd’hui : encore ${n} sur ${max(m)}` : DERN;
    }
    if (m === 'hist') return r.entr ? 'Histoire déjà terminée ici : rejoue la Campagne pour gagner du butin.' : '';
    if (r.entr || r.plafond) return `Entraînement : ${max(m) > 1 ? `les ${max(m)} récompenses du jour sont déjà prises` : 'la récompense du jour est déjà prise'}. Retour demain.`;
    if (r.first || r.neuf) return '';
    return reste(m) > 0 ? `Récompenses aujourd’hui : encore ${reste(m)} sur ${max(m)}` : DERN;
  }
  const ligne = G => { const t = bilan(G); return t ? `<p class="limj-fin">${t}</p>` : '' };
  function regle() {
    const l = Object.keys(TABLEAU).filter(k => k !== 'defi' && k !== 'hist').map(k => `${TABLEAU[k].nom} ${TABLEAU[k].n}`), d = l.pop();
    return `Tu peux toujours rejouer, sauf à l’Antre des Titans : ${TABLEAU.tit.combats} combats par jour en tout. Une première victoire est toujours récompensée. Ensuite, les combats rejoués rapportent un nombre de fois par jour : ${l.join(', ')} et ${d}. Après, c’est de l’entraînement, sans rien à gagner. Rejouer l’Histoire ne rapporte rien. Un nouveau palier de Raid est toujours payé ; une reprise donne 20 % des ressources. L’Arène propose ${TABLEAU.defi.n} défis solo par jour. Les compteurs des Raids, de la Campagne de guilde, du Donjon et des Épreuves repartent à 0 h UTC, les autres à minuit.`;
  }

  function init(f) {
    partie = f;
    if (document.getElementById('limj-css')) return;
    const s = document.createElement('style'); s.id = 'limj-css';
    s.textContent = `.limj{display:block;text-align:center;font-size:13px;line-height:1.35;color:#ddd3f3}.limj b{color:#ffd98a}.limj.ok{color:#b9f3a6}.limj.zero{color:#ffc58a}
.endbox p.limj-fin,.limj-fin{margin:8px 0 0;font-size:13.5px;line-height:1.35;color:#ffd98a}
.dq-a{flex-wrap:wrap}.dq-a .limj{flex:1 0 100%}.oh-top .limj,.colb .limj{text-align:left}.colb .limj{flex:1 1 200px;align-self:center}.oh-top .limj{flex:1;font-size:12.5px}
html.short .limj{font-size:12px}`;
    document.head.appendChild(s);
  }
  window.Limites = { TABLEAU, init, jour, max, fait, reste, prend, puce, bilan, ligne, regle };
})();
