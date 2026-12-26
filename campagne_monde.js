/* Campagne. Les six bornes restent aux coordonnées du jeu. Tous les reliefs
   sont reconstruits avec la vue, sans cache de textures ou minuterie externe. */
(()=>{
 'use strict';
 const TAU=Math.PI*2;
 function build(T3,map,biome,world,detail,lastStage){
  const T=window.THREE,theme=T3.theme;
  const nodes=map.nodes.filter((n,i)=>world*6+i<lastStage);
  if(!nodes.length)return;
  let seed=(world+31)*17389;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const low=detail<.8||window.matchMedia('(pointer:coarse)').matches;
  const lava=biome==='volcan',ice=biome==='glacier',night=biome==='nuit',
    beach=biome==='plage',sky=biome==='cieux',green=biome==='foret'||sky;
  const color=c=>new T.Color(c),tone=(c,k)=>c.clone().multiplyScalar(k);
  const high=color(theme.tc[1]),stone=color(theme.tc[2]),ash=color(theme.g.g[2]),
   trim=color(theme.g.g[0]),dark=tone(ash,.59),spark=color(theme.g.ring),
   roof=color(lava?'#4b2731':ice?'#305074':night?'#443560':green?'#205047':'#753d3c'),
   banner=color(lava?'#a43316':ice?'#195487':night?'#593590':sky?'#aa3b68':beach?'#167376':'#39754b');
  const rock=stone.clone().lerp(ash,.34),cap=ice?color('#e3f3ff'):green?high:color(theme.tc[0]);
  // Trois lots statiques : roches et flore, pierre taillée, lueurs.
  const batch=()=>({p:[],c:[]}),land=batch(),city=batch(),light=batch();
  function tri(b,a,d,e,c){
   b.p.push(...a,...d,...e);
   for(let j=0;j<3;j++)b.c.push(c.r,c.g,c.b);
  }
  function quad(b,a,d,e,f,c){tri(b,a,d,e,c);tri(b,a,e,f,c)}
  function ring(x,y,z,r,n,angle=0,rough=0){
   const row=[];
   for(let i=0;i<n;i++){
    const a=angle+i*TAU/n,w=r*(1+rough*(rand()-.5));
    row.push([x+w*Math.cos(a),y+rough*(rand()-.5)*.24,z+w*Math.sin(a)]);
   }
   return row;
  }
  function wall(b,base,top,c,variation=.13){
   for(let i=0;i<base.length;i++){
    const j=(i+1)%base.length;
    quad(b,base[i],top[i],top[j],base[j],tone(c,1+variation*(rand()-.5)));
   }
  }
  function disc(b,row,x,y,z,c){
   for(let i=0;i<row.length;i++)tri(b,row[i],[x,y,z],row[(i+1)%row.length],c);
  }
  function solid(b,x,y,z,r,h,c,n=8,r2=r,a=0){
   const top=ring(x,y+h,z,r2,n,a);
   wall(b,ring(x,y,z,r,n,a),top,c);disc(b,top,x,y+h,z,c);
  }
  function outcrop(x,y,z,r,h){
   const a=rand()*6,n=low?5:7,k=.36+rand()*.45;
   const top=ring(x+r*.16,y+h,z,r*k,n,a+.1,.33);
   wall(land,ring(x,y,z,r,n,a,.25),top,tone(rock,.7+rand()*.48),.43);
   disc(land,top,x,y+h+.09*r,z,tone(cap,.83+rand()*.21));
  }
  function tuft(x,y,z,h){
   for(let i=0;i<4;i++){
    const a=rand()*TAU,u=Math.cos(a),v=Math.sin(a),w=.135*h;
    tri(land,[x-w*v,y,z+w*u],[x+w*v,y,z-w*u],
     [x+u*h*.6,y+h*(.46+rand()*.68),z+v*h*.6],tone(high,.58+rand()*.86));
   }
  }
  function fir(x,y,z,h){
   solid(land,x,y,z,h*.072,h*.72,dark,5,h*.03);
   for(let k=0;k<3;k++){
    const r=h*(.28-k*.044),base=y+h*(.14+k*.205);
    const needles=ring(x,base,z,r,7,k,.38);
    disc(land,needles,x,base+.43*h,z,tone(roof,.8+k*.24));
    if(ice)disc(land,ring(x,base+.105*h,z,r*.8,7,k,.23),x,base+.455*h,z,cap);
   }
  }
  function crystal(x,y,z,h){
   const a=rand()*6,r=h*.13,s=ring(x+h*.11,y+h*.67,z,r*.91,5,a);
   wall(land,ring(x,y,z,r,5,a),s,roof,.6);
   disc(land,s,x+h*.16,y+h,z,spark);
   tri(light,s[0],[x+h*.16,y+h,z],s[1],spark);
  }
  function flank(x,z,h){
   if(green||ice)fir(x,-.3,z,h);
   else if(beach)tuft(x,-.29,z,h*.56);
   else crystal(x,-.34,z,h);
  }
  // Les couronnes rocheuses terminent les socles au niveau de l'eau.
  // Dégager l'entrée et la sortie de chaque pont pour la formation des dragons.
  const flags=[];
  nodes.forEach(({x,z,r},i)=>{
   const angle=rand()*6,n=low?16:26;
   const rim=ring(x,-.18,z,r*1.17,n,angle,.17);
   const bank=ring(x,-.66,z,r*1.34,n,angle,.23);
   wall(land,ring(x,-1.84,z,r*1.42,n,angle,.22),bank,ash,.5);
   wall(land,bank,rim,rock,.46);
   wall(land,rim,ring(x,-.06,z,r*.94,n,angle),cap,.35);
   const exits=[nodes[i-1],nodes[i+1]].filter(Boolean).map(p=>Math.atan2(p.z-z,p.x-x));
   let flag=false;
   for(let j=0;j<n;j++){
    const a=angle+j*TAU/n,u=Math.cos(a),v=Math.sin(a);
    if(exits.some(way=>Math.cos(a-way)>.85))continue;
    const px=x+r*1.1*u,pz=z+r*1.1*v;
    outcrop(px,-.53,pz,.17+rand()*.32,.36+rand()*.31);
    if(!flag&&v<-.3){
     solid(city,px,-.32,pz,.09,2.4,dark,6,.037);
     solid(light,px,2.06,pz,.082,.19,spark,5,.004);
     flags.push([px,pz,i]);
     flag=true;
    }else if(j%3===0)flank(px,pz,.45+rand()*.94);
    else if(green||beach)tuft(px,-.19,pz,.21+rand()*.33);
    // Marqueterie sur la bordure intérieure du dallage.
    const sx=x+r*.574*u,sz=z+r*.574*v;
    quad(city,[sx-u*.16,.024,sz-v*.16],[sx+v*.046,.024,sz-u*.046],
     [sx+u*.14,.024,sz+v*.14],[sx-v*.046,.024,sz+u*.046],trim);
   }
  });
  // Cordages suspendus et rivets dans les lattes.
  for(let i=1;i<nodes.length;i++){
   const a=nodes[i-1],b=nodes[i],len=Math.hypot(b.x-a.x,b.z-a.z);
   const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len,lo=a.r*.93,hi=len-b.r*.93;
   const spans=Math.max(1,Math.round((hi-lo)/2.4));
   for(const side of [-1,1]){
    let prev=null;
    for(let j=0;j<=spans*8;j++){
     const t=j/(spans*8),s=lo+(hi-lo)*t,x=a.x+dx*s-dz*.62*side,z=a.z+dz*s+dx*.62*side;
     const y=.42-.06*Math.sin(t*Math.PI)-.21*Math.sin((j%8)*Math.PI/8);
     const tip=[x,y,z],bot=[x,y-.034,z];
     if(prev)quad(city,prev[0],prev[1],bot,tip,trim);
     if(j%8===0)solid(light,x,.786-.06*Math.sin(t*Math.PI),z,.065,.09,spark,5,.038);
     prev=[tip,bot];
    }
    if(!low)for(let s=lo;s<=hi;s+=.4){
     const y=.003-.06*Math.sin(Math.PI*(s-lo)/(hi-lo));
     solid(city,a.x+dx*s-dz*.425*side,y,a.z+dz*s+dx*.425*side,.034,.016,dark,5);
    }
   }
  }
  // Relief périphérique et massifs lointains : laisser libre le couloir de la caméra.
  const count=low?22:47;
  for(let i=0;i<count;i++){
   const a=(i+rand()*.8)*TAU/count,r=13.8+rand()*7.8,x=r*Math.cos(a),z=r*Math.sin(a);
   if(nodes.some(p=>Math.hypot(p.x-x,p.z-z)<p.r+2.35))continue;
   const h=.1+rand()*1.62,width=.8+rand()*1.5;
   outcrop(x,-2.36,z,width,h+2.36);
   for(let j=0;j<(low?2:4);j++){
    const b=a+j*2.39,d=width*(.57+rand()*.61);
    outcrop(x+Math.cos(b)*d,-2.3,z+Math.sin(b)*d,width*(.3+rand()*.56),1.27+rand()*(h+.74));
   }
   if(rand()>.15){
    if(green||ice)fir(x,h-.16,z,.77+rand()*1.86);
    else if(!beach)crystal(x,h-.18,z,.46+rand()*1.51);
   }
  }
  function tower(x,z,y,h,r,peak){
   const n=8,a=Math.PI/n;
   solid(city,x,y,z,r*1.19,h*.21,ash,n,r,a);
   solid(city,x,y+h*.2,z,r,h*.76,stone,n,r*.87,a);
   for(const t of [.22,.80,.935])solid(city,x,y+h*t,z,r*1.056,.13,trim,n,r*1.06,a);
   for(let j=0;j<n;j++){
    const q=j*TAU/n,u=Math.cos(q),v=Math.sin(q);
    const px=x+r*.88*u,pz=z+r*.88*v;
    if(j%2===0){
     solid(city,x+r*u,y,z+r*v,.2*r,h*.58,ash,5,r*.14);
     solid(city,x+r*u,y+h*.56,z+r*v,.22*r,.15,trim,5,r*.14);
    }
    solid(city,px,y+h*.94,pz,.172,.34,stone,5);
    solid(light,px,y+h*.615,pz,.077,h*.124,spark,4);
   }
   if(peak){
    for(let tier=0;tier<3;tier++){
     const w=1-tier*.31;
     solid(city,x,y+h*.955+tier*.9*r,z,r*w,r*.92,roof,n,r*(w-.335),a);
     solid(city,x,y+h*.955+tier*.9*r,z,r*(w+.025),.08,ash,n,r*w,a);
    }
    solid(light,x,y+h*.955+r*2.7,z,.066,.52,spark,5,.01);
   }
  }
  // Le donjon marque la fin du chemin sans empiéter sur le gardien.
  const goal=nodes[nodes.length-1],dir=Math.atan2(goal.z,goal.x);
  const ux=Math.cos(dir),uz=Math.sin(dir);
  for(let j=-2;j<=2;j++){
   const x=ux*(18.5-Math.abs(j)*.85)-uz*j*2.15,z=uz*(18.5-Math.abs(j)*.85)+ux*j*2.15;
   outcrop(x,-2.65,z,2.4,3.54);
   tower(x,z,.65,(j===0?8.2:Math.abs(j)===1?5.4:3.75)+rand(),j===0?1.52:1.04,j===0||Math.abs(j)===2);
  }
  for(let i=0;i<(low?4:7);i++){
   const a=dir+1+i*4.3/(low?4:7),x=Math.cos(a)*21,z=Math.sin(a)*21;
   tower(x,z,-2,4.7+rand()*4,.85+rand()*.62,i%3===0);
  }
  function mesh(b,name,lit){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
   g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
   if(!lit)g.computeVertexNormals();
   const opts={side:T.DoubleSide,vertexColors:true};
   const m=new T.Mesh(g,lit?new T.MeshBasicMaterial({...opts,toneMapped:false}):new T.MeshStandardMaterial({...opts,roughness:.89,envMapIntensity:.35}));
   m.name=name;m.receiveShadow=!lit;m.castShadow=!lit&&!low;
   T3.view.add(m);return m;
  }
  mesh(land,'Rives du chapitre',false);mesh(city,'Veilleurs du col',false);mesh(light,'Veilleuses',true);
  const cloth=batch(),wind=[];
  for(const [x,z,id] of flags){
   for(let i=0;i<9;i++){
    const edge=(u,k)=>[x+u*.77,2.01-k*(.46-.18*u)-(u===1?.06:0),z];
    const l=i/9,r=(i+1)/9;
    quad(cloth,edge(l,0),edge(l,1),edge(r,1),edge(r,0),i===1||i===7?spark:banner);
    for(const u of [l,l,r,l,r,r])wind.push([u,id,z]);
   }
  }
  // Les oiseaux partagent le même lot dynamique que les fanions.
  const flock=low?3:6,birdStart=cloth.p.length/3,ink=tone(ash,.37);
  for(let i=0;i<flock*4;i++)tri(cloth,[0,0,0],[0,0,0],[0,0,0],ink);
  const mat=mesh(cloth,'Fanions et vol migratoire',true);mat.frustumCulled=false;
  const points=mat.geometry.attributes.position;
  T3.envAnim.push(t=>{
   for(let i=0;i<wind.length;i++){
    const [u,id,z]=wind[i];points.setZ(i,z+u*.124*Math.sin(u*7-t*4.2+id));
   }
   for(let i=0;i<flock;i++){
    const a=world+t*.172-i*.084,r=21+(i%2?1:-1)*i*.68,u=Math.cos(a),v=Math.sin(a);
    const x=r*u,y=6.7+Math.sin(a*3+i*.9)*.74+i*.35,z=r*v,beat=Math.sin(t*5.25+i);
    let k=birdStart+12*i;
    for(let s=-1;s<=1;s+=2){
     const set=(w,h,l)=>points.setXYZ(k++,x+u*w*s-v*l,y+h,z+v*w*s+u*l);
     set(0,0,.114);set(.24,.09+beat*.1,.024);set(0,.01,-.16);
     set(.24,.09+beat*.1,.024);set(.57,.066+beat*.25,-.15);set(0,.01,-.16);
    }
   }
   points.needsUpdate=true;
  });
 }
 window.CampagneMonde={build};
})();
