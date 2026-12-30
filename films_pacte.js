/* Films des Chroniques : une vraie vidéo posée sur la scène d'une cinématique. Les voix, les sous-titres et le minutage restent pilotés
   par CineAAA. Sans vidéo (réseau coupé, économie de données, lecture refusée), la scène 3D ou l'image peinte reste à l'écran. */
(function(){
  'use strict';
  /* cuts = début de chaque plan dans le film, puis la fin du film (secondes) ; first = premier plan de la cinématique couvert par le film.
     hd = le film existe aussi en Full HD (nom-hd.mp4). Les durées des plans (cinematiques_aaa.js) suivent les coupes : le film passe à sa vitesse normale. */
  const films = {
    1:{url:'img/cine/pacte-1.mp4?v=328',hd:1,first:0,cuts:[0,14.1,19.5,30]},
    2:{url:'img/cine/brasero-ouverture.mp4?v=328',hd:1,first:0,cuts:[0,10.4,20.4,30]},
    3:{url:'img/cine/pacte-3.mp4?v=recit1',first:0,cuts:[0,11.5,20.4,30.9]},
    4:{url:'img/cine/pacte-4.mp4?v=328',hd:1,first:1,cuts:[0,8]},
    5:{url:'img/cine/pacte-5.mp4?v=328',hd:1,first:1,cuts:[0,8]},
    6:{url:'img/cine/pacte-6.mp4?v=328',hd:1,first:1,cuts:[0,8]},
    7:{url:'img/cine/pacte-7.mp4?v=recit1',first:0,cuts:[0,12.2,22.4,31.6]},
    8:{url:'img/cine/pacte-8.mp4?v=recit1',first:0,cuts:[0,12,22.7,32.9]},
    9:{url:'img/cine/pacte-9.mp4?v=recit1',first:0,cuts:[0,14.6,24.7,37]},
    10:{url:'img/cine/pacte-10.mp4?v=328',hd:1,first:1,cuts:[0,8,15]}
  };
  /* économie de données demandée sur le téléphone, ou réseau très lent : pas de film */
  const eco=()=>{const c=navigator.connection;return !!c&&(!!c.saveData||/2g$/.test(c.effectiveType||''))};
  /* Full HD sur un ordinateur ; 720p sur téléphone, tablette, petit écran, ligne trop lente, ou dès qu'un film n'a pas suivi.
     Le débit annoncé par le navigateur (downlink) est faux une fois sur deux : on regarde celui des gros fichiers déjà reçus par la page. */
  let lent=false;
  const debit=()=>{   /* Mbit/s ; null quand la page est venue du cache (rien à mesurer) */
    try{
      const L=performance.getEntriesByType('resource').filter(e=>e.transferSize>150000&&e.responseEnd>e.responseStart).sort((x,y)=>x.responseStart-y.responseStart);
      let o=0,t=0,f=0;
      for(const e of L){o+=e.transferSize;const d=Math.max(e.responseStart,f);if(e.responseEnd>d){t+=e.responseEnd-d;f=e.responseEnd}}
      return o>1e6&&t>0?o*8/t/1000:null;
    }catch(e){return null}
  };
  const grand=sur=>{   /* sur : il faut une preuve que la ligne est rapide (films qui n'ont pas de deuxième essai) */
    const c=navigator.connection;
    if(lent||matchMedia('(pointer:coarse)').matches||Math.max(screen.width,screen.height)*(window.devicePixelRatio||1)<1500||c&&/[23]g$/.test(c.effectiveType||''))return false;
    const d=debit();
    return d!==null?d>=18:sur?!!c&&c.downlink>=8:true;
  };
  const HD=url=>url.replace('.mp4','-hd.mp4');
  const adresse=url=>grand(true)?HD(url):url;
  /* la ligne ne suit pas le Full HD : le même film en 720p, sans attendre qu'il cale */
  function allege(v){
    if(!v._hd)return false;
    lent=true;const u=v._hd;v._hd=null;
    v.src=u;amorce(v);
    return true;
  }
  /* en 4G, un téléphone ne charge une vidéo qu'une fois lancée : lancée muette avant d'être montrée, et arrêtée aussitôt */
  function amorce(v){
    v.muted=true;v._amorce=true;
    const p=v.play(),fini=()=>{v._amorce=false;if(!v._joue)v.pause()};
    if(p)p.then(fini,()=>{v._amorce=false});else fini();
  }
  function cree(num){
    const v=document.createElement('video');
    v.className='pacte-film';
    v.playsInline=true;v.preload='auto';v.disablePictureInPicture=true;v.disableRemotePlayback=true;
    v.setAttribute('aria-hidden','true');
    if(films[num].hd&&grand()){
      v._hd=films[num].url;v.src=HD(v._hd);
      /* 1,8 s après le départ, il doit y avoir au moins 2,5 s de film d'avance (deuxième lecture un peu plus tard : la page a pu être figée) */
      const court=()=>v._hd&&v.style.opacity!=='1'&&!(v.buffered.length&&(v.buffered.end(v.buffered.length-1)-v.buffered.start(v.buffered.length-1)>=2.5));
      /* rien reçu du tout alors que la ligne est rapide : c'est le serveur qui cherche le fichier, on lui laisse 2,8 s de plus */
      const juge=n=>{if(!court())return;if(n<7&&!v.buffered.length&&debit()>=18)setTimeout(()=>juge(n+1),400);else allege(v)};
      setTimeout(()=>{if(court())setTimeout(()=>juge(0),350)},1800);
    }else v.src=films[num].url;
    amorce(v);
    return v;
  }
  const arrete=v=>{v._joue=false;if(!v._amorce)v.pause()};
  function jette(v){
    v._hd=null;
    v.onloadedmetadata=v.onplaying=v.onseeked=v.onwaiting=v.onerror=null;
    v.pause();v.removeAttribute('src');v.load();v.remove();
  }
  /* le film de la prochaine cinématique commence à arriver un peu avant elle : il est là dès la première image */
  let pret=null, courant=null;
  function prepare(num){
    if(!films[num]||eco()||pret&&pret.num===num)return;
    if(pret){clearTimeout(pret.t);jette(pret.v)}
    const v=cree(num);
    pret={num,v,t:setTimeout(()=>{if(pret&&pret.v===v){pret=null;jette(v)}},60000)};
  }
  function prend(num){
    const p=pret;pret=null;
    if(!p)return cree(num);
    clearTimeout(p.t);
    if(p.num===num&&!p.v.error)return p.v;
    jette(p.v);return cree(num);
  }

  const FilmsPacte = window.FilmsPacte = function(stage, num, depth, mix) {
    const source = films[num];
    if (!source || eco()) return null;
    const v = prend(num);
    v.preservesPitch=true;
    /* iPhone : le volume d'une vidéo ne se règle pas depuis la page. Le film y reste muet, sinon il couvrirait la voix. */
    let reglable=true;
    try{v.volume=.37;reglable=Math.abs(v.volume-.37)<.02}catch(e){reglable=false}
    let muet=true, gain=0; // Les voix proviennent exclusivement des prises séparées de Paul K.
    let active=false, paused=false, visible=false, closed=false, jete=false, epoch=0, attente=0;
    let coupe=false, saut=false;   /* pour le plan en cours : le réseau n'a pas suivi ; le film est déjà entré en cours de route */
    /* le plan en cours occupe le film de « debut » à « fin » (secondes) et dure « duree » ms */
    let debut=0, fin=0, duree=1, joue=0, depart=0, regle=0;
    const ecoule=()=>joue+(paused?0:performance.now()-depart);
    /* avant le premier appui sur la page, aucun son n'est permis : remettre celui d'un film déjà lancé l'arrêterait net */
    const interdit=()=>navigator.userActivation?.hasBeenActive===false;
    function volume(){
      const cible=muet||interdit()?0:mix?.()||0;
      gain+=(cible-gain)*(cible<gain?.68:.19);
      v.muted=muet||!cible||v._amorce;
      if(reglable)v.volume=Math.max(0,Math.min(.65,gain));
    }
    volume();
    const mixer=setInterval(()=>{
      volume();
      if(!active||paused||v.seeking)return;
      if(!visible&&!v._joue){run();return}   /* on attendait que le film ait assez d'avance */
      /* arrêté par le navigateur en plein plan (son refusé) : il repart muet au lieu de rester sur une image */
      if(v.paused){
        if(v._joue&&!v.muted&&v.currentTime<fin-.3){
          const key=epoch;
          muet=v.muted=true;
          v.play().catch(err=>{if(key===epoch&&!paused&&!closed&&err.name!=='AbortError')perdu()});
        }
        return;
      }
      /* fin du plan : la dernière image reste, sans montrer le début du plan suivant, le temps que la voix finisse */
      if(v.currentTime>=fin-.05){arrete(v);v._joue=true;return}
      /* appareil trop chargé, le film a pris du retard (ou de l'avance) sur la voix : on règle sa vitesse, une fois par seconde au plus */
      const t=performance.now();
      if(visible&&t-regle>1000&&Math.abs(debut+(fin-debut)*Math.min(1,ecoule()/duree)-v.currentTime)>.25)rythme();
    },90);
    v.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 22%;pointer-events:none;z-index:2;background:#03030a;opacity:0;transition:opacity .32s ease';
    stage.appendChild(v);
    function fit(){
      const o=stage.parentElement||stage, ratio=o.clientWidth/o.clientHeight;
      v.style.objectFit=ratio>1.5&&ratio<2.36?'cover':'contain';
    }
    fit();
    const resize=window.ResizeObserver?new ResizeObserver(fit):null;
    resize?.observe(stage);
    function reveal(on,net){
      if(closed||visible===on)return;
      visible=on;
      const h=stage.offsetHeight, y=stage.offsetTop;
      v.style.transitionDuration=net?'.12s':'.32s';
      v.style.opacity=on?'1':'0';
      stage.parentElement?.classList.toggle('pacte-live',on);
      if(on){v.style.top='0';v.style.height='100%'}
      else{v.style.top=(y-stage.offsetTop)+'px';v.style.height=h+'px'}   /* les bandes noires reviennent : l'image qui s'efface ne change pas de taille */
      depth?.pause(on||paused);
    }
    /* vitesse qui amène à la fin du plan en même temps que la voix */
    function rythme(){
      const reste=duree-ecoule();
      regle=performance.now();
      if(reste>120)v.playbackRate=Math.max(.4,Math.min(1.25,(fin-v.currentTime)*1000/reste));
    }
    /* secondes de film déjà reçues devant la lecture */
    function avance(){
      const b=v.buffered,p=v.currentTime;
      for(let i=0;i<b.length;i++)if(b.start(i)<=p+.1&&b.end(i)>p)return b.end(i)-p;
      return 0;
    }
    /* assez d'avance pour ne pas s'arrêter aussitôt affiché, ou navigateur qui ne charge plus rien tant que le film ne joue pas */
    const assez=()=>v.readyState>=4||v.readyState>=3&&(v.networkState===1||avance()>=Math.min(3.5,fin-v.currentTime-.2));
    function run(suite){
      if(closed||paused||!active||v.error||coupe||!(v.duration>0))return;
      const reste=duree-ecoule(), p=v.currentTime;
      let but=debut+(fin-debut)*(1-reste/duree);
      if(!visible){
        if(reste<1800)return;   /* trop tard pour ce plan */
        /* pas encore affiché : il part de son début, un peu plus vite s'il est en retard. Il n'entre en cours de route que s'il ne peut
           plus finir avec la voix, et une seule fois (chaque saut redemande des données au réseau) */
        but=p>debut-.05&&p<(saut||v._joue?fin-.3:debut+.6)?p:debut;   /* avancé sans être vu (page figée pendant sa préparation) : il repart de sa première image */
        const tard=fin-1.25*reste/1000;
        if(tard>but&&!saut){but=tard+.5;saut=true}
      }
      but=Math.min(fin-.1,but);
      /* deux plans qui se suivent dans le film : on laisse courir, un saut figerait l'image */
      if(Math.abs(p-but)>(suite&&visible?.3:.08))v.currentTime=but;
      if(!visible&&!assez())return;
      rythme();
      const key=epoch;
      v._joue=true;
      v.play().catch(err=>{
        if(key!==epoch||paused||closed||err.name==='AbortError')return;
        if(err.name==='NotAllowedError'&&!v.muted){
          muet=v.muted=true;
          v.play().catch(()=>{if(key===epoch)perdu()});
        }else perdu();
      });
    }
    /* le film rend la main à la scène peinte jusqu'au plan suivant (il ne clignote pas) */
    function perdu(){coupe=true;arrete(v);reveal(false)}
    function vu(){
      clearTimeout(attente);attente=0;
      if(closed||!active||paused||coupe||!v._joue||v.seeking||!(v.duration>0))return;
      rythme();reveal(true);
    }
    v.onloadedmetadata=()=>run();
    v.onplaying=vu;
    v.onseeked=()=>{if(!v.paused&&v.readyState>=3)vu()};
    /* réseau en retard : la dernière image tient un instant avant de rendre la main (plus longtemps au changement de plan : l'appareil cherche l'image) */
    const cale=()=>{
      attente=0;
      if(!active||paused||!v._joue||v.readyState>=3)return;
      /* des images sont déjà là, ou la ligne est rapide : c'est l'appareil ou le serveur qui reprend son souffle, une seconde de plus (une fois par film) */
      if(v._hd&&!v._souffle&&(avance()>=1||debit()>=18)){v._souffle=true;attente=setTimeout(cale,1000);return}
      if(v._hd){v._joue=false;reveal(false);saut=false;allege(v)}else{lent=true;perdu()}
    };
    v.onwaiting=()=>{if(!attente)attente=setTimeout(cale,v.seeking?2400:900)};
    v.onerror=perdu;
    function fige(){   /* le son s'éteint en 150 ms, la dernière image reste */
      if(closed)return;
      closed=true;epoch++;clearInterval(mixer);clearTimeout(attente);resize?.disconnect();
      v.onloadedmetadata=v.onplaying=v.onseeked=v.onwaiting=v.onerror=null;
      const g=reglable?v.volume:0;let k=0;
      if(v.paused||v.muted||!g){v.pause();return}
      const iv=setInterval(()=>{k++;try{v.volume=Math.max(0,g*(1-k/5))}catch(e){}if(k>=5){clearInterval(iv);v.pause()}},30);
    }
    function quitte(ms){   /* l'écran s'efface sur la dernière image du film, pas sur l'image peinte cachée derrière */
      fige();
      if(jete)return;
      jete=true;
      if(ms&&visible)setTimeout(()=>jette(v),ms);else jette(v);
    }
    return courant={
      plein:()=>visible&&!closed,
      set(i,ms){
        if(closed)return;
        epoch++;
        const k=i-source.first;
        active=k>=0&&k<source.cuts.length-1;
        duree=ms;joue=0;depart=performance.now();coupe=saut=false;
        if(!active){arrete(v);reveal(false);return}
        debut=source.cuts[k];fin=source.cuts[k+1];
        /* la première image est déjà là : le film prend la place tout de suite, sans éclair de scène peinte entre les deux */
        if(!paused&&!v.error&&!v.seeking&&v.currentTime>debut-.05&&v.currentTime<debut+.6&&assez())reveal(true,1);
        if(visible)depth?.pause(true);
        run(true);
      },
      /* la voix est partie en retard : le plan dure plus longtemps, le film ralentit d'autant */
      etire(ms){
        if(closed||!active)return;
        if(visible)debut=v.currentTime;
        duree=ms;joue=0;depart=performance.now();
        run(true);
      },
      pause(on){
        if(closed||paused===on)return;
        if(on){joue=ecoule();paused=true;clearTimeout(attente);attente=0;arrete(v)}
        else{paused=false;depart=performance.now();if(visible)depth?.pause(true);run(true)}
      },
      fige,quitte,dispose:()=>quitte(0)
    };
  };
  FilmsPacte.prepare=prepare;
  FilmsPacte.adresse=adresse;
  /* GitHub garde sous la main les fichiers demandés depuis peu ; un gros film oublié met 1 à 3 s à sortir. On les réclame
     d'avance, un par un, deux octets chacun : ils partent aussitôt le moment venu. */
  const reveille=async()=>{
    if(eco())return;
    const L=['img/cine/brasero-ouverture.mp4?v=328','img/cine/scellement-abysmalis.mp4?v=328',films[1].url,'img/cine/abysmalis-ouverture.mp4?v=328',...Object.values(films).map(f=>f.url)];
    const doubles=new Set([...L.slice(0,4),...Object.values(films).filter(f=>f.hd).map(f=>f.url)]);   /* v331 : tous les films, et sur téléphone aussi */
    for(const u of new Set(L)){try{await fetch(grand()&&doubles.has(u)?HD(u):u,{headers:{Range:'bytes=0-1'},cache:'no-store',priority:'low'}).then(r=>r.status===206?r.arrayBuffer():r.body&&r.body.cancel())}catch(e){return}}
  };
  if(/^https:/.test(location.protocol))setTimeout(reveille,2500);
  /* vrai pendant que le film couvre l'écran : le décor du jeu, caché derrière, n'est pas dessiné (comme derrière une scène 3D) */
  FilmsPacte.plein=()=>!!courant&&courant.plein();
  /* v331 : le film couvre la cinématique dès sa première image, mais il n'est pas encore là : mieux vaut un noir bref que la scène de secours */
  FilmsPacte.arrive=num=>{
    if(!films[num]||films[num].first||eco()||navigator.onLine===false)return false;
    prepare(num);
    const v=pret&&pret.num===num&&pret.v;
    if(!v||v.error)return false;
    let a=0;for(let i=0;i<v.buffered.length;i++)if(v.buffered.start(i)<=v.currentTime+.1)a=Math.max(a,v.buffered.end(i)-v.currentTime);
    return !(v.readyState>=4||v.readyState>=3&&(v.networkState===1||a>=3.5));
  };
  /* vrai si le film est déjà prêt et couvre tous les plans : la scène 3D qui resterait cachée derrière n'est pas fabriquée */
  FilmsPacte.entier=(num,plans)=>!!films[num]&&!eco()&&!!pret&&pret.num===num&&pret.v.readyState>=3&&!films[num].first&&films[num].cuts.length>plans;
})();
