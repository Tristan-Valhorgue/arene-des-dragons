/* Arène des Dragons — QG 3D dézoomé (village complet, monuments cliquables, accueil épuré).
   Fichier autonome : sans lui, index.html retombe sur son accueil d'origine. */
(function () {
  'use strict';
  let EV = null;
  const _ = c => EV(c);
  const st = { modal: null }; // 'sanctuaire' | 'rules' | null

  /* ---------- styles dédiés du QG épuré ---------- */
  const CSS = `
.qg-wrap{position:fixed;inset:0;pointer-events:none;z-index:4;font-family:Inter,system-ui,sans-serif}
.qg-top{position:fixed;top:calc(6px + var(--st,0px));left:calc(8px + var(--sl,0px));right:calc(8px + var(--sr,0px));display:flex;align-items:center;gap:8px;justify-content:space-between;pointer-events:none;z-index:6}
.qg-brand{display:flex;align-items:center;gap:6px;padding:4px 10px;border-radius:99px;background:rgba(12,8,24,.68);border:1px solid rgba(255,209,102,.28);backdrop-filter:blur(6px);pointer-events:auto}
.qg-brand b{font-size:13px;letter-spacing:.2px;color:#fff6dc;white-space:nowrap}
.qg-brand small{font-size:10px;color:#ffd166;opacity:.85;font-weight:700}
.qg-res{display:flex;align-items:center;gap:5px;flex-wrap:nowrap;overflow-x:auto;padding:3px 8px;border-radius:99px;background:rgba(12,8,24,.68);border:1px solid rgba(255,255,255,.12);backdrop-filter:blur(6px);pointer-events:auto;scrollbar-width:none}
.qg-res::-webkit-scrollbar{display:none}
.qg-res span{font-size:11px;font-weight:700;white-space:nowrap;padding:1px 6px;border-radius:99px;background:rgba(255,255,255,.06);color:#f4eeff}
.qg-res .gold{color:#ffd166}.qg-res .gem{color:#7fd8ff}.qg-res .st{color:#cbd5e1}.qg-res .pe{color:#f5e6c8}.qg-res .md{color:#d8b4fe}
.qg-acct{pointer-events:auto}
.qg-pins{position:fixed;inset:0;pointer-events:none;z-index:5}
.qg-pin{position:absolute;left:0;top:0;display:inline-flex;align-items:center;gap:5px;padding:4px 9px 4px 6px;border-radius:99px;background:rgba(14,10,28,.82);border:1.5px solid rgba(255,209,102,.52);color:#fff7e6;font:700 11px/1.1 Inter,system-ui,sans-serif;cursor:pointer;pointer-events:auto;box-shadow:0 4px 14px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.18);backdrop-filter:blur(4px);transition:transform .12s ease,border-color .15s,background .15s;white-space:nowrap;-webkit-tap-highlight-color:transparent}
.qg-pin:hover,.qg-pin:active{background:rgba(28,20,52,.94);border-color:#ffd166}
.qg-pin.main{border-color:#ffb347;background:linear-gradient(135deg,rgba(46,24,14,.9),rgba(20,12,34,.88))}
.qg-pin.hot{border-color:#7cf2a3}
.qg-pin .qgi{width:17px;height:17px;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;background:rgba(255,209,102,.2);color:#ffd166;flex:none}
.qg-pin .qgi svg{width:11px;height:11px;display:block}
.qg-pin .qgb{font-size:9px;font-weight:800;padding:1px 5px;border-radius:99px;background:#ff5a5f;color:#fff;margin-left:1px}
.qg-corner{position:fixed;right:calc(10px + var(--sr,0px));bottom:calc(10px + var(--sb,0px));display:flex;align-items:center;gap:7px;z-index:7;pointer-events:auto}
.qg-ico{position:relative;width:40px;height:40px;border-radius:12px;border:1.5px solid rgba(255,255,255,.2);background:rgba(14,10,28,.78);color:#f7f2ff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.45);backdrop-filter:blur(6px);transition:transform .12s,border-color .15s}
.qg-ico:hover,.qg-ico:active{border-color:#ffd166;transform:scale(1.06)}
.qg-ico svg{width:19px;height:19px;display:block}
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
@media(max-height:430px){
  .qg-brand b{font-size:12px}
  .qg-res span{font-size:10.5px;padding:1px 5px}
  .qg-pin{padding:3px 7px 3px 5px;font-size:10.5px}
  .qg-pin .qgi{width:15px;height:15px}
  .qg-ico{width:36px;height:36px;border-radius:10px}
}
`;

  /* ---------- icônes SVG sobres ---------- */
  const I = {
    camp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20l6-12 4 7 3-4 5 9z"/></svg>',
    cav: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20a8 8 0 0 1 16 0"/><path d="M8 20a4 4 0 0 1 8 0"/></svg>',
    dj: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 21V7l2-2h8l2 2v14"/><path d="M6 7h12M10 21v-5a2 2 0 0 1 4 0v5"/></svg>',
    shop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l2-4h14l2 4"/><path d="M4 9v11h16V9"/><path d="M9 14h6"/></svg>',
    exp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l2 3h14l2-3H3z"/><path d="M12 4v13M12 4l6 9h-6"/></svg>',
    tri: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-6 9 6"/><path d="M5 10v9M9 10v9M15 10v9M19 10v9M3 19h18"/></svg>',
    sanctuaire: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l3 5 5 1-3.5 4 1 5.5L12 16l-5.5 2.5 1-5.5L4 9l5-1z"/></svg>',
    guilde: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/></svg>',
    pvp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19L19 5M14 5h5v5M5 5l14 14"/></svg>',
    tit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><path d="M12 5v4M12 15v4M5 12h4M15 12h4"/></svg>',
    quests: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h11a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
    atelier: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.2 2.2-3-3z"/></svg>',
    chests: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="12" rx="2"/><path d="M3 13h18M10 13v3h4v-3"/></svg>',
    sndOn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    sndMid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>',
    sndOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
    rules: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.8 2.1c-.9.5-1.3 1-1.3 1.9"/><circle cx="12" cy="17.2" r=".8" fill="currentColor"/></svg>'
  };

  /* ---------- liste des lieux 3D du QG ---------- */
  function lieux() {
    const SV = _('SV'), qr = _('qready')(), nc = _('nChests')();
    const list = [
      { id: 'camp', label: 'Campagne', ico: 'camp', cls: 'main', pos: [0, 9.2, -17.0] },
      { id: 'cav', label: 'Caverne', ico: 'cav', pos: [-17.5, 6.8, -12.5] },
      { id: 'dj', label: 'Donjon', ico: 'dj', pos: [17.0, 10.6, -12.5] },
      { id: 'shop', label: 'Boutique', ico: 'shop', pos: [0.5, 4.9, -1.5] },
      { id: 'exp', label: 'Expédition', ico: 'exp', pos: [19.2, 5.8, 1.5] },
      { id: 'tri', label: 'Épreuves', ico: 'tri', pos: [-18.5, 7.2, 0.8] },
      { id: 'sanctuaire', label: 'Sanctuaire', ico: 'sanctuaire', cls: (qr || nc) ? 'hot' : '', badge: (qr + nc) || 0, pos: [-0.5, 5.4, 11.2] },
      { id: 'guilde', label: 'Guilde', ico: 'guilde', cls: 'hot', pos: [-14.2, 6.4, 11.2] },
      { id: 'pvp', label: 'Arène', ico: 'pvp', pos: [13.8, 5.6, 11.5] }
    ];
    if (window.Titans) list.push({ id: 'tit', label: 'Titans', ico: 'tit', pos: [-8.8, 5.8, -16.8] });
    return list;
  }

  /* ---------- caméra dézoomée sur tout le QG ---------- */
  function cam() {
    const T3 = _('T3'), HUB = _('HUB'), w = _('ZW'), h = _('ZH'), c = T3.camera;
    HUB.w = w; HUB.h = h;
    T3.renderer.setSize(w, h, false);
    c.aspect = w / h;
    c.fov = 50;
    c.clearViewOffset();
    c.updateProjectionMatrix();
    HUB.r = 35 * Math.max(1, 1.35 / Math.max(1, c.aspect));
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
    const grp = (x, z, go, ry = 0) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; if (go) g.userData.go = go; T3.view.add(g); return g };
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

    HUB.ms = []; HUB.us = []; HUB.an = []; HUB.lm = []; HUB.nr = 6; HUB.fire = null;

    /* --- 0. Socle du village : chemins pavés, végétation & relief périphérique --- */
    {
      const base = grp(0, 0, null);
      const pathM = ST('#8f8472');
      // Place centrale ronde + avenues vers les quartiers
      cyl(base, pathM, 5.2, 5.6, 0.14, 0, 0.02, 0.5, 24);
      [[0, -7.2, 2.4, 14, 0], [-6.5, 0, 12.5, 2.1, 0], [6.8, 2.2, 12, 2.0, -0.25], [0, 5.5, 2.5, 9, 0], [-6.5, 5.0, 11, 1.9, 0.62], [6.5, -5.2, 12, 2.0, 0.65], [-7.2, -5.6, 12, 2.0, -0.68]].forEach(([x, z, w, d, ry]) => {
        box(base, pathM, w, 0.1, d, x, 0.01, z, 0, ry, 0);
      });
      // Arbres stylisés autour du village
      const trunkM = WD, leafM1 = SM('#2f6b3a', { flatShading: true }), leafM2 = SM('#488c48', { flatShading: true });
      [[-6.5, -6.5, 1.1], [6.8, -5.2, 1.05], [-7.4, 4.8, 1.15], [6.6, 6.2, 1.0], [-17.5, 5.0, 1.2], [17.5, -3.0, 1.15], [7.2, -14.2, 1.25], [-17.2, -5.5, 1.1]].forEach(([x, z, sc]) => {
        cyl(base, trunkM, 0.22 * sc, 0.34 * sc, 2.0 * sc, x, 1.0 * sc, z, 7);
        cone(base, leafM1, 1.55 * sc, 2.6 * sc, x, 2.7 * sc, z, 7);
        cone(base, leafM2, 1.15 * sc, 2.1 * sc, x, 3.8 * sc, z, 7);
      });
    }

    /* --- 1. OUVERTURE DANS LA FALAISE -> Campagne (Nord) --- */
    {
      const g = grp(0, -17.0, 'camp'), rkM = ST('#6c645a'), dkM = ST('#4b453e');
      // Massif de falaise gauche & droite + corniche haute
      box(g, rkM, 7.5, 9.2, 4.4, -5.4, 4.6, 0, 0, 0.08, 0.05);
      box(g, rkM, 7.5, 9.2, 4.4, 5.4, 4.6, 0, 0, -0.08, -0.05);
      box(g, dkM, 13.8, 2.4, 4.8, 0, 8.6, 0);
      cone(g, dkM, 3.8, 5.2, -6.2, 11.2, -0.4, 6);
      cone(g, dkM, 3.4, 4.6, 6.0, 10.8, -0.5, 6);
      // Arche sculptée dans l'ouverture
      const archM = ST('#9a9280');
      [-2.7, 2.7].forEach(x => { cyl(g, archM, 0.52, 0.65, 6.4, x, 3.2, 1.6, 10); fire(g, x, 6.8, 1.8, 1.0) });
      box(g, archM, 6.8, 0.9, 1.4, 0, 6.6, 1.6);
      // Passage lumineux vers le monde extérieur
      const portal = new THREE.Mesh(new THREE.CircleGeometry(2.4, 36), new THREE.MeshBasicMaterial({ toneMapped: false, map: glowT(), color: '#ffb060', transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
      portal.position.set(0, 3.2, 0.8); portal.scale.set(1.05, 1.35, 1); g.add(portal);
      glo(g, '#ff9a3a', 6.5, 0, 3.2, 1.1, 0.28);
      HUB.an.push(t => { portal.rotation.z = t * 0.25; portal.scale.set(1.05 + Math.sin(t * 1.8) * 0.05, 1.35 + Math.cos(t * 1.5) * 0.06, 1) });
    }

    /* --- 2. TROU DANS LA MONTAGNE -> Caverne des Gobelins (Nord-Ouest) --- */
    {
      const g = grp(-17.5, -12.5, 'cav', 0.65), mtM = ST('#5e5854'), dkM = SM('#120e16', { roughness: 1 });
      // Montagne conique + contreforts
      cone(g, mtM, 6.2, 9.2, 0, 4.6, -1.6, 8);
      cone(g, ST('#4f4a48'), 4.0, 6.4, -3.2, 3.2, -0.8, 7);
      cone(g, ST('#6d6660'), 3.6, 5.6, 3.1, 2.8, -0.9, 7);
      // Trou sombre creusé dans la paroi
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, 2.4, 16, 1, false, 0, Math.PI), dkM);
      hole.rotation.z = Math.PI / 2; hole.rotation.y = Math.PI / 2; hole.position.set(0, 1.5, 1.5); g.add(hole);
      box(g, dkM, 3.6, 3.2, 1.8, 0, 1.6, 1.2);
      // Poutres de mine + lanterne + cristaux gobelins
      [-1.95, 1.95].forEach(x => box(g, WD, 0.35, 3.6, 0.35, x, 1.8, 2.35));
      box(g, WD, 4.5, 0.4, 0.45, 0, 3.65, 2.35);
      // Rails
      [-0.65, 0.65].forEach(x => box(g, SM('#4a4e57', { metalness: 0.7, roughness: 0.4 }), 0.1, 0.08, 4.4, x, 0.06, 3.5));
      // Cristaux verts lumineux à l'entrée
      const cryM = SM('#4bf59b', { emissive: '#1bd674', emissiveIntensity: 1.1, roughness: 0.15, flatShading: true });
      [[-2.5, 0.7, 2.8, 0.65], [2.4, 0.55, 2.6, 0.55], [2.8, 0.9, 2.2, 0.45]].forEach(([x, y, z, s]) => {
        const cr = new THREE.Mesh(new THREE.OctahedronGeometry(s), cryM); cr.position.set(x, y, z); cr.scale.set(0.6, 1.7, 0.6); g.add(cr);
      });
      const gl = glo(g, '#4bf59b', 3.6, 0, 1.9, 2.2, 0.45);
      fire(g, 0, 3.15, 2.55, 0.75);
      HUB.an.push(t => { gl.material.opacity = 0.38 + Math.sin(t * 2.4) * 0.12 });
    }

    /* --- 3. GRAND DONJON -> Donjon (Nord-Est) --- */
    {
      const g = grp(17.0, -12.5, 'dj', -0.62), stD = ST('#3c374c'), stL = ST('#554e6b'), roofM = SM('#231b36', { roughness: 0.7 });
      // Socle massif + donjon principal crénelé
      box(g, stD, 6.2, 1.2, 6.2, 0, 0.6, 0);
      box(g, stD, 4.8, 7.2, 4.8, 0, 4.8, 0);
      // 4 tours d'angle
      [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]].forEach(([x, z]) => {
        cyl(g, stL, 0.95, 1.1, 8.6, x, 4.3, z, 10);
        cone(g, roofM, 1.25, 2.6, x, 9.8, z, 10);
      });
      // Donjon central encore plus haut
      cyl(g, stL, 1.4, 1.65, 3.8, 0, 9.4, 0, 12);
      cone(g, roofM, 1.9, 3.4, 0, 12.8, 0, 12);
      // Porte herse + fenêtres incandescentes violettes
      box(g, SM('#140d20', { roughness: 1 }), 1.8, 2.8, 0.35, 0, 2.0, 2.42);
      const winM = new THREE.MeshBasicMaterial({ toneMapped: false, color: '#c77dff' });
      [[-1.2, 5.2], [1.2, 5.2], [0, 6.8]].forEach(([x, y]) => {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.85, 0.12), winM); w.position.set(x, y, 2.42); g.add(w);
      });
      const aura = glo(g, '#b56bff', 5.2, 0, 11.2, 0, 0.55);
      fire(g, -1.6, 2.2, 2.8, 0.9); fire(g, 1.6, 2.2, 2.8, 0.9);
      HUB.an.push(t => { aura.scale.setScalar(5.0 + Math.sin(t * 2.1) * 0.6) });
    }

    /* --- 4. MARCHAND AU MILIEU DU VILLAGE -> Boutique (Centre) --- */
    {
      const g = grp(0.5, -1.5, 'shop', -0.15), iron = SM('#2c2c34', { metalness: 0.8, roughness: 0.35 });
      // Poteaux de l'étal + auvent rayé rouge/crème
      [[-2.0, -1.3], [2.0, -1.3], [-2.0, 1.3], [2.0, 1.3]].forEach(([x, z]) => cyl(g, WD, 0.1, 0.12, 3.2, x, 1.6, z, 8));
      box(g, SM('#b8323e', { roughness: 0.85 }), 4.6, 0.12, 3.3, 0, 3.25, 0, 0.16);
      [-1.5, 0, 1.5].forEach(x => box(g, SM('#f3e6c8', { roughness: 0.9 }), 0.65, 0.14, 3.34, x, 3.28, 0, 0.16));
      // Comptoir, tonneaux, coffre, enclume & brasero
      box(g, WD, 3.8, 0.95, 1.0, 0, 0.48, 1.05);
      cyl(g, WD, 0.42, 0.45, 0.9, -2.5, 0.45, 0.6, 10);
      box(g, SM('#c8933b', { metalness: 0.45, roughness: 0.4 }), 0.95, 0.65, 0.65, -1.2, 0.35, -0.7, 0, 0.3);
      box(g, iron, 0.95, 0.3, 0.45, 2.9, 0.95, 0.3);
      cyl(g, iron, 0.52, 0.34, 0.55, 2.7, 0.72, -1.1, 12);
      fire(g, 2.7, 1.15, -1.1, 1.15);
      // Gemmes flottantes sur le comptoir
      ['#5b95ff', '#c77dff', '#ffd166'].forEach((col, i) => {
        const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), SM(col, { emissive: col, emissiveIntensity: 0.85, roughness: 0.1 }));
        s.position.set((i - 1) * 0.95, 1.3, 1.05); g.add(s);
        HUB.an.push(t => { s.rotation.y = t * 1.4 + i; s.position.y = 1.3 + Math.sin(t * 2.5 + i) * 0.08 });
      });
      g.updateMatrixWorld(true);
      HUB.fire = g.localToWorld(V3(2.7, 1.8, -1.1));
    }

    /* --- 5. BATEAU À UN POINT D'EAU -> Expédition (Est) --- */
    {
      const g = grp(19.2, 1.5, 'exp', -0.45);
      // Crique / bassin d'eau turquoise lumineux + berge rocheuse
      const waterM = SM('#1c8fb8', { emissive: '#0c4e70', emissiveIntensity: 0.45, roughness: 0.14, metalness: 0.25, transparent: true, opacity: 0.9 });
      const water = new THREE.Mesh(new THREE.CircleGeometry(5.6, 28), waterM);
      water.rotation.x = -Math.PI / 2; water.position.set(0.8, 0.06, 0.2); g.add(water);
      const ringW = new THREE.Mesh(new THREE.RingGeometry(5.3, 6.2, 28), ST('#8d826e'));
      ringW.rotation.x = -Math.PI / 2; ringW.position.set(0.8, 0.08, 0.2); g.add(ringW);
      // Ponton en bois
      box(g, WD, 4.2, 0.22, 1.6, -3.2, 0.48, 0.3);
      [[-4.8, -0.4], [-4.8, 1.0], [-1.6, -0.4], [-1.6, 1.0]].forEach(([x, z]) => cyl(g, WD, 0.12, 0.14, 0.9, x, 0.25, z, 7));
      // Bateau amarré qui tangue doucement sur l'eau
      const boat = new THREE.Group(); boat.position.set(1.2, 0.2, 0.2); g.add(boat);
      const hg = new THREE.CylinderGeometry(1.15, 0.65, 5.4, 12, 1, false, 0, Math.PI);
      hg.rotateX(Math.PI / 2); hg.rotateZ(-Math.PI / 2);
      const hull = new THREE.Mesh(hg, SM('#6e482b', { map: rk.col, normalMap: rk.nrm, side: THREE.DoubleSide, roughness: 0.85 }));
      hull.position.set(0, 0.95, 0); hull.castShadow = true; boat.add(hull);
      cyl(boat, WD, 0.09, 0.12, 5.4, 0, 3.2, 0.2, 8);
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 3.2, 4, 4), SM('#f2e6cf', { side: THREE.DoubleSide, roughness: 0.88 }));
      sail.position.set(0.25, 3.8, 0.35); sail.rotation.y = 1.15; sail.castShadow = true; boat.add(sail);
      glo(boat, '#ffd166', 1.8, 0, 1.9, -2.6, 0.9);
      HUB.an.push(t => {
        boat.position.y = 0.2 + Math.sin(t * 1.7) * 0.12;
        boat.rotation.z = Math.sin(t * 1.3) * 0.06;
        sail.rotation.y = 1.15 + Math.sin(t * 0.9) * 0.12;
        water.position.y = 0.06 + Math.sin(t * 2.2) * 0.02;
      });
    }

    /* --- 6. TEMPLE DANS LE VILLAGE -> Épreuves légendaires (Ouest) --- */
    {
      const g = grp(-18.5, 0.8, 'tri', 0.55), mb = ST('#cfc6d8'), gd = SM('#eab84a', { metalness: 0.65, roughness: 0.28 });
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
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, 12, 16, 1, true), new THREE.MeshBasicMaterial({ toneMapped: false, color: '#d8b4fe', transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
      beam.position.y = 9.5; g.add(beam);
      HUB.an.push(t => { cry.rotation.y = t * 0.9; cry.position.y = 3.6 + Math.sin(t * 1.5) * 0.22; beam.material.opacity = 0.11 + Math.sin(t * 2.2) * 0.05 });
    }

    /* --- 7. GRAND MONUMENT OÙ VIVENT LES DRAGONS -> Sanctuaire (Mes dragons + Atelier + Quêtes) --- */
    {
      const g = grp(-0.5, 11.2, 'sanctuaire', 0), st = ST('#9e9584'), gd = SM('#d9a74a', { metalness: 0.55, roughness: 0.35 });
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
      (SV.team || []).filter(id => SV.owned[id]).slice(0, 3).forEach((id, i) => {
        const c = byId(id), m = buildModel(c.look, 0, spots[i][4]);
        m.base.visible = false;
        m.outer.position.set(-0.5 + spots[i][0], spots[i][1], 11.2 + spots[i][2]);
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
    {
      const g = grp(-14.2, 11.2, 'guilde', 0.65), st = ST('#746c64'), roofM = SM('#234c88', { roughness: 0.72 }), gd = SM('#ffd166', { metalness: 0.6, roughness: 0.3 });
      box(g, st, 5.2, 3.4, 4.0, 0, 1.7, 0);
      // Toit à deux pentes stylisé
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.9, 4), roofM);
      roof.rotation.y = Math.PI / 4; roof.position.set(0, 4.8, 0); roof.castShadow = true; g.add(roof);
      // Blason doré géant sur la façade + 2 bannières bleues/or
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.45, 0.25, 6), gd);
      shield.rotation.x = Math.PI / 2; shield.position.set(0, 2.5, 2.08); g.add(shield);
      [-2.1, 2.1].forEach(x => {
        cyl(g, WD, 0.08, 0.1, 4.6, x, 2.3, 2.4, 8);
        const bn = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.2), SM('#2d6cdf', { side: THREE.DoubleSide, roughness: 0.8 }));
        bn.position.set(x, 3.2, 2.42); g.add(bn);
        HUB.an.push(t => { bn.rotation.y = Math.sin(t * 1.4 + x) * 0.14 });
      });
      fire(g, 0, 1.2, 3.1, 0.95);
    }

    /* --- 9. COLISÉE -> Arène en ligne (Sud-Est) --- */
    {
      const g = grp(13.8, 11.5, 'pvp', -0.7), st = ST('#8c8376');
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 2.1, 18, 1, true), st);
      wall.position.y = 1.05; wall.castShadow = true; g.add(wall);
      [[-1.6, '#3f7fe0'], [1.6, '#e0483f']].forEach(([x, col]) => {
        cyl(g, WD, 0.08, 0.1, 4.8, x, 2.4, 0, 8);
        const b = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.3), SM(col, { side: THREE.DoubleSide, roughness: 0.85 }));
        b.position.set(x, 3.3, 0.02); g.add(b);
        HUB.an.push(t => { b.rotation.y = Math.sin(t * 1.1 + x) * 0.14 });
      });
      fire(g, 0, 1.1, 0, 1.1);
    }

    /* --- 10. CRATÈRE DES TITANS (si module Titans présent) --- */
    if (window.Titans) {
      const g = grp(-8.8, -16.8, 'tit', 0.25), rkM = ST('#3a2c2b');
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.85, 8, 16), rkM);
      rim.rotation.x = Math.PI / 2; rim.position.y = 0.55; g.add(rim);
      const lava = new THREE.Mesh(new THREE.CircleGeometry(2.3, 18), new THREE.MeshBasicMaterial({ toneMapped: false, color: '#ff521b' }));
      lava.rotation.x = -Math.PI / 2; lava.position.y = 0.42; g.add(lava);
      const gl = glo(g, '#ff5a1f', 4.8, 0, 2.2, 0, 0.55);
      HUB.an.push(t => { gl.scale.setScalar(4.4 + Math.sin(t * 2.5) * 0.5) });
    }

    /* Enregistre les positions 3D pour les étiquettes flottantes */
    HUB.lm = lieux().map(L => V3(L.pos[0], L.pos[1], L.pos[2]));
  }

  /* ---------- boucle frame : caméra panoramique + projection étiquettes sur TOUS écrans ---------- */
  function frame(t, dt) {
    const HUB = _('HUB'), T3 = _('T3'), VW = _('VW');
    if (!HUB.live) return;
    _('stepFx')(t, dt);
    const c = T3.camera;
    HUB.ms.forEach((m, i) => _('idleAnim')(m, t + i * 1.7, c.position));
    HUB.an.forEach(f => f(t, dt));
    if (HUB.fire) { T3.fl.color.set('#ff8a3a'); T3.fl.position.copy(HUB.fire); T3.fl.intensity = 1.6 + Math.sin(t * 18) * 0.25 }
    if (t > HUB.nr && HUB.us.length) { HUB.nr = t + 11 + Math.random() * 8; _('roar')(HUB.us[Math.random() * HUB.us.length | 0]) }
    if (!VW.drag) { VW.a += VW.dir * dt * 0.000035; if (Math.abs(VW.a) > 0.38) VW.dir = -Math.sign(VW.a) }
    c.position.set(Math.sin(VW.a) * HUB.r, 17.5 + Math.sin(t * 0.22) * 0.3, Math.cos(VW.a) * HUB.r + 4.5);
    c.lookAt(0, 1.2, -1.8);
    _('draw')(c);

    const w = _('ZW'), h = _('ZH'), v = HUB.v || (HUB.v = new THREE.Vector3());
    HUB.els.forEach((el, i) => {
      const L = HUB.lm[i]; if (!L) return;
      v.copy(L).project(c);
      const on = v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.06 && Math.abs(v.y) < 1.06;
      el.style.opacity = on ? '1' : '0';
      el.style.pointerEvents = on ? 'auto' : 'none';
      if (on) {
        const px = Math.max(46, Math.min(w - 46, (v.x + 1) / 2 * w));
        const py = Math.max(48, Math.min(h - 22, (1 - v.y) / 2 * h));
        el.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) translate(-50%,-100%)`;
      }
    });
  }

  /* ---------- rendu HTML minimaliste du QG ---------- */
  function vue() {
    if (!_('HUB').live) st.modal = null;
    const SV = _('SV'), S = _('S'), R = _('R'), qr = _('qready')(), nc = _('nChests')();
    const own = Object.keys(SV.owned).length, tot = R.filter(c => !c.npc).length;
    const snd = SV.snd || 0;
    const sndIco = snd === 0 ? I.sndOff : snd === 1 ? I.sndMid : I.sndOn;
    const sndLbl = ['Son coupé', 'Effets seuls', 'Son + musique'][snd];
    const pins = lieux().map((L, i) => {
      const act = L.id === 'sanctuaire' ? 'data-x="qg:sanctuaire"' : `data-go="${L.id}"`;
      return `<button class="qg-pin ${L.cls || ''}" ${act} data-h="${i}"><span class="qgi">${I[L.ico] || ''}</span><span>${L.label}</span>${L.badge ? `<span class="qgb">${L.badge}</span>` : ''}</button>`;
    }).join('');

    let modalHtml = '';
    if (st.modal === 'sanctuaire') {
      modalHtml = `<div class="qg-modal-bg"><div class="qg-backdrop" data-x="qg:close"></div>
        <div class="qg-modal">
          <div class="qg-mh"><h2>Sanctuaire des Dragons</h2><button class="qg-close" data-x="qg:close" aria-label="Fermer">✕</button></div>
          <div class="qg-grid">
            <button class="qg-card" data-go="dragons"><span class="ci">${I.sanctuaire}</span><span><b>Mes Dragons</b><small>${own} sur ${tot} dragons · équipes & niveaux</small></span></button>
            <button class="qg-card" data-go="atelier"><span class="ci">${I.atelier}</span><span><b>Atelier</b><small>${SV.gear.length} équipements · inventaire illimité ∞</small></span></button>
            <button class="qg-card" data-go="quests"><span class="ci">${I.quests}</span><span><b>Quêtes ${qr ? `(${qr})` : ''}</b><small>Paliers de perles & dragons légendaires</small></span></button>
            <button class="qg-card" data-go="chests"><span class="ci">${I.chests}</span><span><b>Coffres ${nc ? `(${nc})` : ''}</b><small>${nc ? nc + ' coffre' + (nc > 1 ? 's' : '') + ' à ouvrir' : 'Aucun coffre en attente'}</small></span></button>
          </div>
        </div>
      </div>`;
    } else if (st.modal === 'rules') {
      const rHtml = (_('vHome0')().match(/<ul class="rules">[\s\S]*?<\/ul>/) || [''])[0];
      modalHtml = `<div class="qg-modal-bg"><div class="qg-backdrop" data-x="qg:close"></div>
        <div class="qg-modal">
          <div class="qg-mh"><h2>Règles du jeu</h2><button class="qg-close" data-x="qg:close" aria-label="Fermer">✕</button></div>
          <div class="qg-rules">${rHtml}</div>
        </div>
      </div>`;
    }

    return `<div class="qg-wrap">
      <header class="qg-top">
        <div class="qg-brand"><b>Arène des Dragons</b><small>QG</small></div>
        <div class="qg-res"><span class="gold">${SV.gold} or</span><span class="gem">${SV.gems} gemmes</span><span class="st">${SV.steel} acier</span><span class="pe">${SV.pearl} perles</span><span class="md">${SV.medal} méd.</span></div>
        <div class="qg-acct">${window.Compte ? Compte.puce() : '<button class="btn ghost" data-go="acct">Compte</button>'}</div>
      </header>
      ${S.toast ? `<p class="toast hubtoast">${S.toast}</p>` : ''}
      <nav class="qg-pins" aria-label="Lieux du QG">${pins}</nav>
      <div class="qg-hint">Glisse pour tourner · touche un lieu du village</div>
      <div class="qg-corner">
        <button class="qg-ico" data-go="quests" aria-label="Quêtes" title="Quêtes">${I.quests}${qr ? `<span class="qbdg">${qr}</span>` : ''}</button>
        <button class="qg-ico" data-x="snd" aria-label="${sndLbl}" title="${sndLbl}">${sndIco}</button>
        <button class="qg-ico" data-x="qg:rules" aria-label="Règles" title="Règles">${I.rules}</button>
      </div>
      ${modalHtml}
    </div>`;
  }

  function x(a) {
    if (a === 'sanctuaire') st.modal = 'sanctuaire';
    else if (a === 'rules') st.modal = 'rules';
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

  window.QG3D = { init, cam, build, frame, vue, x, open };
})();
