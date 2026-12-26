/* Arène des Dragons — Refonte Sonore Studio AAA v2 (fichier 100 % autonome).
   - Bus master studio : EQ chaleureux (anti-agressivité 6.2 kHz, chaleur 130 Hz) + compresseur doux
   - Réverbération stéréo algorithmique (ConvolverNode 1.35s) + bruit rose naturel (Paul Kellet)
   - 19 bruitages système/UI/combat redessinés + rafales AoE anti-saturation
   - NOUVEAU v2 : Bruitage UNIQUE sur-mesure pour CHAQUE attaque (les 107 cinématiques de cinematiques.js,
     les capacités de soutien, les 14 attaques volcaniques du Chapitre 3 et toutes les attaques de base,
     avec empreinte tonale propre à chaque dragon).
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
  const low=ctx.createBiquadFilter();low.type='lowshelf';low.frequency.value=130;low.gain.value=2.2;
  const hi=ctx.createBiquadFilter();hi.type='highshelf';hi.frequency.value=6200;hi.gain.value=-4.0;
  const comp=ctx.createDynamicsCompressor();
  comp.threshold.value=-14;comp.knee.value=16;comp.ratio.value=4.5;comp.attack.value=.006;comp.release.value=.18;
  const master=ctx.createGain();master.gain.value=.88;
  low.connect(hi);hi.connect(comp);comp.connect(master);master.connect(window.VieSon?VieSon.sortie(ctx):ctx.destination);
  _bus=low;

  _dry=ctx.createGain();_dry.gain.value=.92;_dry.connect(_bus);
  const conv=ctx.createConvolver(),sr=ctx.sampleRate,len=Math.floor(sr*1.35);
  const ir=ctx.createBuffer(2,len,sr);
  for(let ch=0;ch<2;ch++){
   const d=ir.getChannelData(ch);let lp=0;
   for(let i=0;i<len;i++){
    const env=Math.pow(1-i/len,2.6);
    const n=(Math.random()*2-1)*env;
    lp=lp*.72+n*.28;
    d[i]=lp;
   }
  }
  conv.buffer=ir;
  _wet=ctx.createGain();_wet.gain.value=.28;
  conv.connect(_wet);_wet.connect(_bus);
  _wet._in=conv;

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

function harp(t,midi,dur,vol,rev=.65){
 const f=NOTE(midi);
 tone(t,f,f,dur,'sine',vol,{atk:.004,rev});
 tone(t,f*2,f*2,dur*.45,'triangle',vol*.22,{atk:.003,lp:4200,rev:rev*.8});
}

function brass(t,midi,dur,vol,rev=.55){
 const f=NOTE(midi);
 tone(t,f,f*1.002,dur,'sawtooth',vol*.45,{atk:.025,lp:1550,lp2:850,rev});
 tone(t,f*.997,f*.997,dur,'triangle',vol*.65,{atk:.02,lp:1900,rev});
}

function bell(t,midi,dur,vol,rev=.95){
 const f=NOTE(midi);
 [1,2.0,2.76,4.07].forEach((m,i)=>tone(t,f*m,f*m*.998,dur/(1+i*.45),'sine',vol/(1+i*1.35),{atk:.003,rev}));
}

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

function hashStr(s){
 let h=2166136261;
 for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
 return Math.abs(h);
}

/* ====================== 3. CATALOGUE DES 19 BRUITAGES SYSTÈME & COMBAT ====================== */
const CAST_AAA={
 feu:(t,r)=>{
  noise(t,.52,.52,180*r,950,{type:'bandpass',q:.85,atk:.05,rev:.45});
  noise(t,.38,.30,90,420,{type:'lowpass',atk:.03,rev:.3});
  tone(t,92*r,48,.42,'triangle',.22,{atk:.02,lp:360});
  for(let i=0;i<4;i++)noise(t+.06+i*.07,.035,.16,2400+i*400,1200,{type:'bandpass',q:3.2,atk:.002});
 },
 eau:(t,r)=>{
  noise(t,.45,.42,320,1650*r,{type:'bandpass',q:.9,atk:.06,rev:.65});
  [0,.055,.115].forEach((dt,i)=>tone(t+dt,NOTE(81+i*3)*r,NOTE(86+i*3)*r,.18,'sine',.11,{atk:.004,rev:.75}));
 },
 nature:(t,r)=>{
  noise(t,.42,.36,300,1150,{type:'bandpass',q:1.1,atk:.07,rev:.55});
  [67,71,74,79].forEach((n,i)=>harp(t+i*.045,n,.45,.11,.7));
 },
 lumiere:(t,r)=>{
  [76,83,86,88,91].forEach((n,i)=>harp(t+i*.032,n,.68,.11,.95));
  noise(t,.32,.14,3200,5200,{type:'bandpass',q:1.8,atk:.06,rev:.8});
 },
 ombre:(t,r)=>{
  tone(t,112*r,42,.58,'sine',.36,{atk:.04,rev:.6});
  tone(t,168*r,64,.52,'triangle',.16,{atk:.05,lp:520,rev:.75});
  noise(t,.48,.28,420,110,{type:'lowpass',q:1.4,atk:.06,rev:.7});
  harp(t+.06,75,.55,.07,.95);
 }
};

