/* Défis du calendrier. Les paliers et leurs compositions sont propres à la rotation UTC. */
(() => {
  'use strict';
  const JOUR = 86400000, ROM = ['I','II','III'];
  const semaines = 2973; // lundi 28 décembre 2026, première paire
  const lignes = [
    // Clé, tour, nom, décor, couleur, consigne, recrues, rares, vétérans, légendaires.
    ['fournaise',0,'La Fournaise éternelle','volcan','#ff9965',
      'Survis aux cinq vagues. Aucun soin automatique entre les vagues.',
      'brasero scorie fumerolle','pyroclaste remous','ignis calcine','ignivar cendrelys pyrrhos kaldera'],
    ['siege',0,'Le Siège de la Citadelle','cieux','#ffd071',
      'Repousse les trois vagues de l’armée d’Abysmalis. Chaque palier défendu rapporte un point à ta guilde.',
      'rocaille clairon lueur','prisme fulgur','gnomon aurore orfeo','aurea celeste astrae solarion'],
    ['naufrage',1,'Le Naufrage des Brisants','plage','#6ee7fb',
      'Tiens dix tours alliés ou élimine les assaillants. Le Harponneur et le Forban retirent chacun 25 % de coque par tour.',
      'maelstrom bruine','corail givrelame remous','abysse orfeo','thalassa nerys nacrelune thalweg leviathan'],
    ['marche',1,'La Marche des oubliés','nuit','#dbadff',
      'Seuls les dragons communs et rares peuvent combattre. Terrasse Nocturne et sa troupe.',
      'suie sylve bouture','miasme nocturne hantise','lierre mycelia prisme','rocaille scorie lueur'],
    ['foret',2,'La Forêt maudite','foret','#97e7a5',
      'Élimine Ronce et Lierre. À la fin de chacun de leurs tours, ils rendent 12 % de ses PV à Sylvanok.',
      'sylve ronce bouture','mycelia lierre','sequoia ossuaire','yggra mordeseve sylvaris gaia'],
    ['tempete',2,'La Tempête céleste','cieux','#93bbff',
      'Tous les dix tours alliés, Fulgur frappe toute ton équipe à hauteur de 85 % de ses PV maximum. Protège-la ou abats-le avant.',
      'lueur suie clairon','fulgur hantise nocturne','orfeo ossuaire','erebe nihil simulacre umbrielle noxar'],
    ['abys',0,'Le Retour d’Abysmalis','nuit','#ff9983',
      'Brise la garde impériale, affronte le chasseur puis sa forme draconique. Chaque palier contribue à la victoire mondiale.',
      'brasero suie rocaille','nocturne miasme fulgur','aurore ossuaire sequoia','nihil astrae erebe'],
    ['eclipse',1,'L’Éclipse des cinq clans','nuit','#d9afff',
      'Survis aux duels successifs contre Pyrrhos, Nérys, Sylvaris, Astraé et Nihil.',
      'sylve fumerolle clairon','fulgur lierre corail','calcine abysse orfeo','astrae pyrrhos sylvaris'],
    ['miroirs',2,'Le Temple des miroirs','glacier','#87e7ec',
      'Compose une équipe de cinq. Les reflets copient niveaux, étoiles et modules, avec davantage de vie et d’attaque.',
      'maelstrom lueur scorie','prisme remous pyroclaste','gnomon ignis ossuaire','simulacre thalweg celeste'],
    ['guerre',3,'La Guerre des anciens','volcan','#f6c37c',
      'Trois batailles, trois équipes de cinq. Un dragon victorieux ne peut plus combattre pendant cette rotation.',
      'brasero ronce rocaille','givrelame pyroclaste miasme','sequoia calcine orfeo','nerys pyrrhos yggra']
  ];
  const defis = lignes.map(([cle,tour,name,env,col,objectif,...groupes],i) => ({
    id:'s_'+cle, cle, tour, name, env, art:'img/evenements/s_'+cle+'.webp', col, objectif,
    mensuel:i>=6, tiers:3, cat:'saison', groupes:groupes.map(g=>g.split(' '))
  }));
  const parId = id => defis.find(e=>e.id===id);
  const mod = (a,b) => (a%b+b)%b;
  const iso = t => new Date(t).toISOString().slice(0,10);
  const date = t => new Date(t).toLocaleDateString('fr-FR',{day:'numeric',month:'short',timeZone:'UTC'});
  const periode = (e,maintenant=Date.now()) => {
    let debut, fin, tour;
    if (e.mensuel) {
      const d = new Date(maintenant), m = d.getUTCMonth() + 1;
      const mois = m + mod(e.tour-m,4);
      debut = Date.UTC(d.getUTCFullYear(),mois-1,1);
      fin = Date.UTC(d.getUTCFullYear(),mois,1);
      tour = ((d.getUTCFullYear()-2026)*12 + mois-12-e.tour)/4;
    } else {
      const s = Math.floor((maintenant/JOUR-4)/7);
      const lundi = s + mod(e.tour-s,3);
      debut = (4 + lundi*7)*JOUR;
      fin = debut + 7*JOUR;
      tour = (lundi-semaines-e.tour)/3;
    }
    return {debut,fin,cycle:iso(debut),tour,actif:debut<=maintenant && maintenant<fin};
  };
  function requis(e,p,i) {
    const [a,b,c,d] = e.groupes.map(g=>g[mod(p.tour,g.length)]);
    const ids = e.cle==='guerre' ? [[a],[b,c],[d,'mycelia','aurore']][i] : [[a],[a,b],[b,c,d]][i];
    return {ids, niv:(e.mensuel?20:10)+20*i, etoiles:i, min:['guerre','miroirs'].includes(e.cle)?5:3};
  }
  const lots = {
    fournaise:[{pyroclaste:4},{ignis:6},{kaldera:8}],
    naufrage:[{pearl:12,steel:30},{pearl:20,steel:60},{pearl:35,steel:100}],
    foret:[{mycelia:4},{sequoia:6},{gaia:8}],
    tempete:[{gems:8},{gems:12},{gems:20}],
    siege:[{steel:25},{pearl:20},{or:1}],
    marche:[{gold:750},{argent:1},{legende:1}],
    eclipse:[{or:1},{legende:1},{magique:1}],
    miroirs:[{pearl:20},{gems:20},{miroir:1,or:1}],
    guerre:[{celeste:5},{erebe:7},{kaldera:5,leviathan:5,gaia:5}],
    abys:[{steel:60},{titre:1,gems:20},{banniere:1,legende:1}]
  };
  const monnaies = {gold:'or',gems:'gemmes',pearl:'perles',steel:'acier'};
  const coffres = {argent:'coffre d’argent',or:'coffre d’or',legende:'coffre légendaire',magique:'coffre mythique'};
  const tenues = {miroir:'Apparence « Reflet astral »',titre:'Titre « Fléau de l’Abîme »',banniere:'Bannière « Sceau abyssal »'};
  const bonus = {siege:'150 jetons de guilde',abys:'1 coffre mythique'};
  let lire, st, vueDefi;
  const init = (ev,etat,ui) => { lire=ev; st=etat; vueDefi=ui };
  const sv = () => lire('SV');
  const nom = id => lire('byId')(id).name;
  const selection = () => parId(st.sel);
  const sauver = () => lire('save')();
  const montrer = (haut=false) => { lire('render')(); if (haut) lire('scTop')() };
  const titre = (e,p) => p.actif ? 'Jusqu’au '+date(p.fin-1) : 'Dès le '+date(p.debut);
  const etiquette = e => e.mensuel ? 'Mensuel' : 'Hebdo';
  const tarif = (e,i) => Object.entries(lots[e.cle][i]).map(([k,n]) =>
    tenues[k] || n+' '+(monnaies[k] || coffres[k] || 'éclats · '+nom(k))).join(' · ');
  function payer(e,i) {
    const s=sv(), texte=[];
    for (const [k,n] of Object.entries(lots[e.cle][i])) {
      if (monnaies[k]) s[k]=(s[k]||0)+n;
      else if (coffres[k]) { s.chests ||= {}; s.chests[k]=(s.chests[k]||0)+n }
      else if (tenues[k]) { s.ornements ||= {}; s.ornements[k]=1 }
      else {
        const avant = Economie.quota(s,k).reserve, gems = s.gems;
        const message = lire('addSh')(k,n);
        const reserve = Economie.quota(s,k).reserve-avant;
        if (reserve) texte.push(nom(k)+' · '+reserve+' en réserve dans Mes dragons');
        if (s.gems > gems) texte.push('Doublons convertis · +'+(s.gems-gems)+' gemmes');
        else if (message && reserve<n) texte.push(message);
      }
    }
    return [tarif(e,i),...texte];
  }

  // Consulter une rotation à venir ne doit jamais effacer les victoires du cycle précédent.
  function progression(e,p) {
    const ancien=sv().evt?.saisons?.[e.cle];
    if (ancien?.cycle===p.cycle && Number.isInteger(ancien.niveau) && ancien.niveau>=0 && ancien.niveau<=3) return ancien;
    return {cycle:p.cycle,niveau:0,equipes:[],choix:{}};
  }
  function inscrire(e,p) {
    const s=sv(), d=progression(e,p);
    s.evt ||= {}; s.evt.saisons ||= {};
    d.choix ||= {}; d.equipes ||= [];
    s.evt.saisons[e.cle]=d;
    return d;
  }
  const dejaPasse = (e,p) => (sv().evt?.saisons?.[e.cle]?.cycle || '') > p.cycle;
  function admis(e,p,i,d,trier=true) {
    const exclus=new Set();
    if(e.cle==='guerre'){
      for(let j=0;j<i;j++) for(const id of d.equipes?.[j]||[]) exclus.add(id);
      // Garder les prochains capitaines disponibles, même avec la sélection automatique.
      for(let j=i+1;j<3;j++) for(const id of requis(e,p,j).ids) exclus.add(id);
    }
    const s=sv();
    const ids=lire('R').filter(c=>!c.npc && s.owned[c.id] && !exclus.has(c.id)
      && (e.cle!=='marche' || c.rar==='C' || c.rar==='R')).map(c=>c.id);
    if(!trier)return ids;
    const force=lire('pOwn'), puissances=new Map(ids.map(id=>[id,force(id)]));
    return ids.sort((a,b)=>puissances.get(b)-puissances.get(a));
  }
  function equipe(e,p,i,d,choix=d.choix?.[i],dispo=admis(e,p,i,d,!Array.isArray(choix))) {
    const obliges=requis(e,p,i).ids.filter(id=>dispo.includes(id));
    const souhaits=Array.isArray(choix)?choix:dispo;
    const ids=[...new Set(souhaits)].filter(id=>dispo.includes(id));
    const libres=ids.filter(id=>!obliges.includes(id)).slice(0,5-obliges.length);
    return [...new Set([...ids.filter(id=>obliges.includes(id)||libres.includes(id)),...obliges])];
  }
  function pret(id,r) {
    const o=sv().owned[id];
    return o && o.l>=r.niv && (o.s||0)>=r.etoiles;
  }
  function erreur(e,p,i,d,ids) {
    if(!p.actif) return 'Ouverture le '+date(p.debut)+' à 0 h UTC.';
    if(dejaPasse(e,p)) return 'La date de cette partie est plus récente que celle de l’appareil.';
    if(i<d.niveau) return 'Récompense déjà obtenue pour cette rotation.';
    if(i>d.niveau) return 'Gagne d’abord le palier '+ROM[i-1]+'.';
    const r=requis(e,p,i), manque=r.ids.filter(id=>!ids.includes(id)||!pret(id,r));
    if(manque.length) return 'À préparer · '+manque.map(nom).join(', ');
    if(ids.length<r.min) return 'Choisis au moins '+r.min+' dragons différents.';
    const dispo=admis(e,p,i,d,false);
    if(ids.length>5 || new Set(ids).size!==ids.length || ids.some(id=>!dispo.includes(id))) return 'Composition non admissible.';
    return '';
  }
  function nouveaux(marquer=false) {
    let n=0;
    for(const e of defis){
      const p=periode(e);
      if(!p.actif) continue;
      const d=progression(e,p), i=d.niveau;
      if(i===3 || d.vu===i) continue;
      const r=requis(e,p,i);
      if(!r.ids.every(id=>pret(id,r)) || admis(e,p,i,d,false).length<r.min) continue;
      if(marquer) inscrire(e,p).vu=i;
      n++;
    }
    return n;
  }

  // Les points communs et la prime sont lus sur le serveur. Aucun gain collectif local.
  let suivi;
  const enLigne = () => !!window.Compte?.enLigne?.();
  function contexte(e,p) {
    const s=sv(), compte=window.Compte?.session?.()?.nom, cle=e.id+'|'+p.cycle+'|'+compte;
    if(suivi?.s!==s || suivi.cle!==cle) suivi={s,cle,id:e.cle,cycle:p.cycle,info:'',date:0};
    return suivi;
  }
  function message(err){
    if([404,405].includes(err?.st)) return 'Le suivi collectif n’est pas encore disponible sur ce serveur.';
    return err?.msg || err?.message || 'Échec de la synchronisation. Réessaie dans un instant.';
  }
  const visible = c => c===suivi && c.s===sv() && lire('S').screen==='evt' &&
    selection()?.cle===c.id && periode(selection()).cycle===c.cycle && enLigne();
  async function actualiser(c,retirer=false){
    if(!visible(c)||c.busy) return;
    if(retirer && !(c.data?.moi && !c.data.pris && c.data.total>=c.data.objectif)) return;
    c.busy=true; c.info=''; c.date=Date.now();
    try{
      if(retirer){
        await Compte.primeEvenement(c.id,c.cycle);
        c.data.pris=true;
        c.info='Récompense reçue · '+bonus[c.id];
      }else{
        const r=await Compte.appel('GET','/api/evenements/collectif?id='+c.id);
        if(r?.id!==c.id || r.cycle!==c.cycle || !Number.isSafeInteger(r.total) || !Number.isInteger(r.objectif) || r.objectif<1)
          throw Error('Calendrier du serveur différent. Vérifie la date de ton appareil.');
        c.data=r;
      }
    }catch(err){
      c.info=message(err);
      if(!retirer)c.data=null;
      if(err?.code==='deja_recu'&&c.data)c.data.pris=true;
    }finally{
      c.busy=false;
      if(visible(c)){
        if(c.relire){c.relire=false;return actualiser(c)}
        montrer();
      }
    }
  }
  function synchronise(){
    const e=selection();
    if(!e||!bonus[e.cle]||!enLigne()||lire('S').screen!=='evt') return;
    const p=periode(e), c=contexte(e,p);
    if(!p.actif || (c.data?.moi||0)>=progression(e,p).niveau) return;
    if(c.busy) c.relire=true;
    else actualiser(c);
  }
  function collectif(e,p,d){
    const prime=bonus[e.cle];
    if(!prime)return '';
    const c=contexte(e,p), enJeu=p.actif&&enLigne();
    if(enJeu&&!c.busy&&(!c.date||Date.now()-c.date>30000))queueMicrotask(()=>actualiser(c));
    const r=enJeu?c.data:null, objectif=r?.objectif||(e.cle==='siege'?4:12);
    const ok=r&&r.total>=objectif&&r.moi&&!r.pris;
    const demande=e.cle==='siege'?'Ta guilde':'Le royaume';
    const nonConnecte=e.cle==='siege'?'Rejoins une guilde en ligne pour partager tes points.':'Connecte ton compte pour contribuer au total mondial.';
    return `<section class="cal-coop"><div><b>${demande} · ${r?r.total:'–'} / ${objectif} points</b>
      <p>${prime} · 1 point par palier, 3 par joueur. ${r?'Ta contribution · '+r.moi+'/3.':''}</p>
      ${r?`<progress max="${objectif}" value="${Math.min(r.total,objectif)}" aria-label="Objectif collectif"></progress>`:''}
      <small>${!p.actif?'Valide un palier puis réclame la prime pendant la rotation.':!enJeu?nonConnecte:
      lire('esc')(c.info || (c.busy||!c.date?'Synchronisation…':r?.pris?'Prime déjà reçue.':r?.moi<d.niveau?'Paliers en attente de synchronisation.':!r?.moi?'Valide un palier pour réclamer la prime.':r.total<objectif?'La prime se réclame ici dès '+objectif+' points, avant la fin de la rotation.':'Réclame la prime avant la fin de la rotation.'))}</small></div>
      ${enJeu&&!r?.pris?`<button class="btn ${ok?'':'ghost'}" data-x="evt:saison:${ok?'prime':'actu'}" ${c.busy?'disabled':''}>${ok?'Réclamer':'Actualiser'}</button>`:''}</section>`;
  }

  // Le calendrier conserve la progression et les prérequis. Les affiches
  // des deux familles d’épreuves sont composées par le même écran.
  const promesses = {
    fournaise:['Survie','Cinq vagues sans récupération automatique.'],
    siege:['Guilde','Défends les remparts avec ta guilde.'],
    naufrage:['Escorte','Ramène le navire à bon port en dix tours.'],
    marche:['Sélection','Seuls les dragons communs et rares sont admis.'],
    foret:['Traque','Tranche les racines qui régénèrent Sylvanok.'],
    tempete:['Orage','Affronte Fulgur avant la décharge.'],
    abys:['Défi mondial','Brise la garde impériale et affronte les deux visages d’Abysmalis.'],
    eclipse:['Défi des clans','Enchaîne cinq duels face aux Seigneurs des clans.'],
    miroirs:['Reflets','Affronte une réplique plus puissante de ta propre équipe.'],
    guerre:['Conquête','Trois batailles, quinze dragons. Mène une équipe différente sur chaque front.']
  };
  const pictos = {gold:'res_gold',pearl:'res_pearl',steel:'res_steel',gems:'res_gem',
    argent:'sh_chest_argent',or:'sh_chest_or',legende:'sh_chest_legende',magique:'sh_chest_magique',
    banniere:'qg_guilde',titre:'rank_legende',miroir:'qg_sanctuaire'};
  const iconeLot = (e,i) => pictos[Object.keys(lots[e.cle][i])[0]] || 'sh_frag_0';
  function cartes(){
    const ordre=defis.map(e=>({e,p:periode(e)})).sort((a,b)=>a.p.debut-b.p.debut);
    return ordre.map(({e,p})=>{
      const d=progression(e,p), i=Math.min(2,d.niveau), r=requis(e,p,i);
      const [genre,accroche]=promesses[e.cle];
      const groupe=!!bonus[e.cle];
      return {
        e, ouvert:p.actif, quand:titre(e,p), genre, accroche, atteint:d.niveau,
        ids:d.niveau===3?[]:r.ids, requis:r.ids.map(nom).join(', '),
        prime:groupe?bonus[e.cle]:tarif(e,2),
        legende:groupe?(e.cle==='siege'?'Prime de guilde':'Prime mondiale'):'Palier III',
        icone:groupe?(e.cle==='siege'?'res_guild_tok':'sh_chest_magique'):iconeLot(e,2)
      };
    });
  }

  function source(id){
    if(['cendrelys','mordeseve','nacrelune'].includes(id))return 'À libérer sur la Côte';
    if(['kaldera','leviathan','gaia','solarion','noxar'].includes(id))return ({
      kaldera:'Éveil de Kaldera',leviathan:'Appel du Léviathan',gaia:'Cœur de Gaïa',
      solarion:'Couronne de Céleste · IV',noxar:'Trône d’Érèbe · IV'
    })[id];
    if(window.Camps?.isChamp?.(id)) return 'Épreuves légendaires';
    if(lire('LEG').includes(id))return Economie.delai(sv(),id)||'Boutique · perles';
    const c=lire('byId')(id);
    return c.rar==='C'?'Coffres et événements élémentaires':c.rar==='L'?'Coffres légendaires et mythiques':'Coffres et boutique d’éclats';
  }
  function preparation(e,p,i,d,r,ids,libres,termine) {
    const s=sv(), pic=vueDefi.portrait, par=lire('byId');
    const requisHtml=r.ids.map(id=>{
      const o=s.owned[id],ok=pret(id,r);
      return `<button class="cal-requis ${ok?'pret':''}" data-defi="1" data-view="${id}">
        ${pic(par(id))}<span><b>${nom(id)} ${ok?'✓':''}</b>
        <small>${o?'Niv. '+o.l+' · '+(o.s||0)+'★'+(ok?'':' · Améliorer'):source(id)}</small></span></button>`;
    }).join('');
    const niveau=`Niv. ${r.niv} min.${r.etoiles?' · '+r.etoiles+'★ min.':''}`;
    const victoire=d.equipes?.[i]||[];
    const selection=ids.map((id,j)=>`<button class="cal-slot" data-x="evt:saison:chef:${id}" title="Nommer chef">
      ${pic(par(id))}<b>${nom(id)}</b><small>${j===0?'Chef':r.ids.includes(id)?'Imposé':'Niv. '+s.owned[id].l}</small></button>`).join('');
    const choix=libres.map(id=>{
      const pos=ids.indexOf(id), obligatoire=r.ids.includes(id);
      return `<button class="evt-pk${pos>=0?' on':''}" data-x="evt:saison:choix:${id}"${obligatoire?' disabled':''}>
        ${pos>=0?`<span class="evt-pk-ord">${obligatoire?'Imposé':pos===0?'Chef':pos+1}</span>`:''}
        ${pic(par(id))}<b>${nom(id)}</b><small>Niv. ${s.owned[id].l} · ${s.owned[id].s||0}★</small></button>`;
    }).join('');
    return `<section class="cal-prep">
      <div class="cal-entete"><h2>Dragons imposés</h2><b>${niveau}</b></div>
      <div class="cal-obliges">${requisHtml}</div>
      ${termine?`<h3>Victoire · palier ${ROM[i]}</h3><p>${victoire.map(nom).join(' · ')}</p>`:`
      ${e.cle==='guerre'?`<p class="cal-rappel">${d.niveau?'Déjà engagés · '+(d.equipes||[]).flat().map(nom).join(', ')+'. ':''}Les dragons imposés aux prochains paliers sont réservés.</p>`:''}
      <div class="cal-entete"><h2>Mon équipe · ${ids.length}/5</h2>
        <div><button class="btn ghost" data-x="evt:saison:auto">Meilleurs</button>
        <button class="btn ghost" data-x="evt:saison:vider">Retirer les renforts</button></div></div>
      <div class="cal-slots">${selection}${'<div class="cal-vide" aria-hidden="true">+</div>'.repeat(5-ids.length)}</div>
      <small>Choisis ton chef dans l’équipe. ${r.min===5?'Cinq dragons requis.':'Trois dragons minimum.'}</small>
      ${ids.length&&window.Camps?Camps.barre('evt',ids):''}
      <div class="evt-picks" data-lineup="${ids.join(',')}">${choix}</div>`}
    </section>`;
  }

  function vue(){
    const e=selection(), p=periode(e), d=progression(e,p), i=st.tier;
    const r=requis(e,p,i), termine=i<d.niveau, libres=admis(e,p,i,d), ids=equipe(e,p,i,d,undefined,libres);
    const probleme=erreur(e,p,i,d,ids);
    const paliers=[0,1,2].map(j=>{
      const requisPalier=requis(e,p,j), noms=requisPalier.ids.map(nom).join(', ');
      const etat=j<d.niveau?'ok':j>d.niveau?'cadenas':'defis';
      return `<button class="cal-palier" data-x="evt:saison:palier:${j}" aria-pressed="${i===j}">
        <span>${vueDefi.signe(etat)} Palier ${ROM[j]}<span>${j<d.niveau?'Validé':j>d.niveau?'Verrouillé':p.actif?'En cours':'À venir'}</span></span>
        <b>${vueDefi.iconeLot(iconeLot(e,j))}${tarif(e,j)}</b>
        <small>${noms} · niv. ${requisPalier.niv}${requisPalier.etoiles?' · '+requisPalier.etoiles+'★':''}</small></button>`;
    }).join('');
    const niveau=e.cle==='miroirs'?'Reflets de ton équipe':'Adversaires · niv. '+(e.mensuel?[35,60,85]:[25,50,78])[i];
    const periodeTexte=etiquette(e)+' · du '+date(p.debut)+' au '+date(p.fin-1)+' · UTC';
    const notes=`<span>${niveau}</span><span>Butin unique par palier</span><span>Défaite gratuite</span>`;
    return vueDefi.entete(e,periodeTexte,e.objectif,notes)+`
      <div class="cal-paliers">${paliers}</div>
      ${collectif(e,p,d)}
      ${e.cle==='miroirs'&&sv().ornements?.miroir || e.cle==='abys'&&sv().ornements?.titre?'<button class="btn ghost" data-ornements="ouvrir">Mes ornements</button>':''}
      ${preparation(e,p,i,d,r,ids,libres,termine)}
      <footer class="cal-action" aria-live="polite">
        <span>${lire('esc')(st.toast||probleme||'Équipe prête · palier '+ROM[i])}</span>
        ${(termine||i>d.niveau)&&d.niveau<3?`<button class="btn big" data-x="evt:saison:palier:${d.niveau}">Palier ${ROM[d.niveau]}</button>`:
        `<button class="btn big" data-x="evt:saison:combat:${e.id}:${p.cycle}:${i}" ${probleme?'disabled':''}>${vueDefi.signe(termine?'ok':'defis')} ${termine?'Butin reçu':'Combattre · '+ROM[i]}</button>`}
      </footer>
    </main>`;
  }

  function appliquer(choix) {
    const e=selection();
    if(!e||lire('S').screen!=='evt')return;
    const p=periode(e);
    if(dejaPasse(e,p))return;
    const d=inscrire(e,p), i=st.tier;
    if(i<d.niveau)return;
    st.toast='';
    d.choix[i]=equipe(e,p,i,d,choix);
    sauver(); montrer();
  }
  function lancer(e,p,i,d,ids) {
    const s=sv();
    const raison=erreur(e,p,i,d,ids);
    if(raison){st.toast=raison;return montrer()}
    const equipeJoueur=ids.map(id=>({id,l:s.owned[id].l,s:s.owned[id].s||0,g:lire('gearB')(id)}));
    const {waves,extra}=EvenementsCombats.preparer(e.cle,i,equipeJoueur);
    const ok=lire('beginBattle')('solo',[equipeJoueur,waves[0]],e.env,[s.name||'Toi',e.name],{
      ...extra,kind:'evt',evtId:e.id,evtTier:i,saison:e.cle,cycleDefi:p.cycle,escouade:ids.slice(),
      wave:0,waves,stage:0,title:e.name+' · '+ROM[i]
    });
    if(ok===false){st.toast='Termine le combat de guilde en cours.';return montrer()}
    const g=lire('G');
    if(g?.saison===e.cle) g.log.push(e.objectif);
  }
  function x([a,v,cycle,n]) {
    if(lire('S').screen!=='evt')return;
    if(a==='ouvrir'){
      const e=parId(v);
      if(!e)return;
      st.sel=e.id;st.simLoot=null;
      st.tier=Math.min(progression(e,periode(e)).niveau,2);
      return montrer(true);
    }
    const e=selection();
    if(!e)return;
    const p=periode(e),i=st.tier,d=progression(e,p);
    if(a==='palier'&&['0','1','2'].includes(v)){st.tier=+v;return montrer(true)}
    if(bonus[e.cle]&&p.actif&&(a==='actu'||a==='prime'))return actualiser(contexte(e,p),a==='prime');
    const ids=equipe(e,p,i,d);
    if(a==='combat'){
      if(v!==e.id || cycle!==p.cycle || +n!==i){st.toast='Le calendrier a changé. Vérifie ton équipe.';return montrer(true)}
      return lancer(e,p,i,d,ids);
    }
    if(a==='auto')return appliquer(admis(e,p,i,d));
    if(a==='vider')return appliquer([]);
    if(a==='chef'&&ids.includes(v))return appliquer([v,...ids.filter(id=>id!==v)]);
    if(a!=='choix' || requis(e,p,i).ids.includes(v))return;
    if(ids.includes(v))return appliquer(ids.filter(id=>id!==v));
    if(ids.length===5){st.toast='Retire un renfort pour libérer une place.';return montrer()}
    return appliquer([...ids,v]);
  }

  function fin(g,win){
    if(!g||g.rew)return;
    const e=parId(g.evtId), i=g.evtTier;
    if(!e || e.cle!==g.saison || ![0,1,2].includes(i))return;
    const p=periode(e), d=progression(e,p);
    const ids=g.escouade||[];
    const presents=g.units.filter(u=>u.team===0).map(u=>u.tpl.id);
    st.sel=e.id;st.tier=i;
    const motif=g.cycleDefi!==p.cycle?'La rotation est terminée.':
      ids.some(id=>!presents.includes(id))?'Équipe incomplète.':erreur(e,p,i,d,ids);
    if(!win || motif){
      g.rew={lost:!win,entrainement:!!motif,motif};
      return;
    }
    const etat=inscrire(e,p);
    etat.equipes[i]=ids.slice();
    etat.niveau=i+1;
    st.tier=Math.min(i+1,2);
    g.rew={first:true,texte:[]};
    g.rew.texte=payer(e,i);
    lire('qct')('win');
    sauver();
    if(bonus[e.cle])suivi=null;
  }
  function finBox(g){
    const e=parId(g.evtId), i=g.evtTier, r=g.rew||{};
    const ok=r.first;
    const titre=ok?(i===2?'Défi accompli':'Palier '+ROM[i]+' remporté'):r.lost?'Défaite':'Combat terminé';
    return `<div class="endbox ${ok?'t0':'t1'}"><h2>${titre}</h2><p class="story">${e.name}</p>
      ${ok?r.texte.map(t=>`<p class="story"><b>${t}</b></p>`).join(''):`<p>${r.motif||'Aucune tentative perdue. '+e.objectif}</p>`}
      ${ok&&bonus[e.cle]?'<p>La progression collective se met à jour après synchronisation du compte.</p>':''}
      <div class="rowb"><button class="btn big" data-go="evt">${ok?(i===2?'Bilan du défi':'Préparer le palier '+ROM[i+1]):'Revoir mon équipe'}</button>
      <button class="btn ghost" data-go="home">QG</button></div></div>`;
  }
  window.SaisonsEvenements=Object.freeze({
    init,defis,selection,cartes,vue,x,appliquer,fin,finBox,nouveaux,synchronise,periode,requis
  });
})();
