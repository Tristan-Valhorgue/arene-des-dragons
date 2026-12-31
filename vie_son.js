/* Arène des Dragons — « vie » : le son (lot son, 25/12). window.VieSon
   Tout est fabriqué en code (aucun fichier neuf) ; les bruitages choisis (snd/, voir sfxF dans index.html) restent la voix principale de chaque coup :
   ce fichier les place dans l'espace, les fait varier et pose dessous un corps grave et une matière.
   1. RÉGLAGES   2. outils de calcul   3. FABRIQUE (tampons)   4. LIEUX (ambiances)   5. table de mixage   6. voix   7. combat   8. boucle
   ?vie=0 dans l'adresse : ce fichier ne fait rien (le jeu garde son montage d'avant). */
(()=>{
'use strict';
if(typeof location!=='undefined'&&/[?&]vie=0\b/.test(location.search||''))return;

/* ====================== 1. RÉGLAGES (1 = normal) ====================== */
const VOL={ambiance:1,ailes:1,pas:1,corps:1,matiere:1,foule:1,coeur:1,montee:1,echo:1,
 menus:.42,                  /* ambiance entendue « de l'intérieur » dans les écrans de menu */
 cine:.3};                   /* ambiance sous une cinématique : très en retrait de la voix et de la musique */
const MAXV=19,               /* bruits courts à la fois ; + 4 nappes d'ambiance + le grondement = 24 voix au plus */
 SR=22050;                   /* fréquence des tampons fabriqués (léger en mémoire) */

/* ====================== 2. OUTILS ====================== */
/* hasard à part : jamais celui des règles (Math.random / RND) */
const _g=new Int32Array(1);_g[0]=(Date.now()^0x5bd1e995)|1;
const al=()=>{let x=_g[0];x^=x<<13;x^=x>>>17;x^=x<<5;_g[0]=x;return(x>>>0)/4294967296},
 entre=(a,b)=>a+(b-a)*al(),br=()=>al()*2-1,borne=(v,a,b)=>v<a?a:v>b?b:v,PI2=Math.PI*2,
 tab=s=>new Float32Array(Math.round(SR*s));
/* filtre à état variable (stable quand sa fréquence glisse) ; mode 0 grave, 1 bande (crête à 1), 2 aigu */
function Filtre(mode,f,q){this.m=mode;this.k=1/q;this.a=this.b=0;this.regle(f)}
Filtre.prototype.regle=function(f){const g=Math.tan(Math.PI*borne(f,15,SR*.47)/SR);this.g=g;this.d=1/(1+g*(g+this.k))};
Filtre.prototype.pas=function(x){const g=this.g,hp=(x-(this.k+g)*this.a-this.b)*this.d,v1=g*hp,bp=v1+this.a;this.a=bp+v1;const v2=g*bp,lp=v2+this.b;this.b=lp+v2;return this.m===0?lp:this.m===1?bp*this.k:hp};
const enveloppe=(p,att,pw)=>p<att?p/att:Math.pow(1-(p-att)/(1-att),pw);
/* bruit filtré dont la fréquence glisse ; att = part de la montée, pw = raideur de la chute */
function*souffle(x,t0,dur,amp,mode,f0,f1,q,att,pw){
 const o=Math.round(t0*SR),n=Math.round(dur*SR),F=new Filtre(mode,f0,q),r=f1/f0;
 let e=0,de=0;
 for(let i=0;i<n;i++){if(!(i&15)){const p=i/n,q=Math.min(1,(i+16)/n);e=enveloppe(p,att,pw);de=(enveloppe(q,att,pw)-e)/16;if(!(i&31))F.regle(f0*Math.pow(r,p))}if(o+i>=0&&o+i<x.length)x[o+i]+=amp*e*F.pas(br());e+=de;if((i&2047)===2047)yield}yield}
/* note ronde qui glisse ; h2, h3 = harmoniques ; vb, vh = vibrato (part, vitesse) */
function*ton(x,t0,dur,amp,f0,f1,att,pw,h2=0,h3=0,vb=0,vh=6){
 const o=Math.round(t0*SR),n=Math.round(dur*SR),r=f1/f0;let ph=al()*.2,e=0,de=0,w=0;
 for(let i=0;i<n;i++){if(!(i&15)){const p=i/n;e=enveloppe(p,att,pw);de=(enveloppe(Math.min(1,(i+16)/n),att,pw)-e)/16;w=PI2/SR*f0*Math.pow(r,p)*(vb?1+vb*Math.sin(PI2*vh*i/SR):1)}ph+=w;
  if(o+i<x.length)x[o+i]+=amp*e*(Math.sin(ph)+(h2?h2*Math.sin(2*ph):0)+(h3?h3*Math.sin(3*ph):0));e+=de;if((i&2047)===2047)yield}yield}
/* choc résonant : partiels qui s'éteignent chacun à sa vitesse (métal, verre, pierre) */
function*choc(x,t0,amp,fs,ds){
 const o=Math.round(t0*SR);
 for(let j=0;j<fs.length;j++){if(fs[j]>SR*.46)continue;const w=PI2*fs[j]/SR,c=2*Math.cos(w),k=Math.exp(-1/(ds[j]*SR)),n=Math.min(x.length-o,Math.round(ds[j]*7*SR)),v=amp/(1+j*.7);let a=0,b=-Math.sin(w),e=1;
  for(let i=0;i<n;i++){const y=c*a-b;b=a;a=y;e*=k;x[o+i]+=v*e*a}yield}}
/* finition : retire le continu, adoucit les deux bouts, ramène la crête à `cr` */
function*fini(x,cr=.9,fin=.02){
 let a=0,b=0,m=0;const n=x.length,i1=Math.min(n>>2,48),i2=Math.min(n>>1,Math.round(fin*SR));
 for(let i=0;i<n;i++){const y=x[i]-a+.9965*b;a=x[i];b=y;x[i]=y;if((i&8191)===8191)yield}
 for(let i=0;i<i1;i++)x[i]*=i/i1;for(let i=0;i<i2;i++)x[n-1-i]*=i/i2;
 for(let i=0;i<n;i++){const v=Math.abs(x[i]);if(v>m)m=v;if((i&16383)===16383)yield}
 if(m>0){m=cr/m;for(let i=0;i<n;i++){x[i]*=m;if((i&16383)===16383)yield}}yield;return x}
/* boucle sans couture : la fin se fond dans le début (puissance constante), force moyenne ramenée à `rm` */
function*boucle(x,f,rm=.15){
 const c=Math.round(f*SR),n=x.length-c,y=x.slice(0,n);let s=0,mo=0;
 for(let i=0;i<c;i++){const p=i/c*Math.PI/2;y[i]=x[i]*Math.sin(p)+x[n+i]*Math.cos(p)}
 yield;for(let i=0;i<n;i++){mo+=y[i];if((i&32767)===32767)yield}mo/=n;for(let i=0;i<n;i++){y[i]-=mo;s+=y[i]*y[i];if((i&32767)===32767)yield}
 s=rm/Math.sqrt(s/n||1);for(let i=0;i<n;i++){y[i]=borne(y[i]*s,-.98,.98);if((i&32767)===32767)yield}return y}

/* ====================== 3. FABRIQUE : un nom = un petit calcul coupé en tranches, fait une seule fois ====================== */
const FAB={
 /* --- nappes (boucles) --- */
 *brun(){const r=[];for(let c=0;c<2;c++){const x=tab(6.6);let v=0;for(let i=0;i<x.length;i++){v=(v+br()*.05)*.9965;x[i]=v;if((i&2047)===2047)yield}r.push(yield*boucle(x,.5))}return r},
 *rose(){const r=[];for(let c=0;c<2;c++){const x=tab(7.8);let a=0,b=0,d=0,e=0;for(let i=0;i<x.length;i++){const w=br();a=.997*a+w*.099;b=.963*b+w*.2965;d=.57*d+w*1.0527;e=a+b+d+w*.1848;x[i]=e*.1;if((i&2047)===2047)yield}r.push(yield*boucle(x,.5))}return r},
 /* foule au loin : trois voyelles de bruit, chacune avec ses syllabes */
 *rumeur(){const r=[];for(let c=0;c<2;c++){const x=tab(6.9);
  for(const [f,q,a]of[[430,2.6,1],[820,3,.8],[1500,3.2,.38],[2500,3,.13]]){const F=new Filtre(1,f,q);let e=.5,ce=.5,k=0;
   for(let i=0;i<x.length;i++){if(--k<0){k=Math.round(SR*entre(.09,.26));ce=.25+al()*al()*1.5}e+=(ce-e)*.0009;x[i]+=a*e*F.pas(br());if((i&2047)===2047)yield}}
  r.push(yield*boucle(x,.6))}return r},
 /* feu : souffle grave + crépitements de forces très inégales */
 *feu(){const x=tab(5.9);yield*souffle(x,0,5.9,.16,0,240,240,.7,.0001,.0001);
  for(let n=0;n<84;n++){const a=Math.pow(al(),3.2)*.95+.03;yield*souffle(x,entre(0,5.8),entre(.004,.016),a,1,entre(1200,5600),entre(900,3000),1.6,.08,2)}return[yield*boucle(x,.35,.1)]},
 *grillons(){const r=[];for(let c=0;c<2;c++){const x=tab(4.7);
  for(let g=0;g<3;g++){const f=4100+g*330+c*140,dec=al();for(let t=dec;t<4.5;t+=entre(.42,.8))for(let k=0;k<3;k++)yield*ton(x,t+k*.036,.03,.3/(1+g),f,f*.99,.3,1)}r.push(yield*boucle(x,.15,.06))}return r},
 /* --- dragons --- */
 *aile1(){return yield*aile(.44,1)},*aile2(){return yield*aile(.5,.88)},*aile3(){return yield*aile(.4,1.12)},
 *pas1(){return yield*pas(1)},*pas2(){return yield*pas(.9)},*pas3(){return yield*pas(1.13)},
 *gravier1(){return yield*gravier(11)},*gravier2(){return yield*gravier(15)},
 /* --- dessous des coups --- */
 *corps1(){return yield*corps(118,43)},*corps2(){return yield*corps(104,40)},
 *m_feu(){const x=tab(.55);yield*souffle(x,0,.5,.5,1,700,2600,.8,.1,2);for(let n=0;n<22;n++)yield*souffle(x,Math.pow(al(),1.5)*.45,entre(.004,.014),entre(.2,1),1,entre(1500,6000),1500,1.4,.1,2);return[yield*fini(x)]},
 *m_eau(){const x=tab(.6);yield*souffle(x,0,.34,.8,1,2600,700,.7,.04,2.2);for(let n=0;n<7;n++){const f=entre(620,1500);yield*ton(x,.05+al()*.36,entre(.03,.08),entre(.12,.4),f,f*entre(1.3,1.9),.05,2)}return[yield*fini(x)]},
 *m_nature(){const x=tab(.42);for(let n=0;n<5;n++)yield*choc(x,Math.pow(al(),1.4)*.22,entre(.35,1),[entre(520,1100),entre(1500,2600)],[.012,.006]);yield*souffle(x,.02,.32,.34,2,2600,4200,.7,.2,1.8);return[yield*fini(x)]},
 *m_lumiere(){const x=tab(.95);for(let n=0;n<6;n++){const f=entre(2300,5200);yield*choc(x,al()*.16,entre(.25,.7),[f,f*1.51,f*1.93],[.1,.06,.03])}return[yield*fini(x)]},
 *m_ombre(){const x=tab(.62);yield*souffle(x,0,.6,.9,0,130,760,1.6,.82,1.2);yield*ton(x,0,.6,.45,46,72,.8,1.4,.5,.2);return[yield*fini(x)]},
 *coeur(){const x=tab(.62);yield*ton(x,0,.2,1,84,47,.06,2.4,.55,.28);yield*ton(x,.24,.22,.72,72,42,.06,2.4,.5,.25);for(let i=0;i<x.length;i++)x[i]=Math.tanh(1.5*x[i]);return[yield*fini(x)]},
 /* --- foule du Colisée --- */
 *acclame(){return yield*voixFoule(2.7,DOUX?10:18,1.12,.92,[780,1260],.0,1)},
 *oh(){return yield*voixFoule(1.5,DOUX?8:13,1.02,.72,[470,860],.0,0)},
 /* --- bruits rares des lieux --- */
 *oiseau1(){return yield*oiseau(4,3100)},*oiseau2(){return yield*oiseau(6,4100)},*oiseau3(){return yield*oiseau(3,2500)},
 *hibou(){const x=tab(2.1);for(const [t,d,a]of[[0,.24,.7],[.42,.14,.5],[.66,.62,1]]){yield*ton(x,t,d,a,392,352,.25,1.1,.1,.03);yield*souffle(x,t,d,.1,1,390,360,4,.3,1)}return[yield*fini(x)]},
 *goutte1(){return yield*goutte(760)},*goutte2(){return yield*goutte(1040)},
 *craque1(){return yield*craque(5200,.17)},*craque2(){return yield*craque(3900,.26)},
 *bulle1(){return yield*bulle(66,150)},*bulle2(){return yield*bulle(50,112)},
 *goeland(){const x=tab(1.9),F=new Filtre(1,1900,1.1);let t=0;for(let n=0;n<4&&t<1.5;n++){const d=entre(.2,.4),f=entre(880,1050);yield*ton(x,t,d*.45,.8,f,f*1.5,.15,.2,.5,.35);yield*ton(x,t+d*.4,d*.7,.8,f*1.5,f*.95,.1,1.2,.5,.35);t+=d+entre(.05,.16)}for(let i=0;i<x.length;i++)x[i]=F.pas(x[i]);return[yield*fini(x)]},
 *corbeau(){const x=tab(.95);for(const t of[0,.42]){const o=Math.round(t*SR),n=Math.round(.3*SR),F=new Filtre(1,1150,1.5);let ph=0;for(let i=0;i<n;i++){const p=i/n;ph+=(510-150*p)/SR;const s=(ph%1)*2-1,m=.55+.45*Math.sin(PI2*88*i/SR);x[o+i]+=F.pas(s*m+br()*.25)*Math.sin(Math.PI*Math.pow(p,.55))}yield}return[yield*fini(x)]},
 *marteau(){const x=tab(1.5);for(const [t,a]of[[0,1],[.46,.72]]){yield*choc(x,t,a,[1190,2740,4180,5900],[.16,.1,.06,.03]);yield*souffle(x,t,.03,.5,1,900,500,1,.05,2)}return[yield*fini(x)]},
 *cloche(){const x=tab(4.6);yield*choc(x,.005,1,[98,196,233,294,392,537,737],[.6,.62,.5,.42,.36,.2,.12]);return[yield*fini(x,.9,.3)]},
 *chaine(){const x=tab(1.2);for(let n=0;n<17;n++){const f=entre(1900,3300);yield*choc(x,Math.pow(al(),.8)*.95,entre(.15,1),[f,f*1.62,f*2.4],[.018,.011,.006])}return[yield*fini(x)]},
 *tonnerre1(){return yield*tonnerre(4.6,.5)},*tonnerre2(){return yield*tonnerre(5.4,.12)},
 *pierre(){const x=tab(1.05);let t=.01,d=.17;for(let n=0;n<8&&t<.95;n++){yield*choc(x,t,entre(.35,1)/(1+n*.35),[entre(420,900),entre(1200,2300)],[.018,.009]);t+=d*entre(.7,1.2);d*=.78}return[yield*fini(x)]},
 *bois(){const x=tab(1.6),A=new Filtre(1,430,9),B=new Filtre(1,940,8);let ph=0;for(let i=0;i<x.length;i++){const p=i/x.length;ph+=(17+30*Math.sin(Math.PI*p)*(.8+.2*Math.sin(i*.0013)))/SR;let e=0;if(ph>=1){ph-=1;e=entre(.5,1)}x[i]=(A.pas(e*18)+B.pas(e*11))*Math.sin(Math.PI*p);if((i&2047)===2047)yield}return[yield*fini(x)]},
 *carillon(){const x=tab(3.2);const N=[1760,1980,2350,2640,3140];let t=0;for(let n=0;n<5;n++){const f=N[al()*5|0];yield*choc(x,t,entre(.35,1),[f,f*2.76],[.34,.09]);t+=entre(.14,.46)}return[yield*fini(x,.9,.2)]},
 *tambour(){const x=tab(1.1);yield*ton(x,0,.7,1,86,52,.015,3,.4,.15);yield*souffle(x,0,.09,.4,0,900,260,.8,.03,2);return[yield*fini(x)]},
 *respire(){const x=tab(3.6);yield*souffle(x,0,1.5,.55,1,210,520,1.1,.6,1.4);yield*souffle(x,1.6,1.9,1,1,480,150,1.1,.2,1.6);yield*ton(x,1.6,1.7,.2,58,43,.25,1.5,.6,.4);return[yield*fini(x)]}
};
let DOUX=0;/* 1 = appareil modeste : tampons plus simples */
function*aile(d,h){const x=tab(d+.06);
 /* l'air pris puis chassé vers le bas, et la toile qui claque aux deux tiers */
 yield*souffle(x,0,d,1,0,170*h,150*h,.8,.36,1.7);yield*souffle(x,d*.1,d*.7,.55,1,300*h,900*h,.8,.55,1.6);
 yield*ton(x,d*.3,d*.45,.42,84*h,47*h,.2,1.8,.4);yield*souffle(x,d*.46,.075,.5,1,420*h,260*h,1.3,.12,2);return[yield*fini(x)]}
function*pas(h){const x=tab(.34);yield*ton(x,0,.2,1,104*h,46*h,.03,2.6,.5,.2);yield*souffle(x,0,.12,.6,0,1000*h,220,.8,.04,2.2);yield*souffle(x,.05*h,.06,.25,1,700*h,380,1,.1,2);return[yield*fini(x)]}
function*gravier(n){const x=tab(.26);for(let i=0;i<n;i++)yield*souffle(x,Math.pow(al(),1.3)*.18,entre(.005,.02),entre(.15,1),1,entre(1300,4600),entre(900,2500),1.2,.1,2);return[yield*fini(x)]}
function*corps(a,b){const x=tab(.6);yield*ton(x,0,.5,1,a,b,.012,3,.35,.12);yield*souffle(x,0,.16,.5,0,640,130,.9,.03,2.4);for(let i=0;i<x.length;i++)x[i]=Math.tanh(1.9*x[i]);return[yield*fini(x)]}
function*oiseau(n,f){const x=tab(1.3);let t=0;for(let i=0;i<n&&t<1.1;i++){const d=entre(.05,.14),a=f*entre(.8,1.2);yield*ton(x,t,d,entre(.4,1),a,a*entre(.72,1.35),.35,1.2,.08,0,.02,28);t+=d+entre(.02,.11)}return[yield*fini(x)]}
function*goutte(f){const x=tab(.62);yield*souffle(x,0,.006,.35,2,3000,3000,.8,.1,1);yield*ton(x,.004,.12,1,f,f*2.1,.03,3.2,.08);yield*ton(x,.17,.08,.28,f*1.5,f*2.7,.05,3);return[yield*fini(x)]}
function*craque(f,d){const x=tab(1.9);yield*souffle(x,0,.02,1,2,2500,1500,.8,.03,2);yield*ton(x,.004,d,.7,f,230,.01,1.2,.2);yield*ton(x,.004+d*.5,d*1.6,.3,f*.6,170,.02,1.8,.2);
 yield*ton(x,.1,1.5,.3,118,76,.15,1.8,.6,.5,.05,23);for(let i=0;i<7;i++)yield*souffle(x,.12+Math.pow(al(),1.4)*1.2,.008,entre(.08,.4),1,entre(1500,4200),1400,1.2,.1,2);return[yield*fini(x)]}
function*bulle(a,b){const x=tab(.75);yield*ton(x,0,.3,.9,a,b,.4,.7,.4,.1);yield*souffle(x,.27,.09,.85,0,900,300,.9,.05,2);yield*souffle(x,.3,.34,.3,1,420,190,.9,.1,2);return[yield*fini(x)]}
function*tonnerre(d,cl){const x=tab(d),n=x.length;if(cl)yield*souffle(x,0,.35,cl*.5,1,2600,500,.6,.02,2.6);
 const F=new Filtre(0,300,.7),P=[];for(let i=0;i<6;i++)P.push([Math.pow(al(),1.4)*d*.55,entre(.25,.9),entre(.4,1)]);P[0][0]=0;P[0][2]=1;
 for(let i=0;i<n;i++){const t=i/SR;if(!(i&63))F.regle(90+420*Math.exp(-t*1.2));let e=.12*Math.min(1,t*4);for(let j=0;j<6;j++){const u=t-P[j][0];if(u>0)e+=P[j][2]*(u<.03?u/.03:Math.exp(-(u-.03)/P[j][1]))}x[i]+=F.pas(br())*e*Math.min(1,(d-t)*1.4);if((i&2047)===2047)yield}
 return[yield*fini(x,.9,.4)]}
/* foule : n gosiers (dents de scie filtrées en voyelle), chacun entre à son moment ; clq = claquements de mains */
function*voixFoule(d,n,haut,bas,fo,_z,clq){
 const L=tab(d),R=tab(d),len=L.length;
 for(let v=0;v<n;v++){const f=entre(130,330)*(al()<.3?1.5:1),t0=Math.pow(al(),1.6)*.4,dv=(d-t0)*entre(.55,.98),o=Math.round(t0*SR),m=Math.min(len-o,Math.round(dv*SR)),a=entre(.4,1),pg=Math.sqrt(al()),pd=Math.sqrt(1-pg*pg),vb=entre(4,7),va=entre(.004,.02);let ph=al(),e=0,w=0;
  for(let i=0;i<m;i++){if(!(i&7)){const p=i/m;e=enveloppe(p,.14,1.5)*a;w=f*(p<.25?bas+(haut-bas)*p*4:haut+(bas-haut)*(p-.25)/.75)*(1+va*Math.sin(PI2*vb*i/SR))/SR}ph+=w;if(ph>=1)ph-=1;const s=(ph*2-1+br()*.35)*e;L[o+i]+=s*pg;R[o+i]+=s*pd;if((i&2047)===2047)yield}}
 for(const x of[L,R]){const A=new Filtre(1,fo[0],3),B=new Filtre(1,fo[1],3.6),C=new Filtre(1,2700,2);for(let i=0;i<len;i++){const s=x[i];x[i]=A.pas(s)+.75*B.pas(s)+.22*C.pas(s);if((i&2047)===2047)yield}
  if(clq)for(let i=0;i<(DOUX?40:90);i++)yield*souffle(x,.25+al()*(d-.6),.012,entre(.15,.7),1,entre(1000,2100),1000,1.2,.06,2)}
 /* même remise à niveau pour les deux côtés */
 yield*fini(L,1,.15);yield*fini(R,1,.15);for(let i=0;i<len;i++){L[i]*=.9;R[i]*=.9}return[L,R]}

/* ====================== 4. LIEUX ======================
   nappes : [tampon, filtre ('' aucun, l grave, b bande, h aigu), [Hz calme, Hz rafale], Q, [force calme, force rafale], façon, [durée mini, maxi en s]]
            façon : r = rafales au hasard, v = vagues (monte puis se retire), f = presque fixe
   rares  : [tampons, [attente mini, maxi en s], force, [hauteur mini, maxi], part d'écho, coupe-aigu (Hz, 0 = aucun)]
   echo   : nom dans ECHO.   sol : [force du pas, force du gravier].   k = niveau du lieu */
const LIEUX={
 village:{k:1.3,echo:'dehors',sol:[1,.5],nappes:[['rose','b',[260,620],.6,[.07,.2],'r',[2,6]],['feu','',[0,0],1,[.045,.08],'f',[2,5]],['rumeur','l',[620,900],.7,[.03,.075],'r',[3,8]]],
  rares:[[['oiseau1','oiseau2','oiseau3'],[4,13],.05,[.85,1.15],.35,0],[['marteau'],[9,24],.028,[.9,1.06],.5,2600],[['cloche'],[45,100],.05,[.97,1.03],.6,1800]]},
 volcan:{k:0.47,echo:'roche',sol:[1,.8],nappes:[['brun','l',[95,190],.9,[.32,.6],'r',[2.5,6]],['rose','b',[380,820],.7,[.1,.28],'r',[2,5]],['feu','',[0,0],1,[.16,.28],'f',[1.5,4]]],
  rares:[[['bulle1','bulle2'],[1.2,4.5],.13,[.7,1.25],.35,0],[['pierre'],[9,22],.06,[.7,1],.5,3000],[['tonnerre2'],[22,48],.12,[.62,.8],.3,300]]},
 glacier:{k:1.5,echo:'glace',sol:[.6,1.25],nappes:[['rose','b',[420,1250],1.3,[.08,.3],'r',[1.6,5]],['rose','h',[3200,4600],.6,[.012,.045],'r',[1.5,4]],['brun','l',[110,150],.7,[.06,.12],'f',[4,8]]],
  rares:[[['craque1','craque2'],[7,20],.1,[.72,1.2],.9,0],[['goutte1','goutte2'],[5,14],.03,[1.1,1.5],.9,0]]},
 foret:{k:1.67,echo:'dehors',sol:[.85,.85],nappes:[['rose','b',[900,2100],.5,[.05,.17],'r',[2,7]],['brun','l',[160,260],.7,[.05,.1],'f',[4,8]]],
  rares:[[['oiseau1','oiseau2','oiseau3'],[2.5,9],.085,[.8,1.2],.45,0],[['bois'],[16,38],.03,[.8,1.1],.5,1600],[['corbeau'],[25,60],.03,[.9,1.05],.6,2200]]},
 cieux:{k:1.85,echo:'dehors',sol:[.8,.3],nappes:[['rose','b',[520,1500],.8,[.07,.26],'r',[1.8,5.5]],['rose','h',[2800,3600],.6,[.008,.03],'r',[2,6]]],
  rares:[[['carillon'],[10,26],.026,[.9,1.1],.8,0],[['aile1','aile2'],[14,34],.05,[.7,.9],.4,1500]]},
 nuit:{k:2.4,echo:'pierre',sol:[1,.6],nappes:[['rose','b',[190,430],.9,[.07,.2],'r',[2.5,7]],['grillons','',[0,0],1,[.035,.07],'r',[3,8]]],
  rares:[[['hibou'],[11,30],.06,[.92,1.06],.7,0],[['pierre'],[18,45],.04,[.8,1.1],.7,2600],[['corbeau'],[30,70],.03,[.85,1],.7,1800]]},
 plage:{k:1.22,echo:'dehors',sol:[.7,.7],nappes:[['rose','b',[380,1300],.5,[.05,.34],'v',[4.2,7.5]],['rose','l',[260,480],.6,[.06,.2],'v',[5.5,9.5]],['rose','b',[500,900],.8,[.03,.08],'r',[2,6]]],
  rares:[[['goeland'],[9,26],.05,[.85,1.1],.4,3600]]},
 orage:{k:1.08,echo:'dehors',sol:[.8,.8],nappes:[['rose','b',[420,1500],.5,[.08,.36],'v',[3,5.5]],['rose','b',[300,900],.9,[.07,.26],'r',[1.2,3.5]],['rose','h',[2300,2900],.6,[.05,.09],'f',[2,5]],['brun','l',[90,140],.8,[.12,.26],'r',[3,6]]],
  rares:[[['tonnerre1','tonnerre2'],[13,32],.22,[.75,1.1],.4,900]]},
 mer:{k:1.28,echo:'dehors',sol:[.8,.2],nappes:[['rose','b',[340,1000],.5,[.07,.28],'v',[3.4,6]],['rose','b',[450,1000],.9,[.05,.15],'r',[2,5]],['brun','l',[100,150],.7,[.07,.13],'f',[4,8]]],
  rares:[[['bois'],[4,12],.05,[.75,1.05],.3,2200],[['goeland'],[14,36],.035,[.85,1.05],.5,3200],[['aile1','aile3'],[9,22],.05,[.55,.7],.2,1200]]},
 caverne:{k:1.13,echo:'caverne',sol:[1.1,1],nappes:[['brun','l',[90,130],.8,[.1,.17],'f',[4,9]],['rose','b',[360,700],1.2,[.12,.38],'r',[3,8]],['rose','h',[2300,3200],.6,[.005,.018],'r',[3,8]]],
  rares:[[['goutte1','goutte2'],[1.4,6],.075,[.75,1.35],1,0],[['pierre'],[14,34],.06,[.7,1.1],1,0]]},
 donjon:{k:0.94,echo:'donjon',sol:[1.05,.4],nappes:[['brun','l',[70,105],.9,[.12,.2],'f',[4,9]],['rose','b',[340,700],3,[.12,.4],'r',[2.5,7]],['feu','',[0,0],1,[.04,.07],'f',[2,5]]],
  rares:[[['chaine'],[11,28],.04,[.75,1],1,3200],[['goutte1','goutte2'],[5,15],.035,[.6,.9],1,0],[['pierre'],[22,50],.045,[.6,.85],1,1800]]},
 colisee:{k:0.77,echo:'arene',sol:[1,.8],nappes:[['rumeur','',[0,0],1,[.16,.34],'r',[2,5]],['rose','b',[380,760],.6,[.03,.08],'r',[2.5,6]]],
  rares:[[['oh'],[14,34],.045,[.9,1.1],.5,1800],[['tambour'],[18,42],.07,[.9,1.05],.6,700]]},
 antre:{k:0.75,echo:'caverne',sol:[1.15,1],nappes:[['brun','l',[60,110],1,[.17,.32],'r',[3,8]],['rose','b',[360,760],1.1,[.2,.56],'r',[3,7]]],
  rares:[[['respire'],[6,15],.13,[.62,.82],.7,1100],[['pierre'],[12,30],.05,[.6,.9],1,1800]]},
 guerre:{k:1.08,echo:'dehors',sol:[1,1],nappes:[['rose','b',[240,680],.7,[.09,.26],'r',[2,5.5]],['feu','',[0,0],1,[.1,.17],'f',[2,5]],['brun','l',[80,130],.8,[.1,.2],'r',[3,7]]],
  rares:[[['corbeau'],[9,24],.045,[.85,1.05],.5,2600],[['tambour'],[7,17],.09,[.78,.9],.6,320],[['tonnerre2'],[26,55],.08,[.7,.9],.4,260]]},
 bastion:{k:1.35,echo:'pierre',sol:[1,.4],nappes:[['rose','b',[220,460],.8,[.05,.14],'r',[3,7]],['feu','',[0,0],1,[.07,.12],'f',[2,5]],['rumeur','l',[500,700],.7,[.02,.05],'r',[4,9]]],
  rares:[[['marteau'],[12,30],.022,[.85,1],.8,2000],[['chaine'],[24,60],.02,[.85,1.05],.7,2600]]},
 vol:{k:1.0,echo:'',sol:[1,.4],nappes:[['rose','b',[420,1150],.6,[.14,.4],'r',[1.2,3.6]],['rose','h',[2200,3200],.6,[.012,.05],'r',[1.2,3.5]]],
  rares:[[['aile1','aile2','aile3'],[2.2,4.6],.1,[.78,.95],0,0],[['goeland'],[20,45],.03,[.85,1.05],.4,3000]]}
};
/* échos : [durée s, douceur 0-1 (haut = plus sourd), avant-écho ms, premières parois en ms, retour] */
const ECHO={dehors:[.55,.62,18,[55,96],.1],roche:[1,.6,14,[31,58,83],.17],glace:[1.35,.22,20,[27,61,94],.24],pierre:[1.1,.5,16,[24,49,77],.2],
 caverne:[2.3,.58,26,[43,79,131,190],.34],donjon:[1.8,.52,20,[29,53,88,124],.3],arene:[1.25,.48,34,[68,112,151],.2]};
/* lieu d'après l'écran et le décor en place ; '' = silence. DED : 1 écran de menu (son feutré), 2 cinématique (retrait, aucun bruit rare), 3 ouverture muette */
let DED=0,humeur='';
const CINE={void:'antre',dawn:'cieux',fire:'volcan',ice:'glacier',nature:'foret',light:'cieux',shadow:'nuit',abyss:'donjon'},cine=h=>{humeur=h||''};
const PREF={volcan:'volcan',glacier:'glacier',foret:'foret',cieux:'cieux',nuit:'nuit',plage:'plage',caverne:'caverne','caverne-vue':'caverne',donjon:'donjon','donjon-vue':'donjon',colisee:'colisee',cote:'plage'};
const CARTE=['volcan','glacier','foret','cieux','nuit'];
function decor(n){n=String(n||'');const p=n.split('#')[0].split('@')[0];if(PREF[p])return PREF[p];if(/tita|antre/.test(p))return'antre';if(/guer|champ|sieg|batail/.test(p))return'guerre';return''}
const enVolcan=()=>!!(window.VolcanCine&&VolcanCine.isPlaying&&VolcanCine.isPlaying()),
 ouverture=()=>!!document.getElementById('abyss-opening'),
 enCine=()=>!!((window.CineAAA&&CineAAA.isActive&&CineAAA.isActive())||enVolcan()||ouverture());
function lieu(){
 DED=0;const S=J.S,G=J.G,env=J.T3&&J.T3.envName;if(ouverture()){DED=3;return'antre'}
 if(window.FilmHistoire&&FilmHistoire.actif())return'';/* le film a déjà ses musiques et ses bruitages */
 if(window.CineAAA&&CineAAA.isActive&&CineAAA.isActive()){DED=2;return CINE[humeur]||'nuit'}
 if(enVolcan())return'';/* elle a sa propre ambiance */
 if(window.Histoire&&Histoire.actif&&Histoire.actif())return decor(env)||'nuit';
 const s=S.screen;if(window.Guerre&&Guerre.actif&&Guerre.actif())return'guerre';
 if(s==='battle'&&G){const k=G.kind;if(k==='raid'||k==='gcamp')return'guerre';if(k==='tit')return'antre';if(k==='dj')return'donjon';
  if(k==='cav'&&G.cavC===2)return G.envv===5||(G.xd&&G.xd.orage)?'orage':'plage';return decor(env||G.env)||'nuit'}
 if(s==='home')return'village';if(s==='guilde')return window.Guerre&&Guerre.actif&&Guerre.actif()?'guerre':'bastion';if(s==='exp')return'mer';
 if(s==='camp'||s==='cav'){const a=document.getElementById('archipel');if(a)return a.classList.contains('flying')?'vol':'mer'}
 if(s==='camp'){const M=J.MAP,W=J.WORLDS;return(W&&M&&W[M.w]&&decor(W[M.w][0]))||CARTE[(M?M.w|0:0)%5]}
 if(s==='tit')return'antre';if(s==='dj')return'donjon';if(s==='cav'){const h=window.Caverne&&Caverne.__e?+Caverne.__e.ch:1;return h===2?'plage':h===3?'volcan':'caverne'}
 if(s==='dragon'||s==='open')return decor(env)||'village';
 DED=1;return s==='pvp'||s==='draft'||s==='rank'?'colisee':'village'}

/* ====================== 5. TABLE DE MIXAGE ======================
   musique → mu → (coupe-aigu) → mélange du jeu ; ambiance → effacement → lieu feutré ┐
   coups, ailes, pas, foule (act) ────────────────────────────────────────────────────┼→ limiteur unique → plafond doux → haut-parleur
   mélange du jeu (AU.cp), sons fabriqués, cinématiques, Donjon ──────────────────────┘ */
const TABLES=new WeakMap();let E=null,J=null,mort=0,ERR=0;
const J0={SV:{snd:2},S:{screen:'home'},G:null,T3:null,MAP:null,WORLDS:null,QL:2,speed:1,COARSE:false,V:null};
const rate=e=>{if(ERR++<3)console.warn('VieSon',e);if(ERR>25&&!mort)meurt()};
/* trop d'erreurs : ce fichier se retire, le jeu garde ses bruitages et sa musique au niveau d'avant */
function meurt(){mort=1;try{if(!E)return;const t=E.c.currentTime,p=(a,v)=>{if(a){a.cancelScheduledValues(t);a.setTargetAtTime(v,t,.3)}};
 p(E.amb.gain,0);p(E.t.entree.gain,1);p(E.t.mus.gain,1);p(E.sg.gain,E.sgB);if(E.t.mu){p(E.t.mu.gain,1);p(E.t.muF.frequency,20000)}if(E.grp)arrete(E.grp,t);E.grp=null;if(DR.s){DR.s.stop(t+.1);DR.s=null}}catch(e){}}
function table(c){
 let t=TABLES.get(c);if(t)return t;
 t={entree:c.createGain(),mus:c.createGain(),fin:null};
 const cp=c.createDynamicsCompressor(),g=c.createGain(),w=c.createWaveShaper();
 cp.threshold.value=-4;cp.knee.value=3;cp.ratio.value=20;cp.attack.value=.002;cp.release.value=.14;
 g.gain.value=.816;                                            /* annule le gain que le navigateur ajoute tout seul au compresseur : sous le seuil, rien ne change */
 const n=1025,k=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);k[i]=(x<0?-1:1)*(a<.8?a:.8+.17*Math.tanh((a-.8)/.17))}w.curve=k;
 t.entree.connect(cp);cp.connect(g);g.connect(w);w.connect(c.destination);t.fx=window.MixClans?.bus(c,'fx',t.entree)||t.entree;
 t.mus.connect(window.MixClans?.bus(c,'music',t.entree)||t.entree);t.fin=w;
 TABLES.set(c,t);return t}
