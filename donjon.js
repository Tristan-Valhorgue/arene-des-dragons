/* Arène des Dragons — le Donjon en 3D (fichier à part, branché par essais/patch_donjon.py).
   Trois choses :
   1) un lieu sur la carte d'accueil : la Porte du Donjon (Donjon.hub, appelé par hubEnter) ;
   2) l'écran du Donjon : un puits en spirale qui descend dans la roche, un palier par étage, avec sa porte scellée,
      son boss et ses trois gardiens (les vrais modèles du jeu), torches, braseros, chaînes, poussière et brume.
      Seuls l'étage regardé et ses deux voisins sont construits ; tout est jeté en quittant l'écran ;
   3) la salle de combat du Donjon (Donjon.salle, appelé par buildEnv quand le décor demandé est 'donjon').
   Aucune règle ni aucun chiffre du jeu n'est changé ici : djDef, startDj, finishDj restent ceux d'index.html.
   Kit d'objets Blender facultatif : models/donjon.glb (pilier_a, pilier_b, arche, porte, torche, brasero, chaine, statue,
   dalle_a, dalle_b, coffre, grille, escalier, ossements). Tant qu'il manque, tout est dessiné en code.
   Sans ce fichier, le jeu garde son écran de donjon d'avant (liste) et le décor « nuit » en combat. */
(()=>{
'use strict';
if(!window.THREE)return;
const T=THREE,PI=Math.PI,V3=T.Vector3;
let B=null;
/* ---------- géométrie du puits : un palier par étage, le long d'une spirale ---------- */
let NF=30;const AST=1.5,DY=5.5,RL=11,RW=15.5,Y0=62;   // étages (3 profondeurs de 10), pas d'angle, hauteur d'un étage, rayon des paliers, rayon du puits, hauteur du 1er étage
const ang=s=>-(s-1)*AST,hy=s=>Y0-(s-1)*DY;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,k)=>a+(b-a)*k,sm=e=>e*e*(3-2*e),eo=e=>1-(1-e)*(1-e),ei=e=>e*e,rd=(a,b)=>a+Math.random()*(b-a);
const GEANT=f=>f%5===0;
/* ---------- les trois profondeurs (étages 1 à 10 : ceux d'index.html, inchangés ; 11 à 30 : ici) ---------- */
const PROF=[
 {n:'Les Cryptes scellées',c:'#ffd166',fog:'#0a0810'},
 {n:'Les Forges englouties',c:'#ff7a3a',fog:'#1c0a06'},
 {n:'L’Abîme sans étoiles',c:'#8fa8ff',fog:'#04061a'}];
const prof=f=>clamp(Math.ceil(f/10),1,3)-1;
/* réglages des étages 11 à 30 (validés par les simulations, voir essais/titans/) */
const DREG={L0:100,Lp:2.5,hx0:2,hxp:.06,ax0:1.5,axp:.025,gh:6.6,ghp:.12,eh:3.2,
 /* Même barème de médailles si donjon_rework.js est absent. */
 medal:f=>GEANT(f)?({15:32,20:40,25:48,30:60})[f]:5+Math.ceil(f/2),
 first:f=>({pearl:20+10*f,gold:300*f,gems:6+Math.floor((f-10)/4),fr:6+f,sim:3,medal:DREG.medal(f)}),
 again:f=>({pearl:5+Math.round((f-10)/2),gold:60*f,gems:0,fr:3,sim:0,medal:0})};
const DB2=['golem','manticore','troll','griffon','kaldera','basilic','sarn','ogre','paladin','leviathan',
 'necro','sentinelle','yeti','panthere','gaia','orquechef','griffon','mage','celeste','erebe'];
const DG2=[['salamandre','forban','chamane'],['hyene','berserker','sorciere'],['orque','givreux','pretresse'],['aigle','lancier','mage'],['salamandre','golem','chevalier'],
 ['cobra','crocodile','assassin'],['harpon','forban','sorciere'],['berserker','troll','chamane'],['chevalier','lancier','pretresse'],['crocodile','harpon','sarn'],
 ['squelette','chauvesouris','sorciere'],['golem','mage','chasseur'],['givreux','loup','mammouth'],['tigre','assassin','corbeau'],['moussu','ours','pretresse'],
 ['orque','berserker','chamane'],['aigle','manticore','lancier'],['necro','sorciere','sentinelle'],['paladin','pretresse','griffon'],['necro','assassin','manticore']];
function def(f){
 if(!(f>10&&f<=NF))return null;const R=DREG,i=f-11,L=Math.round(R.L0+R.Lp*(f-10)),g=GEANT(f),hx=R.hx0+R.hxp*(f-10),ax=R.ax0+R.axp*(f-10),b=DB2[i];
 return{f,L,boss:b,giant:g,waves:[DG2[i].map((id,k)=>({id,l:L,k:k+1,hx,ax})),[g?{id:b,l:L,giant:true,gh:R.gh+R.ghp*(f-10),ax,k:99}:{id:b,l:L,boss:true,eh:R.eh,hx,ax:ax+.1,k:98}]],
  caps:['Les gardiens',(B&&B.byId(b)||{name:b}).name],first:R.first(f),again:R.again(f),tier:3};
}
/* couleur des flammes et des sceaux : chaque profondeur a sa lumière (or, braise, glace bleue), plus étrange aux étages des géants */
const TEINTE=f=>f>20?(f===30?{feu:'#ff3a6a',sc:'#ffb0c8',br:'#1a0412'}:f===25?{feu:'#b48cff',sc:'#e0d0ff',br:'#100a26'}:{feu:'#6a9cff',sc:'#c8d8ff',br:'#060a1e'})
 :f>10?(f===20?{feu:'#ff3a1a',sc:'#ffc070',br:'#2c0804'}:f===15?{feu:'#ffb020',sc:'#ffe08a',br:'#2a1404'}:{feu:'#ff6a1e',sc:'#ffb070',br:'#260c06'})
 :f===10?{feu:'#d68cff',sc:'#f0c8ff',br:'#24123a'}:f>=6?{feu:'#5fe8c8',sc:'#a8ffe8',br:'#0c2426'}:f===5?{feu:'#ff5a2a',sc:'#ffb07a',br:'#34120e'}:{feu:'#ff9a3c',sc:'#ffd166',br:'#26180f'};
const ROM=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX','XXI','XXII','XXIII','XXIV','XXV','XXVI','XXVII','XXVIII','XXIX','XXX'];
const E={live:false,gen:0,root:null,f:1,s:1,sT:1,fl:{},segs:{},kov:{},tw:[],cam:null,skip:0,cine:0,pend:null,recap:null,msg:null,prev:'',w:0,h:0,ox:0,oy:0,M:null,Mset:null,drag:null,pl:null,wheel:0};
const scelle=f=>f>20&&(B.SV.dj|0)<=20&&(B.SV.histStage|0)<100;
const kindOf=f=>{if(scelle(f))return 'lock';if(E.kov[f])return E.kov[f];const cl=B.SV.dj||0;return f<=cl?'done':f===cl+1?'cur':'lock'};
const equipe=()=>B.SV.team.filter(id=>B.SV.owned[id]).slice(0,5);
const CIBLE={done:{open:1,lit:.8,seal:.16,gold:1,ground:0,bar:0,dark:0,vg:.55},cur:{open:0,lit:1,seal:1,gold:1,ground:1,bar:0,dark:0,vg:0},lock:{open:0,lit:.1,seal:.45,gold:0,ground:.3,bar:1,dark:.82,vg:0}};

/* ---------- textures dessinées une fois (gardées pour toute la partie) ---------- */
const TX={};
const _mm=window.matchMedia&&window.matchMedia('(pointer:coarse)');
const PETIT=!!((_mm&&_mm.matches)||(typeof screen!=='undefined'&&Math.min(screen.width,screen.height)<700));
const hh=(a,b)=>{let h=(Math.imul(a,374761393)+Math.imul(b,668265263))|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296};
const sst=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const nv=(x,y,m,s)=>{const xi=x|0,yi=y|0,fx=x-xi,fy=y-yi,ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy),x0=xi&m,x1=(x0+1)&m,y0=yi&m,y1=(y0+1)&m;return lerp(lerp(hh(x0+s,y0+s),hh(x1+s,y0+s),ux),lerp(hh(x0+s,y1+s),hh(x1+s,y1+s),ux),uy)};
function runeDraw(x,s,anneau){
 const c=s/2,R=s*.46,ci=r=>{x.beginPath();x.arc(0,0,r,0,2*PI);x.stroke()};
 x.translate(c,c);x.strokeStyle=x.fillStyle='#fff';x.lineCap=x.lineJoin='round';x.shadowColor='#fff';x.shadowBlur=s*.02;
 x.lineWidth=s*.015;ci(R);x.lineWidth=s*.007;ci(R*.91);ci(anneau?R*.79:R*.62);if(!anneau){x.lineWidth=s*.0035;ci(R*.955)}
 const n=anneau?40:24,ro=anneau?R*.85:R*.765,L=anneau?R*.036:R*.1;
 for(let i=0;i<n;i++){x.save();x.rotate(i/n*2*PI);x.translate(0,-ro);const g=(hh(i,anneau?3:7)*16)|0;x.lineWidth=s*(anneau?.0045:.0095);x.beginPath();
  x.moveTo(0,-L);x.lineTo(0,L);if(g&1){x.moveTo(0,-L);x.lineTo(L*.7,-L*.3)}if(g&2){x.moveTo(0,0);x.lineTo(-L*.7,L*.4)}if(g&4){x.moveTo(0,L*.3);x.lineTo(L*.6,L)}if(g&8){x.moveTo(-L*.5,-L*.6);x.lineTo(L*.5,-L*.6)}x.stroke();
  x.translate(0,L*1.35);x.beginPath();x.arc(0,0,s*(anneau?.0022:.0032),0,2*PI);x.fill();x.restore()}
 if(anneau){x.lineWidth=s*.0045;for(let i=0;i<12;i++){x.save();x.rotate(i/12*2*PI);x.beginPath();x.moveTo(0,-R*.79);x.lineTo(0,-R*.71);x.stroke();x.beginPath();x.moveTo(0,-R*.94);x.lineTo(R*.016,-R*.91);x.lineTo(0,-R*.88);x.lineTo(-R*.016,-R*.91);x.closePath();x.fill();x.restore()}return}
 x.lineWidth=s*.011;x.beginPath();for(let i=0;i<=7;i++){const a=-PI/2+i*3*2*PI/7;x.lineTo(Math.cos(a)*R*.6,Math.sin(a)*R*.6)}x.stroke();
 x.lineWidth=s*.004;ci(R*.34);
 x.lineWidth=s*.015;x.beginPath();x.moveTo(-R*.3,0);x.quadraticCurveTo(0,-R*.27,R*.3,0);x.quadraticCurveTo(0,R*.27,-R*.3,0);x.stroke();
 x.beginPath();x.ellipse(0,0,R*.045,R*.13,0,0,2*PI);x.fill();
}
function textures(){
 if(TX.ok)return;
 const SZ=PETIT?512:1024;
 TX.brick=B.heightMaps(SZ,(u,v)=>{const n1=nv(u*16,v*16,15,0),n2=nv(u*64,v*64,63,131),n3=nv(u*256,v*256,255,317),y=v*8,r=y|0,x=u*4+(r&1)*.5,c=x|0,fx=x-c,fy=y-r,ed=Math.min(Math.min(fx,1-fx)*2,Math.min(fy,1-fy))+(n1-.5)*.055+(n2-.5)*.028,k=sst(.038,.105,ed),mor=.03+.07*n3+.03*n2,pit=Math.max(0,.3-n2)*.26,chip=sst(.05,.12,ed)*(1-sst(.12,.25,ed))*(n2-.5)*.14,gr=(n1-.5)*.15+(n2-.5)*.12+(n3-.5)*.08-pit,tilt=((hh((r&7)+11,(c&3)+7)-.5)*(fx-.5)+(hh((r&7)+29,(c&3)+19)-.5)*(fy-.5))*.1;return clamp(mor*(1-k)+k*(.44+.38*hh(r&7,c&3)+tilt+gr+chip),0,1)},'#0e0b12','#b0a9bc');
 TX.flag=B.heightMaps(SZ,(u,v)=>{const n1=nv(u*16,v*16,15,71),n2=nv(u*64,v*64,63,211),n3=nv(u*256,v*256,255,409),y=v*4,r=y|0,x=u*4+(r&1)*.5,c=x|0,fx=x-c,fy=y-r,ed=Math.min(Math.min(fx,1-fx),Math.min(fy,1-fy))+(n1-.5)*.036+(n2-.5)*.018,k=sst(.022,.075,ed),mor=.03+.06*n3+.02*n2,wear=1-.35*sst(.06,.34,ed),crk=hh((r&3)+41,(c&3)+13)>.58?sst(.008,.032,Math.abs((fx-.5)*.8+(fy-.5)*.6+(n1-.5)*.24+(n2-.5)*.07)):1,gr=((n1-.5)*.11+(n2-.5)*.09+(n3-.5)*.06)*wear,tilt=((hh((r&3)+17,(c&3)+3)-.5)*(fx-.5)+(hh((r&3)+31,(c&3)+9)-.5)*(fy-.5))*.08;return clamp(mor*(1-k)+k*(.43+.35*hh(r&3,c&3)+tilt+gr)*(.35+.65*crk),0,1)},'#0a080f','#9a95a8');
 [TX.brick,TX.flag].forEach(m=>[m.col,m.nrm].forEach(t=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8}));
 TX.rune=B.tex((x,s)=>runeDraw(x,s,0),SZ);TX.rune.anisotropy=8;
 TX.ring=B.tex((x,s)=>runeDraw(x,s,1),1024);TX.ring.anisotropy=8;
 TX.flame=B.tex((x,s)=>{
  const og=x.createRadialGradient(s*.5,s*.68,0,s*.5,s*.68,s*.46);og.addColorStop(0,'rgba(255,255,255,.95)');og.addColorStop(.35,'rgba(255,255,255,.55)');og.addColorStop(.75,'rgba(255,255,255,.14)');og.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=og;x.beginPath();x.moveTo(s*.5,s*.03);x.bezierCurveTo(s*.62,s*.24,s*.82,s*.48,s*.78,s*.72);x.bezierCurveTo(s*.74,s*.9,s*.62,s*.98,s*.5,s*.98);x.bezierCurveTo(s*.36,s*.98,s*.24,s*.88,s*.22,s*.7);x.bezierCurveTo(s*.18,s*.46,s*.38,s*.26,s*.5,s*.03);x.fill();
  const wg=x.createRadialGradient(s*.48,s*.72,0,s*.48,s*.72,s*.28);wg.addColorStop(0,'rgba(255,255,255,1)');wg.addColorStop(.55,'rgba(255,255,255,.72)');wg.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=wg;x.beginPath();x.moveTo(s*.46,s*.18);x.bezierCurveTo(s*.68,s*.42,s*.68,s*.74,s*.5,s*.93);x.bezierCurveTo(s*.3,s*.74,s*.34,s*.45,s*.46,s*.18);x.fill();
  x.beginPath();x.moveTo(s*.66,s*.28);x.bezierCurveTo(s*.84,s*.48,s*.78,s*.72,s*.62,s*.82);x.bezierCurveTo(s*.64,s*.6,s*.68,s*.45,s*.66,s*.28);x.fill();
 },256);
 TX.halo=B.tex((x,s)=>{const g=x.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.16,'rgba(255,255,255,.78)');g.addColorStop(.42,'rgba(255,255,255,.32)');g.addColorStop(.72,'rgba(255,255,255,.08)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,s,s)},256);
 TX.ember=B.tex((x,s)=>{const im=x.createImageData(s,s),d=im.data;for(let y=0;y<s;y++)for(let xx=0;xx<s;xx++){const u=xx/s,v=y/s,dx=u-.5,dy=v-.5,r=Math.hypot(dx,dy)*2,n1=nv(u*16,v*16,15,59),n2=nv(u*32,v*32,31,197),cr=Math.pow(clamp(1-Math.abs(n1-.5)*6.5,0,1),1.6)*clamp(1.15-r*.65,0,1),hot=clamp(cr*(.65+.55*n2)+Math.max(0,.28-r)*.35,0,1),i=(y*s+xx)*4;d[i]=Math.min(255,35+220*hot)|0;d[i+1]=Math.min(255,12+175*hot*hot)|0;d[i+2]=Math.min(255,8+65*Math.pow(hot,3))|0;d[i+3]=255}x.putImageData(im,0,0)},256);
 /* plaques des 30 étages : 4 colonnes × 8 rangées (cases de 256 × 128) */
 TX.plq=B.tex((x,s)=>{for(let i=0;i<NF;i++){const w=s/4,h=s/8,cx=(i%4)*w,cy=Math.floor(i/4)*h;const g=x.createLinearGradient(0,cy,0,cy+h);g.addColorStop(0,'#42374a');g.addColorStop(.5,'#2a2232');g.addColorStop(1,'#18131e');x.fillStyle=g;x.fillRect(cx,cy,w,h);
  const t=ROM[i],fs=t.length>4?s*.042:t.length>2?s*.055:s*.07;x.strokeStyle='#c9a35a';x.lineWidth=6;x.strokeRect(cx+8,cy+8,w-16,h-16);x.strokeStyle='rgba(255,220,140,.35)';x.lineWidth=2;x.strokeRect(cx+14,cy+14,w-28,h-28);
  [[cx+18,cy+18],[cx+w-18,cy+18],[cx+18,cy+h-18],[cx+w-18,cy+h-18]].forEach(([rx,ry])=>{x.fillStyle='#d8b468';x.beginPath();x.arc(rx,ry,4,0,2*PI);x.fill()});
  x.fillStyle='#f6dc88';x.shadowColor='#ffb347';x.shadowBlur=12;x.font='bold '+(fs|0)+'px Georgia,"Times New Roman",serif';x.textAlign='center';x.textBaseline='middle';x.fillText(t,cx+w/2,cy+h/2+3);x.shadowBlur=0}},1024);TX.plq.anisotropy=8;
 TX.ok=1;
}
/* ---------- kit Blender (facultatif) : petit lecteur GLB, même contrat que decors.js ---------- */
const KIT={st:0,geo:{},col:null,nrm:null,lum:null};
function kitNormal(im,maxSz=1024,str=1.45){
 const g=Math.max(im.width,im.height),sc=g>maxSz?maxSz/g:1,w=Math.max(4,Math.round(im.width*sc)),h=Math.max(4,Math.round(im.height*sc));
 const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.drawImage(im,0,0,w,h);
 const src=x.getImageData(0,0,w,h).data,lum=new Float32Array(w*h);
 for(let i=0,j=0;i<lum.length;i++,j+=4)lum[i]=(src[j]*.299+src[j+1]*.587+src[j+2]*.114)/255;
 const out=x.createImageData(w,h),d=out.data,at=(xx,yy)=>lum[(yy<0?0:yy>=h?h-1:yy)*w+(xx<0?0:xx>=w?w-1:xx)];
 for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){
  const tl=at(xx-1,y-1),t=at(xx,y-1),tr=at(xx+1,y-1),l=at(xx-1,y),r=at(xx+1,y),bl=at(xx-1,y+1),b=at(xx,y+1),br=at(xx+1,y+1);
  const dx=((tr+2*r+br)-(tl+2*l+bl))*str,dy=((bl+2*b+br)-(tl+2*t+tr))*str,inv=1/Math.hypot(dx,dy,1),k=(y*w+xx)*4;
  d[k]=((-dx*inv)*.5+.5)*255;d[k+1]=((-dy*inv)*.5+.5)*255;d[k+2]=(inv*.5+.5)*255;d[k+3]=255;
 }
 x.putImageData(out,0,0);const tex=new T.CanvasTexture(c);tex.flipY=false;tex.anisotropy=8;tex.needsUpdate=true;return tex;
}
function kitCharge(){
 if(KIT.st||!window.fetch||!window.TextDecoder)return;KIT.st=1;
 fetch(window.__djKit||'models/donjon.glb').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(ab=>{
  const dv=new DataView(ab);if(dv.getUint32(0,true)!==0x46546C67||dv.getUint32(4,true)!==2)throw 0;
  let o=12,J=null,Bo=-1;
  while(o+8<=ab.byteLength){const n=dv.getUint32(o,true),t=dv.getUint32(o+4,true);if(t===0x4E4F534A)J=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,o+8,n)));else if(t===0x004E4942)Bo=o+8;o+=8+n}
  if(!J||Bo<0||J.extensionsUsed||!J.nodes||!J.meshes||!J.accessors||!J.bufferViews||!J.materials||!J.images)throw 0;
  const TY={5126:Float32Array,5123:Uint16Array,5125:Uint32Array},NB={SCALAR:1,VEC2:2,VEC3:3};
  const acc=(i,type)=>{const a=J.accessors[i],v=a&&J.bufferViews[a.bufferView],Ty=a&&TY[a.componentType];
   if(!v||!Ty||a.type!==type||v.byteStride||a.sparse)throw 0;const d=Bo+(v.byteOffset||0)+(a.byteOffset||0),L=a.count*NB[type]*Ty.BYTES_PER_ELEMENT;if(d+L>ab.byteLength)throw 0;return new Ty(ab.slice(d,d+L))};
  const geo={};
  J.nodes.forEach(nd=>{const m=nd.mesh!=null&&J.meshes[nd.mesh],p=m&&m.primitives[0];if(!p||p.indices==null||!nd.name)return;const A=p.attributes,g=new T.BufferGeometry();
   g.setAttribute('position',new T.BufferAttribute(acc(A.POSITION,'VEC3'),3));
   if(A.NORMAL!=null)g.setAttribute('normal',new T.BufferAttribute(acc(A.NORMAL,'VEC3'),3));
   g.setAttribute('uv',A.TEXCOORD_0!=null?new T.BufferAttribute(acc(A.TEXCOORD_0,'VEC2'),2):new T.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
   g.setIndex(new T.BufferAttribute(acc(p.indices,'SCALAR'),1));if(!g.attributes.normal)g.computeVertexNormals();g.computeBoundingBox();geo[nd.name.toLowerCase()]=g});
  const mt=J.materials[0],pbr=mt.pbrMetallicRoughness||{},src=t=>t&&J.textures&&J.textures[t.index]?J.textures[t.index].source:null;
  const ic=src(pbr.baseColorTexture),ie=src(mt.emissiveTexture);if(ic==null||!Object.keys(geo).length)throw 0;
  let att=ie==null?1:2;const fini=()=>{if(!--att){KIT.geo=geo;KIT.st=2}};
  const img=(k,cb)=>{const g=J.images[k],v=g&&J.bufferViews[g.bufferView];if(!v)throw 0;const u=URL.createObjectURL(new Blob([new Uint8Array(ab,Bo+(v.byteOffset||0),v.byteLength)],{type:g.mimeType})),im=new Image();
   im.onload=()=>{URL.revokeObjectURL(u);const t=new T.Texture(im);t.flipY=false;t.encoding=T.sRGBEncoding;t.anisotropy=8;t.needsUpdate=true;cb(t)};im.onerror=()=>{URL.revokeObjectURL(u);KIT.st=-1};im.src=u};
  img(ic,t=>{KIT.col=t;if(!KIT.nrm&&t.image)KIT.nrm=kitNormal(t.image,PETIT?512:1024,1.45);fini()});if(ie!=null)img(ie,t=>{KIT.lum=t;fini()});
 }).catch(()=>{KIT.st=-1});
}
/* un objet du kit à la bonne hauteur (pied en y=0, avant = +z), ou null si le kit n'est pas là */
function kitG(nom,h,x=0,y=0,z=0,ry=0,wmax=0,dz=0){
 const g0=KIT.st===2&&KIT.geo[nom];if(!g0)return null;const b=g0.boundingBox,H=(b.max.y-b.min.y)||1,s=h/H,W=Math.max(b.max.x-b.min.x,b.max.z-b.min.z),sw=wmax?Math.min(s,wmax/W):s,g=g0.clone();
 g.translate(0,-b.min.y,dz);return B.TG(g,x,y,z,sw,s,sw,0,ry,0);
}
const kitMat=own=>KIT.st===2?new T.MeshStandardMaterial({color:'#d8d2dc',map:KIT.col,normalMap:KIT.nrm||null,normalScale:new T.Vector2(.7,.7),emissiveMap:KIT.lum||null,emissive:KIT.lum?0xffffff:0,emissiveIntensity:KIT.lum?.9:0,roughness:.82,metalness:0,envMapIntensity:.45}):null;

