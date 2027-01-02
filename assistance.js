/* Aide et suivi facultatif, indépendants de la sauvegarde du jeu. */
(function () {
  'use strict';
  const V = 362, LIB = 'Bêta v0.1', D = document;
  const PREF = 'arene-options-suivi-v1', COHORTE = 'arene-retours-v1';
  const lire = cle => { try { return JSON.parse(localStorage.getItem(cle)) || {}; } catch (_) { return {}; } };
  const garder = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } };
  let choix = lire(PREF), defaut = '', enCours = false, prochain = 0, prochainRetour = 0, dialog;
  const LEGAL = document.documentElement.dataset.legal === '1';   // règles d'utilisation et conditions de vente : seulement là où ces pages sont publiées (arene-web/liste.py)
  const deja = new Set();
  const api = () => window.Compte?.baseSupport?.() || '';
  const autorise = k => choix[k] === true;
  const jour = () => Math.floor(Date.now() / 86400000);
  const contact = 'support@areneddra.fr';
  async function requete(route, contenu) {
    const origine = api();
    if (!origine) throw Error('local');
    const ctrl = new AbortController(), horloge = setTimeout(() => ctrl.abort(), 9000);
    try {
      const rep = await fetch(origine + route, {
        method: contenu ? 'POST' : 'GET', cache: 'no-store', credentials: 'omit',
        redirect: 'error', referrerPolicy: 'no-referrer', signal: ctrl.signal,
        ...(contenu ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(contenu) } : {})
      });
      if (rep.status === 503 && rep.headers.get('Retry-After')) maintenance(true);
      if (!rep.ok) throw Error(String(rep.status));
      return await rep.json();
    } finally { clearTimeout(horloge); }
  }
  // Aucun texte d'erreur, nom de fichier libre, URL, pseudo, identifiant ni pile d'appels.
  function incident(type, src, ligne) {
    let fichier = String(src || '').split(/[?#]/)[0].split('/').pop();
    const groupe = !fichier || fichier === 'index.html' ? 'jeu' :
      /^guilde/.test(fichier) ? 'guilde' : /aventure|caverne/.test(fichier) ? 'aventure' :
      /^compte/.test(fichier) ? 'compte' : /^boutique/.test(fichier) ? 'boutique' : 'autre';
    const code = type + '/' + groupe + '/' + Math.min(999999, Math.max(0, ligne | 0));
    defaut = code;
    if (!autorise('incidents') || !api() || deja.has(code) || deja.size >= 5) return;
    deja.add(code);
    requete('/api/stats/client', { evenement:type, diagnostic:code, version:V }).catch(() => {});
  }
  window.addEventListener('error', e => {
    if (e.target === window) incident('js', e.filename, e.lineno);
    else if (['LINK','SCRIPT'].includes(e.target?.tagName)) incident('ressource', e.target.src || e.target.href, 0);
  }, true);
  window.addEventListener('unhandledrejection', () => incident('promesse', '', 0));
  async function retour() {
    if (!autorise('retours') || !api() || enCours || D.hidden || !navigator.onLine || Date.now() < prochainRetour) return;
    enCours = true;
    try {
      const enregistrer = async () => {
        if (!autorise('retours')) return;
        const j = jour(), date = lire(COHORTE), origine = Number.isInteger(date.debut) ? date.debut : j;
        const age = j - origine;
        if (![0,1,7,30].includes(age) || date.dernier >= j) return;
        if (!garder(COHORTE,{debut:origine,dernier:j})) return;
        try { await requete('/api/stats/client',{evenement:'j'+age, version:V}); }
        catch (_) {
          // Réessai dans six heures ou à la prochaine ouverture, jamais de file d'attente contenant des données joueur.
          prochainRetour = Date.now()+21600000;
          if (autorise('retours') && lire(COHORTE).dernier === j) garder(COHORTE, date.debut == null ? null : date);
        }
      };
      if (navigator.locks?.request) await navigator.locks.request(COHORTE, enregistrer);
      else await enregistrer();
    } catch (_) {} finally { enCours = false; }
  }
  function maintenance(oui) {
    const b = D.getElementById('ad-interruption');
    if (!oui) { b?.remove(); return; }
    if (!b && D.body) {
      const el = D.createElement('aside');
      el.id = 'ad-interruption'; el.setAttribute('role','status');
      el.innerHTML = '<strong>Maintenance du serveur</strong> Les fonctions en ligne sont suspendues. Garde cette page ouverte pour reprendre la synchronisation. <button data-assistance="etat">Vérifier</button>';
      D.body.append(el);
    }
  }
  async function etat(force) {
    if (!api() || D.hidden || (!force && Date.now() < prochain)) return;
    prochain = Date.now()+300000;
    try {
      const r = await requete('/api/etat');
      if (typeof r.maintenance === 'boolean') maintenance(r.maintenance);
      if (r.maintenance) prochain = Date.now()+Math.min(300,Math.max(30,Number(r.reessayer)||120))*1000;
    } catch (_) {}
  }
  const aideInstall = () => window.Installer ? Installer.texte() : '';
  const bouton = () => '<button class="ad-aide" data-assistance="ouvrir">Aide &amp; support <small>' + LIB + '</small></button>';
  function ouvrir(section) {
    if (!dialog) {
      dialog = D.createElement('dialog'); dialog.id = 'ad-aide'; dialog.setAttribute('aria-labelledby','ad-aide-titre');
      D.body.append(dialog);
      dialog.addEventListener('close',()=>{ dialog.querySelector('#ad-pref-etat').textContent=''; });
      dialog.innerHTML = `<header><div><small>ARÈNE DES DRAGONS · ${LIB}</small><h2 id="ad-aide-titre">Aide &amp; support</h2></div><button aria-label="Fermer" data-assistance="fermer">✕</button></header>
      <div class="ad-corps">
      <details id="ad-bug"><summary>Signaler un bug</summary>
      <form><label>Où as-tu rencontré le problème ?
      <select name="rubrique"><option value="accueil">Accueil et QG</option><option value="combat">Combat</option><option value="aventure">Aventure</option><option value="compte">Compte</option><option value="guilde">Guilde</option><option value="boutique">Boutique</option><option value="autre">Autre</option></select></label>
      <label>Que s’est-il passé ?<textarea name="texte" placeholder="Indique les étapes pour reproduire le problème…" required minlength="10" maxlength="1200" rows="3"></textarea></label>
      <p>Ne joins aucun mot de passe, nom réel ou renseignement bancaire. Le signalement contient ta description, la rubrique et la version du jeu. L’équipe le conserve jusqu’à sa clôture ou pendant 30 jours maximum dans la base active.</p>
      <label id="ad-diagnostic" hidden><input type="checkbox" name="diag"> Joindre le code technique <code></code></label>
      <div class="ad-actions"><button type="submit">Envoyer</button><button type="button" data-assistance="copier">Copier</button></div>
      <p role="status" id="ad-reponse"></p></form></details>
      <details><summary>Installer sur cet appareil</summary><p id="ad-inst"></p><button data-assistance="installer">Installer le jeu</button></details>
      <details><summary>Mes choix de confidentialité</summary>
      <p>Aucun suivi facultatif par défaut. Tu peux modifier tes choix à tout moment. Refuser ne change ni les récompenses ni ta progression.</p>
      <label><input type="checkbox" data-pref="incidents"> Partager les erreurs techniques sans texte ni identifiant</label>
      <label><input type="checkbox" data-pref="retours"> Compter mes retours à 1, 7 et 30 jours après mon accord</label>
      <p>Deux dates restent dans ce navigateur. Seul un compteur par jour et version est envoyé, sans identifiant de joueur. Retirer ton accord efface les deux dates.</p>
      <label><input type="checkbox" data-pref="presence"> Afficher ma présence et ma progression dans le tableau de bord de l’équipe, avec mon pseudo de compte si connecté</label>
      <p role="status" id="ad-pref-etat"></p></details>
      <details><summary>Historique des mises à jour</summary>
      <p><b>Bêta v0.1</b><br>Les films de l’Histoire s’ouvrent chacun à leur étape, la musique accompagne les coffres, les étoiles, les raids et les scènes du Volcan, et le jeu habite maintenant sur areneddra.fr. Une fenêtre prévient quand une nouvelle version est prête.</p>
      <p><b>Le grand rassemblement</b><br>La Boutique passe sous l’Histoire à l’accueil. Événements illustrés, éclats en réserve, aide et signalements arrivent en ligne, avec les dix Seigneurs du Donjon et le chat de guilde. Le film du jeu se regarde dans les Chroniques, les grands moments ont leur musique et leurs sons, et le jeu s’installe sur l’écran d’accueil.</p>
      <p><b>Les défis du calendrier</b><br>Six défis hebdomadaires et quatre mensuels en rotation. Prépare les dragons requis, défends la Citadelle et affronte Abysmalis.</p>
      <p><b>La collection</b><br>Éclats en réserve, offres progressives, médailles de première victoire et événements renforcés.</p>
      <p><b>Avant-première</b><br>Support, signalements, gestion de la confidentialité et aide à l’installation.</p>
      <p><b>Les créatures prennent vie</b><br>Les dragons anticipent leurs attaques. Les ennemis ont de nouveaux appuis et les ailes accompagnent les virages.</p>
      <p><b>La naissance de Braséro</b><br>Ouverture revisitée, scellement d’Abysmalis et reconstruction progressive du QG.</p></details>
      <nav><a target="_blank" rel="noopener" href="confidentialite.html">Confidentialité</a><a target="_blank" rel="noopener" href="cgv.html">Conditions de vente</a>${LEGAL ? '<a target="_blank" rel="noopener" href="cgu.html">Règles d’utilisation</a>' : ''}</nav>
      </div>`;
      dialog.querySelector('form').addEventListener('submit', envoyer);
      dialog.addEventListener('change', changer);
      dialog.addEventListener('keydown',e=>e.stopPropagation());
      if (contact) {
        const a = D.createElement('a'); a.href='mailto:'+contact; a.textContent=contact;
        dialog.querySelector('nav').prepend(a);
      }
    }
    const form=dialog.querySelector('form');
    form.elements.diag.checked=false;
    dialog.querySelector('#ad-diagnostic').hidden=!defaut;
    dialog.querySelector('#ad-diagnostic code').textContent=defaut;
    dialog.querySelector('#ad-inst').textContent=aideInstall();
    dialog.querySelector('[data-assistance=installer]').hidden=!window.Installer || !Installer.possible();
    for (const x of dialog.querySelectorAll('[data-pref]')) x.checked=autorise(x.dataset.pref);
    if(section==='bug')dialog.querySelector('#ad-bug').open=true;
    if (!dialog.open) dialog.showModal();
  }
  function changer(e) {
    const el=e.target,k=el.dataset.pref;
    if(!k)return;
    const suivant={...lire(PREF),[k]:el.checked};
    const ok=garder(PREF,suivant);
    if (ok || !el.checked) choix=suivant;
    else el.checked=false;
    if (!autorise('retours')) garder(COHORTE,null);
    else if (k==='retours') retour();
    dialog.querySelector('#ad-pref-etat').textContent=ok?'Choix enregistré.':'Stockage indisponible. Le choix ne pourra pas être mémorisé.';
  }
  function rapport(f) {
    return {rubrique:f.elements.rubrique.value,texte:f.elements.texte.value.trim(),version:V,
      diagnostic:f.elements.diag.checked ? dialog.querySelector('#ad-diagnostic code').textContent : ''};
  }
  async function envoyer(e) {
    e.preventDefault();
    const f=e.target, b=f.querySelector('[type=submit]'), p=f.querySelector('#ad-reponse');
    if (b.disabled) return;
    const info=rapport(f);
    if(info.texte.length<10){p.textContent='Décris le problème en dix caractères au moins.';return;}
    b.disabled=true; p.textContent='Envoi en cours…';
    try {
      const r=await requete('/api/support',info);
      if (!/^[a-f0-9]{16}$/.test(r.reference)) throw Error('réponse');
      p.textContent='Signalement reçu. Référence '+r.reference+'. Merci !';
      if (rapport(f).texte===info.texte) f.reset();
    } catch(err) {
      p.textContent=err.message==='429'?'Limite de signalements atteinte. Réessaie plus tard.':err.message==='404'?'L’envoi direct n’est pas encore ouvert. Touche Copier, puis envoie ton texte à '+contact+'.':'Envoi non confirmé. Copie ton texte pour le conserver ou réessaie plus tard.';
    } finally { b.disabled=false; }
  }
  D.addEventListener('click',async e=>{
    const a=e.target.closest?.('[data-assistance]')?.dataset.assistance;
    if(!a)return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (a==='ouvrir'||a==='bug') ouvrir(a);
    if (a==='fermer') dialog.close();
    if (a==='etat') etat(true);
    if (a==='copier') {
      const f=dialog.querySelector('form'), r=rapport(f), p=dialog.querySelector('#ad-reponse');
      try { await navigator.clipboard.writeText(['Arène '+LIB+' ('+V+')',r.rubrique,r.texte,r.diagnostic].join('\n'));p.textContent='Rapport copié.'; }
      catch (_) { f.elements.texte.select(); p.textContent='Texte sélectionné. Utilise Copier sur ton appareil.'; }
    }
    if (a==='installer' && window.Installer) { dialog.close(); Installer.demande(); }
  },true);
  window.addEventListener('storage',e=>{ if (!e.key || e.key===PREF) choix=lire(PREF); });
  window.addEventListener('DOMContentLoaded',()=>{
    const check=()=>{etat(false);retour();};
    setTimeout(check,4500);
    window.addEventListener('online',check);
    D.addEventListener('visibilitychange',()=>{if(!D.hidden) check();});
    setInterval(()=>{if(!D.hidden){etat(false);if(autorise('retours'))retour();}},60000);
  });
  window.Assistance={bouton,autorise,maintenance,ouvrir};
})();