const BANK={
 ui:(t,r)=>{
  tone(t,660*r,520*r,.055,'sine',.16,{atk:.002,rev:.15});
  tone(t,1320*r,980*r,.032,'triangle',.07,{atk:.002,lp:3200});
  noise(t,.018,.08,1800,900,{type:'bandpass',q:1.6,atk:.001});
 },
 coin:(t,r)=>{
  const base=2180*r;
  tone(t,base,base*1.003,.22,'sine',.13,{atk:.002,rev:.45});
  tone(t,base*1.498,base*1.5,.18,'sine',.09,{atk:.002,rev:.4});
  tone(t+.045,base*1.25,base*1.252,.24,'sine',.11,{atk:.002,rev:.5});
 },
 swipe:(t,r)=>{
  noise(t,.18,.38,360*r,2200*r,{type:'bandpass',q:1.1,atk:.025,rev:.28});
  tone(t,240*r,110,.12,'sine',.12,{atk:.01});
 },
 miss:(t,r)=>{
  noise(t,.22,.32,1200*r,420,{type:'bandpass',q:1.6,atk:.03,rev:.35});
  tone(t,520*r,310,.15,'sine',.08,{atk:.01,rev:.25});
 },
 hit:(t,r)=>{
  tone(t,135*r,44,.16,'sine',.52,{atk:.002,rev:.18});
  tone(t,260*r,82,.11,'triangle',.28,{atk:.002,lp:900});
  noise(t,.11,.46,1600*r,320,{type:'lowpass',q:.9,atk:.002,rev:.25});
  noise(t,.055,.24,2200,900,{type:'bandpass',q:1.2,atk:.002});
 },
 crit:(t,r)=>{
  tone(t,155*r,34,.28,'sine',.65,{atk:.002,rev:.3});
  tone(t,310*r,74,.20,'triangle',.36,{atk:.002,lp:1100,rev:.25});
  noise(t,.20,.62,2400,240,{type:'lowpass',q:1.0,atk:.002,rev:.45});
  [84,91].forEach((n,i)=>harp(t+i*.025,n,.34,.11,.7));
 },
 heal:(t)=>{
  [74,78,81,86,90].forEach((n,i)=>harp(t+i*.055,n,.52,.12,.85));
  noise(t,.28,.10,2400,4400,{type:'bandpass',q:1.5,atk:.06,rev:.7});
 },
 buff:(t)=>{
  [69,76,81].forEach((n,i)=>harp(t+i*.05,n,.42,.13,.65));
  brass(t+.04,69,.32,.14,.5);
 },
 debuff:(t)=>{
  tone(t,NOTE(62),NOTE(57),.34,'triangle',.20,{atk:.015,lp:760,rev:.45});
  tone(t+.04,NOTE(59),NOTE(54),.34,'sine',.22,{atk:.015,rev:.45});
  noise(t,.24,.18,520,180,{type:'lowpass',atk:.02,rev:.35});
 },
 death:(t)=>{
  tone(t,130,32,.72,'sine',.52,{atk:.006,rev:.65});
  tone(t,195,48,.58,'triangle',.22,{atk:.01,lp:580,rev:.6});
  noise(t,.65,.42,680,95,{type:'lowpass',q:1.1,atk:.02,rev:.75});
 },
 cast:(t,r,el)=>(CAST_AAA[el]||CAST_AAA.lumiere)(t,r),
 ult:(t,r,el)=>{
  tone(t,55,118,.58,'sine',.42,{atk:.08,rev:.5});
  brass(t+.04,45,.62,.24,.7);
  brass(t+.08,52,.58,.18,.7);
  noise(t,.55,.36,160,1800,{type:'bandpass',q:1.1,atk:.22,rev:.65});
  (CAST_AAA[el]||CAST_AAA.lumiere)(t+.42,r);
 },
 chest:(t)=>{
  noise(t,.08,.28,900,260,{type:'lowpass',atk:.003,rev:.2});
  tone(t,180,95,.09,'triangle',.24,{atk:.003});
  [74,78,81,85,86,90,93].forEach((n,i)=>harp(t+.09+i*.052,n,.62,.12,.9));
 },
 lvl:(t)=>{
  [[0,72],[.09,76],[.18,79],[.28,84]].forEach(([dt,n])=>{
   brass(t+dt,n,dt>.2?.65:.22,.18,.65);
   harp(t+dt,n+12,.55,.10,.85);
  });
 },
 win:(t)=>{
  [[0,74,.2],[.14,78,.2],[.28,81,.2],[.44,86,.95],[.44,78,.9],[.44,81,.9]].forEach(([dt,n,d])=>{
   brass(t+dt,n,d,.17,.75);
   harp(t+dt,n+12,d*.85,.09,.9);
  });
 },
 lose:(t)=>{
  [[0,69,.32],[.24,65,.32],[.48,62,.36],[.74,57,.95]].forEach(([dt,n,d])=>{
   brass(t+dt,n,d,.15,.75);
   tone(t+dt,NOTE(n-12),NOTE(n-12),d,'sine',.22,{atk:.02,rev:.6});
  });
 }
};

