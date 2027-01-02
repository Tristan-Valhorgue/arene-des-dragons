/* Arène des Dragons — film_histoire.js : le film de l'Histoire, « Le Dernier Serment » (window.FilmHistoire, v356).
   Le long métrage (scènes Higgsfield, voix, dialogues, musique, bruitages) est découpé en une séquence par moment de l'Histoire.
   Il remplace les anciennes scènes 3D : histoire.js, campagne2.js, cinematiques_aaa.js et serment_combat.js l'appellent.
   Les vidéos sont sur areneddra.fr/films/ (trop lourdes pour la page GitHub) : 720p (h-<nom>.mp4) et 480p (h-<nom>-l.mp4, ligne lente).
   Règles : « Passer » tout de suite ; image peinte du film pendant l'attente ; si la vidéo ne vient pas (réseau, économie de données),
   la séquence se lit en images fixes avec son texte. Jamais de scène 3D à la place. Son = « Bruitages et voix ».
     FilmHistoire.pour(id)       -> nom de la séquence d'une scène ('monde-3', 'c2-boss-11', 'cine_05', 'serment-94'…), '' sinon
     FilmHistoire.joue(nom, {carte:{titre,sous}, couvre, garde}) -> Promise : 'fini' | 'passe' | 'non'
     FilmHistoire.prepare(nom)   -> commence à charger une séquence */