/* ---------- petites formes ---------- */
const box=(w,h,d,x=0,y=0,z=0,ry=0,rx=0,rz=0)=>B.TG(new T.BoxGeometry(w,h,d),x,y,z,1,1,1,rx,ry,rz);
const cylG=(r1,r2,h,n,x=0,y=0,z=0,open)=>B.TG(new T.CylinderGeometry(r1,r2,h,n,1,!!open),x,y,z);
const uvs=(g,su,sv)=>{const u=g.attributes.uv;if(u){for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*su,u.getY(i)*(sv==null?su:sv))}return g};
const fusion=l=>{l=l.filter(Boolean);if(!l.length)return null;const g=B.mergeGeo(l);l.forEach(x=>x.dispose());g.computeBoundingSphere();return g};
const maille=(par,g,m,ombre)=>{if(!g)return null;const o=new T.Mesh(g,m);o.castShadow=!!ombre;o.receiveShadow=true;par.add(o);return o};
function gArche(w,hs,th,dep,top){
 const s=new T.Shape(),W=w/2+th,H=top||hs+w/2+th;
 s.moveTo(-W,0);s.lineTo(-W,H);s.lineTo(W,H);s.lineTo(W,0);s.lineTo(w/2,0);s.lineTo(w/2,hs);s.absarc(0,hs,w/2,0,PI,false);s.lineTo(-w/2,0);s.lineTo(-W,0);
 const g=new T.ExtrudeGeometry(s,{depth:dep,bevelEnabled:false,curveSegments:14});g.translate(0,0,-dep/2);return uvs(g,.25);
}
function gBattant(w,hs,ep,sens){
 const r=w/2-.015,s=new T.Shape(),k=sens;
 s.moveTo(0,0);s.lineTo(k*r,0);s.lineTo(k*r,hs+r);s.absarc(k*(r+.015),hs,r+.015,PI/2,k>0?PI:0,k<0);s.lineTo(0,0);
 const g=new T.ExtrudeGeometry(s,{depth:ep,bevelEnabled:false,curveSegments:8});g.translate(0,0,-ep/2);return uvs(g,.5);
}
function gChaine(a,b,lr=.11){
 const d=b.clone().sub(a),L=d.length(),n=Math.max(2,Math.floor(L/(lr*1.55))),q=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new V3(0,1,0),d.normalize())),out=[];
 for(let i=0;i<n;i++){const g=new T.TorusGeometry(lr,lr*.3,4,8);g.scale(.72,1.25,1);if(i&1)g.rotateY(PI/2);g.translate(0,(i+.5)*L/n,0);g.applyMatrix4(q);g.translate(a.x,a.y,a.z);out.push(g)}
 return out;
}
function gPilier(h,x,z,ry=0,OR=null){
 const k=h<=6&&kitG('pilier_a',h,x,0,z,ry);if(k)return{kit:[k],p:[]};
 const r=.5;
 if(OR)OR.push(box(1.16,.11,1.16,x,.75,z,ry),box(1.24,.11,1.24,x,h-.76,z,ry));
 return{kit:[],p:[box(1.5,.5,1.5,x,.25,z,ry),box(1.2,.24,1.2,x,.62,z,ry),uvs(cylG(r*.88,r,h-1.5,10,x,.74+(h-1.5)/2,z),1,(h-1.5)/4),box(1.3,.32,1.3,x,h-.6,z,ry),box(1.55,.3,1.55,x,h-.3,z,ry)]};
}
function gStatue(x,z,ry,h=3.6){
 const k=kitG('statue',h,x,0,z,ry);if(k)return{kit:[k],p:[]};
 const s=h/3.6,P=[box(1.3*s,.7*s,1.3*s,0,.35*s,0),uvs(cylG(.6*s,.72*s,.2*s,12,0,.8*s,0),.5),B.TG(new T.ConeGeometry(.62*s,2.2*s,12),0,2*s,0),B.TG(new T.SphereGeometry(.36*s,12,8),0,3.12*s,0,1,1.12,1),
  box(.12*s,1.7*s,.06*s,0,1.75*s,.66*s),box(.7*s,.09*s,.14*s,0,2.5*s,.66*s),box(.08*s,.3*s,.08*s,0,2.7*s,.66*s),B.TG(new T.ConeGeometry(.3*s,1.5*s,4),.55*s,2.9*s,-.25*s,1,1,.25,.25,0,-.9),B.TG(new T.ConeGeometry(.3*s,1.5*s,4),-.55*s,2.9*s,-.25*s,1,1,.25,.25,0,.9)];
 return{kit:[],p:P.map(g=>B.TG(g,x,0,z,1,1,1,0,ry,0))};
}
function gOs(n,R0,R1,a0,a1,seed){
 const kit=[],o=[];for(let i=0;i<n;i++){const a=lerp(a0,a1,hh(i,seed)),r=lerp(R0,R1,hh(seed,i)),x=Math.sin(a)*r,z=Math.cos(a)*r;
  const k=i%3===0&&kitG('ossements',.35,x,0,z,a*7);if(k){kit.push(k);continue}
  if(i%3===0){o.push(B.TG(new T.SphereGeometry(.16,8,6),x,.13,z,1,.9,1.15));o.push(box(.18,.07,.12,x,.05,z+.13))}else o.push(B.TG(new T.CylinderGeometry(.045,.045,rd(.4,.65),5),x,.05,z,1,1,1,PI/2,a*5,0))}
 return{kit,p:o};
}
/* flamme : halo + flamme + cœur (+ langue secondaire & lueur de braise pour les braseros) ; attise() les fait vaciller */
function feu(par,x,y,z,s,col){
 const mk=(map,c,o)=>{const sp=new T.Sprite(new T.SpriteMaterial({map,color:c,transparent:true,opacity:o,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));sp.position.set(x,y,z);par.add(sp);return sp};
 const big=s>=1.25;
 return{g:mk(TX.halo,col,.45),f:mk(TX.flame,col,.92),f2:big?mk(TX.flame,'#ffb86c',.62):null,c:mk(TX.flame,'#fff4d4',.9),em:big?mk(TX.halo,col,.55):null,s,x,y,z,col,ph:Math.random()*20,on:1,wp:null};
}
function attise(F,t,k){
 const n=window.VieLum&&VieLum.on?VieLum.feu(t,F.ph):Math.sin(t*17+F.ph)*.5+Math.sin(t*29+F.ph*2)*.3+Math.sin(t*7.3+F.ph)*.2,n2=Math.cos(t*14+F.ph*1.7)*.5+Math.sin(t*23+F.ph)*.3,s=F.s,h=.25+.75*k;
 F.f.scale.set(.54*s*(1+n*.09),1.12*s*(.88+n*.15)*h,1);F.f.position.set(F.x+n2*.03*s,F.y+.42*s*h,F.z);F.f.material.opacity=.92*Math.min(1,k*1.5);
 if(F.f2){F.f2.scale.set(.42*s*(1-n2*.1),.88*s*(.86-n*.15)*h,1);F.f2.position.set(F.x-n*.05*s,F.y+.34*s*h,F.z+n2*.03*s);F.f2.material.opacity=.6*Math.min(1,k*1.4)}
 F.c.scale.set(.26*s*(1+n2*.07),.54*s*(.9+n*.13)*h,1);F.c.position.set(F.x+n2*.015*s,F.y+.22*s*h,F.z);F.c.material.opacity=.9*k;
 F.g.scale.setScalar(3.4*s*(.93+n*.08)*(.35+.65*k));F.g.material.opacity=.08+.4*k;
 if(F.em){F.em.scale.set(1.45*s*(.95+n2*.08),.85*s*(.95+n*.08),1);F.em.position.set(F.x,F.y+.05*s,F.z);F.em.material.opacity=(.32+.22*n2)*Math.min(1,k*1.3)}
}
function braises(F,t,k){if(F.wp&&k>.45&&Math.random()<(F.s>=1.25?.07:.04)*B.DET*k){const r=Math.random(),c=r<.45?'#ffb347':r<.78?'#ffe08a':(F.col||'#ff6a1e');B.emit(F.wp,c,(Math.random()-.5)*.45,.75+Math.random()*.85,(Math.random()-.5)*.45,1400,-.42,.12)}}
/* nuage partagé de braises, poussières dorées et particules runiques (1 appel de dessin, libéré par jeter/clr) */
const _v2=new T.Vector2();
function nuageBraises(par,n,initFn,c1,c2){
 const pa=new Float32Array(n*3),col=new Float32Array(n*3),sz=new Float32Array(n),ph=new Float32Array(n),mix=new Float32Array(n),vel=new Float32Array(n*3);
 for(let i=0;i<n;i++){const r=initFn(i);pa[i*3]=r.x;pa[i*3+1]=r.y;pa[i*3+2]=r.z;vel[i*3]=r.vx||0;vel[i*3+1]=r.vy;vel[i*3+2]=r.vz||0;col[i*3]=r.r;col[i*3+1]=r.g;col[i*3+2]=r.b;sz[i]=r.s;ph[i]=rd(0,6.283);mix[i]=r.m}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pa,3));g.setAttribute('aCol',new T.BufferAttribute(col,3));g.setAttribute('aSize',new T.BufferAttribute(sz,1));g.setAttribute('aPh',new T.BufferAttribute(ph,1));g.setAttribute('aMix',new T.BufferAttribute(mix,1));
 const mat=new T.ShaderMaterial({uniforms:{uT:{value:0},uK:{value:600},uTint:{value:new T.Color(c1)},uSeal:{value:new T.Color(c2)}},
  vertexShader:'attribute vec3 aCol;attribute float aSize,aPh,aMix;uniform float uT,uK;uniform vec3 uTint,uSeal;varying vec3 vC;varying float vA;void main(){vec3 tc=aMix>1.5?uSeal:(aMix>.5?uTint:aCol);vC=mix(aCol,tc,clamp(aMix,0.,1.));vec4 mv=modelViewMatrix*vec4(position,1.);float p=.52+.48*sin(uT*(1.8+fract(aPh)*2.2)+aPh*4.1);vA=p*(aMix>.5?1.:.72);gl_PointSize=clamp(aSize*uK/max(.5,-mv.z)*(.8+.35*p),1.4,24.);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'precision highp float;varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float a=pow(1.-d,1.85)*vA;vec3 c=mix(vC,vec3(1.),pow(1.-d,4.8)*.55);gl_FragColor=vec4(pow(max(c,0.),vec3(.4545)),a);}',
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
 const pts=new T.Points(g,mat);pts.frustumCulled=false;pts.renderOrder=4;par.add(pts);
 return{pts,pa,vel,ph,n,mat};
}
/* matières d'une scène ; track = elles sont jetées par sortir() */
function matieres(track){
 const rk=B.rockMaps(),l=[],S=o=>{const m=new T.MeshStandardMaterial(Object.assign({roughness:.9,metalness:0,envMapIntensity:.35},o));l.push(m);return m};
 const M={pierre:S({map:TX.brick.col,normalMap:TX.brick.nrm,normalScale:new T.Vector2(1.15,1.15),color:'#b0a9bc',roughness:.88}),
  mur:S({map:TX.brick.col,normalMap:TX.brick.nrm,normalScale:new T.Vector2(1.05,1.05),color:'#686176',roughness:.92,side:T.BackSide}),
  dalle:S({map:TX.flag.col,normalMap:TX.flag.nrm,normalScale:new T.Vector2(1.15,1.15),color:'#a8a3b4',roughness:.78}),roc:S({map:rk.col,normalMap:rk.nrm,color:'#5c5866'}),
  fer:S({color:'#646674',metalness:.58,roughness:.38,emissive:'#101218'}),bois:S({color:'#6e4d32',map:rk.col,normalMap:rk.nrm,normalScale:new T.Vector2(.6,.6),roughness:.85}),
  or:S({color:'#f2c864',metalness:.62,roughness:.28,emissive:'#4a3008'}),
  os:S({color:'#dcd3bc',roughness:.8}),plq:S({map:TX.plq,roughness:.55,emissive:'#ffffff',emissiveMap:TX.plq,emissiveIntensity:.28}),
  vide:new T.MeshBasicMaterial({color:'#020103'}),braise:S({color:'#2a1208',map:TX.ember,emissive:'#ff6a1e',emissiveMap:TX.ember,emissiveIntensity:1.6,roughness:.9}),kit:kitMat()};
 l.push(M.vide);if(M.kit)l.push(M.kit);
 if(track){E.mats=l;E.Mset=new Set(l)}
 return M;
}
/* une porte scellée dans son encadrement ; les géométries de pierre vont dans PS (et l'or dans o.OR si fourni) */
function porte(par,M,PS,o){
 const {w,hs,z}=o,r=w/2,H=hs+r,OR=o.OR||[],orOwn=!o.OR;
 if(o.fac)PS.push(B.TG(gArche(w,hs,o.fac,.8,o.top),0,0,z-.4),uvs(box(w+o.th*2.2,.32,.85,0,H+o.th*.92,z+.2),.8,.12));
 PS.push(B.TG(gArche(w,hs,o.th,.55),0,0,z+.2),uvs(box(.75,.85,.8,0,H+o.th*.45,z+.25),.25,.25),uvs(box(o.th*1.25,.42,.85,-r-o.th*.5,.21,z+.2),.3,.15),uvs(box(o.th*1.25,.42,.85,r+o.th*.5,.21,z+.2),.3,.15));
 OR.push(box(.46,.46,.14,0,H+o.th*.45,z+.64,0,0,PI/4));
 const vd=new T.Mesh(new T.PlaneGeometry(w+.1,H+.1),M.vide);vd.position.set(0,H/2,z-.7);par.add(vd);
 const L=new T.Group(),R=new T.Group();L.position.set(-r,0,z-.3);R.position.set(r,0,z-.3);par.add(L,R);
 maille(L,gBattant(w,hs,.2,1),M.bois);maille(R,gBattant(w,hs,.2,-1),M.bois);
 [1,-1].forEach(k=>{const l=[],ol=[];[.16,.5,.84].forEach(q=>{l.push(box(r*.9,.1,.05,k*r*.47,hs*q,.12));ol.push(box(.08,.09,.07,k*r*.16,hs*q,.13),box(.08,.09,.07,k*r*.78,hs*q,.13))});
  l.push(B.TG(new T.TorusGeometry(.13,.03,5,10),k*(r-.32),hs*.42,.15));ol.push(box(.12,.34,.06,k*(r-.32),hs*.42,.13));
  maille(k>0?L:R,fusion(l),M.fer);maille(k>0?L:R,fusion(ol),M.or)});
 const Rs=Math.min(r*.82,1.15),sm=new T.MeshBasicMaterial({map:TX.rune,color:o.col,transparent:true,opacity:1,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
 [1,-1].forEach(k=>{const g=new T.PlaneGeometry(Rs,Rs*2),u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,u.getX(i)*.5+(k>0?0:.5));const m=new T.Mesh(g,sm);m.position.set(k*(r-Rs/2),hs*.6,.125);(k>0?L:R).add(m)});
 let pl=null;if(o.plq>=0){const g=new T.PlaneGeometry(1.5,.75),u=g.attributes.uv,i0=o.plq,u0=(i0%4)*.25,v1=1-Math.floor(i0/4)*.125;for(let i=0;i<u.count;i++)u.setXY(i,u0+u.getX(i)*.25,v1-.125+u.getY(i)*.125);pl=maille(par,g,M.plq);pl.position.set(0,H+o.th+.62,z+.5);OR.push(box(1.66,.88,.08,0,H+o.th+.62,z+.44))}
 if(orOwn&&OR.length)maille(par,fusion(OR),M.or);
 return{L,R,sm,vd,Rs,H};
}

/* ---------- l'écran du Donjon : construction ---------- */
function puits(){
 const M=E.M,root=E.root,top=Y0+16,bas=hy(NF)-14,Hh=top-bas,yc=(top+bas)/2;
 maille(root,uvs(new T.CylinderGeometry(RW,RW,Hh,48,1,true),2*PI*RW/4,Hh/4),M.mur).position.y=yc;
 const PS=[],OR=[];for(let i=0;i<12;i++){const a=i/12*2*PI+.13;PS.push(uvs(box(1.7,Hh,1.4,Math.sin(a)*(RW-.4),yc,Math.cos(a)*(RW-.4),a),.6,Hh/4))}
 /* anneaux de pierre tous les deux étages : on voit défiler les niveaux quand la caméra descend */
 for(let k=0;top-6-k*11.6>bas;k++){const y=top-6-k*11.6,g=new T.TorusGeometry(RW-.35,.42,5,48);g.rotateX(PI/2);g.translate(0,y,0);PS.push(uvs(g,8,1));
  for(let i=0;i<12;i++){const a=i/12*2*PI+.13;PS.push(uvs(box(2,.45,1.7,Math.sin(a)*(RW-.5),y,Math.cos(a)*(RW-.5),a),.6,.18))}}
 /* seuil de chaque profondeur : anneau de pierre, cerclage d'or et double cercle de runes */
 E.seuils=[];[10,20].forEach((f,i)=>{const y=hy(f+.5)-1.2,g=new T.TorusGeometry(RW-.6,.9,6,56),og=new T.TorusGeometry(RW-.55,.14,6,56);g.rotateX(PI/2);g.translate(0,y,0);og.rotateX(PI/2);og.translate(0,y-.15,0);PS.push(uvs(g,10,1));OR.push(og);
  const m=new T.MeshBasicMaterial({map:TX.ring,color:PROF[i+1].c,transparent:true,opacity:.55,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,toneMapped:false});E.mats.push(m);
  const r=new T.Mesh(new T.RingGeometry(RW-3.2,RW-.4,64,1),m);r.rotation.x=-PI/2;r.position.y=y+.95;root.add(r);
  const m2=new T.MeshBasicMaterial({map:TX.rune,color:PROF[i+1].c,transparent:true,opacity:.28,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,toneMapped:false});E.mats.push(m2);
  const r2=new T.Mesh(new T.RingGeometry(RW-4.8,RW-3.1,56,1),m2);r2.rotation.x=-PI/2;r2.position.y=y+.75;root.add(r2);
  E.seuils.push({r,m,y});E.an.push(t=>{r.rotation.z=t*(i?-.05:.05);m.opacity=.38+Math.sin(t*1.4+i)*.16;r2.rotation.z=-t*(i?-.08:.08);m2.opacity=.2+Math.sin(t*1.9+i*2)*.1})});
 maille(root,fusion(PS),M.pierre);maille(root,fusion(OR),M.or);
 /* le gouffre : une lueur rouge tout au fond, de la brume */
 const gm=new T.MeshBasicMaterial({map:TX.halo,color:'#b02848',transparent:true,opacity:.95,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});E.mats.push(gm);
 const gf=new T.Mesh(new T.CircleGeometry(RW*1.35,32),gm);gf.rotation.x=-PI/2;gf.position.y=bas+2;root.add(gf);
 const sp=(c,s,y,o,map)=>{const m=new T.SpriteMaterial({map:map||TX.halo,color:c,transparent:true,opacity:o,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});E.mats.push(m);const p=new T.Sprite(m);p.scale.set(s,s*.45,1);p.position.set(0,y,0);root.add(p);return p};
 const ab=sp('#881c3e',36,bas+6,.62);
 /* en haut : la lumière du jour, très loin, en rayons pâles */
 sp('#9ab0ff',28,top+2,.48);
 [[-4,.16],[3,-.12],[0,.05]].forEach(([x,r],i)=>{const m=new T.MeshBasicMaterial({color:'#bcd0ff',transparent:true,opacity:.06,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,toneMapped:false});E.mats.push(m);const c=new T.Mesh(new T.ConeGeometry(3.4,48,16,1,true),m);c.position.set(x,top-18,i*2-2);c.rotation.z=r;root.add(c);E.an.push(t=>m.opacity=.045+Math.sin(t*.5+i*2)*.02)});
 E.an.push(t=>{ab.material.opacity=.48+Math.sin(t*.7)*.14;gm.opacity=.78+Math.sin(t*.9)*.16});
 /* braises, poussière dorée et particules runiques qui flottent autour de la caméra */
 const cDust=new T.Color('#ebd2aa'),cEmb=new T.Color('#ffaa48');
 E.dust=nuageBraises(root,Math.round(420*B.DET),i=>{const a=rd(0,2*PI),r=Math.sqrt(Math.random())*(RW-1.4),k=i%10;
  if(k<4)return{x:Math.sin(a)*r,y:rd(-15,15),z:Math.cos(a)*r,vy:rd(.18,.48),r:cEmb.r,g:cEmb.g,b:cEmb.b,s:rd(.12,.22),m:.85};
  if(k<6)return{x:Math.sin(a)*r,y:rd(-15,15),z:Math.cos(a)*r,vy:rd(.06,.22),r:cDust.r,g:cDust.g,b:cDust.b,s:rd(.1,.17),m:2};
  return{x:Math.sin(a)*r,y:rd(-15,15),z:Math.cos(a)*r,vy:rd(.04,.18),r:cDust.r,g:cDust.g,b:cDust.b,s:rd(.07,.12),m:0}},'#ff9a3c','#ffd166');
 /* lumière principale + contre-lueur de profondeur */
 E.lum=new T.PointLight('#ff9a3c',2.7,28,1.2);root.add(E.lum);
 E.lum2=(!PETIT&&B.QL>0)?new T.PointLight('#ffd166',.9,24,1.3):null;if(E.lum2)root.add(E.lum2);
}
function construire(f){
 const M=E.M,gt=GEANT(f),te=TEINTE(f),w=gt?4.2:3.2,hs=gt?4.4:3.3,th=gt?1.05:.85,Rp=gt?6:4.8,ZG=-3.9,q=B.QL;
 if(!M.kit&&KIT.st===2){M.kit=kitMat();E.mats.push(M.kit);E.Mset.add(M.kit)}
 const g=new T.Group(),fl={f,g,fires:[],models:[],gard:0,p:{},dk:-1,gt,w,hs,ZG,Rp,mats:[],ign:-1,ignDone:{}};
 const a=ang(f);g.position.set(Math.sin(a)*RL,hy(f),Math.cos(a)*RL);g.rotation.y=a+PI;g.userData.djf=f;
 const PS=[],FE=[],OS=[],KI=[],OR=[],add=o=>{if(o){KI.push(...o.kit);PS.push(...o.p)}};
 /* le palier : dalles, bord de pierre sculptée, cerclage d'or, encorbellement */
 const top=new T.CircleGeometry(Rp,36);top.rotateX(-PI/2);top.translate(0,.01,0);maille(g,uvs(top,Rp/3.2),M.dalle);
 PS.push(uvs(cylG(Rp,Rp*.97,1,36,0,-.5,0,true),2*PI*Rp/4,.25),uvs(cylG(Rp+.12,Rp+.04,.18,36,0,.02,0,true),2*PI*Rp/4,.06),uvs(B.TG(new T.ConeGeometry(Rp*.97,4.2,24,1,true),0,-3.1,0,1,1,1,PI,0,0),2*PI*Rp/4,1));
 OR.push(uvs(cylG(Rp+.14,Rp+.14,.06,36,0,-.1,0,true),4,.05));
 for(let i=0;i<13;i++){const t=-1.25+i*2.5/12,bx=Math.sin(t)*(Rp-.2),bz=Math.cos(t)*(Rp-.2);PS.push(box(.7,.42,.5,bx,.2,bz,t));if(i%2===0)OR.push(box(.46,.06,.34,bx,.44,bz,t))}
 /* la porte, sa façade, la plaque avec le numéro de l'étage */
 const P=porte(g,M,PS,{w,hs,z:ZG,th,fac:gt?3.4:2.8,top:hs+w/2+(gt?6.4:5.2),col:te.sc,plq:f-1,OR});
 fl.door=P;
 /* estrade du boss, anneau d'or et double sceau au sol */
 const ez=ZG+(gt?2.6:2),er=gt?2.2:1.5,gsz=gt?1.6:1.2,gr=gt?3.2:2.5;
 PS.push(uvs(cylG(er,er+.28,.5,20,0,.25,ez),1.2,.2));
 OR.push(uvs(cylG(er+.05,er+.05,.07,24,0,.48,ez),2,.08),B.TG(new T.TorusGeometry(gr+.06,.045,5,48),0,.03,gsz,1,1,1,PI/2,0,0));
 const gsm=new T.MeshBasicMaterial({map:TX.rune,color:te.sc,transparent:true,opacity:1,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
 const gsm2=new T.MeshBasicMaterial({map:TX.ring,color:te.sc,transparent:true,opacity:.45,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
 fl.mats.push(gsm,gsm2,P.sm);
 const gs=new T.Mesh(new T.CircleGeometry(gr,40),gsm);gs.rotation.x=-PI/2;gs.position.set(0,.05,gsz);g.add(gs);fl.gs=gs;
 const gs2=new T.Mesh(new T.RingGeometry(gr-.18,gr+.25,48),gsm2);gs2.rotation.x=-PI/2;gs2.position.set(0,.04,gsz);g.add(gs2);fl.gs2=gs2;
 /* lueur du passage, visible quand la porte est ouverte */
 const vgm=new T.SpriteMaterial({map:TX.halo,color:te.feu,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});fl.mats.push(vgm);
 const vg=new T.Sprite(vgm);vg.scale.set(w*1.7,P.H*1.35,1);vg.position.set(0,P.H*.45,ZG-.55);g.add(vg);fl.vg=vg;
 /* piliers et torches de chaque côté */
 const px=w/2+th+1.25,ph=gt?10:8.2;
 [-1,1].forEach(s=>{add(gPilier(ph,s*px,ZG+.7,0,OR));
  const kt=kitG('torche',1.05,s*px,2.6,ZG+1.22,0,0,.24);if(kt)KI.push(kt);else FE.push(B.TG(new T.CylinderGeometry(.05,.05,.7,6),s*px,3.3,ZG+1.3,1,1,1,PI/2,0,0),cylG(.16,.07,.26,8,s*px,3.45,ZG+1.62));
  fl.fires.push(feu(g,s*px,3.62,ZG+1.62,1,te.feu))});
 /* braseros à l'avant du palier */
 const bx=Rp-1.15,bz=Rp*.5;
 [-1,1].forEach(s=>{const x=s*bx,kb=kitG('brasero',1.25,x,0,bz);if(kb)KI.push(kb);else{for(let i=0;i<3;i++){const t=i*2.094;FE.push(B.TG(new T.CylinderGeometry(.04,.04,1.15,5),x+Math.sin(t)*.28,.55,bz+Math.cos(t)*.28,1,1,1,Math.cos(t)*.22,0,-Math.sin(t)*.22))}
   FE.push(cylG(.62,.34,.36,12,x,1.03,bz));OR.push(B.TG(new T.TorusGeometry(.59,.035,5,16),x,1.18,bz,1,1,1,PI/2,0,0));const c=new T.Mesh(new T.SphereGeometry(.46,12,6),M.braise);c.scale.set(1,.22,1);c.position.set(x,1.14,bz);c.receiveShadow=true;g.add(c)}
  fl.fires.push(feu(g,x,kb?.86:1.28,bz,1.35,te.feu))});
 /* chaînes qui pendent de l'obscurité, statues aux étages des géants, os aux étages profonds */
 [-1,1].forEach(s=>{const x=s*(w/2+.55),kc=kitG('chaine',4,x,P.H+1.4,ZG+.95);if(kc)KI.push(kc);else FE.push(...gChaine(new V3(x,P.H+5.5,ZG+.95),new V3(x+s*.1,P.H+1.4,ZG+.95)))});
 if(gt)[-1,1].forEach(s=>add(gStatue(s*(px+2.1),ZG+1.6,-s*.35,4.4)));
 if(f>=4&&q>0){const o=gOs(f>=8?14:8,Rp-1.6,Rp-.5,-1.4,1.4,f);KI.push(...o.kit);OS.push(...o.p)}
 if(kindOf(f)==='done'&&q>0){const kc=kitG('coffre',.9,-(Rp-1.9),0,-.6,.6);if(kc)KI.push(kc)}
 maille(g,fusion(PS),M.pierre);maille(g,fusion(FE),M.fer);maille(g,fusion(OS),M.os);maille(g,fusion(OR),M.or);if(KI.length&&M.kit)maille(g,fusion(KI),M.kit);else KI.forEach(x=>x.dispose());
 /* barrage des étages scellés : chaînes en croix et cadenas */
 const bm=new T.MeshStandardMaterial({color:'#4a4a56',metalness:.5,roughness:.45,transparent:true,opacity:1}),bo=new T.MeshStandardMaterial({color:'#e0b860',metalness:.65,roughness:.28,emissive:'#382406',transparent:true,opacity:1});fl.mats.push(bm,bo);
 const bar=new T.Group();g.add(bar);fl.bar=bar;fl.barM=[bm,bo];const bz2=ZG+.62,BW=w/2+.35;
 maille(bar,fusion([...gChaine(new V3(-BW,P.H*.92,bz2),new V3(BW,.35,bz2),.13),...gChaine(new V3(BW,P.H*.92,bz2+.08),new V3(-BW,.35,bz2+.08),.13)]),bm);
 maille(bar,fusion([box(.55,.48,.24,0,P.H*.5,bz2+.2),B.TG(new T.TorusGeometry(.17,.05,6,12,PI),0,P.H*.5+.24,bz2+.2)]),bo);
 g.updateMatrixWorld(true);fl.fires.forEach(F=>{F.wp=new V3();F.f.getWorldPosition(F.wp)});
 const k=kindOf(f);Object.assign(fl.p,CIBLE[k]);
 E.root.add(g);E.fl[f]=fl;return fl;
}
/* modèles : le boss partout (sauf graphismes bas, voisins), les trois gardiens sur l'étage regardé */
function peupler(fl,centre){
 const d=B.djDef(fl.f),gt=fl.gt,ZG=fl.ZG;
 if(!fl.boss&&(centre||B.QL>0)){const c=B.byId(d.boss),m=B.buildModel(c.look,1,gt?1.7:1.12);m.base.visible=false;m.outer.position.set(0,.5,ZG+(gt?2.6:2));fl.g.add(m.outer);m.c0=m.mats.map(x=>x.color.clone());m.ph0=Math.random()*9;fl.boss={m,tpl:c};fl.models.push(m);fl.dk=-1}
 if(centre&&!fl.gard){fl.gard=1;const P=[[-2.9,.9,.4],[2.9,.9,-.4],[0,(gt?4.3:3.4),0],[-1.7,3.1,.25],[1.7,3.1,-.25]];
  d.waves[0].forEach((x,i)=>{const c=B.byId(x.id),p=P[i]||P[0],m=B.buildModel(c.look,1,.78);m.base.visible=false;m.outer.position.set(p[0],0,p[1]);m.outer.rotation.y=p[2];fl.g.add(m.outer);m.c0=m.mats.map(y=>y.color.clone());m.ph0=Math.random()*9;fl.models.push(m)});fl.dk=-1}
}
function escalier(k){
 if(!E.M.kit&&KIT.st===2){E.M.kit=kitMat();E.mats.push(E.M.kit);E.Mset.add(E.M.kit)}
 const a0=ang(k),a1=ang(k+1),d0=(GEANT(k)?6.3:5.1)/12.8,d1=(GEANT(k+1)?6.3:5.1)/12.8,A0=a0-d0,A1=a1+d1,n=18,PS=[],OR=[],FE=[],g=new T.Group(),fires=[],te=TEINTE(k);
 for(let i=0;i<n;i++){const t=A0+(A1-A0)*(i+.5)/n,y=hy(k)-(i+1)*DY/(n+1),dp=Math.abs(A1-A0)/n*13.6+.14;
  PS.push(uvs(B.TG(new T.BoxGeometry(3.9,.5,dp),Math.sin(t)*13.55,y-.25,Math.cos(t)*13.55,1,1,1,0,t-PI/2,0),.9,.3));
  if(i%3===0){PS.push(uvs(box(.32,.46,.5,Math.sin(t)*15.35,y+.22,Math.cos(t)*15.35,t),.2,.2));OR.push(box(.22,.05,.38,Math.sin(t)*15.35,y+.46,Math.cos(t)*15.35,t))}}
 maille(g,fusion(PS),E.M.pierre);maille(g,fusion(OR),E.M.or);
 [.3,.75].forEach(q=>{const t=lerp(A0,A1,q),y=hy(k)-q*DY+1.9,x=Math.sin(t)*(RW-.55),z=Math.cos(t)*(RW-.55);const kt=kitG('torche',.9,x,y-.75,z,t+PI,0,.24);if(kt)maille(g,kt,E.M.kit||E.M.fer);else FE.push(box(.14,.55,.08,x,y-.4,z,t+PI),cylG(.13,.06,.22,6,x-Math.sin(t)*.15,y-.15,z-Math.cos(t)*.15));fires.push(feu(g,x,y,z,.75,te.feu))});
 maille(g,fusion(FE),E.M.fer);
 g.updateMatrixWorld(true);fires.forEach(F=>{F.wp=new V3();F.f.getWorldPosition(F.wp)});
 E.root.add(g);E.segs[k]={g,fires};
}
function jeter(o){
 o.traverse(x=>{if(x.isMesh||x.isPoints){x.geometry.dispose();(Array.isArray(x.material)?x.material:[x.material]).forEach(m=>{if(!E.Mset||!E.Mset.has(m))m.dispose()})}else if(x.isSprite)x.material.dispose()});
 if(o.parent)o.parent.remove(o);
}
function detruire(f){const fl=E.fl[f];if(!fl)return;jeter(fl.g);fl.mats.forEach(m=>m.dispose());delete E.fl[f]}
function besoin(){
 const c=Math.round(clamp(E.s,1,NF)),want=[c-1,c,c+1].filter(f=>f>=1&&f<=NF);
 for(const f in E.fl)if(want.indexOf(+f)<0)detruire(+f);
 want.forEach(f=>{const fl=E.fl[f]||construire(f);peupler(fl,f===c)});
 const ws=[c-1,c].filter(k=>k>=1&&k<NF);
 for(const k in E.segs)if(ws.indexOf(+k)<0){jeter(E.segs[k].g);delete E.segs[k]}
 ws.forEach(k=>{if(!E.segs[k])escalier(k)});
}
const _p=new V3(),_l=new V3(),_c=new T.Color(),_c2=new T.Color(),_c3=new T.Color(),ROUGE=new T.Color('#c02a3a');
function majEtage(fl,t,dt,cp){
 const k=kindOf(fl.f),tg=CIBLE[k],p=fl.p,r=1-Math.exp(-dt*.0028);
 for(const key in tg)if(!(fl.tient&&fl.tient[key]))p[key]+=(tg[key]-p[key])*r;
 const D=fl.door,o=eo(clamp(p.open,0,1))*1.55;D.L.rotation.y=-o;D.R.rotation.y=o;
 _c.set(TEINTE(fl.f).sc);_c.lerp(ROUGE,1-p.gold);D.sm.color.copy(_c);D.sm.opacity=clamp(p.seal,0,1.6)*(k==='cur'?.78+.22*Math.sin(t*2.6):1);
 fl.gs.rotation.z=t*.12;fl.gs.material.color.copy(_c);fl.gs.material.opacity=p.ground*(.58+.22*Math.sin(t*1.7));fl.gs.visible=p.ground>.01;
 if(fl.gs2){fl.gs2.rotation.z=-t*.08;fl.gs2.material.color.copy(_c);fl.gs2.material.opacity=p.ground*(.34+.16*Math.cos(t*2.1));fl.gs2.visible=p.ground>.01}
 fl.vg.material.opacity=p.vg*(.85+.15*Math.sin(t*2));
 fl.bar.visible=p.bar>.01;fl.barM.forEach(m=>m.opacity=clamp(p.bar,0,1));fl.bar.position.y=-(1-clamp(p.bar,0,1))*2.2;
 fl.fires.forEach((F,i)=>{let kk=p.lit;if(fl.ign>=0){const on=t>fl.ign+i*.32;kk=on?Math.max(.1,p.lit):.1;if(on&&!fl.ignDone[i]){fl.ignDone[i]=1;if(F.wp)B.burstAt(F.wp,TEINTE(fl.f).feu,6,3);if(i===0||i===2)B.sfx('cast','feu')}}attise(F,t,kk);braises(F,t,kk)});
 {/* v143 : couleur d'origine gardee sur chaque materiau (un modele charge a la demande change ses materiaux en route) */const ch=Math.abs(p.dark-fl.dk)>.01,d=1-.86*p.dark;if(ch)fl.dk=p.dark;fl.models.forEach(m=>m.mats.forEach(x=>{const u=x.userData||(x.userData={}),neuf=!u.dc0;if(neuf)u.dc0=x.color.clone();if(ch||neuf)x.color.copy(u.dc0).multiplyScalar(d)}))}
 fl.models.forEach(m=>B.idleAnim(m,t+m.ph0,cp));
}
const gtf=s=>{const a=Math.floor(s),k=s-a,G=f=>GEANT(clamp(f,1,NF))?1.12:1;return lerp(G(a),G(a+1),sm(k))};
function camNav(s,pos,look){
 const a=ang(s),y=hy(s),sa=Math.sin(a),ca=Math.cos(a),asp=B.ZW/B.ZH,D=12.8*Math.max(1,1.55/asp),gt=gtf(s),H=4.4*gt,LT=1.2;
 pos.set(sa*(RL-D*gt)-ca*LT*.4,y+H,ca*(RL-D*gt)+sa*LT*.4);
 look.set(sa*RL-ca*LT,y+1.7*gt,ca*RL+sa*LT);
}
function camSize(){
 const c=B.T3.camera,w=B.ZW,h=B.ZH,fov=h<=480?54:48,ox=h<=480?-w*.15:w>=760?-w*.1:0,oy=(w<760&&h>480)?h*.2:0;
 if(E.w!==w||E.h!==h||!c.view||!c.view.enabled||c.view.offsetX!==ox||c.view.offsetY!==oy||c.fov!==fov){
  B.T3.renderer.setSize(w,h,false);c.aspect=w/h;c.fov=fov;c.setViewOffset(w,h,ox,oy,w,h);c.updateProjectionMatrix();E.w=w;E.h=h}
}
/* ---------- animations : un petit moteur à soi (indépendant de la vitesse des combats) ---------- */
const anim=(dur,fn,ease=sm)=>new Promise(r=>E.tw.push({t:0,dur,fn,ease,r}));
const pause=ms=>anim(ms,()=>{});
function cine(on){E.cine=on;document.body.classList.toggle('dq-cine',!!on);if(!on)E.skip=0}
function msg(t,s,cls){E.msg=t?{t,s,cls}:null;montreMsg()}
function montreMsg(){const el=document.querySelector('.dq-msg');if(!el)return;const m=E.msg;el.className='dq-msg'+(m?' on '+(m.cls||''):'');if(m)el.innerHTML=`<h2>${m.t}</h2>${m.s?`<p>${m.s}</p>`:''}`}
function fondu(on){const el=document.querySelector('.dq-fade');if(el)el.classList.toggle('on',!!on)}
const modTx=(k,f)=>{let T=null;try{T=window.Rangs&&Rangs.modtx?Rangs.modtx():null}catch(e){}const t=T&&T[k],p=t?t[f?0:1]:0;return p>=100?' · 1 module':p?` · module (${p} %)`:''};
const cartesTxt=(n,prefix='')=>n?` · ${prefix}${n} carte${n>1?'s':''}`:'';
const lootTxt=r=>r&&r.entr?'rien de plus aujourd’hui, c’était un entraînement':r?`+${r.gold.toLocaleString('fr-FR')} or · +${r.pearl} perles${r.gems?` · +${r.gems} gemmes`:''}${r.medal?` · +${r.medal} médailles`:''} · +${r.steel} acier · +${r.fr?r.fr[1]:0} fragments${cartesTxt(r.sim,'+')}${r.gear?' · 1 module':''}${gainsPalier(r)}`:'';
/* bonus de palier : coffre, relique du boss, morceaux de pièces */
function gainsPalier(r){const n=(r.rg||[]).reduce((a,o)=>a+o.n,0),c=r.djChest&&B.CH&&B.CH[r.djChest];return `${n?` · +${n} morceau${n>1?'x':''}`:''}${r.djChest?' · 1 '+(c?c.n.toLowerCase():'coffre'):''}${r.djRelic?' · '+String(r.djRelic).replace(/<[^>]*>/g,'').trim():''}`}
function eclats(fl){
 const D=fl.door,c=new V3(0,fl.hs*.6,fl.ZG-.1);fl.g.localToWorld(c);const col=TEINTE(fl.f).sc;
 const sm=new T.MeshBasicMaterial({color:col,transparent:true,opacity:1,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,toneMapped:false}),geo=new T.CircleGeometry(.32,3),bits=[];
 for(let i=0;i<14;i++){const m=new T.Mesh(geo,sm);m.position.copy(c);m.rotation.set(rd(0,6),rd(0,6),rd(0,6));const v=new V3(rd(-1,1),rd(-.2,1.2),rd(-.2,1)).applyQuaternion(fl.g.quaternion).multiplyScalar(rd(3,7));m.userData.v=v;m.userData.w=rd(-8,8);E.root.add(m);bits.push(m)}
 B.burstAt(c,col,14,3);B.burstAt(c,'#ffffff',8,3);B.flash();B.shake(380);
 return anim(1500,p=>{const dt=.016;bits.forEach(m=>{const v=m.userData.v;v.y-=9.8*dt*.9;m.position.addScaledVector(v,dt);m.rotation.x+=m.userData.w*dt;m.rotation.y+=m.userData.w*dt*.7});sm.opacity=1-p},e=>e).then(()=>{bits.forEach(m=>E.root.remove(m));geo.dispose();sm.dispose()});
}
async function briser(f){
 const fl=E.fl[f];if(!fl)return;fl.tient={open:1,seal:1};
 await anim(500,p=>{fl.p.seal=1+p*.6});B.sfx('crit');
 eclats(fl);fl.p.seal=.16;fl.tient=null;delete E.kov[f];B.sfx('swipe');
}
async function allumer(f){
 const fl=E.fl[f];if(!fl)return;delete E.kov[f];fl.ign=performance.now()/1000;fl.ignDone={};
 const c=new V3(0,1.2,fl.ZG+.6);fl.g.localToWorld(c);B.smoke(c,4,'#2c2830',1.6,.6);
 await pause(1400);fl.ign=-1;
}
async function arrivee(fT,court){
 const g=E.gen;cine(1);
 if(court){E.s=E.sT=fT;camNav(fT,_p,_l);E.cam={pos:_p.clone().add(new V3(0,3,0)),look:_l.clone(),k:1};await anim(900,p=>E.cam.k=1-p);E.cam=null;if(g===E.gen)cine(0);return}
 const cl=B.SV.dj||0;E.s=E.sT=Math.max(1,fT-1.4);
 const top=new V3(0,Y0+15,0),dn=new V3(.5,hy(fT)-14,.3);E.cam={pos:top.clone(),look:dn,k:1};
 msg('Le Donjon',cl>=NF?`Les ${NF===30?'trente':'dix'} étages sont franchis. Les gardiens t’attendent toujours.`:`${NF>10?PROF[prof(fT)].n+' · ':''}${cl} étage${cl>1?'s':''} sur ${NF} vaincu${cl>1?'s':''} · ${scelle(fT)?'l’Abîme reste scellé jusqu’à l’étape 100 de l’Histoire':(fT===30?'les dix Seigneurs t’attendent à l’étage 30':`le gardien de l’étage ${fT} t’attend`)}`,'titre');
 B.sfx('cast','ombre');
 await anim(1300,p=>{E.cam.pos.set(Math.sin(p*1.2)*1.5,Y0+15-p*4,Math.cos(p*1.2)*1.5)});
 if(g!==E.gen)return;B.sfx('swipe');const s0=E.s;
 await anim(2300,p=>{E.s=lerp(s0,fT,sm(p));E.cam.k=1-sm(Math.min(1,p*1.25))});
 if(g!==E.gen)return;E.cam=null;E.s=E.sT=fT;msg(null);cine(0);
}
async function lancer(){
 const f=E.f,cl=B.SV.dj||0;if(E.cine||E.eq||scelle(f)||f>cl+1||!equipe().length||!E.live)return;
 const g=++E.gen,fl=E.fl[f];cine(1);E.skip=0;B.sfx('cast','ombre');
 if(fl){if(fl.boss)B.roar({m:fl.boss.m,team:1,dead:false,tpl:fl.boss.tpl,eff:[],sh:0,en:0});fl.tient={open:1,seal:1}}
 camNav(E.s,_p,_l);const p0=_p.clone(),l0=_l.clone(),gp=new V3(0,fl?fl.hs*.55:2,(fl?fl.ZG:-3.9)+1.2),ins=new V3(0,fl?fl.hs*.5:2,-12);if(fl){fl.g.localToWorld(gp);fl.g.localToWorld(ins)}
 E.cam={pos:p0.clone(),look:l0.clone(),k:1};
 await anim(650,p=>{if(fl){fl.p.seal=1+p*.5;fl.p.open=Math.max(fl.p.open,eo(p));fl.p.vg=p*.7}E.cam.pos.lerpVectors(p0,gp,p*.12);E.cam.look.lerpVectors(l0,ins,p*.3)});
 if(g!==E.gen)return;B.sfx('swipe');setTimeout(()=>{if(g===E.gen)fondu(1)},520);
 await anim(950,p=>{E.cam.pos.lerpVectors(p0,gp,.12+.88*ei(p));E.cam.look.lerpVectors(l0,ins,.3+.7*p)},e=>e);
 if(g!==E.gen||!E.live)return;
 cine(0);E.cam=null;E.recap=null;B.startDj(f);
}
async function retour(P){
 const g=E.gen,f=P.f,fl0=()=>E.fl[f];cine(1);E.s=E.sT=E.f=f;
 if(P.win&&P.first){
  E.kov[f]='cur';if(f<NF)E.kov[f+1]='lock';besoin();Object.keys(E.fl).forEach(k=>Object.assign(E.fl[k].p,CIBLE[kindOf(+k)]));
  await pause(650);if(g!==E.gen)return;
  await briser(f);msg(f===10||f===20?'Écho dissipé':`Étage ${f} vaincu`,lootTxt(P.rew),'vic');B.sfx('lvl');
  await pause(1700);if(g!==E.gen)return;
  if(f>=NF)return finale(g,P);
  if(scelle(f+1)){
   E.recap={f,t:lootTxt(P.rew)};msg('L’Abîme sans étoiles','Le vrai Abysmalis sera derrière ce sceau, après l’étape 100 de l’Histoire.','sub');
   await pause(2600);if(g!==E.gen)return;msg(null);cine(0);B.render();return;
  }
  if(f%10===0){await passage(g,f);if(g!==E.gen)return}
  else{msg(`Étage ${f+1}`,'Un nouveau seuil s’ouvre…','sub');E.sT=f+1;E.f=f+1;
  await anim(1700,p=>{E.s=lerp(f,f+1,sm(p))});if(g!==E.gen)return}
  await allumer(f+1);if(g!==E.gen)return;
  E.recap={f,t:lootTxt(P.rew)};
 }else if(P.win){
  await pause(450);const fl=fl0();if(fl){const c=new V3(0,1.4,fl.ZG+1.2);fl.g.localToWorld(c);B.burstAt(c,TEINTE(f).sc,12,3);B.shake(200)}
  msg(f===10||f===20?'Écho dissipé':`Étage ${f} vaincu`,lootTxt(P.rew),'vic');B.sfx('coin');E.recap={f,t:lootTxt(P.rew)};await pause(2300);
 }else{
  await pause(450);const fl=fl0();
  if(fl){if(fl.boss)B.roar({m:fl.boss.m,team:1,dead:false,tpl:fl.boss.tpl,eff:[],sh:0,en:0});fl.tient={seal:1};anim(1400,p=>{fl.p.seal=1+Math.sin(p*PI*3)*.6;fl.p.gold=.5-.5*Math.sin(p*PI)},e=>e).then(()=>{fl.tient=null})}
  B.shake(500);B.sfx('debuff');msg('Repoussé',f===30?'Les dix Seigneurs t’attendent. Change d’équipe ou de reliques, puis reviens.':`Le gardien de l’étage ${f} t’attend. Monte tes dragons, équipe-les, puis reviens.`,'def');await pause(2600);
 }
 if(g!==E.gen)return;msg(null);cine(0);B.render();
}
/* passage d'une profondeur à la suivante : la caméra plonge au travers du seuil de runes, la lumière change */
async function passage(g,f){
 const i=prof(f+1),Pn=PROF[i],s=E.seuils&&E.seuils[i-1];
 if(window.FilmHistoire){   /* v356 : l'escalier filmé à la place de la plongée 3D */
  msg(null);const r=await FilmHistoire.joue(i===1?'m-forges':'m-abime',{garde:()=>g===E.gen&&E.live});if(g!==E.gen||!E.live)return;
  if(r!=='non'){(B.SV.films=B.SV.films||{})[i===1?'m-forges':'m-abime']=1;if(B.save)B.save();E.s=E.sT=f+1;E.f=f+1;E.cam=null;besoin();msg(i===1?'Deuxième profondeur':'Troisième profondeur',`${Pn.n} · les ennemis deviennent bien plus forts`,'sub');B.sfx('cast',i===1?'feu':'ombre');await pause(1900);return}
 }
 msg(i===1?'Deuxième profondeur':'Troisième profondeur',`${Pn.n} · les ennemis deviennent bien plus forts`,'sub');B.sfx('cast',i===1?'feu':'ombre');
 camNav(f,_p,_l);const p0=_p.clone(),l0=_l.clone(),Y=s?s.y:hy(f+.5),mid=new V3(0,Y,0);E.cam={pos:p0.clone(),look:l0.clone(),k:1};
 await anim(1100,p=>{E.cam.pos.lerpVectors(p0,new V3(0,Y+9,0),sm(p));E.cam.look.lerpVectors(l0,mid,sm(p));if(s)s.m.opacity=.5+p*.9});
 if(g!==E.gen)return;B.flash(Pn.c+'66');B.shake(600);B.sfx('crit');if(s)B.burstAt(mid.clone().add(new V3(RW-2,0,0)),Pn.c,16,3);
 E.s=E.sT=f+1;E.f=f+1;besoin();camNav(f+1,_p,_l);const p1=_p.clone(),l1=_l.clone();
 await anim(2300,p=>{const e=sm(p);E.cam.pos.set(lerp(0,p1.x,e),lerp(Y-4,p1.y,e),lerp(0,p1.z,e));E.cam.look.lerpVectors(new V3(0,Y-20,0),l1,e);E.cam.k=1-sm(Math.max(0,p*1.4-.4));if(Math.random()<.08)B.burstAt(new V3(rd(-8,8),Y-rd(2,10),rd(-8,8)),Pn.c,3,1)});
 E.cam=null;
}
async function finale(g,P){
 msg('Le Donjon est vaincu !',`Abysmalis tombe dans son propre royaume. Les ${NF===30?'trente':'dix'} étages sont franchis. `+lootTxt(P.rew),'vic');B.sfx('win');
 camNav(NF,_p,_l);const p0=_p.clone(),l0=_l.clone(),fl=E.fl[NF];E.cam={pos:p0.clone(),look:l0.clone(),k:1};
 const c=new V3();if(fl){c.set(0,2,fl.ZG+1);fl.g.localToWorld(c)}
 await anim(4200,p=>{const e=sm(p);E.cam.pos.set(lerp(p0.x,Math.sin(p*2)*3,e),lerp(p0.y,hy(NF)+24,e),lerp(p0.z,Math.cos(p*2)*3,e));E.cam.look.copy(l0).lerp(c,e);if(fl&&Math.random()<.06)B.burstAt(c.clone().add(new V3(rd(-3,3),rd(0,4),rd(-3,3))),Math.random()<.5?'#ffd166':TEINTE(NF).sc,10,3)});
 if(g!==E.gen)return;
 await anim(1200,p=>E.cam.k=1-sm(p));E.cam=null;E.recap={f:NF,t:lootTxt(P.rew)};
 if(g!==E.gen)return;msg(null);cine(0);B.render();
}

/* ---------- entrer / sortir de l'écran ---------- */
function entrer(){
 const T3=B.T3,sc=T3.scene;textures();kitCharge();E.live=true;E.gen++;E.tw=[];E.fl={};E.segs={};E.kov={};E.cam=null;E.skip=0;E.w=0;E.an=[];
 B.vide();B.clr(T3.env);T3.env.rotation.y=0;T3.envAnim=[];T3.envName='donjon-vue';
 sc.fog=new T.FogExp2('#0a0810',.03);sc.fog.color.convertLinearToSRGB();sc.background=sc.fog.color.clone();sc.environment=null;
 T3.hemi.color.set('#7c7aa8');T3.hemi.groundColor.set('#1e1418');T3.hemi.intensity=.7;T3.dl.color.set('#a8b4ff');T3.dl.intensity=.42;T3.dl.position.set(4,30,6);T3.lb={h:.7,d:.42};T3.dl.castShadow=false;
 if(B.FX.comp)B.FX.comp.uniforms.uG.value.set(1.02,.97,1.06);
 E.pl=T3.scene.children.filter(o=>o.isPointLight&&o!==T3.fl).map(l=>[l,l.intensity]);E.pl.forEach(([l])=>l.intensity=0);T3.fl.intensity=0;
 T3.envAnim.push((t,dt)=>{B.WIND.value=t;if(T3.fl)T3.fl.intensity*=Math.exp(-dt*.007);B.ptUpload(dt)});
 E.M=matieres(true);E.root=new T.Group();T3.view.add(E.root);puits();
 const cl=B.SV.dj||0,P=E.pend;E.pend=null;E.recap=null;
 if(P&&P.f>=1&&P.f<=NF){E.f=P.f;E.s=E.sT=P.f;besoin();retour(P)}
 /* v361 : étage 20 battu avant la fin de l'Histoire : l'Abîme s'ouvre (et se montre) la première fois qu'on revient */
 else if(window.FilmHistoire&&(cl===10&&(B.SV.films||{})['m-forges']===0||cl===20&&!scelle(21)&&!(B.SV.films||{})['m-abime']&&((B.SV.cineAAA||{}).cine_09||(B.SV.hist||{}).off))){const g=E.gen;E.f=E.s=E.sT=cl;besoin();cine(1);passage(g,cl).then(()=>{if(g!==E.gen||!E.live)return;msg(null);cine(0);B.render()})}
 else{const f=clamp(cl+1,1,NF);E.f=f;arrivee(f,E.prev==='battle')}
 ecoute();
}
function sortir(){
 E.live=false;E.gen++;E.tw=[];E.cam=null;cine(0);E.msg=null;
 const T3=B.T3;if(E.pl)E.pl.forEach(([l,i])=>l.intensity=i);E.pl=null;T3.dl.castShadow=B.QL>0;
 Object.keys(E.fl).forEach(f=>detruire(+f));Object.keys(E.segs).forEach(k=>jeter(E.segs[k].g));E.segs={};
 if(E.root){jeter(E.root);E.root=null}
 if(E.mats)E.mats.forEach(m=>m.dispose());E.mats=null;E.Mset=null;E.M=null;E.dust=null;E.lum=null;E.lum2=null;E.seuils=null;E.an=[];
 if(T3.envName==='donjon-vue')T3.envName='';
}
function apres(){
 if(!B)return;const sc=B.S.screen,on=!!(B.V&&sc==='dj');
 if(on&&!E.live)entrer();else if(!on&&E.live)sortir();
 if(on){montreMsg();if(E.cine)document.body.classList.add('dq-cine')}
 E.prev=sc;
}
const actif=()=>!!(E.live&&B&&B.V&&B.S.screen==='dj');
function frame(t,dt){
 const T3=B.T3,c=T3.camera;camSize();T3.dl.castShadow=false;
 for(let i=E.tw.length-1;i>=0;i--){const w=E.tw[i];w.t+=E.skip?w.dur:dt;const p=Math.min(1,w.t/w.dur);w.fn(w.ease(p));if(p>=1){const k=E.tw.indexOf(w);if(k>=0)E.tw.splice(k,1);w.r()}}
 B.stepFx(t,dt);if(!E.live)return;
 if(!E.cam&&!E.drag)E.s+=(E.sT-E.s)*(1-Math.exp(-dt*.0034));
 besoin();
 camNav(E.s,_p,_l);if(E.cam){_p.lerp(E.cam.pos,E.cam.k);_l.lerp(E.cam.look,E.cam.k)}
 if(T3.shake>0){T3.shake-=dt;_p.x+=(Math.random()-.5)*.3;_p.y+=(Math.random()-.5)*.3}
 c.position.copy(_p);c.lookAt(_l);
 /* brume de la profondeur où se trouve la caméra */
 {const sc=T3.scene,f=sc.fog;if(f&&f.color){const pi=_p.y>hy(10.5)?0:_p.y>hy(20.5)?1:2;if(!E.fogC)E.fogC=PROF.map(p=>new T.Color(p.fog).convertLinearToSRGB());f.color.lerp(E.fogC[pi],Math.min(1,dt*.002));if(sc.background&&sc.background.isColor)sc.background.copy(f.color)}}
 for(const k in E.fl)majEtage(E.fl[k],t,dt,_p);
 for(const k in E.segs)E.segs[k].fires.forEach(F=>{attise(F,t,1);braises(F,t,.6)});
 E.an.forEach(f=>f(t,dt));
 /* lumière : devant la porte de l'étage regardé, couleur de ses flammes, qui vacille */
 if(E.lum){const s=clamp(E.s,1,NF),rs=Math.round(s),a=ang(s),fl=E.fl[rs],lit=fl?Math.max(.25,fl.p.lit):.6,te=TEINTE(rs);E.lum.position.set(Math.sin(a)*(RL-1.5),hy(s)+4.2,Math.cos(a)*(RL-1.5));
  _c2.set(te.feu);E.lum.color.lerp(_c2,Math.min(1,dt*.004));E.lum.intensity=(2.25+Math.sin(t*13)*.14+Math.sin(t*7.7)*.11)*lit;
  if(E.lum2){E.lum2.position.set(Math.sin(a-.5)*(RL-4.2),hy(s)+1.3,Math.cos(a-.5)*(RL-4.2));_c3.set(te.sc);E.lum2.color.lerp(_c3,Math.min(1,dt*.004));E.lum2.intensity=(.82+Math.sin(t*5.4)*.1)*lit}}
 /* braises, poussière et runes : toujours autour de la caméra */
 if(E.dust){const D=E.dust,pa=D.pa,vel=D.vel,ph=D.ph,cy=_p.y,dtt=dt/1000,rs=Math.round(clamp(E.s,1,NF)),te=TEINTE(rs);
  for(let i=0;i<D.n;i++){let y=pa[i*3+1]+vel[i*3+1]*dtt;if(y>cy+15)y-=30;else if(y<cy-15)y+=30;pa[i*3+1]=y;pa[i*3]+=Math.sin(t*.7+ph[i])*.0035;pa[i*3+2]+=Math.cos(t*.6+ph[i])*.0035}
  D.pts.geometry.attributes.position.needsUpdate=true;
  D.mat.uniforms.uT.value=t;D.mat.uniforms.uK.value=T3.renderer.getDrawingBufferSize(_v2).y/(2*Math.tan(c.fov*PI/360));
  D.mat.uniforms.uTint.value.lerp(_c2.set(te.feu),Math.min(1,dt*.004));D.mat.uniforms.uSeal.value.lerp(_c3.set(te.sc),Math.min(1,dt*.004))}
 B.draw(c);
}
/* ---------- commandes : glisser, molette, clavier, toucher un étage ---------- */
let ecoutes=0;
function aller(f){f=clamp(Math.round(f),1,NF);if(E.cine)return;if(f!==E.f){E.f=f;E.sT=f;B.sfx('swipe');B.render()}else E.sT=f}
function ecoute(){
 if(ecoutes)return;ecoutes=1;const cv=B.canvas();if(!cv)return;
 cv.addEventListener('pointerdown',e=>{if(!actif())return;if(E.cine){E.skip=1;return}E.drag={x:B.PX(e),s:E.s,mv:0}});
 cv.addEventListener('pointermove',e=>{const d=E.drag;if(!d||!actif())return;const dx=B.PX(e)-d.x;d.mv=Math.max(d.mv,Math.abs(dx));if(d.mv>8){E.s=clamp(d.s-dx/170,.7,NF+.3);E.sT=E.s}});
 const fin=e=>{const d=E.drag;E.drag=null;if(!d||!actif())return;
  if(d.mv>8)return aller(Math.round(E.s));
  /* toucher : un étage voisin → on y va */
  const r=cv.getBoundingClientRect(),T3=B.T3;T3.ray.setFromCamera(B.ndc(e,r),T3.camera);const h=T3.ray.intersectObjects(Object.keys(E.fl).map(k=>E.fl[k].g),true)[0];let o=h&&h.object;while(o&&o.userData.djf==null)o=o.parent;if(o&&o.userData.djf!==E.f)aller(o.userData.djf)};
 cv.addEventListener('pointerup',fin);cv.addEventListener('pointercancel',()=>{if(E.drag&&E.drag.mv>8&&actif())aller(Math.round(E.s));E.drag=null});
 cv.addEventListener('wheel',e=>{if(!actif()||E.cine)return;e.preventDefault();const n=performance.now();if(n-E.wheel<380)return;E.wheel=n;aller(E.f+(e.deltaY>0?1:-1))},{passive:false});
 addEventListener('keydown',e=>{if(!actif()||(e.target&&e.target.matches&&e.target.matches('input,textarea')))return;const k=e.key;
  if(E.eq){if(k==='Escape'){E.eq=0;B.render();e.preventDefault()}return}
  if(E.cine){if(k==='Escape'||k===' '||k==='Enter'){E.skip=1;e.preventDefault()}return}
  if(k==='ArrowDown'||k==='ArrowRight'||k==='PageDown'){aller(E.f+1);e.preventDefault()}else if(k==='ArrowUp'||k==='ArrowLeft'||k==='PageUp'){aller(E.f-1);e.preventDefault()}
  else if(k==='Enter'&&(!e.target||e.target===document.body)){lancer();e.preventDefault()}});
}
function x(a,b){if(a==='to')return aller(+b);if(a==='go')return lancer();if(a==='skip'){E.skip=1;return}if(a==='eq'){if(E.cine)return;E.eq=b==='1'?1:0;return B.render()}}
/* choix de l'équipe sans quitter le Donjon : mêmes outils que « Mes dragons » (équipes 1 2 3, remplir, toucher un dragon) */
function editeur(){
 const team=equipe(),tp=team.reduce((a,id)=>a+B.pOwn(id),0);
 return `<div class="dq-eq"><div class="dq-eqin"><div class="dq-eqh"><h3>Ton équipe pour le Donjon <small>${team.length}/5 · puissance ${tp}</small></h3><button class="btn" data-x="djv:eq:0">Terminé</button></div>
 <p class="dq-eqs">Touche un dragon pour l’ajouter ou le retirer. Les boutons 1, 2, 3 gardent trois équipes : tu peux en réserver une au Donjon.</p>
 ${B.teamTools?B.teamTools():''}${window.Camps?Camps.barre('team',team):''}${B.teamPick?B.teamPick('data-team',team,5).replace(/ disabled>/g,'>'):''}</div></div>`;
}

/* ---------- l'écran (par-dessus la scène) ---------- */
function vue(){
 const SV=B.SV,cl=SV.dj||0;if(!E.live)E.eq=0;if(!E.live&&!E.pend)E.f=clamp(cl+1,1,NF);if(E.pend&&!E.live)E.f=E.pend.f;
 const f=E.f,d=B.djDef(f),b=B.byId(d.boss),k=kindOf(f),done=k==='done',ok=k!=='lock',r=done?d.again:d.first,team=equipe(),tp=team.reduce((a,id)=>a+B.pOwn(id),0),gs=d.waves[0].map(z=>B.byId(z.id).name),pi=prof(f),P0=pi*10;
 const btn=window.Debloc&&!Debloc.ok('dj')?`<button class="btn big" disabled>🔒 ${Debloc.txt('dj')}</button>`:!ok?'<button class="btn big" disabled>Scellé</button>':!team.length?'<button class="btn big" disabled>Aucune équipe</button>':`<button class="btn big" data-x="djv:go">${!done?'Combattre':window.Limites&&Limites.reste('dj')<1?'S’entraîner':'Rejouer'}</button>`;
 const rec=E.recap&&(E.recap.f===f||E.recap.f===f-1);
 return B.nav('Donjon')+`<div class="dq"><aside class="dq-p ${k}" aria-live="polite"><div class="dq-h"><span class="dq-n">Étage ${f}<small> / ${NF}</small></span><span class="dq-s ${k}">${{done:'Vaincu',cur:'À conquérir',lock:'Scellé'}[k]}</span></div>
 <p class="dq-pf" style="--pc:${PROF[pi].c}">${['Première','Deuxième','Troisième'][pi]} profondeur · ${PROF[pi].n}</p>
 <div class="dq-b">${B.pic(b)}<span><b>${window.DonjonBosses?DonjonBosses.info(f).title:b.name}</b><small>${d.dix||`${d.giant?'Boss Géant':'Boss'} · niveau ${d.L} · gardiens : ${gs.join(', ')}`}</small></span></div>
 ${window.DonjonBosses?DonjonBosses.cardHtml(f):''}
 <p class="dq-r">${rec?`<span class="dq-ok">Reçu${E.recap.f!==f?` à l’étage ${E.recap.f}`:''} : ${E.recap.t}</span>`:done&&window.Limites&&Limites.reste('dj')<1?'':`${done?'Rejouer':'Première victoire'} : <b>${r.pearl} perles</b> · <b>${(r.gold).toLocaleString('fr-FR')} or</b>${r.gems?` · <b>${r.gems} gemmes</b>`:''}${r.medal?` · <b>${r.medal} médailles</b>`:''} · ${25+6*f} acier · ${r.fr} fragments${cartesTxt(r.sim)}${modTx('dj',!done)}`}</p>
 ${ok?'':`<p class="dq-t">${scelle(f)?'Termine l’Histoire (étape 100) et franchis l’étage 20 pour ouvrir l’Abîme.':`Franchis d’abord l’étage ${cl+1}.`}</p>`}
 <div class="dq-tm"><span class="dq-tmp">${team.map(id=>B.pic(B.byId(id))).join('')}</span><span class="dq-tmi">${team.length?`${team.length}/5 · ${B.SHORT()?'puiss.':'puissance'} ${tp}`:'Aucun dragon dans l’équipe'}</span>${B.teamPick?`<button class="btn ghost dq-tmb" data-x="djv:eq:1">${B.SHORT()?'Changer':'Changer l’équipe'}</button>`:''}</div>
 <div class="dq-a">${done&&window.Limites?Limites.puce('dj'):''}<button class="btn ghost dq-ar" data-x="djv:to:${f-1}"${f>1?'':' disabled'} aria-label="Remonter à l’étage ${f-1}" title="Remonter">▲</button>${btn}<button class="btn ghost dq-ar" data-x="djv:to:${f+1}"${f<NF?'':' disabled'} aria-label="Descendre à l’étage ${f+1}" title="Descendre">▼</button></div></aside>
 <nav class="dq-g" aria-label="Étages du Donjon"><span class="dq-pr">${PROF.map((p,j)=>{const n=j*10+1,ok2=n<=cl+1;return `<button class="${j===pi?'on':''}" data-x="djv:to:${j===pi?f:clamp(cl+1,n,j*10+10)}" style="--pc:${p.c}"${ok2||j===pi?'':' disabled'} aria-label="${p.n}" title="${p.n}">${['I','II','III'][j]}</button>`}).join('')}</span>${Array.from({length:10},(_,i)=>{const n=P0+i+1,kk=kindOf(n);return `<button class="${kk}${n===f?' on':''}" data-x="djv:to:${n}" aria-label="Étage ${n}, ${{done:'vaincu',cur:'à conquérir',lock:'scellé'}[kk]}"${n===f?' aria-current="true"':''}>${n}</button>`}).join('')}</nav>
 <p class="dq-hint">Glisse pour descendre ou remonter · ↑ ↓ au clavier</p><div class="dq-msg" aria-live="polite"></div><div class="dq-fade"></div><button class="btn ghost dq-skip" data-x="djv:skip">Passer ›</button>${E.eq?editeur():''}</div>`;
}
/* bouton du lieu sur l'accueil (liste des lieux de vHome) */
function lieu(){const cl=Math.min(B.SV.dj||0,NF);if(window.Debloc&&!Debloc.ok('dj'))return['dj','Donjon','🔒 '+Debloc.txt('dj'),''];return['dj','Donjon',scelle(cl+1)?'Abîme scellé · Histoire 100':cl>=NF?'Vaincu · '+(window.Limites&&Limites.reste('dj')<1?'entraînement libre':'rejoue pour le butin'):`Étage ${cl+1}/${NF} · niveau ${B.djDef(cl+1).L}`,cl===10||cl===20?'hot':'']}
/* boutons de fin de combat gagné (gardés par l'écran de gains) */
function boutons(r){if(r.f<NF&&scelle(r.f+1))return'<button class="btn big" data-act="storynext">Continuer l’Histoire</button><button class="btn ghost" data-go="dj">Retour au Donjon</button>';return `<button class="btn big" data-go="dj">${r.f<NF&&r.first?`Descendre à l’étage ${r.f+1}`:'Retour au Donjon'}</button>${r.f<NF&&!(r.first&&r.f%10===0)?`<button class="btn ghost" data-x="dj:${r.f+1}">Étage ${r.f+1} tout de suite</button>`:''}`}
/* résultat d'un combat du donjon (appelé par finishDj, après l'ajout du butin à la sauvegarde) */
function resultat(G){if(!G)return;const r=G.rew||{};E.pend=r.lost?{win:false,f:G.fl}:{win:true,f:G.fl,first:!!r.first,rew:r};if(!r.lost&&r.first&&G.fl===10){(B.SV.films=B.SV.films||{})['m-forges']=0;if(B.save)B.save()}}

/* ---------- le lieu sur la carte d'accueil : la Porte du Donjon ---------- */
function hub(h){
 try{
  textures();kitCharge();
  const cl=B.SV.dj||0,te=TEINTE(Math.min(NF,cl+1)),HX=11.4,HZ=-4.2,g=h.grp(HX,HZ,'dj',-.62),M=matieres(false),PS=[],FE=[],OR=[];
  g.scale.setScalar(1.12);M.pierre.color.set('#77727f');M.roc.color.set('#4a4652');
  /* butte rocheuse dans laquelle la porte est taillée */
  const mo=new T.SphereGeometry(1,18,10,0,2*PI,0,PI/2);mo.scale(2.7,2.7,1.9);mo.translate(0,-.1,-1.1);const mm=maille(g,uvs(mo,2),M.roc,true);
  const P=porte(g,M,PS,{w:1.7,hs:1.55,z:.72,th:.5,col:te.sc,plq:-1,OR});P.L.rotation.y=-.55;P.R.rotation.y=.62;
  PS.push(box(3.4,.22,1.6,0,.11,1.55),box(2.6,.18,.7,0,.3,1.2));
  /* cornes de pierre sur la clé de voûte */
  [-1,1].forEach(s=>PS.push(B.TG(new T.ConeGeometry(.16,1.1,6),s*.42,P.H+.95,.95,1,1,1,0,0,-s*.55)));
  /* deux piliers à feu */
  [-1,1].forEach(s=>{PS.push(uvs(cylG(.24,.32,3.1,10,s*1.85,1.55,1.15),.5,.8),box(.62,.3,.62,s*1.85,3.2,1.15),cylG(.26,.16,.3,10,s*1.85,3.45,1.15))});
  [-1,1].forEach(s=>FE.push(...gChaine(new V3(s*.95,P.H+.35,1.12),new V3(s*.62,1.55,1.18),.09)));
  maille(g,fusion(PS),M.pierre,true);maille(g,fusion(FE),M.fer,true);maille(g,fusion(OR),M.or,true);
  const fires=[-1,1].map(s=>feu(g,s*1.85,3.6,1.15,1,te.feu));
  /* lueur qui monte de l'intérieur, sceau qui tourne au sol */
  const gm=new T.SpriteMaterial({map:TX.halo,color:te.feu,transparent:true,opacity:.75,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),gl=new T.Sprite(gm);gl.scale.set(2.8,3.2,1);gl.position.set(0,1.1,.3);g.add(gl);
  const sm=new T.MeshBasicMaterial({map:TX.rune,color:te.sc,transparent:true,opacity:.75,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}),sd=new T.Mesh(new T.CircleGeometry(1.25,40),sm);sd.rotation.x=-PI/2;sd.position.set(0,.41,2.05);g.add(sd);
  g.updateMatrixWorld(true);const wp=new V3(0,.9,.6);g.localToWorld(wp);fires.forEach(F=>{F.wp=new V3();F.f.getWorldPosition(F.wp)});
  h.HUB.an.push(t=>{fires.forEach(F=>{attise(F,t,1);braises(F,t,.8)});gm.opacity=.5+Math.sin(t*1.6)*.18;sd.rotation.z=t*.25;sm.opacity=.55+Math.sin(t*2.2)*.2;P.sm.opacity=.7+Math.sin(t*2.6)*.3;
   if(Math.random()<.05)B.emit(wp,Math.random()<.5?te.feu:'#ffe08a',(Math.random()-.5)*.5,.9+Math.random(),.3+Math.random()*.4,1500,-.2,.13);if(Math.random()<.012)B.smoke(wp,1,'#2a2028',1.1,.7)});
  h.HUB.lm[7]=h.V_(HX,3.9,HZ);
 }catch(e){console.warn('Donjon (accueil) :',e)}
}

/* ---------- la salle de combat du Donjon (décor de buildEnv) ---------- */
function salle(){
 if(!B||!B.V)return false;
 try{
  textures();kitCharge();
  const T3=B.T3,Ev=T3.env,sc=T3.scene,G=B.G,f=(G&&G.fl)||1,te=TEINTE(f),q=B.QL,gt=GEANT(f);E.pend=null;
  B.clr(Ev);Ev.rotation.y=0;T3.envAnim=[];T3.envName='donjon#'+f;
  T3.theme={sky:['#03030c','#1c1c44','#0a0a16'],sun:[.4,.4,-1],sunC:'#d6dcff',cloud:'#2c2c52',fog:te.br,fd:.02,hemi:['#aab4e6','#16142a',1.6],dl:['#ffd0a0',1.2],rim:te.feu,g:{g:['#6a6878','#48465a','#24222e'],ring:te.sc},amb:['#e8c9a0',.2,.25],liq:{a:'#0a0a1c',b:'#2c2c66',glow:.4,lvl:-.9,sc:.17,spec:.6},tc:['#2c2d3c','#363646','#22222e','#4c4c62','#30305a'],pk:[10,22],hill:0,mtn:0,rock:'#3c3c4c'};
  const fc=new T.Color(te.br).lerp(new T.Color('#06050a'),.5);sc.fog=new T.FogExp2('#000000',.019);sc.fog.color.copy(fc).convertLinearToSRGB();sc.background=sc.fog.color.clone();sc.environment=null;
  T3.hemi.color.set('#9a94c8');T3.hemi.groundColor.set('#24161a');T3.hemi.intensity=.78;T3.dl.color.set('#ffd2a6');T3.dl.intensity=1.25;T3.dl.position.set(7,26,15);T3.lb={h:.78,d:1.25};T3.rim.color.set(te.feu);
  if(B.FX.comp)B.FX.comp.uniforms.uG.value.set(1.03,.97,1.02);
  T3.envAnim.push((t,dt)=>{B.WIND.value=t;if(T3.fl)T3.fl.intensity*=Math.exp(-dt*.007);B.ptUpload(dt)});
  const M=matieres(false),PS=[],FE=[],KI=[],OS=[],OR=[],an=fn=>T3.envAnim.push(fn),add=o=>{if(o){KI.push(...o.kit);PS.push(...o.p)}};
  /* sol : dalles, double cercle de runes, bordure sculptée pierre & or, dalles extérieures */
  const fl=new T.Mesh(uvs(new T.CircleGeometry(13.35,64),4.2),M.dalle);fl.rotation.x=-PI/2;fl.position.y=.02;fl.receiveShadow=true;Ev.add(fl);
  const rm=new T.MeshBasicMaterial({map:TX.ring,color:te.sc,transparent:true,opacity:.4,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}),ri=new T.Mesh(new T.CircleGeometry(13.3,64),rm);ri.rotation.x=-PI/2;ri.position.y=.045;Ev.add(ri);
  const rm2=new T.MeshBasicMaterial({map:TX.rune,color:te.sc,transparent:true,opacity:.18,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}),ri2=new T.Mesh(new T.RingGeometry(7.2,9.8,56),rm2);ri2.rotation.x=-PI/2;ri2.position.y=.04;Ev.add(ri2);
  an(t=>{ri.rotation.z=t*.02;rm.opacity=.3+Math.sin(t*1.3)*.09;ri2.rotation.z=-t*.015;rm2.opacity=.14+Math.sin(t*1.7+1)*.06});
  const out=new T.Mesh(uvs(new T.RingGeometry(13.35,27,64,1),8.5),M.dalle.clone());out.material.color.set('#6e6a78');out.rotation.x=-PI/2;out.receiveShadow=true;Ev.add(out);
  PS.push(uvs(cylG(13.4,13.58,.32,64,0,.1,0,true),20,.1));
  OR.push(B.TG(new T.TorusGeometry(13.36,.055,6,64),0,.04,0,1,1,1,PI/2,0,0));
  for(let i=0;i<32;i++){const a=i/32*2*PI,x=Math.sin(a)*13.52,z=Math.cos(a)*13.52,front=z>6.5&&Math.abs(x)<11.5,h=front?.15:.34;
   PS.push(uvs(box(2.55,h,.52,x,h*.42,z,a),.7,.15));if(!front&&i%4===0){PS.push(uvs(box(.85,.6,.85,x,.3,z,a),.3,.25));OR.push(box(.56,.09,.56,x,.62,z,a),box(.42,.03,.42,Math.sin(a)*12.6,.025,Math.cos(a)*12.6,a))}}
  /* mur de la salle, colonnade, arcs et clés de voûte */
  /* v296 (decors 11) : mur = couleur du mur (plus froide : la lumière des feux le rougissait) ; halo = [couleur, taille, opacité] derrière la place du boss */
  let HA=null;const FOND={mur:'#5c7391',halo:['#7f9fe0',30,.62]};M.mur.color.set(FOND.mur);
  {const h=new T.Mesh(new T.CylinderGeometry(RW-.35,RW-.35,FOND.halo[1]*.7,20,1,true,2.648-FOND.halo[1]/RW/2,FOND.halo[1]/RW),new T.MeshBasicMaterial({map:TX.halo,color:FOND.halo[0],transparent:true,fog:false,opacity:FOND.halo[2],depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,side:T.BackSide}));h.position.y=5.5;h.raycast=()=>{};Ev.add(h);HA=h.material}
  maille(Ev,uvs(new T.CylinderGeometry(27,27,22,56,1,true),2*PI*27/4,22/4),M.mur).position.y=9;
  const R1=19.5,ang0=[];for(let a=55;a<=305;a+=25)ang0.push(a*PI/180);
  ang0.forEach((a,i)=>{const x=Math.sin(a)*R1,z=Math.cos(a)*R1;add(gPilier(10,x,z,a,OR));
   if(i<ang0.length-1){const b=ang0[i+1],ma=(a+b)/2,mx=Math.sin(ma)*R1*Math.cos(12.5*PI/180),mz=Math.cos(ma)*R1*Math.cos(12.5*PI/180),rr=R1*Math.sin(12.5*PI/180);
    {const tg=new T.TorusGeometry(rr,.42,6,14,PI);PS.push(uvs(B.TG(tg,mx,9.7,mz,1,1,1,0,ma,0),1,.3));PS.push(uvs(box(.9,1.05,.95,mx,9.7+rr,mz,ma),.3,.35));OR.push(box(.45,.45,.16,mx-Math.sin(ma)*.48,9.7+rr,mz-Math.cos(ma)*.48,ma,0,PI/4))}}});
  /* torches sur un pilier sur deux */
  const fires=[];ang0.forEach((a,i)=>{if(i%2||(q===0&&i%4))return;const x=Math.sin(a)*(R1-.85),z=Math.cos(a)*(R1-.85),br=new T.CylinderGeometry(.05,.05,.7,6);br.rotateX(PI/2);br.rotateY(a);FE.push(B.TG(br,x,4.3,z),cylG(.16,.07,.26,8,Math.sin(a)*(R1-1.15),4.45,Math.cos(a)*(R1-1.15)));fires.push(feu(Ev,Math.sin(a)*(R1-1.15),4.62,Math.cos(a)*(R1-1.15),1.15,te.feu))});
  /* grande porte scellée au fond, statues, plaque, torches de garde */
  const gz=-24.6,gw=gt?6.4:5.6,gh=gt?6.6:5.8,pg=new T.Group();pg.position.z=gz;Ev.add(pg);const PSg=[],ORg=[];
  const D=porte(pg,M,PSg,{w:gw,hs:gh,z:0,th:1.2,fac:5.5,top:gh+gw/2+8,col:te.sc,plq:f-1,OR:ORg});maille(pg,fusion(PSg),M.pierre,true);maille(pg,fusion(ORg),M.or,true);
  [-1,1].forEach(s=>{add(gStatue(s*(gw/2+3.2),gz+2.2,-s*.25,gt?6:5));
   const tx=s*(gw/2+1.65),tz=gz+.65,kt=kitG('torche',1.25,tx,4.3,tz,0,0,.24);if(kt)KI.push(kt);else FE.push(B.TG(new T.CylinderGeometry(.05,.05,.7,6),tx,5.1,tz+.2,1,1,1,PI/2,0,0),cylG(.16,.07,.26,8,tx,5.25,tz+.5));
   fires.push(feu(Ev,tx,5.42,tz+.5,1.2,te.feu))});
  an(t=>{D.sm.opacity=.68+Math.sin(t*2.2)*.3});
  const SA=Ev.userData.salle={rm,rm2,mur:M.mur,halo:HA,D,feux:fires,lampes:[]};/* v336 : étage 30 */
  /* braseros (les seules vraies lumières de la salle, avec la lumière du jeu) */
  const BR=[[150,1],[210,1],[95,0],[265,0]];BR.forEach(([d,l],i)=>{const a=d*PI/180,x=Math.sin(a)*15.6,z=Math.cos(a)*15.6,kb=kitG('brasero',1.3,x,0,z);if(kb)KI.push(kb);else{for(let k=0;k<3;k++){const t=k*2.094;FE.push(B.TG(new T.CylinderGeometry(.05,.05,1.2,5),x+Math.sin(t)*.32,.57,z+Math.cos(t)*.32,1,1,1,Math.cos(t)*.22,0,-Math.sin(t)*.22))}FE.push(cylG(.7,.38,.4,12,x,1.07,z));OR.push(B.TG(new T.TorusGeometry(.67,.04,5,16),x,1.24,z,1,1,1,PI/2,0,0));const c=new T.Mesh(new T.SphereGeometry(.5,12,6),M.braise);c.scale.set(1,.22,1);c.position.set(x,1.19,z);c.receiveShadow=true;Ev.add(c)}fires.push(feu(Ev,x,kb?.88:1.36,z,1.65,te.feu));
   if(l&&(q>0||i===0)){const L=new T.PointLight(te.feu,1.65,34,1.2);L.position.set(x*.92,3.4,z*.92);Ev.add(L);SA.lampes.push(L);an(t=>L.intensity=1.55+Math.sin(t*11+i)*.15+Math.sin(t*6.3+i*2)*.11)}});
  /* chaînes qui pendent du plafond qu'on ne voit pas */
  for(let i=0;i<(q?9:5);i++){const a=lerp(.75,5.55,hh(i,31)),r=lerp(14.5,21,hh(31,i)),x=Math.sin(a)*r,z=Math.cos(a)*r,y=lerp(8,13,hh(i,9));const kc=kitG('chaine',22-y,x,y,z);if(kc)KI.push(kc);else FE.push(...gChaine(new V3(x,22,z),new V3(x,y,z),.13))}
  /* os, dalles brisées le long du mur */
  if(q>0){const o=gOs(22,16,23,.9,5.4,f+40);KI.push(...o.kit);OS.push(...o.p);for(let i=0;i<6;i++){const a=lerp(1,5.3,hh(i,77)),r=lerp(14.2,17,hh(77,i)),k=kitG(i&1?'dalle_a':'dalle_b',.4,Math.sin(a)*r,0,Math.cos(a)*r,a*3);if(k)KI.push(k)}
   [[1.15,17.2],[5.05,17.6]].forEach(([a,r],i)=>{const k=kitG('pilier_b',2.6,Math.sin(a)*r,0,Math.cos(a)*r,a+i*2);if(k)KI.push(k)});
   {const k=kitG('coffre',1,gw/2+1.6,0,gz+3.4,-.4);if(k)KI.push(k)}}
  maille(Ev,fusion(PS),M.pierre,true);maille(Ev,fusion(FE),M.fer,true);maille(Ev,fusion(OS),M.os);maille(Ev,fusion(OR),M.or,true);if(KI.length&&M.kit)maille(Ev,fusion(KI),M.kit,true);else KI.forEach(x=>x.dispose());
  an(t=>fires.forEach(F=>attise(F,t,1)));
  Ev.updateMatrixWorld(true);fires.forEach(F=>{F.wp=new V3();F.f.getWorldPosition(F.wp)});an(t=>fires.forEach(F=>braises(F,t,.85)));
  /* braises, poussières lumineuses et lueurs runiques dans la lumière ; brume au ras du sol */
  {const cDust=new T.Color('#f0d4ac'),cEmb=new T.Color('#ffa846'),D=nuageBraises(Ev,Math.round(360*B.DET),i=>{const k=i%10,a=rd(0,2*PI),r=k<4?rd(12.5,20):rd(2,23);
    if(k<4)return{x:Math.sin(a)*r,y:rd(.4,11),z:Math.cos(a)*r,vy:rd(.22,.54),r:cEmb.r,g:cEmb.g,b:cEmb.b,s:rd(.14,.25),m:.85};
    if(k<6)return{x:Math.sin(a)*r,y:rd(.3,12),z:Math.cos(a)*r,vy:rd(.08,.25),r:cDust.r,g:cDust.g,b:cDust.b,s:rd(.11,.18),m:2};
    return{x:rd(-22,22),y:rd(.2,14),z:rd(-24,12),vy:rd(.06,.2),r:cDust.r,g:cDust.g,b:cDust.b,s:rd(.08,.14),m:0}},te.feu,te.sc);
   an((t,dt)=>{const dtt=dt/1000,{pa,vel,ph,n,mat}=D;for(let i=0;i<n;i++){let y=pa[i*3+1]+vel[i*3+1]*dtt;if(y>14)y=.1;pa[i*3+1]=y;pa[i*3]+=Math.sin(t*.75+ph[i])*.004;pa[i*3+2]+=Math.cos(t*.65+ph[i])*.0035}
    D.pts.geometry.attributes.position.needsUpdate=true;mat.uniforms.uT.value=t;mat.uniforms.uK.value=T3.renderer.getDrawingBufferSize(_v2).y/(2*Math.tan(T3.camera.fov*PI/360))})}
  for(let i=0;i<(q?10:5);i++){const s=new T.Sprite(new T.SpriteMaterial({map:TX.halo,color:new T.Color(te.br).lerp(new T.Color('#8a80a0'),.35),transparent:true,opacity:rd(.12,.22),depthWrite:false}));const a=rd(.6,5.7),r=rd(14,22);s.position.set(Math.sin(a)*r,rd(.5,1.8),Math.cos(a)*r);s.scale.set(rd(12,20),rd(3,5),1);Ev.add(s);const ph=rd(0,6);an(t=>s.position.x+=Math.sin(t*.12+ph)*.004)}
  return true;
 }catch(e){console.warn('Donjon (salle) :',e);return false}
}

/* ---------- style de l'écran ---------- */
function style(){
 if(document.getElementById('dq-css'))return;const s=document.createElement('style');s.id='dq-css';s.textContent=`
.dq{position:fixed;inset:0;pointer-events:none;z-index:4}
.dq-p{position:fixed;left:max(14px,var(--sl,0px));bottom:max(14px,var(--sb,0px));width:min(400px,44vw);padding:12px 14px 12px;border-radius:16px;background:rgba(12,8,22,.74);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.14);box-shadow:0 12px 34px rgba(0,0,0,.55);pointer-events:auto;transition:opacity .35s,transform .35s}
.dq-p.cur{border-color:rgba(255,209,102,.55)}.dq-p.lock{border-color:rgba(255,110,130,.3)}
.dq-h{display:flex;align-items:baseline;gap:10px}.dq-n{font-family:Anton,Impact,sans-serif;font-size:30px;line-height:1;letter-spacing:.02em}.dq-n small{font-size:15px;color:var(--muted)}
.dq-s{margin-left:auto;font-size:12px;font-weight:800;padding:3px 10px;border-radius:99px;white-space:nowrap}.dq-s.done{background:#244a2a;color:#b9f3a6}.dq-s.cur{background:var(--gold);color:#1c1238}.dq-s.lock{background:#4a1822;color:#ffb3bf}
.dq-b{display:flex;gap:10px;align-items:center;margin:8px 0 4px}.dq-b .por{width:46px;height:46px;flex:none;display:block}.dq-b .por img{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}
.dq-b b{display:block;font-size:17px;line-height:1.15}.dq-b small{display:block;font-size:12.5px;color:var(--muted);line-height:1.3}
.dq-r,.dq-t{margin:4px 0 0;font-size:12.5px;line-height:1.35;color:#e6ddfa}.dq-r b{color:var(--gold)}.dq-t{color:var(--muted)}.dq-ok{color:#b9f3a6;font-weight:700}
.dq-a{display:flex;gap:8px;align-items:stretch;margin-top:10px}.dq-a .btn.big{flex:1;padding:10px 14px}.dq-ar{min-width:46px;padding:8px 10px;font-size:16px}
.dq-g{position:fixed;right:max(12px,var(--sr,0px));top:50%;transform:translateY(-46%);display:grid;gap:4px;pointer-events:auto;transition:opacity .35s}
.dq-pf{margin:3px 0 0;font-size:12px;font-weight:800;color:var(--pc);letter-spacing:.02em}
.dq-pr{display:flex;gap:2px;margin-bottom:3px}.dq-g .dq-pr button{width:12px;flex:1;height:20px;font-size:10px;border-color:color-mix(in srgb,var(--pc) 55%,transparent);color:var(--pc)}.dq-g .dq-pr button.on{background:var(--pc);color:#140c08}.dq-g .dq-pr button:disabled{opacity:.35;cursor:default}
html.short .dq-pf{font-size:10.5px;margin:1px 0 0}html.short .dq-g .dq-pr button{height:17px}
.dq-g button{width:38px;height:27px;border-radius:9px;border:1px solid rgba(255,255,255,.22);background:rgba(12,8,22,.66);color:#fff;font:800 12.5px Inter,system-ui,sans-serif;cursor:pointer;padding:0}
.dq-g .done{border-color:#7fd06a;color:#b9f3a6}.dq-g .cur{border-color:var(--gold);color:var(--gold);box-shadow:0 0 12px rgba(255,209,102,.45)}.dq-g .lock{color:#a99cbf;border-color:rgba(255,255,255,.1);background:rgba(6,4,12,.7)}
.dq-g .on{background:var(--gold);color:#1c1238;border-color:var(--gold)}.dq-g button:focus-visible{outline:3px solid var(--gold);outline-offset:2px}
.dq-hint{position:fixed;right:64px;bottom:14px;margin:0;font-size:12px;color:#d9d2ea;opacity:.8;pointer-events:none;text-shadow:0 1px 4px #000}
.dq-msg{position:fixed;left:50%;top:21%;transform:translate(-50%,8px);width:min(92vw,720px);text-align:center;pointer-events:none;opacity:0;transition:opacity .5s,transform .5s}
.dq-msg.on{opacity:1;transform:translate(-50%,0)}.dq-msg h2{font-size:clamp(30px,6vw,58px);color:var(--gold);text-shadow:0 4px 22px #000,0 0 30px rgba(255,170,60,.35)}
.dq-msg.def h2{color:#ff8a98}.dq-msg.sub h2{color:#fff}.dq-msg p{margin:8px auto 0;max-width:60ch;font-size:15px;font-weight:600;color:#fff;text-shadow:0 2px 8px #000,0 0 3px #000}
.dq-tm{display:flex;align-items:center;gap:8px;margin:7px 0 0}.dq-tmp{display:flex;gap:3px;flex:none}.dq-tmp .por{width:30px;height:30px;display:block;flex:none}.dq-tmp .por img{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}
.dq-tmi{font-size:12px;color:var(--muted);flex:1;min-width:0;line-height:1.25}.dq-tm .dq-tmb{padding:5px 11px;font-size:12.5px;min-height:0;white-space:nowrap}
.dq-eq{position:fixed;inset:0;background:rgba(6,4,12,.82);display:grid;place-items:center;pointer-events:auto;padding:64px 8px 8px;box-sizing:border-box}
.dq-eqin{width:min(840px,100%);max-height:100%;overflow:auto;box-sizing:border-box;background:rgba(18,12,32,.97);border:1px solid rgba(255,209,102,.45);border-radius:16px;padding:12px 14px;box-shadow:0 14px 40px rgba(0,0,0,.6)}
.dq-eqh{display:flex;align-items:center;gap:10px;margin-bottom:4px}.dq-eqh h3{flex:1;margin:0;font-size:19px}.dq-eqh h3 small{font:600 13px Inter,system-ui,sans-serif;color:var(--muted);margin-left:8px}.dq-eqs{margin:0 0 8px;font-size:12.5px;color:var(--muted)}
.dq-eqin .pick{margin-bottom:0}body.dq-cine .dq-eq{display:none}
html.short .dq-tmp .por{width:24px;height:24px}html.short .dq-tm{margin-top:4px;gap:6px}html.short .dq-eq{padding:50px 4px 4px}html.short .dq-eqin{padding:8px 10px}html.short .dq-eqh h3{font-size:16px}html.short .dq-eqs{display:none}
.dq-fade{position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .45s}.dq-fade.on{opacity:1}
.dq-skip{position:fixed;right:max(14px,var(--sr,0px));bottom:14px;display:none;pointer-events:auto}
body.dq-cine .dq-p,body.dq-cine .dq-g,body.dq-cine .dq-hint{opacity:0;pointer-events:none;transform:translateY(14px)}body.dq-cine .dq-g{transform:translateY(-46%)}body.dq-cine .dq-skip{display:block}
html.short .dq-p{width:min(345px,45vw);padding:8px 11px 9px;bottom:8px;left:max(8px,var(--sl,0px))}html.short .dq-n{font-size:23px}html.short .dq-n small{font-size:13px}
html.short .dq-b{margin:5px 0 2px}html.short .dq-b .por{width:36px;height:36px}html.short .dq-b b{font-size:15px}html.short .dq-b small,html.short .dq-r,html.short .dq-t{font-size:11.5px;line-height:1.3}
html.short .dq-a{margin-top:7px}html.short .dq-a .btn{min-height:40px}html.short .dq-a .btn.big{font-size:16px;padding:6px 10px}
html.short .dq-g{gap:3px;top:calc(50% + 18px)}html.short .dq-g button{height:22px;width:32px;font-size:11.5px}html.short .dq-hint{display:none}html.short .dq-msg{top:17%}html.short .dq-msg p{font-size:13px}
/* v294 : téléphone : le panneau commence sous la barre du haut (il en sortait : nom du boss illisible), son contenu défile, les boutons restent en bas */
html.short .dq-p{max-height:calc(var(--zh,100vh) - 60px);overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}html.short .dq-a{position:sticky;bottom:-9px;z-index:2;margin:16px -11px -9px;padding:6px 11px 9px;background:rgba(13,9,24,.97);border-radius:0 0 15px 15px}html.short .dq-a::before{content:'';position:absolute;left:0;right:0;bottom:100%;height:16px;background:linear-gradient(rgba(13,9,24,0),rgba(13,9,24,.97));pointer-events:none}
html.rot .dq-p{width:min(345px,calc(var(--vw)*45))}html.rot .dq-msg{width:min(720px,calc(var(--vw)*92))}
html.w759:not(.short) .dq-p{width:auto;right:60px}
@media(prefers-reduced-motion:reduce){.dq-msg,.dq-p{transition:none}}`;document.head.appendChild(s);
}
function init(b){B=b;style();/* 30 étages seulement si index.html sait les lancer (patch des Titans) ; sinon les 10 d'avant */try{const d=b.djDef(11);NF=d&&d.f===11?30:10}catch(e){NF=10}}
/* avant init : réponses neutres (render() peut appeler avant) */
const sur=(f,v)=>(...a)=>{if(!B)return v;try{return f(...a)}catch(e){console.warn('Donjon :',e);return v}};
window.Donjon={init,hub:sur(hub,undefined),lieu:sur(lieu,['dj','Donjon','','']),vue:sur(vue,''),apres,actif,frame,salle,resultat,boutons,x,def,get NF(){return NF},PROF,DREG,
 /* pour les essais seulement */ get __e(){return E},get __b(){return B},get __kit(){return KIT}};
})();