/* sortie commune ; mus = 1 : musique (s'efface sous les coups) */
function sortie(c,mus){if(mort)return c.destination;try{const t=table(c);return mus===2?t.entree:mus?t.mus:t.fx}catch(e){rate(e);return c.destination}}
function musique(c,vers){
 try{const g=c.createGain(),f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=20000;f.Q.value=.4;g.connect(f);f.connect(vers);const t=table(c);t.mu=g;t.muF=f;return g}catch(e){rate(e);return vers}}
function branche(AU){
 if(mort)return;try{
  const c=AU.ctx,t=table(c),n=()=>c.createGain();
  E={c,t,sg:AU.sg,out:AU.out,AU,amb:n(),ambD:n(),ambF:c.createBiquadFilter(),act:n(),env:n(),envA:n(),lieu:null,grp:null,echo:'',conv:null,
   effA:{l:[]},effM:{l:[]},effN:{l:[]},effS:{l:[]},effT:{l:[]},sgB:AU.sg.gain.value,muB:1,niv:-1,sil:0,oreil:null,pause:0,pan:!!c.createStereoPanner};
  E.amb.gain.value=0;E.ambF.type='lowpass';E.ambF.frequency.value=18000;E.ambF.Q.value=.4;
  E.amb.connect(E.ambF);E.ambF.connect(E.ambD);E.ambD.connect(t.fx);E.act.connect(t.fx);
  E.envA.gain.value=.3;E.envA.connect(E.env);
 }catch(e){E=null;rate(e)}}
