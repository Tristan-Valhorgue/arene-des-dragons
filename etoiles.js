/* Étoiles des dragons (Arène des Dragons) : affichage des étoiles partout, et cérémonie quand un dragon gagne une étoile.
   Fichier à part, chargé par <script src="etoiles.js"> : sans lui, le jeu garde son affichage d'avant (accroches gardées par window.Etoiles).
   Aucune règle n'est ici : les étoiles sont gagnées par le jeu (coffres, éclats) ; ce fichier ne fait que les montrer.
   window.Etoiles :
     init(pont)            branché au démarrage par index.html (accès en lecture au jeu : SV, S, byId, ART…)
     rang(n,cls,nx)        HTML de la rangée de 5 étoiles (pleines / vides, couleur selon le palier) ; nx = indice de la prochaine étoile à faire briller
     mini(n)               petite rangée (choix d'équipe)
     badge(s,id)           pastille d'étoiles posée sur l'illustration d'une carte de « Mes dragons »
     eclats(id)            barre d'éclats (x / éclats demandés par l'étoile suivante), « Étoile à portée » si un achat du jour la donne
     fiche(id)             bloc de la fiche : barre d'éclats + bouton « Gagner la n-ième étoile » (même action que la boutique)
     file(id,avant,apres)  appelé par le jeu quand une étoile vient d'être gagnée : la cérémonie sera jouée dès que l'écran est calme
     ceremonie(id,avant,apres,{manuel,court})  joue la cérémonie (renvoie une promesse, résolue à « Continuer »)
     essai(id,avant,apres) rejoue la cérémonie sans rien changer à la partie (pour regarder) */
