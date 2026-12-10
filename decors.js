/* Arène des Dragons — décors peints (fichier à part pour ne pas alourdir index.html).
   Deux images par monde, dans img/decors/ (fabriquées par graphisme/preparer_decors.py) :
     <monde>-fond.webp  panorama de l'horizon, posé sur un grand cylindre juste devant le ciel, répété en miroir sur 360°
     <monde>-sol.webp   sol de l'arène vu de dessus (+ <monde>-sol-lueur.webp : ce qui doit briller, lave, cristaux…)
   index.html appelle Decor.fond(...) et Decor.sol(...) dans buildEnv().
   Si ce fichier ou une image manque, le jeu garde son décor d'avant. */
(()=>{
 if(!window.THREE)return;
 const DIR='img/decors/';
 /* FOND = monde:[hauteur de l'horizon dans l'image (0 = bas, 1 = haut), nombre de copies en miroir autour de l'arène], donné par preparer_decors.py.
    SOL et LUEUR = mondes qui ont le fichier. */
 const FOND={volcan:[0.101,2],glacier:[0.09,2],foret:[0.09,2],cieux:[0.179,2],nuit:[0.111,2],plage:[0.129,2],hub:[0.104,2]},SOL={volcan:1,glacier:1,foret:1,cieux:1,nuit:1,plage:1,hub:1},LUEUR={volcan:1.1,glacier:0.9,nuit:1.3};
 const R=178,cache={};
 let jeton=0,recents=[];
 /* téléphones et tablettes : images réduites à l'ouverture (4 fois moins de mémoire, différence invisible sur un petit écran) */
 const PETIT=(window.matchMedia&&matchMedia('(pointer:coarse)').matches)||Math.min(screen.width,screen.height)<700;
 function reduit(im,max){
  const g=Math.max(im.width,im.height);if(!PETIT||g<=max)return im;
  const c=document.createElement('canvas');c.width=Math.round(im.width*max/g);c.height=Math.round(im.height*max/g);
  c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c;
 }
 /* on ne garde en mémoire que les images des 2 derniers mondes affichés */
 function garde(nom){
  recents=[nom].concat(recents.filter(x=>x!==nom));
  recents.splice(2).forEach(v=>Object.keys(cache).forEach(k=>{if(k.indexOf(v+'-')===0){if(cache[k].t)cache[k].t.dispose();delete cache[k]}}));
 }
 const rgb=h=>{const n=parseInt(String(h).replace('#',''),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]};
 /* charge une image une seule fois ; cb(texture) ou rien si le fichier manque */
 function image(nom,max,regle,cb){
  const c=cache[nom];
  if(c){if(c.t)cb(c.t);else if(c.q)c.q.push(cb);return}
  const e=cache[nom]={q:[cb]},im=new Image();
  im.onload=()=>{if(cache[nom]!==e)return;const t=new THREE.Texture(reduit(im,max));regle(t);t.needsUpdate=true;e.t=t;e.q.forEach(f=>f(t));e.q=null};
  im.onerror=()=>{e.q=null};
  im.src=DIR+nom+'.webp';
 }
 const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
 /* l'image est lue deux fois en miroir autour du cylindre ; le haut et le bas se fondent dans le ciel du jeu */
 const FS='uniform sampler2D map;uniform vec3 uT;uniform vec2 uN;varying vec2 vUv;void main(){float u=abs(fract(vUv.x*uN.x+uN.y)*2.-1.);vec3 c=texture2D(map,vec2(u,vUv.y)).rgb*uT;float a=smoothstep(1.,.78,vUv.y)*smoothstep(0.,.07,vUv.y);gl_FragColor=vec4(c,a);}';
 /* panorama : E = groupe du décor (vidé à chaque changement de décor), T = thème avec son ambiance, B = thème de base */
 function fond(E,nom,T,B){
  const k=++jeton;E.userData.decor=k;garde(nom);
  if(FOND[nom]==null)return;
  image(nom+'-fond',2048,t=>{t.minFilter=THREE.LinearFilter;t.generateMipmaps=false},t=>{
   if(E.userData.decor!==k)return;
   const im=t.image,[hz,n]=FOND[nom],H=2*Math.PI*R/n*im.height/im.width,y0=4-hz*H;
   /* teinte : l'ambiance (nuit, orage, brume…) assombrit ou colore le tableau comme elle colore le ciel */
   const a=rgb(T.sky[1]),b=rgb(B.sky[1]),tint=a.map((v,i)=>Math.max(.22,Math.min(1.45,1+((v+.04)/(b[i]+.04)-1)*.7)));
   const m=new THREE.ShaderMaterial({uniforms:{map:{value:t},uT:{value:new THREE.Vector3(tint[0],tint[1],tint[2])},uN:{value:new THREE.Vector2(n/2,((.25-n/4)%1+1)%1)}},vertexShader:VS,fragmentShader:FS,side:THREE.BackSide,transparent:true,depthWrite:false,fog:false});
   const o=new THREE.Mesh(new THREE.CylinderGeometry(R,R,H,72,1,true),m);
   o.position.y=y0+H/2;o.renderOrder=-20;o.frustumCulled=false;o.userData.decor=1;E.add(o);
  });
 }
 /* sol de l'arène : remplace la pierre dessinée par le sol peint (le disque garde ses ombres et son éclairage) */
 function sol(fl,nom){
  if(!SOL[nom])return;
  image(nom+'-sol',1024,t=>{t.encoding=THREE.sRGBEncoding;t.anisotropy=8},t=>{
   if(!fl.parent)return;const m=fl.material;
   m.map=t;m.normalMap=null;m.roughness=.86;m.color.setRGB(1,1,1);m.needsUpdate=true;
   if(LUEUR[nom])image(nom+'-sol-lueur',512,g=>{g.encoding=THREE.sRGBEncoding},g=>{
    if(!fl.parent)return;m.emissiveMap=g;m.emissive.setRGB(1,1,1);m.emissiveIntensity=LUEUR[nom];m.needsUpdate=true});
  });
 }
 window.Decor={fond,sol,FOND,SOL,LUEUR,PETIT};
})();