/* ====================== 4. MOTEUR SONORE PAR ATTAQUE (107+ CINÉMATIQUES + BASES + VOLCAN) ====================== */
const ARCH={
 // 1. Méga-rayon solaire / Kamehameha (montée énergétique + chœur + décharge laser massive)
 solar_beam:(t,r,big)=>{
  tone(t,120*r,440*r,.52,'sine',.30,{atk:.12,rev:.7});
  [76,83,88].forEach((n,i)=>harp(t+i*.05,n,.55,.09,.9));
  noise(t+.44,big?.82:.55,.46,380,2600*r,{type:'bandpass',q:.8,atk:.04,rev:.65});
  tone(t+.44,98*r,46,big?.78:.50,'sine',.48,{atk:.01,rev:.5});
  brass(t+.46,64,big?.72:.45,.20,.8);
 },
 // 2. Pluie de lames / épée lumineuse (acier cristallin + rafale supersonique)
 blade_rain:(t,r,big)=>{
  const n=big?7:4;
  for(let i=0;i<n;i++){
   const dt=i*.068;
   tone(t+dt,1550*r*(1+i*.06),2800*r,.11,'triangle',.13,{atk:.002,lp:4800,rev:.5});
   noise(t+dt+.02,.10,.24,2200,620,{type:'bandpass',q:1.8,atk:.003,rev:.35});
  }
  tone(t+.24,140*r,52,.22,'sine',.36,{atk:.004,rev:.3});
 },
 // 3. Cloche céleste / cathédrale d'anges (bourdon sacré + résonance harmonique)
 cathedral_bell:(t,r,big)=>{
  bell(t,big?50:55,1.45,.24,1.0);
  bell(t+.18,big?62:67,1.20,.14,1.0);
  [74,78,81,86].forEach((n,i)=>harp(t+.10+i*.05,n,.85,.09,1.0));
 },
 // 4. Étoiles / constellations / prisme / arc-en-ciel (arpège cristallin spatial)
 star_prism:(t,r,big)=>{
  const notes=big?[76,80,83,88,92,95,100]:[76,81,83,88,93];
  notes.forEach((n,i)=>{
   harp(t+i*.045,n,.62,.11,.95);
   if(i%2===0)tone(t+i*.045,NOTE(n)*1.5,NOTE(n)*1.504,.22,'sine',.05,{atk:.002,rev:.8});
  });
  noise(t+.12,.45,.16,2800*r,5200,{type:'bandpass',q:2.2,atk:.08,rev:.85});
 },
 // 5. Supernova / vortex solaire / comètes d'or (aspiration + explosion radieuse)
 supernova:(t,r,big)=>{
  noise(t,.38,.30,1800,180,{type:'bandpass',q:1.2,atk:.06,rev:.5});
  tone(t,220*r,58,.36,'sine',.30,{atk:.05,rev:.4});
  tone(t+.36,130*r,32,big?.85:.58,'sine',.58,{atk:.004,rev:.6});
  noise(t+.36,big?.72:.48,.52,1800,220,{type:'lowpass',q:.9,atk:.004,rev:.7});
  [79,83,86,91].forEach((n,i)=>harp(t+.38+i*.035,n,.75,.10,.95));
 },
 // 6. Coulée de lave / geyser de magma / volcan (grondement tellurique + bouillonnement)
 magma_flow:(t,r,big)=>{
  tone(t,68*r,36,big?.92:.62,'sine',.48,{atk:.04,rev:.55});
  noise(t,big?.88:.60,.48,140*r,620,{type:'lowpass',q:1.3,atk:.06,rev:.5});
  for(let i=0;i<(big?6:4);i++){
   const dt=.08+i*.11;
   tone(t+dt,150*r+(i%3)*55,340*r,.09,'sine',.16,{atk:.006,lp:900,rev:.35});
   noise(t+dt,.07,.22,1200,2600,{type:'bandpass',q:2.4,atk:.004});
  }
 },
 // 7. Météore / Fin du monde spatiale (sifflement orbital + détonation planétaire)
 meteor_space:(t,r,big)=>{
  tone(t,920*r,110*r,.48,'sine',.22,{atk:.04,rev:.6});
  noise(t,.46,.34,2600*r,320,{type:'bandpass',q:1.6,atk:.03,rev:.5});
  tone(t+.44,115*r,26,big?.95:.65,'sine',.65,{atk:.003,rev:.7});
  noise(t+.44,big?.82:.55,.60,1600,140,{type:'lowpass',q:.8,atk:.003,rev:.75});
 },
 // 8. Souffle de dragon / flammes infernales / tornade de feu (rugissement + jet ardent)
 dragon_fire:(t,r,big)=>{
  brass(t,43,.42,.22,.6);
  noise(t+.06,big?.88:.60,.56,220*r,1450*r,{type:'bandpass',q:.75,atk:.08,rev:.55});
  tone(t+.05,118*r,52,big?.75:.52,'triangle',.28,{atk:.03,lp:440,rev:.4});
  for(let i=0;i<5;i++)noise(t+.12+i*.09,.04,.18,2200+i*350,1000,{type:'bandpass',q:2.8,atk:.002});
 },
 // 9. Forge céleste / enclume / feu d'artifice (coup d'enclume métallique + gerbes d'étincelles)
 forge_anvil:(t,r,big)=>{
  bell(t,72,.68,.20,.8);
  tone(t,140*r,45,.20,'sine',.46,{atk:.002,rev:.3});
  for(let i=0;i<(big?5:3);i++){
   const dt=.10+i*.09;
   noise(t+dt,.09,.28,2800*r,900,{type:'bandpass',q:2.0,atk:.002,rev:.45});
   tone(t+dt,880*r*(1+i*.15),420,.08,'triangle',.10,{atk:.002});
  }
 },
 // 10. Phénix / renaissance / anneau sacré (cri mélodique ascendant + vague chaude)
 phoenix_cry:(t,r,big)=>{
  tone(t,520*r,1180*r,.26,'triangle',.22,{atk:.02,lp:3200,rev:.8});
  tone(t+.22,1180*r,740*r,.38,'sine',.18,{atk:.01,rev:.85});
  noise(t+.12,big?.72:.48,.42,320,1600,{type:'bandpass',q:.9,atk:.06,rev:.65});
  [74,79,81,86].forEach((n,i)=>harp(t+.20+i*.045,n,.65,.10,.9));
 },
 // 11. Tsunami / déluge / maelström / typhon (montée océanique + déferlante massive)
 tsunami_wave:(t,r,big)=>{
  noise(t,.45,.36,160,1200*r,{type:'bandpass',q:.8,atk:.18,rev:.7});
  noise(t+.38,big?.82:.55,.58,1400*r,240,{type:'lowpass',q:.9,atk:.03,rev:.8});
  tone(t+.36,92*r,38,.55,'sine',.42,{atk:.02,rev:.55});
  [81,84,88,91].forEach((n,i)=>tone(t+.16+i*.05,NOTE(n)*r,NOTE(n+2)*r,.16,'sine',.09,{atk:.004,rev:.75}));
 },
 // 12. Ère glaciaire / prison de glace / iceberg / givre (blizzard + cristallisation + éclats)
 ice_cathedral:(t,r,big)=>{
  noise(t,.52,.34,1400*r,3600*r,{type:'bandpass',q:1.6,atk:.08,rev:.75});
  const ch=big?[84,88,91,96,98,103]:[84,88,91,96];
  ch.forEach((n,i)=>{
   tone(t+.10+i*.05,NOTE(n)*r,NOTE(n)*r*.995,.36,'sine',.11,{atk:.002,rev:.9});
   noise(t+.14+i*.05,.045,.20,3800,1800,{type:'bandpass',q:3.2,atk:.002});
  });
  tone(t+.28,150*r,55,.25,'triangle',.30,{atk:.004,lp:850,rev:.4});
 },
 // 13. Tempête foudroyante / orage / foudre (tonnerre sourd + arcs électriques claquants)
 thunder_storm:(t,r,big)=>{
  const bolts=big?4:2;
  for(let i=0;i<bolts;i++){
   const dt=i*.14;
   noise(t+dt,.07,.54,3600*r,700,{type:'bandpass',q:1.1,atk:.001,white:true,rev:.4});
   tone(t+dt,1800*r,240*r,.09,'sawtooth',.16,{atk:.001,lp:3200});
  }
  tone(t+.08,85*r,30,big?.95:.65,'sine',.52,{atk:.02,rev:.75});
  noise(t+.10,big?.88:.60,.44,520,110,{type:'lowpass',q:1.1,atk:.03,rev:.8});
 },
 // 14. Vapeur / bulles / acide marin / cascade (sifflement vapeur + bulles)
 steam_bubbles:(t,r,big)=>{
  noise(t,.56,.38,1200*r,3400*r,{type:'bandpass',q:1.5,atk:.05,rev:.6});
  for(let i=0;i<(big?6:4);i++){
   const dt=i*.075;
   tone(t+dt,320*r+i*90,680*r+i*110,.09,'sine',.13,{atk:.004,rev:.55});
  }
 },
 // 15. Séisme / marteau de la montagne / rochers (impact granit + éboulement)
 earth_quake:(t,r,big)=>{
  tone(t,125*r,28,big?.82:.55,'sine',.62,{atk:.003,rev:.45});
  noise(t,.24,.58,950,160,{type:'lowpass',q:1.0,atk:.003,rev:.5});
  for(let i=0;i<(big?5:3);i++){
   const dt=.14+i*.09;
   tone(t+dt,95*r,44,.14,'triangle',.24,{atk:.003,lp:420});
   noise(t+dt,.12,.30,720,180,{type:'lowpass',atk:.003,rev:.35});
  }
 },
 // 16. Racines / lianes / ronces / bambous (craquement boisé + fouet végétal)
 vine_roots:(t,r,big)=>{
  noise(t,.42,.38,260*r,1400*r,{type:'bandpass',q:1.3,atk:.04,rev:.45});
  for(let i=0;i<(big?5:3);i++){
   const dt=i*.08;
   tone(t+dt,210*r*(1+i*.12),95*r,.11,'triangle',.22,{atk:.004,lp:1100,rev:.35});
  }
  [67,71,74].forEach((n,i)=>harp(t+.12+i*.04,n,.45,.09,.65));
 },
 // 17. Volée de flèches / feuilles-lames (sifflements rapides en rafale)
 arrow_volley:(t,r,big)=>{
  const n=big?6:4;
  for(let i=0;i<n;i++){
   const dt=i*.058;
   noise(t+dt,.11,.30,1400*r,3400*r,{type:'bandpass',q:2.4,atk:.004,rev:.3});
   tone(t+dt,620*r,280*r,.08,'triangle',.10,{atk:.003,lp:2200});
  }
 },
 // 18. Cor de guerre (cor héroïque grave en quinte)
 war_horn:(t,r,big)=>{
  brass(t,45,big?.95:.68,.28,.85);
  brass(t+.04,52,big?.90:.64,.22,.85);
  tone(t,NOTE(33),NOTE(33),big?.90:.65,'sine',.32,{atk:.05,rev:.7});
 },
 // 19. Spores / venin / brume toxique / essaim de guêpes (nuage sifflant / bourdonnement)
 toxic_swarm:(t,r,big)=>{
  noise(t,.56,.32,780*r,2200*r,{type:'bandpass',q:2.6,atk:.07,rev:.6});
  tone(t,240*r,195*r,.48,'sawtooth',.11,{atk:.04,lp:820,rev:.5});
  tone(t+.04,252*r,208*r,.44,'triangle',.12,{atk:.04,lp:900,rev:.5});
 },
 // 20. Éclipse / trou noir / gravité zéro (aspiration abyssale + onde inversée)
 void_eclipse:(t,r,big)=>{
  tone(t,180*r,34,big?.90:.62,'sine',.48,{atk:.08,rev:.75});
  noise(t,.55,.32,1200,90,{type:'lowpass',q:1.8,atk:.12,rev:.8});
  tone(t+.36,42,165*r,.38,'triangle',.22,{atk:.04,lp:620,rev:.85});
  bell(t+.40,46,.95,.14,1.0);
 },
 // 21. Faucheuse spectrale / lame de minuit / griffes du néant (faux tranchante + souffle spectral)
 spectral_scythe:(t,r,big)=>{
  noise(t,.26,.44,2400*r,340,{type:'bandpass',q:1.4,atk:.01,rev:.65});
  tone(t,720*r,140*r,.32,'sawtooth',.14,{atk:.006,lp:1800,rev:.7});
  tone(t+.14,120*r,44,.28,'sine',.42,{atk:.004,rev:.5});
  harp(t+.08,75,.60,.08,.95);
 },
 // 22. Portail des âmes / fantômes / corbeaux / cauchemar (chœur spectral + battements)
 ghost_crows:(t,r,big)=>{
  [62,65,69,75].forEach((n,i)=>tone(t+i*.06,NOTE(n)*r,NOTE(n-1)*r,.62,'sine',.10,{atk:.06,rev:1.0}));
  for(let i=0;i<(big?4:2);i++){
   const dt=.06+i*.13;
   noise(t+dt,.12,.26,520,1450,{type:'bandpass',q:1.8,atk:.02,rev:.6});
  }
 },
 // 23. Chaînes des ténèbres / jugement des Titans (chaînes métalliques + gong titanique)
 titan_chains:(t,r,big)=>{
  for(let i=0;i<4;i++)tone(t+i*.06,1200*r+(i%2)*420,880*r,.08,'triangle',.12,{atk:.002,lp:3200,rev:.4});
  bell(t+.20,38,big?1.45:1.0,.28,1.0);
  tone(t+.20,90*r,28,big?.85:.58,'sine',.58,{atk:.005,rev:.65});
 },
 // 24. Soutien / soin / bouclier / lotus / bénédiction (harpe lumineuse + aura protectrice)
 support_aura:(t,r,big)=>{
  const ch=big?[72,76,79,84,88,91]:[74,78,81,86];
  ch.forEach((n,i)=>harp(t+i*.048,n,.62,.12,.9));
  if(big)brass(t+.08,60,.55,.15,.7);
  noise(t,.35,.12,2200,4600,{type:'bandpass',q:1.6,atk:.07,rev:.8});
 }
};

