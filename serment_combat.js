/* Acte IV de l’Histoire. Les fiches de Campagne et les modèles partagés restent intacts. */
(() => {
  'use strict';
  const chapitres = window.Histoire?.dernierActe;
  if (!chapitres) return;

  function etape(d) {
    if (d.s < 91 || d.s > 100) return d;
    const chapitre = chapitres[d.s > 96 ? 1 : 0];
    const [title, text, noms] = chapitre.s[(d.s - 91) % 6];
    let waves, caps;
    if (d.s === 100) {
      const lieutenant = (id, k) => ({id, k, l:100, boss:true, eh:2.6, hx:2.6, ax:1.88, vs:.88});
      waves = [[
        {id:'chasseur', k:0, l:100, boss:true, eh:9, ax:2.3, vs:1.25},
        lieutenant('boss_forgeur_cendres',1), lieutenant('boss_wendigo_glace',2),
        lieutenant('boss_treant_ancien',3), lieutenant('boss_pharaon_solaire',4)
      ], [{id:'dj_abysmalis', l:100, giant:true, gh:24, ax:2, vs:1.85}]];
      caps = noms.slice();
    } else {
      // Même budget d’adversaires et même cadence que les rencontres Histoire précédentes.
      const front = d.waves[0].concat(d.waves[1]), n = Math.floor(front.length / 3);
      // L’escorte précède ses chefs, notamment Séraphon à l’étape 95.
      waves = [front.slice(0,n), front.slice(n,2*n), front.slice(2*n), ...d.waves.slice(2).reverse()];
      caps = waves.map((w,i) => i < 3 ? noms[0]+' · '+(i+1)+'/3' : i===waves.length-1 ? noms[1] : 'La dernière escorte');
    }
    return {...d, waves, caps, title, text, quote:d.s === 100 ? chapitre.q : '', ids:waves[waves.length-1].map(x=>x.id)};
  }

  function init(g, J) {
    if (g.kind !== 'hist' || g.histStage !== 100) return;
    const boss = g.units.find(u => u.team && u.tpl.id === 'chasseur');
    if (!boss) return;
    g.serment = {phase:1, boss, J};
    boss.tpl = {...boss.tpl, name:'Abysmalis, le Chasseur', role:'Maître des quatre lieutenants',
      passive:{n:'Trophées',d:'Chaque lieutenant tombé renforce le chasseur.'},
      onAllyDeath(u) { u.atk *= 1.12; u.en = Math.min(100,u.en+20); }
    };
  }

  const souffles = [
    ['feu','Bûcher des captifs','burn','#ff653a'],
    ['eau','Déferlante','offDown','#41bcff'],
    ['nature','Ronces noires','scandal','#81db56'],
    ['lumiere','Soleil brisé','defDown','#ffd258'],
    ['ombre','Nuit du Pacte','burn','#ba87ff']
  ];
  function dragon(g, boss) {
    const s = g.serment, J = s.J;
    Object.assign(s,{phase:2,boss,seuil:Math.ceil(boss.max/5),souffle:0,flammes:true});
    const hit = J('hit'), addEff = J('addEff'), foes = J('foes');
    // Quel que soit le choix de l’IA, chaque tour emprunte un élément différent.
    function souffle(u) {
      const [el,nom,eff,c] = souffles[s.souffle++ % souffles.length];
      u.tpl.el = el;
      J('log')('<b>Abysmalis</b> · '+nom);
      if (J('V')) J('banner')(nom,1,'Souffle · '+el);
      for (const k of ['basic','special','ult']) {
        u.tpl[k].n = nom;
        u.tpl[k].a = [el==='eau'?'storm':'nova',{c:[c,'#f8eabf']}];
        u.tpl[k].f = () => foes(u).forEach(t => {
          if (hit(u,t,k==='ult'?2.15:k==='special'?.94:.76).ok && (eff!=='burn'||(s.flammes&&s.souffle>1))) addEff(t,eff,2);
        });
      }
    }
    const attaque = {t:'allEnemies',d:'Frappe toute l’équipe en changeant d’élément à chaque tour.'};
    boss.tpl = {...boss.tpl, name:'Abysmalis, dragon aux cinq souffles', role:'Armure abyssale',
      // Silhouette propre au Panthéon, indépendante du modèle impérial du Donjon.
      look:{...J('byId')('noxar').look, c:'#211a32', c2:'#654358', c3:'#ff643b', wc:'#572139',
        eye:'#ffc069', glow:true, size:1.04, bulk:1.16, neck:1.08, tailL:1.18},
      spd:155, evade:0, def:94, onTurn:souffle,
      basic:{...attaque,n:'Souffle'},special:{...attaque,n:'Souffle majeur',cd:2},ult:{...attaque,n:'Cataclysme'},
      passive:{n:'Armure abyssale',d:'Les cinq Seigneurs interviennent à 20 % de vie.'}};
    boss.sh = Math.ceil(boss.max*.08);
    boss.tm = 110;
    J('log')('Les quatre trophées se fendent. Des ailes jaillissent du dos du chasseur.');
  }

  function degats(g,t,d,src) {
    const s = g.serment;
    // L’ouverture de vague donne toujours la première action au dragon. Éviter les éliminations
    // sans riposte sur son premier souffle, y compris si un survivant est déjà blessé.
    if (s.phase === 2 && s.souffle === 1 && g.active === s.boss && !t.team && !src)
      return Math.max(0, Math.min(d, Math.floor(t.hp * .4)));
    if (t !== s.boss || s.phase === 1) return d;
    if (s.phase === 2 || s.enCours) {
      // Bloquer aussi les coups multiples et les dégâts différés du même tour.
      return Math.max(0, Math.min(d,t.hp+t.sh-s.seuil));
    }
    // Le premier impact de l’attaque choisie par le joueur referme la faille.
    const direct = !src || src==='coup fatal' || src==='permutation';
    if (s.faille && direct && s.frappe===g.active && g.active?.team === 0 && g.busy && d > 0) return t.hp+t.sh;
    return Math.max(0,Math.min(d,t.hp+t.sh-1));
  }

  function restaurer(g) {
    const J = g.serment.J;
    for (const u of g.units.filter(u=>!u.team)) {
      const tombe = u.dead;
      Object.assign(u,{hp:u.max,dead:false,fell:0,en:100,cd:0,tm:120,eff:[]});
      if (tombe && J('V') && u.m) {
        try { J('rm')(u.m.outer); u.m = J('buildChar')(u); } catch (e) { console.warn('Gaïa',e); }
      }
    }
  }

  // Portraits du récit, indépendants de la collection. Aucun modèle de plus dans l’arène.
  const seigneurs = [
    ['kaldera','Kaldera','L’armure se brise','#ff773e',(g,b)=>{ b.tpl.def=0; }],
    ['leviathan','Léviathan','Les flammes s’éteignent','#62cdff',g=>{
      g.serment.flammes=false;
      for (const u of g.units) if (!u.team) u.eff=u.eff.filter(e=>e.k!=='burn');
    }],
    ['gaia','Gaïa','Tous tes dragons se relèvent','#a6ec7d',restaurer],
    ['solarion','Solarion','La protection cède','#ffdb71',(g,b)=>{ b.sh=0; b.eff=[]; }],
    ['nihil','Nihil','La faille du Donjon s’ouvre','#cb93ff',(g,b)=>{
      g.serment.faille=true;
      b.tpl.spd=1; b.tm=0; b.en=0; b.enr=1; b.tpl.onTurn=null;
      b.tpl.role='Faille ouverte · Frappe maintenant';
    }]
  ];

  function intervention(g,i) {
    const s=g.serment, J=s.J, b=s.boss;
    const [id,nom,texte,c,agir]=seigneurs[i];
    agir(g,b);
    J('log')('<b>'+nom+'</b> · '+texte);
    if (!J('V') || J('SV').cine===false) return;
    const panneau=document.createElement('div');
    panneau.setAttribute('role','status');
    panneau.style.cssText='position:fixed;pointer-events:none;z-index:5000;left:50%;top:30%;transform:translate(-50%,-50%);display:flex;align-items:center;width:min(92vw,490px);background:linear-gradient(100deg,#191229f5,#080614eb);border-block:1px solid '+c+';color:white;font:600 clamp(14px,3vw,20px)/1.3 system-ui;box-shadow:0 10px 40px #0007';
    panneau.innerHTML='<img alt="" style="width:28%;height:min(24vh,134px);object-fit:cover;mask-image:linear-gradient(90deg,black 65%,transparent)" src="img/dragons/'+id+'-pp.webp"><span style="padding:8px"><small style="letter-spacing:.13em;color:'+c+'">III · '+nom.toUpperCase()+'</small><br>'+texte+'</span>';
    document.body.appendChild(panneau);
    // Le portrait part avec le combat : sortie confirmée, il ne reste pas affiché au-dessus du village.
    const veille=setInterval(()=>{ if (J('G')!==g) retire(); },60);
    const retire=()=>{ clearInterval(veille); panneau.remove(); };
    setTimeout(retire,1150);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      panneau.animate?.([{opacity:0,marginLeft:'-3vw'},{opacity:1,marginLeft:'0',offset:.2},{opacity:1,offset:.87},{opacity:0}],1150);
      J('ringFx')(J('upos')(b),c,6,820);
    }
    J('sfx')('lvl');
  }

  /* v356 : les deux moments du film de l'Histoire au milieu du combat (scènes activées, première fois) */
  function film(g,nom,suite) {
    const F=window.FilmHistoire, J=g.serment&&g.serment.J, SV=J&&J('SV');
    if (!F || !SV || !J('V') || SV.cine===false || SV.hist?.off || SV.hist?.v?.['film-'+nom]) return false;
    g.busy=true;
    F.joue(nom,{couvre:1,garde:()=>J('G')===g}).then(r=>{
      if (J('G')!==g) return;
      if (r!=='non') { const h=SV.hist=SV.hist||{v:{},p:{},off:0,lib:[]}; (h.v=h.v||{})['film-'+nom]=1; J('save')(); }
      suite();
    });
    return true;
  }

  function transition(g) {
    const s=g.serment, J=s.J, b=s.boss;
    if (s.enCours) return true;
    if (s.phase!==2 || b.hp>s.seuil || g.over || !g.units.some(u=>!u.team&&!u.dead)) return false;
    s.enCours=true;
    s.phase=3;
    g.busy=true; g.active=null; g.sel=null;
    b.sh=Math.ceil(b.max*.25);
    J('log')('Abysmalis se retranche derrière son dernier sceau.');
    const ms=J('V') && J('SV').cine!==false ? 1170 : 0;
    let i=0;
    function suite() {
      // « Quitter » touché une fois n’est qu’une question (g.quit retombe seul après 3 s) : la scène continue.
      // Sortie confirmée : leave() a remplacé G, la séquence s’arrête ici.
      if (J('G')!==g || g.over) return;
      if (i<seigneurs.length) {
        try { intervention(g,i); J('render')(); } catch(e) { console.warn('Serment',e); }
        i++;
        if (ms) return setTimeout(suite,ms);
        return suite();
      }
      s.enCours=false;
      try {
        J('log')('<b>À toi de jouer !</b> Choisis une attaque pour bannir Abysmalis.');
        if (J('V')) J('banner')('Frappe Abysmalis !',0,'Phase 3 / 3 · À toi de jouer');
      } catch(e) { console.warn('Serment',e); }
      J('next')();
    }
    if (!film(g,'seigneurs',suite)) suite();
    return true;
  }

  function retrait(g,u) {
    const s=g.serment,J=s.J;
    if (!J('V') || !u.m) return;
    const m=u.m;
    try {
      const humain=s.phase===1;
      J('ringFx')(J('upos')(u),'#b681ff',humain?4:9,950);
      J('banner')(humain?'La mue du chasseur':'Banni dans le Donjon',1,'Abysmalis');
      J('tw')(850,p=>{
        m.inner.scale.setScalar(Math.max(.01,1-p*p));
        m.inner.position.y=(humain?3:-3)*p;
      }).then(()=>{m.outer.visible=false;});
    } catch (_) { m.outer.visible=false; }
  }
  window.SermentCombat={chapitres,etape,init,dragon,degats,transition,retrait,film};
})();
