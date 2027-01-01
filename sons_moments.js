/* Arène des Dragons — sons_moments.js : le son des grands moments (window.SonMoment, v356).
   Demande du 31/12 : « et y'a aucun son quand on gagne une étoile sa manque, georges lucas disais l'audio fais 50% du film ».
   Étoile gagnée, libération d'un dragon, coffre, niveau, nouveau lieu, victoire, défaite, ligue, récompense : chaque moment est une petite scène
   sonore (montée, impact à l'instant où l'image frappe, rugissement du dragon, carillon qui retombe).
   Une scène est fabriquée d'avance en UN seul son (hors écran, sans gêner le jeu), à partir des bruitages choisis (snd/), de souffles, de basses et
   de carillons fabriqués ici, et pour les films de leur propre bande son (snd/moments/). Elle sort par la même chaîne que les bruitages de combat :
   même force, même réglage « Bruitages et voix », rien si le son est coupé. La vidéo reste alors muette : jamais deux sons à la fois, et l'iPhone,
   qui refuse de régler le son d'une vidéo, entend la même chose que les autres.
   1. outils   2. les scènes   3. fabrication et réserve   4. lecture (calée sur le film)   5. ce que le jeu appelle */
(()=>{
'use strict';
const V='356',DOS='snd/moments/',MS=()=>performance.now();
let J=null;
const lit=n=>{try{return J(n)}catch(e){return null}},AU=()=>lit('AU'),
 coupe0=()=>{const s=lit('SV');if(!s||!s.snd)return true;try{return MixClans.value('fx')<=0}catch(e){return false}};      /* sons coupés, ou « Bruitages et voix » à 0 : rien ne part et la musique du jeu continue */
const marche=()=>{const a=AU();return !!(a&&a.ctx&&a.sg&&a.ctx.state==='running')&&!coupe0()};
const Hors=window.OfflineAudioContext||window.webkitOfflineAudioContext;
const br=(a,b)=>a+Math.random()*(b-a),NOTE=m=>440*Math.pow(2,(m-69)/12);

/* ================================================================ 1. outils ================================================================ */
/* la voix de chaque dragon : hauteur du rugissement choisi (roar12). Les petits piaillent, les géants grondent. */
const VOIX={lueur:1.8,bouture:1.6,bruine:1.42,scorie:1.4,suie:1.32,sylve:1.2,fumerolle:1.16,clairon:1.14,aurea:1.12,mycelia:1.08,cendrelys:1.06,
 nihil:.76,erebe:.78,leviathan:.74,sequoia:.74,kaldera:.77,pyroclaste:.78,thalweg:.78,abysse:.8,yggra:.8,rocaille:.82,maelstrom:.82};
const voix=c=>c?VOIX[c.id]||({C:1.1,R:1.02,E:.94,L:.86}[c.rar]||1)+({lumiere:.06,ombre:-.05,eau:-.02}[c.el]||0):.95;
const rang=c=>({C:1,R:2,E:3,L:4}[c&&c.rar]||2);
const GAMME=[62,66,69,74,78,81,86,90,93,98];             /* ré majeur : clair et stable, tous les carillons s'accordent entre eux */

let bruit=null,salles={};
function tampon(c,n,s,f){const b=c.createBuffer(n,Math.round(s*c.sampleRate),c.sampleRate);for(let k=0;k<n;k++)f(b.getChannelData(k),c.sampleRate);return b}
/* une grande salle de pierre : 1,9 s, les aigus s'éteignent d'abord */
function salle(c){return salles[c.sampleRate]=salles[c.sampleRate]||tampon(c,2,1.9,(x,sr)=>{let l=0;const n=x.length,p=sr*.018|0;for(let i=p;i<n;i++){const q=i/n,k=.25+.68*q;l=l*k+(Math.random()*2-1)*(1-k);x[i]=l*Math.pow(1-q,3)*1.5}})}

/* l'établi : tout ce qu'une scène peut poser, aux temps qu'elle veut */
function etabli(c,pistes){
 if(!bruit||bruit.sampleRate!==c.sampleRate)bruit=tampon(c,1,3.1,x=>{for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1});
 const S=lit('SBUF')||{},sec=c.createGain(),rev=c.createGain(),cv=c.createConvolver(),K={manque:0};
 cv.buffer=salle(c);sec.connect(c.destination);rev.connect(cv);cv.connect(c.destination);
 /* fin de chaîne d'un son : volume, côté (-1 à 1), part d'écho */
 const sort=(n,o)=>{let g=n;if(o.pan&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.pan;n.connect(p);g=p}g.connect(sec);if(o.echo){const e=c.createGain();e.gain.value=o.echo;g.connect(e);e.connect(rev)}};
 const env=(p,t,d,v,o)=>{p.setValueAtTime(.0001,t);if(o.monte){p.exponentialRampToValueAtTime(v,t+d);p.linearRampToValueAtTime(.0001,t+d+(o.coupe||.03))}else{p.linearRampToValueAtTime(v,t+(o.a||.004));if(o.tient)p.setValueAtTime(v,t+o.tient);p.exponentialRampToValueAtTime(.0001,t+d)}};
 /* une hauteur qui glisse n'a pas besoin d'être recalculée 48 000 fois par seconde : 375 suffisent */
 const lent=p=>{try{p.automationRate='k-rate'}catch(e){}};
 const filtre=(o,t,d)=>{const f=c.createBiquadFilter();f.type=o.type||'lowpass';f.Q.value=o.q||.7;lent(f.frequency);if(o.f2){f.frequency.setValueAtTime(o.f,t);f.frequency.exponentialRampToValueAtTime(o.f2,t+d)}else f.frequency.value=o.f;return f};
 /* souffle filtré */
 K.N=(t,d,v,o)=>{if(t<0)t=0;const s=c.createBufferSource(),f=filtre(o,t,d),g=c.createGain();s.buffer=bruit;s.loop=true;env(g.gain,t,d,v,o);s.connect(f);f.connect(g);sort(g,o);s.start(t,br(0,2.9));s.stop(t+d+.08)};
 /* note */
 K.T=(t,f,d,v,o={})=>{if(t<0)t=0;const s=c.createOscillator(),g=c.createGain();s.type=o.w||'sine';lent(s.frequency);if(o.f2){s.frequency.setValueAtTime(f,t);s.frequency.exponentialRampToValueAtTime(o.f2,t+(o.df||d))}else s.frequency.value=f;env(g.gain,t,d,v,o);if(o.lp){const l=filtre({f:o.lp,f2:o.lp2},t,d);s.connect(l);l.connect(g)}else s.connect(g);sort(g,o);s.start(t);s.stop(t+d+.08)};
 /* bruitage choisi du jeu (snd/), plus grave ou plus aigu, filtré, à l'envers si besoin */
 K.E=(t,k,v,o={})=>{
  const l=S[k];if(!l||!l.length){K.manque++;return}
  let b=l[0];if(o.envers){const x=b;b=c.createBuffer(x.numberOfChannels,x.length,x.sampleRate);for(let i=0;i<x.numberOfChannels;i++){const y=b.getChannelData(i);y.set(x.getChannelData(i));y.reverse()}}
  const s=c.createBufferSource(),g=c.createGain(),r=o.r||1,d=o.d||b.duration/r;s.buffer=b;s.playbackRate.value=r;if(o.r2)s.playbackRate.linearRampToValueAtTime(o.r2,t+d);
  let p=0;if(t<0){p=-t*r;t=0}g.gain.setValueAtTime(v,t);if(o.d)g.gain.setTargetAtTime(.0001,t+d*.7,d*.1);
  if(o.lp){const f=filtre({f:o.lp},t,d);s.connect(f);f.connect(g)}else s.connect(g);sort(g,o);s.start(t,p);if(o.d)s.stop(t+d+.1)};
 K.dur=k=>S[k]&&S[k][0]?S[k][0].duration:0;
 /* bande son du film */
 K.piste=(n,v,o={})=>{const b=pistes[n];if(!b)return false;const s=c.createBufferSource(),g=c.createGain();s.buffer=b;g.gain.value=v;s.connect(g);sort(g,o);s.start(0);return true};

 /* --- les gestes --- */
 K.cloche=(t,m,v,d=1.6,o={})=>[[1,1],[2.003,.34],[2.76,.26],[5.41,.1]].forEach(([k,a],i)=>K.T(t,NOTE(m)*k,d/(1+i*.7),v*a,{a:.003,pan:o.pan||0,echo:i<2?(o.echo==null?.5:o.echo):0}));
 K.carillon=(t,notes,v,pas=.11,d=1.6)=>notes.forEach((m,i)=>K.cloche(t+i*pas,m,v*(1-.5*i/notes.length),d,{pan:i%2?.4:-.4}));
 K.boum=(t,v)=>{K.T(t,150,1.15,v*.95,{f2:36,df:.4,a:.002});K.T(t,74,1.5,v*.55,{f2:30,a:.004,echo:.3});K.N(t,.75,v*.6,{f:1500,f2:90,echo:.7,a:.002});K.N(t,.06,v*.4,{type:'highpass',f:2600,a:.001});K.E(t,'crit',v*.45,{r:.62,echo:.4})};
 /* tension : un souffle qui grimpe, deux graves qui montent, des battements qui accélèrent ; tout se coupe un souffle avant l'impact */
 K.monte=(a,b,v,el)=>{const d=b-a-.05;K.N(a,d,v*.5,{type:'bandpass',f:240,f2:5200,q:1.1,monte:1,echo:.25});K.N(a+d*.4,d*.6,v*.2,{type:'highpass',f:3000,f2:8500,monte:1});
  [55,55.7].forEach((f,i)=>K.T(a,f,d,v*.15,{w:'sawtooth',f2:f*2,lp:240,lp2:1900,monte:1,pan:i?.3:-.3}));
  for(let t=a+.1,p=.34;t<b-.12;t+=p,p=Math.max(.09,p*.87))K.T(t,74,.16,v*(.12+.42*(t-a)/d),{f2:48,a:.003});
  if(el&&K.dur('cast.'+el)){K.E(b-.06-K.dur('cast.'+el),'cast.'+el,v*.3,{envers:1})}};
 K.rugit=(t,c1,v,o={})=>{const r=(o.r||1)*voix(c1),gr=r<.95;K.E(t-.1/r,'ult',v,{r,r2:r*.93,echo:.3});if(gr)K.E(t-.06,'ult',v*.45,{r:r*.56,lp:420});if(c1&&c1.el==='eau')K.N(t,.9/r,v*.12,{type:'bandpass',f:500,f2:1300,q:3,a:.2})};
 K.aile=(t,v,g=1)=>{K.N(t-.12,.5,v*.6,{type:'bandpass',f:170*g,f2:620*g,q:.9,a:.14,echo:.2});K.N(t-.05,.35,v*.3,{f:900,f2:160,a:.08})};
 /* accord qui tient sous le carillon */
 K.nappe=(t,d,v,n=3)=>GAMME.slice(0,n+1).forEach((m,i)=>K.T(t,NOTE(m)*(i%2?1.002:.998),d,v/(1+i*.4),{w:'triangle',a:d*.18,lp:1500,pan:i%2?.35:-.35,echo:.4}));
 /* la matière de l'élément, en fond, de a à b */
 K.matiere=(el,a,b,v)=>{const d=b-a,n=x=>Math.round(d*x);
  if(el==='feu'){K.N(a,d,v*.5,{f:260,a:d*.25,tient:d*.6});K.N(a,d,v*.13,{type:'bandpass',f:900,q:.5,a:d*.3,tient:d*.6});for(let i=0;i<n(9);i++)K.N(a+br(0,d),br(.012,.05),v*br(.15,.7),{type:'bandpass',f:br(1500,5200),q:2,a:.001,pan:br(-.7,.7)})}
  else if(el==='eau'){K.N(a,d,v*.42,{type:'bandpass',f:420,f2:700,q:.6,a:d*.25,tient:d*.6});K.N(a,d,v*.1,{type:'bandpass',f:2400,q:.7,a:d*.4,tient:d*.55});for(let i=0;i<n(4.5);i++){const f=br(420,1150);K.T(a+br(0,d),f,br(.05,.12),v*br(.12,.32),{f2:f*br(1.5,2.2),a:.004,pan:br(-.7,.7),echo:.5})}}
  else if(el==='nature'){K.N(a,d,v*.16,{type:'bandpass',f:1400,f2:2100,q:.6,a:d*.3,tient:d*.6});for(let i=0;i<n(5);i++)K.N(a+br(0,d),br(.06,.22),v*br(.08,.3),{type:'highpass',f:br(1800,4200),a:.03,pan:br(-.7,.7)});for(let i=0;i<n(1);i++){const t=a+br(.1,d*.8),f=br(2300,3300);for(let j=0;j<3;j++)K.T(t+j*.1,f*br(.95,1.1),.07,v*.09,{f2:f*1.25,a:.008,pan:.6,echo:.6})}}
  else if(el==='ombre'){[[46,-.3],[48.7,.3]].forEach(([f,p])=>K.T(a,f*2,d,v*.3,{w:'sawtooth',lp:260,lp2:420,a:d*.3,tient:d*.65,pan:p}));K.N(a,d,v*.26,{type:'bandpass',f:320,f2:180,q:2.4,a:d*.4,tient:d*.6,echo:.5});for(let i=0;i<n(1.2);i++)K.N(a+br(0,d*.8),br(.3,.6),v*br(.06,.14),{type:'bandpass',f:br(1700,3000),q:5,a:.15,pan:br(-.9,.9),echo:.8})}
  else{K.N(a,d,v*.1,{type:'highpass',f:5200,a:d*.4,tient:d*.6});K.T(a,NOTE(62),d,v*.13,{w:'triangle',a:d*.3,tient:d*.6,echo:.5});K.T(a,NOTE(69)*1.002,d,v*.09,{w:'triangle',a:d*.35,tient:d*.6,echo:.5});for(let i=0;i<n(2.6);i++)K.cloche(a+br(0,d),GAMME[5+(Math.random()*5|0)],v*br(.05,.13),.9,{pan:br(-.7,.7)})}};
 /* le premier geste fort d'un film de libération */
 const G={
  choc:(t,v)=>{K.boum(t,v*.8);for(let i=0;i<6;i++)K.N(t+br(.05,.5),br(.03,.09),v*br(.08,.2),{type:'bandpass',f:br(500,1800),q:2,pan:br(-.6,.6)})},
  eau:(t,v)=>{K.E(t-.08,'cast.eau',v*.9,{r:.92,echo:.2});K.N(t,.7,v*.35,{type:'bandpass',f:1500,f2:420,q:.6,a:.03})},
  feu:(t,v)=>{K.E(t-.12,'cast.feu',v,{echo:.2});K.T(t,90,.6,v*.4,{f2:42})},
  vol:(t,v)=>{K.aile(t,v);K.aile(t+.42,v*.7,1.15)},
  magie:(t,v)=>{K.carillon(t,[81,86,90,93],v*.32,.07,1.1);K.N(t,.5,v*.12,{type:'highpass',f:4500,a:.05,echo:.6})},
  verre:(t,v)=>{K.N(t,.16,v*.5,{type:'highpass',f:3200,a:.001,echo:.4});for(let i=0;i<11;i++)K.T(t+br(0,.55)*Math.sqrt(i/11),br(2600,6800),br(.08,.3),v*br(.06,.16),{a:.001,pan:br(-.8,.8),echo:.5})},
  foudre:(t,v)=>{K.N(t,.12,v*.8,{type:'highpass',f:1800,a:.001});K.N(t+.04,1.3,v*.7,{f:700,f2:70,echo:.5});for(let i=0;i<5;i++)K.N(t+br(0,.3),.03,v*.35,{type:'bandpass',f:br(2500,6000),q:2,a:.001,pan:br(-.7,.7)})},
  bronze:(t,v)=>{K.cloche(t,45,v*.75,2.6,{echo:.9});K.cloche(t+.01,52,v*.3,2,{echo:.8});K.N(t,.1,v*.4,{f:900})},
  feuille:(t,v)=>{K.E(t-.35,'cast.nature',v*.6,{r:1.05});for(let i=0;i<7;i++)K.N(t+br(-.2,.4),br(.05,.16),v*br(.12,.3),{type:'highpass',f:br(2000,4500),a:.02,pan:br(-.7,.7)})},
  souffle:(t,v)=>{K.N(t-.3,1.3,v*.45,{type:'bandpass',f:260,f2:620,q:1.4,a:.45,echo:.6});K.N(t,.8,v*.2,{type:'bandpass',f:1500,f2:700,q:3,a:.3,echo:.7})},
  piece:(t,v)=>{K.E(t,'coin',v);K.E(t+.18,'coin',v*.7,{r:1.12});K.cloche(t,90,v*.16,.8)}};
 K.geste=(g,t,v)=>(G[g]||G.vol)(t,v);
 return K;
}

/* ================================================================ 2. les scènes ================================================================
   d : durée (s) ; niv : pointe visée ; mus : 0 = la musique du jeu se tait, sinon ce qui en reste ; piste : bande son du film ; f(K,o) pose les sons */
/* films de libération : [geste, quand, quand le dragon se dresse et rugit], relevés image par image sur les 53 films */
const LIBRE={abysse:['eau',1.1,2.7],astrae:['choc',.45,2.6],aurea:['vol',1.4,3],aurore:['vol',1.7,2.5],bouture:['feuille',1.7,2.95],brasero:['choc',1.45,2.95,'feu'],bruine:['eau',1.2,2.6],
 calcine:['choc',1.5,3],celeste:['magie',.6,3.4],cendrelys:['feu',1,3],clairon:['vol',.4,2.15],corail:['eau',.4,2.3],erebe:['souffle',.3,2.3],fulgur:['foudre',1.1,2.2],
 fumerolle:['choc',1.1,2.6,'souffle'],gaia:['choc',1.1,2.9],givrelame:['verre',1.5,2.7],gnomon:['choc',1.3,2.8],hantise:['souffle',.7,2.7],ignis:['feu',.5,2.2],ignivar:['feu',1.35,2.9],
 kaldera:['choc',.55,2.9],leviathan:['eau',.5,2.1],lierre:['feuille',.7,3],lueur:['magie',1.6,3],maelstrom:['eau',.9,2.2],miasme:['souffle',1,2.7],mordeseve:['choc',1.1,2.9],
 mycelia:['magie',1.5,2.4],nacrelune:['eau',1.2,2.7],nerys:['eau',.9,2.9],nihil:['choc',.5,2.8],nocturne:['vol',1.25,2.6],noxar:['choc',.6,3.1],orfeo:['piece',.6,2.6],
 ossuaire:['choc',.6,2.6],prisme:['verre',.6,2.5],pyroclaste:['choc',.5,2.9],pyrrhos:['choc',.25,2.95,'feu'],remous:['eau',1.5,2.5],rocaille:['choc',1.9,2.9],ronce:['feuille',.6,2.9],
 scorie:['choc',1.9,3.3],sequoia:['choc',1.3,2.6],simulacre:['verre',.2,2.5],solarion:['vol',1.5,2.9],suie:['choc',.3,2.6],sylvaris:['feuille',.8,3.4],sylve:['feuille',.9,3.1],
 thalassa:['eau',.6,2.9],thalweg:['bronze',1.3,2.7],umbrielle:['magie',1.5,2.9],yggra:['choc',1,2.7]};
const COFFRE={bois:[1.65,1],argent:[2.15,2],or:[2.95,3],legende:[3.65,4],magique:[3.45,5]};   /* quand le couvercle s'ouvre sur le film (comme tirage.js), et la richesse de l'éclat */
const SC={
 /* étoile gagnée. film : les images d'img/cine/etoile-N (l'éclair est à 3,6 s) ; sinon la cérémonie dessinée (éclair à 3,6 s, l'étoile frappe à 4,58 s) */
 etoile:{d:o=>o.film?8.4:8.8,niv:.8,mus:0,piste:o=>o.film&&'etoile-'+o.n,f(K,o){
  const c=o.c,n=o.n,F=3.6,P=o.film?F:4.58,r=.72+n*.07;
  if(o.film)K.piste('etoile-'+n,1);
  K.matiere(c.el,0,F-.05,.46);K.N(0,1.6,.34,{type:'bandpass',f:300,f2:900,q:.8,a:.5,echo:.4});K.T(.05,NOTE(38),3.4,.2,{w:'triangle',a:.6,echo:.3});
  K.monte(o.film?.7:.5,F,.9*r,c.el);
  if(!o.film)[1.7,2.35,2.75,3.02].forEach((t,i)=>K.T(t,82,.3,.34+.1*i,{f2:44,a:.004}));              /* le dragon devient lumière et bat comme un cœur */
  for(let i=0;i<n;i++)K.cloche((o.film?2.72:1.9)+i*(o.film?.13:.24),GAMME[3+i],.17+.02*i,1.1,{pan:(i-(n-1)/2)*.35});   /* une note par étoile */
  if(o.film)K.boum(F,1*r);
  else{K.boum(F,.6*r);K.E(F,'cast.'+c.el,.4);K.T(F+.25,2300,.72,.12,{f2:620,a:.1,echo:.5});K.N(F+.2,.76,.3,{type:'bandpass',f:4200,f2:700,q:1.6,monte:1});K.boum(P,1*r)}
  K.E(P,'chest',.42,{echo:.4});K.cloche(P,74,.34,2.6);K.cloche(P+.01,81,.22,2.2,{pan:.3});
  K.rugit(P+(o.film?.02:.12),c,.8);K.E(P+.05,'cast.'+c.el,.34,{echo:.3});
  K.nappe(P+.15,o.film?4.2:3.8,.085+.012*n,1+Math.min(3,n));
  const T=o.film?4.95:5.25;K.E(T,n>=5?'win':'lvl',.5,{echo:.2});                                      /* le titre arrive */
  const suite=[93,90,86,81,78,74,69].slice(0,3+Math.min(4,n));K.carillon(T+.55,suite,.17,.15,1.7);
  if(n>=5){K.boum(T+.02,.5);K.carillon(T+1.5,[98,93,90,86],.1,.12,1.4)}}},
 /* sans mouvement (animations réduites) : l'écran est là d'un coup, le son raconte la même chose en court */
 'etoile-courte':{d:4,niv:.8,mus:0,f(K,o){const c=o.c,n=o.n;K.monte(0,.5,.5);K.boum(.5,.9);K.E(.5,'chest',.4);K.rugit(.56,c,.75);K.E(.55,'cast.'+c.el,.3);for(let i=0;i<n;i++)K.cloche(.62+i*.12,GAMME[3+i],.24,1.6,{pan:(i-(n-1)/2)*.3});K.nappe(.6,3,.1,3);K.E(1.25,n>=5?'win':'lvl',.45);K.carillon(2,[93,90,86,81],.14,.14,1.3)}},
 /* libération d'un dragon : film de 5 s sans bande son */
 libre:{d:5.9,niv:.8,mus:.3,f(K,o){
  const c=o.c,q=rang(c),[g,t,x,g2]=LIBRE[c.id]||['vol',1.2,2.8],fort=[0,.5,.62,.8,1][q],petit=voix(c)>1.25;
  K.matiere(c.el,0,x+.4,.5);K.matiere(c.el,x+.4,5.6,.26);K.T(0,NOTE(petit?50:38),x,.16,{w:'triangle',a:.5,echo:.3});
  K.geste(g,t,.62);
  if(x-t>.7)K.monte(Math.max(t+.25,x-1.7),x,.3+.22*fort,c.el);
  if(g2)K.geste(g2,x+.12,.6);
  K.aile(x-.05,.6,petit?1.8:1);K.boum(x,(petit?.42:.85)*fort);K.rugit(x+.04,c,petit?.6:.95);K.E(x+.1,'cast.'+c.el,.34,{echo:.35});
  K.carillon(x+.75,[[74,81],[74,78,81],[74,78,81,86],[74,78,81,86,90,93]][q-1],.13+.03*q,.12,1.5);K.nappe(x+.5,5.7-x-.5,.05+.02*q,q)}},
 /* la carte du dragon libéré ; film : on vient de l'entendre rugir */
 dragon:{d:4.2,niv:.76,mus:.45,f(K,o){const c=o.c,q=rang(c);K.monte(0,.18,.3);K.boum(.18,.35+.12*q);K.E(.18,q>=4?'win':'lvl',.55);K.E(.38,'cast.'+c.el,.42,{echo:.3});if(!o.film)K.rugit(.45,c,.75);K.carillon(1,GAMME.slice(3,4+q),.12,.12,1.4);if(q>2)K.nappe(.4,3.2,.07,q)}},
 /* coffre : il frémit, la serrure cède, le couvercle saute, puis l'éclat, d'autant plus riche que le coffre est rare */
 coffre:{d:o=>{const [x,q]=COFFRE[o.type]||COFFRE.or;return o.cue?o.cue+2.6+q*.2:Math.max(3+q,x+3)+.2},niv:.8,mus:0,piste:o=>!o.cue&&'coffre-'+o.type,f(K,o){
  const [x0,q]=COFFRE[o.type]||COFFRE.or,x=o.cue||x0,m=o.type==='bois'?1:o.type==='argent'?1.25:1.1,s=Math.max(0,x-.24);
  if(!o.cue)K.piste('coffre-'+o.type,.95);
  for(let t=Math.max(.02,x-1.9),p=.3;t<s-.04;t+=p,p=Math.max(.07,p*.84)){const v=.16+.34*(t/x);K.N(t,.06,v,{type:'bandpass',f:br(260,420)*m,q:3,a:.001,pan:br(-.3,.3)});K.T(t,br(95,125)*m,.09,v*.8,{f2:60,a:.002});if(q>1)K.T(t+.02,br(1500,2300),.05,v*.16,{a:.001,pan:br(-.4,.4)})}   /* bois et ferrures qui s'entrechoquent */
  if(x>.7)K.monte(Math.max(0,x-1.5),x,.26+.07*q);
  [[0,1900],[.07,1250]].forEach(([d,f])=>{K.N(s+d,.05,.6,{type:'bandpass',f,q:3,a:.001,echo:.2});K.T(s+d,f*.52,.09,.3,{w:'square',a:.001,lp:2600});K.T(s+d,170,.1,.4,{f2:80,a:.002})});   /* la serrure : deux déclics */
  K.boum(x,.42+.11*q);K.E(x,'chest',.62,{echo:.3});K.N(x,.7,.3,{type:'bandpass',f:500,f2:3600,q:.7,a:.05,echo:.4});
  K.carillon(x+.14,GAMME.slice(3,4+Math.min(6,q+1)),.16+.012*q,.075,1.5);
  if(q>1)K.E(x+.3,'coin',.35);if(q>2){K.E(x+.45,'coin',.3,{r:1.1});K.nappe(x+.1,2.6,.05+.016*q,q-1)}
  if(q>3){K.E(x+.05,'cast.lumiere',.4);K.carillon(x+.85,[98,93,90,86,81],.12,.1,1.5)}
  if(q>4){K.T(x,NOTE(38),2.6,.26,{w:'triangle',a:.05});K.carillon(x+1.5,[86,90,93,98],.1,.13,1.4)}}},
 /* bande son d'un autre film (img/cine/moment-*) : la sienne, à la force des bruitages du jeu */
 film:{d:o=>o.d||10,niv:.8,mus:0,piste:o=>o.piste,seule:1,f(K,o){K.piste(o.piste,1)}},
 /* palier d'un dragon : nouvelle attaque, ou d'un coup jusqu'au niveau le plus haut */
 palier:{d:2.6,niv:.74,mus:.5,f(K,o){const c=o.c;K.monte(0,.22,.35);K.boum(.22,.6);K.rugit(.3,c,.6);K.E(.25,'cast.'+c.el,.34);K.carillon(.35,[74,78,81,86],.18,.09,1.4)}},
 compte:{d:o=>o.palier?4.2:3.4,niv:.76,mus:.35,f(K,o){K.monte(0,.24,.4);K.boum(.24,o.palier?.9:.62);K.E(.22,'lvl',.6,{echo:.25});[.34,.5,.64,.78].forEach((t,i)=>K.E(t,'coin',.26,{r:.96+i*.07,pan:i%2?.3:-.3}));K.carillon(.5,o.palier?[74,78,81,86,90,93]:[74,78,81,86],.17,.1,1.6);if(o.coffre)K.E(1.1,'chest',.42);if(o.palier){K.E(.95,'win',.42);K.nappe(.4,3.4,.09,4)}}},
 mode:{d:3.2,niv:.76,mus:.35,f(K){[0,.08].forEach((t,i)=>{K.N(t,.05,.6,{type:'bandpass',f:i?1200:1800,q:3,a:.001});K.T(t,i?430:640,.1,.3,{w:'square',a:.001,lp:2200})});for(let i=0;i<7;i++)K.T(.1+i*.035,br(1600,2900),.05,.1,{a:.001,pan:br(-.5,.5)});K.N(.08,.24,.3,{type:'bandpass',f:400,f2:3000,q:.8,monte:1});K.boum(.34,.8);K.E(.34,'lvl',.55,{echo:.3});K.nappe(.36,2.6,.1,3);K.carillon(.55,[74,81,86,90],.17,.12,1.6)}},
 /* fins de combat : le vainqueur se dresse et rugit déjà tout seul vers 0,7 s (vie_scene.js) ; ces scènes ne le doublent pas */
 victoire:{d:4.8,niv:.8,mus:.25,f(K,o){K.boum(.02,.6);K.E(.04,'win',.8,{echo:.2});K.E(.05,'swipe',.3,{r:.6});K.nappe(.1,4,.06,3);K.carillon(1.3,[74,78,81,86,90],.11,.13,1.6)}},
 /* premier boss vaincu : la même joie en plus grand */
 triomphe:{d:6.4,niv:.84,mus:0,f(K,o){K.monte(0,.55,.6,o.c&&o.c.el);[.55,.95,1.35].forEach((t,i)=>K.boum(t,[1,.5,.7][i]));K.E(.56,'win',.8,{echo:.3});K.E(.58,'crit',.4,{r:.8});if(o.c)K.rugit(2.5,o.c,.6);K.nappe(.6,5.2,.1,4);K.carillon(1.7,[74,78,81,86,90,93,98],.17,.13,1.9);K.carillon(3.3,[98,93,90,86,81,78,74],.12,.16,1.8);K.E(1.9,'chest',.3)}},
 defaite:{d:5.4,niv:.7,mus:.2,f(K){K.E(.02,'lose',.62,{echo:.2});K.T(0,NOTE(38),4.6,.24,{w:'triangle',f2:NOTE(33),a:.05,echo:.3});K.N(.1,4.4,.16,{type:'bandpass',f:480,f2:170,q:1.2,a:.8,echo:.5});K.cloche(.5,50,.22,3,{echo:.9});K.cloche(2.3,45,.18,2.8,{echo:.9})}},
 ligue:{d:4.8,niv:.8,mus:.25,f(K,o){K.monte(0,.5,.55);K.boum(.5,.9);K.E(.5,'win',.6,{echo:.25});K.E(.52,'lvl',.4);[74,78,81,86,90,93].forEach((m,i)=>K.cloche(.62+i*.14,m,.2,1.8,{pan:i%2?.4:-.4}));K.nappe(.55,4,.09,4);K.carillon(2.3,[98,93,90,86,81],.12,.14,1.6)}},
 recul:{d:1.9,niv:.5,mus:.6,f(K){K.E(.02,'debuff',.5);K.T(.05,NOTE(57),1.3,.2,{w:'triangle',f2:NOTE(50),echo:.4})}},
 recompense:{d:3.2,niv:.76,mus:.4,f(K){K.monte(0,.2,.3);K.boum(.2,.45);K.E(.2,'chest',.62,{echo:.3});for(let i=0;i<7;i++)K.E(.42+i*.1,'coin',.3-.02*i,{r:br(.94,1.18),pan:br(-.5,.5)});K.carillon(.36,[74,78,81,86,90],.17,.1,1.5);K.nappe(.3,2.6,.07,3)}},
 maitrise:{d:o=>o.n>=7?4.4:3.3,niv:.78,mus:.35,f(K,o){const c=o.c,A=o.n>=7;K.monte(0,.4,.5,c.el);K.boum(.4,A?1:.7);K.E(.4,'cast.'+c.el,.6,{echo:.35});K.rugit(.5,c,A?.75:.5);K.carillon(.7,A?[74,78,81,86,90,93,98]:[74,78,81,86],.17,.11,1.7);K.nappe(.5,A?3.6:2.4,.08,A?4:3)}},
 /* rang d'équipement : le marteau sur l'enclume */
 forge:{d:2.8,niv:.74,mus:.5,f(K,o){[0,.26,.62].forEach((t,i)=>{const v=[.45,.55,1][i];K.N(t,.05,.26*v,{type:'highpass',f:2400,a:.001});[1870,2790,4130].forEach((f,j)=>K.T(t,f*(1+i*.004),.55/(1+j*.5),.2*v/(1+j*.6),{a:.001,echo:.4}));K.T(t,160,.16,.5*v,{f2:70,a:.002})});K.boum(.62,.4);K.N(.62,.9,.16,{type:'highpass',f:5200,f2:3000,a:.02});K.carillon(.8,GAMME.slice(3,6+Math.min(3,(o.n||1)/3|0)),.16,.1,1.4)}}
};

/* ================================================================ 3. fabrication et réserve ================================================================ */
const PISTES=new Set(['etoile-1','etoile-2','etoile-3','etoile-4','etoile-5','coffre-bois','coffre-argent','coffre-or','coffre-legende','coffre-magique',
 'moment-arene','moment-guilde','moment-gorgefonte','moment-raid','moment-envol','moment-saison','moment-brasero','moment-cinq']);
const tactile=matchMedia('(pointer:coarse)').matches;                 /* téléphone : fabriqué en 32 kHz (un tiers de calcul et de mémoire en moins, inaudible sur ses haut-parleurs) */
const octets=new Map(),reserve=new Map(),LONG=3,COURT=5;     /* en mémoire : 3 longues scènes (3 Mo chacune au plus) et 5 courtes ; le reste se refabrique */
const doit=(x,o)=>typeof x==='function'?x(o):x;
function charge(p){
 if(!PISTES.has(p)||coupe0())return Promise.resolve(null);
 let r=octets.get(p);if(!r){r=fetch(DOS+p+'.mp3?v='+V).then(x=>x.ok?x.arrayBuffer():Promise.reject()).catch(()=>{octets.delete(p);return null});octets.set(p,r);if(octets.size>4)octets.delete(octets.keys().next().value)}
 return r}
const decode=(c,b)=>new Promise(r=>{try{const p=c.decodeAudioData(b.slice(0),r,()=>r(null));if(p&&p.catch)p.catch(()=>r(null))}catch(e){r(null)}});
let bloque=0;const pretes=()=>!!J&&!!Hors&&bloque<2;                 /* deux fabrications jamais finies : on n'essaie plus, le jeu garde ses bruitages */
const rend=c=>new Promise((ok,ko)=>{setTimeout(()=>{ko(Error('fabrication sans fin'))},9000);c.oncomplete=e=>ok(e.renderedBuffer);try{const p=c.startRendering();if(p&&p.then)p.then(ok,ko)}catch(e){ko(e)}});
async function fabrique(nom,o){
 const s=SC[nom],a=AU(),sr0=a&&a.ctx?a.ctx.sampleRate:48000,p=doit(s.piste,o),t0=MS();let sr=tactile?32000:sr0,c;
 const table=()=>new Hors(2,Math.ceil(doit(s.d,o)*sr),sr),pistes={};try{c=table()}catch(e){sr=sr0;c=table()}      /* vieux Safari : 32 kHz refusé */
 if(p){const b=await Promise.race([charge(p),new Promise(r=>setTimeout(r,s.seule?6000:1800,null))]);if(b){const x=await decode(c,b);if(x)pistes[p]=x}if(s.seule&&!pistes[p])throw Error('bande son absente')}
 const t1=MS(),K=etabli(c,pistes);s.f(K,o);const t2=MS();
 const b=await rend(c).catch(e=>{if(!document.hidden)bloque++;throw e});bloque=0;let m=0;for(let k=0;k<b.numberOfChannels;k++){const x=b.getChannelData(k);for(let i=0;i<x.length;i++){const y=x[i]<0?-x[i]:x[i];if(y>m)m=y}}
 /* la fin déjà éteinte ne compte pas : la musique revient aussitôt */
 let z=b.length-1;const a0=b.getChannelData(0),a1=b.getChannelData(1),bas0=m*.0008;while(z>0&&Math.abs(a0[z])<bas0&&Math.abs(a1[z])<bas0)z--;
 stat.fabrique++;stat.ms=[t1-t0,t2-t1,MS()-t2].map(Math.round);   /* attente du fichier, préparation (fil du jeu), calcul (à côté) */
 return{b,D:Math.min(b.duration,z/sr+.05),v:m>.001?s.niv/m:0,partiel:K.manque>0||!!p&&!pistes[p]};
}
const cle=(nom,o)=>[nom,o.n||'',o.c?o.c.id:'',o.type||'',o.cue||'',o.film?1:0,o.piste||'',o.palier?1:0,o.coffre?1:0].join('|');
/* v358 : une fabrication à la fois ; celle qu'un écran attend (r.vite) passe devant, celle qui n'est plus gardée est abandonnée */
const aFaire=[];let enTrain=false;
function suite(){
 if(enTrain)return;let i=aFaire.findIndex(r=>r.vite);if(i<0)i=0;const r=aFaire.splice(i,1)[0];if(!r)return;
 if(!r.vite&&reserve.get(r.k)!==r){r.non();return suite()}
 enTrain=true;const fini=()=>{enTrain=false;suite()};r.f().then(fini,fini)}
/* la même scène n'est fabriquée qu'une fois tant qu'elle est gardée ; incomplète (un bruitage pas encore arrivé), elle ne l'est pas */
function prend(nom,o){
 const k=cle(nom,o);let r=reserve.get(k);if(r){reserve.delete(k);reserve.set(k,r);r.vu=MS();return r}
 r={long:doit(SC[nom].d,o)>5.5,k,vu:MS()};const ote=()=>{if(reserve.get(k)===r)reserve.delete(k)};
 r.p=new Promise((ok,ko)=>{r.f=()=>fabrique(nom,o).then(ok,ko);r.non=()=>ko(Error('plus utile'));aFaire.push(r)}).then(x=>{if(x.partiel)ote();return r.x=x},e=>{ote();throw e});
 reserve.set(k,r);let n=0;for(const x of [...reserve.values()].reverse())if(x.long===r.long&&++n>(r.long?LONG:COURT))reserve.delete(x.k);
 setTimeout(suite,0);
 return r}

/* ================================================================ 4. lecture ================================================================ */
const stat={fabrique:0,ms:[],parti:0,echec:0},vives=new Set();
/* faux sur iPhone : le volume d'une vidéo ne s'y règle pas, elle y reste muette et attend donc toujours sa scène */
const REGLE=(()=>{try{const v=document.createElement('video');v.volume=.4;return Math.abs(v.volume-.4)<.02}catch(e){return false}})();
const SOUS={coffre:'tresor',etoile:'envol','etoile-courte':'envol',triomphe:'envol'};
let bas=0;const musique=(n,sous)=>{bas+=n;try{if(window.FilmMoment&&FilmMoment.musique)FilmMoment.musique(n,sous);else J('musBaisse')(bas>0)}catch(e){}};
/* combien de temps (ms) l'image attend sa scène avant de s'en passer : le film rend alors sa propre voix, ou le jeu ses bruitages. 0 : mieux vaut tard que jamais */
const attendre=(nom,o)=>nom==='film'?REGLE?1100:0:nom==='coffre'&&!o.cue?REGLE?1300:2200:nom==='etoile'?o.film?4500:3200:0;
/* une scène en cours : cale(t) la garde avec le film, saute(t) la laisse finir seule à partir de t, fin(ms) l'éteint en douceur */
function scene(nom,o={}){
 const s=SC[nom];if(!s||!pretes()||coupe0())return null;
 let src=null,g=null,n0=0,p0=0,vit=1,fini=false,libre=null,de=0,vt=-1,vm=0,dep=-1e9,x=null,rate=false,baisse=false;const ne=MS(),patience=attendre(nom,o);
 const h={nom,o,sonne:()=>!!src,arrive:()=>!!x||rate||fini,
  /* la vidéo peut-elle rester muette ? oui tant que cette scène sonne ou arrive ; trop en retard, elle laisse pour de bon la place au son du film */
  tient:()=>{if(patience&&!x&&!rate&&!fini&&MS()-ne>patience){rate=true;stat.echec++}return !rate&&!coupe0()}};
 const stop=ms=>{if(!src)return;const a=src,b=g,n=AU().ctx.currentTime,d=Math.max(.02,(ms||0)/1000);src=g=null;try{b.gain.cancelScheduledValues(n);b.gain.setValueAtTime(b.gain.value,n);b.gain.linearRampToValueAtTime(0,n+d);a.stop(n+d+.02)}catch(e){}a.onended=()=>{try{b.disconnect();a.buffer=null}catch(e){}}};
 const range=()=>{if(baisse){baisse=false;musique(-1)}};
 const part=p=>{
  if(p<0)p=0;const D=x.D;if(p>=D-.08){range();return}
  const A=AU(),c=A.ctx,n=c.currentTime,a=src=c.createBufferSource(),b=g=c.createGain();a.buffer=x.b;
  if(p>.03){b.gain.setValueAtTime(.0001,n);b.gain.linearRampToValueAtTime(x.v,n+.025)}else b.gain.setValueAtTime(x.v,n);
  a.connect(b);b.connect(A.sg);a.start(n,p,D-p);n0=n;p0=p;vit=1;dep=MS();stat.parti++;
  a.onended=()=>{try{b.disconnect();a.buffer=null}catch(e){}if(src===a){src=g=null;h.fin(0)}};
  if(s.mus===0&&!baisse){baisse=true;musique(1,SOUS[nom])}h.retrait()};
 /* ambiance et musique en retrait, une seconde à la fois : elles reviennent dès que la scène s'arrête, même passée au début */
 h.retrait=()=>{try{if(src&&window.VieSon){if(s.mus===0)VieSon.efface(.2,1,1100);else if(h.reste()>.7)VieSon.efface(.3,doit(s.mus,o),1100,.03,.6)}}catch(e){}};
 /* pas prête à temps : le bruitage ordinaire du jeu, une fois, et rien de plus */
 const secours=e=>{if(rate||fini)return;rate=true;stat.echec++;if(e)console.warn('SonMoment',nom,e);if(libre!=null&&libre>=0)try{J('sfx')(o.repli||(/^(coffre|recompense)$/.test(nom)?'chest':'lvl'))}catch(x){}h.fin(0)};
 const latence=()=>{const c=AU().ctx;return Math.min(.25,c.outputLatency||c.baseLatency||0)};
 h.cale=t=>{
  if(fini||libre!=null||!x||!marche())return;const n=MS();
  if(vt<0){vt=t;vm=n;return}                                            /* v358 : on attend que l'image bouge */
  if(t<=vt+.0005&&t>vt-.05){if(src&&n-vm>380)stop(120);return}          /* le film attend le réseau : le son l'attend aussi */
  vt=t;vm=n;const p=t+latence();
  if(src){                                                                /* petit écart (image qui traîne) : le son presse ou retient le pas de 5 % au plus ; saut dans le film : il saute aussi */
   const d=h.ou()-p,e=Math.abs(d);
   if(e<.4||e<.9&&n-dep<900){const v=e<.05?1:1-Math.max(-.05,Math.min(.05,d*.4));if(Math.abs(v-vit)>.006){p0=h.ou();n0=AU().ctx.currentTime;vit=v;src.playbackRate.value=v}return}
   stop(35)}
  part(p)};
 h.saute=t=>{if(fini)return h;if(rate){if(t!=null&&/^(coffre|recompense)$/.test(nom))try{J('sfx')(o.repli||'chest')}catch(e){}h.fin(0);return h}if(t==null){libre=libre==null?-1:libre;if(!src)h.fin(0);return h}libre=MS();de=t;stop(40);if(x){if(marche())part(t)}else setTimeout(()=>{if(!x)secours()},1600);return h};
 h.fin=ms=>{if(fini)return;fini=true;vives.delete(h);stop(ms==null?260:ms);range();x=null};
 h.ou=()=>src?p0+(AU().ctx.currentTime-n0)*vit:0;h.reste=()=>src?x.D-h.ou():0;
 h.recule=k=>{if(src){const p=g.gain,n=AU().ctx.currentTime;p.setValueAtTime(p.value,n);p.linearRampToValueAtTime(x.v*k,n+.2)}};
 vives.add(h);
 const r=prend(nom,o);r.vite=1;r.p.then(y=>{if(rate||fini)return;if(!y.v)throw 0;x=y;if(libre!=null&&libre>=0&&marche())part(de)})   /* prête un peu tard (1,6 s au plus) : jouée en entier, pour ne pas perdre l'impact du début */
  .catch(secours);
 h.pret=r.p.then(()=>true,()=>false);
 return h}

/* ================================================================ 5. ce que le jeu appelle ================================================================ */
/* un moment sans film, joué tout de suite ; un seul à la fois. Rend faux si ce fichier ne peut rien : l'appelant garde alors son bruitage */
let cours=null,dessus=null,avant='',quand=-1e9,att=0,duCombat=null;      /* duCombat : la fanfare en cours appartient à cet écran de fin de combat */
function joue(nom,o={}){
 if(!SC[nom]||!pretes())return false;if(coupe0()||!marche())return true;
 const k=cle(nom,o),n=MS();if(k===avant&&n-quand<250)return true;avant=k;quand=n;if(nom==='compte')setTimeout(()=>prepare('mode'),700);          /* un niveau ouvre souvent un nouveau lieu */
 if(o.sur&&cours&&cours.sonne()){cours.recule(.35);if(dessus)dessus.fin(100);dessus=scene(nom,o);if(dessus)dessus.saute(0);return true}   /* par-dessus la fanfare de victoire, qui passe derrière */
 clearTimeout(att);const part=()=>{duCombat=null;if(cours)cours.fin(140);cours=scene(nom,o);if(cours)cours.saute(0)};
 const r=o.suite&&cours?cours.reste()-1.4:0;if(r>.05)att=setTimeout(part,r*1000);else part();       /* suite : après la fanfare en cours, pas par-dessus */
 return true}
function arrete(ms){clearTimeout(att);if(cours)cours.fin(ms);if(dessus)dessus.fin(ms);cours=dessus=null}
/* une seule de ces scènes (annonce refermée par le joueur), sans toucher à celle qu'elle recouvre */
function tais(nom,ms){for(const h of [...vives])if(h.nom===nom)h.fin(ms)}
/* fin d'un combat (endSnd) : victoire, premier boss, montée de rang d'Arène ou défaite */
function fin(G){const r=finDe(G);if(r&&cours)duCombat={G,ecran:(lit('S')||{}).screen};return r}
function finDe(G){
 if(!G||G.auto||!J)return false;
 const solo=G.mode==='solo',win=G.mode==='rank'||solo?G.winner===0:G.mode==='pvp'?!!(G.rew&&G.rew.win):true,moi=G.mode==='pvp'?G.me|0:G.mode==='duel'?G.winner|0:0;
 if(!win)return joue('defaite',{repli:'lose'});
 const c=chef(G,moi),boss=solo&&(G.units||[]).some(u=>u.team===1&&(u.giant||u.boss)),r=G.rew||{},monte=G.arRew&&G.arRew.promoted;
 return monte?joue('ligue',{repli:'win'}):boss&&r.first?joue('triomphe',{c,repli:'win'}):joue('victoire',{repli:'win'})}
/* films du lecteur commun (films_moments.js) */
const deFilm=nom=>{const c=nom.startsWith('libre-')&&lit('byId')?J('byId')(nom.slice(6)):null;return c?['libre',{c}]:PISTES.has(nom)?['film',{piste:nom,d:/arene|cinq/.test(nom)?8:10}]:null};
const film=nom=>{const x=deFilm(nom);return x?scene(x[0],x[1]):null};
/* fabriquée d'avance, pour partir avec la première image */
const essaye=new Map();
const prepare=(nom,o)=>{
 if(!SC[nom]||!pretes()||!marche())return;if(SOUS[nom]&&window.MusCine&&window.FilmMoment)MusCine.avance(SOUS[nom],FilmMoment.repos());const k=cle(nom,o=o||{});if(reserve.has(k)){reserve.get(k).vu=MS();return}
 if(MS()-(essaye.get(k)||-1e9)<9000)return;essaye.set(k,MS());if(essaye.size>40)essaye.clear();        /* bruitages encore en route : pas de nouvel essai tout de suite */
 prend(nom,o).p.catch(()=>{})};
/* le dragon qui rugit à la fin : le plus fort encore debout de l'équipe gagnante */
const chef=(G,moi)=>{let c=null,m=-1;for(const u of G.units||[])if(u.team===moi&&!u.dead&&u.tpl&&(u.max||0)>m){m=u.max||0;c=u.tpl}return c};
/* ce qui va sans doute sonner bientôt est fabriqué juste avant : la fin d'un combat presque joué, le niveau de compte tout proche, la récompense de l'écran ouvert */
function prevoit(){
 const S=lit('S'),SV=lit('SV');if(!S||!SV)return;
 if(S.screen==='battle'){
  const G=lit('G');if(!G||G.over||G.auto||!G.units||G.mode==='solo'&&G.waves&&G.wave<G.waves.length-1)return;
  const vie=e=>{let a=0,b=0;for(const u of G.units)if((u.team===1)===e){a+=u.dead?0:Math.max(0,u.hp);b+=u.max}return b?a/b:1},lui=vie(true),eux=G.mode==='pvp'?1:vie(false);
  if(lui<.45&&lui<=eux){{const b=G.mode==='solo'&&G.units.some(u=>u.team===1&&(u.giant||u.boss));prepare('victoire');if(b)prepare('triomphe',{c:chef(G,0)})}const n=window.Compte&&Compte.niveau&&Compte.niveau(SV.cx||0);if(n&&!n.max&&n.dans/n.pour>.55){const p=(n.n+1)%5===0;prepare('compte',{palier:p,coffre:p})}}
  else if(eux<.35)prepare('defaite')}
 else if(S.screen==='pvp'||S.screen==='evt')prepare('recompense');
 else if(S.screen==='dragon'){const o=SV.owned&&SV.owned[S.view],c=o&&lit('byId')(S.view);if(c&&(o.l===8||o.l===9||SV.gold>=lit('lvlCost')(o.l)*5))prepare('palier',{c})}}
const prepareFilm=nom=>{const x=deFilm(nom);if(x)prepare(x[0],x[1])};
/* montée de niveau en restant appuyé : une petite note de plus en plus haute par niveau, comme une échelle */
function tic(n){if(!marche())return;const A=AU(),c=A.ctx,t=c.currentTime,f=NOTE([74,76,78,81,83,86,88,90,93,95,98][Math.min(10,n%11)]);[[1,.2],[2.76,.05]].forEach(([k,v])=>{const s=c.createOscillator(),g=c.createGain();s.frequency.value=f*k;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+.22);s.connect(g);g.connect(A.sg);s.start(t);s.stop(t+.25);s.onended=()=>g.disconnect()})}
/* son coupé dans les réglages, page quittée : tout s'arrête */
setInterval(()=>{
 if(vives.size&&coupe0())for(const h of [...vives])h.fin(80);
 if(document.hidden||!marche())return;for(const h of vives)h.retrait();
 const g=lit('G');if(duCombat&&(g&&g!==duCombat.G||(lit('S')||{}).screen!==duCombat.ecran||document.querySelector('.caaa-ov,#serment-final'))){duCombat=null;if(cours)cours.fin(700);cours=null}      /* écran de fin quitté, ou film d'après combat ouvert par-dessus : sa fanfare s'éteint */
 try{prevoit()}catch(e){}
 for(const r of [...reserve.values()])if(r.x&&MS()-r.vu>150000)reserve.delete(r.k)},500);   /* rien ne reste en mémoire plus de deux minutes et demie sans servir */

window.SonMoment={init(ev){J=ev},scene,joue,arrete,tais,fin,film,prepare,prepareFilm,charge,tic,dispo:nom=>!!SC[nom]&&pretes(),
 _:{SC,LIBRE,stat,reserve,octets,vives,voix,prend,nom:b=>{for(const r of reserve.values())if(r.x&&r.x.b===b)return r.k;for(const h of vives)if(h.sonne())return h.nom;return''}}};
})();
