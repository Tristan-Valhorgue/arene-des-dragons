/* Arène des Dragons — Cinématiques Immersives du Chapitre 3 : Les Terres Volcaniques (16–20 s).
   Fichier 100 % autonome (branché après narrateur.js). Sans lui, le jeu reste intact.
   Inclut :
   - 4 cinématiques complètes (16 à 20 s) : Ouverture du Monde Volcanique + 3 introductions de Boss
     (Vulcanor, Igniferra, Cataclysme) avec plans Ken Burns sur les décors 2D peints du Chapitre 3,
     particules de braises/cendres/chaleur en temps réel, secousses sismiques et barres cinéma 2.35:1.
   - Musique orchestrale volcanique originale (Web Audio API : tambours Taïko en 6/8, nappes de cuivres
     graves en Ré phrygien, cor héroïque du volcan) + ambiance vivante (grondement tellurique continu,
     magma bouillonnant, coups d'enclume) avec ducking automatique quand le Narrateur parle.
   - Synchronisation native avec window.Narrateur (voix française) + sous-titres progressifs + Passer / Échap.
   - Boutons d'accès direct intégrés automatiquement dans l'écran « Chroniques » + API window.VolcanCine. */
(()=>{
'use strict';
const NOTE=n=>440*Math.pow(2,(n-69)/12);

/* ====================== 1. LES 4 SCÉNARIOS CINÉMATIQUES (16–20 s) ====================== */
const SCENES={
 volcan_ouverture:{
  id:'volcan_ouverture',
  titre:'Chapitre III — Les Terres Volcaniques',
  sous:'Ouverture du monde · ~19 s',
  badge:'🌋 Ouverture',
  ambiance:'caldeira',
  plans:[
   {
    t:'titre',bg:'img/decors/volcan_cendres-fond.webp',ms:3400,
    titre:'Chapitre III',sous:'Les Terres Volcaniques',
    accroche:'Là où la montagne saigne du feu…',
    sfx:'gong',shake:260,pan:[1.04,1.12,0,-1.5]
   },
   {
    t:'scene',bg:'img/decors/volcan_cendres-fond.webp',ms:5400,
    lieu:'Zone I · Les Plages de Cendre',
    texte:'Au-delà des brisants, la mer s’évapore contre le basalte noir. Ici commencent les Terres Volcaniques, un rivage de soufre où le Voile a réveillé des feux oubliés.',
    sfx:'magma',shake:180,pan:[1.02,1.15,-2,1.5],tint:'rgba(255,148,64,.22)'
   },
   {
    t:'scene',bg:'img/decors/volcan_forges-fond.webp',ms:5400,
    lieu:'Zone II · Les Forges de Basalte',
    texte:'Sous les arches d’obsidienne, les forges grondent sans relâche. Vulcanor le Colosse et Igniferra la Matriarche y battent un fer brûlant pour enchaîner les derniers dragons libres.',
    sfx:'anvil',shake:320,pan:[1.14,1.03,2,-1],tint:'rgba(255,86,28,.28)'
   },
   {
    t:'scene',bg:'img/decors/volcan_caldeira-fond.webp',ms:5200,
    lieu:'Zone III · Le Cœur de la Caldeira',
    texte:'Et tout au sommet du cratère, Cataclysme s’éveille. Lieur, rassemble tes dragons : si le cœur du volcan cède, le Sceau brûlera avec lui.',
    sfx:'eruption',shake:460,pan:[1.05,1.20,0,-2.5],tint:'rgba(255,64,18,.34)'
   }
  ]
 },

 volcan_boss_vulcanor:{
  id:'volcan_boss_vulcanor',
  titre:'Vulcanor, le Colosse d’Obsidienne',
  sous:'Boss de Zone I · ~16 s',
  badge:'🔨 Boss Zone I',
  ambiance:'forge',
  plans:[
   {
    t:'titre',bg:'img/decors/volcan_cendres-fond.webp',ms:3000,
    titre:'Vulcanor',sous:'Le Colosse d’Obsidienne',
    accroche:'Gardien des Plages de Cendre',
    sfx:'anvil',shake:340,pan:[1.04,1.14,0,-1]
   },
   {
    t:'scene',bg:'img/decors/volcan_cendres-fond.webp',ms:6400,
    lieu:'Rivages de Soufre · Étape 10',
    texte:'Les geysers de soufre s’embrasent. Une silhouette de basalte et de lave fend la fumée, son marteau de magma traînant des gerbes d’étincelles sur la roche noire.',
    sfx:'quake',shake:420,pan:[1.02,1.18,-1.5,1],tint:'rgba(240,185,55,.24)'
   },
   {
    t:'scene',bg:'img/decors/volcan_forges-fond.webp',ms:6200,
    qui:'Vulcanor',
    texte:'Nul dragon ne franchira mes bassins de cendre. Votre lien sera brisé sur mon enclume comme le fer gris !',
    sfx:'roar',shake:520,pan:[1.12,1.22,0,-2],tint:'rgba(255,110,32,.32)'
   }
  ]
 },

 volcan_boss_igniferra:{
  id:'volcan_boss_igniferra',
  titre:'Igniferra, la Matriarche des Forges',
  sous:'Boss de Zone II · ~16 s',
  badge:'🔥 Boss Zone II',
  ambiance:'forge',
  plans:[
   {
    t:'titre',bg:'img/decors/volcan_forges-fond.webp',ms:3000,
    titre:'Igniferra',sous:'La Matriarche des Forges',
    accroche:'Maîtresse des Rivières de Lave',
    sfx:'gong',shake:300,pan:[1.04,1.14,0,-1]
   },
   {
    t:'scene',bg:'img/decors/volcan_forges-fond.webp',ms:6400,
    lieu:'Les Forges de Basalte · Étape 20',
    texte:'Les chaînes rougies à blanc s’élèvent au-dessus des fleuves de lave. De ses ailes incandescentes, la Matriarche commande aux creusets et souffle une pluie de braises vivantes.',
    sfx:'magma',shake:340,pan:[1.15,1.04,2,-1],tint:'rgba(255,82,24,.30)'
   },
   {
    t:'scene',bg:'img/decors/volcan_forges-fond.webp',ms:6200,
    qui:'Igniferra',
    texte:'Approche, petit Lieur. Mes forges ont dompté des dragons bien plus fiers que les tiens… Voyons si ton cœur résiste à la fournaise !',
    sfx:'roar',shake:480,pan:[1.05,1.18,-1,-2],tint:'rgba(255,60,15,.34)'
   }
  ]
 },

 volcan_boss_cataclysme:{
  id:'volcan_boss_cataclysme',
  titre:'Cataclysme, Dragon-Volcan Primordial',
  sous:'Maxi-Boss Final · ~20 s',
  badge:'🌋 Maxi-Boss Final',
  ambiance:'caldeira',
  plans:[
   {
    t:'titre',bg:'img/decors/volcan_caldeira-fond.webp',ms:3400,
    titre:'Cataclysme',sous:'Le Dragon-Volcan Primordial',
    accroche:'Maxi-Boss du Chapitre III',
    sfx:'eruption',shake:520,pan:[1.03,1.15,0,-1.5]
   },
   {
    t:'scene',bg:'img/decors/volcan_caldeira-fond.webp',ms:5600,
    lieu:'Le Trône du Cratère · Étape 30',
    texte:'La montagne entière se fissure dans un fracas de tonnerre. Sous la caldeira en fusion, un colosse né avant même les Anciens déploie ses ailes de magma et d’obsidienne.',
    sfx:'quake',shake:560,pan:[1.02,1.16,-2,1.5],tint:'rgba(255,90,22,.32)'
   },
   {
    t:'scene',bg:'img/decors/volcan_caldeira-fond.webp',ms:5400,
    qui:'Cataclysme',
    texte:'Mille ans de silence sous la pierre… et vous osez troubler mon trône de feu ! Je réduirai votre Sceau et vos dragons en cendres !',
    sfx:'roar',shake:620,pan:[1.14,1.24,1,-2],tint:'rgba(255,48,10,.38)'
   },
   {
    t:'scene',bg:'img/decors/volcan_caldeira-fond.webp',ms:5000,
    lieu:'Combat Final · 3 Phases',
    texte:'Tout se joue au bord du cratère. Lieur, unis la flamme, l’eau, la forêt, l’aube et la nuit : fais taire la colère du volcan !',
    sfx:'gong',shake:420,pan:[1.08,1.02,0,0],tint:'rgba(255,156,56,.26)'
   }
  ]
 }
};

/* ====================== 2. MOTEUR MUSICAL & AMBIANCE VOLCANIQUE (WEB AUDIO) ====================== */
let _ac=null,_mg=null,_ambNodes=[],_seqTimer=0,_duckTimer=0;

function stopAudio(){
 clearInterval(_seqTimer);_seqTimer=0;
 clearInterval(_duckTimer);_duckTimer=0;
 _ambNodes.forEach(n=>{try{n.stop&&n.stop();n.disconnect&&n.disconnect()}catch(e){}});
 _ambNodes=[];
 if(_mg&&_ac){
  try{
   const t=_ac.currentTime;
   _mg.gain.cancelScheduledValues(t);
   _mg.gain.setTargetAtTime(.0001,t,.18);
  }catch(e){}
 }
}

function makePinkBuffer(ctx,sec){
 const len=Math.floor(ctx.sampleRate*sec);
 const buf=ctx.createBuffer(2,len,ctx.sampleRate);
 for(let ch=0;ch<2;ch++){
  const d=buf.getChannelData(ch);
  let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
  for(let i=0;i<len;i++){
   const w=Math.random()*2-1;
   b0=0.99886*b0+w*0.0555179;b1=0.99332*b1+w*0.0750759;b2=0.96900*b2+w*0.1538520;
   b3=0.86650*b3+w*0.3104856;b4=0.55000*b4+w*0.5329522;b5=-0.7616*b5-w*0.0168980;
   d[i]=(b0+b1+b2+b3+b4+b5+b6+w*0.5362)*0.11;b6=w*0.115926;
  }
 }
 return buf;
}

function startVolcanicScore(mode){
 stopAudio();
 // Respecte le réglage son coupé
 try{
  const raw=localStorage.getItem('ad_sv')||localStorage.getItem('ar_sv');
  if(raw){const sv=JSON.parse(raw);if(sv&&sv.snd===0)return}
 }catch(e){}

 try{
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return;
  if(!_ac||_ac.state==='closed')_ac=new AC();
  if(_ac.state==='suspended')_ac.resume().catch(()=>{});
  const ctx=_ac,now=ctx.currentTime;

  // Bus master cinématique volcan (chaleureux, grave, avec réverb douce)
  const low=ctx.createBiquadFilter();low.type='lowshelf';low.frequency.value=110;low.gain.value=3.5;
  const hi=ctx.createBiquadFilter();hi.type='highshelf';hi.frequency.value=5400;hi.gain.value=-4.5;
  const comp=ctx.createDynamicsCompressor();comp.threshold.value=-15;comp.ratio.value=4;
  _mg=ctx.createGain();_mg.gain.setValueAtTime(.0001,now);
  _mg.gain.linearRampToValueAtTime(.72,now+.85);
  low.connect(hi);hi.connect(comp);comp.connect(_mg);_mg.connect(ctx.destination);
  const bus=low;

  // Réverb caverne volcanique (1.6 s)
  const sr=ctx.sampleRate,irLen=Math.floor(sr*1.6),ir=ctx.createBuffer(2,irLen,sr);
  for(let ch=0;ch<2;ch++){
   const d=ir.getChannelData(ch);let lp=0;
   for(let i=0;i<irLen;i++){lp=lp*.76+(Math.random()*2-1)*Math.pow(1-i/irLen,2.4)*.24;d[i]=lp}
  }
  const conv=ctx.createConvolver();conv.buffer=ir;
  const wet=ctx.createGain();wet.gain.value=.34;
  conv.connect(wet);wet.connect(bus);

  const pink=makePinkBuffer(ctx,3.0);

  // 1) AMBIANCE CONTINUE : Grondement tellurique profond (40–105 Hz) + souffle de chaleur
  const rSrc=ctx.createBufferSource();rSrc.buffer=pink;rSrc.loop=true;
  const rLp=ctx.createBiquadFilter();rLp.type='lowpass';rLp.frequency.value=105;rLp.Q.value=1.8;
  const rG=ctx.createGain();rG.gain.value=.48;
  rSrc.connect(rLp);rLp.connect(rG);rG.connect(bus);rSrc.start(now);
  _ambNodes.push(rSrc,rG);

  const wSrc=ctx.createBufferSource();wSrc.buffer=pink;wSrc.loop=true;
  const wBp=ctx.createBiquadFilter();wBp.type='bandpass';wBp.frequency.value=480;wBp.Q.value=1.2;
  const wG=ctx.createGain();wG.gain.value=.14;
  wSrc.connect(wBp);wBp.connect(wG);wG.connect(conv);wSrc.start(now);
  _ambNodes.push(wSrc,wG);

  // Helper notes chaudes
  const playTone=(t,f1,f2,dur,type,vol,lpF,rev=0.5)=>{
   const o=ctx.createOscillator(),g=ctx.createGain(),fl=ctx.createBiquadFilter();
   o.type=type;o.frequency.setValueAtTime(f1,t);
   if(f2&&f2!==f1)o.frequency.exponentialRampToValueAtTime(Math.max(24,f2),t+dur);
   fl.type='lowpass';fl.frequency.value=lpF||1200;
   g.gain.setValueAtTime(.0001,t);
   g.gain.linearRampToValueAtTime(vol,t+Math.min(.08,dur*.25));
   g.gain.exponentialRampToValueAtTime(.0001,t+dur);
   o.connect(fl);fl.connect(g);g.connect(bus);
   if(rev>0){const rg=ctx.createGain();rg.gain.value=rev;g.connect(rg);rg.connect(conv)}
   o.start(t);o.stop(t+dur+.06);
  };

  const playTaiko=(t,accent)=>{
   playTone(t,accent?105:86,accent?32:38,accent?.42:.28,'sine',accent?.52:.34,260,.45);
   const n=ctx.createBufferSource();n.buffer=pink;
   const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=accent?420:640;f.Q.value=1.1;
   const g=ctx.createGain();g.gain.setValueAtTime(.0001,t);
   g.gain.linearRampToValueAtTime(accent?.30:.16,t+.004);
   g.gain.exponentialRampToValueAtTime(.0001,t+.14);
   n.connect(f);f.connect(g);g.connect(bus);g.connect(conv);
   n.start(t,Math.random());n.stop(t+.16);
  };

  // 2) PARTITION ORCHESTRALE VOLCANIQUE EN RÉ PHRYGIEN (6/8 épique, boucle 16 temps)
  const BASS=[38,38,39,38, 38,38,41,40]; // D2, D2, Eb2, D2, D2, D2, F2, E2
  const HORN=[50,53,51,50, 57,55,53,51]; // Cor épique sombre
  let step=0;
  const stepMs=360; // ~83 BPM solennel en 6/8
  const tickScore=()=>{
   if(!_ac||_ac.state!=='running')return;
   const t=_ac.currentTime+.03;
   const bar=Math.floor(step/6)%BASS.length;
   const beat=step%6;
   // Tambours Taïko en 6/8 (BOUM - - ta - ta)
   if(beat===0)playTaiko(t,true);
   else if(beat===3||beat===5)playTaiko(t,false);
   // Nappe grave de violoncelles/cuivres au début de chaque mesure
   if(beat===0){
    const root=NOTE(BASS[bar]);
    playTone(t,root,root,2.2,'sawtooth',.14,420,.6);
    playTone(t,root*1.5,root*1.5,2.1,'triangle',.09,680,.65);
   }
   // Thème héroïque de cor volcanique (1 mesure sur 2)
   if(beat===0&&step%12===0){
    const h=NOTE(HORN[bar]);
    playTone(t+.08,h,h*1.003,1.85,'sawtooth',.11,980,.85);
    playTone(t+.08,h*.997,h*.997,1.85,'triangle',.13,1150,.85);
   }
   // Crépitement aléatoire de braises / bulle de magma
   if(Math.random()<.55){
    playTone(t+Math.random()*.25,140+Math.random()*140,340+Math.random()*180,.09,'sine',.07,750,.4);
   }
   if(mode==='forge'&&beat===3&&Math.random()<.35){
    // Tintement lointain d'enclume dans les forges
    const f=NOTE(74);
    playTone(t,f,f*.995,.65,'sine',.07,3200,.9);
    playTone(t,f*2.76,f*2.74,.38,'sine',.04,4200,.8);
   }
   step++;
  };
  tickScore();
  _seqTimer=setInterval(tickScore,stepMs);

  // Ducking automatique : baisse la musique de ~42% quand le Narrateur parle !
  _duckTimer=setInterval(()=>{
   if(!_mg||!_ac)return;
   const speaking=!!(window.Narrateur&&Narrateur.isSpeaking&&Narrateur.isSpeaking());
   _mg.gain.setTargetAtTime(speaking?.38:.72,_ac.currentTime,.18);
  },140);
 }catch(e){}
}

function playPlanCue(kind){
 if(!_ac||_ac.state!=='running'||!window.SonsAAA)return;
 const map={
  gong:'jugementDesTitans',
  magma:'couleeDeLave',
  anvil:'forgeCeleste',
  quake:'fissureTectonique',
  eruption:'finDuMondeSpace',
  roar:'souffleDuRoiDragon'
 };
 try{SonsAAA.playAnim(map[kind]||'couleeDeLave','feu',kind==='eruption'||kind==='roar',_ac,kind,'vc_cataclysme',false)}catch(e){}
}

/* ====================== 3. LECTEUR CINÉMATIQUE PLEIN ÉCRAN + PARTICULES BRAISES ====================== */
const ST={on:false,el:null,raf:0,res:null,sc:null,idx:-1,t:0,last:0,ms:4000,tx:'',shake:0,embers:[]};

function injectCSS(){
 if(document.getElementById('vcine-css'))return;
 const st=document.createElement('style');st.id='vcine-css';
 st.textContent=`
.vcine{
 position:fixed;inset:0;z-index:10050;background:#080406;color:#fff6e6;
 font-family:Inter,system-ui,-apple-system,sans-serif;overflow:hidden;
 opacity:0;transition:opacity .45s ease;user-select:none;
}
.vcine.on{opacity:1}
.vcine.sort{opacity:0;pointer-events:none}
.vcine-bg{
 position:absolute;inset:-4%;background-size:cover;background-position:center;
 will-change:transform,opacity;transition:opacity .55s ease;filter:contrast(1.08) saturate(1.15);
}
.vcine-tint{position:absolute;inset:0;pointer-events:none;transition:background .6s ease}
.vcine-vig{
 position:absolute;inset:0;pointer-events:none;
 background:radial-gradient(ellipse at center,rgba(0,0,0,.08) 32%,rgba(10,3,5,.78) 100%),
            linear-gradient(to bottom,rgba(6,2,4,.88) 0%,transparent 18%,transparent 68%,rgba(6,2,4,.94) 100%);
}
.vcine-fx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.vcine-bar{position:absolute;left:0;right:0;height:42px;background:#050204;z-index:3;pointer-events:none}
.vcine-bar.top{top:0;border-bottom:1px solid rgba(255,130,50,.18)}
.vcine-bar.bot{bottom:0;border-top:1px solid rgba(255,130,50,.18)}
.vcine-prog{
 position:absolute;top:15px;left:18px;z-index:6;display:flex;gap:7px;align-items:center;
}
.vcine-prog i{
 display:block;width:28px;height:4px;border-radius:99px;background:rgba(255,210,160,.22);overflow:hidden;position:relative;
}
.vcine-prog i.ok{background:#ff9440}
.vcine-prog i.cur{background:rgba(255,210,160,.32)}
.vcine-prog i.cur::after{
 content:'';position:absolute;inset:0;background:linear-gradient(90deg,#ff6a22,#ffd166);
 transform-origin:left;transform:scaleX(var(--p,0));
}
.vcine-lieu{
 position:absolute;top:52px;left:22px;z-index:5;padding:4px 12px;border-radius:999px;
 background:rgba(16,6,8,.68);border:1px solid rgba(255,148,68,.42);
 color:#ffcf94;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;
 backdrop-filter:blur(6px);opacity:0;transform:translateY(-6px);transition:all .4s ease;
}
.vcine-lieu.on{opacity:1;transform:none}
.vcine-ctrls{
 position:absolute;top:7px;right:14px;z-index:7;display:flex;gap:8px;align-items:center;
}
.vcine-btn{
 padding:5px 12px;border-radius:999px;border:1px solid rgba(255,190,115,.38);
 background:rgba(18,8,12,.76);color:#ffe7c2;font:600 12px/1.2 Inter,system-ui,sans-serif;
 cursor:pointer;backdrop-filter:blur(6px);transition:all .18s ease;
}
.vcine-btn:hover{background:rgba(48,18,14,.9);border-color:#ffb05c}
.vcine-btn.off{opacity:.55}
.vcine-btn.speaking{box-shadow:0 0 12px rgba(255,168,72,.65);border-color:#ffd166}
.vcine-title{
 position:absolute;inset:0;z-index:4;display:flex;flex-direction:column;align-items:center;justify-content:center;
 text-align:center;padding:24px;pointer-events:none;opacity:0;transform:scale(.95);transition:all .55s ease;
}
.vcine.mode-titre .vcine-title{opacity:1;transform:scale(1)}
.vcine-title h2{
 margin:0;font-size:clamp(26px,5.2vw,46px);font-weight:900;letter-spacing:.06em;text-transform:uppercase;
 background:linear-gradient(180deg,#fff3cc 0%,#ffae42 52%,#e8481c 100%);
 -webkit-background-clip:text;-webkit-text-fill-color:transparent;
 filter:drop-shadow(0 4px 18px rgba(255,80,18,.65));
}
.vcine-title h3{
 margin:6px 0 0;font-size:clamp(14px,2.4vw,20px);font-weight:700;color:#ffe2b8;letter-spacing:.12em;text-transform:uppercase;
 text-shadow:0 2px 12px rgba(0,0,0,.85);
}
.vcine-title p{
 margin:10px 0 0;font-size:13px;font-style:italic;color:#ffb980;text-shadow:0 2px 10px #000;
}
.vcine-sub{
 position:absolute;left:50%;bottom:52px;transform:translateX(-50%);z-index:5;
 width:min(88vw,680px);padding:10px 18px;border-radius:14px;
 background:linear-gradient(180deg,rgba(16,6,8,.82),rgba(10,4,6,.90));
 border:1px solid rgba(255,148,68,.32);box-shadow:0 8px 28px rgba(0,0,0,.65);
 text-align:center;pointer-events:none;opacity:0;transition:opacity .35s ease;
}
.vcine.mode-scene .vcine-sub{opacity:1}
.vcine-qui{
 display:block;font-size:12px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;
 color:#ff9d47;margin-bottom:3px;
}
.vcine-qui:empty{display:none}
.vcine-tx{font-size:clamp(12.5px,1.9vw,15px);line-height:1.45;color:#fff4e4;text-shadow:0 1px 4px #000}
.vcine-hint{
 position:absolute;bottom:13px;left:50%;transform:translateX(-50%);z-index:6;
 font-size:11px;color:rgba(255,214,170,.52);letter-spacing:.04em;pointer-events:none;
}
.vcine-chron-box{
 margin:14px 0 10px;padding:12px 14px;border-radius:14px;
 background:linear-gradient(135deg,rgba(62,18,12,.72),rgba(24,10,16,.84));
 border:1px solid rgba(255,134,58,.42);
}
.vcine-chron-box h4{margin:0 0 8px;font-size:13px;color:#ffc478;letter-spacing:.04em;text-transform:uppercase}
.vcine-chron-row{display:flex;flex-wrap:wrap;gap:8px}
.vcine-chron-btn{
 padding:7px 12px;border-radius:10px;border:1px solid rgba(255,156,78,.42);
 background:rgba(28,10,12,.82);color:#ffebd0;font:600 12px/1.2 Inter,system-ui,sans-serif;cursor:pointer;
}
.vcine-chron-btn:hover{background:rgba(82,26,14,.92);border-color:#ffb866}
`;
 (document.head||document.documentElement).appendChild(st);
}

function initEmbers(w,h){
 ST.embers=[];
 for(let i=0;i<68;i++){
  ST.embers.push({
   x:Math.random()*w,y:Math.random()*h,
   vx:(Math.random()-.45)*28,vy:-(22+Math.random()*58),
   r:1.1+Math.random()*2.8,a:.35+Math.random()*.65,
   ph:Math.random()*6.28,ash:i%4===0
  });
 }
}

function renderEmbers(cv,dt){
 const ctx=cv.getContext('2d');if(!ctx)return;
 const w=cv.width,h=cv.height;
 ctx.clearRect(0,0,w,h);
 // Halo chaud pulsant depuis le bas (lave hors-champ)
 const pulse=.14+Math.sin(performance.now()*.0024)*.05;
 const grd=ctx.createLinearGradient(0,h*.62,0,h);
 grd.addColorStop(0,'rgba(255,90,20,0)');
 grd.addColorStop(1,`rgba(255,82,18,${pulse})`);
 ctx.fillStyle=grd;ctx.fillRect(0,h*.62,w,h*.38);

 for(const e of ST.embers){
  e.ph+=dt*3.2;
  e.x+=(e.vx+Math.sin(e.ph)*16)*dt;
  e.y+=e.vy*dt;
  if(e.y<-12){e.y=h+10;e.x=Math.random()*w}
  if(e.x<-12)e.x=w+10;if(e.x>w+12)e.x=-10;
  ctx.beginPath();
  if(e.ash){
   ctx.fillStyle=`rgba(190,175,170,${e.a*.45})`;
   ctx.ellipse(e.x,e.y,e.r*1.3,e.r*.7,e.ph*.4,0,Math.PI*2);
  }else{
   const glow=ctx.createRadialGradient(e.x,e.y,0,e.x,e.y,e.r*3.2);
   glow.addColorStop(0,`rgba(255,244,195,${e.a})`);
   glow.addColorStop(.45,`rgba(255,120,32,${e.a*.75})`);
   glow.addColorStop(1,'rgba(255,60,10,0)');
   ctx.fillStyle=glow;
   ctx.arc(e.x,e.y,e.r*3.2,0,Math.PI*2);
  }
  ctx.fill();
 }
}

function showPlan(i){
 const sc=ST.sc;if(!sc||!ST.on)return;
 if(i>=sc.plans.length)return stop(true);
 ST.idx=i;ST.t=0;
 const p=sc.plans[i],el=ST.el;
 ST.ms=p.ms||4800;
 ST.tx=p.texte||'';
 ST.shake=p.shake||0;

 el.classList.toggle('mode-titre',p.t==='titre');
 el.classList.toggle('mode-scene',p.t!=='titre');

 const bg=el.querySelector('.vcine-bg');
 bg.style.backgroundImage=`url("${p.bg}")`;
 el.querySelector('.vcine-tint').style.background=p.tint||'rgba(255,100,32,.18)';

 const lieu=el.querySelector('.vcine-lieu');
 lieu.textContent=p.lieu||'';
 lieu.classList.toggle('on',!!p.lieu);

 if(p.t==='titre'){
  el.querySelector('.vcine-title h2').textContent=p.titre||'';
  el.querySelector('.vcine-title h3').textContent=p.sous||'';
  el.querySelector('.vcine-title p').textContent=p.accroche||'';
 }
 el.querySelector('.vcine-qui').textContent=p.qui||'';
 el.querySelector('.vcine-tx').textContent='';

 [...el.querySelectorAll('.vcine-prog i')].forEach((b,k)=>{
  b.className=k<i?'ok':k===i?'cur':'';
  b.style.setProperty('--p',k<i?'1':'0');
 });

 if(p.sfx)playPlanCue(p.sfx);
 // Lecture vocale par le Narrateur français !
 if(window.Narrateur){
  const speechText=p.t==='titre'
   ? [p.titre,p.sous,p.accroche].filter(Boolean).join('. ')
   : p.texte;
  if(speechText)Narrateur.speak(speechText,{speaker:!!p.qui,rate:p.qui?.90:.95,pitch:p.qui?.78:.88});
 }
}

function tick(now){
 if(!ST.on)return;
 ST.raf=requestAnimationFrame(tick);
 const dt=Math.min(.08,(now-ST.last)/1000);ST.last=now;
 ST.t+=dt*1000;
 const p=ST.sc.plans[ST.idx];if(!p)return;
 const frac=Math.min(1,ST.t/ST.ms);

 // Ken Burns + micro-secousse volcanique
 const bg=ST.el.querySelector('.vcine-bg');
 const pan=p.pan||[1.04,1.14,0,-1.2];
 const sc=pan[0]+(pan[1]-pan[0])*frac;
 let ox=pan[2]*frac,oy=pan[3]*frac;
 if(ST.shake>0){
  ST.shake=Math.max(0,ST.shake-dt*1000);
  const mag=(ST.shake/500)*6.5;
  ox+=(Math.random()-.5)*mag;oy+=(Math.random()-.5)*mag;
 }
 bg.style.transform=`scale(${sc.toFixed(4)}) translate(${ox.toFixed(2)}%,${oy.toFixed(2)}%)`;

 // Barre de progression du plan courant
 const cur=ST.el.querySelector('.vcine-prog i.cur');
 if(cur)cur.style.setProperty('--p',frac.toFixed(3));

 // Frappe progressive des sous-titres
 if(ST.tx){
  const n=Math.min(ST.tx.length,Math.floor(Math.max(0,ST.t-180)/26));
  const txEl=ST.el.querySelector('.vcine-tx');
  if(txEl.textContent.length!==n)txEl.textContent=ST.tx.slice(0,n);
 }

 // Mise à jour du bouton Narrateur (halo doré)
 const nb=ST.el.querySelector('[data-vc-narr]');
 if(nb&&window.Narrateur){
  nb.classList.toggle('speaking',!!Narrateur.isSpeaking());
 }

 // Particules braises/cendres
 const cv=ST.el.querySelector('.vcine-fx');
 renderEmbers(cv,dt);

 if(ST.t>=ST.ms)showPlan(ST.idx+1);
}

function stop(completed){
 if(!ST.on)return;
 ST.on=false;
 cancelAnimationFrame(ST.raf);
 stopAudio();
 if(window.Narrateur)Narrateur.stop();
 const el=ST.el;ST.el=null;
 if(el){el.classList.add('sort');setTimeout(()=>el.remove(),440)}
 const res=ST.res;ST.res=null;
 if(res)res(!!completed);
}

function jouer(id){
 const sc=typeof id==='object'?id:SCENES[id||'volcan_ouverture'];
 if(!sc||!sc.plans||!sc.plans.length)return Promise.resolve(false);
 if(ST.on)stop(false);
 injectCSS();
 ST.on=true;ST.sc=sc;ST.idx=-1;ST.t=0;ST.last=performance.now();

 const el=document.createElement('div');
 el.className='vcine';el.id='vcine';
 const narrOn=!(window.Narrateur&&!Narrateur.isEnabled());
 el.innerHTML=`
  <div class="vcine-bg"></div>
  <div class="vcine-tint"></div>
  <canvas class="vcine-fx"></canvas>
  <div class="vcine-vig"></div>
  <div class="vcine-bar top"></div>
  <div class="vcine-bar bot"></div>
  <div class="vcine-prog">${sc.plans.map(()=>'<i></i>').join('')}</div>
  <div class="vcine-lieu"></div>
  <div class="vcine-ctrls">
   <button class="vcine-btn${narrOn?'':' off'}" type="button" data-vc-narr>${narrOn?'🎙️ Narrateur':'🔇 Voix off'}</button>
   <button class="vcine-btn" type="button" data-vc-skip>Passer ›</button>
  </div>
  <div class="vcine-title"><h2></h2><h3></h3><p></p></div>
  <div class="vcine-sub"><b class="vcine-qui"></b><span class="vcine-tx"></span></div>
  <div class="vcine-hint">Touche l’écran pour avancer · Échap pour passer</div>
 `;
 document.body.appendChild(el);
 ST.el=el;

 const cv=el.querySelector('.vcine-fx');
 cv.width=window.innerWidth||812;cv.height=window.innerHeight||375;
 initEmbers(cv.width,cv.height);

 el.querySelector('[data-vc-skip]').addEventListener('click',e=>{e.stopPropagation();stop(false)});
 el.querySelector('[data-vc-narr]').addEventListener('click',e=>{
  e.stopPropagation();
  if(!window.Narrateur)return;
  const on=Narrateur.toggle();
  e.currentTarget.textContent=on?'🎙️ Narrateur':'🔇 Voix off';
  e.currentTarget.classList.toggle('off',!on);
 });
 el.addEventListener('pointerup',e=>{
  if(e.target.closest('.vcine-ctrls'))return;
  const p=ST.sc&&ST.sc.plans[ST.idx];
  if(p&&ST.tx&&ST.t<180+ST.tx.length*26){ST.t=180+ST.tx.length*26}
  else showPlan(ST.idx+1);
 });

 requestAnimationFrame(()=>el.classList.add('on'));
 startVolcanicScore(sc.ambiance||'caldeira');
 showPlan(0);
 ST.raf=requestAnimationFrame(tick);
 return new Promise(res=>{ST.res=res});
}

addEventListener('keydown',e=>{
 if(!ST.on)return;
 if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();stop(false)}
 else if(e.key===' '||e.key==='Enter'||e.key==='ArrowRight'){e.stopImmediatePropagation();e.preventDefault();showPlan(ST.idx+1)}
},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&ST.on)stop(false)});