// Table complète des 107 animations + 14 volcaniques -> archétype sonore dédié
const ANIM_TO_ARCH={
 // Lumière (21)
 kamehamehaSolaire:'solar_beam',rayonDeLAube:'solar_beam',pilierDeVerite:'solar_beam',
 pluieDeLames:'blade_rain',epeeDeLumiere:'blade_rain',
 cathedraleAnges:'cathedral_bell',clocheCeleste:'cathedral_bell',halosSeraphins:'cathedral_bell',
 constellationAstrale:'star_prism',miroirPrismatique:'star_prism',prismeOctogonal:'star_prism',
 danseDesEtoiles:'star_prism',jardinAstral:'star_prism',arcEnCielCeleste:'star_prism',
 supernovaStellaire:'supernova',vortexSolaire:'supernova',eclipseSolaireInversion:'supernova',pluieDeCometesOr:'supernova',
 chariotAurore:'phoenix_cry',pluieDePlumesOr:'support_aura',tresorEtPrintemps:'support_aura',
 // Feu (22)
 couleeDeLave:'magma_flow',geyserDeMagma:'magma_flow',chaineDeVolcans:'magma_flow',lanceDeLave:'magma_flow',coeurDeVolcan:'magma_flow',
 finDuMondeSpace:'meteor_space',cometeIncandescente:'meteor_space',pluieDeBraiseNoire:'meteor_space',
 souffleDuRoiDragon:'dragon_fire',tornadeDeFeu:'dragon_fire',murDeFlammesInfernales:'dragon_fire',cageDeFlammes:'dragon_fire',
 souffleDeForge:'dragon_fire',tempeteDeBraises:'dragon_fire',vagueDeCendres:'dragon_fire',danseDesBraises:'dragon_fire',
 forgeCeleste:'forge_anvil',feuxDartificeDraconique:'forge_anvil',pluieDeSilex:'forge_anvil',explosionThermique:'supernova',
 phoenixRenaissance:'phoenix_cry',anneauDeFeuSacre:'phoenix_cry',
 // Eau, Glace & Orage (22)
 tsunamiAbyssal:'tsunami_wave',maelstromAbysse:'tsunami_wave',delugeAbyssal:'tsunami_wave',typhonDesMers:'tsunami_wave',
 dragonEauSerpent:'tsunami_wave',moussonEtRecif:'tsunami_wave',cascadeCeleste:'tsunami_wave',miroirDEau:'tsunami_wave',ecumeTranchante:'blade_rain',
 ereGlaciaire:'ice_cathedral',prisonDeGlaceCristal:'ice_cathedral',icebergGeant:'ice_cathedral',lameDeGivre:'ice_cathedral',
 aurorePolaireGivre:'ice_cathedral',cristauxDeSel:'ice_cathedral',
 tempeteFoudroyante:'thunder_storm',orageElectromagnetique:'thunder_storm',courantElectrique:'thunder_storm',foudreEnCroix:'thunder_storm',
 geysersDeVapeur:'steam_bubbles',vortexDeBulles:'steam_bubbles',pluieAcideMarine:'steam_bubbles',
 // Nature & Terre (21)
 marteauDeLaMontagne:'earth_quake',fissureTectonique:'earth_quake',seismeEnEtoile:'earth_quake',pluieDeRochers:'earth_quake',
 colereDeGaia:'vine_roots',lianesEtrangleuses:'vine_roots',colosseDeRonces:'vine_roots',racinesGeantes:'vine_roots',
 foretDeBambous:'vine_roots',pilierDeMousse:'vine_roots',ondeDeSeve:'vine_roots',
 voleeDeFleches:'arrow_volley',essaimDeFeuillesLames:'arrow_volley',tornadeDeFeuilles:'arrow_volley',
 corDeGuerre:'war_horn',
 nuageDeSporesToxiques:'toxic_swarm',brumeVenimeuse:'toxic_swarm',essaimDeGuepes:'toxic_swarm',pluieDePollen:'toxic_swarm',
 pluieDeCristauxEmeraude:'star_prism',fleurDeLotusGeante:'support_aura',
 // Ombre & Titans (21)
 eclipseDuNeant:'void_eclipse',eclipseAnnulaire:'void_eclipse',graviteZeroNeant:'void_eclipse',oeilDuNeant:'void_eclipse',explosionDOmbre:'void_eclipse',
 jugementDesTitans:'titan_chains',chaineDeTenebres:'titan_chains',pilierDAbysse:'titan_chains',
 faucheuseSpectrale:'spectral_scythe',lameDeMinuit:'spectral_scythe',griffesDuNeant:'spectral_scythe',assautFurtifOmbre:'spectral_scythe',
 pluieDOmbresAiguilles:'arrow_volley',
 portailDesAmes:'ghost_crows',danseDesFantomes:'ghost_crows',miroirDuCauchemar:'ghost_crows',
 pluieDeCorbeaux:'ghost_crows',brouillardMortel:'ghost_crows',vortexDeCauchemar:'ghost_crows',toileEtMalediction:'ghost_crows',luneDeSang:'titan_chains',
 // Volcan Chapitre 3 (14)
 cendre_nuage:'dragon_fire',basalte_proj:'earth_quake',scorie_pluie:'meteor_space',obsidienne_lames:'blade_rain',
 pyromancien_orbe:'supernova',golem_poing:'earth_quake',salamandre_jet:'magma_flow',forgeur_enclume:'forge_anvil',
 vulcanor_marteau:'earth_quake',vulcanor_faille:'magma_flow',igniferra_fouet:'dragon_fire',igniferra_cage:'titan_chains',
 cataclysme_meteor:'meteor_space',cataclysme_caldeira:'magma_flow',
 // Boss & Titans dédiés (20)
 titan_gorgefonte_forge:'forge_anvil',titan_gorgefonte_catapulte:'meteor_space',
 titan_ondulame_abyssal:'tsunami_wave',titan_ondulame_vague:'tsunami_wave',
 titan_sylvorne_ramure:'earth_quake',titan_sylvorne_foret:'vine_roots',
 titan_aurelith_soleil:'solar_beam',titan_aurelith_jugement:'star_prism',
 titan_noctherax_devoreur:'void_eclipse',titan_noctherax_fracture:'spectral_scythe',
 boss_carapax_pince:'earth_quake',boss_carapax_barrage:'ice_cathedral',
 boss_vasemere_boue:'toxic_swarm',boss_vasemere_hydre:'spectral_scythe',
 boss_abyssombre_tentacules:'tsunami_wave',boss_abyssombre_encre:'void_eclipse',
 boss_machefer_fergris:'forge_anvil',boss_sarn_bordee:'arrow_volley',
 boss_nihil_effacement:'void_eclipse',boss_ordre_voile:'titan_chains'
};

