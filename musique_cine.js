/* Arène des Dragons — musique_cine.js : la musique des cinématiques (window.MusCine, v356).
   Morceaux tirés de la bande originale du long métrage « Le Dernier Serment » : snd/cine/ost-*.mp3 (fabriqués par essais/v338/lots/ouverture/musiques.py).
   Une scène dit seulement quel morceau elle veut ; ce fichier s'occupe du reste : chargement, boucle sans coupure, retrait sous la voix, passage d'un
   morceau à l'autre, et relais avec la musique du jeu (celle d'avant ne s'éteint que lorsque la suivante s'entend).
   Tout passe par le réglage « Musique » : musique ou son coupés = silence tout de suite, même en pleine scène.
   Un navigateur refuse tout son avant le premier appui : le morceau demandé attend, et part dès que c'est permis. */
(()=>{
'use strict';
const V='356',DOS='snd/cine/ost-',
 NIV=1.2,            /* musique seule : au niveau de celle du village */
 VOIX=.36,           /* part gardée sous une voix : environ -9 dB */
 FIN=2.5,            /* fondu de fin déjà dans les fichiers (s) : la reprise part sous lui */
 SURSIS=40000;       /* une scène finie garde sa musique au plus ce temps, si rien ne prend la suite */
/* où la boucle reprend (s) : après l'attaque du début */
const REPRISE={ouverture:.4,sceau:.4,siege:1,lieur:.2,abime:.4,guerre:.1,envol:.6,tresor:.25};
/* ambiances des Chroniques, puis films des grands moments */
const HUMEUR={void:'siege',shadow:'siege',dawn:'lieur',light:'lieur',nature:'lieur',ice:'abime',abyss:'abime',titan:'abime',fire:'guerre'},
 MOMENT={arene:'guerre',raid:'guerre',gorgefonte:'abime',guilde:'envol',envol:'envol',saison:'envol',brasero:'envol',cinq:'envol','escale-1':'guerre','escale-2':'abime','escale-3':'abime'};
let B=null,bus=null,cur=null,voulu=null,tenu=false,parle=false,tLib=0,tSur=0,iv=0,departs=0,repli=false,dessous=0;
const octets=new Map(),sons=new Map();
const actif=()=>!!B&&B.SV.snd>=2;
const moteur=()=>{const c=B&&B.AU.ctx;return c&&c.state!=='closed'?c:null};
function sortie(c){return bus&&bus.context===c?bus:bus=MixClans.bus(c,'music',window.VieSon?VieSon.sortie(c,2):c.destination)}
/* demandé d'avance : le fichier reste en mémoire, compressé */
function charge(nom){
 if(!actif()||!(nom in REPRISE))return Promise.resolve(null);
 let p=octets.get(nom);
 if(!p){p=fetch(DOS+nom+'.mp3?v='+V).then(r=>r.ok?r.arrayBuffer():Promise.reject()).catch(()=>{octets.delete(nom);return null});octets.set(nom,p)}
 return p}
function decode(nom){
 const c=moteur();if(!c)return Promise.resolve(null);
 let p=sons.get(nom);if(p&&p.c===c)return p;
 p=charge(nom).then(b=>b&&new Promise((ok,ko)=>c.decodeAudioData(b.slice(0),ok,ko))).catch(()=>null).then(s=>{if(!s)sons.delete(nom);p.pret=!!s;return s});
 p.c=c;sons.set(nom,p);
 for(const k of [...sons.keys()])if(sons.size>2&&k!==nom&&!(cur&&cur.nom===k))sons.delete(k);      /* deux morceaux décodés au plus */
 return p}
const prepare=nom=>{if(moteur())decode(nom);else charge(nom)};
const vise=()=>cur?cur.niv*(parle?VOIX:1):0;
const regle=(p,v,tau,t)=>{p.cancelScheduledValues(t);p.setTargetAtTime(v,t,tau)};
/* une lecture du morceau ; la suivante part sous le fondu de fin de celle-ci */
function lecture(m,t,de,fi){
 const s=m.c.createBufferSource(),g=m.c.createGain();s.buffer=m.son;s.connect(g);g.connect(m.g);
 g.gain.setValueAtTime(fi?0:1,t);if(fi)g.gain.linearRampToValueAtTime(1,t+fi);
 s.start(t,de);m.s.push(s);s.onended=()=>{m.s=m.s.filter(x=>x!==s);try{g.disconnect()}catch(e){}};
 m.fin=t+m.son.duration-de;departs++}
function tic(){
 const m=cur;if(!m){clearInterval(iv);iv=0;return}
 if(m.c.state==='running'&&m.c.currentTime>m.fin-FIN-1.5)lecture(m,Math.max(m.c.currentTime+.02,m.fin-FIN),REPRISE[m.nom],1.4)}
function coupe(m,ms){
 const t=m.c.currentTime;regle(m.g.gain,0,Math.max(.03,ms/4000),t);
 m.s.forEach(s=>{try{s.stop(t+ms/1000+.4)}catch(e){}});setTimeout(()=>{try{m.g.disconnect()}catch(e){}},ms+900)}
function lance(son,q){
 const c=moteur(),av=cur,t=c.currentTime+.02,m=cur={nom:q.nom,son,c,g:c.createGain(),niv:q.niv,s:[],fin:0,sursis:!tenu};
 m.g.gain.value=0;m.g.connect(sortie(c));
 regle(m.g.gain,vise(),av?.45:.06,t);                                /* seule, elle entre franchement ; après une autre, en fondu croisé */
 lecture(m,t,0,0);if(av)coupe(av,1800);if(!iv)iv=setInterval(tic,400);
 repli=false;fond(0);if(!tenu)relais()}
/* le morceau de la scène ; déjà en cours, il continue sans repartir du début */
function joue(nom,o){
 if(!B||!(nom in REPRISE))return;
 clearTimeout(tLib);clearTimeout(tSur);tenu=true;repli=false;dessous=0;const niv=NIV*(o&&o.niv||1);
 if(cur&&cur.nom===nom){voulu=null;cur.sursis=false;cur.niv=niv;regle(cur.g.gain,vise(),.3,cur.c.currentTime);return}
 voulu={nom,niv};essaie()}
function essaie(){
 const q=voulu,c=moteur();if(!q||!actif())return;                     /* musique coupée : rien n'est téléchargé ; repris si on la remet */
 if(!c){charge(q.nom);return}
 const p=decode(q.nom);
 if(!p.pret&&!cur&&tenu&&B.AU.dk){repli=true;fond(parle?.14:.4)}      /* pas encore arrivé (ligne lente) : la musique du jeu reste dessous, plus bas, au lieu d'un silence */
 p.then(s=>{
  if(voulu!==q||!actif())return;
  if(!s){voulu=null;if(cur){coupe(cur,1200);cur=null}if(tenu){repli=true;fond(parle?.14:.4)}return}      /* fichier absent : la musique du jeu reste, plus bas */
  if(c.state!=='running')return;                                    /* pas encore permis : reveil() reviendra */
  voulu=null;lance(s,q)})}
/* le moteur du son vient de se réveiller (premier appui, musique remise, retour sur l'onglet) */
const reveil=()=>{if(voulu)essaie()};
function voix(on){on=!!on;if(parle===on)return;parle=on;if(cur)regle(cur.g.gain,vise(),on?.09:.4,cur.c.currentTime);else if(repli)fond(on?.14:.4)}
/* part de la musique du jeu gardée pendant une scène (0 = elle se tait) */
function fond(x){if(!B||(B.AU.fond||0)===x)return;B.AU.fond=x;if(B.AU.bas)B.bas(1)}
function arrete(ms){const r=repli;dessous=0;tenu=parle=repli=false;voulu=null;clearTimeout(tSur);if(cur){coupe(cur,ms||1200);cur=null}if(r)fond(0)}
/* la scène est finie : sa musique tient jusqu'à ce que la suivante, ou celle du jeu, s'entende */
function relais(){
 dessous=0;tenu=parle=repli=false;voulu=null;clearTimeout(tSur);if(!cur)return;
 const m=cur;m.sursis=true;regle(m.g.gain,vise(),.4,m.c.currentTime);
 tSur=setTimeout(()=>{if(cur===m&&m.sursis)arrete(2200)},SURSIS)}
/* la musique du jeu s'entend de nouveau */
const relaye=()=>{if(cur&&cur.sursis)arrete(1700)};
/* v359 : coffre, étoile, grande victoire : ces moments n'avaient que leurs bruitages. Une musique les porte, sans jamais prendre la place d'une scène qui a la sienne.
   Le morceau n'est demandé qu'une fois la ligne libre (le film d'abord) ; d'ici là, et toujours en économie de données, celle du jeu reste dessous, plus bas. */
const sobre=()=>{const n=navigator.connection||{};return !!n.saveData||/2g$/.test(n.effectiveType||'')};
let jeton=0;
function sous(nom,libre){
 if(!B||!actif()||tenu&&!dessous)return;const o={niv:.62},va=()=>{joue(nom,o);dessous=jeton},k=++jeton;
 if((sons.get(nom)||{}).pret||cur&&cur.nom===nom)return va();
 clearTimeout(tLib);clearTimeout(tSur);tenu=true;repli=!cur;dessous=k;if(!cur)fond(.4);      /* un autre morceau joue encore (coffre, puis étoile) : il tient jusqu'au suivant, sans celui du jeu en plus */
 if(!sobre())Promise.resolve(libre).then(()=>{if(dessous===k)va()})}
const sousFin=()=>{if(dessous)relais()};
const avance=(nom,libre)=>{if(!sobre())Promise.resolve(libre).then(()=>{if(actif()&&!(sons.get(nom)||{}).pret)prepare(nom)})};
/* scène complète : prend la place de la musique du jeu, puis la rend. suite (ms) : une autre scène doit venir avant ce délai */
function scene(nom,o){if(!B)return;fond(0);B.bas(1);joue(nom,o)}
function fin(suite){
 if(!B)return;clearTimeout(tLib);relais();
 const rend=()=>{fond(0);B.bas(0)};if(suite)tLib=setTimeout(rend,suite);else rend()}
/* film de l'Histoire sans sa bande son (lu en images fixes, ou qui tarde à arriver) ; un morceau déjà reçu passe avant : la ligne est au film */
const duFilm=nom=>/^(boss|m-|mue|seigneurs)/.test(nom)?'guerre':/^(fin|epilogue)/.test(nom)?'lieur':/^(cine_09|cine_10|monde-9|monde-1|serment)/.test(nom)?'abime':'siege',la=n=>(sons.get(n)||{}).pret,
 recu=k=>la(k)?k:[...sons.keys()].reverse().find(n=>n!=='tresor'&&n!=='envol'&&la(n));
const film=(nom,attente)=>{
 const k=duFilm(nom),deja=la(k)?k:attente&&cur&&la(cur.nom)?cur.nom:recu(k);
 if(!deja&&attente&&!cur&&actif()&&B.AU.dk){clearTimeout(tLib);dessous=0;tenu=repli=true;fond(.4);return}      /* v358 : la vidéo arrive encore, la musique du jeu patiente avec elle */
 joue(deja||k,{niv:.8})};
window.MusCine={init(b){B=b},prepare,avance,sous,sousFin,dessous:()=>!!dessous,joue,film,scene,fin,relais,relaye,arrete,cede:()=>{if(cur&&cur.sursis)arrete(900)},voix,fond,reveil,HUMEUR,MOMENT,
 pourFilm:nom=>prepare(duFilm(nom)),prete:nom=>!!recu(duFilm(nom)),
 tient:()=>tenu,                                                     /* une scène a la main : la musique du jeu ne revient pas */
 etat:()=>cur?cur.nom+(parle?' (voix)':'')+(cur.sursis?' (relais)':''):voulu?'attend '+voulu.nom:'',departs:()=>departs};
})();
