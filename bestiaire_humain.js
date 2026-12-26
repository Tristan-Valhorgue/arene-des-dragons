/* Humanoïdes du bestiaire. Dimensions en mètres locaux, face +Z.
   Un lot de triangles par matière, construit une fois par type dans le cache Boss3D. */
(()=>{
'use strict';
const designs={
// stature, carrure, teint, étoffe, métal, oeil, coiffure, arme, signes distinctifs
 ct_noyeur:[2.09,1.04,'407875','135165','476870','40efde','wrap','harpoon','hide coral fins'],
 ct_chanteuse:[2.13,.77,'74afc1','208ea5','7bc8c9','7affef','veil','fan','robe fins pearl'],
 ct_noye:[2.04,.92,'90a889','344859','465559','86ffbb','skull','knife','dead torn bones'],
 ct_forban:[2.05,.95,'a46a52','663235','495568','fbb354','wrap','sabre','sash pouch twin'],
 ct_grappin:[2.16,1.1,'935232','254152','507890','73d4ff','band','hook','pack beard sash'],
 ct_canonnier:[2.18,1.18,'b6704d','773627','614839','ff9126','wrap','cannon','pouch beard pack'],
 ct_corsaire:[2.21,.97,'328577','275372','337a84','67ffde','hat','sabre','coat coral fins'],
 ct_amiral:[2.56,1.26,'316260','162a54','9a6143','56ebda','tricorn','great','coat cape coral relic plume'],
 ct_sorciere:[2.38,.85,'598588','24456f','48767c','62eeff','hood','orb','robe fins pearl torn'],
 hist_spectre_givre:[2.26,.82,'82d4ed','4774a7','acd4e1','9cffff','hood','sickle','robe crystal mask torn'],
 hist_noye_lanterne:[2.12,.97,'688f7d','2b5b54','725645','6dffcc','wrap','lantern','coat dead pearl'],
 hist_momie_soleil:[2.31,1.07,'c9ab7a','31797a','be863a','ffca4c','crown','sickle','dead relic wraps buckler'],
 hist_faucheur_voile:[2.43,.88,'c1bbb6','322948','635d80','b494ff','hood','scythe','robe dead cape bones'],
 hist_automate_airain:[2.48,1.27,'81623c','554b46','876035','fcba43','helm','pick','armor clock plume buckler'],
 vc_forgeron_cendre:[2.38,1.24,'96442c','653435','5e4340','ff7330','wrap','hammer','hide beard spikes sash'],
 vc_gardien_creuset:[2.51,1.27,'653a2d','72211d','56434a','ff8731','helm','great','armor shield spikes'],
 mob_capitaine_epave:[2.28,1.11,'739487','423754','785645','3bffbd','tricorn','sabre','coat dead cape fins'],
 mob_forgeron_orque:[2.19,1.28,'79854a','62322a','614338','ff9942','helm','hammer','orc hide pouch'],
 mob_valkyrie_neige:[2.36,.98,'afcbdb','516fb3','bdcfeb','90e8ff','veil','sword','armor wings skirt shield'],
 gobelin:[1.65,.85,'819943','793424','54443a','ffbc38','band','knife','gob pouch twin'],
 chevalier:[2.24,1.08,'bf8767','1f507c','607d9c','70e7ff','helm','sword','armor shield plume cape'],
 paladin:[2.42,1.19,'977962','61224a','363347','ff9636','crown','great','armor cape horns relic'],
 squelette:[2.13,.83,'d1bd98','532e68','574e61','a66aff','skull','sword','dead buckler torn'],
 orque:[1.86,1.24,'647c40','643a2c','514655','ff9c32','crest','cleaver','orc hide spikes'],
 orquechef:[2.18,1.36,'70834a','8a1f26','514755','ffc64c','crown','axe','orc armor horns cape spikes'],
 bandit:[2.04,.94,'b87953','824033','504859','ffb25d','hood','knife','mask pouch twin'],
 lancier:[2.25,1,'bc8363','245581','76869d','8df6ff','helm','spear','armor plume buckler'],
 chasseur:[2.16,.94,'af754a','365737','695647','ceef70','hood','javelin','quiver hide pouch'],
 mage:[2.29,.89,'372545','432570','584984','b774ff','hood','orb','robe mask relic cape'],
 assassin:[2.09,.86,'735047','302044','433456','eb63ff','hood','sickle','mask twin torn spikes'],
 berserker:[2.35,1.21,'be7651','253859','52677a','81ecff','crest','axe','beard bare twin hide'],
 chamane:[1.91,.86,'7e983a','3a563f','544146','6cff80','skull','totem','gob robe antlers bones'],
 necro:[2.11,.88,'ac9f86','352348','535168','56ffd0','skull','scythe','robe dead horns bones torn'],
 pretresse:[2.26,.84,'b36c48','e5d6b1','be9252','ffe482','veil','sun','robe halo relic cape'],
 sorciere:[2.31,.86,'63734b','374c33','73534c','bbff45','hood','lantern','robe antlers torn pouch'],
 forban:[2,.99,'b16a4a','9a3226','474650','ffb571','band','sabre','beard pouch sash'],
 harpon:[2.18,1.12,'98614a','1c525e','456277','66dcef','wrap','harpoon','beard sash hide'],
 sarn:[2.4,1.1,'855643','871f35','252d4a','ff514a','tricorn','sabre','coat beard plume relic cape'],
 chevalier_peste:[2.37,1,'9eac61','35452e','464939','c7ff3a','hat','scythe','coat plague vial torn'],
 corsaire_corail:[2.23,1.07,'498e83','244360','306575','45ffbf','tricorn','sabre','coat dead coral sash'],
 samourai_braise:[2.45,1.12,'ac5933','9c211c','442431','ff6d21','kabuto','katana','armor horns mask'],
 valkyrie_glace:[2.44,.91,'b9c9de','3078a2','97b7d2','85feff','helm','spear','armor wings buckler skirt'],
 minotaure_forge:[2.72,1.38,'6a382d','892618','513939','ff811d','bull','hammer','bare horns hide spikes'],
 esprit_cerisier:[2.32,.82,'f0d7c6','d77799','c59381','ff639c','veil','fan','robe blossom sash'],
 automate_horloge:[2.39,1.13,'514137','5a3430','ad693e','67f7ff','helm','hammer','armor clock relic'],
 sentinelle:[2.55,1.15,'382d60','462882','39344e','bb66ff','crown','great','armor crystal cape'],
 ogre:[2.79,1.48,'966342','53412d','563d36','ffd054','wrap','club','orc bare bones hide'],
 troll:[2.38,1.42,'678ea9','454966','486478','adfcff','crest','club','orc bare crystal'],
 yeti:[2.56,1.38,'9cbacf','bed5e5','527a9c','47ffff','crest','fist','orc bare mane crystal'],
 cv_gobelot:[1.48,.78,'869f3b','794728','553933','ffb635','band','knife','gob twin sash'],
 cv_archer:[1.64,.77,'729147','405335','63643c','c4ff47','hood','bow','gob quiver'],
 cv_brute:[1.97,1.26,'627935','6b3924','735d43','ffcb42','helm','club','gob shield spikes armor'],
 cv_chaman:[1.83,.82,'829948','632b63','674763','c47cff','skull','totem','gob robe horns bones'],
 cv_roi:[2.17,1.22,'7b9139','9c2521','5c4352','ff7c23','crown','hammer','gob armor cape spikes relic'],
 cv_contre:[2.03,1.15,'758d37','844b24','5d5244','ffb537','helm','pick','gob armor pouch'],
 cv_garde:[1.85,.94,'79933f','614c34','645a51','ffb44d','helm','spear','gob armor buckler'],
 cv_sapeur:[1.56,.91,'8d9637','a64e28','4c3b38','ff7623','band','bomb','gob pouch pack'],
 cv_soufflet:[1.89,1.09,'78853a','653824','744834','ff7921','wrap','torch','gob pack hide'],
 cv_tambour:[1.75,.95,'82903e','95362a','594538','ffb348','crest','stick','gob drum twin'],
 cv_ossegrise:[1.94,.88,'9a9e79','473753','594e67','bd73f9','skull','scythe','gob robe bones torn']
};
const aliases={mob_noye_lanterne:'hist_noye_lanterne',mob_faucheur_voile:'hist_faucheur_voile',mob_automate_airain:'hist_automate_airain'};
const key=id=>aliases[id]||id.replace(/^hist_cv_/,'cv_');
function create(id){
 const cfg=designs[key(id)];if(!cfg)return null;
 const cave=id.startsWith('hist_cv_');
 const [height,b,skin,cloth,steel,light,hat,weapon,flags]=cfg;
 const traits=new Set(flags.split(' ')),has=k=>traits.has(k),gob=has('gob'),orc=has('orc'),dead=has('dead'),heavy=has('armor'),robe=has('robe'),bull=hat==='bull';
 const T=THREE,V=T.Vector3,pi=Math.PI,S=[-1,1],root=new T.Group(),parts={},colors={};
 const brass=has('wings')?'d4f5ff':has('dead')?'9d8a78':'d6a559',dark='181725',hide='492b22',bone='ebd6ae',edge='bdcbd5',hair=has('mane')?'ebf6ff':hat==='veil'?cloth:'332427';
 const h=gob?.75:orc?.89:1,head=gob?1.34:orc||bull?1.17:1,Y=.88*h,F=gob?.16:orc?.135:.055;
 let joint='body';
 const group=c=>joint+':'+(c===light?'eye':c===steel||c===brass||c===edge?'iron':'cloth');
 // Loft oval cross sections along a local spine. Subtle ambient shading is baked into the vertices.
 function loft(c,rows,N=16,flute=0){
  const k=group(c),p=parts[k]||(parts[k]={v:[],i:[],c:[]}),base=p.v.length/3;
  const col=colors[c]||(colors[c]=new T.Color('#'+c));
  for(let j=0;j<rows.length;j++){
   const [x,y,z,w,d=w,tilt=0]=rows[j];
   for(let i=0;i<N;i++){
    const a=2*pi*i/N,u=Math.sin(a),v=Math.cos(a),r=1+flute*Math.cos(8*a+.25*j);
    p.v.push(x+w*u*r,y+tilt*Math.abs(u),z+d*v*r);
    const q=(.86+.14*v)*(.81+.19*Math.min(1,j))*(1+.045*Math.cos(3*a+j));
    p.c.push(col.r*q,col.g*q,col.b*q);
    if(j){const l=base+(j-1)*N+i,r=base+(j-1)*N+(i+1)%N;p.i.push(l,r,l+N,r,r+N,l+N)}
   }
  }
  const last=base+(rows.length-1)*N;
  for(let i=1;i<N-1;i++)p.i.push(base,base+i+1,base+i,last,last+i,last+i+1);
 }
 function orb(c,x,y,z,w,d=w,l=w){
  loft(c,[-1,-.8,-.4,0,.4,.8,1].map(t=>[x,y+t*d,z,w*Math.sqrt(1-t*t+.001),l*Math.sqrt(1-t*t+.001)]),12);
 }
 function rod(c,a,z,r,end=r,n=9){
  const p=new V(...a),q=new V(...z),dir=q.clone().sub(p).normalize();
  const rot=new T.Quaternion().setFromUnitVectors(new V(0,1,0),dir),part=parts[group(c)],first=part?part.v.length:0;
  loft(c,[[0,0,0,r],[0,p.distanceTo(q),0,end]],n);
  const arr=parts[group(c)].v,tmp=new V();
  for(let i=first;i<arr.length;i+=3)tmp.fromArray(arr,i).applyQuaternion(rot).add(p).toArray(arr,i);
 }
 const chain=(c,pts,r)=>{for(let i=1;i<pts.length;i++)rod(c,pts[i-1],pts[i],r)};
 const gem=(x,y,z,r)=>{orb(brass,x,y,z,r*1.35,r*1.58,r*.58);loft(light,[[x,y-r,z+.4*r,.002],[x,y,z+.48*r,r,r*.75],[x,y+r,z+.4*r,.002]],6)};
 const belt=(c,y,w,d,t=.04,z=0)=>loft(c,[[0,y,z,w,d],[0,y+t,z,w,d]],24);
 const torso=has('bare')?skin:heavy?steel:cloth;
 const thigh=dead?bone:has('bare')?skin:dark;
 // Weight sits over the bent forward knee. Greaves flare at the knee, taper above the foot.
 const stealth=has('twin')||weapon==='bow',sturdy=has('shield')||orc||bull;
 for(const s of S){
  if(robe)continue;
  joint=s<0?'legR':'legL';
  const coat=has('coat'),x=s*(coat?.155*b:.17*b+(s<0?.08:.04)+(sturdy?.05:0)),z=(s<0?1:-1)*(coat?.04:stealth?.22:.11),kx=x*.94,kz=z+(coat?.012:.075)+(gob?.09:0),w=dead?.047:.093*b;
  if(!coat)loft(thigh,[[kx,.42*h,kz,w,.085],[kx,.53*h,kz,w*1.1,w],[s*.17*b,.73*h,z*.47,w*1.36,w*1.44],[s*.13*b,Y+.06,0,w*1.16,w*1.2]]);
  loft(dead?bone:hide,[[x,.103,z,w*.74,w],[x,.22*h,z,w*.77,w*.85],[x,.34*h,z+.03,w*1.05,w*1.15],[kx,.48*h,kz,w,.08]]);
  if(!dead&&!coat){
   loft(heavy?steel:hide,[[x,.105,z+.04,w*.91,w*1.11],[x,.23*h,z+.055,w*.86,w],[kx,.393*h,kz,w*1.06,w*1.18,.023]]);
   orb(heavy?steel:cloth,kx,.463*h,kz+.056,w*1.11,.108,w*.9);
   orb(brass,kx,.46*h,kz+.056+w*.85,.025,.037,.012);
  }
  loft(hide,[[x,.009,z+.066,.102*b,.187],[x,.077,z+.064,.11*b,.186],[x,.14,z+.005,.086*b,.122]]);
  loft(heavy?steel:dark,[[x,.004,z+.079,.108*b,.19],[x,.043,z+.079,.11*b,.195],[x,.082,z+.114,.097*b,.145]]);
 }
 joint='body';
 if(robe||has('coat')||has('skirt')){
  const hem=robe?.045:has('coat')?.26:.48;
  loft(cloth,[[0,hem,-.045,.446*b,.34,.04],[0,hem+.09,-.04,.42*b,.31],[0,Y-.02,0,.237*b,.19],[0,Y+.1,0,.20*b,.162]],48,.077);
  if(robe){
   for(const s of S)chain(brass,[[s*.069,Y,.19],[s*.095,(Y+hem)/2,.236],[s*.13,hem+.062,.292]],.008);
   for(let j=1;j<=4;j++)orb(brass,0,Y-j*.156,.193+.022*j,.014,.026,.008);
  }
  loft(brass,[[0,hem+.035,-.045,.447*b,.342,.04],[0,hem+.059,-.045,.44*b,.34,.04]],48,.077);
 }
 if(has('cape')||has('torn')||has('coat')){
  if(cave)joint='cape';
  for(let i=-5;i<=5;i++){
   const lis=i===-5||i===5,x=i*.092-(lis?Math.sign(i)*.03:0),lw=lis?.4:1,y=.14+.12*Math.abs(i/5)+(has('torn')?.25*Math.abs(Math.sin(i*12)):0);
   loft(lis?brass:cloth,[[x,y,-.44+.09*Math.sin(i),.056*lw,.022],[x*.87,Y,-.29+.048*Math.cos(i),.06*lw,.04],[x*.62,Y+.59,-.106,.054*lw,.03]],8);
  }
  joint='body';
 }
 if(id==='squelette'){
  rod(bone,[0,Y-.08,0],[0,Y+.7,0],.047);
  for(let i=0;i<6;i++)for(const s of S)chain(bone,[[0,Y+.2+i*.061,-.02],[s*(.14+i*.018),Y+.16+i*.061,.028],[s*.11,Y+.13+i*.061,.138],[0,Y+.16+i*.061,.15]],.021);
 }else{
  loft(torso,[[0,Y-.12,0,.25*b,.162],[0,Y+.05,0,.19*b,.139],[0,Y+.215,0,.193*b,.16],[0,Y+.43,.02,.292*b,.195],[0,Y+.546,.013,.32*b,.158],[0,Y+.61,.01,.16*b,.115],[0,Y+.645,F*.5,.087,.09]],32);
  if(heavy||has('hide')){
   for(let i=0;i<5;i++){
    const y=Y+.085+i*.094,w=(.20+i*.025)*b,d=.171+i*.012;
    loft(heavy?steel:hide,[[0,y,.018,w,d,.065],[0,y+.031,.018,w+.009,d+.012,.062],[0,y+.139,.008,w+.019,d-.018,.021]],24);
    loft(i===4?brass:dark,[[0,y,.018,w+.003,d+.005,.065],[0,y+.014,.018,w+.008,d+.009,.064]],24);
   }
  }else if(has('bare')){
   for(const s of S){orb(skin,s*.139*b,Y+.441,.14,.15*b,.102,.085);for(let i=0;i<3;i++)orb(skin,s*.064*b,Y+.14+i*.08,.148,.072*b,.055,.038)}
  }
  if(!heavy){
   chain(hide,[[-.215*b,Y+.58,.107],[-.115*b,Y+.439,.228],[.036,Y+.29,.213],[.169*b,Y+.074,.12]],.037);
   orb(brass,-.096*b,Y+.41,.26,.043,.043,.014);
  }
 }
 belt(hide,Y-.02,.261*b,.195,.102);belt(brass,Y+.053,.264*b,.199,.014);
 for(let i=-3;i<=3;i++)orb(brass,.069*i*b,Y+.018,.2*Math.sqrt(1-(i/4)**2),.014);
 gem(0,Y+.017,.207,.04);
 if(has('pouch')||has('vial'))for(let i=0;i<3;i++)orb(has('vial')?light:hide,.16+i*.044,Y-.052,.164-i*.04,.043,.084,.057);
 const tab=has('sash')?'b03928':cloth;
 if(!robe)loft(tab,[[0,Y-.365,.184,.131,.042,.065],[0,Y-.15,.17,.136,.049],[0,Y-.02,.147,.122,.043]],16,.1);
 if(has('relic')||has('clock'))gem(0,Y+.409,.239,has('clock')?.105:.064);
 if(has('clock'))for(let j=0;j<12;j++){
  const a=j*pi/6;
  rod(brass,[.141*Math.sin(a),Y+.409+.163*Math.cos(a),.253],[.171*Math.sin(a),Y+.409+.196*Math.cos(a),.251],.015);
 }
 if(has('wraps'))for(let j=0;j<9;j++)belt(j%2?bone:skin,Y+.082+j*.052,(.208+.013*j)*b,.196,.046);
 if(has('pearl'))for(let j=-5;j<=5;j++)orb(j%2?bone:brass,j*.039,Y+.36+.006*j*j,.238-.003*j*j,.026);
 // Skull, suborbital planes, brows and lower jaw.
 joint='head';
 const cy=Y+.747-(orc||gob?.048:0),cz=F+.012,face=dead?bone:has('mask')||hat==='helm'||hat==='kabuto'||has('plague')?dark:skin;
 const H=(x,y,z)=>[x*head,cy+y*head,cz+z*head];
 const dot=(c,x,y,z,w,d,l)=>orb(c,...H(x,y,z),w*head,d*head,l*head);
 rod(skin,[0,Y+.49,0],H(0,-.045,0),.107*b,.086*b);
 loft(face,[[-.139,.069,.073,.056],[-.095,.099,.098,.035],[-.037,.123,.114,.021],[.055,.128,.132,.007],[.117,.106,.115,0],[.151,.048,.075,0]].map(([y,w,d,z])=>[...H(0,y,z),w*head,d*head]),24);
 for(const s of S){
  dot(dark,s*.055,.006,.117,.052,.034,.023);
  dot(light,s*.055,.006,.14,.026,.012,.009);
  rod(face===dark?steel:face,H(.012*s,.026,.15),H(.115*s,.065,.09),.023*head,.032*head);
  dot(face,.073*s,-.043,.103,.043,.033,.039);
  if(gob||orc){
   rod(skin,H(.084*s,.002,.005),H(s*(gob?.35:.23),.127,-.101),.071*head,.002,12);
   rod(hide,H(.117*s,.018,.041),H(.277*s,.095,-.046),.032*head,.001);
   dot(brass,s*.154,-.018,.009,.014,.026,.015);
   rod(bone,H(s*.069,-.109,.159),H(s*.085,orc?.018:-.049,.183),.022*head,.002);
  }
  if(has('fins'))for(let j=0;j<5;j++)rod(j%2?steel:cloth,H(.102*s,.029,-.014),H((.256+.042*Math.sin(j))*s,.238-j*.073,-.123),.048,.002,6);
  if(has('horns')||has('antlers')||bull){
   const l=bull?.45:.31,A=H(s*.083,.084,0),B=H(s*l,.16,-.043),C=H(s*(l+.024),.31,.048);
   rod(brass,A,B,.061,.032);rod(bone,B,C,.034,.001);
   if(has('antlers'))for(let j=1;j<=3;j++)rod(bone,H(s*(.087+j*.057),.094+j*.018,-.015),H(s*(.08+j*.061),.255+.041*j,-.08),.019,.001);
  }
 }
 if(bull){dot(hide,0,-.08,.165,.138,.093,.132);for(const s of S)dot(dark,s*.062,-.06,.278,.026,.019,.016)}
 else{
  rod(dead?dark:face===dark?steel:skin,H(0,.044,.127),H(0,-.06,has('plague')?.44:gob?.247:.177),.021,.031*head);
  if(!has('mask')&&face!==dark){
   dot(dark,0,-.091,.143,.065,.01,.012);
   if(dead)for(let i=-3;i<=3;i++)dot(bone,i*.018,-.095,.153,.008,.019,.009);
  }
 }
 if(has('beard')||has('mane'))for(let i=-4;i<=4;i++)rod(hair,H(i*.023,-.076,.12),H(i*.021,-.245+.02*Math.abs(i),.168),.034,.006);
 const hood=hat==='hood'||hat==='veil';
 if(hood){
  dot(cloth,0,.047,-.044,.178,.192,.16);
  for(const s of S)chain(cloth,[H(0,.169,.13),H(s*.121,.095,.123),H(s*.14,-.066,.099),H(s*.193,-.182,.066)],.048);
  for(let j=0;j<3;j++)belt(cloth,cy-.185+j*.035,.214-.014*j,.197,.041,cz);
 }
 if(['helm','crown','kabuto','hat','tricorn','wrap','band','skull'].includes(hat)){
  const helmet=hat==='helm'||hat==='kabuto'||hat==='crown',wide=hat==='hat'||hat==='tricorn',c=helmet?steel:hat==='skull'?bone:wide?dark:cloth;
  loft(c,[[...H(0,.05,0),.15*head,.16*head],[...H(0,.119,0),.148*head,.15*head],[...H(0,.187,-.01),.08*head,.097*head],[...H(0,.194,-.01),.018,.018]]);
  belt(helmet||wide?brass:cloth,cy+.043*head,.156*head,.17*head,.022,cz);
  if(wide)loft(dark,[[0,cy+.067,cz,.291,.252,.024],[0,cy+.087,cz,.306,.25,hat==='hat'?.02:.134]],hat==='hat'?24:6);
  if(helmet)for(const s of S){
   rod(steel,H(s*.118,.05,.077),H(s*.084,-.127,.116),.041,.029);
   for(let j=0;j<3;j++)rod(brass,H(0,-.043-j*.024,.181),H(s*.095,-.032-j*.025,.127),.006);
  }
  if(hat==='crown')for(let j=0;j<9;j++){const a=j*2*pi/9;rod(brass,H(.14*Math.sin(a),.068,.14*Math.cos(a)),H(.185*Math.sin(a),j%2?.214:.286,.185*Math.cos(a)),.044,.001,5)}
  if(hat==='kabuto')for(let j=0;j<3;j++)belt(steel,cy-.06+j*.04,.203-j*.015,.121,.035,cz-.079);
 }
 if(hat==='crest'||has('plume'))for(let j=0;j<10;j++)rod(has('plume')?'b0353c':cloth,H(0,.14,.07-j*.019),H(-.035,.355-j*.013,-.045-j*.038),.033,.012);
 if(has('plume'))for(let j=0;j<7;j++)rod(cloth,H(-.035,.233,-.26),H(.012,.22-j*.048,-.38-.01*j),.045,.007);
 if(has('halo'))for(let i=0;i<24;i++){
  const a=i*pi/12,p=t=>H(.295*Math.cos(t),.042+.295*Math.sin(t),-.164);
  rod(brass,p(a),p(a+pi/12),.013);if(i%3===0)orb(light,...p(a),.021)
 }
 if(has('blossom'))for(const s of S)for(let i=0;i<7;i++){
  const x=s*(.12+i*.047),y=cy+.11+Math.sin(i*.68)*.08;
  rod(hide,H(s*.09,.061,0),[x,y,0],.021,.007);
  for(let j=0;j<5;j++)orb(j%2?'fca3c3':cloth,x+.034*Math.cos(j*1.257),y+.034*Math.sin(j*1.257),.01,.036,.034,.019);
 }
 // Arms with swept shoulder lames, gauntlets and individually curled fingers.
 joint='body';
 if(has('sash')){
  belt(tab,Y+.048,.252*b,.201,.054);
  for(let i=0;i<2;i++)loft(tab,[[.28*b+i*.092,Y-.32-i*.11,.15,.029,.018],[.23*b,Y-.14,.179,.046,.023],[.182*b,Y+.06,.167,.056,.031]],8);
 }
 if(has('coat'))for(let j=0;j<4;j++){
  const v=Y+.152+j*.097;
  chain(brass,[[-.145,v,.209],[0,v-.028,.254],[.145,v,.209]],.011);
  for(const s of S)orb(brass,s*.145,v,.209,.021);
 }
 if(has('mane')||id==='ogre'||id==='troll'){
  for(let j=-9;j<=9;j++){
   const u=j/9,x=u*.3*b,z=.206-.1*u*u;
   rod(has('mane')?hair:skin,[x,Y+.58,z-.095],[x*1.14,Y+.28+.19*Math.abs(u)+.045*Math.sin(j*4),z+.056],.078,.003);
  }
 }
 const hands=[];
 for(const s of S){
  joint=s<0?'armR':'armL';
  const A=[s*.318*b,Y+.47,0],B=[s*.432*b,Y+.148,s<0?.038:-.084];
  const lift=robe?(s>0?.31:.21):stealth?(s<0?.24:.012):sturdy?.04:.14;
  const grip=has('drum')?[s*.29,Y+.27,.394]:[s*(stealth?.525:s<0?.47:.394)*b,Y+(s<0||robe||stealth?lift:.052),s<0?.354:.274];
  hands.push(grip);
  const r=(dead?.061:.105)*b;
  const sleeve=robe||has('coat')||has('sash')?cloth:heavy?dark:thigh;
  rod(sleeve,A,B,r*1.15,r*.77);rod(hide,B,grip,r*.97,r*.68);
  orb(heavy?steel:sleeve,...A,r*1.16,r*1.22,r*1.22);orb(steel,...B,r*.89);
  if(robe&&s>0){orb(light,...grip,.071);orb(light,grip[0],grip[1]+.186,grip[2],.062)}
  const mid=t=>B.map((v,i)=>v+(grip[i]-v)*t);
  rod(heavy?steel:hide,mid(.16),mid(.79),r*1.07,r*.78);
  for(const t of [.18,.47,.74])rod(t===.47?dark:brass,mid(t),mid(t+.05),r*(1.16-.37*t));
  orb(hide,...grip,.081,.093,.084);
  const [x,y,z]=grip;
  for(let j=0;j<4;j++)rod(dead?bone:heavy?steel:skin,[x-.041,y-.052+j*.032,z+.055],[x+.043,y-.052+j*.032,z+.068],.018,.016);
  if(heavy||has('spikes')||has('hide')||s<0&&!robe){
   const w=.155*b;
   for(let j=0;j<3;j++){
    const x=A[0]+s*(.047-j*.015),y=A[1]-.079+j*.077,d=w*(1-.09*j);
    loft(heavy||has('spikes')?steel:hide,[[x,y,0,d,d*1.19,-.047],[x,y+.075,0,d*.89,d*1.04],[x,y+.124,0,d*.38,d*.56]],14);
    loft(j===2?brass:dark,[[x,y,0,d*1.017,d*1.21,-.046],[x,y+.013,0,d*1.016,d*1.21,-.046]],14);
    orb(brass,x,y+.027,d*1.165,.015);
   }
  }
  if(has('spikes')||has('crystal')||has('coral'))for(let j=0;j<4;j++){
   const x=A[0]+s*.035,y=A[1]+.14,z=.1-j*.07;
   rod(has('crystal')?light:has('coral')?'ef5b51':bone,[x,y,z],[x+s*(.155+.04*j),y+.15+.09*Math.sin(j),z-.1],.052,.001,6);
  }
  if(has('wings')||has('mane'))for(let j=0;j<9;j++){
   const t=j/8;
   rod(has('wings')?(j%2?edge:'6ad2ff'):hair,[s*.22,Y+.51,-.08],[s*(.56+.48*t),Y+(has('wings')?1.12-.72*t:.76-.35*t),-.35],.091,.004,6);
  }
 }
 joint='body';
 if(has('quiver')||has('pack')){
  rod(hide,[.15,Y,-.194],[.27,Y+.68,-.215],.124,.126);
  if(has('quiver'))for(let j=0;j<5;j++)rod(bone,[.265,Y+.51,-.225],[.29+.031*j,Y+.87+.042*Math.sin(j),-.22],.012);
  else for(let j=0;j<3;j++)belt(steel,Y+.14+j*.21,.245,.14,.037,-.226);
 }
 if(has('drum')){
  belt(hide,Y-.12,.262,.248,.356,.41);
  for(const t of [-.128,.206])belt(brass,Y+t,.275,.25,.04,.41);
  for(let i=-3;i<3;i++)rod(bone,[.25*Math.sin(i),Y-.11,.41+.25*Math.cos(i)],[.25*Math.sin(i+.55),Y+.21,.41+.25*Math.cos(i+.55)],.014);
 }
 if(has('bones'))for(let j=-3;j<=3;j++)rod(bone,[j*.05,Y+.52,.198],[j*.057,Y+.326+Math.abs(j)*.04,.25],.026,.004);
 if(has('shield')||has('buckler')){
  joint='armL';
  const [x,y,z]=hands[1],w=has('shield')?.365:.274;
  if(has('shield')){
   for(const [a,d,c] of [[1,0,brass],[.921,.027,steel],[.81,.055,cloth]]){
    loft(c,[[x,y-.62*a,z+.142+d,.014,.028],[x,y-.31*a,z+.125+d,w*a,.056],[x,y+.32*a,z+.12+d,w*a,.06],[x,y+.45*a,z+.12+d,.21*a,.048]],10);
   }
   for(const s of S)chain(brass,[[x,y-.42,z+.239],[x+.218*s,y,z+.227],[x,y+.29,z+.24]],.018);
  }else{
   orb(brass,x,y,z+.114,w,w,.067);orb(steel,x,y,z+.142,w*.91,w*.91,.084);
   for(let j=0;j<10;j++)orb(brass,x+w*.79*Math.cos(j*pi/5),y+w*.79*Math.sin(j*pi/5),z+.188,.018);
  }
  gem(x,y,z+.24,.076)
 }
 for(const [i,[x,y,z]] of hands.entries()){
  if(i&&!has('twin')&&weapon!=='bow')break;
  joint=i?'armL':'armR';
  if(cave){
   if(weapon==='bow')joint=i?'arc':'fleche';
   if(['totem','scythe','torch'].includes(weapon))joint='baton';
   if(weapon==='bomb')joint='bombe';
  }
  const s=i?1:-1;
  const P=(u,v,t=0)=>[x+s*(u+.19*v),y+v,z+t];
  if(['knife','sword','sabre','katana','great','cleaver','sickle'].includes(weapon)){
   const l={knife:.46,sword:.89,sabre:.72,katana:1.04,great:1.18,cleaver:.59,sickle:.49}[weapon];
   const w={knife:.065,great:.119,cleaver:.153,katana:.043}[weapon]||.081;
   const curve=weapon==='sickle'?-.33:weapon==='sabre'||weapon==='katana'?.17:0;
   rod(hide,P(0,-.235),P(0,.15),.034);orb(brass,...P(0,-.236),.046);
   chain(brass,[P(-.168,.205),P(0,.124),P(.168,.205)],.029);orb(light,...P(0,.14,.04),.024);
   loft(edge,[0,.08,.23,.7,.84,1].map((t,j)=>[...P(curve*t*t,.15+l*t),[.47,.96,.78,.85,.77,.01][j]*w,.024]),6);
   chain(steel,[P(0,.17,.025),P(curve*.25,.15+.5*l,.025),P(curve*.64,.15+.8*l,.025)],.01);
  }else if(weapon==='bow'&&!i){
   rod(hide,P(0,-.224),P(0,.37),.012);rod(edge,P(0,.37),P(0,.49),.033,.001);
  }else if(weapon==='bow'){
   const pts=[P(-.21,-.68),P(.04,-.48),P(.128,0),P(.04,.48),P(-.21,.68)];
   chain(hide,pts,.034);rod(bone,pts[0],pts[4],.005);rod(brass,P(0,0),P(.13,0),.027);
  }else if(weapon==='cannon'){
   rod(steel,P(0,-.28,-.33),P(0,.19,.49),.131,.161,16);
   rod(brass,P(0,.16,.44),P(0,.203,.51),.174,.174,16);
   rod(dark,P(0,.199,.51),P(0,.213,.527),.121,.121,16);
  }else if(weapon==='hook'){
   rod(hide,P(0,-.24),P(0,.34),.043);
   for(const d of S)chain(edge,[P(0,.34),P(.18*d,.25),P(.21*d,.12),P(.136*d,.079)],.029);
   rod(steel,P(0,.33),P(0,.505),.061,.001);
  }else if(weapon==='bomb'){
   orb(dark,...P(0,0,.108),.18);rod(hide,P(0,.155,.1),P(0,.26,.1),.023);orb(light,...P(0,.27,.1),.038)
  }else if(weapon==='fan'){
   for(let j=-4;j<=4;j++)rod(j%2?cloth:bone,P(0,0),P(j*.082,.41-.014*j*j),.014,.055);
  }else if(weapon!=='fist'){
   const pole=['spear','harpoon','javelin','orb','sun','torch','totem','scythe','lantern'].includes(weapon),top=pole?.98:weapon==='stick'?.32:.614;
   rod(hide,P(0,pole?-.78:-.27),P(0,top),.032,.036);
   for(const yy of [.121,-.115,top-.084])rod(brass,P(0,yy),P(0,yy+.054),.044);
   const Q=(u,v)=>P(u,top+v);
   if(['spear','javelin','harpoon'].includes(weapon)){
    loft(edge,[[...Q(0,-.06),.033,.026],[...Q(0,.086),.09,.041],[...Q(0,.39),.002,.002]],6);
    if(weapon==='harpoon')for(const s of S)rod(steel,Q(0,.17),Q(s*.16,-.086),.05,.001);
   }else if(['axe','scythe','pick'].includes(weapon)){
    for(const dir of weapon==='scythe'?[1]:S){
     const reach=weapon==='scythe'?.58:.31;
     const pts=weapon==='axe'?[[.02,-.067],[.208,-.139],[.31,-.224],[.31,.158],[.15,.064],[.02,.051]]:[[0,-.057],[reach*.66,-.13],[reach,-.36],[reach*.71,-.046],[0,.055]];
     const shape=new T.Shape(pts.map(([u,v])=>new T.Vector2(dir*u,v)));
     const g=new T.ExtrudeGeometry(shape,{depth:.062,bevelSize:.014,bevelThickness:.012,bevelSegments:2});
     const p=parts[group(edge)],at=g.attributes.position,col=new T.Color('#'+edge);
     for(let j=0;j<at.count;j++){p.i.push(p.v.length/3);p.v.push(...P(at.getX(j),top+at.getY(j),at.getZ(j)-.03));p.c.push(col.r,col.g,col.b)}g.dispose();
    }
   }else if(weapon==='hammer'||weapon==='club'){
    rod(weapon==='club'?hide:steel,Q(-.24,0),Q(.24,0),.144,.144,8);
    for(const s of S)rod(brass,Q(.19*s,0),Q(.24*s,0),.161,.161,8);
   }else if(weapon==='stick')orb(bone,...Q(0,0),.057);
   else{
    orb(light,...Q(0,.065),.079);
    for(const d of S)chain(brass,[Q(0,-.082),Q(.14*d,.02),Q(.125*d,.156),Q((weapon==='sun'?0:.177)*d,.266)],.019);
    if(weapon==='totem')orb(bone,...Q(0,-.036),.097,.085,.083);
    if(weapon==='lantern')for(const s of S)rod(steel,Q(.12*s,-.06),Q(.12*s,.18),.022);
   }
  }
 }
 const pivots={armR:[-.318*b,Y+.47,0],armL:[.318*b,Y+.47,0],head:[0,cy-.112,cz],legL:[.13*b,Y,0],legR:[-.13*b,Y,0],
  cape:[0,Y+.59,-.106],arc:hands[1],fleche:hands[0],baton:hands[0],bombe:hands[0]};
 for(const [label,p] of Object.entries(parts)){
  const [part,k]=label.split(':');
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p.v,3));g.setAttribute('color',new T.Float32BufferAttribute(p.c,3));
  g.setIndex(p.i);g.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({name:k,vertexColors:true,side:T.DoubleSide,roughness:k==='iron'?.365:.76,metalness:k==='iron'?.53:.035,emissive:k==='eye'?new T.Color('#'+light):new T.Color(0),emissiveIntensity:k==='eye'?1.08:0});
  const mesh=new T.Mesh(g,mat);mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
  if(pivots[part])mesh.userData.socket={part,pivot:pivots[part]};
 }
 const scale=(cave?3:height)/(cy+.19*head);
 root.name='portrait_'+id;
 root.userData.grip=hands[0].map(v=>v*scale);
 root.userData.mouth=H(0,-.074,.18).map(v=>v*scale);
 if(cave){
  // Caverne.monte3D reparents these sockets; keep the root transform neutral.
  const sockets={},names={armR:'brasD',armL:'brasG',legR:'jambeD',legL:'jambeG',head:'tete'};
  for(const piece of root.children.slice()){
   piece.scale.setScalar(scale);
   const sock=piece.userData.socket;if(!sock)continue;
   const part=sock.part;
   if(!sockets[part]){
    const obj=sockets[part]=new T.Group();obj.name=names[part]||part;
    obj.position.fromArray(sock.pivot).multiplyScalar(scale);root.add(obj);
   }
   piece.position.copy(sockets[part].position).negate();
   sockets[part].add(piece);delete piece.userData.socket;
  }
  for(const name of ['arc','fleche','baton','bombe']){
   const prop=sockets[name];if(!prop)continue;
   const arm=name==='arc'?sockets.armL:sockets.armR;
   prop.position.sub(arm.position);arm.add(prop);
  }
  for(const [part,n,v] of [['armR','p_main',root.userData.grip],['head','p_sn',root.userData.mouth]]){
   const o=new T.Object3D();o.name=n;o.position.fromArray(v).sub(sockets[part].position);sockets[part].add(o);
  }
 }else root.scale.setScalar(scale);
 return root
}
/* créatures dont l'ancien modèle 3D reste affiché (retirer un nom = repasser au dessin d'ici) */
const garde=new Set('troll yeti necro sentinelle hist_spectre_givre hist_automate_airain cv_gobelot cv_archer cv_brute cv_chaman cv_roi cv_contre cv_garde cv_sapeur cv_soufflet cv_tambour cv_ossegrise'.split(' '));
window.BestiaireHumain={create,garde,has:id=>typeof id==='string'&&Object.prototype.hasOwnProperty.call(designs,key(id))&&!garde.has(key(id)),ids:Object.keys(designs)};
})();

