/* histoire.js — Arène des Dragons : l'univers, les scènes d'histoire (petites cinématiques) et l'écran « Chroniques ».
   Textes : graphisme/lore.json (lu une seule fois au démarrage). Sans ce fichier ou sans histoire.js, le jeu ne change pas.
   Accroches dans index.html : essais/patch_histoire.py.
   Sauvegarde : une seule clé, SV.hist = {v:{scène:1 vue | 2 débloquée sans l'avoir vue}, p:{page:1}, off:0|1, lib:[{dragon,boss}]}.
     Une vieille partie sans SV.hist : toutes les scènes déjà dépassées sont rangées dans les Chroniques (rien ne se rejoue d'un coup),
     seule l'ouverture se joue une fois.
   Les scènes se jouent seules : ouverture (accueil, une fois), début de chaque monde (carte de campagne), avant le boss de monde
     (au clic « Combattre » de l'étape 6, 12…), après le boss (au retour sur l'accueil ou la carte), épilogue, Astraé et Nihil gagnés.
     Toujours un bouton « Passer », un toucher fait avancer, Échap passe tout. Réglage dans les Chroniques pour les couper.
   Pour les autres fichiers du jeu (Titans, Donjon, Aventure…) :
     Histoire.jouer(id, {dragon, boss, decor, ensuite})  -> Promise ; id = une scène de lore.json (ou ajoutée), ou un objet scène.
         'liberation' : Histoire.jouer('liberation', {dragon:'<id>', boss:'<id>'}) — chaînes de fer gris brisées, le dragon rejoint.
         À appeler hors combat. À la fin, l'écran en cours est redessiné (ou ensuite() est appelée à la place).
     Histoire.page(id)        -> débloque une page des Chroniques (ex. 'titans', 'cote').
     Histoire.ajouter({scenes:{id:{…}}, pages:[{id,titre,texte,debloque:'manuel'}]}) -> ajoute des scènes / pages.
     Histoire.vu(id)          -> la scène a-t-elle déjà été vue ? */
