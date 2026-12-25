/* Graphismes RPG AAA des icônes, arrière-plans, cartes, coffres, tomes & HUD (Arène des Dragons).
   Fichier à part, chargé par <script src="icones_ui.js"> : sans lui, le jeu garde son interface d'origine.
   Pur CSS + SVG vectoriels multi-couches inline (zéro requête réseau, ultra-net Retina mobile 812x375). */
(()=>{
 'use strict';

 /* Emblèmes vectoriels multi-tons AAA (5 éléments + statuts + monnaies) */
 const SVG={
  feu:'<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="ig-f" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e83b0e"/><stop offset=".55" stop-color="#ff851b"/><stop offset="1" stop-color="#fff099"/></linearGradient></defs><path fill="url(#ig-f)" d="M12.6 2c.6 3.5-2.6 5.2-2.2 8.2.2 1.3 1.4 2.1 2.4 1.4.8-.6 1.2-1.8 1-3 2.8 1.8 4.9 4.9 4.2 8.4-.7 3.2-3.5 5-6.6 5-3.9 0-6.9-2.8-6.9-6.8 0-3.3 2.1-5.8 4.4-8.1C10.5 5.4 11.9 3.8 12.6 2z"/><path fill="#fff7cc" opacity=".85" d="M12 13.2c1.4 1.3 2.3 2.9 1.8 4.8-.4 1.5-1.6 2.3-2.9 2.2-1.5-.1-2.5-1.3-2.4-2.8.1-1.6 1.6-2.8 3.5-4.2z"/></svg>',
  eau:'<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="ig-e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c4f7ff"/><stop offset=".5" stop-color="#38b6ff"/><stop offset="1" stop-color="#125ca8"/></linearGradient></defs><path fill="url(#ig-e)" d="M12 2.2C9.2 6.6 5 10.6 5 14.8 5 18.9 8.1 22 12 22s7-3.1 7-7.2C19 10.6 14.8 6.6 12 2.2z"/><path fill="#ffffff" opacity=".55" d="M9.4 13.5c-.6 1.6-.2 3.5 1.1 4.5-1.9-.3-3.1-1.9-2.8-3.9.2-1.3 1-2.6 1.9-3.8-.1 1-.1 2.2-.2 3.2z"/></svg>',
  nature:'<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="ig-n" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#226628"/><stop offset=".55" stop-color="#5ec947"/><stop offset="1" stop-color="#d4ff8a"/></linearGradient></defs><path fill="url(#ig-n)" d="M20.5 3.5C12.2 3.8 5.2 7.5 4.2 15.8c-.2 1.6.2 3.1.9 4.2 1.1.7 2.6 1.1 4.2.9 8.3-1 12-8 11.2-17.4z"/><path stroke="#eaffb8" stroke-width="1.5" stroke-linecap="round" fill="none" opacity=".8" d="M5.5 18.5C9.2 14.5 13.2 10.8 18 6.8"/></svg>',
  lumiere:'<svg viewBox="0 0 24 24" aria-hidden="true"><defs><radialGradient id="ig-l" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#ffe570"/><stop offset="1" stop-color="#f59e0b"/></radialGradient></defs><path fill="url(#ig-l)" d="M12 1.5l2.3 7.2 7.2 2.3-7.2 2.3-2.3 7.2-2.3-7.2-7.2-2.3 7.2-2.3z"/><circle cx="12" cy="11" r="2.2" fill="#fff"/></svg>',
  ombre:'<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="ig-o" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e0aaff"/><stop offset=".5" stop-color="#9d4edd"/><stop offset="1" stop-color="#3c096c"/></linearGradient></defs><path fill="url(#ig-o)" d="M15.8 3.2A8.8 8.8 0 1 0 20.8 16a7 7 0 0 1-5-12.8z"/><circle cx="15.8" cy="9.2" r="2" fill="#ff75b5" opacity=".9"/></svg>',
  atq:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#ffb347" d="M19.5 3.5L13 5l-7.5 7.5 2 2-2.5 2.5 2 2 2.5-2.5 2 2L19 11z"/></svg>',
  def:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#66c2ff" d="M12 2.5L4.5 5.5v6.2c0 4.7 3.2 8.7 7.5 9.8 4.3-1.1 7.5-5.1 7.5-9.8V5.5L12 2.5z"/></svg>',
  stun:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#ffe14d" d="M13.5 2L5 13h6l-1.5 9L19 11h-6z"/></svg>',
  regen:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#7cf2a3" d="M12 21s-7.5-4.7-9.2-9C1.4 8.5 3.8 5 7.3 5c2 0 3.6 1.1 4.7 2.7C13.1 6.1 14.7 5 16.7 5c3.5 0 5.9 3.5 4.5 7-1.7 4.3-9.2 9-9.2 9z"/></svg>'
 };

 /* === Icônes RPG détaillées pour Boutique, Coffres, Reliques, Forge & Butin === */
 let uidSeq=1;
 const u=()=>'u'+(uidSeq++);

 function goldPouchSVG(){
  const g1=u(),g2=u(),g3=u(),g4=u();
  return `<svg viewBox="0 0 96 96" aria-hidden="true">
   <defs>
    <radialGradient id="${g1}" cx="50%" cy="55%" r="48%"><stop offset="0" stop-color="#ffd166" stop-opacity=".42"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient>
    <linearGradient id="${g2}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a84326"/><stop offset=".5" stop-color="#6e2314"/><stop offset="1" stop-color="#38100a"/></linearGradient>
    <linearGradient id="${g3}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6b8"/><stop offset=".45" stop-color="#ffd166"/><stop offset="1" stop-color="#b56c0d"/></linearGradient>
    <linearGradient id="${g4}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe78a"/><stop offset="1" stop-color="#a85c08"/></linearGradient>
   </defs>
   <circle cx="48" cy="52" r="44" fill="url(#${g1})"/>
   <ellipse cx="48" cy="82" rx="30" ry="7" fill="rgba(0,0,0,.48)"/>
   <!-- Bourse de cuir brodé -->
   <path d="M35 20c3-6 9-9 13-9s10 3 13 9l-5 11H40z" fill="#7c2b18" stroke="#e8a938" stroke-width="1.5"/>
   <path d="M37 30c-14 8-22 22-21 36 1 11 11 17 32 17s31-6 32-17c1-14-7-28-21-36z" fill="url(#${g2})" stroke="#3b1109" stroke-width="2"/>
   <path d="M39 32c-10 7-16 19-16 32 0 7 6 12 16 14-6-5-8-14-6-26 2-9 5-15 8-20z" fill="#c95d38" opacity=".28"/>
   <!-- Cordon d'or noué -->
   <rect x="33" y="28" width="30" height="7" rx="3.5" fill="url(#${g3})" stroke="#6b3e06" stroke-width="1.3"/>
   <path d="M56 34c5 3 8 8 9 14" fill="none" stroke="#ffd166" stroke-width="2.5" stroke-linecap="round"/>
   <circle cx="65" cy="49" r="3" fill="#ffe78a"/>
   <!-- Emblème dragon doré gravé sur la bourse -->
   <path d="M48 44l5 9-5 9-5-9z" fill="url(#${g3})" opacity=".85"/>
   <!-- Pile de pièces d'or brillantes au premier plan -->
   <g stroke="#7a4606" stroke-width="1.4">
    <ellipse cx="32" cy="74" rx="12" ry="6.5" fill="url(#${g4})"/>
    <ellipse cx="32" cy="71" rx="12" ry="6.5" fill="url(#${g3})"/>
    <ellipse cx="64" cy="75" rx="11" ry="6" fill="url(#${g4})"/>
    <ellipse cx="64" cy="72" rx="11" ry="6" fill="url(#${g3})"/>
    <circle cx="51" cy="71" r="11" fill="url(#${g3})"/>
    <circle cx="51" cy="71" r="7.5" fill="none" stroke="#fff2b0" stroke-width="1.2" opacity=".75"/>
    <path d="M51 66l1.7 3.6 3.8.5-2.8 2.6.7 3.8L51 74.6l-3.4 1.9.7-3.8-2.8-2.6 3.8-.5z" fill="#b56c0d" stroke="none"/>
   </g>
   <!-- Éclats lumineux -->
   <path d="M22 30l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff6c4"/>
   <path d="M74 26l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" fill="#ffd166"/>
  </svg>`;
 }

 function gemSVG(){
  const g1=u(),g2=u(),g3=u();
  return `<svg viewBox="0 0 96 96" aria-hidden="true">
   <defs>
    <radialGradient id="${g1}" cx="50%" cy="50%" r="48%"><stop offset="0" stop-color="#4ce8ff" stop-opacity=".48"/><stop offset="1" stop-color="#4ce8ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="${g2}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8fdff"/><stop offset=".4" stop-color="#45d6ff"/><stop offset="1" stop-color="#114b9e"/></linearGradient>
    <linearGradient id="${g3}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".85"/><stop offset="1" stop-color="#38b6ff" stop-opacity=".1"/></linearGradient>
   </defs>
   <circle cx="48" cy="48" r="44" fill="url(#${g1})"/>
   <polygon points="48,10 78,34 66,82 30,82 18,34" fill="url(#${g2})" stroke="#a6f4ff" stroke-width="2" stroke-linejoin="round"/>
   <polygon points="48,10 64,34 48,54 32,34" fill="url(#${g3})"/>
   <polygon points="18,34 32,34 30,82" fill="#0d3d85" opacity=".45"/>
   <polygon points="78,34 64,34 66,82" fill="#1860b8" opacity=".35"/>
   <polygon points="32,34 64,34 48,82" fill="#2cc2f5" opacity=".35"/>
   <path d="M24 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffffff"/>
  </svg>`;
 }

 function tomeSVG(){
  const g1=u(),g2=u(),g3=u(),g4=u();
  return `<svg viewBox="0 0 96 96" aria-hidden="true">
   <defs>
    <radialGradient id="${g1}" cx="50%" cy="50%" r="48%"><stop offset="0" stop-color="#ffd166" stop-opacity=".44"/><stop offset="1" stop-color="#c77dff" stop-opacity="0"/></radialGradient>
    <linearGradient id="${g2}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5c2882"/><stop offset=".55" stop-color="#31124d"/><stop offset="1" stop-color="#180828"/></linearGradient>
    <linearGradient id="${g3}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4b8"/><stop offset=".5" stop-color="#f7c04a"/><stop offset="1" stop-color="#9e5b0a"/></linearGradient>
    <linearGradient id="${g4}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f2e4c4"/><stop offset="1" stop-color="#c4ab7e"/></linearGradient>
   </defs>
   <circle cx="48" cy="48" r="45" fill="url(#${g1})"/>
   <ellipse cx="48" cy="84" rx="28" ry="6" fill="rgba(0,0,0,.48)"/>
   <!-- Signet rouge pendant -->
   <path d="M56 72v16l-5-4-5 4V72z" fill="#d92b4b" stroke="#5e0d1c" stroke-width="1.2"/>
   <!-- Tranche des pages parchemin -->
   <path d="M24 22h48c3 0 5 2 5 5v46c0 3-2 5-5 5H24z" fill="url(#${g4})" stroke="#5c4220" stroke-width="1.5"/>
   <path d="M71 26v48M74 28v44" stroke="#9e8254" stroke-width="1" opacity=".6"/>
   <!-- Couverture cuir pourpre + dos relié -->
   <rect x="20" y="16" width="50" height="60" rx="6" fill="url(#${g2})" stroke="#ffd166" stroke-width="2"/>
   <rect x="20" y="16" width="10" height="60" rx="4" fill="#210b36" stroke="#c98e27" stroke-width="1.3"/>
   <path d="M20 28h10M20 46h10M20 64h10" stroke="#ffd166" stroke-width="2"/>
   <!-- Coins en laiton ouvragé -->
   <path d="M58 17h11v11zM58 75h11V64z" fill="url(#${g3})"/>
   <!-- Cadre intérieur & Étoile arcanique rayonnante -->
   <rect x="34" y="24" width="30" height="44" rx="3" fill="none" stroke="url(#${g3})" stroke-width="1.4" opacity=".85"/>
   <circle cx="49" cy="46" r="12" fill="none" stroke="#ffd166" stroke-width="1.2" stroke-dasharray="3 2" opacity=".7"/>
   <path d="M49 32l3.4 9.2 9.6.8-7.4 6.2 2.4 9.5L49 52.5l-8 5.2 2.4-9.5-7.4-6.2 9.6-.8z" fill="url(#${g3})" stroke="#fff9d6" stroke-width="1"/>
   <!-- Étincelles -->
   <path d="M77 20l1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8z" fill="#fff4b8"/>
   <path d="M16 54l1.4 3.2 3.2 1.4-3.2 1.4-1.4 3.2-1.4-3.2-3.2-1.4 3.2-1.4z" fill="#d9a6ff"/>
  </svg>`;
 }

 function chestSVG(col,isMg){
  const c=(col||'#ffd166').trim();
  const isWood=c.toLowerCase()==='#a8744a';
  const isSilver=c.toLowerCase()==='#c9d3e0';
  const isLeg=c.toLowerCase()==='#c77dff';
  const trim=isWood?'#d4a056':isSilver?'#e8f1ff':isLeg?'#ffd166':isMg?'#ffe27a':'#fff0a6';
  const dark=isWood?'#472812':isSilver?'#3f4b5e':isLeg?'#351257':isMg?'#0b454a':'#5e3807';
  const glow=isMg?'#3fe0d0':isLeg?'#d896ff':isSilver?'#a6dcff':'#ffd166';
  const g1=u(),g2=u(),g3=u(),g4=u();
  return `<svg viewBox="0 0 116 96" aria-hidden="true">
   <defs>
    <radialGradient id="${g1}" cx="50%" cy="48%" r="48%"><stop offset="0" stop-color="${glow}" stop-opacity="${isMg||isLeg?.58:.42}"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>
    <linearGradient id="${g2}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${trim}"/><stop offset=".35" stop-color="${c}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
    <linearGradient id="${g3}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
    <linearGradient id="${g4}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="${trim}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
   </defs>
   <ellipse cx="58" cy="48" rx="54" ry="44" fill="url(#${g1})"/>
   <ellipse cx="58" cy="84" rx="40" ry="7.5" fill="rgba(0,0,0,.55)"/>
   <!-- Couvercle bombé -->
   <path d="M16 42C16 22 30 14 58 14s42 8 42 28z" fill="url(#${g2})" stroke="${dark}" stroke-width="2.2"/>
   <path d="M22 38c3-12 14-18 36-18s33 6 36 18" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2.5" stroke-linecap="round"/>
   <!-- Corps du coffre -->
   <path d="M18 44h80l-4 36c-.5 3-3 5-6 5H28c-3 0-5.5-2-6-5z" fill="url(#${g3})" stroke="${dark}" stroke-width="2.2"/>
   <!-- Fente lumineuse magique -->
   <rect x="16" y="40" width="84" height="6" rx="2" fill="${dark}"/>
   <rect x="20" y="42" width="76" height="2.2" fill="${glow}" opacity=".9"/>
   <!-- Cerclages métalliques rivetés -->
   <path d="M30 17h10v68H30zM76 17h10v68H76z" fill="url(#${g4})" stroke="${dark}" stroke-width="1.5"/>
   <g fill="${dark}" opacity=".75">
    <circle cx="35" cy="24" r="1.8"/><circle cx="35" cy="56" r="1.8"/><circle cx="35" cy="76" r="1.8"/>
    <circle cx="81" cy="24" r="1.8"/><circle cx="81" cy="56" r="1.8"/><circle cx="81" cy="76" r="1.8"/>
   </g>
   <!-- Serrure centrale ornée -->
   <path d="M49 36h18v20l-9 7-9-7z" fill="url(#${g4})" stroke="${dark}" stroke-width="1.8"/>
   <circle cx="58" cy="45" r="3.4" fill="${dark}"/>
   <path d="M56.6 47h2.8l1.2 7h-5.2z" fill="${dark}"/>
   <circle cx="58" cy="45" r="1.5" fill="${glow}"/>
   <!-- Étincelles -->
   <path d="M18 18l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffffff" opacity=".9"/>
   <path d="M98 22l1.6 3.8 3.8 1.6-3.8 1.6-1.6 3.8-1.6-3.8-3.8-1.6 3.8-1.6z" fill="${glow}"/>
  </svg>`;
 }

 function forgeSVG(isMaster){
  const g1=u(),g2=u(),g3=u();
  const accent=isMaster?'#ffd166':'#5fd8ff';
  return `<svg viewBox="0 0 96 96" aria-hidden="true">
   <defs>
    <radialGradient id="${g1}" cx="50%" cy="50%" r="48%"><stop offset="0" stop-color="${accent}" stop-opacity=".44"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
    <linearGradient id="${g2}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b9bb4"/><stop offset=".5" stop-color="#434d63"/><stop offset="1" stop-color="#1e2330"/></linearGradient>
    <linearGradient id="${g3}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4b8"/><stop offset="1" stop-color="${isMaster?'#e87b14':'#1b7dc9'}"/></linearGradient>
   </defs>
   <circle cx="48" cy="48" r="44" fill="url(#${g1})"/>
   <!-- Enclume de forge -->
   <path d="M22 46h48l12 6-14 8H30l-8-8z" fill="url(#${g2})" stroke="#141821" stroke-width="2"/>
   <path d="M36 60h24l6 16H30z" fill="#2d3445" stroke="#141821" stroke-width="2"/>
   <rect x="24" y="74" width="48" height="7" rx="3" fill="#1d2230"/>
   <!-- Marteau ardent croisé -->
   <g transform="rotate(-32 48 40)">
    <rect x="44" y="18" width="7" height="44" rx="3" fill="#8f4c24" stroke="#3b1b0a" stroke-width="1.4"/>
    <rect x="30" y="14" width="35" height="17" rx="4" fill="url(#${g3})" stroke="#3b1b0a" stroke-width="1.6"/>
   </g>
   <path d="M74 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff4b8"/>
  </svg>`;
 }

 function recycleSVG(){
  const g1=u(),g2=u();
  return `<svg viewBox="0 0 96 96" aria-hidden="true">
   <defs>
    <radialGradient id="${g1}" cx="50%" cy="50%" r="48%"><stop offset="0" stop-color="#ff8a3a" stop-opacity=".42"/><stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/></radialGradient>
    <linearGradient id="${g2}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe58a"/><stop offset=".5" stop-color="#ff7a1a"/><stop offset="1" stop-color="#b52b0e"/></linearGradient>
   </defs>
   <circle cx="48" cy="48" r="44" fill="url(#${g1})"/>
   <path d="M24 44h48l-6 30c-1 5-6 8-18 8s-17-3-18-8z" fill="#32384a" stroke="#141722" stroke-width="2"/>
   <ellipse cx="48" cy="44" rx="24" ry="7" fill="url(#${g2})" stroke="#5e2408" stroke-width="1.6"/>
   <path d="M40 32c2-7 8-12 8-18 6 6 10 12 8 19-1 4-5 7-9 7s-8-3-7-8z" fill="url(#${g2})"/>
   <path d="M68 24l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" fill="#ffd166"/>
  </svg>`;
 }

 function fragSVG(){
  const g1=u(),g2=u();
  return `<svg viewBox="0 0 96 96" aria-hidden="true">
   <defs>
    <radialGradient id="${g1}" cx="50%" cy="50%" r="48%"><stop offset="0" stop-color="#c77dff" stop-opacity=".48"/><stop offset="1" stop-color="#c77dff" stop-opacity="0"/></radialGradient>
    <linearGradient id="${g2}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f5d0ff"/><stop offset=".45" stop-color="#a855f7"/><stop offset="1" stop-color="#3b0764"/></linearGradient>
   </defs>
   <circle cx="48" cy="48" r="44" fill="url(#${g1})"/>
   <polygon points="48,12 68,38 56,84 40,84 28,38" fill="url(#${g2})" stroke="#e9c4ff" stroke-width="2"/>
   <polygon points="48,12 58,38 48,74 38,38" fill="#ffffff" opacity=".28"/>
   <polygon points="24,52 34,42 36,68 22,68" fill="url(#${g2})" stroke="#e9c4ff" stroke-width="1.4"/>
   <polygon points="72,48 62,40 60,68 74,66" fill="url(#${g2})" stroke="#e9c4ff" stroke-width="1.4"/>
   <path d="M26 24l1.8 4 4 1.8-4 1.8-1.8 4-1.8-4-4-1.8 4-1.8z" fill="#ffffff"/>
  </svg>`;
 }

 function cardSVG(){
  const g1=u(),g2=u(),g3=u();
  return `<svg viewBox="0 0 96 96" aria-hidden="true">
   <defs>
    <radialGradient id="${g1}" cx="50%" cy="50%" r="48%"><stop offset="0" stop-color="#5fd8ff" stop-opacity=".44"/><stop offset="1" stop-color="#5fd8ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="${g2}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#224c8a"/><stop offset="1" stop-color="#0d1c3d"/></linearGradient>
    <linearGradient id="${g3}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4b8"/><stop offset="1" stop-color="#d48c1a"/></linearGradient>
   </defs>
   <circle cx="48" cy="48" r="44" fill="url(#${g1})"/>
   <rect x="22" y="14" width="52" height="68" rx="8" fill="url(#${g2})" stroke="url(#${g3})" stroke-width="2.5"/>
   <rect x="28" y="20" width="40" height="56" rx="4" fill="none" stroke="#5fd8ff" stroke-width="1.2" opacity=".65"/>
   <path d="M48 30l4 11 11 4-11 4-4 11-4-11-11-4 11-4z" fill="url(#${g3})"/>
   <circle cx="48" cy="45" r="3" fill="#ffffff"/>
  </svg>`;
 }

 function coinGoldSVG(){
  const g1=u(),g2=u();
  return `<svg viewBox="0 0 64 64" aria-hidden="true">
   <defs>
    <radialGradient id="${g1}" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff8c4"/><stop offset=".45" stop-color="#ffd166"/><stop offset="1" stop-color="#a85c08"/></radialGradient>
    <linearGradient id="${g2}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe78a"/><stop offset="1" stop-color="#9e5406"/></linearGradient>
   </defs>
   <circle cx="32" cy="32" r="27" fill="url(#${g1})" stroke="#6b3804" stroke-width="2.2"/>
   <circle cx="32" cy="32" r="21" fill="none" stroke="#fff3b0" stroke-width="1.8" opacity=".8"/>
   <path d="M32 18l4 9.5 10 1.2-7.5 6.8 2.2 10-8.7-5.2-8.7 5.2 2.2-10-7.5-6.8 10-1.2z" fill="url(#${g2})" stroke="#6b3804" stroke-width="1.2"/>
   <path d="M16 14l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" fill="#ffffff"/>
  </svg>`;
 }

 function pearlSVG(){
  const g1=u(),g2=u();
  return `<svg viewBox="0 0 64 64" aria-hidden="true">
   <defs>
    <radialGradient id="${g1}" cx="36%" cy="32%" r="68%"><stop offset="0" stop-color="#ffffff"/><stop offset=".38" stop-color="#fff2e6"/><stop offset=".72" stop-color="#d8c8e8"/><stop offset="1" stop-color="#7c6896"/></radialGradient>
    <radialGradient id="${g2}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#a6f4ff" stop-opacity=".42"/><stop offset="1" stop-color="#a6f4ff" stop-opacity="0"/></radialGradient>
   </defs>
   <circle cx="32" cy="32" r="30" fill="url(#${g2})"/>
   <circle cx="32" cy="32" r="23" fill="url(#${g1})" stroke="#e8dcf5" stroke-width="1.6"/>
   <ellipse cx="24" cy="22" rx="7" ry="4.5" transform="rotate(-28 24 22)" fill="#ffffff" opacity=".9"/>
   <path d="M47 14l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" fill="#ffffff"/>
  </svg>`;
 }

 function medalSVG(){
  const g1=u(),g2=u();
  return `<svg viewBox="0 0 64 64" aria-hidden="true">
   <defs>
    <linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2c4ff"/><stop offset=".45" stop-color="#a855f7"/><stop offset="1" stop-color="#4c1d95"/></linearGradient>
    <linearGradient id="${g2}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4b8"/><stop offset="1" stop-color="#c97d10"/></linearGradient>
   </defs>
   <path d="M20 6h10l6 18H24z" fill="#7e22ce" stroke="#ffd166" stroke-width="1.3"/>
   <path d="M44 6H34l-6 18h12z" fill="#a855f7" stroke="#ffd166" stroke-width="1.3"/>
   <circle cx="32" cy="38" r="21" fill="url(#${g1})" stroke="url(#${g2})" stroke-width="3.2"/>
   <circle cx="32" cy="38" r="15" fill="none" stroke="#f5d0ff" stroke-width="1.2" opacity=".75"/>
   <path d="M32 26l3.2 7.6 8.2.8-6.2 5.4 1.8 8-7-4.2-7 4.2 1.8-8-6.2-5.4 8.2-.8z" fill="url(#${g2})"/>
  </svg>`;
 }

 function steelSVG(){
  const g1=u(),g2=u();
  return `<svg viewBox="0 0 64 64" aria-hidden="true">
   <defs>
    <linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8f1ff"/><stop offset=".45" stop-color="#8b9bb4"/><stop offset="1" stop-color="#364154"/></linearGradient>
    <linearGradient id="${g2}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8c8de"/><stop offset="1" stop-color="#283140"/></linearGradient>
   </defs>
   <polygon points="10,42 22,18 54,18 42,42" fill="url(#${g1})" stroke="#1d2430" stroke-width="2" stroke-linejoin="round"/>
   <polygon points="10,42 42,42 48,50 16,50" fill="url(#${g2})" stroke="#1d2430" stroke-width="2" stroke-linejoin="round"/>
   <polygon points="54,18 58,28 48,50 42,42" fill="#4c5a70" stroke="#1d2430" stroke-width="2" stroke-linejoin="round"/>
   <path d="M24 23h22l-6 12H18z" fill="#ffffff" opacity=".28"/>
   <path d="M48 12l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z" fill="#e8f6ff"/>
  </svg>`;
 }

 function gearSVG(txt,rarCls){
  const col=rarCls==='r3'?'#ffd166':rarCls==='r2'?'#c77dff':rarCls==='r1'?'#5fd8ff':'#cbd5e1';
  const dark=rarCls==='r3'?'#6b3804':rarCls==='r2'?'#3b0764':rarCls==='r1'?'#0c4a6e':'#334155';
  const g1=u(),g2=u();
  let shape='<path d="M20 48c4-14 14-26 28-32-2 10-8 22-18 32z" fill="url(#'+g2+')" stroke="'+dark+'" stroke-width="1.8"/>';
  if(/griffe|croc/i.test(txt))shape=`<g fill="url(#${g2})" stroke="${dark}" stroke-width="1.8" stroke-linejoin="round"><path d="M16 46c2-15 8-26 16-32-2 11-3 22-2 32z"/><path d="M29 48c3-16 10-28 19-34-3 12-4 23-4 34z"/><path d="M42 46c3-12 8-22 14-27-2 10-3 18-3 27z"/></g>`;
  else if(/ecaille|écaille|cuirasse|carapace/i.test(txt))shape=`<path d="M32 10L12 20v14c0 12 8.5 21 20 24 11.5-3 20-12 20-24V20z" fill="url(#${g2})" stroke="${dark}" stroke-width="2"/><path d="M32 16v36M20 28h24" stroke="#ffffff" stroke-width="1.4" opacity=".45"/>`;
  else if(/corne|couronne|heaume/i.test(txt))shape=`<path d="M14 48c-2-16 4-28 14-36-2 12 0 22 4 28 4-6 6-16 4-28 10 8 16 20 14 36-8 4-28 4-36 0z" fill="url(#${g2})" stroke="${dark}" stroke-width="2"/>`;
  else if(/aile|plume/i.test(txt))shape=`<path d="M12 46C14 24 28 12 52 12c-4 12-10 20-18 24 6 0 12-2 16-5-6 12-18 20-38 15z" fill="url(#${g2})" stroke="${dark}" stroke-width="2"/>`;
  else if(/coeur|cœur|amulette|rune|orbe/i.test(txt))shape=`<polygon points="32,10 50,28 32,54 14,28" fill="url(#${g2})" stroke="${dark}" stroke-width="2"/><circle cx="32" cy="28" r="7" fill="#ffffff" opacity=".65"/>`;
  return `<svg viewBox="0 0 64 64" aria-hidden="true">
   <defs>
    <radialGradient id="${g1}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${col}" stop-opacity=".42"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>
    <linearGradient id="${g2}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="${col}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
   </defs>
   <rect x="4" y="4" width="56" height="56" rx="12" fill="rgba(16,11,34,.85)" stroke="${col}" stroke-width="2"/>
   <circle cx="32" cy="32" r="24" fill="url(#${g1})"/>
   ${shape}
  </svg>`;
 }

 const css=`
/* === Arrière-plan atmosphérique Sanctuaire des Dragons (remplace les cercles violets plats) === */
body{
 background:
  radial-gradient(ellipse 90% 55% at 50% 0%,rgba(116,74,186,.34) 0%,rgba(54,32,102,.18) 46%,transparent 76%),
  radial-gradient(ellipse 75% 48% at 50% 106%,rgba(245,158,45,.18) 0%,rgba(168,72,32,.08) 44%,transparent 74%),
  radial-gradient(1.5px 1.5px at 14% 22%,rgba(255,244,200,.65),transparent),
  radial-gradient(1.5px 1.5px at 84% 18%,rgba(190,230,255,.6),transparent),
  radial-gradient(1.2px 1.2px at 28% 68%,rgba(255,210,130,.45),transparent),
  radial-gradient(1.5px 1.5px at 74% 72%,rgba(220,175,255,.55),transparent),
  radial-gradient(1px 1px at 52% 38%,rgba(255,255,255,.45),transparent),
  linear-gradient(180deg,#1b1336 0%,#120c26 48%,#0b0718 100%)!important;
 background-attachment:fixed!important;
}

/* === Barre du haut, portefeuille & onglets === */
.top{
 background:linear-gradient(180deg,rgba(22,15,44,.94),rgba(14,9,30,.86))!important;
 border-bottom:1px solid rgba(255,209,102,.24)!important;
 box-shadow:0 6px 24px rgba(0,0,0,.48);
 backdrop-filter:blur(10px);
}
.wallet span,.res span,.hubres span{
 background:linear-gradient(180deg,rgba(38,28,68,.88),rgba(18,12,36,.92))!important;
 border:1px solid rgba(255,220,150,.18)!important;
 box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 2px 8px rgba(0,0,0,.38);
}
.chip{
 background:linear-gradient(180deg,rgba(44,33,78,.72),rgba(22,15,44,.82))!important;
 border:1px solid rgba(255,255,255,.16)!important;
 box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 2px 8px rgba(0,0,0,.3);
 transition:transform .14s ease,border-color .18s ease,box-shadow .18s ease;
}
.chip:hover{border-color:rgba(255,209,102,.48)!important}
.chip.on{
 background:linear-gradient(180deg,#ffe594 0%,#f5b841 55%,#d48814 100%)!important;
 color:#1a1004!important;
 border-color:#fff0b3!important;
 box-shadow:inset 0 1px 0 rgba(255,255,255,.65),0 0 16px rgba(255,196,64,.42)!important;
}

/* === Cartes RPG ornées (Boutique, Reliques, Coffres, Forge, Dragons) === */
.chestc,.endbox,.rules li,.xbox{
 position:relative;overflow:hidden;
 background:
  radial-gradient(ellipse 85% 50% at 50% 0%,rgba(255,209,102,.10) 0%,transparent 65%),
  linear-gradient(180deg,rgba(32,23,58,.92) 0%,rgba(16,11,32,.96) 100%)!important;
 border:1px solid rgba(255,214,128,.22)!important;
 box-shadow:
  inset 0 1px 0 rgba(255,240,196,.24),
  inset 0 -1px 0 rgba(0,0,0,.65),
  0 10px 28px rgba(0,0,0,.52)!important;
 transition:transform .18s ease,border-color .2s ease,box-shadow .2s ease;
}
.chestc::before{
 content:'';position:absolute;inset:0;pointer-events:none;border-radius:inherit;
 background:radial-gradient(circle at 50% 24%,rgba(255,216,120,.12),transparent 54%);
}
.chestc:hover{
 transform:translateY(-3px);
 border-color:rgba(255,214,128,.54)!important;
 box-shadow:
  inset 0 1px 0 rgba(255,245,210,.36),
  0 14px 32px rgba(0,0,0,.62),
  0 0 22px rgba(255,196,64,.18)!important;
}
.chestc h3{
 text-shadow:0 2px 6px rgba(0,0,0,.75);
 letter-spacing:.01em;
}

/* === Boutons dorés sculptés AAA === */
.btn:not(.ghost){
 position:relative;overflow:hidden;
 background:linear-gradient(180deg,#ffea9f 0%,#f7be44 52%,#d68714 100%)!important;
 color:#1c1003!important;
 border:1px solid #fff2ba!important;
 box-shadow:
  inset 0 1px 0 rgba(255,255,255,.75),
  inset 0 -3px 0 rgba(120,62,4,.55),
  0 5px 14px rgba(0,0,0,.48),
  0 0 14px rgba(255,196,64,.22)!important;
 text-shadow:0 1px 0 rgba(255,244,196,.55);
 transition:transform .14s ease,filter .16s ease,box-shadow .16s ease;
}
.btn:not(.ghost):not(:disabled):hover{
 filter:brightness(1.07);
 box-shadow:
  inset 0 1px 0 rgba(255,255,255,.88),
  inset 0 -3px 0 rgba(120,62,4,.55),
  0 7px 18px rgba(0,0,0,.55),
  0 0 22px rgba(255,204,74,.45)!important;
}
.btn:not(.ghost):not(:disabled):active{transform:translateY(1px) scale(.98)}
.btn:disabled{
 opacity:.45;filter:grayscale(.4);
 box-shadow:none!important;
}
.btn.ghost{
 background:linear-gradient(180deg,rgba(48,36,84,.65),rgba(24,16,46,.78))!important;
 border:1px solid rgba(255,224,160,.22)!important;
 box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 3px 10px rgba(0,0,0,.35);
}

/* === Conteneurs d'icônes RPG remplacées (.coin, .chest, .gic.xl) === */
.ui-art-wrap{
 background:none!important;border:0!important;box-shadow:none!important;
 transform:none!important;border-radius:0!important;
 display:flex!important;align-items:center;justify-content:center;
 filter:drop-shadow(0 6px 12px rgba(0,0,0,.62));
}
.ui-art-wrap::before,.ui-art-wrap::after{display:none!important;content:none!important}
.ui-art-wrap svg{display:block;width:100%;height:100%;overflow:visible}
.chest.ui-art-wrap{width:116px!important;height:96px!important;margin:6px auto 0!important}
.chest.sm.ui-art-wrap{width:46px!important;height:38px!important;margin:0!important;flex:none}
.coin.ui-art-wrap{width:38px!important;height:38px!important;flex:none}
.coin.xl.ui-art-wrap{width:96px!important;height:96px!important;margin:6px auto 0!important}
.gic.ui-art-wrap{width:42px!important;height:42px!important;padding:0!important;flex:none}
.gic.xl.ui-art-wrap{width:92px!important;height:92px!important;margin:8px auto 0!important;padding:0!important}
html.short .chest.ui-art-wrap{width:92px!important;height:76px!important;margin:2px auto 0!important;transform:none!important}
html.short .chest.sm.ui-art-wrap{width:42px!important;height:35px!important;margin:0!important}
html.short .coin.xl.ui-art-wrap,html.short .gic.xl.ui-art-wrap{width:76px!important;height:76px!important;margin:2px auto 0!important}

/* === Cadres RPG AAA pour les 120 icônes d'attaques (.ati) === */
.ati{
 box-shadow:
  inset 0 1px 0 rgba(255,244,214,.55),
  inset 0 -2px 5px rgba(0,0,0,.78),
  0 0 0 1.5px rgba(232,196,120,.72),
  0 3px 10px rgba(0,0,0,.72)!important;
 transition:transform .16s ease,box-shadow .18s ease,filter .18s ease;
}
.ati::after{
 content:'';position:absolute;inset:0;pointer-events:none;border-radius:inherit;
 background:linear-gradient(142deg,rgba(255,255,255,.26) 0%,rgba(255,255,255,.04) 36%,transparent 52%,rgba(0,0,0,.38) 100%);
}
.ab:not(:disabled):hover>.ati{transform:scale(1.04)}
.ab:not(:disabled):active>.ati{transform:scale(.95)}
.ati em{
 background:radial-gradient(circle,rgba(12,8,24,.68) 0%,rgba(5,3,12,.84) 100%)!important;
 color:#fff6d6!important;
 text-shadow:0 2px 6px #000,0 0 10px rgba(255,190,80,.55)!important;
}
.ati u{
 background:linear-gradient(180deg,rgba(10,6,22,.78),rgba(24,12,48,.68))!important;
 border-bottom:2px solid #e0aaff!important;
 box-shadow:0 1px 8px rgba(199,125,255,.65);
}

/* === Boutons d'attaques & Aura d'Ultime prêt === */
.ab{
 background:linear-gradient(180deg,rgba(255,255,255,.1),rgba(14,10,28,.55))!important;
 box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 3px 10px rgba(0,0,0,.45);
 transition:transform .14s ease,border-color .18s ease,box-shadow .18s ease;
}
.ab:not(:disabled):active{transform:translateY(1px) scale(.985)}
.ab.on{
 background:linear-gradient(135deg,rgba(255,209,102,.22),rgba(255,138,42,.12))!important;
 box-shadow:inset 0 1px 0 rgba(255,244,200,.35),0 0 16px rgba(255,209,102,.35)!important;
}
@keyframes ultPulse{
 0%,100%{box-shadow:0 0 0 2.5px #ffd166,0 0 14px rgba(255,196,64,.8),0 0 26px rgba(255,120,30,.45)}
 50%{box-shadow:0 0 0 3px #fff1a8,0 0 22px rgba(255,214,90,1),0 0 36px rgba(255,140,40,.75)}
}
@keyframes ultSweep{
 0%{transform:translateX(-140%) skewX(-24deg)}
 45%,100%{transform:translateX(220%) skewX(-24deg)}
}
.ab.ult.rdy{
 position:relative;overflow:hidden;
 border-color:#ffd166!important;
 background:linear-gradient(125deg,rgba(255,190,60,.26),rgba(199,125,255,.22),rgba(255,120,40,.2))!important;
 box-shadow:inset 0 1px 0 rgba(255,248,210,.45),0 0 18px rgba(255,196,64,.4)!important;
}
.ab.ult.rdy::before{
 content:'';position:absolute;inset:0;width:45%;pointer-events:none;
 background:linear-gradient(90deg,transparent,rgba(255,245,195,.36),transparent);
 animation:ultSweep 2.6s ease-in-out infinite;
}
.ab.ult.rdy>.ati{animation:ultPulse 1.8s ease-in-out infinite!important}

/* === Bandeau de lancer d'attaque (.cast) === */
.cast{
 text-shadow:0 3px 0 rgba(0,0,0,.85),0 0 20px rgba(255,170,60,.55),0 6px 22px rgba(0,0,0,.9)!important;
 letter-spacing:.03em;
}
.cast.ult{
 text-shadow:0 4px 0 rgba(0,0,0,.92),0 0 28px rgba(255,210,80,.9),0 0 48px rgba(199,125,255,.65)!important;
}
.cast>.ati.c{
 box-shadow:0 0 0 2px rgba(255,220,130,.9),0 0 16px rgba(255,180,60,.75),0 4px 12px #000!important;
}

/* === Barres de vie & énergie plus nettes === */
.hp{
 height:9px!important;border-radius:99px!important;
 background:linear-gradient(180deg,#080510,#1a122b)!important;
 border:1px solid rgba(255,255,255,.14);
 box-shadow:inset 0 2px 4px rgba(0,0,0,.9),0 1px 0 rgba(255,255,255,.12);
}
.hp i{
 background:linear-gradient(180deg,#a6ffbe 0%,#3ee07a 48%,#1b8f48 100%)!important;
 box-shadow:inset 0 1px 0 rgba(255,255,255,.65),0 0 8px rgba(62,224,122,.45);
 border-radius:99px;
}
.lb.t1 .hp i{
 background:linear-gradient(180deg,#ff9e9e 0%,#f04452 48%,#9e1424 100%)!important;
 box-shadow:inset 0 1px 0 rgba(255,220,220,.55),0 0 8px rgba(240,68,82,.45);
}
.tmb{
 height:4px!important;border-radius:99px!important;
 background:rgba(0,0,0,.65)!important;
 box-shadow:inset 0 1px 2px rgba(0,0,0,.85);
}
.tmb i{
 background:linear-gradient(90deg,#f59e0b,#ffe57f)!important;
 box-shadow:0 0 6px rgba(255,214,90,.65);
}

/* === HUD DE COMBAT AAA — Plaques d'unités (.lb) === */
.lb{
 background:linear-gradient(180deg,rgba(24,17,46,.90) 0%,rgba(10,7,22,.94) 100%)!important;
 backdrop-filter:blur(6px);
 border-radius:11px!important;
 border:1.5px solid rgba(255,255,255,.18)!important;
 box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 6px 16px rgba(0,0,0,.65)!important;
}
.lb.t0{
 border-color:rgba(95,180,255,.65)!important;
 box-shadow:inset 0 1px 0 rgba(180,230,255,.35),0 5px 14px rgba(0,0,0,.65),0 0 12px rgba(72,152,255,.22)!important;
}
.lb.t1{
 border-color:rgba(255,104,116,.62)!important;
 box-shadow:inset 0 1px 0 rgba(255,190,196,.28),0 5px 14px rgba(0,0,0,.65),0 0 12px rgba(240,68,82,.22)!important;
}
.lb.active{
 border-color:#ffd166!important;
 box-shadow:inset 0 1px 0 rgba(255,248,210,.55),0 0 0 1.5px rgba(255,209,102,.65),0 0 22px rgba(255,196,64,.55),0 6px 16px rgba(0,0,0,.7)!important;
}
.lb .row{
 text-shadow:0 1px 3px rgba(0,0,0,.9);
 letter-spacing:.02em;
}
.ef{
 border:1px solid rgba(255,255,255,.24);
 box-shadow:0 2px 6px rgba(0,0,0,.55);
 text-shadow:0 1px 2px rgba(0,0,0,.75);
}

/* === HUD DE COMBAT AAA — Console d'actions en bas (.act) === */
.act{
 background:
  linear-gradient(90deg,transparent 0%,rgba(255,209,102,.10) 50%,transparent 100%),
  linear-gradient(180deg,rgba(24,16,46,.94) 0%,rgba(11,7,22,.98) 100%)!important;
 backdrop-filter:blur(12px)!important;
 border-top:2px solid rgba(255,209,102,.55)!important;
 box-shadow:0 -8px 28px rgba(0,0,0,.68),inset 0 1px 0 rgba(255,245,200,.26)!important;
}
.act.t0{border-top-color:#5fb4ff!important;box-shadow:0 -8px 28px rgba(0,0,0,.68),0 -2px 18px rgba(72,152,255,.22),inset 0 1px 0 rgba(190,230,255,.32)!important}
.act.t1{border-top-color:#ff6874!important;box-shadow:0 -8px 28px rgba(0,0,0,.68),0 -2px 18px rgba(240,68,82,.22),inset 0 1px 0 rgba(255,196,200,.32)!important}
.who .por{
 box-shadow:0 0 0 2.5px #ffd166,0 0 14px rgba(255,196,64,.5),0 4px 10px rgba(0,0,0,.7)!important;
}
.who b{text-shadow:0 2px 5px rgba(0,0,0,.85);letter-spacing:.02em}
.hint{
 background:linear-gradient(90deg,transparent,rgba(14,9,28,.82) 18%,rgba(14,9,28,.82) 82%,transparent);
 padding:3px 14px;border-radius:99px;
 text-shadow:0 1px 4px rgba(0,0,0,.95);
 letter-spacing:.01em;
}

/* === HUD DE COMBAT AAA — Barre supérieure & journal (.logbox, .btop, .turn, .ord) === */
.logbox{
 background:linear-gradient(180deg,rgba(22,15,44,.86),rgba(12,8,26,.82))!important;
 border:1px solid rgba(255,214,128,.24);
 box-shadow:0 6px 20px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.14);
 backdrop-filter:blur(8px);
}
.turn{
 background:linear-gradient(180deg,rgba(26,18,52,.92),rgba(12,8,26,.94))!important;
 border:1.5px solid rgba(255,209,102,.48)!important;
 box-shadow:0 4px 16px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,244,200,.24)!important;
 text-shadow:0 1px 4px rgba(0,0,0,.85);
}
.ordt,.ord{
 background:linear-gradient(180deg,rgba(24,16,46,.92),rgba(11,7,22,.95))!important;
 border-color:rgba(255,209,102,.32)!important;
 box-shadow:-4px 0 18px rgba(0,0,0,.6)!important;
}
.o.now{
 box-shadow:0 0 0 2.5px #ffd166,0 0 14px rgba(255,204,74,.75)!important;
}

/* === Emblèmes vectoriels SVG intégrés dans les badges d'éléments === */
.ui-ico{
 display:inline-block;width:1.05em;height:1.05em;vertical-align:-.18em;margin-right:4px;
 filter:drop-shadow(0 1px 2px rgba(0,0,0,.75));flex:none;
}
.ui-ico svg{display:block;width:100%;height:100%}
.el{
 display:inline-flex!important;align-items:center;
 box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 1px 4px rgba(0,0,0,.45);
}
`;

  const ICO_SRC=k=>k.startsWith('shop:')?`img/${/^(chest_bois|chest_argent|chest_or|chest_legende|chest_magique|forge_caisse|forge_maitre|forge_recyclage|frag_0|gems_320|rel_tome|gold_500)$/.test(k.slice(5))?'icons/sh_'+k.slice(5)+'.webp?v=296':'shop/'+k.slice(5)+'.webp'}`:`img/icons/${k}.webp?v=296`;
  const rpgImg=(k,cls='',alt='')=>`<img class="rpg-ic${cls?' '+cls:''}" src="${ICO_SRC(k)}" alt="${alt}" loading="lazy" draggable="false">`;
  const EL_ICO_IMG={feu:rpgImg('el_feu','sm'),eau:rpgImg('el_eau','sm'),nature:rpgImg('el_nature','sm'),lumiere:rpgImg('el_lumiere','sm'),ombre:rpgImg('el_ombre','sm')};

/* === Icônes RPG peintes (.rpg-ic) === */
const EXTRA_IC_CSS=`
.rpg-ic{display:inline-block;width:1.28em;height:1.28em;object-fit:cover;border-radius:6px;vertical-align:-.24em;flex:none;box-shadow:0 1px 4px rgba(0,0,0,.62),0 0 0 1px rgba(255,216,130,.36);pointer-events:none}
.rpg-ic.xs{width:16px;height:16px;border-radius:4px;vertical-align:-3px}
.rpg-ic.sm{width:19px;height:19px;border-radius:5px;vertical-align:-4px}
.rpg-ic.md{width:24px;height:24px;border-radius:7px;vertical-align:-6px}
.rpg-ic.lg{width:38px;height:38px;border-radius:10px;vertical-align:middle}
.rpg-ic.xl{width:54px;height:54px;border-radius:13px;vertical-align:middle}
.rpg-ic.hero{width:62px;height:62px;border-radius:14px;vertical-align:middle}
.rpg-ic.round{border-radius:50%}
.rpg-gear-img{display:block;width:100%;height:100%;object-fit:cover;border-radius:inherit;pointer-events:none}
.eq-fk .rpg-gear-img{width:24px;height:24px;border-radius:6px}
.sfx-slot-pill .rpg-gear-img{width:14px!important;height:14px!important;flex:none;border-radius:3px}
.gic{position:relative;padding:0!important;background:#100a24!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 3px 10px rgba(0,0,0,.55)!important}
.gic.eq-vide{opacity:.48;filter:saturate(.35) brightness(.78)}
.gic.r0{border:1.5px solid rgba(180,192,212,.55)!important}
.gic.r1{border:1.5px solid #4ade80!important;box-shadow:0 0 10px rgba(74,222,128,.35),0 3px 10px rgba(0,0,0,.55)!important}
.gic.r2{border:1.5px solid #c084fc!important;box-shadow:0 0 12px rgba(192,132,252,.45),0 3px 10px rgba(0,0,0,.55)!important}
.gic.r3{border:1.5px solid #ffd166!important;box-shadow:0 0 14px rgba(255,209,102,.58),0 3px 10px rgba(0,0,0,.55)!important}
.gic>i{z-index:2;box-shadow:0 1px 4px rgba(0,0,0,.85)}
.gic.ui-art-wrap{overflow:hidden}
.ui-art-wrap img{display:block;width:100%;height:100%;object-fit:cover;border-radius:12px;box-shadow:0 4px 14px rgba(0,0,0,.62),0 0 0 1.5px rgba(255,216,130,.38)}
.coin.ui-art-wrap img{border-radius:9px}
.chest.ui-art-wrap{width:96px!important;height:96px!important}
.chest.sm.ui-art-wrap{width:42px!important;height:42px!important}
.wico-img{width:18px;height:18px;border-radius:5px;object-fit:cover;vertical-align:-4px;margin-right:4px;box-shadow:0 1px 3px rgba(0,0,0,.55),0 0 0 1px rgba(255,216,130,.3);flex:none}
.res>span,.hubres>span{display:inline-flex;align-items:center;gap:5px}
.res .gold::before,.res .gem::before,.hubres .gold::before,.hubres .gem::before{display:none!important;content:none!important}
.ui-ico{display:inline-flex;align-items:center;width:16px;height:16px;margin-right:4px;vertical-align:-3px}
.ui-ico img{width:100%;height:100%;object-fit:cover;border-radius:4px;box-shadow:0 1px 3px rgba(0,0,0,.65)}
`;

 const st=document.createElement('style');st.id='icones-ui-css';st.textContent=css+EXTRA_IC_CSS;
 (document.head||document.documentElement).appendChild(st);

 const EL_MAP={feu:'feu',eau:'eau',nature:'nature','lumière':'lumiere',lumiere:'lumiere',ombre:'ombre'};

 function enhance(root){
  if(!root||!root.querySelectorAll)return;

  // 1) Emblèmes d'éléments peints (.el)
  const els=root.querySelectorAll('.el:not([data-ui-ico])');
  for(let i=0;i<els.length;i++){
   const el=els[i];
   el.setAttribute('data-ui-ico','1');
   const txt=(el.textContent||'').trim().toLowerCase();
   const k=EL_MAP[txt];
   if(k&&EL_ICO_IMG[k]){
    const sp=document.createElement('span');
    sp.className='ui-ico';sp.innerHTML=EL_ICO_IMG[k];
    el.prepend(sp);
   }
  }

  // 2) Pièces d'or, Bourses, Gemmes, Perles, Médailles & Acier (.coin — icônes RPG peintes)
  const coins=root.querySelectorAll('.coin:not([data-ui-art])');
  for(let i=0;i<coins.length;i++){
   const el=coins[i];
   el.setAttribute('data-ui-art','1');
   el.classList.add('ui-art-wrap');
   if(el.classList.contains('gm'))el.innerHTML=rpgImg('res_gem');
   else if(el.classList.contains('pe'))el.innerHTML=rpgImg('res_pearl');
   else if(el.classList.contains('md'))el.innerHTML=rpgImg('res_medal');
   else if(el.classList.contains('st'))el.innerHTML=rpgImg('res_steel');
   else if(el.classList.contains('xl'))el.innerHTML=rpgImg('shop:gold_500');
   else el.innerHTML=rpgImg('res_gold');
  }

  // 3) Coffres peints (.chest et .chest.sm dans le butin)
  const chests=root.querySelectorAll('.chest:not([data-ui-art])');
  for(let i=0;i<chests.length;i++){
   const el=chests[i];
   el.setAttribute('data-ui-art','1');
   const col=(el.style.getPropertyValue('--c')||getComputedStyle(el).getPropertyValue('--c')||'#ffd166').trim().toLowerCase();
   let key='shop:chest_or';
   if(el.classList.contains('mg'))key='shop:chest_magique';
   else if(col==='#a8744a')key='shop:chest_bois';
   else if(col==='#c9d3e0')key='shop:chest_argent';
   else if(col==='#c77dff')key='shop:chest_legende';
   else if(col==='#3fe0d0')key='shop:chest_magique';
   el.classList.add('ui-art-wrap');
   el.innerHTML=rpgImg(key);
  }

  // 4) Icônes de Boutique & Butin : Tome, Forge, Recyclage, Fragments, Cartes (.gic sans image déjà montée)
  const gics=root.querySelectorAll('.gic:not([data-ui-art])');
  for(let i=0;i<gics.length;i++){
   const el=gics[i];
   el.setAttribute('data-ui-art','1');
   if(el.querySelector('img'))continue;
   const card=el.closest('.chestc,.bt-g,.lt,.gi');
   const title=(card?(card.querySelector('h3,b,.bt-tx')||card).textContent:'').toLowerCase();
   const raw=(el.textContent||'').trim();
   const rar=el.classList.contains('r3')?'r3':el.classList.contains('r2')?'r2':el.classList.contains('r1')?'r1':'r0';
   let key=null;
   if(raw==='★'||title.includes('tome'))key='shop:rel_tome';
   else if(title.includes('forge')||title.includes('caisse de ma'))key=(rar==='r3'||title.includes('maître'))?'shop:forge_maitre':'shop:forge_caisse';
   else if(title.includes('recycl'))key='shop:forge_recyclage';
   else if(title.includes('fragment'))key='shop:frag_0';
   else if(title.includes('griffe')||title.includes('croc'))key='gear_griffes';
   else if(title.includes('écaille')||title.includes('ecaille')||title.includes('cuirasse'))key='gear_ecailles';
   else if(title.includes('aile'))key='gear_ailes';
   else if(title.includes('cœur')||title.includes('coeur'))key='gear_coeur';
   else if(title.includes('corne'))key='gear_cornes';
   else if(title.includes('amulette')||title.includes('talisman'))key='gear_amulette';
   if(!key&&title.includes('carte')){el.classList.add('ui-art-wrap');el.innerHTML=cardSVG();continue}
   if(key){
    el.classList.add('ui-art-wrap');
    el.innerHTML=rpgImg(key);
   }
  }
 }

 let raf=0;
 const obs=new MutationObserver(()=>{
  if(raf)return;
  raf=requestAnimationFrame(()=>{raf=0;enhance(document.body)});
 });
 const start=()=>{
  enhance(document.body);
  if(document.body)obs.observe(document.body,{childList:true,subtree:true});
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
 else start();

 window.IconesUI={img:rpgImg,src:ICO_SRC,svg:SVG,enhance,goldPouchSVG,gemSVG,tomeSVG,chestSVG};
})();
