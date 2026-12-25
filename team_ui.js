/* Arène des Dragons — Sélecteur d'équipe simple, rapide et unifié (window.TeamUI).
   Fonctionne partout : Guilde (avec sync coop en direct), Campagne, Donjon, Arène, Caverne, Expédition, Titans.
   Inclut : barre visuelle des 5 emplacements, "Meilleurs", 3 pré-sélections sauvegardées (Équipe 1/2/3),
   filtres par élément, tri (Puissance / Niveau / Étoiles / Type) et recherche instantanée. */
(function () {
  'use strict';

  let EV = null;
  const J = n => { try { return EV ? EV(n) : null; } catch (e) { return null; } };
  let cssDone = false;
  let activeCtx = null;
  let filterEl = '';
  let sortBy = 'power';
  let query = '';
  let modalEl = null;

  const tImg = k => `<img class="rpg-ic xs" src="img/icons/${k}.webp?v=296" alt="" draggable="false">`;
  const EL_ICO = { feu: tImg('el_feu'), eau: tImg('el_eau'), nature: tImg('el_nature'), lumiere: tImg('el_lumiere'), ombre: tImg('el_ombre') };

  const CSS = `
/* Barre compacte dans les écrans existants (Campagne, Donjon, Arène, Guilde...) */
.tui-bar{display:flex;flex-direction:column;gap:8px;padding:10px 12px;margin:8px 0 10px;border-radius:14px;
  background:linear-gradient(155deg,rgba(24,16,52,.88),rgba(13,9,30,.92));
  border:1px solid rgba(255,209,102,.28);box-shadow:0 6px 20px rgba(0,0,0,.35)}
.tui-bar-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.tui-bar-pow{font-size:12px;font-weight:800;color:#ffd166;letter-spacing:.3px}
.tui-bar-acts{display:flex;gap:6px;flex-wrap:wrap}
.tui-btn{padding:5px 10px;border-radius:9px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.08);
  color:#f1ecff;font-size:11px;font-weight:700;cursor:pointer;transition:background .14s,transform .12s,border-color .14s}
.tui-btn:hover{background:rgba(255,255,255,.16);border-color:rgba(255,209,102,.55);transform:translateY(-1px)}
.tui-btn.pri{background:linear-gradient(180deg,#ffe08a,#f0a91c);color:#1a1033;border-color:#ffe9a8}
.tui-slots{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.tui-slot{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:5px 4px;border-radius:10px;
  background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);min-height:66px;justify-content:center;
  cursor:pointer;transition:border-color .14s,background .14s}
.tui-slot.on{background:rgba(255,209,102,.08);border-color:color-mix(in srgb,var(--ec,#ffd166) 65%,rgba(255,255,255,.2))}
.tui-slot.on:hover{border-color:#ff6b6b;background:rgba(255,80,80,.14)}
.tui-slot .por{width:34px;height:34px;border-radius:8px}
.tui-slot b{font-size:10px;line-height:1.1;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#fff}
.tui-slot small{font-size:9px;color:#b8aed6}
.tui-slot .tui-chef{position:absolute;top:2px;left:3px;font-size:9px;color:#ffd166;font-weight:900}
.tui-slot .tui-rm{position:absolute;top:2px;right:4px;font-size:11px;color:#ff8a8a;opacity:.75;font-weight:900}
.tui-slot.empty{border-style:dashed;color:#8e84ad;font-size:11px}

/* Modal plein écran ultra-simple */
#tui-mod{position:fixed;inset:0;z-index:11500;display:flex;align-items:center;justify-content:center;padding:14px;
  background:rgba(4,2,12,.84);backdrop-filter:blur(8px);font-family:Inter,system-ui,sans-serif;color:#fff}
#tui-mod *{box-sizing:border-box}
#tui-pan{width:min(960px,100%);max-height:min(92vh,840px);display:flex;flex-direction:column;gap:12px;
  padding:18px 20px;border-radius:20px;
  background:linear-gradient(160deg,#191134,#0e0920);
  border:1.5px solid rgba(255,209,102,.42);box-shadow:0 24px 70px rgba(0,0,0,.8)}
.tui-hd{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.tui-hd h2{margin:0;font:400 24px/1 Anton,Impact,sans-serif;letter-spacing:.5px;color:#ffd166}
.tui-hd-r{display:flex;align-items:center;gap:8px}
.tui-x{padding:7px 13px;border-radius:10px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);
  color:#fff;font-weight:700;cursor:pointer}
.tui-x:hover{background:rgba(255,255,255,.16)}

/* Zone Presets + Quick actions */
.tui-tools{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;
  padding:8px 10px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)}
.tui-presets{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.tui-pre{display:inline-flex;align-items:center;border-radius:9px;overflow:hidden;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06)}
.tui-pre button{border:none;background:transparent;color:#e9e2ff;font-size:11px;font-weight:700;padding:5px 9px;cursor:pointer}
.tui-pre button:hover{background:rgba(255,209,102,.18);color:#ffd166}
.tui-pre .tui-save{border-left:1px solid rgba(255,255,255,.14);padding:5px 7px;color:#ffd166}

/* Filtres & Recherche */
.tui-flt{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.tui-search{flex:1 1 160px;min-width:140px;padding:7px 11px;border-radius:10px;border:1px solid rgba(255,255,255,.18);
  background:rgba(8,5,20,.75);color:#fff;font-size:12px;outline:none}
.tui-search:focus{border-color:#ffd166}
.tui-chip{padding:5px 10px;border-radius:99px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);
  color:#d9d0f2;font-size:11px;font-weight:700;cursor:pointer}
.tui-chip.on{background:rgba(255,209,102,.2);border-color:#ffd166;color:#ffd166}

/* Grille de dragons */
.tui-grid{flex:1 1 auto;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:9px;
  padding:4px 2px 6px}
.tui-card{position:relative;display:flex;flex-direction:column;align-items:center;gap:5px;padding:10px 8px;border-radius:14px;
  background:rgba(255,255,255,.05);border:1.5px solid rgba(255,255,255,.11);cursor:pointer;text-align:center;
  transition:transform .12s,border-color .14s,background .14s}
.tui-card:hover{transform:translateY(-2px);border-color:rgba(255,255,255,.35);background:rgba(255,255,255,.09)}
.tui-card.on{background:linear-gradient(160deg,rgba(255,209,102,.18),rgba(255,209,102,.06));
  border-color:#ffd166;box-shadow:0 0 18px rgba(255,209,102,.28)}
.tui-card .por{width:54px;height:54px;border-radius:12px}
.tui-card b{font-size:13px;color:#fff;line-height:1.15}
.tui-card small{font-size:11px;color:#c7bde3}
.tui-card .tui-pos{position:absolute;top:6px;left:7px;padding:2px 7px;border-radius:99px;font-size:10px;font-weight:900;
  background:#ffd166;color:#1a1033}
.tui-card .tui-eldot{position:absolute;top:6px;right:7px;font-size:13px}

/* Pied de modal */
.tui-ft{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:6px;border-top:1px solid rgba(255,255,255,.1)}
.tui-ok{padding:11px 24px;border-radius:12px;border:none;cursor:pointer;font-size:14px;font-weight:800;color:#1a1033;
  background:linear-gradient(180deg,#ffe596,#f5b224);box-shadow:0 6px 22px rgba(245,178,36,.4)}
.tui-ok:hover{filter:brightness(1.06)}

/* v251 : téléphone couché (écran bas). Avant, les 5 choisis, les équipes et les filtres prenaient toute la hauteur et la
   liste des dragons ne faisait plus que 10 px de haut. Ici chaque rangée tient sur une ligne et la liste garde la place. */
html.short #tui-mod{padding:6px calc(6px + var(--sr,0px)) 6px calc(6px + var(--sl,0px))}
html.short #tui-pan{max-height:calc(var(--zh,100vh) - 12px);padding:8px 12px;gap:5px;border-radius:14px}
html.short .tui-hd{flex:none;flex-wrap:nowrap}
html.short .tui-hd h2{font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html.short .tui-x{padding:6px 14px}
html.short .tui-slots{gap:5px;flex:none}
html.short .tui-slot{flex-direction:row;justify-content:flex-start;min-height:34px;padding:3px 15px 3px 6px;gap:6px}
html.short .tui-slot .por{width:26px;height:26px;flex:none}
html.short .tui-slot small{display:none}
html.short .tui-slot .tui-chef{top:0;left:2px}
html.short .tui-tools,html.short .tui-flt{flex:none;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}
html.short .tui-tools::-webkit-scrollbar,html.short .tui-flt::-webkit-scrollbar{display:none}
html.short .tui-tools{padding:4px 6px}
html.short .tui-presets,html.short .tui-bar-acts{flex:none;flex-wrap:nowrap}
html.short .tui-search{flex:0 0 150px;min-width:120px;padding:6px 10px}
html.short .tui-chip,html.short .tui-pre,html.short .tui-btn{flex:none;white-space:nowrap}
html.short .tui-chip{padding:6px 11px}
html.short .tui-btn,html.short .tui-pre button{padding-top:7px;padding-bottom:7px}
html.short .tui-grid{min-height:96px;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;align-content:start}
html.short .tui-card{display:grid;grid-template-columns:36px minmax(0,1fr);column-gap:8px;row-gap:1px;align-items:center;text-align:left;padding:5px 8px;border-radius:11px}
html.short .tui-card>*{grid-column:2;min-width:0}
html.short .tui-card .por{grid-column:1;grid-row:1 / span 3;width:36px;height:36px;border-radius:9px}
html.short .tui-card b{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:14px}
html.short .tui-card small{font-size:10.5px}
html.short .tui-card .tui-pos{top:2px;left:2px;padding:1px 5px;font-size:9px}
html.short .tui-card .tui-eldot{top:4px;right:6px;font-size:11px}
html.short .tui-ft{flex:none;padding-top:4px}
html.short .tui-ft small{font-size:10.5px;line-height:1.2}
html.short .tui-ok{flex:none;padding:8px 20px}

@media (max-width:640px){
  #tui-pan{padding:12px}
  .tui-grid{grid-template-columns:repeat(auto-fill,minmax(115px,1fr));gap:7px}
  .tui-slots{gap:4px}
}
`;

  function injectCSS() {
    if (cssDone) return;
    cssDone = true;
    const s = document.createElement('style');
    s.id = 'team-ui-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function ensurePresets() {
    const SV = J('SV');
    if (!SV) return [[], [], []];
    if (!Array.isArray(SV.presets)) SV.presets = [[], [], []];
    while (SV.presets.length < 3) SV.presets.push([]);
    return SV.presets;
  }

  function bestIds(max, pwFn) {
    const SV = J('SV'), byId = J('byId'), pOwn = pwFn || J('pOwn');
    if (!SV || !byId) return [];
    return Object.keys(SV.owned || {})
      .filter(id => byId(id))
      .sort((a, b) => (pOwn ? pOwn(b) - pOwn(a) : 0))
      .slice(0, max || 5);
  }

  function totalPower(list, pwFn) {
    const pOwn = pwFn || J('pOwn');
    if (!pOwn) return 0;
    return list.reduce((a, id) => a + (pOwn(id) | 0), 0);
  }

  function slotsHtml(list, max, removable) {
    const byId = J('byId'), pic = J('pic'), SV = J('SV'), ELS = J('ELS');
    const out = [];
    for (let i = 0; i < max; i++) {
      const id = list[i];
      const c = id && byId ? byId(id) : null;
      if (c && SV && SV.owned[id]) {
        const ec = (ELS && ELS[c.el] && ELS[c.el].c) || '#ffd166';
        out.push(`<div class="tui-slot on" style="--ec:${ec}" ${removable ? `data-tui-rm="${i}" title="Cliquer pour retirer ${esc(c.name)}"` : ''}>
          ${i === 0 ? '<span class="tui-chef">★</span>' : ''}
          ${removable ? '<span class="tui-rm">×</span>' : ''}
          ${pic ? pic(c) : ''}
          <b>${esc(c.name)}</b>
          <small>Niv. ${SV.owned[id].l}</small>
        </div>`);
      } else {
        out.push(`<div class="tui-slot empty"><span>#${i + 1}</span></div>`);
      }
    }
    return out.join('');
  }

  /* ---------- Barre compacte réutilisable dans n'importe quelle vue ---------- */
  function barre(list, max, opts) {
    injectCSS();
    const o = opts || {};
    const valid = (list || []).filter(id => J('SV') && J('SV').owned[id] && J('byId')(id)).slice(0, max || 5);
    const pow = totalPower(valid, o.pw);
    const key = o.key || 'team';
    return `<div class="tui-bar" data-tui-key="${esc(key)}">
      <div class="tui-bar-top">
        <span class="tui-bar-pow">${tImg('qg_camp')} ${pow.toLocaleString('fr-FR')} · ${valid.length}/${max || 5} dragons</span>
        <div class="tui-bar-acts">
          <button type="button" class="tui-btn" data-tui-best="${esc(key)}" data-tui-max="${max || 5}">${tImg('res_en_camp')} Meilleurs</button>
          <button type="button" class="tui-btn pri" data-tui-open="${esc(key)}" data-tui-max="${max || 5}">${tImg('qg_sanctuaire')} Choisir l’équipe</button>
        </div>
      </div>
      <div class="tui-slots" style="grid-template-columns:repeat(${Math.min(5, max || 5)},minmax(0,1fr))">${slotsHtml(valid, max || 5, false)}</div>
    </div>`;
  }

  /* ---------- Modal plein écran de sélection d'équipe ---------- */
  function renderModal() {
    if (!modalEl || !activeCtx) return;
    const SV = J('SV'), byId = J('byId'), pic = J('pic'), ELS = J('ELS'), Etoiles = window.Etoiles;
    const pw = activeCtx.pw || J('pOwn');
    const max = activeCtx.max || 5;
    const list = activeCtx.list;
    const own = Object.keys(SV.owned || {}).filter(id => byId(id));
    const eo = Object.keys(ELS || {});
    const q = query.trim().toLowerCase();

    const filtered = own.filter(id => {
      const c = byId(id);
      if (filterEl && c.el !== filterEl) return false;
      if (q && !c.name.toLowerCase().includes(q) && !(c.role || '').toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => {
      if (sortBy === 'lvl') return (SV.owned[b].l - SV.owned[a].l) || (pw(b) - pw(a));
      if (sortBy === 'star') return ((SV.owned[b].s | 0) - (SV.owned[a].s | 0)) || (pw(b) - pw(a));
      if (sortBy === 'el') return (eo.indexOf(byId(a).el) - eo.indexOf(byId(b).el)) || (pw(b) - pw(a));
      return (pw(b) - pw(a)) || (a < b ? -1 : 1);
    });

    const presets = ensurePresets();
    const pow = totalPower(list, pw);

    modalEl.innerHTML = `<div id="tui-pan">
      <div class="tui-hd">
        <h2>${esc(activeCtx.title || 'Choisir ton équipe')} (${list.length}/${max})</h2>
        <div class="tui-hd-r">
          <span class="tui-bar-pow">${tImg('qg_camp')} ${pow.toLocaleString('fr-FR')}</span>
          <button type="button" class="tui-x" data-tui-close>Fermer</button>
        </div>
      </div>

      <div class="tui-slots" style="grid-template-columns:repeat(${Math.min(5, max)},minmax(0,1fr))">${slotsHtml(list, max, true)}</div>

      <div class="tui-tools">
        <div class="tui-presets">
          ${presets.map((pr, i) => {
            const n = (pr || []).filter(id => SV.owned[id]).length;
            return `<span class="tui-pre">
              <button type="button" data-tui-pload="${i}" title="Charger l'équipe ${i + 1}">Équipe ${i + 1}${n ? ` (${n})` : ''}</button>
              <button type="button" class="tui-save" data-tui-psave="${i}" title="Sauvegarder l'équipe actuelle dans Équipe ${i + 1}">Garder</button>
            </span>`;
          }).join('')}
        </div>
        <div class="tui-bar-acts">
          <button type="button" class="tui-btn pri" data-tui-mbest>${tImg('res_en_camp')} Meilleurs ${max}</button>
          <button type="button" class="tui-btn" data-tui-mclear>Vider</button>
        </div>
      </div>

      <div class="tui-flt">
        <input type="text" class="tui-search" id="tui-q" placeholder="Rechercher un dragon…" value="${esc(query)}">
        <button type="button" class="tui-chip${!filterEl ? ' on' : ''}" data-tui-el="">Tous</button>
        ${eo.map(e => `<button type="button" class="tui-chip${filterEl === e ? ' on' : ''}" data-tui-el="${e}">${EL_ICO[e] || ''} ${esc(ELS[e].n)}</button>`).join('')}
        <button type="button" class="tui-chip${sortBy === 'power' ? ' on' : ''}" data-tui-sort="power">${tImg('qg_camp')} Puissance</button>
        <button type="button" class="tui-chip${sortBy === 'lvl' ? ' on' : ''}" data-tui-sort="lvl">Niv.</button>
        <button type="button" class="tui-chip${sortBy === 'star' ? ' on' : ''}" data-tui-sort="star">★</button>
      </div>

      <div class="tui-grid">
        ${filtered.map(id => {
          const c = byId(id);
          const pos = list.indexOf(id);
          const on = pos >= 0;
          return `<button type="button" class="tui-card${on ? ' on' : ''}" data-tui-pick="${id}">
            ${on ? `<span class="tui-pos">${pos === 0 ? '★ #1' : '#' + (pos + 1)}</span>` : ''}
            <span class="tui-eldot">${EL_ICO[c.el] || ''}</span>
            ${pic ? pic(c) : ''}
            <b>${esc(c.name)}</b>
            <small>Niv. ${SV.owned[id].l} · ${pw(id)}</small>
            ${Etoiles ? Etoiles.mini(SV.owned[id].s) : ''}
          </button>`;
        }).join('') || '<p style="color:#b8aed6;padding:18px;grid-column:1/-1;text-align:center">Aucun dragon ne correspond à ce filtre.</p>'}
      </div>

      <div class="tui-ft">
        <small${activeCtx.note ? ' style="color:#ffd166;font-weight:700"' : ' style="color:#b8aed6"'}>${esc(activeCtx.note || 'Astuce : touche un dragon pour l’ajouter ou le retirer · le 1er emplacement est le ★ Chef d’équipe.')}</small>
        <button type="button" class="tui-ok" data-tui-apply${list.length ? '' : ' disabled'}>✓ Valider (${list.length}/${max})</button>
      </div>
    </div>`;

    const inp = modalEl.querySelector('#tui-q');
    if (inp) {
      inp.addEventListener('input', e => {
        query = e.target.value;
        const pos = inp.selectionStart;
        renderModal();
        const ni = modalEl && modalEl.querySelector('#tui-q');
        if (ni) { ni.focus(); try { ni.setSelectionRange(pos, pos); } catch (er) { } }
      });
    }
  }

  function fermer() {
    if (modalEl) { modalEl.remove(); modalEl = null; }
    activeCtx = null;
  }

  function ouvrir(opts) {
    injectCSS();
    const SV = J('SV'), byId = J('byId');
    if (!SV || !byId) return;
    fermer();
    const max = (opts && opts.max) || 5;
    const initial = ((opts && opts.list) || SV.team || []).filter(id => SV.owned[id] && byId(id)).slice(0, max);
    activeCtx = {
      title: (opts && opts.title) || 'Choisir ton équipe',
      max,
      list: initial.slice(),
      pw: opts && opts.pw,
      onApply: opts && opts.onApply
    };
    filterEl = '';
    query = '';

    modalEl = document.createElement('div');
    modalEl.id = 'tui-mod';
    modalEl.addEventListener('click', e => {
      if (e.target === modalEl) return fermer();
      const b = e.target.closest('[data-tui-close],[data-tui-rm],[data-tui-pick],[data-tui-el],[data-tui-sort],[data-tui-mbest],[data-tui-mclear],[data-tui-pload],[data-tui-psave],[data-tui-apply]');
      if (!b || !activeCtx) return;
      const sfx = J('sfx');
      if (b.hasAttribute('data-tui-close')) { try { sfx && sfx('ui'); } catch (er) { } return fermer(); }
      if (b.hasAttribute('data-tui-rm')) {
        const i = +b.getAttribute('data-tui-rm');
        activeCtx.list.splice(i, 1);
        try { sfx && sfx('ui'); } catch (er) { }
        return renderModal();
      }
      if (b.hasAttribute('data-tui-pick')) {
        const id = b.getAttribute('data-tui-pick');
        const idx = activeCtx.list.indexOf(id);
        if (idx >= 0) activeCtx.list.splice(idx, 1);
        else {
          if (activeCtx.list.length >= activeCtx.max) activeCtx.list.pop();
          activeCtx.list.push(id);
        }
        try { sfx && sfx('ui'); } catch (er) { }
        return renderModal();
      }
      if (b.hasAttribute('data-tui-el')) {
        filterEl = b.getAttribute('data-tui-el') || '';
        return renderModal();
      }
      if (b.hasAttribute('data-tui-sort')) {
        sortBy = b.getAttribute('data-tui-sort') || 'power';
        return renderModal();
      }
      if (b.hasAttribute('data-tui-mbest')) {
        activeCtx.list = bestIds(activeCtx.max, activeCtx.pw);
        try { sfx && sfx('ui'); } catch (er) { }
        return renderModal();
      }
      if (b.hasAttribute('data-tui-mclear')) {
        activeCtx.list = [];
        try { sfx && sfx('ui'); } catch (er) { }
        return renderModal();
      }
      if (b.hasAttribute('data-tui-pload')) {
        const i = +b.getAttribute('data-tui-pload');
        const pr = ensurePresets()[i] || [];
        const valid = pr.filter(id => SV.owned[id] && byId(id)).slice(0, activeCtx.max);
        if (valid.length) {
          activeCtx.list = valid;
          try { sfx && sfx('ui'); } catch (er) { }
          renderModal();
        } else {
          activeCtx.note = `L’équipe ${i + 1} est vide : compose ton équipe, puis touche « Garder » à côté pour l’enregistrer.`;
          renderModal();
          activeCtx.note = '';
        }
        return;
      }
      if (b.hasAttribute('data-tui-psave')) {
        const i = +b.getAttribute('data-tui-psave');
        if (activeCtx.list.length) {
          ensurePresets()[i] = activeCtx.list.slice(0, 5);
          try { J('save')(); sfx && sfx('lvl'); } catch (er) { }
          renderModal();
        }
        return;
      }
      if (b.hasAttribute('data-tui-apply')) {
        if (!activeCtx.list.length) return;
        const chosen = activeCtx.list.slice(0, activeCtx.max);
        const cb = activeCtx.onApply;
        fermer();
        if (cb) cb(chosen);
        else {
          SV.team = chosen;
          try { J('save')(); J('render')(); } catch (er) { }
        }
        try { sfx && sfx('ui'); } catch (er) { }
      }
    });
    document.body.appendChild(modalEl);
    renderModal();
  }

  /* ---------- Gestion globale des boutons de la barre compacte ---------- */
  function bindGlobalClicks() {
    document.addEventListener('click', e => {
      const btnOpen = e.target.closest && e.target.closest('[data-tui-open]');
      if (btnOpen) {
        e.stopPropagation();
        const key = btnOpen.getAttribute('data-tui-open') || 'team';
        const max = +btnOpen.getAttribute('data-tui-max') || 5;
        const SV = J('SV');
        if (key === 'guilde' && window.Guilde && Guilde.ouvrirEquipe) return Guilde.ouvrirEquipe();
        if (key === 'team') {
          return ouvrir({
            title: 'Ton équipe principale',
            list: SV.team,
            max,
            onApply: chosen => { SV.team = chosen; J('save')(); J('render')(); }
          });
        }
        if (key === 'pvp' && SV.pvpTeam) {
          return ouvrir({
            title: 'Équipe d’Arène',
            list: SV.pvpTeam,
            max,
            onApply: chosen => { SV.pvpTeam = chosen; J('save')(); J('render')(); }
          });
        }
        // Fallback générique pour toute liste sur SV
        ouvrir({
          title: 'Choisir ton équipe',
          list: SV.team,
          max,
          onApply: chosen => { SV.team = chosen; J('save')(); J('render')(); }
        });
        return;
      }
      const btnBest = e.target.closest && e.target.closest('[data-tui-best]');
      if (btnBest) {
        e.stopPropagation();
        const key = btnBest.getAttribute('data-tui-best') || 'team';
        const max = +btnBest.getAttribute('data-tui-max') || 5;
        const SV = J('SV');
        const top = bestIds(max);
        if (!top.length) return;
        if (key === 'guilde' && window.Guilde && Guilde.appliquerEquipe) return Guilde.appliquerEquipe(top);
        SV.team = top;
        try { J('save')(); J('sfx')('ui'); J('render')(); } catch (er) { }
      }
    });
  }

  function init(ev) {
    EV = ev;
    injectCSS();
    bindGlobalClicks();
  }

  window.TeamUI = { init, barre, ouvrir, fermer, bestIds };
})();