(function(){
'use strict';
let J=null,LORE=null,CH=null;
const F=n=>J(n),SVx=()=>J?F('SV'):null,Sx=()=>F('S'),V=()=>!!F('V'),D3=()=>V()&&!/^(astrae|nihil|liberation|ouverture|epilogue)$/.test(H.id);
const H={on:0,sc:null,o:null,id:'',i:-1,t:0,ms:0,tx:'',n0:0,acts:[],g:null,decor:'',ecran:'',res:null,raf:0,last:0,att:0,trans:0,fov:50,fovPunch:0,pause:0,ambT:0,w:0,h:0,ev:{},logo:0,img:null};
const AUTO=['ouverture','epilogue','astrae','nihil'];
const NW=()=>Math.min(10,(F('WORLDS')||[]).length,(F('STORY')||[]).length);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),sm=e=>e*e*(3-2*e),lerp=(a,b,k)=>a+(b-a)*k;

/* ---------- chargement des textes ---------- */
let HKO=0;   // heure du dernier chargement raté des textes (0 = aucun échec) : voir vue()
function charger(){
 if(LORE)return Promise.resolve(LORE);if(CH)return CH;
 CH=(window.fetch?fetch('graphisme/lore.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null):Promise.resolve(null)).then(j=>{LORE=j&&j.scenes?j:null;if(LORE)setTimeout(apres,50);else CH=null;return LORE},()=>{CH=null;return null});
 return CH}
function ajouter(o){charger().then(L=>{if(!L||!o)return;if(o.scenes)Object.assign(L.scenes,o.scenes);if(o.pages)o.pages.forEach(p=>{const i=L.pages.findIndex(x=>x.id===p.id);if(i>=0)L.pages[i]=p;else L.pages.push(p)})})}

/* ---------- état sauvegardé ---------- */
function etat(){
 const SV=SVx();if(!SV)return{v:{},p:{},off:0,lib:[]};let h=SV.hist;
 if(h&&typeof h==='object'&&h.v&&typeof h.v==='object'){if(!h.p)h.p={};if(!Array.isArray(h.lib))h.lib=[];return h}
 h=SV.hist={v:{},p:{},off:0,lib:[]};
 const n=NW(),cw=Math.floor((SV.histStage||0)/6),seen={};
 for(let w=0;w<n;w++)['monde-','boss-','fin-'].forEach(k=>{const id=k+w;if(!ouvert(id))return;if(k==='monde-'&&w>=cw&&!seen[w])return;h.v[id]=2});
 ['epilogue','astrae','nihil'].forEach(id=>{if(ouvert(id))h.v[id]=2});
 return h}
function ouvert(id){
 const SV=SVx()||{},s=(SV.histStage||0);let m;
 if((m=/^serment-(9[1-9]|100)$/.exec(id)))return s>=Number(m[1])-1;
 if(id==='ouverture')return true;
 if((m=/^monde-(\d+)$/.exec(id)))return s>=6*m[1];
 if((m=/^boss-(\d+)$/.exec(id)))return s>=6*m[1]+5;
 if((m=/^fin-(\d+)$/.exec(id)))return s>=6*m[1]+6;
 if(id==='epilogue')return s>=6*NW();
 if(id==='astrae'||id==='nihil')return !!(SV.owned||{})[id];
 return !!(SV.hist&&SV.hist.v&&SV.hist.v[id])}
const vu=id=>etat().v[id]===1;
function page(id){const h=etat();if(h.p[id])return;h.p[id]=1;try{F('save')()}catch(e){}}

/* ---------- déclenchement automatique ---------- */
function prochaine(ecran){
 const h=etat(),v=h.v,n=NW();
 if(ecran==='home'&&!v.ouverture&&(!window.Onboarding||SVx().prologueDone))return 'ouverture';
 for(let w=0;w<n;w++)if(!v['fin-'+w]&&ouvert('fin-'+w))return 'fin-'+w;
 if(!v.epilogue&&ouvert('epilogue'))return window.CineAAA&&v['fin-9']&&(SVx().histStage|0)>=60&&!(SVx().cineAAA||{}).cine_10?'':'epilogue';   /* la fin de la cinématique 10 d'abord (voir pickAuto) */
 for(const id of ['astrae','nihil'])if(!v[id]&&ouvert(id))return id;

 return ''}
function libre(){const S=Sx();return !H.on&&LORE&&J&&!etat().off&&(S.screen==='home')&&!S.fsAsk&&!S.fsHelp&&!S.modal&&!document.hidden&&!document.querySelector('.caaa-ov,#mix-clans')}
function apres(){
 if(!J||H.on||H.att||!libre())return;
 const ec=Sx().screen,id=prochaine(ec);if(!id)return;
 H.att=setTimeout(()=>{H.att=0;if(libre()&&Sx().screen===ec&&prochaine(ec)===id)jouer(id)},450)}
function suit(){
 if(!J||!LORE||H.on||etat().off)return false;const S=Sx();
 if(!(S.screen==='home')||S.fsAsk||S.fsHelp||S.modal||document.hidden)return false;
 const id=prochaine(S.screen);if(!id)return false;clearTimeout(H.att);H.att=0;jouer(id);return true}
/* avant le combat contre le boss d'un monde (étapes 6, 12, …) : la scène, puis le combat */
function avant(s){
 if(H.on||!LORE||!J||etat().off||(s-1)%6!==5)return false;
 const w=(s-1)/6|0,id='boss-'+w,SV=SVx();if(w>=NW()||etat().v[id]===1||s!==(SV.histStage||0)+1)return false;
 jouer(id,{ensuite:()=>F('startSolo')(s)});return true}

/* ---------- construction des scènes ---------- */
function nomDe(x){if(!x)return '';try{const c=F('byId')(x);if(c&&c.name)return String(c.name).split(',')[0]}catch(e){}return String(x)}
function fmt(s,o){
 if(s==null)return '';const L=LORE||{},C=L.cote||{},SV=SVx()||{};
 return String(s).replace(/\{(dragon|boss|lieur|cote\.\w+|titans\.\w+)\}/g,(a,k)=>{
  if(k==='dragon')return nomDe(o&&o.dragon)||'un dragon captif';if(k==='boss')return nomDe(o&&o.boss)||'le geôlier';if(k==='lieur')return SV.name||'Lieur';
  if(k.startsWith('titans.'))return (L.titans||{})[k.slice(7)]||'';
  const v=C[k.slice(5)];return v?nomDe(v):(/boss/.test(k)?'un geôlier':'un dragon captif')})}
function idDe(x,o){if(x==='{dragon}')return o&&o.dragon;if(x==='{boss}')return o&&o.boss;return x}
/* nom à afficher au-dessus d'un texte du boss : seulement si c'est lui qui parle (réplique qui commence par « ), pas sur un récit */
const parle=(boss,t)=>/^\s*«/.test(t||'')?nomDe(boss):'';
function scMonde(w,k){
 const L=LORE,M=(L.mondes||[])[w],ST=F('STORY')[w],W=F('WORLDS')[w];if(!M||!ST||!W)return null;
 const env=W[0],boss=W[2],el=(F('WEL')||[])[w]||'ombre',cre=((F('CRE')||[])[w]||[]).filter(id=>{try{return !!F('byId')(id)}catch(e){return false}}),act1=cre.slice(0,3),ch=ST.t.split(/\s+[—-]\s+/);
 if(k==='monde')return{titre:ST.t,musique:'menu',plans:[
  {t:'carte',titre:ch[1]||ST.t,sous:ch[0]+' · '+W[1],ms:2900,son:'swipe'},
  {t:'3d',decor:env,cam:'survol',zoom:.82,acteurs:act1.map((id,i)=>({id,x:(i-1)*3.8,z:i===1?-1.6:.7,jeu:i===1?'gris rugit':'gris'})),face:'cam',texte:M.intro[0]+' '+M.intro[1]},
  {t:'3d',decor:env,cam:'epique',acteurs:[{id:boss,x:0,z:-5.8,taille:1.75,jeu:'gris rugit'}],face:'cam',texte:M.intro[2],son:'debuff:'+el}]};
 if(k==='boss')return{titre:'Avant le combat : '+nomDe(boss),musique:'boss',plans:[
  {t:'3d',decor:env,cam:'contre',zoom:1.35,haut:document.documentElement.classList.contains('short')?.55:.8,acteurs:[{id:boss,x:0,z:-5,taille:1.85,jeu:'entre gris rugit'}],face:'cam',texte:M.avant,son:'ult:'+el},
  {t:'tableau',img:boss,qui:parle(boss,M.citation),texte:M.citation},
  {t:'carte',titre:'Combat !',sous:nomDe(boss)+' · étape '+(6*w+6),ms:1700,son:'crit'}]};
 if(k==='fin'){const team=((SVx()||{}).team||[]).filter(id=>(SVx().owned||{})[id]).slice(0,3),P=[
  {t:'3d',decor:env,cam:'orbite',acteurs:[{id:boss,x:0,z:-4,taille:1.7,jeu:'tombe'}].concat(team.map((id,i)=>({id,x:(i-1)*3.2,z:3,face:[0,-4]}))),face:'aucun',texte:M.fin[0],son:'cast:lumiere'},
  {t:'tableau',img:boss,qui:parle(boss,M.fin[1]),texte:M.fin[1]}];
  if(w<5)P.push({t:'carte',titre:'Serment d’Union '+(w+1)+' / 5',sous:w<4?'Encore '+(4-w)+(w<3?' Clans':' Clan')+' à rallier.':'Les cinq Clans sont unis.',ms:2600,son:'lvl'});
  if(M.carte_fin)P.push({t:'carte',titre:M.carte_fin[0],sous:M.carte_fin[1],ms:3400,son:'win'});
  else if(w>=5)P.push({t:'carte',titre:nomDe(boss)+' vaincu',sous:w===NW()-1?'La dernière page de l’histoire se tourne.':'Les captifs sont libres.',ms:2400,son:'win'});
  return{titre:'Après le combat : '+nomDe(boss),musique:'menu',plans:P}}
 return null}
/* Acte IV. Le journal et les scènes partagent les mêmes titres et amorces. */
const dernierActe=[
 {t:'Chapitre 16 – Le siège de la Citadelle',
  i:'Sous les débris de la Citadelle astrale, six feux brûlent encore. Au premier signal, une armée surgit du port. Les cinq Clans se rassemblent sur les remparts.',
  q:'« Nous avons laissé une porte ouverte. Juste assez grande pour vous. »',
  o:'Les portes du Panthéon cèdent. Sur leur face intérieure, des milliers de noms ont été gravés à la pointe d’un couteau. Nihil reconnaît le premier.',
  s:[
   ['Le premier feu','Le premier des six feux vire au bleu. La mer se retire du port et découvre l’armée d’Abysmalis, déjà au pied de la Citadelle des Dragons.',['Le port à sec','La marée d’Abyssor']],
   ['Les remparts','Des racines percent le mortier et descellent les pierres. Les gardes marchent sur un mur qui se dérobe sous leurs pieds.',['Les ronces du fossé','Les brise-murailles']],
   ['Le dernier convoi','Les couveuses quittent la Citadelle par le col. Au-dessus du dernier traîneau, la neige prend la forme de deux bois immenses.',['Les éclaireurs du col','Le Roi Wendigo']],
   ['Le retour des cinq Clans','Un fanion blanc se lève sur le col. Les œufs sont à l’abri. Les cinq Clans sortent ensemble et remontent la route des forges.',['Les machines de siège','La forge de Kragor']],
   ['Le général de l’Abîme','Séraphon commande ses troupes par éclats de lumière. Son aile brisée renvoie chaque signal vers le cinquième feu.',['La garde solaire','Le général Séraphon']],
   ['Les portes du Panthéon','Le dernier feu brûle entre deux vantaux de fer noir. Derrière eux, quelqu’un frappe trois coups, attend, puis recommence.',['Les guetteurs du seuil','Les gardiens des portes']]
  ]},
 {t:'Chapitre 17 – Le Dernier Serment',
  i:'Dans le Panthéon, une piste de sang séché relie la salle des trophées aux cachots. Tout au bout, une lame de chasseur attend son maître.',
  q:'« Je me souviens du goût de leur feu. Et toi, te souviens-tu de leurs noms ? »',
  o:'Les cinq Serments se referment. Abysmalis est banni au fond du Donjon. À la Citadelle, les dragons libérés inscrivent leurs noms à côté des nôtres.',
  s:[
   ['Le premier trophée','Le premier nom est celui d’un dragon. À côté, une main humaine a gravé une date, puis une phrase. « Aujourd’hui, j’ai craché du feu. »',['La salle des trophées','Les souvenirs du chasseur']],
   ['Les voix sous la pierre','Trois coups résonnent encore. Cette fois, tes dragons répondent. Sous les dalles, des centaines de griffes martèlent le plafond des cachots.',['Les sentinelles des geôles','Les maîtres des chaînes']],
   ['La parole de Nihil','Les captifs se sont envolés. Seul Nihil reste devant les chaînes ouvertes. Il en ramasse un maillon et le pose dans ta main.',['Les ombres du Pacte','La garde du trône']],
   ['Le Dernier Serment','Un homme aiguise son couteau devant un trône vide. Quatre lieutenants s’inclinent quand il se lève. Abysmalis a repris son premier visage.',['Le chasseur et ses quatre lieutenants','Le dragon aux cinq souffles','La faille de Nihil']]
  ]}
];
const voix=[
 ['leviathan','Léviathan','« Je retiendrai la mer. Repousse ceux qui marchent sur son lit, ou l’eau les portera jusqu’aux nids ! »'],
 ['gaia','Gaïa','« Mes racines tiennent les pierres ensemble. Coupe celles qui suintent de la sève noire. Vite ! »'],
 ['celeste','Céleste','« Je vois encore un œuf dans la cour. Je vais le chercher. Garde le col ouvert jusqu’à mon retour. »'],
 ['kaldera','Kaldera','« La dernière fois que j’ai franchi ces portes, c’était pour brûler les nids de la Nuit. Aujourd’hui, ses éclaireurs me montrent le chemin. »'],
 ['solarion','Solarion','« Céleste m’a confié le miroir de l’Aube. Je peux renvoyer un seul ordre au général. Que dirais-tu de “retraite” ? »'],
 ['nihil','Nihil','« Trois coups. C’est ainsi que les petits de mon clan appelaient leurs parents sous les décombres. Écartez-vous. »'],
 ['chasseur','Nihil','« Il y a mille ans, Abysmalis était un chasseur humain. À chaque victime, il absorbait la force d’un dragon. Les écailles ont suivi, puis les ailes. »'],
 ['gaia','Gaïa','« Les chaînes passent toutes dans le même anneau. Brise-le et chaque prisonnier pourra ouvrir la cage de son voisin. »'],
 ['nihil','Nihil','« Quand tu as brisé mon pacte, j’étais libre de partir. Je suis resté. Aujourd’hui, je choisis de combattre à tes côtés. »'],
 ['dj_abysmalis','Abysmalis','« Les cinq Fondateurs m’ont enfermé une fois. Leurs descendants se sont déchirés pour ma liberté. Qui prêtera encore serment avec toi ? »']
];
function sceneSerment(s){
 const [titre,texte]=dernierActe[s>96?1:0].s[(s-91)%6],[img,qui,replique]=voix[s-91];
 const plans=[{t:'carte',titre,sous:'Acte IV · Étape '+s,ms:1700,son:'swipe'},
  {t:'tableau',img:s===100?'chasseur':img,texte},
  {t:'tableau',img:s===97?'nihil':img,qui,texte:replique}];
 if(s===97)plans.push({t:'tableau',img:'dj_abysmalis',texte:'Sur la dernière fresque, le chasseur est devenu dragon. Cinq silhouettes l’enchaînent au fond du Donjon. Dans sa griffe, il serre encore son couteau.'});
 if(s===99)plans.push({t:'tableau',img:'nihil',qui:'Nihil',texte:'« J’ouvrirai une faille jusqu’au Donjon. Quand tu la verras, frappe. Nous le renverrons là où les Fondateurs l’avaient scellé. »'});
 return {id:'serment-'+s,titre,musique:s===100?'boss':'menu',plans};
}
function serment(s,ensuite){
 if(!J||s<91||s>100||etat().off||vu('serment-'+s)||s!==(SVx().histStage|0)+1)return false;
 if(!H.on)jouer(sceneSerment(s),{ensuite});
 return true;
}
function construire(id,o){
 if(/^serment-(9[1-9]|100)$/.test(id))return sceneSerment(Number(id.slice(8)));
 if(!LORE)return null;let m;
 if((m=/^(monde|boss|fin)-(\d+)$/.exec(id)))return scMonde(+m[2],m[1]);
 const sc=LORE.scenes[id];if(!sc)return null;
 if(id==='liberation'&&!(o&&o.dragon))return null;
 if(id==='epilogue'&&window.CineAAA&&CineAAA.apresDuel&&CineAAA.apresDuel())return Object.assign({},sc,{plans:sc.plans.filter(p=>p.img!=='nihil')});
 return sc}

/* ---------- lecteur ---------- */
function jouer(id,o){
 o=o||{};if(H.on){return Promise.resolve(false)}H.on=1;
 const nom=typeof id==='object'?id.id:id,seq=window.FilmHistoire&&FilmHistoire.pour(nom);if(seq)return filme(nom,seq,o);
 return charger().then(()=>{
  let sc=null;try{sc=typeof id==='object'?id:construire(id,o)}catch(e){console.warn('Histoire :',e)}
  if(!sc||!sc.plans||!sc.plans.length){H.on=0;if(o.ensuite)o.ensuite();return false}
  return new Promise(res=>{try{demarrer(typeof id==='object'?(id.id||''):id,sc,o,res)}catch(e){console.warn('Histoire :',e);H.on=0;if(o.ensuite)o.ensuite();res(false)}})})}
/* v356 : la séquence du long métrage à la place de la scène 3D. Mêmes suites : scène vue, sauvegarde, combat ou retour à l'écran. */
function carteDe(id){
 const sc=construire(id,{}),C=((sc&&sc.plans)||[]).filter(p=>p.t==='carte'),n=C.length;let c=null,avant='';
 if(/(^|-)fin-\d+$/.test(id)){c=C[n-1];if(id==='fin-4'&&n>1)avant=C[n-2].titre+'. '}
 else if(/^c2-boss-/.test(id))c=C.find(p=>/^Règle/.test(p.titre||''));
 else if(id==='epilogue')c=C[n-1];
 return c?{titre:fmt(c.titre),sous:avant+fmt(c.sous),ms:c.ms}:null}
function filme(id,seq,o){
 clearTimeout(H.att);H.att=0;Object.assign(H,{film:1,sc:null,o,id});
 return FilmHistoire.joue(seq,{couvre:1,carte:()=>carteDe(id)}).then(r=>{
  Object.assign(H,{film:0,on:0,o:null});if(r==='non')return false;   /* coupé par un combat de groupe : rien ne suit */
  const h=etat(),SV=SVx(),m=/^monde-(\d+)$/.exec(id);h.v[id]=1;
  if(m&&SV){SV.seen={};SV.seen[+m[1]]=1}
  if(id==='fin-9'&&SV)(SV.cineAAA=SV.cineAAA||{}).cine_10=1;         /* la dernière Chronique fait partie de cette séquence */
  try{F('save')()}catch(e){}
  try{F('auScene')()}catch(e){}
  try{if(o.ensuite)o.ensuite();else F('render')()}catch(e){console.warn('Histoire :',e);try{F('render')()}catch(x){}}
  try{if(!o.ensuite&&window.CineAAA&&CineAAA.suit)CineAAA.suit()}catch(e){}
  return r==='fini'})}
function demarrer(id,sc,o,res){
 style();const S=Sx();
 Object.assign(H,{on:1,sc,o,id,i:-1,res,ecran:S.screen,acts:[],decor:'',ev:{},trans:0,logo:0,pause:0,fovPunch:0,ambT:0});
 if(S.screen==='home'&&F('V')){try{F('HUB').live=true}catch(e){}}
 const d=document.createElement('div');d.className='hs';d.id='hs';
 d.innerHTML=`<div class="hs-tab"><div class="hs-flou"></div><img class="hs-img" alt=""></div><div class="hs-carte"><h2></h2><p></p></div><div class="hs-grad"></div><div class="hs-logo">Arène des Dragons</div>
 <div class="hs-bar hs-haut"></div><div class="hs-bar hs-bas"></div><div class="hs-st"><div class="hs-st-in"><span class="hs-por"></span><span class="hs-st-txt"><b class="hs-qui"></b><span class="hs-tx"></span></span></div></div><div class="hs-prog">${sc.plans.map(()=>'<i></i>').join('')}</div>
 <div class="hs-tap">Touche l’écran pour commencer</div><div class="hs-noir on"></div><div class="hs-ctrl"><button class="hs-pause" type="button">⏸ Pause</button><button class="hs-skip" type="button">Passer ›</button></div>`;
 document.body.appendChild(d);document.body.classList.add('hs-on');H.el=d;
 const bPause=d.querySelector('.hs-pause');
 bPause.addEventListener('click',e=>{e.stopPropagation();togglePause()});
 d.querySelector('.hs-skip').addEventListener('click',e=>{e.stopPropagation();fin(false)});
 d.addEventListener('pointerup',e=>{if(e.target.closest('.hs-ctrl'))return;avance()});
 if(V()){const T3=F('T3');H.g=new THREE.Group();T3.scene.add(H.g)}
 try{sc.plans.forEach(p=>enRetard(p).forEach(c=>F('b3One')(c)))}catch(e){}
 try{F('auScene')()}catch(e){}
 // l'ouverture attend un toucher si le son n'a pas encore le droit de jouer (les navigateurs l'exigent)
 const AU=F('AU'),SV=SVx();H.attente=id==='ouverture'&&SV.snd&&!(AU.ctx&&AU.ctx.state==='running');
 if(H.attente){d.classList.add('attente');d.querySelector('.hs-carte h2').textContent='Arène des Dragons';d.querySelector('.hs-carte p').textContent='';d.classList.add('carte');setTimeout(()=>d.querySelector('.hs-noir').classList.remove('on'),30)}
 else aller(0);
 H.last=performance.now();cancelAnimationFrame(H.raf);H.raf=requestAnimationFrame(tick)}
function togglePause(){
 if(!H.on||H.attente)return;
 H.pause=H.pause?0:1;
 const b=H.el&&H.el.querySelector('.hs-pause');
 if(b)b.textContent=H.pause?'▶ Reprendre':'⏸ Pause';
}
function avance(){
 if(!H.on||H.trans)return;
 if(H.attente){H.attente=0;H.el.classList.remove('attente');setTimeout(()=>{try{F('auScene')()}catch(e){}},60);return aller(0)}
 const p=H.sc.plans[H.i];if(!p)return;
 const tEnd=finFrappe();if(H.t<tEnd)H.t=tEnd;else aller(H.i+1)}
const VIT=30;
function finFrappe(){return 350+H.tx.length*VIT}
/* v295 : ennemis d'un plan dont le vrai modèle 3D n'est pas encore là */
const enRetard=p=>{try{return p.t==='3d'&&D3()?(p.acteurs||[]).map(a=>F('byId')(idDe(a.id,H.o))).filter(c=>c&&F('b3K')(c)==='enn'&&F('B3OK')[c.id]!==1):[]}catch(e){return[]}};
function duree(p){return p.ms||clamp(1900+H.tx.length*VIT,3000,7500)}
function aller(i){
 if(!H.on)return;const sc=H.sc;if(i>=sc.plans.length)return fin(true);
 const p=sc.plans[i],noir=H.el.querySelector('.hs-noir'),prev=sc.plans[H.i],lourd=p.t==='3d'&&D3()&&(p.decor||H.o.decor||'')!==H.decor;
 H.trans=1;noir.classList.add('on');
 const montre=n=>{if(!H.on||H.fini||H.sc!==sc)return;if(n&&enRetard(p).length)return setTimeout(montre,100,n-1);try{monter(i)}catch(e){console.warn('Histoire :',e)}H.trans=0;requestAnimationFrame(()=>noir.classList.remove('on'))};
 setTimeout(montre,prev||lourd?280:40,25)}
function monter(i){
 const sc=H.sc,p=sc.plans[i],o=H.o,d=H.el;H.i=i;H.t=0;H.ev={};H.fovPunch=0;
 [...d.querySelectorAll('.hs-prog i')].forEach((x,k)=>x.className=k<i?'ok':k===i?'cur':'');
 H.tx=fmt(p.texte||'',o);H.ms=duree(p);
 const quiTxt=p.qui?fmt(p.qui,o):'';
 d.querySelector('.hs-qui').textContent=quiTxt;d.querySelector('.hs-tx').textContent='';
 // Portrait de l'interlocuteur dans les sous-titres cinématiques
 const porEl=d.querySelector('.hs-por'),stIn=d.querySelector('.hs-st-in');
 if(porEl){
  let spId='';
  if(p.qui){spId=idDe(p.img,o)||(p.acteurs&&p.acteurs[0]?idDe(p.acteurs[0].id,o):'')}
  let spC=null;if(spId){try{spC=F('byId')(spId)}catch(e){}}
  if(spC&&quiTxt){
   const col=((F('ELS')||{})[spC.el]||{}).c||'#ffd166';
   porEl.innerHTML=F('pic')(spC);porEl.style.setProperty('--pc',col);porEl.style.display='inline-flex';
   if(stIn)stIn.classList.add('has-por');
  }else{porEl.innerHTML='';porEl.style.display='none';if(stIn)stIn.classList.remove('has-por')}
 }
 let t=p.t;const imgId=idDe(p.img,o)||(p.t==='3d'&&!D3()?idDe(((p.acteurs||[])[0]||{}).id,o):'');
 if(t==='3d'&&!D3())t=imgId?'tableau':'carte';
 // dragon sans illustration (nouveaux dragons) : le dragon en 3D, ou son nom sur une carte
 let q=p,AS='';try{AS=' '+(F('ARTS')||'')}catch(e){}
 if(t==='tableau'&&imgId&&AS.length>1&&!AS.includes(' '+imgId+':')){if(D3()){t='3d';q=Object.assign({},p,{t:'3d',decor:p.decor||H.decor||undefined,cam:'face',zoom:.8,acteurs:[{id:imgId,x:0,z:0,jeu:'rugit'}],face:'cam'})}else{t='carte';q=Object.assign({},p,{titre:nomDe(imgId),sous:''})}}
 d.classList.toggle('carte',t==='carte');d.classList.toggle('tableau',t==='tableau');d.classList.toggle('d3',t==='3d');
 d.classList.toggle('logo',!!p.logo);
 if(t==='carte'){d.querySelector('.hs-carte h2').textContent=fmt(q.titre||'',o);d.querySelector('.hs-carte p').textContent=fmt(q.sous||'',o)}
 if(t==='tableau')tableau(imgId);
 if(t==='3d')scene3d(q);
 if(p.son)son(p.son,p);
 // prépare l'image du plan suivant (une seule à la fois)
 const nx=sc.plans[i+1];if(nx){const id2=idDe(nx.img,o)||(nx.t==='3d'&&!D3()?idDe(((nx.acteurs||[])[0]||{}).id,o):'');if(id2&&(F('ART')||{})[id2]!=null){const im=new Image();im.src=F('ARTD')+id2+'.webp'}}}
function tableau(id){
 const d=H.el,im=d.querySelector('.hs-img'),fl=d.querySelector('.hs-flou'),ART=F('ART')||{},src=F('ARTD')+id+'.webp';
 const y=ART[id]!=null?clamp(Math.round((ART[id]-9)/.8),0,100):28;
 im.style.transition='none';im.style.transform='scale(1.02)';im.style.objectPosition=`50% ${y}%`;im.style.transformOrigin=`50% ${y}%`;
 im.onerror=()=>{im.style.visibility='hidden'};im.onload=()=>{im.style.visibility=''};im.src=src;fl.style.backgroundImage=`url("${src}")`;
 void im.offsetWidth;im.style.transition=`transform ${Math.round(H.ms+800)}ms linear`;im.style.transform='scale(1.13) translateY(-1.5%)'}
function son(k,p){const[n,el]=k.split(':');const e=el||(((p.acteurs||[])[0]||{}).id&&(()=>{try{return F('byId')(idDe(p.acteurs[0].id,H.o)).el}catch(e){return ''}})())||'feu';try{F('sfx')(n,e)}catch(x){}}

/* ---------- la 3D : décor du jeu, dragons et ennemis du jeu, caméra qui bouge ---------- */
const V3=()=>THREE.Vector3;
function scene3d(p){
 const T3=F('T3'),o=H.o;let decor=p.decor||o.decor||'';
 if(!decor){const c=(()=>{try{return F('byId')(idDe(((p.acteurs||[])[0]||{}).id,o))}catch(e){return null}})();decor=c&&c.el?(F('ELENV')[c.el]||'cieux'):'cieux'}
 if(decor!==H.decor){F('viewClear')(decor);H.decor=decor;H.envN=T3.envName;if(!H.g.parent)T3.scene.add(H.g)}
 F('clr')(H.g);H.acts=[];H.cam=preset(p.cam,p);
 if(p.fx==='sceau')sceau();
 const L=p.acteurs||[];
 L.forEach((a,k)=>{
  const id=idDe(a.id,o);let c=null;try{c=F('byId')(id)}catch(e){}if(!c||!c.look)return;
  const big=c.rar==='L'&&!c.npc&&L.length>3?1.05:1,m=F('buildModel')(c.look,0,(a.taille||1)*big);m.base.visible=false;
  const x=a.x||0,z=a.z||0;m.home=new THREE.Vector3(x,0,z);m.outer.position.copy(m.home);
  let f=a.face||p.face||'cam',ry=0;
  if(Array.isArray(f))ry=Math.atan2(f[0]-x,f[1]-z);else if(f==='centre')ry=Math.atan2(-x,-z);else if(f==='duel')ry=x<0?Math.PI/2*.85:-Math.PI/2*.85;else if(f==='aucun')ry=0;else{const cp=H.cam(0).pos;ry=Math.atan2(cp.x-x,cp.z-z)}
  m.ry=ry;m.outer.rotation.y=ry;H.g.add(m.outer);
  const u={m,team:0,dead:false,tpl:c,eff:[],sh:0,en:0,uid:'hs'+k},jeu=(a.jeu||'').split(/\s+/),A={u,m,c,jeu:new Set(jeu),k,dl:k*.18};
  if(A.jeu.has('entre')){A.de=m.home.clone().add(new THREE.Vector3((x<=0?-1:1)*7+(x===0?4:0),7.5,-5));m.outer.position.copy(A.de);m.fly=1}
  if(A.jeu.has('vole')){m.fly=1}
  if(A.jeu.has('tombe')){m.mats&&m.mats.forEach(q=>{if(q.color)q.color.multiplyScalar(.62)})}
  if(A.jeu.has('gris')&&m.eyes)m.eyes.traverse(q=>{if(q.material&&q.material.color){q.material=q.material.clone();q.material.color.set('#9aa0aa');if(q.material.emissive)q.material.emissive.set('#555a66')}});
  if(A.jeu.has('enchaine'))A.ch=chaines(m);
  H.acts.push(A)})}
function preset(nom,p){
 const v=(x,y,z)=>new THREE.Vector3(x,y,z),z=p.zoom||1,vis=p.vise?v(...p.vise):v(0,2,0);
 if(nom&&typeof nom==='object'){const a=v(...nom.de),b=v(...nom.a),l1=v(...(nom.vise||[0,2,0])),l2=v(...(nom.vise2||nom.vise||[0,2,0]));return k=>({pos:a.clone().lerp(b,k),look:l1.clone().lerp(l2,k)})}
 const P={
  monte:k=>({pos:v(Math.sin(k*.5)*2,lerp(1.4,9,k),lerp(10,17,k)*z),look:v(0,lerp(3.2,1.2,k),0)}),
  approche:k=>({pos:v(lerp(1.5,0,k),lerp(4.6,2.8,k),lerp(21,10.5,k)*z),look:v(0,lerp(2.6,2.2,k),-1)}),
  recul:k=>({pos:v(lerp(0,1.2,k),lerp(2.4,6.2,k),lerp(8,19,k)*z),look:v(0,lerp(2.2,2.8,k),0)}),
  orbite:k=>{const a=lerp(-.55,.55,k);return{pos:v(Math.sin(a)*13*z,lerp(4.2,3.4,k),Math.cos(a)*13*z),look:v(0,2.2,0)}},
  travelling:k=>({pos:v(lerp(-7,7,k),3.3,12*z),look:v(lerp(-2.5,2.5,k),2,0)}),
  survol:k=>({pos:v(lerp(-10.5,10.5,k),lerp(7.8,3.9,k),lerp(14.5,10.8,k)*z),look:v(lerp(-2.2,2.2,k),1.9,-1)}),
  epique:k=>({pos:v(lerp(-4.2,3.1,k),lerp(1.2,3.6,k),lerp(11.2,8.4,k)*z),look:v(0,lerp(2.5,3.3,k),-2.5)}),
  duel:k=>({pos:v(lerp(-8.8,-4.2,k),lerp(3.4,2.4,k),lerp(11.5,9.2,k)*z),look:v(0,2.2,0)}),
  contre:k=>({pos:v(lerp(2.4,1.2,k),lerp(.7,1,k),lerp(9.5,7.2,k)*z),look:v(0,lerp(4.4,5,k)*(p.haut||1),-1)}),
  face:k=>({pos:v(0,lerp(3.2,2.6,k),lerp(12.5,10.5,k)*z),look:vis})};
 return P[nom]||P.face}
function sceau(){
 const g=new THREE.Group(),add=(geo,c,op)=>{const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({toneMapped:false,color:c,transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;g.add(m);return m};
 const r1=add(new THREE.RingGeometry(3.2,3.58,72),'#ffd27a',.9),r2=add(new THREE.RingGeometry(2.15,2.34,5),'#c9a8ff',.85),r3=add(new THREE.CircleGeometry(3.2,48),'#6a3ac0',.24);
 const rOut=add(new THREE.RingGeometry(3.85,4.0,64),'#a855f7',.55);
 const cols=['#ff6a2a','#3aa6e8','#5fbf4e','#ffd84d','#a06be0'],pillars=[];
 for(let i=0;i<5;i++){
  const a=i/5*Math.PI*2,px=Math.sin(a)*2.75,pz=Math.cos(a)*2.75;
  const s=add(new THREE.CircleGeometry(.36,18),cols[i],.95);s.position.set(px,0,pz);
  const pil=new THREE.Mesh(new THREE.CylinderGeometry(.15,.34,7.8,14,1,true),new THREE.MeshBasicMaterial({toneMapped:false,color:cols[i],transparent:true,opacity:.26,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
  pil.position.set(px,3.9,pz);g.add(pil);pillars.push(pil);
 }
 const feGlow=add(new THREE.PlaneGeometry(.58,5.8),'#a855f7',0);feGlow.rotation.z=.5;feGlow.position.y=.02;
 const fe=add(new THREE.PlaneGeometry(.15,5.5),'#ffffff',0);fe.rotation.z=.5;fe.position.y=.04;
 g.position.y=.08;H.g.add(g);H.sceau={g,r1,r2,r3,rOut,pillars,fe,feGlow}}
function chaines(m){
 const g=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:'#8b909c',metalness:.85,roughness:.38,emissive:'#20232a'}),s=m.size||1,geo=new THREE.TorusGeometry(.17*s,.05*s,6,14);
 [[.95,1.2],[1.55,.85]].forEach(([h,r],j)=>{const n=j?9:12;for(let i=0;i<n;i++){const a=i/n*Math.PI*2,l=new THREE.Mesh(geo,mat);l.position.set(Math.sin(a)*r*s,h*s,Math.cos(a)*r*s);l.rotation.set(i%2?Math.PI/2:0,a,0);g.add(l)}});
 for(let k=0;k<2;k++){const side=k?1:-1;for(let i=0;i<6;i++){const l=new THREE.Mesh(geo,mat);l.position.set(side*(1.2+i*.32)*s,(.95-i*.16)*s,.2*s);l.rotation.set(i%2?Math.PI/2:0,0,Math.PI/2);g.add(l)}}
 m.outer.add(g);return g}
function briser(A){
 const g=A.ch;if(!g)return;const T=F('burstAt'),wp=new THREE.Vector3();
 g.children.forEach((l,i)=>{if(i%2)return;l.getWorldPosition(wp);try{T(wp.clone(),'#b8bcc8',3,1)}catch(e){}});
 g.parent&&g.parent.remove(g);A.ch=null;try{F('flash')('rgba(255,255,255,.55)');F('shake')(260)}catch(e){}
 try{F('sfx')('crit')}catch(e){}A.m.fly=1;A.vol0=H.t}
function elCol(c){try{return ((F('ELS')||{})[(c&&c.el)||'feu']||{}).c||'#ffd166'}catch(e){return '#ffd166'}}
function anim(A,t,dt){
 const m=A.m,u=A.u,tt=H.t/1000-A.dl,ev=k=>{const key=A.k+':'+k;if(H.ev[key])return false;H.ev[key]=1;return true},ec=elCol(A.c);
 if(A.de){const p=clamp(tt/1.6,0,1),e=1-Math.pow(1-p,3);m.outer.position.lerpVectors(A.de,m.home,e);m.outer.position.y=A.de.y*(1-e)+Math.sin(e*Math.PI)*1.2;if(p>=1){A.de=null;if(!A.jeu.has('vole'))m.fly=0;try{F('shake')(210);F('burstAt')(m.home.clone().setY(.35),ec,12,0);if(window.Vfx&&Vfx.ring)Vfx.ring(m.home.clone().setY(.15),ec,3.8,520);else F('ringFx')(m.home.clone(),ec,3.6,520)}catch(e){}}}
 if(A.jeu.has('vole')){m.inner.position.y=lerp(m.inner.position.y,1.4+Math.sin(t*2.2+A.k)*.25,.06)}
 if(A.vol0!=null){const q=clamp((H.t-A.vol0)/900,0,1);m.inner.position.y=Math.sin(q*Math.PI)*1.4;if(q>=1){A.vol0=null;m.fly=0;m.inner.position.y=0}}
 if(A.jeu.has('rugit')&&!A.de&&tt>(A.jeu.has('entre')?1.8:.9)&&ev('r')){H.fovPunch=-5.5;try{F('roar')(u);F('sfx')('ult',A.c.el||'feu');F('shake')(180);if(window.Vfx&&Vfx.pillar)Vfx.pillar(m.home.clone(),ec,1.8,650)}catch(e){}}
 if(A.jeu.has('rugit2')&&tt>2.4&&ev('r2')){H.fovPunch=-4.5;try{F('roar')(u);F('shake')(140)}catch(e){}}
 if(A.jeu.has('libere')&&A.ch&&H.t>1300)briser(A);
 if(A.jeu.has('libere')&&!A.ch&&H.t>1900&&ev('lr')){H.fovPunch=-5;try{F('roar')(u);F('sfx')('ult',A.c.el||'feu');F('ringFx')(m.home.clone(),'#ffffff',5,900);if(window.Vfx&&Vfx.pillar)Vfx.pillar(m.home.clone(),ec,2.2,850)}catch(e){}}
 if(A.jeu.has('tombe')&&ev('t')){try{F('pose')(u,{b:.55,r:.3,l:.3},500)}catch(e){}}
 if(A.jeu.has('gris')&&Math.random()<.08){const p=m.outer.position.clone();p.x+=(Math.random()-.5)*2*m.size;p.y=.4+Math.random()*1.6*m.size;p.z+=(Math.random()-.5)*2*m.size;try{F('smoke')(p,1,'#8d8f9a',1.3*m.size,.35)}catch(e){}}
 const tp=H.lookTp;try{F('idleAnim')(m,t+A.k*1.7,tp)}catch(e){}}
const AMB_COLS={volcan:['#ff6a2a','#ffb347'],glacier:['#93e5ff','#e0f7ff'],foret:['#a3e635','#ffd166'],cieux:['#ffe08a','#ffffff'],nuit:['#a855f7','#c084fc']};
function frame(t,dt){
 const T3=F('T3'),c=T3.camera;if(!H.on)return;
 const p=H.sc.plans[H.i];
 if(!p||p.t!=='3d'||!D3()||H.trans&&!H.acts.length){return}
 // le jeu peut baisser la qualité tout seul (applyQ), ce qui reconstruit l'accueil : on remet notre décor
 if(T3.envName!==H.envN&&H.decor){try{F('viewClear')(H.decor);H.envN=T3.envName;if(Sx().screen==='home')F('HUB').live=true}catch(e){}}
 try{F('stepFx')(t,dt)}catch(e){}
 // Particules d'ambiance élémentaire par décor
 H.ambT=(H.ambT||0)+dt;
 if(H.ambT>0.18){
  H.ambT=0;const cols=AMB_COLS[H.decor]||AMB_COLS.cieux,col=cols[Math.random()<.5?0:1];
  try{F('burstAt')(new THREE.Vector3((Math.random()-.5)*18,0.6+Math.random()*5.5,(Math.random()-.5)*14-2),col,1,0)}catch(e){}
 }
 // Interpolation fluide du punch FOV cinématique
 H.fovPunch=lerp(H.fovPunch||0,0,Math.min(1,dt*3.2));
 const targetFov=H.fov+H.fovPunch;
 const ZW=F('ZW'),ZH=F('ZH');if(H.w!==ZW||H.h!==ZH||Math.abs(c.fov-targetFov)>.05||(c.view&&c.view.enabled)){H.w=ZW;H.h=ZH;T3.renderer.setSize(ZW,ZH,false);c.aspect=ZW/ZH;c.fov=targetFov;if(c.clearViewOffset)c.clearViewOffset();c.updateProjectionMatrix()}
 const k=sm(clamp(H.t/Math.max(1,H.ms),0,1)),q=H.cam(k);c.position.copy(q.pos);
 // Micro-mouvement caméra organique (caméra portée)
 c.position.x+=Math.sin(t*.72)*.11;c.position.y+=Math.cos(t*.54)*.07;
 if(T3.shake>0){T3.shake-=dt;c.position.x+=(Math.random()-.5)*.22;c.position.y+=(Math.random()-.5)*.22}
 c.lookAt(q.look);H.lookTp=c.position;
 for(const A of H.acts)anim(A,t,dt);
 if(H.sceau){
  const s=H.sceau;s.r1.rotation.z=t*.22;s.r2.rotation.z=-t*.38;if(s.rOut)s.rOut.rotation.z=-t*.14;
  s.r3.material.opacity=.2+Math.sin(t*2.2)*.07;
  if(s.pillars)s.pillars.forEach((pil,idx)=>{pil.material.opacity=.2+Math.sin(t*2.6+idx*1.25)*.09;pil.scale.y=.92+Math.sin(t*1.9+idx)*.12});
  if(H.t>2200){
   const e=clamp((H.t-2200)/900,0,1);
   s.fe.material.opacity=e*.95;s.fe.scale.y=e;
   if(s.feGlow){s.feGlow.material.opacity=e*.65;s.feGlow.scale.y=e}
   if(!H.ev.fe&&e>0){H.ev.fe=1;H.fovPunch=-7;try{F('shake')(380);F('sfx')('debuff','ombre');F('ringFx')(new THREE.Vector3(0,.2,0),'#a855f7',6.5,950);F('burstAt')(new THREE.Vector3(0,.6,0),'#c084fc',18,0)}catch(x){}}
  }
 }
 F('draw')(c)}
function tick(now){
 if(!H.on)return;H.raf=requestAnimationFrame(tick);const dt=Math.min(250,now-H.last);H.last=now;
 if(H.attente||H.trans||H.i<0)return;
 if(!H.pause)H.t+=dt;const n=clamp(Math.floor((H.t-350)/VIT),0,H.tx.length),el=H.el.querySelector('.hs-tx');
 if(el.textContent.length!==n)el.textContent=H.tx.slice(0,n);
 if(H.t>=H.ms)aller(H.i+1)}
function fin(complet){
 if(!H.on||H.fini)return;H.fini=1;const o=H.o||{},id=H.id,SV=SVx(),h=etat();
 if(typeof id==='string'&&id){h.v[id]=1;const m=/^monde-(\d+)$/.exec(id);if(m&&SV){SV.seen={};SV.seen[+m[1]]=1}}
 if(id==='liberation'&&o.dragon){if(!h.lib.some(x=>x.dragon===o.dragon&&x.boss===o.boss))h.lib.push({dragon:o.dragon,boss:o.boss||''})}
 try{F('save')()}catch(e){}
 cancelAnimationFrame(H.raf);
 const d=H.el;if(d){d.classList.add('sort');setTimeout(()=>d.remove(),420)}
 document.body.classList.remove('hs-on');
 if(H.g){try{H.g.parent&&H.g.parent.remove(H.g);F('clr')(H.g)}catch(e){}H.g=null}
 H.acts=[];H.sceau=null;
 if(F('V')){try{const c=F('T3').camera;c.fov=58;c.updateProjectionMatrix()}catch(e){}}
 const ecran=H.ecran,res=H.res;Object.assign(H,{on:0,fini:0,sc:null,res:null,i:-1,decor:''});
 try{F('auScene')()}catch(e){}
 try{if(o.ensuite)o.ensuite();else restaurer(ecran)}catch(e){console.warn('Histoire :',e);try{F('render')()}catch(x){}}
 try{if(!o.ensuite&&window.CineAAA&&CineAAA.suit)CineAAA.suit()}catch(e){}
 if(res)res(!!complet)}
function restaurer(ecran){
 const S=Sx();
 if(!F('V')||S.screen!==ecran||ecran==='battle'||ecran==='open'){F('render')();return}
 if(ecran==='dragon'){try{F('showDragon')(S.view,false)}catch(e){}F('render')();return}
 try{F('HUB').live=false}catch(e){}F('leave')(ecran)}

/* ---------- touches : pendant une scène, le clavier ne va qu'à la scène ---------- */
addEventListener('keydown',e=>{if(!H.on||H.film)return;const k=e.key;e.stopImmediatePropagation();if(k==='Escape')fin(false);else if(k==='p'||k==='P')togglePause();else if(k===' '||k==='Enter'||k==='ArrowRight')avance();if(k!=='F5'&&k!=='F12')e.preventDefault()},true);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)H.last=performance.now()});

/* ---------- écran « Chroniques » ---------- */
function bouton(){return '<button class="btn ghost hot" data-go="hist">Chroniques</button>'}
function listeScenes(){
 const n=NW(),L=[['ouverture','Ouverture','Le Siège, le Pacte, la Brume Noire']],ST=F('STORY'),W=F('WORLDS');
 for(let w=0;w<n;w++){const t=ST[w].t;L.push(['monde-'+w,t,W[w][1]],['boss-'+w,'Avant le combat : '+nomDe(W[w][2]),'Chapitre '+(w+1)],['fin-'+w,'Après le combat : '+nomDe(W[w][2]),'Chapitre '+(w+1)])}
 L.push(['epilogue','Épilogue','Après le chapitre '+n],['astrae','Astraé se lie','Épreuve de l’Étoile'],['nihil','Nihil se lie','Épreuve de Nihil']);
 Object.keys((LORE&&LORE.scenes)||{}).forEach(id=>{if(!L.some(x=>x[0]===id)&&id!=='liberation')L.push([id,LORE.scenes[id].titre||id,''])});
 for(let s=91;s<=100;s++)L.push(['serment-'+s,dernierActe[s>96?1:0].s[(s-91)%6][0],'Acte IV · Étape '+s]);
 return L}
function condPage(p){
 const SV=SVx()||{},h=etat(),d=p.debloque||'toujours';let m;
 if(h.p[p.id])return true;if(d==='toujours')return true;if(d==='manuel')return false;
 if((m=/^etape:(\d+)$/.exec(d)))return (SV.histStage||0)>=+m[1];
 if((m=/^possede:(\w+)$/.exec(d)))return !!(SV.owned||{})[m[1]];
 if((m=/^scene:([\w-]+)$/.exec(d)))return !!h.v[m[1]];
 if(d==='caverne_fin')return !!(SV.cav&&SV.cav.fin);
 return false}
function indice(p){const d=p.debloque||'';let m;if((m=/^etape:(\d+)$/.exec(d)))return 'Se débloque à l’étape '+m[1]+' de l’Histoire.';if((m=/^possede:(\w+)$/.exec(d)))return 'Se débloque en recrutant '+nomDe(m[1])+'.';if(d==='caverne_fin')return 'Se débloque à la sortie de la Caverne des gobelins.';return 'Pas encore découverte.'}
function vue(){
 const S=Sx(),SV=SVx(),h=etat(),hasAAA=!!window.CineAAA,tab=S.hsT||(hasAAA?'cine':'scenes'),nav=F('nav'),pic=F('pic'),byId=F('byId'),ELS=F('ELS');
 if(!LORE&&tab!=='cine'&&tab!=='film'){/* textes pas arrivés : jamais de boucle render → vue → render ; après un échec, un nouvel essai au plus toutes les 4 s, sans faire clignoter l'écran */
  const ko=HKO;if(!ko||Date.now()-ko>4000){if(ko)HKO=Date.now();charger().then(j=>{HKO=j?0:Date.now();if((j||!ko)&&Sx().screen==='hist')F('render')()})}
  return nav('Chroniques')+'<main class="pg"><p class="lead">'+(ko?'Les Chroniques ne se chargent pas pour l’instant. Vérifie ta connexion : elles reviendront toutes seules.':'Chargement des Chroniques…')+'</p></main>'}
 const T=(hasAAA?[['cine','Cinématiques']].concat(window.FilmHistoire?[['film','Le film']]:[]):[]).concat([['scenes','Scènes'],['histoire','Histoire'],['clans','Clans'],['dragons','Dragons']]);
 let corps='';
 if(tab==='cine'&&hasAAA){corps=CineAAA.galleryHtml();}
 if(tab==='film'&&window.FilmHistoire)corps=FilmHistoire.galerie();
 if(tab==='scenes'){
  const L=listeScenes();
  corps=`<div class="hs-reg"><button class="btn${h.off?'':' ghost'}" data-x="his:off">Scènes d’histoire : ${h.off?'coupées':'activées'}</button><small>${h.off?'Elles ne se lancent plus toutes seules. Tu peux toujours les revoir ici.':'Elles se lancent toutes seules aux moments clés. On peut toujours passer.'}</small></div>
  <div class="djl hs-l">${L.map(([id,t,s])=>{const ok=ouvert(id),v=h.v[id];return `<div class="djf${ok?'':' lock'}"><span class="dji"><b>${ok?esc(t):'Scène à découvrir'}</b><small>${ok?esc(s)+(v===1?' · vue':' · nouvelle'):esc(s)}</small></span><button class="btn${ok&&v!==1?' big':' ghost'}" data-x="his:voir:${id}"${ok?'':' disabled'}>${ok?(v===1?'Revoir':'Voir'):'Verrouillée'}</button></div>`}).join('')}
  ${h.lib.map((x,i)=>`<div class="djf"><span class="dji"><b>Libération : ${esc(nomDe(x.dragon))}</b><small>${x.boss?'Chaînes de '+esc(nomDe(x.boss)):'Chaînes de fer noir'}</small></span><button class="btn ghost" data-x="his:lib:${i}">Revoir</button></div>`).join('')}</div>`}
 if(tab==='histoire'){
  const ST=F('STORY'),W=F('WORLDS'),n=NW(),P=[];
  (LORE.pages||[]).forEach(p=>{const ok=condPage(p);if(p.debloque==='manuel'&&!ok)return;P.push(ok?`<details class="hs-page"><summary>${esc(p.titre)}</summary><p>${esc(fmt(p.texte))}</p></details>`:`<div class="hs-page lock"><b>${esc(p.titre)}</b><small>${indice(p)}</small></div>`)});
  for(let w=0;w<n;w++){const s=SV.histStage||0;if(s<6*w){P.push(`<div class="hs-page lock"><b>Chapitre ${w+1}</b><small>Se débloque en atteignant ${esc(W[w][1])}.</small></div>`);continue}
   P.push(`<details class="hs-page"><summary>${esc(ST[w].t)}</summary><p>${esc(ST[w].i)}</p>${s>=6*w+6?`<p class="hs-cit">${esc(ST[w].q)}</p><p>${esc(ST[w].o)}</p>`:'<p class="hs-cit">La suite s’écrit quand tu bats '+esc(nomDe(W[w][2]))+'.</p>'}</details>`)}
  corps=`<div class="hs-res"><b>En bref</b>${(LORE.resume||[]).slice(0,5).map(x=>`<p>${esc(x)}</p>`).join('')}</div><div class="hs-pages">${P.join('')}</div>`}
 if(tab==='clans'){
  corps=`<div class="hs-clans">${(LORE.clans||[]).map(c=>{const a=byId(c.ancien),ch=byId(c.champion),col=(ELS[c.id]||{}).c||'#fff';return `<div class="hs-clan" style="--c:${col}"><h3>${esc(c.nom)}</h3><p class="hs-dev">« ${esc(c.devise)} »</p><p>${esc(c.texte)}</p><div class="hs-duo">${a?`<span>${pic(a)}<small>Chef : ${esc(a.name)}</small></span>`:''}${ch?`<span>${pic(ch)}<small>Champion : ${esc(ch.name)}</small></span>`:''}</div></div>`}).join('')}</div>`}
 if(tab==='dragons'){
  const D=LORE.dragons||{},ids=Object.keys(D),own=SV.owned||{},nb=ids.filter(id=>own[id]).length;
  corps=`<p class="lead">${nb} histoire${nb>1?'s':''} sur ${ids.length} : chaque dragon recruté raconte la sienne.</p><div class="hs-drs">${ids.map(id=>{let c=null;try{c=byId(id)}catch(e){}if(!c)return '';const ok=!!own[id],el=(ELS[c.el]||{});return `<div class="hs-dr${ok?'':' lock'}" style="--c:${el.c||'#fff'}">${pic(c)}<span><b>${esc(c.name)}</b><small>${esc(c.role||'')} · ${esc(el.n||'')}</small><em>${ok?esc(D[id]):'Recrute ce dragon pour lire son histoire.'}</em></span></div>`}).join('')}</div>`}
 return nav('Chroniques')+`<main class="pg hs-pg"><nav class="hs-tabs">${T.map(([k,t])=>`<button class="btn${k===tab?'':' ghost'}" data-x="his:tab:${k}">${t}</button>`).join('')}</nav>${corps}</main>`}
function x(a,b){
 const S=Sx(),h=etat();
 if(a==='tab'){S.hsT=b;return F('render')()}
 if(a==='off'){h.off=h.off?0:1;F('save')();return F('render')()}
 if(a==='voir'){if(ouvert(b))jouer(b);return}
 if(a==='film'){if(window.FilmHistoire)FilmHistoire.regarde(b);return}
 if(a==='lib'){const l=h.lib[+b];if(l){if(window.DeblocDragon&&DeblocDragon.revoir)DeblocDragon.revoir(l.dragon);else jouer('liberation',{dragon:l.dragon,boss:l.boss})}return}}
function musique(){return H.on&&H.sc?(H.sc.musique||'menu'):''}

/* ---------- styles ---------- */
function style(){
 if(document.getElementById('hs-style'))return;const s=document.createElement('style');s.id='hs-style';
 s.textContent=`body.hs-on #gl{display:block}body.hs-on #app{visibility:hidden}
body.hs-on #onb-tut,body.hs-on #onb-ptr,body.hs-on #onb-pro-banner,body.hs-on #onb-qg-dock,body.hs-on #onb-hist-cta{display:none!important}
.hs{position:fixed;inset:0;z-index:95;overflow:hidden;color:#fff;cursor:pointer;-webkit-user-select:none;user-select:none;--f:clamp(13px,calc(var(--zh,100vh)*.042),25px);transition:opacity .4s}
.hs.sort{opacity:0;pointer-events:none}
.hs.carte,.hs.tableau{background:#06050b}
.hs-bar{position:absolute;left:0;right:0;height:11%;background:linear-gradient(#040308,#090612);z-index:3}.hs-haut{top:0;border-bottom:1px solid rgba(255,209,102,.32)}.hs-bas{bottom:0;border-top:1px solid rgba(255,209,102,.32)}
.hs-grad{position:absolute;left:0;right:0;bottom:0;height:44%;background:linear-gradient(transparent,rgba(4,2,12,.84));z-index:2;pointer-events:none}
.hs.carte .hs-grad{display:none}
.hs-st{position:absolute;left:7%;right:7%;bottom:calc(11% + var(--f)*.55);z-index:4;display:flex;justify-content:center;font-size:var(--f);line-height:1.38;text-shadow:0 2px 6px #000,0 0 18px rgba(0,0,0,.85);font-weight:600}
.hs-st-in{display:inline-flex;align-items:center;gap:14px;max-width:920px;text-align:center}
.hs-st-in.has-por{text-align:left;background:rgba(12,7,26,.72);backdrop-filter:blur(6px);border:1px solid rgba(255,209,102,.32);border-radius:16px;padding:10px 18px 10px 12px;box-shadow:0 8px 28px rgba(0,0,0,.6)}
.hs-por{display:none;flex:none;width:54px;height:54px;border-radius:50%;overflow:hidden;border:2px solid var(--pc,#ffd166);box-shadow:0 0 14px color-mix(in srgb,var(--pc,#ffd166) 55%,transparent);align-items:center;justify-content:center}
.hs-por .por{width:100%;height:100%;border:none;margin:0}
.hs-st-txt{flex:1 1 auto;min-width:0}
.hs-qui{display:block;font-size:.72em;letter-spacing:.14em;text-transform:uppercase;color:#ffd166;margin-bottom:.18em}.hs-qui:empty{display:none}
.hs.carte .hs-st{bottom:auto;top:62%}
.hs-tab{position:absolute;inset:0;display:none;z-index:1}.hs.tableau .hs-tab{display:block}
.hs-flou{position:absolute;inset:-40px;background-size:cover;background-position:center;filter:blur(22px) brightness(.38) saturate(1.2)}
.hs-img{position:absolute;top:11%;height:78%;left:50%;width:auto;max-width:none;aspect-ratio:3/4;transform-origin:50% 30%;translate:-50% 0;object-fit:cover;border-radius:6px;box-shadow:0 0 0 1px rgba(255,255,255,.12),0 20px 60px rgba(0,0,0,.7)}
.hs-carte{position:absolute;inset:0;display:none;z-index:2;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 8%}
.hs.carte .hs-carte{display:flex}
.hs-carte h2{margin:0;font-size:calc(var(--f)*1.75);letter-spacing:.04em;font-weight:800;background:linear-gradient(#fff6dc,#ffc861);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 10px rgba(255,170,60,.35));animation:hsIn 1.1s ease both}
.hs-carte p{margin:.5em 0 0;font-size:calc(var(--f)*.95);color:#d8d2ea;letter-spacing:.06em;animation:hsIn 1.1s .35s ease both}
.hs-logo{position:absolute;left:0;right:0;top:20%;z-index:4;text-align:center;font-weight:900;font-size:calc(var(--f)*2.5);letter-spacing:.05em;display:none;background:linear-gradient(#fff8e0,#ffb347 60%,#e0602a);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 4px 18px rgba(255,120,40,.55))}
.hs.logo .hs-logo{display:block;animation:hsLogo 2.2s ease both}
.hs-prog{position:absolute;left:max(14px,var(--sl,0px));top:calc(5.5% - 3px);z-index:5;display:flex;gap:5px}.hs-prog i{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.22)}.hs-prog i.ok{background:rgba(255,255,255,.55)}.hs-prog i.cur{background:#ffd166;box-shadow:0 0 8px #ffd166}
.hs-ctrl{position:absolute;right:max(12px,var(--sr,0px));top:1.6%;z-index:6;display:flex;align-items:center;gap:8px}
.hs-pause,.hs-skip{font:inherit;font-size:calc(var(--f)*.7);font-weight:700;color:#fff;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.35);border-radius:999px;padding:.35em .95em;cursor:pointer;min-height:34px;backdrop-filter:blur(4px)}
.hs-pause:hover,.hs-skip:hover{background:rgba(255,209,102,.24);border-color:#ffd166}
.hs-noir{position:absolute;inset:0;background:#000;z-index:7;opacity:0;pointer-events:none;transition:opacity .26s}.hs-noir.on{opacity:1}
.hs-tap{position:absolute;left:0;right:0;top:64%;z-index:4;text-align:center;font-size:calc(var(--f)*.85);color:#ffd166;display:none;animation:hsPulse 1.6s ease-in-out infinite}.hs.attente .hs-tap{display:block}.hs.attente .hs-prog,.hs.attente .hs-st{display:none}
@keyframes hsIn{from{opacity:0;transform:translateY(12px);letter-spacing:.2em}to{opacity:1;transform:none}}
@keyframes hsLogo{0%{opacity:0;transform:scale(1.25);filter:blur(8px) drop-shadow(0 4px 18px rgba(255,120,40,.55))}60%{opacity:1;filter:blur(0) drop-shadow(0 4px 18px rgba(255,120,40,.55))}100%{opacity:1;transform:none}}
@keyframes hsPulse{50%{opacity:.35}}
.hs-pg .hs-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 12px}
.hs-reg{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 12px}.hs-reg small{opacity:.75}
.hs-l .djf.lock{opacity:.55}
.hs-res{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:10px 14px;margin:0 0 12px}.hs-res p{margin:.35em 0;line-height:1.45}
.hs-pages{display:grid;gap:8px}
.hs-page{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:10px 14px}
.hs-page summary{cursor:pointer;font-weight:700;list-style:none}.hs-page summary::before{content:'▸ ';color:#ffd166}.hs-page[open] summary::before{content:'▾ '}
.hs-page p{line-height:1.5;margin:.5em 0 0}.hs-page.lock{opacity:.55;display:flex;flex-direction:column;gap:2px}.hs-cit{font-style:italic;color:#ffd166}
.hs-clans{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}
.hs-clan{border:1px solid var(--c);border-radius:12px;padding:10px 14px;background:linear-gradient(160deg,color-mix(in srgb,var(--c) 18%,transparent),rgba(0,0,0,.2))}
.hs-clan h3{margin:0;color:var(--c)}.hs-dev{font-style:italic;opacity:.85;margin:.2em 0 .5em}.hs-clan p{line-height:1.45}
.hs-duo{display:flex;gap:14px;margin-top:8px}.hs-duo span{display:flex;align-items:center;gap:6px}.hs-duo .por{width:42px;height:42px;flex:none}
.hs-drs{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:8px}
.hs-dr{display:flex;gap:10px;align-items:flex-start;border-left:3px solid var(--c);background:rgba(255,255,255,.04);border-radius:8px;padding:8px 10px}
.hs-dr .por{flex:0 0 auto;width:48px;height:48px}.hs-dr span{display:flex;flex-direction:column;gap:2px}.hs-dr small{opacity:.7}.hs-dr em{font-style:normal;line-height:1.4;opacity:.92}
.hs-dr.lock{opacity:.55}.hs-dr.lock .por{filter:grayscale(1) brightness(.6)}`;
 document.head.appendChild(s)}

/* ---------- branchement ---------- */
function init(ev){J=ev;style();charger()}
/* v356 : dragon libéré sur la Côte (son film vient de passer) : il reste à revoir dans les Chroniques */
function libere(dragon,boss){const h=etat();if(!h.lib.some(x=>x.dragon===dragon)){h.lib.push({dragon,boss:boss||''});try{F('save')()}catch(e){}}}
window.Histoire={init,libere,apres,suit,avant,jouer,page,ajouter,vu,vue,x,bouton,musique,frame,serment,dernierActe,actif:()=>!!H.on&&!!H.sc&&F('V'),_H:H,_etat:etat};
})();
