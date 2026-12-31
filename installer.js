/* Arène des Dragons — installer.js : le jeu sur l'écran d'accueil (window.Installer, v356).
   Un gros bouton à l'accueil. Android et ordinateur : la fenêtre d'installation du navigateur s'ouvre tout de suite.
   iPhone : Apple n'autorise pas une page à le faire elle-même, les trois gestes sont donc montrés.
   Le bouton disparaît une fois le jeu installé. Fichier séparé : le jeu marche sans lui. */
(()=>{
'use strict';
const D=document,N=navigator,CLE='install-jeu',mm=q=>!!(window.matchMedia&&matchMedia(q).matches);
const lit=()=>{try{return JSON.parse(localStorage.getItem(CLE))||{}}catch(e){return {}}},
 note=o=>{try{localStorage.setItem(CLE,JSON.stringify(Object.assign(lit(),o)))}catch(e){}};
const IOS=/iP(hone|ad|od)/.test(N.userAgent)||(N.platform==='MacIntel'&&N.maxTouchPoints>1),TEL=IOS||/Android/.test(N.userAgent),
 AUTRE=/FBAN|FBAV|FB_IAB|Instagram|Snapchat|musical_ly|Bytedance|TikTok|Twitter|Line\/|GSA\/|; wv\)/.test(N.userAgent),      /* page ouverte dans une autre appli : pas d'installation possible de là */
 ANCIEN=/\.github\.io$/.test(location.hostname),                     /* l'ancienne adresse renvoie vers la nouvelle : rien à installer ici */
 DEDANS=!!N.standalone||mm('(display-mode: standalone)')||TEL&&mm('(display-mode: fullscreen)');       /* lancé depuis l'icône */
let cadre=false;try{cadre=window.top!==window.self}catch(e){cadre=true}
let invite=null,veut=false;
if(DEDANS&&TEL)note({fait:1});
const possible=()=>!ANCIEN&&!DEDANS&&!cadre&&!lit().fait&&(!!invite||TEL);

addEventListener('beforeinstallprompt',e=>{e.preventDefault();invite=e;if(lit().fait)note({fait:0});maj()});      /* proposé de nouveau = plus installé */
addEventListener('appinstalled',()=>{invite=null;note({fait:1});ferme();maj();if(TEL)fenetre('<h2>C’est parti !</h2><p>L’icône du jeu arrive sur ton écran d’accueil. Lance-le de là la prochaine fois : ta partie y est.</p>')});

/* ---- le bouton de l'accueil ---- */
function accueil(on){veut=!!on;maj()}
function maj(){
 let b=D.getElementById('inst-btn');const ok=veut&&possible()&&!lit().masque;
 if(!ok){if(b)b.remove();return}
 if(b)return;
 style();b=D.createElement('button');b.id='inst-btn';b.type='button';b.dataset.installer='';b.setAttribute('aria-label','Installer le jeu');
 b.innerHTML='<img src="img/icone-192.png" alt="" draggable="false"><span><b>INSTALLER LE JEU</b><small>'+(TEL?'Icône sur l’écran d’accueil':'Raccourci sur l’ordinateur')+'</small></span>';
 D.body.appendChild(b)}
D.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-installer]');if(b){e.preventDefault();e.stopPropagation();demande()}},true);

async function demande(){
 if(!invite)return aide();
 const i=invite;invite=null;
 try{await i.prompt();const r=await i.userChoice;if(r&&r.outcome==='accepted')note({fait:1})}catch(e){aide()}
 maj()}

/* ---- la fenêtre des gestes à faire ---- */
const PART='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>';
const compte=()=>{try{return window.Compte&&Compte.session&&Compte.session()}catch(e){return null}};
function aide(){
 const plein=D.fullscreenElement||D.webkitFullscreenElement;if(plein)try{(D.exitFullscreen||D.webkitExitFullscreen).call(D)}catch(e){}      /* le menu du navigateur est caché en plein écran */
 const pas=l=>'<ol>'+l.map(x=>'<li>'+x+'</li>').join('')+'</ol>',ses=compte(),puce=!ses&&D.querySelector('.cpuce[data-go="compte"]');
 let h,plus='';
 if(AUTRE)h='<p>Cette page est ouverte dans une autre application. Ouvre <b>areneddra.fr</b> dans '+(IOS?'Safari':'Chrome')+', puis touche de nouveau « Installer le jeu ».</p>',plus='<button type="button" class="btn" data-i="copie">Copier l’adresse</button>';
 else if(IOS){h=pas(['Touche '+PART+' <b>Partager</b> (parfois rangé sous <b>•••</b>).','Choisis <b>Sur l’écran d’accueil</b>.','Touche <b>Ajouter</b>.'])+
   (ses?'<p>Dans le jeu installé, connecte-toi avec ton compte <b class="nom"></b> pour retrouver ta partie.</p>':'<p><b>Avant, connecte-toi.</b> Sur iPhone, le jeu installé démarre à part : seul un compte y ramène ta partie.</p>');
  if(puce)plus='<button type="button" class="btn" data-i="compte">Me connecter</button>'}
 else h=pas(['Ouvre le menu <b>⋮</b> du navigateur.','Choisis <b>Installer l’application</b> ou <b>Ajouter à l’écran d’accueil</b>.','Confirme.'])+'<p>Ta partie te suit.</p>';
 const f=fenetre('<h2>Installer le jeu</h2>'+h,plus+(D.getElementById('inst-btn')?'<button type="button" class="btn ghost" data-i="masque">Masquer ce bouton</button>':''));
 const n=f.querySelector('.nom');if(n)n.textContent=ses.nom}
