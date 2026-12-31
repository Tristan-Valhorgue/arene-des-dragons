/* Ornements permanents des événements. Le calendrier remet les récompenses.
   Masquer un ornement ne modifie ni sa possession ni le Dernier Serment. */
(() => {
  'use strict';
  const objets = [
    { id: 'miroir', nom: 'Reflet astral', type: 'Apparence du QG', source: 'Le Temple des miroirs' },
    { id: 'titre', nom: 'Fléau de l’Abîme', type: 'Titre', source: 'Le Retour d’Abysmalis' },
    { id: 'banniere', nom: 'Sceau abyssal', type: 'Bannière', source: 'Le Retour d’Abysmalis' }
  ];
  let lire, fenetre;
  const gagne = (sv, id) => sv.ornements?.[id] === 1 || sv.ornements?.[id] === true;
  const porte = (sv, id) => gagne(sv, id) && !sv.ornementsMasques?.[id];
  const drapeau = `<svg class="oe-banniere" viewBox="0 0 42 60" aria-label="Bannière Sceau abyssal" role="img">
    <path d="M4 4h34v42L21 59 4 46Z" fill="#e1ae6d"/>
    <path d="M6 5h30v40L21 56 6 45Z" fill="#290f3c"/>
    <path d="M7 6h27v34L21 51 9 40 14 29Z" fill="#62224d"/>
    <path d="M12 5h17l-3 39-5 7-5-7Z" fill="#a83c55"/>
    <path d="M8 11l9 9 4-6 4 6 9-9-3 12 3 6-7 6 1 4-7 8-7-8 1-4-7-6 3-6Z" fill="#1e102e" stroke="#f8c087" stroke-width="1.5"/>
    <path d="M10 28q11-12 22 0-11 13-22 0Z" fill="#ffb965"/>
    <path d="M21 21l4 7-4 9-4-9Z" fill="#5a193c"/><path d="M21 23l1 5-1 4-1-4Z" fill="#fff6cb"/>
    <path d="M1 4h40" stroke="#ffdda7" stroke-width="4"/><path d="M3 6h36" stroke="#9e6849" stroke-width="2"/>
  </svg>`;
  const prisme = `<svg viewBox="0 0 40 48" aria-hidden="true">
    <path d="M20 2 37 22 20 46 3 22Z" fill="#27457e" stroke="#d7faff" stroke-width="2"/>
    <path d="M20 3 4 22h12Z" fill="#85e5ff"/><path d="M20 3 36 22H16Z" fill="#e3fcff"/>
    <path d="M16 22h20L20 45Z" fill="#9277ef"/><path d="M16 22h10l-6 23Z" fill="#aff7ff"/>
  </svg>`;
  const couronne = `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M4 12l12 10 8-16 8 16 12-10-6 22H10Z" fill="#d2873a" stroke="#ffe2a5" stroke-width="2"/>
    <path d="M24 13l5 11-5 6-5-6Z" fill="#fff1bf"/><path d="M10 39h28" stroke="#ffe3a2" stroke-width="4"/>
  </svg>`;
  const icones = { miroir: prisme, titre: couronne, banniere: drapeau };

  const css = `
  .oe-banniere{width:26px;height:38px;flex:none;display:block}
  .oe-miroir .qg-brand,.oe-miroir .qg-res,.oe-miroir .qg-pin,.oe-miroir .cpuce,
  .oe-miroir .qg-corner .qg-ico,.oe-miroir .qg-modal,.oe-miroir .heroes .por{
    border-color:#a2e8ffb8;background-image:linear-gradient(125deg,#64e3ff31,#1c325b66 44%,#af85ff3b);
    box-shadow:inset 0 1px 3px #d5faff40,0 3px 14px #0413328c}
  .oe-miroir .qg-pin:hover,.oe-miroir .qg-pin:focus-visible{border-color:#eaffff;background-color:#24366c}
  .oe-miroir .qg-brand b,.oe-miroir .qg-mh h2,.oe-miroir .qg-brand small{color:#cffbff}
  .oe-miroir .qg-card,.oe-miroir .qg-pin .qgi{background-color:#7698ff22}
  .oe-miroir .qg-modal{background-color:#0e152bf5}
  .oe-miroir.qg-wrap::before,.oe-miroir.qg-wrap::after{content:"";position:absolute;inset:0 auto 0 0;
    width:min(24%,260px);pointer-events:none;background:
    linear-gradient(122deg,#99fcff35,transparent 34%) top left/100% 45%,
    linear-gradient(52deg,#a499ff4d,transparent 36%) bottom left/100% 45%,
    linear-gradient(transparent 8%,#b1fdff99 34%,#b4a0ffa6 70%,transparent 93%) left/3px 100%;
    background-repeat:no-repeat}
  .oe-miroir.qg-wrap::after{left:auto;right:0;transform:scaleX(-1)}
  .oe-miroir .cpb>i{background:linear-gradient(90deg,#819eff,#91fffc)}
  .cpuce .oe-titre{grid-column:1/-1;font:700 11px/1.1 Inter,system-ui;color:#ffdd9c;
    overflow:hidden;text-overflow:ellipsis;white-space:nowrap;letter-spacing:.1px}
  .cpuce:has(.oe-titre){padding-block:2px}.cpuce .oe-banniere{width:22px;height:32px;margin:0 -4px 0 -3px}
  .cpuce:has(.oe-banniere) .cpt b{max-width:89px}
  .oe-fiche,.oe-apercu{display:flex;align-items:center;gap:12px;width:100%;text-align:left;
    padding:12px 16px;box-sizing:border-box;border-radius:14px;border:1px solid #e8ba764d;
    background:linear-gradient(105deg,#23162eef 15%,#412245bd 58%,#17132942),url(img/menus/dragons.webp) center 40%/cover;
    font:700 15px/1.25 Inter,system-ui;color:#fff4d8}
  .oe-fiche{margin:12px auto;cursor:pointer;max-width:760px}
  .oe-fiche:hover,.oe-fiche:focus-visible,.oe-menu:hover{border-color:#ffdc91}
  .oe-fiche>span,.oe-apercu>span,.oe-choix>span{display:grid;gap:3px;min-width:0}
  .oe-fiche small,.oe-apercu small{font-size:12px;line-height:1.3;color:#f0d7b6}
  .oe-fiche strong{font-size:12px;margin-left:auto;color:#fff4d8;white-space:nowrap}
  .oe-fiche svg,.oe-apercu svg,.oe-choix svg,.oe-menu svg{width:28px;height:36px;flex:none}
  .oe-fiche.oe-reflet,.oe-apercu.oe-reflet{border-color:#97efffb8;color:#e3fcff;
    background:linear-gradient(112deg,#183a61ef,#18336abb 48%,#7549bb52),url(img/menus/dragons.webp) center 40%/cover;
    box-shadow:inset 0 1px 8px #95e9ff35}
  .oe-reflet small{color:#b4edff}
  #oe-dialogue{width:min(490px,94vw);max-height:92vh;padding:0;box-sizing:border-box;overflow:auto;
    overscroll-behavior:contain;color:#fff2db;background:linear-gradient(150deg,#28203c,#131023 80%);
    border:1px solid #e6b96d91;border-radius:20px;box-shadow:0 12px 60px #060218cd;font:600 14px/1.35 Inter,system-ui}
  #oe-dialogue::backdrop{background:#050317cd}
  #oe-dialogue>section{padding:15px;display:grid;gap:10px}
  #oe-dialogue header{display:flex;align-items:center;justify-content:space-between;gap:12px}
  #oe-dialogue h2{margin:0;color:#ffdb9a;font-size:19px;line-height:1.2}
  #oe-dialogue button{padding:6px 12px;min-height:40px;border-radius:10px;border:1px solid #ffffff45;
    background:#382f50;font:700 13px/1.2 Inter,system-ui;color:#fff4dc;cursor:pointer}
  #oe-dialogue button[aria-pressed=true]{color:#ffe7b5;border-color:#ffc6688f;background:#523441}
  #oe-dialogue button[aria-pressed=false]:enabled{background:#ffda8b;color:#2b1523}
  #oe-dialogue button:disabled{background:transparent;color:#cec8de;cursor:default;border:0}
  #oe-dialogue button:hover:enabled{border-color:#ffe5a7}
  #oe-dialogue .oe-choix{display:flex;align-items:center;gap:12px;padding:8px 0;border-top:1px solid #ffffff17}
  .oe-choix>button{margin-left:auto;flex:none}.oe-choix small{font:500 12px/1.3 Inter,system-ui;color:#d0c7e4}
  html.short #oe-dialogue>section{gap:4px;padding:10px 14px}
  html.short #oe-dialogue .oe-apercu,html.short #oe-dialogue .oe-choix{padding-block:5px}
  html.rot #oe-dialogue{position:fixed;left:50%;top:50%;right:auto;bottom:auto;margin:0;
    width:min(490px,calc(var(--vw)*94));max-height:calc(var(--vh)*92);transform:translate(-50%,-50%) rotate(90deg)}
  #oe-dialogue.oe-simple{display:block;position:fixed;inset:50% auto auto 50%;margin:0;transform:translate(-50%,-50%);
    z-index:2147483100;box-shadow:0 0 0 200vmax #050317cd}
  html.rot #oe-dialogue.oe-simple{transform:translate(-50%,-50%)}
  `;

  function apercu(sv, bouton) {
    const reflet = porte(sv,'miroir'), titre = porte(sv,'titre'), banniere = porte(sv,'banniere');
    const details = [reflet ? objets[0].nom : 'QG classique', banniere ? objets[2].nom : ''].filter(Boolean).join(' · ');
    const balise = bouton ? 'button' : 'div';
    return `<${balise} class="${bouton ? 'oe-fiche' : 'oe-apercu'}${reflet ? ' oe-reflet' : ''}" ${bouton ? 'type="button" data-ornements="ouvrir"' : 'aria-live="polite"'}>
      ${banniere ? drapeau : reflet ? prisme : couronne}
      <span><b>${titre ? objets[1].nom : sv.sermentFinal ? 'Gardien des Cinq' : 'Ornements du QG'}</b><small>${details}</small></span>
      ${bouton ? '<strong>Personnaliser ›</strong>' : ''}
    </${balise}>`;
  }

  function pose(app) {
    const sv = lire('SV'), ecran = lire('S').screen;
    if (fenetre && (fenetre.sv !== sv || fenetre.ecran !== ecran)) fermer();
    if (ecran !== 'home' && ecran !== 'compte') return;
    const total = objets.filter(o => gagne(sv, o.id)).length;
    const page = app.querySelector('.qg-wrap,.cpage,.poster,.hub');
    if (!page) return;
    page.classList.toggle('oe-miroir',porte(sv,'miroir'));
    const puce = page.querySelector('.cpuce');
    if (puce) {
      puce.querySelectorAll('.oe-banniere,.oe-titre').forEach(n => n.remove());
      const nom = puce.querySelector('.cpt');
      if (nom && porte(sv,'banniere')) nom.insertAdjacentHTML('beforebegin',drapeau);
      if (nom && porte(sv,'titre')) nom.querySelector('.cpb')?.insertAdjacentHTML('beforebegin',`<span class="oe-titre">${objets[1].nom}</span>`);
    }
    const grille = page.querySelector('#qg-compagnon')?.closest('.qg-modal')?.querySelector('.qg-grid');
    if (grille && !grille.querySelector('.oe-menu')) {
      grille.insertAdjacentHTML('beforeend',`<button type="button" class="qg-card oe-menu" data-ornements="ouvrir">${prisme}<span><b>Ornements</b><small>${total}/3 obtenus</small></span></button>`);
    }
    // Ne jamais reconstruire le profil entier, pour conserver les champs en cours de saisie.
    const carte = page.querySelector('.oe-fiche');
    if (carte) {
      const modele = document.createElement('template');
      modele.innerHTML = apercu(sv,true);
      const contenu = modele.content.firstElementChild;
      carte.className = contenu.className;
      carte.replaceChildren(...contenu.childNodes);
    }
    else if (page.matches('.cpage,.poster')) {
      const point = page.querySelector('.cphead,.cpst,.heroes');
      if (point) point.insertAdjacentHTML('afterend',apercu(sv,true));
      else page.insertAdjacentHTML('beforeend',apercu(sv,true));
    }
  }

  function fermer() {
    if (!fenetre) return;
    const d = fenetre.d;
    fenetre = null;
    if (d.open && d.close) d.close();
    d.remove();
  }

  function ouvrir() {
    if (fenetre) return;
    const sv = lire('SV'), d = document.createElement('dialog');
    fenetre = { d, sv, ecran:lire('S').screen };
    d.id = 'oe-dialogue';
    d.setAttribute('aria-labelledby','oe-heading');
    const choix = objets.map(o => {
      const acquis = gagne(sv,o.id), equipe = porte(sv,o.id);
      return `<div class="oe-choix">${icones[o.id]}
        <span><b id="oe-${o.id}">${o.nom}</b><small>${o.type}${acquis ? '' : ' · '+o.source}</small></span>
        <button type="button" data-equiper="${o.id}" aria-describedby="oe-${o.id}" ${acquis ? 'aria-pressed="'+equipe+'"' : 'disabled'}>
        ${acquis ? equipe ? 'Retirer' : 'Équiper' : 'À gagner'}</button></div>`;
    }).join('');
    d.innerHTML = `<section><header><h2 id="oe-heading">Ornements de la citadelle</h2><button type="button" data-fermer>Fermer</button></header>${apercu(sv,false)}${choix}</section>`;
    d.addEventListener('click',e => {
      if (e.target === d || e.target.closest('[data-fermer]') || lire('SV') !== sv) return fermer();
      const bouton = e.target.closest('[data-equiper]');
      if (!bouton || bouton.disabled) return;
      const id = bouton.dataset.equiper;
      if (!objets.some(o=>o.id===id) || !gagne(sv,id)) return;
      const equiper = !porte(sv,id);
      sv.ornementsMasques = { ...sv.ornementsMasques, [id]:equiper ? 0 : 1 };
      lire('save')();
      bouton.setAttribute('aria-pressed',String(equiper));
      bouton.textContent = equiper ? 'Retirer' : 'Équiper';
      d.querySelector('.oe-apercu').outerHTML = apercu(sv,false);
      pose(document.getElementById('app'));
    });
    d.addEventListener('close',() => { if (fenetre?.d === d) fermer(); });
    document.body.appendChild(d);
    if (d.showModal) d.showModal();
    else { d.classList.add('oe-simple'); d.querySelector('[data-fermer]').focus(); }
  }

  function init(ev) {
    lire = ev;
    if (document.getElementById('oe-css')) return;
    const style = document.createElement('style');
    style.id = 'oe-css'; style.textContent = css;
    document.head.appendChild(style);
    // L’inventaire écoute aussi Échap. Seul le panneau au premier plan doit se fermer.
    window.addEventListener('keydown',e => {
      if (!fenetre || e.key !== 'Escape' || !fenetre.d.contains(document.activeElement)) return;
      e.preventDefault(); e.stopImmediatePropagation(); fermer();
    },true);
    document.addEventListener('click',e => {
      if (!e.target.closest?.('[data-ornements="ouvrir"]:not(:disabled)')) return;
      e.preventDefault(); e.stopPropagation(); ouvrir();
    },true);
  }
  window.OrnementsEvenements = Object.freeze({ init, pose });
})();