/* effacements : o.l = ceux en cours, du plus fort et plus court au plus faible et plus long ; à la fin de chacun on remonte au suivant, puis au niveau normal
   (un silence de 0,2 s n'annule donc pas le retrait de 1,3 s posé sous le cri, et ne l'allonge pas non plus) */
function plan(p,o,base,t,at){p.cancelScheduledValues(t);const l=o.l;p.setTargetAtTime(base*(l.length?l[0].k:1),t,at);for(let i=0;i<l.length;i++)p.setTargetAtTime(base*(i+1<l.length?l[i+1].k:1),l[i].f,l[i].re)}
function un(p,o,k,base,t,ms,at,re){
 if(!p)return;const f=t+ms/1000;let n=0;const l=o.l;
 for(const e of l)if(e.f>t&&e.k<=k&&e.f>=f)return;                              /* déjà couvert par plus fort et plus long */
 for(const e of l)if(e.f>t+.004&&!(e.k>=k&&e.f<=f))l[n++]=e;l.length=n;l.push({k,f,re});l.sort((a,b)=>a.f-b.f);plan(p,o,base,t,at)}
/* niveau normal de la musique du jeu ; la cinématique du Volcan a la sienne : celle du jeu se tait (les deux jouaient ensemble) */
const mB=()=>E.muB*(E.vc?.002:1);
/* ambiance (ka) et musique (km) en retrait pendant ms */
function efface(ka,km,ms,at=.03,re=.3){
 if(!E||mort)return;const t=E.c.currentTime;un(E.ambD.gain,E.effA,ka,1,t,ms,at,re);
 if(E.t.mu)un(E.t.mu.gain,E.effM,km,mB(),t,ms,at,re);un(E.t.mus.gain,E.effN,km,1,t,ms,at,re)}
