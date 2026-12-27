/* Partitions interactives des régions, jouées par l'horloge Web Audio du jeu. */
window.MusiquesClans=(()=>{
 'use strict';
 // Degrés diatoniques. Les octaves s'étendent au-dessus et au-dessous de la tonique.
 const major=[0,2,4,5,7,9,11],dorian=[0,2,3,5,7,9,10],minor=[0,2,3,5,7,8,10];
 const themes={
  foyer:[74,48,major,[0,4,5,3,0,2,3,4],[0,6,9,14],[4,2,1,0,6,5,4,2],'harpe'],
  aventure:[96,50,dorian,[0,3,6,4,0,1,3,6],[0,3,6,10,12],[0,4,5,7,9,8,5,4],'flute'],
  campagne:[100,45,minor,[0,5,2,6,3,0,5,4],[0,4,7,10,12],[4,4,2,3,5,7,6,4],'cor'],
  mer:[112,50,major,[0,4,0,3,5,1,4,0],[0,3,6,8,11,14],[2,4,5,4,7,6,4,2],'cordes'],
  marche:[88,53,major,[0,2,5,1,3,0,1,4],[0,5,8,11,14],[7,4,2,1,4,5,2,4],'verre'],
  crypte:[64,41,minor,[0,1,0,5,3,1,4,0],[0,7,12],[7,4,1,2,0,-1,1,0],'brume']
 };
 const zones={home:'foyer',dragon:'foyer',dragons:'foyer',equip:'marche',shop:'marche',camp:'campagne',cav:'aventure',exp:'mer',dj:'crypte',evt:'campagne'};
 const timbres={harpe:[1,.34,.19,.04,.055],flute:[1,.15,.04,.06],cor:[1,.61,.32,.13,.06],cordes:[1,.42,.25,.19,.09,.04],verre:[1,.21,.03,.19,.06],brume:[1,.08,.23,.04]};
 const tracks={};
 for(const [name,[bpm,key,scale,bass,pattern,lead,voice]] of Object.entries(themes))
  tracks[name]={bpm,key,scale,bass,pattern,lead,voice,vol:.68,steps:512};
 const waves=new WeakMap();
 function note(c,dst,time,hz,level,attack,length,voice,pan){
  let bank=waves.get(c);if(!bank)waves.set(c,bank={});
  if(!bank[voice]){
   const coeff=Float32Array.from([0,...timbres[voice]]);
   bank[voice]=c.createPeriodicWave(new Float32Array(coeff.length),coeff);
  }
  const o=c.createOscillator(),g=c.createGain();
  o.setPeriodicWave(bank[voice]);o.frequency.value=hz;
  g.gain.setValueAtTime(.0001,time);
  g.gain.linearRampToValueAtTime(level,time+attack);
  g.gain.exponentialRampToValueAtTime(.0001,time+length);
  o.connect(g);
  if(pan&&c.createStereoPanner){
   const p=c.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(dst);
  }else g.connect(dst);
  o.start(time);o.stop(time+length+.025);
 }
 function step(T,s,t,sp,au,tone,noise){
  const bar=s>>4,q=s%16,part=bar>>3,i=bar%8;
  const root=T.bass[(i+(part===2?4:0))%8],v=T.voice;
  const pitch=n=>440*Math.pow(2,(T.key+12*Math.floor(n/7)+T.scale[(n%7+7)%7]-69)/12);
  const play=(n,g,a,len,voice,pan=0,delay=0)=>note(au.ctx,au.mg,t+delay,pitch(n),g,a,sp*len,voice,pan);
  const dark=v==='brume',march=v==='cor',sail=v==='cordes';
  if(!q){
   play(root-7,.128,.09,23,'brume');
   for(const [j,n] of [0,4,dark?8:9].entries())play(root+n,.047,.39,29,'flute',(j-1)*.34,.031*j);
  }
  const j=T.pattern.indexOf(q);
  if(j>=0){
   const n=root+[0,4,9,7,11,4][j]+(v==='verre'?7:0);
   play(n,.067+(j?0:.027),.009,dark?14:8,v==='verre'?'verre':'harpe',j%2?.28:-.3);
   if(j===1||j===3)play(n,.022,.03,8,'flute',j%2?-.4:.4,3*sp);
  }
  if((q===0||q===8||q===13&&part===2)&&i!==7&&!(part===3&&i<3)){
   const n=T.lead[(i+(q===0?0:q===8?1:3))%8]+7+(part===1?2:0);
   play(n,.076,q===13?.045:.114,q===13?5:13,v,.08);
  }
  if((march||sail||v==='flute')&&(q===0||q===8||march&&q===11)){
   tone(t,119,.29,'sine',.17,au.mg,.008,48);
   noise(t,.13,.045,au.mg,'lowpass',820,180);
  }
  if((march||sail)&&(q===4||q===12))noise(t,.14,.046,au.mg,'bandpass',1650,740,.74);
 }
 return {tracks,step,zone:screen=>zones[screen]||'menu'};
})();