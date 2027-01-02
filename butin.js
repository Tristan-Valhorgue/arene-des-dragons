/* Arène des Dragons — écran de butin : fin de combat (toutes les sortes) et simulation de campagne.
   Fichier séparé : le jeu marche sans lui (chaque accroche de index.html est gardée par window.Butin).
   Ce fichier ne calcule AUCUN gain : il lit ce que le jeu a déjà tiré et enregistré
   (G.rew pour un combat, l'objet T de la simulation, G.cxp / G.cxl pour l'XP de compte),
   puis l'affiche avec une petite animation qu'un toucher fait passer. */
(function () {
  'use strict';
  let B = null;                       // pont vers le jeu (voir init)
  const ETATS = new Map(), PARG = new WeakMap();  // états d'animation : clé → état ; combat (G) → état
  let nk = 0, raf = 0, ov = null, dernier = null;
  const now = () => performance.now(),
    esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])),
    nb = n => Math.round(n).toLocaleString('fr-FR'),
    pl = (n, s, p) => n > 1 ? (p || s + (/au$/.test(s) ? 'x' : 's')) : s,
    ease = p => 1 - Math.pow(1 - p, 3),
    clamp = p => p < 0 ? 0 : p > 1 ? 1 : p;

  /* ---------- liste des gains (lecture seule) ---------- */
  function gainsCombat(r, G) {
    const L = [], cur = (n, cls, s, p) => { if (n) L.push({ t: 'cur', n, cls, l: pl(n, s, p) }) };
    cur(r.gold, '', 'or', 'or'); cur(r.gems, 'gm', 'gemme'); cur(r.pearl, 'pe', 'perle');
    cur(r.medal, 'md', 'médaille'); cur(r.steel, 'st', 'acier', 'acier');
    if (r.chest) L.push({ t: 'chest', k: typeof r.chest === 'string' ? r.chest : 'or', n: 1 });
    if (r.djChest) L.push({ t: 'chest', k: r.djChest, n: 1 });   // Donjon : coffre de palier
    if (r.djRelic) L.push({ t: 'relique', h: String(r.djRelic) });   // Donjon : relique du boss
    [].concat(r.gear || []).forEach(g => g && L.push({ t: 'gear', g }));
    if (r.fr) L.push({ t: 'fr', s: r.fr[0], n: r.fr[1] });
    if (window.Rangs && Rangs.butinItems) Rangs.butinItems(r).forEach(it => L.push(it));   // morceaux de pièces (rangs d'équipement)
    if (r.sim) L.push({ t: 'sim', n: r.sim });
    if (r.unlock) L.push({ t: 'unlock', id: r.unlock });
    return L;
  }
  function gainsSimu(T) {
    const L = [];
    if (T.gold) L.push({ t: 'cur', n: T.gold, cls: '', l: 'or' });
    if (T.steel) L.push({ t: 'cur', n: T.steel, cls: 'st', l: 'acier' });
    if (T.chest) L.push({ t: 'chest', k: 'bois', n: T.chest });
    Object.keys(T.fr || {}).forEach(s => L.push({ t: 'fr', s: +s, n: T.fr[s] }));
    (T.gear || []).forEach(g => g && L.push({ t: 'gear', g }));
    if (window.Rangs && Rangs.butinItems) Rangs.butinItems(T).forEach(it => L.push(it));
    return L;
  }

  /* ---------- dessin d'un gain ---------- */
  function tuile(it, d, e, fin, seul) {
    const st = `style="--d:${d}ms"`, val = n => fin ? n : Math.round(n * ease(clamp((e - d) / 650))),
      num = n => `<b class="bt-n" data-bn="${n}" data-bd="${d}">+${nb(val(n))}</b>`;
    if (it.t === 'rg' || it.t === 'rgpret') return window.Rangs && Rangs.lt ? Rangs.lt(it, st, !!ov) : '';
    if (it.t === 'cur') return `<div class="bt-g" ${st}><span class="coin ${it.cls}"></span><span class="bt-tx">${num(it.n)}<small>${it.l}</small></span></div>`;
    if (it.t === 'chest') { const c = B.CH[it.k] || { n: 'Coffre', c: '#a8744a' };
      return `<div class="bt-g bt-new" ${st}><span class="chest sm" style="--c:${c.c}"><i></i></span><span class="bt-tx"><b>+${it.n}</b><small>${esc(it.n > 1 ? c.n.replace(/^Coffre/, 'Coffres') : c.n)}</small></span></div>` }
    if (it.t === 'relique') { const m = /^(<img[^>]*>)?\s*(.*?)\s*(?:\((Tier [IVX]+)\))?$/.exec(it.h) || ['', '', it.h];
      return `<div class="bt-g bt-new bt-w2" ${st}><span class="gic r3">${m[1] || ''}</span><span class="bt-tx"><b>${esc(m[2])}</b><small>Relique du Donjon${m[3] ? ' · ' + m[3] : ''}</small></span></div>` }
    if (it.t === 'sim') return `<div class="bt-g" ${st}><span class="gic r1">${B.IC.card}</span><span class="bt-tx">${num(it.n)}<small>${pl(it.n, 'carte')} de simulation</small></span></div>`;
    if (it.t === 'fr') { const S = B.SETS[it.s];
      return `<div class="bt-g" ${st}><span class="gic r2">${B.IC.frag}</span><span class="bt-tx">${num(it.n)}<small>${pl(it.n, 'fragment')} ${S ? esc(S[0]) : ''}</small></span></div>` }
    if (it.t === 'gear') { const g = it.g, S = B.SETS[g.t];
      return `<div class="bt-g bt-eq r${g.r}${seul ? ' bt-w2' : ''}" ${st}><span class="gic r${g.r}">${B.GI[g.s]}</span><span class="bt-tx"><b>${esc(B.GS[g.s][0])}${S ? ' <i>' + esc(S[0]) + '</i>' : ''}</b><small class="bt-rar">${esc(B.GN[g.r])}${S ? ' · série ' + esc(B.setN(g.t)) : ''}</small><small>${esc(B.gtxt(g))}</small></span></div>` }
    if (it.t === 'unlock') { const c = B.byId(it.id);
      return `<div class="bt-g bt-new bt-w2 bt-uk" ${st}>${B.pic(c)}<span class="bt-tx"><b>${esc(c.name)}</b><small>Dragon légendaire débloqué</small></span></div>` }
    return '';
  }

  /* ---------- l'écran commun ---------- */
  /* o = { cls:'v'|'d'|'s', k, titre, sous, badge, story:[html], info, team:[{c,l,ko}], gains:[], xp:{p0,p1,gain}|null, act:html } */
  const mouvementReduit = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function horaire(o) {
    const n = o.gains.length, pas = n ? Math.max(150, Math.min(300, 2000 / n)) : 0, g0 = 650;
    o.dg = o.gains.map((_, i) => Math.round(g0 + i * pas));
    o.dx = n ? o.dg[n - 1] + 350 : g0;
    o.total = o.dx + (o.xp ? 1000 : 0) + 250;
    return o;
  }
  function bilanMaitrise(texte) {
    if (!texte) return '';
    const [etoiles, ...suite] = texte.split(' · ');
    const score = (etoiles.match(/★/g) || []).length;
    return '<div class="bt-maitrise"><strong aria-label="' + score + ' étoiles sur 3">' +
      esc(etoiles) + '</strong><span>' + esc(suite.slice(0, 2).join(' · ')) + '</span>' +
      (suite.length > 2 ? '<small>' + esc(suite.slice(2).join(' · ')) + '</small>' : '') + '</div>';
  }
  function ecran(o) {
    const e = o.fin ? 1e9 : now() - o.t0, fin = o.fin || e > o.total, lu = o.gains.length === 1 || o.gains.filter(x => x.t === 'gear').length === 1;
    let xp = '';
    if (o.xp) {
      const x = o.xp, p = fin ? x.p1 : x.p0 + (x.p1 - x.p0) * ease(clamp((e - o.dx) / 900)), lv = Math.floor(p), up = lv > Math.floor(x.p0);
      xp = `<div class="bt-xp${up ? ' up' : ''}" style="--d:${o.dx}ms" data-bx="${x.p0}:${x.p1}:${o.dx}"><span><small>Compte</small><b class="bt-xl">Niveau ${lv}</b><em>+${x.gain} XP</em></span><i class="bt-bar"><i style="width:${x.max ? 100 : Math.round((p - lv) * 1000) / 10}%"></i></i></div>`;
    }
    const team = o.team.length ? `<div class="bt-team">${o.team.map((u, i) => `<span class="bt-p${u.ko ? ' ko' : ''}" style="--d:${250 + i * 70}ms">${B.pic(u.c)}<small>${u.ko ? 'K.O.' : 'Niv. ' + u.l}</small></span>`).join('')}</div>` : '';
    const vide = !o.gains.length, gains = !vide ? o.gains.map((it, i) => tuile(it, o.dg[i], e, fin, lu)).join('')
      : `<div class="bt-conseil">${o.cls === 'd' ? '<small>Aucun butin cette fois · conseil</small>' : ''}${o.info ? `<p>${o.info}</p>` : '<p>Pas de butin dans ce mode.</p>'}</div>`;
    return `<div class="bt bt-${o.cls}${fin ? ' bt-fin' : ''}" data-btk="${o.k}" style="--e:${Math.min(e, 1e7)}ms" role="dialog" aria-label="${esc(o.titre)}">
<div class="bt-in"><header class="bt-h"><h2>${o.titre}</h2>${o.badge ? `<span class="bt-badge">${o.badge}</span>` : ''}${o.sous ? `<small class="bt-sous">${o.sous}</small>` : ''}</header>
<div class="bt-mid"><div class="bt-side">${team}${xp}${o.info && !vide ? `<p class="bt-info">${o.info}</p>` : ''}</div>
<div class="bt-gains">${bilanMaitrise(o.maitrise)}${o.story.map(s => `<div class="bt-story">${s}</div>`).join('')}<div class="bt-grid">${gains}</div></div></div>
<div class="bt-act">${o.act}</div><span class="bt-skip" aria-hidden="true">Touche pour tout voir</span></div></div>`;
  }
  function etat(o) { if (mouvementReduit()) o.fin = true; o.k = 'b' + (++nk); o.t0 = now(); ETATS.set(o.k, o); if (ETATS.size > 30) ETATS.delete(ETATS.keys().next().value); horaire(o); boucle(); return o }

  /* compteurs et barre d'XP (le jeu peut redessiner l'écran à tout moment : tout dépend de l'heure de départ) */
  function boucle() { if (!raf) raf = requestAnimationFrame(tic) }
  function tic() {
    raf = 0; let encore = false;
    document.querySelectorAll('.bt[data-btk]').forEach(el => {
      const o = ETATS.get(el.dataset.btk); if (!o || el.classList.contains('bt-fin')) return;
      const e = o.fin ? 1e9 : now() - o.t0;
      if (e > o.total) { finir(el, o); return }
      encore = true;
      el.querySelectorAll('[data-bn]').forEach(b => { const n = +b.dataset.bn; b.textContent = '+' + nb(n * ease(clamp((e - +b.dataset.bd) / 650))) });
      const x = el.querySelector('[data-bx]');
      if (x) { const [p0, p1, d] = x.dataset.bx.split(':').map(Number), p = p0 + (p1 - p0) * ease(clamp((e - d) / 900)), lv = Math.floor(p);
        x.querySelector('.bt-xl').textContent = 'Niveau ' + lv; x.querySelector('.bt-bar>i').style.width = (o.xp.max ? 100 : (p - lv) * 100) + '%';
        if (lv > Math.floor(p0) && !x.classList.contains('up')) x.classList.add('up') }
      if (!o.son && e > o.dg[0]) { o.son = 1; if (o.cls !== 'd' && o.gains.length) try { B.sfx('coin') } catch (er) { } }
    });
    if (encore) boucle();
  }
  function finir(el, o) {
    o.fin = true; el.classList.add('bt-fin');
    el.querySelectorAll('[data-bn]').forEach(b => { b.textContent = '+' + nb(+b.dataset.bn) });
    const x = el.querySelector('[data-bx]');
    if (x) { const p1 = +x.dataset.bx.split(':')[1], lv = Math.floor(p1); x.querySelector('.bt-xl').textContent = 'Niveau ' + lv;
      x.querySelector('.bt-bar>i').style.width = (o.xp.max ? 100 : (p1 - lv) * 100) + '%'; if (lv > Math.floor(o.xp.p0)) x.classList.add('up') }
  }

  /* ---------- fin de combat : remplace la boîte du jeu, en gardant ses boutons ---------- */
  function xpCompte(G) {
    if (!window.Compte || !G.cxp || !B.SV) return null;
    const N = window.Compte.niveau, a = N((B.SV.cx | 0) - G.cxp), b = N(B.SV.cx | 0),
      pos = v => v.n + (v.max ? 0 : v.dans / v.pour);
    return { p0: pos(a), p1: pos(b), gain: G.cxp, max: b.max };
  }
  function fin(h, G) {
    try {
      if (!B || !G || !G.over || G.auto || typeof h !== 'string' || h.indexOf('<div class="rowb">') < 0) return h;
      let o = PARG.get(G);
      if (!o) {
        const r = G.rew || {}, pvp = G.mode === 'pvp', duel = G.mode === 'duel',
          gagne = pvp ? !!r.win : duel ? true : G.winner === 0 && !r.lost,
          tt = (h.match(/<h2>([\s\S]*?)<\/h2>/) || [])[1] || (gagne ? 'Victoire' : 'Défaite'),
          info = (h.match(/<p>([\s\S]*?)<\/p>/) || [])[1] || '',
          story = h.match(/<p class="story">[\s\S]*?<\/p>/g) || [],
          i = h.lastIndexOf('<div class="rowb">'), j = h.indexOf('</div>', i),
          act = h.slice(i, j + 6),
          moi = pvp ? G.me : duel ? G.winner : 0, SV = B.SV;
        let sous = '', badge = '';
        if (duel) sous = 'Duel local · ' + G.turn + ' tours';
        else if (pvp) sous = 'Arène en ligne · ' + G.turn + ' tours';
        else if (G.kind === 'dj') { sous = 'Donjon · étage ' + G.fl + ' · niveau ' + (G.xd && G.xd.L || G.fl * 10); if (r.first) badge = 'Première victoire' }
        else if (G.kind === 'exp') { sous = 'Expédition · palier ' + (G.xd && G.xd.pal || 1) + ' · combat ' + Math.min(10, (SV.ex.node | 0) + (gagne ? 0 : 1)) + '/10' + (r.last ? ' · boss vaincu' : ''); if (r.palier) badge = r.palier }
        else if (G.kind) { const T = B.TRI[G.ti]; sous = (T ? T.t : 'Épreuve') + ' · mission ' + ((G.tmi | 0) + 1); if (gagne && r.gold >= 300) badge = 'Première réussite' }
        else if (G.stage) { const d = B.stageDef(G.stage); sous = 'Étape ' + G.stage + ' · ' + d.title; if (r.first) badge = 'Première victoire' }
        o = etat({
          cls: gagne ? 'v' : 'd', titre: tt, sous, badge, maitrise: gagne ? r.maitrise : '', story: gagne ? story : [], info: duel || pvp || !gagne ? info : window.Limites ? Limites.bilan(G) : '', act,
          team: G.units.filter(u => u.team === moi).slice(0, 6).map(u => ({ c: u.tpl, l: u.lvl, ko: u.dead })),
          gains: gainsCombat(r, G), xp: gagne ? xpCompte(G) : null
        });
        PARG.set(G, o);
      }
      boucle();
      return ecran(o);
    } catch (e) { console.warn('Butin :', e); return h }
  }

  /* ---------- simulation : petit choc, puis le même écran ---------- */
  function simu(T, st) {
    if (!B || !T || !T.n) return;
    dernier = { T, st };
    montrer(T, st, !mouvementReduit());
  }
  function montrer(T, st, intro) {
    fermer(true);
    const SV = B.SV, d = B.stageDef(st),
      team = SV.team.filter(id => SV.owned[id]).slice(0, 5).map(id => ({ c: B.byId(id), l: SV.owned[id].l })),
      vus = {}, foes = [];
    d.waves.slice().reverse().forEach(w => w.forEach(x => { if (!vus[x.id]) { vus[x.id] = 1; foes.push({ c: B.byId(x.id), big: x.giant || x.boss }) } }));
    const f = foes.slice(0, 5),
      act = `<div class="rowb">${SV.sim >= 1 ? `<button class="btn" data-btx="sim:${st}:1">Simuler encore ×1</button>` : ''}${SV.sim >= 5 ? `<button class="btn" data-btx="sim:${st}:5">Simuler encore ×5</button>` : ''}<button class="btn big" data-btx="fermer">Continuer</button></div>`,
      o = { cls: 's', titre: 'Simulation ×' + T.n, sous: 'Étape ' + st + ' · ' + d.title, badge: '', story: [],
        info: `${T.n} ${pl(T.n, 'carte')} ${pl(T.n, 'utilisée')} · il t’en reste ${SV.sim}`, act, team, gains: gainsSimu(T), xp: null };
    ov = document.createElement('div'); ov.className = 'bt-ov';
    ov.T = T; ov.st = st;
    document.body.appendChild(ov);
    const gains = () => { if (!ov) return; clearTimeout(ov.to); ov.phase = 'g'; etat(o); ov.o = o; ov.innerHTML = ecran(o); boucle() };
    if (!intro) { o.fin = true; gains(); return }
    ov.phase = 'i';
    ov.innerHTML = `<div class="bt-vs" role="dialog" aria-label="Simulation">
<div class="bt-cote a">${team.map((u, i) => `<span style="--i:${i}">${B.pic(u.c)}</span>`).join('')}</div>
<div class="bt-choc"><b>VS</b><i></i></div>
<div class="bt-cote b">${f.map((u, i) => `<span class="${u.big ? 'big' : ''}" style="--i:${i}">${B.pic(u.c)}</span>`).join('')}</div>
<p class="bt-vt"><small>Simulation ×${T.n} · étape ${st}</small><b>Victoire</b></p><span class="bt-skip">Touche pour passer</span></div>`;
    ov.sons = [setTimeout(() => { try { B.sfx('crit') } catch (e) { } }, 640), setTimeout(() => { try { B.sfx('win') } catch (e) { } }, 1050)];
    ov.to = setTimeout(gains, 1750);
    ov.gains = gains;
  }
  function fermer(muet) {
    if (!ov) return; clearTimeout(ov.to); (ov.sons || []).forEach(clearTimeout); ov.remove(); ov = null;
    if (!muet) try { B.render() } catch (e) { }
  }
  /* ce qui reste dans la fiche de l'étape à la place de l'ancienne boîte */
  function rappel(T) {
    if (!T) return '';
    const g = (T.gear || []).filter(Boolean).length, mo = T.rg ? Object.keys(T.rg).reduce((a, p) => a + (T.rg[p] | 0), 0) : 0;
    return `<div class="simb bt-rap"><span>Dernière simulation ×${T.n} : +${nb(T.gold)} or, +${nb(T.steel)} acier${mo ? `, +${mo} ${pl(mo, 'morceau')}` : ''}${g ? `, ${g} ${pl(g, 'module')}` : ''}</span><button class="btn ghost" data-btx="revoir">Revoir le butin</button></div>`;
  }

  /* ---------- touchers ---------- */
  function clic(e) {
    const t = e.target; if (!t || !t.closest) return;
    const bx = t.closest('[data-btx]');
    if (bx) {
      e.preventDefault(); e.stopPropagation();
      const v = bx.dataset.btx; try { B.sfx('ui') } catch (er) { }
      if (v === 'fermer') return fermer();
      if (v === 'revoir') { const S = B.S; if (S && S.simr) montrer(S.simr, S.simS, false); return }
      if (v.indexOf('sim:') === 0) { fermer(true); B.X(v); return }
      if (v.indexOf('rg') === 0) { fermer(true); B.X(v); return }      // « Voir » un dragon prêt à monter de rang
      return;
    }
    if (ov && ov.contains(t) && ov.phase === 'i') { e.stopPropagation(); return ov.gains() }
    const el = t.closest('.bt[data-btk]');
    if (el && !t.closest('button,a,input,[data-go],[data-act],[data-x]')) { const o = ETATS.get(el.dataset.btk); if (o && !el.classList.contains('bt-fin')) { e.stopPropagation(); finir(el, o) } }
  }
  function touche(e) {
    if (!ov) return;
    if (e.key === 'Escape') { e.preventDefault(); fermer() }
    else if ((e.key === ' ' || e.key === 'Enter') && !(e.target && e.target.closest && e.target.closest('button'))) {
      e.preventDefault(); if (ov.phase === 'i') ov.gains(); else { const el = ov.querySelector('.bt[data-btk]'); if (el) finir(el, ETATS.get(el.dataset.btk)) }
    }
  }

  const CSS = `
.bt{position:fixed;inset:0;z-index:40;display:grid;place-items:center;grid-template-rows:minmax(0,100%);padding:10px;pointer-events:auto;background:radial-gradient(ellipse at 50% 40%,rgba(30,18,60,.55),rgba(6,4,16,.82));animation:btFond .35s both;animation-delay:calc(0ms - var(--e,0ms));text-align:left}
.bt-in{position:relative;width:min(880px,100%);max-height:min(100%,calc(var(--zh,100vh) - 20px));display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:8px;background:radial-gradient(ellipse at 12% 0%,#42315380,transparent 58%),linear-gradient(150deg,#241c36fa,#110f20fa);border:1px solid #d5ab61;border-radius:20px;padding:12px 16px;box-shadow:inset 0 0 0 3px #100c19,inset 0 0 0 4px #edcd882e,0 16px 60px #060411bd;animation:btBoite .45s cubic-bezier(.2,1.4,.4,1) both;animation-delay:calc(0ms - var(--e,0ms))}
.bt-d .bt-in{border-color:#8b7fae;background:rgba(30,24,52,.96)}.bt-s .bt-in{border-color:#7fd8ff}
.bt-h{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px}
.bt-h h2{margin:0;font:400 40px/1 Anton,Impact,sans-serif;color:var(--gold,#ffd166);text-shadow:0 3px 0 #1c0308;animation:btTitre .6s cubic-bezier(.2,1.6,.4,1) both;animation-delay:calc(120ms - var(--e,0ms))}
.bt-d .bt-h h2{color:#e7defc;text-shadow:0 3px 0 #120c24}.bt-s .bt-h h2{color:#bdeeff}
.bt-badge{font-size:12px;font-weight:800;color:#1c1238;background:var(--gold,#ffd166);border-radius:99px;padding:3px 10px;animation:btPop .4s both;animation-delay:calc(450ms - var(--e,0ms))}
.bt-sous{flex-basis:100%;font-size:13px;color:var(--muted,#d9d0f2)}
.bt-mid{display:grid;grid-template-columns:238px minmax(0,1fr);gap:14px;min-height:0}
.bt-side{display:grid;align-content:start;gap:10px;min-width:0}
.bt-team{display:flex;flex-wrap:wrap;gap:6px}
.bt-p{display:grid;justify-items:center;gap:1px;width:42px;animation:btPop .35s both;animation-delay:calc(var(--d) - var(--e,0ms))}
.bt-p .por{width:40px;height:40px}.bt-p small{font-size:11px;font-weight:700;color:var(--muted,#d9d0f2);white-space:nowrap}
.bt-p.ko .por{filter:grayscale(1) brightness(.55)}.bt-p.ko small{color:#ff8c8c}
.bt-xp{display:grid;gap:4px;padding:7px 9px;border-radius:12px;background:rgba(255,255,255,.07);animation:btIn .4s both;animation-delay:calc(var(--d) - 200ms - var(--e,0ms))}
.bt-xp span{display:flex;align-items:baseline;gap:8px}.bt-xp small{font-size:11px;color:var(--muted,#d9d0f2);text-transform:uppercase;letter-spacing:.04em;font-weight:800}
.bt-xp b{font-size:15px}.bt-xp em{margin-left:auto;font-style:normal;font-weight:800;color:var(--gold,#ffd166);font-size:13px}
.bt-bar{display:block;height:8px;border-radius:8px;background:rgba(255,255,255,.15);overflow:hidden}.bt-bar>i{display:block;height:100%;background:linear-gradient(90deg,#ffd166,#ff9f43);border-radius:8px}
.bt-xp.up{box-shadow:0 0 0 2px var(--gold,#ffd166),0 0 22px rgba(255,209,102,.55);animation:btEclat .7s both}
.bt-info{margin:0;font-size:13px;color:var(--muted,#d9d0f2);line-height:1.35}
.bt-gains{min-height:0;overflow:auto;overscroll-behavior:contain;padding:2px}
.bt-story{font-size:13px;font-style:italic;color:var(--muted,#d9d0f2);border-left:3px solid var(--gold,#ffd166);padding-left:10px;margin:0 0 8px;max-height:5.2em;overflow:auto;animation:btIn .5s both;animation-delay:calc(300ms - var(--e,0ms))}
.bt-story p{margin:0}.bt-story .story{border:0;padding:0;margin:0}
.bt-grid{display:grid;grid-auto-flow:row dense;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:7px}
.bt-g{display:flex;gap:9px;align-items:center;min-height:52px;padding:6px 9px;border-radius:12px;background:rgba(255,255,255,.08);min-width:0;animation:btGain .45s cubic-bezier(.2,1.5,.4,1) both;animation-delay:calc(var(--d) - var(--e,0ms))}
.bt-g .coin{width:32px;height:32px}.bt-g .gic{width:36px;height:36px;border-radius:9px}.bt-g .gic svg{width:24px;height:24px}
.bt-g .chest.sm{margin:6px 0 0}.bt-g .por{width:42px;height:42px;flex:none}
.bt-tx{display:grid;min-width:0;line-height:1.2}
.bt-tx b{font-size:17px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bt-tx small{font-size:11.5px;line-height:1.2;color:var(--muted,#d9d0f2);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.bt-n{font-variant-numeric:tabular-nums;color:#fff6ec}
.bt-new{box-shadow:inset 0 0 0 2px var(--gold,#ffd166)}
.bt-eq .bt-tx b{font-size:14px}.bt-eq .bt-tx small{-webkit-line-clamp:1;display:block;white-space:nowrap;text-overflow:ellipsis}.bt-eq .bt-tx b i{font-style:normal;font-weight:600;color:var(--muted,#d9d0f2)}
.bt-eq{box-shadow:inset 0 0 0 2px var(--g,#aab3bd)}.bt-eq.r1{--g:#5b95ff}.bt-eq.r2{--g:#c77dff}.bt-eq.r3{--g:#ffd166}
.bt-eq .bt-rar{color:var(--g,#aab3bd);font-weight:800;text-transform:capitalize}
.bt-eq.r2,.bt-eq.r3{background:linear-gradient(110deg,rgba(255,255,255,.08) 30%,rgba(255,255,255,.22) 45%,rgba(255,255,255,.08) 60%) 0 0/300% 100%,rgba(255,255,255,.04)}
.bt-fin .bt-eq.r2,.bt-fin .bt-eq.r3{animation:btBrille 2.4s linear infinite!important}
.bt-w2,.bt-eq{grid-column:span 2}.bt-uk{box-shadow:inset 0 0 0 2px #ffb347,0 0 18px rgba(255,179,71,.35)}
.bt-conseil{grid-column:1/-1;padding:10px 14px;border-radius:12px;background:rgba(255,255,255,.07);border-left:3px solid var(--muted,#d9d0f2);animation:btIn .4s both;animation-delay:calc(350ms - var(--e,0ms))}.bt-conseil small{display:block;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--muted,#d9d0f2);margin-bottom:4px}.bt-conseil p{margin:0;font-size:15px;line-height:1.4}.bt-v .bt-conseil{border-left-color:var(--gold,#ffd166)}.bt-fin .bt-conseil{animation:none!important}html.short .bt-conseil p{font-size:13px}
.bt-act{animation:btIn .35s both;animation-delay:calc(500ms - var(--e,0ms))}
.bt-act .rowb{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:0}
.bt-skip{position:absolute;right:14px;bottom:-22px;font-size:11px;color:rgba(255,255,255,.65);pointer-events:none;animation:btSkip 1.4s ease-in-out infinite alternate}
.bt-fin .bt-skip{display:none}
.bt-fin,.bt-fin *{animation-delay:0s!important}
.bt-fin .bt-in,.bt-fin .bt-h h2,.bt-fin .bt-badge,.bt-fin .bt-p,.bt-fin .bt-xp:not(.up),.bt-fin .bt-story,.bt-fin .bt-g,.bt-fin .bt-act,.bt.bt-fin{animation:none!important}
.bt-fin .bt-xp.up{animation:none}
@keyframes btFond{from{opacity:0}}
@keyframes btBoite{from{opacity:0;transform:translateY(18px) scale(.94)}}
@keyframes btTitre{from{opacity:0;transform:scale(1.9);letter-spacing:.2em}}
@keyframes btPop{from{opacity:0;transform:scale(.4)}}
@keyframes btIn{from{opacity:0;transform:translateY(10px)}}
@keyframes btGain{from{opacity:0;transform:translateY(16px) scale(.8)}60%{transform:scale(1.06)}}
@keyframes btEclat{0%{transform:scale(1)}35%{transform:scale(1.07);background:rgba(255,209,102,.3)}100%{transform:scale(1)}}
@keyframes btBrille{from{background-position:100% 0}to{background-position:-100% 0}}
@keyframes btSkip{from{opacity:.35}to{opacity:.9}}
.bt-ov{position:fixed;inset:0;z-index:900;display:grid;place-items:center}
.bt-ov .bt{z-index:auto}
.bt-vs{position:absolute;inset:0;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;padding:20px;background:radial-gradient(ellipse at 50% 50%,rgba(40,26,80,.98),rgba(6,4,16,.99));animation:btFond .25s both;overflow:hidden}
.bt-cote{display:flex;flex-wrap:wrap;gap:8px;align-content:center}.bt-cote.a{justify-content:flex-end}.bt-cote.b{justify-content:flex-start}
.bt-cote span{display:block;animation:btEntreA .35s calc(var(--i)*50ms) both,btChocA .35s 560ms ease-in-out}
.bt-cote.b span{animation:btEntreB .35s calc(var(--i)*50ms) both,btChocB .35s 560ms ease-in-out,btTombe .5s 900ms both}
.bt-cote .por{width:64px;height:64px}.bt-cote .big .por{width:84px;height:84px}
.bt-cote.a .por{box-shadow:0 0 0 3px var(--t0,#5b95ff)}.bt-cote.b .por{box-shadow:0 0 0 3px var(--t1,#ff8048)}
.bt-choc{position:relative;display:grid;place-items:center;width:70px}
.bt-choc b{font:400 34px Anton,Impact,sans-serif;color:var(--gold,#ffd166);text-shadow:0 3px 0 #1c0308;animation:btPop .3s both,btVs .3s 560ms both}
.bt-choc i{position:absolute;left:50%;top:50%;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:radial-gradient(circle,#fff,#ffd166 40%,rgba(255,128,72,0) 70%);opacity:0;animation:btFlash .55s 620ms ease-out both}
.bt-vs{animation:btFond .25s both,btSecoue .3s 640ms}
.bt-vt{position:absolute;left:0;right:0;bottom:14%;margin:0;text-align:center;display:grid;gap:2px;animation:btIn .35s 1000ms both}
.bt-vt b{font:400 46px/1 Anton,Impact,sans-serif;color:var(--gold,#ffd166);text-shadow:0 3px 0 #1c0308}.bt-vt small{font-size:13px;font-weight:800;color:#bdeeff;text-transform:uppercase;letter-spacing:.05em}
.bt-vs .bt-skip{bottom:10px;right:16px}
@keyframes btEntreA{from{opacity:0;transform:translateX(-60px)}}
@keyframes btEntreB{from{opacity:0;transform:translateX(60px)}}
@keyframes btChocA{50%{transform:translateX(26px) scale(1.08)}}
@keyframes btChocB{50%{transform:translateX(-26px) scale(1.08)}}
@keyframes btTombe{to{opacity:.35;transform:translateY(16px) rotate(8deg);filter:grayscale(1)}}
@keyframes btVs{to{opacity:0;transform:scale(2.4)}}
@keyframes btFlash{0%{opacity:0;transform:scale(.3)}25%{opacity:1}100%{opacity:0;transform:scale(14)}}
@keyframes btSecoue{25%{transform:translate(-6px,3px)}50%{transform:translate(5px,-4px)}75%{transform:translate(-3px,2px)}}
.bt-rap{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.bt-rap span{font-size:13px;color:var(--muted,#d9d0f2)}
html.short .bt{padding:6px}html.short .bt-in{max-height:min(100%,calc(var(--zh,100vh) - 12px))}
html.short .bt-in{padding:8px 12px;gap:6px;border-radius:16px;border-width:2px}
html.short .bt-h h2{font-size:28px}html.short .bt-sous{font-size:12px}
html.short .bt-mid{grid-template-columns:206px minmax(0,1fr);gap:10px}html.short .bt-team{gap:4px}
html.short .bt-side{gap:6px}
html.short .bt-p{width:38px}html.short .bt-p .por{width:34px;height:34px}html.short .bt-p small{font-size:11px}
html.short .bt-grid{grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:5px}
html.short .bt-g{min-height:44px;padding:4px 7px;gap:7px}
html.short .bt-g .coin{width:26px;height:26px}html.short .bt-g .gic{width:30px;height:30px}html.short .bt-g .gic svg{width:20px;height:20px}html.short .bt-g .por{width:34px;height:34px}
html.short .bt-tx b{font-size:15px}html.short .bt-eq .bt-tx b{font-size:13px}html.short .bt-tx small{font-size:11px}
html.short .bt-story{font-size:12px;max-height:none;margin-bottom:5px}
html.short .bt-info{font-size:12px}
html.short .bt-act .btn{min-height:40px;padding:8px 14px;font-size:14px}html.short .bt-act .btn.big{font-size:15px;padding:8px 18px}
html.short .bt-skip{bottom:-17px}
.bt-maitrise{display:flex;flex-wrap:wrap;align-items:center;gap:3px 12px;padding:5px 10px 7px;margin-bottom:8px;border-block:1px solid #e6bf7340;background:linear-gradient(95deg,#efb35318,transparent);color:#fff1cf;font-size:13px;font-weight:700}
.bt-maitrise strong{color:#ffd477;font:20px/1.2 system-ui;letter-spacing:2px}
.bt-maitrise small{flex-basis:100%;font-size:12px;font-weight:500;line-height:1.35;color:#e3daf5}
.bt-gains,.bt-side{scrollbar-width:thin;scrollbar-color:#b19b7b66 transparent}
.bt-side{min-height:0;overflow-y:auto;overscroll-behavior:contain}
.bt-g:not(.bt-new){background:linear-gradient(120deg,#ffffff12,#ffffff06);box-shadow:inset 0 0 0 1px #e6dcff1c}
.bt-tx b,.bt-xp{font-variant-numeric:tabular-nums}
.bt-act .btn:focus-visible{outline:2px solid #fff3cd;outline-offset:2px}
@media(prefers-reduced-motion:reduce){.bt,.bt *{animation:none!important;transition:none!important}}
html.short .bt-cote .por{width:50px;height:50px}html.short .bt-cote .big .por{width:64px;height:64px}html.short .bt-vt b{font-size:36px}
html.w560 .bt-mid{grid-template-columns:1fr}html.w560 .bt-eq,html.w560 .bt-w2{grid-column:auto}html.w560 .bt-side{grid-template-columns:auto 1fr;align-items:center}
`;
  function init(bridge) {
    B = bridge;
    if (!document.getElementById('butin-css')) { const s = document.createElement('style'); s.id = 'butin-css'; s.textContent = CSS; document.head.appendChild(s) }
    document.addEventListener('click', clic, true);
    document.addEventListener('keydown', touche);
  }
  window.Butin = { init, fin, simu, rappel, fermer: () => fermer(), dernier: () => dernier };
})();
