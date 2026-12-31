/* Arène des Dragons — suivi léger de présence en ligne pour dashboard.html.
   Envoie un discret heartbeat toutes les 45 s vers https://arene.tcnrenov.fr/api/presence.
   Silencieux si le serveur est injoignable ou si la route n'est pas encore déployée. */
(function () {
  'use strict';
  const SERVEUR = 'https://arene.tcnrenov.fr';
  const INTERVAL_MS = 45000;
  const KSID = 'arene-presence-sid';
  let _ = null, timer = 0, lastSent = 0, lastKey = '', started = false;

  const ECRANS = {
    home: 'QG',
    hub: 'QG',
    hist: 'Mode Histoire',
    h2: 'Histoire à deux',
    camp: 'Campagne',
    exp: 'Expédition',
    tri: 'Épreuves',
    evt: 'Événements',
    dj: 'Donjon',
    cav: 'Caverne',
    tit: 'Titans',
    pvp: 'Arène 5v5',
    guilde: 'Guilde',
    dragons: 'Sanctuaire',
    dragon: 'Fiche Dragon',
    chests: 'Coffres',
    open: 'Ouverture Coffre',
    shop: 'Boutique',
    atelier: 'Atelier',
    equip: 'Modules',
    recherche: 'Recherche',
    camps: 'Camps',
    quests: 'Quêtes',
    battle: 'Combat',
    duel: 'Duel Local',
    draft: 'Draft',
    compte: 'Compte',
    acct: 'Sauvegarde'
  };

  function getSid() {
    try {
      let s = sessionStorage.getItem(KSID);
      if (!s) {
        const a = new Uint8Array(9);
        crypto.getRandomValues(a);
        s = Array.from(a, b => b.toString(36).padStart(2, '0')).join('').slice(0, 14);
        sessionStorage.setItem(KSID, s);
      }
      return s;
    } catch (e) {
      return 's' + Math.random().toString(36).slice(2, 12);
    }
  }

  function serverBase() {
    try {
      const q = new URLSearchParams(location.search).get('srv');
      if (q && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return q.replace(/\/+$/, '');
    } catch (e) { }
    return SERVEUR;
  }

  function buildPayload(offline) {
    let SV = null, S = null, pOwn = null;
    try { SV = _('SV'); S = _('S'); pOwn = _('pOwn'); } catch (e) { }
    const ses = (window.Compte && Compte.session) ? Compte.session() : null;
    const cx = SV ? (SV.cx || SV.xp || 0) : 0;
    const niv = Math.max(SV ? (SV.cn | 0) : 1, (window.Compte && Compte.niveau) ? Compte.niveau(cx).n : 1);
    const owned = SV && SV.owned ? Object.keys(SV.owned) : [];
    const team = SV && Array.isArray(SV.team) ? SV.team.filter(id => SV.owned && SV.owned[id]).slice(0, 5) : [];
    let power = 0;
    if (pOwn && team.length) {
      for (const id of team) { try { power += pOwn(id) | 0; } catch (e) { } }
    }
    const scr = S && S.screen ? String(S.screen) : 'hub';
    const nom = (ses && ses.nom) || 'Invité';   // sans compte : jamais le pseudo tapé dans l'Arène (voir confidentialite.html)
    return {
      sid: getSid(),
      nom: String(nom).slice(0, 24),
      compte: !!(ses && ses.nom),
      niveau: niv | 0,
      xp: cx | 0,
      dragons: owned.length,
      etape: SV ? (SV.stage | 0) : 0,
      donjon: SV ? (SV.dj | 0) : 0,
      puissance: power | 0,
      ecran: ECRANS[scr] || scr,
      offline: !!offline
    };
  }

  function send(offline) {
    if (!window.Assistance?.autorise('presence')) return;
    const base = serverBase();
    if (!base) return;
    const payload = buildPayload(offline);
    const body = JSON.stringify(payload);
    const url = base + '/api/presence';
    lastSent = Date.now();
    lastKey = payload.nom + '|' + payload.niveau + '|' + payload.ecran;

    if (offline && navigator.sendBeacon) {
      try {
        navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }));
        return;
      } catch (e) { }
    }
    try {
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: !!offline,
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store'
      }).catch(() => { });
    } catch (e) { }
  }

  function tick() {
    if (!window.Assistance?.autorise('presence')) return;
    if (document.hidden) return;
    const now = Date.now();
    const p = buildPayload(false);
    const key = p.nom + '|' + p.niveau + '|' + p.ecran;
    if (now - lastSent >= INTERVAL_MS || (key !== lastKey && now - lastSent >= 5000)) {
      send(false);
    }
  }

  function init(ev) {
    _ = ev;
    if (started) return;
    started = true;
    setTimeout(() => send(false), 1800);
    timer = setInterval(tick, 10000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) setTimeout(() => send(false), 400);
    });
    window.addEventListener('pagehide', () => send(true));
  }

  window.Presence = { init, ping: () => send(false) };
})();
