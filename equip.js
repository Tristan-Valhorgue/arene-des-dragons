/* Arène des Dragons — écran « Équipement » (un dragon + ses 6 emplacements, à côté de l'inventaire).
   Fichier séparé : le jeu marche sans lui (chaque accroche de index.html est gardée par window.Equip).
   Aucune règle ne change : les statistiques, bonus de série, coûts et la sauvegarde sont ceux du jeu.
   Ce fichier ne fait que déplacer des pièces (champ « on » d'une pièce = identifiant du dragon qui la porte)
   et réutilise les commandes du jeu pour améliorer (gup), assimiler (gfu) et recycler (grec).
   Commandes ajoutées (attribut data-x) :
     eqo:<dragon>  ouvrir l'écran          eqd:<dragon>  changer de dragon      eqk:<n>   filtrer un emplacement (-1 = tous)
     eqs:<pièce>   choisir une pièce       eqx           fermer la comparaison  eqlib     « libres seulement »
     eqp:<pièce>:<dragon>  équiper / prendre (échange)   eqoff:<pièce>  retirer
     eqbest:<dragon>  équiper le meilleur (pièces libres seulement)          eqnone:<dragon>  tout retirer */
(function () {
  'use strict';
  let J = null;                         // () => objet neuf avec les variables du jeu (voir patch_equip.py)
  const NB = 6;
  const st = () => {                    // état de l'écran, rangé dans S (jamais sauvegardé)
    const S = J().S;
    if (!S.eq) S.eq = { id: null, k: -1, sel: null, t: -1, r: -1, libre: false, tri: 'gain', msg: null, sc: 0 };
    return S.eq;
  };
  const piece = i => J().SV.gear.find(q => q.i === +i);
  const nomD = id => { const c = J().byId(id); return c ? c.name : id };
  const surD = (id, k) => J().SV.gear.find(q => q.on === id && q.s === k);   // pièce portée par id à l'emplacement k
  const plein = id => J().gearOf(id).length;
  const mesDragons = () => {
    const g = J(), own = Object.keys(g.SV.owned), team = g.SV.team.filter(id => g.SV.owned[id]);
    return team.concat(own.filter(id => !team.includes(id)).sort((a, b) => g.pOwn(b) - g.pOwn(a)));
  };

  /* Essai sans rien changer : applique des changements de porteur, calcule, puis remet tout comme avant. */
  function essai(chg, fn) {
    const old = chg.map(c => c[0].on);
    try { chg.forEach(c => { c[0].on = c[1] }); return fn() }
    finally { chg.forEach((c, i) => { c[0].on = old[i] }) }
  }
  /* Changements pour mettre la pièce p sur le dragon d : l'ancienne pièce de d à cet emplacement part chez
     l'ancien porteur de p (échange) ou devient libre. */
  const chgPour = (p, d) => { const cur = surD(d, p.s); return cur && cur !== p ? [[p, d], [cur, p.on]] : [[p, d]] };
  function stats(id) {
    const g = J(), c = g.byId(id), o = g.SV.owned[id] || { l: 1, s: 0 }, m = g.statMul(c, o.l, o.s), b = g.gearB(id);
    return { pv: c.hp * m * (1 + b.hp / 100), atq: c.atk * m * (1 + b.atk / 100), def: c.def + b.def, vit: c.spd + b.spd, pu: g.pOwn(id), b, n: g.gsets(id) };
  }
  const gain = (p, d) => p.on === d ? 0 : essai(chgPour(p, d), () => J().pOwn(d)) - J().pOwn(d);

  /* ---------- actions ---------- */
  function equiper(p, d) {
    const g = J(), cur = surD(d, p.s), de = p.on;
    if (de === d) return;
    const avantAutre = de ? g.pOwn(de) : 0;
    chgPour(p, d).forEach(c => { c[0].on = c[1] });
    const slot = g.GS[p.s][0];
    if (!de) st().msg = `${g.byId(d).name} porte maintenant ${g.gname(p)}${cur ? ' ; ' + g.gname(cur) + ' retourne dans l’inventaire' : ''}.`;
    else st().msg = `${g.gname(p)} passe ${window.deNom ? deNom(nomD(de)) : 'de ' + nomD(de)} à ${nomD(d)}. ` + (cur ? `${nomD(de)} reçoit en échange ${g.gname(cur)}.` : `${nomD(de)} n’a plus rien à l’emplacement ${slot} (puissance ${avantAutre} → ${g.pOwn(de)}).`);
  }
  /* Règle de « Équiper le meilleur » : pour chaque emplacement, garder la pièce actuelle ou prendre la pièce
     LIBRE qui fait le plus monter la Puissance du dragon (bonus de série compris). On refait le tour tant
     qu'un changement améliore encore (pour réunir une série), au plus 4 tours. Jamais une pièce d'un autre. */
  function meilleur(d) {
    const g = J(); let n = 0;
    for (let tour = 0; tour < 4; tour++) {
      let chg = false;
      for (let k = 0; k < g.GS.length; k++) {
        const cur = surD(d, k); let best = cur, bp = g.pOwn(d);
        g.SV.gear.filter(q => q.s === k && !q.on).forEach(q => {
          const v = essai(cur ? [[q, d], [cur, null]] : [[q, d]], () => g.pOwn(d));
          if (v > bp) { bp = v; best = q }
        });
        if (best !== cur) { if (cur) cur.on = null; best.on = d; chg = true; n++ }
      }
      if (!chg) break;
    }
    return n;
  }

  function x(c, a, b) {
    if (!J || !c || c.slice(0, 2) !== 'eq') return false;
    const g = J(), E = st();
    if (c === 'eqo') { E.id = a; E.sel = null; E.msg = null; E.sc = 0; g.leave('equip'); return true }
    if (g.S.screen !== 'equip') return false;
    E.msg = null;
    if (c === 'eqd') { if (g.SV.owned[a]) { E.id = a; E.sc = 0 } }
    else if (c === 'eqk') { const k = +a; E.k = E.k === k ? -1 : k; E.sc = 0; const cur = k >= 0 && E.k === k ? surD(E.id, k) : null; E.sel = cur ? cur.i : null }
    else if (c === 'eqs') { E.sel = E.sel === +a ? null : +a }
    else if (c === 'eqx') { E.sel = null }
    else if (c === 'eqlib') { E.libre = !E.libre; E.sc = 0 }
    else if (c === 'eqp') { const p = piece(a); if (p && g.SV.owned[b]) { equiper(p, b); E.sel = null; g.sfx('swipe'); g.save() } }
    else if (c === 'eqoff') { const p = piece(a); if (p && p.on) { E.msg = `${g.gname(p)} retourne dans l’inventaire.`; p.on = null; E.sel = null; g.save() } }
    else if (c === 'eqbest') { const n = meilleur(a); E.msg = n ? `${n} changement${n > 1 ? 's' : ''} : puissance ${window.deNom ? deNom(nomD(a)) : 'de ' + nomD(a)} ${g.pOwn(a)}.` : 'Rien de mieux dans les modules libres.'; if (n) { g.sfx('buff'); g.save() } }
    else if (c === 'eqnone') { const l = g.gearOf(a); l.forEach(q => { q.on = null }); E.msg = l.length ? `${l.length} module${l.length > 1 ? 's' : ''} retourné${l.length > 1 ? 's' : ''} dans l’inventaire.` : null; E.sel = null; if (l.length) g.save() }
    else return false;
    g.render();
    return true;
  }
  function filtre(e) {
    const t = e.target; if (!J || !t || !t.dataset || !t.dataset.eqf) return;
    const E = st(), k = t.dataset.eqf;
    if (k === 'tri') E.tri = t.value; else E[k] = +t.value;
    E.sc = 0; J().render();
  }

  /* ---------- affichage ---------- */
  const ico = (p, cls = '') => `<span class="gic r${p.r} eq-ic ${cls}">${J().GI[p.s]}${p.l ? `<i>+${p.l}</i>` : ''}</span>`;
  const icoVide = k => `<span class="gic eq-ic eq-vide">${J().GI[k]}</span>`;
  const ent = n => Math.round(n).toLocaleString('fr-FR');
  const ecart = (v, dec) => { const r = dec ? Math.round(v * 10) / 10 : Math.round(v); return r > 0 ? `<b class="eq-up">+${r}</b>` : r < 0 ? `<b class="eq-dn">−${-r}</b>` : '<b class="eq-eq">=</b>' };
  const princ = p => { const g = J(); return g.fmt(g.GS[p.s][1], g.gval(p)) };
  const sec = p => { const g = J(); return g.SETS[p.t] ? g.fmt(g.SETS[p.t][1], g.gsec(p)) : '' };
  const serie = p => { const g = J(); return g.SETS[p.t] ? g.setN(p.t) : '' };
  function setsH(id) {
    const g = J(), n = g.gsets(id), ks = Object.keys(n).sort((a, b) => n[b] - n[a]);
    if (!ks.length) return '<span class="gset">Trois modules d’une même série donnent un bonus.</span>';
    return ks.map(t => `<span class="gset${n[t] >= 3 ? ' on' : ''}">${g.setN(t)} ${Math.min(3, n[t])}/3${n[t] >= 3 ? ' · ' + Object.entries(g.SETS[t][2]).map(([k, v]) => g.fmt(k, v)).join(', ') : ''}</span>`).join('');
  }

  /* bonus du rang d'équipement (rangs.js), déjà compris dans les totaux : une ligne pour le dire */
  function rangL(id) {
    if (!window.Rangs) return '';
    const g = J(), d = g.SV.rg && g.SV.rg.d && g.SV.rg.d[id], r = d ? d.r | 0 : 0; if (!r) return '';
    const b = Rangs.bonus(id), t = [['atk', '% ATQ'], ['hp', '% PV'], ['def', ' DÉF'], ['spd', ' VIT']].filter(([k]) => b[k]).map(([k, u]) => '+' + String(b[k]).replace('.', ',') + u).join(' · ');
    return `<p class="eq-rg">Rang d’équipement ${r}/9 (compris dans les totaux) : ${t}</p>`;
  }
  function panneauDragon(id) {
    const g = J(), E = st(), c = g.byId(id), o = g.SV.owned[id], s = stats(id), lst = mesDragons();
    const strip = lst.map(d => `<button class="eq-pp${d === id ? ' on' : ''}" data-x="eqd:${d}" aria-label="${nomD(d)}, ${plein(d)} modules sur ${NB}">${g.pic(g.byId(d))}<i>${plein(d)}/${NB}</i></button>`).join('');
    const slots = g.GS.map((sl, k) => {
      const p = surD(id, k), on = E.k === k ? ' on' : '';
      return p ? `<button class="eq-sl r${p.r}${on}" data-x="eqk:${k}" aria-label="${sl[0]} : ${g.gname(p)}">${ico(p)}<span><em>${sl[0]}</em><b>${princ(p)}</b><small>${serie(p) || g.GN[p.r]}</small></span></button>`
        : `<button class="eq-sl vide${on}" data-x="eqk:${k}" aria-label="${sl[0]} : vide">${icoVide(k)}<span><em>${sl[0]}</em><b>vide</b><small>${g.SV.gear.filter(q => q.s === k && !q.on).length} libre(s)</small></span></button>`;
    }).join('');
    const bb = s.b, bon = (k, pc) => bb[k] ? `<i>+${bb[k]}${pc ? '%' : ''}</i>` : '';
    return `<section class="eq-dr">
 <div class="eq-strip" role="toolbar" aria-label="Choisir un dragon">${strip}</div>
 <div class="eq-nm"><span><b>${c.name}</b><small>Niv. ${o.l}${o.s ? ' · ' + '★'.repeat(o.s) : ''} · Puissance <b>${ent(s.pu)}</b></small></span><button class="btn ghost" data-view="${id}">Fiche</button></div>
 <div class="eq-slots">${slots}</div>
 <div class="eq-tot"><span><em>PV</em>${ent(s.pv)}${bon('hp', 1)}</span><span><em>ATQ</em>${ent(s.atq)}${bon('atk', 1)}</span><span><em>DÉF</em>${ent(s.def)}${bon('def')}</span><span><em>VIT</em>${ent(s.vit)}${bon('spd')}</span></div>
 ${rangL(id)}<p class="gsets">${setsH(id)}</p>
 <div class="eq-acts"><button class="btn" data-x="eqbest:${id}">Équiper le meilleur</button><button class="btn ghost" data-x="eqnone:${id}"${plein(id) ? '' : ' disabled'}>Tout retirer</button></div>
 <p class="eq-regle"><b>Équiper le meilleur</b> : pour chaque emplacement, le module <b>libre</b> qui fait le plus monter la Puissance (séries comprises). Il ne prend jamais un module à un autre dragon.</p>
</section>`;
  }

  function listeH(id) {
    const g = J(), E = st();
    let l = g.SV.gear.filter(p => (E.k < 0 || p.s === E.k) && (E.t < 0 || p.t === E.t) && (E.r < 0 || p.r === E.r) && (!E.libre || !p.on || p.on === id));
    const gn = new Map(l.map(p => [p, gain(p, id)]));
    const rar = (a, b) => b.r - a.r || b.l - a.l, niv = (a, b) => b.l - a.l || b.r - a.r;
    l.sort(E.tri === 'rar' ? rar : E.tri === 'niv' ? niv : (a, b) => (b.on === id) - (a.on === id) || gn.get(b) - gn.get(a) || rar(a, b));
    const opt = (v, t, cur) => `<option value="${v}"${cur === v ? ' selected' : ''}>${t}</option>`;
    const chips = `<button class="eq-fk${E.k < 0 ? ' on' : ''}" data-x="eqk:-1">Tout</button>` + g.GS.map((sl, k) => `<button class="eq-fk${E.k === k ? ' on' : ''}" data-x="eqk:${k}" aria-label="${sl[0]}" title="${sl[0]}">${g.GI[k]}</button>`).join('');
    const sels = `<select class="eq-sel" data-eqf="t" aria-label="Série">${opt(-1, 'Séries', E.t)}${g.SETS.map((x, i) => opt(i, 'Série ' + g.setN(i), E.t)).join('')}</select>
<select class="eq-sel" data-eqf="r" aria-label="Rareté">${opt(-1, 'Raretés', E.r)}${g.GN.map((x, i) => opt(i, x[0].toUpperCase() + x.slice(1), E.r)).join('')}</select>
<select class="eq-sel" data-eqf="tri" aria-label="Trier">${opt('gain', 'Tri : gain', E.tri)}${opt('rar', 'Tri : rareté', E.tri)}${opt('niv', 'Tri : niveau', E.tri)}</select>
<button class="eq-lib${E.libre ? ' on' : ''}" data-x="eqlib" aria-pressed="${E.libre}">Libres</button>`;
    const rows = l.map(p => {
      const gv = gn.get(p), mine = p.on === id, w = p.on && !mine ? g.byId(p.on) : null;
      return `<button class="eq-it r${p.r}${E.sel === p.i ? ' on' : ''}${mine ? ' mine' : ''}" data-x="eqs:${p.i}">${ico(p)}
<span class="eq-tx"><b>${g.GS[p.s][0]}${serie(p) ? ' · ' + serie(p) : ''}</b><small>${g.GN[p.r]}${p.l ? ' +' + p.l : ''} · ${princ(p)}${sec(p) ? ' · ' + sec(p) : ''}</small></span>
<span class="eq-g">${mine ? '<small>porté</small>' : ecart(gv)}</span>
${mine ? `<span class="eq-who moi">${g.pic(g.byId(id))}</span>` : w ? `<span class="eq-who" title="Porté par ${w.name}">${g.pic(w)}</span>` : '<span class="eq-who libre">libre</span>'}</button>`;
    }).join('');
    const vide = g.SV.gear.length ? 'Aucun module avec ces filtres.' : 'Aucun module pour l’instant. Les modules se gagnent au Donjon, à la Caverne, en Expédition, aux épreuves ou à la forge.';
    return `<section class="eq-inv">
 ${E.msg ? `<p class="toast eq-msg">${E.msg}</p>` : ''}
 <div class="eq-f1">${chips}</div><div class="eq-f2">${sels}</div>
 <p class="eq-cnt">${l.length} module${l.length > 1 ? 's' : ''} · <span>${E.tri === 'gain' ? 'écart de Puissance pour ' + nomD(id) : 'portrait = dragon qui la porte'}</span></p>
 <div class="eq-list">${rows || `<p class="sub">${vide}</p>`}</div>
</section>`;
  }

  function detailH(id) {
    const g = J(), E = st(), p = E.sel != null ? piece(E.sel) : null;
    if (!p) return `<section class="eq-det eq-none"><p class="sub">Touche un module pour le comparer avec celui déjà porté par ${nomD(id)}.</p></section>`;
    const mine = p.on === id, cur = surD(id, p.s), w = p.on && !mine ? p.on : null, slot = g.GS[p.s][0];
    let h = `<div class="eq-dh">${ico(p, 'xl')}<div><b>${g.gname(p)}</b><small>${g.gtxt(p)}</small><small>${mine ? `Porté par ${nomD(id)}` : w ? `Porté par ${nomD(w)}` : 'Libre'}</small></div><button class="eq-xx" data-x="eqx" aria-label="Fermer">×</button></div>`;
    if (!mine) {
      const a = stats(id), b = essai(chgPour(p, id), () => stats(id));
      const rows = [['PV', a.pv, b.pv], ['ATQ', a.atq, b.atq], ['DÉF', a.def, b.def, 1], ['VIT', a.vit, b.vit, 1], ['Puissance', a.pu, b.pu]];
      h += `<p class="eq-ct">${nomD(id)} · ${slot} : ${cur ? `remplace <b>${g.gname(cur)}</b>` : 'emplacement vide'}</p>
<table class="eq-cmp"><tbody>${rows.map(([n, x, y, dec]) => `<tr${n === 'Puissance' ? ' class="pu"' : ''}><th>${n}</th><td>${dec ? Math.round(x * 10) / 10 : ent(x)}</td><td>→</td><td>${dec ? Math.round(y * 10) / 10 : ent(y)}</td><td>${ecart(y - x, dec)}</td></tr>`).join('')}</tbody></table>`;
      const ch = [];
      new Set(Object.keys(a.n).concat(Object.keys(b.n))).forEach(t => {
        const av = (a.n[t] || 0) >= 3, ap = (b.n[t] || 0) >= 3, bon = Object.entries(g.SETS[t][2]).map(([k, v]) => g.fmt(k, v)).join(', ');
        if (!av && ap) ch.push(`<span class="eq-up">Série ${g.setN(t)} activée : ${bon}</span>`);
        if (av && !ap) ch.push(`<span class="eq-dn">Série ${g.setN(t)} perdue : ${bon}</span>`);
      });
      if (ch.length) h += `<p class="eq-ch">${ch.join('')}</p>`;
      h += '<div class="eq-pied">';
      if (w) {
        const pw = g.pOwn(w), pw2 = essai(chgPour(p, id), () => g.pOwn(w));
        h += `<p class="eq-warn">${cur ? `${nomD(w)} recevra en échange <b>${g.gname(cur)}</b>` : `${nomD(w)} n’aura plus rien à l’emplacement ${slot}`} (puissance ${ent(pw)} → ${ent(pw2)}).</p>`;
      }
      h += `<button class="btn big eq-go" data-x="eqp:${p.i}:${id}">${w ? `Prendre à ${nomD(w)}` : 'Équiper'}</button></div>`;
    } else {
      h += `<button class="btn ghost eq-go" data-x="eqoff:${p.i}">Retirer</button>`;
    }
    const up = g.upCost(p), fu = g.SETS[p.t] && p.r < 3, fr = g.SV.fr[p.t] || 0;
    h += `<div class="eq-more"><button class="btn" data-x="gup:${p.i}"${p.l >= 5 || g.SV.steel < up ? ' disabled' : ''}>${p.l >= 5 ? 'Niveau max' : `Améliorer · ${up} acier`}</button>`
      + (fu ? `<button class="btn" data-x="gfu:${p.i}"${fr < g.FRC[p.r] ? ' disabled' : ''}>Assimiler · ${fr}/${g.FRC[p.r]}</button>` : '')
      + (p.on ? '' : `<button class="btn ghost" data-x="grec:${p.i}">Recycler · +${g.recVal(p)} acier</button>`) + `</div>
<p class="eq-acier">${ent(g.SV.steel)} acier${p.l < 5 ? ' · améliorer : +20 % des statistiques du module' : ''}${fu ? ` · assimiler : ${g.FRC[p.r]} fragments ${g.setN(p.t)} font monter le module d’une couleur` : ''}${p.on ? ' · un module porté ne se recycle pas : retire-le d’abord' : ''}</p>`;
    return `<section class="eq-det">${h}</section>`;
  }

  function vue() {
    const g = J(), E = st(), own = g.SV.owned;
    if (!E.id || !own[E.id]) E.id = mesDragons()[0];
    if (E.sel != null && !piece(E.sel)) E.sel = null;
    const old = document.querySelector('.eq-list');               // garder la position de la liste
    E.sc = old && old.dataset.k === kList() ? old.scrollTop : 0;
    if (!E.id) return g.nav('Modules', 'dragons', 'Mes dragons') + '<p class="lead">Aucun dragon pour l’instant.</p>';
    const id = E.id, h = g.nav('Modules', 'dragons', 'Mes dragons') + `<div class="eq-wrap${E.sel != null ? ' sel' : ''}">${panneauDragon(id)}${listeH(id)}${detailH(id)}</div>`;
    plan();
    return h;
  }
  const plan = () => { if (!plan.f) plan.f = requestAnimationFrame(() => { plan.f = 0; ajuste() }) };
  const kList = () => { const E = st(); return [E.id, E.k, E.t, E.r, E.libre, E.tri].join('|') };
  /* Le jeu réduit tout l'écran sur les téléphones bas (zoom .82 de #app, .8 de la fiche) : on annule cette
     réduction pour nos éléments, afin de garder des zones tactiles d'au moins 40 px et du texte d'au moins 11 px. */
  const zoomDe = el => { let z = 1; for (let e = el.parentElement; e; e = e.parentElement) { const v = parseFloat(getComputedStyle(e).zoom); if (v && v !== 1) z *= v } return z };
  function contre(els) {
    if (!els.length) return 1;
    els.forEach(e => { e.style.zoom = '' });
    const z = zoomDe(els[0]);
    if (z < .99) els.forEach(e => { e.style.zoom = (1 / z).toFixed(4) });
    return z < .99 ? 1 : z;
  }
  function ajuste() {
    contre([...document.querySelectorAll('.eq-rep')]); contre([...document.querySelectorAll('.eq-res')]);
    const w = document.querySelector('.eq-wrap'); if (!w) return;
    const z = contre([w]), DE = document.documentElement, rot = DE.classList.contains('rot'), H = rot ? innerWidth : innerHeight;
    w.style.height = '';
    if (!matchMedia('(max-width:559px)').matches || rot) {
      const r = w.getBoundingClientRect(), haut = rot ? innerWidth - r.right : r.top;   // bord haut de l'écran, en vrais pixels
      w.style.height = Math.max(220, (H - haut - 2) / z) + 'px';
    }
    const l = w.querySelector('.eq-list'), E = st();
    if (l) { l.dataset.k = kList(); if (E.sc) l.scrollTop = E.sc }
    const p = w.querySelector('.eq-pp.on'), s = w.querySelector('.eq-strip');
    if (p && s) s.scrollLeft = Math.max(0, p.offsetLeft - s.clientWidth / 2 + p.offsetWidth / 2);
  }

  /* Sur la fiche d'un dragon : résumé + bouton vers l'écran (remplace l'ancien bloc équipement). */
  function resume(id) {
    const g = J(), n = plein(id);
    return `<div class="gear eq-res"><h3>Modules <small>${n}/${NB} · ${ent(g.SV.steel)} acier</small></h3>
<div class="eq-mini">${g.GS.map((sl, k) => { const p = surD(id, k); return p ? ico(p) : icoVide(k) }).join('')}</div>
<p class="gsets">${setsH(id)}</p><button class="btn" data-x="eqo:${id}">Gérer les modules</button></div>` + (plan(), '');
  }
  /* Sur les cartes de « Mes dragons » : 6 petites cases + n/6, qui ouvrent l'écran. */
  function repere(id) {
    const g = J(), n = plein(id);
    return `<button class="eq-rep" data-x="eqo:${id}" aria-label="Modules : ${n} emplacements remplis sur ${NB}">${g.GS.map((sl, k) => { const p = surD(id, k); return `<i class="${p ? 'r' + p.r : ''}"></i>` }).join('')}<b>${n}/${NB}</b></button>` + (plan(), '');
  }

  const CSS = `
.eq-wrap{display:grid;grid-template-columns:minmax(0,340px) minmax(0,1fr) minmax(0,360px);gap:10px;padding:6px 10px 8px;height:calc(var(--zh,100vh) - 70px);box-sizing:border-box;max-width:1500px;margin:0 auto}
.eq-wrap>section{min-height:0;overflow:auto;border-radius:14px;background:rgba(16,10,32,.72);border:1px solid var(--line);padding:8px 10px;box-sizing:border-box}
.eq-rg{margin:2px 0 4px;font-size:12px;color:#ffd166}
.eq-dr{grid-area:1/1}.eq-inv{grid-area:1/2;display:flex;flex-direction:column}.eq-det{grid-area:1/3}
.eq-wrap>.eq-det{background:rgba(22,14,44,.9)}
.eq-strip{display:flex;gap:6px;overflow-x:auto;overflow-y:hidden;padding:3px 2px 5px;scrollbar-width:thin}
.eq-pp{all:unset;position:relative;flex:none;width:44px;height:44px;border-radius:50%;cursor:pointer;opacity:.62}
.eq-pp .por{width:44px;height:44px}.eq-pp.on{opacity:1}.eq-pp.on .por{box-shadow:0 0 0 3px var(--gold)}
.eq-pp i{position:absolute;right:-4px;bottom:-3px;font:800 11px/1 Inter,sans-serif;font-style:normal;padding:2px 3px;border-radius:6px;background:#1c1238;color:#fff;border:1px solid var(--line)}
.eq-pp:focus-visible,.eq-sl:focus-visible,.eq-it:focus-visible,.eq-fk:focus-visible,.eq-lib:focus-visible,.eq-rep:focus-visible,.eq-xx:focus-visible{outline:3px solid var(--gold);outline-offset:2px}
.eq-nm{display:flex;align-items:center;gap:8px;margin:4px 0 6px}.eq-nm>span{flex:1;min-width:0;display:grid}.eq-nm>span>b{font:400 22px/1.1 Anton,Impact,sans-serif;letter-spacing:.02em}
.eq-nm small{font-size:12px;color:var(--muted)}.eq-nm small b{color:var(--gold)}.eq-nm .btn{min-height:40px;padding:6px 12px;font-size:13px;width:auto;margin:0}
.eq-slots{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.eq-sl{all:unset;box-sizing:border-box;display:flex;gap:6px;align-items:center;min-height:48px;padding:4px 6px;border-radius:10px;background:rgba(0,0,0,.3);border:2px solid var(--g,rgba(255,255,255,.14));cursor:pointer;min-width:0}
.eq-sl.r0{--g:#aab3bd}.eq-sl.r1{--g:#5b95ff}.eq-sl.r2{--g:#c77dff}.eq-sl.r3{--g:#ffd166}
.eq-sl.vide{border-style:dashed}.eq-sl.on{background:rgba(255,209,102,.18);box-shadow:0 0 0 2px var(--gold)}
.eq-sl>span{display:grid;min-width:0;line-height:1.15}.eq-sl em{font-style:normal;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted)}
.eq-sl b,.eq-sl small{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.eq-sl small{font-size:11px;color:var(--muted)}.eq-sl.vide b{color:var(--muted)}
.eq-ic{position:relative;width:36px;height:36px;border-radius:9px;padding:6px;box-sizing:border-box}.eq-ic svg{width:100%;height:100%}
.eq-ic i{position:absolute;right:-5px;bottom:-5px;font:800 11px/1 Inter,sans-serif;font-style:normal;padding:2px 3px;border-radius:6px;background:#1c1238;color:#fff}
.eq-ic.eq-vide{background:rgba(255,255,255,.08);color:rgba(255,255,255,.35)}.eq-ic.xl{width:48px;height:48px;padding:8px}
.eq-tot{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:8px 0 6px;text-align:center}
.eq-tot span{display:grid;font-weight:800;font-size:14px;padding:3px 0;border-radius:8px;background:rgba(255,255,255,.05)}
.eq-tot em{font-style:normal;font-size:11px;color:var(--muted);font-weight:600}.eq-tot i{font-style:normal;font-size:11px;color:#7cf2a3;font-weight:700}
.eq-dr .gsets{margin:4px 0 6px}
.eq-acts{display:grid;grid-template-columns:3fr 2fr;gap:6px}.eq-acts .btn{min-height:42px;padding:6px 8px;font-size:13px;margin:0}
.eq-regle{font-size:11px;line-height:1.35;color:var(--muted);margin:6px 0 0}
.eq-msg{margin:0 0 6px;font-size:12px;padding:6px 10px}
.eq-f1{display:flex;gap:4px;flex-wrap:nowrap;overflow-x:auto;padding-bottom:2px}
.eq-fk{all:unset;box-sizing:border-box;flex:none;display:grid;place-items:center;min-width:40px;height:40px;padding:0 8px;border-radius:10px;border:1px solid var(--line);background:rgba(255,255,255,.07);font-size:12px;font-weight:700;cursor:pointer}
.eq-fk svg{width:22px;height:22px}.eq-fk.on{background:var(--gold);color:#1c1238;border-color:var(--gold)}
.eq-f2{display:flex;gap:5px;margin-top:5px;align-items:stretch}
.eq-sel{flex:1;min-width:0;min-height:40px;font:600 13px Inter,sans-serif;color:var(--ink);background:#251a44;border:1px solid var(--line);border-radius:10px;padding:2px 4px}
.eq-lib{all:unset;box-sizing:border-box;flex:none;display:grid;place-items:center;min-height:40px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:rgba(255,255,255,.07);font-size:12px;font-weight:700;cursor:pointer}
.eq-lib.on{background:var(--gold);color:#1c1238}
.eq-cnt{font-size:11px;color:var(--muted);margin:5px 0 3px}
.eq-list{flex:1;min-height:0;overflow:auto;display:grid;align-content:start;gap:5px;padding-right:2px}
.eq-it{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:8px;min-height:48px;padding:4px 8px;border-radius:10px;background:rgba(0,0,0,.28);border-left:4px solid var(--g,#aab3bd);cursor:pointer;min-width:0}
.eq-it.r1{--g:#5b95ff}.eq-it.r2{--g:#c77dff}.eq-it.r3{--g:#ffd166}
.eq-it.on{background:rgba(255,209,102,.2);box-shadow:inset 0 0 0 2px var(--gold)}.eq-it.mine{background:rgba(124,242,163,.1)}
.eq-tx{flex:1;min-width:0;display:grid;line-height:1.2}.eq-tx b{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.eq-tx small{font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.eq-g{flex:none;min-width:36px;text-align:right;font-size:13px}.eq-g small{font-size:11px;color:#7cf2a3;font-weight:700}
.eq-up{color:#7cf2a3}.eq-dn{color:#ff8b9a}.eq-eq{color:var(--muted)}
.eq-who{flex:none;width:32px;height:32px;display:grid;place-items:center}.eq-who .por{width:32px;height:32px}
.eq-who.libre{font-size:11px;color:var(--muted);width:32px}.eq-who.moi .por{box-shadow:0 0 0 2px #7cf2a3}
.eq-dh{display:flex;gap:10px;align-items:flex-start}.eq-dh>div{flex:1;min-width:0;display:grid;line-height:1.25}
.eq-dh b{font-size:14px}.eq-dh small{font-size:12px;color:var(--muted)}
.eq-xx{all:unset;flex:none;display:grid;place-items:center;width:40px;height:40px;border-radius:10px;font-size:24px;cursor:pointer;background:rgba(255,255,255,.08)}
.eq-ct{font-size:12px;margin:6px 0 2px;color:var(--muted)}.eq-ct b{color:var(--ink)}
.eq-cmp{width:100%;border-collapse:collapse;font-size:13px}.eq-cmp th{text-align:left;font-weight:600;color:var(--muted);padding:1px 0}
.eq-cmp td{text-align:right;padding:1px 3px;font-variant-numeric:tabular-nums}.eq-cmp td:nth-child(3){color:var(--muted);text-align:center}
.eq-cmp tr.pu th,.eq-cmp tr.pu td{font-weight:800;border-top:1px solid var(--line);padding-top:3px}
.eq-ch{display:grid;gap:2px;font-size:12px;font-weight:700;margin:4px 0}
.eq-warn{font-size:12px;margin:6px 0 0;padding:6px 8px;border-radius:8px;background:rgba(255,128,72,.14);border:1px solid rgba(255,128,72,.45)}
.eq-det .btn{width:100%;margin:6px 0 0;min-height:44px}.eq-det .btn.big{font-size:16px}
.eq-pied{position:sticky;bottom:-8px;z-index:1;margin:2px -10px 0;padding:2px 10px 8px;background:#1a1133;box-shadow:0 -8px 12px #1a1133}
html.short .eq-pied{bottom:-5px;margin:2px -7px 0;padding:2px 7px 5px}
.eq-more{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;margin-top:2px}.eq-more .btn{font-size:12px;padding:6px 8px;min-height:40px}
.eq-acier{font-size:11px;color:var(--muted);margin:6px 0 0}
.eq-none{display:grid;place-items:center;text-align:center}
.eq-res .eq-mini{display:flex;gap:6px;flex-wrap:wrap;margin:2px 0 8px}.eq-res .btn{width:100%}
.eq-rep{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:3px;min-height:40px;padding:0 10px;margin-left:6px;border-radius:99px;border:1px solid var(--line);background:rgba(255,255,255,.07);cursor:pointer;vertical-align:middle}
.eq-rep i{width:8px;height:12px;border-radius:3px;background:rgba(255,255,255,.14)}.eq-rep i.r0{background:#aab3bd}.eq-rep i.r1{background:#5b95ff}.eq-rep i.r2{background:#c77dff}.eq-rep i.r3{background:#ffd166}
.eq-rep b{font-size:12px;margin-left:4px}
@media (max-width:1099px){
 .eq-wrap{grid-template-columns:minmax(0,41fr) minmax(0,59fr);gap:6px;padding:4px 6px 6px}
 .eq-wrap>.eq-det{grid-area:1/1;z-index:2;background:#1a1133;border-color:var(--gold);box-shadow:0 0 0 2px rgba(255,209,102,.35)}
 .eq-wrap>.eq-det.eq-none{display:none}
}
html.short .eq-wrap{padding:3px 5px 4px;gap:5px}html.short .eq-wrap>section{padding:5px 7px;border-radius:10px}
html.short .eq-nm{margin:2px 0 4px}html.short .eq-nm>span>b{font-size:18px}
html.short .eq-tot{margin:5px 0 4px}html.short .eq-tot span{font-size:13px}

@media (max-width:559px){html:not(.rot) .eq-wrap{grid-template-columns:minmax(0,1fr);height:auto}html:not(.rot) .eq-wrap>section{overflow:visible}
 html:not(.rot) .eq-dr{grid-area:auto}html:not(.rot) .eq-inv{grid-area:auto}html:not(.rot) .eq-det{grid-area:1/1}html:not(.rot) .eq-list{max-height:70vh}}
`;
  function init(f) {
    J = f;
    if (!document.getElementById('eq-css')) { const s = document.createElement('style'); s.id = 'eq-css'; s.textContent = CSS; (document.head || document.documentElement).appendChild(s) }
    if (!init.ok) { init.ok = 1; document.addEventListener('change', filtre); addEventListener('resize', plan) }
  }
  window.Equip = { init, x, vue, resume, repere, meilleur: d => meilleur(d), essai };
})();
