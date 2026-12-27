/* Arène des Dragons — Boutique Premium & Paiement Stripe (window.BoutiqueStripe)
   - Onglet dédié « Offres & Gemmes » dans la Boutique :
     1. Packs Spéciaux (Bienvenue, Aventurier, Conquérant, Coffres Magiques ×3)
     2. Packs de Gemmes (6 paliers de 0,99 € à 49,99 €)
     3. Dragons Légendaires Directs (Kaldera, Léviathan, Gaïa, Solarion, Noxar)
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
      ETAT.ouverte = !!d.ouverte; ETAT.mode = d.mode || ''; ETAT.prix = {};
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
      desc: 'Idéal pour démarrer fort dès ce soir',
      perks: ['150 gemmes', '2 500 or', '1 Coffre d’or'],
      rew: { gems: 150, gold: 2500, chests: { or: 1 }, epicRandom: 1 }
    },
    {
      id: 'pack_aventurier', cat: 'pack', name: 'Pack Aventurier', price: '4,99 €', cents: 499,
      accent: '#38bdf8',
      desc: 'Ressources + énergie pour enchaîner les modes',
      perks: ['450 gemmes', '6 000 or', '2 Coffres d’or', '+120 Énergie Campagne & Aventure'],
      rew: { gems: 450, gold: 6000, chests: { or: 2 }, energy: 120 }
    },
    {
      id: 'pack_conquerant', cat: 'pack', name: 'Pack Conquérant', price: '14,99 €', cents: 1499,
      accent: '#c084fc',
      desc: 'Gros boost de puissance & Maîtrise',
      perks: ['1 400 gemmes', '20 000 or', '2 Coffres Légendaires', '15 Reliques de chaque zone'],
      rew: { gems: 1400, gold: 20000, chests: { legende: 2 }, relics: 15 }
    },
    {
      id: 'pack_magique_x3', cat: 'pack', name: 'Trio Coffres Magiques', price: '19,99 €', cents: 1999,
      accent: '#f472b6',
      desc: 'Dans chaque coffre, le 1er tirage est légendaire : 55 % de chances d’un dragon entier (50 éclats si tu les as tous), sinon 10 éclats',
      perks: ['3 Coffres Magiques', '500 gemmes', '10 000 or', 'Légendaire tiré déjà à 5★ : gemmes ou éclats épiques à la place'],
      rew: { gems: 500, gold: 10000, chests: { magique: 3 } }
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
        : '30 éclats d’un dragon épique (tu les as tous)' + (E.some(c => (own[c.id].s | 0) >= 5) ? `, ou ${enGemmes(30)} gemmes s’il est à 5★` : ''));
    }
    if (r.dragon) {
      const c = _('byId') && _('byId')(r.dragon), n = c ? c.name : o.name, e = etatDragon(o), q = r.shardsIfOwned || 50;
      l.unshift(e === 'neuf' ? `Le dragon ${n}` : e === 'max' ? `${enGemmes(q)} gemmes (${n} est déjà à 5★)` : `${q} éclats de ${n}`);
    }
    return l;
  }

  /* =================== STYLES =================== */
  function injectCSS() {
    if (document.getElementById('bs-css')) return;
    const st = document.createElement('style');
    st.id = 'bs-css';
    st.textContent = `
      @keyframes bsSheen{0%{transform:translateX(-140%) skewX(-22deg)}100%{transform:translateX(260%) skewX(-22deg)}}
      @keyframes bsFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
      @keyframes bsGlowPulse{0%,100%{opacity:.55;transform:scale(1)}50%{opacity:.95;transform:scale(1.06)}}
      .bs-wrap{display:flex;flex-direction:column;gap:24px;margin:10px auto 28px;max-width:1180px;padding:0 12px 24px}

      /* Bannière Royale Salle du Trésor */
      .bs-hero{position:relative;overflow:hidden;padding:22px 24px;border-radius:22px;background:radial-gradient(circle at 82% 28%,rgba(255,209,102,.24),transparent 48%),radial-gradient(circle at 12% 80%,rgba(168,85,247,.26),transparent 52%),linear-gradient(135deg,#2b1554 0%,#160b2e 55%,#1f103d 100%);border:1.5px solid rgba(255,209,102,.52);box-shadow:0 16px 42px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,244,184,.25);display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap}
      .bs-hero::before{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 50% 0%,rgba(255,224,130,.14),transparent 62%);pointer-events:none}
      .bs-hero-art{position:absolute;right:0;top:0;width:400px;height:100%;object-fit:cover;object-position:center 22%;opacity:.46;pointer-events:none;user-select:none;-webkit-mask-image:linear-gradient(90deg,transparent 0%,rgba(0,0,0,.78) 38%,#000 100%);mask-image:linear-gradient(90deg,transparent 0%,rgba(0,0,0,.78) 38%,#000 100%)}
      .bs-hero-txt{position:relative;z-index:2;max-width:650px}
      .bs-hero-kicker{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:99px;background:rgba(255,209,102,.15);border:1px solid rgba(255,209,102,.45);color:#ffe899;font:800 11px/1 Inter,sans-serif;letter-spacing:.9px;text-transform:uppercase;margin-bottom:8px}
      .bs-hero h2{margin:0 0 6px;font:400 clamp(24px,3.2vw,34px)/1.05 Anton,Impact,sans-serif;letter-spacing:.8px;background:linear-gradient(180deg,#ffffff 0%,#ffe799 52%,#f59e0b 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 3px 10px rgba(0,0,0,.45))}
      .bs-hero p{margin:0;font-size:13.5px;color:#dfd7f7;line-height:1.45}
      .bs-hero-bal{position:relative;z-index:2;display:flex;align-items:center;gap:10px;padding:11px 18px;border-radius:16px;background:linear-gradient(180deg,rgba(14,28,58,.9),rgba(10,16,38,.95));border:1.5px solid rgba(56,189,248,.55);box-shadow:0 8px 22px rgba(0,0,0,.4),inset 0 1px 0 rgba(186,230,253,.3)}
      .bs-hero-bal b{color:#9beeff;font:900 18px/1 Inter,sans-serif;font-variant-numeric:tabular-nums}
      .bs-hero-bal small{display:block;font:700 10.5px Inter,sans-serif;color:#93c5fd;letter-spacing:.5px;text-transform:uppercase;margin-top:2px}

      /* Titres de section */
      .bs-sec-h{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:4px 0 -10px;padding-bottom:8px;border-bottom:1px solid rgba(255,209,102,.18)}
      .bs-sec-h h3{margin:0;font:400 20px/1.15 Anton,Impact,sans-serif;letter-spacing:.7px;color:#fff4c2;display:flex;align-items:center;gap:9px;text-shadow:0 2px 10px rgba(0,0,0,.5)}
      .bs-sec-h small{font:700 12px Inter,sans-serif;color:#b8aed8;background:rgba(255,255,255,.06);padding:4px 10px;border-radius:99px;border:1px solid rgba(255,255,255,.1)}
      .bs-ico{width:21px;height:21px;vertical-align:-4px;flex-shrink:0}
      .bs-ico.sm{width:15px;height:15px;vertical-align:-2px}

      /* Grilles */
      .bs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(248px,1fr));gap:16px}
      .bs-grid.gems{grid-template-columns:repeat(auto-fill,minmax(172px,1fr));gap:14px}
      .bs-grid.dragons{grid-template-columns:repeat(auto-fit,minmax(198px,1fr));gap:14px}

      /* Cartes Royales */
      .bs-card{position:relative;display:flex;flex-direction:column;justify-content:space-between;gap:12px;padding:16px 15px 15px;border-radius:20px;background:radial-gradient(circle at 50% 0%,color-mix(in srgb,var(--ac,#ffd166) 20%,transparent),transparent 58%),linear-gradient(170deg,rgba(36,21,70,.96) 0%,rgba(15,9,32,.98) 100%);border:1.5px solid rgba(255,255,255,.15);box-shadow:0 12px 30px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.14);transition:transform .2s cubic-bezier(.2,.9,.3,1),border-color .2s,box-shadow .2s;overflow:hidden}
      .bs-card::after{content:"";position:absolute;top:0;left:0;width:45%;height:100%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.13),transparent);transform:translateX(-160%) skewX(-22deg);pointer-events:none}
      .bs-card:hover{transform:translateY(-5px);border-color:var(--ac,#ffd166);box-shadow:0 18px 38px rgba(0,0,0,.55),0 0 28px color-mix(in srgb,var(--ac,#ffd166) 28%,transparent)}
      .bs-card:hover::after{animation:bsSheen .85s ease}
      .bs-card.feat{border-color:color-mix(in srgb,var(--ac,#ffd166) 62%,rgba(255,255,255,.2));background:radial-gradient(circle at 50% 0%,color-mix(in srgb,var(--ac,#ffd166) 28%,transparent),transparent 56%),linear-gradient(170deg,rgba(52,26,94,.97) 0%,rgba(17,9,36,.99) 100%)}
      @supports not (color:color-mix(in srgb,red,blue)){.bs-card{background:linear-gradient(170deg,rgba(36,21,70,.96) 0%,rgba(15,9,32,.98) 100%)}.bs-card.feat{background:linear-gradient(170deg,rgba(52,26,94,.97) 0%,rgba(17,9,36,.99) 100%)}}
      .bs-card.done{opacity:.62;filter:saturate(.6)}
      .bs-rib{position:absolute;top:11px;right:11px;padding:4px 10px;border-radius:99px;font:900 10.5px/1.15 Inter,sans-serif;color:#fff;letter-spacing:.55px;text-transform:uppercase;box-shadow:0 4px 14px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.35);z-index:3}

      /* Scène visuelle AAA des Packs (artwork 3D peint bord-à-bord) */
      .bs-card.pack-card,.bs-card.gem-card{padding:0;gap:0}
      .bs-pack-stage{position:relative;height:154px;overflow:hidden;background:#120826}
      .bs-pack-stage::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 52%,rgba(17,9,36,.97) 100%);pointer-events:none}
      .bs-pack-img{width:100%;height:100%;object-fit:cover;object-position:center;display:block;transition:transform .3s ease}
      .bs-card:hover .bs-pack-img{transform:scale(1.07)}
      .bs-card-body{padding:10px 14px 14px;display:flex;flex-direction:column;gap:10px;flex:1;justify-content:space-between}
      .bs-title{margin:0 0 3px;font:900 17px/1.18 Inter,sans-serif;color:#fff;letter-spacing:-.1px}
      .bs-desc{margin:0;font-size:12px;color:#c7bee4;line-height:1.35}
      .bs-chips{display:flex;flex-wrap:wrap;gap:6px;margin:9px 0 2px}
      .bs-chip{display:inline-flex;align-items:center;gap:5px;padding:5px 9px;border-radius:9px;background:rgba(255,255,255,.07);border:1px solid color-mix(in srgb,var(--ac,#ffd166) 32%,rgba(255,255,255,.1));font:700 11.5px/1.15 Inter,sans-serif;color:#f5f2ff}
      .bs-chip::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--ac,#ffd166);box-shadow:0 0 6px var(--ac,#ffd166);flex-shrink:0}

      /* Scène AAA des Gemmes (6 illustrations 3D peintes) */
      .bs-gem-stage{position:relative;height:142px;overflow:hidden;background:#0e1028}
      .bs-gem-stage::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 55%,rgba(15,9,32,.97) 100%);pointer-events:none}
      .bs-gem-img{width:100%;height:100%;object-fit:cover;object-position:center;display:block;transition:transform .28s ease}
      .bs-card:hover .bs-gem-img{transform:scale(1.08)}
      .bs-gem-info{display:flex;flex-direction:column;align-items:center;text-align:center;gap:3px;padding:2px 0 4px}
      .bs-gem-num{font:900 28px/1 Inter,sans-serif;background:linear-gradient(180deg,#ffffff 10%,#7fe3ff 100%);-webkit-background-clip:text;background-clip:text;color:transparent;letter-spacing:-.4px;filter:drop-shadow(0 2px 8px rgba(56,189,248,.35))}
      .bs-gem-bon{font:800 11px Inter,sans-serif;color:#6ee7b7;background:rgba(16,185,129,.16);border:1px solid rgba(52,211,153,.45);padding:3px 9px;border-radius:99px;margin-top:2px}

      /* Cartes Collector Dragons Légendaires */
      .bs-card.dragon{padding:0;gap:0}
      .bs-drag-banner{position:relative;height:186px;overflow:hidden;display:flex;align-items:flex-end;justify-content:center;background:radial-gradient(circle at 50% 42%,color-mix(in srgb,var(--ac,#ffd166) 44%,#1c1038),#100820 82%)}
      .bs-drag-banner::before{content:"";position:absolute;inset:0;background:radial-gradient(circle at 50% 40%,color-mix(in srgb,var(--ac,#ffd166) 35%,transparent),transparent 65%);animation:bsGlowPulse 3.6s ease-in-out infinite;pointer-events:none}
      .bs-drag-banner::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 50%,rgba(15,9,32,.96) 100%);pointer-events:none}
      .bs-drag-img{position:relative;z-index:1;width:100%;height:100%;object-fit:cover;object-position:center 18%;transition:transform .32s ease;filter:drop-shadow(0 10px 20px rgba(0,0,0,.55))}
      .bs-card.dragon:hover .bs-drag-img{transform:scale(1.07)}
      .bs-drag-body{padding:12px 15px 15px;display:flex;flex-direction:column;gap:10px;flex:1;justify-content:space-between}
      .bs-drag-meta{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
      .bs-drag-owned{font:800 10.5px Inter,sans-serif;color:#fde047;background:rgba(255,209,102,.14);border:1px solid rgba(255,209,102,.38);padding:2px 8px;border-radius:99px}

      /* Bouton Or Impérial */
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
      @media (max-width:680px),(max-height:480px){
        .bs-hero{padding:15px 16px;border-radius:16px}
        .bs-hero-art{height:112px;opacity:.2}
        .bs-grid{grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:12px}
        .bs-grid.gems{grid-template-columns:repeat(auto-fill,minmax(142px,1fr));gap:10px}
        .bs-pack-stage{height:122px}
        .bs-gem-stage{height:112px}
        .bs-drag-banner{height:146px}
      }
    `;
    document.head.appendChild(st);
  }

  /* =================== RENDU ONGLET BOUTIQUE =================== */
  function alreadyBought(id) {
    const SV = _('SV');
    return !!(SV && SV.stripeBought && SV.stripeBought[id]);
  }

  function renderTab() {
    injectCSS();
    const SV = _('SV') || {};
    const byId = _('byId'), ARTD = _('ARTD') || 'img/dragons/';
    lireEtat();
    if (Date.now() - derniereVerif > 60000) { derniereVerif = Date.now(); setTimeout(verifierAchats, 400); }
    const packs = OFFERS.filter(o => o.cat === 'pack' && vendue(o));
    const gems = OFFERS.filter(o => o.cat === 'gem' && vendue(o));
    const dragons = OFFERS.filter(o => o.cat === 'dragon' && vendue(o));

    const packHtml = packs.map(o => {
      const bought = o.once && alreadyBought(o.id);
      return `<div data-vfx="${o.id}" data-luxe="${o.cents>=1199}" class="bs-card feat pack-card${bought ? ' done' : ''}" style="--ac:${o.accent || '#ffd166'}">
        ${o.ribbon ? `<span class="bs-rib" style="background:${o.ribbonCol}">${o.ribbon}</span>` : ''}
        <div class="bs-pack-stage"><img class="bs-pack-img" loading="lazy" src="${SHOP_IMG}${o.id}.webp" alt="${o.name}"></div>
        <div class="bs-card-body">
          <div>
            <h4 class="bs-title">${o.name}</h4>
            <p class="bs-desc">${o.desc}</p>
            <div class="bs-chips">${perksDe(o).map(p => `<span class="bs-chip">${p}</span>`).join('')}</div>
          </div>
          ${bouton(o, 'Obtenir · ' + prix(o), bought)}
        </div>
      </div>`;
    }).join('');

    const gemHtml = gems.map((o, idx) => `<div data-vfx="${o.id}" data-luxe="${o.cents>=1199}" class="bs-card gem-card${o.ribbon ? ' feat' : ''}" style="--ac:${['#65d0fb','#40e5ca','#739eff','#c795ff','#ff9a64','#ffda72'][OFFERS.filter(x=>x.cat==='gem').indexOf(o)]||'#ffda72'}">
      ${o.ribbon ? `<span class="bs-rib" style="background:${o.ribbonCol}">${o.ribbon}</span>` : ''}
      <div class="bs-gem-stage"><img class="bs-gem-img" loading="lazy" src="${SHOP_IMG}${o.id}.webp" alt="${o.name}"></div>
      <div class="bs-card-body">
        <div class="bs-gem-info">
          <div class="bs-gem-num">${o.rew.gems.toLocaleString('fr-FR')}</div>
          <div class="bs-desc">${o.name}</div>
        </div>
        ${bouton(o, prix(o))}
      </div>
    </div>`).join('');

    const dragonHtml = dragons.map(o => {
      const c = byId && byId(o.dragonId);
      const etat = etatDragon(o);
      return `<div data-vfx="${o.dragonId}" data-luxe="${o.cents>=1199}" class="bs-card feat dragon" style="--ac:${o.accent || '#ffd166'}">
        <span class="bs-rib" style="background:${o.ribbonCol}">${o.ribbon}</span>
        <div class="bs-drag-banner">
          <img class="bs-drag-img" loading="lazy" src="${ARTD}${o.dragonId}-bd.webp" alt="${c ? c.name : o.name}">
        </div>
        <div class="bs-drag-body">
          <div>
            <div class="bs-drag-meta">
              <h4 class="bs-title">${c ? c.name : o.name}</h4>
              ${etat === 'neuf' ? '' : `<span class="bs-drag-owned">${etat === 'max' ? 'Déjà à 5★' : 'Déjà à toi'}</span>`}
            </div>
            <p class="bs-desc">${etat === 'max' ? 'Déjà à 5★ : tu reçois des gemmes à la place du dragon' : etat === 'eclats' ? 'Déjà dans ta réserve : tu reçois ses éclats à la place' : 'Rejoint ta réserve au niveau 1, sans étoile'}</p>
            <div class="bs-chips">${perksDe(o).map(p => `<span class="bs-chip">${p}</span>`).join('')}</div>
          </div>
          ${bouton(o, 'Invoquer · ' + prix(o))}
        </div>
      </div>`;
    }).join('');

    return `<div class="bs-wrap">
      <div class="bs-hero">
        <img class="bs-hero-art" src="${ARTD}solarion-bd.webp" alt="" aria-hidden="true">
        <div class="bs-hero-txt">
          <span class="bs-hero-kicker">${SVG_CROWN} Salle du Trésor Royal</span>
          <h2>Gemmes, Coffres & Dragons Légendaires</h2>
          <p>${ETAT.ouverte === true ? 'Paiement par carte bancaire sur la page sécurisée de Stripe. Ton achat arrive dans ta partie à ton retour dans le jeu.' : 'Voici les offres prévues. Elles ne sont pas encore en vente.'}</p>
        </div>
        <div class="bs-hero-bal">
          ${SVG_GEM}
          <div><b>${(SV.gems | 0).toLocaleString('fr-FR')}</b><small>Gemmes en réserve</small></div>
        </div>
      </div>

      ${ETAT.ouverte !== true ? '<div class="bs-stripe-foot" style="border-color:rgba(255,209,102,.5);color:#ffe899"><b>Les achats ouvrent bientôt.</b> Rien ne peut être payé pour l’instant.</div>' : ''}
      ${ETAT.mode === 'test' ? '<div class="bs-stripe-foot" style="border-color:rgba(56,189,248,.6);color:#9beeff"><b>Mode essai.</b> Aucun vrai paiement : carte de test de Stripe seulement.</div>' : ''}
      <div class="bs-sec-h"><h3>${SVG_CHEST} Packs Royaux</h3><small>Gemmes, or et coffres</small></div>
      <div class="bs-grid">${packHtml}</div>

      <div class="bs-sec-h"><h3>${SVG_GEM} Réserves de Gemmes</h3><small>Coffres, énergie & boutique</small></div>
      <div class="bs-grid gems">${gemHtml}</div>

      <div class="bs-sec-h"><h3>${SVG_CROWN} Dragons Légendaires Directs</h3><small>Livrés au niveau 1, sans étoile</small></div>
      <div class="bs-grid dragons">${dragonHtml}</div>

      <div class="bs-stripe-foot">${SVG_LOCK} Paiement chiffré géré par <b>Stripe</b> · Aucune coordonnée bancaire ne passe par le jeu · Achats rattachés à ton compte${ETAT.ouverte === true ? ' · <a href="cgv.html" target="_blank" rel="noopener" style="color:#9beeff">Conditions de vente</a>' : ''}</div>
    </div>`;
  }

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
      const g0 = SV.gems | 0; addSh(id, n); const dg = (SV.gems | 0) - g0;
      recap.push(`+${n} éclats de ${nom}` + (dg > 0 ? ` (au-delà de 5★ : changés en ${dg} gemmes)` : ''));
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
      const pool = R.filter(c => !c.npc && !c.djOnly && !c.x && c.rar === 'E');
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