(()=>{
 const PATH='M12 1.5l3.2 6.7 7.3.9-5.4 5.1 1.4 7.3L12 17.9l-6.5 3.6 1.4-7.3L1.5 9.1l7.3-.9z';
 const STAR=c=>`<svg viewBox="0 0 24 24" class="${c}"><path d="${PATH}"/></svg>`;
 const tier=n=>n>=5?5:n>=3?3:n>=1?1:0;
 let B=null;

 /* ---------- styles ---------- */
 const CSS=`
.etr{display:inline-flex;gap:.1em;vertical-align:middle;font-size:18px;line-height:1;padding:.05em 0}
.etr svg{width:1em;height:1em;display:block;overflow:visible}
.etr path{stroke-width:1.5;stroke-linejoin:round}
.etr .off path{fill:rgba(8,5,20,.6);stroke:rgba(255,255,255,.5)}
.etr.t1 .on path{fill:url(#etg1);stroke:#6b3d0c}
.etr.t3 .on path{fill:url(#etg3);stroke:#7a4300}
.etr.t3 .on{filter:drop-shadow(0 0 .12em rgba(255,190,40,.75))}
.etr.t5 .on path{fill:url(#etg5);stroke:#5b2a7a}
.etr.t5 .on{filter:drop-shadow(0 0 .16em rgba(255,140,230,.85))}
.etr .nx path{stroke:#ffe27a;stroke-width:2}
.etr .nx{animation:etnx 1.1s ease-in-out infinite}
@keyframes etnx{50%{transform:scale(1.22);filter:drop-shadow(0 0 .25em #ffd166)}}
.etr.mi{font-size:12px;gap:1px}
.lv .etr{font-size:20px}
.fiche .lv .etr{font-size:24px;margin:0 4px}
.dcard.hasart .lv>.etr{display:none}
.etb{position:absolute;left:8px;bottom:7px;z-index:1;display:flex;align-items:center;padding:4px 8px 4px 6px;border-radius:99px;background:rgba(10,6,24,.78);box-shadow:0 2px 8px rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.14)}
.etb .etr{font-size:21px}
.etb.pret{border-color:#ffd166;box-shadow:0 0 0 2px rgba(255,209,102,.35),0 0 14px rgba(255,209,102,.55)}
.etx{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:8px 0 0;font-size:12px;color:var(--muted,#b9b2cf)}
.etx .etl{font-weight:700}
.etx .etj{position:relative;flex:1 1 70px;max-width:150px;height:8px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden;
 background-image:repeating-linear-gradient(90deg,transparent 0 calc(10% - 1px),rgba(10,6,24,.8) calc(10% - 1px) 10%)}
.etx .etj i{position:absolute;left:0;top:0;bottom:0;border-radius:99px;background:linear-gradient(90deg,#c88a2a,#ffd166)}
.etx b{color:#fff;font-size:12px}
.etx.max{color:#ffb3ec;font-weight:800}
.etx em{font-style:normal;font-weight:800;color:#1c1238;background:linear-gradient(180deg,#ffe9a0,#ffc23a);border-radius:99px;padding:3px 9px;animation:etpr 1.4s ease-in-out infinite;box-shadow:0 0 12px rgba(255,209,102,.6)}
@keyframes etpr{50%{transform:scale(1.07);box-shadow:0 0 20px rgba(255,209,102,.9)}}
.etx.pret .etj i{background:linear-gradient(90deg,#ffd166,#fff3c4);box-shadow:0 0 8px #ffd166}
.fiche .etx{font-size:13px}
.btn.etbtn{background:linear-gradient(180deg,#ffe08a,#f0a91c);color:#1c1238;border-color:#ffe9a8;font-weight:800;box-shadow:0 0 16px rgba(255,200,60,.55);animation:etpr 1.6s ease-in-out infinite;min-height:44px}
.btn.etbtn:disabled{animation:none;box-shadow:none;filter:grayscale(.5) brightness(.8)}
.etsub{font-size:12px!important}
@media (prefers-reduced-motion:reduce){.etr .nx,.etx em,.btn.etbtn{animation:none}}
/* cérémonie */
#etc{position:fixed;inset:0;z-index:9000;overflow:hidden;touch-action:manipulation;user-select:none;-webkit-user-select:none;color:#fff;font-family:Inter,system-ui,sans-serif;--e:#ffd166;cursor:pointer}
#etc *{box-sizing:border-box}
#etc .etc-fond{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 46%,rgba(34,18,66,.95),rgba(3,2,10,.985) 70%);opacity:0}
#etc .etc-cv{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}
#etc .etc-sc{position:absolute;left:0;top:0;width:var(--w);will-change:transform}
#etc .etc-st{display:flex;justify-content:center;margin-bottom:calc(var(--h)*.05)}
#etc .etc-st .etr{font-size:var(--s);gap:.14em}
#etc .etc-st .sl{position:relative;display:block}
#etc .etc-st .nw{position:absolute;left:0;top:0;opacity:0;will-change:transform,opacity}
#etc .etc-dr{position:relative;width:var(--w);height:var(--h)}
#etc .etc-dr>*{position:absolute;left:0;top:0;width:100%;height:100%;will-change:transform,opacity}
#etc .etc-ray{left:-90%;top:-60%;width:280%;height:220%;opacity:0;border-radius:50%;
 background:repeating-conic-gradient(from 0deg,color-mix(in srgb,var(--e) 70%,#fff) 0 5deg,transparent 5deg 22deg);
 -webkit-mask:radial-gradient(closest-side,#000 18%,rgba(0,0,0,.5) 45%,transparent 72%);mask:radial-gradient(closest-side,#000 18%,rgba(0,0,0,.5) 45%,transparent 72%)}
#etc .etc-halo{left:-55%;top:-35%;width:210%;height:170%;opacity:0;border-radius:50%;background:radial-gradient(closest-side,#fff 0,var(--e) 30%,color-mix(in srgb,var(--e) 40%,transparent) 55%,transparent 100%)}
#etc .etc-card{border-radius:18px;overflow:hidden;background:#120a26;box-shadow:0 0 0 3px var(--r,#b8c0cc),0 14px 40px rgba(0,0,0,.7)}
#etc .etc-card img{display:block;width:100%;height:100%;object-fit:cover}
#etc .etc-pic{display:grid;place-items:center;width:100%;height:100%;background:radial-gradient(circle,color-mix(in srgb,var(--e) 35%,#120a26),#120a26)}
#etc .etc-pic .por{width:86%;height:auto;aspect-ratio:1}
#etc .etc-noir{position:absolute;inset:0;background:#05030c;opacity:0}
#etc .etc-blanc{position:absolute;inset:0;background:#fff;opacity:0;mix-blend-mode:screen}
#etc .etc-glow,#etc .etc-sil{opacity:0}
#etc .etc-glow{left:-25%;top:-25%;width:150%;height:150%}
#etc .etc-onde{position:absolute;left:50%;top:50%;width:80px;height:80px;margin:-40px 0 0 -40px;border-radius:50%;border:6px solid #fff;box-shadow:0 0 30px var(--e),inset 0 0 30px var(--e);opacity:0;pointer-events:none}
#etc .etc-flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
#etc .etc-pan{position:absolute;opacity:0;pointer-events:none;text-align:left}
#etc .etc-pan.on{pointer-events:auto}
#etc .etc-tt{margin:0 0 4px;font:400 var(--tt) Anton,Impact,sans-serif;letter-spacing:.5px;line-height:1.05;text-shadow:0 2px 0 rgba(0,0,0,.4),0 0 18px color-mix(in srgb,var(--e) 70%,transparent)}
#etc .etc-tt b{font-weight:400;color:#ffd166}
#etc .etc-tt.t5 b{background:linear-gradient(180deg,#fff6c8,#ff9ae6 55%,#b57cff);-webkit-background-clip:text;background-clip:text;color:transparent}
#etc .etc-sub{margin:0 0 8px;color:#cfc6ea;font-size:13px}
#etc .etc-rows{display:grid;gap:5px;margin:0 0 8px}
#etc .etc-row{display:grid;grid-template-columns:92px auto 18px auto 1fr;align-items:baseline;gap:6px;padding:6px 10px;border-radius:10px;background:rgba(255,255,255,.07);opacity:0;font-variant-numeric:tabular-nums}
#etc .etc-row em{font-style:normal;color:#cfc6ea;font-weight:700;font-size:13px}
#etc .etc-row .a{color:#cfc6ea;font-size:15px}
#etc .etc-row i{font-style:normal;color:#8f86ad;text-align:center}
#etc .etc-row b{color:#7cf2a3;font-size:19px}
#etc .etc-row small{color:#7cf2a3;font-weight:800;font-size:13px}
#etc .etc-deb{margin:0 0 10px;padding:7px 10px;border-radius:10px;border:1px solid rgba(255,209,102,.45);background:rgba(255,209,102,.1);font-size:13px;opacity:0}
#etc .etc-deb b{color:#ffd166}
#etc .etc-ok{min-width:180px;min-height:46px;opacity:0;pointer-events:none;font-size:17px}
#etc .etc-ok.on{pointer-events:auto}
#etc .etc-ind{position:absolute;right:12px;bottom:8px;text-align:right;font-size:11px;color:rgba(255,255,255,.45);opacity:0;pointer-events:none}
#etc.short .etc-sub{display:none}
#etc.short .etc-row{padding:3px 9px;grid-template-columns:80px auto 16px auto 1fr}
#etc.short .etc-row b{font-size:17px}
#etc.short .etc-deb{padding:4px 8px;margin-bottom:6px;font-size:12px}
#etc.short .etc-ok{min-height:42px}
/* v331 : cérémonie sur film : l'image 3D du jeu passe au premier plan, sous le texte */
body.et3d #gl{display:block!important;visibility:visible;z-index:8999;filter:none!important}
#etc.film{opacity:0;transition:opacity .22s}
#etc.film.la{opacity:1}
#etc .etc-cache{position:absolute;inset:0;display:grid;place-items:center;background:#04030a;transition:opacity .55s;pointer-events:none}
#etc .etc-cache i{display:block;width:54px;height:54px;opacity:0;animation:etch 1.2s .45s ease-in-out infinite}
#etc .etc-cache svg{width:100%;height:100%}#etc .etc-cache path{fill:url(#etg3)}
@keyframes etch{50%{opacity:.9;transform:scale(1.12)}}
#etc .etc-ombre{position:absolute;inset:0;opacity:0;pointer-events:none;background:linear-gradient(90deg,rgba(5,3,14,0) 42%,rgba(5,3,14,.62) 64%,rgba(5,3,14,.86))}
#etc .etc-ombre.bas{background:linear-gradient(180deg,rgba(5,3,14,0) 42%,rgba(5,3,14,.8) 62%,rgba(5,3,14,.94))}
#etc.film .etc-row{background:rgba(255,255,255,.1)}
`;
 const DEFS='<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'+
  '<linearGradient id="etg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9b0"/><stop offset="1" stop-color="#d9922e"/></linearGradient>'+
  '<linearGradient id="etg3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c4"/><stop offset=".5" stop-color="#ffd23a"/><stop offset="1" stop-color="#ff9a00"/></linearGradient>'+
  '<linearGradient id="etg5" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#ff9ae6"/><stop offset="1" stop-color="#9d6bff"/></linearGradient>'+
  '</defs></svg>';
 function styles(){
  if(document.getElementById('etoiles-css'))return;
  const st=document.createElement('style');st.id='etoiles-css';st.textContent=CSS;document.head.appendChild(st);
  const d=document.createElement('div');d.id='etoiles-defs';d.innerHTML=DEFS;(document.body||document.documentElement).appendChild(d);
 }
 if(document.body)styles();else document.addEventListener('DOMContentLoaded',styles);

 /* ---------- affichage ---------- */
 function rang(n,cls='',nx=-1){
  n=Math.max(0,Math.min(5,n|0));let h='';
  for(let i=0;i<5;i++)h+=STAR(i<n?'on':i===nx?'off nx':'off');
  const t=`${n} étoile${n>1?'s':''} sur 5`;
  return `<span class="etr t${tier(n)}${cls?' '+cls:''}" role="img" aria-label="${t}" title="${t}">${h}</span>`;
 }
 const mini=n=>rang(n,'mi');
 /* achat du jour qui donne des éclats de ce dragon (mêmes actions et mêmes prix que la boutique) */
 function achat(id){
  if(!B)return null;const SV=B.SV,c=B.byId(id),o=SV.owned[id];if(!c||!o||o.s>=5)return null;
  try{
   if(Economie.premium(id))return null;
   return B.devisEclats('sh',id)||B.devisEclats('sh2',id)||B.devisEclats('qbuy',id);
  }catch(e){}
  return null;
 }
 /* éclats demandés par l'étoile suivante de ce dragon : de plus en plus cher (la table est dans le jeu : STC) */
 const need=id=>(B&&B.shNeed?B.shNeed(id):10);
 /* vrai si un achat possible tout de suite donne une étoile */
 function pret(id){const a=achat(id);return !!(a&&(B.SV.sh[id]||0)+a.n>=need(id)&&a.a>=a.prix)}
 function badge(s,id){
  const p=id&&pret(id);
  return `<span class="etb${p?' pret':''}">${rang(s,'',p?s:-1)}</span>`;
 }
 function eclats(id){
  if(!B)return '';const o=B.SV.owned[id];if(!o)return '';
  if(o.s>=5)return '<div class="etx max">★ Étoiles au maximum</div>';
  const n=B.SV.sh[id]||0,p=pret(id);
  return `<div class="etx${p?' pret':''}"><span class="etl">Éclats</span><span class="etj"><i style="width:${Math.min(100,Math.round(n/need(id)*100))}%"></i></span><b>${n}/${need(id)}</b>${p?'<em>★ Étoile à portée</em>':''}</div>`;
 }
 function fiche(id){
  if(!B)return '';const o=B.SV.owned[id];if(!o)return '';
  let h=eclats(id);if(o.s>=5)return h;
  if(pret(id)){prepare(o.s+1);avance(id,o.s+1)}
  if(id==='astrae'||id==='nihil'){
    const locked=window.Debloc&&!Debloc.ok('tri');
    return h+`<p class="sub etsub">Termine les cinq paliers de son épreuve pour atteindre 5★. Les éclats de chaque palier sont uniques.</p><button class="btn big etbtn" data-x="arenaTrial:${id}"${locked?' disabled':''}>${locked?'Compte 25 · Histoire ch. 3 requis':'Rejoindre son épreuve'}</button>`;
  }
  const a=achat(id),n=B.SV.sh[id]||0;
  if(a){
   const ok=a.a>=a.prix;
   if(n+a.n>=need(id))h+=`<button class="btn big etbtn" data-x="${a.x}"${ok?'':' disabled'}>★ Gagner la ${o.s+1}<sup>e</sup> étoile · ${a.prix} ${a.mon}</button>${ok?'':`<p class="sub etsub">Il te manque ${a.prix-a.a} ${a.mon}.</p>`}`;
   else h+=`<p class="sub etsub">En vente aujourd’hui : +${a.n} éclat${a.n>1?'s':''} pour ${a.prix} ${a.mon} (boutique).</p>`;
  }else if(Economie.premium(id)||B.byId(id).x)h+=`<p class="sub etsub">${id==='solarion'?'Couronne de Céleste · palier IV ou plus':id==='noxar'?'Trône d’Érèbe · palier IV ou plus':Economie.premium(id)?'Éclats dans les coffres et les événements.':'Consulte tes éclats disponibles dans la boutique.'}</p>`;
   else h+=`<p class="sub etsub">La ${o.s+1}<sup>e</sup> étoile demande ${need(id)} éclats. Un doublon trouvé dans un coffre en donne ${B.DOUB||10}.</p>`;
  return h;
 }

 /* ---------- file d'attente : la cérémonie attend que l'écran soit calme ---------- */
 /* v361 : la file est dans la partie (SV.etq = [{id,avant,apres,c}], c : panneau court). Une étoile gagnée puis page fermée, ou gagnée en plein combat, sera montrée plus tard. */
 let occupe=null,veille=0,calme=0,repos=0;
 const bonne=e=>{const o=e&&B.byId(e.id)&&B.SV.owned[e.id];return !!o&&e.apres>e.avant&&e.avant>=0&&e.apres<=5&&o.s>=e.apres};
 const attente=()=>{const S=B&&B.SV,q=S&&S.etq;if(!q)return[];const l=Array.isArray(q)?q.filter(bonne):[];if(l.length)return l.length===q.length?q:(S.etq=l);delete S.etq;return[]};
 function retire(sv,e,tout){const q=sv.etq;if(!Array.isArray(q))return;if(tout)q.length=0;else{const i=q.indexOf(e);if(i>=0)q.splice(i,1)}if(!q.length)delete sv.etq;if(B.SV===sv&&B.save&&!(window.Compte&&Compte.distant&&Compte.distant()))B.save()}   /* une partie plus récente attend d'être reprise : ne rien écrire par-dessus */
 const lit=e=>{if(!e.c&&!pro(e)){prepare(e.apres);avance(e.id,e.apres)}};
 function file(id,avant,apres,neuf){
  try{if(!B||apres<=avant)return;const S=B.SV,q=Array.isArray(S.etq)?S.etq:(S.etq=[]),x=q.find(e=>e.id===id&&e!==occupe);
   if(x){x.avant=Math.min(x.avant,avant);x.apres=Math.max(x.apres,apres)}else q.push(neuf?{id,avant,apres,c:1}:{id,avant,apres});
   if(q[0].id===id)lit(q[0]);if(!veille)veille=setInterval(tic,200)}catch(e){}
 }
 /* étoiles restées en attente d'une visite précédente (ou d'un autre appareil) : reprises une fois l'écran calme */
 const reprend=()=>{try{if(veille||!B||!attente().length)return;repos=2500;calme=0;lit(B.SV.etq[0]);veille=setInterval(tic,200)}catch(e){}};
 /* le film arrive pendant que l'écran se calme */
 const avance=(id,n)=>{try{if(window.SonMoment)SonMoment.prepare(...(filmOk({})?['etoile',{n,c:B.byId(id),film:1}]:[matchMedia('(prefers-reduced-motion: reduce)').matches?'etoile-courte':'etoile',{n,c:B.byId(id)}]))}catch(e){}};
 const prepare=n=>{try{if(B.V&&window.FilmMoment&&n>0&&n<6)FilmMoment.charge('etoile-'+n)}catch(e){}};
 /* vrai hors de tout combat, bataille du Raid en groupe comprise */
 const libre=()=>!!B.S&&B.S.screen!=='draft'&&!(window.Guilde&&Guilde.pris&&Guilde.pris());
 /* v361 : combat gagné seul, récompenses à l'écran (jamais à plusieurs, en Arène ni pendant la fin de l'Histoire) */
 const gagne=()=>{const g=B.G;return !!(g&&g.over&&g.rew&&!g.rew.lost&&document.querySelector('.endbox,.bt-fin')&&!g.gcoop&&!g.serment&&!B.S.pvp&&!['pvp','duel','rank'].includes(g.mode)&&!['raid','gcamp','h2','arena5','prologue'].includes(g.kind))};
 const hors=()=>libre()&&(B.S.screen!=='battle'||gagne());
 const AUTRES='.fsov,#dem,#archipel.flying,.cutin,#fmo,#dd-ov,.niv-ov,.dbov,.cpov,.cniv,.caaa-ov,.hs:not(.sort),#serment-final,#abyss-opening,#ad-boot:not(.out),#onb-timecard,#onb-daily-modal,#onb-tut,#mix-clans,.qg-modal-bg,#veille.on,#veille.prise,dialog[open]';
 /* Braséro a deux films à lui : son éveil (première étoile) et ses cinq étoiles, une seule fois chacun */
 const pro=e=>{const k=e.id==='brasero'?(e.apres>=5?'cinq':e.avant===0?'brasero':''):'';return k&&window.FilmMoment&&FilmMoment.possible()&&!FilmMoment.vu(k)?k:''};
 const prologue=e=>{const k=pro(e);return k?FilmMoment.premiere(k,{garde:hors}).catch(()=>{}):Promise.resolve()};
 function tic(){
  if(occupe)return;const L=attente();if(!L.length){clearInterval(veille);veille=0;return}
  const S=B.S,DD=window.DeblocDragon,FH=window.FilmHistoire,ok=S&&hors()&&!document.hidden&&!(S.screen==='open'&&S.open&&!S.open.done)&&!document.querySelector(AUTRES)&&!(DD&&(DD.occupe&&DD.occupe()||DD.hasPending&&DD.hasPending()))&&!(FH&&FH.plein&&FH.plein())&&!(window.Histoire&&Histoire.actif&&Histoire.actif());
  if(!ok){calme=0;return}
  const now=performance.now();if(!calme){calme=now;return}
  if(now-calme<Math.max(repos,S.screen==='battle'?1600:S.screen==='open'?1300:120))return;
  const e=L[0],sv=B.SV,g=B.G;calme=repos=0;occupe=e;
  /* Braséro : son film à lui remplace la cérémonie filmée, le panneau des gains suit */
  prologue(e).then(vu=>hors()&&B.SV===sv?ceremonie(e.id,e.avant,e.apres,{court:vu===true||!!e.c,reste:L.length}):'non').catch(()=>'').then(r=>{
   occupe=null;if(r!=='non')retire(sv,e,r==='tout');const n=attente()[0];if(n)lit(n);
   if(B.S.screen!=='battle'||B.G!==g)try{B.render()}catch(x){}});
 }

 /* ---------- outils ---------- */
 const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x;
 const seg=(t,a,b)=>cl((t-a)/(b-a));
 const eOut=p=>1-Math.pow(1-p,3),eIn=p=>p*p*p,eIO=p=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;
 const eBack=p=>{const c1=1.9,c3=c1+1;return 1+c3*Math.pow(p-1,3)+c1*Math.pow(p-1,2)};
 const lerp=(a,b,p)=>a+(b-a)*p;
 function hexRgb(h){h=h.replace('#','');if(h.length===3)h=h.split('').map(x=>x+x).join('');const v=parseInt(h,16);return[v>>16&255,v>>8&255,v&255]}
 function alea(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

 /* silhouette blanche du dragon : rendu 3D du modèle du jeu (une seule image, fond transparent), sinon null */
 function sil3D(id,W,H){
  if(!B||!B.V||!B.T3||!window.THREE||!B.buildModel)return null;
  const T=window.THREE,c=B.byId(id),r=B.T3.renderer;let m=null,sc=null,rt=null,mat=null;
  const cc=new T.Color(),ca=r.getClearAlpha(),prev=r.getRenderTarget();r.getClearColor(cc);
  try{
   m=B.buildModel(c.look,0,1);if(m.base)m.base.visible=false;if(m.blob)m.blob.visible=false;
   m.outer.rotation.y=-.7;if(m.wingR&&m.wingL){m.wingR.rotation.set(-.3,-.55,1.0);m.wingL.rotation.set(-.3,.55,-1.0)}(m.wh||[]).forEach(h=>h.rotation.z=-.8);
   /* halos, lueurs et plans transparents deviendraient des rectangles blancs : on ne garde que le corps opaque */
   m.outer.traverse(o=>{const mt=o.material,tr=Array.isArray(mt)?mt.some(x=>x&&(x.transparent||x.opacity<1)):mt&&(mt.transparent||mt.opacity<1);if(o.isPoints||o.isSprite||o.isLine||((o.isMesh||o.isSkinnedMesh)&&tr))o.visible=false});
   sc=new T.Scene();sc.add(m.outer);mat=new T.MeshBasicMaterial({color:0xffffff});sc.overrideMaterial=mat;
   m.outer.updateMatrixWorld(true);
   const box=new T.Box3(),bb=new T.Box3();
   m.outer.traverseVisible(o=>{if((o.isMesh||o.isSkinnedMesh)&&o.geometry){if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();bb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);box.union(bb)}});
   if(box.isEmpty())return null;
   const cx=(box.min.x+box.max.x)/2,cy=(box.min.y+box.max.y)/2;let hw=(box.max.x-box.min.x)/2*1.15,hh=(box.max.y-box.min.y)/2*1.15;
   if(hw/hh>W/H)hh=hw*H/W;else hw=hh*W/H;
   const cam=new T.OrthographicCamera(-hw,hw,hh,-hh,.1,400);
   cam.left=-hw;cam.right=hw;cam.top=hh;cam.bottom=-hh;cam.position.set(cx,cy,box.max.z+30);cam.lookAt(cx,cy,box.min.z);cam.updateProjectionMatrix();
   rt=new T.WebGLRenderTarget(W,H);r.setRenderTarget(rt);r.setClearColor(0x000000,0);r.clear(true,true,true);r.render(sc,cam);
   const buf=new Uint8Array(W*H*4);r.readRenderTargetPixels(rt,0,0,W,H,buf);
   const c0=document.createElement('canvas');c0.width=W;c0.height=H;const x0=c0.getContext('2d'),im=x0.createImageData(W,H);let n=0,x1=W,y1=H,x2=-1,y2=-1;
   for(let y=0;y<H;y++){const s=(H-1-y)*W*4,d=y*W*4;for(let i=0;i<W*4;i+=4){const a=buf[s+i+3];im.data[d+i]=im.data[d+i+1]=im.data[d+i+2]=255;im.data[d+i+3]=a;if(a>24){n++;const px=i>>2;if(px<x1)x1=px;if(px>x2)x2=px;if(y<y1)y1=y;if(y>y2)y2=y}}}
   if(n<W*H*.01)return null;
   x0.putImageData(im,0,0);
   /* recadrage sur la forme réelle (le cadre 3D contient du vide) : la silhouette remplit la carte, posée en bas */
   const bw=x2-x1+1,bh=y2-y1+1,k=Math.min(W*.94/bw,H*.9/bh),dw=bw*k,dh=bh*k;
   const cv=document.createElement('canvas');cv.width=W;cv.height=H;cv.getContext('2d').drawImage(c0,x1,y1,bw,bh,(W-dw)/2,H*.95-dh,dw,dh);
   return cv;
  }catch(e){return null}
  finally{
   try{r.setRenderTarget(prev);r.setClearColor(cc,ca)}catch(e){}
   try{if(rt)rt.dispose();if(mat)mat.dispose();if(sc&&m)sc.remove(m.outer);if(m&&B.clr)B.clr(m.outer)}catch(e){}
  }
 }
 /* repli : une forme de lumière douce (ovale) quand il n'y a pas de rendu 3D */
 function silOvale(W,H){
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');
  const g=x.createRadialGradient(W/2,H*.52,0,W/2,H*.52,W*.48);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.6,'rgba(255,255,255,.95)');g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g;x.save();x.translate(W/2,H*.52);x.scale(1,H/W*.92);x.translate(-W/2,-H*.52);x.beginPath();x.arc(W/2,H*.52,W*.48,0,Math.PI*2);x.fill();x.restore();return cv;
 }
 function lueur(sil,col,W,H){
  const cv=document.createElement('canvas');cv.width=Math.round(W*1.5);cv.height=Math.round(H*1.5);const x=cv.getContext('2d');
  const b=Math.max(6,Math.round(W*.05));
  try{x.filter=`blur(${b}px)`}catch(e){}
  x.drawImage(sil,W*.25,H*.25,W,H);x.drawImage(sil,W*.25,H*.25,W,H);
  try{x.filter='none'}catch(e){}
  x.globalCompositeOperation='source-in';x.fillStyle=col;x.fillRect(0,0,cv.width,cv.height);
  if(!('filter' in x)){/* navigateur sans filtre de canevas : lueur plus simple */}
  return cv;
 }

 /* ---------- la cérémonie ---------- */
 // moments clés (secondes)
 const M2={elan:2.35,cri:3.2,flash:3.6,pan:4.7,titre:4.95,ligne:5.25,pas:.3,ok:6.3};   /* v331 : sur le film, en secondes du film */
 const M={vient:0,conv:.55,blanc:.8,blancF:1.7,pulse:1.7,pulseF:3.25,flash:3.6,chute:4.3,coup:4.58,pan:4.9,titre:5.25,ligne:5.6,pas:.3,ok:6.7};
 let C=null;
 function ceremonie(id,avant,apres,opt={}){
  return new Promise(res=>{
   let fin=false;
   const fermer=r=>{if(fin)return;fin=true;try{C&&C.stop()}catch(e){}C=null;res(r)};
   apres=Math.max(1,Math.min(5,apres|0));avant=Math.max(0,Math.min(apres-1,avant|0));
   const fixe=()=>{try{if(B.ART&&B.ART[id])charge(B.ARTD+id+'.webp',1800).then(go);else go(false)}catch(e){go(false)}};
   const go=img=>{if(opt.reste&&!hors())return fermer('non');try{lance(id,avant,apres,Object.assign({},opt,{img}),fermer)}catch(e){try{console.warn('Etoiles : cérémonie abandonnée',e)}catch(x){}const d=document.getElementById('etc');if(d)d.remove();fermer()}};
   /* v331 : le film « Ascension » avec le dragon posé dessus ; sinon la cérémonie d'avant */
   if(!filmOk(opt))return fixe();
   try{lanceFilm(id,avant,apres,opt,fermer).then(ok=>{if(!ok&&!fin)fixe()},()=>{if(!fin)fixe()})}catch(e){console.warn('Etoiles : film',e);const d=document.getElementById('etc');if(d)d.remove();fixe()}
  });
 }
 /* l'illustration est chargée avant de commencer (2 nouveaux essais si le serveur ne répond pas) */
 function charge(src,ms){
  return new Promise(r=>{let fini=0,n=0;const im=new Image(),fin=v=>{if(!fini){fini=1;r(v?im.src:false)}};
   im.onload=()=>fin(true);im.onerror=()=>{if(n++<2)setTimeout(()=>{im.src=src+'?r='+n},300);else fin(false)};im.src=src;
   setTimeout(()=>fin(n<3),ms)});  // lente mais pas en erreur : on garde l'illustration, elle s'affichera en arrivant
 }
 /* statistiques avant / après (mêmes calculs que la fiche : on remet un instant l'ancien nombre d'étoiles) */
 function infos(id,avant,apres){
  const c=B.byId(id),SV=B.SV;
  const o=SV.owned[id]||{l:1,s:apres},mes=()=>{const st=o.s,m=B.statMul(c,o.l,st),gb=B.gearB?B.gearB(id):{hp:0,atk:0};return{pv:Math.round(c.hp*m*(1+(gb.hp||0)/100)),atq:Math.round(c.atk*m*(1+(gb.atk||0)/100)),pui:B.pOwn(id)}};
  let A,Z;const s0=o.s;try{o.s=avant;A=mes();o.s=apres;Z=mes()}finally{o.s=s0}
  const rows=[['PV',A.pv,Z.pv],['Attaque',A.atq,Z.atq],['Puissance',A.pui,Z.pui]];
  let deb='';
  try{const n=(B.TRI||[]).reduce((a,T)=>a+T.m.filter(x=>(x.cp===c.el && (['feu','eau','nature'].includes(x.cp)?x.st:5)===apres)).length,0);if(n)deb=`Débloque : tu remplis la condition d’étoiles de <b>${n} mission${n>1?'s':''} à ${apres}★</b> des Épreuves légendaires.`}catch(e){}
  if(apres>=5)deb=(deb?deb+'<br>':'')+'<b>Étoiles au maximum.</b> Les prochains doublons donneront des gemmes.';
  return{rows,deb};
 }
 const panneau=(c,apres,{rows,deb},n)=>`<div class="etc-pan"><h2 class="etc-tt t${tier(apres)}">${c.name} ${apres>=5?'atteint':'passe à'} <span style="white-space:nowrap"><b>${apres} étoile${apres>1?'s':''}</b> !</span></h2>
   <p class="etc-sub">Ses PV et son attaque augmentent.</p>
   <div class="etc-rows">${rows.map(r=>`<div class="etc-row"><em>${r[0]}</em><span class="a">${r[1]}</span><i>→</i><b>${r[1]}</b><small>+${r[2]-r[1]}</small></div>`).join('')}</div>
   ${deb?`<p class="etc-deb">${deb}</p>`:''}
   <button class="btn big etc-ok">Continuer</button>${n>1?`<button class="btn ghost etc-tout">Tout passer (${n})</button>`:''}</div>`;
 /* ---------- v331 : la cérémonie sur le film « Ascension » ----------
    Les cinq films montrent un socle vide qui s'allume, puis les étoiles. Le vrai dragon du joueur (modèle 3D du jeu) est posé dessus,
    éclairé par la couleur du film ; il prend son élan et rugit au moment de l'éclair (3,6 s, comme dans les films).
    Une scène à part, dessinée par le moteur du jeu : rien de la scène en cours n'est touché. Film impossible : la cérémonie d'avant (lance). */
 /* [couleur du cercle, lumière du ciel, centre du cercle (0 = haut de l'image), hauteur de la caméra (degrés)] */
 const FILMS=[null,['#ff8f45','#8f97d6',.785,9.4],['#4aa8ff','#5fb2c4',.8,11],['#b45cff','#8a78dc',.765,7],['#ffab2e','#b8ab78',.84,7.6],['#cfeeff','#6fa6d8',.85,6.8]];
 let plein=false,filmKO=-1e9;   /* film pas venu : pas de nouvel essai pendant 20 secondes */
 const filmOk=opt=>performance.now()-filmKO>2e4&&!opt.court&&!opt.manuel&&!!(window.FilmMoment&&FilmMoment.possible()&&window.THREE&&B.V&&B.T3&&B.idle&&B.twRun)&&!perdu();
 const perdu=()=>{try{return B.T3.renderer.getContext().isContextLost()}catch(e){return true}};
 /* rend true si le film a pris la main (fermer sera appelé), false s'il n'est pas venu */
 function lanceFilm(id,avant,apres,opt,fermer){
  const T=window.THREE,T3=B.T3,r=T3.renderer,c=B.byId(id),F=FILMS[apres],nom='etoile-'+apres,col=(B.ELS[c.el]||{c:'#ffd166'}).c,I=infos(id,avant,apres);
  const old=document.getElementById('etc');if(old)old.remove();
  const d=document.createElement('div');d.id='etc';d.className='film';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label',`${c.name} gagne une étoile`);d.style.setProperty('--e',col);
  d.innerHTML=`<div class="etc-ombre"></div><canvas class="etc-cv"></canvas>${panneau(c,apres,I,opt.reste)}<div class="etc-ind">Touche l’écran pour passer</div><div class="etc-cache"><i>${STAR('on')}</i></div>`;
  document.body.appendChild(d);void d.offsetWidth;d.classList.add('la');
  const q=s=>d.querySelector(s),pan=q('.etc-pan'),tt=q('.etc-tt'),rws=[...d.querySelectorAll('.etc-row')],debE=q('.etc-deb'),ok=q('.etc-ok'),ind=q('.etc-ind'),cache=q('.etc-cache'),ombre=q('.etc-ombre'),cv=q('.etc-cv'),ctx=cv.getContext('2d');
  const v=FilmMoment.video(nom),bande=v.bande=window.SonMoment&&SonMoment.scene('etoile',{n:apres,c,film:1}),muet=()=>!son&&v.muted&&!(bande&&bande.tient());let sc=null,cam=null,m=null,u=null,quad=null,tex=null,sol=null,key=null,rim=null,hemi=null,anneau=null,avantL=null,L={},raf=0,stop=false,parti=false,son=false,rendu=null,renonce=null;
  const lache=()=>{
   cancelAnimationFrame(raf);removeEventListener('keydown',clav,true);removeEventListener('resize',place);document.removeEventListener('visibilitychange',vis);
   v.fin();if(bande)bande.fin(300);if(son){son=false;FilmMoment.musique(-1)}plein=false;document.body.classList.remove('et3d');
   try{if(tex)tex.dispose();if(quad){quad.geometry.dispose();quad.material.dispose()}if(sol){sol.geometry.dispose();sol.material.dispose()}if(key&&key.shadow&&key.shadow.map){key.shadow.map.dispose();key.shadow.map=null}
    if(m){sc.remove(m.outer);if(B.clr)B.clr(m.outer)}}catch(e){}
   try{if(rendu&&rendu[2]===innerWidth&&rendu[3]===innerHeight)r.setSize(rendu[0],rendu[1],false)}catch(e){}
  };

  /* la scène : mêmes lumières (en nombre et en genre) que celle du jeu, pour que les programmes déjà fabriqués resservent */
  function scene(){
   sc=new T.Scene();sc.environment=T3.scene.environment;const f=T3.scene.fog;if(f)sc.fog=f.isFogExp2?new T.FogExp2(0x000000,0):new T.Fog(0x000000,9e3,1e4);
   const pts=[];
   T3.scene.traverseVisible(o=>{
    let l=null;
    if(o.isHemisphereLight){l=new T.HemisphereLight(0xffffff,0xffffff,0);if(!hemi)hemi=l}
    else if(o.isDirectionalLight){l=new T.DirectionalLight(0xffffff,0);if(!key){key=l;l.castShadow=o.castShadow}else if(!rim)rim=l;sc.add(l.target)}
    else if(o.isPointLight){l=new T.PointLight(0xffffff,0,60,o.decay);pts.push(l)}
    else if(o.isAmbientLight)l=new T.AmbientLight(0xffffff,0);
    else if(o.isSpotLight)l=new T.SpotLight(0xffffff,0);
    if(l)sc.add(l)});
   [anneau,avantL]=pts;
   m=B.buildModel(c.look,0,1.15);if(m.base)m.base.visible=false;m.home=new T.Vector3();m.ry=-.42;m.outer.position.set(0,0,0);m.outer.rotation.y=m.ry;sc.add(m.outer);
   u={m,team:0,dead:false,tpl:c,eff:[],sh:0,en:0};
   const k=(B.cadre&&B.cadre(id))||[4.4,7.4],hv=Math.max(k[0]/.5,k[1]/(.58*16/9)),fov=24,R=hv/2/Math.tan(fov*Math.PI/360),p=F[3]*Math.PI/180;
   L.k=k;L.hv=hv;
   cam=new T.PerspectiveCamera(fov,16/9,.1,400);cam.position.set(0,R*Math.sin(p),R*Math.cos(p));cam.lookAt(0,0,0);cam.updateMatrixWorld();cam.updateProjectionMatrix();L.P0=cam.projectionMatrix.clone();
   const S=hv/8.5;
   if(key){key.position.set(-5*S,11*S,8*S);key.target.position.set(0,k[0]*.4,0);const sh=key.shadow,b=Math.max(k[0],k[1])*.8;Object.assign(sh.camera,{left:-b,right:b,top:b,bottom:-b,near:.5,far:40*S});sh.camera.updateProjectionMatrix();sh.mapSize.set(1024,1024);const s0=T3.dl&&T3.dl.shadow;sh.bias=s0?s0.bias:-.0006;sh.normalBias=s0?s0.normalBias:.03}
   if(rim){rim.position.set(3*S,6*S,-10*S);rim.target.position.set(0,k[0]*.5,0)}
   if(anneau){anneau.position.set(0,.5*S,3.4*S);anneau.color.set(F[0])}
   if(avantL){avantL.position.set(0,.6*S,-3.2*S);avantL.color.set(F[0])}
   if(hemi){hemi.color.set(F[1]).lerp(new T.Color('#ffffff'),.45);hemi.groundColor.set(F[0])}
   if(key)key.color.set(F[1]).lerp(new T.Color('#fff4e2'),.5);if(rim)rim.color.set(F[0]).lerp(new T.Color('#ffffff'),.35);
   /* ombre du dragon sur la pierre du film */
   sol=new T.Mesh(new T.PlaneGeometry(k[1]*2.4,k[1]*2.4),new T.ShadowMaterial({opacity:.4}));sol.rotation.x=-Math.PI/2;sol.position.y=.012;sol.receiveShadow=true;sc.add(sol);
   /* l'image du film, derrière tout, sans retouche de couleur */
   tex=new T.VideoTexture(v,T.UVMapping,T.ClampToEdgeWrapping,T.ClampToEdgeWrapping,T.LinearFilter,T.LinearFilter,T.RGBAFormat);tex.generateMipmaps=false;
   quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{t:{value:tex},z:{value:new T.Vector4(1,1,0,0)},n:{value:0}},toneMapped:false,fog:false,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'uniform sampler2D t;uniform vec4 z;uniform float n;varying vec2 p;void main(){vec2 u=(p-z.zw)/z.xy*.5+.5;vec2 o=max(-u,u-1.);vec3 c=texture2D(t,clamp(u,.002,.998)).rgb*(1.-smoothstep(-.07,.004,o.x))*(1.-smoothstep(-.01,.05,o.y));gl_FragColor=vec4(c*n,1.);}'}));
   quad.frustumCulled=false;quad.renderOrder=-1e6;sc.add(quad);
  }
  function place(){
   const W=d.clientWidth||innerWidth,H=d.clientHeight||innerHeight,land=W>H*1.15;d.classList.toggle('short',H<=480);
   d.style.setProperty('--tt',Math.round(Math.max(22,Math.min(40,(land?W*.036:W*.07))))+'px');
   L.W=W;L.H=H;L.land=land;const pw=land?Math.min(390,W*.42):Math.min(420,W-32);
   pan.style.width=pw+'px';pan.style.textAlign=land?'left':'center';
   if(land){pan.style.left=(W-pw-Math.max(16,W*.035))+'px';pan.style.top='50%';pan.style.bottom='auto';pan.style.transform='translateY(-50%)'}else{pan.style.left=(W-pw)/2+'px';pan.style.top='auto';pan.style.bottom='18px';pan.style.transform='none'}
   ombre.classList.toggle('bas',!land);L.pw=pw;
   const dpr=Math.min(devicePixelRatio||1,1.5);cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);L.dpr=dpr;
   if(parti)try{r.setSize(W,H,false)}catch(e){}
  }
  /* cadrage : le film remplit l'écran (les étoiles du haut restent entières), puis il se rapproche et se décale pour laisser la place au panneau */
  function cadre(t){
   const {W,H,land}=L,pp=eIO(seg(t,M2.pan-.25,M2.pan+.75)),z=1+.02*seg(t,0,M2.flash)+.03*eOut(seg(t,M2.flash,M2.flash+.5))+(land?.02:0)*pp;
   /* écran très large : le film garde sa hauteur (étoiles et socle entiers), ses côtés se fondent dans le noir */
   const fw=(land?Math.max(Math.min(W,H*1.92),H*16/9):W*1.42)*z,fh=fw*9/16,fx=(W-fw)/2-(land?Math.min(L.pw*.42,W*.17)*pp:0),fy=land?-(fh-H)*.22:Math.max(0,H*.1);
   const a=fw/W,b=(2*fx+fw)/W-1,e=fh/H,g=1-(2*fy+fh)/H;
   quad.material.uniforms.z.value.set(a,e,b,g);
   const P=cam.projectionMatrix.copy(L.P0).elements,dy=e*(1-2*F[2])+g;     /* même recadrage pour la caméra, et le pied du dragon au centre du cercle */
   for(let i=0;i<4;i++){P[i*4]=a*P[i*4]+b*P[i*4+3];P[i*4+1]=e*P[i*4+1]+dy*P[i*4+3]}
   cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
   L.cx=((a*0+b)+1)/2*W;L.cy=(1-(dy+e*L.k[0]/L.hv))/2*H;
  }
  const R=alea(id.length*131+apres*17),etin=[],pluie=[];
  for(let i=0;i<56;i++)etin.push({a:R()*Math.PI*2,v:.25+R()*.75,s:1.4+R()*2.6,ph:R()*6,g:.35+R()*.4,du:1.2+R()*1.4,bl:R()<.5});
  for(let i=0;i<34;i++)pluie.push({x:R(),t0:M2.flash+.1+R()*2.4,v:.16+R()*.2,s:1+R()*2,ph:R()*6,dx:(R()-.5)*.08});
  function etoile4(x,y,s,a){ctx.globalAlpha=a;ctx.beginPath();ctx.moveTo(x,y-s*2.2);ctx.quadraticCurveTo(x,y,x+s*2.2,y);ctx.quadraticCurveTo(x,y,x,y+s*2.2);ctx.quadraticCurveTo(x,y,x-s*2.2,y);ctx.quadraticCurveTo(x,y,x,y-s*2.2);ctx.fill()}
  function etincelles(t){
   if(t<M2.flash&&!L.sale)return;const {W,H,dpr}=L;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);L.sale=0;if(t<M2.flash||t>M2.flash+5.6)return;L.sale=1;
   ctx.globalCompositeOperation='lighter';const dg=Math.hypot(W,H)/2;
   for(const p of etin){const s=t-M2.flash;if(s>p.du)continue;const k=s/p.du,vv=dg*p.v*eOut(Math.min(1,s/.9));ctx.fillStyle=p.bl?'#fff':col;etoile4(L.cx+Math.cos(p.a)*vv*.9,L.cy+Math.sin(p.a)*vv*.75+H*p.g*s*s*.35,p.s*(1-k*.5),Math.max(0,(1-k)*(.6+.4*Math.sin(s*14+p.ph))))}
   for(const p of pluie){const s=t-p.t0;if(s<0||s>3)continue;ctx.fillStyle=p.s>2.2?col:'#fff';etoile4((p.x+p.dx*s)*W,-10+s*H*p.v*1.1,p.s,Math.min(1,s*3)*Math.max(0,1-s/3)*(.5+.4*Math.sin(s*9+p.ph)))}
   ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }
  /* lumières et corps à l'instant t du film */
  function vit(t,now,dt){
   const A=.25+.75*eIO(seg(t,.6,2.6)),fl=t>=M2.flash-.12?(1-seg(t,M2.flash+.05,M2.flash+1.3))*seg(t,M2.flash-.12,M2.flash+.02):0,seul=sc.environment?1:1.7;
   if(hemi)hemi.intensity=(.34+.22*A+.5*fl)*seul;if(key)key.intensity=(.62+.25*A)*seul;if(rim)rim.intensity=.7+.75*A+2*fl;
   const vac=1+.07*Math.sin(now*9)+.05*Math.sin(now*23);if(anneau)anneau.intensity=(1.35*A+3.2*fl)*vac;if(avantL)avantL.intensity=(1.1*A+2.4*fl)*vac;
   B.idle(m,now);
   const monte=eIO(seg(t,M2.elan,M2.flash))*(1-eIO(seg(t,M2.flash+.35,M2.flash+1.05)));
   if(monte>0||L.haut){m.inner.position.y=monte*L.k[0]*.08;L.haut=monte>0}
   m.fly=t>M2.elan&&t<M2.flash+.75?1:0;m.outer.rotation.y=m.ry+.16*eIO(seg(t,M2.pan-.4,M2.pan+1.2))+.05*Math.sin(now*.35);
   if(!L.cri&&t>=M2.cri&&t<M2.flash+1){L.cri=1;try{Promise.resolve(B.roar(u)).catch(()=>{})}catch(e){}}
  }
  function panneauA(t){
   ombre.style.opacity=eOut(seg(t,M2.pan-.2,M2.pan+.5)).toFixed(3);pan.style.opacity=eOut(seg(t,M2.pan,M2.pan+.3)).toFixed(3);
   const pT=seg(t,M2.titre,M2.titre+.4);tt.style.transform=`scale(${lerp(.6,1,eBack(pT)).toFixed(3)})`;tt.style.transformOrigin=L.land?'0 50%':'50% 50%';tt.style.opacity=pT.toFixed(3);
   rws.forEach((x,i)=>{const t0=M2.ligne+i*M2.pas,p=seg(t,t0,t0+.35),n=Math.round(lerp(I.rows[i][1],I.rows[i][2],eOut(seg(t,t0+.1,t0+.45))));x.style.opacity=p.toFixed(3);x.style.transform=`translateX(${((1-eOut(p))*24).toFixed(1)}px)`;const b=x.children[3];if(b.textContent!=String(n))b.textContent=n});
   if(debE)debE.style.opacity=seg(t,M2.ligne+3*M2.pas,M2.ligne+3*M2.pas+.35).toFixed(3);
   const po=seg(t,M2.ok,M2.ok+.3);ok.style.opacity=po.toFixed(3);ok.classList.toggle('on',po>.5);pan.classList.toggle('on',po>.5);if(ok.nextSibling&&ok.nextSibling.style)ok.nextSibling.style.cssText=`margin-left:10px;opacity:${po.toFixed(3)};pointer-events:${po>.5?'auto':'none'}`;
   ind.style.opacity=(t>.8&&t<M2.ok?.9*Math.min(1,(t-.8)*2):0).toFixed(2);
  }
  let t=0,av=performance.now(),dern=0,cale=0;
  const sons=[[M2.titre,()=>{if(muet())B.sfx(apres>=5?'win':'lvl')}],[M2.flash,()=>{if(muet())B.sfx('chest')}],...I.rows.map((x,i)=>[M2.ligne+i*M2.pas+.1,()=>B.sfx('ui')])];
  function boucle(){
   if(stop)return;raf=requestAnimationFrame(boucle);
   const n=performance.now(),dt=Math.min(60,n-av);av=n;
   /* le film donne l'heure ; s'il s'arrête (réseau, fin), le reste de la cérémonie continue sans lui */
   const f=v.currentTime||0;if(f>dern+.001&&!v.ended){dern=f;cale=0;if(f>t||t-f>.4&&t<M2.pan)t=f;else t+=dt/1000*(t-f>.4?1:.5)}else{cale+=dt;if(v.ended||cale>900)t+=dt/1000}
   for(const s of sons)if(s[0]>(L.ts||0)&&s[0]<=t)try{s[1]()}catch(e){}L.ts=Math.max(L.ts||0,t);if(bande)bande.cale(t);if(!son&&!stop&&!v.ended&&v.sonore()){son=true;FilmMoment.musique(1)}      /* v358 : le film retrouve sa voix en route */
   try{
    B.twRun(dt,dt);if(window.DragonsAAA3D)DragonsAAA3D.step(n/1000,dt);
    cadre(t);vit(t,n/1000,dt);const g=quad.material.uniforms.n;g.value=1;
    const e0=r.toneMappingExposure;r.toneMappingExposure=1;r.setRenderTarget(null);r.render(sc,cam);r.toneMappingExposure=e0;
   }catch(e){if(!L.err){L.err=1;console.warn('Etoiles : film',e)}}
   etincelles(t);panneauA(t);
  }
  function passer(){if(!parti){if(renonce)renonce();return}const vers=t<M2.flash-.1?M2.flash-.08:t<M2.ok?M2.ok+.35:0;if(!vers)return;if(bande&&vers>M2.flash)bande.saute();t=vers;dern=Math.min(vers,6.9);L.ts=vers>M2.flash?M2.ok:L.ts;if(vers<4)L.cri=0;try{v.currentTime=dern}catch(e){}}
  function finir(r){
   if(stop)return;stop=true;cache.innerHTML='';cache.style.transition='opacity .22s';cache.style.opacity=1;try{B.sfx('ui')}catch(e){}
   setTimeout(()=>{lache();fermer(r);cache.style.transition='opacity .3s';d.style.pointerEvents='none';pan.remove();ombre.remove();cv.remove();ind.remove();requestAnimationFrame(()=>requestAnimationFrame(()=>{cache.style.opacity=0;setTimeout(()=>d.remove(),320)}))},235);
  }
  const clav=e=>{if(['Enter',' ','Escape'].includes(e.key)){e.preventDefault();e.stopPropagation();if(t>=M2.ok)finir(e.key!=='Escape'&&d.contains(document.activeElement)&&document.activeElement.classList.contains('etc-tout')?'tout':'');else passer()}};
  const vis=()=>{if(document.hidden)v.pause();else if(parti&&!v.ended)v.pars()};
  d.addEventListener('click',e=>{e.stopPropagation();if(ok.classList.contains('on')&&(e.target===ok||e.target.classList.contains('etc-tout')))return finir(e.target===ok?'':'tout');if(t<M2.ok)passer()});
  ['pointerdown','touchstart','mousedown'].forEach(n=>d.addEventListener(n,e=>e.stopPropagation(),{passive:true}));
  addEventListener('keydown',clav,true);addEventListener('resize',place);document.addEventListener('visibilitychange',vis);
  C={stop:()=>{},aller:x=>{t=x},passer,finir,get t(){return t},id,film:true};
  /* le film et le modèle doivent être là avant de lever le rideau (16 s au plus : juste après l'ouverture, le film attend derrière les images chargées d'avance ; un appui n'abandonne qu'après 3,5 s) */
  return new Promise(res=>{
   let n=0,pr=performance.now(),presse=false;const rate=ko=>{if(stop||parti)return;if(ko===1)filmKO=performance.now();clearInterval(iv);stop=true;C=null;lache();d.remove();res(false)};let pret=false;v.onerror=()=>rate(1);renonce=()=>{if(n>3500)rate()};
   v.preload='auto';try{v.load()}catch(e){}
   const iv=setInterval(()=>{
    if(stop)return clearInterval(iv);
    const x=performance.now();n+=Math.min(160,x-pr);pr=x;if(perdu())return rate();
    if(n>2500&&!presse){presse=true;if(FilmMoment.presse)FilmMoment.presse(nom,v)}
    if(n>3500&&!cache.dataset.m){cache.dataset.m=1;cache.insertAdjacentHTML('beforeend','<small style="position:absolute;left:0;right:0;bottom:12%;text-align:center;font-size:15px;color:rgba(255,255,255,.75)">Touche l’écran pour passer</small>')}
    if(!pret&&n>160){pret=true;try{scene();place()}catch(e){console.warn('Etoiles : scène',e);return rate()}}
    const modele=!window.Creat||!Creat.pret||Creat.pret(id)||n>3000,sonla=!bande||bande.arrive()||n>1900;
    if(pret&&modele&&sonla&&v.paused&&!document.hidden)v.pars().then(okv=>{if(!okv)rate()});   /* iPhone : rien n'arrive avant play() */
    if(pret&&!v.paused&&v.currentTime>.03){
      clearInterval(iv);
      parti=true;plein=true;res(true);const s=r.getSize(new T.Vector2());rendu=[s.x,s.y,innerWidth,innerHeight];r.setSize(L.W,L.H,false);document.body.classList.add('et3d');
      if(v.sonore()){son=true;FilmMoment.musique(1)}
      av=performance.now();boucle();requestAnimationFrame(()=>requestAnimationFrame(()=>{cache.style.opacity=0}));
    }else if(n>16e3)rate(1);
   },40);
  });
 }
 function lance(id,avant,apres,opt,fermer){
  styles();
  const old=document.getElementById('etc');if(old)old.remove();
  const c=B.byId(id),el=(B.ELS[c.el]||{c:'#ffd166'}),col=el.c,rgb=hexRgb(col),art=!!opt.img;
  avant=Math.max(0,Math.min(5,avant|0));apres=Math.max(avant+1,Math.min(5,apres|0));
  const court=opt.court||(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const {rows,deb}=infos(id,avant,apres),bande=window.SonMoment&&!opt.manuel?SonMoment.scene(court?'etoile-courte':'etoile',{n:apres,c}):null;

  const d=document.createElement('div');d.id='etc';d.setAttribute('role','dialog');d.setAttribute('aria-label',`${c.name} gagne une étoile`);
  d.style.setProperty('--e',col);d.style.setProperty('--r',(B.RARS[c.rar]||{}).c||'#b8c0cc');
  let slots='';for(let i=0;i<5;i++)slots+=`<span class="sl">${STAR(i<apres-1?'on':'off')}${i===apres-1?STAR('on nw'):''}</span>`;
  d.innerHTML=`<div class="etc-fond"></div><canvas class="etc-cv"></canvas>
  <div class="etc-sc"><div class="etc-st"><span class="etr t${tier(avant)}">${slots}</span></div>
   <div class="etc-dr"><div class="etc-ray"></div><div class="etc-halo"></div>
    <div class="etc-card">${art?`<img src="${opt.img}" alt="">`:`<div class="etc-pic">${B.pic(c)}</div>`}<div class="etc-noir"></div><div class="etc-blanc"></div></div>
    <canvas class="etc-glow"></canvas><canvas class="etc-sil"></canvas></div></div>
  <div class="etc-onde"></div><div class="etc-flash"></div>
  ${panneau(c,apres,{rows,deb},opt.reste)}
  <div class="etc-ind">Touche l’écran pour passer</div>`;
  (document.body||document.documentElement).appendChild(d);
  const q=s=>d.querySelector(s),fond=q('.etc-fond'),cv=q('.etc-cv'),sc=q('.etc-sc'),dr=q('.etc-dr'),ray=q('.etc-ray'),halo=q('.etc-halo'),card=q('.etc-card'),noir=q('.etc-noir'),blanc=q('.etc-blanc'),
   glow=q('.etc-glow'),silC=q('.etc-sil'),onde=q('.etc-onde'),flash=q('.etc-flash'),pan=q('.etc-pan'),tt=q('.etc-tt'),rws=[...d.querySelectorAll('.etc-row')],debE=q('.etc-deb'),ok=q('.etc-ok'),ind=q('.etc-ind'),
   rowStar=q('.etc-st .etr'),nw=q('.etc-st .nw'),img=q('.etc-card img');
  if(img)img.onerror=()=>{img.replaceWith(Object.assign(document.createElement('div'),{className:'etc-pic',innerHTML:B.pic(c)}))};

  /* mise en page */
  let L={};
  function place(){
   const W=d.clientWidth||innerWidth,H=d.clientHeight||innerHeight,land=W>H*1.15,short=H<=480;
   d.classList.toggle('short',short);
   const h=Math.round(Math.min(H*(land?.7:.46),560)),w=Math.round(h*.75),s=Math.round(Math.max(22,Math.min(46,h*.13)));
   d.style.setProperty('--w',w+'px');d.style.setProperty('--h',h+'px');d.style.setProperty('--s',s+'px');
   d.style.setProperty('--tt',Math.round(Math.max(22,Math.min(40,(land?W*.042:W*.07))))+'px');
   const gh=h+s+h*.05;
   let pw,px,py,gx,gy,gk;
   if(land){pw=Math.min(400,W*.5);gk=Math.min(1,(W-pw-40)/(w+60));gx=Math.max(20,(W-pw-w*gk-30)/2)+w*gk/2;gy=H/2;px=gx+w*gk/2+Math.max(18,W*.03);py=null}
   else{pw=Math.min(420,W-32);gk=.72;gx=W/2;gy=Math.max(gh*gk/2+12,H*.3);px=(W-pw)/2;py=gy+gh*gk/2+12}
   L={W,H,w,h,s,gh,land,pw,px,py,gx,gy,gk};
   pan.style.width=pw+'px';pan.style.left=px+'px';
   if(land){pan.style.top='50%';pan.style.transform='translateY(-50%)'}else{pan.style.top=py+'px';pan.style.transform='none'}
   const dpr=Math.min(window.devicePixelRatio||1,1.5);cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);L.dpr=dpr;
  }
  place();
  /* silhouette, préparée une seule fois */
  const SW=Math.round(Math.min(480,L.w*Math.min(2,window.devicePixelRatio||1))),SH=Math.round(SW*4/3);
  let sil=null;try{sil=sil3D(id,SW,SH)}catch(e){}
  if(!sil)sil=silOvale(SW,SH);
  silC.width=SW;silC.height=SH;silC.getContext('2d').drawImage(sil,0,0);
  const gl=lueur(sil,col,SW,SH);glow.width=gl.width;glow.height=gl.height;glow.getContext('2d').drawImage(gl,0,0);

  /* particules : tout est fonction du temps (même image pour un même instant) */
  const R=alea(id.length*131+avant*17+7),NC=L.W*L.H>500000?90:60,conv=[],etin=[],pluie=[];
  for(let i=0;i<NC;i++)conv.push({a:R()*Math.PI*2,r:.75+R()*.55,t0:M.conv+R()*(M.pulseF-.95-M.conv),du:.55+R()*.5,w:R()<.3?2.4:1.3,sp:(R()-.5)*1.6,bl:R()<.35});
  for(let i=0;i<70;i++)etin.push({a:R()*Math.PI*2,v:.25+R()*.75,s:1.5+R()*3.2,ph:R()*6,g:.35+R()*.4,du:1.4+R()*1.6,bl:R()<.5});
  for(let i=0;i<46;i++)pluie.push({x:R(),t0:M.flash+.1+R()*2.6,v:.18+R()*.22,s:1+R()*2.4,ph:R()*6,dx:(R()-.5)*.08});
  const ctx=cv.getContext('2d');
  function etoile4(x,y,r,a){ctx.globalAlpha=a;ctx.beginPath();ctx.moveTo(x,y-r*2.2);ctx.quadraticCurveTo(x,y,x+r*2.2,y);ctx.quadraticCurveTo(x,y,x,y+r*2.2);ctx.quadraticCurveTo(x,y,x-r*2.2,y);ctx.quadraticCurveTo(x,y,x,y-r*2.2);ctx.fill()}
  function dessine(t){
   const {W,H,dpr}=L;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);ctx.globalCompositeOperation='lighter';
   const cx=L.cur.x,cy=L.cur.y,diag=Math.hypot(W,H)/2;
   // convergence
   if(t<M.pulseF+.2)for(const p of conv){const u=(t-p.t0)/p.du;if(u<0||u>1)continue;const k=1-eIn(u)*.98,r=diag*p.r*k,a=p.a+p.sp*u,x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r*.85,r2=r+diag*.07*(1-u)+8,x2=cx+Math.cos(a-p.sp*.06)*r2,y2=cy+Math.sin(a-p.sp*.06)*r2*.85;
    const al=Math.min(1,u*4)*(u>.92?(1-u)/.08:1);ctx.strokeStyle=p.bl?`rgba(255,255,255,${al})`:`rgba(${rgb[0]},${rgb[1]},${rgb[2]},${al})`;ctx.lineWidth=p.w;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();
    ctx.fillStyle='#fff';ctx.globalAlpha=al;ctx.beginPath();ctx.arc(x,y,p.w*.9,0,7);ctx.fill();ctx.globalAlpha=1}
   // gerbe d'étincelles à l'éclair
   if(t>=M.flash)for(const p of etin){const tau=t-M.flash;if(tau>p.du)continue;const u=tau/p.du,vv=diag*p.v,x=cx+Math.cos(p.a)*vv*eOut(Math.min(1,tau/.9))*.9,y=cy+Math.sin(p.a)*vv*eOut(Math.min(1,tau/.9))*.75+H*p.g*tau*tau*.35,
     a=(1-u)*(.6+.4*Math.sin(tau*14+p.ph));ctx.fillStyle=p.bl?'#fff':col;etoile4(x,y,p.s*(1-u*.5),Math.max(0,a))}
   // pluie douce
   if(t>=M.flash)for(const p of pluie){const tau=t-p.t0;if(tau<0||tau>3)continue;const y=-10+tau*H*p.v*1.1,x=(p.x+p.dx*tau)*W;const a=Math.min(1,tau*3)*Math.max(0,1-tau/3)*(.55+.45*Math.sin(tau*9+p.ph));ctx.fillStyle=p.s>2.6?col:'#fff';etoile4(x,y,p.s,a)}
   // éclats à l'arrivée de la nouvelle étoile
   if(t>=M.coup&&t<M.coup+.8&&L.star){const tau=t-M.coup;for(let i=0;i<16;i++){const a=i/16*Math.PI*2,r=eOut(Math.min(1,tau/.5))*L.s*1.6,x=L.star.x+Math.cos(a)*r,y=L.star.y+Math.sin(a)*r;ctx.fillStyle=i%2?'#fff':'#ffd166';etoile4(x,y,1.6,(1-tau/.8))}}
   ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }

  /* l'état complet de l'écran à l'instant t */
  const FIN=M.ok+.4,TAU=Math.PI*2;
  let rayA=0,lastT=0;
  const phase=t=>{const T0=M.pulse,D=M.pulseF-M.pulse,f0=1.3,f1=8.5;if(t<T0)return f0*(t-T0)*TAU;const tau=Math.min(t,M.flash)-T0;return TAU*(f0*tau+(f1-f0)*Math.pow(Math.min(tau,D),3)/(3*D*D)+(tau>D?(f1-f0)*(tau-D):0))};
  const rot=t=>{/* angle des rayons : vitesse qui monte puis retombe */let a=0;const v=x=>x<M.blanc?10:x<M.pulseF?lerp(14,170,eIn(seg(x,M.blanc,M.pulseF))):x<M.flash?lerp(170,40,seg(x,M.pulseF,M.flash)):x<M.flash+1.2?lerp(90,14,eOut(seg(x,M.flash,M.flash+1.2))):14;for(let x=0;x<t;x+=.02)a+=v(x)*.02;return a};
  function etat(t){
   const {W,H,w,h,s,gh,gk,gx,gy,land}=L;
   const pE=seg(t,M.vient,.6),pB=seg(t,M.blanc,M.blancF),pU=seg(t,M.pulse,M.pulseF),pS=seg(t,M.pulseF,M.flash),pF=seg(t,M.flash,M.flash+.9),pP=seg(t,M.pan,M.pan+.55);
   fond.style.opacity=(court?1:eOut(seg(t,0,.45))).toFixed(3);
   // position du groupe : centre, puis à gauche (ou en haut) pour laisser la place au panneau
   const k=lerp(1,gk,eIO(pP)),x=lerp(W/2,gx,eIO(pP)),y=lerp(H/2,gy,eIO(pP));
   // tremblement
   let sh=0;if(t>2.35&&t<M.pulseF+.1)sh=6*seg(t,2.35,M.pulseF);if(t>=M.flash&&t<M.flash+.4)sh=12*(1-seg(t,M.flash,M.flash+.4));if(t>=M.coup&&t<M.coup+.22)sh=Math.max(sh,5*(1-seg(t,M.coup,M.coup+.22)));
   const sx=sh*(Math.sin(t*71)+Math.sin(t*43.7))/2,sy=sh*(Math.sin(t*59.3)+Math.cos(t*37.1))/2;
   const k0=court?1:lerp(.86,1,eBack(pE));
   sc.style.transform=`translate(${(x-w/2+sx).toFixed(1)}px,${(y-gh/2+sy).toFixed(1)}px) scale(${(k*k0).toFixed(4)})`;
   sc.style.transformOrigin=`${w/2}px ${gh/2}px`;
   sc.style.opacity=(court?1:eOut(pE)).toFixed(3);
   L.cur={x:x+sx,y:y-gh/2*k+(s+h*.05)*k+h*k/2+sy};
   // étoiles : la nouvelle tombe et frappe sa place
   const pc=seg(t,M.chute,M.coup),pr=seg(t,M.coup,M.coup+.35);
   if(court){nw.style.opacity=1;nw.style.transform='none'}
   else if(t<M.chute){nw.style.opacity=0}
   else if(t<M.coup){nw.style.opacity=Math.min(1,pc*2.5).toFixed(2);nw.style.transform=`translateY(${(-(1-eIn(pc))*s*3.2).toFixed(1)}px) scale(${lerp(3.4,1,eIn(pc)).toFixed(3)}) rotate(${((1-pc)*-160).toFixed(0)}deg)`}
   else{const q=Math.sin(pr*Math.PI)*(1-pr);nw.style.opacity=1;nw.style.transform=`scale(${(1+.45*q).toFixed(3)},${(1-.3*q+(pr<.25?0:.12*q)).toFixed(3)})`}
   const tierNow=t>=M.coup||court?tier(apres):tier(apres-1);rowStar.className='etr t'+tierNow;
   rowStar.style.transform=t>=M.coup&&t<M.coup+.4?`scale(${(1+.12*Math.sin(pr*Math.PI)).toFixed(3)})`:'';
   {const r=nw.getBoundingClientRect(),dr0=d.getBoundingClientRect();L.star={x:r.left-dr0.left+r.width/2,y:r.top-dr0.top+r.height/2}}
   // le dragon devient lumière, pulse, se tait, éclate
   const ph=phase(t),pul=.5+.5*Math.sin(ph),amp=pU*(1-pS);
   let silO=0,noO=0,blO=0,cardK=1,silK=1,glO=0,haO=0,haK=1,raO=0,cardO=1;
   if(!court){
    noO=.75*eIO(seg(t,.65,1.3));silO=eIO(seg(t,.95,1.6));cardO=t<M.flash?1-eIO(seg(t,1.25,1.8)):1;
    if(t<M.flash){silK=1+amp*(.02+.08*pul)-.07*eIO(pS)+(.04*eOut(seg(t,M.pulseF,M.pulseF+.12))*(1-pS));glO=silO*(.35+.65*(t<M.pulse?.6:pul*amp+(1-amp)*.6))*(1-.5*pS)+.0;
     haO=.85*eOut(seg(t,1.0,1.8))*(.55+.45*pul*amp)*(1-.75*pS);haK=1+.12*pul*amp+.25*pU-.35*pS;raO=.75*eOut(seg(t,1.0,1.9))*(1-.8*pS)*(.7+.3*pul)}
    else{noO=0;const pf=seg(t,M.flash,M.flash+.7);silO=1-eOut(pf);silK=1+.1*(1-eOut(pf));glO=.9*(1-eOut(seg(t,M.flash,M.flash+1.4)));blO=.85*(1-eOut(seg(t,M.flash,M.flash+1.1)));
     cardK=lerp(1.14,1,eBack(Math.min(1,pF*1.1)));haO=lerp(1,.38,eOut(seg(t,M.flash,M.flash+1.5)));haK=lerp(1.7,1.05,eOut(seg(t,M.flash,M.flash+1.2)));raO=lerp(.9,.32,eOut(seg(t,M.flash,M.flash+1.6)))}
   }else{haO=.35;raO=.25}
   card.style.opacity=cardO.toFixed(3);card.style.transform=`scale(${cardK.toFixed(4)})`;
   noir.style.opacity=noO.toFixed(3);blanc.style.opacity=blO.toFixed(3);
   silC.style.opacity=silO.toFixed(3);silC.style.transform=`scale(${silK.toFixed(4)})`;
   glow.style.opacity=Math.max(0,glO).toFixed(3);glow.style.transform=`scale(${(silK*(1+.06*pul*amp)).toFixed(4)})`;
   halo.style.opacity=Math.max(0,haO).toFixed(3);halo.style.transform=`scale(${haK.toFixed(4)})`;
   ray.style.opacity=Math.max(0,raO).toFixed(3);ray.style.transform=`rotate(${(court?0:rot(t)).toFixed(1)}deg) scale(${(1+.1*pU-.2*pS+(t>=M.flash?.25*(1-pF):0)).toFixed(3)})`;
   // éclair et onde
   const fl=t>=M.flash&&!court?1-eOut(seg(t,M.flash,M.flash+.75)):(t>M.pulseF&&!court?.0:0);flash.style.opacity=fl.toFixed(3);
   if(t>=M.flash&&t<M.flash+.9&&!court){const p=seg(t,M.flash,M.flash+.9);onde.style.opacity=(1-p).toFixed(3);onde.style.left=L.cur.x+'px';onde.style.top=L.cur.y+'px';onde.style.transform=`scale(${(.5+eOut(p)*Math.hypot(W,H)/40).toFixed(2)})`;onde.style.borderWidth=Math.max(1,8*(1-p))+'px'}
   else if(t>=M.coup&&t<M.coup+.55&&!court&&L.star){const p=seg(t,M.coup,M.coup+.55);onde.style.opacity=(.9*(1-p)).toFixed(3);onde.style.left=L.star.x+'px';onde.style.top=L.star.y+'px';onde.style.transform=`scale(${(.2+eOut(p)*2.2).toFixed(2)})`;onde.style.borderWidth=Math.max(1,5*(1-p))+'px'}
   else onde.style.opacity=0;
   // panneau : titre, statistiques une à une, déblocage, bouton
   const pT=seg(t,M.titre,M.titre+.4);
   pan.style.opacity=(court?1:eOut(seg(t,M.pan,M.pan+.3))).toFixed(3);
   tt.style.transform=`scale(${(court?1:lerp(.6,1,eBack(pT))).toFixed(3)})`;tt.style.transformOrigin=land?'0 50%':'50% 50%';tt.style.opacity=(court?1:pT).toFixed(3);
   pan.style.textAlign=land?'left':'center';
   rws.forEach((r,i)=>{const t0=M.ligne+i*M.pas,p=court?1:seg(t,t0,t0+.35),v=Math.round(lerp(rows[i][1],rows[i][2],eOut(court?1:seg(t,t0+.1,t0+.45))));r.style.opacity=p.toFixed(3);r.style.transform=`translateX(${((1-eOut(p))*24).toFixed(1)}px)`;const b=r.children[3];if(b.textContent!=String(v))b.textContent=v});
   if(debE){const p=court?1:seg(t,M.ligne+rows.length*M.pas,M.ligne+rows.length*M.pas+.35);debE.style.opacity=p.toFixed(3)}
   const po=court?1:seg(t,M.ok,M.ok+.3);ok.style.opacity=po.toFixed(3);ok.classList.toggle('on',po>.5);pan.classList.toggle('on',po>.5);if(ok.nextSibling&&ok.nextSibling.style)ok.nextSibling.style.cssText=`margin-left:10px;opacity:${po.toFixed(3)};pointer-events:${po>.5?'auto':'none'}`;
   ind.style.opacity=(!court&&t>.8&&t<M.ok?.9*Math.min(1,(t-.8)*2):0).toFixed(2);
   if(!court)dessine(t);else ctx.clearRect(0,0,cv.width,cv.height);
  }

  /* sons (seulement quand le temps passe vraiment par ce moment) */
  const sons=[[.05,()=>B.sfx('ui')],[M.conv,()=>B.sfx('cast',c.el)],[1.9,()=>B.sfx('ult',c.el)],[M.flash,()=>B.sfx('chest')],[M.coup,()=>B.sfx('coin')],[M.titre,()=>B.sfx(apres>=5?'win':'lvl')],
   ...rows.map((r,i)=>[M.ligne+i*M.pas+.1,()=>B.sfx('ui')])];
  const joue=(a,b)=>{if(bande)bande.cale(Math.max(0,b));for(const s of sons)if(s[0]>a&&s[0]<=b&&(s[0]<M.conv||s[0]>M.titre||!(bande&&bande.tient())))try{s[1]()}catch(e){}};

  /* horloge */
  let t=court?FIN:0,start=performance.now(),raf=0,stop=false,dernier=-1;
  const aller=nt=>{nt=Math.max(0,Math.min(FIN,nt));etat(nt);t=nt};
  function boucle(){
   if(stop)return;const nt=Math.min(FIN,(performance.now()-start)/1000);
   joue(dernier,nt);dernier=nt;aller(nt);if(nt<FIN)raf=requestAnimationFrame(boucle);
  }
  function passer(){
   if(t<M.flash-.05){start=performance.now()-M.flash*1000+16;dernier=M.flash-.001;if(opt.manuel)aller(M.flash)}
   else if(t<M.ok){if(bande)bande.saute(t<M.coup?M.coup-.04:null);start=performance.now()-FIN*1000;joue(Math.max(dernier,M.titre-.01),M.titre);dernier=FIN;aller(FIN)}
  }
  function finir(r){
   if(stop)return;stop=true;cancelAnimationFrame(raf);if(bande)bande.fin(300);removeEventListener('keydown',clav,true);removeEventListener('resize',rz);
   d.style.transition='opacity .25s';d.style.opacity=0;setTimeout(()=>d.remove(),260);try{B.sfx('ui')}catch(e){}fermer(r);
  }
  const clav=e=>{if(['Enter',' ','Escape'].includes(e.key)){e.preventDefault();e.stopPropagation();t>=M.ok?finir(e.key!=='Escape'&&d.contains(document.activeElement)&&document.activeElement.classList.contains('etc-tout')?'tout':''):passer()}};
  const rz=()=>{place();etat(t)};
  d.addEventListener('click',e=>{e.stopPropagation();if(ok.classList.contains('on')&&(e.target===ok||e.target.classList.contains('etc-tout')))return finir(e.target===ok?'':'tout');if(t<M.ok)passer()});
  ['pointerdown','touchstart','mousedown'].forEach(n=>d.addEventListener(n,e=>e.stopPropagation(),{passive:true}));
  addEventListener('keydown',clav,true);addEventListener('resize',rz);
  C={stop:()=>{stop=true;cancelAnimationFrame(raf)},aller:x=>{aller(x)},passer,finir,get t(){return t},id};
  etat(t);
  if(court){d.style.opacity=0;d.style.transition='opacity .3s';requestAnimationFrame(()=>d.style.opacity=1);if(bande)bande.saute(0);else try{B.sfx('lvl')}catch(e){}}
  else if(!opt.manuel){const va=()=>{if(!stop&&!raf){start=performance.now();raf=requestAnimationFrame(boucle)}};if(bande&&!bande.arrive()){bande.pret.then(va);setTimeout(va,900)}else va()}
 }

 /* essai : rejoue la cérémonie sans toucher à la partie */
 function essai(id,avant,apres,opt){
  if(!B)return Promise.resolve();const o=B.SV.owned[id];
  if(avant==null)avant=o?Math.max(0,Math.min(4,o.s-1)):0;if(apres==null)apres=avant+1;
  return ceremonie(id,avant,apres,opt||{});
 }
 function init(pont){B=pont;styles();setInterval(reprend,1500)}

 window.Etoiles={plein:()=>plein,init,rang,mini,badge,eclats,fiche,file,ceremonie,essai,pret,achat,
  get _c(){return C},_aller:x=>C&&C.aller(x),_passer:()=>C&&C.passer(),_finir:()=>C&&C.finir('non'),get _file(){return attente().length}};
})();
