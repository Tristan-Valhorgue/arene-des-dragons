/* Arène des Dragons — petites icônes des bonus et des malus au-dessus de la tête des combattants (window.Effets).
   Affichage seulement : rien ne change dans les règles, les chiffres, les tirages ni la sauvegarde.
   - en combat, chaque combattant vivant a une rangée d'icônes au-dessus de sa tête (5 au plus, puis « +n ») ;
   - les pastilles texte des fiches de vie sont remplacées par ces icônes (en 3D elles sont rangées au-dessus de la tête,
     sans 3D elles restent dans la fiche) ; la ligne d'effets du dragon actif montre les mêmes icônes ;
   - rester appuyé (350 ms) ou survoler une icône ou une fiche ouvre une bulle qui détaille les effets.
   Toutes les icônes sont dessinées ici en SVG (créations originales). */
(function () {
  'use strict';
  let B = null;                       // pont vers le jeu (Effets.init)
  const MAXI = 5;                     // icônes visibles au-dessus d'une tête, ensuite « +n »

  /* ---------------- les dessins (boîte 24 × 24, trait blanc ; .p = plein) ---------------- */
  const etoile = (x, y, r) => `M${x} ${y - r}L${x + r * .3} ${y - r * .3}L${x + r} ${y}L${x + r * .3} ${y + r * .3}L${x} ${y + r}L${x - r * .3} ${y + r * .3}L${x - r} ${y}L${x - r * .3} ${y - r * .3}Z`;
  const BOUCL = 'M12 3l7 2.8v5.4c0 4.6-3 8-7 9.8-4-1.8-7-5.2-7-9.8V5.8z';
  const OS = '<path d="M7.6 16.4L16.4 7.6" stroke-width="3.6"/><circle class="p" cx="5.4" cy="16.6" r="1.9"/><circle class="p" cx="7.4" cy="18.6" r="1.9"/><circle class="p" cx="16.6" cy="5.4" r="1.9"/><circle class="p" cx="18.6" cy="7.4" r="1.9"/>';
  const G = {
    epee_h: '<path d="M8.5 15.5L19 5" stroke-width="3.4"/><path d="M5.6 12.6l5.8 5.8M7.4 16.6L4.2 19.8"/><path d="M2.8 8.2L5.6 5.4l2.8 2.8" stroke="#d9ffe6"/>',
    epee_b: '<path d="M8.5 15.5l3.4-3.4M14.6 9.4L19 5" stroke-width="3.4"/><path d="M5.6 12.6l5.8 5.8M7.4 16.6L4.2 19.8"/><path d="M2.8 5.6l2.8 2.8 2.8-2.8" stroke="#ffe0e0"/>',
    bouclier_h: `<path d="${BOUCL}"/><path d="M8.8 13.2L12 10l3.2 3.2"/>`,
    bouclier_f: `<path d="${BOUCL}"/><path d="M12.6 5.6l-2 4.4 2.8 2.2-2 4.6"/>`,
    bouclier_m: `<path d="${BOUCL}"/><path d="M8.6 12h6.8"/>`,
    prot: `<path class="q" d="${BOUCL}"/><path d="${BOUCL}"/>`,
    cible: '<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="4.3"/><circle class="p" cx="12" cy="12" r="1.5"/>',
    coeur: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.1 4.1 0 0 1 12 7.4a4.1 4.1 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z"/><path d="M12 10.4v5.2M9.4 13h5.2"/>',
    goutte: '<path class="p" fill="#a6ff5c" stroke="none" d="M12 3.2s6.2 6.9 6.2 11.2a6.2 6.2 0 0 1-12.4 0C5.8 10.1 12 3.2 12 3.2z"/><circle cx="10" cy="14.6" r="1.4" fill="#2a5a10" stroke="none"/>',
    flamme: '<path class="p" fill="#ffd166" stroke="none" d="M12.6 2.8c.6 3.7 5.8 5.6 5.8 11.1a6.1 6.1 0 0 1-12.2 0c0-2.7 1.5-4.2 2.7-5.8.2 2 1 3.1 2.3 3.3-.3-3.1.3-6 1.4-8.6z"/><path class="p" fill="#fff6d8" stroke="none" d="M12.2 12.6c.4 1.7 2.6 2.4 2.6 4.6a2.6 2.6 0 0 1-5.2 0c0-1.5.9-2.4 1.5-3 .1.7.4 1.1.9 1.2 0-1 .1-1.9.2-2.8z"/>',
    etoiles: `<path class="p" fill="#ffe14d" stroke="none" d="${etoile(12, 8, 5)}"/><path class="p" fill="#ffe14d" stroke="none" d="${etoile(6, 16, 3.2)}"/><path class="p" fill="#ffe14d" stroke="none" d="${etoile(18, 16.4, 3.2)}"/>`,
    os_f: OS.replace('M7.6 16.4L16.4 7.6', 'M7.6 16.4l3-3M13.4 10.6l3-3') + '<path d="M10.6 10.2l1.4 1.2-.4 1.4 1.8.9" stroke-width="1.4"/>',
    os_s: OS + '<path d="M10.2 11.6l2.2 2.2" stroke="#2a2a2a" stroke-width="2.2"/>',
    muet: '<path d="M5.4 12.2c1.9-2.2 4.4-2.4 6.6-.8 2.2-1.6 4.7-1.4 6.6.8-2 3.6-11.2 3.6-13.2 0z"/><path d="M5.4 12.2h13.2" stroke-width="1.6"/><path d="M4.2 19.8L19.8 4.2" stroke="#ffd0d0" stroke-width="2.8"/>',
    cloche: '<path d="M6.4 16.6h11.2l-1.6-2.2v-4.1a4 4 0 0 0-8 0v4.1z"/><path d="M10.5 18.8a1.6 1.6 0 0 0 3 0M12 4.2v2"/>',
    viseur: '<circle cx="12" cy="12" r="6.4"/><path d="M12 2.6v5M12 16.4v5M2.6 12h5M16.4 12h5"/><circle class="p" cx="12" cy="12" r="1.3"/>',
    chaine: '<path d="M10 14l-2.2 2.2a2.7 2.7 0 0 1-3.8-3.8L6.4 10a2.7 2.7 0 0 1 3.8 0M14 10l2.2-2.2a2.7 2.7 0 0 1 3.8 3.8L17.6 14a2.7 2.7 0 0 1-3.8 0M9.6 14.4l4.8-4.8"/>',
    miroir: '<ellipse cx="12" cy="9.6" rx="5.2" ry="6.4"/><path d="M12 16v4.8M9.4 20.8h5.2M10.2 6.6L8.8 9.2"/>',
    sablier: '<path d="M7 3.5h10M7 20.5h10M8 3.5c0 4.6 8 4.4 8 8.5s-8 3.9-8 8.5M16 3.5c0 4.6-8 4.4-8 8.5s8 3.9 8 8.5"/><path class="p" stroke="none" d="M9.6 19.4h4.8L12 16.6z"/>',
    vague: '<path d="M3 9.5c3-3 6 3 9 0s6 3 9 0M3 15.5c3-3 6 3 9 0s6 3 9 0"/>',
    eclair: '<path class="p" stroke-width="1.2" d="M13.6 2.6L5.4 13.6h5.6l-1 7.8 8.6-11.6h-5.6z"/>',
    cadenas: '<rect x="6" y="10.4" width="12" height="9.6" rx="2"/><path d="M8.6 10.4V8a3.4 3.4 0 0 1 6.8 0v2.4M12 14v2.6"/>',
    galons: '<path d="M5.5 12.5L12 8l6.5 4.5M5.5 18L12 13.5l6.5 4.5"/>',
    lanterne: '<path d="M9 7h6l1.6 3v7.6H7.4V10z"/><path d="M12 3.4V7M8.6 20.6h6.8"/><path class="p" fill="#ffe27a" stroke="none" d="M12 10.6c1.4 1.4 1.6 2.6 1.6 3.4a1.6 1.6 0 0 1-3.2 0c0-.8.2-2 1.6-3.4z"/>',
    nuage: '<path d="M7.2 18.4a3.9 3.9 0 0 1-.4-7.8 5.3 5.3 0 0 1 10.2-1.2 3.6 3.6 0 0 1 .4 9z"/>',
    engrenage: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3.6v3M12 17.4v3M3.6 12h3M17.4 12h3M6 6l2.1 2.1M15.9 15.9L18 18M6 18l2.1-2.1M15.9 8.1L18 6"/>',
    marteau: '<path d="M12.6 4.6l6.6 6.6-2.6 2.6-6.6-6.6z"/><path d="M11.8 10.4l-7 7.2a1.6 1.6 0 0 0 2.4 2.2l7-7.2" stroke-width="2.4"/>',
    bombe: '<circle cx="10.6" cy="14.4" r="6"/><path d="M15 9.8l2.2-2.2"/><path class="p" fill="#ffd166" stroke="none" d="M19.6 3.2l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
    flocon: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.6 4.6L12 7l2.4-2.4M9.6 19.4L12 17l2.4 2.4"/>',
    crocs: '<path d="M4 7h16l-2.6 7.2-2.4-4-3 7.4-3-7.4-2.4 4z"/>',
    tetes: '<path d="M12 21v-8.4M12 12.6c0-3-5.2-3.2-6-6.2M12 12.6c0-3 5.2-3.2 6-6.2M12 12.6V6"/><circle class="p" cx="5.8" cy="5.4" r="1.9"/><circle class="p" cx="18.2" cy="5.4" r="1.9"/><circle class="p" cx="12" cy="4.4" r="1.9"/>',
    pousse: '<path d="M12 21v-9M12 12C12 8 9 6 5 6c0 4 3 6 7 6zM12 13.6c0-3 2.2-5 6-5 0 3-2.2 5-6 5z"/>',
    thermo: '<path d="M10 4.6a2 2 0 0 1 4 0v9.2a4 4 0 1 1-4 0z"/><path d="M12 9v7.4" stroke="#ffb0a0" stroke-width="2.6"/>',
    spirale: '<path d="M12.4 12.2a1.4 1.4 0 1 1 1.3-1.6 2.9 2.9 0 0 1-3.1 3.4 4.4 4.4 0 0 1-4.3-4.6A5.9 5.9 0 0 1 12.4 3.6a7.4 7.4 0 0 1 7.3 7.6 8.6 8.6 0 0 1-8.8 8.4"/>',
    tambour: '<ellipse cx="12" cy="10" rx="7" ry="2.7"/><path d="M5 10v5.6c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8V10M9.4 12.6l2.6 5.6 2.6-5.6M15.2 3l2.8 4.4M8.8 3L6 7.4"/>',
    colere: '<path d="M9.4 3.8v5.6H3.8M14.6 3.8v5.6h5.6M9.4 20.2v-5.6H3.8M14.6 20.2v-5.6h5.6" stroke-width="2.6"/>',
    releve: '<path d="M12 20.4V5M6.6 10.4L12 5l5.4 5.4"/><path d="M7.4 20.4h9.2"/>',
    fuite: '<path d="M4 12h12.6M12.4 6.6L17.8 12l-5.4 5.4M20.6 4.6v14.8"/>',
    rochers: '<path d="M3.4 20.6l4.6-8.2 4.6 8.2zM11 20.6l5-10.2 5 10.2zM8.6 9.6l2.6-5.2 2.6 5.2z"/>',
    coquille: '<path d="M4 16.6a8 8 0 0 1 16 0zM8.2 16.6l1.6-7.2M12 16.6V8.6M15.8 16.6l-1.6-7.2M7 20h10"/>',
    couches: '<path d="M12 3.8l8.6 4.3L12 12.4 3.4 8.1zM3.4 12.2l8.6 4.3 8.6-4.3M3.4 16.2l8.6 4.3 8.6-4.3"/>',
    tentacule: '<path d="M6.4 21c0-5 3.6-6.6 5.6-9.6s.6-7 3.6-7.2c2.8-.2 4.2 3.2 1.6 4.6-1.8 1-3.2-.6-2-1.8"/><circle class="p" cx="9" cy="16.2" r="1"/><circle class="p" cx="11.6" cy="12.6" r="1"/>',
    harpon: '<path d="M5 19L19 5M19 5l-5.6.8M19 5l-.8 5.6M5.4 15.2l3.4 3.4"/>',
    note: '<path d="M9.2 17.6V6.2l9.6-2.4v11.4"/><circle class="p" cx="7" cy="17.6" r="2.3"/><circle class="p" cx="16.6" cy="15.2" r="2.3"/>',
    crane: '<path d="M6 11a6 6 0 0 1 12 0v3.6l-2 1V19.4H8v-3.8l-2-1z"/><circle class="p" cx="9.6" cy="11.6" r="1.6"/><circle class="p" cx="14.4" cy="11.6" r="1.6"/><path d="M11 19.4v-2M13 19.4v-2"/>',
    meteore: '<circle class="p" cx="15" cy="15" r="4.6"/><path d="M3.6 3.6l7.4 7.4M8.4 3.2l5 5M3.2 8.4l5 5"/>',
    plus: ''
  };

  /* ---------------- les effets connus ----------------
     f = famille : b (bonus vert), b2 (bonus bleu), m (malus rouge), m2 (malus orange), u (malus urgent, clignote),
     o (point faible de l'ennemi : à exploiter), i (repère), r (rôle), n (neutre) */
  const T = {
    offUp: { g: 'epee_h', f: 'b', n: 'Attaque en hausse' },
    defUp: { g: 'bouclier_h', f: 'b2', n: 'Défense en hausse' },
    taunt: { g: 'cible', f: 'b2', n: 'Provocation' },
    regen: { g: 'coeur', f: 'b', n: 'Régénération' },
    offDown: { g: 'epee_b', f: 'm', n: 'Attaque en baisse' },
    defDown: { g: 'bouclier_f', f: 'm2', n: 'Défense en baisse' },
    stun: { g: 'etoiles', f: 'm', n: 'Étourdi' },
    scandal: { g: 'goutte', f: 'm', n: 'Poison' },
    burn: { g: 'flamme', f: 'm2', n: 'Brûlure' },
    fract: { g: 'os_f', f: 'm2', n: 'Fracture' },
    muet: { g: 'muet', f: 'm', n: 'Muet' },
    glas: { g: 'cloche', f: 'm', c: '#5a1a78', n: 'Glas' },
    marque: { g: 'viseur', f: 'm', n: 'Marqué' },
    chaine: { g: 'chaine', f: 'm2', n: 'Chaîne' },
    miroir: { g: 'miroir', f: 'b2', c: '#1f7f9e', n: 'Miroir' },
    sursis: { g: 'sablier', f: 'b', c: '#8a6a12', n: 'Sursis' },
    courant: { g: 'vague', f: 'b2', n: 'Courant' },
    prot: { g: 'prot', f: 'b2', n: 'Protection' },
    soude: { g: 'os_s', f: 'b', c: '#5f6b74', n: 'Ressoudé' },
    chargeur: { g: 'eclair', f: 'r', c: '#c9621f', n: 'Charges' }
  };
  /* repères des combats spéciaux (Caverne, Côte, Titans, acte III) : reconnus par leurs mots */
  const MOTS = [
    [/ÂME LIÉE( · ABATS|$)/, 'viseur'], [/LIÉE −/, 'chaine'], [/BARIL|MÈCHE|BOUM/, 'bombe'], [/VENG/, 'colere'],   /* Caverne à 30 rencontres (Ossegrise, sapeur, garde royal) */
    [/GEÔLIER|GEOLIER/, 'cadenas'], [/ENGLOUTI/, 'vague'], [/LANTERNE/, 'lanterne'],
    [/SANS BRUME|BRUME LEV|DÉCOUVERT|SANS CARAPACE|CARAPACE BRISÉE|BOUCLIER ▼|BOUCLIER BAISS/, 'bouclier_f'],
    [/BRUME/, 'nuage'], [/SOUPAPE/, 'engrenage'], [/MARTEAU|FORGE|NOURRIT/, 'marteau'], [/BORDÉE/, 'bombe'],
    [/BLIZZ/, 'flocon'], [/FAIM/, 'crocs'], [/TÊTES/, 'tetes'], [/REPOUSSE|CAUTÉRISE/, 'pousse'], [/CHALEUR/, 'thermo'],
    [/SING|GOUFFRE/, 'spirale'], [/COQUILLE/, 'coquille'],
    [/COUVERT|BOUCLIER ▲|BOUCLIER LEV|CITADELLE|COU NOUÉ|SOUS LES FLOTS|ARMURE|^−\d+ ?%/, 'bouclier_m'],
    [/CARAPACE/, 'coquille'], [/BATTEMENT/, 'tambour'], [/FRÉNÉSIE|FUREUR/, 'colere'], [/RELÈVE/, 'releve'],
    [/FUITE/, 'fuite'], [/ÉBOUL|PAROI|EFFONDR/, 'rochers'], [/PHASE/, 'couches'], [/ÉTREINT|TIENT/, 'tentacule'],
    [/HARPON/, 'harpon'], [/FOUDRE|DÉCHARGE/, 'eclair'], [/CHANT|ULTIMES/, 'note'], [/REVIENT|DERNIÈRE/, 'crane'],
    [/VASE/, 'goutte'], [/MARÉE/, 'vague'], [/CATA|SONNER/, 'meteore'], [/LIEUT/, 'galons']
  ];
  const FOND = { b: '#1d8a4e', b2: '#2563c9', m: '#c4213a', m2: '#d9580c', u: '#b0101e', o: '#a07a0e', i: '#5b3aa6', r: '#3a2a20', n: '#4a4f5c' };
  const BORD = { b: '#8dffbd', b2: '#9cc8ff', m: '#ff8a96', m2: '#ffb27a', u: '#ffd0d0', o: '#ffe08a', i: '#c9b2ff', r: '#ffb27a', n: '#c8ccd6' };
  const RANG = { u: 0, m: 1, m2: 1, o: 2, i: 3, b: 4, b2: 4, r: 5, n: 6 };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svgDe = g => G[g] ? `<svg viewBox="0 0 24 24" aria-hidden="true">${G[g]}</svg>` : '';
  const court = v => v >= 10000 ? Math.round(v / 1000) + 'k' : v >= 1000 ? (Math.round(v / 100) / 10).toString().replace('.', ',') + 'k' : String(v);
  const premieres = t => (String(t || '').replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, '').slice(0, 2) || '?').toUpperCase();
  const joli = t => { t = String(t || '').trim().toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1) };

  /* une icône : { k: clé, g: dessin, f: famille, c: couleur propre, b: petit chiffre, nom, d: description, tours } */
  function iconeHTML(x, cls) {
    const fond = x.c || FOND[x.f] || FOND.n, bord = x.o || BORD[x.f] || BORD.n;
    const dedans = x.g === 'plus' ? `<em>+${x.b}</em>` : G[x.g] ? svgDe(x.g) : `<em>${esc(premieres(x.nom))}</em>`;
    return `<i class="efi f-${x.f}${cls ? ' ' + cls : ''}" data-k="${esc(x.k)}" style="--c:${fond};--o:${bord}">${dedans}${x.b != null && x.b !== '' && x.g !== 'plus' ? `<b>${esc(x.b)}</b>` : ''}</i>`;
  }

  /* ---------------- lecture des effets d'un combattant ---------------- */
  function depuisEff(e) {
    const E = (B && B.EFF[e.k]) || {}, t = T[e.k];
    const n = e.n >= 99 ? '∞' : e.n > 0 ? e.n : '';
    if (t) return { k: e.k, g: t.g, f: t.f, c: t.c, b: n, nom: t.n, court: E.l || t.n, d: E.d || '', tours: e.n };
    return { k: e.k, g: '', f: E.buff ? 'b' : 'm', b: n, nom: E.l || e.k, court: E.l || e.k, d: E.d || '', tours: e.n };
  }
  function depuisPastille(s, u) {
    const cl = s.classList, txt = (s.textContent || '').replace(/\s+/g, ' ').trim(), ti = s.getAttribute('title') || '';
    if (cl.contains('k-role')) {
      const nom = joli(txt.replace(/\s*\d+\/\d+$/, ''));
      const n = (txt.match(/(\d+)\/\d+$/) || [])[1];
      const rc = (s.getAttribute('style') || '').match(/--r:\s*([^;]+)/);
      const x = { k: 'role', g: 'galons', f: 'r', role: 1, nom: 'Rôle : ' + nom, d: ti, c: '#2a2238', o: rc ? rc[1].trim() : '' };
      if (/^chargeur/i.test(txt)) { x.g = 'eclair'; x.c = T.chargeur.c; x.b = n || '0'; x.nom = 'Chargeur (' + (n || 0) + ' charge' + (n > 1 ? 's' : '') + ')'; x.k = 'chargeur'; x.tete = +n > 0 }
      return x;
    }
    if (cl.contains('k-soude')) return { k: 'soude', g: T.soude.g, f: 'b', c: T.soude.c, b: u.pvSoude > 0 ? u.pvSoude : '', nom: 'Ressoudé', d: ti, tours: u.pvSoude, tete: 1 };
    if (/^PROT\./.test(txt)) return { k: 'prot', g: 'prot', f: 'b2', b: court(Math.round(u.sh || 0)), nom: 'Protection', d: ti || ('Absorbe ' + Math.round(u.sh || 0) + ' dégâts'), tete: 1 };
    for (const c of cl) if (c.indexOf('k-') === 0 && B.EFF[c.slice(2)]) return null;   // déjà lu dans u.eff
    let f = cl.contains('buff') ? 'b' : cl.contains('debuff') ? 'm' : cl.contains('info') ? 'i' : 'n';
    if (f === 'm' && /-urg\b/.test(s.className)) f = 'u';
    if (f === 'm' && /-ok\b/.test(s.className)) f = 'o';
    let g = '';
    const T0 = txt.toUpperCase();
    for (const [re, gl] of MOTS) if (re.test(T0)) { g = gl; break }
    if (!g && cl.contains('ti-m')) g = 'meteore';
    if (!g && f === 'i') g = 'galons';
    if (g === 'bouclier_m' && f === 'b') f = 'b2';
    const m = T0.match(/(\d+)(?!\s*%|\d)/);
    return { k: 'mq:' + T0.replace(/[\d\s·%/+−-]+/g, ' ').trim().slice(0, 24), g, f, b: m ? m[1] : '', nom: joli(txt), d: ti, tete: 1, marque: 1 };
  }
  function lire(u) {
    const out = [];
    if (!u || u.dead) return out;
    const sp = u.el ? u.el.querySelectorAll('.effs > .ef') : [];
    const pas = [];
    sp.forEach(s => { const x = depuisPastille(s, u); if (x) pas.push(x) });
    if (u.sh > 0 && !pas.some(x => x.k === 'prot')) pas.push({ k: 'prot', g: 'prot', f: 'b2', b: court(Math.round(u.sh)), nom: 'Protection', d: 'Absorbe ' + Math.round(u.sh) + ' dégâts', tete: 1 });
    pas.forEach(x => out.push(x));
    (u.eff || []).forEach(e => { const x = depuisEff(e); x.tete = 1; out.push(x) });
    const vu = {};
    out.forEach(x => { if (vu[x.k]) x.k += '#' + (vu[x.k]++); else vu[x.k] = 1 });   // deux repères au même nom restent deux icônes
    return out;
  }
  const rang = x => x.k === 'prot' ? 0.5 : RANG[x.f] != null ? RANG[x.f] : 6;
  const visibles = l => l.filter(x => x.tete).map((x, i) => [x, i]).sort((a, b) => rang(a[0]) - rang(b[0]) || a[1] - b[1]).map(a => a[0]);

  /* ---------------- la couche des rangées ---------------- */
  let couche = null, bulle = null, gCourant = null;
  const geants = new Map();          // uid -> clés affichées dans la fiche d'un géant (pour le rebond)
  const rangs = new Map();            // uid -> { el, cles: Map(clé -> élément), sig, n, x, y, w, lh, vis, liste }
  function couches() {
    if (couche && couche.isConnected) return;
    couche = document.createElement('div'); couche.id = 'efx'; document.body.appendChild(couche);
    bulle = document.createElement('div'); bulle.id = 'efb'; bulle.setAttribute('role', 'tooltip'); document.body.appendChild(bulle);
    couche.addEventListener('click', e => {           // un appui court sur les icônes = comme sur la fiche (choisir la cible)
      const r = e.target.closest && e.target.closest('.efr'); if (!r || e.defaultPrevented) return;
      const u = unite(r.dataset.uid); if (u && u.el && u.el.classList.contains('tg')) u.el.click();
    });
  }
  const maintenant = () => (window.performance ? performance.now() : Date.now());
  const unite = uid => { const g = B && B.G; return g && g.units.find(x => String(x.uid) === String(uid)) };
  function videTout() {
    rangs.forEach(r => r.el.remove()); rangs.clear(); geants.clear(); cacheBulle(true);
  }
  function rangDe(u) {
    let r = rangs.get(u.uid);
    if (!r) {
      const el = document.createElement('div'); el.className = 'efr'; el.dataset.uid = u.uid; el.style.display = 'none';
      couche.appendChild(el);
      r = { el, cles: new Map(), sig: '', n: 0, x: -1, y: -1, w: 0, lh: 0, vis: 0, liste: [] };
      rangs.set(u.uid, r);
    }
    return r;
  }
  /* met la rangée à jour : seulement quand les effets ont changé ; rebond pour ce qui arrive, fondu pour ce qui part */
  function remplir(r, liste, neuf) {
    const v = visibles(liste);
    let aff = v.slice(0, MAXI);
    if (v.length > MAXI) { aff = v.slice(0, MAXI - 1); aff.push({ k: '+', g: 'plus', f: 'n', b: v.length - MAXI + 1 }) }
    const sig = aff.map(x => x.k + '|' + x.b + '|' + x.f + '|' + x.g).join(';');
    r.liste = liste;
    if (sig === r.sig) return;
    r.sig = sig;
    const garde = new Set();
    let avant = null;
    for (let i = aff.length - 1; i >= 0; i--) {
      const x = aff[i]; let el = r.cles.get(x.k);
      const html = iconeHTML(x, '');
      if (el && el.dataset.h !== html) { const t = document.createElement('template'); t.innerHTML = html; const n = t.content.firstChild; n.dataset.h = html; el.replaceWith(n); if (el.classList.contains('nv')) n.classList.add('nv'); el = n; r.cles.set(x.k, el) }
      if (!el) {
        const t = document.createElement('template'); t.innerHTML = html; el = t.content.firstChild; el.dataset.h = html;
        if (!neuf) { el.classList.add('nv'); el.addEventListener('animationend', () => el.classList.remove('nv'), { once: true }) }
        r.cles.set(x.k, el);
      }
      el.classList.remove('out');
      if (el.parentNode !== r.el || el.nextSibling !== avant) r.el.insertBefore(el, avant);
      avant = el; garde.add(x.k);
    }
    r.cles.forEach((el, k) => {
      if (garde.has(k)) return;
      r.cles.delete(k);
      if (neuf) { el.remove(); return }
      el.classList.add('out'); setTimeout(() => el.remove(), 220);
    });
    r.n = aff.length;
    r.w = 0;   // largeur relue au prochain placement
  }

  /* ---------------- après chaque affichage du jeu ---------------- */
  /* téléphone : la ligne d'effets et le conseil commencent juste après la dernière case d'attaque (nom du dragon plus ou moins long) */
  /* rend l'écriture à faire (ou rien) : les lectures d'abord, les écritures ensuite */
  function barre() {
    const act = document.querySelector('.act'), d = act && act.querySelector('.abs .ab:last-of-type'); if (!d) return null;
    const o = window.Barres && Barres.mesure ? Barres.mesure() : 0; if (o) return () => act.style.setProperty('--abx', o + 'px');
    let x = d.offsetWidth, e = d; while (e && e !== act) { x += e.offsetLeft; e = e.offsetParent }
    return e === act ? () => act.style.setProperty('--abx', Math.round(x + 14) + 'px') : null;
  }
  function apres() {
    if (!B) return;
    couches();
    const g = B.G, S = B.S;
    if (!S || S.screen !== 'battle' || !g) { if (rangs.size || gCourant) { videTout(); gCourant = null } return }
    if (g !== gCourant) { videTout(); gCourant = g }
    const plat = !B.V || !!document.querySelector('#hud.flat');
    /* v323 : toutes les lectures de taille d'abord, les écritures ensuite : une seule mise en page au lieu de trois */
    const ecrit = barre();
    if (!plat) for (const u of g.units) if (u.el && u.el.isConnected) { const e = u.el, ge = e.classList.contains('giant'); e._efw = !ge && e._lw || e.offsetWidth; e._efh = !ge && e._lh || e.offsetHeight; e._efq = ge ? dansJeu(e.getBoundingClientRect()) : null }
    // panneaux fixes (règle de la salle, journal, panneau du titan…), barre d'actions, bas de la barre du haut
    obstacles = []; actQ = null; haut = court0() ? 40 : 54;
    const app = document.getElementById('app');
    if (app && !plat) {
      const hd = app.querySelector('header.top');
      if (hd && hd.getClientRects().length) {
        haut = 4;
        for (const c of hd.children) { if (!c.getClientRects().length) continue; const q = dansJeu(c.getBoundingClientRect()); if (q.b - q.t > 2 && q.r - q.l > 2) haut = Math.max(haut, q.b + 3) }
      }
      const ac = document.querySelector('footer.act');
      if (ac && ac.getClientRects().length && getComputedStyle(ac).visibility !== 'hidden') { const q = dansJeu(ac.getBoundingClientRect()); if (q.b - q.t > 4) actQ = q }
      for (const el of [...app.children, ...document.body.children]) {
        if (el === app || el === couche || el === bulle || el.id === 'fx' || el.tagName === 'CANVAS' || el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.id === 'hud' || el.classList.contains('act') || el.tagName === 'HEADER') continue;
        const cs = getComputedStyle(el); if (cs.position !== 'fixed' && cs.position !== 'absolute' || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < .3) continue;
        const q = dansJeu(el.getBoundingClientRect()); if (q.b - q.t < 4 || q.r - q.l < 4 || q.r - q.l > B.ZW * .9 || q.b - q.t > B.ZH * .6) continue;
        obstacles.push(q);
      }
    }
    if (ecrit) ecrit();
    const vus = new Set();
    for (const u of g.units) {
      const liste = lire(u);
      if (u.el) {
        const t = u.el.getAttribute('title'); if (t) { u.el.dataset.efT = t; u.el.removeAttribute('title') }
        if (plat) { const fx = u.el.querySelector('.effs'); if (fx) fx.innerHTML = visibles(liste).map(x => iconeHTML(x, 'efp')).join('') }
      }
      if (plat) continue;
      if (u.giant && u.el) {           // géant ou titan : sa grande fiche en haut d'écran porte les icônes (sa tête sort souvent du cadre)
        const fx = u.el.querySelector('.effs'), av = geants.get(u.uid) || new Set(), nv = new Set();
        if (fx) fx.innerHTML = visibles(liste).map(x => { nv.add(x.k); return iconeHTML(x, 'efp' + (av.has(x.k) ? '' : ' nv')) }).join('');
        geants.set(u.uid, nv); continue;
      }
      const r = rangDe(u); vus.add(String(u.uid));
      const neuf = !r.sig && !r.vu; r.vu = 1;
      remplir(r, liste, neuf);
      r.lh = 0;
    }
    rangs.forEach((r, uid) => { if (!vus.has(String(uid))) { r.el.remove(); rangs.delete(uid) } });
    // la ligne d'effets du dragon actif : mêmes icônes, le texte reste à côté
    document.querySelectorAll('.act .fxline .ef').forEach(s => {
      let k = null; for (const c of s.classList) if (c.indexOf('k-') === 0) k = c.slice(2);
      const E = k && B.EFF[k]; if (!E) return;
      const x = depuisEff({ k, n: 0 }); x.b = '';
      const t = document.createElement('template'); t.innerHTML = iconeHTML(x, 'efl'); const n = t.content.firstChild;
      n.title = E.l; s.replaceWith(n);
    });
    if (etatBulle.uid != null) { const u = unite(etatBulle.uid); if (!u || u.dead) cacheBulle(true); else remplitBulle(u) }
    place();
  }

  /* ---------------- à chaque image : la rangée suit la tête ---------------- */
  let v3 = null, boite = null, boite2 = null;
  // hauteur du sommet du modèle (mesurée une fois par modèle) : au-dessus de la tête et du repère rouge des malus
  function hauteur(m, hk) {
    const repere = (m.dky || 3.05 * m.size * hk) + .62;
    let sommet = 0;
    try {
      if (!boite) { boite = new THREE.Box3(); boite2 = new THREE.Box3() }
      boite.makeEmpty();
      m.outer.updateMatrixWorld(true);
      (m.inner || m.outer).traverseVisible(o => {          // seulement les pièces opaques visibles (pas les auras, bulles ni particules)
        if (!o.isMesh || o.isSprite || !o.geometry) return;
        const mt = Array.isArray(o.material) ? o.material[0] : o.material;
        if (mt && (mt.transparent && mt.opacity < .6 || mt.blending === THREE.AdditiveBlending)) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        boite2.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); boite.union(boite2);
      });
      if (!boite.isEmpty() && isFinite(boite.max.y)) sommet = boite.max.y - m.outer.position.y - (m.inner ? m.inner.position.y : 0) + .3;
    } catch (e) { sommet = 0 }
    sommet = Math.min(Math.max(sommet, 0), 7 * m.size * hk);
    return Math.max(repere, sommet);
  }
  /* Placement : chaque rangée essaie quelques places (au-dessus de la tête ou de la fiche, à côté de la fiche, dessous,
     puis en plus petit) et prend la première qui ne recouvre ni une autre rangée, ni une fiche de vie, ni un panneau fixe,
     ni la barre d'actions, et qui reste dans l'écran sous la barre du haut. La place d'avant est gardée tant qu'elle reste
     libre (pas de sautillement). Les fiches sont lues telles que le jeu vient de les poser (appel à la fin de placeLabels). */
  const inter = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  function cacheRang(r) { if (r.vis) { r.el.style.display = 'none'; r.vis = 0 } r.ci = '' }
  function place() {
    if (etatBulle.uid && document.body.classList.contains('cine')) cacheBulle();   // pas de bulle pendant une cinématique (comme les cases d'attaque)
    if (!B || !rangs.size) return;
    const g = B.G, T3 = B.T3;
    if (!g || !B.V || !T3 || !T3.camera || !window.THREE) return;
    if (!v3) v3 = new THREE.Vector3();
    const w = B.ZW, h = B.ZH, court = h <= 480, s = court ? 18 : 22, gap = 2, haut0 = Math.max(haut, 4);
    // 1) les fiches de vie, là où le jeu vient de les poser (une seule lecture de la page par image)
    const fiches = [], fu = new Map();
    for (const u of g.units) {
      const el = u.el; if (!el || u.dead || !el.isConnected || el.style.visibility === 'hidden') continue;
      const q = boiteFiche(el); if (!q) continue;
      if (el.classList.contains('sel')) q.t -= 12;                 // l'étiquette « CIBLE » dépasse au-dessus
      fiches.push({ q, uid: u.uid }); fu.set(u.uid, q);
    }
    // 2) ce qu'il faut placer : rang de devant d'abord (le plus proche de la caméra en premier), puis rang du fond
    const devant = [], fond = [];
    for (const u of g.units) {
      const r = rangs.get(u.uid); if (!r) continue;
      const m = u.m;
      if (u.dead || !m || !r.n || !m.outer) { cacheRang(r); continue }
      const p = B.upos(u), iy = m.inner ? m.inner.position.y : 0, hk = m.hk || 1;
      const lab = u.el && !u.giant && !m.front && fu.has(u.uid);
      const it = { u, r, n: r.n };
      if (lab) { it.q = fu.get(u.uid); v3.set(p.x, p.y + 3.45 * m.size * hk + iy, p.z); v3.project(T3.camera); if (v3.z >= 1 || v3.z <= -1) { cacheRang(r); continue } it.z = v3.z; fond.push(it); continue }
      const ti = maintenant(); if (r.m !== m || ti - (r.tt || 0) > 2500) { r.m = m; r.tt = ti; r.top = hauteur(m, hk) }
      v3.set(p.x, p.y + r.top + iy, p.z); v3.project(T3.camera);
      it.x = (v3.x + 1) / 2 * w; it.y = (1 - v3.y) / 2 * h; it.z = v3.z;
      if (!(v3.z > -1 && v3.z < 1 && Number.isFinite(it.x) && Number.isFinite(it.y)) || it.x < 0 || it.x > w || it.y > h || it.y < 0) { cacheRang(r); continue }   // hors de l'image (gros plans) : on cache
      devant.push(it);
    }
    devant.sort((a, b) => a.z - b.z);
    const poses = [];
    // popSuit fournit déjà les rectangles en coordonnées de jeu, même en mode tourné.
    const chiffres = B.pops;
    if (chiffres && chiffres.length && !document.body.classList.contains('cine')) {
      const now = maintenant();
      for (const p of chiffres) if (now < p.fin && p.d.isConnected) {
        poses.push({ l: p.x - 2, t: p.y - 2, r: p.x + p.w + 2, b: p.y + p.h + 2 });
      }
    }
    const libre = (c, uid) => {                      // gêne d'une place : 0 = parfaite
      let p = 0;
      if (c.t < haut0) p += 1e6 + (haut0 - c.t) * 100;
      if (c.l < 2) p += 1e6 + (2 - c.l) * 100;
      if (c.r > w - 2) p += 1e6 + (c.r - w + 2) * 100;
      if (c.b > h - 2) p += 1e6 + (c.b - h + 2) * 100;
      if (actQ) p += inter(c, actQ) * 4;
      for (const o of obstacles) p += inter(c, o) * 4;
      for (const o of poses) p += inter(c, o) * 3;
      for (const f of fiches) p += inter(c, f.q) * (f.uid === uid ? 3 : 2);
      return p;
    };
    const boite = (k, v, n, L, T) => {            // rectangle occupé (le petit chiffre dépasse un peu en bas à droite)
      const a = s * k, gg = gap * k, lo = n * a + (n - 1) * gg;
      const W = v ? a : lo, H = v ? lo : a;
      const marge = (court ? 3 : 4) * k;
      L = Math.max(2, Math.min(L, w - W - marge - 2));
      T = Math.max(haut0, Math.min(T, h - H - marge - 2));
      return { l: L, t: T, r: L + W + marge, b: T + H + marge, W, H, k, v };
    };
    const choisir = (it, cands) => {
      const r = it.r; let best = null, bp = Infinity;
      if (r.ci) { const c = cands.find(c => c.id === r.ci); if (c && libre(c, it.u.uid) === 0) best = c, bp = 0 }
      if (!best) for (const c of cands) { const pn = libre(c, it.u.uid); if (pn < bp) { bp = pn; best = c; if (!pn) break } }
      return best;
    };
    // 3) rang de devant : au-dessus de la tête, sinon un peu plus haut, sur le côté, plus bas, puis en plus petit
    for (const it of devant) {
      const cands = [];
      for (const k of [1, .75]) {
        const b0 = boite(k, 0, it.n, 0, 0), W = b0.W, H = b0.H;
        const pos = [[0, -H, 'h'], [0, -2 * H - 4, 'hh'], [W * .6 + 8, -H, 'd'], [-(W * .6 + 8), -H, 'g'], [0, -H * .3, 'b'], [W * .6 + 8, -2 * H - 4, 'hd'], [-(W * .6 + 8), -2 * H - 4, 'hg'], [0, haut0 + 1 - it.y, 'sb']];   // sb : tête sous la barre du haut, rangée juste sous la barre
        for (const [dx, dy, nm] of pos) { const c = boite(k, 0, it.n, it.x - W / 2 + dx, it.y + dy); c.id = nm + k; cands.push(c) }
      }
      const c = choisir(it, cands); poser(it, c); poses.push(c);
    }
    // 4) rang du fond : au-dessus de la fiche, à côté (en colonne), dessous, puis en plus petit
    fond.sort((a, b) => a.z - b.z);
    for (const it of fond) {
      const q = it.q, cx = (q.l + q.r) / 2, cy = (q.t + q.b) / 2, cands = [];
      for (const k of [1, .75]) {
        const hz = boite(k, 0, it.n, 0, 0), vt = boite(k, 1, it.n, 0, 0);
        const L = [
          ['h', 0, cx - hz.W / 2, q.t - 3 - hz.H - 3 * k],
          ['cd', 1, q.r + 4, Math.max(q.t, cy - vt.H / 2)],
          ['cg', 1, q.l - 4 - vt.W - 3 * k, Math.max(q.t, cy - vt.H / 2)],
          ['b', 0, cx - hz.W / 2, q.b + 3],
          ['ld', 0, q.r + 4, q.t],
          ['lg', 0, q.l - 4 - hz.W - 3 * k, q.t],
          ['bd', 0, q.r + 4, q.b + 3],
          ['bg', 0, q.l - 4 - hz.W - 3 * k, q.b + 3]
        ];
        for (const [nm, v, x, y] of L) { const c = boite(k, v, it.n, x, y); c.id = nm + k; cands.push(c) }
      }
      const c = choisir(it, cands); poser(it, c); poses.push(c);
    }
    if (etatBulle.uid != null && (!etatBulle.ancre || !etatBulle.ancre.isConnected)) {
      const fini = (B && B.G && B.G.over) || document.querySelector('.hs,.caaa-ov');
      const neuve = fini ? null : document.querySelector('#hud .lb[data-uid="' + etatBulle.uid + '"]:not(.dead)');
      if (neuve) etatBulle.ancre = neuve; else cacheBulle();
    }
    if (etatBulle.uid != null && etatBulle.suit) posBulle();
  }
  /* rectangle d'une fiche, calculé d'après la position que le jeu vient d'écrire (sans relire la page à chaque image) :
     translate(X px, Y px) translate(-50%, 0 ou -100%) [scale(k)] ; repli : le rectangle relevé après le dernier affichage */
  const RX = /translate\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px\s*\)\s*translate\(\s*-50%\s*,\s*(0(?:px|%)?|-100%)\s*\)(?:\s*scale\(\s*([\d.]+)\s*\))?/;
  function boiteFiche(el) {
    const W = el._efw, H = el._efh;
    if (!W || !H || el.classList.contains('giant')) return el._efq ? Object.assign({}, el._efq) : null;
    const m = RX.exec(el.style.transform || '');
    if (!m) return Object.assign({}, el._efq || (el._efq = dansJeu(el.getBoundingClientRect())));
    const X = +m[1], Y = +m[2], k = m[4] ? +m[4] : 1, cy = m[3] !== '-100%' ? Y + H / 2 : Y - H / 2;
    return { l: X - W * k / 2, r: X + W * k / 2, t: cy - H * k / 2, b: cy + H * k / 2 };
  }
  function poser(it, c) {
    const r = it.r;
    if (!r.vis) { r.el.style.display = ''; r.vis = 1 }
    r.ci = c.id;
    if (r.v !== c.v) { r.v = c.v; r.el.classList.toggle('efv', !!c.v) }
    const tr = `translate3d(${c.l.toFixed(1)}px,${c.t.toFixed(1)}px,0)${c.k !== 1 ? ' scale(' + c.k + ')' : ''}`;
    if (tr !== r.tr) { r.tr = tr; r.el.style.transform = tr }
    const z = String(Math.round((1 - it.z) * 1000)); if (z !== r.zi) { r.zi = z; r.el.style.zIndex = z }
  }

  /* ---------------- la bulle (appui long ou survol) ---------------- */
  const etatBulle = { uid: null, ancre: null, suit: 0, t: 0 };
  function remplitBulle(u) {
    const r = rangs.get(u.uid);
    const liste = (r && r.liste && r.liste.length ? r.liste : lire(u));
    const titre = u.el && u.el.dataset.efT ? u.el.dataset.efT : '';
    const lignes = liste.map(x => `<li>${iconeHTML(Object.assign({}, x, { b: x.b }), 'efp')}<span><b>${esc(x.nom)}</b>${x.tours > 0 && x.tours < 99 ? ` <small>· ${x.tours} tour${x.tours > 1 ? 's' : ''}</small>` : ''}${x.d ? `<br>${esc(x.d)}` : ''}</span></li>`).join('');
    bulle.innerHTML = `<b class="eft">${esc(u.tpl && u.tpl.name || '')}</b>${titre ? `<small class="efs">${esc(titre)}</small>` : ''}${u.dx && window.DonjonDix && DonjonDix.SIG[u.tpl.id] ? `<p><b>${esc(DonjonDix.SIG[u.tpl.id].n)}</b><br>${esc(DonjonDix.SIG[u.tpl.id].d(u.dx.c))}</p>` : ''}${lignes ? `<ul>${lignes}</ul>` : '<p>Aucun bonus ni malus.</p>'}`;
    etatBulle.w = 0;
  }
  // coordonnées dans le repère du jeu (le jeu se tourne sur un téléphone tenu droit)
  function dansJeu(rc) {
    if (document.documentElement.classList.contains('rot')) {
      const H = B.ZH; return { l: rc.top, t: H - rc.right, r: rc.bottom, b: H - rc.left };
    }
    return { l: rc.left, t: rc.top, r: rc.right, b: rc.bottom };
  }
  function posBulle() {
    const a = etatBulle.ancre; if (!a || !a.isConnected) return;
    const q = dansJeu(a.getBoundingClientRect());
    if (!etatBulle.w) { etatBulle.w = bulle.offsetWidth; etatBulle.h = bulle.offsetHeight }
    const w = B.ZW, h = B.ZH, bw = etatBulle.w, bh = etatBulle.h;
    let x = (q.l + q.r) / 2 - bw / 2, y = q.t - bh - 8;
    if (y < 4) y = q.b + 8;
    if (y + bh > h - 4) y = Math.max(4, h - 4 - bh);
    x = Math.min(Math.max(4, x), w - 4 - bw);
    bulle.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
  }
  function montreBulle(uid, ancre) {
    if (ancre && !ancre.isConnected) ancre = document.querySelector('#hud .lb[data-uid="' + uid + '"]:not(.dead)');
    const u = unite(uid); if (!u || u.dead || !bulle || !ancre || !ancre.isConnected) return;
    if (document.body.classList.contains('cine')) return;
    if (window.Boutons && Boutons.cacher) Boutons.cacher();   // une seule bulle à la fois (celle des cases d'attaque se ferme)
    etatBulle.uid = uid; etatBulle.ancre = ancre; etatBulle.suit = !!(ancre.closest && ancre.closest('.efr'));
    remplitBulle(u);
    bulle.classList.add('on'); etatBulle.w = 0; posBulle();
  }
  function cacheBulle(net) {
    etatBulle.uid = null; etatBulle.ancre = null;
    if (bulle) { bulle.classList.remove('on'); if (net) bulle.innerHTML = '' }
  }
  const cibleDe = t => { const e = t && t.closest && t.closest('.efr,.dxs-b[data-uid],#hud:not(.flat) .lb[data-uid],#hud.flat .lb[data-uid]'); return e && !e.classList.contains('dead') && !e.classList.contains('mort') ? e : null };

  let appui = null, bloque = null, survol = 0, obstacles = [], actQ = null, haut = 54;
  const court0 = () => (B && B.ZH || innerHeight) <= 480;
  function ecoute() {
    document.addEventListener('pointerover', e => {
      if (e.pointerType !== 'mouse' || !B || !B.S || B.S.screen !== 'battle') return;
      const a = cibleDe(e.target); if (!a) return;
      clearTimeout(survol);
      if (etatBulle.uid === a.dataset.uid) { etatBulle.ancre = a; return }
      survol = setTimeout(() => montreBulle(a.dataset.uid, a), 220);   // même délai de survol que les cases d'attaque
    });
    document.addEventListener('pointerout', e => {
      if (e.pointerType !== 'mouse') return;
      const a = cibleDe(e.target), b = cibleDe(e.relatedTarget); if (!a || (b && b.dataset.uid === a.dataset.uid)) return;
      clearTimeout(survol); cacheBulle();
    });
    document.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' || !B || !B.S || B.S.screen !== 'battle') return;
      if (etatBulle.uid != null) cacheBulle();
      const a = cibleDe(e.target); finAppui(); if (!a) return;
      appui = { a, x: e.clientX, y: e.clientY, id: e.pointerId, fait: 0 };
      appui.t = setTimeout(() => { if (!appui) return; appui.fait = 1; montreBulle(a.dataset.uid, a); bloque = { uid: a.dataset.uid, t: maintenant() + 1e9 } }, 350);
    }, true);
    document.addEventListener('pointermove', e => {
      if (!appui || e.pointerId !== appui.id || appui.fait) return;
      if (Math.hypot(e.clientX - appui.x, e.clientY - appui.y) > 10) finAppui();   // même tolérance que les cases d'attaque
    }, true);
    const leve = e => { if (!appui || e.pointerId !== appui.id) return; const f = appui.fait, a = appui.a; finAppui(); if (f) { bloque = { uid: a.dataset.uid, t: maintenant() + 400 }; cacheBulle() } };   // comme les cases d'attaque : la bulle se ferme quand on lève le doigt
    document.addEventListener('pointerup', leve, true);
    document.addEventListener('pointercancel', leve, true);
    // l'appui long ne choisit jamais la cible et ne lance aucune action
    document.addEventListener('click', e => {   // un seul clic avalé : celui qui suit l'appui long, sur le même combattant
      const b = bloque; bloque = null; if (!b || maintenant() > b.t) return;
      const a = cibleDe(e.target); if (a && a.dataset.uid === b.uid) { e.stopImmediatePropagation(); e.preventDefault() }
    }, true);
    document.addEventListener('contextmenu', e => { if (B && B.S && B.S.screen === 'battle' && cibleDe(e.target)) e.preventDefault() }, true);
  }
  function finAppui() { if (appui) { clearTimeout(appui.t); appui = null } }

  /* ---------------- l'apparence ---------------- */
  const CSS = `
#efx{position:fixed;inset:0;z-index:3;pointer-events:none;contain:layout style}
body:not(.battle) #efx,body:not(.battle) #efb{display:none!important}
body.cine #efx{opacity:.25;transition:opacity .3s}
body:has(.hs) #efx,body:has(.hs) #efb,body:has(.caaa-ov) #efb,body:has(.end) #efb{display:none!important}
.efr{position:absolute;left:0;top:0;transform-origin:0 0;display:flex;gap:2px;align-items:flex-end;justify-content:center;white-space:nowrap;pointer-events:auto;will-change:transform;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;touch-action:manipulation}
.efi{position:relative;display:inline-grid;place-items:center;flex:none;width:22px;height:22px;border-radius:50%;background:linear-gradient(155deg,#ffffff38,transparent 39%,#04051c59 92%),var(--c);box-shadow:inset 0 1px 0 #ffffff80,inset 0 -2px 3px #03041770,0 0 0 1px var(--o),0 0 0 2px #090719bd,0 2px 5px #000b;font-style:normal;line-height:1;vertical-align:middle;cursor:help}
.efi svg{width:76%;height:76%;fill:none;stroke:#fff;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;overflow:visible;filter:drop-shadow(0 1px 1px rgba(0,0,0,.55))}
.efi svg .p{fill:#fff;stroke:none}.efi svg .q{fill:rgba(255,255,255,.32);stroke:none}
.efi em{font:800 10px/1 Inter,system-ui,sans-serif;font-style:normal;color:#fff;letter-spacing:-.3px;text-shadow:0 1px 2px #000}
.efi b{position:absolute;right:-4px;bottom:-4px;min-width:12px;height:12px;padding:0 2px;border-radius:7px;background:#120b22;border:1px solid var(--o);color:#fff;font:800 9px/10px Inter,system-ui,sans-serif;text-align:center;box-sizing:border-box}
.efi.f-u{animation:efu 1s ease-in-out infinite}
.efi.f-o{box-shadow:0 0 0 1.5px var(--o),0 0 7px rgba(255,214,102,.8),0 2px 5px rgba(0,0,0,.7)}
.efi[data-k="+"]{background:#2a2438;box-shadow:0 0 0 1.5px #c8ccd6,0 2px 5px rgba(0,0,0,.7)}
.efi.nv:not([data-k="+"])::after{content:"";position:absolute;inset:-2px;border:1.5px solid var(--o);border-radius:50%;pointer-events:none;opacity:0;animation:efOnde .29s .05s ease-out}
@keyframes efOnde{from{opacity:.95;transform:scale(.88)}to{opacity:0;transform:scale(1.48)}}
.efi.nv{animation:efin .34s cubic-bezier(.3,1.6,.5,1) both}
.efi.f-u.nv{animation:efin .34s cubic-bezier(.3,1.6,.5,1) both,efu 1s .34s ease-in-out infinite}
.efi.out{transition:opacity .2s,transform .2s;opacity:0;transform:scale(.4)}
@keyframes efin{0%{opacity:0;transform:translateY(3px) scale(.64)}40%{opacity:1;transform:translateY(-1px) scale(1.12)}100%{opacity:1;transform:none}}
@keyframes efu{50%{filter:brightness(1.6)}}
.efr.efv{flex-direction:column;align-items:center}
html.short .efi{width:18px;height:18px}html.short .efi b{min-width:12px;height:12px;font-size:9px;line-height:10px;right:-3px;bottom:-3px}html.short .efr{gap:2px}
.efi.efp{width:18px;height:18px;margin:1px}.efi.efp b{min-width:10px;height:10px;font-size:8px;line-height:8px;right:-3px;bottom:-3px}
.efi.efl{width:16px;height:16px;margin-right:3px;vertical-align:-3px;box-shadow:0 0 0 1px var(--o)}
html.short body.battle .act .fxline .efi.efl{width:14px;height:14px;vertical-align:-3px}
body.battle #hud:not(.flat) .lb .effs{display:none!important}
#hud.flat .lb .effs,body.battle #hud .lb.giant .effs{display:flex!important;flex-wrap:wrap;gap:3px}
#efb{position:fixed;left:0;top:0;z-index:2147483600;max-width:min(300px,calc(100% - 12px));box-sizing:border-box;padding:8px 11px 9px;border-radius:10px;background:rgba(14,9,28,.94);border:1px solid rgba(255,214,102,.55);box-shadow:0 8px 24px rgba(0,0,0,.6);color:#eee7ff;font:13px/1.38 Inter,system-ui,sans-serif;text-align:left;pointer-events:none;opacity:0;visibility:hidden;transition:opacity 80ms,visibility 0s 80ms}
#efb.on{opacity:1;visibility:visible;transition:opacity 80ms}
#efb .eft{display:block;font-weight:800;color:#ffd166;font-size:14px}#efb .efs{display:block;color:#b9aedc;font-size:11px;margin-bottom:4px}
#efb ul{list-style:none;margin:4px 0 0;padding:0;display:grid;gap:5px}#efb li{display:flex;gap:7px;align-items:flex-start}#efb li span{flex:1;min-width:0}
#efb li .efi{margin-top:1px}#efb p{margin:4px 0 0;color:#b9aedc}
html.short #efb{font-size:12px;max-width:min(280px,calc(100% - 12px));padding:6px 9px 7px}
/* barre du bas au téléphone, avec les cases en visuel seul (boutons.js) : ligne d'effets et conseil rentrent DANS la barre, à droite des 3 cases, au lieu de flotter sur les fiches */
html.abv.short body.battle .act .fxline,html.abv.short body.battle .act .hint{left:var(--abx,calc(var(--sl) + 298px));right:0;padding:0 calc(10px + var(--sr)) 0 0;background:none;text-align:left}
html.abv.short body.battle .act .fxline{top:7px;bottom:auto}
html.abv.short body.battle .act .hint{bottom:7px;top:auto}
html.abv.short body.battle .act:not(:has(.fxline)) .hint{bottom:auto;top:50%;transform:translateY(-50%)}html.short #efb .eft{font-size:13px}
@media(prefers-reduced-motion:reduce){.efi.nv,.efi.f-u,.efi.f-u.nv,.efi.nv:not([data-k="+"])::after{animation:none}.efi.out{transition:none}}
`;
  function style() {
    if (document.getElementById('efx-css')) return;
    const s = document.createElement('style'); s.id = 'efx-css'; s.textContent = CSS; document.head.appendChild(s);
  }

  /* ---------------- catalogue (planche de contrôle) ---------------- */
  function catalogue() {
    const l = [];
    Object.keys(T).forEach(k => l.push({ k, g: T[k].g, f: T[k].f, c: T[k].c, b: k === 'prot' ? '1,2k' : (k === 'soude' || k === 'chargeur') ? 3 : 2, nom: T[k].n }));
    const vus = new Set();
    MOTS.forEach(([re, g]) => { if (vus.has(g)) return; vus.add(g); l.push({ k: 'mq:' + g, g, f: /bouclier_f/.test(g) ? 'o' : /bouclier_m/.test(g) ? 'b2' : g === 'cadenas' || g === 'galons' ? 'i' : 'm', b: '', nom: String(re.source).split('|')[0].replace(/[\\^$]/g, '') }) });
    l.push({ k: 'urg', g: 'marteau', f: 'u', b: 1, nom: 'urgent (clignote)' });
    l.push({ k: 'inconnu', g: '', f: 'm', b: 2, nom: 'Effet inconnu' });
    l.push({ k: '+', g: 'plus', f: 'n', b: 3, nom: 'plus de 5' });
    return l.map(x => ({ nom: x.nom, k: x.k, html: iconeHTML(x, '') }));
  }

  function init(pont) {
    B = pont; style(); couches(); ecoute();
    try { new MutationObserver(ms => { if (etatBulle.uid && ms.some(m => [...m.addedNodes].some(n => n.id === 'abtip'))) cacheBulle() }).observe(document.body, { childList: true }) } catch (e) {}   // la bulle des cases s'ouvre : celle des effets se ferme
  }
  window.Effets = { init, apres, place, catalogue, iconeHTML, T, G, _rangs: rangs };
})();
