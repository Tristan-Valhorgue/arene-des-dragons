/* Économie de la collection. Les serments (SV.tr) et fragments d'équipement
   (SV.fr) ne sont pas des éclats de dragon. Pas de compteur par navigateur. */
(() => {
  'use strict';
  const JOUR = 86400000, LOT = 10, PRIX = 40, REPRISES = 3;
  const paliers = new Map([['ignivar',0], ['thalassa',7], ['yggra',14], ['aurea',21], ['umbrielle',30]]);
  const directs = new Set(['kaldera','leviathan','gaia','solarion','noxar']);
  const premium = id => directs.has(id) || !!window.BoutiqueStripe?.OFFERS?.some(o => o.dragonId === id);
  const nombre = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
  const objet = v => v && typeof v === 'object' && !Array.isArray(v);
  const jour = () => Math.floor(Date.now() / JOUR);
  const nouveau = (debut = Date.now()) => ({ debut, jour: jour(), pris: {}, reserve: {}, recharges: {}, reprises: {} });

  function etat(sv) {
    if (!objet(sv.eco)) sv.eco = nouveau();
    const e = sv.eco;
    if (e.debut !== 0 && (!nombre(e.debut) || e.debut > Date.now() + JOUR)) e.debut = Date.now();
    const j = jour();
    if (e.jour > j) e.jour = j;   // date avancée puis remise à l'heure : compteurs gardés aujourd'hui, libérés demain
    if (!nombre(e.jour) || j > e.jour) {
      e.jour = j;
      e.pris = {}; e.recharges = {}; e.reprises = {};
    }
    for (const k of ['pris','reserve','recharges','reprises']) if (!objet(e[k])) e[k] = {};
    return e;
  }
  function migrer(sv, ancien) {
    // Sans date fiable sur les sauvegardes antérieures, conserver leurs accès.
    if (!objet(ancien.eco)) sv.eco = nouveau(0);
    etat(sv);
  }
  function attente(sv, id) {
    if (!paliers.has(id) || sv.owned[id]) return 0;
    const t = etat(sv).debut;
    return t ? Math.max(0, t + paliers.get(id) * JOUR - Date.now()) : 0;
  }
  function delai(sv, id) {
    const ms = attente(sv, id);
    if (!ms) return '';
    const heures = Math.ceil(ms / 3600000);
    return 'Disponible dans ' + (heures >= 48 ? Math.ceil(heures / 24) + ' j' : heures + ' h');
  }
  function quota(sv, id) {
    const e = etat(sv), recharge = !!e.recharges[id];
    const max = recharge ? 2 * LOT : LOT, pris = nombre(e.pris[id]);
    return { max, pris, reste: Math.max(0,max-pris), reserve: nombre(e.reserve[id]), recharge, jour:e.jour };
  }
  function repartir(sv, id, n, retrait = false) {
    const e = etat(sv), q = quota(sv,id);
    const total = retrait ? q.reserve : nombre(n);
    if (!total) return 0;
    // Un dragon déjà au maximum transforme ses doublons en gemmes.
    const part = attente(sv,id) ? 0 : sv.owned[id]?.s >= 5 ? total : Math.min(total,q.reste);
    if (sv.owned[id]?.s < 5 || !sv.owned[id]) e.pris[id] = q.pris + part;
    const solde = retrait ? total-part : q.reserve+total-part;
    if (solde) e.reserve[id] = solde;
    else delete e.reserve[id];
    return part;
  }
  function recharger(sv,id,jourVu) {
    const q = quota(sv,id);
    if (jourVu !== q.jour || q.reste || q.recharge || attente(sv,id) ||
        sv.owned[id]?.s >= 5 || !Number.isFinite(sv.gems) || sv.gems < PRIX) return false;
    sv.gems -= PRIX;
    etat(sv).recharges[id] = 1;
    return true;
  }
  function reprises(sv, mode) {
    return Math.max(0, REPRISES - nombre(etat(sv).reprises[mode]));
  }
  function reprendre(sv, mode) {
    const reste = reprises(sv, mode);
    if (!reste) return false;
    etat(sv).reprises[mode] = REPRISES - reste + 1;
    return true;
  }
  function offre(sv, id, n, prix) {
    if (premium(id) || attente(sv,id) || sv.owned[id]?.s >= 5) return null;
    const q = quota(sv,id);
    if (!q.reste || q.reserve) return null;
    const part = Math.min(q.reste,n);
    return { n:part, prix:Math.ceil(prix*part/n) };
  }
  window.Economie = Object.freeze({ nouveau, migrer, jour, premium, attente, delai, quota, repartir, recharger,
    reprises, reprendre, offre, prix:PRIX, lot:LOT, limite:REPRISES });
})();