/* le silence qui rend l'ultime énorme : tout s'éteint en 40 ms, rien de rare ne part pendant ce temps ;
   les bruits déjà partis (coup, renforcement du tour d'avant) s'effacent aussi, et reviennent d'un coup pour que le cri frappe net */
function silence(ms){
 if(!E||mort)return;ms=borne(+ms||220,40,1200);const t=E.c.currentTime;E.sil=Math.max(E.sil,t+ms/1000);efface(.04,.05,ms,.018,.22);
 un(E.sg.gain,E.effS,.06,E.sgB,t,ms-14,.012,.003);un(E.act.gain,E.effT,.06,1,t,ms-14,.012,.003)}
function* faitEcho(nom){
 const c=E.c,sr=c.sampleRate,[d0,dx,pre,par]=ECHO[nom],d=DOUX?Math.min(1.1,d0*.7):d0,nc=DOUX?1:2,n=Math.round(sr*d),b=c.createBuffer(nc,n,sr),i0=Math.round(sr*pre/1000);yield;
 for(let ch=0;ch<nc;ch++){const x=b.getChannelData(ch);let l=0;
  for(let i=i0;i<n;i++){const p=i/n,k=Math.min(.94,dx+p*.3);l=l*k+br()*(1-k);x[i]=l*Math.pow(1-p,2.8)*(1+dx*2)*Math.min(1,(i-i0)/(sr*.012));if((i&2047)===2047)yield}
  par.forEach((ms,j)=>{const o=Math.round(sr*(ms+(ch?3.7:0)+j*ch*1.3)/1000);for(let i=0;i<40&&o+i<n;i++)x[o+i]+=br()*.5/(1+j)*(1-i/40)})}
 return b}
