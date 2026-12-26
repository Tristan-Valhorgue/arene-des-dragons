/* vie_scene.js — rythme et mise en scène (window.VieScene). AFFICHAGE SEUL : aucune règle, aucun tirage du combat, aucun délai du jeu.
   Entrée     : les deux camps arrivent avec du poids, caméra au ras du sol, rugissement du plus grand. Un toucher la passe.
   Souffle    : avant un ultime, le premier battement de ultIntro devient un silence (évènement 'vie:silence').
   Dernier coup : vaincu puis vainqueur, ralenti bref rattrapé aussitôt (durée totale inchangée).
   Fin        : gestes des vainqueurs, poussière qui retombe.
   Attente    : regard vers le coup, recul quand un allié tombe, menace quand l'ennemi faiblit.
   Passage    : voile bref entre deux écrans.  Terrain : traces qui restent tout le combat (une seule maille).
   Exclus : Raid et Campagne de guilde (traités ailleurs), Titans, Prologue ; Histoire à deux : ni entrée ni caméra.
   ?vie=0 coupe tout. prefers-reduced-motion : aucune caméra, voile léger. */
(function(){
'use strict';
var REG={
 long:2060,        // entrée complète, en ms à ×1 (le jeu rend la main à 2 200)
 court:1080,       // entrée courte : ×2, ×3, étape déjà gagnée ou déjà jouée, cinématiques courtes
 coupe:900,        // passage d'un camp à l'autre dans l'entrée complète
 toucher:300,      // avant ce délai un toucher ne passe pas l'entrée (le doigt qui vient de lancer le combat)
 vaincu:[1180,1500],vainqueur:1150,lache:750, // (un seul vaincu, plusieurs d'un coup) ; dernier coup : fin du plan 1, fin du plan 2, retour
 lent:.34,lentMs:240,rattrape:1.42,         // ralenti : vitesse, durée ; puis vitesse de rattrapage
 traces:[8,14,26], // plafond des traces au sol selon QL
 trois4:[.5,.86,.62],  // plan du vainqueur : direction de la caméra (x vers l’ennemi, z vers nous), levée des ailes
 usure:[3,5,8]     // traces anciennes posées au départ
};
var W=typeof window!=='undefined'?window:{},NON=/[?&]vie=0/.test((W.location&&W.location.search)||'');
var J=null,ko=0,g=null,ex=null,PI=Math.PI;
var RM=!!(W.matchMedia&&W.matchMedia('(prefers-reduced-motion: reduce)').matches);
var now=function(){return performance.now()};
var bor=function(x,a,b){return x<a?a:x>b?b:x},dx=function(a,b,x){x=bor((x-a)/(b-a),0,1);return x*x*(3-2*x)};
var nang=function(a){a=a%(2*PI);return a>PI?a-2*PI:a<-PI?a+2*PI:a};
/* hasard à part : jamais Math.random (les contrôles à hasard figé et les parties à plusieurs restent identiques) */
var GR=1;function alea(){GR=(GR*1664525+1013904223)>>>0;return GR/4294967296}
function graine(s){var h=2166136261;s=String(s);for(var i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);GR=h>>>0||1}
/* évènements pour vie_son.js. Renvoie faux si l'écouteur a appelé preventDefault() : il joue lui-même le son. */
function emet(nom,d){try{d=d||{};d.nom=nom;return W.dispatchEvent(new CustomEvent('vie:temps',{detail:d,cancelable:true}))}catch(e){return true}}
function panne(e,ou){ko=1;try{console.warn('vie_scene.js ('+ou+') arrêté :',e)}catch(x){}try{range()}catch(x){}}
function range(){TEMPO.t=-1;SF.u=null;if(E.on)finEntree(true);F.on=0;K.w=0;V.t=-1;corps('vie-entree',0);corps('vie-fin',0);corps('vie-coup',0);if(g)for(var i=0;i<g.units.length;i++){var m=g.units[i].m,v=m&&m._vs;if(v&&v.fz&&m.fig){m.fig.position.z=0;v.fz=0}}if(SOL.o)SOL.o.visible=false}
function corps(c,on){var b=document.body;if(b&&b.classList)b.classList[on?'add':'remove'](c)}
var actif=function(){return !NON&&!ko&&!!J};

/* ---------- état ---------- */
function etat(u){var m=u.m;return m._vs||(m._vs={hp:u.hp,dead:!!u.dead,touche:0,sq:0,pas:0,ar:0,c:0,H:0,sx:0,sz:0,h:0,rt:-9e9,rf:0,men:0,reg:0,ang:0,calme:0,fz:0,fin:0})}
var humain=function(u){return !!(u.tpl&&u.tpl.look&&u.tpl.look.k==='human')};
/* sans ailes (humains, loups, crabes, serpents, dragons de roche) : on arrive à pied, on ne tombe pas du ciel */
var AILES=/^(chauvesouris|manticore)$/;
var apied=function(u){var L=u.tpl&&u.tpl.look;return !!L&&(L.k==='human'||L.k==='serpent'||L.wing==='none'||!!L.nw||(L.k==='beast'||L.k==='mob')&&!L.wing&&!L.fly&&!AILES.test(u.tpl.id))};
/* plantés dans le sol (tentacules, pinces, geysers, têtes d'hydre) : ils en sortent */
var plante=function(u){var L=u.tpl&&u.tpl.look;return !!L&&(!!L.ctF||!!L.vcF&&L.vcF!=='aile'||/_tete$|^dj_thalassor/.test(u.tpl.id))};
var ech=function(u){return Math.max(.6,(u.m.size||.95)/.95)};
function vide(){CA.c=0;TE.o=0;corps('vie-ko',0);E.on=0;E.dep=E.chef=null;F.on=0;F.t=0;F.u=F.k=null;F.lib=0;K.w=0;V.t=-1;V.h=null;TEMPO.t=-1;TEMPO.d=0;SF.u=null;FR.u=null;FR.t=-9e9;corps('vie-entree',0);corps('vie-fin',0);corps('vie-coup',0)}
/* on quitte le combat (même en pleine entrée) : rien ne reste, ni fiches masquées ni combattants retenus */
function sortie(){vide();g=null;if(SOL.o)SOL.o.visible=false}
function debut(G){
 vide();g=G;
 var k=G.kind;ex={guilde:k==='raid'||k==='gcamp',tit:k==='tit',pro:k==='prologue',h2:k==='h2',pvp:G.mode==='pvp'};
 graine([G.env,G.stage,G.fl,k].join('|'));sol(G);
}
var FR={u:null,t:-9e9};

/* ---------- caméra : une couche posée par-dessus celle du jeu (reculCam, T3.foc) sans jamais y écrire ---------- */
var K={w:0,v:{x:0,y:0,z:0},l:{x:0,y:0,z:0}};
function pose(cam,look){var w=K.w;if(!(w>0))return;w=w>1?1:w;
 cam.x+=(K.v.x-cam.x)*w;cam.y+=(K.v.y-cam.y)*w;cam.z+=(K.v.z-cam.z)*w;look.x+=(K.l.x-look.x)*w;look.y+=(K.l.y-look.y)*w;look.z+=(K.l.z-look.z)*w}
/* cadrage calculé : on recule juste assez pour que tout le monde tienne, têtes comprises, sous les bandeaux du haut et au-dessus
   du bas de l'écran. sx, cz : direction de la caméra depuis le centre ; yc : sa hauteur ; ha : haut permis (−1 bas … 1 haut).
   Calculé une fois par plan (CA garde la distance et la hauteur du regard) : ensuite le plan ne fait que glisser. */
var CA={c:0,d:0,ly:0},PX=[],PZ=[],PH=[],PL_=[],np=0;
function point(u,p,ta){var s=ech(u);PX[np]=p.x;PZ[np]=p.z;PH[np]=Math.min(9,(u.tpl.look&&u.tpl.look.k==='beast'&&apied(u)?2.1:3.15)*s*Math.max(.55,Math.min(1.6,u.m.hk||1)));PL_[np]=ta*s;np++}
function cale(cx,cz,sx,sz,yc,ha,dm,dM,bas){
 var c=J.T3.camera,ta=.554,as=c.aspect||1.7,V=c.view,dec=V&&V.enabled&&V.fullHeight?2*V.offsetY/V.fullHeight:0,d,ly=1.6,i,j;bas=bas||-.86;
 for(d=dm;d<dM;d+=.4){
  var fx=-sx,fz=-sz,vy=(yc-ly);
  for(j=0;j<3;j++){                                              // le regard monte ou descend jusqu'à centrer le groupe dans la bande libre
   var D=Math.hypot(sx,sz)*d,n=Math.hypot(D,ly-yc),fh=D/n,fv=(ly-yc)/n,ux=fx/Math.hypot(fx,fz),uz=fz/Math.hypot(fx,fz),hi=-9,lo=9,la=0;
   for(i=0;i<np;i++){var rx=PX[i]-(cx+sx*d),rz=PZ[i]-(cz+sz*d),av=rx*ux+rz*uz,co=rx*-uz+rz*ux;
    var z=Math.max(.6,av*fh+(0-yc)*fv),y=(-av*fv+(0-yc)*fh)/z/ta+dec;if(y<lo)lo=y;
    z=Math.max(.6,av*fh+(PH[i]-yc)*fv);y=(-av*fv+(PH[i]-yc)*fh)/z/ta+dec;if(y>hi)hi=y;
    z=Math.max(.6,av);y=(Math.abs(co)+PL_[i])/z/(ta*as);if(y>la)la=y}
   ly+=((hi+lo)/2-(ha+bas)/2)*ta*n}
  if(hi-lo<=ha-bas&&la<=.94)break}
 CA.d=d;CA.ly=ly}
/* plan d'un camp, au ras du sol. av = avance du travelling 0..1 */
function planCamp(t,av){
 var x0=1e9,x1=-1e9,z1=-1e9,H=1,n=0,U=g.units,i,u,p,s,cle=t+1,c=J.T3.camera;
 np=0;for(i=0;i<U.length;i++){u=U[i];if(u.team!==t||u.dead||!u.m||!u.m.home)continue;p=u.m.home;s=ech(u);x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z1=Math.max(z1,p.z);H=Math.max(H,s);point(u,p,1.35);n++}
 if(!n)return 0;
 var cx=(x0+x1)/2,sg=cx<0?-1:1,yc=1.05+.12*H,sx=-sg*.36,sz=.93;
 if(CA.c!==cle){CA.c=cle;cale(cx,z1,sx,sz,yc,(c.aspect||1.7)>2?.3:.38,5.5,17)}
 var d=CA.d*(1.06-.08*av);K.l.x=cx;K.l.y=CA.ly;K.l.z=z1;K.v.x=cx+sx*d+sg*.5*av;K.v.y=yc;K.v.z=z1+sz*d;
 var r=Math.hypot(K.v.x,K.v.z),R=FERME.test(J.T3.envName||'')?18.5:21;if(r>R){K.v.x*=R/r;K.v.z*=R/r}
 return 1}
var FERME=/^(caverne|donjon)/;
/* plan d'un seul combattant ; bas : 1 contre-plongée (vainqueur), 0 regard posé (vaincu) */
function planUn(u,bas,av){
 var p=u.m.outer.position,h=u.m.home||p,s=ech(u),sg=h.x<0?-1:1,ar=h.z<1.5&&!bas?1:0,sx=-sg*(bas?REG.trois4[0]:.3),sz=bas?REG.trois4[1]:.95,yc=bas?.95+.12*s:1.9+1.5*ar+.35*s,cle=u.uid+bas;
 if(CA.c!==cle){CA.c=cle;np=0;point(u,h,bas?1.9:2.1);cale(h.x,h.z,sx,sz,yc,bas?.62:.45,bas?5:4.6,14,bas?-.72:-.5)}
 var d=CA.d*(1.05-.09*av)+ar*.8;
 K.l.x=p.x;K.l.y=CA.ly+(bas?Math.max(0,p.y)*.6:0);K.l.z=p.z;K.v.x=p.x+sx*d;K.v.y=yc;K.v.z=p.z+sz*d}

/* ---------- 1. entrée de combat ---------- */
var E={on:0,t:0,T:0,k:1,t0:-1,tE:0,court:0,cam:0,dep:null,chef:null,n:0,cri:0,passe:0},VUS={};
function dejaVu(G){
 var c=[G.kind||'',G.cavC,G.cavI,G.stage,G.fl,G.ti,G.tmi,G.evtId,G.xd&&G.xd.id].join('|'),v=VUS[c];VUS[c]=1;
 return !!v||(!G.kind&&G.mode==='solo'&&G.stage>0&&J.SV&&G.stage<=(J.SV.stage|0))||(G.kind==='dj'&&G.fl<=((J.SV&&J.SV.dj)|0))}
function entree(){
 if(!actif())return false;
 try{
  var G=J.G,T3=J.T3;if(!G||!T3||!G.units||!G.units.length)return false;
  debut(G);if(ex.guilde||ex.tit||ex.pro||ex.h2||G.auto)return false;
  for(var q=0;q<G.units.length;q++)if(!G.units[q].m||!G.units[q].m.home)return false;
  E.court=(J.speed>1||J.SV&&J.SV.cine===false||RM||dejaVu(G))?1:0;
  CA.c=0;E.on=1;E.t=0;E.t0=-1;E.tE=now();E.T=E.court?REG.court:REG.long;E.k=1;E.dep=null;E.passe=0;E.cri=0;E.n=0;E.cam=!RM&&!W.__cap;
  E.moi=G.mode==='pvp'?(G.me|0):0;T3.introK=0;cadence(G);
  for(var i=0;i<G.units.length;i++)place(G.units[i],0);
  if(E.cam)corps('vie-entree',1);
  emet('entree',{court:!!E.court,env:String(G.env||'')});return true
 }catch(e){panne(e,'entrée');return false}}
/* heure de contact et façon d'arriver de chacun : les dragons plongent, les autres marchent, le plus grand arrive le dernier */
function cadence(G){
 var U=G.units,ch=null,i,u,v,n=[0,0],nb=[0,0];
 for(i=0;i<U.length;i++)nb[U[i].team?1:0]++;
 for(i=0;i<U.length;i++){u=U[i];if(u.team!==E.moi&&(!ch||(u.giant?9:u.boss?4:0)+ech(u)>(ch.giant?9:ch.boss?4:0)+ech(ch)))ch=u}
 E.chef=ch;E.muet=!!(ch&&ch.boss&&g&&g.kind==='cav'&&(g.ct||g.vc));   // Côte et Volcan : leur présentation du boss a déjà son cri
 for(i=0;i<U.length;i++){u=U[i];v=etat(u);var t=u.team?1:0,j=n[t]++,pas=Math.min(65,300/nb[t]),lui=u.team===E.moi;
  v.touche=0;v.pas=0;v.sq=-1;v.h=0;v.ar=plante(u)?2:apied(u)?1:0;v.lourd=u===ch||ech(u)>1.35?1:0;
  v.c=E.court?(u===ch?520:290+(lui?0:60)+j*pas*.7):(lui?400+j*pas:u===ch?1330:1010+j*pas);
  v.d=v.ar?(v.lourd?760:620):(v.lourd?520:560);if(E.court)v.d*=.85;
  if(v.ar>1)v.sx=v.sz=0;else{v.sx=(t?1:-1)*(v.ar?4.3:v.lourd?2.4:6.6);v.sz=v.ar?-.7:-3.1}v.H=v.ar?0:v.lourd?9:7.6;v.pl=v.ar===1?enjambee(u.m):0}
}
/* position d'un combattant à l'instant e de l'entrée (une seule formule : on peut sauter à la fin quand on veut) */
function place(u,e){
 var m=u.m,v=etat(u),o=m.outer,h=m.home,p=bor((e-(v.c-v.d))/v.d,0,1),r=1-p;
 if(v.ar>1){                                                    // sort de terre : lent, puis d'un coup, et se tasse
  var y2=p*p*(3-2*p);o.position.set(h.x,h.y-3.4*ech(u)*Math.max(1,m.hk||1)*(1-y2),h.z);o.rotation.y=m.ry;
  if(p>0&&p<1&&(p*5|0)>v.pas){v.pas=p*5|0;poussiere(h.x+(alea()-.5),.1,h.z+(alea()-.5),2,1.1*ech(u),COUL.pous);if(v.lourd)J.shake(90)}
 }else if(v.ar){                                               // marche : pas lourds, puis il se tourne vers l'adversaire
  var q=1-r*r*(1+.4*p),D=Math.hypot(v.sx,v.sz),ph=q*D/(v.pl||(v.lourd?.8:.59));
  o.position.set(h.x+v.sx*(1-q),h.y,h.z+v.sz*(1-q));
  var cap=Math.atan2(-v.sx,-v.sz);o.rotation.y=cap+nang(m.ry-cap)*dx(.7,1,p);
  if(J.gait)J.gait(m,ph*PI,p>=1?0:Math.min(1,r*5));
  m.body.rotation.x=.13*Math.min(1,r*4);
  if(p>0&&p<1&&Math.floor(ph)>v.pas){v.pas=Math.floor(ph);poussiere(o.position.x,.12,o.position.z,1,.7*ech(u),COUL.pous);if(v.lourd){J.shake(90);emet('atterrissage',{x:o.position.x,force:.35,pas:1})}}
  if(p>=1)m.inner.position.y=0
 }else{                                                        // plongée : freinage ailes ouvertes pour les légers, chute franche pour les lourds
  var f=v.lourd?.12:.62,y=v.H*((1-f)*(1-Math.pow(p,1.7))+f*r*r),q2=1-r*r;
  o.position.set(h.x+v.sx*(1-q2),h.y+y,h.z+v.sz*(1-q2));
  o.rotation.y=m.ry;m.fly=p<.93?1:0;
  m.body.rotation.x=p<1?.5*r-.34*Math.sin(PI*p*p*p):0
 }
 if(m.vsAn===undefined)m.vsAn=anneau(m);if(m.vsAn)m.vsAn.position.y=.04-(o.position.y-h.y);   // le cercle de l'équipe reste au sol
 if(p>=1&&!v.touche){v.touche=1;v.sq=e;if(!E.passe)contact(u,v)}
}
/* longueur d'un pas : une jambe qui balance de 0,6 radian de part et d'autre avance d'environ 1,35 fois la hauteur de la hanche ; le pied reste ainsi posé là où il touche.
   Sans hanche lisible (bêtes d'un seul bloc), on garde un pas moyen : seul le petit sautillement se voit. */
function enjambee(m){
 try{if(!m.legL||!m.legL.getWorldPosition)return 0;var a=m.legL.getWorldPosition(new THREE.Vector3()).y,b=m.outer.getWorldPosition(new THREE.Vector3()).y,h=a-b;return h>.35&&h<2?Math.max(.8,h*1.35):0}catch(e){return 0}}
function anneau(m){for(var i=0,L=m.outer.children||[];i<L.length;i++)if(L[i].geometry&&L[i].geometry.type==='RingGeometry')return L[i];return null}
function contact(u,v){
 var p=u.m.home,s=ech(u);
 poussiere(p.x,.2,p.z,v.lourd?5:2,(v.lourd?1.9:1.15)*s,COUL.pous);
 trace(p.x,p.z,v.ar?2:v.lourd?0:1,(v.lourd?3.6:2.6)*s,v.lourd?.8:.6,COUL.terre);
 if(v.lourd){J.shake(u.giant?460:240);J.ringFx(p,'#d9cdb8',u.giant?7:4,460)}else if(!E.n++)J.shake(110);
 emet('atterrissage',{x:p.x,force:bor(.3+.35*(s-.6)+(v.lourd?.25:0),.2,1),camp:u.team})}
/* cri : on se ramasse d'abord, puis on se dresse, gueule ouverte, et on retombe */
function cri(q){return q<=0||q>=1?0:q<.2?-.4*Math.sin(PI*q/.2):q<.42?dx(.2,.42,q):q<.72?1:1-dx(.72,1,q)}
function rugit(u,k,t){
 var m=u.m,h=k>0?k:0,i,n=m.nsg&&!m.djAnim?m.nsg.length:0;                       // djAnim ne repose ni le cou ni la tête : y ajouter s'accumulerait
 if(m.jaw){m.jaw.motion=(m.jaw.motion||0)+1;m.jaw.rotation.x=.6*h}
 m.body.rotation.x=-.38*k;m.body.position.y+=.07*k;
 for(i=0;i<n;i++)m.nsg[i].rotation.x-=.11*k;
 if(n){m.head.rotation.z+=Math.sin(t*47)*.022*h;if(m.ch)m.ch.scale.x+=.05*h}
 if(humain(u)){if(m.armR)m.armR.rotation.x=-2.1*h;if(m.armL)m.armL.rotation.x=-1.5*h}else ouvre(m,.92*h,.62)}
/* ouvre les ailes de la part o (0 : telles que le jeu les a posées) ; idleAnim les repose à chaque image, rien ne s'accumule */
function ouvre(m,o,lev){
 if(!(o>.001)||!m.wingR||!m.wingL||!m.wh||!m.wh[0])return;var a=m.wingR.rotation,b=m.wingL.rotation;
 a.y+=(-.14-a.y)*o;a.z+=(lev-a.z)*o;b.y+=(.14-b.y)*o;b.z+=(-lev-b.z)*o;m.wh[0].rotation.z*=1-o;m.wh[1].rotation.z*=1-o}
function entreeImage(t,cam,look){
 var n=now(),G=g,U=G.units,i,u,v;
 if(E.t0<0){                                                   // première image : la construction du décor a pu prendre du temps, on le rattrape
  E.t0=n;var R=2140/(J.speed||1)-(n-E.tE);if(!E.court&&R<REG.long/(J.speed||1)){if(R>1500)E.k=REG.long/R;else{E.court=1;E.T=REG.court;cadence(G);for(i=0;i<U.length;i++)place(U[i],0)}}
  if(E.court)E.k=Math.max(E.k,J.speed||1,R>250?REG.court/R:4)}
 E.t=(n-E.t0)*E.k;
 if(G.active||G.over||G.waving||E.passe)E.t=E.T;              // le jeu a pris la main (ou le joueur a touché l'écran) : tout est en place
 if(E.t>=E.T){finEntree(false);return}
 for(i=0;i<U.length;i++){u=U[i];if(!u.m||u.dead)continue;place(u,E.t);v=u.m._vs;
  if(v.sq>=0){var a=(E.t-v.sq)/300,s=a<1?(W.VieMouv?.5:1)*Math.sin(PI*Math.pow(a,.7))*(1-a*.4)*(v.lourd?1:.7):0;u.m.inner.scale.set(1+.1*s,1-.17*s,1+.1*s);if(a>=1)v.sq=-1}}
 u=E.chef;
 if(u&&u.m){var c0=u.m._vs.c+90,q=(E.t-c0)/(E.court?470:560);
  if(q>0&&q<1){if(!E.cri&&q>.2){E.cri=1;J.shake(200);if(!E.muet&&emet('rugissement',{x:u.m.home.x,force:bor(.5+.3*ech(u),.5,1),camp:u.team}))J.sfx('ult')}rugit(u,cri(q),t)}
  else if(q>=1&&E.cri===1){E.cri=2;repose(u)}}
 if(E.cam&&cam){
  if(E.court){var w=.62*(1-dx(E.T*.42,E.T,E.t));K.w=planCamp(1-E.moi,E.t/E.T)?w:0}
  else{var b=E.t>=REG.coupe,av=b?(E.t-REG.coupe)/(E.T-REG.coupe):E.t/REG.coupe;K.w=planCamp(b?1-E.moi:E.moi,av)?1-dx(1620,E.T,E.t):0}
  pose(cam,look)}
}
function repose(u){var m=u.m;if(m.jaw)m.jaw.rotation.x=0;m.body.rotation.x=0;if(m.armR)m.armR.rotation.x=0;if(m.armL)m.armL.rotation.x=0}
function finEntree(brut){
 E.on=0;K.w=0;corps('vie-entree',0);var U=g?g.units:[],i,u;
 for(i=0;i<U.length;i++){u=U[i];var m=u.m;if(!m||!m.home)continue;m.outer.position.copy(m.home);if(m.vsAn)m.vsAn.position.y=.04;m.outer.rotation.y=m.ry;m.fly=0;m.inner.scale.set(1,1,1);m.inner.position.y=0;repose(u);
  if(apied(u)&&J.gait)J.gait(m,0,0);if(m._vs)m._vs.touche=1}
 var d=E.dep;E.dep=null;
 // combat seul, sans boss d'aventure (sa présentation est réglée sur l'heure) : l'entrée courte ou passée rend la main tout de suite
 if(d&&!brut&&g===J.G&&(E.court||E.passe)&&J.G.mode==='solo')setTimeout(d,0)}
/* fn : le départ du combat, qui ne se joue qu'une fois (le minuteur du jeu l'appelle de toute façon à 2 200 ms) */
function depart(fn){if(!actif()||!E.on||!g||g!==J.G)return;
 if(g.mode!=='solo'||ex.h2||ex.guilde)return;for(var i=0;i<g.units.length;i++)if(g.kind==='cav'&&g.units[i].boss)return;E.dep=fn}
function couvert(){return !!((W.CineAAA&&W.CineAAA.isActive&&W.CineAAA.isActive())||(W.Histoire&&W.Histoire.actif&&W.Histoire.actif())||(W.Scellement&&W.Scellement.actif))}
function passe(){if(F.on&&F.fin&&g&&g.over)F.vu=1;if(E.on&&now()-E.tE>REG.toucher&&!couvert())E.passe=1}

/* ---------- 2. souffle retenu : ouvre = le premier éclat de ultIntro, joué à la fin du premier battement (durée inchangée) ---------- */
var SF={u:null,t:0,ms:0};
function souffle(u,ms,fn){
 if(!actif()||!u||!u.m||!J.G||J.G.kind==='raid'||J.G.kind==='gcamp')return false;
 ms=ms/(J.speed>1?J.speed:1);var G=J.G;SF.u=u;SF.t=now();SF.ms=ms;
 try{W.dispatchEvent(new CustomEvent('vie:silence',{detail:{ms:ms,x:u.m.outer.position.x}}))}catch(e){}
 setTimeout(function(){if(J.G===G&&u.m)try{fn()}catch(e){console.warn('souffle',e)}},ms);return true}
function souffleImage(){
 var u=SF.u;if(!u)return;var q=(now()-SF.t)/SF.ms;if(q>=1.6||!u.m||u.dead||u.m.djAnim||!u.m.nsg){SF.u=null;return}
 var m=u.m,k=q<1?dx(0,.75,q):1-dx(1,1.6,q),i;             // le lanceur se tasse, tout le monde se fige vers lui
 m.body.position.y-=.16*k*(m.size||1);m.head.rotation.z*=1-k;for(i=0;i<m.nsg.length;i++)m.nsg[i].rotation.x+=.07*k;if(m.ch)m.ch.scale.y+=.05*k}

/* ---------- 3. K.-O. et dernier coup ---------- */
var F={on:0,t:0,u:null,k:null,fin:0,lib:0},TEMPO={t:-1,d:0};
/* multiplie le temps des animations de frame() ; le retard pris au ralenti est rendu juste après : total nul */
function tempo(dt){
 if(TEMPO.t<0||ko)return 1;TEMPO.t+=dt;
 if(TEMPO.t<=REG.lentMs){TEMPO.d+=dt*(1-REG.lent);return REG.lent}
 var x=Math.min(REG.rattrape-1,TEMPO.d/Math.max(1,dt));TEMPO.d-=x*dt;if(TEMPO.d<=.01)TEMPO.t=-1;return 1+x}
var revient=function(t){for(var i=0,U=g.units;i<U.length;i++)if(U[i].team===t&&U[i].dead&&U[i].ctRes===1&&!U[i].ctRev)return 1;return 0};   // noyés de la Côte : tombés, mais le ressac les ramène
function vivants(t){var n=0,U=g.units;for(var i=0;i<U.length;i++)if(U[i].team===t&&!U[i].dead)n++;return n}
function plusGros(t){var b=null,U=g.units;for(var i=0;i<U.length;i++){var u=U[i];if(u.team===t&&!u.dead&&u.m&&(!b||ech(u)>ech(b)))b=u}return b}
function tombe(u){
 var m=u.m,p=m.home||m.outer.position,U=g.units,n=now(),s=ech(u);
 for(var i=0;i<U.length;i++){var x=U[i];if(x===u||x.dead||!x.m||x.team!==u.team)continue;var v=etat(x),h=x.m.home||p;v.rt=n+70+22*Math.hypot(h.x-p.x,h.z-p.z);v.rf=1}
 trace(p.x,p.z,3,4*s,.85,COUL[u.tpl.el]||COUL.terre);
 if(vivants(u.team)||revient(u.team))emet('ko',{x:p.x,camp:u.team});else dernier(u)}
function dernier(u){
 var G=g,vague=G.mode==='solo'&&G.waves&&G.wave<G.waves.length-1&&u.team===1;
 emet('dernier-coup',{x:u.m.outer.position.x,camp:u.team,fin:!vague});
 if(ex.tit||ex.pro||ex.h2)return;
 var a=G.active;F.fin=vague?0:1;F.u=u;F.k=a&&a.team!==u.team&&!a.dead&&a.m?a:plusGros(1-u.team);
 F.cri=0;F.vu=0;F.tour=0;F.bref=E.court||J.speed>=2?1:0;F.n=0;for(var i=0,U=G.units;i<U.length;i++)if(U[i].team===u.team&&U[i].dead&&U[i].m&&U[i].m._vs&&now()-U[i].m._vs.td<900)F.n++;   // plusieurs d'un coup : le plan large du jeu les montre mieux
 F.v=REG.vaincu[F.n>1?1:0];F.t=0;F.lib=0;F.on=!RM&&!W.__cap&&J.SV&&J.SV.cine!==false?1:0;corps('vie-ko',F.fin&&F.on);
 if(!ex.pvp&&J.ts>=.9&&J.speed<2&&!W.__cap&&!RM){TEMPO.t=0;TEMPO.d=0}   // pas de ralenti si le jeu en joue déjà un, ni en ligne
}
function finImage(dt,cam,look){
 F.t+=dt*Math.min(2,J.speed||1);var t=F.t,u=F.u,k=F.k,li=1;
 if(F.fin&&!g.over&&(F.lib||vivants(u.team))){F.lib+=dt;li=1-dx(0,260,F.lib);if(li<=0){F.on=0;corps('vie-ko',0);K.w=0;corps('vie-fin',0);corps('vie-coup',0);return}}   // il s'est relevé : la caméra est rendue tout de suite
 if(!F.fin){if(t>1100||!u.m||F.n>1){F.on=0;K.w=0;corps('vie-fin',0);corps('vie-coup',0);return}planUn(u,0,bor(t/900,0,1));K.w=.5*dx(0,240,t)*(1-dx(600,1100,t));return pose(cam,look)}
 var fin=F.v+(k&&k.m&&!k.dead&&!F.bref?REG.vainqueur:0);corps('vie-coup',F.fin&&t<fin&&!F.vu);if(F.vu&&t<fin)F.t=t=fin;
 if(t>fin+REG.lache||!u.m||(t>F.v&&!k)){F.on=0;K.w=0;corps('vie-fin',0);corps('vie-coup',0);return}
 if(t<F.v||F.bref||!k||!k.m){if(F.n>1)return;planUn(u,0,t/F.v)}
 else{planUn(k,1,bor((t-F.v)/REG.vainqueur,0,1));                         // il crie sur son plan : gueule, cou et ailes par-dessus la pose du jeu
  var q=(t-F.v-60)/1050,c=q>0&&q<1&&!k.dead?Math.max(0,cri(q)):0;corps('vie-fin',t<fin);
  if(t<fin&&!k.dead&&!k.m.djAnim&&!humain(k)&&k.m.ry!==undefined){F.tour+=(1-F.tour)*(1-Math.exp(-dt/130));var or=k.m.outer.rotation,bx=k.m.body.rotation;or.y+=nang(k.m.ry-or.y)*F.tour;bx.x+=(-.12-bx.x)*F.tour}
  if(c>0){var m=k.m,j,n=m.nsg&&!m.djAnim?m.nsg.length:0;if(m.jaw){m.jaw.motion=(m.jaw.motion||0)+1;m.jaw.rotation.x=.62*c}for(j=0;j<n;j++)m.nsg[j].rotation.x-=.1*c;if(!humain(k)&&n)ouvre(m,.85*c,REG.trois4[2]);
   if(q>.2&&!F.cri){F.cri=1;if(emet('rugissement',{x:m.outer.position.x,force:.9,camp:k.team,fin:1}))J.sfx('ult')}}}
 K.w=li*dx(0,220,t)*(1-dx(fin,fin+REG.lache,t));pose(cam,look)}

/* ---------- 4. victoire / défaite ---------- */
var V={t:-1,n:0,p:0,h:null,a:0};
function victoire(t,dt){
 var G=g,U=G.units,i,u,m,e,k,n=0;
 if(V.t<0){V.t=0;V.p=0;corps('vie-fin',0);corps('vie-coup',0);V.h=F.k&&!F.k.dead&&F.k.team===G.winner&&F.k.m?F.k:plusGros(G.winner);V.n=0;
  var moi=G.mode==='pvp'?(G.me|0):0;emet(G.winner===moi?'victoire':'defaite',{camp:G.winner})}
 V.t+=dt;e=V.t/1000;if(V.t<=dt)V.a=0;if(!F.on&&!document.body.classList.contains('cine'))corps('vie-ko',0);if(F.on&&F.t<F.v+REG.vainqueur)V.a=e;   // V.a : fin du gros plan du vainqueur, ses compagnons attendent
 for(i=0;i<U.length;i++){u=U[i];m=u.m;if(!m||u.dead||u.team!==G.winner)continue;
  if(u===V.h){                                                 // celui qui a porté le coup : il se dresse et rugit, puis souffle ; un second cri plus tard
   var q=e<2.2?(F.cri?-1:(e-.25)/1.5):((e-2.2)%8.5-6.4)/1.5;m.fly=0;m.inner.position.y=0;repose(u);
   k=cri(q);if(k)rugit(u,k,t);if(k>.2&&V.n<1){V.n=1;if(!F.cri&&emet('rugissement',{x:m.outer.position.x,force:.9,camp:u.team,fin:1}))J.sfx('ult')}
   m.body.position.y+=.05*Math.sin(t*2.6)*Math.max(0,1-e/6);continue}
  n++;var ph=e-V.a-(V.a?.05:.35)-.22*n;
  if(humain(u)){                                               // debout, l'arme levée par à-coups : jamais en l'air
   k=ph>0?dx(0,.35,ph)*(1-dx(3.2,4.2,ph)):0;m.fly=0;m.inner.position.y=Math.abs(Math.sin(ph*5.2))*.1*k;m.body.rotation.x=-.12*k;
   if(m.armR)m.armR.rotation.x=(-2.5+.28*Math.sin(ph*10.4))*k;if(m.armL)m.armL.rotation.x=-.5*k}
  else if(n%2&&!apied(u)){                                                // un sur deux s'envole, plane, puis revient se poser
   k=ph>0?dx(0,.8,ph)*(1-dx(4.6,5.8,ph)):0;m.fly=k>.12?1:0;m.inner.position.y=k*(1.15+.22*Math.sin(t*2.1+(m.ph||0)));m.body.rotation.x=-.24*k+.1*Math.sin(PI*bor(ph,0,1))*(ph<1?-1:0)}
  else{                                                        // les autres restent au sol : cou haut, ailes ouvertes une fois, puis repos
   k=ph>0?dx(0,.5,ph)*(1-dx(2,3.2,ph)):0;m.fly=0;m.inner.position.y=0;m.body.rotation.x=-.16*k;ouvre(m,.8*k,.5+.12*Math.sin(t*5));if(m.nsg[0])m.nsg[0].rotation.x-=.16*k}
 }
 if(V.t<3800&&V.t>V.p){V.p=V.t+(J.QL>1?230:420);              // la poussière retombe sur le camp vaincu
  var j=(V.t*7.3|0)%U.length;u=U[j];if(u.team!==G.winner&&u.m&&u.m.home){P.x=u.m.home.x+(alea()-.5)*2.4;P.y=2.2+alea()*1.4;P.z=u.m.home.z+(alea()-.5)*2;J.smoke(P,1,COUL.cendre,.75,-.75)}}
}

/* ---------- 5. ceux qui attendent ---------- */
function vie(t,dt){
 var G=g,U=G.units,A=G.active,n=now(),i,j,u,m,v,p,h,a,q=1-Math.exp(-dt/140),qm=1-Math.exp(-dt/520),b0=1,b1=1,r;
 for(i=0;i<U.length;i++){u=U[i];if(u.dead||!(u.max>0))continue;r=u.hp/u.max;if(u.team){if(r<b1)b1=r}else if(r<b0)b0=r}
 var f=FR.u&&FR.u.m&&n-FR.t<900?FR.u:SF.u;
 for(i=0;i<U.length;i++){u=U[i];m=u.m;if(!m||u.dead||m.djAnim||!m.nsg||!m.home)continue;v=etat(u);p=m.outer.position;h=m.home;
  a=u!==A&&!m.fly&&!m.inhale&&!m.exhale&&Math.abs(p.x-h.x)+Math.abs(p.z-h.z)+Math.abs(m.body.rotation.x)<.25;
  v.calme=a?v.calme+(1-v.calme)*q:0;
  // regard : celui qui vient d'être touché, sinon le lanceur (déjà suivi par le jeu)
  if(a&&f&&f!==u){var o=f.m.outer.position;v.ang=bor(nang(Math.atan2(o.x-p.x,o.z-p.z)-m.outer.rotation.y),-1.15,1.15);v.reg+=(1-v.reg)*q}else v.reg-=v.reg*q;
  if(v.reg>.01&&a){r=(v.ang-(m.ly||0))*v.reg*v.calme;for(j=0;j<m.nsg.length;j++)m.nsg[j].rotation.y+=r*.22;m.head.rotation.y+=r*.3}
  // recul quand un allié tombe : vif à l'aller, lent au retour
  r=(n-v.rt)/1000;r=r<0||r>1.35?0:r<.14?dx(0,.14,r):1-dx(.42,1.35,r);r*=v.calme;
  if(r>0||v.fz){if(m.fig)m.fig.position.z=-.34*r;v.fz=r>0?1:0;m.body.position.y-=.05*r;m.nsg[0].rotation.x-=.2*r;m.head.rotation.z+=.05*r;if(!humain(u))ouvre(m,.34*r,.55)}
  // menace : l'ennemi le plus faible passe sous 30 % ; le corps se ramasse, le cou descend, les ailes respirent
  a=(u.team?b0:b1)<.3?1:0;v.men+=(a-v.men)*qm;r=v.men*v.calme*(1-Math.min(1,r*2));
  if(r>.02){m.body.position.y-=.06*r;m.nsg[0].rotation.x+=.15*r;if(m.nsg.length>1)m.nsg[m.nsg.length-1].rotation.x-=.13*r;if(!humain(u))ouvre(m,(.12+.08*Math.sin(t*1.3+(m.ph||0)))*r,.6)}
 }}
/* coups et morts de l'image, lus sur les points de vie (rien n'est branché dans les règles) */
function releve(){
 if(SOL.o&&SOL.o.visible&&SOL.o.parent!==J.T3.fx)J.T3.fx.add(SOL.o);
 var U=g.units,A=g.active,mort=null,i,u,m,v,k;
 for(i=0;i<U.length;i++){u=U[i];m=u.m;if(!m)continue;v=etat(u);
  if(u.dead){if(!v.dead){v.dead=true;v.td=now();v.hp=0;if(v.fz&&m.fig){m.fig.position.z=0;v.fz=0}if(!mort||ech(u)>ech(mort))mort=u;}continue}
  v.dead=false;
  if(u.hp<v.hp-.5){k=(v.hp-u.hp)/(u.max||1);
   if(A&&A!==u&&g.busy){if(!FR.u||now()-FR.t>60||k>FR.k){FR.u=u;FR.k=k}FR.t=now();
    if(k>.05){var h=m.home||m.outer.position,el=A.tpl&&A.tpl.el;trace(h.x+(alea()-.5)*1.5,h.z+.35+(alea()-.5)*1.1,k>.3?0:el==='feu'||el==='ombre'?3:1,(1.8+2.8*Math.min(.6,k))*Math.max(.9,ech(u)),bor(.45+k*.8,.45,.85),COUL[el]||COUL.terre)}}}
  v.hp=u.hp}
 if(mort)tombe(mort)}

/* ---------- 6. passage entre écrans ---------- */
var FOND={battle:'#0b0812',camp:'#141008',cav:'#120c08',dj:'#0a0a12',tit:'#120a08',exp:'#08141a',guilde:'#140d0a',home:'#0d0a18',pvp:'#100c18',hist:'#0c0a14'},PL={battle:1,camp:1,cav:1,dj:1,tit:1,exp:1},VO={el:null,sc:null,a:null};
function voile(sc){
 var de=VO.sc;VO.sc=sc;if(!actif()||!de||!sc||de===sc||de==='open'||sc==='open')return;
 if(document.getElementById('ad-boot')||couvert())return;
 emet('passage',{de:de,vers:sc});
 var gros=PL[de]||PL[sc],o=RM?.3:gros?.86:.34,ms=RM?140:sc==='battle'?340:gros?270:150;
 if(!VO.el){VO.el=document.createElement('div');VO.el.id='vie-voile';VO.el.setAttribute('aria-hidden','true');document.body.appendChild(VO.el)}
 var d=VO.el;if(!d.animate)return;d.style.background='radial-gradient(ellipse at 50% 62%,'+(FOND[sc]||'#0d0a18')+'d0 0%,'+(FOND[sc]||'#0d0a18')+' 78%)';
 if(VO.a)VO.a.cancel();VO.a=d.animate([{opacity:o},{opacity:o*.55,offset:.3},{opacity:0}],{duration:ms,easing:'cubic-bezier(.3,.1,.3,1)'})}
function passages(){
 var b=document.body;if(!b||!W.MutationObserver)return;VO.sc=b.dataset.sc||null;
 new MutationObserver(function(){var s=b.dataset.sc;if(s!==VO.sc)try{if(VO.sc==='battle')sortie();voile(s)}catch(e){panne(e,'passage')}}).observe(b,{attributes:true,attributeFilter:['data-sc']});
 var st=document.createElement('style');st.textContent='#vie-voile{position:fixed;inset:0;z-index:9000;pointer-events:none;opacity:0}#hud{transition:opacity .22s}body.vie-entree #hud{opacity:0}html.short body.vie-entree #cpann{opacity:0!important}body.vie-entree #efx,body.vie-fin #efx{opacity:0!important}body.vie-fin #fx .popb,body.vie-fin #hud{opacity:0!important;transition:none}body.cine:not(.recul) #cpann{opacity:0;transition:opacity .12s}body.vie-ko::before{opacity:0!important}body.vie-fin .act,body.vie-fin .logbox{opacity:0!important;transition:none}body.vie-coup .end{display:none!important}';document.head.appendChild(st)}

/* ---------- 7. terrain usé : une maille, une matière, une image fabriquée une fois ; plafond : la plus ancienne trace cède sa place ---------- */
var COUL={terre:[.1,.075,.055],feu:[.07,.035,.02],eau:[.06,.1,.14],nature:[.07,.1,.035],lumiere:[.2,.16,.08],ombre:[.075,.04,.11],pale:[.6,.53,.43],pous:'#a5937c',cendre:'#857b72'};
var P={x:0,y:0,z:0},SOL={o:null,n:0,i:0,max:0,pos:null,uv:null,co:null,al:null,ag:null,vif:0,y:.062};
function poussiere(x,y,z,n,taille,c){P.x=x;P.y=y;P.z=z;J.smoke(P,J.QL>0?n:Math.ceil(n/2),c,taille,.55)}
function image(){                                              // planche 2 × 2 : choc fendu, griffures, éraflure, brûlure (seule la transparence sert)
 var T=J.QL>1?512:256,c=document.createElement('canvas');c.width=c.height=T;var x=c.getContext('2d'),h=T/2,i,k,a,r,s=GR;graine('traces');
 var tache=function(cx,cy,ra,o){var d=x.createRadialGradient(cx,cy,0,cx,cy,ra);d.addColorStop(0,'rgba(255,255,255,'+o+')');d.addColorStop(.6,'rgba(255,255,255,'+o*.55+')');d.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=d;x.fillRect(cx-ra,cy-ra,2*ra,2*ra)};
 x.lineCap='round';x.strokeStyle='#fff';
 tache(h*.5,h*.5,h*.34,.75);                                   // 0 choc : creux et fissures
 for(i=0;i<9;i++){a=i*.698+alea()*.4;r=h*.08;var px=h*.5+Math.cos(a)*r,py=h*.5+Math.sin(a)*r;for(k=0;k<4;k++){a+=(alea()-.5)*.8;r=h*(.07+.03*alea());var qx=px+Math.cos(a)*r,qy=py+Math.sin(a)*r;x.globalAlpha=.95-k*.18;x.lineWidth=h*(.02-.0042*k);x.beginPath();x.moveTo(px,py);x.lineTo(qx,qy);x.stroke();px=qx;py=qy}}
 x.globalAlpha=1;
 for(i=0;i<3;i++)for(k=0;k<=22;k++){a=k/22;tache(h*(1.27+.19*i+.05*Math.sin(a*3+i)),h*(.14+.05*i+.66*a),h*(.012+.034*Math.sin(PI*a)),.85)}  // 1 trois griffures
 for(i=0;i<90;i++){a=alea()*6.283;r=h*(.2+.17*alea()*alea()+.08*Math.sin(a*2));tache(h*.5+Math.cos(a)*r,h*1.5+Math.sin(a)*r*.8,h*(.015+.055*alea()),.34)}    // 2 éraflure de sable
 for(i=0;i<46;i++){a=alea()*6.283;r=h*.3*Math.sqrt(alea());tache(h*1.5+Math.cos(a)*r,h*1.5+Math.sin(a)*r,h*(.03+.09*alea()),.3)}                                 // 3 brûlure tachetée
 GR=s;var t=new THREE.CanvasTexture(c);t.anisotropy=4;return t}
function sol(G){
 if(ex.guilde||!J.T3){if(SOL.o)SOL.o.visible=false;return}
 var q=bor(J.QL|0,0,2),i;
 if(!SOL.o){var M=REG.traces[2],go=new THREE.BufferGeometry(),ix=new Uint16Array(M*6);
  SOL.pos=new Float32Array(M*12);SOL.uv=new Float32Array(M*8);SOL.co=new Float32Array(M*16);SOL.al=new Float32Array(M);SOL.ag=new Float32Array(M);
  for(i=0;i<M;i++){ix[i*6]=i*4;ix[i*6+1]=i*4+2;ix[i*6+2]=i*4+1;ix[i*6+3]=i*4+1;ix[i*6+4]=i*4+2;ix[i*6+5]=i*4+3}
  go.setAttribute('position',new THREE.BufferAttribute(SOL.pos,3));go.setAttribute('uv',new THREE.BufferAttribute(SOL.uv,2));go.setAttribute('aC',new THREE.BufferAttribute(SOL.co,4));go.setIndex(new THREE.BufferAttribute(ix,1));
  var ma=new THREE.ShaderMaterial({uniforms:{t:{value:image()}},transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
   vertexShader:'attribute vec4 aC;varying vec4 vC;varying vec2 vU;void main(){vC=aC;vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'uniform sampler2D t;varying vec4 vC;varying vec2 vU;void main(){float a=texture2D(t,vU).a*vC.a;if(a<.004)discard;gl_FragColor=vec4(vC.rgb,a);}'});
  var o=SOL.o=new THREE.Mesh(go,ma);o.name='vie_traces';o.frustumCulled=false;o.castShadow=o.receiveShadow=false;o.renderOrder=-2;o.userData.shared=true;o.raycast=function(){}}
 SOL.max=REG.traces[q];SOL.n=SOL.i=0;SOL.vif=0;SOL.al.fill(0);SOL.co.fill(0);SOL.o.geometry.setDrawRange(0,0);SOL.o.visible=true;
 if(SOL.o.parent!==J.T3.fx)J.T3.fx.add(SOL.o);
 // l'arène a déjà servi : de vieilles traces pâlies, toujours les mêmes pour une même étape
 for(i=0;i<REG.usure[q];i++){var a=alea()*6.283,r=2.5+8*Math.sqrt(alea());trace(Math.cos(a)*r,Math.sin(a)*r*.62,i%4,2+2.4*alea(),.34+.2*alea(),i%4===2&&/^(glacier|cieux|plage)/.test(G.env)?COUL.pale:COUL.terre)}
 for(i=0;i<SOL.n;i++)SOL.ag[i]=1;couleurs()}
/* x, z, dessin 0..3, taille, force, couleur */
function trace(x,z,d,taille,force,c){
 if(!SOL.o||!SOL.max||!SOL.o.visible)return;
 var i=SOL.i;SOL.i=(i+1)%SOL.max;if(SOL.n<SOL.max)SOL.n++;
 var a=alea()*6.283,co=Math.cos(a)*taille*.5,si=Math.sin(a)*taille*.5,y=SOL.y+i*.0007,p=SOL.pos,u=SOL.uv,u0=(d%2)*.5+.004,v0=d<2?.504:.004,j=i*12;
 p[j]=x-co+si;p[j+1]=y;p[j+2]=z-si-co;p[j+3]=x+co+si;p[j+4]=y;p[j+5]=z+si-co;p[j+6]=x-co-si;p[j+7]=y;p[j+8]=z-si+co;p[j+9]=x+co-si;p[j+10]=y;p[j+11]=z+si+co;
 j=i*8;u[j]=u0;u[j+1]=v0+.492;u[j+2]=u0+.492;u[j+3]=v0+.492;u[j+4]=u0;u[j+5]=v0;u[j+6]=u0+.492;u[j+7]=v0;
 SOL.al[i]=force;SOL.ag[i]=0;for(j=0;j<4;j++){var k=i*16+j*4;SOL.co[k]=c[0];SOL.co[k+1]=c[1];SOL.co[k+2]=c[2];SOL.co[k+3]=0}
 var ge=SOL.o.geometry;ge.setDrawRange(0,SOL.n*6);ge.attributes.position.needsUpdate=ge.attributes.uv.needsUpdate=true;SOL.vif=1}
function couleurs(){for(var i=0;i<SOL.n;i++){var a=SOL.al[i]*SOL.ag[i];for(var j=0;j<4;j++)SOL.co[i*16+j*4+3]=a}SOL.o.geometry.attributes.aC.needsUpdate=true}
function solImage(dt){if(!SOL.vif)return;var v=0;for(var i=0;i<SOL.n;i++)if(SOL.ag[i]<1){SOL.ag[i]=Math.min(1,SOL.ag[i]+dt/140);if(SOL.ag[i]<1)v=1}SOL.vif=v;couleurs()}

/* gros plan sur le lanceur (ultime) : la tête reste dans l'image. Couche posée après la caméra du jeu, qui n'est pas modifiée ;
   dès que le plan quitte le lanceur, l'écart se referme. Titans : cadrage à eux, on n'y touche pas. */
var TE={o:0,on:1},TV=null;
function tete(dt,cam,look){
 var T3=J.T3,f=T3.foc,u=g.active,m=u&&!u.dead&&u.m,but=0;
 if(TE.on&&!ex.tit&&f&&f.a>.45&&K.w<.05&&m&&m.head&&m.outer.visible){
  var p=m.outer.position,s=ech(u);
  if(Math.hypot(f.p.x-p.x,f.p.z-p.z)<1.9*s+.5&&!couvert()){                   // le plan regarde bien le lanceur
   TV=TV||new THREE.Vector3();TV.setFromMatrixPosition(m.head.matrixWorld);
   var hy=TV.y+.55*s,c=T3.camera,ta=Math.tan(c.fov*PI/360),dxz=Math.hypot(look.x-cam.x,look.z-cam.z)||1,V=c.view,dec=V&&V.enabled&&V.fullHeight?2*V.offsetY/V.fullHeight:0,
    av=((TV.x-cam.x)*(look.x-cam.x)+(TV.z-cam.z)*(look.z-cam.z))/dxz;           // distance de la tête, dans l'axe du regard
   if(av>1.2){var lim=TE.lim-dec,an=Math.atan2(hy-cam.y,av)-Math.atan(lim*ta);    // angle du regard qui met le haut de la tête à la limite
    but=bor((cam.y+Math.tan(bor(an,-1.2,.75))*dxz-look.y),0,3.2*s)*bor((f.a-.45)/.3,0,1)}}}
 TE.o+=(but-TE.o)*(1-Math.exp(-dt/(but>TE.o?90:200)));if(TE.o<.004&&!but){TE.o=0;return}
 var k=TE.o,r=1+Math.min(.16,k*.07);look.y+=k;cam.x=look.x+(cam.x-look.x)*r;cam.z=look.z+(cam.z-look.z)*r}
TE.lim=.66;

/* ---------- à chaque image du combat : après les poses du jeu, avant l'affichage ---------- */
function chaque(t,dt,cam,look){
 if(!actif())return;
 try{
  var G=J.G;if(!G||!G.units)return;if(G!==g)debut(G);if(ex.guilde)return;
  if(E.on){entreeImage(t,cam,look);solImage(dt);if(E.on)return}
  releve();if(ko)return;
  if(G.over){if(!ex.pro&&!ex.tit&&G.winner>=0)victoire(t,dt)}else{vie(t,dt);souffleImage()}
  if(F.on)finImage(dt,cam,look);
  if(!G.over&&cam)tete(dt,cam,look);
  solImage(dt)
 }catch(e){panne(e,'image')}}
function branche(j){
 if(NON||J)return;J=j;
 try{passages();W.addEventListener('pointerdown',function(e){if((E.on||F.on)&&!(e.target&&e.target.closest&&e.target.closest('button,a,input,select')))passe()},{passive:true,capture:true});
  W.addEventListener('keydown',function(e){if((E.on||F.on)&&(e.key===' '||e.key==='Enter'||e.key==='Escape'))passe()},{passive:true,capture:true})}catch(e){panne(e,'branchement')}}
W.VieScene={branche:branche,entree:entree,depart:depart,passe:passe,souffle:souffle,tempo:tempo,image:chaque,REG:REG,coupe:function(){panne('demandé','coupe')},oublie:function(){VUS={}},TE:TE,
 get on(){return actif()},get etat(){return{entree:E.on,t:E.t,court:E.court,fin:F.on,w:K.w,victoire:V.t,traces:SOL.n,ko:ko}}};
})();
