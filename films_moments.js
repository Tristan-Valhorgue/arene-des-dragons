/* Arène des Dragons — films_moments.js : les films des grands moments (window.FilmMoment, v331).
   Un seul lecteur pour tous : première visite de l'Arène, arrivée dans une guilde, Gorgefonte, Banquise de Glaciaris, premier envol,
   nouvelle saison, évolution et cinq étoiles de Braséro, étapes de l'Aventure. Il prête aussi ses vidéos aux coffres (tirage.js)
   et à la cérémonie d'étoile (etoiles.js).
   Règles : un film ne passe qu'une fois par partie (SV.films), « Passer » est là tout de suite, le son suit « Bruitages et voix »,
   rien n'est téléchargé en économie de données ou en animations réduites, et le jeu continue si le film ne vient pas.
   Jamais pendant un combat ni une partie à plusieurs. Aucune récompense, aucune règle ici. */
(()=>{
 'use strict';
 const V='331',DOS='img/cine/';
 /* nom : [titre, phrase] */
 const TXT={
  arene:['L’Arène','Deux camps, cinq dragons chacun. Un seul restera debout.'],
  guilde:['La guilde','Les dragons de ta guilde t’attendent sur les remparts.'],
  gorgefonte:['Gorgefonte','La Forge qui marche s’est réveillée.'],
  raid:['Banquise de Glaciaris','La meute des glaces veille sur Glaciaris.'],
  envol:['Premier envol','Le ciel des îles est à toi.'],
  saison:['Nouvelle saison','La glace se retire : l’Arène rouvre ses portes.'],
  brasero:['Braséro s’éveille','Sa première étoile.'],
  cinq:['Braséro','Cinq étoiles.']
 };
 let B=null,cours=null,dernier=-1e9,sig='',sigT=0;
 const rate={};                                             /* films qui ne sont pas venus : pas de nouvel essai avant le prochain chargement de la page */
 const net=()=>navigator.connection||{};
 const possible=()=>!!B&&!net().saveData&&!/2g$/.test(net().effectiveType||'')&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const niveau=()=>{try{return Math.max(0,Math.min(1,B.fx()))}catch(e){return 0}};
 const url=nom=>DOS+nom+'.mp4?v='+V;

 /* ---------- fichiers demandés d'avance (gardés en mémoire, 4 au plus) ---------- */
 const reserve=new Map();
 function charge(nom){
  if(!possible())return Promise.resolve(null);
  let r=reserve.get(nom);
  if(!r){
   r={u:null,a:new AbortController()};reserve.set(nom,r);
   r.p=fetch(url(nom),{signal:r.a.signal}).then(x=>x.ok?x.blob():Promise.reject()).then(b=>r.u=URL.createObjectURL(b)).catch(()=>{reserve.delete(nom);return null});
   for(const [k,x] of reserve)if(reserve.size>4&&k!==nom&&x.u&&!x.pris){URL.revokeObjectURL(x.u);reserve.delete(k)}
  }
  return r.p;
 }
 /* GitHub met 1 à 3 s à sortir un gros fichier oublié : deux octets suffisent à le réveiller */
 const eveil=new Set();
 function reveille(noms){
  if(!possible()||!/^https:/.test(location.protocol))return;
  noms.filter(n=>!eveil.has(n)).forEach(n=>{eveil.add(n);fetch(url(n),{headers:{Range:'bytes=0-1'},cache:'no-store',priority:'low'}).then(r=>r.status===206?r.arrayBuffer():r.body&&r.body.cancel()).catch(()=>{})});
 }

 /* ---------- une vidéo prête à jouer, son compris ----------
    v.pars() : lance (muette si le navigateur refuse le son) ; v.fin() : tout est rendu. Sur iPhone le volume d'une vidéo ne se règle pas : elle y reste muette. */
 function video(nom){
  const v=document.createElement('video'),r=reserve.get(nom);let iv=0,regle=true,refus=false;
  v.playsInline=true;v.disablePictureInPicture=true;v.preload='auto';v.setAttribute('playsinline','');
  try{v.volume=.4;regle=Math.abs(v.volume-.4)<.02}catch(e){regle=false}
  const son=()=>{const n=niveau(),ok=regle&&!refus&&n>0&&navigator.userActivation?.hasBeenActive!==false;v.muted=!ok;if(ok)v.volume=Math.min(1,n);if(ok&&!v.paused&&!v.ended)try{window.VieSon&&VieSon.efface(.25,1,600)}catch(e){}};   /* l'ambiance du lieu passe en retrait sous le film */
  son();
  if(r&&r.u){r.pris=1;v.src=r.u}else{if(r)r.a.abort();v.src=url(nom)}   /* préchargement pas fini : on ne demande pas le film deux fois */
  v.pars=()=>{son();return v.play().then(()=>{clearInterval(iv);iv=setInterval(son,200);return true}).catch(e=>{
   if(e.name==='NotAllowedError'&&!v.muted){refus=true;v.muted=true;return v.play().then(()=>true,()=>false)}
   return e.name==='AbortError'&&!v.jete})};
  v.sonore=()=>!v.muted;
  v.fin=()=>{if(v.jete)return;v.jete=true;clearInterval(iv);v.onplaying=v.onended=v.onerror=v.onwaiting=v.ontimeupdate=v.oncanplay=null;v.pause();v.removeAttribute('src');try{v.load()}catch(e){}v.remove();const x=reserve.get(nom);if(x)x.pris=0};
  return v;
 }
 /* la musique du jeu baisse pendant un film qui a du son */
 let bas=0;const musique=n=>{bas+=n;try{B.musBaisse(bas>0)}catch(e){}};

 function css(){
  if(document.getElementById('fmo-css'))return;
  const s=document.createElement('style');s.id='fmo-css';s.textContent=`
#fmo{position:fixed;inset:0;z-index:2147483600;background:#04030a;color:#fff4d5;opacity:0;transition:opacity .28s;overflow:hidden;cursor:default;user-select:none;-webkit-user-select:none}
#fmo.on{opacity:1}
#fmo video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0;transition:opacity .45s}
#fmo.large video{object-fit:cover}#fmo.joue video{opacity:1}
#fmo .fmo-carte{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;transition:opacity .4s;pointer-events:none}
#fmo .fmo-carte b{font:400 clamp(30px,calc(var(--vw,1vw)*5),66px) Anton,Impact,sans-serif;letter-spacing:.04em;color:#ffdf9a;text-shadow:0 3px 0 #2a1204,0 0 34px #ff9a2a66}
#fmo .fmo-carte i{display:block;width:120px;height:2px;border-radius:2px;background:linear-gradient(90deg,transparent,#ffd166,transparent);animation:fmo-p 1.3s ease-in-out infinite}
@keyframes fmo-p{50%{transform:scaleX(1.8);opacity:.45}}
#fmo.joue .fmo-carte{opacity:0}
#fmo .fmo-bas{position:absolute;left:0;right:0;bottom:0;padding:3.2em 7% max(3.6%,14px);text-align:center;background:linear-gradient(transparent,#04030ad9);opacity:0;transform:translateY(8px);transition:opacity .6s .35s,transform .6s .35s;pointer-events:none}
#fmo.joue .fmo-bas{opacity:1;transform:none}#fmo.joue.tard .fmo-bas{opacity:0;transition-delay:0s}
#fmo .fmo-bas b{display:block;font:400 clamp(19px,calc(var(--vw,1vw)*2.4),34px) Anton,Impact,sans-serif;letter-spacing:.05em;color:#ffdf9a;text-shadow:0 2px 6px #000}
#fmo .fmo-bas span{font:600 clamp(13px,calc(var(--vw,1vw)*1.35),20px)/1.4 Inter,system-ui,sans-serif;text-shadow:0 2px 5px #000}
#fmo button{position:absolute;right:max(14px,env(safe-area-inset-right));top:max(14px,env(safe-area-inset-top));min-height:44px;padding:9px 19px;border-radius:26px;background:#120d1ed9;border:1px solid #dfbf84;color:#fff;font:700 15px Inter,system-ui,sans-serif;cursor:pointer}
#fmo button:focus-visible{outline:3px solid #ffd166;outline-offset:2px}`;
  document.head.appendChild(s);
 }

 /* ---------- lecture plein écran ----------
    Rend « fini », « passe » ou « non » (le film n'est pas venu, ou l'écran a changé). garde() faux : on s'efface tout de suite. */
 function joue(nom,o={}){
  if(!possible()||cours||rate[nom])return Promise.resolve('non');
  css();
  const [titre,texte]=o.titre!=null||o.texte!=null?[o.titre||'',o.texte||'']:TXT[nom]||['',''];
  return new Promise(rend=>{
   const d=document.createElement('div'),v=video(o.fichier||'moment-'+nom),actif=document.activeElement;
   d.id='fmo';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label',titre||texte||'Film');
   d.innerHTML='<div class="fmo-carte"><b></b><i></i></div><div class="fmo-bas"><b></b><span></span></div><button type="button">Passer ✕</button>';
   d.querySelector('.fmo-carte b').textContent=titre;d.querySelector('.fmo-bas b').textContent=titre;d.querySelector('.fmo-bas span').textContent=texte;
   if(!titre)d.querySelector('.fmo-bas b').remove();
   d.prepend(v);document.body.appendChild(d);void d.offsetWidth;d.classList.add('on');
   /* écran proche du film : il le remplit ; sinon il garde ses bords */
   const taille=()=>{const r=d.clientWidth/(d.clientHeight||1);d.classList.toggle('large',r>1.5&&r<2.4)};taille();addEventListener('resize',taille);
   const btn=d.querySelector('button');try{btn.focus({preventScroll:true})}catch(e){}
   let fini=false,vu=false,att=0,av=performance.now(),temps=0,bas1=0;   /* att : attente du film en ms ; une page figée par autre chose ne compte pas */
   function fin(r){
    if(fini)return;fini=true;clearInterval(iv);removeEventListener('keydown',clav,true);removeEventListener('resize',taille);document.removeEventListener('visibilitychange',cache);
    if(r==='non')rate[nom]=1;
    cours=null;dernier=performance.now();if(bas1){bas1=0;musique(-1)}setTimeout(voit,700);
    d.style.pointerEvents='none';const g=v.muted?0:v.volume;let k=0;const ff=setInterval(()=>{try{if(g)v.volume=Math.max(0,g*(1-++k/6));else k++}catch(e){}if(k>=6)clearInterval(ff)},45);
    d.classList.remove('on');setTimeout(()=>{clearInterval(ff);v.fin();d.remove()},310);
    try{if(actif&&actif.isConnected)actif.focus({preventScroll:true})}catch(e){}
    rend(r);
   }
   const clav=e=>{e.stopImmediatePropagation();if(['Escape','Enter',' '].includes(e.key)){e.preventDefault();fin('passe')}};
   const cache=()=>{if(document.hidden)v.pause();else{att=0;v.pars()}};
   const iv=setInterval(()=>{
    if(o.garde&&!o.garde())return fin('non');
    const n=performance.now();att+=Math.min(160,n-av);av=n;
    if(document.hidden){att=0;return}
    if(v.currentTime>temps+.01){temps=v.currentTime;att=0;if(!vu&&temps>.03){vu=true;d.classList.add('joue');if(v.sonore()){bas1=1;musique(1)}}}
    if(vu&&v.duration>0&&temps>v.duration-1.1)d.classList.add('tard');
    if(att>(vu?4000:6000))fin(vu&&temps>v.duration*.6?'fini':'non');          /* réseau coupé : le jeu reprend */
   },80);
   cours={nom,fin:()=>fin('non'),passe:()=>fin('passe'),plein:()=>vu&&d.classList.contains('on')&&att<900};
   v.onended=()=>fin('fini');v.onerror=()=>fin('non');
   btn.onclick=e=>{e.stopPropagation();fin('passe')};
   ['click','pointerdown','pointerup','touchstart','touchend','mousedown','wheel'].forEach(t=>d.addEventListener(t,e=>e.stopPropagation(),{passive:true}));
   addEventListener('keydown',clav,true);document.addEventListener('visibilitychange',cache);
   v.pars().then(ok=>{if(!ok&&!fini)fin('non')});
  });
 }
 const dejaVu=nom=>!!(B&&B.SV.films&&B.SV.films[nom]);
 function note(nom,val=1){try{const f=B.SV.films&&typeof B.SV.films==='object'?B.SV.films:(B.SV.films={});f[nom]=val;B.save()}catch(e){}}
 /* une seule fois par partie */
 function premiere(nom,o){
  if(!B||dejaVu(nom)||o&&o.ecart&&performance.now()-dernier<o.ecart)return Promise.resolve(false);   /* ecart : pas deux films coup sur coup */
  const sv=B.SV;
  return joue(nom,o).then(r=>{if(r==='non'||B.SV!==sv)return false;note(nom);return true});
 }

 /* ---------- les moments reconnus à l'écran (appelé à chaque affichage d'écran par index.html) ---------- */
 function voit(){
  if(!B||cours)return;
  if(!possible()){   /* pas de film : les deux images du coffre (tirage.js) arrivent quand même avant l'appui */
   if(B.S.screen==='chests'&&window.Tirage&&Tirage.charge){clearTimeout(voit.t);voit.t=setTimeout(()=>{if(B.S.screen==='chests')Object.keys(B.SV.chests||{}).filter(k=>B.SV.chests[k]>0).slice(-1).forEach(k=>Tirage.charge(k))},350)}
   return;
  }
  try{
   const S=B.S,sc=S.screen,ici=()=>B.S.screen===sc&&!B.S.pvp,D=()=>window.Groupe&&Groupe._&&Groupe._.D&&Groupe._.D.g;
   /* un film part quand on ARRIVE quelque part (écran, guilde, raid choisi, nouvelle saison), jamais au milieu d'un écran déjà ouvert */
   const arrive=k=>{k=sc+'|'+k;const n=performance.now();if(k!==sig){sig=k;sigT=n}return n-sigT<2500&&n-dernier>20000};
   if(sc==='pvp'){
    if(S.pvp||window.Debloc&&!Debloc.ok('pvp'))return;
    const s=window.Classement&&Classement.saison&&Classement.saison(),n=s?Number(s.numero)||0:0,avant=(B.SV.films||{}).saisonNo;
    if(n>0&&avant==null)note('saisonNo',n);                      /* première saison connue : rien à annoncer */
    const neuve=n>0&&avant!=null&&n>avant,la=arrive(neuve?'s'+n:'');
    if(!la)return;
    if(!dejaVu('arene'))premiere('arene',{garde:ici});
    else if(neuve)joue('saison',{garde:ici}).then(r=>{if(r!=='non')note('saisonNo',n)});
   }else if(sc==='guilde'&&window.Guilde&&Guilde._etat){
    if(!dejaVu('guilde')||!dejaVu('raid')){clearTimeout(voit.g);voit.g=setTimeout(()=>{if(B.S.screen==='guilde')voit()},500)}   /* cet écran attend la réponse du serveur */
    const e=Guilde._etat(),v=e.srv&&e.srv.v,r=(Guilde.RAIDS||[])[e.raidIdx],glace=e.tab==='raid'&&!!r&&r.id==='r_glaciaris',mem=!!(v&&v.guilde);
    const la=arrive((mem?1:0)+(glace?'g':''));
    if(!mem||!la||D())return;
    if(!dejaVu('guilde'))premiere('guilde',{garde:ici});
    else if(glace&&!dejaVu('raid'))premiere('raid',{garde:()=>ici()&&!D()});
   }else{
    arrive('');
    if(sc==='home'){
     clearTimeout(voit.t);voit.t=setTimeout(()=>{const ok=k=>!window.Debloc||Debloc.ok(k);if(B.S.screen==='home')reveille([['arene','pvp'],['guilde','guilde'],['gorgefonte','tit']].filter(x=>!dejaVu(x[0])&&ok(x[1])).map(x=>'moment-'+x[0]))},4000);
     /* le film de l'Arène vient d'avance : à la première visite, les dix dragons du combat occupent déjà la ligne */
     clearTimeout(voit.a);if(!dejaVu('arene')&&(!window.Debloc||Debloc.ok('pvp')))voit.a=setTimeout(()=>{if(B.S.screen==='home')charge('moment-arene')},14000);
    }else if(sc==='chests'&&window.Tirage&&Tirage.charge){
     clearTimeout(voit.t);voit.t=setTimeout(()=>{if(B.S.screen==='chests')Object.keys(B.SV.chests||{}).filter(k=>B.SV.chests[k]>0).slice(-2).forEach(k=>Tirage.charge(k))},350);   /* les films des coffres qu'on peut ouvrir arrivent avant l'appui */
    }
   }
  }catch(e){console.warn('FilmMoment',e)}
 }

 window.FilmMoment={init(b){B=b},possible,charge,reveille,video,musique,joue,premiere,vu:dejaVu,voit,
  plein:()=>!!cours&&cours.plein(),actif:()=>!!cours,coupe:()=>cours&&cours.fin(),passe:()=>cours&&cours.passe()};
})();
