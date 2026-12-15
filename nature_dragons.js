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
   Teintes : table de 128 lignes de 4 couleurs (contour, corps, clair, accent), voir PALS ; NatureMoteur.teinte(nom,[4 couleurs])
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
  if(!FL.pdat)FL.pdat=new Uint8Array(4*128*4);
  for(let j=0;j<4;j++){const c=hex(cols[j]||cols[cols.length-1]||'#808080'),o=(i*4+j)*4;FL.pdat[o]=c[0];FL.pdat[o+1]=c[1];FL.pdat[o+2]=c[2];FL.pdat[o+3]=255}
  LC[i]=cols[2]||cols[1];
  if(FL.ptex)FL.ptex.needsUpdate=true;
 }
 PALS.forEach(([n,c],i)=>{NOM[n]=i;ecrisTeinte(i,c)});
 // ajoute (ou remplace) une teinte nommée ; renvoie son numéro, utilisable dans {pal:n} ou {pal:'nom'}
 function teinte(nom,cols){
  if(typeof nom==='number'){ecrisTeinte(Math.max(0,Math.min(127,nom|0)),cols);return nom|0}
  let i=NOM[nom];if(i===undefined){if(LIBRE>127){console.warn('NatureMoteur : plus de place pour la teinte '+nom);return 0}i=NOM[nom]=LIBRE++}
  ecrisTeinte(i,cols);return i;
 }
 const palN=p=>{if(typeof p==='number')return Math.max(0,Math.min(127,Math.round(p)));if(typeof p==='string'&&NOM[p]!==undefined)return NOM[p];return 0};

 /* ------------------------------------------------------------------ nuanceur */
 const VS=`precision highp float;
 uniform mat4 modelViewMatrix,projectionMatrix;attribute vec3 position;attribute vec2 uv;
 attribute vec3 aPos;attribute vec3 aDir;attribute vec2 aSize;attribute vec4 aPar;attribute vec4 aX;
 varying vec2 vU;varying vec4 vP;varying vec4 vX;varying vec2 vS;varying vec2 vUp;
 void main(){
  vU=uv;vP=aPar;vX=aX;vS=aSize;vUp=vec2(0.,1.);float k=aPar.w;
  float sd=aPar.x;float pl=floor(sd/16.+.001);sd-=pl*16.;float gr=step(8.,sd);
  bool sol=abs(k-15.)<.5||abs(k-16.)<.5||(abs(k-10.)<.5&&gr<.5);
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
  float st=(k<.5||abs(k-9.)<.5||abs(k-12.)<.5||abs(k-17.)<.5)?1.:0.;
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
 vec3 pc(float pl,float i){return texture2D(uP,vec2((i+.5)*.25,(pl+.5)/128.)).rgb;}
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
  const pt=new THREE.DataTexture(FL.pdat,4,128,THREE.RGBAFormat);pt.magFilter=pt.minFilter=THREE.NearestFilter;pt.wrapS=pt.wrapT=THREE.ClampToEdgeWrapping;pt.needsUpdate=true;FL.ptex=pt;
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
  const p=Object.assign({k:3,gr:0,pal:PAL,x:0,y:0,z:0,vx:0,vy:0,vz:0,dx:0,dy:1,dz:0,w:1,h:1,gw:0,gh:0,age:0,life:500,sd:Math.random(),a:1,up:0,drag:0,
   fin:.12,fout:.35,f:null,L:0,rv:1,cb:0,cz:0,cw:0,g:H.G(),t0:performance.now()},o);
  p.pal=palN(p.pal);
  if(p.life>=1e6){p.fin=0;p.fout=0}   // forme à durée infinie : apparaît tout de suite, s'éteint à la main (life=age+ms, retire)
  if((p.k===15||p.k===16||(p.k===10&&!p.gr))&&o.dy===undefined){p.dy=0;if(o.dx===undefined){p.dx=Math.random()-.5;p.dz=Math.random()-.5}}
  if(p.pousse)p.rv=0;
  if(p.age<0)p.t0+=-p.age;   // départ retardé : le temps réel commence à la fin du retard
  FL.list.push(p);if(FL.list.length>ST.max)ST.max=FL.list.length;go();return p;
 }
 function go(){
  setup();
  const now=performance.now(),G=H.G();
  if(FL.run&&now-FL.lastTick<600&&FL.g===G){attach();return}
  if(FL.g!==G){FL.list=FL.list.filter(p=>p.g===G)}
  FL.g=G;FL.run=true;FL.lastTick=now;attach();loop();
 }
 function attach(){const T3=H.T3();if(FL.mesh&&T3&&T3.fx&&FL.mesh.parent!==T3.fx)T3.fx.add(FL.mesh)}
 function detach(){if(FL.mesh&&FL.mesh.parent)FL.mesh.parent.remove(FL.mesh);if(FL.geo)FL.geo.instanceCount=0}
 function vider(){FL.list.length=0;FL.run=false;detach()}
 function loop(){
  const D=250;let last=0;const g=FL.g,tok=++FL.tok;   // jeton : une boucle relancée fait sortir l'ancienne
  // garde-fou : combat quitté pendant que des formes vivaient (animations vidées) -> tout est retiré
  // (vérifié toutes les secondes tant que cette boucle est la dernière : un combat quitté juste après un départ de
  //  boucle laissait sinon des formes dans la liste, hors scène, jusqu'au combat suivant)
  const garde=()=>setTimeout(()=>{if(FL.tok!==tok||!FL.run)return;if(FL.g===g&&H.G()!==g)vider();else garde()},1000);garde();
  H.tw(D,p=>{if(FL.tok!==tok)return;const e=p*D,dt=e-last;last=e;tick(dt)},H.lin).then(()=>{
   if(FL.g!==g||FL.tok!==tok)return;
   if(FL.list.length&&H.G()===g)loop();else vider();
  });
 }
 const eo=q=>1-Math.pow(1-Math.max(0,Math.min(1,q)),3);
 function tick(dt){
  FL.lastTick=performance.now();
  if(H.G()!==FL.g){FL.list.length=0;return}
  if(dt<=0)return;const s=dt/1000;FL.t+=s;FL.mat.uniforms.uT.value=FL.t%1000;
  const now=performance.now();
  let cr=null,cu=null;try{const e=H.T3().camera.matrixWorld.elements;cr=[e[0],e[1],e[2]];cu=[e[4],e[5],e[6]]}catch(e){}
  const L=FL.list;let lx=0,ly=0,lz=0,li=0,lb=0,lp=0;
  for(let i=L.length-1;i>=0;i--){
   const p=L[i];p.age+=dt;
   if(p.age>=p.life){L.splice(i,1);continue}
   const ph=p.age/p.life;
   if(p.f){try{const o=PAL;PAL=p.pal;p.f(p,ph,s);PAL=o}catch(e){p.f=null;ST.erreurs++;console.error('natureMoteur',e)}}
   else if(p.age>=0){
    p.vy+=p.up*s;if(p.drag){const k=Math.max(0,1-p.drag*s);p.vx*=k;p.vy*=k;p.vz*=k}
    if(p.sway){const w=Math.sin(p.age*.004+p.sd*20);p.vx+=w*p.sway*s*3;p.vz+=Math.cos(p.age*.0033+p.sd*11)*p.sway*s*2}
    p.x+=p.vx*s;p.y+=p.vy*s;p.z+=p.vz*s;
    if((p.k===9||p.k===12)&&!p.fixe&&(p.vx||p.vy||p.vz)){p.dx=p.vx;p.dy=p.vy;p.dz=p.vz}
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

 const AIDES={add,ronce,ronces,fouet,liane,racine,racines,feuilles,tourbillon,petales,fleur,pollen,spores,champignon,champignons,graine,tirGraine,seve,mousse,herbe,
  rocher,tirRocher,eclats,poussiere,pic,pics,tronc,fissure,onde,chute,orbite,brise,impact,emettre,dome};
 function kit(pal=0){
  const pn=palN(pal),o={};
  for(const n in AIDES){const f=AIDES[n];o[n]=function(){const p0=PAL;PAL=pn;try{return f.apply(null,arguments)}finally{PAL=p0}}}
  Object.assign(o,{pal:pn,mood,zone,versCam,sol,corps,gueule,cibles,eteindre,teinte,P:NOM,low:LOW,R,rs,n2,V});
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
    'squash','near','cut','shot','dim','home','melee','defCharge','ANIM','SIG','A','U','punch','spin','byId','hitStop','slow','punchCam','hand','weakest'];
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
   const sc=new THREE.Scene();sc.add(FL.mesh);
   T3.renderer.compile(sc,T3.camera);
   if(T3.renderer.initTexture){T3.renderer.initTexture(FL.mat.uniforms.uN.value);T3.renderer.initTexture(FL.ptex)}
   chaud=true;
  }catch(e){console.error('NatureMoteur prechauffe',e)}
  finally{if(FL.mesh.parent)FL.mesh.parent.remove(FL.mesh)}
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
 window.NatureMoteur=Object.assign({init,dragon,kit,off,on,vider,origine,teinte,eteindre,P:NOM,_fl:FL,_st:ST,_reg:REG,_orig:ORIG,get jeu(){return H}},AIDES,{mood,zone,versCam,sol,corps,gueule,cibles,low:LOW});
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
    vivs.push(...couronne(c,{x:T.x,y:H+1,z:T.z},3.6*sc,1.6*sc,c.n2(20,40),{sc:1.45,vite:320,etal:380,fleurs:c.n2(4,8)}));
    await J.pose(u,{r:-.5,l:-.5,b:-.25},200);
    // lumière dorée qui descend doucement de la couronne vers chaque allié (lueurs lentes, jamais un tir)
    let lt=0;vivs.push(c.emettre(1e7,()=>{const now=performance.now();if(now-lt<(c.low()?90:40))return;lt=now;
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
   if(Z){let lt=0;c.emettre(700,()=>{const now=performance.now();if(now-lt<(c.low()?50:22))return;lt=now;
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
    vivs.push(c.emettre(1000,()=>{const now=performance.now();if(now-lt<(c.low()?50:25))return;lt=now;n++;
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
/* Mycélia (dragon champignon, mauve, crème, rouge rosé, yeux vert acide) : vrais champignons et vraies spores par NatureMoteur.
   Teintes à elle : amanite rouge à pois crème (icône de la Spore), spores dorées, nuage rose-violet (icône du Nuage de spores),
   grande fleur violette à cœur vert et gaz vert (icône de la Floraison toxique).
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Spore (basic)               : A.proj (faceTo, pose 150, pose 90, vol 340 arc 1.2, dégâts à l'arrivée)
     - Nuage de spores (special)   : cinematiques.js brumeVenimeuse (faceTo, pose 220, tw 880 lin, dégâts à p>.4)
     - Floraison toxique (ult)     : cinematiques.js nuageDeSporesToxiques (faceTo, pose 320, tw 520 easeOut,
                                     tw 680 (lissé, easeIO absent) dégâts à p>.42, tw 280 easeIn)
     - Floraison toxique (cinéma)  : SIG.mycelia charge (7 champignons toutes les 120 ms + gather 700) / fin (wait 900) */
(()=>{
 if(!window.NatureMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 const range=(l,ms)=>l.forEach(q=>{if(q){q.retire=ms;q.life=Math.min(q.life,q.age+ms)}});
 const lisse=e=>e*e*(3-2*e);
 // nuage dessiné par-dessus les fleurs et champignons (sinon la fleur, posée devant, le cache)
 const CH=new WeakMap();
 const petit=()=>{try{return Math.min(innerWidth,innerHeight)<500}catch(e){return false}};
 const dessus=l=>{(l||[]).forEach(q=>{if(q)q.ordre=17});return l};   // ease par défaut du jeu (B.easeIO n'existe pas : tw retombe sur « smooth »)
 const now=()=>performance.now();
 /* Temps réel : le coup de l'ultime déclenche un ralenti (ts 0,1 pendant 0,7 à 1 s) où une gerbe ordinaire reste figée.
    gerbeR : gerbe balistique qui suit l'horloge réelle et s'éteint seule ; fondR : la forme grossit un peu et s'efface en
    ms réelles (rien ne reste posé sur les cibles après le coup). */
 function gerbeR(c,P,n,o){const r=[];
  for(let i=0;i<n;i++){const a=R(0,6.283),e=R(.4,1),vx=Math.cos(a)*o.sp*e,vz=Math.sin(a)*o.sp*e*(o.aplat||1),
    vy=(o.up||0)*R(.55,1.1),d=o.dur*R(.85,1.15),w=o.w*R(.8,1.2),h=o.h*R(.8,1.2),G=o.grav||0,Dr=o.drag||0;
   r.push(c.add({k:o.k,gr:o.gr||0,pal:o.pal,x:P.x,y:P.y,z:P.z,w,h,life:1e7,a:1,opt:i>2?1:0,an:o.tourne?R(0,6.283):undefined,ordre:o.ordre,
    f:q=>{const t=(now()-q.t0)/1000,ee=t*1000/d;if(ee>=1){q.a=0;q.life=q.age+1;return}
     const tt=Dr?(1-Math.exp(-Dr*t))/Dr:t;q.x=P.x+vx*tt;q.z=P.z+vz*tt;q.y=Math.max(.12,P.y+vy*tt-.5*G*t*t);
     if(o.tourne)q.an=a+t*o.tourne;else{const k=Dr?Math.exp(-Dr*t):1;q.dx=vx*k;q.dy=vy*k-G*t;q.dz=vz*k}
     const g=o.gonfle?1+o.gonfle*Math.sqrt(ee):1;q.w=w*g;q.h=h*g;q.a=(o.a||1)*Math.min(1,ee/.06)*Math.min(1,(1-ee)/.45)}}))}
  return r}
 function fondR(l,ms,gros){const T=now();(l||[]).forEach(q=>{if(!q)return;const f0=q.f,a0=q.a,w0=q.w,h0=q.h;
  q.f=(p,ph,s)=>{if(f0)f0(p,ph,s);const e=Math.min(1,(now()-T)/ms);p.a=a0*(1-e);if(gros){const g=1+gros*Math.sqrt(e);p.w=w0*g;p.h=h0*g}if(e>=1)p.life=p.age+1}})}

 NatureMoteur.dragon('mycelia',{
  pal:'champignon',
  teintes:{
   myAmanite:['#3a0806','#d0302a','#f4e6d2','#fff8ee'],     // chapeau rouge, pied crème, pois crème
   mySporeOr:['#3a1e02','#e8a830','#fff0a0','#fffbe0'],      // spores dorées (traînée de l'icône)
   myNuage:['#3c1236','#b0609c','#efc0dc','#ffe6f4'],        // nuage de spores rose-violet
   myFleur:['#1a0424','#7a2aa6','#e4b0fa','#a8ff5a'],        // grande fleur violette, cœur vert acide
   myGaz:['#0a2406','#3a7a22','#8ccc5a','#d8f4b0'],          // gaz toxique vert
   myToxine:['#1a0a24','#6a2c8c','#c27ae8','#a8ff5a']        // spore toxique (violette, lueur verte)
  },

  /* Spore : une amanite rouge à pois pousse à côté de Mycélia ; elle crache une grosse spore dorée qui part en cloche
     avec sa traînée de poussière d'or ; à l'arrivée, nuage doré et rose, et un trio d'amanites pousse au pied de la cible */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;let fait=false;const viv=[];
   try{
    await J.faceTo(u,J.upos(t));
    const S=c.sol(u),T=J.upos(t),dx=T.x-S.x,dz=T.z-S.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l;
    const A=c.versCam({x:S.x+ux*1.5,z:S.z+uz*1.5},1.1);
    viv.push(c.champignon(A,2,{pal:'myAmanite',vite:150,life:1e7}));
    await J.pose(u,{b:-.3},150);
    J.jaw(u,1);J.pose(u,{b:.25},90);
    c.spores({x:A.x,y:2,z:A.z},c.n2(3,5),{pal:'mySporeOr',sp:.8,vy:1.6,taille:1.2,life:700});
    let lt=0;await c.tirGraine(J.mouthP(u),J.wp(t,1.2),340,{forme:6,gr:1,pal:'mySporeOr',sc:3.9,arc:1.2,palTrainee:'mySporeOr',rot:0,
     pendant:(p,e)=>{const now=performance.now();if(e&&now-lt>(c.low()?90:50)){lt=now;c.poussiere({x:e.x,y:e.y,z:e.z},1,{pal:'mySporeOr',taille:.7,sp:.2,vy:.3,life:420,a:.75,etale:.2})}}});
    J.jaw(u,0);J.shake(180);fait=true;ap();
    const W=J.wp(t,1.1),F=c.versCam(W,.7);F.y=W.y;
    c.spores(F,c.n2(6,10),{pal:'mySporeOr',sp:2.8,vy:1.6,taille:1.6,life:900});
    c.poussiere({x:F.x,y:W.y-.1,z:F.z},c.n2(2,3),{pal:'myNuage',taille:1.6,life:800,a:.9,sp:.9});
    c.champignon(c.versCam(c.sol(t),1.1),1.7,{trio:1,pal:'myAmanite',vite:130,life:900});
   }finally{if(!fait)ap();J.jaw(u,0);range(viv,240)}
  },

  /* Nuage de spores : des champignons violets sortent de terre autour de chaque adversaire et soufflent un épais nuage
     rose-violet qui gonfle ; au coup il éclate en spores piquantes ; puis tout rentre sous terre */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,fs=J.foes(u).filter(x=>!x.dead);
   const restore=c.mood('#4b1d6b',.6,.55);
   const viv=[];let fait=false;
   try{
    await J.faceTo(u,J.center(u));J.pose(u,{b:.22,r:-.9,l:-.9},220);J.jaw(u,1);
    J.shake(380);
    fs.forEach(x=>{const S=c.sol(x);
     viv.push(c.mousse(S,1.7,{pal:'champignon',life:1e7,vite:300,a:.75,fleurs:.4}));
     viv.push(...c.champignons(c.versCam(S,-.5),c.n2(2,3),1.5,{sc:1.3,vite:200,life:1e7,etal:140}))});
    let lt=0;
    await J.tw(880,p=>{
     const now=performance.now();
     if(p<.72&&now-lt>(c.low()?130:65)){lt=now;
      fs.forEach(x=>{const S=c.sol(x),a=R(0,6.28),r=R(.9,1.5);
       dessus(c.poussiere({x:S.x+Math.cos(a)*r,y:1.2,z:S.z+Math.sin(a)*r*.6},1,{pal:'myNuage',taille:R(1.6,2.3),vy:2.4,sp:.5,life:900,a:.95}))})}
     if(p>.4&&!fait){fait=true;ap();
      fs.forEach(x=>{const W=J.wp(x,1.3);
       dessus(c.poussiere(W,c.n2(2,3),{pal:'myNuage',taille:2.6,sp:1.6,etale:1.3,life:600,a:.95}));
       c.spores(W,c.n2(5,8),{pal:'myToxine',sp:3,vy:1.4,taille:1.4,life:650});
       J.hopU(x,.6,360)})}
    },J.lin);
   }finally{if(!fait)ap();J.jaw(u,0);restore();range(viv,220)}
  },

  /* Floraison toxique : sous chaque adversaire une grande fleur violette au cœur vert s'ouvre derrière lui, entourée
     d'un cercle de champignons ; un gaz vert monte de son cœur ; au coup la fleur crache un nuage vert et des spores
     toxiques, des pétales violets s'envolent ; puis tout se fane */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big,fs=c.fs.filter(x=>!x.dead);
   const restore=c.mood('#5a1e8a',.5,.45);
   const viv=[],fl=[],tapis=[];let fait=false;
   try{
    await J.faceTo(u,J.center(u));
    J.jaw(u,1);J.pose(u,{b:-.35,r:-.7,l:-.7},320);
    fs.forEach(x=>{const S=c.sol(x),B=c.versCam(S,-.9);
     const ms=c.mousse(S,big?1.4:1.15,{pal:'myFleur',life:1e7,vite:420,a:.55});viv.push(ms);tapis.push(ms);
     const f=c.fleur({x:B.x,y:big?1.9:1.7,z:B.z},big?3.2:2.7,{pal:'myFleur',ouvre:520,life:1e7,rot:.25});
     viv.push(f);fl.push(f);
     const ch=c.champignons(c.versCam(S,-1.2),c.n2(2,3),big?1.8:1.5,{pal:'champignon',sc:1.1,vite:300,life:1e7,etal:200});viv.push(...ch);tapis.push(...ch)});
    await J.tw(520,p=>{
     if(Math.random()<(c.low()?.25:.55)){const x=fs[Math.floor(Math.random()*fs.length)];if(x){const B=c.versCam(c.sol(x),-.9);
      c.spores({x:B.x,y:1.4,z:B.z},1,{pal:'myToxine',sp:1.2,vy:2,taille:.9,life:700})}}
    },J.easeOut);
    J.shake(360);
    let lt=0;
    await J.tw(680,p0=>{const p=lisse(p0);
     const now=performance.now();
     // petit écran ou graphismes bas : deux fois moins de bouffées (le remplissage ralentissait le tour sur téléphone)
     if(p<.42&&now-lt>(c.low()||petit()?150:80)){lt=now;
      fs.forEach(x=>{const B=c.versCam(c.sol(x),-.5);
       dessus(c.poussiere({x:B.x+rs()*.9,y:R(1.3,2.1),z:B.z+rs()*.6},1,{pal:'myGaz',taille:R(.95,1.25),vy:1.8,sp:.9,life:400,a:.5}));
       if(Math.random()<.5)c.spores({x:B.x+rs()*.8,y:R(1.2,2),z:B.z},1,{pal:'myToxine',sp:.8,vy:1.2,taille:.8,life:500})})}
     if(!fait)fl.forEach(f=>{if(f)f.w=f.h=(big?3.2:2.7)*(1+.06*Math.sin(p0*30))});
     if(p>.42&&!fait){fait=true;ap();
      // la fleur éclate : elle s'ouvre d'un coup et s'efface (300 ms réelles), le tapis violet aussi ; spores violettes et
      // vertes, bouffées de gaz et pétales jaillissent pendant le ralenti ; de petits champignons sortent sur les côtés
      fondR(fl,300,.35);fondR(tapis,380,0);
      const e=J.T3().camera.matrixWorld.elements,lx=Math.hypot(e[0],e[2])||1,ax=e[0]/lx,az=e[2]/lx;
      fs.forEach(x=>{const W=J.wp(x,1.2),F=c.versCam(W,.5);F.y=W.y;const B=c.versCam(c.sol(x),-.9),S=c.sol(x);
       const Fl={x:B.x,y:big?1.9:1.7,z:B.z};
       gerbeR(c,Fl,c.n2(3,5),{k:4,pal:'myFleur',sp:4.2,up:3,grav:5,drag:1.4,w:.5,h:.7,dur:620,tourne:6});
       gerbeR(c,{x:F.x,y:W.y,z:F.z},c.n2(5,8),{k:6,gr:1,pal:'myToxine',sp:4.6,up:2.2,grav:2,drag:2,w:.46,h:.46,dur:600});
       gerbeR(c,{x:F.x,y:W.y-.2,z:F.z},c.n2(2,4),{k:6,gr:1,pal:'myGaz',sp:3.6,up:2.6,grav:2,drag:2,w:.5,h:.5,dur:560});
       dessus(gerbeR(c,{x:F.x,y:W.y,z:F.z},c.n2(1,2),{k:13,pal:'myGaz',sp:1.6,up:1.2,drag:2,w:1.1,h:1,dur:480,gonfle:1,a:.55}));
       // petits champignons qui jaillissent sur les côtés puis s'effacent (horloge réelle : partis avant la fin du ralenti)
       [-1,1].forEach(sg=>{const q=c.champignon({x:S.x+ax*sg*1.45,z:S.z+az*sg*1.45},.75,{pal:'champignon',trio:sg>0?1:0,vite:110,reel:1,life:1e7});
        if(q)q.f=p2=>{const e=(performance.now()-p2.t0-420)/220;if(e>0)p2.a=Math.max(0,1-e);if(e>=1)p2.life=p2.age+1}});
       J.hopU(x,big?.85:.6,360)})}
    });
    await J.tw(280,p=>{},J.easeIn);
   }finally{if(!fait)ap();J.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();range(viv,260)}
  },

  /* Floraison toxique (cinématique longue) : sept champignons violets poussent un à un en cercle autour de Mycélia,
     puis des spores tournent et rentrent dans sa gueule (840 + 700 ms comme l'origine) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();const sh=[];
   c.mousse({x:P.x,z:P.z},3,{pal:'champignon',life:2600,vite:900,a:.7,fleurs:.5});
   for(let i=0;i<7;i++){const a=i*Math.PI*2/7;
    const q=c.champignon({x:P.x+Math.cos(a)*2.4,z:P.z+Math.sin(a)*2.4},i%2?1.3:1.1,{trio:i%3===0,vite:200,life:12000});
    if(q)sh.push(q);
    c.spores({x:P.x+Math.cos(a)*2.4,y:1,z:P.z+Math.sin(a)*2.4},c.n2(1,2),{pal:'myToxine',sp:.5,vy:1.5,life:700});
    await J.wait(120)}
   CH.set(u,sh);J.jaw(u,1);
   c.orbite(()=>J.mouthP(u),c.n2(5,8),700,{forme:'spore',pal:'myToxine',r0:3,in:.92,rise:0,tours:1.3,taille:1.2,bouffee:false});
   await J.wait(700);
  },

  /* Floraison toxique (cinématique longue, final) : les champignons éclatent en spores et un nuage rose et vert
     s'étale sur chaque adversaire (900 ms comme l'origine) */
  fin:async(u,t,ap,c)=>{
   const J=c.jeu,fs=J.foes(u).filter(x=>!x.dead);
   const sh=CH.get(u)||[];CH.delete(u);
   sh.forEach(q=>{if(!q)return;c.spores({x:q.x,y:1,z:q.z},c.n2(2,4),{pal:'myToxine',sp:2,vy:1.5,life:700});q.retire=200;q.life=Math.min(q.life,q.age+200)});
   fs.forEach(x=>{const S=c.sol(x);
    c.poussiere({x:S.x,y:1,z:S.z},c.n2(2,3),{pal:'myNuage',taille:1.9,sp:1,etale:1.4,life:1100,a:.85});
    c.poussiere({x:S.x,y:1.6,z:S.z},c.n2(1,2),{pal:'myGaz',taille:1.6,sp:.8,etale:1,life:1000,a:.8});
    c.champignon(c.versCam(S,1),1.1,{trio:1,vite:160,life:900})});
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
   if(Z){let lt=0;c.emettre(700,()=>{const now=performance.now();if(now-lt<(c.low()?50:22))return;lt=now;
    c.add({opt:1,k:3,pal:Math.random()<.5?'seqFeuille':(Math.random()<.5?'seqFeuilleClaire':'automne'),x:Z.cx+rs()*Z.rx*2,y:R(5,7),z:Z.cz+rs()*Z.rz*2,vy:-4.5,vx:rs()*.6,vz:rs()*.4,sway:1.6,
     w:.6,h:.8,an:R(0,6),rot:R(-5,5),flip:R(3,6),life:R(1100,1400),fin:.05,fout:.25,a:1,sol:1})})}
   await J.wait(1120);
  }
 });
})();

/* ===== nature_gaia.js ===== */
/* Gaïa (dragon-monde, vert profond, crème et or, ailes de plumes, étoiles) : vraie nature par NatureMoteur.
   Mère nature : souffle vert semé d'étincelles d'or, jeunes pousses qui s'éveillent, et dans sa colère des racines
   géantes qui crèvent le sol sous un halo de lumière dorée. Ses soins restent doux (pollen qui monte, ondes claires).
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Souffle de vie (basic)      : A.breath n:12 (faceTo, pose 160, pose 100, 12 bouffées toutes les 32 ms,
                                     dégâts à la 8e, fin de bouche après la 12e)
     - Éveil de la forêt (special) : cinematiques.js arbreMondeVie (pose 200, tw 640 easeOut, effet à p>.4, pose 180)
     - Colère de Gaïa (ult)        : cinematiques.js pluieDeCristauxEmeraude (faceTo, envol 340 easeOut, chute 680 easeIn,
                                     dégâts, retour 480 easeOut)
     - Colère de Gaïa (cinéma)     : SIG.gaia charge (orbitals 1400) / fin (crack + piliers, attente 800) */
(()=>{
 if(!window.NatureMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 function droite(J){const e=J.T3().camera.matrixWorld.elements,l=Math.hypot(e[0],e[2])||1;return[e[0]/l,e[2]/l]}
 const range=(v,ms)=>v.forEach(q=>{if(!q)return;q.retire=ms;q.life=Math.min(q.life,q.age+ms)});
 const now=()=>performance.now();
 /* Formes « temps réel » : leur mouvement suit l'horloge réelle, pas celle du jeu. Le coup de l'ultime déclenche un ralenti
    (ts 0,1 pendant 0,7 à 1 s) : une onde ou une gerbe ordinaire y reste figée, invisible ; celles-ci éclatent pendant le ralenti
    et s'éteignent seules (life remis à age+1 à la fin, rien ne reste). */
 function ondeR(c,P,r0,r1,dur,pal,o={}){const A=o.a||1;
  return c.add({k:16,gr:o.doux?1:0,pal,x:P.x,y:.05,z:P.z,w:r0*2.5,h:r0*2.5,life:1e7,a:A,
   f:q=>{const e=(now()-q.t0)/dur;if(e>=1){q.a=0;q.life=q.age+1;return}const r=r0+(r1-r0)*(1-Math.pow(1-e,2.2));q.w=q.h=r*2.5;q.a=A*Math.min(1,e/.05)*Math.min(1,(1-e)/.5)}})}
 // gerbe balistique en temps réel : o.k, o.gr, o.pal, o.sp (vitesse au sol), o.up, o.grav, o.drag, o.w, o.h, o.dur (ms),
 // o.etoile (directions régulières), o.aplat (part de la profondeur), o.tourne (rad/s, formes qui tournent), o.gonfle
 function gerbeR(c,P,n,o){const r=[];
  for(let i=0;i<n;i++){const a=o.etoile?i/n*6.283+R(-.15,.15):R(0,6.283),e=o.etoile?R(.8,1):R(.4,1),vx=Math.cos(a)*o.sp*e,vz=Math.sin(a)*o.sp*e*(o.aplat||1),
    vy=(o.up||0)*R(.55,1.1),d=o.dur*R(.85,1.15),w=o.w*R(.85,1.15),h=o.h*R(.85,1.15),G=o.grav||0,Dr=o.drag||0;
   r.push(c.add({k:o.k,gr:o.gr||0,pal:o.pal,x:P.x,y:P.y,z:P.z,w,h,life:1e7,a:1,opt:i>2?1:0,an:o.tourne?R(0,6.283):undefined,cz:o.cz||0,cb:o.cb||0,
    f:q=>{const t=(now()-q.t0)/1000,ee=t*1000/d;if(ee>=1){q.a=0;q.life=q.age+1;return}
     const tt=Dr?(1-Math.exp(-Dr*t))/Dr:t;q.x=P.x+vx*tt;q.z=P.z+vz*tt;q.y=Math.max(.12,P.y+vy*tt-.5*G*t*t);
     if(o.tourne)q.an=a+t*o.tourne;else{const k=Dr?Math.exp(-Dr*t):1;q.dx=vx*k;q.dy=vy*k-G*t;q.dz=vz*k}
     const g=o.gonfle?1+o.gonfle*Math.sqrt(ee):1;q.w=w*g;q.h=h*g;q.a=Math.min(1,ee/.06)*Math.min(1,(1-ee)/.45)}}))}
  return r}

 // jeune pousse : tige verte courbée qui sort du sol, deux à quatre feuilles qui s'ouvrent le long et au sommet
 function pousse(c,P,h,o={}){
  const v=[],d=o.dir||[rs()*.3,1,rs()*.2],n=o.n===undefined?c.n2(2,3):o.n,dl=o.age||0;
  v.push(c.ronce(P,{lisse:1,pal:'gaiaTige',haut:h*.92,larg:h*.32,courbe:o.courbe===undefined?R(-.6,.6):o.courbe,dir:d,vite:o.vite||300,reel:1,life:1e7,age:dl}));
  for(let i=0;i<n;i++){const f=.55+i/Math.max(1,n-1)*.5,sg=i%2?1:-1;
   v.push(c.add({k:3,pal:i===n-1?'gaiaFeuilleClaire':'gaiaFeuille',x:P.x+d[0]*h*f+sg*h*.16*(i===n-1?0:1),y:h*f*.95,z:P.z+d[2]*h*f,w:h*.38,h:h*.5,an:i===n-1?0:sg*.7,rot:sg*.25,flip:R(1,2),
    croit:240,reel:1,life:1e7,age:dl-120-i*70,fin:0,fout:0,a:1}))}
  return v;
 }
 // racine géante qui crève le sol (tige d'écorce épaisse, pointue) + racine arquée + terre qui vole
 function crevasse(c,P,h,o={}){
  const v=[],a=o.a===undefined?R(0,6.283):o.a,pk=o.penche===undefined?.35:o.penche;
  // tige d'écorce épaisse (larg ≈ moitié de la hauteur) et bien courbée : une racine tordue, pas un piquet
  v.push(c.ronce(P,{lisse:1,pal:'gaiaRacine',haut:h,larg:h*(o.ep||.5),courbe:(Math.random()<.5?-1:1)*R(.75,1),dir:[Math.cos(a)*pk,1,Math.sin(a)*pk],vite:o.vite||160,reel:1,life:o.life||1e7,age:o.age||0,retire:o.life?260:undefined}));
  return v;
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
   gaiaRacine:['#140a04','#5e3c20','#e0aa3c','#ffd166'],       // racines de la colère (rehaut doré)
   gaiaFeuilleOr:['#4a3004','#d89a28','#ffe080','#fff8d0'],   // feuilles dorées (ses ultimes)
   gaiaFaille:['#1c1206','#4a3418','#9a8a3a','#ffd166']        // sol fendu, cœur d'or
  },

  /* Souffle de vie : un souffle vert tourbillonnant, semé de feuilles et d'étincelles d'or, part de sa gueule ; à la
     8e bouffée (le coup) il s'enroule autour de la cible en spirale de feuilles et d'or. L'allié le plus blessé reçoit
     ensuite une petite onde douce et du pollen qui monte (le soin de 6 %), rien ne vole vers lui */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;let fait=false;
   const w=J.weakest?J.weakest(J.allies(u)):null;
   try{
    await J.faceTo(u,J.upos(t));
    await J.pose(u,{b:-.3},160);J.pose(u,{b:.3},100);
    J.jaw(u,1);
    const tgt=()=>{const W=J.wp(t,1.2),F=c.versCam(W,.5);F.y=W.y;return F};
    c.brise(()=>J.mouthP(u),tgt,384,{larg:2,pal:'gaiaBrise',feuilles:0,vit:16,cone:.7});
    // le souffle : feuilles et étincelles d'or qui filent en spirale de la gueule à la cible
    let lt=0;const rt=droite(J);
    const filet=(pal,k,w,h,ph0,rr)=>c.add({opt:1,k,pal,w,h,life:R(260,320),fin:.08,fout:.25,a:1,an:R(0,6),rot:k===3?R(6,10):0,flip:k===3?R(4,8):0,
     f:(q,ph)=>{const A=J.mouthP(u),B=tgt(),a=ph0+ph*7,r=rr*(.35+ph*.8);q.x=A.x+(B.x-A.x)*ph+rt[0]*Math.cos(a)*r;q.y=A.y+(B.y-A.y)*ph+Math.sin(a)*r;q.z=A.z+(B.z-A.z)*ph+rt[1]*Math.cos(a)*r;if(k===17){q.dx=B.x-A.x;q.dy=B.y-A.y;q.dz=B.z-A.z}}});
    for(let i=0;i<12;i++){
     const now=performance.now();
     if(now-lt>(c.low()?60:0)){lt=now;
      for(let j=0;j<c.n2(1,2);j++)filet(j%2?'gaiaFeuille':'gaiaFeuilleClaire',3,.52,.72,i*1.3+j*3.1,R(.5,.8));
      filet('gaiaOr',6,.34,.34,i*1.3+1.6,R(.4,.7));
      if(!c.low())filet('gaiaBrise',17,.5,1.4,i*1.3+.8,R(.3,.5))}
     if(i===7){fait=true;ap();if(J.squash)J.squash(t,.25,350);
      const P=tgt();
      c.tourbillon(()=>{const p=J.upos(t);return{x:p.x,y:.2,z:p.z}},1.5,{n:c.n2(6,10),haut:2.6,tours:1.3,life:700,taille:1.3,pal:'gaiaFeuilleClaire'});
      c.feuilles(P,c.n2(4,7),{pal:'gaiaFeuille',sp:3.2,up:2.4,taille:1.25,life:850});
      c.pollen(P,c.n2(4,6),{pal:'gaiaOr',etale:1.2,vy:1.6,vie:.6,taille:1.2});
      c.onde(c.versCam(c.sol(t),.3),.4,2.2,{pal:'gaiaBrise',life:520});
     }
     await J.wait(32);
    }
    J.jaw(u,0);
    if(w&&!w.dead){const S=c.sol(w);
     c.onde(S,.3,1.5,{doux:true,pal:'pollen',life:700});
     c.pollen({x:S.x,y:.4,z:S.z},c.n2(2,4),{etale:1,vy:.6,vie:.9,taille:1})}
   }finally{if(!fait)ap();J.jaw(u,0)}
  },

  /* Éveil de la forêt (soin + ATQ+ à tous les alliés) : autour de chaque allié de jeunes pousses sortent de terre et
     ouvrent leurs feuilles, l'herbe et la mousse poussent, des étincelles d'or montent (l'attaque qui s'éveille).
     Pas de grand arbre (≠ Arbre-monde de Sylve), pas de troncs (≠ Forêt éternelle de Séquoia) */
  special:async(u,t,ap,c)=>{
   const J=c.jeu;let fait=false;const vivs=[];
   let al=J.allies(u).filter(x=>x&&!x.dead);if(!al.length)al=[u];
   try{
    const [ax,az]=droite(J),cam=J.T3().camera.position;
    al.forEach((x,j)=>{const S=c.sol(x),ac=Math.atan2(cam.z-S.z,cam.x-S.x);
     vivs.push(c.mousse(S,1.5,{pal:'mousse',fleurs:.8,life:1e7,vite:380,reel:1}));
     vivs.push(...c.herbe(S,c.n2(2,4),1.2,{life:1e7,taille:1.1,vite:260,reel:1}));
     const np=c.n2(2,3);
     for(let i=0;i<np;i++){const a=ac+Math.PI*.5+(i/(np-1||1))*Math.PI*1+R(-.2,.2),r=R(1.15,1.45),sg=Math.cos(a-ac-Math.PI/2)>0?1:-1;   // côtés et arrière
      vivs.push(...pousse(c,{x:S.x+Math.cos(a)*r,y:0,z:S.z+Math.sin(a)*r},R(2.2,2.9),{dir:[Math.cos(a)*.25,1,Math.sin(a)*.25],courbe:sg*.5,vite:300,age:-j*40-i*60}))}
    });
    await J.pose(u,{r:-.5,l:-.5,b:-.25},200);
    await J.tw(640,p=>{
     if(p>.4&&!fait){fait=true;ap();
      al.forEach(x=>{const S=c.sol(x);
       c.onde(S,.4,2,{doux:true,pal:'gaiaOr',life:780});
       c.pollen({x:S.x,y:.4,z:S.z},c.n2(4,7),{pal:'gaiaOr',etale:1.3,vy:1.3,vie:.9,taille:1.15});
       c.pollen({x:S.x,y:.4,z:S.z},c.n2(1,3),{pal:'pollen',etale:1,vy:.7,vie:1.1,taille:1})});
     }
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},180);
   }finally{
    if(!fait)ap();J.pose(u,{r:0,l:0,b:0},100);
    range(vivs,320);
   }
  },

  /* Colère de Gaïa : elle s'élève ; un anneau de feuilles d'or et de pétales tourne autour de chaque adversaire, à
     mi-hauteur, semé d'étincelles d'or ; le sol se fend d'or sous eux, des pointes de racines percent, puis des racines
     géantes effilées à rehaut doré jaillissent (dressées avant le coup) ; au coup une onde dorée large, un éclat d'étoiles
     d'or, terre et rochers qui volent ; ses alliés reçoivent une onde douce et du pollen (le soin de 15 %) ; tout rentre */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const tgt=ab.t==='enemy'&&t&&!t.dead?J.wp(t,.2):J.center(u);
   const restore=c.mood('#3a5a10',.5,.46);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const vivs=[];
   try{
    await J.faceTo(u,tgt);
    m.fly=1;J.pose(u,{b:-.4,r:-1.1,l:-1.1},320);
    const Z=c.zone(fs)||{cx:tgt.x,cz:tgt.z,rx:2.5,rz:2.2};
    // halo : un anneau de feuilles dorées et de pétales en orbite autour de chaque adversaire, à mi-hauteur (sous les
    // étiquettes), qui se resserre ; étincelles d'or (étoiles)
    fs.forEach((x,j)=>{const H=()=>J.wp(x,.6);
     vivs.push(...c.orbite(H,c.n2(3,5),1e7,{forme:'feuille',pal:'gaiaFeuilleOr',r0:big?2.3:1.9,in:0,rise:0,tours:1e7/1900,taille:2.4,bouffee:false}));
     vivs.push(...c.orbite(H,c.n2(2,3),1e7,{forme:'petale',pal:'gaiaRose',r0:big?2.1:1.7,in:0,rise:0,tours:-1e7/2300,taille:1.9,bouffee:false}))});
    await J.tw(340,p=>{m.inner.position.y=(big?5.2:4.2)*p;
     if(Math.random()<(c.low()?.2:.45)){const x=fs[Math.floor(Math.random()*fs.length)];if(x){const W=J.wp(x,.8);c.spores(W,1,{pal:'gaiaOr',sp:1.6,vy:.4,taille:.8,life:500})}}
    },J.easeOut);
    J.jaw(u,1);
    {const Zb=c.versCam({x:Z.cx,z:Z.cz},-.6);vivs.push(c.fissure(Zb,Math.max(Z.rx,Z.rz)*.7,{pal:'gaiaFaille',vite:520,life:1e7}))}   // reculée : son bord avant reste loin des étiquettes
    const crown=fs.map(x=>({x,go:false,tot:false}));
    await J.tw(680,p=>{
     // terre qui se soulève
     if(Math.random()<(c.low()?.2:.45)){const x=fs[Math.floor(Math.random()*fs.length)];if(x){const S=c.sol(x),a=R(0,6.28);c.eclats({x:S.x+Math.cos(a)*1.3,y:.2,z:S.z+Math.sin(a)*1.3},1,{pal:'terre',sp:1,up:3,taille:.8})}}
     // les pointes des racines percent d'abord, puis les racines géantes jaillissent (temps réel : dressées avant le coup)
     crown.forEach((o,j)=>{const S=c.sol(o.x);
      if(!o.tot&&p>.15+j*.05){o.tot=true;
       // faille reculée (centre 0,7 m derrière la cible, rayon 1,5) : le bord avant ne passe pas sous l'étiquette
       vivs.push(c.fissure(c.versCam(S,-.7),big?1.7:1.5,{pal:'gaiaFaille',vite:160,reel:1,life:1e7}));
       const cam0=J.T3().camera.position,ac0=Math.atan2(cam0.z-S.z,cam0.x-S.x);
       // racines qui rampent : arcs effilés qui sortent de la faille et y replongent, de part et d'autre (icône : racines tordues au sol)
       for(let i=0,n=c.n2(1,2);i<n;i++){const a=ac0+Math.PI*(i%2?.7:1.3)+R(-.15,.15);vivs.push(c.racine({x:S.x+Math.cos(a)*1.3,z:S.z+Math.sin(a)*1.3},{pal:'gaiaRacine',long:big?3:2.6,haut:big?1.1:.9,vite:220,reel:1,life:1e7,fout:0}))}}
      if(!o.go&&p>.5){o.go=true;const n=c.n2(3,4),cam=J.T3().camera.position,ac=Math.atan2(cam.z-S.z,cam.x-S.x);
       for(let i=0;i<n;i++){const a=ac+Math.PI*.65+i/(n-1||1)*Math.PI*.7,r=R(1,1.3);   // derrière et un peu sur les côtés, jamais côté caméra
        vivs.push(...crevasse(c,{x:S.x+Math.cos(a)*r,y:0,z:S.z+Math.sin(a)*r},(big?2.4:2.2)*R(.92,1.05),{a:a+Math.PI,penche:.5,vite:140,age:-i*25,ep:.6}))}
       c.poussiere({x:S.x,y:.4,z:S.z},c.n2(1,2),{taille:1.3,life:700})}});
    },J.easeIn);
    J.shake(420);
    doHit();
    // au coup (temps réel : le ralenti du coup ne les fige pas) : le halo de feuilles d'or éclate vers l'extérieur, éclair
    // d'or en étoile, onde dorée large et anneau vert au sol, terre et rochers qui volent
    vivs.forEach(q=>{if(q&&(q.k===3||q.k===4))q.life=Math.min(q.life,q.age+1)});
    // ondes centrées 0,8 m derrière la cible, rayon 2,2 au plus : leur bord avant reste au-dessus de la ligne des étiquettes
    fs.forEach(x=>{const W=J.wp(x,.9),F=c.versCam(W,.8);F.y=W.y;const S=c.sol(x),Fs=c.versCam(S,-.3),Sb=c.versCam(S,-.8);
     ondeR(c,Sb,.6,2.2,560,'gaiaOr');
     ondeR(c,Sb,.4,1.6,460,'gaiaBrise',{doux:1});
     gerbeR(c,{x:F.x,y:W.y,z:F.z},1,{k:6,pal:'gaiaOr',sp:0,up:0,w:1.3,h:1.3,dur:360,gonfle:1.4});
     gerbeR(c,{x:F.x,y:W.y,z:F.z},c.n2(5,8),{k:12,pal:'gaiaOr',sp:7.5,up:1.2,drag:3,w:.26,h:1,dur:420,etoile:1,aplat:.7});
     gerbeR(c,{x:F.x,y:W.y,z:F.z},c.n2(3,4),{k:3,pal:'gaiaFeuilleOr',sp:4.5,up:3.2,grav:7,drag:1.2,w:.62,h:.88,dur:640,tourne:7});
     gerbeR(c,{x:Fs.x,y:.4,z:Fs.z},c.n2(2,3),{k:12,pal:'terre',sp:2.6,up:5.5,grav:15,w:.34,h:.5,dur:620});
     gerbeR(c,{x:Fs.x,y:.5,z:Fs.z},1,{k:11,gr:1,cz:1,pal:'pierre',sp:2.4,up:5,grav:15,w:.55,h:.5,dur:680,tourne:6});
     c.poussiere({x:Fs.x,y:.5,z:Fs.z},1,{pal:'terre',taille:1.3,sp:1.4,life:700})});
    J.allies(u).filter(x=>!x.dead).forEach(x=>{const S=c.sol(x);
     c.onde(c.versCam(S,-.5),.4,1.5,{doux:true,pal:'pollen',life:800});
     c.pollen({x:S.x,y:.4,z:S.z},c.n2(2,4),{etale:1.1,vy:.7,vie:1.1,taille:1.1})});
    await J.tw(480,p=>{m.inner.position.y=(big?5.2:4.2)*(1-p)},J.easeOut);
   }finally{
    doHit();J.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();
    vivs.forEach(q=>{if(!q)return;if(q.k===6||q.k===4){q.life=Math.min(q.life,q.age+1);return}q.retire=260;q.life=Math.min(q.life,q.age+260)});
   }
  },

  /* Colère de Gaïa (cinématique longue) : la mousse fleurit sous Gaïa, des fleurs s'ouvrent autour d'elle, pétales
     roses et étincelles d'or tournent en montant (1400 ms comme les orbitals d'origine) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();
   c.onde({x:P.x,z:P.z},.5,4.4,{doux:true,pal:'gaiaOr',life:1400});
   c.onde({x:P.x,z:P.z},.3,3,{doux:true,pal:'gaiaOr',life:1100});
   c.fissure({x:P.x,z:P.z},2.4,{pal:'gaiaFaille',vite:700,life:1500});
   c.orbite(()=>J.wp(u,1.2),c.n2(5,9),1400,{forme:'feuille',pal:'gaiaFeuilleOr',r0:3.2,in:.7,rise:2.8,tours:2.4,taille:1.5});
   c.orbite(()=>J.wp(u,1.2),c.n2(4,7),1400,{forme:'spore',pal:'gaiaOr',r0:2.8,in:.6,rise:3,tours:-2,taille:1.2});
   c.emettre(1400,()=>{if(Math.random()<(c.low()?.1:.22))c.pollen({x:P.x+rs()*3.4,y:.3,z:P.z+rs()*3.4},1,{pal:'gaiaOr',vy:1.4,vie:.9,taille:1.1})});
   await J.wait(1400);
  },

  /* Colère de Gaïa (cinématique longue, final) : faille d'or et racines au milieu du camp adverse, ondes douces et
     pollen qui monte sur ses alliés (attente 800 comme l'origine) */
  fin:async(u,t,ap,c)=>{
   const J=c.jeu,fs=J.foes(u).filter(x=>!x.dead),Z=c.zone(fs);
   if(Z){c.fissure(c.versCam({x:Z.cx,z:Z.cz},-.8),Math.max(Z.rx,Z.rz)*.9,{pal:'gaiaFaille',vite:300,life:1400});
    const cam=J.T3().camera.position;
    fs.forEach(x=>{const S=c.sol(x),ac=Math.atan2(cam.z-S.z,cam.x-S.x);for(let i=0,n=c.n2(2,3);i<n;i++){const a=ac+Math.PI*.65+i/(n-1||1)*Math.PI*.7+R(-.1,.1);crevasse(c,{x:S.x+Math.cos(a)*1.2,y:0,z:S.z+Math.sin(a)*1.2},R(2,2.4),{a:a+Math.PI,penche:.35,vite:200,life:1100})}})}
   J.allies(u).filter(x=>!x.dead).forEach(x=>{const S=c.sol(x);
    c.onde(S,.4,1.8,{doux:true,pal:'pollen',life:900});
    c.pollen({x:S.x,y:.4,z:S.z},c.n2(2,4),{etale:1,vy:.8,vie:1.1,taille:1.1})});
   await J.wait(800);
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
/* Sylvaris (Venin de la canopée, empoisonneur, vert très sombre, vert acide, violet) : vrai venin par NatureMoteur.
   Teintes à elle : venin vert acide (icônes de la Morsure verte et de la Curée), nuage de spores vert acide à vrilles
   violettes (icône des Spores), éclaboussure violette (icône de la Curée).
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Morsure verte (basic)  : A.bite (runTo 340, pose 130, jaw, tw 90 easeIn, dégâts, tw 140 retour)
     - Spores (special)       : cinematiques.js marteauDeLaMontagne (faceTo, montée 440 easeOut, chute 250 easeIn,
                                dégâts, tw 680 lin) — tirée au hasard du jeu parmi les cinématiques libres, mesurée en jeu
     - Curée (ult)            : cinematiques.js voleeDeFleches (faceTo, montée 360 easeOut, tw 840 lin dégâts à p>.38,
                                descente 240 easeIn) — idem
     - Curée (cinéma)         : pas de SIG.sylvaris : defCharge (attente 1300 ms) */
(()=>{
 if(!window.NatureMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 const range=(l,ms)=>l.forEach(q=>{if(q){q.retire=ms;q.life=Math.min(q.life,q.age+ms)}});
 function ecran(J){const e=J.T3().camera.matrixWorld.elements;return{r:[e[0],e[1],e[2]],h:[e[4],e[5],e[6]]}}
 /* étoile en TEMPS RÉEL (le ralenti du coup ne la retient pas) : n gouttes lancées depuis F dans le plan de l'écran,
    freinées, gravité, étirées dans le sens de leur vitesse, fondu sur la fin ; o.pal(i), o.v0/v1, o.T (s), o.w0/w1/h0/h1,
    o.grav, o.bas (part gardée vers le bas) */
 function etoile(c,F,n,o){
  const E=ecran(c.jeu),res=[];let t0=0;   // t0 pris à la première image affichée après le coup (le jeu fige parfois l'écran au coup)
  for(let i=0;i<n;i++){const an=i/n*6.283+R(-.18,.18),v=R(o.v0,o.v1),sa=Math.sin(an),cx=Math.cos(an),cy=sa<0?sa*(o.bas===undefined?.6:o.bas):sa+.25;
   const ux=E.r[0]*cx+E.h[0]*cy,uy=E.r[1]*cx+E.h[1]*cy,uz=E.r[2]*cx+E.h[2]*cy,Tm=o.T*R(.85,1.1),g=o.grav||0;
   const q=c.add({k:o.k||9,pal:o.pal(i),x:F.x,y:F.y,z:F.z,dx:ux,dy:uy,dz:uz,w:R(o.w0,o.w1),h:R(o.h0,o.h1),life:1e7,a:1,opt:i>3?1:0,ordre:o.ordre||15,
    f:(p)=>{if(!t0)t0=performance.now();const t=(performance.now()-t0)/1000;if(t>=Tm){p.a=0;p.life=p.age+1;return}
     const fr=o.frein===undefined?.8:o.frein,d=v*(t-t*t/(2*Tm)*fr),dy=.5*g*t*t;p.x=F.x+ux*d;p.y=F.y+uy*d-dy;p.z=F.z+uz*d;
     const vv=v*(1-t/Tm*fr);p.dx=ux*vv;p.dy=uy*vv-g*t;p.dz=uz*vv;
     const k=t/Tm;p.a=k>.5?Math.max(0,1-(k-.5)/.5):1}});
   if(q)res.push(q)}
  return res;
 }

 // mâchoire de gros crocs courbes (contour sombre, pointe claire) qui se referme sur le point W (rangée du haut pointes
 // en bas, rangée du bas pointes en haut) et reste fermée jusqu'à la fin de sa vie
 function machoire(c,W,sc,ferme,vie){
  const J=c.jeu,E=ecran(J),res=[],n=c.n2(4,5),t0=performance.now();
  for(let r=0;r<2;r++){const s=r?-1:1;
   for(let i=0;i<n;i++){const o=(i-(n-1)/2+(r?.5:0))*.5*sc,ux=E.r[0]*o,uy=E.r[1]*o,uz=E.r[2]*o,bord=i===0||i===n-1;
    const q=c.add({k:12,gr:1,pal:'syCrocUni',w:.6*sc*(bord?.85:1),h:(bord?1:1.3)*sc,dx:-E.h[0]*s+E.r[0]*o*.15,dy:-E.h[1]*s,dz:-E.h[2]*s+E.r[2]*o*.15,fixe:1,life:vie,fin:.02,fout:.15,a:1,ordre:13,
     f:(p)=>{const k=Math.min(1,(performance.now()-t0)/ferme),e=k*k,d=(1.35-.75*e)*sc;p.x=W.x+ux+E.h[0]*d*s;p.y=W.y+uy+E.h[1]*d*s;p.z=W.z+uz+E.h[2]*d*s}});
    if(q)res.push(q)}}
  return res;
 }

 NatureMoteur.dragon('sylvaris',{
  pal:'syVenin',
  teintes:{
   syVenin:['#0a2006','#4ec81a','#c6ff78','#f4ffd8'],       // venin vert acide
   syCroc:['#0e2a08','#7ae03a','#e6ffb8','#ffffff'],         // croc vert pâle à pointe claire
   syCrocUni:['#0a2006','#58d020','#c8ff80','#ffffff'],      // croc de venin uni (contour très sombre, pointe blanche)
   syCrocG:['#030a02','#2f7a14','#8ae844','#f2ffd4'],        // croc géant : contour noir-vert, base vert foncé, pointe claire
   syBouffee:['#0c2a06','#4a9e1c','#a6e860','#e8ffc8'],      // bouffées pleines du nuage de spores (contour sombre, rehaut clair)
   syViolet:['#1e0830','#8a36c8','#d8a2ff','#f6e8ff'],       // venin violet (éclaboussure)
   syNuage:['#0c2a06','#58b424','#b8f070','#e8ffc8'],        // nuage de spores vert acide
   syVrille:['#0c0216','#6a2a9c','#b678ea','#e6c8ff'],       // vrilles violettes (contour noir-violet)
   sySpore:['#140a20','#4a8a1a','#a8f05a','#c77dff']         // spore verte à lueur violette
  },

  /* Morsure verte : en avançant il bave un venin vert ; au moment de la morsure deux rangées de crocs verts se
     referment sur la cible, le venin gicle et dégouline, une bouffée de spores violettes */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;let fait=false;
   const bave=c.emettre(560,()=>{if(Math.random()<(c.low()?.2:.4)){const M=J.mouthP(u);c.seve(M,1,{pal:'syVenin',sp:.3,up:.2,grav:9,taille:1.1,life:500})}});
   try{
    await J.runTo(u,J.near(u,t,2.9),340);
    await J.pose(u,{b:-.35},130);J.jaw(u,1);
    const W0=J.wp(t,1.4),W=c.versCam(W0,1.9);W.y=W0.y;
    const cr=machoire(c,W,1.6,90,520);
    const a=J.upos(u).clone(),b=J.near(u,t,2.1);
    await J.tw(90,p=>{J.upos(u).lerpVectors(a,b,p);u.m.body.rotation.x=-.35+.95*p},J.easeIn);
    J.jaw(u,0);J.shake(170);fait=true;ap();
    c.seve(W,c.n2(6,9),{pal:'syVenin',sp:3,up:2.8,taille:1.9,life:750});
    c.seve({x:W.x,y:W.y-.3,z:W.z},c.n2(2,4),{pal:'syVenin',sp:.4,up:.2,grav:7,taille:1.3,life:800});
    c.spores(W,c.n2(3,5),{pal:'sySpore',sp:1.8,vy:1,taille:1.1,life:700});
    // deux grosses gouttes de venin tombent des crocs du haut
    cr.filter(q=>q&&q.dy<0).slice(1,3).forEach((q,i)=>c.add({k:9,pal:i?'syViolet':'syVenin',x:q.x,y:q.y-.5,z:q.z,vx:0,vy:-.6,vz:0,dx:0,dy:-1,dz:0,up:-7,w:.5,h:1,life:520,age:-i*60,fin:.05,fout:.3,a:1,ordre:14}));
    c.poussiere({x:W.x,y:W.y-.2,z:W.z},1,{pal:'syVrille',taille:1.2,life:600,a:.7});
    await J.tw(140,p=>J.upos(u).lerpVectors(b,a,p));
   }finally{if(!fait)ap();J.jaw(u,0);if(bave)bave.life=Math.min(bave.life,bave.age+1)}
  },

  /* Spores : Sylvaris bondit au-dessus de l'arène ; au-dessus de la cible une grosse cosse de spores verte gonfle et
     se charge de nuage ; elle tombe avec lui et éclate : un énorme nuage vert acide roule sur tout le camp adverse,
     des vrilles violettes sortent du sol et s'enroulent autour de chaque adversaire, les spores pleuvent ; tout se dissipe */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,fs=J.foes(u).filter(x=>!x.dead);
   const one=t&&!t.dead;const T=one?J.upos(t).clone():J.center(u).clone();
   const restore=c.mood('#1e4a12',.55,.5);
   const oPos=m.outer.position.clone();
   const viv=[];let fait=false;
   try{
    await J.faceTo(u,T);
    m.fly=1;const hSky=6.2;
    J.pose(u,{b:-.45,r:-1.25,l:-1.25},380);
    // la cosse : grosse spore piquante au-dessus de la cible, qui gonfle
    const cosse=c.add({k:6,gr:1,pal:'sySpore',x:T.x,y:9,z:T.z,w:.4,h:.4,life:1e7,fin:0,fout:0,a:1,L:.25});
    if(cosse)viv.push(cosse);
    let lt=0;
    await J.tw(440,p=>{
     m.inner.position.y=hSky*p;
     if(cosse){cosse.w=cosse.h=.4+2.6*p;cosse.y=9-1*p}
     const now=performance.now();if(now-lt>(c.low()?110:55)){lt=now;
      c.poussiere({x:T.x+rs()*2.2,y:8.6+rs()*1,z:T.z+rs()*1.4},1,{pal:'syNuage',taille:R(.9,1.3),vy:-.6,sp:.2,life:520,a:.8})}
    },J.easeOut);
    J.pose(u,{b:.55,r:.65,l:.65},220);
    await J.tw(250,p=>{
     m.inner.position.y=hSky*(1-p);
     if(cosse)cosse.y=8-6.9*p;
     if(cosse&&Math.random()<.6)c.spores({x:cosse.x,y:cosse.y+.6,z:cosse.z},1,{pal:'sySpore',sp:.6,vy:2,taille:.9,life:400})
    },J.easeIn);
    fait=true;ap();
    J.shake(540);
    if(cosse)cosse.life=cosse.age+1;
    // le gros nuage de l'icône : des bouffées PLEINES (boules de spores à contour sombre et rehaut clair, pas de la brume)
    // qui jaillissent en temps réel autour de chaque adversaire, de 1,3 à 2,6 m de haut (jamais sur les étiquettes),
    // gonflent lentement puis se dissipent ; un peu de brume derrière pour le volume ; pas de traînée au sol
    // bouffée ronde (k:13, boule granuleuse à ombre et contour sombres, sans pointes)
    const bouffee=(P,sc,vie,ret)=>{const q=c.add({k:13,pal:Math.random()<.35?'syNuage':'syBouffee',x:P.x,y:P.y,z:P.z,vx:rs()*.4,vy:R(.15,.4),vz:rs()*.4,drag:1.2,
      w:sc*2,h:sc*2,gw:sc*.6,gh:sc*.6,croit:170,reel:1,age:-(ret||0),life:vie,fin:.02,fout:.4,a:1.15,ordre:13});return q};
    fs.forEach((x,ix)=>{const S=c.sol(x),C=c.versCam(S,-.4),E=ecran(J);
     const pts=[[-.85,2.1,1.1],[.85,2.05,1.05],[0,2.9,1.15],[-.4,3.3,.9]].slice(0,c.n2(3,4));
     pts.forEach(([o,y,sc],i)=>bouffee({x:C.x+E.r[0]*o+rs()*.2,y,z:C.z+E.r[2]*o+rs()*.2},sc*(c.big?1.25:1)*R(.9,1.1),R(820,980),i*25+ix*20));
     c.poussiere({x:S.x,y:2.2,z:S.z},c.n2(1,2),{pal:'syNuage',taille:2.4,sp:.4,etale:.6,life:800,a:.9})});
    c.spores({x:T.x,y:1.4,z:T.z},c.n2(8,14),{pal:'sySpore',sp:5,vy:2.4,taille:1.5,life:760});
    fs.forEach(x=>{const S=c.sol(x);
     viv.push(...c.liane(S,{pal:'syVrille',tours:1.5,haut:3.5,larg:1.6,vite:220,life:1e7,reel:1}));
     J.hopU(x,1.3,540)});
    await J.tw(680,p=>{
     if(p<.5&&Math.random()<(c.low()?.25:.5)){const x=fs[Math.floor(Math.random()*fs.length)];if(x){const S=c.sol(x);
      const B=c.versCam(S,-.5);bouffee({x:B.x+rs()*1.6,y:R(2.2,3),z:B.z+rs()*.6},R(.8,1),R(480,560),0)}}
    },J.lin);
   }finally{if(!fait)ap();J.jaw(u,0);m.fly=0;m.inner.position.y=0;m.outer.position.copy(oPos);restore();range(viv,240)}
  },

  /* Curée : Sylvaris s'élève ; autour de la proie une couronne de crocs verts sort du sol et se penche vers elle ;
     un croc géant de venin se forme au-dessus d'elle et s'abat ; au coup une gerbe de venin violet éclabousse tout,
     la flaque violette s'étend ; le croc et la couronne rentrent */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big;
   const one=t&&!t.dead;const tg=one?t:J.foes(u).filter(x=>!x.dead)[0];
   const T=tg?J.upos(tg).clone():J.center(u).clone();
   const restore=c.mood('#2a0e3e',.5,.45);
   const viv=[];let fait=false,croc=null;
   try{
    await J.faceTo(u,T);
    m.fly=1;const hSky=big?4.6:3.2;
    J.pose(u,{b:-.36,r:-1.0,l:-1.0},320);
    const S={x:T.x,z:T.z};
    viv.push(c.mousse(S,big?2.1:1.8,{pal:'syViolet',life:1e7,vite:360,a:.8}));
    // couronne de crocs courbes plantés autour de la proie, pointes vers elle
    {const NC=c.n2(5,7),rr=big?1.9:1.6,hc=big?1.7:1.45;
     for(let i=0;i<NC;i++){const a=i/NC*6.283+R(-.15,.15),ca=Math.cos(a),sa=Math.sin(a);
      viv.push(c.add({k:12,gr:1,pal:'syCrocUni',x:S.x+ca*rr,y:hc*.5,z:S.z+sa*rr,dx:-ca*.5,dy:1,dz:-sa*.5,fixe:1,w:hc*.42,h:hc,croit:260,life:1e7,fin:0,fout:0,a:1,age:-i*40,ordre:7}))}}
    const HT=big?4.6:4;
    await J.tw(360,p=>{
     m.inner.position.y=hSky*p;
     if(Math.random()<(c.low()?.25:.5))c.seve({x:T.x+rs()*2,y:.2,z:T.z+rs()*1.4},1,{pal:'syViolet',sp:.3,up:1.6,taille:.9,life:500});
    },J.easeOut);
    // le croc géant : un vrai croc COURBE (k:12 épine), base vert très foncé, pointe claire, pointe en bas au-dessus de
    // la proie ; il s'abat jusqu'au haut de son corps, puis rentre et disparaît en 140 ms de temps réel après le coup
    // deux crocs de venin (une mâchoire), étroits et inclinés l'un vers l'autre, avancés vers la caméra (0,8 m) et partis
    // de bas (1,6 m au-dessus de leur point d'arrivée) : leur pointe ne monte jamais jusqu'aux étiquettes du rang arrière
    const HC=big?3:2.5,WC=HC*.42,yTip=tg?J.wp(tg,1.35).y:1.5,E=ecran(J),Fc=c.versCam(T,.8),DY=1.6;
    const crocs=[];
    [-1,1].forEach(sg=>{const ox=sg*WC*.55,q=c.add({k:12,gr:1,pal:'syCrocG',x:Fc.x+E.r[0]*ox,y:yTip+HC/2+DY,z:Fc.z+E.r[2]*ox,dx:-E.h[0]-sg*.32*E.r[0],dy:-E.h[1]-sg*.32*E.r[1],dz:-E.h[2]-sg*.32*E.r[2],fixe:1,w:WC,h:HC,croit:160,life:1e7,fin:0,fout:0,a:1,L:.2,ordre:12});
     if(q){q.y0=q.y;crocs.push(q);viv.push(q)}});
    croc=crocs[0]||null;
    J.pose(u,{b:.32,r:.4,l:.4},240);
    let tHit=0;
    await J.tw(840,p=>{
     if(!tHit){const k=Math.min(1,p/.38);crocs.forEach(q=>{q.y=q.y0-DY*k*k})}
     if(p>.38&&!fait){fait=true;ap();tHit=performance.now();
      J.shake(big?620:420);
      if(tg)J.hopU(tg,big?1.45:1,460);
      const W=tg?J.wp(tg,1.35):{x:T.x,y:1.35,z:T.z},F=c.versCam(W,.8);F.y=W.y;
      // éclaboussure violette en étoile (comme l'icône), en TEMPS RÉEL : les gouttes s'écartent tout de suite de la proie
      // au lieu de rester en boule pendant le ralenti ; peu vers le bas (les étiquettes sont sous les pieds)
      etoile(c,F,c.n2(10,15),{pal:i=>i%4?'syViolet':'syVenin',v0:8.5,v1:11,T:.5,w0:.6,w1:.8,h0:1.3,h1:1.7,grav:4,bas:.35});
      c.seve(F,c.n2(3,5),{pal:'syVenin',sp:3.5,up:4,taille:1.2,life:600});
      c.eclats(F,c.n2(3,5),{pal:'syCroc',epines:true,sp:4.5,up:4,taille:1.2,life:550});
      c.spores(F,c.n2(3,6),{pal:'sySpore',sp:3.5,vy:1.5,taille:1.2,life:600});
      c.onde(S,.5,big?3.6:3,{pal:'syViolet',life:520});
      viv.push(c.fissure(S,big?2.2:1.8,{pal:'syViolet',vite:80,reel:1,life:1e7}));
      // le croc rentre (temps réel) : il remonte de 3 m et s'efface en 140 ms
      crocs.forEach(cq=>{const y0=cq.y;let t1=0;cq.f=(q)=>{if(!t1)t1=performance.now();const k=(performance.now()-t1)/140;if(k>=1){q.a=0;q.life=q.age+1;return}q.y=y0+.8*k;q.a=1-k}});
     }
    },J.lin);
    await J.tw(240,p=>m.inner.position.y=hSky*(1-p),J.easeIn);
   }finally{if(!fait)ap();J.jaw(u,0);m.fly=0;m.inner.position.y=0;restore();range(viv,240)}
  },

  /* Curée (cinématique longue) : le venin perle et coule de sa gueule, des spores vertes et des gouttes violettes
     tournent autour de lui en se resserrant (1300 ms comme l'attente d'origine) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();
   c.mousse({x:P.x,z:P.z},2.6,{pal:'syViolet',life:1500,vite:800,a:.8});
   J.jaw(u,1);
   c.orbite(()=>J.wp(u,1.3),c.n2(5,8),1300,{forme:'spore',pal:'sySpore',r0:3.2,in:.75,rise:1.4,tours:2,taille:1.3});
   c.emettre(1300,()=>{if(Math.random()<(c.low()?.18:.35)){const M=J.mouthP(u);c.seve(M,1,{pal:'syVenin',sp:.4,up:.3,grav:8,taille:1.2,life:600})}});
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
