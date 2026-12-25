/* Charte de l'interface (v296) : icônes détourées, fonds peints, titres, cartes, boutons, combat, fin de combat.
   Téléphone tenu debout (html.rot) : seules les icônes changent. Chargé en dernier : passe par-dessus les autres styles. */
(()=>{const s=document.createElement('style');s.id='charte-css';s.textContent=`
/* 1. icônes détourées : plus de tuile noire. Les marges négatives compensent l'agrandissement : la place prise à l'écran ne change pas */
html .rpg-ic,html .wico-img,html .ui-ico img,html .rpg-gear-img{box-shadow:none!important;border-radius:0!important;object-fit:contain!important;background:none!important}
html .rpg-ic.xs{width:19px;height:19px;margin:-1.5px 0 -1.5px -3px}
html .mai-cost .rpg-ic.xs{margin:-1.5px 1px}
html .rpg-ic.sm{width:22px;height:22px;margin:-1.5px 0 -1.5px -3px}
html .wico-img{width:24px;height:24px;margin:-3px 1px -3px -3px}
html .ui-ico .rpg-ic{width:20px;height:20px;margin:-2px 0 -2px -4px}
html .qg-res .rpg-ic,html .en2-svg.rpg-ic,html .en2-rsvg.rpg-ic{margin:0}
html #onb-qg-dock .od-ico img,html #onb-qg-dock .oh-hico img,html .od-ic img.onb-art,html .od-card.grand .od-ic img.onb-art,html .onb-art.hd,html .ui-art-wrap img,html .ar-rk-ico img{box-shadow:none!important;border-radius:0!important;object-fit:contain!important}
html .od-ic img.onb-art,html .ui-art-wrap img,html .ar-rk-ico img{filter:drop-shadow(0 3px 4px rgba(0,0,0,.5))}
html .qg-pin .qgi img,html .qg-card .ci img,html .qg-ico img{object-fit:contain;border-radius:0}
html .ar-rk-ico{background:none!important;border-color:transparent!important;box-shadow:none!important}
html .gic:has(.rpg-gear-img),html .gic:has(.rpg-ic){background:radial-gradient(circle at 50% 35%,#4a3a7c,#171030 85%)!important}
html .od-ic{background:none!important;border-color:transparent!important;box-shadow:none!important}
html .od-ic img.onb-art{width:56px;height:56px;margin:-5px}html .od-card.grand .od-ic img.onb-art{width:72px;height:72px;margin:-7px}
html.short .od-ic img.onb-art{width:40px;height:40px;margin:-4px}html.short .od-card.grand .od-ic img.onb-art{width:50px;height:50px;margin:-5px}
/* 2. fonds peints des menus (calque fixe) ; --voile = [haut, milieu, bas] : plus sombre là où du texte est posé sans carte */
html:not(.rot) body[data-sc]:not(.viewer):not(.battle)::after{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(180deg,rgba(14,8,32,var(--v1,.45)),rgba(14,8,32,var(--v2,.62)) 45%,rgba(9,5,22,var(--v3,.88))),var(--fondm,none) center/cover no-repeat}
body[data-sc=dragons],body[data-sc=acct],body[data-sc=compte]{--fondm:url(img/menus/dragons.webp?v=296)}
body[data-sc=dragons]{--v1:.58;--v2:.72}body[data-sc=acct],body[data-sc=compte]{--v1:.62;--v2:.76}
body[data-sc=chests],body[data-sc=shop],body[data-sc=open]{--fondm:url(img/menus/coffres.webp?v=296)}
body[data-sc=equip],body[data-sc=atelier],body[data-sc=recherche]{--fondm:url(img/menus/forge.webp?v=296)}
body[data-sc=quests]{--fondm:url(img/menus/quetes.webp?v=296);--v1:.68;--v2:.78;--v3:.9}
body[data-sc=evt]{--fondm:url(img/menus/evt.webp?v=296);--v1:.68;--v2:.7}
body[data-sc=exp]{--fondm:url(img/menus/exp.webp?v=296);--v1:.66;--v2:.76}
body[data-sc=tri]{--fondm:url(img/menus/epreuves.webp?v=296);--v1:.74;--v2:.82;--v3:.92}
body[data-sc=camps]{--fondm:url(img/menus/camps.webp?v=296);--v1:.7;--v2:.8}
body[data-sc=duel],body[data-sc=draft]{--fondm:url(img/menus/duel.webp?v=296);--v1:.66;--v2:.76}
/* 3. titres dorés */
html:not(.rot) .top .ttl2{font:400 24px/1.4 Anton,Impact,sans-serif;letter-spacing:.02em;background:linear-gradient(180deg,#fff3cf 25%,#ffd166 65%,#e8a63a);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:none;filter:drop-shadow(0 2px 2px rgba(0,0,0,.6))}
html.short:not(.rot) .top .ttl2{font-size:16px}
@media(max-width:720px){html.short:not(.rot) .top .ttl2{font-size:14px;letter-spacing:0;margin-left:3px}}
html:not(.rot) .pg>h3,html:not(.rot) main>h3{display:flex;align-items:center;gap:12px;color:#ffe6b0;letter-spacing:.02em}
html:not(.rot) .pg>h3::after,html:not(.rot) main>h3::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(255,209,102,.34),transparent)}
/* 4. cartes et lignes : un seul fond, une seule ombre */
html:not(.rot) :is(.dcard,.chestc,.qi,.djf){background:linear-gradient(180deg,rgba(38,28,68,.9),rgba(16,11,34,.94));box-shadow:0 6px 18px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,240,205,.12)}
html:not(.rot) :is(.chestc,.qi,.djf:not(.done)){border-color:rgba(255,224,170,.18)}
html:not(.rot) .dcard.rL{box-shadow:0 6px 18px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,240,205,.12),0 0 18px rgba(255,179,71,.22)}
/* 5. l'or plein = l'action principale ; bouton répété dans une liste ou action secondaire : contour doré ; bouton indisponible lisible */
html:not(.rot) .btn:is(.atl-go,[data-x=xsim],[data-x=xsimall]):not(.ghost):not(:disabled){background:linear-gradient(180deg,rgba(255,209,102,.18),rgba(255,170,50,.09))!important;color:#ffe08a!important;border:1px solid rgba(255,209,102,.6)!important;box-shadow:inset 0 1px 0 rgba(255,244,200,.2)!important;text-shadow:none}
html:not(.rot) .btn:disabled{background:rgba(60,48,96,.5)!important;color:#c3b8dd!important;border-color:rgba(255,255,255,.14)!important;box-shadow:none!important;text-shadow:none!important;opacity:.85!important;filter:none!important}
/* 6. coffres : les 5 sur une ligne dès 1060 px, boutons à la même hauteur (le texte des chances garde son écart) */
html:not(.short):not(.rot) .chests{grid-template-columns:repeat(auto-fit,minmax(190px,1fr))}
html:not(.short):not(.rot) .chests>.chestc{display:flex;flex-direction:column;align-items:center}
html:not(.short):not(.rot) .chests>.chestc .odds{margin-bottom:auto;padding-bottom:14px}
/* 7. combat : l'arène visible derrière la barre, attaques au centre (grand écran). Journal : fond presque opaque (il passe sur les fiches de vie et l'encart du boss), bords fondus sur 12 px, à la largeur de son texte sur grand écran */
html:not(.short):not(.rot):not(.w900) body.battle:not(.bbx) .act{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)!important;padding-top:14px!important;border-top:0!important;box-shadow:none!important;background:linear-gradient(180deg,rgba(12,7,26,0),rgba(12,7,26,.72) 14%,rgba(12,7,26,.9) 40%,rgba(9,5,20,.96))!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
html.abv:not(.short):not(.rot):not(.w900) body.battle .act .ab.abv{width:80px;height:80px}
html.abv:not(.rot) body.battle .act .ab.abv.ult:not(.rdy):not(.mu)>.ati{filter:saturate(.8) brightness(.95)}
html:not(.short):not(.rot) body.battle .act .who .por{width:58px;height:58px}
html:not(.short):not(.rot) body.battle .act.t0 .who .por{box-shadow:0 0 0 2.5px #5fb4ff,0 0 14px rgba(72,152,255,.5)!important}
html:not(.short):not(.rot) body.battle .act.t1 .who .por{box-shadow:0 0 0 2.5px #ff6874,0 0 14px rgba(240,68,82,.5)!important}
html:not(.short):not(.rot) body.battle .act .who b{font:400 20px/1.2 Anton,Impact,sans-serif;letter-spacing:.02em}
html:not(.rot) body.battle .top{background:linear-gradient(180deg,rgba(12,7,26,.94),rgba(12,7,26,.72) 70%,rgba(12,7,26,0))!important;border-bottom:0!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
html:not(.rot) body.battle .logbox{background:linear-gradient(90deg,transparent,rgba(14,9,30,.95) 12px,rgba(14,9,30,.95) calc(100% - 12px),transparent)!important;border:0!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;border-radius:0;text-shadow:0 1px 3px #000}
html:not(.short):not(.rot) body.battle:not(.gfight) .logbox{width:max-content;max-width:min(560px,calc(var(--vw)*94));padding-left:22px;padding-right:22px}
html:not(.short):not(.rot) body.battle:not(.gfight):has(.djr-bbar) .logbox{max-width:clamp(230px,calc(var(--vw)*21),400px)}
@media(max-width:1240px){html:not(.short):not(.rot) body.battle:has(.djr-bbar) .logbox{top:112px}}
@media(max-width:1500px){html:not(.short):not(.rot) body.battle:not(.gfight):has(#onb-pro-banner) .logbox{max-width:290px}}
html:not(.rot) #onb-tut.cbt{background:rgba(18,11,38,.97)!important}
html:not(.short):not(.rot) body.battle:not(.bbx) .act .fxline{text-shadow:0 1px 3px #000,0 0 6px #000;color:#efe8ff}
/* 8. fin de combat : victoire dorée avec rayons, défaite rouge sombre (butin.js : bt-v / bt-d) */
html:not(.rot) .bt:is(.bt-v,.bt-d) .bt-in{border-width:1.5px;background:linear-gradient(180deg,rgba(56,37,98,.97),rgba(18,11,38,.98));box-shadow:0 0 0 5px rgba(12,7,26,.6),0 0 80px rgba(255,190,70,.3),0 22px 60px rgba(0,0,0,.7)}
html:not(.rot) .bt:is(.bt-v,.bt-d) .bt-h{justify-content:center;text-align:center}
html:not(.rot) .bt:is(.bt-v,.bt-d) .bt-h h2{font-size:54px;line-height:1.4;margin:-10px 0;letter-spacing:.05em;text-transform:uppercase;text-shadow:none;background:linear-gradient(180deg,#fffbe6 20%,#ffd166 60%,#d98a1e);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 3px 2px rgba(0,0,0,.65))}
html.short:not(.rot) .bt:is(.bt-v,.bt-d) .bt-h h2{font-size:32px;margin:-6px 0}
html:not(.rot) .bt.bt-v .bt-g:not(.bt-eq):not(.bt-new):not(.bt-uk){background:linear-gradient(180deg,rgba(255,240,205,.13),rgba(255,255,255,.05));box-shadow:inset 0 0 0 1px rgba(255,224,170,.14)}
html:not(.rot) .bt.bt-v::before{content:"";position:absolute;inset:0;pointer-events:none;background:repeating-conic-gradient(from 0deg at 50% 45%,rgba(255,214,120,.16) 0 7deg,transparent 9deg 18deg);-webkit-mask:radial-gradient(circle at 50% 45%,#000 15%,transparent 65%);mask:radial-gradient(circle at 50% 45%,#000 15%,transparent 65%)}
html:not(.rot) .bt.bt-d .bt-in{background:linear-gradient(180deg,rgba(66,18,36,.97),rgba(18,8,20,.98));border-color:rgba(255,96,110,.55);box-shadow:0 0 0 5px rgba(12,7,26,.6),0 0 70px rgba(220,40,60,.25)}
html:not(.rot) .bt.bt-d .bt-h h2{background-image:linear-gradient(180deg,#ffe9e9 20%,#ff8a92 60%,#c23a4c)}
/* Raid de guilde, grand écran : la jauge du boss et le bandeau du tour se posent au-dessus des attaques, plus sur elles */
html:not(.short):not(.rot) .gld-bossbar{bottom:calc(146px + var(--sb,0px))}html:not(.short):not(.rot) .gld-turn-banner{bottom:calc(202px + var(--sb,0px))}
/* 8 bis. les fins de combat restées dans l'ancienne boîte (Arène, Événements, Guilde, partie en ligne) : même titre, même encadré. Le duel sur le même écran (bouton « rematch ») garde la sienne : t1 y veut dire « camp orange », pas « perdu » */
html:not(.rot) .endbox:is(.t0,.t1):not(:has([data-act=rematch])){--eb:linear-gradient(180deg,rgba(56,37,98,.97),rgba(18,11,38,.98));background:var(--eb)!important;border:1.5px solid var(--gold)!important;box-shadow:0 0 0 5px rgba(12,7,26,.6),0 0 80px rgba(255,190,70,.3),0 22px 60px rgba(0,0,0,.7)!important}
html:not(.short):not(.rot) .endbox:is(.t0,.t1):not(:has([data-act=rematch])){max-width:620px}
html:not(.rot) .endbox.t1:not(:has([data-act=rematch])){--eb:linear-gradient(180deg,rgba(66,18,36,.97),rgba(18,8,20,.98));border-color:rgba(255,96,110,.55)!important;box-shadow:0 0 0 5px rgba(12,7,26,.6),0 0 70px rgba(220,40,60,.25)!important}
html:not(.rot) .endbox:is(.t0,.t1):not(:has([data-act=rematch]))>h2{font-size:32px;line-height:1.4;margin:-2px 0 0;letter-spacing:.02em;text-wrap:balance;text-transform:uppercase;text-shadow:none;background:linear-gradient(180deg,#fffbe6 20%,#ffd166 60%,#d98a1e);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 3px 2px rgba(0,0,0,.65))}
html:not(.rot) .endbox.t1:not(:has([data-act=rematch]))>h2{background-image:linear-gradient(180deg,#ffe9e9 20%,#ff8a92 60%,#c23a4c)}
html.short:not(.rot) .endbox:is(.t0,.t1):not(:has([data-act=rematch]))>h2{font-size:26px;margin:-3px 0 0}
html:not(.rot) .endbox.t1:not(:has([data-act=rematch])) .rowb{background:rgb(19,8,21)}
/* 7 bis. Caverne sur grand écran : jauges sous la barre du haut (68 px) */
html:not(.short):not(.rot) .en2-bar.fixed.pos-tr{top:calc(78px + var(--st,0px))}
html:not(.rot) .mode .rowb.colb,html.short:not(.rot) .mode>.rowb:has([data-x="xgo"]),html.short:not(.rot) .mode>.rowb:has([data-x="tgo"]){background:linear-gradient(180deg,rgba(14,9,28,0),rgba(14,9,28,.96) 9px,rgba(14,9,28,.96));border-radius:0}
/* 9. pictogrammes (à la place des émojis, dessin identique sur tous les appareils) : <i class="pic pic-cad"></i> prend la couleur du texte */
.pic{display:inline-block;width:1.05em;height:1.05em;vertical-align:-.16em;background:currentColor;font-style:normal;flex:none;-webkit-mask:var(--pic) center/contain no-repeat;mask:var(--pic) center/contain no-repeat}
.pic-cad{--pic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill-rule='evenodd' d='M7 10V7a5 5 0 0 1 10 0v3h1.5A1.5 1.5 0 0 1 20 11.500v8a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19.500v-8A1.500 1.500 0 0 1 5.500 10zm2.500 0h5V7a2.500 2.500 0 0 0-5 0zM12 13a1.800 1.800 0 0 0-1 3.300V18h2v-1.700A1.800 1.800 0 0 0 12 13z'/%3E%3C/svg%3E")}
.pic-sab{--pic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill-rule='evenodd' d='M5 2h14v3h-1.500c0 3.500-1.800 5.500-3.700 7 1.900 1.500 3.700 3.500 3.700 7H19v3H5v-3h1.500c0-3.500 1.800-5.500 3.700-7-1.900-1.500-3.700-3.500-3.700-7H5zM8.500 5c.1 2.700 1.700 4.300 3.500 5.500 1.800-1.200 3.400-2.800 3.500-5.500zM8.800 19h6.400c-.3-1.500-1.600-2.500-3.200-3-1.600.5-2.900 1.500-3.200 3z'/%3E%3C/svg%3E")}
.pic-ecl{--pic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M14 1L4 14h6l-1.500 9L20 9.500h-6.500z'/%3E%3C/svg%3E")}
.pic-cou{--pic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M2 7l5 4 5-7 5 7 5-4-2 10H4zM4 18.500h16V21H4z'/%3E%3C/svg%3E")}
/* 11. coffre ouvert : le nom et la rareté passent devant l'illustration, les étiquettes de butin ne se touchent plus */
html:not(.rot) #tir .ttx i{margin-top:3px}html:not(.short):not(.rot) #tir .tchips:not(.tmin){gap:12px 14px}
html:not(.rot) #tir .tart{z-index:0}html:not(.rot) #tir .ttx{z-index:2}
html:not(.rot) #tir .tchip{flex:none}html:not(.rot) #tir .tchip.bump{transform:scale(1.04)}
/* 13. Règles : le titre de chaque règle sur sa ligne, en or ; Camps : un chef par carte, textes à 13 px */
html:not(.rot) .qg-rules li>b:first-child{display:block;font:400 17px/1.35 Anton,Impact,sans-serif;letter-spacing:.02em;color:#ffd98a;margin-bottom:3px}
html:not(.short):not(.rot) .cpchefs .cpcl{padding:9px 12px;border-radius:14px;border:1px solid rgba(255,224,170,.16);background:linear-gradient(180deg,rgba(38,28,68,.8),rgba(16,11,34,.86));margin-bottom:8px}
html:not(.short):not(.rot) .cpchefs .cpcl .por{width:52px;height:52px}
html:not(.short):not(.rot) .cpchefs .cpx>b{font-size:14px}
html:not(.short):not(.rot) .cpchefs .cppl.mini li{font-size:13px;padding:2px 7px}
`;(document.body||document.head).appendChild(s)})();
