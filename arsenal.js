/* Shared inventory and roster controls. Source buttons keep their game handlers. */
(() => {
 'use strict';
 let get,lastPick,vu=null;
 const states=new Map(), str=v=>String(v??''), fold=v=>str(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/œ/g,'oe'),
 escape=v=>str(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 cmp=new Intl.Collator('fr',{numeric:true,sensitivity:'base'}).compare;
 const choices=(pairs,value)=>pairs.map(([k,t])=>`<option value="${escape(k)}" ${str(k)===str(value)?'selected':''}>${escape(t)}</option>`).join('');
 const listSelector='[data-atlas],.pick,.evt-picks,.tui-grid,.eq-list,.eq-strip,.atl-list';
 const dragons=[['power','Puissance'],['level','Niveau'],['stars','Étoiles'],['rarity','Rareté'],['element','Élément'],['role','Rôle'],['name','Nom'],['selected','Sélection']];
 const svg='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="M15 15L22 22"/></svg>';
 function mount(grid){
  if(!grid.isConnected||grid.dataset.boundAtlas)return;
  const first=grid.querySelector('button.pk,.evt-pk,.tui-card,.eq-pp');
  let kind=grid.dataset.atlas;
  if(!kind){
   if(grid.matches('.atl-list'))kind=grid.querySelector('.atl-it')?'upgrade':grid.querySelector('.atl-has')?'sets':'sources';
   else if(grid.matches('.eq-list'))kind='gear';
   else if(grid.matches('.eq-strip'))kind='strip';
   else if(grid.matches('.tui-grid'))kind='modal';
   else if(first)kind=['team','pvp','cld','cla'].find(k=>first.dataset[k])||({'tit':'titan','evt':'event','xt':'xt','tt':'tt'})[(first.dataset.x||'').split(':')[0]];
  }
  if(!kind)return;
  if(kind==='modal'&&!grid.children.length)return;
  const sv=get('SV'),by=get('byId'),pw=get('pOwn'),els=get('ELS'),rar=get('RARS');
  if(!sv||!by)return;
  const gear=['gear','upgrade'].includes(kind), material=['sets','sources','forge'].includes(kind),dragon=!gear&&!material;
  const select=dragon&&!['collection','strip','modal','draft'].includes(kind);
  const items=Array.from(grid.children).filter(el=>el.matches('.dcard,.pk,.evt-pk,.tui-card,.eq-it,.eq-pp,.atl-row,.atl-it,.sh-card'));
  if(!items.length&&kind!=='gear')return;
  grid.dataset.boundAtlas=kind;
  const key=kind+':'+(kind==='modal'?'':get('S')?.screen||'');
  const st=states.get(key)||{q:'',sort:'',rev:false};
  states.set(key,st);

  const gearMap=gear?new Map(sv.gear.map(g=>[g.i,g])):null;
  const rows=items.map((el,index)=>{
   const d=el.dataset,selected=+(el.classList.contains('on')||!!el.querySelector('.inteam'));
   if(dragon){
    const id=d.draft||d.team||d.pvp||d.cld||d.cla||d.tuiPick||d.x?.split(':').pop()||el.querySelector('[data-view]')?.dataset.view;
    const c=by(id),o=sv.owned[id];
    if(!c)return null;
    const P=window.Pouvoirs,role=P?.ROLES?.[P.ROLE?.[id]]?.n||c.cls||'',element=els[c.el]?.n||c.el,rarity='CREL'.indexOf(c.rar),name=c.name;
    el.style.setProperty('--tone',els[c.el]?.c||'#90e1dd');
    el.style.setProperty('--rank',rar[c.rar]?.c||'#f1cf8e');
    if(lastPick?.id===id&&performance.now()-lastPick.t<520&&selected){
     el.classList.add('ax-pulse');
     animate(el);
    }
    if(el.matches('.pk,.evt-pk,.tui-card')){
     el.setAttribute('aria-pressed',String(!!selected));
     const meta=document.createElement('span');meta.className='ax-meta';const rn=rar[c.rar]?.n;if(rn&&role){const i=document.createElement('i');i.textContent=rn+' · ';meta.append(i,role)}else meta.textContent=rn||role;el.append(meta);
    }
    return {el,id,name,role,element,rarity,selected,level:o?.l||0,stars:o?.s||0,power:o?(+d.pw||pw(id)):0,owned:o?'Acquis':'Verrouillé',text:[name,role,c.cls,c.role,element,rar[c.rar]?.n,c.basic?.n,c.special?.n,c.ult?.n].join(' ')};
   }
   const name=el.querySelector('h3,b')?.textContent||el.textContent;
   if(gear){
    const g=gearMap.get(+d.x.split(':').pop());if(!g)return null;
    const wearer=g.on?by(g.on)?.name:'';
    return {el,name,index,level:g.l||0,rarity:g.r,qty:sv.fr?.[g.t]||0,status:wearer?'Équipé':'Libre',text:el.textContent+' '+wearer+' '+(get('gname')?.(g)||'')};
   }
   const qty=+(d.qty||0);
   return {el,name,index,qty,status:kind==='sources'?(el.querySelector('button:disabled')?'Verrouillé':'Accessible'):kind==='forge'?(qty>=10?'Prêt à forger':'Incomplet'):(el.classList.contains('mien')?'Équipe':'Autres'),text:el.textContent};
  }).filter(Boolean);
  rows.forEach(r=>r.text=fold(r.text));
  const order=kind==='draft'?dragons.filter(([k])=>['role','rarity','element','name'].includes(k)):dragon?dragons:[['index',gear?'Tri du jeu':'Recommandé'],['name','Nom'],...(kind==='sources'?[]:[['qty','Fragments']]),...(gear?[['rarity','Rareté'],['level','Niveau']]:[])];
  const bar=document.createElement('div');bar.className='ax-bar ax-'+kind;bar.dataset.k=key;
  /* v322 (demande de Tristan) : les icônes d'éléments cherchent dans la liste, elles ne composent plus l'équipe ; toucher la même icône montre de nouveau tout */
  const camps=dragon?Object.entries(els).map(([k,e])=>({k,n:e.n,c:e.c,nb:rows.filter(r=>r.element===e.n).length})):[];
  if(st.element&&!camps.some(x=>x.nb&&x.n===st.element))st.element='';
  const icones=camps.filter(x=>x.nb).length>1?`<span class="ax-els" role="group" aria-label="Chercher par élément">${camps.map(x=>`<button type="button" class="ax-el" data-axel="${escape(x.n)}" style="--ec:${x.c}" title="${escape(x.n)} (${x.nb})" aria-label="${escape(x.n)}"${x.nb?'':' disabled'}><img src="img/icons/el_${x.k}.webp?v=296" alt="" draggable="false"></button>`).join('')}</span>`:'';
  const facet=(k,label,options)=>`<select aria-label="${label}" data-ax="${k}">${choices([['',label],...options],st[k])}</select>`;
  const unique=(k,label)=>facet(k,label,[...new Set(rows.map(r=>r[k]).filter(Boolean))].sort(cmp).map(t=>[t,t]));
  bar.innerHTML=`<label class="ax-field">${svg}<input aria-label="Recherche" autocomplete="off" type="search" placeholder="${dragon?'Dragon, rôle, sort…':gear?'Module, bonus, porteur…':'Série, bonus, lieu…'}" value="${escape(st.q)}" data-ax="q"></label>
   ${dragon?icones+facet('rarity','Raretés',Array.from('CREL',(c,i)=>[i,rar[c]?.n||c]))+unique('role','Rôles')+(kind==='collection'?unique('owned','Possession'):''):unique('status','Statut')}
   <select data-ax="sort" aria-label="Trier par">${choices(order,st.sort)}</select>
   <button type="button" data-dir title="Inverser le tri" aria-label="Inverser le tri"></button><button type="button" data-reset title="Effacer les filtres">Effacer</button>
   <output aria-live="polite"></output>`;
  grid.before(bar);
  const msg=document.createElement('p');msg.className='ax-empty';msg.textContent='Aucun résultat. Essaie un autre filtre.';grid.before(msg);
  if(select&&kind!=='team'){
   const edit=document.createElement('button');edit.type='button';edit.className='ax-open';edit.textContent='Mes équipes';
   edit.onclick=()=>editor(kind,rows,grid);bar.append(edit);
  }
  function apply(user){
   const sort=st.sort||order[0][0],desc=['power','stars','level','rarity','selected','qty'].includes(sort);
   const words=fold(st.q).trim().split(/\s+/);
   const sorted=rows.slice().sort((a,b)=>{
    const delta=typeof a[sort]==='number'?a[sort]-b[sort]:cmp(a[sort],b[sort]);
    return (st.rev?-1:1)*(desc?-1:1)*delta;
   });
   let n=0;
   sorted.forEach((r,i)=>{
    const visible=words.every(q=>r.text.includes(q))&&['element','rarity','role','owned','status'].every(k=>!st[k]||str(r[k])===st[k]);
    r.el.classList.toggle('ax-out',!visible&&!(kind==='strip'&&r.selected));r.el.style.order=i;if(visible)n++;
   });
   bar.querySelector('output').textContent=n+' / '+rows.length;
   for(const b of bar.querySelectorAll('[data-axel]')){const on=b.dataset.axel===st.element;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))}
   bar.querySelector('[data-dir]').textContent=desc!==st.rev?'↓':'↑';
   msg.hidden=!!n||!rows.length;
   if(user){grid.scrollTop=0;grid.scrollLeft=0;animate(grid)}
  }
  for(const field of bar.querySelectorAll('select')){
   const k=field.dataset.ax;
   if(k!=='sort'&&field.value!==st[k])st[k]=field.value;
  }
  bar.oninput=e=>{const k=e.target.dataset.ax;if(!k)return;st[k]=e.target.value;if(k==='sort')st.rev=false;apply(true)};
  for(const b of bar.querySelectorAll('[data-axel]'))b.onclick=()=>{st.element=st.element===b.dataset.axel?'':b.dataset.axel;apply(true)};
  bar.querySelector('[data-dir]').onclick=()=>{st.rev=!st.rev;apply(true)};
  bar.querySelector('[data-reset]').onclick=()=>{
   for(const k of Object.keys(st))st[k]='';st.rev=false;
   for(const field of bar.querySelectorAll('select,input')){if(field.tagName==='SELECT')field.selectedIndex=0;else field.value=''}
   apply(true);
  };
  if(kind==='gear'){const p=grid.closest('.eq-inv')?.querySelector('.eq-cnt'),s=p?.querySelector('span');if(s)p.replaceChildren(s)}
  apply(false);
 }
 function editor(kind,rows,grid){
  const sv=get('SV'),s=get('S');
  const eligible=rows.filter(r=>!r.el.matches('.ko,.ti-pris')).map(r=>r.id);
  const max=+grid.dataset.capacity||5;
  TeamUI.ouvrir({list:(grid.dataset.lineup||'').split(',').filter(Boolean),max,eligible,
   title:'Mes équipes',onApply:chosen=>{
    if(kind==='cld'||kind==='cla')return Classement.applyRoster(kind,chosen);
    if(kind==='event')return Evenements.applyRoster(chosen);
    if(kind==='titan')return Titans.applyRoster(chosen);
    if(kind==='pvp')sv[max===5?'pvp5':'pvp']=chosen;
    else if(kind==='xt'||kind==='tt')s[kind]=chosen;
    else return;
    if(kind==='pvp')get('save')();
    get('render')();
   }});
 }
 function animate(el){
  if(el?.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
   el.animate([{opacity:.75,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:195,easing:'cubic-bezier(.16,1,.3,1)'});
 }
 /* un écran redessiné perd sa barre : on note le champ en cours de saisie, le curseur et le défilement, puis on les rend */
 function avant(){
  vu=new Map();
  for(const bar of document.querySelectorAll('.ax-bar[data-k]')){
   const f=document.activeElement,k=bar.contains(f)?f.dataset.ax:'';
   vu.set(bar.dataset.k,{x:bar.scrollLeft,k,a:k==='q'?f.selectionStart:0,b:k==='q'?f.selectionEnd:0});
  }
 }
 function pose(root){
  if(!get||!root)return;
  root.querySelectorAll(listSelector).forEach(sur);
  if(vu&&vu.size)for(const bar of root.querySelectorAll('.ax-bar[data-k]')){
   const o=vu.get(bar.dataset.k);if(!o)continue;
   if(o.x)bar.scrollLeft=o.x;
   const f=o.k&&bar.querySelector(`[data-ax="${o.k}"]`);
   if(f&&(!document.activeElement||document.activeElement===document.body)){
    f.focus({preventScroll:true});
    if(o.k==='q')try{f.setSelectionRange(o.a,o.b)}catch(e){}
   }
  }
  vu=null;
 }
 /* une liste en panne ne doit pas empêcher les suivantes d'avoir leur barre, ni l'écran de s'afficher */
 function sur(grid){try{mount(grid)}catch(e){console.warn('Arsenal :',e)}}
 function init(reader){
  get=reader;
  const scan=node=>{
   if(node.nodeType!==1||!node.isConnected)return;
   if(!node.childElementCount)return;
   if(node.matches(listSelector))sur(node);
   node.querySelectorAll(listSelector).forEach(sur);
  };
  document.addEventListener('click',e=>{
   const b=e.target.closest?.('[data-bound-atlas] button');
   if(!b)return;
   const d=b.dataset;
   lastPick={id:d.team||d.pvp||d.cld||d.cla||d.tuiPick||d.x?.split(':').pop(),t:performance.now()};
  },true);
  scan(document.body);
  new MutationObserver(records=>{
   for(const rec of records)for(const el of rec.addedNodes)scan(el);
  }).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&document.getElementById('tui-mod')){e.stopPropagation();TeamUI.fermer()}
  },true);
 }
 window.Arsenal={init,avant,pose,animate,clearModal:()=>states.delete('modal:')};
})();
