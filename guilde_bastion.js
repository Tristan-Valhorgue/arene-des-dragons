/* Activité de guilde. Le serveur arbitre les contributions et l'attribution du coffre. */
(() => {
  'use strict';
  const route = '/api/guilde/bastion';
  let courant, visible = () => false;

  function contexte() {
    const vue = window.Guilde?._etat()?.srv.v, g = vue?.guilde;
    const nom = window.Compte?.session()?.nom;
    const cle = g && nom && Compte.enLigne() && vue.moi?.nom?.toLowerCase() === nom.toLowerCase()
      ? JSON.stringify([nom, g.nom, g.code, g.cree]) : null;
    if (courant?.cle !== cle) {
      clearTimeout(courant?.timer);
      courant = cle ? {cle, data:null, info:'', prochain:0, seq:0} : null;
    }
    return courant;
  }

  function actif() {
    return visible() && !document.hidden && !window.Guerre?.actif();
  }
  function programmer(c, ms) {
    clearTimeout(c.timer);
    c.prochain = Date.now() + ms;
    c.timer = setTimeout(() => {
      c.timer = null;
      if (c === courant && actif()) actualiser();
    }, ms);
  }
  function erreur(e) {
    return [404,405].includes(e?.st) ? 'Le suivi collectif est indisponible sur ce serveur.'
      : e?.msg || e?.message || 'Connexion interrompue. Nouvelle tentative automatique.';
  }
  async function actualiser() {
    const c = contexte();
    if (!c || !actif() || c.ecriture || c.lecture) return;
    if (c.prochain > Date.now()) {
      if (c.timer) return;
      programmer(c, c.prochain - Date.now());
      return;
    }
    const seq = ++c.seq;
    c.lecture = true;
    try {
      const d = await Compte.appel('GET', route);
      if (c !== contexte() || c.seq !== seq) return;
      if (!d?.clan || !Array.isArray(d.membres) || !Array.isArray(d.historique))
        throw Error('Activité collective indisponible.');
      c.data = d;
      c.info = '';
    } catch (e) {
      if (c === contexte() && c.seq === seq) c.info = erreur(e);
    } finally {
      if (c === courant && c.seq === seq) {
        c.lecture = false;
        programmer(c, c.relire ? 500 : 20000);
        c.relire = false;
        if (actif()) Guilde.redessine();
      }
    }
  }

  function synchronise() {
    if (!courant || !actif()) return;
    const c = contexte();
    if (!c || c.ecriture) return;
    if (c.lecture) c.relire = true;
    else programmer(c, 500);
  }
  async function modifier(options) {
    const c = contexte(), d = c?.data;
    if (!d || c.ecriture) throw Error('Attends la synchronisation du bastion.');
    c.ecriture = true;
    c.lecture = false;
    c.seq++;
    c.info = '';
    try {
      if (options) {
        const {message, couleur, embleme} = options;
        if (Guilde._etat().srv.v.moi.role !== 'chef') throw Error('Action réservée au chef.');
        await Compte.appel('POST', route, {clan:d.clan, action:'personnaliser', message, couleur, embleme});
        Object.assign(d, {message:message.trim(), couleur, embleme});
      } else {
        if (d.recu) throw Error('Coffre déjà reçu cette semaine.');
        await Compte.coffreGuilde(d.clan, d.semaine);
        d.recu = true;
      }
    } catch (e) {
      c.info = erreur(e);
      throw Error(c.info);
    } finally {
      c.ecriture = false;
      if (c === contexte()) {
        programmer(c, 1000);
        if (actif()) Guilde.redessine();
      }
    }
  }
  window.Bastion = {
    init(fn) { visible = () => fn() === 'guilde' },
    etat: () => contexte()?.data || null, info: () => contexte()?.info || '',
    actualiser, synchronise, personnaliser: modifier, coffre: () => modifier(null)
  };
  document.addEventListener('visibilitychange', () => { if (actif()) actualiser() });
})();
