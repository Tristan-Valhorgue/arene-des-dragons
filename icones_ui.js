/* Graphismes des icônes, cadres d'attaques, emblèmes d'éléments & HUD (Arène des Dragons).
   Fichier à part, chargé par <script src="icones_ui.js"> : sans lui, le jeu garde son interface d'origine.
   Pur CSS + SVG vectoriels inline (< 14 Ko, zéro requête réseau, net sur écran Retina mobile 812x375). */
(()=>{
 'use strict';

 /* Emblèmes vectoriels multi-tons AAA (5 éléments + statuts clés) */
 const SVG={
  feu:'<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="ig-f" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e83b0e"/><stop offset=".55" stop-color="#ff851b"/><stop offset="1" stop-color="#fff099"/></linearGradient></defs><path fill="url(#ig-f)" d="M12.6 2c.6 3.5-2.6 5.2-2.2 8.2.2 1.3 1.4 2.1 2.4 1.4.8-.6 1.2-1.8 1-3 2.8 1.8 4.9 4.9 4.2 8.4-.7 3.2-3.5 5-6.6 5-3.9 0-6.9-2.8-6.9-6.8 0-3.3 2.1-5.8 4.4-8.1C10.5 5.4 11.9 3.8 12.6 2z"/><path fill="#fff7cc" opacity=".85" d="M12 13.2c1.4 1.3 2.3 2.9 1.8 4.8-.4 1.5-1.6 2.3-2.9 2.2-1.5-.1-2.5-1.3-2.4-2.8.1-1.6 1.6-2.8 3.5-4.2z"/></svg>',
  eau:'<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="ig-e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c4f7ff"/><stop offset=".5" stop-color="#38b6ff"/><stop offset="1" stop-color="#125ca8"/></linearGradient></defs><path fill="url(#ig-e)" d="M12 2.2C9.2 6.6 5 10.6 5 14.8 5 18.9 8.1 22 12 22s7-3.1 7-7.2C19 10.6 14.8 6.6 12 2.2z"/><path fill="#ffffff" opacity=".55" d="M9.4 13.5c-.6 1.6-.2 3.5 1.1 4.5-1.9-.3-3.1-1.9-2.8-3.9.2-1.3 1-2.6 1.9-3.8-.1 1-.1 2.2-.2 3.2z"/></svg>',
  nature:'<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="ig-n" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#226628"/><stop offset=".55" stop-color="#5ec947"/><stop offset="1" stop-color="#d4ff8a"/></linearGradient></defs><path fill="url(#ig-n)" d="M20.5 3.5C12.2 3.8 5.2 7.5 4.2 15.8c-.2 1.6.2 3.1.9 4.2 1.1.7 2.6 1.1 4.2.9 8.3-1 12-8 11.2-17.4z"/><path stroke="#eaffb8" stroke-width="1.5" stroke-linecap="round" fill="none" opacity=".8" d="M5.5 18.5C9.2 14.5 13.2 10.8 18 6.8"/></svg>',
  lumiere:'<svg viewBox="0 0 24 24" aria-hidden="true"><defs><radialGradient id="ig-l" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#ffe570"/><stop offset="1" stop-color="#f59e0b"/></radialGradient></defs><path fill="url(#ig-l)" d="M12 1.5l2.3 7.2 7.2 2.3-7.2 2.3-2.3 7.2-2.3-7.2-7.2-2.3 7.2-2.3z"/><circle cx="12" cy="11" r="2.2" fill="#fff"/></svg>',
  ombre:'<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="ig-o" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e0aaff"/><stop offset=".5" stop-color="#9d4edd"/><stop offset="1" stop-color="#3c096c"/></linearGradient></defs><path fill="url(#ig-o)" d="M15.8 3.2A8.8 8.8 0 1 0 20.8 16a7 7 0 0 1-5-12.8z"/><circle cx="15.8" cy="9.2" r="2" fill="#ff75b5" opacity=".9"/></svg>',
  atq:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#ffb347" d="M19.5 3.5L13 5l-7.5 7.5 2 2-2.5 2.5 2 2 2.5-2.5 2 2L19 11z"/></svg>',
  def:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#66c2ff" d="M12 2.5L4.5 5.5v6.2c0 4.7 3.2 8.7 7.5 9.8 4.3-1.1 7.5-5.1 7.5-9.8V5.5L12 2.5z"/></svg>',
  stun:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#ffe14d" d="M13.5 2L5 13h6l-1.5 9L19 11h-6z"/></svg>',
  regen:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#7cf2a3" d="M12 21s-7.5-4.7-9.2-9C1.4 8.5 3.8 5 7.3 5c2 0 3.6 1.1 4.7 2.7C13.1 6.1 14.7 5 16.7 5c3.5 0 5.9 3.5 4.5 7-1.7 4.3-9.2 9-9.2 9z"/></svg>'
 };

 const css=`
/* === Cadres RPG AAA pour les 120 icônes d'attaques (.ati) === */
.ati{
 box-shadow:
  inset 0 1px 0 rgba(255,244,214,.55),
  inset 0 -2px 5px rgba(0,0,0,.78),
  0 0 0 1.5px rgba(232,196,120,.72),
  0 3px 10px rgba(0,0,0,.72)!important;
 transition:transform .16s ease,box-shadow .18s ease,filter .18s ease;
}
.ati::after{
 content:'';position:absolute;inset:0;pointer-events:none;border-radius:inherit;
 background:linear-gradient(142deg,rgba(255,255,255,.26) 0%,rgba(255,255,255,.04) 36%,transparent 52%,rgba(0,0,0,.38) 100%);
}
.ab:not(:disabled):hover>.ati{transform:scale(1.04)}
.ab:not(:disabled):active>.ati{transform:scale(.95)}
.ati em{
 background:radial-gradient(circle,rgba(12,8,24,.68) 0%,rgba(5,3,12,.84) 100%)!important;
 color:#fff6d6!important;
 text-shadow:0 2px 6px #000,0 0 10px rgba(255,190,80,.55)!important;
}
.ati u{
 background:linear-gradient(180deg,rgba(10,6,22,.78),rgba(24,12,48,.68))!important;
 border-bottom:2px solid #e0aaff!important;
 box-shadow:0 1px 8px rgba(199,125,255,.65);
}

/* === Boutons d'attaques & Aura d'Ultime prêt === */
.ab{
 background:linear-gradient(180deg,rgba(255,255,255,.1),rgba(14,10,28,.55))!important;
 box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 3px 10px rgba(0,0,0,.45);
 transition:transform .14s ease,border-color .18s ease,box-shadow .18s ease;
}
.ab:not(:disabled):active{transform:translateY(1px) scale(.985)}
.ab.on{
 background:linear-gradient(135deg,rgba(255,209,102,.22),rgba(255,138,42,.12))!important;
 box-shadow:inset 0 1px 0 rgba(255,244,200,.35),0 0 16px rgba(255,209,102,.35)!important;
}
@keyframes ultPulse{
 0%,100%{box-shadow:0 0 0 2.5px #ffd166,0 0 14px rgba(255,196,64,.8),0 0 26px rgba(255,120,30,.45)}
 50%{box-shadow:0 0 0 3px #fff1a8,0 0 22px rgba(255,214,90,1),0 0 36px rgba(255,140,40,.75)}
}
@keyframes ultSweep{
 0%{transform:translateX(-140%) skewX(-24deg)}
 45%,100%{transform:translateX(220%) skewX(-24deg)}
}
.ab.ult.rdy{
 position:relative;overflow:hidden;
 border-color:#ffd166!important;
 background:linear-gradient(125deg,rgba(255,190,60,.26),rgba(199,125,255,.22),rgba(255,120,40,.2))!important;
 box-shadow:inset 0 1px 0 rgba(255,248,210,.45),0 0 18px rgba(255,196,64,.4)!important;
}
.ab.ult.rdy::before{
 content:'';position:absolute;inset:0;width:45%;pointer-events:none;
 background:linear-gradient(90deg,transparent,rgba(255,245,195,.36),transparent);
 animation:ultSweep 2.6s ease-in-out infinite;
}
.ab.ult.rdy>.ati{animation:ultPulse 1.8s ease-in-out infinite!important}

/* === Bandeau de lancer d'attaque (.cast) === */
.cast{
 text-shadow:0 3px 0 rgba(0,0,0,.85),0 0 20px rgba(255,170,60,.55),0 6px 22px rgba(0,0,0,.9)!important;
 letter-spacing:.03em;
}
.cast.ult{
 text-shadow:0 4px 0 rgba(0,0,0,.92),0 0 28px rgba(255,210,80,.9),0 0 48px rgba(199,125,255,.65)!important;
}
.cast>.ati.c{
 box-shadow:0 0 0 2px rgba(255,220,130,.9),0 0 16px rgba(255,180,60,.75),0 4px 12px #000!important;
}

/* === Barres de vie & énergie plus nettes === */
.hp{
 box-shadow:inset 0 1px 3px rgba(0,0,0,.85),0 1px 0 rgba(255,255,255,.12);
}
.hp i{
 box-shadow:inset 0 1px 0 rgba(255,255,255,.45);
}

/* === Emblèmes vectoriels SVG intégrés dans les badges d'éléments === */
.ui-ico{
 display:inline-block;width:1.05em;height:1.05em;vertical-align:-.18em;margin-right:4px;
 filter:drop-shadow(0 1px 2px rgba(0,0,0,.75));flex:none;
}
.ui-ico svg{display:block;width:100%;height:100%}
.el{
 display:inline-flex!important;align-items:center;
 box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 1px 4px rgba(0,0,0,.45);
}
`;

 const st=document.createElement('style');st.id='icones-ui-css';st.textContent=css;
 (document.head||document.documentElement).appendChild(st);

 const EL_MAP={feu:'feu',eau:'eau',nature:'nature','lumière':'lumiere',lumiere:'lumiere',ombre:'ombre'};

 function enhance(root){
  if(!root||!root.querySelectorAll)return;
  const els=root.querySelectorAll('.el:not([data-ui-ico])');
  for(let i=0;i<els.length;i++){
   const el=els[i];
   el.setAttribute('data-ui-ico','1');
   const txt=(el.textContent||'').trim().toLowerCase();
   const k=EL_MAP[txt];
   if(k&&SVG[k]){
    const sp=document.createElement('span');
    sp.className='ui-ico';sp.innerHTML=SVG[k];
    el.prepend(sp);
   }
  }
 }

 let raf=0;
 const obs=new MutationObserver(()=>{
  if(raf)return;
  raf=requestAnimationFrame(()=>{raf=0;enhance(document.body)});
 });
 const start=()=>{
  enhance(document.body);
  if(document.body)obs.observe(document.body,{childList:true,subtree:true});
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
 else start();

 window.IconesUI={svg:SVG,enhance};
})();
