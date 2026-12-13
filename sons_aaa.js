/* Arène des Dragons — Refonte Sonore Studio AAA (fichier 100 % autonome).
   Remplace les bruitages agressifs / 8-bit par une synthèse Web Audio chaleureuse et cinématique :
   - Bus master studio : EQ chaleureux (anti-agressivité 6.5 kHz, chaleur 120 Hz) + compresseur doux
   - Réverbération stéréo algorithmique (ConvolverNode) donnant de l'espace et du relief aux sorts/impacts
   - Bruit rose naturel (au lieu du bruit blanc strident) pour les flammes, vagues, vents et impacts
   - 19 bruitages entièrement redessinés (UI bois-cristal, pièces d'or réalistes, impacts profonds,
     soins harpe-cristal, 5 éléments distincts, ultime cinématique, fanfares de victoire/coffre/niveau)
   - Gestion intelligente des rafales AoE (micro-décalage harmonieux sans saturation).
   Sans ce fichier, le jeu conserve exactement son système sonore d'origine. Les musiques et crédits restent intacts. */
(()=>{
'use strict';
const NOTE=n=>440*Math.pow(2,(n-69)/12);
let _ctx=null,_bus=null,_dry=null,_wet=null,_pink=null,_white=null;
const _last={};

/* ====================== 1. BUS MASTER STUDIO + RÉVERB STÉRÉO + BRUIT ROSE ====================== */
function ensureStudio(ctx){
 if(!ctx)return false;
 if(_ctx===ctx&&_bus)return true;
 _ctx=ctx;
 try{
  // Bus principal avec EQ doux (coupe la dureté > 6.5 kHz, réchauffe le bas-médium) + limiteur propre
  const low=ctx.createBiquadFilter();low.type='lowshelf';low.frequency.value=130;low.gain.value=2.2;
  const hi=ctx.createBiquadFilter();hi.type='highshelf';hi.frequency.value=6200;hi.gain.value=-4.0;
  const comp=ctx.createDynamicsCompressor();
  comp.threshold.value=-14;comp.knee.value=16;comp.ratio.value=4.5;comp.attack.value=.006;comp.release.value=.18;
  const master=ctx.createGain();master.gain.value=.88;
  low.connect(hi);hi.connect(comp);comp.connect(master);master.connect(ctx.destination);
  _bus=low;

  // Voies Dry / Wet (Réverb stéréo synthétique 1.35s chaleureuse et naturelle)
  _dry=ctx.createGain();_dry.gain.value=.92;_dry.connect(_bus);
  const conv=ctx.createConvolver(),sr=ctx.sampleRate,len=Math.floor(sr*1.35);
  const ir=ctx.createBuffer(2,len,sr);
  for(let ch=0;ch<2;ch++){
   const d=ir.getChannelData(ch);let lp=0;
   for(let i=0;i<len;i++){
    const env=Math.pow(1-i/len,2.6);
    const n=(Math.random()*2-1)*env;
    lp=lp*.72+n*.28; // réverb sombre et soyeuse (jamais métallique)
    d[i]=lp;
   }
  }
  conv.buffer=ir;
  _wet=ctx.createGain();_wet.gain.value=.28;
  conv.connect(_wet);_wet.connect(_bus);
  _wet._in=conv;

  // Bruit rose (Paul Kellet) : beaucoup plus doux et organique que le bruit blanc brut
  const nLen=sr*2;
  _pink=ctx.createBuffer(1,nLen,sr);
  const pd=_pink.getChannelData(0);
  let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
  for(let i=0;i<nLen;i++){
   const w=Math.random()*2-1;
   b0=0.99886*b0+w*0.0555179;b1=0.99332*b1+w*0.0750759;b2=0.96900*b2+w*0.1538520;
   b3=0.86650*b3+w*0.3104856;b4=0.55000*b4+w*0.5329522;b5=-0.7616*b5-w*0.0168980;
   pd[i]=(b0+b1+b2+b3+b4+b5+b6+w*0.5362)*0.11;b6=w*0.115926;
  }
  _white=ctx.createBuffer(1,sr,sr);
  const wd=_white.getChannelData(0);
  for(let i=0;i<sr;i++)wd[i]=Math.random()*2-1;
  return true;
 }catch(e){return false}
}

/* ====================== 2. PRIMITIVES SONORES CHALEUREUSES ====================== */
function tone(t,f1,f2,dur,type,vol,opts){
 const c=_ctx,o=opts||{};
 const osc=c.createOscillator(),g=c.createGain();
 osc.type=type||'sine';
 osc.frequency.setValueAtTime(Math.max(24,f1),t);
 if(f2&&f2!==f1)osc.frequency.exponentialRampToValueAtTime(Math.max(24,f2),t+dur);
 const atk=o.atk||.008;
 g.gain.setValueAtTime(.0001,t);
 g.gain.linearRampToValueAtTime(vol,t+atk);
 g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 let node=osc;
 if(o.lp){
  const fl=c.createBiquadFilter();fl.type='lowpass';fl.frequency.setValueAtTime(o.lp,t);
  if(o.lp2)fl.frequency.exponentialRampToValueAtTime(Math.max(60,o.lp2),t+dur);
  fl.Q.value=o.q||.8;node.connect(fl);node=fl;
 }
 node.connect(g);
 g.connect(_dry);
 if(o.rev&&_wet&&_wet._in){const rv=c.createGain();rv.gain.value=o.rev;g.connect(rv);rv.connect(_wet._in)}
 osc.start(t);osc.stop(t+dur+.04);
}

// Note de harpe / cloche cristalline chaleureuse (2 partiels purs + légère réverb)
function harp(t,midi,dur,vol,rev=.65){
 const f=NOTE(midi);
 tone(t,f,f,dur,'sine',vol,{atk:.004,rev});
 tone(t,f*2,f*2,dur*.45,'triangle',vol*.22,{atk:.003,lp:4200,rev:rev*.8});
}

// Note de cuivre / cor héroïque chaud (2 triangles/saws filtrés très doux en chorus)
function brass(t,midi,dur,vol,rev=.55){
 const f=NOTE(midi);
 tone(t,f,f*1.002,dur,'sawtooth',vol*.45,{atk:.025,lp:1550,lp2:850,rev});
 tone(t,f*.997,f*.997,dur,'triangle',vol*.65,{atk:.02,lp:1900,rev});
}

// Bruit rose / blanc filtré sculpté (souffles, flammes, vagues, impacts organiques)
function noise(t,dur,vol,f1,f2,opts){
 const c=_ctx,o=opts||{};
 const s=c.createBufferSource();s.buffer=o.white?_white:_pink;s.loop=true;
 const fl=c.createBiquadFilter();fl.type=o.type||'bandpass';fl.Q.value=o.q||1.0;
 fl.frequency.setValueAtTime(Math.max(40,f1),t);
 if(f2)fl.frequency.exponentialRampToValueAtTime(Math.max(40,f2),t+dur);
 const g=c.createGain(),atk=o.atk||.008;
 g.gain.setValueAtTime(.0001,t);
 g.gain.linearRampToValueAtTime(vol,t+atk);
 g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 s.connect(fl);fl.connect(g);g.connect(_dry);
 if(o.rev&&_wet&&_wet._in){const rv=c.createGain();rv.gain.value=o.rev;g.connect(rv);rv.connect(_wet._in)}
 s.start(t,Math.random()*.8);s.stop(t+dur+.05);
}

/* ====================== 3. CATALOGUE DES 19 BRUITAGES STUDIO AAA ====================== */
const CAST_AAA={
 feu:(t,r)=>{
  // Rugissement de flamme chaud + crépitement de braises organique
  noise(t,.52,.52,180*r,950,{type:'bandpass',q:.85,atk:.05,rev:.45});
  noise(t,.38,.30,90,420,{type:'lowpass',atk:.03,rev:.3});
  tone(t,92*r,48,.42,'triangle',.22,{atk:.02,lp:360});
  for(let i=0;i<4;i++)noise(t+.06+i*.07,.035,.16,2400+i*400,1200,{type:'bandpass',q:3.2,atk:.002});
 },
 eau:(t,r)=>{
  // Vague fluide soyeuse + gouttelettes harmoniques cristallines
  noise(t,.45,.42,320,1650*r,{type:'bandpass',q:.9,atk:.06,rev:.65});
  [0,.055,.115].forEach((dt,i)=>tone(t+dt,NOTE(81+i*3)*r,NOTE(86+i*3)*r,.18,'sine',.11,{atk:.004,rev:.75}));
 },
 nature:(t,r)=>{
  // Brise feuillue douce + accord boisé pentatonique chaleureux
  noise(t,.42,.36,300,1150,{type:'bandpass',q:1.1,atk:.07,rev:.55});
  [67,71,74,79].forEach((n,i)=>harp(t+i*.045,n,.45,.11,.7));
 },
 lumiere:(t,r)=>{
  // Carillon solaire céleste & halo cristallin lumineux (accord majeur 9)
  [76,83,86,88,91].forEach((n,i)=>harp(t+i*.032,n,.68,.11,.95));
  noise(t,.32,.14,3200,5200,{type:'bandpass',q:1.8,atk:.06,rev:.8});
 },
 ombre:(t,r)=>{
  // Onde grave abyssale + carillon spectral sombre (zéro grésillement)
  tone(t,112*r,42,.58,'sine',.36,{atk:.04,rev:.6});
  tone(t,168*r,64,.52,'triangle',.16,{atk:.05,lp:520,rev:.75});
  noise(t,.48,.28,420,110,{type:'lowpass',q:1.4,atk:.06,rev:.7});
  harp(t+.06,75,.55,.07,.95);
 }
};

const BANK={
 // Clic UI doux bois-cristal (jamais agressif)
 ui:(t,r)=>{
  tone(t,660*r,520*r,.055,'sine',.16,{atk:.002,rev:.15});
  tone(t,1320*r,980*r,.032,'triangle',.07,{atk:.002,lp:3200});
  noise(t,.018,.08,1800,900,{type:'bandpass',q:1.6,atk:.001});
 },
 // Pièce d'or réaliste (tintement métallique brillant & délicat)
 coin:(t,r)=>{
  const base=2180*r;
  tone(t,base,base*1.003,.22,'sine',.13,{atk:.002,rev:.45});
  tone(t,base*1.498,base*1.5,.18,'sine',.09,{atk:.002,rev:.4});
  tone(t+.045,base*1.25,base*1.252,.24,'sine',.11,{atk:.002,rev:.5});
 },
 // Battement d'aile / coup fendant l'air
 swipe:(t,r)=>{
  noise(t,.18,.38,360*r,2200*r,{type:'bandpass',q:1.1,atk:.025,rev:.28});
  tone(t,240*r,110,.12,'sine',.12,{atk:.01});
 },
 // Esquive aérienne fluide
 miss:(t,r)=>{
  noise(t,.22,.32,1200*r,420,{type:'bandpass',q:1.6,atk:.03,rev:.35});
  tone(t,520*r,310,.15,'sine',.08,{atk:.01,rev:.25});
 },
 // Impact net et profond (sub-punch + craquement chaud, zéro saturation)
 hit:(t,r)=>{
  tone(t,135*r,44,.16,'sine',.52,{atk:.002,rev:.18});
  tone(t,260*r,82,.11,'triangle',.28,{atk:.002,lp:900});
  noise(t,.11,.46,1600*r,320,{type:'lowpass',q:.9,atk:.002,rev:.25});
  noise(t,.055,.24,2200,900,{type:'bandpass',q:1.2,atk:.002});
 },
 // Coup critique massif & satisfaisant
 crit:(t,r)=>{
  tone(t,155*r,34,.28,'sine',.65,{atk:.002,rev:.3});
  tone(t,310*r,74,.20,'triangle',.36,{atk:.002,lp:1100,rev:.25});
  noise(t,.20,.62,2400,240,{type:'lowpass',q:1.0,atk:.002,rev:.45});
  [84,91].forEach((n,i)=>harp(t+i*.025,n,.34,.11,.7));
 },
 // Soin harpe-cristal apaisant
 heal:(t)=>{
  [74,78,81,86,90].forEach((n,i)=>harp(t+i*.055,n,.52,.12,.85));
  noise(t,.28,.10,2400,4400,{type:'bandpass',q:1.5,atk:.06,rev:.7});
 },
 // Bonus noble ascendant
 buff:(t)=>{
  [69,76,81].forEach((n,i)=>harp(t+i*.05,n,.42,.13,.65));
  brass(t+.04,69,.32,.14,.5);
 },
 // Malus profond & feutré (zéro buzz agressif)
 debuff:(t)=>{
  tone(t,NOTE(62),NOTE(57),.34,'triangle',.20,{atk:.015,lp:760,rev:.45});
  tone(t+.04,NOTE(59),NOTE(54),.34,'sine',.22,{atk:.015,rev:.45});
  noise(t,.24,.18,520,180,{type:'lowpass',atk:.02,rev:.35});
 },
 // Chute / K.O. profond et dramatique
 death:(t)=>{
  tone(t,130,32,.72,'sine',.52,{atk:.006,rev:.65});
  tone(t,195,48,.58,'triangle',.22,{atk:.01,lp:580,rev:.6});
  noise(t,.65,.42,680,95,{type:'lowpass',q:1.1,atk:.02,rev:.75});
 },
 // Sort élémentaire
 cast:(t,r,el)=>(CAST_AAA[el]||CAST_AAA.lumiere)(t,r),
 // Ultime cinématique : montée sub-basse + cor de dragon + décharge élémentaire
 ult:(t,r,el)=>{
  tone(t,55,118,.58,'sine',.42,{atk:.08,rev:.5});
  brass(t+.04,45,.62,.24,.7);
  brass(t+.08,52,.58,.18,.7);
  noise(t,.55,.36,160,1800,{type:'bandpass',q:1.1,atk:.22,rev:.65});
  (CAST_AAA[el]||CAST_AAA.lumiere)(t+.42,r);
 },
 // Ouverture de coffre : loquet bois + glissando magique doré
 chest:(t)=>{
  noise(t,.08,.28,900,260,{type:'lowpass',atk:.003,rev:.2});
  tone(t,180,95,.09,'triangle',.24,{atk:.003});
  [74,78,81,85,86,90,93].forEach((n,i)=>harp(t+.09+i*.052,n,.62,.12,.9));
 },
 // Montée de niveau : fanfare héroïque courte
 lvl:(t)=>{
  [[0,72],[.09,76],[.18,79],[.28,84]].forEach(([dt,n])=>{
   brass(t+dt,n,dt>.2?.65:.22,.18,.65);
   harp(t+dt,n+12,.55,.10,.85);
  });
 },
 // Victoire : fanfare orchestrale chaleureuse en Ré majeur
 win:(t)=>{
  [[0,74,.2],[.14,78,.2],[.28,81,.2],[.44,86,.95],[.44,78,.9],[.44,81,.9]].forEach(([dt,n,d])=>{
   brass(t+dt,n,d,.17,.75);
   harp(t+dt,n+12,d*.85,.09,.9);
  });
 },
 // Défaite : résolution mineure douce et noble
 lose:(t)=>{
  [[0,69,.32],[.24,65,.32],[.48,62,.36],[.74,57,.95]].forEach(([dt,n,d])=>{
   brass(t+dt,n,d,.15,.75);
   tone(t+dt,NOTE(n-12),NOTE(n-12),d,'sine',.22,{atk:.02,rev:.6});
  });
 }
};

function play(n,o,ctx){
 if(!ensureStudio(ctx))return false;
 if(ctx.state!=='running')return false;
 const now=ctx.currentTime;
 const minGap=n==='ui'?.035:n==='hit'||n==='coin'?.028:.06;
 const prev=_last[n]||-9;
 let delay=.004;
 if(now-prev<minGap){
  // Rafale AoE : micro-décalage élégant au lieu de couper ou saturer
  if(n==='hit'||n==='crit'||n==='coin'||n==='heal')delay=minGap-(now-prev)+.012;
  else return true;
 }
 _last[n]=now+delay;
 const fn=BANK[n]||BANK.hit;
 const r=1+(Math.random()-.5)*.09;
 fn(now+delay,r,o);
 return true;
}

window.SonsAAA={play,BANK,CAST_AAA,ensureStudio};
})();
