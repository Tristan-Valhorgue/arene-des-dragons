/* Les prix sont en gemmes du jeu. */
window.Comptoir=(()=>{
 const lots=[
  [1,4,'Éclaireur','givrelame','#84e8ff'],
  [5,18,'Escadron','astrae','#d1abff'],
  [15,48,'Légion','aurea','#ffce74']
 ];
 const label=n=>n===1?'1 carte':n+' cartes';
 function view(sv,msg){
  return `<section class="comptoir">
   <div class="cp-cover"><div><small>LE COMPTOIR DES CLANS</small><h2>Cartes de simulation</h2>
   <p>Rejoue une étape gagnée en Campagne ou avance en Expédition. Une carte par étape. Le coût en énergie de Campagne reste applicable.</p></div></div>
   <div class="cp-stock" role="status">${msg?msg+' · ':''}En réserve · ${label(sv.sim||0)}</div>
   <div class="cp-lots">${lots.map(([n,price,title,id,ac],i)=>{
    const missing=price-sv.gems;
    return `<article style="--hue:${ac}"><div class="cp-art">
     <div class="cp-tarot"><img src="img/dragons/${id}.webp" alt=""><b>◆</b></div></div>
     <small>${title}</small><h3>${label(n)}</h3>
     <p>${i?('−'+(Math.round(100*(1-price/(lots[0][1]*n))))+' % sur le prix unitaire'):'À l’unité'}</p>
     <button data-x="simlot:${i}" ${missing>0?'disabled':''}>${price} gemmes</button>
     ${missing>0?`<em>Il manque ${missing} gemme${missing>1?'s':''}</em>`:''}</article>`
   }).join('')}</div></section>`
 }
 function offer(key,sv,active,finish){
  if(!/^[0-2]$/.test(key)||!active()||document.querySelector('.cp-confirm'))return;
  const [n,price,title]=lots[key];
  if(!(sv.gems>=price))return;
  const d=document.createElement('dialog');d.className='cp-confirm';
  d.setAttribute('aria-label','Achat de cartes de simulation');
  d.innerHTML=`<small>${title}</small><h2>Acheter ${label(n)} de simulation ?</h2>
   <p>Gemmes <b>${sv.gems} → ${sv.gems-price}</b></p>
   <p>Cartes <b>${sv.sim||0} → ${(sv.sim||0)+n}</b></p>
   <button value="yes">Confirmer · ${price} gemmes</button><button autofocus value="no">Annuler</button>`;
  document.body.append(d);
  const t0=performance.now(),fin=()=>{removeEventListener('keydown',echap,true);if(d.open&&d.close)d.close();d.remove()},echap=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();fin()}};
  d.onclose=fin;
  d.onclick=e=>{
   const b=e.target.closest('button');if(!b||!d.isConnected||performance.now()-t0<350)return;
   fin();
   if(b.value!=='yes'||!active()||!(sv.gems>=price))return;
   sv.gems-=price;sv.sim=(sv.sim||0)+n;
   finish('+'+label(n))
  };
  if(d.showModal)d.showModal();
  else{d.classList.add('simple');addEventListener('keydown',echap,true);d.querySelector('[value=no]').focus()}
 }
 return {view,offer}
})();
