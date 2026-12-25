/* Icônes peintes des attaques (Arène des Dragons).
   Fichier à part, chargé par <script src="attaques.js"> : sans lui (ou sans une icône), le jeu garde ses boutons d'avant.
   Images : img/attaques/<dragon>-<n>.webp, n = 1 attaque de base, 2 compétence à recharge, 3 ultime.
   La ligne « const ATT=… » est réécrite par graphisme/preparer_attaques.py (liste des icônes présentes) : ne pas la déplacer.
   window.Att :
     has(id,k)          l'icône existe ? (k = 'basic' | 'special' | 'ult')
     ico(id,k,st,mode)  HTML de l'icône, '' sinon. mode : absent = bouton de combat (st = recharge pour special,
                        énergie 0-100 pour ult), 's' = fiche du dragon, 'l' = journal de combat
     pre(tpls)          précharge les icônes des dragons du combat (et retient leurs noms d'attaque pour cast)
     cast(el,texte)     ajoute l'icône devant le bandeau de lancer si le texte est le nom d'une attaque du combat */
(()=>{
 const ATT='brasero-1 brasero-2 brasero-3 scorie-1 scorie-2 scorie-3 pyroclaste-1 pyroclaste-2 pyroclaste-3 ignis-1 ignis-2 ignis-3 kaldera-1 kaldera-2 kaldera-3 pyrrhos-1 pyrrhos-2 pyrrhos-3 givrelame-1 givrelame-2 givrelame-3 maelstrom-1 maelstrom-2 maelstrom-3 bruine-1 bruine-2 bruine-3 abysse-1 abysse-2 abysse-3 corail-1 corail-2 corail-3 leviathan-1 leviathan-2 leviathan-3 rocaille-1 rocaille-2 rocaille-3 sylve-1 sylve-2 sylve-3 ronce-1 ronce-2 ronce-3 mycelia-1 mycelia-2 mycelia-3 sequoia-1 sequoia-2 sequoia-3 gaia-1 gaia-2 gaia-3 fulgur-1 fulgur-2 fulgur-3 orfeo-1 orfeo-2 orfeo-3 celeste-1 celeste-2 celeste-3 lueur-1 lueur-2 lueur-3 prisme-1 prisme-2 prisme-3 aurore-1 aurore-2 aurore-3 astrae-1 astrae-2 astrae-3 solarion-1 solarion-2 solarion-3 aurea-1 aurea-2 aurea-3 miasme-1 miasme-2 miasme-3 ossuaire-1 ossuaire-2 ossuaire-3 suie-1 suie-2 suie-3 nocturne-1 nocturne-2 nocturne-3 erebe-1 erebe-2 erebe-3 nihil-1 nihil-2 nihil-3 ignivar-1 ignivar-2 ignivar-3 thalassa-1 thalassa-2 thalassa-3 nerys-1 nerys-2 nerys-3 yggra-1 yggra-2 yggra-3 sylvaris-1 sylvaris-2 sylvaris-3 noxar-1 noxar-2 noxar-3 umbrielle-1 umbrielle-2 umbrielle-3 fumerolle-1 fumerolle-2 fumerolle-3 calcine-1 calcine-2 calcine-3 remous-1 remous-2 remous-3 thalweg-1 thalweg-2 thalweg-3 bouture-1 bouture-2 bouture-3 lierre-1 lierre-2 lierre-3 clairon-1 clairon-2 clairon-3 gnomon-1 gnomon-2 gnomon-3 hantise-1 hantise-2 hantise-3 simulacre-1 simulacre-2 simulacre-3 cendrelys-1 cendrelys-2 cendrelys-3 mordeseve-1 mordeseve-2 mordeseve-3 nacrelune-1 nacrelune-2 nacrelune-3 brasero-4 pyroclaste-4 givrelame-4 maelstrom-4 sylve-4 rocaille-4 prisme-4 orfeo-4 erebe-4 umbrielle-4 fond_feu-1 fond_feu-2 fond_feu-3 fond_eau-1 fond_eau-2 fond_eau-3 fond_nature-1 fond_nature-2 fond_nature-3 fond_lumiere-1 fond_lumiere-2 fond_lumiere-3 fond_ombre-1 fond_ombre-2 fond_ombre-3';
 const D='img/attaques/',N={basic:1,special:2,ult:3,special2:4},OK=new Set(ATT?ATT.split(' '):[]),KO=new Set(),NOM={},GARDE=[];
 const key=(id,k)=>id+'-'+N[k];
 const has=(id,k)=>!!(id&&N[k])&&OK.has(key(id,k))&&!KO.has(key(id,k));
 const NEUF=new Set('scorie-1 cendrelys-1 ignivar-1 suie-1 lueur-1 ronce-3 simulacre-1 mycelia-2 bruine-2'.split(' '));   // v296 : icônes recadrées
 const src=(id,k)=>D+key(id,k)+'.webp'+(NEUF.has(key(id,k))?'?v=296':'');
 function ico(id,k,st,mode){
  if(!has(id,k))return '';
  let x='';
  if(!mode){
   if((k==='special'||k==='special2')&&st>0)x=`<em>${st}</em>`;
   else if(k==='ult'&&st<100)x=`<u style="height:${100-Math.max(0,Math.floor(st))}%"></u>`;
  }
  return `<i class="ati${mode?' '+mode:''}"><img src="${src(id,k)}" alt="" draggable="false" onerror="this.parentNode.style.display='none'">${x}</i>`;
 }
 function pre(tpls){
  (tpls||[]).forEach(t=>{if(!t)return;Object.keys(N).forEach(k=>{
   if(!has(t.id,k))return;
   if(t[k]&&t[k].n)NOM[t[k].n]=[t.id,k];
   const i=new Image();i.onerror=()=>KO.add(key(t.id,k));i.src=src(t.id,k);if(i.decode)i.decode().catch(()=>{});GARDE.push(i);
  })});
  if(GARDE.length>60)GARDE.splice(0,GARDE.length-60);
 }
 function cast(el,text){
  const r=NOM[text];if(!r||!has(r[0],r[1])||!el)return;
  const s=document.createElement('span');s.innerHTML=ico(r[0],r[1],0,'c');if(s.firstChild)el.prepend(s.firstChild);
 }
 const css=`
.ati{position:relative;display:inline-block;flex:none;width:56px;height:56px;border-radius:11px;overflow:hidden;background:#07050d;vertical-align:middle;box-shadow:0 0 0 1.5px rgba(214,196,170,.55),0 2px 8px rgba(0,0,0,.55)}
.ati img{display:block;width:100%;height:100%;object-fit:cover;pointer-events:none}
.ati em{position:absolute;inset:0;display:grid;place-items:center;font:800 26px/1 Inter,sans-serif;font-style:normal;color:#fff;background:rgba(8,5,18,.5);text-shadow:0 2px 4px #000}
.ati u{position:absolute;left:0;right:0;top:0;background:rgba(8,5,18,.62);border-bottom:2px solid #c77dff;text-decoration:none}
.ab.hi{display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto 1fr;column-gap:11px;align-items:start;padding:7px 11px 7px 7px}
.ab.hi>.ati{grid-row:1/3;align-self:center}
.ab.hi>b,.ab.hi>span{grid-column:2}.ab.hi>b{align-self:end}
.ab.hi.ult.rdy{border-color:#ffd166}
.ab.ult.rdy>.ati{box-shadow:0 0 0 2.5px #ffd166,0 0 16px rgba(255,209,102,.85)}
.ab.on>.ati{box-shadow:0 0 0 2.5px var(--gold,#ffd166),0 0 10px rgba(255,209,102,.6)}
.ab:disabled>.ati img{filter:grayscale(1) brightness(.75)}
html.w900:not(.short) .ab.hi>.ati{width:40px;height:40px;border-radius:9px}
html.w900:not(.short) .ab.hi{grid-template-rows:auto}html.w900:not(.short) .ab.hi>.ati{grid-row:1}html.w900:not(.short) .ab.hi>b{align-self:center}
html.short .ab.hi{grid-template-rows:auto;column-gap:7px;padding:4px 8px 4px 4px;align-items:center}
html.short .ab.hi>.ati{grid-row:1;width:31px;height:31px;border-radius:7px}
html.short .ab.hi>b{align-self:center}
html.short .ati em{font-size:16px}
.ati.s{width:26px;height:26px;border-radius:7px;margin:-3px 7px 0 0}
.ati.l{width:1.45em;height:1.45em;border-radius:.3em;margin:-.2em .25em 0 0;box-shadow:0 0 0 1px rgba(255,255,255,.3)}
.ati.c{width:.95em;height:.95em;border-radius:.16em;margin:0 .22em 0 0;vertical-align:-.08em;box-shadow:0 0 0 .04em rgba(255,255,255,.6),0 .05em .2em #000}
`;
 const st=document.createElement('style');st.id='att-css';st.textContent=css;(document.head||document.documentElement).appendChild(st);
 window.Att={has,ico,pre,cast,src,get liste(){return [...OK]}};
})();