const ECH={},CONV={};
function poseEcho(nom){
 if(E.echo===nom)return;const c=E.c,t=c.currentTime;
 if(nom&&(J.QL|0)<1)nom='';if(E.echo===nom)return;
 if(nom&&!ECH[nom]){besoin('~'+nom,1);return}
 E.echo=nom;const v=E.conv;E.conv=null;
 if(v){v.w.gain.setTargetAtTime(0,t,.15);setTimeout(()=>{try{v.n.disconnect(v.w);v.w.disconnect();if(!E.conv||E.conv.n!==v.n)E.env.disconnect(v.n)}catch(e){}},1200)}
 if(!nom)return;let q=CONV[nom];if(!q){q=CONV[nom]=c.createConvolver();q.buffer=ECH[nom]}const w=c.createGain();/* le calcul de l'écho par le navigateur se paie une fois par lieu */w.gain.value=0;w.gain.setTargetAtTime(ECHO[nom][4]*VOL.echo,t,.2);E.env.connect(q);q.connect(w);w.connect(E.AU.fxBus||E.out);E.conv={n:q,w}}

/* --- le moulin : les tampons se calculent par petites tranches (3 ms), jamais d'un coup --- */
const TAMP={},FILE=[];let MT=0;
const horloge=typeof performance!=='undefined'?performance:Date;
/* dev = 1 : passe devant (le lieu où l'on vient d'entrer s'entend tout de suite, les autres sons attendent) ; un calcul commencé garde son avance */
function besoin(n,dev){
 if(TAMP[n]!==undefined||ECH[n.slice(1)])return;const i=FILE.findIndex(f=>f.n===n);
 if(i<0)FILE[dev?'unshift':'push']({n,it:null});else if(dev&&i)FILE.unshift(FILE.splice(i,1)[0]);
 if(!MT)MT=setTimeout(moulin,30)}
function tampon(ch){
 const c=E.c;let b;try{b=c.createBuffer(ch.length,ch[0].length,SR);for(let i=0;i<ch.length;i++)b.getChannelData(i).set(ch[i]);return b}
 catch(e){const r=SR/c.sampleRate,n=Math.floor(ch[0].length/r);b=c.createBuffer(ch.length,n,c.sampleRate);/* vieux navigateur : tampon à la fréquence de l'appareil */
  for(let i=0;i<ch.length;i++){const x=ch[i],y=b.getChannelData(i);for(let j=0;j<n;j++){const p=j*r,k=p|0;y[j]=x[k]+((x[k+1]||0)-x[k])*(p-k)}}return b}}
