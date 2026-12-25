/* Arène des Dragons : vrais effets d'ombre des dragons d'ombre (moteur OmbreMoteur).
   Fichier FABRIQUÉ par essais/ombre/construire.py à partir de essais/ombre/ombre_<id>.js : ne pas l'éditer à la main.
   Affichage seulement : aucune règle de combat, mêmes durées et même moment des dégâts. */

/* ===== ombre_moteur.js ===== */
/* Moteur d'ombre commun aux dragons d'ombre (Arène des Dragons, three.js r128) : window.OmbreMoteur.
   Indépendant de FeuMoteur, BraseroFeu, EauMoteur, NatureMoteur et LumiereMoteur (son propre maillage instancié, son propre
   nuanceur, ses propres teintes ; rien des autres n'est touché), même architecture et mêmes garde-fous que NatureMoteur.
   Chargé après nature_dragons.js, puis chaque dragon : ombre_<id>.js appelle OmbreMoteur.dragon(id,{...}).
   Branché par « if(window.OmbreMoteur)OmbreMoteur.init(__c=>eval(__c)) » juste après NatureMoteur.init.
   Affichage seulement : aucune règle, aucun dégât, aucun tirage du jeu ne change (Math.random seulement, jamais RND).
   Rendu : UN maillage instancié de taches (1 appel de dessin) + au plus 9 maillages d'objets en volume (1 appel par sorte
   utilisée), partagés par tous les dragons d'ombre, posés dans la scène seulement quand quelque chose vit, retirés ensuite. Aucune lumière ajoutée. Graphismes bas (QL 0) : moitié moins.
   SPÉCIAL OMBRE : le noir ne se voit pas sur les décors sombres. Chaque forme a donc
     - un contour sombre à l'intérieur du bord (lisible sur le sable clair),
     - un LISERÉ clair ou coloré à l'extérieur du bord (lisible dans la nuit, la Caverne, le Volcan), réglable : li (0 = aucun,
       1 = normal, 2 = épais) et lc (0 = couleur « clair » de la teinte, 1 = couleur « accent ») ; gl = lueur autour (0..1).
   Formes (k) :
     0 volute de fumée qui s'enroule (masse bosselée + spirale)      1 nappe de brume au sol (posée à plat, s'étend avec rv)
     2 flocon de suie (gr:1 cendre à bords de braise)                 3 bulle toxique (gr:1 goutte étirée dans le sens de sa vitesse)
     4 os long (deux têtes à chaque bout)                             5 crâne (orbites, nez, dents ; gr:1 yeux qui brillent)
     6 côte qui sort du sol (posée, courbée par cb)                    7 griffe qui sort du sol (posée) ; gr:1 griffure (3 entailles)
     8 main d'ombre à cinq doigts (posée ; cb 0 ouverte -> 1 serrée ; cz 1 = main gauche)
     9 tentacule (posé, ondule) ; gr:1 chaîne (maillons, étirée de a vers b)
    10 spectre (drapé, deux yeux, bouche)                             11 croissant / lame de nuit ; gr:1 dague
    12 lune (rv = phase : 1 pleine) ; gr:1 éclipse (disque noir + couronne)
    13 étoile sombre (4 branches, cœur noir)                          14 faille du vide (posée, verticale, s'ouvre avec rv)
    15 éclat de miroir                                                16 plume noire
    17 œil qui s'ouvre (rv = ouverture)                               18 cercle runique au sol (se trace avec rv)
    19 onde au sol (gr:1 anneau doux)                                 20 voile protecteur (dôme posé, grandit avec rv)
    21 lueur douce (soin) ; gr:1 feu follet (tête + traîne, étiré selon sa vitesse)
    22 ombre de contact au sol (tache douce sombre sous un objet posé)
    23 FUMÉE DOUCE (volume : bruit animé, bords fondus, cœur dense, éclairée d'en haut, s'effiloche en vieillissant)
    24 halo additif (lumière dans le noir) ; gr:1 éclat en étoile (4 rayons fins)
    25 étincelle / braise froide (traînée additive étirée selon sa vitesse)
    26 tache au sol qui s'étend (flaque d'ombre à bords irréguliers, gouttes projetées) ; gr:1 avec fissures qui luisent
   COUCHE « VOLUME » (depuis le 15/12) : vrais objets 3D éclairés, maillages instanciés partagés (1 appel de dessin par
   sorte d'objet, 9 sortes : os, crâne, segment, pointe, maillon, lame, éclat, plume, orbe), une seule matière (éclairée par la
   lumière de la scène lue à chaque image, liseré coloré, porosité de l'os, miroir, dissolution en cendres à liseré brûlant).
   Objets composés en JS : main à cinq doigts articulés, côtes et cage, griffes, tentacules, chaînes, dague, faux, crâne à
   yeux qui luisent. Budget commun (taches + objets) : 250 au téléphone (largeur < 900) et en graphismes bas, 900 sinon.
   Teintes : table de 128 lignes de 4 couleurs [contour sombre, corps, clair (liseré), accent (lueur, yeux)], voir PALS ;
   OmbreMoteur.teinte(nom,[4 couleurs]) ajoute ou change une teinte ; toute aide accepte {pal:n} ou {pal:'nom'}. */
(()=>{
 'use strict';
 let H=null;
 const MAXI=900;              // places du maillage des taches (plafond dur)
 // budget commun taches + objets en volume : 250 au téléphone et en graphismes bas, 900 sur ordinateur ;
 // au-delà de 85 % du budget, les formes « sacrifiables » (opt:1) sont refusées
 const TEL=()=>{try{return innerWidth<900}catch(e){return false}};
 const budget=()=>(LOWQ()||TEL())?250:900;
 function LOWQ(){try{return H.QL()===0}catch(e){return false}}
 const ST={refus:0,refusOpt:0,max:0,erreurs:0,etiq:0,etiqT:0,etiqK:'',max3:0,maxT:0,appels:0};
 const FL={mesh:null,geo:null,mat:null,list:[],run:false,lastTick:0,t:0,g:null,attr:null,tok:0,ptex:null,pdat:null};
 const DBG={etiq:false};
 let PAL=0;

 /* ------------------------------------------------------------------ teintes */
 // [contour sombre, corps, clair (liseré), accent (lueur)]
 const PALS=[
  ['suie',      ['#0a090c','#2e2b33','#b9b2c4','#ff5a6a']],   // 0 fumée de cheminée : gris charbon, liseré cendre claire, braise rouge
  ['fumee',     ['#0c0a10','#3a3542','#cfc6dc','#a06be0']],   // 1 fumée grise à liseré clair, lueur violette
  ['os',        ['#3a3326','#d2cbb6','#f5f1e4','#7dff8a']],   // 2 os ivoire, lueur spectrale verte
  ['osSombre',  ['#241f16','#8f8770','#d9d2bd','#7dff8a']],   // 3 os vieilli
  ['spectre',   ['#0d2a1c','#5fbf8c','#d8ffe8','#7dff8a']],   // 4 esprit vert pâle
  ['poison',    ['#16081f','#55337f','#c79cff','#9cff57']],   // 5 bulle violette, lueur verte
  ['venin',     ['#0d1f06','#5fa82a','#d0ff8a','#b266ff']],   // 6 goutte verte
  ['nuit',      ['#07051a','#2f2858','#c9b8ff','#8f7af0']],   // 7 bleu nuit, liseré lilas
  ['lune',      ['#2a2450','#cfc4f2','#f6f0ff','#c9b8ff']],   // 8 lune pâle
  ['vide',      ['#05020a','#3a1f5a','#e3b6ff','#ff3bd0']],   // 9 néant violet, accent magenta
  ['neant',     ['#06020a','#4a1f6a','#ffb0c0','#ff3b5c']],   // 10 néant rouge (Nihil)
  ['miroir',    ['#1a1630','#6e6aa8','#eef0ff','#b8f0ff']],   // 11 miroir argenté
  ['plume',     ['#050409','#1d1a2a','#8f86b8','#c77dff']],   // 12 plume noire irisée
  ['griffe',    ['#060508','#24212b','#c9b8ff','#ff5a6a']],   // 13 griffe noire
  ['ame',       ['#1a0a2a','#7a4fb0','#e9d6ff','#7dffb0']],   // 14 âme (soin d'ombre) : lilas et vert d'eau
  ['sang',      ['#1a0408','#5a0f1c','#ffb0b8','#ff3b5c']],   // 15 rouge sombre
  ['cendre',    ['#141214','#55505f','#e8e2ea','#ff8a4a']],   // 16 cendre grise, braise orange
  ['runes',     ['#0a1a10','#2c5a3a','#c8ffd2','#7dff8a']]    // 17 runes vertes
 ];
 const NOM={};let LIBRE=24;
 function hex(c){const v=parseInt(String(c).replace('#',''),16);return[(v>>16)&255,(v>>8)&255,v&255]}
 function ecrisTeinte(i,cols){
  if(!FL.pdat)FL.pdat=new Uint8Array(4*128*4);
  for(let j=0;j<4;j++){const c=hex(cols[j]||cols[cols.length-1]||'#808080'),o=(i*4+j)*4;FL.pdat[o]=c[0];FL.pdat[o+1]=c[1];FL.pdat[o+2]=c[2];FL.pdat[o+3]=255}
  if(FL.ptex)FL.ptex.needsUpdate=true;
 }
 PALS.forEach(([n,c],i)=>{NOM[n]=i;ecrisTeinte(i,c)});
 function teinte(nom,cols){
  if(typeof nom==='number'){ecrisTeinte(Math.max(0,Math.min(127,nom|0)),cols);return nom|0}
  let i=NOM[nom];if(i===undefined){if(LIBRE>127){console.warn('OmbreMoteur : plus de place pour la teinte '+nom);return 0}i=NOM[nom]=LIBRE++}
  ecrisTeinte(i,cols);return i;
 }
 const palN=p=>{if(typeof p==='number')return Math.max(0,Math.min(127,Math.round(p)));if(typeof p==='string'&&NOM[p]!==undefined)return NOM[p];return PAL};

 /* ------------------------------------------------------------------ nuanceur */
 const VS=`precision highp float;
 uniform mat4 modelViewMatrix,projectionMatrix;attribute vec3 position;attribute vec2 uv;
 attribute vec3 aPos;attribute vec3 aDir;attribute vec2 aSize;attribute vec4 aPar;attribute vec4 aX;attribute vec4 aY;
 varying vec2 vU;varying vec4 vP;varying vec4 vX;varying vec4 vY;varying vec2 vS;varying vec2 vUp;
 void main(){
  vU=uv;vP=aPar;vX=aX;vY=aY;vS=aSize;vUp=vec2(0.,1.);float k=aPar.w;
  float sd=aPar.x;float pl=floor(sd/16.+.001);sd-=pl*16.;float gr=step(8.,sd);
  bool sol=abs(k-1.)<.5||abs(k-18.)<.5||abs(k-19.)<.5||abs(k-22.)<.5||abs(k-26.)<.5;
  if(sol){
   vec2 f=vec2(0.,-1.);float l=length(aDir.xz);if(l>1e-3)f=aDir.xz/l;
   vec2 r=vec2(-f.y,f.x);
   vec2 o=r*position.x*aSize.x+f*position.y*aSize.y;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(aPos+vec3(o.x,0.,o.y),1.);return;
  }
  vec4 c=modelViewMatrix*vec4(aPos,1.);
  if(c.z>-1.2){gl_Position=vec4(2.,2.,2.,1.);return;}
  float pose=(abs(k-6.)<.5||(abs(k-7.)<.5&&gr<.5)||abs(k-8.)<.5||abs(k-9.)<.5||abs(k-14.)<.5||abs(k-20.)<.5)?1.:0.;
  float lim=pose>.5?min(1.,-c.z*.7/max(aSize.x,aSize.y)):min(1.,-c.z*.45/max(aSize.x,aSize.y));
  vec3 d=(modelViewMatrix*vec4(aDir,0.)).xyz;
  vec2 up=vec2(0.,1.);float L=length(d.xy),D=length(d);
  if(L>1e-4)up=d.xy/L;
  vUp=up;
  vec2 rt=vec2(up.y,-up.x);
  float anc=pose>.5?.5:0.;
  float st=((abs(k-9.)<.5&&gr>.5)||(abs(k-3.)<.5&&gr>.5)||(abs(k-21.)<.5&&gr>.5)||abs(k-25.)<.5)?1.:0.;
  float hh=aSize.y*mix(1.,max(.5,L/max(D,1e-4)),st);
  vS=vec2(aSize.x,hh)*lim;
  c.xy+=(rt*position.x*aSize.x+up*(position.y+anc)*hh)*lim;
  gl_Position=projectionMatrix*c;
 }`;
 const FS=`precision highp float;
 uniform float uT;uniform sampler2D uN;uniform sampler2D uP;
 varying vec2 vU;varying vec4 vP;varying vec4 vX;varying vec4 vY;varying vec2 vS;varying vec2 vUp;
 vec3 G_glw;float G_ins;
 float fbm(vec2 p){return texture2D(uN,p*.0625).r*.62+texture2D(uN,p*.129+vec2(.31,.17)).r*.38;}
 float fbF(vec2 p){return texture2D(uN,p*.22).r*.55+texture2D(uN,p*.47+vec2(.37,.11)).r*.3+texture2D(uN,p*1.03+vec2(.13,.71)).r*.15;}
 float h1(float n){return fract(sin(n*91.7+.3)*43758.5);}
 vec3 pc(float pl,float i){return texture2D(uP,vec2((i+.5)*.25,(pl+.5)/128.)).rgb;}
 float cap(vec2 p,vec2 a,vec2 b,float r){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
 float ell(vec2 p,vec2 r){return (length(p/r)-1.)*min(r.x,r.y);}
 float rbox(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
 float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
 vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
 float poly(vec2 p,float N,float sd,float ir,out float fac){
  float an=atan(p.y,p.x);float sec=6.2832/N;float i=floor((an+3.1416)/sec);
  float a0=-3.1416+i*sec,a1=a0+sec;
  float r0=1.-ir+ir*h1(i+sd*13.),r1=1.-ir+ir*h1(mod(i+1.,N)+sd*13.);
  vec2 P0=vec2(cos(a0),sin(a0))*r0,P1=vec2(cos(a1),sin(a1))*r1;
  vec2 e=P1-P0;vec2 nn=normalize(vec2(e.y,-e.x));
  fac=i;return dot(p-P0,nn);
 }
 // habillage commun : contour sombre à l'intérieur du bord, liseré clair (ou accent) à l'extérieur, lueur douce autour
 vec4 hab(float d,vec3 body,vec3 c0,vec3 c2,vec3 c3,float li,float lc,float gl,float aa){
  float ins=1.-smoothstep(-aa,aa,d);G_ins=ins;
  vec3 b=mix(body,c0,smoothstep(-.07-aa,-.01,d)*.8);
  float rw=.03+.045*li;
  float rim=(1.-smoothstep(rw*.35,rw,d))*smoothstep(-aa,aa,d)*min(1.,li);
  vec3 rc=mix(c2,c3,lc);
  G_glw=c3*exp(-max(d,0.)*9.)*gl*.42*(1.-ins);
  return vec4(mix(rc,b,ins),max(ins,rim*.95));
 }
 void main(){
  float sd=vP.x,ph=vP.y,A=vP.z,k=vP.w;
  float pl=floor(sd/16.+.001);sd-=pl*16.;
  float gr=step(8.,sd);sd-=gr*8.;
  float t=uT+sd*17.;
  vec3 c0=pc(pl,0.),c1=pc(pl,1.),c2=pc(pl,2.),c3=pc(pl,3.);
  vec3 col=c1;float a=0.;vec3 glw=vec3(0.);G_glw=vec3(0.);G_ins=0.;
  float W=vS.x,Hh=vS.y,rv=vX.x,cb=vX.y,cz=vX.z,cw=vX.w;
  float li=vY.x,gl=vY.y,lc=vY.z;
  float m=max(max(W,Hh),1e-4);
  vec2 Q=(vU-.5)*2.*vec2(W,Hh)/m;                     // vignette centrée (grand côté de -1 à 1)
  vec2 P=vec2((vU.x-.5)*2.*W/m,vU.y*2.*Hh/m);         // forme posée : y de 0 (sol) à Y
  float Y=2.*Hh/m,X=W/m;
  vec2 Ls=normalize(vec2(-.55,.85));vec2 rtU=vec2(vUp.y,-vUp.x);vec2 Lq=vec2(dot(Ls,rtU),dot(Ls,vUp));
  vec4 h=vec4(0.);
  if(k<.5){
   // VOLUTE : masse bosselée qui s'enroule (spirale claire / sombre), éclairée d'en haut à gauche
   vec2 p=Q;float r=length(p),an=atan(p.y,p.x);
   float n=fbF(vec2(an*1.2+sd*5.,r*1.4-t*.12));
   float R0=.6+.07*sin(an*3.+sd*9.+t*.7)+.05*sin(an*5.-sd*4.-t*.5)+(n-.5)*.22;
   float d=r-R0;
   float sg=h1(sd*3.)<.5?1.:-1.;
   vec2 cc=p-vec2(.06,.08);float rc=length(cc),ac=sg*atan(cc.y,cc.x)+t*1.1+ph*2.5;
   float kk=(rc-.04)/.085-ac;
   float w=abs(mod(kk+3.1416,6.2832)-3.1416)*.085;
   float inn=1.-smoothstep(R0*.5,R0*.92,rc);
   float groove=(1.-smoothstep(.012,.035,w))*inn,ridge=(1.-smoothstep(0.,.04,abs(w-.045)))*inn;
   float lit=clamp(.5+dot(p,Lq)*.6+(n-.5)*.4,0.,1.);
   vec3 cs=mix(c1*.78,mix(c1,c2,.7),lit);
   cs=mix(cs,c0,groove*.75);cs=mix(cs,c2,ridge*(.2+.4*lit));
   h=hab(d,cs,c0,c2,c3,li,lc,gl,.05);col=h.rgb;a=h.a*A*.94;
  }else if(k<1.5){
   // BRUME au sol : nappe bosselée qui s'étend (rv), volutes plus claires, bord clair
   vec2 p=(vU-.5)*2.;float r=length(p);
   float n=fbm(p*2.2+sd*3.+vec2(t*.06,-t*.05)),n2=fbF(p*3.5-vec2(t*.12,t*.05)+sd*7.);
   float R=(.3+.62*clamp(rv,0.,1.))*(.82+.36*n);
   float rr=r+(n2-.5)*.25;
   float cov=1.-smoothstep(R-.3,R,rr);
   float edge=(1.-smoothstep(0.,.13,abs(rr-R+.13)))*cov;
   vec3 cs=mix(c1,mix(c1,c2,.55),smoothstep(.45,.8,n2));
   cs=mix(cs,c2,edge*.55*min(1.,li));
   col=cs;a=cov*(.5+.35*n2)*A*.85;glw=c3*edge*gl*.18*A;
  }else if(k<2.5){
   // FLOCON de suie : éclat irrégulier à facettes ; gr : cendre à bords de braise
   vec2 p=Q*1.12;float fi;float d=poly(p,6.,sd,.5,fi);
   float am=-3.1416+(fi+.5)*1.0472;float lit=dot(vec2(cos(am),sin(am)),Lq);
   vec3 cs=mix(c1*.7,mix(c1,c2,.45),.5+.5*lit);
   h=hab(d,cs,c0,c2,c3,li,lc,gl,.03);col=h.rgb;a=h.a*A;
   if(gr>.5){float e=smoothstep(-.3,-.02,d)*G_ins;float sp=smoothstep(.62,.8,fbF(p*3.+sd*9.+t*.5))*G_ins;col=mix(col,c3,max(e*.85,sp*.7));glw+=c3*(e+sp)*.25*A;}
  }else if(k<3.5){
   if(gr<.5){
    // BULLE : intérieur translucide, bord épais, reflet blanc
    vec2 p=Q;float r=length(p);float d=r-.82;
    float rim=smoothstep(.45,.8,r);float sw=fbF(p*2.5+sd*5.+vec2(t*.3));
    vec3 cs=mix(c1,c2,rim*.75+sw*.15);
    float hl=exp(-pow(length(p-vec2(-.32,.36))*4.,2.));
    cs=mix(cs,vec3(1.),hl*.85);
    h=hab(d,cs,c0,c2,c3,li*.7,lc,gl,.03);
    col=h.rgb;a=(G_ins*min(1.,.4+.5*rim+hl*.6)+(1.-G_ins)*h.a)*A;
   }else{
    // GOUTTE : tête ronde devant (sens de la vitesse), traîne effilée, reflet
    vec2 p=(vU-.5)*2.;
    float dh=length(p-vec2(0.,.45))-.45;
    float tw=.45*pow(clamp((p.y+1.)/1.45,0.,1.),1.4);
    float d=min(dh,max(max(abs(p.x)-tw,-p.y-1.),p.y-.45));
    vec3 cs=mix(c1,c2,exp(-pow(length(p-vec2(-.05,.35))*2.2,2.))*.8);
    cs=mix(cs,vec3(1.),exp(-pow(length(p-vec2(-.17,.58))*9.,2.))*.9);
    h=hab(d,cs,c0,c2,c3,li*.7,lc,gl,.04);col=h.rgb;a=h.a*A;
   }
  }else if(k<4.5){
   // OS : fût effilé au milieu, deux têtes doubles à chaque bout, fissure, éclairé d'un côté
   vec2 p=Q;
   float sh=cap(p,vec2(0.,-.66),vec2(0.,.66),.085+.04*pow(abs(p.y)/.7,3.));
   float kn=min(min(length(p-vec2(.1,.78))-.14,length(p-vec2(-.1,.78))-.14),min(length(p-vec2(.1,-.78))-.14,length(p-vec2(-.1,-.78))-.14));
   float d=smin(sh,kn,.07);
   float lit=clamp(.55+p.x/.3*Lq.x*.55+p.y*Lq.y*.12+(fbF(p*vec2(6.,2.)+sd*4.)-.5)*.35,0.,1.);
   vec3 cs=mix(c1*.72,c2,lit*.85);
   float cr=(1.-smoothstep(.008,.025,abs(fbF(vec2(p.x*2.+sd*5.,p.y*1.4))-.5)))*step(abs(p.y),.6);cs=mix(cs,c0,cr*.45);
   cs=mix(cs,c0,(1.-smoothstep(0.,.05,abs(p.x)))*step(.72,abs(p.y))*.35);   // creux entre les deux têtes
   h=hab(d,cs,c0,c2,c3,li,lc,gl,.025);col=h.rgb;a=h.a*A;
  }else if(k<5.5){
   // CRÂNE : boîte crânienne, mâchoire, orbites, nez, dents ; gr : yeux qui brillent
   vec2 p=Q;
   float cr=ell(p-vec2(0.,.2),vec2(.7,.64));
   float mx=rbox(p-vec2(0.,-.36),vec2(.44,.24),.14);
   float jw=rbox(p-vec2(0.,-.66),vec2(.31,.13),.06);
   float d=smin(smin(cr,mx,.12),jw,.06);
   float lit=clamp(.55+dot(p,Lq)*.45,0.,1.);
   vec3 cs=mix(c1*.72,c2,lit);
   cs=mix(cs,c1*.6,smoothstep(-.2,-.75,p.y)*.35);
   float cra=(1.-smoothstep(.006,.022,abs(fbF(vec2(p.x*1.6+sd*5.,p.y*1.2))-.5)))*step(.25,p.y);cs=mix(cs,c0,cra*.5);
   float ey=min(ell(rot(p-vec2(.29,-.02),-.15),vec2(.19,.22)),ell(rot(p-vec2(-.29,-.02),.15),vec2(.19,.22)));
   float no=min(ell(p-vec2(.045,-.29),vec2(.05,.09)),ell(p-vec2(-.045,-.29),vec2(.05,.09)));
   float tz=step(-.8,p.y)*step(p.y,-.52)*step(abs(p.x),.29);
   float tl=max((1.-smoothstep(.06,.12,abs(fract((p.x+.3)/.088)-.5)))*tz,(1.-smoothstep(.008,.02,abs(p.y+.655)))*tz);
   cs=mix(cs,c0,tl*.8);
   cs=mix(cs,c1*.55,(1.-smoothstep(0.,.1,ey))*.5);
   if(ey<0.){vec2 e=vec2(abs(p.x)-.29,p.y+.02);float pu=exp(-pow(length(e)*7.,2.))*(.7+.3*sin(t*6.));cs=mix(c0,c3,pu*max(gr,gl));glw+=c3*pu*.5*max(gr,gl)*A;}
   if(no<0.)cs=c0;
   h=hab(d,cs,c0,c2,c3,li,lc,gl,.025);col=h.rgb;a=h.a*A;
  }else if(k<6.5){
   // CÔTE qui sort du sol (posée) : arc d'os effilé courbé par cb, rainure, pousse avec rv
   vec2 p=P;float Rv=max(rv*Y,.001);float yy=clamp(p.y/max(Y,1e-3),0.,1.);
   float xc=cb*X*.8*yy*yy,dxc=cb*X*1.6*yy/max(Y,1e-3);
   float th=X*.2*pow(1.-yy,.55)+.02;
   float dx=p.x-xc;
   float d=(abs(dx)-th)/sqrt(1.+dxc*dxc);d=max(d,p.y-Rv);
   d=min(d,ell(p-vec2(0.,.02),vec2(th*1.5+.02,.1)));
   float lit=clamp(.5-dx/max(th,.01)*.45*sign(Lq.x+.001)+(fbF(vec2(dx*4.,p.y*3.+sd*5.))-.5)*.3,0.,1.);
   vec3 cs=mix(c1*.72,c2,lit*.85);
   cs=mix(cs,c0,(1.-smoothstep(.0,.25,abs(dx/max(th,.01)+.15)))*.35);
   h=hab(d,cs,c0,c2,c3,li,lc,gl,.02);col=h.rgb;a=h.a*A;
  }else if(k<7.5){
   if(gr<.5){
    // GRIFFE qui sort du sol (posée) : base large, pointe recourbée (cb), arête claire, pointe qui luit
    vec2 p=P;float Rv=max(rv*Y,.001);float yy=clamp(p.y/max(Y,1e-3),0.,1.);
    float xc=cb*X*.85*pow(yy,2.4),dxc=cb*X*.85*2.4*pow(yy,1.4)/max(Y,1e-3);
    float th=X*.46*pow(1.-yy,.9)+.008;
    float dx=p.x-xc;
    float d=(abs(dx)-th)/sqrt(1.+dxc*dxc);d=max(d,p.y-Rv);
    float s=dx/max(th,.01);
    vec3 cs=mix(c1*.8,mix(c1,c2,.55),clamp(.5-s*.5*sign(Lq.x+.001),0.,1.));
    cs=mix(cs,c2,(1.-smoothstep(0.,.18,abs(s-.25*sign(cb+.001))))*.5);
    cs=mix(cs,c3,smoothstep(.72,.98,yy)*.8);glw+=c3*smoothstep(.8,1.,yy)*gl*.4*A*step(d,0.);
    h=hab(d,cs,c0,c2,c3,li,lc,gl,.02);col=h.rgb;a=h.a*A;
   }else{
    // GRIFFURE : trois entailles courbes, cœur brûlant, tracées de gauche à droite avec rv
    vec2 p=Q;float best=1e3,core=0.;
    for(int i=0;i<3;i++){float fi=float(i)-1.;
     float x=p.x-fi*.12;float s=(x+.92)/1.84;
     float yc=fi*.4+.26*(1.-pow(clamp(x/.92,-1.,1.),2.))-.12;
     float th=.11*pow(max(0.,sin(3.1416*clamp(s,0.,1.))),.7);
     float dd=abs(p.y-yc)-th;dd=max(dd,abs(x)-.92);dd=max(dd,(s-rv)*1.5);
     if(dd<best){best=dd;core=1.-clamp(abs(p.y-yc)/max(th,.001),0.,1.);}
    }
    vec3 cs=mix(c2,c3,core*.8);cs=mix(cs,vec3(1.),core*core*.45);
    h=hab(best,cs,c0,c2,c3,li,lc,gl,.02);col=h.rgb;a=h.a*A;glw+=c3*core*.3*A*G_ins;
   }
  }else if(k<8.5){
   // MAIN d'ombre (posée) : avant-bras qui sort de la brume, paume, quatre doigts à deux phalanges, pouce, griffes
   vec2 p=P;if(cz>.5)p.x=-p.x;
   float cl=clamp(cb,0.,1.);float Rv=max(rv*Y,.001);
   float d=cap(p,vec2(0.,-.2),vec2(0.,.72),.19+.06*(1.-smoothstep(0.,.5,p.y)));
   d=smin(d,ell(p-vec2(0.,.95),vec2(.36,.31)),.1);
   float nl=1e3;
   for(int i=0;i<4;i++){float fi=float(i);float bx=-.27+fi*.18;float sg=bx<0.?-1.:1.;float mid=1.-abs(fi-1.5)/1.5;
    float a0=(fi-1.5)*.22;vec2 b=vec2(bx,1.12+.04*mid);
    float L1=(.4+.1*mid)*(1.-.3*cl);vec2 k1=b+vec2(sin(a0),cos(a0))*L1;
    float a1=a0-sg*cl*2.1-cl*.4*(1.-mid);vec2 d2=vec2(sin(a1),cos(a1));vec2 tp=k1+d2*(.33+.04*mid)*(1.-.25*cl);
    d=smin(d,min(cap(p,b,k1,.07),cap(p,k1,tp,.057)),.05);
    nl=min(nl,cap(p,tp-d2*.02,tp+d2*.15,.026));
   }
   {float a0=-1.05;vec2 b=vec2(-.3,.8);vec2 k1=b+vec2(sin(a0),cos(a0))*.3;float a1=a0+cl*1.7;vec2 d2=vec2(sin(a1),cos(a1));vec2 tp=k1+d2*.26;
    d=smin(d,min(cap(p,b,k1,.08),cap(p,k1,tp,.062)),.05);nl=min(nl,cap(p,tp-d2*.02,tp+d2*.13,.027));}
   float dd=min(d,nl);dd=max(dd,p.y-Rv);
   float sw=fbF(p*2.5+vec2(sd*4.,-t*.4));
   vec3 cs=mix(c1*.75,mix(c1,c2,.35),sw*.7+clamp(dot(p-vec2(0.,1.),Lq)*.5,0.,.4));
   if(nl<d){cs=mix(c2,c3,.6);glw+=c3*.3*gl*A*step(nl,0.);}
   h=hab(dd,cs,c0,c2,c3,li,lc,gl,.02);col=h.rgb;a=h.a*A*smoothstep(-.05,.3,p.y);
  }else if(k<9.5){
   if(gr<.5){
    // TENTACULE (posé) : tube effilé qui ondule, ventouses claires d'un côté
    vec2 p=P;float Rv=max(rv*Y,.001);float yy=clamp(p.y/max(Y,1e-3),0.,1.);
    float wv=sin(p.y*2.6/max(X,.2)*.5-t*3.2+sd*6.)*X*.3*yy+cb*X*.6*yy*yy;
    float th=X*.3*pow(1.-yy,.75)+.015;
    float dx=p.x-wv;float d=abs(dx)-th;d=max(d,p.y-Rv);
    float s=dx/max(th,.01);
    vec3 cs=mix(c1*.75,mix(c1,c2,.45),clamp(.5-s*.45,0.,1.));
    vec2 q=vec2((dx-th*.42)/max(th*.42,.01),fract(p.y/max(th*1.1,.05)+sd)-.5);
    float su=length(q*vec2(1.,1.6))-.42;
    if(su<0.&&dx>0.)cs=mix(c2,c3,.3)*(.75+.25*smoothstep(-.42,0.,su));
    h=hab(d,cs,c0,c2,c3,li,lc,gl,.02);col=h.rgb;a=h.a*A;
   }else{
    // CHAÎNE (posée, étirée de a vers b) : maillons alternés de face (anneau) et de profil (barre)
    vec2 q=vec2((vU.x-.5)*W,vU.y*Hh);float L=W*1.05;float Rv=max(rv*Hh,.001);
    float i0=floor(q.y/L);float best=1e3,face=0.,qx=0.;
    for(int j=-1;j<=1;j++){float fi=i0+float(j);vec2 r=q-vec2(0.,(fi+.5)*L);float dd;
     if(mod(fi,2.)<.5)dd=abs(ell(r,vec2(W*.33,L*.62)))-W*.075;else dd=cap(r,vec2(0.,-L*.55),vec2(0.,L*.55),W*.085);
     if(dd<best){best=dd;face=mod(fi,2.)<.5?1.:0.;qx=r.x/max(W*.4,1e-3);}}
    best=max(best,q.y-Rv);float d=best/max(W*.5,1e-3);
    vec3 cs=mix(c1*.8,c2,clamp(.5-qx*.6,0.,1.)*(.6+.4*face));
    h=hab(d,cs,c0,c2,c3,li,lc,gl,.04);col=h.rgb;a=h.a*A;
   }
  }else if(k<10.5){
   // SPECTRE : tête ronde, drapé qui s'évase en lambeaux, deux bras, deux yeux, bouche ; plus transparent vers le bas
   vec2 p=Q;
   float hd=length(p-vec2(0.,.42))-.36;
   float yb=clamp(p.y,-1.,.42);
   float hw=.33+(.42-yb)*.3+.035*sin(p.y*7.+t*3.+sd*5.);
   float bo=abs(p.x+.04*sin(p.y*3.+t*2.))-hw;
   float hem=-.78+.14*abs(sin(p.x*7.5+t*3.5+sd*6.));bo=max(max(bo,hem-p.y),p.y-.42);
   float sw=.05*sin(t*4.+sd*3.);
   float ar=min(cap(p,vec2(.25,.12),vec2(.62,-.06+sw),.08),cap(p,vec2(-.25,.12),vec2(-.62,-.06-sw),.08));
   float d=smin(min(hd,bo),ar,.06);
   float yy=(p.y+.8)/1.6;
   vec3 cs=mix(c1,c2,smoothstep(.1,.85,yy));cs=mix(cs,c2,fbF(p*3.+vec2(0.,-t*.6))*.25);
   float ey=min(ell(p-vec2(.14,.45),vec2(.075,.11)),ell(p-vec2(-.14,.45),vec2(.075,.11)));
   float mo=ell(p-vec2(0.,.24),vec2(.065,.09+.025*sin(t*5.)));
   if(ey<0.){float pu=exp(-pow(length(vec2(abs(p.x)-.14,p.y-.43))*14.,2.));cs=mix(c0,c3,pu);glw+=c3*pu*.45*A;}
   if(mo<0.)cs=c0;
   h=hab(d,cs,c0,c2,c3,li,lc,gl,.03);col=h.rgb;a=h.a*A*mix(.5,.95,smoothstep(0.,.6,yy));
  }else if(k<11.5){
   if(gr<.5){
    // CROISSANT / LAME de nuit : bord tranchant clair côté extérieur, creux sombre
    vec2 p=Q;float d1=length(p)-.9,d2=length(p-vec2(.36,0.))-.76;float d=max(d1,-d2);
    vec3 cs=mix(c1*.85,mix(c1,c2,.4),smoothstep(-.4,.4,dot(p,Lq)));
    h=hab(d,cs,c0,c2,c3,li,lc,gl,.02);
    float ed=(1.-smoothstep(0.,.1,-d1))*G_ins;
    col=mix(h.rgb,mix(c2,vec3(1.),.35),ed*.9);a=h.a*A;glw+=c3*ed*.2*A;
   }else{
    // DAGUE : lame à gouttière, garde recourbée, poignée à bagues, pommeau
    vec2 p=Q;float s=clamp((p.y+.3)/1.28,0.,1.);
    float bw=.13*(1.-pow(s,1.7))+.004;
    float bl=max(abs(p.x)-bw,max(-.3-p.y,p.y-.98));
    float gu=rbox(p-vec2(0.,-.34),vec2(.3,.045),.03);gu=min(gu,min(length(p-vec2(.3,-.29))-.05,length(p-vec2(-.3,-.29))-.05));
    float gp=rbox(p-vec2(0.,-.58),vec2(.05,.22),.03);
    float po=length(p-vec2(0.,-.85))-.075;
    float d=min(min(bl,gu),min(gp,po));
    vec3 cs=c1;
    if(bl<=min(min(gu,gp),po)){cs=mix(c1,c2,clamp(.5+p.x/max(bw,.01)*.5*sign(Lq.x+.001),0.,1.)*.7);cs=mix(cs,c0,(1.-smoothstep(0.,.02,abs(p.x)))*step(p.y,.6)*.6);
     cs=mix(cs,mix(c2,vec3(1.),.4),(1.-smoothstep(0.,.03,bw-abs(p.x)))*.8);}
    else if(gp<min(gu,po))cs=mix(c0*1.4,c1,step(.5,fract(p.y*14.)));
    else cs=mix(c1,c2,.35);
    h=hab(d,cs,c0,c2,c3,li,lc,gl,.02);col=h.rgb;a=h.a*A;
   }
  }else if(k<12.5){
   vec2 p=Q;float r=length(p);
   if(gr<.5){
    // LUNE : disque pâle à cratères, ombre de phase (rv), halo
    float d=r-.58;
    float cr=fbF(p*2.2+sd*4.);
    vec3 cs=mix(c2,c1,smoothstep(.45,.75,cr)*.55);cs=mix(cs,c1*.8,(1.-smoothstep(.02,.06,abs(fbF(p*3.+sd)-.5)))*.25);
    float sh=length(p-vec2((clamp(rv,0.,1.))*1.25+.02,.05))-.6;
    float lum=smoothstep(-.03,.03,sh);
    cs=mix(c0*1.2,cs,lum);
    h=hab(d,cs,c0,c2,c3,li*.5,lc,gl,.02);
    float halo=exp(-max(r-.58,0.)*5.)*(1.-G_ins)*.35;
    col=h.rgb;a=max(h.a,halo)*A;glw+=c3*halo*.6*A;
   }else{
    // ÉCLIPSE : disque noir, couronne brûlante à rayons, perle de lumière
    float d=r-.5;float an=atan(p.y,p.x);
    float ray=fbF(vec2(an*3.+sd*7.,r*2.-t*.4));
    float co=exp(-max(r-.5,0.)*(7.-3.*ray))*step(.5,r);
    float ri=1.-smoothstep(0.,.05,abs(r-.52));
    float pe=exp(-pow(length(p-vec2(cos(2.3),sin(2.3))*.53)*9.,2.));
    vec3 cs=mix(c0,c1*.6,smoothstep(.2,.5,r)*.4);
    col=r<.5?cs:mix(c3,mix(c2,vec3(1.),.5),ri);
    a=(r<.5?1.:clamp(co*.9+ri,0.,1.))*A;
    glw=(c3*co*.35+vec3(1.)*pe*.9)*A;
   }
  }else if(k<13.5){
   // ÉTOILE sombre : quatre grandes branches, quatre petites, cœur noir, bords clairs, scintille
   vec2 p=Q;float r=length(p),an=atan(p.y,p.x);
   float tw=.85+.15*sin(t*7.+sd*9.);
   float R=(.16+.78*pow(abs(cos(an*2.)),14.)+.32*pow(abs(cos(an*2.+.7854)),20.))*tw;
   float d=(r-R)*.6;
   vec3 cs=mix(c0,c1,smoothstep(.0,.35,r));cs=mix(cs,c2,smoothstep(.3,.9,r/max(R,.01))*.6);
   h=hab(d,cs,c0,c2,c3,li,lc,gl,.02);col=h.rgb;a=h.a*A;glw+=c3*exp(-r*r*6.)*.25*gl*A;
  }else if(k<14.5){
   // FAILLE du vide (posée) : déchirure verticale dentelée, intérieur noir étoilé qui tourbillonne, lèvres brûlantes
   vec2 p=P;float yy=clamp(p.y/max(Y,1e-3),0.,1.);
   float xc=(fbF(vec2(p.y*1.6,sd*7.))-.5)*.4*X+(fract(p.y*2.6+sd)-.5)*.06*X;
   float hw=clamp(rv,0.,1.)*X*.42*pow(max(sin(3.1416*yy),0.),.65)*(.7+.6*fbF(vec2(p.y*4.,sd*3.)));
   float dx=abs(p.x-xc);float d=dx-hw;
   float sw=fbm(vec2(p.x*3.,p.y*2.)+vec2(t*.4,-t*.7)+sd*5.);
   vec2 cg=p*7.+sd*9.;vec2 ci=floor(cg);float st=(1.-smoothstep(.04,.12,length(fract(cg)-.5)))*step(.8,h1(ci.x*7.+ci.y*13.+sd));
   vec3 cs=mix(c0,c1,sw*.7);cs=mix(cs,c3,st*.9);
   float lip=(1.-smoothstep(0.,.07,-d))*step(d,0.);
   cs=mix(cs,mix(c3,vec3(1.),.4),lip*.9);
   h=hab(d,cs,c0,c2,c3,li,lc,gl,.02);col=h.rgb;a=h.a*A;glw+=c3*(lip*.5+st*.3)*A;
  }else if(k<15.5){
   // ÉCLAT DE MIROIR : polygone à facettes, reflets en bandes, éclat blanc qui passe, biseau clair
   vec2 p=Q*1.08;float fi;float d=poly(p*vec2(1.2,1.),5.,sd,.45,fi);
   float b=dot(p,vec2(.7,.7));
   vec3 cs=mix(c1,c2,.35+.35*sin(b*5.+sd*6.));
   float gli=1.-smoothstep(0.,.08,abs(b-(fract(t*.35+sd)*3.-1.5)));
   cs=mix(cs,vec3(1.),gli*.85);
   cs=mix(cs,c3,(1.-smoothstep(0.,.1,-d))*.6);
   h=hab(d,cs,c0,c2,c3,li,lc,gl,.02);col=h.rgb;a=h.a*A;glw+=c3*gli*.15*A;
  }else if(k<16.5){
   // PLUME noire : tuyau, rachis clair, vexille asymétrique à barbes et encoches, reflet irisé
   vec2 p=Q;float x=p.x-.06*p.y*p.y;
   float s=(p.y+.62)/1.58;
   float wl=.36*pow(max(sin(3.1416*clamp(s,0.,1.)),0.),.6)*(1.-.2*s),wr=wl*.78;
   float wv=(x<0.?wl:wr);
   float nt=step(fract(s*4.6+sd)*1.,.07)*step(.35*wv,abs(x));
   float dv=max(abs(x)-wv,max(-s,s-1.));if(nt>.5)dv=max(dv,.02);
   float dr=max(abs(x)-.022,max(-.98-p.y,p.y-.9));
   float d=min(dv,dr);
   float bar=smoothstep(.4,.6,fract((abs(x)*1.4+p.y)*14.));
   vec3 cs=mix(c1*.7,c1,bar);cs=mix(cs,c2,(1.-smoothstep(0.,.12,abs(x)))*.35+smoothstep(-.4,.4,dot(p,Lq))*.15);
   if(dr<dv)cs=mix(c2,c1,.3);
   h=hab(d,cs,c0,c2,c3,li,lc,gl,.02);col=h.rgb;a=h.a*A;
  }else if(k<17.5){
   // ŒIL qui s'ouvre (rv) : paupières sombres, blanc pâle, iris qui luit, pupille fendue, reflet
   vec2 p=Q;float o=clamp(rv,0.,1.);float xx=clamp(p.x/.95,-1.,1.);float ce=1.-xx*xx;
   float yu=o*.5*ce,yl=-o*.38*ce;
   float de=max(max(p.y-yu,yl-p.y),abs(p.x)-.95);
   float lid=ell(p,vec2(1.,.22+o*.42));
   vec3 cs=c1;
   float g=cw;   // regard (décalage de l'iris)
   if(de<0.){vec2 q=p-vec2(g*.25,0.);float ri=length(q);
    cs=mix(c2,c2*.75,smoothstep(.6,.95,abs(p.x)));
    if(ri<.36){float st=.8+.2*sin(atan(q.y,q.x)*14.+sd*5.);cs=mix(c3*.65,c3,(1.-ri/.36)*st);if(ell(q,vec2(.07,.3))<0.)cs=c0;glw+=c3*.25*A*gl;}
    cs=mix(cs,vec3(1.),exp(-pow(length(q-vec2(-.12,.12))*12.,2.)));
    cs=mix(cs,c0,(1.-smoothstep(0.,.05,-de))*.85);}
   h=hab(lid,cs,c0,c2,c3,li,lc,gl,.03);col=h.rgb;a=h.a*A;
  }else if(k<18.5){
   // CERCLE RUNIQUE au sol : deux anneaux, runes, étoile à cinq branches, se trace avec rv ; fond sombre sous les traits
   vec2 p=(vU-.5)*2.;float r=length(p),an=atan(p.y,p.x);
   float rev=step(fract((an+3.1416)/6.2832+sd*.3),clamp(rv,0.,1.));
   float ln=1.-smoothstep(.018,.04,abs(r-.9));ln=max(ln,1.-smoothstep(.012,.03,abs(r-.72)));
   float sec=6.2832/14.;float ci=floor((an+3.1416)/sec);float u=(fract((an+3.1416)/sec)-.5)*sec*r,v=r-.81;
   float hs=h1(ci+sd*11.);
   float gly=(1.-smoothstep(.008,.018,abs(u)))*step(abs(v),.05);
   gly=max(gly,(1.-smoothstep(.008,.018,abs(u-v*(hs<.5?.7:-.7))))*step(abs(v),.05)*step(.25,hs));
   gly=max(gly,(1.-smoothstep(.006,.016,abs(v-(hs-.5)*.06)))*step(abs(u),.03)*step(hs,.75));
   float pe=1e3;
   for(int i=0;i<5;i++){float a0=1.5708+float(i)*1.2566,a1=a0+2.5133;pe=min(pe,cap(p,vec2(cos(a0),sin(a0))*.7,vec2(cos(a1),sin(a1))*.7,0.));}
   float pg=(1.-smoothstep(.01,.026,pe))*step(r,.72);
   float m2=max(max(ln,gly),pg)*rev;
   float halo=(1.-smoothstep(0.,.07,min(min(abs(r-.9),abs(r-.72)),pe)))*rev;
   float fill=(1.-smoothstep(.85,.95,r))*.22;
   vec3 cs=mix(c1,mix(c2,c3,.5),m2);
   col=mix(c0,cs,max(m2,fill*.5));a=clamp(max(m2,max(halo*.5,fill)),0.,1.)*A;glw=c3*m2*.35*A*max(gl,.4);
  }else if(k<19.5){
   // ONDE au sol : anneau bosselé (ombre intérieure) ; gr : anneau doux et clair (soin)
   vec2 p=(vU-.5)*2.;float r=length(p),an=atan(p.y,p.x);
   float n=fbF(vec2(an*2.5+sd*5.,r*3.-t*1.2));
   float b=abs(r-.8+(n-.5)*.12);
   float ring=1.-smoothstep(0.,.1+.07*n,b);
   if(gr<.5){float sh=1.-smoothstep(0.,.12,abs(r-.64));col=mix(c0,mix(c1,c2,n),ring);a=max(ring*(.75+.25*n),sh*.55)*A*(1.-smoothstep(.97,1.,r));glw=c3*ring*gl*.2*A;}
   else{float sp=smoothstep(.72,.8,fbF(vec2(an*6.+sd,r*5.)));col=mix(c2,c3,sp);a=ring*(.55+.3*n+sp*.3)*A*(1.-smoothstep(.97,1.,r));glw=c3*sp*ring*.2*A;}
  }else if(k<20.5){
   // VOILE protecteur (posé) : demi-bulle translucide qui grandit (rv), liseré clair, plis du voile, reflet
   vec2 p=vec2((vU.x-.5)*2.,vU.y);
   float R=max(rv,.02);vec2 q=p/R;float r=length(q);
   float rim=1.-smoothstep(0.,.09,abs(r-.93));
   float fr=pow(clamp(r,0.,1.),3.);
   float fo=.5+.5*sin(atan(q.x,q.y)*9.+fbF(q*2.+t*.2)*3.);
   float sp=exp(-pow(length(q-vec2(-.42,.62))*3.2,2.));
   col=mix(c1,c2,fr*.7+fo*.15);col=mix(col,c2,rim*.8+sp*.6);col=mix(col,c0,smoothstep(.97,1.,r)*.9);
   a=(.16+.28*fr+fo*.06+rim*.7+sp*.3)*(1.-smoothstep(1.,1.025,r))*step(0.,q.y)*A;
   glw=c3*rim*.15*A;
  }else if(k>21.5){
   vec2 p=(vU-.5)*2.;float r=length(p);
   if(k<22.5){
    // OMBRE DE CONTACT : tache douce et sombre, plus dense au centre
    float a0=(1.-smoothstep(.15,1.,r))*(.75+.25*(1.-r));col=c0*.25;a=a0*.62*A;
   }else if(k<23.5){
    // FUMÉE DOUCE : nuage à bruit tordu, bords fondus, cœur dense, éclairé d'en haut à gauche, s'effiloche en vieillissant
    vec2 q=Q;
    vec2 w=q+(vec2(fbF(q*1.1+sd*7.+vec2(0.,-t*.22)),fbF(q*1.1+sd*3.+vec2(t*.18,0.)))-.5)*1.05;
    float n=fbF(w*1.4+sd*5.+vec2(0.,-t*.3)),n2=fbF(w*3.1-sd*4.+vec2(t*.25,-t*.45)),n3=fbF(w*6.-sd*2.+vec2(-t*.4,t*.2));
    float rr=length(w)*(.78+.5*n);
    float den=pow(1.-smoothstep(0.,1.,rr),1.4)*(.35+1.*n)*(.65+.55*n2)*(.85+.3*n3);
    den=max(0.,den-ph*.55*(1.15-n2));
    float lit=clamp(.45+dot(w,Lq)*.6+(n2-.5)*.55,0.,1.);
    vec3 cs=mix(c0,c1,smoothstep(.0,.6,den*(.5+.7*lit)));
    cs=mix(cs,c2,pow(lit,2.4)*.5*smoothstep(.05,.45,den));
    float rimL=smoothstep(.03,.16,den)*(1.-smoothstep(.16,.42,den))*smoothstep(.4,.9,lit);
    cs=mix(cs,c2,rimL*min(1.,li)*.45);
    glw=c3*gl*smoothstep(.55,.85,n2)*smoothstep(.2,.6,den)*.55*A;
    col=cs;a=clamp(den*1.15,0.,1.)*A*.92;
   }else if(k<24.5){
    if(gr<.5){
     // HALO additif doux (lumière dans le noir)
     float h0=exp(-r*r*3.2)*(1.-smoothstep(.8,1.,r)),hc=exp(-r*r*22.);
     glw=(c3*h0*.65+mix(c3,c2,.6)*hc*.9)*A;a=0.;
    }else{
     // ÉCLAT en étoile : 4 rayons fins + cœur
     float an=atan(p.y,p.x);float ray=pow(abs(cos(an*2.)),60.)*exp(-r*2.2)+pow(abs(cos(an*2.+.785)),90.)*exp(-r*4.)*.5;
     float hc=exp(-r*r*30.);glw=(mix(c3,c2,.5)*ray*1.2+c2*hc)*A*(1.-smoothstep(.85,1.,r));a=0.;
    }
   }else if(k<25.5){
    // ÉTINCELLE : traînée additive, tête vive en haut (sens du vol), queue qui s'efface
    float wd=exp(-p.x*p.x*(gr>.5?9.:26.));float tl=smoothstep(-1.,.55,p.y)*(1.-smoothstep(.75,1.,p.y));
    float hd=exp(-pow(length(vec2(p.x,(p.y-.62)*1.6))*3.2,2.));
    glw=(c3*wd*tl*.75+mix(c3,c2,.7)*hd)*A;a=wd*tl*.12*A;col=c3*.5;
   }else{
    // TACHE au sol : flaque d'ombre qui s'étend (rv), bord irrégulier, gouttes projetées ; gr : fissures qui luisent
    float an=atan(p.y,p.x);
    float n=fbF(vec2(an*1.3+sd*7.,sd*3.)),n3=fbm(p*2.6+sd*5.);
    float R=(.22+.62*clamp(rv,0.,1.))*(.78+.4*n);
    float rr=r+(n3-.5)*.3;
    float cov=1.-smoothstep(R-.05,R,rr);
    vec2 cg=p*5.5+sd*9.;vec2 ci=floor(cg);float hs=h1(ci.x*7.1+ci.y*13.3+sd*5.);
    float dr=(1.-smoothstep(.12,.2,length(fract(cg)-.5-vec2(hs-.5)*.3)))*step(.72,hs)*step(rr,R*1.45)*step(R*.9,rr)*clamp(rv*1.5,0.,1.);
    cov=max(cov,dr);
    float edge=cov*(1.-smoothstep(0.,.14,R-rr));
    vec3 cs=mix(c0,c1,n3*.6);cs=mix(cs,c2,edge*.35*min(1.,li));
    float cr=0.;
    if(gr>.5){float f1=fbF(p*1.8+sd*4.),f2=fbF(p*3.6-sd*2.);
     cr=max(1.-smoothstep(.0,.028,abs(f1-.5)),(1.-smoothstep(.0,.02,abs(f2-.5)))*.7)*cov*smoothstep(R*1.,R*.35,r);
     cr*=.75+.25*sin(t*6.+sd*9.);cs=mix(cs,mix(c3,vec3(1.),.25),cr);glw=c3*cr*.55*A*max(gl,.5);}
    col=cs;a=cov*(.8+.15*n3)*A;
   }
  }else{
   if(gr<.5){
    // LUEUR douce (soin) : petit cœur clair, halo
    vec2 p=(vU-.5)*2.;float r=length(p);
    float core=exp(-r*r*12.),halo=exp(-r*r*4.)*(.75+.25*sin(t*5.));
    col=mix(c2,c3,core*.6);a=clamp(core*.95+halo*.25,0.,1.)*A*(1.-smoothstep(.85,1.,r));
    glw=c3*halo*.25*A*(1.-smoothstep(.85,1.,r));
   }else{
    // FEU FOLLET : tête ronde devant, traîne qui ondule, cœur brûlant
    vec2 p=(vU-.5)*2.;
    float dh=length(p-vec2(0.,.5))-.38;
    float tw=.34*pow(clamp((p.y+1.)/1.5,0.,1.),1.2);
    float xw=p.x+sin(p.y*5.+t*8.)*.08*(1.-p.y)*.5;
    float d=min(dh,max(max(abs(xw)-tw,-p.y-1.),p.y-.5));
    float core=exp(-pow(length(p-vec2(0.,.45))*3.2,2.));
    vec3 cs=mix(c2,mix(c3,vec3(1.),.4),core);
    h=hab(d,cs,c0,c2,c3,li*.6,lc,gl,.05);col=h.rgb;a=h.a*A*(.55+.45*smoothstep(-1.,.3,p.y));glw+=c3*core*.4*A;
   }
  }
  glw+=G_glw*A;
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
  FL.attr={aPos:mkA(3),aDir:mkA(3),aSize:mkA(2),aPar:mkA(4),aX:mkA(4),aY:mkA(4)};
  for(const k in FL.attr)g.setAttribute(k,FL.attr[k]);
  g.instanceCount=0;
  const pt=new THREE.DataTexture(FL.pdat,4,128,THREE.RGBAFormat);pt.magFilter=pt.minFilter=THREE.NearestFilter;pt.wrapS=pt.wrapT=THREE.ClampToEdgeWrapping;pt.needsUpdate=true;FL.ptex=pt;
  const m=new THREE.RawShaderMaterial({uniforms:{uT:{value:0},uN:{value:bruit()},uP:{value:pt}},vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,depthTest:true,
   side:THREE.DoubleSide,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
  const me=new THREE.Mesh(g,m);me.frustumCulled=false;me.renderOrder=64;me.name='ombreMoteur';
  FL.geo=g;FL.mat=m;FL.mesh=me;
 }

 /* ================================================================== COUCHE VOLUME : vrais objets 3D éclairés
    9 sortes d'objets, chacune un InstancedMesh (1 appel de dessin quand elle sert, retiré de la scène sinon), une seule
    matière (ShaderMaterial) : lumière de la scène (directionnelle + hémisphère, lues à chaque image), plancher de lumière
    pour rester lisible dans le noir, liseré coloré (Fresnel), émission, matières : 0 ombre lisse, 1 os (porosité, creux),
    2 miroir (reflets), 3 plume / velours irisé. Apparition : gonflement avec dépassement (pop) ou pousse le long de son axe ;
    disparition : dissolution en cendres à bord brûlant (fout). */
 const M3={list:[],mesh:{},geo:{},mat:null,appels:0,ok:false,expo:.92,cnt:{}};
 const SORTES=['os','crane','seg','pointe','maillon','lame','eclat','plume','orbe'];
 const CAP3={os:140,crane:16,seg:420,pointe:240,maillon:160,lame:24,eclat:160,plume:140,orbe:90};
 const MATN={ombre:0,os:1,miroir:2,plume:3,velours:3};
 const VS3=`attribute vec3 aCol;attribute vec3 iCol;attribute vec4 iRim;attribute vec4 iFx;
 varying vec3 vN;varying vec3 vV;varying vec3 vO;varying vec3 vC;varying vec4 vR;varying vec4 vF;
 void main(){
  vec3 s=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  vec3 n=mat3(instanceMatrix)*(normal/max(s*s,vec3(1e-8)));
  vN=normalize(normalMatrix*n);
  vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);
  vV=-mv.xyz;vO=position;vC=aCol*iCol;vR=iRim;vF=iFx;
  gl_Position=projectionMatrix*mv;
 }`;
 const FS3=`uniform vec3 uL;uniform vec3 uLc;uniform vec3 uSky;uniform vec3 uGnd;uniform vec3 uUp;uniform sampler2D uN;uniform float uT;
 varying vec3 vN;varying vec3 vV;varying vec3 vO;varying vec3 vC;varying vec4 vR;varying vec4 vF;
 void main(){
  float sd=vF.z,mt=vF.w,dis=vF.x;
  float n=texture2D(uN,vO.xy*.55+vec2(vO.z*.37+sd,sd*.7)).r;
  float n2=texture2D(uN,vO.zy*1.7+vec2(sd*3.,vO.x*.5)).r;
  float nd=clamp((texture2D(uN,vO.xy*.9+vO.zx*.6+sd*5.).r-.28)/.44,0.,1.);
  if(dis>0.&&nd<dis)discard;
  vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(vV);
  float nl=dot(N,uL);
  float dif=max(nl,0.)*.8+(nl*.5+.5)*.25;
  vec3 amb=mix(uGnd,uSky,dot(N,uUp)*.5+.5);
  vec3 base=vC;float shin=22.,spk=.16;
  if(mt>.5&&mt<1.5){float po=texture2D(uN,vO.xy*4.1+vO.zx*3.3+sd).r;base*=.86+.24*n;base*=mix(1.,.62,smoothstep(.6,.72,po));base*=mix(1.,.78,smoothstep(.58,.68,n2)*(1.-smoothstep(.68,.76,n2)));shin=12.;spk=.14;}
  else if(mt>1.5&&mt<2.5){shin=80.;spk=1.4;}
  else if(mt>2.5){base*=.8+.35*n;shin=26.;spk=.3;}
  else{base*=.86+.26*n;}
  vec3 c=base*(amb+uLc*dif);
  c=max(c,base*.22);
  vec3 Hh=normalize(uL+V);c+=uLc*pow(max(dot(N,Hh),0.),shin)*spk;
  if(mt>1.5&&mt<2.5){vec3 R=reflect(-V,N);float e=R.y*.5+.5;
   vec3 env=mix(vec3(.06,.05,.1),uSky*1.2+.25,smoothstep(.35,.75,e))+vec3(1.1)*pow(max(sin(R.x*7.+R.y*5.+sd*9.+uT*.7),0.),10.);
   c=mix(c,env*mix(vec3(1.),vC,.5),.7);c+=vR.rgb*.25;}
  if(mt>2.5){float ir=pow(1.-abs(dot(N,V)),1.4);c+=vR.rgb*ir*.3*(.55+.45*sin(vO.y*40.+sd*9.));}
  float fr=pow(1.-max(dot(N,V),0.),2.3);
  c+=vR.rgb*fr*vR.w;
  c+=vR.rgb*vF.y;
  if(dis>0.)c+=vR.rgb*2.4*(1.-smoothstep(dis,dis+.12,nd));
  gl_FragColor=vec4(c,1.);
 }`;
 // géométries : chaque sommet porte une couleur-multiplicateur (aCol) qui dessine les détails (orbites, dents, tranchant…)
 function colA(g,f){const P=g.attributes.position,n=P.count,c=new Float32Array(n*3);
  for(let i=0;i<n;i++){const v=f(P.getX(i),P.getY(i),P.getZ(i),i);if(typeof v==='number'){c[i*3]=c[i*3+1]=c[i*3+2]=v}else{c[i*3]=v[0];c[i*3+1]=v[1];c[i*3+2]=v[2]}}
  g.setAttribute('aCol',new THREE.BufferAttribute(c,3));return g}
 const ni=g=>g.index?g.toNonIndexed():g;
 function fusion(gs){gs=gs.map(ni);let n=0;gs.forEach(g=>n+=g.attributes.position.count);
  const P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3);let o=0;
  gs.forEach(g=>{P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);C.set(g.attributes.aCol.array,o*3);o+=g.attributes.position.count});
  const r=new THREE.BufferGeometry();r.setAttribute('position',new THREE.BufferAttribute(P,3));r.setAttribute('normal',new THREE.BufferAttribute(N,3));r.setAttribute('aCol',new THREE.BufferAttribute(C,3));return r}
 const sst=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
 // os long : fût effilé au milieu, deux têtes doubles à chaque bout (longueur 2, de -1 à 1 sur y)
 function gOs(){const pr=[];for(let i=0;i<=14;i++){const y=-.84+1.68*i/14,a=Math.abs(y)/.84;pr.push(new THREE.Vector2(.085+.075*Math.pow(a,3.2),y))}
  const sh=new THREE.LatheGeometry(pr,10);sh.computeVertexNormals();const parts=[colA(sh,(x,y)=>.9+.12*Math.abs(y))];
  [[.1,.87],[-.1,.89],[.1,-.89],[-.1,-.87]].forEach(([x,y],i)=>{const s=new THREE.SphereGeometry(.155+.02*(i%2),10,8);s.translate(x,y+(y>0?.03:-.03),i%2?.02:-.02);parts.push(colA(s,()=>1.06))});
  return fusion(parts)}
 // crâne (face vers +z, rayon ~1) : boîte crânienne, orbites profondes, cavité nasale, rangée de dents, mâchoire, pommettes
 function gCrane(){const g=new THREE.SphereGeometry(1,34,26),P=g.attributes.position,C=[];
  for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i);
   let X=x*.8,Y=y*.95+.05,Z=z*1.02-.04,c=1;
   if(Math.abs(x)>.55&&y>-.15&&y<.45)X*=.94;                                  // tempes creusées
   if(y<.02){const f=sst(.02,-.9,y);X*=1-.42*f*(z>-.4?1:.55);if(z>0)Z+=.14*f*z;Y-=.1*f}   // face plus étroite, mâchoire avancée
   if(Z>.6)Z=.6+(Z-.6)*.4;                                                    // front plat
   if(y<-.6){const f=sst(-.6,-1,y);X*=1-.3*f;Z=Z*(1-.3*f)+.1*f;Y+=.06*f}       // menton
   if(Math.abs(x)>.5&&y>-.35&&y<0&&z>.1)X*=1.08;                               // pommettes
   if(y>.22&&y<.42&&z>.45){Z+=.05;c=1.1}                                       // arcade sourcilière
   for(const s of [-1,1]){const dx=X-s*.3,dy=Y-.03,d=Math.hypot(dx,dy*1.05);
    if(d<.3&&z>.2){const k=Math.pow(1-d/.3,1.1);Z-=.46*k;c=Math.min(c,.02+.4*Math.pow(d/.3,4))}
    else if(d<.37&&z>.2)c=Math.min(c,.5+.5*(d-.3)/.07)}
   {const dx=X,dy=Y+.27,d=Math.hypot(dx*(dy>0?2.2:1.5),dy*1.1);if(d<.13&&z>.3){Z-=.2*(1-d/.13);c=Math.min(c,.06)}}
   if(Y<-.36&&Y>-.68&&z>.25&&Math.abs(X)<.36){const st=Math.abs(((X*11)%1+1)%1-.5);c=st<.13?.12:1.2;if(Math.abs(Y+.52)<.035)c=.08;Z+=.02}
   if(Math.abs(X)>.3&&Math.abs(X)<.5&&Y<-.2&&Y>-.5&&z>.2)c=Math.min(c,.5);
   if(y>.3){const cr=Math.abs(Math.sin(x*8+z*5)*.6+Math.sin(z*11+x*3)*.4);if(cr<.05&&Math.abs(x)<.45)c=Math.min(c,.55)}
   P.setXYZ(i,X,Y,Z);C.push(c)}
  g.computeVertexNormals();colA(g,(x,y,z,i)=>C[i]);return ni(g)}
 // segment : capsule effilée de y=0 (rayon 1) à y=1 (rayon 0,78), bouts arrondis qui se recouvrent (doigts, côtes, tentacules)
 function gSeg(){const pr=[];for(let i=0;i<=5;i++){const a=i/5*Math.PI/2;pr.push(new THREE.Vector2(Math.sin(a)+1e-4,-.3*Math.cos(a)))}
  for(let i=1;i<=6;i++){const t=i/6;pr.push(new THREE.Vector2(1-.22*t,t))}
  for(let i=1;i<=5;i++){const a=i/5*Math.PI/2;pr.push(new THREE.Vector2(.78*Math.cos(a)+1e-4,1+.24*Math.sin(a)))}
  const g=new THREE.LatheGeometry(pr,10);g.computeVertexNormals();return ni(colA(g,(x,y)=>.82+.22*Math.max(0,Math.min(1,y))))}
 // pointe courbe (griffe, croc, épine, lame de dague aplatie) : base en y=0, pointe en y≈1 recourbée vers +x
 function gPointe(){const R=12,S=9,pos=[],col=[],idx=[];
  for(let i=0;i<=R;i++){const t=i/R,cx=.42*t*t,cy=t,r=.21*Math.pow(1-t,.8)+.003,tx=.84*t,tl=Math.hypot(tx,1),nx=1/tl,ny=-tx/tl;
   for(let j=0;j<S;j++){const a=j/S*6.283,ca=Math.cos(a),sa=Math.sin(a);pos.push(cx+nx*ca*r,cy+ny*ca*r,sa*r*.85);col.push(Math.min(1.35,.6+.75*t*t+(ca>.6?.12:0)))}}
  const tip=(R+1)*S;pos.push(.45,1.03,0);col.push(1.4);const bc=tip+1;pos.push(0,-.02,0);col.push(.55);
  for(let i=0;i<R;i++)for(let j=0;j<S;j++){const a=i*S+j,b=i*S+(j+1)%S,c=(i+1)*S+j,d=(i+1)*S+(j+1)%S;idx.push(a,b,c,b,d,c)}
  for(let j=0;j<S;j++){idx.push(R*S+j,R*S+(j+1)%S,tip);idx.push(bc,(j+1)%S,j)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('aCol',new THREE.BufferAttribute(new Float32Array(col.flatMap(v=>[v,v,v])),3));
  g.setIndex(idx);g.computeVertexNormals();return ni(g)}
 // maillon de chaîne (anneau ovale, long de 2 sur y)
 function gMaillon(){const g=new THREE.TorusGeometry(.5,.13,7,16);g.scale(1,1.62,1);g.computeVertexNormals();return ni(colA(g,(x,y,z)=>.85+.3*Math.max(0,z/.13)))}
 // lame en croissant épaisse : tranchant extérieur clair, dos sombre (rayon 1, centrée)
 function gLame(){const s=new THREE.Shape();s.absarc(0,0,1,-1.2,1.2,false);s.absarc(-.3,0,1.143,.953,-.953,true);
  const g=new THREE.ExtrudeGeometry(s,{depth:.07,bevelEnabled:true,bevelThickness:.035,bevelSize:.035,bevelSegments:1,curveSegments:22});g.translate(-.3,0,-.035);g.computeVertexNormals();
  return ni(colA(g,(x,y)=>{const r=Math.hypot(x+.3,y);return .62+.75*sst(.86,1.02,r)}))}
 // éclat de miroir : prisme irrégulier plat à facettes nettes
 function gEclat(){const g=ni(new THREE.IcosahedronGeometry(1,0)),P=g.attributes.position,H={};
  for(let i=0;i<P.count;i++){const k=Math.round(P.getX(i)*100)+','+Math.round(P.getY(i)*100)+','+Math.round(P.getZ(i)*100);if(!H[k])H[k]=[.75+Math.random()*.5,.75+Math.random()*.5];const h=H[k];P.setXYZ(i,P.getX(i)*h[0]*.6,P.getY(i)*h[1]*1.05,P.getZ(i)*.17)}
  g.computeVertexNormals();return colA(g,()=>1)}
 // plume : rachis clair, vexille asymétrique à barbes, courbée (longueur 1, de -0,5 à 0,5 sur y)
 function gPlume(){const R=16,C=8,pos=[],col=[],idx=[];
  for(let i=0;i<=R;i++){const t=i/R;for(let j=0;j<=C;j++){const u=j/C*2-1,w=.17*Math.pow(Math.max(0,Math.sin(Math.PI*Math.min(1,t*1.04))),.55)*(u<0?1:.76)*(1-.12*t);
    pos.push(u*w-.1*t*t,t-.5,.06*Math.abs(u)-.03*Math.sin(t*3));
    const v=Math.abs(u)<.14?1.35:(.72+.14*((i+(u>0?1:0))%2))*(1-.22*Math.abs(u));col.push(v,v,v)}}
  for(let i=0;i<R;i++)for(let j=0;j<C;j++){const a=i*(C+1)+j,b=a+1,c=a+C+1,d=c+1;idx.push(a,b,c,b,d,c)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('aCol',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
  const q=new THREE.CylinderGeometry(.012,.02,.18,5);q.translate(0,-.58,0);q.computeVertexNormals();return fusion([g,colA(q,()=>1.3)])}
 function gOrbe(){const g=new THREE.SphereGeometry(1,14,10);g.computeVertexNormals();return ni(colA(g,()=>1))}
 const GB={os:gOs,crane:gCrane,seg:gSeg,pointe:gPointe,maillon:gMaillon,lame:gLame,eclat:gEclat,plume:gPlume,orbe:gOrbe};
 function m3Setup(){
  if(M3.ok)return true;if(!window.THREE)return false;setup();
  try{
   const mat=new THREE.ShaderMaterial({uniforms:{uL:{value:new THREE.Vector3(.3,.8,.5)},uLc:{value:new THREE.Color(.6,.6,.6)},uSky:{value:new THREE.Color(.7,.7,.8)},
    uGnd:{value:new THREE.Color(.25,.22,.3)},uUp:{value:new THREE.Vector3(0,1,0)},uN:FL.mat.uniforms.uN,uT:{value:0}},vertexShader:VS3,fragmentShader:FS3,side:THREE.DoubleSide});
   M3.mat=mat;
   for(const s of SORTES){const g=GB[s](),cap=CAP3[s];
    const mk=n=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(cap*n),n);a.setUsage(THREE.DynamicDrawUsage);return a};
    g.setAttribute('iCol',mk(3));g.setAttribute('iRim',mk(4));g.setAttribute('iFx',mk(4));
    const me=new THREE.InstancedMesh(g,mat,cap);me.instanceMatrix.setUsage(THREE.DynamicDrawUsage);me.count=0;me.frustumCulled=false;me.renderOrder=60;me.name='ombre3d_'+s;
    M3.geo[s]=g;M3.mesh[s]=me;M3.cnt[s]=0}
   M3.ok=true;
  }catch(e){ST.erreurs++;console.error('OmbreMoteur volume',e);M3.ok=false}
  return M3.ok}
 function m3Detach(){for(const s in M3.mesh){const me=M3.mesh[s];me.count=0;if(me.parent)me.parent.remove(me)}M3.appels=0}
 const _m=window.THREE?new THREE.Matrix4():null,_q=window.THREE?new THREE.Quaternion():null,_qb=window.THREE?new THREE.Quaternion():null,_e=window.THREE?new THREE.Euler():null,
  _p=window.THREE?new THREE.Vector3():null,_s=window.THREE?new THREE.Vector3():null,_Y=window.THREE?new THREE.Vector3(0,1,0):null,_d=window.THREE?new THREE.Vector3():null;
 const backO=x=>{x=Math.max(0,Math.min(1,x));const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)};
 // oriente q pour que l'axe +y de l'objet suive (dx,dy,dz) ; roll : rotation autour de cet axe
 function oriente(q,dx,dy,dz,roll){_d.set(dx,dy,dz);if(_d.lengthSq()<1e-10)_d.set(0,1,0);_d.normalize();q.setFromUnitVectors(_Y,_d);if(roll){_qb.setFromAxisAngle(_d,roll);q.premultiply(_qb)}return q}
 function m3Lum(){const T3=H.T3(),cam=T3.camera,U=M3.mat.uniforms,vi=cam.matrixWorldInverse,x=M3.expo;
  if(T3.dl){_p.copy(T3.dl.position);if(T3.dl.target)_p.sub(T3.dl.target.position);if(_p.lengthSq()<1e-6)_p.set(.3,1,.4);_p.normalize().transformDirection(vi);U.uL.value.copy(_p);U.uLc.value.copy(T3.dl.color).multiplyScalar(T3.dl.intensity*x)}
  if(T3.hemi){U.uSky.value.copy(T3.hemi.color).multiplyScalar(T3.hemi.intensity*x);U.uGnd.value.copy(T3.hemi.groundColor).multiplyScalar(T3.hemi.intensity*x)}
  U.uUp.value.set(0,1,0).transformDirection(vi);U.uT.value=FL.t%1000}
 function m3Tick(dt,s,now){
  const L=M3.list;if(!L.length){if(M3.appels)m3Detach();return}
  for(let i=L.length-1;i>=0;i--){const p=L[i];p.age+=dt;if(p.age>=p.life){L.splice(i,1);continue}if(p.age<0)continue;
   if(p.f){try{p.f(p,p.age/p.life,s)}catch(e){p.f=null;ST.erreurs++;console.error('OmbreMoteur',e)}}
   if(!p.lie){
    if(p.grav)p.vy-=p.grav*s;if(p.drag){const k=Math.max(0,1-p.drag*s);p.vx*=k;p.vy*=k;p.vz*=k}
    if(p.sway){p.vx+=Math.sin(p.age*.005+p.sd*20)*p.sway*s*3;p.vz+=Math.cos(p.age*.0041+p.sd*11)*p.sway*s*2}
    p.x+=p.vx*s;p.y+=p.vy*s;p.z+=p.vz*s;p.rx+=p.wx*s;p.ry+=p.wy*s;p.rz+=p.wz*s;
    if(p.sol&&p.y<p.solY){p.y=p.solY;if(p.vy<-1.2){p.vy=-p.vy*p.rebond;p.wx*=.5;p.wz*=.5}else{p.vy=0;p.wx*=.7;p.wy*=.7;p.wz*=.7}p.vx*=.55;p.vz*=.55}
   }
  }
  if(!M3.ok)return;m3Lum();
  for(const s0 in M3.cnt)M3.cnt[s0]=0;
  for(const p of L){if(p.age<0)continue;const me=M3.mesh[p.sorte];if(!me)continue;let n=M3.cnt[p.sorte];if(n>=CAP3[p.sorte])continue;
   const tt=p.reel?now-p.t0:p.age,rest=p.life-p.age;
   let g=p.pop>0?backO(tt/p.pop):1,gy=1;
   if(p.pousse>0)gy=p.rebondit?backO(tt/p.pousse):eo(tt/p.pousse);
   if(p.retire&&!p.lie&&rest<p.retire){const q=Math.max(0,rest/p.retire);if(p.pousse>0)gy*=q;else g*=q}
   if(g<=.002||gy<=.002)continue;
   let dis=p.dis||0;if(p.fout>0&&rest<p.fout)dis=Math.max(dis,1-rest/p.fout);if(p._gd!==undefined&&p._gd<1)dis=Math.max(dis,(1-p._gd)*.95);if(dis>=.99)continue;
   if(p.q)_q.copy(p.q);else{_e.set(p.rx,p.ry,p.rz,'YXZ');_q.setFromEuler(_e)}
   _m.compose(_p.set(p.x,p.y,p.z),_q,_s.set(p.sx*g,p.sy*g*gy,p.sz*g));me.setMatrixAt(n,_m);
   const G=me.geometry.attributes,c=G.iCol.array,r=G.iRim.array,f=G.iFx.array;
   c[n*3]=p.col[0];c[n*3+1]=p.col[1];c[n*3+2]=p.col[2];
   const pu=p.puls?(.65+.35*Math.sin(now*.012+p.sd*9)):1;
   r[n*4]=p.rim[0];r[n*4+1]=p.rim[1];r[n*4+2]=p.rim[2];r[n*4+3]=p.rimF*pu;
   f[n*4]=Math.max(0,dis);f[n*4+1]=p.emi*pu;f[n*4+2]=p.sd*7;f[n*4+3]=p.mat;
   M3.cnt[p.sorte]=n+1}
  const T3=H.T3();let ap=0;
  for(const s0 of SORTES){const me=M3.mesh[s0],n=M3.cnt[s0];me.count=n;
   if(n){ap++;me.instanceMatrix.needsUpdate=true;const G=me.geometry.attributes;
    for(const k of ['iCol','iRim','iFx']){const at=G[k];if(at.updateRange){at.updateRange.offset=0;at.updateRange.count=n*at.itemSize}at.needsUpdate=true}
    if(me.instanceMatrix.updateRange){me.instanceMatrix.updateRange.offset=0;me.instanceMatrix.updateRange.count=n*16}
    if(T3&&T3.fx&&me.parent!==T3.fx)T3.fx.add(me)}
   else if(me.parent)me.parent.remove(me)}
  M3.appels=ap;if(ap+1>ST.maxT)ST.maxT=ap+1;if(L.length>ST.max3)ST.max3=L.length;
 }
 // couleur : '#hex', [r,g,b] ou {pal, j} (j : 0 contour, 1 corps, 2 clair, 3 accent)
 function rgb(c,pal,j){if(Array.isArray(c))return c;if(typeof c==='string'&&c[0]==='#'){const v=hex(c);return[v[0]/255,v[1]/255,v[2]/255]}
  const i=palN(pal===undefined?PAL:pal),o=(i*4+(j||0))*4,d=FL.pdat;return[d[o]/255,d[o+1]/255,d[o+2]/255]}
 // objet en volume : sorte (os, crane, seg, pointe, maillon, lame, eclat, plume, orbe), pos {x,y,z} ;
 // o : sc ou sx/sy/sz, rx/ry/rz (angles) ou q (quaternion), wx/wy/wz (vitesse de rotation), vx/vy/vz, grav, drag, sway, sol (rebondit
 //     au sol), rebond, pal (teinte) ou col / rim (couleurs), lc (liseré : 0 clair, 1 accent ; défaut 1), rimF (force du liseré),
 //     emi (émission de la couleur du liseré), puls (pulse), mat ('ombre'|'os'|'miroir'|'plume'), life, age (<0 = retard),
 //     pop (ms de gonflement, 0 = aucun), pousse (ms de pousse le long de y), rebondit (pousse avec dépassement), fout (ms de
 //     dissolution finale), reel, f(p,ph,s) (mise à jour), lie (positionné par un autre : pas de physique), opt
 function obj(sorte,pos,o={}){
  if(!H||!H.V()||!m3Setup())return null;
  const T=total(),B=budget();if(T>=B){ST.refus++;return null}if(o.opt&&T>=B*.85){ST.refusOpt++;return null}
  const pal=o.pal===undefined?PAL:palN(o.pal),sc=o.sc||1,lc=o.lc===undefined?1:o.lc;
  const p={sorte,x:pos.x||0,y:pos.y||0,z:pos.z||0,vx:o.vx||0,vy:o.vy||0,vz:o.vz||0,grav:o.grav||0,drag:o.drag||0,sway:o.sway||0,sol:o.sol,solY:o.solY===undefined?.06:o.solY,rebond:o.rebond===undefined?.3:o.rebond,
   sx:(o.sx||1)*sc,sy:(o.sy||1)*sc,sz:(o.sz||1)*sc,rx:o.rx||0,ry:o.ry||0,rz:o.rz||0,wx:o.wx||0,wy:o.wy||0,wz:o.wz||0,q:o.q||null,
   col:o.col?rgb(o.col):rgb(null,pal,1),rim:o.rim?rgb(o.rim):rgb(null,pal,lc>=.5?3:2),rimF:o.rimF===undefined?(o.mat==='os'?.4:.9):o.rimF,emi:o.emi||0,puls:o.puls,mat:MATN[o.mat]||0,
   life:o.life||800,age:o.age||0,pop:o.pop===undefined?150:o.pop,pousse:o.pousse||0,rebondit:o.rebondit,fout:o.fout===undefined?260:o.fout,retire:0,dis:0,
   sd:Math.random(),f:o.f||null,g:H.G(),t0:performance.now(),reel:o.reel,opt:o.opt,lie:o.lie};
  if(p.age<0)p.t0+=-p.age;
  M3.list.push(p);if(total()>ST.max)ST.max=total();go();return p}
 // gabarit commun aux pièces d'un objet composé (couleurs et matière du composé, pas de physique propre)
 const piece=(o,x)=>Object.assign({pal:o.pal,col:o.col,rim:o.rim,lc:o.lc,rimF:o.rimF,emi:o.emi,puls:o.puls,mat:o.mat,life:o.life,age:o.age,reel:o.reel,fout:o.fout,pop:0,lie:1,opt:o.opt},x||{});

 /* ------------------------------------------------------------------ boucle */
 // ordre de dessin : sol (brume, runes, onde), fond (lune, faille), posés (côtes, griffes, mains, tentacules),
 // fumée, puis ce qui vole (suie, os, crânes, spectres, lames, miroirs, plumes, bulles, étoiles, yeux, lueurs), voile
 const ORDK={26:0,22:1,1:2,18:3,19:4,12:5,14:6,6:7,7:8,8:9,9:10,23:11,0:12,2:13,4:14,5:15,10:16,11:17,15:18,16:19,3:20,13:21,17:22,21:23,20:24,24:25,25:26};
 const NB=27,BK=[];for(let i=0;i<NB;i++)BK.push([]);
 const ordre=p=>p.ordre!==undefined?Math.max(0,Math.min(NB-1,p.ordre|0)):(p.k===7&&p.gr?17:(ORDK[p.k]===undefined?13:ORDK[p.k]));
 const SOL=k=>k===1||k===18||k===19||k===22||k===26;
 // nombre d'éléments vivants (taches + objets en volume), les émetteurs (k:-1) ne comptent pas
 let NV=0;const total=()=>NV+M3.list.length;
 function add(o){
  if(!H||!H.V())return null;
  if(o.k!==-1){const T=total(),B=budget();
   if(T>=B||FL.list.length>=MAXI){ST.refus++;return null}
   if(o.opt&&T>=B*.85){ST.refusOpt++;return null}}
  const p=Object.assign({k:0,gr:0,pal:PAL,x:0,y:0,z:0,vx:0,vy:0,vz:0,dx:0,dy:1,dz:0,w:1,h:1,gw:0,gh:0,age:0,life:500,sd:Math.random(),a:1,up:0,drag:0,
   fin:.12,fout:.35,f:null,rv:1,cb:0,cz:0,cw:0,li:1,gl:0,lc:.25,g:H.G(),t0:performance.now()},o);
  p.pal=palN(p.pal);
  if(p.life>=1e6){p.fin=0;p.fout=0}   // forme à durée infinie : apparaît tout de suite, s'éteint à la main (life=age+ms, retire)
  if(SOL(p.k)&&o.dy===undefined){p.dy=0;if(o.dx===undefined){p.dx=Math.random()-.5;p.dz=Math.random()-.5}}
  if(p.pousse)p.rv=0;
  if(p.age<0)p.t0+=-p.age;
  FL.list.push(p);if(p.k!==-1)NV++;const T=total();if(T>ST.max)ST.max=T;go();return p;
 }
 function go(){
  setup();
  const now=performance.now(),G=H.G();
  if(FL.run&&now-FL.lastTick<600&&FL.g===G){attach();return}
  if(FL.g!==G){const v=FL.list.filter(p=>p.g!==G);FL.list=FL.list.filter(p=>p.g===G);v.forEach(finir);M3.list=M3.list.filter(p=>p.g===G);NV=FL.list.filter(p=>p.k!==-1).length}
  FL.g=G;FL.run=true;FL.lastTick=now;attach();loop();
 }
 function attach(){const T3=H.T3();if(FL.mesh&&T3&&T3.fx&&FL.mesh.parent!==T3.fx&&FL.geo.instanceCount>0)T3.fx.add(FL.mesh)}
 function detach(){if(FL.mesh&&FL.mesh.parent)FL.mesh.parent.remove(FL.mesh);if(FL.geo)FL.geo.instanceCount=0;m3Detach()}
 function finir(p){if(p&&p.quand){const q=p.quand;p.quand=null;try{q()}catch(e){ST.erreurs++;console.error('OmbreMoteur',e)}}}
 function vider(){const l=FL.list.slice();FL.list.length=0;NV=0;M3.list.length=0;l.forEach(finir);moodRetour();ambRetour();FL.run=false;detach()}
 function loop(){
  const D=250;let last=0;const g=FL.g,tok=++FL.tok;   // jeton : une boucle relancée fait sortir l'ancienne
  // garde-fou : combat quitté pendant que des formes vivaient (animations vidées) -> tout est retiré
  const garde=()=>setTimeout(()=>{if(FL.tok!==tok||!FL.run)return;if(FL.g===g&&H.G()!==g)vider();else garde()},1000);garde();
  H.tw(D,p=>{if(FL.tok!==tok)return;const e=p*D,dt=e-last;last=e;tick(dt)},H.lin).then(()=>{
   if(FL.g!==g||FL.tok!==tok)return;
   if((FL.list.length||M3.list.length)&&H.G()===g)loop();else vider();
  });
 }
 const eo=q=>1-Math.pow(1-Math.max(0,Math.min(1,q)),3);
 function tick(dt){
  FL.lastTick=performance.now();
  if(H.G()!==FL.g){vider();return}
  if(dt<=0)return;const s=dt/1000;FL.t+=s;FL.mat.uniforms.uT.value=FL.t%1000;
  const now=performance.now();
  let cr=null,cu=null;try{const e=H.T3().camera.matrixWorld.elements;cr=[e[0],e[1],e[2]];cu=[e[4],e[5],e[6]]}catch(e){}
  const L=FL.list;
  for(let i=L.length-1;i>=0;i--){
   const p=L[i];p.age+=dt;
   if(p.age>=p.life){L.splice(i,1);finir(p);continue}
   const ph=p.age/p.life;
   if(p.f){try{const o=PAL;PAL=p.pal;p.f(p,ph,s);PAL=o}catch(e){p.f=null;ST.erreurs++;console.error('OmbreMoteur',e)}}
   else if(p.age>=0){
    p.vy+=p.up*s;if(p.drag){const k=Math.max(0,1-p.drag*s);p.vx*=k;p.vy*=k;p.vz*=k}
    if(p.sway){const w=Math.sin(p.age*.004+p.sd*20);p.vx+=w*p.sway*s*3;p.vz+=Math.cos(p.age*.0033+p.sd*11)*p.sway*s*2}
    p.x+=p.vx*s;p.y+=p.vy*s;p.z+=p.vz*s;
    if(((p.k===3&&p.gr)||(p.k===21&&p.gr)||p.k===25)&&!p.fixe&&(p.vx||p.vy||p.vz)){p.dx=p.vx;p.dy=p.vy;p.dz=p.vz}
    if(p.sol&&p.y<(p.solY||.06)){p.y=p.solY||.06;p.vy=0;p.vx*=.5;p.vz*=.5;if(p.rot)p.rot*=.7}
   }
   if(p.age>=0){
    p.w+=p.gw*s;p.h+=p.gh*s;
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
  }
  try{garde(L,dt)}catch(e){}
  m3Tick(dt,s,now);
  for(let b=0;b<NB;b++)BK[b].length=0;
  NV=0;for(const p of L)if(p.k>=0){BK[ordre(p)].push(p);NV++}
  {const T=total();if(T>ST.max)ST.max=T}
  const A=FL.attr,P=A.aPos.array,Dd=A.aDir.array,S=A.aSize.array,Q=A.aPar.array,X=A.aX.array,Yv=A.aY.array;let n=0;
  for(let b=0;b<NB;b++)for(const p of BK[b]){
   const ph=p.age/p.life,a=p.a*env(p,ph)*(p._gd===undefined?1:p._gd);if(a<=.003||p.w<=0||p.h<=0)continue;
   const gE=p._g===undefined?1:p._g,mE=p._m===undefined?1:p._m;if(gE<=.002||mE<=.002)continue;
   P[n*3]=p.x;P[n*3+1]=p.y;P[n*3+2]=p.z;
   const dx=p.dx,dy=p.dy,dz=p.dz,dl=Math.hypot(dx,dy,dz)||1;Dd[n*3]=dx/dl;Dd[n*3+1]=dy/dl;Dd[n*3+2]=dz/dl;
   S[n*2]=p.w*gE*(p._wf||1);S[n*2+1]=p.h*gE*mE;
   Q[n*4]=p.sd*13.7%1*7+(p.gr?8:0)+p.pal*16;Q[n*4+1]=Math.max(0,ph);Q[n*4+2]=Math.min(1,a);Q[n*4+3]=p.k;
   X[n*4]=Math.max(0,p.rv);X[n*4+1]=p.cb||0;X[n*4+2]=p.cz||0;X[n*4+3]=p.cw||0;
   Yv[n*4]=p.li;Yv[n*4+1]=p.gl;Yv[n*4+2]=p.lc;Yv[n*4+3]=0;
   n++;
  }
  FL.geo.instanceCount=n;
  // n'envoyer à la carte graphique que les n places utilisées
  for(const k in A){const at=A[k];if(at.updateRange){at.updateRange.offset=0;at.updateRange.count=Math.max(1,n)*at.itemSize}at.needsUpdate=true}
  if(n)attach();else if(FL.mesh&&FL.mesh.parent)FL.mesh.parent.remove(FL.mesh);
  ST.appels=(n?1:0)+M3.appels;
  if(DBG.etiq)try{etiq(L)}catch(e){}
 }
 function env(p,ph){if(ph<0)return 0;return (p.fin>0?Math.min(1,ph/p.fin):1)*(p.fout>0?Math.min(1,(1-ph)/p.fout):1)}
 const LOW=()=>{try{return H.QL()===0}catch(e){return false}};
 const R=(a,b)=>a+Math.random()*(b-a);
 // direction de départ des éclats : au hasard ; o.ecran : vers la gauche ou la droite de l'écran seulement (±25°), pour que rien ne
 // passe sur l'étiquette (sous l'unité du rang de devant) ni sur les chiffres de dégâts (au-dessus de sa tête)
 function ang(o){if(o&&o.ecran){let e;try{e=H.T3().camera.matrixWorld.elements}catch(x){return R(0,6.283)}return Math.atan2(e[2],e[0])+((o.cote?o.cote<0:Math.random()<.5)?Math.PI:0)+R(-.45,.45)}return R(0,6.283)}   // o.cote : +1 droite, -1 gauche de l'écran
 const rs=()=>Math.random()-.5;
 const n2=(a,b)=>(LOW()||TEL())?a:b;
 const nb=n=>(LOW()||TEL())?Math.max(1,Math.ceil(n*.45)):n;

 /* ------------------------------------------------------------------ garde des étiquettes et des chiffres (en jeu, toujours) */
 // Ajout de l'assemblage (15/12) : les chiffres de dégâts / soin / état (.pop) sont posés À DROITE de la tête de l'unité (index.html,
 // sync() : left = centre − 30 px, le texte s'étend vers la droite) ; quand l'attaquant est à droite de l'écran (joueur côté droit,
 // cote=1), les effets « côté attaquant » tombaient dessus (etiq jusqu'à 1,0). La garde projette chaque forme en l'air (taches hors sol
 // et objets 3D) et l'efface presque (alpha × 0,1 ; objets : dissolution) tant qu'elle recouvre une étiquette (nom + vie) ou un chiffre ;
 // retour en douceur ensuite (~70 ms). Lecture du DOM toutes les 40 ms au plus, seulement quand des formes vivent. OmbreMoteur.garde(false) la coupe.
 let GARDE=true;const GD={t:0,R:[]},VG=new (window.THREE?THREE.Vector3:Object)(),VG2=new (window.THREE?THREE.Vector3:Object)();
 function gardeRect(p,cam,cv,fp,M){
  let w,h,pose=false;
  if(M){const ax=(p.sorte==='seg'||p.sorte==='pointe')?.5:0;let q=p.q;if(!q){_e.set(p.rx,p.ry,p.rz,'YXZ');q=_q.setFromEuler(_e)}
   VG.set(0,p.sy*ax,0).applyQuaternion(q).add(_p.set(p.x,p.y,p.z));w=h=Math.max(p.sx,p.sy,p.sz)}
  else{const gE=p._g===undefined?1:p._g,mE=p._m===undefined?1:p._m;w=p.w*gE*(p._wf||1);h=p.h*gE*mE*(p.pousse?Math.max(.05,p.rv):1);
   pose=p.k===6||(p.k===7&&!p.gr)||p.k===8||p.k===9||p.k===14||p.k===20;const l=Math.hypot(p.dx,p.dy,p.dz)||1;
   VG.set(p.x+(pose?p.dx/l*h*.5:0),p.y+(pose?p.dy/l*h*.5:0),p.z+(pose?p.dz/l*h*.5:0))}
  const vz=VG2.copy(VG).applyMatrix4(cam.matrixWorldInverse).z;if(vz>-1.2)return null;
  VG.project(cam);const cx=cv.left+(VG.x+1)/2*cv.width,cy=cv.top+(1-VG.y)/2*cv.height,sc=fp/-vz*.6;
  const hw=Math.max(w,h)*sc*.5,hh=(pose?h:Math.max(w,h))*sc*.5;return [cx-hw,cy-hh,cx+hw,cy+hh]}
 function garde(L,dt){
  if(!GARDE||!H)return;const T3=H.T3();if(!T3||!T3.camera||!T3.renderer)return;
  const now=performance.now();
  // étiquettes : relues toutes les 40 ms ; chiffres (.pop, peu nombreux, ils naissent au coup) : relus à chaque image
  if(now-GD.t>40){GD.t=now;GD.L=[];
   for(const e of document.querySelectorAll('.lb[data-uid]')){if(!e.offsetParent)continue;const r=e.getBoundingClientRect();if(r.width>2&&r.height>2)GD.L.push(r)}}
  const R=(GD.L||[]).slice();
  for(const e of document.querySelectorAll('#fx .pop,.pop')){const r=e.getBoundingClientRect();if(r.width>2&&r.height>2)R.push(r)}
  const k=Math.min(1,dt/70);
  const cam=T3.camera,cv=T3.renderer.domElement.getBoundingClientRect(),fp=cv.height/(2*Math.tan(cam.fov*Math.PI/360));
  const pas=(p,M)=>{let cible=1;
   if(R.length&&p.age>=0&&!p.sansGarde&&!(M?false:(p.k<0||SOL(p.k)))){const q=gardeRect(p,cam,cv,fp,M);
    if(q){const fa=Math.max(1,(q[2]-q[0])*(q[3]-q[1]));
     for(const r of R){const ix=Math.min(r.right,q[2])-Math.max(r.left,q[0]),iy=Math.min(r.bottom,q[3])-Math.max(r.top,q[1]);
      if(ix>0&&iy>0){const A=ix*iy;if(A/(r.width*r.height)>.04||A/fa>.2){cible=.1;break}}}}}
   if(p._gd===undefined){if(cible===1)return;p._gd=1}
   if(cible<1)p._gd=cible;else{p._gd+=(1-p._gd)*k;if(p._gd>.995)p._gd=undefined}};   // s'efface net, revient en douceur
  for(const p of L)pas(p,false);
  for(const p of M3.list)pas(p,true);
 }

 /* ------------------------------------------------------------------ contrôle des étiquettes (pages de contrôle seulement) */
 // projette chaque forme visible (rectangle réduit à 60 %, formes au sol ignorées) et mesure la part de chaque étiquette
 // (nom + barre de vie, .lb[data-uid]) et de chaque chiffre de dégâts (.pop) qu'elle recouvre ; garde le maximum.
 const VE=new (window.THREE?THREE.Vector3:Object)();
 function etiq(L){
  const T3=H.T3(),cam=T3.camera,cv=T3.renderer.domElement.getBoundingClientRect();
  const labs=[...document.querySelectorAll('.lb[data-uid],.pop')].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return{r,n:(e.className||'').slice(0,12)+'@'+Math.round(r.left)+','+Math.round(r.top)+':'+(e.textContent||'').slice(0,8)}}).filter(o=>o.r.width>2&&o.r.height>2);
  if(!labs.length)return;
  const fov=cam.fov*Math.PI/180,fp=cv.height/(2*Math.tan(fov/2));
  const rects=[];
  for(const p of L){if(p.k<0||SOL(p.k)||p.age<0)continue;if(p.retire&&p.retire<=250)continue;   // déjà en train de s'éteindre net (ranger ≤ 250 ms)
   const a=p.a*env(p,p.age/p.life)*(p._gd===undefined?1:p._gd);if(a<.25)continue;
   const gE=p._g===undefined?1:p._g,mE=p._m===undefined?1:p._m;const w=p.w*gE*(p._wf||1),h=p.h*gE*mE*(p.pousse?Math.max(.05,p.rv):1);
   const pose=p.k===6||(p.k===7&&!p.gr)||p.k===8||p.k===9||p.k===14||p.k===20;
   VE.set(p.x+(pose?p.dx/(Math.hypot(p.dx,p.dy,p.dz)||1)*h*.5:0),p.y+(pose?p.dy/(Math.hypot(p.dx,p.dy,p.dz)||1)*h*.5:0),p.z+(pose?p.dz/(Math.hypot(p.dx,p.dy,p.dz)||1)*h*.5:0));
   const vz=VE.clone().applyMatrix4(cam.matrixWorldInverse).z;if(vz>-1.2)continue;
   VE.project(cam);const cx=cv.left+(VE.x+1)/2*cv.width,cy=cv.top+(1-VE.y)/2*cv.height,sc=fp/-vz*.6;
   const hw=Math.max(w,h)*sc*.5,hh=(pose?h:Math.max(w,h))*sc*.5;
   rects.push([cx-hw,cy-hh,cx+hw,cy+hh,p.k]);
  }
  // objets en volume : centre réel (les pièces posées partent de leur base sur l'axe y), demi-taille = plus grande dimension × 0,5 × 0,6
  for(const p of M3.list){if(p.age<0||p.y<-5||(p._gd!==undefined&&p._gd<.3))continue;const rest=p.life-p.age;if(p.fout>0&&rest<p.fout*.5)continue;if(p.retire&&p.retire<=250)continue;
   const ax=(p.sorte==='seg'||p.sorte==='pointe')?.5:0;let q=p.q;if(!q){_e.set(p.rx,p.ry,p.rz,'YXZ');q=_q.setFromEuler(_e)}
   VE.set(0,p.sy*ax,0).applyQuaternion(q).add(_p.set(p.x,p.y,p.z));
   const vz=VE.clone().applyMatrix4(cam.matrixWorldInverse).z;if(vz>-1.2)continue;
   VE.project(cam);const cx=cv.left+(VE.x+1)/2*cv.width,cy=cv.top+(1-VE.y)/2*cv.height,sc=fp/-vz*.6;
   const k={os:1,crane:1,lame:1,eclat:1.05,plume:.5,orbe:1,maillon:1}[p.sorte]||1,hs=Math.max(p.sx,p.sy,p.sz)*sc*.5*k;
   if(hs<2)continue;rects.push([cx-hs,cy-hs,cx+hs,cy+hs,p.sorte])}
  let best=0,bk='';
  for(const l of labs){const r=l.r,A=r.width*r.height;let s=0,kk='';
   for(const q of rects){const ix=Math.min(r.right,q[2])-Math.max(r.left,q[0]),iy=Math.min(r.bottom,q[3])-Math.max(r.top,q[1]);if(ix>0&&iy>0){s+=ix*iy/A;kk+=q[4]+','}}
   if(s>best){best=s;bk=l.n+' k'+kk+' '+rects.filter(q=>Math.min(r.right,q[2])>Math.max(r.left,q[0])&&Math.min(r.bottom,q[3])>Math.max(r.top,q[1])).slice(0,3).map(q=>Math.round(q[0])+'/'+Math.round(q[1])+'/'+Math.round(q[2]-q[0])).join(' ')}}
  if(best>ST.etiq){ST.etiq=Math.min(1,best);ST.etiqK=bk.slice(0,160);ST.etiqT=performance.now()}
 }

 /* ------------------------------------------------------------------ placement */
 const V=(x,y,z)=>new THREE.Vector3(x,y,z);
 function camPos(){return H.T3().camera.position}
 function versCam(pos,d){const c=camPos(),vx=c.x-pos.x,vz=c.z-pos.z,l=Math.hypot(vx,vz)||1;return{x:pos.x+vx/l*d,y:pos.y||0,z:pos.z+vz/l*d}}
 // repère de l'écran en monde : droite et haut de l'écran
 function ecran(){const e=H.T3().camera.matrixWorld.elements;return{r:[e[0],e[1],e[2]],h:[e[4],e[5],e[6]]}}
 const sol=u=>{const p=H.upos(u);return V(p.x,0,p.z)};
 // point au sol DERRIÈRE une unité (vu de la caméra), à d m, décalé de lat m vers la droite de l'écran
 function derriere(u,d=1,lat=0){const S=sol(u),B=versCam(S,-d),E=ecran(),l=Math.hypot(E.r[0],E.r[2])||1;return V(B.x+E.r[0]/l*lat,0,B.z+E.r[2]/l*lat)}
 // rang d'une unité vu de la caméra : 0 = devant (son étiquette est SOUS elle à l'écran), 1 = derrière (étiquette AU-DESSUS)
 function rang(u){try{const G=H.G(),c=camPos(),P=H.upos(u),d=Math.hypot(P.x-c.x,P.z-c.z);const l=(G.units||[]).filter(x=>x.team===u.team&&x.m);
  const ds=l.map(x=>{const q=H.upos(x);return Math.hypot(q.x-c.x,q.z-c.z)});const mn=Math.min(...ds),mx=Math.max(...ds);return mx-mn<1.5?0:(d>(mn+mx)/2?1:0)}catch(e){return 0}}
 // point au sol du côté SANS étiquette d'une unité, à d m (derrière pour le rang de devant, devant pour celui de derrière), décalé de lat m
 function fond(u,d=1,lat=0){return rang(u)?derriere(u,-d*.7,lat):derriere(u,d,lat)}
 // point au sol sur le côté d'une unité (s = -1 gauche de l'écran, 1 droite), à d m, un peu en retrait
 function lateral(u,s=1,d=1.4,recul=.3){return derriere(u,recul,s*d)}
 // hauteur maximale sûre au-dessus d'une unité (son étiquette est posée vers 3,45 × sa taille)
 const plafond=u=>2.5*((u&&u.m&&u.m.size)||1);
 function zone(fs){if(!fs||!fs.length)return null;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;fs.forEach(x=>{const p=H.upos(x);x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z)});
  return{cx:(x0+x1)/2,cz:(z0+z1)/2,rx:Math.max(2.2,(x1-x0)/2+1.6),rz:Math.max(2.2,(z1-z0)/2+1.6)}}
 const corps=(u,h=1)=>H.wp(u,h);
 const gueule=u=>H.mouthP(u);
 const cibles=(u,t,ab)=>ab&&ab.t==='enemy'&&t&&!t.dead?[t]:H.foes(u);
 const pt=a=>typeof a==='function'?a():a;
 const base=(o,def)=>({pal:o.pal===undefined?(def===undefined?PAL:palN(def)):palN(o.pal),li:o.li===undefined?1:o.li,gl:o.gl===undefined?0:o.gl,lc:o.lc===undefined?.25:o.lc,reel:o.reel,retire:o.retire,age:o.age||0,opt:o.opt});

 /* ------------------------------------------------------------------ fumée, brume, suie */
 // une volute de fumée qui monte, grossit et s'enroule : o.taille, o.life, o.vx/vy/vz, o.rot, o.grandit
 function volute(pos,o={}){const ts=o.taille||1;
  return add(Object.assign(base(o),{k:0,x:pos.x,y:pos.y||0,z:pos.z,vx:o.vx||0,vy:o.vy===undefined?.6:o.vy,vz:o.vz||0,drag:o.drag===undefined?1.2:o.drag,w:ts,h:ts,gw:(o.grandit===undefined?.7:o.grandit)*ts,gh:(o.grandit===undefined?.7:o.grandit)*ts,
   an:R(0,6.283),rot:o.rot===undefined?R(-1.2,1.2):o.rot,life:(o.life||900)*R(.85,1.15),fin:o.fin||.12,fout:o.fout===undefined?.5:o.fout,a:o.a||1}))}
 // n volutes qui partent en étoile et montent : o.sp, o.up, o.taille, o.life, o.etale, o.etal (ms), o.vx/vz (poussée commune)
 function fumee(pos,n=6,o={}){n=nb(n);const r=[],sp=o.sp===undefined?1.4:o.sp;
  for(let i=0;i<n;i++){const a=ang(o),e=R(.3,1);r.push(volute({x:pos.x+rs()*(o.etale||.4),y:(pos.y||0)+rs()*.3,z:pos.z+rs()*(o.etale||.4)},Object.assign({},o,{
   vx:Math.cos(a)*sp*e+(o.vx||0),vz:Math.sin(a)*sp*e+(o.vz||0),vy:R(.4,1)*(o.up===undefined?1.2:o.up),taille:(o.taille||1)*R(.75,1.2),age:-R(0,o.etal||0),opt:i>1?1:0})))}
  return r}
 // traînée de fumée qui suit un point (fonction) pendant dur ms : o.cad (ms entre deux volutes), o.taille
 function trainee(fn,dur,o={}){let lt=0;return add({k:-1,life:dur,f:()=>{const now=performance.now();if(now-lt<(LOW()?(o.cad||45)*2:(o.cad||45)))return;lt=now;const P=pt(fn);if(!P)return;
  volute({x:P.x+rs()*.15,y:P.y+rs()*.15,z:P.z+rs()*.15},Object.assign({},o,{opt:1,vy:o.vy===undefined?.3:o.vy,taille:(o.taille||.6)*R(.8,1.2),life:o.life||520,grandit:o.grandit===undefined?.9:o.grandit}))}})}
 // nappe de brume au sol (rayon r ≤ 2,6) : o.vite (ms d'extension), o.life, o.a
 function brume(pos,r=1.6,o={}){r=Math.min(2.6,r);return add(Object.assign(base(o),{k:1,x:pos.x,y:.05,z:pos.z,w:r*2,h:r*2*R(.85,1),pousse:o.vite||380,life:o.life||1200,fin:.03,fout:o.fout===undefined?.4:o.fout,a:o.a||1}))}
 // flocons de suie (o.braise : cendre à bords rougeoyants) : o.sp, o.up, o.grav, o.taille, o.life, o.etale
 function suie(pos,n=8,o={}){n=nb(n);const r=[],sp=o.sp===undefined?2:o.sp;
  for(let i=0;i<n;i++){const a=ang(o),e=R(.3,1),s=R(.12,.24)*(o.taille||1);r.push(add(Object.assign(base(o),{k:2,gr:o.braise?1:0,x:pos.x+rs()*(o.etale||.2),y:pos.y||0,z:pos.z+rs()*(o.etale||.2),
   vx:Math.cos(a)*sp*e+(o.vx||0),vy:R(.4,1.2)*(o.up===undefined?sp*.8:o.up),vz:Math.sin(a)*sp*e+(o.vz||0),up:-(o.grav===undefined?2.2:o.grav),drag:o.drag===undefined?1.4:o.drag,sway:o.sway===undefined?.8:o.sway,
   w:s,h:s,an:R(0,6.283),rot:R(-6,6),flip:R(3,8),life:(o.life||900)*R(.8,1.2),age:-R(0,o.etal||0),fin:.05,fout:.4,a:1,opt:i>2?1:0,sol:1})))}
  return r}

 /* ------------------------------------------------------------------ poison */
 // bulles qui montent et éclatent : o.sp, o.vy, o.taille, o.life, o.etale
 function bulles(pos,n=6,o={}){n=nb(n);const r=[],sp=o.sp===undefined?.6:o.sp;
  for(let i=0;i<n;i++){const a=ang(o),s=R(.16,.32)*(o.taille||1);r.push(add(Object.assign(base(o,'poison'),{k:3,x:pos.x+rs()*(o.etale||.6),y:(pos.y||0)+R(0,.3),z:pos.z+rs()*(o.etale||.6),
   vx:Math.cos(a)*sp,vz:Math.sin(a)*sp,vy:R(.5,1.2)*(o.vy||1),drag:.8,sway:.5,w:s,h:s,croit:120,life:(o.life||900)*R(.7,1.2),age:-R(0,o.etal||0),fin:.05,fout:.12,a:1,opt:i>2?1:0,
   f:null})))}
  return r}
 // gouttes toxiques qui giclent et retombent (étirées) : o.sp, o.up, o.grav, o.taille, o.life, o.vx/vz
 function gouttes(pos,n=6,o={}){n=nb(n);const r=[],sp=o.sp===undefined?3:o.sp,ts=o.taille||1;
  for(let i=0;i<n;i++){const a=ang(o),e=R(.3,1),vx=Math.cos(a)*sp*e+(o.vx||0),vz=Math.sin(a)*sp*e+(o.vz||0),vy=R(.6,1.3)*(o.up===undefined?sp:o.up);
   r.push(add(Object.assign(base(o,'venin'),{k:3,gr:1,x:pos.x,y:pos.y,z:pos.z,vx,vy,vz,dx:vx,dy:vy,dz:vz,up:-(o.grav===undefined?12:o.grav),drag:.5,w:.16*ts,h:.34*ts,life:(o.life||600)*R(.8,1.2),fin:.03,fout:.4,a:1,opt:i>1?1:0,sol:1})))}
  return r}

 /* ------------------------------------------------------------------ os */
 const TAILLES={0:[1,1],2:[.2,.2],3:[.3,.3],4:[.34,1],5:[.9,1],10:[.8,1],11:[1,1],15:[.5,.62],16:[.42,1],12:[1,1],13:[.6,.6],17:[1,.62],21:[.4,.4]};
 // une forme qui flotte (k, gr) : o.taille, o.an, o.rot, o.life, o.vx/vy/vz, o.up (gravité négative = monte), o.flip
 function forme(k,gr,pos,o={}){const ts=o.taille||1,s=TAILLES[k]||[1,1];
  return add(Object.assign(base(o),{k,gr:gr?1:0,x:pos.x,y:pos.y===undefined?1:pos.y,z:pos.z,vx:o.vx||0,vy:o.vy||0,vz:o.vz||0,up:o.up||0,drag:o.drag||0,sway:o.sway||0,w:s[0]*ts,h:s[1]*ts,
   an:o.an===undefined?(o.rot?R(0,6.283):undefined):o.an,rot:o.rot||0,flip:o.flip||0,life:o.life||800,fin:o.fin===undefined?.08:o.fin,fout:o.fout===undefined?.3:o.fout,a:o.a||1,
   rv:o.rv===undefined?1:o.rv,pousse:o.vite,cb:o.cb||0,cz:o.cz||0,cw:o.cw||0,croit:o.croit,sol:o.sol,gw:o.gw||0,gh:o.gh||0,f:o.f||null}))}
 const os=(pos,o={})=>forme(4,0,pos,Object.assign({pal:'os'},o));
 // os qui volent en éclats et retombent en tournoyant : o.sp, o.up, o.grav, o.taille, o.life, o.vx/vz
 function osVolants(pos,n=5,o={}){n=nb(n);const r=[],sp=o.sp===undefined?3:o.sp;
  for(let i=0;i<n;i++){const a=ang(o),e=R(.35,1);r.push(forme(4,0,pos,Object.assign({pal:'os'},o,{vx:Math.cos(a)*sp*e+(o.vx||0),vz:Math.sin(a)*sp*e+(o.vz||0),vy:R(.7,1.3)*(o.up===undefined?sp*1.2:o.up),
   up:-(o.grav===undefined?11:o.grav),drag:.4,taille:(o.taille||.7)*R(.75,1.2),an:R(0,6.283),rot:R(-9,9),life:(o.life||700)*R(.8,1.2),sol:1,opt:i>2?1:0})))}
  return r}
 const crane=(pos,sc=1,o={})=>forme(5,o.yeux===undefined?1:o.yeux,pos,Object.assign({pal:'os',gl:o.yeux===false?0:.8},o,{taille:sc}));
 // côte qui sort du sol (posée) : o.haut, o.larg, o.courbe (-1..1), o.dir, o.vite, o.life
 function cote(pos,o={}){const h=o.haut||2,d=o.dir||[0,1,0];
  return add(Object.assign(base(o,'os'),{k:6,x:pos.x,y:0,z:pos.z,dx:d[0],dy:d[1],dz:d[2],w:o.larg||h*.5,h,pousse:o.vite||260,cb:o.courbe===undefined?.6:o.courbe,life:o.life||900,fin:.01,fout:o.fout===undefined?.3:o.fout,a:1}))}
 // cage de côtes autour d'une unité, seulement DERRIÈRE et sur les CÔTÉS (jamais côté caméra) ; pointes courbées vers elle
 function cage(u,o={}){const S=sol(u),r=o.r||1.5,n=LOW()?Math.max(3,Math.ceil((o.n||6)*.6)):(o.n||6),res=[],E=ecran(),l=Math.hypot(E.r[0],E.r[2])||1,rx=E.r[0]/l,rz=E.r[2]/l;
  const c=camPos(),bx=S.x-c.x,bz=S.z-c.z,bl=Math.hypot(bx,bz)||1,fx=bx/bl,fz=bz/bl;   // f = vers l'arrière
  for(let i=0;i<n;i++){const t=n>1?i/(n-1):.5,ang=(-1+2*t)*(o.ouverture||1.75);   // de -100° à +100° autour de l'arrière
   const ca=Math.cos(ang),sa=Math.sin(ang),dx=fx*ca+rx*sa,dz=fz*ca+rz*sa,P={x:S.x+dx*r,z:S.z+dz*r},sgn=sa>=0?-1:1;
   res.push(cote(P,Object.assign({},o,{haut:(o.haut||2.1)*(1-.15*Math.abs(sa)),courbe:sgn*(o.courbe===undefined?.75:o.courbe)*Math.max(.35,Math.abs(sa)),age:-Math.abs(i-(n-1)/2)*(o.etal||40)})))}
  return res}
 // griffe qui sort du sol (posée) : o.haut, o.larg, o.courbe, o.dir, o.vite
 function griffe(pos,o={}){const h=o.haut||1.6,d=o.dir||[0,1,0];
  return add(Object.assign(base(o,'griffe'),{k:7,x:pos.x,y:0,z:pos.z,dx:d[0],dy:d[1],dz:d[2],w:o.larg||h*.6,h,pousse:o.vite||180,cb:o.courbe===undefined?R(-.9,.9):o.courbe,life:o.life||800,fin:.01,fout:o.fout===undefined?.3:o.fout,a:1}))}
 // n griffes en arc DERRIÈRE et sur les côtés d'une unité, pointes vers elle
 function griffes(u,n=4,o={}){const S=sol(u),r=o.r||1.3,res=[],E=ecran(),l=Math.hypot(E.r[0],E.r[2])||1,rx=E.r[0]/l,rz=E.r[2]/l;n=LOW()?Math.max(2,Math.ceil(n*.6)):n;
  const c=camPos(),bx=S.x-c.x,bz=S.z-c.z,bl=Math.hypot(bx,bz)||1,fx=bx/bl,fz=bz/bl;
  for(let i=0;i<n;i++){const t=n>1?i/(n-1):.5,ang=(-1+2*t)*(o.ouverture||1.6),ca=Math.cos(ang),sa=Math.sin(ang);
   res.push(griffe({x:S.x+(fx*ca+rx*sa)*r,z:S.z+(fz*ca+rz*sa)*r},Object.assign({},o,{haut:(o.haut||1.6)*R(.85,1.15),courbe:(sa>=0?-1:1)*R(.5,.95),age:-R(0,o.etal||60)})))}
  return res}
 // griffure : trois entailles brûlantes en travers (vignette face caméra), tracées en o.vite ms ; o.an (inclinaison)
 function griffure(pos,sc=1,o={}){return add(Object.assign(base(o,'griffe'),{k:7,gr:1,x:pos.x,y:pos.y,z:pos.z,w:1.9*sc,h:1.9*sc,an:o.an===undefined?-.45:o.an,rot:0,pousse:o.vite||110,reel:o.reel===undefined?1:o.reel,life:o.life||420,fin:.01,fout:o.fout===undefined?.5:o.fout,a:1,gl:o.gl===undefined?.6:o.gl}))}
 // main d'ombre qui sort du sol (posée) : o.haut, o.larg, o.vite (montée), o.ferme (ms au bout desquels elle se serre ; 0 = reste ouverte), o.gauche
 function main(pos,o={}){const h=o.haut||2,d=o.dir||[0,1,0],fe=o.ferme===undefined?0:o.ferme,dur=o.serre||160;
  return add(Object.assign(base(o,'griffe'),{k:8,x:pos.x,y:0,z:pos.z,dx:d[0],dy:d[1],dz:d[2],w:o.larg||h*.92,h,pousse:o.vite||300,cz:o.gauche?1:0,cb:0,life:o.life||1000,fin:.01,fout:o.fout===undefined?.3:o.fout,a:1,
   f:fe?(p)=>{const tt=p.reel?performance.now()-p.t0:p.age;p.cb=Math.max(0,Math.min(1,(tt-fe)/dur))}:null}))}
 // tentacule (posé) : o.haut, o.larg, o.courbe, o.vite ; chaîne de a à b (points ou fonctions) pendant dur ms : o.larg, o.vite (déroulé)
 function tentacule(pos,o={}){const h=o.haut||2,d=o.dir||[0,1,0];
  return add(Object.assign(base(o,'vide'),{k:9,x:pos.x,y:0,z:pos.z,dx:d[0],dy:d[1],dz:d[2],w:o.larg||h*.42,h,pousse:o.vite||300,cb:o.courbe===undefined?R(-.7,.7):o.courbe,life:o.life||900,fin:.01,fout:o.fout===undefined?.3:o.fout,a:1}))}
 function chaine(a,b,dur,o={}){const larg=o.larg||.34;
  return add(Object.assign(base(o,'vide'),{k:9,gr:1,w:larg,h:1,life:dur,fin:.02,fout:o.fout===undefined?.2:o.fout,a:1,pousse:o.vite||dur*.4,
   f:(p)=>{const A=pt(a),B=pt(b);p.x=A.x;p.y=A.y;p.z=A.z;p.dx=B.x-A.x;p.dy=B.y-A.y;p.dz=B.z-A.z;p.h=Math.max(.3,Math.hypot(p.dx,p.dy,p.dz))}}))}

 /* ------------------------------------------------------------------ esprits, nuit, vide, miroirs, plumes, yeux */
 const spectre=(pos,sc=1,o={})=>forme(10,0,pos,Object.assign({pal:'spectre',sway:.4},o,{taille:sc*1.2}));
 const lame=(pos,sc=1,o={})=>forme(11,0,pos,Object.assign({pal:'nuit',gl:.4},o,{taille:sc}));
 const dague=(pos,sc=1,o={})=>forme(11,1,pos,Object.assign({pal:'griffe'},o,{taille:sc}));
 const lune=(pos,sc=1,o={})=>forme(12,o.eclipse?1:0,pos,Object.assign({pal:'lune',rv:o.phase===undefined?1:o.phase,gl:.5,li:.5},o,{taille:sc}));
 function etoiles(pos,n=6,o={}){n=nb(n);const r=[],sp=o.sp===undefined?1.5:o.sp;
  for(let i=0;i<n;i++){const a=ang(o),e=R(.3,1);r.push(forme(13,0,{x:pos.x+rs()*(o.etale||.5),y:(pos.y||1)+rs()*(o.etale||.5),z:pos.z+rs()*(o.etale||.5)},Object.assign({pal:'nuit',gl:.5},o,{
   vx:Math.cos(a)*sp*e,vy:R(-.3,.6)*sp,vz:Math.sin(a)*sp*e,drag:1.5,taille:(o.taille||1)*R(.6,1.2),an:R(0,6.283),rot:R(-2,2),life:(o.life||800)*R(.8,1.2),age:-R(0,o.etal||0),opt:i>2?1:0})))}
  return r}
 // faille du vide verticale (posée) : o.haut, o.larg, o.vite (ouverture), o.life
 function faille(pos,o={}){const h=o.haut||2.4,d=o.dir||[0,1,0];
  return add(Object.assign(base(o,'vide'),{k:14,x:pos.x,y:pos.y||0,z:pos.z,dx:d[0],dy:d[1],dz:d[2],w:o.larg||h*.7,h,pousse:o.vite||260,life:o.life||900,fin:.01,fout:o.fout===undefined?.3:o.fout,a:1,gl:o.gl===undefined?.6:o.gl}))}
 const miroir=(pos,sc=1,o={})=>forme(15,0,pos,Object.assign({pal:'miroir',gl:.3},o,{taille:sc}));
 function miroirs(pos,n=6,o={}){n=nb(n);const r=[],sp=o.sp===undefined?3:o.sp;
  for(let i=0;i<n;i++){const a=ang(o),e=R(.35,1);r.push(miroir(pos,(o.taille||.8)*R(.7,1.2),Object.assign({},o,{vx:Math.cos(a)*sp*e+(o.vx||0),vz:Math.sin(a)*sp*e+(o.vz||0),vy:R(.6,1.3)*(o.up===undefined?sp:o.up),
   up:-(o.grav===undefined?9:o.grav),drag:.5,an:R(0,6.283),rot:R(-7,7),flip:R(3,7),life:(o.life||700)*R(.8,1.2),sol:1,opt:i>2?1:0})))}
  return r}
 function plumes(pos,n=6,o={}){n=nb(n);const r=[],sp=o.sp===undefined?2:o.sp;
  for(let i=0;i<n;i++){const a=ang(o),e=R(.3,1);r.push(forme(16,0,{x:pos.x,y:pos.y||1,z:pos.z},Object.assign({pal:'plume'},o,{vx:Math.cos(a)*sp*e+(o.vx||0),vz:Math.sin(a)*sp*e+(o.vz||0),vy:R(.4,1.1)*(o.up===undefined?sp:o.up),
   up:-(o.grav===undefined?2:o.grav),drag:2,sway:1.4,taille:(o.taille||.7)*R(.8,1.2),an:R(0,6.283),rot:R(-4,4),flip:R(3,6),life:(o.life||1000)*R(.8,1.2),age:-R(0,o.etal||0),sol:1,opt:i>2?1:0})))}
  return r}
 // œil qui s'ouvre (o.ouvre ms), regarde (o.regard -1..1), se referme (o.ferme : ms avant la fin)
 function oeil(pos,sc=1,o={}){const ou=o.ouvre||220,fe=o.ferme===undefined?160:o.ferme;
  return forme(17,0,pos,Object.assign({pal:'nuit',gl:.6},o,{taille:sc,rv:0,cw:o.regard||0,
   f:(p)=>{const tt=p.reel?performance.now()-p.t0:p.age;const fin=p.life-p.age;p.rv=Math.min(eo(tt/ou),fe>0?Math.max(0,Math.min(1,fin/fe)):1)}}))}
 // cercle runique au sol (rayon ≤ 2,2) qui se trace en o.vite ms ; o.tourne (rad/s)
 function runes(pos,r=1.6,o={}){r=Math.min(2.2,r);const p=add(Object.assign(base(o,'runes'),{k:18,x:pos.x,y:.06,z:pos.z,w:r*2,h:r*2,pousse:o.vite||420,life:o.life||1200,fin:.02,fout:o.fout===undefined?.35:o.fout,a:o.a||1,gl:o.gl===undefined?.6:o.gl,dx:1,dz:0,dy:0}));
  if(p&&o.tourne){const a0=R(0,6.283);p.f=(q)=>{const a=a0+q.age/1000*o.tourne;q.dx=Math.cos(a);q.dz=Math.sin(a);q.dy=0;const tt=q.reel?performance.now()-q.t0:q.age;q.rv=eo(tt/(o.vite||420));if(q.retire){const rest=q.life-q.age;if(rest<q.retire)q.rv*=Math.max(0,rest/q.retire)}}}
  return p}
 // onde au sol de r0 à r1 (r1 ≤ 2,2) ; o.doux (anneau clair de soin)
 function onde(pos,r0=.4,r1=2,o={}){r1=Math.min(2.2,r1);r0=Math.min(r0,r1);
  return add(Object.assign(base(o,o.doux?'ame':'fumee'),{k:19,gr:o.doux?1:0,x:pos.x,y:.07,z:pos.z,w:r0*2.5,h:r0*2.5,life:o.life||650,fin:.05,fout:.55,a:o.a||1,
   f:(p,ph)=>{const r=r0+(r1-r0)*(1-Math.pow(1-ph,2.2));p.w=p.h=r*2.5}}))}
 // voile protecteur (dôme posé) qui grandit lentement : soin / bouclier, jamais une attaque
 function voile(pos,r=1.5,o={}){return add(Object.assign(base(o,'ame'),{k:20,x:pos.x,y:pos.y||0,z:pos.z,dx:0,dy:1,dz:0,w:r*2,h:r,pousse:o.vite||500,life:o.life||1200,fin:.02,fout:o.fout===undefined?.35:o.fout,a:o.a||.9}))}
 // lueurs douces qui montent lentement (soin, bonus)
 function lueurs(pos,n=6,o={}){n=nb(n);const r=[];
  for(let i=0;i<n;i++){const s=R(.18,.32)*(o.taille||1);r.push(add(Object.assign(base(o,'ame'),{k:21,x:pos.x+rs()*(o.etale||1),y:(pos.y||0)+R(0,.5),z:pos.z+rs()*(o.etale||1),vy:R(.4,.9)*(o.vy||1),vx:rs()*.3,vz:rs()*.3,sway:.5,w:s,h:s,
   life:R(900,1400)*(o.vie||1),age:-R(0,o.etal||0),fin:.25,fout:.45,a:.95,opt:1})))}
  return r}
 // feu follet posé (o.vx.. pour le lancer) ; utilisé aussi par tir(...,{forme:'follet'})
 const follet=(pos,sc=1,o={})=>forme(21,1,pos,Object.assign({pal:'spectre',gl:.6},o,{taille:sc}));

 /* ------------------------------------------------------------------ tirs, orbites, impacts */
 const FORMES={os:[4,0,'os'],crane:[5,1,'os'],spectre:[10,0,'spectre'],lame:[11,0,'nuit'],dague:[11,1,'griffe'],etoile:[13,0,'nuit'],miroir:[15,0,'miroir'],plume:[16,0,'plume'],
  follet:[21,1,'spectre'],bulle:[3,0,'poison'],suie:[2,0,'suie'],braise:[2,1,'cendre'],volute:[0,0,'fumee'],oeil:[17,0,'nuit'],lune:[12,0,'lune'],eclipse:[12,1,'vide']};
 // projectile de a vers b (points ou fonctions) en dur ms : o.forme, o.sc, o.arc, o.rot, o.oriente (pointe dans le sens du vol),
 // o.trainee 'fumee'|'suie'|'lueur'|'plumes'|false, o.pendant(p,forme) ; résout à l'arrivée (la forme s'éteint)
 async function tir(a,b,dur,o={}){
  const g=H.G(),F=FORMES[o.forme||'os']||FORMES.os,sc=o.sc||1,arc=o.arc===undefined?.5:o.arc,ease=o.ease||H.lin;let lt=0;
  const s=TAILLES[F[0]]||[1,1];const pal=o.pal===undefined?F[2]:o.pal;
  const e=add(Object.assign(base(o,pal),{k:F[0],gr:F[1],x:pt(a).x,y:pt(a).y,z:pt(a).z,w:s[0]*sc,h:s[1]*sc,an:o.oriente?undefined:0,rot:o.oriente?0:(o.rot===undefined?9:o.rot),life:1e7,fin:0,fout:0,a:1,g,rv:1,gl:o.gl===undefined?.3:o.gl}));
  try{await H.tw(dur,p=>{if(!e)return;const A=pt(a),B=pt(b);const x=A.x+(B.x-A.x)*p,y=A.y+(B.y-A.y)*p+Math.sin(p*Math.PI)*arc,z=A.z+(B.z-A.z)*p;
    if(o.oriente){e.dx=x-e.x;e.dy=y-e.y;e.dz=z-e.z;if(!(e.dx||e.dy||e.dz)){e.dx=B.x-A.x;e.dy=B.y-A.y;e.dz=B.z-A.z}}
    e.x=x;e.y=y;e.z=z;
    const now=performance.now();if(o.trainee!==false&&now-lt>=(LOW()?70:35)){lt=now;const P={x,y,z},tr=o.trainee||'fumee';
     if(tr==='fumee')volute(P,{opt:1,pal:o.palTrainee===undefined?'fumee':o.palTrainee,taille:.45*sc,vy:.2,life:420,grandit:.8,li:.6});
     else if(tr==='suie')suie(P,1,{opt:1,pal:o.palTrainee===undefined?'suie':o.palTrainee,sp:.6,up:.4,taille:.8,life:450});
     else if(tr==='plumes')plumes(P,1,{opt:1,sp:.6,up:.3,life:600,taille:.5});
     else add(Object.assign(base({},o.palTrainee===undefined?pal:o.palTrainee),{opt:1,k:21,x:x+rs()*.15,y:y+rs()*.15,z:z+rs()*.15,vx:rs()*.5,vy:R(-.1,.3),vz:rs()*.5,w:.26*sc,h:.26*sc,life:R(300,450),fin:.05,fout:.6,a:.9,g}))}
    if(o.pendant)o.pendant(p,e)},ease)}
  finally{if(e)e.life=e.age+1}
  return e;
 }
 // objets qui tournent autour de c (point ou fonction) en montant : o.forme (comme tir), o.r0, o.in, o.rise, o.tours, o.taille
 function orbite(c,n,dur,o={}){const g=H.G(),C=()=>pt(c),res=[];n=nb(n);const F=FORMES[o.forme||'os']||FORMES.os,s=TAILLES[F[0]]||[1,1],ts=o.taille||1;
  for(let i=0;i<n;i++){const a0=i/n*6.283;
   res.push(add(Object.assign(base(o,F[2]),{k:F[0],gr:F[1],w:s[0]*ts,h:s[1]*ts,life:dur,fin:.08,fout:.05,a:1,g,an:F[0]===10?undefined:R(0,6),rot:F[0]===10?0:R(3,7),flip:F[0]===16?R(3,6):0,rv:1,gl:o.gl===undefined?.3:o.gl,
    f:(p,ph)=>{const P=C(),a=ph*(o.tours||2)*6.283+a0,r=(o.r0||2.6)*(1-ph*(o.in===undefined?.6:o.in));p.x=P.x+Math.cos(a)*r;p.z=P.z+Math.sin(a)*r;p.y=P.y+(o.rise||1.2)*ph+Math.sin(a*2+i)*.2}})))}
  return res}
 // impact prêt à l'emploi, légèrement avancé vers la caméra : o.type 'fumee' | 'os' | 'poison' | 'nuit' | 'vide' | 'miroir' | 'esprit'
 function impact(pos0,sc=1,o={}){
  const ty=o.type||'fumee',pos=versCam(pos0,.3*sc),y=Math.max(.6,pos0.y||1),P={x:pos.x,y,z:pos.z};
  if(ty==='fumee'){fumee(P,n2(3,5),{sp:1.6*sc,up:.8,taille:.8*sc,life:650,pal:o.pal});suie(P,n2(3,6),{sp:3*sc,up:2.5,taille:sc,pal:o.palSuie});onde(pos,.3*sc,1.6*sc,{life:500,pal:o.pal})}
  else if(ty==='os'){osVolants(P,n2(2,4),{sp:3*sc,up:3.5,taille:.55*sc,pal:o.pal});suie(P,n2(2,4),{sp:2.4*sc,pal:'cendre'});onde(pos,.3*sc,1.5*sc,{life:520,pal:o.palOnde===undefined?'osSombre':o.palOnde})}
  else if(ty==='poison'){gouttes(P,n2(3,6),{sp:2.6*sc,up:3,taille:sc,pal:o.pal});bulles(P,n2(2,4),{taille:sc,pal:o.palBulle});fumee(P,n2(1,2),{sp:.8,up:.5,taille:.7*sc,pal:'poison',life:600})}
  else if(ty==='nuit'){etoiles(P,n2(3,6),{sp:2.4*sc,taille:.8*sc,life:550,pal:o.pal});fumee(P,n2(1,3),{sp:1.2,up:.6,taille:.7*sc,pal:'nuit',life:550})}
  else if(ty==='vide'){etoiles(P,n2(3,5),{sp:2*sc,taille:.7*sc,life:500,pal:o.pal===undefined?'vide':o.pal});fumee(P,n2(2,3),{sp:1.2,up:.5,taille:.8*sc,pal:'vide',life:560});onde(pos,.3*sc,1.6*sc,{life:480,pal:'vide'})}
  else if(ty==='miroir'){miroirs(P,n2(3,6),{sp:3.4*sc,taille:.7*sc,pal:o.pal})}
  else{follet(P,.9*sc,{vy:1.4,life:520,pal:o.pal});lueurs(P,n2(2,4),{pal:o.pal===undefined?'spectre':o.pal,etale:.5});onde(pos,.3*sc,1.5*sc,{life:500,pal:'spectre'})}
 }
 function emettre(dur,fn){return add({k:-1,life:dur,f:(p,ph,s)=>fn(ph,s,p)})}

 /* ------------------------------------------------------------------ volumes doux, sol, lumière, particules fines */
 // nuage de fumée douce (k:23) : n bouffées autour de pos ; o.sp (étalement), o.up, o.taille, o.grandit, o.life, o.etale, o.etaleY,
 // o.etal (ms de décalage des départs), o.vx/vz (poussée commune), o.drag, o.pal, o.gl (lueur de l'accent dans la fumée), o.a
 function nuage(pos,n=8,o={}){n=nb(n);const r=[],sp=o.sp===undefined?.8:o.sp,ts=o.taille||1.2,gd=o.grandit===undefined?.6:o.grandit;
  for(let i=0;i<n;i++){const a=ang(o),e=R(.25,1),s=ts*R(.7,1.25);r.push(add(Object.assign(base(o,'fumee'),{k:23,x:pos.x+Math.cos(a)*(o.etale===undefined?.4:o.etale)*e,y:(pos.y||0)+rs()*(o.etaleY===undefined?.3:o.etaleY),z:pos.z+Math.sin(a)*(o.etale===undefined?.4:o.etale)*e,
   vx:Math.cos(a)*sp*e+(o.vx||0),vy:R(.5,1)*(o.up===undefined?.5:o.up),vz:Math.sin(a)*sp*e+(o.vz||0),drag:o.drag===undefined?1.3:o.drag,w:s,h:s,gw:gd*s,gh:gd*s,
   an:R(0,6.283),rot:R(-.7,.7),life:(o.life||1000)*R(.8,1.2),age:-R(0,o.etal||0),fin:o.fin||.15,fout:o.fout===undefined?.45:o.fout,a:o.a||.95,opt:i>1?1:0})))}
  return r.filter(Boolean)}
 // traînée de fumée douce qui suit un point (ou une fonction) pendant dur ms : o.cad (ms), o.taille, o.life, o.up, o.pal, o.gl
 function traineeDouce(fn,dur,o={}){let lt=0;return add({k:-1,life:dur,f:(q)=>{if(q.retire)return;const now=performance.now(),cad=(o.cad||40)*((LOW()||TEL())?2.2:1);if(now-lt<cad)return;lt=now;const P=pt(fn);if(!P)return;
  nuage(P,1,Object.assign({etale:.12,sp:.15,up:o.up===undefined?.35:o.up,taille:o.taille||.7,life:o.life||600,grandit:o.grandit===undefined?1:o.grandit},o,{opt:1}))}})}
 // tache au sol qui s'étend (k:26, rayon ≤ 2,4) : o.vite, o.life, o.fissures (fissures qui luisent de l'accent), o.gl, o.pal, o.a
 function tache(pos,r=1.4,o={}){r=Math.min(2.4,r);return add(Object.assign(base(o,'fumee'),{k:26,gr:o.fissures?1:0,x:pos.x,y:.035+(o.y||0),z:pos.z,w:r*2,h:r*2,pousse:o.vite||300,life:o.life||1200,fin:.02,fout:o.fout===undefined?.35:o.fout,a:o.a||1,gl:o.gl===undefined?.8:o.gl,dx:R(-1,1),dz:R(-1,1),dy:0}))}
 // ombre de contact sous un objet posé (k:22)
 function ombreSol(pos,r=.8,o={}){return add(Object.assign(base(o,'fumee'),{k:22,x:pos.x,y:.03,z:pos.z,w:r*2,h:r*2*.8,life:o.life||900,fin:.1,fout:o.fout===undefined?.3:o.fout,a:o.a||1,dx:1,dz:0,dy:0,croit:o.croit||120,age:o.age||0}))}
 // halo additif (k:24) ; pos peut être une fonction (le halo la suit) ; o.etoile (rayons), o.life, o.puls
 function halo(pos,sc=1,o={}){const P0=pt(pos)||{x:0,y:0,z:0};const p=add(Object.assign(base(o,'fumee'),{k:24,gr:o.etoile?1:0,x:P0.x,y:P0.y,z:P0.z,w:sc,h:sc,life:o.life||500,fin:o.fin===undefined?.12:o.fin,fout:o.fout===undefined?.5:o.fout,a:o.a||1}));
  if(p&&(typeof pos==='function'||o.puls)){p.f=(q)=>{if(typeof pos==='function'){const P=pos();if(P){q.x=P.x;q.y=P.y;q.z=P.z}}if(o.puls)q.a=(o.a||1)*(.7+.3*Math.sin(q.age*.02+q.sd*9))}}
  return p}
 // éclair coloré bref sur la cible (jamais plein écran) : halo + étoile, éteints en o.life ms (temps réel)
 function eclair(pos,sc=1.6,o={}){return[halo(pos,sc*1.6,Object.assign({life:180,fin:.02,fout:.7,reel:1},o)),halo(pos,sc*2.2,Object.assign({etoile:1,life:220,fin:.02,fout:.75,reel:1},o))]}
 // étincelles / braises froides (k:25) : o.sp, o.up, o.grav, o.taille, o.life, o.etale, o.vx/vz, o.drag
 function etincelles(pos,n=10,o={}){n=nb(n);const r=[],sp=o.sp===undefined?4:o.sp,ts=o.taille||1;
  for(let i=0;i<n;i++){const a=ang(o),e=R(.3,1),el=R(-.2,1);r.push(add(Object.assign(base(o,'fumee'),{k:25,gr:o.braise?1:0,x:pos.x+rs()*(o.etale||.15),y:(pos.y||0)+rs()*(o.etale||.15),z:pos.z+rs()*(o.etale||.15),
   vx:Math.cos(a)*sp*e+(o.vx||0),vy:(o.up===undefined?sp*.8:o.up)*R(.3,1.1)+el,vz:Math.sin(a)*sp*e+(o.vz||0),up:-(o.grav===undefined?6:o.grav),drag:o.drag===undefined?1.6:o.drag,
   w:.09*ts,h:.6*ts,life:(o.life||520)*R(.6,1.3),age:-R(0,o.etal||0),fin:.02,fout:.5,a:1,opt:i>2?1:0,sol:1})))}
  return r.filter(Boolean)}

 /* ------------------------------------------------------------------ objets composés en volume */
 const _mb=window.THREE?new THREE.Matrix4():null,_vx=window.THREE?new THREE.Vector3():null,_vz=window.THREE?new THREE.Vector3():null;
 // repère : axe +y de l'objet selon dy, axe +x tourné vers xw (côté où se recourbent pointes, griffes et doigts)
 function axes(q,dy,xw){_d.set(dy.x,dy.y,dy.z);if(_d.lengthSq()<1e-10)_d.set(0,1,0);_d.normalize();_vx.set(xw.x,xw.y||0,xw.z);_vx.addScaledVector(_d,-_vx.dot(_d));
  if(_vx.lengthSq()<1e-8){_vx.set(1,0,0).addScaledVector(_d,-_d.x);if(_vx.lengthSq()<1e-8)_vx.set(0,0,1)}_vx.normalize();_vz.crossVectors(_vx,_d);_mb.makeBasis(_vx,_d,_vz);q.setFromRotationMatrix(_mb);return q}
 function hdir(a,b){const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;return{x:dx/l,y:0,z:dz/l}}
 // n points au sol en arc DERRIÈRE et sur les côtés d'une unité (jamais côté caméra), à r m ; ouv ≈ 1,6 : de -90° à +90° autour de l'arrière
 function arc(u,n,r=1.4,ouv=1.6){const S=sol(u),E=ecran(),l=Math.hypot(E.r[0],E.r[2])||1,rx=E.r[0]/l,rz=E.r[2]/l,c=camPos(),bx=S.x-c.x,bz=S.z-c.z,bl=Math.hypot(bx,bz)||1,rg=rang(u)?-1:1,fx=bx/bl*rg,fz=bz/bl*rg,res=[];
  for(let i=0;i<n;i++){const t=n>1?i/(n-1):.5,a=(-1+2*t)*ouv,ca=Math.cos(a),sa=Math.sin(a);res.push({x:S.x+(fx*ca+rx*sa)*r,y:0,z:S.z+(fz*ca+rz*sa)*r,s:sa})}
  return res}
 const Q=()=>new THREE.Quaternion(),VV=()=>new THREE.Vector3();
 // range une liste de pièces + pilote
 function pieces(o,sorte,n){const r=[];for(let i=0;i<n;i++)r.push(obj(sorte,{x:0,y:-60,z:0},piece(o)));return r}
 // TIGE le long d'une courbe : courbe(t,tt) -> {x,y,z} (t de 0 à 1, tt = ms) ; n segments ; o.r(t) rayon ; o.vite (pousse, o.rebondit :
 // dépassement) ; o.vers (point : côté où se recourbe la pointe) ; o.pointe {long,larg} ; o.noeuds (boules aux articulations, vertèbres)
 function tige(courbe,n,o={}){o=Object.assign({life:900},o);n=Math.max(2,n|0);const res=[],rf=typeof o.r==='function'?o.r:typeof o.r==='number'?(r=>()=>r)(o.r):(t=>.1*(1-.5*t));
  const segs=pieces(o,'seg',n).filter(Boolean);res.push(...segs);
  const kn=o.noeuds?pieces(o,'orbe',n-1):[];res.push(...kn.filter(Boolean));
  const tip=o.pointe?obj('pointe',{x:0,y:-60,z:0},piece(o,o.pointe.opt||{})):null;if(tip)res.push(tip);
  const xw=o.vers?{x:0,y:0,z:0}:{x:1,y:0,z:0};
  const ctl=add({k:-1,life:o.life||900,age:o.age||0,reel:o.reel,f:(c)=>{
   const tt=o.reel?performance.now()-c.t0:c.age;let gr=o.vite?(o.rebondit?backO(tt/o.vite):eo(tt/o.vite)):1;
   if(c.retire){const rest=c.life-c.age;if(rest<c.retire)gr*=Math.max(0,rest/c.retire)}
   const gm=Math.min(gr,1),ov=Math.max(1,gr);
   for(let i=0;i<segs.length;i++){const sg=segs[i];if(!sg)continue;const t0=i/n*gm,t1=(i+1)/n*gm,P0=courbe(t0,tt),P1=courbe(t1,tt);
    const dx=P1.x-P0.x,dy=P1.y-P0.y,dz=P1.z-P0.z,L=Math.hypot(dx,dy,dz)*ov,r=gm<.02?0:rf((t0+t1)/2);
    if(o.vers){xw.x=o.vers.x-P0.x;xw.z=o.vers.z-P0.z}
    sg.x=P0.x;sg.y=P0.y;sg.z=P0.z;sg.q=sg.q||Q();axes(sg.q,{x:dx,y:dy,z:dz},xw);sg.sx=sg.sz=Math.max(.001,r);sg.sy=Math.max(.001,L);
    const k=kn[i-1];if(k){k.x=P0.x;k.y=P0.y;k.z=P0.z;k.sx=k.sy=k.sz=Math.max(.001,r*1.4)}}
   if(tip){const P0=courbe(Math.max(0,gm-.08),tt),P1=courbe(gm,tt),pq=o.pointe;if(o.vers){xw.x=o.vers.x-P1.x;xw.z=o.vers.z-P1.z}
    tip.x=P1.x;tip.y=P1.y;tip.z=P1.z;tip.q=tip.q||Q();axes(tip.q,{x:P1.x-P0.x,y:P1.y-P0.y,z:P1.z-P0.z},xw);
    const w=gm<.05?0:(pq.larg||rf(1)*2.2)/.21;tip.sx=tip.sz=Math.max(.001,w);tip.sy=Math.max(.001,gm<.05?0:(pq.long||.5))}
  }});
  if(ctl)res.push(ctl);return res}
 const bez=(a,b,c,t)=>{const u=1-t;return{x:u*u*a.x+2*u*t*b.x+t*t*c.x,y:u*u*a.y+2*u*t*b.y+t*t*c.y,z:u*u*a.z+2*u*t*b.z+t*t*c.z}};
 // CÔTE d'os qui jaillit du sol en pos et se recourbe vers o.vers : o.haut, o.epais, o.vite, o.courbe (0..1)
 function cote3(pos,o={}){const h=o.haut||2,v=o.vers||{x:pos.x,z:pos.z+1},F=hdir(pos,v),cb=o.courbe===undefined?.55:o.courbe,e=o.epais||h*.055;
  const A={x:pos.x-F.x*h*.1,y:-.25,z:pos.z-F.z*h*.1},B={x:pos.x-F.x*h*.05,y:h*.8,z:pos.z-F.z*h*.05},C={x:pos.x+F.x*h*cb,y:h*(1-.25*cb),z:pos.z+F.z*h*cb};
  return tige(t=>bez(A,B,C,t),o.n||(LOW()||TEL()?5:7),Object.assign({pal:'os',mat:'os',rimF:.4,vite:260,rebondit:1,r:t=>e*(1.15-.55*t)},o,{vers:v}))}
 // CAGE de côtes DERRIÈRE et sur les côtés d'une unité, qui se referment vers elle : o.n, o.r, o.haut, o.ouverture, o.etal (ms)
 function cage3(u,o={}){const S=sol(u),n=(LOW()||TEL())?Math.max(3,Math.ceil((o.n||6)*.6)):(o.n||6),pts=arc(u,n,o.r||1.5,o.ouverture||1.5),res=[];
  const oc=Object.assign({},o);delete oc.r;delete oc.n;delete oc.ouverture;delete oc.etal;
  pts.forEach((P,i)=>res.push(...cote3(P,Object.assign(oc,{vers:S,haut:(o.haut||2)*(1-.18*Math.abs(P.s)),age:-Math.abs(i-(n-1)/2)*(o.etal||45)}))));return res}
 // GRIFFE en volume qui jaillit du sol en pos, recourbée vers o.vers : o.haut, o.larg, o.vite, o.penche
 function griffe3(pos,o={}){const h=o.haut||1.6,v=o.vers||{x:pos.x,z:pos.z+1},F=hdir(pos,v),pen=o.penche===undefined?.3:o.penche;
  const q=axes(Q(),{x:F.x*pen,y:1,z:F.z*pen},F);
  return obj('pointe',{x:pos.x,y:-.06,z:pos.z},Object.assign({pal:'griffe',mat:'ombre',pousse:o.vite||200,rebondit:1,pop:0,life:900},o,{q,sx:(o.larg||h*.4)/.42,sy:h,sz:(o.larg||h*.4)/.42}))}
 // n griffes en arc DERRIÈRE et sur les côtés d'une unité, recourbées vers elle
 function griffes3(u,n=4,o={}){const S=sol(u);n=(LOW()||TEL())?Math.max(2,Math.ceil(n*.6)):n;return arc(u,n,o.r||1.3,o.ouverture||1.4).map((P,i)=>griffe3(P,Object.assign({},o,{vers:S,haut:(o.haut||1.6)*R(.8,1.15),age:-R(0,o.etal||60)}))).filter(Boolean)}
 // PICS en volume (os, épines, éclats de nuit) qui jaillissent du sol autour de pos (o.r) : comme griffe3 mais droits
 function pics3(pos,n=5,o={}){n=nb(n);const r=[];for(let i=0;i<n;i++){const a=(o.a0||0)+i/n*6.283+R(-.3,.3),d=(o.r||1)*R(.6,1),P={x:pos.x+Math.cos(a)*d,z:pos.z+Math.sin(a)*d};
  r.push(griffe3(P,Object.assign({penche:-.45,haut:(o.haut||1.2)*R(.7,1.2)},o,{vers:{x:P.x+Math.cos(a),z:P.z+Math.sin(a)},age:-R(0,o.etal||80)})))}return r.filter(Boolean)}
 // MAIN à cinq doigts articulés qui sort du sol en pos, paume vers o.vers, monte en o.vite ms (avec dépassement), se referme à
 // o.ferme ms en o.serre ms ; o.haut (≈ 2), o.mat ('ombre' | 'os'), o.pal, o.ongles (griffes au bout, défaut oui), o.gauche, o.penche
 function main3(pos,o={}){const h=o.haut||2,v=o.vers||{x:pos.x,z:pos.z+1},F=hdir(pos,v),Fv=VV().set(F.x,0,F.z),Uv=VV().set(0,1,0),Rv=VV().crossVectors(Uv,Fv).normalize();
  if(o.gauche)Rv.negate();
  o=Object.assign({life:1000},o);const oo=Object.assign({pal:'griffe',mat:'ombre'},o),P1=x=>obj(x,{x:0,y:-60,z:0},piece(oo));
  const bras=P1('seg'),paume=P1('orbe'),LG=[[.25,.18,.14],[.29,.2,.15],[.27,.19,.14],[.21,.15,.12]],SP=[-.19,-.065,.065,.18];
  const doigts=LG.map((L,i)=>({ph:[P1('seg'),P1('seg'),P1('seg')],ongle:o.ongles===false?null:P1('pointe'),L,sp:SP[i]}));
  const pouce={ph:[P1('seg'),P1('seg')],ongle:o.ongles===false?null:P1('pointe')};
  const res=[bras,paume,...doigts.flatMap(d=>[...d.ph,d.ongle]),...pouce.ph,pouce.ongle].filter(Boolean);
  const ou=o.vite||300,fe=o.ferme||0,se=o.serre||180,pen=o.penche===undefined?.3:o.penche;
  const base=VV(),dir=VV(),wr=VV(),a=VV(),fd=VV(),tmp=VV();
  const pose=(s,A,D,L,r)=>{if(!s)return;s.x=A.x;s.y=A.y;s.z=A.z;s.q=s.q||Q();axes(s.q,D,Fv);s.sx=s.sz=Math.max(.001,r);s.sy=Math.max(.001,L)};
  const ongle=(s,A,D,r)=>{if(!s)return;s.x=A.x;s.y=A.y;s.z=A.z;s.q=s.q||Q();axes(s.q,D,Fv);s.sx=s.sz=r/.21*.95;s.sy=h*.16};
  const ctl=add({k:-1,life:o.life||1000,age:o.age||0,reel:o.reel,f:(c)=>{
   const tt=o.reel?performance.now()-c.t0:c.age;let m=backO(tt/ou);if(c.retire){const rest=c.life-c.age;if(rest<c.retire)m*=Math.max(0,rest/c.retire)}
   const cl=fe?Math.max(0,Math.min(1,(tt-fe)/se)):0,ce=cl*cl*(3-2*cl);
   base.set(pos.x-F.x*h*.15,-.3*h-h*.62*(1-m),pos.z-F.z*h*.15);
   dir.copy(Uv).addScaledVector(Fv,pen*(.5+.8*ce)).normalize();
   pose(bras,base,dir,h*.62,h*.095);
   wr.copy(base).addScaledVector(dir,h*.62);
   if(paume){tmp.copy(wr).addScaledVector(dir,h*.11);paume.x=tmp.x;paume.y=tmp.y;paume.z=tmp.z;paume.q=paume.q||Q();axes(paume.q,dir,Rv);paume.sx=h*.165;paume.sy=h*.15;paume.sz=h*.07}
   for(const d of doigts){a.copy(wr).addScaledVector(dir,h*.22).addScaledVector(Rv,d.sp*h);fd.copy(dir).addScaledVector(Rv,d.sp*.7).normalize();
    const an=[.2+.95*ce,.25+1.1*ce,.2+.85*ce];
    for(let j=0;j<3;j++){fd.applyAxisAngle(Rv,an[j]*.85);const L=d.L[j]*h,r=h*(.052-.008*j);pose(d.ph[j],a,fd,L*1.02,r);a.addScaledVector(fd,L)}
    tmp.copy(fd).applyAxisAngle(Rv,.35);ongle(d.ongle,a,tmp,h*.03)}
   a.copy(wr).addScaledVector(dir,h*.08).addScaledVector(Rv,-h*.15);fd.copy(dir).multiplyScalar(.55).addScaledVector(Rv,-.7*(1-.6*ce)).addScaledVector(Fv,.25+.7*ce).normalize();
   for(let j=0;j<2;j++){const L=(j?.15:.2)*h;pose(pouce.ph[j],a,fd,L,h*(.06-.01*j));a.addScaledVector(fd,L);fd.addScaledVector(Rv,.35*ce).normalize()}
   ongle(pouce.ongle,a,fd,h*.034)}});
  if(ctl)res.push(ctl);return res}
 // TENTACULE qui sort du sol en pos et ondule, recourbé vers o.vers : o.haut, o.epais, o.vite, o.ondule (amplitude), o.pointe
 function tentacule3(pos,o={}){const h=o.haut||2,v=o.vers||{x:pos.x,z:pos.z+1},F=hdir(pos,v),Rs={x:-F.z,z:F.x},e=o.epais||h*.085,ph=R(0,6.283),am=o.ondule===undefined?.22:o.ondule,cb=o.courbe===undefined?.45:o.courbe;
  return tige((t,tt)=>{const w=Math.sin(t*3.4-tt*.009+ph)*am*h*t;return{x:pos.x+Rs.x*w+F.x*h*cb*t*t,y:-.2+h*t*(1-.12*t),z:pos.z+Rs.z*w+F.z*h*cb*t*t}},o.n||((LOW()||TEL())?6:10),
   Object.assign({pal:'vide',mat:'ombre',vite:300,rebondit:1,r:t=>e*Math.pow(1-t,.7)+e*.12,pointe:{long:h*.14,larg:e*.5}},o,{vers:v}))}
 // CHAÎNE de a à b (points ou fonctions) qui se déroule en o.vite ms : o.sc (taille d'un maillon), o.life
 function chaine3(a,b,dur,o={}){const sc=o.sc||.22,res=[],nmax=(LOW()||TEL())?10:18;const ls=pieces(Object.assign({pal:'griffe',mat:'miroir'},o,{life:dur}),'maillon',nmax);
  const q0=VV(),q1=VV();
  const ctl=add({k:-1,life:dur,age:o.age||0,reel:o.reel,f:(c)=>{const A=pt(a),B=pt(b);if(!A||!B)return;const tt=o.reel?performance.now()-c.t0:c.age;let gr=eo(tt/(o.vite||dur*.4));
    if(c.retire){const rest=c.life-c.age;if(rest<c.retire)gr*=Math.max(0,rest/c.retire)}
    const dx=B.x-A.x,dy=B.y-A.y,dz=B.z-A.z,L=Math.hypot(dx,dy,dz)||1,pas=sc*1.45,n=Math.min(ls.length,Math.ceil(L/pas)),ns=Math.floor(n*gr+.999);
    q0.set(-dz,0,dx);if(q0.lengthSq()<1e-6)q0.set(1,0,0);q0.normalize();q1.set(dx,dy,dz).normalize().cross(q0);
    for(let i=0;i<ls.length;i++){const s=ls[i];if(!s)continue;if(i>=ns){s.sx=s.sy=s.sz=.0001;continue}
     const t=(i+.5)/n,sag=Math.sin(t*Math.PI)*L*.06*(o.mou===undefined?1:o.mou);s.x=A.x+dx*t;s.y=A.y+dy*t-sag;s.z=A.z+dz*t;s.q=s.q||Q();axes(s.q,{x:dx,y:dy,z:dz},i%2?q0:q1);s.sx=s.sy=s.sz=sc}}});
  res.push(...ls.filter(Boolean));if(ctl)res.push(ctl);return res}
 // OBJET COMPOSÉ : defs = [[sorte,[x,y,z],[sx,sy,sz],quaternion local|null,options]] en repère local ; pilote(rig,ph,tt) place rig.p
 // (Vector3), rig.q (Quaternion), rig.sc ; o.pop (ms de gonflement) ; renvoie les pièces (+ pilote) ; .rig = le repère
 function assemblage(defs,o,pilote){o=Object.assign({life:900},o);const rig={p:VV(),q:Q(),sc:o.sc||1},res=[],parts=[],v=VV();
  for(const d of defs){const s=obj(d[0],{x:0,y:-60,z:0},piece(o,d[4]));if(s){parts.push([s,d]);res.push(s)}}
  const ctl=add({k:-1,life:o.life||900,age:o.age||0,reel:o.reel,f:(c,ph)=>{const tt=o.reel?performance.now()-c.t0:c.age;rig.t=tt;try{pilote(rig,ph,tt,c)}catch(e){console.error('OmbreMoteur assemblage',e);c.f=null}
    let g=o.pop===0?1:backO(tt/(o.pop||160));if(c.retire){const rest=c.life-c.age;if(rest<c.retire)g*=Math.max(0,rest/c.retire)}
    for(const [s,d] of parts){v.set(d[1][0],d[1][1],d[1][2]).multiplyScalar(rig.sc*g).applyQuaternion(rig.q);s.x=rig.p.x+v.x;s.y=rig.p.y+v.y;s.z=rig.p.z+v.z;
     s.q=s.q||Q();s.q.copy(rig.q);if(d[3])s.q.multiply(d[3]);s.sx=Math.max(.0001,d[2][0]*rig.sc*g);s.sy=Math.max(.0001,d[2][1]*rig.sc*g);s.sz=Math.max(.0001,d[2][2]*rig.sc*g)}}});
  if(ctl)res.push(ctl);res.rig=rig;return res}
 const qz=a=>new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),a),qx=a=>new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),a);
 // DAGUE : lame noire polie (pointe en +y), garde, poignée, pommeau ; pilote(rig,ph,tt) comme assemblage
 function dague3(o,pilote){return assemblage([
   ['pointe',[0,0,0],[.55,1.3,.15],null,{mat:'miroir'}],
   ['seg',[-.3,.0,0],[.07,.6,.09],qz(-Math.PI/2),{}],
   ['orbe',[-.32,.01,0],[.075,.075,.075],null,{emi:.9}],['orbe',[.32,.01,0],[.075,.075,.075],null,{emi:.9}],
   ['seg',[0,-.05,0],[.06,.32,.06],qz(Math.PI),{col:o.colPoignee||'#141118'}],
   ['orbe',[0,-.42,0],[.085,.085,.085],null,{emi:.6}]],Object.assign({pal:'griffe'},o),pilote)}
 // FAUX d'os : manche de vertèbres (bas en -y), lame en croissant au sommet tournée vers +x, épines sur le dos ; pilote comme assemblage
 function faux3(o,pilote){const d=[],S=1.25;
  for(let i=0;i<6;i++){d.push(['seg',[0,-2.6+i*.43,0],[.075,.4,.075],null,{}]);if(i)d.push(['orbe',[0,-2.6+i*.43,0],[.115,.08,.115],null,{}])}
  d.push(['pointe',[0,-2.6,0],[.45,.5,.45],qz(Math.PI),{}]);
  d.push(['orbe',[0,0,0],[.16,.16,.16],null,{emi:.25}]);
  d.push(['lame',[.93*S,-.36*S+.05,0],[S,S,S*.9],qz(Math.PI/2),{mat:'os',emi:.12}]);
  for(let i=0;i<4;i++){const a=Math.PI/2+.75-i*.42,px=.93*S+Math.cos(a)*S*1.02,py=-.36*S+.05+Math.sin(a)*S*1.02;d.push(['pointe',[px,py,0],[.3,.32,.3],qz(a-Math.PI/2),{}])}
  return assemblage(d,Object.assign({pal:'os',mat:'os',rimF:.45},o),pilote)}
 // CRÂNE en volume aux yeux qui luisent : pos, sc ; o.vers (point regardé), o.f(p,ph,s) (mouvement), o.palYeux, o.yeux:false
 function crane3(pos,sc=1,o={}){const res=[],eyes=[],v=VV(),M=new THREE.Matrix4(),E=VV(),T=VV();
  const s=obj('crane',pos,Object.assign({pal:'os',mat:'os',lc:1,rimF:.4},o,{sc,f:null}));if(!s)return res;res.push(s);
  if(o.yeux!==false)for(const k of [-1,1]){const pe=o.palYeux===undefined?(o.pal===undefined?'os':o.pal):o.palYeux;
   const e1=halo({x:pos.x,y:pos.y,z:pos.z},.75*sc,{pal:pe,life:s.life,age:o.age,fin:.2,fout:.3,puls:1,reel:o.reel}),e2=halo({x:pos.x,y:pos.y,z:pos.z},1.1*sc,{pal:pe,etoile:1,life:s.life,age:o.age,fin:.2,fout:.3,reel:o.reel,a:.6});
   [e1,e2].forEach(e=>{if(e){e.kx=k;eyes.push(e);res.push(e)}})}
  s.f=(p,ph,dt)=>{if(o.f)o.f(p,ph,dt);
   if(o.vers){const V=pt(o.vers);if(V){E.set(p.x,p.y,p.z);T.set(V.x,V.y,V.z);M.lookAt(T,E,_Y);p.q=p.q||Q();p.q.setFromRotationMatrix(M);if(o.incline)p.q.multiply(qx(o.incline))}}
   const q=p.q||(_e.set(p.rx,p.ry,p.rz,'YXZ'),_q.setFromEuler(_e));
   for(const e of eyes){v.set(e.kx*.33,.03,.72).multiply(_s.set(p.sx,p.sy,p.sz)).applyQuaternion(q);e.x=p.x+v.x;e.y=p.y+v.y;e.z=p.z+v.z}};
  return res}
 // OS qui volent en éclats, tournoient, rebondissent au sol et se dissolvent : o.sp, o.up, o.grav, o.taille, o.life, o.vx/vz
 function os3(pos,n=5,o={}){n=nb(n);const r=[],sp=o.sp===undefined?3:o.sp;
  for(let i=0;i<n;i++){const a=ang(o),e=R(.35,1),ts=(o.taille||.35)*R(.6,1.25);
   r.push(obj('os',{x:pos.x+rs()*.2,y:pos.y||1,z:pos.z+rs()*.2},Object.assign({pal:'os',mat:'os',lc:1,rimF:.35},o,{sc:ts,vx:Math.cos(a)*sp*e+(o.vx||0),vz:Math.sin(a)*sp*e+(o.vz||0),vy:R(.6,1.3)*(o.up===undefined?sp*1.2:o.up),
    grav:o.grav===undefined?13:o.grav,drag:.3,rx:R(0,6),ry:R(0,6),rz:R(0,6),wx:R(-12,12),wy:R(-6,6),wz:R(-12,12),sol:1,rebond:.35,life:(o.life||900)*R(.8,1.2),pop:60,fout:o.fout||300,opt:i>1?1:0})))}
  return r.filter(Boolean)}
 // ÉCLATS DE MIROIR en volume : o.sp, o.up, o.grav, o.taille, o.life, o.pal
 function eclats3(pos,n=6,o={}){n=nb(n);const r=[],sp=o.sp===undefined?3.4:o.sp;
  for(let i=0;i<n;i++){const a=ang(o),e=R(.35,1),ts=(o.taille||.35)*R(.6,1.3);
   r.push(obj('eclat',{x:pos.x+rs()*.25,y:(pos.y||1)+rs()*.25,z:pos.z+rs()*.25},Object.assign({pal:'miroir',mat:'miroir',lc:1,rimF:.8,emi:.15},o,{sc:ts,vx:Math.cos(a)*sp*e+(o.vx||0),vz:Math.sin(a)*sp*e+(o.vz||0),
    vy:R(.5,1.3)*(o.up===undefined?sp:o.up),grav:o.grav===undefined?10:o.grav,drag:.4,rx:R(0,6),ry:R(0,6),rz:R(0,6),wx:R(-10,10),wy:R(-10,10),wz:R(-10,10),sol:1,rebond:.25,life:(o.life||800)*R(.8,1.2),pop:40,fout:o.fout||220,opt:i>1?1:0})))}
  return r.filter(Boolean)}
 // PLUMES en volume qui tombent en se balançant : o.sp, o.up, o.taille, o.life
 function plumes3(pos,n=6,o={}){n=nb(n);const r=[],sp=o.sp===undefined?2:o.sp;
  for(let i=0;i<n;i++){const a=ang(o),e=R(.3,1),ts=(o.taille||.6)*R(.75,1.25),w=R(4,7),ph=R(0,6);
   r.push(obj('plume',{x:pos.x,y:pos.y||1,z:pos.z},Object.assign({pal:'plume',mat:'plume',lc:1,rimF:.6},o,{sc:ts,vx:Math.cos(a)*sp*e+(o.vx||0),vz:Math.sin(a)*sp*e+(o.vz||0),vy:R(.4,1.1)*(o.up===undefined?sp:o.up),
    grav:o.grav===undefined?2.2:o.grav,drag:2.2,sway:1.2,rx:R(-.5,.5),ry:R(0,6),rz:R(-1,1),wy:R(-2,2),sol:1,rebond:0,life:(o.life||1100)*R(.8,1.2),pop:80,fout:o.fout||300,opt:i>1?1:0,
    f:(p)=>{p.rz=Math.sin(p.age*.001*w+ph)*.7;p.rx=Math.cos(p.age*.001*w*.8+ph)*.4}})))}
  return r.filter(Boolean)}
 // tir d'un objet en volume de a vers b (points ou fonctions) en dur ms ; o.sorte, o.sc/sx/sy/sz, o.arc, o.tourne (rad/s autour de son
 // axe z : lame qui tourne), o.oriente (axe +y dans le sens du vol), o.trainee ('fumee' | 'etincelles' | 'les2' | false) ; résout à l'arrivée
 async function tirObj(a,b,dur,o={}){const PL=PAL,g=H.G(),arcH=o.arc===undefined?.4:o.arc,ease=o.ease||H.lin;let lt=0;const A0=pt(a);
  const e=obj(o.sorte||'lame',{x:A0.x,y:A0.y,z:A0.z},Object.assign({},o,{life:1e7,fout:0,lie:1}));const tr=o.trainee===undefined?'les2':o.trainee;const ang={v:0};
  try{await H.tw(dur,p=>{if(!e)return;const A=pt(a),B=pt(b);const x=A.x+(B.x-A.x)*p,y=A.y+(B.y-A.y)*p+Math.sin(p*Math.PI)*arcH,z=A.z+(B.z-A.z)*p;
    const dx=x-e.x,dy=y-e.y,dz=z-e.z;e.x=x;e.y=y;e.z=z;e.q=e.q||Q();
    if(o.oriente){if(dx||dy||dz)axes(e.q,{x:dx,y:dy,z:dz},{x:0,y:1,z:0})}
    else{ang.v=p*dur/1000*(o.tourne===undefined?14:o.tourne);const c=H.T3().camera.position;_p.set(c.x-x,c.y-y,c.z-z);axes(e.q,{x:B.x-A.x,y:0,z:B.z-A.z},_p);e.q.multiply(qx(Math.PI/2)).multiply(qz(ang.v))}
    const now=performance.now();if(tr&&now-lt>=((LOW()||TEL())?60:30)){lt=now;const P={x,y,z};
     if(tr==='fumee'||tr==='les2')nuage(P,1,{opt:1,pal:o.palTrainee===undefined?(o.pal===undefined?PL:o.pal):o.palTrainee,etale:.1,sp:.2,up:.3,taille:.55*(o.sc||1),life:480,grandit:1.1,gl:o.gl||0});
     if(tr==='etincelles'||tr==='les2')etincelles(P,1,{opt:1,pal:o.palEtincelles===undefined?(o.pal===undefined?PL:o.pal):o.palEtincelles,sp:.8,up:.4,grav:2,life:320})}
    if(o.pendant)o.pendant(p,e)},ease)}
  finally{if(e){e.lie=0;e.life=e.age+(o.reste||1)}}
  return e}
 // éteint net une liste de formes (ou une forme) : à l'impact, ou dans finally
 function eteindre(l,ms=1){(Array.isArray(l)?l:[l]).forEach(q=>{if(q)q.life=Math.min(q.life,q.age+ms)})}
 // range (rentrée en ms : pousse à l'envers, fondu) une liste de formes, à mettre dans finally
 function ranger(l,ms=220){(Array.isArray(l)?l:[l]).forEach(q=>{if(q){q.retire=ms;q.life=Math.min(q.life,q.age+ms)}})}

 /* ------------------------------------------------------------------ ambiance (bornée à 0,5 s) */
 // mood(teinte, force 0..0,6, ms ≤ 500) : assombrit et teinte la lumière d'ambiance, revient tout seul ; renvoie la fonction
 // qui la rétablit tout de suite (à appeler dans finally). Plusieurs ambiances en même temps : la plus forte l'emporte.
 const MOOD={base:null,act:new Set()};
 function moodRetour(){const T3=H&&H.T3&&H.T3();const b=MOOD.base;MOOD.act.clear();if(b&&T3){if(T3.hemi){T3.hemi.intensity=b.h;T3.hemi.color.copy(b.hc)}if(T3.dl)T3.dl.intensity=b.d}MOOD.base=null}
 function moodApplique(){const T3=H.T3();if(!MOOD.base)return;if(!MOOD.act.size){moodRetour();return}
  let f=0,tint=null;const now=performance.now();
  for(const m of MOOD.act){const q=Math.max(0,Math.min(1,(now-m.t0)/m.ms)),e=q<.2?q/.2:q>.7?Math.max(0,(1-q)/.3):1,v=m.force*e;if(v>f){f=v;tint=m.tint}}
  if(T3.hemi){T3.hemi.intensity=MOOD.base.h*(1-f);T3.hemi.color.copy(MOOD.base.hc);if(tint)T3.hemi.color.lerp(tint,Math.min(.6,f*1.2))}
  if(T3.dl)T3.dl.intensity=MOOD.base.d*(1-f*.9);
 }
 function mood(tint,force=.35,ms=450){
  const T3=H.T3();if(!T3)return()=>{};ms=Math.min(500,Math.max(60,ms));force=Math.max(0,Math.min(.6,force));
  if(!MOOD.base)MOOD.base={h:T3.hemi?T3.hemi.intensity:1,hc:T3.hemi?T3.hemi.color.clone():new THREE.Color(1,1,1),d:T3.dl?T3.dl.intensity:1};
  const m={tint:new THREE.Color(tint),force,ms,t0:performance.now()};MOOD.act.add(m);
  const fin=()=>{if(!MOOD.act.has(m))return;MOOD.act.delete(m);moodApplique()};
  const q=add({k:-1,life:1e7,reel:1,quand:fin,f:(p)=>{if(performance.now()-m.t0>=ms){fin();p.life=p.age+1}else moodApplique()}});
  if(!q){fin();return()=>{}}
  moodApplique();return fin;
 }

 /* ------------------------------------------------------------------ AMBIANCE (15/12, retour du propriétaire : « joue avec l'assombrissement
    du terrain ») : le DÉCOR s'assombrit (sol, ciel, brouillard, objets du décor, lumières ponctuelles du décor) ; les dragons
    (T3.units), les effets (T3.fx), l'interface (DOM) ne sont pas touchés. L'état d'origine est relevé au premier appel et remis
    à l'identique dès que plus aucune ambiance ne vit : fin normale, coupure (fin()), mort de la cible, autre ambiance par-dessus
    (les valeurs se combinent au maximum, aucune ne « retient » le noir), combat quitté (vider / changement de combat), et un
    garde-fou indépendant (setTimeout 150 ms) qui rend tout même si la boucle du jeu s'arrête. Temps réel, 2,5 s au plus.
    Une valeur changée par le jeu pendant l'ambiance (décor animé) devient la nouvelle base et n'est jamais écrasée au retour. */
 const AMB={b:null,act:new Set(),wd:0,ta:0,n:0};
 const AMBMAX=2500;
 let _ac=null,_at=null,_ag=null;
 const smo=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 function ambReleve(){
  const T3=H.T3();if(!T3||!T3.scene)return null;
  const skip=new Set([T3.units,T3.fx,T3.view,T3.ring,T3.tring,FL.mesh,T3.hemi,T3.dl,T3.rim,T3.fl].filter(Boolean));
  if(M3.mesh)for(const k in M3.mesh)skip.add(M3.mesh[k]);
  const mats=o=>{const m=o.material;return !m?[]:Array.isArray(m)?m:[m]};
  const interdits=new Set();   // matières aussi portées par un dragon, un effet ou la vitrine : jamais touchées
  [T3.units,T3.fx,T3.view].forEach(g=>{if(g)g.traverse(o=>mats(o).forEach(m=>interdits.add(m)))});
  const vu=new Set(),cols=new Set(),slots=[],lum=[];
  const slot=(c,w)=>{if(!c||!c.isColor||cols.has(c))return;cols.add(c);slots.push({c,b:c.clone(),l:null,w})};
  const visite=o=>{if(skip.has(o))return;
   if(o.isLight){if(o!==T3.hemi&&!o.isHemisphereLight&&!o.isAmbientLight)lum.push({o,b:o.intensity,l:null})}
   else for(const m of mats(o)){if(!m||vu.has(m)||interdits.has(m))continue;vu.add(m);
    const w=m.blending===THREE.AdditiveBlending?.5:1;   // lueurs du décor : baissées de moitié seulement
    slot(m.color,w);slot(m.emissive,w);
    if(m.uniforms)for(const n in m.uniforms){const u=m.uniforms[n];if(u&&u.value&&u.value.isColor)slot(u.value,w)}}
   const ch=o.children;for(let i=0;i<ch.length;i++)visite(ch[i])};
  visite(T3.scene);
  const sc=T3.scene,fog=sc.fog||null;
  if(sc.background&&sc.background.isColor)slot(sc.background,1);
  if(fog)slot(fog.color,1);
  return{g:H.G(),slots,lum,fog,
   fd:fog&&fog.density!==undefined?{b:fog.density,l:null}:null,ff:fog&&fog.far!==undefined?{b:fog.far,l:null}:null,
   dl:T3.dl?{o:T3.dl,b:T3.dl.color.clone(),l:null}:null,rim:T3.rim?{o:T3.rim,b:T3.rim.intensity,l:null}:null};
 }
 // horloge d'une ambiance : temps du JEU (a.age, avancé par son émetteur, comme les attaques : elle reste calée sur l'attaque même
 // si le PC rame) ; garde-fou en temps réel : émetteur arrêté depuis 8 s (boucle du jeu arrêtée sans changement de combat) -> finie ; le combat
 // quitté (changement de G, vider) rend tout tout de suite. Le PC chargé peut figer la page plusieurs secondes : le temps du jeu, lui,
 // n'avance pas pendant ce temps, l'ambiance non plus
 function ambEnv(a){const t=a.age;
  if(a.cut){const q=(t-a.cut.t)/a.cut.ms;return q>=1?0:a.cut.v*(1-smo(q))}
  if(t>=a.tot)return 0;return smo(t<a.mon?t/a.mon:t>a.tot-a.ret?(a.tot-t)/a.ret:1)}
 const ambFini=(a,now)=>a.age>=a.tot||(a.cut&&a.age-a.cut.t>=a.cut.ms)||now-a.vu>8000;
 function ambRetour(){const b=AMB.b;AMB.b=null;AMB.act.clear();if(!b)return;
  for(const s of b.slots)if(!s.l||s.c.equals(s.l))s.c.copy(s.b);
  for(const L of b.lum)if(L.l===null||L.o.intensity===L.l)L.o.intensity=L.b;
  if(b.fd&&(b.fd.l===null||b.fog.density===b.fd.l))b.fog.density=b.fd.b;
  if(b.ff&&(b.ff.l===null||b.fog.far===b.ff.l))b.fog.far=b.ff.b;
  if(b.dl&&(!b.dl.l||b.dl.o.color.equals(b.dl.l)))b.dl.o.color.copy(b.dl.b);
  if(b.rim&&(b.rim.l===null||b.rim.o.intensity===b.rim.l))b.rim.o.intensity=b.rim.b;
 }
 function ambApplique(force){
  const b=AMB.b;if(!b)return;const now=performance.now();
  let g=null;try{g=H.G()}catch(e){}
  if(g!==b.g){ambRetour();return}
  for(const a of AMB.act)if(ambFini(a,now))AMB.act.delete(a);
  if(!AMB.act.size){ambRetour();return}
  if(!force&&now-AMB.ta<10)return;AMB.ta=now;
  let k=0,tk=0,tint=null,ds=0,fr=0,frc=null,br=0,sil=0;
  for(const a of AMB.act){const e=ambEnv(a);if(e<=0)continue;
   if(a.k*e>k)k=a.k*e;if(a.tk*e>tk){tk=a.tk*e;tint=a.tint}if(a.ds*e>ds)ds=a.ds*e;if(a.fr*e>fr){fr=a.fr*e;frc=a.frc}if(a.br*e>br)br=a.br*e;if(a.sil*e>sil)sil=a.sil*e}
  for(const s of b.slots){const c=s.c;if(s.l&&!c.equals(s.l))s.b.copy(c);   // changé par le jeu : nouvelle base
   _ac.copy(s.b);
   if(ds>0){const y=_ac.r*.3+_ac.g*.59+_ac.b*.11;_ac.lerp(_ag.setRGB(y,y,y),ds)}
   if(tk>0&&tint){const y=_ac.r*.3+_ac.g*.59+_ac.b*.11,yt=Math.max(.02,tint.r*.3+tint.g*.59+tint.b*.11);_ac.lerp(_at.copy(tint).multiplyScalar(y/yt),tk)}
   _ac.multiplyScalar(Math.pow(1-k*s.w,1.8));c.copy(_ac);(s.l||(s.l=new THREE.Color())).copy(c)}
  for(const L of b.lum){if(L.l!==null&&L.o.intensity!==L.l)L.b=L.o.intensity;L.o.intensity=L.b*(1-k*.85);L.l=L.o.intensity}
  if(b.fd){if(b.fd.l!==null&&b.fog.density!==b.fd.l)b.fd.b=b.fog.density;b.fog.density=b.fd.b*(1+br);b.fd.l=b.fog.density}
  if(b.ff){if(b.ff.l!==null&&b.fog.far!==b.ff.l)b.ff.b=b.fog.far;b.fog.far=b.ff.b/(1+br);b.ff.l=b.fog.far}
  if(b.dl){const o=b.dl.o;if(b.dl.l&&!o.color.equals(b.dl.l))b.dl.b.copy(o.color);o.color.copy(b.dl.b);if(fr>0&&frc)o.color.lerp(frc,fr*.7);(b.dl.l||(b.dl.l=new THREE.Color())).copy(o.color)}
  if(b.rim){const o=b.rim.o;if(b.rim.l!==null&&o.intensity!==b.rim.l)b.rim.b=o.intensity;o.intensity=b.rim.b*(1+sil*4);b.rim.l=o.intensity}
 }
 function ambGarde(){if(AMB.wd)return;const f=()=>{AMB.wd=0;if(!AMB.b)return;try{ambApplique(true)}catch(e){console.error("OmbreMoteur ambiance",e);ambRetour()}if(AMB.b)AMB.wd=setTimeout(f,150)};AMB.wd=setTimeout(f,150)}
 /* nuit(o) : le terrain s'assombrit puis revient. o.force 0..0,85 (part de lumière retirée au décor ; défaut ,5), o.ms (durée totale,
    ≤ 2500, défaut 1400), o.monte (ms, défaut 220), o.retour (ms, défaut 380), o.teinte (couleur vers laquelle tire le décor, défaut bleu
    nuit '#2a2f6a') et o.tk (0..1, défaut ,35), o.desat (0..1 : la couleur se retire du décor), o.brouillard (0..2 : brouillard du décor
    plus épais), o.froid (0..1 : le soleil tourne au froid, couleur o.coul, défaut '#9fb4ff' ; seule option qui touche aussi la teinte des
    dragons, jamais leur luminosité), o.sil (0..1 : contre-jour renforcé, les silhouettes se découpent). Téléphone et graphismes bas :
    force, désaturation et brouillard × 0,7. Renvoie fin(ms=150) : rend la lumière en ms (0 = tout de suite) ; à appeler dans finally. */
 function nuit(o={}){
  if(!H||!H.V()||!window.THREE)return()=>{};
  let T3=null;try{T3=H.T3()}catch(e){}if(!T3||!T3.scene)return()=>{};
  if(AMB.b){let g=null;try{g=H.G()}catch(e){}if(g!==AMB.b.g)ambRetour()}
  if(!AMB.b){AMB.b=ambReleve();if(!AMB.b)return()=>{}}
  if(!_ac){_ac=new THREE.Color();_at=new THREE.Color();_ag=new THREE.Color()}
  const lg=(LOW()||TEL())?.7:1,tot=Math.max(120,Math.min(AMBMAX,o.ms||1400));
  const mon=Math.min(tot*.5,Math.max(30,o.monte===undefined?220:o.monte)),ret=Math.min(tot-mon,Math.max(30,o.retour===undefined?380:o.retour));
  const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
  const a={t0:performance.now(),vu:performance.now(),age:0,tot,mon,ret,cut:null,k:cl(o.force===undefined?.5:o.force,0,.85)*lg,tk:cl(o.tk===undefined?.35:o.tk,0,1),tint:new THREE.Color(o.teinte||'#2a2f6a'),
   ds:cl(o.desat||0,0,1)*lg,fr:cl(o.froid||0,0,1),frc:new THREE.Color(o.coul||'#9fb4ff'),br:cl(o.brouillard||0,0,2)*lg,sil:cl(o.sil||0,0,1)};
  AMB.act.add(a);AMB.n++;
  const em=add({k:-1,life:tot+80,quand:()=>{AMB.act.delete(a);ambApplique(true)},f:(p)=>{a.age=Math.max(0,p.age);a.vu=performance.now();ambApplique()}});
  if(!em){AMB.act.delete(a);ambApplique(true);return()=>{}}
  ambGarde();ambApplique(true);
  return (ms=150)=>{if(!AMB.act.has(a))return;
   if(ms<=0)AMB.act.delete(a);else if(!a.cut)a.cut={t:a.age,v:ambEnv(a),ms:Math.min(600,ms)};
   ambApplique(true)};
 }
 // contre-jour : éclair bref qui découpe les silhouettes (décor plongé dans le noir ~0,4 s, liseré arrière des dragons renforcé,
 // halo coloré DERRIÈRE chaque unité donnée) ; o.pal, o.ms (≤ 700), o.teinte. Renvoie fin.
 function contreJour(units,o={}){const ms=Math.min(700,o.ms||420);
  const fin=nuit({force:o.force===undefined?.78:o.force,ms,monte:50,retour:Math.min(ms-60,260),sil:1,tk:.5,teinte:o.teinte||'#140c28',desat:.4});
  (units||[]).forEach(u=>{if(!u||u.dead||!u.m)return;const B=fond(u,.9),sz=(u.m&&u.m.size)||1;
   // lueur BASSE (sous la tête : les chiffres de dégâts naissent au-dessus) et derrière la cible
   halo({x:B.x,y:.35*sz,z:B.z},(TEL()?1.1:1.7)*sz,{pal:o.pal,life:ms*.6,fin:.05,fout:.7,a:.5,opt:1})});
  return fin}
 // lueur froide / lune : une lune pâle dans le ciel (coin haut de l'écran du côté o.cote, -1 gauche / +1 droite ; défaut : côté des
 // cibles o.u), son halo, et la lumière qui tourne au froid (nuit({froid})) ; o.ms (≤ 2500), o.sc, o.pal ('lune'), o.phase (0..1),
 // o.eclipse, o.force (assombrissement du décor qui va avec, défaut ,35). Renvoie {fin, formes}.
 function lueurFroide(o={}){
  const ms=Math.min(AMBMAX,o.ms||1600),res=[];let cote=o.cote;
  try{if(!cote&&o.u){const E=ecran().r,P=H.upos(o.u),C=camPos();cote=(E[0]*(P.x-C.x)+E[2]*(P.z-C.z))>=0?1:-1}}catch(e){}
  cote=cote||1;
  const fin=nuit({force:o.force===undefined?.35:o.force,ms,monte:o.monte||300,retour:o.retour||450,froid:o.froid===undefined?.75:o.froid,coul:o.coul||'#a9bcff',tk:.45,teinte:o.teinte||'#28305e'});
  try{const cam=H.T3().camera;cam.updateMatrixWorld();const v=new THREE.Vector3(cote*(TEL()?.62:.7),TEL()?.5:.62,.5).unproject(cam).sub(cam.position).normalize();
   const d=14,P={x:cam.position.x+v.x*d,y:cam.position.y+v.y*d,z:cam.position.z+v.z*d},sc=(o.sc||1)*(TEL()?1.3:1.6);
   res.push(halo(P,sc*4.2,{pal:o.pal||'lune',life:ms,fin:.2,fout:.35,a:.42}));
   res.push(lune(P,sc,{pal:o.pal||'lune',life:ms,fin:.2,fout:.3,phase:o.phase,eclipse:o.eclipse}));
  }catch(e){}
  return{fin:(m)=>{fin(m);ranger(res,Math.min(400,m===undefined?150:m))},formes:res}}
 // brouillard au ras du sol autour (et derrière) des unités données : nappes au sol + bouffées basses qui roulent ; o.ms (≤ 2500),
 // o.a (opacité, défaut ,85), o.pal, o.r (rayon des nappes, ≤ 2,4), o.dense (0..1), o.rayon [min,max] (distance des bouffées, [1,3, 2,3]). Renvoie la liste (c.ranger pour l'éteindre).
 function brouillard(units,o={}){const ms=Math.min(AMBMAX,o.ms||1600),res=[],L=(units||[]).filter(u=>u&&u.m&&!u.dead),pal=o.pal,dn=o.dense===undefined?.6:o.dense,a=o.a||.85;
  if(!L.length)return res;
  L.forEach(u=>{const S=sol(u);res.push(brume(S,Math.min(2.4,o.r||2.2),{pal,life:ms,vite:Math.min(600,ms*.3),a:a*.8,fout:.3}))});
  let lt=0;const cad=(LOW()||TEL())?260:130;
  res.push(add({k:-1,life:ms*.75,f:(q)=>{if(q.retire)return;const now=performance.now();if(now-lt<cad/dn)return;lt=now;
   const u=L[Math.random()*L.length|0];if(!u||!u.m)return;const pts=arc(u,5,o.rayon?R(o.rayon[0],o.rayon[1]):R(1.3,2.3),1.9),P=pts[Math.random()*pts.length|0],E=ecran().r,l=Math.hypot(E[0],E[2])||1,sg=Math.random()<.5?-1:1;
   res.push(...nuage({x:P.x,y:R(.08,.22),z:P.z},1,{pal,sp:.05,up:.02,taille:R(1,1.5),life:R(900,1300),grandit:.5,etale:.1,etaleY:.05,a:a*.75,fin:.3,fout:.45,vx:E[0]/l*sg*.35,vz:E[2]/l*sg*.35,opt:1}))}}));
  return res}
 // ombres qui s'allongent au sol : sous chaque unité donnée, une ombre qui s'étire (o.long m, défaut 2,6) vers le fond et le côté
 // o.cote (-1/+1) de l'écran, en o.vite ms, tient puis rentre ; o.ms (≤ 2500), o.a, o.pal. Renvoie la liste.
 function ombresLongues(units,o={}){const ms=Math.min(AMBMAX,o.ms||1400),res=[],Lg=Math.min(3.2,o.long||2.6),vi=o.vite||450;
  const E=ecran().r,l=Math.hypot(E[0],E[2])||1,C=camPos(),sg=o.cote||1;
  (units||[]).forEach(u=>{if(!u||!u.m||u.dead)return;const S=sol(u),bx=S.x-C.x,bz=S.z-C.z,bl=Math.hypot(bx,bz)||1;
   let dx=bx/bl*.75+E[0]/l*sg*.65,dz=bz/bl*.75+E[2]/l*sg*.65;const dl_=Math.hypot(dx,dz)||1;dx/=dl_;dz/=dl_;
   const sz=(u.m&&u.m.size)||1;
   // deux couches : ombre large et douce + cœur plus étroit et plus dense (une seule tache douce ne se lit pas sur le sable)
   for(const [lw,ll,y] of [[1,1,.05],[.55,.92,.055]]){const w0=.9*sz*lw;
    const p=add(Object.assign(base(o,'fumee'),{k:22,x:S.x,y,z:S.z,dx,dz,dy:0,w:w0*1.3,h:w0,life:ms,fin:.08,fout:.3,a:o.a||1,
     f:(q)=>{const tt=q.age,g=eo(tt/vi),rest=q.life-q.age,r=rest<300?Math.max(0,rest/300):1,L2=w0+(Lg*sz*ll-w0)*g*r;
      q.h=L2;q.x=S.x+dx*(L2-w0)*.5;q.z=S.z+dz*(L2-w0)*.5;q.w=w0*1.3*(1-.25*g)}}));
    if(p)res.push(p)}});
  return res}
 // yeux qui s'allument dans le noir, par paires, derrière les unités données (jamais côté caméra) : n paires, o.ms (≤ 2500), o.pal,
 // o.sc (taille), o.r (distance), o.etal (ms entre deux paires). Renvoie la liste.
 function yeux(units,n=3,o={}){const ms=Math.min(AMBMAX,o.ms||1300),res=[],L=(units||[]).filter(u=>u&&u.m&&!u.dead);if(!L.length)return res;
  n=Math.max(1,(LOW()||TEL())?Math.ceil(n*.6):n);const E=ecran().r,l=Math.hypot(E[0],E[2])||1,rx=E[0]/l,rz=E[2]/l;
  for(let i=0;i<n;i++){const u=L[i%L.length],pts=arc(u,n+2,(o.r||2.4)*R(.9,1.15),1.5),P=pts[1+(i*7)%n],sz=(u.m&&u.m.size)||1,sc=(o.sc||.42)*sz,y=R(.5,1.25)*sz,ag=-i*(o.etal||110)-R(0,80),lf=Math.max(300,ms+ag);
   for(const k of [-1,1]){const Q={x:P.x+rx*k*sc*.55,y,z:P.z+rz*k*sc*.55};
    res.push(oeil(Q,sc,{pal:o.pal,ouvre:180,ferme:200,life:lf,age:ag,gl:1,regard:R(-.4,.4)}));
    res.push(halo(Q,sc*3.2,{pal:o.pal,life:lf,age:ag,fin:.15,fout:.3,a:.75,puls:1,opt:1}))}}
  return res.filter(Boolean)}

 const AIDES={add,volute,fumee,trainee,brume,suie,bulles,gouttes,forme,os,osVolants,crane,cote,cage,griffe,griffes,griffure,main,tentacule,chaine,spectre,lame,dague,lune,etoiles,faille,
  miroir,miroirs,plumes,oeil,runes,onde,voile,lueurs,follet,tir,orbite,impact,emettre,
  // volumes doux, sol, lumière, particules fines
  nuage,traineeDouce,tache,ombreSol,halo,eclair,etincelles,
  // ambiance (terrain qui s'assombrit, lune froide, brouillard au sol, contre-jour, ombres longues, yeux dans le noir)
  nuit,contreJour,lueurFroide,brouillard,ombresLongues,yeux,
  // objets en volume (3D éclairés) et objets composés
  obj,tige,cote3,cage3,griffe3,griffes3,pics3,main3,tentacule3,chaine3,assemblage,dague3,faux3,crane3,os3,eclats3,plumes3,tirObj};
 function kit(pal=0){
  const pn=palN(pal),o={};
  for(const n in AIDES){const f=AIDES[n];o[n]=function(){const p0=PAL;PAL=pn;try{return f.apply(null,arguments)}finally{PAL=p0}}}
  Object.assign(o,{pal:pn,longue:cineLongue,mood,zone,versCam,sol,corps,gueule,cibles,derriere,lateral,plafond,ecran,eteindre,ranger,teinte,P:NOM,low:LOW,tel:TEL,petit:()=>LOW()||TEL(),R,rs,n2,V,
   arc,hdir,axes,bez,qx,qz,Q,VV,backO,eo,budget,total,rang,fond});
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
 // of = animation d'origine de cette attaque : c.origine(u,t,ap) la joue telle quelle (pour l'habiller par-dessus sans la remplacer)
 function run(spec,id,k,u,t,ap,ab,big,col,of){const c=ctx(spec,id,u,t,k,ab,big,col);
  c.sombre=()=>decorSombre();
  c.origine=(a,b,p)=>{try{return Promise.resolve(of?of(a,b,p):(p&&p()))}catch(e){console.error('OmbreMoteur origine',e);return Promise.resolve()}};
  return spec[k](u,t,ap,c)}
 // animation d'origine quand Cine.pick ne donne rien : même ordre que le jeu (ANIM, puis U/A selon l'ultime, puis melee)
 function defaut(u,k){
  const ab=u.tpl[k]||{},A=H.A,U=H.U,ult=k==='ult';
  const f=ab.a&&((ult?U[ab.a[0]]:null)||A[ab.a[0]]||U[ab.a[0]]);
  return f?((a,b,c)=>f(a,b,c,ab.a[1])):((a,b,c)=>H.melee(a,b,c));
 }
 function install(id){
  if(INST[id]||!ok)return;const spec=REG[id];if(!spec)return;
  if(spec.teintes)for(const n in spec.teintes)teinte(n,spec.teintes[n]);
  if(typeof spec.pal==='string')spec.pal=palN(spec.pal);
  const ANIM=H.ANIM,SIG=H.SIG,O=ORIG[id]={anim:{},sig:{},cine:{}};
  // base et 3e attaque : clé ANIM ; spéciale et ultime : clé ANIM aussi (utilisée seulement si Cine.pick ne propose rien)
  for(const k of ['basic','special2','special','ult']){
   if(!spec[k])continue;const key=id+'.'+k,o=ANIM[key];O.anim[k]=o||null;
   ANIM[key]=function(u,t,ap){
    if(actif(id)&&u&&u.m&&!exclu(u))return run(spec,id,k,u,t,ap,u.tpl[k],k==='ult',undefined,o||defaut(u,k));
    return (o||defaut(u,k))(u,t,ap)};
  }
  if(SIG){
   const sg=SIG[id]||(SIG[id]={});O.sig={charge:sg.charge||null,main:sg.main||null,fin:sg.fin||null};
   if(spec.charge)sg.charge=function(u,t,col){if(actif(id)&&!exclu(u))return run(spec,id,'charge',u,t,null,u.tpl.ult,true,col,(a,b,cl)=>O.sig.charge?O.sig.charge(a,b,cl):H.defCharge(a,cl));return O.sig.charge?O.sig.charge(u,t,col):H.defCharge(u,col)};
   if(spec.fin)sg.fin=function(u,t,col){if(actif(id)&&!exclu(u))return run(spec,id,'fin',u,t,null,u.tpl.ult,true,col,(a,b,cl)=>O.sig.fin?O.sig.fin(a,b,cl):Promise.resolve());return O.sig.fin?O.sig.fin(u,t,col):Promise.resolve()};
   if(O.sig.main){
    if(spec.main)sg.main=function(u,t,ap){if(actif(id)&&!exclu(u))return run(spec,id,'main',u,t,ap,u.tpl.ult,true,undefined,O.sig.main);return O.sig.main(u,t,ap)};
    else if(spec.ult)console.warn('OmbreMoteur : '+id+' a un SIG.main d\'origine mais pas de « main » : l\'ancienne animation y reste en ciné longue');
   }else if(spec.main)console.warn('OmbreMoteur : '+id+' n\'a pas de SIG.main d\'origine : « main » ignoré');
  }
  INST[id]=1;
 }
 function dragon(id,spec){
  REG[id]=spec||{};if(ok)try{install(id)}catch(e){console.error('OmbreMoteur.dragon',id,e)}
 }
 function init(ev){
  if(ok)return;
  try{
   H={};
   const dyn={V:'()=>V',G:'()=>G',T3:'()=>T3',QL:'()=>QL'};
   for(const n in dyn){H[n]=ev(dyn[n])}
   const noms=['tw','wait','realWait','lin','easeOut','easeIn','back','faceTo','pose','jaw','upos','wp','mouthP','foes','allies','center','side','shake','flash','hopU','runTo','pfx',
    'squash','near','cut','shot','dim','home','melee','defCharge','ANIM','SIG','A','U','punch','spin','byId','hitStop','slow','punchCam','hand','weakest','RECUL','slash','burstAt'];
   for(const n of noms){try{H[n]=ev(n)}catch(e){}}
   for(const n of ['tw','wait','lin','faceTo','pose','jaw','upos','wp','mouthP','foes','center','side','ANIM'])if(!H[n])throw new Error('pont manquant : '+n);
   ok=true;
   for(const id in REG)try{install(id)}catch(e){console.error('OmbreMoteur install',id,e)}
   if(window.Cine&&Cine.pick){
    const p0=Cine.pick;   // déjà enveloppé par BraseroFeu, FeuMoteur, EauMoteur, NatureMoteur, LumiereMoteur : on enveloppe par-dessus
    Cine.pick=function(u,k,ab){
     const cf=p0.apply(this,arguments);
     try{
      const id=u&&u.tpl&&u.tpl.id,spec=id&&REG[id];
      if(spec&&cf)CINEN[id+'.'+k]=1;
      // attaque de base ou 3e attaque : si une autre table (ex. ROUTE de boss_attaques_3d.js, qui vise l'id « nihil » pensé pour
      // le boss) propose une cinématique pour un dragon d'ombre JOUABLE qui a sa propre version, on la refuse : le jeu prend
      // alors ANIM['<id>.<k>'] = OmbreMoteur. Effets coupés, boss, géants, PNJ : rien ne change.
      if(spec&&cf&&(k==='basic'||k==='special2')&&spec[k]&&u.m&&actif(id)&&!exclu(u))return null;
      if(spec&&cf&&(k==='special'||k==='ult')&&spec[k]&&u.m&&ab&&actif(id)&&!exclu(u)){
       const big=k==='ult';
       const f=(a,b,ap)=>run(spec,id,k,a,b,ap,ab,big,undefined,cf);
       f.toString=()=>String(cf);   // reculFn lit ce texte pour choisir le cadrage : on lui rend celui d'origine
       return f;
      }
     }catch(e){console.error('OmbreMoteur pick',e)}
     return cf;
    };
   }
  }catch(e){ok=false;console.error('OmbreMoteur.init',e)}
 }
 // préchauffage du nuanceur dès qu'un combat contient un dragon d'ombre du moteur
 let lastG=null,chaud=false;
 function prechauffe(){
  if(chaud||!H||!H.V())return;const T3=H.T3();if(!T3||!T3.renderer||!T3.camera)return;
  setup();if(!FL.mesh||FL.mesh.parent)return;
  try{
   const sc=new THREE.Scene();sc.add(FL.mesh);
   if(m3Setup())for(const k in M3.mesh){const me=M3.mesh[k];if(!me.parent){me.count=1;sc.add(me)}}
   T3.renderer.compile(sc,T3.camera);
   if(T3.renderer.initTexture){T3.renderer.initTexture(FL.mat.uniforms.uN.value);T3.renderer.initTexture(FL.ptex)}
   chaud=true;
  }catch(e){console.error('OmbreMoteur prechauffe',e)}
  finally{if(FL.mesh.parent)FL.mesh.parent.remove(FL.mesh);for(const k in M3.mesh){const me=M3.mesh[k];if(me.parent&&me.parent.type==='Scene'&&me.parent!==H.T3().scene){me.parent.remove(me);me.count=0}}}
 }
 const PRE=setInterval(()=>{
  try{if(chaud){clearInterval(PRE);return}if(!ok)return;const G=H.G();if(!G||G===lastG)return;lastG=G;
   if((G.units||[]).some(u=>u&&u.tpl&&REG[u.tpl.id]&&u.m))prechauffe()}catch(e){}
 },1000);
 // ciné longue ou courte (réglage du joueur) : lu sur le bouton « Cinématiques : longues / courtes » du combat (SV n'est pas
 // accessible d'ici ; la classe « cine » du corps est posée dans les deux cas). Sans bouton : courte.
 // décor déjà sombre (nuit, caverne, volcan) : fond ou brouillard du décor peu lumineux (relevé de départ si une ambiance tourne)
 function decorSombre(){try{const T3=H.T3(),sc=T3.scene;let col=null;
   const b=AMB.b&&AMB.b.slots?AMB.b.slots.find(x=>x.c===sc.background||(sc.fog&&x.c===sc.fog.color)):null;
   if(b)col=b.b;else if(sc.background&&sc.background.isColor)col=sc.background;else if(sc.fog&&sc.fog.color)col=sc.fog.color;
   if(!col)return false;return (.3*col.r+.59*col.g+.11*col.b)<.22}catch(e){return false}}
 function cineLongue(){try{const b=document.querySelector('[data-act="cine"]');return !!b&&/longues/.test(b.textContent||'')}catch(e){return false}}
 function off(x){if(x===true||x===false){TOUS_OFF=x;return}if(x)OFF.add(x)}
 function gardeOnOff(v){GARDE=v!==false}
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
 window.OmbreMoteur=Object.assign({init,dragon,kit,off,on,vider,origine,teinte,eteindre,ranger,cineLongue,decorSombre,garde:gardeOnOff,P:NOM,_fl:FL,_st:ST,_reg:REG,_orig:ORIG,_dbg:DBG,_amb:AMB,ambRetour,get jeu(){return H}},AIDES,
  {mood,zone,versCam,sol,corps,gueule,cibles,derriere,lateral,plafond,ecran,low:LOW});
})();

/* ===== ombre_suie.js ===== */
/* Suie (dragonnet d'ombre, assassin) : fumée de cheminée, suie, braises rouges. N'appelle que OmbreMoteur.
   basic  « Coup bas »   : course dans un sillage de suie, dague noire polie qui se forme dans la fumée et frappe bas.
   special « Embuscade » : flaque de fumée sous la cible, bête de fumée derrière elle (yeux qui s'ouvrent), deux mains
                           d'ombre griffues qui sortent du sol sur ses côtés et se referment au coup.
   ult « Assassinat »    : grande dague noire au-dessus de Suie, la Protection de la cible apparaît en éclats de verre
                           vert pâle, la dague la traverse : le bouclier vole en éclats, aiguilles d'ombre autour de la cible.
   charge / fin (ultime en ciné longue) : Suie se dissout en fumée, cinq ombres aux yeux rouges encerclent la cible ;
                           deux lames de nuit se croisent sur la cible.
   Ambiance (15/12) : frémissement de suie sur la base ; spéciale : terrain voilé de fumée, ombre de la cible qui s'étire ;
   ultime : la nuit tombe, couleur qui se retire, contre-jour de braise au coup ; ciné longue : terrain éteint, contre-jour final.
   Durées et moment des dégâts = ceux d'origine (melee ; brouillardMortel ; pluieDOmbresAiguilles ; SIG.suie). */
(()=>{if(!window.OmbreMoteur)return;
 const ROUGE='#ff5a6a';
 // impact BAS : tout reste sous la tête de la cible (les chiffres de dégâts naissent au-dessus de sa tête) ;
 // tache au sol, étincelles et suie projetées à plat vers les côtés de l'écran, pas de fumée haute
 function impact(c,t,o={}){const J=c.jeu,S=c.sol(t),f=o.f||1,P0=c.derriere(t,.3),P={x:P0.x,y:.2,z:P0.z};
  c.eclair(P,(c.petit()?.35:.55)*f,{pal:o.palE||'suieBraise'});
  c.tache(S,1.6*f,{pal:'suieFumee',fissures:1,vite:200,life:o.vie||950,gl:o.gl||.6});
  // braises et suie lancées depuis les deux flancs de la cible vers l'extérieur (jamais par son centre, où naissent les chiffres)
  for(const k of [-1,1]){const L=c.lateral(t,k,.9,.3),Q={x:L.x,y:.22,z:L.z};
   c.etincelles(Q,c.n2(4,9)*f|0,{pal:'suieBraise',sp:5.5*f,up:.25,grav:9,life:380,taille:1.3,ecran:1,cote:k});
   c.suie(Q,c.n2(3,6)*f|0,{pal:'suieFumee',sp:3.2*f,up:.2,grav:5,taille:1.3,braise:true,life:620,ecran:1,cote:k})}}
 // côté de la cible tourné vers l'attaquant, à l'écran (-1 gauche, +1 droite) : là où le sable est libre
 const vers=(c,u,t)=>{const J=c.jeu,E=c.ecran().r,A=J.upos(u),B=J.upos(t);return (E[0]*(B.x-A.x)+E[2]*(B.z-A.z))>0?-1:1};
 OmbreMoteur.dragon('suie',{
  pal:'suieFumee',
  teintes:{
   suieFumee:['#060509','#2b2731','#9a93a6','#ff5a6a'],   // fumée de charbon, liseré cendre, braise rouge
   suieLame: ['#040306','#17141c','#c9b8ff','#ff5a6a'],   // acier noir poli, liseré rouge
   suieYeux: ['#14200a','#d8ff7a','#f6ffe0','#d8ff6a'],   // yeux de la bête (comme l'icône)
   suieBouclier:['#0c2a1e','#a6efd0','#effff8','#b8ffd8'],// Protection de la cible : verre vert pâle
   suieBraise:['#1a0606','#5a1414','#ffc0a0','#ff5a3a']    // braises froides
  },

  /* ------------------------------------------------------------ Coup bas (melee : course 380, armé 190+90, coup à 660) */
  basic:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,dg=null,tr=null,amb=null;
   try{
    // ambiance : simple frémissement, le sable se voile de suie pendant la course et le coup
    amb=c.nuit({force:.2,ms:1000,monte:160,retour:320,teinte:'#1a0b24',tk:.3});
    // sillage de suie pendant la course
    tr=c.traineeDouce(()=>J.wp(u,.55),380,{pal:'suieFumee',taille:1.25,life:300,up:.3,gl:.3,cad:30});
    c.emettre(560,(ph)=>{if(Math.random()<.35)c.suie(J.wp(u,.3),1,{pal:'suieFumee',sp:.6,up:.8,taille:.8,life:600,braise:Math.random()<.4})});
    // dague : se forme dans la fumée à côté de Suie pendant l'armé, puis plonge vers le bas de la cible
    const A=()=>{const p=J.wp(u,1.05),q=c.versCam(J.wp(t,.5),.35);return{x:p.x+(q.x-p.x)*.15,y:p.y+1.3,z:p.z+(q.z-p.z)*.15}};
    const B=()=>{const q=c.versCam(J.wp(t,1.05),.8);return{x:q.x,y:Math.max(.8,q.y),z:q.z}};
    const vA=c.VV(),vB=c.VV(),d=c.VV();
    dg=c.dague3({sc:1.7,life:1100,pal:'suieLame',rimF:1,emi:0,pop:200,age:-380},(r,ph,tt)=>{
     const a=A(),b=B();vA.set(a.x,a.y,a.z);vB.set(b.x,b.y,b.z);
     let k=tt<190?0:Math.min(1,(tt-190)/90);k=k*k*(3-2*k);   // 190 ms d'armé, 90 ms de frappe
     r.p.copy(vA).lerp(vB,k);if(tt>290)r.p.copy(vB);
     d.copy(vB).sub(vA);if(tt<190)d.set(d.x*.3,1,d.z*.3);   // pointe levée pendant l'armé
     c.axes(r.q,d,{x:0,y:1,z:0});r.sc=1.7});
    if(!c.petit())c.nuage({x:A().x,y:A().y,z:A().z},c.n2(3,6),{pal:'suieFumee',etal:200,taille:1.3,sp:.3,up:.2,life:300,gl:.4,age:-300});
    await J.melee(u,t,()=>{fait=true;ap();c.ranger(dg,100);
     const P=c.versCam(J.wp(t,.95),.5),S=c.sol(t);
     impact(c,t);
    });
   }finally{if(!fait)ap();if(dg)c.ranger(dg,240);if(amb)amb(260);}
  },

  /* ------------------------------------------------------------ Embuscade (brouillardMortel : faceTo 140, 440, 260 → coup, 380) */
  special:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,mains=[],bete=[],yeux=[],rest=null,ombres=[];
   try{
    await J.faceTo(u,J.upos(t));J.jaw(u,1);J.pose(u,{b:.32},260);
    // ambiance : le terrain plonge dans une fumée de cheminée (décor seul : dragons et étiquettes restent lisibles),
    // l'ombre de la cible s'étire vers Suie : c'est d'elle que sortent la bête et les mains
    rest=c.nuit({force:.52,ms:1350,monte:260,retour:380,teinte:'#1a0b24',tk:.4,desat:.3,brouillard:.6});
    const k0=(c.ecran().r[0]*(J.upos(t).x-J.upos(u).x)+c.ecran().r[2]*(J.upos(t).z-J.upos(u).z))>0?-1:1,S=c.sol(t),bk=c.lateral(t,k0,3,1.3),sz=Math.max(1,(t.m&&t.m.size)||1)*1.25;
    // flaque de fumée qui s'étend sous la cible, brume qui roule au sol
    c.tache(S,1.9,{pal:'suieFumee',vite:520,life:1500,fissures:1,gl:.6});
    ombres=c.ombresLongues([t],{ms:1250,long:2.6,vite:520,cote:k0,pal:'suieFumee'});
    const brume=[];c.emettre(520,(ph)=>{if(Math.random()<(c.petit()?.25:.55)){const cc=c.versCam(S,-1),a=Math.atan2(cc.z-S.z,cc.x-S.x)+(Math.random()<.5?1:-1)*(1.57+(Math.random()-.5)*.7),r=1.5+Math.random()*.6;
      brume.push(...c.nuage({x:S.x+Math.cos(a)*r,y:.22,z:S.z+Math.sin(a)*r},1,{pal:'suieFumee',sp:.4,up:.05,taille:.8,life:700,grandit:.6,vx:-Math.cos(a)*.5,vz:-Math.sin(a)*.5}))}});
    // la bête de fumée se lève DERRIÈRE la cible : masse de fumée + deux yeux qui s'ouvrent
    bete=c.nuage({x:bk.x,y:1.6*sz,z:bk.z},c.n2(12,20),{pal:'suieFumee',sp:.22,up:.18,taille:2.1*sz,life:1300,etale:1.1,etaleY:1,etal:300,grandit:.6,gl:.9,a:1});
    // volutes qui s'enroulent autour de la bête (fumée qui tourne)
    const tb=performance.now();bete.push(c.emettre(900,()=>{if(Math.random()<(c.petit()?.3:.65)){const a=(performance.now()-tb)*.006+Math.random()*.8,E=c.ecran(),l=Math.hypot(E.r[0],E.r[2])||1,r=1.1*sz;
     bete.push(...c.nuage({x:bk.x+E.r[0]/l*Math.cos(a)*r,y:(1.5+Math.sin(a)*.6)*sz,z:bk.z+E.r[2]/l*Math.cos(a)*r},1,{pal:'suieFumee',sp:0,up:.1,taille:.8*sz,life:560,grandit:.7,gl:.6,opt:1,vx:-E.r[0]/l*Math.sin(a)*1.4,vz:-E.r[2]/l*Math.sin(a)*1.4}))}}));
    // lueur de braise derrière la bête : sa silhouette se détache aussi sur les décors sombres
    bete.push(c.halo({x:bk.x,y:1.5*sz,z:bk.z},3.2*sz,{pal:'suieBraise',life:1300,a:.4,puls:1}));
    const ey=(k)=>()=>{const E=c.ecran(),l=Math.hypot(E.r[0],E.r[2])||1;return{x:bk.x+E.r[0]/l*k*.4*sz,y:1.85*sz,z:bk.z+E.r[2]/l*k*.4*sz}};
    // yeux de la bête : globe vert pâle en volume, pupille fendue noire, petit halo doux (plus d'ovales plats)
    for(const k of [-1,1]){const P=ey(k)(),cv=c.versCam(P,.12);
     yeux.push(c.obj('orbe',P,{col:'#d8ff7a',rim:'#f6ffe0',rimF:1.2,emi:1.1,sx:.2*sz,sy:.12*sz,sz:.08*sz,rz:k*.25,life:1150,age:-260,pop:240,lie:1,puls:1}));
     yeux.push(c.obj('pointe',{x:cv.x,y:cv.y-.07*sz,z:cv.z},{col:'#050308',rim:'#1a0a0a',rimF:.2,sx:.035*sz,sy:.2*sz,sz:.03*sz,life:1150,age:-300,pop:260,lie:1}));
     yeux.push(c.halo(ey(k),.8*sz,{pal:'suieYeux',life:1150,age:-300,puls:1,a:.6}))}
    // griffes de la bête qui sortent de la fumée et se tendent vers la cible
    for(const k of [-1,1]){const G=c.lateral(t,k0,2.4*sz,1+k*.35);yeux.push(c.griffe3(G,{vers:S,pal:'suieLame',haut:1.25*sz,larg:.34*sz,vite:260,life:1300,age:-380-(k+1)*40,rimF:1.3,penche:.45}))}
    // deux mains d'ombre griffues sortent du sol sur les côtés de la cible et se referment au coup
    const sols=[];
    for(const k of [-1,1]){const P=c.lateral(t,k,(k===k0?(c.petit()?1.05:1.3):1.2)*sz,k===k0?-.2:.6);
     mains.push(...c.main3(P,{vers:J.upos(t),haut:(k===k0?(c.petit()?1.6:2.1):1.7)*sz,pal:'suieLame',mat:'ombre',rimF:1.1,vite:380,ferme:560,serre:150,life:1400,age:-120,gauche:k<0,penche:.35}));
     c.ombreSol(P,.7,{life:1300});
     if(k===k0)sols.push(...c.nuage({x:P.x,y:.2,z:P.z},c.n2(2,4),{pal:'suieFumee',sp:.5,up:.3,taille:.9,life:800,etal:150}))}
    await J.tw(440,p=>{},J.easeOut);
    await J.tw(260,p=>{},J.easeOut);
    fait=true;ap();
    const P=c.versCam(J.wp(t,.95),.5);
    J.shake(240);
    for(const d of (c.petit()?[1.7,2.4]:[1.2,1.8,2.4])){const G=c.lateral(t,k0,d*sz,.2*(d-1));c.griffe3(G,{vers:S,pal:'suieLame',haut:(1.5-.25*(d-1.2))*sz,larg:.42*sz,vite:110,life:700,rimF:1.1,age:-(d-1.2)*60})}
    impact(c,t,{palE:'suieYeux'});
    c.ranger(yeux,90);c.ranger(mains,110);c.ranger(bete,140);c.ranger(brume,160);c.ranger(sols,160);c.ranger(ombres,200);
    await J.tw(380,p=>{},J.easeIn);
    J.pose(u,{b:0},200);
   }finally{if(!fait)ap();J.jaw(u,0);c.ranger(mains,230);c.ranger(bete,260);c.ranger(yeux,120);c.ranger(ombres,200);if(rest)rest(300);}
  },

  /* ------------------------------------------------------------ Assassinat (pluie… : faceTo 140, pose 240, 380, 640 dont coup à 179) */
  ult:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,dg=[],bou=[],rest=null;const pluie=[],nuB=[];
   try{
    await J.faceTo(u,J.upos(t));
    await J.pose(u,{r:-1.5,l:-1.5,b:-.55},240);J.jaw(u,1);
    // ambiance : la nuit tombe d'un coup sur le terrain (couleur qui se retire), au coup un éclair de braise découpe les silhouettes
    rest=c.nuit({force:.72,ms:1450,monte:280,retour:420,teinte:'#1c0610',tk:.45,desat:.45,brouillard:.8});
    const S=c.sol(t),sz=Math.max(1,(t.m&&t.m.size)||1)*1.25,cib=()=>c.versCam(J.wp(t,.95),.6);
    // grande dague noire qui se forme dans la fumée au-dessus de Suie, pointe vers la cible
    const haut=()=>{const p=J.wp(u,1.6),q=J.upos(t);return{x:p.x+(q.x-p.x)*.55,y:p.y+1.1,z:p.z+(q.z-p.z)*.55}};
    c.nuage(haut(),c.n2(4,8),{pal:'suieFumee',sp:.5,up:.3,taille:1,life:450,gl:.5});
    c.halo(haut,2,{pal:'suieBraise',life:480,puls:1,a:.6});
    const vA=c.VV(),vB=c.VV(),d=c.VV();let tHit=0;
    dg=c.dague3({sc:2.6,life:1600,pal:'suieLame',rimF:1.2,pop:260},(r,ph,tt)=>{
     const a=haut(),b=cib();vA.set(a.x,a.y,a.z);vB.set(b.x,b.y,b.z);
     // 0..380 : se forme et vise ; 380..559 : plonge ; puis reste plantée
     let k=tt<380?0:Math.min(1,(tt-380)/179);k=k*k*k;
     d.copy(vB).sub(vA);r.p.copy(vA).addScaledVector(d,k*.62);
     if(tt<380){r.p.y+=Math.sin(tt*.012)*.08}
     c.axes(r.q,d,{x:0,y:1,z:0});r.sc=2.6*(tt>559?1-.15*Math.min(1,(tt-559)/300):1)});
    c.traineeDouce(()=>{const r=dg.rig;return r&&r.t>420?{x:r.p.x,y:r.p.y,z:r.p.z}:null},940,{pal:'suieFumee',taille:.9,life:300,cad:35,gl:.4});
    await J.tw(380,p=>{},J.easeOut);
    // la Protection de la cible apparaît : bouclier d'éclats de verre vert pâle entre Suie et la cible (à hauteur du corps)
    const dirC=c.hdir(J.upos(t),J.upos(u)),C0={x:S.x+dirC.x*.95*sz,y:1.05*sz,z:S.z+dirC.z*.95*sz},n=c.petit()?7:16;
    const cv=c.versCam(S,1),nx=dirC.x*.6+(cv.x-S.x),nz=dirC.z*.6+(cv.z-S.z),nl=Math.hypot(nx,nz)||1,tg={x:-nz/nl,z:nx/nl},ryB=Math.atan2(nx,nz);
    for(let i=0;i<n;i++){const a=i/n*6.283,r=(i%2?.5:.85)*sz,ox=Math.cos(a)*r,oy=Math.sin(a)*r;
     const e=c.obj('eclat',{x:C0.x+tg.x*ox,y:C0.y+oy,z:C0.z+tg.z*ox},{pal:'suieBouclier',mat:'miroir',sc:(.36+.12*(i%3))*sz,rx:(i%3-1)*.3,ry:ryB+(i%2-.5)*.4,rz:a,life:2600,pop:180,age:-i*12,emi:.3,rimF:1.2,lie:1});
     if(e)bou.push(e)}
    bou.push(c.halo(C0,1.8*sz,{pal:'suieBouclier',life:900,a:.45}));
    // (corr. 1) la PLUIE d'aiguilles d'origine revient en vraies petites dagues de suie : un nuage de suie roule derrière la cible
    // (côté sans étiquette), puis des dagues noires à liseré rouge tombent autour de la cible ET de ses voisins et se plantent
    const voisins=[t,...J.foes(u).filter(x=>x&&x.m&&!x.dead&&x!==t).sort((a,b)=>J.upos(a).distanceTo(J.upos(t))-J.upos(b).distanceTo(J.upos(t))).slice(0,2)];
    const F0=c.fond(t,.7);
    nuB.push(...c.nuage({x:F0.x,y:1.6*sz,z:F0.z},c.n2(7,12),{pal:'suieFumee',sp:.25,up:.12,taille:1.6*sz,life:950,etale:1.1,etaleY:.55,etal:220,grandit:.35,gl:.7,a:1}));
    nuB.push(c.halo({x:F0.x,y:1.5*sz,z:F0.z},3*sz,{pal:'suieBraise',life:900,a:.35,puls:1}));
    voisins.forEach((x,j)=>{const Sx=c.sol(x),fx=c.fond(x,.8);
     pluie.push(...c.nuage({x:fx.x,y:.35,z:fx.z},c.n2(2,4),{pal:'suieFumee',sp:.35,up:.05,taille:.9,life:820,etale:.9,etaleY:.2,grandit:.5,gl:.5,age:-60*j}));
     const nd=c.petit()?(j?2:3):(j?4:6);
     for(let i=0;i<nd;i++){const k=i%2?1:-1,P=i<2?c.lateral(x,k,c.R(.75,1.15),c.R(.05,.45)):c.fond(x,c.R(.45,.95),c.R(-.7,.7)),y0=2.3+c.R(0,.5);
      const dl=40+i*28+j*45,dur=140,ang=c.R(-.25,.25);
      pluie.push(...c.dague3({sc:.42,life:dl+dur+520,age:-dl-380,pal:'suieLame',rimF:1.4,emi:.15,pop:60,fout:220},(r,ph,tt)=>{
       let q=Math.min(1,tt/dur);q=q*q;r.p.set(P.x+ang*.5*(1-q),y0+(.32-y0)*q,P.z);c.axes(r.q,{x:Math.sin(ang)*.3,y:-1,z:0},{x:1,y:0,z:0});r.sc=.42}));
      pluie.push(c.halo({x:P.x,y:.2,z:P.z},.7,{pal:'suieBraise',life:260,age:-dl-380-dur,a:.8}));
      c.suie({x:P.x,y:.15,z:P.z},c.n2(1,3),{pal:'suieFumee',sp:1.6,up:.6,grav:5,taille:.9,braise:true,life:420,age:-dl-380-dur,opt:1})}
     if(x!==t)c.tache(Sx,1.1,{pal:'suieFumee',fissures:1,vite:260,life:1150,gl:.8,age:-420-60*j})});
    await J.tw(640,p=>{
     if(p>.28&&!fait){fait=true;ap();
      const P=cib();J.shake(320);c.ranger(dg,130);c.contreJour([t],{pal:'suieBraise',ms:380,teinte:'#1c0610'});
      c.eclair(C0,.8,{pal:'suieBouclier'});c.eclair(P,.6,{pal:'suieBraise'});
      // le bouclier vole en éclats
      const Er=c.ecran().r,El=Math.hypot(Er[0],Er[2])||1;bou.forEach(e=>{if(!e||e.k!==undefined)return;const dy=e.y-C0.y,sg=-vers(c,u,t),v=c.R(3,6);
       // assemblage : les éclats du haut (là où naît le chiffre de dégâts) s'éteignent net ; ceux du bas volent à plat et retombent
       if(dy>.15*sz){c.ranger(e,110);return}e.lie=0;e.vx=Er[0]/El*sg*v;e.vy=c.R(-.6,.4);e.vz=Er[2]/El*sg*v;
       e.grav=4;e.sol=1;e.wx=c.R(-9,9);e.wy=c.R(-9,9);e.wz=c.R(-9,9);e.life=e.age+c.R(600,900);e.fout=260});
      // aiguilles d'ombre qui jaillissent du sol derrière et autour de la cible
      const k0=vers(c,u,t);for(const k of [k0,-k0])for(const d of [2,2.5,3]){if(c.petit()&&d===2.5)continue;const G=c.lateral(t,k,d*sz,k===k0?.1+.25*(d-1):1.2);c.griffe3(G,{vers:S,pal:'suieLame',haut:(1.7-.35*(d-1.5))*sz,larg:.26*sz,penche:.12,vite:100,life:820,rimF:1.2,age:-(d-1)*70})}

      impact(c,t,{f:1.15,gl:.9,vie:1200});
      c.onde(S,.4,2.1,{pal:'suieFumee',life:520});
      c.tache(S,1.25,{pal:'suieBraise',fissures:1,vite:180,life:1200,gl:1});c.ranger(nuB,140);
      for(const k of [-1,1]){const L=c.lateral(t,k,1,.35);
       c.etincelles({x:L.x,y:.2,z:L.z},c.n2(14,22),{pal:'suieBraise',sp:4.5,up:1.4,grav:7,life:620,taille:1.1,braise:true,ecran:1,cote:k});
       c.suie({x:L.x,y:.2,z:L.z},c.n2(6,10),{pal:'suieFumee',sp:3,up:.9,grav:4,taille:1.2,braise:true,life:760,ecran:1,cote:k});
       c.nuage({x:L.x,y:.25,z:L.z},c.n2(2,4),{pal:'suieFumee',sp:1.4,up:.1,taille:.9,life:600,gl:.6,ecran:1,cote:k})}
     }},J.lin);
   }finally{if(!fait)ap();J.jaw(u,0);c.ranger(dg,260);c.ranger(bou.filter(e=>e&&e.lie),200);c.ranger(pluie,240);c.ranger(nuB,200);if(rest)rest(320);}
  },

  /* ------------------------------------------------------------ ciné longue : début (charge d'origine : 220 + 5×210 + 160) */
  charge:async(u,t,col,c)=>{const J=c.jeu,m=u.m;
   // ambiance : Suie se dissout, le terrain s'éteint, les cinq ombres aux yeux rouges s'allument dans le noir
   const amb=c.nuit({force:.62,ms:1430,monte:220,retour:300,teinte:'#160814',tk:.4,desat:.35});
   try{
   c.nuage(J.wp(u,.8),c.n2(5,10),{pal:'suieFumee',sp:1.2,up:.6,taille:1.2,life:900,gl:.4});
   c.suie(J.wp(u,.8),c.n2(6,12),{pal:'suieFumee',sp:2,up:1.5,braise:true});
   await J.tw(220,p=>m.inner.scale.setScalar(Math.max(.01,1-p)));
   const P0=J.upos(t),cb=c.versCam(c.sol(t),-1),a0=Math.atan2(cb.z-P0.z,cb.x-P0.x);
   for(let i=0;i<5;i++){const a=a0+[-1.3,.65,-.65,1.3,0][i],P={x:P0.x+Math.cos(a)*2.4,y:0,z:P0.z+Math.sin(a)*2.4};
    c.nuage({x:P.x,y:.6,z:P.z},c.n2(2,4),{pal:'suieFumee',sp:.3,up:.3,taille:.75,life:420,etale:.2,gl:.4});
    c.oeil({x:P.x,y:1.4,z:P.z},.5,{pal:'suieBraise',ouvre:120,ferme:120,life:420,gl:1});
    c.tache(P,.9,{pal:'suieFumee',vite:160,life:700});
    c.etincelles({x:P.x,y:1,z:P.z},c.n2(3,6),{pal:'suieBraise',sp:2,up:2,life:420});
    await J.wait(210)}
   c.nuage(J.wp(u,.8),c.n2(4,8),{pal:'suieFumee',sp:1.4,up:.6,taille:1.1,life:700});
   await J.tw(160,p=>m.inner.scale.setScalar(Math.max(.01,p)))}finally{try{if(m&&m.inner)m.inner.scale.setScalar(1)}catch(e){}amb(200)}},
  /* ciné longue : fin (fin d'origine : deux barres rouges croisées, attente 600) */
  fin:async(u,t,col,c)=>{const J=c.jeu,sz=(t.m&&t.m.size)||1;
   c.contreJour([t],{pal:'suieBraise',ms:420,teinte:'#1c0610'});
   const P=c.versCam(J.wp(t,1),.6);
   for(const k of [-1,1]){const l=c.obj('lame',{x:P.x,y:P.y,z:P.z},{pal:'suieLame',sc:1.25*sz,life:650,pop:90,emi:.5,rimF:1.4,rz:k*.8,ry:0,rx:0,wz:k*-3,fout:300});
    c.etincelles(P,c.n2(6,12),{pal:'suieBraise',sp:3,life:500})}
   c.eclair(P,.8,{pal:'suieBraise'});
   await J.wait(600)}
 });
})();

/* ===== ombre_miasme.js ===== */
/* Miasme (wyverne venimeuse : violet, vert acide, dard). N'appelle que OmbreMoteur (+ l'animation d'origine du jeu, rejouée telle quelle).
   Retour du propriétaire (15/12) : « garde les bases ». Chaque attaque REJOUE son animation d'origine (mêmes durées, même moment des
   dégâts, puisque c'est elle qui appelle ap) et on ajoute par-dessus des couches en volume, au sol, de lumière et de particules.
   basic  « Morsure venimeuse » (miasme.basic : course, morsure) : bave verte qui goutte pendant la course ; à la morsure, une mâchoire
                             fantôme de crocs d'ivoire (vrais crocs en volume) se referme sur le flanc de la cible, venin qui gicle,
                             flaque d'acide qui bouillonne.
   special « Souffle corrosif » (pluieDeCorbeaux : nuée de corbeaux) : brume toxique au sol, flaque d'acide qui bouillonne sous la cible,
                             la Protection de la cible (bouclier de métal) apparaît quand les corbeaux plongent puis FOND sous l'acide
                             (morceaux qui s'affaissent en gouttant), plumes noires en volume arrachées, éclaboussures d'acide.
   ult « Pandémie » (toileEtMalediction : toile, chaînes, faux) : la nuit verte tombe, un grand crâne d'os verdâtre (comme l'icône) se lève
                             dans la fumée toxique entre les deux camps et souffle sa peste vers les cibles ; chaînes en volume qui
                             tiennent chaque cible au sol, flaques qui bouillonnent ; au coup, éclair vert, venin, onde.
   charge / fin (ultime en ciné longue) : animations d'origine + flaque d'acide, bulles, brume et spores ; fin : poison qui bouillonne.
   Durées et moment des dégâts = ceux d'origine (c'est l'animation d'origine qui tourne). */
(()=>{if(!window.OmbreMoteur)return;
 const ID='miasme',CINES={special:'pluieDeCorbeaux',ult:'toileEtMalediction'};
 const vers=(c,u,t)=>{const E=c.ecran().r,A=c.jeu.upos(u),B=c.jeu.upos(t);return (E[0]*(B.x-A.x)+E[2]*(B.z-A.z))>0?-1:1};
 const taille=t=>Math.max(1,(t&&t.m&&t.m.size)||1);
 const wp=(J,u,h)=>{try{return u&&u.m?J.wp(u,h):null}catch(e){return null}};
 // l'animation d'origine du jeu (celle qui tournait avant) : c'est elle qui appelle ap au bon moment
 function origine(c,k,u,t,ap){const J=c.jeu,ab=c.ab;
  if(CINES[k]&&window.Cine&&Cine.ALL_CINES&&Cine.ALL_CINES[CINES[k]])return Cine.ALL_CINES[CINES[k]](u,t,ap,ab,k==='ult');
  const O=OmbreMoteur._orig[ID],o=O&&O.anim[k];if(o)return o(u,t,ap);
  const f=ab&&ab.a&&((k==='ult'?J.U[ab.a[0]]:null)||J.A[ab.a[0]]||J.U[ab.a[0]]);return f?f(u,t,ap,ab.a[1]):J.melee(u,t,ap)}
 // déroulé parallèle (temps du jeu) ; s'arrête quand l'attaque est finie ou si on quitte le combat
 function suite(c,etat,fn){const g=c.jeu.G();(async()=>{try{await fn(()=>etat.fini||c.jeu.G()!==g)}catch(e){console.error('OmbreMoteur '+ID,e)}})()}
 // impact BAS : flaque d'acide, venin et bulles lancés depuis les deux flancs (jamais devant les chiffres, nés au-dessus de la tête)
 function acide(c,t,o={}){if(!t||!t.m)return;const S=c.sol(t),f=o.f||1,P0=c.derriere(t,.3);
  c.tache(S,1.6*f,{pal:'miasmeSol',fissures:1,vite:220,life:o.vie||1200,gl:.9});
  // plusieurs cibles : SEULEMENT au sol (rien devant les chiffres des autres cibles)
  if(o.bas){c.onde(S,.4,1.8*f,{pal:'miasmeVenin',life:520});return}
  c.eclair({x:P0.x,y:.25,z:P0.z},(c.petit()?.35:.55)*f,{pal:'miasmeVenin'});
  if(!o.bas)c.bulles({x:S.x,y:.05,z:S.z},c.n2(3,7),{pal:'miasmeVenin',etale:.9*f,vy:.7,taille:.9,life:800,etal:300});
  for(const k of [-1,1]){const L=c.lateral(t,k,.9,.3),Q={x:L.x,y:.3,z:L.z};
   c.gouttes(Q,c.n2(4,8)*f|0,{pal:'miasmeVenin',sp:3.6*f,up:o.bas?.6:2.2,grav:11,taille:1.1,life:620,ecran:1,cote:k});
   c.etincelles(Q,c.n2(3,6)*f|0,{pal:'miasmeVenin',sp:4.5*f,up:o.bas?.1:.3,grav:7,life:340,taille:1,ecran:1,cote:k});
   if(!c.petit()&&!o.bas)c.nuage({x:L.x,y:.25,z:L.z},2,{pal:'miasmeBrume',sp:.9,up:.15,taille:.9,life:650,vx:c.ecran().r[0]*k*.8,vz:c.ecran().r[2]*k*.8,gl:.8,a:.85})}}
 // flaque d'acide qui s'étend et bouillonne (sol), o.ms
 function flaque(c,S,r,o={}){const L=[],D=o.dans;L.push(c.tache(S,r,{pal:'miasmeSol',fissures:1,vite:o.vite||600,life:o.ms||1400,gl:.75}));
  L.push(c.emettre((o.ms||1400)*.8,()=>{if(Math.random()<(c.petit()?.18:.4)){const a=Math.random()*6.283,d=Math.random()*r*.8;
   const b=c.bulles({x:S.x+Math.cos(a)*d,y:.04,z:S.z+Math.sin(a)*d},1,{pal:'miasmeVenin',etale:.1,vy:.45,taille:.8,life:650});if(D&&b)D.push(...b.filter(Boolean))}}));
  return L.filter(Boolean)}

 OmbreMoteur.dragon(ID,{
  pal:'poison',
  teintes:{
   miasmeVenin:  ['#0e2a06','#9cff57','#eaffd0','#b7f36b'],   // venin acide (icône, planche : #CAFF4D / #7AF02E)
   miasmeBrume:  ['#100818','#3a2a52','#c8ff8a','#9cff57'],   // brume toxique : cœur violet sombre, lueur verte
   miasmeSol:    ['#120a18','#2c3a14','#d6ff9e','#7dff3a'],   // flaque d'acide, fissures vertes
   miasmeCroc:   ['#2a0f3a','#efe6cf','#fbfff0','#b7f36b'],   // crocs d'ivoire, liseré de venin
   miasmeCrane:  ['#1e2a14','#e2efc6','#f8fff0','#9cff57'],   // crâne de peste (icône de Pandémie)
   miasmeMetal:  ['#1a1e1c','#7d8882','#eef8f0','#9cff57'],   // Protection de la cible : métal, liseré d'acide
   miasmePlume:  ['#07040c','#1f1433','#b48cff','#9cff57'],   // plumes de corbeau : noir, reflet violet
   miasmeChaine: ['#0c0814','#3b2a5e','#d2b4ff','#9cff57'],   // chaînes de la toile maudite
   miasmeVert:   ['#0a1f06','#4fae2a','#e4ffc0','#b7f36b']    // (corr. 1) brume toxique VERTE de l'icône
  },

  /* ------------------------------------------------------------ Morsure venimeuse (miasme.basic : course 340, 130, morsure 90 → coup, 140) */
  basic:async(u,t,ap,c)=>{const J=c.jeu,etat={fini:false},L=[];let coup=false,amb=null,crocs=[];
   const ap2=()=>{if(coup)return;coup=true;ap();
    try{const S=c.sol(t);acide(c,t);c.ranger(crocs,170);J.shake(120)}catch(e){console.error('OmbreMoteur '+ID,e)}};
   try{
    amb=c.nuit({force:.2,ms:900,monte:140,retour:300,teinte:'#0c1a06',tk:.4});
    // bave verte qui goutte de la gueule pendant la course, sillage de miasme
    L.push(c.emettre(560,()=>{if(Math.random()<.45){const g=J.mouthP(u);if(g)c.gouttes({x:g.x,y:g.y,z:g.z},1,{pal:'miasmeVenin',sp:.4,up:.2,grav:9,taille:.8,life:420})}}));
    L.push(c.traineeDouce(()=>wp(J,u,.5),360,{pal:'miasmeBrume',taille:.85,life:420,up:.2,gl:.7,cad:40}));
    // mâchoire fantôme : crocs d'ivoire (vrais crocs en volume) sur le flanc de la cible tourné vers Miasme, qui se referment à la morsure
    suite(c,etat,async(stop)=>{await J.wait(290);if(stop()||coup)return;
     crocs=machoire(c,u,t,()=>coup);
     c.halo(()=>{const P=crocs.centre;return P},1.4*taille(t),{pal:'miasmeVenin',life:420,a:.45});});
    await origine(c,'basic',u,t,ap2);
   }finally{etat.fini=true;if(!coup){coup=true;ap()}c.ranger(crocs,150);c.ranger(L,150);if(amb)amb(250);}
  },

  /* ------------------------------------------------------------ Souffle corrosif (pluieDeCorbeaux : faceTo, 480 ronde, 360 plongeon → coup, 300) */
  special:async(u,t,ap,c)=>{const J=c.jeu,etat={fini:false},L=[],chute=[];let coup=false,amb=null,bou=[],brou=[];
   const k0=vers(c,u,t),sz=taille(t);
   const ap2=()=>{if(coup)return;coup=true;ap();
    try{acide(c,t,{f:1.1,vie:1300});c.ranger(brou,220);c.ranger(chute,140);   // assemblage : les plumes qui tombent s'éteignent au coup (elles passaient sur le chiffre)
     // la Protection fond : les morceaux s'affaissent, gouttent et se dissolvent
     bou.forEach(e=>{if(!e||e.sorte!=='eclat')return;e.lie=0;e.vx=c.rs()*.6;e.vz=c.rs()*.6;e.vy=c.R(-.2,.4);e.grav=2.2;e.sol=1;e.rebond=0;e.wx=c.R(-2,2);e.wz=c.R(-2,2);e.life=e.age+c.R(520,760);e.fout=420;
      c.gouttes({x:e.x,y:e.y,z:e.z},1,{pal:'miasmeVenin',sp:.3,up:.1,grav:8,taille:.9,life:500})});
     c.ranger(bou.filter(e=>e&&e.sorte!=='eclat'),120);
     // plumes noires arrachées, lancées à plat vers les côtés
     for(const k of [-1,1]){const P=c.lateral(t,k,.8,.2);c.plumes3({x:P.x,y:.55*sz,z:P.z},c.n2(4,8),{pal:'miasmePlume',sp:3,up:.25,taille:.85,life:1300,ecran:1,cote:k})}   // assemblage : plumes plus basses, à plat (le chiffre de dégâts naît au-dessus)
    }catch(e){console.error('OmbreMoteur '+ID,e)}};
   try{
    amb=c.nuit({force:.46,ms:1500,monte:260,retour:420,teinte:'#160a22',tk:.45,desat:.3,brouillard:.6});
    suite(c,etat,async(stop)=>{
     await J.wait(140);if(stop())return;const S=c.sol(t);
     L.push(...flaque(c,S,1.7,{ms:1300,vite:700}));
     brou=c.brouillard([t],{ms:1200,pal:'miasmeBrume',a:.75,dense:.55});
     // les corbeaux tournent : des plumes noires tombent autour de la cible, derrière et sur les côtés
     L.push(c.emettre(480,()=>{if(Math.random()<(c.petit()?.15:.35)){const P=c.arc(t,5,c.R(1.4,2.4),1.5)[Math.random()*5|0];
      chute.push(...c.plumes3({x:P.x,y:c.R(1.2,1.9)*sz,z:P.z},1,{pal:'miasmePlume',sp:.4,up:.1,grav:1.2,taille:.8,life:1100}))}}));
     await J.wait(470);if(stop()||coup)return;
     // la Protection de la cible apparaît (bouclier rond de métal) quand les corbeaux plongent
     bou=bouclier(c,u,t);
     await J.wait(200);if(stop()||coup)return;
     // l'acide commence à ronger : premières gouttes, fumée verte
     bou.filter(e=>e&&e.sorte==='eclat').slice(0,c.petit()?2:5).forEach(e=>c.gouttes({x:e.x,y:e.y,z:e.z},1,{pal:'miasmeVenin',sp:.2,up:.1,grav:8,life:400}));
     // (corr. 1) le SOUFFLE CORROSIF : jet de brume verte de la gueule de Miasme jusqu'au bouclier de la cible
     const A0=J.mouthP(u),B0=bou.length&&bou[bou.length-1]&&bou[bou.length-1].x!==undefined?bou[bou.length-1]:wp(J,t,.9);if(!A0||!B0)return;
     const A={x:A0.x,y:A0.y,z:A0.z},B={x:B0.x,y:B0.y,z:B0.z},t0=performance.now();
     L.push(c.emettre(340,()=>{if(coup)return;for(let i=0;i<(c.petit()?1:3);i++){const s=Math.random()*Math.min(1,(performance.now()-t0)/180),P={x:A.x+(B.x-A.x)*s,y:A.y+(B.y-A.y)*s,z:A.z+(B.z-A.z)*s};
      L.push(...c.nuage(P,1,{pal:'miasmeVert',sp:.15,up:.1,taille:c.R(.45,.75)+.4*s,life:c.R(260,380),grandit:.8,gl:.9,a:.9,vx:(B.x-A.x)*1.2,vz:(B.z-A.z)*1.2,opt:i>0?1:0}));
      if(Math.random()<.5)c.gouttes(P,1,{pal:'miasmeVenin',sp:.3,up:.1,grav:6,taille:.7,life:360,opt:1})}}));
    });
    await origine(c,'special',u,t,ap2);
   }finally{etat.fini=true;if(!coup){coup=true;ap()}c.ranger(bou.filter(e=>e&&e.lie),180);c.ranger(brou,200);c.ranger(L,150);if(amb)amb(300);}
  },

  /* ------------------------------------------------------------ Pandémie (toileEtMalediction : faceTo, 460 toile, 480 faux dont coup à 45 %, 280) */
  ult:async(u,t,ap,c)=>{const J=c.jeu,etat={fini:false},L=[];let coup=false,amb=null,cr=[],ch=[],brou=[];
   const fs=J.foes(u).filter(x=>x&&!x.dead&&x.m);
   const ap2=()=>{if(coup)return;coup=true;ap();
    try{c.ranger(cr,80);c.ranger(ch,140);c.ranger(brou,90);L.forEach(e=>{if(e&&e.k===-1)e.life=e.age});c.ranger(L.filter(e=>e&&(e.k===3||e.k===25)),60);
     c.nuit({force:.8,ms:440,monte:50,retour:280,sil:1,tk:.5,teinte:'#06140a',desat:.4});
     fs.forEach(x=>{if(x.dead||!x.m)return;acide(c,x,{f:c.petit()?.8:1,vie:1300,bas:1})});
    }catch(e){console.error('OmbreMoteur '+ID,e)}};
   try{
    amb=c.nuit({force:.72,ms:1750,monte:300,retour:450,teinte:'#08160a',tk:.5,desat:.42,froid:.25,coul:'#d2ff9e'});   // brume : c.brouillard ci-dessous, rangée au coup
    suite(c,etat,async(stop)=>{
     await J.wait(140);if(stop())return;
     // sous chaque cible : flaque d'acide qui s'étend et bouillonne, spores qui montent
     fs.forEach(x=>{if(x.dead)return;const S=c.sol(x);L.push(...flaque(c,S,1.5,{ms:1200,vite:500,dans:L}));
      L.push(c.emettre(900,()=>{if(!coup&&Math.random()<(c.petit()?.1:.25))L.push(...c.etincelles({x:S.x+c.rs()*2,y:.1,z:S.z+c.rs()*2},1,{pal:'miasmeVenin',sp:.2,up:.7,grav:-.3,life:600,taille:.8}))}))});
     brou=c.brouillard(fs,{ms:1300,pal:'miasmeBrume',a:.8,dense:.6});
     // chaînes en volume qui tiennent chaque cible au sol (derrière et sur ses côtés, jamais côté caméra)
     fs.forEach(x=>{if(x.dead)return;const pts=c.arc(x,(c.petit()||fs.length>3)?1:2,2,1.25);pts.forEach(P=>{ch.push(...c.chaine3({x:P.x,y:.05,z:P.z},()=>wp(J,x,.5)||c.sol(x),1300,{pal:'miasmeChaine',mat:'miroir',sc:.21,vite:380,mou:.5,rimF:1.3,emi:.3}));
      c.ombreSol(P,.35,{life:1100})})});
     // le crâne de peste se lève dans la fumée, entre les deux camps
     cr=crane(c,u,fs);
    });
    await origine(c,'ult',u,t,ap2);
   }finally{etat.fini=true;if(!coup){coup=true;ap()}c.ranger(cr,150);c.ranger(ch,150);c.ranger(brou,200);c.ranger(L,150);if(amb)amb(300);}
  },

  /* ------------------------------------------------------------ ciné longue : début (charge d'origine : cercle, aspiration, orbites 1400) */
  charge:async(u,t,col,c)=>{const J=c.jeu,O=OmbreMoteur._orig[ID],S=c.sol(u),etat={fini:false},L=[];
   const amb=c.nuit({force:.55,ms:1500,monte:250,retour:320,teinte:'#08160a',tk:.5,desat:.35});
   try{
    L.push(...flaque(c,S,2,{ms:1450,vite:600}));
    // (pas de brouillard autour de Miasme : il passerait devant son étiquette en gros plan)
    await (O&&O.sig.charge?O.sig.charge(u,t,col):J.defCharge(u,col));
   }finally{etat.fini=true;c.ranger(L,150);amb(200)}},
  /* ciné longue : fin (fin d'origine : nuages verts sur chaque adversaire, 900) */
  fin:async(u,t,col,c)=>{const J=c.jeu,O=OmbreMoteur._orig[ID],L=[];
   try{
    J.foes(u).filter(x=>x&&!x.dead&&x.m).forEach(x=>{const S=c.sol(x);L.push(...flaque(c,S,1.6,{ms:1100,vite:300}));
     c.onde(S,.4,1.8,{pal:'miasmeVenin',life:560})});
    await (O&&O.sig.fin?O.sig.fin(u,t,col):J.wait(900));
   }finally{c.ranger(L,200)}}
 });

 // mâchoire fantôme : deux rangées de crocs courbes (en volume) sur le flanc de la cible tourné vers Miasme ; se referme quand ferme() est vrai
 function machoire(c,u,t,ferme){const J=c.jeu,sz=taille(t),A=J.upos(u),B=J.upos(t),F=c.hdir(B,A),Rv={x:-F.z,z:F.x};
  const C={x:B.x+F.x*1.05*sz,z:B.z+F.z*1.05*sz},yH=1.4*sz,yB=.3*sz,n=c.petit()?3:5,res=[],q=c.Q;
  let tc=null;
  for(const haut of [1,0])for(let i=0;i<n;i++){const s=n>1?i/(n-1)-.5:0,o=s*1.15*sz,cv=-Math.abs(s)*.45*sz,lg=(.62-.16*Math.abs(s)*2)*sz;
   const P0={x:C.x+Rv.x*o+F.x*cv,z:C.z+Rv.z*o+F.z*cv};
   const e=c.obj('pointe',{x:P0.x,y:haut?yH:yB,z:P0.z},{pal:'miasmeCroc',mat:'os',rimF:.55,emi:.08,sx:.2*sz/.42*1.4,sy:lg,sz:.2*sz/.42*1.4,life:1200,pop:110,fout:160,
    f:(p)=>{let g=.5*sz;if(ferme()){if(tc===null)tc=p.age;const k=Math.min(1,(p.age-tc)/70);g*=1-k*1.15}else g*=1-.25*Math.min(1,p.age/220);
     p.y=haut?yH+g*.5:yB-g*.5;p.q=p.q||c.Q();c.axes(p.q,{x:F.x*.15,y:haut?-1:1,z:F.z*.15},{x:-F.x,y:0,z:-F.z})}});
   if(e)res.push(e)}
  // gencives d'ombre (deux arcs violets) et venin qui goutte des crocs du haut
  for(const haut of [1,0]){const P={x:C.x,y:(haut?yH+.25*sz:yB-.2*sz),z:C.z};res.push(...c.nuage(P,c.n2(1,3),{pal:'miasmeBrume',sp:.15,up:0,taille:.7*sz,etale:.5*sz,etaleY:.05,life:400,gl:.5,a:.8}))}
  res.push(c.emettre(400,()=>{if(Math.random()<.4){const e=res[Math.random()*n|0];if(e&&e.y!==undefined)c.gouttes({x:e.x,y:e.y-.2,z:e.z},1,{pal:'miasmeVenin',sp:.15,up:0,grav:10,taille:.7,life:380})}}));
  res.centre={x:C.x,y:(yH+yB)/2,z:C.z};
  return res}   // la liste elle-même (les émetteurs y ajoutent encore : tout est rangé au coup)

 // Protection de la cible : bouclier rond de métal (éclats en volume autour d'un umbo) entre Miasme et la cible, à hauteur du corps
 function bouclier(c,u,t){const J=c.jeu,sz=taille(t),S=c.sol(t),dirC=c.hdir(J.upos(t),J.upos(u)),C0={x:S.x+dirC.x*1*sz,y:.95*sz,z:S.z+dirC.z*1*sz};
  const cv=c.versCam(S,1),nx=dirC.x*.6+(cv.x-S.x),nz=dirC.z*.6+(cv.z-S.z),nl=Math.hypot(nx,nz)||1,tg={x:-nz/nl,z:nx/nl},ryB=Math.atan2(nx,nz),res=[];
  const n=c.petit()?7:13;
  for(let i=0;i<n;i++){const a=i/n*6.283,r=(i%2?.42:.68)*sz,ox=Math.cos(a)*r,oy=Math.sin(a)*r;
   const e=c.obj('eclat',{x:C0.x+tg.x*ox,y:C0.y+oy,z:C0.z+tg.z*ox},{pal:'miasmeMetal',mat:'miroir',lc:0,sc:(.5+.1*(i%3))*sz,rx:(i%3-1)*.25,ry:ryB+(i%2-.5)*.3,rz:a,life:2400,pop:160,age:-i*10,emi:.05,rimF:.9,lie:1});
   if(e)res.push(e)}
  const um=c.obj('orbe',{x:C0.x,y:C0.y,z:C0.z},{pal:'miasmeMetal',mat:'miroir',lc:0,sc:.26*sz,life:2400,pop:160,rimF:.8,lie:1});if(um)res.push(um);
  res.push(c.halo(C0,1.6*sz,{pal:'miasmeVenin',life:700,a:.32}));
  return res}   // la liste elle-même (les émetteurs y ajoutent encore : tout est rangé au coup)

 // crâne de peste : se lève dans la fumée toxique entre les deux camps (côté libre), regarde la caméra, souffle vers les cibles
 function crane(c,u,fs){const J=c.jeu,res=[];if(!fs.length)return res;
  const Z=c.zone(fs),E=c.ecran().r,El=Math.hypot(E[0],E[2])||1,A=J.upos(u),k=(E[0]*(A.x-Z.cx)+E[2]*(A.z-Z.cz))>0?1:-1;
  const d=(Math.abs(E[0]/El*Z.rx)+Math.abs(E[2]/El*Z.rz))+2.3,C={x:Z.cx+E[0]/El*k*d,z:Z.cz+E[2]/El*k*d},cv=c.versCam({x:C.x,z:C.z},-1.2);C.x=cv.x;C.z=cv.z;
  const sc=c.petit()?1.4:1.9,y1=1.05*sc,Vu=c.versCam(C,20);
  const cr=c.crane3({x:C.x,y:.1,z:C.z},sc,{pal:'miasmeCrane',vers:{x:Vu.x*.8+Z.cx*.2,y:9,z:Vu.z*.8+Z.cz*.2},palYeux:'miasmeVenin',life:1500,pop:260,emi:.12,rimF:.5,
   f:(p)=>{const tt=p.age;p.y=.1+(y1-.1)*c.backO(Math.min(1,tt/600))+Math.sin(tt*.005)*.05}});
  res.push(...cr);
  res.push(c.halo({x:C.x,y:y1,z:C.z},3*sc,{pal:'miasmeVenin',life:1400,a:.32,puls:1}));
  res.push(c.ombreSol(C,1.1*sc,{life:1400}));
  // fumée toxique qui l'enveloppe et roule à ses pieds
  res.push(...c.nuage({x:C.x,y:.4,z:C.z},c.n2(4,8),{pal:'miasmeBrume',sp:.7,up:.35,taille:1.3*sc,life:1200,etal:300,gl:.8,etale:.8}));
  // (corr. 1) le crâne baigne dans une fumée toxique VERTE (comme l'icône) ; brume verte aussi derrière les cibles
  res.push(...c.nuage({x:C.x,y:y1,z:C.z},c.n2(10,16),{pal:'miasmeVert',sp:.25,up:.15,taille:1*sc,life:1300,etale:.9*sc,etaleY:.6*sc,grandit:.5,etal:350,gl:.95,a:.9}));
  fs.forEach(x=>{const F=c.fond(x,.9);res.push(...c.nuage({x:F.x,y:.35,z:F.z},c.n2(2,4),{pal:'miasmeVert',sp:.3,up:.08,taille:1,life:1100,etale:.8,etaleY:.15,grandit:.5,etal:300,gl:.8,a:.85}))});
  res.push(c.emettre(1100,()=>{if(Math.random()<(c.petit()?.2:.45)){const a=Math.random()*6.283;
   res.push(...c.nuage({x:C.x+Math.cos(a)*.9*sc,y:c.R(.2,1.4)*sc,z:C.z+Math.sin(a)*.9*sc},1,{pal:'miasmeBrume',sp:.25,up:.35,taille:.9*sc,life:800,gl:.8,a:.9}))}}));
  // il souffle sa peste vers les cibles (bouffées basses qui roulent vers elles)
  res.push(c.emettre(1000,(ph)=>{if(ph<.42||Math.random()>(c.petit()?.3:.6))return;const x=fs[Math.random()*fs.length|0];if(!x||x.dead)return;const B=c.sol(x),dx=B.x-C.x,dz=B.z-C.z,l=Math.hypot(dx,dz)||1;
   res.push(...c.nuage({x:C.x+dx/l*.8,y:.55*sc,z:C.z+dz/l*.8},1,{pal:'miasmeBrume',sp:.1,up:-.05,taille:.9,life:700,grandit:.9,vx:dx/l*2.6,vz:dz/l*2.6,drag:.5,gl:.9,a:.85}));
   c.etincelles({x:C.x+dx/l*.8,y:.6*sc,z:C.z+dz/l*.8},1,{pal:'miasmeVenin',sp:.2,vx:dx/l*3,vz:dz/l*3,up:.1,grav:0,life:500,taille:.9})}));
  return res}   // la liste elle-même (les émetteurs y ajoutent encore : tout est rangé au coup)
})();

/* ===== ombre_nocturne.js ===== */
/* Nocturne (dragon de la nuit : indigo, violet profond, lueur lavande, membrane étoilée). N'appelle que OmbreMoteur (+ l'animation
   d'origine du jeu, rejouée telle quelle : mêmes durées, même moment des dégâts).
   Retour du propriétaire (15/12) : « garde les bases ». On rejoue l'animation d'origine et on ajoute par-dessus :
   basic  « Voile d'ombre » (proj : orbe violet) : l'orbe tire un voile de nuit étoilé ; à l'impact le voile enveloppe brièvement la cible
                             puis retombe en flaque de nuit au sol, poussière d'étoiles et éclats de nuit lancés sur les côtés.
   special « Terreur » (lameDeMinuit : arc blanc-violet) : la nuit tombe d'un coup, une tête d'ombre cornue aux yeux lavande (comme
                             l'icône) se lève à côté de la cible ; une vraie lame en croissant (volume, tranchant blanc) suit l'arc d'origine ;
                             au coup, éclair lavande qui découpe les silhouettes, étoiles, entaille au sol.
   ult « Éclipse » (luneDeSang : lune rouge, pluie de lames) : nuit rouge et violette, les ombres des cibles s'allongent sous la lune ;
                             là où tombent les lames d'origine, de vraies lames en croissant restent plantées dans le sable (derrière et sur
                             les côtés des cibles) ; au coup, contre-jour cramoisi, flaques de nuit fendues, étincelles.
   charge / fin (ciné longue) : animations d'origine (éclipse dans le ciel, piliers) + nuit, cercle d'étoiles, yeux ; fin : nuit fendue.
   Durées et moment des dégâts = ceux d'origine. */
(()=>{if(!window.OmbreMoteur)return;
 const ID='nocturne',CINES={special:'lameDeMinuit',ult:'luneDeSang'};
 const vers=(c,u,t)=>{const E=c.ecran().r,A=c.jeu.upos(u),B=c.jeu.upos(t);return (E[0]*(B.x-A.x)+E[2]*(B.z-A.z))>0?-1:1};
 const taille=t=>Math.max(1,(t&&t.m&&t.m.size)||1);
 const wp=(J,u,h)=>{try{return u&&u.m?J.wp(u,h):null}catch(e){return null}};
 function origine(c,k,u,t,ap){const J=c.jeu,ab=c.ab;
  if(CINES[k]&&window.Cine&&Cine.ALL_CINES&&Cine.ALL_CINES[CINES[k]])return Cine.ALL_CINES[CINES[k]](u,t,ap,ab,k==='ult');
  const O=OmbreMoteur._orig[ID],o=O&&O.anim[k];if(o)return o(u,t,ap);
  const f=ab&&ab.a&&((k==='ult'?J.U[ab.a[0]]:null)||J.A[ab.a[0]]||J.U[ab.a[0]]);return f?f(u,t,ap,ab.a[1]):J.melee(u,t,ap)}
 function suite(c,etat,fn){const g=c.jeu.G();(async()=>{try{await fn(()=>etat.fini||c.jeu.G()!==g)}catch(e){console.error('OmbreMoteur '+ID,e)}})()}
 // impact BAS de nuit : flaque de nuit aux fissures lavande, étoiles et éclats de nuit lancés à plat depuis les flancs
 function nuitImpact(c,t,o={}){if(!t||!t.m)return;const S=c.sol(t),f=o.f||1,P0=c.derriere(t,.3),pal=o.pal||'nocEtoile';
  c.tache(S,1.6*f,{pal:o.palSol||'nocSol',fissures:1,vite:200,life:o.vie||1150,gl:.9});
  // plusieurs cibles : SEULEMENT au sol (les chiffres de la rangée de devant naissent devant les corps de celle de derrière)
  if(o.bas){c.onde(S,.4,1.8*f,{pal,life:520});return}
  c.eclair({x:P0.x,y:.3,z:P0.z},(c.petit()?.35:.55)*f,{pal});
  for(const k of [-1,1]){const L=c.lateral(t,k,.9,.3),Q={x:L.x,y:.3,z:L.z};
   c.etoiles(Q,c.n2(2,4)*f|0,{pal,sp:(o.bas?2:3)*f,taille:.75,life:o.bas?420:600,ecran:1,cote:k});
   c.etincelles(Q,c.n2(4,8)*f|0,{pal,sp:(o.bas?3:5)*f,up:o.bas?0:.25,grav:8,life:o.bas?260:360,taille:1.1,ecran:1,cote:k});
   c.eclats3(Q,c.n2(1,3)*f|0,{pal:o.palEclat||'nocLame',mat:'miroir',sp:(o.bas?2:3)*f,up:o.bas?.4:1,grav:11,taille:.26,life:o.bas?600:800,ecran:1,cote:k,rimF:1.1})}}

 OmbreMoteur.dragon(ID,{
  pal:'nuit',
  teintes:{
   nocVoile: ['#07061a','#272154','#cfc0ff','#8f7af0'],   // voile de nuit (planche : #131538, #362066)
   nocLame:  ['#06040f','#1d1838','#f4eeff','#c9b8ff'],   // lame de minuit : obsidienne, tranchant blanc-lavande
   nocYeux:  ['#1a1040','#dcd0ff','#ffffff','#c9b8ff'],   // yeux de la Terreur (icône : violet lumineux)
   nocCorne: ['#050408','#16112a','#cdb8ff','#9d6bff'],   // cornes d'obsidienne
   nocEtoile:['#1a1440','#c9b8ff','#ffffff','#e0c2ff'],   // poussière d'étoiles
   nocSol:   ['#08061a','#1f1a3a','#d8ccff','#9d6bff'],   // flaque de nuit, fissures lavande
   nocSang:  ['#14020a','#46091c','#ffb3c2','#ff3a5a'],   // lune de sang
   nocLameSang:['#0a0208','#2a0a18','#ffd0da','#ff3a5a']  // lames cramoisies plantées
  },

  /* ------------------------------------------------------------ Voile d'ombre (proj : faceTo, 150, orbe 340 → coup) */
  basic:async(u,t,ap,c)=>{const J=c.jeu,etat={fini:false},L=[],cape=[];let coup=false,amb=null,env=[];
   const ap2=()=>{if(coup)return;coup=true;ap();
    try{const sz=taille(t),P=wp(J,t,.6);
     // (corr. 1) le VOILE (la cape de l'icône), dressé derrière la cible, se referme sur elle en 0,25 s puis retombe en flaque de nuit
     const T=c.sol(t);cape.forEach(e=>{if(!e||e.k===undefined||e.k===-1)return;const dx=T.x-e.x,dz=T.z-e.z;e.vx=dx*3.2;e.vz=dz*3.2;e.vy=-.4;e.life=Math.min(e.life,e.age+250)});
     if(P)env=c.nuage({x:P.x,y:P.y*.6,z:P.z},c.n2(4,7),{pal:'nocVoile',sp:1.6,up:-.8,taille:.85*sz,life:240,etale:.6*sz,etaleY:.25,gl:.9,a:.85});
     nuitImpact(c,t);J.shake(110);
     // éclats de lame de nuit lancés à plat
     for(const k of [-1,1]){const Lt=c.lateral(t,k,.85,.3);c.eclats3({x:Lt.x,y:.4,z:Lt.z},c.n2(2,3),{pal:'nocLame',mat:'miroir',sp:3.6,up:.8,grav:10,taille:.42,life:700,ecran:1,cote:k,rimF:1.4,emi:.2})}
     c.etoiles({x:T.x,y:.3,z:T.z},c.n2(6,10),{pal:'nocEtoile',sp:2.4,taille:.8,life:620,etale:.6})
    }catch(e){console.error('OmbreMoteur '+ID,e)}};
   try{
    amb=c.nuit({force:.2,ms:950,monte:150,retour:300,teinte:'#120e2a',tk:.4});
    suite(c,etat,async(stop)=>{
     await J.wait(150);if(stop())return;
     // le voile se forme dans la gueule (lueur lavande, fumée de nuit)
     const g=J.mouthP(u);if(g){c.halo({x:g.x,y:g.y,z:g.z},1.1,{pal:'nocVoile',life:300,a:.6});c.nuage({x:g.x,y:g.y,z:g.z},c.n2(1,3),{pal:'nocVoile',sp:.3,up:.2,taille:.6,life:350,gl:.8})}
     await J.wait(140);if(stop()||coup)return;
     // trajet : on suit la trajectoire de l'orbe (gueule -> corps de la cible, arc 0,2) : voile étoilé qui s'étire derrière
     const A=J.mouthP(u),B=wp(J,t,1.2);if(!A||!B)return;const a={x:A.x,y:A.y,z:A.z},b={x:B.x,y:B.y,z:B.z};let p=0;
     // (corr. 1) sillage étoilé triplé : traînée de nuit plus large et plus dense, poussière d'étoiles et petites étoiles
     L.push(c.traineeDouce(()=>coup||stop()?null:{x:a.x+(b.x-a.x)*p,y:a.y+(b.y-a.y)*p+Math.sin(p*Math.PI)*.2,z:a.z+(b.z-a.z)*p},360,{pal:'nocVoile',taille:1.15,life:460,up:-.1,gl:.9,cad:14}));
     L.push(c.emettre(360,()=>{if(coup)return;const Q={x:a.x+(b.x-a.x)*p,y:a.y+(b.y-a.y)*p+Math.sin(p*Math.PI)*.2,z:a.z+(b.z-a.z)*p};
      c.etincelles(Q,c.petit()?1:3,{pal:'nocEtoile',sp:.8,up:.2,grav:1,life:480,taille:.85,opt:1});if(Math.random()<.4)c.etoiles(Q,1,{pal:'nocEtoile',sp:.4,taille:.55,life:520,etale:.15,opt:1})}));
     // la cape de nuit se dresse derrière la cible pendant le trajet (arc de fumée étoilée, côté loin de la caméra)
     suite(c,etat,async(st2)=>{await J.wait(150);if(st2()||coup)return;const sz=taille(t),pts=c.arc(t,c.petit()?5:8,1.15*sz,2.3);
      pts.forEach((Pp,i)=>{cape.push(...c.nuage({x:Pp.x,y:(.45+.5*(i%3))*sz,z:Pp.z},c.n2(1,2),{pal:'nocVoile',sp:.12,up:.1,taille:1.2*sz,life:700,etale:.25,etaleY:.35,grandit:.4,gl:.95,a:.95,age:-i*12}));
       if(i%2===0)cape.push(...c.etoiles({x:Pp.x,y:(.6+.4*(i%3))*sz,z:Pp.z},1,{pal:'nocEtoile',sp:.2,taille:.6,life:600,etale:.2,opt:1}))});
      cape.push(c.halo(c.fond(t,.6),2.2*sz,{pal:'nocVoile',life:520,a:.45,puls:1}))});
     await J.tw(340,q=>{p=q});
    });
    await origine(c,'basic',u,t,ap2);
   }finally{etat.fini=true;if(!coup){coup=true;ap()}c.ranger(env,120);c.ranger(cape,120);c.ranger(L,150);if(amb)amb(250);}
  },

  /* ------------------------------------------------------------ Terreur (lameDeMinuit : faceTo, attente 220, arc 170 → coup, 360, 200) */
  special:async(u,t,ap,c)=>{const J=c.jeu,etat={fini:false},L=[];let coup=false,amb=null,tete=[],lm=null;
   const k0=vers(c,u,t),sz=taille(t);
   const ap2=()=>{if(coup)return;coup=true;ap();
    try{c.ranger(tete,110);
     c.contreJour([t],{pal:'nocYeux',ms:380,teinte:'#0a0620'});
     nuitImpact(c,t,{f:1.1,vie:1250});J.shake(200);
     // entaille au sol dans l'axe de l'arc
     c.griffure(c.versCam(wp(J,t,.45)||c.sol(t),.6),.7*sz,{pal:'nocLame',life:320,an:.35});
    }catch(e){console.error('OmbreMoteur '+ID,e)}};
   try{
    suite(c,etat,async(stop)=>{
     await J.wait(130);if(stop())return;
     // ambiance : la nuit tombe d'un coup (décor seul)
     amb=c.nuit({force:.58,ms:1150,monte:150,retour:380,teinte:'#0c0820',tk:.5,desat:.35,brouillard:.6});
     L.push(c.tache(c.sol(t),1.7,{pal:'nocSol',vite:300,life:1000,fissures:0,gl:.5}));
     tete=terreur(c,u,t,k0);
     await J.wait(220);if(stop()||coup)return;
     // la lame de minuit : vrai croissant en volume qui suit l'arc d'origine (170 ms) devant la cible, tranchant blanc
     lm=lame(c,t,k0);
    });
    await origine(c,'special',u,t,ap2);
   }finally{etat.fini=true;if(!coup){coup=true;ap()}c.ranger(tete,150);if(lm)c.ranger(lm,150);c.ranger(L,150);if(amb)amb(300);}
  },

  /* ------------------------------------------------------------ Éclipse (luneDeSang : faceTo, lever 560, pluie 680 dont coup à 34 %, 280) */
  ult:async(u,t,ap,c)=>{const J=c.jeu,etat={fini:false},L=[];let coup=false,amb=null,lames=[],omb=[];
   const fs=J.foes(u).filter(x=>x&&!x.dead&&x.m),k0=fs.length?vers(c,u,fs[0]):1;
   const ap2=()=>{if(coup)return;coup=true;ap();
    try{c.ranger(omb,250);L.forEach(e=>{if(e&&e.k===-1)e.life=e.age});
     c.nuit({force:.8,ms:440,monte:50,retour:280,sil:1,tk:.5,teinte:'#16040c',desat:.4});   // contre-jour sans halos (plusieurs cibles : rien devant les chiffres)
     fs.forEach(x=>{if(x.dead||!x.m)return;nuitImpact(c,x,{f:c.petit()?.8:1,pal:'nocSang',palSol:'nocSang',palEclat:'nocLameSang',vie:1300,bas:1})});
    }catch(e){console.error('OmbreMoteur '+ID,e)}};
   try{
    suite(c,etat,async(stop)=>{
     await J.wait(140);if(stop())return;
     // ambiance : nuit rouge et violette, la couleur se retire ; les ombres des cibles s'allongent sous la lune qui se lève
     amb=c.nuit({force:.74,ms:1700,monte:420,retour:450,teinte:'#1a0614',tk:.5,desat:.45,brouillard:.9});
     omb=c.ombresLongues(fs,{ms:1500,long:2.8,vite:600,cote:k0,pal:'nocVoile'});
     // (corr. 1) l'ÉCLIPSE de l'icône : un disque noir à couronne violette passe dans le ciel avant le coup
     try{const lf=c.lueurFroide({u:fs[0],ms:1000,eclipse:1,pal:'nocVoile',force:.12,froid:.3,sc:1.1});omb.push(...lf.formes)}catch(e){}
     fs.forEach(x=>L.push(c.tache(c.sol(x),1.5,{pal:'nocSang',vite:700,life:1400,gl:.55})));
     L.push(c.emettre(560,()=>{if(Math.random()<(c.petit()?.15:.35)){const x=fs[Math.random()*fs.length|0];if(!x||x.dead)return;const P=c.arc(x,5,c.R(1.2,2.2),1.5)[Math.random()*5|0];
      c.etincelles({x:P.x,y:.1,z:P.z},1,{pal:'nocEtoile',sp:.15,up:.6,grav:-.2,life:500,taille:.8})}}));
     await J.wait(560);if(stop())return;
     // la pluie de lames : là où elles tombent, de vraies lames en croissant restent plantées (derrière et sur les côtés des cibles)
     const n=c.petit()?6:14,t0=performance.now();
     const dev=fs.filter(x=>!c.rang(x));const cib=dev.length?dev:fs;   // seulement autour de la rangée de devant (côtés libres)
     for(let i=0;i<n;i++){const x=cib[i%Math.max(1,cib.length)];if(!x)continue;
      const d=(i*.042*(14/n)+.38)*680;   // instant d'arrivée de la lame d'origine i
      lames.push(...planter(c,x,i,d))}
    });
    await origine(c,'ult',u,t,ap2);
   }finally{etat.fini=true;if(!coup){coup=true;ap()}c.ranger(lames,200);c.ranger(omb,200);c.ranger(L,150);if(amb)amb(300);}
  },

  /* ------------------------------------------------------------ ciné longue : début (charge d'origine : éclipse dans le ciel, 1400) */
  charge:async(u,t,col,c)=>{const J=c.jeu,O=OmbreMoteur._orig[ID],S=c.sol(u),L=[];
   const amb=c.nuit({force:.6,ms:1500,monte:300,retour:320,teinte:'#0c0820',tk:.5,desat:.35});
   try{
    L.push(c.runes(S,2.1,{pal:'nocEtoile',vite:500,life:1450,gl:.9,tourne:.8}));
    L.push(c.tache(S,2,{pal:'nocSol',vite:600,life:1450,fissures:1,gl:.7}));
    // (pas d'étincelles autour de Nocturne : en gros plan elles passeraient devant son étiquette)
    await (O&&O.sig.charge?O.sig.charge(u,t,col):J.defCharge(u,col));
   }finally{c.ranger(L,150);amb(200)}},
  /* ciné longue : fin (fin d'origine : piliers violets sur chaque adversaire, éclair, 600) */
  fin:async(u,t,col,c)=>{const J=c.jeu,O=OmbreMoteur._orig[ID];
   const fs=J.foes(u).filter(x=>x&&!x.dead&&x.m);
   c.contreJour(fs,{pal:'nocEtoile',ms:420,teinte:'#0a0620'});
   fs.forEach(x=>nuitImpact(c,x,{f:c.petit()?.8:1}));
   await (O&&O.sig.fin?O.sig.fin(u,t,col):J.wait(600))}
 });

 // tête d'ombre cornue (icône de Terreur) à côté de la cible, côté libre : fumée de nuit, deux cornes d'obsidienne en volume, yeux lavande
 function terreur(c,u,t,k0){const J=c.jeu,sz=taille(t)*(c.petit()?.85:1),B=c.lateral(t,k0,2.05*sz,.55),E=c.ecran().r,El=Math.hypot(E[0],E[2])||1,rx=E[0]/El,rz=E[2]/El,res=[];
  const yT=1.35*sz;
  res.push(...c.nuage({x:B.x,y:yT,z:B.z},c.n2(6,11),{pal:'nocVoile',sp:.15,up:.05,taille:1.5*sz,life:900,etale:.55*sz,etaleY:.45*sz,etal:120,grandit:.25,gl:.9,a:1}));
  res.push(...c.nuage({x:B.x,y:.4,z:B.z},c.n2(2,4),{pal:'nocVoile',sp:.4,up:.2,taille:1.1*sz,life:800,etale:.6,gl:.7}));
  res.push(c.halo({x:B.x,y:yT,z:B.z},3*sz,{pal:'nocVoile',life:900,a:.45,puls:1}));
  res.push(c.ombreSol(B,.9*sz,{life:900}));
  // cornes : deux pointes courbes qui sortent de la fumée et s'écartent
  for(const k of [-1,1]){const P={x:B.x+rx*k*.42*sz,y:yT+.35*sz,z:B.z+rz*k*.42*sz};
   const e=c.obj('pointe',P,{pal:'nocCorne',mat:'miroir',rimF:1.2,emi:.05,sx:.36*sz/.42*1.3,sy:.95*sz,sz:.36*sz/.42*1.3,life:900,pop:200,fout:200,
    f:(p)=>{const g=c.backO(Math.min(1,p.age/320));p.y=P.y+.1*g;p.q=p.q||c.Q();c.axes(p.q,{x:rx*k*.55,y:1,z:rz*k*.55},{x:-rx*k,y:0,z:-rz*k});p.sy=.95*sz*Math.max(.05,g)}});
   if(e)res.push(e)}
  // yeux lavande qui s'ouvrent (comme l'icône) + leur halo
  for(const k of [-1,1]){const Q={x:B.x+rx*k*.27*sz,y:yT+.02,z:B.z+rz*k*.27*sz};const V=c.versCam(Q,.5);V.y=Q.y;
   res.push(c.oeil(V,.5*sz,{pal:'nocYeux',ouvre:180,ferme:140,life:820,age:-120,gl:1,regard:0}));
   res.push(c.halo(V,1.1*sz,{pal:'nocYeux',life:820,age:-140,puls:1,a:.9}))}
  return res}   // la liste elle-même (les émetteurs y ajoutent encore : tout est rangé au coup)

 // lame de minuit : croissant en volume qui balaie l'avant de la cible en 170 ms (même trajet que l'arc d'origine), traînée lavande
 function lame(c,t,k0){const J=c.jeu,sz=taille(t),P0=wp(J,t,1.1)||c.sol(t),C=c.versCam(P0,.9),E=c.ecran().r,El=Math.hypot(E[0],E[2])||1,rx=E[0]/El,rz=E[2]/El,res=[];
  const R=1.5*sz,yC=.55*sz;let ang=0;
  const pos=(a)=>({x:C.x+rx*Math.cos(a)*R*-k0,y:yC+Math.sin(a)*R*.3,z:C.z+rz*Math.cos(a)*R*-k0});
  const e=c.obj('lame',pos(2.3),{pal:'nocLame',mat:'miroir',rimF:1.4,emi:.35,sc:1.05*sz,life:560,pop:60,fout:220,
   f:(p)=>{const k=Math.min(1,p.age/170),a=2.6-2.9*(k*k*(3-2*k));ang=a;const Q=pos(a);p.x=Q.x;p.y=Q.y;p.z=Q.z;
    p.q=p.q||c.Q();c.axes(p.q,{x:rx*Math.sin(a)*-k0,y:-Math.cos(a)*.3,z:rz*Math.sin(a)*-k0},{x:C.x-p.x,y:0,z:C.z-p.z})}});
  if(e)res.push(e);
  res.push(c.traineeDouce(()=>e&&e.age<190?{x:e.x,y:e.y,z:e.z}:null,200,{pal:'nocVoile',taille:.5,life:220,up:-.2,gl:1,cad:18}));
  res.push(c.emettre(190,()=>{if(e)c.etincelles({x:e.x,y:e.y,z:e.z},c.petit()?1:2,{pal:'nocEtoile',sp:1,up:-.3,grav:4,life:240,taille:.9})}));
  res.push(c.halo(()=>e?{x:e.x,y:e.y,z:e.z}:null,1.2*sz,{pal:'nocYeux',life:260,a:.7}));
  return res}   // la liste elle-même (les émetteurs y ajoutent encore : tout est rangé au coup)

 // une lame cramoisie qui se plante dans le sable derrière / sur le côté de la cible x, à l'instant d (ms depuis le début de la pluie)
 function planter(c,x,i,d){const J=c.jeu,sz=taille(x),P=c.lateral(x,(i%2)?1:-1,c.R(1.3,1.7)*sz,c.R(-.3,0)),res=[];
  const a=Math.random()*6.283,tilt=c.R(.25,.5);
  const dir={x:Math.cos(a)*tilt,y:-1,z:Math.sin(a)*tilt};
  const e=c.obj('lame',{x:P.x,y:-5,z:P.z},{pal:'nocLameSang',mat:'miroir',rimF:1.3,emi:.4,sc:c.R(.45,.65)*sz,life:d+900,pop:0,fout:300,lie:1,
   f:(p)=>{const k=Math.max(0,Math.min(1,(p.age-d+90)/90));if(p.age<d-90){p.y=-5;return}
    p.x=P.x-dir.x*(1-k)*.6;p.y=.3*sz+(1-k)*.6;p.z=P.z-dir.z*(1-k)*.6;p.q=p.q||c.Q();c.axes(p.q,{x:-dir.x,y:1,z:-dir.z},{x:Math.cos(a+1.57),y:0,z:Math.sin(a+1.57)})}});
  if(e)res.push(e);
  // au moment où elle se plante : fente au sol, ombre, étincelles cramoisies
  res.push(c.emettre(d+40,(ph,s,q)=>{if(q.fait||q.age<d)return;q.fait=1;
   c.tache(P,.7*sz,{pal:'nocSang',fissures:1,vite:120,life:900,gl:1});c.ombreSol(P,.4*sz,{life:800});c.onde(P,.2,.8*sz,{pal:'nocSang',life:360})}));
  return res}   // la liste elle-même (les émetteurs y ajoutent encore : tout est rangé au coup)
})();

/* ===== ombre_ossuaire.js ===== */
/* Ossuaire (dragon d'os, ivoire et vert spectral). N'appelle que OmbreMoteur.
   basic  « Griffe funeste » : course dans un voile vert, trois griffes d'os jaillissent du sol à côté de la cible, entaille verte,
                             éclats d'os qui rebondissent au sol.
   special « Sentence »      : cercle de runes vertes sous la cible, brume verte au ras du sol, un grand crâne d'os aux yeux verts
                             se lève à côté d'elle ; au coup il s'éteint net, le sol se fend de fissures vertes.
   ult « Faucheuse »         : une faux d'os (manche en vertèbres, lame d'ivoire) se dresse à côté de la cible, s'arme puis fauche ;
                             tourbillon d'étincelles vertes, côtes d'os qui sortent du sol derrière, éclats d'os.
   charge / main / fin (ultime en ciné longue) : os qui tournent autour d'Ossuaire sur un cercle de runes ; la grande faux
                             (mêmes temps que l'animation d'origine) ; fissures vertes et os qui volent.
   Ambiance (15/12) : pâleur verte sur la base ; spéciale : cimetière la nuit, brouillard vert au sol ; ultime : nuit de faucheuse,
   yeux verts derrière la cible, contre-jour vert au coup ; ciné longue : terrain éteint, brouillard vert au sol, contre-jour au coup.
   Durées et moment des dégâts = ceux d'origine (melee ; danseDesFantomes ; portailDesAmes ; SIG.ossuaire). */
(()=>{if(!window.OmbreMoteur)return;
 // côté de la cible tourné vers l'attaquant, à l'écran (-1 gauche, +1 droite) : là où le sable est libre
 const vers=(c,u,t)=>{const E=c.ecran().r,A=c.jeu.upos(u),B=c.jeu.upos(t);return (E[0]*(B.x-A.x)+E[2]*(B.z-A.z))>0?-1:1};
 // impact BAS : tout reste sous la tête de la cible (les chiffres de dégâts naissent au-dessus de sa tête)
 function impact(c,t,o={}){const J=c.jeu,S=c.sol(t),f=o.f||1,P0=c.derriere(t,.3),P={x:P0.x,y:.18,z:P0.z};
  c.eclair(P,(c.petit()?.35:.55)*f,{pal:'ossVert'});
  c.tache(S,1.7*f,{pal:'ossSol',fissures:1,vite:200,life:o.vie||1000,gl:o.gl||.9});
  // éclats lancés depuis les deux flancs de la cible vers l'extérieur (jamais par son centre, où naissent les chiffres)
  for(const k of [-1,1]){const L=c.lateral(t,k,.9,.3),Q={x:L.x,y:.2,z:L.z};
   c.os3(Q,c.n2(2,4)*f|0,{sp:4*f,up:1,grav:12,taille:.3,life:900,ecran:1,cote:k});
   c.etincelles(Q,c.n2(4,8)*f|0,{pal:'ossVert',sp:5*f,up:.15,grav:8,life:320,taille:1.2,ecran:1,cote:k})}}
 OmbreMoteur.dragon('ossuaire',{
  pal:'os',
  teintes:{
   ossVert: ['#0a2a14','#52e87c','#eaffef','#7dff8a'],   // lueur spectrale
   ossBrume:['#06120a','#244732','#9dffb8','#52e87c'],   // brume verte (membrane #244732)
   ossSol:  ['#18171c','#244732','#b8ffcc','#52e87c']    // sol fendu, cavité #18171C
  },

  /* ------------------------------------------------------------ Griffe funeste (melee : coup à ~660) */
  basic:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,amb=null;
   try{
    // ambiance : frémissement, une pâleur verte passe sur le terrain
    amb=c.nuit({force:.2,ms:1000,monte:160,retour:320,teinte:'#06140c',tk:.35});
    c.traineeDouce(()=>J.wp(u,.55),640,{pal:'ossBrume',taille:1,life:560,up:.25,gl:.6,cad:35});
    c.emettre(560,()=>{if(Math.random()<.3)c.etincelles(J.wp(u,.4),1,{pal:'ossVert',sp:.6,up:.8,grav:-1,life:500,taille:.9})});
    await J.melee(u,t,()=>{fait=true;ap();
     const S=c.sol(t),k0=vers(c,u,t),sz=Math.max(1,(t.m&&t.m.size)||1);
     c.griffure(c.versCam(J.wp(t,.5),.6),.8*sz,{pal:'ossVert',life:300});
     for(const d of [1.2,1.7,2.2]){const G=c.lateral(t,k0,d*sz,.15*(d-1));
      c.griffe3(G,{vers:S,pal:'os',mat:'os',rimF:.5,haut:(1.45-.25*(d-1.2))*sz,larg:.38*sz,vite:100,life:650,age:-(d-1.2)*70})}
     impact(c,t);
    });
   }finally{if(!fait)ap();if(amb)amb(260);}
  },

  /* ------------------------------------------------------------ Sentence (danseDesFantomes : faceTo 140, 560, 240 → coup, 280) */
  special:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,cr=[],brume=[],rest=null,brou=[];
   try{
    await J.faceTo(u,J.upos(t));J.jaw(u,1);J.pose(u,{b:.3},260);
    // ambiance : le terrain devient un cimetière la nuit (décor assombri et verdi, couleur qui se retire), brouillard vert au ras
    // du sol autour de la cible
    rest=c.nuit({force:.52,ms:1300,monte:260,retour:380,teinte:'#06140c',tk:.5,desat:.35,brouillard:.8});
    const S=c.sol(t),k0=vers(c,u,t),sz=Math.max(1,(t.m&&t.m.size)||1)*1.2;
    brou=c.brouillard([t],{ms:1150,pal:'ossBrume',a:.7,dense:.5});
    c.runes(S,1.9,{pal:'ossVert',vite:380,life:1150,gl:.9});
    c.halo({x:S.x,y:.15,z:S.z},2.6,{pal:'ossVert',life:1000,a:.35});
    // brume verte qui roule au ras du sol, sur les côtés de la cible seulement
    c.emettre(520,()=>{if(Math.random()<(c.petit()?.25:.5)){const cc=c.versCam(S,-1),a=Math.atan2(cc.z-S.z,cc.x-S.x)+(Math.random()<.5?1:-1)*(1.57+(Math.random()-.5)*.7),r=1.5+Math.random()*.6;
      brume.push(...c.nuage({x:S.x+Math.cos(a)*r,y:.22,z:S.z+Math.sin(a)*r},c.petit()?1:2,{pal:'ossBrume',sp:.4,up:.05,taille:.85,life:760,grandit:.6,gl:.7,vx:-Math.cos(a)*.5,vz:-Math.sin(a)*.5}))}});
    // grand crâne d'os qui se lève à côté de la cible (côté libre), regarde la cible
    const C=c.lateral(t,k0,2.1*sz,.5),y1=1.55*sz;
    // le crâne regarde la caméra (on voit sa face, pas le dessus du crâne), un peu tourné vers la cible
    const Vu=c.versCam(C,20),Tq=J.upos(t);
    // (corr. 1) crâne d'OS ivoire (plus de doré) : os poreux, liseré vert spectral ; gardé jusqu'au coup, il plonge sur la cible
    // dans les 240 dernières ms ; la brume verte autour de lui est doublée (comme l'icône : un crâne dans la fumée verte)
    const T0=c.sol(t);let tPl=null;
    cr=c.crane3({x:C.x,y:.2,z:C.z},1.05*sz,{vers:{x:Vu.x*.85+Tq.x*.15,y:11,z:Vu.z*.85+Tq.z*.15},palYeux:'ossVert',life:1600,pop:220,emi:0,rimF:.6,col:'#dcd8c6',rim:'#9dffb8',mat:'os',
     f:(p,ph)=>{const tt=p.age;if(tPl===null&&tt>=800)tPl=tt;
      if(tPl===null){p.y=.2+(y1-.2)*c.backO(Math.min(1,tt/520))+Math.sin(tt*.006)*.05;return}
      const k=Math.min(1,(tt-tPl)/240),kk=k*k;p.x=C.x+(T0.x-C.x)*.55*kk;p.z=C.z+(T0.z-C.z)*.55*kk;p.y=y1+(.6*sz-y1)*kk}});
    c.nuage({x:C.x,y:.3,z:C.z},c.n2(6,10),{pal:'ossBrume',sp:.6,up:.4,taille:1.1,life:900,gl:.8,etal:200});
    brume.push(...c.nuage({x:C.x,y:y1,z:C.z},c.n2(5,9),{pal:'ossBrume',sp:.25,up:.08,taille:1.15*sz,life:1100,etale:.7*sz,etaleY:.5*sz,grandit:.4,gl:.9,a:.9,etal:250}));
    brume.push(c.emettre(800,()=>{if(Math.random()<(c.petit()?.3:.6)){const a=Math.random()*6.283,P=cr[0]||{x:C.x,y:y1,z:C.z};
     brume.push(...c.nuage({x:P.x+Math.cos(a)*.7*sz,y:P.y+Math.sin(a)*.5*sz,z:P.z},1,{pal:'ossBrume',sp:.1,up:.25,taille:.7*sz,life:620,grandit:.7,gl:.9,opt:1}))}}));
    c.etincelles({x:C.x,y:.3,z:C.z},c.n2(6,12),{pal:'ossVert',sp:1.2,up:2.2,grav:-.5,life:700});
    await J.tw(560,p=>{},J.easeOut);
    await J.tw(240,p=>{},J.easeIn);
    fait=true;ap();J.shake(260);
    c.ranger(cr,110);c.ranger(brume,160);c.ranger(brou,200);
    impact(c,t,{f:1.1,vie:1100});
    c.onde(S,.4,2.1,{pal:'ossVert',life:480});
    await J.tw(280,p=>{},J.easeOut);
    J.pose(u,{b:0},200);
   }finally{if(!fait)ap();J.jaw(u,0);c.ranger(cr,150);c.ranger(brume,200);c.ranger(brou,200);if(rest)rest(300);}
  },

  /* ------------------------------------------------------------ Faucheuse (portailDesAmes : faceTo 140, pose 220, 360, 780 dont coup à 42 %) */
  ult:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,fx=[],rest=null,yx=[];
   try{
    await J.faceTo(u,J.upos(t));
    await J.pose(u,{r:-1.6,l:-1.6,b:-.5},220);J.jaw(u,1);
    // ambiance : nuit de faucheuse (décor presque noir, lumière froide et verte), des yeux verts s'ouvrent derrière la cible,
    // au coup un éclair vert découpe les silhouettes
    rest=c.nuit({force:.74,ms:1400,monte:280,retour:420,teinte:'#04120a',tk:.5,desat:.45,froid:.35,coul:'#b8ffcc',brouillard:.8});
    fx=faucher(c,u,t,{arme:360,coup:780,frac:.42,sc:1});
    yx=c.yeux([t],3,{pal:'ossVert',ms:700,r:2.6});
    // (corr. 1) brume verte qui rampe au sol autour et derrière la cible (rayon ≤ 2)
    yx.push(...c.brouillard([t],{ms:1300,pal:'ossBrume',a:.8,dense:.6,r:2,rayon:[1.1,1.9]}));
    await J.tw(360,p=>{},J.easeOut);
    await J.tw(780,p=>{if(p>.42&&!fait){fait=true;ap();c.ranger(yx,100);c.contreJour([t],{pal:'ossVert',ms:380,teinte:'#04120a'});frappe(c,u,t,fx,1)}},J.lin);
   }finally{if(!fait)ap();J.jaw(u,0);c.ranger(fx,200);c.ranger(yx,150);if(rest)rest(320);}
  },

  /* ------------------------------------------------------------ ciné longue : début (charge d'origine : orbitales 1400) */
  charge:async(u,t,col,c)=>{const J=c.jeu,P=J.upos(u),S=c.sol(u);
   // ambiance : le terrain s'éteint autour d'Ossuaire, brouillard vert au ras du sol (pas d'yeux ici : la caméra est proche et
   // les chiffres « CHARGE n » naissent au-dessus de sa tête)
   const rest=c.nuit({force:.6,ms:1400,monte:250,retour:300,teinte:'#04120a',tk:.5,desat:.35});
   // assemblage : brouillard seulement sur les CÔTÉS d'Ossuaire (ni sur son étiquette ni sur « CHARGE n »), nappes fixes et basses (le brouillard rapproché passait
   // encore devant l'étiquette d'Ossuaire en caméra proche : etiq 0,56)
   const yx=[];for(const k of [-1,1])for(const d of [1.3,2]){const F=c.lateral(u,k,d,.35);
    yx.push(...c.nuage({x:F.x,y:.12,z:F.z},c.n2(1,2),{pal:'ossBrume',sp:.12,up:.02,taille:1,life:1350,grandit:.4,etale:.5,etaleY:.04,a:.5,gl:.4,etal:250}))}
   c.runes(S,2.1,{pal:'ossVert',vite:300,life:1500,gl:.9});
   const n=c.petit()?5:7;
   for(let i=0;i<n;i++){const a0=i/n*6.283;
    c.obj('os',{x:P.x,y:1,z:P.z},{pal:'os',mat:'os',lc:1,rimF:.4,sc:.42,life:1400,pop:180,fout:260,
     f:(p,ph)=>{const tt=p.age/1000,a=a0+tt*3.2,r=.3+1.8*Math.min(1,tt*2.2);p.x=P.x+Math.cos(a)*r;p.z=P.z+Math.sin(a)*r;p.y=.35+tt*.45+Math.sin(a*2)*.12;p.rx=a*2;p.ry=a;p.rz=tt*7}});
   }
   c.emettre(1300,()=>{if(Math.random()<.5)c.etincelles({x:P.x+c.rs()*1.8,y:.12,z:P.z+c.rs()*1.8},1,{pal:'ossVert',sp:.3,up:.5,grav:0,life:380})});
   try{await J.wait(1400)}finally{rest(200);c.ranger(yx,150)}},
  /* ciné longue : la grande faux (temps d'origine : faceTo, 320, 420, 180, 240 dont coup à 55 %, 500) */
  main:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,fx=[],rest=null;
   try{
    rest=c.nuit({force:.68,ms:1800,monte:300,retour:450,teinte:'#04120a',tk:.5,desat:.4,froid:.3,coul:'#b8ffcc'});
    await J.faceTo(u,J.upos(t));
    fx=faucher(c,u,t,{arme:320+420+180,coup:240,frac:.55,sc:c.petit()?.65:.85,recul:-.5});
    await J.tw(320,p=>{},J.easeOut);J.pose(u,{r:-2,b:-.45},260);
    await J.tw(420,p=>{},J.easeOut);await J.wait(180);J.pose(u,{r:-.6,b:.3},100);
    await J.tw(240,p=>{if(p>.55&&!fait){fait=true;ap();c.contreJour([t],{pal:'ossVert',ms:420,teinte:'#04120a'});frappe(c,u,t,fx,1.1);J.shake(900)}},J.easeIn);
    await J.wait(500);
   }finally{if(!fait)ap();c.ranger(fx,220);if(rest)rest(300);}
  },
  fin:async(u,t,col,c)=>{const J=c.jeu,S=c.sol(t),P0=c.derriere(t,.3),P={x:P0.x,y:.18,z:P0.z};
   c.tache(S,2.2,{pal:'ossSol',fissures:1,vite:260,life:1300,gl:1});
   c.os3(P,c.n2(6,12),{sp:4.5,up:1.2,grav:12,taille:.32,life:1000,ecran:1});
   c.etincelles(P,c.n2(10,20),{pal:'ossVert',sp:5,up:.15,grav:8,life:320,ecran:1});
   await J.wait(500)}
 });

 // la faux : se dresse à côté de la cible (côté libre), s'arme (penchée en arrière) pendant « arme » ms, fauche pendant « coup » ms
 function faucher(c,u,t,o){const J=c.jeu,k0=vers(c,u,t),S=c.sol(t),sz=Math.max(1,(t.m&&t.m.size)||1)*o.sc;
  const B=c.lateral(t,k0,2.3*sz,o.recul===undefined?.25:o.recul),H=2.7*sz,res=[];
  const dirT=c.VV(),up=c.VV(),dy=c.VV(),xw=c.VV();
  const f=c.faux3({sc:1.15*sz,life:o.arme+o.coup+900,pop:260},(r,ph,tt)=>{
   const P=J.upos(t);dirT.set(P.x-B.x,0,P.z-B.z).normalize();up.set(0,1,0);
   // (corr. 1) la faux s'arme puis FAUCHE dans les 200 ms qui précèdent le coup (avant : elle restait presque immobile jusqu'au coup)
   const tH=o.arme+o.frac*o.coup,t1=Math.max(60,tH-200);let a;
   if(tt<t1){const k=Math.min(1,tt/t1);a=-.15-.6*k*k+Math.sin(tt*.012)*.05*k}else{const k=Math.min(1,(tt-t1)/(tH-t1));a=-.75+2.5*k*k*k}
   dy.copy(up).multiplyScalar(Math.cos(a)).addScaledVector(dirT,Math.sin(a));
   xw.copy(dirT).multiplyScalar(Math.cos(a)).addScaledVector(up,-Math.sin(a));
   r.p.set(B.x,H*(tt<260?c.backO(tt/260):1),B.z);c.axes(r.q,dy,xw);r.sc=1.15*sz});
  res.push(...f);
  res.push(c.halo(()=>{const r=f.rig;return r?{x:r.p.x,y:r.p.y,z:r.p.z}:null},1.1*sz,{pal:'ossVert',life:o.arme+o.coup,puls:1,a:.55}));
  c.ombreSol(B,.8,{life:o.arme+o.coup+300});
  c.nuage({x:B.x,y:.3,z:B.z},c.n2(3,6),{pal:'ossBrume',sp:.7,up:.6,taille:1,life:700,gl:.7});
  // tourbillon vert : étincelles qui spiralent autour de la cible, sous sa tête
  const t0=performance.now();
  c.emettre(o.arme-200,()=>{const n=c.petit()?1:2;for(let i=0;i<n;i++){const cc=c.versCam(S,-1),a=Math.atan2(cc.z-S.z,cc.x-S.x)+Math.sin((performance.now()-t0)*.006+i*1.7)*1.5,r=1.35*sz;
   c.etincelles({x:S.x+Math.cos(a)*r,y:.2+((performance.now()-t0)%600)/600*.5,z:S.z+Math.sin(a)*r},1,{pal:'ossVert',sp:0,vx:-Math.sin(a)*3,vz:Math.cos(a)*3,up:.15,grav:0,life:260,taille:1.1})}});
  c.runes(S,1.8,{pal:'ossVert',vite:420,life:o.arme+o.coup+500,gl:.8});
  res.sz=sz;res.k0=k0;return res}
 // le coup : la faux s'éteint net, côtes d'os qui sortent derrière la cible, fissures, éclats
 function frappe(c,u,t,fx,f){c.ranger(fx,120);
  c.cage3(t,{n:5,r:1.7*(fx.sz||1),haut:1.6,ouverture:1.3,pal:'os',mat:'os',life:900});
  // (corr. 1) côtes et os qui jaillissent du sol sur les côtés et derrière la cible, sillage du coup au sol
  const S=c.sol(t),sz=fx.sz||1,k0=fx.k0||1;
  for(let i=0;i<(c.petit()?3:5);i++){const P=i<2?c.lateral(t,i?-k0:k0,(1.25+.2*i)*sz,.35+.2*i):c.fond(t,(1.1+.2*(i-2))*sz,(i-3)*.9*sz);
   c.cote3(P,{vers:S,haut:(1.25+.15*(i%2))*sz,courbe:.6,pal:'os',mat:'os',rimF:.55,life:950,vite:130,age:-i*30});
   c.obj('os',{x:P.x+c.R(-.25,.25),y:.15,z:P.z+c.R(-.25,.25)},{pal:'os',mat:'os',lc:1,rimF:.5,sc:c.R(.35,.5)*sz,rx:c.R(-1,1),ry:c.R(0,6),rz:c.R(1,2),pousse:160,rebondit:1,pop:0,life:950,age:-i*30-40,fout:300})}
  impact(c,t,{f:1.15*f,vie:1300,gl:1});
  c.onde(c.sol(t),.4,2.2,{pal:'ossVert',life:520})}
})();

/* ===== ombre_erebe.js ===== */
/* Érèbe (bastion du néant, légendaire : écailles noires, ventre violet, cristaux violets, cornes d'os, yeux magenta).
   N'appelle que OmbreMoteur (+ l'animation d'origine du jeu, rejouée telle quelle : mêmes durées, même moment des dégâts).
   Retour du propriétaire (15/12) : « garde les bases ». On rejoue l'animation d'origine et on ajoute par-dessus :
   basic  « Griffe du vide » (claw : course, entaille magenta) : quatre serres d'obsidienne en volume (comme l'icône) se forment au-dessus
                             du flanc de la cible et la ratissent ; fissures violettes au sol, éclats de cristal noir lancés sur les côtés ;
                             la Protection gagnée : quelques éclats violets tournent doucement aux pieds d'Érèbe.
   special « Mur d'ombre » (rempartDeCristal : dôme) : un mur d'éclats de cristal noir aux fissures violettes (icône) sort lentement du sol
                             derrière et sur les côtés d'Érèbe, sol fendu qui luit, lueurs qui montent : un bouclier, pas une attaque.
   ult « Abîme protecteur » (eclipseDuNeant : trou noir à disque d'accrétion) : le terrain plonge dans le noir et la couleur se retire ;
                             le néant aspire : éclats de cristal et pierres arrachés du sol tournent en spirale vers le trou, poussière
                             violette aspirée, sol qui se creuse ; au coup, éclair magenta qui découpe les silhouettes, éclats projetés,
                             puis voile doux de Protection sur les alliés (lent, lilas).
   special2 « Chaînes du Néant » (devour : trois passes, morsure) : de vraies chaînes noires sortent du sol et lient la cible, son énergie
                             est aspirée vers Érèbe ; au coup les chaînes cassent (maillons qui volent et rebondissent). Pas de trou noir
                             (ne ressemble pas à l'ultime).
   charge / main / fin (ultime en ciné longue) : animations d'origine + nuit, poussière aspirée, éclats en spirale ; fin : sol fendu.
   Durées et moment des dégâts = ceux d'origine. */
(()=>{if(!window.OmbreMoteur)return;
 const ID='erebe',CINES={ult:'eclipseDuNeant'},COUR=(window.__erebeCour||5.2);   // taille de la couronne d'éclipse de l'ultime
 const vers=(c,u,t)=>{const E=c.ecran().r,A=c.jeu.upos(u),B=c.jeu.upos(t);return (E[0]*(B.x-A.x)+E[2]*(B.z-A.z))>0?-1:1};
 const taille=t=>Math.max(1,(t&&t.m&&t.m.size)||1);
 const wp=(J,u,h)=>{try{return u&&u.m?J.wp(u,h):null}catch(e){return null}};
 function origine(c,k,u,t,ap){const J=c.jeu,ab=c.ab;
  if(k==='special'&&window.Cine&&Cine.SUPPORT_CINES&&Cine.resolveSupportAnim){const f=Cine.SUPPORT_CINES[Cine.resolveSupportAnim(u,'special',ab)];if(f)return f(u,t,ap,ab,false)}
  if(CINES[k]&&window.Cine&&Cine.ALL_CINES&&Cine.ALL_CINES[CINES[k]])return Cine.ALL_CINES[CINES[k]](u,t,ap,ab,k==='ult');
  const O=OmbreMoteur._orig[ID],o=O&&O.anim[k];if(o)return o(u,t,ap);
  const f=ab&&ab.a&&((k==='ult'?J.U[ab.a[0]]:null)||J.A[ab.a[0]]||J.U[ab.a[0]]);return f?f(u,t,ap,ab.a[1]):J.melee(u,t,ap)}
 function suite(c,etat,fn){const g=c.jeu.G();(async()=>{try{await fn(()=>etat.fini||c.jeu.G()!==g)}catch(e){console.error('OmbreMoteur '+ID,e)}})()}

 /* ---------------------------------------------------------------- v252 (le propriétaire, 16/12 : « on vois pas bien l'ulti » ; audit du 19/12 :
    « la couronne d'éclipse n'apparaît que 0,4 s et elle est coupée par le haut de l'écran ; ensuite 1 s sans rien »)
    La couronne d'éclipse (disque noir cerclé de lumière lilas) est maintenant le fil de toute l'ultime : elle naît au-dessus d'Érèbe
    pendant la charge, file au-dessus du camp adverse, grossit, puis FRAPPE : elle flamboie, une déchirure du vide descend d'elle sur
    chaque ennemi, onde au sol, puis elle s'effondre en éclats de cristal noir. Elle n'est plus effacée par les chiffres (sansGarde). */
 const CR=new WeakMap(),HC=3.6;
 // plan sur le camp adverse pendant le coup (ciné longue) : un peu plus large et plus haut que celui du jeu, pour garder la couronne entière
 const plan=(J,s)=>{try{J.cut(new THREE.Vector3(-s*5,1.7,0),new THREE.Vector3(s*3.2,2.3,9))}catch(e){}};
 function couronne(c,P,sc,vie,ms){const p=c.lune(P,sc,{eclipse:1,pal:'erebeVide',life:vie,fin:.02,fout:.04,gl:1,croit:ms||320,reel:1});if(p)p.sansGarde=1;return p}
 // forme tenue en TEMPS RÉEL (le ralenti du coup ne la fige pas) : vit ms millisecondes réelles après un retard ; fn(p,e), e de 0 à 1
 function vrai(c,o,ms,fn,retard){const T=performance.now()+(retard||0),a0=o.a===undefined?1:o.a;
  return c.add(Object.assign({life:9e4,fin:0,fout:0,sansGarde:1},o,{a:retard?0:a0,
   f:(p)=>{const e=(performance.now()-T)/ms;if(e>=1){p.life=Math.min(p.life,p.age+1);return}if(e<0){p.a=0;return}p.a=a0;fn(p,e)}}))}
 // LE COUP de l'Abîme (ciné courte et longue) : cr = la couronne (peut manquer), fs = les adversaires
 function frappe(c,u,fs,cr){const J=c.jeu,pt=c.petit(),T=performance.now();
  const C0=J.center(u),P=cr?{x:cr.x,y:cr.y,z:cr.z}:{x:C0.x,y:2.6,z:C0.z},w0=cr?cr.w:COUR;
  // la couronne flamboie pendant l'image arrêtée (× 1,2), rétrécit lentement, puis s'effondre d'un coup (1,5 s réelle en tout)
  if(cr){cr.life=cr.age+9e4;cr.fin=0;cr.fout=0;cr.croit=0;
   cr.f=(p)=>{const e=(performance.now()-T)/1500;if(e>=1){p.life=Math.min(p.life,p.age+1);return}
    const k=e<.36?1+.15*Math.sin(e/.36*1.5708):e<.82?1.15-.4*(e-.36)/.46+.03*Math.sin(e*40):.75*Math.pow(Math.max(0,1-(e-.82)/.18),1.5);p.w=p.h=w0*Math.max(.02,k)}}
  c.eclair(P,pt?2:3,{pal:'erebeVide'});
  // une déchirure du vide descend de la couronne sur chaque adversaire (elle pousse en temps réel, lèvres lilas)
  fs.forEach(x=>{if(!x||!x.m)return;const S=c.sol(x),sz=taille(x),B={x:P.x+(S.x-P.x)*.12,y:P.y-w0*.2,z:P.z+(S.z-P.z)*.12};
   const dx=S.x-B.x,dy=.5*sz-B.y,dz=S.z-B.z,l=Math.hypot(dx,dy,dz)||1;
   const f=c.faille(B,{haut:l,larg:pt?.8:1.05,dir:[dx/l,dy/l,dz/l],pal:'erebeVide',vite:120,reel:1,life:520,gl:1,fout:.5});if(f)f.sansGarde=1;
   vide(c,x,{f:pt?.8:1,vie:1300,bas:1});
   c.etincelles({x:S.x,y:.5*sz,z:S.z},c.n2(3,7),{pal:'erebeVide',sp:4,up:.5,grav:7,life:420,taille:1.3})});
  // grande onde lilas puis onde sombre, au sol, en temps réel (elles balaient le camp pendant l'image arrêtée)
  {const Z=c.zone(fs.filter(x=>x&&x.m));if(Z){const Rz=Math.min(4.6,Math.max(Z.rx,Z.rz)+.5);
    vrai(c,{k:19,gr:1,pal:'erebeVide',x:Z.cx,y:.075,z:Z.cz,w:1,h:1,gl:1,dx:1,dy:0,dz:0},800,(p,e)=>{const r=.8+(Rz*1.3-.8)*(1-Math.pow(1-e,2.4));p.w=p.h=r*2.5;if(e>.55)p.a=(1-e)/.45});
    vrai(c,{k:19,gr:0,pal:'erebeVide',x:Z.cx,y:.07,z:Z.cz,w:1,h:1,gl:1,dx:0,dy:0,dz:1},920,(p,e)=>{const r=.6+(Rz*1.75-.6)*(1-Math.pow(1-e,2.2));p.w=p.h=r*2.5;if(e>.5)p.a=(1-e)/.5},170)}}
  // quand elle s'effondre : éclair, deuxième onde lilas sur tout le camp, gros éclats de cristal noir et braises violettes qui retombent
  let fait=false;const Z2=c.zone(fs.filter(x=>x&&x.m)),R2=Z2?Math.min(4.6,Math.max(Z2.rx,Z2.rz)+.5)*1.3:3,C2=Z2?{x:Z2.cx,z:Z2.cz}:{x:P.x,z:P.z+.8};
  c.emettre(900,()=>{if(fait||performance.now()-T<1230)return;fait=true;
   c.eclair(P,pt?2:3,{pal:'erebeVide'});
   vrai(c,{k:19,gr:1,pal:'erebeVide',x:C2.x,y:.075,z:C2.z,w:1,h:1,gl:1,dx:1,dy:0,dz:0},680,(p,e)=>{const r=.5+(R2-.5)*(1-Math.pow(1-e,2.2));p.w=p.h=r*2.5;if(e>.4)p.a=(1-e)/.6});
   c.eclats3(P,pt?6:16,{pal:'erebeCristal',mat:'miroir',sp:5,up:1.1,grav:10,taille:.7,life:950,rimF:1.8,emi:.7});
   c.etincelles(P,c.n2(12,26),{pal:'erebeVide',sp:6,up:.5,grav:6,life:700,taille:2,braise:true});
   c.suie(P,c.n2(5,10),{pal:'erebeVide',sp:2.2,up:.3,grav:2.6,taille:1.6,braise:true,life:900,opt:1})});
 }
 // impact BAS du néant : sol fendu violet, éclats de cristal noir et étincelles magenta lancés à plat depuis les flancs
 function vide(c,t,o={}){if(!t||!t.m)return;const S=c.sol(t),f=o.f||1,P0=c.derriere(t,.3);
  c.tache(S,1.7*f,{pal:'erebeSol',fissures:1,vite:200,life:o.vie||1200,gl:1});
  // plusieurs cibles : SEULEMENT au sol
  if(o.bas){c.onde(S,.4,1.8*f,{pal:'erebeVide',life:520});return}
  c.eclair({x:P0.x,y:.3,z:P0.z},(c.petit()?.35:.55)*f,{pal:'erebeVide'});
  for(const k of [-1,1]){const L=c.lateral(t,k,.9,.3),Q={x:L.x,y:.3,z:L.z};
   c.eclats3(Q,c.n2(2,4)*f|0,{pal:'erebeCristal',mat:'miroir',sp:(o.bas?2:3.4)*f,up:o.bas?.4:1,grav:12,taille:.3,life:o.bas?600:850,ecran:1,cote:k,rimF:1.2,emi:.1});
   c.etincelles(Q,c.n2(4,8)*f|0,{pal:'erebeVide',sp:(o.bas?3:5)*f,up:o.bas?0:.2,grav:8,life:o.bas?260:360,taille:1.1,ecran:1,cote:k})}}
 // Protection d'Érèbe : éclats violets qui tournent lentement à ses pieds (doux, montée lente : un bonus, pas une attaque)
 function protection(c,u,ms=900){const S=c.sol(u),sz=taille(u),n=c.petit()?3:6,res=[];
  for(let i=0;i<n;i++){const a0=i/n*6.283;
   res.push(c.obj('eclat',{x:S.x,y:.3,z:S.z},{pal:'erebeAme',mat:'miroir',lc:0,sc:.22*sz,life:ms,pop:260,fout:300,emi:.35,rimF:1,
    f:(p)=>{const tt=p.age/1000,a=a0+tt*1.6,r=1.05*sz;p.x=S.x+Math.cos(a)*r;p.z=S.z+Math.sin(a)*r;p.y=.25+tt*.35+Math.sin(a*2)*.06;p.ry=a;p.rx=.4;p.rz=tt*2}}))}
  res.push(c.runes(S,1.3*sz,{pal:'erebeAme',vite:500,life:ms,gl:.6,a:.7}));
  res.push(c.halo({x:S.x,y:.05,z:S.z},1.1*sz,{pal:'erebeAme',life:ms,a:.3,puls:1}));
  return res}   // la liste elle-même (les émetteurs y ajoutent encore : tout est rangé au coup)

 OmbreMoteur.dragon(ID,{
  pal:'vide',
  teintes:{
   erebeVide:   ['#050208','#1c0f2c','#f0c2ff','#ff3bd0'],   // néant : noir, liseré lilas, accent magenta (yeux #D9187D / #ff3bd0)
   erebeSol:    ['#07030c','#1d1030','#e2a6ff','#c77dff'],   // sol fendu, fissures violettes
   erebeCristal:['#0a0612','#1a0f2e','#e4b8ff','#c77dff'],   // cristal noir aux arêtes violettes (planche : #0D0C10, #58196E)
   erebeOs:     ['#2a2430','#e6e2d6','#fffaf0','#c77dff'],   // serres d'os (cornes #E6E2D6)
   erebeAme:    ['#2a1440','#b892e8','#f6ecff','#e0b0ff'],   // Protection : lilas doux
   erebeChaine: ['#09070e','#2a2338','#ffb0ee','#ff3bd0']    // chaînes du néant : métal noir, reflets magenta
  },

  /* ------------------------------------------------------------ Griffe du vide (claw : melee, coup ≈ 660) */
  basic:async(u,t,ap,c)=>{const J=c.jeu,etat={fini:false},L=[],gr=[];let coup=false,amb=null,ser=[],pro=[];
   const ap2=()=>{if(coup)return;coup=true;ap();
    try{vide(c,t);J.shake(140);pro=protection(c,u,850);
     // (corr. 1) au coup : les griffes du vide se referment, bouffée de vide derrière la cible, éclats, halo violet bref sur la cible
     c.ranger(gr,140);const S=c.sol(t),sz=taille(t),F=c.fond(t,.55);
     c.nuage({x:F.x,y:.45*sz,z:F.z},c.n2(6,10),{pal:'erebeVide',sp:.9,up:.25,taille:.95*sz,life:420,etale:.7,etaleY:.25,grandit:.6,gl:.9,a:.95});
     const P0=c.derriere(t,.25);c.halo({x:P0.x,y:.75*sz,z:P0.z},2.3*sz,{pal:'erebeVide',life:240,fin:.02,fout:.7,a:.85});
     for(const k of [-1,1]){const L=c.lateral(t,k,.95,.3);c.eclats3({x:L.x,y:.35,z:L.z},c.n2(5,7),{pal:'erebeCristal',mat:'miroir',sp:3.8,up:1,grav:12,taille:.28,life:780,ecran:1,cote:k,rimF:1.3,emi:.15})}
    }catch(e){console.error('OmbreMoteur '+ID,e)}};
   try{
    amb=c.nuit({force:.22,ms:1050,monte:160,retour:320,teinte:'#12061e',tk:.4});
    L.push(c.traineeDouce(()=>wp(J,u,.5),380,{pal:'erebeVide',taille:1,life:380,up:.15,gl:.8,cad:38}));
    suite(c,etat,async(stop)=>{await J.wait(330);if(stop()||coup)return;ser=serres(c,u,t,()=>coup);
     // (corr. 1) la GRIFFE DU VIDE de l'icône : trois ou quatre grandes griffes d'obsidienne à liseré violet sortent du sol sur les
     // côtés et derrière la cible (jamais côté caméra) et se tendent vers elle
     const sz=taille(t),k0=vers(c,u,t),S=c.sol(t),n=c.petit()?3:4;
     for(let i=0;i<n;i++){const G=i<2?c.lateral(t,i?-k0:k0,(1.05+.1*i)*sz,.3):c.fond(t,(1+.25*(i-2))*sz,(i-2.5)*.9*sz);
      const g=c.griffe3(G,{vers:S,pal:'erebeCristal',mat:'miroir',haut:(1.45-.12*i)*sz,larg:.36*sz,vite:200,life:1400,rimF:1.6,emi:.3,puls:1,penche:.42,age:-i*35});
      if(g)gr.push(g);gr.push(c.ombreSol(G,.45*sz,{life:1200}));gr.push(c.halo({x:G.x,y:.25,z:G.z},.9*sz,{pal:'erebeVide',life:1200,a:.45,puls:1}))}
     gr.push(c.tache(S,1.3*sz,{pal:'erebeSol',fissures:1,vite:260,life:1400,gl:.9}))});
    await origine(c,'basic',u,t,ap2);
   }finally{etat.fini=true;if(!coup){coup=true;ap()}c.ranger(ser,150);c.ranger(gr,150);c.ranger(L,150);c.ranger(pro,250);if(amb)amb(250);}
  },

  /* ------------------------------------------------------------ Mur d'ombre (rempartDeCristal : pose 180, dôme 580 dont effet à 42 %) */
  special:async(u,t,ap,c)=>{const J=c.jeu,etat={fini:false},L=[];let coup=false,amb=null,mur=[];
   const ap2=()=>{if(coup)return;coup=true;ap();
    try{const S=c.sol(u),sz=taille(u);
     c.onde(S,.5,2,{pal:'erebeAme',doux:1,life:700});
     L.push(...c.lueurs({x:S.x,y:.1,z:S.z},c.n2(4,8),{pal:'erebeAme',etale:1.2*sz,vy:1,etal:200}));
    }catch(e){console.error('OmbreMoteur '+ID,e)}};
   try{
    amb=c.nuit({force:.34,ms:1150,monte:260,retour:380,teinte:'#120620',tk:.45,desat:.2});
    const S=c.sol(u),sz=taille(u);
    L.push(c.tache(S,2*sz,{pal:'erebeSol',fissures:1,vite:600,life:1200,gl:.7}));
    L.push(c.halo({x:S.x,y:.15,z:S.z},1.7*sz,{pal:'erebeCristal',life:1100,a:.35,puls:1}));
    mur=muraille(c,u);
    await origine(c,'special',u,t,ap2);
   }finally{etat.fini=true;if(!coup){coup=true;ap()}c.ranger(mur,300);c.ranger(L,250);if(amb)amb(300);}
  },

  /* ------------------------------------------------------------ Abîme protecteur (eclipseDuNeant : faceTo, envol 320, implosion 560 → coup, 440, 240) */
  ult:async(u,t,ap,c)=>{const J=c.jeu,etat={fini:false},L=[];let coup=false,amb=null,deb=[],al=[],cour=[],cr=null;
   const fs=J.foes(u).filter(x=>x&&!x.dead&&x.m);
   // v252 : plus de « dézoom maximal » (T3.zk 1,48 + plan forcé sur toute l'arène) : le cadrage du jeu suit maintenant le lanceur
   // et les cibles ; la couronne est gardée dans l'image par un faux combattant ajouté au cadrage après le coup (voir ap2)
   // v145 (le propriétaire, 16/12 : « on vois pas bien l'ulti ») : sur un décor déjà sombre le noir cachait le trou noir (boule noire sur fond
   // noir) → assombrissement très léger sur décor sombre, et une couronne d'éclipse lumineuse autour du trou (voir plus bas)
   const sb=!!(c.sombre&&c.sombre());
   const ap2=()=>{if(coup)return;coup=true;ap();
    try{c.nuit({force:sb?.1:.4,ms:900,monte:50,retour:620,sil:1,tk:.5,teinte:'#0c0418',desat:sb?0:.3});c.ranger(L,140);
     // cadrage v252 : après le coup le jeu ne cadre plus que les unités touchées (4 m de haut) ; un faux combattant au pied de la
     // couronne garde celle-ci dans l'image
     try{const RC=J.RECUL;if(cr&&RC&&Array.isArray(RC.B))RC.B.push({m:{outer:{position:new THREE.Vector3(cr.x,0,cr.z),parent:1},size:1.3}})}catch(e){}
     frappe(c,u,fs,cr);cour=[];cr=null;   // la couronne flamboie, frappe chaque adversaire, puis s'effondre (elle se range seule)
     deb.forEach(e=>{if(!e||e.sorte!=='eclat')return;e.f=null;e.vx=0;e.vz=0;e.vy=-1;e.grav=14;e.sol=1;e.rebond=0;   // le néant lâche les débris : ils tombent et se dissolvent
      e.life=e.age+160;e.fout=160;e.retire=160});   // assemblage : marqués « s'éteint net » (comme c.ranger)
     c.ranger(deb.filter(e=>e&&e.sorte!=='eclat'),120);
     // Protection de 18 % sur les alliés : voile lilas doux, lent (après le coup)
     J.allies(u).filter(x=>x&&!x.dead&&x.m).forEach(x=>{const S=c.sol(x),sz=taille(x);
      al.push(c.runes(S,1.3*sz,{pal:'erebeAme',vite:600,life:1000,gl:.6,a:.6,age:-700}));
      /* assemblage : plus de lueurs montantes ici (elles passaient sur les « +soin » des alliés) */});
    }catch(e){console.error('OmbreMoteur '+ID,e)}};
   try{
    amb=c.nuit({force:sb?.15:.42,ms:1900,monte:380,retour:480,teinte:'#0c0418',tk:.5,desat:sb?0:.35,brouillard:sb?0:1});
    // couronne du trou noir : l'animation d'origine le fait naître après faceTo (140) + envol (320) et grossir pendant 560 ms, à 2,6 m
    // au-dessus du centre des adversaires ; un disque noir cerclé de lumière (éclipse), face caméra, grossit avec lui
    suite(c,etat,async(stop)=>{
     await J.wait(140+200);if(stop()||coup)return;
     const C0=J.center(u),g=c.petit()?.8:1;
     cr=couronne(c,{x:C0.x,y:2.6,z:C0.z},COUR*g,2600,520);if(cr)cour.push(cr);
    });
    // (corr. 1) brume du vide qui rampe au sol derrière les adversaires
    L.push(...c.brouillard(fs,{ms:1500,pal:'erebeVide',a:.75,dense:.55,r:2.2,rayon:[1.2,2.1]}));
    suite(c,etat,async(stop)=>{
     await J.wait(140);if(stop())return;
     deb=abime(c,u,fs,560+320);
    });
    await origine(c,'ult',u,t,ap2);
   }finally{etat.fini=true;if(!coup){coup=true;ap()}c.ranger(deb.filter(e=>e&&e.lie!==0&&e.f),150);c.ranger(L,150);c.ranger(cour,150);c.ranger(al,300);if(amb)amb(300)}
  },

  /* ------------------------------------------------------------ Chaînes du Néant (devour : faceTo, 3 passes de 140, 160, 100 → coup, 500) */
  special2:async(u,t,ap,c)=>{const J=c.jeu,etat={fini:false},L=[];let coup=false,amb=null,ch=[],pro=[];
   const sz=taille(t);
   const ap2=()=>{if(coup)return;coup=true;ap();
    try{
     // les chaînes cassent : maillons qui volent à plat vers les côtés et rebondissent
     const E=c.ecran().r,El=Math.hypot(E[0],E[2])||1;
     ch.forEach(e=>{if(e&&e.k===-1){e.f=null;e.life=e.age+1}});
     ch.forEach(e=>{if(!e||e.sorte!=='maillon'||e.sx<.01)return;e.f=null;e.lie=0;e.q=null;e.rx=c.R(0,6);const sg=Math.random()<.5?-1:1,v=c.R(2,5);e.vx=E[0]/El*sg*v;e.vz=E[2]/El*sg*v;e.vy=c.R(.5,2.5);e.grav=11;e.sol=1;e.rebond=.35;
      e.wx=c.R(-12,12);e.wy=c.R(-6,6);e.wz=c.R(-12,12);e.life=e.age+c.R(500,800);e.fout=260});
     c.ranger(ch.filter(e=>e&&e.sorte!=='maillon'),100);c.ranger(L.filter(e=>e&&e.k===25),60);
     vide(c,t,{f:1.1,vie:1200});J.shake(160);
     pro=protection(c,u,1100);
    }catch(e){console.error('OmbreMoteur '+ID,e)}};
   try{
    amb=c.nuit({force:.45,ms:1500,monte:220,retour:400,teinte:'#100418',tk:.45,desat:.3});
    suite(c,etat,async(stop)=>{
     await J.wait(120);if(stop())return;
     // les chaînes sortent du sol (derrière et sur les côtés de la cible) et la lient
     const pts=c.arc(t,c.petit()?2:3,1.9*sz,1.35);
     pts.forEach((P,i)=>{ch.push(...c.chaine3({x:P.x,y:.05,z:P.z},()=>wp(J,t,.5+.15*(i%2))||c.sol(t),1400,{pal:'erebeChaine',mat:'miroir',sc:.26,vite:300,mou:.25,rimF:1.5,emi:.4,age:-i*60}));
      L.push(c.tache(P,.55,{pal:'erebeSol',fissures:1,vite:200,life:1100,gl:1}));c.etincelles({x:P.x,y:.1,z:P.z},c.n2(2,4),{pal:'erebeVide',sp:1.5,up:.8,grav:8,life:320})});
     L.push(c.tache(c.sol(t),1.5*sz,{pal:'erebeSol',vite:500,life:1200,gl:.6}));
     await J.wait(300);if(stop()||coup)return;
     // l'énergie de la cible est aspirée vers Érèbe (filets de lueur violette)
     L.push(c.emettre(600,()=>{if(coup||Math.random()>(c.petit()?.35:.7))return;const A=wp(J,t,.3),B=wp(J,u,.4);if(!A||!B)return;const dx=B.x-A.x,dy=B.y-A.y,dz=B.z-A.z;
      L.push(...c.etincelles({x:A.x+c.rs()*.5,y:A.y+c.rs()*.2,z:A.z+c.rs()*.5},1,{pal:'erebeVide',sp:0,vx:dx*2.6,vz:dz*2.6,up:dy*2.6,grav:0,drag:0,life:380,taille:1.1}))}));
    });
    await origine(c,'special2',u,t,ap2);
   }finally{etat.fini=true;if(!coup){coup=true;ap()}c.ranger(ch.filter(e=>e&&e.lie!==0),150);c.ranger(L,150);c.ranger(pro,250);if(amb)amb(300);}
  },

  /* ------------------------------------------------------------ ciné longue (v252 : refaite, sans l'animation d'origine)
     Avant : le trou noir d'origine naissait à 6,5 m au-dessus de la cible, hors de l'image, et rien ne se voyait avant le coup.
     charge (1500, comme avant) : gros plan sur Érèbe ; la couronne d'éclipse naît contre lui et monte au-dessus de sa tête. */
  charge:async(u,t,col,c)=>{const J=c.jeu,L=[];let cr=null,ok=false;
   const sb=!!(c.sombre&&c.sombre()),amb=c.nuit({force:sb?.18:.5,ms:1600,monte:300,retour:320,teinte:'#0c0418',tk:.5,desat:sb?0:.35});   // v145 : léger sur décor déjà sombre
   try{
    const S=c.sol(u),sz=taille(u),g=c.petit()?.8:1;
    J.pose(u,{r:-1.2,b:-.3},420);
    L.push(c.tache(S,2.1,{pal:'erebeSol',fissures:1,vite:700,life:1550,gl:.9}));
    L.push(c.runes(S,1.9,{pal:'erebeVide',vite:600,life:1550,gl:.9,tourne:-1.8}));
    const y0=1.2*sz,y1=Math.min(3.5,2.5+.75*sz);
    cr=couronne(c,{x:S.x,y:y0,z:S.z-.7},2.8*g,4300,500);
    if(cr){const w0=cr.w;cr.f=(p)=>{const e=Math.min(1,p.age/1250),k=1-Math.pow(1-e,3);p.y=y0+(y1-y0)*k+Math.sin(p.age*.006)*.04;p.w=p.h=w0*(.35+.65*k)};CR.set(u,cr)}
    // poussière d'étoiles bue par la couronne (autour d'elle, au-dessus d'Érèbe : rien ne passe devant son étiquette)
    L.push(c.emettre(1300,()=>{if(!cr||Math.random()>(c.petit()?.3:.6))return;const a=Math.random()*6.283,r=c.R(1.5,2.4),P={x:cr.x+Math.cos(a)*r,y:cr.y+Math.sin(a)*r*.8,z:cr.z};
     L.push(...c.etincelles(P,1,{pal:Math.random()<.5?'erebeVide':'erebeCristal',sp:0,vx:(cr.x-P.x)*2.4,up:(cr.y-P.y)*2.4,vz:0,grav:0,life:400,taille:1.2,opt:1}))}));
    await J.wait(1500);ok=true;
   }finally{c.ranger(L,150);amb(200);if(!ok&&cr){CR.delete(u);cr.f=null;cr.life=Math.min(cr.life,cr.age+150)}}},
  /* le coup (mêmes temps que l'animation d'origine : faceTo, 650 + 220 → coup, 500) : la couronne file au-dessus du camp adverse
     (0 → 0,4 s, plan large du jeu), puis coupe sur le camp (plan() : repris juste après le coup, donc aucun saut au coup), elle grossit et
     boit les lueurs, puis frappe. */
  main:async(u,t,ap,c)=>{const J=c.jeu,etat={fini:false},L=[];let coup=false,amb=null,deb=[],cr=null;
   const fs=J.foes(u).filter(x=>x&&!x.dead&&x.m),sb=!!(c.sombre&&c.sombre());let s0=1;try{s0=J.side(u)}catch(e){}
   const ap2=()=>{if(coup)return;coup=true;ap();
    try{c.nuit({force:sb?.1:.4,ms:900,monte:50,retour:620,sil:1,tk:.5,teinte:'#0c0418',desat:sb?0:.3});
     const E=c.ecran().r,El=Math.hypot(E[0],E[2])||1;
     deb.forEach(e=>{if(!e||e.sorte!=='eclat')return;e.f=null;const sg=Math.random()<.5?-1:1,v=c.R(3,6);e.vx=E[0]/El*sg*v;e.vz=E[2]/El*sg*v;e.vy=c.R(.5,2);e.grav=10;e.sol=1;e.rebond=.25;e.life=e.age+c.R(500,800);e.fout=260});
     c.ranger(deb.filter(e=>e&&e.sorte!=='eclat'),120);
     plan(J,s0);frappe(c,u,fs,cr);cr=null;
    }catch(e){console.error('OmbreMoteur '+ID,e)}};
   try{
    amb=c.nuit({force:sb?.18:.5,ms:1700,monte:300,retour:450,teinte:'#0c0418',tk:.5,desat:sb?0:.35});   // v145 : idem
    const cib=(t&&!t.dead&&t.m)?t:fs[0];if(!cib)return;
    const Z=c.zone(fs),g=c.petit()?.8:1,P1={x:Z.cx,y:c.petit()?3.05:HC,z:Z.cz-.8},s=s0;   // téléphone : plus bas (image moins haute)
    cr=CR.get(u)||null;CR.delete(u);
    if(!cr||cr.life-cr.age<1800){const S=c.sol(u);cr=couronne(c,{x:S.x,y:3,z:S.z-.7},2.8*g,3200,200)}
    await J.faceTo(u,J.upos(cib));J.pose(u,{r:-1.6,b:-.4},260);
    if(cr){const P0={x:cr.x,y:cr.y,z:cr.z},w0=cr.w,w1=COUR*g,a0=cr.age;
     cr.f=(p)=>{const e=p.age-a0,k=Math.min(1,e/430),q=k*k*(3-2*k),h=Math.min(1,Math.max(0,(e-430)/440));
      p.x=P0.x+(P1.x-P0.x)*q;p.z=P0.z+(P1.z-P0.z)*q;p.y=P0.y+(P1.y-P0.y)*q+Math.sin(k*3.1416)*.7+Math.sin(e*.006)*.05;p.w=p.h=w0+(w1-w0)*q+w1*.1*h}}
    suite(c,etat,async(stop)=>{await J.wait(100);if(stop())return;deb=abime(c,u,fs,770)});
    await J.tw(410,()=>{});
    plan(J,s);
    // les lueurs du camp sont bues par la couronne
    if(cr)fs.forEach(x=>{L.push(c.emettre(440,()=>{if(!cr||Math.random()>(c.petit()?.2:.5))return;const F=c.fond(x,c.R(.2,1),c.rs()*1.2),P={x:F.x,y:c.R(.3,1.5),z:F.z};
      L.push(...c.etincelles(P,1,{pal:Math.random()<.6?'erebeVide':'erebeCristal',sp:0,vx:(cr.x-P.x)*2.5,up:(cr.y-P.y)*2.5,vz:(cr.z-P.z)*2.5,grav:0,life:370,taille:1.4,opt:1}))}))});
    await J.tw(460,()=>{});
    J.pose(u,{r:0,b:.25},100);
    J.shake(900);
    ap2();
    try{if(t&&!t.dead&&t.m)J.squash(t,.75,650)}catch(e){}
    await J.wait(500);
   }finally{etat.fini=true;if(!coup){coup=true;ap()}c.ranger(deb.filter(e=>e&&e.f),150);c.ranger(L,150);if(amb)amb(300);
    if(cr){cr.f=null;cr.life=Math.min(cr.life,cr.age+150)}}
  },
  /* fin (500, comme avant) : la moitié « protecteur » de l'attaque : voile lilas sur chaque allié ; sol fendu violet sous les adversaires */
  fin:async(u,t,col,c)=>{const J=c.jeu;
   J.foes(u).filter(x=>x&&!x.dead&&x.m).forEach(x=>{c.tache(c.sol(x),1.8,{pal:'erebeSol',fissures:1,vite:220,life:1100,gl:1})});
   const al=J.allies(u).filter(x=>x&&!x.dead&&x.m);if(al.indexOf(u)<0&&!u.dead&&u.m)al.push(u);
   al.forEach(x=>protection(c,x,800));
   await J.wait(500)}
 });

 // serres d'obsidienne : quatre griffes courbes en volume au-dessus du flanc de la cible tourné vers Érèbe, qui la ratissent au coup
 function serres(c,u,t,coup){const J=c.jeu,sz=taille(t),A=J.upos(u),B=J.upos(t),F=c.hdir(B,A),Rv={x:-F.z,z:F.x},res=[];
  const C={x:B.x+F.x*.95*sz,z:B.z+F.z*.95*sz},n=c.petit()?3:4;let tc=null;
  for(let i=0;i<n;i++){const s=n>1?i/(n-1)-.5:0,o=s*.75*sz;
   const e=c.obj('pointe',{x:C.x+Rv.x*o,y:1.9*sz,z:C.z+Rv.z*o},{pal:'erebeCristal',mat:'miroir',rimF:1.3,emi:.15,sx:.3*sz/.42*1.3,sy:.85*sz,sz:.3*sz/.42*1.3,life:900,pop:140,fout:200,
    f:(p)=>{let k=0;if(coup()){if(tc===null)tc=p.age;k=Math.min(1,(p.age-tc)/90)}const kk=k*k*(3-2*k);
     // armée haute, pointes vers la cible ; au coup elle descend en diagonale à travers le flanc
     const y=(1.75-1.45*kk)*sz,d=(.35-.75*kk)*sz;p.x=C.x+Rv.x*o+F.x*d;p.z=C.z+Rv.z*o+F.z*d;p.y=y+Math.sin(p.age*.02+i)*.03*(1-kk);
     p.q=p.q||c.Q();c.axes(p.q,{x:-F.x*.9,y:-.55-.6*kk,z:-F.z*.9},{x:0,y:-1,z:0})}});
   if(e)res.push(e)}
  res.push(c.halo({x:C.x,y:1.4*sz,z:C.z},1.8*sz,{pal:'erebeVide',life:500,a:.5}));
  res.push(...c.nuage({x:C.x,y:1.6*sz,z:C.z},c.n2(2,4),{pal:'erebeVide',sp:.3,up:.1,taille:.8*sz,life:420,etale:.6*sz,gl:.9,a:.8}));
  return res}   // la liste elle-même (les émetteurs y ajoutent encore : tout est rangé au coup)

 // mur d'ombre : éclats de cristal noir qui sortent lentement du sol en arc derrière et sur les côtés d'Érèbe, fissures violettes
 function muraille(c,u){const sz=taille(u),n=c.petit()?6:11,pts=c.arc(u,n,1.9*sz,1.85),res=[],S=c.sol(u);
  pts.forEach((P,i)=>{const h=(1.05+.45*Math.abs(P.s)+c.R(-.1,.15))*sz,dx=P.x-S.x,dz=P.z-S.z,dl=Math.hypot(dx,dz)||1;
   // (corr. 1) vrai mur : dalles plus hautes et plus larges, une faille violette douce qui pulse sur une dalle sur deux
   if(i%2===1){res.push(c.faille({x:P.x,y:.08,z:P.z},{pal:'erebeAme',haut:h*.85,larg:.22*sz,vite:520,life:1250,gl:.9,age:-200-i*30}));
    res.push(c.halo({x:P.x,y:h*.45,z:P.z},1*sz,{pal:'erebeAme',life:1150,age:-260,a:.4,puls:1}))}
   const q=c.axes(c.Q(),{x:dx/dl*.22,y:1,z:dz/dl*.22},{x:-dz/dl,y:0,z:dx/dl});
   const e=c.obj('eclat',{x:P.x,y:-.05,z:P.z},{pal:'erebeCristal',mat:'miroir',lc:1,rimF:1.4,emi:.15,puls:1,q,sx:.78*sz,sy:h,sz:.36*sz,life:1300,pop:0,pousse:420,rebondit:1,age:-Math.abs(i-(n-1)/2)*45,fout:380});
   if(e)res.push(e);
   res.push(c.ombreSol(P,.35*sz,{life:1250}));
   if(i%2===0)res.push(c.tache(P,.5*sz,{pal:'erebeSol',fissures:1,vite:400,life:1200,gl:1}))});
  res.push(c.runes(S,1.6*sz,{pal:'erebeCristal',vite:520,life:1250,gl:.8,tourne:.4}));
  return res}   // la liste elle-même (les émetteurs y ajoutent encore : tout est rangé au coup)

 // le néant aspire : éclats de cristal arrachés du sol qui tournent en spirale et montent vers le cœur du trou (sous 1,7 m : jamais
 // devant les étiquettes du rang arrière), poussière violette aspirée, sol qui se creuse sous la zone ; dur = ms avant le coup
 function abime(c,u,fs,dur,o={}){const J=c.jeu,res=[];if(!fs.length)return res;const Z=c.zone(fs),C={x:Z.cx,z:Z.cz},R0=Math.min(3.2,Math.max(Z.rx,Z.rz)+1.6)*(o.petit?.7:1);
  res.push(c.tache({x:C.x,y:0,z:C.z},Math.min(2.4,R0*.75),{pal:'erebeSol',fissures:1,vite:dur*.7,life:dur+500,gl:.9}));
  res.push(c.runes({x:C.x,y:0,z:C.z},Math.min(2.2,R0*.7),{pal:'erebeVide',vite:dur*.5,life:dur+300,gl:.8,tourne:-2.2}));
  const n=c.petit()?7:16,cv=c.versCam(C,1),fz=cv.x-C.x,fzz=cv.z-C.z;
  for(let i=0;i<n;i++){const a0=i/n*6.283+c.R(-.2,.2),r0=R0*c.R(.75,1.05),h0=c.R(.05,.2),sc=c.R(.18,.34);
   // pas devant la caméra au départ : on décale les angles qui tombent côté caméra vers les côtés
   const e=c.obj('eclat',{x:C.x,y:-.1,z:C.z},{pal:'erebeCristal',mat:'miroir',lc:1,rimF:1.2,emi:.1,sc,life:dur+1400,pop:120,age:-i*25,fout:260,
    f:(p)=>{const k=Math.min(1,p.age/dur),a=a0+k*k*5.2,r=r0*(1-.45*k*k);p.x=C.x+Math.cos(a)*r;p.z=C.z+Math.sin(a)*r;
     const devant=Math.max(0,(Math.cos(a)*fz+Math.sin(a)*fzz)/(Math.hypot(fz,fzz)||1));p.y=h0+k*.65*(1-.6*devant)+Math.sin(p.age*.01+i)*.05;
     p.rx=p.age*.006+i;p.ry=a;p.rz=p.age*.004}});
   if(e)res.push(e)}
  if(!o.petit)res.push(c.emettre(dur,()=>{if(Math.random()>(c.petit()?.3:.65))return;const a=Math.random()*6.283,r=R0*c.R(.8,1.1);
   res.push(...c.etincelles({x:C.x+Math.cos(a)*r,y:.15,z:C.z+Math.sin(a)*r},1,{pal:'erebeVide',sp:0,vx:-Math.cos(a)*r*1.6,vz:-Math.sin(a)*r*1.6,up:.3,grav:0,drag:.3,life:380,taille:1.1}))}));
  if(!o.petit)res.push(...c.nuage({x:C.x,y:.2,z:C.z},c.n2(3,6),{pal:'erebeVide',sp:.9,up:.05,taille:1.3,life:dur,etale:R0*.6,etaleY:.05,gl:.9,a:.8,vx:0,vz:0}));
  // (corr. 1) disque d'accrétion : poussière d'étoiles et étincelles magenta qui tournent en spirale autour du trou, au ras du sol
  const t0=performance.now(),nE=o.petit?.35:(c.petit()?.5:1);
  res.push(c.emettre(dur,()=>{for(let j=0;j<3;j++){if(Math.random()>nE*.9)continue;const a=Math.random()*6.283,r=R0*c.R(.45,1),tg=1.9*r,ri=-.9*r;
   const P={x:C.x+Math.cos(a)*r,y:c.R(.08,.45),z:C.z+Math.sin(a)*r},vx=-Math.sin(a)*tg+Math.cos(a)*ri,vz=Math.cos(a)*tg+Math.sin(a)*ri;
   if(j===2)res.push(...c.etoiles(P,1,{pal:'erebeVide',sp:0,vx,vz,up:.1,grav:0,life:520,taille:.7,opt:1}));
   else res.push(...c.etincelles(P,1,{pal:j?'erebeCristal':'erebeVide',sp:0,vx,vz,up:.15,grav:0,drag:.2,life:c.R(380,620),taille:c.R(.8,1.3),opt:1}))}}));
  return res}   // la liste elle-même (les émetteurs y ajoutent encore : tout est rangé au coup)
})();

/* ===== ombre_nihil.js ===== */
/* Nihil (légendaire d'ombre, « Dévoreur du Néant ») : noir pur, ventre violet sombre, fêlures et yeux cramoisis.
   N'appelle que OmbreMoteur.

   ATTENTION, constaté le 15/12 : dans le jeu en ligne, les TROIS attaques de Nihil jouent la même animation,
   boss_nihil_effacement de boss_attaques_3d.js (Antigravity) : la table ROUTE de ce fichier vise l'id « nihil », pensé pour le
   boss de l'Épreuve, mais l'id est aussi celui du dragon jouable. Temps d'origine (les seuls que le propriétaire voit) : 12 aiguilles
   qui convergent en 480 ms → coup → 420 ms. On garde ces temps pour les trois attaques.
   Le moteur rend la main à OmbreMoteur pour l'attaque de base (aiguillage général de Cine.pick pour basic / special2).

   basic  « Morsure du Néant » : vraie morsure (élan court vers la cible) ; une gueule fantôme de crocs noirs à liseré rouge sort du
                                sol autour de la cible et se referme avec Nihil ; fêlures rouges, sang noir, venin au coup.
   special « Silence »         : GARDE l'idée d'origine (les aiguilles du néant qui convergent sur la cible) en vrais pieux noirs à
                                liseré rouge, venus de derrière et des côtés ; + l'icône : chaînes qui sortent du sol et ligotent la
                                cible, orbe noir scellé derrière elle, runes rouges au sol ; au coup les maillons sautent.
   ult « Fin de toute chose »  : REFAIT (demande du propriétaire). Le néant avale la lumière, le terrain et le son, puis rend tout d'un coup :
                                la lumière baisse, le sol des ennemis se fend et noircit, un astre noir s'ouvre entre les camps et
                                aspire les lueurs ; des tentacules de vide sortent derrière chaque ennemi ; des éclats du « monde »
                                tournent autour de l'astre (l'icône : la sphère qui se fend). Au coup tout est rendu : l'astre éclate,
                                les éclats repartent, éclair cramoisi sur chaque ennemi, onde au sol, la lumière revient.
   charge (ultime en ciné longue) : Nihil boit la lumière (lueurs aspirées vers sa gueule, ombre et runes qui s'étendent sous lui).
   Durées : basic 480 → coup → 420 ; special / ult : 480 → coup → 420 (boss_nihil_effacement) ; charge : 1300 (defCharge). */
(()=>{if(!window.OmbreMoteur)return;
 // (l'aiguillage de Cine.pick pour l'attaque de base est maintenant dans le moteur, cas général : basic / special2)

 const vers=(c,u,t)=>{const J=c.jeu,E=c.ecran().r,A=J.upos(u),B=J.upos(t);return (E[0]*(B.x-A.x)+E[2]*(B.z-A.z))>0?-1:1};
 const taille=t=>Math.max(1,(t&&t.m&&t.m.size)||1);
 // astre du ciel : si une étiquette (nom + vie) passe sous sa place à l'écran (caméra proche), il se cache (posé sous le sol)
 let _lbT=0,_lbC=false;
 const libreCiel=(nx,ny,rp)=>{const now=performance.now();if(now-_lbT<90)return !_lbC;_lbT=now;_lbC=false;
  try{const cv=document.querySelector('canvas#gl')||document.querySelector('canvas'),R0=cv.getBoundingClientRect(),X=R0.left+(nx+1)/2*R0.width,Y=R0.top+(1-ny)/2*R0.height,r=rp*R0.width/1280;
   for(const e of document.querySelectorAll('.lb[data-uid]')){if(!e.offsetParent)continue;const b=e.getBoundingClientRect();
    if(X+r>b.left&&X-r<b.right&&Y+r>b.top&&Y-r<b.bottom){_lbC=true;break}}}catch(e){}
  return !_lbC};
 // ciné longue ou courte : réglage du joueur, lu sur le bouton « Cinématiques : longues / courtes » du combat (SV n'est pas
 // accessible d'ici ; la classe « cine » du corps est posée dans les deux cas). Sans bouton : courte.
 const cineLongue=()=>OmbreMoteur.cineLongue();   // ciné longue ou courte : aide commune du moteur
 // impact bas : fêlures au sol, éclats et cendres lancés à plat depuis les deux flancs (jamais par le centre où naissent les chiffres)
 function impact(c,t,o={}){const S=c.sol(t),f=o.f||1,P0=c.derriere(t,.3);
  if(!o.sansEclair)c.eclair({x:P0.x,y:.25,z:P0.z},(c.petit()?.35:.55)*f,{pal:'nihilSang'});
  c.tache(S,1.6*f,{pal:'nihilVide',fissures:1,vite:200,life:o.vie||1000,gl:.8});
  for(const k of [-1,1]){const L=c.lateral(t,k,.9,.3),Q={x:L.x,y:.22,z:L.z};
   c.etincelles(Q,c.n2(4,9)*f|0,{pal:'nihilSang',sp:5*f,up:.25,grav:9,life:380,taille:1.2,ecran:1,cote:k});
   c.suie(Q,c.n2(3,6)*f|0,{pal:'nihilVide',sp:3*f,up:.2,grav:5,taille:1.2,braise:true,life:600,ecran:1,cote:k})}}

 /* ---------------------------------------------------------------- v252 (audit du 19/12 : « il n'y a pas de vrai coup »)
    L'astre du néant : disque noir cerclé de cramoisi (forme « éclipse »), face caméra, au-dessus du camp adverse. Il naît pendant la
    charge (ciné longue) ou au début de l'ultime (ciné courte), boit les lueurs, puis TOMBE sur le camp : c'est le coup. */
 const ASTRE=new WeakMap(),HA=3.4;
 function naitAstre(c,C,ms){const D=c.versCam(C,-.9),g=c.petit()?.8:1,h=c.petit()?2.9:HA;   // téléphone : plus bas (image moins haute)
  const p=c.lune({x:D.x,y:h,z:D.z},5.4*g,{eclipse:1,pal:'nihilAstre',life:2300,fin:.02,fout:.04,gl:1,croit:ms||300,reel:1});
  if(p){p.sansGarde=1;p._w=p.w;p._x=D.x;p._z=D.z;p._h=h}
  return p}
 // forme tenue en TEMPS RÉEL (le ralenti du coup ne la fige pas) : vit ms millisecondes réelles après un retard ; fn(p,e), e de 0 à 1
 function vrai(c,o,ms,fn,retard){const T=performance.now()+(retard||0),a0=o.a===undefined?1:o.a;
  return c.add(Object.assign({life:9e4,fin:0,fout:0,sansGarde:1},o,{a:retard?0:a0,
   f:(p)=>{const e=(performance.now()-T)/ms;if(e>=1){p.life=Math.min(p.life,p.age+1);return}if(e<0){p.a=0;return}p.a=a0;fn(p,e)}}))}
 // (corr. 1) place de l'astre de l'ultime : cherche, du côté ennemi de l'écran, un disque de rayon rpx (px pour 1280 de large) qui
 // ne touche aucune étiquette ; renvoie le point du monde (un peu derrière le camp ennemi) et le rayon en mètres, ou null
 function placeAstre(c,sg,Z,rpx){
  try{const J=c.jeu,T3=J.T3(),cam=T3.camera;cam.updateMatrixWorld();const cv=T3.renderer.domElement.getBoundingClientRect(),r=rpx*cv.width/1280;
   const labs=[...document.querySelectorAll('.lb[data-uid]')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect()).filter(b=>b.width>2);
   const libre=(nx,ny)=>{const X=cv.left+(nx+1)/2*cv.width,Y=cv.top+(1-ny)/2*cv.height,mg=r*1.15;if(X-mg<cv.left||X+mg>cv.right||Y-mg<cv.top+cv.height*.07||Y+mg>cv.bottom-cv.height*.20)return false;
    for(const b of labs){const m=10;if(X+r>b.left-m&&X-r<b.right+m&&Y+r>b.top-m&&Y-r<b.bottom+m)return false}return true};
   const V=new THREE.Vector3(),Cz=new THREE.Vector3(Z.cx,1,Z.cz),dz=Cz.distanceTo(cam.position)+2.2;
   for(const ny of [.20,.30,.12,.36,.04])for(const nx of [.54,.64,.44,.70,.34]){const X=sg*nx;if(!libre(X,ny))continue;
    V.set(X,ny,.5).unproject(cam).sub(cam.position).normalize();const P={x:cam.position.x+V.x*dz,y:cam.position.y+V.y*dz,z:cam.position.z+V.z*dz};
    const rw=r*.88*(dz*2*Math.tan(cam.fov*Math.PI/360))/cv.height;if(P.y-rw<.15)continue;return{P,r:rw}}
  }catch(e){console.error('OmbreMoteur nihil astre',e)}
  return null}
 OmbreMoteur.dragon('nihil',{
  pal:'nihilVide',
  teintes:{
   nihilVide:['#09090c','#261338','#ff6070','#e01c27'],
   nihilAstre:['#000000','#040208','#ff3848','#e01c27'],  // astre noir : corps presque noir, liseré rouge   // néant : noir, violet sombre, liseré rouge vif, accent cramoisi
   nihilCroc:['#0e080c','#2d262b','#ffc2c8','#e01c27'],   // crocs : corne noire, liseré pâle
   nihilSang:['#2a0306','#991017','#ff9aa0','#ff3b4c'],   // lueur cramoisie
   nihilRune:['#1a0208','#e01c27','#ffd0d4','#ff3b4c'],   // runes, chaînes et fêlures
   nihilMonde:['#120c10','#3a2a30','#ff7a50','#ff3b1c']   // éclats du « monde » dévoré (roche sombre, fêlures de lave)
  },

  /* ------------------------------------------------------------ Morsure du Néant : élan 300 + armé 100 + 80 → coup ; 420 */
  basic:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,crocs=[],ferme=0,rest=null,fin=null;const m=u.m,A0=J.upos(u).clone();
   try{
    fin=c.nuit({force:.22,ms:900,monte:140,retour:260,teinte:'#1a0410',tk:.4});
    const S=c.sol(t),sz=taille(t),k0=vers(c,u,t);
    c.traineeDouce(()=>J.wp(u,.6),300,{pal:'nihilVide',taille:1.1,life:320,up:.25,gl:.5,cad:35});
    // gueule fantôme : crocs du bas (sortent du sol) et du haut (descendent et se referment au coup),
    // en arc derrière la cible et du côté de Nihil (jamais côté caméra)
    // (corr. 1) la gueule est plus grande et se lit : 8 à 10 crocs (6 au téléphone) d'au moins 0,6 m, liseré rouge qui luit,
    // en arc large derrière et sur les côtés de la cible ; ceux du haut descendent et la gueule se referme au coup
    const pts=c.arc(t,c.petit()?4:7,1.2*sz,2.3).concat([c.lateral(t,k0,1.2*sz,-.05)]).concat(c.petit()?[]:[c.lateral(t,k0,1.55*sz,.35)]);
    const hb=Math.min(c.plafond(t)*.75,1.9*sz);
    pts.forEach((P,i)=>{const F=c.hdir(P,S),hh=(.95+.2*(i%3))*sz;
     const g=c.griffe3(P,{vers:S,pal:'nihilCroc',haut:hh,larg:.42*sz,vite:200,life:1000,rimF:2.2,emi:.55,puls:1,penche:.5,age:-170-i*16});if(g)crocs.push(g);
     crocs.push(c.ombreSol(P,.4*sz,{life:900,age:-170}));
     const q=c.axes(c.Q(),{x:F.x*.5,y:-1,z:F.z*.5},F),y0=hb,y1=hh*1.05;
     const o=c.obj('pointe',{x:P.x+F.x*.12,y:y0,z:P.z+F.z*.12},{pal:'nihilCroc',mat:'ombre',q,sx:.42*sz/.42,sy:.95*sz,sz:.42*sz/.42,rimF:2.2,emi:.55,life:1000,pop:160,age:-200-i*16,lie:1,
      f:(p)=>{const k=ferme?Math.min(1,(performance.now()-ferme)/80):0;p.y=y0+(y1-y0)*k*k}});
     if(o)crocs.push(o)});
    crocs.push(c.tache(S,1.5*sz,{pal:'nihilVide',fissures:1,vite:300,life:1000,gl:1,age:-160}));
    crocs.push(c.halo(()=>{const B=c.fond(t,.6);return{x:B.x,y:.7*sz,z:B.z}},2.4*sz,{pal:'nihilSang',life:900,age:-200,a:.45,puls:1}));
    // élan : court vers la cible, gueule ouverte, puis coup de mâchoire
    await J.runTo(u,J.near(u,t,2.9),300);
    await J.pose(u,{b:-.35},100);J.jaw(u,1);
    const a=J.upos(u).clone(),b=J.near(u,t,2.1);
    await J.tw(80,p=>{J.upos(u).lerpVectors(a,b,p);m.body.rotation.x=-.35+.95*p},J.easeIn);
    J.jaw(u,0);fait=true;ferme=performance.now();ap();J.shake(170);
    impact(c,t);
    // (corr. 1) la gueule claque : éclat rouge bref derrière la cible, éclats noirs en volume projetés à plat
    {const P0=c.fond(t,.5);c.halo({x:P0.x,y:.7*sz,z:P0.z},2.6*sz,{pal:'nihilSang',life:220,fin:.02,fout:.7,a:.9})}
    for(const k of [-1,1]){const L=c.lateral(t,k,1,.3);c.eclats3({x:L.x,y:.35,z:L.z},c.n2(4,6),{pal:'nihilCroc',mat:'ombre',sp:4,up:.5,grav:12,taille:.3,life:700,ecran:1,cote:k,rimF:2,emi:.4})}
    c.gouttes(c.versCam(J.wp(t,.45),.4),c.n2(4,8),{pal:'nihilSang',sp:1.6,life:600});
    c.bulles({x:S.x,y:.3,z:S.z},c.n2(3,6),{pal:'nihilSang',sp:.5,life:700});
    c.ranger(crocs,240);
    await J.tw(140,p=>J.upos(u).lerpVectors(b,a,p));
    m.body.rotation.x=0;J.pose(u,{b:0},160);
   }finally{if(!fait)ap();J.jaw(u,0);c.ranger(crocs,160);if(rest)rest();if(fin)fin(200)}
  },

  /* ------------------------------------------------------------ Silence (aiguilles qui convergent 480 → coup → 420) */
  special:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,v=[],aig=[],brume=[],rest=null,fin=null,br=[];
   try{
    const S=c.sol(t),sz=taille(t),k0=vers(c,u,t),E=c.ecran(),el=Math.hypot(E.r[0],E.r[2])||1,ex=E.r[0]/el,ez=E.r[2]/el;
    J.faceTo(u,J.upos(t));J.jaw(u,1);J.pose(u,{b:-.35},240);
    // le Silence : le décor perd sa couleur et sa lumière, un brouillard rouge sombre rampe autour de la cible
    fin=c.nuit({force:.5,ms:1150,monte:200,retour:300,desat:.7,teinte:'#200410',tk:.45,brouillard:.6});
    // (nappes fixes plutôt que c.brouillard : ses bouffées naissent encore après le coup et passeraient sur le chiffre de dégâts)
    {const sz0=taille(t);for(const k of [-1,1]){const L=c.lateral(t,k,1.5*sz0,.5);br.push(...c.nuage({x:L.x,y:.12,z:L.z},c.n2(2,4),{pal:'nihilVide',sp:.35,up:.01,taille:.9,life:560,etale:1,etaleY:.03,grandit:.4,gl:.5,a:.8}))}}
    // sol : flaque de néant, cercle de runes rouges, brume basse qui rampe
    c.tache(S,2,{pal:'nihilVide',fissures:1,vite:420,life:1200,gl:.7});
    c.runes(S,1.6*Math.min(1.2,sz),{pal:'nihilRune',life:1100,vite:360});
    {const F=c.fond(t,.9*sz);brume.push(...c.nuage({x:F.x,y:.2,z:F.z},c.n2(3,6),{pal:'nihilVide',sp:.3,up:.03,taille:.7,life:800,etale:.8,etaleY:.05,grandit:.3,gl:.5}))}
    // l'icône : l'orbe noir scellé par des chaînes et des runes rouges, posé sur le sable libre du côté de Nihil (bien visible,
    // jamais devant les étiquettes) ; il grossit en aspirant puis éclate au coup
    // (corr. 1) l'orbe scellé est DERRIÈRE la cible (côté sans étiquette, décalé vers Nihil), plus jamais devant elle côté caméra
    const OB=c.fond(t,1.45*sz,.7*k0*sz),ob={x:OB.x,y:1*sz,z:OB.z},rO=(c.petit()?.6:.75)*sz;
    const orb=c.obj('orbe',ob,{pal:'nihilVide',mat:'velours',sc:rO,rimF:2,emi:.2,puls:1,life:1100,pop:260,lie:1,wy:1.5});if(orb)v.push(orb);
    v.push(c.halo(ob,2.3*rO,{pal:'nihilSang',life:1000,a:.55,puls:1}));
    v.push(c.halo(ob,1.4*rO,{pal:'nihilRune',etoile:1,life:1000,a:.4}));
    c.runes({x:OB.x,y:0,z:OB.z},1.1*sz,{pal:'nihilRune',life:1100,vite:300,gl:1});c.ombreSol({x:OB.x,y:0,z:OB.z},.7*sz,{life:1100});
    // trois chaînes sortent du sol autour de l'orbe et le ligotent (comme l'icône)
    for(let i=0;i<(c.petit()?2:3);i++){const a=i/3*6.283+.5,Pa={x:OB.x+Math.cos(a)*1.1*sz,y:0,z:OB.z+Math.sin(a)*1.1*sz};
     v.push(...c.chaine3(Pa,()=>({x:ob.x+Math.cos(a+2.4)*rO*.35,y:ob.y+rO*(.45-.3*i),z:ob.z+Math.sin(a+2.4)*rO*.35}),1100,{pal:'nihilRune',sc:.33*sz,vite:320,mou:.3,rimF:1.8,emi:.5}))}
    // ceintures de maillons épais autour de l'orbe (la sphère ligotée de l'icône)
    for(let b=0;b<(c.petit()?1:2);b++){const nm=c.petit()?8:12,inc=b?.5:-.35;for(let i=0;i<nm;i++){const a=i/nm*6.283;
     const m=c.obj('maillon',ob,{pal:'nihilRune',mat:'miroir',sc:.2*sz,rimF:1.8,emi:.5,life:1100,pop:200,age:-120-i*12,lie:1,
      f:(p)=>{const aa=a+p.age*.0015,cx=Math.cos(aa)*rO*1.02,cy=Math.sin(aa)*rO*1.02;p.x=ob.x+cx;p.y=ob.y+cy*Math.sin(inc)*.6+(b?.15:-.15)*rO;p.z=ob.z+cy*Math.cos(inc);p.rx=1.57;p.ry=aa+(i%2)*1.57;p.rz=0}});if(m)v.push(m)}}
    // et deux chaînes partent du sol derrière / à côté de la cible et la ligotent
    const ch=[c.lateral(t,-k0,1.5*sz,.5),c.fond(t,1.5*sz,.6*k0)];
    ch.slice(0,c.petit()?1:2).forEach((P,i)=>{v.push(...c.chaine3({x:P.x,y:0,z:P.z},()=>J.wp(t,.5+.15*i),1100,{pal:'nihilRune',sc:.28*sz,vite:380,mou:.4,rimF:1.4,emi:.3}))});
    // les aiguilles du néant (base d'origine) : pieux noirs à liseré rouge, en éventail derrière et sur les côtés, qui convergent
    const longue=cineLongue();
    const C=J.wp(t,.75),n=c.petit()?6:10;
    for(let i=0;i<n;i++){const a=(i/(n-1)-.5)*(longue?1.9:3.3),P0=c.fond(t,1),R0=(longue?2.2:3.6)*sz;
     const dx=P0.x-S.x,dz=P0.z-S.z,dl=Math.hypot(dx,dz)||1,bx=dx/dl,bz=dz/dl;
     const ox=bx*Math.cos(a)-bz*Math.sin(a),oz=bz*Math.cos(a)+bx*Math.sin(a),st={x:S.x+ox*R0,y:(longue?.4+.4*(i%3)/2:.5+.9*(i%3)/2)*sz,z:S.z+oz*R0};
     const o=c.obj('pointe',st,{pal:'nihilVide',mat:'ombre',lc:0,rim:'#ffd6da',sx:.24*sz/.42,sy:2.1*sz,sz:.24*sz/.42,rimF:2,emi:.35,life:1100,pop:120,age:-i*14,lie:1,
      f:(p)=>{const k=Math.min(1,p.age/466),e=k*k,X=st.x+(C.x-st.x)*e*.82,Y=st.y+(C.y-st.y)*e*.82,Z=st.z+(C.z-st.z)*e*.82;p.x=X;p.y=Y;p.z=Z;p.q=c.axes(p.q||c.Q(),{x:C.x-st.x,y:C.y-st.y,z:C.z-st.z},{x:ez,y:0,z:-ex})}});
     if(o){aig.push(o);aig.push(...[c.traineeDouce(()=>o.age>0&&o.age<380?{x:o.x,y:o.y,z:o.z}:null,400,{pal:'nihilSang',taille:.35,life:150,cad:40,gl:.8})].filter(Boolean))}}
    await J.tw(480,p=>{if(Math.random()<.4)c.etincelles(c.versCam({x:S.x+c.rs()*2,y:.5,z:S.z+c.rs()*2},.2),2,{pal:'nihilSang',sp:1.8,up:.5,life:340,opt:1})},J.easeIn);
    fait=true;ap();J.shake(320);
    c.ranger(aig,90);c.ranger(v,130);c.ranger(brume,80);c.ranger(br,100);
    c.onde(S,.4,2,{pal:'nihilSang',life:420});
    // les maillons sautent : lancés à plat sur les côtés de l'écran
    for(const k of [-1,1]){const L=c.lateral(t,k,.9,.3);for(let i=0;i<c.n2(2,4);i++)c.obj('maillon',{x:L.x,y:.55*sz,z:L.z},{pal:'nihilRune',mat:'miroir',sc:.19*sz,vx:ex*k*c.R(2,4),vy:c.R(1,2.4),vz:ez*k*c.R(2,4),grav:9,sol:1,wx:c.R(-8,8),wz:c.R(-8,8),life:700,fout:200,opt:1})}
    impact(c,t,{f:1.1});
    // l'orbe scellé éclate : fragments noirs à liseré rouge projetés à plat, sol fendu sous lui
    c.tache({x:OB.x,y:0,z:OB.z},1.2*sz,{pal:'nihilVide',fissures:1,vite:160,life:800,gl:1});
    for(const k of [-1,1])c.eclats3({x:OB.x,y:.6*sz,z:OB.z},c.n2(3,6),{pal:'nihilVide',mat:'ombre',rimF:1.5,emi:.3,ecran:1,cote:k,sp:3.5,up:.6,life:600});
    await J.tw(420,p=>{},J.easeOut);
    J.pose(u,{b:0},180);
   }finally{if(!fait)ap();J.jaw(u,0);c.ranger(v,200);c.ranger(aig,150);c.ranger(br,150);if(rest)rest();if(fin)fin(220)}
  },

  /* ------------------------------------------------------------ Fin de toute chose (REFAIT EN ENTIER, corr. 1 ; 480 → coup → 420)
     « Dévoreur du Néant » : le néant AVALE puis REND.
     1) Avaler (480 ms) : le terrain plonge dans le noir et perd sa couleur ; un ASTRE NOIR (sphère de roche brûlée dont la coquille
        se fend : plaques de roche à liseré de lave qui s'écartent, cœur cramoisi qui luit dans les fêlures, comme l'icône) se lève
        sur le sable libre du camp ennemi, à un endroit de l'écran choisi loin des étiquettes ; il aspire la lumière (lueurs et
        cendres tirées des ennemis et du sol), la brume noire rampe vers lui ; de gros tentacules du vide sortent derrière chaque
        ennemi, le sol s'ouvre sous eux, leurs ombres s'étirent vers l'astre.
     2) Rendre (au coup) : la lumière et la couleur reviennent d'un coup, l'astre ÉCLATE : sa coquille et 20 à 30 blocs de roche et de
        lave en volume sont projetés vers l'arrière et les côtés, éclair cramoisi derrière chaque ennemi, tentacules qui frappent
        puis rentrent, onde et sol fendu sous chacun, braises qui retombent.
     Différent de l'Abysse de Nérys (trou d'eau qui tourne) : ici rien ne tourne, une coquille de monde qui se fend puis explose. */
  ult:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,v=[],tent=[],aspi=[],omb=[],fin=null,sol=null,astre=null;
   /* v252 — refait : « on ne voit presque rien, il n'y a pas de vrai coup ».
      1) (0 → 520 ms) le monde s'éteint ; l'astre du néant (disque noir cerclé de rouge) pèse au-dessus du camp adverse et boit les
         lueurs ; sous les ennemis une mare de néant fendue de rouge et un grand sceau ; tentacules derrière chacun.
      2) LE COUP : l'astre tombe et s'effondre au milieu du camp. Sur l'image arrêtée du coup : colonne de vide aux lèvres rouges,
         déchirure derrière chaque ennemi, crocs noirs qui jaillissent autour d'eux, grande onde cramoisie (temps réel).
      3) (≈ 1,7 s) la cendre et les braises du monde retombent, les fêlures s'éteignent, la lumière revient lentement.
      Mêmes durées qu'avant à 0,04 s près : 520 → coup → 380 (avant : 480 → coup → 420). */
   try{
    const fs=J.foes(u).filter(x=>!x.dead&&x.m),cib=(t&&!t.dead)?t:fs[0],pt=c.petit(),sb=!!(c.sombre&&c.sombre());
    if(!cib)return;
    J.faceTo(u,J.upos(cib));J.jaw(u,1);J.pose(u,{b:-.38},260);
    // cadrage v252 : l'ultime frappe tout le camp → tout le camp (et l'astre au-dessus) est dans l'image dès le début
    try{const RC=J.RECUL;if(RC&&Array.isArray(RC.B)&&!RC.hit)fs.forEach(x=>{if(x!==u&&RC.B.indexOf(x)<0)RC.B.push(x)})}catch(e){}
    // 1) le néant avale la lumière et la couleur du terrain (moins fort sur un décor déjà sombre : sinon tout est noir sur noir)
    fin=c.nuit({force:sb?.4:.8,ms:1250,monte:170,retour:120,teinte:'#16000a',tk:.6,desat:sb?.4:.85,brouillard:sb?.2:.8,sil:.7});
    sol=c.nuit({force:.1,ms:1250,monte:200,retour:120,froid:.6,coul:'#ff5466'});
    const Z=c.zone(fs),C={x:Z.cx,y:0,z:Z.cz},Rz=Math.min(4.6,Math.max(Z.rx,Z.rz)+.5);
    astre=ASTRE.get(u)||null;ASTRE.delete(u);
    if(!astre||astre.life-astre.age<700)astre=naitAstre(c,C,260);
    const a0=astre?astre.age:0;
    if(astre)astre.f=(p)=>{const e=p.age-a0,k=Math.max(0,Math.min(1,(e-370)/150)),q=k*k;   // plane, puis tombe sur le camp (370 → 520 ms)
     p.x=p._x+(C.x-p._x)*q;p.z=p._z+(C.z-p._z)*q;p.y=p._h+Math.sin(e*.006)*.06-(p._h-1.3)*q;p.w=p.h=p._w*(1-.5*q)};
    // mare de néant fendue de rouge sous tout le camp + grand sceau rouge (le pentacle de la charge, sous les ennemis cette fois)
    v.push(c.add({k:26,gr:1,pal:'nihilVide',x:C.x,y:.035,z:C.z,w:Rz*2.5,h:Rz*2.5,pousse:400,life:1e6,a:1,gl:1,li:1,lc:.25,dx:.3,dy:0,dz:1}));
    v.push(c.add({k:18,pal:'nihilRune',x:C.x,y:.06,z:C.z,w:Rz*2.1,h:Rz*2.1,pousse:380,life:1e6,a:1,gl:1,li:1,lc:.25,dx:1,dy:0,dz:0}));
    // les lueurs sont bues : étincelles tirées des ennemis vers l'astre
    if(astre)fs.forEach(x=>{aspi.push(c.emettre(470,()=>{if(Math.random()<(pt?.2:.55)&&astre){const F=c.fond(x,c.R(.2,1),c.rs()*1.2),P={x:F.x,y:c.R(.3,1.4),z:F.z};
      aspi.push(...c.etincelles(P,1,{pal:Math.random()<.6?'nihilSang':'nihilRune',sp:0,up:(astre.y-P.y)*2.6,grav:0,life:360,taille:1.4,vx:(astre.x-P.x)*2.6,vz:(astre.z-P.z)*2.6,opt:1}))}}))});
    // sous chaque ennemi : l'ombre s'étire, gros tentacules du vide derrière lui
    const E=c.ecran().r,Ua=J.upos(u),sg=(E[0]*(Z.cx-Ua.x)+E[2]*(Z.cz-Ua.z))>0?1:-1;
    omb=c.ombresLongues(fs,{cote:sg,long:3,vite:380,ms:1100,pal:'nihilVide'});
    fs.forEach((x,j)=>{const S=c.sol(x),sz=taille(x);
     const pts=pt?[c.fond(x,1.15*sz,.5*sz)]:[c.fond(x,1.2*sz,-.75*sz),c.fond(x,1.3*sz,.75*sz)];
     pts.forEach((P,i)=>{tent.push(...c.tentacule3(P,{vers:S,haut:(2.1+.3*(i%2))*sz,epais:.34*sz,pal:'nihilVide',rimF:2.6,emi:.7,vite:300,ondule:.3,courbe:.5,life:1300,age:-30-j*30-i*40,n:pt?6:9}))})});
    await J.tw(520,p=>{},J.easeIn);
    // 2) LE COUP
    fait=true;ap();
    if(fin){fin(60);fin=null}if(sol){sol(60);sol=null}
    // la lumière ne revient que lentement (≈ 1,6 s réelles) : les lueurs du coup se lisent
    c.nuit({force:sb?.28:.55,ms:1150,monte:40,retour:820,teinte:'#16000a',tk:.6,desat:sb?.25:.6,sil:.5});
    J.shake(560);
    c.ranger(aspi,60);c.ranger(omb,70);c.ranger(tent,140);
    if(astre){astre.f=null;astre.life=Math.min(astre.life,astre.age+40);astre=null}
    const Tc=performance.now();
    // éclair cramoisi au cœur du camp (temps réel), colonne de vide qui se dresse à la place de l'astre
    c.eclair({x:C.x,y:1.3,z:C.z},pt?2:3,{pal:'nihilSang'});c.eclair({x:C.x,y:1.3,z:C.z},pt?1.2:1.8,{pal:'nihilRune'});
    {const Dc=c.versCam(C,-.5),f=c.faille({x:Dc.x,y:0,z:Dc.z},{haut:3.6,larg:2.9,pal:'nihilVide',vite:130,reel:1,life:900,gl:1,fout:.45});if(f)f.sansGarde=1}
    // grande onde cramoisie + onde noire, au sol, en temps réel (elles balaient tout le camp pendant l'image arrêtée)
    {const R1=Rz*1.25,R2=Rz*1.7;
     vrai(c,{k:19,gr:0,pal:'nihilRune',x:C.x,y:.075,z:C.z,w:1,h:1,gl:1,dx:1,dy:0,dz:0},780,(p,e)=>{const r=.8+(R1-.8)*(1-Math.pow(1-e,2.4));p.w=p.h=r*2.5;if(e>.55)p.a=(1-e)/.45});
     vrai(c,{k:19,gr:0,pal:'nihilSang',x:C.x,y:.07,z:C.z,w:1,h:1,gl:1,dx:0,dy:0,dz:1},900,(p,e)=>{const r=.6+(R2-.6)*(1-Math.pow(1-e,2.2));p.w=p.h=r*2.5;if(e>.5)p.a=(1-e)/.5},160)}
    // chaque ennemi : déchirure rouge derrière lui, crocs noirs à liseré rouge qui jaillissent (temps réel), fêlures, braises
    fs.forEach((x,j)=>{const S=c.sol(x),sz=taille(x),P0=c.derriere(x,.55);
     {const f=c.faille({x:P0.x,y:0,z:P0.z},{haut:2.5*sz,larg:1.25*sz,pal:'nihilRune',vite:110,reel:1,life:380,gl:1,fout:.5});if(f)f.sansGarde=1}
     c.griffes3(x,pt?2:3,{r:1.25*sz,haut:1.9*sz,pal:'nihilCroc',mat:'ombre',rimF:1.7,emi:.3,vite:120,reel:1,life:900,etal:1,fout:320}).forEach(g=>{if(g)g.sansGarde=1});
     if(c.rang(x)===0)impact(c,x,{f:.8,vie:1150,sansEclair:1});else c.tache(S,1.5,{pal:'nihilVide',fissures:1,vite:200,life:1150,gl:.9})});
    // 3) après l'image arrêtée : la cendre et les braises du monde retombent sur le camp
    v.push(c.emettre(560,()=>{if(performance.now()-Tc<480)return;for(let i=0,n=pt?1:3;i<n;i++){if(Math.random()>.8)continue;
     const P={x:C.x+c.rs()*Rz*.95,y:c.R(2.4,3.6),z:C.z+c.rs()*Rz*.8},br=Math.random()<.6;
     c.suie(P,1,{pal:br?'nihilSang':'nihilVide',sp:.3,up:-.4,grav:br?3.2:2.2,taille:br?2.4:2.6,braise:br,life:c.R(700,900),sway:1,opt:1});
     if(br&&Math.random()<.5)c.etincelles(P,1,{pal:'nihilRune',sp:.4,up:-2.5,grav:5,life:520,taille:1.6,opt:1})}}));
    await J.tw(380,p=>{},J.easeOut);
    J.pose(u,{b:0},200);
    // la mare et le sceau s'éteignent seuls (≈ 0,8 s après le retour de l'ultime)
    v.forEach(q=>{if(q&&q.life>=1e6){q.retire=500;q.fout=.4;q.life=q.age+900}});v=[];
   }finally{if(!fait)ap();J.jaw(u,0);c.ranger(v,150);c.ranger(tent,180);c.ranger(aspi,80);c.ranger(omb,120);
    if(astre){astre.f=null;astre.life=Math.min(astre.life,astre.age+150)}if(fin)fin(150);if(sol)sol(150)}
  },

  /* ------------------------------------------------------------ ciné longue : début (defCharge : attente 1300)
     Nihil boit la lumière : le terrain s'éteint lentement, la lumière et les cendres venues de DERRIÈRE lui (jamais par les
     étiquettes de ses alliés) sont aspirées dans sa gueule, flaque de néant et runes sous lui. */
  charge:async(u,t,col,c)=>{const J=c.jeu;let fin=null;const v=[];
   try{
    const S=c.sol(u),sz=taille(u);
    fin=c.nuit({force:.6,ms:1300,monte:700,retour:200,desat:.5,teinte:'#1a0010',tk:.45});
    c.tache(S,2,{pal:'nihilVide',fissures:1,vite:900,life:1500,gl:.9});
    c.runes(S,1.8,{pal:'nihilRune',life:1400,vite:700});
    v.push(c.halo(()=>J.mouthP(u),1.5,{pal:'nihilSang',life:1300,a:.6,puls:1}));
    c.emettre(1150,()=>{if(Math.random()<(c.petit()?.3:.6)){const pts=c.arc(u,5,c.R(2,2.8)*sz,1.1),P0=pts[Math.random()*pts.length|0],P={x:P0.x,y:c.R(.2,.8)*sz,z:P0.z},M=J.wp(u,.45);
     v.push(...c.etincelles(P,1,{pal:Math.random()<.5?'nihilSang':'nihilRune',sp:0,up:0,grav:0,life:480,taille:.6,vx:(M.x-P.x)*1.9,vz:(M.z-P.z)*1.9,opt:1}))}});
    {const F=c.fond(u,.8*sz);v.push(...c.nuage({x:F.x,y:.25,z:F.z},c.n2(4,8),{pal:'nihilVide',sp:.4,up:.05,taille:1*sz,life:1300,etale:1.2,etaleY:.1,grandit:.4,gl:.6}))}
    await J.wait(820);
    try{const fs=J.foes(u).filter(x=>!x.dead&&x.m);if(fs.length){const Z=c.zone(fs),a=naitAstre(c,{x:Z.cx,y:0,z:Z.cz},460);if(a)ASTRE.set(u,a)}}catch(e){}
    await J.wait(480);
   }finally{c.ranger(v,200);if(fin)fin(200)}
  }
 });
})();

/* ===== ombre_noxar.js ===== */
/* Noxar (« Croc de minuit », assassin d'ombre) : écailles noir mat, ventre violet, cornes et lame de queue cramoisies, yeux rouges.
   N'appelle que OmbreMoteur. On GARDE la mise en scène de chaque attaque d'origine et on l'habille.
   basic  « Entaille »      : origine A.claw (course, armé, coup, entaille rouge) gardée telle quelle ; par-dessus : sillage noir pendant
                              la course, trois griffes-croissants noires à liseré rouge qui fendent la cible au coup (l'icône : patte
                              griffue et trois traînées rouges), sang qui gicle, fêlures rouges au sol.
   special « Gorge ouverte » : origine chaineDeTenebres (quatre lignes d'anneaux qui se resserrent en croix sur la cible, vibrent, puis
                              explosent) : quatre vraies chaînes à maillons noirs liserés de rouge qui se resserrent depuis quatre
                              côtés, vibrent, puis cassent au coup (maillons projetés) ; et l'icône : la terre s'ouvre sous la cible
                              comme une gueule (plaie rouge, crocs noirs qui sortent tout autour).
   ult « Dernière nuit »     : origine jugementDesTitans (Noxar s'élève, sceau au sol, quatre monolithes en orbite, rayon, onde) :
                              la nuit tombe (lumière qui baisse, brume rampante, étoiles sombres), une lune de sang se lève sur le côté,
                              sceau de runes rouges, quatre crocs d'obsidienne géants tournent autour de la cible en montant puis s'y
                              plantent au coup (comme l'icône : le croc qui fend la lune) ; la lune éclate en morceaux, onde au sol.
   Durées et moment des dégâts = ceux d'origine (melee ; chaineDeTenebres : faceTo + 440 + 300 → coup + 320 ;
   jugementDesTitans : faceTo + 540 + 560 (coup à 22 %) + 440). */
(()=>{if(!window.OmbreMoteur)return;
 const vers=(c,u,t)=>{const J=c.jeu,E=c.ecran().r,A=J.upos(u),B=J.upos(t);return (E[0]*(B.x-A.x)+E[2]*(B.z-A.z))>0?-1:1};
 const taille=t=>Math.max(1,(t&&t.m&&t.m.size)||1);
 // astre du ciel : si une étiquette (nom + vie) passe sous sa place à l'écran (caméra proche), il se cache (posé sous le sol)
 let _lbT=0,_lbC=false;
 const libreCiel=(nx,ny,rp)=>{const now=performance.now();if(now-_lbT<90)return !_lbC;_lbT=now;_lbC=false;
  try{const cv=document.querySelector('canvas#gl')||document.querySelector('canvas'),R0=cv.getBoundingClientRect(),X=R0.left+(nx+1)/2*R0.width,Y=R0.top+(1-ny)/2*R0.height,r=rp*R0.width/1280;
   for(const e of document.querySelectorAll('.lb[data-uid]')){if(!e.offsetParent)continue;const b=e.getBoundingClientRect();
    if(X+r>b.left&&X-r<b.right&&Y+r>b.top&&Y-r<b.bottom){_lbC=true;break}}}catch(e){}
  return !_lbC};
 // ciné longue ou courte : réglage du joueur, lu sur le bouton « Cinématiques : longues / courtes » du combat (SV n'est pas
 // accessible d'ici ; la classe « cine » du corps est posée dans les deux cas). Sans bouton : courte.
 const cineLongue=()=>OmbreMoteur.cineLongue();   // ciné longue ou courte : aide commune du moteur
 const ecr=c=>{const E=c.ecran(),l=Math.hypot(E.r[0],E.r[2])||1;return{x:E.r[0]/l,z:E.r[2]/l}};
 function impact(c,t,o={}){const S=c.sol(t),f=o.f||1,P0=c.derriere(t,.3);
  c.eclair({x:P0.x,y:.25,z:P0.z},(c.petit()?.35:.5)*f,{pal:'noxarSang'});
  c.tache(S,1.5*f,{pal:'noxarNuit',fissures:1,vite:200,life:o.vie||950,gl:.8});
  for(const k of [-1,1]){const L=c.lateral(t,k,.9,.3),Q={x:L.x,y:.22,z:L.z};
   c.etincelles(Q,c.n2(4,9)*f|0,{pal:'noxarSang',sp:5*f,up:.25,grav:9,life:380,taille:1.2,ecran:1,cote:k});
   c.gouttes(Q,c.n2(2,4)*f|0,{pal:'noxarSang',sp:2.8*f,up:.5,life:520,ecran:1,cote:k})}}
 // patte d'ombre en volume : paume, quatre griffes courbes en éventail ; fauche en diagonale le flanc de la cible tourné vers Noxar
 function patte(c,t,k0,sz,e){const J=c.jeu,L=c.lateral(t,k0,.55*sz,-.5),A={x:L.x-e.x*k0*.2*sz,y:1.7*sz,z:L.z-e.z*k0*.2*sz},B={x:L.x+e.x*k0*.45*sz,y:.35*sz,z:L.z+e.z*k0*.45*sz};
  const d=[['orbe',[0,0,0],[.32,.24,.28],null,{}],['seg',[0,-.15,0],[.15,.42,.15],c.qz(Math.PI),{}]];
  for(let i=0;i<4;i++){const a=-.55+i*.37,x=Math.sin(a)*.28,y=Math.cos(a)*.22;d.push(['seg',[x,y,0],[.07,.22,.07],c.qz(-a),{}]);
   d.push(['pointe',[x+Math.sin(a)*.22,y+Math.cos(a)*.22,0],[.11,.5,.11],c.qz(-a-.35),{emi:.6}])}
  const dy=c.VV(),xw=c.VV();
  return c.assemblage(d,{pal:'noxarLame',mat:'ombre',rimF:2,emi:.25,sc:1.25*sz,life:300,reel:1,pop:40,fout:110},(r,ph,tt)=>{const k=Math.min(1,tt/150),q=k*(2-k);
   r.p.set(A.x+(B.x-A.x)*q,A.y+(B.y-A.y)*q,A.z+(B.z-A.z)*q);dy.set(B.x-A.x,B.y-A.y,B.z-A.z);xw.set(e.x*k0,0,e.z*k0);c.axes(r.q,dy,xw)})}
 OmbreMoteur.dragon('noxar',{
  pal:'noxarNuit',
  teintes:{
   noxarNuit:  ['#0c0a14','#221d28','#ff6a7a','#c8152b'],  // écaille noir mat, liseré rouge
   noxarLame:  ['#0a080e','#1c1226','#ff5264','#ff3b5c'],  // griffes et crocs : obsidienne violette, liseré rose-rouge
   noxarSang:  ['#2a0306','#a80e24','#ff9aa0','#ff3b5c'],  // sang et lueurs cramoisies
   noxarLune:  ['#3a0a0e','#c8302b','#ffd2c2','#ff5a3a'],  // lune de sang
   noxarRune:  ['#1a0208','#c8152b','#ffd0d4','#ff3b5c']   // runes, chaînes
  },

  /* ------------------------------------------------------------ Entaille (A.claw d'origine : melee puis entaille) */
  basic:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,v=[],fin=null;
   try{
    fin=c.nuit({force:.2,ms:1000,monte:160,retour:260,teinte:'#200410',tk:.4});   // frémissement : la lumière baisse un peu
    const S=c.sol(t),sz=taille(t),k0=vers(c,u,t),e=ecr(c);
    v.push(c.traineeDouce(()=>J.wp(u,.45),380,{pal:'noxarSang',taille:.6,life:220,up:.1,gl:.9,cad:40}));
    // (corr. 1) sillage de nuit pendant la course (fumée noire à liseré rouge)
    v.push(c.traineeDouce(()=>J.wp(u,.35),380,{pal:'noxarNuit',taille:1.1,life:360,up:.2,gl:.7,cad:28}));
    v.push(c.halo(()=>J.mouthP(u),.9,{pal:'noxarSang',life:700,a:.7,puls:1}));
    const ap2=()=>{if(fait)return;fait=true;ap();
     // trois griffes-croissants qui fendent la cible en diagonale, côté Noxar, de haut en bas (temps réel : pas étirées par le ralenti)
     for(let i=0;i<3;i++){const L=c.lateral(t,k0,(.25+.22*i)*sz,-.35),y0=1.55*sz,y1=.35*sz;
      const o=c.obj('lame',{x:L.x,y:y0,z:L.z},{pal:'noxarLame',mat:'ombre',sc:1.3*sz,rimF:1.3,emi:.45,life:300,pop:40,lie:1,reel:1,fout:120,ry:Math.atan2(e.x,e.z)+1.57,rz:-.9,
       f:(p)=>{const k=Math.min(1,(performance.now()-p.t0)/150),q=k*(2-k);p.y=y0+(y1-y0)*q;p.x=L.x-e.x*k0*.5*sz*q;p.z=L.z-e.z*k0*.5*sz*q;p.rz=-.9-q*.5}});
      if(o)v.push(o)}
     c.griffure(c.versCam(J.wp(t,.75),.6),1.1*sz,{pal:'noxarSang',life:380});
     // (corr. 1) la PATTE D'OMBRE de l'icône : paume et quatre griffes courbes en volume (liseré rouge) qui fauchent le flanc de la
     // cible côté Noxar en 150 ms (temps réel), puis trois entailles rouges qui restent 300 ms, gouttes, éclats, fumée basse
     patte(c,t,k0,sz,e);
     for(let i=0;i<1;i++){const P=c.versCam(J.wp(t,(.45+.18*i)),.7);c.griffure({x:P.x+e.x*k0*.15*i,y:P.y,z:P.z+e.z*k0*.15*i},(.75-.1*i)*sz,{pal:'noxarSang',life:300,an:-.6+.1*i,gl:1})}
     c.gouttes(c.versCam(J.wp(t,.5),.4),c.n2(10,16),{pal:'noxarSang',sp:2.2,up:.6,life:600});
     c.etincelles(c.versCam(J.wp(t,.55),.5),c.n2(14,24),{pal:'noxarSang',sp:3.2,up:.4,grav:5,life:420,taille:1.1});
     c.suie(c.versCam(J.wp(t,.4),.3),c.n2(5,9),{pal:'noxarNuit',sp:2,up:.3,grav:4,taille:1,life:480,opt:1});
     for(const k of [-1,1]){const L=c.lateral(t,k,.95,.3);c.eclats3({x:L.x,y:.35,z:L.z},c.n2(3,5),{pal:'noxarLame',mat:'ombre',sp:3.6,up:.6,grav:12,taille:.26,life:650,ecran:1,cote:k,rimF:1.8,emi:.3});
      c.nuage({x:L.x,y:.25,z:L.z},c.n2(2,3),{pal:'noxarNuit',sp:1.2,up:.1,taille:.8,life:520,gl:.6,ecran:1,cote:k})}
     impact(c,t)};
    await J.A.claw(u,t,ap2,{c:['#ff3b5c']});
   }finally{if(!fait)ap();c.ranger(v,150);if(fin)fin(200)}
  },

  /* ------------------------------------------------------------ Gorge ouverte (chaineDeTenebres : faceTo, 440, 300 → coup, 320) */
  special:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,v=[],ch=[],crocs=[],rest=null,fin=null,yx=[];
   try{
    const tg=J.wp(t,1.1);
    await J.faceTo(u,tg);J.jaw(u,1);J.pose(u,{b:-.35},240);
    const S=c.sol(t),sz=taille(t),k0=vers(c,u,t),e=ecr(c),C=J.wp(t,.6);
    // ambiance : le terrain s'éteint, la couleur se retire, des yeux rouges s'ouvrent dans le noir derrière la proie
    fin=c.nuit({force:.48,ms:1250,monte:220,retour:320,desat:.35,teinte:'#1c0618',tk:.5});
    yx=c.yeux([t],2,{pal:'noxarSang',ms:900,sc:.36,r:2.3});
    // quatre chaînes qui se resserrent en croix (deux derrière, deux sur les côtés ; jamais côté caméra)
    const dirs=[c.lateral(t,k0,1,.1),c.lateral(t,-k0,1,.4),c.fond(t,1,.8),c.fond(t,1,-.8)].slice(0,c.petit()?3:4).map(P=>{const dx=P.x-S.x,dz=P.z-S.z,l=Math.hypot(dx,dz)||1;return{x:dx/l,z:dz/l}});
    let r=4.6*sz,vib=0;
    dirs.forEach((d,i)=>{const A=()=>({x:S.x+d.x*r,y:.35+.25*(i%2)+Math.sin(vib*42+i)*.06,z:S.z+d.z*r});
     ch.push(...c.chaine3(A,()=>({x:C.x+d.x*.35*sz,y:C.y+Math.sin(vib*50+i)*.05,z:C.z+d.z*.35*sz}),1400,{pal:'noxarRune',sc:.3*sz,vite:380,mou:.35,rimF:1.3,emi:.25}));
     c.ombreSol({x:S.x+d.x*3.4*sz,y:0,z:S.z+d.z*3.4*sz},.5,{life:900})});
    c.tache(S,1.3,{pal:'noxarNuit',vite:440,life:1300,gl:.5});
    await J.tw(440,p=>{r=(4.6-1.9*p)*sz},J.easeOut);
    // la gorge s'ouvre : plaie rouge au sol, crocs noirs qui sortent tout autour, gouttes de sang
    c.tache(S,1.8*Math.min(1.2,sz),{pal:'noxarSang',fissures:1,vite:260,life:1100,gl:1});
    crocs=c.pics3(S,c.petit()?5:8,{r:1.15*sz,haut:.75*sz,pal:'noxarLame',mat:'ombre',rimF:1.4,vite:220,life:1200,etal:120,penche:-.15});
    v.push(c.halo({x:S.x,y:.15,z:S.z},2.4*sz,{pal:'noxarSang',life:600,a:.45,puls:1}));
    await J.tw(300,p=>{vib=p;if(Math.random()<.5)c.etincelles(c.versCam({x:S.x+c.rs()*1.4,y:.3,z:S.z+c.rs()*1.4},.2),2,{pal:'noxarSang',sp:1.6,up:.8,life:320,opt:1})});
    fait=true;ap();J.shake(340);c.ranger(yx,90);
    c.ranger(ch,80);c.ranger(v,120);c.ranger(crocs,260);
    // les chaînes cassent : maillons projetés vers l'extérieur
    for(const d of dirs){const P={x:S.x+d.x*1.1*sz,y:.55*sz,z:S.z+d.z*1.1*sz};for(let i=0;i<c.n2(2,3);i++)c.obj('maillon',P,{pal:'noxarRune',mat:'miroir',sc:.2*sz,vx:d.x*c.R(3,5),vy:c.R(1,2.4),vz:d.z*c.R(3,5),grav:9,sol:1,wx:c.R(-9,9),wz:c.R(-9,9),life:650,fout:200,opt:1})}
    c.onde(S,.3,1.9,{pal:'noxarSang',life:420});
    impact(c,t,{f:1.1});
    await J.tw(320,p=>{},J.easeOut);
    J.pose(u,{b:0},200);
   }finally{if(!fait)ap();J.jaw(u,0);c.ranger(ch,150);c.ranger(v,150);c.ranger(crocs,200);c.ranger(yx,120);if(rest)rest();if(fin)fin(220)}
  },

  /* ------------------------------------------------------------ Dernière nuit (corr. 1) : l'ANIMATION D'ORIGINE (jugementDesTitans :
     Noxar s'élève, sceau, quatre monolithes, grande colonne blanche qui tombe sur la cible, anneaux qui montent, décor rouge sang)
     JOUE TELLE QUELLE ; par-dessus : la nuit tombe (décor noir et rouge, couleur qui se retire), une GRANDE LUNE DE SANG se lève sur
     le côté ennemi de l'écran, là où aucune étiquette ne passe (plus de petite lune ni de boule devant la cible), brume qui rampe,
     sceau de runes rouges, trois crocs d'obsidienne en volume tournent autour de la cible en montant ; au coup un RAYON ROUGE tombe
     de la lune sur la cible, les crocs s'y plantent, la lune éclate en morceaux de roche rouge en volume, onde de sang au sol. */
  ult:async(u,t,ap,c)=>{const J=c.jeu,etat={fini:false};let coup=false,v=[],crocs=[],lune=[],fin=null,omb=[],tir=0;
   const cib=(t&&!t.dead&&t.m)?t:J.foes(u).filter(x=>!x.dead&&x.m)[0],fs=J.foes(u).filter(x=>!x.dead&&x.m),pt=c.petit(),longue=cineLongue();
   const S=cib?c.sol(cib):c.sol(u),sz=cib?taille(cib):1,k0=cib?vers(c,u,cib):1;
   let LP=null,LR=0;
   const ap2=()=>{if(coup)return;coup=true;ap();
    try{c.ranger(v,90);c.ranger(omb,90);if(fin){fin(60);fin=null}
     if(cib&&!cib.dead){J.shake(200);
      // le rayon de la lune tombe sur la cible (lueurs en chapelet, bref), sol en sang, onde
      if(LP){const C=J.wp(cib,.6);for(let i=0;i<(pt?5:10);i++){const s=i/((pt?5:10)-1);c.halo({x:LP.x+(C.x-LP.x)*s,y:LP.y+(C.y-LP.y)*s,z:LP.z+(C.z-LP.z)*s},(1.1-.4*s)*LR,{pal:'noxarSang',life:220,fin:.02,fout:.6,a:.85,reel:1})}}
      c.tache(S,1.9,{pal:'noxarSang',fissures:1,vite:180,life:1200,gl:1});c.onde(S,.4,2.2,{pal:'noxarSang',life:520});
      impact(c,cib,{f:(pt||longue)?.55:.85,vie:1200});
      const Fb=c.fond(cib,.8);c.eclats3({x:Fb.x,y:.4,z:Fb.z},c.n2(5,9),{pal:'noxarLame',mat:'ombre',sp:3.5,up:1,grav:12,taille:.32,life:750,rimF:1.6,emi:.3})}
     // la lune éclate : morceaux de roche rouge en volume qui tombent
     if(LP){c.ranger(lune,80);c.eclair(LP,LR*1.2,{pal:'noxarSang'});
      for(let i=0;i<c.n2(8,16);i++)c.obj('eclat',{x:LP.x+c.rs()*LR,y:LP.y+c.rs()*LR,z:LP.z},{pal:'noxarLune',mat:'ombre',sc:c.R(.18,.4)*LR,rimF:1.4,emi:.6,vx:c.rs()*5,vy:c.R(-1,1.5),vz:c.rs()*5,grav:9,sol:1,wx:c.R(-8,8),wy:c.R(-8,8),life:c.R(600,900),pop:0,fout:220,opt:i>6?1:0});
      c.etincelles(LP,c.n2(10,18),{pal:'noxarSang',sp:4,up:.5,grav:6,life:500,braise:true})}
    }catch(e){console.error('OmbreMoteur noxar',e)}};
   try{
    fin=c.nuit({force:c.sombre()?.55:.75,ms:1650,monte:420,retour:300,teinte:'#2a0008',tk:.55,desat:.45,froid:.5,coul:'#ff6a5a',brouillard:.6});
    omb=c.ombresLongues(fs,{cote:-k0,long:2.8,vite:520,ms:1300,pal:'noxarNuit'});
    v.push(c.tache(S,2.3,{pal:'noxarNuit',vite:500,life:1800,gl:.6}));
    v.push(c.runes(S,2.1,{pal:'noxarRune',vite:480,life:1700,gl:.9}));
    if(cib)for(const k of [-1,1]){const P=c.lateral(cib,k,1.6*sz,.6);v.push(...c.nuage({x:P.x,y:.2,z:P.z},c.n2(3,5),{pal:'noxarNuit',sp:.4,up:.02,taille:.9,life:1500,etale:1,etaleY:.05,grandit:.4,gl:.5,vx:-k*.3}))}
    // la grande lune de sang : côté ennemi de l'écran, à une place libre de toute étiquette
    if(cib){const E=c.ecran().r,Ua=J.upos(u),Ub=J.upos(cib),sg=(E[0]*(Ub.x-Ua.x)+E[2]*(Ub.z-Ua.z))>0?1:-1,Z=c.zone(fs.length?fs:[cib]);
     const pl=placeLibre(c,sg,Z,pt?70:(longue?75:110));
     if(pl){LP=pl.P;LR=pl.r;
      lune.push(c.halo(LP,LR*5,{pal:'noxarSang',life:1500,a:.5,puls:1}));
      lune.push(c.lune({x:LP.x,y:LP.y,z:LP.z},LR*3.4,{pal:'noxarLune',life:1500,vite:500,gl:1,phase:1}));
      lune.push(...c.etoiles({x:LP.x,y:LP.y,z:LP.z},c.n2(4,8),{pal:'noxarLune',sp:.4,etale:LR*1.4,life:1300}));
      // brume rouge qui passe devant la lune
      lune.push(...c.nuage({x:LP.x,y:LP.y-LR*.3,z:LP.z},c.n2(2,4),{pal:'noxarNuit',sp:.3,up:.02,taille:LR*1.1,life:1300,etale:LR*1.2,etaleY:.1,grandit:.3,gl:.6,a:.6,etal:300}))}}
    const g0=J.G();(async()=>{try{await J.wait(140);if(coup||etat.fini||J.G()!==g0||!cib)return;
     // trois (quatre) crocs d'obsidienne en volume qui tournent autour de la cible en montant, puis s'y plantent
     const nC=pt?3:4,Fb=c.fond(cib,1),aB=Math.atan2(Fb.z-S.z,Fb.x-S.x);
     for(let i=0;i<nC;i++){const a0=aB+(i/(nC-1)-.5)*2.7-1.0;
      const o=c.obj('pointe',S,{pal:'noxarLame',mat:'ombre',sx:.6*sz/.42,sy:2.2*sz,sz:.6*sz/.42,rimF:1.8,emi:.3,life:2200,pop:200,lie:1,
       f:(p)=>{const q=Math.min(1,p.age/540);let a,rr,y;
        if(!tir){a=a0+q*1.0;rr=(3.4-.8*q)*sz;y=(.6+.5*q)*sz}else{const k=Math.min(1,(performance.now()-tir)/110);a=a0+1.0;rr=(2.6-1.0*k*k)*sz;y=1.1*sz-.25*sz*k}
        p.x=S.x+Math.cos(a)*rr;p.z=S.z+Math.sin(a)*rr;p.y=y+.25;
        const C=cib.m&&!cib.dead?J.wp(cib,1):{x:S.x,y:1,z:S.z};p.q=c.axes(p.q||c.Q(),tir?{x:C.x-p.x,y:C.y-p.y,z:C.z-p.z}:{x:(C.x-p.x)*.25,y:1,z:(C.z-p.z)*.25},{x:0,y:1,z:0})}});
      if(o)crocs.push(o)}
     await J.wait(540);if(etat.fini||J.G()!==g0)return;tir=performance.now();
     await J.wait(160);c.ranger(crocs,60);
     if(!etat.fini)crocs.forEach(o=>{if(o)c.griffe3({x:S.x+(o.x-S.x)*1.3,y:0,z:S.z+(o.z-S.z)*1.3},{vers:S,pal:'noxarLame',haut:.45*sz,larg:.26*sz,vite:90,life:420,rimF:1.6,emi:.3})})}catch(e){console.error('OmbreMoteur noxar',e)}})();
    await c.origine(u,t,ap2);
   }finally{etat.fini=true;if(!coup){coup=true;ap()}c.ranger(v,180);c.ranger(crocs,150);c.ranger(lune,120);c.ranger(omb,120);if(fin)fin(220)}
  }
 });
 // place libre de toute étiquette, du côté ennemi de l'écran (disque de rpx px pour 1280 de large), un peu derrière le camp ennemi
 function placeLibre(c,sg,Z,rpx){
  try{const J=c.jeu,T3=J.T3(),cam=T3.camera;cam.updateMatrixWorld();const cv=T3.renderer.domElement.getBoundingClientRect(),r=rpx*cv.width/1280;
   const labs=[...document.querySelectorAll('.lb[data-uid]')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect()).filter(b=>b.width>2);
   const libre=(nx,ny)=>{const X=cv.left+(nx+1)/2*cv.width,Y=cv.top+(1-ny)/2*cv.height,mg=r*1.15;if(X-mg<cv.left||X+mg>cv.right||Y-mg<cv.top+cv.height*.07||Y+mg>cv.bottom-cv.height*.20)return false;
    for(const b of labs){const m=10;if(X+r>b.left-m&&X-r<b.right+m&&Y+r>b.top-m&&Y-r<b.bottom+m)return false}return true};
   const V=new THREE.Vector3(),Cz=new THREE.Vector3(Z.cx,1,Z.cz),dz=Cz.distanceTo(cam.position)+2.5;
   for(const ny of [.34,.24,.16,.40,.08])for(const nx of [.60,.52,.68,.44,.36]){const X=sg*nx;if(!libre(X,ny))continue;
    V.set(X,ny,.5).unproject(cam).sub(cam.position).normalize();const P={x:cam.position.x+V.x*dz,y:cam.position.y+V.y*dz,z:cam.position.z+V.z*dz};
    const rw=r*.88*(dz*2*Math.tan(cam.fov*Math.PI/360))/cv.height;if(P.y-rw<.15)continue;return{P,r:rw}}
  }catch(e){console.error('OmbreMoteur noxar lune',e)}
  return null}
})();

/* ===== ombre_umbrielle.js ===== */
/* Umbrielle (« Tisseuse d'âmes », soigneuse d'ombre) : écailles prune, ventre violet, plumes de corbeau, runes et yeux vert menthe,
   fils d'âme violets. N'appelle que OmbreMoteur. On GARDE la mise en scène de chaque attaque d'origine et on l'habille ;
   les soins restent doux (teintes claires, montée lente, rien qui vole vers les alliés comme une attaque).
   basic  « Drain vital »    : origine A.proj (boule violet-vert tirée tout droit) : orbe d'âme en volume (cœur menthe, liseré violet)
                              entourée d'une étoile de runes (l'icône), sillage de fumée violette et de lueurs ; au coup rune violette
                              au sol de la cible ; puis un fil d'âme menthe repart doucement vers l'allié le plus blessé (le soin).
   special « Voile réparateur » : origine sanctuaireDeSoin (anneaux qui montent autour de chaque allié, gouttes qui tombent, colonnes
                              au soin) : sous chaque allié un cercle de runes menthe, deux fils d'âme violet et menthe qui s'enroulent
                              en spirale autour de lui en montant (le nœud de fils de l'icône), gouttes de lumière qui tombent, voile
                              clair et lueurs qui montent au soin.
   ult « Pacte des ombres »  : origine rempartDeCristal (bouclier en anneaux sur chaque allié) : une toile d'araignée d'âme se tisse
                              derrière chaque allié (rayons et cercles de fils violets, perles de rosée menthe), runes au sol ; au
                              soin la toile s'illumine ; côté ennemi (ATQ−) un fil violet sombre et une brume malade au pied de chacun.
   special2 « Siphon d'Âme » : origine A.bolt (éclair instantané) : un fil d'âme violet claque de la gueule à la cible, une toile
                              violette s'ouvre derrière elle (l'icône), bulles de venin vert (POISON) ; lueurs menthe sur les alliés.
                              Pas d'ambiance de nuit ni de grand dôme : ne ressemble pas à l'ultime.
   Durées et moment des dégâts = ceux d'origine (proj : faceTo + 150 + 340 ; sanctuaireDeSoin : 220 + 560 (soin à 45 %) ;
   rempartDeCristal : 180 + 580 easeOut (soin à 42 %) ; bolt : faceTo + 110 + 70 → coup + 170). */
(()=>{if(!window.OmbreMoteur)return;
 const taille=t=>Math.max(1,(t&&t.m&&t.m.size)||1);
 const vivants=l=>(l||[]).filter(x=>x&&!x.dead&&x.m);
 // fil d'âme en volume le long d'une courbe (segments fins éclairés + perles)
 const fil=(c,courbe,n,o)=>c.tige(courbe,n,Object.assign({pal:'umbFil',mat:'velours',rimF:1.3,emi:.6,r:()=>.075},o));
 // toile d'araignée d'âme centrée en C (point au sol), plan vertical tourné vers la caméra, rayon R, hauteur du centre h
 function toile(c,C,R,h,o={}){const res=[],E=c.ecran(),l=Math.hypot(E.r[0],E.r[2])||1,ex=E.r[0]/l,ez=E.r[2]/l,nR=o.nR||(c.petit()?6:8),nC=o.nC||(c.petit()?2:3),sR=o.sR||(c.petit()?3:4),sC=o.sC||(c.petit()?8:nR*2);
  const P=(a,r)=>({x:C.x+ex*Math.cos(a)*r,y:h+Math.sin(a)*r*.8,z:C.z+ez*Math.cos(a)*r});
  for(let i=0;i<nR;i++){const a=i/nR*6.283+.2;res.push(...fil(c,(t)=>P(a,R*t),sR,Object.assign({vite:o.vite||300,age:(o.age||0)-i*25,life:o.life||1200},o.fo||{})))}
  for(let j=1;j<=nC;j++){const rr=R*j/(nC+.3);res.push(...fil(c,(t)=>{const a=t*6.283+.2;return P(a,rr*(1-.08*Math.sin(t*nR*6.283)))},sC,Object.assign({vite:(o.vite||300)*1.4,age:(o.age||0)-120-j*60,life:o.life||1200},o.fo||{})))}
  const nP=o.perles===undefined?(c.petit()?0:nR):o.perles,sP=o.sP||.12;
  for(let i=0;i<nP;i+=2){const p=P(i/nR*6.283+.2,R*.55);const d=c.obj('orbe',p,{pal:'umbMenthe',mat:'miroir',sc:sP,emi:1.1,rimF:1.2,life:o.life||1200,pop:200,age:(o.age||0)-260,lie:1,opt:1,puls:1});if(d)res.push(d)}
  return res}
 OmbreMoteur.dragon('umbrielle',{
  pal:'umbFil',
  teintes:{
   umbAme:   ['#20142b','#6b238e','#e2c4ff','#48f5b2'],  // fumée d'âme prune / violet, liseré lilas, accent menthe
   umbFil:   ['#2d1438','#8c4be6','#f0dcff','#48f5b2'],  // fils d'âme violets
   umbMenthe:['#0c3a2a','#48f5b2','#e6fff4','#8cffd0'],  // menthe (soin, runes, rosée)
   umbVenin: ['#0a2a14','#3adf7a','#d0ffe0','#7dffb0'],  // venin vert
   umbMalade:['#140a1c','#3a2452','#b48ad8','#7a4ab0']   // malédiction (ATQ−) : violet sourd
  },

  /* ------------------------------------------------------------ Drain vital (proj : faceTo, pose 150, vol 340 → coup) */
  basic:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,v=[],fin=null;
   try{
    fin=c.nuit({force:.14,ms:420,monte:110,retour:180,teinte:'#2a1440',tk:.2});   // frémissement prune (corr. 1 : bref, ≤ 0,45 s, teinte légère)
    await J.faceTo(u,J.upos(t));await J.pose(u,{b:-.3},150);J.jaw(u,1);J.pose(u,{b:.25},90);
    const A=J.mouthP(u).clone?J.mouthP(u).clone():J.mouthP(u),B=J.wp(t,1.1),S=c.sol(t);
    // orbe d'âme : cœur menthe en volume, liseré violet, étoile de runes autour ; fumée violette et lueurs derrière
    const orb=c.obj('orbe',A,{pal:'umbMenthe',mat:'miroir',sc:.68,emi:1,rimF:1.6,life:400,pop:60,lie:1,
     f:(p)=>{const k=Math.min(1,p.age/340);p.x=A.x+(B.x-A.x)*k;p.y=A.y+(B.y-A.y)*k;p.z=A.z+(B.z-A.z)*k}});
    if(orb){v.push(orb);
     v.push(c.halo(()=>({x:orb.x,y:orb.y,z:orb.z}),2.7,{pal:'umbFil',etoile:1,life:380,a:.9,puls:1}));
     v.push(c.halo(()=>({x:orb.x,y:orb.y,z:orb.z}),1,{pal:'umbMenthe',life:380,a:.8}));
     v.push(c.traineeDouce(()=>orb.age<345?{x:orb.x,y:orb.y,z:orb.z}:null,345,{pal:'umbAme',taille:1.1,life:380,cad:16,gl:.9}));
     // étoile de runes en volume qui tourne autour de l'orbe (l'icône) : six petits éclats lilas
     for(let i=0;i<(c.petit()?3:6);i++){const a0=i/6*6.283;const e=c.obj('eclat',A,{pal:'umbFil',mat:'miroir',sc:.13,emi:.8,rimF:1.4,life:400,pop:80,lie:1,
      f:(p)=>{const a=a0+p.age*.02;p.x=orb.x+Math.cos(a)*.5;p.y=orb.y+Math.sin(a)*.5;p.z=orb.z;p.rz=a}});if(e)v.push(e)}
     c.emettre(340,()=>{if(Math.random()<.5)c.lueurs({x:orb.x,y:orb.y-.1,z:orb.z},1,{pal:'umbMenthe',etale:.1,vie:.4,opt:1})})}
    await J.tw(340,p=>{},J.lin);
    J.jaw(u,0);J.shake(180);fait=true;ap();c.ranger(v,60);
    c.runes(S,1.1,{pal:'umbFil',life:700,vite:160});
    c.tache(S,1.1,{pal:'umbAme',vite:160,life:700,gl:.6});
    for(const k of [-1,1]){const L=c.lateral(t,k,.9,.3);c.etincelles({x:L.x,y:.25,z:L.z},c.n2(3,7),{pal:'umbFil',sp:4,up:.3,grav:7,life:360,ecran:1,cote:k})}
    // l'âme volée repart doucement vers l'allié le plus blessé (soin), petite lueur menthe à son pied
    const al=vivants(J.allies(u)).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
    if(al&&al!==u){const P=J.wp(t,.7),Q=J.wp(al,.6);
     c.tir(P,Q,420,{forme:'follet',pal:'umbMenthe',sc:.8,arc:1.2,trainee:'lueur'});
     const Sa=c.sol(al);c.halo({x:Sa.x,y:.3,z:Sa.z},1.4,{pal:'umbMenthe',life:700,age:-380,a:.5});
     c.lueurs(Sa,c.n2(2,4),{pal:'umbMenthe',etal:400,vie:.7})}
   }finally{if(!fait)ap();J.jaw(u,0);c.ranger(v,100);if(fin)fin(200)}
  },

  /* ------------------------------------------------------------ Voile réparateur (sanctuaireDeSoin : pose 220, 560 soin à 45 %) */
  special:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,v=[],rest=null,fin=null;
   try{
    await J.pose(u,{r:-.45,l:-.45,b:-.22},220);
    // ambiance douce : crépuscule prune (le décor baisse un peu et tire sur le violet, lentement)
    fin=c.nuit({force:.3,ms:1000,monte:300,retour:420,teinte:'#2a1440',tk:.6});
    const al=vivants(J.allies(u));
    al.forEach((x,j)=>{const S=c.sol(x),sz=taille(x),R=.62*sz,H=1.1*sz;
     c.runes(S,1.3*Math.min(1.3,sz),{pal:'umbMenthe',life:1000,vite:420,gl:.8,age:-j*30});
     c.tache(S,1,{pal:'umbAme',life:900,vite:400,gl:.5,age:-j*30});
     // deux fils d'âme qui montent en spirale autour de l'allié (le nœud de l'icône), l'un violet, l'autre menthe
     for(let f=0;f<(c.petit()?1:2);f++){const ph=f*3.14+j;
      v.push(...fil(c,(tt)=>{const a=ph+tt*9.5,r=R*(1.05-.35*tt);return{x:S.x+Math.cos(a)*r,y:.1+H*tt,z:S.z+Math.sin(a)*r*.85}},c.petit()?7:12,
       {pal:f?'umbMenthe':'umbFil',vite:520,life:1050,age:-j*40-f*60,r:(q)=>.1*(1-.4*q)}))}
     // gouttes de lumière qui tombent sur l'allié (l'idée d'origine), lentes
     c.emettre(230,()=>{if(Math.random()<(c.petit()?.1:.22))c.lueurs({x:S.x+c.rs()*1.2,y:1.3*sz,z:S.z+c.rs()*1.2},1,{pal:'umbMenthe',vy:-1.4,etale:.1,vie:.5,opt:1})})});
    await J.tw(560,p=>{
     if(p>.45&&!fait){fait=true;ap();
      // le soin : les fils se dénouent (éteints net), le sol s'éclaire de menthe, de petites lueurs montent sur les flancs
      c.ranger(v,90);
      al.forEach(x=>{const S=c.sol(x),sz=taille(x);
       c.tache(S,1.1*sz,{pal:'umbMenthe',vite:200,life:650,gl:1,a:.7});
       c.onde(S,.3,1.2*Math.min(1.4,sz),{pal:'umbMenthe',life:520});
       for(const k of [-1,1]){const L=c.lateral(x,k,.75*sz,.25);c.etincelles({x:L.x,y:.03,z:L.z},c.n2(1,2),{pal:'umbMenthe',sp:.2,up:.22,grav:0,life:380,opt:1})}})}
    },J.lin);
    J.pose(u,{r:0,l:0,b:0},180);
   }finally{if(!fait)ap();J.pose(u,{r:0,l:0,b:0},100);c.ranger(v,220);if(rest)rest();if(fin)fin(250)}
  },

  /* ------------------------------------------------------------ Pacte des ombres (rempartDeCristal : pose 180, 580 easeOut, soin à 42 %) */
  ult:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,v=[],ve=[],br=[],rest=null,fin=null;
   try{
    await J.pose(u,{r:-.4,l:-.4,b:-.18},180);
    const al=vivants(J.allies(u)),fs=vivants(J.foes(u));
    // ambiance de l'ultime : la nuit des âmes tombe (décor prune très sombre, couleur qui se retire), lumière qui tourne au lilas ;
    // un brouillard malade rampe sous les ennemis
    fin=c.nuit({force:.62,ms:1200,monte:220,retour:450,teinte:'#1e0c30',tk:.6,desat:.3,froid:.35,coul:'#d9b8ff'});
    fs.forEach((x,j)=>{const F=c.fond(x,.9*taille(x));br.push(...c.nuage({x:F.x,y:.12,z:F.z},c.n2(2,4),{pal:'umbMalade',sp:.3,up:.01,taille:.8,life:520,etale:1,etaleY:.03,grandit:.4,gl:.3,age:-j*30}))});
    // (corr. 1) une toile d'âme se tisse SUR LE CÔTÉ de chaque allié (plus derrière : la garde des étiquettes l'effaçait), basse
    // (centre ≤ 1,1 m), fils épais qui luisent (r 0,16, émission 1,2), grosses perles de rosée menthe ; runes menthe au sol
    const TL=[];
    al.forEach((x,j)=>{const S=c.sol(x),sz=taille(x),k=j%2?1:-1,B=c.lateral(x,k,.95*sz,.15),pt=c.petit();
     c.runes(S,1.35*Math.min(1.3,sz),{pal:'umbMenthe',life:1100,vite:380,gl:.9,age:-j*30});
     const w=toile(c,B,.6*sz,Math.min(1.05,.78*sz),{vite:260,age:-j*35,life:1150,nR:pt?5:6,nC:pt?1:2,sR:pt?2:3,sC:pt?8:12,perles:pt?0:6,sP:.22,fo:{r:()=>.16,emi:1.2,rimF:1.8}});
     v.push(...w);TL.push(...w);
     v.push(c.halo({x:B.x,y:Math.min(1.05,.78*sz),z:B.z},1.3*sz,{pal:'umbAme',life:1100,a:.4,age:-j*35,puls:1}));
     v.push(c.ombreSol(B,.45*sz,{life:1100}))});
    // côté ennemi (ATQ−) : brume malade au pied et un fil violet sombre qui les entrave
    fs.forEach((x,j)=>{const S=c.sol(x),sz=taille(x);
     c.tache(S,1.2*Math.min(1.2,sz),{pal:'umbMalade',life:1000,vite:420,gl:.4,age:-j*40});
     const R=.75*sz;ve.push(...fil(c,(tt)=>{const a=tt*12.6+j;return{x:S.x+Math.cos(a)*R,y:.12+.35*sz*tt,z:S.z+Math.sin(a)*R*.8}},c.petit()?6:10,{pal:'umbMalade',vite:420,life:1000,age:-150-j*40,r:()=>.07}))});
    await J.tw(580,p=>{
     // la toile s'illumine juste avant le sceau : rosée menthe en étoile au cœur de chaque toile
     if(p>.22&&!v.lit){v.lit=1;al.forEach(x=>{const sz=taille(x),B=c.fond(x,.55*sz);v.push(c.halo({x:B.x,y:.66*sz,z:B.z},1.1*sz,{pal:'umbMenthe',etoile:1,life:500,a:.6,puls:1}))})}
     if(p>.42&&!fait){fait=true;ap();
      // le pacte est scellé : toiles et fils éteints net (les mentions SURSIS / ATQ − naissent sur les corps), le sol des alliés
      // s'éclaire de menthe, petites lueurs sur les flancs ; côté ennemi le brouillard retombe
      // la toile s'illumine au soin (fils et perles plus vifs) puis se dénoue en 0,26 s
      TL.forEach(e=>{if(e&&e.sorte){e.emi=1.8;e.rimF=2.4}});
      c.ranger(v,260);c.ranger(ve,80);c.ranger(br,120);
      al.forEach(x=>{const S=c.sol(x),sz=taille(x);
       c.tache(S,1.2*sz,{pal:'umbMenthe',vite:200,life:700,gl:1,a:.7});
       c.onde(S,.3,1.3*Math.min(1.4,sz),{pal:'umbMenthe',life:560});c.runes(S,1.1*Math.min(1.3,sz),{pal:'umbMenthe',life:600,vite:160,gl:1})});
      fs.forEach(x=>{const S=c.sol(x);c.tache(S,1,{pal:'umbMalade',vite:200,life:600,gl:.5})})}
    },J.easeOut);
    J.pose(u,{r:0,l:0,b:0},160);
   }finally{if(!fait)ap();J.pose(u,{r:0,l:0,b:0},100);c.ranger(v,240);c.ranger(ve,150);c.ranger(br,150);if(rest)rest();if(fin)fin(250)}
  },

  /* ------------------------------------------------------------ Siphon d'Âme (bolt : faceTo, 110, 70 → coup, 170) */
  special2:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,v=[],fin=null;
   try{
    fin=c.nuit({force:.2,ms:600,monte:90,retour:220,teinte:'#14301e',tk:.4});   // éclair de venin : le décor vire un instant au vert sombre
    await J.faceTo(u,J.upos(t));await J.pose(u,{b:-.2},110);J.jaw(u,1);J.pose(u,{b:.25},70);
    const A=J.mouthP(u),B=J.wp(t,1),S=c.sol(t),sz=taille(t),Ax={x:A.x,y:A.y,z:A.z},Bx={x:B.x,y:B.y,z:B.z};
    // le fil d'âme claque de la gueule à la cible (léger zigzag), avec une lueur à chaque bout
    v.push(...fil(c,(tt,age)=>{const w=Math.sin(tt*18+age*.05)*.12*Math.sin(tt*3.14);return{x:Ax.x+(Bx.x-Ax.x)*tt,y:Ax.y+(Bx.y-Ax.y)*tt+w,z:Ax.z+(Bx.z-Ax.z)*tt}},c.petit()?6:10,
     {pal:'umbFil',vite:70,life:330,r:()=>.1,emi:.9}));
    v.push(c.halo(Ax,.8,{pal:'umbFil',life:300,a:.8}));
    // la toile violette s'ouvre derrière la cible
    const Bk=c.fond(t,.6*sz);v.push(...toile(c,Bk,.75*sz,.7*sz,{vite:140,life:600,fo:{pal:'umbFil'}}));
    await J.wait(70);
    J.shake(140);fait=true;ap();
    c.eclair({x:Bx.x,y:Bx.y*.6,z:Bx.z},.4,{pal:'umbFil'});
    c.tache(S,1.3,{pal:'umbVenin',fissures:1,vite:160,life:800,gl:.7});
    c.bulles({x:S.x,y:.25,z:S.z},c.n2(4,8),{pal:'umbVenin',sp:.6,life:800});
    for(const k of [-1,1]){const L=c.lateral(t,k,.9,.3);c.gouttes({x:L.x,y:.3,z:L.z},c.n2(2,4),{pal:'umbVenin',sp:2.2,up:1,life:500,ecran:1,cote:k})}
    // soin des alliés (16 %) : petite lueur menthe qui monte à leur pied
    vivants(J.allies(u)).forEach(x=>{const Sa=c.sol(x);c.halo({x:Sa.x,y:.25,z:Sa.z},1.2,{pal:'umbMenthe',life:600,a:.45});c.lueurs(Sa,c.n2(1,3),{pal:'umbMenthe',etale:.5,vie:.6})});
    await J.wait(170);J.jaw(u,0);
    c.ranger(v,140);
   }finally{if(!fait)ap();J.jaw(u,0);c.ranger(v,140);if(fin)fin(200)}
  }
 });
})();

/* ===== ombre_hantise.js ===== */
/* Hantise (dragon spectre, gris-bleu brumeux, yeux et lueurs menthe). N'appelle que OmbreMoteur.
   Bases d'origine GARDÉES (retour du propriétaire : « garde les mm base, surtout l'ult de Hantise »), peaufinées :
   basic  « Frôlement » (proj, tir droit 340 ms) : le tir menthe devient une MAIN DE SPECTRE en volume (paume, cinq doigts
          griffus) qui file tout droit de la gueule dans un sillage de brume menthe ; au coup, griffure menthe, sol qui se fêle,
          lueurs et brume projetées sur les côtés.
   special « Possession » (oeilDuNeant : l'œil s'ouvre 440 ms, rayon 320 ms, coup, 320 ms) : le grand œil violet s'ouvre dans un
          tourbillon de fumée À CÔTÉ de la cible (plus au-dessus des étiquettes du rang de derrière), des tentacules d'ombre
          sortent du sol autour d'elle, une rune violette se trace sous elle ; le rayon devient un flot de lueurs qui porte un
          spectre menthe jusque dans la cible (comme l'icône : le fantôme qui possède) ; au coup la rune éclate.
   ult « Cauchemar » (miroirDuCauchemar : pose 200, éclats en ronde 480 ms qui se fissurent, coup, bris 460 ms) : même déroulé,
          les dix éclats de miroir deviennent de vrais éclats de verre violet à facettes, liseré rose, un visage de spectre
          menthe dans chacun ; ils tournent autour des adversaires (derrière et sur les côtés), se fissurent de lumière, puis
          volent en éclats ; onde psychique (anneau de brume, ondes au sol, sol fendu), visages de spectres qui s'échappent.
   Ambiance : frémissement menthe (base) ; nuit violette et brouillard (spéciale) ; nuit de cauchemar décolorée, contre-jour
   magenta au bris (ultime). Durées et moment des dégâts = ceux d'origine. */
(()=>{if(!window.OmbreMoteur)return;
 const vers=(c,u,t)=>{const E=c.ecran().r,A=c.jeu.upos(u),B=c.jeu.upos(t);return (E[0]*(B.x-A.x)+E[2]*(B.z-A.z))>0?-1:1};
 const tsz=t=>Math.max(1,(t&&t.m&&t.m.size)||1);
 const qy=a=>new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),a);
 // MAIN DE SPECTRE en volume : paume, avant-bras, quatre doigts (phalange + griffe courbe) et pouce ; +y = vers où elle tend
 function mainSpectre(c,o,pilote){const d=[];
  d.push(['orbe',[0,0,0],[.3,.27,.13],null,{}]);
  d.push(['seg',[0,-.06,0],[.14,.55,.12],c.qz(Math.PI),{emi:.2}]);
  for(const [x,L,a] of [[-.2,.34,.26],[-.07,.4,.08],[.07,.38,-.08],[.19,.3,-.24]]){const dx=-Math.sin(a),dy=Math.cos(a);
   d.push(['seg',[x,.17,0],[.058,L,.058],c.qz(a),{}]);
   d.push(['orbe',[x+dx*L,.17+dy*L,0],[.06,.06,.06],null,{emi:.9}]);
   d.push(['pointe',[x+dx*L,.17+dy*L,0],[.075,.6,.075],c.qz(a).multiply(qy(Math.PI/2)),{emi:.5}])}
  d.push(['seg',[-.22,-.02,0],[.06,.22,.06],c.qz(1.05),{}]);
  d.push(['pointe',[-.41,.09,0],[.07,.34,.07],c.qz(.8).multiply(qy(Math.PI/2)),{emi:.5}]);
  return c.assemblage(d,Object.assign({pal:'hantSpectre',mat:'ombre',rimF:1.5,emi:.12},o),pilote)}
 // impact BAS (les chiffres naissent au-dessus de la tête) : sol fêlé, éclair bref derrière, lueurs et brume lancées sur les côtés
 function impact(c,t,o={}){const S=c.sol(t),f=o.f||1,P0=c.derriere(t,.3),pal=o.pal||'hantMenthe';
  c.eclair({x:P0.x,y:.25,z:P0.z},(c.petit()?.35:.55)*f,{pal});
  c.tache(S,1.5*f,{pal:o.sol||'hantSol',fissures:1,vite:200,life:o.vie||950,gl:.9});
  for(const k of [-1,1]){const L=c.lateral(t,k,.9,.3),Q={x:L.x,y:.25,z:L.z};
   c.etincelles(Q,c.n2(4,9)*f|0,{pal,sp:5*f,up:.3,grav:6,life:420,taille:1.2,ecran:1,cote:k});
   c.nuage(Q,c.n2(1,3),{pal:'hantBrume',sp:1.6*f,up:.15,taille:.6,life:520,gl:.8,ecran:1,cote:k,vx:0})}}
 OmbreMoteur.dragon('hantise',{
  pal:'hantMenthe',
  teintes:{
   hantMenthe:['#0b2a24','#2f8f78','#e2fff4','#7dffd6'],   // spectre menthe (yeux, lueurs)
   hantSpectre:['#0e1a20','#6f8f96','#e2fff4','#5dffc8'],  // main de spectre : gris-bleu brumeux, liseré menthe
   hantBrume: ['#141c24','#5d7480','#e2e9e5','#7dffd6'],   // brume gris-bleu (écailles brumeuses)
   hantSol:   ['#1c2429','#233a3a','#c8fff0','#2dfa9d'],   // sol fêlé, fissures menthe
   hantViolet:['#120420','#3d1660','#f0c8ff','#c86bff'],   // œil du néant, rune
   hantOeil:  ['#0a0214','#7a2cc0','#ffe6ff','#e07bff'],   // l'œil (iris violet vif)
   hantTent:  ['#07030d','#1e0c30','#d9a8ff','#9d4dff'],   // tentacules d'ombre, liseré lilas
   hantMiroir:['#0b0416','#261040','#f0dcff','#ff6ae6'],   // éclats de miroir du cauchemar : verre violet noir, liseré lilas pâle
   hantMagenta:['#2a0430','#a83cc8','#ffe0ff','#ff6aeb'],  // onde psychique
   hantFantome:['#05241b','#2fa982','#e2fff4','#7dffd6'],  // (corr. 1) main et spectre de fumée verte (vert spectral de Hantise)
   hantFumeeV: ['#06201a','#2e7f68','#dcfff2','#7dffd6']   // (corr. 1) brume verte translucide
  },

  /* ------------------------------------------------------------ Frôlement (proj : faceTo, pose 150, tir 340 → coup) */
  basic:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,amb=null,mn=[];
   try{
    amb=c.nuit({force:.22,ms:950,monte:140,retour:300,teinte:'#0a1c22',tk:.4});
    await J.faceTo(u,J.upos(t));
    const M0=J.mouthP(u);
    c.halo(()=>J.mouthP(u),1.2,{pal:'hantMenthe',life:420,puls:1,a:.75});
    c.nuage({x:M0.x,y:M0.y,z:M0.z},c.n2(2,4),{pal:'hantBrume',sp:.3,up:.3,taille:.55,life:420,gl:.9});
    await J.pose(u,{b:-.3},150);J.jaw(u,1);J.pose(u,{b:.25},90);
    const A0=J.mouthP(u),A={x:A0.x,y:A0.y,z:A0.z},sz=tsz(t),B0=c.versCam(J.wp(t,1.05),.35),B={x:B0.x,y:B0.y,z:B0.z};
    const cur=c.VV().set(A.x,A.y,A.z),dir=c.VV().set(B.x-A.x,B.y-A.y,B.z-A.z),up={x:0,y:1,z:0};
    // (corr. 1) main de FUMÉE VERTE spectrale (plus la main bleu pâle lisse) : volume vert translucide à liseré menthe vif
    mn=mainSpectre(c,{sc:1.7,life:700,pop:110,pal:'hantFantome',mat:'velours',rimF:2,emi:.45},(r,ph,tt)=>{r.p.copy(cur);c.axes(r.q,dir,up)});
    c.emettre(340,()=>{if(!fait)c.nuage({x:cur.x,y:cur.y,z:cur.z},c.petit()?1:2,{pal:'hantFumeeV',sp:.25,up:.15,taille:.7,life:420,grandit:.7,gl:.95,a:.8,opt:1})});
    mn.push(c.halo(()=>fait?null:{x:cur.x,y:cur.y,z:cur.z},1.9,{pal:'hantMenthe',life:420,a:.55,puls:1}));
    c.traineeDouce(()=>fait?null:{x:cur.x,y:cur.y,z:cur.z},340,{pal:'hantBrume',taille:1.05,life:420,cad:24,gl:.9,up:.15});
    c.emettre(340,()=>{if(!fait&&Math.random()<.7)c.etincelles({x:cur.x,y:cur.y,z:cur.z},1,{pal:'hantMenthe',sp:.6,up:.3,grav:-.4,life:420,taille:.9,opt:1})});
    await J.tw(340,p=>{cur.set(A.x+(B.x-A.x)*p,A.y+(B.y-A.y)*p,A.z+(B.z-A.z)*p)},J.lin);
    J.jaw(u,0);J.shake(180);fait=true;ap();c.ranger(mn,90);
    c.griffure(c.versCam(J.wp(t,.55),.6),.85*sz,{pal:'hantMenthe',life:320});
    impact(c,t);
   }finally{if(!fait)ap();c.ranger(mn,150);if(amb)amb(260);}
  },

  /* ------------------------------------------------------------ Possession (oeilDuNeant : faceTo 140, 440, 320 → coup, 320) */
  special:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,rest=null,oe=[],ten=[],brou=[];
   try{
    await J.faceTo(u,J.upos(t));J.pose(u,{b:-.35},240);
    rest=c.nuit({force:.5,ms:1250,monte:260,retour:380,teinte:'#1a0830',tk:.45,desat:.3,brouillard:.6});
    const S=c.sol(t),k0=vers(c,u,t),sz=tsz(t),E=c.ecran(),El=Math.hypot(E.r[0],E.r[2])||1,rx=E.r[0]/El,rz=E.r[2]/El;
    const L0=c.lateral(t,k0,2.35*sz,.7),O={x:L0.x,y:1.75*sz,z:L0.z};
    brou=c.brouillard([t],{ms:1100,pal:'hantBrume',a:.65,dense:.45,rayon:[1.1,1.9]});
    // rune de possession sous la cible
    c.runes(S,1.5,{pal:'hantViolet',vite:420,life:1150,gl:1});
    c.tache(S,1.3,{pal:'hantViolet',vite:500,life:1100,gl:.7});
    // le grand œil du néant s'ouvre dans un tourbillon de fumée violette
    oe.push(c.oeil(O,2.1*sz,{pal:'hantOeil',ouvre:420,ferme:260,life:1050,gl:1,regard:-k0*.5}));
    oe.push(c.halo(O,3.6*sz,{pal:'hantViolet',life:1050,puls:1,a:.6}));
    // paupières d'ombre en volume (deux croissants épais à liseré violet) qui s'écartent quand l'œil s'ouvre
    const qB=c.Q();c.axes(qB,{x:E.h[0],y:E.h[1],z:E.h[2]},{x:E.r[0],y:E.r[1],z:E.r[2]});
    for(const k of [1,-1]){const ql=qB.clone().multiply(c.qz(k*Math.PI/2));
     oe.push(...c.assemblage([['lame',[0,0,0],[1,.62,.9],null,{}]],{pal:'hantViolet',mat:'ombre',rimF:1.6,emi:.25,life:1050,pop:200,sc:1.25*sz},(r,ph,tt)=>{
      const o=Math.min(1,tt/420),e=o*o*(3-2*o);r.p.set(O.x+E.h[0]*k*(.05+.42*e)*sz,O.y+E.h[1]*k*(.05+.42*e)*sz,O.z+E.h[2]*k*(.05+.42*e)*sz);r.q.copy(ql)}))}
    oe.push(...c.nuage(O,c.n2(4,7),{pal:'hantViolet',sp:.25,up:.05,taille:1.1*sz,life:1000,etale:.9,etaleY:.5,grandit:.2,gl:.8,a:.9}));
    const t0=performance.now();
    oe.push(c.emettre(760,()=>{if(Math.random()<(c.petit()?.35:.7)){const a=(performance.now()-t0)*.008+Math.random()*6.283,r=1.05*sz;
     oe.push(...c.nuage({x:O.x+rx*Math.cos(a)*r,y:O.y+Math.sin(a)*r*.75,z:O.z+rz*Math.cos(a)*r},1,{pal:'hantViolet',sp:0,up:0,taille:.55*sz,life:520,grandit:.5,gl:.9,opt:1,
      vx:-rx*Math.sin(a)*1.6,vz:-rz*Math.sin(a)*1.6}))}}));
    // tentacules d'ombre qui sortent du sol derrière et autour de la cible, et se tendent vers elle
    const PT=[c.lateral(t,k0,1.25*sz,-.1),c.lateral(t,k0,1.7*sz,.5),c.lateral(t,-k0,1.3*sz,.4),c.derriere(t,1.3*sz,-k0*.6)];if(!c.petit())PT.push(c.lateral(t,-k0,1.8*sz,-.1));
    PT.forEach((P,i)=>{ten.push(...c.tentacule3(P,{vers:S,haut:(1.45+.3*(i%2))*sz,pal:'hantTent',mat:'ombre',rimF:1.5,emi:.2,vite:420,life:1250,age:-70*i,ondule:.3}));c.ombreSol(P,.55,{life:1100});
     c.nuage({x:P.x,y:.2,z:P.z},c.n2(1,2),{pal:'hantViolet',sp:.3,up:.2,taille:.6,life:600,gl:.7,age:-70*i})});
    await J.tw(440,p=>{},J.easeOut);
    J.jaw(u,1);
    // le rayon : un flot de lueurs violettes de l'œil à la cible, qui porte un spectre menthe (la possession)
    const B=()=>{const w=J.wp(t,.95);return{x:w.x,y:w.y,z:w.z}};
    c.emettre(320,()=>{const b=B();for(let i=0;i<(c.petit()?1:3);i++){const s=Math.random();
     c.halo({x:O.x+(b.x-O.x)*s,y:O.y+(b.y-O.y)*s,z:O.z+(b.z-O.z)*s},R2(.6,1.1)*sz,{pal:'hantOeil',life:200,a:.95,opt:1});
     if(Math.random()<.6)c.nuage({x:O.x+(b.x-O.x)*s,y:O.y+(b.y-O.y)*s,z:O.z+(b.z-O.z)*s},1,{pal:'hantViolet',sp:.15,up:.05,taille:.45*sz,life:300,gl:1,opt:1});
     if(Math.random()<.5)c.etincelles({x:O.x+(b.x-O.x)*s,y:O.y+(b.y-O.y)*s,z:O.z+(b.z-O.z)*s},1,{pal:'hantMagenta',sp:.8,up:.2,grav:0,life:260,opt:1})}});
    c.tir(O,B,320,{forme:'spectre',sc:1.6*sz,arc:.2,pal:'hantMenthe',trainee:'lueur',gl:1});
    // (corr. 1) le spectre vert de l'icône : une brume verte qui file avec lui et entre dans la cible
    {const t1=performance.now();c.emettre(320,()=>{const s=Math.min(1,(performance.now()-t1)/320),b=B();
     c.nuage({x:O.x+(b.x-O.x)*s,y:O.y+(b.y-O.y)*s+Math.sin(s*Math.PI)*.2,z:O.z+(b.z-O.z)*s},c.petit()?1:2,{pal:'hantFumeeV',sp:.2,up:.1,taille:.8*sz,life:360,grandit:.6,gl:1,a:.85,opt:1})})}
    await J.tw(320,p=>{},J.easeOut);
    fait=true;ap();J.shake(300);
    c.ranger(oe,110);c.ranger(ten,130);c.ranger(brou,180);
    c.eclair({x:S.x,y:.3,z:S.z},.6,{pal:'hantViolet'});
    c.runes(S,1.9,{pal:'hantMagenta',vite:120,life:520,gl:1});
    c.onde(S,.4,2.1,{pal:'hantViolet',life:480});
    impact(c,t,{pal:'hantMenthe',f:1.05,vie:1000});
    await J.tw(320,p=>{},J.easeOut);
    J.pose(u,{b:0},200);
   }finally{if(!fait)ap();J.jaw(u,0);c.ranger(oe,150);c.ranger(ten,200);c.ranger(brou,200);if(rest)rest(300);}
  },

  /* ------------------------------------------------------------ Cauchemar (corr. 1) : l'ANIMATION D'ORIGINE (miroirDuCauchemar) JOUE
     TELLE QUELLE (losanges violets en ronde, fissures, feuillets à glyphes, grand éclat au coup : le propriétaire la trouve « bien stylée »)
     et on l'habille par-dessus sans rien lui enlever : nuit de cauchemar (plus douce sur un décor déjà sombre), brouillard au pied du
     premier rang, cercle de runes violettes sous chaque cible, TOURBILLON DE SPECTRES VERTS (visages menthe de bonne taille) qui
     tournent derrière et sur les côtés des cibles pendant la ronde ; au coup : éclats de verre violet en volume projetés vers
     l'arrière et les côtés, spectres qui s'enfuient au ras du sol, sol fendu menthe, onde psychique, contre-jour magenta. */
  ult:async(u,t,ap,c)=>{const J=c.jeu,etat={fini:false};let coup=false,rest=null,brou=[];const sp=[],L=[];
   const fs=c.fs.filter(x=>x&&!x.dead&&x.m),pt=c.petit(),som=c.sombre();
   const E=c.ecran(),El=Math.hypot(E.r[0],E.r[2])||1,rx=E.r[0]/El,rz=E.r[2]/El;
   const ap2=()=>{if(coup)return;coup=true;ap();
    try{c.ranger(brou,50);c.ranger(L,90);
     const avant=fs.filter(x=>!x.dead&&c.rang(x)===0);
     if(avant.length)c.contreJour(avant,{pal:'hantMagenta',ms:380,teinte:'#14061f'});
     // les spectres s'enfuient au ras du sol, sur les côtés
     sp.forEach(q=>{if(!q||q.libre)return;q.libre=1;const k=((q.x-q.cx)*rx+(q.z-q.cz)*rz)>=0?1:-1;q.vx=k*rx*3;q.vz=k*rz*3;q.vy=-.6;q.life=Math.min(q.life,q.age+(pt?260:380))});
     fs.forEach(x=>{if(x.dead||!x.m)return;const S=c.sol(x),sz=tsz(x),av=c.rang(x)===0,cv=c.versCam(S,-1),bx=cv.x-S.x,bz=cv.z-S.z;
      c.tache(S,1.6,{pal:'hantSol',fissures:1,vite:200,life:1100,gl:1});
      c.onde(S,.4,2.1,{pal:'hantMagenta',life:520});
      // éclats de verre violet (en volume) projetés vers l'arrière et les côtés, bas
      for(const k of [-1,1]){const Lt=c.lateral(x,k,.9*sz,.4);
       c.eclats3({x:Lt.x,y:.35,z:Lt.z},c.n2(av?4:2,av?7:3),{pal:'hantMiroir',mat:'miroir',lc:0,sp:3.6,up:.6,grav:12,taille:.34,life:620,vx:k*rx*2+bx*2,vz:k*rz*2+bz*2,rimF:1.6,emi:.25});
       c.etincelles({x:Lt.x,y:.25,z:Lt.z},c.n2(3,6),{pal:'hantMenthe',sp:3,up:.1,grav:9,life:380,ecran:1,cote:k})}
      if(av&&!pt){const P0=c.derriere(x,.3);c.eclair({x:P0.x,y:.3,z:P0.z},.5,{pal:'hantMagenta'})}});
    }catch(e){console.error('OmbreMoteur hantise',e)}};
   try{
    rest=c.nuit({force:som?.42:.68,ms:1350,monte:260,retour:420,teinte:'#14061f',tk:som?.3:.5,desat:som?.25:.42,brouillard:som?.3:.7});
    brou=c.brouillard(fs.filter(x=>c.rang(x)===0),{ms:1150,pal:'hantBrume',a:.6,dense:.4,rayon:[1,1.6]});
    const g0=J.G();
    (async()=>{try{
     await J.wait(300);if(coup||etat.fini||J.G()!==g0)return;
     // cercle de runes sous chaque cible + tourbillon de spectres derrière et sur les côtés
     const nT=pt?6:12,per=Math.max(1,Math.round(nT/Math.max(1,fs.length)));let n=0;
     fs.forEach((x,j)=>{const S=c.sol(x),sz=tsz(x),cv=c.versCam(S,-1),bl=Math.hypot(cv.x-S.x,cv.z-S.z)||1,bx=(cv.x-S.x)/bl,bz=(cv.z-S.z)/bl;
      L.push(c.runes(S,1.5,{pal:'hantViolet',vite:380,life:900,gl:1}));
      for(let i=0;i<per&&n<nT;i++,n++){const th0=-1.6+3.2*(i+.5)/per,R=(1.15+.2*(i%2))*sz,hh=(.55+.35*(i%3))*sz,w=(i%2?1:-1)*c.R(2.2,3);
       const q=c.spectre({x:S.x,y:hh,z:S.z},c.R(.85,1.2)*sz*(pt?.85:1),{pal:'hantMenthe',gl:1,life:900,age:-j*40-i*25,a:.95,
        f:(p)=>{if(p.libre)return;const th=th0+w*p.age/1000,cx=S.x+bx*Math.cos(th)*R+rx*Math.sin(th)*R*1.15,cz=S.z+bz*Math.cos(th)*R+rz*Math.sin(th)*R*1.15;
         p.x=cx;p.z=cz;p.y=hh+Math.sin(p.age*.008+i)*.12}});
       if(q){q.cx=S.x;q.cz=S.z;sp.push(q)}
       if(!pt)L.push(c.emettre(700,()=>{if(q&&!q.libre&&Math.random()<.35)c.nuage({x:q.x,y:q.y,z:q.z},1,{pal:'hantBrume',sp:.05,up:.05,taille:.45*sz,life:360,grandit:.6,gl:.9,a:.7,opt:1})}))}});
    }catch(e){console.error('OmbreMoteur hantise',e)}})();
    await c.origine(u,t,ap2);
   }finally{etat.fini=true;if(!coup){coup=true;ap()}c.ranger(sp.filter(q=>q&&!q.libre),150);c.ranger(L,150);c.ranger(brou,200);if(rest)rest(320);}
  }
 });
 function R2(a,b){return a+Math.random()*(b-a)}
})();

/* ===== ombre_simulacre.js ===== */
/* Simulacre (dragon des faux-semblants : écailles prune-noir comme un miroir, masque de porcelaine fêlée, ailes de plumes,
   cristaux violets). N'appelle que OmbreMoteur. Bases d'origine GARDÉES (retour du propriétaire), peaufinées avec les icônes :
   basic  « Faux pas » (claw : melee, coup à ~660 ms) : course dans un sillage de fumée prune et de plumes ; une main d'ombre
          griffue sort du sol à côté de la cible et se referme, une aiguille d'horloge dorée tourne à l'envers au-dessus d'un
          cadran doré tracé au sol (l'icône : il vole du temps, 10 % de jauge) ; entaille lilas, éclats de miroir ; une lueur
          dorée repart vers Simulacre.
   special « Masque » (faucheuseSpectrale : pose 240 + 120, balayage tournant 780 ms, coup à 28 %) : même faux tournante qui
          balaie la ligne, devenue un vrai croissant de miroir prune à liseré lilas, suivie de deux REFLETS (doubles) ; un masque
          de porcelaine fêlée aux yeux blancs (l'icône) apparaît à côté de la cible, se brise au coup, et deux lueurs dorées
          (les bonus copiés) filent vers Simulacre.
   ult « Usurpation » (graviteZeroNeant : envol 620 ms, écrasement 240 ms, coup, 320 ms) : même lévitation puis écrasement ;
          champ de cristal violet au sol, plumes et poussière qui montent, un MIROIR DORÉ se dresse à côté de la cible avec une
          lueur de feu dedans (le pouvoir volé, comme l'icône) ; un anneau d'éclats de miroir s'abat sur la cible, le miroir
          vole en éclats.
   Ambiance : frémissement prune (base) ; reflets : terrain assombri, ombre de la cible qui s'étire vers Simulacre (spéciale) ;
   nuit décolorée, contre-jour lilas au coup (ultime). Durées et moment des dégâts = ceux d'origine. */
(()=>{if(!window.OmbreMoteur)return;
 const vers=(c,u,t)=>{const E=c.ecran().r,A=c.jeu.upos(u),B=c.jeu.upos(t);return (E[0]*(B.x-A.x)+E[2]*(B.z-A.z))>0?-1:1};
 const tsz=t=>Math.max(1,(t&&t.m&&t.m.size)||1);
 const qy=a=>new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),a);
 const ER=c=>{const E=c.ecran(),l=Math.hypot(E.r[0],E.r[2])||1;return{rx:E.r[0]/l,rz:E.r[2]/l,h:E.h,r:E.r}};
 // impact BAS : éclair derrière, sol fendu violet, éclats de miroir et poussière d'or lancés vers les côtés de l'écran
 function impact(c,t,o={}){const S=c.sol(t),f=o.f||1,P0=c.derriere(t,.3),pt=c.petit()?.55:1;
  c.eclair({x:P0.x,y:.2,z:P0.z},(c.petit()?.22:.55)*f,{pal:o.pal||'simCristal'});
  c.tache(S,1.5*f,{pal:'simSol',fissures:1,vite:200,life:o.vie||950,gl:.9});
  for(const k of [-1,1]){const L=c.lateral(t,k,.9,.3),Q={x:L.x,y:.3,z:L.z};
   c.eclats3(Q,c.n2(2,4)*f|0,{pal:'simMiroir',sp:3.6*f*pt,up:1.2*pt,grav:pt<1?12:9.8,taille:.22,life:700*pt,ecran:1,cote:k});
   if(pt>=1)c.etincelles(Q,c.n2(4,8)*f|0,{pal:k<0?'simOr':'simCristal',sp:5*f*pt,up:0,grav:9,life:420*pt,taille:1.1,ecran:1,cote:k})}}
 // aiguille d'horloge dorée (axe +y = pointe), dans le plan de l'écran
 function aiguille(c,o,pilote){return c.assemblage([
   ['seg',[0,0,0],[.045,.95,.03],null,{}],
   ['pointe',[0,.92,0],[.16,.34,.06],qy(Math.PI/2),{emi:.5}],
   ['orbe',[0,.58,0],[.09,.09,.05],null,{emi:.4}],
   ['orbe',[0,0,0],[.13,.13,.08],null,{emi:.7}],
   ['seg',[0,0,0],[.035,.34,.025],c.qz(Math.PI),{}],
   ['orbe',[0,-.36,0],[.08,.08,.05],null,{}]],Object.assign({pal:'simOr',mat:'miroir',rimF:1.1,emi:.25},o),pilote)}
 OmbreMoteur.dragon('simulacre',{
  pal:'simPlume',
  teintes:{
   simPlume:  ['#0a0810','#2a2032','#ded6ec','#b77dff'],   // fumée et plumes prune-noir, liseré lavande
   simMiroir: ['#120d1c','#4a3a66','#f2eff4','#c8a0ff'],   // miroir prune poli
   simCristal:['#1a0830','#7d43a8','#efe0ff','#c08cff'],   // cristal violet
   simLame:   ['#05030a','#1c1228','#f4e8ff','#b77dff'],   // la faux : prune-noir, tranchant lilas qui luit
   simOr:     ['#3a2a08','#c9a040','#fff2c0','#ffd36a'],   // or de l'horloge et du cadre
   simPorc:   ['#4a4030','#f2eff4','#fffaf0','#e8c46a'],   // porcelaine fêlée, liseré doré
   simBlanc:  ['#30304a','#f6f2ff','#ffffff','#ffffff'],   // yeux blancs du masque
   simFeu:    ['#2a0a04','#ff7a2a','#ffe0b0','#ffb347'],   // le pouvoir volé dans le miroir
   simSol:    ['#140e1a','#2a1a3a','#e0c8ff','#b06bff']    // sol fendu violet
  },

  /* ------------------------------------------------------------ Faux pas (claw : melee, coup à ~660) */
  basic:async(u,t,ap,c)=>{const J=c.jeu;let fait=false,amb=null,mn=[],ag=[];
   try{
    amb=c.nuit({force:.2,ms:1000,monte:160,retour:320,teinte:'#16111f',tk:.35});
    const S=c.sol(t),k0=vers(c,u,t),sz=tsz(t),E=ER(c);
    c.traineeDouce(()=>J.wp(u,.55),420,{pal:'simPlume',taille:1,life:340,up:.25,gl:.5,cad:32});
    c.emettre(560,()=>{if(Math.random()<.22)c.plumes3(J.wp(u,.7),1,{pal:'simPlume',sp:.6,up:.5,taille:.42,life:900})});
    // cadran doré au sol, main d'ombre qui sort à côté de la cible, aiguille qui tourne à l'envers
    c.runes(S,1.35,{pal:'simOr',vite:300,life:1150,gl:.9,age:-260});
    const H0=c.lateral(t,-k0,1.15*sz,-.25);
    mn=c.main3(H0,{vers:J.upos(t),haut:1.55*sz,pal:'simPlume',mat:'ombre',rimF:1.2,vite:240,ferme:300,serre:110,life:1150,age:-300,gauche:k0>0,penche:.4});
    c.ombreSol(H0,.6,{life:1100,age:-300});
    const Cp=c.lateral(t,-k0,2.1*sz,-.35),C={x:Cp.x,y:1.45*sz,z:Cp.z},dy=c.VV(),xw=c.VV();
    ag=aiguille(c,{sc:1.2*sz,life:1150,age:-280,pop:160},(r,ph,tt)=>{const a=.6-tt*.011-(tt>380?(tt-380)*.02:0);
     dy.set(E.h[0]*Math.cos(a)+E.r[0]*Math.sin(a),E.h[1]*Math.cos(a)+E.r[1]*Math.sin(a),E.h[2]*Math.cos(a)+E.r[2]*Math.sin(a));
     xw.set(E.r[0]*Math.cos(a)-E.h[0]*Math.sin(a),E.r[1]*Math.cos(a)-E.h[1]*Math.sin(a),E.r[2]*Math.cos(a)-E.h[2]*Math.sin(a));
     r.p.set(C.x,C.y,C.z);c.axes(r.q,dy,xw)});
    ag.push(c.halo(C,1.5*sz,{pal:'simOr',life:1100,age:-280,a:.5,puls:1}));
    await J.melee(u,t,()=>{fait=true;ap();c.ranger(mn,140);
     c.griffure(c.versCam(J.wp(t,.55),.6),.85*sz,{pal:'simCristal',life:320});
     impact(c,t);
     c.etincelles(C,c.petit()?2:c.n2(5,10),{pal:'simOr',sp:c.petit()?1.2:2.4,up:.3,grav:4,life:c.petit()?260:500});
     // le temps volé repart vers Simulacre
     if(!c.petit())c.tir(C,()=>J.wp(u,1),420,{forme:'follet',sc:.8,arc:.6,pal:'simOr',trainee:'lueur',gl:.9});
    });
   }finally{if(!fait)ap();c.ranger(mn,200);c.ranger(ag,220);if(amb)amb(260);}
  },

  /* ------------------------------------------------------------ Masque (corr. 1) : l'ANIMATION D'ORIGINE (faucheuseSpectrale : grande
     faux rose et blanche qui tourne et balaie toute la ligne) JOUE TELLE QUELLE ; par-dessus : terrain assombri, ombre de la cible qui
     s'étire vers Simulacre, un vrai MASQUE DE PORCELAINE en volume (yeux en amande, fêlure dorée, sans mâchoire) se lève à côté de la
     cible, en retrait de la trajectoire de la faux ; éclats de miroir semés dans le sillage de la faux ; au coup le masque se
     brise (éclats de porcelaine en volume), les bonus copiés filent en lueurs dorées vers Simulacre, sol fendu violet. */
  special:async(u,t,ap,c)=>{const J=c.jeu,etat={fini:false};let coup=false,rest=null,ms=[],ol=[],L=[];
   const S=c.sol(t),k0=vers(c,u,t),sz=tsz(t),pt=c.petit(),cP=J.upos(t).clone(),U0=J.upos(u).clone(),dir=-J.side(u);
   const Mp=c.fond(t,1.15*sz,-k0*1.25*sz),y1=1.05*sz;
   const ap2=()=>{if(coup)return;coup=true;ap();
    try{const M={x:Mp.x,y:y1,z:Mp.z};c.ranger(ms,90);c.ranger(ol,180);c.ranger(L,120);
     c.eclats3(M,c.n2(6,10),{pal:'simPorc',mat:'os',sp:pt?1.6:2.6,up:.4,grav:12,taille:.26,life:700});
     c.eclats3(M,c.n2(2,4),{pal:'simOr',mat:'miroir',sp:pt?1.4:2.2,up:.4,grav:12,taille:.16,life:600});
     c.etincelles(M,pt?3:c.n2(6,12),{pal:'simOr',sp:pt?1.5:3,up:.3,grav:6,life:pt?300:450});
     if(!pt)c.eclair(M,.5,{pal:'simOr'});
     for(let i=0;i<(pt?0:2);i++)c.tir(M,()=>J.wp(u,.5),420+i*80,{forme:'follet',sc:.75,arc:.9+i*.5,pal:'simOr',trainee:'lueur',gl:.9});
     impact(c,t,{f:1.05});c.onde(S,.4,2.1,{pal:'simCristal',life:480});
    }catch(e){console.error('OmbreMoteur simulacre',e)}};
   try{
    rest=c.nuit({force:c.sombre()?.32:.48,ms:1300,monte:260,retour:380,teinte:'#150e22',tk:.45,desat:.3,brouillard:.5});
    ol=c.ombresLongues([t],{ms:1150,long:2.4,vite:500,cote:k0,pal:'simPlume'});
    ms=masque(c,Mp,1.05*sz,y1,{life:1700});
    L.push(c.runes(S,1.6,{pal:'simCristal',vite:400,life:1200,gl:.8}));
    // sillage de la faux (même trajet que l'origine : de Simulacre jusqu'à 3,2 m au-delà de la cible, 780 ms, aller puis retour)
    const g0=J.G();(async()=>{try{await J.wait(500);if(coup||etat.fini||J.G()!==g0)return;
     const p0={x:U0.x,z:U0.z},p1={x:cP.x+dir*3.2,z:cP.z},t1=performance.now();
     L.push(c.emettre(780,()=>{const p=Math.min(1,(performance.now()-t1)/780),sw=p<.55?p/.55:1-(p-.55)/.45*.65;if(p>.85||Math.random()>(pt?.35:.8))return;
      const Q={x:p0.x+(p1.x-p0.x)*sw+c.rs()*1.4,y:.6+Math.random()*.5,z:p0.z+(p1.z-p0.z)*sw+c.rs()*1.4},bk=c.versCam(Q,-.6);
      c.eclats3({x:bk.x,y:Q.y,z:bk.z},1,{pal:Math.random()<.3?'simOr':'simMiroir',mat:'miroir',sp:.8,up:.6,grav:6,taille:.2,life:520,rimF:1.4,emi:.2,opt:1});
      if(Math.random()<.4)c.etincelles({x:bk.x,y:Q.y,z:bk.z},1,{pal:'simCristal',sp:1.2,up:.2,grav:3,life:300,opt:1})}))}catch(e){}})();
    await c.origine(u,t,ap2);
   }finally{etat.fini=true;if(!coup){coup=true;ap()}c.ranger(ms,150);c.ranger(ol,200);c.ranger(L,150);if(rest)rest(300);}
  },

  /* ------------------------------------------------------------ Usurpation (corr. 1) : l'ANIMATION D'ORIGINE (graviteZeroNeant : champ
     anti-gravité, grande colonne rose et blanche, les ennemis lévitent, anneau qui s'abat, écrasement) JOUE TELLE QUELLE ; par-dessus :
     nuit décolorée, cercle de cristal sous chaque ennemi, brume prune qui monte dans la colonne, ÉCLATS DE MIROIR en volume qui
     tournent autour de chaque ennemi soulevé, un grand MIROIR DORÉ épais (cadre en volume, lueur de feu dedans = le pouvoir volé)
     se dresse DERRIÈRE la cible principale ; à l'écrasement, un anneau d'éclats s'abat sur CHAQUE ennemi ; au coup le miroir vole
     en éclats, les anneaux éclatent bas vers l'extérieur, sol fendu et onde sous chacun, contre-jour lilas. */
  ult:async(u,t,ap,c)=>{const J=c.jeu,etat={fini:false};let coup=false,rest=null,mir=[],orb=[],ring=[],L=[];
   const fs=c.fs.filter(x=>x&&!x.dead&&x.m),pt=c.petit(),big=c.big,E=ER(c),cib=(t&&!t.dead&&t.m)?t:fs[0];
   const ap2=()=>{if(coup)return;coup=true;ap();
    try{c.ranger(L,120);c.contreJour(fs.filter(x=>!x.dead&&c.rang(x)===0),{pal:'simCristal',ms:420,teinte:'#120a1e'});
     if(mir.M){const M=mir.M;c.ranger(mir,110);
      c.eclats3(M,c.n2(7,14),{pal:'simMiroir',mat:'miroir',sp:1.4*(pt?.5:1),up:0,grav:15,taille:.34,life:700});
      c.eclats3(M,c.n2(3,6),{pal:'simOr',mat:'miroir',sp:1.2,up:0,grav:15,taille:.2,life:650});
      if(!pt)c.eclair(M,.7,{pal:'simFeu'})}
     // éclats en orbite et anneaux : éclatent bas, vers l'extérieur
     orb.concat(ring).forEach(s=>{if(!s||!s.sorte)return;s.libre=1;s.lie=0;s.q=null;const dx=s.x-s.cx,dz=s.z-s.cz,l=Math.hypot(dx,dz)||1;
      s.vx=dx/l*c.R(2.5,4.5);s.vz=dz/l*c.R(2.5,4.5);s.vy=-1;s.y=Math.min(s.y,.7);s.grav=14;s.sol=1;s.rebond=.25;s.wx=c.R(-9,9);s.wz=c.R(-9,9);s.life=s.age+c.R(380,560);s.fout=220});
     fs.forEach(x=>{if(x.dead||!x.m)return;const S=c.sol(x);c.tache(S,1.7,{pal:'simSol',fissures:1,vite:180,life:1200,gl:1});c.onde(S,.4,2.1,{pal:'simCristal',life:540})});
     if(cib&&!cib.dead)impact(c,cib,{f:1.1,vie:1200});
    }catch(e){console.error('OmbreMoteur simulacre',e)}};
   try{
    rest=c.nuit({force:c.sombre()?.45:.66,ms:1450,monte:240,retour:420,teinte:'#120a1e',tk:.5,desat:.45,brouillard:.6});
    fs.forEach((x,j)=>{const S=c.sol(x);L.push(c.runes(S,1.7,{pal:'simCristal',vite:380,life:1300,gl:1,age:-j*30}));L.push(c.tache(S,1.5,{pal:'simSol',vite:450,life:1300,gl:.6,age:-j*30}))});
    // le miroir doré, épais, DERRIÈRE la cible principale (côté sans étiquette), une lueur de feu y grandit
    if(cib){const B=c.fond(cib,1.7*tsz(cib),(c.rang(cib)?0:.4)),y0=1.25*tsz(cib)*(pt?.9:1);mir=miroirDore(c,B,y0,(pt?1.05:1.35)*tsz(cib),{life:1500});mir.M={x:B.x,y:y0,z:B.z}}
    const g0=J.G();(async()=>{try{await J.wait(150);if(coup||etat.fini||J.G()!==g0)return;
     // éclats de miroir qui tournent autour de chaque ennemi pendant qu'il lévite ; brume prune qui monte dans la colonne
     const per=pt?2:4;
     fs.forEach((x,j)=>{const sz=tsz(x);for(let i=0;i<per;i++){const a0=i/per*6.283+j,R=1.05*sz,hh=(i%2?.35:.75)*sz;
      const s=c.obj('eclat',J.wp(x,.5),{pal:i%3===2?'simOr':'simMiroir',mat:'miroir',lc:0,sc:c.R(.3,.42)*sz,rimF:1.6,emi:.2,life:1400,pop:180,age:-j*40-i*30,lie:1,
       f:(p)=>{if(p.libre)return;const W=x.m&&!x.dead?J.wp(x,.5):{x:p.cx,y:.8,z:p.cz},a=a0+p.age*.006;p.cx=W.x;p.cz=W.z;p.x=W.x+Math.cos(a)*R;p.z=W.z+Math.sin(a)*R*.8;p.y=W.y-.5*sz+hh+Math.sin(a*2)*.12;p.rx=a*1.3;p.ry=a;p.rz=p.age*.004}});
      if(s){s.cx=J.upos(x).x;s.cz=J.upos(x).z;orb.push(s)}}
      L.push(c.emettre(760,()=>{if(Math.random()<(pt?.25:.6)){const S=c.sol(x),a=Math.random()*6.283,r=Math.random()*1.2;
       c.nuage({x:S.x+Math.cos(a)*r,y:.3,z:S.z+Math.sin(a)*r},1,{pal:'simPlume',sp:.05,up:1.6,taille:.65,life:560,grandit:.6,gl:.8,a:.8,opt:1});
       if(Math.random()<.5)c.etincelles({x:S.x+Math.cos(a)*r,y:.2,z:S.z+Math.sin(a)*r},1,{pal:Math.random()<.3?'simOr':'simCristal',sp:.1,up:2.4,grav:-1.2,life:600,opt:1})}}))});
     await J.wait(620);if(coup||etat.fini||J.G()!==g0)return;
     // l'anneau d'éclats s'abat sur chaque ennemi (pendant l'écrasement d'origine, 240 ms)
     const n=pt?3:5;
     fs.forEach(x=>{if(x.dead||!x.m)return;const S=c.sol(x),sz=tsz(x),cc=c.versCam(S,1),aC=Math.atan2(cc.z-S.z,cc.x-S.x),yT=Math.min(3,2.6*sz),R0=1.3*sz;
      for(let i=0;i<n;i++){const a0=aC+1.1+i/(n-1)*(6.283-2.2),t0=performance.now();
       const s=c.obj('eclat',{x:S.x,y:yT,z:S.z},{pal:'simCristal',mat:'miroir',sx:.55*sz,sy:.8*sz,sz:.55*sz,rimF:1.6,emi:.4,life:900,pop:80,lie:1,fout:200,
        f:(p)=>{if(p.libre)return;const k=Math.min(1,p.age/240),kk=k*k,a=a0+k*.6,r=R0*(1-k*.2);p.x=S.x+Math.cos(a)*r;p.z=S.z+Math.sin(a)*r;p.y=yT-(yT-.8)*kk;p.q=p.q||c.Q();c.axes(p.q,{x:0,y:-1,z:0},{x:-Math.sin(a),y:0,z:Math.cos(a)})}});
       if(s){s.cx=S.x;s.cz=S.z;ring.push(s)}}})}catch(e){console.error('OmbreMoteur simulacre',e)}})();
    await c.origine(u,t,ap2);
   }finally{etat.fini=true;if(!coup){coup=true;ap()}c.ranger(mir,150);c.ranger(orb.filter(s=>s&&!s.libre),150);c.ranger(ring.filter(s=>s&&!s.libre),150);c.ranger(L,150);if(rest)rest(320);}
  }
 });

 // MASQUE de porcelaine en volume : visage ovale bombé, yeux en amande noirs (lueur blanche au fond), fêlure dorée, bouche fine
 // (sans mâchoire : ce n'est pas un crâne) ; se lève en P (au sol) jusqu'à la hauteur y1, face à la caméra
 function masque(c,P,sc,y1,o={}){const E=ER(c),dy={x:0,y:1,z:0},xw={x:E.rx,y:0,z:E.rz};
  const d=[['orbe',[0,0,0],[.5,.66,.2],null,{}],
   ['orbe',[0,.36,.02],[.42,.3,.16],null,{}],
   ['eclat',[-.19,.1,.17],[.16,.075,.5],c.qz(.18),{col:'#0c0814',rim:'#e8c46a',rimF:1.1,mat:'ombre'}],['eclat',[.19,.1,.17],[.16,.075,.5],c.qz(-.18),{col:'#0c0814',rim:'#e8c46a',rimF:1.1,mat:'ombre'}],
   ['orbe',[-.19,.1,.2],[.035,.035,.035],null,{col:'#ffffff',rim:'#ffffff',emi:1.4}],['orbe',[.19,.1,.2],[.035,.035,.035],null,{col:'#ffffff',rim:'#ffffff',emi:1.4}],
   ['seg',[.04,.3,.2],[.014,.32,.014],c.qz(.45),{pal:'simOr',mat:'miroir',emi:1.2}],['seg',[.13,.02,.2],[.012,.26,.012],c.qz(-.6),{pal:'simOr',mat:'miroir',emi:1.2}],['seg',[.03,.13,.205],[.01,.14,.01],c.qz(1.2),{pal:'simOr',mat:'miroir',emi:1.2}],
   ['seg',[-.1,-.34,.17],[.012,.2,.012],c.qz(Math.PI/2),{col:'#2a2032',rim:'#e8c46a'}]];
  const res=c.assemblage(d,Object.assign({pal:'simPorc',mat:'os',rimF:.9,emi:.08,pop:240,sc},o),(r,ph,tt)=>{r.p.set(P.x,.3+(y1-.3)*c.backO(Math.min(1,tt/420))+Math.sin(tt*.006)*.05,P.z);c.axes(r.q,dy,xw)});
  res.push(c.halo({x:P.x,y:y1,z:P.z},2*sc,{pal:'simOr',life:o.life||1500,a:.3,puls:1}));
  res.push(...c.nuage({x:P.x,y:.3,z:P.z},c.n2(3,5),{pal:'simPlume',sp:.5,up:.2,taille:.9,life:600,gl:.6}));
  res.push(c.ombreSol(P,.6*sc,{life:o.life||1500}));
  return res}
 // MIROIR DORÉ épais (cadre en volume, verre prune en éclats, lueur de feu dedans) dressé en B, face à la caméra
 function miroirDore(c,B,y0,sc,o={}){const E=ER(c),W=.78,Hh=1.15,qM=c.Q();c.axes(qM,{x:0,y:1,z:0},{x:E.rx,y:0,z:E.rz});
  const T=.13,def=[['seg',[-W,-Hh,0],[T,2*Hh,T],null,{}],['seg',[W,-Hh,0],[T,2*Hh,T],null,{}],
   ['seg',[-W,Hh,0],[T,2*W,T],c.qz(-Math.PI/2),{}],['seg',[-W,-Hh,0],[T,2*W,T],c.qz(-Math.PI/2),{}],
   ['orbe',[-W,Hh,0],[.2,.2,.2],null,{emi:.5}],['orbe',[W,Hh,0],[.2,.2,.2],null,{emi:.5}],['orbe',[-W,-Hh,0],[.17,.17,.17],null,{}],['orbe',[W,-Hh,0],[.17,.17,.17],null,{}],
   ['pointe',[0,Hh+.05,0],[.3,.5,.12],qy(Math.PI/2),{emi:.4}],['orbe',[0,-Hh-.04,0],[.16,.1,.12],null,{}]];
  for(let i=0;i<2;i++)for(let j=0;j<3;j++)def.push(['eclat',[(i-.5)*.74,(j-1)*.74,-.02],[.66,.4,.6],c.qz((i+j)%2?.35:-.35),{pal:'simMiroir',mat:'miroir',rimF:.7,emi:.05}]);
  const mir=c.assemblage(def,Object.assign({pal:'simOr',mat:'miroir',rimF:1.3,emi:.2,pop:260,sc},o),(r,ph,tt)=>{r.p.set(B.x,y0*c.backO(Math.min(1,tt/320))+Math.sin(tt*.004)*.04,B.z);r.q.copy(qM)});
  const Mc=()=>{const v=c.versCam(B,.12);return{x:v.x,y:y0,z:v.z}};
  mir.push(c.halo(Mc,1.2*sc,{pal:'simFeu',life:o.life||1400,a:.9,puls:1,age:-200}));
  mir.push(c.halo(Mc,2.2*sc,{pal:'simFeu',life:o.life||1400,a:.4,age:-300}));
  mir.push(c.emettre(700,()=>{if(Math.random()<(c.petit()?.2:.5)){const q=Mc();c.etincelles({x:q.x+c.rs()*.9*sc,y:q.y+c.rs()*1.2*sc,z:q.z},1,{pal:'simFeu',sp:.4,up:.8,grav:-.5,life:380,opt:1})}}));
  mir.push(c.ombreSol(B,.9*sc,{life:o.life||1400}));
  return mir}
})();
