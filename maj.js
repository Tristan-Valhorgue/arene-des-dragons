/* Arène des Dragons — maj.js : « Nouvelle version » (window.Maj, v360).
   Le jeu reste ouvert des heures, ou des jours sur un téléphone : il demande chaque minute au site le numéro en ligne (version.json, quelques octets).
   Numéro plus grand que celui de cette page, et page en ligne vraiment prête : une fenêtre s'ouvre au village, et son bouton recharge le jeu.
   Jamais pendant un combat, un film, un coffre, une autre fenêtre ou un texte en cours d'écriture ; jamais si la partie ne s'enregistre pas ici.
   Numéro de cette page : <html data-v>. À chaque publication, ce numéro et version.json changent ensemble. Fichier séparé : le jeu marche sans lui. */
(()=>{
'use strict';
const D=document,ICI=+D.documentElement.dataset.v||0;if(!ICI)return;
const TOUS=60000,RAPPEL=20*60000;      /* regarde toutes les minutes ; « Plus tard » = 20 minutes */
let neuf=0,occupe=false,dernier=Date.now()-TOUS+15000,rappel=0,calme=0,avant=null;

async function lit(u,cache){
 const c=new AbortController(),h=setTimeout(()=>c.abort(),20000);
 try{const r=await fetch(u,{cache,credentials:'same-origin',signal:c.signal});return r.ok?await r.text():''}catch(e){return ''}finally{clearTimeout(h)}}
/* la page elle-même, redemandée au site : son numéro, ou 0 sans réponse. Le navigateur la garde : le rechargement la trouve prête */
const enLigne=async()=>+((await lit(location.href.split('#')[0],'no-cache')).match(/<html[^>]* data-v="(\d+)"/)||[])[1]||0;
async function regarde(){
 if(occupe||neuf)return;
 occupe=true;dernier=Date.now();
 try{let n=0;try{n=+JSON.parse(await lit('version.json?z='+dernier,'no-store')).v||0}catch(e){}
  if(n>ICI){const p=await enLigne();if(p>ICI)neuf=p}}finally{occupe=false}}

/* ---- le bon moment ---- */
const fen=()=>D.getElementById('maj-fen');
/* tout ce qui peut couvrir le village. :not([hidden]) : le chat de guilde fermé reste dans la page, caché. La bulle du tutoriel (#onb-tut) n'y est pas : elle peut rester des heures, et s'efface d'elle-même devant une fenêtre */
const DESSUS='#ad-boot,#abyss-opening,video,dialog[open],[role="dialog"]:not([hidden]),[role="alertdialog"]:not([hidden]),[aria-modal="true"]:not([hidden]),.caaa-ov,.fsov,.cpov,.qg-modal-bg,.ad-aide,'+
 '#onb-hist-modal,#onb-daily-modal,#onb-timecard,.dbov,.niv-ov,.cniv,.hs,#dd-ov,.mbov,.rg-ov,.mai-ov,.bs-ov,.nini-gift-bg,#etc,#fmo,#archipel.flying,#grp-ban.la';
/* la partie peut-elle être rechargée sans rien perdre ? autre onglet, écriture refusée, compte pas encore en ligne (sa clé n'est qu'en mémoire), salon à deux ouvert */
const sur=()=>{try{return D.body.dataset.sc==='home'&&!window.__ongPerdu&&!window.__svRefus&&!(window.Compte&&Compte.enAttente&&Compte.enAttente())&&!(window.Coop&&Coop.etat&&Coop.etat.on)}catch(e){return true}};
const libre=()=>{const a=D.activeElement;
 return sur()&&!(window.Veille&&Veille.on)&&!(window.Histoire&&Histoire.actif&&Histoire.actif())&&!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))&&!D.querySelector(DESSUS)};
