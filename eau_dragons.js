/* Arène des Dragons : vraie eau et vraie glace des dragons d'eau (moteur EauMoteur).
   Fichier FABRIQUÉ par essais/eau/construire.py à partir de essais/eau/eau_<id>.js : ne pas l'éditer à la main.
   Affichage seulement : aucune règle de combat, mêmes durées et même moment des dégâts. */

/* ===== eau_moteur.js ===== */
/* Moteur d'eau et de glace commun aux dragons d'eau (Arène des Dragons, three.js r128) : window.EauMoteur.
   Indépendant de FeuMoteur (son propre maillage instancié, son propre nuanceur ; rien du feu n'est touché),
   même architecture et mêmes garde-fous. Chargé après feu_dragons.js, puis chaque dragon :
   eau_<id>.js appelle EauMoteur.dragon(id,{...}). Branché par « if(window.EauMoteur)EauMoteur.init(__c=>eval(__c)) »
   juste après FeuMoteur.init. Affichage seulement : aucune règle, aucun dégât, aucun tirage du jeu ne change.
   Rendu : UN seul maillage instancié (1 appel de dessin) partagé par tous les dragons d'eau, posé dans la scène
   seulement quand de l'eau vit, retiré ensuite. Aucune lumière ajoutée. Graphismes bas (QL 0) : moitié moins.
   Formes (k) :
     0 jet / ruban d'eau (étiré dans le sens dir)      1 goutte d'eau (gr:1 = bulle)
     2 éclaboussure en couronne (posée sur sa base)     3 brume / vapeur froide (gr:1 = souffle glacé scintillant)
     4 flaque au sol avec ondes et reflet               5 gouttelette / pluie (étirée dans le sens de sa vitesse)
     6 tourbillon au sol                                7 onde / anneau d'écume au sol
     8 vague déferlante (posée, gr:1 = rouleau vers la gauche de l'écran)
     9 trombe / colonne d'eau tournante (posée ; gr:1 = geyser rond, opaque, bords fondus)   10 écume
     11 éclat de glace (étiré selon dir ; gr:1 = pic qui sort du sol, posé sur sa base)
     12 cristal à facettes (gr:1 = flocon)              13 givre au sol qui s'étend (gr:1 = sceau en flocon)
     14 corail ramifié à bouts ronds (posé ; gr:1 = tour de château de corail)
     15 croc courbe (posé ; gr:1 = courbe retournée)        16 dôme-bulle (posé, base au sol, w = 2 × h)
   Teintes (pal) : 0 turquoise récif, 1 bleu profond abysse, 2 gris-bleu pluie, 3 blanc-bleu glace, 4 vert d'eau,
     5 corail rose (écume de corail), 6 glace saturée à contour sombre, 7 corail vif (pied sombre, bouts roses),
     8 bleu vif (mer de Maelström), 9 abysse lumineux (bleu nuit, cyan), 10 bleu-vert profond (Léviathan),
     11 turquoise à écume corail, 12 nuage d'orage clair, 13 nuage d'orage sombre, 14 pervenche (indigo, #7a8aff),
     15 noir abyssal (ajout du 14/12 pour le trou noir de Nérys : noir profond, reflets violets).
   Ajouts du 14/12 (oubliés, correction 2, additifs : rien ne change pour les formes 0 à 16 ni les teintes 0 à 13) :
     17 grande vague (posée, base au sol, w ≈ 1,3 h, gr = vers la gauche de l'écran) : profil d'un rouleau qui se dresse
        et s'enroule vers l'avant, cœur sombre opaque, tube creux, lèvre et crête d'écume en arc ; sa taille n'est pas
        bornée par la distance (comme le dôme) ; aides grandeVague(a,b,ms,o) et hautMax(pos,w) (plafond sous les plaques). */
(()=>{
 'use strict';
 let H=null;
 const MAXI=700;
 const OPT=Math.floor(MAXI*.8);
 const ST={refus:0,refusOpt:0,max:0,erreurs:0};
 const FL={mesh:null,geo:null,mat:null,list:[],run:false,lastTick:0,t:0,g:null,attr:null,tok:0};
 let PAL=0;
 const LC=['#7ee8f0','#3a7cff','#b8c8d8','#cfefff','#9ff0d0','#ffb0a0','#8fd2ff','#ff9ad5','#5ab8f0','#30e8f8','#40a8a0','#7ee8f0','#b0c8e0','#8090a8','#7a8aff','#6a4cff'];
 const SOL=new Set([4,6,7,13]);

 /* ------------------------------------------------------------------ nuanceur */
 const VS=`precision highp float;
 uniform mat4 modelViewMatrix,projectionMatrix;attribute vec3 position;attribute vec2 uv;
 attribute vec3 aPos;attribute vec3 aDir;attribute vec2 aSize;attribute vec4 aPar;
 varying vec2 vU;varying vec4 vP;
 void main(){
  vU=uv;vP=aPar;float k=aPar.w;
  float sd=aPar.x;float pl=floor(sd/16.+.001);sd-=pl*16.;float gr=step(8.,sd);
  if(abs(k-4.)<.5||abs(k-6.)<.5||abs(k-7.)<.5||abs(k-13.)<.5){
   vec2 f=vec2(0.,-1.);float l=length(aDir.xz);if(l>1e-3)f=aDir.xz/l;
   vec2 r=vec2(-f.y,f.x);
   vec2 o=r*position.x*aSize.x+f*position.y*aSize.y;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(aPos+vec3(o.x,0.,o.y),1.);return;
  }
  vec4 c=modelViewMatrix*vec4(aPos,1.);
  if(c.z>-1.2){gl_Position=vec4(2.,2.,2.,1.);return;}
  float lim=(abs(k-16.)<.5||abs(k-17.)<.5)?1.:min(1.,-c.z*.42/max(aSize.x,aSize.y));   // le dôme garde sa vraie taille (il doit couvrir l'équipe)
  vec3 d=(modelViewMatrix*vec4(aDir,0.)).xyz;
  vec2 up=vec2(0.,1.);float L=length(d.xy),D=length(d);
  if(L>1e-4)up=d.xy/L;
  vec2 rt=vec2(up.y,-up.x);
  float anc=(abs(k-2.)<.5||abs(k-8.)<.5||abs(k-9.)<.5||(abs(k-11.)<.5&&gr>.5)||abs(k-14.)<.5||abs(k-15.)<.5||abs(k-16.)<.5||abs(k-17.)<.5)?.5:0.;
  float st=(abs(k)<.5||abs(k-5.)<.5||abs(k-11.)<.5)?1.:0.;
  float hh=aSize.y*mix(1.,max(.5,L/max(D,1e-4)),st);
  c.xy+=(rt*position.x*aSize.x+up*(position.y+anc)*hh)*lim;
  gl_Position=projectionMatrix*c;
 }`;
 const FS=`precision highp float;
 uniform float uT;uniform sampler2D uN;varying vec2 vU;varying vec4 vP;
 float fbm(vec2 p){return texture2D(uN,p*.0625).r*.62+texture2D(uN,p*.129+vec2(.31,.17)).r*.38;}
 float fbF(vec2 p){return texture2D(uN,p*.22).r*.55+texture2D(uN,p*.47+vec2(.37,.11)).r*.3+texture2D(uN,p*1.03+vec2(.13,.71)).r*.15;}
 // c0 bord sombre / profondeur, c1 corps, c2 clair, c3 écume / reflet
 void pals(float pl,out vec3 c0,out vec3 c1,out vec3 c2,out vec3 c3){
  if(pl<.5){c0=vec3(.01,.16,.22);c1=vec3(.05,.52,.60);c2=vec3(.42,.88,.90);c3=vec3(.93,1.,.99);}
  else if(pl<1.5){c0=vec3(.01,.03,.12);c1=vec3(.04,.18,.48);c2=vec3(.20,.50,.86);c3=vec3(.80,.93,1.);}
  else if(pl<2.5){c0=vec3(.10,.14,.20);c1=vec3(.38,.48,.60);c2=vec3(.70,.80,.90);c3=vec3(.96,.98,1.);}
  else if(pl<3.5){c0=vec3(.06,.22,.42);c1=vec3(.42,.72,.92);c2=vec3(.76,.92,1.);c3=vec3(1.,1.,1.);}
  else if(pl<4.5){c0=vec3(.02,.18,.16);c1=vec3(.16,.60,.52);c2=vec3(.56,.92,.80);c3=vec3(.94,1.,.97);}
  else if(pl<5.5){c0=vec3(.30,.07,.08);c1=vec3(.86,.38,.36);c2=vec3(1.,.66,.60);c3=vec3(1.,.94,.92);}
  else if(pl<6.5){c0=vec3(.07,.22,.40);c1=vec3(.22,.56,.86);c2=vec3(.44,.77,1.);c3=vec3(.92,.98,1.);}
  else if(pl<7.5){c0=vec3(.36,.10,.18);c1=vec3(.69,.28,.35);c2=vec3(1.,.60,.84);c3=vec3(1.,.90,.96);}
  else if(pl<8.5){c0=vec3(.02,.16,.32);c1=vec3(.23,.65,.91);c2=vec3(.56,.86,1.);c3=vec3(.96,1.,1.);}
  else if(pl<9.5){c0=vec3(0.,.02,.07);c1=vec3(.02,.08,.24);c2=vec3(.15,.90,.98);c3=vec3(.75,1.,1.);}
  else if(pl<10.5){c0=vec3(0.,.07,.08);c1=vec3(.03,.30,.32);c2=vec3(.20,.60,.58);c3=vec3(.86,1.,.97);}
  else if(pl<11.5){c0=vec3(.01,.16,.22);c1=vec3(.05,.52,.60);c2=vec3(.42,.88,.90);c3=vec3(.98,.58,.48);}
  else if(pl<12.5){c0=vec3(.22,.29,.38);c1=vec3(.42,.54,.66);c2=vec3(.56,.70,.82);c3=vec3(.80,.87,.94);}
  else if(pl<13.5){c0=vec3(.16,.22,.31);c1=vec3(.36,.47,.59);c2=vec3(.435,.561,.682);c3=vec3(.58,.68,.79);}
  else if(pl<14.5){c0=vec3(.05,.03,.18);c1=vec3(.25,.23,.64);c2=vec3(.48,.54,1.);c3=vec3(.90,.90,1.);}
  else{c0=vec3(0.,0.,.008);c1=vec3(.006,.002,.03);c2=vec3(.20,.10,.52);c3=vec3(.60,.48,1.);}
 }
 float cap(vec2 p,vec2 a,vec2 b,float r){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
 void main(){
  float sd=vP.x,ph=vP.y,A=vP.z,k=vP.w;
  float pl=floor(sd/16.+.001);sd-=pl*16.;
  float gr=step(8.,sd);sd-=gr*8.;
  float t=uT+sd*17.;
  vec3 c0,c1,c2,c3;pals(pl,c0,c1,c2,c3);
  vec3 col;float a;
  if(k<.5){
   // jet / ruban : corps translucide, bords sombres, filets blancs qui filent, queue qui se défait en gouttes
   float y=vU.y,x=vU.x-.5;
   float n=fbF(vec2(x*3.+sd*3.,y*3.-t*3.));
   x+=(n-.5)*.3*(1.-y*.6)+sin(y*9.-t*7.+sd*5.)*.05;
   float w=.42*mix(.4,1.,smoothstep(0.,.7,y))*(1.-smoothstep(.9,1.,y)*.7)*(.85+.3*n);
   float d=abs(x)/max(w,.001);
   float cov=1.-smoothstep(.72,1.,d);
   cov*=smoothstep(.28,.55,fbF(vec2(x*9.+sd*5.,y*5.-t*6.))+y*1.3);
   float hl=pow(max(0.,sin(x/max(w,.02)*2.6+fbm(vec2(sd*4.,y*3.-t*5.))*5.)),10.);
   col=mix(c1,c2,smoothstep(.2,.9,y)*.5+n*.3);
   col=mix(col,c0,smoothstep(.55,.98,d));
   float fe=smoothstep(.78,.95,d)*smoothstep(.5,.75,fbF(vec2(x*12.+sd,y*7.-t*6.)));
   col=mix(col,c3,clamp(hl*.9+smoothstep(.82,1.,y)*.5+fe*.8,0.,1.));
   a=cov*A*(.62+.33*smoothstep(.4,1.,d));
  }else if(k<1.5){
   // goutte (reflet, bord sombre) ; gr : bulle (presque vide, bord clair)
   vec2 p=vU-.5;float r=length(p)*2.;
   float n=fbm(vec2(atan(p.y,p.x)*2.+sd*5.,t*.6));
   float R=.86+(n-.5)*.16;float q=r/R;
   float cov=1.-smoothstep(.92,1.,q);
   float sp=exp(-pow(length(p-vec2(-.13,.15))*9.,2.))+.5*exp(-pow(length(p-vec2(.12,-.14))*14.,2.));
   if(gr>.5){
    col=mix(c2,c3,smoothstep(.7,1.,q));col=mix(col,vec3(1.),sp);
    a=cov*A*clamp(.10+.75*smoothstep(.62,.97,q)+sp,0.,1.);
   }else{
    float cs=fbF(p*5.+vec2(sd*3.,t*.5));
    col=mix(c2,c1,smoothstep(0.,.8,q));col=mix(col,c0,smoothstep(.72,1.,q));col+=c3*pow(cs,4.)*.6;
    col=mix(col,vec3(1.),clamp(sp,0.,1.));
    a=cov*A*(.62+.35*smoothstep(.5,1.,q)+sp*.3);
   }
  }else if(k<2.5){
   // éclaboussure en couronne (vue de côté, posée au sol, h ≈ 0,6 w) : 5 à 7 lobes d'eau larges et arrondis
   // (bout en demi-cercle, jamais de pointe) qui s'ouvrent en éventail depuis un dôme bas, grosses gouttes rondes
   // détachées qui retombent ; cœur bleu #3aa6e8 -> bord blanc d'écume, contour sombre #1d4f7a (ce n'est pas de la glace)
   vec2 Q=vec2(vU.x-.5,vU.y*.6);
   Q.x+=(fbF(vec2(Q.y*5.+sd*3.,t*.7))-.5)*.025;
   float hn=fract(sin(sd*91.7)*43758.5);
   float N=5.+floor(hn*2.99);
   float d=length(Q/vec2(.3,.11))-1.;d*=.1;
   float dg=1e3;
   for(int i=0;i<7;i++){
    float fi=float(i);if(fi>=N)break;
    float h1=fract(sin((fi+1.)*12.9898+sd*78.233)*43758.5),h2=fract(sin((fi+1.)*39.346+sd*11.135)*24634.6);
    float th=((fi+.5)/N-.5)*2.1+(h1-.5)*.12;
    vec2 dir=vec2(sin(th),cos(th));
    float L=.27+.1*h2;
    vec2 pa=dir*.05,pb=vec2(dir.x*L*1.12,dir.y*L);
    float ra=.034,rb=.066+.014*h1;
    // capsule à rayons inégaux (bout rond)
    vec2 pp=Q-pa,ba=pb-pa;float hh=clamp(dot(pp,ba)/dot(ba,ba),0.,1.);
    float di=length(pp-ba*hh)-mix(ra,rb,hh);
    float kk=.035;float hm=clamp(.5+.5*(di-d)/kk,0.,1.);d=mix(di,d,hm)-kk*hm*(1.-hm);
    // grosse goutte ronde détachée au-dessus du lobe, qui retombe avec l'âge
    if(h2>.35){vec2 gc=pb+dir*(.1+.05*ph)-vec2(0.,ph*ph*.16);dg=min(dg,length(Q-gc)-(.03+.012*h1));}
   }
   d=min(d,dg);
   float e=-d;
   float cov=(1.-smoothstep(-.004,.004,d))*step(0.,Q.y);
   float fn=fbF(vec2(Q.x*9.+sd*4.,Q.y*9.-t*1.5));
   vec3 cB=mix(vec3(.227,.651,.910),c1,.25),cD=mix(vec3(.114,.31,.478),c0,.25);
   col=mix(cB*.62,cB*1.05,clamp(smoothstep(.0,.35,Q.y)+(fn-.5)*.35,0.,1.));
   float foam=(1.-smoothstep(.012,.03+.02*fn+.035*smoothstep(.22,.42,Q.y),e))*smoothstep(.06,.2,Q.y);
   foam=max(foam,(1.-smoothstep(.0,.035,Q.y))*smoothstep(.45,.7,fn));
   float sp=exp(-pow(length(Q-vec2(-.07,.17))*16.,2.))*.55;
   col=mix(col,vec3(1.),clamp(foam*.9+sp,0.,1.));
   float ol=(1.-smoothstep(.004,.013,e))*smoothstep(.0,.02,Q.y);
   col=mix(col,cD,ol*.92);
   a=cov*A*(.86+.14*max(foam,ol));
  }else if(k<3.5){
   // brume / vapeur froide ; gr : souffle glacé scintillant
   vec2 p=vU-.5;float r=length(p)*2.;
   float n=fbm(p*3.2+sd*4.+vec2(t*.15,-t*.3));
   float cov=1.-smoothstep(.15,1.,r+(n-.5)*.75);
   col=mix(c2,c3,.55+.45*n);
   a=cov*A*.5;
   if(gr>.5){
    float g=fbF(p*9.+vec2(sd*7.,t*.9));float gl=smoothstep(.78,.84,g)*smoothstep(.75,.85,fbF(p*13.-vec2(t*.7,sd)));
    col=mix(col,vec3(1.),gl);a=clamp(a+gl*cov*A*.9,0.,1.);
   }
  }else if(k<4.5){
   // flaque : sable mouillé sombre au bord, eau claire, ondes qui s'ouvrent, reflet
   vec2 p=vU-.5;float r=length(p)*2.;
   float n=fbm(p*4.+sd*3.);
   float R=.82+(n-.5)*.32;float q=r/R;
   float cov=1.-smoothstep(.9,1.,q);
   float rip=pow(max(0.,sin((q-ph*1.4)*24.)),6.)*(1.-q)*1.2;
   float sh=pow(max(0.,sin((p.x+p.y)*7.+fbm(p*6.-t*.3)*4.)),8.);
   col=mix(c1*.9,c0,smoothstep(.55,1.,q));col=mix(col,c3,clamp(rip*.7+sh*.55,0.,1.));
   float rim=smoothstep(.8,.92,q);col=mix(col,c0*.55,rim*.85);
   a=cov*A*(.55+.3*smoothstep(.6,1.,q)+.3*rim);
  }else if(k<5.5){
   // gouttelette / pluie étirée : cœur clair, bord sombre (se lit sur le sable)
   vec2 p=(vU-.5)*2.;float d=length(vec2(p.x,p.y*.9));
   float g=exp(-d*d*4.);
   col=mix(c0,c3,exp(-d*d*10.));
   a=g*A*.95;
  }else if(k<6.5){
   // tourbillon au sol : bras d'écume en spirale, cœur sombre
   vec2 p=vU-.5;float r=length(p)*2.,an=atan(p.y,p.x);
   float n=fbm(p*5.+sd*3.);
   float sw=sin(an*3.+5.5/(r+.16)-t*6.+n*3.);
   float arm=smoothstep(.35,.95,sw);
   col=mix(c0,c1,smoothstep(.1,.8,r));col=mix(col,c3,arm*smoothstep(.15,.55,r)*.85);
   col=mix(col,c0*.4,1.-smoothstep(.0,.35,r));
   float cov=1.-smoothstep(.78,1.,r+(n-.5)*.2);
   a=cov*A*(.62+.3*arm);
  }else if(k<7.5){
   // onde : anneau d'écume blanche doublé d'une ombre bleue à l'intérieur
   vec2 p=vU-.5;float r=length(p)*2.,an=atan(p.y,p.x);
   float n=fbF(vec2(an*2.5+sd*5.,r*3.-t*1.5));
   float b=abs(r-.8+(n-.5)*.1);
   float foam=1.-smoothstep(0.,.05+.05*n,b);
   float sh=(1.-smoothstep(0.,.1,abs(r-.68)))*.6;
   col=mix(c0,c3,foam);
   a=max(foam*(.6+.5*n),sh*.6)*A*(1.-smoothstep(.97,1.,r));
  }else if(k<8.5){
   // vague déferlante : pente arrière, rouleau en C ouvert vers l'avant (tube sombre), lèvre et pied d'écume ; gr retourne
   float fl=gr>.5?-1.:1.;float xx=(vU.x-.5)*fl,y=vU.y;
   float n=fbF(vec2(xx*3.+sd*4.-t*.8,y*3.+t*.4));
   vec2 cc=vec2(.16,.44);vec2 dv=vec2(xx,y)-cc;float rc=length(dv)+(n-.5)*.05,la=atan(dv.y,dv.x);
   float Hb=.84*smoothstep(-.58,.02,xx)+(n-.5)*.06;
   float under=1.-smoothstep(-.02,.02,y-Hb);
   float inC=1.-smoothstep(.39,.42,rc);
   float open=step(-1.75,la)*step(la,-.3);
   float ring=inC*smoothstep(.18,.22,rc)*(1.-open);
   float back=(1.-inC)*under*(1.-step(.16,xx));
   float toe=(1.-smoothstep(.08,.16,y+(n-.5)*.08))*(1.-smoothstep(.5,.6,xx));
   float tube=inC*(1.-ring);
   float body=max(max(ring,back),toe);
   float crest=smoothstep(.25,.37,rc)*ring*step(-.45,la)+smoothstep(.0,.06,y-Hb+.07)*back;
   float lipT=ring*(1.-smoothstep(-.3,.25,la))*step(-.3,la);
   float foam=clamp(crest*.9+lipT+toe*.8,0.,1.)*(.55+.8*fbF(vec2(xx*8.+sd,y*8.-t*2.)));
   float spray=(1.-body)*(1.-tube)*smoothstep(.62,.7,fbF(vec2(xx*10.+sd*3.,y*9.-t*3.)))*smoothstep(.3,.5,y)*(1.-smoothstep(.5,.6,abs(rc-.5)*2.));
   float stk=pow(max(0.,sin(la*6.+rc*20.+n*5.-t*3.)),6.)*.3*ring;
   col=mix(c0,c1,smoothstep(0.,.5,y)*.8+.2);col=mix(col,c2,smoothstep(.45,.9,y)*.45+stk);
   col=mix(col,c3,clamp(foam,0.,1.));col=mix(col,c3,spray);
   vec3 tc=mix(c0*.55,c1*.6,smoothstep(.0,.2,rc));
   float ab=body*(.82+.15*foam);
   // pente arrière : se fond peu à peu dans la mer (pas de bord net en « tôle »), traînées d'écume qui filent
   float bk=back*(1.-smoothstep(-.1,.16,xx));
   col=mix(col,c3,bk*smoothstep(.55,.8,fbF(vec2(xx*3.+sd*2.-t*.6,y*14.)))*.55);
   a=clamp(max(ab,tube*(1.-body)*.42)+spray*.85,0.,1.)*A*smoothstep(-.56,-.08,xx);
   col=mix(tc,col,clamp(body+spray,0.,1.));
   a*=smoothstep(0.,.2,vU.x)*(1.-smoothstep(.8,1.,vU.x))*smoothstep(0.,.15,y)*(1.-smoothstep(.8,1.,y));
  }else if(k<9.5&&gr>.5){
   // geyser (gr:1) : colonne d'eau ronde et opaque bleu #3aa6e8, sommet arrondi, filets clairs qui montent,
   // bords sombres doux, fondu sur 15 % en bas et en haut (la boule d'écume et les gouttes sont posées à part)
   float x=vU.x-.5,y=vU.y;
   float n=fbF(vec2(x*3.+sd*4.,y*3.-t*2.5));
   x+=sin(y*7.-t*5.+sd*5.)*.025;
   float w=(.3+.06*y)*(.94+.12*n);
   float top=.9;
   float yy=max(0.,(y-(top-.12))/.12);
   float d=length(vec2(x/w,yy));
   float cov=1.-smoothstep(.82,1.,d);
   vec3 cB=mix(vec3(.227,.651,.910),c1,.2);
   float st=pow(max(0.,sin(x/w*3.2+n*3.)),6.)*smoothstep(.2,.8,fbF(vec2(x*5.+sd,y*2.5-t*3.)));
   col=mix(cB*.8,cB*1.08,.5+.5*(1.-abs(x)/w));
   col=mix(col,vec3(1.),st*.45);
   col=mix(col,mix(c0,vec3(.114,.31,.478),.5),smoothstep(.6,1.,d)*.75);
   a=cov*A*.9*smoothstep(0.,.15,y)*(1.-smoothstep(.85,1.,y));
  }else if(k<9.5){
   // trombe : colonne d'eau ronde qui tourne (plus large en haut), cœur clair, bandes d'écume douces en spirale,
   // bords sombres arrondis ; au sommet une gerbe d'écume blanche en bouffées (pas de facettes, pas de pointes)
   float x=vU.x-.5,y=vU.y;
   float n=fbF(vec2(x*3.+sd*4.,y*3.-t*2.));
   x+=sin(y*6.-t*3.+sd*5.)*.05*y;
   float w=(.17+.27*pow(y,1.3))*(.9+.2*n);
   float d=abs(x)/w;
   float top=.8+(n-.5)*.08;
   float cov=1.-smoothstep(.72,1.04,length(vec2(d,max(0.,(y-(top-.1))/.1))));   // sommet arrondi, pas coupé droit
   float bd=smoothstep(.1,.95,sin(x/w*2.2+y*11.-t*8.+n*5.))*(.5+.5*smoothstep(.0,.4,y));
   // bouffées d'écume : quelques boules autour du sommet, jamais coupées par le bord du quad
   vec2 pf=vec2(x/max(w,.05),(y-top)*4.);
   float pn=fbF(vec2(x*6.+sd*3.,y*5.-t*1.5));
   float puff=(1.-smoothstep(.55,.95,length(pf)+(pn-.5)*.8))*smoothstep(top-.2,top-.08,y)*(1.-smoothstep(.36,.47,abs(vU.x-.5)))*(1.-smoothstep(.9,.99,y));
   col=mix(c1*.8,c2,y*.2+n*.22);col=mix(col,c2,(1.-smoothstep(.0,.4,d))*.25);
   col=mix(col,c3,bd*smoothstep(.15,.85,n+y*.3)*.65);col=mix(col,c0,smoothstep(.55,1.,d)*.65);
   col=mix(col,mix(c3,c2,.15),puff);
   a=max(cov*(.82+.16*bd),puff*.95)*A;
  }else if(k<10.5){
   // écume : amas de bulles blanches, creux bleutés, liseré sombre
   vec2 p=vU-.5;float r=length(p)*2.;
   float n=fbm(p*3.+sd*4.);
   float cl=fbF(p*6.+vec2(sd*5.,t*.3));
   float cov=1.-smoothstep(.45,1.,r+(n-.5)*.7);
   float cells=smoothstep(.42,.6,cl);
   col=mix(c2*.85,c3,cells);col=mix(col,c0,(1.-smoothstep(.0,.25,cov))*.7);
   a=cov*A*(.5+.45*cells);
  }else if(k<11.5){
   // éclat / pic de glace : facettes claire et sombre, arête blanche, liseré sombre, reflet qui glisse
   float x=vU.x-.5,y=vU.y;
   float w=gr>.5?.5*pow(max(1.-y,0.),.9):.5*(y<.28?y/.28:pow(max((1.-y)/.72,0.),.8));
   float d=abs(x)/max(w,.001);
   float cov=1.-smoothstep(.9,1.,d);
   float fac=x<0.?.85:.42;fac+=step(.55,y+x*.6)*.12;
   col=mix(c1,c2,fac);
   col=mix(col,c3,1.-smoothstep(0.,.12,d));
   col=mix(col,c0,smoothstep(.72,.95,d)*.75);
   float gl=exp(-pow((y-fract(t*.6+sd*.3)*1.4+.2)*9.,2.));
   col=mix(col,vec3(1.),gl*.7);
   a=cov*A*(.8+.2*(1.-d));
  }else if(k<12.5){
   vec2 p=vU-.5;float r=length(p)*2.,an=atan(p.y,p.x);
   if(gr>.5){
    // flocon : six bras, branches en V, halo bleu
    float s6=1.0471976;float af=mod(an+s6*.5,s6)-s6*.5;
    vec2 pp=vec2(cos(af),sin(af))*r;
    float arm=(1.-smoothstep(.03,.06,abs(pp.y)))*step(pp.x,.95);
    float br=0.;
    for(int i=0;i<2;i++){float b=.42+float(i)*.26;float bx=pp.x-b;
     br=max(br,(1.-smoothstep(.025,.05,abs(abs(pp.y)-bx*.9)))*step(0.,bx)*step(bx,.2-float(i)*.06));}
    float rg=1.-smoothstep(.02,.045,abs(r-.25));
    float m=max(max(arm,br),rg);
    float halo=exp(-r*3.)*.45;
    col=mix(c1,c3,m);a=clamp(m*.95+halo,0.,1.)*A*(1.-smoothstep(.96,1.,r));
   }else{
    // cristal hexagonal à facettes
    vec2 q=abs(p*2.);float hd=max(q.x*.866+q.y*.5,q.y);
    float cov=1.-smoothstep(.86,.92,hd);
    float sec=floor((an+3.1416)/1.0471976);
    float sh=fract(sin(sec*12.9+sd*3.)*43758.5);
    col=mix(c1,c2,.3+sh*.6);col=mix(col,c3,(1.-smoothstep(0.,.3,hd))*.8);
    col=mix(col,c0,smoothstep(.7,.9,hd)*.7);
    float gl=exp(-pow((p.x+p.y-fract(t*.5+sd)*2.+1.)*8.,2.));col=mix(col,vec3(1.),gl*.6);
    a=cov*A*.9;
   }
  }else if(k>13.5&&k<14.5){
   // corail ramifié (posé) : tiges en capsules à bouts ronds, pied sombre, bouts clairs, polypes, contour sombre ;
   // gr : tour de château de corail (créneaux, dôme rond, fenêtre, deux rameaux)
   vec2 p=vec2(vU.x-.5,vU.y);if(fract(sd*3.7)>.5)p.x=-p.x;
   float d;
   if(gr<.5){
    d=cap(p,vec2(0.,-.02),vec2(.01,.44),.085);
    d=min(d,cap(p,vec2(0.,.28),vec2(-.25,.60),.066));
    d=min(d,cap(p,vec2(-.20,.52),vec2(-.35,.80),.054));
    d=min(d,cap(p,vec2(-.21,.55),vec2(-.11,.88),.05));
    d=min(d,cap(p,vec2(.01,.42),vec2(.24,.70),.062));
    d=min(d,cap(p,vec2(.20,.64),vec2(.36,.84),.048));
    d=min(d,cap(p,vec2(.17,.62),vec2(.10,.93),.046));
    d=min(d,cap(p,vec2(.01,.44),vec2(0.,.72),.052));
   }else{
    vec2 qb=abs(p-vec2(0.,.34))-vec2(.15,.34);d=length(max(qb,0.))+min(max(qb.x,qb.y),0.)-.02;
    for(int i=0;i<3;i++){vec2 qm=abs(p-vec2(-.105+float(i)*.105,.73))-vec2(.032,.05);d=min(d,length(max(qm,0.))+min(max(qm.x,qm.y),0.)-.012);}
    d=min(d,length((p-vec2(0.,.84))*vec2(1.,.9))-.1);
    d=min(d,cap(p,vec2(0.,.86),vec2(0.,.97),.022));
    d=min(d,cap(p,vec2(.14,.26),vec2(.30,.48),.045));
    d=min(d,cap(p,vec2(-.14,.18),vec2(-.29,.36),.04));
   }
   float cov=1.-smoothstep(-.008,.008,d);
   float n=fbF(p*9.+sd*5.);
   col=mix(c1,c2,clamp(smoothstep(.1,.8,p.y)+(n-.5)*.3,0.,1.));
   float po=smoothstep(.6,.7,fbF(p*22.+vec2(sd*7.,0.)));col=mix(col,c3,po*.5*smoothstep(.2,.6,p.y));
   col=mix(col,c0,smoothstep(-.04,-.006,d)*.85);
   if(gr>.5){float win=1.-smoothstep(.045,.06,length((p-vec2(0.,.44))*vec2(1.,.75)));col=mix(col,c0*.7,win);}
   col*=.82+.22*smoothstep(-.12,.12,-p.x);
   a=cov*A;
  }else if(k>14.5&&k<15.5){
   // croc courbe (posé) : corps sombre, pointe lumineuse, liseré sombre ; gr retourne la courbe
   float x=vU.x-.5,y=vU.y;if(gr>.5)x=-x;
   float cx=.34*y*y-.08;
   float w=.28*pow(max(1.-y,0.),.7)+.004;
   float d=(x-cx)/w;
   float cov=(1.-smoothstep(.82,1.,abs(d)))*step(y,.995);
   col=mix(c1,c2,smoothstep(.3,.9,y));
   col=mix(col,c3,smoothstep(.84,.97,y)*.8);
   col=mix(col,c2*.6+c1*.4,(1.-smoothstep(.0,.35,abs(d+.35)))*.5*smoothstep(.1,.6,y));
   col=mix(col,c0,smoothstep(.55,.95,abs(d))*.8);
   a=cov*A*(.9+.1*smoothstep(.6,1.,y));
  }else if(k>16.5){
   // grande vague (posée, base au sol, w ≈ 1,3 h) : profil d'un rouleau qui se dresse et s'enroule vers l'avant ;
   // pente arrière bleu nuit opaque qui s'éclaircit vers la crête, lèvre en C couronnée d'écume blanche, creux du
   // rouleau à peine teinté (on voit à travers), pied d'eau blanche qui bouillonne, embruns, contour sombre ; gr : vers la gauche
   float fl=gr>.5?-1.:1.;
   vec2 P=vec2(((vU.x-.5)*fl+.5)*1.3,vU.y);
   float n=fbF(vec2(P.x*2.5+sd*4.-t*.5,P.y*2.5+t*.3));
   vec2 C=vec2(.74,.54);float Ro=.33,Ri=.17;
   vec2 q=P-C;float dc=length(q),an=atan(q.y,q.x);
   float sR=max(dc-Ro,Ri-dc);
   float sect=smoothstep(-2.05,-1.9,an)*(1.-smoothstep(-.42,-.3,an));
   float sRing=mix(sR,1.,step(.5,sect));
   float rm=(Ro+Ri)*.5,th=(Ro-Ri)*.6;
   vec2 tip=C+rm*vec2(cos(-.36),sin(-.36));
   float sTip=length(P-tip)-th;
   float hb=.05+(C.y+Ro-.05)*(1.-pow(clamp(1.-P.x/C.x,0.,1.),1.8))+(n-.5)*.04;
   float hf=((C.y+Ro)+(.2-(C.y+Ro))*smoothstep(C.x-.02,C.x+Ri*.55,P.x))*(1.-smoothstep(C.x+Ri*.4,C.x+Ri*1.1,P.x));
   float sBack=P.y-(P.x<C.x?hb:hf);
   // pied : eau blanche qui bouillonne sous la lèvre seulement (bosses rondes), rien devant ni derrière
   float wb=(.13+.05*sin(P.x*23.+t*4.+sd*9.)+(n-.5)*.07)*smoothstep(C.x-.25,C.x,P.x)*(1.-smoothstep(C.x+Ro*.7,C.x+Ro+.1,P.x));
   float sFoot=max(P.y-wb,-P.y);
   float d=min(min(sRing,sTip),min(sBack,sFoot));
   d=max(d,Ri-dc);
   d+=(n-.5)*.02;
   float cov=(1.-smoothstep(-.004,.004,d))*step(0.,P.y);
   // creux du rouleau : eau ombrée sous la lèvre (plus sombre en haut), presque du ton du corps (pas de hublot clair),
   // qui s'ouvre vers l'avant (moins opaque dans l'ouverture)
   float sT=smoothstep(-2.4,-1.6,an)*(1.-smoothstep(-.8,-.15,an));
   float tube=(1.-smoothstep(Ri-.02,Ri+.004,dc))*(1.-cov)*(.93-.6*sT);
   float e=-d;
   float gy=smoothstep(.12,.92,P.y);
   vec3 cb=mix(c0*.9,c1,gy*gy*.9);
   float face=(1.-smoothstep(0.,.09,dc-Ri))*step(dc,Ro+.02)*(1.-sect)*step(.35,P.y);
   cb=mix(cb,c2,face*.55);
   float stk=pow(max(0.,sin(an*7.+dc*28.+n*5.-t*2.2)),5.)*step(dc,Ro)*.3;
   cb=mix(cb,c2,stk);
   float bs=step(P.x,C.x-.05)*smoothstep(.62,.8,fbF(vec2(P.x*3.+sd*2.-t*.4,P.y*12.)))*smoothstep(.3,.7,P.y)*.4;
   cb=mix(cb,c3,bs);
   float fn=fbF(vec2(P.x*7.+sd*3.,P.y*7.-t*1.8));
   float fc=(1.-smoothstep(.0,.08+.06*fn,Ro-dc))*step(-.4,an)*step(an,2.3)*step(dc,Ro+.03);
   float ft=1.-smoothstep(-.02,.06,length(P-tip)-th*.7);
   float fb=step(P.x,C.x)*(1.-smoothstep(0.,.04+.03*fn,hb-P.y))*smoothstep(.45,.8,P.x/C.x);
   float fp=(1.-smoothstep(wb-.1,wb+.02,P.y))*step(C.x-.3,P.x)*smoothstep(.3,.6,fn+.3);
   float foam=clamp(max(max(fc,ft),max(fb,fp))*(.75+.45*fn),0.,1.);
   cb=mix(cb,c3,foam);
   float ol=(1.-smoothstep(.0,.014,e))*(1.-foam*.7);
   cb=mix(cb,c0*.5,ol*.85);
   float spray=(1.-cov)*smoothstep(.6,.72,fbF(vec2(P.x*9.+sd*3.,P.y*9.-t*3.)))*(1.-smoothstep(.0,.12,d))*smoothstep(.45,.75,P.y)*smoothstep(.5,.85,P.x);
   float ts=pow(max(0.,sin(an*5.+dc*40.-t*3.+n*4.)),6.)*.35;
   vec3 tc=mix(mix(mix(c0,c1,.55),c0*1.1,smoothstep(-Ri,Ri*.8,q.y)),c2,ts);
   float aa=clamp(cov*.97+tube+spray*.85,0.,1.);
   vec3 pm=cb*cov*.97+tc*tube+c3*spray*.85;
   col=pm/max(aa,.001);
   a=aa*A*smoothstep(0.,.13,P.x)*smoothstep(0.,.025,P.y);
  }else if(k>15.5){
   // dôme-bulle (posé, base au sol ; w = 2 × h) : demi-bulle d'eau, voile léger, bord clair doublé d'un liseré sombre,
   // reflets, ligne d'eau claire au pied (une Protection, jamais une attaque)
   vec2 p=vec2((vU.x-.5)*2.,vU.y);float q=length(p);
   float n=fbm(vec2(atan(p.y,p.x)*3.+sd*5.,t*.5));
   q/=.94+(n-.5)*.06;
   float cov=1.-smoothstep(.96,1.,q);
   float rim=smoothstep(.46,.95,q);
   float sp=exp(-pow(length(p-vec2(-.38,.62))*6.,2.))*.8+exp(-pow(length(p-vec2(.45,.35))*10.,2.))*.4;
   sp+=exp(-pow((q-.8)*9.,2.))*smoothstep(.55,.85,p.y)*(1.-smoothstep(.15,.5,abs(p.x+.05)))*.9;
   float base=(1.-smoothstep(.0,.05,p.y))*(1.-smoothstep(.9,1.,q));
   col=mix(c1,c2,.4+.4*p.y);col=mix(col,c3,clamp(rim*.8+base*.6,0.,1.));col=mix(col,vec3(1.),sp);
   col=mix(col,c0,smoothstep(.9,.99,q)*.7);
   a=cov*clamp(A*(.12*(1.-rim)+sp*.7+base*.5)+rim*min(A,.6),0.,1.);
  }else{
   // givre au sol : nappe claire qui s'étend avec l'âge, nervures blanches, liseré bleu ; gr : sceau en flocon
   vec2 p=vU-.5;float r=length(p)*2.,an=atan(p.y,p.x);
   float n=fbm(p*4.+sd*3.);
   float R=.3+.7*smoothstep(0.,.35,ph);
   float cov=1.-smoothstep(R-.12,R,r+(n-.5)*.2);
   float v=abs(fbF(p*5.+sd*2.)-.5);float vn=1.-smoothstep(0.,.035,v);
   float sp=smoothstep(.8,.86,fbF(p*14.+sd));
   float m=vn*.8+sp;
   if(gr>.5){
    float s6=1.0471976;float af=mod(an+s6*.5,s6)-s6*.5;vec2 pp=vec2(cos(af),sin(af))*r;
    float arm=(1.-smoothstep(.02,.045,abs(pp.y)))+(1.-smoothstep(.02,.04,abs(abs(pp.y)-(pp.x-.5)*.8)))*step(.5,pp.x)*step(pp.x,.75);
    m=max(m*.5,max(arm,1.-smoothstep(.015,.035,abs(r-.86))));
   }
   col=mix(c2,c3,clamp(m,0.,1.));col=mix(col,c0,(1.-smoothstep(0.,.1,R-r))*.5);
   a=cov*A*clamp(.32+m*.65,0.,1.);
  }
  if(a<.01)discard;
  gl_FragColor=vec4(col*a,a);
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
  FL.attr={aPos:mkA(3),aDir:mkA(3),aSize:mkA(2),aPar:mkA(4)};
  for(const k in FL.attr)g.setAttribute(k,FL.attr[k]);
  g.instanceCount=0;
  const m=new THREE.RawShaderMaterial({uniforms:{uT:{value:0},uN:{value:bruit()}},vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,depthTest:true,
   side:THREE.DoubleSide,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
  const me=new THREE.Mesh(g,m);me.frustumCulled=false;me.renderOrder=62;me.name='eauMoteur';
  FL.geo=g;FL.mat=m;FL.mesh=me;
 }

 /* ------------------------------------------------------------------ boucle */
 // sol d'abord (flaque, givre, tourbillon, onde), puis brume, couronnes (derrière les colonnes), trombes, vagues, jets, écume, gouttes, pluie, glace
 const ORD=[4,13,6,7,3,16,2,9,17,8,0,10,1,5,14,15,11,12];
 function add(o){
  if(!H||!H.V())return null;
  if(FL.list.length>=MAXI){ST.refus++;return null}
  if(o.opt&&FL.list.length>=OPT){ST.refusOpt++;return null}
  const p=Object.assign({k:0,gr:0,pal:PAL,x:0,y:0,z:0,vx:0,vy:0,vz:0,dx:0,dy:1,dz:0,w:1,h:1,gw:0,gh:0,age:0,life:500,sd:Math.random(),a:1,up:0,drag:0,fin:.12,fout:.35,f:null,L:0,g:H.G()},o);
  if(SOL.has(p.k)&&o.dy===undefined)p.dy=0;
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
  // garde-fou : combat quitté pendant que de l'eau vivait (animations vidées) -> tout est retiré
  setTimeout(()=>{if(FL.run&&FL.g===g&&H.G()!==g&&performance.now()-FL.lastTick>1500)vider()},2500);
  H.tw(D,p=>{if(FL.tok!==tok)return;const e=p*D,dt=e-last;last=e;tick(dt)},H.lin).then(()=>{
   if(FL.g!==g||FL.tok!==tok)return;
   if(FL.list.length&&H.G()===g)loop();else vider();
  });
 }
 function tick(dt){
  FL.lastTick=performance.now();
  if(H.G()!==FL.g){FL.list.length=0;return}
  if(dt<=0)return;const s=dt/1000;FL.t+=s;FL.mat.uniforms.uT.value=FL.t%1000;
  const L=FL.list;let lx=0,ly=0,lz=0,li=0,lb=0,lp=0;
  for(let i=L.length-1;i>=0;i--){
   const p=L[i];p.age+=dt;
   if(p.age>=p.life){L.splice(i,1);continue}
   const ph=p.age/p.life;
   if(p.f){try{const o=PAL;PAL=p.pal;p.f(p,ph,s);PAL=o}catch(e){p.f=null;ST.erreurs++;console.error('eauMoteur',e)}}
   else if(p.age>=0){
    p.vy+=p.up*s;if(p.drag){const k=Math.max(0,1-p.drag*s);p.vx*=k;p.vy*=k;p.vz*=k}
    p.x+=p.vx*s;p.y+=p.vy*s;p.z+=p.vz*s;
    if(p.k===5){p.dx=p.vx;p.dy=p.vy;p.dz=p.vz}
    if(p.sol&&p.y<.04){p.y=.04;p.vy=0;p.vx*=.5;p.vz*=.5}
   }
   if(p.age>=0){p.w+=p.gw*s;p.h+=p.gh*s}
   if(p.L){const e=env(p,ph)*p.L;lx+=p.x*e;ly+=p.y*e;lz+=p.z*e;li+=e;if(e>lb){lb=e;lp=p.pal}}
  }
  const A=FL.attr,P=A.aPos.array,Dd=A.aDir.array,S=A.aSize.array,Q=A.aPar.array;let n=0;
  for(const k of ORD)for(const p of L){
   if(p.k!==k)continue;const ph=p.age/p.life,a=p.a*env(p,ph);if(a<=.003||p.w<=0||p.h<=0)continue;
   P[n*3]=p.x;P[n*3+1]=p.y;P[n*3+2]=p.z;
   const dx=p.dx,dy=p.dy,dz=p.dz,dl=Math.hypot(dx,dy,dz)||1;Dd[n*3]=dx/dl;Dd[n*3+1]=dy/dl;Dd[n*3+2]=dz/dl;
   const pl=Math.max(0,Math.min(15,Math.round(p.pal||0)));
   S[n*2]=p.w;S[n*2+1]=p.k===2?Math.min(p.h,p.w*.6):p.h;Q[n*4]=p.sd*13.7%1*7+(p.gr?8:0)+pl*16;Q[n*4+1]=Math.max(0,ph);Q[n*4+2]=Math.min(1,a);Q[n*4+3]=p.k;n++;
  }
  FL.geo.instanceCount=n;
  // n'envoyer à la carte graphique que les n places utilisées
  for(const k in A){const at=A[k];if(at.updateRange){at.updateRange.offset=0;at.updateRange.count=Math.max(1,n)*at.itemSize}at.needsUpdate=true}
  if(n)attach();
  const T3=H.T3();
  if(li>.05&&T3&&T3.fl){const I=Math.min(1.2,li*.45);if(T3.fl.intensity<I){T3.fl.color.set(LC[lp]||LC[0]);T3.fl.position.set(lx/li,Math.max(1.2,ly/li),lz/li);T3.fl.intensity=I}}
 }
 function env(p,ph){if(ph<0)return 0;return (p.fin>0?Math.min(1,ph/p.fin):1)*(p.fout>0?Math.min(1,(1-ph)/p.fout):1)}
 const LOW=()=>{try{return H.QL()===0}catch(e){return false}};
 const R=(a,b)=>a+Math.random()*(b-a);
 const rs=()=>Math.random()-.5;
 const n2=(a,b)=>LOW()?a:b;

 /* ------------------------------------------------------------------ placement */
 const V=(x,y,z)=>new THREE.Vector3(x,y,z);
 function versCam(pos,d){const c=H.T3().camera.position,vx=c.x-pos.x,vz=c.z-pos.z,l=Math.hypot(vx,vz)||1;return{x:pos.x+vx/l*d,y:pos.y,z:pos.z+vz/l*d}}
 function zone(fs){if(!fs||!fs.length)return null;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;fs.forEach(x=>{const p=H.upos(x);x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z)});
  return{cx:(x0+x1)/2,cz:(z0+z1)/2,rx:Math.max(2.2,(x1-x0)/2+1.6),rz:Math.max(2.2,(z1-z0)/2+1.6)}}
 const sol=u=>{const p=H.upos(u);return V(p.x,0,p.z)};
 const corps=(u,h=1)=>H.wp(u,h);
 const gueule=u=>H.mouthP(u);
 const cibles=(u,t,ab)=>ab&&ab.t==='enemy'&&t&&!t.dead?[t]:H.foes(u);
 // 1 si la direction d (x,z) va vers la gauche de l'écran (pour retourner une vague)
 function gauche(dx,dz){try{const e=H.T3().camera.matrixWorld.elements;return (dx*e[0]+dz*e[2])<0?1:0}catch(e){return 0}}

 /* ------------------------------------------------------------------ briques eau */
 function goutte(pos,sc=1,o={}){return add(Object.assign({k:1,x:pos.x,y:pos.y,z:pos.z,w:.5*sc,h:.5*sc,life:600,fin:.08,fout:.4},o))}
 // gerbe de gouttelettes (k5 étirées + quelques gouttes rondes) : o.sp, o.up, o.grav, o.taille, o.life, o.vx/vz (vent)
 function gouttes(pos,n,o={}){
  const sp=o.sp||4,ts=o.taille||1,vie=o.life||600,r=[];n=LOW()?Math.ceil(n/2):n;
  for(let i=0;i<n;i++){const a=R(0,6.283),e=R(.25,1),vx=Math.cos(a)*sp*e+(o.vx||0),vz=Math.sin(a)*sp*e+(o.vz||0),vy=R(.5,1.3)*(o.up===undefined?sp*.9:o.up);
   const rond=i%4===3;
   r.push(add({k:rond?1:5,pal:o.pal===undefined?PAL:o.pal,x:pos.x,y:pos.y,z:pos.z,vx,vy,vz,dx:vx,dy:vy,dz:vz,up:-(o.grav===undefined?11:o.grav),drag:o.drag||.6,
    w:(rond?.16:.11)*ts,h:(rond?.16:R(.32,.52))*ts,life:vie*R(.75,1.25),fin:.04,fout:.4,a:o.a||1,opt:1,sol:1}))}
  return r;
 }
 // éclaboussure en couronne posée au sol + gouttelettes + onde + petite flaque
 function eclabousse(pos,sc=1,o={}){
  const g=H.G(),vie=o.life||650,res=[];
  res.push(add({k:2,x:pos.x,y:.02,z:pos.z,w:1.7*sc,h:.2*sc,life:vie,fin:o.fin===undefined?.05:o.fin,fout:.45,a:.95,g,f:(p,ph)=>{const q=1-Math.pow(1-Math.min(1,ph*1.6),2);p.w=(1.9+1.1*q)*sc;p.h=(1.2+1.3*q)*sc*(1-ph*.25)}}));
  res.push(...gouttes({x:pos.x,y:.3*sc,z:pos.z},o.n===undefined?n2(4,8):o.n,{sp:3.2*sc,up:5*sc,grav:13,taille:sc,life:620}));
  if(o.onde!==false)res.push(onde(pos,.3*sc,2.3*sc,{life:vie+150}));
  if(o.flaque!==false)res.push(add({k:4,x:pos.x,y:.035,z:pos.z,w:2.2*sc,h:2.2*sc*R(.8,1),dx:rs(),dz:rs(),life:(o.flaqueVie||1100),fin:.08,fout:.5,a:.85,g}));
  return res;
 }
 function onde(pos,r0=.4,r1=3,o={}){
  return add(Object.assign({k:7,x:pos.x,y:.05,z:pos.z,w:r0*2.5,h:r0*2.5,life:700,fin:.05,fout:.55,a:1},o,{f:(p,ph)=>{const r=r0+(r1-r0)*(1-Math.pow(1-ph,2.2));p.w=p.h=r*2.5}}));
 }
 function flaque(pos,r=1.5,o={}){return add(Object.assign({k:4,x:pos.x,y:.035,z:pos.z,w:r*2,h:r*2*R(.8,1),dx:rs(),dz:rs(),life:1400,fin:.1,fout:.4,a:.9},o))}
 function ecume(pos,n=3,o={}){
  if(LOW()&&!o.toujours)n=Math.ceil(n/2);const r=[];const sp=o.sp===undefined?.8:o.sp;
  for(let i=0;i<n;i++){const a=R(0,6.283);r.push(add(Object.assign({k:10,x:pos.x+rs()*.5,y:pos.y,z:pos.z+rs()*.5,vx:Math.cos(a)*sp,vz:Math.sin(a)*sp,vy:R(.2,.6),drag:1.5,w:.9,h:.75,gw:.5,gh:.4,life:R(700,1000),fin:.1,fout:.55,a:.9,opt:1},o)))}
  return r;
 }
 function bulles(pos,n=6,o={}){
  if(LOW()&&!o.toujours)n=Math.ceil(n/2);const r=[];
  for(let i=0;i<n;i++){const s=R(.14,.34)*(o.taille||1);
   r.push(add(Object.assign({k:1,gr:1,x:pos.x+rs()*(o.etale||1),y:pos.y+R(0,.4),z:pos.z+rs()*(o.etale||1),vy:R(.8,1.6)*(o.vy||1),vx:rs()*.3,vz:rs()*.3,w:s,h:s,life:R(700,1100)*(o.vie||1),age:-R(0,o.etal||0),fin:.15,fout:.3,a:.95,opt:1},o.extra||{})))}
  return r;
 }
 function brume(pos,n=2,o={}){
  if(LOW()&&!o.toujours)n=Math.ceil(n/2);const r=[];
  for(let i=0;i<n;i++)r.push(add(Object.assign({k:3,x:pos.x+rs()*.7,y:pos.y,z:pos.z+rs()*.7,vy:R(.2,.5),vx:rs()*.4,vz:rs()*.3,w:1.4,h:1.2,gw:1,gh:.8,life:R(1000,1400),fin:.25,fout:.55,a:.6,opt:1},o)));
  return r;
 }
 // goutte d'eau qui vole avec un ruban derrière elle : b.move(x,y,z) à chaque image, b.kill() obligatoire
 function boule(pos,sc=1,o={}){
  const g=H.G(),tr=o.trail||1,pal=o.pal===undefined?PAL:o.pal;
  const b={sc,x:pos.x,y:pos.y,z:pos.z,vx:0,vy:0,vz:0,dead:false,parts:[],lt:0,pal};
  const core=add({k:1,pal,x:pos.x,y:pos.y,z:pos.z,w:.9*sc,h:.9*sc,life:1e7,fin:0,fout:0,a:1,L:o.L===undefined?.6*sc:o.L,g});
  b.parts.push(core);
  const ru=add({k:0,pal,x:pos.x,y:pos.y,z:pos.z,w:.85*sc,h:2*sc*tr,life:1e7,fin:0,fout:0,a:.9,g});if(ru){ru.queue=1;b.parts.push(ru)}
  b.move=(x,y,z)=>{
   if(b.dead)return;
   const vx=x-b.x,vy=y-b.y,vz=z-b.z,l=Math.hypot(vx,vy,vz);
   if(l>1e-4){b.vx=vx/l;b.vy=vy/l;b.vz=vz/l}
   b.x=x;b.y=y;b.z=z;
   for(const p of b.parts){if(!p)continue;
    if(p.queue){const hl=p.h*.45;p.x=x-b.vx*hl;p.y=y-b.vy*hl;p.z=z-b.vz*hl;p.dx=b.vx;p.dy=b.vy;p.dz=b.vz}
    else{p.x=x;p.y=y;p.z=z}}
   const now=performance.now(),o2=PAL;PAL=pal;
   if(o.trainee!==false&&now-b.lt>=(LOW()?70:35)){
    b.lt=now;
    add({opt:1,k:5,x:x-b.vx*.4*sc+rs()*.3*sc,y:y-b.vy*.4*sc+rs()*.3*sc,z:z-b.vz*.4*sc+rs()*.3*sc,vx:-b.vx*1.5+rs()*2,vy:R(.5,1.5),vz:-b.vz*1.5+rs()*2,up:-9,w:.1*sc,h:.35*sc,life:R(260,420),fin:.05,fout:.5,g});
    if(o.brume)add({opt:1,k:3,gr:o.brume===2?1:0,x,y,z,vy:.3,w:.7*sc,h:.6*sc,gw:.9,gh:.7,life:520,fin:.1,fout:.7,a:.4,g});
   }
   PAL=o2;
  };
  b.kill=()=>{if(b.dead)return;b.dead=true;for(const p of b.parts)if(p){p.life=p.age+1}};
  return b;
 }
 async function tir(a,b,dur,o={}){
  const bl=boule(a,o.sc||1,o),arc=o.arc===undefined?.4:o.arc,ease=o.ease||H.lin;
  try{await H.tw(dur,p=>{const x=a.x+(b.x-a.x)*p,y=a.y+(b.y-a.y)*p+Math.sin(p*Math.PI)*arc,z=a.z+(b.z-a.z)*p;bl.move(x,y,z);if(o.pendant)o.pendant(p,bl)},ease)}
  finally{bl.kill()}
  return bl;
 }
 // jet continu de a vers b pendant dur ms (rubans qui filent) ; renvoie l'émetteur
 function flot(a,b,dur,o={}){
  const larg=o.larg||.7,vit=o.vit||22,g=H.G();
  const A0=typeof a==='function'?a:()=>a,B0=typeof b==='function'?b:()=>b;
  let lt=0;
  return add({k:-1,life:dur,g,f:(p,ph)=>{
   const now=performance.now();if(now-lt<(LOW()?55:28))return;lt=now;
   const P=A0(),Q=B0(),dx=Q.x-P.x,dy=Q.y-P.y,dz=Q.z-P.z,L=Math.hypot(dx,dy,dz)||1,ux=dx/L,uy=dy/L,uz=dz/L,tt=L/vit*1000;
   const pal=PAL;
   add({opt:1,k:0,pal,w:larg*R(.85,1.15),h:Math.min(3,L*.4),life:tt,fin:.05,fout:.15,a:.92,g,dx:ux,dy:uy,dz:uz,f:(q,ph2)=>{const s=ph2;const w=(o.ondule||.15)*Math.sin(s*9+q.sd*6);q.x=P.x+dx*s;q.y=P.y+dy*s+w;q.z=P.z+dz*s}});
   if(Math.random()<.4)add({opt:1,k:5,pal,x:P.x+dx*R(.2,.9),y:P.y+dy*R(.2,.9),z:P.z+dz*R(.2,.9),vx:rs()*3,vy:R(1,3),vz:rs()*3,up:-10,w:.1,h:.34,life:400,fin:.05,fout:.5,g});
  }});
 }
 // vague déferlante qui roule de a vers b (points au sol) pendant dur ms ; o.larg = largeur du front, o.haut = hauteur
 // o.ecumePal : teinte de l'écume laissée derrière ; o.pendant(p,x,z) à chaque image ; renvoie le pilote (p.pos)
 function vague(a,b,dur,o={}){
  const g=H.G(),dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L,px=-uz,pz=ux;
  const W=o.larg||8,Hh=o.haut||3.2,pas=o.pas||1.9,n=Math.max(3,Math.round(W/(LOW()?pas*1.5:pas))),fl=gauche(ux,uz),ease=o.ease||(q=>q);
  const pal=PAL,ep=o.ecumePal===undefined?pal:o.ecumePal,res=[];
  const pos=q=>{const e=ease(q);return{x:a.x+dx*e,z:a.z+dz*e}};
  for(let i=0;i<n;i++){const f=(i+.5)/n-.5,dec=o.lisse?R(-.05,.05):R(-.25,.25),hv=o.lisse?(o.alea?R(1-o.alea,1+o.alea):R(.97,1.03))*(1-f*f*1.1):R(.85,1.15)*(1-Math.abs(f)*.5);
   res.push(add({k:8,gr:fl,w:Hh*1.6,h:Hh*hv,life:dur,fin:.12,fout:.22,a:.97,g,L:i===Math.floor(n/2)?.5:0,f:(p,ph)=>{const P=pos(ph);p.x=P.x+px*f*W+ux*dec;p.z=P.z+pz*f*W+uz*dec;p.y=0;p.dx=0;p.dy=1;p.dz=0;
    p.h=Hh*hv*(.55+.45*Math.sin(Math.min(1,ph*1.3)*Math.PI*.5+.3))}}));
  }
  let lt=0;
  res.push(add({k:-1,life:dur,g,f:(p,ph)=>{const P=pos(ph);if(o.pendant)o.pendant(ph,P.x,P.z);const now=performance.now();if(now-lt<(LOW()?90:45))return;lt=now;
   const f=rs()*W;const q={x:P.x+px*f-ux*.6,z:P.z+pz*f-uz*.6};
   add({opt:1,k:10,pal:ep,x:q.x,y:.15,z:q.z,vx:-ux*.5,vz:-uz*.5,vy:.2,drag:1,w:R(.9,1.4),h:R(.5,.8),gw:.6,life:R(600,900),fin:.1,fout:.6,a:.85,g});
   add({opt:1,k:5,x:P.x+px*rs()*W+ux*.4,y:Hh*R(.7,1),z:P.z+pz*rs()*W+uz*.4,vx:ux*R(2,4),vy:R(1,3),vz:uz*R(2,4),up:-10,w:.12,h:.4,life:R(350,550),fin:.05,fout:.5,g});
  }}));
  res.push(add({k:4,x:(a.x+b.x)/2,y:.034,z:(a.z+b.z)/2,dx:ux,dz:uz,w:W*1.05,h:L,life:dur+500,fin:.3,fout:.5,a:.6,g}));
  return res;
 }
 // trombe : colonne d'eau tournante qui jaillit du sol + couronne au pied + embruns en haut
 function trombe(pos,h=5,o={}){
  const g=H.G(),sc=o.sc||1,vie=o.life||900,res=[];
  res.push(add({k:9,x:pos.x,y:0,z:pos.z,w:1.7*sc,h:.2,life:vie,fin:.06,fout:.3,a:.95,g,L:.5,f:o.f||((p,ph)=>{const q=Math.min(1,ph*(o.vite||4));p.h=h*(1-Math.pow(1-q,2))})}));
  res.push(add({k:2,x:pos.x,y:.02,z:pos.z,w:2.2*sc,h:1.1*sc,life:vie*.8,fin:.05,fout:.4,a:.9,g}));
  res.push(add({k:6,x:pos.x,y:.05,z:pos.z,w:2.6*sc,h:2.6*sc,life:vie,fin:.08,fout:.4,a:.8,g}));
  if(o.embruns!==false)res.push(...gouttes({x:pos.x,y:h*.9,z:pos.z},n2(4,8),{sp:3*sc,up:3,grav:11,taille:sc,life:700}));
  return res;
 }
 // tourbillon au sol de rayon r pendant ms + gouttes qui tournent dedans
 function tourbillon(pos,r=2,o={}){
  const g=H.G(),vie=o.life||1000,res=[];
  res.push(add({k:6,x:pos.x,y:.045,z:pos.z,w:r*2,h:r*2,life:vie,fin:.12,fout:.35,a:1,g,f:o.f}));
  const n=o.gouttes===undefined?n2(6,12):o.gouttes,tour=o.tours||1.6;
  for(let i=0;i<n;i++){const a0=i/n*6.283,r0=R(.5,1)*r,hy=R(.1,.6)*(o.haut||1);
   res.push(add({k:5,w:.14,h:.5,life:vie*R(.7,1),fin:.1,fout:.4,a:.95,g,opt:1,f:(p,ph)=>{const a=a0+ph*tour*6.283,rr=r0*(1-ph*.6);p.x=pos.x+Math.cos(a)*rr;p.z=pos.z+Math.sin(a)*rr;p.y=.15+hy*(1-ph);p.dx=-Math.sin(a);p.dz=Math.cos(a);p.dy=-.3}}));
  }
  return res;
 }
 // pluie sur une zone {cx,cz,rx,rz} (ou un point) pendant dur ms ; o.dens = gouttes par seconde ; o.vent = [vx,vz]
 function pluie(z,dur,o={}){
  const g=H.G();if(z.x!==undefined)z={cx:z.x,cz:z.z,rx:o.rx||2.5,rz:o.rz||2};
  const dens=(o.dens||70)*(LOW()?.5:1),vent=o.vent||[0,0],vit=o.vit||16,haut=o.haut||8;let acc=0;
  return add({k:-1,life:dur,g,f:(p,ph,s)=>{acc+=dens*s;while(acc>=1){acc--;
   const x=z.cx+rs()*z.rx*2,zz=z.cz+rs()*z.rz*2,tt=haut/vit*1000;
   add({opt:1,k:5,pal:o.pal===undefined?PAL:o.pal,x:x-vent[0]*tt/1000,y:haut,z:zz-vent[1]*tt/1000,vx:vent[0],vy:-vit,vz:vent[1],dx:vent[0],dy:-vit,dz:vent[1],w:.08*(o.taille||1),h:.75*(o.taille||1),life:tt,fin:.05,fout:.05,a:o.a||.9,g,
    f:(q,ph2,s2)=>{q.x+=q.vx*s2;q.y+=q.vy*s2;q.z+=q.vz*s2;if(ph2>.97&&!q.fait&&o.flocs!==false){q.fait=1;if(Math.random()<.5)add({opt:1,k:2,pal:q.pal,x:q.x,y:.02,z:q.z,w:.45,h:.3,life:260,fin:.05,fout:.5,a:.8,g})}}})}
  }});
 }
 // impact d'eau au pied d'une cible : couronne, gerbe, onde, écume ; à peine avancé vers la caméra
 function impact(pos0,sc=1,o={}){
  const g=H.G(),pos=versCam(pos0,.3*sc);
  add({k:1,x:pos.x,y:Math.max(.6,pos.y),z:pos.z,w:.8*sc,h:.8*sc,gw:3*sc,gh:3*sc,life:200,fin:.05,fout:.8,a:.55,L:1.2,g});
  eclabousse({x:pos.x,y:0,z:pos.z},sc,{life:o.life||650,n:o.n,fin:.01});
  // gerbe : grosses gouttes rondes étirées qui montent en éventail (de l'eau qui gicle, pas des pointes de glace)
  for(let i=0;i<n2(3,5);i++){const a=i/5*6.283+R(-.4,.4),c=Math.cos(a)*.35,s=Math.sin(a)*.35;
   add({k:5,x:pos.x+c*.4,y:.5,z:pos.z+s*.4,vx:c*3*sc,vy:R(3,4.5)*sc,vz:s*3*sc,up:-12,drag:.8,w:R(.28,.38)*sc,h:R(.7,1)*sc,life:R(420,560),fin:.02,fout:.5,a:.95,g,sol:1})}
  // flaque sombre et brillante sous la cible (se lit sur le sable clair)
  add({k:4,pal:1,x:pos.x,y:.036,z:pos.z,w:2.4*sc,h:2.1*sc,dx:rs(),dz:rs(),life:1100,fin:.03,fout:.5,a:.7,g});
  gouttes({x:pos.x,y:Math.max(.6,pos.y),z:pos.z},n2(3,6),{sp:5*sc,up:4*sc,grav:12,taille:sc,life:600});
  if(o.ecume!==false)ecume({x:pos.x,y:.3,z:pos.z},2,{pal:o.ecumePal===undefined?PAL:o.ecumePal,w:1.1*sc,h:.8*sc});
  if(!LOW()&&o.brume!==false)brume({x:pos.x,y:1*sc,z:pos.z},1,{w:1.6*sc,h:1.3*sc,a:.45});
 }

 /* ------------------------------------------------------------------ briques glace */
 function eclat(pos,o={}){const d=o.dir||[0,1,0];return add(Object.assign({k:11,x:pos.x,y:pos.y,z:pos.z,dx:d[0],dy:d[1],dz:d[2],w:.32,h:1.1,life:600,fin:.05,fout:.3,a:1},o))}
 // éclat de glace qui vole de a à b (pointe en avant) avec traînée de givre ; résout à l'arrivée
 async function tirEclat(a,b,dur,o={}){
  const g=H.G(),sc=o.sc||1,ease=o.ease||H.lin,arc=o.arc||0,pal=o.pal===undefined?PAL:o.pal;let lt=0;
  const e=add({k:11,pal,x:a.x,y:a.y,z:a.z,w:.36*sc,h:1.3*sc,life:1e7,fin:0,fout:0,a:1,g,L:o.L===undefined?.3:o.L});
  try{await H.tw(dur,p=>{if(!e)return;const x=a.x+(b.x-a.x)*p,y=a.y+(b.y-a.y)*p+Math.sin(p*Math.PI)*arc,z=a.z+(b.z-a.z)*p;
    e.dx=x-e.x||b.x-a.x;e.dy=y-e.y||b.y-a.y;e.dz=z-e.z||b.z-a.z;e.x=x;e.y=y;e.z=z;
    const now=performance.now();if(o.trainee!==false&&now-lt>=(LOW()?70:35)){lt=now;
     add({opt:1,k:3,gr:1,pal,x,y,z,vy:.2,w:.55*sc,h:.45*sc,gw:.8,gh:.6,life:420,fin:.1,fout:.7,a:.5,g});
     if(Math.random()<.5)add({opt:1,k:5,pal:3,x,y,z,vx:rs()*2,vy:R(-.5,1),vz:rs()*2,up:-3,w:.07,h:.18,life:300,fin:.05,fout:.5,g})}
    if(o.pendant)o.pendant(p,e)},ease)}
  finally{if(e)e.life=e.age+1}
 }
 // pics de glace qui sortent du sol : n pics sur un cercle de rayon r autour de pos (o.penche vers le centre)
 function pics(pos,n=6,r=1,o={}){
  const g=H.G(),hh=o.haut||2.2,vie=o.life||900,res=[];if(LOW())n=Math.max(3,Math.ceil(n*.6));
  for(let i=0;i<n;i++){const a=(o.de||0)+i/n*6.283+R(-.2,.2),c=Math.cos(a),s=Math.sin(a),h=hh*R(.75,1.2),pk=o.penche===undefined?.35:o.penche,dl=R(0,o.etal||60);
   res.push(add({k:11,gr:1,x:pos.x+c*r,y:0,z:pos.z+s*r,dx:-c*pk,dy:1,dz:-s*pk,w:h*.32*(o.larg||1),h:.05,life:vie,age:-dl,fin:.02,fout:.3,a:1,g,
    f:(p,ph)=>{const q=Math.min(1,ph*(o.vite||5));p.h=h*(1-Math.pow(1-q,3))}}));
  }
  return res;
 }
 function cristal(pos,sc=1,o={}){return add(Object.assign({k:12,x:pos.x,y:pos.y,z:pos.z,w:.6*sc,h:.6*sc,life:700,fin:.08,fout:.4,a:1},o))}
 function flocon(pos,sc=1,o={}){return add(Object.assign({k:12,gr:1,x:pos.x,y:pos.y,z:pos.z,w:sc,h:sc,life:900,fin:.1,fout:.4,a:1},o))}
 function givre(pos,r=2,o={}){return add(Object.assign({k:13,x:pos.x,y:.04,z:pos.z,w:r*2,h:r*2,dx:rs(),dz:rs(),life:1500,fin:.02,fout:.35,a:1},o))}
 // souffle glacé de a vers b pendant dur ms (nuées scintillantes + éclats fins)
 function souffle(a,b,dur,o={}){
  const g=H.G(),A0=typeof a==='function'?a:()=>a,B0=typeof b==='function'?b:()=>b,vit=o.vit||14;let lt=0;
  return add({k:-1,life:dur,g,f:()=>{const now=performance.now();if(now-lt<(LOW()?60:30))return;lt=now;
   const P=A0(),Q=B0(),dx=Q.x-P.x,dy=Q.y-P.y,dz=Q.z-P.z,L=Math.hypot(dx,dy,dz)||1,tt=L/vit*1000,sp=o.cone||.25;
   const vx=dx/L*vit+rs()*vit*sp,vy=dy/L*vit+rs()*vit*sp,vz=dz/L*vit+rs()*vit*sp;
   add({opt:1,k:3,gr:1,x:P.x,y:P.y,z:P.z,vx,vy,vz,w:.5,h:.45,gw:2.2*(o.large||1),gh:1.8*(o.large||1),life:tt*1.05,fin:.1,fout:.4,a:.55,g});
   if(Math.random()<.6)add({opt:1,k:11,x:P.x,y:P.y,z:P.z,vx:vx*1.1,vy:vy*1.1,vz:vz*1.1,dx:vx,dy:vy,dz:vz,w:.1,h:.42,life:tt*.95,fin:.05,fout:.3,a:1,g,
    f:(q,ph,s)=>{q.x+=q.vx*s;q.y+=q.vy*s;q.z+=q.vz*s}});
  }});
 }
 // la glace éclate : éclats qui partent, cristaux, brume froide, givre au sol
 function brise(pos,sc=1,o={}){
  const g=H.G(),n=o.n||n2(6,12),res=[];
  for(let i=0;i<n;i++){const a=R(0,6.283),e=R(.4,1),vx=Math.cos(a)*5*sc*e,vz=Math.sin(a)*5*sc*e,vy=R(2,6)*sc;
   res.push(add({k:11,x:pos.x,y:pos.y,z:pos.z,vx,vy,vz,up:-12,drag:.5,dx:vx,dy:vy,dz:vz,w:R(.14,.26)*sc,h:R(.45,.8)*sc,life:R(450,700),fin:.03,fout:.4,a:1,g,sol:1,opt:i>3?1:0,
    f:(q,ph,s)=>{q.vy+=q.up*s;q.x+=q.vx*s;q.y=Math.max(.05,q.y+q.vy*s);q.z+=q.vz*s;q.dx=q.vx;q.dy=q.vy;q.dz=q.vz}}));
  }
  for(let i=0;i<n2(1,3);i++)res.push(cristal({x:pos.x+rs()*.8,y:pos.y+rs()*.6,z:pos.z+rs()*.8},R(.4,.7)*sc,{vy:1,vx:rs()*2,vz:rs()*2,up:-4,life:500,opt:1,g}));
  if(o.brume!==false)res.push(...brume({x:pos.x,y:Math.max(.5,pos.y-.4),z:pos.z},2,{gr:1,w:1.5*sc,h:1.2*sc,a:.5,g}));
  if(o.givre!==false)res.push(givre({x:pos.x,y:0,z:pos.z},1.6*sc,{life:o.givreVie||1300,g}));
  return res;
 }

 /* ------------------------------------------------------------------ ajouts du 14/12 (oubliés, correction 2) */
 // plaques de nom (HTML .lb, semi-transparentes) : relues au plus toutes les 120 ms
 const LBc={t:-1e9,r:[]};
 function plaques(){const now=performance.now();if(now-LBc.t<120)return LBc.r;LBc.t=now;LBc.r=[];
  try{document.querySelectorAll('.lb').forEach(e=>{const b=e.getBoundingClientRect();if(b.width>0&&b.bottom>0&&b.top<innerHeight)LBc.r.push(b)})}catch(e){}
  return LBc.r}
 // hauteur maximale (unités de la vue, comme h d'une forme posée) d'une forme posée en pos et large de w, pour que son
 // sommet reste sous les plaques de nom qu'elle chevauche à l'écran et dans le cadre (4 px sous le haut)
 function hautMax(pos,w,marge){
  try{const T3=H.T3(),cam=T3.camera,cv=T3.renderer.domElement.getBoundingClientRect();
   const v=new THREE.Vector3(pos.x,pos.y||0,pos.z).applyMatrix4(cam.matrixWorldInverse);if(v.z>-1.2)return 1e9;
   const th=Math.tan(cam.fov*Math.PI/360),D=-v.z,asp=cv.width/Math.max(1,cv.height);
   const sx=x=>cv.left+(x/(D*th*asp)+1)/2*cv.width,sy=y=>cv.top+(1-y/(D*th))/2*cv.height;
   const x0=sx(v.x-w/2),x1=sx(v.x+w/2),yb=sy(v.y);let lim=cv.top+4;
   for(const b of plaques())if(b.bottom<yb-12&&b.right>x0&&b.left<x1)lim=Math.max(lim,b.bottom+(marge===undefined?4:marge));
   return Math.max(.5,(1-2*(lim-cv.top)/cv.height)*D*th-v.y);
  }catch(e){return 1e9}
 }
 // grande vague (forme 17) qui avance de a vers b (points au sol) pendant dur ms : o.nb quads (1 à 3) étalés en
 // profondeur sur o.larg, hauteur o.haut × o.leve(ph), w = 1,3 h, sommet plafonné sous les plaques (o.plafond !== false) ;
 // o.ease(ph) = avancée ; o.ecumePal = écume semée derrière et à la crête ; o.pendant(ph,x,z,h) à chaque image.
 // Renvoie la liste (quads + émetteur) ; liste.etat = {x,z,h} du quad du milieu (front courant) ; l'éteindre net :
 // liste.forEach(q=>q&&(q.life=q.age+1)).
 function grandeVague(a,b,dur,o={}){
  const g=H.G(),dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L,px=-uz,pz=ux;
  const W=o.larg||6,Hh=o.haut||6,nb=Math.max(1,Math.min(3,o.nb||2)),fl=gauche(ux,uz),ease=o.ease||(q=>q),leve=o.leve||(()=>1);
  const pal=PAL,ep=o.ecumePal===undefined?3:o.ecumePal,res=[],etat={x:a.x,z:a.z,h:0};res.etat=etat;
  const pos=q=>{const e=ease(q);return{x:a.x+dx*e,z:a.z+dz*e}};
  for(let i=0;i<nb;i++){const f=nb===1?0:(i/(nb-1)-.5),hv=nb===1?1:(1-Math.abs(f)*.25)*R(.96,1.04),mid=i===Math.floor(nb/2);
   res.push(add({k:17,gr:fl,pal,w:1,h:1,life:dur,fin:o.fin===undefined?.06:o.fin,fout:o.fout===undefined?.15:o.fout,a:o.a||1,g,L:mid?.45:0,
    f:(p,ph)=>{const P=pos(ph);p.x=P.x+px*f*W;p.z=P.z+pz*f*W;p.y=0;p.dx=0;p.dy=1;p.dz=0;
     let h=Hh*hv*leve(ph);if(o.plafond!==false)h=Math.min(h,hautMax(p,h*1.3)/(o.marge||1));h=Math.max(.3,h);p.h=h;p.w=h*1.3;
     if(mid){etat.x=p.x;etat.z=p.z;etat.h=h}}}));
  }
  let lt=0;
  res.push(add({k:-1,life:dur,g,f:(p,ph)=>{const P=pos(ph);if(o.pendant)o.pendant(ph,P.x,P.z,etat.h);const now=performance.now();if(now-lt<(LOW()?90:45))return;lt=now;
   const f=rs()*W;
   add({opt:1,k:10,pal:ep,x:P.x+px*f-ux*.8,y:.15,z:P.z+pz*f-uz*.8,vx:-ux*.5,vz:-uz*.5,vy:.2,drag:1,w:R(.9,1.4),h:R(.5,.8),gw:.6,life:R(600,900),fin:.1,fout:.6,a:.85,g});
   if(etat.h>1)add({opt:1,k:5,pal,x:P.x+px*rs()*W+ux*.4,y:etat.h*R(.6,.85),z:P.z+pz*rs()*W+uz*.4,vx:ux*R(2,4),vy:R(1,3),vz:uz*R(2,4),up:-10,w:.13,h:.45,life:R(350,550),fin:.05,fout:.5,g,sol:1});
  }}));
  return res;
 }

 function emettre(dur,fn){return add({k:-1,life:dur,f:(p,ph,s)=>fn(ph,s,p)})}
 // lumière d'ambiance teintée pendant l'attaque ; renvoie la fonction qui la rétablit (à appeler dans finally)
 function mood(tint,dimH,dimD){
  const T3=H.T3();const h0=T3.hemi?T3.hemi.intensity:1,d0=T3.dl?T3.dl.intensity:1,hc0=T3.hemi?T3.hemi.color.clone():null;
  if(T3.hemi){T3.hemi.intensity=h0*dimH;T3.hemi.color.lerp(new THREE.Color(tint),.55)}
  if(T3.dl)T3.dl.intensity=d0*dimD;
  return()=>{if(T3.hemi){T3.hemi.intensity=h0;if(hc0)T3.hemi.color.copy(hc0)}if(T3.dl)T3.dl.intensity=d0};
 }

 const AIDES={add,goutte,gouttes,eclabousse,onde,flaque,ecume,bulles,brume,boule,tir,flot,vague,trombe,tourbillon,pluie,impact,
  eclat,tirEclat,pics,cristal,flocon,givre,souffle,brise,emettre,grandeVague};
 function kit(pal=0){
  const o={};
  for(const n in AIDES){const f=AIDES[n];o[n]=function(){const p0=PAL;PAL=pal;try{return f.apply(null,arguments)}finally{PAL=p0}}}
  Object.assign(o,{pal,mood,zone,versCam,sol,corps,gueule,cibles,gauche,low:LOW,R,rs,n2,V,hautMax});
  return o;
 }

 /* ------------------------------------------------------------------ branchement des dragons */
 const REG={},INST={},ORIG={},OFF=new Set(),CINEN={};
 let ok=false,TOUS_OFF=false;
 const actif=id=>!TOUS_OFF&&!OFF.has(id)&&!!H&&!!H.V();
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
  const ANIM=H.ANIM,SIG=H.SIG,O=ORIG[id]={anim:{},sig:{},cine:{}};
  for(const k of ['basic','special2']){
   if(!spec[k])continue;const key=id+'.'+k,o=ANIM[key];O.anim[k]=o||null;
   ANIM[key]=function(u,t,ap){
    if(actif(id)&&u&&u.m&&!(u.giant||u.boss||u.tpl.boss))return run(spec,id,k,u,t,ap,u.tpl[k],false);
    return (o||defaut(u,k))(u,t,ap)};
  }
  if(SIG){
   const sg=SIG[id]||(SIG[id]={});O.sig={charge:sg.charge||null,main:sg.main||null,fin:sg.fin||null};
   if(spec.charge)sg.charge=function(u,t,col){if(actif(id)&&!(u.giant||u.boss||u.tpl.boss))return run(spec,id,'charge',u,t,null,u.tpl.ult,true,col);return O.sig.charge?O.sig.charge(u,t,col):H.defCharge(u,col)};
   if(spec.fin)sg.fin=function(u,t,col){if(actif(id)&&!(u.giant||u.boss||u.tpl.boss))return run(spec,id,'fin',u,t,null,u.tpl.ult,true,col);return O.sig.fin?O.sig.fin(u,t,col):Promise.resolve()};
   if(O.sig.main){
    if(spec.main)sg.main=function(u,t,ap){if(actif(id)&&!(u.giant||u.boss||u.tpl.boss))return run(spec,id,'main',u,t,ap,u.tpl.ult,true);return O.sig.main(u,t,ap)};
    else if(spec.ult)console.warn('EauMoteur : '+id+' a un SIG.main d\'origine mais pas de « main » : l\'ancienne animation y reste');
   }else if(spec.main)console.warn('EauMoteur : '+id+' n\'a pas de SIG.main d\'origine : « main » ignoré');
  }
  INST[id]=1;
 }
 function dragon(id,spec){
  if(id==='maree'){console.error('EauMoteur : maree est un PNJ, pas de branchement');return}
  REG[id]=spec||{};if(ok)try{install(id)}catch(e){console.error('EauMoteur.dragon',id,e)}
 }
 function init(ev){
  if(ok)return;
  try{
   H={};
   const dyn={V:'()=>V',G:'()=>G',T3:'()=>T3',QL:'()=>QL'};
   for(const n in dyn){H[n]=ev(dyn[n])}
   const noms=['tw','wait','realWait','lin','easeOut','easeIn','back','faceTo','pose','jaw','upos','wp','mouthP','foes','allies','center','side','shake','flash','hopU','runTo','pfx',
    'squash','near','cut','shot','dim','home','melee','defCharge','ANIM','SIG','A','U','punch','spin','byId','hitStop','slow','punchCam'];
   for(const n of noms){try{H[n]=ev(n)}catch(e){}}
   for(const n of ['tw','wait','lin','faceTo','pose','jaw','upos','wp','mouthP','foes','center','side','ANIM'])if(!H[n])throw new Error('pont manquant : '+n);
   ok=true;
   for(const id in REG)try{install(id)}catch(e){console.error('EauMoteur install',id,e)}
   if(window.Cine&&Cine.pick){
    const p0=Cine.pick;
    Cine.pick=function(u,k,ab){
     const cf=p0.apply(this,arguments);
     try{
      const id=u&&u.tpl&&u.tpl.id,spec=id&&REG[id];
      if(spec&&cf)CINEN[id+'.'+k]=1;
      if(spec&&cf&&(k==='special'||k==='ult')&&spec[k]&&u.m&&ab&&actif(id)&&!(u.giant||u.boss||u.tpl.boss)){
       const big=k==='ult';
       const f=(a,b,ap)=>run(spec,id,k,a,b,ap,ab,big);
       f.toString=()=>String(cf);   // reculFn lit ce texte pour choisir le cadrage : on lui rend celui d'origine
       return f;
      }
     }catch(e){console.error('EauMoteur pick',e)}
     return cf;
    };
   }
  }catch(e){ok=false;console.error('EauMoteur.init',e)}
 }
 // préchauffage du nuanceur dès qu'un combat contient un dragon d'eau du moteur
 let lastG=null,chaud=false;
 function prechauffe(){
  if(chaud||!H||!H.V())return;const T3=H.T3();if(!T3||!T3.renderer||!T3.camera)return;
  setup();if(!FL.mesh||FL.mesh.parent)return;
  try{
   const sc=new THREE.Scene();sc.add(FL.mesh);
   T3.renderer.compile(sc,T3.camera);
   if(T3.renderer.initTexture)T3.renderer.initTexture(FL.mat.uniforms.uN.value);
   chaud=true;
  }catch(e){console.error('EauMoteur prechauffe',e)}
  finally{if(FL.mesh.parent)FL.mesh.parent.remove(FL.mesh)}
 }
 setInterval(()=>{
  try{if(chaud||!ok)return;const G=H.G();if(!G||G===lastG)return;lastG=G;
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
 window.EauMoteur=Object.assign({init,dragon,kit,off,on,vider,origine,_fl:FL,_st:ST,_reg:REG,_orig:ORIG,get jeu(){return H}},AIDES,{mood,zone,versCam,sol,corps,gueule,cibles,gauche,low:LOW,hautMax});
})();

/* ===== eau_maelstrom.js ===== */
/* Maelström (dragon des mers, long cou, nageoires, écume corail) : vraie eau pour ses attaques, par EauMoteur.
   Teinte turquoise récif (pal 0), bleu vif (pal 8) pour ses geysers et ses colonnes, écume corail (pal 5 / vague pal 11)
   comme sur l'icône du Raz-de-marée, bleu abysse (pal 1) pour le fond des tourbillons. Minutages recopiés des animations d'origine (affichage seulement) :
     - Coup de queue (basic)        : ANIM maelstrom.basic (runTo 360, vrille 320 lin, dégâts à p>.5)
     - Raz-de-marée (special)       : cinematiques.js typhonDesMers (faceTo, tw 780 easeOut, dégâts à p>=.58)
     - Déluge (ult, court)          : cinematiques.js maelstromAbysse (faceTo, pose 260, 480 easeOut, 580 lin dégâts p>.22, 280 easeIn)
     - Déluge (ult, cinéma)         : SIG.maelstrom charge (4 × 340 ms) / fin (rainFx : 700 + 420 ms)
     - Tourbillon Abyssal (special2): A.wave + Vfx.wave (faceTo, pose 320 + saut, vague 1120 lin, dégâts vers p .40-.44) */
(()=>{
 if(!window.EauMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;

 // gros fracas d'eau sur une cible (fin du Raz-de-marée)
 function fracas(c,x,big){
  const J=c.jeu,P=c.versCam(c.sol(x),.35),sc=big?1.35:1.15;
  c.impact({x:P.x,y:1,z:P.z},sc,{ecumePal:5});
  c.add({k:2,x:P.x,y:.02,z:P.z,w:2.6*sc,h:.4,life:700,fin:.01,fout:.45,a:.95,f:(p,ph)=>{const q=1-Math.pow(1-Math.min(1,ph*1.8),2);p.h=(1.5+2.3*q)*sc*(1-ph*.3);p.w=(2.2+1.2*q)*sc}});
  c.ecume({x:P.x,y:.35,z:P.z},2,{pal:5,w:1.3,h:.9,sp:1.6});
  c.gouttes({x:P.x,y:1.6,z:P.z},c.n2(3,6),{sp:5,up:6,grav:13,taille:1.2,life:700});
  c.flaque(P,1.9*sc,{life:1300});
 }

 EauMoteur.dragon('maelstrom',{
  pal:0,

  /* Coup de queue : il court, vrille sur lui-même, sa queue fouette un arc d'eau qui gifle la cible */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m;
   c.emettre(360,()=>{if(Math.random()<.5){const P=J.upos(u);c.gouttes({x:P.x,y:.2,z:P.z},1,{sp:1.5,up:2,grav:9,taille:.8,life:350})}});
   await J.runTo(u,J.near(u,t,2.3),360);let d=false;
   const P0=J.upos(u).clone();let lt=0;
   try{
    await J.tw(320,p=>{
     m.inner.rotation.y=p*Math.PI*2;
     // la queue (derrière le dragon) laisse un ruban d'eau en arc
     const now=performance.now();
     if(!d&&now-lt>=(c.low()?40:20)){lt=now;const a=m.outer.rotation.y+m.inner.rotation.y+Math.PI,r=1.7;
      const x=P0.x+Math.sin(a)*r,z=P0.z+Math.cos(a)*r,tx=Math.cos(a),tz=-Math.sin(a);
      c.add({k:0,x,y:.9,z,dx:tx,dy:.2,dz:tz,w:1.3,h:2.6,life:240,fin:.05,fout:.6,a:.95});
      if(Math.random()<.6)c.gouttes({x,y:.8,z},1,{sp:3,up:2,grav:10,taille:.9,life:380,vx:tx*3,vz:tz*3})}
     if(p>.5&&!d){d=true;J.shake(190);ap();
      const P=c.versCam(c.sol(t),.3),W=J.wp(t,1.1);
      c.impact({x:P.x,y:1,z:P.z},1.3,{ecumePal:5});
      // la gifle : gerbe qui part de côté à hauteur du corps
      const dx=W.x-P0.x,dz=W.z-P0.z,l=Math.hypot(dx,dz)||1;
      c.gouttes({x:W.x,y:W.y,z:W.z},c.n2(6,12),{sp:2.5,up:3,grav:11,taille:1.1,life:600,vx:dx/l*4,vz:dz/l*4});
      for(let i=0;i<c.n2(3,5);i++)c.add({k:5,x:W.x,y:W.y+rs()*.4,z:W.z,vx:dx/l*R(4,6)+rs()*2,vy:R(1,3.5),vz:dz/l*R(4,6)+rs()*2,up:-11,drag:.6,w:R(.3,.42),h:R(.8,1.1),life:R(380,480),fin:.02,fout:.5,a:.95,sol:1});
     }
    },J.lin);
   }finally{m.inner.rotation.y=0}
  },

  /* Raz-de-marée : une vague déferlante turquoise à crête d'écume corail se lève devant lui, plus haute que les dragons,
     et déferle SUR tout le camp adverse : elle reste 150 ms sur les cibles après les dégâts, les gerbes partent dès l'impact */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const cPos=ab.t==='enemy'&&t&&!t.dead?J.wp(t,0):J.center(u);
   const restore=c.mood('#0369a1',.5,.45);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   let vg=[];
   try{
    await J.faceTo(u,cPos);
    const st=J.wp(u,0),Z=c.zone(fs),dx=Z.cx-st.x,dz=Z.cz-st.z,L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L;
    J.pose(u,{b:-.35,r:-1.2,l:-1.2},220);J.jaw(u,1);
    const a={x:st.x+ux*1.6,z:st.z+uz*1.6},b={x:Z.cx+ux*.6,z:Z.cz+uz*.6};   // aux dégâts le front est sur les cibles
    const W=Math.max(6,Math.abs(uz)>.5?Z.rx*2:Z.rz*2)+1,Hh=big?5.8:5;
    const E=q=>1-(1-q)*(1-q);   // même courbe que le tw d'origine (easeOut)
    const K11=EauMoteur.kit(11);
    vg=K11.vague(a,b,780,{larg:W,haut:Hh,ecumePal:5,pas:1.4,lisse:true,ease:q=>{const e=E(q);return e<.58?e/.58:1+(e-.58)*.35}});
    await J.tw(780,p=>{
     if(!hit&&Math.random()<(c.low()?.3:.6)){const e=Math.min(1,p/.58),x=a.x+(b.x-a.x)*e,z=a.z+(b.z-a.z)*e,f=rs()*W;
      c.add({k:10,pal:5,x:x-uz*f+ux*.5,y:Hh*R(.75,.98),z:z+ux*f+uz*.5,vy:R(-.5,.5),vx:ux*2,vz:uz*2,drag:1,w:R(.9,1.3),h:R(.55,.85),life:R(300,450),fin:.1,fout:.5,a:.95,opt:1})}
     if(p>=.58&&!hit){
      J.shake(big?980:720);doHit();
      // la vague reste encore 150 ms sur les cibles puis s'efface ; l'émetteur d'écume s'arrête net
      vg.forEach(q=>{if(!q)return;if(q.k===8)q.life=q.age+150;else if(q.k===-1)q.life=q.age+1});
      fs.forEach(x=>fracas(c,x,big));
      c.onde({x:Z.cx,z:Z.cz},1,big?6.5:5,{life:700});
     }
    },J.easeOut);
   }finally{doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Déluge (cinématique courte) : un gouffre tourbillonnant clair et écumeux (bord d'écume corail) s'ouvre sous le camp
     adverse, six trombes bleu vif en tournent, puis un geyser rond à gerbe d'écume blanche jaillit sous chaque adversaire */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const tgt=ab.t==='enemy'&&t&&!t.dead?J.wp(t,0):J.center(u);
   const restore=c.mood('#0b4f8c',.42,.38);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const rad=big?5.4:4.2,T=[];let gouffre=null;
   try{
    await J.faceTo(u,tgt);
    await J.pose(u,{b:-.4,r:-1.2,l:-1.2},260);
    J.jaw(u,1);
    const P={x:tgt.x,z:tgt.z};
    gouffre=c.add({k:6,x:P.x,y:.045,z:P.z,w:.4,h:.4,life:1500,fin:.05,fout:.2,a:1});
    c.add({k:4,x:P.x,y:.035,z:P.z,w:rad*2.4,h:rad*2.2,life:1700,fin:.25,fout:.35,a:.75});
    // couronne d'écume corail qui tourne au bord du gouffre (sa signature : rien de tel chez le Léviathan)
    for(let i=0;i<c.n2(4,7);i++){const a0=i/7*6.283;
     T.push(c.add({k:10,pal:5,w:1.3,h:.75,life:1300,fin:.15,fout:.3,a:.95,opt:1,f:(q,ph)=>{const a=a0+q.age/1000*2.6,r=Math.min(1,q.age/480)*rad*.92;q.x=P.x+Math.cos(a)*r;q.z=P.z+Math.sin(a)*r;q.y=.25}}))}
    await J.tw(480,p=>{
     if(gouffre)gouffre.w=gouffre.h=(.2+p*rad)*2;
     if(Math.random()<(c.low()?.25:.45)){const a=R(0,6.283),r=R(.6,1)*rad*p;
      c.add({k:5,pal:3,x:P.x+Math.cos(a)*r,y:.25,z:P.z+Math.sin(a)*r,dx:-Math.sin(a),dy:0,dz:Math.cos(a),w:.13,h:.5,life:300,fin:.1,fout:.5,a:.9,opt:1})}
     if(Math.random()<.2)c.bulles({x:P.x,y:.1,z:P.z},1,{etale:rad*p});
    },J.easeOut);
    // éruption : trombes bleu vif qui tournent autour du gouffre (plafonnées anti-surcharge GPU/TDR)
    c.onde(P,rad*.6,rad*1.3,{life:480});
    const H6=big?7.4:6.0,nTr=c.low()?4:5;
    for(let i=0;i<nTr;i++){const a0=i*(6.283/nTr),r=rad*.56;
     T.push(c.add({k:9,pal:8,x:P.x,y:0,z:P.z,w:big?1.55:1.3,h:.2,life:820,fin:.04,fout:.3,a:.9,L:i?0:.5,f:(q,ph)=>{const tt=q.age/560,a=a0+Math.min(1,tt)*1.6;q.x=P.x+Math.cos(a)*r;q.z=P.z+Math.sin(a)*r;q.h=H6*Math.min(1,tt*3.2)*(q.age>560?Math.max(.05,1-(q.age-560)/260):1)}}));
     T.push(c.add({k:2,pal:8,x:P.x,y:.02,z:P.z,w:2.0,h:1.1,life:820,fin:.05,fout:.3,a:.82,f:(q)=>{const tt=q.age/560,a=a0+Math.min(1,tt)*1.6;q.x=P.x+Math.cos(a)*r;q.z=P.z+Math.sin(a)*r}}));
    }
    await J.tw(580,p=>{
     if(Math.random()<(c.low()?.2:.4)){const i=Math.floor(R(0,6)),a=i*Math.PI/3+p*1.6,r=rad*.56;c.gouttes({x:P.x+Math.cos(a)*r,y:H6*.85,z:P.z+Math.sin(a)*r},1,{pal:8,sp:3,up:3,grav:12,taille:1.1,life:650})}
     if(p>.22&&!hit){
      doHit();J.shake(big?900:650);fs.forEach(x=>J.hopU(x,big?1.25:.92,480));
      // geyser rond déjà dressé (le ralenti de l'ultime n'a rien à faire pousser) : colonne bleue opaque à sommet
      // arrondi et bords fondus (forme 9 gr:1), une boule d'écume blanche au sommet, 4 à 6 grosses gouttes rondes qui retombent
      fs.forEach(x=>{const S=c.versCam(c.sol(x),.6),Hg=big?5.4:4.6;
       c.add({k:2,pal:8,x:S.x,y:.02,z:S.z,w:2.8,h:1.7,life:600,fin:.01,fout:.45,a:.92});
       c.add({k:9,gr:1,pal:8,x:S.x,y:0,z:S.z,w:2.2,h:Hg,life:700,fin:.02,fout:.35,a:.95,L:.4});
       c.add({k:10,pal:3,x:S.x,y:Hg*.86,z:S.z,w:1.9,h:1.5,vy:.3,life:700,fin:.03,fout:.4,a:1});
       for(let i=0,ng=c.n2(2,4);i<ng;i++){const a=i/ng*6.283+R(-.3,.3),v=R(1.6,2.6);
        c.add({k:1,pal:8,x:S.x+Math.cos(a)*.4,y:Hg*.9,z:S.z+Math.sin(a)*.3,vx:Math.cos(a)*v,vy:R(2.5,4),vz:Math.sin(a)*v*.6,up:-12,w:R(.3,.42),h:R(.3,.42),life:R(650,800),fin:.03,fout:.3,a:1,sol:1})}
       c.add({k:4,pal:1,x:S.x,y:.036,z:S.z,w:2.6,h:2.3,dx:rs(),dz:rs(),life:1000,fin:.03,fout:.5,a:.7});
      });
     }
    },J.lin);
    // le gouffre se referme, l'eau retombe
    for(const q of T)if(q)q.life=Math.min(q.life,q.age+300);
    c.pluie({cx:P.x,cz:P.z,rx:rad*.9,rz:rad*.7},280,{pal:8,dens:c.n2(16,28),vit:14,haut:6,taille:1.05});
    await J.tw(280,p=>{if(gouffre)gouffre.a=1-p},J.easeIn);
    if(gouffre)gouffre.life=gouffre.age+1;
   }finally{doHit();J.jaw(u,0);m.fly=0;m.inner.position.y=0;restore()}
  },

  /* Déluge (cinématique longue) : la mer monte sous Maelström, quatre ondes s'ouvrent, un tourbillon de gouttes l'enroule */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();
   c.tourbillon({x:P.x,z:P.z},2.6,{life:1500,gouttes:c.n2(8,14),tours:2.5,haut:2.5});
   c.flaque(P,2.4,{life:1600});
   c.emettre(1400,(ph)=>{
    if(Math.random()<(c.low()?.35:.7)){const a=R(0,6.283),f=Math.random();
     c.add({k:5,w:.12,h:.45,life:600,fin:.1,fout:.4,a:.95,opt:1,f:(q,qh)=>{const aa=a+qh*7,r=1.9*(1-qh*.4);q.x=P.x+Math.cos(aa)*r;q.z=P.z+Math.sin(aa)*r;q.y=.3+(f+qh)*3;q.dx=-Math.sin(aa);q.dz=Math.cos(aa);q.dy=.8}})}
    if(Math.random()<.25)c.bulles({x:P.x,y:.2,z:P.z},1,{etale:2});
   });
   for(let i=0;i<4;i++){c.onde({x:P.x,z:P.z},.6,(4+i*1.5)*.55,{life:600});await J.wait(340)}
  },

  /* Déluge (cinématique longue, final) : averse torrentielle sur tout le camp adverse (700 + 420 ms comme rainFx) */
  fin:async(u,t,ap,c)=>{
   const J=c.jeu,fs=J.foes(u),Z=c.zone(fs);
   fs.forEach(x=>{const S=c.sol(x);c.onde(S,.5,1.8,{life:700});c.flaque(S,1.4,{life:1300})});
   if(Z)c.pluie({cx:Z.cx,cz:Z.cz,rx:Z.rx*1.3,rz:Z.rz*1.2},950,{dens:c.n2(28,54),vit:17,haut:9,vent:[J.side(u)*-2,0]});
   c.emettre(1100,()=>{if(Math.random()<(c.low()?.1:.2)){const x=fs[Math.floor(Math.random()*fs.length)];if(x){const S=c.sol(x);c.eclabousse({x:S.x+rs()*1.5,z:S.z+rs()*1.5},.5,{n:3,flaque:false,onde:false})}}});
   await J.wait(1120);
  },

  /* Tourbillon Abyssal : sous chaque adversaire un tourbillon bleu nuit à bord d'écume blanche se creuse et tourne ;
     aux dégâts une colonne d'eau bleu vif en spirale jaillit de chacun et enveloppe la cible (devant elle, plus large
     qu'elle) ; ses alliés reçoivent de douces bulles claires (bonus de jauge : rien qui ressemble à une attaque) */
  special2:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,fs=J.foes(u),al=J.allies?J.allies(u):[];
   const restore=c.mood('#0a1f5a',.55,.5);
   let hit=false;const vivants=[];
   try{
    await J.faceTo(u,J.center(u));
    await Promise.all([J.pose(u,{r:-1.6,l:-1.6,b:-.65},320),J.hopU(u,.7,320)]);
    J.pose(u,{r:0,l:0,b:.25},140);
    const G=fs.map(x=>{const S=c.versCam(c.sol(x),.55);
     const o={x,S,
      tb:c.add({k:6,pal:1,x:S.x,y:.045,z:S.z,w:.6,h:.6,life:1e7,fin:0,fout:0,a:1,L:.3}),
      bord:c.add({k:7,pal:8,x:S.x,y:.05,z:S.z,w:.6,h:.6,life:1e7,fin:0,fout:0,a:1}),
      g:[]};
     for(let i=0;i<c.n2(3,5);i++){const a0=i/5*6.283;
      o.g.push(c.add({k:5,pal:3,w:.14,h:.48,life:1e7,fin:0,fout:0,a:.95,opt:1,a0}))}
     vivants.push(o.tb,o.bord,...o.g);return o});
    await J.tw(1120,p=>{
     if(!hit){const e=Math.min(1,p/.42),r=.3+1.55*e;
      G.forEach(o=>{if(o.tb)o.tb.w=o.tb.h=r*2.2;if(o.bord)o.bord.w=o.bord.h=r*2.9;
       o.g.forEach(q=>{if(!q)return;const a=q.a0+p*14,rr=r*.95;q.x=o.S.x+Math.cos(a)*rr;q.z=o.S.z+Math.sin(a)*rr;q.y=.2+.2*(1-e);q.dx=-Math.sin(a);q.dz=Math.cos(a);q.dy=-.2})});
      if(Math.random()<.25){const o=G[Math.floor(Math.random()*G.length)];if(o)c.bulles({x:o.S.x,y:.1,z:o.S.z},1,{etale:1.2,extra:{pal:1}})}}
     if(p>.42&&!hit){hit=true;J.shake(900);ap();fs.forEach(x=>J.hopU(x,1,480));
      G.forEach(o=>o.g.forEach(q=>{if(q)q.life=q.age+1}));
      G.forEach(o=>{const F=c.versCam(c.sol(o.x),1.85),Fc=c.versCam(c.sol(o.x),1.2),Hc=4.8;
       // colonne en spirale déjà dressée, opaque, bien devant la cible (elle ne se cache plus derrière les corps)
       c.add({k:9,pal:8,x:F.x,y:0,z:F.z,w:2.9,h:Hc,life:640,fin:.01,fout:.4,a:.97,L:.35});
       for(let i=0;i<c.n2(2,3);i++){const a0=i/3*6.283;
        c.add({k:0,pal:8,w:.75,h:1.9,life:560,fin:.02,fout:.4,a:.95,opt:i>1?1:0,f:(q,ph)=>{const a=a0+ph*9,y=.3+ph*Hc*.9;q.x=F.x+Math.cos(a)*1.35;q.z=F.z+Math.sin(a)*1.1;q.y=y;q.dx=-Math.sin(a);q.dz=Math.cos(a);q.dy=1.1}})}
       c.add({k:2,pal:8,x:Fc.x,y:.02,z:Fc.z,w:3.4,h:2,life:560,fin:.01,fout:.5,a:.92});   // couronne derrière la colonne
       c.ecume({x:F.x,y:Hc*.9,z:F.z},c.n2(1,2),{pal:3,w:1.3,h:1,sp:1.2});
       c.gouttes({x:F.x,y:Hc*.85,z:F.z},c.n2(3,5),{pal:8,sp:3,up:2.5,grav:12,taille:1.15,life:600});
      });
      // alliés : bulles claires qui montent lentement (bonus de jauge)
      al.forEach(x=>{if(x===u||x.dead)return;const S=c.sol(x);c.bulles({x:S.x,y:.3,z:S.z},c.n2(2,4),{etale:1,vy:.45,vie:1.3,extra:{pal:4,a:.8}})});
     }
     if(hit){const k=Math.max(0,1-(p-.42)/.45);G.forEach(o=>{if(o.tb)o.tb.a=k;if(o.bord)o.bord.a=k})}
    },J.lin);
   }finally{for(const q of vivants)if(q)q.life=Math.min(q.life,q.age+1);if(!hit)ap();restore()}
  }
 });
})();

/* ===== eau_givrelame.js ===== */
/* Givrelame (dragon de glace, rapide, cristaux sur les ailes) : vraie glace pour ses attaques, par EauMoteur.
   Teinte glace saturée à contour sombre (pal 6 : bleu glacier lisible sur le sable clair) ; neige blanche (pal 3) ;
   touche vert d'eau (pal 4) pour l'aurore de la Lame Boréale.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Éclats de givre (basic)     : ANIM givrelame.basic (faceTo, pose 170, 3 éclats de 230 ms tous les 80 ms, dégâts au 1er, +200)
     - Prison de glace (special)   : cinematiques.js lameDeGivre (faceTo, 160, tw 720 easeOut dégâts à p>=.2976, tw 220)
     - Ère glaciaire (ult, court)  : cinematiques.js prisonDeGlaceCristal (faceTo, pose 260, 380 easeOut, 360 easeIn, dégâts, 380 easeOut)
     - Ère glaciaire (ult, cinéma) : SIG.givrelame charge (orbitals 1400 lin) / fin (800 ms)
     - Lame Boréale (special2)     : A.bolt (faceTo, pose 110, 70 ms, dégâts, 170 ms)
   Ralenti du jeu aux dégâts (spéciale longue 1/5, ultime 1/10) : tout ce qui doit se voir AUX dégâts est déjà formé
   (pics qui ont poussé avant, givre posé déjà étendu), et ce qui tournait s'éteint net. */
(()=>{
 if(!window.EauMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 function droite(c){try{const e=c.jeu.T3().camera.matrixWorld.elements;const l=Math.hypot(e[0],e[2])||1;return{x:e[0]/l,z:e[2]/l}}catch(e){return{x:1,z:0}}}
 // givre déjà étendu à sa naissance (le nuanceur l'étend sur 35 % de sa vie : on part de là)
 const givrePlein=(c,P,r,vie,o={})=>c.givre(P,r,Object.assign({life:vie,age:vie*.36},o));

 // la cible est prise dans la glace : cage de 6 pics penchés vers elle, déjà formée ; sceau en flocon au sol (contour sombre)
 function cage(c,x,big,o={}){
  const P=c.versCam(c.sol(x),.15),sc=big?1.2:1,vie=o.vie||1300;
  givrePlein(c,P,(big?2.7:2.3),vie,{gr:1});
  c.onde(P,.8,(big?2.6:2.2),{life:520});
  if(o.pics!==false){
   const Pc=c.versCam(c.sol(x),.55);   // pics de la cage ×1,3, avancés de 0,4 vers la caméra (moins cachés par le corps)
   c.pics(Pc,c.n2(4,6),1.2*sc,{haut:(big?3.4:3)*1.3,penche:.58,life:vie*.95,larg:1.25,etal:0,vite:60});
   c.pics(Pc,c.n2(2,3),2*sc,{haut:1.5*1.3,penche:.25,life:vie*.85,de:.5,etal:0,vite:60});
  }
  c.brume({x:P.x,y:.6,z:P.z},2,{gr:1,w:2,h:1.4,a:.5,life:1100});
  c.brise({x:P.x,y:1.2,z:P.z},1.2*sc,{givre:false,brume:false,n:c.n2(4,7)});
 }

 EauMoteur.dragon('givrelame',{
  pal:6,

  /* Éclats de givre : une gerbe d'éclats en éventail part de son cou (3 tirs, 5 éclats), se plante dans la cible
     et y laisse du givre */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;
   await J.faceTo(u,J.upos(t));u.m.fly=1;await J.pose(u,{b:-.45},170);J.pose(u,{b:.2},90);
   const rt=droite(c);
   for(let i=0;i<3;i++){
    const a=J.wp(u,2.2+(i-1)*.35).add(c.V(0,0,(i-1)*.5)),b=J.wp(t,1.2+(i-1)*.2);
    c.brume(a,1,{gr:1,w:.8,h:.7,a:.5,life:500});
    // éclats de côté (au 2e tir, en même temps que le 1er en vol) : l'éventail de l'icône, 5 éclats en tout
    if(i===1&&!c.low())[-1,1].forEach(s=>{const bs={x:b.x+rt.x*s*1.5,y:b.y+.6*s,z:b.z+rt.z*s*1.5};
     c.tirEclat(a,bs,230,{sc:1.6,pal:6,L:0}).then(()=>{if(J.V())c.brise(bs,.6,{n:2,brume:false,givre:false})},()=>{})});
    const f=c.tirEclat(a,b,230,{sc:2.2,pal:6});
    f.then(()=>{
     if(!i)ap();   // dégâts d'abord : le visuel ne peut pas les retenir
     try{
      if(!J.V())return;
      c.brise(b,.85,{n:c.n2(3,5),brume:false,givre:false});c.cristal(b,.8,{life:300});
      if(!i){const S=c.versCam(c.sol(t),.2);givrePlein(c,S,1.8,1100);c.pics(S,c.n2(3,5),.8,{haut:1.9,penche:.15,life:700,etal:0,vite:14})}
     }catch(e){}
    },()=>{if(!i)ap()});
    await J.wait(80);
   }
   await J.wait(200);
  },

  /* Prison de glace : une ligne de pics court au sol et touche la cible juste avant les dégâts ; aux dégâts une cage de
     6 pics inclinés se referme sur elle, sur un sceau-flocon de givre (rappel de l'icône) */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const cPos=ab.t==='enemy'&&t&&!t.dead?J.wp(t,1.0):J.center(u);
   const restore=c.mood('#5ac8e8',.55,.5);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   try{
    await J.faceTo(u,cPos);
    const st=J.upos(u).clone();
    J.jaw(u,1);J.pose(u,{b:-.35,r:-1.1,l:1.1},200);
    c.souffle(()=>J.mouthP(u),()=>({x:cPos.x,y:.4,z:cPos.z}),360,{vit:16,cone:.15,large:.7});
    // la ligne de pics : du pied de Givrelame jusqu'au bord de la cage. Elle part dès maintenant (pendant l'attente de
    // 160 ms) et la parcourt en 190 ms : elle touche la cible ≈ 90 ms AVANT les dégâts (160 + 117 ms, p=.2976 en easeOut)
    const lignes=fs.map(x=>{const S=J.upos(x);const dx=S.x-st.x,dz=S.z-st.z,L=Math.hypot(dx,dz)||1;return{x,dx,dz,L,n:0}});
    const NP=c.low()?5:8;
    J.tw(190,p=>{
     if(!hit)lignes.forEach(o=>{const want=Math.floor(p*NP);
      while(o.n<want){o.n++;const f=(o.n/NP)*(1-1.3/o.L),Q={x:st.x+o.dx*f,z:st.z+o.dz*f};
       c.pics(Q,2,.3,{haut:1.4+f*1.6,penche:-.15,life:620,vite:30,etal:0,larg:1.3});givrePlein(c,Q,1.1,900);
       c.gouttes({x:Q.x,y:.3,z:Q.z},1,{pal:3,sp:2,up:3,grav:10,taille:.7,life:350})}});
    },J.lin);
    await J.wait(160);
    J.pose(u,{b:.45,r:1.3,l:-1.3},260);
    await J.tw(720,p=>{
     if(p>=.2976&&!hit){
      J.shake(big?580:420);doHit();
      fs.forEach(x=>cage(c,x,big));
     }
    },J.easeOut);
    await J.tw(220,()=>{},J.easeOut);
   }finally{doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Ère glaciaire (cinématique courte) : souffle glacé et neige sur tout le camp adverse ; une tornade de neige et
     d'éclats monte autour de chaque adversaire pendant que la forêt de pics pousse ; aux dégâts la tornade s'arrête net,
     la forêt est déjà là et la glace éclate */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const tgt=ab.t==='enemy'&&t&&!t.dead?J.wp(t,0):J.center(u);
   const restore=c.mood('#2a6fa0',.4,.36);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const tour=[];
   try{
    await J.faceTo(u,tgt);
    await J.pose(u,{b:-.42,r:-1.1,l:-1.1},260);
    J.jaw(u,1);
    const st=J.upos(u).clone(),Z=c.zone(fs);
    // phase 1 (380) : souffle glacé vers le camp adverse, le givre court au sol, la neige tombe sur toute la zone
    c.souffle(()=>J.mouthP(u),()=>({x:tgt.x,y:1,z:tgt.z}),700,{vit:15,cone:.3,large:1.1});
    c.pluie({cx:Z.cx,cz:Z.cz,rx:Z.rx*1.3,rz:Z.rz*1.2},1500,{pal:3,dens:c.n2(14,22),vit:5,haut:7,taille:.55,a:.95,flocs:false,vent:[J.side(u)*-3,0]});
    let ng=0,ruban=false;const NG=c.low()?4:7;
    await J.tw(380,p=>{
     const want=Math.floor(p*NG);while(ng<want){ng++;const f=ng/NG;givrePlein(c,{x:st.x+(Z.cx-st.x)*f,z:st.z+(Z.cz-st.z)*f},1.6+f,1800)}
     // ≈ 400 ms avant les dégâts (40 ms avant la fin de cette phase en easeOut : p ≈ .99) : un ruban de neige en spirale
     // s'enroule et monte autour de chaque ennemi, éteint net aux dégâts
     if(!ruban&&p>=.988){ruban=true;fs.forEach(x=>{const F=c.versCam(c.sol(x),.9);let lt=0;
      tour.push(c.add({k:0,pal:3,w:1.05,h:2.3,life:1e7,fin:0,fout:0,a:.95,f:(q)=>{const tt=q.age/1000,a=tt*10.5,y=.4+tt*7.5,r=1.75*(1-Math.min(.35,tt*.8));
       q.x=F.x+Math.cos(a)*r;q.z=F.z+Math.sin(a)*r*.8;q.y=Math.min(4.6,y);q.dx=-Math.sin(a);q.dz=Math.cos(a)*.8;q.dy=.55;
       const now=performance.now();if(now-lt>=(c.low()?200:120)){lt=now;c.add({opt:1,k:3,gr:1,pal:3,x:q.x,y:q.y,z:q.z,vy:.2,w:.8,h:.6,gw:.6,gh:.5,life:260,fin:.1,fout:.7,a:.55})}}}))})}
    },J.easeOut);
    fs.forEach(x=>givrePlein(c,c.sol(x),big?2.4:2,1600));
    // phase 2 (360) : tornade de neige et d'éclats autour de chaque adversaire ; la forêt de pics pousse et est
    // complète AU moment des dégâts (le ralenti de l'ultime n'a plus rien à faire pousser)
    J.shake(240);
    fs.forEach((x,j)=>{const S=c.versCam(c.sol(x),-.2),F=c.versCam(c.sol(x),1.25);   // forêt de pics reculée de 0,3 : dégage les plaques de PV
     // la forêt de pics pousse à la fin de la tornade (de 150 à 330 ms) : complète aux dégâts (360 ms)
     c.add({k:-1,life:220,f:(q)=>{if(q.age>=150&&!q.fait){q.fait=1;c.pics(S,c.n2(4,6),1.25*(big?1.1:1),{haut:big?3.4:3,penche:.45,life:1250,vite:1250/180,etal:20,larg:1.2})}}});
     // la tornade : entonnoir de neige blanc-bleu qui tourne, plus large en haut (contour sombre), devant la cible
     tour.push(c.add({k:9,pal:3,x:F.x,y:0,z:F.z,w:big?3.3:2.9,h:.2,life:1e7,fin:0,fout:0,a:.72,L:j?0:.4,f:(q)=>{q.h=(big?5.6:5)*Math.min(1,q.age/220)}}));
     for(let i=0;i<c.n2(3,5);i++){const a0=i/6*6.283,h0=R(.3,2.6);
      tour.push(c.add({k:11,pal:6,w:.42,h:1.4,life:1e7,fin:0,fout:0,a:1,opt:i>4?1:0,f:(q)=>{const tt=Math.min(1,q.age/360),a=a0+q.age/1000*9,r=2.2*(1-tt*.45);q.x=S.x+Math.cos(a)*r;q.z=S.z+Math.sin(a)*r;q.y=h0+tt*1.2;q.dx=-Math.sin(a);q.dz=Math.cos(a);q.dy=.25}}))}
     // neige qui monte en spirale dans la tornade
     for(let i=0;i<c.n2(4,6);i++){const a0=R(0,6.283),h0=R(0,1.5),r0=R(1.2,2);
      tour.push(c.add({k:5,pal:3,w:.14,h:.42,life:1e7,fin:0,fout:0,a:1,opt:1,f:(q)=>{const a=a0+q.age/1000*10,y=h0+q.age/1000*6.5,r=r0*(.55+.3*Math.min(1,y/4));q.x=F.x+Math.cos(a)*r;q.z=F.z+Math.sin(a)*r;q.y=y;q.dx=-Math.sin(a);q.dz=Math.cos(a);q.dy=.6}}))}
     for(let i=0;i<c.n2(1,2);i++){const a0=i*3.1;
      tour.push(c.add({k:3,gr:1,w:2.6,h:2,life:1e7,fin:.15,fout:0,a:.5,opt:1,f:(q)=>{const a=a0+q.age/1000*6,r=1.5;q.x=S.x+Math.cos(a)*r;q.z=S.z+Math.sin(a)*r;q.y=1.2}}))}
    });
    await J.tw(360,()=>{},J.easeIn);
    // dégâts : la tornade s'arrête net, la glace se referme et éclate
    for(const q of tour)if(q)q.life=q.age+1;
    J.shake(big?800:580);
    doHit();fs.forEach(x=>J.hopU(x,big?1.05:.78,420));
    fs.forEach(x=>cage(c,x,big,{vie:1000,pics:false}));
    await J.tw(380,()=>{},J.easeOut);
   }finally{doHit();J.jaw(u,0);m.fly=0;m.inner.position.y=0;for(const q of tour)if(q)q.life=Math.min(q.life,q.age+1);restore()}
  },

  /* Ère glaciaire (cinématique longue) : sceau de givre sous elle, sept éclats tournent et montent (orbitals 1400 lin) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone(),c0=J.wp(u,1.2);
   c.givre({x:P.x,z:P.z},3.4,{gr:1,life:1700});
   c.brume({x:P.x,y:.4,z:P.z},3,{gr:1,w:2.2,h:1.4,a:.45,life:1500});
   const n=7,E=[];
   for(let i=0;i<n;i++)E.push(c.add({k:11,w:.34,h:1.1,life:1450,fin:.05,fout:.05,a:1,L:i?0:.3}));
   await J.tw(1400,p=>{
    E.forEach((q,i)=>{if(!q)return;const a=p*3*Math.PI*2+i*Math.PI*2/n,r=3.2*(1-p*.7);
     q.x=c0.x+Math.cos(a)*r;q.y=c0.y+1.6*p+Math.sin(a*2+i)*.2;q.z=c0.z+Math.sin(a)*r;q.dx=-Math.sin(a);q.dy=.3;q.dz=Math.cos(a);q.w=.34*Math.min(1,p*5);q.h=1.1*Math.min(1,p*5)});
    if(Math.random()<(c.low()?.2:.45)){const q=E[Math.floor(Math.random()*n)];if(q)c.brume({x:q.x,y:q.y,z:q.z},1,{gr:1,w:.6,h:.5,a:.45,life:400,vy:0})}
   },J.lin);
   E.forEach(q=>{if(!q)return;q.life=q.age+1;c.brise({x:q.x,y:q.y,z:q.z},.45,{n:3,brume:false,givre:false})});
  },

  /* Ère glaciaire (cinématique longue, final) : pics sous chaque adversaire, neige, 800 ms */
  fin:async(u,t,ap,c)=>{
   const J=c.jeu,fs=J.foes(u),Z=c.zone(fs);
   fs.forEach(x=>{const S=c.versCam(c.sol(x),.15);c.pics(S,c.n2(4,6),.9,{haut:2.2,penche:.35,life:1000,vite:8});givrePlein(c,S,2,1200)});
   if(Z)c.pluie({cx:Z.cx,cz:Z.cz,rx:Z.rx*1.3,rz:Z.rz*1.2},700,{pal:3,dens:70,vit:5,haut:7,taille:.45,flocs:false});
   await J.wait(800);
  },

  /* Lame Boréale : 3 à 5 lames de glace en croissant tournent en spirale autour de la cible et se resserrent jusqu'aux
     dégâts (la tornade de lames de l'icône) ; aux dégâts elles s'éteignent net, la glace éclate et un anneau de givre
     bleu foncé marque la cible au sol. Pas de flash ajouté (le blanc noyait la glace). */
  special2:async(u,t,ap,c)=>{
   const J=c.jeu;let hit=false;const lames=[];let pilote=null;
   const restore=c.mood('#3a8fb0',.62,.58);
   try{
    await J.faceTo(u,J.upos(t));
    const S=c.versCam(c.sol(t),.9),yb=Math.max(1,J.wp(t,1.1).y),NL=c.n2(3,5);
    for(let i=0;i<NL;i++)lames.push(c.add({k:11,pal:6,x:S.x,y:yb,z:S.z,w:.1,h:.1,life:1e7,fin:0,fout:0,a:1,L:i?0:.5}));
    // pilote : 180 ms de jeu (pose 110 + vol 70) pour se resserrer de 3 m à 1,1 m en tournant
    let lt=0;
    pilote=c.add({k:-1,life:1e7,f:(q)=>{const e=Math.min(1,q.age/180),now=performance.now();
     lames.forEach((l,i)=>{if(!l)return;const a=i/NL*6.283+e*6.5,r=3-1.9*e;
      l.x=S.x+Math.cos(a)*r;l.z=S.z+Math.sin(a)*r*.75;l.y=yb*(.55+.5*e)+(i%2?.35:-.2);
      l.dx=-Math.sin(a);l.dz=Math.cos(a)*.75;l.dy=.45;l.w=.82*(.4+.6*Math.min(1,e*3));l.h=2.4*(.4+.6*Math.min(1,e*3));
      if(now-lt>=(c.low()?60:30)){c.add({opt:1,k:5,pal:3,x:l.x,y:l.y,z:l.z,vx:Math.sin(a)*2+rs(),vy:R(-.5,.8),vz:-Math.cos(a)*2+rs(),up:-3,w:.1,h:.3,life:300,fin:.05,fout:.5});
       if(i%2===0)c.add({opt:1,k:3,gr:1,x:l.x,y:l.y,z:l.z,vy:.2,w:.6,h:.5,gw:.8,gh:.6,life:320,fin:.1,fout:.7,a:.5})}});
     if(now-lt>=(c.low()?60:30))lt=now}});
    await J.pose(u,{b:-.2},110);J.jaw(u,1);J.pose(u,{b:.25},70);
    const b=J.wp(t,1.2),M=J.mouthP(u);
    c.souffle(M,b,200,{vit:24,cone:.1,large:.6});
    await c.tirEclat(M,b,70,{sc:1.9,L:.6,pal:6});
    // dégâts : les lames s'éteignent net, la glace éclate, l'anneau de givre se pose déjà formé
    for(const l of lames)if(l)l.life=l.age+1;if(pilote)pilote.life=pilote.age+1;
    hit=true;J.shake(140);ap();
    const Sg=c.versCam(c.sol(t),.3);
    givrePlein(c,Sg,2.1,1200,{gr:1,pal:1});
    c.onde(Sg,.9,2.5,{life:560});
    c.brise(c.versCam(b,1.1),1.15,{givre:false,n:c.n2(6,10)});
    c.cristal(b,1,{life:260,f:(q,ph)=>{q.w=q.h=1+ph*1.6}});
    // reste d'aurore : quelques flocons vert d'eau qui montent (pas de seconde tornade : elle est finie)
    for(let i=0;i<c.n2(3,6);i++){const a0=i/6*6.283;
     c.add({k:5,pal:i%2?4:3,w:.13,h:.4,life:520,fin:.08,fout:.5,a:1,opt:1,f:(q,ph)=>{const a=a0+ph*6,r=1.2;q.x=S.x+Math.cos(a)*r;q.z=S.z+Math.sin(a)*r;q.y=.4+ph*2.6;q.dx=-Math.sin(a);q.dz=Math.cos(a);q.dy=.8}})}
    await J.wait(170);J.jaw(u,0);
   }finally{for(const l of lames)if(l)l.life=Math.min(l.life,l.age+1);if(pilote)pilote.life=Math.min(pilote.life,pilote.age+1);if(!hit)ap();restore()}
  }
 });
})();

/* ===== eau_bruine.js ===== */
/* Bruine (dragonnet de pluie, soigneur) : vraie pluie et vraies gouttes pour ses attaques, par EauMoteur.
   Teinte gris-bleu pluie (pal 2) pour les nuages ; gouttes claires turquoise (pal 0) et blanc-bleu (pal 3) ;
   vert d'eau (pal 4) pour tout ce qui soigne (flaques douces, bulles qui montent lentement).
   Ses soins ne ressemblent jamais à une attaque : pluie fine et claire, rien qui frappe, montée lente.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Goutte (basic)          : A.proj (faceTo, pose 150, vol de 340 ms, dégâts à l'arrivée)
     - Averse (special)        : cinematiques.js benedictionAstrale (pose 200, tw 600 easeOut, dégâts à p>.35, pose 160)
     - Mousson (ult, court)    : benedictionAstrale (même minutage, big)
     - Mousson (ult, cinéma)   : SIG.bruine charge (rainFx 1200 + 420 ms) ; le final d'origine (arc-en-ciel) est gardé */
(()=>{
 if(!window.EauMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 const K0=EauMoteur.kit(0),K3=EauMoteur.kit(3),K4=EauMoteur.kit(4);
 const alliés=(J,u)=>{const al=(J.allies?J.allies(u):[u]).filter(x=>x&&!x.dead);return al.length?al:[u]};

 // nuage de pluie au-dessus d'un point : ventre gris-bleu sombre (pal 13), dessus en « choux » gris-bleu moyen (pal 12),
 // dont le liseré sombre détache le nuage du sable clair et de l'éclair blanc du jeu ; o.fin court = déjà là au soin
 function nuage(c,P,y,larg,vie,o={}){
  const n=c.n2(o.n?Math.ceil(o.n/2):3,o.n||5),res=[],ret=o.retard||0,vx=o.vx||0,vz=o.vz||0,fi=o.fin===undefined?.2:o.fin,et=o.fin===undefined?150:30;
  res.push(c.add({k:3,pal:13,x:P.x,y:y-.3,z:P.z+.15,vx,vz,w:larg*1.05,h:larg*.4,life:vie,fin:fi,fout:.3,a:(o.a||1)*.95,age:-ret}));
  for(let i=0;i<n;i++){const f=(i/(n-1||1)-.5)*larg*.85;
   res.push(c.add({k:10,pal:13,x:P.x+f+rs()*.2,y:y-.15+R(-.08,.08),z:P.z+.1+rs()*.3,vx,vz,w:larg*.42*R(.85,1.15),h:larg*.32*R(.85,1.1),gw:.12,gh:.06,life:vie*R(.95,1.05),fin:fi,fout:.3,a:(o.a||1),age:-ret-R(0,et)}));
  }
  for(let i=0;i<Math.max(2,n-1);i++){const m=Math.max(2,n-1),f=(i/(m-1)-.5)*larg*.6,hy=(1-Math.abs(f)/(larg*.4))*larg*.1;
   res.push(c.add({k:10,pal:12,x:P.x+f+rs()*.2,y:y+larg*.14+hy,z:P.z-.05+rs()*.3,vx,vz,w:larg*.46*R(.85,1.15),h:larg*.38*R(.85,1.1),gw:.12,gh:.08,life:vie*R(.95,1.05),fin:fi,fout:.3,a:(o.a||1),age:-ret-R(0,et)}));
  }
  res.push(c.add({k:3,pal:12,x:P.x,y:y+larg*.12,z:P.z-.1,vx,vz,w:larg*.9,h:larg*.35,life:vie,fin:fi,fout:.3,a:(o.a||1)*.55,age:-ret-30}));
  return res;
 }
 // hauteur d'un nuage au-dessus d'un allié (plus haut pour les grands), et sa place : avancé vers la caméra pour rester
 // au-dessus de SA tête (sinon la perspective le pose sur la rangée du fond)
 const ciel=(c,x)=>{const J=c.jeu,S=c.sol(x),F=c.versCam(S,.55);return{x:F.x,z:F.z,y:Math.max(2.9,J.wp(x,2.35).y)+.4}};   // +0,4 : dégage les textes de statut
 // soin doux sur un allié : flaque claire, anneau lent, bulles et gouttes vertes qui remontent lentement
 function soin(c,x,big){
  const S=c.sol(x);
  K4.flaque(S,big?1.4:1.1,{life:big?1500:1200,a:.6});
  K4.onde(S,.3,big?1.7:1.3,{life:big?1100:900,a:.8});
  K4.bulles({x:S.x,y:.35,z:S.z},c.n2(2,big?4:3),{etale:1,vy:.45,vie:1.4,extra:{pal:4,a:.85}});
  for(let i=0;i<c.n2(1,big?3:2);i++)c.add({k:5,pal:4,x:S.x+rs()*1.1,y:.25,z:S.z+rs()*1.1,vy:R(.8,1.2),w:.12,h:.4,life:R(900,1200),age:-R(0,200),fin:.25,fout:.45,a:.9,opt:1});
  if(big)K3.brume({x:S.x,y:.5,z:S.z},1,{w:1.8,h:1,a:.35,vy:.25,life:1200});
 }

 EauMoteur.dragon('bruine',{
  pal:2,

  /* Goutte : une grosse goutte claire file vers la cible et éclate en couronne ; une gouttelette verte tombe doucement
     sur l'allié le plus blessé (le soin de 8 %) */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;
   await J.faceTo(u,J.upos(t));await J.pose(u,{b:-.3},150);J.jaw(u,1);J.pose(u,{b:.25},90);
   // l'allié soigné : même choix que le jeu (le plus blessé), calculé avant les dégâts, sans rien changer
   const al=alliés(J,u);let w=null;al.forEach(x=>{if(!w||x.hp/x.max<w.hp/w.max)w=x});
   const a=J.mouthP(u),to=J.wp(t,1.2);
   K0.brume(a,1,{w:.8,h:.7,a:.4,life:500});
   await K0.tir(a,to,340,{sc:1.15,arc:.5});
   J.jaw(u,0);J.shake(180);ap();
   if(!J.V())return;
   const S=c.versCam(c.sol(t),.3);
   K0.impact(S,1.05,{ecumePal:3});
   K0.gouttes({x:to.x,y:to.y,z:to.z},c.n2(4,8),{sp:3.5,up:3,grav:12,taille:1.1,life:550});
   if(w&&w.m){const P=J.wp(w,1),H=P.y+2.6;
    // gouttelette verte qui descend lentement, puis petite flaque et bulles douces (départs retardés : pas de setTimeout)
    c.add({k:1,pal:4,x:P.x,y:H,z:P.z,vy:-3.6,w:.42,h:.42,life:650,fin:.15,fout:.15,a:.95,L:.2});
    c.add({k:0,pal:4,x:P.x,y:H+.5,z:P.z,vy:-3.6,dx:0,dy:1,dz:0,w:.3,h:.9,life:600,fin:.15,fout:.3,a:.6,opt:1});
    const Sw=c.sol(w);
    K4.onde(Sw,.2,1.1,{life:800,a:.8,age:-560});
    K4.flaque(Sw,.9,{life:1000,a:.55,age:-560});
    K4.bulles({x:Sw.x,y:.4,z:Sw.z},c.n2(1,3),{etale:.8,vy:.45,vie:1.3,etal:150,extra:{pal:4,a:.85,age:-600}});
   }
  },

  /* Averse : un petit nuage gris-bleu se forme TOUT DE SUITE au-dessus de chaque allié et y verse une pluie fine et
     claire, qui tombe déjà au moment du soin ; au soin, une flaque verte s'ouvre à ses pieds et des gouttes remontent */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,al=alliés(J,u);
   let done=false;const doHit=()=>{if(!done){done=true;ap()}};
   try{
    al.forEach(x=>{const C=ciel(c,x);
     nuage(c,C,C.y,2.5*1.3,1500,{n:4,fin:.05});
     K0.pluie({cx:C.x,cz:C.z,rx:.8,rz:.55},1150,{dens:c.n2(18,30),vit:11,haut:C.y-.35,taille:2.5,a:.9});
    });
    await J.pose(u,{r:-.5,l:-.5,b:-.28},200);
    await J.tw(600,p=>{
     if(p>.35&&!done){doHit();al.forEach(x=>soin(c,x,false))}
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},160);
   }finally{doHit();J.pose(u,{r:0,l:0,b:0},100)}
  },

  /* Mousson : un banc de nuages d'orage gris-bleu (dessous sombre) se forme tout de suite au-dessus de CHAQUE allié,
     rangées avant et arrière, et déverse des rideaux de pluie claire ; au soin la mer monte doucement sous chacun
     (flaques, ondes, brume) et des gouttes vertes remontent (RÉGÉN) */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,al=alliés(J,u),Z=c.zone(al);
   const restore=c.mood('#5f7f9f',.72,.65);   // ciel d'orage léger, rétabli dans finally
   let done=false;const doHit=()=>{if(!done){done=true;ap()}};
   try{
    const vx=-J.side(u)*.5;
    al.forEach(x=>{const C=ciel(c,x);
     nuage(c,C,C.y+.25,3*1.3,1650,{n:c.n2(3,5),vx,fin:.05});
     c.pluie({cx:C.x,cz:C.z,rx:1,rz:.65},1250,{dens:c.n2(20,34),vit:13,haut:C.y,taille:3.1,vent:[vx*2,0],a:.9});
    });
    if(Z)K0.pluie({cx:Z.cx,cz:Z.cz,rx:Z.rx*.9,rz:Z.rz*.9},1000,{dens:c.n2(10,18),vit:13,haut:3.8,taille:2.5,vent:[vx*2,0],a:.9});
    await J.pose(u,{r:-.5,l:-.5,b:-.28},200);
    await J.tw(600,p=>{
     if(p>.35&&!done){doHit();
      al.forEach(x=>soin(c,x,true));
      if(Z)K0.onde({x:Z.cx,z:Z.cz},1,Math.max(Z.rx,Z.rz)*1.3,{life:1000,a:.7});
     }
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},160);
   }finally{doHit();J.pose(u,{r:0,l:0,b:0},100);restore()}
  },

  /* Mousson (cinématique longue, montée) : les nuages s'amoncellent au-dessus de son camp et la pluie commence
     (1200 + 420 ms comme rainFx d'origine) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,al=alliés(J,u),Z=c.zone(al)||{cx:J.upos(u).x,cz:J.upos(u).z,rx:3,rz:2.5};
   const vx=-J.side(u)*.5;
   for(let i=0;i<c.n2(2,4);i++)nuage(c,{x:Z.cx+(i-1.5)*Z.rx*.6,z:Z.cz-.5+rs()*.8},4+R(-.2,.3),Z.rx*.8,1900,{n:4,vx,retard:i*220});
   const P=J.upos(u).clone();
   K0.onde({x:P.x,z:P.z},.4,2.4,{life:900});
   // plan rapproché de la cinématique : un nuage bas juste au-dessus de Bruine et une averse serrée autour d'elle
   nuage(c,{x:P.x,z:P.z},3.1,2.6,1700,{n:4,retard:150});
   K4.flaque({x:P.x,z:P.z},1.4,{life:1600,a:.55});
   await J.wait(500);
   K0.pluie({x:P.x,z:P.z},1050,{rx:1.6,rz:1.3,dens:c.n2(18,32),vit:10,haut:2.9,taille:1.7,a:.95});
   c.pluie({cx:Z.cx,cz:Z.cz,rx:Z.rx,rz:Z.rz},1000,{dens:c.n2(30,55),vit:13,haut:3.8,taille:1.9,vent:[vx*2,0],a:.95});
   await J.wait(400);
   al.forEach(x=>K4.flaque(c.sol(x),.9,{life:900,a:.45}));
   await J.wait(720);
  }
 });
})();

/* ===== eau_abysse.js ===== */
/* Abysse (dragon des grandes profondeurs, peau bleu nuit, lignes et taches bioluminescentes cyan, leurres de poisson-
   lanterne, dard au bout de la queue ; prédateur qui se soigne en mordant) : vraie eau des abysses, par EauMoteur.
   Teinte bleu abysse (pal 1) pour l'eau noire, turquoise (pal 0) pour la lumière cyan : crocs, ventouses, taches.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Morsure abyssale (basic) : A.bite (runTo 340, pose 130, élan 90 easeIn, dégâts, retour 140)
     - Étreinte (special)       : cinematiques.js pluieAcideMarine (faceTo, pose 240, tw 360 easeOut, tw 680 easeIn dégâts à p>=.28, tw 280 easeOut)
     - Gouffre (ult, court)     : cinematiques.js delugeAbyssal (faceTo, pose 260, tw 520 easeOut, dégâts, tw 560 easeOut)
     - Gouffre (cinéma)         : SIG.abysse charge (tourbillon sur la cible 1500 lin) / fin (700 ms)
   Pas de 3e attaque (capacites3.js n'en donne pas à Abysse). */
(()=>{
 if(!window.EauMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 function droite(c){try{const e=c.jeu.T3().camera.matrixWorld.elements;const l=Math.hypot(e[0],e[2])||1;return{x:e[0]/l,z:e[2]/l}}catch(e){return{x:1,z:0}}}
 // couronne de crocs courbes (forme 15 du moteur) : bleu nuit à pointe cyan (pal 9), penchés et recourbés vers la cible ;
 // ils poussent en 70 ms et s'éteignent net « vie » ms plus tard, comptées en temps RÉEL (le ralenti du jeu ne les
 // fait pas traîner)
 function crocs(c,S,n,r,H,o={}){
  const rt=droite(c),t0=performance.now(),vie=o.vie||300,res=[],de=R(0,6.283);
  for(let i=0;i<n;i++){const a=de+i/n*6.283+R(-.15,.15),cx=Math.cos(a),cz=Math.sin(a),h=H*R(.8,1.15),pk=o.penche===undefined?.45:o.penche;
   const gauche=(cx*rt.x+cz*rt.z)<0;
   res.push(c.add({k:15,gr:gauche?0:1,pal:9,x:S.x+cx*r,y:0,z:S.z+cz*r,dx:-cx*pk,dy:1,dz:-cz*pk,w:.05,h:.05,life:1e7,fin:0,fout:0,a:1,L:i?0:.35,
    f:(q)=>{const e=performance.now()-t0;if(e>vie){q.life=q.age+1;return}const k=Math.min(1,e/70);q.h=h*k;q.w=h*.34*k}}));
  }
  return res;
 }
 // la vie volée revient doucement à Abysse : quelques lueurs cyan qui flottent jusqu'à lui (rien d'agressif)
 function sangsue(c,u,de,n){
  const J=c.jeu;
  for(let i=0;i<n;i++){const o={x:de.x+rs()*.8,y:de.y+rs()*.6,z:de.z+rs()*.8},dl=i*90;
   c.add({k:1,gr:1,pal:0,x:o.x,y:o.y,z:o.z,w:.26,h:.26,life:900,age:-dl,fin:.2,fout:.35,a:.85,opt:1,
    f:(q,ph)=>{if(q.age<0)return;const P=J.wp(u,1.2),e=ph*ph*(3-2*ph);q.x=o.x+(P.x-o.x)*e;q.y=o.y+(P.y-o.y)*e+Math.sin(ph*Math.PI)*1.1;q.z=o.z+(P.z-o.z)*e}})}
 }

 EauMoteur.dragon('abysse',{
  pal:1,

  /* Morsure abyssale : il fonce dans un sillage d'eau noire ; des mâchoires d'eau à crocs cyan lumineux se referment
     sur la cible */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;let hit=false;const crocs=[];
   try{
    c.emettre(340,()=>{if(Math.random()<(c.low()?.35:.7)){const P=J.upos(u);
     c.add({k:4,x:P.x+rs()*.6,y:.034,z:P.z+rs()*.6,w:1.3,h:1.1,dx:rs(),dz:rs(),life:500,fin:.1,fout:.6,a:.6,opt:1});
     c.bulles({x:P.x,y:.4,z:P.z},1,{etale:.8,vy:1.2,vie:.6,extra:{pal:0}})}});
    await J.runTo(u,J.near(u,t,2.9),340);
    // la mâchoire : deux rangées de crocs face caméra, ouvertes au-dessus et au-dessous de la cible, posées devant elle
    const W0=J.wp(t,1.05),Wc=c.versCam(W0,1.1),W={x:Wc.x,y:W0.y,z:Wc.z},rt=droite(c),N=c.n2(4,6),ouv=1.5;
    for(let r=0;r<2;r++)for(let i=0;i<N;i++){const s=(i/(N-1))*2-1,haut=r===0;
     const x0=W.x+rt.x*s*1.3,z0=W.z+rt.z*s*1.3,yb=Math.max(.55,W.y-ouv*.8),yh=Math.max(W.y+ouv*.85,yb+2.2),ym=(yb+yh)/2,y0=(haut?yh:yb)+(haut?-1:1)*.3*s*s,y1=ym+(haut?.3:-.3)+(haut?-1:1)*.15*s*s;
     // crocs courbes bleu nuit à pointe cyan (forme 15, comme l'ultime) : posés par la base, pointe vers la cible
     const hc=1.45*(1-.35*Math.abs(s)),ob=haut?hc*.5:-hc*.5;
     crocs.push(c.add({k:15,gr:s>0?1:0,pal:9,x:x0,y:y0+ob,z:z0,dx:-s*.25*rt.x,dy:haut?-1:1,dz:-s*.25*rt.z,w:hc*.4,h:hc,life:1e7,fin:0,fout:0,a:0,L:i===0&&r===0?.4:0,
      y0:y0+ob,y1:y1+ob,haut}))}
    // gueule d'eau noire derrière les crocs
    const gueule=c.add({k:3,pal:1,x:W.x,y:W.y,z:W.z,w:2.6,h:2.4,life:1e7,fin:0,fout:0,a:0});
    await Promise.all([J.pose(u,{b:-.35},130),J.tw(130,p=>{for(const q of crocs)if(q)q.a=Math.min(1,p*2.5);if(gueule)gueule.a=.45*p},J.lin)]);   // pose d'origine (130 ms)
    J.jaw(u,1);
    const a=J.upos(u).clone(),b=J.near(u,t,2.1);
    await J.tw(90,p=>{J.upos(u).lerpVectors(a,b,p);u.m.body.rotation.x=-.35+.95*p;
     for(const q of crocs)if(q)q.y=q.y0+(q.y1-q.y0)*p;
    },J.easeIn);
    for(const q of crocs)if(q)q.life=q.age+1;if(gueule)gueule.life=gueule.age+1;   // la mâchoire claque et disparaît net
    J.jaw(u,0);J.shake(170);hit=true;ap();
    // claquement : gouttes d'eau lumineuse, eau noire qui gicle, bulles cyan
    for(let i=0;i<c.n2(3,5);i++){const ang=R(0,6.283),v=R(3,5);
     c.add({k:5,pal:9,x:W.x,y:W.y,z:W.z,vx:Math.cos(ang)*v,vy:R(1,4),vz:Math.sin(ang)*v,up:-12,drag:.5,w:.2,h:.55,life:420,fin:.03,fout:.4,a:1,opt:1,sol:1,
      f:(q,ph,s)=>{q.vy+=q.up*s;q.x+=q.vx*s;q.y=Math.max(.05,q.y+q.vy*s);q.z+=q.vz*s;q.dx=q.vx;q.dy=q.vy;q.dz=q.vz}})}
    c.add({k:2,pal:1,x:W.x,y:W.y-.9,z:W.z,w:2.2,h:1.6,life:420,fin:.03,fout:.5,a:.9});
    c.gouttes(W,c.n2(5,9),{pal:1,sp:3.5,up:3.5,grav:12,taille:1.1,life:560});
    c.bulles({x:W.x,y:W.y-.4,z:W.z},c.n2(2,4),{etale:.8,vy:2,vie:.5,extra:{pal:0}});
    c.eclabousse(c.versCam(c.sol(t),.2),.8,{n:c.n2(2,4),flaque:false});
    sangsue(c,u,W,c.n2(2,3));
    await J.tw(140,p=>J.upos(u).lerpVectors(b,a,p));
   }finally{for(const q of crocs)if(q)q.life=Math.min(q.life,q.age+1);if(!hit)ap()}
  },

  /* Étreinte : une flaque d'eau noire s'ouvre sous la cible, un tentacule d'eau des abysses à ventouses cyan en jaillit,
     s'enroule autour d'elle et serre, puis replonge */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const cPos=ab.t==='enemy'&&t&&!t.dead?J.wp(t,0):J.center(u);
   const restore=c.mood('#082040',.4,.36);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const tent=[];   // un tentacule par cible : segments + ventouses
   try{
    await J.faceTo(u,cPos);
    J.pose(u,{b:-.45,r:-1.2,l:-1.2},240);J.jaw(u,1);
    const N=c.n2(8,12),sc=big?1.15:1;
    fs.forEach((x,j)=>{const S=c.versCam(c.sol(x),.1);
     const tz=Math.max(1,Math.min(1.6,(x.m&&x.m.size)||1));
     const o={S,x,tz,seg:[],ven:[],a0:R(0,6.283),sens:j%2?-1:1,
      flaque:c.add({k:4,pal:1,x:S.x,y:.034,z:S.z,w:.4,h:.4,life:1e7,fin:0,fout:0,a:.85}),
      tb:c.add({k:6,pal:1,x:S.x,y:.045,z:S.z,w:.4,h:.4,life:1e7,fin:0,fout:0,a:.9})};
     for(let i=0;i<N;i++){o.seg.push(c.add({k:0,pal:1,x:S.x,y:0,z:S.z,w:0,h:.1,life:1e7,fin:0,fout:0,a:.97}));
      if(i%2===1&&i<N-1)o.ven.push(c.add({k:1,gr:1,pal:0,x:S.x,y:0,z:S.z,w:0,h:0,life:1e7,fin:0,fout:0,a:1,i,L:i===1?.35:0}))}
     tent.push(o)});
    // place le tentacule : g = part sortie (0..1), Rr = rayon de l'étreinte, k = opacité
    const poser=(o,g,Rr,k,tt)=>{
     const Hm=3.6*sc*o.tz,tours=1.1;Rr*=o.tz;
     const pt=s=>{const a=o.a0+o.sens*(s*tours*6.283+tt);const r=Rr*(1-.3*s)*(s<.12?(.4+5*s):1)*(s>.78?1-(s-.78)*2.6:1);return{x:o.S.x+Math.cos(a)*r,y:.05+s*Hm,z:o.S.z+Math.sin(a)*r}};
     for(let i=0;i<N;i++){const q=o.seg[i];if(!q)continue;const s0=i/N,s1=(i+1)/N;
      if(s1>g+1e-3){q.w=0;continue}
      const A=pt(s0),B=pt(s1),dx=B.x-A.x,dy=B.y-A.y,dz=B.z-A.z,L=Math.hypot(dx,dy,dz)||.01;
      q.x=(A.x+B.x)/2;q.y=(A.y+B.y)/2;q.z=(A.z+B.z)/2;q.dx=dx;q.dy=dy;q.dz=dz;q.h=L*1.9;
      q.w=(1.3-.85*s0)*sc*o.tz*(i===Math.floor(g*N)-1?.75:1);q.a=.97*k}
     for(const v of o.ven){if(!v)continue;const s=(v.i+.5)/N;if(s>g){v.w=v.h=0;continue}
      const P=pt(s),dx=P.x-o.S.x,dz=P.z-o.S.z,l=Math.hypot(dx,dz)||1;
      v.x=P.x-dx/l*.25;v.y=P.y;v.z=P.z-dz/l*.25;v.w=v.h=(.46-.22*s)*sc*o.tz;v.a=k}
    };
    // phase 1 (360) : la flaque noire s'ouvre, la pointe du tentacule émerge
    await J.tw(360,p=>{
     tent.forEach(o=>{if(o.flaque)o.flaque.w=o.flaque.h=(.4+p*2.6)*sc;if(o.tb)o.tb.w=o.tb.h=(.4+p*2.2)*sc;poser(o,.22*p,1.9*sc,1,p*.5)});
     if(Math.random()<(c.low()?.2:.4)){const o=tent[Math.floor(Math.random()*tent.length)];if(o)c.bulles({x:o.S.x,y:.1,z:o.S.z},1,{etale:1.6,extra:{pal:0}})}
    },J.easeOut);
    J.shake(big?820:580);
    // phase 2 (680) : il jaillit, s'enroule (complet au moment des dégâts) puis serre
    await J.tw(680,p=>{
     const g=Math.min(1,.22+.78*Math.min(1,p/.28)),serre=p<.28?0:Math.min(1,(p-.28)/.3);
     tent.forEach(o=>poser(o,g,(1.9-.6*serre)*sc*(1+.06*Math.sin(p*40)*serre),1,.5+p*1.2));
     if(p>=.28&&!hit){doHit();
      tent.forEach(o=>{const x=o.x,W=J.wp(x,1.1);
       c.gouttes(W,c.n2(5,9),{pal:1,sp:3.2,up:3,grav:12,taille:1.1,life:600});
       c.add({k:2,pal:1,x:o.S.x,y:.02,z:o.S.z,w:2.6*sc,h:1.8*sc,life:520,fin:.03,fout:.5,a:.9});
       c.onde(o.S,.5,2.4*sc,{life:560,pal:0});
       c.bulles({x:o.S.x,y:.3,z:o.S.z},c.n2(2,4),{etale:1.2,vy:1.6,vie:.7,extra:{pal:0}})});
     }
     if(hit&&Math.random()<(c.low()?.12:.25)){const o=tent[Math.floor(Math.random()*tent.length)];if(o){const W=J.wp(o.x,R(.6,1.8));
      c.gouttes(W,1,{pal:1,sp:2.5,up:1.5,grav:12,taille:.9,life:420})}}
    },J.easeIn);
    // phase 3 (280) : il desserre et replonge dans la flaque
    await J.tw(280,p=>{
     tent.forEach(o=>{poser(o,1-p*.9,1.3*sc*(1+p*.4),1-p,1.7+p*.6);
      if(o.flaque)o.flaque.a=.85*(1-p);if(o.tb)o.tb.a=.9*(1-p)});
    },J.easeOut);
   }finally{doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);
    tent.forEach(o=>{[...o.seg,...o.ven,o.flaque,o.tb].forEach(q=>{if(q)q.life=Math.min(q.life,q.age+1)})});
    restore()}
  },

  /* Gouffre (cinématique courte) : un gouffre d'eau noire constellé de lueurs cyan s'ouvre sous la cible, puis une
     gueule de crocs lumineux surgit du fond et l'avale ; la vie volée remonte doucement vers Abysse */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const cPos=ab.t==='enemy'&&t&&!t.dead?J.wp(t,0):J.center(u);
   const restore=c.mood('#050d24',.3,.28);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const vivants=[];
   try{
    await J.faceTo(u,cPos);
    m.fly=1;J.pose(u,{b:-.45,r:-1.25,l:-1.25},260);J.jaw(u,1);
    const rad=big?3.3:2.7;
    const G=fs.map(x=>{const S=c.versCam(c.sol(x),.12);
     const o={x,S,
      nappe:c.add({k:4,pal:1,x:S.x,y:.033,z:S.z,w:.5,h:.5,life:1e7,fin:0,fout:0,a:.9}),
      tb:c.add({k:6,pal:1,x:S.x,y:.045,z:S.z,w:.5,h:.5,life:1e7,fin:0,fout:0,a:1,L:.4}),
      tb2:c.add({k:6,pal:0,x:S.x,y:.05,z:S.z,w:.4,h:.4,life:1e7,fin:0,fout:0,a:.55})};
     vivants.push(o.nappe,o.tb,o.tb2);return o});
    // lueurs bioluminescentes qui tournent en spirale vers le fond
    const lueur=o=>{const a0=R(0,6.283),r0=rad*R(.7,1.1),vie=R(600,900),sz=R(.28,.46);
     vivants.push(c.add({k:1,gr:0,pal:0,x:o.S.x,y:.15,z:o.S.z,w:sz,h:sz,life:vie,fin:.2,fout:.3,a:1,opt:1,
      f:(q,ph)=>{const a=a0+ph*5,r=r0*(1-ph*.9);q.x=o.S.x+Math.cos(a)*r;q.z=o.S.z+Math.sin(a)*r;q.y=.15+(1-ph)*.5}}))};
    let lt=0;
    await J.tw(520,p=>{
     m.inner.position.y=3.2*p;
     G.forEach(o=>{if(o.nappe)o.nappe.w=o.nappe.h=(.3+p)*rad*2.4;if(o.tb)o.tb.w=o.tb.h=(.2+p*.8)*rad*2;if(o.tb2)o.tb2.w=o.tb2.h=(.2+p*.8)*rad*1.1});
     const now=performance.now();if(now-lt>(c.low()?70:35)){lt=now;G.forEach(o=>{lueur(o);
      if(Math.random()<.5){const a=R(0,6.283),r=rad*R(.5,1);c.add({k:5,pal:1,x:o.S.x+Math.cos(a)*r,y:.3,z:o.S.z+Math.sin(a)*r,dx:-Math.sin(a),dy:-.2,dz:Math.cos(a),w:.14,h:.55,life:320,fin:.1,fout:.5,a:.9,opt:1})}})}
    },J.easeOut);
    // dégâts : la gueule des abysses surgit déjà formée (crocs courbes bleu nuit à pointe cyan) et se referme ;
    // un jet bleu nuit à cœur cyan, constellé de lueurs, jaillit du gouffre
    J.shake(big?1100:800);doHit();
    for(const q of vivants)if(q&&q.k===1)q.life=q.age+1;
    G.forEach(o=>{const S=o.S,F=c.versCam(S,.9),Hc=big?5.6:5;
     vivants.push(...crocs(c,S,c.n2(5,7),1.9*(big?1.1:1),big?3.2:2.8,{penche:.22,vie:300}));
     vivants.push(...crocs(c,c.versCam(S,.9),c.n2(2,3),1.1,1.7,{penche:.15,vie:300}));
     c.add({k:9,pal:9,x:F.x,y:0,z:F.z,w:2.1,h:Hc,life:640,fin:.01,fout:.45,a:.9,L:.4});
     for(let i=0;i<c.n2(3,6);i++){const a0=R(0,6.283),r0=R(.2,.6),v=R(3,6);
      c.add({k:1,pal:9,w:.3,h:.3,life:600,fin:.02,fout:.4,a:1,opt:1,f:(q,ph)=>{const a=a0+ph*6;q.x=F.x+Math.cos(a)*r0;q.z=F.z+Math.sin(a)*r0;q.y=.4+ph*v}})}
     c.add({k:2,pal:9,x:S.x,y:.02,z:S.z,w:3.4,h:2.6,life:560,fin:.01,fout:.5,a:.95});
     c.gouttes({x:S.x,y:1.4,z:S.z},c.n2(5,9),{pal:1,sp:4.5,up:5,grav:13,taille:1.2,life:650});
     c.bulles({x:S.x,y:.4,z:S.z},c.n2(3,5),{etale:1.4,vy:2.2,vie:.6,taille:1.3,extra:{pal:0}});
     c.onde(S,.6,rad*1.3,{life:650,pal:0});
     sangsue(c,u,J.wp(o.x,1.2),c.n2(3,5));
    });
    await J.tw(560,p=>{
     m.inner.position.y=3.2*(1-p);
     G.forEach(o=>{const k=1-p;if(o.nappe)o.nappe.a=.9*k;if(o.tb){o.tb.a=k;o.tb.w=o.tb.h=rad*2*(1-p*.6)}if(o.tb2){o.tb2.a=.55*k;o.tb2.w=o.tb2.h=rad*1.1*(1-p*.8)}});
     if(Math.random()<(c.low()?.25:.5)){const o=G[Math.floor(Math.random()*G.length)];if(o)c.gouttes({x:o.S.x+rs()*2,y:3.5,z:o.S.z+rs()*2},1,{pal:1,sp:.5,up:-2,grav:12,taille:1,life:450})}
    },J.easeOut);
   }finally{doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);for(const q of vivants)if(q)q.life=Math.min(q.life,q.age+1);restore()}
  },

  /* Gouffre (cinématique longue) : sous la cible, l'eau noire se met à tourner et des lueurs cyan montent en spirale
     (1500 ms comme le tourbillon d'origine) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,x=t&&!t.dead?t:c.fs[0];if(!x){await J.wait(1500);return}
   const S=c.versCam(c.sol(x),.12);
   c.add({k:7,pal:0,x:S.x,y:.05,z:S.z,w:7,h:7,life:2600,fin:.08,fout:.2,a:.8});
   c.add({k:4,pal:1,x:S.x,y:.033,z:S.z,w:5,h:4.6,life:1700,fin:.25,fout:.3,a:.8});
   c.tourbillon(S,1.9,{life:1600,gouttes:c.n2(4,8),tours:2,haut:1.2});
   const n=c.n2(9,16);
   for(let i=0;i<n;i++){const f=i/n,sz=R(.2,.34);
    c.add({k:1,gr:1,pal:0,x:S.x,y:0,z:S.z,w:sz,h:sz,life:1500,fin:.12,fout:.25,a:1,opt:i>8?1:0,
     f:(q,ph)=>{const ff=(f+ph*1.5)%1,a=ff*Math.PI*6+ph*8,r=1.4*(.4+ff);q.x=S.x+Math.cos(a)*r;q.y=ff*4;q.z=S.z+Math.sin(a)*r}})}
   // autour d'Abysse (cadré en gros plan pendant la montée) : ses leurres s'allument, l'eau noire monte à ses pieds
   const Pu=J.upos(u).clone();
   c.flaque({x:Pu.x,z:Pu.z},2.2,{life:1600,a:.75});
   for(let i=0;i<c.n2(5,9);i++){const a0=i/9*6.283,sz=R(.16,.28),h0=R(.2,1);
    c.add({k:1,gr:i%2,pal:0,x:Pu.x,y:0,z:Pu.z,w:sz,h:sz,life:1500,age:-i*60,fin:.15,fout:.3,a:1,opt:1,
     f:(q,ph)=>{const a=a0+ph*7,r=1.6*(1-ph*.5);q.x=Pu.x+Math.cos(a)*r;q.z=Pu.z+Math.sin(a)*r;q.y=h0+ph*2.6}})}
   await J.wait(1500);
  },

  /* Gouffre (cinématique longue, final) : la gueule se referme une seconde fois, l'eau noire retombe en dôme (700 ms) */
  fin:async(u,t,ap,c)=>{
   const J=c.jeu,x=t&&!t.dead?t:J.foes(u)[0];if(!x){await J.wait(700);return}
   const S=c.versCam(c.sol(x),.12);
   crocs(c,S,c.n2(5,7),1.3,2.6,{penche:.5,vie:450});
   c.add({k:2,pal:1,x:S.x,y:.02,z:S.z,w:4.2,h:3.6,life:800,fin:.05,fout:.45,a:.9,f:(q,ph)=>{const e=1-Math.pow(1-Math.min(1,ph*2),2);q.w=(2.6+1.8*e);q.h=(1.4+2.4*e)*(1-ph*.3)}});
   c.gouttes({x:S.x,y:1.2,z:S.z},c.n2(5,9),{pal:1,sp:4,up:5,grav:13,taille:1.1,life:650});
   c.bulles({x:S.x,y:.4,z:S.z},c.n2(3,5),{etale:1.4,vy:2,vie:.6,extra:{pal:0}});
   c.onde(S,.5,3,{life:700,pal:0});
   await J.wait(700);
  }
 });
})();

/* ===== eau_corail.js ===== */
/* Corail (dragon du récif, tank, massue de corail) : vrai corail et eau de récif pour ses attaques, par EauMoteur.
   Corail vif (pal 7 : pied sombre, bouts roses) pour les coraux ; turquoise récif (pal 0) pour l'eau et les bulles de
   Protection ; vert d'eau (pal 4) pour les bulles douces.
   Les coraux des soutiens sont la forme 14 du moteur : tiges ramifiées à bouts ronds (gr:1 = tour de château de corail),
   rien de pointu. La bulle de Protection est une demi-bulle d'eau : un grand cercle-bulle centré au ras du sable, devant
   l'allié, dont la moitié basse passe sous le sol. Les pointes roses (pics) ne servent plus qu'à l'attaque de base,
   SOUS l'ennemi.
   Spéciale et ultime ne font que protéger les alliés : tout est doux, clair et monte lentement.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Coup de récif (basic)      : A.charge (runTo 480, pose 170, élan 110 easeIn, dégâts, retour 160)
     - Barrière de corail (special): cinematiques.js rempartDeCristal (pose 180, tw 580 easeOut, dégâts à p>.42, pose 160)
     - Récif vivant (ult, court)   : rempartDeCristal (même minutage, big)
     - Récif vivant (ult, cinéma)  : SIG.corail charge (une pousse par allié toutes les 220 ms, puis 500 ms) / fin (900 ms) */
(()=>{
 if(!window.EauMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 const K0=EauMoteur.kit(0),K4=EauMoteur.kit(4);   // eau de récif turquoise, bulles vert d'eau

 // branche de corail POINTUE (pics posés) : seulement pour l'attaque de base, sous l'ennemi
 function branche(c,x,z,h,o={}){
  const vie=o.life||1400,vite=o.vite||3,ret=o.retard||0,pk=o.penche||[0,0],larg=o.larg||1,res=[];
  const dx=pk[0],dz=pk[1];
  res.push(c.add({k:11,gr:1,pal:5,x,y:0,z,dx,dy:1,dz,w:h*.24*larg,h:.05,life:vie,age:-ret,fin:.03,fout:.3,a:1,
   f:(p,ph)=>{const q=Math.min(1,ph*vite);p.h=h*(1-Math.pow(1-q,3))}}));
  const nb=c.low()?1:3,a0=R(0,6.283);
  for(let i=0;i<nb;i++){const a=a0+i*2.094+R(-.4,.4),bx=Math.cos(a),bz=Math.sin(a),hy=h*R(.3,.62),hb=h*R(.5,.68);
   res.push(c.add({k:11,gr:1,pal:5,x:x+dx*hy+bx*.08,y:hy,z:z+dz*hy+bz*.08,dx:dx+bx*1.25,dy:1,dz:dz+bz*1.25,w:hb*.3*larg,h:.05,life:vie,age:-(ret+90/vite*3),fin:.03,fout:.3,a:1,
    f:(p,ph)=>{const q=Math.min(1,ph*vite*1.2);p.h=hb*(1-Math.pow(1-q,3))}}));
  }
  return res;
 }
 function massif(c,S,n,r,h,o={}){
  const de=R(0,6.283);
  for(let i=0;i<n;i++){const a=de+i/n*6.283+R(-.25,.25),cx=Math.cos(a),cz=Math.sin(a),out=o.ouvre===undefined?.22:o.ouvre;
   branche(c,S.x+cx*r,S.z+cz*r,h*R(.8,1.15),Object.assign({},o,{penche:[cx*out,cz*out],retard:(o.retard||0)+R(0,o.etal||80)}))}
 }
 // un corail ramifié à bouts ronds (forme 14) ou une tour de château de corail (o.tour), qui pousse en ms
 function corail(c,P,h,o={}){
  const vie=o.life||1500,pousse=o.pousse||400,ret=o.retard||0,lg=o.tour?.62:.84;
  return c.add({k:14,gr:o.tour?1:0,pal:7,x:P.x,y:0,z:P.z,dx:o.dx||0,dy:1,dz:o.dz||0,w:.05,h:.05,life:vie,age:-ret,fin:.04,fout:.3,a:1,L:o.L||0,
   f:(p)=>{if(p.age<0)return;const q=Math.min(1,p.age/pousse),e=1-Math.pow(1-q,3),k=Math.max(.04,e);p.h=h*k;p.w=h*lg*k}});
 }
 // repères de la caméra au sol : vers la caméra (av) et vers la droite de l'écran (dr)
 function reperes(c,S){const F=c.versCam(S,1),ax=F.x-S.x,az=F.z-S.z;return{ax,az,dx:-az,dz:ax}}
 // bouquet de coraux sur les côtés et à l'arrière d'un allié (jamais devant lui, rien de tourné vers lui)
 function bouquet(c,S,n,r,h,o={}){
  const Q=reperes(c,S);
  for(let i=0;i<n;i++){const th=n===1?Math.PI/2:i/(n-1)*Math.PI*.9+Math.PI*.05,cx=Math.cos(th),sz=Math.sin(th);
   const P={x:S.x+Q.dx*cx*r-Q.ax*sz*r*.8,z:S.z+Q.dz*cx*r-Q.az*sz*r*.8};
   corail(c,P,h*R(.85,1.15),Object.assign({},o,{dx:Q.dx*cx*.12,dz:Q.dz*cx*.12,retard:(o.retard||0)+R(0,o.etal||60)}))}
 }
 // demi-bulle d'eau de Protection qui suit l'allié (forme 16 du moteur : dôme posé au sol), un peu devant lui
 function demiBulle(c,J,x,R0,vie,o={}){
  return c.add({k:16,pal:o.pal===undefined?0:o.pal,x:0,y:0,z:0,w:.1,h:.05,life:vie,age:-(o.retard||0),fin:.12,fout:.35,a:o.a||.8,L:o.L||0,
   f:(p)=>{if(!x.m||p.age<0)return;const F=c.versCam(c.sol(x),o.av===undefined?.8:o.av);p.x=F.x;p.y=0;p.z=F.z;
    const q=Math.min(1,p.age/(o.pousse||380)),e=.35+.65*(1-Math.pow(1-q,2));p.w=R0*2*e;p.h=R0*e}});
 }
 const alliés=(J,u)=>{const al=(J.allies?J.allies(u):[u]).filter(x=>x&&!x.dead);return al.length?al:[u]};

 EauMoteur.dragon('corail',{
  pal:5,

  /* Coup de récif : il charge, sa massue de corail frappe ; une gerbe de branches de corail jaillit sous la cible
     dans une éclaboussure de récif, puis une bulle rose (sa Protection) l'enveloppe */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;
   c.emettre(480,()=>{if(Math.random()<(c.low()?.3:.6)){const P=J.upos(u);K0.gouttes({x:P.x,y:.15,z:P.z},1,{sp:1.6,up:1.8,grav:9,taille:.9,life:320})}});
   await J.runTo(u,J.near(u,t,3.4),480);
   const a=J.upos(u).clone(),b=J.near(u,t,2);
   await J.pose(u,{b:-.3},170);
   await J.tw(110,p=>{J.upos(u).lerpVectors(a,b,p);u.m.body.rotation.x=-.3+.9*p},J.easeIn);
   J.shake(280);ap();
   if(J.V()){
    const S=c.versCam(c.sol(t),.35),W=J.wp(t,1),dx=W.x-a.x,dz=W.z-a.z,l=Math.hypot(dx,dz)||1;
    K0.impact(S,1.15,{ecumePal:5});
    // branches de corail qui jaillissent d'un coup en éventail (déjà formées : pas de pousse lente sous le choc)
    massif(c,S,c.n2(3,5),.55,1.9,{vite:16,life:720,ouvre:.45,etal:25});
    c.gouttes({x:W.x,y:W.y,z:W.z},c.n2(4,8),{sp:2.5,up:3,grav:11,taille:1.1,life:550,vx:dx/l*3,vz:dz/l*3});
    // éclats roses de corail qui volent
    for(let i=0;i<c.n2(2,4);i++)c.add({k:11,pal:5,x:W.x,y:W.y,z:W.z,vx:dx/l*3+rs()*4,vy:R(2,4),vz:dz/l*3+rs()*4,up:-11,dx:rs(),dy:1,dz:rs(),w:.2,h:.55,life:500,fin:.03,fout:.4,a:1,sol:1});
    // sa Protection : bulle rose qui l'enveloppe doucement
    demiBulle(c,J,u,1.8,900,{pal:7,a:.65,pousse:300});c.onde(c.sol(u),.6,1.9,{life:800,pal:7});
   }
   await J.tw(160,p=>J.upos(u).lerpVectors(b,a,p));
  },

  /* Barrière de corail : un bouquet de coraux ramifiés à bouts ronds pousse lentement sur les côtés et derrière chaque
     allié, et une demi-bulle d'eau claire se pose sur lui (Protection) ; Corail (PROVOC) a le plus grand bouquet */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,al=alliés(J,u);
   let done=false;const doHit=()=>{if(!done){done=true;ap()}};
   try{
    // tout naît tout de suite : au soin (≈ 0,3 s) les coraux sont presque formés et la bulle posée
    al.forEach(x=>{const S=c.sol(x),moi=x===u;
     c.flaque(c.versCam(S,.2),1.3,{life:1500,a:.6});
     bouquet(c,S,c.n2(2,moi?4:3),moi?1.35:1.15,moi?1.9:1.5,{life:1500,pousse:420,etal:80});
     demiBulle(c,J,x,moi?1.95:1.75,1400,{pal:0,a:1,pousse:380});
    });
    await J.pose(u,{r:-.4,l:-.4,b:-.18},180);
    await J.tw(580,p=>{
     if(!done&&Math.random()<(c.low()?.2:.4)){const x=al[Math.floor(Math.random()*al.length)],S=c.sol(x);K4.bulles({x:S.x,y:.3,z:S.z},1,{etale:1.2,vy:.5,extra:{pal:4,a:.8}})}
     if(p>.42&&!done){doHit();
      al.forEach(x=>{const S=c.sol(x);c.onde(S,.4,1.6,{life:900,pal:7,a:.7});
       K4.bulles({x:S.x,y:.4,z:S.z},c.n2(2,3),{etale:1,vy:.45,vie:1.4,extra:{pal:4,a:.8}})});
     }
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},160);
   }finally{doHit();J.pose(u,{r:0,l:0,b:0},100)}
  },

  /* Récif vivant (cinématique courte et partie centrale de la longue) : un tapis de récif rose s'étend sous l'équipe,
     un château de corail (tours à créneaux et dômes ronds, coraux ramifiés) s'élève DERRIÈRE elle, et un grand dôme-bulle
     rose et turquoise se referme doucement sur toute l'équipe (rappel de l'icône) ; rien de pointu, montée lente */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,al=alliés(J,u),Z=c.zone(al)||{cx:J.upos(u).x,cz:J.upos(u).z,rx:3,rz:3};
   const restore=c.mood('#ff9ab8',.72,.68);   // lumière à peine rosée : rien de sombre pour un soutien
   let done=false;const doHit=()=>{if(!done){done=true;ap()}};
   try{
    const C={x:Z.cx,y:0,z:Z.cz},Q=reperes(c,C),Rz=Math.max(Z.rx,Z.rz)*1.02,Rd=Math.max(Z.rx,Z.rz)+1.2;   // dôme : zone des alliés + 1,2
    // château : tours derrière l'équipe, la plus haute au milieu, coraux ramifiés entre elles
    const B={x:C.x-Q.ax*(Z.rz*.9+.4),z:C.z-Q.az*(Z.rz*.9+.4)},nt=c.n2(3,5);
    for(let i=0;i<nt;i++){const f=nt===1?0:i/(nt-1)*2-1,hh=3.9-Math.abs(f)*1.2;
     corail(c,{x:B.x+Q.dx*f*Rz*.75,z:B.z+Q.dz*f*Rz*.75},hh,{tour:true,life:1750,pousse:340,retard:Math.abs(f)*60,L:i===Math.floor(nt/2)?.2:0})}
    for(let i=0;i<c.n2(2,4);i++){const f=(i+.5)/c.n2(2,4)*2-1;
     corail(c,{x:B.x+Q.dx*f*Rz*.8+Q.ax*.5,z:B.z+Q.dz*f*Rz*.8+Q.az*.5},R(2.2,2.7),{life:1700,pousse:380,retard:60})}
    // tapis de récif sous chaque allié, petit corail à côté de Corail (PROVOC, DÉF+)
    al.forEach(x=>{const S=c.versCam(c.sol(x),.2);c.givre(S,x===u?2.3:1.9,{pal:7,life:1700,a:.85});c.flaque(S,1.5,{life:1700,a:.55})});
    bouquet(c,c.sol(u),c.n2(1,2),1.3,1.6,{life:1600,pousse:420});
    // grand dôme-bulle sur toute l'équipe : turquoise dehors, rose dedans (le soin ne ressemble pas à un coup)
    const dome=(pl,k,a,ret)=>c.add({k:16,pal:pl,x:0,y:0,z:0,w:.1,h:.05,life:1700,age:-ret,fin:.12,fout:.3,a,L:pl===7?.25:0,
     f:(p)=>{if(p.age<0)return;const F=c.versCam(C,1.5);p.x=F.x;p.z=F.z;const q=Math.min(1,p.age/420),e=.4+.6*(1-Math.pow(1-q,2));p.w=Rd*2*k*e;p.h=Rd*k*1.05*e}});
    dome(0,1,.85,0);dome(7,.93,.7,40);
    await J.pose(u,{r:-.4,l:-.4,b:-.18},180);
    await J.tw(580,p=>{
     if(!done&&Math.random()<(c.low()?.25:.5)){const x=al[Math.floor(Math.random()*al.length)],S=c.sol(x);K4.bulles({x:S.x,y:.3,z:S.z},1,{etale:1.4,vy:.5,extra:{pal:4,a:.8}})}
     if(p>.42&&!done){doHit();
      al.forEach(x=>{const S=c.sol(x);c.onde(S,.4,1.9,{life:900,pal:7,a:.7});
       K4.bulles({x:S.x,y:.4,z:S.z},c.n2(2,4),{etale:1,vy:.45,vie:1.4,extra:{pal:4,a:.8}});
       // lueur douce de corail au-dessus de chacun (monte lentement, pas de choc)
       const P=J.wp(x,1.6);c.add({k:12,gr:1,pal:7,x:P.x,y:P.y+.3,z:P.z,vy:.35,w:.1,h:.1,gw:1.1,gh:1.1,life:700,fin:.15,fout:.6,a:.55,opt:1})});
     }
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},160);
   }finally{doHit();J.pose(u,{r:0,l:0,b:0},100);restore()}
  },

  /* Récif vivant (cinématique longue, montée) : le récif rose s'étend sous Corail, un petit corail ramifié pousse à côté de
     chaque allié l'un après l'autre (220 ms), puis 500 ms comme l'origine */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();
   c.givre({x:P.x,z:P.z},3,{pal:7,life:1900,a:.8});
   c.onde({x:P.x,z:P.z},.5,3.2,{life:1000,pal:7});
   K4.bulles({x:P.x,y:.3,z:P.z},c.n2(2,4),{etale:2,vy:.5,vie:1.4,etal:600,extra:{pal:4,a:.8}});
   for(const x of J.allies(u)){
    if(J.V()&&x&&!x.dead){const S=c.sol(x);bouquet(c,S,c.n2(1,2),1.1,1.3,{life:1400,pousse:450,etal:60});c.onde(S,.3,1.3,{life:700,pal:7,a:.7})}
    await J.wait(220);
   }
   await J.wait(500);
  },

  /* Récif vivant (cinématique longue, final) : demi-bulles d'eau claire qui se posent sur chaque allié (900 ms) */
  fin:async(u,t,ap,c)=>{
   const J=c.jeu;
   J.allies(u).forEach(x=>{if(!x||x.dead)return;const S=c.sol(x);
    demiBulle(c,J,x,1.8,1300,{a:.65,pousse:300,pal:0});
    K4.bulles({x:S.x,y:.4,z:S.z},c.n2(1,3),{etale:1,vy:.4,vie:1.4,extra:{pal:4,a:.75}});
   });
   await J.wait(900);
  }
 });
})();

/* ===== eau_leviathan.js ===== */
/* Léviathan (colosse légendaire des abysses, écailles sarcelle, nageoires immenses ; « surgit de la mer dans un mur
   d'eau », mer d'orage glacée avec icebergs) : vraie eau pour ses attaques, par EauMoteur.
   Teinte turquoise (pal 0), gris d'orage (pal 2) pour la tempête, blanc-bleu glace (pal 3) pour les blocs de banquise
   charriés par le Raz du monde, bleu-vert profond (pal 10) pour le Vortex (plus grand et plus sombre que le gouffre clair
   et écumeux de Maelström, avec des murs d'eau qui montent), bleu abysse (pal 1) pour son œil.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Lame d'eau (basic)        : A.beam (faceTo, pose 130, pose 80, attente 180, dégâts, attente 210)
     - Vortex (special)          : cinematiques.js icebergGeant (faceTo, pose 240, tw 380 easeOut, tw 250 easeIn, dégâts, tw 440 easeOut)
     - Raz du monde (ult, court) : cinematiques.js tsunamiAbyssal (faceTo, pose 420, tw 460 easeOut, tw 680 lin dégâts à p>.34, attente 220)
     - Raz du monde (cinéma)     : SIG.leviathan charge (4 × 380 ms, tourbillon 1600) / fin (rainFx 700 + 420 ms)
   Pas de 3e attaque (capacites3.js n'en donne pas au Léviathan). */
(()=>{
 if(!window.EauMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 // vecteur « droite de l'écran » au sol (pour étaler une lame en croissant face à la caméra)
 function droite(c){try{const e=c.jeu.T3().camera.matrixWorld.elements;const l=Math.hypot(e[0],e[2])||1;return{x:e[0]/l,z:e[2]/l}}catch(e){return{x:1,z:0}}}

 EauMoteur.dragon('leviathan',{
  pal:0,

  /* Lame d'eau : un croissant d'eau sous pression jaillit de sa gueule, file sur la cible et la tranche en diagonale */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;let hit=false;const seg=[];
   try{
    await J.faceTo(u,J.upos(t));await J.pose(u,{b:-.2},130);J.jaw(u,1);J.pose(u,{b:.25},80);
    const M=J.mouthP(u).clone(),b=J.wp(t,1.2);
    const dx=b.x-M.x,dy=b.y-M.y,dz=b.z-M.z,L=Math.hypot(dx,dy,dz)||1,ux=dx/L,uy=dy/L,uz=dz/L;
    // le croissant : arc dans le plan (avance, vertical), penché de 25° ; bombé vers la cible
    const N=c.n2(5,8),rr=1.9,tilt=.45,A0=1.15;
    // deux couches : liseré bleu nuit (lisible sur le sable clair) puis lame turquoise
    for(let i=0;i<N;i++)seg.push(c.add({k:0,pal:1,w:.1,h:.1,life:1e7,fin:0,fout:0,a:.8,bord:1}));
    for(let i=0;i<N;i++)seg.push(c.add({k:0,w:.1,h:.1,life:1e7,fin:0,fout:0,a:.97,L:i===N>>1?.5:0}));
    // fin filet d'eau qui suit la lame (comme le rayon d'origine, 380 ms)
    c.flot(()=>J.mouthP(u),()=>b,380,{larg:.35,vit:30,ondule:.08});
    let lt=0;
    await J.tw(180,p=>{
     const cx=M.x+dx*p-ux*rr*.6,cy=M.y+dy*p,cz=M.z+dz*p-uz*rr*.6;   // centre de l'arc, un peu derrière la pointe
     const sc=.75+p*.45;
     for(let j=0;j<seg.length;j++){const q=seg[j],i=j%N;if(!q)continue;
      const s=(i/(N-1))*2-1,th=s*A0+tilt;           // angle sur l'arc
      const fx=Math.cos(th)*rr*sc,fy=Math.sin(th)*rr*sc;
      q.x=cx+ux*fx;q.y=cy+fy+uy*fx;q.z=cz+uz*fx;
      q.dx=-Math.sin(th)*ux;q.dy=Math.cos(th);q.dz=-Math.sin(th)*uz;   // tangente de l'arc
      const pointe=1-Math.abs(s),kb=q.bord?1.45:1;q.w=(.4+.7*pointe)*sc*kb;q.h=(rr*A0*2/N)*2.2*sc*(q.bord?1.08:1)}
     const now=performance.now();if(now-lt>(c.low()?60:30)){lt=now;const q=seg[N+Math.floor(Math.random()*N)];
      if(q)c.add({k:5,x:q.x,y:q.y,z:q.z,vx:-ux*3+rs()*2,vy:R(-1,1.5),vz:-uz*3+rs()*2,up:-10,w:.1,h:.36,life:340,fin:.05,fout:.5,opt:1})}
    },J.lin);
    for(const q of seg)if(q)q.life=q.age+1;   // le croissant disparaît net dans la cible
    hit=true;ap();J.shake(160);
    // la cible est tranchée : deux rubans en croix, éclaboussure, gerbe vers l'avant
    for(let i=0;i<2;i++){const sg=i?1:-1;
     c.add({k:0,x:b.x,y:b.y,z:b.z,dx:ux*.6,dy:sg*.9,dz:uz*.6,vx:ux*3,vz:uz*3,drag:3,w:.9,h:4,life:320,fin:.03,fout:.6,a:.97})}
    c.impact(c.sol(t),1.05);
    c.gouttes(b,c.n2(5,10),{sp:2.5,up:3,grav:12,taille:1.1,life:560,vx:ux*5,vz:uz*5});
    await J.wait(210);J.jaw(u,0);
   }finally{for(const q of seg)if(q)q.life=Math.min(q.life,q.age+1);if(!hit)ap()}
  },

  /* Vortex : un immense tourbillon d'eau turquoise à bras d'écume blanche et œil noir s'ouvre sous le camp adverse ;
     le Léviathan s'élève et le commande, puis le tourbillon se referme d'un coup sur chacun */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const cPos=ab.t==='enemy'&&t&&!t.dead?J.wp(t,0):J.center(u);
   const restore=c.mood('#0c4a6e',.45,.42);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const vivants=[];
   try{
    await J.faceTo(u,cPos);
    m.fly=1;J.pose(u,{b:-.4,r:-1.3,l:-1.3},240);J.jaw(u,1);
    const Z=c.zone(fs)||{cx:cPos.x,cz:cPos.z,rx:3,rz:3};
    const P={x:Z.cx,z:Z.cz},rad=Math.min(6.5,Math.max(Z.rx,Z.rz)*(big?1.05:.95));
    // nappe sombre + grand tourbillon turquoise + œil bleu nuit
    const nappe=c.add({k:4,pal:1,x:P.x,y:.033,z:P.z,w:.5,h:.5,life:1e7,fin:0,fout:0,a:.8});
    const tb=c.add({k:6,pal:10,x:P.x,y:.045,z:P.z,w:.5,h:.5,life:1e7,fin:0,fout:0,a:1,L:.5});
    const oeil=c.add({k:6,pal:1,x:P.x,y:.05,z:P.z,w:.3,h:.3,life:1e7,fin:0,fout:0,a:1});
    vivants.push(nappe,tb,oeil);
    // murs d'eau bleu-vert qui montent sur le bord du tourbillon et tournent avec lui
    const nm=c.n2(4,6),murs=[];
    for(let i=0;i<nm;i++){const a0=i/nm*6.283;
     murs.push(c.add({k:0,pal:10,w:1.5,h:.1,life:1e7,fin:0,fout:0,a:.9,f:(q)=>{const tt=Math.min(1,q.age/630),a=a0+q.age/1000*1.8,r=rad*.88;
      q.x=P.x+Math.cos(a)*r;q.z=P.z+Math.sin(a)*r;q.h=.2+3.2*tt*tt;q.y=q.h*.5;q.dx=0;q.dy=1;q.dz=0}}))}
    vivants.push(...murs);
    // bras d'écume : paquets qui tournent en spirale vers l'œil
    let tours=1;
    const bras=(n)=>{for(let i=0;i<n;i++){const br=i%3,a0=br*2.094+R(-.3,.3),r0=rad*R(.8,1.05),vie=R(700,1000);
     vivants.push(c.add({k:10,pal:10,x:P.x,y:.2,z:P.z,w:R(1.3,1.9),h:R(.6,.9),life:vie,fin:.15,fout:.35,a:.9,opt:1,
      f:(q,ph)=>{const a=a0+ph*2.6*tours,r=r0*(1-ph*.85);q.x=P.x+Math.cos(a)*r;q.z=P.z+Math.sin(a)*r;q.y=.18+(1-ph)*.15}}))}};
    let lt=0;
    await J.tw(380,p=>{
     m.inner.position.y=2.8*p;
     if(nappe){nappe.w=nappe.h=(.4+p)*rad*2.3}
     if(tb){tb.w=tb.h=(.2+p*.8)*rad*2.1}
     if(oeil){oeil.w=oeil.h=(.1+p*.9)*rad*.9}
     const now=performance.now();if(now-lt>(c.low()?80:40)){lt=now;bras(c.n2(1,2));
      if(Math.random()<.5){const a=R(0,6.283),r=rad*R(.4,1);c.add({k:5,x:P.x+Math.cos(a)*r,y:.25,z:P.z+Math.sin(a)*r,dx:-Math.sin(a),dy:0,dz:Math.cos(a),w:.13,h:.55,life:300,fin:.1,fout:.5,a:.9,opt:1})}}
    },J.easeOut);
    // il commande le tourbillon : un jet descend de sa gueule jusqu'à l'œil
    c.flot(()=>J.mouthP(u),()=>({x:P.x,y:.3,z:P.z}),250,{larg:.6,vit:34});
    c.onde(P,rad*1.05,rad*.25,{life:300});
    tours=2.2;
    await J.tw(250,p=>{
     m.inner.position.y=2.8*(1-p);
     if(tb)tb.w=tb.h=rad*2.1*(1-p*.25);
     if(oeil)oeil.w=oeil.h=rad*.9*(1-p*.35);
     const now=performance.now();if(now-lt>(c.low()?70:35)){lt=now;bras(c.n2(1,2))}
    },J.easeIn);
    // dégâts : le tourbillon se referme d'un coup sur chacun
    J.shake(big?1180:860);doHit();
    for(const q of vivants)if(q&&(q.k===10||q.k===0))q.life=q.age+1;   // les bras et les murs s'éteignent net
    fs.forEach(x=>{const S=c.versCam(c.sol(x),.25);
     c.add({k:6,pal:10,x:S.x,y:.046,z:S.z,w:3.6,h:3.6,life:620,fin:.01,fout:.5,a:1,f:(q,ph)=>{q.w=q.h=3.6*(1-ph*.6)}});
     c.add({k:2,pal:10,x:S.x,y:.02,z:S.z,w:2.8,h:2.6,life:560,fin:.01,fout:.5,a:.95});
     c.add({k:9,pal:10,x:S.x,y:0,z:S.z,w:1.7,h:3.4,life:420,fin:.01,fout:.6,a:.85});
     c.gouttes({x:S.x,y:1.2,z:S.z},c.n2(4,7),{sp:3.5,up:5,grav:13,taille:1.1,life:620});
     c.ecume({x:S.x,y:.35,z:S.z},1,{w:1.3,h:.8,sp:1.2})});
    c.onde(P,rad*.3,rad*1.3,{life:620});
    c.add({k:2,x:P.x,y:.02,z:P.z,w:rad*1.1,h:rad*.7,life:520,fin:.03,fout:.5,a:.85});
    await J.tw(440,p=>{
     const k=1-p;
     if(tb){tb.a=k;tb.w=tb.h=rad*1.6*(1-p*.5)}
     if(oeil){oeil.a=k;oeil.w=oeil.h=rad*.6*(1-p*.6)}
     if(nappe)nappe.a=.8*k;
    },J.easeOut);
   }finally{doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);for(const q of vivants)if(q)q.life=Math.min(q.life,q.age+1);restore()}
  },

  /* Raz du monde (cinématique courte) : il s'élève dans une colonne d'eau, puis un mur d'eau gigantesque charriant des
     blocs de banquise roule sous la tempête et s'abat sur tout le camp adverse */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big,fs=c.fs;
   const tgt=ab.t==='enemy'&&t&&!t.dead?J.upos(t).clone().setY(1.2):J.center(u);
   const restore=c.mood('#3b4a5a',.42,.36);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   let col=null,vg=[];const blocs=[],rideau=[],pied=[];
   try{
    await J.faceTo(u,tgt);
    m.fly=1;
    const P0=J.upos(u).clone(),hSky=big?7.8:6.2,Z=c.zone(fs)||{cx:tgt.x,cz:tgt.z,rx:3,rz:3};
    // tempête : pluie grise poussée par le vent sur toute l'arène, du début à la fin
    c.pluie({cx:(P0.x+Z.cx)/2,cz:Z.cz,rx:Math.abs(Z.cx-P0.x)/2+Z.rx+1,rz:Z.rz+1.5},1360,{pal:1,dens:32,vit:18,haut:10,taille:1.3,a:.75,vent:[J.side(u)*-4,0]});
    // phase 1 (460) : il s'élève au sommet d'une colonne d'eau tournante
    J.pose(u,{b:-.38,r:-1.1,l:-1.1},420);
    c.flaque({x:P0.x,z:P0.z},2.6,{life:1700});
    c.tourbillon({x:P0.x,z:P0.z},2.4,{life:1150,gouttes:c.n2(5,9),tours:2,haut:2.2});
    col=c.add({k:9,x:P0.x,y:0,z:P0.z,w:big?2.4:2,h:.3,life:1e7,fin:0,fout:0,a:.9,L:.5});
    let lt=0;
    await J.tw(460,p=>{
     m.inner.position.y=hSky*p;
     if(col)col.h=Math.max(.3,hSky*p+.4);
     const now=performance.now();if(now-lt>(c.low()?70:35)){lt=now;
      c.gouttes({x:P0.x+rs()*1.2,y:hSky*p,z:P0.z+rs()*1.2},1,{sp:3,up:3,grav:12,taille:1,life:500})}
    },J.easeOut);
    // phase 2 (680) : il plonge, le mur d'eau traverse l'arène et s'abat (dégâts à p>.34)
    J.jaw(u,1);J.shake(big?480:320);
    const dx=Z.cx-P0.x,dz=Z.cz-P0.z,D=Math.hypot(dx,dz)||1,ux=dx/D,uz=dz/D;
    const a={x:P0.x+ux*1.2,z:P0.z+uz*1.2},Dh=Math.max(1,D-1.2-1.4),Dt=Dh+4.5;   // front sur le 1er rang à p=.34
    const b={x:a.x+ux*Dt,z:a.z+uz*Dt},fh=Dh/Dt;
    const W=Math.max(8,(Math.abs(uz)>.5?Z.rx:Z.rz)*2+2.5),Hh=big?7:6;
    // rideau : rubans d'eau verticaux serrés sous la crête, pour que le mur se lise d'un seul bloc (et pas en marches)
    const px=-uz,pz=ux,nc=c.n2(5,9),ne=c.n2(3,5);
    for(let i=0;i<nc;i++){const f=(i+.5)/nc-.5;
     rideau.push(c.add({k:0,pal:i%3===1?1:0,x:a.x,y:0,z:a.z,dx:ux*.25,dy:1,dz:uz*.25,w:Hh*.55,h:.1,life:1e7,fin:0,fout:0,a:.88,f0:f}))}
    // nappe d'écume blanche au sol le long du pied du mur (le pied du mur est fondu : elle le pose sur le sable)
    for(let i=0;i<ne;i++){const f=(i+.5)/ne-.5;
     pied.push(c.add({k:10,pal:3,x:a.x,y:.25,z:a.z,w:W/ne*1.6,h:.85,life:1e7,fin:0,fout:0,a:.95,f0:f}))}
    vg=c.vague(a,b,680,{larg:W,haut:Hh,ecumePal:0,pas:.9,lisse:true,alea:.08,ease:q=>q<.34?q/.34*fh:fh+(q-.34)/.66*(1-fh),
     pendant:(ph,x,z)=>{
      for(const q of rideau){if(!q)continue;const hh=Hh*.78*Math.min(1,.45+ph*2.5);
       q.x=x+px*q.f0*W*.95-ux*.35;q.z=z+pz*q.f0*W*.95-uz*.35;q.h=hh;q.y=hh*.5}
      for(const q of pied){if(!q)continue;q.x=x+px*q.f0*W+ux*.45;q.z=z+pz*q.f0*W+uz*.45;q.y=.22}
      // crête d'écume blanche qui s'enroule vers l'avant
      if(!hit&&Math.random()<(c.low()?.3:.65)){const f=rs()*W*.95;
       c.add({k:10,pal:3,x:x-uz*f+ux*.3,y:Hh*R(.82,.98),z:z+ux*f+uz*.3,vx:ux*R(3,5),vy:R(.5,1.5),vz:uz*R(3,5),up:-7,drag:.8,w:R(1.1,1.6),h:R(.7,1),gw:.5,gh:.3,life:R(260,380),fin:.08,fout:.5,a:.95,opt:1})}
      // blocs de banquise charriés par la crête
      if(!hit&&Math.random()<(c.low()?.12:.25)){const f=rs()*W*.9;
       blocs.push(c.add({k:12,pal:3,x:x-uz*f,y:Hh*R(.55,.9),z:z+ux*f,vx:ux*R(5,8),vy:R(-1,1),vz:uz*R(5,8),drag:1.5,w:R(.5,.85),h:R(.5,.85),life:R(380,520),fin:.1,fout:.3,a:1}))}
     }});
    await J.tw(680,p=>{
     m.inner.position.y=hSky*(1-Math.min(1,p*2.2));
     if(col)col.h=Math.max(.2,(hSky+.4)*(1-Math.min(1,p*2.2)));
     if(p>.34&&!hit){
      doHit();J.shake(big?620:420);
      vg.forEach(q=>{if(q&&(q.k===8||q.k===-1))q.life=q.age+1});   // le mur s'éteint net : le fracas prend le relais
      blocs.forEach(q=>{if(q)q.life=q.age+1});rideau.forEach(q=>{if(q)q.life=q.age+1});pied.forEach(q=>{if(q)q.life=q.age+1});
      if(col)col.life=col.age+1;
      fs.forEach(x=>{J.hopU(x,big?1.5:1.05,520);
       const S=c.versCam(c.sol(x),.35),sc=big?1.35:1.2;
       c.impact({x:S.x,y:1,z:S.z},sc,{ecumePal:0,brume:false,n:c.n2(2,4)});
       c.trombe(S,big?6:5,{sc:1.05,life:640,vite:20,embruns:false});
       // la banquise éclate sur la cible
       for(let i=0;i<c.n2(2,3);i++){const a2=R(0,6.283),v=R(3,5);
        c.add({k:12,pal:3,x:S.x,y:R(1.5,2.5),z:S.z,vx:Math.cos(a2)*v,vy:R(3,6),vz:Math.sin(a2)*v,up:-14,w:R(.45,.7),h:R(.45,.7),life:R(520,700),fin:.03,fout:.35,a:1,sol:1,opt:1})}
       c.add({k:11,pal:3,x:S.x+rs(),y:1.4,z:S.z+rs(),dx:rs(),dy:1,dz:rs(),vx:rs()*4,vy:5,vz:rs()*4,up:-14,w:.3,h:1,life:520,fin:.03,fout:.4,a:1,sol:1,opt:1});
      });
      c.onde({x:Z.cx,z:Z.cz},1,big?7:5.5,{life:700});
      c.flaque({x:Z.cx,z:Z.cz},Math.max(Z.rx,Z.rz)*1.1,{life:1400,a:.75});
     }
    },J.lin);
    J.jaw(u,0);
    await J.wait(220);
   }finally{doHit();J.jaw(u,0);m.fly=0;m.inner.position.y=0;
    if(col)col.life=Math.min(col.life,col.age+1);vg.forEach(q=>{if(q&&(q.k===8||q.k===-1))q.life=Math.min(q.life,q.age+1)});rideau.forEach(q=>{if(q)q.life=Math.min(q.life,q.age+1)});pied.forEach(q=>{if(q)q.life=Math.min(q.life,q.age+1)});
    restore()}
  },

  /* Raz du monde (cinématique longue) : le colosse surgit de la mer ; cinq murs d'eau montent autour de lui,
     quatre ondes s'ouvrent (4 × 380 ms comme l'origine) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();
   c.flaque(P,3,{life:1700});
   c.tourbillon({x:P.x,z:P.z},2.8,{life:1600,gouttes:c.n2(6,12),tours:2.4,haut:2.6});
   const n=c.n2(3,5),T=[];
   for(let i=0;i<n;i++){const a=i/n*6.283+.4,r=3;
    T.push(c.add({k:9,x:P.x+Math.cos(a)*r,y:0,z:P.z+Math.sin(a)*r,w:2.3,h:.2,life:1600,fin:.06,fout:.25,a:.88,
     f:(q,ph)=>{const aa=a+ph*1.2;q.x=P.x+Math.cos(aa)*r;q.z=P.z+Math.sin(aa)*r;q.h=.2+6.5*Math.min(1,ph*1.4)*(1-Math.max(0,ph-.8)*2)}}))}
   c.emettre(1500,()=>{if(Math.random()<(c.low()?.3:.6)){const a=R(0,6.283),r=R(2,3.4);
    c.gouttes({x:P.x+Math.cos(a)*r,y:R(3,6),z:P.z+Math.sin(a)*r},1,{sp:2,up:2,grav:12,taille:1,life:500})}});
   for(let i=0;i<4;i++){c.onde({x:P.x,z:P.z},.8,(5+i*2)*.55,{life:700,pal:i%2?3:0});await J.wait(380)}
  },

  /* Raz du monde (cinématique longue, final) : un geyser sous chaque adversaire (un tous les 100 ms) et une tempête
     de pluie et de grêle sur toute l'arène (700 + 420 ms comme rainFx) */
  fin:async(u,t,ap,c)=>{
   const J=c.jeu,fs=J.foes(u),Z=c.zone(fs);
   fs.forEach((x,i)=>J.wait(i*100).then(()=>{if(!J.V()||x.dead)return;const S=c.versCam(c.sol(x),.3);
    c.trombe(S,5.5,{sc:1.35,life:900,vite:6});c.eclabousse(S,1,{n:c.n2(2,4)})}));
   c.pluie({cx:0,cz:Z?Z.cz:0,rx:11,rz:5},1000,{pal:1,dens:90,vit:18,haut:10,taille:1.3,a:.8,vent:[J.side(u)*-3,0]});
   c.emettre(1000,()=>{if(Math.random()<(c.low()?.15:.3)){const x=Z?Z.cx+rs()*Z.rx*2:rs()*10,z=Z?Z.cz+rs()*Z.rz*2:rs()*6;
    c.add({k:12,pal:3,x,y:9,z,vy:-16,vx:J.side(u)*-3,w:.45,h:.45,life:560,fin:.05,fout:.05,a:1,opt:1})}});
   await J.wait(1120);
  }
 });
})();

/* ===== eau_thalassa.js ===== */
/* Thalassa (légendaire, « Rempart des marées », gardienne ; écailles bleu marine, nageoires cyan #5be0ff, écume blanche) :
   vraie eau pour ses attaques, par EauMoteur. Bleu vif (pal 8) pour la mer, turquoise (pal 0) pour la lame et l'écume de
   protection, bleu profond (pal 1) pour le cœur sombre de la vague et les flaques, blanc-bleu (pal 3) pour l'écume.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Coup de nageoire (basic) : A.claw = melee (runTo 380, pose 190, pose 90, secousse, dégâts) puis slash
     - Mur d'écume (special)    : cinematiques.js rempartDeCristal (soutien : pose 180, tw 580 easeOut, dégâts à p>.42, pose 160)
     - Raz-de-marée (ult)        : cinematiques.js geysersDeVapeur (tiré au sort par Cine.resolveAnim, premier libre du
                                   tableau « eau » pour « thalassa:ult ») : faceTo, pose 260, tw 360 easeOut,
                                   tw 920 lin dégâts à p>.46, tw 320 easeIn
     - Raz-de-marée (ult longue) : pas de SIG.thalassa : défaut du jeu defCharge = 1300 ms (remplacé par « charge », même durée)
   L'ultime touche TOUT le camp adverse (son f frappe foes(u)) même si ab.t vaut 'enemy' : l'eau vise donc J.foes(u).
   Correction 3 (14/12) : lame de nageoire turquoise à bord d'écume (plus de segments du bleu du corps), Mur d'écume plus
   haut, avancé vers la caméra et tenu après les dégâts, Raz-de-marée refait : un MUR d'eau large comme tout le camp, vu de
   face, qui monte de l'arrière et avance vers la caméra (rien à voir avec le rouleau de profil de Maelström). */
/*<vague3d>*/
/* EauVague3D : vraie vague en volume pour le Raz-de-marée (Thalassa, Maelström). Source unique : essais/eau/raz/vague3d.js,
   recopiée telle quelle dans eau_thalassa.js et eau_maelstrom.js par essais/eau/raz/paquet_raz.py (le premier chargé la définit).
   Maillage three.js recalculé à chaque image (deux nappes : face + lèvre qui s'enroule, dos), nuanceur maison (bleu profond en
   bas, turquoise translucide sous la crête, veines d'écume qui remontent la face, crête d'écume épaisse, reflet), et une nappe
   d'eau au sol qui s'étale et reflue avec un bord d'écume. Tout est retiré de la scène et libéré (géométrie, matériau) à la fin,
   et aussi si le combat est quitté (boucle d'images à soi qui surveille le combat ; 9 s au plus). Aucune texture. */
(()=>{
 if(window.EauVague3D)return;
 const VIVES=new Set();
 const ST={crees:0,liberes:0};
 // horloge réelle (window.__razLent > 1 : ralenti d'inspection, pages de contrôle seulement)
 const now=()=>performance.now()/(window.__razLent||1);
 // ---- nuanceurs
 const NOISE=`
 float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
 float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*vn(p);p=p*2.07+vec2(1.7,9.2);a*=.5;}return s*1.14;}
 float fb2(vec2 p){return .62*vn(p)+.38*vn(p*2.07+vec2(1.7,9.2));}`;
 const VS_V=`
 attribute vec2 aP;
 varying vec2 vP;varying vec3 vN;varying vec3 vW;varying float vU;
 void main(){vP=aP;vU=uv.x;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*w;}`;
 const FS_V=`
 uniform float uT,uA,uFoam,uCrest,uCk,uCk2,uH,uLen,uLow,uDis,uBand,uCor,uAf;
 uniform vec3 uDeep,uMid,uTurq,uFoamC,uSky,uL,uCret;
 varying vec2 vP;varying vec3 vN;varying vec3 vW;varying float vU;
 ${NOISE}
 void main(){
  // effondrement : la nappe d'eau se déchire en lambeaux (bord d'écume autour des trous)
  // (les bruits coûteux ne sont calculés que s'ils servent : la vague peut couvrir tout l'écran)
  float nd=1.;
  if(uDis>.001){nd=fbm(vec2(vU*uLen*.42,vP.x*4.5)+vW.xz*.12+vec2(uT*.3,-uT*.5));if(nd<uDis)discard;}
  vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
  vec3 V=normalize(cameraPosition-vW);
  float hf=clamp(vW.y/max(uH,.1),0.,1.3);
  float cap=step(1.5,vP.y);
  float face=step(vP.y,.5)*(1.-cap);
  float s=vP.x;
  // eau : bleu profond en bas, bleu-vert au milieu, turquoise translucide sous la crête et dans la lèvre
  vec3 col=mix(uDeep,uMid,smoothstep(.0,.6,hf));
  float fin=face*smoothstep(.16,.52,s)+(1.-face)*(1.-cap)*smoothstep(.3,0.,s)*.7+cap*smoothstep(.45,.95,hf);
  col=mix(col,uTurq,fin*.9);
  float dif=.8+.34*max(dot(N,uL),0.)-.08*max(dot(-N,uL),0.);
  float dos=pow(max(dot(-V,uL),0.),2.)*fin*.35;      // lumière qui traverse l'eau fine (contre-jour)
  col=col*dif+uTurq*dos;
  float fr=pow(1.-abs(dot(N,V)),3.);
  col=mix(col,uSky,fr*.3);
  float sp=pow(max(dot(reflect(-uL,N),V),0.),40.);
  col+=vec3(sp*.55);
  // écume : veines qui REMONTENT la face (le motif glisse vers la crête), crête épaisse à bord déchiqueté, pied bouillonnant
  float L=uLen;
  // coordonnées en unités du monde (u le long de la crête, s le long du profil) : bruit sans étirement -> pas de stries
  vec2 q=vec2(vU*L,s*uH*2.4);
  // veines : réseau de fins filets d'écume (bruit « en crêtes »), pas des taches
  float nv=fbm(q*vec2(.42,.34)-vec2(0.,uT*1.1)),rv=1.-abs(nv*2.-1.);
  float veines=face*smoothstep(.9,.97,rv)*smoothstep(.06,.4,s)*(1.-smoothstep(.5,.6,s)*.6)*.75;
  if(uLow>.5)veines*=.7;
  float nc=fbm(q*vec2(.45,.4)+vec2(uT*.25,-uT*.6));
  // crête : bande épaisse au sommet (pas toute la lèvre : la lèvre reste de l'eau translucide) + liseré au bout de la lèvre
  float crete=face*(smoothstep(uCrest-.1-.08*nc,uCrest-.02,s)*(1.-smoothstep(uCrest+.06+.1*nc,uCrest+.16+.1*nc,s))
   +smoothstep(.9-.08*nc,.98,s))+(1.-face)*smoothstep(.1+.12*nc,.0,s);
  crete=(1.-cap)*max(crete*uCk,smoothstep(.87-.07*nc,.97,hf)*uCk*.9);
  float np=fbm(vec2(q.x*.5,q.y*.45+uT*1.3));
  float pied=(1.-cap)*(face*smoothstep(.12+.1*np,0.,s)+(1.-face)*smoothstep(.82-.1*np,1.,s));
  // dentelle d'écume sur la lèvre (traînées qui filent vers l'avant) ; près du choc, le bout de la lèvre devient écume
  float nl=fbm(q*vec2(.6,.55)-vec2(0.,uT*1.6));
  float dent=face*smoothstep(uCrest+.04,uCrest+.16,s)*smoothstep(.56,.66,nl)*uCk;
  if(uLow>.5)dent*=.6;
  float nx=fb2(vec2(q.x*.35+uT*.4,q.y*.3));
  // bout de la lèvre : frange d'écume déchiquetée dès que la lèvre sort, plus large près du choc
  float bout=face*max(uCk*.85,uCk2)*smoothstep(.86-.1*nx-.1*uCk2,.95,s)*smoothstep(.25,.5,nx+.25);
  // bande d'écume épaisse sur la lèvre, du sommet jusqu'à s = uBand (Maelström : blanche et corail, comme son icône)
  float band=face*uCk*smoothstep(uCrest-.07-.05*nc,uCrest-.01,s)*(1.-smoothstep(uBand-.03+.09*(nc-.5),uBand+.03+.09*(nc-.5),s));
  crete=max(crete,band);
  float fm=clamp(max(max(max(veines*.8,crete),max(pied*.95,dent*.75)),bout),0.,1.);
  // coupe : bord d'écume (crête, lèvre, pied), veines qui montent, coeur plein
  float ncp=cap>.5?fb2(vW.xz*1.1+vec2(vW.y*.9-uT*.8,uT*.3)):0.;
  float rim=smoothstep(.86-.1*ncp,.98,s)*smoothstep(.25,.6,hf)*uCk+smoothstep(.22,.0,hf-.04*ncp)*.9;
  fm=mix(fm,clamp(rim,0.,1.),cap);
  // coupe : coeur plus sombre, bord clair, remous turquoise doux (du volume, pas un aplat)
  col=mix(col,col*mix(.78,1.08,smoothstep(.1,.9,s))+uTurq*smoothstep(.55,.78,ncp)*.22,cap);
  if(uFoam>.001){float nf=fbm(vW.xz*.55+vec2(uT*.4,-uT*.3));fm=max(fm,smoothstep(1.02-uFoam,1.14-uFoam,nf+uFoam*.35));}
  fm=max(fm,step(.001,uDis)*smoothstep(uDis+.06,uDis+.01,nd)*.9);
  // écume texturée : grain, creux ombrés bleu-gris (jamais un blanc uni)
  float ng=fb2(vW.xz*1.6+vec2(vW.y*1.3,uT*.8));
  vec3 ec=mix(uFoamC,uCret,clamp(face*max(crete*smoothstep(.5,.72,nc)*.55,band*uCor*smoothstep(.3,.55,nl)),0.,1.))*(.72+.28*ng);
  ec=mix(ec,ec*vec3(.72,.86,.94),(1.-dif)*.6)+vec3(sp*.2);
  col=mix(col,ec,fm);
  float a=uA*mix(mix(.96,uAf,fin),1.,fm);
  gl_FragColor=vec4(col,a);
 }`;
 const VS_N=`
 attribute float aR;
 varying float vR;varying vec3 vW;
 void main(){vR=aR;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
 const FS_N=`
 uniform float uT,uA,uLow;uniform vec3 uCol,uCol2,uFoamC;
 varying float vR;varying vec3 vW;
 ${NOISE}
 void main(){
  float n=fbm(vW.xz*.5+vec2(uT*.3,uT*.2));
  float bord=smoothstep(.7+.12*n,.9,vR);
  float dent=fbm(vW.xz*1.3-vec2(uT*.6,uT*.4));
  float dentelle=smoothstep(.55,.68,dent)*(.35+.65*vR);
  if(uLow>.5)dentelle*=.6;
  vec3 col=mix(uCol2,uCol,smoothstep(.0,.8,vR));
  float refl=smoothstep(.62,.8,fbm(vW.xz*.25+vec2(-uT*.15,uT*.1)));
  col+=vec3(.16,.2,.22)*refl;
  float fm=max(bord,dentelle*.7);
  col=mix(col,uFoamC,fm);
  float a=uA*mix(.5,.95,fm)*(1.-smoothstep(.95,1.,vR));
  gl_FragColor=vec4(col,a);
 }`;
 // ---- teintes
 const TEINTES={
  thalassa:{deep:'#2283bd',mid:'#27b2d8',turq:'#6aeee6',foam:'#f4fbff',cret:'#f4fbff',sky:'#c4ecff',nCol:'#34bccc',nCol2:'#1f86ad',af:.72,band:.66,cor:0},
  maelstrom:{deep:'#1f9aa8',mid:'#36cbc4',turq:'#9af7e2',foam:'#fff6f0',cret:'#ff9e8c',sky:'#cdf6ec',nCol:'#38c6b4',nCol2:'#1a948c',af:.88,band:.8,cor:.35}
 };
 const C3=h=>new THREE.Color(h);
 // ---- profils (unités de hauteur ; z vers l'avant de la vague, y vers le haut) : face = pied -> face -> crête -> lèvre -> bout
 // b : 0 houle, 1 la lèvre sort, 2 rouleau creux, 3 la lèvre touche le sol
 const KF=[
  [[1.1,0],[.72,.2],[.44,.5],[.24,.78],[.08,.96],[.1,.975],[.12,.965],[.13,.95]],
  [[.55,0],[.26,.24],[.12,.54],[.1,.82],[.26,1.01],[.5,.99],[.66,.86],[.72,.72]],
  [[.38,0],[.1,.24],[-.02,.52],[.05,.82],[.3,1.04],[.64,1],[.92,.8],[1.04,.5]],
  [[.34,0],[.08,.24],[-.02,.5],[.1,.78],[.42,.93],[.8,.8],[1.06,.42],[1.12,.03]]];
 const KB=[[[-.35,.78],[-.8,.42],[-1.3,0]],[[-.2,.8],[-.42,.45],[-.66,0]],[[-.14,.8],[-.36,.42],[-.56,0]],[[-.1,.72],[-.32,.36],[-.52,0]]];
 function cles(b,out){b=Math.max(0,Math.min(3,b));const i=Math.min(2,Math.floor(b)),f=b-i,A=KF[i],B=KF[i+1],Ab=KB[i],Bb=KB[i+1];
  for(let k=0;k<8;k++){out.f[k][0]=A[k][0]+(B[k][0]-A[k][0])*f;out.f[k][1]=A[k][1]+(B[k][1]-A[k][1])*f}
  for(let k=0;k<3;k++){out.b[k][0]=Ab[k][0]+(Bb[k][0]-Ab[k][0])*f;out.b[k][1]=Ab[k][1]+(Bb[k][1]-Ab[k][1])*f}}
 // Catmull-Rom sur une liste de points 2D, t de 0 à n-1
 function cr(P,t,o){const n=P.length,k=Math.max(0,Math.min(n-2,Math.floor(t))),f=t-k;
  const p0=P[Math.max(0,k-1)],p1=P[k],p2=P[k+1],p3=P[Math.min(n-1,k+2)],f2=f*f,f3=f2*f;
  for(let j=0;j<2;j++)o[j]=.5*((2*p1[j])+(-p0[j]+p2[j])*f+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*f2+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*f3)}
 function scene(J){const T3=J.T3();return T3&&T3.scene}
 // ---- boucle d'images à soi : met à jour chaque objet vivant ; libère tout si le combat change ou après 9 s
 let boucle=0;
 function tourne(){
  boucle=0;const pn=performance.now();
  for(const o of [...VIVES]){
   let fini=false;
   try{
    if(o.J.G()!==o.g||!o.J.V()||pn-o.t0>9000*(window.__razLent||1))fini=true;
    else if(o.tFin&&pn-o.tFin>=o.dFin)fini=true;
    else o.maj(now());
   }catch(e){fini=true;console.error('EauVague3D',e)}
   if(fini)o.libere();
  }
  if(VIVES.size)boucle=requestAnimationFrame(tourne);
 }
 function lance(){if(!boucle&&VIVES.size)boucle=requestAnimationFrame(tourne)}
 function base(c,mesh,mat,geo){
  const J=c.jeu,sc=scene(J);
  const o={J,g:J.G(),t0:performance.now(),t0s:now(),tFin:0,dFin:250,mesh,mat,geo,fade:1,libre:false,
   fin(ms){if(!o.tFin){o.tFin=performance.now();o.dFin=ms===undefined?250:ms}if(document.hidden)o.libere()},
   libere(){if(o.libre)return;o.libre=true;VIVES.delete(o);try{if(mesh.parent)mesh.parent.remove(mesh)}catch(e){}
    try{geo.dispose()}catch(e){}try{mat.dispose()}catch(e){}ST.liberes++}};
  if(sc)sc.add(mesh);
  VIVES.add(o);ST.crees++;lance();
  return o;
 }
 /* vague({X:[x,z] axe de la crête, F:[x,z] sens de marche, L longueur de crête, teinte, pilote(v,now)}) ;
    pilote règle à chaque image : v.O {x,z} (pied de la crête, milieu), v.h (hauteur), v.b (0..3), v.col (0..1 effondrement),
    v.ecume (0..1 écume générale), v.a (opacité), v.peel (décalage de déferlement d'un bout à l'autre), v.ondu (ondulation). */
 function vague(c,o){
  const low=c.low(),NX=low?22:40,NF=low?16:28,NB=low?6:10,JC=Math.round((NF-1)*4/7);
  // o.cap : bout u=1 fermé par une coupe pleine (le profil enroulé vu de côté : masse d'eau + lèvre épaisse)
  const NCm=(JC+1)+(NB-1)+1,NCl=2*(NF-JC),NC=o.cap?NCm+NCl:0,NV0=NX*(NF+NB),NV=NV0+NC;
  const geo=new THREE.BufferGeometry();
  const pos=new Float32Array(NV*3),uv=new Float32Array(NV*2),ap=new Float32Array(NV*2);
  const idx=[];
  const strip=(off,ns)=>{for(let i=0;i<NX-1;i++)for(let j=0;j<ns-1;j++){const a=off+i*ns+j,b=a+ns;idx.push(a,b,a+1,b,b+1,a+1)}};
  for(let i=0;i<NX;i++){for(let j=0;j<NF;j++){const v=i*NF+j;uv[v*2]=i/(NX-1);ap[v*2]=j/(NF-1);ap[v*2+1]=0}}
  const OB=NX*NF;
  for(let i=0;i<NX;i++){for(let j=0;j<NB;j++){const v=OB+i*NB+j;uv[v*2]=i/(NX-1);ap[v*2]=j/(NB-1);ap[v*2+1]=1}}
  strip(0,NF);strip(OB,NB);
  if(o.cap){const c0=NV0;
   for(let k=0;k<NCm-1;k++){uv[(c0+k)*2]=1;ap[(c0+k)*2]=1;ap[(c0+k)*2+1]=2;idx.push(c0+NCm-1,c0+k,c0+(k+1)%(NCm-1))}
   uv[(c0+NCm-1)*2]=1;ap[(c0+NCm-1)*2]=0;ap[(c0+NCm-1)*2+1]=2;
   const l0=c0+NCm,nl=NF-JC;
   for(let k=0;k<nl;k++){for(const e of [0,1]){const vv=l0+k*2+e;uv[vv*2]=1;ap[vv*2]=e?.55+.45*k/(nl-1):1;ap[vv*2+1]=2}
    if(k<nl-1){const a=l0+k*2,b=a+2;idx.push(a,b,a+1,b,b+1,a+1)}}
  }
  geo.setIndex(idx);
  const aPos=new THREE.BufferAttribute(pos,3);aPos.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position',aPos);geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));geo.setAttribute('aP',new THREE.BufferAttribute(ap,2));
  geo.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(NV*3),3));
  const T=TEINTES[o.teinte]||TEINTES.thalassa;
  const mat=new THREE.ShaderMaterial({vertexShader:VS_V,fragmentShader:FS_V,transparent:true,depthWrite:true,side:THREE.DoubleSide,
   uniforms:{uT:{value:0},uA:{value:1},uFoam:{value:0},uDis:{value:0},uCrest:{value:4/7},uCk:{value:0},uCk2:{value:0},uH:{value:1},uLen:{value:o.L||10},uLow:{value:low?1:0},uBand:{value:T.band},uCor:{value:T.cor},uAf:{value:T.af},
    uDeep:{value:C3(T.deep)},uMid:{value:C3(T.mid)},uTurq:{value:C3(T.turq)},uFoamC:{value:C3(T.foam)},uSky:{value:C3(T.sky)},uCret:{value:C3(T.cret)},
    uL:{value:new THREE.Vector3(.35,.85,.4).normalize()}}});
  const mesh=new THREE.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=-1;
  const w=base(c,mesh,mat,geo);
  const Xx=o.X[0],Xz=o.X[1],Fx=o.F[0],Fz=o.F[1],L=o.L||10,sd=Math.random()*10,bout=o.bout||.22,b0=o.bouts?o.bouts[0]:bout,b1=o.bouts?o.bouts[1]:bout;
  Object.assign(w,{tm:0,O:{x:0,z:0},h:1,b:0,col:0,ecume:0,dis:0,a:1,peel:0,ondu:.08,Xx,Xz,Fx,Fz,L,crete:[],tps:0});
  const K={f:[...Array(8)].map(()=>[0,0]),b:[...Array(3)].map(()=>[0,0])},tmp=[0,0];
  const Pb=[...Array(4)].map(()=>[0,0]);
  for(let i=0;i<NX;i++)w.crete.push({x:0,y:0,z:0});
  w.maj=(tn)=>{const now=tn;
   if(o.pilote)o.pilote(w,now);
   const pn=performance.now(),fade=w.tFin?Math.max(0,1-(pn-w.tFin)/w.dFin):1;
   const H=Math.max(.05,w.h);
   for(let i=0;i<NX;i++){
    const u=i/(NX-1),xl=(u-.5)*L;
    const env=Math.pow(Math.sin(Math.PI/2*Math.min(1,b0>0?u/b0:1,b1>0?(1-u)/b1:1)),.6);
    const hi=H*env*(o.hf?o.hf[0]+(o.hf[1]-o.hf[0])*u:1)*(1+w.ondu*Math.sin(u*11.3+sd)+.035*Math.sin(u*L*.9+sd*2)+.02*Math.sin(u*L*2.3+sd));
    const bi=w.b+w.peel*(u-.5)+.18*Math.sin(u*7.1+sd*1.7);
    cles(bi,K);
    const cz=1+.12*w.col,cy=1-.85*w.col,tt=(now-w.t0s)/1000;
    const ox=w.O.x+Xx*xl,oz=w.O.z+Xz*xl;
    const adv=.06*H*Math.sin(u*5.3+sd);
    for(let j=0;j<NF;j++){cr(K.f,j/(NF-1)*7,tmp);
     const sj=j/(NF-1),rid=sj>.5?(sj-.5)*2*hi*(.008+.006*Math.max(0,sj-.8)*5)*(Math.sin(u*L*.9+sj*11+tt*7+sd)+.6*Math.sin(u*L*1.6-sj*7+tt*9)):0;
     const z=tmp[0]*hi*cz+adv+rid,y=Math.max(0,tmp[1]*hi*cy+rid*.6),v=(i*NF+j)*3;
     pos[v]=ox+Fx*z;pos[v+1]=y;pos[v+2]=oz+Fz*z;
     if(j===Math.round((NF-1)*4/7)){const q=w.crete[i];q.x=pos[v];q.y=y;q.z=pos[v+2]}}
    Pb[0][0]=K.f[4][0];Pb[0][1]=K.f[4][1];for(let k=0;k<3;k++){Pb[k+1][0]=K.b[k][0];Pb[k+1][1]=K.b[k][1]}
    for(let j=0;j<NB;j++){cr(Pb,j/(NB-1)*3,tmp);
     const z=tmp[0]*hi*cz+adv,y=Math.max(0,tmp[1]*hi*cy),v=(OB+i*NB+j)*3;
     pos[v]=ox+Fx*z;pos[v+1]=y;pos[v+2]=oz+Fz*z}
   }
   if(o.cap){const i=NX-1,c0=NV0;let k=0,sx=0,sy=0,sz=0;
    const cp=(src)=>{const d=(c0+k)*3;pos[d]=pos[src];pos[d+1]=pos[src+1];pos[d+2]=pos[src+2];sx+=pos[d];sy+=pos[d+1];sz+=pos[d+2];k++};
    for(let j=0;j<=JC;j++)cp((i*NF+j)*3);
    for(let j=1;j<NB;j++)cp((OB+i*NB+j)*3);
    const d=(c0+NCm-1)*3;pos[d]=sx/k;pos[d+1]=sy/k*.7;pos[d+2]=sz/k;
    // lèvre épaisse : bord extérieur = la lèvre, bord intérieur décalé vers l'intérieur du rouleau
    const l0=c0+NCm,nl=NF-JC,Hc=H;
    for(let q=0;q<nl;q++){const j=JC+q,s=(i*NF+j)*3,sA=(i*NF+Math.max(0,j-1))*3,sB=(i*NF+Math.min(NF-1,j+1))*3;
     const tz=(pos[sB]-pos[sA])*Fx+(pos[sB+2]-pos[sA+2])*Fz,ty=pos[sB+1]-pos[sA+1],tl=Math.hypot(tz,ty)||1;
     const nz=ty/tl,ny=-tz/tl,th=Hc*(.13*(1-q/(nl-1))+.025);
     const o1=(l0+q*2)*3,o2=o1+3;pos[o1]=pos[s];pos[o1+1]=pos[s+1];pos[o1+2]=pos[s+2];
     pos[o2]=pos[s]+Fx*nz*th;pos[o2+1]=Math.max(0,pos[s+1]+ny*th);pos[o2+2]=pos[s+2]+Fz*nz*th}
   }
   aPos.needsUpdate=true;geo.computeVertexNormals();
   // crête d'écume EN VOLUME : paquets d'écume (particules du moteur) semés sur la lèvre, du sommet au bout ; ils
   // vivent 0,3 à 0,5 s et filent un peu vers l'avant : la crête bouillonne et prend de l'épaisseur
   if(o.mousse&&w.b>.7&&!w.col&&w.a>.5&&H>1.5&&now-w.tm>=(low?70:35)){w.tm=now;const M=o.mousse;
    for(let e=0;e<(low?M.n[0]:M.n[1]);e++){const i=Math.floor(Math.random()*NX),u=i/(NX-1);if(u<b0*.5||u>1-b1*.5)continue;
     const j=JC+Math.floor((NF-JC)*((M.j0||0)+Math.random()*(1-(M.j0||0))*.98)),v=(i*NF+j)*3,s=H*M.t*(.7+Math.random()*.6);
     prt(c,{k:10,pal:M.pals[Math.floor(Math.random()*M.pals.length)],x:pos[v]+Fx*s*.2,y:pos[v+1]+s*.15,z:pos[v+2]+Fz*s*.2,vx:Fx*(.6+Math.random()*1.4),vy:.3+Math.random()*.9,vz:Fz*(.6+Math.random()*1.4),
      g:-2,drag:1.5,w:s,h:s*.72,gw:.5,vie:300+Math.random()*220,a:M.a||.92,opt:e>1?1:0})}}
   const U=mat.uniforms;U.uT.value=(now-w.t0s)/1000;U.uA.value=w.a*fade;U.uFoam.value=w.ecume;U.uDis.value=w.dis||0;U.uH.value=H;
   U.uCk.value=Math.max(0,Math.min(1,(w.b-.3)*1.2));U.uCk2.value=Math.max(0,Math.min(1,(w.b-2.2)/.8));
   mesh.visible=U.uA.value>.004;
  };
  // point de la lèvre / de la crête (monde) à la position u (0..1) le long de la crête
  w.pt=(u)=>w.crete[Math.max(0,Math.min(NX-1,Math.round(u*(NX-1))))];
  w.maj(now());
  return w;
 }
 /* nappe({teinte, pilote(n,now)}) : nappe d'eau au sol ; pilote règle n.C {x,z} (centre), n.R (rayon), n.etire (allongement
    selon n.F), n.F [x,z], n.a (opacité). */
 function nappe(c,o){
  const low=c.low(),NA=low?28:52,NR=low?4:7,NV=NA*NR+1;
  const geo=new THREE.BufferGeometry();
  const pos=new Float32Array(NV*3),ar=new Float32Array(NV),idx=[];
  ar[0]=0;for(let r=0;r<NR;r++)for(let a=0;a<NA;a++)ar[1+r*NA+a]=(r+1)/NR;
  for(let a=0;a<NA;a++){const a1=(a+1)%NA;idx.push(0,1+a1,1+a);
   for(let r=0;r<NR-1;r++){const p=1+r*NA+a,q=1+r*NA+a1,p2=p+NA,q2=q+NA;idx.push(p,q,p2,q,q2,p2)}}
  geo.setIndex(idx);
  const aPos=new THREE.BufferAttribute(pos,3);aPos.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position',aPos);geo.setAttribute('aR',new THREE.BufferAttribute(ar,1));
  const T=TEINTES[o.teinte]||TEINTES.thalassa;
  const mat=new THREE.ShaderMaterial({vertexShader:VS_N,fragmentShader:FS_N,transparent:true,depthWrite:false,side:THREE.DoubleSide,
   uniforms:{uT:{value:0},uA:{value:0},uLow:{value:low?1:0},uCol:{value:C3(T.nCol)},uCol2:{value:C3(T.nCol2)},uFoamC:{value:C3(T.foam)}}});
  const mesh=new THREE.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=-2;
  const n=base(c,mesh,mat,geo),sd=Math.random()*10;
  Object.assign(n,{C:{x:0,z:0},R:.1,etire:1,F:[0,1],a:0});
  n.maj=(tn)=>{const now=tn;
   if(o.pilote)o.pilote(n,now);
   const pn=performance.now(),fade=n.tFin?Math.max(0,1-(pn-n.tFin)/n.dFin):1,t=(now-n.t0s)/1000;
   const Fx=n.F[0],Fz=n.F[1],Px=-Fz,Pz=Fx;
   pos[0]=n.C.x;pos[1]=.045;pos[2]=n.C.z;
   for(let a=0;a<NA;a++){const th=a/NA*6.2832,ca=Math.cos(th),sa=Math.sin(th);
    const rr=n.R*(1+.13*Math.sin(th*3+sd+t*1.7)+.08*Math.sin(th*7-sd+t*2.3));
    for(let r=0;r<NR;r++){const f=(r+1)/NR,v=(1+r*NA+a)*3,lf=ca*rr*f*n.etire,lp=sa*rr*f;
     pos[v]=n.C.x+Fx*lf+Px*lp;pos[v+1]=.045;pos[v+2]=n.C.z+Fz*lf+Pz*lp}}
   aPos.needsUpdate=true;
   const U=mat.uniforms;U.uT.value=t;U.uA.value=n.a*fade;mesh.visible=U.uA.value>.004&&n.R>.05;
  };
  n.maj(now());
  return n;
 }
 // particule du moteur pilotée en TEMPS RÉEL (le ralenti des dégâts ne la fige pas) : chute balistique, traînée,
 // grossissement gw (par seconde), vie en ms réelles ; s'éteint seule
 function prt(c,o){const t0=now(),x0=o.x,y0=o.y,z0=o.z,vx=o.vx||0,vy=o.vy||0,vz=o.vz||0,g=o.g||0,L=o.vie||600,a0=o.a===undefined?1:o.a;
  return c.add({k:o.k,pal:o.pal,x:x0,y:y0,z:z0,w:o.w,h:o.h,life:1e7,fin:0,fout:0,a:0,opt:o.opt||0,
   f:(q)=>{const e=(now()-t0)/1000,ph=e*1000/L;if(ph>=1){q.life=q.age+1;return}
    const d=o.drag?(1-Math.exp(-o.drag*e))/o.drag:e;
    q.x=x0+vx*d;q.z=z0+vz*d;q.y=Math.max(o.sol?.05:-5,y0+vy*d+.5*g*e*e);
    q.w=o.w*(1+(o.gw||0)*e);q.h=o.h*(1+(o.gw||0)*e);q.a=a0*Math.min(1,ph/.08)*Math.min(1,(1-ph)/.4)}})}
 // préchauffage des deux nuanceurs (vague + nappe) dès qu'un combat contient Thalassa ou Maelström : sans lui, la
 // première vague du combat compile ses nuanceurs en pleine attaque (≈ 0,3 s d'arrêt d'image qui décale les dégâts)
 let chaud=null,lastG=null;
 function prechauffe(){
  try{const H=window.EauMoteur&&EauMoteur.jeu;if(!H||!H.V||!H.V())return;const G=H.G();if(!G||G===lastG)return;lastG=G;
   if(!(G.units||[]).some(u=>u&&u.tpl&&(u.tpl.id==='thalassa'||u.tpl.id==='maelstrom')))return;
   const T3=H.T3();if(!T3||!T3.renderer||!T3.camera||chaud===T3.renderer)return;
   const g=new THREE.BufferGeometry();
   g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(9),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(9),3));
   g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(6),2));g.setAttribute('aP',new THREE.BufferAttribute(new Float32Array(6),2));
   g.setAttribute('aR',new THREE.BufferAttribute(new Float32Array(3),1));
   const T=TEINTES.thalassa,m1=new THREE.ShaderMaterial({vertexShader:VS_V,fragmentShader:FS_V,transparent:true,depthWrite:true,side:THREE.DoubleSide,
    uniforms:{uT:{value:0},uA:{value:1},uFoam:{value:0},uDis:{value:0},uCrest:{value:4/7},uCk:{value:0},uCk2:{value:0},uH:{value:1},uLen:{value:10},uLow:{value:0},uBand:{value:.7},uCor:{value:0},uAf:{value:.8},
     uDeep:{value:C3(T.deep)},uMid:{value:C3(T.mid)},uTurq:{value:C3(T.turq)},uFoamC:{value:C3(T.foam)},uSky:{value:C3(T.sky)},uCret:{value:C3(T.cret)},uL:{value:new THREE.Vector3(0,1,0)}}}),
    m2=new THREE.ShaderMaterial({vertexShader:VS_N,fragmentShader:FS_N,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{uT:{value:0},uA:{value:0},uLow:{value:0},uCol:{value:C3(T.nCol)},uCol2:{value:C3(T.nCol2)},uFoamC:{value:C3(T.foam)}}});
   // un triangle plat (invisible, opacité 0) posé 3 images dans la vraie scène : les nuanceurs sont compilés par le vrai
   // rendu du jeu (même cible de rendu et mêmes réglages que pendant l'attaque) ; m1 et m2 restent ensuite en vie pour
   // garder les deux programmes compilés
   m1.uniforms.uA.value=0;const a1=new THREE.Mesh(g,m1),a2=new THREE.Mesh(g,m2);
   for(const x of [a1,a2]){x.frustumCulled=false;x.renderOrder=-3;T3.scene.add(x)}chaud=T3.renderer;
   let n=0;const f=()=>{if(++n<4&&a1.parent){requestAnimationFrame(f);return}
    for(const x of [a1,a2])if(x.parent)x.parent.remove(x);g.dispose()};requestAnimationFrame(f);
  }catch(e){}
 }
 setInterval(prechauffe,1000);
 window.EauVague3D={vague,nappe,prt,now,_vives:VIVES,_st:ST,toutLiberer(){for(const o of [...VIVES])o.libere()}};
})();
/*</vague3d>*/
(()=>{
 if(!window.EauMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 const K3=EauMoteur.kit(3);
 const vivants=(J,l)=>(l||[]).filter(x=>x&&!x.dead&&x.m);
 const tel=()=>{try{return innerWidth<900}catch(e){return false}};
 const maint=()=>performance.now();

 // éclaboussure d'impact de Thalassa (bleu vif, écume blanche), reculée d'un pas loin de la caméra pour ne pas mordre
 // sur la plaque de vie qui est sous les pieds de la cible ; au téléphone : gouttes plus grosses, écume plus large
 function choc(c,x,sc,o={}){
  const J=c.jeu,S=c.versCam(c.sol(x),-.75),W=J.wp(x,1.1),T=tel();
  c.add({k:2,x:S.x,y:.02,z:S.z,w:2.6*sc,h:1.7*sc,life:520,fin:.01,fout:.5,a:.95});
  c.add({k:4,pal:1,x:S.x,y:.035,z:S.z,w:1.9*sc,h:1.6*sc,dx:rs(),dz:rs(),life:900,fin:.03,fout:.5,a:.75});
  c.gouttes({x:W.x,y:W.y+.3,z:W.z},c.n2(4,8)*(T?2:1),{sp:3,up:4.5,grav:12,taille:(T?1.4:1.15)*sc,life:600,vx:o.vx||0,vz:o.vz||0});
  for(let i=0;i<c.n2(2,4);i++){const g=T?1.4:1;c.add({k:1,x:W.x+rs()*.6,y:W.y+.5,z:W.z+rs()*.6,vx:(o.vx||0)*.6+rs()*3,vy:R(2.5,4.5),vz:(o.vz||0)*.6+rs()*3,up:-12,w:R(.28,.4)*g,h:R(.28,.4)*g,life:R(500,680),fin:.03,fout:.35,a:1,sol:1})}
  K3.ecume({x:S.x,y:.9,z:S.z},c.n2(1,2)*(T?2:1),{w:(T?1.6:1.2)*sc,h:(T?1.1:.85)*sc,sp:.9,a:1});
 }

 const prt=(c,o)=>EauVague3D.prt(c,o);   // particule du moteur en temps réel (voir EauVague3D)

 // point au sol avancé vers la caméra du plus grand pas possible (≤ dmax) sans tomber sur une plaque de vie à l'écran :
 // ce qui y est posé passe devant les corps sans glisser derrière les plaques
 function devant(c,P,dmax){
  try{const T3=c.jeu.T3(),cam=T3.camera,cv=T3.renderer.domElement.getBoundingClientRect();
   const pl=[...document.querySelectorAll('.lb')].map(e=>e.getBoundingClientRect()).filter(b=>b.width>0);
   for(let d=dmax;d>-.01;d-=.2){const B=c.versCam(P,d),v=new THREE.Vector3(B.x,0,B.z).project(cam);
    const sx=cv.left+(v.x+1)/2*cv.width,sy=cv.top+(1-v.y)/2*cv.height;
    if(!pl.some(b=>sx>b.left-10&&sx<b.right+10&&sy>b.top-10&&sy<b.bottom+30))return B}
  }catch(e){}
  return c.versCam(P,0)}

 EauMoteur.dragon('thalassa',{
  pal:8,

  /* Coup de nageoire : elle charge dans un sillage d'eau ; au-dessus de la cible se dresse une grande lame d'eau courbe
     TURQUOISE (plus claire que son corps bleu marine), faite de 4 à 5 larges rubans qui se chevauchent, bordée d'écume
     blanche sur son côté extérieur ; elle s'abat sur la cible (jamais plus bas que 1,2, au-dessus de la plaque) ; gerbe
     d'eau et écume à ses pieds (doublées au téléphone) ; une petite onde turquoise douce à ses pieds à elle (protection
     de 8 %). Correction 3 (14/12). */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;
   c.emettre(380,()=>{if(Math.random()<(c.low()?.35:.7)){const P=J.upos(u);c.gouttes({x:P.x,y:.15,z:P.z},1,{sp:1.6,up:2,grav:9,taille:.9,life:340})}});
   await J.runTo(u,J.near(u,t,2.4),380);
   const P0=J.upos(u).clone(),W=J.wp(t,1.1),dx=W.x-P0.x,dz=W.z-P0.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l;
   const T=tel(),gw=(T?1.2:1)*1.55;
   // la lame : rubans d'eau le long d'un arc vertical, un peu avancés vers la caméra (pas cachés par les corps)
   const lame=[],bord=[];const na=c.n2(4,5);
   const F=c.versCam(P0,1.3),ox=F.x-P0.x,oz=F.z-P0.z,r=4;
   for(let i=0;i<na;i++){const f=i/(na-1);
    lame.push(c.add({k:0,pal:0,x:P0.x,y:1,z:P0.z,dx:0,dy:1,dz:0,w:(1.95-.55*f)*1.4*gw*.75,h:3.6,life:1e7,fin:0,fout:0,a:0,f0:f,L:i===1?.3:0}))}
   // bord d'écume blanche sur le côté extérieur de l'arc (paquets ronds, pas de pointes)
   const nb=na*2-1;
   for(let i=0;i<nb;i++)bord.push(c.add({k:10,pal:3,x:P0.x,y:1,z:P0.z,w:.95*gw,h:.7*gw,life:1e7,fin:0,fout:0,a:0,f0:i/(nb-1),ext:.55}));
   // s : 0 = dressée au-dessus de la cible, 1 = abattue sur elle ; arc de 70° qui tourne autour d'un pivot devant elle
   const place=(q,s)=>{const f=q.f0,rr=r+(q.ext||0)*gw,ang=(1-s)*(1.55-f*1.2)+s*(.25-f*1.0);
    const cx=P0.x+ux*.3+ox,cz=P0.z+uz*.3+oz;
    q.x=cx+ux*Math.cos(ang)*rr;q.z=cz+uz*Math.cos(ang)*rr;q.y=Math.max(1.4,2+Math.sin(ang)*rr);
    q.dx=-ux*Math.sin(ang);q.dz=-uz*Math.sin(ang);q.dy=Math.cos(ang)};
   const seme=(q,v)=>{if(!q||Math.random()>(c.low()?.25:.5))return;
    c.add({k:1,pal:0,x:q.x,y:q.y,z:q.z,vx:ux*v+rs()*1.5,vy:R(-.5,1.5),vz:uz*v+rs()*1.5,up:-11,w:R(.2,.3)*gw,h:R(.2,.3)*gw,life:R(380,520),fin:.03,fout:.4,a:.95,opt:1,sol:1})};
   const tout=()=>lame.concat(bord);
   try{
    // mêmes poses que melee : élan 190 puis frappe 90
    await Promise.all([J.pose(u,{r:-2.1,b:-.4},190),J.tw(190,p=>{
     lame.forEach(q=>{if(q){place(q,0);q.a=.95*Math.min(1,p*2.2);q.h=1.2+2.4*p}});
     bord.forEach(q=>{if(q){place(q,0);q.a=Math.min(1,Math.max(0,p*2.5-.6))}});
     seme(lame[na-1],.5)})]);
    await Promise.all([J.pose(u,{r:-.9,b:.3},90),J.tw(90,p=>{tout().forEach(q=>{if(q)place(q,p)});seme(lame[Math.floor(Math.random()*na)],4)},J.easeIn)]);
   }finally{tout().forEach(q=>{if(q)q.life=Math.min(q.life,q.age+1)})}
   J.shake(170);ap();
   if(J.V()&&t&&t.m){
    choc(c,t,T?1.3:1,{vx:ux*3,vz:uz*3});
    // gerbe DEVANT la cible (au-dessus de sa plaque) : couronne, écume et grosses gouttes, visibles au téléphone
    { const D=devant(c,c.sol(t),1.6),sc=(T?1.5:1.25);
      c.add({k:2,pal:8,x:D.x,y:.02,z:D.z,w:3.4*sc,h:2.2*sc,life:520,fin:.01,fout:.5,a:.95});
      K3.ecume({x:D.x,y:W.y*.8,z:D.z},c.n2(2,3),{w:1.7*sc,h:1.15*sc,sp:1.4,vx:ux*2,vz:uz*2,life:620,a:1});
      c.gouttes({x:D.x,y:W.y,z:D.z},c.n2(4,7),{sp:3.5,up:5,grav:13,taille:1.4*sc,life:600,vx:ux*2,vz:uz*2}); }
    // la lame se brise sur la cible : gouttes rondes turquoise et écume qui continuent vers l'avant
    for(let i=0;i<c.n2(4,7);i++){const a=R(-.6,.6),g=T?1.4:1;c.add({k:1,pal:0,x:W.x,y:W.y+.6,z:W.z,vx:ux*R(3,5)-uz*a*4,vy:R(1,3),vz:uz*R(3,5)+ux*a*4,up:-12,w:R(.26,.36)*g,h:R(.26,.36)*g,life:R(480,640),fin:.03,fout:.35,a:1,sol:1})}
    const Fw=c.versCam(W,.6);K3.ecume({x:Fw.x,y:Math.max(1.2,W.y),z:Fw.z},c.n2(2,3),{w:1.1*gw,h:.8*gw,sp:1.6,vx:ux*2,vz:uz*2,life:600,a:1});
    // protection de 8 % : petite onde turquoise douce à ses pieds
    const M=c.sol(u);c.onde(M,.4,1.5,{life:700,pal:0,a:.7});
   }
  },

  /* Mur d'écume : devant chaque allié (côté adverse, avancée vers la caméra) une vague d'eau turquoise se lève LENTEMENT
     et reste dressée, sa lèvre enroulée vers l'ennemi et couronnée d'une large écume blanche ; une plus grande devant
     Thalassa ; bulles claires qui montent doucement. Les vagues tiennent ~900 ms après les dégâts puis retombent
     doucement. Rien ne part vers l'ennemi : c'est une protection (12 %). Correction 3 (14/12) : 1,5 fois plus hautes,
     avancées vers la caméra, écume deux fois plus large, sommet toujours sous les plaques (hautMax). */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,al=vivants(J,J.allies(u));if(!al.length)al.push(u);
   const ad=vivants(J,J.foes(u)),Zf=c.zone(ad);
   const st={tHit:0};
   let done=false;const doHit=()=>{if(!done){done=true;st.tHit=maint();ap()}};
   const T=tel();
   // facteur de retombée (temps réel) : 1 tant que la vague tient, puis 0 en 450 ms, ~900 ms après les dégâts
   const chute=()=>st.tHit?Math.max(0,Math.min(1,(maint()-st.tHit-900)/450)):0;
   const mur=(x,grand)=>{
    const S=c.sol(x);let ux=Zf?Zf.cx-S.x:-J.side(u),uz=Zf?Zf.cz-S.z:0;const l=Math.hypot(ux,uz)||1;ux/=l;uz/=l;
    const d=grand?.8:.6,Hm=grand?9:7.2,pousse=grand?560:500,fl=c.gauche(ux,uz);
    const P={x:S.x+ux*d,y:0,z:S.z+uz*d};
    // pied de la vague : recalculé toutes les 150 ms (la caméra de la cinématique bouge) ; tout le reste le suit
    const B=devant(c,P,2.4);let tB=maint();
    const suit=()=>{if(maint()-tB>150){tB=maint();const N=devant(c,P,2.4);B.x+=(N.x-B.x)*.6;B.z+=(N.z-B.z)*.6}};
    const vague={h:.3};
    // la vague : forme 17 (profil enroulé vers l'ennemi), turquoise, montée lente, sommet sous les plaques
    c.add({k:17,gr:fl,pal:8,x:B.x,y:0,z:B.z,w:.4,h:.3,life:4000,fin:0,fout:0,a:0,L:grand?.3:.15,
     f:(q)=>{suit();q.x=B.x;q.z=B.z;const e=Math.min(1,q.age/pousse),ch=chute();
      let h=Hm*(.2+.8*(1-Math.pow(1-e,2)));h=Math.min(h,c.hautMax(q,h*.85));h=Math.max(.6,h)*(1-.6*ch*ch);
      q.h=h;q.w=h*.85;vague.h=h;q.a=.8*Math.min(1,q.age/120)*(1-ch);if(ch>=1)q.life=q.age+1}});
    // large écume blanche posée sur la crête (suit la hauteur de la vague, reste jusqu'à la fin)
    const nE=c.n2(1,2);
    for(let i=0;i<nE;i++){const dec=i?.14:-.04;
     c.add({k:10,pal:3,x:B.x,y:1,z:B.z,w:Hm*.9*(i?.7:1),h:Hm*.42*(i?.7:1),life:4000,fin:0,fout:0,a:0,
      f:(q)=>{const ch=chute();q.x=B.x+ux*vague.h*dec;q.z=B.z+uz*vague.h*dec;
       q.w=Math.max(.8,vague.h*.95*(i?.7:1))*(T?1.15:1);q.h=q.w*.46;q.y=Math.min(vague.h*(i?.95:.84),vague.h-q.h*.45);
       q.a=Math.min(1,Math.max(0,(q.age/pousse-.45)*3))*(1-ch);if(ch>=1)q.life=q.age+1}})}
    // pied adouci : paquets d'écume ronds sur la base (cachent l'eau blanche dentelée du dessin)
    for(let i=0;i<c.n2(2,3);i++){const o=(i-.8)*.34;
     c.add({k:10,pal:3,x:B.x,y:.4,z:B.z,w:1,h:1,life:4000,fin:0,fout:0,a:0,
      f:(q)=>{const ch=chute();q.x=B.x+ux*vague.h*o;q.z=B.z+uz*vague.h*o;q.y=vague.h*.05;q.w=Math.max(.8,vague.h*.42)*(T?1.15:1);q.h=q.w*.42;
       q.a=.95*Math.min(1,q.age/200)*(1-ch);if(ch>=1)q.life=q.age+1}})}
    // pied : anneau et flaque turquoise douce
    c.add({k:7,pal:0,x:B.x,y:.05,z:B.z,w:1,h:1,life:1600,fin:.2,fout:.4,a:.6,f:(q,ph)=>{q.x=B.x;q.z=B.z;q.w=q.h=(.6+Hm*.25*Math.min(1,ph*2))*2.5}});
    c.add({k:4,pal:0,x:B.x,y:.035,z:B.z,w:Hm*.6,h:Hm*.45,life:2000,fin:.15,fout:.4,a:.5,f:(q)=>{q.x=B.x;q.z=B.z}});
   };
   try{
    al.forEach(x=>mur(x,x===u));
    await J.pose(u,{r:-.4,l:-.4,b:-.18},180);
    await J.tw(580,p=>{
     if(!done&&Math.random()<(c.low()?.2:.4)){const x=al[Math.floor(Math.random()*al.length)],S=c.sol(x);c.bulles({x:S.x,y:.3,z:S.z},1,{etale:1.1,vy:.5,extra:{pal:0,a:.75}})}
     if(p>.42&&!done){doHit();
      al.forEach(x=>{const S=c.sol(x);c.onde(S,.4,1.7,{life:900,pal:0,a:.65});
       c.bulles({x:S.x,y:.4,z:S.z},c.n2(2,4),{etale:1,vy:.45,vie:1.4,extra:{pal:0,a:.8}})});
     }
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},160);
   }finally{doHit();J.pose(u,{r:0,l:0,b:0},100)}
  },

  /* Raz-de-marée (refait le 14/12, demande du propriétaire « c'est pas beau » ; dernière correction du relecteur) : une VRAIE
     vague en volume (EauVague3D), vue de TROIS QUARTS (46° avec l'axe de la caméra) : elle arrive du large, du fond et du
     côté opposé à Thalassa ; son corps se dresse derrière le camp adverse ; son bout proche (côté extérieur) est coupé
     net : on y lit le profil en C de l'icône (pied, face qui se creuse, lèvre qui s'enroule loin devant le pied, rouleau
     creux turquoise translucide) ; crête d'écume en volume (paquets d'écume semés sur la lèvre). Hauteur : la plus grande
     qui tient dans le cadre (≈ 13,5 près, ≈ 17,5 au fond), l'écran bleuit pendant la montée. Au choc (temps réel :
     le ralenti ne la fige pas) : la masse d'eau se déchire en 0,12 s et disparaît avant 0,25 s, remplacée par une gerbe
     d'écume en particules qui file vers l'avant, gerbes rondes sur chaque cible, nappe d'eau claire à bord d'écume qui
     s'étale puis reflue vers le large. Même minutage qu'avant : faceTo, pose 260, tw 360 easeOut, tw 920 lin (dégâts à
     p>.46), tw 320 easeIn. */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big,T=tel(),low=c.low();
   const fs=vivants(J,J.foes(u)),tgt=c.ab.t==='enemy'&&t&&!t.dead?J.wp(t,0):J.center(u);
   const restore=c.mood('#0b5f9c',.7,.55);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   let VG=null,NP=null;
   try{
    await J.faceTo(u,tgt);
    const P0=J.upos(u).clone(),Z=c.zone(fs)||{cx:tgt.x,cz:tgt.z,rx:3,rz:3};
    const cam=J.T3().camera;
    // ux : axe droite de l'écran (au sol), orienté de Thalassa vers ses adversaires ; cv : vers la caméra (au sol)
    let ux=1,uz=0;try{const e=cam.matrixWorld.elements,l=Math.hypot(e[0],e[2])||1;ux=e[0]/l;uz=e[2]/l}catch(e){}
    if((Z.cx-P0.x)*ux+(Z.cz-P0.z)*uz<0){ux=-ux;uz=-uz}
    let cvx=cam.position.x-Z.cx,cvz=cam.position.z-Z.cz;{const l=Math.hypot(cvx,cvz)||1;cvx/=l;cvz/=l}
    // F : sens de marche, de trois quarts (47° avec l'axe de la caméra) : la vague arrive du large, au fond et du côté
    // opposé à Thalassa, et marche vers l'avant et vers Thalassa. Son corps se dresse derrière le camp adverse (rien
    // au-dessus du camp de Thalassa), sa lèvre s'enroule vers la caméra et s'abat sur le camp adverse ; on voit dans le
    // rouleau ; le bout proche (côté extérieur, coupé net) montre le profil en C de l'icône ; la crête monte au fond (×1,3)
    const sa=Math.sin(.8),ca=Math.cos(.8);
    let Fx=-ux*sa+cvx*ca,Fz=-uz*sa+cvz*ca;{const l=Math.hypot(Fx,Fz)||1;Fx/=l;Fz/=l}
    // X : axe de la crête, u = 1 = bout proche de la caméra (coupé net : le profil en C)
    let Xx=-Fz,Xz=Fx;if(Xx*cvx+Xz*cvz<0){Xx=-Xx;Xz=-Xz}
    let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;
    fs.forEach(x=>{const p=J.upos(x),dx=p.x-Z.cx,dz=p.z-Z.cz,a=dx*Xx+dz*Xz,b=dx*Fx+dz*Fz;a0=Math.min(a0,a);a1=Math.max(a1,a);b0=Math.min(b0,b);b1=Math.max(b1,b)});
    if(!fs.length){a0=-2;a1=2;b0=-1;b1=1}
    // longueur : tout le camp + 2 dragons de marge de chaque côté (le bout proche reste dans le cadre)
    // lm : milieu de la crête le long de X ; recalé pendant la montée pour que le bout proche (le profil) reste à l'écran
    const Lc=(a1-a0)+(big?15:14),HF=[1.3,1];let lm=a1+.5-Lc/2;
    const G0=()=>lm-Lc/2,G1=()=>lm+Lc/2;
    const pt=(la,de)=>({x:Z.cx+Xx*la+Fx*de,y:0,z:Z.cz+Xz*la+Fz*de});
    // la lèvre (≈ 1,1 H devant le pied quand elle s'abat) tombe au milieu du camp, un peu vers l'avant
    const bL=(b0+b1)/2+1.8;
    // hauteur : 18 à 22 (deux dragons) ; réduite seulement si la crête sortait du cadre. Recalculée pendant la montée
    // (la caméra de l'ultime recule après le lancer) et lissée.
    const Hmax=big?22:20,v3=new THREE.Vector3();
    const fitH=()=>{let H=Hmax;try{for(let k=0;k<16;k++){const dH=bL-1.1*H;let ok=true;
      for(const f of [.15,.4,.6,.8,1]){const hm=HF[0]+(HF[1]-HF[0])*f,p=pt(G0()+Lc*f,dH-2+.3*H*hm);v3.set(p.x,H*hm*1.08,p.z).project(cam);if(v3.y>(f<.5?1:.9)||v3.z>1){ok=false;break}}
      if(ok||H<=13)break;H*=.97}}catch(e){}return H};
    // bout proche : pied et crête à moins de 0,8 du bord de l'écran, sinon la vague recule le long de sa crête
    const fitX=(H,dH)=>{let m=a1+.5-Lc/2;try{for(let k=0;k<40;k++){let ok=true;
      for(const [z,y] of [[.35,0],[.42,1]]){const p=pt(m+Lc/2,dH+z*H);v3.set(p.x,y*H,p.z).project(cam);if(Math.abs(v3.x)>.8){ok=false;break}}
      if(ok||m+Lc/2<a0-1)break;m-=.5}}catch(e){}return m};
    let Hh=fitH(),dHit=bL-1.1*Hh,tFit=maint();lm=fitX(Hh,dHit);
    const refit=()=>{if(maint()-tFit<90)return;tFit=maint();const H=fitH();Hh+=(H-Hh)*.35;dHit=bL-1.1*Hh;lm+=(fitX(Hh,dHit)-lm)*.35};
    const dO0=-4;    // départ : 4 unités derrière la position du choc (relatif à dHit) : elle se lève presque sur place
    const S={rise:.06,b:0,dO:dO0,tc:0,lt:0};   // S.dO : position du pied relative à dHit
    const rt=()=>EauVague3D.now();
    // embruns de la crête (arrachés vers l'arrière et vers le haut) et gouttes qui tombent de la lèvre, en temps réel
    const embruns=(w,now)=>{
     if(now-S.lt<(low?80:35)||w.h<2||S.tc)return;S.lt=now;
     for(let e=0;e<(low?1:2);e++){const q=w.pt(R(.1,.95));
     prt(c,{k:10,pal:3,x:q.x,y:q.y+.3,z:q.z,vx:-Fx*R(1.5,3),vy:R(1.2,2.6),vz:-Fz*R(1.5,3),g:-3,drag:1.2,w:R(1.1,1.8),h:R(.7,1.05),gw:.9,vie:R(420,620),a:.8,opt:1})}
     if(w.b>1.1&&Math.random()<.7){const q2=w.pt(R(.15,.95));prt(c,{k:1,pal:8,x:q2.x+Fx*w.h*.6,y:q2.y*.75,z:q2.z+Fz*w.h*.6,vx:Fx*R(1,3),vy:R(-1,1),vz:Fz*R(1,3),g:-13,w:R(.3,.45),h:R(.3,.45),vie:R(380,560),a:.95,sol:1,opt:1})}
    };
    VG=EauVague3D.vague(c,{X:[Xx,Xz],F:[Fx,Fz],L:Lc,bouts:[Math.min(.3,8/Lc),0],cap:1,hf:HF,mousse:{pals:[3,3,3,0],n:[3,9],t:.075,j0:.4},teinte:'thalassa',pilote:(w,now)=>{
     if(!S.tc)refit();
     let dO=dHit+S.dO,h=Hh*S.rise,b=S.b,col=0,dis=0,a=Math.min(1,S.rise*4);
     // choc (temps réel) : la masse d'eau s'affaisse vers l'avant et se déchire en 0,12 s ; plus rien avant 0,25 s
     if(S.tc){const e=(now-S.tc)/1000;b=3;const k=Math.min(1,e/.25);col=k;dO=dHit+e*2;
      dis=Math.min(.95,e/.12*.95);a=1-Math.max(0,Math.min(1,(e-.02)/.12))}
     const P=pt(lm,dO);w.O.x=P.x;w.O.z=P.z;w.h=h;w.b=b;w.col=col;w.ecume=0;w.dis=dis;w.a=a;w.ondu=.03;w.peel=.3;
     embruns(w,now)}});
    // la mer se retire sous le camp adverse, vers le large (traînées d'écume au sol)
    const retrait=()=>{if(Math.random()<(low?.3:.6)){const p2=pt(R(G0(),G1()),R(b0-1,b1+1.5));
     prt(c,{k:10,pal:3,x:p2.x,y:.1,z:p2.z,vx:-Fx*R(4,7),vy:0,vz:-Fz*R(4,7),drag:.8,w:R(.9,1.4),h:R(.3,.45),vie:R(380,520),a:.7,opt:1})}};
    await Promise.all([J.pose(u,{b:-.38,r:-1.1,l:-1.1},260),J.tw(260,p=>{S.rise=.06+.2*p;retrait()})]);
    J.jaw(u,1);
    await J.tw(360,p=>{S.rise=.26+.4*p;S.b=.5*p;S.dO=dO0+3*p;retrait()},J.easeOut);
    let tg=0;
    await J.tw(920,p=>{
     if(!hit){const q=Math.min(1,p/.46);S.rise=.66+.34*Math.min(1,q*1.6);S.dO=(dO0+3)*(1-Math.pow(q,1.05));S.b=.5+2.3*Math.pow(q,1.2)}
     if(p>.46&&!hit){
      S.rise=1;S.b=3;S.dO=0;S.tc=rt();tg=S.tc;
      doHit();J.shake(big?700:480);
      // la lèvre s'écrase : gerbe d'écume en particules (pas de masse opaque) sur toute la longueur, qui file vers l'avant
      const n=c.n2(9,16);
      for(let i=0;i<n;i++){const f=(i+.5)/n,q=VG.pt(f),la=G0()+f*Lc,p2=pt(la,dHit+R(.8,1.2)*Hh);
       prt(c,{k:10,pal:3,x:p2.x,y:R(.6,2.2),z:p2.z,vx:Fx*R(4,7),vy:R(3,6),vz:Fz*R(4,7),g:-7,drag:1.4,w:R(1.6,2.5),h:R(1.1,1.6),gw:1.1,vie:R(700,1000),a:.55,opt:i>9?1:0});
       prt(c,{k:10,pal:3,x:q.x,y:q.y*R(.75,.95),z:q.z,vx:Fx*R(3,5.5),vy:R(-1,1.5),vz:Fz*R(3,5.5),g:-12,drag:.9,w:R(1.3,2),h:R(.9,1.3),gw:.8,vie:R(600,850),a:.5,opt:1})}
      // sur chaque adversaire : gerbe ronde (paquets d'écume qui jaillissent et grosses gouttes rondes), couronne lobée
      fs.forEach(x=>{J.hopU(x,big?1.1:.8,440);
       const S0=c.versCam(c.sol(x),.4),sc=(big?1.25:1.1)*(T?1.2:1);
       for(let i=0;i<c.n2(2,3);i++){const a=i/3*6.283+R(-.4,.4),v=R(1.2,2.4);
        prt(c,{k:10,pal:3,x:S0.x+Math.cos(a)*.5,y:1.2,z:S0.z+Math.sin(a)*.4,vx:Math.cos(a)*v+Fx*2,vy:R(6,9),vz:Math.sin(a)*v*.6+Fz*2,g:-15,drag:.4,w:R(1,1.4)*sc,h:R(.8,1.05)*sc,gw:.5,vie:R(800,1000),a:.6})}
       for(let i=0;i<c.n2(4,8);i++){const a=R(0,6.283),v=R(2,4);
        prt(c,{k:1,pal:8,x:S0.x,y:2,z:S0.z,vx:Math.cos(a)*v+Fx*2,vy:R(5,9),vz:Math.sin(a)*v*.6+Fz*2,g:-16,w:R(.35,.55)*sc,h:R(.35,.55)*sc,vie:R(800,1050),a:1,sol:1,opt:i>4?1:0})}
       c.add({k:2,pal:3,x:S0.x,y:.02,z:S0.z,w:3*sc,h:1.6*sc,life:900,fin:.01,fout:.5,a:.85});
      });
      // nappe d'eau claire à bord d'écume : elle s'étale sur tout le camp dans le sens de la vague puis reflue vers le large
      const prof=Math.max(3.5,(b1-b0)/2+3.5);
      NP=EauVague3D.nappe(c,{teinte:'thalassa',pilote:(n,now)=>{const e=(now-tg)/1000;
       const s1=Math.min(1,e/.6),s2=Math.max(0,Math.min(1,(e-.85)/.8));
       const k1=1-Math.pow(1-s1,2),k2=s2*s2*(3-2*s2);
       n.R=prof*(.35+.75*k1)*(1-.55*k2);n.etire=(Lc*.45)/Math.max(1,n.R)*(.8+.2*k1);n.F=[Xx,Xz];
       const de=(b0+b1)/2+3.2*k1-4.5*k2,P=pt(lm+1.5,de);n.C.x=P.x;n.C.z=P.z;
       n.a=.92*Math.min(1,e/.12)*(1-k2)}});
     }
    },J.lin);
    // l'eau reflue vers le large en filets d'écume
    await J.tw(320,p=>{
     if(Math.random()<(low?.25:.5)){const p2=pt(R(G0(),G1()),R(b0,b1+.5));prt(c,{k:10,pal:3,x:p2.x,y:.12,z:p2.z,vx:-Fx*R(2,3.5),vy:0,vz:-Fz*R(2,3.5),drag:.6,w:R(1,1.5),h:R(.35,.5),vie:R(450,650),a:.6,opt:1})}
    },J.easeIn);
   }finally{doHit();J.jaw(u,0);m.fly=0;m.inner.position.y=0;
    // fin : la vague (déjà fondue) et la nappe s'effacent en douceur puis sont retirées et libérées
    if(VG)VG.fin(250);if(NP)NP.fin(450);
    restore()}
  },

  /* Raz-de-marée (cinématique longue, montée) : la marée monte autour de Thalassa (flaque qui s'étend, ondes) et une
     couronne de petites vagues à crête d'écume tourne autour d'elle ; l'eau se rassemble en grosses gouttes au-dessus
     d'elle (1300 ms comme defCharge). Correction 2 (14/12) : vagues (forme 8) au lieu de blocs (forme 9). */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();
   c.flaque({x:P.x,z:P.z},3.2,{life:1700,a:.8});
   const nv=c.n2(3,5);
   for(let i=0;i<nv;i++){const a0=i/nv*6.283;
    c.add({k:8,pal:8,w:2,h:.2,life:1250,fin:.1,fout:.3,a:.95,f:(q,ph)=>{const a=a0+ph*4.2,r=2.7-ph*.5;q.x=P.x+Math.cos(a)*r;q.z=P.z+Math.sin(a)*r;q.y=0;q.dx=0;q.dy=1;q.dz=0;
     q.gr=c.gauche(-Math.sin(a),Math.cos(a));q.h=.2+1.5*Math.sin(Math.min(1,ph*1.4)*Math.PI*.9);q.w=q.h*1.5+.4}})}
   c.emettre(1200,(ph)=>{
    if(Math.random()<(c.low()?.3:.6)){const a=R(0,6.283),r=R(1.6,2.8);
     c.add({k:1,x:P.x+Math.cos(a)*r,y:.3,z:P.z+Math.sin(a)*r,w:.26,h:.26,life:600,fin:.1,fout:.3,a:.95,opt:1,f:(q,qh)=>{q.x+=(P.x-q.x)*.06;q.z+=(P.z-q.z)*.06;q.y=.3+qh*3.4}})}
    // écume sur la crête des petites vagues qui tournent
    if(Math.random()<(c.low()?.15:.3)){const a=R(0,6.283),r=2.5;K3.ecume({x:P.x+Math.cos(a)*r,y:1.2,z:P.z+Math.sin(a)*r},1,{w:.9,h:.55,sp:.4,vy:.3,life:420})}
   });
   for(let i=0;i<3;i++){c.onde({x:P.x,z:P.z},.6,3+i,{life:650,pal:0});await J.wait(400)}
   await J.wait(100);
  }
 });
})();

/* ===== eau_nerys.js ===== */
/* Nérys (légendaire, « Dame des abysses », contrôle ; écailles bleu nuit #1a1a4a, reflets pervenche #7a8aff, blanc bleuté
   #bfe6ff, halo) : vraie eau des abysses pour ses attaques, par EauMoteur. Le moteur n'a pas de teinte violette :
   bleu profond (pal 1) pour l'eau, abysse lumineux (pal 9) pour les lueurs, blanc-bleu (pal 3) pour l'écume et le froid,
   et une lumière d'ambiance teintée pervenche (c.mood) pendant ses attaques.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Courant froid (basic) : A.proj (faceTo, pose 150, pose 90 sans attendre, vol 340 ms arc 0, dégâts à l'arrivée)
     - Gel du temps (special): cinematiques.js courantElectrique (tiré au sort par Cine.resolveAnim, premier libre du
                               tableau « eau » pour « nerys:special ») : faceTo, pose 220 (sans attendre), tw 320 easeOut,
                               secousse, tw 680 easeOut (dégâts dès la 1re image), tw 240 easeOut
     - Abysse (ult)           : cinematiques.js ereGlaciaire (premier libre pour « nerys:ult ») : faceTo, envol, pose 260
                               (sans attendre), tw 320 easeOut, tw 780 lin dégâts à p>.45, tw 260 easeIn
                               ALLONGÉE le 14/12 au soir (chute lisible) : +1,2 s en cinématique longue, +0,8 s en courte,
                               dégâts décalés d'autant (voir l'ultime plus bas)
     - Abysse (ult longue)    : pas de SIG.nerys : défaut du jeu defCharge = 1300 ms (remplacé par « charge », même durée)
   L'ultime touche TOUT le camp adverse (son f frappe foes(u)) même si ab.t vaut 'enemy' : l'eau vise donc J.foes(u). */
(()=>{
 if(!window.EauMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 const K3=EauMoteur.kit(3),K9=EauMoteur.kit(9);
 const VIOLET='#6a5ad8';
 const vivants=l=>(l||[]).filter(x=>x&&!x.dead&&x.m);
 /* ---- ultime « Abysse » (refaite le 14/12, demande du propriétaire : « l'écran s'assombrit, et l'ennemi tombe dans un trou
    noir en tourbillonnant ») : on déplace les VRAIS modèles ennemis. Nœud animé : m.fig (racine du dessin, sous
    m.inner) : m.outer (position, plaques de vie, anneau de cible) et m.inner (sauts, recul, mort) ne sont jamais touchés.
    Tout ce qui change est noté AVANT (position, rotation, échelle, visibilité de m.fig ; voile ; lumière) et rendu à
    l'identique : fin normale, retour à la place, combat quitté, délai maximal (garde toutes les 100 ms). ---- */
 const NR={act:new Map(),voile:null,moodR:null,lum:null,env:null,g:null,tok:0,wd:0,lim:0,J:null,lg:null};
 function nrRend1(m){const b=NR.act.get(m);if(!b)return;
  try{b.f.position.copy(b.p);b.f.rotation.copy(b.r);b.f.scale.copy(b.s);b.f.visible=b.v}catch(e){}NR.act.delete(m)}
 function nrRendre(){
  NR.tok++;
  for(const m of Array.from(NR.act.keys()))nrRend1(m);
  if(NR.voile){try{NR.voile.remove()}catch(e){}NR.voile=null}
  // lumière (correction du 14/12) : rendue propriété par propriété, seulement si elle porte encore NOTRE réglage
  // (intensité baissée / couleur teintée par l'ultime) : si le jeu l'a déjà remise (décor reconstruit, viewClear
  // qui ne remet que l'intensité…), on ne touche pas à ce qu'il a remis, mais on rend ce qu'il a laissé teinté.
  if(NR.moodR){NR.moodR=null;const L=NR.lum;NR.lum=null;
   if(L)try{if(L.hemi){if(L.hemi.intensity===L.h1)L.hemi.intensity=L.h0;if(L.hc0&&L.hc1&&L.hemi.color.equals(L.hc1))L.hemi.color.copy(L.hc0)}
    if(L.dl&&L.dl.intensity===L.d1)L.dl.intensity=L.d0}catch(e){}}
  if(NR.wd){clearInterval(NR.wd);NR.wd=0}
 }
 function nrGarde(){
  if(NR.wd)return;
  NR.wd=setInterval(()=>{let fin=true;
   try{fin=NR.J.G()!==NR.g||!document.body.classList.contains('battle')||performance.now()>NR.lim}catch(e){}
   if(fin)nrRendre()},100);
 }
 function nrPrend(m){
  if(!m||!m.fig||NR.act.has(m))return null;const f=m.fig;
  const b={f,p:f.position.clone(),r:f.rotation.clone(),s:f.scale.clone(),v:f.visible};NR.act.set(m,b);return b;
 }
 // voile sombre bleu-violet sur la scène 3D (sous les plaques de vie : z-index 1 < #hud 3), éclairci sur le gouffre
 function nrVoile(){
  if(NR.voile)return NR.voile;
  const gl=document.getElementById('gl');if(!gl||!gl.parentNode)return null;
  const d=document.createElement('div');d.className='nrVoile';
  d.style.cssText='position:fixed;left:0;top:0;right:0;bottom:0;pointer-events:none;z-index:1;opacity:0';
  gl.parentNode.insertBefore(d,gl.nextSibling);NR.voile=d;return d;
 }
 const _pv=typeof THREE!=='undefined'?new THREE.Vector3():null;
 function nrVoileMaj(J,P,rad,k){
  const d=NR.voile;if(!d)return;
  try{
   const cam=J.T3().camera,W=window.innerWidth,Hh=window.innerHeight;
   const pr=(x,z)=>{_pv.set(x,0,z).project(cam);return[(_pv.x+1)/2*W,(1-_pv.y)/2*Hh]};
   const c=pr(P.x,P.z),a=pr(P.x+rad,P.z),b=pr(P.x-rad,P.z),e=pr(P.x,P.z+rad),f=pr(P.x,P.z-rad);
   const rx=Math.max(60,Math.max(Math.abs(a[0]-c[0]),Math.abs(b[0]-c[0]))*1.05),ry=Math.max(40,Math.max(Math.abs(e[1]-c[1]),Math.abs(f[1]-c[1]))*1.25);
   // agrandissement du 14/12 : gouffre clair (on le voit), dégradé franc vers un bord presque noir
   d.style.background='radial-gradient(ellipse '+rx.toFixed(0)+'px '+ry.toFixed(0)+'px at '+c[0].toFixed(0)+'px '+c[1].toFixed(0)+'px,'+
    (NR.sombre?'rgba(26,14,64,.1) 0%,rgba(22,12,58,.26) 70%,rgba(12,6,34,.5) 100%)':'rgba(26,14,64,.16) 0%,rgba(22,12,58,.36) 70%,rgba(12,6,34,.66) 100%)');
  }catch(e){}
  d.style.opacity=String(Math.max(0,Math.min(1,k)));
 }
 /* taille du gouffre (agrandi le 14/12 sur « fais quelque chose de plus gros ») : le bord pervenche (rayon 1,15 rad) doit
    couvrir 55 % de la largeur de l'écran (≥ 45 % exigés). Si le camp adverse est au bord de l'écran, le centre glisse vers
    le milieu du terrain. Plafond : le halo sombre (rayon 1,3 rad) s'arrête avant les alliés et Nérys. Tous les
    adversaires sont dedans (à 0,9 rad au plus). Renvoie {P,rad}. */
 function nrTaille(J,u,fs,Z,pied){
  const P0={x:Z.cx,z:Z.cz},base=Math.max(Z.rx,Z.rz)*1.02;
  let cam=null,W=window.innerWidth;
  try{const T3=J.T3();cam=T3.camera;cam.updateMatrixWorld();W=T3.renderer.domElement.getBoundingClientRect().width||W}catch(e){cam=null}
  const al=[u];try{for(const a of vivants(J.allies(u)))if(al.indexOf(a)<0)al.push(a)}catch(e){}
  const ap=al.map(a=>{const h=J.upos(a);return{x:h.x,z:h.z}}),fp=fs.map((f,i)=>{const h=J.upos(f);return{x:h.x,z:h.z,r:Math.max(1.3,(pied&&pied[i]||0)*.6)}});   // pied : ailes comprises, d'où 0,6
  const cA=ap.reduce((s,p)=>({x:s.x+p.x/ap.length,z:s.z+p.z/ap.length}),{x:0,z:0});
  const larg=(P,Rv)=>{let a=1e9,b=-1e9;
   for(let i=0;i<36;i++){const t=i/36*6.283;_pv.set(P.x+Math.cos(t)*Rv,0,P.z+Math.sin(t)*Rv).project(cam);if(_pv.z>1)continue;const x=(_pv.x+1)/2*W;if(x<a)a=x;if(x>b)b=x}
   return b>a?(Math.min(W,b)-Math.max(0,a))/W:0};
  // centres possibles : celui du camp adverse, puis reculé derrière lui (s < 0, loin des alliés) pour laisser grandir le
  // gouffre sans toucher les alliés. Plafond : le bord pervenche (1,15 rad) reste à 1,6 unité de chaque allié.
  // (14/12, chute) : le pied de chaque adversaire (géants, titans, boss : large) doit tenir dans le gouffre
  const CS=[0,-.1,-.2,-.3,-.45,-.6,-.8].map(s=>{const P={x:P0.x+(cA.x-P0.x)*s*.5,z:P0.z+(cA.z-P0.z)*s*.5};let rMin=base,dA=1e9;
   for(const p of fp)rMin=Math.max(rMin,(Math.hypot(p.x-P.x,p.z-P.z)+p.r)/.9);
   for(const p of ap)dA=Math.min(dA,Math.hypot(p.x-P.x,p.z-P.z));
   return{P,rMin,rMax:Math.max(rMin,(dA-1.6)/1.15),r:rMin}});
  const S={P:{x:P0.x,y:0,z:P0.z},rad:Math.min(CS[0].rMax,CS[0].rMin*1.3),maj:null};
  if(!cam||!_pv)return S;
  // maj(rad) : le jeu recule la caméra pendant l'ultime (plan large) : revu à chaque image. Choisit le premier centre qui
  // atteint la moitié de l'écran (sinon le plus large), y glisse doucement, et renvoie la taille voulue (le gouffre ne
  // fait que grandir, sans dépasser le plafond du centre choisi).
  const choisir=()=>{let bc=null,bw=-1;
   for(const C of CS){let r=Math.max(C.r,C.rMin);while(r<C.rMax&&larg(C.P,r*1.15)<.55)r=Math.min(C.rMax,r+.25);C.r=r;
    const w=larg(C.P,r*1.15);if(w>=.55){bc=C;break}if(w>bw+.01){bw=w;bc=C}}
   return bc};
  let cur=choisir();S.P.x=cur.P.x;S.P.z=cur.P.z;S.rad=Math.max(S.rad,Math.min(cur.r,cur.rMax));
  S.maj=rc=>{try{cam.updateMatrixWorld();cur=choisir()||cur}catch(e){}
   S.P.x+=(cur.P.x-S.P.x)*.25;S.P.z+=(cur.P.z-S.P.z)*.25;
   // plafond recalculé au centre où l'on est vraiment (pendant le glissement)
   let dA=1e9;for(const p of ap)dA=Math.min(dA,Math.hypot(p.x-S.P.x,p.z-S.P.z));
   return Math.min(cur.r,Math.max(rc,(dA-1.6)/1.15,cur.rMin))};
  return S;
 }
 // hauteur (unités du monde) d'une colonne posée en P dont le sommet monte à « frac » de la hauteur de l'écran (depuis le
 // haut) ; D = profondeur de P vue de la caméra (le moteur borne chaque forme dressée à 0,42 D : on empile des tronçons)
 function nrHautEcran(J,P,frac){
  try{const cam=J.T3().camera,v=new THREE.Vector3(P.x,0,P.z).applyMatrix4(cam.matrixWorldInverse),D=-v.z,th=Math.tan(cam.fov*Math.PI/360);
   if(D<2)return{h:6,D:20};return{h:Math.max(4,(1-2*frac)*D*th-v.y),D}}catch(e){return{h:7,D:20}}
 }
 const _w=typeof THREE!=='undefined'?new THREE.Vector3():null,_o=typeof THREE!=='undefined'?new THREE.Vector3():null;
 // pose m.fig pour que le modèle soit au point monde (X,Y,Z), tourné de ry sur lui-même, penché de tz, à l'échelle sc
 // (14/12, chute) tx : penché vers l'avant ; vis : false = caché (englouti), sinon visibilité d'origine
 function nrPose(o,tok,X,Y,Z,ry,tz,sc,tx,vis){
  if(tok!==NR.tok||!NR.act.has(o.m))return;
  const m=o.m,b=o.b,f=b.f,inn=m.inner;
  inn.updateWorldMatrix(true,false);
  m.outer.getWorldPosition(_o);_w.set(X,_o.y+Y,Z);
  inn.worldToLocal(_w);inn.worldToLocal(_o);
  f.position.set(b.p.x+_w.x-_o.x,b.p.y+_w.y-_o.y,b.p.z+_w.z-_o.z);
  f.rotation.set(b.r.x+(tx||0),b.r.y+ry,b.r.z+tz);
  f.scale.set(b.s.x*sc,b.s.y*sc,b.s.z*sc);
  f.visible=vis===false?false:b.v;
 }
 // (14/12, chute) taille réelle d'un modèle : boîte MONDE de ses maillages visibles sous m.fig (le .glb est sous m.fig
 // pour tous les constructeurs : buildDragon, buildHuman, Ennemis3D, Boss3D / buildTitanGLB, creatures.js).
 // Renvoie {h: hauteur du sommet au-dessus du sol, pied: demi-largeur au sol}
 const _bx=typeof THREE!=='undefined'?new THREE.Box3():null,_bt=typeof THREE!=='undefined'?new THREE.Box3():null;
 function nrBoite(m){
  try{if(!m||!m.fig)return null;m.outer.updateMatrixWorld(true);_bx.makeEmpty();let n=0;
   const vu=o=>{for(let p=o;p;p=p.parent){if(!p.visible)return false;if(p===m.fig)return true}return true};
   m.fig.traverse(o=>{if(!o.isMesh||!o.geometry||!vu(o))return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    _bt.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);_bx.union(_bt);n++});
   if(!n)return null;const y0=m.outer.getWorldPosition(_o).y;
   const h=Math.max(.6,Math.min(40,_bx.max.y-y0)),pied=Math.max(.5,Math.min(20,Math.max(_bx.max.x-_bx.min.x,_bx.max.z-_bx.min.z)/2));
   return{h,pied}}catch(e){return null}
 }

 EauMoteur.dragon('nerys',{
  pal:1,

  /* Courant froid : un courant d'eau sombre torsadé (deux rubans qui s'enroulent l'un autour de l'autre, comme sur
     l'icône) file de sa gueule à la cible dans une buée froide ; il s'enroule autour d'elle en spirale et la freine
     (−20 % de jauge) : un anneau de givre pâle à ses pieds. */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;
   await J.faceTo(u,J.upos(t));await J.pose(u,{b:-.3},150);J.jaw(u,1);J.pose(u,{b:.25},90);
   const a=J.mouthP(u).clone(),to=J.wp(t,1.2);
   const dx=to.x-a.x,dy=to.y-a.y,dz=to.z-a.z,L=Math.hypot(dx,dy,dz)||1,ux=dx/L,uy=dy/L,uz=dz/L;
   // repère perpendiculaire au vol pour la torsade
   let px=-uz,pz=ux,py=0;{const l=Math.hypot(px,pz)||1;px/=l;pz/=l}
   const qx=uy*pz-uz*py,qy=uz*px-ux*pz,qz=ux*py-uy*px;
   let lt=0;
   // correction 3 (14/12) : plus de losanges pâles (ils se lisaient comme des éclats de glace) : deux longs rubans
   // d'eau bleu nuit qui se chevauchent en torsade, chacun avec une crête pervenche, sans buée givrée
   await c.tir(a,to,340,{sc:.85,arc:0,pal:1,pendant:(p,b)=>{
    const now=performance.now();if(now-lt<(c.low()?50:25))return;lt=now;
    for(let k=0;k<2;k++){const ph0=k*Math.PI;   // deux rubans en hélice qui restent derrière la tête
     const s=Math.max(0,p-.06),ang=s*L*1.6+ph0,r=.3;
     const cx=a.x+dx*s,cy=a.y+dy*s,cz=a.z+dz*s,cs=Math.cos(ang)*r,sn=Math.sin(ang)*r,X=cx+px*cs+qx*sn,Y=cy+py*cs+qy*sn,Z=cz+pz*cs+qz*sn;
     // tangente de l'hélice : le ruban suit la torsade
     const tx=ux+(-px*Math.sin(ang)+qx*Math.cos(ang))*.45,ty=uy+(-py*Math.sin(ang)+qy*Math.cos(ang))*.45,tz=uz+(-pz*Math.sin(ang)+qz*Math.cos(ang))*.45;
     c.add({k:0,pal:1,x:X,y:Y,z:Z,dx:tx,dy:ty,dz:tz,w:.62,h:2.2,life:280,fin:.04,fout:.6,a:.97,opt:1});
     if(!c.low())c.add({k:0,pal:14,x:X+(px*cs+qx*sn)*.35,y:Y+(py*cs+qy*sn)*.35,z:Z+(pz*cs+qz*sn)*.35,dx:tx,dy:ty,dz:tz,w:.26,h:1.9,life:240,fin:.04,fout:.6,a:.95,opt:1})}
    if(Math.random()<.35)c.add({k:5,pal:1,x:b.x,y:b.y,z:b.z,vx:rs()*2,vy:R(.5,2),vz:rs()*2,up:-10,w:.12,h:.4,life:360,fin:.05,fout:.5,a:.95,opt:1,sol:1});
   }});
   J.jaw(u,0);J.shake(180);ap();
   if(J.V()&&t&&t.m){
    // correction 2 (14/12) : éclaboussure d'eau sombre violacée (pervenche), reculée loin de la plaque de vie
    const S=c.versCam(c.sol(t),-.7),Wt=J.wp(t,1.1);
    c.add({k:2,pal:14,x:S.x,y:.02,z:S.z,w:2.8,h:1.8,life:560,fin:.01,fout:.5,a:.95});
    c.add({k:4,pal:1,x:S.x,y:.033,z:S.z,w:2.4,h:2,dx:rs(),dz:rs(),life:1000,fin:.03,fout:.5,a:.7});
    c.add({k:4,pal:14,x:S.x,y:.035,z:S.z,w:1.8,h:1.5,dx:rs(),dz:rs(),life:900,fin:.03,fout:.5,a:.9});
    K3.ecume({x:S.x,y:.9,z:S.z},c.n2(1,2),{w:1.2,h:.8,sp:1.2});
    c.gouttes({x:Wt.x,y:Wt.y,z:Wt.z},c.n2(4,7),{pal:14,sp:3,up:4,grav:12,taille:1.1,life:600});
    for(let i=0;i<c.n2(2,4);i++)c.add({k:1,pal:1,x:Wt.x,y:Wt.y+.3,z:Wt.z,vx:rs()*3.5,vy:R(2,4),vz:rs()*3.5,up:-12,w:.32,h:.32,life:R(480,640),fin:.03,fout:.35,a:1,sol:1});
    // le courant s'enroule autour de la cible (spirale qui descend)
    for(let k=0;k<c.n2(2,3);k++){const a0=k/3*6.283;
     c.add({k:0,pal:k%2?14:1,w:.45,h:1.3,life:520,fin:.05,fout:.5,a:.95,f:(q,ph)=>{const an=a0+ph*8,r=1.15-ph*.35;q.x=S.x+Math.cos(an)*r;q.z=S.z+Math.sin(an)*r*.8;q.y=2.1-ph*1.7;q.dx=-Math.sin(an);q.dz=Math.cos(an);q.dy=-.35}})}
    // le courant freine la cible (−20 % de jauge) : un anneau d'eau sombre à bord pervenche qui se resserre
    c.add({k:7,pal:14,x:S.x,y:.05,z:S.z,w:3,h:3,life:800,fin:.03,fout:.4,a:.95,f:(q,ph)=>{q.w=q.h=3-1.4*ph}});
    c.add({k:7,pal:1,x:S.x,y:.048,z:S.z,w:3.3,h:3.3,life:800,fin:.03,fout:.4,a:.85,f:(q,ph)=>{q.w=q.h=3.3-1.4*ph}});
   }
  },

  /* Gel du temps : un grand sablier d'eau pervenche se forme au-dessus de la cible (deux coupes PLEINES faites de
     grosses gouttes rondes à bord sombre qui tournent, un filet d'eau continu par le col, comme sur l'icône) ; au moment
     des dégâts le temps s'arrête : les gouttes et le filet se figent et se givrent, un sceau de givre et un anneau
     sombre s'ouvrent sous la cible (ÉTOURDIE) ; puis tout fond. Correction 2 (14/12) : plus de traits fins (ils se
     lisaient comme un X) ; coupes en gouttes 1,5 fois plus grandes, teinte pervenche (pal 14). */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big;
   const tg=ab.t==='enemy'&&t&&!t.dead?t:c.fs[0];
   const cPos=tg?J.wp(tg,0):J.center(u);
   const restore=c.mood(VIOLET,.45,.42);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const parts=[];let gel=0,fondu=1;   // gel : 0 = le temps coule, 1 = figé
   try{
    await J.faceTo(u,cPos);
    J.pose(u,{b:.35,r:-1.0,l:-1.0},220);J.jaw(u,1);
    const S=tg?c.versCam(c.sol(tg),.5):{x:cPos.x,y:0,z:cPos.z};
    // hauteur bornée : le haut du sablier reste sous les plaques de nom (plan large)
    let Hs=big?4.6:4.2;const y0=2.2;
    try{const hm=EauMoteur.hautMax(S,3)*.85;if(hm<y0+Hs+1.2)Hs=Math.max(2.6,hm-y0-1.2)}catch(e){}
    const y1=y0+Hs,ym=(y0+y1)/2,Rb=Hs*.34,k=Hs/4.2;   // sablier au-dessus de la tête
    // les deux coupes PLEINES : une grosse goutte d'eau ronde (bord sombre, reflet) par coupe, qui « tourne » (reflets
    // qui glissent) ; quelques gouttes plus petites tournent autour ; cadre du sablier : 3 montants d'eau sombre
    const bulbe=(yc,haut)=>{
     parts.push(c.add({k:1,pal:14,x:S.x,y:yc,z:S.z,w:.2,h:.2,life:1e7,fin:0,fout:0,a:0,f:(q)=>{const e=Math.min(1,q.age/300);
      const pl=haut?1-.25*Math.min(1,q.age/900):.75+.25*Math.min(1,q.age/900);   // le haut se vide, le bas se remplit
      q.w=q.h=2.7*k*e*(gel?1:pl);q.a=.92*e*fondu;if(gel)q.pal=3}}));
     parts.push(c.add({k:1,gr:1,pal:3,x:S.x,y:yc,z:S.z,w:.2,h:.2,life:1e7,fin:0,fout:0,a:0,f:(q)=>{const e=Math.min(1,q.age/300);q.w=q.h=2.95*k*e;q.a=.8*e*fondu}}));
     for(let j=0;j<c.n2(3,5);j++){const a0=j/5*6.283;
      parts.push(c.add({k:1,pal:j%2?9:14,w:.42*k,h:.42*k,life:1e7,fin:0,fout:0,a:0,opt:1,f:(q)=>{const an=a0+(gel?q.ga:q.age/1000*(haut?1.8:-1.8));if(!gel)q.ga=q.age/1000*(haut?1.8:-1.8);
       q.x=S.x+Math.cos(an)*Rb*1.05;q.z=S.z+Math.sin(an)*Rb*.9;q.y=yc+Math.sin(an*2)*.25;q.a=Math.min(1,q.age/300)*.95*fondu;if(gel)q.pal=3}}))}
    };
    bulbe(y0+Hs*.24,false);bulbe(y0+Hs*.76,true);
    for(let j=0;j<3;j++){const a0=j/3*6.283+.5;
     parts.push(c.add({k:0,pal:1,w:.16*k,h:Hs+.3,life:1e7,fin:0,fout:0,a:0,opt:1,dx:0,dy:1,dz:0,f:(q)=>{const an=a0+(gel?q.ga:q.age/1000*.5);if(!gel)q.ga=q.age/1000*.5;
      q.x=S.x+Math.cos(an)*Rb*1.3;q.z=S.z+Math.sin(an)*Rb*1.1;q.y=ym;q.a=Math.min(1,q.age/300)*.85*fondu}}))}
    // les deux « verres » : écume en anneau en haut et en bas
    for(const hh of [0,1])for(let j=0;j<c.n2(3,5);j++){const a0=j/5*6.283;
     parts.push(c.add({k:10,pal:3,w:1*k,h:.45*k,life:1e7,fin:0,fout:0,a:0,opt:1,f:(q)=>{const an=a0+(gel?q.ga:q.age/1000*.8);if(!gel)q.ga=q.age/1000*.8;
      q.x=S.x+Math.cos(an)*Rb*1.2;q.z=S.z+Math.sin(an)*Rb*1.05;q.y=y0-.15+hh*(Hs+.3);q.a=Math.min(1,q.age/300)*.9*fondu}}))}
    // eau qui remplit la coupe du bas
    const fond=c.add({k:16,pal:14,x:S.x,y:y0-.15,z:S.z,w:.1,h:.05,life:1e7,fin:0,fout:0,a:.7,f:(q)=>{if(!gel){const e=Math.min(1,q.age/700);q.w=Rb*1.6*e;q.h=Rb*.8*e}}});
    parts.push(fond);
    // filet d'eau continu dans le col (deux rubans superposés, pervenche et cyan)
    const filet=c.add({k:0,pal:14,x:S.x,y:ym,z:S.z,dx:0,dy:-1,dz:0,w:.36*k,h:Hs*.5,life:1e7,fin:0,fout:0,a:.97});parts.push(filet);
    const filet2=c.add({k:0,pal:9,x:S.x,y:ym,z:S.z,dx:0,dy:-1,dz:0,w:.2*k,h:Hs*.45,life:1e7,fin:0,fout:0,a:.9});parts.push(filet2);
    const goutteCol=()=>{if(gel)return;c.add({k:1,pal:14,x:S.x+rs()*.06,y:ym,z:S.z,vy:-3,up:-9,w:.22,h:.22,life:340,fin:.05,fout:.3,a:.95,opt:1,
     f:(q,ph,s)=>{if(gel){q.vy=0;q.pal=3;return}q.vy+=q.up*s;q.y+=q.vy*s;if(q.y<y0+.1)q.life=q.age+1}})};
    // sous la cible : l'eau sombre tourne doucement (le temps s'écoule) + anneau sombre (lisible au plan large)
    parts.push(c.add({k:6,pal:14,x:S.x,y:.045,z:S.z,w:.3,h:.3,life:1e7,fin:0,fout:0,a:.8,f:(q)=>{if(!gel){const e=Math.min(1,q.age/320);q.w=q.h=.4+2.4*e}}}));
    parts.push(c.add({k:7,pal:1,x:S.x,y:.05,z:S.z,w:.3,h:.3,life:1e7,fin:0,fout:0,a:.95,f:(q)=>{const e=Math.min(1,q.age/320);q.w=q.h=.4+3.4*e;q.a=.95*fondu}}));
    let lt=0;
    await J.tw(320,p=>{const now=performance.now();if(now-lt>(c.low()?70:35)){lt=now;goutteCol()}
     if(Math.random()<(c.low()?.2:.4))c.add({k:1,pal:9,x:S.x+rs()*2,y:R(.4,2),z:S.z+rs()*1.6,vy:.6,w:.12,h:.12,life:500,fin:.2,fout:.5,a:.9,opt:1});
    },J.easeOut);
    J.shake(big?980:720);
    await J.tw(680,p=>{
     if(!hit){doHit();gel=1;
      // le temps s'arrête : le filet se fige et se givre, sceau de givre, buée froide, gouttes figées autour de la cible
      if(filet){filet.pal=3;filet.w=.3}if(filet2){filet2.pal=3}
      c.givre(S,big?2.4:2,{gr:1,pal:3,life:1100,age:400,a:.85});
      K3.brume({x:S.x,y:1,z:S.z},c.n2(1,2),{gr:1,a:.45,w:1.8,h:1.3,vy:.1});
      for(let i=0;i<c.n2(5,9);i++){const an=R(0,6.283),r=R(.9,1.6);
       c.add({k:1,pal:i%2?3:14,x:S.x+Math.cos(an)*r,y:R(.4,2.2),z:S.z+Math.sin(an)*r*.8,w:R(.2,.3),h:R(.2,.3),life:900,fin:.02,fout:.35,a:.95,opt:1})}
      c.onde(S,.4,2,{life:600,pal:3});
     }
     // à la fin, le sablier fond doucement (courbe easeOut : p>.8 = dernier tiers du temps)
     if(p>.8){fondu=Math.max(0,1-(p-.8)/.2);for(const q of parts)if(q)q.a=Math.min(q.a,.95*fondu)}
    },J.easeOut);
    for(const q of parts)if(q)q.life=q.age+1;
    // tout fond : gouttes qui retombent
    c.gouttes({x:S.x,y:ym,z:S.z},c.n2(3,6),{pal:14,sp:1.5,up:.5,grav:10,taille:1,life:500});
    await J.tw(240,()=>{},J.easeOut);
   }finally{doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);for(const q of parts)if(q)q.life=Math.min(q.life,q.age+1);restore()}
  },

  /* Abysse (refaite le 14/12) : Nérys s'élève, l'écran s'assombrit (voile bleu-violet, lumière baissée) ; sous tout le
     camp adverse s'ouvre un trou noir : disque d'un noir profond, bord pervenche lumineux qui tourne, eau, écume et lueurs
     aspirées en spirale vers le centre. Les adversaires y tombent EN TOURBILLONNANT : chacun tourne sur lui-même, est
     entraîné en spirale vers le centre, rétrécit et s'enfonce. Aux dégâts, l'abysse les recrache : geyser sombre à
     écume au centre et à la place de chacun, ils jaillissent, retombent à leur place, l'écran se rallume.
     Minutage d'origine (ereGlaciaire) : faceTo, pose 260 (sans attendre), tw 320 easeOut, tw 780 lin dégâts à
     p>.45, tw 260 easeIn. Graphismes bas : même idée, moitié moins de gouttes, d'écume et de rubans.
     Chute rendue lisible (14/12 au soir, le propriétaire : « le gouffre est pas assez gros et l'ennemi ne tombe pas dedans ») :
     l'ultime est ALLONGÉE (accord du chantier : +1,2 s en cinématique longue, +0,8 s en courte, dégâts décalés d'autant :
     tw 320, puis tw 780+EXT dégâts à (351+EXT)/(780+EXT), puis tw 260) ; chaque adversaire, géants / boss / titans compris,
     est arraché de sa place, fait plus d'un tour de spirale sur le gouffre en se penchant et en tournant sur lui-même, laisse
     un sillage d'écume, rétrécit et s'enfonce à travers le disque noir (≈ 1,3 à 1,7 s de chute à ×1). */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,big=c.big,low=c.low();
   const fs=vivants(J.foes(u)),tgt=c.ab.t==='enemy'&&t&&!t.dead?J.upos(t).clone().setY(1.2):J.center(u);
   // cinématique longue (sa montée « charge » vient d'être jouée pour Nérys) : +1,2 s ; courte : +0,8 s (dégâts décalés d'autant)
   const lg=!!(NR.lg&&NR.lg.u===u&&performance.now()-NR.lg.t<6000);NR.lg=null;
   const EXT=lg?1100:740,T1=320,T2=780+EXT,TH=T1+351+EXT,pH=(351+EXT)/T2;
   if(NR.act.size||NR.voile||NR.moodR)nrRendre();   // reste d'une ultime précédente : tout rendre d'abord
   NR.J=J;NR.g=J.G();NR.lim=performance.now()+20000;try{NR.env=J.T3().envName}catch(e){NR.env=null}
   {let L=null;try{const T3=J.T3();L={hemi:T3.hemi||null,dl:T3.dl||null};L.h0=L.hemi?L.hemi.intensity:0;L.d0=L.dl?L.dl.intensity:0;L.hc0=L.hemi?L.hemi.color.clone():null}catch(e){L=null}
    const SOMBRE=/nuit|volcan/.test(String(NR.env||''));NR.sombre=SOMBRE;   // (15/12) décors déjà sombres : on baisse moins
    NR.moodR=c.mood(VIOLET,SOMBRE?.8:.6,SOMBRE?.74:.54);
    if(L){L.h1=L.hemi?L.hemi.intensity:0;L.d1=L.dl?L.dl.intensity:0;L.hc1=L.hemi?L.hemi.color.clone():null}NR.lum=L}
   const tok=NR.tok;nrGarde();
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const T=[];
   try{
    await J.faceTo(u,tgt);
    m.fly=1;J.pose(u,{b:-.45},260);J.jaw(u,1);
    const Z=c.zone(fs)||{cx:tgt.x,cz:tgt.z,rx:3,rz:3};
    // agrandi le 14/12 : le gouffre domine l'écran (≥ 45 % de sa largeur), voir nrTaille ; kz = échelle des éléments
    const MB=fs.map(x=>nrBoite(x.m));   // hauteur et pied réels de chaque modèle (géants, titans compris)
    const TL=nrTaille(J,u,fs,Z,MB.map(b=>b?b.pied:0)),P=TL.P,P0x=P.x,P0z=P.z;let rad=TL.rad,kz=Math.max(1,Math.min(2.6,rad/4.6)),lm=0;
    const grandit=()=>{if(!TL.maj)return;const now=performance.now();if(now-lm<45)return;lm=now;   // suit le recul de la caméra
     const r=TL.maj(rad);if(r>rad){rad+=Math.min(r-rad,Math.max(.4,(r-rad)*.55));kz=Math.max(1,Math.min(2.6,rad/4.6))}};
    // les modèles qui vont tomber : TOUS les adversaires (14/12 au soir : géants, boss et titans compris)
    const ch=[];
    fs.forEach((x,i)=>{if(!x.m||!x.m.fig||!x.m.inner||!x.m.outer)return;const b=nrPrend(x.m);if(!b)return;
     const H=J.upos(x),dx=H.x-P.x,dz=H.z-P.z,mb=MB[i]||{h:2.5,pied:1.2};
     ch.push({x,m:x.m,b,hx:H.x,hz:H.z,r0:Math.hypot(dx,dz),a0:Math.atan2(dz,dx),sz:Math.min(1.6,x.m.size||1),h0:mb.h,pd:mb.pied,
      d0:Math.min(200,i*50),f:0,cx:H.x,cy:0,cz:H.z,ry:0,tz:0,tx:0,sc:1,mort:false,lt:0,nt:0})});
    // état d'ouverture du gouffre : ouv (0..1), noir (opacité du cœur), aspi (force d'aspiration)
    const E={ouv:0,noir:0,aspi:0,rot:0};
    const voile=nrVoile();
    // ---- le gouffre (posé au sol) ----
    const fl=c.add({k:4,pal:15,x:P.x,y:.032,z:P.z,w:.5,h:.5,life:1e7,fin:0,fout:0,a:0,f:q=>{q.x=P.x;q.z=P.z;q.w=q.h=rad*2.4*E.ouv;q.a=.9*E.noir}});T.push(fl);
    const tbV=c.add({k:6,pal:14,x:P.x,y:.04,z:P.z,w:.5,h:.5,life:1e7,fin:0,fout:0,a:0,f:q=>{q.x=P.x;q.z=P.z;q.w=q.h=rad*2.25*E.ouv;q.a=.55*E.noir}});T.push(tbV);
    const tbC=c.add({k:6,pal:15,x:P.x,y:.044,z:P.z,w:.5,h:.5,life:1e7,fin:0,fout:0,a:0,f:q=>{q.x=P.x;q.z=P.z;q.w=q.h=rad*1.75*E.ouv;q.a=E.noir}});T.push(tbC);
    // cœur noir profond (teinte 15 du moteur, noir abyssal) : couches sombres empilées (cache les modèles enfoncés)
    for(const [s,y] of [[1.7,.046],[1.3,.048],[.9,.05]]){
     T.push(c.add({k:4,pal:15,x:P.x,y,z:P.z,w:.5,h:.5,life:1e7,fin:0,fout:0,a:0,f:q=>{q.x=P.x;q.z=P.z;q.w=q.h=rad*s*E.ouv;q.a=E.noir}}));
     T.push(c.add({k:6,pal:15,x:P.x,y:y+.001,z:P.z,w:.5,h:.5,life:1e7,fin:0,fout:0,a:0,f:q=>{q.x=P.x;q.z=P.z;q.w=q.h=rad*s*.92*E.ouv;q.a=E.noir}}))}
    // paroi qui plonge : anneau noir juste à l'intérieur du bord pervenche (dégradé de profondeur)
    T.push(c.add({k:7,pal:15,x:P.x,y:.051,z:P.z,w:.5,h:.5,life:1e7,fin:0,fout:0,a:0,f:q=>{q.x=P.x;q.z=P.z;q.w=q.h=rad*1.8*E.ouv;q.a=.8*E.noir}}));
    // bord lumineux pervenche : anneaux + rubans qui tournent sur le pourtour
    const ann=[[2.12,14,1],[2.02,14,.95],[1.9,3,.75],[2.3,14,.6]];
    for(const [s,pl,a] of ann)T.push(c.add({k:7,pal:pl,x:P.x,y:.052,z:P.z,w:.5,h:.5,life:1e7,fin:0,fout:0,a:0,f:q=>{q.x=P.x;q.z=P.z;q.w=q.h=rad*s*E.ouv;q.a=a*E.noir}}));
    const nR=c.n2(9,18);
    for(let i=0;i<nR;i++){const a0=i/nR*6.283,pl=i%3===2?1:14;   // (15/12) plus de cyan : il faisait « éclats de verre »
     T.push(c.add({k:0,pal:pl,w:.5,h:2,life:1e7,fin:0,fout:0,a:0,opt:i>10?1:0,L:i===0?1.1:0,f:q=>{
      const an=a0+E.rot*1.15,r=rad*.99*E.ouv;q.x=P.x+Math.cos(an)*r;q.z=P.z+Math.sin(an)*r;q.y=.14*kz+.06*Math.sin(an*3+E.rot);
      q.dx=-Math.sin(an);q.dz=Math.cos(an);q.dy=0;q.w=.55*kz;q.h=2.4*kz*E.ouv;q.a=.78*E.noir}}))}
    // embruns qui tournent sur le bord (le gouffre a du volume : une lèvre d'eau pervenche qui bouillonne)
    const nE=c.n2(5,10);
    for(let i=0;i<nE;i++){const a0=(i+.5)/nE*6.283;
     T.push(c.add({k:3,pal:i%2?14:1,w:.5,h:.5,life:1e7,fin:0,fout:0,a:0,opt:1,f:q=>{
      const an=a0+E.rot*1.15,r=rad*1.06*E.ouv;q.x=P.x+Math.cos(an)*r;q.z=P.z+Math.sin(an)*r;q.y=.3*kz+.15*Math.sin(an*2+E.rot*3);
      q.w=1.7*kz;q.h=.9*kz;q.a=.6*E.noir}}))}
    // lueur violette au cœur (éclaire les modèles qui tombent) : un anneau diffus au sol, plus de bille (correction 14/12)
    T.push(c.add({k:7,pal:14,x:P.x,y:.053,z:P.z,w:.5,h:.5,life:1e7,fin:0,fout:0,a:0,L:1.2,f:q=>{q.x=P.x;q.z=P.z;q.a=.5*E.noir;q.w=q.h=rad*.74*E.ouv}}));
    // bras d'eau et d'écume qui s'enroulent vers le centre
    const nb=c.n2(4,6),nj=c.n2(3,4);
    for(let i=0;i<nb;i++)for(let j=0;j<nj;j++){const a0=i/nb*6.283,fo=j/nj;
     T.push(c.add({k:0,pal:j%2?14:1,w:.6*kz,h:1.7*kz,life:1e7,fin:0,fout:0,a:0,opt:j>2?1:0,f:q=>{
      const ph=(fo+E.rot*.32)%1,r=rad*E.ouv*(1-ph*.88),an=a0+ph*3.6+E.rot*.8;
      q.x=P.x+Math.cos(an)*r;q.z=P.z+Math.sin(an)*r;q.y=(.2-ph*.12)*kz;q.w=.6*kz;q.h=1.7*kz;
      q.dx=-Math.sin(an)-Math.cos(an)*.55;q.dz=Math.cos(an)-Math.sin(an)*.55;q.dy=-.08;q.a=.75*Math.sin(ph*Math.PI)*E.aspi}}))}
    // tourbillon qui suit chaque adversaire pendant sa chute
    ch.forEach(o=>T.push(c.add({k:6,pal:14,x:o.hx,y:.055,z:o.hz,w:.5,h:.5,life:1e7,fin:0,fout:0,a:0,opt:1,f:q=>{
     const s=Math.max(o.sz,Math.min(4,o.pd*.9));q.x=o.cx;q.z=o.cz;q.w=q.h=(1.4+1.4*o.f)*s*(1-o.f*.6);q.a=hit?0:.9*Math.min(1,o.f*4)}})));
    // (15/12) contre-jour pervenche derrière chaque adversaire qui tombe (vu de la caméra) : sa silhouette sombre se
    // détache sur une brume claire au lieu de se perdre dans le disque noir ; il attire aussi la lumière d'appoint du jeu
    ch.forEach(o=>T.push(c.add({k:3,pal:14,w:.5,h:.5,life:1e7,fin:0,fout:0,a:0,L:0,f:q=>{
     const v=hit?0:Math.min(1,o.f*6)*(1-lis((o.f-.8)/.17));
     const B=c.versCam({x:o.cx,y:0,z:o.cz},-(.35+Math.min(3,o.pd)*.55)),hh=Math.min(9,o.h0);
     q.x=B.x;q.z=B.z;q.y=Math.max(.3,o.cy+hh*o.sc*.55);q.w=(Math.min(6,o.pd)*2.2+1.4)*o.sc;q.h=(hh*1.25+.9)*o.sc;
     q.a=(NR.sombre?.72:.55)*v;q.L=.45*v}})));
    // halo de Nérys pendant l'envol
    for(let i=0;i<c.n2(5,8);i++){const a0=i/8*6.283;
     T.push(c.add({k:1,pal:9,w:.22,h:.22,life:1e7,fin:0,fout:0,a:.95,opt:1,f:q=>{const W=J.wp(u,1.6),an=a0+q.age/1000*3;q.x=W.x+Math.cos(an)*1.3;q.z=W.z+Math.sin(an)*1.3;q.y=W.y+Math.sin(an*2)*.2}}))}
    // écume, eau et lueurs aspirées (nées en continu tant que le gouffre avale)
    const aspire=()=>{const an=R(0,6.283),r0=rad*R(.75,1.12),kd=Math.random(),pl=kd<.4?14:kd<.7?9:14;
     const sk=Math.sqrt(kz)*1.15;
     c.add({k:kd<.4?10:1,pal:pl,w:(kd<.4?.9:.26)*sk,h:(kd<.4?.5:.26)*sk,life:R(520,720),fin:.12,fout:.3,a:.95,opt:1,f:(q,ph)=>{
      const r=r0*(1-ph*.95),a=an+ph*ph*4.2;q.x=P.x+Math.cos(a)*r;q.z=P.z+Math.sin(a)*r;q.y=(.22+(1-ph)*.5-ph*.3)*sk}})};
    // ---- la chute d'un modèle : f = 0 (à sa place) .. 1 (englouti) ----
    // (14/12 au soir) arraché de sa place (il se soulève et se penche), il fait 1,6 tour de spirale sur le gouffre en
    // tournant sur lui-même et en se rapprochant du centre (un modèle déjà au centre, un géant seul, est d'abord emporté
    // sur un cercle), puis à partir de f = .7 il rétrécit et s'enfonce à travers le disque noir ; caché à f > .97.
    const TOUR=6.283*1.6,lis=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
    const chute=(o,f)=>{
     o.f=f;const g=f>.7?Math.pow((f-.7)/.3,1.3):0;
     // rayon : d'abord emporté jusqu'à la bande du tourbillon (0,6 rad, ou sa place s'il est plus loin), puis la spirale se
     // resserre vers le centre, puis il plonge au cœur
     const Rw=Math.max(o.r0,Math.max(rad*.3,Math.min(rad*.6,rad*.95-o.pd))),s1=lis(f/.25),s2=lis((f-.2)/.55),s3=Math.max(0,Math.min(1,(f-.72)/.28));
     let r=o.r0+(Rw-o.r0)*s1;r=r*(1-s2)+rad*.18*s2;r=r*(1-s3)+rad*.04*s3;
     const e=s2,an=o.a0+TOUR*Math.pow(f,1.15);
     // (le centre du gouffre peut glisser pendant l'ultime : départ exact de sa place, arrivée au centre du moment)
     o.cx=P0x+Math.cos(an)*r+(P.x-P0x)*e;o.cz=P0z+Math.sin(an)*r+(P.z-P0z)*e;
     o.sc=f<.7?1-.3*Math.pow(f/.7,1.4):.7*(1-.92*g);
     const lev=f<.3?.45*Math.min(1.6,o.sz)*Math.sin(Math.PI*f/.3):0;
     o.cy=lev-(o.h0*o.sc+.5)*g;
     o.ry=(f*1.3+f*f*f*3)*6.283;o.tz=.5*Math.sin(Math.PI*Math.min(1,f/.8));o.tx=.28*Math.sin(Math.PI*f);
     nrPose(o,tok,o.cx,o.cy,o.cz,o.ry,o.tz,o.sc,o.tx,f<.97);
     // sillage : écume et lueurs posées sur le chemin de la spirale (on lit le tour qu'il fait)
     const now=performance.now();
     if(f>.03&&f<.9&&now-o.lt>(low?170:65)){o.lt=now;o.nt++;const s=Math.sqrt(Math.max(o.sz,Math.min(3,o.pd*.7)));
      c.add({k:3,pal:o.nt%2?14:1,x:o.cx,y:.25,z:o.cz,w:1.1*s,h:.6*s,life:480,fin:.08,fout:.55,a:.6,opt:1});
      if(o.nt%2)c.add({k:1,pal:9,x:o.cx,y:.3+.4*(1-f),z:o.cz,w:.22*s,h:.22*s,life:420,fin:.1,fout:.5,a:.95,opt:1})}
    };
    let lt=0,lr=performance.now();
    const tourne=v=>{const now=performance.now();E.rot+=Math.min(.1,(now-lr)/1000)*v;lr=now};
    const pousse=()=>{const now=performance.now();if(now-lt>(low?85:30)){lt=now;aspire()}};
    // horloge de la chute (ms de jeu depuis la montée) : chacun part un peu après l'autre et finit juste avant les dégâts
    let tg=0;
    const avance=()=>ch.forEach(o=>chute(o,Math.min(1,Math.max(0,(tg-o.d0)/(TH-40-o.d0)))));
    // 1) montée de Nérys (même courbe easeOut, comptée sur l'horloge linéaire), l'écran s'assombrit, le gouffre s'ouvre,
    //    les adversaires sont arrachés de leur place
    await J.tw(T1,p=>{tg=p*T1;const pe=J.easeOut(p);m.inner.position.y=pe*3.2;grandit();
     E.ouv=.15+.55*pe;E.noir=Math.min(1,pe*1.6);E.aspi=pe;tourne(2.4);
     if(voile)nrVoileMaj(J,P,rad*1.15,.7*pe);
     avance();if(Math.random()<.6)pousse();
    },J.lin);
    // 2) ils tombent en tourbillonnant ; aux dégâts (décalés de EXT) l'abysse les recrache
    let tHit=0,gHit=0;
    const retour=(gms)=>{   // remontée : chacun jaillit du gouffre et retombe à SA place (fin exacte : rendu à l'identique)
     const now=performance.now();let tout=true;
     ch.forEach(o=>{if(!NR.act.has(o.m))return;
      if(!o.mort&&o.x.dead)o.mort=true;
      const e=Math.min(1,Math.max((now-tHit)/(o.mort?260:720),gms/520));
      if(e>=1){nrRend1(o.m);return}tout=false;
      const eo=1-(1-e)*(1-e),h=(o.mort?.8:2.3)*o.sz;
      const X=o.sx+(o.hx-o.sx)*eo,Zz=o.sz0+(o.hz-o.sz0)*eo,Y=o.sy*(1-eo)+h*Math.sin(e*Math.PI);
      nrPose(o,tok,X,Y,Zz,o.sry*(1-eo),o.stz*(1-eo),o.ssc+(1-o.ssc)*eo,o.stx*(1-eo),true)});
     return tout};
    let fini=false;
    await J.tw(T2,p=>{tg=T1+p*T2;
     tourne(hit?1.6:2.4+2.6*Math.min(1,p/pH));
     if(!hit){
      grandit();E.ouv=.7+.3*Math.min(1,p/(pH*.35));E.aspi=1;pousse();
      if(voile)nrVoileMaj(J,P,rad*1.15,.7+.25*Math.min(1,p/(pH*.45)));
      avance();
     }
     if(p>pH&&!hit){
      ch.forEach(o=>{chute(o,1);o.sx=o.cx;o.sz0=o.cz;o.sy=o.cy;o.sry=o.ry%6.283;o.stz=o.tz;o.stx=o.tx;o.ssc=o.sc});
      tHit=performance.now();gHit=p;
      doHit();J.shake(big?900:620);
      E.aspi=0;
      // geyser sombre au centre (déjà formé : le ralenti des dégâts le ferait traîner)
      // agrandi le 14/12 : le geyser monte jusque vers le haut de l'écran (≥ 40 % de sa hauteur). Le moteur borne
      // chaque forme dressée à 0,42 × sa distance à la caméra : la colonne est faite de tronçons empilés.
      const HE=nrHautEcran(J,P,.07),hc=Math.max(4,Math.min(22,HE.h)),hs=Math.min(hc,HE.D*.4),nt=Math.min(3,Math.ceil(hc/hs-.05));
      const wc=Math.min(hs*.9,3.6*kz*.8),y0s=nt>1?(hc-hs)/(nt-1):0;
      for(let i=0;i<nt;i++){const yb=i*y0s,mt=i/Math.max(1,nt-1);   // chaque tronçon jaillit un peu après celui du dessous
       const pousse=(q,ph)=>{const e=Math.min(1,Math.max(0,ph*14-mt*.5));q.h=Math.max(.05,q.hh*(1-(1-e)*(1-e)));q.a=e<=0?0:q.a0*Math.min(1,e*3)};
       c.add({k:9,pal:1,x:P.x,y:yb,z:P.z,w:wc,h:.05,hh:hs,a0:.8,life:760,fin:.01,fout:.45,a:0,f:pousse});
       c.add({k:9,pal:15,x:P.x,y:yb,z:P.z,w:wc*.42,h:.05,hh:hs*.9,a0:.7,life:760,fin:.01,fout:.45,a:0,f:pousse});
       c.add({k:9,pal:14,x:P.x,y:yb,z:P.z,w:wc*.55,h:.05,hh:hs*.85,a0:.42,life:640,fin:.01,fout:.45,a:0,L:i===0?.9:0,f:pousse})}
      K3.ecume({x:P.x,y:hc*.92,z:P.z},c.n2(4,7),{w:2.4*kz*.8,h:1.2*kz*.8,sp:2.2*kz,toujours:1});
      c.gouttes({x:P.x,y:hc*.75,z:P.z},c.n2(6,12),{pal:9,sp:4*kz,up:5,grav:12,taille:1.3*kz*.8,life:800});
      // couronne d'eau sombre au pied du geyser (large, à l'échelle du gouffre)
      c.add({k:2,pal:1,x:P.x,y:.02,z:P.z,w:3.2*kz,h:1.8*kz,life:620,fin:.02,fout:.45,a:.85});
      c.add({k:7,pal:14,x:P.x,y:.06,z:P.z,w:rad*.6,h:rad*.6,life:600,fin:.01,fout:.4,a:1,f:(q,ph)=>{q.w=q.h=rad*(.6+2*ph)}});
      c.add({k:7,pal:3,x:P.x,y:.058,z:P.z,w:rad*.5,h:rad*.5,life:520,fin:.01,fout:.4,a:.9,f:(q,ph)=>{q.w=q.h=rad*(.5+1.7*ph)}});
      // un geyser à la place de chaque adversaire : il y retombe
      fs.forEach(x=>{const S=c.versCam(c.sol(x),-.55),sz=Math.min(1.6,x.m.size||1);
       const hg=Math.max(2.2,Math.min(4.2*sz,(EauMoteur.hautMax?EauMoteur.hautMax(S,1.6):5)*.85));
       c.add({k:9,pal:1,x:S.x,y:0,z:S.z,w:1.2*sz,h:hg,life:560,fin:.01,fout:.5,a:.55});
       c.add({k:9,pal:15,x:S.x,y:0,z:S.z,w:.7*sz,h:hg*.85,life:560,fin:.01,fout:.5,a:.55});
       c.add({k:7,pal:14,x:S.x,y:.06,z:S.z,w:1.2*sz,h:1.2*sz,life:560,fin:.01,fout:.4,a:1,f:(q,ph)=>{q.w=q.h=(1.2+2*ph)*sz}});
       K3.ecume({x:S.x,y:hg*.85,z:S.z},c.n2(2,4),{w:1.6,h:1,sp:1.4,toujours:1});
       c.gouttes({x:S.x,y:hg*.6,z:S.z},c.n2(2,5),{pal:3,sp:3,up:4,grav:12,taille:1,life:650});
      });
     }
     if(hit){
      const gms=(p-gHit)*T2;fini=retour(gms);
      const rr=Math.min(1,Math.max((performance.now()-tHit)/900,gms/430));
      E.noir=Math.max(0,1-rr*1.15);E.ouv=1-.35*rr;
      if(voile)nrVoileMaj(J,P,rad*1.15,.95*(1-rr));
     }
    },J.lin);
    J.jaw(u,0);
    for(const q of T)if(q)q.life=q.age+1;
    if(NR.voile){NR.voile.remove();NR.voile=null}
    await J.tw(260,p=>{m.inner.position.y=3.2*(1-p);if(!fini)fini=retour((1-gHit)*T2+p*260)},J.easeIn);
   }finally{
    doHit();J.jaw(u,0);m.fly=0;m.inner.position.y=0;for(const q of T)if(q)q.life=Math.min(q.life,q.age+1);
    if(tok===NR.tok)nrRendre();
   }
  },
  /* Abysse (cinématique longue, montée) : l'eau dormante (son talent) : une nappe sombre et calme s'étend sous Nérys,
     un petit tourbillon s'y creuse et des lueurs pervenche montent lentement en spirale vers son halo (1300 ms) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone();
   NR.lg={u,t:performance.now()};   // cinématique longue : l'ultime qui suit a droit à 1,2 s de plus (sinon 0,8 s)
   K9.flaque({x:P.x,z:P.z},3,{life:1700,a:.75});
   c.tourbillon({x:P.x,z:P.z},2.2,{life:1450,gouttes:c.n2(5,9),tours:2,haut:1.5});
   c.emettre(1250,()=>{
    if(Math.random()<(c.low()?.3:.6)){const a=R(0,6.283);
     c.add({k:1,pal:Math.random()<.5?9:3,w:.18,h:.18,life:900,fin:.15,fout:.4,a:.95,opt:1,f:(q,ph)=>{const an=a+ph*5,r=2-ph*1.2;q.x=P.x+Math.cos(an)*r;q.z=P.z+Math.sin(an)*r;q.y=.3+ph*3.2}})}
   });
   for(let i=0;i<3;i++){c.onde({x:P.x,z:P.z},.5,2.6+i*.6,{life:700,pal:3,a:.7});await J.wait(400)}
   await J.wait(100);
  }
 });
})();

/* ===== eau_remous.js ===== */
/* Remous (dragon des contre-courants, « Maître du tempo » ; peau sarcelle #1f6f7a, nageoires et rayures turquoise
   #5be0c8, écume pâle #bff3ea) : vraie eau pour ses attaques, par EauMoteur. Son eau tourne toujours À L'ENVERS :
   tourbillons inversés, courants qui repartent en arrière, vague qui arrive par derrière.
   Teinte turquoise récif (pal 0) pour l'eau, turquoise à écume (pal 11) pour la crête, blanc-bleu (pal 3) pour l'écume,
   bleu abysse (pal 1) pour le fond des tourbillons, abysse lumineux (pal 9) pour les bonus arrachés par le Reflux.
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Vague de fond (basic)  : A.proj (faceTo, pose 150, pose 90, vol de 340 ms, dégâts à l'arrivée)
     - Marée inverse (special): cinematiques.js ecumeTranchante (faceTo, pose 200, tw 560 easeIn, dégâts à p>=.52)
     - Reflux (ult)           : cinematiques.js cascadeCeleste (faceTo, pose 260, tw 340 easeOut, tw 280 easeIn, dégâts,
                                tw 560 easeOut ; vol m.inner.y 3,2)
     - Reflux (cinéma, montée): pas de SIG.remous : defCharge (1300 ms) remplacé par un contre-courant qui s'enroule
   Pas de 3e attaque (capacites3.js n'en donne pas à Remous). */
(()=>{
 if(!window.EauMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 const K9=EauMoteur.kit(9);

 // tourbillon qui tourne à l'envers (sens des aiguilles d'une montre vu du dessus), fond bleu abysse
 function contreTourbillon(c,P,r,vie,o={}){
  c.tourbillon(P,r,{life:vie,gouttes:c.n2(o.n?Math.ceil(o.n/2):4,o.n||8),tours:-(o.tours||1.4),haut:o.haut||.9});
  c.add({k:6,pal:1,x:P.x,y:.055,z:P.z,w:r*1.1,h:r*1.1,life:vie*.85,fin:.1,fout:.4,a:.85});
 }

 EauMoteur.dragon('remous',{
  pal:0,

  /* Vague de fond : il crache une petite vague turquoise qui s'enroule et roule au ras du sable jusqu'à la cible (icône),
     une goutte brillante sur la crête ; à l'impact, la vague se brise et un petit contre-courant tourne à l'envers sous
     la cible (elle perd de la jauge de tour) */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;
   await J.faceTo(u,J.upos(t));await J.pose(u,{b:-.3},150);J.jaw(u,1);J.pose(u,{b:.25},90);
   const M=J.mouthP(u),S0=c.sol(u),St=c.sol(t),dx=St.x-S0.x,dz=St.z-S0.z,L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L;
   const a={x:S0.x+ux*1.3,z:S0.z+uz*1.3},b={x:St.x-ux*.35,z:St.z-uz*.35};
   let vg=null,bl=null;
   try{
    // jet de la gueule vers le pied de la vague (la vague sort de lui)
    c.flot(()=>J.mouthP(u),{x:a.x,y:.4,z:a.z},150,{larg:.5,vit:26,ondule:.06});
    c.eclabousse({x:a.x,y:0,z:a.z},.7,{onde:false,flaque:false,n:c.n2(2,4)});
    vg=c.vague(a,b,340,{larg:2.4,haut:2.1,pas:.8,lisse:true,alea:.06,ecumePal:3,ease:q=>1-Math.pow(1-q,1.15)});
    bl=c.boule({x:a.x,y:1.4,z:a.z},.55,{trail:1.4,pal:11});
    await J.tw(340,p=>{const e=1-Math.pow(1-p,1.15);bl.move(a.x+(b.x-a.x)*e,1.55,a.z+(b.z-a.z)*e)});
   }finally{if(bl)bl.kill();if(vg)vg.forEach(q=>{if(q&&(q.k===8||q.k===-1))q.life=q.age+1;else if(q&&q.k===4)q.life=Math.min(q.life,q.age+200)})}
   J.jaw(u,0);J.shake(180);ap();
   if(J.V()){
    const P=c.versCam(St,.3);
    c.impact({x:P.x,y:1,z:P.z},1.05,{ecumePal:3});
    // la crête retombe en couronne vers l'avant
    c.add({k:2,x:P.x,y:.02,z:P.z,w:2.4,h:.4,life:560,fin:.01,fout:.45,a:.95,f:(p,ph)=>{const q=1-Math.pow(1-Math.min(1,ph*1.8),2);p.h=(1.5+2*q)*(1-ph*.3);p.w=2.1+1.2*q}});
    c.gouttes(J.wp(t,1.2),c.n2(4,7),{sp:2.5,up:3.5,grav:12,taille:1.1,life:560,vx:ux*3,vz:uz*3});
    contreTourbillon(c,St,1.5,900,{n:8,tours:1.2,haut:.8});
   }
  },

  /* Marée inverse : deux courants d'eau partent de sa gueule, contournent la cible chacun par un côté et tournent
     autour d'elle comme les deux flèches de l'icône, de plus en plus vite et de plus en plus serrés ; aux dégâts ils se
     referment en anneau d'embruns et un tourbillon à l'envers s'ouvre sous la cible (échange de jauge) */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,fs=c.fs;
   const cPos=c.ab.t==='enemy'&&t&&!t.dead?J.wp(t,0):J.center(u);
   const restore=c.mood('#06b6d4',.62,.58);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const bls=[],segs=[[],[]];
   const eteindre=()=>{bls.forEach(b=>b.kill());segs.forEach(L=>L.forEach(q=>{if(q)q.life=q.age+1}))};
   try{
    await J.faceTo(u,cPos);
    J.pose(u,{b:.4,r:1.2,l:-1.2},200);J.jaw(u,1);
    const T0={x:cPos.x,y:0,z:cPos.z},T=c.versCam(T0,.5),M0=J.mouthP(u).clone();
    const a0=Math.atan2(M0.z-T.z,M0.x-T.x);
    const r0=c.big?2.3:2,yo=1.5,NS=c.n2(5,9);
    // position d'un courant (i = 0 ou 1) à l'avancée q : part de la gueule, rejoint son côté de la cible, puis tourne
    // autour d'elle (même sens pour les deux, comme les deux flèches de l'icône), de plus en plus serré
    const pos=(i,q)=>{q=Math.max(0,q);const side=i?-1:1,ae=a0+side*Math.PI/2;
     const ang=ae-q*q*Math.PI*2.3,rr=r0*(1-.25*q*q);
     const ox=T.x+Math.cos(ang)*rr,oz=T.z+Math.sin(ang)*rr,oy=yo+Math.sin(q*Math.PI*3+i*Math.PI)*.15;
     const e=Math.min(1,q/.3),k=e*e*(3-2*e);
     return{x:M0.x+(ox-M0.x)*k,y:M0.y+(oy-M0.y)*k+Math.sin(k*Math.PI)*.4,z:M0.z+(oz-M0.z)*k}};
    for(let i=0;i<2;i++){
     bls.push(c.boule(M0,.85,{trail:.6,pal:i?11:0,trainee:false}));
     // corps du courant : rubans d'eau qui suivent la tête (larges devant, fins derrière), liseré d'écume
     for(let j=0;j<NS;j++)segs[i].push(c.add({k:0,pal:j%3===1?1:(i?11:0),x:M0.x,y:M0.y,z:M0.z,w:.95*(1-j/NS*.6),h:.1,life:1e7,fin:0,fout:0,a:.95}));
    }
    c.flaque(c.versCam(T,.2),1.9,{life:1300,a:.6,pal:1});
    c.onde(T,.5,r0+.4,{life:700,pal:0});
    let lt=0;
    await J.tw(560,p=>{
     if(!hit){
      const q=Math.min(1,p/.52),dq=c.low()?.05:.03;
      for(let i=0;i<2;i++){
       const H=pos(i,q);if(bls[i])bls[i].move(H.x,H.y,H.z);
       let prev=H;
       segs[i].forEach((sg,j)=>{if(!sg)return;const P=pos(i,q-(j+1)*dq),vx=prev.x-P.x,vy=prev.y-P.y,vz=prev.z-P.z,l=Math.hypot(vx,vy,vz);
        sg.x=(prev.x+P.x)/2;sg.y=(prev.y+P.y)/2;sg.z=(prev.z+P.z)/2;if(l>1e-3){sg.dx=vx;sg.dy=vy;sg.dz=vz}sg.h=Math.max(.05,l*1.5);prev=P});
      }
      const now=performance.now();
      if(q>.3&&now-lt>(c.low()?80:40)){lt=now;const b=bls[Math.random()<.5?0:1];
       c.gouttes({x:b.x,y:b.y,z:b.z},1,{sp:1.8,up:1.5,grav:10,taille:1,life:380})}
     }
     if(p>=.52&&!hit){
      eteindre();
      J.shake(c.big?840:600);doHit();J.flash('#d8f4ff66');
      fs.forEach(x=>{const S=c.sol(x),P=c.versCam(S,.3);
       c.impact({x:P.x,y:1,z:P.z},1.35,{ecumePal:3,brume:false});
       c.add({k:2,x:P.x,y:.02,z:P.z,w:2.6,h:.4,life:600,fin:.01,fout:.45,a:.95,f:(p2,ph)=>{const q=1-Math.pow(1-Math.min(1,ph*1.8),2);p2.h=(1.4+2*q)*(1-ph*.3);p2.w=2.2+1.3*q}});
       contreTourbillon(c,S,r0,900,{n:10,tours:1.6,haut:1.4});
       // les deux courants se referment : anneau d'embruns qui tourne à l'envers puis s'ouvre
       const n=c.n2(6,12),aa=R(0,6.283);
       for(let j=0;j<n;j++){const a1=aa+j/n*6.283,v=R(3.5,5);
        c.add({k:5,x:S.x+Math.cos(a1)*r0*.7,y:yo,z:S.z+Math.sin(a1)*r0*.7,vx:Math.sin(a1)*v+Math.cos(a1)*1.5,vy:R(1.5,3),vz:-Math.cos(a1)*v+Math.sin(a1)*1.5,up:-11,drag:.7,w:.16,h:.55,life:R(420,560),fin:.03,fout:.4,a:1,sol:1,opt:1})}
      });
     }
    },J.easeIn);
   }finally{eteindre();doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Reflux : il s'élève ; sous les ennemis l'eau se RETIRE vers l'arrière (sable mouillé, filets d'eau qui repartent)
     en arrachant leurs bonus (lueurs turquoise tirées vers le large) ; puis la mer revient PAR DERRIÈRE eux en une
     vague turquoise qui se dresse et s'abat sur eux (icône) ; elle se brise en couronnes d'écume et en tourbillons à
     l'envers. Ce n'est pas le mur de Léviathan (qui part de lui) : celle-ci revient du large, à contre-courant. */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,fs=c.fs,big=c.big;
   const cPos=c.ab.t==='enemy'&&t&&!t.dead?J.wp(t,0):J.center(u);
   const restore=c.mood('#0e7490',.5,.46);
   let hit=false,vg=null;const doHit=()=>{if(!hit){hit=true;ap()}};
   const lueurs=[],filets=[];
   try{
    await J.faceTo(u,cPos);
    m.fly=1;J.pose(u,{b:-.4,r:-1.2,l:-1.2},260);J.jaw(u,1);
    const Z=c.zone(fs)||{cx:cPos.x,cz:cPos.z,rx:3,rz:3},C={x:Z.cx,z:Z.cz},S0=c.sol(u);
    let dx=S0.x-C.x,dz=S0.z-C.z;const D=Math.hypot(dx,dz)||1;dx/=D;dz/=D;      // des ennemis vers Remous
    const prof=Math.abs(dx)>.5?Z.rx:Z.rz,larg=(Math.abs(dx)>.5?Z.rz:Z.rx)*2+2.4;
    const a={x:C.x-dx*(prof+3.2),z:C.z-dz*(prof+3.2)},b={x:C.x+dx*(prof*.2),z:C.z+dz*(prof*.2)};
    // phase 1 (340) : l'eau se retire sous les ennemis vers le large
    c.flaque({x:C.x-dx*.8,z:C.z-dz*.8},Math.max(Z.rx,Z.rz)*1.15,{life:1500,a:.7,pal:1});
    fs.forEach(x=>{const S=c.sol(x);
     for(let j=0;j<c.n2(1,3);j++){const P={x:S.x+rs()*1.6,z:S.z+rs()*1.6};
      filets.push(c.add({k:0,pal:0,x:P.x,y:.12,z:P.z,dx:-dx,dy:.05,dz:-dz,vx:-dx*R(3,5),vz:-dz*R(3,5),drag:.5,w:.32,h:R(1.2,1.9),life:620,fin:.15,fout:.35,a:.85}))}
     // les bonus arrachés : lueurs turquoise tirées vers le large
     for(let j=0;j<c.n2(1,3);j++){const P=J.wp(x,R(1,1.8));
      lueurs.push(K9.add({k:1,gr:1,pal:9,x:P.x+rs(),y:P.y,z:P.z+rs(),vx:-dx*R(2.5,4),vy:R(.4,1),vz:-dz*R(2.5,4),drag:.4,w:.32,h:.32,life:900,fin:.2,fout:.4,a:.9,L:.15,opt:1}))}
    });
    // la vague : elle se dresse au large pendant la montée, puis déferle vers les ennemis (dégâts à l'arrivée)
    const Hh=big?6.4:5.6;
    vg=c.vague(a,b,620,{larg:larg,haut:Hh,pas:.9,lisse:true,alea:.08,ecumePal:3,pal:0,ease:q=>q<.55?q/.55*.12:.12+Math.pow((q-.55)/.45,1.6)*.88,
     pendant:(ph,x,z)=>{
      if(hit)return;
      // crête d'écume blanche qui s'enroule vers l'avant (vers les ennemis)
      if(Math.random()<(c.low()?.15:.3)){const f=rs()*larg*.9;
       c.add({k:10,pal:3,x:x+dz*f+dx*.3,y:Hh*R(.78,.95),z:z-dx*f+dz*.3,vx:dx*R(2,4),vy:R(.3,1.2),vz:dz*R(2,4),up:-7,drag:.8,w:R(1,1.5),h:R(.6,.9),gw:.5,gh:.3,life:R(240,360),fin:.08,fout:.5,a:.95,opt:1})}
      // lueurs (runes de l'icône) qui brillent dans le creux de la vague
      if(Math.random()<(c.low()?.08:.18)){const f=rs()*larg*.8;
       c.add({k:1,gr:1,pal:9,x:x+dz*f+dx*.2,y:Hh*R(.3,.6),z:z-dx*f+dz*.2,vx:dx*1.5,vy:R(.2,.6),vz:dz*1.5,w:.28,h:.28,life:R(260,380),fin:.15,fout:.4,a:.9,opt:1})}
     }});
    // correction 3 (14/12) : le sommet de chaque tranche reste sous les plaques de nom qu'elle chevauche (rangée du
    // fond), la largeur suit la hauteur
    if(vg)vg.forEach(q=>{if(!q||q.k!==8||!q.f)return;const f0=q.f;
     q.f=(p,ph,s2)=>{f0(p,ph,s2);let hm=1e9;try{hm=EauMoteur.hautMax(p,p.h*1.6)*.84}catch(e){}if(p.h>hm){p.h=Math.max(1.2,hm)}p.w=p.h*1.6}});
    await J.tw(340,p=>{m.inner.position.y=3.2*p},J.easeOut);
    await J.tw(280,p=>{m.inner.position.y=3.2},J.easeIn);
    // dégâts : la vague ne s'éteint plus net : elle s'effondre en temps réel (300 ms, le ralenti de l'ultime ne la
    // fige pas) en s'aplatissant vers l'avant, et sa lèvre retombe en paquets d'écume blanche et d'eau turquoise
    const tE=performance.now(),chute=[];
    if(vg)vg.forEach(q=>{if(!q)return;
     if(q.k===8){const h0=q.h,x0=q.x,z0=q.z;chute.push({x:x0,z:z0,h:h0});q.life=1e7;q.fin=0;q.fout=0;
      q.f=(p)=>{const e=Math.min(1,(performance.now()-tE)/300);p.h=Math.max(.2,h0*(1-.85*e*e));p.w=p.h*1.6*(1+.6*e);p.x=x0+dx*e*1.3;p.z=z0+dz*e*1.3;p.a=.97*(1-e*e);if(e>=1)p.life=p.age+1}}
     else if(q.k===-1)q.life=q.age+1;else if(q.k===4)q.life=Math.min(q.life,q.age+300)});
    const nP=Math.min(chute.length,c.n2(3,5));
    for(let i=0;i<nP;i++){const W=chute[Math.floor(i*chute.length/nP)],H0=Math.max(1.5,W.h);
     c.add({k:10,pal:3,x:W.x+dx*.6,y:H0*R(.55,.75),z:W.z+dz*.6,vx:dx*R(1.5,2.5),vy:-R(1,2.5),vz:dz*R(1.5,2.5),up:-20,drag:.4,w:R(1.7,2.3),h:R(1.1,1.5),gw:.8,gh:.3,life:R(360,440),fin:.02,fout:.35,a:.95,sol:1,opt:i>4?1:0});
     c.add({k:5,pal:0,x:W.x+dx*.4+rs(),y:H0*R(.6,.85),z:W.z+dz*.4+rs(),vx:dx*1.5,vy:-R(5,8),vz:dz*1.5,up:-16,w:.32,h:1,life:R(280,340),fin:.02,fout:.3,a:.95,sol:1,opt:1});
     if(i<2)c.add({k:10,pal:0,x:W.x+dx*1.2,y:.4,z:W.z+dz*1.2,vx:dx*2,vy:.4,vz:dz*2,drag:.8,w:R(1.4,1.9),h:R(.7,1),gw:.5,life:R(500,650),fin:.03,fout:.45,a:.85,sol:1,opt:1});
    }
    filets.forEach(q=>{if(q)q.life=q.age+1});lueurs.forEach(q=>{if(q)q.life=q.age+1});
    J.shake(big?960:700);doHit();
    fs.forEach(x=>{const S=c.sol(x),P=c.versCam(S,.35),sc=big?1.3:1.15;
     J.hopU&&J.hopU(x,big?1.2:.9,460);
     c.impact({x:P.x,y:1,z:P.z},sc,{ecumePal:3,brume:false,n:c.n2(1,3)});   // correction 3 : n réduit (budget de l'effondrement)
     // grande couronne d'écume qui retombe vers Remous (la vague venait de derrière)
     c.add({k:2,x:P.x+dx*.3,y:.02,z:P.z+dz*.3,w:2.6*sc,h:.4,life:700,fin:.01,fout:.45,a:.95,f:(p,ph)=>{const q=1-Math.pow(1-Math.min(1,ph*1.8),2);p.h=(1.6+2.4*q)*sc*(1-ph*.3);p.w=(2.2+1.3*q)*sc}});
     c.gouttes({x:S.x,y:2.2,z:S.z},c.n2(2,3),{sp:3,up:5,grav:13,taille:1.2,life:700,vx:dx*3,vz:dz*3});
     contreTourbillon(c,S,big?2:1.7,1000,{n:fs.length>3?3:6,tours:1.5,haut:1.2});
    });
    c.onde(C,1,big?7:5.5,{life:700});
    c.ecume({x:C.x,y:.3,z:C.z},c.n2(2,4),{pal:3,w:1.4,h:.9,sp:2});
    await J.tw(560,p=>{m.inner.position.y=3.2*(1-p)},J.easeOut);
   }finally{
    if(vg)vg.forEach(q=>{if(q&&(q.k===8||q.k===-1))q.life=q.age+1});
    doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Reflux, cinématique longue (montée, 1300 ms comme defCharge) : un contre-courant s'enroule autour de Remous, l'eau
     monte en spirale vers lui et des lueurs turquoise tournent à l'envers */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,S=c.sol(u);
   c.flaque(S,2.4,{life:1600,a:.7});
   contreTourbillon(c,S,2.6,1300,{n:8,tours:2.2,haut:2});
   c.onde(S,.5,3.4,{life:1100});
   let lt=0;
   c.emettre(1250,(ph)=>{const now=performance.now();if(now-lt<(c.low()?110:60))return;lt=now;
    const a=R(0,6.283),r=R(1.6,2.4);
    c.add({k:5,pal:Math.random()<.5?0:11,x:S.x+Math.cos(a)*r,y:.2,z:S.z+Math.sin(a)*r,w:.14,h:.5,life:520,fin:.1,fout:.4,a:.95,opt:1,
     f:(p,q)=>{const an=a-q*3.2,rr=r*(1-q*.75);p.x=S.x+Math.cos(an)*rr;p.z=S.z+Math.sin(an)*rr;p.y=.2+q*2.2;p.dx=Math.sin(an);p.dz=-Math.cos(an);p.dy=.6}})});
   await J.wait(1300);
  }
 });
})();

/* ===== eau_thalweg.js ===== */
/* Thalweg (dragonne des grands fonds, « Protecteur » ; corps massif bleu nuit #0d2a3a, cornes et pointes de roche,
   lueur cyan des profondeurs #a8f0ff ; prend pour elle une partie des coups de ses alliés) : vraie eau des grands
   fonds, par EauMoteur. Eau lourde et sombre (pal 10 bleu-vert profond, pal 1 bleu abysse), lueurs cyan des
   profondeurs (pal 9), écume blanc-bleu (pal 3) ; tout ce qui la protège est clair et lent (pal 0 / pal 4).
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Houle sourde (basic) : A.claw = melee (runTo 380, pose 190, pose 90, dégâts) puis slash
     - Grand fond (special) : cinematiques.js rempartDeCristal (soutien pur, choisi par Cine.audit ; EauMoteur.origine
                              annonce sanctuaireDeSoin à tort, vérifié par trace : pose 180, tw 580 easeOut, effet à p>.42, pose 160)
     - Fosse (ult)          : cinematiques.js aurorePolaireGivre (faceTo, pose 280, tw 440 easeOut, tw 720 lin dégâts
                              à p>.45, tw 320 easeIn)
     - Fosse (cinéma, montée) : pas de SIG.thalweg : defCharge (1300 ms) remplacé par les grands fonds qui s'ouvrent sous elle
   Pas de 3e attaque (capacites3.js n'en donne pas à Thalweg). */
(()=>{
 if(!window.EauMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 const K10=EauMoteur.kit(10);
 // vecteur « droite de l'écran » au sol
 function droite(c){try{const e=c.jeu.T3().camera.matrixWorld.elements;const l=Math.hypot(e[0],e[2])||1;return{x:e[0]/l,z:e[2]/l}}catch(e){return{x:1,z:0}}}

 // trois griffures de lumière des profondeurs sur la cible (rubans cyan en biais, s'éteignent vite)
 function griffes(c,J,t){
  const P=c.versCam(J.wp(t,1.3),1.5),d=droite(c),n=3;
  for(let i=0;i<n;i++){const o=(i-1)*.55;
   c.add({k:0,pal:9,x:P.x+d.x*o,y:P.y+(i-1)*.08,z:P.z+d.z*o,dx:d.x*.75,dy:-1,dz:d.z*.75,w:.34,h:.1,life:340,fin:.02,fout:.5,a:1,L:i===1?.4:0,
    f:(p,ph)=>{p.h=3.2*Math.min(1,ph*5)}})}
 }

 EauMoteur.dragon('thalweg',{
  pal:10,

  /* Houle sourde : elle s'avance, une houle lourde et sombre se lève à ses pieds pendant qu'elle arme la patte, roule
     sur la cible au coup de griffe (trois griffures de lumière cyan, comme l'icône) et s'écrase en eau noire ; puis
     une onde claire et des bulles lentes montent autour d'elle (sa Protection) */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;let vg=null;
   await J.runTo(u,J.near(u,t,2.4),380);
   try{
    const S0=c.sol(u),St=c.sol(t),dx=St.x-S0.x,dz=St.z-S0.z,L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L;
    // la houle passe DEVANT les deux corps (avancée vers la caméra), sinon Thalweg, massive, la cache
    const A0=c.versCam(S0,1.6),B0=c.versCam(St,1.4),a={x:A0.x-ux*.6,z:A0.z-uz*.6},b={x:B0.x+ux*.3,z:B0.z+uz*.3};
    if(J.V()){
     vg=K10.vague(a,b,280,{larg:2.8,haut:2.6,pas:.8,lisse:true,alea:.06,ecumePal:3,ease:q=>q<.68?q/.68*.15:.15+(q-.68)/.32*.85});
     c.flaque(S0,1.4,{life:900,pal:1,a:.6});
    }
    await J.pose(u,{r:-2.1,b:-.4},190);await J.pose(u,{r:-.9,b:.3},90);
   }finally{if(vg)vg.forEach(q=>{if(q&&(q.k===8||q.k===-1))q.life=q.age+1})}
   J.shake(170);ap();
   if(J.V()){
    const St=c.sol(t),P=c.versCam(St,.3);
    griffes(c,J,t);
    K10.impact({x:P.x,y:1,z:P.z},1.3,{ecumePal:3,brume:false});
    c.add({k:2,pal:1,x:P.x,y:.02,z:P.z,w:2.2,h:.4,life:520,fin:.01,fout:.45,a:.95,f:(p,ph)=>{const q=1-Math.pow(1-Math.min(1,ph*1.8),2);p.h=(1.4+2*q)*(1-ph*.3);p.w=2.2+1.2*q}});
    // sa Protection : onde claire et bulles qui montent lentement autour d'elle
    const S=c.sol(u);
    c.onde(S,.6,2,{life:900,pal:0,a:.7});
    c.bulles({x:S.x,y:.4,z:S.z},c.n2(2,4),{etale:1.4,vy:.45,vie:1.3,extra:{pal:4,a:.75}});
   }
  },

  /* Grand fond (correction 3, 14/12) : les grands fonds montent autour d'elle. Un voile bleu profond s'étend au sol
     (lisible sur le sable clair) sous un anneau d'écume blanche opaque ; une colonne d'eau bleu nuit (parois à bord
     sombre, plus transparentes devant elle pour qu'on la voie) monte lentement du sol tout autour d'elle, crête
     d'écume en haut, bulles qui montent doucement dedans et lueurs cyan qui tournent (soin, DÉF+). Puis une onde
     sombre part d'elle vers les ennemis (PROVOC) et chaque allié reçoit un anneau d'écume clair et des bulles lentes
     (protection). Montée lente, rien ne part en éclaboussure vers l'ennemi. Sommet borné sous les plaques de nom. */
  special:async(u,t,ap,c)=>{
   const J=c.jeu;
   let done=false;const doHit=()=>{if(!done){done=true;ap()}};
   const vie=1350,suivi=[],restore=c.mood('#0d2a3a',.75,.7);
   try{
    const S=c.sol(u),R0=1.9,F=c.versCam(S,1),ax=F.x-S.x,az=F.z-S.z;
    let Hc=3.6;try{Hc=Math.max(1.8,Math.min(Hc,EauMoteur.hautMax(S,R0*2.4)*.9))}catch(e){}
    const ici=()=>u.m?c.sol(u):S,mont=(p,ms)=>1-Math.pow(1-Math.min(1,Math.max(0,p.age)/ms),2);
    // voile bleu profond + liseré sombre + anneau d'écume blanche opaque (suivent la dragonne)
    suivi.push(c.add({k:4,pal:1,x:S.x,y:.034,z:S.z,dx:1,dz:0,w:.5,h:.5,life:vie,fin:.06,fout:.3,a:.7,f:(p)=>{const P=ici();p.x=P.x;p.z=P.z;p.w=p.h=.5+R0*2.6*mont(p,420)}}));
    suivi.push(c.add({k:7,pal:1,x:S.x,y:.048,z:S.z,w:.5,h:.5,life:vie,fin:.05,fout:.3,a:.9,f:(p)=>{const P=ici();p.x=P.x;p.z=P.z;p.w=p.h=.5+R0*2.45*mont(p,420)}}));
    suivi.push(c.add({k:7,pal:3,x:S.x,y:.05,z:S.z,w:.5,h:.5,life:vie,fin:.05,fout:.3,a:1,f:(p)=>{const P=ici();p.x=P.x;p.z=P.z;p.w=p.h=.5+R0*2.1*mont(p,420)}}));
    // la colonne : parois d'eau bleu nuit sur un cercle autour d'elle, qui montent lentement et tournent un peu
    const nC=c.n2(6,10),a0=R(0,6.283),Lw=6.283*R0/nC*1.45;
    for(let i=0;i<nC;i++){const ai=a0+i/nC*6.283,dev=Math.cos(ai)*ax+Math.sin(ai)*az>.15,hv=R(.85,1.05);
     const q=c.add({k:0,pal:dev?10:1,x:S.x,y:0,z:S.z,dx:0,dy:1,dz:0,w:Lw,h:.1,life:vie,fin:.04,fout:.3,a:dev?.38:.92,
      f:(p)=>{const P=ici(),an=ai+p.age/1000*.5,hh=Math.max(.1,Hc*hv*mont(p,560));p.x=P.x+Math.cos(an)*R0;p.z=P.z+Math.sin(an)*R0;p.h=hh;p.y=hh*.5}});
     suivi.push(q);
     if(!dev||i%2===0)suivi.push(c.add({k:10,pal:3,w:Lw*.75,h:.5,life:vie,fin:.1,fout:.3,a:dev?.6:.95,opt:1,
      f:(p)=>{if(!q)return;p.x=q.x;p.z=q.z;p.y=Math.max(.2,q.h)}}))}
    // cœur sombre de la colonne : un geyser rond et opaque bleu nuit DERRIÈRE elle (elle reste devant, bien visible)
    suivi.push(c.add({k:9,gr:1,pal:1,x:S.x,y:0,z:S.z,w:R0*1.9,h:.1,life:vie,fin:.04,fout:.3,a:.9,
     f:(p)=>{const P=c.versCam(ici(),-1.1);p.x=P.x;p.z=P.z;p.h=Math.max(.1,Hc*1.02*mont(p,620))}}));
    // lueurs cyan des profondeurs qui tournent dans la colonne
    const nc=c.n2(2,4);
    for(let i=0;i<nc;i++){const ai=a0+i/nc*6.283,hy=R(.8,Hc*.8),sp=R(.9,1.3)*(i%2?1:-1);
     suivi.push(c.add({k:0,pal:9,x:S.x,y:hy,z:S.z,w:.18,h:1.6,life:vie*.9,age:-R(80,200),fin:.2,fout:.35,a:.85,opt:1,
      f:(p,ph)=>{const P=ici(),an=ai+ph*sp*4.5,r=R0*.8;p.x=P.x+Math.cos(an)*r;p.z=P.z+Math.sin(an)*r;p.y=hy+Math.sin(ph*6+i)*.25;
       p.dx=-Math.sin(an)*sp;p.dz=Math.cos(an)*sp;p.dy=.25}}))}
    c.onde(S,R0*.4,R0*1.3,{life:800,pal:1,a:.85});
    await J.pose(u,{r:-.4,l:-.4,b:-.18},180);
    let lt=0;
    await J.tw(580,p=>{
     const now=performance.now();
     if(now-lt>(c.low()?110:55)){lt=now;const P=ici(),an=R(0,6.283),r=R(.3,R0*.9);
      c.add({k:1,gr:1,pal:Math.random()<.5?9:0,x:P.x+Math.cos(an)*r,y:.3,z:P.z+Math.sin(an)*r,vy:R(1,1.6),vx:rs()*.2,vz:rs()*.2,w:R(.2,.34),h:.3,life:R(900,1200),fin:.1,fout:.35,a:.9,opt:1})}
     if(p>.42&&!done){doHit();
      const P=ici();
      c.bulles({x:P.x,y:.5,z:P.z},c.n2(3,6),{etale:1.6,vy:.45,vie:1.4,extra:{pal:4,a:.85}});
      // PROVOC : une onde sombre et lente part d'elle vers les ennemis
      c.onde(P,R0*1.2,R0*3.2,{life:1000,pal:1,a:.8});
      c.onde(P,R0,R0*2.8,{life:900,pal:3,a:.7});
      // protection des alliés : anneau d'écume clair + bulles qui montent lentement (rien d'agressif)
      (J.allies?J.allies(u):[]).filter(x=>x&&!x.dead&&x!==u&&x.m).forEach(x=>{const Sx=c.sol(x);
       c.add({k:4,pal:0,x:Sx.x,y:.034,z:Sx.z,w:2.6,h:2.4,dx:rs(),dz:rs(),life:1000,fin:.15,fout:.45,a:.5});
       c.onde(Sx,.5,1.5,{life:900,pal:3,a:.95});
       c.bulles({x:Sx.x,y:.4,z:Sx.z},c.n2(2,3),{etale:1.1,vy:.5,vie:1.2,extra:{pal:0,a:.85}})});
     }
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},160);
   }finally{doHit();J.pose(u,{r:0,l:0,b:0},100);restore()}
  },

  /* Fosse (correction 3, 14/12 : ce n'est plus un disque en spirale, pour ne pas ressembler à l'Abysse de Nérys) :
     la lumière baisse ; une FAILLE allongée s'ouvre en travers du camp ennemi (eau noire, lèvres sombres et lueurs
     cyan le long des bords) ; de chaque côté des parois d'eau bleu nuit à bord sombre se dressent comme les falaises
     sous-marines de l'icône, se penchent et retombent DANS la faille en rideaux (dégâts) : écume blanche le long de
     la faille, couronne d'eau noire sur chaque cible ; enfin des filets de courant bleu-vert filent d'elle vers chaque
     allié (COURANT : elle prendra leurs coups) */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,fs=c.fs,big=c.big;
   const tgt=c.ab.t==='enemy'&&t&&!t.dead?J.wp(t,0):J.center(u);
   const restore=c.mood('#0d2a3a',.36,.32);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const bords=[],rideau=[],fond=[];
   try{
    await J.faceTo(u,tgt);
    await J.pose(u,{b:-.5,r:-1.25,l:-1.25},280);
    J.jaw(u,1);
    const Z=c.zone(fs)||{cx:tgt.x,cz:tgt.z,rx:3,rz:3},C={x:Z.cx,z:Z.cz};
    // axe de la faille : la droite de l'écran (elle se lit en long dans tous les plans) ; n = sa normale au sol
    const d=droite(c),nx=-d.z,nz=d.x;
    let mn=1e9,mx=-1e9;fs.forEach(x=>{const P=c.sol(x),s=(P.x-C.x)*d.x+(P.z-C.z)*d.z;mn=Math.min(mn,s);mx=Math.max(mx,s)});
    if(mn>mx){mn=-2;mx=2}
    const Lf=(mx-mn)+(big?4.2:3.6),Cc={x:C.x+d.x*(mn+mx)/2,z:C.z+d.z*(mn+mx)/2},Wf=big?3.4:3;
    const ouv=p=>1-Math.pow(1-Math.min(1,Math.max(0,p.age)/440),2);
    // phase 1 (440) : la faille s'ouvre (eau noire au centre, lèvres de sable mouillé sombre)
    fond.push(c.add({k:4,pal:10,x:Cc.x,y:.033,z:Cc.z,dx:d.x,dz:d.z,w:.4,h:.4,life:2000,fin:.06,fout:.25,a:.85,f:(p)=>{const q=ouv(p);p.w=.4+Wf*1.9*q;p.h=.6+Lf*1.04*q}}));
    fond.push(c.add({k:4,pal:1,x:Cc.x,y:.036,z:Cc.z,dx:d.x,dz:d.z,w:.3,h:.3,life:2000,fin:.06,fout:.25,a:1,f:(p)=>{const q=ouv(p);p.w=.3+Wf*q;p.h=.5+Lf*.96*q}}));
    fond.push(c.add({k:4,pal:9,x:Cc.x,y:.039,z:Cc.z,dx:d.x,dz:d.z,w:.2,h:.2,life:2000,fin:.06,fout:.25,a:.9,f:(p)=>{const q=ouv(p);p.w=.2+Wf*.42*q;p.h=.4+Lf*.86*q}}));
    // lèvres de la faille : traits sombres et lueurs cyan des profondeurs le long des deux bords
    const nb=c.n2(3,5);
    for(const sg of [-1,1])for(let i=0;i<nb;i++){const f=((i+.5)/nb-.5)*Lf*.92,dec=R(-.12,.12);
     bords.push(c.add({k:0,pal:1,x:Cc.x,y:.1,z:Cc.z,dx:d.x,dy:0,dz:d.z,w:.55,h:.1,life:1900,fin:.08,fout:.3,a:.95,
      f:(p)=>{const q=ouv(p),o=sg*(Wf*.5+dec)*q;p.x=Cc.x+d.x*f*q+nx*o;p.z=Cc.z+d.z*f*q+nz*o;p.h=Math.max(.1,Lf/nb*1.25*q)}}));
     bords.push(c.add({k:0,pal:9,x:Cc.x,y:.13,z:Cc.z,dx:d.x,dy:0,dz:d.z,w:.2,h:.1,life:1900,fin:.1,fout:.3,a:.9,opt:1,
      f:(p)=>{const q=ouv(p),o=sg*(Wf*.42+dec)*q;p.x=Cc.x+d.x*f*q+nx*o;p.z=Cc.z+d.z*f*q+nz*o;p.h=Math.max(.1,Lf/nb*1.1*q)}}))}
    // dès la phase 1 : sur la lèvre du fond (et aux deux bouts) l'eau bleu nuit se déverse DANS la faille
    // en rideaux de cascades (colonnes étroites à bord sombre qui coulent vers le bas, crête d'écume en haut, écume
    // blanche en bas), formés AVANT les dégâts ; aux dégâts tout s'écroule dans la faille
    const Fc=c.versCam(Cc,1),sgF=((Fc.x-Cc.x)*nx+(Fc.z-Cc.z)*nz)>0?-1:1;   // côté de la lèvre du fond
    const nr=c.n2(5,9),Hh=big?4.4:3.8,Hr=big?2.9:2.5;
    let ix0=0;const rid=(B,ix,iz,hv,del)=>{ix0++;
     const q=c.add({k:0,pal:ix0%2?10:1,x:B.x,y:0,z:B.z,dx:-ix*.12,dy:1,dz:-iz*.12,w:1.7,h:.1,life:1300,age:-del,fin:.05,fout:.3,a:.9,
      f:(p)=>{if(p.age<0){p.h=.01;return}const e=1-Math.pow(1-Math.min(1,p.age/260),2),hh=Math.max(.05,hv*e);p.h=hh;p.y=hv-hh*.5;p.x=B.x+ix*.09*hh;p.z=B.z+iz*.09*hh}});
     rideau.push(q);
     rideau.push(c.add({k:10,pal:3,x:B.x,y:hv,z:B.z,w:1.1,h:.5,life:1300,age:-del,fin:.08,fout:.3,a:.95,opt:1}));
     rideau.push(c.add({k:10,pal:3,x:B.x+ix*.5,y:.25,z:B.z+iz*.5,w:1.3,h:.7,gw:.3,life:1300,age:-del-200,fin:.1,fout:.3,a:.9,opt:1}));
    };
    for(let i=0;i<nr;i++){const f=((i+.5)/nr-.5)*Lf*.9,B={x:Cc.x+d.x*f+nx*sgF*Wf*.5,z:Cc.z+d.z*f+nz*sgF*Wf*.5};
     let hm=Hr;try{hm=Math.min(Hr,EauMoteur.hautMax(B,1.2)*.9)}catch(e){}
     rid(B,-nx*sgF,-nz*sgF,Math.max(1.4,hm*R(.8,1)),Math.round(R(140,320)))}
    // aux deux bouts de la faille
    for(const e of [-1,1]){const B={x:Cc.x+d.x*e*Lf*.5,z:Cc.z+d.z*e*Lf*.5};let hm=Hr*.85;try{hm=Math.min(hm,EauMoteur.hautMax(B,1.2)*.9)}catch(er){}
     rid(B,-d.x*e,-d.z*e,Math.max(1.2,hm*R(.75,.9)),Math.round(R(200,380)))}
    fs.forEach(x=>{const S=c.sol(x);c.bulles({x:S.x,y:.2,z:S.z},c.n2(1,2),{etale:1,vy:1.3,etal:400,extra:{pal:9,a:.85}})});
    await J.tw(440,p=>{
     if(Math.random()<(c.low()?.15:.35)){const f=rs()*Lf*.9,o=rs()*Wf*.6;c.add({k:1,gr:1,pal:9,x:Cc.x+d.x*f+nx*o,y:.2,z:Cc.z+d.z*f+nz*o,vy:R(1.6,2.6),vx:rs()*.3,vz:rs()*.3,w:.24,h:.24,life:600,fin:.1,fout:.3,a:.9,opt:1})}
    },J.easeOut);
    await J.tw(720,p=>{
     if(p>.3&&p<.45&&Math.random()<(c.low()?.3:.6)){const f=rs()*Lf*.85,sg=Math.random()<.5?-1:1;
      c.add({k:5,pal:10,x:Cc.x+d.x*f+nx*sg*Wf*.4,y:Hr*R(.5,.8),z:Cc.z+d.z*f+nz*sg*Wf*.4,vx:-nx*sg*R(1,2),vy:-R(1,3),vz:-nz*sg*R(1,2),up:-12,w:.16,h:.6,life:R(260,360),fin:.05,fout:.4,a:.95,opt:1,sol:1})}
     if(p>.45&&!hit){
      doHit();J.shake(big?620:420);
      rideau.forEach(q=>{if(q)q.life=q.age+1});
      // les parois retombent dans la faille : grosse écume blanche et eau noire tout le long (déjà formées)
      const nP=c.n2(4,8);
      for(let i=0;i<nP;i++){const f=((i+.5)/nP-.5)*Lf*.9,o=rs()*Wf*.5;
       c.add({k:10,pal:3,x:Cc.x+d.x*f+nx*o,y:R(.6,1.3),z:Cc.z+d.z*f+nz*o,vx:rs()*.8,vy:R(.5,1.5),vz:rs()*.8,up:-8,drag:.6,w:R(1.6,2.2),h:R(1,1.4),gw:.6,gh:.3,life:R(420,560),fin:.02,fout:.4,a:.97,sol:1,opt:i>5?1:0});
       c.add({k:2,pal:1,x:Cc.x+d.x*f,y:.02,z:Cc.z+d.z*f,w:2.2,h:1.3,life:560,fin:.01,fout:.45,a:.9,opt:1})}
      fs.forEach(x=>{J.hopU(x,big?.95:.7,380);
       const S=c.sol(x),P=c.versCam(S,-.4),sc=big?1.3:1.15;
       K10.impact({x:P.x,y:1,z:P.z},sc,{ecumePal:3,brume:false,n:c.n2(2,3)});
       c.add({k:2,pal:1,x:P.x,y:.02,z:P.z,w:2.8*sc,h:1.8*sc,life:620,fin:.01,fout:.45,a:.95});
       c.gouttes({x:S.x,y:2.4,z:S.z},c.n2(3,5),{sp:3,up:2,grav:14,taille:1.2,life:620,pal:10});
      });
     }
    },J.lin);
    // phase 3 (320) : la faille se referme ; filets de courant bleu-vert qui filent d'elle vers chaque allié (COURANT)
    J.jaw(u,0);
    bords.forEach(q=>{if(q)q.life=Math.min(q.life,q.age+420)});
    fond.forEach(q=>{if(q)q.life=Math.min(q.life,q.age+700)});
    const al=(J.allies?J.allies(u):[]).filter(x=>x&&!x.dead&&x!==u&&x.m),t3=performance.now();
    al.forEach((x,ix)=>{const n=c.n2(2,3);
     for(let j=0;j<n;j++){const dec=(j-(n-1)/2)*.45,hh=R(.5,.9);
      // ruban de courant qui avance le long d'un arc au ras du sol de Thalweg à l'allié (tête + corps qui suit)
      c.add({k:-1,life:700,age:-j*60,f:(p)=>{if(p.age<0||!u.m||!x.m)return;const now=performance.now();if(now-(p.lt||0)<(c.low()?70:35))return;p.lt=now;
       const A=c.sol(u),B=c.sol(x),dx=B.x-A.x,dz=B.z-A.z,L=Math.hypot(dx,dz)||1,ox=-dz/L*dec,oz=dx/L*dec,e=Math.min(1,p.age/600),e0=Math.max(0,e-.2);
       const P=s=>({x:A.x+dx*s+ox*Math.sin(s*Math.PI),y:.35+Math.sin(s*Math.PI)*hh,z:A.z+dz*s+oz*Math.sin(s*Math.PI)});
       const P1=P(e0),P2=P(e);
       c.add({k:0,pal:j%2?10:0,x:(P1.x+P2.x)/2,y:(P1.y+P2.y)/2,z:(P1.z+P2.z)/2,dx:P2.x-P1.x,dy:P2.y-P1.y,dz:P2.z-P1.z,w:.55,h:Math.max(.5,Math.hypot(P2.x-P1.x,P2.z-P1.z)*1.5),life:420,fin:.05,fout:.55,a:.92,opt:1})}});
     }
     const Sx=c.sol(x);
     c.add({k:4,pal:0,x:Sx.x,y:.034,z:Sx.z,w:2.2,h:2,dx:rs(),dz:rs(),life:1100,age:-300,fin:.15,fout:.45,a:.55});
     c.add({k:7,pal:0,x:Sx.x,y:.05,z:Sx.z,w:1,h:1,life:900,age:-320,fin:.1,fout:.5,a:.85,f:(q,ph)=>{if(q.age<0)return;q.w=q.h=1+2*ph}});
    });
    await J.tw(320,p=>{},J.easeIn);
   }finally{doHit();J.jaw(u,0);m.fly=0;m.inner.position.y=0;rideau.forEach(q=>{if(q)q.life=Math.min(q.life,q.age+1)});restore()}
  },
  /* Fosse, cinématique longue (montée, 1300 ms comme defCharge) : les grands fonds s'ouvrent sous elle (eau noire qui
     tourne lentement, lueurs cyan et bulles qui remontent des profondeurs) */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,S=c.sol(u);
   c.flaque(S,2.6,{life:1600,pal:1,a:.85});
   c.tourbillon(S,2.8,{life:1450,gouttes:c.n2(4,8),tours:.8,haut:.6});
   c.onde(S,.6,3.4,{life:1200,pal:10});
   c.bulles({x:S.x,y:.2,z:S.z},c.n2(4,8),{etale:2.4,vy:1.2,etal:900,extra:{pal:9,a:.85}});
   await J.wait(1300);
  }
 });
})();

/* ===== eau_nacrelune.js ===== */
/* Nacrelune (« La marée qui revient », légendaire de la Côte, contrôle ; corps bleu #3a6fb0, nacre #e8f4ff, ailes de
   cristal, étoiles) : vraie eau pour ses attaques, par EauMoteur. Déclarée dans cote.js (Cote.dragons), pas dans le
   tableau principal : le moteur la branche par son id comme les autres (ANIM['nacrelune.basic'] + Cine.pick).
   Teintes : blanc-bleu argenté (pal 3) pour l'écume d'argent, la nacre et la lune ; bleu vif (pal 8) pour l'eau ;
   turquoise (pal 0) et bleu profond (pal 1) pour le contre-courant ; corail vif (pal 7) très léger pour le reflet nacré
   des perles ; vert d'eau (pal 4) pour ce qui va aux alliés (doux, clair, lent).
   Minutages recopiés des animations d'origine (affichage seulement) :
     - Écume d'argent (basic)   : A.proj (faceTo, pose 150, pose 90, vol 340 ms lin arc .2, dégâts à l'arrivée)
     - Contre-courant (special) : cinematiques.js pilierDeVerite (faceTo, tw 720 courbe par défaut « smooth »
                                  [B.easeInOut n'existe pas : tw prend sa courbe par défaut], dégâts quand le 2e pilier
                                  tombe : p>=.492 ; chocs à p>.272 et p>.712 ; tw 320 easeOut)
     - Reflux (ult)             : cinematiques.js souffleDAurore (soutien « jauge » : pose 180, tw 540 lin, effet à p>.4,
                                  pose 160) ; cinématique longue : pas de SIG.nacrelune -> defCharge (attente 1300 ms)
                                  remplacée par « charge » (même 1300 ms), pas de « fin » (l'origine n'en a pas). */
(()=>{
 if(!window.EauMoteur)return;
 const R=(a,b)=>a+Math.random()*(b-a),rs=()=>Math.random()-.5;
 const K3=EauMoteur.kit(3),K4=EauMoteur.kit(4);

 // perle nacrée : bulle argentée, parfois un reflet rosé par-dessus (nacre)
 function perle(c,P,s,o={}){
  const r=[c.add(Object.assign({k:1,gr:1,pal:3,x:P.x,y:P.y,z:P.z,w:s,h:s,life:700,fin:.12,fout:.4,a:.95,opt:1},o))];
  if(Math.random()<(o.rose===undefined?.35:o.rose))r.push(c.add(Object.assign({k:1,gr:1,pal:7,x:P.x,y:P.y,z:P.z,w:s*1.04,h:s*1.04,life:700,fin:.12,fout:.4,opt:1},o,{a:.35})));
  return r;
 }
 // repères caméra au sol autour d'un point : vers la caméra (ax,az) et vers la droite de l'écran (dx,dz)
 function reperes(c,S){const F=c.versCam(S,1),ax=F.x-S.x,az=F.z-S.z;return{ax,az,dx:-az,dz:ax}}
 // hauteur monde (y) et échelle de lune pour qu'un point au-dessus de (x,z) tombe à la fraction fy du haut de l'image,
 // avec un disque de diamètre fd × hauteur de l'image (la lune de base fait ~4 m de diamètre)
 function ecran(c,B,fy,fd){
  try{const cam=c.jeu.T3().camera,V3=THREE.Vector3;let lo=0,hi=60;
   for(let i=0;i<24;i++){const m=(lo+hi)/2,q=new V3(B.x,m,B.z).project(cam);if((1-q.y)/2>fy)lo=m;else hi=m}
   const y=(lo+hi)/2,q0=new V3(B.x,y,B.z).project(cam),q1=new V3(B.x,y+1,B.z).project(cam),pu=Math.abs(q1.y-q0.y)/2;   // fraction d'image par mètre
   return{y,sc:Math.max(.5,Math.min(3,fd/Math.max(1e-3,pu)/4))};
  }catch(e){return{y:6,sc:1}}
 }
 const alliés=(J,u)=>{const al=(J.allies?J.allies(u):[u]).filter(x=>x&&!x.dead);return al.length?al:[u]};

 // la lune-perle (Reflux) : halo de brume claire, disque de nacre argenté, reflet rosé ; partagée entre la montée
 // (charge) et l'ultime de la cinématique longue pour ne pas en dessiner deux
 let LUNE=null;
 function lune(c,M,vie,o={}){
  const g=c.jeu.G(),sc=o.sc||1,monte=o.monte||0,dt0=performance.now();
  // M peut être une fonction (recalculée à chaque image : la caméra change de plan pendant l'ultime) qui rend {x,y,z,sc}
  const Mf=typeof M==='function'?M:()=>M;
  const pos=(q)=>{const MM=Mf(),e=monte?1-Math.pow(1-Math.min(1,q.age/monte),2):1,y0=o.y0===undefined?MM.y:(typeof o.y0==='function'?o.y0():o.y0);q.x=MM.x;q.z=MM.z;q.y=y0+(MM.y-y0)*e};
  const grow=(q,base)=>{const e=Math.min(1,Math.max(0,q.age)/(o.pousse||320));const k=.55+.45*(1-Math.pow(1-e,2)),MM=Mf();q.w=q.h=base*(MM.sc||sc)*k;pos(q)};
  // halo large, disque lumineux (deux brumes claires empilées), bord net de nacre (bulle argentée + reflet rosé)
  const L=[
   c.add({k:3,pal:3,w:5,h:5,life:vie,fin:.15,fout:.3,a:.6,f:q=>grow(q,8.5)}),
   c.add({k:3,pal:3,w:2,h:2,life:vie,fin:.12,fout:.3,a:1,L:.35,f:q=>grow(q,4.2)}),
   c.add({k:3,pal:3,w:2,h:2,life:vie,fin:.12,fout:.3,a:1,f:q=>grow(q,3.6)}),
   c.add({k:10,pal:3,w:2,h:2,life:vie,fin:.15,fout:.3,a:.95,f:q=>grow(q,3.5)}),   // surface marbrée de la lune (écume blanche, creux bleutés)
   c.add({k:1,gr:1,pal:7,w:2,h:2,life:vie,fin:.15,fout:.3,a:.35,f:q=>grow(q,3.9)}),
   c.add({k:1,gr:1,pal:3,w:2,h:2,life:vie,fin:.15,fout:.3,a:.9,f:q=>grow(q,4)})
  ];
  LUNE={L,g,M,t:dt0};
  return L;
 }
 const luneVive=(c)=>LUNE&&LUNE.g===c.jeu.G()&&LUNE.L.some(q=>q&&q.age<q.life-150)?LUNE:null;

 EauMoteur.dragon('nacrelune',{
  pal:8,

  /* Écume d'argent : une boule d'écume argentée file vers la cible en semant des perles nacrées ; à l'arrivée une
     petite vague d'argent se dresse et claque sur la cible (rouleau dans le sens du tir), gerbe d'eau, écume blanche,
     et les perles éclatent autour d'elle (le bonus qu'on lui arrache) */
  basic:async(u,t,ap,c)=>{
   const J=c.jeu;
   await J.faceTo(u,J.upos(t));await J.pose(u,{b:-.3},150);J.jaw(u,1);J.pose(u,{b:.25},90);
   const a=J.mouthP(u),to=J.wp(t,1.2);let lt=0;
   await c.tir(a,to,340,{sc:1.25,arc:.2,pal:8,brume:1,pendant:(p,b)=>{
    const now=performance.now();if(now-lt<(c.low()?70:35))return;lt=now;
    perle(c,{x:b.x+rs()*.5,y:b.y+rs()*.5,z:b.z+rs()*.5},R(.26,.44),{vx:rs()*.8,vy:R(.3,.9),vz:rs()*.8,life:R(450,700)});
    c.add({k:10,pal:3,x:b.x,y:b.y,z:b.z,vy:.3,w:.9,h:.7,gw:.6,gh:.5,life:320,fin:.05,fout:.6,a:.9,opt:1});   // écume d'argent qui s'effiloche
   }});
   J.jaw(u,0);J.shake(180);ap();
   if(!J.V())return;
   const S=c.sol(t),P0=J.upos(u),dx=S.x-P0.x,dz=S.z-P0.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l;
   // la vague d'argent : posée un peu avant la cible côté Nacrelune, elle se dresse d'un coup et retombe sur elle
   const W=c.versCam({x:S.x-ux*.8,y:0,z:S.z-uz*.8},.3),fl=c.gauche(ux,uz),t0=performance.now();
   c.add({k:8,gr:fl,pal:8,x:W.x,y:0,z:W.z,w:3.6,h:2,life:620,fin:.03,fout:.45,a:.97,L:.25,
    f:(q)=>{const e=Math.min(1,(performance.now()-t0)/170);q.h=2+1.6*(1-Math.pow(1-e,2));q.w=q.h*1.4;q.x=W.x+ux*e*.6;q.z=W.z+uz*e*.6}});
   // correction 2 (14/12) : l'éclaboussure est reculée (elle mordait sur la plaque de vie) ; c'est une gerbe d'écume
   // d'argent et de perles, pas la même coupe bleue que Thalassa et Nérys
   const Sb=c.versCam(S,-.8);
   c.add({k:2,pal:3,x:Sb.x,y:.02,z:Sb.z,w:2.4,h:1.5,life:520,fin:.01,fout:.45,a:.95});
   c.add({k:4,pal:3,x:Sb.x,y:.035,z:Sb.z,w:1.8,h:1.5,dx:rs(),dz:rs(),life:900,fin:.03,fout:.5,a:.7});
   K3.ecume({x:Sb.x,y:1,z:Sb.z},c.n2(2,3),{w:1.3,h:.9,sp:1.6});
   c.gouttes({x:to.x,y:to.y,z:to.z},c.n2(4,8),{pal:8,sp:2.6,up:3,grav:11,taille:1.1,life:560,vx:ux*3,vz:uz*3});
   c.onde(Sb,.3,1.4,{life:600,pal:3});
   // les perles éclatent autour de la cible
   for(let i=0,n=c.n2(5,10);i<n;i++){const an=i/n*6.283+R(-.3,.3),v=R(1.2,2.2);
    perle(c,{x:to.x+Math.cos(an)*.3,y:to.y+R(-.2,.3),z:to.z+Math.sin(an)*.3},R(.3,.46),{vx:Math.cos(an)*v,vy:R(.4,1.4),vz:Math.sin(an)*v,drag:1.6,life:R(500,750)})}
  },

  /* Contre-courant : sous la cible s'ouvre un GRAND tourbillon bleu nuit (fond sombre, bord d'écume blanche opaque,
     bras en spirale contrastés) qui tourne visiblement À L'ENVERS (comme le vortex de l'icône) ; des courants d'eau
     bleu foncé à crête blanche tournent autour d'elle en se resserrant ; une première vague la bouscule (p .27), le
     courant se referme sur elle et éclate (dégâts, p .49) ; puis la marée volée part de la cible en un vrai filet
     d'eau vert d'eau et en grosses gouttes rondes vers l'allié le plus lent (sa jauge : doux, rien d'agressif chez lui).
     Correction 2 (14/12) : tourbillon 2 fois plus grand et sombre, courants foncés au lieu de rubans pâles, transfert
     visible, éclaboussure reculée loin de la plaque de vie. */
  special:async(u,t,ap,c)=>{
   const J=c.jeu,m=u.m,ab=c.ab,big=c.big;
   const seul=ab.t==='enemy'&&t&&!t.dead,fs=c.fs;
   const tgt=seul?J.wp(t,.8):J.center(u);
   const restore=c.mood('#0e5a78',.62,.56);
   let hit=false;const doHit=()=>{if(!hit){hit=true;ap()}};
   const viv=[];let choc1=false,choc3=false,lent=null;
   const Rv=big?2.5:2.3;   // correction 3 (14/12) : tourbillon plus large que le dragon (était 1,75 / 2)
   try{
    await J.faceTo(u,tgt);
    J.pose(u,{b:-.45,r:-1.3,l:-1.3},300);J.jaw(u,1);
    const P0=J.upos(u).clone();
    const G=fs.map(x=>{
     // centre du tourbillon un peu reculé (loin de la caméra) : il ne passe pas sur la plaque de vie
     const S=c.versCam(c.sol(x),-.9),o={x,S,rib:[],ec:[],cur:[]};
     o.fd=c.add({k:4,pal:1,x:S.x,y:.033,z:S.z,w:.5,h:.5,life:1e7,fin:0,fout:0,a:.9});
     o.tb=c.add({k:6,pal:1,x:S.x,y:.045,z:S.z,w:.5,h:.5,dx:1,dz:0,life:1e7,fin:0,fout:0,a:1,L:.25});
     o.cr=c.add({k:6,pal:9,x:S.x,y:.046,z:S.z,w:.3,h:.3,dx:0,dz:1,life:1e7,fin:0,fout:0,a:.9});
     o.bd=c.add({k:7,pal:3,x:S.x,y:.05,z:S.z,w:.5,h:.5,life:1e7,fin:0,fout:0,a:1});
     o.bd2=c.add({k:7,pal:1,x:S.x,y:.049,z:S.z,w:.5,h:.5,life:1e7,fin:0,fout:0,a:.8});
     // correction 3 (14/12) : courants COURBES (plus de lames droites) : chaque courant est une chaîne de courts
     // rubans bleu nuit qui suit la spirale et tourne à l'envers en se resserrant, tête turquoise et crête d'écume
     const nCur=c.n2(3,4),nSeg=c.n2(4,6);
     for(let i=0;i<nCur;i++){const ch=[];
      for(let j=0;j<nSeg;j++){const q=c.add({k:0,pal:j===0?0:1,w:.62*(1-j/nSeg*.45),h:.8,life:1e7,fin:0,fout:0,a:.9,opt:j>3?1:0});if(q){ch.push(q);o.rib.push(q)}}
      const ec=c.add({k:10,pal:3,w:.8,h:.5,life:1e7,fin:0,fout:0,a:.95,opt:1});if(ec)o.ec.push(ec);
      o.cur.push({a0:i/nCur*6.283,hf:nCur>1?i/(nCur-1):0,ch,ec})}
     viv.push(o.fd,o.tb,o.cr,o.bd,o.bd2,...o.rib,...o.ec);return o});
    let lt=0;
    await J.tw(720,p=>{
     const e=Math.min(1,p/.492),now=performance.now(),ou=Math.min(1,p*2.4);
     G.forEach(o=>{
      const r=2.4-1.0*e,ang=-p*11;   // sens inverse du Tourbillon de Maelström
      if(o.fd)o.fd.w=o.fd.h=(.4+Rv*2.3*ou);
      if(o.tb){o.tb.w=o.tb.h=.5+Rv*2*ou;o.tb.dx=Math.cos(ang);o.tb.dz=Math.sin(ang)}
      if(o.cr){o.cr.w=o.cr.h=.3+Rv*1.1*ou;o.cr.dx=Math.cos(ang*1.5);o.cr.dz=Math.sin(ang*1.5)}
      if(o.bd)o.bd.w=o.bd.h=.5+Rv*2.5*ou;
      if(o.bd2)o.bd2.w=o.bd2.h=.4+Rv*2.15*ou;
      if(!hit)o.cur.forEach(cu=>{const A=cu.a0-p*13,rr=Rv*(1.15-.45*e)*(1-.2*cu.hf),hy=.35+cu.hf*1.9*(.4+.6*e);
        const Pt=a=>({x:o.S.x+Math.cos(a)*rr,z:o.S.z+Math.sin(a)*rr*.85,y:hy-(a-A)*.25});
        cu.ch.forEach((q,j)=>{const P1=Pt(A+j*.34),P2=Pt(A+(j+1)*.34),vx=P1.x-P2.x,vy=P1.y-P2.y,vz=P1.z-P2.z;
         q.x=(P1.x+P2.x)/2;q.y=(P1.y+P2.y)/2;q.z=(P1.z+P2.z)/2;q.dx=vx;q.dy=vy;q.dz=vz;q.h=Math.max(.3,Math.hypot(vx,vy,vz)*1.6)});
        if(cu.ec){const H=Pt(A-.08);cu.ec.x=H.x;cu.ec.y=H.y+.3;cu.ec.z=H.z}});
      if(!hit&&now-lt>(c.low()?90:45)){const a=R(0,6.283),rr=Rv*.9;
       c.add({k:1,pal:8,x:o.S.x+Math.cos(a)*rr,y:.2,z:o.S.z+Math.sin(a)*rr*.85,w:.26,h:.26,life:520,fin:.1,fout:.4,a:.95,opt:1,
        f:(q,ph)=>{const an=a-ph*4,r2=rr*(1-ph*.85);q.x=o.S.x+Math.cos(an)*r2;q.z=o.S.z+Math.sin(an)*r2*.85;q.y=.2}})}
     });
     if(now-lt>(c.low()?90:45))lt=now;
     // 1er choc : le courant gifle la cible (comme le 1er pilier)
     if(p>.272&&!choc1){choc1=true;J.shake(big?380:260);
      G.forEach(o=>{const W=J.wp(o.x,.7);c.gouttes(W,c.n2(3,6),{pal:1,sp:2.4,up:2.4,grav:11,taille:1.1,life:480});c.onde(o.S,.4,1.8,{life:500,pal:3})})}
     if(p>=.492&&!hit){
      // l'allié le plus lent AVANT les dégâts (c'est lui qui reçoit la jauge ; lecture seule)
      try{lent=J.allies(u).filter(a=>a!==u&&!a.dead).sort((a,b)=>a.tm-b.tm)[0]||null}catch(e){lent=null}
      J.shake(big?580:420);doHit();
      fs.forEach(f=>J.hopU(f,1.25));
      G.forEach(o=>{
       // l'hélice se défait d'un coup : rubans et crêtes éteints net, grosses gouttes sombres qui retombent
       o.ec.forEach(q=>{if(q)q.life=q.age+1});
       o.rib.forEach((q,i)=>{if(!q)return;q.life=q.age+1;if(i%(c.low()?4:2))return;
        c.add({k:1,pal:1,x:q.x,y:q.y,z:q.z,vx:q.dx*2+rs(),vy:R(0,2),vz:q.dz*2+rs(),up:-12,w:.36,h:.36,life:R(450,600),fin:.02,fout:.3,a:1,sol:1,opt:1})});
       const S=o.S,ax=P0.x-S.x,az=P0.z-S.z,l=Math.hypot(ax,az)||1,bx=ax/l,bz=az/l;
       // le courant éclate : couronne sombre déjà formée, gerbe tangente (sens inverse), écume blanche
       c.add({k:2,pal:1,x:S.x,y:.02,z:S.z,w:3.2,h:2,life:560,fin:.01,fout:.45,a:.95});
       K3.ecume({x:S.x,y:1.1,z:S.z},c.n2(1,2),{w:1.4,h:1,sp:1.2});
       for(let i=0,n=c.n2(5,10);i<n;i++){const a=i/n*6.283+R(-.2,.2),v=R(3.5,5.5),rr=.9;
        c.add({k:5,pal:1,x:S.x+Math.cos(a)*rr,y:R(.6,1.6),z:S.z+Math.sin(a)*rr,vx:Math.sin(a)*v+Math.cos(a)*1.5,vy:R(2,4),vz:-Math.cos(a)*v+Math.sin(a)*1.5,up:-12,drag:.5,w:R(.28,.38),h:R(.7,1),life:R(420,560),fin:.02,fout:.5,a:.95,sol:1})}
       c.flaque(S,2,{life:1300,pal:1,a:.7});
      });
      // la marée volée : un filet d'eau vert d'eau + grosses gouttes rondes qui vont vers l'allié le plus lent
      if(lent&&lent.m){const A0=J.wp(G[0]?G[0].x:t,1.4),B=()=>lent.m?J.wp(lent,1.2):A0,t0=performance.now();
       const arcP=(e3,hh)=>{const Bp=B();return{x:A0.x+(Bp.x-A0.x)*e3,y:A0.y+(Bp.y-A0.y)*e3+Math.sin(e3*Math.PI)*hh,z:A0.z+(Bp.z-A0.z)*e3}};
       for(let i=0,n=c.n2(6,11);i<n;i++){const d0=i*40,hh=2.2,s=R(.42,.58);
        c.add({k:1,pal:i%3===2?0:4,w:s,h:s,life:900,age:-d0,fin:.1,fout:.3,a:.95,opt:i>6?1:0,
         f:(q)=>{if(q.age<0)return;const qq=Math.min(1,q.age/650),e3=qq*qq*(3-2*qq);const P=arcP(e3,hh);q.x=P.x;q.y=P.y;q.z=P.z}})}
       // ruban d'eau continu qui suit le même arc (vert d'eau, doux)
       c.add({k:-1,life:620,f:()=>{const now=performance.now();if(now-(c.__lf||0)<(c.low()?60:30))return;c.__lf=now;
        const e3=Math.min(1,(now-t0)/700),P1=arcP(Math.max(0,e3-.12),2.2),P2=arcP(e3,2.2),dx=P2.x-P1.x,dy=P2.y-P1.y,dz=P2.z-P1.z;
        c.add({k:0,pal:4,x:(P1.x+P2.x)/2,y:(P1.y+P2.y)/2,z:(P1.z+P2.z)/2,dx,dy,dz,w:.6,h:Math.max(.6,Math.hypot(dx,dy,dz)*1.3),life:360,fin:.05,fout:.6,a:.85,opt:1})}});
       const SL=c.sol(lent);
       c.add({k:4,pal:4,x:SL.x,y:.035,z:SL.z,w:2.4,h:2.2,life:1100,age:-650,fin:.2,fout:.45,a:.55});
       c.add({k:7,pal:4,x:SL.x,y:.05,z:SL.z,w:1,h:1,life:900,age:-680,fin:.1,fout:.5,a:.75,f:(q,ph)=>{if(q.age<0)return;q.w=q.h=(.5+1.4*ph)*2.5}});
       for(let i=0;i<c.n2(2,4);i++)c.add({k:1,gr:1,pal:4,x:SL.x+rs()*1,y:.3,z:SL.z+rs()*1,vy:R(.4,.7),w:.3,h:.3,life:1100,age:-R(650,850),fin:.15,fout:.35,a:.85,opt:1});
      }
     }
     // 3e choc : le reflux claque une dernière fois (comme le 3e pilier)
     if(p>.712&&!choc3){choc3=true;J.shake(big?320:220);
      G.forEach(o=>{c.eclabousse(o.S,.7,{n:c.n2(2,4),flaque:false,onde:false})})}
     if(hit){const k=Math.max(0,1-(p-.492)/.5);G.forEach(o=>{if(o.tb)o.tb.a=k;if(o.cr)o.cr.a=k*.9;if(o.bd)o.bd.a=k;if(o.bd2)o.bd2.a=k*.8;if(o.fd)o.fd.a=k*.9})}
    });
    doHit();
    await J.tw(320,p=>{G.forEach(o=>{for(const q of [o.tb,o.cr,o.bd,o.bd2,o.fd])if(q)q.a=0})},J.easeOut);
   }finally{for(const q of viv)if(q)q.life=Math.min(q.life,q.age+1);doHit();J.jaw(u,0);m.fly=0;m.inner.position.set(0,0,0);restore()}
  },

  /* Reflux (cinématique courte et partie centrale de la longue) : une grande lune de nacre (halo, disque marbré) se
     lève BAS dans le ciel derrière l'équipe, bien dans le cadre ; son reflet trace un large chemin d'argent sur le sable
     jusqu'aux alliés ; autour de chaque allié deux anneaux d'eau (gouttes à bord sombre, écume blanche opaque) montent
     lentement en tournant comme les anneaux d'origine, et de grosses perles claires s'élèvent (+20 % de jauge).
     Rien qui frappe : clair, doux, lent. Correction 2 (14/12) : lune dans le cadre, plus grande ; anneaux d'eau à
     l'échelle des anneaux d'origine ; perles 2 fois plus grosses et plus nombreuses. */
  ult:async(u,t,ap,c)=>{
   const J=c.jeu,al=alliés(J,u),Z=c.zone(al)||{cx:J.upos(u).x,cz:J.upos(u).z,rx:3,rz:3};
   const restore=c.mood('#8fb8ff',.78,.7);
   let done=false,pre=false;const doHit=()=>{if(!done){done=true;ap()}};
   const T=[];
   try{
    const C={x:Z.cx,y:0,z:Z.cz},Q=reperes(c,C),dz0=Math.max(Z.rx,Z.rz);
    // la lune : derrière l'équipe ; hauteur et taille choisies À L'ÉCRAN (centre à 21 % du haut, diamètre 19 % de la
    // hauteur de l'image) : toujours entière dans le cadre, quel que soit le plan de la caméra
    const Mb={x:C.x-Q.ax*(dz0+5),z:C.z-Q.az*(dz0+5)};
    // le centre descend jusqu'à 21 % du haut, mais le disque reste au-dessus des plaques de nom qu'il chevauche ;
    // recalculé toutes les 60 ms (la caméra de la cinématique longue passe du gros plan au plan large)
    const fd=.17;let mt=-1e9,mv=null;
    const M=()=>{const now=performance.now();if(mv&&now-mt<60)return mv;mt=now;
     let fy=.21;
     try{const cv=J.T3().renderer.domElement.getBoundingClientRect(),q=new THREE.Vector3(Mb.x,5,Mb.z).project(J.T3().camera),mx=cv.left+(q.x+1)/2*cv.width,rx=fd*cv.height*.6;
      document.querySelectorAll('.lb').forEach(e=>{const b=e.getBoundingClientRect();if(b.width>0&&b.right>mx-rx&&b.left<mx+rx&&b.top>cv.top)fy=Math.min(fy,(b.top-cv.top)/cv.height-fd*.75-.02)})}catch(e){}   // correction 3 : marge (la lune touchait la plaque)
     fy=Math.max(fd*.55,fy);const ec=ecran(c,Mb,fy,fd);mv={x:Mb.x,y:ec.y,z:Mb.z,sc:ec.sc};return mv};
    const lv=luneVive(c);
    if(lv)lv.L.forEach(q=>{if(q)q.life=Math.min(q.life,q.age+250)});   // celle de la montée s'efface (plan serré)
    lune(c,M,1700,{monte:420,y0:()=>M().y*.8});
    // chemin de lune : large reflet d'argent étiré au sol, de sous la lune jusqu'aux alliés, scintillements
    const Lc=dz0+6,PC={x:C.x-Q.ax*(Lc*.5-.5),z:C.z-Q.az*(Lc*.5-.5)};
    // correction 3 : liseré sombre sous le chemin (il ne se voyait pas sur le sable clair)
    T.push(c.add({k:4,pal:1,x:PC.x,y:.031,z:PC.z,dx:Q.ax,dz:Q.az,w:4.6,h:Lc*1.03,life:1600,fin:.2,fout:.4,a:.5}));
    T.push(c.add({k:4,pal:8,x:PC.x,y:.033,z:PC.z,dx:Q.ax,dz:Q.az,w:3.6,h:Lc,life:1600,fin:.2,fout:.4,a:.8}));
    T.push(c.add({k:4,pal:3,x:PC.x,y:.035,z:PC.z,dx:Q.ax,dz:Q.az,w:2,h:Lc*.95,life:1500,fin:.2,fout:.4,a:.95}));
    c.emettre(1200,()=>{if(Math.random()<(c.low()?.3:.6)){const f=R(-.5,.45)*Lc;
     c.add({k:10,pal:3,x:PC.x+Q.ax*f+Q.dx*rs()*1.6,y:.08,z:PC.z+Q.az*f+Q.dz*rs()*1.6,w:R(.5,.8),h:R(.25,.4),life:R(300,500),fin:.2,fout:.5,a:.95,opt:1})}});
    // anneaux d'eau autour de chaque allié : 2 anneaux qui montent lentement en tournant (comme l'origine, cycles
    // de p*2,6 sur 2,4 m) ; chaque anneau = gouttes d'eau à bord sombre + paquets d'écume blanche opaque
    // correction 3 : au téléphone (image de moins de 900 px de large) gouttes et paquets d'écume deux fois plus gros
    let tel=false;try{tel=J.T3().renderer.domElement.getBoundingClientRect().width<900}catch(e){}
    const kt=tel?2:1,nA=c.n2(6,9),anneaux=[];
    al.forEach(x=>{for(let k=0;k<2;k++)for(let i=0;i<nA;i++){const a0=i/nA*6.283,ec2=i%2===0;
     const q=c.add({k:ec2?10:1,pal:ec2?3:8,w:(ec2?.62:.34)*kt,h:(ec2?.42:.34)*kt,life:1e7,fin:0,fout:0,a:0,opt:i>6?1:0,
      f:(q)=>{const W=J.upos(x),p=q.pp||0,y=.45+((p*2.6+k*.5)%1)*2.3,r=1.05+Math.sin(p*Math.PI)*.45,an=a0+p*6*(k?-1:1);
       q.x=W.x+Math.cos(an)*r;q.z=W.z+Math.sin(an)*r*.8;q.y=y;q.a=(ec2?.95:1)*Math.sin(Math.min(1,p)*Math.PI)}});
     if(q){anneaux.push(q);T.push(q)}}});
    await J.pose(u,{r:-.45,l:-.45,b:-.22},180);
    await J.tw(540,p=>{
     anneaux.forEach(q=>{q.pp=p});
     if(!done&&Math.random()<(c.low()?.25:.5)){const x=al[Math.floor(Math.random()*al.length)],S=c.sol(x);perle(c,{x:S.x+rs()*1.4,y:.5,z:S.z+rs()*1.2},R(.32,.5),{vy:R(.4,.7),life:900})}
     // la marée arrive aux pieds AVANT l'effet (au ralenti de l'ultime, ce qui naît aux dégâts mettrait 2 s à paraître)
     if(p>.22&&!pre){pre=true;
      al.forEach(x=>{const S=c.sol(x);
       c.add({k:4,pal:8,x:S.x,y:.035,z:S.z,w:2.4,h:2.1,dx:rs(),dz:rs(),life:1500,fin:.06,fout:.45,a:.7});
       c.onde(S,.5,1.6,{life:1300,pal:3,a:1,fin:.03});
       K4.bulles({x:S.x,y:.5,z:S.z},c.n2(3,5),{etale:1.2,vy:.5,vie:1.4,taille:1.6,extra:{pal:4,a:.95,fin:.04}});
      });
     }
     if(p>.4&&!done){doHit();
      al.forEach(x=>{const S=c.sol(x);
       c.onde(S,.3,1.4,{life:1100,pal:4,a:.9,fin:.02});
       // la perle de la marée au-dessus de chacun : grosse, déjà là, monte lentement et s'efface
       const H=J.wp(x,1.7);perle(c,{x:H.x,y:H.y+.4,z:H.z},1.15,{vy:.32,life:1100,fin:.02,fout:.5,rose:.6});
       for(let i=0;i<c.n2(1,3);i++)perle(c,{x:H.x+rs()*1.4,y:H.y-.3+R(0,.6),z:H.z+rs()*1},R(.4,.6),{vy:R(.25,.45),life:1000,fin:.02,fout:.5});
      });
     }
    },J.lin);
    J.pose(u,{r:0,l:0,b:0},160);
   }finally{doHit();J.pose(u,{r:0,l:0,b:0},100);for(const q of T)if(q)q.life=Math.min(q.life,q.age+1);restore()}
  },

  /* Reflux (cinématique longue, montée, 1300 ms comme defCharge) : la mer se retire sous Nacrelune (ondes qui se
     resserrent vers elle), des perles montent, et la lune de nacre se lève lentement derrière elle */
  charge:async(u,t,ap,c)=>{
   const J=c.jeu,P=J.upos(u).clone(),S={x:P.x,y:0,z:P.z},Q=reperes(c,S);
   c.flaque(S,2.6,{life:1700,pal:8,a:.8});
   // la lune se lève derrière elle, un peu de côté (dans le cadre serré de la montée), puis reste pour l'ultime
   const sd=J.side?-J.side(u):1;
   lune(c,{x:S.x-Q.ax*5+Q.dx*sd*2.6,y:3.4,z:S.z-Q.az*5+Q.dz*sd*2.6},2400,{monte:1250,y0:.6,pousse:600,sc:.55});
   c.emettre(1250,()=>{if(Math.random()<(c.low()?.15:.3))perle(c,{x:S.x+rs()*2.4,y:.3,z:S.z+rs()*2.4},R(.16,.3),{vy:R(.5,.9),life:900})});
   for(let i=0;i<3;i++){c.onde(S,3.4,.6,{life:520,pal:3,a:.9});await J.wait(430)}
   await J.wait(10);
  }
 });
})();
