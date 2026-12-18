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

  const SVG_GEM = '<svg class="bs-ico" viewBox="0 0 24 24" fill="none"><polygon points="12,2 21,9 12,22 3,9" fill="url(#bsg)" stroke="#e0f7ff" stroke-width="1.4" stroke-linejoin="round"/><polygon points="12,2 16,9 12,22 8,9" fill="rgba(255,255,255,.22)"/><line x1="3" y1="9" x2="21" y2="9" stroke="#e0f7ff" stroke-width="1.2" opacity=".75"/><defs><linearGradient id="bsg" x1="3" y1="2" x2="21" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#9beeff"/><stop offset="50%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0284c7"/></linearGradient></defs></svg>';
  const SVG_CROWN = '<svg class="bs-ico" viewBox="0 0 24 24" fill="none"><path d="M3 18L5 7l5 4 2-6 2 6 5-4 2 11H3z" fill="#ffd166" stroke="#fff4b8" stroke-width="1.4" stroke-linejoin="round"/><rect x="4" y="18.5" width="16" height="2.6" rx="1.2" fill="#f59e0b"/></svg>';
  const SVG_CHEST = '<svg class="bs-ico" viewBox="0 0 24 24" fill="none"><rect x="3" y="7" width="18" height="13" rx="3" fill="#7c2d12" stroke="#ffd166" stroke-width="1.6"/><path d="M3 12h18" stroke="#ffd166" stroke-width="2"/><rect x="10" y="10" width="4" height="4.5" rx="1" fill="#fde047"/></svg>';
  const SVG_LOCK = '<svg class="bs-ico sm" viewBox="0 0 24 24" fill="none"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="rgba(148,163,184,.25)" stroke="#94a3b8" stroke-width="1.8"/><path d="M8 11V8a4 4 0 018 0v3" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round"/></svg>';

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
      .bs-wrap{display:flex;flex-direction:column;gap:22px;margin-top:10px;padding-bottom:24px}
      .bs-hero{position:relative;padding:18px 20px;border-radius:18px;background:linear-gradient(135deg,rgba(44,24,84,.94),rgba(20,12,42,.96));border:1px solid rgba(255,209,102,.38);box-shadow:0 12px 32px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
      .bs-hero h2{margin:0 0 4px;font:400 24px/1.1 Anton,Impact,sans-serif;letter-spacing:.6px;background:linear-gradient(180deg,#fff9db,#ffd166);-webkit-background-clip:text;background-clip:text;color:transparent}
      .bs-hero p{margin:0;font-size:13px;color:#d6cef0}
      .bs-sec-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:2px 0 -8px}
      .bs-sec-h h3{margin:0;font:800 16px/1.2 Inter,system-ui,sans-serif;color:#fff6d6;display:flex;align-items:center;gap:8px;letter-spacing:.3px}
      .bs-sec-h small{font-size:12px;color:#a89ec9}
      .bs-ico{width:20px;height:20px;vertical-align:-4px;flex-shrink:0}
      .bs-ico.sm{width:15px;height:15px;vertical-align:-2px}
      .bs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(225px,1fr));gap:14px}
      .bs-grid.gems{grid-template-columns:repeat(auto-fill,minmax(168px,1fr))}
      .bs-card{position:relative;display:flex;flex-direction:column;justify-content:space-between;gap:10px;padding:16px 14px 14px;border-radius:16px;background:linear-gradient(165deg,rgba(32,20,62,.95),rgba(17,11,34,.97));border:1.5px solid rgba(255,255,255,.12);box-shadow:0 8px 24px rgba(0,0,0,.32);transition:transform .16s ease,border-color .16s ease,box-shadow .16s ease;overflow:hidden}
      .bs-card:hover{transform:translateY(-3px);border-color:var(--ac,#ffd166);box-shadow:0 12px 30px rgba(0,0,0,.45),0 0 22px rgba(255,209,102,.16)}
      .bs-card.feat{border-color:rgba(255,209,102,.55);background:linear-gradient(165deg,rgba(56,30,96,.96),rgba(20,11,40,.98))}
      .bs-card.done{opacity:.65}
      .bs-rib{position:absolute;top:10px;right:10px;padding:3px 9px;border-radius:99px;font:800 10.5px/1.2 Inter,sans-serif;color:#fff;letter-spacing:.4px;box-shadow:0 3px 10px rgba(0,0,0,.35);z-index:2}
      .bs-title{margin:0;font:800 16px/1.2 Inter,sans-serif;color:#fff}
      .bs-desc{margin:0;font-size:12px;color:#bfb6dc;line-height:1.35}
      .bs-perks{list-style:none;margin:2px 0 4px;padding:0;display:flex;flex-direction:column;gap:5px}
      .bs-perks li{font-size:12.5px;color:#eef0ff;display:flex;align-items:center;gap:6px}
      .bs-perks li::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--ac,#ffd166);flex-shrink:0}
      .bs-gem-big{display:flex;flex-direction:column;align-items:center;text-align:center;padding:8px 0 2px;gap:4px}
      .bs-gem-big .bs-ico{width:46px;height:46px;filter:drop-shadow(0 0 14px rgba(56,189,248,.55))}
      .bs-gem-num{font:900 26px/1.05 Inter,sans-serif;color:#7fe3ff;letter-spacing:-.3px}
      .bs-gem-bon{font:800 11.5px Inter,sans-serif;color:#4ade80;background:rgba(74,222,128,.12);border:1px solid rgba(74,222,128,.35);padding:2px 8px;border-radius:99px}
      .bs-drag-top{display:flex;align-items:center;gap:12px}
      .bs-drag-top .pic{width:68px;height:68px;border-radius:14px;border:2px solid var(--ac,#ffd166);box-shadow:0 0 18px rgba(0,0,0,.45);flex-shrink:0}
      .bs-btn{width:100%;padding:11px 14px;border-radius:12px;border:1px solid rgba(255,244,184,.55);background:linear-gradient(180deg,#ffd166,#f59e0b);color:#1d1004;font:900 14px/1 Inter,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(245,158,11,.32);transition:transform .12s,filter .12s}
      .bs-btn:hover:not(:disabled){filter:brightness(1.07);transform:translateY(-1px)}
      .bs-btn:disabled{opacity:.5;cursor:not-allowed;filter:grayscale(.5)}
      .bs-stripe-foot{display:flex;align-items:center;justify-content:center;gap:8px;font-size:12px;color:#9e95be;padding:10px 14px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)}
      .bs-ov{position:fixed;inset:0;z-index:2147483200;background:rgba(8,5,18,.82);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}
      .bs-mod{width:min(440px,94vw);background:linear-gradient(165deg,#241545,#130b26);border:2px solid #ffd166;border-radius:20px;padding:22px;box-shadow:0 18px 50px rgba(0,0,0,.65);color:#fff;text-align:center;display:flex;flex-direction:column;gap:12px}
      .bs-mod h3{margin:0;font:400 24px/1.1 Anton,Impact,sans-serif;color:#ffd166;letter-spacing:.5px}
      .bs-mod p{margin:0;font-size:13.5px;color:#ddd6f3;line-height:1.45}
      .bs-mod-rew{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:4px 0}
      .bs-mod-rew span{padding:6px 12px;border-radius:99px;background:rgba(255,209,102,.14);border:1px solid rgba(255,209,102,.4);font:800 13px Inter,sans-serif;color:#fff4c2}
      .bs-mod .bs-row{display:flex;gap:10px;justify-content:center;margin-top:4px}
      .bs-mod .bs-cancel{padding:11px 16px;border-radius:12px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:#e2dcf5;font:700 13px Inter,sans-serif;cursor:pointer}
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
    const byId = _('byId'), pic = _('pic');
    const packs = OFFERS.filter(o => o.cat === 'pack');
    const gems = OFFERS.filter(o => o.cat === 'gem');
    const dragons = OFFERS.filter(o => o.cat === 'dragon');

    const packHtml = packs.map(o => {
      const bought = o.once && alreadyBought(o.id);
      return `<div class="bs-card feat${bought ? ' done' : ''}" style="--ac:${o.accent || '#ffd166'}">
        ${o.ribbon ? `<span class="bs-rib" style="background:${o.ribbonCol}">${o.ribbon}</span>` : ''}
        <div>
          <h4 class="bs-title">${o.name}</h4>
          <p class="bs-desc">${o.desc}</p>
          <ul class="bs-perks">${o.perks.map(p => `<li>${p}</li>`).join('')}</ul>
        </div>
        <button class="bs-btn" data-bs-buy="${o.id}"${bought ? ' disabled' : ''}>${bought ? 'Déjà acheté ✓' : `Acheter · ${o.price}`}</button>
      </div>`;
    }).join('');

    const gemHtml = gems.map(o => `<div class="bs-card${o.ribbon ? ' feat' : ''}" style="--ac:#38bdf8">
      ${o.ribbon ? `<span class="bs-rib" style="background:${o.ribbonCol}">${o.ribbon}</span>` : ''}
      <div class="bs-gem-big">
        ${SVG_GEM}
        <div class="bs-gem-num">${o.amount.toLocaleString('fr-FR')}</div>
        <div class="bs-desc">${o.name}</div>
        ${o.bonus ? `<span class="bs-gem-bon">+${o.bonus.toLocaleString('fr-FR')} offertes</span>` : '<span style="height:21px"></span>'}
      </div>
      <button class="bs-btn" data-bs-buy="${o.id}">${o.price}</button>
    </div>`).join('');

    const dragonHtml = dragons.map(o => {
      const c = byId && byId(o.dragonId);
      const owned = !!(SV && SV.owned && SV.owned[o.dragonId]);
      const pHtml = c && pic ? pic(c) : '';
      return `<div class="bs-card feat" style="--ac:${o.accent || '#ffd166'}">
        <span class="bs-rib" style="background:${o.ribbonCol}">${o.ribbon}</span>
        <div>
          <div class="bs-drag-top">
            ${pHtml}
            <div>
              <h4 class="bs-title">${c ? c.name : o.name}</h4>
              <p class="bs-desc">${owned ? 'Déjà possédé → +50 éclats bonus' : 'Déblocage immédiat dans ta réserve'}</p>
            </div>
          </div>
          <ul class="bs-perks" style="margin-top:10px">${o.perks.map(p => `<li>${p}</li>`).join('')}</ul>
        </div>
        <button class="bs-btn" data-bs-buy="${o.id}">Obtenir · ${o.price}</button>
      </div>`;
    }).join('');

    return `<div class="bs-wrap">
      <div class="bs-hero">
        <div>
          <h2>Boutique Royale · Gemmes, Packs & Dragons</h2>
          <p>Soutiens le jeu et accélère ta progression. Livraison instantanée après paiement sécurisé Stripe (CB, Apple Pay, Google Pay).</p>
        </div>
        <div style="display:flex;align-items:center;gap:8px;padding:8px 14px;border-radius:12px;background:rgba(56,189,248,.12);border:1px solid rgba(56,189,248,.35)">
          ${SVG_GEM}<b style="color:#7fe3ff;font-size:15px">${(SV.gems | 0).toLocaleString('fr-FR')} gemmes</b>
        </div>
      </div>

      <div class="bs-sec-h"><h3>${SVG_CHEST} Packs Spéciaux</h3><small>Meilleur rapport contenu / prix</small></div>
      <div class="bs-grid">${packHtml}</div>

      <div class="bs-sec-h"><h3>${SVG_GEM} Réserves de Gemmes</h3><small>Coffres, énergie & boutique</small></div>
      <div class="bs-grid gems">${gemHtml}</div>

      <div class="bs-sec-h"><h3>${SVG_CROWN} Dragons Légendaires Directs</h3><small>Déblocage immédiat + gemmes + or</small></div>
      <div class="bs-grid">${dragonHtml}</div>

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
          const player = (window.Compte && Compte.nom && Compte.nom()) || (SV && SV.name) || 'Invité';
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