addEventListener('pointerdown',()=>{calme=0},{capture:true,passive:true});
setInterval(()=>{
 if(D.hidden)return;
 if(!neuf){if(Date.now()-dernier>=TOUS)regarde();return}
 if(fen()){if(D.body.dataset.sc!=='home')ferme();return}      /* le jeu est parti ailleurs tout seul */
 if(Date.now()<rappel){calme=0;return}
 calme=libre()?calme+1:0;if(calme>=3)ouvre()},1000);
D.addEventListener('visibilitychange',()=>{if(!D.hidden&&Date.now()-dernier>10000)regarde()});
addEventListener('online',()=>{if(!D.hidden)regarde()});

/* ---- la fenêtre ---- */
function ferme(){const f=fen();if(!f)return;f.remove();calme=0;removeEventListener('keydown',clavier,true);try{if(avant&&avant.isConnected)avant.focus({preventScroll:true})}catch(e){}avant=null}
function plusTard(){rappel=Date.now()+RAPPEL;ferme()}
function clavier(e){const f=fen();if(!f)return;
 const l=[...f.querySelectorAll('button:not(:disabled)')],i=l.indexOf(D.activeElement);
 if((e.key==='Enter'||e.key===' ')&&i>=0){e.stopPropagation();return}
 if(e.ctrlKey||e.metaKey||e.altKey||/^F\d+$/.test(e.key)){e.stopImmediatePropagation();return}      /* F5, Ctrl+R, zoom : au navigateur */
 e.preventDefault();e.stopImmediatePropagation();
 if(e.key==='Escape'&&!e.repeat&&l.length)plusTard();
 if(e.key==='Tab'&&l.length)l[(i+(e.shiftKey?l.length-(i<0?0:1):1))%l.length].focus()}
function ouvre(){
 if(fen())return;avant=D.activeElement;
 const f=D.createElement('div'),t0=performance.now();f.id='maj-fen';f.className='fsov';f.style.zIndex=99990;
 f.innerHTML='<div class="fsbox" role="dialog" aria-modal="true" aria-labelledby="maj-t" tabindex="-1" style="outline:0"><img src="img/icone-192.png" alt="" style="display:block;width:64px;height:64px;border-radius:15px;margin:0 auto 8px"><h2 id="maj-t">Nouvelle version !</h2><p aria-live="polite">Une mise à jour du jeu est prête. Ta partie est gardée.</p><div class="rowb"><button type="button" class="btn big" data-maj="oui">Mettre à jour</button><button type="button" class="btn ghost" data-maj="non">Plus tard</button></div></div>';
 f.onclick=async e=>{const b=e.target.closest('[data-maj]');if(!b||performance.now()-t0<500)return;      /* un toucher déjà parti vers le village n'actionne rien ici */
  if(b.dataset.maj==='non')return plusTard();
  const l=[...f.querySelectorAll('button')];l.forEach(x=>{x.disabled=true});b.textContent='Mise à jour…';
  const q=new URLSearchParams(location.search);if(q.has('c')||q.has('h2')){q.delete('c');q.delete('h2');try{history.replaceState(history.state,'',location.pathname+(q.toString()?'?'+q:''))}catch(x){}}      /* vieux code d'invitation : on revient au village, pas à une partie finie */
  const p=await enLigne();
  if(!f.isConnected||!sur())return ferme();      /* un combat de groupe a commencé pendant l'attente */
  if(p>ICI){location.reload();return}      /* le site répond : on recharge. Sans réseau, recharger ferait perdre la page ouverte */
  if(p){neuf=0;return ferme()}      /* version retirée entre-temps : rien à installer */
  l.forEach(x=>{x.disabled=false});b.textContent='Mettre à jour';f.querySelector('p').textContent='Pas de connexion pour l’instant. Réessaie dans un moment.'};
 D.body.appendChild(f);addEventListener('keydown',clavier,true);try{f.firstChild.focus({preventScroll:true})}catch(e){}}

window.Maj={regarde,etat:()=>({ici:ICI,neuf,ouverte:!!fen()})};
})();
