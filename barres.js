/* Barres du combat masquables (Arène des Dragons) — window.Barres.
   Demande du propriétaire : « ajoute qu'on peut caché la barre du haute et pareil pour la barre du bas et mm sur ordi »,
   puis « non juste tu affiche sur les 3 icone d'attaque, tu met genre un oeil pour masquer ou démasquer la barre complète ».

   - BARRE DU BAS : un bouton œil juste à droite des icônes d'attaque. Masquée : le fond de la barre, le portrait, le nom,
     les effets et le texte d'aide disparaissent ; il ne reste que les icônes d'attaque (même place, mêmes états, même
     appui long) et l'œil. Les messages indispensables (l'adversaire joue, on attend le partenaire, « Finir seul »,
     cible imposée par PROVOC, choix d'un allié…) restent affichés en une ligne courte près des icônes.
     Réglage de l'appareil : localStorage 'arene-barre-bas' ('1' = masquée).
   - BARRE DU HAUT : le même œil, au début de la pastille « Au tour de… ». Masquée, il reste la petite poignée en haut à
     gauche (œil barré + couleur et nom de qui joue) qui la rouvre. Reprend le repli de patch_barre (même réglage
     'arene-barre', même classe body.bh, mêmes planchers des fiches de vie au téléphone) et l'étend à l'ordinateur :
     bhOK() n'exige plus un écran de 480 px de haut ou moins ; la pastille elle-même ne replie plus (bhTouche -> false),
     c'est l'œil qui le fait.
   - Clavier (ordinateur) : H = barre du haut, B = barre du bas (pas dans un champ de texte, pas avec Ctrl / Alt / Cmd).
   - Seulement pendant un combat en cours ; à la fin du combat et hors combat les deux barres sont toujours là.
   Affichage seulement : aucune règle, aucune sauvegarde (SV), rien sur le réseau.
   Branché par essais/patch_barres.py : balise <script src="barres.js"> + Barres.init(__c=>eval(__c)) avant le 1er render(). */
