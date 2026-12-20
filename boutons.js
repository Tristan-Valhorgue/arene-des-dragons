/* Boutons d'attaque « en visuel seul » (Arène des Dragons).
   Fichier à part, appelé par 4 accroches gardées dans index.html (essais/patch_boutons.py) : sans lui, le jeu garde ses boutons d'avant.
   - En combat, chaque case d'attaque ne montre que son icône (aucun mot) : recharge = icône grisée + gros chiffre,
     ultime = contour qui se remplit + petit pourcentage, liseré doré animé quand elle est prête, MUET = cadenas.
   - Rester appuyé sur une case (doigt : 350 ms sans bouger de plus de 10 px ; souris : survol ou appui maintenu)
     affiche une bulle avec le nom, le type, l'état et la description complète. Un appui long ne lance jamais l'attaque.
   - Pareil sur le portrait du dragon actif : bulle avec son élément et sa capacité.
   Aucune règle de combat ni aucune sauvegarde n'est touchée : affichage seulement.
   window.Boutons :
     bouton(u,k,a,o)   HTML d'une case (o = {on, dis, muet})
     passif(u,eln)     données de la bulle du portrait (élément <template> invisible ; eln = nom de l'élément)
     conseil(h,G)      ligne de conseil, + « Reste appuyé… » les 3 premiers combats (localStorage « arene-aide-appui ») */
