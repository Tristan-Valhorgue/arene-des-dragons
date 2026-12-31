/* Arène des Dragons — Boutique Premium & Paiement Stripe (window.BoutiqueStripe)
   - Onglet dédié « Offres & Gemmes » dans la Boutique :
     1. Packs Spéciaux (Bienvenue, Aventurier, Conquérant, Coffres Mythiques ×3)
     2. Packs de Gemmes (6 paliers de 0,99 € à 49,99 €)
     3. Dragons légendaires (Kaldera, Léviathan, Gaïa, Solarion, Noxar)
   - Paiement sur la page de Stripe (Checkout), ouverte par le serveur du jeu : POST /api/boutique/commande
   - Un achat est rattaché au COMPTE en ligne du joueur (il faut être connecté pour acheter). Le serveur garde la
     liste des commandes payées (GET /api/boutique/achats) ; le jeu donne les récompenses de celles qu'il n'a pas
     encore notées dans la partie (SV.achats). Fermer la page trop tôt ou changer d'appareil ne fait rien perdre.
   - Boutique fermée côté serveur (pas de clé Stripe) : les boutons affichent « Bientôt disponible ».
   - Les prix encaissés sont ceux du serveur (arene-serveur/boutique.py) ; ceux d'ici ne servent qu'à l'affichage.
*/
(function () {
  'use strict';

  let _fn = null;
  const _ = k => { try { return _fn ? _fn(k) : window[k]; } catch (e) { return undefined; } };
  const SERVEUR = 'https://arene.tcnrenov.fr';
  const estLocal = h => h === 'localhost' || h === '127.0.0.1';
  function apiBase() {   // essais : ?cs=http://127.0.0.1:<port>, seulement quand la page elle-même est en local (comme compte.js)
    try {
      const q = new URLSearchParams(location.search).get('cs');
      if (q && estLocal(location.hostname)) { const u = new window.URL(q); if (estLocal(u.hostname) && /^https?:$/.test(u.protocol)) return u.origin; }
    } catch (e) { }
    return SERVEUR;
  }
  const enLigne = () => !!(window.Compte && Compte.enLigne && Compte.enLigne());
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* État de la boutique lu sur le serveur : ouverte (null = pas encore su), mode ('reel', 'test', 'ferme'), prix en centimes */
  const ETAT = { ouverte: null, mode: '', prix: {}, su: false, quand: 0 };
  function redessine() { try { if (document.querySelector('.bs-wrap')) _('render')(); } catch (e) { } }
  async function lireEtat(force) {
    if (!force && Date.now() - ETAT.quand < 300000) return;
    ETAT.quand = Date.now();
    const avant = ETAT.ouverte + '|' + ETAT.mode + '|' + ETAT.su;
    try {
      let d;
      if (enLigne()) d = await Compte.appel('GET', '/api/boutique');
      else {
        const r = await fetch(apiBase() + '/api/boutique', { cache: 'no-store', credentials: 'omit', mode: 'cors' });
        if (r.status === 404) { const e = new Error('absent'); e.st = 404; throw e; }
        if (!r.ok) throw new Error('http');
        d = await r.json();
      }
      ETAT.ouverte = d.ouverte === true && (d.mode === 'test' || (d.mode === 'reel' && d.ventes_validees === true)); ETAT.mode = d.mode || ''; ETAT.prix = {};
      (d.offres || []).forEach(o => { ETAT.prix[o.id] = o.centimes | 0; });
      ETAT.su = true;
    } catch (e) {
      if (e && e.st === 404) { ETAT.ouverte = false; ETAT.mode = 'ferme'; }   // serveur sans boutique
      else {   // panne passagère : nouvel essai dans 30 s
        ETAT.quand = Date.now() - 270000;
        setTimeout(() => { if (document.querySelector('.bs-wrap')) lireEtat(); }, 31000);
      }
    }
    if (avant !== ETAT.ouverte + '|' + ETAT.mode + '|' + ETAT.su) redessine();
  }
  const prix = o => { const c = ETAT.prix[o.id]; return c ? (c / 100).toFixed(2).replace('.', ',') + ' €' : o.price; };
  const vendue = o => !ETAT.su || !!ETAT.prix[o.id];   // une offre que le serveur ne connaît pas n'est pas proposée
  function bouton(o, texte, deja) {
    if (deja) return '<button class="bs-btn" disabled>Déjà acheté ✓</button>';
    if (ETAT.ouverte !== true) return '<button class="bs-btn" disabled>Bientôt disponible</button>';
    return `<button class="bs-btn" data-bs-buy="${o.id}">${texte}</button>`;
  }

  const SVG_GEM = '<svg class="bs-ico" viewBox="0 0 24 24" fill="none"><polygon points="12,2 21,9 12,22 3,9" fill="#38bdf8" stroke="#e0f7ff" stroke-width="1.4" stroke-linejoin="round"/><polygon points="12,2 16,9 12,22 8,9" fill="rgba(255,255,255,.28)"/><polygon points="12,2 21,9 16,9" fill="rgba(186,230,253,.45)"/><line x1="3" y1="9" x2="21" y2="9" stroke="#e0f7ff" stroke-width="1.1" opacity=".8"/></svg>';
  const SVG_CROWN = '<svg class="bs-ico" viewBox="0 0 24 24" fill="none"><path d="M3 18L5 7l5 4 2-6 2 6 5-4 2 11H3z" fill="#ffd166" stroke="#fff4b8" stroke-width="1.4" stroke-linejoin="round"/><rect x="4" y="18.5" width="16" height="2.6" rx="1.2" fill="#f59e0b"/></svg>';
  const SVG_CHEST = '<svg class="bs-ico" viewBox="0 0 24 24" fill="none"><rect x="3" y="7" width="18" height="13" rx="3" fill="#7c2d12" stroke="#ffd166" stroke-width="1.6"/><path d="M3 12h18" stroke="#ffd166" stroke-width="2"/><rect x="10" y="10" width="4" height="4.5" rx="1" fill="#fde047"/></svg>';
  const SVG_LOCK = '<svg class="bs-ico sm" viewBox="0 0 24 24" fill="none"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="rgba(148,163,184,.25)" stroke="#94a3b8" stroke-width="1.8"/><path d="M8 11V8a4 4 0 018 0v3" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round"/></svg>';

  const SHOP_IMG = 'img/shop/';

  /* Catalogue canonique (identique côté serveur arene_serveur_stripe.py — les prix réels sont TOUJOURS vérifiés côté serveur) */
  const OFFERS = [
    /* === 1. PACKS SPÉCIAUX === */
    {
      id: 'pack_bienvenue', cat: 'pack', name: 'Pack Bienvenue', price: '1,99 €', cents: 199,
      ribbon: '1 seule fois', ribbonCol: '#ef4444', accent: '#ffd166', once: true,
      desc: '',
      perks: ['200 gemmes', '3 500 or', '2 coffres d’or'],
      rew: { gems: 200, gold: 3500, chests: { or: 2 }, epicRandom: 1 }
    },
    {
      id: 'pack_aventurier', cat: 'pack', name: 'Pack Aventurier', price: '4,99 €', cents: 499,
      accent: '#38bdf8',
      desc: '',
      perks: ['550 gemmes', '8 000 or', '3 coffres d’or', '120 énergie en Campagne et en Aventure'],
      rew: { gems: 550, gold: 8000, chests: { or: 3 }, epicRandom: 1, energy: 120 }
    },
    {
      id: 'pack_conquerant', cat: 'pack', name: 'Pack Conquérant', price: '14,99 €', cents: 1499,
      accent: '#c084fc',
      desc: '',
      perks: ['1 700 gemmes', '25 000 or', '3 coffres légendaires', '15 reliques par zone'],
      rew: { gems: 1700, gold: 25000, chests: { legende: 3 }, epicRandom: 1, relics: 15 }
    },
    {
      id: 'pack_magique_x3', cat: 'pack', name: 'Trio Coffres Mythiques', price: '19,99 €', cents: 1999,
      accent: '#f472b6',
      desc: 'Premier tirage de chaque coffre mythique, légendaire garanti. 55 % de chances de recevoir un dragon entier (50 éclats si tu les as tous), sinon 10 éclats. À 5★, conversion en gemmes ou éclats épiques.',
      perks: ['700 gemmes', '14 000 or', '3 coffres mythiques'],
      rew: { gems: 700, gold: 14000, chests: { magique: 3 }, epicRandom: 1 }
    },

    /* === 2. GEMMES === */
    { id: 'gems_100',  cat: 'gem', name: 'Poignée de Gemmes',  amount: 100,  price: '0,99 €',  cents: 99,   rew: { gems: 100 } },
    { id: 'gems_320',  cat: 'gem', name: 'Bourse de Gemmes',   amount: 320,  price: '2,99 €',  cents: 299,  rew: { gems: 320 } },
    { id: 'gems_680',  cat: 'gem', name: 'Sachet de Gemmes',   amount: 680,  price: '5,99 €',  cents: 599,  rew: { gems: 680 } },
    { id: 'gems_1500', cat: 'gem', name: 'Coffre de Gemmes',   amount: 1500, price: '11,99 €', cents: 1199, rew: { gems: 1500 } },
    { id: 'gems_3400', cat: 'gem', name: 'Trésor de Gemmes',   amount: 3400, price: '24,99 €', cents: 2499, rew: { gems: 3400 } },
    { id: 'gems_7500', cat: 'gem', name: 'Montagne de Gemmes', amount: 7500, price: '49,99 €', cents: 4999, rew: { gems: 7500 } },

    /* === 3. DRAGONS LÉGENDAIRES DIRECTS === */
    {
      id: 'dragon_kaldera', cat: 'dragon', dragonId: 'kaldera', el: 'feu', accent: '#fb923c',
      name: 'Kaldera · Légendaire', price: '9,99 €', cents: 999, ribbon: 'FEU · LÉGENDAIRE', ribbonCol: '#ea580c',
      perks: ['300 gemmes', '5 000 or'],
      rew: { dragon: 'kaldera', shardsIfOwned: 50, gems: 300, gold: 5000 }
    },
    {
      id: 'dragon_leviathan', cat: 'dragon', dragonId: 'leviathan', el: 'eau', accent: '#38bdf8',
      name: 'Léviathan · Légendaire', price: '9,99 €', cents: 999, ribbon: 'EAU · LÉGENDAIRE', ribbonCol: '#0284c7',
      perks: ['300 gemmes', '5 000 or'],
      rew: { dragon: 'leviathan', shardsIfOwned: 50, gems: 300, gold: 5000 }
    },
    {
      id: 'dragon_gaia', cat: 'dragon', dragonId: 'gaia', el: 'nature', accent: '#4ade80',
      name: 'Gaïa · Légendaire', price: '9,99 €', cents: 999, ribbon: 'NATURE · LÉGENDAIRE', ribbonCol: '#16a34a',
      perks: ['300 gemmes', '5 000 or'],
      rew: { dragon: 'gaia', shardsIfOwned: 50, gems: 300, gold: 5000 }
    },
    {
      id: 'dragon_solarion', cat: 'dragon', dragonId: 'solarion', el: 'lumiere', accent: '#ffd166',
      name: 'Solarion · Légendaire', price: '12,99 €', cents: 1299, ribbon: 'LUMIÈRE · LÉGENDAIRE', ribbonCol: '#d97706',
      perks: ['400 gemmes', '8 000 or', '1 Coffre d’or'],
      rew: { dragon: 'solarion', shardsIfOwned: 50, gems: 400, gold: 8000, chests: { or: 1 } }
    },
    {
      id: 'dragon_noxar', cat: 'dragon', dragonId: 'noxar', el: 'ombre', accent: '#c084fc',
      name: 'Noxar · Légendaire', price: '12,99 €', cents: 1299, ribbon: 'OMBRE · LÉGENDAIRE', ribbonCol: '#7c3aed',
      perks: ['400 gemmes', '8 000 or', '1 Coffre d’or'],
      rew: { dragon: 'noxar', shardsIfOwned: 50, gems: 400, gold: 8000, chests: { or: 1 } }
    }
  ];

  const byOfferId = id => OFFERS.find(o => o.id === id);

  /* Ce que CE joueur recevra vraiment (mêmes règles que grantOffer) : à 5★, addSh change chaque lot de 10 éclats en 8 gemmes. */
  const epiques = () => (_('R') || []).filter(c => !c.npc && !c.djOnly && !c.x && c.rar === 'E');
  const enGemmes = n => Math.floor(n / 10) * 8;
  function etatDragon(o) {   // 'neuf', 'eclats' (déjà possédé) ou 'max' (déjà à 5★)
    const SV = _('SV'), d = SV && SV.owned && SV.owned[o.dragonId];
    return !d ? 'neuf' : (d.s | 0) >= 5 ? 'max' : 'eclats';
  }
  function perksDe(o) {
    const l = (o.perks || []).slice(), r = o.rew || {}, SV = _('SV') || {}, own = SV.owned || {};
    if (r.epicRandom) {
      const E = epiques();
      l.push(E.some(c => !own[c.id]) ? '1 dragon épique que tu n’as pas encore'
        : E.every(c => (own[c.id].s | 0) >= 5) ? `${enGemmes(30)} gemmes (tes dragons épiques sont tous à 5★)`
        : '30 éclats d’un dragon épique (surplus en réserve après la limite du jour)' + (E.some(c => (own[c.id].s | 0) >= 5) ? `, ou ${enGemmes(30)} gemmes s’il est à 5★` : ''));
    }
    if (r.dragon) {
      const c = _('byId') && _('byId')(r.dragon), n = c ? c.name : o.name, e = etatDragon(o), q = r.shardsIfOwned || 50;
      const disponible = e === 'eclats' ? Math.min(q, Economie.quota(SV, r.dragon).reste) : q;
      l.unshift(e === 'neuf' ? `Le dragon ${n}` : e === 'max' ? `${enGemmes(q)} gemmes (${n} est déjà à 5★)` : `${q} éclats de ${n} · ${disponible} maintenant, ${q - disponible} en réserve`);
    }
    return l;
  }

  /* =================== STYLES =================== */
  function injectCSS() {
    if (document.getElementById('bs-css')) return;
    const st = document.createElement('style');
    st.id = 'bs-css';
    st.textContent = `
      .bs-btn{width:100%;padding:12px 14px;border-radius:13px;border:1px solid rgba(255,248,200,.72);background:linear-gradient(180deg,#ffe899 0%,#f7be38 52%,#df8b12 100%);color:#1c0e02;font:900 14.5px/1 Inter,sans-serif;letter-spacing:.2px;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.7),0 6px 18px rgba(245,158,11,.36);transition:transform .14s ease,filter .14s ease,box-shadow .14s ease}
      .bs-btn:hover:not(:disabled){filter:brightness(1.08);transform:translateY(-2px);box-shadow:inset 0 1px 0 rgba(255,255,255,.85),0 10px 24px rgba(245,158,11,.48)}
      .bs-btn:active:not(:disabled){transform:translateY(0) scale(.98)}
      .bs-btn:disabled{opacity:.48;cursor:not-allowed;filter:grayscale(.6)}

      .bs-stripe-foot{display:flex;align-items:center;justify-content:center;gap:8px;font-size:12px;color:#b2a8d2;padding:12px 16px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09)}
      .bs-ov{position:fixed;inset:0;z-index:2147483200;background:rgba(8,5,18,.84);backdrop-filter:blur(7px);display:flex;align-items:center;justify-content:center;padding:16px}
      .bs-mod{width:min(450px,94vw);background:radial-gradient(circle at 50% 0%,rgba(255,209,102,.18),transparent 52%),linear-gradient(165deg,#28164d,#120a24);border:2px solid #ffd166;border-radius:22px;padding:24px;box-shadow:0 22px 60px rgba(0,0,0,.7);color:#fff;text-align:center;display:flex;flex-direction:column;gap:12px}
      html.rot .bs-mod{width:min(450px,calc(var(--vw)*94));max-height:calc(var(--zh) - 24px);overflow:auto;box-sizing:border-box}
      .bs-mod h3{margin:0;font:400 25px/1.1 Anton,Impact,sans-serif;color:#ffd166;letter-spacing:.6px}
      .bs-mod p{margin:0;font-size:13.5px;color:#ddd6f3;line-height:1.45}
      .bs-mod-rew{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:4px 0}
      .bs-mod-rew span{padding:6px 12px;border-radius:99px;background:rgba(255,209,102,.14);border:1px solid rgba(255,209,102,.45);font:800 13px Inter,sans-serif;color:#fff4c2}
      .bs-mod .bs-row{display:flex;gap:10px;justify-content:center;margin-top:6px}
      .bs-mod .bs-cancel{padding:11px 16px;border-radius:13px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:#e2dcf5;font:700 13px Inter,sans-serif;cursor:pointer}
      .bs-mod{max-height:90dvh;overflow:auto}
    `;
    document.head.appendChild(st);
  }

  /* =================== RENDU ONGLET BOUTIQUE =================== */
  function alreadyBought(id) {
    const SV = _('SV');
    return !!(SV && SV.stripeBought && SV.stripeBought[id]);
  }

  // The gallery is a preview only. Checkout still uses the selected offer ID.
  const films = {
    pack_bienvenue:'film_bienvenue', pack_aventurier:'film_aventurier',
    pack_conquerant:'film_conquerant', pack_magique_x3:'film_magique_x3'
  };
  const filmOf = o => o.dragonId ? 'portrait_' + o.dragonId : films[o.id];
  const shelves = {pack:'Packs royaux',dragon:'Dragons',gem:'Gemmes'};
  const chosen = {};
  let shelf = 'pack', paused = false;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const titleOf = o => o.dragonId ? (_('byId')?.(o.dragonId)?.name || o.name.split(' · ')[0]) :
    o.amount ? o.amount.toLocaleString('fr-FR') + ' gemmes' : o.name;
  const posterOf = o => filmOf(o) ? SHOP_IMG + filmOf(o) + '.webp' : 'img/cine/c04_1.webp';
  const thumbOf = o => o.dragonId ? 'img/dragons/'+o.dragonId+'-bd.webp' : SHOP_IMG+o.id+'.webp';
  const available = cat => OFFERS.filter(o => o.cat===cat && vendue(o));
  function gallery(){
    const cats = Object.keys(shelves).filter(c=>available(c).length);
    if (!cats.length) return '<p>Les offres sont momentanément indisponibles.</p>';
    if (!cats.includes(shelf)) shelf=cats[0];
    const list=available(shelf), o=list.find(x=>x.id===chosen[shelf]) || list[0];
    chosen[shelf]=o.id;
    const film=filmOf(o), pack=shelf==='pack', gem=shelf==='gem';
    const rewards=perksDe(o), bonus=pack?rewards.pop():'';
    const dragon=o.dragonId && rewards.shift();
    const bought=o.once && alreadyBought(o.id);
    const auto=film && !paused && !reduced() && !navigator.connection?.saveData;
    const tagline=pack?(o.once?'Offre unique':'Collection royale'):gem?o.name:o.ribbon;
    const controls=film?`<div class="tr-controls">
      <button data-tr="play" aria-label="${auto?'Pause':'Lecture'}">${auto?'Ⅱ':'▶'}</button>
      <button data-tr="cinema">⛶ &nbsp; Cinéma</button></div>`:'';
    return `<div class="tr-top">
      <nav aria-label="Rayons">${cats.map(c=>`<button data-tr="shelf" data-key="${c}" aria-pressed="${c===shelf}">${shelves[c]}</button>`).join('')}</nav>
      <span>${SVG_GEM} ${((_('SV')||{}).gems|0).toLocaleString('fr-FR')}</span></div>
      <section class="tr-stage tr-${shelf}" style="--tone:${o.accent||'#70dbff'}">
        <div class="tr-world">
          <img class="tr-bg" src="${posterOf(o)}" alt="">
          ${film?`<video muted playsinline disablepictureinpicture preload="none" data-src="${SHOP_IMG}${film}.mp4?v=324" ${auto?`src="${SHOP_IMG}${film}.mp4?v=324" autoplay`:''}></video>`:''}
        </div>
        ${!o.dragonId && !film?`<img class="tr-treasure" alt="" src="${thumbOf(o)}">`:''}
        ${controls}
        <div class="tr-story" aria-live="polite">
          <div class="tr-kicker">${tagline}</div>
          <h2>${esc(titleOf(o))}</h2>
          <div class="tr-rule"><i></i></div>
          ${dragon?`<p class="tr-bonus">${etatDragon(o)==='neuf'?'Niveau 1 · Sans étoile':esc(dragon)}</p>`:''}
          ${gem?'':`<div class="tr-money"><b>${SVG_GEM} ${rewards[0]}</b><b><i></i>${rewards[1]}</b></div>
          <div class="tr-items">${rewards.slice(2).map(p=>`<div>${esc(p)}</div>`).join('')}</div>`}
          ${bonus?`<p class="tr-bonus">✦ &nbsp;${esc(bonus)}</p>`:''}
          ${o.desc?`<details><summary>Chances de tirage</summary>${esc(o.desc)}</details>`:''}
          ${gem?'':`<button class="tr-guide" data-tr="guide">${pack?'Voir les dragons possibles':'Découvrir ses compétences'} &nbsp; ›</button>`}
          <div class="tr-action">${bouton(o, (o.dragonId && etatDragon(o)==='neuf'?'Invoquer':'Obtenir')+' &nbsp; · &nbsp; '+prix(o), bought)}
          ${!ETAT.ouverte||bought?`<strong>${prix(o)}</strong>`:''}</div>
        </div>
      </section>
      <div class="tr-rail">
        ${list.map(item=>`<button data-tr="pick" data-key="${item.id}" aria-pressed="${item===o}" style="--tone:${item.accent||'#7ce6ff'}">
          <img alt="" src="${thumbOf(item)}"><span>${esc(titleOf(item).replace(/^Pack /,''))}<small>${prix(item)}</small></span>
        </button>`).join('')}
      </div>`;
  }
  function renderTab() {
    injectCSS();
    lireEtat();
    if (Date.now() - derniereVerif > 60000) { derniereVerif = Date.now(); setTimeout(verifierAchats, 400); }
    return `<div class="bs-wrap">
      ${ETAT.mode==='test'?'<div class="tr-notice">Mode essai · Carte de test Stripe uniquement</div>':''}
      <div class="tr-gallery">${gallery()}</div>
      <div class="tr-terms">${SVG_LOCK} ${ETAT.ouverte===true?'Boutique Areneddra · Paiement via Stripe · Achat lié à ton compte · <a href="cgv.html" target="_blank" rel="noopener">Conditions de vente</a>':'Boutique Areneddra · Achats indisponibles pour le moment'}
      <br>Les scènes illustrent l’univers du jeu. Seules les récompenses indiquées sont incluses.<br><a href="https://areneddra.fr/vendeur.html" target="_blank" rel="noopener nofollow" style="font-size:9px;opacity:.75">Infos du vendeur</a></div>
    </div>`;
  }
  function playClip(v){
    if (!v.src) v.src=v.dataset.src;
    v.muted=true;
    if(v.ended) v.currentTime=0;
    v.play().catch(()=>updatePlayer(v));
  }
  function updatePlayer(v){
    const button=v.closest('.tr-stage, .tr-film')?.querySelector('[data-tr="play"]');
    if(!button)return;
    const stopped=v.paused||v.ended;
    button.textContent=v.ended?'↻':stopped?'▶':'Ⅱ';
    button.setAttribute('aria-label',v.ended?'Revoir':stopped?'Lecture':'Pause');
    if(v.currentTime>0||!stopped)v.classList.add('visible');
  }
  for(const name of ['playing','pause','ended','error'])document.addEventListener(name,e=>{
    const v=e.target;
    if(!v.matches?.('video[data-src]'))return;
    if(name==='error'){
      v.classList.remove('visible');
      const area=v.closest('.tr-stage, .tr-film');
      if(area)area.querySelector('[data-tr="play"]').disabled=true;
    }else updatePlayer(v);
  },true);
  /* v319 : le jeu redessine parfois tout l'écran (app.innerHTML). La vidéo de la scène était alors recréée et repartait de zéro :
     la nouvelle reprend où l'ancienne en était (même film, redessin dans la seconde et demie). */
  let suite={src:'',t:0,at:0};
  document.addEventListener('timeupdate',e=>{
    const v=e.target;
    if(v.matches?.('.tr-stage video[data-src]'))suite={src:v.dataset.src,t:v.currentTime,at:performance.now()};
  },true);
  document.addEventListener('loadedmetadata',e=>{
    const v=e.target;
    if(v.matches?.('.tr-stage video[data-src]')&&v.dataset.src===suite.src&&suite.t>.4&&performance.now()-suite.at<1500&&v.currentTime<.3&&suite.t<v.duration-.3)
      try{v.currentTime=suite.t}catch(x){}
  },true);
  function cinema(root,v){
    if(!window.HTMLDialogElement)return;   /* v319 : pas de fenêtre <dialog> sur ce navigateur : le film reste dans la scène */
    v.pause();
    const dlg=document.createElement('dialog');
    dlg.className='tr-film';
    dlg.setAttribute('aria-label','Aperçu cinématique');
    dlg.innerHTML=`<video playsinline muted poster="${root.querySelector('.tr-bg').src}" data-src="${v.dataset.src}"></video>
      <div class="tr-controls"><button data-tr="play" aria-label="Pause">Ⅱ</button><button data-tr="close">Fermer ×</button></div>`;
    document.body.append(dlg);
    const clip=dlg.querySelector('video');
    dlg.addEventListener('close',()=>{clip.pause();dlg.remove()},{once:true});
    dlg.addEventListener('keydown',e=>e.stopPropagation());
    dlg.showModal(); playClip(clip);
  }
  function guide(root){
    const o=byOfferId(chosen[shelf]), own=_('SV')?.owned||{};
    const pool=o.dragonId?[_('byId')?.(o.dragonId)].filter(Boolean):epiques();
    const missing=pool.filter(c=>!own[c.id]);
    const choices=missing.length?missing:pool;
    if(!choices.length||!window.HTMLDialogElement)return;
    root.querySelector('video')?.pause();
    const dlg=document.createElement('dialog');
    dlg.className='tr-guidebook';
    dlg.setAttribute('aria-label','Grimoire des dragons');
    dlg.innerHTML=`<form method="dialog"><button aria-label="Fermer">×</button></form>
      <section></section>
      ${o.dragonId?'':`<footer><p>${missing.length?'Un de ces dragons épiques est tiré au hasard.':'Collection complète · '+esc(perksDe(o).pop())}</p>
      <nav aria-label="Dragons épiques">${choices.map((c,i)=>`<button data-page="${i}"><img src="img/dragons/${c.id}-pp.webp" alt="">${esc(c.name)}</button>`).join('')}</nav></footer>`}`;
    function page(i){
      const c=choices[i], skills=[c.basic,c.special,c.ult,c.passive];
      dlg.querySelector('section').innerHTML=`<img class="tr-portrait" src="img/dragons/${c.id}-bd.webp" alt="">
        <article><small>${esc(c.role)} · ${esc(c.cls)}</small><h2>${esc(c.name)}</h2>
        ${skills.map((skill,j)=>skill?`<p><b>${esc(skill.n)}</b><em>${['Attaque','Spéciale','Ultime','Passif'][j]}</em><br>${esc(skill.d)}</p>`:'').join('')}</article>`;
      dlg.querySelectorAll('[data-page]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.page===i));
    }
    dlg.addEventListener('click',e=>{
      const btn=e.target.closest('[data-page]');
      if(btn){page(+btn.dataset.page);dlg.scrollTop=0}
    });
    dlg.addEventListener('keydown',e=>e.stopPropagation());
    dlg.addEventListener('close',()=>dlg.remove(),{once:true});
    page(0);document.body.append(dlg);dlg.showModal();
  }
  function select(root,action,key,focus){
    if(action==='shelf')shelf=key;else chosen[shelf]=key;
    root.querySelector('video')?.pause();
    root.innerHTML=gallery();
    const btn=root.querySelector('[data-tr="'+action+'"][aria-pressed=true]');
    if(focus)btn?.focus({preventScroll:true});
    const rail=root.querySelector('.tr-rail'), active=rail?.querySelector('[aria-pressed=true]');
    if(active)rail.scrollLeft=active.offsetLeft-(rail.clientWidth-active.offsetWidth)/2;
  }
  document.addEventListener('click',e=>{
    const btn=e.target.closest?.('[data-tr]');
    if(!btn)return;
    const root=btn.closest('.tr-gallery, .tr-film'), action=btn.dataset.tr;
    if(!root)return;
    const v=root.querySelector('video');
    if(action==='guide')return guide(root);
    if(action==='close')return root.close();
    if(action==='cinema')return cinema(root,v);
    if(action==='play'){
      if(v.paused){paused=false;playClip(v)}else{paused=true;v.pause()}
      return;
    }
    if(btn.getAttribute('aria-pressed')!=='true')select(root,action,btn.dataset.key,true);
  });
  document.addEventListener('keydown',e=>{
    const btn=e.target.closest?.('.tr-rail button,.tr-top nav button');
    if(!btn||!['ArrowRight','ArrowLeft'].includes(e.key))return;
    e.preventDefault();
    const next=e.key==='ArrowRight'?btn.nextElementSibling||btn.parentElement.firstElementChild:btn.previousElementSibling||btn.parentElement.lastElementChild;
    next.click();
    if(next.isConnected)next.focus();
  });
  let touch;
  document.addEventListener('touchstart',e=>{
    const stage=e.target.closest?.('.tr-stage');
    touch=stage && !e.target.closest('button,details') && e.touches.length===1 ? {stage,x:e.touches[0].clientX,y:e.touches[0].clientY}:null;
  },{passive:true});
  document.addEventListener('touchend',e=>{
    const t=touch;touch=null;
    if(!t?.stage.isConnected || e.touches.length)return;
    let dx=e.changedTouches[0].clientX-t.x, dy=e.changedTouches[0].clientY-t.y;
    if(document.documentElement.classList.contains('rot'))[dx,dy]=[dy,-dx];   /* v319 : jeu tourné (téléphone tenu debout), les axes du doigt aussi */
    if(Math.abs(dx)<55||Math.abs(dx)<Math.abs(dy)*1.6)return;
    const root=t.stage.closest('.tr-gallery'), list=available(shelf);
    const i=list.findIndex(o=>o.id===chosen[shelf]);
    select(root,'pick',list[(i+list.length+(dx<0?1:-1))%list.length].id,false);
  },{passive:true});

  /* =================== MODALES & CHECKOUT STRIPE =================== */
  function showModal(title, bodyHtml, btnLabel, onOk) {
    injectCSS();
    const old = document.getElementById('bs-modal');
    if (old) old.remove();
    const ov = document.createElement('div');
    ov.id = 'bs-modal';
    ov.className = 'bs-ov';
    ov.innerHTML = `<div class="bs-mod">
      <h3>${title}</h3>
      ${bodyHtml}
      <div class="bs-row">
        ${onOk ? `<button class="bs-cancel" id="bs-m-no">Annuler</button>` : ''}
        <button class="bs-btn" style="max-width:220px" id="bs-m-ok">${btnLabel || 'Fermer'}</button>
      </div>
    </div>`;
    document.body.appendChild(ov);
    const close = () => ov.remove();
    ov.addEventListener('click', e => { if (e.target === ov) close(); });
    const no = ov.querySelector('#bs-m-no');
    if (no) no.onclick = close;
    ov.querySelector('#bs-m-ok').onclick = () => {
      if (onOk) onOk(ov);
      else close();
    };
  }

  /* =================== ACHAT (rattaché au compte en ligne) =================== */
  const MSG = {
    reseau: 'Impossible de joindre le serveur du jeu. Vérifie ta connexion et réessaie.',
    boutique_fermee: 'La boutique n’est pas encore ouverte.',
    trop_de_requetes: 'Trop de demandes d’un coup : patiente une minute.'
  };
  const message = er => esc((er && (MSG[er.code] || er.msg)) || 'Le paiement n’a pas pu démarrer. Réessaie dans un moment.');
  const CGV = '<a href="cgv.html" target="_blank" rel="noopener" style="color:#9beeff">conditions de vente</a>';

  function demandeCompte() {
    showModal(
      'Un compte pour acheter',
      '<p>Tes achats sont rattachés à ton <b>compte en ligne</b> : tu les retrouves sur tous tes appareils, même si tu vides ton navigateur.</p><p>Crée ton compte (un nom et un mot de passe, c’est gratuit) ou connecte-toi, puis reviens dans la Boutique.</p>',
      'Ouvrir mon compte',
      ov => { ov.remove(); try { _('leave')('compte'); } catch (e) { } }
    );
  }

  async function startCheckout(offerId) {
    const offer = byOfferId(offerId);
    if (!offer) return;
    if (offer.once && alreadyBought(offer.id)) return;
    if (!enLigne()) { demandeCompte(); return; }

    const perksHtml = offer.perks
      ? `<div class="bs-mod-rew">${perksDe(offer).map(p => `<span>${p}</span>`).join('')}</div>`
      : `<div class="bs-mod-rew"><span>+${offer.rew.gems.toLocaleString('fr-FR')} gemmes</span></div>`;

    showModal(
      `${offer.name} · ${prix(offer)}`,
      `<p>Tu vas payer sur la page sécurisée de <b>Stripe</b>, puis revenir dans le jeu : tes récompenses arrivent tout de suite sur ton compte.</p>${perksHtml}<label class="bs-ck" style="display:flex;gap:9px;align-items:flex-start;text-align:left;font-size:12.5px;line-height:1.35;margin:10px 4px 2px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.06);cursor:pointer"><input type="checkbox" id="bs-renonce" style="flex:none;width:18px;height:18px;margin:1px 0 0;accent-color:#ffd166"><span>Je demande à recevoir ce contenu numérique <b>tout de suite</b> et je renonce à mon droit de rétractation de 14 jours. Voir les ${CGV}.</span></label>`,
      `Payer ${prix(offer)}`,
      async (ov) => {
        const okBtn = ov.querySelector('#bs-m-ok'), ck = ov.querySelector('#bs-renonce');
        if (!ck || !ck.checked) {   // pas d'accord exprès : on ne part pas chez Stripe
          const l = ov.querySelector('.bs-ck');
          if (l) { l.style.outline = '2px solid #ffd166'; l.style.background = 'rgba(255,209,102,.16)'; }
          return;
        }
        okBtn.disabled = true;
        okBtn.textContent = 'Ouverture du paiement…';
        try {
          const d = await Compte.appel('POST', '/api/boutique/commande', { offre: offer.id, retour: location.origin + location.pathname, renonce: true });
          if (!d || !/^https:\/\/checkout\.stripe\.com\//.test(d.url || '')) throw new Error('adresse');
          retient(d.commande);
          window.location.href = d.url;
        } catch (er) {
          ov.remove();
          if (er && (er.code === 'hors' || er.code === 'session')) { demandeCompte(); return; }
          if (er && er.code === 'boutique_fermee') { ETAT.ouverte = false; redessine(); }
          showModal('Paiement indisponible', `<p>${message(er)}</p>`, 'OK');
        }
      }
    );
    {   // le bouton reste pâle tant que la case n'est pas cochée
      const ov = document.getElementById('bs-modal'), ck = ov && ov.querySelector('#bs-renonce'), ok = ov && ov.querySelector('#bs-m-ok');
      if (ck && ok) { ok.style.opacity = '.5'; ck.onchange = () => { ok.style.opacity = ck.checked ? '' : '.5'; }; }
    }
  }

  /* =================== LIVRAISON DES RÉCOMPENSES APRÈS PAIEMENT =================== */
  function grantOffer(offerId, achatId) {
    const offer = byOfferId(offerId);
    const SV = _('SV'), CH = _('CH'), R = _('R'), byId = _('byId'), addSh = _('addSh'), save = _('save'), sfx = _('sfx'), render = _('render');
    if (!offer || !SV) return [];
    if (!SV.achats || typeof SV.achats !== 'object') SV.achats = {};
    if (achatId && SV.achats[achatId]) return [];   // déjà donné dans cette partie
    if (achatId) SV.achats[achatId] = 1;
    if (offer.once) {
      SV.stripeBought = SV.stripeBought || {};
      SV.stripeBought[offer.id] = 1;
    }

    const r = offer.rew || {};
    const recap = [];
    const tente = f => { try { f(); } catch (e) { try { console.warn('[boutique] récompense non donnée', e); } catch (e2) { } } };
    const eclats = (id, n, nom) => {
      const avant = Economie.quota(SV,id).reserve;
      const g0 = SV.gems | 0; addSh(id, n); const dg = (SV.gems | 0) - g0;
      const attente = Economie.quota(SV,id).reserve - avant;
      recap.push(`+${n} éclats de ${nom}` + (attente ? ` · ${n - attente} maintenant, ${attente} en réserve dans Mes dragons` : '') + (dg > 0 ? ` (au-delà de 5★ : changés en ${dg} gemmes)` : ''));
    };

    tente(() => {
    if (r.gems) { SV.gems = (SV.gems | 0) + r.gems; recap.push(`+${r.gems.toLocaleString('fr-FR')} gemmes`); }
    });
    tente(() => {
    if (r.gold) { SV.gold = (SV.gold | 0) + r.gold; recap.push(`+${r.gold.toLocaleString('fr-FR')} or`); }
    });
    tente(() => {
    if (r.chests) {
      SV.chests = SV.chests || {};
      Object.entries(r.chests).forEach(([k, n]) => {
        SV.chests[k] = (SV.chests[k] | 0) + n;
        const cn = (CH && CH[k] && CH[k].n) || ('Coffre ' + k);
        recap.push(`+${n} ${cn}`);
      });
    }
    });
    tente(() => {
    if (r.energy && window.EnergieReliques && EnergieReliques.addEnergy) {
      EnergieReliques.addEnergy('camp', r.energy);
      EnergieReliques.addEnergy('cav', r.energy);
      recap.push(`+${r.energy} Énergie Campagne & Aventure`);
    } else if (r.energy && SV.en2) {
      SV.en2.camp = (SV.en2.camp | 0) + r.energy;
      SV.en2.cav = (SV.en2.cav | 0) + r.energy;
      recap.push(`+${r.energy} Énergie Campagne & Aventure`);
    }
    });
    tente(() => {
    if (r.relics) {
      ['cav', 'cote', 'vol'].forEach(k => {   // reliques de maîtrise (SV.mrel, tenu par energie_reliques.js)
        if (window.EnergieReliques && EnergieReliques.addRelic) EnergieReliques.addRelic(k, r.relics);
        else { if (!SV.mrel || typeof SV.mrel !== 'object') SV.mrel = {}; SV.mrel[k] = (SV.mrel[k] | 0) + r.relics; }
      });
      recap.push(`+${r.relics} Reliques (Caverne, Côte, Volcan)`);
    }
    });
    tente(() => {
    if (r.epicRandom && R) {
      const pool = epiques();
      const unowned = pool.filter(c => !SV.owned[c.id]);
      const pick = (unowned.length ? unowned : pool)[Math.floor(Math.random() * (unowned.length ? unowned.length : pool.length))];
      if (pick) {
        if (!SV.owned[pick.id]) {
          SV.owned[pick.id] = { l: 1, s: 0 };
          if (window.DeblocDragon) DeblocDragon.file(pick.id);
          recap.push(`Dragon Épique : ${pick.name}`);
        } else if (addSh) {
          eclats(pick.id, 30, pick.name);
        }
      }
    }
    });
    tente(() => {
    if (r.dragon) {
      const c = byId && byId(r.dragon);
      if (!SV.owned[r.dragon]) {
        SV.owned[r.dragon] = { l: 1, s: 0 };
        if (window.DeblocDragon) DeblocDragon.file(r.dragon);
        recap.push(`Dragon Légendaire : ${c ? c.name : r.dragon}`);
      } else if (addSh) {
        eclats(r.dragon, r.shardsIfOwned || 50, c ? c.name : r.dragon);
      }
    }

    });

    tente(() => { if (save) save(); });
    tente(() => { if (sfx) sfx('win'); });
    tente(() => { if (render) render(); });
    if (!recap.length) recap.push(offer.name);
    return recap;
  }

  /* Les commandes payées du compte que cette partie n'a pas encore reçues : on les donne. Jamais en plein combat. */
  let enCours = false, derniereVerif = 0;
  const CLE_CMD = 'arene-boutique-commande', BON_ID = /^a[0-9a-f]{16}$/;
  const retient = id => { try { if (BON_ID.test(id || '')) localStorage.setItem(CLE_CMD, id); } catch (e) { } };
  const retenue = () => { try { const v = localStorage.getItem(CLE_CMD) || ''; return BON_ID.test(v) ? v : ''; } catch (e) { return ''; } };
  const oublie = () => { try { localStorage.removeItem(CLE_CMD); } catch (e) { } };
  const occupe = () => { try { const S = _('S'); return !!S && ['battle', 'open', 'draft'].indexOf(S.screen) >= 0; } catch (e) { return false; } };
  async function verifierAchats() {
    if (enCours || !enLigne()) return null;
    if (occupe()) { setTimeout(verifierAchats, 20000); return null; }
    enCours = true; derniereVerif = Date.now();
    try {
      const cmd = retenue();
      const d = await Compte.appel('GET', '/api/boutique/achats' + (cmd ? '?commande=' + cmd : ''));
      const SV = _('SV');
      if (cmd && d && (!d.attente || (d.achats || []).some(a => a && a.id === cmd))) oublie();
      if (!SV || occupe()) return d;
      const recap = [];
      (d.achats || []).forEach(a => {
        if (a && a.id && !(SV.achats && SV.achats[a.id]) && byOfferId(a.offre)) recap.push(...grantOffer(a.offre, a.id));
      });
      if (recap.length) {
        showModal(
          'Merci pour ton achat !',
          `<p>Tes récompenses ont été ajoutées à ton compte :</p><div class="bs-mod-rew">${recap.map(x => `<span>${esc(x)}</span>`).join('')}</div>`,
          'Génial !'
        );
      }
      return d;
    } catch (e) {
      return null;
    } finally {
      enCours = false;
    }
  }

  const pause = ms => new Promise(r => setTimeout(r, ms));
  async function checkStripeReturn() {
    const params = new URLSearchParams(window.location.search);
    const p = params.get('paiement'), cmd = params.get('commande');
    if (p === 'ok') retient(cmd);
    if (p) {   // nettoie l'adresse tout de suite (pas de redéclenchement au rechargement), sans toucher aux autres réglages
      params.delete('paiement'); params.delete('commande');
      const q = params.toString();
      history.replaceState({}, '', window.location.pathname + (q ? '?' + q : ''));
    }
    if (p === 'annule') {
      oublie();
      showModal('Paiement annulé', '<p>Rien n’a été débité. Tu peux revenir dans la Boutique quand tu veux.</p>', 'OK');
      return;
    }
    if (p !== 'ok') { setTimeout(verifierAchats, 6000); return; }   // visite ordinaire : rattrape un achat pas encore reçu

    showModal('Paiement reçu', '<p>Vérification en cours, un instant…</p>', 'Fermer');
    for (let i = 0; i < 8; i++) {
      await pause(i ? 2500 : 1200);
      if (!enLigne()) continue;
      const d = await verifierAchats();
      const SV = _('SV');
      if (cmd && SV && SV.achats && SV.achats[cmd]) return;   // donné : la fenêtre « Merci » est affichée
      if (d && !d.attente) break;
    }
    if (!enLigne()) {
      showModal('Connecte-toi pour recevoir ton achat', '<p>Ton achat est rattaché à ton compte en ligne. Connecte-toi : tes récompenses arriveront toutes seules.</p>', 'Ouvrir mon compte',
        ov => { ov.remove(); try { _('leave')('compte'); } catch (e) { } });
      return;
    }
    showModal('Paiement en cours de validation', '<p>Ton paiement n’est pas encore confirmé. Rien n’est perdu : l’achat est rattaché à ton compte, et tes récompenses arriveront toutes seules dès qu’il sera validé (rouvre la Boutique dans un instant).</p>', 'OK');
  }

  /* Relit les achats tout seul : juste après une connexion au compte, puis toutes les 5 minutes (jamais en combat). */
  let etaitEnLigne = false;
  setInterval(() => {
    const l = enLigne();
    if (l && !occupe() && (!etaitEnLigne || Date.now() - derniereVerif > 300000)) verifierAchats();
    etaitEnLigne = l;
  }, 15000);

  /* Clic délégué sur les boutons d'achat */
  document.addEventListener('click', e => {
    const btn = e.target && e.target.closest && e.target.closest('[data-bs-buy]');
    if (!btn) return;
    e.preventDefault();
    startCheckout(btn.getAttribute('data-bs-buy'));
  });

  window.BoutiqueStripe = {
    init(fn) { _fn = fn; setTimeout(checkStripeReturn, 600); setTimeout(lireEtat, 1500); },
    renderTab,
    OFFERS,
    startCheckout,
    checkStripeReturn,
    verifierAchats,
    etat: () => ({ ouverte: ETAT.ouverte, mode: ETAT.mode }),
    vend: id => ETAT.ouverte === true && OFFERS.some(o => o.dragonId === id && vendue(o))
  };
})();
