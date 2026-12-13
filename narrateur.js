/* Arène des Dragons — Narrateur Vocal Français Cinématique (fichier 100 % autonome).
   Lit à voix haute les cinématiques d'histoire (histoire.js / #hs : ouverture, chapitres, boss,
   libérations, épilogue) et annonce les attaques Ultimes / Boss en combat avec une voix française
   chaleureuse (Web Speech API).
   - Bouton discret « Narrateur » intégré dans la barre des cinématiques (activé/désactivé à volonté)
   - Coupe automatiquement la voix au clic « Passer », Échap, changement de plan ou d'onglet
   - Sans ce fichier, le jeu et histoire.js fonctionnent exactement comme avant. */
(()=>{
'use strict';
const SS=window.speechSynthesis||null;
const LS_KEY='ar_narr';
let _enabled=true;
try{const v=localStorage.getItem(LS_KEY);if(v==='0')_enabled=false}catch(e){}

let _voice=null,_speaking=false,_lastAnnounce=0;
const _loreIdx=new Map(); // prefixe(14) -> phrase complète
let _loreLoaded=false;

const norm=s=>String(s||'').replace(/\s+/g,' ').trim();
const keyOf=s=>norm(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').slice(0,18);

/* ====================== 1. SÉLECTION DE LA MEILLEURE VOIX FRANÇAISE ====================== */
function pickFrenchVoice(){
 if(!SS)return null;
 const voices=SS.getVoices()||[];
 if(!voices.length)return null;
 const fr=voices.filter(v=>/^fr([-_]|$)/i.test(v.lang||''));
 if(!fr.length)return null;
 const score=v=>{
  const n=(v.name||'')+' '+(v.voiceURI||'');
  let s=0;
  if(/fr[-_]FR/i.test(v.lang))s+=20;
  if(/online|natural|neural/i.test(n))s+=50;
  if(/henri|denise|vivienne|remy/i.test(n))s+=40;
  if(/google/i.test(n))s+=35;
  if(/thomas|audrey|amelie|paul|hortense|julie/i.test(n))s+=25;
  if(v.default)s+=5;
  return s;
 };
 fr.sort((a,b)=>score(b)-score(a));
 _voice=fr[0];
 return _voice;
}
if(SS){
 pickFrenchVoice();
 if('onvoiceschanged' in SS)SS.addEventListener('voiceschanged',pickFrenchVoice);
}

/* ====================== 2. INDEXATION INSTANTANÉE DE LORE.JSON ====================== */
function indexText(txt){
 const clean=norm(txt);
 if(clean.length<12)return;
 // Ignore les phrases qui commencent par une variable non résolue
 if(clean[0]==='{')return;
 _loreIdx.set(keyOf(clean),clean);
}
function loadLoreIndex(){
 if(_loreLoaded||!window.fetch)return;
 _loreLoaded=true;
 fetch('graphisme/lore.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(L=>{
  if(!L)return;
  const walk=x=>{
   if(typeof x==='string')indexText(x);
   else if(Array.isArray(x))x.forEach(walk);
   else if(x&&typeof x==='object')Object.values(x).forEach(walk);
  };
  if(L.scenes)walk(L.scenes);
  if(L.mondes){
   L.mondes.forEach(m=>{
    if(m.intro&&m.intro.length>=2)indexText(m.intro[0]+' '+m.intro[1]);
    walk(m);
   });
  }
  if(L.pages)walk(L.pages);
 }).catch(()=>{});
}
loadLoreIndex();

/* ====================== 3. SYNTHÈSE VOCALE & CONTRÔLE ====================== */
function soundAllowed(){
 try{
  const raw=localStorage.getItem('ad_sv')||localStorage.getItem('ar_sv');
  if(raw){const sv=JSON.parse(raw);if(sv&&sv.snd===0)return false}
 }catch(e){}
 return _enabled;
}

function setSpeakingUI(on){
 _speaking=!!on;
 const btn=document.getElementById('hs-narr-btn');
 if(btn)btn.classList.toggle('speaking',_speaking);
}

function stop(){
 if(!SS)return;
 try{SS.cancel()}catch(e){}
 setSpeakingUI(false);
}

function speak(text,opts){
 if(!SS||!soundAllowed())return false;
 const clean=norm(text).replace(/[«»"]/g,'').replace(/\s*·\s*/g,', ');
 if(!clean)return false;
 const o=opts||{};
 try{
  SS.cancel();
  const u=new SpeechSynthesisUtterance(clean);
  const v=_voice||pickFrenchVoice();
  if(v)u.voice=v;
  u.lang=(v&&v.lang)||'fr-FR';
  u.rate=o.rate||(o.speaker?.92:.96);
  u.pitch=o.pitch||(o.speaker?.80:.90);
  u.volume=o.volume!=null?o.volume:.95;
  u.onstart=()=>setSpeakingUI(true);
  u.onend=()=>setSpeakingUI(false);
  u.onerror=()=>setSpeakingUI(false);
  SS.speak(u);
  return true;
 }catch(e){setSpeakingUI(false);return false}
}

function announce(attackName,isUlt,isBoss){
 if(!SS||!soundAllowed()||(!isUlt&&!isBoss))return false;
 const now=Date.now();
 if(now-_lastAnnounce<4500)return false;
 const clean=norm(attackName);
 if(!clean||clean.length<3)return false;
 _lastAnnounce=now;
 return speak(clean+' !',{rate:1.05,pitch:isBoss?.78:.88,volume:.85});
}

function toggle(){
 _enabled=!_enabled;
 try{localStorage.setItem(LS_KEY,_enabled?'1':'0')}catch(e){}
 if(!_enabled)stop();
 updateBtn();
 return _enabled;
}

function updateBtn(){
 const btn=document.getElementById('hs-narr-btn');
 if(!btn)return;
 btn.textContent=_enabled?'🎙️ Narrateur':'🔇 Voix off';
 btn.classList.toggle('off',!_enabled);
}

/* ====================== 4. INTÉGRATION AUTOMATIQUE DANS LES CINÉMATIQUES (#hs) ====================== */
let _poll=0,_curPlan=-1,_spokenKey='',_lastTx='',_stableTicks=0;

function injectStyles(){
 if(document.getElementById('narr-css'))return;
 const st=document.createElement('style');st.id='narr-css';
 st.textContent=`
#hs-narr-btn{
 position:fixed;top:14px;right:108px;z-index:10002;
 padding:6px 12px;border-radius:999px;border:1px solid rgba(255,215,120,.38);
 background:rgba(14,10,28,.72);color:#ffe9b0;font:600 12px/1.2 Inter,system-ui,sans-serif;
 cursor:pointer;backdrop-filter:blur(6px);transition:all .2s ease;
 display:inline-flex;align-items:center;gap:6px;letter-spacing:.02em;
}
#hs-narr-btn:hover{background:rgba(32,22,56,.88);border-color:rgba(255,215,120,.75)}
#hs-narr-btn.off{color:rgba(220,210,235,.55);border-color:rgba(255,255,255,.18)}
#hs-narr-btn.speaking{box-shadow:0 0 14px rgba(255,209,102,.55);border-color:#ffd166}
`;
 (document.head||document.documentElement).appendChild(st);
}

function attachToScene(hs){
 injectStyles();
 if(!document.getElementById('hs-narr-btn')){
  const b=document.createElement('button');
  b.id='hs-narr-btn';b.type='button';
  b.addEventListener('pointerup',e=>{e.stopPropagation();e.preventDefault();toggle()});
  b.addEventListener('click',e=>{e.stopPropagation();e.preventDefault()});
  hs.appendChild(b);
  updateBtn();
 }
 _curPlan=-1;_spokenKey='';_lastTx='';_stableTicks=0;
 clearInterval(_poll);
 _poll=setInterval(()=>watchScene(hs),120);
}

function detachFromScene(){
 clearInterval(_poll);_poll=0;
 _curPlan=-1;_spokenKey='';_lastTx='';_stableTicks=0;
 stop();
}

function watchScene(hs){
 if(!hs||!hs.isConnected||hs.classList.contains('sort')){detachFromScene();return}
 if(hs.classList.contains('attente'))return;

 const progs=hs.querySelectorAll('.hs-prog i');
 let idx=-1;
 for(let i=0;i<progs.length;i++)if(progs[i].classList.contains('cur')){idx=i;break}
 if(idx!==_curPlan){
  _curPlan=idx;_spokenKey='';_lastTx='';_stableTicks=0;
  stop();
 }

 // Cas 1 : Carte titre / sous-titre (affiché instantanément)
 if(hs.classList.contains('carte')){
  const h2=norm((hs.querySelector('.hs-carte h2')||{}).textContent);
  const p=norm((hs.querySelector('.hs-carte p')||{}).textContent);
  const full=h2+(p?'. '+p:'');
  const k='c:'+idx+':'+full.slice(0,24);
  if(full&&k!==_spokenKey){
   _spokenKey=k;
   speak(full,{rate:.94,pitch:.88});
  }
  return;
 }

 // Cas 2 : Plan 3D ou Tableau avec texte frappé progressivement (.hs-tx)
 const tx=norm((hs.querySelector('.hs-tx')||{}).textContent);
 const qui=norm((hs.querySelector('.hs-qui')||{}).textContent);
 if(!tx)return;

 const planTag='t:'+idx;
 if(_spokenKey===planTag)return;

 // Correspondance instantanée dans lore.json dès les 16 premiers caractères
 if(tx.length>=16){
  const match=_loreIdx.get(keyOf(tx));
  if(match&&!match.includes('{')){
   _spokenKey=planTag;
   speak(match,{speaker:!!qui});
   return;
  }
 }

 // Fallback propre pour les textes dynamiques (ex. campagne2.js ou noms substitués) :
 // on attend que la frappe se stabilise (2 ticks = 240 ms) puis on lit la phrase complète.
 if(tx===_lastTx){
  _stableTicks++;
  if(_stableTicks>=2&&tx.length>=6){
   _spokenKey=planTag;
   speak(tx,{speaker:!!qui});
  }
 }else{
  _lastTx=tx;_stableTicks=0;
 }
}

const obs=new MutationObserver(()=>{
 const hs=document.getElementById('hs');
 if(hs&&!_poll)attachToScene(hs);
 else if(!hs&&_poll)detachFromScene();
});
if(document.body)obs.observe(document.body,{childList:true});
else document.addEventListener('DOMContentLoaded',()=>obs.observe(document.body,{childList:true}));

document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
window.addEventListener('beforeunload',stop);

window.Narrateur={
 speak,stop,announce,toggle,
 isEnabled:()=>_enabled,
 isSpeaking:()=>_speaking,
 getVoices:()=>SS?(SS.getVoices()||[]).filter(v=>/^fr/i.test(v.lang||'')):[],
 get selectedVoice(){return _voice||pickFrenchVoice()}
};
})();
