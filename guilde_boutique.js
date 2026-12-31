/* Arène des Dragons — Comptoir de la Guilde (window.GuildeBoutique) : tout ce qui s'achète avec des jetons de guilde.
   Rien ici ne se paie en argent réel ni en gemmes, et la Boutique Royale n'est pas concernée.
   init(ev) · vue() → HTML de l'onglet · x(b) → une action (« gld:buy:<b> ») · pret() → nombre d'offres neuves à signaler.
   Mémoire du joueur : SV.guildM.bq = { v, j, s, a, h, pin, vj, vs, f, fs }
     j / s : dernier jour / dernière semaine servis (numéros, ne reculent pas) ; a / h : achats du jour / de la semaine { clé: nombre } ;
     pin : objectif épinglé { k, id } ; vj / vs : dernier jour / dernière semaine vus ; f / fs : comptoir fermé jusqu'à demain / lundi (horloge revenue en arrière).
   Prix, stocks et niveaux : tableau RAYONS et constantes ci-dessous, nulle part ailleurs. */
(function () {
  'use strict';
  let EV = null;
  const _ = c => EV(c);

  /* ==================== CATALOGUE ==================== */
  const PRIX10 = { R: 200, E: 280, L: 420 };          // 10 éclats, selon la rareté (mêmes prix qu'avant)
  const DR = { une: 2, autres: 1, nb: 3, qte: 10 };   // stock du dragon à la une, des autres, combien d'autres par jour, éclats par achat
  const SEM = { qte: 10, prix: [367, 367, 366] };                // dragon de la semaine (toujours légendaire)
  /* k : clé d'achat · r : rayon · st : stock · niv : niveau de guilde · sem : offre de la semaine · don : ce qui est donné */
  const ART = [
    { k: 'steel100', r: 'forge', n: 'Acier de forge', q: '×100', d: 'Pour améliorer tes modules.', c: 140, st: 2, niv: 1, img: 'icons/res_steel', don: { steel: 100 } },
    { k: 'sim10', r: 'forge', n: 'Cartes de simulation', q: '×10', d: 'Pour refaire une étape gagnée sans la jouer.', c: 120, st: 2, niv: 1, img: '', don: { sim: 10 } },
    { k: 'pieces', r: 'forge', n: 'Lot de morceaux', d: 'Deux sortes de morceaux au hasard, pour monter le rang de tes dragons.', c: 160, st: 1, niv: 2, img: 'icons/sh_forge_caisse', don: { pieces: 'or' } },
    { k: 'module', r: 'forge', n: 'Caisse de maître', d: 'Un module au hasard : vert 35 %, violet 40 %, or 15 %.', c: 250, st: 1, niv: 4, img: 'shop/forge_maitre', don: { module: 3 } },
    { k: 'rel_cav', r: 'rel', n: 'Reliques des Cavernes', q: '×8', d: 'Pour la maîtrise des attaques.', c: 180, st: 2, niv: 1, img: 'icons/res_rel_cav', don: { rel: { cav: 8 } } },
    { k: 'rel_cote', r: 'rel', n: 'Reliques de la Côte', q: '×8', d: 'Pour la maîtrise des attaques.', c: 220, st: 2, niv: 1, img: 'icons/res_rel_cote', don: { rel: { cote: 8 } } },
    { k: 'rel_vol', r: 'rel', n: 'Reliques du Volcan', q: '×8', d: 'Pour la maîtrise des attaques.', c: 260, st: 2, niv: 1, img: 'icons/res_rel_vol', don: { rel: { vol: 8 } } },
    { k: 'ch_argent', r: 'coffre', n: 'Coffre d’argent', c: 120, st: 2, niv: 1, img: 'icons/sh_chest_argent', don: { coffre: ['argent', 1] } },
    { k: 'ch_or', r: 'coffre', n: 'Coffre d’or', c: 320, st: 1, niv: 1, img: 'icons/sh_chest_or', don: { coffre: ['or', 1] } },
    { k: 'ch_leg', r: 'coffre', n: 'Coffre légendaire', c: 650, st: 1, niv: 1, img: 'icons/sh_chest_legende', don: { coffre: ['legende', 1] } },
    { k: 's_forge', r: 'forge', sem: 1, n: 'Chariot d’acier', d: 'Six livraisons d’acier de forge en une.', c: 700, st: 1, niv: 1, img: 'icons/res_steel', q: '×600', don: { steel: 600 } },
    { k: 's_rel', r: 'rel', sem: 1, n: 'Grand reliquaire', d: '15 reliques de chaque région : Cavernes, Côte et Volcan.', c: 1050, st: 1, niv: 3, img: 'icons/sh_rel_tome', q: '3 × 15', don: { rel: { cav: 15, cote: 15, vol: 15 } } },
    { k: 's_leg', r: 'coffre', sem: 1, n: 'Paire légendaire', c: 1150, st: 1, niv: 6, img: 'icons/sh_chest_legende', q: '×2', don: { coffre: ['legende', 2] } },
    { k: 's_mag', r: 'coffre', sem: 1, n: 'Coffre mythique', c: 2200, st: 1, niv: 10, img: 'icons/sh_chest_magique', don: { coffre: ['magique', 1] } }
  ];
  const RAYONS = [['une', 'À la une', 'qg_guilde'], ['dragons', 'Dragons', 'sh_frag_0'], ['forge', 'Forge', 'sh_forge_caisse'], ['rel', 'Reliques', 'sh_rel_tome'], ['coffre', 'Coffres', 'sh_chest_or']];

  /* ==================== PETITS OUTILS ==================== */
  const nf = n => Math.round(n || 0).toLocaleString('fr-FR').replace(/\s/g, '\u00a0');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const obj = o => (o && typeof o === 'object' && !Array.isArray(o)) ? o : null;
  const src = k => 'img/' + k + '.webp' + (k.startsWith('icons/') ? '?v=296' : '');   // même adresse que le reste du jeu : une seule copie téléchargée
  const im = (k, cl) => `<img class="${cl || ''}" src="${src(k)}" alt="" draggable="false">`;
  const TOK = '<img class="gbq-tok" src="img/icons/res_guild_tok.webp?v=296" alt="jetons" draggable="false">';
  const CADENAS = '<svg class="gbq-svg" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.4" fill="#d9c7a0" stroke="#5a4320" stroke-width="1.4"/><path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="#d9c7a0" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="15.6" r="1.7" fill="#5a4320"/></svg>';
  const EPINGLE = '<svg class="gbq-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6l-1 6 4 4v2h-5v6l-1 1-1-1v-6H6v-2l4-4z" fill="currentColor"/></svg>';
  const de = n => { try { return window.deNom ? deNom(n) : 'de ' + n } catch (e) { return 'de ' + n } };
  const pl = (n, s) => n > 1 ? s + 's' : s;

  /* ---------- jours et semaines (heure du joueur, la semaine commence le lundi) ---------- */
  const JOUR = 864e5;
  const jourDe = d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / JOUR);
  const semDe = j => Math.floor((j + 3) / 7);
  const debut = j => { const u = new Date(j * JOUR); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()).getTime() };
  const cleJour = j => new Date(j * JOUR).toISOString().slice(0, 10);
  const lundiApres = s => (s + 1) * 7 - 3;
  const SEMAINE = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  function duree(ms) {
    const m = Math.max(1, Math.ceil(ms / 6e4)), h = Math.floor(m / 60), j = Math.floor(h / 24);
    return j ? `${j} j ${h % 24} h` : h ? `${h} h ${('0' + m % 60).slice(-2)}` : `${m} min`;
  }

  /* ---------- tirages : ne dépendent que de la date, donc les mêmes pour toute la guilde ---------- */
  function hasard(txt) {
    let h = 2166136261; for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619) }
    return () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
  }
  function melange(a, graine) { const r = hasard(graine), b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
  /* dragons vendables : jamais un ennemi ni un boss (npc, djOnly), jamais un dragon réservé à un autre mode (x : perles des quêtes,
     Épreuves légendaires, champions de camp), jamais un commun */
  const VENDU = c => !!(c && !c.npc && !c.x && !c.djOnly && !c.ql && !Economie.premium(c.id) && PRIX10[c.rar]);
  let _pool = null, _nR = 0;
  function pool() { const R = _('R'); if (!_pool || _nR !== R.length) { _nR = R.length; _pool = R.filter(VENDU).map(c => c.id).sort() } return _pool }
  /* n-ième carte d'un paquet battu : chaque dragon passe une fois avant de revenir */
  function paquet(ids, nom, c) { const b = melange(ids, nom + c); if (b.length > 2 && b[0] === melange(ids, nom + (c - 1))[b.length - 1]) { const x = b[0]; b[0] = b[1]; b[1] = x } return b }
  const carte = (ids, nom, n) => paquet(ids, nom, Math.floor(n / ids.length))[n % ids.length];
  const dragonSemaine = s => { const b = _('byId'), l = pool().filter(id => b(id).rar === 'L'); return l.length ? carte(l, 'sem', s) : null };
  const _j = {};
  function dragonsJour(j) {
    const cle = j + '|' + pool().length; if (_j[cle]) return _j[cle];
    const b = _('byId'), p = pool(), nobles = p.filter(id => b(id).rar !== 'R'), out = [], ws = dragonSemaine(semDe(j));
    // déjà pris (dragon de la semaine, ou doublon du jour) : une carte d'un paquet de secours, sans décaler les jours suivants
    const ajoute = (l, nom, n) => { for (let i = 0; i < 40; i++) { const id = i ? carte(l, nom + 'bis', n * 7 + i) : carte(l, nom, n); const pres = nom === 'une' && i && (id === carte(l, nom, n - 1) || id === carte(l, nom, n + 1));   // jamais deux jours de suite à la une
      if (!out.includes(id) && !pres && (id !== ws || l.length < 3)) { out.push(id); return } } };
    if (nobles.length) ajoute(nobles, 'une', j);
    for (let i = 0; i < DR.nb; i++) ajoute(p, 'jour', j * DR.nb + i);
    return _j[cle] = out;
  }
  function retour(id, j) { for (let d = 1; d <= 45; d++) if (dragonsJour(j + d).includes(id)) return d; return 0 }
  function quand(d, j) { return d === 1 ? 'demain' : d < 7 ? SEMAINE[new Date((j + d) * JOUR).getUTCDay()] : 'dans ' + d + ' jours' }

  /* ==================== MÉMOIRE ==================== */
  function guildM() { const SV = _('SV'); return obj(SV.guildM) }
  function maintenant() { const j = jourDe(new Date()); return { j, s: semDe(j) } }
  function bq() {
    const gm = guildM(); if (!gm) return null;
    const t = maintenant(); let q = obj(gm.bq);
    if (!q || !Number.isFinite(q.j) || !Number.isFinite(q.s)) {
      q = gm.bq = { v: 1, j: t.j, s: t.s, a: {}, h: {}, pin: null, vj: 0, vs: 0 };
      // partie d'avant : les achats faits aujourd'hui dans l'ancienne boutique comptent
      if (gm.shopDay === cleJour(t.j) && obj(gm.shopBought)) Object.keys(gm.shopBought).forEach(k => { if (gm.shopBought[k]) q.a[k] = 1 });
    }
    if (!obj(q.a)) q.a = {}; if (!obj(q.h)) q.h = {};
    if (q.pin && (!obj(q.pin) || (q.pin.id && !VENDU(_('byId')(q.pin.id))))) q.pin = null;
    // Compter les éclats, pas les clics. Un achat partiel laisse le solde en stock.
    if (q.v < 3 || !q.v) {
      for (const k of Object.keys(q.a)) if (k.startsWith('sh_')) q.a[k] = (q.a[k] | 0) * DR.qte;
      if (q.h.s_dragon) q.h.s_dragon = q.v === 2 ? (q.h.s_dragon | 0) * SEM.qte : 30;
      q.v = 3;
    }
    /* l'horloge avance : nouveau stock. Elle recule un peu (voyage) : on reste au dernier jour servi. Elle recule de plus de 2 jours :
       retour à la vraie date, mais comptoir fermé jusqu'au lendemain — reculer l'horloge ne redonne donc jamais rien. */
    if (t.j > q.j) { q.j = t.j; q.a = {}; q.f = 0 } else if (t.j < q.j - 2) { q.j = t.j; q.a = {}; q.f = 1 }
    if (t.s > q.s) { q.s = t.s; q.h = {}; q.fs = 0 } else if (t.s < q.s - 1) { q.s = t.s; q.h = {}; q.fs = 1 }
    return q;
  }
  const jetons = () => { const g = guildM(); return Math.max(0, (g && g.tokens) | 0) };
  function niveau() {
    const x = Math.max(0, ((guildM() || {}).gxp) | 0);
    try { if (window.Guilde && Guilde.nivInfo) return Guilde.nivInfo(x).lv | 0 || 1 } catch (e) { }
    return Math.min(20, 1 + Math.floor(Math.sqrt(x / 80)));
  }
  const dedans = () => { try { const v = Guilde._etat().srv.v; return !!(v && v.guilde) } catch (e) { return false } };

  /* ==================== OFFRES ==================== */
  function offres(q) {
    const b = _('byId'), l = [];
    const dr = (id, k, o) => { const c = b(id); if (VENDU(c)) l.push(Object.assign({ k, r: 'dragons', dr: id, n: c.name, niv: 1 }, o)) };
    dragonsJour(q.j).forEach((id, i) => dr(id, 'sh_' + id, { une: i === 0, q10: DR.qte, c: PRIX10[b(id).rar], st: DR.qte * (i === 0 ? DR.une : DR.autres) }));
    const w = dragonSemaine(q.s); if (w) dr(w, 's_dragon', { sem: 1, q10: SEM.qte, c: SEM.prix[Math.floor((q.h.s_dragon|0) / SEM.qte)] || SEM.prix[0], st: SEM.prix.length * SEM.qte });
    ART.forEach(a => l.push(a));
    const nv = niveau(), tk = jetons();
    return l.map(a => {
      const pris = Math.max(0, (a.sem ? q.h : q.a)[a.k] | 0), ferme = a.sem ? q.fs : q.f, o = Object.assign({}, a, { pris, reste: ferme ? 0 : Math.max(0, a.st - pris) });
      if (o.dr) {
        o.max = etatDragon(o.dr).max;
        // Les arrondis cumulés garantissent le même prix pour 3+7 que pour 10.
        const deja = pris % o.q10;
        const lot = o.reste && Economie.offre(_('SV'), o.dr, o.q10 - deja, o.c);
        o.limite = !!o.reste && !lot && !o.max;
        if (lot) {
          o.c = Math.ceil(o.c * (deja + lot.n) / o.q10) - Math.ceil(o.c * deja / o.q10);
          o.q10 = lot.n;
        }
      }
      o.verrou = nv < o.niv; o.manque = Math.max(0, o.c - tk);
      o.dispo = !o.verrou && o.reste > 0 && !o.max && !o.limite;
      return o;
    });
  }
  const offre = k => { const q = bq(); return q ? offres(q).find(o => o.k === k) : null };

  function etatDragon(id) {
    const SV = _('SV'), o = SV.owned && SV.owned[id], n = Math.max(0, (SV.sh && SV.sh[id]) | 0), k = _('shNeed')(id);
    return { a: !!o, s: o ? o.s | 0 : 0, n, k, max: !!o && (o.s | 0) >= 5 };
  }
  /* ce que n éclats de plus donneraient, avec les règles du jeu (addSh), sans rien toucher */
  function apercu(id, n) {
    const SV = _('SV'), c = _('byId')(id), STC = _('STC'), UNL = _('UNL'), o = SV.owned && SV.owned[id];
    let a = !!o, s = o ? o.s | 0 : 0, r = ((SV.sh && SV.sh[id]) | 0) + n, gem = 0;
    const need = () => a ? (s < 5 ? STC[s] : 10) : (c && !c.x && UNL[c.rar] || 10);
    for (let i = 0; i < 40 && r >= need(); i++) { r -= need(); if (!a) { a = true; s = 0 } else if (s < 5) s++; else gem += 8 }
    return { a, s, n: r, k: need(), gem, debloque: a && !o, etoiles: o ? s - (o.s | 0) : 0 };
  }

  /* ==================== ACHAT ==================== */
  const st = { r: 'une', fiche: null, recu: null, err: '' };
  function donner(o) {
    const SV = _('SV');
    if (o.dr) {
      const av = etatDragon(o.dr), ap = apercu(o.dr, o.q10); _('addSh')(o.dr, o.q10);
      return { t: `+${o.q10} éclats ${de(o.n)}`, d: ap.debloque ? `${o.n} rejoint ta réserve !` : ap.etoiles ? `${o.n} passe à ${ap.s} ${pl(ap.s, 'étoile')} !` : '', av, ap, rite: ap.debloque || ap.etoiles > 0 };
    }
    const g = o.don;
    if (g.steel) { SV.steel = (+SV.steel || 0) + g.steel; return { t: `+${nf(g.steel)} acier de forge`, d: `Tu en as maintenant ${nf(SV.steel)}.` } }
    if (g.sim) { SV.sim = (+SV.sim || 0) + g.sim; return { t: `+${g.sim} cartes de simulation`, d: `Tu en as maintenant ${nf(SV.sim)}.` } }
    if (g.rel) {
      if (!window.EnergieReliques) return null;
      Object.keys(g.rel).forEach(k => EnergieReliques.addRelic(k, g.rel[k]));
      const s = Object.keys(g.rel).reduce((a, k) => a + g.rel[k], 0);
      return { t: `+${s} reliques`, d: Object.keys(g.rel).map(k => `${{ cav: 'Cavernes', cote: 'Côte', vol: 'Volcan' }[k]} : ${nf(EnergieReliques.getRelic(k))}`).join(' · ') };
    }
    if (g.coffre) { SV.chests = obj(SV.chests) || {}; SV.chests[g.coffre[0]] = (SV.chests[g.coffre[0]] | 0) + g.coffre[1]; return { t: `+${g.coffre[1]} ${nomCoffre(g.coffre[0], g.coffre[1])}`, d: `${g.coffre[1] > 1 ? 'Ils t’attendent' : 'Il t’attend'} avec tes coffres.`, coffre: 1 } }
    if (g.module) { const m = _('rollGear')(g.module); return { t: _('gname')(m), d: _('gtxt')(m) } }
    if (g.pieces) {
      const l = window.Rangs && Rangs.coffreLoot ? Rangs.coffreLoot(g.pieces) || [] : []; if (!l.length) return null;
      const m = {}; l.forEach(p => m[p.nom] = (m[p.nom] | 0) + p.n); const n = Object.keys(m).reduce((a, k) => a + m[k], 0);
      return { t: `+${n} ${n > 1 ? 'morceaux' : 'morceau'}`, d: Object.keys(m).map(k => `${k} ×${m[k]}`).join(' · ') };
    }
    return null;
  }
  const nomCoffre = (t, n) => { const m = { argent: 'coffre d’argent', or: 'coffre d’or', legende: 'coffre légendaire', magique: 'coffre mythique' }[t]; return n > 1 ? m.replace('coffre', 'coffres').replace(/(légendaire|mythique)$/, '$1s') : m };
  function acheter(k, prixVu, drVu) {
    const gm = guildM(), q = bq(); st.err = '';
    const o = q && offre(k);
    if (!dedans()) st.err = 'Il faut faire partie d’une guilde pour acheter ici.';
    else if (!o || o.c !== prixVu || (o.dr || '') !== (drVu || '')) st.err = 'Les offres viennent de changer : regarde le nouveau comptoir.';
    else if (o.verrou) st.err = `Cet article s’ouvre au niveau de guilde ${o.niv}.`;
    else if (o.max) st.err = `${o.n} est déjà à 5 étoiles.`;
    else if (o.limite) st.err = 'Limite journalière ou éclats en réserve. Consulte Mes dragons.';
    else if (!o.reste) st.err = 'Cet article est épuisé.';
    else if (o.manque) st.err = `Il te manque ${nf(o.manque)} ${pl(o.manque, 'jeton')}.`;
    if (st.err) return false;
    let r = null; try { r = donner(o) } catch (e) { try { console.warn('boutique de guilde', e) } catch (x) { } }
    if (!r) { st.err = 'L’article n’a pas pu être livré : tes jetons n’ont pas bougé.'; return false }
    gm.tokens = jetons() - o.c;
    const l = o.sem ? q.h : q.a; l[k] = (l[k] | 0) + (o.dr ? o.q10 : 1);
    // champs d'avant, tenus à jour : un appareil resté sur l'ancienne version ne revend pas l'article aujourd'hui
    if (!o.sem) { gm.shopDay = cleJour(q.j); gm.shopBought = obj(gm.shopBought) || {}; gm.shopBought[k] = 1 }
    if (q.pin && q.pin.k === o.k) q.pin = null;
    st.recu = r.rite ? null : { o, r, t: Date.now() };
    try { _('sfx')('chest') } catch (e) { }
    _('save')();
    return true;
  }

  function x(b) {
    b = String(b || ''); const i = b.indexOf('.'), a = i < 0 ? b : b.slice(0, i), v = i < 0 ? '' : b.slice(i + 1), ren = () => _('render')();
    if (a === 'r') { if (RAYONS.some(r => r[0] === v)) st.r = v; st.fiche = null; ren(); const m = document.querySelector('.gbq-main'); if (m) m.scrollTop = 0; return }
    if (a === 'va') { st.fiche = null; st.recu = null; return Guilde.x('tab', v) }
    if (a === 'non') { st.fiche = null; st.err = ''; return ren() }
    if (a === 'fini') { if (st.recu && Date.now() - st.recu.t < 450) return; st.recu = null; return ren() }
    if (a === 'epi') {
      const q = bq(), o = offre(v); if (!q || !o) return;
      q.pin = q.pin && q.pin.k === o.k && !st.fiche ? null : { k: o.k, id: o.dr || '' };
      st.fiche = null; _('save')(); return ren();
    }
    if (a === 'pasepi') { const q = bq(); if (q) { q.pin = null; _('save')() } return ren() }
    if (a === 'ok') {
      const f = st.fiche; if (!f || Date.now() - f.t < 300) return;   // 2e clic d'un double clic : plus de fiche, donc rien
      if (acheter(f.k, f.c, f.d)) st.fiche = null;
      else { const o = offre(f.k); if (o && ((o.dr || '') !== (f.d || '') || f.c !== o.c)) st.fiche = { k: o.k, c: o.c, d: o.dr, t: Date.now() + 700 } }   // la fiche montre le nouveau, à confirmer
      return ren();
    }
    const o = offre(a === 'voir' ? v : b); if (!o || !dedans()) return;   // ouvrir la fiche : n'achète jamais directement
    st.err = ''; st.recu = null; st.fiche = { k: o.k, c: o.c, d: o.dr, t: Date.now() }; return ren();
  }

  /* ==================== AFFICHAGE ==================== */
  const RAR = c => { const r = _('RARS')[c.rar]; return r || { n: '', c: '#fff' } };
  const ELN = { feu: 'Feu', eau: 'Eau', nature: 'Nature', lumiere: 'Lumière', ombre: 'Ombre' };
  function carteSim() { return `<span class="gbq-cartes"><i></i><i>${im('icons/qg_camp')}</i></span>` }
  const art = o => o.dr ? `<img src="img/dragons/${o.dr}-bd.webp" alt="" draggable="false">` : o.img ? im(o.img) : carteSim();
  const colle = s => s.replace(/ ([%:!?×])/g, '\u00a0$1');   // pas de « % » seul en début de ligne
  function texte(o) { return colle(texte0(o)) }
  function texte0(o) {
    if (o.dr) return `${o.q10} éclats`;
    if (o.don.coffre) { const c = _('CH')[o.don.coffre[0]], p = []; if (c.w.R) p.push(`rare ${c.w.R} %`); p.push(`épique ${c.w.E} %`); if (c.w.L) p.push(`légendaire ${c.w.L} %`); return `${c.rolls} tirages${o.don.coffre[1] > 1 ? ' par coffre' : ''} : ${p.join(', ')}.` }
    return o.d || '';
  }
  function eclats(id) {
    const e = etatDragon(id); if (e.max) return `<span class="gbq-ecl q-plein"><i style="width:100%"></i><b>5 étoiles, au sommet</b></span>`;
    return `<span class="gbq-ecl"><i style="width:${Math.min(100, Math.round(e.n / e.k * 100))}%"></i><b>${e.a ? `${e.s} ${pl(e.s, 'étoile')} · ` : ''}${e.n} / ${e.k} éclats</b></span>`;
  }
  const revient = (o, q) => o.sem ? 'lundi' : o.dr ? (d => d ? quand(d, q.j) : 'bientôt')(retour(o.dr, q.j)) : 'demain';
  function prix(o, q) {
    if (o.verrou) return `<span class="gbq-prix q-ver">${CADENAS} Niveau ${o.niv}</span>`;
    if (o.max) return '<span class="gbq-prix q-fin">Au sommet</span>';
    if (o.limite && o.reste) return `<button class="gbq-prix q-fin" data-x="gld:buy:voir.${o.k}">Limite du jour</button>`;
    if (!o.reste) return `<span class="gbq-prix q-fin">Épuisé, retour ${revient(o, q)}</span>`;
    return `<button class="gbq-prix${o.manque ? ' q-peu' : ''}" data-x="gld:buy:voir.${o.k}">${TOK}<b>${nf(o.c)}</b></button>`;
  }
  const epingle = (o, q) => o.max ? '' : `<button class="gbq-pin${q.pin && q.pin.k === o.k ? ' q-on' : ''}" data-x="gld:buy:epi.${o.k}" title="${q.pin && q.pin.k === o.k ? 'Retirer l’objectif' : 'En faire mon objectif'}" aria-label="Objectif">${EPINGLE}</button>`;
  const stock = o => o.st > 1 && !o.verrou && o.reste ? `<em class="gbq-st">reste ${o.reste} sur ${o.st}${o.dr ? " éclats" : ""}</em>` : '';
  const cls = o => (o.verrou ? ' q-ver' : o.max || !o.reste ? ' q-fin' : '');

  function article(o, q) {
    if (o.dr) {
      const c = _('byId')(o.dr), e = etatDragon(o.dr);
      return `<div class="gbq-drg${o.sem ? ' q-sem' : ''}${cls(o)}" style="--rc:${RAR(c).c}" data-x="gld:buy:voir.${o.k}"><div class="gbq-bd">${art(o)}${o.sem ? '<span class="gbq-ruban">Cette semaine</span>' : ''}${e.a ? '' : '<span class="gbq-neuf">À débloquer</span>'}${epingle(o, q)}</div>
        <div class="gbq-dt"><b>${esc(o.n)}</b><small><img src="img/icons/el_${c.el}.webp?v=296" alt="" draggable="false">${ELN[c.el] || ''} · ${RAR(c).n}</small></div>${eclats(o.dr)}
        <div class="gbq-bas"><span class="gbq-qte">${!o.reste || o.max || o.limite ? '' : `+${o.q10} éclats${stock(o)}`}</span>${prix(o, q)}</div></div>`;
    }
    if (o.sem) return `<div class="gbq-sem${cls(o)}" data-x="gld:buy:voir.${o.k}"><div class="gbq-art">${art(o)}${o.q ? `<span class="gbq-x">${o.q}</span>` : ''}</div><div class="gbq-sd"><b>${o.n}</b><small>${texte(o)}</small><div class="gbq-bas">${prix(o, q)}</div></div>${epingle(o, q)}</div>`;
    return `<div class="gbq-obj${cls(o)}" data-x="gld:buy:voir.${o.k}">${epingle(o, q)}<div class="gbq-art">${art(o)}${o.q ? `<span class="gbq-x">${o.q}</span>` : ''}</div><div class="gbq-planche"></div><b>${o.n}</b><small>${texte(o)}</small><div class="gbq-bas">${prix(o, q)}${stock(o)}</div></div>`;
  }

  const cd = (quoi, fin) => `<span class="gbq-cd" data-fin="${fin}">${duree(fin - Date.now())}</span>`;
  const finJour = q => debut(q.j + 1), finSem = q => debut(lundiApres(q.s));

  function heros(o, q) {
    const c = _('byId')(o.dr), demain = _('byId')(dragonsJour(q.j + 1)[0]), clos = !o.dispo;
    return `<div class="gbq-hero${cls(o)}" style="--rc:${RAR(c).c}" data-x="gld:buy:voir.${o.k}"><img class="gbq-ill" src="img/dragons/${o.dr}.webp" alt="" draggable="false">
      <span class="gbq-hl">Dragon du jour</span>${epingle(o, q)}
      <div class="gbq-ht"><h3>${esc(o.n)}</h3><small><img src="img/icons/el_${c.el}.webp?v=296" alt="" draggable="false">${ELN[c.el] || ''} · ${RAR(c).n}<span class="gbq-cls"> · ${esc(c.cls || '')}</span></small>${eclats(o.dr)}
      <div class="gbq-bas"><span class="gbq-qte">${!o.reste || o.max || o.limite ? '' : `+${o.q10} éclats${stock(o)}`}</span>${prix(o, q)}</div>
      <p class="gbq-dem">${clos && demain ? `Demain à la une : <b>${esc(demain.name)}</b>, ` : 'Change '}dans ${cd('j', finJour(q))}</p></div></div>`;
  }
  function calendrier(q) {
    const b = _('byId'); let h = '';
    for (let d = 1; d <= 6; d++) { const id = dragonsJour(q.j + d)[0], c = id && b(id); if (c) h += `<div class="gbq-cal" style="--rc:${RAR(c).c}"><img src="img/dragons/${id}-pp.webp" alt="" draggable="false"><b>${esc(c.name)}</b><small>${quand(d, q.j)}</small></div>` }
    return h ? `<div class="gbq-tt"><h4>Prochains dragons à la une</h4></div><div class="gbq-cals">${h}</div>` : '';
  }
  function objectif(q, l) {
    const p = q.pin; if (!p) return `<div class="gbq-but q-vide"><b>Ton objectif</b><small>Touche ${EPINGLE} sur un article : tu verras ici ce qu’il te manque.</small></div>`;
    let o = l.find(a => a.k === p.k), note = '', nom = o && o.n, c = o && o.c;
    if (!o || (o.dr && p.id && o.dr !== p.id)) {   // offre partie avec la rotation : on dit quand elle revient
      const d = p.id && _('byId')(p.id); if (!VENDU(d)) return objectif(Object.assign({}, q, { pin: null }), l);
      nom = d.name; c = PRIX10[d.rar]; const j = retour(p.id, q.j); o = null; note = j ? `De retour ${quand(j, q.j)}.` : 'Reviendra au comptoir.';
    } else if (o.limite) note = 'Limite journalière ou réserve à récupérer.'; else if (o.max) note = 'Déjà à 5 étoiles.'; else if (o.verrou) note = `S’ouvre au niveau de guilde ${o.niv}.`; else if (!o.reste) note = `De retour ${revient(o, q)}.`;
    const tk = jetons(), m = Math.max(0, c - tk);
    return `<div class="gbq-but"><button class="gbq-pin q-on" data-x="gld:buy:pasepi" title="Retirer l’objectif" aria-label="Retirer l’objectif">${EPINGLE}</button><b>${o && !o.dr ? nom : 'Éclats ' + esc(de(nom))}</b>
      <span class="gbq-bar"><i style="width:${Math.min(100, Math.round(tk / c * 100))}%"></i></span><small>${m ? `Il te manque <b>${nf(m)} ${pl(m, 'jeton')}</b>.` : note ? 'Tu as les jetons.' : 'Tu as ce qu’il faut !'} ${note}</small>${o && o.dispo && !m ? `<button class="gbq-lien q-or" data-x="gld:buy:voir.${o.k}">Voir l’offre</button>` : ''}</div>`;
  }
  function gagner() {
    const gm = guildM() || {}, j = cleJour(maintenant().j), a = !Guilde.faitLe(gm.donDay, j), b = !Guilde.faitLe(gm.donGoldDay, j);
    let mx = 514, mc = 138; try { const bg = Math.max.apply(null, Object.values(Groupe.BONUS)); mx = Math.round(110 * Math.max.apply(null, Guilde.TIERS.map(t => t.rewMul)) * 1.15 * bg); mc = Math.round(95 * bg) } catch (e) { }
    return `<div class="gbq-gain"><b>Gagner des jetons</b>
      <button class="gbq-lien${a || b ? ' q-or' : ''}" data-x="gld:buy:va.guild">${im('icons/qg_guilde')}<span>Dons du jour<small>${a ? '+120, gratuit' : b ? '+220 contre 2 000 or' : 'faits, à demain'}</small></span></button>
      <button class="gbq-lien" data-x="gld:buy:va.raid">${im('icons/qg_pvp')}<span>Raid<small>jusqu’à +${mx}</small></span></button>
      <button class="gbq-lien" data-x="gld:buy:va.camp">${im('icons/qg_camp')}<span>Campagne<small>jusqu’à +${mc} par étape</small></span></button></div>`;
  }

  function fiche(q) {
    const f = st.fiche, o = f && offre(f.k); if (!o) { st.fiche = null; return '' }
    if (f.c !== o.c || (f.d || '') !== (o.dr || '')) {
      f.c = o.c; f.d = o.dr; f.t = Date.now();
    }
    const tk = jetons(), c = o.dr && _('byId')(o.dr); let corps = '';
    if (o.dr) {
      const e = etatDragon(o.dr), p = apercu(o.dr, o.q10);
      corps = e.max ? '<p>Ce dragon est déjà à 5 étoiles : ses éclats ne lui servent plus.</p>'
        : `<p>${e.a ? `Tu l’as déjà (${e.s} ${pl(e.s, 'étoile')}) : les éclats le font monter en étoiles.` : 'Pas encore dans ta réserve : réunis ses éclats pour le débloquer.'}</p>
          <div class="gbq-av"><span class="gbq-ecl"><i style="width:${Math.min(100, (p.debloque || p.etoiles ? e.k : p.n) / e.k * 100)}%" class="q-plus"></i><i style="width:${Math.min(100, e.n / e.k * 100)}%"></i><b>${e.n} + ${o.q10} éclats sur ${e.k}</b></span></div>
          <p class="gbq-res">${p.debloque ? `<b>${esc(o.n)} rejoint ta réserve !</b>` : p.etoiles ? `<b>${esc(o.n)} passe à ${p.s} ${pl(p.s, 'étoile')} !</b>` : `Il manquera ${p.k - p.n} éclats pour ${e.a ? `la ${e.s + 1}${e.s ? 'e' : 're'} étoile` : 'le débloquer'}.`}${p.gem ? ` Éclats en trop après la 5e étoile : +${p.gem} gemmes, comme partout dans le jeu.` : ''}</p>`;
    } else corps = `<p>${texte(o)}</p>${o.don.coffre ? `<p>${_('CH')[o.don.coffre[0]].dirCh ? `${Math.round(_('CH')[o.don.coffre[0]].dirCh * 100)}\u00a0% de chances d’un dragon entier au premier tirage (un gros lot d’éclats si tu les as tous). ` : ''}${o.don.coffre[1] > 1 ? 'Ils rejoignent tes autres coffres : tu les ouvres' : 'Il rejoint tes autres coffres : tu l’ouvres'} quand tu veux.</p>` : ''}`;
    if (o.dr && !o.max && o.reste) {
      if (o.limite) corps = '<p>La limite est partagée avec les autres boutiques et les récompenses. Renouvellement à 0 h UTC.</p>';
      corps += _('panneauEclats')(o.dr);
    }
    const non = `<button class="btn ghost" data-x="gld:buy:non">${o.dispo ? 'Annuler' : 'Fermer'}</button>`, epi = q.pin && q.pin.k === o.k ? '' : `<button class="btn" data-x="gld:buy:epi.${o.k}">En faire mon objectif</button>`;
    let bas, sol;
    if (o.verrou) { sol = `${CADENAS} S’ouvre au <b>niveau de guilde ${o.niv}</b> (tu es au niveau ${niveau()}). Les dons, les Raids et la Campagne le font monter.`; bas = non + epi }
    else if (o.max || o.limite && o.reste) { sol = ''; bas = non }
    else if (!o.reste) { sol = `Épuisé. De retour ${revient(o, q)}.`; bas = non + epi }
    else if (o.manque) { sol = `Prix : ${TOK}<b>${nf(o.c)}</b>. Tu as ${nf(tk)} jetons, il t’en manque <b class="mq">${nf(o.manque)}</b>.`; bas = non + epi }
    else { sol = `Tu as ${TOK}<b>${nf(tk)}</b>. Il te restera <b>${nf(tk - o.c)}</b> ${pl(tk - o.c, 'jeton')}.`; bas = non + `<button class="btn big" data-x="gld:buy:ok">Obtenir pour ${nf(o.c)} jetons</button>` }
    return `<div class="gbq-ov" role="dialog" aria-modal="true"><div class="gbq-fiche${o.dr ? ' q-drg' : ''}" style="--rc:${c ? RAR(c).c : '#ffd166'}"><div class="gbq-fi">${o.dr ? `<img class="gbq-ill" src="img/dragons/${o.dr}.webp" alt="" draggable="false">` : art(o)}${o.q && !o.dr ? `<span class="gbq-x">${o.q}</span>` : ''}</div>
      <div class="gbq-ft"><h3>${o.dr ? `${o.q10} éclats ${esc(de(o.n))}` : o.n + (o.q ? ' ' + o.q : '')}</h3>${corps}<p class="gbq-sol">${sol}</p>${st.err ? `<p class="gbq-err">${st.err}</p>` : ''}<div class="gbq-fb">${bas}</div></div></div></div>`;
  }
  function recu() {
    const u = st.recu; if (!u) return ''; const o = u.o, r = u.r;
    return `<div class="gbq-ov" role="dialog" aria-modal="true"><div class="gbq-recu"><div class="gbq-ri${o.dr ? ' q-drg' : ''}"><span class="gbq-ray"></span>${o.dr ? `<img src="img/dragons/${o.dr}-pp.webp" alt="" draggable="false">` : art(o)}</div>
      <h3>${esc(r.t)}</h3>${r.ap ? `<div class="gbq-av"><span class="gbq-ecl"><i class="q-monte" style="--a:${Math.min(100, r.av.n / r.av.k * 100)}%;width:${Math.min(100, r.ap.n / r.ap.k * 100)}%"></i><b>${r.ap.n} / ${r.ap.k} éclats</b></span></div>` : `<p>${esc(r.d)}</p>`}
      <small>Il te reste ${TOK}${nf(jetons())}</small><div class="gbq-fb">${r.coffre ? '<button class="btn ghost" data-go="chests">Voir mes coffres</button>' : ''}<button class="btn big" data-x="gld:buy:fini">Continuer</button></div></div></div>`;
  }

  function vue() {
    const q = bq(); if (!q) return '';
    const neufJ = q.vj !== q.j, neufS = q.vs !== q.s; if (neufJ || neufS) { q.vj = q.j; q.vs = q.s; setTimeout(() => { try { if (dedans()) _('save')() } catch (e) { } }, 0) }
    { const gm = guildM(); if (gm.shopDay === cleJour(q.j)) gm.shopPicks = dragonsJour(q.j).slice() }
    const l = offres(q), une = l.find(o => o.une), sem = l.filter(o => o.sem), r = st.r;
    let main = '';
    const vide = (li, titre) => li.length && li.every(o => o.verrou || o.max || !o.reste) && li.some(o => !o.verrou) ? `<div class="gbq-vide">${im('icons/qg_shop')}<div><b>${titre}</b><small>${li.some(o => !o.verrou && !o.max) ? `Le comptoir se remplit dans ${cd('j', finJour(q))}.` : 'Tous ces dragons sont au sommet : d’autres arrivent demain.'}</small></div></div>` : '';
    const ttS = `<div class="gbq-tt q-sem"><h4>Offres de la semaine</h4><small>encore ${cd('s', finSem(q))}</small></div>`, ttJ = t => `<div class="gbq-tt"><h4>${t}</h4><small>nouveau stock dans ${cd('j', finJour(q))}</small></div>`;
    const ferme = q.f || q.fs ? `<p class="gbq-err">L’horloge de ton appareil est revenue en arrière : le comptoir rouvre ${q.f ? 'demain' : 'pour la semaine lundi'}.</p>` : '';
    if (r === 'une') main = `<div class="gbq-une">${une ? heros(une, q) : ''}<div class="gbq-sems">${ttS}${sem.map(o => article(o, q)).join('')}</div></div>`;
    else {
      const j = l.filter(o => o.r === r && !o.sem), s = sem.filter(o => o.r === r);
      main = `${ttJ({ dragons: 'Dragons du jour', forge: 'La forge', rel: 'Les reliques', coffre: 'Les coffres' }[r])}${vide(j, r === 'dragons' && j.every(o => o.max) ? 'Tes dragons du jour sont complets' : 'Tu as tout pris aujourd’hui')}
        <div class="gbq-gr ${r === 'dragons' ? 'q-d' : 'q-o'}">${j.map(o => article(o, q)).join('')}</div>${s.length ? ttS + `<div class="gbq-gr q-s">${s.map(o => article(o, q)).join('')}</div>` : ''}${r === 'dragons' ? calendrier(q) : ''}`;
    }
    const nb = k => { const n = l.filter(o => (k === 'une' ? o.sem || o.une : o.r === k) && o.dispo && !o.manque).length; return n ? `<u>${n}</u>` : '' };
    return `<div class="gld-panel gbq"><aside class="gbq-side"><div class="gbq-solde">${TOK}<div><b>${nf(jetons())}</b><small>${pl(jetons(), 'jeton')} de guilde</small></div></div>
      <nav class="gbq-nav">${RAYONS.map(([k, n, i]) => `<button class="${k === r ? 'q-on' : ''}" data-x="gld:buy:r.${k}">${im('icons/' + i)}<span>${n}</span>${nb(k)}</button>`).join('')}</nav>
      <div class="gbq-pc">${objectif(q, l)}${gagner()}</div></aside>
      <div class="gbq-main">${ferme}${r === 'une' ? `<div class="gbq-tel">${objectif(q, l)}${gagner()}</div>` : ''}${main}</div></div>${st.recu ? recu() : st.fiche ? fiche(q) : ''}`;
  }

  /* offres neuves depuis la dernière visite : 1 pour le jour, 1 pour la semaine. Ne modifie rien. */
  function pret() {
    try {
      if (!EV || !dedans()) return 0;
      const gm = guildM(), q = gm && obj(gm.bq), t = maintenant(); if (!q) return 1;
      return (Math.max(t.j, q.j | 0) > (q.vj | 0) ? 1 : 0) + (Math.max(t.s, q.s | 0) > (q.vs | 0) ? 1 : 0);
    } catch (e) { return 0 }
  }

  /* ==================== STYLE (téléphone couché : html.short) ==================== */
  const CSS = `
.gld-panel.gbq{position:relative;display:grid;grid-template-columns:212px minmax(0,1fr);gap:16px;width:min(1120px,100%);height:min(600px,100%);max-height:100%;padding:14px;overflow:hidden;box-sizing:border-box;color:#f4eeff;
 background:radial-gradient(120% 90% at 100% 0,rgba(126,70,190,.3),transparent 55%),linear-gradient(165deg,rgba(28,18,56,.96),rgba(11,7,24,.97))}
.gbq *{box-sizing:border-box}.gbq button,.gbq-ov button{font-family:Inter,system-ui,sans-serif}
.gbq h3,.gbq h4,.gbq-ov h3{margin:0;font:400 20px/1.15 Anton,Impact,sans-serif;letter-spacing:.02em;color:#ffe6b0}
.gbq small{font-size:12px;color:#cdc2e8;line-height:1.35}
.gbq-tok{width:20px;height:20px;object-fit:contain;vertical-align:-4px;margin-right:4px}
.gbq-svg{width:14px;height:14px;vertical-align:-2px;flex:none}
/* colonne de gauche : bourse, rayons, objectif */
.gbq-side{display:flex;flex-direction:column;gap:10px;min-height:0;overflow:auto;scrollbar-width:thin}
.gbq-solde{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:14px;background:linear-gradient(120deg,rgba(168,85,247,.34),rgba(60,30,100,.2));border:1px solid rgba(216,180,254,.4)}
.gbq-solde .gbq-tok{width:42px;height:42px;margin:0;filter:drop-shadow(0 3px 6px rgba(0,0,0,.5))}
.gbq-solde b{display:block;font:400 25px/1 Anton,Impact,sans-serif;color:#fff}.gbq-solde small{color:#e2d2ff}
.gbq-nav{display:flex;flex-direction:column;gap:4px}
.gbq-nav button{display:flex;align-items:center;gap:9px;width:100%;min-height:38px;padding:4px 10px;border:0;border-left:3px solid transparent;border-radius:4px 10px 10px 4px;background:transparent;color:#ddd3f3;font-size:14px;font-weight:700;text-align:left;cursor:pointer}
.gbq-nav button img{width:26px;height:26px;object-fit:contain}
.gbq-nav button span{flex:1;white-space:nowrap}
.gbq-nav button:hover{background:rgba(255,255,255,.07)}
.gbq-nav button.q-on{background:linear-gradient(90deg,rgba(255,209,102,.26),rgba(255,209,102,.04));border-left-color:#ffd166;color:#fff3d0}
.gbq-nav u{min-width:20px;padding:0 5px;border-radius:9px;background:rgba(124,242,163,.2);color:#a8f7c4;font:800 11.5px/18px Inter,sans-serif;text-align:center;text-decoration:none}
.gbq-pc{display:flex;flex-direction:column;gap:9px;margin-top:auto}.gbq-tel{display:none}
.gbq-but{position:relative;padding:10px 11px;border-radius:12px;background:rgba(0,0,0,.28);border:1px solid rgba(255,209,102,.4);font-size:13px}
.gbq-but>b{display:block;padding-right:28px;color:#ffe08a}.gbq-but.q-vide{border-style:dashed;border-color:rgba(255,255,255,.22)}.gbq-but.q-vide>b{padding:0}
.gbq-but small{display:block;margin-top:3px}.gbq-but small b{color:#fff}
.gbq-but .gbq-pin{top:5px;right:5px}
.gbq-bar{display:block;height:8px;margin:7px 0 4px;border-radius:9px;background:rgba(255,255,255,.14);overflow:hidden}.gbq-bar i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#a855f7,#ffd166)}
.gbq-gain{display:flex;flex-direction:column;gap:4px;font-size:13px}.gbq-gain>b{color:#cdc2e8;font-size:12px}
.gbq-lien{display:flex;align-items:center;gap:8px;width:100%;min-height:33px;padding:2px 9px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:#fff;font-size:13px;font-weight:700;text-align:left;cursor:pointer}
.gbq-lien:hover{border-color:rgba(255,209,102,.6)}.gbq-lien.q-or{border-color:rgba(255,209,102,.65);background:rgba(255,209,102,.12)}
.gbq-lien img{width:24px;height:24px;object-fit:contain}.gbq-lien span{display:flex;flex:1;justify-content:space-between;align-items:baseline;gap:6px;flex-wrap:wrap}.gbq-lien small{font-weight:600}
.gbq-but .gbq-lien{margin-top:6px;min-height:30px;justify-content:center}
/* partie droite */
.gbq-main{min-width:0;min-height:0;overflow:auto;padding-right:4px;scrollbar-width:thin}
.gbq-tt{display:flex;align-items:baseline;gap:10px;margin:16px 0 9px}.gbq-main>.gbq-tt:first-child,.gbq-sems>.gbq-tt{margin-top:0}
.gbq-tt h4{font-size:18px}.gbq-tt::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(255,209,102,.4),transparent)}
.gbq-cd{font-weight:800;color:#ffe08a;white-space:nowrap}
.gbq-pin{position:absolute;top:7px;right:7px;z-index:2;width:30px;height:30px;padding:0;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(12,7,26,.72);color:#d9cef2;display:grid;place-items:center;cursor:pointer}
.gbq-pin:hover{color:#fff;border-color:#ffd166}.gbq-pin.q-on{background:#ffd166;color:#2a1700;border-color:#fff0c0}
.gbq-bas{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:auto}
.gbq-prix{display:inline-flex;align-items:center;justify-content:center;gap:2px;min-height:36px;padding:4px 14px 4px 9px;border-radius:10px;border:1px solid #ffe8a3;background:linear-gradient(180deg,#ffe08a,#f2a52a);color:#2a1700;font-size:15px;font-weight:800;white-space:nowrap;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.35)}
.gbq-prix:hover{filter:brightness(1.08)}
.gbq-prix.q-peu{background:rgba(255,209,102,.1);border-color:rgba(255,209,102,.5);color:#f0d79a;box-shadow:none}
.gbq-prix.q-ver,.gbq-prix.q-fin{background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.16);color:#cfc4e8;box-shadow:none;cursor:default;padding:4px 11px;font-size:12.5px;font-weight:700;gap:6px;white-space:normal;text-align:center}
.gbq-qte{font-size:13px;font-weight:700;color:#fff}.gbq-st{display:block;font-style:normal;font-size:12px;font-weight:600;color:#a8f7c4}
.gbq-ecl{position:relative;display:block;height:19px;border-radius:9px;background:rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.14);overflow:hidden}
.gbq-ecl i{position:absolute;inset:0 auto 0 0;background:linear-gradient(90deg,#7c3aed,#b98cff)}.gbq-ecl i.q-plus{background:repeating-linear-gradient(115deg,#ffd166 0 7px,#f2a52a 7px 14px)}
.gbq-ecl b{position:relative;display:block;text-align:center;font:700 11.5px/17px Inter,sans-serif;color:#fff;text-shadow:0 1px 2px #000}
.gbq-ecl.q-plein i{background:linear-gradient(90deg,#9a6a1a,#d9a437)}
/* à la une */
.gbq-une{display:grid;grid-template-columns:minmax(0,340px) minmax(0,1fr);gap:16px;min-height:100%}
.gbq-hero{position:relative;display:flex;flex-direction:column;justify-content:flex-end;min-height:440px;border-radius:14px;overflow:hidden;border:2px solid var(--rc);background:#120b24;cursor:pointer;box-shadow:0 10px 30px rgba(0,0,0,.45)}
.gbq-hero .gbq-ill{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 18%;transition:transform .5s}
.gbq-hero:hover .gbq-ill{transform:scale(1.03)}
.gbq-hl{position:absolute;top:0;left:14px;z-index:1;padding:9px 11px 8px;border-radius:0 0 9px 9px;background:linear-gradient(180deg,#ffe08a,#e39a25);color:#2a1700;font-size:12.5px;font-weight:800}
.gbq-ht{position:relative;display:flex;flex-direction:column;gap:7px;padding:64px 14px 12px;background:linear-gradient(180deg,transparent,rgba(10,6,22,.82) 38%,rgba(10,6,22,.96))}
.gbq-ht h3{font-size:34px;color:#fff;text-shadow:0 2px 8px #000}.gbq-ht small,.gbq-dt small{display:flex;align-items:center;gap:4px;color:#eadfff}.gbq-ht small img,.gbq-dt small img{width:18px;height:18px;object-fit:contain}
.gbq-dem{margin:0;font-size:12px;color:#d9cef2}.gbq-dem b{color:#ffe08a}
.gbq-hero.q-fin .gbq-ill{filter:saturate(.55) brightness(.75)}
.gbq-sems{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:auto auto 1fr 1fr;gap:10px}.gbq-sems>.gbq-tt,.gbq-sems>.gbq-drg{grid-column:1/-1}
.gbq-sems>.gbq-tt{margin-bottom:0}
/* dragons */
.gbq-gr{display:grid;gap:11px}.gbq-gr.q-d{grid-template-columns:repeat(auto-fit,minmax(196px,1fr))}.gbq-gr.q-o{grid-template-columns:repeat(auto-fit,minmax(172px,1fr))}.gbq-gr.q-s{grid-template-columns:repeat(auto-fit,minmax(300px,1fr))}
.gbq-drg{display:flex;flex-direction:column;gap:8px;padding-bottom:10px;border-radius:13px;overflow:hidden;background:linear-gradient(180deg,rgba(48,32,84,.85),rgba(18,11,36,.95));border:1px solid rgba(255,255,255,.13);border-top:3px solid var(--rc);cursor:pointer}
.gbq-drg>*:not(.gbq-bd){margin-left:11px;margin-right:11px}
.gbq-bd{position:relative;aspect-ratio:640/270;overflow:hidden;background:#120b24}.gbq-bd img{width:100%;height:100%;object-fit:cover;object-position:50% 40%;display:block}
.gbq-dt{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:8px}.gbq-dt b{font:400 18px/1.1 Anton,Impact,sans-serif;letter-spacing:.02em;color:#fff}
.gbq-neuf,.gbq-ruban{position:absolute;left:8px;bottom:8px;padding:3px 9px;border-radius:7px;background:rgba(12,7,26,.82);color:#b9e6ff;font-size:11.5px;font-weight:700}
.gbq-ruban{top:0;bottom:auto;left:12px;border-radius:0 0 7px 7px;background:linear-gradient(180deg,#ffe08a,#e39a25);color:#2a1700}
.gbq-drg.q-sem{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);grid-template-rows:auto auto 1fr;column-gap:13px;padding:0 12px 0 0;border:1px solid rgba(255,209,102,.5);border-left:3px solid var(--rc)}
.gbq-drg.q-sem>*:not(.gbq-bd){margin-left:0;margin-right:0}.gbq-drg.q-sem .gbq-bd{grid-row:1/-1;aspect-ratio:auto;min-height:138px}.gbq-drg.q-sem .gbq-dt{margin-top:11px;flex-wrap:wrap}.gbq-drg.q-sem .gbq-bas{margin-bottom:11px;align-self:end}
/* articles : posés sur une planche, étiquette de prix dessous */
.gbq-art{position:relative;display:grid;place-items:center}.gbq-art img{object-fit:contain;filter:drop-shadow(0 7px 8px rgba(0,0,0,.55))}
.gbq-obj{position:relative;display:flex;flex-direction:column;gap:5px;padding:12px 11px 11px;border-radius:13px;background:radial-gradient(75% 90px at 50% 62px,rgba(255,196,110,.24),transparent),linear-gradient(180deg,rgba(44,29,76,.85),rgba(18,11,36,.95));border:1px solid rgba(255,255,255,.13);text-align:center;cursor:pointer}
.gbq-obj .gbq-art{height:92px}.gbq-obj .gbq-x{right:12px;bottom:3px}.gbq-obj .gbq-art img{width:92px;height:92px}.gbq-obj .gbq-art img[src*="shop/"],.gbq-sem .gbq-art img[src*="shop/"]{filter:none;-webkit-mask:radial-gradient(circle,#000 56%,transparent 72%);mask:radial-gradient(circle,#000 56%,transparent 72%)}
.gbq-planche{height:9px;margin:-3px 4px 4px;border-radius:3px;background:linear-gradient(180deg,#a06a35,#5a3616);box-shadow:0 5px 8px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,220,160,.5)}
.gbq-obj>b{font-size:14px;color:#fff;line-height:1.2}.gbq-obj .gbq-bas{flex-direction:column;gap:3px;padding-top:6px}.gbq-obj .gbq-prix{width:100%}
.gbq-sem{position:relative;display:flex;gap:11px;min-height:128px;padding:11px;border-radius:13px;background:radial-gradient(60% 120% at 0 50%,rgba(168,85,247,.32),transparent),linear-gradient(120deg,rgba(52,32,88,.92),rgba(20,12,40,.95));border:1px solid rgba(255,209,102,.5);cursor:pointer}
.gbq-sem .gbq-art{flex:none;width:84px}.gbq-sem .gbq-art img{width:84px;height:84px}
.gbq-sd{display:flex;flex-direction:column;gap:4px;flex:1;min-width:0}.gbq-sd>b{font:400 17px/1.15 Anton,Impact,sans-serif;letter-spacing:.02em;color:#ffe6b0;padding-right:30px}
.gbq-x{position:absolute;right:-2px;bottom:4px;padding:2px 8px;border-radius:8px;background:rgba(10,6,22,.9);border:1px solid rgba(255,209,102,.6);color:#ffe08a;font-size:12.5px;font-weight:800;white-space:nowrap}
.gbq-hero:hover,.gbq-drg:hover,.gbq-obj:hover,.gbq-sem:hover{border-color:#ffd166}
.gbq :is(.gbq-obj,.gbq-sem).q-ver .gbq-art{filter:grayscale(.85) brightness(.62)}.gbq :is(.gbq-obj,.gbq-sem).q-fin .gbq-art{filter:grayscale(.6) opacity(.5)}.gbq-drg.q-fin .gbq-bd img{filter:saturate(.4) brightness(.65)}
.gbq-cartes{position:relative;display:block;width:92px;height:92px}.gbq-cartes i{position:absolute;left:24px;top:9px;width:50px;height:70px;border-radius:7px;background:linear-gradient(160deg,#3d6ea8,#1b2c57);border:2px solid #d9b76a;transform:rotate(-13deg);box-shadow:0 5px 9px rgba(0,0,0,.5)}
.gbq-cartes i+i{transform:rotate(8deg);left:28px;background:linear-gradient(160deg,#7a4fc4,#2f1b5e);display:grid;place-items:center}.gbq-cartes i img,.gbq-obj .gbq-art .gbq-cartes img,.gbq-ov .gbq-cartes img{width:38px!important;height:38px!important;filter:none}
.gbq-vide{display:flex;align-items:center;gap:12px;margin-bottom:11px;padding:9px 14px;border-radius:13px;background:rgba(124,242,163,.1);border:1px solid rgba(124,242,163,.4)}.gbq-vide img{width:46px;height:46px;object-fit:contain}.gbq-vide b{display:block;font-size:15px;color:#c8ffdb}
.gbq-cals{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:9px}.gbq-cal{display:flex;flex-direction:column;align-items:center;gap:2px;text-align:center}.gbq-cal img{width:58px;height:58px;border-radius:50%;border:2px solid var(--rc);object-fit:cover}.gbq-cal b{font-size:12.5px}.gbq-cal small{color:#ffe08a}
.gbq-err{margin:6px 0;padding:8px 11px;border-radius:9px;background:rgba(255,90,95,.18);border:1px solid rgba(255,90,95,.55);color:#ffd6d8;font-size:12.5px}
/* fiche d'achat et réception */
.gbq-ov{position:fixed;inset:0;z-index:30;display:grid;place-items:center;padding:12px;background:rgba(6,3,14,.76);pointer-events:auto;color:#f4eeff;animation:gbqf .16s both}
.gbq-fiche{display:grid;grid-template-columns:230px minmax(0,1fr);width:min(620px,100%);max-height:100%;border-radius:16px;overflow:hidden;background:linear-gradient(165deg,#2c1c52,#120b24);border:1px solid rgba(255,209,102,.55);box-shadow:0 24px 70px rgba(0,0,0,.7)}
.gbq-fi{position:relative;display:grid;place-items:center;min-height:260px;background:radial-gradient(circle at 50% 50%,color-mix(in srgb,var(--rc) 38%,transparent),transparent 68%),#160d2c}.gbq-fi img{width:160px;height:160px;object-fit:contain}.gbq-fi img[src*="shop/"],.gbq-ri>img[src*="shop/"]{-webkit-mask:radial-gradient(circle,#000 56%,transparent 72%);mask:radial-gradient(circle,#000 56%,transparent 72%)}.gbq-fi .gbq-ill{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 20%}
.gbq-fi .gbq-x{right:16px;bottom:16px;font-size:17px}.gbq-fi .gbq-cartes,.gbq-ri .gbq-cartes{transform:scale(1.4)}
.gbq-ft{display:flex;flex-direction:column;gap:9px;padding:18px;min-width:0;overflow:auto}.gbq-ft h3{font-size:23px}.gbq-ft p{margin:0;font-size:13.5px;line-height:1.45;color:#ddd3f3}.gbq-ft .gbq-res b{color:#a8f7c4}
.gbq-av .gbq-ecl{height:24px}.gbq-av .gbq-ecl b{font-size:12.5px;line-height:22px}
.gbq-ft .gbq-sol{margin-top:auto;padding-top:9px;border-top:1px solid rgba(255,255,255,.14);color:#fff}.gbq-ft .gbq-sol:empty{display:none}.gbq-sol .mq{color:#ff9ea2}.gbq-ft .gbq-err{color:#ffd6d8}
.gbq-fb{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}.gbq-ov .btn{min-height:42px;font-size:14px;padding:8px 15px;margin:0;width:auto}
.gbq-recu{display:flex;flex-direction:column;align-items:center;gap:9px;width:min(400px,100%);max-height:100%;overflow:hidden;padding:20px;border-radius:18px;text-align:center;background:radial-gradient(90% 60% at 50% 22%,rgba(255,196,110,.28),transparent),linear-gradient(165deg,#2c1c52,#120b24);border:1px solid rgba(255,209,102,.6);box-shadow:0 24px 70px rgba(0,0,0,.7)}
.gbq-recu h3{font-size:25px;color:#fff}.gbq-recu p{margin:0;font-size:13.5px;color:#ddd3f3}.gbq-recu .gbq-av{width:100%;max-width:280px}.gbq-recu .gbq-fb{justify-content:center;margin-top:5px}.gbq-recu small{font-size:13px}
.gbq-ri{position:relative;display:grid;place-items:center;width:150px;height:140px}.gbq-ri>img,.gbq-ri>.gbq-cartes{position:relative;width:128px;height:128px;object-fit:contain;animation:gbqp .5s cubic-bezier(.2,1.5,.4,1) both}.gbq-ri>.gbq-cartes{width:92px;height:92px;animation:none}.gbq-ri.q-drg>img{border-radius:50%;border:3px solid #ffd166;object-fit:cover}
.gbq-ray{position:absolute;width:300px;height:300px;border-radius:50%;background:repeating-conic-gradient(rgba(255,215,130,.26) 0 9deg,transparent 9deg 24deg);-webkit-mask:radial-gradient(circle,#000 18%,transparent 66%);mask:radial-gradient(circle,#000 18%,transparent 66%);animation:gbqr 26s linear infinite}
.gbq-ecl i.q-monte{animation:gbqm .8s .25s cubic-bezier(.3,.8,.3,1) both}
@keyframes gbqf{from{opacity:0}}@keyframes gbqp{from{opacity:0;transform:scale(.4)}}@keyframes gbqr{to{transform:rotate(1turn)}}@keyframes gbqm{from{width:var(--a)}}
@media(prefers-reduced-motion:reduce){.gbq-ov,.gbq-ov *{animation:none!important}}
/* téléphone couché : colonne étroite, fiches en ligne */
html.short .gld-panel.gbq{grid-template-columns:128px minmax(0,1fr);gap:9px;height:100%;padding:7px;border-radius:13px}
html.short .gbq-side{gap:5px}html.short .gbq-solde{padding:4px 7px;gap:6px;border-radius:10px}html.short .gbq-solde .gbq-tok{width:28px;height:28px}html.short .gbq-solde b{font-size:18px}html.short .gbq-solde small{display:none}
html.short .gbq-nav{gap:2px}html.short .gbq-nav button{min-height:32px;padding:2px 6px;gap:6px;font-size:12.5px}html.short .gbq-nav button img{width:21px;height:21px}
html.short .gbq-pc{display:none}html.short .gbq-tel{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr);gap:8px;margin-top:10px}
html.short .gbq-main{display:flex;flex-direction:column;container-type:size}html.short .gbq-side{container-type:size}@container (max-height:205px){html.short .gbq-solde{display:none}}html.short .gbq-tel{order:9}html.short .gbq-main>*{flex:none}
html.short .gbq-tel .gbq-gain{flex-direction:row;flex-wrap:wrap}html.short .gbq-tel .gbq-gain>b{width:100%}html.short .gbq-tel .gbq-lien{width:auto;flex:1 1 30%;min-width:96px}html.short .gbq-tel .gbq-lien span{display:block}html.short .gbq-tel .gbq-lien small{display:block}
html.short .gbq-une{grid-template-columns:minmax(0,42%) minmax(0,1fr);gap:9px;min-height:0;align-items:start}
html.short .gbq-hero{min-height:0;height:224px;height:clamp(182px,100cqh,300px);position:sticky;top:0}html.short .gbq-hero .gbq-ill{object-position:50% 12%}
html.short .gbq-ht{gap:4px;padding:34px 9px 8px}html.short .gbq-ht h3{font-size:21px;line-height:1}html.short .gbq-ht>.gbq-bas{margin:0}html.short .gbq-hl{left:9px;padding:5px 8px;font-size:11.5px}html.short .gbq-ht>.gbq-dem{font-size:11.5px}
html.short .gbq-tt{margin:9px 0 6px}html.short .gbq-tt h4{font-size:15px}
html.short .gbq-sems{grid-template-columns:minmax(0,1fr);grid-template-rows:none;gap:7px}html.short .gbq-drg.q-sem .gbq-bd{min-height:104px}
html.short .gbq-prix{min-height:33px;font-size:14px;padding:3px 11px 3px 7px}
html.short .gbq-gr{gap:8px}html.short .gbq-gr.q-d{grid-template-columns:repeat(2,minmax(0,1fr))}html.short .gbq-gr.q-o{grid-template-columns:repeat(3,minmax(0,1fr))}html.short .gbq-gr.q-s{grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}
html.short .gbq-obj{padding:8px}html.short .gbq-obj .gbq-art{height:62px}html.short .gbq-obj .gbq-art img{width:62px;height:62px}html.short .gbq-obj .gbq-cartes{transform:scale(.68)}html.short .gbq-obj>b{font-size:13px}
html.short .gbq-sem{min-height:0;padding:8px;gap:8px}html.short .gbq-sem .gbq-art{width:62px}html.short .gbq-sem .gbq-art img{width:62px;height:62px}html.short .gbq-sd>b{font-size:15px}
html.short .gbq-ov{padding:8px}html.short .gbq-fiche{grid-template-columns:190px minmax(0,1fr);width:min(600px,100%)}html.short .gbq-fi{min-height:0}html.short .gbq-fi img:not(.gbq-ill){width:120px;height:120px}html.short .gbq-ft{padding:12px;gap:7px}html.short .gbq-ft h3{font-size:20px}html.short .gbq-ft p{font-size:13px}
html.short .gbq-recu{padding:11px;gap:5px}html.short .gbq-ri{width:120px;height:104px}html.short .gbq-ri>img{width:98px;height:98px}html.short .gbq-ri>.gbq-cartes{transform:none}
html.short .gbq-sems .gbq-ruban{display:none}html.short .gbq-drg.q-sem{padding-right:9px;column-gap:9px}html.short .gbq-bas{flex-wrap:wrap}html.short .gbq-hero .gbq-bas{flex-wrap:nowrap}
@media(max-width:720px){html.short .gbq-drg.q-sem{grid-template-columns:minmax(0,.8fr) minmax(0,1fr)}html.short .gbq-drg.q-sem .gbq-bas{gap:4px}html.short .gbq-drg.q-sem .gbq-prix{padding:3px 7px 3px 4px}html.short .gbq-drg.q-sem .gbq-prix.q-fin{white-space:nowrap;font-size:12px}html.short .gld-panel.gbq{grid-template-columns:116px minmax(0,1fr)}html.short .gbq-hero .gbq-hl{display:none}}
html.short .gbq-ht small{white-space:nowrap}@media(max-width:720px){html.short .gbq-ht .gbq-cls{display:none}html.short .gbq-nav button{gap:4px;padding:2px 4px}html.short .gbq-nav u{min-width:17px;padding:0 3px}}
.gbq h3,.gbq h4,.gbq-ov h3,.gbq-solde b,.gbq-dt b,.gbq-sd>b{font-weight:400!important}.gbq .gbq-ht h3{color:#fff}
.gbq .gbq-lien span{min-width:0}.gbq .gbq-lien small,.gbq .gbq-lien{white-space:normal}html.short .gbq-tel>*{min-width:0}html.short .gbq-tel .gbq-lien{min-width:0;padding:2px 7px;gap:6px}
html.short .gbq-sd>small{padding-right:30px}@media(max-width:720px){html.short .gbq-tel .gbq-lien img{display:none}}
`;

  function tic() {
    if (!EV) return;
    const p = document.querySelector('.gbq'); if (!p) { if (st.fiche || st.recu) { st.fiche = null; st.recu = null; st.err = '' } return }
    let passe = 0;
    p.querySelectorAll('.gbq-cd').forEach(e => { const r = +e.dataset.fin - Date.now(); if (r <= 0) passe = 1; const t = duree(r); if (e.textContent !== t) e.textContent = t });
    if (passe) { const a = guildM().bq || {}, t = maintenant(); if (t.j > a.j || t.s > a.s) _('render')() }
  }
  function init(ev) {
    EV = ev;
    if (!document.getElementById('gbq-css')) { const s = document.createElement('style'); s.id = 'gbq-css'; s.textContent = CSS; document.head.appendChild(s) }
    setInterval(() => { try { tic() } catch (e) { } }, 2000);
    addEventListener('click', e => { if (st.recu && e.target.closest && e.target.closest('.gbq-ov [data-go]')) st.recu = null }, true);
    addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !(st.fiche || st.recu) || !document.querySelector('.gbq-ov')) return;
      e.stopPropagation(); if (st.recu) st.recu = null; else st.fiche = null; st.err = ''; _('render')();
    }, true);
  }
  window.GuildeBoutique = { init, vue, x, pret, ART, _etat: () => st, _jour: dragonsJour, _semaine: dragonSemaine, _pool: pool, _offres: () => offres(bq()), _temps: () => ({ jourDe: jourDe(new Date()), semDe: semDe(jourDe(new Date())) }) };
})();