function moulin(ms=3){
 MT=0;if(!E||mort||!FILE.length)return;if(E.pause||(typeof document!=='undefined'&&document.hidden)){MT=setTimeout(moulin,600);return}
 const f=FILE[0],t0=horloge.now();
 try{if(!f.it)f.it=f.n[0]==='~'?faitEcho(f.n.slice(1)):FAB[f.n]();
  for(;;){const r=f.it.next();if(r.done){if(f.n[0]==='~'){ECH[f.n.slice(1)]=r.value}else TAMP[f.n]=tampon(r.value);FILE.shift();break}if(horloge.now()-t0>=(typeof ms==='number'?ms:3))break}}
 catch(e){TAMP[f.n]=null;FILE.shift();rate(e)}
 if(FILE.length)MT=setTimeout(moulin,24)}

/* ====================== 6. VOIX ====================== */
const VX=[];for(let i=0;i<MAXV;i++)VX.push({fin:0,deb:0,prio:0,s:null,g:null});
/* une place parmi MAXV : libre, sinon la moins importante et la plus ancienne s'éteint en 40 ms */
function place(prio,t){
 let p=null;for(let i=0;i<MAXV;i++){const v=VX[i];if(v.fin<=t)return v;if(!p||v.prio<p.prio||(v.prio===p.prio&&v.deb<p.deb))p=v}
 if(p.prio>prio||(p.prio===prio&&prio<3))return null;
 try{p.g.gain.cancelScheduledValues(t);p.g.gain.setTargetAtTime(0,t,.01);p.s.stop(t+.06)}catch(e){}return p}
/* compte aussi les voix qui sonnent maintenant (contrôles) */
const voix=()=>{if(!E)return 0;const t=E.c.currentTime;let n=0;for(const v of VX)if(v.fin>t)n++;return n+(E.grp?E.grp.n.filter(x=>x.s).length:0)+(DR.s?1:0)};
function relie(g,pan,lp,mono,vers){/* g → [coupe-aigu] → gauche / droite → vers ; rend le dernier maillon */
 const c=E.c;let n=g;if(lp&&lp<15000){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=lp;f.Q.value=.4;n.connect(f);n=f}
 if(E.pan){const p=c.createStereoPanner(),v=borne(pan||0,-1,1);p.pan.value=v;
  if(mono){const x=(v+1)*Math.PI/4;const k=c.createGain();k.gain.value=1/Math.max(Math.cos(x),Math.sin(x));n.connect(k);n=k}/* un son au centre garde sa force, jamais plus fort que l'original */
  n.connect(p);n=p}
 n.connect(vers);return n}
/* bruit fabriqué : nom, départ, force, hauteur, place, écho (0-1), importance, coupe-aigu, destination (défaut : bus action) */
function joue(nom,t,g,r=1,pan=0,ech=0,prio=1,lp=0,vers=null){
 const b=TAMP[nom];if(b===undefined){besoin(nom);return false}if(!b||!E||g<.0008)return false;
 const c=E.c,n=c.currentTime,q=place(prio,n);if(!q)return false;if(t<n)t=n;
 const s=c.createBufferSource(),v=c.createGain();s.buffer=b;s.playbackRate.value=r;v.gain.value=g;s.connect(v);
 const d=relie(v,pan,lp,b.numberOfChannels===1,vers||E.act);
 if(ech>0&&E.conv){const e=c.createGain();e.gain.value=ech;d.connect(e);e.connect(E.envA)}
 s.start(t);q.fin=t+b.duration/r;q.deb=t;q.prio=prio;q.s=s;q.g=v;return true}

/* ====================== 7. COMBAT ====================== */
/* où se trouve un combattant à l'écran : P.x gauche / droite (-1..1), P.v force selon la distance, P.lp aigus mangés par l'air */
const P={x:0,v:1,lp:0,d:14};
function ou(m,team){
 P.x=team==null?0:team?.34:-.34;P.v=1;P.lp=0;P.d=14;const T=J.T3,o=m&&m.outer&&m.outer.position;if(!T||!T.camera||!o)return P;
 if(DED>1){P.x=borne(o.x/7,-1,1)*.5;P.v=.45;P.lp=4200;return P}/* cinématique : une autre caméra que celle du jeu */
 const c=T.camera,w=c.matrixWorldInverse.elements,p=c.projectionMatrix.elements,x=o.x,y=o.y+1.2,z=o.z,
  vx=w[0]*x+w[4]*y+w[8]*z+w[12],vz=w[2]*x+w[6]*y+w[10]*z+w[14],a=c.position,d=Math.hypot(x-a.x,y-a.y,z-a.z);
 if(!isFinite(vx)||!isFinite(vz)||!isFinite(d))return P;
 P.x=vz<-.3?borne(vx*p[0]/-vz*.85,-.56,.56):borne(vx*.12,-.5,.5);P.d=d;P.v=1.08/(1+Math.max(0,d-7)/20);P.lp=d>12?borne(16000/Math.pow(d/12,1.5),1800,16000):0;return P}
/* ce qui va sonner : rempli par lance / recoit / tombe, lu par voie() dans la même image */
const C={t:-9,x:0,v:1,lp:0,p:.2,sz:1,el:'',ult:0,n:0,tg:-9};
const taille=m=>borne((m&&m.size)||1,.45,4),MAT={feu:'m_feu',eau:'m_eau',nature:'m_nature',lumiere:'m_lumiere',ombre:'m_ombre'};
/* part de hasard de chaque famille : [hauteur, force, importance, part d'écho] ; les sons d'interface restent stables */
const FAM={hit:[.09,.16,3,.5],crit:[.07,.1,3,.7],miss:[.1,.16,3,.4],swipe:[.09,.15,3,.45],death:[.06,.08,3,.8],ult:[.05,.05,4,1],cast:[.06,.08,3,.8],heal:[.035,.08,3,.5],buff:[.035,.1,3,.4],debuff:[.035,.1,3,.4],
 ui:[.02,.08,3,0],coin:[.03,.1,3,0],win:[0,0,4,0],lose:[0,0,4,0],chest:[0,0,4,0],lvl:[0,0,4,0]};
/* appelée par smp() pour chaque bruitage en fichier : le place et le nuance ; rend l'heure de départ, ou 0 = branchement d'avant */
function voie(k,s,g,t){
 if(!E||mort)return 0;
 try{
  const i=k.indexOf('.'),f=FAM[i<0?k:k.slice(0,i)]||FAM.hit,n=E.c.currentTime,q=place(f[2],n);
  s.playbackRate.value*=1+br()*f[0];g.gain.value*=1+br()*f[1];
  const d=s.buffer?s.buffer.duration/s.playbackRate.value:1;
  if(!(n-C.t<.03&&f[3])){if(q){q.fin=t+d;q.deb=t;q.prio=f[2];q.s=s;q.g=g}return 0}
  const cri=k==='ult'||k==='death';if(cri)s.playbackRate.value*=borne(1.07-.1*(C.sz-.6),.78,1.1);/* un géant rugit plus grave */
  else if(k==='hit'||k==='crit')s.playbackRate.value*=borne(1.06-.3*C.p,.86,1.06);
  g.gain.value*=Math.max(.72,C.v)*(k==='hit'?borne(.8+.7*C.p,.8,1.1):1);
  const e=relie(g,C.x,C.lp?Math.max(5200,C.lp):0,s.buffer&&s.buffer.numberOfChannels===1,E.sg),deb=t+C.ult;
  if(E.conv){const w=E.c.createGain();w.gain.value=f[3]*g.gain.value*.9;s.connect(w);w.connect(E.env)}
  if(q){q.fin=deb+d;q.deb=deb;q.prio=f[2];q.s=s;q.g=g}
  return Math.max(deb,1e-4)
 }catch(e){rate(e);return 0}}
/* un dragon frappe : k = basic, special, special2 ou ult */
function lance(u,k){
 if(!E||mort||!pret())return;try{
  ou(u&&u.m,u&&u.team);const n=E.c.currentTime;C.t=n;C.x=P.x;C.v=P.v;C.lp=P.lp;C.p=.2;C.sz=taille(u&&u.m);C.el=(u&&u.tpl&&u.tpl.el)||'';C.ult=0;
  if(k==='ult'){C.ult=J.speed>1?.2/J.speed:.2;const rt=C.ult;silence(rt*1000+10);const t=n+rt;joue('corps2',t+.04,.5*VOL.corps*borne(.6+.25*C.sz,.6,1.2),borne(.95-.12*C.sz,.55,.9),C.x*.4,.6,3);
   efface(.3,.42,rt*1000+1300,.018,.6)}
  else if(k!=='basic')efface(.55,.72,420,.05,.4);
 }catch(e){rate(e)}}
