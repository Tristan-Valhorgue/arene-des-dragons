/* Arène des Dragons : vrais effets de nature des dragons de nature (moteur NatureMoteur).
   Fichier FABRIQUÉ par essais/nature/construire.py à partir de essais/nature/nature_<id>.js : ne pas l'éditer à la main.
   Affichage seulement : aucune règle de combat, mêmes durées et même moment des dégâts. */

/* ===== nature_moteur.js ===== */
/* Moteur de nature commun aux dragons de nature (Arène des Dragons, three.js r128) : window.NatureMoteur.
   Indépendant de FeuMoteur, BraseroFeu et EauMoteur (son propre maillage instancié, son propre nuanceur, ses propres
   teintes ; rien du feu ni de l'eau n'est touché), même architecture et mêmes garde-fous que EauMoteur.
   Chargé après eau_dragons.js, puis chaque dragon : nature_<id>.js appelle NatureMoteur.dragon(id,{...}).
   Branché par « if(window.NatureMoteur)NatureMoteur.init(__c=>eval(__c)) » juste après EauMoteur.init.
   Affichage seulement : aucune règle, aucun dégât, aucun tirage du jeu ne change (Math.random seulement, jamais RND).
   Rendu : UN seul maillage instancié (1 appel de dessin) partagé par tous les dragons de nature, posé dans la scène
   seulement quand quelque chose vit, retiré ensuite. Aucune lumière ajoutée. Graphismes bas (QL 0) : moitié moins.
   Formes (k) — toutes à contour sombre et rehaut clair, pour se lire sur la forêt comme sur le sable :
     0 ronce : tige sombre à épines (posée sur sa base, pousse depuis le sol ; dir couchée = fouet) ; gr:1 tige lisse
       (liane / racine dressée, plus épaisse, écorce)
     1 liane qui s'enroule (posée autour d'une cible ; cz 1 = brin de devant, 2 = brin de derrière ; cw 1 = à épines)
     2 racine arquée qui sort du sol et y replonge (posée)
     3 feuille (nervure centrale + nervures, tourne et bascule) ; gr:1 brin d'herbe / feuille-lame
     4 pétale (encoche en haut)                       5 fleur qui s'ouvre (rv) ; gr:1 lotus à pétales pointus
     6 pollen / lueur douce (soin) ; gr:1 spore piquante (poison)
     7 champignon (pied, chapeau tacheté, lamelles) (posé) ; gr:1 trio de champignons
     8 graine ; gr:1 akène à aigrette (pissenlit)     9 goutte de sève (étirée dans le sens de sa vitesse)
     10 mousse : tapis au sol qui s'étend (rv) ; gr:1 touffe d'herbe (posée)
     11 rocher à facettes (gr:1 moussu, cz 1 rond, cb 1 veines dorées) 12 éclat de pierre (étiré selon sa vitesse) ; gr:1 épine volante
     13 poussière                                     14 tronc / pilier d'écorce (posé ; cz conique, cw 1 bûche à cernes) ;
       gr:1 pic de roche (cb 1 veines dorées, cz 1 mousse, cw 1 croc lisse)
     15 fissure au sol qui s'ouvre (rv, cœur lumineux) 16 onde au sol (anneau de poussière) ; gr:1 anneau doux (soin)
     17 souffle de brise (trait courbe, étiré selon dir)  18 dôme de protection translucide (posé, grandit avec rv)
     8 : cw 1 = bourgeon épineux
   Teintes : table de 256 lignes (128 avant la correction 2 du 15/12) de 4 couleurs (contour, corps, clair, accent), voir PALS ; NatureMoteur.teinte(nom,[4 couleurs])
   ajoute ou change une teinte ; toute aide accepte {pal:n} ou {pal:'nom'}. */
(()=>{
 'use strict';
 let H=null;
 const MAXI=700;
 const OPT=Math.floor(MAXI*.8);
 const ST={refus:0,refusOpt:0,max:0,erreurs:0};
 const FL={mesh:null,geo:null,mat:null,list:[],run:false,lastTick:0,t:0,g:null,attr:null,tok:0,ptex:null,pdat:null};
 let PAL=0;

 /* ------------------------------------------------------------------ teintes */
 // [contour sombre, corps, clair, accent]
 const PALS=[
  ['ronce',     ['#16220e','#41702a','#9cc35e','#c23a5a']],   // 0 tige vert sombre, épines pourpres
  ['feuille',   ['#0f3414','#3d9a3a','#a6e07a','#eef8b8']],   // 1 feuillage vert vif
  ['pierre',    ['#2a2520','#7a7268','#b8ae9c','#ece2cc']],   // 2 pierre grise
  ['terre',     ['#463422','#8f7a5c','#cdb898','#f2e6d0']],   // 3 terre / poussière
  ['ecorce',    ['#22140a','#6e4026','#a87a4e','#e0c08c']],   // 4 écorce, bois
  ['mousse',    ['#182a0c','#557a26','#a2c45a','#f2f6a0']],   // 5 mousse
  ['champignon',['#2a0f3e','#8c48bc','#dca4f4','#a4ffb0']],   // 6 champignon violet, spores vertes
  ['fleur',     ['#5c1a3a','#e26aa6','#ffc4e2','#ffe27a']],   // 7 fleur rose, cœur jaune
  ['seve',      ['#3e1e06','#c47a16','#f2c25c','#fff2b8']],   // 8 sève ambrée
  ['pollen',    ['#5a4a12','#e8cc4c','#fff2a0','#ffffff']],   // 9 pollen doré (soin)
  ['emeraude',  ['#04281c','#189868','#6cf0b6','#e4fff2']],   // 10 émeraude
  ['lierre',    ['#0c2010','#2c5c2a','#6ea44a','#d0e898']],   // 11 lierre sombre
  ['bambou',    ['#2a3410','#88a83a','#d4e47c','#f8fcd8']],   // 12 bambou
  ['guepe',     ['#1c1408','#d6a020','#ffe072','#2c1c0c']],   // 13 guêpe / miel
  ['granit',    ['#221c16','#6c645a','#aaa08c','#ffc85a']],   // 14 granit à veines dorées (séisme)
  ['automne',   ['#3a1606','#c4561a','#f4a040','#ffe6a0']],   // 15 feuilles d'automne
  ['lotus',     ['#4a1c4a','#f08ac8','#ffe0f4','#fff2a0']],   // 16 lotus
  ['brise',     ['#2c5a3a','#8fd8a8','#e4fff0','#ffffff']],   // 17 souffle de brise
  ['poison',    ['#1a0f24','#5c2a7a','#b070e0','#8cff6a']],   // 18 spore toxique (violet, lueur verte)
  ['granitClair',['#3a342c','#9c9384','#d6ccb8','#fff4dc']],  // 19 pierre claire (rehaut)
  ['epine',     ['#2a0a14','#7a2036','#d0506e','#ffd0dc']]    // 20 épine volante pourpre
 ];
 const NOM={};let LIBRE=24;
 const LC=[];
 function hex(c){const v=parseInt(String(c).replace('#',''),16);return[(v>>16)&255,(v>>8)&255,v&255]}
 function ecrisTeinte(i,cols){
  if(!FL.pdat)FL.pdat=new Uint8Array(4*256*4);
  for(let j=0;j<4;j++){const c=hex(cols[j]||cols[cols.length-1]||'#808080'),o=(i*4+j)*4;FL.pdat[o]=c[0];FL.pdat[o+1]=c[1];FL.pdat[o+2]=c[2];FL.pdat[o+3]=255}
  LC[i]=cols[2]||cols[1];
  if(FL.ptex)FL.ptex.needsUpdate=true;
 }
 PALS.forEach(([n,c],i)=>{NOM[n]=i;ecrisTeinte(i,c)});
 // ajoute (ou remplace) une teinte nommée ; renvoie son numéro, utilisable dans {pal:n} ou {pal:'nom'}
 function teinte(nom,cols){
  if(typeof nom==='number'){ecrisTeinte(Math.max(0,Math.min(255,nom|0)),cols);return nom|0}
  let i=NOM[nom];if(i===undefined){if(LIBRE>255){console.warn('NatureMoteur : plus de place pour la teinte '+nom);return 0}i=NOM[nom]=LIBRE++}
  ecrisTeinte(i,cols);return i;
 }
 const palN=p=>{if(typeof p==='number')return Math.max(0,Math.min(255,Math.round(p)));if(typeof p==='string'&&NOM[p]!==undefined)return NOM[p];return 0};

 /* ------------------------------------------------------------------ nuanceur */
 const VS=`precision highp float;
 uniform mat4 modelViewMatrix,projectionMatrix;attribute vec3 position;attribute vec2 uv;
 attribute vec3 aPos;attribute vec3 aDir;attribute vec2 aSize;attribute vec4 aPar;attribute vec4 aX;
 varying vec2 vU;varying vec4 vP;varying vec4 vX;varying vec2 vS;varying vec2 vUp;
 void main(){
  vU=uv;vP=aPar;vX=aX;vS=aSize;vUp=vec2(0.,1.);float k=aPar.w;
  float sd=aPar.x;float pl=floor(sd/16.+.001);sd-=pl*16.;float gr=step(8.,sd);
  bool sol=abs(k-15.)<.5||abs(k-16.)<.5||(abs(k-10.)<.5&&gr<.5)||abs(k-20.)<.5||abs(k-21.)<.5||(abs(k-22.)<.5&&gr>.5);
  if(sol){
   vec2 f=vec2(0.,-1.);float l=length(aDir.xz);if(l>1e-3)f=aDir.xz/l;
   vec2 r=vec2(-f.y,f.x);
   vec2 o=r*position.x*aSize.x+f*position.y*aSize.y;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(aPos+vec3(o.x,0.,o.y),1.);return;
  }
  vec4 c=modelViewMatrix*vec4(aPos,1.);
  if(c.z>-1.2){gl_Position=vec4(2.,2.,2.,1.);return;}
  float pose=(k<.5||abs(k-1.)<.5||abs(k-2.)<.5||abs(k-7.)<.5||abs(k-10.)<.5||abs(k-14.)<.5||abs(k-18.)<.5)?1.:0.;
  float lim=pose>.5?min(1.,-c.z*.7/max(aSize.x,aSize.y)):min(1.,-c.z*.45/max(aSize.x,aSize.y));
  vec3 d=(modelViewMatrix*vec4(aDir,0.)).xyz;
  vec2 up=vec2(0.,1.);float L=length(d.xy),D=length(d);
  if(L>1e-4)up=d.xy/L;
  vUp=up;
  vec2 rt=vec2(up.y,-up.x);
  float anc=pose>.5?.5:0.;
  float st=(k<.5||abs(k-9.)<.5||abs(k-12.)<.5||abs(k-17.)<.5||(abs(k-23.)<.5&&aSize.y>aSize.x*1.05))?1.:0.;
  float hh=aSize.y*mix(1.,max(.5,L/max(D,1e-4)),st);
  vS=vec2(aSize.x,hh)*lim;
  c.xy+=(rt*position.x*aSize.x+up*(position.y+anc)*hh)*lim;
  gl_Position=projectionMatrix*c;
 }`;
 const FS=`precision highp float;
 uniform float uT;uniform sampler2D uN;uniform sampler2D uP;
 varying vec2 vU;varying vec4 vP;varying vec4 vX;varying vec2 vS;varying vec2 vUp;
 float fbm(vec2 p){return texture2D(uN,p*.0625).r*.62+texture2D(uN,p*.129+vec2(.31,.17)).r*.38;}
 float fbF(vec2 p){return texture2D(uN,p*.22).r*.55+texture2D(uN,p*.47+vec2(.37,.11)).r*.3+texture2D(uN,p*1.03+vec2(.13,.71)).r*.15;}
 float h1(float n){return fract(sin(n*91.7+.3)*43758.5);}
 vec3 pc(float pl,float i){return texture2D(uP,vec2((i+.5)*.25,(pl+.5)/256.)).rgb;}
 float cap(vec2 p,vec2 a,vec2 b,float r){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
 // épine : triangle un peu crochu, base b, direction dir (unitaire), longueur L, demi-largeur W ; renvoie (distance, avancée 0..1)
 vec2 epine(vec2 p,vec2 b,vec2 dir,float L,float W){vec2 q=p-b;float u=dot(q,dir);float v=dot(q,vec2(-dir.y,dir.x));v-=u*u/max(L,1e-3)*.35;
  float wv=W*(1.-clamp(u/max(L,1e-3),0.,1.));return vec2(max(max(-u,u-L),abs(v)-wv),clamp(u/max(L,1e-3),0.,1.));}
 // centre de la tige à la hauteur y (pour k0)
 float cxT(float y,float R,float W,float bend,float sd){float yy=y/max(R,1e-3);return bend*W*.36*yy*yy+sin(y*1.7+sd*6.)*W*.05*min(1.,yy*3.);}
 // polygone irrégulier (rocher, éclat) : distance signée au bord, n côtés, irrégularité ir
 float poly(vec2 p,float N,float sd,float ir,out float fac){
  float an=atan(p.y,p.x);float sec=6.2832/N;float i=floor((an+3.1416)/sec);
  float a0=-3.1416+i*sec,a1=a0+sec;
  float r0=1.-ir+ir*h1(i+sd*13.),r1=1.-ir+ir*h1(mod(i+1.,N)+sd*13.);
  vec2 P0=vec2(cos(a0),sin(a0))*r0,P1=vec2(cos(a1),sin(a1))*r1;
  vec2 e=P1-P0;vec2 nn=normalize(vec2(e.y,-e.x));
  fac=i;return dot(p-P0,nn);
 }
 void main(){
  float sd=vP.x,ph=vP.y,A=vP.z,k=vP.w;
  float pl=floor(sd/16.+.001);sd-=pl*16.;
  float gr=step(8.,sd);sd-=gr*8.;
  float t=uT+sd*17.;
  vec3 c0=pc(pl,0.),c1=pc(pl,1.),c2=pc(pl,2.),c3=pc(pl,3.);
  vec3 col=c1;float a=0.;vec3 glw=vec3(0.);
  float W=vS.x,Hh=vS.y,rv=vX.x;
  // lumière fixe à l'écran (haut gauche), ramenée dans le repère tourné du quad
  vec2 Ls=normalize(vec2(-.55,.85));vec2 rtU=vec2(vUp.y,-vUp.x);vec2 Lq=vec2(dot(Ls,rtU),dot(Ls,vUp));
  if(k<.5){
   // ronce : tige sombre qui pousse (rv = part visible), écorce, épines pourpres crochues alternées ; gr : tige lisse épaisse
   vec2 P=vec2((vU.x-.5)*W,vU.y*Hh);
   float R=max(rv*Hh,.001),bend=vX.y;
   float T0=gr>.5?W*.16:W*.11;
   float cx=cxT(P.y,R,W,bend,sd);
   float yy=P.y/R;
   float th=T0*pow(max(0.,1.-yy),.5)+.012;
   float dx=P.x-cx;
   float d=abs(dx)-th;d=max(d,P.y-R);
   float n=fbF(vec2(dx*5./max(W,.1)+sd*3.,P.y*3.));
   float sh=clamp(.55-dx/max(th,.01)*.45+(n-.5)*.5,0.,1.);
   vec3 cs=mix(c1*.85,c2,sh*.75);
   cs=mix(cs,c0,smoothstep(.45,.95,abs(dx)/max(th,.01))*.55);
   float nk=smoothstep(.62,.7,fbF(vec2(sd*7.,P.y*5.)));cs=mix(cs,c0,nk*.35);   // nœuds d'écorce
   vec3 cc=cs;float dm=d;
   if(gr<.5){
    float sp=max(.16,W*.26);float i0=floor(P.y/sp);
    float best=1e3,bu=0.;
    for(int j=-1;j<=1;j++){
     float fi=i0+float(j);if(fi<0.)continue;
     float yi=(fi+.5)*sp+(h1(fi+sd*7.)-.5)*sp*.3;float ri=yi/R;if(ri>.9)continue;
     float s=mod(fi,2.)<.5?1.:-1.;
     float cxi=cxT(yi,R,W,bend,sd);float thi=T0*pow(max(0.,1.-ri),.5)+.012;
     float Lt=max(.1,W*.34*(1.-ri*.4)*(.8+.4*h1(fi*3.1+sd)));
     vec2 e=epine(P,vec2(cxi+s*thi*.4,yi),normalize(vec2(s*.9,.5)),Lt,Lt*.3);
     if(e.x<best){best=e.x;bu=e.y;}
    }
    if(best<d){cc=mix(c3*.75,mix(c3,vec3(1.,.92,.9),.45),smoothstep(.3,1.,bu));cc=mix(cc,c0,smoothstep(-.035,-.005,best)*.85);}
    dm=min(d,best);
   }
   float ol=1.-smoothstep(-.045,-.015,dm);
   col=mix(c0,cc,ol);
   a=(1.-smoothstep(-.012,.012,dm))*A;
  }else if(k<1.5){
   // liane qui s'enroule : brin en hélice (cb = nombre de tours), cz 1 devant / 2 derrière (plus sombre), feuilles ou épines
   vec2 P=vec2((vU.x-.5)*W,vU.y*Hh);
   float R=max(rv*Hh,.001);
   float tours=max(.5,vX.y),mode=vX.z,ep=vX.w;
   float Ax=W*.38,f=6.2832*tours/max(Hh,.1);
   float th=max(.05,W*.06)*(1.-smoothstep(R-.4,R,P.y)*.7);
   float best=1e3;float fr0=0.;float bx=0.;
   for(int s=0;s<2;s++){
    if(s==1&&gr<.5)break;
    float phi=sd*6.2832+float(s)*3.1416;
    float ang=P.y*f+phi+sin(P.y*1.9+sd*11.)*.45;
    float X=Ax*sin(ang),dX=Ax*f*cos(ang),fr=cos(ang);
    float dd=abs(P.x-X)/sqrt(1.+dX*dX)-th;
    float keep=mode<.5?1.:(mode<1.5?step(-.05,fr):step(fr,.05));
    dd=mix(1e3,dd,keep);
    if(dd<best){best=dd;fr0=fr;bx=(P.x-X)/max(th,.01);}
   }
   best=max(best,P.y-R);
   // feuilles (ou épines) accrochées au brin, côté extérieur
   float sp=Hh/max(3.,tours*3.);float i0=floor(P.y/sp);float bl=1e3;float lu=0.;
   for(int j=0;j<2;j++){
    float fi=i0+float(j);float yi=(fi+.3)*sp;if(yi>R-.15)continue;
    float ang=yi*f+sd*6.2832+sin(yi*1.9+sd*11.)*.45;float X=Ax*sin(ang),fr=cos(ang);
    if(mode>.5&&mode<1.5&&fr<0.)continue;if(mode>1.5&&fr>0.)continue;
    float s=X>0.?1.:-1.;vec2 b=vec2(X+s*th*.6,yi);
    if(ep>.5){vec2 e=epine(P,b,normalize(vec2(s,.35)),W*.16,W*.05);if(e.x<bl){bl=e.x;lu=e.y;}}
    else{vec2 q=P-b;vec2 dr=normalize(vec2(s,.55));float u=dot(q,dr),v=dot(q,vec2(-dr.y,dr.x));float Lf=W*.26;
     float wl=Lf*.32*pow(max(0.,sin(3.1416*clamp(u/Lf,0.,1.))),.8);float dl=max(abs(v)-wl,max(-u,u-Lf));if(dl<bl){bl=dl;lu=u/Lf;}}
   }
   float n=fbF(vec2(bx*.8+sd,P.y*4.));
   vec3 cs=mix(c1*.85,c2,clamp(.5-bx*.4+(n-.5)*.4,0.,1.)*.7);
   cs=mix(cs,c0,smoothstep(.5,1.,abs(bx))*.6);
   vec3 cl=ep>.5?mix(c3*.8,mix(c3,vec3(1.),.4),lu):mix(c1,c2,.5+.3*sin(lu*3.));
   float dm=min(best,bl);
   vec3 cc=bl<best?cl:cs;
   if(mode>1.5)cc*=.55;
   col=mix(c0,cc,1.-smoothstep(-.04,-.012,dm));
   a=(1.-smoothstep(-.012,.012,dm))*A*(mode>1.5?.9:1.);
  }else if(k<2.5){
   // racine arquée : sort du sol à gauche, monte, replonge à droite ; s'allonge avec rv ; écorce annelée, radicelles
   vec2 P=vec2((vU.x-.5)*W,vU.y*Hh);
   float tx=vU.x,R=max(rv,.001);
   float sn=max(sin(3.1416*tx),.001);
   float yc=Hh*.72*pow(sn,.8)+sin(tx*9.+sd*7.)*Hh*.05*sn;
   float dyc=Hh*.72*.8*pow(sn,-.2)*cos(3.1416*tx)*3.1416/max(W,.1);
   float th=max(.06,Hh*.13)*(1.-.5*tx)*(1.-smoothstep(R-.32,R,tx)*.9)*(.85+.3*fbF(vec2(tx*6.+sd*4.,.5)))+.008;
   float d=abs(P.y-yc)/sqrt(1.+dyc*dyc)-th;
   d=max(d,(tx-R)*W*.5);
   // radicelles : petites racines fines vers le bas
   float br=1e3;
   for(int i=0;i<3;i++){float fi=float(i);float xi=.22+fi*.24+(h1(fi+sd*3.)-.5)*.08;if(xi>R-.05)continue;
    float yi=Hh*.72*pow(max(sin(3.1416*xi),.001),.8);vec2 b=vec2((xi-.5)*W,yi);
    br=min(br,cap(P,b,b+vec2((h1(fi*5.+sd)-.5)*W*.12,-yi*.55),.025+th*.18));}
   // mottes de terre aux deux bouts
   float m1=length(vec2((P.x+W*.44)/(W*.1),P.y/(Hh*.16)))-1.,m2=length(vec2((P.x-(R-.5)*W*.96)/(W*.08),P.y/(Hh*.12)))-1.;
   float mt=min(m1,m2)*min(W*.08,Hh*.12);
   float dm=min(min(d,br),mt);
   float n=fbF(vec2(tx*9.+sd*3.,(P.y-yc)*4.));
   float ring=smoothstep(.75,.95,abs(sin(tx*W*5.+n*3.)));
   vec3 cs=mix(c1,c2,clamp(.5+(P.y-yc)/max(th,.01)*.4+(n-.5)*.3,0.,1.)*.8);cs=mix(cs,c0,ring*.45);
   vec3 cc=mt<min(d,br)?mix(c0,c1*.6,fbF(P*6.)):cs;
   col=mix(c0,cc,1.-smoothstep(-.045,-.015,dm));
   a=(1.-smoothstep(-.012,.012,dm))*A;
  }else if(k<3.5){
   // feuille : limbe avec nervure centrale et nervures, pli (une moitié plus claire), pétiole, contour sombre ; gr : brin d'herbe
   vec2 p=(vU-.5)*2.;
   float s=(p.y+.8)/1.75;
   float wl;
   if(gr<.5)wl=.8*pow(max(sin(3.1416*clamp(s,0.,1.)),0.),.75)*(1.-.3*s)+sin(s*40.+sd*9.)*.012;
   else wl=.32*pow(max(1.-s,0.),.65)*smoothstep(-.06,.06,s);
   float x=p.x-vX.y*.3*s*s;
   float d=abs(x)-wl;d=max(d,max(-s,s-1.)*.6);
   float dp=max(abs(p.x)-.05,abs(p.y+.9)-.1);
   float dm=min(d,dp);
   float side=x*Lq.x>0.?1.:0.;
   vec3 cs=mix(c1,c2,.25+.4*side+.15*s);
   float mid=1.-smoothstep(.02,.05,abs(x));
   float vn=(1.-smoothstep(.03,.08,abs(fract(s*5.5-abs(x)*1.4)-.5)))*step(.08,abs(x))*step(abs(x),wl-.06);
   cs=mix(cs,mix(c2,c3,.5),clamp(mid*.85+vn*.45,0.,1.));
   cs=mix(cs,c0,smoothstep(-.11,-.02,d)*.75);
   cs=dp<d?c0*1.3:cs;
   col=cs;a=(1.-smoothstep(-.01,.03,dm))*A;
  }else if(k<4.5){
   // pétale : base étroite, haut arrondi encoché, cœur clair à la base, bord plus vif
   vec2 p=(vU-.5)*2.;float s=(p.y+1.)*.5;
   float wl=.85*pow(max(s,0.),.55)*sqrt(max(0.,1.-pow((s-.5)/.5,2.)));
   float d=abs(p.x)-wl;
   d=max(d,-(length(p-vec2(0.,1.05))-.2));
   col=mix(c3,c1,smoothstep(.05,.5,s));col=mix(col,c2,smoothstep(.5,1.,s)*.6+(p.x*Lq.x>0.?.15:0.));
   float vn=1.-smoothstep(.02,.06,abs(fract(atan(p.x,p.y+1.2)*6.)-.5));col=mix(col,c1*.8,vn*.25*s);
   col=mix(col,c0,smoothstep(-.1,-.01,d)*.7);
   a=(1.-smoothstep(-.01,.03,d))*A;
  }else if(k<5.5){
   // fleur qui s'ouvre (rv) : 5 ou 6 pétales ronds (gr : lotus, 8 pétales pointus sur deux rangs), cœur jaune à étamines
   vec2 p=(vU-.5)*2.;float r=length(p),an=atan(p.y,p.x);
   float o=clamp(rv,0.,1.);
   float N=gr>.5?8.:(5.+step(.5,h1(sd)));
   float dm=1e3;vec3 cp=c1;
   for(int L=0;L<2;L++){
    float fl=float(L);if(fl>.5&&gr<.5&&o<.3)break;
    float sc=fl>.5?.62:1.;float off=fl>.5?3.1416/N:0.;
    float sec=6.2832/N;float af=mod(an+off+sec*.5,sec)-sec*.5;
    vec2 q=vec2(cos(af),sin(af))*r/sc;
    float Rc=.5*o,Ra=.44*o+.02,Rb=(gr>.5?.2:.3)*o+.01;
    float de;
    if(gr<.5)de=(length((q-vec2(Rc,0.))/vec2(Ra,Rb))-1.)*min(Ra,Rb);
    else{float u=(q.x-(Rc-Ra))/(2.*Ra);de=abs(q.y)-Rb*pow(max(0.,sin(3.1416*clamp(u,0.,1.))),.75);de=max(de,max(-u,u-1.)*Ra);}
    de*=sc;
    if(de<dm||fl>.5&&de<0.){
     float u2=clamp(r/sc/max(Rc+Ra,.01),0.,1.);
     vec3 cc=mix(c1*.8,c2,smoothstep(.2,1.,u2));cc=mix(cc,c3,(1.-smoothstep(.0,.35,u2))*.35);
     if(fl>.5)cc=mix(cc,c2,.35);
     cc=mix(cc,c0,(1.-smoothstep(.15,.5,u2))*.4);
     cc=mix(cc,c0,(1.-smoothstep(.0,.035*o,abs(q.y)))*smoothstep(.2,.4,u2)*(1.-smoothstep(.8,.95,u2))*.45);
     float shd=.85+.15*h1(floor((an+off+3.1416)/sec)+fl*7.+sd);
     cc*=shd;cc=mix(cc,c0,smoothstep(-.05,-.008,de)*.8);
     if(fl>.5&&de<0.){cp=cc;dm=min(dm,de);}else if(de<dm){cp=cc;dm=de;}
    }
   }
   float dh=r-(.12+.08*o);
   vec3 ch=mix(c3,c3*.75,smoothstep(.0,.15,r));
   ch=mix(ch,c0,smoothstep(-.04,0.,dh)*.7);
   if(dh<0.){cp=ch;}
   dm=min(dm,dh);
   col=cp;a=(1.-smoothstep(-.008,.012,dm))*A;
  }else if(k<6.5){
   vec2 p=(vU-.5)*2.;float r=length(p);
   if(gr<.5){
    // pollen / lueur douce : petit cœur clair, halo
    float core=exp(-r*r*12.),halo=exp(-r*r*4.)*(.75+.25*sin(t*5.));
    col=mix(c2,c3,core);a=clamp(core*.95+halo*.22,0.,1.)*A*(1.-smoothstep(.85,1.,r));
    glw=c2*halo*.25*A*(1.-smoothstep(.85,1.,r));
   }else{
    // spore piquante : boule à pointes, contour sombre, lueur de l'accent
    float an=atan(p.y,p.x);float sp=.4+.08*pow(abs(sin(an*5.5+sd*5.)),3.);
    float d=r-sp;
    float halo=exp(-r*r*4.)*(1.-smoothstep(.85,1.,r));
    vec3 cb=mix(c2,c1,smoothstep(-.4,.4,dot(p,-Lq)));cb=mix(cb,c3,exp(-pow(length(p+Lq*.15)*5.,2.))*.6);
    cb=mix(cb,c0,smoothstep(-.12,-.02,d)*.85);
    float cov=1.-smoothstep(-.01,.02,d);
    col=cb;a=cov*A;glw=c3*halo*.28*A*(1.-cov);
   }
  }else if(k<7.5){
   // champignon (posé) : pied clair, chapeau bombé tacheté, lamelles sombres, contour ; gr : trio
   vec2 p=vec2((vU.x-.5)*W/max(Hh,.01),vU.y);
   float dm=1e3;vec3 cc=c1;
   for(int i=0;i<3;i++){
    if(i>0&&gr<.5)break;
    float fi=float(i);
    float bx=i==0?0.:(i==1?-.32*W/max(Hh,.01):.3*W/max(Hh,.01));float s=i==0?(gr>.5?.85:1.):(i==1?.55:.45);
    vec2 q=vec2(p.x-bx,p.y)/s;
    float dst=cap(q,vec2(0.,0.),vec2(.02,.58),.085+.04*(1.-q.y))*s;
    float e=length((q-vec2(0.,.58))/vec2(.46,.36))-1.;
    float yu=.54-.12*pow(q.x/.46,2.);
    float dc=max(e*.3,(yu-q.y))*s;
    float dd=min(dst,dc);
    if(dd<dm||dd<0.){
     vec3 k1;
     if(dc<dst){
      float top=smoothstep(.55,.92,q.y);
      k1=mix(c1*.8,c1,top);k1=mix(k1,c2,exp(-pow(length(q-vec2(-.15,.82))*4.,2.))*.5);
      vec2 cg=(q-vec2(0.,.6))*5.5+sd*7.;vec2 ci=floor(cg);vec2 cf=fract(cg)-.5-(vec2(h1(ci.x+ci.y*7.+sd),h1(ci.y+ci.x*3.+sd))-.5)*.4;
      float spot=(1.-smoothstep(.16,.22,length(cf)))*step(.35,h1(ci.x*3.+ci.y+sd*5.))*step(yu+.04,q.y);
      k1=mix(k1,c3,spot*.95);
      float gl=(1.-smoothstep(0.,.06,q.y-yu))*step(yu-.02,q.y);k1=mix(k1,c0*1.4,gl*.8);
      glw+=c3*spot*.12*A;
     }else{k1=mix(c2*.9,c2,smoothstep(-.1,.1,q.x));k1=mix(k1,vec3(.95,.92,.85),.25);}
     k1=mix(k1,c0,smoothstep(-.035,-.008,dd)*.85);
     if(dd<0.&&(dd<dm||i>0)){cc=k1;}
     dm=min(dm,dd);
    }
   }
   col=cc;a=(1.-smoothstep(-.008,.01,dm))*A;
  }else if(k<8.5){
   vec2 p=(vU-.5)*2.;
   if(gr<.5){
    // graine : amande pointue, sillon clair, contour
    float s=(p.y+.9)/1.8;float wl=.62*pow(max(sin(3.1416*clamp(s,0.,1.)),0.),.6)*(1.-.35*s);
    float d=abs(p.x)-wl;d=max(d,max(-s,s-1.)*.5);
    vec3 cs=mix(c1,c2,smoothstep(-.3,.4,p.x*Lq.x+p.y*Lq.y)*.7);
    cs=mix(cs,c3,(1.-smoothstep(.02,.06,abs(p.x-.12*sin(s*3.)))*.6*step(.15,s)*step(s,.85)));
    if(vX.w>.5){float be=1e3,bu2=0.;
     for(int j=0;j<3;j++){float fj=float(j);float sj=(fj<.5||fj>1.5)?-1.:1.;float yj=-.35+fj*.32;
      float wj=.62*pow(max(sin(3.1416*clamp((yj+.9)/1.8,0.,1.)),0.),.6)*(1.-.35*(yj+.9)/1.8);
      vec2 e=epine(p,vec2(sj*wj*.8,yj),normalize(vec2(sj,.55)),.42,.13);if(e.x<be){be=e.x;bu2=e.y;}}
     if(be<d){cs=mix(c3*.8,vec3(1.),bu2*.4);cs=mix(cs,c0,smoothstep(-.06,-.01,be)*.85);}
     d=min(d,be);
    }
    cs=mix(cs,c0,smoothstep(-.09,-.015,d)*.8);
    col=cs;a=(1.-smoothstep(-.01,.03,d))*A;
   }else{
    // akène à aigrette : graine en bas, tige fine, ombelle de filaments blancs
    float ds=length(vec2(p.x/.12,(p.y+.75)/.2))-1.;ds*=.1;
    float dt=max(abs(p.x)-.018,max(p.y-.3,-.6-p.y));
    vec2 q=p-vec2(0.,.3);float r=length(q),an=atan(q.y,q.x);
    float fil=(1.-smoothstep(.01,.03,abs(fract(an*12./6.2832+sd)-.5)*r*.5))*step(r,.62)*step(-.4,q.y);
    float tipd=step(.5,r)*step(r,.64);
    float m=max(fil,tipd*.8);
    col=mix(c3,c2,.2);
    if(ds<.0||dt<0.)col=mix(c1,c0,.3);
    a=clamp(max(max(1.-smoothstep(-.005,.01,ds),1.-smoothstep(-.005,.01,dt)),m*.85),0.,1.)*A;
   }
  }else if(k<9.5){
   // goutte de sève : tête ronde devant (sens de la vitesse), traîne effilée, reflet blanc
   vec2 p=(vU-.5)*2.;
   float dh=length(p-vec2(0.,.45))-.45;
   float tw=.45*pow(clamp((p.y+1.)/1.45,0.,1.),1.4);
   float dt=max(abs(p.x)-tw,-p.y-1.);
   float d=min(dh,max(dt,p.y-.45));
   vec3 cs=mix(c1,c2,exp(-pow(length(p-vec2(-.05,.35))*2.2,2.))*.8);
   cs=mix(cs,vec3(1.),exp(-pow(length(p-vec2(-.17,.58))*9.,2.))*.9);
   cs=mix(cs,c0,smoothstep(-.1,-.01,d)*.75);
   col=cs;a=(1.-smoothstep(-.01,.03,d))*A*.97;
  }else if(k<10.5&&gr<.5){
   // mousse au sol : tapis bosselé qui s'étend (rv), touffes claires, petites fleurs (cb), bord sombre
   vec2 p=vU-.5;float r=length(p)*2.,an=atan(p.y,p.x);
   float n=fbm(p*5.+sd*3.);
   float R=(.3+.62*clamp(rv,0.,1.))*(.86+(fbF(vec2(an*1.6+sd*4.,sd))-.5)*.4);
   float cov=1.-smoothstep(R-.05,R,r);
   float tf=fbF(p*16.+sd*5.);
   col=mix(c1*.85,c2,smoothstep(.45,.75,tf));col=mix(col,c0,smoothstep(.2,.1,tf)*.5);
   vec2 cg=p*18.+sd*9.;vec2 ci=floor(cg);float fl=(1.-smoothstep(.12,.2,length(fract(cg)-.5)))*step(1.-vX.y*.25,h1(ci.x*5.+ci.y*17.+sd));
   col=mix(col,c3,fl);
   col=mix(col,c0,smoothstep(R-.16,R-.03,r)*.75);
   a=cov*A*.94;
  }else if(k<10.5){
   // touffe d'herbe (posée) : 6 brins effilés en éventail, base sombre, pointes claires
   vec2 p=vec2((vU.x-.5)*2.,vU.y);
   float dm=1e3,yb=0.;
   for(int i=0;i<6;i++){float fi=float(i);
    float x0=(fi/5.-.5)*.5+(h1(fi+sd)-.5)*.1,lean=(fi/5.-.5)*1.3+(h1(fi*3.+sd)-.5)*.4,hi=.55+.45*h1(fi*7.+sd);
    float xc=x0+lean*p.y*p.y*.6;float wb=.1*pow(max(0.,1.-p.y/hi),.8);
    float d=max(abs(p.x-xc)-wb,p.y-hi);if(d<dm){dm=d;yb=p.y/hi;}}
   col=mix(c1*.7,c2,smoothstep(.1,1.,yb));col=mix(col,c0,smoothstep(-.05,-.01,dm)*.8);
   a=(1.-smoothstep(-.01,.02,dm))*A;
  }else if(k<11.5){
   // rocher : polygone à facettes éclairé d'en haut à gauche, dessus plus clair, fissures sombres ; gr : mousse dessus
   // cz 1 : bloc rond (11 facettes peu irrégulières, ombré côté sol) ; cb 1 : veines dorées (accent)
   vec2 p=(vU-.5)*2.*1.12;
   float Nf=vX.z>.5?11.:7.;
   float fi;float d=poly(p,Nf,sd,vX.z>.5?.14:.3,fi);
   float sec=6.2832/Nf;float am=-3.1416+(fi+.5)*sec;vec2 nf=vec2(cos(am),sin(am));
   float lit=dot(nf,Lq);
   float inner=smoothstep(-.32,-.26,d);
   vec3 cs=mix(c2*1.05,mix(c1*.7,c2,.5+.5*lit),inner);
   float cr=1.-smoothstep(.015,.04,abs(fbF(p*2.2+sd*5.)-.5));cs=mix(cs,c0,cr*.7*step(d,-.08));
   cs=mix(cs,c3,smoothstep(.0,.6,dot(p,Lq))*(1.-inner)*.25);
   if(vX.z>.5){vec2 sdn=vec2(-rtU.y,-vUp.y);cs=mix(cs,c0,smoothstep(.1,.95,dot(p,sdn))*.5);}
   if(vX.y>.5){float vg=(1.-smoothstep(.006,.024,abs(fbF(p*1.3+sd*4.)-.5)))*step(d,-.08);cs=mix(cs,c3,vg*.9);glw+=c3*vg*.22*A;}
   if(gr>.5){float mo=smoothstep(.15,.4,dot(p,vec2(-Lq.y,Lq.x)*0.)+dot(p,Lq)+(fbF(p*3.+sd)-.5)*.8);cs=mix(cs,mix(vec3(.30,.46,.14),vec3(.55,.70,.25),fbF(p*9.)),mo*.85);}
   cs=mix(cs,c0,smoothstep(-.09,-.02,d)*.9);
   col=cs;a=(1.-smoothstep(-.02,.02,d))*A;
  }else if(k<12.5){
   vec2 p=(vU-.5)*2.;
   if(gr<.5){
    // éclat de pierre : polygone anguleux allongé, deux facettes, arête claire
    float fi;float d=poly(p*vec2(1.15,1.),5.,sd,.55,fi);
    float lit=step(0.,p.x*Lq.x+p.y*Lq.y*.3);
    vec3 cs=mix(c1*.75,c2,lit*.8);cs=mix(cs,c3,(1.-smoothstep(.0,.06,abs(p.x+.05*p.y)))*.35);
    cs=mix(cs,c0,smoothstep(-.14,-.03,d)*.9);
    col=cs;a=(1.-smoothstep(-.02,.02,d))*A;
   }else{
    // épine volante : corne courbe, base pourpre sombre, pointe claire
    float s=(p.y+1.)*.5;float cx=.25*s*s-.1;float w=.45*pow(max(1.-s,0.),.8)+.01;
    float d=abs(p.x-cx)-w;d=max(d,-s);
    vec3 cs=mix(c1,c2,smoothstep(.2,.9,s));cs=mix(cs,c3,smoothstep(.85,1.,s)*.7);
    cs=mix(cs,c0,smoothstep(-.12,-.02,d)*.85);
    col=cs;a=(1.-smoothstep(-.01,.03,d))*A;
   }
  }else if(k<13.5){
   // poussière : bouffée granuleuse, ombre en bas, grains sombres
   vec2 p=vU-.5;float r=length(p)*2.;
   float n=fbm(p*3.+sd*4.+vec2(t*.1,-t*.2));
   float cov=1.-smoothstep(.2,1.,r+(n-.5)*.8);
   col=mix(c1*.9,c2,.25+.6*n);col=mix(col,c0,smoothstep(0.,.45,-p.y)*.35);
   float gn=smoothstep(.78,.84,fbF(p*18.+sd*9.));col=mix(col,c0,gn*.5);
   col=mix(col,c0,smoothstep(.55,.95,r+(n-.5)*.8)*.45);
   a=cov*A*.8;
  }else if(k<14.5&&gr<.5){
   // tronc / pilier d'écorce (posé) : pied évasé, sillons d'écorce, dessus cassé (bois clair), contour
   // cz : conique (0 = presque droit, 1 = très effilé) ; cw 1 = bûche : bout arrondi qui montre les cernes
   vec2 p=vec2((vU.x-.5)*2.,vU.y);
   float bu=step(.5,vX.w);
   float flare=1.+.6*pow(max(0.,1.-p.y/.16),2.)*(1.-bu);
   float tp=.2+.45*vX.z;
   float tw=.4*(1.-tp*p.y)*flare+(fbF(vec2(p.y*4.,sd*5.))-.5)*.06;
   float top=.93+(fbF(vec2(p.x*4.+sd*3.,1.))-.5)*.1;
   float d=max(abs(p.x)-tw,p.y-top);
   float de=1e3,rr=0.;
   if(bu>.5){
    float hw=W*.5,tt=.4*(1.-tp*.92),rx=tt*hw,ry=rx*.6,yc=Hh-ry-.02;
    vec2 q=vec2(p.x*hw,p.y*Hh-yc);
    de=(length(q/vec2(rx,ry))-1.)*min(rx,ry);rr=length(q/vec2(rx,ry));
    float db=max((abs(p.x)-tw)*hw,p.y*Hh-yc);
    d=min(db,de)/hw;
   }
   float g=fbF(vec2(p.x/max(tw,.05)*1.4+sd,p.y*2.2));
   float gro=smoothstep(.6,.85,abs(sin(p.x/max(tw,.05)*6.+g*5.)));
   vec3 cs=mix(c1,c2,clamp(.5-p.x/max(tw,.05)*Lq.x*.5,0.,1.)*.75);
   cs=mix(cs,c0,gro*.55);
   if(bu<.5)cs=mix(cs,c3,(1.-smoothstep(.0,.05,top-p.y))*.8);
   else if(de<0.){
    float nr=fbF(vec2(rr*3.+sd,atan(p.x,p.y)*.5));
    float cer=1.-smoothstep(.06,.16,abs(fract(rr*4.2+nr*.35)-.5));
    cs=mix(c3,c2,rr*.6);cs=mix(cs,c1*.8,cer*.6);cs=mix(cs,c1*.5,(1.-smoothstep(.06,.14,rr))*.8);
    cs=mix(cs,c0,smoothstep(.8,.97,rr)*.9);
   }
   cs=mix(cs,c0,smoothstep(-.09,-.015,d)*.85);
   col=cs;a=(1.-smoothstep(-.012,.012,d))*A;
  }else if(k<14.5){
   // pic de roche (posé) : aiguille cassée à deux faces (claire / sombre), strates, fissures ; cb veines dorées, cz mousse
   vec2 p=vec2((vU.x-.5)*2.,vU.y);
   float xc=(h1(sd*5.)-.5)*.35*p.y;
   float j=(fbF(vec2(p.y*5.,sd*7.))-.5)*.16*(1.-p.y);
   float ws=.82*pow(max(0.,1.-p.y),.8)*(.9+.2*h1(sd))+j;
   float wl=ws*(1.+(h1(sd*3.)-.5)*.35),wr=ws*(1.-(h1(sd*3.)-.5)*.35);
   float x=p.x-xc;
   float d=max(x-wr,-x-wl);
   float rid=(h1(sd*9.)-.5)*.2*ws;
   float lit=step(rid,x)*0.+step(x,rid);
   if(Lq.x>0.)lit=1.-lit;
   vec3 cs=mix(c1*.9,c2*1.05,lit*.9);
   cs=mix(cs,c3*.7+c2*.3,(1.-smoothstep(.0,.04,abs(x-rid)))*.55);
   if(vX.w<.5){
   float sta=smoothstep(.8,.95,abs(sin(p.y*16.+fbF(vec2(p.x*3.,p.y*2.+sd))*4.)));cs=mix(cs,c0,sta*.3);
   float cr=1.-smoothstep(.012,.035,abs(fbF(vec2(p.x*3.+sd,p.y*2.))-.5));cs=mix(cs,c0,cr*.6);
   }else{cs=mix(c1,c2,clamp(.5+x/max(ws,.05)*.5*(Lq.x>0.?1.:-1.),0.,1.)*.8);cs=mix(cs,c3,smoothstep(.62,.9,p.y)*.9);}
   if(vX.z>.5){float mo=smoothstep(.55,.7,fbF(p*4.+sd*3.))*smoothstep(.7,.1,p.y);cs=mix(cs,mix(vec3(.30,.46,.14),vec3(.55,.70,.25),fbF(p*11.)),mo);}
   if(vX.y>.5){float vg=(1.-smoothstep(.004,.016,abs(fbF(vec2(p.x*1.6+sd*4.,p.y*1.2))-.5)))*step(d,-.06)*smoothstep(.95,.3,p.y);cs=mix(cs,c3,vg*.85);glw+=c3*vg*.25*A;}
   cs=mix(cs,c0,smoothstep(-.1,-.02,d)*.9);
   col=cs;a=(1.-smoothstep(-.015,.015,d))*A;
  }else if(k<15.5){
   // fissure au sol : branches dentelées qui partent du centre jusqu'à rv, cœur lumineux (accent), bords sombres, tache
   vec2 p=vU-.5;float r=length(p)*2.,an=atan(p.y,p.x);
   float R=max(rv,.01);float best=1e3,wd=.02;
   for(int i=0;i<9;i++){float fi=float(i);if(fi>=7.+floor(h1(sd)*2.99))break;
    float th=(fi+h1(fi+sd*3.)*.6)*6.2832/(7.+floor(h1(sd)*2.99));
    float thb=th+(fbF(vec2(r*3.5+fi*3.,sd*5.))-.5)*.7;
    float da=abs(mod(an-thb+3.1416,6.2832)-3.1416)*r;
    float li=R*(.55+.45*h1(fi*7.+sd));
    float w=.045*(1.-clamp(r/li,0.,1.))+.006;
    float di=max(da-w,(r-li)*.5);if(di<best){best=di;wd=w;}}
   float dc=r-.1*R;float d=min(best,dc);
   float core=1.-smoothstep(-wd*.5,0.,d);
   float cov=1.-smoothstep(0.,.03,d);
   float stain=exp(-max(d,0.)*22.)*smoothstep(R*1.05,R*.6,r)*.5;
   col=mix(c0,c3,core*.9);
   a=max(cov,stain)*A;
   glw=c3*core*.3*A;
  }else if(k<16.5){
   // onde au sol : anneau de poussière (ombre intérieure) ; gr : anneau doux et clair (soin), sans ombre
   vec2 p=vU-.5;float r=length(p)*2.,an=atan(p.y,p.x);
   float n=fbF(vec2(an*2.5+sd*5.,r*3.-t*1.2));
   float b=abs(r-.8+(n-.5)*.12);
   float ring=1.-smoothstep(0.,.1+.07*n,b);
   if(gr<.5){float sh=(1.-smoothstep(0.,.12,abs(r-.64)));col=mix(c0,mix(c1,c2,n),ring);a=max(ring*(.75+.25*n),sh*.6)*A*(1.-smoothstep(.97,1.,r));}
   else{float sp=smoothstep(.72,.8,fbF(vec2(an*6.+sd,r*5.)));col=mix(c2,c3,sp);a=ring*(.6+.3*n+sp*.3)*A*(1.-smoothstep(.97,1.,r));glw=c3*sp*ring*.2*A;}
  }else if(k>18.5){
   vec2 p=(vU-.5)*2.;float r=length(p);
   if(k<19.5){
    // 19 nuage doux : bouffée à bruit animé (un bruit en déforme un autre), bord en choux-fleurs qui s'érode en vieillissant,
    // ombre propre (le bruit décalé vers la lumière donne le relief : dessus clair, creux sombres), cœur plus dense ;
    // gr : gaz (volutes qui ondulent, lueur de l'accent)
    vec2 q=p*.62+vec2(sd*5.3,sd*2.9);
    vec2 dw=vec2(t*.08,-t*.15);
    float w1=fbm(q*1.6+dw);
    vec2 qq=q*1.05+vec2(w1*1.1-t*.06,w1*.9+t*.11);
    float w2=fbF(qq);
    float w3=fbF(qq+Lq*.16);
    float er=.42-ph*.3;
    float d=r+(w2-.5)*(gr>.5?1.35:1.1)+(w1-.5)*.3;
    float dens=smoothstep(.0,.5,er+.45-d);
    float core=exp(-r*r*2.);
    float lit=clamp(.55+(w2-w3)*5.+dot(p,Lq)*.35,0.,1.);
    vec3 cc=mix(c0,c1,smoothstep(.0,.45,lit));cc=mix(cc,c2,smoothstep(.5,1.,lit)*.85);
    cc=mix(cc,c0,smoothstep(.2,1.,-p.y)*.25*(1.-lit));
    cc=mix(cc,c3,smoothstep(.85,1.,lit)*.3);
    if(gr>.5){float vo=sin((p.x*2.+w2*3.6)*3.1416+t*1.5+sd*6.);float sv=smoothstep(.45,1.,vo)*dens;
     cc=mix(cc,c2,sv*.4);glw=c3*(core*.22+sv*.16)*dens*A;dens*=.7+.4*smoothstep(-.3,1.,vo);}
    col=cc;a=clamp(dens,0.,1.)*A*(.78+.22*core);
   }else if(k<20.5){
    // 20 décalque au sol qui s'étend (rv), bord irrégulier : cz 0 mycélium (réseau de filaments ramifiés, feutre,
    // front lumineux), cz 1 fissures où luit la sève, cz 2 flaque qui bouillonne ; cw = force de la lueur
    float an=atan(p.y,p.x);
    float R=max(rv,.01)*(.8+(fbF(vec2(an*1.4+sd*7.,sd*3.))-.5)*.55);
    float m=vX.z,gl=.4+vX.w;
    float rim=1.-smoothstep(R*.9,R*1.02,r);
    if(m<.5){
     float n1=fbF(p*2.4+sd*5.),n2=fbF(p*5.2+sd*9.+n1*.7),n3=fbF(p*10.5+sd*3.+n2*.5);
     float f1=1.-smoothstep(.0,.04,abs(n1-.5)),f2=1.-smoothstep(.0,.032,abs(n2-.5)),f3=1.-smoothstep(.0,.028,abs(n3-.5));
     float ray=1.-smoothstep(.0,.05,abs(sin(an*9.+(fbF(vec2(r*2.5,an*.8+sd))-.5)*6.))*r*.5);
     float fil=max(max(f1,f2*.9),max(f3*.6,ray*.6*smoothstep(.1,.5,r)))*(1.-smoothstep(R*.7,R,r));
     float felt=(1.-smoothstep(R*.1,R*.85,r))*(.3+.45*n3);
     float front=exp(-pow((r-R*.82)*6.,2.))*fil;
     col=mix(c0,c1*.8,felt*.8);col=mix(col,c2,fil*.85);col=mix(col,c3,front*.75);
     a=clamp(max(fil*.95,felt*.6),0.,1.)*A*rim;
     glw=c3*(front*.5+fil*.06)*gl*A*rim;
    }else if(m<1.5){
     float n1=fbF(p*1.8+sd*4.),n2=fbF(p*4.+sd*8.+n1);
     float cr=max(1.-smoothstep(.0,.03,abs(n1-.5)),(1.-smoothstep(.0,.022,abs(n2-.5)))*.8)*(1.-smoothstep(R*.6,R,r));
     float sc=(1.-smoothstep(R*.2,R,r))*.45;
     col=mix(c0,c0*.6,sc);col=mix(col,c3,cr);
     a=clamp(max(cr,sc),0.,1.)*A*rim;
     glw=(c3*cr*.6+c2*cr*.2)*gl*A*rim*(.8+.2*sin(t*6.));
    }else{
     float n1=fbF(p*2.+sd*3.),n2=fbF(p*6.+sd*5.);
     float dd=r-R*(.82+(n1-.5)*.4);
     float cov=1.-smoothstep(-.04,.02,dd);
     float dep=clamp(-dd/max(R,.1),0.,1.);
     vec3 cs=mix(c1*.7,c0*.8,smoothstep(.0,.5,dep));
     cs=mix(cs,c1,(n2-.5)*.6+.2);
     cs=mix(cs,c2*.9,(1.-smoothstep(.0,.045,abs(dd+.035)))*.6);
     float hl=exp(-pow(length((p-Lq*R*.32)*vec2(1.,2.2))*3.2,2.))*.6;cs=mix(cs,c3,hl*.55);
     vec2 cg=p*6.+sd*7.;vec2 ci=floor(cg);vec2 cf=fract(cg)-.5;float hb=h1(ci.x*7.+ci.y*13.+sd);
     float bp=fract(t*.8+hb);float br=.05+.26*bp;
     float bub=(1.-smoothstep(.02,.07,abs(length(cf)-br)))*step(.62,hb)*(1.-smoothstep(.75,1.,bp))*step(dd,-.06);
     float bin=(1.-smoothstep(br*.4,br,length(cf)))*step(.62,hb)*(1.-smoothstep(.75,1.,bp))*step(dd,-.06);
     cs=mix(cs,c2,bub*.75);cs=mix(cs,c3,bin*hl*.3);
     col=cs;a=cov*A*.95;glw=c3*(bub*.3+hl*.15)*gl*A*cov;
    }
   }else if(k<21.5){
    // 21 ombre de contact (au sol) : tache sombre douce sous un objet posé
    float sh=pow(1.-smoothstep(0.,1.,r),1.5);
    col=vec3(0.);a=sh*A*.6;
   }else if(k<22.5){
    // 22 halo : lueur douce additive (rien de plein, pas de disque dur), pulsée ; gr : couché au sol
    float g=exp(-r*r*3.2)*(1.-smoothstep(.75,1.,r));float co=exp(-r*r*16.);
    float pu=.85+.15*sin(t*7.+sd*9.);
    col=vec3(0.);a=0.;glw=(mix(c2,c3,co)*g*.65+c3*co*.25)*A*pu;
   }else{
    // 23 grain fin : gr 0 grain lumineux (cœur clair, petite lueur ; étiré selon la vitesse s'il a une traînée) ;
    // gr 1 spore mate à liseré sombre, éclairée d'un côté
    if(gr<.5){float co=exp(-r*r*9.);float ha=exp(-r*r*2.5)*(1.-smoothstep(.85,1.,r));
     col=mix(c2,c3,co);a=clamp(co*1.25,0.,1.)*A;glw=c2*ha*.3*A;}
    else{float d=r-.62;float cov=1.-smoothstep(-.06,.04,d);
     vec3 cb=mix(c1,c2,smoothstep(-.5,.6,dot(p,Lq)));cb=mix(cb,c3,exp(-pow(length(p-Lq*.25)*4.,2.))*.5);
     cb=mix(cb,c0,smoothstep(-.2,-.02,d)*.85);col=cb;a=cov*A;}
   }
  }else if(k>17.5){
   // dôme de protection (posé) : demi-bulle translucide qui grandit avec rv, liseré clair, contour sombre fin,
   // reflets en losanges très doux ; corps presque transparent (on voit l'allié dedans)
   vec2 p=vec2((vU.x-.5)*2.,vU.y);
   float R=max(rv,.02);vec2 q=p/R;float r=length(q);
   float d=r-1.;
   float rim=1.-smoothstep(.0,.09,abs(r-.93));
   float fr=pow(clamp(r,0.,1.),3.);
   vec2 hx=q*vec2(5.,5.6);hx.x+=step(1.,mod(floor(hx.y),2.))*.5;vec2 hf=abs(fract(hx)-.5);
   float cel=(1.-smoothstep(.36,.46,max(hf.x,hf.y)))*0.+smoothstep(.40,.47,max(hf.x,hf.y));
   float sp=exp(-pow(length(q-vec2(-.42,.62))*3.2,2.));
   col=mix(c1,c2,fr);col=mix(col,c3,rim*.8+sp*.7);col=mix(col,c0,smoothstep(.97,1.,r)*.9);
   float al=.2+.3*fr+cel*.14*(1.-fr)+rim*.72+sp*.35;
   a=al*(1.-smoothstep(1.,1.025,r))*step(0.,q.y)*A;
   glw=c3*rim*.12*A;
  }else{
   // souffle de brise : trait courbe effilé, plus épais à l'avant, liseré
   vec2 p=(vU-.5)*2.;
   float s=(p.y+1.)*.5;
   float dd=abs(length(p-vec2(1.25+.2*(h1(sd)-.5),0.))-1.35);
   float th=.025+.13*pow(clamp(s,0.,1.),1.3)*(1.-smoothstep(.82,1.,s));
   float cov=(1.-smoothstep(th*.6,th,dd))*step(abs(p.y),.98);
   float edge=(1.-smoothstep(th,th+.06,dd))*(1.-cov)*step(abs(p.y),.98);
   col=mix(c2,c3,s);col=mix(col,c1,edge);
   a=clamp(cov*(.3+.7*s)+edge*.35*s,0.,1.)*A;
  }
  if(a<.01&&dot(glw,glw)<1e-4)discard;
  gl_FragColor=vec4(col*a+glw,a);
 }`;

 function bruit(){
  const N=64,G=16,v=new Float32Array(G*G);for(let i=0;i<G*G;i++)v[i]=Math.random();
  const d=new Uint8Array(N*N*4);
  const nz=(u,w,P)=>{const i=Math.floor(u),j=Math.floor(w),fx=u-i,fy=w-j,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
   const at=(x,y)=>v[(y%P)*G+(x%P)];const a=at(i,j),b=at(i+1,j),c=at(i,j+1),e=at(i+1,j+1);
   return a+(b-a)*sx+((c+(e-c)*sx)-(a+(b-a)*sx))*sy};
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,w=y/N;
   const n=nz(u*4,w*4,4)*.5+nz(u*8,w*8,8)*.3+nz(u*16,w*16,16)*.2;
   const k=(y*N+x)*4;d[k]=d[k+1]=d[k+2]=Math.round(n*255);d[k+3]=255}
  const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
 }
 function setup(){
  if(FL.mesh||!window.THREE)return;
  const base=new THREE.PlaneGeometry(1,1);
  const g=new THREE.InstancedBufferGeometry();
  g.setIndex(base.index);g.setAttribute('position',base.attributes.position);g.setAttribute('uv',base.attributes.uv);
  const mkA=(n)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(MAXI*n),n);a.setUsage(THREE.DynamicDrawUsage);return a};
  FL.attr={aPos:mkA(3),aDir:mkA(3),aSize:mkA(2),aPar:mkA(4),aX:mkA(4)};
  for(const k in FL.attr)g.setAttribute(k,FL.attr[k]);
  g.instanceCount=0;
  const pt=new THREE.DataTexture(FL.pdat,4,256,THREE.RGBAFormat);pt.magFilter=pt.minFilter=THREE.NearestFilter;pt.wrapS=pt.wrapT=THREE.ClampToEdgeWrapping;pt.needsUpdate=true;FL.ptex=pt;
  const m=new THREE.RawShaderMaterial({uniforms:{uT:{value:0},uN:{value:bruit()},uP:{value:pt}},vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,depthTest:true,
   side:THREE.DoubleSide,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
  const me=new THREE.Mesh(g,m);me.frustumCulled=false;me.renderOrder=63;me.name='natureMoteur';
  FL.geo=g;FL.mat=m;FL.mesh=me;
 }

 /* ------------------------------------------------------------------ boucle */
 // ordre de dessin : sol (fissure, mousse, onde), poussière de fond, posés (racine, tronc / pics, champignon, ronce,
 // liane, herbe), puis ce qui vole (rochers, éclats, graines, sève, feuilles, pétales, fleurs, brise, pollen)
 const ORDK={15:0,10:1,16:2,13:3,2:4,14:5,7:6,0:7,1:8,11:10,12:11,8:12,9:13,3:14,4:15,5:16,17:17,6:18,18:19};
 const NB=20,BK=[];for(let i=0;i<NB;i++)BK.push([]);
 const ordre=p=>p.ordre!==undefined?Math.max(0,Math.min(NB-1,p.ordre|0)):(p.k===10&&p.gr?9:(ORDK[p.k]===undefined?10:ORDK[p.k]));
 function add(o){
  if(!H||!H.V())return null;
  if(FL.list.length>=MAXI){ST.refus++;return null}
  if(o.opt&&FL.list.length>=OPT){ST.refusOpt++;return null}
  if(o.k>=19&&total()>=budget()*(o.opt?.85:1)){ST.refusDetail=(ST.refusDetail||0)+1;return null}
  const p=Object.assign({k:3,gr:0,pal:PAL,x:0,y:0,z:0,vx:0,vy:0,vz:0,dx:0,dy:1,dz:0,w:1,h:1,gw:0,gh:0,age:0,life:500,sd:Math.random(),a:1,up:0,drag:0,
   fin:.12,fout:.35,f:null,L:0,rv:1,cb:0,cz:0,cw:0,g:H.G(),t0:performance.now()},o);
  p.pal=palN(p.pal);
  if(p.life>=1e6){p.fin=0;p.fout=0}   // forme à durée infinie : apparaît tout de suite, s'éteint à la main (life=age+ms, retire)
  if((p.k===15||p.k===16||(p.k===10&&!p.gr))&&o.dy===undefined){p.dy=0;if(o.dx===undefined){p.dx=Math.random()-.5;p.dz=Math.random()-.5}}
  if(p.pousse)p.rv=0;
  if(p.age<0)p.t0+=-p.age;   // départ retardé : le temps réel commence à la fin du retard
  FL.list.push(p);if(FL.list.length>ST.max)ST.max=FL.list.length;if(total()>(ST.total||0))ST.total=total();go();return p;
 }
 function go(){
  setup();
  const now=performance.now(),G=H.G();
  if(FL.run&&now-FL.lastTick<600&&FL.g===G){attach();return}
  if(FL.g!==G){FL.list=FL.list.filter(p=>p.g===G);VO.list=VO.list.filter(p=>p.g===G);vrecompte()}
  FL.g=G;FL.run=true;FL.lastTick=now;attach();loop();
 }
 function attach(){const T3=H.T3();if(FL.mesh&&T3&&T3.fx&&FL.mesh.parent!==T3.fx)T3.fx.add(FL.mesh)}
 function detach(){if(FL.mesh&&FL.mesh.parent)FL.mesh.parent.remove(FL.mesh);if(FL.geo)FL.geo.instanceCount=0;vdetach()}
 function vider(){FL.list.length=0;VO.list.length=0;VO.cnt.fill(0);FL.run=false;detach()}
 function vrecompte(){VO.cnt.fill(0);VO.list.forEach(p=>{if(p.kind>=0&&!p._mort)VO.cnt[p.kind]++})}
 function loop(){
  const D=250;let last=0;const g=FL.g,tok=++FL.tok;   // jeton : une boucle relancée fait sortir l'ancienne
  // garde-fou : combat quitté pendant que des formes vivaient (animations vidées) -> tout est retiré
  // (vérifié toutes les secondes tant que cette boucle est la dernière : un combat quitté juste après un départ de
  //  boucle laissait sinon des formes dans la liste, hors scène, jusqu'au combat suivant)
  const garde=()=>setTimeout(()=>{if(FL.tok!==tok||!FL.run)return;if(FL.g===g&&H.G()!==g)vider();else garde()},1000);garde();
  H.tw(D,p=>{if(FL.tok!==tok)return;const e=p*D,dt=e-last;last=e;tick(dt)},H.lin).then(()=>{
   if(FL.g!==g||FL.tok!==tok)return;
   if((FL.list.length||VO.list.length)&&H.G()===g)loop();else vider();
  });
 }
 const eo=q=>1-Math.pow(1-Math.max(0,Math.min(1,q)),3);
 function tick(dt){
  FL.lastTick=performance.now();
  if(H.G()!==FL.g){FL.list.length=0;return}
  if(dt<=0)return;const s0=dt/1000;FL.t+=s0;FL.mat.uniforms.uT.value=FL.t%1000;
  const now=performance.now();
  let cr=null,cu=null;try{const e=H.T3().camera.matrixWorld.elements;cr=[e[0],e[1],e[2]];cu=[e[4],e[5],e[6]]}catch(e){}
  const L=FL.list;let lx=0,ly=0,lz=0,li=0,lb=0,lp=0;
  for(let i=L.length-1;i>=0;i--){
   const p=L[i];
   // vrai:1 (formes du « détail » seulement) : âge et mouvement en temps réel, le ralenti du coup ne les étire pas
   let s=s0;if(p.vrai){const d=p._lt===undefined?dt:Math.min(100,now-p._lt);p._lt=now;s=d/1000;p.age+=d}else p.age+=dt;
   if(p.age>=p.life){L.splice(i,1);continue}
   const ph=p.age/p.life;
   if(p.f){try{const o=PAL;PAL=p.pal;p.f(p,ph,s);PAL=o}catch(e){p.f=null;ST.erreurs++;console.error('natureMoteur',e)}}
   else if(p.age>=0){
    p.vy+=p.up*s;if(p.drag){const k=Math.max(0,1-p.drag*s);p.vx*=k;p.vy*=k;p.vz*=k}
    if(p.sway){const w=Math.sin(p.age*.004+p.sd*20);p.vx+=w*p.sway*s*3;p.vz+=Math.cos(p.age*.0033+p.sd*11)*p.sway*s*2}
    p.x+=p.vx*s;p.y+=p.vy*s;p.z+=p.vz*s;
    if((p.k===9||p.k===12||p.k===23&&p.trainee)&&!p.fixe&&(p.vx||p.vy||p.vz)){p.dx=p.vx;p.dy=p.vy;p.dz=p.vz}
    if(p.sol&&p.y<(p.solY||.04)){p.y=p.solY||.04;p.vy=0;p.vx*=.5;p.vz*=.5;if(p.rot)p.rot*=.7}
   }
   if(p.age>=0){
    p.w+=p.gw*s;p.h+=p.gh*s;
    // pousse / croissance / montée (temps du jeu, ou temps réel si reel:1 : rien ne traîne sous le ralenti)
    const tt=p.reel?now-p.t0:p.age;
    let gEnv=1;
    if(p.pousse)p.rv=eo(tt/p.pousse)*(p.rvMax||1);
    if(p.croit)gEnv=eo(tt/p.croit);
    p._m=p.monte?eo(tt/p.monte):1;
    if(p.retire){const rest=p.life-p.age;if(rest<p.retire){const q=Math.max(0,rest/p.retire);if(p.pousse)p.rv*=q;else if(p.monte)p._m*=q;else gEnv*=q}}
    p._g=gEnv;
    if(p.rot!==undefined&&p.rot!==0||p.an!==undefined){p.an=(p.an||0)+(p.rot||0)*s;
     if(cr){const sa=-Math.sin(p.an),ca=Math.cos(p.an);p.dx=cr[0]*sa+cu[0]*ca;p.dy=cr[1]*sa+cu[1]*ca;p.dz=cr[2]*sa+cu[2]*ca}}
    if(p.flip){p.fa=(p.fa||p.sd*6)+p.flip*s;p._wf=.18+.82*Math.abs(Math.cos(p.fa))}
   }
   if(p.L){const e=env(p,ph)*p.L;lx+=p.x*e;ly+=p.y*e;lz+=p.z*e;li+=e;if(e>lb){lb=e;lp=p.pal}}
  }
  for(let b=0;b<NB;b++)BK[b].length=0;
  for(const p of L)if(p.k>=0)BK[ordre(p)].push(p);
  const A=FL.attr,P=A.aPos.array,Dd=A.aDir.array,S=A.aSize.array,Q=A.aPar.array,X=A.aX.array;let n=0;
  for(let b=0;b<NB;b++)for(const p of BK[b]){
   const ph=p.age/p.life,a=p.a*env(p,ph);if(a<=.003||p.w<=0||p.h<=0)continue;
   const gE=p._g===undefined?1:p._g,mE=p._m===undefined?1:p._m;if(gE<=.002||mE<=.002)continue;
   P[n*3]=p.x;P[n*3+1]=p.y;P[n*3+2]=p.z;
   const dx=p.dx,dy=p.dy,dz=p.dz,dl=Math.hypot(dx,dy,dz)||1;Dd[n*3]=dx/dl;Dd[n*3+1]=dy/dl;Dd[n*3+2]=dz/dl;
   S[n*2]=p.w*gE*(p._wf||1);S[n*2+1]=p.h*gE*mE;
   Q[n*4]=p.sd*13.7%1*7+(p.gr?8:0)+p.pal*16;Q[n*4+1]=Math.max(0,ph);Q[n*4+2]=Math.min(1,a);Q[n*4+3]=p.k;
   X[n*4]=Math.max(0,p.rv);X[n*4+1]=p.cb||0;X[n*4+2]=p.cz||0;X[n*4+3]=p.cw||0;
   n++;
  }
  FL.geo.instanceCount=n;
  // n'envoyer à la carte graphique que les n places utilisées
  for(const k in A){const at=A[k];if(at.updateRange){at.updateRange.offset=0;at.updateRange.count=Math.max(1,n)*at.itemSize}at.needsUpdate=true}
  if(n)attach();
  vtick(dt,now);
  const T3=H.T3();
  if(li>.05&&T3&&T3.fl){const I=Math.min(1.2,li*.45);if(T3.fl.intensity<I){T3.fl.color.set(LC[lp]||'#ffffff');T3.fl.position.set(lx/li,Math.max(1.2,ly/li),lz/li);T3.fl.intensity=I}}
 }
 function env(p,ph){if(ph<0)return 0;return (p.fin>0?Math.min(1,ph/p.fin):1)*(p.fout>0?Math.min(1,(1-ph)/p.fout):1)}
 const LOW=()=>{try{return H.QL()===0}catch(e){return false}};
 const R=(a,b)=>a+Math.random()*(b-a);
 const rs=()=>Math.random()-.5;
 const n2=(a,b)=>LOW()?a:b;
 const nb=n=>LOW()?Math.max(1,Math.ceil(n/2)):n;

 /* ------------------------------------------------------------------ placement */
 const V=(x,y,z)=>new THREE.Vector3(x,y,z);
 function versCam(pos,d){const c=H.T3().camera.position,vx=c.x-pos.x,vz=c.z-pos.z,l=Math.hypot(vx,vz)||1;return{x:pos.x+vx/l*d,y:pos.y||0,z:pos.z+vz/l*d}}
 function zone(fs){if(!fs||!fs.length)return null;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;fs.forEach(x=>{const p=H.upos(x);x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z)});
  return{cx:(x0+x1)/2,cz:(z0+z1)/2,rx:Math.max(2.2,(x1-x0)/2+1.6),rz:Math.max(2.2,(z1-z0)/2+1.6)}}
 const sol=u=>{const p=H.upos(u);return V(p.x,0,p.z)};
 const corps=(u,h=1)=>H.wp(u,h);
 const gueule=u=>H.mouthP(u);
 const cibles=(u,t,ab)=>ab&&ab.t==='enemy'&&t&&!t.dead?[t]:H.foes(u);
 const pt=a=>typeof a==='function'?a():a;

 /* ------------------------------------------------------------------ aides végétales */
 // ronce qui sort du sol : o.haut, o.larg, o.courbe (-1..1), o.dir [x,y,z], o.vite (ms de pousse), o.life, o.lisse (sans épines), o.reel
 function ronce(pos,o={}){
  const h=o.haut||2.4,w=o.larg||h*.45,d=o.dir||[rs()*.5,1,rs()*.3];
  return add({k:0,gr:o.lisse?1:0,pal:o.pal===undefined?PAL:o.pal,x:pos.x,y:pos.y||0,z:pos.z,dx:d[0],dy:d[1],dz:d[2],w,h,pousse:o.vite||260,reel:o.reel,
   cb:o.courbe===undefined?R(-.8,.8):o.courbe,life:o.life||900,fin:.01,fout:o.fout===undefined?.3:o.fout,a:1,age:o.age||0,retire:o.retire,L:o.L||0});
 }
 // n ronces sur un cercle de rayon r autour de pos ; o.penche > 0 = vers le centre, < 0 = vers l'extérieur ; o.etal (ms) = départs étalés
 function ronces(pos,n=5,r=1,o={}){
  const res=[];n=LOW()?Math.max(2,Math.ceil(n*.6)):n;
  for(let i=0;i<n;i++){const a=(o.de||0)+i/n*6.283+R(-.25,.25),c=Math.cos(a),s=Math.sin(a),pk=o.penche===undefined?-.35:o.penche;
   res.push(ronce({x:pos.x+c*r,y:0,z:pos.z+s*r},Object.assign({},o,{haut:(o.haut||2.4)*R(.75,1.2),dir:[-c*pk,1,-s*pk],age:-R(0,o.etal||60),courbe:R(-.9,.9)})))}
  return res;
 }
 // fouet de ronce de a vers b (points ou fonctions) pendant dur ms : la tige se déroule (o.vite ms), ondule ; renvoie la forme
 function fouet(a,b,dur,o={}){
  const larg=o.larg||.9,g=H.G();
  return add({k:0,gr:o.lisse?1:0,w:larg,h:1,life:dur,fin:.02,fout:o.fout===undefined?.2:o.fout,a:1,g,cb:0,pousse:o.vite||dur*.5,reel:o.reel,L:o.L||0,
   f:(p,ph)=>{const A=pt(a),B=pt(b);p.x=A.x;p.y=A.y;p.z=A.z;const dx=B.x-A.x,dy=B.y-A.y,dz=B.z-A.z;p.dx=dx;p.dy=dy;p.dz=dz;
    p.h=Math.max(.3,Math.hypot(dx,dy,dz)*(o.portee||1.05));p.cb=(o.courbe===undefined?.6:o.courbe)*Math.sin(ph*Math.PI*(o.ondes||2)+p.sd*3)}});
 }
 // liane qui s'enroule autour de pos (un brin derrière la cible, un devant) : o.haut, o.larg, o.tours, o.epines, o.double, o.vite
 function liane(pos,o={}){
  const h=o.haut||2.6,w=o.larg||1.9,g=H.G(),sd=Math.random(),res=[];
  const B=versCam(pos,-(o.recul===undefined?.7:o.recul)),F=versCam(pos,o.avance===undefined?.9:o.avance);
  const base={k:1,gr:o.double?1:0,pal:o.pal===undefined?PAL:o.pal,y:0,w,h,pousse:o.vite||420,reel:o.reel,cb:o.tours||2.2,cw:o.epines?1:0,life:o.life||1000,fin:.02,fout:o.fout===undefined?.3:o.fout,a:1,g,sd,retire:o.retire};
  res.push(add(Object.assign({},base,{x:B.x,z:B.z,cz:2})));
  res.push(add(Object.assign({},base,{x:F.x,z:F.z,cz:1})));
  return res;
 }
 // racine arquée qui sort du sol : o.long, o.haut, o.vite, o.life
 function racine(pos,o={}){
  return add({k:2,pal:o.pal===undefined?PAL:o.pal,x:pos.x,y:0,z:pos.z,dx:0,dy:1,dz:0,w:o.long||3,h:o.haut||1.3,pousse:o.vite||300,reel:o.reel,life:o.life||900,fin:.02,fout:o.fout===undefined?.3:o.fout,a:1,age:o.age||0,retire:o.retire});
 }
 function racines(pos,n=4,r=1.2,o={}){const res=[];n=LOW()?Math.max(2,Math.ceil(n*.6)):n;
  for(let i=0;i<n;i++){const a=i/n*6.283+R(-.3,.3);res.push(racine({x:pos.x+Math.cos(a)*r,z:pos.z+Math.sin(a)*r},Object.assign({},o,{long:(o.long||2.6)*R(.8,1.2),haut:(o.haut||1.2)*R(.8,1.2),age:-R(0,o.etal||50)})))}
  return res;}
 // gerbe de feuilles qui tournent et retombent en planant : o.sp, o.up, o.grav, o.taille, o.life, o.vx/vz, o.lame (brins), o.tourne
 function feuilles(pos,n=8,o={}){
  const sp=o.sp===undefined?3:o.sp,ts=o.taille||1,vie=o.life||1100,r=[];n=nb(n);
  for(let i=0;i<n;i++){const a=R(0,6.283),e=R(.3,1),vx=Math.cos(a)*sp*e+(o.vx||0),vz=Math.sin(a)*sp*e+(o.vz||0),vy=R(.4,1.2)*(o.up===undefined?sp*.8:o.up);
   r.push(add({k:o.forme===undefined?3:o.forme,gr:o.lame?1:0,pal:o.pal===undefined?PAL:o.pal,x:pos.x+rs()*(o.etale||0),y:pos.y,z:pos.z+rs()*(o.etale||0),vx,vy,vz,up:-(o.grav===undefined?3.5:o.grav),drag:o.drag===undefined?1.6:o.drag,
    w:(o.lame?.26:.46)*ts,h:(o.lame?.8:.64)*ts,an:R(0,6.283),rot:R(-5,5)*(o.tourne===undefined?1:o.tourne),flip:R(3,7),sway:o.sway===undefined?1.2:o.sway,
    life:vie*R(.8,1.2),age:-R(0,o.etal||0),fin:.05,fout:.35,a:1,opt:i>2?1:0,sol:1}))}
  return r;
 }
 // feuilles qui tournent autour de pos en montant : o.n, o.haut, o.tours, o.life, o.r1 (rayon final)
 function tourbillon(pos,r=1.8,o={}){
  const g=H.G(),vie=o.life||1100,n=nb(o.n||12),tour=o.tours||1.5,res=[],P=()=>pt(pos);
  for(let i=0;i<n;i++){const a0=i/n*6.283,r0=R(.6,1)*r,hy=R(0,1)*(o.haut||2.4),r1=o.r1===undefined?r0*.55:o.r1*R(.8,1.2);
   res.push(add({k:o.forme===undefined?3:o.forme,gr:o.lame?1:0,pal:o.pal===undefined?PAL:o.pal,w:.44*(o.taille||1),h:.6*(o.taille||1),life:vie*R(.75,1),age:-R(0,vie*.15),fin:.1,fout:.35,a:1,g,opt:i>3?1:0,an:R(0,6),rot:R(4,9),flip:R(4,8),
    f:(p,ph)=>{const C=P(),a=a0+ph*tour*6.283,rr=r0+(r1-r0)*ph;p.x=C.x+Math.cos(a)*rr;p.z=C.z+Math.sin(a)*rr;p.y=(C.y||0)+.2+hy*ph+(o.monte||0)*ph}}));
  }
  return res;
 }
 // pétales qui volent et planent : comme feuilles, teinte fleur par défaut
 function petales(pos,n=8,o={}){return feuilles(pos,n,Object.assign({pal:NOM.fleur,grav:2,drag:2.2,taille:.8,sway:1.6},o,{forme:4}))}
 // fleur qui s'ouvre (o.ouvre ms) face à la caméra : o.lotus, o.life, o.rot (rad/s), o.y
 function fleur(pos,sc=1,o={}){
  return add({k:5,gr:o.lotus?1:0,pal:o.pal===undefined?(o.lotus?NOM.lotus:NOM.fleur):o.pal,x:pos.x,y:pos.y===undefined?.6:pos.y,z:pos.z,w:sc,h:sc,pousse:o.ouvre||400,reel:o.reel,an:o.an===undefined?R(0,6.283):o.an,rot:o.rot===undefined?.5:o.rot,
   life:o.life||1200,fin:.03,fout:o.fout===undefined?.3:o.fout,a:1,vy:o.vy||0,age:o.age||0,retire:o.retire,L:o.L||0});
 }
 // pollen doré / lueurs douces qui montent lentement (soin, bonus) : o.etale, o.vy, o.vie, o.taille, o.etal
 function pollen(pos,n=8,o={}){
  n=nb(n);const r=[];
  for(let i=0;i<n;i++){const s=R(.16,.3)*(o.taille||1);
   r.push(add({k:6,pal:o.pal===undefined?NOM.pollen:o.pal,x:pos.x+rs()*(o.etale||1),y:(pos.y||0)+R(0,.5),z:pos.z+rs()*(o.etale||1),vy:R(.5,1.1)*(o.vy||1),vx:rs()*.3,vz:rs()*.3,sway:.5,w:s,h:s,
    life:R(900,1400)*(o.vie||1),age:-R(0,o.etal||0),fin:.2,fout:.4,a:.95,opt:1}))}
  return r;
 }
 // spores piquantes (poison) qui s'étalent en nuage : o.sp, o.vy, o.taille, o.life
 function spores(pos,n=8,o={}){
  n=nb(n);const r=[],sp=o.sp===undefined?1.6:o.sp;
  for(let i=0;i<n;i++){const a=R(0,6.283),e=R(.3,1),s=R(.22,.4)*(o.taille||1);
   r.push(add({k:6,gr:1,pal:o.pal===undefined?NOM.poison:o.pal,x:pos.x,y:(pos.y||0)+R(0,.4),z:pos.z,vx:Math.cos(a)*sp*e,vz:Math.sin(a)*sp*e,vy:R(.2,.8)*(o.vy||1),drag:1.2,sway:.6,w:s,h:s,
    life:(o.life||1200)*R(.8,1.2),age:-R(0,o.etal||0),fin:.12,fout:.4,a:1,opt:i>2?1:0}))}
  return r;
 }
 // champignon qui pousse du sol (o.vite ms) ; o.trio = trois champignons ; o.life
 function champignon(pos,sc=1,o={}){
  return add({k:7,gr:o.trio?1:0,pal:o.pal===undefined?NOM.champignon:o.pal,x:pos.x,y:0,z:pos.z,dx:0,dy:1,dz:0,w:(o.trio?1.5:1)*sc,h:1.15*sc,croit:o.vite||260,reel:o.reel,life:o.life||1000,fin:.01,fout:o.fout===undefined?.3:o.fout,a:1,age:o.age||0,retire:o.retire});
 }
 function champignons(pos,n=5,r=1.3,o={}){const res=[];n=LOW()?Math.max(2,Math.ceil(n*.6)):n;
  for(let i=0;i<n;i++){const a=i/n*6.283+R(-.3,.3),rr=r*R(.6,1.1);res.push(champignon({x:pos.x+Math.cos(a)*rr,z:pos.z+Math.sin(a)*rr},(o.sc||.9)*R(.7,1.2),Object.assign({},o,{age:-R(0,o.etal||80)})))}
  return res;}
 // graine posée (k8) ; o.aigrette = akène de pissenlit
 function graine(pos,sc=1,o={}){return add(Object.assign({k:8,gr:o.aigrette?1:0,pal:o.pal===undefined?PAL:o.pal,x:pos.x,y:pos.y,z:pos.z,w:.42*sc,h:.6*sc,an:R(0,6.283),rot:o.rot===undefined?R(-4,4):o.rot,life:o.life||800,fin:.05,fout:.3,a:1},o.extra||{}))}
 // graine qui vole de a à b (ms) avec traînée de pollen ou de feuilles (o.trainee 'pollen'|'feuilles'|false) ; résout à l'arrivée
 async function tirGraine(a,b,dur,o={}){
  const g=H.G(),sc=o.sc||1,arc=o.arc===undefined?.6:o.arc,ease=o.ease||H.lin,pal=o.pal===undefined?PAL:palN(o.pal);let lt=0;
  const e=add({k:o.forme===undefined?8:o.forme,gr:o.gr||0,pal,x:a.x,y:a.y,z:a.z,w:(o.forme===11?.9:.5)*sc,h:(o.forme===11?.9:.72)*sc,an:0,rot:o.rot===undefined?9:o.rot,life:1e7,fin:0,fout:0,a:1,g,L:o.L===undefined?.25:o.L,cw:o.cw||0});
  try{await H.tw(dur,p=>{if(!e)return;const x=a.x+(b.x-a.x)*p,y=a.y+(b.y-a.y)*p+Math.sin(p*Math.PI)*arc,z=a.z+(b.z-a.z)*p;e.x=x;e.y=y;e.z=z;
    const now=performance.now();if(o.trainee!==false&&now-lt>=(LOW()?70:35)){lt=now;
     if(o.trainee==='feuilles')add({opt:1,k:3,pal,x,y,z,vx:rs(),vy:R(.2,.8),vz:rs(),up:-2,drag:1.5,w:.3*sc,h:.42*sc,an:R(0,6),rot:R(-6,6),flip:R(3,7),life:R(400,600),fin:.05,fout:.5,a:1,g});
     else add({opt:1,k:6,pal:o.palTrainee===undefined?NOM.pollen:palN(o.palTrainee),x:x+rs()*.2,y:y+rs()*.2,z:z+rs()*.2,vx:rs()*.6,vy:R(-.2,.4),vz:rs()*.6,w:.28*sc,h:.28*sc,life:R(300,480),fin:.05,fout:.6,a:.9,g})}
    if(o.pendant)o.pendant(p,e)},ease)}
  finally{if(e)e.life=e.age+1}
 }
 // gouttes de sève qui giclent et retombent (étirées) : o.sp, o.up, o.grav, o.taille, o.life, o.vx/vz
 function seve(pos,n=6,o={}){
  const sp=o.sp===undefined?3:o.sp,ts=o.taille||1,r=[];n=nb(n);
  for(let i=0;i<n;i++){const a=R(0,6.283),e=R(.3,1),vx=Math.cos(a)*sp*e+(o.vx||0),vz=Math.sin(a)*sp*e+(o.vz||0),vy=R(.6,1.3)*(o.up===undefined?sp:o.up);
   r.push(add({k:9,pal:o.pal===undefined?NOM.seve:o.pal,x:pos.x,y:pos.y,z:pos.z,vx,vy,vz,dx:vx,dy:vy,dz:vz,up:-(o.grav===undefined?12:o.grav),drag:.5,w:.16*ts,h:.34*ts,life:(o.life||600)*R(.8,1.2),fin:.03,fout:.4,a:1,opt:i>1?1:0,sol:1}))}
  return r;
 }
 // mousse qui s'étend au sol (o.vite ms) ; o.fleurs (0..2) petites fleurs ; o.life
 function mousse(pos,r=1.5,o={}){return add({k:10,pal:o.pal===undefined?NOM.mousse:o.pal,x:pos.x,y:.035,z:pos.z,w:r*2,h:r*2*R(.85,1),pousse:o.vite||320,reel:o.reel,cb:o.fleurs||0,life:o.life||1400,fin:.03,fout:o.fout===undefined?.4:o.fout,a:o.a||1,age:o.age||0})}
 // touffes d'herbe posées autour de pos
 function herbe(pos,n=4,r=1,o={}){const res=[];n=nb(n);
  for(let i=0;i<n;i++){const a=R(0,6.283),rr=r*Math.sqrt(Math.random());const sc=(o.taille||1)*R(.7,1.2);
   res.push(add({k:10,gr:1,pal:o.pal===undefined?NOM.feuille:o.pal,x:pos.x+Math.cos(a)*rr,y:0,z:pos.z+Math.sin(a)*rr,dx:0,dy:1,dz:0,w:.9*sc,h:.75*sc,monte:o.vite||220,reel:o.reel,life:o.life||1000,fin:.02,fout:.35,a:1,age:-R(0,o.etal||60),opt:1}))}
  return res;}

 // dôme de protection posé sur pos (rayon r), qui grandit lentement (o.vite ms) : soin / bouclier, jamais une attaque
 function dome(pos,r=1.6,o={}){return add({k:18,pal:o.pal===undefined?NOM.pollen:o.pal,x:pos.x,y:pos.y||0,z:pos.z,dx:0,dy:1,dz:0,w:r*2,h:r,pousse:o.vite||500,reel:o.reel,life:o.life||1200,fin:.02,fout:o.fout===undefined?.35:o.fout,a:o.a||1,age:o.age||0,retire:o.retire})}

 /* ------------------------------------------------------------------ aides minérales */
 // rocher à facettes ; o.mousse, o.rot (rad/s), o.life, o.vx..., o.grav
 function rocher(pos,sc=1,o={}){
  return add(Object.assign({k:11,gr:o.mousse?1:0,pal:o.pal===undefined?PAL:o.pal,x:pos.x,y:pos.y===undefined?sc*.45:pos.y,z:pos.z,w:sc,h:sc*R(.85,1),an:R(0,6.283),rot:o.rot===undefined?0:o.rot,life:o.life||700,fin:.03,fout:.3,a:1},o.extra||{}));
 }
 // rocher qui vole de a à b (ms) : o.arc, o.roule (il roule au sol), o.sc, o.poussiere (traînée), résout à l'arrivée ; o.garder = rendre le rocher vivant
 async function tirRocher(a,b,dur,o={}){
  const g=H.G(),sc=o.sc||1,arc=o.arc===undefined?.8:o.arc,ease=o.ease||H.lin,pal=o.pal===undefined?PAL:palN(o.pal);let lt=0;
  const e=add({k:11,gr:o.mousse?1:0,pal,x:a.x,y:a.y,z:a.z,w:sc,h:sc*.92,an:0,rot:o.rot===undefined?(o.roule?-9:-5):o.rot,life:1e7,fin:0,fout:0,a:1,g,ordre:o.ordre});
  try{await H.tw(dur,p=>{if(!e)return;const x=a.x+(b.x-a.x)*p,z=a.z+(b.z-a.z)*p;
    const y=o.roule?sc*.46+Math.abs(Math.sin(p*Math.PI*3))*.25*sc:a.y+(b.y-a.y)*p+Math.sin(p*Math.PI)*arc;e.x=x;e.y=y;e.z=z;
    const now=performance.now();if(o.poussiere!==false&&now-lt>=(LOW()?80:40)){lt=now;
     add({opt:1,k:13,pal:o.palPoussiere===undefined?NOM.terre:palN(o.palPoussiere),x:x+rs()*.3*sc,y:Math.max(.25,y-.3*sc),z:z+rs()*.3*sc,vy:R(.2,.6),vx:rs()*.6,vz:rs()*.6,drag:1.5,w:.9*sc,h:.8*sc,gw:1.2,gh:1,life:R(450,650),fin:.1,fout:.6,a:.75,g});
     if(Math.random()<(o.roule?.6:.3))add({opt:1,k:12,pal,x,y:Math.max(.2,y-.3*sc),z,vx:rs()*3,vy:R(1,3),vz:rs()*3,up:-12,w:.14*sc,h:.26*sc,life:R(300,450),fin:.03,fout:.4,a:1,g,sol:1})}
    if(o.pendant)o.pendant(p,e)},ease)}
  finally{if(e&&!o.garder)e.life=e.age+1}
  return e;
 }
 // éclats de pierre qui partent et retombent : o.sp, o.up, o.grav, o.taille, o.life, o.epines (épines volantes pourpres)
 function eclats(pos,n=8,o={}){
  const sp=o.sp===undefined?4:o.sp,ts=o.taille||1,r=[];n=nb(n);
  for(let i=0;i<n;i++){const a=R(0,6.283),e=R(.35,1),vx=Math.cos(a)*sp*e+(o.vx||0),vz=Math.sin(a)*sp*e+(o.vz||0),vy=R(.6,1.3)*(o.up===undefined?sp:o.up);
   r.push(add({k:12,gr:o.epines?1:0,pal:o.pal===undefined?(o.epines?NOM.epine:PAL):o.pal,x:pos.x,y:pos.y,z:pos.z,vx,vy,vz,dx:vx,dy:vy,dz:vz,up:-(o.grav===undefined?13:o.grav),drag:.5,
    w:(o.epines?.16:.24)*ts*R(.8,1.2),h:(o.epines?.42:.36)*ts*R(.8,1.3),life:(o.life||650)*R(.8,1.2),fin:.03,fout:.35,a:1,opt:i>2?1:0,sol:1}))}
  return r;
 }
 // poussière en bouffées : o.sp, o.taille, o.life, o.a, o.vy
 function poussiere(pos,n=3,o={}){
  n=nb(n);const r=[],sp=o.sp===undefined?.8:o.sp;
  for(let i=0;i<n;i++){const a=R(0,6.283);r.push(add({k:13,pal:o.pal===undefined?NOM.terre:o.pal,x:pos.x+rs()*(o.etale||.6),y:(pos.y===undefined?.4:pos.y)+R(0,.3),z:pos.z+rs()*(o.etale||.6),vx:Math.cos(a)*sp,vz:Math.sin(a)*sp,vy:R(.2,.6)*(o.vy||1),drag:1.5,
   w:1.2*(o.taille||1),h:1.05*(o.taille||1),gw:.9*(o.taille||1),gh:.8*(o.taille||1),life:(o.life||900)*R(.8,1.2),fin:.1,fout:.55,a:o.a||.8,opt:1,age:-R(0,o.etal||0)}))}
  return r;
 }
 // pic de roche qui sort du sol (o.vite ms de montée) : o.haut, o.larg, o.dir, o.veines (dorées), o.mousse
 function pic(pos,o={}){
  const h=o.haut||2.4,d=o.dir||[rs()*.3,1,rs()*.2];
  return add({k:14,gr:1,pal:o.pal===undefined?PAL:o.pal,x:pos.x,y:0,z:pos.z,dx:d[0],dy:d[1],dz:d[2],w:h*.48*(o.larg||1),h,monte:o.vite||200,reel:o.reel,cb:o.veines?1:0,cz:o.mousse?1:0,
   life:o.life||900,fin:.01,fout:o.fout===undefined?.3:o.fout,a:1,age:o.age||0,retire:o.retire,L:o.L||0});
 }
 // n pics sur un cercle de rayon r ; o.penche > 0 vers le centre ; o.etal (ms)
 function pics(pos,n=6,r=1,o={}){
  const res=[];n=LOW()?Math.max(3,Math.ceil(n*.6)):n;
  for(let i=0;i<n;i++){const a=(o.de||0)+i/n*6.283+R(-.2,.2),c=Math.cos(a),s=Math.sin(a),pk=o.penche===undefined?.3:o.penche;
   res.push(pic({x:pos.x+c*r,z:pos.z+s*r},Object.assign({},o,{haut:(o.haut||2.2)*R(.75,1.2),dir:[-c*pk,1,-s*pk],age:-R(0,o.etal||60)})))}
  return res;
 }
 // tronc / pilier d'écorce qui monte du sol (o.vite ms) : o.haut, o.larg, o.dir
 function tronc(pos,o={}){
  const d=o.dir||[0,1,0];
  return add({k:14,gr:0,pal:o.pal===undefined?NOM.ecorce:o.pal,x:pos.x,y:0,z:pos.z,dx:d[0],dy:d[1],dz:d[2],w:o.larg||1.2,h:o.haut||4,monte:o.vite||260,reel:o.reel,life:o.life||1000,fin:.01,fout:o.fout===undefined?.3:o.fout,a:1,age:o.age||0,retire:o.retire,cz:o.conique||0});
 }
 // fissure au sol qui s'ouvre (o.vite ms) ; teinte : accent = cœur lumineux (granit : doré)
 function fissure(pos,r=2,o={}){return add({k:15,pal:o.pal===undefined?NOM.granit:o.pal,x:pos.x,y:.04,z:pos.z,w:r*2,h:r*2,pousse:o.vite||220,reel:o.reel,life:o.life||1200,fin:.02,fout:o.fout===undefined?.4:o.fout,a:1,age:o.age||0})}
 // onde au sol qui va de r0 à r1 ; o.doux (anneau clair de soin)
 function onde(pos,r0=.4,r1=3,o={}){
  return add({k:16,gr:o.doux?1:0,pal:o.pal===undefined?(o.doux?NOM.pollen:NOM.terre):o.pal,x:pos.x,y:.05,z:pos.z,w:r0*2.5,h:r0*2.5,life:o.life||700,fin:.05,fout:.55,a:o.a||1,
   f:(p,ph)=>{const r=r0+(r1-r0)*(1-Math.pow(1-ph,2.2));p.w=p.h=r*2.5}});
 }
 // pluie de rochers sur une zone {cx,cz,rx,rz} (ou un point) pendant dur ms : o.n rochers, o.taille, o.haut, o.vit, o.mousse ; poussière et éclats à l'arrivée
 function chute(z,dur,o={}){
  const g=H.G();if(z.x!==undefined)z={cx:z.x,cz:z.z,rx:o.rx||2.5,rz:o.rz||2};
  const n=nb(o.n||10),vit=o.vit||16,haut=o.haut||10,res=[];
  for(let i=0;i<n;i++){const x=z.cx+rs()*z.rx*2,zz=z.cz+rs()*z.rz*2,sc=(o.taille||1)*R(.7,1.25),tt=haut/vit*1000,dl=R(0,Math.max(0,dur-tt));
   res.push(add({k:11,gr:o.mousse?1:0,pal:o.pal===undefined?PAL:o.pal,x:x+1.2,y:haut,z:zz,w:sc,h:sc*.9,an:R(0,6),rot:R(-6,6),life:tt+60,age:-dl,fin:.02,fout:.02,a:1,g,
    f:(q,ph,s)=>{if(q.age<0)return;const k=Math.min(1,q.age/tt);q.y=haut+(sc*.4-haut)*k*k;q.x=x+1.2*(1-k*k);
     if(k>=1&&!q.fait){q.fait=1;const P={x,y:.3,z:zz};poussiere(P,n2(1,2),{taille:sc*.9,life:700});eclats({x,y:.4,z:zz},n2(2,4),{sp:3*sc,up:4,taille:sc*.8});
      if(o.fissures!==false&&Math.random()<.5)fissure({x,z:zz},.8*sc,{life:900,vite:80});if(o.surArrivee)o.surArrivee(P)}}}))}
  return res;
 }
 // objets qui tournent autour de c (point ou fonction) en montant (comme orbitals) : o.forme 'rocher'|'feuille'|'epine'|'petale'|'graine'|'spore',
 // o.r0, o.in (part du rayon perdue), o.rise, o.tours, o.taille ; durée dur ms ; à la fin une petite bouffée (poussière ou pollen)
 function orbite(c,n,dur,o={}){
  const g=H.G(),C=()=>pt(c),res=[];n=nb(n);
  const F={rocher:[11,0],feuille:[3,0],epine:[12,1],petale:[4,0],graine:[8,0],spore:[6,1],pollen:[6,0]}[o.forme||'rocher']||[11,0];
  const ts=o.taille||1,sz={11:[.55,.5],3:[.42,.6],12:[.2,.5],4:[.36,.5],8:[.3,.44],6:[.36,.36]}[F[0]];
  for(let i=0;i<n;i++){const a0=i/n*6.283;
   res.push(add({k:F[0],gr:F[1],pal:o.pal===undefined?PAL:o.pal,w:sz[0]*ts,h:sz[1]*ts,life:dur,fin:.08,fout:.05,a:1,g,an:F[0]===12?undefined:R(0,6),rot:F[0]===12?0:R(3,7),flip:F[0]===3||F[0]===4?R(3,6):0,
    f:(p,ph)=>{const P=C(),a=ph*(o.tours||3)*6.283+a0,r=(o.r0||3.2)*(1-ph*(o.in===undefined?.7:o.in));p.x=P.x+Math.cos(a)*r;p.z=P.z+Math.sin(a)*r;p.y=P.y+(o.rise||1.6)*ph+Math.sin(a*2+i)*.2;
     if(F[0]===12){p.dx=-Math.sin(a);p.dz=Math.cos(a);p.dy=.3}
     if(ph>.97&&!p.fait&&o.bouffee!==false){p.fait=1;if(F[0]===11)poussiere({x:p.x,y:p.y,z:p.z},1,{taille:.6,life:500});else pollen({x:p.x,y:p.y,z:p.z},1,{etale:.2,vie:.5})}}}));
  }
  return res;
 }
 // souffle de brise de a vers b (points ou fonctions) pendant dur ms : traits courbes clairs + feuilles portées (o.feuilles 0..1, o.palFeuille)
 function brise(a,b,dur,o={}){
  const g=H.G(),vit=o.vit||12,larg=o.larg||1;let lt=0;
  return add({k:-1,life:dur,g,f:()=>{const now=performance.now();if(now-lt<(LOW()?70:35))return;lt=now;
   const P=pt(a),Q=pt(b),dx=Q.x-P.x,dy=Q.y-P.y,dz=Q.z-P.z,L=Math.hypot(dx,dy,dz)||1,tt=L/vit*1000,ux=dx/L,uy=dy/L,uz=dz/L;
   const ox=rs()*(o.cone||1.2)*larg,oy=rs()*.8*larg,oz=rs()*(o.cone||1.2)*larg,ph0=R(0,6);
   add({opt:1,k:17,pal:o.pal===undefined?NOM.brise:palN(o.pal),w:.55*larg,h:1.7*larg,life:tt,fin:.1,fout:.35,a:.9,g,
    f:(q,ph)=>{const w=Math.sin(ph*6+ph0)*.35*larg;q.x=P.x+dx*ph+ox+w*uz;q.y=P.y+dy*ph+oy+Math.cos(ph*5+ph0)*.2;q.z=P.z+dz*ph+oz-w*ux;q.dx=ux;q.dy=uy+Math.cos(ph*6+ph0)*.3;q.dz=uz}});
   if(Math.random()<(o.feuilles===undefined?.35:o.feuilles))add({opt:1,k:3,pal:o.palFeuille===undefined?NOM.feuille:palN(o.palFeuille),w:.36,h:.5,life:tt*1.1,fin:.08,fout:.3,a:1,g,an:R(0,6),rot:R(5,10),flip:R(4,8),
    f:(q,ph)=>{q.x=P.x+dx*ph+ox*1.2+Math.sin(ph*9)*.3;q.y=P.y+dy*ph+oy+Math.sin(ph*7)*.3;q.z=P.z+dz*ph+oz}});
  }});
 }

 /* ------------------------------------------------------------------ impacts tout faits */
 // impact au pied d'une cible : o.type 'pierre' (éclats, poussière, fissure, onde), 'ronce' (épines volantes, sève, feuilles),
 // 'feuille' (feuilles, onde douce), 'spore' (spores, poussière violette) ; légèrement avancé vers la caméra
 function impact(pos0,sc=1,o={}){
  const ty=o.type||'pierre',pos=versCam(pos0,.3*sc),y=Math.max(.6,pos0.y||1);
  if(ty==='pierre'){
   eclats({x:pos.x,y,z:pos.z},n2(4,8),{sp:4*sc,up:5*sc,taille:sc,pal:o.pal});
   poussiere({x:pos.x,y:.5,z:pos.z},n2(1,3),{taille:1.1*sc,life:800,sp:1.2});
   onde(pos,.4*sc,2.2*sc,{life:600});
   if(o.fissure!==false)fissure(pos,1.1*sc,{life:900,vite:90});
  }else if(ty==='ronce'){
   eclats({x:pos.x,y,z:pos.z},n2(3,6),{sp:4*sc,up:4*sc,taille:sc,epines:true});
   seve({x:pos.x,y,z:pos.z},n2(3,5),{sp:3*sc,up:4*sc,taille:sc,pal:o.palSeve===undefined?NOM.seve:o.palSeve});
   feuilles({x:pos.x,y,z:pos.z},n2(2,4),{sp:2.5*sc,taille:sc*.8,pal:o.pal===undefined?NOM.ronce:o.pal,life:800});
  }else if(ty==='feuille'){
   feuilles({x:pos.x,y,z:pos.z},n2(4,8),{sp:3*sc,taille:sc,pal:o.pal});
   onde(pos,.3*sc,1.8*sc,{life:550,pal:NOM.feuille});
  }else{
   spores({x:pos.x,y,z:pos.z},n2(4,7),{sp:2*sc,taille:sc,pal:o.pal});
   poussiere({x:pos.x,y:.6,z:pos.z},n2(1,2),{pal:o.palPoussiere===undefined?NOM.poison:o.palPoussiere,taille:1.2*sc,a:.6});
  }
 }

 function emettre(dur,fn){return add({k:-1,life:dur,f:(p,ph,s)=>fn(ph,s,p)})}
 // lumière d'ambiance teintée pendant l'attaque ; renvoie la fonction qui la rétablit (à appeler dans finally)
 function mood(tint,dimH,dimD){
  const T3=H.T3();const h0=T3.hemi?T3.hemi.intensity:1,d0=T3.dl?T3.dl.intensity:1,hc0=T3.hemi?T3.hemi.color.clone():null;
  if(T3.hemi){T3.hemi.intensity=h0*dimH;T3.hemi.color.lerp(new THREE.Color(tint),.55)}
  if(T3.dl)T3.dl.intensity=d0*dimD;
  return()=>{if(T3.hemi){T3.hemi.intensity=h0;if(hc0)T3.hemi.color.copy(hc0)}if(T3.dl)T3.dl.intensity=d0};
 }
 // éteint net une liste de formes (ou une forme) : à l'impact, ou dans finally
 function eteindre(l,ms=1){(Array.isArray(l)?l:[l]).forEach(q=>{if(q)q.life=Math.min(q.life,q.age+ms)})}


 /* ================================================================== DÉTAIL (ajouts du 15/12)
    Couches « en volume » qui s'ajoutent aux formes plates ci-dessus (rien n'est retiré ni renommé) :
     1) objets 3D éclairés instanciés (5 maillages au plus : champignon, bulbe, tube, feuille, rocher), qui poussent ;
     2) nuages doux (k 19), 3) décalques au sol (k 20 : mycélium, fissures de sève, flaque), ombre de contact (k 21),
     4) halos additifs (k 22), 5) grains fins (k 23).
    Budget du moteur : téléphone (largeur < 900) ou graphismes bas = 250 éléments ; ordinateur = 900 (plats + volumes).
    Appels de dessin : 1 (formes plates) + 1 par sorte de volume présente (5 au plus) = 6 au plus. */
 const budget=()=>{try{return (innerWidth<900||LOW())?250:900}catch(e){return 250}};
 const qual=()=>budget()>250?1:0;
 const nq=(a,b)=>qual()?b:a;
 const VNOM=['champ','bulbe','tube','feuille','rocher'],VK={champ:0,bulbe:1,tube:2,feuille:3,rocher:4};
 const VCAP=[140,120,480,480,140];
 const VO={list:[],mesh:[],geo:[],mat:[],at:[],uni:null,cnt:[0,0,0,0,0]};
 const total=()=>FL.list.length+VO.list.length;
 const VVS=`precision highp float;
 uniform mat4 modelViewMatrix,projectionMatrix;uniform float uKind,uT;
 attribute vec3 position;attribute vec3 normal;attribute vec4 aT;
 attribute vec3 iPos;attribute vec4 iQ;attribute vec3 iS;attribute vec4 iG;attribute vec4 iC;attribute vec4 iX;
 varying vec3 vN;varying vec3 vW;varying vec3 vL;varying vec4 vT;varying vec4 vC;varying vec4 vX;varying vec4 vG;
 vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
 vec3 cen(float t,float L,vec4 g,vec4 x,float sd){
  if(x.z<.5)return vec3(g.y*t*t*L+g.w*sin(t*9.+sd*6.)*t*.12*L,t*L,g.z*t*t*L+g.w*cos(t*7.+sd*4.)*t*.12*L);
  if(x.z<1.5){float a=t*x.w*6.2832+sd*6.2832;return vec3(cos(a)*g.y,t*L,sin(a)*g.y);}
  return vec3((t-.5)*L,sin(3.1416*t)*g.y,sin(6.2832*t)*g.z);
 }
 void main(){
  vec3 p=position,n=normal;float sd=iC.z;float k=uKind;float G=iG.x;
  vL=p;vT=aT;vC=iC;vX=iX;vG=iG;
  vec3 l;
  if(k<.5){
   // champignon : pied (0), chapeau dessus (1), lamelles (2), anneau (3)
   float H=iX.y,cr=iX.x,th=iX.z,g=max(G,.001);
   vec2 b=iG.yz;
   if(aT.x<.5||aT.x>2.5){
    float y=p.y*H*g;vec2 o=b*pow(p.y*g,2.)*H;
    float bul=aT.x<.5?1.+.35*(1.-smoothstep(0.,.18,p.y)):1.;
    l=vec3(p.x*th*bul+o.x,y,p.z*th*bul+o.y);
   }else{
    vec3 q=p-vec3(0.,1.,0.);float op=clamp(iG.w,0.,1.);float rr=length(q.xz);
    q.xz*=mix(.6,1.,op);q.y=q.y*mix(1.45,1.,op)-(1.-op)*rr*.35;
    float cs=cr*(.32+.68*smoothstep(0.,.85,g))/.55;q*=cs;
    vec2 tl=b*2.*g*H;q.x+=tl.x*q.y*.8;q.z+=tl.y*q.y*.8;q.y-=(tl.x*q.x+tl.y*q.z)*.8;
    vec2 o=b*g*g*H;
    l=vec3(o.x,H*g,o.y)+q;n.y*=mix(.7,1.,op);n.xz+=-tl*.8*n.y;
   }
  }else if(k<1.5){
   // bulbe / gousse : côtes (iX.x), gonflement (iG.w), pousse depuis le sol
   float an=atan(p.z,p.x),t=clamp(p.y/1.15,0.,1.);float nr=7.+floor(fract(sd*7.31)*3.);
   float rib=cos(an*nr);float bel=sin(3.1416*t);
   float rad=1.+iX.x*rib*.12*bel*(1.-iG.w*.6)+iG.w*bel*.35;
   l=vec3(p.x*rad,p.y,p.z*rad)*max(G,0.);l*=iS;
   n=normalize(vec3(n.x/iS.x,n.y/iS.y,n.z/iS.z)+vec3(-sin(an),0.,cos(an))*iX.x*sin(an*nr)*.25*bel);
  }else if(k<2.5){
   // tube le long d'une courbe : tige, ronce, racine (arche), liane (hélice), épine / croc (r1 = 0) ; pousse le long de t
   float t=aT.z,Gm=clamp(G,0.,1.),tt=min(t,Gm);float L=iS.y;
   vec3 c=cen(tt,L,iG,iX,sd);
   float e=tt<.99?.01:-.01;vec3 c2=cen(tt+e,L,iG,iX,sd);vec3 T=normalize((c2-c)*sign(e));
   vec3 rf=abs(T.x)<.9?vec3(1.,0.,0.):vec3(0.,0.,1.);
   vec3 N1=normalize(cross(T,rf)),B=cross(T,N1);
   float r=mix(iX.x,iX.y,tt)*iS.x*sqrt(clamp((Gm-tt)/.08,0.,1.));
   if(iX.z>1.5)r*=.35+.65*sqrt(sin(3.1416*tt)+.001);
   vec3 rd=N1*p.x+B*p.z;
   l=c+rd*r;n=rd;vL=vec3(atan(p.z,p.x),tt,r);
  }else if(k<3.5){
   // feuille (iX.z 0) ou pétale (iX.z 1) : silhouette dans la géométrie, pli, enroulement, bord ondulé ; se déroule avec G
   float y=p.y,pet=iX.z;
   float w=pet<.5?pow(max(sin(3.1416*y),0.),.75)*(1.-.25*y):sqrt(max(0.,1.-pow((y-.56)/.44,2.)))*(.3+.7*smoothstep(0.,.4,y));
   w=max(w,.02);
   float x=p.x*w*iS.x;
   float g=clamp(G,0.,1.2);
   float curl=iX.x+(1.-min(g,1.))*1.6;
   float rf=iX.w*smoothstep(.3,1.,y);
   float z=abs(x)*iX.y+curl*y*y*iS.y*.5+sin(x*16./max(iS.x,.2)+y*6.+sd*20.)*rf*abs(x)*1.6;
   l=vec3(x,y*iS.y,z)*max(g,0.);
   float dzx=sign(x)*iX.y+cos(x*16./max(iS.x,.2)+y*6.+sd*20.)*16./max(iS.x,.2)*rf*abs(x)*1.6;
   float dzy=curl*y*iS.y/max(iS.y,.01);
   n=normalize(vec3(-dzx,-dzy,1.));vL=vec3(p.x*2.,y,w);
  }else{
   // rocher : icosaèdre bossué, sort du sol avec G
   l=p*iS;l.y-=(1.-clamp(G,0.,1.))*iS.y*1.1;
   n=normalize(n/iS);
  }
  vec3 W=iPos+qr(iQ,l);
  vN=qr(iQ,n);vW=W;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(W,1.);
 }`;
 const VFS=`precision highp float;
 uniform float uT,uKind;uniform sampler2D uN,uP;uniform vec3 uLd,uLc,uSky,uGnd,uCam;
 varying vec3 vN;varying vec3 vW;varying vec3 vL;varying vec4 vT;varying vec4 vC;varying vec4 vX;varying vec4 vG;
 vec3 pc(float pl,float i){return texture2D(uP,vec2((i+.5)*.25,(pl+.5)/256.)).rgb;}
 float fb(vec2 p){return texture2D(uN,p*.22).r*.55+texture2D(uN,p*.47+vec2(.37,.11)).r*.3+texture2D(uN,p*1.03+vec2(.13,.71)).r*.15;}
 float h1(float n){return fract(sin(n*91.7+.3)*43758.5);}
 float h3(vec3 c){return fract(sin(dot(c,vec3(12.9898,78.233,37.719)))*43758.5453);}
 void main(){
  float pl=vC.x,gw=vC.y,sd=vC.z,dis=vC.w,k=uKind;
  vec3 c0=pc(pl,0.),c1=pc(pl,1.),c2=pc(pl,2.),c3=pc(pl,3.);
  float dn=fb(vec2(vL.x*2.7+vL.z*1.9+sd*9.,vL.y*3.1+vL.z*1.3));
  if(dis>.001&&dn<dis*1.08-.04)discard;
  float edg=dis>.001?1.-smoothstep(0.,.07,dn-(dis*1.08-.04)):0.;
  vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
  vec3 V=normalize(uCam-vW);
  vec3 base=c1;float em=0.;float spec=.15;
  if(k<.5){
   float part=vT.x;
   if(part<.5||part>2.5){
    float an=atan(vL.z,vL.x);
    float fi=fb(vec2(an*3.+sd*5.,vL.y*16.));
    base=mix(c2*.86,c2*1.04,fi);base=mix(base,c1*.55+c0*.3,(1.-smoothstep(.0,.22,vL.y))*.55);
    if(part>2.5)base=c2*1.06;
   }else if(part<1.5){
    float t=vT.y;
    base=mix(c1*1.12,c1*.72,smoothstep(.2,1.,t));base=mix(base,c2,(1.-smoothstep(0.,.25,t))*.18);
    vec3 dir=normalize(vL-vec3(0.,.95,0.));
    vec3 g=dir*4.2+sd*11.;vec3 ci=floor(g);vec3 cf=fract(g)-.5-(vec3(h3(ci),h3(ci+3.1),h3(ci+7.7))-.5)*.35;
    float sz=.16+.1*h3(ci+1.3);
    float sp=(1.-smoothstep(sz,sz+.05,length(cf)))*step(.38,h3(ci+5.))*(1.-smoothstep(.82,.95,t));
    base=mix(base,c3,sp*.95);em+=sp*.55;
    float st=fb(vec2(atan(dir.z,dir.x)*4.+sd,t*6.));base*=.9+.2*st;
    spec=.45;
   }else{
    float an=atan(vL.z,vL.x);float s=abs(fract(an*46./6.2832)-.5)*2.;
    base=mix(c2*.8,c0*1.25+c1*.25,smoothstep(.45,1.,s)*.75);base=mix(base,c0,(1.-smoothstep(.1,.6,vT.z))*.45);
    em+=.7*(1.-smoothstep(.3,1.,s));
   }
  }else if(k<1.5){
   float t=clamp(vL.y/1.15,0.,1.),an=atan(vL.z,vL.x);float nr=7.+floor(fract(sd*7.31)*3.);
   float gr=smoothstep(.55,1.,-cos(an*nr));
   base=mix(c1,c2,smoothstep(.25,1.,t)*.35);base=mix(base,c0,gr*.6*vX.x);
   float vn=1.-smoothstep(.0,.05,abs(fb(vec2(an*2.+sd*3.,t*5.))-.5));base=mix(base,c3,vn*.35);
   base=mix(base,c3,smoothstep(.86,1.,t)*.8);
   float fr=1.-max(dot(N,V),0.);em+=(1.-fr)*(1.-fr)*1.1+smoothstep(.86,1.,t)*.5;
   spec=.55;
  }else if(k<2.5){
   float an=vL.x,t=vL.y;
   float st=fb(vec2(an*2.+sd*7.,t*22.));
   base=mix(c1*.78,c1*1.12,st);
   float nd=smoothstep(.0,.05,abs(fract(t*5.+sd*3.)-.5)-.44);base=mix(base,c0,nd*.55*step(.002,vX.y));
   float gro=smoothstep(.62,.8,fb(vec2(an*5.+sd,t*40.)));base=mix(base,c0,gro*.35);
   if(vX.y<.001){base=mix(c1,c2,smoothstep(.25,.75,t));base=mix(base,c3,smoothstep(.75,1.,t)*.8);spec=.5;}
   else base=mix(base,c2,smoothstep(.85,1.,t)*.5);
   em+=smoothstep(.8,1.,t);
   if(abs(fract(vX.z)-.3)<.05){
    // écorce (option ecorce, correction 1 du 15/12) : sillons sombres en long, crêtes claires, nœuds, sève (accent) qui luit dans les sillons
    float gv=fb(vec2(an*1.3+sd*5.,t*2.5));
    float rid=abs(fract(an*1.1+gv*1.4+t*.6)-.5)*2.;
    base=mix(c0*1.05,c1,smoothstep(.06,.45,rid));base=mix(base,c2,smoothstep(.72,1.,rid)*.6);
    float kn=smoothstep(.74,.88,fb(vec2(an*2.+sd*3.,t*9.)));base=mix(base,c0,kn*.45);
    base=mix(base,c2*1.05,smoothstep(.88,1.,t)*.5);
    em+=(1.-smoothstep(.0,.14,rid))*(.55+.45*sin(t*14.-uT*4.+sd*9.))*1.4;
   }
  }else if(k<3.5){
   float x=vL.x,y=vL.y,w=vL.z;float ax=abs(x);
   if(vX.z<.5){
    base=mix(c1*.85,c2*.92,y*.55+.15);
    float mid=1.-smoothstep(.0,.07,ax);base=mix(base,c2*1.08,mid*.75);
    float vn=(1.-smoothstep(.0,.07,abs(fract(y*6.-ax*2.2)-.5)-.42))*step(.08,ax);base=mix(base,c2,vn*.35);
    base=mix(base,c0,smoothstep(.78,.98,ax)*.6);
    em+=(1.-smoothstep(.0,.25,y))*.3;
   }else{
    base=mix(c0*1.6+c1*.15,c1,smoothstep(.0,.24,y));base=mix(base,c1*1.3,smoothstep(.3,.85,y)*.55);
    base=mix(base,c2,clamp(smoothstep(.8,1.,y)*.5+smoothstep(.7,1.,ax)*.45,0.,.8));
    float vn=1.-smoothstep(.0,.12,abs(fract(x*5.+fb(vec2(x*2.,y*3.+sd))*1.6)-.5)-.38);base=mix(base,c0*.9,vn*.3*smoothstep(.1,.9,y));
    base=mix(base,c2*1.1,smoothstep(.85,1.,ax)*smoothstep(.4,1.,y)*.5);
    em+=(1.-smoothstep(.0,.22,y))*.8;
    spec=.3;
   }
  }else{
   base=mix(c1,c2,smoothstep(.1,.9,N.y)*.55);
   float sa=smoothstep(.82,.95,abs(sin(vL.y*11.+fb(vL.xz*2.+sd)*4.)));base=mix(base,c0,sa*.35);
   float cr=1.-smoothstep(.0,.025,abs(fb(vL.xz*2.6+vL.y*1.7+sd*5.)-.5));base=mix(base,c0,cr*.6);
   if(vX.x>.5){float mo=smoothstep(.35,.75,N.y+(fb(vL.xz*3.+sd)-.5)*.8);base=mix(base,mix(vec3(.28,.44,.13),vec3(.52,.68,.24),fb(vL.xz*9.)),mo*.85);}
   if(vX.y>.5){float vg=1.-smoothstep(.0,.03,abs(fb(vL.xz*1.6+vL.y*.9+sd*4.)-.5));base=mix(base,c3,vg*.9);em+=vg;}
  }
  float ndl=dot(N,uLd);float wr=clamp(ndl*.55+.45,0.,1.);
  vec3 amb=mix(uGnd,uSky,N.y*.5+.5);
  vec3 col=base*(amb*.42+uLc*wr*.62);
  col=mix(col,c0*(amb*.6+.12),(1.-smoothstep(.1,.55,wr))*.5);
  float fr=1.-max(dot(N,V),0.);
  col=mix(col,c0*.5,smoothstep(.6,.95,fr)*.6*(1.-smoothstep(.45,.95,wr)));
  col+=c2*smoothstep(.6,1.,fr)*smoothstep(.4,.95,wr)*.3;
  vec3 Hh=normalize(uLd+V);col+=uLc*pow(max(dot(N,Hh),0.),28.)*spec;
  if(k>1.5&&k<2.5&&abs(fract(vX.z)-.3)<.05)col=max(col,base*.6);   // écorce : jamais noyée dans l'ombre
  float pu=.75+.25*sin(uT*5.5+sd*17.);
  // (ajout de la correction 4, 16/12) glow > 1 : volume AUTO-ÉCLAIRÉ. La part (glow - 1) de sa couleur ne dépend plus de la lumière de
  // la scène (une cinématique qui assombrit et teinte l'ambiance rendait les crocs verts et le venin violet ternes) ; il garde un
  // léger modelé (côté lumière plus clair) et prend un liseré sombre (teinte c0) sur son pourtour ; la lueur de l'accent est alors
  // fixée à 0,35. glow <= 1 : rien ne change.
  float gs=clamp(gw-1.,0.,1.);float g1=gw>1.?.35:gw;
  col=mix(col,base*(.72+.28*wr),gs);
  col=mix(col,c0*.7,smoothstep(.76,.98,fr)*.5*step(1.001,gw));   // liseré sombre sur le pourtour (il se détache du sable comme de la forêt)
  col+=c3*em*g1*pu;
  col+=c3*edg*1.2+c2*edg*.4;
  gl_FragColor=vec4(col,1.);
 }`;
 function vgeos(){
  const lathe=(pts,seg)=>new THREE.LatheGeometry(pts.map(a=>new THREE.Vector2(a[0],a[1])),seg);
  // fusion de morceaux : chaque morceau = {g, f(i,j,x,y,z)->[part,t,u,w]} (j = numéro du point du profil pour un tour)
  function fusion(ms){
   let nv=0,ni=0;ms.forEach(m=>{nv+=m.g.attributes.position.count;ni+=m.g.index?m.g.index.count:m.g.attributes.position.count});
   const P=new Float32Array(nv*3),Nn=new Float32Array(nv*3),T=new Float32Array(nv*4),I=new Uint16Array(ni);let o=0,oi=0;
   ms.forEach(m=>{const pa=m.g.attributes.position,na=m.g.attributes.normal,np=m.np||1;
    for(let i=0;i<pa.count;i++){const x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i);P[(o+i)*3]=x;P[(o+i)*3+1]=y;P[(o+i)*3+2]=z;
     Nn[(o+i)*3]=na.getX(i);Nn[(o+i)*3+1]=na.getY(i);Nn[(o+i)*3+2]=na.getZ(i);
     const t=m.f(i,i%np,x,y,z);T.set(t,(o+i)*4)}
    if(m.g.index){const ix=m.g.index.array;for(let i=0;i<ix.length;i++)I[oi+i]=ix[i]+o;oi+=ix.length}
    else{for(let i=0;i<pa.count;i++)I[oi+i]=i+o;oi+=pa.count}
    o+=pa.count;m.g.dispose()});
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(Nn,3));
   g.setAttribute('aT',new THREE.BufferAttribute(T,4));g.setIndex(new THREE.BufferAttribute(I,1));return g;
  }
  const out=[];
  // 0 champignon : pied à bulbe, anneau (jupe), chapeau bombé + lamelles dessous
  const sp=[[0,0],[.16,0],[.2,.04],[.19,.1],[.15,.2],[.125,.42],[.115,.66],[.108,.86],[.1,1.01],[0,1.02]];
  const rg=[[.11,.79],[.17,.75],[.205,.69],[.19,.675],[.12,.73]];
  const cp=[[0,1.43],[.11,1.42],[.23,1.385],[.34,1.32],[.43,1.23],[.5,1.12],[.54,1.02],[.55,.97],[.52,.94],[.42,.955],[.28,.98],[.15,1.0],[.08,1.01]];
  out.push(fusion([
   {g:lathe(sp,14),np:sp.length,f:(i,j,x,y)=>[0,y,0,0]},
   {g:lathe(rg,14),np:rg.length,f:(i,j,x,y)=>[3,y,0,0]},
   {g:lathe(cp,20),np:cp.length,f:(i,j,x,y,z)=>[j<=7?1:2,j<=7?j/7:(j-7)/6,Math.hypot(x,z)/.55,0]}]));
  // 1 bulbe / gousse
  const bp=[[0,0],[.15,.02],[.31,.1],[.42,.25],[.47,.45],[.45,.64],[.37,.81],[.24,.94],[.13,1.03],[.07,1.09],[.03,1.13],[0,1.15]];
  out.push(fusion([{g:lathe(bp,18),np:bp.length,f:(i,j,x,y)=>[0,y/1.15,0,0]}]));
  // 2 tube (t le long de y)
  const cy=new THREE.CylinderGeometry(1,1,1,9,26,true);cy.translate(0,.5,0);
  out.push(fusion([{g:cy,f:(i,j,x,y)=>[0,0,y,0]}]));
  // 3 feuille / pétale
  const pg=new THREE.PlaneGeometry(1,1,6,12);pg.translate(0,.5,0);
  out.push(fusion([{g:pg,f:(i,j,x,y)=>[0,y,x,0]}]));
  // 4 rocher : icosaèdre bossué (facettes)
  const ic=new THREE.IcosahedronGeometry(1,1);const pa=ic.attributes.position;
  const hs=(x,y,z)=>{const v=Math.sin(Math.round(x*97)*12.9898+Math.round(y*97)*78.233+Math.round(z*97)*37.719)*43758.5453;return v-Math.floor(v)};
  for(let i=0;i<pa.count;i++){const x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i),k=.74+.42*hs(x,y,z);pa.setXYZ(i,x*k,y*k*(y<0?.75:1),z*k)}
  ic.computeVertexNormals();
  out.push(fusion([{g:ic,f:(i,j,x,y)=>[0,y,0,0]}]));
  return out;
 }
 function vsetup(){
  if(VO.mesh.length||!window.THREE)return;setup();
  const U={uT:FL.mat.uniforms.uT,uN:FL.mat.uniforms.uN,uP:FL.mat.uniforms.uP,uLd:{value:new THREE.Vector3(.23,.82,.52).normalize()},
   uLc:{value:new THREE.Color(1,.97,.9)},uSky:{value:new THREE.Color(.95,.92,1)},uGnd:{value:new THREE.Color(.25,.2,.36)},uCam:{value:new THREE.Vector3()}};
  VO.uni=U;
  const G=vgeos();
  for(let i=0;i<5;i++){
   const b=G[i],g=new THREE.InstancedBufferGeometry();g.setIndex(b.index);for(const n of ['position','normal','aT'])g.setAttribute(n,b.attributes[n]);
   const C=VCAP[i],mk=n=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(C*n),n);a.setUsage(THREE.DynamicDrawUsage);return a};
   const at={iPos:mk(3),iQ:mk(4),iS:mk(3),iG:mk(4),iC:mk(4),iX:mk(4)};for(const n in at)g.setAttribute(n,at[n]);g.instanceCount=0;
   const m=new THREE.RawShaderMaterial({uniforms:Object.assign({uKind:{value:i}},U),vertexShader:VVS,fragmentShader:VFS,side:THREE.DoubleSide,transparent:false,depthWrite:true,depthTest:true});
   const me=new THREE.Mesh(g,m);me.frustumCulled=false;me.renderOrder=62;me.name='natureVol_'+VNOM[i];
   VO.geo.push(g);VO.mat.push(m);VO.mesh.push(me);VO.at.push(at);
  }
 }
 function vdetach(){VO.mesh.forEach(me=>{if(me.parent)me.parent.remove(me);me.geometry.instanceCount=0})}
 // ajoute un objet en volume ; o : x,y,z, dir [x,y,z] (axe), an (tour sur l'axe) ou rx,ry,rz (angles) ou q (Quaternion) ;
 // sc ou sx,sy,sz ; pal, glow (0..1 lueur de l'accent), croit (ms de pousse), rebond (dépassement 0..0,4), life, age (<0 = retard),
 // reel (pousse en temps réel), vrai (tout en temps réel), retire (ms de fin : se dissout ; fond:'rentre' = rentre en terre),
 // ombre (rayon de l'ombre de contact, × taille), balance (balancement), vx,vy,vz, grav, drag, spin [x,y,z] rad/s, sol (rebond au sol), f(p,ph,s)
 function vol(kind,o){
  if(!H||!H.V())return null;const ki=kind==='pilote'?-1:VK[kind];if(ki===undefined)return null;
  if(ki>=0&&(total()>=budget()*(o.opt?.85:1)||VO.cnt[ki]>=VCAP[ki])){ST.refusVol=(ST.refusVol||0)+1;return null}
  vsetup();
  const sc=o.sc||1;
  const p=Object.assign({kind:ki,x:0,y:0,z:0,dx:0,dy:1,dz:0,an:0,sx:sc,sy:sc,sz:sc,grow:1,bx:0,bz:0,ond:0,open:1,pal:PAL,glow:0,sd:Math.random(),dis:0,
   x0:0,x1:0,x2:0,x3:0,age:0,life:1000,croit:0,rebond:0,retire:0,ombre:0,balance:0,vx:0,vy:0,vz:0,grav:0,drag:0,g:H.G(),t0:performance.now()},o);
  p.pal=palN(p.pal);if(p.age<0)p.t0+=-p.age;
  if(ki>=0)VO.cnt[ki]++;VO.list.push(p);if(VO.list.length>(ST.max3||0))ST.max3=VO.list.length;if(total()>(ST.total||0))ST.total=total();
  if(p.ombre>0&&(p.y||0)<.4)ombreDe(p);
  go();return p;
 }
 // tâche sombre sous un objet posé : suit sa taille et s'éteint avec lui
 function ombreDe(p){
  const r0=p.ombre*Math.max(p.sx,p.sz);
  add({k:21,pal:0,x:p.x,y:.03,z:p.z,w:r0*2,h:r0*1.7,life:1e7,fin:0,fout:0,a:0,ordre:0,g:p.g,
   f:q=>{if(p._mort){q.life=q.age+1;return}const e=Math.max(0,Math.min(1.1,(p._e===undefined?0:p._e)*(p.grow||1)));q.x=p.x;q.z=p.z;q.w=r0*2*(.3+.7*e);q.h=r0*1.7*(.3+.7*e);q.a=(p.age<0?0:e)*(1-(p._dis||0))*(p.y>1.2?0:1)}});
 }
 const _q=window.THREE?new THREE.Quaternion():null,_q2=window.THREE?new THREE.Quaternion():null,_e3=window.THREE?new THREE.Euler():null,
  _v=window.THREE?new THREE.Vector3():null,_Y=window.THREE?new THREE.Vector3(0,1,0):null;
 const bOut=(x,k)=>{x=Math.max(0,Math.min(1,x));const c1=k*4,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)};
 // éclairage des volumes (correction 1 du 15/12) : à lumière normale, même valeur qu'avant ; quand une attaque assombrit la
 // scène (J.dim, c.mood), les volumes ne perdent qu'un quart de leur lumière (sinon écorce et pétales devenaient noirs,
 // alors que les dragons restent éclairés par les lumières ponctuelles du jeu)
 function vlum(I,I0,ref){if(!(I0>0))return .55+.45*I/ref;const f=.55+.45*I0/ref,r=Math.max(0,Math.min(1.3,I/I0));return f*(.75+.25*r)}
 function vquat(p){
  if(p.q)return p.q;
  if(p.rx!==undefined){_e3.set(p.rx||0,p.ry||0,p.rz||0);return _q.setFromEuler(_e3)}
  _v.set(p.dx,p.dy,p.dz);const l=_v.length();if(l<1e-6)_v.set(0,1,0);else _v.multiplyScalar(1/l);
  _q.setFromUnitVectors(_Y,_v);_q2.setFromAxisAngle(_Y,p.an||0);return _q.multiply(_q2);
 }
 function vtick(dt,now){
  const L=VO.list;if(!L.length&&!VO.mesh.some(m=>m.parent))return;
  try{const T3=H.T3();if(VO.uni&&T3){const U=VO.uni;U.uCam.value.copy(T3.camera.position);
   // à moitié seulement suivie : l'ambiance assombrie d'une attaque ne doit pas noyer les objets dans le noir
   if(T3.dl){U.uLc.value.copy(T3.dl.color).multiplyScalar(vlum(T3.dl.intensity,T3.lb&&T3.lb.d,.5));U.uLd.value.copy(T3.dl.position).normalize()}
   if(T3.hemi){const k=vlum(T3.hemi.intensity,T3.lb&&T3.lb.h,.62);U.uSky.value.copy(T3.hemi.color).multiplyScalar(k);U.uGnd.value.copy(T3.hemi.groundColor).multiplyScalar(k*.9).lerp(T3.hemi.color,.25)}}}catch(e){}
  for(let i=L.length-1;i>=0;i--){
   const p=L[i];let d=dt;if(p.vrai){d=p._lt===undefined?dt:Math.min(100,now-p._lt);p._lt=now}
   p.age+=d;if(p.age>=p.life){p._mort=1;if(p.kind>=0)VO.cnt[p.kind]--;L.splice(i,1);continue}
   if(p.age<0)continue;
   const s=d/1000,ph=p.age/p.life;
   if(p.f){try{const o=PAL;PAL=p.pal;p.f(p,ph,s);PAL=o}catch(e){p.f=null;ST.erreurs++;console.error('natureMoteur vol',e)}}
   if(p.vx||p.vy||p.vz||p.grav){p.vy-=(p.grav||0)*s;if(p.drag){const k=Math.max(0,1-p.drag*s);p.vx*=k;p.vy*=k;p.vz*=k}
    p.x+=p.vx*s;p.y+=p.vy*s;p.z+=p.vz*s;
    if(p.sol!==undefined&&p.y<p.sol){p.y=p.sol;p.vy=Math.abs(p.vy)*.25;p.vx*=.5;p.vz*=.5;if(p.spin)p.spin=p.spin.map(v=>v*.5)}}
   if(p.spin){p.rx=(p.rx||0)+p.spin[0]*s;p.ry=(p.ry||0)+p.spin[1]*s;p.rz=(p.rz||0)+p.spin[2]*s}
   const tt=(p.reel||p.vrai)?now-p.t0:p.age;
   p._e=p.croit?(p.rebond?Math.max(0,bOut(tt/p.croit,p.rebond)):eo(tt/p.croit)):1;
   if(p.ouvre&&!p.ouvreMain)p.open=eo((tt-(p.ouvreDe||0))/p.ouvre);
   let dz=p.dis||0;
   if(p.retire){const rest=p.life-p.age;if(rest<p.retire){const q=1-rest/p.retire;if(p.fond==='rentre')p._e*=1-eo(q);else{dz=Math.max(dz,q);p._e*=1-.25*q}}}
   p._dis=dz;
  }
  const C=[0,0,0,0,0],t=FL.t;
  for(const p of L){if(p.age<0||p.kind<0)continue;const ki=p.kind,j=C[ki];if(j>=VCAP[ki])continue;
   const e=p._e===undefined?1:p._e;if(e<=.001||p._dis>=.999)continue;C[ki]++;
   const A=VO.at[ki],q=vquat(p);
   A.iPos.array.set([p.x,p.y,p.z],j*3);A.iQ.array.set([q.x,q.y,q.z,q.w],j*4);
   let sx=p.sx,sy=p.sy,sz=p.sz;if(ki===1||ki===4){}
   A.iS.array.set([sx,sy,sz],j*3);
   const sw=p.balance?Math.sin(t*2.2+p.sd*9)*p.balance:0,sw2=p.balance?Math.cos(t*1.7+p.sd*5)*p.balance*.7:0;
   p._bx=p.bx+sw;p._bz=p.bz+sw2;
   A.iG.array.set([p.grow*e,p._bx,p._bz,ki===0?p.open:ki===1?(p.gonfle||0):p.ond],j*4);
   A.iC.array.set([p.pal,p.glow,p.sd,p._dis||0],j*4);
   A.iX.array.set([p.x0,p.x1,p.x2,p.x3],j*4);
  }
  const T3=H.T3();
  for(let i=0;i<5;i++){const me=VO.mesh[i];if(!me)continue;me.geometry.instanceCount=C[i];
   if(C[i]){const A=VO.at[i];for(const n in A){const at=A[n];if(at.updateRange){at.updateRange.offset=0;at.updateRange.count=C[i]*at.itemSize}at.needsUpdate=true}
    if(T3&&T3.fx&&me.parent!==T3.fx)T3.fx.add(me)}
   else if(me.parent)me.parent.remove(me)}
 }
 // centre de la courbe d'un tube (mêmes formules que le nuanceur) en coordonnées du monde, et repère (T, N1, B)
 function tubePt(p,t){
  const L=p.sy,g=[p.grow,p._bx===undefined?p.bx:p._bx,p._bz===undefined?p.bz:p._bz,p.ond],m=p.x2,sd=p.sd;
  const c=tt=>m<.5?[g[1]*tt*tt*L+g[3]*Math.sin(tt*9+sd*6)*tt*.12*L,tt*L,g[2]*tt*tt*L+g[3]*Math.cos(tt*7+sd*4)*tt*.12*L]
   :m<1.5?(a=>[Math.cos(a)*g[1],tt*L,Math.sin(a)*g[1]])(tt*p.x3*6.2832+sd*6.2832):[(tt-.5)*L,Math.sin(Math.PI*tt)*g[1],Math.sin(2*Math.PI*tt)*g[2]];
  const a=c(t),e=t<.99?.01:-.01,b=c(t+e);let T=[(b[0]-a[0])*Math.sign(e),(b[1]-a[1])*Math.sign(e),(b[2]-a[2])*Math.sign(e)];
  const l=Math.hypot(...T)||1;T=T.map(v=>v/l);
  const rf=Math.abs(T[0])<.9?[1,0,0]:[0,0,1];
  let N=[T[1]*rf[2]-T[2]*rf[1],T[2]*rf[0]-T[0]*rf[2],T[0]*rf[1]-T[1]*rf[0]];const ln=Math.hypot(...N)||1;N=N.map(v=>v/ln);
  const B=[T[1]*N[2]-T[2]*N[1],T[2]*N[0]-T[0]*N[2],T[0]*N[1]-T[1]*N[0]];
  const q=vquat(p).clone(),r=v=>{_v.set(v[0],v[1],v[2]).applyQuaternion(q);return[_v.x,_v.y,_v.z]};
  const P=r(a);return{x:p.x+P[0],y:p.y+P[1],z:p.z+P[2],T:r(T),N:r(N),B:r(B),r:(p.x0+(p.x1-p.x0)*t)*p.sx};
 }
 /* ---------------- aides « détail » : objets en volume */
 // champignon en volume (pied, anneau, chapeau à pois et lamelles) qui pousse, dépasse, se tasse puis ouvre son chapeau
 // o : chapeau (rayon ≈ .55), pied (hauteur ≈ 1), epais (≈ 1), penche [bx,bz], vite (ms), ouvre (ms), pal, glow, ombre, balance, life, retire, age, reel, vrai
 // options de mouvement / temps transmises telles quelles aux objets 3D (avant le 15/12 elles étaient perdues sans o.extra)
 const PASSE=['vx','vy','vz','grav','drag','spin','sol','vrai','reel','opt','age','rx','ry','rz','q','f','g'];
 function passe(o,sauf){const r={};for(const k of PASSE)if(o[k]!==undefined&&!(sauf&&sauf.indexOf(k)>=0))r[k]=o[k];return r}
 function champi3d(pos,sc=1,o={}){
  const v=o.vite||300,pe=o.penche||[rs()*.3,rs()*.3];
  return vol('champ',Object.assign({x:pos.x,y:pos.y||0,z:pos.z,an:R(0,6.283),sc,x0:o.chapeau||R(.5,.62),x1:o.pied||R(.8,1.15),x2:o.epais||R(.9,1.2),
   bx:pe[0],bz:pe[1],croit:v,rebond:o.rebond===undefined?.25:o.rebond,open:0,ouvre:o.ouvre||v*1.2,ouvreDe:v*.3,pal:o.pal===undefined?NOM.champignon:o.pal,
   glow:o.glow||0,ombre:o.ombre===undefined?.62:o.ombre,balance:o.balance===undefined?.03:o.balance,life:o.life||1200,retire:o.retire===undefined?220:o.retire},passe(o),o.extra||{}));
 }
 // colonie : n champignons autour de pos, tailles variées (gros au fond, petits devant), départs étalés (o.etal ms) ;
 // o.arc (radians, 6.28 = tout autour ; défaut 3.6 = côté opposé à la caméra et côtés), o.min (rayon intérieur)
 function colonie(pos,n=6,r=1.4,o={}){
  const cam=H.T3().camera.position,ax=Math.atan2(pos.z-cam.z,pos.x-cam.x),arc=o.arc===undefined?3.6:o.arc,res=[];
  for(let i=0;i<n;i++){const f=n>1?i/(n-1):.5,a=ax+(f-.5)*arc+R(-.15,.15),rr=(o.min||r*.45)+(r-(o.min||r*.45))*R(.3,1);
   const fond=Math.cos(a-ax),scl=(o.sc||1)*(.55+.45*Math.max(0,fond)+R(-.12,.12))*(i%3===2?.6:1);
   res.push(champi3d({x:pos.x+Math.cos(a)*rr,z:pos.z+Math.sin(a)*rr},scl,Object.assign({},o,{age:-(o.etal===undefined?R(0,120):R(0,o.etal)),penche:[Math.cos(a)*R(.08,.3),Math.sin(a)*R(.08,.3)]})))}
  return res.filter(Boolean);
 }
 // bulbe / gousse / sac de spores qui pousse et gonfle : o.cotes (0..1), o.gonfle (amplitude du gonflement), o.freq (Hz), o.vite, o.glow
 function bulbe3d(pos,sc=1,o={}){
  const amp=o.gonfle||0,fq=o.freq||3;
  return vol('bulbe',Object.assign({x:pos.x,y:pos.y||0,z:pos.z,dir:undefined,an:R(0,6.283),sc,x0:o.cotes===undefined?1:o.cotes,croit:o.vite||260,rebond:o.rebond===undefined?.2:o.rebond,
   pal:o.pal===undefined?PAL:o.pal,glow:o.glow===undefined?.6:o.glow,ombre:o.ombre===undefined?((pos.y||0)<.3?.55:0):o.ombre,life:o.life||1000,retire:o.retire===undefined?160:o.retire,
   f:amp?(p,ph)=>{p.gonfle=amp*(.5+.5*Math.sin(p.age/1000*fq*6.283))}:undefined},passe(o,amp?['f']:null),o.extra||{},o.dir?{dx:o.dir[0],dy:o.dir[1],dz:o.dir[2]}:{}));
 }
 // fait éclater un bulbe : il gonfle d'un coup (ms réelles) et se dissout en lâchant grains + bouffée (o.pal, o.palNuage, o.n)
 function eclater(b,o={}){
  if(!b)return[];const T=performance.now(),ms=o.ms||160,f0=b.f;b.vrai=1;
  b.f=(p,ph,s)=>{if(f0)f0(p,ph,s);const e=Math.min(1,(performance.now()-T)/ms);p.gonfle=(p.gonfle||0)+e*.6;p.dis=Math.max(p.dis||0,e*e);if(e>=1)p.life=p.age+1};
  const P={x:b.x,y:b.y+.55*b.sy,z:b.z};
  const r=grains(P,o.n||nq(8,18),{pal:o.pal===undefined?b.pal:o.pal,sp:o.sp||3,up:o.up||2.4,grav:o.grav||3,vie:o.vie||700,taille:o.taille||1,trainee:1,vrai:1});
  if(o.palNuage!==undefined)r.push(...nuage(P,.5*b.sx,{pal:o.palNuage,n:nq(2,4),life:o.vieNuage||600,taille:.8*b.sx,vrai:1,monte:.6}));
  return r;
 }
 // tube le long d'une courbe : o.long, o.r0, o.r1, o.courbe [bx,bz] (courbure), o.ondule, o.mode 0 courbe | 1 hélice (o.rayon, o.tours) | 2 arche (o.haut, o.vrille),
 // o.dir (axe), o.an, o.vite (ms de pousse), o.epines (nombre), o.palEpine, o.feuilles (nombre), o.palFeuille ;
 // renvoie {tube, epines, feuilles, tout}
 function tige3d(pos,o={}){
  const m=o.mode||0,d=o.dir||[0,1,0];
  const tb=vol('tube',Object.assign({x:pos.x,y:pos.y||0,z:pos.z,dx:d[0],dy:d[1],dz:d[2],an:o.an===undefined?R(0,6.283):o.an,sx:o.epais||1,sy:o.long||2,sz:1,
   x0:o.r0===undefined?.09:o.r0,x1:o.r1===undefined?.03:o.r1,x2:m+(o.ecorce?.3:0),x3:o.tours||2.2,
   bx:m===1?(o.rayon||.6):m===2?(o.haut||.8):(o.courbe?o.courbe[0]:R(-.35,.35)),bz:m===2?(o.vrille||0):(o.courbe?o.courbe[1]:R(-.25,.25)),ond:o.ondule||0,
   croit:o.vite||300,pal:o.pal===undefined?PAL:o.pal,glow:o.glow||0,ombre:o.ombre===undefined?(m===2?0:.4*(o.r0||.09)/.09):o.ombre,balance:o.balance||0,
   life:o.life||1000,retire:o.retire===undefined?200:o.retire,fond:o.fond},passe(o),o.extra||{}));
  const res={tube:tb,epines:[],feuilles:[],tout:tb?[tb]:[]};if(!tb)return res;
  const ne=o.epines||0;
  for(let i=0;i<ne;i++){const tt=.12+.8*(i+R(-.3,.3))/Math.max(1,ne),ang=i*2.4+R(-.4,.4),lg=(o.longEpine||.32)*R(.7,1.25)*(1-tt*.45);
   const e=vol('tube',{opt:1,x:0,y:0,z:0,sx:1,sy:lg,sz:1,x0:(o.r0===undefined?.09:o.r0)*.55,x1:0,x2:0,x3:0,bx:R(.1,.35),bz:0,pal:o.palEpine===undefined?NOM.epine:o.palEpine,
    life:tb.life,retire:tb.retire,glow:o.glowEpine||0,g:tb.g,vrai:tb.vrai,croit:0,
    f:(q)=>{if(tb._mort){q.life=q.age+1;return}const P=tubePt(tb,tt),ca=Math.cos(ang),sa=Math.sin(ang);
     const out=[P.N[0]*ca+P.B[0]*sa,P.N[1]*ca+P.B[1]*sa,P.N[2]*ca+P.B[2]*sa];
     q.x=P.x+out[0]*P.r*.7;q.y=P.y+out[1]*P.r*.7;q.z=P.z+out[2]*P.r*.7;q.dx=out[0]+P.T[0]*.55;q.dy=out[1]+P.T[1]*.55;q.dz=out[2]+P.T[2]*.55;
     const gr=Math.min(1,tb.grow*(tb._e===undefined?0:tb._e));q.grow=Math.max(0,Math.min(1,(gr-tt)/.12));q._ext=tb._dis;q.dis=tb._dis||0}});
   if(e){e.croit=0;res.epines.push(e);res.tout.push(e)}}
  const nf=o.feuilles||0;
  for(let i=0;i<nf;i++){const tt=.25+.6*(i+.5)/nf,ang=i*2.6+R(-.3,.3),lg=(o.longFeuille||.55)*R(.8,1.2);
   const f=vol('feuille',{opt:1,sx:lg*.55,sy:lg,sz:1,x0:R(.2,.6),x1:R(.15,.35),x2:0,x3:0,pal:o.palFeuille===undefined?NOM.feuille:o.palFeuille,life:tb.life,retire:tb.retire,g:tb.g,vrai:tb.vrai,
    f:(q)=>{if(tb._mort){q.life=q.age+1;return}const P=tubePt(tb,tt),ca=Math.cos(ang),sa=Math.sin(ang);
     const out=[P.N[0]*ca+P.B[0]*sa,P.N[1]*ca+P.B[1]*sa,P.N[2]*ca+P.B[2]*sa];
     q.x=P.x;q.y=P.y;q.z=P.z;q.dx=out[0]*.8+P.T[0]*.6;q.dy=out[1]*.8+P.T[1]*.6+.2;q.dz=out[2]*.8+P.T[2]*.6;q.an=ang;
     const gr=Math.min(1,tb.grow*(tb._e===undefined?0:tb._e));q.grow=Math.max(0,Math.min(1,(gr-tt)/.25));q.dis=tb._dis||0}});
   if(f){res.feuilles.push(f);res.tout.push(f)}}
  return res;
 }
 // épine / croc courbe en volume (tube effilé) ; o.long, o.r0, o.courbe, o.dir, o.vite
 function croc3d(pos,o={}){return tige3d(pos,Object.assign({r1:0,r0:.16,long:1,courbe:[R(.2,.5),0]},o)).tube}
 // racine arquée qui sort du sol et y replonge : o.long, o.haut, o.r0, o.an (direction), o.epines
 function racine3d(pos,o={}){return tige3d(pos,Object.assign({mode:2,long:2.4,haut:.7,r0:.13,r1:.06,ombre:0},o))}
 // liane en hélice autour de pos : o.rayon, o.haut, o.tours, o.r0, o.epines, o.feuilles
 function liane3d(pos,o={}){return tige3d(pos,Object.assign({mode:1,rayon:.7,long:o.haut||2.2,tours:1.8,r0:.07,r1:.035,dir:[0,1,0]},o))}
 // feuille ou pétale en volume : o.long, o.larg, o.pli, o.courbe (enroulement), o.petale, o.ondule (bord), o.dir/o.an ou o.rx..., physique (vx..., grav, drag, spin, sol)
 function feuille3d(pos,o={}){
  const lg=o.long||.7;
  return vol('feuille',Object.assign({x:pos.x,y:pos.y||0,z:pos.z,sx:(o.larg||lg*.6),sy:lg,sz:1,x0:o.courbe===undefined?.3:o.courbe,x1:o.pli===undefined?.25:o.pli,x2:o.petale?1:0,x3:o.ondule||0,
   pal:o.pal===undefined?(o.petale?NOM.fleur:NOM.feuille):o.pal,glow:o.glow||0,croit:o.vite||0,life:o.life||900,retire:o.retire===undefined?150:o.retire},passe(o),o.extra||{},
   o.dir?{dx:o.dir[0],dy:o.dir[1],dz:o.dir[2]}:{}));
 }
 function petale3d(pos,o={}){return feuille3d(pos,Object.assign({petale:1,ondule:.12,pli:.1,courbe:-.2},o))}
 // gerbe de feuilles ou de pétales en volume qui tournoient et retombent : o.sp, o.up, o.grav, o.taille, o.vie, o.petale, o.pal
 function envol3d(pos,n=6,o={}){const r=[];
  for(let i=0;i<n;i++){const a=R(0,6.283),e=R(.4,1),sp=o.sp===undefined?2.5:o.sp;
   r.push(feuille3d({x:pos.x,y:pos.y,z:pos.z},Object.assign({opt:i>1?1:0,petale:o.petale,ondule:o.petale?.14:0,long:(o.taille||.5)*R(.7,1.25),pal:o.pal,glow:o.glow||0,
    vx:Math.cos(a)*sp*e+(o.vx||0),vz:Math.sin(a)*sp*e*(o.aplat||1)+(o.vz||0),vy:(o.up===undefined?2:o.up)*R(.6,1.2),grav:o.grav===undefined?3.2:o.grav,drag:o.drag===undefined?1.8:o.drag,
    rx:R(0,6.3),ry:R(0,6.3),rz:R(0,6.3),spin:[R(-7,7),R(-5,5),R(-7,7)],sol:.05,life:(o.vie||900)*R(.75,1.25),retire:o.retire||200,vrai:o.vrai,
    f:(p,ph)=>{p.vx+=Math.sin(p.age*.006+p.sd*20)*.04;p.vz+=Math.cos(p.age*.005+p.sd*11)*.03}})))}
  return r.filter(Boolean);
 }
 // fleur en volume qui s'ouvre : pétales (1 ou 2 rangs) autour d'un cœur (bulbe lumineux), étamines, tige et feuilles en option.
 // o : n (pétales), rangs, angle (ouverture finale, rad), face (0..1 tournée vers la caméra), pal, palCoeur, ouvre (ms), vite, tige (longueur),
 //     etamines (nombre), life, retire, vrai ; renvoie {items, coeur, petales, pilote, ouvrir(v), faner(ms)}
 function fleur3d(pos,sc=1,o={}){
  const cam=H.T3().camera.position,cx=cam.x-pos.x,cz=cam.z-pos.z,cl=Math.hypot(cx,cz)||1,fc=o.face===undefined?.45:o.face;
  const A=new THREE.Vector3(cx/cl*fc,1,cz/cl*fc).normalize(),C={x:pos.x,y:pos.y===undefined?.6:pos.y,z:pos.z};
  const n=o.n||nq(6,8),rangs=o.rangs||2,ang1=o.angle||1.25,life=o.life||1400,ret=o.retire===undefined?220:o.retire,vrai=o.vrai,pal=o.pal===undefined?NOM.fleur:o.pal;
  const it=[],pet=[];
  const ref=Math.abs(A.y)<.95?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0),U1=new THREE.Vector3().crossVectors(A,ref).normalize(),U2=new THREE.Vector3().crossVectors(A,U1);
  const st={open:0,fane:0,e:0,man:false};
  const piv=vol('pilote',{x:C.x,y:C.y,z:C.z,life,vrai,f:(p,ph)=>{const tt=(vrai?performance.now()-p.t0:p.age);
   st.e=o.vite?Math.max(0,bOut(tt/o.vite,.18)):1;if(!st.man)st.open=eo((tt-(o.ouvreDe||0))/(o.ouvre||500))}});
  if(piv)it.push(piv)
  const a0=o.angle0===undefined?.12:o.angle0,trou=o.trou||0;
  for(let r=0;r<rangs;r++){const nr=r?Math.max(3,n-2):n,ln=sc*(r?.72:1)*(o.long||1),wd=ln*(r?.62:.7)*(o.large||1),a1=r?(o.angle0===undefined?ang1*.62:a0+(ang1-a0)*.6):ang1,a0r=r?a0*.8:a0;
   for(let i=0;i<nr;i++){const az=(i+(r?.5:0)+R(-.08,.08))/nr*6.2832,ca=Math.cos(az),sa=Math.sin(az);
    const Rr=new THREE.Vector3().addScaledVector(U1,ca).addScaledVector(U2,sa),Tg=new THREE.Vector3().crossVectors(A,Rr);
    const jit=R(-.12,.12),mtx=new THREE.Matrix4(),Y=new THREE.Vector3(),Z=new THREE.Vector3(),X=new THREE.Vector3();
    const q0=new THREE.Quaternion();
    const pp=vol('feuille',{opt:r?1:0,x:C.x,y:C.y,z:C.z,sx:wd,sy:ln,sz:1,x0:-.25,x1:.18,x2:1,x3:o.ondule===undefined?.16:o.ondule,pal:r?(o.palInterieur===undefined?pal:o.palInterieur):pal,
     glow:o.glow===undefined?.6:o.glow,life,retire:ret,vrai,q:q0,
     f:(p)=>{const th=(a0r+(a1+jit-a0r)*st.open)+st.fane*.9;const cth=Math.cos(th),sth=Math.sin(th);
      Y.copy(A).multiplyScalar(cth).addScaledVector(Rr,sth).normalize();X.copy(Tg).normalize();Z.crossVectors(X,Y).normalize();
      mtx.makeBasis(X,Y,Z);q0.setFromRotationMatrix(mtx);
      const off=trou?trou*(r?.82:1):.06*sc;p.x=C.x+Rr.x*off;p.y=C.y+Rr.y*off;p.z=C.z+Rr.z*off;p.grow=Math.min(1.15,st.e)*(.55+.45*Math.min(1,st.open*1.5));if(st.fane)p.dis=Math.max(p.dis||0,st.fane*.8)}});
    if(pp){pet.push(pp);it.push(pp)}}}
  const coeur=o.coeur===false?null:bulbe3d({x:C.x+A.x*.02,y:C.y-.12*sc,z:C.z+A.z*.02},sc*.36,{pal:o.palCoeur===undefined?NOM.pollen:o.palCoeur,glow:1,vite:o.vite||240,life,retire:ret,vrai,ombre:0,gonfle:.25,freq:4,dir:[A.x,A.y,A.z]});
  if(coeur)it.push(coeur);
  const ne=o.etamines===undefined?nq(3,6):o.etamines;
  for(let i=0;i<ne;i++){const az=i/ne*6.283+R(-.3,.3),Dd=new THREE.Vector3().copy(A).multiplyScalar(1).addScaledVector(U1,Math.cos(az)*.55).addScaledVector(U2,Math.sin(az)*.55).normalize();
   const rr=trou*.78,Bs={x:C.x+(U1.x*Math.cos(az)+U2.x*Math.sin(az))*rr,y:C.y,z:C.z+(U1.z*Math.cos(az)+U2.z*Math.sin(az))*rr};
   const e=tige3d(Bs,{opt:1,dir:[Dd.x,Dd.y,Dd.z],long:sc*R(.38,.55),r0:.022*sc/1.5+.012,r1:.008,courbe:[R(-.3,.3),R(-.3,.3)],pal:o.palCoeur===undefined?NOM.pollen:o.palCoeur,glow:1,
    vite:(o.ouvre||500)*.9,life,retire:ret,vrai,ombre:0,extra:{age:-(o.ouvreDe||0)-(o.ouvre||500)*.25}});
   it.push(...e.tout)}
  if(o.tige){const B={x:C.x-A.x*o.tige*.3,y:0,z:C.z-A.z*o.tige*.3},dl=Math.hypot(C.x-B.x,C.y,C.z-B.z);
   const tg=tige3d(B,{dir:[(C.x-B.x)/dl,C.y/dl,(C.z-B.z)/dl],long:dl*.98,r0:.11*sc,r1:.07*sc,courbe:[R(-.1,.1),R(-.1,.1)],pal:o.palTige===undefined?NOM.lierre:o.palTige,
    vite:o.vite||240,life,retire:ret,vrai,feuilles:o.feuilles===undefined?2:o.feuilles,longFeuille:sc*.55,palFeuille:o.palTige===undefined?NOM.lierre:o.palTige,ombre:.5});
   it.push(...tg.tout)}
  return{items:it.filter(Boolean),coeur,petales:pet,pilote:piv,etat:st,
   ouvrir:v=>{st.man=true;st.open=v},faner:(v)=>{st.fane=v}};
 }
 // rocher en volume : o.mousse, o.veines (dorées), physique, o.vite (sort du sol)
 function rocher3d(pos,sc=1,o={}){
  return vol('rocher',Object.assign({x:pos.x,y:pos.y===undefined?sc*.35:pos.y,z:pos.z,sx:sc*R(.85,1.15),sy:sc*R(.7,1),sz:sc*R(.85,1.15),rx:R(-.3,.3),ry:R(0,6.3),rz:R(-.3,.3),
   x0:o.mousse?1:0,x1:o.veines?1:0,pal:o.pal===undefined?NOM.pierre:o.pal,glow:o.veines?.8:0,croit:o.vite||0,life:o.life||900,retire:o.retire===undefined?160:o.retire,
   ombre:o.ombre===undefined?.6:o.ombre},passe(o),o.extra||{}));
 }
 /* ---------------- aides « détail » : volumes doux, sol, lumière, grains */
 // nuage doux : n bouffées (k 19) qui roulent autour du centre, gonflent et se dissipent. o : n, pal, gaz (volutes), haut (étendue verticale),
 // taille, roule (rad/s), vent [vx,vz], monte (m/s), gonfle, life, a, etal (ms), bas (hauteur maxi), ordre, vrai, suit (fonction -> centre)
 function nuage(pos,r=1,o={}){
  const n=o.n||nq(6,14),res=[],life=o.life||1200,ts=o.taille||1,hh=o.haut===undefined?r*.6:o.haut,rl=o.roule===undefined?1.2:o.roule,vt=o.vent||[0,0],mt=o.monte||.25,gf=o.gonfle===undefined?.6:o.gonfle;
  const cam=H.T3().camera.position,ax=pos.x-cam.x,az=pos.z-cam.z,al=Math.hypot(ax,az)||1,rxv=-az/al,rzv=ax/al;
  for(let i=0;i<n;i++){
   const a=R(0,6.283),u=Math.sqrt(Math.random()),ox=Math.cos(a)*r*u,oz=Math.sin(a)*r*u*.75,oy=R(0,1)*hh,s0=R(.8,1.25)*ts*(1.1-u*.35),ph0=R(0,6.283),vr=R(.6,1.4);
   res.push(add({k:19,gr:o.gaz?1:0,pal:o.pal===undefined?NOM.poison:o.pal,x:pos.x+ox,y:(pos.y||0)+oy,z:pos.z+oz,w:s0*1.6,h:s0*1.5,life:life*R(.8,1.15),age:-R(0,o.etal||0),
    fin:.12,fout:.45,a:(o.a||.85)*R(.75,1),opt:i>2?1:0,ordre:o.ordre===undefined?17:o.ordre,vrai:o.vrai,g:H.G(),
    f:(q,ph,s)=>{const C=o.suit?o.suit():pos,tt=q.age/1000,th=ph0+tt*rl*vr;
     const rr=Math.hypot(ox,oy-hh*.5),ry=Math.cos(th)*rr*.35,rv=Math.sin(th)*rr*.35;
     q.x=C.x+ox+vt[0]*tt+rxv*ry*.0+Math.sin(th)*.12;q.z=C.z+oz+vt[1]*tt+Math.cos(th)*.1;
     q.y=Math.max(.15*s0,(C.y||0)+oy+mt*tt+rv);if(o.bas!==undefined)q.y=Math.min(q.y,o.bas);
     const g=1+gf*Math.sqrt(ph);q.w=s0*1.6*g;q.h=s0*1.5*g}}));
  }
  return res.filter(Boolean);
 }
 // une bouffée seule (k 19) avec vitesse : o.vx,vy,vz, drag, taille, gonfle, life
 function bouffee(pos,o={}){const s=o.taille||1,gf=o.gonfle===undefined?.8:o.gonfle;
  return add({k:19,gr:o.gaz?1:0,pal:o.pal===undefined?NOM.poison:o.pal,x:pos.x,y:pos.y,z:pos.z,vx:o.vx||0,vy:o.vy||0,vz:o.vz||0,drag:o.drag===undefined?1.6:o.drag,up:o.up||0,
   w:s*1.6,h:s*1.5,gw:s*1.6*gf,gh:s*1.5*gf,life:o.life||800,fin:.1,fout:.5,a:o.a||.85,opt:1,ordre:o.ordre===undefined?17:o.ordre,vrai:o.vrai,age:o.age||0})}
 // décalque au sol qui s'étend (o.vite ms), bord irrégulier ; o.type 'mycelium' | 'fissures' | 'flaque' ; o.lueur (0..1), pal, life, a ; rayon r (≤ 2,2 autour d'une cible)
 function decal(pos,r=1.5,o={}){const ty={mycelium:0,fissures:1,flaque:2}[o.type||'mycelium']||0;
  return add({k:20,pal:o.pal===undefined?PAL:o.pal,x:pos.x,y:.045+(o.couche||0)*.004,z:pos.z,dx:R(-1,1),dy:0,dz:R(-1,1),w:r*2,h:r*2*R(.86,1),pousse:o.vite||350,reel:o.reel,vrai:o.vrai,cz:ty,cw:o.lueur===undefined?.6:o.lueur,
   life:o.life||1400,fin:.02,fout:o.fout===undefined?.35:o.fout,a:o.a||1,age:o.age||0,ordre:1,retire:o.retire})}
 // ombre de contact posée à la main
 function ombre(pos,r=.8,o={}){return add({k:21,x:pos.x,y:.03,z:pos.z,w:r*2,h:r*1.7,life:o.life||1000,fin:.1,fout:.4,a:o.a||1,ordre:0,vrai:o.vrai,age:o.age||0})}
 // halo additif doux : o.sol (couché au sol), o.suit (fonction -> position), pal, a, life, gonfle
 function halo(pos,sc=1.5,o={}){const gf=o.gonfle||0;
  return add({k:22,gr:o.sol?1:0,pal:o.pal===undefined?PAL:o.pal,x:pos.x,y:o.sol?.06:pos.y,z:pos.z,w:sc,h:sc,gw:sc*gf,gh:sc*gf,life:o.life||600,fin:o.fin===undefined?.15:o.fin,fout:o.fout===undefined?.5:o.fout,
   a:o.a||.8,opt:o.opt,ordre:o.sol?2:19,vrai:o.vrai,age:o.age||0,f:o.suit?(q=>{const P=o.suit();q.x=P.x;q.z=P.z;if(!o.sol)q.y=P.y}):undefined})}
 // teinte brève sur la cible à l'impact : halo additif sur le corps, court (jamais plein écran)
 function teinteCible(u,pal,o={}){if(!u||u.dead)return null;const P=H.wp(u,1);
  return halo({x:P.x,y:P.y,z:P.z},o.taille||2.4,{pal,a:o.a||.75,life:o.life||260,fin:.05,fout:.7,vrai:o.vrai===undefined?1:o.vrai,suit:()=>H.wp(u,1)})}
 // grains fins (k 23) : o.sp, o.up, o.grav, o.drag, o.taille, o.vie (durées variées ±40 %), o.trainee (étirés selon la vitesse), o.spore (mats à liseré),
 // o.cone [dx,dy,dz] (direction privilégiée), o.etale, o.sway, o.vrai, pal
 function grains(pos,n=10,o={}){
  const r=[],sp=o.sp===undefined?2:o.sp;
  for(let i=0;i<n;i++){let vx,vy,vz;const a=R(0,6.283),e=R(.25,1);
   if(o.cone){const c=o.cone;vx=c[0]*sp*R(.5,1.1)+Math.cos(a)*sp*.35*e;vy=c[1]*sp*R(.5,1.1)+R(-.2,.3)*sp;vz=c[2]*sp*R(.5,1.1)+Math.sin(a)*sp*.35*e}
   else{vx=Math.cos(a)*sp*e;vz=Math.sin(a)*sp*e;vy=(o.up===undefined?sp*.6:o.up)*R(.3,1.2)}
   const s=(o.spore?.13:.1)*(o.taille||1)*R(.6,1.4);
   r.push(add({k:23,gr:o.spore?1:0,pal:o.pal===undefined?PAL:o.pal,x:pos.x+rs()*(o.etale||0),y:pos.y+rs()*(o.etale||0)*.5,z:pos.z+rs()*(o.etale||0),vx,vy,vz,
    up:-(o.grav===undefined?2.2:o.grav),drag:o.drag===undefined?1.4:o.drag,sway:o.sway||0,w:s,h:o.trainee?s*3.2:s,trainee:o.trainee?1:0,dx:vx,dy:vy,dz:vz,
    an:o.spore&&!o.trainee?R(0,6.3):undefined,rot:o.spore&&!o.trainee?R(-6,6):undefined,
    life:(o.vie||800)*R(.6,1.4),age:-R(0,o.etal||0),fin:.05,fout:.5,a:o.a||1,opt:i>1?1:0,ordre:18,vrai:o.vrai,sol:o.sol}))}
  return r.filter(Boolean);
 }
 // point au sol du côté opposé à la caméra (d m derrière pos), décalé de lat m sur le côté (droite écran > 0) : pour poser les grands éléments
 // DERRIÈRE une cible (jamais côté caméra, jamais sur les étiquettes)
 function derriere(pos,d=1,lat=0){const P=pos&&pos.m?sol(pos):pos,c=H.T3().camera.position,vx=P.x-c.x,vz=P.z-c.z,l=Math.hypot(vx,vz)||1;
  return{x:P.x+vx/l*d-vz/l*lat,y:0,z:P.z+vz/l*d+vx/l*lat}}
 // point sur le côté (sg -1 gauche, +1 droite à l'écran), à d m
 function cote(pos,sg=1,d=1){return derriere(pos,0,sg*d)}
 // range (fin douce en ms) une liste mêlée de formes plates et de volumes
 function ranger(l,ms=200){(Array.isArray(l)?l:[l]).forEach(q=>{if(q&&q.items)ranger(q.items,ms);else if(q&&q.life!==undefined){q.retire=ms;q.life=Math.min(q.life,q.age+ms)}})}

 const AIDES={add,ronce,ronces,fouet,liane,racine,racines,feuilles,tourbillon,petales,fleur,pollen,spores,champignon,champignons,graine,tirGraine,seve,mousse,herbe,
  rocher,tirRocher,eclats,poussiere,pic,pics,tronc,fissure,onde,chute,orbite,brise,impact,emettre,dome,
  vol,champi3d,colonie,bulbe3d,eclater,tige3d,croc3d,racine3d,liane3d,feuille3d,petale3d,envol3d,fleur3d,rocher3d,nuage,bouffee,decal,ombre,halo,teinteCible,grains,ranger};
 function kit(pal=0){
  const pn=palN(pal),o={};
  for(const n in AIDES){const f=AIDES[n];o[n]=function(){const p0=PAL;PAL=pn;try{return f.apply(null,arguments)}finally{PAL=p0}}}
  Object.assign(o,{pal:pn,mood,zone,versCam,sol,corps,gueule,cibles,eteindre,teinte,P:NOM,low:LOW,R,rs,n2,V,budget,qual,nq,derriere,cote,tubePt});
  return o;
 }

 /* ------------------------------------------------------------------ branchement des dragons */
 const REG={},INST={},ORIG={},OFF=new Set(),CINEN={};
 let ok=false,TOUS_OFF=false;
 const actif=id=>!TOUS_OFF&&!OFF.has(id)&&!!H&&!!H.V();
 const exclu=u=>!!(u&&(u.giant||u.boss||u.titan||(u.tpl&&(u.tpl.boss||u.tpl.npc))));
 function ctx(spec,id,u,t,k,ab,big,col){
  const c=kit(spec.pal||0);
  return Object.assign(c,{id,k,ab,big:!!big,col,jeu:H,fs:ab?cibles(u,t,ab):H.foes(u),
   cible:ab&&ab.t==='enemy'&&t&&!t.dead?H.wp(t,1.1):H.center(u)});
 }
 function run(spec,id,k,u,t,ap,ab,big,col){return spec[k](u,t,ap,ctx(spec,id,u,t,k,ab,big,col))}
 function defaut(u,k){
  const ab=u.tpl[k]||{},A=H.A,U=H.U;
  const f=ab.a&&(A[ab.a[0]]||U[ab.a[0]]);
  return f?((a,b,c)=>f(a,b,c,ab.a[1])):((a,b,c)=>H.melee(a,b,c));
 }
 function install(id){
  if(INST[id]||!ok)return;const spec=REG[id];if(!spec)return;
  if(spec.teintes)for(const n in spec.teintes)teinte(n,spec.teintes[n]);
  if(typeof spec.pal==='string')spec.pal=palN(spec.pal);
  const ANIM=H.ANIM,SIG=H.SIG,O=ORIG[id]={anim:{},sig:{},cine:{}};
  for(const k of ['basic','special2']){
   if(!spec[k])continue;const key=id+'.'+k,o=ANIM[key];O.anim[k]=o||null;
   ANIM[key]=function(u,t,ap){
    if(actif(id)&&u&&u.m&&!exclu(u))return run(spec,id,k,u,t,ap,u.tpl[k],false);
    return (o||defaut(u,k))(u,t,ap)};
  }
  if(SIG){
   const sg=SIG[id]||(SIG[id]={});O.sig={charge:sg.charge||null,main:sg.main||null,fin:sg.fin||null};
   if(spec.charge)sg.charge=function(u,t,col){if(actif(id)&&!exclu(u))return run(spec,id,'charge',u,t,null,u.tpl.ult,true,col);return O.sig.charge?O.sig.charge(u,t,col):H.defCharge(u,col)};
   if(spec.fin)sg.fin=function(u,t,col){if(actif(id)&&!exclu(u))return run(spec,id,'fin',u,t,null,u.tpl.ult,true,col);return O.sig.fin?O.sig.fin(u,t,col):Promise.resolve()};
   if(O.sig.main){
    if(spec.main)sg.main=function(u,t,ap){if(actif(id)&&!exclu(u))return run(spec,id,'main',u,t,ap,u.tpl.ult,true);return O.sig.main(u,t,ap)};
    else if(spec.ult)console.warn('NatureMoteur : '+id+' a un SIG.main d\'origine mais pas de « main » : l\'ancienne animation y reste');
   }else if(spec.main)console.warn('NatureMoteur : '+id+' n\'a pas de SIG.main d\'origine : « main » ignoré');
  }
  INST[id]=1;
 }
 function dragon(id,spec){
  REG[id]=spec||{};if(ok)try{install(id)}catch(e){console.error('NatureMoteur.dragon',id,e)}
 }
 function init(ev){
  if(ok)return;
  try{
   H={};
   const dyn={V:'()=>V',G:'()=>G',T3:'()=>T3',QL:'()=>QL'};
   for(const n in dyn){H[n]=ev(dyn[n])}
   const noms=['tw','wait','realWait','lin','easeOut','easeIn','back','faceTo','pose','jaw','upos','wp','mouthP','foes','allies','center','side','shake','flash','hopU','runTo','pfx',
    'squash','near','cut','shot','dim','home','melee','defCharge','ANIM','SIG','A','U','punch','spin','byId','hitStop','slow','punchCam','hand','weakest','RECUL'];
   for(const n of noms){try{H[n]=ev(n)}catch(e){}}
   for(const n of ['tw','wait','lin','faceTo','pose','jaw','upos','wp','mouthP','foes','center','side','ANIM'])if(!H[n])throw new Error('pont manquant : '+n);
   ok=true;
   for(const id in REG)try{install(id)}catch(e){console.error('NatureMoteur install',id,e)}
   if(window.Cine&&Cine.pick){
    const p0=Cine.pick;   // déjà enveloppé par BraseroFeu, FeuMoteur, EauMoteur : on enveloppe par-dessus, chacun ne prend que ses dragons
    Cine.pick=function(u,k,ab){
     const cf=p0.apply(this,arguments);
     try{
      const id=u&&u.tpl&&u.tpl.id,spec=id&&REG[id];
      if(spec&&cf)CINEN[id+'.'+k]=1;
      if(spec&&cf&&(k==='special'||k==='ult')&&spec[k]&&u.m&&ab&&actif(id)&&!exclu(u)){
       const big=k==='ult';
       const f=(a,b,ap)=>run(spec,id,k,a,b,ap,ab,big);
       f.toString=()=>String(cf);   // reculFn lit ce texte pour choisir le cadrage : on lui rend celui d'origine
       return f;
      }
     }catch(e){console.error('NatureMoteur pick',e)}
     return cf;
    };
   }
  }catch(e){ok=false;console.error('NatureMoteur.init',e)}
 }
 // préchauffage du nuanceur dès qu'un combat contient un dragon de nature du moteur
 let lastG=null,chaud=false;
 function prechauffe(){
  if(chaud||!H||!H.V())return;const T3=H.T3();if(!T3||!T3.renderer||!T3.camera)return;
  setup();if(!FL.mesh||FL.mesh.parent)return;
  try{
   const sc=new THREE.Scene();sc.add(FL.mesh);vsetup();VO.mesh.forEach(me=>sc.add(me));
   T3.renderer.compile(sc,T3.camera);
   if(T3.renderer.initTexture){T3.renderer.initTexture(FL.mat.uniforms.uN.value);T3.renderer.initTexture(FL.ptex)}
   chaud=true;
  }catch(e){console.error('NatureMoteur prechauffe',e)}
  finally{if(FL.mesh.parent)FL.mesh.parent.remove(FL.mesh);VO.mesh.forEach(me=>{if(me.parent)me.parent.remove(me)})}
 }
 const PRE=setInterval(()=>{
  try{if(chaud){clearInterval(PRE);return}if(!ok)return;const G=H.G();if(!G||G===lastG)return;lastG=G;
   if((G.units||[]).some(u=>u&&u.tpl&&REG[u.tpl.id]&&u.m))prechauffe()}catch(e){}
 },1000);
 function off(x){if(x===true||x===false){TOUS_OFF=x;return}if(x)OFF.add(x)}
 function on(x){if(x===undefined){TOUS_OFF=false;OFF.clear()}else OFF.delete(x)}
 function origine(id,k){
  if(!H)return null;const r={};
  let tpl=null;try{tpl=H.byId(id)}catch(e){}
  const ab=tpl&&tpl[k];
  const pur=ab&&(ab.t==='self'||ab.t==='ally'||ab.t==='allAllies')&&!/d[ée]g[âa]ts/i.test(ab.d||'');
  if(CINEN[id+'.'+k]&&tpl&&pur&&window.Cine&&Cine.resolveSupportAnim){try{r.cine=Cine.resolveSupportAnim({tpl},k,ab)}catch(e){}}
  else if(CINEN[id+'.'+k]&&tpl&&window.Cine&&Cine.audit){try{const d=Cine.audit([{id,el:tpl.el,ab:{special:tpl.special,ult:tpl.ult}}]).perDragon[id];r.cine=d&&d[k]}catch(e){}}
  const O=ORIG[id];
  if(O&&O.anim[k])r.anim=id+'.'+k;else if(!O&&H.ANIM[id+'.'+k])r.anim=id+'.'+k;
  if(k==='ult'){const s=O?O.sig:(H.SIG&&H.SIG[id])||{};r.sig=['charge','main','fin'].filter(n=>s[n])}
  if(ab&&ab.a)r.a=ab.a[0];
  return r;
 }
 window.NatureMoteur=Object.assign({init,dragon,kit,off,on,vider,origine,teinte,eteindre,P:NOM,_fl:FL,_st:ST,_reg:REG,_orig:ORIG,_vo:VO,_vol:()=>VO.list,get jeu(){return H}},AIDES,{mood,zone,versCam,sol,corps,gueule,cibles,low:LOW,budget,qual,nq,derriere,cote,tubePt});
})();

/* ===== nature_rocaille.js ===== */
/* Rocaille (dragon de pierre, gris, moussu, yeux ambre) : vraie pierre par NatureMoteur.
   Teinte « pierre » (gris chaud), « granit » (veines dorées du Séisme), mousse sur les rochers comme sur son dos.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Charge de granit (basic)    : ANIM rocaille.basic (runTo 520, pose 170, élan 110 easeIn, dégâts, retour 160)
     - Carapace de roc (special)   : cinematiques.js bastionDeProvocation (pose 190, tw 540 easeOut, effet à p>.38, pose 160)
     - Séisme (ult)                : cinematiques.js fissureTectonique (saut 280 easeOut, chute 180 easeIn, tw 780 easeOut,
                                     dégâts à la fin, tw 360 easeIn)
     - Séisme (cinéma)             : SIG.rocaille charge (crack + orbitals 1400) / fin (crack + rainFx 500 + 420 ms)
     - Bastion de Granit (special2): A.aura (pose 260, attente 260, effet, attente 350) — Protection sur les alliés */
(()=>{
 if(!window.NatureMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;

 // éboulis à l'impact : éclats, deux ou trois cailloux qui retombent, nuage de poussière, fissure, anneau de poussière
 function fracas(c,x,sc){
  const J=c.jeu,W=J.wp(x,.9),F=c.versCam(W,.5);F.y=W.y;
  c.impact({x:F.x,y:W.y,z:F.z},sc,{type:'pierre'});
  for(let i=0,n=c.n2(2,3);i<n;i++){const a=R(0,6.28),v=R(2,3.5);
   c.rocher({x:F.x,y:W.y,z:F.z},R(.35,.55)*sc,{mousse:i===0,rot:R(-8,8),life:R(650,800),extra:{vx:Math.cos(a)*v,vy:R(3,5),vz:Math.sin(a)*v*.6,up:-13,sol:1,solY:.2,drag:.3,opt:1}})}
  c.poussiere({x:F.x,y:.5,z:F.z},c.n2(2,3),{pal:'poussiereSombre',taille:1.5*sc,sp:1.6,life:1000});
 }

 NatureMoteur.dragon('rocaille',{
  pal:'pierre',
  teintes:{poussiereSombre:['#3a2c1c','#7a6448','#a8916c','#d8c8a8'],
   rocBloc:['#100e0c','#5a544a','#948c7c','#cfc4aa'],       // gros blocs de la carapace (pierre foncée, contour très sombre)
   rocBlocClair:['#1a1a14','#7c7466','#bab09a','#ece2c8'],  // blocs clairs de la carapace (se détachent de la forêt)
   rocBoule:['#141210','#6a645a','#a8a090','#e0d6c0'],      // rocher qui roule
   rocBastion:['#16120c','#625a4e','#9c927e','#ffc85a']},    // muret de granit à veines dorées (Bastion)

  /* Charge de granit : un rocher moussu roule devant Rocaille pendant toute sa course (poussière, gravillons) et
     percute la cible au moment du coup : il éclate en cailloux, éclats et nuage, le sol se fend */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;
   const D=520+170+110,P0=J.upos(u).clone(),T=J.upos(t).clone(),dx=T.x-P0.x,dz=T.z-P0.z,L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L;
   const sc=3.1,fin={x:T.x-ux*1.4,z:T.z-uz*1.4};
   let lt=0;
   const bo=c.add({k:11,gr:1,cz:1,pal:'rocBoule',x:P0.x+ux*2,y:sc*.46,z:P0.z+uz*1.4,w:sc,h:sc*.95,an:0,rot:-7,life:1e7,L:.0,ordre:12,
    f:(q)=>{const k=Math.min(1,q.age/D),e=k*k*(1.6-.6*k);   // part doucement, accélère jusqu'au choc
     const P=J.upos(u),sx=P0.x+ux*2,sz=P0.z+uz*2;
     q.x=Math.max(0,1-e)*sx+e*fin.x;q.z=Math.max(0,1-e)*sz+e*fin.z;
     // jamais derrière le dragon qui court
     const av=(q.x-P.x)*ux+(q.z-P.z)*uz;if(av<2.1){q.x=P.x+ux*2.1;q.z=P.z+uz*2.1}
     q.y=sc*.46+Math.abs(Math.sin(q.age*.012))*.12;
     const now=performance.now();if(now-lt>(c.low()?90:45)){lt=now;
      c.poussiere({x:q.x-ux*1.2,y:.3,z:q.z-uz*1.2},1,{pal:'poussiereSombre',taille:1.9,life:650,sp:.7,a:.9,etale:1});
      if(Math.random()<.5)c.eclats({x:q.x,y:.25,z:q.z},1,{sp:1.5,up:2.5,taille:.9})}}});
   try{
    await J.runTo(u,J.near(u,t,3.4),520);
    const a=J.upos(u).clone(),b=J.near(u,t,2);await J.pose(u,{b:-.3},170);
    await J.tw(110,p=>{J.upos(u).lerpVectors(a,b,p);u.m.body.rotation.x=-.3+.9*p},J.easeIn);
    J.shake(280);if(bo)bo.life=bo.age+1;ap();
    fracas(c,t,1.6);
    c.fissure(c.versCam(c.sol(t),.3),1.6,{vite:80,life:1000});
    await J.tw(160,p=>J.upos(u).lerpVectors(b,a,p));
   }finally{if(bo)bo.life=Math.min(bo.life,bo.age+1)}
  },

  /* Carapace de roc (sur lui-même : PROVOC et DÉF+) : le sol se fend sous lui, de gros blocs de pierre foncée et moussue
     sortent de terre l'un après l'autre et se referment en dôme autour de lui, des racines s'y accrochent ; rien ne part
     vers l'adversaire */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,up=J.upos(u).clone();
   const vivs=[];let done=false;const doHit=()=>{if(!done){done=true;ap()}};
   try{
    await J.pose(u,{r:-.55,l:-.55,b:.2},190);
    const S={x:up.x,z:up.z};
    vivs.push(c.fissure(S,1.8,{pal:'pierre',vite:160,life:1e7}));
    vivs.push(c.mousse(S,1.9,{life:1e7,vite:420,fleurs:.6}));
    // carapace : un anneau bas de grosses dalles, puis un anneau haut plus serré qui ferme le dôme (bloc par bloc)
    {const NB=c.n2(5,7),NH=c.n2(3,4),cam=J.T3().camera.position,ac=Math.atan2(cam.z-up.z,cam.x-up.x);
     // blocs ×1,4 (lisibles en plan large), un sur deux plus clair (lisible en forêt), contour très sombre
     const bloc=(a,r,y,w,h,dl,mo,cl)=>{const tx=up.x+Math.cos(a)*r,tz=up.z+Math.sin(a)*r,devant=Math.cos(a-ac)>.55;
      const q=c.add({k:11,gr:mo?1:0,cz:1,pal:cl?'rocBlocClair':'rocBloc',x:tx,y:-h,z:tz,w,h,an:R(-.25,.25),life:1e7,fin:0,fout:0,a:1,age:-dl,ordre:devant?10:5,
       f:(q2)=>{if(q2.age<0)return;const k=Math.min(1,q2.age/220),e=1-(1-k)*(1-k);q2.y=-h*.4+(y+h*.4)*e}});
      if(q)vivs.push(q)};
     for(let i=0;i<NB;i++){const a=ac+Math.PI+(i/NB)*6.283+R(-.15,.15),devant=Math.cos(a-ac)>.55;
      bloc(a,devant?1.95:1.8,devant?.3:.85,R(2.4,2.9),R(1.6,1.95),i*45,i%2===0,i%2===1)}
     for(let i=0;i<NH;i++){const a=ac+Math.PI+(i-(NH-1)/2)*1.1;
      bloc(a,1,2.5+R(-.1,.15),R(2.1,2.5),R(1.4,1.7),NB*45+i*60,true,i%2===0)}}
    vivs.push(...c.racines(S,c.n2(2,3),1.05,{long:2,haut:1,vite:360,life:1e7,pal:'ecorce'}));
    await J.tw(540,p=>{
     if(Math.random()<(c.low()?.15:.35)){const a=R(0,6.28);c.eclats({x:up.x+Math.cos(a)*1.5,y:.2,z:up.z+Math.sin(a)*1.5},1,{sp:.8,up:2,taille:.7})}
     if(p>.38&&!done){
      doHit();J.shake(220);
      c.onde(S,.6,2.8,{life:520});
      c.poussiere({x:up.x,y:.3,z:up.z},c.n2(2,4),{taille:1.2,sp:1.8,life:800,etale:1.4});
      // éclat doré de la carapace qui se ferme (pas d'attaque : lent, vers le haut)
      c.eclats({x:up.x,y:1.4,z:up.z},c.n2(2,4),{pal:'rocBloc',sp:2,up:2.5,taille:.8});
     }
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},160);
   }finally{
    doHit();J.pose(u,{r:0,l:0,b:0},100);
    // la carapace rentre dans le sol pendant le retour du tour (300 ms)
    vivs.forEach(q=>{if(!q)return;q.retire=300;q.life=Math.min(q.life,q.age+300)});
   }
  },

  /* Séisme : Rocaille saute et retombe, la terre se fend de lui jusqu'au camp adverse ; des aiguilles de granit à
     veines dorées surgissent en escalier le long de la faille, puis une couronne d'aiguilles sous chaque adversaire
     (dressée avant le coup) ; au coup les rochers éclatent et la poussière monte ; tout redescend */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const uPos=J.upos(u).clone(),tgt=ab.t==='enemy'&&t&&!t.dead?J.wp(t,.6):J.center(u);
   const restore=c.mood('#6b4a1a',.5,.46);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const vivs=[];
   try{
    await J.faceTo(u,tgt);
    m.fly=1;J.pose(u,{b:-.45,r:-1.0,l:-1.0},260);
    await J.tw(280,p=>{m.inner.position.y=2.6*p},J.easeOut);
    J.jaw(u,1);J.pose(u,{b:.55,r:.6,l:.6},180);
    await J.tw(180,p=>{m.inner.position.y=2.6*(1-p)},J.easeIn);
    m.fly=0;m.inner.position.y=0;
    J.shake(big?420:320);
    // réception : poussière en anneau, sol fendu sous lui
    const U={x:uPos.x,z:uPos.z};
    c.onde(U,.8,3.4,{life:520});c.poussiere({x:U.x,y:.3,z:U.z},c.n2(2,4),{taille:1.4,sp:2,etale:1.4,life:800});
    vivs.push(c.fissure(U,2.2,{vite:120,life:1e7}));
    const dx=tgt.x-uPos.x,dz=tgt.z-uPos.z,L0=Math.hypot(dx,dz)||1,ux=dx/L0,uz=dz/L0,dist=Math.max(4.5,L0);
    // faille : une suite de fissures qui court vers l'adversaire, aiguilles en escalier
    const NP=c.n2(6,10),pil=[];
    for(let i=0;i<NP;i++){const f=(i+1)/NP,lat=(i%2===0?1:-1)*(.45+(i%3)*.22);
     pil.push({x:uPos.x+ux*dist*f-uz*lat,z:uPos.z+uz*dist*f+ux*lat,h:(big?1.5:1.2)+f*(big?3.4:2.7),t0:f*.62,go:false})}
    const crown=fs.map(x=>({x,go:false}));
    await J.tw(780,p=>{
     pil.forEach(o=>{if(!o.go&&p>=o.t0){o.go=true;
      vivs.push(c.fissure({x:o.x,z:o.z},1.3,{vite:90,life:1e7}));
      vivs.push(c.pic({x:o.x,z:o.z},{pal:'granit',haut:o.h,larg:1.15,veines:true,vite:140,life:1e7,dir:[ux*.18,1,uz*.18]}));
      c.eclats({x:o.x,y:.3,z:o.z},c.n2(2,3),{sp:2.5,up:4.5,taille:.9,pal:'granit'});
      c.poussiere({x:o.x,y:.3,z:o.z},1,{taille:1.1,life:700})}});
     // couronne d'aiguilles sous chaque adversaire : elle pousse en temps réel entre p .42 et .7 (formée avant le coup)
     if(p>.42)crown.forEach(o=>{if(o.go)return;o.go=true;const S=c.sol(o.x);
      vivs.push(c.fissure(S,big?2.4:2,{vite:120,reel:1,life:1e7}));
      vivs.push(...c.pics(S,c.n2(4,6),big?1.55:1.35,{pal:'granit',penche:.32,haut:big?2.8:2.4,larg:1.2,veines:true,vite:150,reel:1,life:1e7,etal:40}))});
    },J.easeOut);
    J.shake(big?520:380);
    doHit();
    fs.forEach(x=>{fracas(c,x,big?1.4:1.2);c.onde(c.sol(x),.6,big?4:3.2,{life:560})});
    await J.tw(360,p=>{},J.easeIn);
   }finally{
    doHit();J.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();
    vivs.forEach(q=>{if(!q)return;q.retire=260;q.life=Math.min(q.life,q.age+260)});
   }
  },

  /* Séisme (cinématique longue) : la terre se fend sous Rocaille, la mousse s'étend, huit rochers moussus s'arrachent du
     sol et tournent autour de lui en montant (1400 ms, comme les orbitals d'origine) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();J.shake(1200);
   c.fissure({x:P.x,z:P.z},2.6,{vite:500,life:1600});
   c.mousse({x:P.x,z:P.z},2.4,{life:1600,vite:900});
   c.orbite(()=>J.wp(u,1.2),c.n2(5,8),1400,{forme:'rocher',r0:3.2,in:.2,rise:2.6,tours:1.5,taille:1.15});
   c.emettre(1400,()=>{if(Math.random()<(c.low()?.12:.25)){const a=R(0,6.28),r=R(1.5,3);c.poussiere({x:P.x+Math.cos(a)*r,y:.2,z:P.z+Math.sin(a)*r},1,{taille:.9,life:700})}});
   await J.wait(1400);
  },

  /* Séisme (cinématique longue, final) : grande faille dorée au milieu du camp adverse et pluie de rochers (500 ms de
     départs + 420 ms de chute, comme rainFx) */
  fin:async(u,t,ap,c)=>{
   const J=c.jeu,fs=J.foes(u).filter(x=>!x.dead),Z=c.zone(fs);
   if(Z){c.fissure({x:Z.cx,z:Z.cz},Math.max(Z.rx,Z.rz)*1.1,{vite:300,life:1500});
    c.chute({cx:Z.cx,cz:Z.cz,rx:Z.rx*.9,rz:Z.rz*.8},920,{n:14,taille:1.1,haut:10,vit:24,mousse:true})}
   await J.wait(920);
  },

  /* Bastion de Granit (Protection + DÉF+ à tous ses alliés) : devant chaque allié un muret bas de blocs de granit à veines
     dorées monte lentement du sol, la mousse fleurit à ses pieds, une onde dorée douce et des lueurs qui montent ;
     rien qui vole vers un allié, pas d'éclats, pas de faille (ce n'est ni une attaque ni le Séisme) */
  special2:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,al=J.allies(u).filter(x=>!x.dead);
   const vivs=[];let fait=false;
   try{
    m.fly=1;await J.pose(u,{r:-1.4,l:-1.4,b:-.55},260);J.jaw(u,1);
    c.onde(c.sol(u),.5,3,{doux:true,pal:'pollen',life:700});
    {const e=J.T3().camera.matrixWorld.elements,l=Math.hypot(e[0],e[2])||1,ax=e[0]/l,az=e[2]/l;
     al.forEach((x,j)=>{const S=c.sol(x),F=c.versCam(S,1.15);
      vivs.push(c.mousse(S,1.4,{life:1e7,vite:500,fleurs:1,a:.85}));
      const nb=c.n2(2,3);
      for(let i=0;i<nb;i++){const o=(i-(nb-1)/2)*1.05,h=R(.85,1.05),w=R(1.15,1.35);
       const q=c.add({k:11,gr:i===1?1:0,cb:1,cz:1,pal:'rocBastion',x:F.x+ax*o,y:-h*.5,z:F.z+az*o,w,h,an:R(-.12,.12),life:1e7,fin:0,fout:0,a:1,age:-i*70-j*30,ordre:10,
        f:(q2)=>{if(q2.age<0)return;const k=Math.min(1,q2.age/480),e2=k*k*(3-2*k);q2.y=-h*.5+(h*.42+h*.5)*e2}});
       if(q)vivs.push(q)}});}
    J.shake(200);
    await J.wait(260);
    fait=true;ap();
    al.forEach(x=>{const S=c.sol(x);
     c.onde(S,.4,1.9,{doux:true,pal:'pollen',life:800});
     c.pollen({x:S.x,y:.3,z:S.z},c.n2(3,6),{pal:'pollen',etale:1.4,vy:.5,vie:1.3,taille:1.05})});
    await J.wait(350);
    J.jaw(u,0);m.fly=0;
   }finally{
    if(!fait)ap();J.jaw(u,0);m.fly=0;
    vivs.forEach(q=>{if(!q)return;q.retire=350;q.life=Math.min(q.life,q.age+350)});
   }
  }
 });
})();

/* ===== nature_sylve.js ===== */
/* Sylve (dragonne sylvestre, vert tendre, ventre crème, yeux roses, ailes-feuilles) : vraie nature par NatureMoteur.
   Soigneuse : tout ce qui touche ses alliés est doux (fleurs qui s'ouvrent, pollen qui monte lentement, feuilles qui
   planent), rien ne vole vers eux comme une attaque. Seule la Graine vive frappe un adversaire.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Graine vive (basic)            : ANIM sylve.basic (windup = faceTo + pose 160 + pose 90 ; vol 360 ; dégâts ;
                                        la feuille repart vers l'allié le plus blessé en 440, sans attendre)
     - Floraison (special)            : cinematiques.js sanctuaireDeSoin (pose 220, tw 560 lin, effet à p>.45, pose 180)
     - Arbre-monde (ult)              : cinematiques.js arbreMondeVie (pose 200, tw 640 easeOut, effet à p>.4, pose 180)
     - Arbre-monde (cinéma)           : SIG.sylve charge (orbitals 1400) / fin (rainFx 700 + 420 ms)
     - Brise Régénérante (special2)   : A.bloom (fly, pose 260, attente 320, effet, attente 450) */
(()=>{
 if(!window.NatureMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 // repère de la caméra : droite de l'écran (en monde, à plat)
 function droite(J){const e=J.T3().camera.matrixWorld.elements,l=Math.hypot(e[0],e[2])||1;return[e[0]/l,e[2]/l]}
 const range=(v,ms)=>v.forEach(q=>{if(!q)return;q.retire=ms;q.life=Math.min(q.life,q.age+ms)});
 // pied d'un grand arbre de camp : reculé de (profondeur du camp + recul) loin de la caméra, et décalé sur le côté
 // extérieur du camp (côté opposé à l'adversaire) au-delà du dernier allié, de « cote » m
 function placeArbre(c,J,u,al,recul,cote){
  const [ax,az]=droite(J);let cx=0,cz=0;al.forEach(x=>{const p=J.upos(x);cx+=p.x;cz+=p.z});cx/=al.length;cz/=al.length;
  const fo=J.foes(u).filter(x=>!x.dead);let fx=cx,fz=cz;
  if(fo.length){fx=0;fz=0;fo.forEach(x=>{const p=J.upos(x);fx+=p.x;fz+=p.z});fx/=fo.length;fz/=fo.length}
  const sg=((cx-fx)*ax+(cz-fz)*az)<0?-1:1;
  let lat=0,prof=0;const cam=J.T3().camera.position,dl=Math.hypot(cam.x-cx,cam.z-cz)||1,vx=(cam.x-cx)/dl,vz=(cam.z-cz)/dl;
  al.forEach(x=>{const p=J.upos(x);lat=Math.max(lat,((p.x-cx)*ax+(p.z-cz)*az)*sg);prof=Math.max(prof,-((p.x-cx)*vx+(p.z-cz)*vz))});
  const B=c.versCam({x:cx,y:0,z:cz},-(prof+recul));
  return{x:B.x+ax*sg*(lat+cote),y:0,z:B.z+az*sg*(lat+cote)};
 }

 // couronne de feuilles (ellipsoïde aplati face caméra) qui pousse, avec des fleurs roses ; renvoie les formes
 function couronne(c,C,rx,ry,n,o={}){
  const J=c.jeu,[ax,az]=droite(J),v=[];
  for(let i=0;i<n;i++){const a=R(0,6.283),r=Math.sqrt(Math.random()),dx=Math.cos(a)*r*rx,dy=Math.sin(a)*r*ry,dz=R(-.6,.6);
   v.push(c.add({k:3,pal:i%3===0?'sylveFeuilleClaire':'feuille',x:C.x+ax*dx+az*0*dz,y:C.y+dy,z:C.z+az*dx+dz,w:R(1,1.45)*(o.sc||1),h:R(1.3,1.8)*(o.sc||1),
    an:R(0,6.283),rot:R(-.6,.6),flip:R(1,2),croit:o.vite||320,reel:1,life:1e7,age:-R(0,o.etal||300),fin:0,fout:0,a:1}))}
  for(let i=0;i<(o.fleurs||0);i++){const a=R(0,6.283),r=R(.3,.9);
   v.push(c.fleur({x:C.x+ax*Math.cos(a)*r*rx,y:C.y+Math.sin(a)*r*ry*.8,z:C.z+az*Math.cos(a)*r*rx+.7},R(.7,.95),{pal:'sylveRose',ouvre:380,reel:1,life:1e7,age:-R(150,450),rot:.4}))}
  return v;
 }

 NatureMoteur.dragon('sylve',{
  pal:'feuille',
  teintes:{
   sylveLys:['#2c3e22','#f2f0e2','#ffffff','#ffd25a'],          // lys blanc, cœur doré (icône Floraison)
   sylveRose:['#5c1a3a','#ff9ad5','#ffd8ee','#fff2a0'],         // rose de ses yeux
   sylveGraine:['#16380c','#4fae3a','#c6ff8a','#f6ffd8'],       // graine vive lumineuse
   sylveCoque:['#2a1c0a','#7a5a26','#b8945a','#e8d8a0'],        // coque brune de la graine
   sylveFeuilleClaire:['#14400f','#5cc24a','#c4f28c','#f4ffd0'],
   sylveBrise:['#1a5230','#4ccf7e','#d4ffe2','#ffffff'],        // brise verte (contour sombre : lisible sur le sable)
   // traits de la Brise Régénérante : le souffle (k:17) se peint en [clair -> accent] bordé par le corps : corps du trait
   // vert franc, bord vert foncé (lisible sur le sable), pointe vert tendre (lisible en forêt)
   sylveSpirale:['#0c2a08','#1c4a12','#4fa838','#c6f08a']
  },

  /* Graine vive : elle arme sa patte, une graine verte lumineuse part en cloche (traînée d'étincelles) et éclate sur la
     cible : la coque se fend, des pousses jaillissent du sol, feuilles et sève volent. Puis une lueur dorée flotte
     doucement jusqu'à l'allié le plus blessé, où une petite fleur s'ouvre (le soin de 10 %) */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;let fait=false;
   const w=J.weakest?J.weakest(J.allies(u)):null;
   try{
    await J.faceTo(u,J.upos(t));
    await J.pose(u,{r:-1.9,b:-.35},160);
    const a=J.hand?J.hand(u):J.mouthP(u);J.pose(u,{r:-.8,b:.2},90);
    c.pollen({x:a.x,y:a.y-.2,z:a.z},c.n2(2,4),{pal:'sylveGraine',etale:.4,vy:.6,vie:.5,taille:.9});
    const W0=J.wp(t,1.2),B=c.versCam(W0,.9);B.y=W0.y;
    await c.tirGraine(a,B,360,{sc:2.1,arc:1.2,pal:'sylveGraine',palTrainee:'sylveGraine',L:.5,rot:7});
    fait=true;ap();J.shake(150);
    // la coque éclate, la graine germe
    c.eclats(B,c.n2(4,7),{pal:'sylveCoque',sp:3.4,up:3.8,taille:1.4});
    c.feuilles(B,c.n2(5,10),{pal:'sylveFeuilleClaire',sp:3.8,up:2.8,taille:1.45,life:1000});
    c.seve(B,c.n2(3,6),{pal:'sylveGraine',sp:3,up:3.2,taille:1.4});
    c.pollen(B,c.n2(4,7),{pal:'sylveGraine',etale:1,vy:1.6,vie:.7,taille:1.4});
    c.onde(c.versCam(c.sol(t),.4),.4,2,{pal:'sylveGraine',life:500});
    const S=c.versCam(c.sol(t),.55),[ax,az]=droite(J);
    for(let i=0;i<c.n2(2,3);i++){const o=(i-1)*.55;
     c.ronce({x:S.x+ax*o,z:S.z+az*o},{lisse:1,pal:'sylveFeuilleClaire',haut:R(1.3,1.8),larg:.5,courbe:o?-o:.4,dir:[ax*o*.6,1,az*o*.6],vite:140,life:800})}
    c.herbe(S,c.n2(2,4),.8,{life:800,taille:1});
    c.mousse(S,.9,{life:900,vite:160,fleurs:.8});
    // la lueur de soin rejoint doucement l'allié le plus blessé (sans attendre, comme l'origine)
    if(w&&!w.dead){const Q=J.wp(w,1.4);
     c.tirGraine(B,Q,440,{forme:6,sc:1.5,arc:1.8,pal:'pollen',palTrainee:'pollen',rot:0,L:.3}).then(()=>{
      if(w.dead)return;const P=c.sol(w);
      c.onde(P,.3,1.4,{doux:true,pal:'pollen',life:600});
      c.pollen({x:P.x,y:.4,z:P.z},c.n2(3,5),{etale:1,vy:.6,vie:.9,taille:1});
      c.fleur(c.versCam({x:P.x,y:.45,z:P.z},.9),.7,{pal:'sylveRose',ouvre:300,life:800})}).catch(()=>{});
    }
   }finally{if(!fait)ap()}
  },

  /* Floraison (soin de tous les alliés + RÉGÉN) : sous chaque allié la mousse fleurit, deux grands lys blancs s'ouvrent
     à ses côtés, des pétales roses tombent du ciel en planant ; au soin une onde dorée douce et du pollen qui monte */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,ab=c.ab;let fait=false;const vivs=[];
   let al=J.allies(u).filter(x=>x&&!x.dead);if(ab&&ab.t==='self'||!al.length)al=[u];
   try{
    const [ax,az]=droite(J);
    al.forEach((x,i)=>{const S=c.sol(x),F=c.versCam(S,.35);
     vivs.push(c.mousse(S,1.5,{fleurs:1.6,life:1e7,vite:420,reel:1,a:.9}));
     [-1,1].forEach(sg=>vivs.push(c.fleur({x:F.x+ax*sg*1.1,y:.85,z:F.z+az*sg*1.1},1.45,{lotus:1,pal:'sylveLys',ouvre:520,reel:1,life:1e7,age:-R(0,120),rot:sg*.35})));
     vivs.push(c.fleur({x:F.x,y:.35,z:F.z+.3},.6,{pal:'sylveRose',ouvre:420,reel:1,life:1e7,age:-R(80,200),rot:.5}));
    });
    // pluie de pétales qui planent au-dessus des alliés (comme les gouttes d'origine, en plus doux)
    let lt=0;c.emettre(900,()=>{const now=performance.now();if(now-lt<(c.low()?110:55))return;lt=now;
     const x=al[Math.floor(Math.random()*al.length)];if(!x||x.dead)return;const P=J.upos(x);
     c.add({opt:1,k:Math.random()<.7?4:3,pal:Math.random()<.6?'sylveRose':'sylveLys',x:P.x+rs()*2,y:R(3.6,4.6),z:P.z+rs()*1.4,vy:-2.2,vx:rs()*.4,vz:rs()*.3,sway:1.4,
      w:.55,h:.7,an:R(0,6),rot:R(-4,4),flip:R(3,6),life:R(1200,1500),fin:.1,fout:.3,a:1,sol:1})});
    await J.pose(u,{r:-.45,l:-.45,b:-.22},220);
    await J.tw(560,p=>{
     if(p>.45&&!fait){fait=true;ap();
      al.forEach(x=>{const S=c.sol(x);
       c.onde(S,.4,1.9,{doux:true,pal:'pollen',life:800});
       c.pollen({x:S.x,y:.4,z:S.z},c.n2(4,7),{etale:1.3,vy:.7,vie:1.1,taille:1.15});
       c.petales({x:S.x,y:1.4,z:S.z},c.n2(2,3),{pal:'sylveRose',sp:.9,up:.8,life:1000})});
     }
    },J.lin);
    J.pose(u,{r:0,l:0,b:0},180);
   }finally{
    if(!fait)ap();J.pose(u,{r:0,l:0,b:0},100);
    range(vivs,320);
   }
  },

  /* Arbre-monde (gros soin + RÉGÉN) : derrière ses alliés un arbre immense sort de terre (tronc, branches, racines), sa
     couronne de feuilles et de fleurs roses s'ouvre, des rayons de lumière dorée en descendent jusqu'à chaque allié ;
     au soin la mousse fleurit sous eux, le pollen monte doucement, des pétales tombent de la couronne */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,ab=c.ab,big=c.big;let fait=false;const vivs=[];
   let al=J.allies(u).filter(x=>x&&!x.dead);if(!al.length)al=[u];
   const restore=c.mood('#f3e7a0',.85,.8);
   try{
    // centre des alliés, arbre planté derrière eux (loin de la caméra)
    // derrière le camp ET sur son côté extérieur (loin de l'adversaire) : le tronc ne passe plus derrière les étiquettes
    // des alliés du rang arrière (elles sont translucides pendant la cinématique)
    const [ax,az]=droite(J),T=placeArbre(c,J,u,al,1.6,2);
    const H=big?6.4:5.4,sc=big?1.3:1.15;
    c.fissure(T,2.2,{pal:'terre',vite:200,life:900});
    c.poussiere({x:T.x,y:.3,z:T.z},c.n2(2,3),{taille:1.4,sp:1.4,etale:1.6,life:800});
    vivs.push(c.tronc(T,{haut:H,larg:2.4*sc,vite:380,reel:1,life:1e7}));
    vivs.push(c.tronc(c.versCam(T,-.3),{haut:H*.8,larg:1.9*sc,vite:420,reel:1,life:1e7,dir:[.08,1,0]}));
    vivs.push(...c.racines(T,c.n2(3,5),1.6,{pal:'ecorce',long:3,haut:1.1,vite:320,reel:1,life:1e7}));
    vivs.push(c.mousse(T,2.6,{fleurs:1,life:1e7,vite:500,reel:1}));
    // branches : tiges d'écorce qui partent du haut du tronc
    [[-1,.55],[1,.6],[-.55,.85],[.6,.9],[0,1]].forEach(([d,hh],i)=>{
     vivs.push(c.ronce({x:T.x+ax*d*.3,y:H*.62,z:T.z+az*d*.3},{lisse:1,pal:'ecorce',haut:2.3*sc*hh+.6,larg:.75,courbe:-d*.5,dir:[ax*d*1.2,1,az*d*1.2],vite:300,reel:1,life:1e7,age:-140-i*40}))});
    vivs.push(...couronne(c,{x:T.x,y:H+1,z:T.z},3.4*sc,1.5*sc,c.n2(10,18),{sc:1.22,vite:320,etal:360,fleurs:c.n2(3,5)}));
    await J.pose(u,{r:-.5,l:-.5,b:-.25},200);
    // lumière dorée qui descend doucement de la couronne vers chaque allié (lueurs lentes, jamais un tir)
    let lt=0;vivs.push(c.emettre(1e7,()=>{const now=performance.now();if(now-lt<(c.low()?140:75))return;lt=now;
     const x=al[Math.floor(Math.random()*al.length)];if(!x||x.dead)return;const P=J.wp(x,1.5),A={x:T.x+rs()*3,y:H+.6,z:T.z+rs()*.6},k=R(.25,.6);
     c.add({opt:1,k:6,pal:'pollen',x:A.x+(P.x-A.x)*k,y:A.y+(P.y-A.y)*k,z:A.z+(P.z-A.z)*k,vx:(P.x-A.x)*.35,vy:(P.y-A.y)*.35,vz:(P.z-A.z)*.35,w:.34,h:.34,life:R(700,900),fin:.25,fout:.45,a:.95})}));
    await J.tw(640,p=>{
     if(p>.4&&!fait){fait=true;ap();
      al.forEach(x=>{const S=c.sol(x);
       vivs.push(c.mousse(S,1.4,{fleurs:1.4,life:1e7,vite:300,reel:1,a:.9}));
       c.onde(S,.4,2.1,{doux:true,pal:'pollen',life:900});
       c.pollen({x:S.x,y:.4,z:S.z},c.n2(4,8),{etale:1.4,vy:.8,vie:1.2,taille:1.2});
       c.petales({x:S.x,y:2.6,z:S.z},c.n2(2,3),{pal:'sylveRose',sp:.6,up:.3,life:1300})});
      c.feuilles({x:T.x,y:H+1,z:T.z},c.n2(3,6),{sp:1.6,up:.6,taille:1.1,life:1400,etale:3});
     }
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},180);
   }finally{
    if(!fait)ap();J.pose(u,{r:0,l:0,b:0},100);restore();
        range(vivs,340);
   }
  },

  /* Arbre-monde (cinématique longue) : la mousse fleurit sous Sylve, des fleurs roses s'ouvrent en cercle autour d'elle,
     feuilles et pétales tournent en montant (1400 ms comme les orbitals d'origine) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();
   c.mousse({x:P.x,z:P.z},2.8,{life:1600,vite:700,fleurs:1.6});
   for(let i=0,n=c.n2(4,7);i<n;i++){const a=i/n*6.283;c.fleur({x:P.x+Math.cos(a)*2.4,y:.4,z:P.z+Math.sin(a)*2.4},.75,{pal:i%2?'sylveRose':'sylveLys',lotus:i%2?0:1,ouvre:500,life:1500,age:-i*90,rot:.4})}
   c.orbite(()=>J.wp(u,1.1),c.n2(4,7),1400,{forme:'feuille',pal:'feuille',r0:3.2,in:.6,rise:2.4,tours:1.6,taille:1.5});
   c.orbite(()=>J.wp(u,1.1),c.n2(3,5),1400,{forme:'petale',pal:'sylveRose',r0:2.6,in:.5,rise:2.8,tours:-1.4,taille:1.4});
   c.emettre(1400,()=>{if(Math.random()<(c.low()?.1:.22))c.pollen({x:P.x+rs()*3,y:.2,z:P.z+rs()*3},1,{vy:1,vie:.9})});
   await J.wait(1400);
  },

  /* Arbre-monde (cinématique longue, final) : pluie de pétales roses et blancs sur son camp (700 ms de départs + 420) */
  fin:async(u,t,ap,c)=>{
   const J=c.jeu,al=J.allies(u).filter(x=>!x.dead),Z=c.zone(al.length?al:[u]);
   if(Z){let lt=0;c.emettre(700,()=>{const now=performance.now();if(now-lt<(c.low()?95:48))return;lt=now;
    c.add({opt:1,k:Math.random()<.75?4:3,pal:Math.random()<.6?'sylveRose':(Math.random()<.5?'sylveLys':'feuille'),x:Z.cx+rs()*Z.rx*2,y:R(5,7),z:Z.cz+rs()*Z.rz*2,vy:-4.5,vx:rs()*.6,vz:rs()*.4,sway:1.6,
     w:.85,h:1.05,an:R(0,6),rot:R(-5,5),flip:R(3,6),life:R(1100,1400),fin:.05,fout:.25,a:1,sol:1})})}
   await J.wait(1120);
  },

  /* Brise Régénérante (un allié : soin, purge, jauge) : une spirale de brise vert clair à contour sombre monte autour de
     l'allié, du sol jusqu'à sa tête, pleine de feuilles et de pétales (placée un peu devant lui : on la voit passer devant
     son corps) ; une onde douce s'étend au sol, le pollen monte lentement, des fleurs s'ouvrent à ses pieds.
     Lent et doux : rien ne vole vers l'allié. Pas d'arbre (≠ ultime), pas de lys (≠ Floraison) */
  special2:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m;let fait=false;const vivs=[];
   const x=t&&!t.dead?t:u;
   try{
    m.fly=1;
    // centre de la spirale : l'allié, avancé de 1,2 m vers la caméra (la spirale passe devant son corps)
    const C0=()=>{const p=J.upos(x);return c.versCam({x:p.x,y:0,z:p.z},1.2)},HT=Math.max(3,J.wp(x,1).y*2.4);
    let lt=0,n=0;
    // une colonne de brise : un trait vert toutes les 25 ms (50 en graphismes bas), chacun suivi d'une feuille ou d'un
    // pétale, qui montent en tournant du sol jusqu'au-dessus de la tête (deux tours, rayon 1,3 qui se resserre)
    vivs.push(c.emettre(1000,()=>{const now=performance.now();if(now-lt<(c.low()?95:48))return;lt=now;n++;
     const a0=n*.9+R(-.25,.25),vie=R(850,1000);
     c.add({opt:n%3?1:0,k:17,pal:'sylveSpirale',w:1.1,h:2.4,life:vie,fin:.12,fout:.35,a:1,
      f:(q,ph)=>{const C=C0(),a=a0+ph*2*6.283,r=1.3*(1-ph*.3);q.x=C.x+Math.cos(a)*r;q.z=C.z+Math.sin(a)*r*.75;q.y=.1+ph*HT;q.dx=-Math.sin(a);q.dz=Math.cos(a)*.75;q.dy=.5}});
     const b0=a0+R(.4,.9),fe=n%3!==2;
     c.add({opt:1,k:fe?3:4,pal:fe?(n%2?'feuille':'sylveFeuilleClaire'):'sylveRose',w:fe?.8:.62,h:fe?1.05:.8,life:vie,fin:.1,fout:.3,a:1,an:R(0,6),rot:R(4,8),flip:R(3,6),
      f:(q,ph)=>{const C=C0(),a=b0+ph*2*6.283,r=1.4*(1-ph*.3);q.x=C.x+Math.cos(a)*r;q.z=C.z+Math.sin(a)*r*.75;q.y=.25+ph*HT*1.05}});
    }));
    const S=c.sol(x);
    c.onde(S,.3,2.2,{doux:true,pal:'feuille',life:1000});
    vivs.push(c.mousse(S,1.5,{fleurs:.6,life:1e7,vite:300,a:.9}));
    c.pollen({x:S.x,y:.3,z:S.z},c.n2(3,5),{pal:'pollen',etale:1.4,vy:.45,vie:1.4,taille:1.1});
    await J.pose(u,{b:-.5},260);
    await J.wait(320);
    fait=true;ap();
    const F=c.versCam(S,.8),[ax,az]=droite(J);
    [-1,0,1].forEach(sg=>vivs.push(c.fleur({x:F.x+ax*sg*.8,y:.38,z:F.z+az*sg*.8},.62,{pal:sg?'sylveRose':'sylveLys',lotus:sg?0:1,ouvre:320,life:1e7,age:-Math.abs(sg)*60,rot:.4})));
    // au soin : onde verte douce qui s'étend, anneau doré, feuilles qui s'envolent doucement du haut de la spirale
    c.onde(S,.4,2.4,{doux:true,pal:'sylveFeuilleClaire',life:850});
    c.onde(S,.4,1.9,{doux:true,pal:'pollen',life:800});
    c.feuilles({x:S.x,y:HT*.85,z:S.z},c.n2(3,5),{pal:'sylveFeuilleClaire',sp:1,up:.5,taille:1,life:1000});
    c.pollen({x:S.x,y:.4,z:S.z},c.n2(4,7),{etale:1.2,vy:.6,vie:1.2,taille:1.15});
    await J.wait(450);
    m.fly=0;
   }finally{
    if(!fait)ap();m.fly=0;
    range(vivs.filter(q=>q&&q.k!==-1),300);vivs.forEach(q=>{if(q&&q.k===-1)q.life=Math.min(q.life,q.age+1)});
   }
  }
 });
})();

/* ===== nature_ronce.js ===== */
/* Ronce (dragon d'épines, vert sombre, épines pourpres) : vraies ronces par NatureMoteur.
   Teinte « ronce » (tige vert sombre, épines pourpres), sève verte (teinte « seveVerte ») comme sur l'icône de la Griffure.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Griffure (basic)          : A.claw = melee (runTo 380, pose 190, pose 90, dégâts) puis slash
     - Fouet de ronces (special) : cinematiques.js lianesEtrangleuses (faceTo, tw 640 easeOut, wait 120, dégâts, tw 480 easeOut)
     - Jardin d'épines (ult)     : cinematiques.js colosseDeRonces (faceTo, pose 260, tw 820 easeOut dégâts à p>.68, tw 320 easeIn)
     - Jardin d'épines (cinéma)  : SIG.ronce charge (orbitals 1400 ms) / fin (spikesAt + crack, wait 800) */
(()=>{
 if(!window.NatureMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 // repère de la caméra : droite et haut de l'écran (en monde)
 function ecran(J){const e=J.T3().camera.matrixWorld.elements;return{r:[e[0],e[1],e[2]],h:[e[4],e[5],e[6]]}}
 const plus=(p,v,k)=>({x:p.x+v[0]*k,y:p.y+v[1]*k,z:p.z+v[2]*k});

 // trois griffures de ronce en travers de la cible (haut gauche -> bas droite de l'écran), déjà dessinées, avancées vers la caméra
 function griffes(c,t,sc){
  const J=c.jeu,E=ecran(J),W0=J.wp(t,1.05),W=c.versCam(W0,.9);W.y=W0.y;
  for(let i=0;i<3;i++){const o=(i-1)*.42*sc;
   let a=plus(plus(W,E.r,-1.05*sc+o*.6),E.h,1.05*sc+o),b=plus(plus(W,E.r,1.0*sc+o*.6),E.h,-.85*sc+o);
   c.add({k:0,x:a.x,y:a.y,z:a.z,dx:b.x-a.x,dy:b.y-a.y,dz:b.z-a.z,w:.95*sc,h:Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z),pousse:70,reel:1,cb:.35*(i-1),life:340,age:-i*30,fin:.01,fout:.55,a:1});
  }
 }

 NatureMoteur.dragon('ronce',{
  pal:'ronce',
  teintes:{seveVerte:['#123a0a','#4caa2a','#b8f070','#f0ffd0'],ronceVive:['#121c06','#4c5c22','#a0ae5e','#b4287e']},

  /* Griffure : il court, arme sa patte ; à la frappe trois griffures de ronce à épines pourpres zèbrent la cible,
     épines arrachées et sève verte qui gicle (l'icône : trois griffes épineuses, sève verte) */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;
   c.emettre(380,()=>{if(Math.random()<(c.low()?.15:.3)){const P=J.upos(u);c.feuilles({x:P.x,y:.3,z:P.z},1,{sp:1,up:1.2,taille:.7,life:600})}});
   await J.runTo(u,J.near(u,t,2.4),380);
   await J.pose(u,{r:-2.1,b:-.4},190);
   // la patte armée se hérisse d'épines
   const H=J.wp(u,1.1);c.eclats(H,c.n2(2,3),{epines:true,sp:1.2,up:1.5,taille:.8,life:300});
   await J.pose(u,{r:-.9,b:.3},90);
   J.shake(170);ap();
   griffes(c,t,1.15);
   const W=J.wp(t,1.05),P=c.versCam(c.sol(t),.4);
   const dx=W.x-J.upos(u).x,dz=W.z-J.upos(u).z,l=Math.hypot(dx,dz)||1;
   c.eclats({x:W.x,y:W.y,z:W.z},c.n2(4,7),{epines:true,sp:3.5,up:3,taille:1.1,vx:dx/l*2.5,vz:dz/l*2.5});
   c.seve({x:W.x,y:W.y,z:W.z},c.n2(4,7),{pal:'seveVerte',sp:2.6,up:3,taille:1.2,vx:dx/l*2,vz:dz/l*2});
   c.feuilles({x:W.x,y:W.y,z:W.z},c.n2(2,4),{sp:2.5,taille:.9,life:900});
   c.mousse(P,.9,{pal:'seveVerte',life:900,vite:120,a:.8});
  },

  /* Fouet de ronces : une ronce géante à épines pourpres jaillit de sa gueule et se déroule jusqu'à la cible pendant
     que des lianes épineuses sortent du sol et l'enserrent ; au coup le fouet claque, les lianes serrent, épines et
     sève volent ; puis tout rentre sous terre */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const one=ab.t==='enemy'&&t&&!t.dead;
   const tgt=one?J.wp(t,.2):J.center(u);
   const restore=c.mood('#1f4a14',.5,.46);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const vivs=[];let tHit=0;
   try{
    await J.faceTo(u,tgt);
    J.pose(u,{b:.45,r:.5,l:.5},240);J.hopU(u,.65,240);
    const cible=()=>one&&!t.dead?J.wp(t,1.05):J.center(u).clone().setY(1.1);
    // le fouet : tige à épines de la gueule à la cible ; il se déroule en ondulant, claque au coup puis retombe
    const fw=c.add({k:0,pal:'ronceVive',w:big?2.1:1.8,h:1,life:1e7,fin:0,fout:0,a:1,cb:0,pousse:600,L:.15,
     f:(q,ph)=>{const A=J.mouthP(u),B=cible();q.x=A.x;q.y=A.y;q.z=A.z;q.dx=B.x-A.x;q.dy=B.y-A.y;q.dz=B.z-A.z;q.h=Math.hypot(q.dx,q.dy,q.dz)*1.04;
      if(!tHit)q.cb=.85*Math.sin(q.age*.009+1.2);else{const k=Math.min(1,(performance.now()-tHit)/160);q.cb=-.55*(1-k)+.1*k}}});
    if(fw)vivs.push(fw);
    // lianes épineuses qui sortent du sol autour de la cible et l'enserrent ; ronces dressées autour
    fs.forEach(x=>{const S=c.sol(x),S2=c.versCam(S,.5);
     vivs.push(...c.liane(S,{pal:'ronceVive',epines:true,double:true,tours:2.2,haut:big?3.6:3.2,larg:big?2.8:2.5,avance:1.1,vite:620,life:1e7,fout:0}));
     vivs.push(...c.ronces(S2,c.n2(3,5),big?1.9:1.6,{pal:'ronceVive',penche:.35,haut:big?2.8:2.4,vite:420,life:1e7,fout:0,etal:180}));
     vivs.push(c.mousse(S,big?2:1.7,{life:1e7,vite:500,fout:0,a:.85}))});
    await J.tw(640,p=>{
     if(Math.random()<(c.low()?.2:.45)){const x=fs[Math.floor(Math.random()*fs.length)];if(x){const S=c.sol(x),a=R(0,6.28);c.eclats({x:S.x+Math.cos(a)*1.4,y:.2,z:S.z+Math.sin(a)*1.4},1,{sp:1,up:2.5,taille:.7,pal:'terre'})}}
    },J.easeOut);
    J.shake(260);
    await J.wait(120);
    J.shake(big?500:380);tHit=performance.now();doHit();
    // au coup : épines arrachées et sève verte qui gicle (déjà là sous le ralenti), les lianes serrent
    fs.forEach(x=>{const W=J.wp(x,1),F=c.versCam(W,1.2);F.y=W.y;
     c.eclats(F,c.n2(6,11),{epines:true,sp:5,up:3.5,taille:1.7});
     c.seve(F,c.n2(5,8),{pal:'seveVerte',sp:3.4,up:3.5,taille:1.6});
     c.feuilles(F,c.n2(3,6),{pal:'ronceVive',sp:3.4,taille:1.3,life:900});
     // couronne d'épines qui jaillit d'un coup autour de la cible (déjà dressée sous le ralenti)
     vivs.push(...c.ronces(c.versCam(c.sol(x),.8),c.n2(4,6),1.0,{pal:'ronceVive',penche:-.5,haut:big?2.4:2,vite:60,reel:1,life:1e7,fout:0}))});
    const L0=vivs.filter(q=>q&&q.k===1).map(q=>[q,q.w]);
    await J.tw(480,p=>{
     const k=Math.min(1,(performance.now()-tHit)/180);
     L0.forEach(([q,w])=>{q.w=w*(1-.32*k)});
     if(fw)fw.a=1-p;
    },J.easeOut);
   }finally{
    doHit();J.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();
    // tout rentre sous terre en 260 ms (la pousse repart à l'envers), le fouet s'éteint net
    vivs.forEach(q=>{if(!q)return;if(q===vivs[0]&&q.k===0&&q.f){q.life=q.age+1;return}q.retire=260;q.life=Math.min(q.life,q.age+260)});
   }
  },

  /* Jardin d'épines : une allée de ronces surgit de Ronce vers le camp adverse pendant que des graines pourpres partent
     en cloche ; là où elles tombent un roncier épais pousse sous chaque adversaire et l'enlace ; au coup les épines
     éclatent ; puis le jardin rentre sous terre */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const uPos=J.upos(u).clone(),tgt=ab.t==='enemy'&&t&&!t.dead?J.wp(t,.5):J.center(u);
   const restore=c.mood('#24400f',.46,.42);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const vivs=[];
   try{
    await J.faceTo(u,tgt);
    J.jaw(u,1);J.pose(u,{b:.4,r:-.8,l:-.8},260);
    const dx0=tgt.x-uPos.x,dz0=tgt.z-uPos.z,L0=Math.hypot(dx0,dz0)||1,ux=dx0/L0,uz=dz0/L0,dist=Math.max(4.5,L0);
    // allée de ronces en deux rangs (comme les 14 épines d'origine), chacune à son moment
    const allee=[];const NA=c.n2(7,12);
    for(let i=0;i<NA;i++){const row=i%2===0?1:-1,st=Math.floor(i/2)/Math.max(1,Math.floor((NA-1)/2)),lat=row*(.75+st*.65);
     allee.push({x:uPos.x+ux*(1.1+st*dist*.85)-uz*lat,z:uPos.z+uz*(1.1+st*dist*.85)+ux*lat,t0:st*.5,h:(big?2.1:1.8)+st*1.3,row,go:false})}
    // graines pourpres lancées en cloche vers les adversaires
    const seeds=[];const NS=Math.max(fs.length,c.n2(3,6));
    for(let i=0;i<NS;i++){const ft=fs[i%fs.length],p1=ft?J.wp(ft,.1):tgt.clone();p1.x+=rs()*(i<fs.length?.2:2);p1.z+=rs()*(i<fs.length?.2:1.6);
     seeds.push({p0:J.mouthP(u),p1,t0:.08+i*.05,ft:i<fs.length?ft:null,q:null,boom:false})}
    await J.tw(820,p=>{
     allee.forEach(o=>{if(!o.go&&p>=o.t0){o.go=true;
      vivs.push(c.ronce({x:o.x,z:o.z},{pal:'ronceVive',haut:o.h,larg:o.h*.72,dir:[ux*.3-uz*o.row*.25,1,uz*.3+ux*o.row*.25],vite:160,life:1e7,fout:0}));
      c.eclats({x:o.x,y:.2,z:o.z},1,{sp:1.6,up:3,taille:.8,pal:'terre'});c.poussiere({x:o.x,y:.3,z:o.z},1,{taille:.8,life:600})}});
     seeds.forEach(s=>{const lp=Math.max(0,Math.min(1,(p-s.t0)/.34));
      if(lp>0&&!s.boom){
       if(!s.q){s.q=c.graine(s.p0,1.3,{pal:'ronce',life:1e7,rot:8,extra:{fin:0,fout:0,L:.2}});if(s.q)vivs.push(s.q)}
       if(s.q){s.q.x=s.p0.x+(s.p1.x-s.p0.x)*lp;s.q.z=s.p0.z+(s.p1.z-s.p0.z)*lp;s.q.y=s.p0.y+(s.p1.y-s.p0.y)*lp+Math.sin(lp*Math.PI)*(big?4.2:3.2);
        if(Math.random()<(c.low()?.15:.3))c.add({opt:1,k:3,x:s.q.x,y:s.q.y,z:s.q.z,vx:rs(),vy:R(0,.8),vz:rs(),up:-2,drag:1.5,w:.28,h:.4,an:R(0,6),rot:R(-6,6),flip:R(3,7),life:R(380,520),fin:.05,fout:.5,a:1})}
       if(lp>=1){s.boom=true;if(s.q)s.q.life=s.q.age+1;
        const S={x:s.p1.x,z:s.p1.z};c.poussiere({x:S.x,y:.3,z:S.z},c.n2(1,2),{taille:1.1,life:700});c.onde(S,.3,1.8,{life:500});
        // le roncier pousse là où la graine tombe (en temps réel : formé avant le coup, même au ralenti)
        if(s.ft){vivs.push(...c.ronces(S,c.n2(4,6),big?1.7:1.4,{pal:'ronceVive',penche:.45,haut:big?2.8:2.4,larg:big?1.9:1.6,vite:150,reel:1,life:1e7,fout:0,etal:60}));
         vivs.push(...c.liane(S,{pal:'ronceVive',epines:true,double:true,tours:1.3,haut:big?3.2:2.9,larg:big?2.1:1.8,vite:170,reel:1,life:1e7,fout:0}));
         vivs.push(c.mousse(S,big?2.2:1.8,{pal:'ronce',life:1e7,vite:200,reel:1,fout:0,a:.8}))}
        else vivs.push(...c.ronces(S,c.n2(2,3),.7,{penche:.2,haut:1.6,vite:150,reel:1,life:1e7,fout:0}));
       }}});
     if(p>.68&&!hit){
      doHit();J.shake(big?900:650);
      fs.forEach(x=>{const W=J.wp(x,1),F=c.versCam(W,.7);F.y=W.y;
       c.eclats(F,c.n2(5,9),{epines:true,sp:5,up:4.5,taille:1.25});
       c.seve(F,c.n2(3,6),{pal:'seveVerte',sp:3.5,up:4,taille:1.2});
       c.feuilles(F,c.n2(2,4),{sp:3.2,taille:1,life:900})});
     }
    },J.easeOut);
    fs.forEach(x=>c.onde(c.sol(x),.6,big?3.4:2.8,{pal:'ronce',life:480}));
    await J.tw(320,p=>{},J.easeIn);
   }finally{
    doHit();J.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();
    vivs.forEach(q=>{if(!q)return;if(q.k===8){q.life=q.age+1;return}q.retire=240;q.life=Math.min(q.life,q.age+240)});
   }
  },

  /* Jardin d'épines (cinématique longue) : des ronces poussent en cercle autour de Ronce, la mousse s'étend, des épines
     pourpres tournent autour de lui en montant (comme les 9 cônes d'origine, 1400 ms) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();
   const r1=c.ronces({x:P.x,z:P.z},c.n2(5,8),2.6,{penche:-.25,haut:1.8,vite:380,life:1500,retire:250,etal:500});
   c.mousse({x:P.x,z:P.z},2.8,{life:1600,vite:700});
   c.orbite(()=>J.wp(u,1.2),c.n2(5,9),1400,{forme:'epine',r0:3.2,in:.7,rise:1.6,tours:3,taille:1.4});
   c.emettre(1400,()=>{if(Math.random()<(c.low()?.15:.3))c.feuilles({x:P.x+rs()*3,y:.2,z:P.z+rs()*3},1,{sp:.6,up:2.5,taille:.8,life:900})});
   await J.wait(1400);
  },

  /* Jardin d'épines (cinématique longue, final) : un roncier jaillit sous chaque adversaire, épines et terre volent */
  fin:async(u,t,ap,c)=>{
   const J=c.jeu,fs=J.foes(u).filter(x=>!x.dead);
   fs.forEach(x=>{const S=c.sol(x);
    c.ronces(S,c.n2(4,7),1.2,{penche:.3,haut:2.6,vite:160,life:1000,retire:260,etal:120});
    c.add({k:15,pal:'ronce',x:S.x,y:.04,z:S.z,w:5,h:5,pousse:200,life:1100,fin:.02,fout:.4,a:1});
    c.eclats({x:S.x,y:.8,z:S.z},c.n2(3,5),{epines:true,sp:3,up:4,taille:1.1});
    c.poussiere({x:S.x,y:.3,z:S.z},c.n2(1,2),{taille:1.1,life:800})});
   await J.wait(800);
  }
 });
})();

/* ===== nature_mycelia.js ===== */
/* Mycélia (dragon champignon, mauve, crème, rouge rosé, yeux vert acide) : version « détail » (15/12) avec les couches en
   volume du moteur (champignons 3D qui poussent, bulbes, fleur 3D qui s'ouvre, nuages doux, mycélium au sol, halos, grains).
   Minutages recopiés des animations d'origine (affichage seulement, inchangés depuis la v129) :
     - Spore (basic)               : A.proj (faceTo, pose 150, pose 90, vol 340, dégâts à l'arrivée)
     - Nuage de spores (special)   : cinematiques.js brumeVenimeuse (faceTo, pose 220, tw 880 lin, dégâts à p>.4)
     - Floraison toxique (ult)     : cinematiques.js nuageDeSporesToxiques (faceTo, pose 320, tw 520 easeOut,
                                     tw 680 (lissé) dégâts à p>.42, tw 280 easeIn)
     - Floraison toxique (cinéma)  : SIG.mycelia charge (7 champignons toutes les 120 ms + 700) / fin (wait 900)
   Placement : les grands éléments vont DERRIÈRE la cible ou sur ses côtés (c.derriere / c.cote), jamais côté caméra ;
   décalques au sol ≤ 2,2 ; rien de haut au-dessus des têtes (les étiquettes du rang arrière sont juste au-dessus). */
(()=>{
 if(!window.NatureMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 const lisse=e=>e*e*(3-2*e);
 const range=(c,l,ms)=>c.ranger(l.filter(Boolean),ms);
 const CH=new WeakMap();
 // étiquettes visibles (cadres écran) et test d'un point du monde (même méthode que Gaïa)
 function cadres(){try{return[...document.querySelectorAll('.lb')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect())}catch(e){return[]}}
 function surEtiquette(J,L,x,y,z,mg){if(!L.length||!window.THREE)return false;
  const cam=J.T3().camera,V=new THREE.Vector3(x,y,z).project(cam);if(V.z>1)return false;
  const sx=(V.x+1)/2*innerWidth,sy=(1-V.y)/2*innerHeight;mg=mg||12;
  return L.some(r=>sx>r.left-mg&&sx<r.right+mg&&sy>r.top-mg&&sy<r.bottom+mg)}

 let _Lc=[],_Lt=0;const cadresC=()=>{const nw=performance.now();if(nw-_Lt>120){_Lt=nw;_Lc=cadres()}return _Lc};
 NatureMoteur.dragon('mycelia',{
  pal:'champignon',
  teintes:{
   myAmanite:['#3a0806','#d0302a','#f4e6d2','#fff8ee'],     // chapeau rouge, pied crème, pois crème
   mySporeOr:['#3a1e02','#e8a830','#fff0a0','#fffbe0'],      // spores dorées (traînée de l'icône)
   myNuage:['#3c1236','#b0609c','#efc0dc','#ffe6f4'],        // nuage de spores rose-violet
   myFleur:['#6a2a94','#d58cff','#fbe8ff','#b8ff6a'],        // grande fleur violette, cœur vert acide
   myGaz:['#0a2406','#3a7a22','#8ccc5a','#d8f4b0'],          // gaz toxique vert
   myToxine:['#1a0a24','#6a2c8c','#c27ae8','#a8ff5a'],       // spore toxique (violette, lueur verte)
   myViolet:['#1c0b30','#7a3aae','#e2cdf2','#fbf0ff'],       // champignon lilas à pois clairs (icône du Nuage)
   myLilas:['#3e1a4e','#a45cbc','#f0d8ee','#fff4fc'],       // champignon lilas plus clair (se lit sur le sable)
   myNuage2:['#4a1048','#c050a8','#f4b0e0','#ffe0f4'],      // nuage de spores rose-violet saturé (Nuage de spores)
   myMyc:['#2a1430','#6e4274','#f0d8ee','#ffc8f0'],          // mycélium rose pâle (filaments)
   myMycTox:['#160a22','#4a2a62','#d2b0f0','#a8ff5a'],       // mycélium toxique (front vert)
   myCoeur:['#0c2a06','#4cb82a','#c8ff8a','#eaffc0'],        // cœur lumineux de la fleur
   myTige:['#0c1a0e','#2c4a2a','#6e9a52','#a8ff5a'],         // tige et feuilles vert sombre
   myBouton:['#2e1044','#8a3cc0','#e0b4fa','#b8ff6a'],       // bouton de fleur
   myFlaque:['#0c1a08','#2e5a1c','#9ad860','#d8ff9a'],       // flaque toxique qui bouillonne
   myOr:['#3a2004','#c88a20','#ffe08a','#fff6c8'],           // lueur dorée (halo, grains)
   // correction 2 : fleur plus claire (lisible derrière le dos des cibles), cœur jaune-vert lumineux, vrilles vert sombre à rehaut
   myFleurC:['#4a1e9a','#7a44ec','#f0e4ff','#e0ff70'],   // correction 3 : violet saturé (la forêt le virait au saumon)
   myInterC:['#3a1480','#6a36d8','#e4d4ff','#e0ff70'],
   myCoeurC:['#3a6a0a','#d4f450','#f6ffb0','#ffffe0'],
   myTigeC:['#2f5a1c','#5a9a32','#b4e47e','#d8ff9a'],
   myEpineC:['#2a1238','#b070d0','#f0d0ff','#e0ff70']
  },

  /* Spore : une grosse amanite rouge à pois pousse à côté de Mycélia (pied à anneau, lamelles qui s'allument), avec deux
     petites et un tapis de mycélium ; elle crache un sac de spores doré qui file en cloche dans une spirale de poussière d'or ;
     à l'arrivée le sac éclate : grains d'or, bouffée rose-dorée derrière la cible, trois petites amanites poussent derrière elle */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;let fait=false;const viv=[];let sac=null;
   try{
    await J.faceTo(u,J.upos(t));
    const S=c.sol(u),T=J.upos(t),dx=T.x-S.x,dz=T.z-S.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l;
    const A=c.derriere({x:S.x+ux*2.05,z:S.z+uz*2.05},.3);
    viv.push(c.decal({x:A.x,z:A.z},1.05,{pal:'myMyc',vite:260,life:1e7,lueur:.3}));
    const am=c.champi3d(A,1.05,{pal:'myAmanite',vite:170,ouvre:160,reel:1,life:1e7,chapeau:.6,pied:.95,penche:[ux*.12,uz*.12],glow:.25,rebond:.3});
    viv.push(am);
    const B1=c.cote(A,-1,.5),B2=c.derriere(A,.45,.45);
    viv.push(c.champi3d(B1,.42,{pal:'myAmanite',vite:150,reel:1,life:1e7,age:-40}),c.champi3d(B2,.34,{pal:'myAmanite',vite:150,reel:1,life:1e7,age:-70}));
    await J.pose(u,{b:-.3},150);
    J.jaw(u,1);J.pose(u,{b:.25},90);
    if(am){am.glow=.55;am.sy*=.88}
    const M=J.mouthP(u),H0={x:A.x,y:1.35,z:A.z};
    viv.push(c.halo(H0,1.8,{pal:'myOr',a:.75,life:420,vrai:1}));
    c.grains(H0,c.nq(4,8),{pal:'mySporeOr',sp:1.2,up:1.4,grav:.5,vie:600,trainee:1});
    sac=c.bulbe3d(M,.62,{pal:'mySporeOr',glow:.9,vite:90,reel:1,life:1e7,ombre:0,gonfle:.35,freq:9,cotes:.7});
    const hl=c.halo(M,2.3,{pal:'myOr',a:.8,life:1e7});
    const W=J.wp(t,1.2);let lt=0,k=0;
    await J.tw(340,p=>{
     const x=M.x+(W.x-M.x)*p,y=M.y+(W.y-M.y)*p+Math.sin(p*Math.PI)*1.2,z=M.z+(W.z-M.z)*p;
     if(sac){sac.x=x;sac.y=y-.25;sac.z=z;sac.rx=p*7;sac.ry=p*3;sac.rz=p*5}
     if(hl){hl.x=x;hl.y=y;hl.z=z}
     if(am&&p<.5)am.sy=1.05*(.88+.12*p*2);
     const nw=performance.now();
     if(nw-lt>(c.qual()?28:55)){lt=nw;k++;
      const a=k*1.7,ox=Math.cos(a)*.5,oy=Math.sin(a)*.4;
      c.bouffee({x:x+ox,y:y+oy,z:z+Math.sin(a)*.3},{pal:'mySporeOr',taille:R(.42,.62),gonfle:1.4,life:R(420,560),a:.8,vy:.25});
      c.grains({x:x+ox*.6,y:y+oy*.6,z},c.nq(2,4),{pal:'mySporeOr',sp:.8,up:.6,grav:.4,vie:R(400,800),trainee:1,etale:.2})}
    },J.lin);
    if(hl)hl.life=hl.age+1;
    J.jaw(u,0);J.shake(180);fait=true;ap();
    if(sac){sac.x=W.x;sac.y=W.y-.25;sac.z=W.z;c.eclater(sac,{pal:'mySporeOr',n:c.nq(8,16),sp:3.2,up:2.4,grav:3,vie:650,ms:120});sac=null}
    const Bk=c.derriere(t,.55),Sx=c.sol(t);
    c.teinteCible(t,'myOr',{life:240,a:.6});
    c.nuage({x:Bk.x,y:.5,z:Bk.z},.85,{pal:'myNuage',n:c.nq(3,6),haut:.7,taille:.85,life:750,a:.85,monte:.5,gonfle:.8});
    c.nuage({x:Bk.x,y:.9,z:Bk.z},.6,{pal:'mySporeOr',n:c.nq(2,3),haut:.5,taille:.6,life:600,a:.8,monte:.7,gonfle:.9});
    c.grains({x:W.x,y:W.y,z:W.z},c.nq(6,12),{pal:'myNuage',spore:1,sp:2.2,up:1.2,grav:1.2,vie:800,sway:.6});
    c.decal(Sx,1.25,{pal:'myMyc',vite:200,life:950,lueur:.5});
    c.colonie(Sx,c.nq(2,4),1.1,{pal:'myAmanite',sc:.62,vite:130,etal:90,arc:3,life:950,retire:260,min:.8});
   }finally{if(!fait)ap();J.jaw(u,0);if(sac)c.ranger([sac],60);range(c,viv,240)}
  },

  /* Nuage de spores : une colonie de champignons lilas à pois sort de terre derrière et autour de chaque adversaire sur un tapis
     de mycélium qui s'étend en filaments ; les chapeaux soufflent des bouffées roses ; au coup, tous les chapeaux se tassent
     d'un coup et lâchent un épais nuage rose-mauve qui roule derrière et autour de la cible, des spores fines tourbillonnent,
     la cible se teinte un instant ; puis le nuage monte et se dissipe, les champignons se dissolvent */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,fs=J.foes(u).filter(x=>!x.dead);
   const restore=c.mood('#4b1d6b',.62,.55);
   const viv=[],cols=[];let fait=false;
   try{
    await J.faceTo(u,J.center(u));J.pose(u,{b:.22,r:-.9,l:-.9},220);J.jaw(u,1);
    J.shake(380);
    const nb=fs.length>3?c.nq(3,4):c.nq(3,5);
    fs.forEach((x,i)=>{const S=c.sol(x);
     viv.push(c.decal(S,1.75,{pal:'myMyc',vite:420,life:1e7,lueur:.45,couche:i%3}));
     const co=c.colonie(S,nb,1.4,{pal:'myLilas',sc:1.05,vite:240,etal:220,arc:3.1,life:1e7,glow:.35,rebond:.28,min:.95});
     co.forEach(m=>{m._s0=m.sx});cols.push(co);viv.push(...co)});
    let lt=0;const pf=c.qual()?70:120;
    await J.tw(880,p=>{
     const nw=performance.now();
     // les chapeaux « respirent » puis se tassent au coup (p .4 → .5) et rebondissent
     const sq=p<.4?.04*Math.sin(p*40):p<.5?Math.sin((p-.4)/.1*Math.PI)*.28:0;
     cols.forEach(co=>co.forEach(m=>{if(!m)return;m.sy=m._s0*(1-sq);m.sx=m.sz=m._s0*(1+sq*.45)}));
     if(p<.62&&nw-lt>pf){lt=nw;
      cols.forEach(co=>{const m=co[Math.floor(Math.random()*co.length)];if(!m||m.age<0)return;
       const h=(m.x1||1)*m.sy*1.1+.2;
       c.bouffee({x:m.x,y:h,z:m.z},{pal:'myNuage2',taille:R(.6,.9),vy:R(.5,.9),vx:rs()*.5,vz:rs()*.3,gonfle:1.5,life:R(600,800),a:.9});
       if(c.qual())c.grains({x:m.x,y:h,z:m.z},2,{pal:'myToxine',spore:1,sp:.5,up:.8,grav:-.2,drag:1,vie:700,sway:.8})})}
     if(p>.4&&!fait){fait=true;ap();
      const T1=performance.now(),Le=cadres();
      fs.forEach(x=>{const Bk=c.derriere(x,1.3),W=J.wp(x,1),S0=c.sol(x),D1=c.derriere(S0,1),ux=D1.x-S0.x,uz=D1.z-S0.z;
       // (essai : un recul de 0,6 m faisait passer le nuage sur les étiquettes du rang arrière : abandonné)
       // correction 3 : dès +200 ms les bouffées s'écartent sur les CÔTÉS de la cible (0,8 m en 300 ms, chacune du côté où elle
       // est) et reculent un peu (0,25) ; sous 1,0 m elles passent à 0,25 d'opacité au plus, au-dessus à 0,3
       const dr=.25,ex=-uz,ez=ux,el=Math.hypot(ex,ez)||1,lx=ex/el,lz=ez/el;
       // épais nuage de spores qui roule derrière et sur les côtés (cœur dense, bords fondus), sous 1,5 m ; correction 2 : dès
       // +250 ms (temps réel) ses bouffées passent à 0,3 d'opacité : le corps de la cible redevient lisible
       const glisse=l=>l.forEach(q=>{const f0=q.f;q.f=(q2,ph,s)=>{f0(q2,ph,s);const e=performance.now()-T1;if(e<200)return;
        if(q2._sg===undefined){const v=(q2.x-S0.x)*lx+(q2.z-S0.z)*lz;q2._sg=v<0?-1:1}
        const k=Math.min(1,(e-200)/300),kk=k*(2-k);q2.x+=ux*kk*dr+lx*q2._sg*kk*.8;q2.z+=uz*kk*dr+lz*q2._sg*kk*.8;
        q2.a=Math.min(q2.a,q2.y<1?.25:.3);
        // garde : une bouffée qui passe sur une étiquette (la caméra bouge, le ralenti l'allonge) s'efface presque
        if(surEtiquette(J,cadresC(),q2.x,q2.y+(q2.h||0)*.35,q2.z,16))q2.a=Math.min(q2.a,.1)}});
       glisse(c.nuage({x:Bk.x,y:.55,z:Bk.z},1.3,{pal:'myNuage2',n:c.nq(9,18),haut:1.0,taille:1.45,life:900,roule:1.7,monte:.2,gonfle:.7,a:.95,bas:1.5}));
       glisse(c.nuage({x:Bk.x,y:.8,z:Bk.z},.7,{pal:'myNuage',n:c.nq(3,6),haut:.6,taille:1.1,life:820,roule:2.2,monte:.3,gonfle:.6,a:1,bas:1.5}));
       [-1,1].forEach(sg=>{const Cs=c.derriere(c.cote(x,sg,1.2),.7);glisse(c.nuage({x:Cs.x,y:.35,z:Cs.z},.6,{pal:'myNuage2',n:c.nq(2,4),haut:.5,taille:1,life:700,roule:1.4,monte:.3,a:.75,bas:1.2}))});
       c.grains({x:W.x,y:W.y,z:W.z},c.nq(6,14),{pal:'myToxine',spore:1,sp:2.4,up:1.2,grav:.4,drag:1.3,vie:850,sway:1.2});
       c.grains({x:W.x,y:W.y,z:W.z},c.nq(3,8),{pal:'myNuage',sp:2,up:1.4,grav:.8,vie:600,trainee:1});
       c.teinteCible(x,'myNuage',{life:260,a:.55});
       J.hopU(x,.6,360)})}
    },J.lin);
   }finally{if(!fait)ap();J.jaw(u,0);restore();range(c,viv,220)}
  },

  /* Floraison toxique (correction 1) : sous chaque adversaire s'étend un mycélium toxique aux filaments verts ; DERRIÈRE lui
     sort de terre une grande fleur violette en volume sur sa tige (deux rangs de pétales ondulés à liseré clair, étamines
     lumineuses, cœur vert qui pulse), en bouton qui gonfle puis s'entrouvre en soufflant un gaz vert ; des vrilles épineuses
     poussent sur ses côtés. Au coup la fleur s'ouvre d'un coup : une colonne de gaz vert monte de son cœur derrière la cible,
     gerbe de spores vertes, pétales arrachés qui tournoient, flaque toxique qui bouillonne, la cible verdit un instant ;
     puis la fleur se fane en se dissolvant. La taille de la fleur est réduite si son sommet tomberait sur une étiquette. */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big,fs=c.fs.filter(x=>!x.dead);
   const restore=c.mood('#5a1e8a',.5,.45);
   const viv=[],fl=[];let fait=false;
   try{
    await J.faceTo(u,J.center(u));
    J.jaw(u,1);J.pose(u,{b:-.35,r:-.7,l:-.7},320);
    const sc0=(big?1.1:1)*(fs.length>3?.94:1),L=cadres();
    fs.forEach((x,i)=>{const S=c.sol(x);
     viv.push(c.decal(S,1.95,{pal:'myMycTox',vite:460,life:1e7,lueur:1,couche:i%3}));
     viv.push(c.halo(S,2.2*sc0,{sol:1,pal:'myCoeur',a:.55,life:1e7,fin:.3}));
     // grande fleur sur sa tige, derrière la cible, tournée vers la caméra ; réduite si elle toucherait une étiquette
     // fleur haute sur sa tige (sa corolle dépasse derrière la tête de la cible) ; on la baisse puis on la réduit si elle toucherait une étiquette
     const lat=(i%2?-1:1)*.9;
     let sc=1.45*sc0*(innerWidth<900?1.2:1),P,Cy=1.48;
     for(let k=0;k<10;k++){P=c.derriere(x,.8,lat);
      const hit=[[0,1.02],[-.75,.7],[.75,.7],[0,.5]].some(([lx,ly])=>{const Q=c.cote(P,lx<0?-1:1,Math.abs(lx)*sc);return surEtiquette(J,L,lx?Q.x:P.x,Cy+sc*ly,lx?Q.z:P.z,16)});
      if(!hit)break;if(Cy>1.12)Cy-=.12;else sc*=.9}
     const F=c.fleur3d({x:P.x,y:Cy,z:P.z},sc,{n:c.nq(7,9),rangs:c.qual()?2:1,face:.85,angle0:.22,angle:1.38,large:1.15,long:1,tige:1,feuilles:c.nq(1,2),
      pal:'myFleurC',palInterieur:'myInterC',palCoeur:'myCoeurC',palTige:'myTigeC',vite:360,life:1e7,retire:240,etamines:c.nq(4,7),glow:.8,ondule:.2});
     F.ouvrir(0);F.x=x;F.C={x:P.x,y:Cy,z:P.z};F.sc=sc;fl.push(F);viv.push(F);
     {const hc=c.halo({x:P.x,y:Cy,z:P.z},1.6*sc,{pal:'myCoeurC',a:.6,life:1e7,fin:.3,gonfle:.15});if(hc){F.hc=hc;viv.push(hc)}}
     if(c.qual())[-1,1].forEach(s2=>{const Cs=c.derriere(c.cote(x,s2,1.25),.25);
      const v=c.tige3d(Cs,{long:R(1.05,1.3)*sc0,r0:.095,r1:.014,courbe:[0,R(-.1,.1)],dir:[s2*.35,1,0],ondule:.6,pal:'myTigeC',glow:.35,vite:420,life:1e7,retire:220,epines:5,palEpine:'myEpineC',longEpine:.22,feuilles:2,palFeuille:'myTigeC',longFeuille:.45,extra:{age:-R(60,160)}});
      viv.push(...v.tout)});
    });
    let lt=0;
    await J.tw(520,p=>{
     fl.forEach(F=>{F.ouvrir(.4*p+.03*Math.sin(p*16));const ps=.5+.5*Math.sin(performance.now()*.012);if(F.coeur)F.coeur.glow=.75+.25*ps;if(F.hc)F.hc.a=.45+.3*ps});
     const nw=performance.now();
     if(nw-lt>(c.qual()?90:160)){lt=nw;fl.forEach(F=>{const Q=c.derriere(F.x,R(.1,.9),R(-1.2,1.2));
      c.grains({x:Q.x,y:.15,z:Q.z},1,{pal:'myToxine',sp:.2,up:.9,grav:0,vie:650,spore:1,sway:.6})})}
    },J.easeOut);
    J.shake(360);
    lt=0;
    await J.tw(680,p0=>{const p=lisse(p0);
     const nw=performance.now();
     if(!fait)fl.forEach(F=>F.ouvrir(.4+Math.min(.42,p/.42*.42)));
     {const ps=.5+.5*Math.sin(nw*.016);fl.forEach(F=>{if(F.coeur)F.coeur.glow=.75+.25*ps;if(F.hc)F.hc.a=(fait?.75:.45)+.3*ps})}
     if(p<.42&&nw-lt>(c.qual()?65:130)){lt=nw;
      fl.forEach(F=>{const C=F.C,X=c.sol(F.x),a=Math.random()*6.283,ca=Math.cos(a),sa=Math.sin(a);
       // le bouton souffle un gaz vert qui monte derrière la cible
       c.bouffee({x:C.x+ca*.2*F.sc,y:C.y+.2*F.sc,z:C.z+sa*.15},{gaz:1,pal:'myGaz',taille:R(.4,.6)*F.sc,vx:ca*.3,vz:sa*.2,vy:R(.7,1.1),drag:1.2,gonfle:1.5,life:R(520,700),a:.8});
       if(sa>0)c.bouffee({x:X.x+ca*.9,y:.2,z:X.z+sa*.6},{gaz:1,pal:'myGaz',taille:R(.35,.5),vx:ca*R(.6,1),vz:sa*R(.4,.7),vy:R(.05,.2),drag:1.5,gonfle:1.3,life:R(420,560),a:.45});
       c.grains({x:C.x,y:C.y,z:C.z},c.nq(1,2),{pal:'myCoeur',sp:.7,up:1.6,grav:.3,vie:650,trainee:1})})}
     if(p>.42&&!fait){fait=true;ap();
      fl.forEach(F=>{F.ouvrir(1.1);const x=F.x,W=J.wp(x,1),S=c.sol(x),C=F.C,s=F.sc;
       c.halo({x:S.x,y:.1,z:S.z},3.2*sc0,{sol:1,pal:'myCoeur',a:.95,life:460,vrai:1,fin:.05,fout:.8});
       c.halo({x:C.x,y:C.y,z:C.z},2.6*s,{pal:'myCoeurC',a:.9,life:420,vrai:1,fin:.04,fout:.8});
       // colonne de gaz vert qui monte du cœur, derrière la cible
       {const L2=cadres(),hb=surEtiquette(J,L2,C.x,C.y+1.1*s,C.z,22)?.35:.7;
        c.nuage({x:C.x,y:C.y+.15,z:C.z},.55*s,{gaz:1,pal:'myGaz',n:c.nq(4,8),haut:hb*.7*s,taille:.85*s,life:700,roule:2.2,monte:hb*.6,gonfle:.8,a:.85,vrai:1,bas:C.y+hb*s})}
       c.grains({x:C.x,y:C.y,z:C.z},c.nq(8,18),{pal:'myCoeur',sp:2.4,up:1.6,grav:3.6,vie:560,trainee:1,vrai:1});
       c.grains({x:W.x,y:W.y,z:W.z},c.nq(4,10),{pal:'myToxine',spore:1,sp:2.2,up:1.2,grav:.6,vie:700,vrai:1,sway:1});
       c.envol3d({x:C.x,y:C.y,z:C.z},c.nq(2,4),{petale:1,pal:'myFleurC',taille:.55*s,sp:1.8,up:2.4,grav:3.4,vie:640,vrai:1,glow:.4});
       const Bk=c.derriere(x,.9);
       c.nuage({x:Bk.x,y:.3,z:Bk.z},1,{gaz:1,pal:'myGaz',n:c.nq(2,5),haut:.4,taille:.8,life:520,roule:1.8,monte:.2,gonfle:.6,a:.6,vrai:1,bas:.7});
       c.decal(S,1.35,{type:'flaque',pal:'myFlaque',vite:160,life:760,lueur:1,vrai:1,couche:3});
       c.teinteCible(x,'myCoeur',{life:280,a:.65});
       J.hopU(x,big?.85:.6,360)})}
    });
    {const Tf=performance.now();await J.tw(280,p=>{const e=Math.max(0,Math.min(1,(performance.now()-Tf)/200))*p;fl.forEach(F=>F.faner(lisse(e)))},J.easeIn)}
   }finally{if(!fait)ap();J.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();range(c,viv,260)}
  },

  /* Floraison toxique (cinématique longue) : un tapis de mycélium s'étend sous Mycélia, sept champignons lilas poussent un à un
     en cercle autour d'elle en soufflant des spores, puis des grains lumineux tournent et rentrent dans sa gueule (840 + 700 ms) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();const sh=[];
   sh.push(c.decal({x:P.x,z:P.z},2.2,{pal:'myMyc',vite:900,life:2600,lueur:.6}));
   // en arc DERRIÈRE Mycélia (côté opposé à la caméra) : rien ne monte devant les étiquettes de ses alliés
   for(let i=0;i<7;i++){const l=(i/6-.5)*3.4,Q=c.derriere(P,1.5-Math.abs(l)*.35,l),a=Math.atan2(Q.z-P.z,Q.x-P.x);
    const q=c.champi3d(Q,i%2?.95:.75,{pal:'myViolet',vite:220,life:12000,glow:.4,penche:[Math.cos(a)*.2,Math.sin(a)*.2]});
    if(q){q._mur=1;sh.push(q)}
    c.bouffee({x:Q.x,y:1,z:Q.z},{pal:'myNuage',taille:.45,vy:.6,life:600,a:.75});
    await J.wait(120)}
   CH.set(u,sh);J.jaw(u,1);
   const n=c.nq(8,16),g=[];
   let Lc=cadres(),tc=performance.now();
   for(let i=0;i<n;i++){const a0=i/n*6.283,r0=R(2.2,3),h0=R(.4,1.6);
    g.push(c.add({k:23,pal:'myToxine',w:.16,h:.16,life:700,fin:.1,fout:.1,a:1,ordre:18,
     f:(q,ph)=>{const M=J.mouthP(u),a=a0+ph*8,r=r0*(1-ph*.92);q.x=M.x+Math.cos(a)*r;q.z=M.z+Math.sin(a)*r;q.y=h0+(M.y-h0)*ph;q.w=q.h=.16+.12*Math.sin(ph*3.14);
      const nw=performance.now();if(nw-tc>120){tc=nw;Lc=cadres()}q.a=surEtiquette(J,Lc,q.x,q.y,q.z,10)?0:1}}))}
   c.halo(J.mouthP(u),1.2,{pal:'myToxine',a:.6,life:700,gonfle:.5});
   await J.wait(700);
  },

  /* Floraison toxique (cinématique longue, final) : les champignons éclatent en spores et se dissolvent, un nuage rose et vert
     roule derrière chaque adversaire, de petits champignons poussent sur ses côtés (900 ms comme l'origine) */
  fin:async(u,t,ap,c)=>{
   const J=c.jeu,fs=J.foes(u).filter(x=>!x.dead);
   const sh=CH.get(u)||[];CH.delete(u);
   sh.forEach(q=>{if(!q)return;if(q._mur){c.grains({x:q.x,y:1,z:q.z},c.nq(3,6),{pal:'myToxine',spore:1,sp:.8,up:.8,grav:.8,vie:600});
     c.bouffee({x:q.x,y:.9,z:q.z},{pal:'myNuage',taille:.5,vy:.5,life:600,a:.8})}
    c.ranger([q],200)});
   fs.forEach(x=>{const Bk=c.derriere(x,.7),S=c.sol(x);
    c.nuage({x:Bk.x,y:.4,z:Bk.z},1.1,{pal:'myNuage',n:c.nq(3,6),haut:.7,taille:.95,life:1000,a:.8,monte:.35});
    c.nuage({x:Bk.x,y:.8,z:Bk.z},.8,{gaz:1,pal:'myGaz',n:c.nq(2,4),haut:.5,taille:.8,life:900,a:.7,monte:.4});
    c.decal(S,1.4,{pal:'myMycTox',vite:300,life:900,lueur:.8});
    c.colonie(S,c.nq(2,4),1.15,{pal:'myViolet',sc:.7,vite:180,etal:160,arc:3,life:880,retire:240,min:.8,glow:.4})});
   await J.wait(900);
  }
 });
})();

/* ===== nature_sequoia.js ===== */
/* Séquoia (dragon ancien, écorce brune, mousse sur le dos, bois de cerf, yeux d'or) : vraie nature par NatureMoteur.
   Gardien : bois, écorce, racines, mousse. Ses soins et protections sont lents et doux (lueurs qui montent, bosquets
   qui poussent), seul le Coup de tronc frappe un adversaire.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Coup de tronc (basic)       : A.charge (runTo 480, pose 170, élan 110 easeIn, dégâts, retour 160)
     - Racines (special)           : cinematiques.js bastionDeProvocation (pose 190, tw 540 easeOut, effet à p>.38, pose 160)
     - Forêt éternelle (ult)       : cinematiques.js rempartDeCristal (pose 180, tw 580 easeOut, effet à p>.42, pose 160)
     - Forêt éternelle (cinéma)    : SIG.sequoia charge (crack + 3 grands arbres, attentes 350 + 350 + 600) /
                                     fin (rainFx 700 + 420 ms) */
(()=>{
 if(!window.NatureMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 function droite(J){const e=J.T3().camera.matrixWorld.elements,l=Math.hypot(e[0],e[2])||1;return[e[0]/l,e[2]/l]}
 const range=(v,ms)=>v.forEach(q=>{if(!q)return;q.retire=ms;q.life=Math.min(q.life,q.age+ms)});

 // arbre : tronc conique épais (pied évasé, contour sombre) + cime pleine (nuage de feuillage clair à contour sombre qui
 // cache le haut du tronc) + quelques feuilles posées dessus ; renvoie les formes
 function arbre(c,P,h,o={}){
  const v=[],lg=o.larg||h*.95,dl=o.age||0,vt=o.vite||170,cr=o.croit||150;
  v.push(c.tronc(P,{pal:'seqEcorce',haut:h,larg:lg,conique:.75,vite:vt,reel:1,life:o.life||1e7,age:dl,dir:o.dir}));
  // cime : grosses feuilles serrées en couronne au sommet (elles cachent le bout du tronc)
  const nf=o.n===undefined?c.n2(4,6):o.n;
  for(let i=0;i<nf;i++){const a=i/nf*6.283+R(-.3,.3),r=(i===0?0:R(.45,.8))*h*.3;
   v.push(c.add({k:3,pal:i%3===0?'seqFeuilleClaire':(i%3===1?'seqCime':'seqFeuille'),x:P.x+Math.cos(a)*r,y:h*(.98+Math.sin(a)*.12)+(i===0?h*.08:0),z:P.z+Math.sin(a)*r*.5,
    w:h*.42*R(.9,1.1),h:h*.56*R(.9,1.1),an:a+R(-.4,.4),rot:R(-.3,.3),flip:R(.6,1.2),croit:Math.max(cr,vt),reel:1,life:o.life||1e7,age:dl-R(0,40),fin:0,fout:0,a:1}))}
  // la cime pousse EN MÊME TEMPS que le tronc (même départ, même durée) : on ne voit jamais un tronc nu coupé droit
  return v;
 }
 // racine noueuse couchée qui sort du sol en se tordant (tige lisse effilée, presque à plat) : pas un arceau
 function racineTordue(c,P,a,o={}){
  return c.ronce(P,{lisse:1,pal:'seqRacine',haut:o.haut||2.6,larg:o.larg||1,courbe:(Math.random()<.5?-1:1)*R(.6,.95),dir:[Math.cos(a)*1.7,.55,Math.sin(a)*1.7],vite:o.vite||300,reel:o.reel,life:o.life||900,age:o.age||0,retire:o.retire});
 }

 NatureMoteur.dragon('sequoia',{
  pal:'seqEcorce',
  teintes:{
   seqEcorce:['#1c1108','#5a3d26','#9a7048','#d8b47a'],        // écorce de Séquoia (son corps)
   seqRacine:['#160d06','#6a4628','#a67a4c','#8cff7a'],        // racine, cœur vert lumineux (icône Racines)
   seqFaille:['#1a1008','#4a3420','#86a860','#9cff7c'],        // sol fendu à lueur verte
   seqMousse:['#1c2c0c','#6e8a34','#a8b56a','#e8f0a0'],        // mousse de son dos
   seqFeuille:['#0f2e12','#3f8a3a','#8cc860','#e6f6b0'],
   seqFeuilleClaire:['#163a10','#5fae3e','#b6e47c','#f2fcd0'],
   seqLueur:['#2a4a12','#9cf070','#e4ffc0','#ffffff'],         // lueur de soin verte et dorée
   seqBrise:['#2a4a26','#b8e0a8','#f4fff0','#ffffff'],         // souffle du coup
   seqCime:['#0c2208','#4f8a2a','#a8d060','#f0e890'],          // cime (vert jaune : se détache des arbres du décor forêt)
   seqDome:['#2a4a08','#9ad84a','#e6ff9a','#fff0a0'],          // dôme de la Protection : corps vert tendre, liseré doré
   seqDomeBord:['#4a3a06','#c8b040','#ffe27a','#fff4c0']       // second liseré doré (bord plus épais)
  },

  /* Coup de tronc : il charge en perdant des feuilles ; à l'élan un tronc d'arbre sort de son épaule et s'abat sur la
     cible ; au choc l'écorce vole en échardes, feuilles et poussière, des traits de vent balaient la cible ; puis une
     lueur verte monte doucement sur lui (RÉGÉN) */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;let fait=false,club=null;
   c.emettre(480,()=>{if(Math.random()<(c.low()?.15:.32)){const P=J.upos(u);c.feuilles({x:P.x+rs(),y:2.2,z:P.z+rs()},1,{pal:'seqFeuille',sp:.8,up:.4,taille:1,life:800})}});
   try{
    await J.runTo(u,J.near(u,t,3.4),480);
    const a=J.upos(u).clone(),b=J.near(u,t,2);
    // le tronc : une grosse bûche (bout arrondi à cernes) tenue devant lui (côté caméra), dressée vers l'arrière, qui
    // s'abat sur la cible pendant l'élan en laissant un arc de vent
    let k=0;
    const base=()=>{const W=J.wp(u,1.3),T=J.upos(t),dx=T.x-W.x,dz=T.z-W.z,l=Math.hypot(dx,dz)||1,B=c.versCam(W,1.6);return{x:B.x+dx/l*.6,y:W.y,z:B.z+dz/l*.6}};
    const vise=()=>{const W=J.wp(t,1.1),T=c.versCam(W,1.6);T.y=W.y;return T};
    club=c.add({k:14,pal:'seqEcorce',w:2.8,h:3.4,cw:1,cz:.35,life:1e7,fin:0,fout:0,a:1,monte:170,reel:1,ordre:12,
     f:(q)=>{const B=base(),T=vise();let dx=T.x-B.x,dy=T.y-B.y,dz=T.z-B.z;const L=Math.hypot(dx,dy,dz)||1;dx/=L;dy/=L;dz/=L;
      let vx=-dx*dy,vy=1-dy*dy,vz=-dz*dy;const vl=Math.hypot(vx,vy,vz)||1;vx/=vl;vy/=vl;vz/=vl;
      const an=(1-k)*2.1,ca=Math.cos(an),sa=Math.sin(an);   // levée en arrière (120°) puis abattue sur la cible
      q.x=B.x;q.y=B.y;q.z=B.z;q.dx=dx*ca+vx*sa;q.dy=dy*ca+vy*sa;q.dz=dz*ca+vz*sa;q.h=Math.min(4.2,Math.max(3,L*.95))}});
    await J.pose(u,{b:-.3},170);
    let lt=0;
    await J.tw(110,p=>{J.upos(u).lerpVectors(a,b,p);u.m.body.rotation.x=-.3+.9*p;k=p;
     const now=performance.now();if(club&&now-lt>(c.low()?40:20)){lt=now;const L=Math.hypot(club.dx,club.dy,club.dz)||1;
      c.add({opt:1,k:17,pal:'seqBrise',x:club.x+club.dx/L*club.h*.9,y:club.y+club.dy/L*club.h*.9,z:club.z+club.dz/L*club.h*.9,dx:club.dx,dy:club.dy-1,dz:club.dz,w:1.1,h:2.6,life:240,fin:.05,fout:.6,a:.9})}},J.easeIn);
    k=1;J.shake(280);fait=true;ap();
    const W=J.wp(t,1),F=c.versCam(W,.8);F.y=W.y;
    c.eclats(F,c.n2(5,9),{pal:'seqEcorce',sp:4.2,up:3.5,taille:1.5});
    c.feuilles(F,c.n2(5,9),{pal:'seqFeuilleClaire',sp:3.6,up:2.6,taille:1.3,life:1000});
    c.poussiere({x:F.x,y:.5,z:F.z},c.n2(2,3),{taille:1.4,sp:1.5,life:800});
    c.onde(c.versCam(c.sol(t),.3),.5,2.4,{life:520});
    // traits de vent qui balaient la cible dans le sens du coup
    const dx=W.x-a.x,dz=W.z-a.z,l=Math.hypot(dx,dz)||1;
    c.brise({x:W.x-dx/l*1.6,y:W.y+.6,z:W.z-dz/l*1.6},{x:W.x+dx/l*2.4,y:W.y-.4,z:W.z+dz/l*2.4},260,{larg:1.4,pal:'seqBrise',feuilles:.5,palFeuille:'seqFeuille',vit:14});
    await J.tw(160,p=>{J.upos(u).lerpVectors(b,a,p);if(club)club.a=1-p*p});
    const S=c.sol(u);c.pollen({x:S.x,y:.5,z:S.z},c.n2(2,4),{pal:'seqLueur',etale:1,vy:.6,vie:.9,taille:1});
   }finally{if(!fait)ap();if(club)club.life=Math.min(club.life,club.age+1)}
  },

  /* Racines (sur lui-même : soin, PROVOC, DÉF+) : le sol se fend d'une lueur verte, de grosses racines noueuses
     sortent en cercle autour de lui et s'enroulent sur son corps, la mousse s'étend ; au moment de l'effet la terre
     tremble, une onde part, une lueur verte monte lentement. Rien ne part vers l'adversaire, pas de pierre (≠ Rocaille) */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,up=J.upos(u).clone(),S={x:up.x,z:up.z};
   const vivs=[];let fait=false;
   try{
    await J.pose(u,{r:-.55,l:-.55,b:.2},190);
    vivs.push(c.fissure(S,2,{pal:'seqFaille',vite:200,life:1e7}));
    vivs.push(c.mousse(S,2.1,{pal:'seqMousse',life:1e7,vite:420,fleurs:.3}));
    vivs.push(...c.racines(S,c.n2(4,7),1.7,{pal:'seqRacine',long:3.2,haut:1.6,vite:300,life:1e7,etal:120}));
    vivs.push(...c.liane(S,{pal:'seqRacine',double:true,tours:1.5,haut:3.3,larg:3,avance:1.2,recul:.8,vite:460,life:1e7,fout:0}));
    vivs.push(...c.ronces(S,c.n2(3,5),1.9,{lisse:1,pal:'seqRacine',penche:.45,haut:2.2,larg:.8,vite:360,life:1e7,etal:160}));
    await J.tw(540,p=>{
     if(Math.random()<(c.low()?.15:.35)){const a=R(0,6.28);c.eclats({x:up.x+Math.cos(a)*1.6,y:.2,z:up.z+Math.sin(a)*1.6},1,{pal:'terre',sp:.8,up:2,taille:.8})}
     if(Math.random()<(c.low()?.2:.5)){const a=R(0,6.28),r=R(.8,1.9);c.pollen({x:up.x+Math.cos(a)*r,y:.3,z:up.z+Math.sin(a)*r},1,{pal:'seqLueur',etale:.2,vy:1.1,vie:.7,taille:1.3})}
     if(p>.38&&!fait){fait=true;ap();J.shake(220);
      c.onde(S,.6,3,{life:560});
      c.poussiere({x:up.x,y:.3,z:up.z},c.n2(2,4),{taille:1.2,sp:1.6,life:800,etale:1.4});
      c.pollen({x:up.x,y:.5,z:up.z},c.n2(5,9),{pal:'seqLueur',etale:1.8,vy:.7,vie:1.1,taille:1.5});
     }
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},160);
   }finally{
    if(!fait)ap();J.pose(u,{r:0,l:0,b:0},100);
    range(vivs,300);
   }
  },

  /* Forêt éternelle (soin + Protection à tous les alliés, PROVOC) : un bosquet de grands troncs feuillus pousse DERRIÈRE
     son camp, sur le côté opposé à l'adversaire (jamais devant ni au-dessus d'un allié : aucune étiquette cachée) ; sous
     chaque allié la mousse s'étend, un dôme doré (rayon 1,8, centré un peu en arrière) monte, des lueurs dorées tournent ;
     au moment de l'effet une onde douce et du pollen qui monte */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,big=c.big;let fait=false;const vivs=[],domes=[];
   let al=J.allies(u).filter(x=>x&&!x.dead);if(!al.length)al=[u];
   const restore=c.mood('#e8f0b0',.85,.8);
   try{
    // bosquet : derrière le rang arrière (recul 1 m) et au-delà de l'allié le plus à l'écart (2,6 m), côté opposé à l'adversaire
    {const [ax,az]=droite(J);let cx=0,cz=0;al.forEach(x=>{const p=J.upos(x);cx+=p.x;cz+=p.z});cx/=al.length;cz/=al.length;
     const fo=J.foes(u).filter(x=>!x.dead);let fx=cx,fz=cz;
     if(fo.length){fx=0;fz=0;fo.forEach(x=>{const p=J.upos(x);fx+=p.x;fz+=p.z});fx/=fo.length;fz/=fo.length}
     const sg=((cx-fx)*ax+(cz-fz)*az)<0?-1:1,cam=J.T3().camera.position,dl=Math.hypot(cam.x-cx,cam.z-cz)||1,vx=(cam.x-cx)/dl,vz=(cam.z-cz)/dl;
     let lat=0,prof=0;al.forEach(x=>{const p=J.upos(x);lat=Math.max(lat,((p.x-cx)*ax+(p.z-cz)*az)*sg);prof=Math.max(prof,-((p.x-cx)*vx+(p.z-cz)*vz))});
     const B=c.versCam({x:cx,y:0,z:cz},-(prof+1));
     // écartés de 1,3 m de plus (correction 3) : les troncs ne passent plus derrière les étiquettes du rang arrière
     [[3.9,3.6,0],[5.5,4.4,1],[6.9,3.3,2]].forEach(([d,h,i])=>{const Q={x:B.x+ax*sg*(lat+d),y:0,z:B.z+az*sg*(lat+d)+0},hh=h*(big?1.1:1)*R(.95,1.05);
      const Qi=i===1?c.versCam(Q,-.8):Q;
      vivs.push(c.mousse(Qi,1.5,{pal:'seqMousse',fleurs:.4,life:1e7,vite:360,reel:1}));
      vivs.push(...arbre(c,Qi,hh,{n:c.n2(4,6),vite:170,croit:140,age:-i*40}));
      c.poussiere({x:Qi.x,y:.3,z:Qi.z},1,{taille:1.3,life:700})})}
    al.forEach((x,j)=>{const S=c.sol(x),Sb=c.versCam(S,-.3);
     vivs.push(c.mousse(Sb,1.3,{pal:'seqMousse',fleurs:.5,life:1e7,vite:360,reel:1}));
     // bulle : lueurs dorées qui tournent autour de l'allié (petit rayon, à mi-corps)
     vivs.push(...c.orbite(()=>J.wp(x,.5),c.n2(3,5),1400,{forme:'pollen',pal:'pollen',r0:1.35,in:0,rise:.8,tours:.7,taille:1.6,bouffee:false}));
     vivs.push(c.add({k:16,gr:1,pal:'pollen',x:Sb.x,y:.05,z:Sb.z,dy:0,w:3.4,h:3.4,life:1e7,fin:0,fout:0,a:.0,f:(q)=>{q.a=Math.min(.7,q.age/400)}}));
    });
    // le dôme doré de la Protection monte lentement sur chaque allié (temps réel : il est déjà là au moment du soin) ;
    // rayon 1,8 (2 pour Séquoia), centre 0,25 m en arrière : son bord doré ne passe pas sur les étiquettes
    al.forEach(x=>{const P=c.versCam(c.sol(x),-.25),r=x===u?2:1.8;
     const d=c.dome(P,r,{pal:'seqDome',vite:700,reel:1,life:1e7,a:1.7});if(d)domes.push(d);
     const d2=c.dome(P,r*1.05,{pal:'seqDomeBord',vite:700,reel:1,life:1e7,a:.6});if(d2)domes.push(d2)});
    await J.pose(u,{r:-.4,l:-.4,b:-.18},180);
    await J.tw(580,p=>{
     if(p>.42&&!fait){fait=true;ap();
      al.forEach(x=>{const S=c.sol(x);
       c.onde(c.versCam(S,-.3),.4,1.7,{doux:true,pal:'seqDome',life:820});
       c.pollen({x:S.x,y:.4,z:S.z},c.n2(3,6),{pal:'seqLueur',etale:1.1,vy:.7,vie:1.1,taille:1.15});
       c.feuilles({x:S.x,y:1.5,z:S.z},c.n2(1,2),{pal:'seqFeuilleClaire',sp:.6,up:.2,taille:1,life:1100})});
     }
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},160);
   }finally{
    if(!fait)ap();J.pose(u,{r:0,l:0,b:0},100);restore();
    range(vivs,340);
    // le dôme s'efface doucement pendant la fin du tour
    domes.forEach(d=>{d.retire=650;d.life=Math.min(d.life,d.age+700)});
   }
  },

  /* Forêt éternelle (cinématique longue) : le sol se fend sous lui, trois grands arbres sortent l'un après l'autre
     derrière son camp (comme les trois arbres d'origine), des feuilles tombent */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();J.shake(900);
   c.fissure({x:P.x,z:P.z},2.8,{pal:'seqFaille',vite:500,life:1800});
   c.mousse({x:P.x,z:P.z},2.6,{pal:'seqMousse',life:1800,vite:800});
   for(let i=0,n=c.n2(3,6);i<n;i++){const a=i/n*6.283+R(-.3,.3);racineTordue(c,{x:P.x+Math.cos(a)*1.2,z:P.z+Math.sin(a)*1.2},a,{haut:R(2.4,3.2),larg:1.1,vite:400,life:1700,retire:300,age:-i*60})}
   const al=J.allies(u).filter(x=>!x.dead),Z=c.zone(al.length?al:[u]),[ax,az]=droite(J);
   const B=c.versCam({x:Z.cx,y:0,z:Z.cz},-(Z.rz+2.4));
   const pos=[[0,6],[1,4.8],[-1,4.6]];
   for(let i=0;i<3;i++){const [d,h]=pos[i],Q={x:B.x+ax*d*3.2,y:0,z:B.z+az*d*3.2};
    arbre(c,Q,h,{n:c.n2(5,8),larg:h*.8,vite:420,croit:260,life:2900-i*350});
    c.poussiere({x:Q.x,y:.3,z:Q.z},c.n2(1,2),{taille:1.5,life:800});
    c.feuilles({x:Q.x,y:h,z:Q.z},c.n2(2,4),{pal:'seqFeuille',sp:1.2,up:.4,taille:1.1,life:1300,etale:2});
    await J.wait(i<2?350:600);
   }
  },

  /* Forêt éternelle (cinématique longue, final) : pluie de feuilles sur son camp (700 ms de départs + 420) */
  fin:async(u,t,ap,c)=>{
   const J=c.jeu,al=J.allies(u).filter(x=>!x.dead),Z=c.zone(al.length?al:[u]);
   if(Z){let lt=0;c.emettre(700,()=>{const now=performance.now();if(now-lt<(c.low()?95:48))return;lt=now;
    c.add({opt:1,k:3,pal:Math.random()<.5?'seqFeuille':(Math.random()<.5?'seqFeuilleClaire':'automne'),x:Z.cx+rs()*Z.rx*2,y:R(5,7),z:Z.cz+rs()*Z.rz*2,vy:-4.5,vx:rs()*.6,vz:rs()*.4,sway:1.6,
     w:.6,h:.8,an:R(0,6),rot:R(-5,5),flip:R(3,6),life:R(1100,1400),fin:.05,fout:.25,a:1,sol:1})})}
   await J.wait(1120);
  }
 });
})();

/* ===== nature_gaia.js ===== */
/* Gaïa (dragon-monde, vert profond, crème et or, ailes de plumes, étoiles) : version « détail » (15/12) avec les couches en volume
   du moteur (racines-troncs d'écorce qui crèvent le sol, rochers à veines d'or qui se soulèvent, feuilles en volume, jeunes
   pousses à feuilles, nuages de terre et volutes de souffle, fissures où luit l'or, halos, grains de lumière).
   Minutages recopiés des animations d'origine (affichage seulement, inchangés depuis la v129) :
     - Souffle de vie (basic)      : A.breath n:12 (faceTo, pose 160, pose 100, 12 bouffées toutes les 32 ms,
                                     dégâts à la 8e, fin de bouche après la 12e)
     - Éveil de la forêt (special) : cinematiques.js arbreMondeVie (pose 200, tw 640 easeOut, effet à p>.4, pose 180)
     - Colère de Gaïa (ult)        : cinematiques.js pluieDeCristauxEmeraude (faceTo, envol 340 easeOut, chute 680 easeIn,
                                     dégâts, retour 480 easeOut)
     - Colère de Gaïa (cinéma)     : SIG.gaia charge (1400) / fin (attente 800)
   Placement : les grands éléments vont DERRIÈRE la cible ou sur ses côtés (c.derriere / c.cote), jamais côté caméra ;
   décalques et halos au sol ≤ 2,2 de rayon ; la hauteur des racines est réduite si leur pointe tomberait sur une étiquette.
   Note moteur : feuille3d / rocher3d / champi3d / tige3d ne recopient que leurs options connues ; la physique (vx, vy, vz,
   grav, spin, sol), vrai, opt et f passent donc par o.extra (envol3d du moteur perd ces options : non utilisé ici). */
(()=>{
 if(!window.NatureMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 const lisse=e=>e*e*(3-2*e);
 const now=()=>performance.now();
 const range=(c,l,ms)=>c.ranger(l.filter(Boolean),ms);
 const CH=new WeakMap();
 const cineL=()=>{try{const b=document.querySelector('[data-act="cine"]');return !!b&&/longues/.test(b.textContent||'')}catch(e){return false}};
 // étiquettes visibles (cadres écran) et test d'un point du monde : sert à raccourcir une racine dont la pointe tomberait dessus
 function cadres(){try{return[...document.querySelectorAll('.lb')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect())}catch(e){return[]}}
 function surEtiquette(J,L,x,y,z,mg){if(!L.length||!window.THREE)return false;
  const cam=J.T3().camera,V=new THREE.Vector3(x,y,z).project(cam);if(V.z>1)return false;
  const sx=(V.x+1)/2*innerWidth,sy=(1-V.y)/2*innerHeight;mg=mg||12;
  return L.some(r=>sx>r.left-mg&&sx<r.right+mg&&sy>r.top-mg&&sy<r.bottom+mg)}
 // feuille ou pétale en volume qui vole (physique et temps réel par extra)
 function feuilleVol(c,P,o){
  const a=o.a===undefined?R(0,6.283):o.a,sp=o.sp===undefined?2:o.sp,e=R(.5,1);
  return c.feuille3d({x:P.x,y:P.y,z:P.z},{long:o.long||.5,larg:(o.long||.5)*R(.5,.65),pal:o.pal,glow:o.glow||0,petale:o.petale,life:(o.vie||800)*R(.8,1.2),retire:o.retire||160,
   courbe:R(.2,.5),pli:R(.15,.35),extra:{vrai:o.vrai,opt:o.opt===undefined?1:o.opt,age:o.age||0,vx:Math.cos(a)*sp*e+(o.vx||0),vy:(o.up===undefined?2:o.up)*R(.6,1.15),vz:Math.sin(a)*sp*e+(o.vz||0),
    grav:o.grav===undefined?3:o.grav,drag:o.drag===undefined?1.4:o.drag,rx:R(0,6.3),ry:R(0,6.3),rz:R(0,6.3),spin:[R(-8,8),R(-6,6),R(-8,8)],sol:.06,
    f:(p)=>{p.vx+=Math.sin(p.age*.006+p.sd*20)*.03;p.vz+=Math.cos(p.age*.005+p.sd*11)*.03}}})}
 // correction 4 : un volume qui vole est effacé tant qu'il passe sur une étiquette (cadres relus toutes les 120 ms)
 let _Lc=[],_Lt=0;const cadresC=()=>{const nw=performance.now();if(nw-_Lt>120){_Lt=nw;_Lc=cadres()}return _Lc};
 const gardeV=(J,q)=>{if(!q)return q;const f0=q.f;q.f=(p,ph,s)=>{if(f0)f0(p,ph,s);if(surEtiquette(J,cadresC(),p.x,p.y+.1,p.z,16)){p.dis=1;p.a=0;p._cache=1}else if(p._cache){p.dis=0;p.a=1;p._cache=0}};return q};
 // éclat de roche en volume projeté (vrai : vole pendant le ralenti du coup)
 function caillou(c,P,o){
  const a=o.a===undefined?R(0,6.283):o.a,sp=o.sp||2.5,e=R(.55,1),sc=o.sc||R(.1,.18);
  return c.rocher3d({x:P.x,y:P.y,z:P.z},sc,{pal:o.pal||'gaiaRoche',veines:o.veines,life:(o.vie||700)*R(.85,1.15),retire:120,ombre:0,
   extra:{vrai:1,opt:o.opt===undefined?1:o.opt,age:o.age||0,vx:Math.cos(a)*sp*e+(o.vx||0),vy:(o.up||4)*R(.7,1.15),vz:Math.sin(a)*sp*e+(o.vz||0),grav:o.grav||13,spin:[R(-9,9),R(-9,9),R(-9,9)],sol:.08}})}
 // racine-tronc d'écorce qui crève le sol : tube épais et tordu, radicelles, pointe dorée qui luit, une ou deux feuilles ;
 // o.lean (vecteur sol [x,z] vers l'extérieur), o.h, o.r0, o.vite, o.age (ms réelles de retard), o.feuilles
 function racineTronc(c,B,o){
  const lx=o.lean?o.lean[0]:0,lz=o.lean?o.lean[1]:0,h=o.h||2.2,r0=o.r0||.2;
  const v=c.tige3d({x:B.x,y:-.12,z:B.z},{mode:0,ecorce:1,long:h,r0,r1:r0*.12,dir:[lx,1,lz],courbe:[R(-.3,.3),R(-.3,.3)],ondule:R(1,1.4),pal:o.pal||'gaiaRacine',
   vite:o.vite||360,life:1e7,retire:300,glow:o.glow===undefined?.85:o.glow,epines:o.epines===undefined?c.nq(1,2):o.epines,palEpine:o.pal||'gaiaRacine',longEpine:Math.min(.55,h*.17),
   feuilles:o.feuilles===undefined?c.nq(0,2):o.feuilles,palFeuille:'gaiaFeuilleClaire',longFeuille:.42,fond:'rentre',ombre:.7,
   extra:{vrai:1,age:o.age||0,top:h*.9}});
  // racine secondaire qui part du tronc vers l'extérieur (pointue : dégradé écorce -> or)
  if(v.tube&&o.branche){const tb=v.tube,tt=R(.28,.42),Q=c.tubePt(tb,tt),bl=Math.hypot(lx,lz)||1,sg=Math.random()<.5?-1:1;
   const bx=lx/bl*.8+(-lz/bl)*sg*.6,bz=lz/bl*.8+(lx/bl)*sg*.6;
   const b=c.tige3d({x:Q.x,y:Q.y,z:Q.z},{mode:0,ecorce:1,long:h*R(.32,.4),r0:r0*.5,r1:0,dir:[bx,.9,bz],courbe:[R(-.3,.3),R(-.3,.3)],ondule:.6,pal:o.pal||'gaiaRacine',vite:(o.vite||360)*.7,
    life:1e7,retire:300,glow:o.glow>1?o.glow:.9,ombre:0,fond:'rentre',feuilles:c.nq(0,1),palFeuille:'gaiaFeuilleClaire',longFeuille:.36,extra:{vrai:1,age:(o.age||0)-(o.vite||360)*tt,top:h*.45,opt:1}});
   if(b.tube)b.tube._br=1;v.tout.push(...b.tout)}
  if(v.tube&&o.seve){const s=c.liane3d({x:B.x,y:0,z:B.z},{haut:h*.85,rayon:r0*1.05,tours:R(1.4,1.8),r0:.055,r1:0,dir:[lx,1,lz],pal:'gaiaSeve',glow:1,vite:(o.vite||360)*1.25,
   life:1e7,retire:300,ombre:0,fond:'rentre',extra:{vrai:1,age:(o.age||0)-60,top:h*.8,opt:1}});if(s.tube)s.tube._br=1;v.tout.push(...s.tout)}
  return v;
 }
 // jeune pousse en volume : tige verte courbée, feuilles le long, et au bout un bourgeon doré (ordinateur : petite fleur)
 function pousse3d(c,B,o){
  const h=o.h||1.2,res=[];
  const v=c.tige3d({x:B.x,y:0,z:B.z},{mode:0,long:h,r0:o.r0||.07,r1:0,dir:o.dir||[rs()*.25,1,rs()*.25],courbe:[R(-.35,.35),R(-.2,.2)],ondule:.25,pal:'gaiaPousse',
   vite:o.vite||420,life:o.life||1e7,retire:240,glow:.5,feuilles:o.feuilles||c.nq(2,4),palFeuille:o.palFeuille||'gaiaFeuille',longFeuille:o.longFeuille||h*.42,
   balance:.04,ombre:.5,extra:{vrai:o.vrai,age:o.age||0,top:h}});
  res.push(...v.tout);
  return {liste:res,tube:v.tube};
 }

 NatureMoteur.dragon('gaia',{
  pal:'gaiaFeuille',
  teintes:{
   gaiaFeuille:['#0c2e18','#2f8f5a','#8ed87a','#f3f0b8'],      // vert profond de Gaïa
   gaiaFeuilleClaire:['#123a14','#6cc85a','#cff29a','#fffbd0'],
   gaiaTige:['#082a0a','#4caa46','#dcef6a','#f3f0b8'],         // tige de jeune pousse (contour vert foncé, rehaut jaune)
   gaiaOr:['#6a4a08','#ffd166','#fff0b0','#ffffff'],           // étincelles d'or
   gaiaRose:['#5c1a3a','#ff9ad5','#ffd8ee','#ffd166'],
   gaiaBrise:['#1a5a34','#6fd88a','#e0ffd8','#fff6c0'],        // souffle de vie (contour sombre)
   gaiaRacine:['#2a1a08','#eab878','#fff2cc','#9dff5a'],       // correction 3 : sillons très sombres (se détache du sable)       // écorce des racines (contour moyen : le nuanceur des tubes
                                                                // assombrit déjà beaucoup vers le contour ; pointe dorée qui luit)
   gaiaFeuilleOr:['#4a3004','#d89a28','#ffe080','#fff8d0'],   // feuilles dorées (ses ultimes)
   gaiaFaille:['#1c1206','#4a3418','#9a8a3a','#ffd166'],       // sol fendu, cœur d'or
   gaiaRoche:['#3a3226','#9a8a70','#d4c8ac','#ffcf4a'],        // roche soulevée, veines d'or
   gaiaSeve:['#0c3a0a','#5ee04a','#d8ff8a','#f4ffc8'],         // énergie verte (icône de l'ultime)
   gaiaMousse:['#10260a','#3c7a26','#a6dc6a','#e8ffb0'],       // mousse qui s'étend (filaments verts)
   gaiaPousse:['#0a2a0a','#3c9a3a','#8edc5a','#e8ffb0'],       // tige des jeunes pousses (vert, pointe claire)
   gaiaVent:['#1a4a28','#bdf5b0','#f4fff0','#fff6c0'],         // ruban de vent (corps très clair, liseré vert sombre)
   // correction 2
   gaiaFeuilleV:['#1a3a10','#7be04a','#c8ff90','#f3f0b8'],     // feuilles vert vif à liseré sombre (souffle de vie)
   gaiaVentV:['#1a4a28','#7ed86a','#d4f8c0','#fff6c0'],        // ruban de vent moins blanc
   gaiaAnneau:['#b07a10','#ffd257','#fff6c8','#fff0a0'],       // anneau d'or (correction 3 : plus de liseré vert)       // anneau doré à liseré vert
   gaiaColonne:['#1e6a14','#7af05a','#e4ffb0','#f4ffd0'],
   gaiaFeuilleV2:['#1a3a10','#7be04a','#d0ffa0','#fff6c0'],    // (gardée pour compatibilité)
   // correction 4
   gaiaFeuilleV3:['#0e2a08','#4cb82e','#a8e860','#e8ffb0'],    // feuilles du souffle : vert vif saturé, liseré très sombre (auto-éclairées)
   gaiaRetOr:['#5a3a04','#ffc83c','#ffe9a0','#fff0b0'],        // feuilles d'or des retombées
   gaiaRetVert:['#1a3a10','#6cd43c','#c0f884','#f3f0b8'],      // feuilles vertes des retombées
   gaiaEcorce:['#2a1a08','#8a5a2a','#d0a060','#ffd166'],       // éclats d'écorce
   // v252 (audit du 19/12 : « racines fines et sombres, invisibles ») : écorce claire, sillons bruns, pointe vert-or qui luit
   gaiaRacineV:['#4a2c0a','#f2c070','#fff2c8','#c8ff70'],
   gaiaOnde:['#8a5a08','#ffd257','#fff6c8','#fff0a0']
  },

  /* Souffle de vie : un souffle de volutes vertes part de sa gueule en tourbillon, des feuilles en volume y tournoient avec des
     grains d'or à traînée ; à la 8e bouffée (le coup) le souffle s'enroule autour de la cible : feuilles en volume qui tournent
     autour d'elle puis s'envolent, volutes vertes derrière elle, mousse lumineuse qui s'étend au sol, halo d'or derrière, la
     cible se teinte de vert un instant. L'allié le plus blessé reçoit ensuite le soin (6 %) : halo doux au sol, deux petites
     pousses qui s'ouvrent à ses côtés, pollen qui monte lentement ; rien ne vole vers lui */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;let fait=false;const viv=[];
   const w=J.weakest?J.weakest(J.allies(u)):null;
   try{
    await J.faceTo(u,J.upos(t));
    await J.pose(u,{b:-.3},160);J.pose(u,{b:.3},100);
    J.jaw(u,1);
    const tgt=()=>{const W=J.wp(t,1.1),F=c.versCam(W,.35);F.y=W.y;return F};
    // feuilles en volume qui filent en spirale de la gueule à la cible (temps réel, 430 ms)
    const nf=c.nq(7,12),T0=now();   // correction 4 : 6 à 10 feuilles en volume dans le ruban, plus grandes, vert vif auto-éclairé
    for(let i=0;i<nf;i++){const ph0=i/nf*6.283,rr=R(.45,.75),dl=i*22;   // (correction 4 : trajet en 230 ms, départs toutes les 22 ms : au coup (224 ms) la 1re feuille touche la cible, les autres sont étalées jusqu'à la gueule)
     const f=c.feuille3d(J.mouthP(u),{long:R(.55,.72)*1.75,larg:R(.3,.4)*1.75,pal:i%4===3?'gaiaRetOr':'gaiaFeuilleV3',glow:1.5,life:270+dl,retire:80,courbe:.4,pli:.3,
      extra:{vrai:1,opt:i>3?1:0,rx:R(-.5,.5),ry:R(0,6),rz:R(-.5,.5),spin:[R(2,4),R(-3,3),R(2,4)],
       f:(q)=>{const e=Math.min(1,Math.max(0,(now()-T0-dl)/230)),A=J.mouthP(u),B=tgt(),a=ph0+e*8,r=rr*(.3+e*.9)*Math.sin(Math.PI*Math.min(1,e*1.15)+.2);
        const ux=B.x-A.x,uz=B.z-A.z,ul=Math.hypot(ux,uz)||1,px=-uz/ul,pz=ux/ul;
        q.x=A.x+ux*e+px*Math.cos(a)*r;q.y=A.y+(B.y-A.y)*e+Math.sin(a)*r;q.z=A.z+uz*e+pz*Math.cos(a)*r;
        if(surEtiquette(J,cadresC(),q.x,q.y+.1,q.z,14)){q.dis=1;q.a=0;q._cache=1}else if(q._cache){q.dis=0;q.a=1;q._cache=0}}}});   // (jamais sur une étiquette)
     if(f)viv.push(f)}
    let lt=0;
    for(let i=0;i<12;i++){
     const nw=now();
     if(nw-lt>(c.qual()?0:55)){lt=nw;
      const A=J.mouthP(u),B=tgt(),dx=B.x-A.x,dy=B.y-A.y,dz=B.z-A.z,a=i*1.3,l=Math.hypot(dx,dz)||1,px=-dz/l,pz=dx/l;
      // volutes vertes (gaz) qui roulent vers la cible
      for(let k=0,nb=c.nq(1,2);k<nb;k++){const b=a+k*3.14,rr=R(.15,.35),sp=R(2,2.5);
       c.bouffee({x:A.x+px*Math.cos(b)*rr,y:A.y+Math.sin(b)*rr,z:A.z+pz*Math.cos(b)*rr},{gaz:1,pal:k?'gaiaFeuilleClaire':'gaiaBrise',taille:R(.5,.7),vx:dx*sp+px*Math.cos(b)*1.2,vy:dy*sp+Math.sin(b)*1.2,vz:dz*sp+pz*Math.cos(b)*1.2,drag:1.1,gonfle:1.6,life:R(380,460),a:.55})}
      // fil de lumière verte en spirale et grains d'or à traînée
      c.grains(A,c.nq(1,2),{pal:'gaiaSeve',cone:[dx/l*.95,dy/l*.3+.05,dz/l*.95],sp:l*1.7,grav:0,drag:1.5,vie:R(400,520),trainee:1,taille:1.3,etale:.2});
      c.grains(A,c.nq(1,3),{pal:'gaiaOr',cone:[dx/l*.9,dy/l*.2+.1,dz/l*.9],sp:l*1.9,grav:.4,drag:1.6,vie:R(360,520),trainee:1,taille:1.2})}
     if(i===7){fait=true;ap();if(J.squash)J.squash(t,.25,350);
      const S=c.sol(t),W=J.wp(t,1),Bk=c.derriere(t,.6);
      // feuilles en volume qui tournent autour de la cible (bas, sous les étiquettes) puis s'envolent
      // correction 3 : 8 à 14 feuilles vert vif à liseré sombre tournent SERRÉES autour d'elle jusqu'à +450 ms (rayon 0,95 à 1,15),
      // puis s'écartent et s'envolent (fin entre +650 et +800 ms) ; tourbillon de grains d'or qui suit les feuilles
      const no=c.nq(8,14),T1=now();
      for(let j=0;j<no;j++){const a0=j/no*6.283,h0=R(.35,1.05),r0=R(.95,1.15),dur=R(650,800),vr=R(9,11);
       const f=c.feuille3d({x:S.x,y:h0,z:S.z},{long:R(.6,.75)*2.08,larg:R(.32,.42)*2.08,pal:j%4===3?'gaiaRetOr':'gaiaFeuilleV3',glow:1.5,life:dur,retire:150,courbe:.45,pli:.3,
        extra:{vrai:1,opt:j>1?1:0,rx:R(0,6),ry:R(0,6),rz:R(0,6),spin:[R(5,9),R(-5,5),R(5,9)],
         f:(q)=>{const ms=now()-T1,e=Math.min(1,ms/dur),k=Math.max(0,(ms-450)/Math.max(1,dur-450)),a=a0+ms/1000*vr,r=r0*(1+k*k*1.1),sa=Math.sin(a),Q=c.derriere(t,sa*r*(sa>0?1:.45),Math.cos(a)*r);
          q.x=Q.x;q.z=Q.z;q.y=h0+Math.sin(ms*.006+a0)*.1+k*.9}}});
       // (vie courte et finie : PAS dans viv, sinon le rangement de fin d'attaque, 130 ms après le coup, les coupait net)
       void f}
      c.decal(c.derriere(S,.2),1.4,{pal:'gaiaMousse',vite:260,life:950,lueur:1,vrai:1});
      // ruban de vent clair (liseré sombre) qui s'enroule autour de la cible, deux sur ordinateur
      for(let r=0,nr=c.nq(1,2);r<nr;r++){const rb=c.liane3d({x:S.x,y:.35,z:S.z},{haut:1.25,rayon:.95+r*.2,tours:1.3+r*.3,r0:.06,r1:.015,pal:'gaiaVentV',glow:.6,vite:170,life:620,retire:200,vrai:1,ombre:0,extra:{an:R(0,6.3),opt:r?1:0}});void rb}
      c.halo({x:S.x,y:.06,z:S.z},3,{sol:1,pal:'gaiaSeve',a:.7,life:520,vrai:1,fin:.05,fout:.7});
      c.halo({x:Bk.x,y:1,z:Bk.z},2.8,{pal:'gaiaOr',a:.8,life:380,vrai:1,fin:.05,fout:.7});
      c.teinteCible(t,'gaiaBrise',{life:260,a:.55});
      c.nuage({x:Bk.x,y:.55,z:Bk.z},1,{gaz:1,pal:'gaiaBrise',n:c.nq(3,7),haut:.7,taille:1,life:620,roule:1.8,monte:.45,gonfle:.8,a:.8,vrai:1});
      c.grains({x:Bk.x,y:.9,z:Bk.z},c.nq(5,12),{pal:'gaiaOr',sp:2.6,up:2.4,grav:2.2,vie:600,trainee:1,vrai:1});
      c.grains({x:W.x,y:W.y,z:W.z},c.nq(3,7),{pal:'gaiaSeve',spore:1,sp:1.8,up:1.2,grav:.3,drag:1.2,vie:700,sway:.8,vrai:1});
     }
     await J.wait(32);
    }
    J.jaw(u,0);
    if(w&&!w.dead){const S=c.sol(w);
     c.halo(S,2.6,{sol:1,pal:'pollen',a:.55,life:900,fin:.3,fout:.6,gonfle:.3});
     c.decal(S,1,{pal:'gaiaMousse',vite:420,life:950,lueur:.4});
     [-1,1].forEach((sg,k)=>{if(k&&!c.qual())return;const P=c.derriere(c.cote(w,sg,.85),.25);
      pousse3d(c,P,{h:R(.6,.8),r0:.04,vite:380,life:950,feuilles:2,longFeuille:.3,age:k*60})});
     c.grains({x:S.x,y:.3,z:S.z},c.nq(3,7),{pal:'pollen',spore:1,sp:.35,up:.7,grav:-.35,drag:1,vie:1000,sway:.7,etale:1})}
   }finally{if(!fait)ap();J.jaw(u,0);range(c,viv,120)}
  },

  /* Éveil de la forêt (soin + ATQ+ à tous les alliés) : sous chaque allié une mousse lumineuse s'étend en filaments ; derrière et
     sur ses côtés, de jeunes pousses en volume sortent de terre et déroulent leurs feuilles ; une brume verte très douce roule au
     ras du sol ; à l'éveil (p>.4) les pousses s'illuminent, un bourgeon s'ouvre en petite fleur dorée (ordinateur), un halo doré
     respire au sol et du pollen monte lentement, l'allié prend une lueur dorée douce. Rien ne vole vers eux, rien n'éclate.
     Pas de grand arbre (≠ Arbre-monde de Sylve), pas de troncs (≠ Forêt éternelle de Séquoia) */
  special:async(u,t,ap,c)=>{
   const J=c.jeu;let fait=false,garde=null;const viv=[],tiges=[];
   let al=J.allies(u).filter(x=>x&&!x.dead);if(!al.length)al=[u];
   try{
    const L=cadres();
    al.forEach((x,j)=>{const S=c.sol(x);
     viv.push(c.decal(c.derriere(S,.25),1.6,{pal:'gaiaMousse',vite:420,life:1e7,lueur:.9,couche:j%3,reel:1}));
     viv.push(c.halo(S,2.8,{sol:1,pal:'gaiaSeve',a:.45,life:1e7,fin:.2}));
     const np=c.nq(4,6),cam=J.T3().camera.position,ac=Math.atan2(S.z-cam.z,S.x-cam.x);
     for(let i=0;i<np;i++){const f=np>1?i/(np-1):.5,lat=(f-.5)*2.6+R(-.1,.1),d=.35+.6*(1-Math.abs(f-.5)*2)+R(-.05,.1);
      const P=c.derriere(S,d,lat);let h=R(1.55,2.2)*(i===Math.floor(np/2)?1.12:1);
      while(h>.8&&surEtiquette(J,L,P.x,h+.3,P.z))h*=.88;
      const ps=pousse3d(c,P,{h,r0:.14,palFeuille:i%2?'gaiaFeuilleClaire':'gaiaFeuille',dir:[Math.sign(lat)*.15*Math.cos(ac+1.57),1,Math.sign(lat)*.15*Math.sin(ac+1.57)],vite:R(400,480),feuilles:c.nq(3,6),longFeuille:R(.85,1.05),age:-(j*50+i*70),vrai:0});
      viv.push(...ps.liste);if(ps.tube){ps.tube._h=h;tiges.push(ps.tube)}}
     // petites feuilles qui sortent de la mousse (côtés et arrière)
     viv.push(c.halo({x:S.x,y:.06,z:S.z},2.2,{sol:1,pal:'gaiaOr',a:.4,life:1e7,fin:.25}));
     for(let i=0,n=c.nq(5,9);i<n;i++){const P=c.derriere(S,R(.2,.9),R(-1.4,1.4));
      const fz=c.feuille3d({x:P.x,y:0,z:P.z},{long:R(.5,.7),larg:R(.28,.38),pal:i%2?'gaiaFeuilleClaire':'gaiaFeuille',vite:R(260,380),life:1e7,retire:200,courbe:.5,pli:.3,
       dir:[rs()*.6,1,rs()*.6],extra:{age:-(j*50+i*60),an:R(0,6.3),opt:1,balance:.05}});
      if(fz)viv.push(fz)}
     if(c.qual())c.nuage({x:S.x,y:.2,z:S.z},1.1,{pal:'gaiaBrise',n:4,haut:.25,taille:.75,life:1400,roule:.7,monte:.05,gonfle:.4,a:.32,bas:.45});
    });
    // correction 2 : la caméra de la cinématique longue se rapproche APRÈS la pousse : une garde relit les étiquettes toutes les
    // 90 ms et raccourcit une pousse dont la pointe (feuilles comprises) passerait dessus ; sa petite fleur est alors retirée
    let tg0=0;
    garde=c.emettre(4000,()=>{const nw=now();if(nw-tg0<90)return;tg0=nw;const Lg=cadres();if(!Lg.length)return;
     tiges.forEach(tb=>{if(!tb||tb._mort||!(tb.sy>.3))return;const P=c.tubePt(tb,1);
      if(surEtiquette(J,Lg,P.x,P.y+.45,P.z,20)||surEtiquette(J,Lg,P.x,P.y,P.z,20)){tb.sy*=.82;if(tb._fl){range(c,[tb._fl],80);tb._fl=null}}})});
    await J.pose(u,{r:-.5,l:-.5,b:-.25},200);
    let lt=0;
    await J.tw(640,p=>{
     const nw=now();
     if(nw-lt>(c.qual()?90:170)){lt=nw;al.forEach(x=>{const S=c.sol(x),a=R(0,6.283);
      c.grains({x:S.x+Math.cos(a)*.9,y:.15,z:S.z+Math.sin(a)*.6},1,{pal:'gaiaSeve',spore:1,sp:.15,up:.8,grav:-.25,drag:1,vie:800,sway:.6})})}
     if(p>.4&&!fait){fait=true;ap();
      tiges.forEach(tb=>{if(tb)tb.glow=1});
      al.forEach(x=>{const S=c.sol(x);
       c.halo(S,3,{sol:1,pal:'gaiaOr',a:.6,life:780,fin:.25,fout:.6,gonfle:.35});
       c.teinteCible(x,'gaiaOr',{life:520,a:.32,vrai:0});
       c.grains({x:S.x,y:.35,z:S.z},c.nq(4,9),{pal:'gaiaOr',spore:1,sp:.4,up:1.1,grav:-.5,drag:1.2,vie:1000,sway:.8,etale:1.2});
       c.grains({x:S.x,y:.3,z:S.z},c.nq(1,4),{pal:'pollen',sp:.3,up:1.4,grav:-.3,drag:1,vie:900,trainee:1,etale:1})});
      if(c.qual())tiges.forEach((tb,i)=>{if(!tb)return;const P=c.tubePt(tb,.98);
       if(tb.sy<tb._h*.95)return;
       const F=c.fleur3d({x:P.x,y:P.y+.04,z:P.z},.44,{n:6,rangs:1,face:.5,angle0:.3,angle:1.25,pal:'gaiaOr',palCoeur:'gaiaFeuilleClaire',etamines:0,vite:180,ouvre:320,life:1e7,retire:200,glow:.8});
       tb._fl=F;viv.push(F)});
     }
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},180);
   }finally{
    if(!fait)ap();J.pose(u,{r:0,l:0,b:0},100);
    range(c,viv,320);if(garde)garde.life=Math.min(garde.life,garde.age+400);
   }
  },

  /* Colère de Gaïa : elle s'élève ; sous chaque adversaire le sol se fend et l'or luit dans les fissures, des feuilles d'or en
     volume tournent bas autour de lui, des dalles de roche à veines d'or se soulèvent derrière et sur ses côtés, la poussière
     roule et l'énergie verte monte des fissures ; puis trois racines-troncs d'écorce tordues jaillissent derrière lui (radicelles,
     feuilles, pointe dorée qui luit) et deux racines rampent en arche sur ses côtés. Au coup : halo d'or derrière lui et au sol,
     la cible se teinte d'or, gerbe de grains d'or et d'énergie verte, éclats de roche et feuilles projetés vers l'arrière et les
     côtés, nuage de terre derrière, les fissures flamboient. Retombées : les racines rentrent sous terre, la poussière retombe.
     Ses alliés reçoivent le soin de 15 % : halo doux et pollen qui monte. Tout rentre. */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs.filter(x=>!x.dead);
   const tgt=ab.t==='enemy'&&t&&!t.dead?J.wp(t,.2):J.center(u);
   const restore=c.mood('#5a6a20',.86,.9);   // v252 : presque pas d'assombrissement (les racines doivent se lire sur le volcan et la nuit)
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const viv=[],rac=[],orb=[];let rentre=false,Th=0,garde=null;const longue=cineL(),HOLD=longue?1300:700;
   try{
    await J.faceTo(u,tgt);
    m.fly=1;J.pose(u,{b:-.4,r:-1.1,l:-1.1},320);
    // v252 : pendant une ultime les étiquettes sont presque effacées (body.cine) : on ne raccourcit plus les racines pour elles
    const L=[],sc=(big?1.1:1)*(fs.length>3?.94:1),tel=innerWidth<900?1.25:1;
    // 1. préparation : fissures d'or sous chaque cible (centrées un peu derrière), halo au sol, feuilles d'or en volume en orbite basse
    const T0=now();
    fs.forEach((x,j)=>{const S=c.sol(x),Sb=c.derriere(S,.35);
     viv.push(c.decal(Sb,2.5*sc,{type:'fissures',pal:'gaiaFaille',vite:420,life:1e7,lueur:1.25,couche:j%3,vrai:1}));
     viv.push(c.halo({x:Sb.x,y:.06,z:Sb.z},4.4*sc,{sol:1,pal:'gaiaOr',a:.7,life:1e7,fin:.25}));
     const no=c.nq(2,5);
     for(let i=0;i<no;i++){const a0=i/no*6.283+R(-.2,.2),h0=R(.3,.75),r0=R(1.15,1.45)*sc,vr=R(2.4,3.2);
      const f=c.feuille3d({x:S.x,y:h0,z:S.z},{long:R(.42,.58),larg:R(.25,.34),pal:i%3?'gaiaFeuilleOr':'gaiaFeuille',glow:.55,life:1e7,retire:120,courbe:.45,pli:.3,
       extra:{vrai:1,opt:1,rx:R(0,6),ry:R(0,6),rz:R(0,6),spin:[R(3,6),R(-3,3),R(3,6)],
        f:(q)=>{if(q._vole)return;const tt=(now()-T0)/1000,a=a0+tt*vr,sa=Math.sin(a),Q=c.derriere(x,sa*r0*(sa>0?1:.45),Math.cos(a)*r0);q.x=Q.x;q.z=Q.z;q.y=h0+Math.sin(tt*3+a0)*.12}}});
      if(f){f._x=x;orb.push(f);viv.push(f)}}
    });
    await J.tw(260,p=>{m.inner.position.y=(big?5.2:4.2)*p},J.easeOut);
    J.jaw(u,1);
    // 2. montée : la terre se soulève (dalles à veines d'or), poussière, énergie verte ; puis les racines-troncs jaillissent
    const etat=fs.map(x=>({x,dalles:false,rac:false}));let lt=0;const Tm=now();
    // correction 3 : garde des racines (comme la spéciale) : toutes les 90 ms jusqu'à +500 ms après les dégâts, relit les étiquettes
    // et raccourcit (×0,85) une racine dont la pointe ou le point à 60 % tombe sur une étiquette (marge 28)
    if(0){let tg0=0;garde=c.emettre(6000,()=>{const nw=now();if(Th&&nw-Th>950){garde.life=Math.min(garde.life,garde.age+1);return}if(nw-tg0<(Th?32:90))return;tg0=nw;   // (correction 4 : toutes les 32 ms après le coup, la caméra repart)
     
     const Lg=cadres();if(!Lg.length)return;
     rac.forEach(tb=>{if(!tb||tb._mort||!(tb.sy>.4)||(!tb._tronc&&!tb._br))return;
      const A=c.tubePt(tb,1),B=c.tubePt(tb,.6),hT=tb.y+(tb.top||0);
      // (la pointe, le point à 60 % et le haut de la racine à l'aplomb de son pied)
      if(surEtiquette(J,Lg,A.x,A.y,A.z,28)||surEtiquette(J,Lg,B.x,B.y,B.z,28)||(tb.top&&surEtiquette(J,Lg,tb.x,hT,tb.z,28))){tb.sy*=.85;if(tb.top)tb.top*=.85}})})}
    await J.tw(500,p=>{
     const nw=now(),tr=nw-Tm;
     etat.forEach((o,j)=>{const x=o.x;if(x.dead)return;const S=c.sol(x);
      if(!o.dalles&&tr>j*25){o.dalles=true;
       const nd=c.nq(2,3);
       for(let i=0;i<nd;i++){const f=nd>1?i/(nd-1):.5,P=c.derriere(S,R(.95,1.1)+.3*(1-Math.abs(f-.5)*2),(f-.5)*2.2+R(-.15,.15));
        const s=R(.42,.56)*sc,r=c.rocher3d({x:P.x,y:s*.25,z:P.z},s,{pal:'gaiaRoche',veines:(i+j)%2,vite:R(300,420),life:1e7,retire:260,
         extra:{vrai:1,sy:s*R(.6,.75),rx:R(-.4,.4),rz:R(-.4,.4),top:s*.7,age:-i*40}});
        if(r)viv.push(r)}
       viv.push(...c.nuage({x:c.derriere(S,1).x,y:.25,z:c.derriere(S,1).z},.9*sc,{pal:'terre',n:c.nq(2,5),haut:.35,taille:.75,life:1e7,roule:1,monte:.08,gonfle:.5,a:.62,bas:.9,vrai:1}))}
      if(!o.rac&&tr>30+j*20){o.rac=true;
       // trois racines-troncs derrière et sur les côtés, penchées vers l'extérieur ; pointe raccourcie si elle tombe sur une étiquette
       const pl=[[.75,-1.35],[1.25,.08],[.7,1.35]];
       pl.forEach(([d,lat],i)=>{if(i!==1&&!c.qual()&&fs.length>3&&(i+j)%2)return;
        const P=c.derriere(S,(d+R(-.08,.1))*sc,(lat+R(-.1,.1))*sc),vx=P.x-S.x,vz=P.z-S.z,vl=Math.hypot(vx,vz)||1;
        let h=(i===1?R(4.1,4.5):R(3.2,3.6))*sc*(tel>1?1.08:1);
        // correction 2 : comme les crocs de Sylvaris : pas de racine dont le pied est sur une étiquette ; pointe ET milieu testés,
        // hauteur abaissée jusqu'à 1,0 ; si elle touche encore, pas de racine (marge 28 : la caméra de la ciné longue bouge)
        if(surEtiquette(J,L,P.x,.2,P.z,28))return;
        const touche=hh=>[.35,.7,1].some(f=>surEtiquette(J,L,P.x+vx/vl*hh*.3*f,hh*f+.5*f,P.z+vz/vl*hh*.3*f,28))||(i!==1&&c.qual()&&surEtiquette(J,L,P.x+vx/vl*hh*.45,hh*.55,P.z+vz/vl*hh*.45,28));
        while(h>1&&touche(h))h*=.9;
        if(touche(h))return;
        // v252 : troncs presque deux fois plus épais, plus hauts (la pointe dépasse la cible), clairs et auto-éclairés ; ceux des côtés
        // penchent vers l'extérieur, celui de derrière revient par-dessus la cible ; ils jaillissent en 0,3 s pendant la montée (on les voit pousser avant le coup)
        const lk=i===1?-.34:.3;
        const v=racineTronc(c,P,{h,r0:(i===1?.8:.62)*sc*tel,lean:[vx/vl*lk,vz/vl*lk],vite:R(300,340),age:-i*40,seve:c.qual()||i===1,branche:c.qual()&&i!==1,pal:'gaiaRacineV',glow:1.55});
        if(v.tube)v.tube._tronc=1;rac.push(...v.tout);viv.push(...v.tout)});
       // deux racines qui rampent en arche sur les côtés
       if(c.qual()||fs.length<4)[-1,1].forEach(sg=>{const P=c.derriere(c.cote(S,sg,1.15*sc),.25);if(surEtiquette(J,L,P.x,.75,P.z,28))return;
        const v=c.racine3d(P,{ecorce:1,long:R(1.9,2.3)*sc,haut:R(.6,.8)*sc,r0:.2*sc,r1:.07,an:sg*R(1.2,1.6),pal:'gaiaRacineV',vite:300,life:1e7,retire:240,glow:1.4,epines:c.nq(0,2),palEpine:'gaiaRacine',longEpine:.28,extra:{vrai:1,top:.6,fond:'rentre'}});
        rac.push(...v.tout);viv.push(...v.tout)})}
     });
     if(nw-lt>(c.qual()?55:110)){lt=nw;
      etat.forEach(o=>{if(o.x.dead)return;const S=c.sol(o.x),Bk=c.derriere(S,R(.3,.9),R(-1,1));
       c.grains({x:Bk.x,y:.1,z:Bk.z},c.nq(1,2),{pal:'gaiaSeve',sp:.4,up:2.6*(.5+p),grav:.6,drag:.8,vie:R(450,650),trainee:1,etale:.4});
       if(c.qual()&&Math.random()<.5)c.grains({x:Bk.x,y:.15,z:Bk.z},1,{pal:'terre',spore:1,sp:.8,up:2.2,grav:5,vie:500,taille:1.4})})}
    },J.easeIn);
    J.shake(420);
    doHit();
    // 3. impact (tout en vrai:1 : le ralenti du coup ne fige rien ; fondus courts)
    Th=now();
    orb.forEach(f=>{if(!f)return;const P=c.sol(f._x),Bq=c.derriere(P,1),bx=Bq.x-P.x,bz=Bq.z-P.z;let dx=f.x-P.x,dz=f.z-P.z;const cp=dx*bx+dz*bz;if(cp<0){dx-=cp*bx;dz-=cp*bz}
     dx+=bx*.6;dz+=bz*.6;const dl=Math.hypot(dx,dz)||1;f._vole=1;f.vx=dx/dl*3.2;f.vz=dz/dl*3.2;f.vy=1.4;f.grav=4.5;f.drag=1.2;f.sol=.06;
     f.retire=160;f.life=Math.min(f.life,f.age+R(520,680))});
    viv.forEach(q=>{if(q&&q.k===20)q.cw=1});
    // v252 : le coup se lit de loin : une grande onde d'or part du centre du camp adverse et balaie tout le terrain, éclat d'or au centre
    {const Zc=J.center(u),nf=Math.max(1,fs.length);let rz=2.6;fs.forEach(x=>{const S=c.sol(x);rz=Math.max(rz,Math.hypot(S.x-Zc.x,S.z-Zc.z)+2.2)});
     c.onde({x:Zc.x,z:Zc.z},.8,rz*1.15,{pal:'gaiaOnde',doux:1,life:620,a:1});
     const o2=c.onde({x:Zc.x,z:Zc.z},.5,rz*1.6,{pal:'gaiaSeve',doux:1,life:900,a:.75});if(o2)o2.age=-120;
     c.halo({x:Zc.x,y:.06,z:Zc.z},rz*2.6,{sol:1,pal:'gaiaOr',a:.55,life:520,vrai:1,fin:.04,fout:.8})}
    // la pointe dorée des racines-troncs flamboie
    rac.forEach(q=>{if(!q||!q._tronc||q._mort)return;q.glow=Math.max(q.glow||0,1.7);const P=c.tubePt(q,.96);
     c.halo({x:P.x,y:P.y,z:P.z},R(1.5,1.9)*sc,{pal:'gaiaOr',a:.95,life:R(520,640),vrai:1,fin:.05,fout:.6,opt:1});
    });
    fs.forEach(x=>{if(x.dead)return;const S=c.sol(x),Bk=c.derriere(S,.75),W=J.wp(x,1);
     // correction 2 : halos et teinte moins forts (sur le sable ils blanchissaient tout l'impact : racines, anneau et colonne
     // se lisent mieux en couleurs saturées)
     c.halo({x:Bk.x,y:1.05,z:Bk.z},2.2*sc,{pal:'gaiaOr',a:.5,life:360,vrai:1,fin:.04,fout:.7});
     c.halo({x:S.x,y:.06,z:S.z},3.4*sc,{sol:1,pal:'gaiaOr',a:.5,life:420,vrai:1,fin:.04,fout:.75});
     c.teinteCible(x,'gaiaOr',{life:240,a:.35});
     c.grains({x:Bk.x,y:.6,z:Bk.z},c.nq(5,14),{pal:'gaiaOr',sp:3.4,up:1.5,grav:4,vie:520,trainee:1,vrai:1,taille:1.15});
     c.grains({x:Bk.x,y:.3,z:Bk.z},c.nq(3,9),{pal:'gaiaSeve',sp:1.8,up:2.2,grav:3,vie:600,trainee:1,vrai:1});
     const cam=J.T3().camera.position,ax=S.x-cam.x,az=S.z-cam.z,al=Math.hypot(ax,az)||1,arr=Math.atan2(az/al,ax/al);
     for(let i=0,n=c.nq(2,5);i<n;i++){const a=arr+R(-1.3,1.3);caillou(c,{x:Bk.x,y:.35,z:Bk.z},{a,sp:R(2.2,3.6),up:R(3.6,5),veines:i%2,sc:R(.09,.17)*sc,vie:720})}
     for(let i=0,n=c.nq(1,4);i<n;i++){const a=arr+R(-1.4,1.4);feuilleVol(c,{x:Bk.x,y:.7,z:Bk.z},{a,sp:2.6,up:1.5,grav:3.6,pal:i%2?'gaiaFeuilleOr':'gaiaFeuille',glow:.5,long:.46,vie:700,vrai:1})}
     c.nuage({x:Bk.x,y:.35,z:Bk.z},1*sc,{pal:'terre',n:c.nq(3,6),haut:.5,taille:.9,life:620,roule:1.6,monte:.5,gonfle:.9,a:.75,bas:1.3,vrai:1});
     // colonne d'énergie verte derrière la cible (hauteur réduite si elle toucherait une étiquette) et anneau d'or au sol
     {const Cc=c.derriere(c.cote(S,(fs.indexOf(x)%2?-1:1),.95*sc),.55*sc);let hc=3.7*sc;
      // colonne d'énergie : tube épais lumineux + gaine de lumière (halos empilés, cœur à 0,5) + volutes + grains qui montent
      const col=c.tige3d({x:Cc.x,y:-.05,z:Cc.z},{long:hc,r0:.5*sc*tel,r1:.16*sc,dir:[0,1,0],courbe:[0,0],ondule:.3,pal:'gaiaColonne',glow:1.6,vite:90,life:760,retire:240,ombre:0,vrai:1});
      viv.push(...col.tout);
      for(let k=0,nk=c.nq(3,5);k<nk;k++){const yy=hc*(k+.5)/nk;c.halo({x:Cc.x,y:yy,z:Cc.z},(1.7-.3*k/nk)*sc*tel,{pal:'gaiaColonne',a:.8,life:760,vrai:1,fin:.04,fout:.6})}
      c.nuage({x:Cc.x,y:.25,z:Cc.z},.32*sc,{gaz:1,pal:'gaiaColonne',n:c.nq(3,7),haut:hc*.7,taille:.65*sc,life:600,roule:2.6,monte:.6,gonfle:.5,a:.7,vrai:1,bas:hc});
      c.grains({x:Cc.x,y:.2,z:Cc.z},c.nq(6,14),{pal:'gaiaColonne',cone:[0,1,0],sp:hc*1.6,grav:.5,drag:1.2,vie:R(420,560),trainee:1,taille:1.3,etale:.3,vrai:1});
      c.halo({x:Cc.x,y:hc*.55,z:Cc.z},1.8*sc,{pal:'gaiaSeve',a:.8,life:450,vrai:1,fin:.04,fout:.7})}
     // anneau doré en volume (épaisseur 0,12, liseré vert) qui s'élargit autour de la cible de 0 à 600 ms ; son rayon est réduit si
     // son bord côté caméra tomberait sur une étiquette (marge 18)
     {const cam=J.T3().camera.position,vx=cam.x-S.x,vz=cam.z-S.z,vl=Math.hypot(vx,vz)||1;let rM=1.9*sc;
      const an=c.liane3d({x:S.x,y:.13,z:S.z},{haut:.02,rayon:.5,tours:1,r0:.12*tel,r1:.12*tel,pal:'gaiaAnneau',glow:1,vite:60,life:660,retire:180,ombre:0,vrai:1});
      if(an.tube){const T1=now(),q=an.tube,f0=q.f;q.f=(p,ph,s)=>{if(f0)f0(p,ph,s);const e=Math.min(1,(now()-T1)/260);p.bx=.5+(rM-.5)*(1-Math.pow(1-e,3))};viv.push(...an.tout)}
      c.halo({x:S.x,y:.06,z:S.z},rM*2.1,{sol:1,pal:'gaiaAnneau',a:.8,life:600,vrai:1,fin:.04,fout:.7});
      if(c.qual())for(let k=0,nk=c.nq(5,8);k<nk;k++){const a=(k+.5)/nk*3.1416,Q=c.derriere(S,Math.sin(a)*rM*.85,Math.cos(a)*rM*.85);c.grains({x:Q.x,y:.15,z:Q.z},1,{pal:'gaiaOr',cone:[0,1,0],sp:2.4,grav:3,vie:420,trainee:1,taille:1.2,vrai:1})}}
     c.onde({x:S.x,z:S.z},.5,1.8*sc,{pal:'gaiaOr',doux:1,life:520,a:.95});
     if(J.hopU)J.hopU(x,.5,320)});
    J.allies(u).filter(x=>!x.dead).forEach(x=>{const S=c.sol(x);
     c.halo(S,2.8,{sol:1,pal:'pollen',a:.5,life:900,fin:.3,fout:.6,gonfle:.25});
     c.grains({x:S.x,y:.3,z:S.z},c.nq(2,6),{pal:'pollen',spore:1,sp:.35,up:.8,grav:-.4,drag:1,vie:1000,sway:.7,etale:1})});
    // 4. retombées : les racines rentrent sous terre (0,25 s après le coup, en temps réel), dalles et poussière s'en vont
    /* correction 4 : retombées plus longues. Les racines restent dressées jusqu'à +450 ms puis rentrent sous terre de +450 à +900 ms
       (temps réel) ; de +300 à +900 ms, des feuilles d'or et vertes en volume et des éclats d'écorce tombent derrière et sur les
       côtés des cibles (créés à +300 ms par un émetteur : au coup le budget d'éléments est presque plein) ; un peu de terre au
       pied des racines quand elles rentrent. La garde des étiquettes reste active jusqu'à +950 ms. Tout a une vie finie. */
    // v252 : les racines restent dressées jusqu'à HOLD (ciné longue : jusqu'au final ; courte : 0,7 s), pollen d'or qui monte des fissures
    {const fsP=fs.filter(x=>!x.dead);let lp=0;c.emettre(4000,(ph,s2,em)=>{const e=now()-Th;if(e>HOLD){em.life=Math.min(em.life,em.age+1);return}if(e-lp<(c.qual()?70:150))return;lp=e;
      const x=fsP[(Math.random()*fsP.length)|0];if(!x)return;const S=c.sol(x),Bk=c.derriere(S,R(.2,1),R(-1.3,1.3));
      c.grains({x:Bk.x,y:.12,z:Bk.z},c.nq(1,2),{pal:Math.random()<.5?'gaiaOr':'gaiaSeve',sp:.35,up:2.4,grav:.5,drag:.8,vie:R(520,700),trainee:1,vrai:1})})}
    {let tombe=false,terre=false;const fsR=fs.filter(x=>!x.dead);
     c.emettre(2500,(ph,s2,em)=>{const e=now()-Th;
      if(!tombe&&e>140){tombe=true;const tot=c.nq(12,30),parC=Math.max(1,Math.round(tot/Math.max(1,fsR.length))),TR=(longue?1350:560)/Math.max(1,parC);
       fsR.forEach((x,j)=>{const S=c.sol(x);
        for(let i=0;i<parC;i++){const P=c.derriere(S,R(.5,1.25)*sc,(i%2?-1:1)*R(.7,1.6)*sc);
         gardeV(J,feuilleVol(c,{x:P.x,y:R(1.3,2.1)*sc,z:P.z},{sp:.9,up:.4,grav:6.5,drag:1.1,pal:(i+j)%2?'gaiaRetOr':'gaiaRetVert',glow:1.5,long:R(.68,.9)*tel,vie:R(620,760),retire:140,vrai:1,opt:0,age:-i*TR-R(0,160)}))}
        for(let i=0,n=c.nq(1,2);i<n;i++){const P=c.derriere(S,R(.7,1.2)*sc,(i%2?1:-1)*R(.8,1.5)*sc);
         const r=caillou(c,{x:P.x,y:R(.9,1.6)*sc,z:P.z},{pal:'gaiaEcorce',sc:R(.12,.18)*sc*tel,sp:1.2,up:1.2,grav:11,vie:620,opt:0,age:-R(0,200)});if(r){r.sy*=.45;gardeV(J,r)}}})}
      if(!terre&&e>HOLD+20){terre=true;
       rac.forEach(q=>{if(!q||!q._tronc||q._mort)return;c.bouffee({x:q.x,y:.2,z:q.z},{pal:'terre',taille:R(.55,.75),vy:R(.15,.3),gonfle:1,life:R(380,460),a:.6,vrai:1})})}
      if(e>HOLD+500)em.life=Math.min(em.life,em.age+1)})}
    // les racines s'enfoncent : elles descendent dans le sol (le sol les cache) de e à e+450 ms, d'abord lentement puis vite ;
    // épines, feuilles et branches suivent leur tronc ; tout meurt à la fin (vie finie, temps réel)
    const enfoncer=(e)=>{const T1=now()+e;
     rac.forEach(q=>{if(q&&!q._mort){q.vrai=1;q.fond=undefined;q.retire=70;q.life=Math.min(q.life,q.age+e+450);q._y0=q.y}});
     c.emettre(4000,(ph,s2,em)=>{const k=Math.max(0,Math.min(1,(now()-T1)/440)),kk=k*k;
      rac.forEach(q=>{if(!q||q._mort||q._y0===undefined||q.kind!==2)return;const prof=Math.max(0,q._y0)+(q.x2>=1.5?Math.abs(q.bx)*1.3:q.sy*1.02)+.15;q.y=q._y0-prof*kk});
      // une racine (ou son épine, sa feuille) entièrement sous le sol n'est plus dessinée
      // (et, pendant la descente, une racine dont l'aplomb du sommet passe sur une étiquette est effacée)
      {const Lg=[];rac.forEach(q=>{if(q&&!q._mort&&q._y0!==undefined){const bas=q.y+(q.top||0)<0||q._hors||(q.top&&surEtiquette(J,Lg,q.x,q.y+q.top,q.z,20));q.a=bas?0:1;if(bas){q.dis=1;q._hors=1}}})}
      if(k>=1)em.life=Math.min(em.life,em.age+1)})};
    const rentrer=()=>{rentre=true;const e=Math.max(0,HOLD-(now()-Th));
     enfoncer(e);
     viv.forEach(q=>{if(q&&rac.indexOf(q)<0&&!q.items&&q.life!==undefined&&!q._mort){q.retire=320;q.life=Math.min(q.life,q.age+e+320)}})};
    await J.tw(220,p=>{m.inner.position.y=(big?5.2:4.2)*(1-p)},J.easeOut);
    rentrer();
   }finally{
    doHit();J.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();
    // v252 : si l'attaque s'arrête avant la rentrée normale des racines (rentrer()), tout est rangé tout de suite
    if(!rentre){if(garde)garde.life=Math.min(garde.life,garde.age+1);rac.forEach(q=>{if(q)q.fond='rentre'});range(c,viv,260)}
   }
  },

  /* Colère de Gaïa (cinématique longue) : le sol se fend d'or sous Gaïa, des rochers à veines d'or se soulèvent en arc derrière
     elle, des feuilles d'or en volume tournent en montant autour d'elle, l'énergie verte et l'or montent des fissures (1400 ms) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone(),sh=[],T0=now(),CHG=800;   // v252 : 800 ms au lieu de 1400 (l'ultime la plus longue du jeu)
   const Sb=c.derriere({x:P.x,z:P.z},.4);
   sh.push(c.decal(Sb,2.1,{type:'fissures',pal:'gaiaFaille',vite:620,life:1900,lueur:.9}));
   sh.push(c.halo({x:Sb.x,y:.06,z:Sb.z},3.6,{sol:1,pal:'gaiaOr',a:.55,life:1900,fin:.3}));
   for(let i=0,n=c.nq(2,3);i<n;i++){const f=n>1?i/(n-1):.5,Q=c.derriere({x:P.x,z:P.z},1.4+.4*(1-Math.abs(f-.5)*2),(f-.5)*3.2),s=R(.32,.45);
    const r=c.rocher3d({x:Q.x,y:s*.25,z:Q.z},s,{pal:'gaiaRoche',veines:i%2,vite:R(300,480),life:2100,retire:220,extra:{sy:s*R(.5,.7),rx:R(-.4,.4),rz:R(-.4,.4),age:-i*80,top:s*.6}});
    if(r)sh.push(r)}
   const no=c.nq(3,7);
   for(let i=0;i<no;i++){const a0=i/no*6.283,r0=R(1.6,2),h0=R(.3,.8),vr=R(2,2.8)*(i%2?1:-1);
    const f=c.feuille3d({x:P.x,y:h0,z:P.z},{long:R(.32,.42),larg:R(.18,.24),pal:i%3?'gaiaFeuilleOr':'gaiaFeuille',glow:.5,life:CHG,retire:200,courbe:.45,pli:.3,
     extra:{opt:i>1?1:0,rx:R(0,6),ry:R(0,6),rz:R(0,6),spin:[R(3,6),R(-3,3),R(3,6)],
      f:(q)=>{const e=Math.min(1,(now()-T0)/CHG),a=a0+e*vr*2.2,r=r0*(1-e*.45),sa=Math.sin(a),Q=c.derriere(P,sa*r*(sa>0?1:.45),Math.cos(a)*r);q.x=Q.x;q.z=Q.z;q.y=h0+e*1.1}}});
    if(f)sh.push(f)}
   c.emettre(CHG,()=>{if(Math.random()<(c.qual()?.5:.2)){const Q=c.derriere({x:P.x,z:P.z},R(0,1.4),R(-1.6,1.6));
    c.grains({x:Q.x,y:.1,z:Q.z},1,{pal:Math.random()<.5?'gaiaSeve':'gaiaOr',sp:.3,up:2.2,grav:.4,drag:.8,vie:700,trainee:1})}});
   CH.set(u,sh);
   await J.wait(CHG);
  },

  /* Colère de Gaïa (cinématique longue, final) : les rochers retombent ; sous chaque adversaire les fissures d'or s'ouvrent,
     des racines-troncs jaillissent derrière lui puis rentrent, la poussière roule ; ses alliés : halo doux et pollen (800 ms) */
  fin:async(u,t,ap,c)=>{
   // v252 : les racines de l'ultime sont encore dressées (elles rentrent ici, d'elles-mêmes) : plus de deuxième sortie de racines.
   // Poussière au pied de chaque cible, dernier éclat d'or dans les fissures ; ses alliés : halo doux et pollen. 200 ms au lieu de 800.
   const J=c.jeu,fs=J.foes(u).filter(x=>!x.dead);
   const sh=CH.get(u)||[];CH.delete(u);range(c,sh,240);
   fs.forEach(x=>{const S=c.sol(x),Bk=c.derriere(S,.9);
    c.decal(c.derriere(S,.35),1.6,{type:'fissures',pal:'gaiaFaille',vite:160,life:700,lueur:1});
    c.nuage({x:Bk.x,y:.3,z:Bk.z},.9,{pal:'terre',n:c.nq(2,4),haut:.4,taille:.8,life:650,roule:1.2,monte:.3,a:.6,bas:1.1});
    c.grains({x:Bk.x,y:.2,z:Bk.z},c.nq(3,7),{pal:'gaiaSeve',sp:.6,up:2.6,grav:.8,vie:600,trainee:1})});
   J.allies(u).filter(x=>!x.dead).forEach(x=>{const S=c.sol(x);
    c.halo(S,2.6,{sol:1,pal:'pollen',a:.5,life:700,fin:.3,fout:.6});
    c.grains({x:S.x,y:.3,z:S.z},c.nq(2,5),{pal:'pollen',spore:1,sp:.35,up:.7,grav:-.35,drag:1,vie:800,sway:.7,etale:1})});
   await J.wait(200);
  }
 });
})();

/* ===== nature_yggra.js ===== */
/* Yggra (Mère des racines, soigneuse, vert profond, vert tendre, rose pâle) : vraies fleurs et vraie sève par NatureMoteur.
   Teintes à elle : fleur de cerisier rose (icône de l'Épine douce et du Printemps éternel), sève vive vert-or (icône de la
   Sève vive). Ses deux grandes capacités sont des soins : teintes douces, montée lente, rien ne vole vers les alliés.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Épine douce (basic)          : A.proj (faceTo, pose 150, pose 90, vol 340 en ligne droite, dégâts à l'arrivée)
     - Sève vive (special)          : cinematiques.js arbreMondeVie (soutien : pose 200, tw 640 easeOut, effet à p>.4, pose 180)
     - Printemps éternel (ult)      : cinematiques.js arbreMondeVie (même minutage)
     - Printemps éternel (cinéma)   : pas de SIG.yggra : defCharge (attente 1300 ms) */
(()=>{
 if(!window.NatureMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 const range=(l,ms)=>l.forEach(q=>{if(q){q.retire=ms;q.life=Math.min(q.life,q.age+ms)}});
 const eo=p=>1-(1-p)*(1-p);
 // alliés vivants, et leur centre
 const amis=(J,u)=>J.allies(u).filter(x=>!x.dead);
 // pied d'un grand arbre de camp : reculé de (profondeur du camp + recul) loin de la caméra, et décalé sur le côté
 // extérieur du camp (côté opposé à l'adversaire) au-delà du dernier allié, de « cote » m
 function placeArbre(c,J,u,al,recul,cote){
  const e=J.T3().camera.matrixWorld.elements,l0=Math.hypot(e[0],e[2])||1,ax=e[0]/l0,az=e[2]/l0;
  let cx=0,cz=0;al.forEach(x=>{const p=J.upos(x);cx+=p.x;cz+=p.z});cx/=al.length;cz/=al.length;
  const fo=J.foes(u).filter(x=>!x.dead);let fx=cx,fz=cz;
  if(fo.length){fx=0;fz=0;fo.forEach(x=>{const p=J.upos(x);fx+=p.x;fz+=p.z});fx/=fo.length;fz/=fo.length}
  const sg=((cx-fx)*ax+(cz-fz)*az)<0?-1:1;
  let lat=0,prof=0;const cam=J.T3().camera.position,dl=Math.hypot(cam.x-cx,cam.z-cz)||1,vx=(cam.x-cx)/dl,vz=(cam.z-cz)/dl;
  al.forEach(x=>{const p=J.upos(x);lat=Math.max(lat,((p.x-cx)*ax+(p.z-cz)*az)*sg);prof=Math.max(prof,-((p.x-cx)*vx+(p.z-cz)*vz))});
  const B=c.versCam({x:cx,y:0,z:cz},-(prof+recul));
  return{x:B.x+ax*sg*(lat+cote),y:0,z:B.z+az*sg*(lat+cote)};
 }

 NatureMoteur.dragon('yggra',{
  pal:'feuille',
  teintes:{
   ygSakura:['#6a2444','#f08cb8','#ffe6f2','#ffd86a'],     // fleur de cerisier, cœur doré
   ygPetale:['#7a2c50','#f6a6c8','#fff0f6','#ffffff'],     // pétale qui plane
   ygSeve:['#2c4a0c','#9ad03a','#eaff98','#fffbd0'],       // sève vive (goutte vert-or lumineuse)
   ygTige:['#14300e','#3e7a2a','#94c860','#e8f8b0'],       // tige tendre, feuilles
   ygLueur:['#5a4a20','#ffe6a0','#fff8e0','#ffffff'],      // lueur de soin dorée
   ygCanopee:['#7a3458','#e894bc','#ffd4e8','#fff0f6'],    // feuillage rose du cerisier
   ygSeveF:['#123006','#7cc22a','#e0ff7a','#fffbd0'],      // goutte de sève : contour vert foncé (lisible sur le sable)
   ygTigeF:['#0c2206','#2e6a1e','#7cba4a','#dff6a0'],      // tige plus foncée (lisible sur le sable et en forêt)
   ygEcorce:['#1a0e08','#6a3c2a','#a8745a','#e8c0a0']      // écorce de cerisier (brun rosé, contour très sombre)
  },

  /* Épine douce : une fleur de cerisier s'ouvre devant sa gueule et part tout droit en tournant, semant des pétales ;
     à l'arrivée elle éclate en pétales roses et en petites épines ; le dragon allié le plus blessé reçoit quelques
     lueurs roses qui montent doucement (le petit soin) */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;let fait=false;
   try{
    await J.faceTo(u,J.upos(t));
    await J.pose(u,{b:-.3},150);
    J.jaw(u,1);J.pose(u,{b:.25},90);
    let lt=0;
    await c.tirGraine(J.mouthP(u),J.wp(t,1.2),340,{forme:5,pal:'ygSakura',sc:2.6,arc:0,rot:9,trainee:false,L:.2,
     pendant:(p,e)=>{const now=performance.now();if(e&&now-lt>(c.low()?70:35)){lt=now;
      c.add({opt:1,k:4,pal:'ygPetale',x:e.x+rs()*.3,y:e.y+rs()*.3,z:e.z+rs()*.3,vx:rs()*.8,vy:R(-.3,.4),vz:rs()*.8,up:-1.5,drag:1.6,w:.3,h:.42,an:R(0,6),rot:R(-6,6),flip:R(3,7),life:R(450,650),fin:.05,fout:.5,a:1})}}});
    J.jaw(u,0);J.shake(180);
    // le dragon soigné : choisi avant les dégâts (affichage seulement)
    let soin=null;try{soin=J.weakest?J.weakest(amis(J,u)):null}catch(e){}
    fait=true;ap();
    const W=J.wp(t,1.15),F=c.versCam(W,.7);F.y=W.y;
    c.fleur(F,2.2,{pal:'ygSakura',ouvre:90,life:420,rot:3,fout:.6});
    c.petales(F,c.n2(5,9),{pal:'ygPetale',sp:3,taille:1.15,life:900});
    c.eclats(F,c.n2(3,5),{pal:'ygTige',epines:true,sp:3.2,up:3,taille:1.1,life:500});
    if(soin&&!soin.dead){const S=c.sol(soin);
     c.pollen({x:S.x,y:.6,z:S.z},c.n2(3,5),{pal:'ygSakura',etale:1,vy:.7,vie:1.1,taille:1.1});
     c.onde(S,.3,1.3,{doux:true,pal:'ygSakura',life:700,a:.7})}
   }finally{if(!fait)ap();J.jaw(u,0)}
  },

  /* Sève vive (soin + RÉGÉN à tous les alliés) : à côté de chaque allié deux tiges tendres et courbes sortent doucement
     du sol et ouvrent de petites feuilles, la mousse s'étend ; une grosse goutte de sève vert-or lumineuse perle au sol et
     MONTE lentement au-dessus de lui ; à l'effet, un anneau doux et des lueurs de sève montent */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,al=amis(J,u);
   const viv=[],gouttes=[];let fait=false;
   try{
    await J.pose(u,{r:-.5,l:-.5,b:-.25},200);
    al.forEach(x=>{const S=c.sol(x);
     viv.push(c.mousse(S,1.4,{pal:'mousse',life:1e7,vite:420,fleurs:.8,a:.85}));
     {const e=J.T3().camera.matrixWorld.elements,l=Math.hypot(e[0],e[2])||1,ax=e[0]/l,az=e[2]/l,F=c.versCam(S,.5);
      [-1,1].forEach(sg=>{const B={x:F.x+ax*sg*1.05,z:F.z+az*sg*1.05},h=R(2.2,2.7);
       viv.push(c.ronce(B,{lisse:1,pal:'ygTigeF',haut:h,larg:.9,courbe:sg*.8,dir:[-ax*sg*.25,1,-az*sg*.25],vite:420,life:1e7}));
       [.4,.65,.9].forEach((f,i)=>viv.push(c.add({k:3,pal:i===1?'ygTigeF':'ygTige',x:B.x-ax*sg*(.1+f*.4),y:h*f,z:B.z-az*sg*(.1+f*.4),w:.7,h:.92,an:(i%2?1:-1)*.8,rot:(i%2?1:-1)*.2,flip:R(1,2),croit:260,life:1e7,age:-200-i*80,fin:0,fout:0,a:1})))})}
     // la goutte de sève perle au sol DEVANT l'allié (1,2 m vers la caméra) puis monte lentement (600 ms) jusqu'à
     // hauteur de son cou, au-dessous des textes « RÉGEN » ; rien ne lui tombe dessus
     const H=Math.max(1.3,J.wp(x,1).y*.95),G0=c.versCam(S,1.2);
     const g=c.add({k:9,pal:'ygSeveF',x:G0.x,y:.3,z:G0.z,dx:0,dy:1,dz:0,fixe:1,w:.95,h:1.4,ordre:18,life:1e7,fin:0,fout:0,a:1,L:.3,croit:200,
      f:(q)=>{q.y=.3+(H-.3)*eo(Math.min(1,q.age/600))+Math.sin(q.age*.008)*.05}});
     if(g){viv.push(g);gouttes.push(g);
      // halo doré doux derrière la goutte (comme la lueur de l'icône)
      viv.push(c.add({k:6,pal:'ygLueur',x:g.x,y:g.y,z:g.z,w:1.9,h:1.9,ordre:17,life:1e7,fin:0,fout:0,a:.85,croit:250,
       f:(q)=>{q.x=g.x;q.y=g.y;q.z=g.z;q.a=.75+Math.sin(q.age*.012)*.15}}))}
     // sillage : petites lueurs de sève qui restent derrière la goutte pendant qu'elle monte
     if(g){let lg=0;viv.push(c.emettre(1e7,()=>{const now=performance.now();if(now-lg<(c.low()?160:90)||g.age>650)return;lg=now;
      c.add({opt:1,k:6,pal:'ygSeveF',x:g.x+rs()*.25,y:g.y-.3,z:g.z+rs()*.25,vy:.3,w:.34,h:.34,life:R(380,460),fin:.1,fout:.5,a:1})}))}});
    await J.tw(640,p=>{
     if(Math.random()<(c.low()?.2:.45)){const x=al[Math.floor(Math.random()*al.length)];if(x){const S=c.sol(x);
      c.feuilles({x:S.x+rs()*1.2,y:.3,z:S.z+rs()*1.2},1,{pal:'ygTige',sp:.4,up:1.4,grav:.4,taille:.75,life:900})}}
     if(p>.4&&!fait){fait=true;ap();
      al.forEach(x=>{const S=c.sol(x);
       c.onde(S,.4,2.4,{doux:true,pal:'pollen',life:850});
       c.onde(S,.3,1.7,{doux:true,pal:'ygSeveF',life:750});
       c.pollen({x:S.x,y:.4,z:S.z},c.n2(3,5),{pal:'ygSeve',etale:1.3,vy:.6,vie:1.2,taille:1.2});
       c.pollen({x:S.x,y:.8,z:S.z},c.n2(2,3),{pal:'pollen',etale:1.5,vy:.7,vie:1.2,taille:1.1})});
      // la goutte éclate doucement en lueurs vert-or qui montent
      gouttes.forEach(g=>{c.pollen({x:g.x,y:g.y,z:g.z},c.n2(2,3),{pal:'ygSeveF',etale:.5,vy:.7,vie:.9,taille:1.2})})}
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},180);
   }finally{if(!fait)ap();J.pose(u,{r:0,l:0,b:0},100);
    gouttes.forEach(g=>{c.pollen({x:g.x,y:g.y,z:g.z},c.n2(1,2),{pal:'ygSeve',etale:.3,vy:.5,vie:.7})});
    range(viv,320)}
  },

  /* Printemps éternel (grand soin + DÉF+ à tous les alliés) : derrière le centre de son camp un grand cerisier sort de
     terre (tronc épais et effilé, deux branches) et fleurit d'un coup (couronne de fleurs roses), des pétales tombent en
     planant sur tout le camp, la mousse fleurit au pied de chacun ; à l'effet, anneaux doux et pollen doré qui montent
     lentement ; rien n'est lancé sur les alliés */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,al=amis(J,u);
   const viv=[];let fait=false;
   try{
    await J.pose(u,{r:-.5,l:-.5,b:-.25},200);
    const Z=c.zone(al.length?al:[u]);
    // derrière son camp et sur son côté extérieur (loin de l'adversaire) : l'arbre de tout le camp, sans jamais passer
    // derrière les étiquettes des alliés du rang arrière
    const C=placeArbre(c,J,u,al.length?al:[u],1.6,2);
    const HT=5.6;
    viv.push(c.mousse(C,2.4,{pal:'mousse',life:1e7,vite:300,fleurs:1.4}));
    viv.push(c.tronc(C,{pal:'ygEcorce',haut:HT,larg:4.5,conique:.7,vite:240,life:1e7}));
    {const e=J.T3().camera.matrixWorld.elements,l=Math.hypot(e[0],e[2])||1,ax=e[0]/l,az=e[2]/l;
     [-1,1].forEach(sg=>viv.push(c.ronce({x:C.x+ax*sg*.3,y:HT*.55,z:C.z+az*sg*.3},{lisse:1,pal:'ygEcorce',haut:2.6,larg:1.2,courbe:-sg*.5,dir:[ax*sg*1.1,1,az*sg*1.1],vite:260,life:1e7,age:-120})))}
    viv.push(...c.racines(C,c.n2(3,4),1.4,{pal:'ygEcorce',long:2.6,haut:1,vite:240,life:1e7}));
    // couronne : grosses fleurs de cerisier en dôme au sommet (elles s'ouvrent l'une après l'autre)
    // feuillage rose en nuages (comme la couronne de l'icône), puis les fleurs par-dessus
    const NC=c.n2(5,8);
    for(let i=0;i<NC;i++){const a=i/NC*6.283+R(-.3,.3),rr=i===0?0:R(1.2,2.4);
     viv.push(c.add({k:13,pal:'ygCanopee',x:C.x+Math.cos(a)*rr*1.25,y:HT+.4+R(-.2,.9)-rr*.25,z:C.z+Math.sin(a)*rr*.6,w:R(3,3.8),h:R(2.6,3.2),life:1e7,fin:0,fout:0,a:1,croit:280,age:-R(0,120),ordre:4}))}
    const NF=c.n2(9,14);
    for(let i=0;i<NF;i++){const a=i/NF*6.283+R(-.2,.2),rr=i%4===0?R(0,.6):R(1,2.8),hy=HT+.4+R(-.4,1.3)-rr*.3;
     viv.push(c.fleur({x:C.x+Math.cos(a)*rr*1.2,y:hy,z:C.z+Math.sin(a)*rr*.6},R(2.6,3.5),{pal:'ygSakura',ouvre:280,life:1e7,age:-R(60,240),rot:R(-.3,.3)}))}
    al.forEach(x=>{const S=c.sol(x);viv.push(c.mousse(S,1.35,{pal:'mousse',life:1e7,vite:380,fleurs:1.4,a:.85}))});
    let lt=0;
    await J.tw(640,p=>{
     const now=performance.now();
     if(now-lt>(c.low()?90:45)){lt=now;
      // pétales qui tombent en planant sur le camp
      const ct=Math.random()<.4;c.add({opt:1,k:4,pal:'ygPetale',x:ct?C.x+rs()*3:Z.cx+rs()*Z.rx*2,y:ct?HT+R(-.5,.8):R(3,4.6),z:ct?C.z+rs()*1.5:Z.cz+rs()*Z.rz*1.6,vx:R(-.4,.4),vy:-R(.6,1.1),vz:rs()*.4,sway:1.4,drag:.6,
       w:.55,h:.72,an:R(0,6),rot:R(-4,4),flip:R(3,6),life:R(1000,1400),fin:.08,fout:.4,a:1})}
     if(p>.4&&!fait){fait=true;ap();
      al.forEach(x=>{const S=c.sol(x);
       c.onde(S,.4,2,{doux:true,pal:'ygSakura',life:850});
       c.pollen({x:S.x,y:.4,z:S.z},c.n2(4,7),{pal:'ygLueur',etale:1.3,vy:.6,vie:1.3,taille:1.15})})}
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},180);
   }finally{if(!fait)ap();J.pose(u,{r:0,l:0,b:0},100);range(viv,360)}
  },

  /* Printemps éternel (cinématique longue) : des fleurs de cerisier s'ouvrent en cercle autour d'Yggra, la mousse
     fleurit, des pétales tournent autour d'elle en montant (1300 ms comme l'attente d'origine) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();
   c.mousse({x:P.x,z:P.z},3,{pal:'mousse',life:1500,vite:700,fleurs:1.5});
   const n=c.n2(4,6);
   for(let i=0;i<n;i++){const a=i/n*6.283;c.fleur({x:P.x+Math.cos(a)*2.6,y:.7,z:P.z+Math.sin(a)*2.6},1.3,{pal:'ygSakura',ouvre:500,life:1400,age:-i*90})}
   c.orbite(()=>J.wp(u,1.2),c.n2(6,10),1300,{forme:'petale',pal:'ygPetale',r0:3,in:.6,rise:1.8,tours:1.6,taille:1.4});
   c.emettre(1300,()=>{if(Math.random()<(c.low()?.12:.25))c.pollen({x:P.x+rs()*3,y:.3,z:P.z+rs()*3},1,{pal:'ygLueur',vy:.8,vie:1})});
   await J.wait(1300);
  }
 });
})();

/* ===== nature_sylvaris.js ===== */
/* Sylvaris (Venin de la canopée, empoisonneur, vert très sombre, vert acide, violet) : version « détail » (15/12) avec les
   couches en volume du moteur (crocs 3D courbes, mâchoires, gousses de spores 3D, vrilles violettes 3D, gouttes de venin 3D),
   nuages doux, venin au sol, halos, grains. Rien n'est ajouté au moteur : tout est composé avec NatureMoteur.
   Minutages recopiés des animations d'origine (inchangés depuis la v129, affichage seulement) :
     - Morsure verte (basic)  : A.bite (runTo 340, pose 130, jaw, tw 90 easeIn, dégâts, tw 140 retour)
     - Spores (special)       : faceTo, montée 440 easeOut, chute 250 easeIn, dégâts, tw 680 lin
     - Curée (ult)            : faceTo, montée 360 easeOut, tw 840 lin dégâts à p>.38, descente 240 easeIn
     - Curée (cinéma)         : pas de SIG.sylvaris : defCharge (attente 1300 ms)
   Placement : grands éléments DERRIÈRE la cible ou sur ses côtés (c.derriere / c.cote), jamais côté caméra ;
   décalques ≤ 2,2 ; rien de haut au-dessus des têtes (étiquettes du rang arrière). */
(()=>{
 if(!window.NatureMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 const lisse=e=>e*e*(3-2*e);
 const range=(c,l,ms)=>c.ranger(l.filter(Boolean),ms);
 const CH=new WeakMap();
 function cadres(){try{return[...document.querySelectorAll('.lb')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect())}catch(e){return[]}}
 function surEtiquette(J,L,x,y,z,mg){if(!L.length||!window.THREE)return false;
  const cam=J.T3().camera,V=new THREE.Vector3(x,y,z).project(cam);if(V.z>1)return false;
  const sx=(V.x+1)/2*innerWidth,sy=(1-V.y)/2*innerHeight;mg=mg||12;
  return L.some(r=>sx>r.left-mg&&sx<r.right+mg&&sy>r.top-mg&&sy<r.bottom+mg)}
 function ecran(J){const e=J.T3().camera.matrixWorld.elements;return{r:[e[0],e[1],e[2]],h:[e[4],e[5],e[6]]}}
 const nrm=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l]};
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 // angle « an » du tube pour que sa courbure (axe x local) parte vers la direction monde b (perpendiculaire à l'axe d)
 function anPour(d,b){
  const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(d[0],d[1],d[2]));
  const v=new THREE.Vector3(b[0],b[1],b[2]).applyQuaternion(q.invert());return Math.atan2(-v.z,v.x);
 }
 /* croc courbe en volume dont la POINTE arrive en Tp : base B, courbure k vers la direction monde bend.
    Renvoie le tube (vol) ; o : r0, pal, glow, vite, life, retire, reel, vrai, age, fond, opt */
 function croc(c,B,Tp,o){
  const D=[Tp.x-B.x,Tp.y-B.y,Tp.z-B.z],Ln=Math.hypot(D[0],D[1],D[2])||1,e=[D[0]/Ln,D[1]/Ln,D[2]/Ln],k=o.k===undefined?.32:o.k;
  let b=o.bend||[0,1,0];const pe=dot(b,e);b=nrm([b[0]-e[0]*pe,b[1]-e[1]*pe,b[2]-e[2]*pe]);
  const s=Math.sqrt(1+k*k),d=[(e[0]-k*b[0])/s,(e[1]-k*b[1])/s,(e[2]-k*b[2])/s],b2=[(b[0]+k*e[0])/s,(b[1]+k*e[1])/s,(b[2]+k*e[2])/s];
  const r=c.tige3d({x:B.x,y:B.y,z:B.z},{dir:d,an:anPour(d,b2),long:Ln/s,r0:o.r0||.14,r1:0,courbe:[k,0],ondule:0,pal:o.pal,glow:o.glow||0,
   vite:o.vite||160,life:o.life||1e7,retire:o.retire===undefined?200:o.retire,reel:o.reel,vrai:o.vrai,ombre:o.ombre||0,fond:o.fond,opt:o.opt,extra:o.extra,
   epines:o.epines||0,palEpine:o.palEpine,longEpine:o.longEpine});
  if(o.tout&&r.tube)r.tube._tout=r.tout;
  return r.tube;
 }
 // repositionne un croc déjà créé (base B, pointe Tp, courbure k vers bend) : pour l'animer image par image
 function placeCroc(q,B,Tp,k,bend){if(!q)return;
  const D=[Tp.x-B.x,Tp.y-B.y,Tp.z-B.z],Ln=Math.hypot(D[0],D[1],D[2])||1,e=[D[0]/Ln,D[1]/Ln,D[2]/Ln];
  let b=bend;const pe=dot(b,e);b=nrm([b[0]-e[0]*pe,b[1]-e[1]*pe,b[2]-e[2]*pe]);
  const s=Math.sqrt(1+k*k),d=[(e[0]-k*b[0])/s,(e[1]-k*b[1])/s,(e[2]-k*b[2])/s],b2=[(b[0]+k*e[0])/s,(b[1]+k*e[1])/s,(b[2]+k*e[2])/s];
  q.x=B.x;q.y=B.y;q.z=B.z;q.dx=d[0];q.dy=d[1];q.dz=d[2];q.an=anPour(d,b2);q.sy=Ln/s;q.bx=k;q.bz=0}
 // déplace un groupe d'objets (chacun garde son décalage par rapport à l'origine du groupe)
 function groupe(items,O){const g={items:items.filter(Boolean),O:{x:O.x,y:O.y,z:O.z}};g.items.forEach(q=>{q._o=[q.x-O.x,q.y-O.y,q.z-O.z]});
  g.mv=(x,y,z)=>{g.items.forEach(q=>{if(q._o){q.x=x+q._o[0];q.y=y+q._o[1];q.z=z+q._o[2]}})};return g}
 /* étoile en TEMPS RÉEL (éclaboussure de l'icône de la Curée) : n gouttes lancées depuis F dans le plan de l'écran,
    freinées, gravité, étirées dans le sens de leur vitesse, fondu sur la fin */
 function etoile(c,F,n,o){
  const E=ecran(c.jeu),res=[];let t0=0;
  for(let i=0;i<n;i++){const an=i/n*6.283+R(-.18,.18),v=R(o.v0,o.v1),sa=Math.sin(an),cx=Math.cos(an),cy=sa<0?sa*(o.bas===undefined?.6:o.bas):(sa+.25)*(o.haut===undefined?1:o.haut);
   const ux=E.r[0]*cx+E.h[0]*cy,uy=E.r[1]*cx+E.h[1]*cy,uz=E.r[2]*cx+E.h[2]*cy,Tm=o.T*R(.85,1.1),g=o.grav||0;
   const q=c.add({k:o.k||9,pal:o.pal(i),x:F.x,y:F.y,z:F.z,dx:ux,dy:uy,dz:uz,w:R(o.w0,o.w1),h:R(o.h0,o.h1),life:1e7,a:1,opt:i>3?1:0,ordre:o.ordre||15,
    f:(p)=>{if(!t0)t0=performance.now();const t=(performance.now()-t0)/1000;if(t>=Tm){p.a=0;p.life=p.age+1;return}
     const fr=o.frein===undefined?.8:o.frein,d=v*(t-t*t/(2*Tm)*fr),dy=.5*g*t*t;p.x=F.x+ux*d;p.y=F.y+uy*d-dy;p.z=F.z+uz*d;
     const vv=v*(1-t/Tm*fr);p.dx=ux*vv;p.dy=uy*vv-g*t;p.dz=uz*vv;
     const k=t/Tm;p.a=k>.5?Math.max(0,1-(k-.5)/.5):1;if(o.garde&&surEtiquette(o.garde,cadresC(),p.x,p.y,p.z,14))p.a=0}});
   if(q)res.push(q)}
  return res;
 }
 // gerbe d'éclaboussure EN VOLUME (couronne de jets de venin, comme l'icône) : n jets partis de F dans le plan de l'écran
 // (moitié haute et côtés, jamais vers le bas ni vers la caméra), qui retombent un peu ; nés et éteints en temps réel
 function gerbe3d(c,F,n,o){const E=ecran(c.jeu),r=[],L0=o.long||.9;
  const cam=c.jeu.T3().camera.position,bv=nrm([F.x-cam.x,0,F.z-cam.z]);
  for(let i=0;i<n;i++){const a=-.35+(Math.PI+.7)*(n>1?i/(n-1):.5)+R(-.12,.12),ca=Math.cos(a),sa=Math.sin(a);
   const d=nrm([E.r[0]*ca+bv[0]*.35,Math.max(.05,sa)*1+E.r[1]*ca,E.r[2]*ca+bv[2]*.35]),L=L0*R(.7,1.25)*(.75+.25*sa);
   const t=c.tige3d({x:F.x,y:F.y,z:F.z},{dir:d,an:anPour(d,[0,-1,0]),long:L,r0:(o.r0||.08)*R(.8,1.2),r1:.018,courbe:[o.chute===undefined?.45:o.chute,0],ondule:.15,pal:o.pal,glow:o.glow===undefined?.8:o.glow,
    vite:o.vite||110,vrai:1,life:(o.vie||420)*R(.85,1.15),retire:o.retire||220,ombre:0,opt:i>2?1:0});
   if(t.tube)r.push(t.tube)}
  return r;
 }
 // gouttes de venin EN VOLUME (petits bulbes luisants) projetées en temps réel, qui retombent et s'écrasent au sol
 function gouttes3d(c,P,n,o){const r=[];
  for(let i=0;i<n;i++){const a=R(0,6.283),sp=(o.sp||2.5)*R(.5,1.1),cam=c.jeu.T3().camera.position,vx=P.x-cam.x,vz=P.z-cam.z,l=Math.hypot(vx,vz)||1;
   // pas vers la caméra : la composante qui va vers elle est retournée
   let dx=Math.cos(a),dz=Math.sin(a);const dp=dx*vx/l+dz*vz/l;if(dp<0){dx-=2*dp*vx/l;dz-=2*dp*vz/l}
   const s=(o.taille||.2)*R(.7,1.3);
   r.push(c.bulbe3d({x:P.x,y:P.y,z:P.z},s,{pal:o.pal,glow:o.glow===undefined?.7:o.glow,vite:60,vrai:1,life:(o.vie||650)*R(.8,1.2),retire:160,ombre:0,cotes:.2,opt:i>1?1:0,
    extra:{vx:dx*sp,vy:(o.up||2.2)*R(.6,1.2),vz:dz*sp,grav:o.grav||9,sol:.04,drag:.6,rx:R(0,6),ry:R(0,6),rz:R(0,6),spin:[R(-6,6),R(-4,4),R(-6,6)]}}))}
  return r.filter(Boolean);
 }
 // lueur additive qui suit un tube (aux fractions ts de sa longueur), avancée vers la caméra pour ne pas être cachée par lui
 function lueur(c,q,ts,sc,pal,a,viv){if(!q)return;const cam=c.jeu.T3().camera.position;
  ts.forEach(t=>{const h=c.halo({x:q.x,y:q.y,z:q.z},sc,{pal,a,life:1e7,opt:1,suit:()=>{const P=c.tubePt(q,t),vx=cam.x-P.x,vy=cam.y-P.y,vz=cam.z-P.z,l=Math.hypot(vx,vy,vz)||1,d=P.r+.12;
   return{x:P.x+vx/l*d,y:P.y+vy/l*d,z:P.z+vz/l*d}}});if(h){h._suit=q;viv.push(h)}})}
 // les lueurs disparaissent avec leur tube
 // correction 2 : les bouffées d'un nuage restent translucides (0,35) sous 0,8 m (le bas du corps de la cible reste lisible)
 const bas08=(l,T,J)=>l.forEach(q=>{const f0=q.f;q.f=(q2,ph,s)=>{f0(q2,ph,s);if(q2.y<.8)q2.a=Math.min(q2.a,T&&performance.now()-T>250?.25:.35);
  // correction 3 : garde des étiquettes (bouffée qui monte sur celle du rang arrière : effacée presque)
  if(J&&surEtiquette(J,cadresC(),q2.x,q2.y+(q2.h||0)*.35,q2.z,16))q2.a=Math.min(q2.a,.1)}});
 const finLueurs=(viv)=>viv.forEach(h=>{if(h&&h._suit&&(h._suit._mort||h._suit.life-h._suit.age<260)){h.life=Math.min(h.life,h.age+1)}});

 let _Lc=[],_Lt=0;const cadresC=()=>{const nw=performance.now();if(nw-_Lt>120){_Lt=nw;_Lc=cadres()}return _Lc};
 NatureMoteur.dragon('sylvaris',{
  pal:'syVenin',
  teintes:{
   syVenin:['#0a2006','#4ec81a','#c6ff78','#f4ffd8'],       // venin vert acide
   syCroc:['#0e2a08','#7ae03a','#e6ffb8','#ffffff'],         // croc vert pâle à pointe claire
   syCrocUni:['#4aac1a','#b0ff52','#f0ffd0','#ffffff'],      // croc de venin (le côté à l'ombre reste vert moyen)
   syCrocG:['#46a418','#a8ff4a','#eeffc8','#ffffff'],        // grand croc
   syBouffee:['#0c2a06','#4a9e1c','#a6e860','#e8ffc8'],      // (gardée pour compatibilité)
   syViolet:['#1e0830','#8a36c8','#d8a2ff','#f6e8ff'],       // venin violet (gouttes plates)
   syNuage:['#0c2a06','#58b424','#b8f070','#e8ffc8'],        // nuage de spores vert acide
   syVrille:['#2a0c48','#9a48dc','#e6c0ff','#f8ecff'],       // vrilles violettes
   sySpore:['#140a20','#4a8a1a','#a8f05a','#c77dff'],        // spore verte à lueur violette
   syGousse:['#1c4a0c','#4ca61c','#b4f06a','#e4ff9a'],       // gousse de spores (côtes sombres, bout lumineux)
   syGencive:['#4a1a66','#8a3cba','#d09af4','#e8c0ff'],      // venin violet en volume (gerbe, gouttes)
   syFlaque:['#0a1a04','#2c6a12','#a0e850','#e0ffa0'],       // venin vert qui bouillonne au sol
   syFlaqueV:['#14061e','#5a1e86','#c78af0','#f0d8ff'],      // venin violet au sol
   syMarque:['#1a0628','#7a2cb8','#d090ff','#c77dff'],       // marque de la proie (halo violet)
   syGaz:['#14061e','#5a2a82','#b07ad8','#e6c8ff'],          // volutes violettes
   syMyc:['#0c1a06','#2a5a16','#8ad04a','#c6ff78'],          // filaments de venin au sol
   syOr:['#0c2a06','#7ae03a','#e8ffb0','#ffffff'],           // lueur vert acide (halo, grains)
   syMach:['#0e1a08','#2c4a1c','#5e8a34','#5e8a34'],         // mâchoire sombre écailleuse (vert très sombre)
   syCrocC:['#0e2a08','#5ec424','#d8ffa0','#ffffff'],        // croc à fort contraste : ombre vert très sombre, pointe blanche
   syGrandCroc:['#0e2a08','#46b41a','#d4ff96','#ffffff'],    // grande mandibule (correction 1)
   syJet:['#2a0a40','#9a3ce0','#e8b8ff','#f6e2ff'],          // jets de venin violet en volume, plus clairs
   // correction 2
   syMand:['#3e8a1a','#b0f05a','#f0ffc8','#ffffff'],         // grandes mandibules : vert clair, ombre très sombre, pointe blanche
   syGoutte:['#1e5a06','#8cf03a','#e4ffb0','#f6ffe0'],       // gouttes de venin vert vif lumineuses
   syGoutteV:['#2e0a48','#c070ff','#f0d0ff','#ffffff'],      // (gardée pour compatibilité : n'est plus utilisée)
   // correction 4 : violet SATURÉ sans blanc, pointes vert clair, gouttes de la Morsure
   syEclat:['#3a0a5a','#a030ff','#e070ff','#e070ff'],        // gouttes plates, onde (liseré sombre)
   syLangue:['#3a0a5a','#a030ff','#e070ff','#e070ff'],       // langues, jets, gouttes et pétales de venin en volume (auto-éclairés)
   syPointe:['#1e5a0c','#8ce048','#c8f77a','#f0ffc0'],       // grandes pointes vert clair plantées au coup
   syGazS:['#14061e','#6a22a0','#a858e0','#d090ff'],         // volutes violettes plus saturées
   syGoutte2:['#1a4010','#8cf02c','#c0ff6a','#a8ff48']       // gouttes de venin de la Morsure (liseré sombre)
  },

  /* Morsure verte : il court en bavant du venin ; pendant sa course deux grandes mandibules vert clair (pointe blanche,
     gencive sombre) sortent du sol sur les côtés de la cible, s'ouvrent en perlant du venin vert vif, et claquent l'une vers
     l'autre au moment du coup ; deux ou trois petits crocs sortent du sol derrière ses pattes, une flaque verte qui bouillonne ; au coup : gerbe de venin 3D, gouttes 3D
     luisantes, grains à traînée, flaque et filaments de venin, gaz violet derrière, la cible verdit ; les crocs se dissolvent */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;let fait=false;const viv=[];
   const bave=c.emettre(560,()=>{if(Math.random()<(c.low()?.2:.45)){const M=J.mouthP(u);
    c.seve(M,1,{pal:'syVenin',sp:.3,up:.2,grav:9,taille:1.1,life:500});
    if(c.qual()&&Math.random()<.5)c.grains(M,1,{pal:'syOr',sp:.3,up:.1,grav:3,vie:450,trainee:1})}});
   let mach=null,ferme=null,perle=null,jeu=null,lache=null;
   try{
    // correction 2 : deux grandes mandibules vert clair sortent du sol sur les CÔTÉS de la cible (±0,75, recul 0,3) pendant la
    // course, s'ouvrent en bavant, puis claquent au moment des dégâts (pointes refermées contre ses flancs : au-dessus de sa tête il y a les étiquettes du rang arrière)
    const sc=(c.big?1.25:1),scm=sc*(innerWidth<900?1.2:1),Er=ecran(J).r,ax=nrm([Er[0],0,Er[2]]),S0=c.sol(t),L=cadres();
    const D1=c.derriere(S0,1),bk=[D1.x-S0.x,0,D1.z-S0.z],W0=J.wp(t,1.05);
    const pr=J.runTo(u,J.near(u,t,2.9),340);
    // correction 4 : grosses gouttes de venin vert vif (0,35, liseré sombre, auto-éclairées) qui tombent DEVANT les crocs, sur les
    // côtés de la cible (son corps ne les cache plus) ; 450 ms ; jamais sur une étiquette
    const venin=(n,ret)=>{[-1,1].forEach(s2=>{for(let i=0;i<n;i++){const lx=s2*R(.95,1.3)*scm,av=R(.3,.55),s=.35*scm*R(.85,1.15);
      const P0={x:S0.x+ax[0]*lx-bk[0]*av,y:R(1.15,1.7)*sc,z:S0.z+ax[2]*lx-bk[2]*av};
      const g=c.bulbe3d(P0,s,{pal:'syGoutte2',glow:1.6,vite:50,vrai:1,life:450,retire:110,ombre:0,cotes:.15,opt:i?1:0,
       extra:{an:0,age:-(ret||0)-i*50,vx:ax[0]*s2*R(.2,.6),vy:R(.4,1.1),vz:ax[2]*s2*R(.2,.6),grav:14,sol:.05}});
      if(g){const f0=g.f;g.f=(q,ph,e)=>{if(f0)f0(q,ph,e);if(surEtiquette(J,cadresC(),q.x,q.y+.15,q.z,14)){q.dis=1;q.a=0;q._cache=1}else if(q._cache){q.dis=0;q.a=1;q._cache=0}}}}})};   // (vie finie de 450 ms : pas dans viv, le rangement de fin d'attaque les couperait)
    // assez hautes et écartées pour dépasser la silhouette de la cible (sinon son corps les cache) ; abaissées près d'une étiquette
    const mand=[],Mb=[];let hTop=3.0*scm,hF=W0.y+.9*sc;
    while(hTop>1.4&&[-1,1].some(s2=>surEtiquette(J,L,S0.x+ax[0]*s2*1.6*scm,hTop+.2,S0.z+ax[2]*s2*1.6*scm,22)))hTop*=.92;
    while(hF>W0.y+.2&&surEtiquette(J,L,W0.x,hF+.25,W0.z,22))hF-=.15;
    const ouv=(q,B,k)=>{const s2=q._s2,o={x:B.x+ax[0]*s2*.5*scm+bk[0]*.1,y:hTop,z:B.z+ax[2]*s2*.5*scm+bk[2]*.1},
      f={x:W0.x+ax[0]*s2*.72*scm+bk[0]*.3,y:hF,z:W0.z+ax[2]*s2*.72*scm+bk[2]*.3};
     placeCroc(q,B,{x:o.x+(f.x-o.x)*k,y:o.y+(f.y-o.y)*k,z:o.z+(f.z-o.z)*k},.6+.45*k,[-ax[0]*s2,-.4*k,-ax[2]*s2])};
    [-1,1].forEach(s2=>{const B={x:S0.x+ax[0]*s2*1.1*scm+bk[0]*.3,y:-.1,z:S0.z+ax[2]*s2*1.1*scm+bk[2]*.3};
     const q=croc(c,B,{x:B.x+ax[0]*s2*.5*scm,y:hTop,z:B.z+ax[2]*s2*.5*scm},{r0:.32*scm,k:.6,bend:[-ax[0]*s2,0,-ax[2]*s2],pal:'syPointe',glow:1.7,vite:190,reel:1,retire:180,ombre:.6,   // (correction 4 : vert clair auto-éclairé dès la sortie)
      
      epines:c.qual()?4:2,palEpine:'syCrocC',longEpine:.2*scm,tout:1,extra:{age:-110}});
     if(q){q._s2=s2;mand.push(q);Mb.push(B);viv.push(...(q._tout||[q]));ouv(q,B,0);
      // gencive sombre au pied (le bout coupé du tube ne se voit pas) et venin au sol
      viv.push(c.bulbe3d({x:B.x,y:-.04,z:B.z},.5*scm,{pal:'syGencive',glow:.3,vite:160,reel:1,life:1e7,retire:180,ombre:0,cotes:.6,extra:{age:-110,sy:.3*scm}}));
      viv.push(c.decal({x:B.x,z:B.z},.55*scm,{type:'flaque',pal:'syFlaque',vite:200,life:1e7,lueur:.8,couche:1,reel:1,age:-110}))}});
    mand.forEach(q=>lueur(c,q,[.55,.92],.9*scm,'syOr',.55,viv));
    let tF=0,tH=0;const T0=performance.now();
    jeu=c.emettre(2400,()=>{const nw=performance.now();if(tH)return;
     mand.forEach((q,i)=>{let k;if(!tF)k=-.12*Math.min(1,(nw-T0)/300)-.04*Math.sin((nw-T0)*.02);else{const e=Math.min(1,(nw-tF)/90);k=-.16+1.16*e*e}ouv(q,Mb[i],k)})});
    // le venin perle aux pointes des mandibules ouvertes
    perle=c.emettre(900,()=>{finLueurs(viv);if(tH)return;if(Math.random()<(c.qual()?.35:.18)){const q=mand[Math.random()<.5?0:1];if(!q||q.age<120)return;const P=c.tubePt(q,.98);
     viv.push(...gouttes3d(c,P,1,{pal:'syGoutte',sp:.2,up:.1,taille:.11*scm,vie:480,grav:8,glow:1}))}});
    await pr;
    // correction 3 : à 80 ms de la pose (≈ −140 ms avant les dégâts) les mandibules lâchent de grosses gouttes de venin vert vif
    // lumineuses à traînée (avant le flash blanc du jeu, qui couvre le moment du coup)
    {const Tp0=performance.now();let lach=0;lache=c.emettre(400,()=>{if(lach||performance.now()-Tp0<80)return;lach=1;
     mand.forEach(q=>{if(!q||q._mort)return;const P=c.tubePt(q,.97);
      c.grains(P,c.nq(3,6),{pal:'syGoutte2',sp:.9,up:.8,grav:5,vie:480,trainee:1,vrai:1,taille:1.4});
      c.halo(P,.9*scm,{pal:'syOr',a:.5,life:240,vrai:1,fin:.05,fout:.7})});
     venin(c.nq(1,2),0)})}
    await J.pose(u,{b:-.35},130);J.jaw(u,1);
    const Ch=c.versCam(S0,.35),Cb=c.derriere(S0,.35),larg=1.45*sc,its=[];
    const Jp={x:S0.x,y:2.7*sc,z:S0.z};
    // rangée du bas : petits crocs sortis du sol DERRIÈRE les pattes, qui montent en 130 ms (temps réel)
    [[-.36,1],[.36,1],[0,c.qual()?.8:0]].forEach(([o,g])=>{if(!g)return;
     const B={x:Cb.x+ax[0]*o*larg,y:-.05,z:Cb.z+ax[2]*o*larg},Lc=1.05*g*sc,Tp={x:B.x-ax[0]*o*.25,y:Lc,z:B.z-ax[2]*o*.25};
     const q=croc(c,B,Tp,{r0:.18*g*sc,k:.28,bend:[-ax[0]*(Math.sign(o)||1),0,-ax[2]*(Math.sign(o)||1)],pal:'syMand',glow:.9,vite:80,reel:1,retire:180});
     if(q)its.push(q)});
    mach=groupe(its,Jp);viv.push(...mach.items);
    viv.push(c.decal(S0,1.15*sc,{type:'flaque',pal:'syFlaque',vite:120,life:1e7,lueur:.8,couche:2,reel:1}));
    const ecart=.7*sc,t0=performance.now();
    mach.items.forEach(q=>{q._s=-1});
    ferme=c.emettre(400,()=>{const k=Math.min(1,(performance.now()-t0)/130),g=(1-k*k*k)*ecart;mach.items.forEach(q=>{if(q._o)q.y=Jp.y+q._o[1]+q._s*g})});
    const a=J.upos(u).clone(),b=J.near(u,t,2.1);
    tF=performance.now();
    mand.forEach(q=>{q.pal=c.P.syPointe;(q._tout||[q]).forEach(z=>{z.glow=z===q?1.7:1.5})});mach.items.forEach(q=>{q.pal=c.P.syPointe;q.glow=1.7});
    await J.tw(90,p=>{J.upos(u).lerpVectors(a,b,p);u.m.body.rotation.x=-.35+.95*p},J.easeIn);
    J.jaw(u,0);J.shake(170);fait=true;ap();
    tH=performance.now();
    mand.forEach((q,i)=>{ouv(q,Mb[i],1);const P=c.tubePt(q,.98);
     c.halo(P,1.1*scm,{pal:'syOr',a:.5,life:260,vrai:1,fin:.03,fout:.8});
     (q._tout||[q]).forEach(z=>{z.retire=200;z.life=Math.min(z.life,z.age+560)})});
    const W=J.wp(t,1.05),S=c.sol(t),Bk=c.derriere(t,.55),Jm={x:Ch.x,y:1.35*sc,z:Ch.z};
    venin(c.nq(2,3),0);
    c.halo(Jm,2.4,{pal:'syOr',a:.8,life:300,vrai:1,fin:.03,fout:.8});
    c.teinteCible(t,'syVenin',{life:260,a:.6});
    viv.push(...gerbe3d(c,{x:Jm.x,y:Jm.y+.15,z:Jm.z},c.nq(4,7),{pal:'syCrocUni',long:.85*sc,r0:.08*sc,vie:380}));
    viv.push(...gouttes3d(c,Jm,c.nq(3,6),{pal:'syVenin',sp:2.4,up:2.4,taille:.2*sc,vie:620}));
    c.grains(Jm,c.nq(7,14),{pal:'syOr',sp:3.4,up:2.4,grav:4,vie:520,trainee:1,vrai:1});
    c.decal(S,1.35*sc,{type:'flaque',pal:'syFlaque',vite:160,life:900,lueur:1,vrai:1,couche:3});
    c.decal(S,1.45*sc,{pal:'syMyc',vite:220,life:950,lueur:.7,vrai:1,couche:1});
    c.nuage({x:Bk.x,y:.55,z:Bk.z},.75,{pal:'syGaz',gaz:1,n:c.nq(2,4),haut:.5,taille:.8,life:620,a:.75,monte:.5,vrai:1});
    c.grains({x:W.x,y:W.y,z:W.z},c.nq(4,9),{pal:'sySpore',spore:1,sp:1.6,up:.9,grav:.4,drag:1.3,vie:750,sway:1,vrai:1});
    await J.tw(140,p=>J.upos(u).lerpVectors(b,a,p));
   }finally{if(!fait)ap();J.jaw(u,0);[bave,ferme,perle,jeu,lache].forEach(e=>{if(e)e.life=Math.min(e.life,e.age+1)});range(c,viv,200)}
  },

  /* Spores : Sylvaris bondit ; autour de chaque adversaire, sur un tapis de venin, une grosse gousse de spores en volume
     (côtes sombres, bout lumineux) sort de terre sur un côté et de petites sur l'autre, deux vrilles violettes épineuses se
     dressent derrière lui ; les gousses palpitent et soufflent des spores. Il retombe : les gousses gonflent et éclatent,
     un épais nuage vert acide roule derrière chaque cible, des volutes violettes rampent sur les côtés, les vrilles
     claquent, pluie de spores fines, halo au sol, la cible verdit ; puis le nuage monte, les vrilles rentrent en terre */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,fs=J.foes(u).filter(x=>!x.dead);
   const one=t&&!t.dead;const T=one?J.upos(t).clone():J.center(u).clone();
   const restore=c.mood('#1e4a12',.55,.5);
   const oPos=m.outer.position.clone();
   const viv=[],gousses=[],vrilles=[];let fait=false;const L=cadres();
   try{
    await J.faceTo(u,T);
    m.fly=1;const hSky=6.2;
    J.pose(u,{b:-.45,r:-1.25,l:-1.25},380);
    const sc=c.big?1.2:1;
    fs.forEach((x,ix)=>{const S=c.sol(x),sg=ix%2?-1:1;
     viv.push(c.decal(S,1.7*sc,{pal:'syMyc',vite:380,life:1e7,lueur:.7,couche:ix%3,reel:1}));
     viv.push(c.decal(S,1.05*sc,{type:'flaque',pal:'syFlaque',vite:420,life:1e7,lueur:.7,couche:(ix+1)%3,reel:1}));
     // grosse gousse sur un côté, une ou deux petites de l'autre côté et derrière
     const pods=[[c.derriere(c.cote(x,sg,1.1*sc),.3),1.15],[c.derriere(c.cote(x,-sg,1.0*sc),.45),.6]];
     if(c.qual())pods.push([c.derriere(x,.9,-sg*.45),.72]);
     pods.forEach(([P,s0],i)=>{const s=s0*sc*R(.92,1.08);
      const out=c.cote({x:0,z:0},i?-sg:sg,1);
      const g=c.bulbe3d(P,s,{pal:'syGousse',glow:.6,vite:300,reel:1,life:1e7,retire:200,cotes:1,gonfle:.16,freq:R(3,4.5),age:-R(0,140)-i*60,
       extra:{sx:s*.78,sy:s*1.3,sz:s*.78,dx:out.x*R(.15,.3),dy:1,dz:out.z*R(.15,.3)}});
      if(g){g._s=s;gousses.push(g);viv.push(g)}});
     // deux vrilles violettes derrière, sur les côtés, penchées vers l'extérieur
     [-1,1].forEach(s2=>{if(!c.qual()&&s2===sg)return;const P=c.derriere(c.cote(x,s2,.7*sc),.5),out=c.cote({x:0,z:0},s2,1);
      const v=c.tige3d(P,{long:R(1.9,2.3)*sc,r0:.23,r1:.035,dir:[out.x*.5,1,out.z*.5],courbe:[R(-.7,.7),R(-.4,.4)],ondule:.8,pal:'syVrille',glow:.5,vite:420,reel:1,
       life:1e7,retire:220,fond:'rentre',balance:.22,epines:c.qual()?5:2,palEpine:'syVrille',longEpine:.2,extra:{age:-R(60,200)}});
      if(v.tube){vrilles.push(v.tube);viv.push(...v.tout);if(c.qual())lueur(c,v.tube,[.9],.7,'syMarque',.55,viv)}})});
    let lt=0;
    await J.tw(440,p=>{
     m.inner.position.y=hSky*p;
     const nw=performance.now();
     if(nw-lt>(c.qual()?60:120)){lt=nw;
      gousses.forEach(g=>{if(Math.random()<.4&&g.age>0)c.grains({x:g.x,y:g.y+g._s*1.45,z:g.z},1,{pal:'sySpore',spore:1,sp:.3,up:1,grav:-.2,drag:1,vie:650,sway:.7})});
      const g=gousses[Math.floor(Math.random()*gousses.length)];
      if(g&&g.age>0)c.bouffee({x:g.x,y:g.y+g._s*1.4,z:g.z},{pal:'syNuage',taille:R(.35,.5)*g._s,vy:.5,gonfle:1.1,life:R(450,600),a:.65})}
    },J.easeOut);
    J.pose(u,{b:.55,r:.65,l:.65},220);
    await J.tw(250,p=>{
     m.inner.position.y=hSky*(1-p);
     gousses.forEach(g=>{g.gonfle=.16+.55*p*p;g.glow=.6+.4*p});
    },J.easeIn);
    fait=true;ap();
    J.shake(540);
    gousses.forEach(g=>c.eclater(g,{pal:'syOr',n:c.nq(2,5),sp:2.6,up:2.6,grav:3.2,vie:600,ms:110,palNuage:g._s>.8*sc?'syNuage':undefined,vieNuage:300}));
    finLueurs(viv);
    gousses.length=0;
    const Tsp=performance.now();
    fs.forEach((x,ix)=>{const S=c.sol(x),Bk=c.derriere(x,1.05),W=J.wp(x,1),sg=ix%2?-1:1;
     // grand nuage de spores qui monte derrière la cible (plus bas si son sommet toucherait une étiquette)
     // correction 2 : reculé jusqu'à 1,85 (au lieu de 1,45) si le haut du nuage, gonflé, reste hors des étiquettes ; sinon moins
     {let Bn,hb;const tch=(B,h)=>[-1.3,0,1.3].some(l=>{const Q=c.cote(B,l<0?-1:1,Math.abs(l));return surEtiquette(J,L,Q.x,h+1.4,Q.z,20)});
      for(const d of [1.85,1.65,1.45,1.25]){Bn=c.derriere(x,d);hb=1.6;while(hb>1.0&&tch(Bn,hb))hb-=.15;if(!tch(Bn,hb))break}
      bas08(c.nuage({x:Bn.x,y:Math.min(.9,hb-.8),z:Bn.z},1.2*sc,{pal:'syNuage',n:c.nq(6,12),haut:.8,taille:1.45*sc,life:900,roule:1.6,monte:.08,gonfle:.55,a:.92,vrai:1,etal:40,bas:hb-.3}),Tsp,J)}
     [-1,1].forEach(s2=>{const Cs=c.derriere(c.cote(x,s2,1.25*sc),.2);
      bas08(c.nuage({x:Cs.x,y:.2,z:Cs.z},.5,{pal:s2===sg?'syNuage':'syGaz',gaz:s2===sg?0:1,n:c.nq(1,3),haut:.25,taille:.75,life:450,monte:.1,a:.5,bas:.55,vrai:1}),Tsp,J)});
     c.halo({x:S.x,y:.1,z:S.z},3*sc,{sol:1,pal:'syOr',a:.8,life:420,vrai:1,fin:.04,fout:.8});
     c.teinteCible(x,'syVenin',{life:260,a:.55});
     c.grains({x:W.x,y:W.y+.2,z:W.z},c.nq(4,10),{pal:'sySpore',spore:1,sp:2.2,up:1.1,grav:.3,drag:1.3,vie:900,sway:1.2,vrai:1});
     c.grains(Bk,c.nq(3,7),{pal:'syOr',sp:2,up:2.6,grav:2,vie:560,trainee:1,vrai:1,etale:.4});
     J.hopU(x,1.3,540)});
    // les vrilles claquent (elles se tordent d'un coup) puis ondulent
    vrilles.forEach(v=>{v.vrai=1;v.ond=1.5;v.balance=.45;v.bx*=1.6});
    lt=0;
    await J.tw(680,p=>{
     const nw=performance.now();
     if(p<.55&&nw-lt>(c.qual()?75:140)){lt=nw;const x=fs[Math.floor(Math.random()*fs.length)];if(x){const B=c.derriere(x,R(.85,1.15),R(-.9,.9));
      const gz=Math.random()<.3,yb=R(.4,.9);if(!surEtiquette(J,cadresC(),B.x,yb+.9,B.z,24))c.bouffee({x:B.x,y:yb,z:B.z},{pal:gz?'syGaz':'syNuage',gaz:gz?1:0,taille:R(.55,.8),vy:R(.15,.35),gonfle:1.1,life:R(420,540),a:yb<.8?(nw-Tsp>250?.25:.35):.72,vrai:1})}}
     if(p>.55)vrilles.forEach(v=>{if(v&&!v._r){v._r=1;v.retire=240;v.life=Math.min(v.life,v.age+240)}});
    },J.lin);
   }finally{if(!fait)ap();J.jaw(u,0);m.fly=0;m.inner.position.y=0;m.outer.position.copy(oPos);restore();range(c,viv,220)}
  },

  /* Curée : Sylvaris s'élève ; la proie est MARQUÉE : venin violet qui s'étend en fissures lumineuses et bouillonne sous
     elle, halo violet qui pulse au sol, et un piège de crocs courbes en volume (luisants, qui bavent du venin) sort de
     terre derrière elle et sur ses côtés en se penchant vers elle ; un grand croc vert sort d'une volute de venin violet
     sur son flanc, un autre sort du sol de l'autre côté ; tout se referme d'un coup : couronne de jets de venin violet en
     volume, gouttes 3D, grains à traînée, flaque violette qui bouillonne, gaz violet derrière, halo et teinte violette ;
     les grands crocs se retirent en se dissolvant, le piège rentre en terre */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big;
   const one=t&&!t.dead;const tg=one?t:J.foes(u).filter(x=>!x.dead)[0];
   const T=tg?J.upos(tg).clone():J.center(u).clone();
   const restore=c.mood('#2a0e3e',.5,.45);
   const viv=[],cour=[];let fait=false,bave=null;
   try{
    await J.faceTo(u,T);
    m.fly=1;const hSky=big?4.6:3.2;
    J.pose(u,{b:-.36,r:-1.0,l:-1.0},320);
    const S={x:T.x,z:T.z},sc=(big?1.2:1)*(innerWidth<900?1.15:1),L=cadres();
    viv.push(c.decal(S,1.9*sc,{type:'fissures',pal:'syFlaqueV',vite:420,life:1e7,lueur:1,reel:1}));
    viv.push(c.decal(S,1.25*sc,{type:'flaque',pal:'syFlaqueV',vite:520,life:1e7,lueur:.8,couche:1,reel:1}));
    viv.push(c.halo(S,2.8*sc,{sol:1,pal:'syMarque',a:.7,life:1e7,gonfle:.25}));
    // piège de crocs sur l'arc arrière et les côtés (jamais côté caméra), pointes vers la proie
    {const cam=J.T3().camera.position,ax=Math.atan2(S.z-cam.z,S.x-cam.x),NC=c.nq(5,7);
     for(let i=0;i<NC;i++){const f=i/(NC-1),a=ax+(f-.5)*2.7+R(-.1,.1),ca=Math.cos(a),sa=Math.sin(a),rr=(1.5+R(0,.25))*sc,hc=(1.55+.5*Math.cos(a-ax)+R(-.12,.12))*sc*1.2;
      const B={x:S.x+ca*rr,y:0,z:S.z+sa*rr},Tp={x:S.x+ca*rr*.5,y:hc,z:S.z+sa*rr*.5};
      // pointe plus basse si elle tomberait sur une étiquette (marge : la caméra de la cinématique longue bouge encore)
      if(surEtiquette(J,L,B.x,.15,B.z,26))continue;   // pied du croc sur une étiquette : pas de croc ici
      while(Tp.y>.8&&(surEtiquette(J,L,Tp.x,Tp.y+.25,Tp.z,26)||surEtiquette(J,L,(B.x+Tp.x)/2,Tp.y*.8+.25,(B.z+Tp.z)/2,26)))Tp.y*=.88;
      const q=croc(c,B,Tp,{r0:.24*sc,k:.4,bend:[-ca,0,-sa],pal:'syMand',glow:.9,vite:240,reel:1,retire:200,fond:'rentre',ombre:.55,extra:{age:-i*35}});
      if(q){cour.push(q);viv.push(q);if(c.qual()||i%2)lueur(c,q,[.8],.8*sc,'syOr',.5,viv)}}}
    bave=c.emettre(3000,()=>{finLueurs(viv);if(Math.random()<(c.qual()?.4:.18)&&cour.length){const q=cour[Math.floor(Math.random()*cour.length)];if(!q||q.age<200)return;
     const P=c.tubePt(q,.97);c.add({k:9,pal:Math.random()<.5?'syVenin':'syViolet',x:P.x,y:P.y,z:P.z,vx:0,vy:-.2,vz:0,dx:0,dy:-1,dz:0,up:-7,w:.15,h:.34,life:420,fin:.05,fout:.3,a:1,ordre:14,sol:1})}});
    // mâchoire géante : deux immenses crocs courbes (mandibules dentelées) sortent du sol de part et d'autre de la proie,
    // un peu derrière elle, s'écartent, puis se referment au coup en croisant leurs pointes au-dessus de son dos
    const W=tg?J.wp(tg,1.1):{x:T.x,y:1.15,z:T.z},Er=ecran(J).r,lat=nrm([Er[0],0,Er[2]]),bk=c.derriere(S,1,0),bkv=[bk.x-S.x,0,bk.z-S.z];
    const mand=[],Mb=[];
    [-1,1].forEach(s2=>{const B={x:S.x+lat[0]*s2*1.15*sc+bkv[0]*1.35,y:-.15,z:S.z+lat[2]*s2*1.15*sc+bkv[2]*1.35};
     const q=croc(c,B,{x:B.x,y:1.5*sc,z:B.z},{r0:.26*sc,k:.7,bend:[-lat[0]*s2,0,-lat[2]*s2],pal:'syMand',glow:.9,vite:200,reel:1,retire:240,fond:'rentre',ombre:.7,
      epines:c.qual()?7:4,palEpine:'syCrocC',longEpine:.22*sc,tout:1});
     if(q){q._s2=s2;mand.push(q);Mb.push(B);viv.push(...(q._tout||[q]));lueur(c,q,[.45,.8],1.3*sc,'syOr',.5,viv);
      for(let i=0;i<c.nq(2,4);i++)c.bouffee({x:B.x+rs()*.6,y:.25,z:B.z+rs()*.6},{gaz:1,pal:'syGaz',taille:R(.6,.8)*sc,vy:R(.2,.5),gonfle:1,life:R(500,700),a:.8})}});
    // ouverture (pointes au-dessus et en dehors) -> fermeture (pointes qui se croisent au-dessus du dos)
    const ouv=(q,B,k)=>{const s2=q._s2,o={x:B.x+lat[0]*s2*.45*sc+bkv[0]*.2,y:1.5*sc,z:B.z+lat[2]*s2*.45*sc+bkv[2]*.2},f={x:W.x-lat[0]*s2*.35*sc+bkv[0]*.35,y:W.y+.1,z:W.z-lat[2]*s2*.35*sc+bkv[2]*.35};
     placeCroc(q,B,{x:o.x+(f.x-o.x)*k,y:o.y+(f.y-o.y)*k,z:o.z+(f.z-o.z)*k},.7+.2*k,[-lat[0]*s2,-.4*k,-lat[2]*s2])};
    mand.forEach((q,i)=>ouv(q,Mb[i],0));
    await J.tw(360,p=>{
     m.inner.position.y=hSky*p;mand.forEach((q,i)=>ouv(q,Mb[i],-.1*p));
     if(Math.random()<(c.low()?.25:.5))c.grains({x:S.x+rs()*1.6,y:.1,z:S.z+rs()*1.1},1,{pal:'syMarque',spore:1,sp:.2,up:1.3,grav:-.2,drag:1,vie:600,sway:.6});
    },J.easeOut);
    J.pose(u,{b:.32,r:.4,l:.4},240);
    /* correction 4 (16/12) : le moment du coup et les 500 ms qui suivent sont REFAITS (le juge 3 : « il ne reste qu'une flaque et
       des bulles pâles »). Au coup, ensemble : de grandes pointes vert clair auto-éclairées plantées derrière et sur les côtés
       de la proie (jusqu'à +400 ms), mandibules et piège qui passent au vert clair, couronne de langues de venin violet saturé
       en volume au bord arrière de la flaque (jaillit puis retombe, +0 à +450 ms), gouttes lâchées par les langues, deux jets
       courbes, explosion de pétales de venin violets en volume (gravité), étoile de grosses gouttes plates violettes (la
       silhouette de la v129), onde et flaque. Tout en violet saturé #a030ff / #e070ff à liseré #3a0a5a, rien de blanc.
       Rien sur les étiquettes : pieds, milieux et pointes testés à la création, hauteur réduite sous les étiquettes du rang
       arrière (hk), objets qui volent effacés tant qu'ils passent sur une étiquette. */
    const tel=innerWidth<900,scC=(big?1.2:1)*(tel?1.3:1),camP=J.T3().camera.position,axB=Math.atan2(S.z-camP.z,S.x-camP.x);
    const libre=(P,h0,h1)=>{const Lh=cadres();let h=h0;for(;h<h1;h+=.12)if([-.7,0,.7].some(l=>surEtiquette(J,Lh,P.x+lat[0]*l,P.y+h,P.z+lat[2]*l,18)))break;return h-.12};
    const gardeV=q=>{if(!q)return q;const f0=q.f;q.f=(p2,ph,s)=>{if(f0)f0(p2,ph,s);if(surEtiquette(J,cadresC(),p2.x,p2.y+.1,p2.z,16)){p2.dis=1;p2.a=0;p2._cache=1}else if(p2._cache){p2.dis=0;p2.a=1;p2._cache=0}};return q};
    const pointes=[];let pre=false;
    // pointes vert clair qui jaillissent du bord arrière et des côtés de la flaque, penchées vers l'extérieur (85 ms avant le coup :
    // elles sont déjà sorties à +0)
    const planter=()=>{const Lh=cadres(),NP=c.nq(6,9);
     for(let i=0;i<NP;i++){const f=NP>1?i/(NP-1):.5,a=axB+(f-.5)*3.4+R(-.07,.07),ca=Math.cos(a),sa=Math.sin(a),rr=(1.3+R(0,.15))*scC;
      const B={x:S.x+ca*rr,y:-.06,z:S.z+sa*rr};if(surEtiquette(J,Lh,B.x,.15,B.z,24))continue;
      let h=(2.0+.95*Math.max(0,Math.cos(a-axB))+R(-.1,.1))*scC;   // hautes comme les pointes de la v129 (plus haut que la proie à l'arrière)
      const tip=hh=>({x:B.x+ca*hh*.42,y:hh,z:B.z+sa*hh*.42});
      while(h>.5&&(surEtiquette(J,Lh,tip(h).x,h+.15,tip(h).z,24)||surEtiquette(J,Lh,tip(h*.6).x,h*.6,tip(h*.6).z,24)))h*=.88;
      if(h<=.5)continue;
      const q=croc(c,B,tip(h),{r0:.32*scC,k:.18,bend:[0,1,0],pal:'syPointe',glow:2,vite:70,vrai:1,retire:200,fond:'rentre',ombre:.5,extra:{age:-i*8}});
      if(q){pointes.push(q);viv.push(q)}}};
    let tHit=0,lg=0;
    await J.tw(840,p=>{
     if(!tHit){const k=Math.min(1,p/.38),e=k<.6?-.1-.08*Math.sin(k/.6*Math.PI):-.1+1.1*Math.pow((k-.6)/.4,2.2);mand.forEach((q,i)=>ouv(q,Mb[i],e));
      cour.forEach(q=>{if(q)q.bx=.34+.3*k});
      const nw=performance.now();if(nw-lg>(c.qual()?70:140)){lg=nw;const B=Mb[Math.floor(Math.random()*Mb.length)];
       if(B)c.bouffee({x:B.x+rs()*.5,y:.3,z:B.z+rs()*.5},{gaz:1,pal:Math.random()<.75?'syGaz':'syNuage',taille:R(.5,.7)*sc,vy:R(.2,.5),gonfle:1,life:R(420,560),a:.8});
       if(c.qual())c.grains({x:S.x+rs()*2,y:.1,z:S.z+rs()*1.2},1,{pal:'syMarque',spore:1,sp:.2,up:1.3,grav:-.2,drag:1,vie:600,sway:.6})}}
     if(p>.28&&!pre){pre=true;planter()}
     if(p>.38&&!fait){fait=true;ap();tHit=performance.now();
      if(!pre){pre=true;planter()}
      J.shake(big?620:420);
      if(tg)J.hopU(tg,big?1.45:1,460);
      const Wh=tg?J.wp(tg,1.05):{x:T.x,y:1.1,z:T.z},F=c.versCam(Wh,.6);F.y=Wh.y;
      const Lh=cadres(),hk=Math.max(.45,Math.min(1,libre(Wh,.3,1.9)/1.5)),rk=Math.sqrt(hk),PV=c.P.syPointe;
      // 1) mandibules, piège et pointes : vert clair auto-éclairé, plantés jusqu'à +400 ms puis rentrent en terre
      mand.forEach((q,i)=>{ouv(q,Mb[i],1);q.pal=PV;(q._tout||[q]).forEach(z=>{z.vrai=1;z.glow=z===q?2:1.6;z.retire=220;z.life=Math.min(z.life,z.age+620)})});
      cour.forEach((q,i)=>{if(q){q.vrai=1;q.pal=PV;q.glow=2;q.retire=220;q.life=Math.min(q.life,q.age+600+i*15)}});
      pointes.forEach((q,i)=>{q.retire=200;q.life=Math.min(q.life,q.age+600+i*12)});
      // 2) couronne d'éclaboussure : langues de venin violet en volume au bord arrière de la flaque, qui jaillissent puis retombent
      const NT=c.nq(6,11);
      for(let i=0;i<NT;i++){const f=NT>1?i/(NT-1):.5,a=axB+(f-.5)*3.6+R(-.1,.1),ca=Math.cos(a),sa=Math.sin(a),rr=(.8+R(0,.25))*scC;
       const B={x:S.x+ca*rr,y:-.04,z:S.z+sa*rr};if(surEtiquette(J,Lh,B.x,.15,B.z,22))continue;
       let h=R(.7,1.05)*scC*(.8+.3*Math.abs(Math.sin(a-axB)));
       while(h>.35&&surEtiquette(J,Lh,B.x+ca*h*.45,h+.15,B.z+sa*h*.45,22))h*=.85;if(h<=.35)continue;
       const Tp={x:B.x+ca*h*.45,y:h,z:B.z+sa*h*.45};
       const q=croc(c,B,Tp,{r0:R(.13,.18)*scC,k:R(.3,.5),bend:[ca,-.2,sa],pal:'syLangue',glow:1.7,vite:R(90,130),vrai:1,life:R(400,460),retire:200,fond:'rentre',ombre:0,opt:i>3?1:0,extra:{age:-R(0,50)}});
       // la pointe de la langue lâche une goutte qui monte et retombe
       if(q&&(c.qual()||i%2))gardeV(c.bulbe3d({x:Tp.x,y:h*.9,z:Tp.z},R(.2,.3)*scC,{pal:'syLangue',glow:1.6,vite:60,vrai:1,life:R(480,620),retire:150,ombre:0,cotes:.15,opt:1,
        extra:{age:-R(90,140),vx:ca*R(.8,1.8),vy:R(2.2,3.4)*rk,vz:sa*R(.8,1.8),grav:9.5,sol:.05,rx:R(0,6),rz:R(0,6),spin:[R(-5,5),0,R(-5,5)]}}))}
      // 3) deux jets courbes vers l'arrière et les côtés
      [-1,1].forEach(s2=>{const B=c.derriere(S,.55*scC,s2*.5*scC),Tp=c.derriere(S,1.05*scC,s2*1.8*scC);B.y=.12;Tp.y=.45;
       if(surEtiquette(J,Lh,Tp.x,Tp.y+.2,Tp.z,22)||surEtiquette(J,Lh,(B.x+Tp.x)/2,.9,(B.z+Tp.z)/2,22))return;
       croc(c,B,Tp,{r0:.11*scC,k:1.2,bend:[0,-1,0],pal:'syLangue',glow:1.7,vite:150,vrai:1,life:440,retire:200,ombre:0,opt:1})});
      // 4) explosion de pétales de venin violets en volume : ils volent vers les côtés et l'arrière puis retombent
      const NPt=c.nq(8,16);
      for(let i=0;i<NPt;i++){const a=-.25+(Math.PI+.5)*(NPt>1?i/(NPt-1):.5)+R(-.15,.15),cx=Math.cos(a),sy=Math.max(.12,Math.sin(a)),v=R(4.5,6.5),lg2=R(.6,.95)*scC;
       gardeV(c.petale3d({x:Wh.x+bkv[0]*.35+lat[0]*cx*.5,y:Wh.y*R(.6,1),z:Wh.z+bkv[2]*.35+lat[2]*cx*.5},{long:lg2,larg:lg2*R(.5,.62),pal:'syLangue',glow:1.7,vite:60,vrai:1,
        life:R(620,820),retire:180,opt:i>2?1:0,vx:(lat[0]*cx+bkv[0]*.4)*v,vy:sy*v*rk*.9,vz:(lat[2]*cx+bkv[2]*.4)*v,grav:9,drag:.9,sol:.05,
        rx:R(0,6.3),ry:R(0,6.3),rz:R(0,6.3),spin:[R(-9,9),R(-6,6),R(-9,9)]}))}
      // 5) étoile de grosses gouttes plates violettes (la silhouette de l'explosion de la v129), effacées sur une étiquette
      etoile(c,F,c.n2(10,14),{pal:i=>i%4?'syEclat':'syPointe',v0:8.5,v1:11,T:.5,w0:.6*(tel?1.25:1),w1:.8*(tel?1.25:1),h0:1.3*(tel?1.25:1),h1:1.7*(tel?1.25:1),grav:5,bas:.15,haut:hk,garde:J});
      // 6) sol, lumière, grains (violet saturé ; halos modérés : l'additif blanchit sur le sable)
      c.decal(S,1.75*sc,{type:'flaque',pal:'syFlaqueV',vite:140,life:860,lueur:1,vrai:1,couche:3});
      c.onde(S,.5,2*sc,{pal:'syEclat',life:460});
      c.halo({x:S.x,y:.1,z:S.z},3.4*sc,{sol:1,pal:'syMarque',a:.6,life:460,vrai:1,fin:.03,fout:.8});
      c.halo({x:Wh.x,y:Wh.y,z:Wh.z},2,{pal:'syOr',a:.4,life:240,vrai:1,fin:.03,fout:.8});
      {const Bh=c.derriere(S,.6);c.halo({x:Bh.x,y:Wh.y,z:Bh.z},4.2*scC,{pal:'syLangue',a:.5,life:300,vrai:1,fin:.03,fout:.8})}   // lueur violette derrière la proie (l'explosion se détache du sable)
      c.teinteCible(tg,'syViolet',{life:300,a:.6});
      c.grains(F,c.nq(8,18),{pal:'syLangue',sp:4.4,up:3.4*hk,grav:5,vie:560,trainee:1,vrai:1,taille:1.5});
      c.grains({x:S.x,y:.3,z:S.z},c.nq(4,9),{pal:'syPointe',sp:3.2,up:2.6*hk,grav:4,vie:520,trainee:1,vrai:1,taille:1.2});
      const Bk=c.derriere(S,.8);
      bas08(c.nuage({x:Bk.x,y:.45,z:Bk.z},1*sc,{gaz:1,pal:'syGazS',n:c.nq(3,6),haut:.6,taille:.95,life:650,roule:1.8,monte:.35,gonfle:.7,a:.8,vrai:1,bas:1.2}),tHit,J);
      c.grains({x:Wh.x,y:Wh.y,z:Wh.z},c.nq(3,7),{pal:'sySpore',spore:1,sp:2,up:1,grav:.4,vie:800,sway:1,vrai:1});
     }
    },J.lin);
    await J.tw(240,p=>m.inner.position.y=hSky*(1-p),J.easeIn);
   }finally{if(!fait)ap();J.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();if(bave)bave.life=Math.min(bave.life,bave.age+1);range(c,viv,240)}
  },

  /* Curée (cinématique longue) : le venin violet s'étend en fissures lumineuses sous Sylvaris, des crocs courbes 3D
     luisants sortent de terre derrière lui, des spores vertes tournent autour de lui en se resserrant, des spores violettes
     montent du sol (1300 ms comme l'attente d'origine) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone(),S={x:P.x,z:P.z},sh=[];
   sh.push(c.decal(S,2.0,{type:'fissures',pal:'syFlaqueV',vite:900,life:1500,lueur:.9}));
   sh.push(c.decal(S,1.4,{pal:'syMyc',vite:700,life:1500,lueur:.6,couche:1}));
   sh.push(c.halo(S,2.6,{sol:1,pal:'syMarque',a:.55,life:1400,gonfle:.3}));
   J.jaw(u,1);
   {const NC=c.nq(3,5);for(let i=0;i<NC;i++){const l=(i/(NC-1)-.5)*3.2,B=c.derriere(P,1.5-Math.abs(l)*.3,l),dx=S.x-B.x,dz=S.z-B.z,dl=Math.hypot(dx,dz)||1;
     const q=croc(c,B,{x:B.x+dx/dl*.6,y:R(1.3,1.7),z:B.z+dz/dl*.6},{r0:.18,k:.32,bend:[dx/dl,0,dz/dl],pal:'syCrocUni',glow:.9,vite:260,life:1450,retire:200,fond:'rentre',ombre:.5,extra:{age:-i*110}});
     if(q)sh.push(q)}}
   // correction 4 : une spore de l'orbite qui passe sur une étiquette est effacée le temps du passage (le juge 3 : 1 à 2 images côté adverse)
   (c.orbite(()=>J.wp(u,1.1),c.n2(5,8),1300,{forme:'spore',pal:'sySpore',r0:2.4,in:.75,rise:1.0,tours:2,taille:1.2})||[]).forEach(q=>{if(!q||!q.f)return;const f0=q.f;
    q.f=(p,ph,s)=>{f0(p,ph,s);p.a=surEtiquette(J,cadresC(),p.x,p.y+(p.h||0)*.35,p.z,14)?0:1}});
   c.emettre(1300,()=>{if(c.qual()&&Math.random()<.2){const a=Math.random()*6.283;c.grains({x:S.x+Math.cos(a)*1.2,y:.1,z:S.z+Math.sin(a)*.8},1,{pal:'syMarque',spore:1,sp:.2,up:1.1,grav:-.2,drag:1,vie:700,sway:.6})}});
   CH.set(u,sh);
   await J.wait(1300);
  }
 });
})();

/* ===== nature_bouture.js ===== */
/* Bouture (dragonnet bourgeon, vert olive, crème, rose tendre, ailes en feuilles) : vraies pousses et fleurs par NatureMoteur.
   Teintes « bourgeon » (bourgeon vert olive à pointes) et « sakura » (pétales rose tendre, cœur jaune), comme ses icônes.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Pique-graine (basic) : A.proj avec Vfx (faceTo, pose 150, pose 90, vol 340 ms arc 1, dégâts à l'arrivée)
     - Semis (special)      : capacité de soutien -> cinematiques.js rempartDeCristal (pose 180, tw 580 easeOut,
                              effet à p>.42, pose 160)
     - Floraison (ult)      : cinematiques.js foretDeBambous (faceTo, pose 220, tw 280 easeOut, tw 720 lin, dégâts à p>.28)
     - Floraison (cinéma)   : pas de SIG d'origine -> defCharge (attente 1300 ms) ; pas de « fin » d'origine */
(()=>{
 if(!window.NatureMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 function ecran(J){const e=J.T3().camera.matrixWorld.elements;return{r:[e[0],e[1],e[2]],h:[e[4],e[5],e[6]]}}
 /* étoile en TEMPS RÉEL (le ralenti du coup ne la retient pas) : n formes lancées depuis F dans le plan de l'écran,
    freinées, un peu de gravité, fondu sur la fin ; o.k forme, o.pal(i), o.v0/v1 vitesse, o.T durée (s), o.w0/w1/h0/h1,
    o.grav, o.bas (part gardée vers le bas), o.tourne (rotation), o.de (décalage d'angle) */
 function etoile(c,F,n,o){
  const E=ecran(c.jeu),res=[];let t0=0;   // t0 pris à la première image affichée après le coup (le jeu fige parfois l'écran au coup)
  for(let i=0;i<n;i++){const an=(o.de||0)+i/n*6.283+R(-.2,.2),v=R(o.v0,o.v1),sa=Math.sin(an),cx=Math.cos(an),cy=sa<0?sa*(o.bas===undefined?.6:o.bas):sa;
   const ux=E.r[0]*cx+E.h[0]*cy,uy=E.r[1]*cx+E.h[1]*cy,uz=E.r[2]*cx+E.h[2]*cy,Tm=o.T*R(.85,1.1),g=o.grav||0;
   const q=c.add({k:o.k,pal:o.pal(i),x:F.x,y:F.y,z:F.z,w:R(o.w0,o.w1),h:R(o.h0,o.h1),life:1e7,a:1,opt:i>3?1:0,ordre:o.ordre||15,
    an:o.tourne?Math.atan2(cy,cx)-1.57:undefined,rot:o.tourne?R(-4,4):undefined,flip:o.tourne?R(2,5):0,
    f:(p)=>{if(!t0)t0=performance.now();const t=(performance.now()-t0)/1000;if(t>=Tm){p.a=0;p.life=p.age+1;return}
     const d=v*(t-t*t/(2*Tm)*.8),dy=.5*g*t*t;p.x=F.x+ux*d;p.y=F.y+uy*d-dy;p.z=F.z+uz*d;
     if(!o.tourne){p.dx=ux*v;p.dy=uy*v-g*t;p.dz=uz*v}
     const k=t/Tm;p.a=k>.55?Math.max(0,1-(k-.55)/.45):1}});
   if(q)res.push(q)}
  return res;
 }
 // forme qui gonfle de 40 % et disparaît en ms millisecondes de temps réel, puis sort de la liste
 function fane(q,ms){let t0=0;const w=q.w,h=q.h;q.f=(p)=>{if(!t0)t0=performance.now();const k=(performance.now()-t0)/ms;if(k>=1){p.a=0;p.life=p.age+1;return}p.w=w*(1+.4*k);p.h=h*(1+.4*k);p.a=1-k*k}}
 // jeune pousse : tige lisse qui monte + deux feuilles ouvertes en haut (elles grandissent avec la tige) ; renvoie les formes
 function pousse(c,P,h,E,ret){
  const res=[c.ronce({x:P.x,z:P.z},{pal:'bout_pousse',lisse:true,haut:h,larg:.42,dir:[0,1,0],courbe:R(-.25,.25),vite:300,life:1e7,fout:0,age:-ret})];
  [-1,1].forEach(s=>res.push(c.add({k:3,pal:'bout_pousse',x:P.x+E.r[0]*s*.34,y:h*.9,z:P.z+E.r[2]*s*.34,w:.55,h:.85,an:-s*1.05,rot:0,croit:300,life:1e7,age:-ret-110,a:1})));
  return res;
 }

 NatureMoteur.dragon('bouture',{
  pal:'feuille',
  teintes:{
   bout_bourgeon:['#15260a','#6f9a2e','#c8e47a','#ff9ec4'],
   bout_sakura:['#6a1e44','#ff9ec4','#ffe4f0','#ffe27a'],
   bout_pousse:['#1a3a10','#7cc04a','#d4f49a','#fff6c8'],
   bout_semis:['#4a3a14','#f2e6b0','#fffbe6','#ffffff'],
   bout_bourgeonVert:['#122006','#6e9a30','#a8d060','#eef8c0'],   // bourgeon épineux (Pique-graine)
   bout_rose:['#4a0a26','#e0408a','#ff9ec4','#ffe27a']            // pétales qui éclatent (Floraison)
  },

  /* Pique-graine : un gros bourgeon vert épineux (trois épines sur les flancs) part de sa gueule en cloche, des pétales
     roses dans son sillage ; il éclate sur la cible en épines vertes, pétales et un peu de spores (le poison possible) */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;let fait=false;
   try{
    await J.faceTo(u,J.upos(t));await J.pose(u,{b:-.3},150);J.jaw(u,1);J.pose(u,{b:.25},90);
    const A=J.mouthP(u),B=J.wp(t,1.2);let lt=0;
    await c.tirGraine(A,B,340,{pal:'bout_bourgeonVert',cw:1,sc:3.2,arc:1,rot:7,palTrainee:'bout_pousse',L:.2,
     pendant:(p,e)=>{const now=performance.now();if(e&&now-lt>(c.low()?90:45)){lt=now;
      c.petales({x:e.x,y:e.y,z:e.z},1,{pal:Math.random()<.5?'fleur':'bout_sakura',sp:.7,up:.6,taille:1.3,life:700})}}});
    J.jaw(u,0);J.shake(180);fait=true;ap();
    const F=c.versCam(B,.6);F.y=B.y;
    // le bourgeon éclot sur la cible : une fleur rose s'ouvre d'un coup et se fane aussitôt
    c.fleur({x:F.x,y:F.y,z:F.z},1.9,{pal:'fleur',ouvre:110,reel:1,life:420,fout:.5,rot:2});
    c.eclats(F,c.n2(5,8),{pal:'bout_bourgeon',epines:true,sp:4,up:3.4,taille:1.5});
    c.petales(F,c.n2(4,8),{pal:'fleur',sp:3,up:2.4,taille:1.4,life:1100});
    c.feuilles(F,c.n2(2,3),{pal:'bout_pousse',sp:2.4,taille:1,life:900});
    c.spores(F,c.n2(2,4),{sp:1.4,taille:.9,life:900});
    c.onde(c.versCam(c.sol(t),.3),.3,1.6,{pal:'bout_pousse',life:450});
   }finally{if(!fait)ap();J.jaw(u,0)}
  },

  /* Semis (soin de tous + Protection sur lui) : sous chaque allié la mousse s'étend et fleurit, de jeunes pousses sortent
     lentement de terre et ouvrent une petite fleur, du pollen doux monte ; autour de Bouture des feuilles tournent
     lentement en cocon (sa Protection). Rien ne vole vers les alliés, teintes douces, pas d'éclats */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,al=J.allies(u).filter(x=>!x.dead);
   const vivs=[];let done=false;const doHit=()=>{if(!done){done=true;ap()}};
   try{
    await J.pose(u,{r:-.4,l:-.4,b:-.18},180);
    const E=ecran(J);
    al.forEach(x=>{const S=c.sol(x),F=c.versCam(S,.75);
     vivs.push(c.mousse(S,1.6,{pal:'bout_pousse',life:1e7,vite:420,fleurs:1.6,a:.95}));
     // jeunes pousses à deux feuilles qui montent doucement de terre (l'icône du Semis), une devant, deux sur les côtés
     [[0,0,1.5],[-1,-.15,1.1],[1,-.1,1.2]].forEach(([s,rec,h],i)=>{
      const P={x:F.x+E.r[0]*s*.95,z:F.z+E.r[2]*s*.95},Q=c.versCam(P,rec);vivs.push(...pousse(c,Q,h,E,i*60))});
     vivs.push(c.fleur({x:F.x,y:1.72,z:F.z},.85,{pal:'bout_sakura',ouvre:320,life:1e7,rot:.3,age:-150}))});
    // cocon de feuilles autour de Bouture (sa Protection) : lent, il monte un peu
    vivs.push(...c.orbite(()=>J.wp(u,.9),c.n2(5,8),1300,{forme:'feuille',pal:'bout_pousse',r0:1.8,in:0,rise:.7,tours:.8,taille:1.7,bouffee:false}));
    await J.tw(580,p=>{
     if(p>.42&&!done){
      doHit();
      al.forEach(x=>{const S=c.sol(x);
       c.onde(S,.4,1.9,{doux:true,pal:'pollen',life:800});
       c.pollen({x:S.x,y:.3,z:S.z},c.n2(3,6),{pal:'pollen',etale:1.3,vy:.5,vie:1.3,taille:1.2});
       c.pollen({x:S.x,y:.5,z:S.z},c.n2(2,3),{pal:'bout_pousse',etale:1.1,vy:.45,vie:1.2,taille:1.1});
       c.pollen({x:S.x,y:.4,z:S.z},c.n2(1,3),{pal:'bout_sakura',etale:1,vy:.4,vie:1.2,taille:.9})});
     }
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},160);
   }finally{
    doHit();J.pose(u,{r:0,l:0,b:0},100);
    vivs.forEach(q=>{if(!q)return;q.retire=320;q.life=Math.min(q.life,q.age+320)});
   }
  },

  /* Floraison : une brise de pétales roses part de Bouture vers le camp adverse ; sur chaque adversaire (à hauteur du
     corps, jamais au sol sur son étiquette) une grande fleur rose et deux petites s'ouvrent avant le coup ; AU COUP elles
     éclatent en temps réel (le ralenti n'y change rien) : les fleurs gonflent et disparaissent en 180 ms, une étoile de
     pétales roses et de feuilles part aussitôt (comme l'icône), épines, onde rose ; puis une pluie douce de pétales tombe
     sur ses alliés (leur RÉGÉN). Rien ne reste posé sur les adversaires après le coup */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const cPos=ab.t==='enemy'&&t&&!t.dead?J.upos(t).clone().setY(1.2):J.center(u);
   const restore=c.mood('#7a3a5a',.5,.46);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const vivs=[];
   try{
    await J.faceTo(u,cPos);J.pose(u,{b:-.4,r:-1.1,l:-1.1},220);J.jaw(u,1);
    vivs.push(c.brise(()=>J.mouthP(u),()=>cPos,1000,{pal:'bout_sakura',palFeuille:'bout_sakura',feuilles:.7,larg:1.2,vit:14}));
    await J.tw(280,p=>{
     if(Math.random()<(c.low()?.2:.45)){const x=fs[Math.floor(Math.random()*fs.length)];if(x){const S=c.sol(x);
      c.petales({x:S.x+rs()*2,y:R(1.4,2.8),z:S.z+rs()*2},1,{pal:'bout_sakura',sp:.6,up:.3,taille:1.1,life:900})}}
    },J.easeOut);
    J.shake(big?780:540);
    // sur chaque adversaire : une grande fleur à hauteur du corps (un peu devant) et deux petites sur les côtés, plus haut ;
    // elles s'ouvrent en temps réel (formées avant le coup, même au ralenti)
    {const E=ecran(J);
     fs.forEach(x=>{const H0=J.wp(x,1).y,F=c.versCam(J.wp(x,1),.6);
      vivs.push(c.fleur({x:F.x,y:H0*1.6,z:F.z},big?2.5:2,{pal:'bout_sakura',ouvre:200,reel:1,life:1e7,fout:0,rot:.6}));
      if(!c.low())[-1,1].forEach((s,j)=>vivs.push(c.fleur({x:F.x+E.r[0]*s*1.05,y:H0*(j?2.05:1.85),z:F.z+E.r[2]*s*1.05},R(1.05,1.3),{pal:j?'fleur':'bout_sakura',ouvre:R(170,240),reel:1,life:1e7,fout:0,rot:R(-.8,.8)})))})}
    await J.tw(720,p=>{
     if(p>.28&&!hit){
      doHit();J.shake(big?520:400);
      // les fleurs gonflent et disparaissent en 180 ms (temps réel)
      vivs.forEach(q=>{if(q&&q.k===5)fane(q,180)});
      // étoile de pétales et de feuilles (dans le plan de l'écran, temps réel) depuis le cœur de chaque fleur
      fs.forEach(x=>{const H0=J.wp(x,1).y,F=c.versCam(J.wp(x,1),.6);F.y=H0*1.6;
       etoile(c,F,c.n2(7,12),{k:4,pal:i=>i%3?'bout_rose':'bout_sakura',v0:6,v1:8.5,T:.75,w0:.65,w1:.8,h0:.85,h1:1.05,grav:1.5,bas:.45,tourne:1});
       etoile(c,F,c.n2(3,5),{k:3,pal:()=>'bout_pousse',v0:5,v1:6.5,T:.7,w0:.5,w1:.6,h0:.7,h1:.85,grav:1.5,bas:.45,tourne:1,de:.35});
       c.eclats(F,c.n2(2,3),{pal:'bout_bourgeon',epines:true,sp:4,up:3.4,taille:1.1})});
      // RÉGÉN : quelques pétales et lueurs douces tombent lentement sur les alliés
      J.allies(u).filter(a=>!a.dead).forEach(a=>{const S=c.sol(a);
       c.pollen({x:S.x,y:.4,z:S.z},c.n2(2,4),{pal:'bout_semis',etale:1.2,vy:.45,vie:1.2,taille:1});
       c.petales({x:S.x,y:2.6,z:S.z},c.n2(1,3),{pal:'bout_sakura',sp:.4,up:.1,taille:.9,grav:1.2,life:1300,etale:1})});
     }
    },J.lin);
   }finally{
    doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();
    vivs.forEach(q=>{if(!q)return;if(q.k===-1){q.life=q.age+1;return}q.retire=240;q.life=Math.min(q.life,q.age+240)});
   }
  },

  /* Floraison (cinématique longue) : la mousse fleurie s'étend sous Bouture, des boutons s'ouvrent autour de lui et des
     pétales tournent en montant (1300 ms, comme l'attente d'origine) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();
   c.mousse({x:P.x,z:P.z},2.4,{pal:'bout_pousse',life:1500,vite:700,fleurs:2});
   for(let i=0,n=c.n2(4,6);i<n;i++){const a=i/n*6.283,r=R(1.6,2.2);
    c.fleur({x:P.x+Math.cos(a)*r,y:.5,z:P.z+Math.sin(a)*r},R(.9,1.2),{pal:i%2?'fleur':'bout_sakura',ouvre:600,life:1450,age:-i*120,retire:200})}
   c.orbite(()=>J.wp(u,1.2),c.n2(6,10),1300,{forme:'petale',pal:'bout_sakura',r0:2.8,in:.6,rise:1.8,tours:2,taille:1.3});
   await J.wait(1300);
  }
 });
})();

/* ===== nature_lierre.js ===== */
/* Lierre (dragon grimpant, vert sombre, rayé, yeux jaunes, vole l'ATQ) : vrai lierre par NatureMoteur.
   Teinte « lierreVif » (feuilles de lierre vert sombre, rehaut vert tendre) et « volRouge » (la force volée : lueurs et sève
   rouges, comme les veines rouges de ses icônes). Ce qui est volé revient toujours vers Lierre.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Vrille (basic)          : A.bite (runTo 340, pose 130, élan 90 easeIn, dégâts, retour 140)
     - Étreinte (special)      : cinematiques.js ondeDeSeve (faceTo, pose 200, tw 780 lin, dégâts à p>.45)
     - Envahissement (ult)     : cinematiques.js tornadeDeFeuilles (faceTo, pose 200, tw 880 lin, dégâts à p>.38)
     - Envahissement (cinéma)  : pas de SIG d'origine -> defCharge (attente 1300 ms) ; pas de « fin » d'origine */
(()=>{
 if(!window.NatureMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;

 // la force volée : des lueurs rouges partent de la cible et reviennent en serpentant jusqu'au poitrail de Lierre
 function siphon(c,x,u,n,dur){
  const J=c.jeu;n=c.low()?Math.max(2,Math.ceil(n/2)):n;
  for(let i=0;i<n;i++){const W=J.wp(x,R(.8,1.4)),ph0=R(0,6),amp=R(.3,.7),d0=i*55;
   c.add({k:6,pal:'lier_volRouge',x:W.x,y:W.y,z:W.z,w:.58,h:.58,life:dur,age:-d0,fin:.12,fout:.3,a:1,opt:i>2?1:0,
    f:(q,ph)=>{const B=J.wp(u,1),e=ph*ph*(3-2*ph);q.x=W.x+(B.x-W.x)*e+Math.sin(ph*9+ph0)*amp*(1-ph);
     q.y=W.y+(B.y-W.y)*e+Math.sin(ph*Math.PI)*1.1;q.z=W.z+(B.z-W.z)*e+Math.cos(ph*8+ph0)*amp*(1-ph)}});
  }
 }

 // la force volée revient en rampant le long du rameau (points du sol, de la cible vers Lierre) : grosses gouttes et lueurs
 // rouges à contour sombre, à hauteur de genou et un peu vers la caméra (sinon le rameau et les lianes les cachent), qui
 // remontent au poitrail de Lierre. Horloge réelle : la ciné longue ralentit le coup (slow 0,2) et les figeait au sol.
 function siphonSol(c,pts,u,n,dur){
  const J=c.jeu;n=c.low()?Math.max(2,Math.ceil(n/2)):n;const T0=performance.now();
  for(let i=0;i<n;i++){const d0=i*65,gt=i%2===1,ph0=Math.random()*6;
   c.add({k:gt?9:6,pal:'lier_goutte',x:pts[0].x,y:.9,z:pts[0].z,w:gt?.62:.95,h:gt?1.15:.95,life:1e7,a:0,opt:i>2?1:0,ordre:16,
    f:q=>{const e=(performance.now()-T0-d0)/dur;if(e>=1){q.a=0;q.life=q.age+1;return}if(e<0){q.a=0;return}
     const C=J.wp(u,1),P=pts.concat([{x:C.x,z:C.z}]),m=P.length-1,f=Math.min(m-1e-6,e*m),j=Math.floor(f),k=f-j,A=P[j],B=P[j+1];
     const X={x:A.x+(B.x-A.x)*k,z:A.z+(B.z-A.z)*k},V=c.versCam(X,.55);
     q.x=V.x;q.z=V.z;q.y=.85+Math.abs(Math.sin(k*Math.PI))*.45+Math.sin(e*14+ph0)*.08+(j===m-1?k*(C.y-.85):0);
     q.dx=B.x-A.x;q.dy=(j===m-1?(C.y-.85):0)+.2;q.dz=B.z-A.z;q.a=Math.min(1,e/.08)*Math.min(1,(1-e)/.2)}});
  }
 }

 NatureMoteur.dragon('lierre',{
  pal:'lier_lierreVif',
  teintes:{
   lier_lierreVif:['#0a1e0c','#2f6a2c','#9ad16b','#d6ff8a'],
   lier_volRouge:['#3a0610','#d02a40','#ff8a8a','#ffe0d8'],
   lier_goutte:['#2a0208','#c0102a','#ff5656','#ffd0c0'],     // gouttes de force volée (rouge franc, contour très sombre)
   lier_veineRouge:['#0c1a0a','#24452a','#5a7a3a','#ff4a5a']
  },

  /* Vrille : il court, des feuilles de lierre dans son sillage ; à la morsure deux grosses vrilles de lierre jaillissent du
     sol devant la cible (côté caméra) et se recourbent sur elle, une liane l'enlace ; des feuilles volent, et des lueurs
     rouges (l'ATQ volée) reviennent vers lui */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu,vivs=[];let fait=false;
   try{
    c.emettre(340,()=>{if(Math.random()<(c.low()?.15:.35)){const P=J.upos(u);c.feuilles({x:P.x,y:.3,z:P.z},1,{sp:1,up:1.2,taille:.8,life:600})}});
    await J.runTo(u,J.near(u,t,2.9),340);
    await J.pose(u,{b:-.35},130);J.jaw(u,1);
    // les vrilles sortent pendant l'élan (temps réel : déjà serrées au coup)
    vivs.push(...c.liane(c.sol(t),{pal:'lier_lierreVif',double:true,tours:1.5,haut:3.6,larg:2.4,avance:1.5,vite:110,reel:1,life:1e7,fout:0}));
    {const e=J.T3().camera.matrixWorld.elements,l=Math.hypot(e[0],e[2])||1,ax=e[0]/l,az=e[2]/l,F=c.versCam(c.sol(t),1.5);
     [-1,1].forEach(sg=>vivs.push(c.ronce({x:F.x+ax*sg*.75,z:F.z+az*sg*.75},{lisse:1,pal:'lier_lierreVif',haut:3.3,larg:1.15,courbe:-sg*.95,dir:[-ax*sg*.3,1,-az*sg*.3],vite:110,reel:1,life:1e7,fout:0})))}
    const a=J.upos(u).clone(),b=J.near(u,t,2.1);
    await J.tw(90,p=>{J.upos(u).lerpVectors(a,b,p);u.m.body.rotation.x=-.35+.95*p},J.easeIn);
    J.jaw(u,0);J.shake(170);fait=true;ap();
    const W=J.wp(t,1.2),F=c.versCam(W,.7);F.y=W.y;
    c.feuilles(F,c.n2(4,7),{sp:3,up:2.6,taille:1.25,life:1000});
    c.seve(F,c.n2(2,4),{pal:'lier_volRouge',sp:2.2,up:2.6,taille:1});
    siphon(c,t,u,5,620);
    await J.tw(140,p=>J.upos(u).lerpVectors(b,a,p));
   }finally{
    if(!fait)ap();J.jaw(u,0);
    vivs.forEach(q=>{if(!q)return;q.retire=220;q.life=Math.min(q.life,q.age+260)});
   }
  },

  /* Étreinte : un rameau de lierre court au sol de Lierre jusqu'à la cible (arceaux et feuilles qui poussent l'un après
     l'autre), puis une grosse liane de lierre monte en hélice autour d'elle, feuilles de lierre dessus, sur une faille aux
     veines rouges ; au coup elle serre, la sève rouge gicle et la force volée revient vers Lierre en rampant le long du
     rameau (gouttes et lueurs rouges) */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const uPos=J.upos(u).clone(),one=ab.t==='enemy'&&t&&!t.dead;
   const cPos=one?J.upos(t).clone().setY(1.2):J.center(u);
   const restore=c.mood('#1e3a1c',.5,.46);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const vivs=[];
   try{
    await J.faceTo(u,cPos);J.pose(u,{b:.3,r:-1.1,l:-1.1},200);J.jaw(u,1);
    const dx=cPos.x-uPos.x,dz=cPos.z-uPos.z,L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L;
    const NP=c.n2(5,8),pas=[];
    for(let i=0;i<NP;i++){const k=(i+.6)/(NP+.2),lat=(i%2?1:-1)*.35;
     pas.push({x:uPos.x+ux*L*k*.92-uz*lat,z:uPos.z+uz*L*k*.92+ux*lat,t0:k*.3,go:false})}
    let serre=false;
    J.shake(big?740:500);
    await J.tw(780,p=>{
     // le rameau rampe vers la cible
     pas.forEach(o=>{if(!o.go&&p>=o.t0){o.go=true;
      vivs.push(c.racine({x:o.x,z:o.z},{pal:'lier_lierreVif',long:1.9,haut:.75,vite:120,life:1e7,fout:0}));
      c.feuilles({x:o.x,y:.5,z:o.z},c.n2(1,2),{sp:.8,up:1.2,taille:1,life:700});
      c.poussiere({x:o.x,y:.3,z:o.z},1,{taille:.7,life:500,a:.6})}});
     // l'étreinte monte autour de la cible avant le coup (temps réel)
     if(p>.22&&!serre){serre=true;
      fs.forEach(x=>{const S=c.sol(x);
       vivs.push(...c.liane(S,{pal:'lier_lierreVif',double:true,tours:1.4,haut:big?4.4:4,larg:big?2.8:2.5,avance:1.4,vite:200,reel:1,life:1e7,fout:0}));
       const vr=c.fissure(S,big?2:1.8,{pal:'lier_veineRouge',vite:180,reel:1,life:1e7,fout:0});if(vr)vr.ordre=2;vivs.push(vr);
       vivs.push(c.mousse(S,big?1.9:1.6,{pal:'lierre',life:1e7,vite:260,reel:1,fout:0,a:.9}))});
     }
     if(serre&&!hit&&Math.random()<(c.low()?.25:.5)){const x=fs[Math.floor(Math.random()*fs.length)];
      if(x){const W=J.wp(x,R(.6,1.6));c.pollen(c.versCam(W,1.2),1,{pal:'lier_volRouge',etale:1,vy:.6,vie:.6,taille:1.6})}}
     if(p>.45&&!hit){
      doHit();J.shake(big?420:300);
      fs.forEach(x=>{const W=J.wp(x,1.1),F=c.versCam(W,1.1);F.y=W.y;
       c.eclats(F,c.n2(4,7),{epines:true,sp:4,up:3,taille:1.3});
       c.seve(F,c.n2(4,7),{pal:'lier_volRouge',sp:3.2,up:3.4,taille:1.4});
       c.feuilles(F,c.n2(3,5),{sp:3.2,taille:1.2,life:900});
       siphon(c,x,u,c.n2(2,3),700)});
      {const P=[c.sol(fs[0]||t)].concat(pas.slice().reverse().map(o=>({x:o.x,z:o.z})));siphonSol(c,P,u,c.n2(5,7),760)}
      // les lianes serrent
      vivs.forEach(q=>{if(q&&q.k===1){q.w0=q.w;q.tS=performance.now()}});
     }
     if(hit)vivs.forEach(q=>{if(q&&q.k===1&&q.w0){const k=Math.min(1,(performance.now()-q.tS)/180);q.w=q.w0*(1-.3*k)}});
    },J.lin);
   }finally{
    doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();
    vivs.forEach(q=>{if(!q)return;q.retire=260;q.life=Math.min(q.life,q.age+260)});
   }
  },

  /* Envahissement : un tapis de lierre aux veines rouges s'étend sous tout le camp adverse, des arceaux de lierre
     sortent autour de chacun et des lianes grimpent sur eux (formées avant le coup) ; au coup elles serrent, les feuilles
     volent, et la force volée de chaque adversaire revient vers Lierre en lueurs rouges */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const cPos=ab.t==='enemy'&&t&&!t.dead?J.upos(t).clone().setY(1.2):J.center(u);
   const restore=c.mood('#16301a',.46,.42);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const vivs=[];
   try{
    await J.faceTo(u,cPos);J.pose(u,{b:-.4,r:-1.3,l:-1.3},200);J.jaw(u,1);
    const Z=c.zone(fs);
    if(Z){vivs.push(c.mousse({x:Z.cx,z:Z.cz},Math.max(Z.rx,Z.rz)*1.05,{pal:'lierre',life:1e7,vite:300,reel:1,fout:0,a:.85}));
     const vz=c.fissure({x:Z.cx,z:Z.cz},Math.max(Z.rx,Z.rz)*.95,{pal:'lier_veineRouge',vite:320,reel:1,life:1e7,fout:0});if(vz)vz.ordre=2;vivs.push(vz)}
    fs.forEach(x=>{const S=c.sol(x);
     vivs.push(...c.racines(S,c.n2(3,4),1.5,{pal:'lier_lierreVif',long:2.2,haut:1,vite:220,reel:1,life:1e7,fout:0,etal:80}));
     vivs.push(...c.liane(S,{pal:'lier_lierreVif',double:true,tours:3,haut:big?3.4:3,larg:big?2.4:2.1,avance:1,vite:280,reel:1,life:1e7,fout:0}));
     const vr=c.fissure(S,big?1.6:1.3,{pal:'lier_veineRouge',vite:200,reel:1,life:1e7,fout:0});if(vr)vr.ordre=2;vivs.push(vr)});
    J.shake(big?820:560);
    await J.tw(880,p=>{
     if(Math.random()<(c.low()?.25:.55)){const x=fs[Math.floor(Math.random()*fs.length)];if(x){const S=c.sol(x),a=R(0,6.28),r=R(.6,1.9);
      c.feuilles({x:S.x+Math.cos(a)*r,y:.25,z:S.z+Math.sin(a)*r},1,{sp:.5,up:2.2,taille:1.1,life:800})}}
     if(p>.38&&!hit){
      doHit();J.shake(big?520:380);
      fs.forEach(x=>{const W=J.wp(x,1.1),F=c.versCam(W,1);F.y=W.y;
       c.feuilles(F,c.n2(4,7),{sp:3.6,up:3,taille:1.3,life:1000});
       c.seve(F,c.n2(3,5),{pal:'lier_volRouge',sp:3,up:3.2,taille:1.3});
       siphon(c,x,u,c.n2(3,5),760)});
      vivs.forEach(q=>{if(q&&q.k===1){q.w0=q.w;q.tS=performance.now()}});
     }
     if(hit)vivs.forEach(q=>{if(q&&q.k===1&&q.w0){const k=Math.min(1,(performance.now()-q.tS)/180);q.w=q.w0*(1-.3*k)}});
    },J.lin);
   }finally{
    doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();
    vivs.forEach(q=>{if(!q)return;q.retire=260;q.life=Math.min(q.life,q.age+260)});
   }
  },

  /* Envahissement (cinématique longue) : le lierre s'étend sous Lierre, des arceaux sortent autour de lui, des feuilles de
     lierre tournent en montant, des lueurs rouges se rassemblent sur lui (1300 ms, comme l'attente d'origine) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();
   c.mousse({x:P.x,z:P.z},2.6,{pal:'lierre',life:1500,vite:700});
   c.racines({x:P.x,z:P.z},c.n2(3,5),2,{pal:'lier_lierreVif',long:2.2,haut:1,vite:500,life:1450,retire:220,etal:400});
   c.orbite(()=>J.wp(u,1.2),c.n2(6,10),1300,{forme:'feuille',pal:'lier_lierreVif',r0:3,in:.6,rise:1.6,tours:2,taille:1.3});
   c.emettre(1300,()=>{if(Math.random()<(c.low()?.12:.25)){const W=J.wp(u,1.1),a=R(0,6.28),r=R(2,3);
    c.add({k:6,pal:'lier_volRouge',x:W.x+Math.cos(a)*r,y:W.y+R(-.5,1),z:W.z+Math.sin(a)*r,vx:-Math.cos(a)*r*1.6,vy:0,vz:-Math.sin(a)*r*1.6,w:.34,h:.34,life:600,fin:.2,fout:.4,a:.9,opt:1})}});
   await J.wait(1300);
  }
 });
})();

/* ===== nature_mordeseve.js ===== */
/* Mordesève (dévoreur de sève, vert sombre moussu, yeux rouges, plante carnivore) : vraie plante carnivore par NatureMoteur.
   Teintes « mord_croc » (crocs ivoire), « mord_bave » (sève verte qui coule des crocs, comme l'icône du Croc d'épine),
   « mord_noire » (ronces noires à épines rouges des Ronces voraces), « mord_fleur » (fleur carnivore rouge et rose),
   « mord_venin » (souffle vert empoisonné de la Floraison carnivore).
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Croc d'épine (basic)         : A.claw = melee (runTo 380, pose 190, pose 90, dégâts) puis slash
     - Ronces voraces (special)     : cinematiques.js seismeEnEtoile (faceTo, pose 200, saut 220 easeIn, tw 740 lin,
                                      dégâts à p>.36)
     - Floraison carnivore (ult)    : cinematiques.js essaimDeGuepes (faceTo, pose 180, tw 780 lin, dégâts à p>.42)
     - Floraison carnivore (cinéma) : pas de SIG d'origine -> defCharge (attente 1300 ms) ; pas de « fin » d'origine */
(()=>{
 if(!window.NatureMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 function ecran(J){const e=J.T3().camera.matrixWorld.elements;return{r:[e[0],e[1],e[2]]}}

 /* mâchoire de plante carnivore devant la cible : une rangée de crocs qui pend d'en haut et une qui monte du sol, alignées
    en travers de l'écran ; elles se referment (pousse en temps réel, vite ms) ; renvoie les crocs */
 function machoire(c,x,sc,vite,o={}){
  const J=c.jeu,E=ecran(J),W=J.wp(x,1),F=c.versCam(c.sol(x),o.avance||1.1),res=[],n=c.n2(4,6),larg=(o.larg||2.2)*sc;
  const haut=(o.haut||2.7)*sc;
  for(let i=0;i<n;i++){const f=(i+.5)/n-.5,lx=f*larg*2,bord=1-Math.abs(f)*1.3,ht=(.85+.5*bord)*sc;
   const cx=F.x+E.r[0]*lx,cz=F.z+E.r[2]*lx;
   // croc du haut (pointe vers le bas) et croc du bas, décalés d'un demi-pas
   res.push(c.add({k:14,gr:1,pal:'mord_croc',x:cx,y:haut,z:cz,dx:rs()*.15,dy:-1,dz:0,w:ht*.42,h:ht,monte:vite,reel:1,life:1e7,a:1,cz:0,cb:0,L:0}));
   const lx2=lx+larg/n,cx2=F.x+E.r[0]*lx2,cz2=F.z+E.r[2]*lx2;
   if(i<n-1)res.push(c.add({k:14,gr:1,pal:'mord_croc',x:cx2,y:0,z:cz2,dx:rs()*.15,dy:1,dz:0,w:ht*.4,h:ht*.95,monte:vite,reel:1,life:1e7,a:1,cz:0,cb:0}));
  }
  return res;
 }
 /* mâchoire de la Floraison carnivore : deux rangées de crocs COURBES (k:12 épine), ivoire à contour très sombre, devant
    la cible à hauteur de son corps ; la rangée du haut pend pointes en bas, celle du bas monte pointes en haut, les crocs
    des bords penchent vers le milieu ; elles se referment en ferme ms de temps réel. Le bas des crocs du bas reste à
    0,6 m ou plus (au-dessus de l'étiquette de vie) ; renvoie les crocs */
 function machoire2(c,x,sc,ferme,o={}){
  const J=c.jeu,e=J.T3().camera.matrixWorld.elements,Er=[e[0],e[1],e[2]],Eh=[e[4],e[5],e[6]];
  const F=c.versCam(c.sol(x),o.avance||1.1),hc=1.05*sc,yc=Math.max(.6+hc+.1,J.wp(x,1.15).y),n=c.n2(3,5),larg=1.15*sc,res=[],t0=performance.now();
  for(let r=0;r<2;r++){const s=r?-1:1;   // r 0 : rangée du haut (pointes en bas) ; r 1 : rangée du bas (pointes en haut)
   const nn=r?n-1:n;
   for(let i=0;i<nn;i++){const f=nn>1?(i/(nn-1)-.5):0,lx=f*2*larg*(r?.82:1),bord=Math.abs(f)*2,ht=hc*(1.12-.3*bord);
    const px=F.x+Er[0]*lx,pz=F.z+Er[2]*lx;
    // sens : vers le bas (haut) ou le haut (bas), penché vers le milieu de la gueule
    const dx=-Eh[0]*s-Er[0]*f*.9,dy=-Eh[1]*s,dz=-Eh[2]*s-Er[2]*f*.9;
    const q=c.add({k:12,gr:1,pal:'mord_croc2',x:px,y:yc,z:pz,dx,dy,dz,fixe:1,w:ht*.62,h:ht,croit:Math.min(160,ferme*.6),reel:1,life:1e7,fin:0,fout:0,a:1,ordre:13,
     f:(p)=>{const k=Math.min(1,(performance.now()-t0)/ferme),ou=(1-k*k)*.85*sc;p.y=r?yc-ht*.5:yc+ht*.5+ou*1.3;p.x=px;p.z=pz}});
    if(q)res.push(q)}}
  return res;
 }
 // gueule de crocs courbes (Croc d'épine) devant la cible, côté caméra, à hauteur de sa tête : deux rangées de gros
 // crocs ivoire à contour sombre, courbés vers l'intérieur, qui se referment en ferme ms (temps réel)
 function gueule(c,x,sc,ferme,vie){
  const J=c.jeu,e=J.T3().camera.matrixWorld.elements,Er=[e[0],e[1],e[2]],Eh=[e[4],e[5],e[6]];
  const W0=J.wp(x,1.5),W=c.versCam(W0,2);W.y=W0.y;const res=[],n=c.n2(4,5),t0=performance.now();
  for(let r=0;r<2;r++){const s=r?-1:1;
   for(let i=0;i<n;i++){const f=(i-(n-1)/2+(r?.5:0)),o=f*.55*sc,bord=Math.abs(f)>(n-1)/2-.6;
    const q=c.add({k:12,gr:1,pal:'mord_croc',w:.62*sc*(bord?.85:1),h:(bord?1.05:1.35)*sc,dx:-Eh[0]*s-Er[0]*f*.18,dy:-Eh[1]*s,dz:-Eh[2]*s-Er[2]*f*.18,fixe:1,life:vie,fin:.02,fout:.15,a:1,ordre:13,
     f:(p)=>{const k=Math.min(1,(performance.now()-t0)/ferme),e2=k*k,d=(1.4-.8*e2)*sc;p.x=W.x+Er[0]*o+Eh[0]*d*s;p.y=W.y+Er[1]*o+Eh[1]*d*s;p.z=W.z+Er[2]*o+Eh[2]*d*s}});
    if(q)res.push(q)}}
  return res;
 }
 // bave verte qui coule des crocs du haut
 function bave(c,crocs,n){crocs.filter(q=>q&&q.dy<0).slice(0,n).forEach(q=>c.seve({x:q.x,y:q.y-q.h*.8,z:q.z},1,{pal:'mord_bave',sp:.3,up:.2,grav:6,taille:1.3,life:700}))}

 NatureMoteur.dragon('mordeseve',{
  pal:'mord_noire',
  teintes:{
   mord_croc:['#3a2a10','#d8c890','#fff4d0','#a8d020'],
   mord_bave:['#22340a','#a8d020','#e4ff8a','#fbffd0'],
   mord_noire:['#080806','#2c2c1a','#5e5236','#ff3a3a'],
   mord_fleur:['#2a0610','#8a1a2a','#d0505a','#c8ff6a'],
   mord_venin:['#10280a','#5aa81e','#c8ff6a','#f0ffb0'],
   mord_braise:['#3a0806','#c42a1a','#ff7a5a','#ffd0b0'],
   mord_croc2:['#1a1206','#d8c890','#fff4d0','#ffffff'],
   mord_ombre:['#040202','#140504','#200806','#200806']      // liseré sombre épais derrière le cœur rouge
  },

  /* Croc d'épine : il court et arme sa patte ; devant la cible (côté caméra, à hauteur de sa tête) une gueule de plante
     carnivore aux gros crocs ivoire courbes se referme d'un coup au moment de la frappe ; derrière elle le cœur rouge de la
     plante s'ouvre, cerné d'un liseré sombre épais (lisible même sur une cible rouge) ; la bave verte coule, épines et sève */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;let crocs=[],fait=false;
   try{
    c.emettre(380,()=>{if(Math.random()<(c.low()?.15:.3)){const P=J.upos(u);c.feuilles({x:P.x,y:.3,z:P.z},1,{pal:'mousse',sp:1,up:1.2,taille:.8,life:600})}});
    await J.runTo(u,J.near(u,t,2.4),380);
    await J.pose(u,{r:-2.1,b:-.4},190);
    // la mâchoire se forme pendant le dernier élan (temps réel) : refermée pile au coup ; derrière la cible, le cœur rouge
    // de la plante carnivore s'ouvre (la cible est dans sa gueule)
    crocs=gueule(c,t,1.15,140,1e7);
    {const B=c.versCam(c.sol(t),-.8),A=c.versCam(c.sol(t),-.85),hy=J.wp(t,1).y+.3;
     const o=c.fleur({x:A.x,y:hy,z:A.z},3.9,{pal:'mord_ombre',ouvre:150,reel:1,life:1e7,rot:.2});if(o){o.ordre=15;crocs.push(o)}
     const f=c.fleur({x:B.x,y:hy,z:B.z},3.4,{pal:'mord_fleur',ouvre:150,reel:1,life:1e7,rot:.2});if(f){f.ordre=16;f.an=o?o.an:0;crocs.push(f)}}
    await J.pose(u,{r:-.9,b:.3},90);
    J.shake(170);fait=true;ap();
    const W=J.wp(t,1.05),F=c.versCam(W,1.2);F.y=W.y;
    c.eclats(F,c.n2(4,6),{epines:true,sp:3.6,up:3,taille:1.15});
    c.seve(F,c.n2(4,7),{pal:'mord_bave',sp:2.8,up:3,taille:1.4});
    c.feuilles(F,c.n2(2,3),{pal:'mousse',sp:2.4,taille:1,life:800});
    crocs.filter(q=>q&&q.k===12&&q.dy<0).slice(1,4).forEach(q=>c.seve({x:q.x,y:q.y-.5,z:q.z},1,{pal:'mord_bave',sp:.3,up:.2,grav:6,taille:1.3,life:700}));
   }finally{
    if(!fait)ap();
    crocs.forEach(q=>{if(!q)return;q.retire=200;q.life=Math.min(q.life,q.age+200)});
   }
  },

  /* Ronces voraces : Mordesève bondit et retombe ; cinq traînées de ronces noires à épines rouges surgissent en étoile
     jusqu'à la cible, une cage de grosses ronces noires se referme sur elle sur une faille rougeoyante ; au coup les
     épines rouges volent et la sève verte gicle ; tout rentre sous terre */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const uPos=J.upos(u).clone(),one=ab.t==='enemy'&&t&&!t.dead,cPos=one?J.upos(t).clone().setY(1.2):J.center(u);
   const restore=c.mood('#3a1410',.42,.4);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const vivs=[];
   try{
    await J.faceTo(u,cPos);m.fly=1;J.pose(u,{b:-.45,r:-1.3,l:-1.3},200);
    await J.tw(220,p=>m.inner.position.y=Math.sin(p*Math.PI)*2.4,J.easeIn);
    m.inner.position.y=0;J.jaw(u,1);J.shake(big?960:680);
    c.onde({x:uPos.x,z:uPos.z},.6,big?4.2:3.4,{pal:'terre',life:480});
    vivs.push(c.fissure({x:uPos.x,z:uPos.z},1.6,{pal:'mord_noire',vite:120,life:1e7,fout:0}));
    const aim=one?J.upos(t):cPos,reach=Math.max(2,Math.hypot(aim.x-uPos.x,aim.z-uPos.z)-.4);
    const base=Math.atan2(aim.z-uPos.z,aim.x-uPos.x),pts=[],NR=c.low()?3:5;
    for(let ray=0;ray<NR;ray++){const off=NR===3?(ray-1)*2:(ray-2),ang=base+off*.3*Math.min(1,7.8/reach);
     for(let k=1;k<=3;k++){const d=k*reach/3.6;pts.push({x:uPos.x+Math.cos(ang)*d,z:uPos.z+Math.sin(ang)*d,k,t0:(k-1)*.1+Math.abs(off)*.025,ang,go:false})}}
    let cage=false;
    await J.tw(740,p=>{
     pts.forEach(o=>{if(!o.go&&p>=o.t0){o.go=true;
      vivs.push(c.ronce({x:o.x,z:o.z},{pal:'mord_noire',haut:1.3+o.k*.55,larg:(1.3+o.k*.55)*.6,dir:[Math.cos(o.ang)*.5,1,Math.sin(o.ang)*.5],vite:120,life:1e7,fout:0}));
      c.eclats({x:o.x,y:.25,z:o.z},c.n2(1,2),{pal:'terre',sp:2,up:3.5,taille:.8});c.poussiere({x:o.x,y:.3,z:o.z},1,{taille:.8,life:550,a:.7})}});
     // la cage se forme avant le coup (temps réel)
     if(p>.12&&!cage){cage=true;
      fs.forEach(x=>{const S=c.sol(x);
       vivs.push(c.fissure(S,big?2:1.7,{pal:'mord_noire',vite:140,reel:1,life:1e7,fout:0}));
       vivs.push(...c.ronces(S,c.n2(5,7),big?1.7:1.45,{pal:'mord_noire',penche:.55,haut:big?3.4:3,vite:150,reel:1,life:1e7,fout:0,etal:50}));
       vivs.push(...c.ronces(c.versCam(S,.9),c.n2(2,3),.5,{pal:'mord_noire',penche:.2,haut:big?2.4:2,vite:150,reel:1,life:1e7,fout:0,etal:50}))});
     }
     if(cage&&!hit&&Math.random()<(c.low()?.2:.45)){const x=fs[0];if(x){const S=c.sol(x),a=R(0,6.28);
      c.pollen({x:S.x+Math.cos(a)*1.2,y:.3,z:S.z+Math.sin(a)*1.2},1,{pal:'mord_braise',etale:.3,vy:1.6,vie:.5,taille:1})}}
     if(p>.36&&!hit){
      doHit();
      fs.forEach(x=>{J.hopU(x,big?1.15:.85,420);const W=J.wp(x,1),F=c.versCam(W,1.2);F.y=W.y;
       c.eclats(F,c.n2(6,10),{epines:true,pal:'mord_braise',sp:5,up:3.6,taille:1.6});
       c.seve(F,c.n2(4,7),{pal:'mord_bave',sp:3.4,up:3.4,taille:1.5});
       c.poussiere({x:F.x,y:.5,z:F.z},c.n2(1,2),{pal:'terre',taille:1.2,life:700})});
     }
    },J.lin);
   }finally{
    doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();
    vivs.forEach(q=>{if(!q)return;q.retire=240;q.life=Math.min(q.life,q.age+240)});
   }
  },

  /* Floraison carnivore : une fleur carnivore géante jaillit sous la cible, ses pétales rouges s'ouvrent derrière elle et
     ses crocs se referment dessus, un souffle de spores vertes l'empoisonne ; sous les autres adversaires des fleurs plus
     petites claquent aussi ; au coup crocs, bave et spores vertes ; tout se fane et rentre sous terre */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big;
   const one=ab.t==='enemy'&&t&&!t.dead,cPos=one?J.upos(t).clone().setY(1.2):J.center(u);
   const tous=J.foes(u).filter(x=>!x.dead),main=one?t:tous[0];
   const restore=c.mood('#3a2a10',.5,.46);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const vivs=[],crocs=[];
   try{
    await J.faceTo(u,cPos);J.pose(u,{b:.25,r:-1.0,l:-1.0},180);J.jaw(u,1);
    // souffle de spores vertes de sa gueule vers la cible
    if(main)vivs.push(c.brise(()=>J.mouthP(u),()=>J.wp(main,1.1),520,{pal:'mord_venin',palFeuille:'mord_venin',feuilles:.25,larg:1.3,vit:16}));
    tous.forEach(x=>{const S=c.sol(x),gros=x===main,B=c.versCam(S,gros?-.7:-.5);
     vivs.push(c.mousse(S,gros?2.2:1.5,{pal:'mousse',life:1e7,vite:220,reel:1,fout:0,a:.85}));
     vivs.push(c.fleur({x:B.x,y:gros?1.5:1.1,z:B.z},gros?4.2:2.6,{pal:'mord_fleur',ouvre:gros?240:200,reel:1,life:1e7,fout:0,rot:.25}));
     vivs.push(...c.racines(S,c.n2(2,3),gros?1.6:1.2,{pal:'mousse',long:2,haut:1,vite:200,reel:1,life:1e7,fout:0}));
     crocs.push(...machoire2(c,x,gros?1.15:.85,gros?300:260,{avance:gros?1.2:.9}))});
    J.shake(big?580:400);
    await J.tw(780,p=>{
     if(!hit&&main&&Math.random()<(c.low()?.25:.5)){const W=J.wp(main,R(.6,1.6));
      c.spores(c.versCam(W,.4),1,{pal:'mord_venin',sp:1,taille:1.1,life:700})}
     if(p>.42&&!hit){
      doHit();
      tous.forEach(x=>{J.hopU(x,x===main?(big?.85:.6):.5,340);const W=J.wp(x,1.05),F=c.versCam(W,1.3),gros=x===main;F.y=W.y;
       c.spores(F,c.n2(gros?5:3,gros?9:5),{pal:'mord_venin',sp:gros?2.6:1.8,taille:gros?1.4:1.1,life:1100});
       c.seve(F,c.n2(3,gros?7:4),{pal:'mord_bave',sp:3,up:3,taille:1.4});
       c.petales(F,c.n2(2,gros?5:3),{pal:'mord_fleur',sp:3,up:2.4,taille:1.3,life:900});
       if(gros)c.eclats(F,c.n2(4,7),{epines:true,sp:4.5,up:3.5,taille:1.4})});
      bave(c,crocs,c.n2(4,8));
     }
    },J.lin);
   }finally{
    doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore();
    vivs.concat(crocs).forEach(q=>{if(!q)return;if(q.k===-1){q.life=q.age+1;return}q.retire=240;q.life=Math.min(q.life,q.age+240)});
   }
  },

  /* Floraison carnivore (cinématique longue) : la mousse s'étend sous Mordesève, trois boutons carnivores s'ouvrent
     autour de lui, des ronces noires sortent et des spores vertes tournent en montant (1300 ms, comme l'attente d'origine) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();
   c.mousse({x:P.x,z:P.z},2.8,{life:1500,vite:700});
   c.ronces({x:P.x,z:P.z},c.n2(4,6),2.6,{pal:'mord_noire',penche:-.3,haut:2,vite:420,life:1450,retire:240,etal:450});
   for(let i=0;i<3;i++){const a=i/3*6.283+.5;
    c.fleur({x:P.x+Math.cos(a)*2.2,y:.8,z:P.z+Math.sin(a)*2.2},1.6,{pal:'mord_fleur',ouvre:500,life:1400,age:-200-i*180,retire:200})}
   c.orbite(()=>J.wp(u,1.2),c.n2(5,9),1300,{forme:'spore',pal:'mord_venin',r0:3,in:.6,rise:1.6,tours:2,taille:1.3});
   await J.wait(1300);
  }
 });
})();
