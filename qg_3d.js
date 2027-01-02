/* Arène des Dragons — QG 3D dézoomé (village complet, monuments cliquables, accueil épuré).
   Fichier autonome : sans lui, index.html retombe sur son accueil d'origine. */
(function () {
  'use strict';
  let EV = null;
  const _ = c => EV(c);
  const st = { modal: null }; // 'sanctuaire' | 'rules' | null

  /* ---------- styles dédiés du QG épuré ---------- */
  const CSS = `
.qg-pin.qg-secondary{display:none!important}
.qg-wrap{position:fixed;inset:0;pointer-events:none;z-index:4;font-family:Inter,system-ui,sans-serif}
.qg-top{position:fixed;top:calc(6px + var(--st,0px));left:calc(8px + var(--sl,0px));right:calc(8px + var(--sr,0px));display:flex;align-items:center;gap:8px;justify-content:space-between;pointer-events:none;z-index:6}
.qg-brand{display:flex;align-items:center;gap:6px;padding:4px 10px;border-radius:99px;background:rgba(12,8,24,.68);border:1px solid rgba(255,209,102,.28);backdrop-filter:blur(6px);pointer-events:auto}
.qg-brand b{font-size:13px;letter-spacing:.2px;color:#fff6dc;white-space:nowrap}
.qg-brand small{font-size:10px;color:#ffd166;opacity:.85;font-weight:700;white-space:nowrap}@media(max-width:1200px){.qg-brand .qg-beta{display:none}}
.qg-res{display:flex;align-items:center;gap:8px;flex-wrap:nowrap;overflow-x:auto;padding:6px 12px;border-radius:99px;background:rgba(12,8,24,.78);border:1.5px solid rgba(255,209,102,.28);backdrop-filter:blur(8px);pointer-events:auto;scrollbar-width:none;box-shadow:0 4px 18px rgba(0,0,0,.45)}
.qg-res::-webkit-scrollbar{display:none}
.qg-res span{display:inline-flex;align-items:center;gap:6px;font-size:14px;font-weight:800;white-space:nowrap;padding:4px 10px;border-radius:99px;background:rgba(255,255,255,.08);color:#f4eeff;font-variant-numeric:tabular-nums}
.qg-res span i{font-style:normal;font-size:17px;line-height:1}
.qg-res .wico{width:18px;height:18px;flex:none;display:inline-block;vertical-align:middle;filter:drop-shadow(0 1px 3px rgba(0,0,0,.55))}
.qg-res .gold{color:#ffd166}.qg-res .gem{color:#7fd8ff}.qg-res .st{color:#cbd5e1}.qg-res .pe{color:#f5e6c8}.qg-res .md{color:#d8b4fe}
.qg-acct{pointer-events:auto}
.qg-pins{position:fixed;inset:0;pointer-events:none;z-index:5}
.qg-pin{position:absolute;left:0;top:0;display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:3px 11px 3px 4px;border-radius:999px;background:rgba(15,11,28,.64);border:1px solid rgba(255,255,255,.22);color:#fff9ee;font:700 12.5px/1 Inter,system-ui,sans-serif;letter-spacing:.2px;text-shadow:0 1px 3px rgba(0,0,0,.9);cursor:pointer;pointer-events:auto;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 6px 16px rgba(0,0,0,.38),inset 0 1px 0 rgba(255,255,255,.22);transition:border-color .16s ease,background .16s ease,box-shadow .16s ease,filter .16s ease;white-space:nowrap;will-change:transform;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.qg-pin::before{content:'';position:absolute;left:50%;bottom:-7px;width:1px;height:6px;background:linear-gradient(180deg,var(--pc,rgba(255,209,102,.85)),transparent);pointer-events:none;opacity:.85}
.qg-pin::after{content:'';position:absolute;left:50%;bottom:-9px;width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:var(--pc,#ffd166);box-shadow:0 0 8px var(--pc,#ffd166);pointer-events:none}
.qg-pin:hover,.qg-pin:active{background:rgba(28,20,52,.86);border-color:var(--pc,#ffd166);filter:brightness(1.1);box-shadow:0 8px 22px rgba(0,0,0,.5),0 0 18px var(--pg,rgba(255,209,102,.42)),inset 0 1px 0 rgba(255,255,255,.32)}
.qg-pin.t-camp{--pc:#ffad42;--pg:rgba(255,155,48,.38)}
.qg-pin.t-cav{--pc:#4bf59b;--pg:rgba(75,245,155,.32)}
.qg-pin.t-dj{--pc:#c084fc;--pg:rgba(192,132,252,.38)}
.qg-pin.t-shop{--pc:#ffd166;--pg:rgba(255,209,102,.35)}
.qg-pin.t-exp{--pc:#4fd8ff;--pg:rgba(79,216,255,.34)}
.qg-pin.t-tri{--pc:#e0b0ff;--pg:rgba(224,176,255,.34)}
.qg-pin.t-sanctuaire{--pc:#ffe074;--pg:rgba(255,224,116,.42);border-color:rgba(255,224,116,.48)}
.qg-pin.t-guilde{--pc:#5ca8ff;--pg:rgba(92,168,255,.36)}
.qg-pin.t-pvp{--pc:#ff6b6b;--pg:rgba(255,107,107,.38)}
.qg-pin.t-tit{--pc:#ff6a28;--pg:rgba(255,106,40,.42)}
.qg-pin.hot{border-color:rgba(124,242,163,.62)}
.qg-pin .qgi{width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;background:radial-gradient(circle at 30% 25%,rgba(255,255,255,.45),var(--pc,#ffc94d) 70%);color:#190f05;flex:none;box-shadow:0 2px 6px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.5)}
.qg-pin.t-dj .qgi,.qg-pin.t-guilde .qgi,.qg-pin.t-pvp .qgi,.qg-pin.t-tit .qgi{color:#fff}
.qg-pin .qgi svg{width:14px;height:14px;display:block;filter:drop-shadow(0 1px 1px rgba(0,0,0,.22))}
.qg-pin .qgi{overflow:hidden}
.qg-pin .qgi img{width:100%;height:100%;object-fit:cover;display:block;border-radius:inherit}
.qg-card .ci{overflow:hidden}
.qg-card .ci img{width:100%;height:100%;object-fit:cover;display:block;border-radius:inherit}
.qg-ico img{width:28px;height:28px;object-fit:cover;display:block;border-radius:8px}
.qg-pin .qgb{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;padding:0 4px;border-radius:99px;background:linear-gradient(180deg,#ff5e6c,#d92638);color:#fff;font:800 10px/18px Inter,sans-serif;text-align:center;border:1.5px solid rgba(255,255,255,.75);box-shadow:0 2px 8px rgba(0,0,0,.55)}
.qg-corner{position:fixed;right:calc(10px + var(--sr,0px));bottom:calc(10px + var(--sb,0px));display:flex;align-items:center;gap:8px;z-index:7;pointer-events:auto}
.qg-ico{position:relative;width:46px;height:46px;border-radius:14px;border:1.5px solid rgba(255,209,102,.45);background:rgba(14,10,28,.8);color:#fff3d6;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.45);backdrop-filter:blur(6px);transition:transform .12s,border-color .15s;-webkit-tap-highlight-color:transparent}
.qg-ico:hover,.qg-ico:active{border-color:#ffd166;transform:scale(1.06)}
.qg-ico svg{width:22px;height:22px;display:block}
.qg-ico .qbdg{position:absolute;top:-5px;right:-5px;min-width:17px;height:17px;padding:0 4px;border-radius:99px;background:#ff4d5a;color:#fff;font:800 10px/17px Inter,sans-serif;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,.5)}
.qg-hint{position:fixed;left:calc(10px + var(--sl,0px));bottom:calc(12px + var(--sb,0px));padding:3px 9px;border-radius:99px;background:rgba(12,8,24,.55);color:rgba(240,234,255,.72);font-size:10.5px;pointer-events:none;z-index:5}
.qg-modal-bg{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:12px;z-index:20;pointer-events:auto}
.qg-backdrop{position:absolute;inset:0;background:rgba(6,4,14,.68);backdrop-filter:blur(5px)}
.qg-modal{position:relative;z-index:1;width:min(520px,94vw);max-height:min(340px,88vh);overflow:auto;background:linear-gradient(160deg,rgba(22,15,40,.96),rgba(12,9,24,.98));border:1.5px solid rgba(255,209,102,.42);border-radius:18px;padding:14px 16px;color:#f7f2ff;box-shadow:0 18px 50px rgba(0,0,0,.72)}
.qg-mh{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}
.qg-mh h2{margin:0;font-size:17px;color:#ffd166}
.qg-close{width:32px;height:32px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#fff;font-size:16px;cursor:pointer}
.qg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
.qg-card{display:flex;align-items:center;gap:10px;padding:11px 12px;border-radius:13px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#fff;text-align:left;cursor:pointer;transition:border-color .15s,background .15s}
.qg-card:hover,.qg-card:active{border-color:#ffd166;background:rgba(255,209,102,.12)}
.qg-card .ci{width:36px;height:36px;border-radius:10px;background:rgba(255,209,102,.16);color:#ffd166;display:flex;align-items:center;justify-content:center;flex:none}
.qg-card .ci svg{width:20px;height:20px}
.qg-card b{display:block;font-size:13.5px;margin-bottom:2px}
.qg-card small{display:block;font-size:11px;color:rgba(235,228,255,.72);line-height:1.25}
.qg-rules{margin:0;padding-left:18px;display:grid;gap:6px;font-size:12.5px;line-height:1.4;color:#e9e2ff}
.short .qg-brand b{font-size:12px}
.qg-res em.qgw{font:inherit;font-style:normal;color:inherit}.short .qg-res em.qgw{display:none}.short .qg-res>span{flex:none;gap:4px}@media (max-width:720px){.short .qg-brand{display:none}}.short .qg-res span{font-size:12px;padding:3px 7px}.short .qg-res span i{font-size:14px}.short .qg-res .wico{width:15px;height:15px}
.short .qg-pin{min-height:28px;padding:2px 9px 2px 3px;gap:5px;font-size:11px}
.short .qg-pin .qgi{width:20px;height:20px}
.short .qg-pin .qgi svg{width:12px;height:12px}
/* v251 : fenêtres de l'accueil sur téléphone : toute la largeur utile ; les longues adresses des crédits passent à la ligne */
.short .qg-modal{width:min(780px,96vw);max-height:calc(var(--zh,100vh) - 20px)}
.qg-rules li{overflow-wrap:anywhere}
html:not(.short) .qg-modal:has(.qg-rules){width:min(980px,94vw);max-height:min(640px,88vh)}
.short .qg-ico{width:44px;height:44px;border-radius:12px}
.short .qg-corner{gap:6px}
@media(max-width:980px){body:has(#onb-tut:not(.top):not(.cbt)) .qg-corner [data-x="mus"]{display:none}}
.short .qg-hint{display:none}
@media (max-width:640px){.qg-brand small{display:none}.qg-res{gap:5px;padding:4px 8px}.qg-res span{font-size:12px;padding:3px 7px;gap:4px}}
`;

  /* ---------- icônes RPG peintes des lieux & actions du QG ---------- */
  const qgImg = p => `<img src="${p}" alt="" loading="lazy" draggable="false">`;
  const I = {
    camp: qgImg('img/icons/qg_camp.webp?v=296'),
    cav: qgImg('img/icons/qg_cav.webp?v=296'),
    dj: qgImg('img/icons/qg_dj.webp?v=296'),
    shop: qgImg('img/icons/qg_shop.webp?v=296'),
    exp: qgImg('img/icons/qg_exp.webp?v=296'),
    tri: qgImg('img/icons/qg_tri.webp?v=296'),
    sanctuaire: qgImg('img/icons/qg_sanctuaire.webp?v=296'),
    guilde: qgImg('img/icons/qg_guilde.webp?v=296'),
    pvp: qgImg('img/icons/qg_pvp.webp?v=296'),
    tit: qgImg('img/icons/qg_tit.webp?v=296'),
    quests: qgImg('img/icons/dock_quetes.webp?v=296'),
    atelier: qgImg('img/icons/sh_forge_caisse.webp?v=296'),
    chests: qgImg('img/icons/sh_chest_or.webp?v=296'),
    sndOn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    musOn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg>',
    musOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity=".55"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/><path d="M3 3l18 18" opacity="1"/></svg>',
    sndMid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>',
    sndOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
    rules: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.8 2.1c-.9.5-1.3 1-1.3 1.9"/><circle cx="12" cy="17.2" r=".8" fill="currentColor"/></svg>'
  };

  /* ---------- ligne de côte Est élargie (océan pour x > coastX(z), promontoire sec sous le Donjon) ---------- */
  const coastX = z => 25.0 + Math.sin(z * 0.13) * 2.8 + Math.cos(z * 0.06) * 1.4 + 5.6 * Math.exp(-((z + 18.5) * (z + 18.5)) / 78.0);

  /* ---------- relief et bosquets autour du village (v329) ----------
     Avant : relief tiré au hasard à chaque visite, forêt du décor coupée triangle par triangle (feuillages sans tronc), arbres et
     rochers sans ombre sur un sol nu. Maintenant : un relief fixe, des bosquets plantés dessus, la même chose à chaque visite. */
  const douce = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) };
  const relief = (x, z) => {
    const r = Math.hypot(x, z), n = Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.09 + 0.4);
    const g = Math.sin(x * 0.055 + z * 0.031 + 2.1) * 0.62 + Math.cos(z * 0.07 - x * 0.024) * 0.38;
    return 0.04 + 0.34 * douce(19, 36, r) * (1 + n) + douce(42, 78, r) * (1 - douce(86, 118, r)) * (2.3 + 1.5 * g);
  };
  // hauteur vraie du sol affiché : au bord de mer il descend sous l'eau, comme dans raccord()
  const solFixe = (x, z) => { const k = douce(-1.0, 6.8, x - coastX(z)); return relief(x, z) * (1 - k) - 2.8 * k };
  /* bosquets : x, z, rayon, nombre d'arbres, taille mini, taille maxi, part de sapins. Rien devant le village (z > 2) à moins de 58 m,
     rien côté mer. */
  const BOSQ = [
    [-45, -12, 7, 8, 1.3, 1.9, 0.15], [-47, -29, 7, 8, 1.4, 2.0, 0.3], [-35, -50, 7, 8, 1.5, 2.1, 0.25], [-17, -51, 7, 8, 1.4, 2.0, 0.2],
    [2, -52, 7, 8, 1.5, 2.1, 0.35], [14, -57, 5, 5, 1.4, 1.9, 0.3], [-60, -20, 9, 9, 1.6, 2.3, 0.4], [-62, 4, 8, 8, 1.6, 2.2, 0.25],
    [-60, 23, 7, 7, 1.5, 2.2, 0.3], [-52, 42, 8, 7, 1.5, 2.2, 0.2], [-34, 58, 9, 7, 1.5, 2.1, 0.3], [-8, 66, 9, 6, 1.5, 2.1, 0.3],
    [-53, -52, 9, 9, 1.7, 2.4, 0.45], [-24, -70, 11, 9, 1.8, 2.5, 0.5], [0, -73, 10, 8, 1.8, 2.4, 0.5], [-73, -38, 9, 7, 1.9, 2.5, 0.5],
    [-76, -8, 9, 6, 1.9, 2.4, 0.45], [-75, 20, 9, 6, 1.8, 2.4, 0.4]
  ];
  let BOIS = null;
  function bois() {
    if (BOIS) return BOIS;
    let s = 5227; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647, RR = (a, b) => a + rn() * (b - a);
    const arbres = [], buissons = [], touffes = [], rochers = [], ombres = [];
    const libre = (x, z, d) => x < coastX(z) - 5 && !(z > 2 && Math.hypot(x, z) < 57) && Math.hypot(x, z) > 37.5
      && !(z > -44 && z < -33.5 && x > -40) && !arbres.some(a => Math.hypot(a[0] - x, a[2] - z) < d);
    BOSQ.forEach(([cx, cz, R, n, t0, t1, ps]) => {
      for (let k = 0, e = 0; k < n && e < 60; e++) {
        const a = rn() * 6.283, d = Math.sqrt(rn()) * R, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, t = RR(t0, t1) * (d > R * 0.72 ? 0.8 : 1);
        if (!libre(x, z, 1.55 * t + 0.6)) continue;
        const p = rn() < ps, u = rn(); k++;
        arbres.push([x, solFixe(x, z) - 0.13 * t, z, t, p ? 'p' : 'f', u < 0.5 ? 'v1' : u < 0.9 ? 'v2' : 'or', Math.hypot(x, z)]);
        ombres.push([x, z, (p ? 1.5 : 1.9) * t, (p ? 3.4 : 2.7) * t]);
      }
      // lisière : buissons, rochers à demi enterrés, herbes hautes au pied des troncs
      for (let k = 0; k < 5; k++) {
        const a = rn() * 6.283, d = R * RR(0.75, 1.25), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, t = RR(0.8, 1.5);
        if (!libre(x, z, 1.5)) continue;
        if (k < 4) { buissons.push([x, solFixe(x, z) - 0.1 * t, z, t]); ombres.push([x, z, 1.35 * t, 0]); }
        else { const m = RR(0.9, 1.7); rochers.push([x, solFixe(x, z) + m * 0.1, z, m * 1.35, m * 0.75, m, RR(-0.15, 0.15), RR(0, 6), RR(-0.15, 0.15), ['#8a8378', '#9d9484', '#77716a'][rn() * 3 | 0]]); ombres.push([x, z, 1.75 * m, 0]); }
      }
    });
    arbres.forEach(a => { for (let j = 0; j < 2; j++) { const w = rn() * 6.283, d = RR(0.5, 1.5) * a[3], x = a[0] + Math.cos(w) * d, z = a[2] + Math.sin(w) * d; touffes.push([x, solFixe(x, z), z, RR(0.7, 1.15)]) } });
    // herbe entre le village (elle s'arrêtait net à 32 m) et la lisière
    for (let k = 0; k < 620; k++) { const a = rn() * 6.283, r = 30 + Math.pow(rn(), 1.3) * 30, x = Math.cos(a) * r, z = Math.sin(a) * r; if (x < coastX(z) - 4.5) touffes.push([x, solFixe(x, z), z, RR(0.5, 0.95)]) }
    return BOIS = { arbres, buissons, touffes, rochers, ombres };
  }

  /* ---------- 1 badge discret et moderne par monument 3D du QG ---------- */
  // Même règle pour le chargement, le décor et les repères. Les accès restent gérés par debloque.
  function etatVillage() {
    const sv = _('SV'), histoire = _('histDone')(), acquis = _('debloque');
    const clans = sv.sermentFinal ? 5 : Math.min(5, Math.floor(histoire / 6));
    const visibles = new Set(['sanctuaire']);
    for (const id of Object.keys(UHQ_IDS)) {
      if (id === 'tit' && !window.Titans) continue;
      if (id === 'shop' ? histoire > 0 || sv.stage > 0 || sv.sermentFinal : acquis(id)) visibles.add(id);
    }
    const maisons = clans ? clans + 1 : histoire >= 3 ? 1 : 0;
    return { visibles, maisons, clans, cle: [clans, maisons, ...visibles].join('/') };
  }
  function actualiser() {
    const hub = _('HUB');
    if (hub.live && hub.etatVillage !== etatVillage().cle) hub.live = false;
  }

  function lieux() {
    const qr = _('qready')(), nc = _('nChests')(), px = (_('SV').ex || {}).pal | 0;
    const L = [
      { id: 'camp', label: 'Campagne', ico: 'camp', cls: 'main', pos: [0, 9.6, -27.5] },
      { id: 'cav', label: 'Caverne', ico: 'cav', pos: [-28.5, 7.4, -13.0] },
      { id: 'dj', label: 'Donjon', ico: 'dj', pos: [23.5, 11.4, -18.5] },
      { id: 'shop', label: 'Boutique', ico: 'shop', pos: [0.5, 5.8, -2.5] },
      { id: 'exp', label: 'Expédition' + (px > 1 ? ' · palier ' + px : ''), ico: 'exp', pos: [29.5, 7.4, -1.5] },
      { id: 'tri', label: 'Épreuves', ico: 'tri', pos: [-24.0, 6.4, 2.8] },
      { id: 'sanctuaire', label: 'Sanctuaire', ico: 'sanctuaire', cls: (qr || nc) ? 'hot' : '', badge: (qr + nc) || 0, modal: 1, pos: [-0.5, 5.2, 11.8] },
      { id: 'guilde', label: 'Guilde', ico: 'guilde', cls: 'hot', badge: (window.Guilde && Guilde.ready && Guilde.ready()) || 0, pos: [-18.5, 6.8, 13.8] },
      { id: 'pvp', label: 'Arène', ico: 'pvp', badge: (window.AreneRework && AreneRework.dailyReady && AreneRework.dailyReady()) ? '!' : 0, pos: [13.8, 5.6, 16.5] }
    ];
    if (window.Titans) L.push({ id: 'tit', label: 'Titans', ico: 'tit', pos: [-16.5, 7.8, -26.0] });
    return L;
  }

  /* ---------- chargeur GLB UHQ (models/qg_uhq/*.glb + textures PBR 1024x1024 partagées) ---------- */
  const UHQ_IDS = { camp: 1, cav: 1, dj: 1, shop: 1, guilde: 1, pvp: 1, tit: 1, exp: 1, tri: 1, sanctuaire: 1 };
  const UHQ_CACHE = {}, UHQ_PROM = {};
  let PBR_SHARED = null;
  const pbrReady = [];
  function getSharedPBR() {
    if (PBR_SHARED) return PBR_SHARED;
    const tl = new THREE.TextureLoader();
    const ld = p => {
      let t;
      pbrReady.push(new Promise(resolve => {
        t = tl.load('models/qg_uhq/tex/' + p + '?v=135', () => resolve(), undefined, () => resolve());
      }));
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = 4;
      return t;
    };
    PBR_SHARED = {
      stone: { nrm: ld('stone_nrm.webp'), rgh: ld('stone_rgh.webp'), s: 0.72 },
      wood:  { nrm: ld('wood_nrm.webp'),  rgh: ld('wood_rgh.webp'),  s: 0.68 },
      metal: { nrm: ld('metal_nrm.webp'), rgh: ld('metal_rgh.webp'), s: 0.42 },
      cloth: { nrm: ld('cloth_nrm.webp'), rgh: ld('cloth_rgh.webp'), s: 0.48 }
    };
    return PBR_SHARED;
  }
  function inferPBRKind(name, metal, isEmissive) {
    if (isEmissive) return null;
    const n = (name || '').toLowerCase();
    if (metal >= 0.35 || /gd|ir|bl|mt|au|br|rf|cn|anv/.test(n)) return 'metal';
    if (/wd|pl|dk|hl|wh|tr|log|beam|bark/.test(n)) return 'wood';
    if (/bn|cl|sl|c1|c2|rd|aw|fg|tn|vl/.test(n)) return 'cloth';
    return 'stone';
  }
  /* ---------- textures de détail Albedo HD procédurales (multiplient la couleur de chaque .glb UHQ !) ---------- */
  let DETAIL_MAPS = null;
  function getDetailMaps() {
    if (DETAIL_MAPS) return DETAIL_MAPS;
    const mk = (N, fn) => {
      const c = document.createElement('canvas'); c.width = c.height = N;
      const ctx = c.getContext('2d'); fn(ctx, N);
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
      t.repeat.set(3, 3);
      return t;
    };
    let s = 9001; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647;
    // 1. Pierre de taille / briques médiévales (Donjon, Arène, Caverne, Campagne, Guilde)
    const stone = mk(512, (ctx, N) => {
      ctx.fillStyle = '#c8c4bc'; ctx.fillRect(0, 0, N, N);
      const rows = 10, rh = N / rows;
      for (let r = 0; r < rows; r++) {
        const cols = 6 + (r % 2), cw = N / cols, off = (r & 1) ? cw * 0.5 : 0;
        for (let k = -1; k <= cols; k++) {
          const v = 212 + (rn() * 38 | 0);
          const g = ctx.createLinearGradient(0, r * rh, 0, (r + 1) * rh);
          g.addColorStop(0, `rgb(${Math.min(255, v + 10)},${Math.min(255, v + 8)},${Math.min(255, v + 5)})`);
          g.addColorStop(1, `rgb(${v - 22},${v - 24},${v - 26})`);
          ctx.fillStyle = g;
          ctx.fillRect(k * cw + off + 3, r * rh + 3, cw - 6, rh - 6);
        }
      }
      for (let i = 0; i < 3600; i++) {
        const v = rn() < 0.5 ? 255 : 110;
        ctx.fillStyle = `rgba(${v},${v},${v},${0.06 + rn() * 0.1})`;
        ctx.fillRect(rn() * N, rn() * N, 1.5 + rn() * 3, 1.5 + rn() * 3);
      }
    });
    // 2. Planches de bois sculptées (Navire Expédition, colombages Guilde, pontons)
    const wood = mk(512, (ctx, N) => {
      ctx.fillStyle = '#b4a696'; ctx.fillRect(0, 0, N, N);
      const planks = 8, ph = N / planks;
      for (let p = 0; p < planks; p++) {
        const v = 215 + (rn() * 34 | 0);
        ctx.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
        ctx.fillRect(0, p * ph + 2, N, ph - 4);
        for (let g = 0; g < 18; g++) {
          ctx.fillStyle = `rgba(90,70,50,${0.05 + rn() * 0.08})`;
          ctx.fillRect(0, p * ph + 3 + rn() * (ph - 6), N, 1 + rn() * 2.2);
        }
        // Joint vertical entre planches
        const jx = (rn() * N) | 0;
        ctx.fillStyle = 'rgba(70,55,40,0.45)';
        ctx.fillRect(jx, p * ph, 3, ph);
      }
    });
    // 3. Tuiles d'ardoise / tissu tramé (Toit bleu Guilde, flèches Donjon, voiles Navire, bannières)
    const cloth = mk(512, (ctx, N) => {
      ctx.fillStyle = '#c2c2cc'; ctx.fillRect(0, 0, N, N);
      const rows = 12, rh = N / rows;
      for (let r = 0; r < rows; r++) {
        const cols = 10, cw = N / cols, off = (r & 1) ? cw * 0.5 : 0;
        for (let k = -1; k <= cols; k++) {
          const v = 218 + (rn() * 32 | 0);
          const g = ctx.createLinearGradient(0, r * rh, 0, (r + 1) * rh);
          g.addColorStop(0, `rgb(${v},${v},${Math.min(255, v + 6)})`);
          g.addColorStop(1, `rgb(${v - 30},${v - 30},${v - 24})`);
          ctx.fillStyle = g;
          ctx.fillRect(k * cw + off + 2, r * rh + 2, cw - 4, rh - 3);
        }
      }
      for (let i = 0; i < 1800; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.05 + rn() * 0.08})`;
        ctx.fillRect(rn() * N, rn() * N, 2, 2);
      }
    });
    // 4. Métal brossé (or, fer forgé, anneaux)
    const metal = mk(256, (ctx, N) => {
      ctx.fillStyle = '#ececec'; ctx.fillRect(0, 0, N, N);
      for (let i = 0; i < 600; i++) {
        const v = rn() < 0.5 ? 255 : 180;
        ctx.fillStyle = `rgba(${v},${v},${v},0.12)`;
        ctx.fillRect(0, rn() * N, N, 1 + rn() * 1.5);
      }
    });
    DETAIL_MAPS = { stone, wood, cloth, metal };
    return DETAIL_MAPS;
  }

  /* ---------- lot qg 19/12 : matière des monuments (pierre appareillée, toits de lauzes) ----------
     Les .glb de l'accueil ont des UV « en boîte » à 0,38 par mètre. Les textures de détail d'origine (répétées 3 fois) y
     dessinaient des assises de 9 cm : invisibles depuis la caméra de l'accueil, d'où des murs unis façon jouet.
     Ici : assises de ~53 cm, une teinte par pierre, joints creusés (relief assorti). Deux images 512 px + leurs reliefs,
     fabriquées une seule fois et gardées (cache du module). Elles MULTIPLIENT la couleur du matériau (255 = inchangé). */
  let MAT_MAPS = null;
  function h2n(hArr, N, strength) {
    const c = document.createElement('canvas'); c.width = c.height = N;
    const ctx = c.getContext('2d'), im = ctx.createImageData(N, N), d = im.data;
    // All three tileable height maps are powers of two.
    const mask=N-1;
    for(let y=0,i=0;y<N;y++){
     const row=y*N, up=((y-1)&mask)*N, down=((y+1)&mask)*N;
     for(let x=0;x<N;x++,i+=4){
      const dx=(hArr[row+((x+1)&mask)]-hArr[row+((x-1)&mask)])*strength;
      const dy=(hArr[down+x]-hArr[up+x])*strength;
      const inv=1/Math.sqrt(dx*dx+dy*dy+1);
      d[i] = (-dx * inv * 0.5 + 0.5) * 255; d[i + 1] = (-dy * inv * 0.5 + 0.5) * 255; d[i + 2] = (inv * 0.5 + 0.5) * 255; d[i + 3] = 255;
     }
    }
    ctx.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.flipY = false;
    return t;
  }
  function matiereMaps() {
    if (MAT_MAPS) return MAT_MAPS;
    let s = 52711; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647;
    /* un appareil de blocs : rangs de même hauteur, blocs de largeur variable, décalés d'un rang à l'autre.
       opt : rangs, largeur mini / maxi d'un bloc (px), joint (px), biseau (px), teinte mini, part de blocs sombres, tuile (ombre sous le rang du dessus) */
    const appareil = (N, o) => {
      const c = document.createElement('canvas'); c.width = c.height = N;
      const x = c.getContext('2d'), H = new Float32Array(N * N), rh = N / o.rangs, j = o.joint;
      x.fillStyle = o.fond; x.fillRect(0, 0, N, N);
      for (let r = 0; r < o.rangs; r++) {
        const L = []; let w = 0;
        while (w < N - o.min * 0.6) { const b = o.min + rn() * (o.max - o.min); L.push(b); w += b; }
        const k = N / w, x0 = rn() * N; let px = x0;
        L.forEach(b0 => {
          const b = b0 * k, v = rn() < o.sombres ? o.t0 - 0.1 + rn() * 0.08 : o.t0 + rn() * (1 - o.t0), ch = (rn() - 0.5) * 0.07, hh = 0.74 + rn() * 0.26;
          const R = Math.min(255, 255 * v * (1 + ch)) | 0, G = Math.min(255, 255 * v) | 0, B = Math.min(255, 255 * v * (1 - ch)) | 0;
          for (let rep = -1; rep <= 1; rep++) {
            const bx = px + rep * N, by = r * rh; if (bx > N || bx + b < 0) continue;
            const g = x.createLinearGradient(0, by + j, 0, by + rh);
            if (o.tuile) { g.addColorStop(0, `rgb(${R * 0.62 | 0},${G * 0.62 | 0},${B * 0.62 | 0})`); g.addColorStop(0.32, `rgb(${R * 0.9 | 0},${G * 0.9 | 0},${B * 0.9 | 0})`); g.addColorStop(1, `rgb(${R},${G},${B})`); }
            else { g.addColorStop(0, `rgb(${R},${G},${B})`); g.addColorStop(0.7, `rgb(${R * 0.95 | 0},${G * 0.95 | 0},${B * 0.95 | 0})`); g.addColorStop(1, `rgb(${R * 0.8 | 0},${G * 0.8 | 0},${B * 0.8 | 0})`); }
            x.fillStyle = g; x.fillRect(bx + j / 2, by + j / 2, b - j, rh - j);
            // relief : bloc bombé aux bords biseautés (tuile : pente, le bas de la tuile dépasse)
            const X0 = Math.max(0, Math.ceil(bx + j / 2)), X1 = Math.min(N - 1, Math.floor(bx + b - j / 2)), Y0 = Math.ceil(by + j / 2), Y1 = Math.floor(by + rh - j / 2);
            for (let yy = Y0; yy <= Y1; yy++) {
              const ey = Math.min(yy - Y0, Y1 - yy) / o.biseau, wy = ey < 1 ? ey * ey * (3 - 2 * ey) : 1, pente = o.tuile ? 0.35 + 0.65 * (yy - Y0) / (Y1 - Y0) : 1;
              for (let xx = X0; xx <= X1; xx++) {
                const ex = Math.min(xx - (bx + j / 2), (bx + b - j / 2) - xx) / o.biseau, wx = ex < 1 ? Math.max(0, ex * ex * (3 - 2 * ex)) : 1;
                H[yy * N + xx] = hh * wx * wy * pente;
              }
            }
          }
          px += b;
        });
      }
      // grain, éclats clairs et sombres, coulures verticales discrètes
      for (let i = 0; i < 2600; i++) { const v = rn() < 0.5 ? 255 : 60; x.fillStyle = `rgba(${v},${v},${v},${0.04 + rn() * 0.07})`; x.fillRect(rn() * N, rn() * N, 1.5 + rn() * 3.5, 1.5 + rn() * 3.5); }
      if (!o.tuile) for (let i = 0; i < 14; i++) { const cx = rn() * N, cy = rn() * N, ln = 40 + rn() * 120, g = x.createLinearGradient(0, cy, 0, cy + ln); g.addColorStop(0, 'rgba(40,36,30,.16)'); g.addColorStop(1, 'rgba(40,36,30,0)'); x.fillStyle = g; x.fillRect(cx, cy, 5 + rn() * 12, ln); }
      const col = new THREE.CanvasTexture(c); col.wrapS = col.wrapT = THREE.RepeatWrapping; col.anisotropy = 8; col.flipY = false;
      col.repeat.set(o.rep, o.rep);
      return { col, nrm: h2n(H, N, o.force) };
    };
    MAT_MAPS = {
      // pierre de taille : 5 assises par image, image = 2,63 m de mur (répétition 1) -> assises de 53 cm
      mur: appareil(512, { rangs: 5, min: 112, max: 205, joint: 9, biseau: 9, t0: 0.72, sombres: 0.12, fond: '#5a544c', force: 3.4, rep: 1.0 }),
      // lauzes : 8 rangs par image, image = 2,2 m de toit (répétition 1,2) -> rangs de 27 cm
      tuile: appareil(512, { rangs: 8, min: 58, max: 96, joint: 4, biseau: 5, t0: 0.66, sombres: 0.16, fond: '#4c4c52', force: 2.6, rep: 1.2, tuile: 1 })
    };
    return MAT_MAPS;
  }
  /* par modèle (.glb) puis par nom de matériau : [couleur ou null (celle du .glb), image de détail, rugosité, force du relief].
     Les maisons, la tour de garde et la fontaine gardent leurs matières d'origine : c'est le style visé. */
  const MATIERE = {
    dj: { st1: ['#4a4658', 'mur', 0.9, 1.0], st2: ['#676178', 'mur', 0.88, 1.0], st3: ['#7e788c', 'mur', 0.86, 1.0], cl_rf: ['#353049', 'tuile', 0.8, 0.9] },
    pvp: { st1: ['#a39273', 'mur', 0.9, 1.0], st2: ['#85775f', 'mur', 0.92, 1.0], st3: ['#b6a482', 'mur', 0.88, 1.0], st_snd: ['#b99a68', 'mur', 0.95, 0.5] },
    sanctuaire: { st1: ['#5f584d', 'mur', 0.9, 1.0], mb2: ['#6d6557', 'mur', 0.88, 1.0], mb1: ['#7a7263', 'mur', 0.86, 1.0] },
    tri: { mb2: ['#9d95a8', 'mur', 0.84, 1.0], mb1: ['#bbb3c2', 'mur', 0.8, 1.0] },
    guilde: { st1: ['#857d72', 'mur', 0.9, 1.0], st2: ['#a79d8b', 'mur', 0.88, 1.0], cl_rf: ['#2c4f86', 'tuile', 0.8, 0.9] },
    camp: { st: ['#a89e8a', 'mur', 0.86, 1.0] },
    exp: { st: ['#cfc6b3', 'mur', 0.86, 0.9] }
  };
  /* Donjon : le .glb publié commence à 1,59 m du sol (son socle manque) : on voyait dessous, et les deux mâts de bannière
     posés au sol faisaient des « pattes ». Un socle de pierre taluté + un perron sous la porte, ajoutés au modèle chargé
     (une seule géométrie, 58 triangles, même matière que les murs bas). Repère du .glb : la porte est du côté -z. */
  function socleDonjon(mat) {
    const P = [], N = [], U = [], C = [], K = 0.38;
    const quad = (a, b, c, d) => {            // a,b,c,d dans le sens direct vu de l'extérieur
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
      [a, b, c, a, c, d].forEach(p => {
        P.push(p[0], p[1], p[2]); N.push(nx, ny, nz);
        { const k = ay > 0.9 ? 0.96 : 0.74 + 0.24 * Math.max(0, Math.min(1, (p[1] + 0.2) / 1.8)); C.push(k, k, k); }   // ombre douce vers le pied (les matériaux du .glb lisent une teinte par sommet)
        if (ay >= ax && ay >= az) U.push(p[0] * K, p[2] * K); else if (ax >= az) U.push(p[2] * K, p[1] * K); else U.push(p[0] * K, p[1] * K);
      });
    };
    const pave = (x0, x1, y0, y1, z0, z1, t = 0) => {   // boîte dont le bas s'évase de t (talus)
      const A = [x0 - t, y0, z0 - t], B = [x1 + t, y0, z0 - t], C = [x1 + t, y0, z1 + t], D = [x0 - t, y0, z1 + t], E = [x0, y1, z0], F = [x1, y1, z0], G = [x1, y1, z1], H = [x0, y1, z1];
      quad(E, H, G, F); quad(A, E, F, B); quad(B, F, G, C); quad(C, G, H, D); quad(D, H, E, A);
    };
    pave(-4.42, 4.42, -1.2, 1.62, -4.42, 4.42, 0.95);
    for (let k = 0; k < 4; k++) pave(-2.05, 2.05, -1.2, 1.62 - k * 0.405, -5.5 - k * 0.6, -4.0);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.name = 'socle_dj';
    return m;
  }

  function parseGLB(ab, id) {
    const dv = new DataView(ab);
    if (dv.getUint32(0, true) !== 0x46546C67) return null;
    let off = 12, json = null, binOff = 0;
    while (off + 8 <= ab.byteLength) {
      const len = dv.getUint32(off, true), typ = dv.getUint32(off + 4, true);
      if (typ === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, off + 8, len)));
      else if (typ === 0x004E4942) binOff = off + 8;
      off += 8 + len;
    }
    if (!json || !binOff) return null;
    const TY = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }, NB = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
    const acc = i => {
      const a = json.accessors[i], bv = json.bufferViews[a.bufferView], T = TY[a.componentType], n = NB[a.type] || 1;
      const start = binOff + (bv.byteOffset || 0) + (a.byteOffset || 0);
      return { arr: new T(ab, start, a.count * n), n, norm: a.componentType === 5121 || a.componentType === 5123 };
    };
    const shared = getSharedPBR();
    const details = getDetailMaps();
    const mats = (json.materials || []).map(m => {
      const p = m.pbrMetallicRoughness || {}, c = p.baseColorFactor || [0.8, 0.8, 0.8, 1];
      const ef = m.emissiveFactor || [0, 0, 0], es = (m.extensions && m.extensions.KHR_materials_emissive_strength && m.extensions.KHR_materials_emissive_strength.emissiveStrength) || 1;
      const mn = m.name || '';
      const isEm = (ef[0] + ef[1] + ef[2]) > 0.02;
      const met = p.metallicFactor != null ? p.metallicFactor : 0.05;
      const isGold = mn === 'gd' || mn === 'gold';
      const isRoof = mn === 'cl_rf' || mn === 'rf';
      const isWallPlaster = mn === 'wl';
      const isTimber = mn === 'wd' || mn === 'wd1' || mn === 'wd2' || mn === 'wd_dk';
      const isStone = mn === 'st' || mn === 'st1' || mn === 'st2' || mn === 'st3' || mn === 'mb1' || mn === 'mb2' || mn === 'st_snd';
      const isTrim = isGold || isEm || mn === 'wm' || mn === 'win' || mn === 'cr' || mn.indexOf('bn') === 0 || mn === 'cl_sl';
      const opt = {
        color: new THREE.Color(c[0], c[1], c[2]),
        roughness: p.roughnessFactor != null ? p.roughnessFactor : 0.72,
        metalness: met,
        emissive: new THREE.Color(ef[0], ef[1], ef[2]),
        emissiveIntensity: isEm ? es * 0.92 : 0,
        envMapIntensity: isGold ? 1.65 : isRoof ? 0.95 : 0.82,
        side: isWallPlaster ? THREE.FrontSide : THREE.DoubleSide
      };
      // Décalage de profondeur par couche architecturale : élimine tout Z-fighting (clignotement bois/crépi/pierre)
      if (isWallPlaster) { opt.polygonOffset = true; opt.polygonOffsetFactor = 2.5; opt.polygonOffsetUnits = 2.5; }
      else if (isStone) { opt.polygonOffset = true; opt.polygonOffsetFactor = 0.5; opt.polygonOffsetUnits = 0.5; }
      else if (isRoof) { opt.polygonOffset = true; opt.polygonOffsetFactor = -1.0; opt.polygonOffsetUnits = -1.0; }
      else if (isTimber) { opt.polygonOffset = true; opt.polygonOffsetFactor = -1.5; opt.polygonOffsetUnits = -1.5; }
      else if (isTrim) { opt.polygonOffset = true; opt.polygonOffsetFactor = -2.5; opt.polygonOffsetUnits = -2.5; }

      const kind = inferPBRKind(mn, met, isEm);
      const q = !isEm && MATIERE[id] && MATIERE[id][mn];   // lot qg 19/12 : matière propre à ce monument
      if (q && q[0]) opt.color = new THREE.Color(q[0]);
      if (q && q[1]) {
        const mm = matiereMaps()[q[1]];
        opt.map = mm.col; opt.normalMap = mm.nrm; opt.normalScale = new THREE.Vector2(q[3], q[3]);
        opt.roughness = isRoof ? Math.min(q[2], 0.66) : q[2]; opt.metalness = isRoof ? 0.08 : 0;
        opt.envMapIntensity = isRoof ? 0.96 : 0.72;
      } else if (kind && shared[kind]) {
        opt.map = details[kind] || details.stone;
        opt.normalMap = shared[kind].nrm;
        opt.normalScale = new THREE.Vector2(shared[kind].s * 1.25, shared[kind].s * 1.25);
        opt.roughnessMap = shared[kind].rgh;
      }
      if (isGold && !isEm) { opt.metalness = 0.88; opt.roughness = 0.22; opt.envMapIntensity = 1.65; }
      const mt = new THREE.MeshStandardMaterial(opt); mt.name = mn;
      // Lumen AAA architectural : contact AO au pied du bâtiment + Fresnel doré couchant + rebond ciel/prairie
      if (!isEm && !mt.userData._qgLumen) {
        mt.userData._qgLumen = 1;
        const rimK = isGold ? 0.42 : isRoof ? 0.34 : 0.24;
        const aoK = (id === 'exp' || isRoof) ? 0.14 : 0.26;
        mt.onBeforeCompile = function (sh) {
          sh.vertexShader = 'varying float vBldY;\n' + sh.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\nvBldY = (modelMatrix * vec4(transformed, 1.0)).y;'
          );
          sh.fragmentShader = 'varying float vBldY;\n' + sh.fragmentShader
            .replace(
              '#include <dithering_fragment>',
              `{
                vec3 _bn = normalize(normal);
                vec3 _bv = normalize(vViewPosition);
                float _bFr = pow(clamp(1.0 - abs(dot(_bn, _bv)), 0.0, 1.0), 3.0);
                float _bUp = clamp(_bn.y * 0.5 + 0.5, 0.0, 1.0);
                float _bAo = mix(${(1.0 - aoK).toFixed(2)}, 1.0, smoothstep(0.05, 1.75, vBldY));
                gl_FragColor.rgb *= _bAo;
                gl_FragColor.rgb += vec3(1.0, 0.88, 0.62) * (_bFr * ${rimK.toFixed(2)} * (0.28 + 0.72 * _bUp));
                gl_FragColor.rgb += vec3(0.40, 0.52, 0.28) * ((1.0 - _bUp) * 0.055 * (1.0 - smoothstep(0.0, 5.5, vBldY)));
              }
              #include <dithering_fragment>`
            );
        };
        mt.customProgramCacheKey = () => 'qglum_' + rimK.toFixed(2) + '_' + aoK.toFixed(2);
      }
      return mt;
    });
    const root = new THREE.Group();
    (json.meshes || []).forEach(ms => {
      (ms.primitives || []).forEach(pr => {
        const g = new THREE.BufferGeometry();
        const mat = pr.material != null ? mats[pr.material] : new THREE.MeshStandardMaterial({ color: 0xcccccc });
        const pos = acc(pr.attributes.POSITION);
        // Correctif géométrique définitif Guilde : le crépi (wl) et les colombages bois (wd) partageaient le même plan X = ±3.05 m.
        // On rentre wl de 2.2 % (~6.5 cm) derrière la charpente bois : Z-fighting mathématiquement impossible sous tout angle !
        if (id === 'guilde' && mat && mat.name === 'wl') {
          const pa = new Float32Array(pos.arr);
          for (let i = 0; i < pa.length; i += 3) { pa[i] *= 0.978; pa[i + 2] *= 0.978; }
          pos.arr = pa;
        }
        g.setAttribute('position', new THREE.BufferAttribute(pos.arr, 3));
        if (pr.attributes.NORMAL != null) { const nor = acc(pr.attributes.NORMAL); g.setAttribute('normal', new THREE.BufferAttribute(nor.arr, 3)); }
        else g.computeVertexNormals();
        if (pr.attributes.TEXCOORD_0 != null) { const uv = acc(pr.attributes.TEXCOORD_0); g.setAttribute('uv', new THREE.BufferAttribute(uv.arr, 2)); }
        else {
          // Projection UV triplanaire automatique pour les meshes sans UV (garantit le détail brique/bois/tuile partout !)
          const pa = pos.arr, nrm = g.attributes.normal.array, uvs = new Float32Array((pa.length / 3) * 2);
          for (let i = 0, j = 0; i < pa.length; i += 3, j += 2) {
            const nx = Math.abs(nrm[i]), ny = Math.abs(nrm[i + 1]), nz = Math.abs(nrm[i + 2]);
            if (ny >= nx && ny >= nz) { uvs[j] = pa[i] * 0.28; uvs[j + 1] = pa[i + 2] * 0.28; }
            else if (nx >= nz) { uvs[j] = pa[i + 2] * 0.28; uvs[j + 1] = pa[i + 1] * 0.28; }
            else { uvs[j] = pa[i] * 0.28; uvs[j + 1] = pa[i + 1] * 0.28; }
          }
          g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        }
        let hasVC = false;
        if (pr.attributes.COLOR_0 != null) {
          const col = acc(pr.attributes.COLOR_0);
          g.setAttribute('color', new THREE.BufferAttribute(col.arr, col.n, col.norm));
          hasVC = true;
        }
        if (pr.indices != null) { const idx = acc(pr.indices); g.setIndex(new THREE.BufferAttribute(idx.arr, 1)); }
        if (hasVC && !mat.vertexColors) { mat.vertexColors = true; mat.needsUpdate = true; }
        const mesh = new THREE.Mesh(g, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        root.add(mesh);
      });
    });
    return root;
  }
  /* lot qg 19/12 : Donjon. Socle ajouté (voir socleDonjon) et modèle tourné d'un demi-tour SUR PLACE : la porte, les bannières et
     la rosace du .glb sont du côté -z, on ne voyait que le dos du château. Position, étiquette et clic inchangés. */
  function finDonjon(root) {
    let mat = null;
    root.traverse(o => { if (o.isMesh && o.material && o.material.name === 'st2') mat = o.material; });
    if (mat) root.add(socleDonjon(mat));
    root.rotation.y = Math.PI;
  }
  function loadUHQ(id, cb) {
    if (UHQ_CACHE[id]) { if (cb) cb(UHQ_CACHE[id]); return UHQ_PROM[id]; }
    if (!UHQ_PROM[id]) {
      UHQ_PROM[id] = fetch('models/qg_uhq/' + id + '.glb?v=293')
        .then(r => r.ok ? r.arrayBuffer() : null)
        .then(ab => { const sc = ab ? parseGLB(ab, id) : null; if (sc && id === 'dj') finDonjon(sc); if (sc) UHQ_CACHE[id] = sc; return sc; })
        .catch(e => { console.error('UHQ_ERR', id, e); return null; });
    }
    if (cb) UHQ_PROM[id].then(sc => { if (sc) cb(sc); });
    return UHQ_PROM[id];
  }
  // Clones share their GL buffers and materials with the 14 cached prototypes.
  // Keep them for a quick round trip, then release only the GPU copies.
  let retireUHQ = 0;
  function retainVillage(base) {
    clearTimeout(retireUHQ);
    base.addEventListener('removed', function left() {
      base.removeEventListener('removed', left);
      clearTimeout(retireUHQ);
      retireUHQ = setTimeout(() => {
        const materials = new Set();
        for (const root of Object.values(UHQ_CACHE)) root.traverse(o => {
          if (!o.isMesh) return;
          o.geometry.dispose();
          materials.add(o.material);
        });
        materials.forEach(m => m.dispose());
      }, matchMedia('(pointer:coarse)').matches ? 8000 : 30000);
    });
  }
  function fixedVillageMesh(o) {
    o.userData.shared = true;
    o.updateMatrix();
    o.matrixAutoUpdate = false;
  }
  function placeDecoUHQ(parent, id, x, y, z, ry = 0, sc = 1) {
    const h = new THREE.Group();
    h.position.set(x, y, z); h.rotation.y = ry; h.scale.setScalar(sc);
    parent.add(h);
    loadUHQ(id, proto => {
      if (!h.parent) return;
      const cl = proto.clone(true);
      cl.traverse(o => { if (o.isMesh) { fixedVillageMesh(o); o.castShadow = (id === 'fontaine'); o.receiveShadow = true; o.raycast = () => {}; } });
      h.add(cl);
    });
    return h;
  }
  function mountUHQ(g, id) {
    if (!UHQ_IDS[id]) return;
    loadUHQ(id, sc => {
      if (!g.parent || g.userData.uhqFait) return;   // déjà posé à la fin de build()
      g.userData.uhqFait = 1;
      /* les formes provisoires retirées sont libérées. Avant : retirées sans l'être, ~220 géométries de plus en mémoire à
         chaque retour sur l'accueil (mesuré : 465 -> 1827 en 6 allers-retours accueil / combat). */
      g.children.slice().forEach(ch => {
        if (ch.isSprite || (ch.userData && ch.userData.keep)) return;
        g.remove(ch); ch.traverse(o => { if (o.geometry && !o.isSprite && !(o.userData && o.userData.shared)) o.geometry.dispose(); });
      });
      const cl = sc.clone(true);
      cl.name = 'uhq_' + id;
      cl.traverse(o => { if (o.isMesh) { fixedVillageMesh(o); o.castShadow = o.receiveShadow = true; o.userData.go = id; } });
      cl.userData.go = id;
      g.add(cl);
    });
  }

  /* ---------- textures procédurales HD (pavés 1024x1024, feuillage 512x512, écorce 512x512) ---------- */
  let QG_MAPS = null;
  function qgMaps() {
    if (QG_MAPS) return QG_MAPS;
    const mkC = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
    // 1. Pavés médiévaux 512x512 (Albedo + Normal — 4x plus rapide au démarrage, même netteté avec anisotropy 8)
    const CN = 512, cc = mkC(CN), cctx = cc.getContext('2d');
    cctx.fillStyle = '#877d6e'; cctx.fillRect(0, 0, CN, CN);
    const ch = new Float32Array(CN * CN).fill(0.15);
    let s = 1337; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const rows = 14, rh = CN / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 10 + (r % 3), cw = CN / cols, off = (r & 1) ? cw * 0.5 : 0;
      for (let k = -1; k <= cols; k++) {
        const bx = k * cw + off + (rn() - 0.5) * 4;
        const by = r * rh + (rn() - 0.5) * 3;
        const bw = cw - 5 + (rn() - 0.5) * 2;
        const bh = rh - 5 + (rn() - 0.5) * 2;
        const tone = 162 + (rn() * 44 | 0);
        const warm = 14 + (rn() * 16 | 0);
        const rr = Math.min(255, tone + warm), gg = Math.min(255, tone + (warm >> 1)), bb = Math.max(95, tone - 18 + (rn() * 14 | 0));
        const g = cctx.createLinearGradient(bx, by, bx + bw, by + bh);
        g.addColorStop(0, `rgb(${Math.min(255, rr + 14)},${Math.min(255, gg + 12)},${Math.min(255, bb + 8)})`);
        g.addColorStop(1, `rgb(${Math.max(40, rr - 20)},${Math.max(40, gg - 18)},${Math.max(35, bb - 16)})`);
        cctx.fillStyle = g;
        cctx.beginPath();
        cctx.roundRect ? cctx.roundRect(bx + 3, by + 3, bw, bh, 8) : cctx.rect(bx + 3, by + 3, bw, bh);
        cctx.fill();
        // Hauteur pour la normal map
        const x0 = Math.max(0, (bx + 4) | 0), x1 = Math.min(CN - 1, (bx + bw + 2) | 0);
        const y0 = Math.max(0, (by + 4) | 0), y1 = Math.min(CN - 1, (by + bh + 2) | 0);
        const baseH = 0.72 + rn() * 0.22;
        for (let py = y0; py <= y1; py++) {
          const ey = Math.min(py - y0, y1 - py) / 7;
          const wy = ey < 1 ? ey * ey * (3 - 2 * ey) : 1;
          for (let px = x0; px <= x1; px++) {
            const ex = Math.min(px - x0, x1 - px) / 7;
            const wx = ex < 1 ? ex * ex * (3 - 2 * ex) : 1;
            const grain = (Math.sin(px * 0.31 + py * 0.17) * 0.04);
            ch[py * CN + px] = Math.max(ch[py * CN + px], 0.15 + (baseH + grain) * wx * wy);
          }
        }
      }
    }
    // Micro-grain & mousse discrète dans les joints
    for (let i = 0; i < 1600; i++) {
      const px = rn() * CN, py = rn() * CN, rad = 1 + rn() * 2.4;
      cctx.fillStyle = rn() < 0.18 ? 'rgba(92,126,64,0.22)' : (rn() < 0.5 ? 'rgba(255,246,228,0.12)' : 'rgba(55,46,36,0.16)');
      cctx.fillRect(px, py, rad, rad);
    }
    const cobCol = new THREE.CanvasTexture(cc);
    cobCol.wrapS = cobCol.wrapT = THREE.RepeatWrapping; cobCol.anisotropy = 8; cobCol.encoding = THREE.sRGBEncoding;
    const cobNrm = h2n(ch, CN, 2.6);
    cobNrm.anisotropy = 8; cobNrm.flipY = true;

    // lot qg 19/12 : les textures de feuillage et d'écorce (2 et 3) servaient aux arbres à facettes, remplacés par vegetation()
    QG_MAPS = { cobCol, cobNrm };
    return QG_MAPS;
  }

  /* ---------- géométrie des rochers du village ---------- */
  function mkRockGeo() {
    const g = new THREE.IcosahedronGeometry(1, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const d = 1 + 0.18 * Math.sin(x * 3.5 + z * 2.8) * Math.cos(y * 3.2) + 0.07 * Math.cos(x * 7.2 - y * 6.1);
      p.setXYZ(i, x * d, y * d, z * d);
    }
    g.computeVertexNormals();
    return g;
  }

  let ROC_GEO = null;
  const rocGeo = () => ROC_GEO || (ROC_GEO = lisse(mkRockGeo()));   // lot qg 19/12 : rochers lissés (avant : facettes plates), faits une fois

  /* ---------- lot qg 19/12 : arbres, buissons et herbe du village en cartes de feuillage ----------
     Avant : boules à facettes (320 triangles plats chacune), cônes empilés et petits cônes verts posés au sol.
     Maintenant : le même dessin que la forêt du décor (cartes de feuilles croisées, normales « en boule », texture de
     feuilles du jeu, balancement au vent), avec un cœur sombre pour le volume. Tout tient en 4 objets (feuilles, aiguilles,
     herbe, bois) au lieu de 5, avec 5 fois moins de triangles. Les géométries et matériaux sont faits UNE fois et gardés
     (userData.shared : le nettoyage du jeu ne les libère pas, l'accueil les retrouve à chaque retour de combat). */
  const VEGS = {};
  function lisse(g) {   // normales lissées d'une géométrie sans index (sinon three.js fait des facettes plates)
    const p = g.attributes.position, n = p.count, acc = new Map(), key = i => Math.round(p.getX(i) * 1e3) + ',' + Math.round(p.getY(i) * 1e3) + ',' + Math.round(p.getZ(i) * 1e3);
    g.computeVertexNormals(); const N = g.attributes.normal;
    for (let i = 0; i < n; i++) { const k = key(i); let a = acc.get(k); if (!a) acc.set(k, a = [0, 0, 0]); a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); }
    for (let i = 0; i < n; i++) { const a = acc.get(key(i)), l = Math.hypot(a[0], a[1], a[2]) || 1; N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
    N.needsUpdate = true; return g;
  }
  function vegetation(base, arbres, buissons, touffes, rk, loin) {
    let VEG = VEGS[+!!loin];
    if (!VEG) {
      let sd = loin ? 41521 : 90317; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647, RR = (a, b) => a + rn() * (b - a);
      const lot = () => ({ P: [], N: [], U: [], C: [], I: [] });
      const F = lot(), S = lot(), G = lot(), B = lot();   // feuilles, aiguilles, herbe, bois (troncs + cœurs sombres)
      const v = new THREE.Vector3(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), s3 = new THREE.Vector3(), nm = new THREE.Vector3();
      const C = h => new THREE.Color(h);
      // une carte : plan (l x h) dont le point d'ancrage (ax, ay en parts de carte) est posé en (cx,cy,cz), tourné rz puis rx puis ry.
      // normales « en boule » autour de (ox,oy,oz), ou verticales (haut = 1) ; teinte c, plus sombre en bas (k0) qu'en haut (k1)
      const carte = (L, cx, cy, cz, l, h, ax, ay, rx, ry, rz, ox, oy, oz, haut, c, k0, k1) => {
        const n0 = L.P.length / 3; m4.compose(v.set(cx, cy, cz), q4.setFromEuler(e3.set(rx, ry, rz, 'YXZ')), s3.set(1, 1, 1));
        [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, w]) => {
          v.set((u - ax) * l, (w - ay) * h, 0).applyMatrix4(m4); L.P.push(v.x, v.y, v.z);
          if (haut) L.N.push(haut[0], haut[1], haut[2]);
          else { const dx = v.x - ox, dy = v.y - oy, dz = v.z - oz, d = Math.hypot(dx, dy, dz) || 1; L.N.push(dx / d, dy / d, dz / d); }
          L.U.push(u, w); const k = w ? k1 : k0; L.C.push(c.r * k, c.g * k, c.b * k);
        });
        L.I.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3, n0, n0 + 2, n0 + 1, n0, n0 + 3, n0 + 2);   // les deux faces, mêmes normales
      };
      // un volume plein (tronc, cœur du feuillage) : géométrie unité posée, tournée, étirée ; teinte du bas (k0) au haut (k1)
      const solide = (geo, x, y, z, sx, sy, sz, rx, ry, rz, c, k0, k1) => {
        const p = geo.attributes.position, n = geo.attributes.normal, ix = geo.index.array, n0 = B.P.length / 3;
        m4.compose(v.set(x, y, z), q4.setFromEuler(e3.set(rx, ry, rz)), s3.set(sx, sy, sz));
        for (let i = 0; i < p.count; i++) {
          const py = p.getY(i); v.fromBufferAttribute(p, i).applyMatrix4(m4); B.P.push(v.x, v.y, v.z);
          nm.set(n.getX(i) / sx, n.getY(i) / sy, n.getZ(i) / sz).applyQuaternion(q4).normalize(); B.N.push(nm.x, nm.y, nm.z);
          B.U.push(v.x * 0.45 + v.z * 0.2, v.y * 0.45); const k = k0 + (k1 - k0) * (py + 0.5); B.C.push(c.r * k, c.g * k, c.b * k);
        }
        for (let i = 0; i < ix.length; i++) B.I.push(n0 + ix[i]);
      };
      const gTronc = new THREE.CylinderGeometry(0.55, 1, 1, 7, 1, true), gBoule = new THREE.SphereGeometry(0.5, 8, 6), gCone = new THREE.ConeGeometry(1, 1, 8, 1, true);
      const brun = C('#6b4a30'), brunS = C('#5d4029');
      const PAL = {
        v1: ['#3f7a34', '#57923c', '#6f9836'].map(C),   // les verts de la forêt du décor
        v2: ['#417f38', '#5c9c44', '#7dae4e'].map(C),
        or: ['#b07f2c', '#cc9a3a', '#e0b654'].map(C),   // érable doré
        ro: ['#cf7f9f', '#e39dba', '#f2bfd3'].map(C),   // cerisier en fleurs
        sa: ['#34704a', '#448556', '#559a5e'].map(C)    // sapin
      };
      // la lumière du soir gagne avec la distance (r = éloignement du village, absent pour les arbres du village)
      const soir = C('#b98f45'), dore = (pal, r) => r ? pal.map(c => c.clone().lerp(soir, 0.5 * douce(38, 86, r))) : pal;
      const feuillu = (x, y, z, t, pal, r) => {
        solide(gTronc, x, y + 1.05 * t, z, 0.27 * t, 2.1 * t, 0.27 * t, RR(-0.05, 0.05), RR(0, 3), RR(-0.05, 0.05), brun, 0.7, 1);
        // Branches fourchues et contreforts du tronc dans le lot d'écorce.
        for(let i=0;i<(r>52?0:r?3:6);i++){
          const a=i*2.4+x, dx=Math.cos(a), dz=-Math.sin(a), scale=t*(.87+.16*Math.cos(z+i));
          solide(gTronc,x+dx*.32*t,y+.17*t,z+dz*.32*t,.14*t,.88*t,.14*t,0,a,-1.98,brun,.58,.89);
          solide(gTronc,x+dx*.42*scale,y+(1.54+.12*i)*t,z+dz*.42*scale,.124*t,1.31*scale,.12*t,0,a,-.76,brun,.72,1.08);
        }
        const cy = y + 2.6 * t, som = pal[0].clone().multiplyScalar(0.7);
        solide(gBoule, x, cy + 0.22 * t, z, 1.8 * t, 1.35 * t, 1.8 * t, 0, RR(0, 3), 0, som, 0.78, 1.15);
        for (let i = 0; i < 9; i++) {
          const top = i === 8, a = i / 8 * 6.283 + RR(-0.3, 0.3), el = top ? 1.4 : RR(-0.3, 0.7), r = (top ? 0.75 : RR(0.83, 1.35)) * t;
          const px = x + Math.cos(a) * Math.cos(el) * r, py = cy + Math.sin(el) * r * 0.9, pz = z + Math.sin(a) * Math.cos(el) * r;
          const k = 0.74 + 0.3 * Math.max(0, Math.min(1, (py - cy + t) / (2 * t)));
          for (let j = 0; j < 3; j++) {
            const d = RR(1.5, 1.95) * t;
            carte(F, px + RR(-0.15, 0.15) * t, py + RR(-0.1, 0.15) * t, pz + RR(-0.15, 0.15) * t, d, d, 0.5, 0.5, RR(-0.5, 0.5), j * 1.047 + RR(0, 0.5), 0, x, cy - 0.6 * t, z, null, pal[(i + j) % 3], k * RR(0.84, 0.94), k * RR(1.0, 1.1));
          }
        }
      };
      const sapin = (x, y, z, t, r) => {
        const pal = dore(PAL.sa, r), ry0 = RR(0, 6.283);
        solide(gTronc, x, y + 0.6 * t, z, 0.17 * t, 1.2 * t, 0.17 * t, 0, 0, 0, brunS, 0.7, 1);
        solide(gCone, x, y + 2.5 * t, z, 0.95 * t, 3.6 * t, 0.95 * t, 0, ry0, 0, pal[0].clone().multiplyScalar(0.6), 0.75, 1.25);
        for (let e = 0; e < 7; e++) {
          const f = e / 6, r = (1.75 - 1.3 * f) * t, yy = y + (0.9 + 0.52 * e) * t, n = e < 4 ? 6 : 5;
          for (let b = 0; b < n; b++) {
            const a = ry0 + b / n * 6.283 + e * 0.7 + RR(-0.2, 0.2), k = 0.82 + 0.34 * f;
            carte(S, x, yy, z, r, r * 0.8, 0, 0.62, 0, a, -0.4 - f * 0.2, 0, 0, 0, [Math.cos(a) * 0.5, 0.86, -Math.sin(a) * 0.5], pal[(e + b) % 3], k * 0.9, k * 1.06);
          }
        }
      };
      const buisson = (x, y, z, t, c) => {
        const R = t * 1.2;
        solide(gBoule, x, y + R * 0.34, z, R * 1.25, R * 0.82, R * 1.12, 0, RR(0, 3), 0, c.clone().multiplyScalar(0.62), 0.7, 1.15);
        for (let j = 0; j < 3; j++) carte(F, x + RR(-0.1, 0.1), y + R * 0.6, z + RR(-0.1, 0.1), R * 2.3, R * 1.9, 0.5, 0.5, RR(-0.2, 0.2), j * 1.047 + RR(0, 0.5), 0, x, y - R * 0.5, z, null, c, RR(0.72, 0.82), RR(1.0, 1.12));
        for (let j = 0; j < 3; j++) { const a = j * 2.094 + RR(0, 1); carte(F, x + Math.cos(a) * R * 0.6, y + R * 0.42, z + Math.sin(a) * R * 0.6, R * 1.7, R * 1.5, 0.5, 0.5, RR(-0.2, 0.2), RR(0, 3.14), 0, x, y - R * 0.5, z, null, c, RR(0.7, 0.8), RR(0.95, 1.08)); }
      };
      arbres.forEach(a => {
        if (a[4] === 'p') sapin(a[0], a[1], a[2], a[3], a[6]);
        else feuillu(a[0], a[1], a[2], a[3], dore(PAL[a[5]] || PAL.v1, a[6]), a[6]);
      });
      const vb = ['#467f36', '#5a9440', '#3c7332', '#659f48'].map(C);
      buissons.forEach((a, i) => buisson(a[0], a[1], a[2], a[3], vb[i % 4]));
      const vh = C('#6f9a40');
      touffes.forEach(a => {
        const h = a[3], ry = RR(0, 1.5);
        for (let j = 0; j < 2; j++) carte(G, a[0] + RR(-0.2, 0.2), a[1] - 0.04, a[2] + RR(-0.2, 0.2), h * 1.5, h, 0.5, 0, 0, j * 1.57 + ry, 0, 0, 0, 0, [0, 1, 0], vh, RR(0.85, 1.0), RR(0.95, 1.12));
      });
      const geo = L => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(L.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(L.N, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(L.U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(L.C, 3));
        g.setIndex(L.P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(L.I, 1) : new THREE.Uint16BufferAttribute(L.I, 1));
        g.computeBoundingSphere(); return g;
      };
      [gTronc, gBoule, gCone].forEach(g => g.dispose());
      const sway = _('sway'), lT = _('leafT')(), nT = _('needleT')(), gT = _('grassT')();
      const fm = (t, at, k, rg) => { const m = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, map: t, alphaTest: at, roughness: rg, envMapIntensity: 0.4 }); sway(m, k); return m; };
      const dm = (t, at) => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: at });
      VEG = VEGS[+!!loin] = [
        F.I.length && { g: geo(F), m: fm(lT, 0.3, 0.1, 0.85), d: dm(lT, 0.3), sh: true },
        S.I.length && { g: geo(S), m: fm(nT, 0.22, 0.06, 0.85), d: dm(nT, 0.22), sh: true },
        G.I.length && { g: geo(G), m: fm(gT, 0.5, 0.16, 0.9), d: null, sh: false },
        B.I.length && { g: geo(B), m: new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, map: rk.col, roughness: 0.92, envMapIntensity: 0.4 }), d: null, sh: true }
      ].filter(Boolean);
    }
    VEG.forEach(e => {
      const o = new THREE.Mesh(e.g, e.m);
      o.castShadow = e.sh && !loin; o.receiveShadow = !loin; o.raycast = () => {}; o.userData.shared = true;
      if (e.d) o.customDepthMaterial = e.d;
      base.add(o);
    });
  }

  /* ombres douces des bosquets : une tache au pied, une ombre couchée à l'opposé du soleil. Un seul objet, posé sur le relief. */
  let OMB = null;
  function ombresSol(base, L, glowT) {
    if (!OMB) {
      const P = [], U = [], I = [], dx = 0.66, dz = -0.75;   // sens des ombres (soleil en SOL)
      const tache = (cx, cz, a, b, h) => {   // a = demi-longueur dans le sens de l'ombre, b = demi-largeur
        const n0 = P.length / 3, K = 4;
        for (let j = 0; j <= K; j++) for (let i = 0; i <= K; i++) {
          const u = i / K, v = j / K, s = (u * 2 - 1) * a, t = (v * 2 - 1) * b, x = cx + dx * s - dz * t, z = cz + dz * s + dx * t;
          P.push(x, solFixe(x, z) + h, z); U.push(u, v);
        }
        for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const q = n0 + j * (K + 1) + i; I.push(q, q + K + 2, q + 1, q, q + K + 1, q + K + 2) }
      };
      L.forEach(([x, z, r, h], k) => {
        tache(x, z, h ? r * 0.75 : r, h ? r * 0.75 : r, 0.09 + (k % 5) * 0.006);
        if (h) tache(x + dx * h * 0.8, z + dz * h * 0.8, r * 1.55, r * 1.2, 0.12 + (k % 7) * 0.006);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      g.setIndex(P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : new THREE.Uint16BufferAttribute(I, 1)); g.computeBoundingSphere();
      OMB = { g, m: new THREE.MeshBasicMaterial({ map: glowT(), color: '#16200c', transparent: true, opacity: 0.8, depthWrite: false }) };
    }
    const o = new THREE.Mesh(OMB.g, OMB.m); o.raycast = () => {}; o.userData.shared = true; o.renderOrder = -1; base.add(o);
  }

  /* ---------- lot qg 19/12 : oiseaux du ciel de l'accueil ----------
     Avant : 5 « oiseaux » faits d'un cône et de deux boîtes presque noires (15 objets), qui passaient près de la caméra
     en gros rectangles noirs. Maintenant : 8 silhouettes d'oiseaux (ailes effilées en deux segments, qui battent puis
     planent), plus petites, plus loin, d'une teinte qui se fond dans la brume avec la distance. Un seul objet et un seul
     appel de dessin : le vol et le battement sont calculés par la carte graphique. Géométrie et matériau faits une fois. */
  let OIS = null;
  function oiseaux(base, HUB) {
    if (!OIS) {
      const P = [], B = [], W = [];
      // demi-aile droite : [x, z, part d'aile] ; le corps et la queue ont une part d'aile nulle
      const aile = [[0.05, 0.17, 0], [0.05, -0.13, 0], [0.44, 0.2, 0.5], [0.42, -0.05, 0.5], [0.86, -0.12, 1]];
      const tri = [[0, 2, 1], [1, 2, 3], [2, 4, 3]];
      const corps = [[0, 0.42, 0], [-0.075, 0.04, 0], [0.075, 0.04, 0], [0, -0.24, 0], [-0.1, -0.42, 0], [0.1, -0.42, 0]];
      const triC = [[0, 1, 2], [1, 3, 2], [3, 4, 5]];
      // rayon, hauteur, vitesse (le signe donne le sens), phase, taille, cadence des ailes
      const VOL = [
        [30.0, 17.5, 0.110, 0.00, 1.00, 5.2], [31.3, 17.1, 0.110, -0.075, 0.92, 5.6], [28.8, 17.2, 0.110, -0.08, 0.95, 5.4],
        [21.0, 14.5, -0.140, 2.10, 0.90, 6.0], [22.3, 15.0, -0.140, 2.22, 0.84, 6.4],
        [14.0, 19.0, 0.190, 4.00, 0.80, 6.8], [36.0, 15.5, -0.090, 5.20, 1.05, 4.8], [26.0, 21.0, 0.130, 3.10, 0.88, 5.8]
      ];
      VOL.forEach(o => {
        const put = (x, z, w) => { P.push(x, 0, z); B.push(o[0], o[1], o[2], o[3]); W.push(w, o[5], o[4]); };
        [1, -1].forEach(sg => tri.forEach(t => t.forEach(i => put(aile[i][0] * sg, aile[i][1], aile[i][2]))));
        triC.forEach(t => t.forEach(i => put(corps[i][0], corps[i][1], 0)));
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 3));
      const m = new THREE.ShaderMaterial({
        uniforms: { uT: { value: 0 } },
        vertexShader: `
          uniform float uT; attribute vec4 aB; attribute vec3 aW; varying float vD;
          void main(){
            float a = uT * aB.z + aB.w, ca = cos(a), sa = sin(a), sg = sign(aB.z);
            vec3 ctr = vec3(ca * aB.x, aB.y + sin(uT * 0.7 + aB.w * 3.1) * 0.8, sa * aB.x * 0.78 - 17.0);
            vec3 fw = normalize(vec3(-sa, 0.0, ca * 0.78)) * sg;
            vec3 rt = vec3(fw.z, 0.0, -fw.x), up = vec3(0.0, 1.0, 0.0);
            float bk = 0.3 * sg;                                   // l'oiseau penche dans son virage
            vec3 rt2 = rt * cos(bk) + up * sin(bk), up2 = up * cos(bk) - rt * sin(bk);
            float plane = smoothstep(0.15, 0.7, sin(uT * 0.37 + aB.w * 5.0));   // 1 = il plane, 0 = il bat des ailes
            float ang = (sin(uT * aW.y + aB.w * 7.0 - aW.x * 0.9) * mix(0.62, 0.06, plane) + mix(0.08, 0.2, plane)) * (0.55 + 0.7 * aW.x);
            vec3 p = position; float ax = abs(p.x);
            p.y += ax * sin(ang); p.x = sign(p.x) * ax * cos(ang);
            vec4 w = modelMatrix * vec4(ctr + (rt2 * p.x + up2 * p.y + fw * p.z) * aW.z * 1.1, 1.0);
            vD = length(cameraPosition - w.xyz);
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: `
          varying float vD;
          void main(){ gl_FragColor = vec4(mix(vec3(0.21, 0.17, 0.16), vec3(0.76, 0.64, 0.50), smoothstep(30.0, 115.0, vD) * 0.7), 1.0); }`,
        side: THREE.DoubleSide, fog: false, toneMapped: false
      });
      OIS = { g, m };
    }
    const o = new THREE.Mesh(OIS.g, OIS.m);
    o.frustumCulled = false; o.raycast = () => {}; o.userData.shared = true; o.name = 'qg_oiseaux';
    base.add(o);
    HUB.an.push(t => { OIS.m.uniforms.uT.value = t; });
  }

  /* ---------- lot qg 19/12 : ménage dans le décor « forêt » qui sert de fond à l'accueil ----------
     buildEnv('hub') pose le décor de la forêt tel quel : 9 colonnes en ruine et un portique plantés au hasard entre les
     maisons (retirés), et de l'herbe jusque sur le sable et dans l'eau, parce que la côte est creusée après coup par
     raccord() (retirée au bord de mer). Rien n'est changé hors de l'accueil : le décor est refait à chaque combat. */
  function menage() {
    const E = _('T3').env; if (!E) return;
    E.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    E.children.forEach(o => {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry || !o.material || !o.material.color) return;
      const m = o.material, hx = m.color.getHexString();
      // colonnes en ruine : ruins('#9a9684') de buildEnv (teinte lue telle quelle ou convertie par le jeu)
      if (!o.customDepthMaterial && !m.alphaTest && (hx === '9a9684' || hx === '524d3a') && Math.abs(m.roughness - 0.8) < 0.01) { o.visible = false; return; }
      // herbe du décor (seul objet découpé à 0,5 sans ombre découpée)
      if (m.alphaTest === 0.5 && !o.customDepthMaterial && o.geometry.index && !o.geometry.userData.qgHerbe) {
        const g = o.geometry, P = g.attributes.position, A = g.index.array, mw = o.matrixWorld; let n = 0;
        g.userData.qgHerbe = 1;
        for (let i = 0; i < A.length; i += 3) {
          v.fromBufferAttribute(P, A[i]).applyMatrix4(mw);
          if (v.x > coastX(v.z) - 3.4) { A[i] = A[i + 1] = A[i + 2] = 0; n++; }
        }
        if (n) g.index.needsUpdate = true;
      }
    });
  }

  /* v296 : CADRAGE DE L'ACCUEIL. r = distance, y = hauteur, vise = point regardé (hauteur, profondeur), dx = décalage de la vue (négatif : le village glisse vers la droite, la Caverne reste à côté du menu). pc = écran normal, tel = téléphone couché, petit = téléphone couché de moins de 720 px de large (la Guilde et l'Arène touchaient les bords). */
  const QGCAM = { pc: { r: 39.5, y: 16, dx: -1.1, vise: [2.2, -2.6] }, tel: { r: 34.5, y: 22.5, dx: 0, vise: [1.3, -2.6] }, petit: { r: 36.4, y: 24, dx: 0, vise: [1.1, -2.6] } }, qgc = (w, h) => h > 480 ? QGCAM.pc : w < 720 ? QGCAM.petit : QGCAM.tel;

  /* ---------- caméra dézoomée sur tout le QG ---------- */
  function cam() {
    const T3 = _('T3'), HUB = _('HUB'), w = _('ZW'), h = _('ZH'), c = T3.camera;
    HUB.w = w; HUB.h = h;
    if (T3.renderer.setPixelRatio) T3.renderer.setPixelRatio(Math.min([1, 1.3, 2][_('QL')] || 1, window.devicePixelRatio || 1)); // v251 : cible du réglage de qualité (avant : 2 imposé, gardé ensuite en combat)
    T3.renderer.setSize(w, h, false);
    c.aspect = w / h;
    c.fov = 48;
    c.clearViewOffset();
    c.updateProjectionMatrix();
    HUB.r = qgc(w, h).r * Math.max(1, 1.35 / Math.max(1, c.aspect));
  }

  // Deux ailes d'une ancienne voie haute encadrent la porte de Campagne.
  // Les piles descendent sous le niveau du sol, sans raycasts sur les collines.
  function voieHaute(base, HUB, IM, SM, rk) {
    const arches = [], stone = [], roofs = [], windows = [], cloth = [];
    const span = 6, spring = 6.4, deck = 10.1;
    const block = (x,y,z,w,h,d,c) => stone.push([x,y,z,w,h,d,0,0,0,c]);
    const wall = SM('#ffffff', { map: rk.col, roughness: .91, envMapIntensity: .34 });
    const sh = new THREE.Shape();
    sh.moveTo(-3,0); sh.lineTo(-2.51,0);
    sh.absarc(0,0,2.51,Math.PI,0,true);
    sh.lineTo(3,0); sh.lineTo(3,3.55); sh.lineTo(-3,3.55); sh.closePath();
    for (const dir of [-1,1]) {
      const count = dir < 0 ? 5 : 3, z = dir < 0 ? -39 : -37;
      for (let i=0;i<=count;i++) {
        const x=dir*(6+span*i);
        if (i<count) {
          const cx=x+dir*span/2;
          arches.push([cx,spring,z-.75,1,1,1,0,0,0,i%2?'#a4937d':'#998878']);
          block(cx,deck,z,6,.45,2.1,'#c6ad88');
          block(cx,deck+.48,z,6,.52,1.73,'#94826c');
          for(let k=-2;k<=2;k++)block(cx+k*1.2,deck+.93,z+.65,.64,.54,.42,'#baab92');
          for(let k=-7;k<=7;k++){
            const a=k*Math.PI/15;
            stone.push([cx+2.72*Math.sin(a),spring+2.72*Math.cos(a),z+.81,.54,.38,.24,0,0,-a,k%2?'#b8a186':'#c4ae91']);
          }
          block(cx,9.27,z+.78,.54,.78,.28,'#ccb78e');
        }
        block(x,2,z,1.18,9,1.68,'#897a70');
        block(x,spring,z,1.68,.37,2.1,'#c4ab90');
        block(x,spring-.4,z,1.42,.52,1.9,'#97816b');
        if(i!==0 && i!==count)continue;
        const crown=deck+(i===0?2.55:3.58);
        block(x,crown/2-1,z,3.1,crown+2,3.15,'#928476');
        block(x,deck-.25,z,3.48,.5,3.48,'#bb9e7e');
        block(x,crown,z,3.61,.62,3.61,'#c9ae8b');
        roofs.push([x,crown+2,z,2.94,4.4,2.94,0,Math.PI/4,0,'#395168']);
        for(const s of [-1,1])windows.push([x+s*.61,crown-1.3,z+1.58,.27,.87,.09,0,0,0]);
        for(const side of [-1,1]){
          block(x+side*1.38,crown*.43,z+1.58,.44,crown*.86,.64,'#735d4d');
          for(let j=0;j<3;j++){
            block(x+side*1.38,2+j*3,z+1.6,.59,.31,.81,'#bfaa89');
            block(x+side*.61,crown-2-j*2.65,z+1.6,.59,.18,.23,'#cfb596');
            if(j)windows.push([x+side*.61,crown-1.42-j*2.65,z+1.58,.21,.78,.1,0,0,0]);
          }
        }
        block(x,crown-.54,z,3.52,.23,3.52,'#614a3b');
        block(x,crown+4.56,z,.086,1.43,.086,'#694829');
        cloth.push([x,crown+5.25,z]);
      }
    }
    IM(new THREE.ExtrudeGeometry(sh,{steps:1,depth:1.5,bevelEnabled:false,curveSegments:7}),wall,arches,false);
    IM(new THREE.BoxGeometry(1,1,1),wall,stone,false);
    IM(new THREE.ConeGeometry(1,1,4),SM('#ffffff',{roughness:.7}),roofs,false);
    IM(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:'#ffdf9a',toneMapped:false}),windows,false);
    // Un seul maillage pour toutes les flammes d'étendards. La hampe reste fixe.
    const n=8, data=new Float32Array(cloth.length*(n+1)*6), indices=[];
    cloth.forEach((_,i)=>{
      for(let j=0;j<n;j++){
        const k=2*(i*(n+1)+j);indices.push(k,k+1,k+2,k+2,k+1,k+3);
      }
    });
    const geo=new THREE.BufferGeometry(), pos=new THREE.BufferAttribute(data,3);
    geo.setIndex(indices);geo.setAttribute('position',pos);
    const flags=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:'#b5382d',side:THREE.DoubleSide}));
    flags.frustumCulled=false; flags.raycast=()=>{}; base.add(flags);
    const wind=t=>{
      let k=0;
      for(const [x,y,z] of cloth)for(let j=0;j<=n;j++){
        const u=j/n,a=t*3.4+x*.15-u*6,dy=.2*u*Math.sin(a)-.23*u;
        const wx=x+u*2.7,wz=z+.42*u*Math.cos(a);
        pos.setXYZ(k++,wx,y+dy,wz);pos.setXYZ(k++,wx,y+dy-.89*(1-.98*u),wz);
      }
      pos.needsUpdate=true;
    };
    wind(0);HUB.an.push(wind);
  }

  // Patrouilles en relais. La vitesse est paramétrée par distance parcourue ;
  // les quatre premiers mètres sont dégagés à la verticale, au-dessus du perchoir.
  function prepareVols(HUB) {
    HUB.vol=null;
    if (!HUB.ms.length || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    const V=THREE.Vector3, paths=HUB.ms.map((m,i)=>{
      const {x,y,z}=m.home, s=i===1?-1:1, wide=i===0?0:3;
      const points=[[x,y,z],[x,4.25,z+.38],[x+s*2.4,7.4,13.3],
        [s*7,8.35,8.2],[s*(10+wide),8.6,.4],[s*(8+wide),9.2,-7.3],
        [s*2,8.25,-14-wide],[-s*6,8.7,-12.7],[-s*9,8.4,-5.7],
        [-s*7.7,7.8,2.1],[x-s*2.6,7.1,7.8],[x,4.85,z-.19],[x,y,z]];
      const route=new THREE.CatmullRomCurve3(points.map(p=>new V(...p)),false,'centripetal');
      route.arcLengthDivisions=720;
      return {m,route,duration:route.getLength()/6.8+1.5,shadow:m.blob&&m.blob.visible};
    });
    const a=new V(),b=new V(),d=new V(),euler=new THREE.Euler(),orientation=new THREE.Quaternion();
    const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
    const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
    let age=-1.85,index=paths.length>1?1:0;
    HUB.vol=dt=>{
      age+=Math.max(0,Math.min(80,dt))*.001;
      if(age<0)return;
      const {m,route,duration,shadow}=paths[index];
      if(age>=duration){
        m.outer.position.copy(m.home);m.outer.rotation.set(0,m.ry,0);
        if(m.blob)m.blob.visible=shadow;
        m.fly=0; m.qgVol=false; index=(index+1)%paths.length;age=-4.5;
        return;
      }
      // Accélération et freinage à vitesse verticale nulle aux appuis.
      const rest=duration-age, ramp=1.5,den=duration-ramp;
      const u=age<ramp?age*age/(2*ramp*den):rest<ramp?1-rest*rest/(2*ramp*den):(age-ramp/2)/den;
      m.qgVol=true;m.fly=rest>.18?1:0;
      const p=route.getPointAt(u,m.outer.position);
      if(m.blob)m.blob.visible=shadow&&p.y-m.home.y<.035;
      // Près de la verticale, viser l'axe du palier évite de pivoter sur place
      // quand les tangentes horizontales deviennent quasi nulles.
      const sample=Math.min(.929,Math.max(.067,u));
      route.getPointAt(sample-.031,a);
      route.getPointAt(sample+.031,b);
      d.subVectors(b,a);
      const weight=smooth(age/1.94)*smooth(rest/1.84);
      const yaw=Math.atan2(d.x,d.z),target=yaw+angle(m.ry-yaw)*(1-weight);
      route.getPointAt(sample,d);
      const turn=angle(Math.atan2(b.x-d.x,b.z-d.z)-Math.atan2(d.x-a.x,d.z-a.z));
      d.subVectors(b,a);
      const bank=-Math.max(-.49,Math.min(.49,turn*1.32))*weight;
      const pitch=Math.max(-.29,Math.min(.29,-Math.atan2(d.y,Math.hypot(d.x,d.z))))*weight;
      orientation.setFromEuler(euler.set(pitch,target,bank,'YXZ'));
      // Filtre indépendant des FPS : inertie en virage puis alignement précis à la pose.
      const gain=1-Math.exp(-Math.min(dt,80)*.007);
      m.outer.quaternion.slerp(orientation,gain+(1-gain)*(1-smooth(rest/.6)));
      p.y+=weight*.095*Math.sin(age*3.8);
    };
  }

  // Le trajet reste sur les pavés, entre l'étal, le bassin et le socle des dragons.
  function habitants(base, HUB, SM, clans, anime, glowT) {
    const n = clans + 2, tour = Math.PI * 2;
    const laine = ['#ad5131','#2c688f','#3e7353','#80476c','#be873d','#457878','#914331'];
    const peau = ['#d79868','#8e5539','#f0bc88','#b57950'];
    const cuir = '#49322a', o = new THREE.Object3D(), couleur = new THREE.Color();
    function lot(geo, count, mat = SM('#ffffff')) {
      const m = new THREE.InstancedMesh(geo, mat, n * count);
      m.raycast = () => {}; m.frustumCulled = false; m.receiveShadow = true;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      base.add(m);
      return m;
    }
    const corps = lot(new THREE.SphereGeometry(1, 7, 5), 16);
    const habits = lot(new THREE.CylinderGeometry(.68, 1, 1, 8), 2);
    // Deux empreintes diffuses par habitant, regroupées sans passe d'ombres dynamique.
    const ombres = lot(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2), 2,
      new THREE.MeshBasicMaterial({map:glowT(), color:'#211725', transparent:true,
        opacity:.52, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-3}));
    ombres.receiveShadow = false;
    let debut = true, dernier = -1, x, z, cap, taille, cos, sin;
    function membre(lot, i, col, dx, dy, dz, w, h, d, angle=0) {
      o.position.set(x + taille*(dx*cos + dz*sin), .09 + taille*dy, z + taille*(dz*cos - dx*sin));
      o.rotation.set(angle, cap, 0, 'YXZ');
      o.scale.set(w*taille,h*taille,d*taille);
      o.updateMatrix();
      lot.setMatrixAt(i, o.matrix);
      if (debut) lot.setColorAt(i, couleur.set(col));
    }
    function marche(t) {
      if (!debut && t >= dernier && t-dernier < .045) return;
      dernier = t;
      for (let j=0; j<n; j++) {
        const i = j*16, teint = peau[j%4], tissu = laine[j];
        taille = 1 + .055*((j*3)%5);
        const a = t*.34 + j*tour/n + .35, ca = Math.cos(a), sa = Math.sin(a);
        x = .4 + 2.85*sa; z = 3.25 + 1.38*ca;
        cap = Math.atan2(2.85*ca, -1.38*sa);
        cos = Math.cos(cap); sin = Math.sin(cap);
        // La foulée raccourcit dans les virages. Le pied arrière quitte le sol.
        // En appui, le pied recule à la vitesse du sol, quelle que soit la taille du marcheur.
        const phase = t*6.2 + j*1.7, lever = anime ? Math.cos(phase) : 0;
        const pas = anime ? Math.asin(Math.sin(phase))*.34*Math.hypot(2.85*ca,1.38*sa)/(6.2*taille) : 0;
        const b = -.85*pas*pas;
        membre(corps,i,tissu,0,.81+b,0,.215,.265,.144);
        const axe = cap;
        if (anime) cap += .34*Math.sin(t*1.32+j*2.7);
        membre(corps,i+1,teint,0,1.144+b,.025,.121,.155,.129);
        membre(corps,i+2,j%2 ? '#553428' : cuir,0,1.208+b,-.016,.138,.119,.149);
        membre(corps,i+5,j%3 ? cuir : '#bf914c',0,1.238+b,-.01,j%3 ? .14 : .24,.048,j%3 ? .15 : .24);
        cap = axe;
        membre(corps,i+3,j%3 ? '#dcb875' : tissu,0,1.015+b,0,.184,.078,.152);
        membre(corps,i+4,cuir,0,.706+b,0,.207,.052,.147);
        membre(habits,2*j,tissu,0,.58+b,0,.25,.24,.18);
        membre(habits,2*j+1,j%2 ? '#483346' : '#354660',0,.75+b,-.138,.254,.51,.085,-.23);
        for (let k=0;k<2;k++) {
          const s = k*2-1, r = i+6+5*k, p = s*pas, lift = Math.max(0,s*lever)**2*.105;
          const knee = p*.5 + lift*.9;
          membre(corps,r,'#473c37',s*.095,.431+b,knee*.5,.087,.18,.088,-knee*3.4);
          membre(corps,r+1,cuir,s*.095,.184+(lift+b)*.5,(p+knee)*.5,.072,.16,.076,(knee-p)*4);
          membre(corps,r+2,cuir,s*.095,.058+lift,p+.031,.078,.062,.131);
          o.position.y = .092;
          o.scale.set(.64*taille,1,.91*taille);
          o.updateMatrix();
          ombres.setMatrixAt(2*j+k,o.matrix);
          if (HUB.fete) {
            const salut = anime ? .14*Math.sin(t*5+j) : 0;
            membre(corps,r+3,tissu,s*.217,1.052+b,.067,.075,.201,.079,.35+salut);
            membre(corps,r+4,teint,s*.223,1.277+b,.15+salut*.35,.063,.083,.061);
          } else {
            membre(corps,r+3,tissu,s*.207,.821+b,-p*.41,.073,.193,.079,p*2.35);
            membre(corps,r+4,teint,s*.211,.635+b,.038-p*.81,.057,.086,.061,p*2.35-.32);
          }
        }
      }
      corps.instanceMatrix.needsUpdate = habits.instanceMatrix.needsUpdate = ombres.instanceMatrix.needsUpdate = true;
      debut = false;
    }
    marche(0);
    if (anime) HUB.an.push(marche);
  }

  /* ---------- construction du village QG 3D complet ---------- */
  function build() {
    st.modal = null;
    const T3 = _('T3'), HUB = _('HUB'), VW = _('VW'), SV = _('SV');
    const viewClear = _('viewClear'), rockMaps = _('rockMaps'), glowT = _('glowT'), burstAt = _('burstAt');
    const buildModel = _('buildModel'), byId = _('byId');

    HUB.live = true;
    _('WORLD=false');
    viewClear('hub');
    cam();
    VW.a = 0.08;
    VW.dir = 1;

    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const rk = rockMaps();
    const SM = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.82, envMapIntensity: 0.65 }, o));
    const ST = c => SM(c, { map: rk.col, normalMap: rk.nrm });
    const WD = SM('#5b412e', { map: rk.col, normalMap: rk.nrm, roughness: 0.9 });
    const grp = (x, z, go, ry = 0) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; if (go) { g.userData.go = go; if (UHQ_IDS[go]) { g.userData.qgLieu = go; if (!UHQ_CACHE[go]) setTimeout(() => mountUHQ(g, go), 0); } } T3.view.add(g); return g };
    const box = (p, m, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.set(rx, ry, rz); b.castShadow = b.receiveShadow = true; p.add(b); return b };
    const cyl = (p, m, r1, r2, h, x, y, z, n = 14) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, n), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; p.add(b); return b };
    const cone = (p, m, r, h, x, y, z, n = 8) => { const b = new THREE.Mesh(new THREE.ConeGeometry(r, h, n), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; p.add(b); return b };
    const glo = (p, c, s, x, y, z, o = 0.8) => { const g = new THREE.Sprite(new THREE.SpriteMaterial({ toneMapped: false, map: glowT(), color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending })); g.position.set(x, y, z); g.scale.setScalar(s); p.add(g); return g };
    const fire = (p, x, y, z, s = 1) => {
      const a = glo(p, '#ff8a2a', 1.2 * s, x, y, z, 0.78), b = glo(p, '#ffe08a', 0.62 * s, x, y + 0.15 * s, z, 0.85);
      HUB.an.push(t => {
        const f = 0.86 + Math.sin(t * 16 + x) * 0.1 + Math.sin(t * 27 + z) * 0.06;
        a.scale.setScalar(1.2 * s * f); b.scale.setScalar(0.62 * s * (2 - f));
        if (Math.random() < 0.12) burstAt(p.localToWorld(V3(x, y + 0.2, z)), '#ffb347', 1, 1);
      });
    };

    HUB.ms = []; HUB.us = []; HUB.an = []; HUB.lm = []; HUB.nr = 6; HUB.fire = null; HUB.cutN = 0; HUB.lay = null;
    coupeForet();
    raccord();
    menage();
    lumiere();

    HUB.fete = !!SV.sermentFinal;
    const { visibles, maisons, clans, cle } = etatVillage();
    HUB.etatVillage = cle;
    if (!visibles.has('shop')) T3.fl.intensity = 0;
    const anime = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tours = [
      [-27.5,-2.5,1.2,1.05,-.96,-.3], [-18.5,-18.5,.55,1,1,-.12],
      [23.65,-10.5,-1.1,1,-1,.1], [-26.2,18.2,.85,.95,.9,.52]
    ];
    /* --- 0. Socle du village : chemins, herbe, arbres, buissons, fleurs, lanternes, fanions --- */
    {
      const base = grp(0, 0, null);
      retainVillage(base);
      const gy = solY();
      habitants(base, HUB, SM, clans, anime, glowT);
      let sd = 4242; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, RR = (a, b) => a + rnd() * (b - a);
      const pick = a => a[rnd() * a.length | 0];
      const nod = o => { o.raycast = () => {}; return o };
      // objets répétés : un seul appel de dessin par famille (InstancedMesh)
      const IM = (geo, mat, arr, sh) => {
        if (!arr.length) return null;
        const m = new THREE.InstancedMesh(geo, mat, arr.length), o = new THREE.Object3D(), col = new THREE.Color();
        arr.forEach((a, i) => {
          o.position.set(a[0], a[1], a[2]); o.scale.set(a[3], a[4], a[5]); o.rotation.set(a[6] || 0, a[7] || 0, a[8] || 0); o.updateMatrix();
          m.setMatrixAt(i, o.matrix); if (a[9]) m.setColorAt(i, col.set(a[9]));
        });
        m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
        m.castShadow = !!sh; m.receiveShadow = true; m.frustumCulled = false; nod(m); base.add(m); return m;
      };
      if (visibles.has('camp')) voieHaute(base,HUB,IM,SM,rk);
      const qm = qgMaps();
      const cobCol = qm._v251a || (qm._v251a = qm.cobCol.clone()); // v251 : copie gardée d'une construction à l'autre
      cobCol.repeat.set(3.2, 3.2); cobCol.needsUpdate = true;
      const cobNrm = qm._v251b || (qm._v251b = qm.cobNrm.clone()); // v251
      cobNrm.repeat.set(3.2, 3.2); cobNrm.needsUpdate = true;
      // Le canevas de relief est retourné en Y au chargement, sa pente verticale aussi.
      const pathM = SM('#e8dcc6', { map: cobCol, normalMap: cobNrm, normalScale: new THREE.Vector2(0.88, -0.88), roughness: 0.78, envMapIntensity: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
      // Avenues pavées à bords fondus organiques (zéro découpe rectangulaire ni Z-fighting aux croisements !)
      const aveM = SM('#e2d3b8', { map: cobCol, normalMap: cobNrm, normalScale: new THREE.Vector2(0.85, -0.85), roughness: 0.82, envMapIntensity: 0.8, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      aveM.onBeforeCompile = function (sh) {
        // Garder les UV locaux pour le fondu, caler les pierres sur le disque de la place.
        sh.vertexShader = 'varying vec2 vAvUv;\n' + sh.vertexShader.replace('#include <uv_vertex>',
          'vAvUv = uv;\nvec2 sol = (modelMatrix * vec4(position, 1.0)).xz;\nvUv = (uvTransform * vec3(vec2(sol.y-0.5, sol.x)/10.4 + 0.5, 1.0)).xy;');
        sh.fragmentShader = 'varying vec2 vAvUv;\n' + sh.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          {
            float _ex = min(vAvUv.x, 1.0 - vAvUv.x);
            float _ey = min(vAvUv.y, 1.0 - vAvUv.y);
            float _nz = sin(vAvUv.x * 21.0 + vAvUv.y * 29.0) * 0.042 + cos(vAvUv.x * 35.0 - vAvUv.y * 19.0) * 0.026;
            float _mk = smoothstep(0.02, 0.22, _ex + _nz) * smoothstep(0.01, 0.14, _ey + _nz);
            diffuseColor.rgb = mix(vec3(0.24, 0.34, 0.14), diffuseColor.rgb, smoothstep(0.0, 0.55, _mk));
            diffuseColor.a *= _mk;
            if (diffuseColor.a < 0.025) discard;
          }`
        );
      };
      aveM.customProgramCacheKey = () => 'qg_ave_feather_v3';
      // Place centrale pavée HD + avenues pavées fondues étagées sans Z-fighting
      const place = nod(cyl(base, pathM, 5.2, 5.6, 0.14, 0, 0.02, 0.5, 48));
      // Reprendre la projection du plateau sur son biseau pour éviter les stries au bord.
      const {position, uv, normal} = place.geometry.attributes;
      for (let i=0; i<position.count; i++) {
        if (normal.getY(i) < .99) uv.setXY(i, .5+position.getZ(i)/10.4, .5+position.getX(i)/10.4);
      }
      [[0, -7.2, 2.7, 14.4, 0], [-6.5, 0, 12.8, 2.4, 0], [6.8, 2.2, 12.4, 2.3, -0.25], [0, 5.5, 2.8, 9.4, 0], [-6.5, 5.0, 11.4, 2.2, 0.62], [6.5, -5.2, 12.4, 2.3, 0.65], [-7.2, -5.6, 12.4, 2.3, -0.68]].forEach(([x, z, w, d, ry], idx) => {
        const av = new THREE.Mesh(new THREE.PlaneGeometry(w, d), aveM);
        av.rotation.order = 'YXZ'; av.rotation.set(-Math.PI / 2, ry, 0);
        av.position.set(x, 0.032 + idx * 0.004, z);
        av.receiveShadow = true; nod(av); base.add(av);
      });

      // Niagara 100 % GPU : pétales de cerisier délicats & fines poussières dorées du couchant
      {
        const qL = _('QL');
        const cnt = qL >= 2 ? 110 : qL === 1 ? 65 : 28;
        const pPos = new Float32Array(cnt * 3), pSeed = new Float32Array(cnt * 4);
        for (let i = 0; i < cnt; i++) {
          const ang = RR(0, 6.283), rad = RR(3.0, 26.0);
          pPos[i * 3] = Math.cos(ang) * rad;
          pPos[i * 3 + 1] = RR(0.8, 9.5);
          pPos[i * 3 + 2] = Math.sin(ang) * rad;
          pSeed[i * 4] = RR(0, 6.283);
          pSeed[i * 4 + 1] = RR(0.45, 1.05);
          pSeed[i * 4 + 2] = rnd(); // <0.58 pétale de cerisier rose, >=0.58 fine poussière dorée
          pSeed[i * 4 + 3] = RR(0.60, 1.15);
        }
        const pg = new THREE.BufferGeometry();
        pg.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
        pg.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 4));
        const pm = new THREE.ShaderMaterial({
          uniforms: { uT: { value: 0 }, uK: { value: Math.min(window.devicePixelRatio || 1, 2) * 260 } },
          vertexShader: `
            attribute vec4 aSeed; uniform float uT, uK;
            varying float vKind, vAlp, vAng;
            void main() {
              float t = uT * aSeed.y;
              vec3 p = position;
              vKind = aSeed.z;
              vAng = t * 1.9 + aSeed.x;
              if (vKind < 0.58) {
                p.y = mod(p.y - t * 0.52 + 10.0, 9.5) + 0.35;
                p.x += sin(t * 0.85 + aSeed.x) * 2.0 + mod(t * 0.42, 12.0) - 6.0;
                p.z += cos(t * 0.72 + aSeed.x * 1.4) * 1.5;
              } else {
                p.y = mod(p.y + t * 0.22 + 9.0, 10.0) + 0.6;
                p.x += sin(t * 0.50 + aSeed.x) * 1.3;
                p.z += cos(t * 0.46 + aSeed.x * 1.2) * 1.3;
              }
              float hFade = smoothstep(0.3, 1.3, p.y) * (1.0 - smoothstep(7.5, 10.0, p.y));
              vAlp = hFade * (0.55 + 0.45 * sin(t * 2.2 + aSeed.x));
              vec4 mv = modelViewMatrix * vec4(p, 1.0);
              float sz = (vKind < 0.58 ? 0.46 : 0.24) * aSeed.w;
              gl_PointSize = clamp(sz * uK / max(6.0, -mv.z), 1.5, 9.0);
              gl_Position = projectionMatrix * mv;
            }
          `,
          fragmentShader: `
            varying float vKind, vAlp, vAng;
            void main() {
              vec2 uv = gl_PointCoord - 0.5;
              if (vKind < 0.58) {
                float cs = cos(vAng), sn = sin(vAng);
                vec2 r = vec2(uv.x * cs - uv.y * sn, uv.x * sn + uv.y * cs);
                float d = length(vec2(r.x * 1.55, r.y * 2.5));
                if (d > 1.0) discard;
                vec3 c = mix(vec3(0.98, 0.64, 0.80), vec3(1.0, 0.90, 0.95), smoothstep(0.9, 0.1, d));
                gl_FragColor = vec4(c, smoothstep(1.0, 0.22, d) * vAlp * 0.72);
              } else {
                float d = length(uv) * 2.0;
                if (d > 1.0) discard;
                float g = pow(1.0 - d, 2.4);
                gl_FragColor = vec4(vec3(1.0, 0.90, 0.62), g * vAlp * 0.48);
              }
            }
          `,
          transparent: true, depthWrite: false, blending: THREE.NormalBlending, fog: false, toneMapped: false
        });
        const pts = nod(new THREE.Points(pg, pm));
        pts.frustumCulled = false; pts.renderOrder = 4; base.add(pts);
        HUB.an.push(t => { pm.uniforms.uT.value = t; });
      }
      // Éclairage d'appoint héroïque doré sur l'autel du Sanctuaire (met en valeur nos 3 dragons d'équipe)
      if (_('QL') >= 1) {
        const sLight = new THREE.PointLight('#ffd288', 0.95, 20, 1.6);
        sLight.position.set(0, 4.4, 11.2);
        base.add(sLight);
      }

      // Sentiers de terre battue fondus organiquement dans l'herbe, bordés de galets
      const seg = [], peb = [], lant = [];
      const stop = { camp: 3.2, cav: 5.6, dj: 4.4, exp: 6.9, tri: 4.7, guilde: 3.8, pvp: 4.3, tit: 3.9 };
      lieux().forEach(L => {
        if (!(L.id in stop)) return;
        const marque = [seg.length, peb.length];
        const x = L.pos[0], z = L.pos[2], r = Math.hypot(x, z), dx = x / r, dz = z / r, ry = Math.atan2(dx, dz), end = r - stop[L.id];
        for (let s = 12.6; s < end; s += 1.35) {
          const sx = dx * s, sz = dz * s, y = gy(sx, sz);
          seg.push([sx, y + 0.045, sz, 2.45, 1, 2.05, 0, ry + RR(-0.08, 0.08), 0, pick(['#b9a17a', '#ae966f', '#c2aa84'])]);
          [-1, 1].forEach(side => {
            if (rnd() < 0.25) return;
            const px = sx + dz * side * 1.25 + RR(-0.2, 0.2), pz = sz - dx * side * 1.25 + RR(-0.2, 0.2), k = RR(0.16, 0.28);
            peb.push([px, y + 0.06, pz, k, k * 0.55, k * 0.9, 0, RR(0, 3), 0, pick(['#9b9388', '#857d72', '#b0a798'])]);
          });
        }
        // Garder le même tirage de végétation quand un sentier apparaît.
        if (!visibles.has(L.id)) { seg.length = marque[0]; peb.length = marque[1]; return; }
        lant.push([dx * end + dz * 1.5, dz * end - dx * 1.5]);
      });
      const rockGeo = rocGeo();
      const segGeo = new THREE.PlaneGeometry(1, 1); segGeo.rotateX(-Math.PI / 2);
      const segMat = SM('#ffffff', { map: qm.cobCol, normalMap: qm.cobNrm, normalScale: new THREE.Vector2(0.65, 0.65), roughness: 0.92, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
      segMat.onBeforeCompile = function (sh) {
        sh.vertexShader = 'varying vec2 vSgUv;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvSgUv = uv;');
        sh.fragmentShader = 'varying vec2 vSgUv;\n' + sh.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          {
            float _r = length((vSgUv - 0.5) * vec2(2.0, 1.85));
            float _nz = sin(vSgUv.x * 16.0 + vSgUv.y * 19.0) * 0.12;
            float _a = smoothstep(0.96, 0.36, _r + _nz);
            diffuseColor.a *= _a * 0.86;
            if (diffuseColor.a < 0.03) discard;
          }`
        );
      };
      segMat.customProgramCacheKey = () => 'qg_seg_feather_v2';
      IM(segGeo, segMat, seg, false);
      IM(rockGeo, SM('#ffffff', { map: rk.col, normalMap: rk.nrm, roughness: 0.88 }), peb, false);

      // Zone d'exclusion autour de chaque monument pour éviter tout chevauchement d'arbres/rochers/herbe
      const MONS = lieux().map(L => [L.pos[0], L.pos[2], L.id === 'guilde' || L.id === 'sanctuaire' ? 6.6 : 5.6]);
      const nearMon = (x, z, pad = 0) => MONS.some(([mx, mz, mr]) => Math.hypot(x - mx, z - mz) < mr + pad);

      // Arbres : quelques beaux arbres au milieu du village (dans des bacs de pierre), d'autres au bord, petits sapins
      const TR = [ // x, z, taille, sorte (f = feuillu, p = sapin), bac
        [-9.6, -4.2, 1.15, 'f', 1], [9.8, -4.6, 1.1, 'f', 1], [-8.4, 8.2, 0.98, 'f', 1], [7.9, 6.9, 0.95, 'f', 1],
        [-4.7, -10.1, 0.75, 'p', 0], [4.8, -10.0, 0.72, 'p', 0],
        [-23.5, -5.0, 1.15, 'f', 0], [24.0, -7.0, 1.1, 'f', 0], [-12.5, -21.5, 1.05, 'p', 0], [12.0, -21.5, 1.05, 'f', 0],
        [-28.5, 8.5, 0.95, 'p', 0], [26.0, 8.5, 0.95, 'f', 0], [-11.5, 20.5, 0.68, 'p', 0], [20.5, 18.5, 0.62, 'p', 0],
        [-21.5, -13.5, 0.95, 'p', 0], [22.5, -15.0, 0.9, 'p', 0]
      ];
      const trk = [], can = [], pin = [], bac = [], arb = [];   // lot qg 19/12 : arb = arbres confiés à vegetation()
      const leafs = [
        ['#3e8e41', '#56ab48', '#74c356'],   // Vert émeraude vif
        ['#4f9a3e', '#6cb64c', '#8ed162'],   // Vert printanier
        ['#d98b2b', '#eba63f', '#f7c55c'],   // Érable doré
        ['#e88db4', '#f5aacb', '#ffd0e4'],   // Cerisier en fleurs !
        ['#2f7a44', '#459454', '#63b068']    // Pin/chêne profond
      ];
      TR.forEach(([x, z, s, k, b], i) => {
        if (!b && x > coastX(z) - 2.5) return;
        const y = gy(x, z) + (b ? 0.36 : 0);
        if (b) bac.push([x, 0.18, z, 1.05, 0.36, 1.05, 0, 0, 0, '#a59d8e']);
        if (k === 'f') {
          trk.push([x, y + 0.9 * s, z, 0.24 * s, 1.8 * s, 0.24 * s, RR(-0.05, 0.05), 0, RR(-0.05, 0.05), '#6b4a30']);
          const pal = i === 3 || i === 9 ? leafs[2] : pick([leafs[0], leafs[1], leafs[3]]);
          arb.push([x, y, z, s, 'f', ['v1', 'v2', 'or', 'ro'][leafs.indexOf(pal)]]);
          [[0, 2.35, 0, 1.3, 0], [0.8, 2.0, 0.35, 0.95, 1], [-0.75, 2.05, -0.3, 1.0, 1], [0.15, 2.95, -0.15, 0.85, 2], [-0.3, 2.25, 0.75, 0.8, 1]].forEach(([ox, oy, oz, r, t]) => {
            can.push([x + ox * s, y + oy * s, z + oz * s, r * s, r * s * 0.88, r * s, RR(0, 3), RR(0, 3), 0, pal[t]]);
          });
        } else {
          trk.push([x, y + 0.6 * s, z, 0.2 * s, 1.2 * s, 0.2 * s, 0, 0, 0, '#5d4029']);
          arb.push([x, y, z, s, 'p']);
          [[1.4, 1.35, 2.3, '#2f6b3a'], [2.45, 1.0, 1.9, '#3c7d42'], [3.35, 0.62, 1.4, '#4d914c']].forEach(([oy, r, hh, cc]) => pin.push([x, y + oy * s, z, r * s, hh * s, r * s, 0, RR(0, 3), 0, cc]));
        }
      });
      // lot qg 19/12 : troncs, houppiers et sapins sont posés plus bas par vegetation() (cartes de feuillage, plus de boules à facettes)
      IM(new THREE.CylinderGeometry(1, 0.92, 1, 24), SM('#ffffff', { map: qm.cobCol, normalMap: qm.cobNrm, roughness: 0.84 }), bac, true);

      // Buissons et rochers : entre les lieux et sur les bords du plateau
      const bu = [], ro = [];
      const SPOT = [[-10.5, 14.5, 2], [10, 14.8, 2], [17.5, 15, 3], [-5.6, 17.5, 2], [5, 16.8, 2], [-24, 0, 3], [26.5, -4, 3], [-12, -7.5, 3],
        [13.5, -8.5, 2], [-5.5, -13.5, 2], [6, -13.8, 2], [-15, 4.5, 2], [14.5, 7.5, 2], [0, 19.5, 3], [16, 20, 3], [-28, 13.5, 2], [28, 14, 2], [-9, 22, 2], [9.5, 22.5, 2]];
      SPOT.forEach(([cx, cz, n]) => {
        if (cx > coastX(cz) - 3.2 || nearMon(cx, cz, 0.4)) return;
        for (let i = 0; i < n; i++) {
          const x = cx + RR(-1.3, 1.3), z = cz + RR(-1, 1), y = gy(x, z), s = RR(0.42, 0.78);
          if (nearMon(x, z, 0.2)) continue;
          bu.push([x, y + 0.32 * s, z, s * 1.15, s * 0.8, s, 0, RR(0, 3), 0, pick(['#4e8a3a', '#5f9c43', '#3f7a34', '#6aa84c'])]);
        }
        const y0 = gy(cx, cz);
        if (rnd() < 0.6) {
          const rx = cx + RR(-2, 2), rz = cz + RR(-1.5, 1.5), k = RR(0.35, 0.8);
          if (!nearMon(rx, rz, 0.5)) ro.push([rx, y0 + k * 0.25, rz, k * 1.3, k * 0.7, k, RR(0, 0.4), RR(0, 3), 0, pick(['#8a8378', '#9d9484', '#77716a'])]);
        }
      });
      ro.push(...bois().rochers);
      IM(rockGeo, SM('#ffffff', { map: rk.col, normalMap: rk.nrm, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.88 }), ro, true);

      // Touffes d'herbe 3D organiques dans les prairies du village (remplace les billes de fleurs plates)
      {
        const gr = [];
        for (let k = 0; k < 220; k++) {
          const a = RR(0, 6.283), r = RR(6.8, 28.5), gx = Math.cos(a) * r, gz = Math.sin(a) * r;
          if (gx > coastX(gz) - 2.6 || Math.hypot(gx + 0.5, gz - 11.8) < 6.8 || Math.hypot(gx, gz - 0.5) < 5.8 || nearMon(gx, gz, -0.5)) continue;
          const s = RR(0.32, 0.62);
          gr.push([gx, gy(gx, gz) + s * 0.25, gz, s, s * RR(0.8, 1.35), s, 0, RR(0, 3.14), 0, pick(['#4e8d38', '#5fa242', '#6eb04c', '#457e32'])]);
        }
        /* lot qg 19/12 : les petits cônes verts sont retirés. Au-delà de 13,7 m l'herbe du décor suffit ; dedans, des brins d'herbe
           en cartes (même dessin que ceux du décor), jamais sur les pavés, les maisons, la fontaine ni les bacs. */
        const AVE = [[0, -7.2, 2.4, 14, 0], [-6.5, 0, 12.5, 2.1, 0], [6.8, 2.2, 12, 2.0, -0.25], [0, 5.5, 2.5, 9, 0], [-6.5, 5.0, 11, 1.9, 0.62], [6.5, -5.2, 12, 2.0, 0.65], [-7.2, -5.6, 12, 2.0, -0.68]];
        const DUR = [[-4.8, 3.6, 2.4], [-11.4, 2.8, 2.6], [10.4, -3.4, 2.8], [-10.8, -11.4, 2.8], [10.8, -12.6, 2.6], [-11.6, 10.6, 2.6], [10.6, 4.6, 2.7], [-9.6, -4.2, 1.5], [9.8, -4.6, 1.5], [-8.4, 8.2, 1.5], [7.9, 6.9, 1.5], [0.5, -2.5, 3.6]];
        const libre = (px, pz) => !AVE.some(([ax, az, w, d, ry]) => { const dx = px - ax, dz = pz - az, cs = Math.cos(ry), sn = Math.sin(ry), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; return Math.abs(lx) < w / 2 + 0.35 && Math.abs(lz) < d / 2 + 0.35 })
          && !DUR.some(([hx, hz, hr]) => Math.hypot(px - hx, pz - hz) < hr);
        const tf = gr.filter(a => a[0] < coastX(a[2]) - 4.2 && libre(a[0], a[2])).map(a => [a[0], a[1] - a[3] * 0.25, a[2], a[3] * 1.5]);
        { let q = 7717; const r2 = () => (q = (q * 16807) % 2147483647) / 2147483647;
          for (let k = 0; k < 150; k++) { const a = r2() * 6.283, r = 6.2 + r2() * 7.2, px = Math.cos(a) * r, pz = Math.sin(a) * r, h = 0.5 + r2() * 0.45; if (Math.hypot(px + 0.5, pz - 11.8) < 6.9 || Math.hypot(px, pz - 0.5) < 5.9 || !libre(px, pz)) continue; tf.push([px, 0, pz, h]); } }
        vegetation(base, arb, bu.map(a => [a[0], a[1] - 0.32 * a[5], a[2], a[5]]), tf, rk);
        const B = bois();
        vegetation(base, B.arbres, B.buissons, B.touffes, rk, true);
        ombresSol(base, B.ombres, glowT);
      }

      // === VILLAGE MÉDIÉVAL FULL 3D : MAISONS À COLOMBAGES, FONTAINE DU DRAGON & TOURS DE GARDE ===
      {
        // Fontaine du Dragon sur le bord de la place pavée + jets d'eau animés
        if (clans >= 1) {
          const fx = -4.8, fz = 3.6, fy = gy(fx, fz);
          placeDecoUHQ(base, 'fontaine', fx, fy, fz, 0.4, 0.92);
          const fDrops = [];
          const dropM = new THREE.MeshBasicMaterial({ color: '#a8f0ff', transparent: true, opacity: 0.78, depthWrite: false });
          const dropG = new THREE.SphereGeometry(0.08, 6, 5);
          for (let i = 0; i < 16; i++) {
            const dm = nod(new THREE.Mesh(dropG, dropM)); base.add(dm);
            fDrops.push({ m: dm, a: (i / 16) * 6.283, ph: (i % 4) * 0.25 });
          }
          HUB.an.push(t => {
            for (const d of fDrops) {
              const p = (t * 1.15 + d.ph) % 1;
              const rad = 0.22 + p * 1.15;
              d.m.position.set(fx + Math.cos(d.a) * rad, fy + 2.45 + Math.sin(p * Math.PI) * 0.95 - p * 1.35, fz + Math.sin(d.a) * rad);
              d.m.scale.setScalar(0.65 + (1 - p) * 0.7);
            }
          });

          // 6 Maisons médiévales à colombages (maison_a & maison_b) nichées autour du village + fumées de cheminée
        }
        const COTTAGES = [
          ['maison_a', -11.4, 2.8, 1.15, 0.92],
          ['maison_b', 10.4, -3.4, -1.28, 0.94],
          ['maison_b', -10.8, -11.4, 0.62, 0.95],
          ['maison_a', 10.8, -12.6, -0.72, 0.92],
          ['maison_a', -11.6, 10.6, 0.85, 0.92],
          ['maison_b', 10.6, 4.6, -1.55, 0.88]
        ];
        const smokeP = [], smokeBase = [];
        COTTAGES.slice(0, maisons).forEach(([id, cx, cz, ry, sc]) => {
          const cy = gy(cx, cz);
          placeDecoUHQ(base, id, cx, cy, cz, ry, sc);
          for (let s = 0; s < 4; s++) {
            const sp = nod(glo(base, '#e8e4dc', 0.95, cx, cy + 4.4 * sc, cz, 0.24));
            smokeP.push(sp); smokeBase.push([cx, cy + 4.3 * sc, cz, s * 0.25 + cx * 0.1]);
          }
        });
        HUB.an.push(t => {
          for (let i = 0; i < smokeP.length; i++) {
            const [bx, by, bz, ph] = smokeBase[i], p = (t * 0.22 + ph) % 1;
            smokeP[i].position.set(bx + Math.sin(t * 0.6 + i) * 0.35 + p * 0.8, by + p * 3.2, bz + p * 0.4);
            smokeP[i].scale.setScalar(0.55 + p * 1.45);
            smokeP[i].material.opacity = 0.26 * Math.sin(p * Math.PI);
          }
        });

        // 4 Tours de garde médiévales aux angles stratégiques de la citadelle (dégagées de la Guilde)
        const pierres = [], ruines = [], tissus = [];
        const couleurs = ['#b43528','#276eb0','#307c51','#e4a235','#743f9f'];
        const bloc = (x,y,z,w,h,d,c,ry=0,rz=0) => pierres.push([x,y,z,w,h,d,0,ry,rz,c]);
        function bastion(x,z,y,clan) {
          bloc(x,y+1,z,1.24,2.7,1.24,'#99897a');
          bloc(x,y-.05,z,1.51,1.02,1.51,'#736559');
          bloc(x,y+.49,z,1.42,.14,1.42,'#b5a48a');
          bloc(x,y+2.09,z,1.38,.21,1.38,'#746453');
          bloc(x,y+2.35,z,1.54,.34,1.54,'#c9b392');
          // Archères sous les consoles et merlons d'angle encadrant l'étendard.
          for(const s of [-1,1]){
            bloc(x+s*.624,y+1.36,z,.034,.68,.122,'#392f29');
            bloc(x,y+1.36,z+s*.624,.122,.68,.034,'#392f29');
            for(const d of [-1,1]){
              bloc(x+s*.55,y+1.95,z+d*.55,.31,.44,.31,'#af9b80');
              bloc(x+s*.53,y+2.68,z+d*.53,.41,.38,.41,'#ac9882');
            }
          }
          bloc(x,y+3.75,z,.105,2.55,.105,'#693e22');
          bloc(x,y+4.81,z,1.38,.094,.1,'#e1b354');
          tissus.push([x,y+3.82,z+.06,1.13,1.92,.054,0,0,0,couleurs[clan]]);
          tissus.push([x,y+3.79,z+.06,.54,.54,.08,0,0,Math.PI/4,'#ffe5a0']);
        }
        tours.forEach(([tx,tz,ry,sc,dx,dz],index) => {
          const y = gy(tx,tz), angle = Math.atan2(-dz,dx), restaure = index < clans;
          if (restaure) placeDecoUHQ(base,'tour_garde',tx,y,tz,ry,sc);
          else {
            ruines.push([tx,y+.72,tz,1,1,1,0,0,0]);
            // Conserver un pan de tour côté extérieur. Les rangs décalés
            // disparaissent progressivement jusqu'à la brèche côté cour.
            const depart=Math.atan2(tz,tx)-1.884;
            for(let j=0;j<7;j++){
              const a=depart+j*.628;
              bloc(tx+Math.cos(a)*1.29,y+1.69,tz+Math.sin(a)*1.29,
                .51,.41,.8,j%2?'#908271':'#756c60',-a,.032*(j-3));
              if(j>0&&j<5){
                const b=a+.314;
                bloc(tx+Math.cos(b)*1.28,y+2.06,tz+Math.sin(b)*1.28,
                  .49,.39,.79,j%2?'#9f907c':'#887c71',-b,.03*j);
              }
            }
            for(let j=0;j<3;j++){
              const a=depart-1-j*.73,r=1.98+.26*(j%2);
              const x=tx+Math.cos(a)*r,z=tz+Math.sin(a)*r;
              bloc(x,gy(x,z)+.08,z,.56,.45,.73,'#948674',a,.23-j*.24);
            }
            bloc(tx,y+1.7,tz,.14,3.8,.14,'#5b412e',0,.33);
          }
          // Un échafaudage en bois sur la seule aile en cours de restauration.
          // Les poteaux suivent la pente, les madriers restent de niveau.
          if (index === clans) {
            const cx=tx+dx*3.65, cz=tz+dz*3.65;
            const haut=Math.max(y,gy(cx,cz),gy(tx+dx*4.72,tz+dz*4.72))+1.68;
            for (const s of [-1,1]) {
              const bx=cx-s*dz*.78, bz=cz+s*dx*.78;
              for (const bout of [-1,1]) {
                const px=bx+bout*dx, pz=bz+bout*dz, pied=gy(px,pz)-.14;
                bloc(px,(haut+.79+pied)/2,pz,.13,haut+.79-pied,.13,'#60422c',angle);
              }
              bloc(bx,haut+.67,bz,2.25,.1,.11,'#aa7846',angle);
              bloc(bx,haut-.57,bz,2.28,.13,.11,'#88603c',angle,s*.5);
              bloc(bx,haut,bz,2.54,.14,.56,'#b58855',angle);
            }
          }
          // Relever les assises une seule fois. La courtine restaurée est de
          // niveau ; seul son soubassement descend jusqu'au terrain.
          const assises=Array.from({length:4},(_,j)=>{
            const x=tx+dx*(1.72+j), z=tz+dz*(1.72+j);
            return {x,z,sol:gy(x,z)};
          });
          const couronne=Math.max(...assises.map(p=>p.sol))+1.92;
          for(let j=0;j<4;j++) {
            const {x,z,sol}=assises[j];
            if (!restaure) {
              const h=[.58,.23,.09,.36][j];
              bloc(x,sol+h/2-.23,z,1.06,h+.46,1.02,'#766f63',angle);
              continue;
            }
            const pied=Math.min(sol,assises[j-1]?.sol??sol,assises[j+1]?.sol??sol)-.42;
            const largeur=Math.hypot(dx,dz);
            bloc(x,(couronne+pied)/2,z,largeur,couronne-pied,1.02,j%2?'#a89784':'#a3927e',angle);
            bloc(x,(sol+.36+pied)/2,z,largeur,sol+.36-pied,1.18,'#7b6959',angle);
            bloc(x,couronne-.21,z,.28,.33,1.24,'#907d65',angle);
            bloc(x,couronne+.33,z,.54,.47,.86,'#ab9b88',angle);
            bloc(x,couronne+.58,z,.63,.1,.94,'#ceba9b',angle);
          }
          if(restaure)bloc(tx+dx*3.22,couronne,tz+dz*3.22,4*Math.hypot(dx,dz),.23,1.26,'#c9b392',angle);
          const x=tx+dx*5.45, z=tz+dz*5.45;
          if (restaure) bastion(x,z,gy(x,z),index);
        });
        // La Nuit ferme les deux ailes au sud, hors du podium du sanctuaire.
        for (const s of [-1,1]) {
          const x=-.5+s*7.65, z=11.8;
          if (clans===5) bastion(x,z,gy(x,z),4);
          else bloc(x,gy(x,z)+.16,z,1.51,.38,1.51,'#766f63');
        }
        // Les cinq enseignes entourent la place. Réutiliser les lots des remparts.
        if (HUB.fete) {
          couleurs.forEach((c,i)=>{
            const x=.4+(i-2)*1.95, z=5.5-.22*(i-2)**2, y=gy(x,z), h=4.4-.31*Math.abs(i-2);
            bloc(x,y+.22,z,.58,.56,.58,'#ecc480');
            bloc(x,y+h/2,z,.088,h,.088,'#8e5c27');
            bloc(x,y+h,z,1.36,.1,.1,'#ffd56c');
            tissus.push([x,y+h-.91,z+.09,1.14,1.78,.052,0,0,0,c],
              [x,y+h-.76,z+.09,.49,.49,.09,0,0,Math.PI/4,'#ffe7a3']);
          });
          if (anime) {
            const pluie=IM(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),
              Array.from({length:72},(_,i)=>[0,0,0,1,1,1,0,0,0,i%2?'#ffde82':couleurs[i%5]]),false);
            const o=new THREE.Object3D();
            o.scale.set(.064,.142,1);
            let last=-1;
            HUB.an.push(t=>{
              if(t>=last && t-last<.05)return;
              last=t;
              for(let i=0;i<pluie.count;i++){
                o.position.set(.4+5*Math.sin(i*31)+.54*Math.sin(t+i),7-(t*1.56+i*3.823)%7,3+2.6*Math.cos(i*13));
                o.rotation.set(t*3+i,t+i,t*2);
                o.updateMatrix();pluie.setMatrixAt(i,o.matrix);
              }
              pluie.instanceMatrix.needsUpdate=true;
            });
          }
        }
        const pierre=ST('#ffffff');
        IM(new THREE.BoxGeometry(),pierre,pierres,false);
        if (ruines.length) IM(new THREE.CylinderGeometry(1.56,1.84,1.65,10),ST('#77736c'),ruines,false);
        if (tissus.length) IM(new THREE.BoxGeometry(),SM('#ffffff'),tissus,false);
      }

      // === PAYSAGE FULL 3D FONDU : TRANSITION NATURELLE VERS LE PANORAMA DORÉ (SANS DÔMES GRIS) ===
      {
        const hillM2 = SM('#8f886b', { map: rk.col, normalMap: rk.nrm, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.92 });
        racMat(hillM2, false);
        // Affleurements rocheux moussus discrets en bordure de plaine (loin de Campagne pour ne pas casser l'horizon)
        const islGeo = rocGeo();
        const mossRockM = SM('#6f7558', { map: rk.col, normalMap: rk.nrm, normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.92 });
        racMat(mossRockM, false);
        [[-36, -24, 3.2, 1.7], [-34, 14, 2.8, 1.5]].forEach(([rx, rz, r, h], i) => {
          const ry = gy(rx, rz);
          for (let k = 0; k < 3; k++) {
            const b = nod(new THREE.Mesh(islGeo, k === 0 ? mossRockM : hillM2));
            const s = k === 0 ? 1 : (0.55 + k * 0.12);
            b.position.set(rx + (k - 1) * r * 0.55, ry + h * 0.25 * s - 0.3, rz + (k === 2 ? 0.9 : -0.4));
            b.scale.set(r * s, h * s, r * 0.85 * s); b.rotation.y = i * 1.3 + k;
            b.castShadow = b.receiveShadow = true; base.add(b);
          }
        });
        // Îlots rocheux doux au large dans l'océan à l'Est
        [[54, -22, 4.5, 3.6], [64, 14, 5.2, 4.2], [50, 28, 3.6, 2.8]].forEach(([ix, iz, r, h], i) => {
          const isl = nod(new THREE.Mesh(islGeo, hillM2));
          isl.position.set(ix, h * 0.22 - 0.6, iz); isl.scale.set(r, h * 0.55, r * 0.85); isl.rotation.y = i * 1.4;
          base.add(isl);
        });

        // v296 : les nuages en boules sont retirés (le ciel peint a les siens)

        // Soleil couchant doré doux à l'horizon
        const sunDisc = nod(glo(base, '#fff3c4', 22, -46, 35, -78, 0.88));
        const sunHalo = nod(glo(base, '#ffb85c', 48, -46, 35, -80, 0.38));
        HUB.an.push(t => {
          sunHalo.scale.setScalar(48 + Math.sin(t * 0.9) * 2.5);
          sunDisc.scale.setScalar(22 + Math.sin(t * 1.2) * 0.7);
        });

        // Ombres de contact douces (AO au sol) sous tous les monuments du village
        const aoMat = new THREE.MeshBasicMaterial({ map: glowT(), color: '#1a2012', transparent: true, opacity: 0.36, depthWrite: false });
        [[-18.5, 13.8, 10.0], [13.8, 16.5, 10.5], [23.5, -18.5, 12.0], [-28.5, -13.0, 11.5], [0, -27.5, 12.5], [0.5, -2.5, 8.5], [-24.0, 2.8, 9.5], [-0.5, 11.8, 13.5], [-16.5, -26.0, 9.5]].forEach(([ax, az, sc], i) => {
          if (!visibles.has(['guilde','pvp','dj','cav','camp','shop','tri','sanctuaire','tit'][i])) return;
          const ao = nod(new THREE.Mesh(new THREE.PlaneGeometry(sc, sc), aoMat));
          ao.rotation.x = -Math.PI / 2; ao.position.set(ax, gy(ax, az) + 0.04, az);
          base.add(ao);
        });

        // lot qg 19/12 : oiseaux du ciel (voir oiseaux() plus haut)
        oiseaux(base, HUB);
      }

      // Poussières dorées / lucioles chaleureuses qui flottent doucement dans le village
      {
        const MN = 72, mp = new Float32Array(MN * 3), mb = new Float32Array(MN * 3);
        for (let i = 0; i < MN; i++) {
          const a = RR(0, 6.283), r = RR(2.5, 22.0);
          const x = Math.cos(a) * r, z = Math.sin(a) * r, y = gy(x, z) + RR(1.2, 6.2);
          mp[i * 3] = mb[i * 3] = x; mp[i * 3 + 1] = mb[i * 3 + 1] = y; mp[i * 3 + 2] = mb[i * 3 + 2] = z;
        }
        const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
        const mm = new THREE.PointsMaterial({ map: glowT(), color: '#ffe599', size: 0.58, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
        const motes = nod(new THREE.Points(mg, mm)); base.add(motes);
        HUB.an.push(t => {
          const a = mg.attributes.position.array;
          for (let i = 0; i < MN; i++) {
            const k = i * 3;
            a[k] = mb[k] + Math.sin(t * 0.45 + i * 1.3) * 0.65;
            a[k + 1] = mb[k + 1] + Math.sin(t * 0.72 + i * 2.1) * 0.45;
            a[k + 2] = mb[k + 2] + Math.cos(t * 0.41 + i * 1.7) * 0.65;
          }
          mg.attributes.position.needsUpdate = true;
        });
      }

      // Lanternes autour de la place et au bout des sentiers, qui vacillent doucement
      [20, 70, 112, 160, 200, 250, 290, 340].forEach(d => { const a = d * Math.PI / 180; lant.push([Math.cos(a) * 6.3, 0.5 + Math.sin(a) * 6.3]) });
      const post = [], head = [], halo = [];
      lant.forEach(([x, z]) => {
        const y = gy(x, z);
        post.push([x, y + 1.15, z, 0.09, 2.3, 0.09, 0, 0, 0]);
        head.push([x, y + 2.45, z, 0.34, 0.42, 0.34, 0, Math.PI / 4, 0]);
        halo.push(nod(glo(base, '#ffc46b', 1.5, x, y + 2.45, z, 0.75)));
      });
      IM(new THREE.CylinderGeometry(1, 1.3, 1, 6), SM('#2e2a2a', { metalness: 0.5, roughness: 0.5 }), post, true);
      IM(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#ffe0a0', emissive: '#ffb347', emissiveIntensity: 1.25, roughness: 0.4 }), head, false);
      HUB.an.push(t => { halo.forEach((g, i) => { const f = 0.9 + Math.sin(t * 7 + i * 1.7) * 0.06 + Math.sin(t * 13 + i) * 0.04; g.scale.setScalar(1.5 * f); g.material.opacity = 0.62 + f * 0.15 }) });

      // Guirlandes de fanions sur le fond de la place (entre les lanternes de derrière)
      if (clans >= 2) {
        const L = [200, 250, 290, 340].map(d => { const a = d * Math.PI / 180; return [Math.cos(a) * 6.3, 2.5, 0.5 + Math.sin(a) * 6.3] });
        const fl2 = [], pts = [], FC = ['#e04848', '#ffd166', '#3f7fe0', '#f3e6c8', '#7cc46a'];
        for (let s = 0; s < L.length - 1; s++) {
          const [x0, y0, z0] = L[s], [x1, y1, z1] = L[s + 1], ry = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2, N = 9;
          let px = 0, py = 0, pz = 0;
          for (let i = 0; i <= N; i++) {
            const u = i / N, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, y = y0 - Math.sin(u * Math.PI) * 0.55;
            if (i) pts.push(px, py, pz, x, y, z);
            px = x; py = y; pz = z;
            if (i && i < N) fl2.push([x, y - 0.2, z, 0.32, 0.4, 1, 0, ry, 0, FC[(i + s) % FC.length]]);
          }
        }
        const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        base.add(nod(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#4a3524' }))));
        const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0.5, 0, 0.5, 0.5, 0, 0, -0.5, 0], 3)); tri.computeVertexNormals();
        IM(tri, SM('#ffffff', { side: THREE.DoubleSide, roughness: 0.85 }), fl2, false);
      }

      // Finitions QG : bordure de pierre taillée + rosace de laiton sur la place + papillons / poussières d'or
      if (clans >= 1) {
        const curb = [];
        for (let i = 0; i < 28; i++) {
          const a = (i / 28) * Math.PI * 2;
          curb.push([Math.cos(a) * 5.45, 0.12, 0.5 + Math.sin(a) * 5.45, 1.05, 0.22, 0.42, 0, -a + Math.PI / 2, 0, pick(['#9d9484', '#8e8678', '#aca392'])]);
        }
        IM(new THREE.BoxGeometry(1, 1, 1), SM('#ffffff', { map: rk.col, roughness: 0.86 }), curb, true);
        const ring = nod(new THREE.Mesh(new THREE.RingGeometry(4.75, 4.98, 56), SM('#e8c15a', { roughness: 0.24, metalness: 0.82, emissive: '#7a5812', emissiveIntensity: 0.28 })));
        ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.105, 0.5); base.add(ring);
        const innerRing = nod(new THREE.Mesh(new THREE.RingGeometry(2.85, 3.02, 48), new THREE.MeshBasicMaterial({ color: '#ffe38a', transparent: true, opacity: 0.65, depthWrite: false })));
        innerRing.rotation.x = -Math.PI / 2; innerRing.position.set(0, 0.11, 0.5); base.add(innerRing);

        // 4 Braseros royaux sculptés + flammes dansantes + 2 Bannières impériales + 3 Cristaux flottants autour de la place
        const brazSt = ST('#7f7870'), goldM = SM('#e6b94c', { metalness: 0.8, roughness: 0.25 });
        [[4.3, -3.2], [-4.3, -3.2], [4.3, 4.2], [-4.3, 4.2]].forEach(([bx, bz]) => {
          const y = gy(bx, bz);
          nod(cyl(base, brazSt, 0.34, 0.44, 0.95, bx, y + 0.48, bz, 8));
          nod(cyl(base, goldM, 0.48, 0.32, 0.28, bx, y + 1.05, bz, 8));
          fire(base, bx, y + 1.32, bz, 0.92);
        });
        // Bannières draconiques flottant doucement au vent
        const banMeshes = [];
        [[-5.8, -2.0, '#c93434'], [5.8, -2.0, '#2a6fd4']].forEach(([bx, bz, col], idx) => {
          const y = gy(bx, bz);
          nod(cyl(base, goldM, 0.06, 0.08, 4.4, bx, y + 2.2, bz, 8));
          const bm = nod(new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.2, 4, 8), SM(col, { side: THREE.DoubleSide, roughness: 0.72 })));
          bm.position.set(bx + (idx ? -0.52 : 0.52), y + 3.1, bz);
          base.add(bm); banMeshes.push({ m: bm, idx });
        });
        // Lumières locales chaleureuses (Place Centrale + Port)
        const plazaLight = new THREE.PointLight('#ffd584', 1.45, 28, 1.5);
        plazaLight.position.set(0, 6.5, 0.5);
        base.add(plazaLight);
        const seaLight = new THREE.PointLight('#64d2ff', 0.85, 26, 1.5);
        seaLight.position.set(22, 5.5, 4);
        if (visibles.has('exp')) base.add(seaLight);

        // Massifs de fleurs vives autour de la place et des sentiers
        const flr = [];
        const fCols = ['#ff6b9d', '#ffd166', '#a78bfa', '#ff8a5b', '#ffffff', '#7dd3fc'];
        for (let i = 0; i < 65; i++) {
          const a = RR(0, 6.283), r = RR(5.8, 16.5);
          const fx = Math.cos(a) * r, fz = Math.sin(a) * r + 0.5;
          if (fx > coastX(fz) - 2.8) continue;
          const fy = gy(fx, fz) + 0.14, sc = RR(0.14, 0.26);
          flr.push([fx, fy, fz, sc, sc, sc, 0, RR(0, 3), 0, pick(fCols)]);
        }
        IM(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.65, emissive: '#332211', emissiveIntensity: 0.15 }), flr, false);

        HUB.an.push(t => {
          innerRing.material.opacity = 0.45 + 0.25 * Math.sin(t * 2.2);
          plazaLight.intensity = 1.35 + 0.2 * Math.sin(t * 4.5);
          banMeshes.forEach(b => { b.m.rotation.y = Math.sin(t * 2.4 + b.idx * 2) * 0.24; });
        });
        const bf = [];
        for (let i = 0; i < 8; i++) {
          const s = nod(glo(base, i % 2 ? '#ffe680' : '#ffb8d8', 0.55, 0, 1.5, 0, 0.82));
          bf.push({ s, r: RR(6.5, 14.5), h: RR(1.2, 3.6), spd: (i % 2 ? 1 : -1) * RR(0.18, 0.34), ph: RR(0, 6.28) });
        }
        HUB.an.push(t => {
          bf.forEach(b => {
            const a = t * b.spd + b.ph;
            b.s.position.set(Math.cos(a) * b.r, b.h + Math.sin(t * 2.8 + b.ph) * 0.45, 0.5 + Math.sin(a) * b.r);
          });
        });
      }
    }

    /* --- 1. OUVERTURE DANS LA FALAISE -> Campagne (Nord) --- */
    if (visibles.has('camp')) {
      const g = grp(0, -27.5, 'camp'), rkM = ST('#6c645a'), dkM = ST('#4b453e'), archM = ST('#a49b88'), gd = SM('#eab84a', { metalness: 0.65, roughness: 0.28 });
      // Massifs rocheux sculptés en strates (gauche & droite) + crêtes
      [[-5.6, 2.4, 0, 3.8, 3.2, 2.8], [-5.2, 5.8, -0.3, 3.2, 3.0, 2.4], [-4.5, 8.6, -0.5, 2.4, 2.5, 2.0],
       [5.6, 2.4, 0, 3.8, 3.2, 2.8], [5.2, 5.8, -0.3, 3.2, 3.0, 2.4], [4.5, 8.6, -0.5, 2.4, 2.5, 2.0],
       [0, 9.2, -0.4, 5.6, 2.0, 2.6]].forEach(([x, y, z, sx, sy, sz], i) => {
        const b = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), i % 2 ? dkM : rkM);
        b.position.set(x, y, z); b.scale.set(sx, sy, sz); b.rotation.set(0.1 * i, 0.4 * i, 0); b.castShadow = b.receiveShadow = true; g.add(b);
      });
      // Marches de pierre menant au portail
      box(g, archM, 6.2, 0.28, 3.2, 0, 0.14, 2.1);
      box(g, archM, 5.2, 0.28, 2.2, 0, 0.42, 1.6);
      // Arche monumentale avec pilastres cannelés, chapiteaux & clé de voûte dorée
      [-2.8, 2.8].forEach(x => {
        box(g, archM, 1.35, 0.55, 1.45, x, 0.55, 1.65);
        cyl(g, archM, 0.48, 0.56, 6.0, x, 3.6, 1.65, 12);
        box(g, archM, 1.3, 0.48, 1.4, x, 6.7, 1.65);
        // Brasero sculpté sur chaque colonne
        cyl(g, SM('#342e30', { metalness: 0.65, roughness: 0.38 }), 0.52, 0.28, 0.42, x, 7.1, 1.65, 10);
        fire(g, x, 7.5, 1.65, 1.05);
        // Bannière de campagne écarlate & or
        const bn = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 2.4), SM('#c63428', { side: THREE.DoubleSide, roughness: 0.82 }));
        bn.position.set(x * 1.36, 4.3, 2.15); g.add(bn);
        HUB.an.push(t => { bn.rotation.x = Math.sin(t * 2.0 + x) * 0.12 });
      });
      // Linteau cintré + clé de voûte dorée
      const archRing = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.44, 10, 24, Math.PI), archM);
      archRing.position.set(0, 6.5, 1.65); archRing.castShadow = true; g.add(archRing);
      box(g, gd, 0.85, 1.15, 0.98, 0, 9.3, 1.68);
      // Passage lumineux tourbillonnant + anneau runique doré
      const portal = new THREE.Mesh(new THREE.CircleGeometry(2.55, 36), new THREE.MeshBasicMaterial({ toneMapped: false, map: glowT(), color: '#ffb050', transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
      portal.position.set(0, 4.0, 0.85); portal.scale.set(1.05, 1.05, 1); portal.userData.keep = 1; g.add(portal);
      const pRing = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.08, 8, 36), gd);
      pRing.position.set(0, 3.6, 1.05); g.add(pRing);
      glo(g, '#ff9a3a', 7.0, 0, 4.0, 1.1, 0.32);
      HUB.an.push(t => { portal.rotation.z = t * 0.3; pRing.rotation.z = -t * 0.45; portal.scale.set(1.05 + Math.sin(t * 1.8) * 0.05, 1.05 + Math.cos(t * 1.5) * 0.06, 1) });
    }

    /* --- 2. TROU DANS LA MONTAGNE -> Caverne des Gobelins (Nord-Ouest) --- */
    if (visibles.has('cav')) {
      const g = grp(-28.5, -13.0, 'cav', 0.82), mtM = ST('#5e5854'), dkM = SM('#100c14', { roughness: 1 }), irM = SM('#3a3e48', { metalness: 0.75, roughness: 0.35 });
      // Montagne rocheuse sculptée en étages + pic central + rochers moussus
      [[0, 4.6, -1.8, 5.2, 5.4, 4.8, mtM], [-3.4, 2.8, -0.6, 3.2, 3.4, 3.0, ST('#4c4745')],
       [3.3, 2.6, -0.8, 3.0, 3.0, 2.8, ST('#6d6660')], [0.4, 7.6, -2.0, 2.6, 3.2, 2.4, ST('#524c48')]].forEach(([x, y, z, sx, sy, sz, m], i) => {
        const r = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), m);
        r.position.set(x, y, z); r.scale.set(sx, sy, sz); r.rotation.set(0.2 * i, 0.7 * i, 0); r.castShadow = r.receiveShadow = true; g.add(r);
      });
      // Gueule sombre de la mine + voûte de bois renforcée
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.25, 2.6, 18, 1, false, 0, Math.PI), dkM);
      hole.rotation.z = Math.PI / 2; hole.rotation.y = Math.PI / 2; hole.position.set(0, 1.6, 1.5); g.add(hole);
      box(g, dkM, 3.7, 3.2, 1.8, 0, 1.6, 1.1);
      // Charpente minière lourde avec jambes de force
      [-2.0, 2.0].forEach(x => {
        box(g, WD, 0.38, 3.7, 0.38, x, 1.85, 2.38);
        box(g, WD, 0.28, 1.15, 0.28, x * 0.76, 3.25, 2.38, 0, 0, x < 0 ? -0.78 : 0.78);
      });
      box(g, WD, 4.8, 0.44, 0.48, 0, 3.72, 2.38);
      // Rails + traverses en bois + wagonnet chargé de cristaux gobelins !
      [-0.65, 0.65].forEach(x => box(g, irM, 0.1, 0.08, 4.8, x, 0.08, 3.6));
      for (let k = 0; k < 7; k++) box(g, WD, 1.7, 0.06, 0.18, 0, 0.03, 1.8 + k * 0.65);
      const cart = new THREE.Group(); cart.position.set(0, 0.55, 3.9); g.add(cart);
      box(cart, irM, 1.45, 0.72, 1.85, 0, 0.12, 0);
      [[-0.68, -0.55], [0.68, -0.55], [-0.68, 0.55], [0.68, 0.55]].forEach(([x, z]) => {
        const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 10), irM);
        wh.rotation.z = Math.PI / 2; wh.position.set(x, -0.28, z); cart.add(wh);
      });
      // Cristaux verts lumineux dans le wagonnet & à l'entrée
      const cryM = SM('#4bf59b', { emissive: '#1bd674', emissiveIntensity: 1.25, roughness: 0.14, flatShading: true });
      [[-0.25, 0.62, 0.1, 0.34], [0.22, 0.68, -0.15, 0.38], [0, 0.58, 0.32, 0.28]].forEach(([x, y, z, s]) => {
        const cr = new THREE.Mesh(new THREE.OctahedronGeometry(s), cryM); cr.position.set(x, y, z); cr.scale.set(0.65, 1.5, 0.65); cart.add(cr);
      });
      [[-2.6, 0.75, 2.8, 0.68], [2.45, 0.6, 2.6, 0.58], [2.95, 0.95, 2.1, 0.48], [-2.1, 0.45, 3.4, 0.42]].forEach(([x, y, z, s], i) => {
        const cr = new THREE.Mesh(new THREE.OctahedronGeometry(s), cryM); cr.position.set(x, y, z); cr.scale.set(0.58, 1.8, 0.58); cr.rotation.set(0.15 * i, i, -0.1 * i); g.add(cr);
      });
      // Lanterne suspendue oscillante
      const lant = new THREE.Group(); lant.position.set(0, 3.55, 2.6); g.add(lant);
      box(lant, irM, 0.06, 0.45, 0.06, 0, -0.22, 0);
      box(lant, SM('#ffe078', { emissive: '#ffaa28', emissiveIntensity: 1.5 }), 0.28, 0.34, 0.28, 0, -0.52, 0);
      const gl = glo(g, '#4bf59b', 4.0, 0, 1.9, 2.3, 0.48);
      fire(g, 0, 3.05, 2.6, 0.72);
      HUB.an.push(t => { gl.material.opacity = 0.38 + Math.sin(t * 2.4) * 0.14; lant.rotation.z = Math.sin(t * 1.9) * 0.12 });
    }

    /* --- 3. GRAND DONJON -> Donjon (Nord-Est) --- */
    if (visibles.has('dj')) {
      const g = grp(23.5, -18.5, 'dj', -0.62), stD = ST('#3a354b'), stL = ST('#585070'), roofM = SM('#201734', { roughness: 0.62 }), gd = SM('#eab84a', { metalness: 0.72, roughness: 0.26 });
      // Socle fortifié à degrés + corps principal crénelé
      box(g, stD, 6.8, 1.1, 6.8, 0, 0.55, 0);
      box(g, stD, 5.0, 7.2, 5.0, 0, 4.7, 0);
      // Créneaux tout autour du rempart supérieur
      for (let k = -2; k <= 2; k++) {
        box(g, stL, 0.65, 0.65, 0.55, k * 1.1, 8.6, 2.35);
        box(g, stL, 0.65, 0.65, 0.55, k * 1.1, 8.6, -2.35);
        box(g, stL, 0.55, 0.65, 0.65, 2.35, 8.6, k * 1.1);
        box(g, stL, 0.55, 0.65, 0.65, -2.35, 8.6, k * 1.1);
      }
      // 4 tours d'angle avec mâchicoulis, toits pointus & épis dorés
      [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]].forEach(([x, z]) => {
        cyl(g, stL, 0.98, 1.15, 8.6, x, 4.3, z, 12);
        cyl(g, stD, 1.18, 1.05, 0.65, x, 8.5, z, 12);
        cone(g, roofM, 1.32, 2.8, x, 10.1, z, 12);
        cyl(g, gd, 0.06, 0.12, 0.75, x, 11.75, z, 6);
      });
      // Donjon central majestueux + flèche + anneau arcanique
      cyl(g, stL, 1.48, 1.72, 4.2, 0, 9.6, 0, 14);
      cone(g, roofM, 2.0, 3.8, 0, 13.4, 0, 14);
      cyl(g, gd, 0.08, 0.16, 1.0, 0, 15.6, 0, 8);
      // Porte ogivale avec barreaux de herse + escalier d'entrée
      box(g, stL, 2.8, 0.35, 1.6, 0, 0.18, 3.5);
      box(g, SM('#120b1e', { roughness: 1 }), 1.9, 3.0, 0.38, 0, 2.1, 2.52);
      for (let i = -2; i <= 2; i++) box(g, SM('#302c38', { metalness: 0.8, roughness: 0.3 }), 0.08, 2.8, 0.08, i * 0.36, 2.1, 2.72);
      // Fenêtres gothiques incandescentes violettes + bannières violettes
      const winM = new THREE.MeshBasicMaterial({ toneMapped: false, color: '#d088ff' });
      [[-1.3, 5.2], [1.3, 5.2], [0, 6.9], [0, 10.2]].forEach(([x, y], i) => {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.92, 0.14), winM);
        w.position.set(x, y, i === 3 ? 1.62 : 2.54); g.add(w);
      });
      const arcR = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.08, 8, 32), new THREE.MeshBasicMaterial({ color: '#c77dff', toneMapped: false }));
      arcR.rotation.x = Math.PI / 2; arcR.position.y = 11.6; g.add(arcR);
      const aura = glo(g, '#b56bff', 5.8, 0, 11.8, 0, 0.58);
      fire(g, -1.75, 2.3, 2.95, 0.95); fire(g, 1.75, 2.3, 2.95, 0.95);
      HUB.an.push(t => { aura.scale.setScalar(5.4 + Math.sin(t * 2.1) * 0.6); arcR.rotation.z = t * 0.6; arcR.position.y = 11.6 + Math.sin(t * 1.5) * 0.25 });
    }

    /* --- 4. MARCHAND AU MILIEU DU VILLAGE -> Boutique (Centre) --- */
    if (visibles.has('shop')) {
      const g = grp(0.5, -2.5, 'shop', -0.15), iron = SM('#2c2c34', { metalness: 0.78, roughness: 0.34 }), gd = SM('#eab84a', { metalness: 0.7, roughness: 0.28 });
      // Socle en bois planchéié + 4 poteaux sculptés avec équerres
      box(g, WD, 4.9, 0.16, 3.6, 0, 0.08, 0);
      [[-2.1, -1.4], [2.1, -1.4], [-2.1, 1.4], [2.1, 1.4]].forEach(([x, z]) => {
        cyl(g, WD, 0.11, 0.14, 3.4, x, 1.7, z, 8);
        box(g, gd, 0.24, 0.14, 0.24, x, 3.25, z);
      });
      // Toit-auvent à double pente rayé rouge/crème + fronton doré
      const redM = SM('#be2f3c', { roughness: 0.82 }), crmM = SM('#f6ebd2', { roughness: 0.88 });
      box(g, redM, 5.0, 0.14, 2.1, 0, 3.65, 0.95, 0.34);
      box(g, redM, 5.0, 0.14, 2.1, 0, 3.65, -0.95, -0.34);
      [-1.7, -0.55, 0.55, 1.7].forEach(x => {
        box(g, crmM, 0.56, 0.16, 2.14, x, 3.67, 0.95, 0.34);
        box(g, crmM, 0.56, 0.16, 2.14, x, 3.67, -0.95, -0.34);
      });
      box(g, gd, 5.1, 0.14, 0.16, 0, 4.02, 0);
      // Comptoir + étal de marchandises + tonneaux cerclés + coffre au trésor doré + forge & enclume
      box(g, WD, 3.9, 1.0, 1.05, 0, 0.58, 1.05);
      box(g, SM('#78563a', { roughness: 0.85 }), 4.05, 0.12, 1.2, 0, 1.1, 1.05);
      cyl(g, WD, 0.44, 0.48, 0.95, -2.65, 0.48, 0.65, 12);
      cyl(g, iron, 0.48, 0.48, 0.08, -2.65, 0.72, 0.65, 12);
      cyl(g, iron, 0.48, 0.48, 0.08, -2.65, 0.28, 0.65, 12);
      // Coffre au trésor avec cerclages d'or
      box(g, SM('#8a5220', { roughness: 0.6 }), 1.05, 0.68, 0.72, -1.25, 0.46, -0.75, 0, 0.28);
      box(g, gd, 1.1, 0.14, 0.76, -1.25, 0.66, -0.75, 0, 0.28);
      // Enclume + forge ardente sur la droite
      box(g, iron, 0.55, 0.55, 0.45, 2.95, 0.36, 0.3);
      box(g, iron, 1.05, 0.32, 0.48, 2.95, 0.82, 0.3);
      cyl(g, iron, 0.56, 0.38, 0.62, 2.75, 0.68, -1.1, 12);
      fire(g, 2.75, 1.15, -1.1, 1.15);
      // Gemmes & fioles lumineuses flottant au-dessus du comptoir
      ['#5b95ff', '#d480ff', '#ffd166'].forEach((col, i) => {
        const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.24), SM(col, { emissive: col, emissiveIntensity: 0.95, roughness: 0.08 }));
        s.position.set((i - 1) * 1.05, 1.48, 1.05); g.add(s);
        HUB.an.push(t => { s.rotation.y = t * 1.5 + i; s.position.y = 1.48 + Math.sin(t * 2.5 + i) * 0.09 });
      });
      g.updateMatrixWorld(true);
      HUB.fire = g.localToWorld(V3(2.75, 1.8, -1.1));
    }

    /* --- 5. PORT D'EXPÉDITION SUR UN VRAI OCÉAN ANIMÉ -> Expédition (Est) --- */
    {
      const g = visibles.has('exp') ? grp(29.5, -1.5, 'exp', -0.18) : null;
      // VRAI OCÉAN AAA en coordonnées monde : houle fine, reflets couchant Lumen, caustiques + fusion 100 % sans aucune bande verticale !
      const ocMat = new THREE.ShaderMaterial({
        uniforms: Object.assign({ uT: { value: 0 } }, RAC || {}),
        vertexShader: `
          uniform float uT; varying vec3 vW;
          void main(){
            vec4 w = modelMatrix * vec4(position, 1.0);
            float dj = exp(-((w.z + 18.5) * (w.z + 18.5)) / 78.0) * 5.6;
            float cx = 25.0 + sin(w.z * 0.13) * 2.8 + cos(w.z * 0.06) * 1.4 + dj;
            float sh = max(0.0, w.x - cx);
            float swell = (sin(w.x * 0.42 + uT * 1.45 + cos(w.z * 0.28)) * 0.085 + cos(w.z * 0.52 - uT * 1.05) * 0.055) * smoothstep(1.2, 9.5, sh) * (1.0 - smoothstep(48.0, 95.0, length(w.xz)));
            w.y += swell;
            vW = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: `
          uniform float uT;
          uniform sampler2D uPm; uniform vec3 uPT; uniform vec2 uPN; uniform vec4 uPF;
          uniform float uPR, uPY, uPH, uRot, uOn;
          varying vec3 vW;
          vec3 qgFondOc(vec3 w, out float f){
            float cs = cos(uRot), sn = sin(uRot);
            vec3 p = vec3(w.x * cs - w.z * sn, w.y, w.x * sn + w.z * cs);
            vec3 c = vec3(cameraPosition.x * cs - cameraPosition.z * sn, cameraPosition.y, cameraPosition.x * sn + cameraPosition.z * cs);
            vec3 d = p - c;
            float a = max(dot(d.xz, d.xz), 1e-4), b = dot(c.xz, d.xz), k = dot(c.xz, c.xz) - uPR * uPR;
            float tt = (-b + sqrt(max(0.0, b * b - a * k))) / a;
            vec3 q = c + d * tt;
            float vRaw = (q.y - uPY) / uPH;
            float nz = sin(p.x * 0.07 + p.z * 0.06) * 5.5 + cos(p.x * 0.13 - p.z * 0.11) * 3.0;
            float r = length(p.xz) + nz;
            // On laisse l'océan s'étendre loin derrière le Donjon et le Phare, puis fondre doucement uniquement vers l'horizon réel !
            float tDist = clamp((r - 58.0) / 56.0, 0.0, 1.0);
            float fDist = tDist * tDist * tDist * (tDist * (tDist * 6.0 - 15.0) + 10.0);
            float fHor = smoothstep(-0.08, 0.05, vRaw);
            f = clamp(fDist * mix(0.35, 1.0, fHor), 0.0, 1.0);
            if (f <= 0.0) return vec3(0.0);
            float u = fract(atan(q.x, q.z) / 6.2831853);
            float v = clamp(vRaw, 0.032, 0.60);
            // Filtre doux multi-tap près du bas du panorama pour supprimer toute rayure verticale
            vec3 s0 = texture2D(uPm, vec2(abs(fract(u * uPN.x + uPN.y) * 2.0 - 1.0), v)).rgb;
            if (vRaw < 0.06) {
              vec3 s1 = texture2D(uPm, vec2(abs(fract((u - 0.016) * uPN.x + uPN.y) * 2.0 - 1.0), 0.045)).rgb;
              vec3 s2 = texture2D(uPm, vec2(abs(fract((u + 0.016) * uPN.x + uPN.y) * 2.0 - 1.0), 0.045)).rgb;
              s0 = mix((s0 + s1 + s2) / 3.0, s0, smoothstep(-0.04, 0.06, vRaw));
            }
            return s0 * uPT;
          }
          void main(){
            float dj = exp(-((vW.z + 18.5) * (vW.z + 18.5)) / 78.0) * 5.6;
            float cx = 25.0 + sin(vW.z * 0.13) * 2.8 + cos(vW.z * 0.06) * 1.4 + dj;
            float cNz = sin(vW.z * 0.37 + vW.x * 0.23) * 0.85 + cos(vW.z * 0.81 - vW.x * 0.51) * 0.42;
            float shore = vW.x - cx + cNz * 0.65;
            if (shore < -1.1) discard;

            // Multi-octave fines rides d'eau AAA
            vec2 wp = vW.xz;
            float w1 = sin(wp.x * 1.25 + uT * 1.55 + sin(wp.y * 0.68) * 1.35) * 0.5 + 0.5;
            float w2 = sin(wp.y * 1.48 - uT * 1.22 + cos(wp.x * 0.56) * 1.15) * 0.5 + 0.5;
            float w3 = sin((wp.x * 0.88 - wp.y * 1.12) * 1.85 + uT * 1.95) * 0.5 + 0.5;
            float w4 = sin((wp.x * 1.35 + wp.y * 0.92) * 2.45 - uT * 1.72) * 0.5 + 0.5;
            float ripple = (w1 * 0.32 + w2 * 0.28 + w3 * 0.22 + w4 * 0.18);
            float crest = smoothstep(0.60, 0.92, ripple);

            // Eau cristalline turquoise près du sable -> bleu azur royal au large
            vec3 shallow = vec3(0.18, 0.58, 0.64);
            vec3 mid     = vec3(0.12, 0.40, 0.58);
            vec3 deep    = vec3(0.14, 0.33, 0.50);
            vec3 col = mix(shallow, mid, smoothstep(0.2, 8.5, shore));
            col = mix(col, deep, smoothstep(7.5, 28.0, shore));

            // Caustiques dorées/turquoise visibles en eau peu profonde
            float caust = pow(w1 * w3, 2.3) * (1.0 - smoothstep(0.6, 8.0, shore));
            col += vec3(0.42, 0.78, 0.82) * caust * 0.22;

            // Normale analytique + reflet ciel heure dorée & scintillement solaire maîtrisé (sans flash blanc Bloom)
            vec3 n = normalize(vec3(
              cos(wp.x * 1.24 + uT * 1.62) * 0.085 + cos((wp.x + wp.y) * 2.05 - uT * 2.15) * 0.05,
              1.0,
              cos(wp.y * 1.42 - uT * 1.28) * 0.085 + sin((wp.x - wp.y) * 1.92 + uT * 1.78) * 0.05
            ));
            vec3 V = normalize(cameraPosition - vW);
            vec3 L = normalize(vec3(-0.43, 0.77, 0.48));
            vec3 H = normalize(L + V);
            float spec = pow(max(dot(n, H), 0.0), 110.0);
            float glint = pow(max(dot(n, H), 0.0), 28.0) * crest;
            float fres = pow(1.0 - max(dot(n, V), 0.0), 3.2);
            vec3 skyRef = mix(vec3(0.58, 0.74, 0.84), vec3(0.88, 0.78, 0.60), smoothstep(0.2, 0.95, fres));
            col = mix(col, skyRef, fres * 0.38);
            col += vec3(0.52, 0.78, 0.86) * crest * 0.09;
            col += vec3(0.95, 0.86, 0.66) * (spec * 0.48 + glint * 0.16);

            // Écume côtière dentelée fine qui lèche le sable mouillé
            float rad = length(wp);
            float nearMask = 1.0 - smoothstep(32.0, 56.0, rad);
            float waveL1 = sin(shore * 2.1 - uT * 2.2 + sin(wp.y * 0.58) * 1.9) * 0.5 + 0.5;
            float waveL2 = sin(shore * 3.1 - uT * 1.7 + cos(wp.y * 0.82) * 1.4) * 0.5 + 0.5;
            float foamMask = smoothstep(-0.2, 0.65, shore) * (1.0 - smoothstep(1.0, 3.2, shore)) * nearMask;
            float foam = foamMask * smoothstep(0.46, 0.88, max(waveL1, waveL2 * 0.85));
            float surfEdge = (1.0 - smoothstep(-0.1, 0.85, shore)) * smoothstep(-0.65, 0.15, shore) * nearMask;
            col = mix(col, vec3(0.92, 0.95, 0.96), clamp(foam * 0.52 + surfEdge * 0.40, 0.0, 0.68));

            // Brume atmosphérique dorée au large -> fondu imperceptible dans le panorama à l'horizon
            float mistF = smoothstep(42.0, 108.0, rad);
            col = mix(col, vec3(0.68, 0.66, 0.56), mistF * 0.55);
            float panoF = 0.0;
            vec3 pc = qgFondOc(vW, panoF);
            if (uOn > 0.5 && panoF > 0.001) {
              col = mix(col, pc, panoF);
            }
            float edgeA = smoothstep(-0.85, 1.35, shore);
            float farA = 1.0 - smoothstep(95.0, 138.0, rad);
            gl_FragColor = vec4(col, clamp(edgeA * farA * 0.96, 0.0, 0.96));
          }`,
        transparent: true, depthWrite: false
      });
      const ocean = new THREE.Mesh(new THREE.PlaneGeometry(220, 300, 56, 72), ocMat);
      ocean.rotation.x = -Math.PI / 2; ocean.position.set(118, 0.08, 0); ocean.raycast = () => {}; T3.view.add(ocean);
      if (g) {
        // Faisceau lumineux tournant du phare du port
        const lBeam = new THREE.Mesh(new THREE.ConeGeometry(2.0, 16, 12, 1, true), faisceau('#ffe89c', 0.22));
        lBeam.rotation.z = Math.PI / 2; lBeam.position.set(8, 0, 0);
        const lPiv = new THREE.Group(); lPiv.position.set(-4.7, 5.8, 3.2); lPiv.userData.keep = 1; lPiv.add(lBeam); g.add(lPiv);
        // Ondes d'écume autour du galion
        const rip = [0, 1, 2].map(() => {
          const r = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.28, 40), new THREE.MeshBasicMaterial({ color: '#e6f9ff', transparent: true, opacity: 0, depthWrite: false }));
          r.rotation.x = -Math.PI / 2; r.raycast = () => {}; r.userData.keep = 1; g.add(r); return r;
        });
        HUB.an.push(t => {
          lPiv.rotation.y = t * 0.7;
          rip.forEach((r, i) => {
            const p = (t * 0.34 + i / 3) % 1;
            r.position.set(2.6 + (i - 1) * 1.4, 0.14, -0.4 + (i === 1 ? 2.5 : -2.0));
            r.scale.setScalar(0.8 + p * 4.2); r.material.opacity = 0.45 * (1 - p);
          });
        });
      }
      HUB.an.push(t => {
        ocMat.uniforms.uT.value = t;
        if (RAC && ocMat.uniforms.uOn) {
          ocMat.uniforms.uOn.value = RAC.uOn.value;
          ocMat.uniforms.uRot.value = RAC.uRot.value;
          if (RAC.uPm.value && ocMat.uniforms.uPm.value !== RAC.uPm.value) {
            ocMat.uniforms.uPm.value = RAC.uPm.value;
            ocMat.uniforms.uPT.value.copy(RAC.uPT.value);
            ocMat.uniforms.uPN.value.copy(RAC.uPN.value);
            ocMat.uniforms.uPR.value = RAC.uPR.value;
            ocMat.uniforms.uPY.value = RAC.uPY.value;
            ocMat.uniforms.uPH.value = RAC.uPH.value;
          }
        }
      });
    }

    /* --- 6. TEMPLE DANS LE VILLAGE -> Épreuves légendaires (Ouest) --- */
    if (visibles.has('tri')) {
      const g = grp(-24.0, 2.8, 'tri', 0.55), mb = ST('#cfc6d8'), gd = SM('#eab84a', { metalness: 0.65, roughness: 0.28 });
      // Escalier + plateforme sacrée
      cyl(g, mb, 3.8, 4.2, 0.5, 0, 0.25, 0, 20);
      cyl(g, mb, 3.1, 3.4, 0.5, 0, 0.75, 0, 20);
      // 6 colonnes antiques + couronne dorée
      for (let i = 0; i < 6; i++) {
        const a = i * (Math.PI / 3);
        cyl(g, mb, 0.26, 0.3, 4.2, Math.cos(a) * 2.55, 3.1, Math.sin(a) * 2.55, 10);
      }
      const roofRing = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.28, 10, 24), gd);
      roofRing.rotation.x = Math.PI / 2; roofRing.position.y = 5.25; g.add(roofRing);
      // Cristal légendaire + faisceau céleste
      const cry = new THREE.Mesh(new THREE.OctahedronGeometry(0.92), SM('#d8b4fe', { emissive: '#8b46ff', emissiveIntensity: 1.3, roughness: 0.08, metalness: 0.2, flatShading: true }));
      cry.position.y = 3.6; g.add(cry);
      glo(g, '#c084fc', 5.2, 0, 3.6, 0, 0.55);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, 12, 16, 1, true), faisceau('#d8b4fe', 0.14));
      beam.position.y = 9.5; beam.userData.keep = 1; g.add(beam);
      HUB.an.push(t => { cry.rotation.y = t * 0.9; cry.position.y = 3.6 + Math.sin(t * 1.5) * 0.22; beam.material.opacity = 0.11 + Math.sin(t * 2.2) * 0.05 });
    }

    /* --- 7. GRAND MONUMENT OÙ VIVENT LES DRAGONS -> Sanctuaire (Mes dragons + Atelier + Quêtes) --- */
    {
      const g = grp(-0.5, 11.8, 'sanctuaire', 0), st = ST('#9e9584'), gd = SM('#d9a74a', { metalness: 0.55, roughness: 0.35 });
      // Grand podium circulaire monumental + colonnade en demi-cercle derrière les dragons
      cyl(g, st, 6.0, 6.6, 0.65, 0, 0.32, 0, 28);
      cyl(g, ST('#b7ad9a'), 5.1, 5.4, 0.25, 0, 0.72, 0, 28);
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * 0.18 + i * (Math.PI * 0.16);
        const px = Math.cos(a) * 5.0, pz = -Math.sin(a) * 5.0;
        cyl(g, st, 0.3, 0.4, 4.4, px, 2.8, pz, 10);
        if (i === 0 || i === 4) fire(g, px, 5.2, pz, 0.9);
      }
      const arc = new THREE.Mesh(new THREE.TorusGeometry(5.0, 0.28, 10, 28, Math.PI * 0.68), gd);
      arc.rotation.x = -Math.PI / 2; arc.rotation.z = Math.PI * 0.16; arc.position.y = 5.0; g.add(arc);
      glo(g, '#ffd166', 4.8, 0, 3.0, -1.2, 0.24);

      // Tes 3 dragons de l'équipe vivent ici !
      const spots = [[0, 0.85, 0.3, 0.0, 1.2], [-3.0, 0.85, -0.7, 0.45, 0.94], [3.0, 0.85, -0.7, -0.45, 0.94]];
      [...new Set([SV.dragonQG,...(SV.team || [])])].filter(id => SV.owned[id]).slice(0, 3).forEach((id, i) => {
        const c = byId(id), m = buildModel(c.look, 0, spots[i][4]);
        m.base.visible = false;
        m.outer.position.set(-0.5 + spots[i][0], spots[i][1], 11.8 + spots[i][2]);
        m.outer.rotation.y = spots[i][3];
        m.outer.userData.go = 'sanctuaire';
        m.home = m.outer.position.clone();
        m.ry = spots[i][3];
        T3.view.add(m.outer);
        HUB.ms.push(m);
        HUB.us.push({ m, team: 0, dead: false, tpl: c, eff: [], sh: 0, en: 0 });
      });
    }

    /* --- 8. HALLE DE GUILDE -> Guilde & Raid Coop (Sud-Ouest) --- */
    if (visibles.has('guilde')) {
      const g = grp(-18.5, 13.8, 'guilde', 0.65 + Math.PI), st = ST('#8a8278'), wallM = SM('#e4dac4', { roughness: 0.88 }), roofM = SM('#1d4482', { roughness: 0.66 }), gd = SM('#f2c44d', { metalness: 0.68, roughness: 0.28 });
      // Soubassement en pierre + corps à colombages médiévaux
      box(g, st, 5.8, 0.85, 4.5, 0, 0.42, 0);
      box(g, wallM, 5.3, 3.0, 4.0, 0, 2.25, 0);
      // Poutres de colombages sur la façade & les côtés
      [-2.5, -1.2, 1.2, 2.5].forEach(x => box(g, WD, 0.2, 3.1, 4.14, x, 2.25, 0));
      box(g, WD, 5.5, 0.22, 4.16, 0, 3.68, 0);
      box(g, WD, 5.5, 0.18, 4.16, 0, 1.1, 0);
      // Double porte en chêne + porche + fenêtres chaudes lumineuses
      box(g, WD, 1.5, 2.1, 0.35, 0, 1.65, 2.02);
      box(g, gd, 1.75, 0.22, 0.55, 0, 2.75, 2.08);
      const warmM = new THREE.MeshBasicMaterial({ toneMapped: false, color: '#ffdf88' });
      [[-1.85, 2.35], [1.85, 2.35]].forEach(([x, y]) => {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.12), warmM); w.position.set(x, y, 2.04); g.add(w);
      });
      // Toit à deux pentes pentu avec faîtage doré
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.45, 3.2, 4), roofM);
      roof.rotation.y = Math.PI / 4; roof.position.set(0, 5.3, 0); roof.castShadow = true; g.add(roof);
      box(g, gd, 0.32, 0.55, 0.32, 0, 7.0, 0);
      // Blason doré géant + 2 bannières bleues/or flottantes
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.48, 0.28, 6), gd);
      shield.rotation.x = Math.PI / 2; shield.position.set(0, 3.25, 2.12); g.add(shield);
      [-2.35, 2.35].forEach(x => {
        cyl(g, WD, 0.08, 0.1, 4.9, x, 2.45, 2.45, 8);
        cyl(g, gd, 0.14, 0.04, 0.35, x, 5.0, 2.45, 8);
        const bn = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 2.3), SM('#2868db', { side: THREE.DoubleSide, roughness: 0.78 }));
        bn.position.set(x, 3.45, 2.48); g.add(bn);
        HUB.an.push(t => { bn.rotation.y = Math.sin(t * 1.4 + x) * 0.16 });
      });
      fire(g, 0, 1.15, 3.2, 0.95);
      // Cheminée de pierre qui fume
      box(g, ST('#5e564f'), 0.78, 2.1, 0.78, 1.45, 5.5, -0.6);
      g.updateMatrixWorld(true);
      const ch = g.localToWorld(V3(1.45, 6.6, -0.6)), puffs = [];
      for (let i = 0; i < 7; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT(), color: '#ece6dc', transparent: true, opacity: 0, depthWrite: false }));
        s.raycast = () => {}; T3.view.add(s); puffs.push(s);
      }
      HUB.an.push(t => puffs.forEach((s, i) => {
        const p = (t * 0.28 + i / puffs.length) % 1;
        s.position.set(ch.x + p * 1.1 + Math.sin(t * 0.9 + i) * 0.15, ch.y + p * 3.6, ch.z - p * 0.5);
        s.scale.setScalar(0.7 + p * 2.2);
        s.material.opacity = 0.5 * Math.min(1, p * 6) * (1 - p);
      }));
    }

    /* --- 9. COLISÉE -> Arène en ligne (Sud-Est) --- */
    if (visibles.has('pvp')) {
      const g = grp(13.8, 16.5, 'pvp', -0.7), st = ST('#9e9484'), stD = ST('#756d62'), gd = SM('#eab84a', { metalness: 0.68, roughness: 0.28 });
      g.scale.setScalar(0.90);
      // Socle sablonneux + gradins + colonnade extérieure façon Colisée
      cyl(g, SM('#c8a878', { roughness: 0.92 }), 3.7, 3.9, 0.35, 0, 0.18, 0, 24);
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.85, 2.25, 24, 1, true), st);
      wall.position.y = 1.25; wall.castShadow = true; wall.receiveShadow = true; g.add(wall);
      const topRim = new THREE.Mesh(new THREE.TorusGeometry(3.62, 0.26, 8, 24), stD);
      topRim.rotation.x = Math.PI / 2; topRim.position.y = 2.4; g.add(topRim);
      // 12 piliers de colonnade autour du Colisée
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        cyl(g, st, 0.22, 0.25, 2.45, Math.cos(a) * 3.78, 1.35, Math.sin(a) * 3.78, 8);
      }
      // Cercle runique doré au centre de la piste + 2 épées géantes croisées à l'entrée
      const rune = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.65, 32), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.75, side: THREE.DoubleSide, toneMapped: false }));
      rune.rotation.x = -Math.PI / 2; rune.position.y = 0.38; g.add(rune);
      [-1, 1].forEach(s => {
        box(g, SM('#dce4f0', { metalness: 0.85, roughness: 0.2 }), 0.22, 2.4, 0.08, s * 0.35, 3.4, 3.85, 0, 0, s * 0.55);
      });
      // 4 bannières d'arène (bleu vs rouge)
      [[-2.1, -1.4, '#3f7fe0'], [-2.1, 1.4, '#3f7fe0'], [2.1, -1.4, '#e0483f'], [2.1, 1.4, '#e0483f']].forEach(([x, z, col]) => {
        cyl(g, WD, 0.07, 0.09, 4.9, x, 2.45, z, 8);
        cyl(g, gd, 0.12, 0.04, 0.32, x, 5.0, z, 8);
        const b = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 2.15), SM(col, { side: THREE.DoubleSide, roughness: 0.82 }));
        b.position.set(x, 3.5, z + 0.03); g.add(b);
        HUB.an.push(t => { b.rotation.y = Math.sin(t * 1.3 + x + z) * 0.16 });
      });
      fire(g, 0, 1.15, 0, 1.15);
    }

    /* --- 10. CRATÈRE DES TITANS (si module Titans présent) --- */
    if (visibles.has('tit')) {
      const g = grp(-16.5, -26.0, 'tit', 0.35), rkM = ST('#34282b'), dkM = ST('#22181c'), irM = SM('#3a3236', { metalness: 0.72, roughness: 0.36 });
      // Couronne volcanique escarpée + 6 pics d'obsidienne inclinés vers le centre
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.92, 9, 18), rkM);
      rim.rotation.x = Math.PI / 2; rim.position.y = 0.58; g.add(rim);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.2, h = 2.6 + (i % 2) * 1.4;
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.68, h, 6), i % 2 ? rkM : dkM);
        sp.position.set(Math.cos(a) * 3.1, h * 0.45, Math.sin(a) * 3.1);
        sp.rotation.set(Math.sin(a) * 0.28, a, -Math.cos(a) * 0.28);
        sp.castShadow = true; g.add(sp);
      }
      // Fosse de magma en fusion à double couche + cœur incandescent flottant
      const lava = new THREE.Mesh(new THREE.CircleGeometry(2.55, 24), new THREE.MeshBasicMaterial({ toneMapped: false, color: '#ff521b' }));
      lava.rotation.x = -Math.PI / 2; lava.position.y = 0.42; g.add(lava);
      const lavaC = new THREE.Mesh(new THREE.CircleGeometry(1.45, 20), new THREE.MeshBasicMaterial({ toneMapped: false, color: '#ffaa28' }));
      lavaC.rotation.x = -Math.PI / 2; lavaC.position.y = 0.46; g.add(lavaC);
      const titanCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72, 0), SM('#ff7a18', { emissive: '#ff4800', emissiveIntensity: 1.6, roughness: 0.2, flatShading: true }));
      titanCore.position.y = 2.4; g.add(titanCore);
      const ringT = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.09, 6, 24), irM);
      ringT.position.y = 2.4; g.add(ringT);
      const gl = glo(g, '#ff5a1f', 5.6, 0, 2.4, 0, 0.62);
      HUB.an.push(t => {
        gl.scale.setScalar(5.0 + Math.sin(t * 2.5) * 0.6);
        titanCore.rotation.y = t * 0.9; titanCore.position.y = 2.4 + Math.sin(t * 1.8) * 0.25;
        ringT.rotation.x = t * 0.7; ringT.rotation.y = t * 0.5;
      });
    }

    /* Enregistre les positions 3D pour les étiquettes flottantes */
    // Au premier retour du chapitre, ouvrir le cadre sur la tour du clan, puis rendre la main.
    HUB.retour=null;
    if(SV.sermentQG&&SV.sermentQG<=clans){
      const k=SV.sermentQG-1,point=k===4?[-.5,11.8]:tours[k];
      if(anime&&point&&SV.cine!==false)HUB.retour={x:point[0],z:point[1],debut:performance.now()};
      delete SV.sermentQG;_('save')();
    }
    prepareVols(HUB);
    HUB.lm = lieux().filter(L => visibles.has(L.id)).map(L => V3(L.pos[0], L.pos[1], L.pos[2]));
    /* lot qg 19/12 : modèles des monuments déjà en mémoire (retour d'un combat) : on les pose tout de suite, avant la première
       image. Avant, ils n'arrivaient qu'après (setTimeout de grp) : les formes provisoires étaient dessinées pour rien. */
    T3.view.children.slice().forEach(g => { const go = g.userData && g.userData.qgLieu; if (go && UHQ_CACHE[go]) mountUHQ(g, go); });
  }

  /* ---------- boucle frame : caméra panoramique + projection étiquettes sur TOUS écrans ---------- */
  function frame(t, dt) {
    const HUB = _('HUB'), T3 = _('T3'), VW = _('VW');
    if (!HUB.live) return;
    _('stepFx')(t, dt);
    const c = T3.camera;
    if (HUB.vol) HUB.vol(dt);
    if(T3.dl?.userData.qg && T3.lb){
      const nuit=(1-Math.cos(t*Math.PI/180))*.5;
      T3.dl.intensity=T3.lb.d*(1.54-1.10*nuit);
      T3.hemi.intensity=T3.lb.h*(1.36-.54*nuit);
      T3.dl.color.setRGB(1-.64*nuit,.78-.28*nuit,.46+.46*nuit);
    }
    HUB.ms.forEach((m, i) => _('idleAnim')(m, t + i * 1.7, m.qgVol ? null : c.position));
    if (window.DragonsAAA3D) try { DragonsAAA3D.step(t, dt); } catch (e) {}
    HUB.an.forEach(f => f(t, dt));
    if (HUB.fire) { T3.fl.color.set('#ff8a3a'); T3.fl.position.copy(HUB.fire); T3.fl.intensity = 1.6 + Math.sin(t * 18) * 0.25 }
    if (t > HUB.nr && HUB.us.length) {
      HUB.nr = t + 11 + Math.random() * 8;
      const resting = HUB.us.filter(u => !u.m.qgVol);
      if(resting.length) _('roar')(resting[Math.random() * resting.length | 0]);
    }
    if (!VW.drag) { VW.a += VW.dir * dt * 0.000035; if (Math.abs(VW.a) > 0.38) VW.dir = -Math.sign(VW.a) }
    // écran bas (téléphone couché) : caméra plus haute, le village s'étale en hauteur et laisse la place aux étiquettes
    const bas = _('ZH') <= 480, qc = qgc(HUB.w, HUB.h), rr = HUB.r;
    c.position.set(Math.sin(VW.a) * rr, qc.y + Math.sin(t * 0.22) * 0.3, Math.cos(VW.a) * rr + 4.5);
    const cibleX=qc.dx*Math.cos(VW.a),cibleZ=qc.vise[1]-qc.dx*Math.sin(VW.a);
    if(HUB.retour){
      const {x,z,debut}=HUB.retour,u=Math.min(1,(performance.now()-debut)/3200),k=VW.drag?0:1-u*u*(3-2*u);
      c.position.x+=(x*.59-c.position.x)*k;
      c.position.y+=(15-c.position.y)*k;
      c.position.z+=(z+22-c.position.z)*k;
      c.lookAt(cibleX*(1-k)+x*k,qc.vise[0]*(1-k)+3.6*k,cibleZ*(1-k)+z*k);
      if(!k)HUB.retour=null;
    }else c.lookAt(cibleX,qc.vise[0],cibleZ);
    _('draw')(c);

    if (++HUB.cutN > 90) { HUB.cutN = 0; coupeForet() }
    placer(c);
  }

  /* ---------- étiquettes : projection + écartement (aucun chevauchement, jamais sous les barres) ---------- */
  function placer(c) {
    const HUB = _('HUB'), els = HUB.els, w = _('ZW'), h = _('ZH'), v = HUB.v || (HUB.v = new THREE.Vector3());
    const key = w + 'x' + h;
    /* v251 : les jauges d'énergie et le menu de gauche sont posés par d'autres fichiers, après le premier placement.
       Avant, la liste des zones à éviter n'était faite qu'une fois : les étiquettes restaient dessous. On la refait
       toutes les 30 images (deux fois par seconde). */
    const neuf = HUB.lay !== els || HUB.layK !== key;
    if (neuf || ((HUB.obsN = (HUB.obsN | 0) + 1) % 30) === 0) {
      HUB.lay = els; HUB.layK = key; if (neuf) HUB.snap = true;
      HUB.sz = els.map(e => [e.offsetWidth, e.offsetHeight]);
      const tp = document.querySelector('.qg-top'), eq = document.getElementById('en2Qg'), dk = document.getElementById('onb-qg-dock'), co = document.querySelector('.qg-corner'), hi = document.querySelector('.qg-hint');
      HUB.top = 8 + (tp ? tp.offsetHeight : 34) + 6;
      HUB.obs = [];
      if (eq && eq.offsetWidth) { const r = eq.getBoundingClientRect(); HUB.obs.push(document.documentElement.classList.contains('rot') ? [r.top - 6, innerWidth - r.right - 6, r.height + 12, r.width + 12] : [r.left - 6, r.top - 6, r.width + 12, r.height + 12]); }
      if (dk && dk.offsetWidth) { const r = dk.getBoundingClientRect(); HUB.obs.push(document.documentElement.classList.contains('rot') ? [r.top - 6, innerWidth - r.right - 6, r.height + 12, r.width + 12] : [r.left - 6, r.top - 6, r.width + 12, r.height + 12]); }
      if (co) HUB.obs.push([w - 16 - co.offsetWidth, h - 16 - co.offsetHeight, co.offsetWidth + 16, co.offsetHeight + 16]);
      if (hi && hi.offsetWidth) HUB.obs.push([4, h - 16 - hi.offsetHeight, hi.offsetWidth + 14, hi.offsetHeight + 16]);
    }
    const G = 6, it = [], ob = HUB.obs.slice();
    if (HUB.us.length) {
      const p1 = v.set(-4.2, 0.9, 11.4).project(c), x1 = (p1.x + 1) / 2 * w, y1 = (1 - p1.y) / 2 * h;
      const p2 = v.set(3.2, 4.4, 11.4).project(c), x2 = (p2.x + 1) / 2 * w, y2 = (1 - p2.y) / 2 * h;
      ob.push([Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)]);
    }
    els.forEach((el, i) => {
      const L = HUB.lm[i]; if (!L || el.classList.contains('qg-secondary') || el.style.display === 'none') return;   // lieu fermé (debloc.js) : ni place ni collision
      v.copy(L).project(c);
      const on = v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.06 && Math.abs(v.y) < 1.06;
      el.style.opacity = on ? '1' : '0';
      el.style.pointerEvents = on ? 'auto' : 'none';
      if (!on) return;
      const [ew, eh] = HUB.sz[i] || [100, 44];
      it.push({ el, w: ew, h: eh, x: (v.x + 1) / 2 * w - ew / 2, y: (1 - v.y) / 2 * h - eh - 4 });
    });
    const cl = a => { a.x = Math.max(6, Math.min(w - 6 - a.w, a.x)); a.y = Math.max(HUB.top, Math.min(h - 6 - a.h, a.y)) };
    it.forEach(cl);
    for (let k = 0; k < 14; k++) {
      let mv = false;
      for (let i = 0; i < it.length; i++) {
        const a = it[i];
        for (let j = i + 1; j < it.length; j++) {
          const b = it[j];
          const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + G, oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + G;
          if (ox <= 0 || oy <= 0) continue;
          mv = true;
          if (oy * 1.5 < ox) { const d = oy / 2 + 0.5, s = a.y + a.h / 2 <= b.y + b.h / 2 ? 1 : -1; a.y -= d * s; b.y += d * s }
          else { const d = ox / 2 + 0.5, s = a.x + a.w / 2 <= b.x + b.w / 2 ? 1 : -1; a.x -= d * s; b.x += d * s }
          cl(a); cl(b);
        }
        ob.forEach(([x0, y0, ow, oh]) => {
          const ox = Math.min(a.x + a.w, x0 + ow) - Math.max(a.x, x0), oy = Math.min(a.y + a.h, y0 + oh) - Math.max(a.y, y0);
          if (ox <= 0 || oy <= 0) return;
          mv = true;
          /* v251 : on sort de la zone par le chemin le plus court qui reste dans l'écran. Avant : toujours vers le haut,
             donc l'étiquette restait coincée sous les jauges ou sous le menu (Campagne et Donjon intouchables sur téléphone). */
          let bd = 1e9, bx = 0, by = 0, d;
          if (y0 - a.h - 1 >= HUB.top && (d = a.y + a.h - y0 + 1) < bd) { bd = d; bx = 0; by = -1 }
          if (y0 + oh + 1 + a.h <= h - 6 && (d = y0 + oh + 1 - a.y) < bd) { bd = d; bx = 0; by = 1 }
          if (x0 - a.w - 1 >= 6 && (d = a.x + a.w - x0 + 1) < bd) { bd = d; bx = -1; by = 0 }
          if (x0 + ow + 1 + a.w <= w - 6 && (d = x0 + ow + 1 - a.x) < bd) { bd = d; bx = 1; by = 0 }
          if (bd < 1e9) { a.x += bd * bx; a.y += bd * by }
          cl(a);
        });
      }
      if (!mv) break;
    }
    const k = HUB.snap ? 1 : 0.3; HUB.snap = false;
    it.forEach(a => {
      const el = a.el;
      el._x = el._x == null || k === 1 ? a.x : el._x + (a.x - el._x) * k;
      el._y = el._y == null || k === 1 ? a.y : el._y + (a.y - el._y) * k;
      const transform = `translate(${el._x.toFixed(1)}px,${el._y.toFixed(1)}px)`;
      if (el._qgTransform !== transform) el.style.transform = el._qgTransform = transform;
    });
  }

  /* ---------- forêt et rochers du décor : cachés à l'accueil, les bosquets de bois() les remplacent ---------- */
  function coupeForet() {
    const E = _('T3').env; if (!E) return;
    E.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry || !o.geometry.index || !o.material || !o.material.color) return;
      const hx = o.material.color.getHexString();
      // feuillages (ombre découpée), troncs, rochers : remplacés par bois()
      if (o.customDepthMaterial || hx === '4a3524' || hx === '110904' || hx === '77756a' || hx === '2f2d24') o.visible = false;
    });
  }

  /* faisceau de lumière aux bords et aux extrémités fondus (au lieu d'une bande pâle à bords nets) ; .opacity reste réglable */
  function faisceau(hex, o) {
    const c = new THREE.Color(hex), u = { uC: { value: new THREE.Vector3(c.r, c.g, c.b) }, uO: { value: o } };
    if (c.convertLinearToSRGB) { c.convertLinearToSRGB(); u.uC.value.set(c.r, c.g, c.b) }
    const m = new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: 'varying vec3 vN,vV;varying float vY;void main(){vY=uv.y;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform vec3 uC;uniform float uO;varying vec3 vN,vV;varying float vY;void main(){float e=abs(dot(normalize(vN),normalize(vV)));e=e*e;gl_FragColor=vec4(uC,uO*1.5*e*smoothstep(0.,.25,vY)*smoothstep(1.,.35,vY));}',
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false
    });
    Object.defineProperty(m, 'opacity', { get: () => u.uO.value, set: v => { u.uO.value = v } });
    return m;
  }

  /* ---------- raccord du village avec le fond peint ----------
     1) collines lointaines : relief lissé (plus de dents de scie) et abaissé au-delà de ~45 m, teinte accordée au tableau ;
        les rochers / arbres posés dessus descendent avec lui.
     2) fondu : au loin, le sol, les rochers et les arbres prennent peu à peu la couleur EXACTE du tableau situé derrière eux
        (on suit le regard jusqu'au cylindre du fond peint), comme une transparence, sans tri ni passe en plus.
     3) rayons de lumière du décor retirés (bandes pâles) ; feuillages un peu adoucis à distance (texture lue plus floue).
     Tout se fait sur le décor du QG (T3.env), une seule fois par décor construit. */
  let RAC = null;
  // qgFond ANTI-RAYURES : ne clamp JAMAIS le bas du panorama sur 1 ligne de pixels (v=0.002) !
  // Tant que le rayon tape sous la ligne d'horizon du cylindre (vRaw < 0), la vraie prairie 3D dorée reste visible
  // et ne se fond dans le tableau peint QU'À l'approche réelle des collines (filtre doux anti-bandes verticales).
  const RAC_F = '\nuniform sampler2D uPm;uniform vec3 uPT;uniform vec2 uPN;uniform vec4 uPF;uniform float uPR,uPY,uPH,uRot,uOn;varying vec3 vQgW;\n' +
    'vec3 qgFond(vec3 w,out float f){float cs=cos(uRot),sn=sin(uRot);' +
    'vec3 p=vec3(w.x*cs-w.z*sn,w.y,w.x*sn+w.z*cs),c=vec3(cameraPosition.x*cs-cameraPosition.z*sn,cameraPosition.y,cameraPosition.x*sn+cameraPosition.z*cs);' +
    'vec3 d=p-c;float a=max(dot(d.xz,d.xz),1e-4),b=dot(c.xz,d.xz),k=dot(c.xz,c.xz)-uPR*uPR;float t=(-b+sqrt(max(0.,b*b-a*k)))/a;' +
    'vec3 q=c+d*t;float vRaw=(q.y-uPY)/uPH;' +
    'float nz=sin(p.x*0.07+p.z*0.06)*5.5+cos(p.x*0.13-p.z*0.11)*3.0+sin((p.x+p.z)*0.21)*1.4;' +
    'float r=length(p.xz)+nz;' +
    'float tt0=clamp((r-uPF.x)/(uPF.y-uPF.x),0.,1.);' +
    'float fR=tt0*tt0*tt0*(tt0*(tt0*6.-15.)+10.);' +
    'float fH=max(smoothstep(-0.07,0.045,vRaw),smoothstep(74.0,132.0,r));' +
    'f=clamp(fR*mix(0.0,1.0,fH)+smoothstep(uPF.z,uPF.w,p.y)*smoothstep(uPF.x-16.,uPF.x+8.,r)*.45,0.,1.);' +
    'if(f<=0.)return vec3(0.);' +
    'float u=fract(atan(q.x,q.z)/6.2831853),v=clamp(vRaw,.032,.6);' +
    'vec3 s0=texture2D(uPm,vec2(abs(fract(u*uPN.x+uPN.y)*2.-1.),v)).rgb;' +
    'if(vRaw<0.07){vec3 s1=texture2D(uPm,vec2(abs(fract((u-0.018)*uPN.x+uPN.y)*2.-1.),0.045)).rgb;vec3 s2=texture2D(uPm,vec2(abs(fract((u+0.018)*uPN.x+uPN.y)*2.-1.),0.045)).rgb;s0=mix((s0+s1+s2)/3.0,s0,smoothstep(-0.02,0.07,vRaw));}' +
    'return s0*uPT;}\n';
  // Fusion 360° par pixel du sol (ter) : prairie émeraude riche et veloutée -> pâturages dorés -> collines du panorama (zéro bande verticale !)
  const TER_BLEND = `
    #include <map_fragment>
    {
      vec2 _wp = vQgW.xz;
      float _rad = length(_wp);
      // Multi-octaves organiques (macro prairie + micro grain d'herbe au premier plan)
      float _n1 = sin(_wp.x * 0.13 + _wp.y * 0.10) * 0.5 + 0.5;
      float _n2 = cos(_wp.x * 0.27 - _wp.y * 0.21 + _n1 * 2.2) * 0.5 + 0.5;
      float _n3 = sin((_wp.x * 0.65 + _wp.y * 0.53) + _n2 * 1.8) * 0.5 + 0.5;
      float _micro = sin(_wp.x * 2.4 + _wp.y * 1.9 + _n3 * 2.6) * 0.5 + 0.5;
      float _micro2 = cos(_wp.x * 4.8 - _wp.y * 3.9 + _micro * 1.9) * 0.5 + 0.5;
      float _fbm = _n1 * 0.50 + _n2 * 0.32 + _n3 * 0.18;
      float _farT = smoothstep(22.0, 58.0, _rad);

      // Palette prairie AAA riche (vert émeraude profond <-> vert printanier <-> herbe dorée des collines)
      vec3 _gDeep = vec3(0.052, 0.145, 0.028);
      vec3 _gLush = vec3(0.095, 0.195, 0.036);
      vec3 _gSun  = vec3(0.155, 0.215, 0.048);
      vec3 _gGold = vec3(0.265, 0.215, 0.072);
      vec3 _gFar  = vec3(0.315, 0.235, 0.084);

      vec3 _meadow = mix(_gDeep, _gLush, smoothstep(0.18, 0.72, _fbm));
      _meadow = mix(_meadow, _gSun, smoothstep(0.55, 0.92, _fbm) * 0.65);
      // Grain organique d'herbe fine au premier plan qui s'adoucit naturellement vers l'horizon
      float _texLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      float _detail = mix(0.84 + (_micro * 0.55 + _micro2 * 0.45) * 0.26 + (_texLum - 0.5) * 0.22, 0.94 + _fbm * 0.12, _farT);
      _meadow *= clamp(_detail, 0.72, 1.24);

      // Transition ultra-progressive prairie verte -> herbes dorées des collines (accordée exactement au panorama peint !)
      float _rMod = _rad + (_fbm - 0.5) * 14.0;
      float _goldK = smoothstep(46.0, 88.0, _rMod);
      float _farK  = smoothstep(66.0, 104.0, _rMod);
      vec3 _baseCol = mix(_meadow, _gGold, _goldK * 0.82);
      _baseCol = mix(_baseCol, _gFar, _farK * 0.78);

      // Côte & plage par pixel (exactement synchronisée avec coastX et ocMat : zéro dentelure, zéro flash spéculaire !)
      float _dj = exp(-((_wp.y + 18.5) * (_wp.y + 18.5)) / 78.0) * 5.6;
      float _cx = 25.0 + sin(_wp.y * 0.13) * 2.8 + cos(_wp.y * 0.06) * 1.4 + _dj;
      float _cNz = sin(_wp.y * 0.37 + _wp.x * 0.23) * 0.85 + cos(_wp.y * 0.81 - _wp.x * 0.51) * 0.42;
      float _sh = _wp.x - _cx + _cNz * 0.65;
      float _dune = smoothstep(-5.8, -1.2, _sh);
      float _wet  = smoothstep(-0.75, 0.75, _sh) * (1.0 - smoothstep(1.1, 4.0, _sh));
      float _bed  = smoothstep(0.65, 5.2, _sh);
      float _sandMicro = 0.91 + 0.18 * (_micro * 0.6 + _micro2 * 0.4);
      vec3 _cDry = vec3(0.36, 0.28, 0.15) * _sandMicro;
      vec3 _cWet = vec3(0.18, 0.13, 0.075);
      vec3 _cBed = vec3(0.06, 0.18, 0.21);
      _baseCol = mix(_baseCol, _cDry, _dune * 0.95);
      _baseCol = mix(_baseCol, _cWet, _wet * 0.52);
      _baseCol = mix(_baseCol, _cBed, _bed * 0.92);

      // Contact AO subtil au cœur du village
      float _vilAo = mix(0.90, 1.0, smoothstep(5.0, 18.0, _rad));
      diffuseColor.rgb = _baseCol * _vilAo * mix(vec3(0.50, 0.56, 0.46), vec3(1.0), vColor.r);   // vColor.r : sous-bois, 1 = plein soleil
    }`;
  function racMat(m, leaf, isTer) {
    if (!m || m.userData.qgRac || !m.isMeshStandardMaterial) return;
    m.userData.qgRac = 1;
    const prev = m.onBeforeCompile, pk = m.customProgramCacheKey, dflt = prev === THREE.Material.prototype.onBeforeCompile;
    const key = (dflt ? '' : (pk ? pk.call(m) : 'p')) + '|qgrac' + (leaf ? 'L' : '') + (isTer ? 'T3' : '');
    m.onBeforeCompile = function (s, r) {
      if (!dflt) prev.call(this, s, r);
      Object.assign(s.uniforms, RAC);
      s.vertexShader = 'varying vec3 vQgW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvQgW=(modelMatrix*vec4(transformed,1.0)).xyz;');
      let fs = s.fragmentShader.replace('void main() {', RAC_F + 'void main() {');
      if (isTer) {
        fs = fs.replace('#include <map_fragment>', TER_BLEND)
          .replace('#include <color_fragment>', '/* per-pixel terrain color active */')
          .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
            {
              float _djR = exp(-((vQgW.z + 18.5) * (vQgW.z + 18.5)) / 78.0) * 5.6;
              float _cxR = 25.0 + sin(vQgW.z * 0.13) * 2.8 + cos(vQgW.z * 0.06) * 1.4 + _djR;
              float _shR = vQgW.x - _cxR;
              float _wetR = smoothstep(-0.7, 0.8, _shR) * (1.0 - smoothstep(1.2, 3.8, _shR));
              roughnessFactor = mix(max(roughnessFactor, 0.90), 0.66, _wetR * 0.70);
            }`);
      } else if (leaf) {
        fs = fs.replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replace('texture2D( map, vUv )', 'texture2D( map, vUv, clamp((length(vQgW-cameraPosition)-28.)/30.,0.,1.)*1.3*uOn )'));
      }
      fs = fs.replace('#include <fog_fragment>', '#include <fog_fragment>\nif(uOn>0.){float qf;vec3 qc=qgFond(vQgW,qf);gl_FragColor.rgb=mix(gl_FragColor.rgb,qc,qf*uOn);}');
      s.fragmentShader = fs;
    };
    m.customProgramCacheKey = () => key;
    m.needsUpdate = true;
  }
  function raccord() {
    const T3 = _('T3'), E = T3.env, HUB = _('HUB'); if (!E || !window.THREE) return;
    if (!RAC) RAC = {
      uPm: { value: null }, uPT: { value: new THREE.Vector3(1, 1, 1) }, uPN: { value: new THREE.Vector2(1, 0) },
      // fondu organique quintique 3D -> 2D : il commence derrière les bosquets et finit dans la pente cachée par la croupe
      uPF: { value: new THREE.Vector4(70, 112, 9, 16) },
      uPR: { value: 178 }, uPY: { value: 0 }, uPH: { value: 1 }, uRot: { value: 0 }, uOn: { value: 0 }
    };
    RAC.uOn.value = 0; RAC.uRot.value = E.rotation.y; RAC.fond = null;
    const smst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) };
    let ter = null;
    E.children.forEach(o => { const p = o.geometry && o.geometry.parameters; if (o.isMesh && p && p.width === 320 && p.widthSegments && o.geometry.attributes.color) ter = o });
    if (ter && !ter.geometry.userData.qgRel) {
      const g = ter.geometry, P = g.attributes.position, Co = g.attributes.color, N = g.parameters.widthSegments + 1, n = N * N;
      g.userData.qgRel = 1;
      const h0 = new Float32Array(n), x0 = P.getX(0), z0 = P.getZ(0), dx = P.getX(1) - x0, dz = P.getZ(N) - z0;
      for (let i = 0; i < n; i++) h0[i] = P.getY(i);
      const dl = new Float32Array(n), om = bois().ombres;
      const csE = Math.cos(E.rotation.y), snE = Math.sin(E.rotation.y);
      for (let i = 0; i < n; i++) {
        const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z), w = smst(13.4, 19, r);
        const wx = x * csE + z * snE, wz = -x * snE + z * csE;
        const h = h0[i] * (1 - w) + solFixe(wx, wz) * w;
        let c = 1;   // lumière au sol : 1 en plein soleil, moins sous les arbres
        if (r > 34 && r < 96) for (const q of om) if (q[3]) { const d = Math.hypot(wx - q[0] - q[3] * 0.3, wz - q[1] + q[3] * 0.34) / (q[2] * 1.7); if (d < 1) c *= 1 - 0.34 * (1 - d * d) }
        c = Math.max(0.25, c); Co.setXYZ(i, c, c, c);
        dl[i] = h0[i] - h; P.setY(i, h);
      }
      P.needsUpdate = Co.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
      // rochers et arbres posés sur ces collines : ils descendent avec le sol
      const bil = (x, z) => {
        const fx = Math.max(0, Math.min(N - 1.001, (x - x0) / dx)), fz = Math.max(0, Math.min(N - 1.001, (z - z0) / dz)), ix = fx | 0, iz = fz | 0, u = fx - ix, v = fz - iz, i = iz * N + ix;
        return (dl[i] * (1 - u) + dl[i + 1] * u) * (1 - v) + (dl[i + N] * (1 - u) + dl[i + N + 1] * u) * v;
      };
      E.children.forEach(o => {
        if (!o.isMesh || o === ter || o.isInstancedMesh || !o.material || !o.material.isMeshStandardMaterial || !o.geometry || o.geometry.parameters) return;
        if (o.position.lengthSq() > 1e-6 || o.geometry.userData.qgRel) return;
        const G = o.geometry, Q = G.attributes.position; let k = 0;
        G.userData.qgRel = 1;
        for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), z = Q.getZ(i); if (x * x + z * z < 178) continue; const d = bil(x, z); if (d) { Q.setY(i, Q.getY(i) - d); k++ } }
        if (k) { Q.needsUpdate = true; G.computeBoundingSphere(); G.computeBoundingBox() }
      });
    }
    // fondu vers le tableau : sol (mode par pixel isTer=true), rochers, troncs, feuillages
    E.children.forEach(o => { if (o === ter || (o.isMesh && !o.isInstancedMesh && o.material && o.geometry && !o.geometry.parameters && o.position.lengthSq() < 1e-6)) racMat(o.material, !!o.customDepthMaterial, o === ter) });
    // rayons de lumière du décor (cônes additifs) : retirés au QG, ils faisaient des bandes pâles devant le tableau,
    // qui a déjà ses propres rayons de soleil peints
    E.children.forEach(o => {
      const p = o.geometry && o.geometry.parameters;
      if (o.isMesh && p && o.geometry.type === 'ConeGeometry' && p.height === 40 && p.openEnded) o.visible = false;
    });
    HUB.an.push(() => {
      if (RAC.fond && RAC.fond.parent === E) return;
      RAC.uOn.value = 0; RAC.fond = null;
      const f = E.children.find(o => o.userData.decor === 1 && o.material && o.material.uniforms && o.material.uniforms.map);
      if (!f) return;
      const U = f.material.uniforms, Pg = f.geometry.parameters;
      RAC.fond = f; RAC.uPm.value = U.map.value; RAC.uPT.value.copy(U.uT.value); RAC.uPN.value.copy(U.uN.value);
      RAC.uPR.value = Pg.radiusTop; RAC.uPH.value = Pg.height; RAC.uPY.value = f.position.y - Pg.height / 2; RAC.uOn.value = 1;
    });
  }

  /* ---------- hauteur du terrain (rayon vers le bas sur le sol du décor, mémorisée) ---------- */
  function solY() {
    const E = _('T3').env, cache = E.userData.qgH || (E.userData.qgH = new Map());
    // le sol = le plus gros maillage opaque du décor
    let best = null, nb = 0;
    E.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.customDepthMaterial && o.geometry && o.geometry.index && !(o.material && o.material.alphaTest) && o.geometry.index.count > nb) { nb = o.geometry.index.count; best = o } });
    const ter = best ? [best] : [];
    const ray = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0), from = new THREE.Vector3();
    E.updateMatrixWorld(true);
    return (x, z) => {
      if (Math.hypot(x, z) < 13.2) return 0;
      const k = (x * 4 | 0) + ',' + (z * 4 | 0);
      if (cache.has(k)) return cache.get(k);
      from.set(x, 60, z); ray.set(from, dn); ray.far = 120;
      const hit = ray.intersectObjects(ter, false)[0];
      const y = hit ? Math.max(0, Math.min(6, hit.point.y)) : 0;
      cache.set(k, y); return y;
    };
  }

  /* ---------- lumière du QG : soleil chaud de fin d'après-midi, ombres sur tout le village ---------- */
  let veille = 0;
  const SOL = [-15, 27, 17];
  function lumiere() {
    const T3 = _('T3'), dl = T3.dl; if (!dl) return;
    const sc = dl.shadow.camera;
    if (!dl.userData.qg) dl.userData.qg = { p: dl.position.clone(), c: [sc.left, sc.right, sc.top, sc.bottom, sc.far], b: [dl.shadow.bias, dl.shadow.normalBias] };
    dl.position.set(SOL[0], SOL[1], SOL[2]);
    Object.assign(sc, { left: -36, right: 36, top: 32, bottom: -32, far: 105 }); sc.updateProjectionMatrix();
    if (dl.shadow.mapSize.width < 2048) {
      dl.shadow.mapSize.set(2048, 2048);
      if (dl.shadow.map) { dl.shadow.map.dispose(); dl.shadow.map = null; }
    }
    dl.shadow.bias = -0.00032;
    dl.shadow.normalBias = 0.036;
    dl.color.set('#ffe5b4');
    dl.intensity = (T3.lb ? T3.lb.d : dl.intensity) * 1.54;
    if (T3.hemi) {
      if (!dl.userData.qgHemi) dl.userData.qgHemi = [T3.hemi.color.getHex(), T3.hemi.groundColor.getHex(), T3.hemi.intensity];
      T3.hemi.color.set('#a8dcff');
      T3.hemi.groundColor.set('#506a38');
      T3.hemi.intensity = (T3.lb ? T3.lb.h : T3.hemi.intensity) * 1.36;
    }
    if (T3.scene) {
      if (!dl.userData.qgFogSaved) { dl.userData.qgFogSaved = true; dl.userData.qgFog = T3.scene.fog; }
      T3.scene.fog = new THREE.FogExp2('#c4a064', 0.0024);
    }
    clearInterval(veille);
    veille = setInterval(() => {
      if (_('HUB').live) return;
      clearInterval(veille); veille = 0;
      if (RAC) { RAC.uOn.value = 0; RAC.fond = null }   // hors du QG : plus de fondu vers le tableau du QG
      const u = dl.userData.qg; if (!u) return; dl.userData.qg = null;
      // v252 : si l'écran suivant a déjà posé sa lumière et son brouillard (buildEnv), on ne lui remet pas ceux d'avant l'accueil
      const qgLum = T3.hemi && T3.hemi.color.getHexString() === 'a8dcff', fg = T3.scene && T3.scene.fog, qgFog = fg && fg.isFogExp2 && Math.abs(fg.density - 0.0024) < 1e-6;
      if (dl.userData.qgHemi && T3.hemi) { if (qgLum) { T3.hemi.color.setHex(dl.userData.qgHemi[0]); T3.hemi.groundColor.setHex(dl.userData.qgHemi[1]); T3.hemi.intensity = dl.userData.qgHemi[2]; } dl.userData.qgHemi = null; }
      if (dl.userData.qgFogSaved && T3.scene) { if (qgFog) T3.scene.fog = dl.userData.qgFog; dl.userData.qgFogSaved = false; }
      if (dl.position.x === SOL[0] && dl.position.y === SOL[1] && dl.position.z === SOL[2]) dl.position.copy(u.p);
      // v252 : la caméra d'ombre de l'accueil (72 m de large) restait en combat : ombres 2,4 fois moins nettes que prévu
      if (sc.left === -36 && sc.top === 32) { [sc.left, sc.right, sc.top, sc.bottom, sc.far] = u.c; sc.updateProjectionMatrix() }
      if (u.b) { dl.shadow.bias = u.b[0]; dl.shadow.normalBias = u.b[1] }
      { const ms = _('QL') > 1 ? 2048 : 1024; if (dl.shadow.mapSize.width !== ms) { dl.shadow.mapSize.set(ms, ms); if (dl.shadow.map) { dl.shadow.map.dispose(); dl.shadow.map = null } } }
    }, 200);
  }

  /* ---------- rendu HTML minimaliste du QG ---------- */
  function vue() {
    if (!_('HUB').live) st.modal = null;
    const SV = _('SV'), S = _('S'), R = _('R'), qr = _('qready')(), nc = _('nChests')();
    const own = Object.keys(SV.owned).length, tot = R.filter(c => !c.npc).length;
    const snd = SV.snd || 0;
    const sndIco = snd === 0 ? I.sndOff : snd === 1 ? I.sndMid : I.sndOn;
    const sndLbl = 'Réglages audio';
    const fsl = _('fsEl')() ? 'Quitter le plein écran' : 'Plein écran';
    const { visibles } = etatVillage();
    const pins = lieux().filter(L => visibles.has(L.id)).map((L, i) => {
      const act = L.modal ? `data-x="qg:${L.id}"` : `data-go="${L.id}"`;
      return `<button class="qg-pin ${['camp','sanctuaire','cav','guilde','dj','pvp','exp','tit'].includes(L.id)?'':'qg-secondary'} t-${L.id} ${L.cls || ''}" ${act} data-h="${i}"><span class="qgi">${I[L.ico] || ''}</span><span>${L.label}</span>${L.badge ? `<span class="qgb">${L.badge}</span>` : ''}</button>`;
    }).join('');

    let modalHtml = '';
    if (st.modal === 'inventaire' || st.modal === 'lieux') {
      const inv=st.modal==='inventaire', clans=SV.sermentFinal?5:Math.min(5,Math.floor(_('histDone')()/6));
      const richesses=[['Acier',SV.steel,'Atelier'],['Perles',SV.pearl,'Boutique'],['Médailles',SV.medal,'Épreuves'],['Jetons de guilde',SV.guildM?.tokens,'Bastion'],['Simulations',SV.sim,'Campagne']];
      modalHtml=`<div class="qg-modal-bg"><div class="qg-backdrop" data-x="qg:close"></div><div class="qg-modal">
      <div class="qg-mh"><h2>${inv?'Inventaire':'Citadelle · '+clans+'/5 clans'}</h2><button class="qg-close" aria-label="Fermer" data-x="qg:close">✕</button></div>
      <div class="qg-grid">${inv?richesses.map(([n,v,d])=>`<div class="qg-card"><span><b>${n} · ${(v||0).toLocaleString('fr-FR')}</b><small>${d}</small></span></div>`).join(''):lieux().filter(l=>l.modal||!window.Debloc||Debloc.ok(l.id)).map(l=>`<button class="qg-card" ${l.modal?'data-x="qg:'+l.id+'"':'data-go="'+l.id+'"'}><span class="ci">${I[l.ico]||''}</span><b>${l.label}</b></button>`).join('')}</div>
      ${SV.sermentFinal && window.SermentFinal ? `<button class="qg-card" style="width:100%;margin:10px 0" data-x="qg:serment"><span aria-hidden="true" style="flex:none;width:48px;height:48px;border-radius:50%;background:#140e26 url(img/shop/boot_crest.webp) center/136%"></span><span><b>Gardien des Cinq · Citadelle réunifiée</b><small>Revoir Le Dernier Serment ▶</small></span></button>` : `<p class="sub">${inv?'':'Chaque serment restaure une partie des remparts. '}</p>`}
      <label>Dragon de la citadelle <select id="qg-compagnon" class="chip" style="max-width:62%;background:#201c31;color:#fff4cd">${Object.keys(SV.owned).filter(id=>_('byId')(id)).map(id=>`<option value="${id}" ${id===(SV.dragonQG||SV.team[0])?'selected':''}>${_('byId')(id).name}</option>`).join('')}</select></label>
      </div></div>`;
    } else if (st.modal === 'sanctuaire') {
      modalHtml = `<div class="qg-modal-bg"><div class="qg-backdrop" data-x="qg:close"></div>
        <div class="qg-modal">
          <div class="qg-mh"><h2>Sanctuaire des Dragons</h2><button class="qg-close" data-x="qg:close" aria-label="Fermer">✕</button></div>
          <div class="qg-grid">
            <button class="qg-card" data-go="dragons"><span class="ci">${I.sanctuaire}</span><span><b>Mes Dragons</b><small>${own} sur ${tot} dragons · équipes & niveaux</small></span></button>
            <button class="qg-card" data-go="chests"><span class="ci">${I.chests}</span><span><b>Coffres ${nc ? `(${nc})` : ''}</b><small>${nc ? nc + ' coffre' + (nc > 1 ? 's' : '') + ' à ouvrir' : 'Aucun coffre en attente'}</small></span></button>
            <button class="qg-card" data-go="atelier"><span class="ci">${I.atelier}</span><span><b>Atelier</b><small>${SV.gear.length} équipements · inventaire illimité ∞</small></span></button>
          </div>
        </div>
      </div>`;
    } else if (st.modal === 'aventures') {
      modalHtml = `<div class="qg-modal-bg"><div class="qg-backdrop" data-x="qg:close"></div>
        <div class="qg-modal">
          <div class="qg-mh"><h2>Campagne & Aventures</h2><button class="qg-close" data-x="qg:close" aria-label="Fermer">✕</button></div>
          <div class="qg-grid">
            <button class="qg-card" data-go="camp"><span class="ci">${I.camp}</span><span><b>Campagne</b><small>Maîtrise · 3 étoiles par combat</small></span></button>
            <button class="qg-card" data-go="exp"><span class="ci">${I.exp}</span><span><b>Expédition</b><small>Palier ${(SV.ex || {}).pal || 1} · ${Math.min(10, (SV.ex || {}).node | 0)}/10 · traque Sarn</small></span></button>
            <button class="qg-card" data-go="tri"><span class="ci">${I.tri}</span><span><b>Épreuves Légendaires</b><small>Recrute les champions des Clans, dont Nihil</small></span></button>
          </div>
        </div>
      </div>`;
    } else if (st.modal === 'boss') {
      modalHtml = `<div class="qg-modal-bg"><div class="qg-backdrop" data-x="qg:close"></div>
        <div class="qg-modal">
          <div class="qg-mh"><h2>Donjon & Boss</h2><button class="qg-close" data-x="qg:close" aria-label="Fermer">✕</button></div>
          <div class="qg-grid">
            <button class="qg-card" data-go="dj"><span class="ci">${I.dj}</span><span><b>Donjon (30 étages)</b><small>Abysmalis et ses Neuf Seigneurs, Reliques</small></span></button>
            <button class="qg-card" data-go="cav"><span class="ci">${I.cav}</span><span><b>Caverne des Gobelins</b><small>Ferme la mine de fer noir : or & acier</small></span></button>
            ${window.Titans ? `<button class="qg-card" data-go="tit"><span class="ci">${I.tit}</span><span><b>Titans</b><small>Apaise les cinq Titans fous de douleur</small></span></button>` : ''}
          </div>
        </div>
      </div>`;
    } else if (st.modal === 'rules') {
      const rHtml = (_('vHome0')().match(/<ul class="rules">[\s\S]*?<\/ul>/) || [''])[0];
      modalHtml = `<div class="qg-modal-bg"><div class="qg-backdrop" data-x="qg:close"></div>
        <div class="qg-modal">
          <div class="qg-mh"><h2>Règles du jeu</h2><button class="qg-close" data-x="qg:close" aria-label="Fermer">✕</button></div>
          ${window.Assistance?.bouton() || ''}
          <div class="qg-rules">${rHtml}</div>
        </div>
      </div>`;
    }

    return `<div class="qg-wrap">
      <header class="qg-top">
        <div class="qg-brand">${SV.sermentFinal?'<b>Citadelle réunifiée</b><small>Gardien des Cinq</small><small class="qg-beta">Bêta v0.1</small>':'<b>Arène des Dragons</b><small>Bêta v0.1</small>'}</div>
        <div class="qg-res"><span class="gold"><img class="wico rpg-ic xs" src="img/icons/res_gold.webp?v=296" alt="">${(SV.gold|0).toLocaleString('fr-FR')}<em class="qgw"> or</em></span><span class="gem"><img class="wico rpg-ic xs" src="img/icons/res_gem.webp?v=296" alt="">${(SV.gems|0).toLocaleString('fr-FR')}<em class="qgw"> gemmes</em></span><button class="chip" style="pointer-events:auto" data-x="qg:inventaire">Inventaire</button></div>
        <div class="qg-acct">${window.Compte ? Compte.puce() : '<button class="btn ghost" data-go="acct">Compte</button>'}</div>
      </header>
      ${window.EnergieReliques && EnergieReliques.qgHtml ? EnergieReliques.qgHtml() : ''}
      ${S.toast ? `<p class="toast hubtoast">${S.toast}</p>` : ''}
      <nav class="qg-pins" aria-label="Lieux du QG">${pins}</nav>
      <div class="qg-hint">Glisse pour tourner · touche un lieu du village</div>
      <div class="qg-corner">
        <button class="qg-ico" style="width:auto;padding:0 12px;font-weight:700" data-x="qg:lieux">Lieux</button>
        <button class="qg-ico" data-x="snd" aria-label="${sndLbl}" title="${sndLbl}">${sndIco}</button>
        <button class="qg-ico" data-x="mus" aria-label="${snd >= 2 ? 'Couper la musique' : 'Remettre la musique'}" title="${snd >= 2 ? 'Couper la musique' : 'Remettre la musique'}">${snd >= 2 ? I.musOn : I.musOff}</button>
        <button class="qg-ico" data-x="qg:rules" aria-label="Règles et support" title="Règles et support">${I.rules}</button>
        <button class="qg-ico" data-x="fs" aria-label="${fsl}" title="${fsl}">${_('FSI')}</button>
      </div>
      ${modalHtml}
    </div>`;
  }

  document.addEventListener('change',e=>{
    if(e.target.id!=='qg-compagnon'||!EV)return;
    const sv=_('SV'),id=e.target.value;
    if(!sv.owned[id]||!_('byId')(id))return;
    sv.dragonQG=id;_('save')();st.modal=null;
    if(_('HUB').live)build();
    _('render')();
  });
  function x(a) {
    if (a === 'serment' && _('SV').sermentFinal) return window.SermentFinal?.jouer(_('SV'));
    if (a === 'inventaire' || a === 'lieux' || a === 'sanctuaire' || a === 'aventures' || a === 'boss' || a === 'rules') st.modal = a;
    else if (a === 'close') st.modal = null;
    _('render')();
  }

  function open(go) {
    if (go === 'sanctuaire') { st.modal = 'sanctuaire'; _('render')(); return true }
    st.modal = null;
    return false;
  }

  function init(ev) {
    EV = ev;
    if (!document.getElementById('qg3d-css')) {
      const s = document.createElement('style'); s.id = 'qg3d-css'; s.textContent = CSS; document.head.appendChild(s);
    }
  }

  // The scene and loader share a single download and parse for each model.
  async function prepare(onProgress) {
    getSharedPBR();
    const { visibles, maisons, clans } = etatVillage();
    const ids = [...visibles];
    if (maisons) ids.push('maison_a');
    if (maisons > 1) ids.push('maison_b');
    if (clans) ids.push('tour_garde','fontaine');
    let cursor = 0, loaded = 0;
    async function worker() {
      while (cursor < ids.length) {
        await loadUHQ(ids[cursor++]);
        onProgress(++loaded / ids.length);
      }
    }
    await Promise.all([worker(), worker(), worker(), worker(), ...pbrReady]);
  }
  function whenReady() {
    return Promise.all([...Object.values(UHQ_PROM), ...pbrReady]);
  }
  window.QG3D = { init, cam, actualiser, build, frame, vue, x, open, whenReady, prepare, matiere: matiereMaps };
})();
