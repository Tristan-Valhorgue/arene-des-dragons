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
 const RAID={r_volcan:'m-kaldera',r_abysse:'m-leviathan',r_valkor:'m-valkor',r_neant:'m-nihil',r_abysmalis:'m-abysmalis'};   /* v356 : extraits du long métrage */
 let B=null,cours=null,dernier=-1e9,sig='',sigT=0,retC=false;
 const rate={};                                             /* films qui ne sont pas venus : pas de nouvel essai avant le prochain chargement de la page */
 const net=()=>navigator.connection||{};
 const possible=()=>!!B&&!net().saveData&&!/2g$/.test(net().effectiveType||'')&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const niveau=()=>{try{return Math.max(0,Math.min(1,B.fx()))}catch(e){return 0}};
 const url=nom=>(nom.startsWith('libre-')?'img/deblocages/'+nom.slice(6):DOS+nom)+'.mp4?v='+V;     /* « libre-brasero » : film de libération de Braséro */

 /* ---------- fichiers demandés d'avance (gardés en mémoire, 4 au plus) ---------- */
 const reserve=new Map();
 function charge(nom){
  if(!possible())return Promise.resolve(null);
  if(window.SonMoment)SonMoment.charge(nom);
  let r=reserve.get(nom);
  if(!r){
   r={u:null,a:new AbortController()};reserve.set(nom,r);
   r.p=fetch(url(nom),{signal:r.a.signal}).then(x=>x.ok?x.blob():Promise.reject()).then(b=>r.u=URL.createObjectURL(b)).catch(()=>{reserve.delete(nom);return null});
   for(const [k,x] of reserve)if(reserve.size>4&&k!==nom&&x.u&&!x.pris){URL.revokeObjectURL(x.u);reserve.delete(k)}
  }
  return r.p;
 }
 /* v361 : rien reçu après un moment (le film attend derrière les images chargées d'avance) : redemandé en priorité, posé dans la vidéo s'il arrive le premier */
 function presse(nom,v){if(v.readyState||v.jete||/^blob:/.test(v.src))return;fetch(url(nom),{cache:'no-store',priority:'high'}).then(x=>x.ok?x.blob():Promise.reject()).then(b=>{if(v.readyState||v.jete)return;v.src=v._u=URL.createObjectURL(b);v.load()}).catch(()=>{})}
 /* GitHub met 1 à 3 s à sortir un gros fichier oublié : deux octets suffisent à le réveiller */
 const eveil=new Set();
 function reveille(noms){
  if(!possible()||!/^https:/.test(location.protocol))return;
  noms.filter(n=>!eveil.has(n)).forEach(n=>{eveil.add(n);fetch(url(n),{headers:{Range:'bytes=0-1'},cache:'no-store',priority:'low'}).then(r=>r.status===206?r.arrayBuffer():r.body&&r.body.cancel()).catch(()=>{})});
 }

 /* ---------- une vidéo prête à jouer, son compris ----------
    v.pars() : lance (muette si le navigateur refuse le son) ; v.fin() : tout est rendu. Sur iPhone le volume d'une vidéo ne se règle pas : elle y reste muette. */
 const vives=new Set();                                     /* vidéos en cours de téléchargement ou de lecture */
 function video(nom,muet){
  const v=document.createElement('video'),r=reserve.get(nom);let iv=0,regle=true,refus=!!muet;vives.add(v);v._doux=/^coffre-/.test(nom)?'tresor':/^etoile-/.test(nom)?'envol':'';
  v.playsInline=true;v.disablePictureInPicture=true;v.preload='auto';v.setAttribute('playsinline','');
  try{v.volume=.4;regle=Math.abs(v.volume-.4)<.02}catch(e){regle=false}
  const son=()=>{const n=niveau(),ok=regle&&!refus&&n>0&&!(v.bande&&v.bande.tient())&&navigator.userActivation?.hasBeenActive!==false;v.muted=!ok;if(ok)v.volume=Math.min(1,n);if(ok&&!v.paused&&!v.ended)try{window.VieSon&&VieSon.efface(.25,1,600)}catch(e){}};   /* l'ambiance du lieu passe en retrait sous le film */
  son();
  if(r&&r.u){r.pris=1;v.src=r.u}else{if(r)r.a.abort();v.src=url(nom)}   /* préchargement pas fini : on ne demande pas le film deux fois */
  v.pars=()=>{son();return v.play().then(()=>{clearInterval(iv);iv=setInterval(son,200);return true}).catch(e=>{
   if(e.name==='NotAllowedError'&&!v.muted){refus=true;v.muted=true;return v.play().then(()=>true,()=>false)}
   return e.name==='AbortError'&&!v.jete})};
  v.sonore=()=>!v.muted;
  v.fin=()=>{if(v.jete)return;v.jete=true;vives.delete(v);clearInterval(iv);v.onplaying=v.onended=v.onerror=v.onwaiting=v.ontimeupdate=v.oncanplay=null;v.pause();v.removeAttribute('src');try{v.load()}catch(e){}v.remove();if(v._u)URL.revokeObjectURL(v._u);const x=reserve.get(nom);if(x)x.pris=0};
  return v;
 }
 /* ---------- films muets demandés d'avance (libération d'un dragon, v336) ----------
    Une vidéo cachée se remplit pendant que le joueur regarde autre chose. Ce qui est déjà reçu n'est jamais redemandé ; deux au plus, oubliées au bout de 3 minutes. */
 const avance=new Map();
 function neuf(nom){                                        /* en 4G, un téléphone ne charge une vidéo qu'une fois lancée : lancée sans être vue, arrêtée aussitôt */
  const v=video(nom,true);amorce(v);return v;
 }
 function amorce(v){
  const fini=()=>{v._am=false;if(!v._joue&&!v.jete)v.pause()};
  v._am=true;const p=v.play();if(p)p.then(fini,e=>{v._am=false;if(e.name==='NotAllowedError'&&v._refus)v._refus()});else fini();
 }
 function oublie(nom){const a=avance.get(nom);if(a){avance.delete(nom);clearTimeout(a.t);a.v.fin()}}
 function prepare(nom){
  if(!possible())return;
  if(window.SonMoment)SonMoment.prepareFilm(nom);
  const a=avance.get(nom);if(a&&!a.v.error)return;
  oublie(nom);for(const k of [...avance.keys()])if(avance.size>1)oublie(k);
  /* ce film-ci va être vu tout de suite : les films gardés pour plus tard (autres coffres) et pas finis lui laissent la ligne */
  for(const [k,x] of reserve)if(!x.u){reserve.delete(k);x.a.abort()}
  avance.set(nom,{v:neuf(nom),t:setTimeout(()=>oublie(nom),180000)});
 }
 function prends(nom){const a=avance.get(nom);if(!a)return neuf(nom);avance.delete(nom);clearTimeout(a.t);if(!a.v.error)return a.v;a.v.fin();return neuf(nom)}
 const recu=v=>{const b=v.buffered,p=v.currentTime;for(let i=0;i<b.length;i++)if(b.start(i)<=p+.1&&b.end(i)>p)return b.end(i)-p;return 0};   /* secondes de film déjà là, devant la lecture */
 const entier=v=>!!v.error||v.duration>0&&recu(v)>=v.duration-v.currentTime-.15;
 const assez=v=>v.readyState>=4||v.readyState>=3&&(entier(v)||recu(v)>=2.6);
 /* la ligne est libre : le film en cours (celui du coffre, par exemple) est arrivé en entier. Au plus « max » ms. */
 function calme(max){
  const t0=performance.now();
  return new Promise(r=>{(function voir(){if(performance.now()-t0>=max||[...vives].every(entier))r();else setTimeout(voir,150)})()});
 }
 /* la musique du jeu baisse pendant un film qui a du son */
 const repos=()=>Promise.all([...reserve.values()].map(r=>r.p)).then(()=>calme(8000));      /* plus rien en route : films gardés d'avance, puis film à l'écran */
 let bas=0,tRend=0;
 const rend=()=>{if(document.hidden){tRend=setTimeout(rend,450);return}const M=window.MusCine;try{      /* page cachée : rendue au retour, sinon elle reste muette */if(M){M.sousFin();if(!M.tient())M.fond(0)}if(!document.getElementById('serment-final'))B.musBaisse(false)}catch(e){}};      /* le film de la fin baisse et rend la musique lui-même */
 const musique=(n,sous)=>{bas+=n;const M=window.MusCine;clearTimeout(tRend);try{
  if(bas<=0){if(M&&M.dessous())tRend=setTimeout(rend,450);else rend();return}      /* 450 ms : un autre coffre s'ouvre aussitôt, sa musique continue au lieu de repartir du début */
  sous=n>0&&(sous||([...vives].find(v=>v._doux)||{})._doux);
  if(M){if(n>0){if(!sous&&M.dessous())M.sousFin();else M.cede()}if(!M.dessous())M.fond(0)}      /* un film s'ouvre pendant la fanfare : sa musique la remplace à la première image */
  B.musBaisse(true);
  if(sous&&M&&!document.querySelector('.caaa-ov:not(.sort),#serment-final'))M.sous(sous,repos())}catch(e){}};      /* v359 : coffres, étoiles et grandes victoires ont leur musique (3 à 8 s sans rien que des bruitages avant) */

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
#fmo nav{position:absolute;right:max(14px,env(safe-area-inset-right));top:max(14px,env(safe-area-inset-top));display:flex;flex-direction:row-reverse;gap:10px}
#fmo button{min-height:44px;padding:9px 19px;border-radius:26px;background:#120d1ed9;border:1px solid #dfbf84;color:#fff;font:700 15px Inter,system-ui,sans-serif;cursor:pointer}
#fmo button:focus-visible{outline:3px solid #ffd166;outline-offset:2px}
#fmo.libre.on{transition-duration:.1s}#fmo.libre video{transition-duration:.25s;object-position:50% 6%}
#fmo.libre .fmo-carte{animation:fmo-a .3s .35s backwards}
@keyframes fmo-a{from{opacity:0}}
#fmo.libre.joue .fmo-bas{opacity:0;transform:translateY(8px);transition-delay:0s}#fmo.libre.joue.nom .fmo-bas{opacity:1;transform:none}`;
  document.head.appendChild(s);
 }

 /* ---------- lecture plein écran ----------
    Rend « fini », « passe » ou « non » (le film n'est pas venu, ou l'écran a changé). garde() faux : on s'efface tout de suite.
    Films de libération : muet (la musique du jeu continue, le film part quand il a assez d'avance), reste (dragons à montrer, celui-ci compris :
    « Tout passer » rend « tout »), force (demandé par le joueur : même en économie de données), delai (attente de la première image, ms). */
 function joue(nom,o={}){
  if(!B||cours||!o.force&&(!possible()||rate[nom]))return Promise.resolve('non');
  css();
  const [titre,texte]=o.titre!=null||o.texte!=null?[o.titre||'',o.texte||'']:TXT[nom]||['',''];
  return new Promise(rend=>{
   const d=document.createElement('div'),v=o.muet?prends(nom):video(o.fichier||'moment-'+nom),actif=document.activeElement;let ne=performance.now()+700;requestAnimationFrame(()=>requestAnimationFrame(()=>ne=Math.min(ne,performance.now())));
   const bande=window.SonMoment&&SonMoment.film(o.muet?nom:o.fichier||'moment-'+nom);if(bande){v.bande=bande;const seul=v.sonore;v.sonore=()=>seul()||!o.muet&&bande.tient()}   /* v356 : bruitages du film (sons_moments.js) ; libération : la musique du jeu reste, en retrait */
   d.id='fmo';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label',titre||texte||'Film');
   d.innerHTML='<div class="fmo-carte"><b></b><i></i></div><div class="fmo-bas"><b></b><span></span></div><nav><button type="button">Passer ✕</button></nav>';if(o.muet)d.classList.add('libre');
   d.querySelector('.fmo-carte b').textContent=titre;d.querySelector('.fmo-bas b').textContent=titre;d.querySelector('.fmo-bas span').textContent=texte;
   if(!titre)d.querySelector('.fmo-bas b').remove();
   d.prepend(v);document.body.appendChild(d);void d.offsetWidth;d.classList.add('on');
   /* écran proche du film : il le remplit ; sinon il garde ses bords */
   const taille=()=>{const r=d.clientWidth/(d.clientHeight||1);d.classList.toggle('large',r>1.5&&r<2.4)};taille();addEventListener('resize',taille);
   const btn=d.querySelector('button');try{btn.focus({preventScroll:true})}catch(e){}
   /* un double-toucher sur « Passer » ne saute pas aussi l'élément suivant : les 450 premières ms et les touches gardées enfoncées ne comptent pas */
   const tot=e=>!!o.muet&&e.isTrusted&&(e.repeat||e.timeStamp-ne<450);
   if(o.reste>1){const t=document.createElement('button');t.type='button';t.textContent='Tout passer ('+o.reste+')';t.onclick=e=>{e.stopPropagation();if(!tot(e))fin('tout')};btn.after(t)}
   let fini=false,vu=false,parti=!o.muet&&!bande,att=0,av=performance.now(),temps=o.muet?v.currentTime:0,bas1=0;   /* att : attente du film en ms ; une page figée par autre chose ne compte pas */
   function fin(r){
    if(fini)return;fini=true;clearInterval(iv);removeEventListener('keydown',clav,true);removeEventListener('resize',taille);document.removeEventListener('visibilitychange',cache);
    if(r==='non'&&!o.muet)rate[nom]=1;
    if(bande)r==='fini'?bande.saute():bande.fin(200);   /* film vu en entier : la dernière note finit ; « Passer » : silence */
    cours=null;dernier=performance.now();if(bas1){bas1=0;window.MusCine?.relais();musique(-1)}setTimeout(voit,700);
    d.style.pointerEvents='none';const g=v.muted?0:v.volume;let k=0;const ff=setInterval(()=>{try{if(g)v.volume=Math.max(0,g*(1-++k/6));else k++}catch(e){}if(k>=6)clearInterval(ff)},45);
    d.classList.remove('on');setTimeout(()=>{clearInterval(ff);v.fin();d.remove()},310);
    try{if(actif&&actif.isConnected)actif.focus({preventScroll:true})}catch(e){}
    rend(r);
   }
   const clav=e=>{e.stopImmediatePropagation();if(['Escape','Enter',' '].includes(e.key)){e.preventDefault();if(!tot(e))fin(o.reste>1&&e.key!=='Escape'&&document.activeElement===d.querySelector('button+button')?'tout':'passe')}};
   const cache=()=>{if(document.hidden)v.pause();else{att=0;if(parti)v.pars()}};
   const iv=setInterval(()=>{
    if(o.garde&&!o.garde())return fin('non');
    const n=performance.now();att+=Math.min(160,n-av);av=n;
    if(document.hidden){att=0;return}
    if(!parti&&(!o.muet||assez(v))&&(!bande||bande.arrive()||att>900)){parti=v._joue=true;if(v.currentTime>.6)v.currentTime=0;temps=v.currentTime;lance()}
    if(parti&&v.currentTime>temps+.01){temps=v.currentTime;att=0;if(!vu&&temps>.03){vu=true;d.classList.add('joue')}}
    if(vu&&!bas1&&v.sonore()){bas1=1;musique(1);window.MusCine?.joue(MusCine.MOMENT[nom],{niv:.62})}   /* v358 : pas seulement à la première image, le film peut retrouver sa voix en route */
    if(bande&&vu)bande.cale(v.currentTime);
    if(o.muet){if(vu&&temps>2.1)d.classList.add('nom')}else if(vu&&v.duration>0&&temps>v.duration-1.1)d.classList.add('tard');
    if(att>(vu?4000:o.delai||6000)||!parti&&n-ne>2*o.delai)fin(vu&&temps>v.duration*.6?'fini':'non');          /* réseau coupé : le jeu reprend */
   },80);
   cours={nom,fin:()=>fin('non'),passe:()=>fin('passe'),plein:()=>(o.muet||vu&&att<900)&&d.classList.contains('on')};   /* film muet : le jeu ne dessine rien derrière, même pendant l'attente */
   v.onended=()=>fin('fini');v.onerror=()=>fin('non');
   btn.onclick=e=>{e.stopPropagation();if(!tot(e))fin('passe')};
   ['click','pointerdown','pointerup','touchstart','touchend','mousedown','wheel'].forEach(t=>d.addEventListener(t,e=>e.stopPropagation(),{passive:true}));
   addEventListener('keydown',clav,true);document.addEventListener('visibilitychange',cache);
   function lance(){v.pars().then(ok=>{if(!ok&&!fini)fin('non')})}
   /* lecture refusée tant que la vidéo n'est pas à l'écran (certains iPhone) : un second essai ici ; refusée encore (téléphone en économie d'énergie) : la carte tout de suite */
   if(o.muet){let ess=0;v._refus=()=>ess++?fin('non'):amorce(v);if(v.error)fin('non');else if(v.paused&&!v._am&&v.readyState<4){ess=1;amorce(v)}}
   else if(parti)lance();
   else{v.muted=true;amorce(v)}      /* v358 : lancée muette pendant l'appui du joueur, sinon un iPhone en économie d'énergie la refuse ; le téléchargement commence aussi tout de suite */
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
   const arrive=k=>{k=sc+'|'+k;const n=performance.now();if(k!==sig){retC=sig.startsWith('battle|');sig=k;sigT=n}return !retC&&n-sigT<2500&&n-dernier>3000};
   if(sc==='pvp'){
    if(S.pvp||window.Debloc&&!Debloc.ok('pvp'))return;
    const s=window.Classement&&Classement.saison&&Classement.saison(),n=s?Number(s.numero)||0:0,avant=(B.SV.films||{}).saisonNo;
    if(n>0&&avant==null)note('saisonNo',n);                      /* première saison connue : rien à annoncer */
    const neuve=n>0&&avant!=null&&n>avant,la=arrive(neuve?'s'+n:'');
    if(!la)return;
    if(!dejaVu('arene'))premiere('arene',{garde:ici});
    else if(neuve)joue('saison',{garde:ici}).then(r=>{if(r!=='non')note('saisonNo',n)});
   }else if(sc==='guilde'&&window.Guilde&&Guilde._etat){
    if(!dejaVu('guilde')){clearTimeout(voit.g);voit.g=setTimeout(()=>{if(B.S.screen==='guilde')voit()},500)}   /* cet écran attend la réponse du serveur */
    const v=(Guilde._etat().srv||{}).v,mem=!!(v&&v.guilde),la=arrive(mem?1:0);
    if(!mem||!la||D())return;
    if(!dejaVu('guilde'))premiere('guilde',{garde:ici});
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

 /* v361 : film du boss d'un Raid, une fois, quand le joueur lance l'attaque (guilde.js) ; null = rien à montrer */
 function raid(id,garde){
  const k=id==='r_glaciaris'?'raid':RAID[id];if(!k||cours||dejaVu(k)||!possible())return null;
  if(k==='raid')return premiere('raid',{garde});
  if(!window.FilmHistoire)return null;const sv=B.SV;
  return FilmHistoire.joue(k,{garde}).then(x=>{if(x==='non'||B.SV!==sv)return;dernier=performance.now();note(k)});
 }
 window.FilmMoment={raid,recent:ms=>performance.now()-dernier<ms,init(b){B=b},possible,charge,presse,reveille,prepare,oublie,calme,repos,video,musique,joue,premiere,vu:dejaVu,voit,
  plein:()=>!!cours&&cours.plein(),actif:()=>!!cours,coupe:()=>cours&&cours.fin(),passe:()=>cours&&cours.passe()};
})();