function ferme(){const f=D.getElementById('inst-fen');if(f){f.remove();removeEventListener('keydown',clavier,true)}}
function clavier(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();ferme()}}
function fenetre(h,plus){
 ferme();style();const f=D.createElement('div');f.id='inst-fen';f.className='fsov';
 f.innerHTML='<div class="fsbox" role="dialog" aria-modal="true" aria-label="Installer le jeu"><img class="ic" src="img/icone-192.png" alt="">'+h+'<div class="rowb"><button type="button" class="btn big" data-i="non">Compris</button>'+(plus||'')+'</div></div>';
 f.onclick=e=>{const b=e.target.closest('[data-i]'),k=b?b.dataset.i:e.target===f?'non':'';if(!k)return;
  if(k==='copie'){const ok=()=>{b.textContent='Adresse copiée'},non=()=>{b.textContent='areneddra.fr'};try{N.clipboard.writeText('https://areneddra.fr').then(ok,non)}catch(x){non()}return}
  if(k==='masque'){note({masque:1});maj()}
  ferme();if(k==='compte'){const c=D.querySelector('.cpuce[data-go="compte"]');if(c)c.click()}};
 D.body.appendChild(f);addEventListener('keydown',clavier,true);try{f.querySelector('[data-i=non]').focus({preventScroll:true})}catch(e){}
 return f}

let pose=false;
function style(){
 if(pose)return;pose=true;const s=D.createElement('style');
 s.textContent=`#inst-btn{position:fixed;left:calc(12px + var(--sl,0px));bottom:calc(46px + var(--sb,0px));z-index:50;display:flex;align-items:center;gap:12px;width:266px;min-height:66px;box-sizing:border-box;padding:7px 14px 7px 8px;border-radius:18px;
 border:2px solid #d8fff0;background:linear-gradient(180deg,#8bf5cd 0%,#33c79a 48%,#128a70 100%);color:#03251c;text-align:left;cursor:pointer;
 box-shadow:0 10px 28px rgba(0,0,0,.55),0 0 26px rgba(70,230,175,.5),inset 0 1px 0 rgba(255,255,255,.7);transition:transform .14s,box-shadow .14s}
#inst-btn:hover{transform:translateY(-1px) scale(1.02);border-color:#fff;box-shadow:0 12px 32px rgba(0,0,0,.6),0 0 36px rgba(90,240,190,.75),inset 0 1px 0 rgba(255,255,255,.8)}
#inst-btn:focus-visible{outline:3px solid #fff;outline-offset:3px}
#inst-btn img{width:48px;height:48px;border-radius:12px;flex:none;box-shadow:0 2px 6px rgba(0,30,22,.55)}
#inst-btn span{display:flex;flex-direction:column;gap:3px;min-width:0}
#inst-btn b{font:400 20px/1.05 Anton,Impact,sans-serif;letter-spacing:.5px;white-space:nowrap;text-shadow:0 1px 0 rgba(255,255,255,.4)}
#inst-btn small{font:800 11.5px/1.15 Inter,system-ui,sans-serif;color:#063c2e;white-space:nowrap}
html.short #inst-btn{left:calc(8px + var(--sl,0px));bottom:calc(8px + var(--sb,0px));width:auto;min-height:52px;gap:9px;padding:5px 12px 5px 6px;border-radius:14px}
html.short #inst-btn img{width:38px;height:38px;border-radius:9px}html.short #inst-btn b{font-size:16px}html.short #inst-btn small{font-size:10px}
body:has(.qg-modal-bg) #inst-btn,body:has(#onb-tut) #inst-btn,body:has(.fsov) #inst-btn{visibility:hidden}
#inst-fen{z-index:200}#inst-fen .ic{width:64px;height:64px;border-radius:15px;margin:0 auto 8px;display:block}
#inst-fen ol{margin:0 0 14px;padding:0;list-style:none;counter-reset:p;text-align:left;display:grid;gap:9px}
#inst-fen li{counter-increment:p;position:relative;padding:3px 0 3px 38px;font-size:15px;line-height:1.4;color:var(--ink,#fff)}
#inst-fen li::before{content:counter(p);position:absolute;left:0;top:0;width:27px;height:27px;border-radius:50%;background:#33c79a;color:#03251c;font:900 14px/27px Inter,sans-serif;text-align:center}
#inst-fen li svg{vertical-align:-4px}html.short #inst-fen .ic{display:none}html.short #inst-fen ol{gap:4px;margin-bottom:8px}html.short #inst-fen p{margin-bottom:10px}
@media(prefers-reduced-motion:reduce){#inst-btn{transition:none}}`;
 D.head.appendChild(s)}
window.Installer={accueil,demande,possible,texte:()=>DEDANS?'Le jeu est déjà ouvert en mode application.':ANCIEN?'Le jeu a sa propre adresse : ouvre areneddra.fr et installe-le de là-bas.':lit().fait?'Le jeu est déjà installé sur cet appareil.':possible()?'Une icône du jeu sur ton écran d’accueil, sans les barres du navigateur.':'Ce navigateur ne propose pas l’installation. Essaie avec Chrome ou Edge.'};
})();
