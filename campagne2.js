/* Arène des Dragons — Campagne, suite : « Acte III — Les Échos du Voile » (étapes 61 à 90).
   Fichier à part, branché par essais/patch_campagne2.py (18 ancres dans index.html). Sans ce fichier, ou sans
   mobs_campagne.js (les monstres d'Antigravity), le jeu reste exactement comme avant : NSTAGE vaut 60.
   - 5 mondes de 6 étapes (table MONDES), les 25 monstres de mobs_campagne.js, décors peints déjà existants ;
   - l'étape 6 de chaque monde : un geôlier avec UNE règle annoncée à l'écran (table GEOLIERS) ;
   - les étapes sont fabriquées par Campagne2.etape(s), qui rend exactement la forme de stageDef(s) : les autres
     modules (butin, atelier, compte, quêtes…) continuent à lire stageDef(s) et NSTAGE sans rien savoir d'ici ;
   - ajouter un monde = ajouter une ligne à MONDES (+ son geôlier dans GEOLIERS) : rien d'autre à réécrire.
   Sauvegarde : aucune clé nouvelle (SV.stage monte jusqu'à 90 ; les scènes vues sont rangées par histoire.js).
   Duel en ligne / arène classée : aucune règle partagée n'est touchée (aucun modèle de R n'est modifié).
   TOUS LES CHIFFRES ET TOUS LES NOMS SONT À VALIDER PAR LE PROPRIÉTAIRE. */