(()=>{
 const LP=350,MV=10,HOV=220,CLE='arene-aide-appui';
 const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const pl=(n,m)=>n+' '+m+(n>1?'s':'');
 const TY={basic:'Attaque de base',special:'Compétence',special2:'Compétence II',ult:'Ultime'};
 const LOCK='<svg class="abmu" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.2" fill="#2a0d18" stroke="#ff6b7d" stroke-width="2"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" fill="none" stroke="#ff6b7d" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="15.3" r="1.6" fill="#ff6b7d"/></svg>';

 function jauge(u){
  if(!window.Jauge)return '';
  let t='';try{t=(Jauge.tag(u)||'').replace(/^\s*·\s*/,'')}catch(e){}
  let d='';try{const s=Jauge.src&&Jauge.src(u);if(s&&s!=='ancien'&&Jauge.SOURCES[s])d=Jauge.SOURCES[s].d}catch(e){}
  return (t?' · '+esc(t):'')+(d?`<br><small>La jauge monte surtout avec ${esc(d)}.</small>`:'');
 }
 function bulle(u,k,a,o){
  let ty=TY[k]||'',et='';
  if(k==='special'||k==='special2'){const cdu=k==='special2'?(u.cd2||0):u.cd;ty+=a.cd?' · recharge '+pl(a.cd,'tour'):'';et=cdu>0?'Disponible dans '+pl(cdu,'tour'):'Prête'}
  if(k==='ult')et=u.en>=100?'ULTIME PRÊTE':'Jauge '+Math.floor(u.en)+' %';
  if(k==='ult')et+=jauge(u);
  if(o.muet)et='MUET : bloquée'+(et?' · '+et:'');
  return `<b>${esc(a.n)}</b><i>${ty}</i>${et?`<em>${et}</em>`:''}<p>${a.d||''}</p>`;
 }
 function bouton(u,k,a,o){
  o=o||{};
  const id=u.tpl.id,ik=k==='special2'&&!(window.Att&&Att.has(id,'special2'))?'special':k,ico=window.Att&&Att.has(id,ik),cdu=k==='special2'?(u.cd2||0):u.cd,cd=(k==='special'||k==='special2')&&cdu>0,ult=k==='ult',pc=Math.max(0,Math.min(100,Math.floor(u.en||0))),rdy=ult&&pc>=100;
  let x=`<i class="abn">${esc(a.n)}</i>`;
  if(ico)x+=Att.ico(id,ik,ik==='ult'?100:0);
  if(k==='special2')x+='<small class="abp" style="top:3px;bottom:auto;right:4px;left:auto;font-size:9px;color:#ffd166">II</small>';
  if(ult&&!rdy)x+=`<u class="abf" style="height:${100-pc}%"></u><svg class="abr" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect class="abt" x="2" y="2" width="96" height="96" rx="15"/><rect x="2" y="2" width="96" height="96" rx="15" pathLength="100" stroke-dasharray="${pc} 100"/></svg><small class="abp">${pc}<sup>%</sup></small>`;
  if(cd)x+=`<em class="abc">${cdu}</em>`;
  if(o.muet)x+=LOCK;
  const cl=`ab abv ${k}${o.on?' on':''}${rdy?' rdy':''}${ico?' hi':' noi'}${cd?' cd':''}${o.muet?' mu':''}`;
  return `<button class="${cl}" data-ab="${k}" data-u="${esc(u.uid)}" aria-label="${esc(a.n)}"${o.dis?' disabled':''}>${x}<template class="abd">${bulle(u,k,a,o)}</template></button>`;
 }
 function passif(u,eln){
  const t=u.tpl,pa=t.passive||{};
  return `<template class="abw" data-u="${esc(u.uid)}"><b>${esc(t.name)} <span>niv. ${u.lvl}${eln?' · '+esc(eln):''}</span></b><i>${esc(pa.n||'')}</i><p>${pa.d||''}</p></template>`;
 }
 /* ---------- aide des 3 premiers combats ---------- */
 const vus=new WeakSet();
 const nb=()=>{try{return +localStorage.getItem(CLE)||0}catch(e){return 9}};
 const pose=n=>{try{localStorage.setItem(CLE,String(n))}catch(e){}};
 let montre=null;
 function conseil(h,G){
  if(G&&!vus.has(G)){vus.add(G);const n=nb();montre=n<3?G:null;if(n<3)pose(n+1)}
  return montre&&montre===G?h+'<span class="abaide">Reste appuyé sur une attaque pour lire son effet</span>':h;
 }
 /* ---------- bulle ---------- */
 let tip=null,cur=null,press=null,longue=0,hovT=0,hovEl=null,calme=false,mx=-1,my=-1;
 const cine=()=>document.body&&document.body.classList.contains('cine');
 const R=()=>document.documentElement.classList.contains('rot');
 function cibles(){return [...document.querySelectorAll('.act .abs .ab.abv,.act .who')]}
 function sous(x,y){for(const el of cibles()){const r=el.getBoundingClientRect();if(r.width&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)return el}return null}
 /* render() recrée les cases : retrouve la même case (même dragon, même attaque) dans la page du moment */
 function uid(el){if(el.classList.contains('who')){const t=document.querySelector('.act template.abw');return t?t.dataset.u:''}return el.dataset.u||''}
 function remap(el){
  if(!el||el.isConnected)return el;
  const u=el.classList.contains('who')?(el.__u||''):el.dataset.u;
  const n=el.classList.contains('who')?document.querySelector('.act .who'):document.querySelector('.act .abs .ab.abv[data-ab="'+el.dataset.ab+'"]');
  return n&&uid(n)===u?n:null;
 }
 function contenu(el){
  if(el.classList.contains('who')){const t=document.querySelector('.act template.abw');return t?t.innerHTML:''}
  const t=el.querySelector('template.abd');return t?t.innerHTML:'';
 }
 /* rectangle dans le repère du <body> (le jeu tourne le body de 90° sur téléphone tenu droit) */
 function local(r){
  if(!R())return {l:r.left,t:r.top,r:r.right,b:r.bottom,W:innerWidth,H:innerHeight};
  const H=innerWidth;return {l:r.top,t:H-r.right,r:r.bottom,b:H-r.left,W:innerHeight,H};
 }
 function montrer(el){
  el=remap(el);if(!el)return cacher();
  if(el.classList.contains('who'))el.__u=uid(el);
  const h=contenu(el);if(!h)return cacher();
  if(!tip){tip=document.createElement('div');tip.id='abtip';tip.setAttribute('role','tooltip')}
  if(!tip.isConnected)document.body.appendChild(tip);
  if(cur!==el||tip.dataset.h!==h){tip.innerHTML=h;tip.dataset.h=h}
  cur=el;tip.classList.add('vu');
  const q=local(el.getBoundingClientRect()),w=tip.offsetWidth,hh=tip.offsetHeight;
  let x=(q.l+q.r)/2-w/2,y=q.t-8-hh;
  x=Math.max(6,Math.min(q.W-6-w,x));if(y<6)y=Math.min(q.H-6-hh,q.b+8);
  tip.style.left=Math.round(x)+'px';tip.style.top=Math.round(Math.max(6,y))+'px';
 }
 function cacher(){cur=null;if(tip){tip.classList.remove('vu');tip.remove()}}
 /* ---------- appui (doigt, stylet, souris) ---------- */
 function fin(){
  if(!press)return;clearTimeout(press.t);
  const el=press.el;press.off.forEach(f=>f());press=null;
  if(longue){longue=Date.now();cacher()}
  else{cacher();if(el){hovEl=null;clearTimeout(hovT);calme=true}}
 }
 function down(e){
  if(e.button>0)return;
  const el=sous(e.clientX,e.clientY);if(!el)return;
  if(press)fin();
  longue=0;
  const p={el,x:e.clientX,y:e.clientY,id:e.pointerId,mouse:e.pointerType==='mouse',off:[]};
  p.t=setTimeout(()=>{if(press!==p||!p.el)return;p.el=remap(p.el);if(!p.el)return;longue=1;montrer(p.el);if(!p.el.classList.contains('who')&&nb()<3)pose(3);if(navigator.vibrate&&!p.mouse)try{navigator.vibrate(8)}catch(er){}},LP);
  const mv=ev=>{if(ev.pointerId!==p.id||press!==p)return;
   if(!longue){if(Math.hypot(ev.clientX-p.x,ev.clientY-p.y)>MV){clearTimeout(p.t);p.el=null}return}
   const n=sous(ev.clientX,ev.clientY);if(n)montrer(n);else cacher()};
  const up=ev=>{if(ev.pointerId===p.id&&press===p)fin()};
  /* écoutes sur window ET sur l'élément touché : render() peut le retirer de la page pendant l'appui */
  [window,e.target].forEach(t=>{if(!t||!t.addEventListener)return;
   t.addEventListener('pointermove',mv,true);t.addEventListener('pointerup',up,true);t.addEventListener('pointercancel',up,true);
   p.off.push(()=>{t.removeEventListener('pointermove',mv,true);t.removeEventListener('pointerup',up,true);t.removeEventListener('pointercancel',up,true)})});
  press=p;
 }
 function hover(e){
  if(e.pointerType!=='mouse')return;
  mx=e.clientX;my=e.clientY;
  if(press&&longue)return;
  let el=sous(mx,my);
  if(calme){if(el)return;calme=false}
  if(el&&cine())el=null;
  if(el===hovEl){if(el&&cur===el)montrer(el);return}
  clearTimeout(hovT);hovEl=el;
  if(!el){if(!press)cacher();return}
  if(cur)montrer(el);else hovT=setTimeout(()=>{if(hovEl===el&&el.isConnected&&!press&&!cine())montrer(el)},HOV);
 }
 document.addEventListener('pointerdown',down,true);
 document.addEventListener('pointermove',hover,true);
 /* un appui long ne lance jamais l'attaque : le clic qui suit est avalé avant le gestionnaire du jeu */
 document.addEventListener('click',e=>{
  if(longue>1&&Date.now()-longue<700){const t=e.target&&e.target.closest&&e.target.closest('.act');if(t||sous(e.clientX,e.clientY)){e.preventDefault();e.stopImmediatePropagation()}longue=0}
 },true);
 document.addEventListener('contextmenu',e=>{if(e.target&&e.target.closest&&e.target.closest('.act .abs,.act .who'))e.preventDefault()},true);
 /* bulle oubliée : fermée dès que la barre d'attaque disparaît ou qu'on quitte la page */
 setInterval(()=>{
  if(!cur)return;
  const fermer=()=>{hovEl=null;clearTimeout(hovT);cacher()};
  if(!document.querySelector('.act .abs')||cine())return fermer();
  if(press&&longue){if(!cur.isConnected)montrer(cur);return}
  if(!press&&!hovEl)return cacher();
  if(!cur.isConnected){
   /* souris immobile pendant que l'écran se redessine : on garde la bulle seulement si la même case du même dragon est encore sous la souris */
   const n=remap(cur),s=sous(mx,my);
   if(n&&s===n&&!press){hovEl=n;montrer(n)}else fermer();
  }
 },250);
 addEventListener('blur',()=>{if(!press)cacher()});

 const css=`
html.abv .act .abs{display:flex!important;flex-wrap:nowrap;gap:12px!important;justify-content:center;align-items:center;grid-template-columns:none!important}
html.abv .act .ab.abv{position:relative;flex:none;display:block!important;width:74px;height:74px;min-height:0!important;padding:3px!important;border-radius:15px!important;overflow:hidden;
 touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;transition:transform .14s ease,border-color .18s,box-shadow .18s,opacity .18s}
html.abv .act .ab.abv>.ati{position:relative;z-index:1;display:block;width:100%!important;height:100%!important;border-radius:11px!important;margin:0!important}
html.abv .act .ab.abv>.abn{position:absolute;inset:4px;z-index:0;display:flex;font-style:normal;align-items:center;justify-content:center;text-align:center;font:800 11px/1.15 Inter,sans-serif;color:#f1eaff;
 overflow:hidden;word-break:break-word;-webkit-line-clamp:3;padding:2px;pointer-events:none}
html.abv .act .ab.abv.noi>.abn{font-size:12px}
html.abv .act .ab.abv.hi>.abn{visibility:hidden}html.abv .act .ab.abv.hi:has(>.ati[style*="none"])>.abn{visibility:visible}
html.abv .act .ab.abv.cd>.abn,html.abv .act .ab.abv.mu>.abn{opacity:.35}
html.abv .act .ab.abv.special.noi{background:linear-gradient(160deg,rgba(90,169,214,.32),rgba(14,10,28,.6))!important}
html.abv .act .ab.abv.ult.noi{background:linear-gradient(160deg,rgba(199,125,255,.36),rgba(14,10,28,.6))!important}
html.abv .act .ab.abv:disabled{opacity:.5;cursor:default;pointer-events:none}
html.abv .act .ab.abv.cd{opacity:.85}
html.abv .act .ab.abv.cd>.ati img{filter:grayscale(1) brightness(.65)!important}
html.abv .act .ab.abv.mu>.ati img{filter:grayscale(1) brightness(.5)!important}
html.abv .act .ab.abv>.abc{position:absolute;inset:0;z-index:3;display:grid;place-items:center;font:900 34px/1 Inter,sans-serif;font-style:normal;color:#fff;text-shadow:0 2px 5px #000,0 0 12px rgba(0,0,0,.9);pointer-events:none}
html.abv .act .ab.abv>.abf{position:absolute;left:3px;right:3px;top:3px;z-index:2;max-height:calc(100% - 6px);background:rgba(8,5,18,.55);border-radius:11px 11px 0 0;text-decoration:none;pointer-events:none}
html.abv .act .ab.abv>.abr{position:absolute;inset:0;z-index:3;width:100%;height:100%;pointer-events:none;overflow:visible}
html.abv .act .ab.abv.ult:not(.rdy):not(.mu){border-color:rgba(255,255,255,.14)!important}
html.abv .act .ab.abv>.abr rect.abt{stroke:rgba(255,255,255,.16);filter:none}
html.abv .act .ab.abv>.abr rect{fill:none;stroke:#d7a3ff;stroke-width:6;stroke-linecap:round;vector-effect:non-scaling-stroke;filter:drop-shadow(0 0 3px rgba(199,125,255,.9))}
html.abv .act .ab.abv>.abp{position:absolute;right:4px;bottom:3px;z-index:4;font:800 12px/1 Inter,sans-serif;color:#fff;background:rgba(10,6,22,.78);border-radius:6px;padding:2px 4px;pointer-events:none}
html.abv .act .ab.abv>.abp sup{font-size:.7em;margin-left:1px;vertical-align:.25em}
html.abv .act .ab.abv>.abmu{position:absolute;left:50%;top:50%;z-index:4;width:46%;height:46%;transform:translate(-50%,-50%);filter:drop-shadow(0 2px 4px #000);pointer-events:none}
html.abv .act .ab.abv.mu{border-color:#ff6b7d!important}
html.abv .act .ab.abv.on{border-color:#ffd166!important;transform:translateY(-5px);box-shadow:0 0 0 2px #ffd166,0 0 18px rgba(255,209,102,.75),0 6px 14px rgba(0,0,0,.6)!important}
html.abv .act .ab.abv.on>.ati{box-shadow:none!important}
html.abv .act .ab.abv.on::after{content:"";position:absolute;left:50%;bottom:-1px;z-index:5;width:0;height:0;border:6px solid transparent;border-bottom-color:#ffd166;transform:translateX(-50%)}
html.abv .act .ab.abv.ult.rdy{border-color:#ffd166!important;animation:abOr 1.4s ease-in-out infinite}
@keyframes abOr{0%,100%{box-shadow:0 0 0 2px #ffd166,0 0 12px rgba(255,196,64,.7)}50%{box-shadow:0 0 0 3px #fff1a8,0 0 26px rgba(255,214,90,1),0 0 40px rgba(255,140,40,.6)}}
html.abv .act .who>span>small{display:none!important}
html.abv .act .who{cursor:help;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
html.abv .act .hint .abaide{display:block;font-size:12px;font-weight:600;color:rgba(230,222,250,.72);margin-top:1px}
html.abv:not(.short) .act{gap:6px 18px!important;padding-top:8px!important;padding-bottom:8px!important}
html.abv:not(.short) .act .hint{font-size:13px}
html.abv.short .act .abs{gap:10px!important;justify-content:flex-start}
html.abv.short .act .ab.abv{width:48px;height:48px;padding:2px!important;border-radius:10px!important}
html.abv.short .act .ab.abv>.ati{border-radius:8px!important}
html.abv.short .act .ab.abv>.abf{left:2px;right:2px;top:2px;border-radius:8px 8px 0 0}
html.abv.short .act .ab.abv>.abc{font-size:26px}
html.abv.short .act .ab.abv>.abr rect{stroke-width:7}
html.abv.short .act .ab.abv>.abp{font-size:11px;right:2px;bottom:2px;padding:1px 3px;border-radius:4px}html.abv.short .act .ab.abv>.abp sup{font-size:.82em}
html.abv.short .act .ab.abv>.abn{font-size:8.5px;inset:2px}
html.abv.short .act .ab.abv.on{transform:translateY(-3px)}
html.abv.short .act .hint .abaide{display:inline;font-size:10.5px;margin:0 0 0 8px}
html.abv.short .act .hint .abaide::before{content:"· "}
#abtip{position:fixed;left:0;top:0;z-index:2147483600;max-width:min(300px,calc(100% - 12px));box-sizing:border-box;padding:8px 11px 9px;background:rgba(14,9,28,.94);border:1px solid rgba(255,214,102,.55);border-radius:10px;
 box-shadow:0 8px 24px rgba(0,0,0,.6);color:#eee7ff;font:13px/1.38 Inter,system-ui,sans-serif;text-align:left;pointer-events:none;opacity:0;transform:translateY(4px);transition:opacity 80ms ease,transform 80ms ease}
#abtip.vu{opacity:1;transform:none}
#abtip b{display:block;font-size:14px;color:#ffd166;margin-bottom:1px}
#abtip b span{font-weight:600;color:#cbbfe6;font-size:12px}
#abtip i{display:block;font-style:normal;font-size:12px;color:#cbbfe6}
#abtip em{display:block;font-style:normal;font-weight:700;font-size:12px;color:#c9a7ff;margin-top:2px}
#abtip em small{font-weight:500;color:#b9adcf}
#abtip p{margin:5px 0 0;color:#f2edff}
html.short #abtip{font-size:12px;max-width:min(280px,calc(100% - 12px));padding:6px 9px 7px}
html.short #abtip b{font-size:13px}
`;
 const st=document.createElement('style');st.id='boutons-css';st.textContent=css;(document.head||document.documentElement).appendChild(st);
 document.documentElement.classList.add('abv');
 window.Boutons={bouton,passif,conseil,montrer,cacher};
})();
