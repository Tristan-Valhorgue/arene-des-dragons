/* Arène des Dragons : mouvement vivant (dragons et ennemis). window.VieMouv, coupé par ?vie=0.
   Couche d'AFFICHAGE posée après idleAnim : aucune durée, aucun instant de coup, aucun tirage du jeu n'est touché.
   - Ce que idleAnim réécrit à chaque image (ailes, cou, queue, hauteur du corps, poitrail) est complété directement.
   - Ce que les attaques écrivent elles-mêmes (corps, bras, pattes, écrasement) n'est décalé qu'au calcul de la matrice
     (accroche) : une attaque qui relit une rotation retrouve toujours la sienne.
   Principes : anticipation, écrasement à volume constant, arcs, suivi et chevauchement, poids, départs et arrêts amortis.
   Évènements : 'vie:aile' {m,force,x} au début de chaque battement vers le bas, 'vie:pas' {m,force,x} à chaque pose de
   patte ; 12 par seconde au plus en tout. Réglages : VieMouv.R. */
(()=>{
'use strict';
const PI=Math.PI,DPI=2*PI,sin=Math.sin,cos=Math.cos,min=Math.min,max=Math.max,abs=Math.abs,exp=Math.exp;
const borne=(x,a,b)=>x<a?a:x>b?b:x,doux=x=>{x=x<0?0:x>1?1:x;return x*x*(3-2*x)};
const CALME=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
/* La courbe du battement est celle du jeu (wingStroke, donnée par idleAnim) : 0 aile en bas, HAUT aile en haut, 1 en bas.
   Ce fichier choisit la cadence, l'ampleur, les planés, et ce que font poignet, doigts, corps, cou et queue autour d'elle.
   réglages : fq battements par seconde d'un dragon moyen (celle du jeu), amp et cen ouverture et milieu (ceux du jeu),
   inc inclinaison moyenne de l'aile (-.25 = celle du jeu), incv inclinaison en plus à la descente, incg en plus quand il avance (l'aile s'aplatit pour planer), plie repli du poignet ;
   sol, vol, coup, suivi : ampleur de la vie au sol, du corps en vol, de la réaction au coup, de ce qui traîne derrière un geste (1 = réglage vu à l'écran le 25/12) */
const R={fq:1.17,amp:.76,cen:.115,inc:.2,incv:.34,incg:.3,plie:.9,main:.36,doigt:.5,sq:CALME?.4:1,evs:9,evc:3,
 sol:CALME?.4:1,vol:1,coup:1,suivi:1},HAUT=.325;
const VM={actif:!/[?&]vie=0(&|$)/.test(location.search),R,stats:{modeles:0,doigts:0,aile:0,pas:0,err:0}};
window.VieMouv=VM;
const Q=[],Q1=[];let V3=null,XA,YA,ZA,angleAppui;                    /* objets de travail, faits une fois */
function outils(){if(V3)return;V3=new THREE.Vector3();XA=new THREE.Vector3(1,0,0);YA=new THREE.Vector3(0,1,0);ZA=new THREE.Vector3(0,0,1);for(let i=0;i<4;i++){Q.push(new THREE.Quaternion());Q1.push(new THREE.Quaternion())}}
function panne(e){VM.actif=false;VM.stats.err++;console.warn('vie_mouvement.js : arrêté, mouvements d\'origine gardés',e)}

/* hasard visuel propre à chaque modèle : jamais celui du jeu */
let graine=(Date.now()&0xffff)+7;
const alea=S=>{S.g=(S.g*16807)%2147483647;return S.g/2147483647};
const entre=(S,a,b)=>a+(b-a)*alea(S);

/* force de la descente à l'instant u : 1 au plus fort, négative (plus faible) à la montée ; tirée de la courbe du jeu */
let ws=null;
function pousse(u){const d=ws(u-.04)-ws(u+.04);return d>0?d/.42:d*.7}
const souffle=u=>u<.42?-cos(PI*u/.42):cos(PI*(u-.42)/.58);            /* respiration : -1 vide, 1 plein ; inspire plus vite qu'il n'expire */
/* Chaque inspiration a son volume et sa durée. Les deux courbes rejoignent
   le même niveau poumons vides, à vitesse nulle, même après une pause. */
function cycle(D){
 D.temps=entre(D.air,.88,1.12)*D.rythme;
 D.plein=entre(D.air,.78,1.09);
 D.haut=entre(D.air,.32,.43);
 D.fin=entre(D.air,.84,.99);
}
function respire(S,dt){
 const D=S.repos;
 S.r+=dt*(1+1.15*S.fat+.8*S.ef)/(3.3*S.lourd*D.temps);
 if(S.r>=1){S.r=(S.r-1)*D.temps;cycle(D);S.r/=D.temps}
 const u=S.r;
 return -.92+1.92*D.plein*(u<D.haut?doux(u/D.haut):doux((D.fin-u)/(D.fin-D.haut)));
}
/* Regard libre, bref coup d'œil puis fixation. L'appui peut simplement
   revenir au centre. Les gestes de repos ont leur propre suite aléatoire. */
function attention(S,dt,tp){
 const D=S.repos;
 D.cligne-=dt;
 if(D.cligne<-.16){
  D.cligne+=entre(D.yeux,2.4,6.1);
 }
 S.tl-=dt;
 if(S.tl<=0){
  const retour=D.retour||alea(D)<.31,loin=!retour&&alea(D)<.29;
  const a=retour?.045:loin?.55:.31;
  S.c5=entre(D,-a,a)*R.sol;S.c6=entre(D,-.17,.12)*(retour?.32:1)*R.sol;
  D.retour=loin;
  if(loin&&D.cligne>.15&&D.cligne<1.6)D.cligne=.08;
  S.tl+=(loin?entre(D,.52,1.26):entre(D,1.4,4.7))*S.lourd;
  if(abs(S.c5)>.29)S.tw=min(S.tw,.28*S.lourd);
 }
 D.focus+=((tp?1:0)-D.focus)*(1-exp(-dt*6));
 S.tw-=dt;
 if(S.tw<=0){
  const cote=abs(S.c5)>.29?Math.sign(S.c5):S.sw>0?-1:S.sw<0?1:alea(D.poids)<.5?-1:1;
  S.sw=cote*entre(D.poids,.53,.98)*(alea(D.poids)<.25?.19:1);
  S.tw+=entre(D.poids,1.9,5.7)*S.lourd;
 }
}
VM.pousse=(f,u)=>{ws=f;return pousse(u)};

/* ---------- évènements ---------- */
let jeton=0,jt=0;
function emet(nom,m,force){
 if(document.hidden)return;const n=performance.now()/1000;
 jeton=min(R.evc,jeton+(n-jt)*R.evs);jt=n;if(jeton<1)return;jeton--;
 VM.stats[nom==='vie:aile'?'aile':'pas']++;
 window.dispatchEvent(new CustomEvent(nom,{detail:{m,force,x:m.outer.position.x}}));
}

/* ---------- décalages d'affichage : ajoutés au calcul de la matrice, puis retirés ---------- */
function accroche(o,S){
 const d={rx:0,ry:0,rz:0,px:0,py:0,sq:0},f=o.updateMatrix;
 o.updateMatrix=function(){
  const w=S.w;if(!w||!VM.actif||!(d.rx||d.ry||d.rz||d.px||d.py||d.sq))return f.call(this);
  const r=this.rotation,q=this.quaternion,p=this.position,s=this.scale;
  const x=r._x,y=r._y,z=r._z,a=q._x,b=q._y,c=q._z,e=q._w,px=p.x,py=p.y,sx=s.x,sy=s.y,sz=s.z;
  r._x=x+d.rx*w;r._y=y+d.ry*w;r._z=z+d.rz*w;q.setFromEuler(r,false);
  if(d.px||d.py){p.x=px+d.px*w;p.y=py+d.py*w}
  if(d.sq){const k=1+d.sq*w,j=1/Math.sqrt(k);s.set(sx*j,sy*k,sz*j)}
  f.call(this);
  r._x=x;r._y=y;r._z=z;q._x=a;q._y=b;q._z=c;q._w=e;p.x=px;p.y=py;s.set(sx,sy,sz);
 };
 return d;
}

/* ---------- état d'un modèle ---------- */
/* ressorts : 0 écrasement, 1 corps en retard, 2 virage en retard, 3 coup de côté, 4 coup de face, 5-6 regard, 7 appui, 8 ailes qui s'ouvrent sous le choc et retombent */
const NR=9,KR=[230,70,60,150,150,120,110,26,95],CR=[12,9.5,8,8.5,9,17,17,8.4,7.5];
function neuf(m,t){
 outils();VM.stats.modeles++;
 const S={g:((graine+=7919)*48271)%2147483647||1,t,w:1,x:new Float64Array(NR),v:new Float64Array(NR),c:new Float64Array(NR)};
 for(let i=0;i<5;i++)alea(S);
 S.titan=!!m._tiV||/^ti_/.test(m.kind||'');   /* _tiV : titans_aaa_3d.js, posé à la construction */
 S.drag=!S.titan&&!!(m.tsg&&m.tsg.length>=8&&!m.titanGlb&&!m.hum&&!m.kind);
 if(S.drag){
  if(!angleAppui)angleAppui=new THREE.Euler();
  S.ondes=new Float64Array(m.tsg.length);
  S.choc=new Float64Array(m.tsg.length);
  S.ix=m.ix||0;S.iz=m.iz||0;
  S.regard=S.nuque=S.thorax=S.poignet=0;
  S.pattes=m.armL.visible!==false&&m.armR.visible!==false;
 }
 S.ennemi=!S.drag&&!S.titan&&!m.cvN&&!!(m.kind||m.hum||m.titanGlb)&&!(/^(clairon|prisme)$/.test(m.kind));
 if(S.drag||S.ennemi){
  const D=S.repos={g:(S.g+170141)%2147483647||1,focus:0,retour:false,retard:0,roulis:0};
  /* Deux échéances peuvent tomber sur la même image à 30 Hz. L'ordre des
     tirages ne doit pas modifier les cycles des autres articulations. */
  D.air={g:(D.g+3181)%2147483647||1};D.yeux={g:(D.g+5441)%2147483647||1};D.poids={g:(D.g+9137)%2147483647||1};
  D.rythme=entre(D,.9,1.12);cycle(D);
  D.queue=alea(D)*DPI;D.allure=entre(D,.78,1.2);D.pause=alea(D)*DPI;
  D.cligne=entre(D,.5,4.2);
  if(S.ennemi){
   D.rythme*=borne(Math.pow(m.size||1,.38),.8,1.25);
   D.epaule=D.bras=D.torse=D.recul=0;
   cycle(D);
  }
 }
 S.ailes=!!(m.wingR&&m.wingR.children.length&&(m.kind?m.wingR.children.length>1:m.wingR.children[0]!==m.wingR.h));
 S.bloc=!!m.kind&&!m.hum&&!S.titan&&!m.cvN;
 S.plat=!!m.kind;                                                    /* bêtes : ailes déjà sculptées à l'horizontale */
 const H=max(.35,m.size||1),env=S.ailes&&!S.plat?abs(m.wingR.children[0].scale.x):.9;
 S.H=H;S.lourd=borne(Math.sqrt(H),.7,1.6);
 S.fq=borne(R.fq*Math.pow(H,-.75)*Math.pow(max(.3,env)/.9,-.4),.55,2)*entre(S,.94,1.06);
 S.u=alea(S);S.a=0;S.pl=0;S.cv=0;S.at=.9;S.n=3+(alea(S)*4|0);S.gl=0;S.av=m.fly?1:0;S.tv=9;S.po=0;S.fr=0;S.ht=0;S.irr=1;S.hm=0;S.c5=0;S.c6=0;S.ql=2;S.j1=S.j2=S.ep=0;S.qf=entre(S,.95,1.25)/S.lourd;
 S.r=alea(S);S.br=0;S.fat=0;S.ef=0;S.ca=0;S.cp=0;S.asy=entre(S,-.05,.05);
 S.px=m.outer.position.x;S.py=0;S.pz=m.outer.position.z;S.yw=m.outer.rotation.y;S.vf=0;S.vl=0;S.vy=0;S.vh=0;S.bx=m.body.rotation.x;S.vb=0;S.c4=0;
 S.x[1]=S.bx;S.tw=entre(S,.4,3);S.sw=alea(S)<.5?1:-1;S.tl=entre(S,.3,2);S.ev=0;S.et=0;S.ed=1;S.es=1;S.ne=entre(S,1.5,7);S.ne2=entre(S,9,30);S.dy=0;S.mx=null;
  S.O={inner:accroche(m.inner,S),body:accroche(m.body,S),head:accroche(m.head,S),jaw:accroche(m.jaw,S),
  aL:accroche(m.armL,S),aR:accroche(m.armR,S),lL:accroche(m.legL,S),lR:accroche(m.legR,S)};
 S.K=(m.kn||[]).slice(0,4).map(k=>accroche(k,S));
 return S;
}
function remet(o){o.rx=o.ry=o.rz=o.px=o.py=o.sq=0}
function ressort(S,dt){
 const x=S.x,v=S.v,c=S.c,pas=S.repos?max(1,Math.ceil(dt*120-1e-6)):2,h=dt/pas;
 for(let n=0;n<pas;n++)for(let i=0;i<NR;i++){v[i]+=((c[i]-x[i])*KR[i]-v[i]*CR[i])*h;x[i]+=v[i]*h}
}

/* ---------- vol : choix des séries de battements et des planés ---------- */
function battement(S,m,dt,vol){
 const monte=borne(S.vy/2.5,-1,1);
 S.tv+=dt;
 S.fr+=((vol&&S.vy<-1.4&&S.ht>.05?1:0)-S.fr)*(1-exp(-dt*11));                              /* freinage avant l'atterrissage */
 const mv=S.vh>.9;
 let at=S.at*(mv?.82:1)+.22*max(0,monte)+(S.tv<1.1?.2:0),f=S.fq*(1+.3*max(0,monte)+(S.tv<.8?.22:0)-(mv?.1:0));
 if(S.gl>0){S.gl-=dt;at=.07;f*=.55;if(S.gl<=0||monte>.35){S.gl=0;S.n=2+(alea(S)*5|0);S.at=entre(S,.88,1.06)}}
 at=min(1.2,at*(1-.55*S.fr));f*=S.irr*(m.cineRate||1);
 S.a+=(at-S.a)*(1-exp(-dt*(at>S.a?9:5)));
 const u0=S.u;S.u+=dt*f;
 if(u0<HAUT&&S.u>=HAUT&&vol&&S.a>.3)emet('vie:aile',m,borne(S.a*(.55+.35*S.H),.2,1.6));   /* l'aile commence à descendre */
 if(S.u>=1){
  S.u-=Math.floor(S.u);S.irr=entre(S,.9,1.1);
  /* Le cycle continue pendant un plané, sans relancer son compte à rebours. */
  if(!(S.drag&&S.gl>0)&&--S.n<=0){
   if((vol||!S.drag)&&(mv||monte<-.15)&&S.tv>1.4){S.gl=entre(S,.55,1.7);S.n=0}
   else if(S.at>.8){S.at=entre(S,.58,.74);S.n=1+(alea(S)*2|0)}                              /* sur place : une ou deux battues plus molles */
   else{S.at=entre(S,.86,1.08);S.n=3+(alea(S)*4|0)}
  }
 }
}

/* ailes en deux rangs de plumes : la main qui tourne d'avant en arrière les écarte et ouvre une entaille sombre.
   Celles-là ne plient que dans le sens du battement ; valeur = part du repli gardée à la montée */
const PLUMES={gaia:.5,ignis:.6,ignivar:.75,yggra:.5,cendrelys:.8};
/* aile droite puis gauche : repos au sol et vol mêlés, puis main et doigts en retard */
function ailes(m,S,k,air,br,etire,ouvre,ret){
 const u=S.u,a=S.a,A=ws(u),P=pousse(u),fr=S.fr;
 const rem=u<HAUT?sin(PI*Math.pow(u/HAUT,1.35)):0,plie=R.plie*Math.pow(rem,1.4)*borne(a*1.1,0,1)+.1*(1-min(1,a));
 const lev=R.cen+A*R.amp*a+.17*(1-min(1,a))+.3*fr,inc=S.plat?-.1+.3*P*a-.3*fr:R.inc+R.incg*S.pl+R.incv*P*a-.5*fr;
 const bal=.12+.2*plie-.12*max(0,P)*a-.1*fr,roul=borne((m.ix||0)*.3,-.2,.2)*air;
 const dr=m.inhale||0,je=m.exhale||0,mo=S.x[8],so=R.sol*(1-air),zs=.98+(.03+.055*so)*br-.085*etire-.14*dr-.065*je-.13*S.fat-.24*ouvre-ret*.42*R.suivi+.3*mo,ys=.8-.055*etire-.32*ouvre-.05*so*br-.3*mo-.16*dr;
 const g=doux(air),pl=PLUMES[m.cr]||0;
 for(let i=0;i<2;i++){
  const s=i?-1:1,w=i?m.wingL:m.wingR,h=w.h||m.wh[i],as=1+s*S.asy,q=Q[0];
  const pli=S.drag?S.poignet:0,epaule=S.drag?s*S.thorax:0;
  /* repos au sol (même pose que idleAnim) : Ry·Rx·Rz */
  q.setFromAxisAngle(YA,-s*(ys+.5*epaule+(S.ev===2?.05*s*S.es*ouvre:0)));q.multiply(Q1[0].setFromAxisAngle(XA,-.25));q.multiply(Q1[0].setFromAxisAngle(ZA,s*(zs+epaule+(S.ev===2&&s*S.es>0?-.07*ouvre:0))+roul));
  if(g>0){
   /* vol : battre autour de l'axe du corps, balayer, incliner */
   const f=Q[1].setFromAxisAngle(ZA,s*lev*as+roul);f.multiply(Q1[0].setFromAxisAngle(YA,-s*bal));f.multiply(Q1[0].setFromAxisAngle(XA,inc));
   q.slerp(f,g);
  }
  w.quaternion.copy(q);
  const Pm=pousse(u-.079)*a,hz=-1.75*k+(.12*etire+.85*ouvre+.09*so*br+.55*max(0,mo)+.22*dr+pli-.6*epaule)*k;
  if(S.plat)h.rotation.set(0,-.12*plie*air,hz+air*(.36*Pm-.7*plie));
  else if(pl)h.rotation.set(0,0,hz+air*(.3*Pm-pl*min(1.1,plie)));
  else h.rotation.set(air*.16*pousse(u-.12)*a,air*(R.main*Pm-.04*(1-a)),hz-air*min(1.1,plie));
  const D=i?m.vdL:m.vdR;if(!D)continue;
  if(m.vdB)D.rotation.set(0,air*(.8*Pm*R.main+.6*R.doigt*pousse(u-.14)*a+.07*(1-min(1,a))),-.85*air*plie);   /* aile d'un bloc : le bout fait le poignet */
  else if(pl)D.rotation.set(0,0,air*(.26*pousse(u-.16)*a-.42*pl*min(1,plie)));
  else if(S.detail>0)D.rotation.set(0,S.detail*air*(R.doigt*pousse(u-.16)*a+.07*(1-min(1,a))),-.42*S.detail*air*min(1,plie));
  else D.rotation.set(0,0,0);
 }
}

/* ---------- petits gestes au sol : 1 patte levée, 2 ailes réajustées, 3 étirement ---------- */
function gestes(S,m,dt,action){
 /* Le son de pose et le geste utilisent le même critère d'interruption,
    y compris lors d'une attaque d'un seul bras sans inclinaison du corps. */
 if(action&&S.ev<2){S.ev=S.et=0;return}
 if(S.ev){
  const avant=S.et;S.et+=dt/S.ed;
  const contact=S.drag?.8:1;
  if(S.ev===1&&avant<contact&&S.et>=contact&&(!S.drag||S.ca>.7))emet('vie:pas',m,.25*S.lourd);
  if(S.et>=1||S.ca<.02){S.ev=0;S.et=0}return
 }
 if(S.ca<.95)return;
 S.ne-=dt;S.ne2-=dt;
 if(S.ne2<=0&&S.drag&&S.fat<.3){S.ev=3;S.et=0;S.ed=2.5*S.lourd;S.ne2=entre(S,18,42);S.ne=max(S.ne,entre(S,3,8));return}
 if(S.ne<=0){S.ev=S.drag&&S.ailes&&alea(S)<.55?2:1;S.et=0;S.es=alea(S)<.5?1:-1;S.ed=(S.ev===1?1.2:1.3)*S.lourd;S.ne=entre(S,3,9)}
 if(S.drag&&!S.pattes&&S.ev===1)S.ev=0;
}

/* La patte avant descend du thorax, contrairement à la cuisse. Ramener le point
   de contact au repos dans le repère du thorax, puis répartir la correction
   entre épaule et coude. Le coude pointe vers -Z, les griffes sont à Y=.07. */
function appui(m,bras,d,genou,poids){
 d.py=0;
 if(poids<=0)return;
 const p=bras.position,b=m.body.position,h=max(.4,p.y-.07);
 V3.set(p.x-m.vm.O.body.px,.07-b.y,p.z-b.z).applyQuaternion(Q[2]);
 const dy=borne(V3.y+m.by-.07,-.09,.21),flex=borne(.085+dy*3,0,.68);
 d.rz+=poids*(borne((V3.x-p.x)/h,-.22,.22)-d.rz);
 /* La fatigue abaisse déjà le poitrail et plie le coude. Remplacer cette
    flexion pendant l'appui pour ne pas enfoncer la patte une seconde fois. */
 d.rx+=poids*(.565*flex-borne((V3.z+b.z-p.z)/h,-.16,.16)-d.rx);
 genou.rx+=poids*(-flex-genou.rx);
 d.py=poids*borne(dy-.14*flex-.14*flex*flex-.5*h*d.rz*d.rz,-.085,.075);
}

/* ---------- appelée à la fin d'idleAnim ---------- */
VM.apres=(m,t,tp,courbe,fl,tip,lift,ql)=>{
 if(!VM.actif){if(m&&m.vm){m.vm.w=0;if(m.vdR){m.vdR.rotation.set(0,0,0);m.vdL.rotation.set(0,0,0)}}return}   /* arrêt : tout revient au dessin d'origine */
 if(!m||!m.outer||!m.inner||!m.body||!courbe)return;
 ws=courbe;try{pas(m,t,tp,fl,tip,lift,ql)}catch(e){panne(e)}
};
function pas(m,t,tp,fl,tip,lift,ql){
 let S=m.vm;if(!S)S=m.vm=neuf(m,t);
 if(S.titan)return;
 let dt=t-S.t;S.t=t;let saut=!(dt>=0&&dt<.25);if(saut)dt=.016;const dv=dt;if(dt>.06)dt=.06;   /* dv : temps vrai (vitesses, cadence) ; dt : borné, pour les ressorts */
 if(S.w<1)S.w=min(1,S.w+dt*4);
 /* Si le téléphone change de qualité en vol, replier progressivement les
    doigts. Au sol, terminer le geste engagé avant de suspendre les suivants. */
 const detail=ql===0?0:1;
 S.detail=S.detail==null||!S.drag?detail:borne(detail,S.detail-dv*5,S.detail+dv*5);
 const O=S.O,K=S.K,x=S.x,v=S.v,c=S.c,P=m.outer.position,I=m.inner,vol=!!m.fly;
 const air=1-m.fk,k=m.fk,H=S.H,hum=!!m.hum||!!(m.titanGlb&&m.armL.children.length&&!m.cvN),e6=1-exp(-dt*14);
 /* vitesse du corps, en tailles de dragon par seconde */
 const ec=max(.05,(m.outer.scale.y||1)*H),y=(P.y+I.position.y*m.outer.scale.y)/ec,yaw=m.outer.rotation.y+I.rotation.y;
 /* téléporté (changement de plan, combattant replacé) : ni élan ni queue qui fouette */
 if(!saut&&Math.hypot(P.x-S.px,P.z-S.pz)>6*ec)saut=true;
 if(saut){
  S.vf=S.vl=S.vh=S.vy=S.vb=0;x[2]=v[2]=0;
  if(S.drag){
   S.ondes.fill(0);S.choc.fill(0);S.regard=S.nuque=x[5];
   S.ix=S.iz=0;
  }
 }
 if(dv>0&&!saut){
  const sy=sin(m.outer.rotation.y),cy=cos(m.outer.rotation.y),dx=(P.x-S.px)/ec/dv,dz=(P.z-S.pz)/ec/dv;
  if(S.drag){
   /* Reproduire le filtre d'idleAnim (.85 par image à 60 Hz) en temps
      réel. La vitesse est en tailles/s, le filtre en unités du monde. */
   const reste=.85**(60*dv),gain=(1-reste)*ec/18;
   S.ix=borne(reste*S.ix+gain*(dx*cy-dz*sy),-.7,.7);
   S.iz=borne(reste*S.iz+gain*(dx*sy+dz*cy),-.7,.7);
  }
  const vf=borne(dx*sy+dz*cy,-9,9);
  S.vf+=(vf-S.vf)*e6;S.vh+=(min(9,Math.hypot(dx,dz))-S.vh)*e6;S.vy+=(borne((y-S.py)/dv,-9,9)-S.vy)*e6;
  let da=yaw-S.yw;da=Math.atan2(sin(da),cos(da));x[2]=borne(x[2]-da,-.8,.8);
  S.vl+=(S.vf-S.vl)*(1-exp(-dt*5));
  S.vb+=((m.body.rotation.x-S.bx)/dv-S.vb)*e6;
 }
 S.px=P.x;S.pz=P.z;S.py=y;S.yw=yaw;S.bx=m.body.rotation.x;S.ht=I.position.y/H;
 const bx=S.bx,elan=borne(S.vl-S.vf,-5,5);                            /* > 0 : on freine, la tête continue */
 /* fatigue : points de vie, étourdissement ; essoufflé après un effort */
 const U=m.vieU,pv=U&&U.max>0?borne(U.hp/U.max,0,1):1,fat=max(doux((.5-pv)/.35),m.halo&&m.halo.visible?.75:0);
 S.fat+=(fat-S.fat)*(1-exp(-dt*2));
 const pose=S.drag?max(abs(bx),abs(m.armR.rotation.x),abs(m.armL.rotation.x),m.inhale||0,m.exhale||0,abs(m.tailSweep||0)):0;
 const act=min(1,max(pose,abs(bx)*3+(m.inhale||0)+(m.exhale||0)+S.vh*.5+air));S.ef+=(act-S.ef)*(1-exp(-dt*(act>S.ef?2:.45)));
 if(S.cp>0)S.cp-=dt;const cal=act<.06&&S.cp<=0;                      /* cp : vient de prendre un coup, le calme tombe vite mais sans à-coup */
 S.ca+=((cal&&S.vh<.12?1:0)-S.ca)*(1-exp(-dt*(cal?2.2:7.5)));if(S.ca>.96&&cal)S.ca=1;
 /* respiration : inspire plus vite qu'il n'expire ; plus rapide et plus ample blessé ou essoufflé */
 if(!S.repos){S.r+=dt/(3.3*S.lourd)*(1+1.15*S.fat+.8*S.ef);if(S.r>=1)S.r-=Math.floor(S.r)}
 const br=S.repos?respire(S,dv):souffle(S.r),ab=1+1.3*S.fat+.6*S.ef;S.br=br;
 if(S.repos){
  const D=S.repos;
  if(saut||!D.init){D.retard=br;D.init=true}
  D.retard+=(br-D.retard)*(1-exp(-dv*5/S.lourd));
  if(S.drag){
   D.pause=(D.pause+dv*.64*D.allure/S.lourd)%DPI;
   D.queue=(D.queue+dv*S.qf*(1+.45*sin(D.pause)))%DPI;
  }
 }
 /* décollage : fléchit, puis pousse ; atterrissage : choc absorbé */
 if(vol&&!S.av){S.av=1;S.tv=0;S.u=.1;S.a=.55;S.gl=0;S.n=4+(alea(S)*3|0);S.at=1;v[0]-=2.1;S.po=.13;S.hm=0}
 if(vol)S.hm=max(S.hm||0,S.ht);
 if(!vol&&S.av){S.av=0;S.po=0;const g=borne((S.hm||0)*.8+max(0,-S.vy)*.12,0,1);if(g>.12){v[0]-=1.1+2.1*g;emet('vie:pas',m,borne((.5+.6*g)*S.lourd,.3,1.6))}S.hm=0}
 if(S.po>0){S.po-=dt;if(S.po<=0)v[0]+=4.2}
 S.pl+=(borne(S.vh/2.5,0,1)-S.pl)*(1-exp(-dt*3));
 battement(S,m,dv,vol);
 if((detail||S.drag&&S.ev)&&!CALME)gestes(S,m,dt,S.drag&&(pose>=.2||vol||S.cp>0));else S.ev=0;
 /* appui qui passe d'une patte à l'autre, regard */
 if(S.repos)attention(S,dv,tp);
 else{
 S.tw-=dt;if(S.tw<=0){S.sw=-S.sw*entre(S,.55,1)/max(.55,abs(S.sw));S.tw=entre(S,1.8,4.6)*S.lourd}
 S.tl-=dt;if(S.tl<=0){const s=tp?.6:1;S.c5=entre(S,-.55,.55)*s*R.sol;S.c6=entre(S,-.2,.13)*s*R.sol;S.tl=alea(S)<.25?entre(S,.35,.7):entre(S,1.1,4.2)}
 }
 c[7]=S.ca>.3?S.sw:0;c[5]=(S.c5||0)*(1-min(1,abs(bx)*4))*(1-.6*S.fat);c[6]=(S.c6||0)*(1-min(1,abs(bx)*4))+.1*S.fat;
 if(S.repos){
  const libre=(1-.68*S.repos.focus)*(1-.8*doux(pose*3));
  c[5]*=libre;c[6]=(c[6]-.1*S.fat)*libre+.1*S.fat;
 }
 /* gueule qui s'ouvre : le cou se tend, les ailes s'ouvrent, puis tout se relâche ; bras qui part : l'épaule suit */
 const gu=S.titan?0:borne((m.jaw.rotation.x||0)*1.7,0,1),dj=gu-S.j1;S.j1+=dj*(1-exp(-dt*16));S.j2+=(S.j1-S.j2)*(1-exp(-dt*2.6));
 S.ep+=(borne((m.armR.rotation.x-m.armL.rotation.x)*.16,-.2,.2)-S.ep)*(1-exp(-dt*13));
 c[1]=bx;c[8]=(borne(-S.vy*.07,-.12,.3)+R.suivi*(.75*max(0,S.j1-S.j2)+.12*S.j2))*(1-air)+borne(-S.vb*.05,-.25,.45)*(1-air)+borne(elan*.05,-.1,.25);c[0]=borne(min(bx,0)*.13,-.05,0)+borne(S.vb*.0085,-.03,.06)+(S.drag?0:(hum?.011:.02)*br*ab*R.sol);
 if(S.ennemi&&!hum)c[0]-=.012*br*ab*R.sol;
 ressort(S,dt);
 if(x[0]<-.17){x[0]=-.17;if(v[0]<0)v[0]=0}else if(x[0]>.14){x[0]=.14;if(v[0]>0)v[0]=0}
 x[1]=borne(x[1],bx-.8,bx+.8);x[3]=borne(x[3],-.5,.5);x[4]=borne(x[4],-.6,.6);x[8]=borne(x[8],-.5,1);
 S.c4+=(x[4]-S.c4)*(1-exp(-dt*13));
 const ret=borne(bx-x[1],-.6,.6),vir=x[2],cc=x[3],cf=x[4],cf2=S.c4,ap=x[7]*S.ca,look=x[5],hoch=x[6],B=S.fr*air,fa=S.fat*(1-air);
 /* gestes : 0..1..0, avec une tenue au milieu */
 const e=S.ev?doux(S.et<.5?S.et*2.6:(1-S.et)*2.6)*min(1,S.ca*1.25):0,ouv=S.ev===2?e*(1+.12*sin(S.et*34)*(1-S.et)):0,eti=S.ev===3?e:0;
 /* corps : monte sur la descente des ailes, retombe à la remontée ; idleAnim avait déjà posé sa respiration et son balancement réguliers */
 const ph=m.ph,br0=sin(t*1.7+ph),am=min(1.1,S.a),lf=ws(S.u-.155);
 const lev=-air*am*R.vol*borne(1.17/S.fq,.75,1.7)*(.17*lf+.03*ws(S.u)),so=R.sol*(1-air);      /* même formule que le jeu, à notre cadence, deux fois plus ample, et plus encore chez les lourds */
 m.body.position.y+=.02*((1+.5*so)*br*ab-br0)+air*(.087*lift+.014*fl)+lev-.05*fa-.03*eti;
 m.head.rotation.x+=air*.039*(am*(ws(S.u-.079)-lf)-(tip-lift));
 if(m.ch){const j=br*ab-br0;const g=so*br*(1+.7*S.fat+.45*S.ef);m.ch.scale.x+=.022*j+.024*g;m.ch.scale.y+=.03*j+.012*g;m.ch.scale.z+=.012*br*ab+.022*g-(m.ch.scale.z-1)}
 /* tangage : cabré sur place, couché vers l'avant en vol rapide, relevé pour freiner */
 const vit=borne(S.vf*.035,0,.22),tg=air*(-.05+vit-.1*am*R.vol*cos(DPI*(S.u-.6))-.07*borne(S.vy/3,0,1))-.2*B+.055*eti+.3*cf+.02*borne(elan,-3,3)+.04*fa;
 const ob=O.body;ob.rx=tg;const aps=ap*R.sol;ob.rz=-.05*aps+.6*cc-.1*vir*air;ob.ry=.1*vir+.045*aps+S.ep*R.suivi;ob.px=.1*aps;
 O.inner.sq=x[0]*R.sq/S.lourd;
 if(!hum&&!S.drag&&!m.cvN){/* bêtes d'un seul bloc : le corps entier penche, tourne, et galope au rythme des pas (leurs pattes ne sont pas articulées) */
  const pa=borne(m.legL.rotation.x,-.6,.6),ga2=min(1,S.vh*.8)*(1-air);
  O.inner.rz=.045*aps+.5*cc;O.inner.rx=.4*cf+(S.bloc?.26*pa*ga2:0);O.inner.ry=.2*look*(1-air)*R.sol;O.inner.py=S.bloc?.16*H*ga2*(1-min(1,abs(pa)*1.7)):0;ob.rz=0;ob.px=.05*aps;ob.rx=tg*.5;
  if(S.ennemi){
   /* Sur les modèles d'un bloc, une petite orientation suffit : éviter
      que les quatre appuis pivotent sous la bête à chaque regard. */
   const D=S.repos;
   D.torse+=(look-D.torse)*(1-exp(-dv*4/S.lourd));
   O.inner.ry=.062*D.torse*k;
   O.inner.rz=.014*aps+.5*cc;
   ob.ry-=.031*aps;
   ob.px=.018*aps;
   ob.rx+=.008*D.retard*S.ca*so;
  }
  if(m.kind==='crocodile'){const c=O.inner.rx+m.inner.rotation.x;if(c<0){O.inner.rx-=.55*c;O.inner.py-=.5*c*H}}   /* long et posé au sol : il se cabre moins, sinon la queue passe sous l'arène */
 }else{O.inner.rz=O.inner.rx=O.inner.ry=O.inner.py=0}
 if(m.cvN){if(!S.cv){S.cv=1;for(const n in O)if(n!=='inner'&&n!=='body')remet(O[n]);K.forEach(remet)}ob.px=.03*ap;return}                                      /* gobelins : têtes, bras et jambes sont tenus par caverne.js */
 const N=m.nsg,oh=O.head;
 if(S.drag){
  /* idleAnim a déjà reporté l'impulsion sur chaque os. Appliquer seulement
     l'écart de filtre, nul à 60 Hz, sans toucher à la frappe de queue. */
  const deltaX=S.ix-(m.ix||0),deltaZ=S.iz-(m.iz||0),deltaAbs=abs(S.iz)-abs(m.iz||0);
  m.ix=S.ix;m.iz=S.iz;
  if(deltaZ)for(let i=0;i<N.length;i++)N[i].rotation.x+=.16*deltaZ;
  /* Le poids passe du côté opposé avant le lever et y reste jusqu'au contact.
     Une pose de combat, même limitée à un bras, reprend immédiatement la main. */
  const libre=(1-doux(pose*5))*k,calme=S.ca*libre,sol=calme*R.sol;
  const sf=S.ev===1?S.es:0,pat=sf?doux((S.et-.16)/.29)*doux((.8-S.et)/.31)*sol:0;
  const transfert=sf?doux(min(S.et,1-S.et)/.24)*libre:0;
  const charge=aps*(1-transfert)-sf*.98*transfert*S.ca*R.sol;
  const D=S.repos,retard=D.retard,inspire=sol*(1+.4*S.fat);
  D.roulis+=(charge-D.roulis)*(1-exp(-dv*8/S.lourd));
  const port=charge+.56*libre*(D.roulis-charge);
  ob.px=.105*charge;ob.rz+=.05*aps-.068*port;
  ob.rx+=inspire*(.012-.024*retard)+.033*pat;
  ob.ry+=.045*(charge-aps)+.05*sf*pat;
  S.thorax=.056*port+.09*cc;
  S.poignet=.115*(retard-br)*inspire+.12*(S.j2-S.j1)*R.suivi;
  /* Le regard précède la nuque. Pendant un souffle, préserver l'axe du tir. */
  const suit=1-exp(-dv*13/S.lourd),vise=1-doux(max(m.inhale||0,m.exhale||0));
  S.regard+=(look-S.regard)*suit;S.nuque+=(S.regard-S.nuque)*suit;
  /* Au repos, réduire le balancement périodique d'idleAnim autour de la
     ligne de visée. Laisser la tête partir avant les cervicales, puis
     stabiliser le museau à mesure que le cou la rejoint. */
  const fixe=calme*(.66+.23*D.focus),cible=m.ly||0;
  if(m.eyes&&!CALME){
   const paupiere=.09+.91*doux(D.cligne>0?D.cligne/.075:-D.cligne/.15);
   m.eyes.scale.y+=calme*(paupiere-m.eyes.scale.y);
  }
  for(let i=0;i<N.length;i++){
   const r=N[i].rotation;
   r.y+=fixe*(cible*.25-r.y);
   r.x+=fixe*(S.iz*.16-r.x)*.58;
   r.z*=1-fixe;
  }
  m.head.rotation.y+=fixe*(cible*.3-m.head.rotation.y);
  m.head.rotation.z*=1-fixe;
  m.head.rotation.y+=.32*sol*(look-S.nuque);
  N[0].rotation.z+=.048*sol*(port-aps);
  N[1].rotation.x+=.18*sol*hoch;
  N[2].rotation.x+=.10*sol*hoch;
  /* cou : rend au corps ce que le vol lui prend, la tête reste stable ; chevauchement et arcs */
  const cmp=lev/.9,pt=tg-.3*cf,rs=R.suivi*1.55,sb=.055*so*br*(1+.6*S.fat),ga=R.suivi*(.16*S.j1+.42*max(0,S.j1-S.j2)-.5*max(0,S.j2-S.j1));
  N[0].rotation.x+=cmp*.7-pt*.5-ret*.24*rs+.05*elan*.5+.8*cf+.13*fa+.34*eti-sb+ga;
  N[1].rotation.x+=cmp*.45-pt*.3-ret*.2*rs+.05*elan*.3+.62*cf2+.05*fa+.14*eti-sb*.5+ga*.35;
  N[2].rotation.x+=-ret*.12*rs+.36*cf2-.03*fa+sb*.6;N[0].rotation.z+=.05*aps;
  N[1].rotation.y+=.18*S.nuque*vise+.18*vir;N[2].rotation.y+=.26*S.regard*vise+.14*vir;N[0].rotation.y+=.12*vir+.10*S.nuque*vise;
  N[0].rotation.x+=.035*retard*inspire-.09*pat;
  N[1].rotation.x+=.09*pat-.032*br*inspire;
  N[1].rotation.z+=.12*vir+.35*cc;N[2].rotation.z+=.3*cc;
  m.head.rotation.y+=.55*look*vise;m.head.rotation.z+=.09*charge-.18*look*vise;
  oh.rx=-cmp*1.05-pt*.2-ret*.12*rs+hoch+.62*cf2+.06*fa-.44*eti+.035*br*fa+sb*.8-ga*1.1;oh.rz=.25*cc;
  O.jaw.rx=.09*fa*(1+.5*br)+.42*eti*doux(S.et*2-.5);
  /* queue en contrepoids, chaque segment en retard sur le précédent */
  const T=m.tsg,n=T.length,ba=.075*air*am,sq=so*(.6+.4*S.ca);
  /* Deux ondes indépendantes traversent la chaîne. Le retard par os augmente
     avec la taille. La frappe de queue conserve la courbe fournie par idleAnim. */
  const alpha=dv/(dv+S.lourd*.036),suivi=R.suivi*(1-doux(abs(m.tailSweep||0)));
  /* Même débattement vertical au repos sur les queues de longueur différente. */
  const amplitude=min(1,.30/max(.01,abs(T[1].position.z)));
  let lateral=.15*vir+.14*cc-.037*charge-.22*S.ep-.042*sol*(look-S.nuque);
  let vertical=.07*x[1]-.13*cf+.012*elan+.077*ret-.035*x[0];
  /* Le bout continue sa course quand la base ralentit. Ne remplacer
     que l'ondulation de repos, en conservant l'inertie et la frappe. */
  const repos=calme*(1-doux(abs(m.tailSweep||0))),onde=.56+.39*sin(D.pause);
  for(let i=0;i<n;i++){const r=T[i].rotation;
   lateral=S.ondes[i]+=(lateral-S.ondes[i])*alpha;
   vertical=S.choc[i]+=(vertical-S.choc[i])*alpha;
   const chute=vertical<0?1-k*(1-amplitude):1;
   r.x+=-ba*cos(DPI*(S.u-.15-i*.055))*(1-.05*i)+vertical*suivi*chute+.025*eti-.012*fa*(i<4?1:0);
   if(repos){
    const axe=(m.ix||0)*(.28+i*.05)+(m.tailSweep||0)*(.075+.013*i);
    const q=D.queue-i*.43;
    r.y+=repos*(axe-r.y+R.sol*(.038+.024*i)*(onde*sin(q)+.19*sin(2*q+D.pause)));
   }
   r.y+=lateral*(.78+.08*i)*suivi+(1-repos)*sq*(.022+.013*i)*sin(t*S.qf+ph*1.7-i*.5)+deltaX*(.28+i*.05);
   r.x+=deltaAbs*.09;
   if(i>2)r.x-=amplitude*sq*.012*i*sin(t*S.qf*.5+ph-i*.4)}
  if(S.ailes)ailes(m,S,k,air,br*ab,max(0,sin(.68*t+ph))**10*k,ouv+eti*1.3+.3*k*borne(-bx*2.2-.25,0,1),ret*k);
  /* pattes : traînent en vol, se tendent pour se poser, amortissent, portent le poids */
  const j=.17*am*air*cos(DPI*(S.u-.2)),mou=max(0,-x[0])*1.6+.5*abs(cf)+.12*fa;
  /* Le jarret chargé se plie, la hanche s'abaisse. Les deux segments
     mesurent .50 et .53 en Y, le coude est déporté de .20 vers l'avant. */
  const gauche=max(0,-charge)*calme,droite=max(0,charge)*calme;
  O.lL.rx=air*(.3+vit)+j-.95*B-.10*gauche-mou*.4;O.lR.rx=air*(.24+vit)+j*.8-.95*B-.10*droite-mou*.4;
  O.lL.py=-gauche*(.039+.005*gauche);O.lR.py=-droite*(.039+.005*droite);
  O.aL.rx=air*.16+j*.7-.55*B-mou*.35-.105*(sf<0?pat:0);O.aR.rx=air*.1+j*.6-.55*B-mou*.35-.105*(sf>0?pat:0);
  O.aL.rz=O.aR.rz=(-ob.px/1.15-ob.rz)*(1-air);
  if(K.length>3){K[0].rx=-.75*B+mou*.75-.59*(sf<0?pat:0);K[1].rx=-.75*B+mou*.75-.59*(sf>0?pat:0);K[2].rx=-.6*B+j+mou*.8+.195*gauche;K[3].rx=-.6*B+j+mou*.8+.195*droite}
  if(K.length>3&&S.pattes){
   const poids=calme*(1-doux(abs(cf)*5+abs(cc)*5));
   if(poids>0)Q[2].setFromEuler(angleAppui.set(ob.rx,ob.ry,ob.rz)).invert();
   appui(m,m.armL,O.aL,K[0],poids*(sf<0?1-pat:1));
   appui(m,m.armR,O.aR,K[1],poids*(sf>0?1-pat:1));
  }
 }else if(hum){
  /* humains : contre-balancement des épaules, bras en retard, appui, réaction au coup */
  ob.ry+=.2*look*R.sol*(1-air);const lo=(-ob.px/1.05-ob.rz)*(1-air);
  O.lL.rz=O.lR.rz=lo;O.lL.rx=-.05*max(0,ap)-ob.rx*(1-air);O.lR.rx=-.05*max(0,-ap)-ob.rx*(1-air);
  if(K.length>3&&m.hum){K[2].rx=.1*max(0,ap)+max(0,-x[0])*1.2;K[3].rx=.1*max(0,-ap)+max(0,-x[0])*1.2}
  O.aL.rx=-ret*.45*R.suivi-.05*elan+1.2*cf2+.085*br*ab*R.sol+.04*aps;O.aR.rx=-ret*.25*R.suivi-.04*elan+cf2+.065*br*ab*R.sol-.05*aps;
  O.aL.rz=-.04*br*ab*R.sol-.05*aps-.6*cc-.25*air;O.aR.rz=.04*br*ab*R.sol-.05*aps-.6*cc+.25*air;
  oh.rx=hoch*.8-ret*.4*R.suivi+.9*cf2+.16*fa-ob.rx*.5;oh.ry=.75*look+.3*vir-S.ep*.8;oh.rz=.06*aps+.6*cc;
  if(S.ennemi){
   /* Le regard guide le torse, puis l'épaule et la main cèdent au poids
      de l'arme. Un choc se propage même quand les gestes de repos cessent. */
   const D=S.repos,libre=S.ca*k*(1-doux(3*max(abs(bx),abs(m.armR.rotation.x),abs(m.armL.rotation.x))));
   const h=dv/S.lourd,main=1-exp(-h*6),sol=libre*R.sol;
   if(saut)D.epaule=D.bras=D.torse=D.recul=0;
   D.torse+=(look-D.torse)*(1-exp(-h*5));
   D.epaule+=(aps-D.epaule)*(1-exp(-h*9));
   D.bras+=(D.epaule-D.bras)*main;
   D.recul+=(cc-D.recul)*main;
   const retard=(D.epaule-D.bras)*libre,onde=(D.retard-br)*sol;
   const recul=borne((cc-D.recul)*R.suivi,-.22,.22);
   ob.ry+=libre*(.22*D.torse-.2*look+.04*D.epaule);
   ob.rx-=.022*D.retard*sol;
   oh.ry+=libre*.23*(look-D.torse);
   oh.rz+=.058*retard-.35*recul;
   O.aL.rx+=.10*onde+.11*retard+.24*recul;
   O.aR.rx+=.068*onde-.16*retard-.32*recul;
   O.aL.rz+=.08*retard+.42*recul;
   O.aR.rz+=.08*retard+.42*recul;
   if(m.hum&&K.length>=2){
    K[0].rx-=.07*retard+.045*onde;
    K[1].rx+=.11*retard-.033*onde;
   }
  }
  const T=m.tsg;for(let i=0;i<T.length;i++)T[i].rotation.x+=-.05*S.vf*.3+.1*ret;                    /* cape */
 }else if(S.ailes)ailes(m,S,k,air,br,0,0,0);
 if(S.plat&&!hum){N[0].rotation.x+=-ret*.2+.7*cf-lev*.6;oh.rx=.5*cf2+hoch*.8-lev*.4;oh.ry=.5*look}
}

/* ---------- coup reçu : la réaction part du côté d'où vient le coup ---------- */
VM.coup=(m,A)=>{
 if(VM.actif&&m&&m._tiV&&window.TitansAAA3D&&TitansAAA3D.choc)try{return TitansAAA3D.choc(m,A)}catch(e){return}
 const S=m&&m.vm;if(!VM.actif||!S||S.titan)return;
 try{let x=0,z=1,f=.45;
  if(A&&A.m&&A.m.outer&&A.m!==m){V3.copy(A.m.outer.position);V3.sub(m.outer.position);const a=m.outer.rotation.y,l=Math.hypot(V3.x,V3.z)||1,dx=V3.x/l,dz=V3.z/l;x=dx*cos(a)-dz*sin(a);z=dx*sin(a)+dz*cos(a);f=1}
  f*=R.coup*(CALME?.4:1)/Math.sqrt(S.lourd);S.v[4]=borne(S.v[4]-6*f*(abs(z)<.25?.25:z),-9,9);S.v[3]=borne(S.v[3]+5*f*x,-8,8);S.v[0]=max(S.v[0]-1.8*f,-3.2);S.v[8]=min(S.v[8]+7*f,10);S.x[2]=borne(S.x[2]+.18*x*f,-.8,.8);S.cp=.35}catch(e){panne(e)}
};
/* pas de course (runTo) ou de marche (carte) */
VM.pas=(m,f)=>{if(VM.actif&&m&&m.outer&&!m.fly)try{emet('vie:pas',m,borne((f||.7)*Math.sqrt(m.size||1),.2,1.6))}catch(e){}};
/* mort : les décalages s'effacent, les ailes et la queue suivent la chute avec retard (p : 0 à 1, durée inchangée) */
VM.mort=(m,p)=>{
 const S=m&&m.vm;if(!VM.actif||!S||S.titan)return;
 try{
  S.w=max(0,1-p/.3);if(p>=1){for(const n in S.O)remet(S.O[n]);S.K.forEach(remet)}
  if(!S.drag)return;
  const a=doux(p/.45),b=borne((p-.4)/.6,0,1),r=m.wingR.rotation,l=m.wingL.rotation;
  if(!S.mx)S.mx=[r.x,r.y,l.x,l.y];const M=S.mx;if(p>=1)S.mx=null;
  if(S.ailes){r.x=M[0]+(-.25-M[0])*a;l.x=M[2]+(-.25-M[2])*a;r.y=M[1]+(-.5-M[1])*a;l.y=M[3]+(.5-M[3])*a;
   const q=sin(PI*b)*(1-.35*b);r.z+=.55*q;l.z-=.2*q;if(m.vdR)m.vdR.rotation.set(0,-.5*q,0);if(m.vdL)m.vdL.rotation.set(0,-.3*q,0)}   /* l'aile du dessus traîne en l'air */
  for(let i=0;i<m.tsg.length;i++){const g=m.tsg[i].rotation;g.x+=.07*sin(PI*borne(b*1.25-i*.03,0,1));g.y*=.96}
  m.head.rotation.x-=.3*sin(PI*b);
 }catch(e){panne(e)}
};
/* corps au sol : un petit rebond d'un demi-temps, sans rien retarder */
VM.sol=(m,tw)=>{
 const S=m&&m.vm;if(!VM.actif||!S||S.titan||!tw)return;
 try{const i=S.O.inner;S.w=1;const T=S.drag?m.tsg.map(g=>g.rotation.x):null,z=S.ailes?m.wingR.rotation.z:0;
  tw(520,p=>{const q=(1-p)*(1-p);i.sq=-.075*R.sq*q*cos(p*11)*(p<.04?p/.04:1);
   if(T)for(let j=2;j<T.length;j++)m.tsg[j].rotation.x=T[j]+.035*q*sin(p*12-j*.3)*min(1,p*8);
   if(S.ailes&&S.drag)m.wingR.rotation.z=z-.16*doux(p*2.2);
   if(p>=1){i.sq=0;S.w=0}},q=>q)}catch(e){panne(e)}
};

/* ---------- doigts d'aile : les modèles n'ont que la main (wing.h) ; on ajoute un os au milieu des doigts, dont les sommets
   du bout prennent une part progressive. Mêmes sommets, même matière, même texture d'os (16 × 16 avant comme après).
   Appelée par creatures.js avant de créer la peau ; e = modèle partagé, préparé une seule fois. ---------- */
const COTE=['R','L'];
VM.doigts=(m,e,os,inv)=>{
 if(!VM.actif||e.vieD===0)return;
 try{
  if(!e.vieD){if(e.geo){e.vieD=0;return}e.vieD=prepare(e)||0;if(!e.vieD)return;VM.stats.doigts++}
  for(let i=0;i<2;i++){const D=e.vieD[i],h=os[D.h],o=new THREE.Group();o.position.set(D.x,D.y,0);h.add(o);m['vd'+COTE[i]]=o;os[D.n]=o;inv[D.n]=D.inv.clone();m.vdB=D.bloc}
 }catch(x){console.warn('vie_mouvement.js : doigts',x);e.vieD=e.vieD||0}
};
/* Une douzaine de modèles ont l'aile liée d'un seul bloc (rien sur la main) : l'os part alors de l'aile entière et joue aussi
   le poignet (bloc). Aile sans sommets à elle, ou main tournée autrement : modèle laissé tel quel. */
function etendue(g,h,un,M,P){
 const X=[],n=g.p.length/3;
 for(let i=0;i<n;i++){let w=0;for(let q=0;q<4;q++)if(g.j[i*4+q]===h)w+=g.w[i*4+q];if(w<un*.5)continue;P.fromArray(g.p,i*3).applyMatrix4(M);X.push(P.x)}
 if(X.length<40)return null;X.sort((a,b)=>a-b);const a=X[(X.length*.03)|0],b=X[(X.length*.97)|0];return b-a>.2&&b>.3?[max(a,0),b]:null;
}
function prepare(e){
 const g=e.g,n=g.p.length/3,out=[],P=new THREE.Vector3(),M=new THREE.Matrix4(),nb=e.os.length,J=g.j.slice(),W=g.w.slice(),un=g.w.nz?255:1;
 if(J.length!==n*4||(g.w.nz&&!(g.w instanceof Uint8Array)))return null;
 for(let c=0;c<2;c++){
  let h=e.os.indexOf('wing'+COTE[c]+'.h'),bloc=0,E=null;if(h<0)return null;
  E=etendue(g,h,un,M.fromArray(e.ibm,h*16),P);
  if(!E){h=e.os.indexOf('wing'+COTE[c]+'/0');if(h<0)return null;bloc=1;E=etendue(g,h,un,M.fromArray(e.ibm,h*16),P);if(!E)return null}
  if(c&&bloc!==out[0].bloc)return null;
  const L=E[1]-E[0],a=E[0]+L*(bloc?.12:.2),b=E[0]+L*.92,px=E[0]+L*(bloc?.3:.38),nv=nb+c;let sy=0,ny=0;
  for(let i=0;i<n;i++){
   let qh=-1;for(let q=0;q<4;q++)if(g.j[i*4+q]===h&&g.w[i*4+q]>0&&(qh<0||g.w[i*4+q]>g.w[i*4+qh]))qh=q;if(qh<0)continue;
   P.fromArray(g.p,i*3).applyMatrix4(M);const f=doux((P.x-a)/(b-a));if(!(f>0))continue;
   if(abs(P.x-px)<L*.12){sy+=P.y;ny++}
   let ql=-1;for(let q=0;q<4;q++)if(q!==qh&&(ql<0||W[i*4+q]<W[i*4+ql]))ql=q;           /* place la moins utile */
   const tot=W[i*4+qh]+W[i*4+ql],x=g.w.nz?Math.round(W[i*4+qh]*f):W[i*4+qh]*f;
   J[i*4+ql]=nv;W[i*4+ql]=x;W[i*4+qh]=tot-x;
  }
  const y=ny?sy/ny:0;
  out.push({h,n:nv,x:px,y,bloc,inv:new THREE.Matrix4().makeTranslation(-px,-y,0).multiply(M)});
 }
 W.nz=g.w.nz;g.j=J;g.w=W;return out;
}
})();