/* un combattant reçoit quelque chose (p = l'étiquette qui s'affiche : dégâts, soin…) */
function recoit(p){
 if(!E||mort||!pret())return;try{
  const u=p.u,n=E.c.currentTime,cl=p.cls;ou(u&&u.m,u&&u.team);
  C.x=P.x;C.v=P.v;C.lp=P.lp;C.sz=taille(u&&u.m);C.ult=0;C.t=n;
  if(cl==='heal'||cl==='buff'||cl==='debuff')return;
  let d=0;const m=/(\d[\d\s\u202f\u00a0]*)/.exec(p.text||'');if(m)d=+m[1].replace(/\D/g,'')||0;
  if(!d){C.p=.1;return}
  const crit=cl==='crit',f=C.p=borne(d/Math.max(1,u.max||d*5)*(crit?1.25:1),.02,1),a=J.G&&J.G.active,el=(a&&a.tpl&&a.tpl.el)||'';
  if(n-C.tg>.03){C.tg=n;C.n=0}else C.n++;
  if(C.n>4)return;/* cinq cibles touchées ensemble : un roulement serré, pas cinq fois le même coup */
  const i=C.n,t=n+(i?.018+i*.024+al()*.012:.004),k=i?.5/Math.sqrt(i):1,gr=Math.sqrt(f);
  joue(al()<.5?'corps1':'corps2',t,VOL.corps*k*(.1+.62*gr)*P.v,borne(1.28-.62*gr,.62,1.3)*entre(.94,1.06),P.x*.7,.25,crit?3:2);
  if(MAT[el])joue(MAT[el],t+.012,VOL.matiere*k*(.05+.17*gr)*P.v,entre(.86,1.16)*borne(1.1-.2*gr,.85,1.1),P.x,.4,1,P.lp);
  if(!i&&(crit||f>.22))efface(.45,.68,170+260*gr,.012,.35);
  if(crit)foule(.35+.5*gr,0);
 }catch(e){rate(e)}}
/* un combattant tombe : le cri (fichier) et la foule ; le poids du corps au sol vient de sol() */
function tombe(u){
 if(!E||mort||!pret())return;try{
  ou(u&&u.m,u&&u.team);const n=E.c.currentTime,v=J.speed>1?J.speed:1;C.t=n;C.x=P.x;C.v=P.v;C.lp=P.lp;C.sz=taille(u&&u.m);C.ult=0;C.p=.6;
  efface(.35,.5,520,.02,.5);foule(1,1,.35/v);
 }catch(e){rate(e)}}
/* le corps touche le sol : appelé par deathAnim, dans la même image que la secousse et la poussière */
function sol(u){
 if(!E||mort||!pret())return;try{
  ou(u&&u.m,u&&u.team);const t=E.c.currentTime,z=taille(u&&u.m),g=borne(.35+.3*z,.4,.95)*P.v;
  joue('corps1',t,g*VOL.corps,borne(.92-.16*z,.5,.85),P.x*.7,.6,3);joue('gravier1',t+.03,g*.3*VOL.pas,borne(.95-.1*z,.6,.9),P.x,.6,2);joue('pas2',t+.16,g*.45*VOL.pas,borne(1-.14*z,.55,.95),P.x,.5,2);efface(.5,.7,260,.012,.4)
 }catch(e){rate(e)}}
let tF=-9;
function foule(k,joie,ret=.12){if(E.lieu!=='colisee'||DED)return;const n=E.c.currentTime;if(n-tF<(joie?.5:2.2))return;tF=n;joue(joie?'acclame':'oh',n+ret,VOL.foule*(joie?.34:.2)*k,entre(.93,1.08),entre(-.25,.25),.5,2)}
/* ailes et pas : évènements du lot mouvement */
let tA=-9,tP=-9;
function surAile(ev){
 if(!E||mort||!pret()||E.c.currentTime<E.sil)return;try{
  const n=E.c.currentTime;if(n-tA<.055)return;tA=n;const d=ev&&ev.detail||{},m=d.m,z=taille(m),f=borne(d.force==null?.6:+d.force||0,0,1.6);ou(m,null);if(!(m&&m.outer)&&isFinite(d.x))P.x=borne(+d.x/9,-1,1)*.62;
  const G=J.G,moi=G&&J.S.screen==='battle'?G.active&&G.active.m!==m?.32:1:.5;/* les autres battent plus doucement que celui qui joue ; hors combat (accueil, fiche d'un dragon qui vole en boucle) : à mi-voix */
  joue(al()<.34?'aile1':al()<.5?'aile2':'aile3',n+.06/* le plus fort du souffle tombe quand l'aile va le plus vite (mesuré) */,VOL.ailes*.21*Math.pow(f,.85)*Math.pow(z,.45)*P.v*moi*entre(.82,1.12),borne(1.18/Math.pow(z,.5),.5,1.6)*entre(.92,1.09),P.x,.3,moi<1?0:1,P.lp)
 }catch(e){rate(e)}}
function surPas(ev){
 if(!E||mort||!pret()||E.c.currentTime<E.sil)return;try{
  const n=E.c.currentTime;if(n-tP<.045)return;tP=n;const d=ev&&ev.detail||{},m=d.m,z=taille(m),f=borne(d.force==null?.6:+d.force||0,0,1.6);ou(m,null);if(!(m&&m.outer)&&isFinite(d.x))P.x=borne(+d.x/9,-1,1)*.62;
  const s=(LIEUX[E.lieu]||LIEUX.village).sol,g=VOL.pas*.26*Math.pow(f,.85)*Math.pow(z,.6)*P.v*entre(.8,1.12),r=borne(1.15/Math.pow(z,.5),.45,1.6)*entre(.92,1.08);
  joue(al()<.34?'pas1':al()<.5?'pas2':'pas3',n,g*s[0],r,P.x,.35,1,P.lp);joue(al()<.5?'gravier1':'gravier2',n+.012,g*s[1]*.32,r*entre(.9,1.15),P.x,.35,0,P.lp)
 }catch(e){rate(e)}}
let tE=-99;
function surEclair(ev){
 if(!E||mort||!pret())return;try{const d=ev&&ev.detail||{},n=E.c.currentTime,ms=isFinite(d.delai)?+d.delai:entre(700,2600),f=borne(d.force==null?.6:+d.force||0,.05,1.5);if(n-tE<3.5||enCine())return;tE=n;
  const ded=DED||/caverne|donjon|antre/.test(E.lieu||'');joue(ms<900&&!ded?'tonnerre1':'tonnerre2',n+borne(ms,0,12000)/1000,(ded?.1:.3)*VOL.ambiance*f/(1+ms/5000),entre(.78,1.1),entre(-.6,.6),.4,2,ded?260:borne(5200-ms*1.2,500,5200),E.ambD)}catch(e){rate(e)}}
/* temps forts du lot scène : {nom, x (monde), force}. « rugissement » : on répond preventDefault et on joue le cri choisi (snd/), placé et nuancé */
function fichier(k,g,r,pan,ech){const l=J.SBUF&&J.SBUF[k],b=l&&l[0];if(!b)return false;const c=E.c,n=c.currentTime,q=place(3,n);if(!q)return false;const s=c.createBufferSource(),v=c.createGain();s.buffer=b;s.playbackRate.value=r;v.gain.value=g;s.connect(v);relie(v,pan,0,b.numberOfChannels===1,E.sg);
 if(ech&&E.conv){const e=c.createGain();e.gain.value=ech*g;s.connect(e);e.connect(E.env)}s.start(n);q.fin=n+b.duration/r;q.deb=n;q.prio=3;q.s=s;q.g=v;return true}
function surTemps(ev){
 if(!E||mort||!pret())return;try{const d=ev&&ev.detail||{},n=d.nom,f=borne(d.force==null?.6:+d.force||0,0,1.5),x=isFinite(d.x)?borne(d.x/9,-1,1)*.55:0,t=E.c.currentTime;
  if(n==='rugissement'){if(fichier('ult',.5*f,entre(1.12,1.2)-.28*f,x,.8)){if(ev.preventDefault)ev.preventDefault();efface(.4,.6,700,.05,.5)}}
  else if(n==='atterrissage'){joue('corps1',t,.4*f*VOL.pas,entre(.8,.95),x*.7,.5,2);joue('gravier2',t+.02,.13*f*VOL.pas,entre(.7,.85),x,.5,1);joue('aile2',t,.12*f*VOL.ailes,.75,x,.3,1)}
  else if(n==='dernier-coup'){efface(.06,.12,420,.02,.9);joue('corps2',t+.03,.6*VOL.corps,.55,x*.4,1,3);foule(1.25,1,.55)}
  else if(n==='passage')joue('aile3',t,.05,.62,0,.2,0,1400)}catch(e){rate(e)}}

/* ====================== 8. BOUCLE (toutes les 120 ms, rien par image) ====================== */
const pret=()=>{const s=J&&J.SV;return !!(E&&!E.pause&&s&&s.snd&&E.c.state==='running')};
function arrete(g,t){for(const x of g.n)if(x.s){try{x.g.gain.cancelScheduledValues(t);x.g.gain.setTargetAtTime(0,t,.45);x.s.stop(t+2.6)}catch(e){}x.s=null}}
function poseLieu(nom,t){
 if(E.grp)arrete(E.grp,t);E.grp=null;E.lieu=nom;poseEcho(nom?LIEUX[nom].echo:'');if(!nom)return;
 const L=LIEUX[nom],N=(J.QL|0)<1?L.nappes.slice(0,2):L.nappes;
 E.grp={L,n:N.map(d=>({d,s:null,g:null,f:null,pr:0,haut:0})),r:L.rares.map(d=>t+entre(d[1][0]*.35,d[1][1]*.8))};
 for(let i=N.length;i--;)besoin(N[i][0],1);for(const d of L.rares)for(const b of d[0])besoin(b)}