(()=>{
'use strict';
/* ====================== RÉGLAGES (à valider par le propriétaire) ====================== */
const REG={
 mondes:5,                        // nombre de mondes de l'Acte III ouverts (1 à 5) ; NSTAGE = 60 + 6 × mondes
 plafond:90,                      // niveau maximum des ennemis (= niveau maximum des dragons)
 /* force des ennemis, un réglage par monde (11 à 15), mesurée par essais/campagne2/simu.py :
    hx / ax = PV / ATQ des ennemis normaux, nuées et champions ; ehL / ehB = PV du lieutenant (étape 3) et du geôlier (étape 6) ;
    axB = ATQ du geôlier (à la place de ax) */
 force:[{hx:1.76,ax:1.86,ehL:3.0,ehB:2.6,axB:1.35},{hx:1.7,ax:1.75,ehL:3.0,ehB:2.6},{hx:1.5,ax:1.5,ehL:2.8,ehB:2.4,axB:1.2},{hx:1.5,ax:1.5,ehL:2.8,ehB:1.8},{hx:1.45,ax:1.4,ehL:2.6,ehB:2.1}],
 /* poids de la règle de chaque geôlier dans l'indicateur « Phase la plus forte » de la fiche d'étape (1 = pas de poids) */
 danger:{capitaine:1,hydre:1.3,wendigo:1.15,seigneur:1.35,archonte:1.5},   // réglé sur les simulations (essais/campagne2/simu-corr-*.log)
 /* récompenses : mêmes formules que les étapes 1 à 60 depuis la v54 */
 or1:(s,geo)=>(geo?200:80)+40*s,                       // 1re victoire
 orR:(s,geo)=>Math.round((24+12*s)*(geo?1.6:1)),        // victoire rejouée (simulation : 60 %, réglage SIMOR du jeu)
 gemmes1:(geo,lieut)=>geo?40:lieut?12:5, gemmesR:geo=>geo?3:1,
 coffre:(s,geo,lieut)=>geo?(s===90?'legende':'or'):lieut?'argent':'bois',
 quete:{paliers:[66,72,78,84,90],perles:[130,140,150,160,200]},   // quête « Atteindre l'étape n »
 renfortsMax:5,                   // ennemis debout au plus quand un geôlier appelle des renforts
 capitaine:{brume:.5,premier:2,cycle:4,annonce:2,degats:.30,defUp:.5},
 hydre:{tetes:3,min:1,coupe:.15,repousse:2,atqTete:.15},
 wendigo:{faim:.12,faimAtq:.10,faimMax:3,premier:2,cycle:4,annonce:2,degats:.20},   // faimMax : la Faim n'augmente plus l'attaque au-delà de 3
 seigneur:{chaleur:.02,reforge:4},
 archonte:{premier:2,cycle:5,annonce:3,rupture:.20,degats:.45,voile:.5,faucheurs:2,jauge:-100}
};
/* ====================== LES MONDES (index de monde 10 à 14) ======================
   r : quel monstre joue quel rôle. N nuée · A attaquant · G gardien · S soutien · C contrôle · X champion · L lieutenant ·
   B geôlier (toujours le 1er de la dernière phase, garde = lettres qui suivent). */
const MO=id=>'mob_'+id;
const MONDES=[
 {nom:'Abysses noyées',env:'plage',el:'eau',sets:[8,5],geo:'capitaine',garde:'CC',
  r:{N:MO('noye_lanterne'),A:MO('pieuvre_encre'),G:MO('crabe_cuirasse'),S:MO('sirene_ecume'),C:MO('noye_lanterne'),X:MO('pieuvre_encre'),L:MO('crabe_cuirasse'),B:MO('capitaine_epave')},
  st:{t:'Chapitre 11 — Les Abysses noyées',
   i:'Le Pacte de Nihil est rompu, mais Abysmalis s’est réveillé au fond du Donjon et lâche ses lieutenants à la surface. Sur les côtes, la flotte morte de Thalassor remonte des profondeurs pour briser le ravitaillement de la Coalition.',
   q:'« L’Empereur de l’Abîme réclame la surface. Ce soir, l’océan vous avale. »',
   o:'Le Capitaine d’Épave se dissout en écume noire. Les dragons enchaînés dans sa cale rejoignent la Coalition — mais déjà la contagion d’Abysmalis remonte vers la jungle.',
   s:[['La grève des lanternes','Des lueurs vertes dansent sur l’eau. Ceux qui les portent marchent sous la mer depuis longtemps.',['Les porteurs de lanternes','La garde du récif']],
    ['La marée des noyés','La marée monte, et avec elle des dizaines de noyés. Ils sont faibles, mais ils sont nombreux.',['La première marée','La grande marée']],
    ['Le crabe du récif','Un crabe énorme garde le chemin de l’épave. Sa carapace est couverte de corail gris.',['Les sentinelles','Le Crabe Cuirassé']],
    ['L’encre dans l’eau','L’eau devient noire d’un coup. Ils frappent avant que tu y voies clair.',['Les tentacules']],
    ['Les trois épaves','Le chemin passe par trois épaves. Chacune a sa garde.',['La première épave','La deuxième épave','Le champion des abysses']],
    ['Le Capitaine d’Épave','Une cloche sonne sous l’eau. Un navire mort remonte, et son capitaine avec.',['Les porteurs de lanternes','Le Capitaine d’Épave']]]}},
 {nom:'Jungle toxique',env:'foret',el:'nature',sets:[2,10],geo:'hydre',garde:'SS',
  r:{N:MO('crapaud_venin'),A:MO('mante_ronce'),G:MO('treant_vase'),S:MO('myconide_spore'),C:MO('crapaud_venin'),X:MO('mante_ronce'),L:MO('treant_vase'),B:MO('hydre_marais')},
  st:{t:'Chapitre 12 — La Jungle toxique',
   i:'Mycora et Sylvanok déversent leur peste abyssale hors du Donjon pour couper les vivres de la Coalition. Au cœur de la jungle pourrie, une hydre de vase garde une couvée entière de dragonnets.',
   q:'« Coupe-m’en une. L’Abîme m’en rendra deux. »',
   o:'La dernière tête retombe dans la boue. Les dragonnets sauvés rallient le camp de Gaïa, tandis que le givre de Glaciaris envahit déjà les crêtes du Nord.',
   s:[['La vase qui bouge','Le sol respire. Des crapauds gros comme des chiens sortent de la boue.',['Les crapauds','Les gardiens de vase']],
    ['Le chœur des crapauds','Ils sont des dizaines, et chacun crache du poison.',['La première vague','Le chœur']],
    ['L’arbre qui marche','Un tréant pourri barre la route. Ses racines tiennent toute la jungle.',['Les rôdeurs','Le Tréant de Vase']],
    ['Les faux des ronces','Des mantes attendaient dans les ronces. Elles frappent les premières.',['Les mantes']],
    ['Le cercle des spores','Trois clairières, trois nuages de spores. Retiens ta respiration.',['Première clairière','Deuxième clairière','Le champion des ronces']],
    ['L’Hydre de la Vase','La vase gonfle. Trois cous se dressent, puis trois gueules.',['Les crapauds du nid','L’Hydre de la Vase']]]}},
 {nom:'Sanctuaire de givre',env:'glacier',el:'eau',sets:[1,3],geo:'wendigo',garde:'AA',etapes:{1:['NNNN','CNNS']},
  r:{N:MO('loup_givre'),A:MO('loup_givre'),G:MO('golem_givre'),S:MO('valkyrie_neige'),C:MO('chouette_polaire'),X:MO('golem_givre'),L:MO('valkyrie_neige'),B:MO('wendigo_glace')},
  st:{t:'Chapitre 13 — Le Sanctuaire de givre',
   i:'Au-dessus des Cimes, Glaciaris a réveillé un ancien sanctuaire pour geler l’arrière-garde des tribus du Nord. Une créature affamée y garde des dragons de glace prisonniers sous l’autel.',
   q:'« Le froid du Donjon ne s’arrête jamais… et ton sang a l’air si chaud. »',
   o:'Le Wendigo s’effondre en poussière de givre. Les dragons de glace libérés rejoignent la Coalition, alors que les cheminées du désert volcanique se rallument déjà au sud.',
   s:[['Les marches de glace','La meute t’a senti dès le premier pas. Les loups hurlent sur les marches.',['Les éclaireurs','La meute']],
    ['La meute entière','Tout le sanctuaire hurle. Les loups arrivent de partout.',['Les jeunes loups','La meute grise']],
    ['La chasseresse','Une chasseresse des Cimes garde le pont. Sa lance ne rate jamais.',['L’escorte','La Chasseresse des Cimes']],
    ['Le vol blanc','Des harfangs plongent de la tempête, sans un bruit.',['Les harfangs']],
    ['Les trois autels','Trois autels gelés. Chacun a un colosse pour le garder.',['Premier autel','Deuxième autel','Le champion du givre']],
    ['Le Wendigo des Cimes','Le vent tombe d’un coup. Dans le silence, quelque chose mâche.',['La meute du Wendigo','Le Wendigo des Cimes']]]}},
 {nom:'Désert de scories',env:'volcan',el:'feu',sets:[0,6],geo:'seigneur',garde:'GS',
  r:{N:MO('molosse_braise'),A:MO('scorpion_magma'),G:MO('automate_airain'),S:MO('forgeron_orque'),C:MO('forgeron_orque'),X:MO('scorpion_magma'),L:MO('forgeron_orque'),B:MO('seigneur_scorie')},
  st:{t:'Chapitre 14 — Le Désert de scories',
   i:'Vulkrag a envoyé son lieutenant de fonte rallumer les plaines d’Urgak avec des automates d’airain pour écraser les forgerons qui ont rejoint la Coalition.',
   q:'« Une forge d’Abysmalis ne s’éteint jamais. Elle attend son heure. »',
   o:'Le Seigneur de Scorie se fige comme une coulée morte. Les lignes au sol tiennent — mais déjà une citadelle noire dérive au-dessus des nuages pour frapper le QG par le ciel.',
   s:[['La plaine de cendres','Des molosses de braise courent sur les dunes noires.',['Les molosses','La patrouille']],
    ['La horde','La horde sort des cheminées. Elle brûle tout ce qu’elle touche.',['La première horde','La grande horde']],
    ['Le Maître-Fondeur','Il frappe l’enclume, et chaque coup fait trembler le désert.',['Les apprentis','Le Maître-Fondeur']],
    ['Les dards dans le sable','Des scorpions de magma attendaient sous le sable. Ils piquent les premiers.',['Les scorpions']],
    ['Les trois fourneaux','Trois fourneaux ouverts. Des automates en gardent l’entrée.',['Premier fourneau','Deuxième fourneau','Le champion de fonte']],
    ['Le Seigneur de Scorie','La grande forge rugit. Son seigneur sort du métal en fusion.',['La garde de la forge','Le Seigneur de Scorie']]]}},
 {nom:'Citadelle astrale',env:'cieux',el:'ombre',sets:[4,7],geo:'archonte',garde:'SG',
  r:{N:MO('oeil_abime'),A:MO('faucheur_voile'),G:MO('chevalier_neant'),S:MO('gargouille_astre'),C:MO('oeil_abime'),X:MO('faucheur_voile'),L:MO('chevalier_neant'),B:MO('archonte_nihil')},
  st:{t:'Chapitre 15 — La Citadelle astrale',
   i:'La contre-offensive ultime d’Abysmalis : une forteresse d’étoiles éteintes flotte au-dessus de la Citadelle des Dragons. L’Archonte de l’Abîme veut décapiter la Coalition avant qu’elle ne force le fond du Donjon.',
   q:'« Vous avez uni les cinq Clans… pour mieux tous les enterrer au même endroit ! »',
   o:'L’Archonte éclate en poussière d’éclipse et la surface respire enfin. La voie est ouverte : il ne reste qu’à descendre achever Abysmalis dans le Donjon et briser ses derniers Seigneurs !',
   s:[['Les marches d’étoiles','Des yeux flottent dans le noir et te regardent monter.',['Les yeux','La garde des marches']],
    ['La nuée d’yeux','Le ciel entier s’ouvre en yeux. Ils clignent tous ensemble.',['Les premiers yeux','La nuée']],
    ['Le chevalier creux','Un chevalier sans corps garde le pont. Son armure est vide, et pourtant elle frappe.',['L’escorte','Le Chevalier du Néant']],
    ['La moisson','Des faucheurs tombent des étoiles. Ils frappent les premiers.',['Les faucheurs']],
    ['Les trois portes','Trois portes d’étoiles. Chacune a ses gardes.',['Première porte','Deuxième porte','Le champion de la citadelle']],
    ['L’Archonte de l’Abîme','Au sommet, une étoile noire tourne lentement. L’Archonte ouvre les yeux.',['La garde de l’Archonte','L’Archonte de l’Abîme']]]}}
];
/* les 6 étapes d'un monde (le même modèle partout) ; un monde peut remplacer une étape par son champ `etapes` */
const MODELE=[['NNA','GAN'],['NNNNN','CNNNS'],['CAS','NLN'],['ANN'],['GAS','CNNA','XGS'],['NNA','B*']];
/* les geôliers : une règle chacun, en deux morceaux au plus, toujours annoncée */
const GEOLIERS={
 capitaine:{n:'Lanternes et Bordée',
  c:'Tant qu’un Noyé Porte-Lanterne est debout, le Capitaine prend 50 % de dégâts en moins. Tous les 4 tours, une Bordée frappe toute ton équipe.',
  d:`Brume : tant qu’au moins un Noyé Porte-Lanterne est debout, le Capitaine prend ${Math.round(REG.capitaine.brume*100)} % de dégâts en moins. Bordée : annoncée ${REG.capitaine.annonce} tours à l’avance, elle retire ${Math.round(REG.capitaine.degats*100)} % de leurs PV max à tous tes dragons (moitié avec DÉF+ ; la protection absorbe). Une Bordée tous les ${REG.capitaine.cycle} tours.`,
  conseil:'Éteins les lanternes d’abord, puis frappe le Capitaine. Garde une DÉF+ ou une protection pour la Bordée.'},
 hydre:{n:'Trois têtes',
  c:'Chaque tête la rend plus forte. Un gros coup coupe une tête ; si elle brûle, la tête ne repousse pas.',
  d:`L’Hydre a ${REG.hydre.tetes} têtes ; chaque tête au-delà de la première lui donne +${Math.round(REG.hydre.atqTete*100)} % d’attaque. Si elle perd ${Math.round(REG.hydre.coupe*100)} % de ses PV max entre deux de ses tours, une tête tombe. ${REG.hydre.repousse} de ses tours plus tard, la tête repousse… sauf si l’Hydre a BRÛLURE à ce moment-là : le feu cautérise.`,
  conseil:'Un gros coup pour couper une tête, puis brûle-la pour qu’elle ne repousse pas. Le feu bat la nature.'},
 wendigo:{n:'La Faim et le Blizzard',
  c:'Quand un de tes dragons tombe, le Wendigo se soigne et devient plus fort. Son Blizzard étourdit ceux qui ne sont pas protégés.',
  d:`Faim : chaque fois qu’un de tes dragons tombe, le Wendigo récupère ${Math.round(REG.wendigo.faim*100)} % de ses PV max et gagne +${Math.round(REG.wendigo.faimAtq*100)} % d’attaque (${REG.wendigo.faimMax} fois au plus). Blizzard : annoncé ${REG.wendigo.annonce} tours à l’avance, ${Math.round(REG.wendigo.degats*100)} % de leurs PV max à tous tes dragons, et ÉTOURDI pour ceux qui n’ont ni DÉF+ ni protection. Un Blizzard tous les ${REG.wendigo.cycle} tours.`,
  conseil:'Ne laisse tomber personne. Pose DÉF+ ou une protection juste avant le Blizzard.'},
 seigneur:{n:'La forge s’emballe',
  c:'La chaleur monte à chacun de ses tours et brûle toute ton équipe. Abattre un Automate d’Airain la fait retomber à zéro.',
  d:`Chaleur : à chaque tour du Seigneur, la chaleur monte d’un cran, puis chacun de tes dragons perd ${Math.round(REG.seigneur.chaleur*100)} % de ses PV max par cran. Soupape : abattre un Automate d’Airain fait retomber la chaleur à 0. Tant que le Maître-Fondeur est debout, il reforge un Automate tous les ${REG.seigneur.reforge} de ses tours.`,
  conseil:'Abats le Fondeur d’abord, puis garde un Automate pour le casser quand la chaleur devient dangereuse.'},
 archonte:{n:'Singularité',
  c:'Il annonce une Singularité 3 tours avant. Inflige-lui 20 % de ses PV pendant le compte à rebours pour la briser.',
  d:`Singularité : annoncée ${REG.archonte.annonce} tours à l’avance. Inflige-lui ${Math.round(REG.archonte.rupture*100)} % de ses PV max pendant le compte à rebours : il perd son tour et prend DÉF−. Sinon : ${Math.round(REG.archonte.degats*100)} % de leurs PV max à tous tes dragons et ATQ−. Une Singularité tous les ${REG.archonte.cycle} tours. La Brume Noire se lève : sous ${Math.round(REG.archonte.voile*100)} % de ses PV, ${REG.archonte.faucheurs} Faucheurs de la Brume arrivent.`,
  conseil:'Pendant le compte à rebours, tout le monde frappe l’Archonte. Garde tes ultimes pour ce moment.'}
};
const ACTE={t:'Acte III — La Marée d’Abysmalis',
 txt:'Nihil est libéré, lucide et vidé. Mais Abysmalis a aspiré l’énergie du pacte brisé et s’est pleinement éveillé. Il n’a plus besoin de personne et déverse ses lieutenants sur le monde. Le fer noir fondu à Urgak a coulé partout : dans la mer, dans les marais, sous la neige. Là où il refroidit naissent des bêtes qui n’ont jamais été vivantes. Chaque geôlier garde des dragons enchaînés. Le Lieur repart, avec un fragment de fer noir qui chauffe quand un geôlier est proche.'};

/* ====================== mise en place ====================== */
const S0=60,NM=Math.max(0,Math.min(MONDES.length,REG.mondes|0));
const IDS=[...new Set(MONDES.slice(0,NM).flatMap(m=>Object.values(m.r)))];
const MOBS=()=>window.MobsCampagne&&window.MobsCampagne.BY_ID;
const PRET=!!(MOBS()&&IDS.length&&IDS.every(id=>MOBS()[id]));
if(!PRET&&MOBS())try{console.warn('Campagne2 : il manque des monstres dans mobs_campagne.js, les étapes 61 à 90 sont coupées :',IDS.filter(id=>!MOBS()[id]).join(' '))}catch(e){}
let NB=PRET?6*NM:0;                                    // étapes ajoutées (lu par index.html : NSTAGE = 60 + NB) ; retombe à 0 si init échoue
let B=null;const C={};const J=n=>B(n),F=n=>C[n]||(C[n]=B(n));
const M=w=>MONDES[w-10];                               // w = index de monde du jeu (10 à 14)
const prog=s=>{const k=s-S0-1;return{w:10+Math.floor(k/6),i:k%6,j:Math.floor(k/6)}};
const mul=j=>{const f=REG.force[Math.min(j,REG.force.length-1)];return{hx:f.hx,ax:f.ax,ehL:f.ehL,ehB:f.ehB,axB:f.axB||f.ax}};
/* l'Acte III n'a pas pu être mis en place : on retire tout ce qui a été ajouté et le jeu reprend ses 60 étapes
   (NSTAGE est une variable « let » depuis le patch : on la remet à 60 ; sans le patch, rien à faire) */
function abandon(T,e){
 if(e)console.warn('Campagne2 (init) :',e);
 T.forEach(([a,n])=>{try{if(a&&a.length>n)a.length=n}catch(x){}});
 NB=0;INIT=-1;try{B('NSTAGE=60')}catch(x){}
}
function init(ev){
 B=ev;if(!NB)return;
 const T=[];
 try{
  const W=J('WORLDS'),ST=J('STORY'),WEL=J('WEL'),CRE=J('CRE'),ELI=J('ELI'),WS=J('WSET'),GHB=J('GHB'),GAX=J('GAX');
  [W,ST,WEL,CRE,ELI,WS,GHB,GAX].forEach(a=>T.push([a,a.length]));
  if(W.length!==S0/6||ST.length!==S0/6)return abandon(T);   // tables inattendues : on n'ajoute rien, le jeu garde ses 60 étapes
  MONDES.slice(0,NM).forEach(m=>{
   W.push([m.env,m.nom,m.r.B]);WEL.push(m.el);WS.push(m.sets.slice());GHB.push(7);GAX.push(2);
   CRE.push([m.r.N,m.r.A,m.r.G,m.r.S,m.r.C].filter((x,k,a)=>a.indexOf(x)===k));ELI.push([m.r.L,m.r.G]);
   ST.push({t:m.st.t,i:m.st.i,q:m.st.q,o:m.st.o,s:m.st.s.map(x=>[x[0],x[1],x[2].slice()])});
  });
  const q=J('QS').find(x=>x[0]==='stage');
  if(q){T.push([q[2],q[2].length],[q[3],q[3].length])}
  if(q&&!q[2].includes(REG.quete.paliers[0]))REG.quete.paliers.forEach((p,k)=>{if(p<=S0+NB){q[2].push(p);q[3].push(REG.quete.perles[k])}});
  INIT=1;
 }catch(e){return abandon(T,e)}
 histoire();
}
let INIT=0;
/* ====================== une étape (même forme que stageDef) ====================== */
function etape(s){
 s=Math.max(S0+1,Math.min(S0+NB,s|0));
 const {w,i,j}=prog(s),m=M(w),k=mul(j),geo=i===5,lieut=i===2,P=m.etapes&&m.etapes[i]||MODELE[i],st=m.st.s[i],g=GEOLIERS[m.geo];
 const lv=Math.min(REG.plafond,s),lvB=Math.min(REG.plafond,s+1);
 const unite=(ch,n,wv)=>{
  const id=m.r[ch]||m.r.A,x={id,l:lv,k:wv*10+n+1,hx:k.hx,ax:k.ax};
  if(ch==='N')x.mn=1;if(ch==='X'){x.ch=1;x.ut='Champion'}
  if(ch==='L'){x.boss=true;x.eh=k.ehL;x.l=lvB;x.ut='Lieutenant'}
  if(ch==='B'){x.boss=true;x.eh=k.ehB;x.ax=k.axB;x.l=lvB;x.ut='Geôlier';x.geo=m.geo;x.k=99}
  x.pf=forcePh(x,m);return x};
 const waves=P.map((str,wv)=>[...str.replace('*',m.garde)].map((ch,n)=>unite(ch,n,wv)));
 const lw=waves[waves.length-1];
 return{s,w,i,boss:lieut,giant:geo,amb:i===3,lvl:lv,waves,ids:lw.map(x=>x.id),env:m.env,title:st[0],text:st[1],caps:st[2].slice(),
  quote:geo?m.st.q:'',acte3:1,regle:geo?{n:g.n,c:g.c,d:g.d}:null,conseil:geo?g.conseil:'',
  first:{gold:REG.or1(s,geo),gems:REG.gemmes1(geo,lieut),chest:REG.coffre(s,geo,lieut)},again:{gold:REG.orR(s,geo),gems:REG.gemmesR(geo)}};
}
/* encadré de la fiche d'étape (étape de geôlier) */
const esc=x=>String(x==null?'':x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function regleBox(d){
 if(!d||!d.regle)return'';style();
 return`<div class="c2regle"><b>Règle du geôlier · ${esc(d.regle.n)}</b><span>${esc(d.regle.c)}</span><details><summary>Détails et conseil</summary><p>${esc(d.regle.d)}</p><p><b>Conseil :</b> ${esc(d.conseil)}</p></details></div>`;
}
const acte=w=>w>=15&&NB?'Acte IV · Le Jugement des Seigneurs':w>=10&&NB?'Acte III · La Marée d’Abysmalis':'';
/* les monstres posent des effets que le jeu ne connaît pas : on les traduit sans créer d'effet nouveau */
function effMob(t,k,n){
 if(!B||!t||t.dead)return;
 try{
  if(k==='atkDown')return F('addEff')(t,'offDown',n||2);
  if(k==='blind'){F('addEff')(t,'offDown',n||1);F('pop')(t,'AVEUGLÉ','debuff');return}
  if(k==='spdDown'){F('tm')(t,-25,true);F('pop')(t,'RALENTI','debuff');return}
 }catch(e){console.warn('Campagne2 (effet) :',e)}
}

/* ====================== le combat ====================== */
const evt=(G,k)=>{if(G&&G.c2)G.c2.ev[k]=(G.c2.ev[k]||0)+1},has=(u,k)=>u.eff.some(e=>e.k===k),Nn=u=>F('N')(u),log=h=>F('log')(h),pop=(u,t,c)=>F('pop')(u,t,c),foes=u=>F('foes')(u);
const vivants=(G,id)=>G.units.filter(x=>x.team===1&&!x.dead&&x.tpl.id===id);
const ban=(t,sub)=>{if(J('V'))F('banner')(t,1,sub)};
const cg=()=>{const G=J('G');return G&&G.c2&&G.mode==='solo'&&!G.kind?G:null};
const geoU=G=>G.units.find(x=>x.team===1&&!x.dead&&x.geo);
function depart(G){
 if(!G||G.mode!=='solo'||G.kind||!NB||!(G.stage>S0))return;
 G.c2={s:G.stage,nk:0,morts:{},vq:0,annonce:0,ev:{}};
 G.units.forEach(u=>{if(u.team===1)marque(G,u)});
}
/* relie une unité ennemie à son entrée de phase (étiquette, geôlier) */
function marque(G,u){
 if(u.c2t)return;u.c2t=1;
 const wv=(G.waves&&G.waves[G.wave||0])||[],e=wv.find(x=>'1-'+x.id+(x.k!=null?'-'+x.k:'')===u.uid);
 if(e){if(e.ut)u.ut=e.ut;if(e.geo)u.geo=e.geo}
 if(u.geo)prepGeo(G,u);
}
function prepGeo(G,u){
 const R=G.c2;R.geo=u.geo;u.c2T=0;u.c2C=0;u.c2Fac=1;
 if(u.geo==='capitaine'){
  const t=Object.create(u.tpl),d0=u.tpl.def;Object.defineProperty(t,'def',{configurable:true,get:()=>brume(J('G'))?(100+d0)/(1-REG.capitaine.brume)-100:d0});u.tpl=t;
 }
 if(u.geo==='hydre'){u.c2Tetes=REG.hydre.tetes;u.c2Cut=[];u.c2H0=u.hp+u.sh;atqHydre(u)}
 if(u.geo==='wendigo'){u.c2Faim=0}
 if(u.geo==='seigneur'){R.chaleur=0}
 if(u.geo==='archonte'){u.c2Voile=0}
 const g=GEOLIERS[u.geo],gg=J('G');
 log(`<b>Règle du geôlier · ${g.n}</b> — ${g.c}`);
 if(J('V'))setTimeout(()=>{if(J('G')===gg&&!gg.over)F('banner')(g.n,1,'Règle du geôlier')},2300);
 R.annonce=1;
}
/* poids d'une unité dans « Phase la plus forte » (fiche d'étape) : le jeu ne compte ni hx / ax / eh ni la règle du geôlier */
function forcePh(x,m){
 const base=x.boss?2*Math.sqrt((x.eh||2.6)/2.6):x.ch?1.4:x.mn?.55:1;
 return +(base*Math.sqrt((x.hx||1)*(x.ax||1))*(x.geo?(REG.danger[x.geo]||1):1)).toFixed(3);
}
const brume=G=>!!(G&&G.c2&&G.c2.geo==='capitaine'&&vivants(G,MO('noye_lanterne')).length);
/* l'attaque change par rapport (jamais recalculée depuis le départ) : un vol d'attaque ou un malus durable d'un autre module reste acquis */
function facteur(u,f){u.atk*=f/(u.c2Fac||1);u.c2Fac=f}
function atqHydre(u){facteur(u,1+REG.hydre.atqTete*Math.max(0,u.c2Tetes-1))}
/* place libre pour un renfort (comme dans la Caverne) ; un mort qui occupe la place est retiré */
function placeLibre(G){
 const occ=new Set(G.units.filter(x=>x.team===1&&!x.dead).map(x=>x.slot));
 const s=[3,4,0,2,1].find(k=>!occ.has(k));if(s==null)return null;
 G.units.filter(x=>x.team===1&&x.dead&&x.slot===s).forEach(x=>{if(x.m)F('rm')(x.m.outer);G.units.splice(G.units.indexOf(x),1)});
 return s;
}
function renfort(G,id){
 if(G.units.filter(x=>x.team===1&&!x.dead).length>=REG.renfortsMax)return null;
 const sl=placeLibre(G);if(sl==null)return null;
 const {j}=prog(G.c2.s),k=mul(j),x={id,l:Math.min(REG.plafond,G.c2.s),k:800+(++G.c2.nk),hx:k.hx,ax:k.ax};
 const u=F('mkUnit')(x,1,sl);u.tm=30;u.c2t=1;G.units.push(u);
 if(J('V')){u.m=F('buildChar')(u);F('waveIntro')([u])}
 pop(u,'RENFORT','info');return u;
}
/* un tour d'annonce (pas d'attaque) : bulle, bannière, puis fin du tour */
function tourAnnonce(u,txt,titre,sous){
 pop(u,txt,'debuff');ban(titre,sous);
 if(J('V')&&u.m){try{F('ringFx')(F('upos')(u),'#ff8a2a',5,800);F('burstAt')(F('wp')(u,1.8),'#ffb347',16,1)}catch(e){}}
 F('sfx')('buff');F('render')();F('later')(()=>F('endTurn')(u),1100);return true;
}
/* un tour de grosse attaque de zone (Bordée, Blizzard, Singularité) */
function tourFrappe(u,titre,sous,fn,col){
 if(J('V')){try{F('shake')(800);F('flash')((col||'#ff6a1a')+'55')}catch(e){}}
 ban(titre,sous);F('sfx')('crit');fn();F('render')();F('later')(()=>F('endTurn')(u),1200);return true;
}
const coupe=(x,p,src,demi)=>F('dmg')(x,Math.max(1,Math.round(x.max*p*(demi&&has(x,'defUp')?REG.capitaine.defUp:1))),false,src);
/* surveille les règles (après chaque affichage et au début de chaque tour ennemi) */
function veille(){
 const G=cg();if(!G||G.over)return;const R=G.c2;let ch=0;
 G.units.forEach(u=>{if(u.team===1&&!u.c2t){marque(G,u);ch=1}});
 const g=geoU(G);
 /* morts : Faim du Wendigo, soupape du Seigneur */
 G.units.forEach(x=>{if(!x.dead||R.morts[x.uid])return;R.morts[x.uid]=1;
  if(x.team===0&&g&&g.geo==='wendigo'){g.c2Faim++;evt(G,'faim');F('heal')(g,REG.wendigo.faim);facteur(g,1+REG.wendigo.faimAtq*Math.min(g.c2Faim,REG.wendigo.faimMax));pop(g,'FAIM '+g.c2Faim,'debuff');
   log(`<b>Faim :</b> ${Nn(g)} se nourrit de la chute de ${Nn(x)} : +${Math.round(REG.wendigo.faim*100)} % de PV, attaque augmentée.`);ban('Le Wendigo se nourrit','Faim '+g.c2Faim);ch=1}
  if(x.team===1&&x.tpl.id===MO('automate_airain')&&R.geo==='seigneur'&&(R.chaleur|0)>0){R.chaleur=0;evt(G,'soupape');log('<b>Soupape !</b> L’Automate abattu libère la vapeur : la chaleur retombe à 0.');ban('Soupape','La chaleur retombe à 0');ch=1}
 });
 if(g&&g.geo==='hydre'){
  const d=g.c2H0-(g.hp+g.sh);
  if(g.c2Tetes>REG.hydre.min&&d>=g.max*REG.hydre.coupe){g.c2Tetes--;evt(G,'tete');g.c2Cut.push(g.c2T);g.c2H0=g.hp+g.sh;atqHydre(g);pop(g,'TÊTE COUPÉE','debuff');
   log(`<b>Une tête tombe !</b> ${Nn(g)} n’a plus que ${g.c2Tetes} tête${g.c2Tetes>1?'s':''}. Elle repoussera dans ${REG.hydre.repousse} de ses tours, sauf si l’Hydre brûle.`);ban('Une tête tombe !',`Plus que ${g.c2Tetes} · brûle-la pour qu’elle ne repousse pas`);F('sfx')('crit');ch=1}
 }
 if(g&&g.geo==='archonte'){
  if(g.c2C>0){const d=g.c2H0-(g.hp+g.sh);if(d>=g.max*REG.archonte.rupture){g.c2C=0;R.brises=(R.brises|0)+1;evt(G,'brisee');F('tm')(g,REG.archonte.jauge,true);F('addEff')(g,'defDown',2);pop(g,'SINGULARITÉ BRISÉE','debuff');
   log(`<b>Singularité brisée !</b> ${Nn(g)} perd son tour et prend DÉF−.`);ban('Singularité brisée !','Il perd son tour');F('sfx')('crit');if(J('V')){try{F('flash')();F('shake')(500)}catch(e){}}ch=1}}
  if(!g.c2Voile&&g.hp<g.max*REG.archonte.voile){g.c2Voile=1;evt(G,'voile');let n=0;for(let k=0;k<REG.archonte.faucheurs;k++)if(renfort(G,MO('faucheur_voile')))n++;
   log(`<b>La Brume Noire se lève !</b> ${n} Faucheur${n>1?'s':''} de la Brume arrive${n>1?'nt':''}.`);ban('La Brume Noire se lève',n?`${n} Faucheurs de la Brume`:'');F('sfx')('debuff');ch=1}
 }
 if(ch)F('render')();
}
/* décision des ennemis ; vrai = le tour est pris en charge */
function ia(u){
 const G=cg();if(!G||G.over||u.team!==1)return false;
 veille();if(u.dead)return false;
 const R=G.c2,id=u.tpl.id;
 if(R.geo==='seigneur'&&id===MO('forgeron_orque')){u.c2F=(u.c2F|0)+1;
  if(u.c2F%REG.seigneur.reforge===0&&!vivants(G,MO('automate_airain')).length){const a=renfort(G,MO('automate_airain'));
   if(a){evt(G,'reforge');log(`${Nn(u)} reforge un <b>Automate d’Airain</b>.`);return tourAnnonce(u,'REFORGE','Un Automate est reforgé','Abats-le pour faire retomber la chaleur')}}
  return false}
 if(!u.geo)return false;
 u.c2T++;
 if(u.geo==='capitaine'||u.geo==='wendigo'||u.geo==='archonte'){
  const P=REG[u.geo];
  if(u.c2C>0){u.c2C--;
   if(u.c2C===0){
    evt(G,u.geo==='capitaine'?'bordee':u.geo==='wendigo'?'blizzard':'singularite');
    if(u.geo==='capitaine')return tourFrappe(u,'Bordée !','Les canons de l’épave tirent',()=>{log(`<b>Bordée !</b> Les canons de ${Nn(u)} frappent toute ton équipe.`);foes(u).forEach(x=>coupe(x,P.degats,'bordée',1))},'#ffb347');
    if(u.geo==='wendigo')return tourFrappe(u,'Blizzard !','Le froid fige ceux qui ne sont pas protégés',()=>{log(`<b>Blizzard !</b> ${Nn(u)} déchaîne le froid sur toute ton équipe.`);foes(u).forEach(x=>{const pr=has(x,'defUp')||x.sh>0;coupe(x,P.degats,'blizzard');if(!pr&&!x.dead)F('addEff')(x,'stun',1)})},'#9fe6ff');
    return tourFrappe(u,'Singularité','L’étoile noire s’effondre sur ton équipe',()=>{log(`<b>Singularité !</b> ${Nn(u)} écrase toute ton équipe.`);foes(u).forEach(x=>{coupe(x,P.degats,'singularité');if(!x.dead)F('addEff')(x,'offDown',2)})},'#c22eff');
   }
   const nm={capitaine:'Bordée',wendigo:'Blizzard',archonte:'Singularité'}[u.geo];
   log(`${Nn(u)} prépare sa <b>${nm}</b> : ${u.c2C===1?'elle part au prochain tour !':'dans '+u.c2C+' tours.'}`);pop(u,nm.toUpperCase()+' '+u.c2C,'debuff');
   return false}
  if(u.c2T>=P.premier&&(u.c2T-P.premier)%P.cycle===0){
   u.c2C=P.annonce;u.c2H0=u.hp+u.sh;evt(G,'annonce');
   const nm={capitaine:'Bordée',wendigo:'Blizzard',archonte:'Singularité'}[u.geo],
    sous={capitaine:`Dans ${P.annonce} tours · DÉF+ ou protection`,wendigo:`Dans ${P.annonce} tours · DÉF+ ou protection`,archonte:`Dans ${P.annonce} tours · inflige-lui ${Math.round(P.rupture*100)} % de ses PV`}[u.geo];
   log(`${Nn(u)} annonce une <b>${nm}</b> dans ${P.annonce} tours.${u.geo==='archonte'?` Inflige-lui ${Math.round(P.rupture*100)} % de ses PV pour la briser.`:' Pose DÉF+ ou une protection.'}`);
   return tourAnnonce(u,nm.toUpperCase()+' '+P.annonce,nm+' annoncée',sous)}
  return false}
 if(u.geo==='hydre'){
  const H=REG.hydre,rest=[];
  u.c2Cut.forEach(t=>{if(u.c2T-t>=H.repousse){if(has(u,'burn')){evt(G,'cauterise');log(`<b>Le feu cautérise !</b> Une tête de ${Nn(u)} ne repoussera pas.`);pop(u,'CAUTÉRISÉE','buff');ban('Le feu cautérise','La tête ne repoussera pas')}
   else{evt(G,'repousse');u.c2Tetes=Math.min(H.tetes,u.c2Tetes+1);log(`<b>Une tête repousse !</b> ${Nn(u)} a de nouveau ${u.c2Tetes} têtes.`);pop(u,'REPOUSSE','debuff');ban('Une tête repousse',u.c2Tetes+' têtes')}}else rest.push(t)});
  u.c2Cut=rest;atqHydre(u);u.c2H0=u.hp+u.sh;return false}
 if(u.geo==='seigneur'){
  R.chaleur=(R.chaleur|0)+1;R.chMax=Math.max(R.chMax|0,R.chaleur);const p=REG.seigneur.chaleur*R.chaleur;
  log(`<b>Chaleur ${R.chaleur} :</b> la forge brûle toute ton équipe (${Math.round(p*100)} % de leurs PV max).`);pop(u,'CHALEUR '+R.chaleur,'debuff');
  foes(u).forEach(x=>coupe(x,p,'chaleur'));if(R.chaleur>=4)ban('Chaleur '+R.chaleur,'Abats un Automate pour la faire retomber');
  if(!foes(u).length){F('render')();F('later')(()=>F('endTurn')(u),600);return true}
  return false}
 return false;
}
/* pastilles sur les fiches de vie (10 caractères au plus sur téléphone) */
function marques(u){
 const G=cg();if(!G||u.dead||u.team!==1)return'';
 if(!G.c2.vq&&!G.over){G.c2.vq=1;setTimeout(()=>{const g=J('G');if(g&&g.c2){g.c2.vq=0;veille()}},0)}
 const sh=F('SHORT')(),ch=(t,c,ti)=>`<span class="ef ${c} c2-m" title="${esc(ti||'')}">${t}</span>`,R=G.c2,id=u.tpl.id;
 let h='';
 if(u.ut&&!u.geo&&u.ut!=='Champion')h+=ch(u.ut==='Lieutenant'?(sh?'LIEUT.':'LIEUTENANT'):u.ut,'info');
 if(R.geo==='capitaine'&&id===MO('noye_lanterne'))h+=ch('LANTERNE','buff','Tant qu’elle brille, le Capitaine prend moins de dégâts');
 if(R.geo==='seigneur'&&id===MO('automate_airain'))h+=ch('SOUPAPE','debuff c2-ok','Abats-le : la chaleur retombe à 0');
 if(R.geo==='seigneur'&&id===MO('forgeron_orque')){const k=REG.seigneur.reforge-((u.c2F|0)%REG.seigneur.reforge);h+=ch(sh?`FORGE ${k}`:`REFORGE DANS ${k}`,k===1?'debuff c2-urg':'debuff','Il reforge un Automate')}
 if(!u.geo)return h;
 h+=ch(sh?'GEÔLIER':'GEÔLIER','info');
 const cd=(nm,cn)=>{if(u.c2C>0)return ch(sh?`${cn} ${u.c2C}`:`${nm} DANS ${u.c2C}`,u.c2C===1?'debuff c2-urg':'debuff');return''};
 if(u.geo==='capitaine'){h+=brume(G)?ch(sh?'BRUME':'BRUME −50%','buff','Abats les Noyés Porte-Lanterne'):ch(sh?'SANS BRUME':'BRUME LEVÉE','debuff c2-ok');h+=cd('BORDÉE','BORDÉE')}
 if(u.geo==='wendigo'){if(u.c2Faim)h+=ch(`FAIM ${u.c2Faim}`,'debuff');h+=cd('BLIZZARD','BLIZZ.')}
 if(u.geo==='hydre'){h+=ch(`TÊTES ${u.c2Tetes}`,u.c2Tetes>1?'debuff':'debuff c2-ok','Chaque tête au-delà de la première : +15 % d’attaque');
  if(u.c2Cut.length&&!sh)h+=ch(has(u,'burn')?'BRÛLE : PAS DE REPOUSSE':'REPOUSSE BIENTÔT',has(u,'burn')?'debuff c2-ok':'debuff c2-urg')}
 if(u.geo==='seigneur')h+=ch(`CHALEUR ${R.chaleur|0}`,(R.chaleur|0)>=4?'debuff c2-urg':'debuff');
 if(u.geo==='archonte'&&u.c2C>0){const p=Math.min(100,Math.round(Math.max(0,u.c2H0-(u.hp+u.sh))/u.max*100)),r=Math.round(REG.archonte.rupture*100);
  h+=ch(sh?`SING. ${u.c2C}`:`SINGULARITÉ ${u.c2C} · ${p}/${r}%`,u.c2C===1?'debuff c2-urg':'debuff','Inflige-lui assez de dégâts pour la briser')}
 return h;
}

/* ====================== histoire : scènes et pages des Chroniques ====================== */
let HIS=0;
function histoire(){
 if(HIS||!NB||!window.Histoire||!Histoire.ajouter)return;HIS=1;
 const scenes={},pages=[{id:'acte3',titre:ACTE.t,texte:ACTE.txt,debloque:'scene:c2-monde-10'}];
 MONDES.slice(0,NM).forEach((m,j)=>{
  const w=10+j,ch=m.st.t.split(/\s+—\s+/),g=GEOLIERS[m.geo],boss=m.r.B,act=[m.r.N,m.r.A,m.r.G];
  scenes['c2-monde-'+w]={titre:m.st.t,musique:'menu',plans:[
   {t:'carte',titre:ch[1]||m.st.t,sous:'Acte III · '+ch[0],ms:2900,son:'swipe'},
   {t:'3d',decor:m.env,cam:'travelling',zoom:.72,acteurs:act.map((id,k)=>({id,x:(k-1)*3.6,z:k===1?-1.6:.6,jeu:k===1?'rugit':''})),face:'cam',texte:m.st.s[0][1]},
   {t:'3d',decor:m.env,cam:'approche',acteurs:[{id:boss,x:0,z:-7,taille:1.6,jeu:'gris'}],face:'cam',texte:m.st.i.split('. ').slice(-1)[0],son:'debuff'}]};
  scenes['c2-boss-'+w]={titre:'Avant le combat : '+g.n,musique:'boss',plans:[
   {t:'3d',decor:m.env,cam:'contre',zoom:1.4,haut:1.3,acteurs:[{id:boss,x:0,z:-5,taille:1.7,jeu:'entre rugit'}],face:'cam',texte:m.st.q,son:'ult:'+m.el},
   {t:'carte',titre:'Règle du geôlier : '+g.n,sous:g.c,ms:3600,son:'debuff'},
   {t:'carte',titre:'Combat !',sous:m.st.s[5][0]+' · étape '+(S0+6*j+6),ms:1700,son:'crit'}]};
  scenes['c2-fin-'+w]={titre:'Après le combat : '+m.st.s[5][0],musique:'menu',plans:[
   {t:'3d',decor:m.env,cam:'orbite',acteurs:[{id:boss,x:0,z:-4,taille:1.6,jeu:'tombe'}],face:'aucun',texte:m.st.o,son:'cast:lumiere'},
   {t:'carte',titre:'Les captifs sont libres',sous:j<NM-1?'L’éclat de fer noir te montre le chemin : '+MONDES[j+1].nom+'.':'L’Acte III se termine. La Marée se retire… pour l’instant.',ms:2800,son:'win'}]};
  pages.push({id:'c2-'+w,titre:m.st.t,texte:m.st.i+' '+m.st.o,debloque:'etape:'+(S0+6*j+6)});
 });
 try{Histoire.ajouter({scenes,pages})}catch(e){console.warn('Campagne2 (histoire) :',e)}
 /* Chroniques : sous-titre des scènes de l'Acte III et pages de l'Acte III rangées APRÈS le chapitre 10 */
 try{if(Histoire.vue&&!Histoire.vue.c2){const o=Histoire.vue,f=function(){const h=o.apply(this,arguments);try{return retouche(h)}catch(e){return h}};f.c2=1;Histoire.vue=f}}catch(e){}
}
const SOUS={};
function sousTitre(id){
 if(SOUS[id]!=null)return SOUS[id];const m=/^c2-(monde|boss|fin)-(\d+)$/.exec(id);if(!m)return'';
 const j=+m[2]-10,mo=MONDES[j];if(!mo)return'';
 return SOUS[id]=m[1]==='monde'?'Acte III · '+mo.nom:'Acte III · Chapitre '+(+m[2]+1);
}
function retouche(h){
 if(typeof h!=='string')return h;
 h=h.replace(/<small>((?: · (?:vue|nouvelle))?)<\/small><\/span><button([^>]*?)data-x="his:voir:(c2-(?:monde|boss|fin)-\d+)"/g,(t,v,b,id)=>`<small>${esc(sousTitre(id))}${v}</small></span><button${b}data-x="his:voir:${id}"`);
 if(h.indexOf('class="hs-pages"')<0)return h;
 const T=[ACTE.t,...MONDES.slice(0,NM).map(m=>m.st.t),...J('STORY').slice(10+NM).map(x=>x.t)].map(esc),pris=[];
 T.forEach(t=>{const q=t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),re=new RegExp(`<details class="hs-page"><summary>${q}</summary>[\\s\\S]*?</details>|<div class="hs-page lock"><b>${q}</b><small>[\\s\\S]*?</small></div>`);
  h=h.replace(re,x=>{pris.push(x);return''})});
 if(!pris.length)return h;
 const re=/<details class="hs-page">[\s\S]*?<\/details>|<div class="hs-page lock">[\s\S]*?<\/div>/g;let fin=-1,m;
 while((m=re.exec(h)))fin=m.index+m[0].length;
 if(fin<0){const k=h.indexOf('class="hs-pages">');fin=k+'class="hs-pages">'.length}
 return h.slice(0,fin)+pris.join('')+h.slice(fin);
}
/* une scène de l'Acte III atteinte devient visible dans les Chroniques, même si les scènes sont coupées
   ou si le combat a été lancé en Auto (valeur 2 = « ouverte, pas encore vue », comme le fait histoire.js) */
function debloque(){
 try{
  if(!window.Histoire||!Histoire._etat)return;const h=Histoire._etat();if(!h||!h.v)return;
  const SV=J('SV'),st=SV.stage|0;let ch=0;
  for(let j=0;j<NM;j++){const w=10+j;
   [['c2-monde-'+w,S0+6*j],['c2-boss-'+w,S0+6*j+5],['c2-fin-'+w,S0+6*j+6]].forEach(([id,n])=>{if(st>=n&&!h.v[id]){h.v[id]=2;ch=1}})}
  if(ch)F('save')();
 }catch(e){}
}
const hOk=()=>{try{const h=window.Histoire;if(!h||!h.jouer||(h._H&&h._H.on))return false;if(h._etat&&h._etat().off)return false;return true}catch(e){return false}};
const vu=id=>{try{return !!(window.Histoire&&Histoire.vu&&Histoire.vu(id))}catch(e){return true}};
/* une scène n'est tentée qu'une fois par séance : si elle ne peut pas se construire (textes des Chroniques pas
   chargés, réseau coupé), histoire.js rend la main tout de suite sans la marquer « vue » ; sans ce garde-fou,
   « Combattre » relançait la scène, qui relançait le combat… sans fin */
const TENTE={};
/* clic « Combattre » sur un geôlier pas encore battu : la scène, puis le combat */
function avant(s){
 if(!NB||!B||!(s>S0)||(s-S0-1)%6!==5||!hOk())return false;
 const SV=J('SV'),w=prog(s).w,id='c2-boss-'+w;if(s!==(SV.stage|0)+1||vu(id)||TENTE[id])return false;
 TENTE[id]=1;Histoire.jouer(id,{ensuite:()=>F('startSolo')(s)});return true;
}
let ATT=0;
function libre(){const S=J('S');return(S.screen==='home'||S.screen==='camp')&&!S.modal&&!S.fsAsk&&!S.fsHelp&&!document.hidden&&!document.querySelector('.caaa-ov')&&hOk()}
function prochaine(){
 const SV=J('SV'),S=J('S'),st=SV.stage|0;
 for(let j=0;j<NM;j++){const w=10+j;if(st>=S0+6*j+6&&!vu('c2-fin-'+w)&&!TENTE['c2-fin-'+w])return'c2-fin-'+w}
 if(S.screen==='camp'){let w=-1;try{w=F('campW')()}catch(e){}if(w>=10&&w<10+NM&&st>=S0+6*(w-10)&&SV.seen&&SV.seen[w]&&!vu('c2-monde-'+w)&&!TENTE['c2-monde-'+w])return'c2-monde-'+w}
 return'';
}
function apres(){
 if(!NB||!B)return;
 if(!HIS)histoire();
 const S=J('S');
 if(S.screen==='battle'){const G=cg();if(G&&!G.c2.vq&&!G.over){G.c2.vq=1;setTimeout(()=>{const g=J('G');if(g&&g.c2){g.c2.vq=0;veille()}},0)}return}
 debloque();if(S.screen==='camp'){portraits();onglet()}
 if(ATT||!libre())return;const id=prochaine();if(!id)return;
 ATT=setTimeout(()=>{ATT=0;if(libre()&&prochaine()===id){TENTE[id]=1;Histoire.jouer(id)}},600);
}
/* carte de campagne : la rangée des onglets de monde défile jusqu'au monde affiché (15 mondes ne tiennent pas sur un téléphone) */
function onglet(){
 try{const on=document.querySelector('.worlds .chip.on');if(!on)return;const r=on.parentElement;if(!r||r.scrollWidth<=r.clientWidth+2)return;
  const a=on.offsetLeft-r.offsetLeft,b=a+on.offsetWidth;if(a>=r.scrollLeft&&b<=r.scrollLeft+r.clientWidth)return;
  r.scrollLeft=Math.max(0,a-(r.clientWidth-on.offsetWidth)/2)}catch(e){}
}
/* portraits des monstres d'Antigravity : le portrait est photographié par le jeu (makePics) alors que leur modèle 3D
   n'est pas encore chargé, d'où un rond vide. On charge d'abord les modèles, puis on refait leurs portraits. */
let POR=0;const MIEN={};
function portraits(){
 if(POR||!B)return;
 try{if(!J('V')||!window.THREE||!window.Boss3D||(J('SV').stage|0)<S0-6)return}catch(e){return}
 POR=1;
 let L=[];try{const ART=J('ART'),AE=J('ARTE')||{};L=J('R').filter(c=>c.mob&&c.look&&!ART[c.id]&&!AE[c.id])}catch(e){return}if(!L.length)return;
 /* la page ne laisse les modèles d'Antigravity agir que sur un monstre dont le fichier est chargé (table B3OK, préchargement
    b3Pre('mob')) : avant, buildModel rend le dessin de repli. On attend donc ce signal ; sans lui (page sans cette garde),
    on regarde comme avant si le modèle a reçu ses formes. */
 let OK=null;try{OK=J('B3OK');F('b3Pre')('mob')}catch(e){OK=null}
 const W=OK?L.map(c=>({c,m:null})):L.map(c=>{try{return{c,m:F('buildModel')(c.look,0,1)}}catch(e){return{c,m:null}}});
 const pret=OK?(w=>OK[w.c.id]===1):(w=>{let n=0;try{w.m.inner.traverse(o=>{if(o.isMesh)n++})}catch(e){}return n>0}),t0=Date.now();
 /* le jeu refait ses propres portraits 7 s après le chargement (makePics) : pour ces monstres, le nôtre passe devant
    (PIC[id] rend notre image dès qu'elle existe ; ce que le jeu écrit est gardé derrière) */
 try{const P=J('PIC');L.forEach(c=>{let v=P[c.id];Object.defineProperty(P,c.id,{configurable:true,enumerable:true,get:()=>MIEN[c.id]||v,set:x=>{v=x}})})}catch(e){}
 /* au bout de 25 s on peint ce qui est prêt ; les retardataires sont surveillés jusqu'à 64 s (le jeu attend ses modèles 60 s) */
 const att=()=>{const ok=W.filter(pret);if(ok.length<W.length&&Date.now()-t0<25000)return setTimeout(att,400);
  const reste=OK?W.filter(w=>!pret(w)):[];W.length=0;peindre(ok.map(w=>w.c));
  if(reste.length){const att2=()=>{const ok2=reste.filter(pret);if(ok2.length<reste.length&&Date.now()-t0<64000)return setTimeout(att2,800);peindre(ok2.map(w=>w.c))};setTimeout(att2,800)}};
 setTimeout(att,300);
}
function peindre(q){
 if(!q.length)return;
 let T3,sc,cam,rt,buf,c1,c2,x1,x2,im;
 try{
  T3=J('T3');sc=new THREE.Scene();cam=new THREE.PerspectiveCamera(30,1,.1,60);
  sc.add(new THREE.HemisphereLight(0xffffff,0x777799,1.5));const d=new THREE.DirectionalLight(0xffffff,2.6);d.position.set(3,6,5);sc.add(d);
  try{sc.environment=J('iblRT')(J('skyMat')(J('THEMES').foret),1).texture}catch(e){}
  rt=new THREE.WebGLRenderTarget(320,320);rt.texture.encoding=THREE.sRGBEncoding;buf=new Uint8Array(320*320*4);
  c1=document.createElement('canvas');c2=document.createElement('canvas');c1.width=c1.height=320;c2.width=c2.height=160;
  x1=c1.getContext('2d');x2=c2.getContext('2d');im=x1.createImageData(320,320);
 }catch(e){return}
 const ELS=J('ELS');
 const step=()=>{
  try{
   if(J('S').screen==='battle')return setTimeout(step,1200);
   if(!q.length){rt.dispose();if(J('S').screen!=='battle')F('render')();return}
   const c=q.shift(),m=F('buildModel')(c.look,0,1);
   if(m.base)m.base.visible=false;if(m.blob)m.blob.visible=false;m.outer.rotation.y=-.8;
   try{m.wingR.rotation.set(-.25,-.6,.9);m.wingL.rotation.set(-.25,.6,-.9);m.wh.forEach(h=>h.rotation.z=-.8)}catch(e){}
   sc.add(m.outer);sc.background=new THREE.Color(ELS[c.el].bg).convertLinearToSRGB();
   /* cadrage sur le modèle lui-même (les modèles d'Antigravity n'ont pas la taille des dragons) : haut du corps, un peu de 3/4 */
   m.outer.updateMatrixWorld(true);const bx=new THREE.Box3().setFromObject(m.inner),sz=bx.getSize(new THREE.Vector3()),ct=bx.getCenter(new THREE.Vector3());
   if(!isFinite(sz.y)||sz.y<=0){const k=(m.size||1);cam.position.set(2.4*k,2.95*k,5.5*k);cam.lookAt(.3*k,2.25*k,.62*k)}
   else{/* tout le modèle dans le rond : on cadre sur la sphère qui l'entoure (les têtes n'étaient pas toutes dans le cadre) */
    const vis=new THREE.Vector3(ct.x,ct.y+sz.y*.03,ct.z),dir=new THREE.Vector3(.38,.32,1).normalize(),dist=sz.length()/2/Math.sin(15*Math.PI/180)*.86;
    cam.position.copy(vis).addScaledVector(dir,dist);cam.lookAt(vis)}
   T3.renderer.setRenderTarget(rt);T3.renderer.render(sc,cam);T3.renderer.readRenderTargetPixels(rt,0,0,320,320,buf);T3.renderer.setRenderTarget(null);
   for(let y=0;y<320;y++)im.data.set(buf.subarray((319-y)*1280,(320-y)*1280),y*1280);
   x1.putImageData(im,0,0);x2.drawImage(c1,0,0,160,160);MIEN[c.id]=c2.toDataURL('image/jpeg',.86);sc.remove(m.outer);
  }catch(e){console.warn('Campagne2 (portrait) :',e)}
  setTimeout(step,40);
 };
 step();
}
/* après MobsCampagne.register (accroche 9) : compétence et ultime des monstres ont le même nom ; l'ultime prend « … ultime » */
function mobs(R){
 try{(R||[]).forEach(c=>{if(c.mob&&c.ult&&c.special&&(c.ult===c.special||c.ult.n===c.special.n))c.ult=Object.assign({},c.special,{n:c.special.n+' ultime'})})}catch(e){}
}

/* ====================== habillage ====================== */
let ST=0;
function style(){
 if(ST)return;ST=1;const s=document.createElement('style');
 s.textContent=`.c2regle{display:block;margin:8px 0;padding:7px 9px;border:1px solid rgba(255,140,80,.55);border-radius:9px;background:rgba(90,25,12,.42);font-size:.9em;line-height:1.3}
.c2regle>b{display:block;color:#ffb27a;margin-bottom:2px}.c2regle>span{display:block}
.c2regle details{margin-top:3px}.c2regle summary{cursor:pointer;color:#ffd2a8;font-size:.92em}.c2regle details p{margin:4px 0 0}
.ef.c2-urg{background:#a8241a!important;color:#fff!important;box-shadow:0 0 6px #ff5a3a}.ef.c2-ok{background:#2f7a3a!important;color:#fff!important}
html.short .c2regle,body.short .c2regle{font-size:.84em;padding:5px 7px}`;
 document.head.appendChild(s);
}

window.Campagne2={get NB(){return NB},REG,MONDES,GEOLIERS,MODELE,init,etape,etapes:()=>S0+NB,depart,ia,marques,apres,avant,effMob,acte,regleBox,mobs,
 get pret(){return INIT===1},_veille:()=>veille(),_ev:/\/essais\//.test(location.pathname)?n=>B&&B(n):undefined};   /* _ev : seulement dans les copies d'essai */
})();
