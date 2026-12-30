/* Statistiques locales des attaques classées, par format et par sauvegarde.
   Le bilan voyage avec le ticket en attente jusqu'à validation par le serveur. */
(function () {
  'use strict';
  const combats = new WeakMap();
  const formatOK = f => f === 3 || f === 5;
  const classe = g => g && g.mode === 'rank' && g.cl && !g.cl.local && g.cl.ticket && formatOK(g.cl.f);
  const montant = n => Number.isFinite(n) && n > 0 ? n : 0;
  function mesurer(g, source, cible, n, cle, camp) {
    if (!classe(g) || !source || source.team !== 0 || !cible || cible.team !== camp || !montant(n)) return;
    let m = combats.get(g);
    if (!m) combats.set(g, m = new Map());
    if (!m.has(source)) m.set(source, { degats: 0, soins: 0 });
    m.get(source)[cle] += n;
  }
  function depart(ticket, f, ids) {
    if (!ticket || !formatOK(f)) return null;
    return { ticket, f, victoire: false, dragons: [...new Set(ids.filter(Boolean))].slice(0, f)
      .map(id => ({ id, degats: 0, soins: 0 })) };
  }
  function bilan(g, victoire) {
    if (!classe(g)) return null;
    const equipe = g.units.filter(u => u.team === 0 && u.tpl);
    const b = depart(g.cl.ticket, g.cl.f, equipe.map(u => u.tpl.id));
    b.victoire = !!victoire;
    const m = combats.get(g);
    if (m) for (const u of new Set(equipe)) {
      const d = b.dragons.find(x => x.id === u.tpl.id), valeurs = m.get(u);
      if (d && valeurs) { d.degats += valeurs.degats; d.soins += valeurs.soins }
    }
    return b;
  }
  function valider(c, b) {
    if (!b || !b.ticket || !formatOK(b.f) || !Array.isArray(b.dragons) || !b.dragons.length) return;
    // Un seul ticket peut être en attente. Un ancien accusé ne doit pas modifier une autre sauvegarde.
    if (!c.enc || c.enc.t !== b.ticket || c.enc.v == null || !!c.enc.v !== b.victoire) return;
    const stats = c.statsDragons || (c.statsDragons = {});
    const s = stats[b.f] || (stats[b.f] = { combats: 0, dragons: [] });
    if (s.dernier === b.ticket) return;
    s.dernier = b.ticket;
    s.combats++;
    const vus = new Set();
    for (const x of b.dragons) {
      if (!x || !x.id || vus.has(x.id)) continue;
      vus.add(x.id);
      let d = s.dragons.find(r => r.id === x.id);
      if (!d) s.dragons.push(d = { id: x.id, selections: 0, victoires: 0, degats: 0, soins: 0 });
      d.selections++;
      if (b.victoire) d.victoires++;
      d.degats += montant(x.degats);
      d.soins += montant(x.soins);
    }
  }
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const nb = n => Math.round(n).toLocaleString('fr-FR');
  const taux = (n, total) => nb(n * 100 / total) + ' %';
  function vue(c, f, B) {
    const s = c.statsDragons && c.statsDragons[f];
    const titre = `<h3 class="clh3">Mes dragons · ${f} contre ${f}</h3>`;
    if (!s || !s.combats) return titre + '<p class="sub">Tes statistiques apparaîtront ici après ta première attaque classée validée dans ce format.</p>';
    const lignes = s.dragons.slice().sort((a,b) => b.selections - a.selections || b.victoires - a.victoires);
    return titre + `<p class="sub">Totaux sur ${nb(s.combats)} attaque${s.combats > 1 ? 's classées validées' : ' classée validée'} depuis le début du suivi sur cette sauvegarde. Les victoires sont rapportées aux sélections du dragon.</p>
      <div class="cladv">${lignes.map(d => {
        const dragon = B.byId(d.id);
        return `<article class="clcarte"><div class="clqui">${dragon ? '<span class="clm">' + B.pic(dragon) + '</span>' : ''}<b>${esc(dragon ? dragon.name : d.id)}</b></div>
          <div>Sélections · <b>${nb(d.selections)}</b> (${taux(d.selections,s.combats)})</div>
          <div>Victoires · <b class="up">${nb(d.victoires)}</b> (${taux(d.victoires,d.selections)})</div>
          <div>Dégâts infligés · <b>${nb(d.degats)}</b></div>
          <div>Soins effectifs · <b>${nb(d.soins)}</b></div></article>`;
      }).join('')}</div>`;
  }
  function revanche(x, i, indisponible, f, B) {
    if (!x.ticket || !x.victoire_adverse) return '';
    if (!x.revanche || !x.cible) return x.motif ? `<br><small>${esc(x.motif)}</small>` : '';
    const a = x.cible;
    const noms = (a.equipe || []).map(u => B.byId(u.id)?.name || u.id).map(esc);
    return `<details style="margin-top:5px;overflow-wrap:anywhere">
      <summary style="cursor:pointer;color:var(--gold)">Revanche</summary>
      <small>${esc(a.pseudo)} · ${f} contre ${f}<br>${noms.join(', ')}<br>
      Victoire +${nb(a.gain)} · Défaite −${nb(a.perte)}<br>
      Utilise une attaque avec ton équipe actuelle. Un abandon compte comme une défaite.</small><br>
      <button class="btn clmini" data-cl="rev:${i}"${indisponible ? ' disabled' : ''}>Combattre</button>
    </details>`;
  }
  window.AreneStats = {
    degats: (g, a, b, n) => mesurer(g, a, b, n, 'degats', 1),
    soins: (g, a, b, n) => mesurer(g, a, b, n, 'soins', 0),
    depart, bilan, valider, vue, revanche
  };
})();