(()=>{
'use strict';
const VF=2,VI=1;                                            /* dossier des vidéos : /films/2/ (v359 : musique sans trou, chute d'Abysmalis réparée) ; en changer si elles sont refaites ; VI : images fixes et textes */
const LISTE=[["prologue","Le Chasseur",114.5,10,1],
 ["scellement","Le Scellement",56.1,5],
 ["cine_01","Le Siège de la Nuit",108.6,9,1],
 ["cine_02","Un Lieur sans Bannière",155.4,13,1],
 ["cine_03","La Colère du Brasier",68.7,6],
 ["boss-0","Kaldera",70.8,6],
 ["fin-0","Le premier serment",60.7,5],
 ["cine_04","Les Eaux Rongées",49.0,4,1],
 ["boss-1","Léviathan",17.2,1],
 ["fin-1","Le deuxième serment",54.7,5],
 ["cine_05","Le Secret des Racines",44.6,4,1],
 ["boss-2","Gaïa",19.4,2],
 ["fin-2","Le troisième serment",62.5,5],
 ["cine_06","La Tour d’Ivoire",42.6,4,1],
 ["boss-3","Céleste",18.5,2],
 ["fin-3","Le quatrième serment",51.6,4],
 ["cine_07","Le Frère Sacrifié",34.6,3,1],
 ["boss-4","Érèbe",40.0,3],
 ["fin-4","Le cinquième serment",34.3,3],
 ["cine_09","Les Seigneurs du Puits",39.7,3],
 ["cine_08","La Coalition",69.3,6],
 ["boss-5","Marée-Noire",25.5,2],
 ["fin-5","Les cages ouvertes",47.9,4],
 ["monde-6","Le Marais des Murmures",18.7,2,1],
 ["boss-6","L’ogre des racines",5.2,1],
 ["fin-6","L’eau claire",24.6,2],
 ["monde-7","Les Cimes Hurlantes",16.2,1,1],
 ["boss-7","Le Yéti",4.4,1],
 ["fin-7","La porte sous la neige",31.8,3],
 ["monde-8","Les Forges d’Urgak",30.1,3],
 ["boss-8","Le chef de guerre",20.2,2],
 ["fin-8","L’enclume fendue",40.8,3],
 ["monde-9","Le Cœur du Néant",45.7,4],
 ["boss-9","Nihil",42.2,4],
 ["cine_10","Le Roi Damné et l’Aube Nouvelle",49.3,4],
 ["epilogue","Au bord du puits",48.8,4],
 ["monde-10","Les Abysses noyées",37.5,3,1],
 ["boss-10","Le Capitaine d’Épave",6.8,1],
 ["fin-10","Les captifs de la cale",50.3,4],
 ["monde-11","La Jungle toxique",31.2,3,1],
 ["boss-11","L’Hydre de la Vase",20.6,2],
 ["fin-11","La couvée sauvée",19.8,2],
 ["monde-12","Le Sanctuaire de givre",25.2,2],
 ["boss-12","Le Wendigo des Cimes",13.6,1],
 ["fin-12","Sous l’autel",41.3,3],
 ["monde-13","Le Désert de scories",34.3,3],
 ["boss-13","Le Seigneur de Scorie",15.8,1],
 ["fin-13","L’éclipse",41.1,3],
 ["monde-14","La Citadelle astrale",40.9,3],
 ["boss-14","L’Archonte de l’Abîme",13.9,1],
 ["fin-14","Les six feux",22.9,2],
 ["serment-91","Le premier feu",31.9,3,1],
 ["serment-92","Les remparts",40.0,3],
 ["serment-93","Le dernier convoi",34.3,3],
 ["serment-94","Le retour des cinq Clans",64.6,5],
 ["serment-95","Le général de l’Abîme",59.2,5],
 ["serment-96","Les portes du Panthéon",35.4,3,1],
 ["serment-97","Le premier trophée",68.7,6],
 ["serment-98","Les voix sous la pierre",34.3,3],
 ["serment-99","La parole de Nihil",34.1,3],
 ["serment-100","Le Dernier Serment",69.8,6,1],
 ["mue","La mue du Chasseur",27.1,2],
 ["seigneurs","Les cinq Seigneurs",63.8,5],
 ["final","Le bannissement",154.0,13]];                                    /* [nom, titre, durée en secondes, images fixes, 1 = le titre est déjà dans l'image] dans l'ordre du film */
const PLUS=[["m-fonte","La Cité de fonte",13.6,3,0,"Caverne des gobelins"],
 ["m-mer","La mer se calme",12.4,3,0,"La Côte des Brisants"],
 ["m-forges","Les Forges englouties",13.8,3,0,"Deuxième profondeur du Donjon"],
 ["m-abime","L’Abîme sans étoiles",11.7,3,0,"Troisième profondeur du Donjon"],
 ["m-kaldera","Kaldera",6.9,2,0,"Raid de guilde"],
 ["m-leviathan","Léviathan",9.1,2,0,"Raid de guilde"],
 ["m-nihil","Le Roi Damné",8.3,2,0,"Raid de guilde"],
 ["m-valkor","Les Seigneurs du Donjon",10.2,2,0,"Raid de guilde"],
 ["m-abysmalis","Abysmalis",10,2,0,"Raid de guilde"]];                                      /* courts extraits pour d'autres moments du jeu (Donjon, Caverne, Côte, Raids) : même forme, puis la ligne au-dessus du titre ; hors galerie */
const TOUT=LISTE.concat(PLUS),PAR={};TOUT.forEach((x,i)=>PAR[x[0]]=i);
const ICI=/(^|\.)areneddra\.fr$|^localhost$|^127\.0\.0\.1$/.test(location.hostname);
const BASE=(ICI?'':'https://areneddra.fr/')+'films/'+VF+'/h-';
const image=(nom,i)=>'img/film/'+nom+'-'+(i||0)+'.webp?v='+VI;
let J=null,cours=null,TX=null,txp=null,lent=0,bas=0,basT=0;
const SV=()=>J&&J('SV'),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const net=()=>navigator.connection||{},eco=()=>!!net().saveData||/2g$/.test(net().effectiveType||'');
const secs=d=>d<60?Math.round(d)+' s':Math.floor(d/60)+' min '+String(Math.round(d%60)).padStart(2,'0');

/* ---------- quelle séquence pour quel moment ---------- */
function pour(id){
 if(typeof id!=='string')return'';let m;
 if(id==='ouverture')return'prologue';
 if(/^cine_0[1237-9]$/.test(id))return'';                   /* ces Chroniques ont déjà leur film complet (films_pacte.js) : il reste à sa place ; 04, 05, 06 et 10 n'en avaient qu'un morceau */
 if(id==='fin-9')return'cine_10';
 id=id.replace(/^c2-/,'');
 if((m=/^monde-([0-5])$/.exec(id)))id='cine_0'+(3+ +m[1]);
 return id in PAR?id:''}
/* une séquence est visible dans les Chroniques une fois son moment passé */
function ouverte(nom){
 const sv=SV()||{},s=sv.histStage|0;let m;
 if(/^(prologue|cine_01|cine_02|scellement)$/.test(nom))return !!(sv.prologueDone||s>0);
 if(nom==='cine_09')return s>=30||!!(sv.cineAAA||{}).cine_09;
 if(nom==='cine_10'||nom==='epilogue')return s>=60;
 if((m=/^cine_0([3-8])$/.exec(nom)))return s>=6*(m[1]-3);
 if((m=/^(monde|boss|fin)-(\d+)$/.exec(nom)))return s>=6*m[2]+(m[1]==='monde'?0:m[1]==='boss'?5:6);
 if((m=/^serment-(\d+)$/.exec(nom)))return s>=m[1]-1;
 return s>=100}
function textes(){
 if(TX)return Promise.resolve(TX);
 return txp||(txp=fetch('img/film/textes.json?v='+VI).then(r=>r.ok?r.json():null).then(j=>TX=j,()=>null).then(j=>{txp=null;return j}))}

/* ---------- vidéos ---------- */
const niveau=()=>{const sv=SV();if(!sv||!sv.snd)return 0;try{return clamp(MixClans.value('fx')/65,0,1)}catch(e){return 1}};   /* réglage « Bruitages et voix » ; 65 % (d'origine) = le film à son vrai niveau */
const leger=()=>lent>0||/3g$/.test(net().effectiveType||'')||net().type==='cellular'||Math.min(screen.width,screen.height)*(devicePixelRatio||1)<560;
const adresse=(nom,l)=>BASE+nom+(l?'-l':'')+'.mp4';
let pret=null;
function jette(v){if(!v)return;v.onended=v.onerror=v.onplaying=v.onwaiting=null;try{v.pause();v.removeAttribute('src');v.load()}catch(e){}v.remove()}
function neuve(nom){const v=document.createElement('video');v.playsInline=true;v.setAttribute('playsinline','');v.disablePictureInPicture=true;v.disableRemotePlayback=true;v.preload='auto';v._l=leger();v.src=adresse(nom,v._l);return v}
function prepare(nom){
 if(!(nom in PAR)||eco()||cours||pret&&pret.nom===nom)return;
 if(pret)jette(pret.v);const v=neuve(nom);v.muted=true;pret={nom,v};textes();new Image().src=image(nom)}
function prends(nom){const p=pret;if(p&&p.nom===nom){pret=null;if(!p.v.error&&p.v._l===leger())return p.v;jette(p.v)}return neuve(nom)}
function musique(b){clearTimeout(basT);const f=x=>{if(bas!==x){bas=x;try{window.FilmMoment&&FilmMoment.musique?FilmMoment.musique(x?1:-1):J('musBaisse')(!!x)}catch(e){}}};if(b)f(1);else basT=setTimeout(()=>f(0),350)}

function css(){
 if(document.getElementById('fhi-css'))return;const s=document.createElement('style');s.id='fhi-css';
 s.textContent=`.fhi.caaa-ov{position:fixed;inset:0;z-index:2147483600;background:#04030a;color:#fff8e6;overflow:hidden;opacity:0;animation:none;transition:opacity .3s;user-select:none;-webkit-user-select:none;font-family:Inter,system-ui,sans-serif}
.fhi.caaa-ov.on{opacity:1}.fhi video,.fhi .fhi-img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;transition:opacity .5s}
.fhi.large video,.fhi.large .fhi-img{object-fit:cover}.fhi video{opacity:0}.fhi.joue video{opacity:1}
.fhi .fhi-img{opacity:.55}.fhi.livre .fhi-img{opacity:1;animation:fhiz 14s linear both}
@keyframes fhiz{from{transform:scale(1.01)}to{transform:scale(1.09)}}
.fhi::after{content:"";position:absolute;inset:auto 0 0;height:34%;background:linear-gradient(transparent,#04030ac9);pointer-events:none}
.fhi-tit{position:absolute;left:max(4%,env(safe-area-inset-left));top:7%;z-index:2;max-width:62%;pointer-events:none;transition:opacity .8s;text-shadow:0 2px 14px #000,0 0 3px #000}
.fhi-tit small{display:block;font:700 clamp(10px,calc(var(--vw,1vw)*1.1),14px) Inter,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#e8c987}
.fhi-tit b{display:block;font:400 clamp(24px,calc(var(--vw,1vw)*4.2),56px)/1.08 Anton,Impact,sans-serif;letter-spacing:.04em;color:#ffe7b4}
.fhi.tard .fhi-tit{opacity:0}.fhi.sort>:not(video):not(.fhi-img):not(.fhi-fin){visibility:hidden}
.fhi-st{position:absolute;left:8%;right:8%;bottom:max(5.5%,18px);z-index:2;margin:0;text-align:center;pointer-events:none;font:600 clamp(15px,calc(var(--vw,1vw)*1.75),27px)/1.36 Inter,system-ui,sans-serif;text-shadow:0 0 4px #000,0 2px 7px #000,0 0 16px #000}
.fhi-fil{position:absolute;left:0;right:0;bottom:0;height:3px;z-index:3;background:#ffffff1f}.fhi-fil i{display:block;height:100%;width:0;background:#ffd166}
.fhi-roue{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px;border-radius:50%;border:3px solid #ffffff2b;border-top-color:#ffd166;z-index:2;opacity:0;transition:opacity .3s;animation:fhir 1s linear infinite}
.fhi.att .fhi-roue{opacity:1}@keyframes fhir{to{transform:rotate(1turn)}}
.fhi nav{position:absolute;right:max(14px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));z-index:4;display:flex;gap:8px}
.fhi button{min-height:44px;padding:8px 17px;border-radius:26px;background:#120d1ec9;border:1px solid #dfbf8499;color:#fff;font:700 15px Inter,system-ui,sans-serif;cursor:pointer}
.fhi{outline:none}.fhi button:focus-visible{outline:3px solid #ffd166;outline-offset:2px}.fhi button.fhi-pa{border-color:#dfbf84}
.fhi .fhi-son2{position:absolute;left:50%;top:50%;z-index:4;transform:translate(-50%,-50%);display:none;border-color:#ffd166;background:#120d1eee;font-size:17px;padding:13px 26px}.fhi.muet .fhi-son2{display:block}
.fhi-fin{position:absolute;inset:0;z-index:3;display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;padding:0 9%;background:#04030ad9}.fhi.carte .fhi-fin{display:flex;animation:fhia .45s both}.fhi.carte .fhi-st,.fhi.carte .fhi-tit,.fhi.carte .fhi-roue{display:none}
@keyframes fhia{from{opacity:0}}
.fhi-fin b{font:400 clamp(26px,calc(var(--vw,1vw)*4),52px)/1.1 Anton,Impact,sans-serif;letter-spacing:.04em;color:#ffdf9a}.fhi-fin p{margin:0;max-width:760px;font:600 clamp(14px,calc(var(--vw,1vw)*1.6),21px)/1.45 Inter,sans-serif}
.fhi-gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(186px,1fr));gap:12px;margin:10px 0 22px}
.fhi-c{position:relative;padding:0;border:1px solid #ffffff26;border-radius:12px;overflow:hidden;background:#0c0916;color:#fff;text-align:left;cursor:pointer;font:inherit}.fhi-c:hover,.fhi-c:focus-visible{border-color:#ffd166}
.fhi-c span{display:block;aspect-ratio:16/9;background:#07050d center/cover}.fhi-c img{width:100%;height:100%;object-fit:cover;display:block}.fhi-c b{display:block;padding:7px 10px 0;font-size:14px;line-height:1.25}.fhi-c small{display:block;padding:1px 10px 9px;opacity:.7}
.fhi-c[disabled]{opacity:.5;cursor:default}.fhi-c[disabled]:hover{border-color:#ffffff26}
.fhi-h{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin:20px 0 0}.fhi-h h3{margin:0}.fhi-h p{margin:.2em 0 0;opacity:.8}
@media(max-height:430px){.fhi-st{bottom:max(4%,12px)}.fhi button{min-height:40px;padding:6px 14px;font-size:14px}}
@media(prefers-reduced-motion:reduce){.fhi.livre .fhi-img{animation:none}}`;
 document.head.appendChild(s)}

/* ---------- lecture plein écran ---------- */
function joue(nom,o){
 o=o||{};if(!J||cours||!(nom in PAR))return Promise.resolve('non');
 css();const [,titre,duree,nbi,ecrit,sur]=TOUT[PAR[nom]],actif=document.activeElement;
 textes().then(()=>{});
 return new Promise(rend=>{
  const d=document.createElement('div'),q=x=>d.querySelector(x);
  d.id='fhi';d.className='fhi caaa-ov net att';d.tabIndex=-1;d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label',titre);
  d.innerHTML='<img class="fhi-img" alt=""><div class="fhi-roue"></div><div class="fhi-tit"><small>Le Dernier Serment</small><b></b></div><p class="fhi-st" aria-live="polite"></p><div class="fhi-fil"><i></i></div><div class="fhi-fin"><b></b><p></p></div><button type="button" class="fhi-son2">Activer le son</button><nav><button type="button" class="fhi-so"></button><button type="button" class="fhi-pz">Pause</button><button type="button" class="fhi-pa">Passer ✕</button></nav>';
  if(sur)q('.fhi-tit small').textContent=sur;q('.fhi-tit b').textContent=titre;if(ecrit)q('.fhi-tit').hidden=true;const im=q('.fhi-img');im.onerror=()=>{im.style.visibility='hidden'};im.onload=()=>{im.style.visibility=''};im.src=image(nom);
  if(lent)lent--;                                             /* ligne trop lente : version légère pour deux films, puis nouvel essai */
  let v=null,mode='film',vu=false,pause=false,fini=false,t=0,att=0,av=performance.now(),ne=performance.now()+700,regle=true,refus=false,force=null,sti=-1,imi=0,carteT=0,reparti=0,dernier=0;
  requestAnimationFrame(()=>requestAnimationFrame(()=>ne=Math.min(ne,performance.now())));
  const tot=e=>e&&e.isTrusted&&(e.repeat||e.timeStamp-ne<420);          /* fin d'un double-clic : ne passe pas aussi le film */
  function son(){
   if(!v||!regle&&refus)return;const n=force===false?0:force&&!niveau()?.8:niveau(),ok=n>0&&!refus;
   v.muted=!ok;if(ok&&regle)v.volume=n;
   d.classList.toggle('muet',refus&&n>0&&mode==='film');
   q('.fhi-so').textContent=ok||refus&&n>0?'Son activé':'Son coupé';q('.fhi-so').setAttribute('aria-pressed',String(n>0));
   if(ok&&!v.paused)try{window.VieSon&&VieSon.efface(.25,1,600)}catch(e){}}
  function branche(x){
   v=x;try{v.volume=.4;regle=Math.abs(v.volume-.4)<.02}catch(e){regle=false}
   d.insertBefore(v,q('.fhi-roue'));v.onended=()=>termine();v.onerror=()=>souci();son()}
  function lance(){
   if(!v||pause||fini)return;son();const p=v.play();
   if(p)p.catch(e=>{if(fini||pause)return;if(e.name==='NotAllowedError'&&!refus){refus=true;son();lance()}else if(e.name==='NotAllowedError')livre();else if(e.name!=='AbortError')souci()})}
  /* la vidéo ne suit pas : d'abord la version légère au même endroit, puis les images fixes */
  function souci(){
   if(fini||mode!=='film')return;
   if(v&&!v._l){lent=3;const x=v;branche(neuve(nom));v.currentTime=t;jette(x);vu=false;att=0;d.classList.remove('joue');d.classList.add('att');lance()}else livre()}
  let ost=0,prevu=false;const enAttente=x=>{if(ost===x||!window.MusCine)return;ost=x;if(x)MusCine.film(nom,x>1);else MusCine.arrete(800)};   /* v356 : musique tant que le film n'a pas sa voix à lui */
  function livre(){if(fini||mode==='livre')return;mode='livre';enAttente(1);jette(v);v=null;d.classList.remove('joue','att','muet');d.classList.add('livre');q('.fhi-so').hidden=true;textes().then(x=>{if(!x&&!fini)setTimeout(()=>termine(),2600)})}
  const L=()=>TX&&TX[nom]||[];
  function texte(){const l=L();let k=-1;for(let i=0;i<l.length;i++)if(t>=l[i][0]-.05&&t<l[i][1]+.25)k=i;if(k!==sti){sti=k;q('.fhi-st').textContent=k<0?'':l[k][2]}}
  function termine(){
   if(fini||d.classList.contains('carte'))return;
   let k=null;try{k=typeof o.carte==='function'?o.carte():o.carte}catch(e){}
   if(k&&k.titre){if(v)v.pause();if(ost||force!==false&&window.MusCine&&MusCine.prete(nom))enAttente(1);d.classList.add('carte');q('.fhi-fin b').textContent=k.titre;q('.fhi-fin p').textContent=k.sous||'';q('.fhi-pz').hidden=q('.fhi-so').hidden=true;q('.fhi-pa').textContent='Continuer ›';try{J('sfx')(k.son||'lvl')}catch(e){}carteT=setTimeout(()=>fin('fini'),Math.max(2600,k.ms||0))}
   else fin('fini')}
  function fin(r){
   if(fini)return;fini=true;clearInterval(iv);clearTimeout(carteT);removeEventListener('keydown',clav,true);removeEventListener('resize',taille);document.removeEventListener('visibilitychange',cache);
   const g=v&&!v.muted?v.volume:0,x=v;let k=0;v=null;if(ost){ost=0;MusCine.relais()}musique(false);
   const ff=x&&setInterval(()=>{try{if(g&&regle)x.volume=Math.max(0,g*(1-++k/6));else k++}catch(e){}if(k>=6){clearInterval(ff);jette(x)}},45);
   cours=null;d.removeAttribute('id');
   d.classList.add('sort');
   const part=()=>{d.style.pointerEvents='none';d.classList.remove('on');setTimeout(()=>d.remove(),320)};
   try{if(actif&&actif.isConnected)actif.focus({preventScroll:true})}catch(e){}
   if(o.couvre)setTimeout(part,480);else part();
   if(r==='passe'&&d.classList.contains('carte'))r='fini';
   rend(r)}
  const bascule=()=>{pause=!pause;q('.fhi-pz').textContent=pause?'Reprendre':'Pause';if(v)pause?v.pause():lance()};
  const saute=n=>{if(d.classList.contains('carte'))return;t=clamp(t+n,0,duree-.4);if(v&&v.duration)v.currentTime=Math.min(t,v.duration-.3)};
  const clav=e=>{
   e.stopImmediatePropagation();const k=e.key;if(!['Escape','Enter',' ','ArrowRight','ArrowLeft','p','P'].includes(k))return;e.preventDefault();if(tot(e))return;
   if(k==='Escape')return fin('passe');if(d.classList.contains('carte'))return fin('fini');
   if(k==='ArrowRight')saute(5);else if(k==='ArrowLeft')saute(-5);
   else{const b=document.activeElement;if(k!=='p'&&k!=='P'&&b&&d.contains(b)&&b.tagName==='BUTTON')b.click();else bascule()}};
  const cache=()=>{if(document.hidden){if(v)v.pause()}else{att=0;av=performance.now();if(!pause)lance()}};
  const taille=()=>{const r=d.clientWidth/(d.clientHeight||1);d.classList.toggle('large',r>1.5&&r<2.4)};
  const iv=setInterval(()=>{
   if(o.garde&&!o.garde())return fin('non');
   const n=performance.now(),dt=Math.min(160,n-av);av=n;if(document.hidden||pause||d.classList.contains('carte'))return;
   if(mode==='film'){
    son();att+=dt;
    if(v.currentTime>dernier+.01||v.currentTime<dernier-.5){dernier=t=v.currentTime;att=0;enAttente(0);if(!vu){window.MusCine?.cede();window.MusCine?.fond(0)}d.classList.remove('att');if(!vu&&v.videoWidth){vu=true;d.classList.add('joue')}}
    else if(att>700){d.classList.add('att');if(!vu&&!ost&&att>1500)enAttente(2)}
    if(v.paused&&!v.ended&&att>400&&!v.seeking)lance();
    if(att>(vu?6000:9000)){att=0;souci()}
   }else{
    t+=dt/1000;const k=Math.min(nbi-1,Math.floor(t/duree*nbi));if(k!==imi){imi=k;im.style.animation='none';im.src=image(nom,k);void im.offsetWidth;im.style.animation=''}
    if(t>=duree)termine()}
   if(o.carte&&!prevu&&vu&&t>duree-25){prevu=true;try{MusCine.pourFilm(nom)}catch(e){}}      /* la musique du carton arrive pendant la fin du film */
   if(t>5.2)d.classList.add('tard');texte();q('.fhi-fil i').style.width=clamp(t/duree*100,0,100)+'%';
  },80);
  cours={nom,fin:r=>fin(r||'non'),plein:()=>d.classList.contains('on')&&performance.now()-ne>250};
  document.body.appendChild(d);taille();void d.offsetWidth;d.classList.add('on');musique(true);
  addEventListener('resize',taille);addEventListener('keydown',clav,true);document.addEventListener('visibilitychange',cache);
  q('.fhi-pa').onclick=e=>{e.stopPropagation();if(!tot(e))fin('passe')};
  q('.fhi-pz').onclick=e=>{e.stopPropagation();bascule()};
  q('.fhi-so').onclick=e=>{e.stopPropagation();const n=v&&!v.muted;refus=false;force=!n;son()};
  d.addEventListener('pointerdown',()=>{if(refus){refus=false;son()}},true);
  ['click','pointerdown','pointerup','touchstart','touchend','mousedown','wheel'].forEach(k=>d.addEventListener(k,e=>{if(k==='click'&&d.classList.contains('carte')&&!tot(e))fin('fini');e.stopPropagation()},{passive:true}));
  try{d.focus({preventScroll:true})}catch(e){}
  if(eco()){mode='film';livre()}else{const p=prends(nom);p.currentTime&&(p.currentTime=0);branche(p);if(p.error)souci();else lance()}
 })}

/* ---------- la séquence du prochain moment arrive d'avance ---------- */
let preT=0;
function prevoit(){
 if(preT||!J)return;preT=setTimeout(()=>{preT=0;
  try{
   const sv=SV(),S=J('S'),G=J('G');if(!sv||cours||eco()||net().type==='cellular'||document.hidden||S.pvp||!sv.prologueDone||sv.hist&&sv.hist.off)return;   /* forfait mobile : rien d'avance, le film part à la demande */
   const hv=(sv.hist||{}).v||{},s=(sv.histStage|0)+1,w=(s-1)/6|0,k=(s-1)%6,O=window.Onboarding,de=x=>O&&O.filmEtape?O.filmEtape(x):'';let id='',m;
   if(S.screen==='battle'){if(!G||G.kind!=='hist'||G.histStage!==s)return;if(k===5&&w<15)id=(w>9?'c2-':'')+'fin-'+w;else if(s===100)id='mue';else id=de(s+1)}
   else if(S.screen==='home')id=de(s);
   if(id==='cine_02'){window.FilmsPacte?.prepare?.(2);return}
   if(id&&hv[id==='mue'?'film-mue':id]!==1){const n=pour(id)||(m=/^cine_0([3-8])$/.exec(id))&&pour('monde-'+(m[1]-3));if(n)prepare(n)}
  }catch(e){}
 },2500)}

/* ---------- Chroniques : tout le film, séquence par séquence ---------- */
function galerie(){
 css();const n=LISTE.filter(x=>ouverte(x[0])).length;
 return `<div class="fhi-h"><div><h3>Le Dernier Serment · le film de l’Histoire</h3><p>${n} séquence${n>1?'s':''} sur ${LISTE.length} : chacune s’ouvre quand tu vis son moment.</p></div>${n?'<button type="button" class="btn big" data-x="his:film:tout">▶ Regarder à la suite</button>':''}</div>
 <div class="fhi-gal">${LISTE.map(([nom,t,s])=>ouverte(nom)?`<button type="button" class="fhi-c" data-x="his:film:${nom}"><span><img loading="lazy" alt="" src="${image(nom)}"></span><b>${t}</b><small>${secs(s)}</small></button>`:`<button type="button" class="fhi-c" disabled><span></span><b>À découvrir</b><small>${secs(s)}</small></button>`).join('')}</div>`}
async function regarde(nom){
 if(cours)return;if(nom!=='tout'){if(nom in PAR&&ouverte(nom))await joue(nom);return}
 for(const [k] of LISTE.filter(x=>ouverte(x[0]))){const i=LISTE.findIndex(x=>x[0]===k),r=joue(k,{couvre:1});setTimeout(()=>{const s=LISTE[i+1];if(s&&ouverte(s[0])&&cours)prepareApres(s[0])},4000);if(await r!=='fini')break}}
function prepareApres(nom){const c=cours;cours=null;prepare(nom);cours=c}

window.FilmHistoire={init(ev){J=ev},adresse:nom=>adresse(nom,leger()),pour,joue,duree:nom=>nom in PAR?secs(TOUT[PAR[nom]][2]):'',prepare,prevoit,ouverte,galerie,regarde,liste:LISTE,actif:()=>!!cours,plein:()=>!!cours&&cours.plein(),coupe:()=>cours&&cours.fin(),etat:()=>({cours:cours&&cours.nom,pret:pret&&pret.nom,lent,base:BASE})};
})();
