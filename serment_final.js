/* Le Dernier Serment — l'attribution et la projection restent indépendantes.
   Aucun chargement de portrait, rendu ou minuteur avant la projection. */
(() => {
  'use strict';
  function accorder(sv) {
    if (!sv || !(sv.histStage >= 100) || sv.sermentFinal) return false;
    sv.chests = sv.chests || {};
    sv.chests.magique = (sv.chests.magique || 0) + 1;
    sv.gems = (sv.gems || 0) + 500;
    sv.gold = (sv.gold || 0) + 100000;
    sv.sermentFinal = 1;
    return true;
  }

  const clans = ['#e95233','#459cee','#4dbb83','#ffc15b','#b575e2'];
  const seigneurs = ['kaldera','leviathan','gaia','solarion','nihil'];
  const premiers = ['brasero','maelstrom','sylve'];
  const plans = [
    [0, 'Abysmalis s’abattit sur les dalles du Panthéon.'],
    [5, 'Ses écailles tombèrent une à une. Il ne resta qu’un homme.'],
    [11, 'Nihil rouvrit la faille qu’il avait juré de garder close.'],
    [18, 'Les cinq Seigneurs unirent leurs souffles et bannirent Abysmalis.'],
    [26, 'Le Panthéon s’écroula sur la faille.'],
    [32, 'Au-dessus des décombres, cinq bannières se levèrent.'],
    [38, 'Un soldat posa son épée. Puis mille autres l’imitèrent.'],
    [45, 'Cet été-là, les mains qui portaient les armes rebâtirent la Citadelle.'],
    [52, 'À la porte, trois vieux amis m’attendaient. Brasero, Maelstrom et Sylve.'],
    [60, 'Nous sommes restés là, tous les quatre, jusqu’au dernier rayon.'],
    [67, ''], [72, ''],
    [79, 'Nous pensions avoir condamné Abysmalis à l’exil. Nous venions de le ramener chez lui.']
  ];
  const clamp = x => Math.max(0, Math.min(1,x));
  const ease = x => (1-Math.cos(Math.PI*clamp(x)))/2;
  const gold = '#ffdb91', ink = '#0b0812';

  function projection(canvas) {
    const g = canvas.getContext('2d',{alpha:false});
    const images = {};
    for (const id of [...seigneurs,...premiers]) {
      const im = images[id] = new Image();
      im.src = 'img/dragons/'+id+'.webp';
    }
    function box(c,x,y,w,h) {g.fillStyle=c; g.fillRect(x,y,w,h)}
    function path(c,d,edge) {
      const p=new Path2D(d);
      g.fillStyle=c; g.fill(p);
      if(edge){g.lineWidth=1.6;g.strokeStyle=edge;g.stroke(p)}
    }
    function at(x,y,s,fn,r=0,sy=s) {
      g.save();g.translate(x,y);g.rotate(r);g.scale(s,sy);fn();g.restore();
    }
    function glow(x,y,r,c) {
      const light=g.createRadialGradient(x,y,0,x,y,r);
      light.addColorStop(0,c);light.addColorStop(1,c+'00');
      box(light,x-r,y-r,r*2,r*2);
    }
    function orb(x,y,r,c) {
      g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill();
    }
    function hero(x,y,s) {
      at(x,y,s,()=>{
        path(ink,'M-24 0L-16 -75L-30 -108L-16 -120L0 -123L19 -116L29 -105L15 -64L22 0H8L0 -51L-10 0Z','#bd896d');
        orb(0,-132,14,'#170f1c');
        path('#241524','M-18 -117L23 -112L43 -7L12 -21L-34 -11L-22 -88Z','#734056');
        path('#6a3942','M-16 -111L23 -111L-1 -104L3 -27Z');
      });
    }
    function dragon(p) {
      at(600,294+ease(p)*132,1.08-.17*p,()=>{
        for(const s of [-1,1]) at(0,0,s,()=>{
          path('#290f21','M12 14 Q120 -110 165 -228 Q290 -302 530 -244 Q395 -227 480 -61 Q347 -137 367 2 Q286 -93 254 18 Q173 -24 72 45Z','#b64b3c');
          path('#120a17','M20 24 L153 -236 L131 -277 L181 -243 Q335 -309 530 -244 Q352 -277 201 -226 Q357 -235 480 -61 Q318 -222 183 -209 Q311 -170 367 2 L166 -200 L254 18 L155 -178 L80 47Z');
          path(ink,'M0 -46 Q41 -113 135 -34 L216 42 L123 42 L157 31 L99 -1 L63 45 H0Z');
        },s*.18*p,1);
        at(0,43*p,1,()=>{
          for(const s of [-1,1]) at(0,0,s,()=>{
            path(ink,'M0 -113 L24 -146 L19 -103 Q81 -127 95 -197 Q109 -112 62 -73 L108 -94 L62 -42 L86 -52 L34 31 L0 45Z','#8d4038');
            path('#552139','M4 -75L78 -161L26 -73L64 -83L11 -37Z');
            path('#ff6548','M14 -43 L46 -59 L22 -37Z');
            glow(25,-45,21,'#ff4400');
          },0,1);
        });
      });
    }
    function gate(p) {
      at(600,278,.06+ease(p),()=>{
        glow(0,0,308,'#a047f9');
        path('#090718','M0 -277L-100 -109L-72 -90L-119 -12L-69 145L-90 155L0 269L85 138L79 105L134 -19L75 -100L90 -129Z','#ead8ff');
        path('#311055','M0 -247L-80 -82L-40 -20L-71 83L0 233L-15 58L43 -89Z');
      },0,1);
    }
    function portrait(id,x,y,w,h,zoom,c) {
      const im=images[id];
      at(x,y,1,()=>{
        g.beginPath();g.moveTo(-w/2,-h/2);g.lineTo(w/2,-h/2);g.lineTo(w/2,h*.33);
        g.lineTo(0,h/2);g.lineTo(-w/2,h*.33);g.closePath();
        g.strokeStyle=c;g.lineWidth=5;g.stroke();g.clip();
        box('#251326',-w/2,-h/2,w,h);
        if(im.naturalWidth) {
          const k=Math.max(w/im.width,h/im.height)*zoom;
          g.drawImage(im,-im.width*k/2,-h/2-(im.height*k-h)*.24,im.width*k,im.height*k);
        }
        box(c,-w/2,-h/2,w,6);
      });
    }
    function banner(i,x,y,s) {
      at(x,y,s,()=>{
        box('#603525',-4,-28,8,425);box(gold,-66,-3,132,5);
        path(clans[i],'M-54 0H54V164L0 219L-54 164Z',gold);
        path(gold,'M0 26L26 84L0 143L-26 84Z');
        path(clans[i],'M0 56L13 84L0 112L-13 84Z');
      });
    }
    function citadel(p) {
      for(let j=-4;j<=4;j++) {
        const h=285-Math.abs(j)*35+(j%2===0?39:0);
        const y=515-h*ease(p*1.6-Math.abs(j)*.14);
        at(600+j*92,y,1,()=>{
          box('#301e30',-47,0,94,355);box('#503044',-47,0,26,355);
          path('#2d1730','M-59 0L0 -104L59 0Z');
          box(gold,-49,0,98,4);
          for(let a=-1;a<=1;a++)box('#fda75a',a*21-5,20,10,27);
          if(!(j%2))banner(j/2+2,0,64,.58);
        });
      }
      box('#190f21',106,429,988,128);
      for(let i=0;i<27;i++)box('#190f21',107+i*37,410,19,21);
      path('#ffb160','M556 541V448Q600 363 644 448V541Z');
    }
    function throne(p) {
      glow(600,290,355,'#742042');
      for(let i=0;i<7;i++)box(i%2?'#180e20':'#251123',418-i*36,350+i*17,364+i*72,18);
      for(const s of [-1,1])at(600,356,s,()=>{
        path('#050308','M0 0H152L127 -124L84 -81L122 -280L65 -194L61 -303L32 -235L0 -337Z','#763342');
        path('#26101c','M8 -247L48 -152L80 -196L40 -54Z');
        box('#150b1d',8,-56,121,14);
      },0,1);
      hero(552+48*p,497,1.22-.37*p);
      g.globalAlpha=ease((p-.46)*3);
      box('#030205',0,0,1200,650);
      for(const s of [-1,1])at(600,282,s,()=>{
        g.globalAlpha=ease((p-.69)*6);
        glow(91,0,90,'#8e0a17');
        path('#ff4024','M32 -8Q79 -15 148 -40Q91 37 32 -8Z');
        path('#100010','M85 -22L90 9L97 -24Z');
      },0,1);
      g.globalAlpha=1;
    }
    return (n,p,t)=>{
      const warm=n>=5&&n<=9;
      const sky=g.createLinearGradient(0,0,0,540);
      sky.addColorStop(0,warm?'#262247':'#050414');
      sky.addColorStop(.8,warm?'#fd9763':n<2?'#a13231':'#4b2862');
      sky.addColorStop(1,ink);
      box(sky,0,0,1200,650);
      if(warm) {
        const y=223+(n===9?210*p:0);
        glow(600,y,394,'#ffe898');orb(600,y,86,'#fff1c1');
        for(let l=0;l<3;l++)for(let j=0;j<21;j++){
          const h=138+79*Math.sin(j*13+l*3)-l*47;
          path(['#9b48617f','#703047aa','#3d1d38'][l],'M'+(j*64-142)+' 490l142 -'+h+'l142 '+h+'Z');
        }
      }
      if(n===0||n===1){
        glow(600,302,355,'#f15634');orb(600,302,198,'#201124');
        g.globalAlpha=n===0?1:1-ease(p*1.8);
        dragon(n===0?p:1);
        g.globalAlpha=1;
        if(n===1){g.globalAlpha=ease(p*1.8);hero(600,504,1.61);g.globalAlpha=1}
      } else if(n===2){
        portrait('nihil',277,265,366,520,1+.12*p,clans[4]);
        gate(p);hero(816-117*p,493,.88);
      } else if(n===3){
        gate(1);
        seigneurs.forEach((id,i)=>{
          const x=194+i*203,y=145+Math.abs(i-2)*32;
          portrait(id,x,y,163,208,1.08+.05*p,clans[i]);
          g.globalAlpha=ease((p-.04*i)*4)*(1-ease((p-.71)*4));
          path(clans[i],'M'+(x-10)+' '+(y+80)+' L600 347L'+(x+10)+' '+(y+80)+'Z');
          g.globalAlpha=1;
        });
        hero(600,476-120*p,1-ease(p*1.4));glow(600,347,5+138*Math.sin(Math.PI*p),'#fff9e6');
      } else if(n===4||n===5){
        if(n===4)gate(1-p*2);
        for(let i=-5;i<=5;i++){
          const k=n===5?1:ease(1.7*p-.11*Math.abs(i));
          at(600+i*118,506,1,()=>{
            box('#211429',-38,-400,76,405);box('#52243f',-29,-400,11,400);
            box('#24152e',-56,-446,112,55);box('#7b4851',-57,-405,114,11);
          },Math.sign(i||1)*k*1.52);
        }
        if(n===5)clans.forEach((c,i)=>banner(i,224+i*188,475-(370-Math.abs(i-2)*32)*ease(1.7*p-i*.14),1));
      } else if(n===6){
        for(let i=0;i<9;i++){
          const x=124+i*119,k=ease(2*p-i*.12);
          hero(x,499,1.18);
          at(x+33,401+92*k,.83,()=>{
            box('#643528',-5,-44,10,77);box(gold,-24,-36,48,8);
            path('#eff7ff','M-9 -36L0 -194L9 -36Z');
          },1.53*k);
        }
      } else if(n===7)citadel(p);
      else if(n===8){
        premiers.forEach((id,i)=>portrait(id,280+i*320,270+Math.abs(i-1)*32,294,403,1+.12*p,clans[i]));
        hero(600,547,1.19-.24*p);
      } else if(n===9){
        hero(600,497,.74);
        for(let i=-1;i<=1;i++)at(600+195*i+65*p,130+i*i*41+60*p,.48-.19*p,()=>{
          path(ink,'M0 0Q-50 -77 -122 -42Q-62 -40 0 23Q68 -36 122 -42Q50 -77 0 0L0 -13L9 -15L4 2Z');
        },0,.35*Math.cos(t*2+i));
      } else {
        box('#05030b',0,0,1200,650);
        if(n===12)throne(p);
        else {
          glow(600,295,430,'#472338');
        }
      }
      if(n<10)box(ink,0,505,1200,145);
      for(let i=0;i<75;i++){
        const x=(i*127+32*Math.sin(i+t*.48)+50)%1200;
        const y=550-(i*271+t*(10+i%18))%555;
        box(i%2?'#ffcd7d88':'#fff3d665',x,y,i%3+1,i%3+1);
      }
      const shade=g.createRadialGradient(600,271,173,600,271,656);
      shade.addColorStop(0,'#00000000');shade.addColorStop(1,'#030109d9');
      box(shade,0,0,1200,650);
    };
  }

  let baisserMusique = () => {};
  const musique = nom => { try { if (window.MusCine) nom ? (MusCine.joue(nom), MusCine.fond(0)) : MusCine.arrete(500) } catch (e) {} };   // v359 : bande originale du film sous ce qui n'a pas de son à soi ; pas encore reçue : le silence plutôt que la musique du village
  function jouer(sv, callback) {
    if(!sv?.sermentFinal || document.getElementById('serment-final'))return false;
    const root=document.createElement('dialog');
    root.id='serment-final';
    root.setAttribute('aria-label','Le Dernier Serment');
    root.innerHTML=`
    <style>
    #serment-final{position:fixed;inset:0;max-width:none;max-height:none;width:100%;height:100%;margin:0;padding:0;border:0;background:#040309;color:#fff4db;z-index:2147483647;font:16px/1.35 Georgia,serif;text-align:center;overflow:hidden}
    #serment-final::backdrop{background:#040309}
    #serment-final [hidden]{display:none!important}
    #serment-final canvas{position:absolute;inset:0;margin:auto;width:min(100%,184.61vh);height:auto;max-height:100%;pointer-events:none}
    #serment-final nav{position:absolute;top:calc(10px + var(--st,0px));right:calc(12px + var(--sr,0px));display:flex;gap:8px}
    #serment-final button{appearance:none;cursor:pointer;font:600 14px system-ui;border:1px solid #e8bc7488;color:#ffe1a0;background:#0a0814db;border-radius:22px;padding:8px 17px;min-height:38px;touch-action:manipulation}
    #serment-final button:hover,#serment-final button:focus-visible{background:#462938;color:white}
    #serment-final output{position:absolute;bottom:8%;left:9%;right:9%;text-wrap:balance;font-size:clamp(16px,2.1vw,30px);text-shadow:0 2px 6px black,0 1px 3px black}
    #serment-final aside{position:absolute;inset:0;display:grid;align-content:center;justify-items:center;gap:12px;padding:16px;box-sizing:border-box}
    #serment-final aside:has(b)::before{content:'';height:12px;width:12px;transform:rotate(45deg);background:#4dbb83;box-shadow:-42px 42px #e95233,-21px 21px #459cee,21px -21px #ffc15b,42px -42px #b575e2;margin-bottom:8px}
    #serment-final aside:has(b)::after{content:'';width:170px;height:1px;background:#ffdb91;margin-top:8px}
    #serment-final b{font:normal clamp(27px,5vw,65px)/1.07 Georgia,serif;color:#ffdfa7}
    #serment-final small{font:600 clamp(11px,1.3vw,16px)/1.4 system-ui;text-transform:uppercase;letter-spacing:.18em;color:#edc581}
    #serment-final article{position:absolute;inset:0;overflow:auto;background:radial-gradient(ellipse at 50% 35%,#392036,#090614 70%);display:flex}
    #serment-final section{margin:auto;padding:20px;line-height:1.55;font-size:clamp(16px,2.3vw,25px)}
    #serment-final i{display:block;width:84px;height:84px;margin:0 auto 12px;border-radius:50%;background:#140e26 url(img/shop/boot_crest.webp) center/136%}
    #serment-final footer{position:absolute;left:0;bottom:0;height:3px;background:#ffd88c}
    @media(max-height:430px){#serment-final section{padding:6px 20px}#serment-final i{width:56px;height:56px;margin-bottom:6px}}
    </style>
    <canvas width="1200" height="650" aria-hidden="true"></canvas>
    <aside></aside><output aria-live="polite"></output><footer></footer>
    <nav><button>Pause</button><button>Passer</button></nav>
    <article hidden><section>
      <i></i><small>Étape 100 · Histoire achevée</small><br>
      <b>Gardien des Cinq</b>
      <p>Emblème du Gardien · Apparence du QG : Citadelle réunifiée<br>Abysmalis est banni dans son royaume : Donjon, étages 21 à 30</p>
      <p>500 gemmes · 100 000 or · 1 coffre mythique<br><small>Récompenses acquises</small></p>
      <button>Revoir</button> <button>Continuer</button>
    </section></article>`;
    const [pause,skip,replay,ok]=root.querySelectorAll('button');
    const [canvas,aside,caption,progress,nav,end]=root.querySelectorAll('canvas,aside,output,footer,nav,article');
    let render;
    const film=document.createElement('video');
    film.playsInline=true;
    film.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000';
    const gain=window.MixClans ? Math.min(1,MixClans.value('fx')/65) : 1;
    film.muted=sv.snd===0||!gain;
    film.volume=gain;
    const track=document.createElement('track');
    track.kind='subtitles';track.srclang='fr';track.label='Français';
    track.src='img/cine/Le_Dernier_Serment.vtt?v=343';
    film.appendChild(track);
    canvas.before(film);
    const sousTitres=document.createElement('button');
    sousTitres.textContent='ST';
    sousTitres.setAttribute('aria-label','Sous-titres français');
    function sousTitre(on){
      track.track.mode=on?'showing':'disabled';
      sousTitres.setAttribute('aria-pressed',String(on));
      sousTitres.style.background=on?'#754c20':'';
    }
    sousTitres.onclick=()=>sousTitre(track.track.mode!=='showing');
    nav.prepend(sousTitres);
    sousTitre(film.muted);
    let video=true, indisponible=false, morceau='', prevu=0;
    const sonne=nom=>{morceau=nom;if(!paused)musique(nom)};                     // en pause : retenu, il part à la reprise
    const prevoir=(n,nom)=>{if(prevu<n){prevu=n;try{MusCine.prepare(nom)}catch(e){}}};
    function basculer(post){
      if(closed||!video||!end.hidden)return;
      video=false;
      film.pause();film.hidden=sousTitres.hidden=true;
      sonne(post?'abime':'sceau');prevoir(3,'envol');
      canvas.hidden=false;
      if(!render)render=projection(canvas);
      time=post?79:0;frame=plan=-1;
      if(!paused&&!document.hidden)resume();
    }
    film.onended=()=>basculer(true);
    film.onerror=()=>{indisponible=true;basculer(false)};
    film.ontimeupdate=()=>{if(!video)return;progress.style.width=(film.currentTime/113*100)+'%';if(film.currentTime>60)prevoir(1,'abime');if(film.currentTime>78)prevoir(2,'envol')};
    function demarrer(){
      video=true;musique('');
      canvas.hidden=true;film.hidden=sousTitres.hidden=false;
      aside.innerHTML=caption.textContent='';
      progress.style.width='0%';
      if(indisponible)return basculer(false);
      if(!film.src)film.src=window.FilmHistoire?FilmHistoire.adresse('dernier-serment'):'https://areneddra.fr/films/2/h-dernier-serment.mp4';
      else film.currentTime=0;
      resume();
    }
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Conserver les sous-titres seuls tant que la piste du narrateur du jeu n’est pas disponible.
    window.Narrateur?.stop();
    const duration=90;
    let tick, time=0, last=performance.now(), frame=-1, plan=-1, paused=false, closed=false;
    function stop() {
      cancelAnimationFrame(tick);
      film.pause();
    }
    function finish() {
      if(!end.hidden)return;
      stop();musique('envol');
      nav.hidden=true;
      end.hidden=false;
      ok.focus();
    }
    function exit() {
      if(closed)return;
      closed=true;
      stop();
      film.removeAttribute('src');film.load();
      try { window.MusCine?.relais() } catch (e) {}      // la musique de la fin tient jusqu'à ce que celle du village s'entende
      baisserMusique(false);
      document.removeEventListener('visibilitychange',visibility);
      if(root.open)root.close();
      root.remove();
      callback?.();
    }
    function loop(now) {
      if(closed||paused||!end.hidden||document.hidden)return;
      time+=Math.max(0,now-last)/1000;
      last=now;
      if(time>=duration){finish();return}
      tick=requestAnimationFrame(loop);
      if(time-frame<1/24)return;
      frame=time;
      const n=plans.findIndex((p,i)=>time<(plans[i+1]?.[0]??duration));
      const [start,line]=plans[n];
      const next=plans[n+1]?.[0]??duration;
      const p=(time-start)/(next-start);
      if(plan!==n) {
        plan=n;
        caption.textContent=line;
        if(n===5)sonne('envol');else if(n===12)sonne('abime');
        aside.innerHTML=n===10?'<b>Le Dernier Serment</b>':n===11?
          '<small>Arène des Dragons</small><b>Areneddra</b><span>Création et direction du jeu</span><span>Merci à toi, Lieur.</span>':
          n===12?'<small>Le Donjon</small>':'';
        aside.style.transform=n===12?'translateY(-34%)':'none';
      }
      const fade=reduced?1:Math.min(ease((time-start)/.6),ease((next-time)/.65));
      canvas.style.opacity=aside.style.opacity=caption.style.opacity=fade;
      progress.style.width=((indisponible?time/duration:(time+23)/113)*100)+'%';
      render(n,reduced ? (n===12 && p>.65 ? .9 : .62) : p,reduced?0:time);
    }
    function resume() {
      if(video){
        film.play().catch(e=>{
          if(closed||paused||!video||!end.hidden||document.hidden||e.name==='AbortError')return;
          if(e.name==='NotAllowedError'){paused=true;pause.textContent='Lire avec le son'}
          else{indisponible=true;basculer(false)}
        });
        return;
      }
      last=performance.now();
      cancelAnimationFrame(tick);
      tick=requestAnimationFrame(loop);
    }
    function visibility() {
      if(document.hidden)stop();
      else if(!paused&&end.hidden)resume();
    }
    pause.onclick=()=>{
      paused=!paused;
      pause.textContent=paused?'Reprendre':'Pause';
      if(paused){stop();if(!video)musique('')}else{resume();if(!video)musique(morceau)}
    };
    skip.onclick=finish;
    replay.onclick=()=>{
      nav.hidden=false;end.hidden=true;
      time=0;frame=plan=-1;paused=false;
      pause.textContent='Pause';pause.focus();
      demarrer();
    };
    ok.onclick=exit;
    root.oncancel=e=>{e.preventDefault();end.hidden?finish():exit()};
    root.onkeydown=e=>{
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();if(!e.repeat)end.hidden?finish():exit()}
    };
    root.onclick=e=>e.stopPropagation();
    document.body.appendChild(root);
    if(root.showModal)root.showModal();else root.setAttribute('open','');
    document.addEventListener('visibilitychange',visibility);
    baisserMusique(true);
    demarrer();
    return true;
  }
  window.SermentFinal={accorder,jouer,init(fn){baisserMusique=fn}};
})();