/* ====================== 4. ACCÈS DIRECT DANS LES CHRONIQUES (SANS TOUCHER HISTOIRE.JS) ====================== */
function injectChroniquesButtons(){
 const app=document.getElementById('app');
 if(!app||app.querySelector('.vcine-chron-box'))return;
 // Détecte l'écran Chroniques (contient le titre Chroniques / boutons data-x="his")
 if(!app.querySelector('[data-x="his"]'))return;
 injectCSS();
 const box=document.createElement('div');
 box.className='vcine-chron-box';
 box.innerHTML=`<h4>🌋 Cinématiques — Chapitre III : Les Terres Volcaniques (Musique + Narrateur)</h4>
  <div class="vcine-chron-row">${Object.values(SCENES).map(s=>`<button class="vcine-chron-btn" type="button" data-vc-play="${s.id}">${s.badge} · ${s.titre.split('—').pop().trim()}</button>`).join('')}</div>`;
 box.addEventListener('click',e=>{
  const b=e.target.closest('[data-vc-play]');
  if(b)jouer(b.dataset.vcPlay);
 });
 const target=app.querySelector('.hs-v, .hsp, main, .wrap')||app;
 target.appendChild(box);
}

const obs=new MutationObserver(()=>injectChroniquesButtons());
const startObs=()=>{const app=document.getElementById('app');if(app)obs.observe(app,{childList:true,subtree:true})};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startObs);else startObs();

window.VolcanCine={jouer,stop,SCENES,isPlaying:()=>ST.on};
})();
