/* Arène des Dragons — Boutique Premium & Paiement Stripe (window.BoutiqueStripe)
   - Onglet dédié « Offres & Gemmes » dans la Boutique :
     1. Packs Spéciaux (Bienvenue -75%, Aventurier, Conquérant, Coffres Magiques ×3)
     2. Packs de Gemmes (6 paliers de 0,99 € à 49,99 €)
     3. Dragons Légendaires Directs (Kaldera, Léviathan, Gaïa, Solarion, Nocturne)
   - Paiement 100% sécurisé via Stripe Checkout hébergé sur https://arene.tcnrenov.fr/api/stripe/checkout
   - Validation serveur + anti-doublon SQLite au retour (?stripe_ok=1&session_id=...)
*/
(function () {
  'use strict';

  let _fn = null;
  const _ = k => { try { return _fn ? _fn(k) : window[k]; } catch (e) { return undefined; } };
  const API_BASE = 'https://arene.tcnrenov.fr';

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
      ribbon: '-75% · 1×', ribbonCol: '#ef4444', accent: '#ffd166', once: true,
      desc: 'Idéal pour démarrer fort dès ce soir',
      perks: ['150 gemmes', '2 500 or', '1 Coffre d’or', '1 Dragon Épique garanti'],
      rew: { gems: 150, gold: 2500, chests: { or: 1 }, epicRandom: 1 }
    },
    {
      id: 'pack_aventurier', cat: 'pack', name: 'Pack Aventurier', price: '4,99 €', cents: 499,
      ribbon: 'POPULAIRE', ribbonCol: '#f59e0b', accent: '#38bdf8',
      desc: 'Ressources + énergie pour enchaîner les modes',
      perks: ['450 gemmes', '6 000 or', '2 Coffres d’or', '+120 Énergie Campagne & Aventure'],
      rew: { gems: 450, gold: 6000, chests: { or: 2 }, energy: 120 }
    },
    {
      id: 'pack_conquerant', cat: 'pack', name: 'Pack Conquérant', price: '14,99 €', cents: 1499,
      ribbon: 'VALEUR ×3', ribbonCol: '#a855f7', accent: '#c084fc',
      desc: 'Gros boost de puissance & Maîtrise',
      perks: ['1 400 gemmes', '20 000 or', '2 Coffres Légendaires', '15 Reliques de chaque zone'],
      rew: { gems: 1400, gold: 20000, chests: { legende: 2 }, relics: 15 }
    },
    {
      id: 'pack_magique_x3', cat: 'pack', name: 'Trio Coffres Magiques', price: '19,99 €', cents: 1999,
      ribbon: '3 LÉGENDAIRES', ribbonCol: '#ec4899', accent: '#f472b6',
      desc: '3 Coffres Magiques (1er tirage toujours Légendaire)',
      perks: ['3 Coffres Magiques', '500 gemmes', '10 000 or'],
      rew: { gems: 500, gold: 10000, chests: { magique: 3 } }
    },

    /* === 2. GEMMES === */
    { id: 'gems_100',  cat: 'gem', name: 'Poignée de Gemmes',  amount: 100,  bonus: 0,    price: '0,99 €',  cents: 99,   rew: { gems: 100 } },
    { id: 'gems_320',  cat: 'gem', name: 'Bourse de Gemmes',   amount: 320,  bonus: 20,   price: '2,99 €',  cents: 299,  rew: { gems: 320 } },
    { id: 'gems_680',  cat: 'gem', name: 'Sachet de Gemmes',   amount: 680,  bonus: 80,   price: '5,99 €',  cents: 599,  ribbon: 'POPULAIRE', ribbonCol: '#f59e0b', rew: { gems: 680 } },
    { id: 'gems_1500', cat: 'gem', name: 'Coffre de Gemmes',   amount: 1500, bonus: 300,  price: '11,99 €', cents: 1199, rew: { gems: 1500 } },
    { id: 'gems_3400', cat: 'gem', name: 'Trésor de Gemmes',   amount: 3400, bonus: 900,  price: '24,99 €', cents: 2499, rew: { gems: 3400 } },
    { id: 'gems_7500', cat: 'gem', name: 'Montagne de Gemmes', amount: 7500, bonus: 2500, price: '49,99 €', cents: 4999, ribbon: 'MEILLEURE OFFRE', ribbonCol: '#10b981', rew: { gems: 7500 } },

    /* === 3. DRAGONS LÉGENDAIRES DIRECTS === */
    {
      id: 'dragon_kaldera', cat: 'dragon', dragonId: 'kaldera', el: 'feu', accent: '#fb923c',
      name: 'Kaldera · Légendaire', price: '9,99 €', cents: 999, ribbon: 'FEU · LÉGENDAIRE', ribbonCol: '#ea580c',
      perks: ['Débloque Kaldera (ou +50 éclats)', '300 gemmes', '5 000 or'],
      rew: { dragon: 'kaldera', shardsIfOwned: 50, gems: 300, gold: 5000 }
    },
    {
      id: 'dragon_leviathan', cat: 'dragon', dragonId: 'leviathan', el: 'eau', accent: '#38bdf8',
      name: 'Léviathan · Légendaire', price: '9,99 €', cents: 999, ribbon: 'EAU · LÉGENDAIRE', ribbonCol: '#0284c7',
      perks: ['Débloque Léviathan (ou +50 éclats)', '300 gemmes', '5 000 or'],
      rew: { dragon: 'leviathan', shardsIfOwned: 50, gems: 300, gold: 5000 }
    },
    {
      id: 'dragon_gaia', cat: 'dragon', dragonId: 'gaia', el: 'nature', accent: '#4ade80',
      name: 'Gaïa · Légendaire', price: '9,99 €', cents: 999, ribbon: 'NATURE · LÉGENDAIRE', ribbonCol: '#16a34a',
      perks: ['Débloque Gaïa (ou +50 éclats)', '300 gemmes', '5 000 or'],
      rew: { dragon: 'gaia', shardsIfOwned: 50, gems: 300, gold: 5000 }
    },
    {
      id: 'dragon_solarion', cat: 'dragon', dragonId: 'solarion', el: 'lumiere', accent: '#ffd166',
      name: 'Solarion · Légendaire', price: '12,99 €', cents: 1299, ribbon: 'LUMIÈRE · STAR', ribbonCol: '#d97706',
      perks: ['Débloque Solarion (ou +50 éclats)', '400 gemmes', '8 000 or', '1 Coffre d’or'],
      rew: { dragon: 'solarion', shardsIfOwned: 50, gems: 400, gold: 8000, chests: { or: 1 } }
    },
    {
      id: 'dragon_nocturne', cat: 'dragon', dragonId: 'nocturne', el: 'ombre', accent: '#c084fc',
      name: 'Nocturne · Légendaire', price: '12,99 €', cents: 1299, ribbon: 'OMBRE · STAR', ribbonCol: '#7c3aed',
      perks: ['Débloque Nocturne (ou +50 éclats)', '400 gemmes', '8 000 or', '1 Coffre d’or'],
      rew: { dragon: 'nocturne', shardsIfOwned: 50, gems: 400, gold: 8000, chests: { or: 1 } }
    }
  ];

  const byOfferId = id => OFFERS.find(o => o.id === id);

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
    const packs = OFFERS.filter(o => o.cat === 'pack');
    const gems = OFFERS.filter(o => o.cat === 'gem');
    const dragons = OFFERS.filter(o => o.cat === 'dragon');

    const packHtml = packs.map(o => {
      const bought = o.once && alreadyBought(o.id);
      return `<div class="bs-card feat pack-card${bought ? ' done' : ''}" style="--ac:${o.accent || '#ffd166'}">
        ${o.ribbon ? `<span class="bs-rib" style="background:${o.ribbonCol}">${o.ribbon}</span>` : ''}
        <div class="bs-pack-stage"><img class="bs-pack-img" loading="lazy" src="${SHOP_IMG}${o.id}.webp" alt="${o.name}"></div>
        <div class="bs-card-body">
          <div>
            <h4 class="bs-title">${o.name}</h4>
            <p class="bs-desc">${o.desc}</p>
            <div class="bs-chips">${o.perks.map(p => `<span class="bs-chip">${p}</span>`).join('')}</div>
          </div>
          <button class="bs-btn" data-bs-buy="${o.id}"${bought ? ' disabled' : ''}>${bought ? 'Déjà acheté ✓' : `Obtenir · ${o.price}`}</button>
        </div>
      </div>`;
    }).join('');

    const gemHtml = gems.map((o, idx) => `<div class="bs-card gem-card${o.ribbon ? ' feat' : ''}" style="--ac:${idx >= 4 ? '#ffd166' : '#38bdf8'}">
      ${o.ribbon ? `<span class="bs-rib" style="background:${o.ribbonCol}">${o.ribbon}</span>` : ''}
      <div class="bs-gem-stage"><img class="bs-gem-img" loading="lazy" src="${SHOP_IMG}${o.id}.webp" alt="${o.name}"></div>
      <div class="bs-card-body">
        <div class="bs-gem-info">
          <div class="bs-gem-num">${o.amount.toLocaleString('fr-FR')}</div>
          <div class="bs-desc">${o.name}</div>
          ${o.bonus ? `<span class="bs-gem-bon">+${o.bonus.toLocaleString('fr-FR')} offertes</span>` : '<span style="height:22px"></span>'}
        </div>
        <button class="bs-btn" data-bs-buy="${o.id}">${o.price}</button>
      </div>
    </div>`).join('');

    const dragonHtml = dragons.map(o => {
      const c = byId && byId(o.dragonId);
      const owned = !!(SV && SV.owned && SV.owned[o.dragonId]);
      return `<div class="bs-card feat dragon" style="--ac:${o.accent || '#ffd166'}">
        <span class="bs-rib" style="background:${o.ribbonCol}">${o.ribbon}</span>
        <div class="bs-drag-banner">
          <img class="bs-drag-img" loading="lazy" src="${ARTD}${o.dragonId}-bd.webp" alt="${c ? c.name : o.name}">
        </div>
        <div class="bs-drag-body">
          <div>
            <div class="bs-drag-meta">
              <h4 class="bs-title">${c ? c.name : o.name}</h4>
              ${owned ? '<span class="bs-drag-owned">+50 éclats</span>' : ''}
            </div>
            <p class="bs-desc">${owned ? 'Déjà dans ta réserve → +50 éclats bonus' : 'Déblocage immédiat + bonus royal'}</p>
            <div class="bs-chips">${o.perks.map(p => `<span class="bs-chip">${p}</span>`).join('')}</div>
          </div>
          <button class="bs-btn" data-bs-buy="${o.id}">Invoquer · ${o.price}</button>
        </div>
      </div>`;
    }).join('');

    return `<div class="bs-wrap">
      <div class="bs-hero">
        <img class="bs-hero-art" src="${ARTD}solarion-bd.webp" alt="" aria-hidden="true">
        <div class="bs-hero-txt">
          <span class="bs-hero-kicker">${SVG_CROWN} Salle du Trésor Royal</span>
          <h2>Gemmes, Coffres & Dragons Légendaires</h2>
          <p>Renforce ton équipe dès maintenant. Livraison automatique et instantanée après paiement sécurisé Stripe (CB, Apple Pay, Google Pay).</p>
        </div>
        <div class="bs-hero-bal">
          ${SVG_GEM}
          <div><b>${(SV.gems | 0).toLocaleString('fr-FR')}</b><small>Gemmes en réserve</small></div>
        </div>
      </div>

      <div class="bs-sec-h"><h3>${SVG_CHEST} Packs Royaux</h3><small>Meilleur rapport contenu / prix</small></div>
      <div class="bs-grid">${packHtml}</div>

      <div class="bs-sec-h"><h3>${SVG_GEM} Réserves de Gemmes</h3><small>Coffres, énergie & boutique</small></div>
      <div class="bs-grid gems">${gemHtml}</div>

      <div class="bs-sec-h"><h3>${SVG_CROWN} Dragons Légendaires Directs</h3><small>Collection 5★ · Déblocage immédiat</small></div>
      <div class="bs-grid dragons">${dragonHtml}</div>

      <div class="bs-stripe-foot">${SVG_LOCK} Paiement chiffré SSL géré par <b>Stripe</b> · Aucune coordonnée bancaire stockée sur le jeu.</div>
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

  async function startCheckout(offerId) {
    const offer = byOfferId(offerId);
    if (!offer) return;
    if (offer.once && alreadyBought(offer.id)) return;

    const perksHtml = offer.perks
      ? `<div class="bs-mod-rew">${offer.perks.map(p => `<span>${p}</span>`).join('')}</div>`
      : `<div class="bs-mod-rew"><span>+${offer.amount.toLocaleString('fr-FR')} gemmes</span></div>`;

    showModal(
      `${offer.name} · ${offer.price}`,
      `<p>Tu vas être redirigé vers la page de paiement sécurisée <b>Stripe</b>. Tes récompenses seront créditées automatiquement dès ton retour en jeu.</p>${perksHtml}`,
      `Payer ${offer.price}`,
      async (ov) => {
        const okBtn = ov.querySelector('#bs-m-ok');
        okBtn.disabled = true;
        okBtn.textContent = 'Connexion à Stripe…';
        try {
          const SV = _('SV');
          const ses = window.Compte && Compte.session && Compte.session();
          const player = (ses && ses.nom) || (SV && SV.name) || 'Invité';
          const baseUrl = window.location.origin + window.location.pathname;
          const res = await fetch(`${API_BASE}/api/stripe/checkout`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              offer_id: offer.id,
              player_name: player,
              return_url: baseUrl
            })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.url) {
            const msg = data.detail === 'STRIPE_NOT_CONFIGURED'
              ? 'La clé Stripe du serveur n’est pas encore activée. Elle sera prête dès que tu auras collé ta clé Stripe sur OVH !'
              : (data.detail || 'Impossible de contacter le serveur de paiement. Réessaie dans un instant.');
            ov.remove();
            showModal('Paiement indisponible', `<p>${msg}</p>`, 'OK');
            return;
          }
          window.location.href = data.url;
        } catch (err) {
          ov.remove();
          showModal('Erreur réseau', '<p>Impossible de joindre le serveur de paiement. Vérifie ta connexion et réessaie.</p>', 'OK');
        }
      }
    );
  }

  /* =================== LIVRAISON DES RÉCOMPENSES APRÈS PAIEMENT =================== */
  function grantOffer(offerId, sessionId) {
    const offer = byOfferId(offerId);
    const SV = _('SV'), CH = _('CH'), R = _('R'), byId = _('byId'), addSh = _('addSh'), save = _('save'), sfx = _('sfx'), render = _('render');
    if (!offer || !SV) return [];
    SV.stripeSessions = SV.stripeSessions || {};
    if (sessionId && SV.stripeSessions[sessionId]) return []; // double-garde client
    if (sessionId) SV.stripeSessions[sessionId] = Date.now();
    if (offer.once) {
      SV.stripeBought = SV.stripeBought || {};
      SV.stripeBought[offer.id] = 1;
    }

    const r = offer.rew || {};
    const recap = [];

    if (r.gems) { SV.gems = (SV.gems | 0) + r.gems; recap.push(`+${r.gems.toLocaleString('fr-FR')} gemmes`); }
    if (r.gold) { SV.gold = (SV.gold | 0) + r.gold; recap.push(`+${r.gold.toLocaleString('fr-FR')} or`); }
    if (r.chests) {
      SV.chests = SV.chests || {};
      Object.entries(r.chests).forEach(([k, n]) => {
        SV.chests[k] = (SV.chests[k] | 0) + n;
        const cn = (CH && CH[k] && CH[k].n) || ('Coffre ' + k);
        recap.push(`+${n} ${cn}`);
      });
    }
    if (r.energy && window.EnergieReliques && EnergieReliques.addEnergy) {
      EnergieReliques.addEnergy('camp', r.energy);
      EnergieReliques.addEnergy('cav', r.energy);
      recap.push(`+${r.energy} Énergie Campagne & Aventure`);
    } else if (r.energy && SV.en2) {
      SV.en2.camp = (SV.en2.camp | 0) + r.energy;
      SV.en2.cav = (SV.en2.cav | 0) + r.energy;
      recap.push(`+${r.energy} Énergie Campagne & Aventure`);
    }
    if (r.relics) {
      SV.rel = SV.rel || { cav: 0, cote: 0, volc: 0 };
      SV.rel.cav = (SV.rel.cav | 0) + r.relics;
      SV.rel.cote = (SV.rel.cote | 0) + r.relics;
      SV.rel.volc = (SV.rel.volc | 0) + r.relics;
      recap.push(`+${r.relics} Reliques (Caverne, Côte, Volcan)`);
    }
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
          addSh(pick.id, 30);
          recap.push(`+30 éclats de ${pick.name}`);
        }
      }
    }
    if (r.dragon) {
      const c = byId && byId(r.dragon);
      if (!SV.owned[r.dragon]) {
        SV.owned[r.dragon] = { l: 1, s: 0 };
        if (window.DeblocDragon) DeblocDragon.file(r.dragon);
        recap.push(`Dragon Légendaire : ${c ? c.name : r.dragon}`);
      } else if (addSh) {
        addSh(r.dragon, r.shardsIfOwned || 50);
        recap.push(`+${r.shardsIfOwned || 50} éclats de ${c ? c.name : r.dragon}`);
      }
    }

    if (save) save();
    if (sfx) sfx('win');
    if (render) render();
    return recap;
  }

  async function checkStripeReturn() {
    const params = new URLSearchParams(window.location.search);
    const ok = params.get('stripe_ok');
    const sid = params.get('session_id');
    const cancel = params.get('stripe_cancel');

    if (cancel) {
      history.replaceState({}, '', window.location.pathname);
      showModal('Paiement annulé', '<p>Aucun montant n’a été débité. Tu peux revenir dans la Boutique à tout moment !</p>', 'OK');
      return;
    }
    if (!ok || !sid) return;

    // Nettoie l'URL immédiatement pour éviter un re-déclenchement au F5
    history.replaceState({}, '', window.location.pathname);

    try {
      const res = await fetch(`${API_BASE}/api/stripe/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sid })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok || !data.offer_id) {
        showModal('Vérification du paiement', `<p>${data.detail || 'Paiement non confirmé ou déjà crédité sur ton compte.'}</p>`, 'OK');
        return;
      }
      const recap = grantOffer(data.offer_id, sid);
      if (recap.length) {
        showModal(
          'Merci pour ton achat !',
          `<p>Tes récompenses ont été ajoutées à ton compte :</p><div class="bs-mod-rew">${recap.map(x => `<span>${x}</span>`).join('')}</div>`,
          'Génial !'
        );
      }
    } catch (e) {
      showModal('Erreur de vérification', '<p>Connexion interrompue pendant la vérification. Recharge la page ou contacte le support avec ta référence Stripe.</p>', 'OK');
    }
  }

  /* Clic délégué sur les boutons d'achat */
  document.addEventListener('click', e => {
    const btn = e.target && e.target.closest && e.target.closest('[data-bs-buy]');
    if (!btn) return;
    e.preventDefault();
    startCheckout(btn.getAttribute('data-bs-buy'));
  });

  window.BoutiqueStripe = {
    init(fn) { _fn = fn; setTimeout(checkStripeReturn, 600); },
    renderTab,
    OFFERS,
    startCheckout,
    checkStripeReturn
  };
})();