function anime(G,t){
 for(const x of G.n){const d=x.d,b=TAMP[d[0]];
  if(!x.s){if(!b){if(b===undefined)besoin(d[0]);continue}
   const c=E.c,s=c.createBufferSource(),g=c.createGain();s.buffer=b;s.loop=true;s.playbackRate.value=entre(.94,1.06);g.gain.value=0;
   if(d[1]){const f=c.createBiquadFilter();f.type=d[1]==='l'?'lowpass':d[1]==='h'?'highpass':'bandpass';f.frequency.value=d[2][0];f.Q.value=d[3];s.connect(f);f.connect(g);x.f=f}else s.connect(g);
   g.connect(E.amb);s.start(t,al()*b.duration*.9);x.s=s;x.g=g;x.pr=0}
  if(t>=x.pr){/* nouvelle respiration : force et couleur glissent ensemble */
   let u,du=entre(d[6][0],d[6][1]);
   if(d[5]==='v'){x.haut^=1;du*=x.haut?.36:.64;u=x.haut?entre(.55,1):entre(0,.18)}else if(d[5]==='f')u=entre(.2,.8);else u=Math.pow(al(),1.7);
   x.pr=t+du;x.g.gain.setTargetAtTime((d[4][0]+(d[4][1]-d[4][0])*u)*G.L.k,t,du*.34);x.s.playbackRate.setTargetAtTime(entre(.93,1.07),t,du*.5);/* la boucle ne se reconnaît pas */if(x.f)x.f.frequency.setTargetAtTime(d[2][0]+(d[2][1]-d[2][0])*u,t,du*.38)}}
 if(t<E.sil||DED>1)return;const mou=(J.QL|0)<1?2:1;
 for(let i=0;i<G.r.length;i++)if(t>=G.r[i]){const d=G.L.rares[i];G.r[i]=t+entre(d[1][0],d[1][1])*mou;
  joue(d[0][al()*d[0].length|0],t,d[2]*G.L.k*.62*entre(.45,1.05),entre(d[3][0],d[3][1]),entre(-.85,.85),d[4],0,d[5],E.amb)}}
/* vie restante d'un camp (0 à 1) */
function vie(G,team){let a=0,b=0;for(const u of G.units)if(u.team===team){b+=u.max||0;if(!u.dead)a+=Math.max(0,u.hp||0)}return b?a/b:1}
const DR={d:0,m:0,tc:0,nb:0,s:null,g:null,f:null,d0:0};
function drame(t,son){
 const G=J.G,bat=son&&J.S.screen==='battle'&&G&&!G.over&&G.units&&G.units.length;let dg=0,mt=0;
 if(bat){const v0=vie(G,0),v1=vie(G,1),me=G.mode==='duel'?-1:G.mode==='pvp'?(G.me|0):0;mt=borne((.34-Math.min(v0,v1))/.34,0,1);if(me>=0)dg=borne((.3-(me?v1:v0))/.3,0,1)}
 /* montée : grondement qui enfle quand un camp est presque battu, musique un peu devant */
 if(Math.abs(mt-DR.m)>.04||(mt===0&&DR.m)){DR.m=mt;const b=TAMP.brun,c=E.c;
  if(mt>0&&!DR.s){if(!b)besoin('brun');else{const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=b;s.loop=true;s.playbackRate.value=1.3;f.type='bandpass';f.Q.value=1.4;f.frequency.value=90;g.gain.value=0;s.connect(f);f.connect(g);g.connect(E.ambD);s.start(t,al()*4);DR.s=s;DR.g=g;DR.f=f}}
  if(DR.s){DR.g.gain.setTargetAtTime(mt*.3*VOL.montee,t,1.1);DR.f.frequency.setTargetAtTime(90+110*mt,t,1.6);if(!mt){DR.s.stop(t+5);DR.s=null}}
  E.muB=1+.2*mt;if(E.t.mu){const l=E.effM.l;while(l.length&&l[0].f<=t)l.shift();plan(E.t.mu.gain,E.effM,mB(),t,l.length?.05:1)}}
 /* cœur : au bord de la défaite, le monde se feutre et le pouls monte */
 if(dg!==DR.d){if(E.t.muF)E.t.muF.frequency.setTargetAtTime(dg>0?6500*Math.pow(.46,dg*2):20000,t,dg>0?.8:.5);if(dg>DR.d0+.18){DR.nb=0;DR.d0=dg}if(!dg){DR.d0=0;DR.nb=0;DR.tc=0}DR.d=dg}
 if(dg>0){const pas=60/(56+40*dg);if(!DR.tc||DR.tc<t)DR.tc=t+.05;if(DR.tc<t+.16){joue('coeur',DR.tc,VOL.coeur*(.2+.3*dg)*Math.max(.4,1-DR.nb*.035),entre(.97,1.03),0,0,2);DR.nb++;DR.tc+=pas}}}
let nT=0;
function tic(){
 if(!E||!J||mort)return;const c=E.c,vei=!!(window.Veille&&Veille.on);
 try{
  if(typeof document!=='undefined'&&document.hidden)return;
  if(vei){/* veille : on s'éteint en douceur puis le moteur audio s'arrête (batterie) */
   if(!E.pause&&c.state==='running'){E.pause=1;const t=c.currentTime;E.amb.gain.cancelScheduledValues(t);E.amb.gain.setTargetAtTime(0,t,.35);E.niv=-1;E.t.entree.gain.setTargetAtTime(0,t,.45);
    setTimeout(()=>{if(!E.pause||!(window.Veille&&Veille.on))return;E.pause=2;try{if(E.AU.el)E.AU.el.pause();c.suspend()}catch(e){}},2300)}
   return}
  if(E.pause){const p=E.pause;E.pause=0;const t=c.currentTime;E.t.entree.gain.cancelScheduledValues(t);E.t.entree.gain.setTargetAtTime(1,t,.25);if(p===2){if(c.state!=='running'&&c.resume)c.resume().catch(()=>{});const a=E.AU;if(a.el&&a.want&&!a.trk&&a.el.paused)a.el.play().catch(()=>{})}}
  if(c.state!=='running')return;const t=c.currentTime,son=!!(J.SV&&J.SV.snd);
  const l=son?lieu():'';if(l!==E.lieu)poseLieu(l,t);else if(l&&E.echo!==LIEUX[l].echo)poseEcho(LIEUX[l].echo);
  const niv=son&&l?VOL.ambiance*(DED===1?VOL.menus:DED===2?VOL.cine:1):0;if(niv!==E.niv){E.niv=niv;E.amb.gain.setTargetAtTime(niv,t,niv?.7:.3);E.ambF.frequency.setTargetAtTime(DED===1?1100:DED===2?3000:18000,t,.4)}
  const vc=enVolcan();if(vc!==!!E.vc){E.vc=vc;if(E.t.mu)plan(E.t.mu.gain,E.effM,mB(),t,vc?.25:.7)}
  if(E.grp&&son)anime(E.grp,t);
  if(!(nT++%2))drame(t,son);
  if(nT===8&&son)for(const n of['corps1','corps2','aile1','aile2','aile3','pas1','pas2','pas3','gravier1','gravier2','m_feu','m_eau','m_nature','m_lumiere','m_ombre','coeur','tonnerre2'])besoin(n);
  if(l==='colisee'&&!DED){besoin('acclame');besoin('oh')}
 }catch(e){rate(e)}}
function init(ev){
 try{J=ev('({get SV(){return SV},get S(){return S},get G(){return G},get T3(){return T3},get MAP(){return MAP},get WORLDS(){return WORLDS},get QL(){return QL},get speed(){return speed},get COARSE(){return COARSE},get SBUF(){return SBUF}})')||J0;DOUX=J.COARSE?1:0}catch(e){rate(e);meurt();return}
 addEventListener('vie:aile',surAile);addEventListener('vie:pas',surPas);addEventListener('vie:eclair',surEclair);addEventListener('vie:temps',surTemps);
 addEventListener('vie:silence',ev=>{try{if(pret()&&!(C.ult&&E.c.currentTime-C.t<.12))silence(ev&&ev.detail&&ev.detail.ms)}catch(e){}});
 setInterval(tic,120)}
/* contrôles : niveau à la sortie, juste après le limiteur */
function mesure(){if(!E)return null;if(!E.oreil){E.oreil=E.c.createAnalyser();E.oreil.fftSize=2048;E.t.fin.connect(E.oreil)}const x=new Float32Array(2048);E.oreil.getFloatTimeDomainData(x);let m=0,s=0;for(const v of x){m=Math.max(m,Math.abs(v));s+=v*v}return{crete:m,rms:Math.sqrt(s/2048),voix:voix(),lieu:E.lieu,echo:E.echo,montee:DR.m,coeur:DR.d,file:FILE.length,erreurs:ERR}}
window.VieSon={init,sortie,musique,branche,lance,recoit,tombe,sol,voie,cine,silence,efface,joue,foule,mesure,voix,vol:VOL,
 _:{FAB,LIEUX,ECHO,TAMP,VX,tic,moulin,lieu,ou,get E(){return E},get J(){return J},set J(v){J=v},get file(){return FILE.length},get tete(){return FILE[0]?FILE[0].n:''},set doux(v){DOUX=v},DR,graine(n){_g[0]=n|1}}};
})();
