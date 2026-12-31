/* Arène des Dragons — tirage.js : la sortie du butin d'un coffre (window.Tirage).
   Branché dans chestAnim (index.html) entre l'ouverture du couvercle et la liste du butin.
   Ne tire rien, ne change rien à la sauvegarde : il MONTRE les objets déjà calculés par openChest (items).
   Chaque dragon jaillit du coffre en orbe/carte (trajectoire en cloche), se pose en rangée et se retourne ;
   l'or et les perles sortent en petites gerbes avec un compteur. Toucher l'écran accélère, « Passer » va à la liste.
   Si ce fichier manque, l'ouverture garde son comportement d'avant. */
(function(){
 'use strict';
 let B=null;
 const IMG={};             /* id -> {ok:bool|null, img} : illustrations préchargées des dragons tirés */
 const BUDGET={bois:3000,argent:4500,or:6000,legende:6500,magique:8000}; /* durée maximale sans toucher (ms) */
 const RN={C:'Commun',R:'Rare',E:'Épique',L:'Légendaire'};
 const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x;
 const eOut=p=>1-Math.pow(1-p,3),eIn=p=>p*p,eIO=p=>p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
 const eBack=p=>{const c=1.7,c3=c+1;return 1+c3*Math.pow(p-1,3)+c*Math.pow(p-1,2)};
 const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

 /* ---------- styles (injectés une fois) ---------- */
 function css(){
  if(document.getElementById('tir-css'))return;
  const s=document.createElement('style');s.id='tir-css';
  s.textContent=`
#tir{position:fixed;inset:0;z-index:38;overflow:hidden;pointer-events:auto;cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
#tir .tdim{position:absolute;inset:0;background:radial-gradient(ellipse at var(--cx,50%) var(--cy,60%),rgba(10,4,24,.2),rgba(4,2,12,.78));opacity:0;pointer-events:none}
#tir .tpass,#film-coffre .tpass{position:absolute;right:max(12px,var(--st,0px));top:64px;z-index:3;font:700 14px Inter,system-ui,sans-serif;color:#fff6ec;background:rgba(16,10,32,.78);border:2px solid rgba(255,255,255,.25);border-radius:999px;padding:8px 16px;cursor:pointer}
#tir .tpass:hover{border-color:var(--gold,#ffd166)}
#tir .thint{position:absolute;left:0;right:0;bottom:10px;text-align:center;font:600 12px Inter,system-ui,sans-serif;color:rgba(255,246,236,.55);pointer-events:none}
#tir .tc{position:absolute;left:0;top:0;will-change:transform;pointer-events:none;perspective:900px}
#tir .tin{position:relative;width:100%;height:100%;transform-style:preserve-3d;will-change:transform}
#tir .tf{position:absolute;inset:0;border-radius:12px;backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:hidden}
#tir .tb{background:radial-gradient(circle at 50% 42%,var(--rc) 0,rgba(0,0,0,0) 46%),linear-gradient(160deg,#2a1a4a,#120a24 70%);border:2px solid var(--rc);box-shadow:0 0 18px var(--rc),inset 0 0 22px rgba(0,0,0,.6)}
#tir .tb:before{content:'';position:absolute;inset:9px;border-radius:8px;border:1px solid rgba(255,255,255,.22)}
#tir .tb:after{content:'✦';position:absolute;left:0;right:0;top:50%;transform:translateY(-55%);text-align:center;font-size:calc(var(--w)*.34);color:#fff;text-shadow:0 0 14px var(--rc),0 0 4px #fff}
#tir .tfa{transform:rotateY(180deg);background:linear-gradient(180deg,var(--eb) 0,#140b26 78%);border:2px solid var(--rc);box-shadow:0 0 16px var(--rc);display:flex;flex-direction:column}
#tir .tart{position:relative;z-index:0;isolation:isolate;flex:1 1 auto;min-height:0;overflow:hidden}
#tir .tart img.ti{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#tir .tart .por{position:absolute;left:12%;top:8%;width:76%;height:auto;aspect-ratio:1/1;box-shadow:0 0 0 3px var(--rc),0 0 22px var(--rc)!important}
#tir .tart:after{content:'';z-index:3;position:absolute;left:0;right:0;bottom:0;height:38%;background:linear-gradient(180deg,rgba(20,11,38,0),#140b26)}
#tir .ttx{position:relative;z-index:3;padding:0 6px 7px;text-align:center;font-family:Inter,system-ui,sans-serif;line-height:1.15;color:#fff6ec;margin-top:-18%}
#tir .ttx b{display:block;font-size:calc(var(--w)*.115 + 3px);font-weight:800;text-shadow:0 2px 4px #000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tir .ttx i{display:block;font-style:normal;font-size:calc(var(--w)*.07 + 3px);margin-top:.3em;font-weight:700;color:var(--rc);letter-spacing:.04em;text-transform:uppercase}
#tir .ttx em{display:block;font-style:normal;font-size:calc(var(--w)*.075 + 4px);font-weight:800;margin-top:3px;color:#fff}
#tir .ttx small{display:block;font-size:calc(var(--w)*.06 + 3px);color:#d9d0f2;margin-top:1px}
#tir .tbar{display:block;height:4px;border-radius:3px;background:rgba(255,255,255,.15);margin:3px 10% 0;overflow:hidden}
#tir .tbar i{display:block;height:100%;margin:0!important;background:linear-gradient(90deg,#c77dff,#ffd166)}
#tir .tc.k-new .ttx em{color:var(--gold,#ffd166)}
#tir .tc.k-st .ttx em{color:#ffd166}
#tir .trib{position:absolute;left:50%;top:5px;transform:translateX(-50%) scale(0);z-index:4;font:800 calc(var(--w)*.07 + 5px) Inter,system-ui,sans-serif;color:#2a1600;background:linear-gradient(180deg,#fff3b0,#ffd166);border-radius:999px;padding:3px 10px;white-space:nowrap;box-shadow:0 2px 10px rgba(0,0,0,.5),0 0 14px #ffd166;transition:transform .35s cubic-bezier(.2,1.6,.4,1)}
#tir .tc.on .trib{transform:translateX(-50%) scale(1)}
#tir .tray{position:absolute;left:50%;top:50%;width:300%;aspect-ratio:1/1;transform:translate(-50%,-50%);border-radius:50%;opacity:0;pointer-events:none;
 background:repeating-conic-gradient(from 0deg,var(--rc) 0 7deg,rgba(0,0,0,0) 7deg 22deg);-webkit-mask:radial-gradient(circle,#000 18%,rgba(0,0,0,0) 62%);mask:radial-gradient(circle,#000 18%,rgba(0,0,0,0) 62%);animation:tirspin 7s linear infinite}
@keyframes tirspin{to{transform:translate(-50%,-50%) rotate(360deg)}}
#tir .trg{position:absolute;left:50%;top:50%;width:100%;aspect-ratio:1/1;border-radius:50%;border:3px solid var(--rc);transform:translate(-50%,-50%) scale(.2);opacity:0;pointer-events:none}
#tir .trg.go{animation:tirring .6s ease-out forwards}
@keyframes tirring{0%{opacity:1;transform:translate(-50%,-50%) scale(.3)}100%{opacity:0;transform:translate(-50%,-50%) scale(2.1)}}
#tir .tsp{position:absolute;left:0;top:0;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:var(--rc);box-shadow:0 0 8px var(--rc);pointer-events:none;animation:tirsp .45s ease-out forwards}
@keyframes tirsp{to{opacity:0;transform:scale(.2)}}
#tir .tbit{position:absolute;left:0;top:0;width:12px;height:12px;margin:-6px 0 0 -6px;pointer-events:none;will-change:transform}
#tir .tbit.or{border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff3b0,#ffd166 45%,#b8860b)}
#tir .tbit.gm{border-radius:3px;transform:rotate(45deg);background:linear-gradient(135deg,#e8fbff,#5fd8ff 45%,#1f7fb5)}
#tir .tbit.pe{border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#e6dcff 50%,#9d8fd0)}
#tir .tbit.st{border-radius:3px;background:linear-gradient(135deg,#f1f5f9,#94a3b8 50%,#475569)}
#tir .tchips.tmin{gap:4px}#tir .tmin .tchip{font-size:12px;gap:5px;padding:1px 9px 1px 3px;border-width:1px}#tir .tmin .tchip>:first-child:not(.tv){width:23px!important;height:23px!important}#tir .tmin .tchip>:first-child:not(.tv) img{width:100%!important;height:100%!important}
#tir .tmin .tbo{display:none}
#tir .tchips{position:absolute;left:0;top:0;display:flex;flex-wrap:wrap-reverse;justify-content:center;align-items:center;gap:8px;width:max-content;max-width:calc(100% - 24px);transform:translateX(-50%);pointer-events:none}
#tir .tchip{display:flex;align-items:center;gap:7px;font:800 15px Inter,system-ui,sans-serif;color:#fff6ec;background:rgba(16,10,32,.82);border:2px solid rgba(255,209,102,.55);border-radius:999px;padding:4px 12px 4px 5px;white-space:nowrap;opacity:0;transform:scale(.6);transition:opacity .25s,transform .3s cubic-bezier(.2,1.6,.4,1)}
#tir .tchip.on{opacity:1;transform:scale(1)}
#tir .tchip.bump{transform:scale(1.12)}
#tir .tchip .coin{width:22px;height:22px}
#tir .tbig{position:absolute;left:0;right:0;text-align:center;font:400 clamp(30px,calc(var(--vw,1vw)*6),64px) Anton,Impact,sans-serif;letter-spacing:.03em;color:#ffd166;text-shadow:0 4px 0 #3a1c00,0 0 30px #ff9a2a;opacity:0;pointer-events:none;transform:scale(1.6)}
#tir .tbig small{display:block;font:800 clamp(12px,calc(var(--vw,1vw)*1.4),17px) Inter,system-ui,sans-serif;color:#fff6ec;letter-spacing:.12em;text-shadow:0 2px 6px #000}
html.short #tir .trib{top:12px}
html.short #tir .tpass,html.short #film-coffre .tpass{top:auto;bottom:max(10px,env(safe-area-inset-bottom,0px));padding:6px 13px;font-size:13px}
html.short #tir .tchip{font-size:13px;padding:3px 10px 3px 4px}html.short #tir .tchip .coin{width:18px;height:18px}
@media(max-width:720px){html.short #tir .tmin .tchip{font-size:11.5px;padding:1px 7px 1px 3px;gap:4px}html.short #tir .tmin .tchip>:first-child:not(.tv){width:20px!important;height:20px!important}}
`;
  document.head.appendChild(s);
 }

 /* ---------- préchargement : seulement les illustrations des dragons tirés ---------- */
 function pre(items){
  try{
   (items||[]).forEach(it=>{
    const id=it&&it.id;if(!id||IMG[id])return;
    if(!B||!B.ART||B.ART[id]==null){if(!(B&&B.ARTN>0))IMG[id]={ok:false};return}   /* pas d'illustration connue : repli direct, aucune requête ; v319 : tant que le catalogue des portraits arrive encore, ce « non » n'est pas retenu */
    const e={ok:null,img:new Image()};IMG[id]=e;e.img.decoding='async';
    e.img.onload=()=>{(e.img.decode?e.img.decode():Promise.resolve()).catch(()=>{}).then(()=>e.ok=true)};
    e.img.onerror=()=>e.ok=false;e.img.src=B.ARTD+id+'.webp';
   });
  }catch(x){}
 }

 /* ---------- horloge propre : avance à la vitesse choisie, « Passer » termine tout ---------- */
 function horloge(){
  const H={t:0,mult:1,skip:false,dead:false,tasks:[],raf:0,last:0,on:[]};
  H.anim=(dur,fn,ease)=>new Promise(r=>{
   if(H.skip||H.dead||dur<=0){try{fn&&fn(1)}catch(e){}return r()}
   H.tasks.push({t0:H.t,dur,fn,ease:ease||(p=>p),r});
  });
  H.wait=ms=>H.anim(ms,null);
  H.finish=()=>{H.skip=true;const l=H.tasks.splice(0);l.forEach(k=>{try{k.fn&&k.fn(1)}catch(e){}k.r()})};
  const loop=now=>{
   if(H.dead)return;
   const dt=Math.min(80,now-(H.last||now));H.last=now;H.t+=dt*H.mult;
   for(let i=H.tasks.length-1;i>=0;i--){const k=H.tasks[i],p=cl((H.t-k.t0)/k.dur);try{k.fn&&k.fn(k.ease(p))}catch(e){}if(p>=1){H.tasks.splice(i,1);k.r()}}
   H.on.forEach(f=>{try{f(dt)}catch(e){}});
   H.raf=requestAnimationFrame(loop);
  };
  H.raf=requestAnimationFrame(loop);
  H.stop=()=>{H.dead=true;cancelAnimationFrame(H.raf);H.finish()};
  return H;
 }

 /* ---------- géométrie de l'écran ---------- */
 // Début de la révélation (secondes) et position normalisée de la bouche du coffre.
 // Chaque film est purement visuel. Le tirage appartient exclusivement à openChest.
 const films={bois:[1.65,.49,.59],argent:[2.15,.50,.52],or:[2.95,.50,.56],
              legende:[3.65,.50,.49],magique:[3.45,.50,.60]};
 /* v331 (demande) : plus de coffre 3D pendant l'ouverture. Le film EST la scène : il s'ouvre, les cartes en sortent, et sa dernière image
    (coffre ouvert) reste derrière la liste du butin jusqu'à ce qu'on quitte l'écran. Film impossible (économie de données, animations réduites, réseau coupé) :
    les deux images du même film, fermé puis ouvert. Ailleurs (boutique, accueil, vitrines) les coffres 3D ne changent pas. */
 let actif=null;                                   /* {layer, cue, o, cache} : la scène affichée */
 const FM=()=>window.FilmMoment;
 const dav={};
 function charge(type){const f=FM(),t=films[type]?type:'or';if(!dav[t])dav[t]=[0,1].map(i=>{const m=new Image();m.src='img/cine/coffre-'+t+'-'+i+'.webp?v=331';return m});if(f)f.charge('coffre-'+t);if(window.SonMoment)SonMoment.prepare('coffre',f&&f.possible()?{type:t}:{type:t,cue:matchMedia('(prefers-reduced-motion: reduce)').matches?.25:.9})}
 function cadre(W,H){                              /* le film remplit l'écran tant qu'il n'y perd presque rien, sinon il garde ses bords */
  const r=W/H,plein=r>1.5&&r<2.4,w=plein?Math.max(W,H*16/9):Math.min(W,H*16/9);return{plein,w,h:w*9/16};
 }
 const libre=a=>{a.fini=true;if(a.bande){a.bande.fin(250);a.bande=null}clearInterval(a.iv);if(a.ro)a.ro.disconnect();if(a.v)a.v.fin();if(a.son){a.son=0;FM().musique(-1)}a.layer.remove()};
 function scene(type,o,nb){
  css();
  const cue=films[type]||films.or,nom='coffre-'+(films[type]?type:'or'),avant=actif;
  const layer=document.createElement('div'),decor=document.createElement('div'),img0=new Image(),img1=new Image(),skip=document.createElement('button');
  layer.id='film-coffre';layer.setAttribute('aria-hidden','false');
  layer.style.cssText='position:fixed;inset:0;z-index:37;background:#06050a;overflow:hidden';
  decor.style.cssText='position:absolute;inset:0;transition:transform .6s cubic-bezier(.3,.7,.2,1)';
  const pose='position:absolute;inset:0;width:100%;height:100%;object-fit:contain;';
  img0.alt=img1.alt='';img0.decoding=img1.decoding='async';img0.style.cssText=pose;img1.style.cssText=pose+'opacity:0;transition:opacity .28s';
  img0.src='img/cine/'+nom+'-0.webp?v=331';img1.src='img/cine/'+nom+'-1.webp?v=331';
  skip.type='button';skip.textContent='Passer ›';
  skip.className='tpass';
  decor.append(img0,img1);layer.append(decor,skip);
  if(nb>1){const n=document.createElement('div');n.style.cssText='position:absolute;left:0;right:0;bottom:9%;text-align:center;font:400 clamp(30px,calc(var(--vw,1vw)*5),62px) Anton,Impact,sans-serif;color:#ffd98a;text-shadow:0 3px 0 #2a1204,0 0 26px #ff9a2a99;letter-spacing:.03em;pointer-events:none;transition:opacity .3s';n.textContent=nb+' coffres';layer.append(n);layer._nb=n}
  document.body.appendChild(layer);
  const a=actif={layer,decor,cue,o,v:null,son:0,cache:false,range:false,fini:false};
  const taille=()=>{const f=cadre(layer.clientWidth||innerWidth,layer.clientHeight||innerHeight).plein?'cover':'contain';for(const e of [img0,img1,a.v])if(e)e.style.objectFit=f;if(a.range)recule(a)};
  if(window.ResizeObserver){a.ro=new ResizeObserver(taille);a.ro.observe(layer)}taille();
  if(avant)setTimeout(()=>libre(avant),60);         /* coffre suivant : l'ancienne image tient jusqu'à la nouvelle */
  /* v356 : frémissement, serrure, ouverture, éclat (sons_moments.js) ; x : quand le couvercle saute */
  const bande=(x,cue)=>{if(a.bande)a.bande.fin(0);a.cs=x;return a.bande=window.SonMoment?SonMoment.scene('coffre',{type:films[type]?type:'or',cue}):null};
  const vivant=()=>B.S.open===o&&B.S.screen==='open';
  /* écran quitté : la scène s'en va avec lui */
  a.iv=setInterval(()=>{if(!vivant()&&actif===a&&!(B.S.screen==='open'&&B.S.open&&B.S.open!==o)){actif=null;libre(a)}},60);
  return new Promise(resolve=>{
   let suite=false,ouvert=false;
   const go=()=>{if(!suite){suite=true;skip.remove();resolve(vivant())}};
   /* la dernière image prend la place du film (même vue), et la vidéo est rendue */
   const fige=()=>{if(ouvert||a.fini)return;ouvert=true;const f=()=>{if(a.fini)return;img1.style.opacity=1;setTimeout(()=>{if(a.v){a.v.fin();a.v=null}if(a.son){a.son=0;FM().musique(-1)}},320)};(img1.decode?img1.decode():Promise.resolve()).then(f,f)};
   /* sans film : le coffre fermé tremble, un éclair, le coffre ouvert */
   const images=()=>{
    if(suite||a.fini)return go();const doux=matchMedia('(prefers-reduced-motion: reduce)').matches,x=doux?.25:.9;if(bande(x,x))a.bande.saute(0);
    try{if(!doux&&img0.animate)img0.animate([{transform:'scale(1)'},{transform:'scale(1.02) rotate(-.4deg)'},{transform:'scale(1.03) rotate(.5deg)'},{transform:'scale(1.05) rotate(-.5deg)'},{transform:'scale(1.06)'}],{duration:900,easing:'ease-in'})}catch(e){}
    setTimeout(()=>{if(suite||a.fini||!vivant())return go();if(!(a.bande&&a.bande.tient()))try{B.sfx('chest')}catch(e){}if(!doux)eclair('#fff',a);fige();setTimeout(go,doux?150:350)},doux?250:900);
   };
   skip.onclick=e=>{e.stopPropagation();if(a.bande)a.bande.saute(a.bande.ou()<a.cs-.05?a.cs-.05:null);fige();go()};
   layer.addEventListener('pointerdown',e=>e.stopPropagation());
   const f=FM();
   if(!f||!f.possible())return images();
   const v=a.v=f.video(nom);v.bande=bande(cue[0]);let att=0,av=performance.now(),temps=0,vu=false,bruit=false;      /* att : attente du film (ms), sans les moments où la page entière est figée */
   v.style.cssText=pose+'opacity:0';decor.insertBefore(v,img1);taille();
   const garde=setInterval(()=>{
    if(a.fini||a.v!==v){clearInterval(garde);return go()}
    const n=performance.now();att+=Math.min(160,n-av);av=n;if(document.hidden)att=0;if(part.f&&v.currentTime>temps+.005){temps=v.currentTime;att=0;if(!vu){vu=true;v.style.opacity=1}}
    if(vu&&!a.son&&!ouvert&&v.sonore()){a.son=1;f.musique(1)}      /* v358 : aussi quand le film retrouve sa voix en route */
    if(vu&&a.bande)a.bande.cale(v.currentTime);
    if(vu&&temps>=cue[0]){if(!bruit){bruit=true;if(!suite&&!v.sonore()&&!(a.bande&&a.bande.tient()&&a.bande.arrive()))try{B.sfx('chest')}catch(e){}}go()}
    if(att>(vu?2500:5000)){clearInterval(garde);if(suite)fige();else if(vu){fige();go()}else{a.v=null;v.fin();images()}}
   },40);
   v.onended=()=>{clearInterval(garde);fige();go()};
   v.onerror=()=>{clearInterval(garde);if(vu){fige();go()}else if(a.v===v){a.v=null;v.fin();images()}};
   const part=()=>{if(a.v!==v||a.fini||part.f)return;part.f=1;v.pars().then(ok=>{if(!ok&&!vu&&a.v===v){clearInterval(garde);a.v=null;v.fin();images()}})};
   if(v.bande&&!v.bande.arrive()){
     v.muted=true;try{const p=v.play();if(p)p.then(()=>{if(!part.f&&a.v===v)v.pause()},()=>{})}catch(e){}      /* v358 : permise pendant l'appui, comme dans films_moments.js */
     v.bande.pret.then(part);setTimeout(part,350)}else part();
  });
 }
 /* éclair et secousse posés sur le film */
 function eclair(c,a=actif){if(!a||a.fini)return;const d=document.createElement('div');d.style.cssText='position:absolute;inset:0;background:'+c+';opacity:.75;transition:opacity .45s;pointer-events:none';a.layer.append(d);void d.offsetWidth;d.style.opacity=0;setTimeout(()=>d.remove(),480)}
 function choc(ms){try{if(actif&&!matchMedia('(prefers-reduced-motion: reduce)').matches)actif.layer.animate([0,-7,6,-5,4,-2,0].map((x,i)=>({transform:`translate(${x}px,${i%2?-x/2:x/2}px)`})),{duration:ms})}catch(e){}}
 /* la liste du butin est affichée : la scène passe derrière elle et se décale dans la place qui reste */
 function recule(a){
  const f=document.querySelector('#app aside.fiche');if(!f)return;
  const L=a.layer.getBoundingClientRect(),W=a.layer.clientWidth,H=a.layer.clientHeight,rot=document.documentElement.classList.contains('rot'),x=rot?H-f.offsetWidth:0;
  const cote=f.offsetWidth<W*.8;
  a.decor.style.transform=cote?`translateX(${-Math.round(f.offsetWidth/2)}px)`:`translateY(${-Math.round(f.offsetHeight/2)}px)`;
 }
 function range(){const a=actif;if(!a||a.fini)return;a.range=true;if(a.layer._nb)a.layer._nb.style.opacity=0;a.layer.style.zIndex=1;a.layer.style.pointerEvents='none';recule(a)}
 /* un nouveau dragon est présenté en 3D : la scène s'efface le temps de sa présentation */
 function voile(on){const a=actif;if(a&&!a.fini){a.cache=!!on;a.layer.style.visibility=on?'hidden':'visible'}}
 function bouche(W,H){
  if(actif){
   const [,x,y]=actif.cue,c=cadre(W,H);
   return {x:W/2+(x-.5)*c.w,y:H/2+(y-.5)*c.h};
  }
  return{x:W/2,y:H*.72};
 }

 /* ---------- contenu d'une carte ---------- */
 function texte(it){
  const t=it.txt||'';let m;
  if(it.kind==='new')return{cls:'new',tag:'Nouveau !',em:'Nouveau dragon',sm:'Rejoint ta réserve'};
  if((m=t.match(/^Éclats : \+(\d+) \((\d+)\/(\d+)\)/)))return{cls:'dbl',em:`+${m[1]} éclats`,sm:`${m[2]}/${m[3]} pour le débloquer`,bar:+m[2]/Math.max(1,+m[3])};
  if((m=t.match(/^Doublon : \+(\d+) éclats \((\d+)\/(\d+)\)/)))return{cls:'dbl',em:`+${m[1]} éclats`,sm:`Éclats ${m[2]}/${m[3]}`,bar:+m[2]/Math.max(1,+m[3])};
  if((m=t.match(/^Étoile (\d)\/5/)))return{cls:'st',tag:'★ Étoile !',em:`★ Étoile ${m[1]}/5`,sm:'+5 % de stats'};
  if((m=t.match(/^Déjà au maximum : \+(\d+) gemmes/)))return{cls:'gm',em:`+${m[1]} gemmes`,sm:'Déjà au maximum'};
  return{cls:'',em:esc(t),sm:''};
 }
 function carte(it,w,h,big){
  const c=B.byId(it.id),rc=B.RARS[c.rar].c,el=B.ELS[c.el]||{bg:'#2a1a4a'},x=texte(it);
  const d=document.createElement('div');d.className='tc r'+c.rar+(x.cls?' k-'+x.cls:'');
  d.style.cssText=`width:${w}px;height:${h}px;--w:${w}px;--rc:${rc};--eb:${el.bg}`;
  const im=IMG[it.id];
  const art=im&&im.ok?`<img class="ti" src="${B.ARTD}${it.id}.webp" alt="" style="object-position:50% ${cl((B.ART[it.id]||28)-8,0,100)}%">`:B.pic(c);
  d.innerHTML=`${big?'<div class="tray"></div>':''}<div class="trg"></div>${x.tag?`<div class="trib">${x.tag}</div>`:''}<div class="tin"><div class="tf tb"></div><div class="tf tfa"><div class="tart">${art}</div><div class="ttx"><b>${esc(c.name)}</b><i>${RN[c.rar]}</i><em>${x.em}</em>${x.sm?`<small>${x.sm}</small>`:''}${x.bar!=null?`<span class="tbar"><i style="width:${Math.round(cl(x.bar)*100)}%"></i></span>`:''}</div></div></div>`;
  return{d,inn:d.querySelector('.tin'),ray:d.querySelector('.tray'),rg:d.querySelector('.trg'),c,rc,x};
 }
 const place=(k,x,y,s,rz)=>{k.d.style.transform=`translate3d(${x-k.w/2}px,${y-k.h/2}px,0) scale(${s}) rotate(${rz||0}deg)`};
 const flipTo=(k,a)=>{k.inn.style.transform=`rotateY(${a}deg)`};

 /* ---------- durées de base par rareté (ms) ---------- */
 function duree(it,grand){
  const r=B.byId(it.id).rar,nw=it.kind==='new'?220:0;
  if(grand)return 3000+nw;
  return({C:760,R:960,E:1200,L:1550}[r]||800)+nw;
 }

 /* ================= la séquence ================= */
 async function jouer(type,items,o){
  if(!B||!items||!items.length)return;
  const t0=performance.now();
  css();pre(items);
  const S=B.S,app=document.body;
  const ov=document.createElement('div');ov.id='tir';
  ov.innerHTML='<div class="tdim"></div><button class="tpass" type="button">Passer ›</button><div class="thint">Touche l’écran pour accélérer</div>';
  const old=document.getElementById('tir');if(old)old.remove();
  app.appendChild(ov);
  const H=horloge(),dim=ov.querySelector('.tdim');
  const vivant=()=>!H.dead&&B.S.open===o&&B.S.screen==='open';
  const son=(n,x)=>{if(!H.skip&&vivant())try{B.sfx(n,x)}catch(e){}};
  const fx3=f=>{if(!actif&&!H.skip&&vivant()&&B.V)try{f()}catch(e){}};   /* derrière le film, les effets 3D ne se verraient pas */
  /* toucher = accélérer (×3 puis ×6) ; « Passer » ou Échap = tout de suite la liste */
  let passe=false;const passer=()=>{passe=true;if(actif&&actif.bande)actif.bande.fin(300);H.finish()};
  ov.querySelector('.tpass').addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();if(e.timeStamp-t0>400)passer()});   /* v336 : un double-toucher sur le « Passer » du film ne saute pas aussi les cartes */
  ov.addEventListener('pointerdown',()=>{H.mult=H.mult<3?3:6;const h=ov.querySelector('.thint');if(h)h.style.opacity=0});
  const key=e=>{if(e.key==='Escape'){if(!e.repeat)passer();e.preventDefault()}else if(e.key===' '||e.key==='Enter'){H.mult=H.mult<3?3:6;e.preventDefault()}};
  addEventListener('keydown',key,true);
  /* abandon (écran quitté, autre coffre) */
  H.on.push(()=>{if(!vivant()&&!H.dead){H.stop()}});

  const W=ov.clientWidth||innerWidth,Hh=ov.clientHeight||innerHeight,court=Hh<=480;
  const dr=items.filter(it=>it.id&&B.byId(it.id)),mo=items.filter(it=>!it.id);
  const n=dr.length;
  /* la carte la plus fêtée : 1er légendaire nouveau, sinon 1er légendaire */
  const gi=(()=>{let i=dr.findIndex(it=>B.byId(it.id).rar==='L'&&it.kind==='new');if(i<0)i=dr.findIndex(it=>B.byId(it.id).rar==='L');return i})();
  /* compression pour tenir le budget */
  const est=dr.reduce((a,it,i)=>a+duree(it,i===gi),0)+900;
  const K=Math.min(1,(BUDGET[type]||6000)/est);
  const D=ms=>ms*K;

  /* rangée */
  const gap=court?8:14,cw=Math.floor(Math.min(court?150:180,(W*.88-gap*(n-1)-(court?16:28))/Math.max(1,n),(Hh*(court?.5:.46))/1.4)),ch=Math.round(cw*1.4);
  let mouth=bouche(W,Hh);
  const rowY=court?Hh*.57:Hh*.56;
  const marge=(gi>=0?cw*.1:0)+(court?8:14),rowW=n*cw+(n-1)*gap,cx=rowW+2*marge>=W?W/2:cl(mouth.x,rowW/2+marge,W-rowW/2-marge);
  const slot=i=>({x:cx-rowW/2+cw/2+i*(cw+gap),y:rowY});
  ov.style.setProperty('--cx',(cx/W*100)+'%');ov.style.setProperty('--cy',(rowY/Hh*100)+'%');

  /* ---- monnaies : gerbes + compteurs ---- */
  const chips=document.createElement('div');chips.className='tchips';chips.style.left=cx+'px';chips.style.top=Math.max(court?46:60,rowY-ch*(gi>=0?.62:.5)-(court?40:50))+'px';ov.appendChild(chips);
  const monnaie=async(it,k)=>{
   const t=it.txt||'',m=t.match(/^\+(\d+)/),v=m?+m[1]:0,kind={gold:'or',gem:'gm',steel:'st',pearl:'pe'}[it.kind]||'';
   const c=document.createElement('div');c.className='tchip';
   c.innerHTML=`${kind?`<span class="coin${kind==='or'?'':' '+kind}"></span>`:B.lootIco?B.lootIco(it):''}<span class="tv">${v?'+0':esc(t).replace(/ (\([^()]*\))$/,' <span class="tbo">$1</span>')}</span>${v?' '+esc(t.replace(/^\+\d+\s*/,'')):''}`;
   chips.appendChild(c);await H.wait(D(80*k));
   /* cible dans le repère du calque (marche aussi quand l'écran est tourné : on mesure dans le calque) */
   const tx=c.offsetLeft+chips.offsetLeft-chips.offsetWidth/2+14,ty=chips.offsetTop+c.offsetTop+c.offsetHeight/2;
   if(!H.skip){c.classList.add('on');son('coin')}
   const nb=H.skip||!kind?0:(court?9:13),bits=[];
   for(let i=0;i<nb;i++){const b=document.createElement('div');b.className='tbit '+kind;ov.appendChild(b);bits.push({b,dx:(Math.random()-.5)*W*.22,up:60+Math.random()*90,d:i*28})}
   const tv=c.querySelector('.tv');
   const dur=D(700);
   await H.anim(dur+nb*28,p=>{
    const T=p*(dur+nb*28);
    bits.forEach(q=>{const s=cl((T-q.d)/dur);if(s<=0){q.b.style.opacity=0;return}
     /* sortie en gerbe puis aspiration vers le compteur */
     const a=cl(s/.45),bx=mouth.x+q.dx*eOut(a),by=mouth.y-q.up*Math.sin(a*Math.PI*.5)+q.up*.2*a;
     const g=cl((s-.45)/.55),x=bx+(tx-bx)*eIn(g),y=by+(ty-by)*eIn(g);
     q.b.style.opacity=s>=1?0:1;q.b.style.transform=`translate3d(${x}px,${y}px,0) scale(${1-.4*g})${kind==='gm'?' rotate(45deg)':''}`});
    if(v&&tv)tv.textContent='+'+Math.round(v*eOut(cl((T-dur*.45)/(dur*.55+nb*28)))).toLocaleString('fr-FR');
   });
   bits.forEach(q=>q.b.remove());
   if(tv&&v)tv.textContent='+'+v.toLocaleString('fr-FR');
   c.classList.add('on');if(!H.skip){c.classList.add('bump');setTimeout(()=>c.classList.remove('bump'),160)}
  };
  const mPromise=Promise.all(mo.map((it,k)=>monnaie(it,k)));
  /* v294 (34 à 36 = bas de l'en-tête au téléphone : on descend de 18 au plus pour ne pas le couvrir) : toutes les étiquettes sont posées : la rangée reste entière à l'écran, une 2e ligne monte au lieu de descendre sur les cartes */
  {const bas0=chips.offsetTop+(court?48:50);
   const pose=()=>{let bas=bas0;chips.classList.remove('tmin');if(chips.offsetHeight>bas-(court?36:6)){chips.classList.add('tmin');bas-=12}
    const l=chips.offsetWidth/2+12;chips.style.left=cl(cx,l,Math.max(l,W-l))+'px';chips.style.top='auto';chips.style.bottom=Math.min(Hh-bas,Hh-6-chips.offsetHeight,court?Math.max(Hh-bas-18,Hh-34-chips.offsetHeight):Hh)+'px'};
   try{window.IconesUI&&IconesUI.enhance(chips)}catch(e){}
   pose();if(window.ResizeObserver)new ResizeObserver(()=>{if(chips.isConnected)pose()}).observe(chips);else setTimeout(pose,900)}   // le compteur s'élargit de +0 à +2 077 et les icônes peintes arrivent après : on repose à chaque changement de taille

  /* ---- dragons, l'un après l'autre ---- */
  const cards=[];
  const etincelles=(x,y,rc,nb)=>{if(H.skip)return;for(let i=0;i<nb;i++){const s=document.createElement('div');s.className='tsp';s.style.setProperty('--rc',rc);const a=Math.random()*Math.PI*2,r=20+Math.random()*cw*.7;s.style.transform=`translate3d(${x+Math.cos(a)*r}px,${y+Math.sin(a)*r}px,0)`;ov.appendChild(s);setTimeout(()=>s.remove(),480)}};
  const traine=(k,x,y)=>{if(H.skip||Math.random()<.45)return;const s=document.createElement('div');s.className='tsp';s.style.setProperty('--rc',k.rc);s.style.transform=`translate3d(${x+(Math.random()-.5)*10}px,${y+(Math.random()-.5)*10}px,0)`;ov.appendChild(s);setTimeout(()=>s.remove(),480)};

  await H.wait(D(120));
  for(let i=0;i<n;i++){
   if(H.dead)break;
   const it=dr[i],grand=i===gi;
   const k=carte(it,cw,ch,grand);k.w=cw;k.h=ch;cards.push(k);
   const r=k.c.rar,el=k.c.el,P=slot(i),fin=grand?Math.min(1.16,(Hh*.6)/ch):1;
   mouth=bouche(W,Hh);
   ov.appendChild(k.d);flipTo(k,0);place(k,mouth.x,mouth.y,.12,0);k.d.style.opacity=0;
   fx3(()=>{const v=new THREE.Vector3(0,1.3,0);B.burstAt(v,k.rc,r==='C'?5:9,3);B.ringFx(new THREE.Vector3(0,0,0),k.rc,r==='L'?7:4,500);if(B.VW&&B.VW.chest&&B.VW.chest.glow){const g=B.VW.chest.glow,s0=g.scale.x;H.anim(D(260),p=>g.scale.setScalar(s0*(1+.35*Math.sin(p*Math.PI))))}});
   if(grand){
    /* ---- le vrai moment : ralenti, faisceau, secousse, rugissement ---- */
    son('ult',el);
    fx3(()=>{const p0=new THREE.Vector3(0,0,0);B.pillar(p0,k.rc,20,1.8,D(2400),.55);B.pillar(p0,'#ffffff',20,.7,D(1600),.4);B.ringFx(p0,k.rc,10,900);B.shake(D(700));B.flash(k.rc)});
    const big=document.createElement('div');big.className='tbig';big.innerHTML=`${it.kind==='new'?'Légendaire !':'Légendaire'}<small>${it.kind==='new'?'Un nouveau dragon rejoint ta réserve':it.kind==='shard'?'Des éclats pour le débloquer':'Encore lui !'}</small>`;
    big.style.top=(court?Hh*.1:Hh*.09)+'px';chips.style.transition='opacity .3s';chips.style.opacity=.15;ov.appendChild(big);
    const top={x:cx,y:court?Hh*.42:Hh*.42};
    k.d.style.opacity=1;
    await H.anim(D(380),p=>{dim.style.opacity=p});
    /* montée lente en orbe vers le milieu */
    await H.anim(D(820),p=>{const x=mouth.x+(top.x-mouth.x)*p,y=mouth.y+(top.y-mouth.y)*eOut(p)-Math.sin(p*Math.PI)*Hh*.08;place(k,x,y,.12+.5*eOut(p),p*360*1.5);traine(k,x,y);
     big.style.opacity=cl(p*2);big.style.transform=`scale(${1.6-.6*eOut(cl(p*1.4))})`},eIO);
    /* suspendu, les rayons s'ouvrent */
    if(k.ray)k.ray.style.opacity=.85;
    await H.anim(D(520),p=>{place(k,top.x,top.y+Math.sin(p*Math.PI*2)*4,.62+.06*Math.sin(p*Math.PI),540)});
    /* plongée vers sa place, s'agrandit */
    await H.anim(D(380),p=>{const x=top.x+(P.x-top.x)*p,y=top.y+(P.y-top.y)*p;place(k,x,y,.62+(fin-.62)*eBack(p),540+180*p);traine(k,x,y)},eIn);
    son('crit');if(!H.skip)choc(D(350));k.rg.classList.add('go');etincelles(P.x,P.y,k.rc,14);
    /* retournement */
    await H.anim(D(460),p=>{flipTo(k,180*eOut(p));place(k,P.x,P.y,fin*(1+.08*Math.sin(p*Math.PI)),0)});
    k.d.classList.add('on');if(!H.skip)eclair(k.rc);etincelles(P.x,P.y,'#ffffff',10);
    if(it.kind==='new')son('lvl');
    await H.anim(D(520),p=>{big.style.opacity=1-cl((p-.4)/.6);dim.style.opacity=1-p*.55});
    big.remove();chips.style.opacity=1;
   }else{
    /* ---- sortie normale : trajectoire en cloche ---- */
    const lent={C:1,R:1.12,E:1.3,L:1.45}[r]||1,haut=Math.max(50,Math.min(mouth.y,P.y)-(court?Hh*.2:Hh*.24));
    son(r==='C'?'swipe':r==='R'?'swipe':'cast',el);
    k.d.style.opacity=1;
    await H.anim(D(380*lent),p=>{const x=mouth.x+(P.x-mouth.x)*p,y=mouth.y+(P.y-mouth.y)*p-4*p*(1-p)*(Math.min(mouth.y,P.y)-haut);place(k,x,y,.14+.86*eOut(p),(1-p)*(i%2?-200:200));if(r!=='C')traine(k,x,y)},eIO);
    k.rg.classList.add('go');if(r!=='C')etincelles(P.x,P.y,k.rc,r==='E'||r==='L'?10:5);
    if(r==='E'||r==='L')fx3(()=>{B.ringFx(new THREE.Vector3(0,0,0),k.rc,6,600);B.shake(D(200))});
    await H.wait(D({C:60,R:110,E:170,L:220}[r]||60));
    await H.anim(D(260*lent),p=>{flipTo(k,180*eOut(p));place(k,P.x,P.y,1+.06*Math.sin(p*Math.PI),0)});
    k.d.classList.add('on');
    if(it.kind==='new'){son(r==='E'||r==='L'?'lvl':'buff');etincelles(P.x,P.y,'#ffd166',r==='C'?6:10)}
    else if(k.x.cls==='st'){son('heal');etincelles(P.x,P.y,'#ffd166',8)}
    else son(r==='C'?'ui':'buff');
    await H.wait(D({C:120,R:200,E:280,L:360}[r]||120)+(it.kind==='new'?D(200):0));
   }
  }
  await mPromise;
  /* tout est posé : un court regard sur la rangée, puis la liste du butin */
  if(!H.skip&&!H.dead)await H.wait(D(650));
  const tv=Math.round(H.t);H.stop();
  try{ov.style.transition='opacity .22s';ov.style.opacity=0}catch(e){}
  removeEventListener('keydown',key,true);
  await new Promise(r=>setTimeout(r,230));
  ov.remove();
  Tirage.dernier={type,ms:Math.round(performance.now()-t0),horloge:tv,n,passe,K:+K.toFixed(2),acc:H.mult};
 }

 window.Tirage={
  scene,range,voile,charge,
  /* vrai quand la scène du coffre couvre l'écran : le décor 3D caché derrière n'est pas dessiné */
  plein:()=>!!actif&&!actif.fini&&!actif.cache,
  init(b){B=b},
  pre,
  /* appelé par chestAnim ; ne renvoie jamais d'erreur (le butin s'affiche quoi qu'il arrive) */
  jouer(type,items,o){return jouer(type,items,o).catch(()=>{const e=document.getElementById('tir');if(e)e.remove()})},
  dernier:null
 };
})();