function guessArchFromName(nm,el,isSupport){
 if(isSupport)return 'support_aura';
 const s=String(nm||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 if(/lave|magma|volcan|caldeira|eruption/.test(s))return 'magma_flow';
 if(/meteor|comete|fin du monde|espace|astre/.test(s))return 'meteor_space';
 if(/glace|givre|blizzard|gel|iceberg|cristal|prisme/.test(s))return el==='lumiere'?'star_prism':'ice_cathedral';
 if(/foudre|eclair|orage|tonnerre|electr/.test(s))return 'thunder_storm';
 if(/vague|tsunami|raz|maelstrom|maree|deluge|cascade|typhon/.test(s))return 'tsunami_wave';
 if(/vapeur|bulle|geyser|acide|ecume/.test(s))return 'steam_bubbles';
 if(/lame|epee|tranch|griffe|faux|croc|morsure/.test(s))return el==='ombre'?'spectral_scythe':'blade_rain';
 if(/fleche|volee|aiguille|epines|plume/.test(s))return 'arrow_volley';
 if(/marteau|seisme|rocher|montagne|terre|choc|basalte|enclume/.test(s))return 'earth_quake';
 if(/cloche|cathedrale|carillon/.test(s))return 'cathedral_bell';
 if(/cor |cri |rugiss|hurl/.test(s))return 'war_horn';
 if(/spore|venin|poison|tox|brume|guepe|essaim|miasme/.test(s))return 'toxic_swarm';
 if(/eclipse|neant|vide|abysse|trou noir/.test(s))return 'void_eclipse';
 if(/ame|fantome|spectr|corbeau|cauchemar|toile|malediction/.test(s))return 'ghost_crows';
 if(/chaine|titan|jugement|lune/.test(s))return 'titan_chains';
 if(/rayon|soleil|solaire|aube|lumiere|kame/.test(s))return 'solar_beam';
 if(/feu|flamme|braise|brasier|infernal|cendre/.test(s))return 'dragon_fire';
 if(/racine|liane|ronce|foret|bois|seve/.test(s))return 'vine_roots';
 return {feu:'dragon_fire',eau:'tsunami_wave',nature:'vine_roots',lumiere:'star_prism',ombre:'spectral_scythe'}[el]||'star_prism';
}

function playBasic(t,r,el,abName){
 const s=String(abName||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 // Attaque de base personnalisée selon le geste + élément du dragon
 if(/morsure|croc|dent/.test(s)){
  tone(t,190*r,62,.11,'triangle',.32,{atk:.002,lp:920,rev:.2});
  noise(t,.08,.36,1500*r,420,{type:'bandpass',q:1.2,atk:.002});
 }else if(/griffe|lame|tranch|serre|faux/.test(s)){
  noise(t,.15,.40,900*r,3200*r,{type:'bandpass',q:1.6,atk:.008,rev:.3});
  tone(t,1200*r,480*r,.09,'triangle',.11,{atk:.002,lp:3400});
 }else if(/queue|coup|charge|marteau|roc|poing/.test(s)){
  tone(t,140*r,48,.16,'sine',.42,{atk:.003,rev:.25});
  noise(t,.14,.34,540*r,180,{type:'lowpass',atk:.005,rev:.25});
 }else{
  noise(t,.17,.36,420*r,2200*r,{type:'bandpass',q:1.1,atk:.018,rev:.28});
 }
 // Touche élémentaire légère sur chaque attaque de base !
 if(el==='feu')noise(t+.03,.16,.24,380,1400,{type:'bandpass',q:1.0,atk:.01,rev:.3});
 else if(el==='eau')tone(t+.02,NOTE(82)*r,NOTE(87)*r,.14,'sine',.10,{atk:.004,rev:.55});
 else if(el==='nature')harp(t+.02,74,.22,.08,.5);
 else if(el==='lumiere')harp(t+.02,86,.26,.09,.65);
 else if(el==='ombre')tone(t+.02,135*r,58,.20,'sine',.18,{atk:.01,rev:.45});
}

function playAnim(animName,el,isUlt,ctx,abName,dragonId,isSupport){
 if(!ensureStudio(ctx)||ctx.state!=='running')return false;
 const now=ctx.currentTime;
 const key='atk:'+animName;
 const prev=_last[key]||-9;
 if(now-prev<.05)return true;
 _last[key]=now;
 // Empreinte tonale unique par dragon + attaque (chaque dragon sonne distinctement !)
 const fp=((hashStr((dragonId||'')+':'+(animName||abName||''))%17)-8)*0.011;
 const r=1+fp+(Math.random()-.5)*.03;
 const archName=isSupport?'support_aura':(ANIM_TO_ARCH[animName]||guessArchFromName(abName||animName,el,isSupport));
 const fn=ARCH[archName]||ARCH.star_prism;
 if(isUlt&&!isSupport){
  // Sub-swell d'introduction sur les ultimes
  tone(now,54,108,.36,'sine',.34,{atk:.06,rev:.5});
 }
 fn(now+.008,r,!!isUlt);
 return true;
}

function playAb(u,k,ctx){
 if(!u||!u.tpl||!ensureStudio(ctx)||ctx.state!=='running')return false;
 const ab=u.tpl[k]||{},el=u.tpl.el||'feu',id=u.tpl.id||'';
 const now=ctx.currentTime;
 const fp=((hashStr(id+':'+k+(ab.n||''))%15)-7)*0.012;
 const r=1+fp+(Math.random()-.5)*.03;
 if(k==='basic'&&!u.boss&&!u.giant){
  playBasic(now+.004,r,el,ab.n||'');
  return true;
 }
 const isSupport=(ab.t==='self'||ab.t==='ally'||ab.t==='allAllies')&&!/d[ée]g[âa]ts/i.test(ab.d||'');
 // Résout le nom exact de cinématique si disponible
 let animName='';
 try{
  if(window.VolcanFX&&VolcanFX.ROUTE&&VolcanFX.ROUTE[id]){
   const rt=VolcanFX.ROUTE[id];animName=rt[k]||rt.special||rt.basic||'';
  }
  if(!animName&&window.BossFX&&BossFX.ROUTE&&BossFX.ROUTE[id]){
   const rt=BossFX.ROUTE[id];animName=rt[k]||rt.ult||rt.special||'';
  }
  if(!animName&&window.Cine&&Cine.audit){
   const au=Cine.audit([Object.assign({},u.tpl,{ab:{special:u.tpl.special,ult:u.tpl.ult}})]);
   const pd=au&&au.perDragon&&au.perDragon[id];
   if(pd&&pd[k])animName=pd[k];
  }
 }catch(e){}
 return playAnim(animName,el,k==='ult'||!!u.giant||!!u.boss,ctx,ab.n||'',id,isSupport);
}

function play(n,o,ctx){
 if(!ensureStudio(ctx))return false;
 if(ctx.state!=='running')return false;
 const now=ctx.currentTime;
 const minGap=n==='ui'?.035:n==='hit'||n==='coin'?.028:.06;
 const prev=_last[n]||-9;
 let delay=.004;
 if(now-prev<minGap){
  if(n==='hit'||n==='crit'||n==='coin'||n==='heal')delay=minGap-(now-prev)+.012;
  else return true;
 }
 _last[n]=now+delay;
 const fn=BANK[n]||BANK.hit;
 const r=1+(Math.random()-.5)*.09;
 fn(now+delay,r,o);
 return true;
}

window.SonsAAA={play,playAb,playAnim,BANK,CAST_AAA,ARCH,ANIM_TO_ARCH,ensureStudio};
})();