(()=>{
 const CLE_B='arene-barre-bas',CLE_H='arene-barre';
 let ev=null,BB=false,app=null,pret=false;
 try{BB=localStorage.getItem(CLE_B)==='1'}catch(e){}
 const g=n=>{try{return ev?ev(n):undefined}catch(e){return undefined}};
 const D=document,body=()=>D.body;

 /* œil ouvert = la barre est affichée ; œil barré = la barre est masquée */
 const OEIL=m=>`<svg class="broe" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`
  +`<path d="M2.4 12c2.3-4.1 5.6-6.3 9.6-6.3s7.3 2.2 9.6 6.3c-2.3 4.1-5.6 6.3-9.6 6.3S4.7 16.1 2.4 12z"${m?' opacity=".55"':''}/>`
  +`<circle cx="12" cy="12" r="3.3"${m?' opacity=".55"':''}/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"${m?' opacity=".55"':''}/>`
  +(m?'<path d="M4.2 19.8L19.8 4.2" stroke-width="2.6"/>':'')+`</svg>`;

 function enCombat(){const S=g('S'),G=g('G');return !!(S&&S.screen==='battle'&&G&&!G.over)}
 function hautOK(){try{return !!ev&&ev("typeof bhOK==='function'&&bhOK()")}catch(e){return false}}
 function hautCache(){const b=body();return !!b&&b.classList.contains('bh')}
 function son(){try{ev("sfx('ui')")}catch(e){}}

 /* ---------- état des boutons (titre, dessin) ---------- */
 function peint(bt,cache,quoi,touche){
  const m=cache?1:0;if(bt.dataset.m===String(m))return;bt.dataset.m=String(m);
  bt.innerHTML=OEIL(m);
  const t=(cache?'Afficher ':'Masquer ')+quoi+' (touche '+touche+')';
  bt.title=t;bt.setAttribute('aria-label',t);bt.setAttribute('aria-pressed',cache?'true':'false');
 }
 function majBas(){
  const b=body();if(!b)return;
  const on=BB&&enCombat();
  b.classList.toggle('bbx',on);
  if(app)app.querySelectorAll(':scope > footer.act .brb').forEach(bt=>peint(bt,on,'la barre du bas','B'));
 }
 function majHaut(){if(app)app.querySelectorAll(':scope > header.top .brh').forEach(bt=>peint(bt,hautCache(),'la barre du haut','H'))}

 /* textes du bas qui restent visibles quand la barre est masquée (version courte, une ligne) */
 function important(ft){
  const h=ft.querySelector('.hint');if(!h)return false;
  if(h.querySelector('button'))return true;
  const c=h.cloneNode(true);c.querySelectorAll('.abaide').forEach(x=>x.remove());
  const t=(c.textContent||'').replace(/\s+/g,' ').trim();
  if(!t||/^[.…]+$/.test(t))return false;
  if(/^Cible\s*:/.test(t))return /PROVOC/.test(t);
  if(/^Choisis une comp/.test(t))return false;
  return true;
 }

 /* téléphone : effets.js fait commencer le conseil et la ligne d'effets après la dernière case (--abx) ; l'œil est
    maintenant la dernière : on les fait commencer après lui (après chaque affichage, et quand l'écran tourne) */
 /* force : l'écran a tourné ; sinon une seule fois par affichage */
 function abx(force){
  const ft=app&&app.querySelector(':scope > footer.act'),ab=ft&&ft.querySelector('.abs'),oe=ab&&ab.querySelector(':scope > .brb');
  if(TOT)return 0;if(ft&&ft._abx&&force!==1)return 0;
  if(oe&&D.documentElement.classList.contains('short')&&oe.offsetParent===ab&&ab.offsetParent===ft){const x=Math.round(ab.offsetLeft+oe.offsetLeft+oe.offsetWidth+10);if(force===2){ft._abx=1;return x}ft.style.setProperty('--abx',x+'px')}
  return 0;
 }
 /* ---------- après chaque affichage de l'écran (render remplace tout #app) ---------- */
 function apres(){
  if(!app)return;const b=body();
  if(!b.classList.contains('battle')||!enCombat()){b.classList.remove('bbx');return}
  /* haut : l'œil au début de la pastille « Au tour de » */
  const hd=app.querySelector(':scope > header.top'),tu=hd&&hd.querySelector('.turn');
  if(tu){
   if(tu.classList.contains('bhk')){tu.removeAttribute('role');tu.removeAttribute('title');tu.removeAttribute('aria-label')}
   const ok=hautOK()||hautCache();let bt=tu.querySelector(':scope > .brh');
   if(ok&&!bt){bt=D.createElement('button');bt.type='button';bt.className='brx brh';tu.insertBefore(bt,tu.firstChild)}
   else if(!ok&&bt)bt.remove();
  }
  /* poignée de la barre repliée : œil barré + nom (et couleur) de qui joue, repris de la pastille */
  const p=app.querySelector(':scope > .bhp');
  if(p&&!p.dataset.br){p.dataset.br='1';const sv=p.querySelector(':scope > svg');if(sv)sv.outerHTML=OEIL(1);
   const q=tu&&[...tu.querySelectorAll('b')].find(x=>!x.closest('.phz,.brx')),sp=p.querySelector('span');
   if(q&&sp&&sp.textContent){sp.textContent=q.getAttribute('data-n')||q.textContent;if(q.className)sp.className=q.className;if(q.getAttribute('style'))sp.setAttribute('style',q.getAttribute('style'))}
   p.title='Afficher la barre du haut (touche H)';p.setAttribute('aria-label',p.title)}
  /* bas : l'œil juste à droite des icônes d'attaque */
  const ft=app.querySelector(':scope > footer.act'),ab=ft&&ft.querySelector('.abs');
  if(ab){
   if(!ab.querySelector(':scope > .brb')){const bt=D.createElement('button');bt.type='button';bt.className='brx brb';ab.appendChild(bt)}
   const imp=important(ft);ft.classList.toggle('brimp',imp);
   /* ordinateur : le message garde sa place exacte dans la barre (les icônes ne bougent pas) ; seule sa bulle reste visible */
   const hi=imp&&ft.querySelector('.hint');
   if(hi&&!hi.querySelector(':scope > .brmsg')){const m=D.createElement('span');m.className='brmsg';
    [...hi.childNodes].forEach(n=>{if(!(n.classList&&n.classList.contains('abaide')))m.appendChild(n)});hi.insertBefore(m,hi.firstChild)}
   abx();
  }
  majBas();majHaut();
 }

 /* ---------- bascules ---------- */
 function basculerBas(){if(!enCombat())return;BB=!BB;try{localStorage.setItem(CLE_B,BB?'1':'0')}catch(e){}son();majBas()}
 /* le bandeau des titans (#ti-hud) se place sous la barre du haut au moment de l'affichage (titans.js, hud()) : barre
    rouverte sans nouvel affichage, il resterait collé en haut, caché sous elle ; on le replace une fois le glissement fini */
 let tT=0;
 function titHud(){clearTimeout(tT);let ms=200;try{ms=+ev('BHR.ms')||200}catch(e){}
  tT=setTimeout(()=>{try{if(D.getElementById('ti-hud')&&window.Titans&&Titans.apres)Titans.apres()}catch(e){}},ms+60)}
 function basculerHaut(){if(!enCombat()||!hautOK())return;son();try{ev('barTog()')}catch(e){}}
 function apresTog(){majHaut();titHud()}

 D.addEventListener('click',e=>{
  const bt=e.target&&e.target.closest&&e.target.closest('.brx');if(!bt||!bt.closest('#app'))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(bt.classList.contains('brb'))basculerBas();else basculerHaut();
 },true);
 addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
  const k=(e.key||'').toLowerCase();if(k!=='h'&&k!=='b')return;
  const t=e.target;if(t&&(t.isContentEditable||(t.matches&&t.matches('input,textarea,select'))))return;
  if(!enCombat())return;
  if(k==='h'&&!hautOK())return;
  e.preventDefault();if(k==='b')basculerBas();else basculerHaut();
 });
 let tR=0;addEventListener('resize',()=>{cancelAnimationFrame(tR);tR=requestAnimationFrame(()=>abx(1))});

 /* ---------- branchement (appelé par le grand script, avant le 1er affichage) ---------- */
 function init(f){
  if(pret)return;pret=true;ev=f;app=D.getElementById('app');
  try{
   /* repli de la barre du haut : aussi à l'ordinateur (même règle que patch_barre, sans la limite de 480 px) */
   if(ev("typeof bhOK==='function'"))ev("bhOK=function(){if(S.screen!=='battle'||!G||G.over)return false;try{if(G.mode==='pvp'&&window.Duel&&Duel.etat&&(Duel.etat.parti?!G.xs:Duel.coupe&&Duel.coupe()))return false}catch(e){}return true}");
   /* la pastille « Au tour de » ne replie plus la barre : c'est l'œil */
   if(ev("typeof bhTouche==='function'"))ev("bhTouche=function(){return false}");
   /* après chaque repli / ouverture (œil, poignée, touche H) : dessin de l'œil, bandeau des titans */
   if(ev("typeof barTog==='function'"))ev("barTog=(f=>function(){const r=f.apply(this,arguments);try{Barres._apresTog()}catch(e){}return r})(barTog)");
  }catch(e){console.warn('Barres :',e)}
  if(app)new MutationObserver(apres).observe(app,{childList:true});
 }

 const css=`
/* -- boutons œil -- */
.brx{display:inline-grid;place-items:center;flex:none;padding:0;margin:0;border:1px solid rgba(255,255,255,.2);border-radius:50%;background:rgba(10,6,22,.55);color:#efe7ff;cursor:pointer;opacity:.78;
 box-shadow:0 2px 6px rgba(0,0,0,.4);-webkit-tap-highlight-color:transparent;touch-action:manipulation;transition:opacity .15s,background .15s,transform .12s}
.brx:hover{opacity:1;background:rgba(48,34,84,.85)}
.brx:active{transform:scale(.92)}
.brx:focus-visible{outline:2px solid #ffd166;outline-offset:2px}
.brx .broe{display:block;width:62%;height:62%;pointer-events:none}
.brx[data-m="1"]{color:#ffd166;border-color:rgba(255,209,102,.45)}
/* œil du haut, au début de la pastille « Au tour de » */
body.battle .top .turn>.brh{width:28px;height:28px;margin:-6px 9px -6px -8px;vertical-align:middle}
html.short body.battle .top .turn>.brh{width:22px;height:22px;margin:-4px 6px -4px -6px;box-shadow:none}
html.short body.battle .top .turn.bhk::before{display:none!important}
html.short body.battle .top .turn.bhk{cursor:default}
/* œil du bas, juste à droite des icônes (le bloc des icônes prend la largeur de son contenu : les icônes ne bougent pas) */
html.abv body.battle .act .abs{position:relative;width:max-content;max-width:100%}
html.abv:not(.short) body.battle .act .abs{margin-inline:auto}
body.battle .act .abs>.brb{position:absolute;left:calc(100% + 14px);top:50%;width:36px;height:36px;margin-top:-18px}
html.short body.battle .act .abs>.brb{left:calc(100% + 10px);width:30px;height:30px;margin-top:-15px}
/* -- barre du bas masquée : seules les icônes d'attaque et l'œil restent -- */
body.battle .act{transition:transform .3s,opacity .3s,background-color .2s,border-color .2s}
body.battle .act .who,body.battle .act .fxline,body.battle .act .hint{transition:opacity .18s}
body.battle.bbx .act{background:transparent!important;border-top-color:transparent!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;box-shadow:none!important;pointer-events:none}
body.battle.bbx .act .who,body.battle.bbx .act .fxline,body.battle.bbx .act:not(.brimp) .hint{opacity:0;visibility:hidden;transform:scale(0);transition:opacity .18s,visibility 0s .18s,transform 0s .18s}
html.short body.battle.bbx .act .hint .abaide{display:none!important}
html:not(.short) body.battle.bbx .act .hint .abaide{visibility:hidden!important}
body.battle.bbx .act .abs .ab:not(:disabled),body.battle.bbx .act .abs>.brb,body.battle.bbx .act .hint button{pointer-events:auto}
body.battle.bbx .act .ab.abv{box-shadow:0 3px 10px rgba(0,0,0,.6)}
body.battle.bbx .act .ab.abv:disabled{opacity:.62}
html:not(.short) body.battle.bbx .act.brimp .hint{visibility:hidden}
html:not(.short) body.battle.bbx .act.brimp .hint>.brmsg{visibility:visible;padding:2px 12px;border-radius:10px;background:rgba(14,9,28,.78);-webkit-box-decoration-break:clone;box-decoration-break:clone;text-shadow:0 1px 3px #000}
html.short body.battle.bbx .act.brimp .hint{right:auto;width:max-content;max-width:calc(100% - var(--abx,300px) - 10px);padding:1px 8px;border-radius:8px;background:rgba(14,9,28,.74)}
/* -- barre du haut masquée à l'ordinateur (au téléphone : règles de patch_barre) -- */
html:not(.short) body.battle.bh .top{transform:translateY(calc(-100% - 8px));opacity:0;pointer-events:none}
html:not(.short) body.battle.bh .bhp{display:inline-flex;align-items:center;gap:7px;position:fixed;z-index:7;left:12px;top:10px;height:34px;min-width:52px;max-width:230px;padding:0 12px 0 8px;border-radius:11px;
 background:rgba(14,9,28,.55);border:1px solid rgba(255,255,255,.16);color:var(--ink);font:700 13px/1 Inter,system-ui,sans-serif;opacity:.88;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.35)}
html:not(.short) body.battle.bh .bhp:hover{opacity:1;background:rgba(48,34,84,.85)}
html:not(.short) body.battle.bh .bhp.t0{box-shadow:inset 0 0 0 1.5px var(--t0),0 2px 8px rgba(0,0,0,.35)}
html:not(.short) body.battle.bh .bhp.t1{box-shadow:inset 0 0 0 1.5px var(--t1),0 2px 8px rgba(0,0,0,.35)}
body.battle.bh.cine .bhp{opacity:0!important;pointer-events:none}
html:not(.short) body.battle.bh .logbox{top:28px}
html:not(.short) body.battle.bh.gfight .logbox{top:54px}
html:not(.short) body.battle.bh .lb.giant{top:26px!important}
html:not(.short) body.battle.bh #ti-hud{top:calc(var(--st,0px) + 8px)!important}
html:not(.short) body.battle.bh .topan{top:40px}
html:not(.short) body.battle.bhanim .top,html:not(.short) body.battle.bhanim .logbox,html:not(.short) body.battle.bhanim .lb.giant,html:not(.short) body.battle.bhanim .topan,html:not(.short) body.battle.bhanim #ti-hud{transition:transform .2s,opacity .2s,top .2s!important}
.bhp .broe{flex:none;display:block;width:18px;height:18px}
.bhp span.c0,.bhp span.c1{font-weight:800}
@media(prefers-reduced-motion:reduce){.brx,body.battle .act,body.battle .act .who,body.battle .act .hint{transition:none!important}}
`;
 const st=D.createElement('style');st.id='barres-css';st.textContent=css;(D.head||D.documentElement).appendChild(st);
 /* tot : appelé par l'affichage lui-même, sans rien mesurer ; mesure : la place du conseil, écrite par effets.js après toutes ses lectures */
 let TOT=0;
 function tot(){if(!pret||!app)return;TOT=1;try{apres()}finally{TOT=0}}
 window.Barres={init,apres,tot,mesure:()=>abx(2),_apresTog:apresTog,basculerBas,basculerHaut,get bas(){return BB},get haut(){return hautCache()}};
})();
