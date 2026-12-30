/* Patatrac : tous les dessins (personnages, armes, décor), en Canvas 2D. Lumière en haut à gauche. */
(function () {
'use strict';
const INK = '#2c1730', TAU = Math.PI * 2;
// top = [x, y, largeur] où se pose un chapeau, eye = hauteur des yeux
const VEG = [
  { id: 'patate',     name: 'Patate',     le: 'La patate',      col: '#ffc12e', deep: '#c97a12', top: [58, 40, 62], eye: 78 },
  { id: 'aubergine',  name: 'Aubergine',  le: "L'aubergine",    col: '#a45cf0', deep: '#5b2a9e', top: [62, 36, 54], eye: 80 },
  { id: 'radis',      name: 'Radis',      le: 'Le radis',       col: '#ff4f86', deep: '#b81f57', top: [62, 46, 62], eye: 80 },
  { id: 'brocoli',    name: 'Brocoli',    le: 'Le brocoli',     col: '#39c46a', deep: '#14753f', top: [62, 16, 72], eye: 88 },
  { id: 'piment',     name: 'Piment',     le: 'Le piment',      col: '#ff5a2a', deep: '#b3260f', top: [60, 36, 56], eye: 76 },
  { id: 'avocat',     name: 'Avocat',     le: "L'avocat",       col: '#a9db3a', deep: '#4f7a1c', top: [62, 34, 46], eye: 66 },
  { id: 'champignon', name: 'Champignon', le: 'Le champignon',  col: '#ffe3c2', deep: '#b98558', top: [62, 18, 66], eye: 92 },
  { id: 'chou',       name: 'Chou',       le: 'Le chou',        col: '#3cc4e6', deep: '#1b7a96', top: [62, 32, 64], eye: 82 }
];
const cv = (w, h, soft) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); c.x = c.getContext('2d', soft ? { willReadFrequently: true } : undefined); return c; };
const E = (x, y, a, b, r = 0) => { const p = new Path2D(); p.ellipse(x, y, a, b, r, 0, TAU); return p; };
const D = d => new Path2D(d);

/** Volume cartoon : base, croissant d'ombre en bas à droite, contour. */
function vol(c, path, base, shade, lw = 5, dx = -9, dy = -8) {
  c.save(); c.clip(path); c.fillStyle = shade; c.fill(path);
  c.translate(dx, dy); c.fillStyle = base; c.fill(path); c.restore();
  c.lineWidth = lw; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(path);
}
const shine = (c, x, y, a, b, r, o = .55) => { c.fillStyle = `rgba(255,255,255,${o})`; c.fill(E(x, y, a, b, r)); };

function face(c, ex, y, look) {
  c.lineCap = 'round'; c.lineJoin = 'round';
  const dizzy = ex === 'hurt', air = ex === 'air', win = ex === 'win', blink = ex === 'blink';
  for (const s of [-1, 1]) {
    const x = 62 + s * 13;
    if (dizzy) {
      c.fillStyle='#ffefb9';c.fill(E(x,y,12,12));
      c.strokeStyle=INK;c.lineWidth=3.4;
      c.stroke(D(`M${x-10} ${y+5}c-7-17 19-22 20-6c1 13-16 13-15 2c1-7 10-6 8 0`));
      continue;
    }
    if (blink || win) { c.strokeStyle = INK; c.lineWidth = 4.5; c.stroke(D(win ? `M${x - 8} ${y + 3}q8 -12 16 0` : `M${x - 8} ${y}q8 6 16 0`)); continue; }
    const e = E(x, y, air ? 12.5 : 11, air ? 16 : 12.5);
    const pearl=c.createRadialGradient(x-3,y-5,1,x,y,15);
    pearl.addColorStop(0,'#fff');pearl.addColorStop(.7,'#fff8e9');pearl.addColorStop(1,'#b099af');
    c.fillStyle=pearl;c.fill(e); c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke(e);
    const px = x + (air ? 0 : 3.5), py = y + (air ? 0 : 1);
    c.fillStyle = INK; c.fill(E(px, py, air ? 3.8 : 5.6, air ? 4.2 : 6.6)); c.fillStyle = '#fff'; c.fill(E(px + 1.8, py - 2.4, 1.9, 2.1));
  }
  c.strokeStyle = INK; c.lineWidth = 4.5;
  if (!dizzy && !blink && !win) c.stroke(D(air ? `M42 ${y - 21}q7 -6 14 -2M82 ${y - 21}q-7 -6 -14 -2` : `M40 ${y - 17}l17 5M84 ${y - 17}l-17 5`));
  if(air){
    const drop=D(`M94 ${y-25}q18 17 6 22q-14 3-6-22Z`);
    c.fillStyle='#76f2ff';c.fill(drop);c.lineWidth=3;c.stroke(drop);
    c.fillStyle='white';c.fill(E(97,y-11,1.8,3.2));
  }
  if (air || win) { const m = air ? E(63, y + 27, 9, 10) : D(`M48 ${y + 14}q15 6 30 0q-2 20 -15 20q-13 0 -15 -20z`); c.fillStyle = '#7a1630'; c.fill(m); c.save(); c.clip(m); c.fillStyle = '#ff7b8e'; c.fill(E(63, y + 33, 9, 6)); c.restore(); c.lineWidth = 3.5; c.stroke(m); }
  else if (dizzy) c.stroke(D(`M50 ${y + 22}q4 -7 8 0t8 0t8 0`));
  else c.stroke(D(`M54 ${y + 19}q11 7 19 -4`));
}
/** Boîte 124 x 144, centre du corps en (62, 82). */
// Les corps sont des textures. Les yeux, les gestes, les chaussures et les accessoires restent indépendants.
const jouets = new Image(), pouvoirs = new Image();
jouets.src='legumes.webp?v=22'; pouvoirs.src='cartes.webp?v=22';
const panoramas=new Image();
panoramas.src='paysages.webp?v=22';
const ready = Promise.allSettled([jouets.decode(),pouvoirs.decode(),panoramas.decode()]);
function panorama(w,h,B) {
  if(!panoramas.naturalWidth) return null;
  const n=B.world==='potager' && B.alt?5:['potager','banquise','volcan','lune','bonbons'].indexOf(B.world);
  const out=cv(w,h), c=out.x;
  c.imageSmoothingQuality='high';
  // Conserver les proportions et recentrer la vue portrait sur un repère du paysage.
  const scale=Math.max(w/617,h/408), sw=w/scale, sh=h/scale;
  const x=(n%2)*627+5+(617-sw)*[.79,.24,.64,.78,.74,.57][n],y=Math.floor(n/2)*418+5+(408-sh)*.47;
  c.drawImage(panoramas,x,y,sw,sh,0,0,w,h);
  c.fillStyle=B.night?'rgba(26,22,93,.38)':B.alt && n!==5?'rgba(119,49,133,.18)':'rgba(242,243,255,.12)';
  c.fillRect(0,0,w,h);
  const g=c.createRadialGradient(w*.5,h*.43,0,w*.5,h*.43,Math.max(w,h)*.61);
  if(Math.min(w,h)>340)scenery(c,w,h,B);
  g.addColorStop(0,'rgba(255,255,255,.12)');g.addColorStop(.63,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(45,12,65,.35)');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  return out;
}
// Détails du diorama tracés à la résolution de l'écran. Les bords sont au
// point, les collines au loin restent diffuses derrière les personnages.
function scenery(c,w,h,B){
  const r=Patatrac.rng(B.seed^0x53fd1a),m=Math.min(w,h),world=B.world;
  c.save();
  c.lineCap=c.lineJoin='round';
  if(world==='lune' || B.night){
    for(let i=0;i<125;i++){
      const x=w*r(),y=h*r()*.76,s=m*(.0007+.0022*r());
      c.fillStyle=i%3?'#effdff':'#ffe6ad';c.globalAlpha=.2+r()*.65;
      c.fill(E(x,y,s,s));
      if(i%11===0){
        c.save();c.translate(x,y);c.scale(s,s);
        c.fill(D('M0 -6Q.3 -.5 4 0Q.3 .5 0 6Q-.3 .5 -4 0Q-.3 -.5 0 -6'));c.restore();
      }
    }
  }
  for(const side of [0,1]){
    c.save();c.translate(w*side,h*(side?.83:.79));
    const s=m/770;c.scale(side?-s:s,s);
    // Garder le centre dégagé, y compris au format vertical.
    const muted=B.alt || B.night;
    c.globalAlpha=muted?.68:.79;
    if(world==='potager'){
      const leaf=(x,y,n,a)=>{
        c.save();c.translate(x,y);c.rotate(a);c.scale(n,n);
        const p=D('M0 0C-42 -12 -47 -68 0 -112C32 -62 49 -20 0 0');
        const g=c.createLinearGradient(-34,0,34,0);
        g.addColorStop(0,'#426f42');g.addColorStop(.31,muted?'#c5ad62':'#bcdf62');
        g.addColorStop(.57,'#68973d');g.addColorStop(1,'#365437');
        c.fillStyle=g;c.fill(p);c.strokeStyle='#38522f7a';c.lineWidth=3;
        c.stroke(D('M0 0Q-5 -54 0 -95M-1 -26L19 -47M-1 -45L-20 -64'));
        c.restore();
      };
      for(let j=0;j<12;j++)leaf(r()*115,55+120*r(),.8+r()*.9,-.55+r()*1.7);
      const stem=D('M-25 202C35 135 12 -52 94 -105Q124 -114 111 -65');
      for(const [color,n] of [['#32432b',14],['#8db44c',10],['#c8db6d',3]]){
        c.lineWidth=n;c.strokeStyle=color;c.stroke(stem);
      }
      leaf(63,-66,.94,-.92);leaf(98,-102,.63,1.3);
      for(const [x,y,t] of [[111,-38,37],[59,18,45]]){
        pellet(c,x,y,t,t*.94,'#ffb875','#de473a','#7f2341');
        shine(c,x-.43*t,y-.51*t,t*.2,t*.092,-.54,.55);
        for(let i=-1;i<=1;i++)leaf(x,y-t*.9,.23,i*1.22);
      }
    }else if(world==='banquise'){
      for(const [x,y,n] of [[122,55,.81],[41,75,1.36]]){
        for(let i=0;i<5;i++){
          const a=53-i*8,b=y-i*38*n;
          pellet(c,x,b,a*n,29*n,'#93cedf','#457f96','#154579');
          pellet(c,x,b-14*n,(a+1)*n,23*n,'#fff','#e4faff','#89bbdf');
        }
      }
    }else if(world==='bonbons'){
      for(const [x,y,n] of [[51,-92,59],[136,-5,37]]){
        c.lineWidth=11;c.strokeStyle='#fff7e2';c.beginPath();c.moveTo(x,y);c.lineTo(x,168);c.stroke();
        pellet(c,x,y,n,n,'#ffbada','#ff77af','#a4317f');
        c.beginPath();
        for(let j=0;j<120;j++){
          const a=j*.152,d=n*(.05+j*.0068);
          c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);
        }
        c.strokeStyle='#fff8c4';c.lineWidth=n*.138;c.stroke();shine(c,x-n*.33,y-n*.61,n*.25,n*.076,-.5,.82);
      }
    }else if(world==='volcan'){
      for(let j=0;j<9;j++){
        const x=22+j*17,y=-96+75*r()+j*9;
        pellet(c,x,y+92,43,116,'#cb686a','#733956','#372644',-.22);
        if(j%2===0){
          c.strokeStyle='#ffb151';c.lineWidth=3;c.stroke(D('M'+x+' '+y+'l-6 15 13 14 -6 22'));
        }
      }
    }else if(world==='lune'){
      for(const [x,y,t] of [[50,28,101],[151,68,56]]){
        pellet(c,x,y,t,t,'#c7c1ff','#7774ac','#3c3478');
        for(const [a,b,n] of [[.25,-.36,.26],[-.19,-.68,.125],[-.21,.13,.18]]){
          const X=x+a*t,Y=y+b*t;
          pellet(c,X,Y,t*n,t*n*.66,'#aaa5eb','#9896d5','#635c9f',.26);
          c.fillStyle='#48457d';c.fill(E(X,Y-2,t*n*.83,t*n*.49,.26));
        }
      }
    }
    c.restore();
  }
  c.restore();
}
// Les pictogrammes gardent le même contour à l'écran et dans l'atlas Phaser.
const badges={
  charge:'M34 10L17 35H29L25 55L47 26H35L40 10Z',
  rare:'M32 10L47 30L32 54L17 30Z',
  or:'M32 10L39 24L54 26L43 37L46 52L32 45L18 52L21 37L10 26L25 24Z',
  secours:'M29 12H35V22H43V28H35V45Q44 43 45 37H40L49 28L55 41L51 39Q48 50 32 54Q16 50 13 39L9 41L15 28L24 37H19Q20 43 29 45V28H21V22H29Z',
  apocalypse:'M6 38L37 5L32 21L59 7L42 34L56 30L29 57Q7 64 6 38Z',
  tsunami:'M3 52Q15 7 39 11Q57 11 60 28Q46 18 42 32Q39 50 62 47L57 56H5Z',
  trou:'M8 43C-3 15 33 -4 52 16Q17 5 13 37C27 7 67 21 55 42Q59 25 41 28C65 42 35 71 15 54Q41 58 38 40Q29 59 8 43Z',
  mine:'M22 18Q20 3 35 11T50 6L53 12Q45 21 34 15Q29 11 29 20H44V58H10V18Z',
  architecte:'M4 13H29V30H4ZM35 13H60V30H35ZM4 36H16V53H4ZM22 36H42V53H22ZM48 36H60V53H48Z',
  voleur:'M5 19Q20 17 32 23Q44 17 59 19L55 40Q47 52 32 41Q17 52 9 40ZM15 29L25 32L19 36ZM49 29L45 36L39 32Z',
  inversion:'M4 23L18 6L32 23H23V52H13V23ZM32 40H41V12H51V40H60L46 58Z',
  demolition:'M8 14L20 3L52 33L40 46L30 35L12 59L3 51L23 29Z'
};
function badge(c,k,color){
  const grad=c.createLinearGradient(0,8,0,55);
  grad.addColorStop(0,'#fff');grad.addColorStop(.4,color);grad.addColorStop(1,'#e15842');
  const path=D(badges[k]);
  c.save();c.lineJoin='round';c.lineWidth=4;c.strokeStyle=INK;c.fillStyle=grad;c.stroke(path);c.fill(path,'evenodd');
  if(k==='apocalypse'||k==='trou'){
    const core=E(k==='trou'?32:21,k==='trou'?32:41,12,12);
    c.fillStyle=k==='trou'?'#21074a':'#ffe700';c.fill(core);c.stroke(core);
  }
  c.restore();
}
function loot(c,k){
  const color=Elan.LOOT[k].color;
  c.save();c.lineJoin='round';c.strokeStyle=INK;c.lineWidth=4;
  const body=D('M4 10Q4 5 9 5H55Q60 5 60 10V54Q60 59 55 59H9Q4 59 4 54Z');
  c.fillStyle=color;c.fill(body);c.stroke(body);
  const relief=c.createRadialGradient(19,15,3,28,30,37);
  relief.addColorStop(0,'#ffffff88');relief.addColorStop(.57,'#ffffff00');relief.addColorStop(1,'#29174368');
  c.fillStyle=relief;c.fill(body);
  c.fillStyle='#fff9';c.fillRect(8,9,48,5);c.fillStyle='#21123266';c.fillRect(7,48,50,8);
  c.fillStyle=INK;c.fillRect(5,25,53,5);
  c.fill(E(32,32,22,22));c.translate(5,5);c.scale(.84,.84);
  badge(c,k,k==='or'?'#ffe956':'#fcffff');c.restore();
}
function power(c,k,x=0,y=0,w=64,h=64){
  if(k==='petitpois'){
    c.save();c.translate(x,y);c.scale(w/64,h/64);c.lineCap='round';
    for(const [color,width] of [[INK,7],['#cded51',3]]){
      c.strokeStyle=color;c.lineWidth=width;c.stroke(D('M6 38L27 27M14 48L34 37M30 50L41 40'));
    }
    pellet(c,40,25,20,20,'#edff87','#86cc32','#348537');
    shine(c,34,17,7,4,-.48,.9);
    c.fillStyle=INK;c.fill(D('M40 23L46 25L45 30L42 30ZM51 24L55 20L54 28L52 28Z'));
    c.strokeStyle=INK;c.lineWidth=2;c.stroke(D('M45 35Q48 32 52 33'));
    c.restore();return;
  }
  if(['ricochet','filet','piment'].includes(k)){
    c.save();c.translate(x,y);c.scale(w/64,h/64);c.lineJoin=c.lineCap='round';
    if(k==='ricochet'){
      c.strokeStyle='#492571';c.lineWidth=10;c.stroke(D('M6 22L20 50L49 12L57 23'));
      c.strokeStyle='#f9b53a';c.lineWidth=5;c.stroke(D('M6 22L20 50L49 12L57 23'));
      pellet(c,43,21,17,17,'#ffffcd','#ff7934','#9d2b63');shine(c,38,15,6,3,-.4,.85);
      c.strokeStyle='#fff9ab';c.lineWidth=4;c.stroke(D('M29 24Q43 30 55 14'));
    }else if(k==='piment'){
      const chilli=D('M4 50Q26 53 28 24Q30 8 46 14Q65 20 47 43Q29 64 4 54Z');
      vol(c,chilli,'#fa3035','#b21149',3.3,-4,-7);
      c.lineWidth=4;c.strokeStyle='#ffce80';c.stroke(D('M20 50Q32 47 34 31'));
      vol(c,D('M29 17Q35 9 44 12Q46 1 57 3L58 9Q50 9 49 15Q57 18 54 28L44 20L40 25L37 19Z'),'#8fe439','#3b9c3d',3,-3,-3);
    }else{
      const rim=E(37,25,20,20);
      c.strokeStyle=INK;c.lineWidth=12;c.stroke(D('M7 56L25 37'));c.lineWidth=7;c.strokeStyle='#ff9742';c.stroke(D('M7 56L25 37'));
      c.strokeStyle=INK;c.lineWidth=9;c.stroke(rim);c.strokeStyle='#08aeae';c.lineWidth=5;c.stroke(rim);
      c.clip(rim);c.fillStyle='#253271';c.fill(rim);
      for(let d=-45;d<=65;d+=12)for(const j of [1,-1]){
        c.lineWidth=3;c.strokeStyle='#89faff';c.beginPath();c.moveTo(37+d,0);c.lineTo(37+d+j*50,50);c.stroke();
      }
    }
    c.restore();return;
  }
  if(Elan.LEGENDS.includes(k)){
    c.save();c.translate(x,y);c.scale(w/64,h/64);
    badge(c,k,({tsunami:'#57edff',inversion:'#83fed0',apocalypse:'#ffad28',mine:'#ff574a',architecte:'#ffa951'})[k]||'#e3a9ff');
    c.restore();return;
  }
  const n=Elan.KINDS.indexOf(k);
  if(!pouvoirs.naturalWidth || n<0) return weapon(c,k);
  // L'aile de l'abeille déborde sur la case du boomerang dans la planche.
  if(k==='essaim') return c.drawImage(pouvoirs,456,480,184,160,x,y+h*.065,w,h*.87);
  if(k==='retour') {
    c.save(); c.beginPath(); c.moveTo(x,y); c.lineTo(x+w,y); c.lineTo(x+w*.75,y+h);
    c.lineTo(x,y+h); c.closePath(); c.clip();
  }
  const inset=k==='fusee'||k==='tornade'?6:0;
  c.drawImage(pouvoirs,160*(n%4),Math.floor(n/4)*160+inset,160,160-inset,x,y,w,h);
  if(k==='retour') c.restore();
}
// Crêtes et creux du bout du pouce. Cuits une seule fois dans les textures.
function thumbprint(c,x,y,size,angle){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size*.81);
  c.lineCap='round';
  for(let i=0;i<8;i++){
    const r=3+3*i;
    for(const light of [1,0]){
      c.strokeStyle=light?'#fff5b92b':'#260e3138';c.lineWidth=light?1.6:1.35;
      c.beginPath();c.ellipse(1.2*Math.sin(i*.62),light*1.35,r,r*1.16,-.18,.8+i*.08,6.6-i*.12);c.stroke();
    }
  }
  c.restore();
}
function puppet(c,id,ex) {
  const n=VEG.findIndex(o=>o.id===id), air=['air','flap','panic','hurt'].includes(ex), win=ex==='win';
  const [offset,width,top,eye,span]=[
    [-7,121,7,78,43],[0,123,4,78,40],[0,124,0,85,40],[0,116,3,88,31],
    [0,122,1,77,32],[0,119,5,58,40],[0,118,-3,94,34],[0,116,15,73,46]
  ][n];
  c.save();
  for(const d of [-1,1]){
    const x=62+d*(air?25:17),y=air?124+(ex==='flap'?d:-d)*7:132;
    vol(c,E(x,y,15,9,d*(air?.48:.12)),'#bd6036','#602032',3.3,-1,-4);
    shine(c,x-4,y-4,5,2,-.25);
  }
  // Ombre de contour précalculée dans l’atlas, aucune opération de filtre pendant le jeu.
  c.save(); c.imageSmoothingQuality='high';c.shadowColor='#210f36'; c.shadowBlur=4;c.shadowOffsetY=3;
  const draw=()=>c.drawImage(jouets,(n%4)*256+1,Math.floor(n/4)*256+1,254,254,62-width/2+offset,top,width,131-top);
  draw(); c.shadowOffsetY=-1; draw(); c.restore();
  // La silhouette découpée sert aussi de masque à la patine de l'argile.
  c.save();c.globalCompositeOperation='source-atop';
  thumbprint(c,33,eye-25,.77,-.44);
  thumbprint(c,90,eye+26,.52,.52);
  const polish=c.createRadialGradient(40,42,18,53,60,74);
  polish.addColorStop(0,'#ffecb322');polish.addColorStop(.58,'#ffbc5a00');polish.addColorStop(1,'#48122e6b');
  c.fillStyle=polish;c.fillRect(0,0,124,150);
  c.restore();
  for(const d of [-1,1]){
    const x=62+d*span,y=win?58:air?((d>0)!==(ex==='flap')?51:95):id==='piment'?85:104;
    c.lineWidth=7; c.lineCap='round'; c.strokeStyle='#572234';
    c.beginPath(); c.moveTo(62+d*(span-10),94); c.lineTo(x,y); c.stroke();
    vol(c,E(x,y,air?12:10,11,d*.5),'#d67738','#823025',3,-2,-4);
    shine(c,x-3,y-5,4,2,-.4);
  }
  c.translate(62,eye);c.scale(1.09,id==='champignon'?.89:1.04);c.translate(-62,-eye);
  if(ex==='charge' || ex==='panic'){
    for(const d of [-1,1])pellet(c,62+d*23,eye+13,11,8,'#ffcf95','#fa8153','#bd4a3b');
  }
  face(c,ex==='flap'||ex==='panic'?'air':ex==='charge'?'idle':ex,eye);
  if(ex==='panic'){
    c.fillStyle=INK;c.fill(E(62,eye+28,12,12));
    c.fillStyle='#ff6f80';c.fill(E(62,eye+34,8,4));
  }
  if(id==='avocat' && ex==='idle'){
    c.fillStyle='#45233e'; c.beginPath(); c.roundRect(35,eye-8,54,14,7); c.fill();
    shine(c,51,eye-4,6,2,-.3); shine(c,74,eye-4,6,2,-.3);
  }
  c.restore();
}
function veg(c, id, ex) {
  if(jouets.naturalWidth && VEG.some(v=>v.id===id)) return puppet(c,id,ex);
  const air = ex === 'air' || ex === 'hurt';
  for (const s of [-1, 1]) vol(c, E(62 + s * (air ? 24 : 17), air ? 131 : 133, 14, 8, air ? s * .5 : 0), '#8a4a32', '#5b2c26', 4, -2, -4);
  if (id === 'patate') {
    const b = D('M58 26C84 18 106 42 106 70C108 104 92 130 60 130C28 131 14 108 18 78C20 50 36 32 58 26Z');
    vol(c, b, '#f7c25a', '#d08a32');
    c.save(); c.clip(b); c.fillStyle = '#c17c2c'; for (const [x, y, r] of [[30, 98, 5], [92, 104, 6], [88, 62, 3.5], [44, 118, 4], [34, 66, 3]]) c.fill(E(x, y, r, r * .65, .4));
    c.fillStyle = '#e8413c'; c.fill(D('M8 50Q60 34 116 48L116 62Q60 47 8 64Z')); c.fillStyle = '#ab2030'; c.fill(D('M8 60Q60 44 116 58L116 63Q60 49 8 65Z')); c.restore();
    c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke(D('M23 60Q62 46 104 60M29 47Q62 35 98 47'));
    const k = D('M26 54L8 44L10 57L5 69L22 66Z'); vol(c, k, '#e8413c', '#ab2030', 3.5, -2, -3); shine(c, 44, 34, 9, 4, -.4);
    face(c, ex, 78);
  } else if (id === 'aubergine') {
    const b = D('M62 30C80 30 84 48 94 66C110 94 100 131 62 131C24 131 14 94 30 66C40 48 44 30 62 30Z');
    vol(c, b, '#8f4fe0', '#54229c'); shine(c, 36, 88, 5, 17, .25, .4);
    vol(c, D('M59 28Q56 12 66 5L74 10Q68 18 69 28Z'), '#6fbf4b', '#3b8a3b', 4, -2, -2);
    vol(c, D('M62 22C78 21 90 32 96 48Q84 45 80 54Q70 43 62 57Q54 43 44 54Q40 45 28 48C34 32 46 21 62 22Z'), '#83d158', '#43963e', 4.5, -4, -5);
    face(c, ex, 80);
  } else if (id === 'radis') {
    for (const [d, r] of [['M60 40C40 34 28 20 32 4C48 6 60 22 62 40Z', 0], ['M64 40C84 34 96 20 92 4C76 6 64 22 62 40Z', 0], ['M62 42C50 28 50 10 62 -1C74 10 74 28 62 42Z', 0]]) { vol(c, D(d), '#7fd651', '#3f9a3c', 4.5, -4, -4); }
    c.strokeStyle = '#3f9a3c'; c.lineWidth = 3; c.stroke(D('M62 8V34'));
    const b = D('M62 38C96 34 112 60 106 86C101 110 80 122 62 134C44 122 23 110 18 86C12 60 28 34 62 38Z');
    vol(c, b, '#ff5a8c', '#c02a62');
    c.save(); c.clip(b); c.fillStyle = '#fff'; c.fill(D('M10 114Q24 106 34 114T62 112T90 114T116 108V144H10Z')); c.fillStyle = '#e8c9d8'; c.fill(D('M70 144Q88 122 116 106V144Z')); c.restore();
    c.strokeStyle = INK; c.lineWidth = 5; c.stroke(b); shine(c, 36, 58, 10, 6, -.7);
    face(c, ex, 80);
  } else if (id === 'piment') {
    const b = D('M34 38C54 24 84 30 94 48C108 74 100 112 74 126C58 135 34 134 26 128C40 122 42 110 34 94C24 76 22 50 34 38Z');
    vol(c, b, '#ff5630', '#b3220f'); shine(c, 40, 58, 5, 13, .1, .5);
    vol(c, D('M58 26Q54 12 66 4L75 9Q67 16 70 27Z'), '#6fbf4b', '#3b8a3b', 4, -2, -2);
    vol(c, D('M30 44Q36 24 62 24Q88 24 98 48Q86 42 78 50Q68 40 60 50Q50 40 42 50Q36 42 30 44Z'), '#83d158', '#43963e', 4.5, -4, -5);
    face(c, ex, 76);
  } else if (id === 'avocat') {
    const b = D('M62 24C80 24 86 44 92 62C108 82 106 131 62 131C18 131 16 82 32 62C38 44 44 24 62 24Z'), q = D('M62 36C73 36 77 52 82 66C94 84 92 121 62 121C32 121 30 84 42 66C47 52 51 36 62 36Z');
    vol(c, b, '#5f9a2e', '#35621a'); c.fillStyle = '#c9e86a'; c.fill(q); c.save(); c.clip(q); c.fillStyle = '#f1f7b4'; c.fill(E(60, 84, 24, 38)); c.restore();
    vol(c, E(62, 107, 15, 13), '#a4633a', '#6d3a22', 4, -3, -3); shine(c, 56, 102, 4, 3, -.5, .6); face(c, ex === 'win' || ex === 'air' ? 'idle' : ex, 66);
  } else if (id === 'champignon') {
    vol(c, D('M40 62C42 92 32 114 42 130H82C92 114 82 92 84 62Z'), '#fff1dc', '#dcbf9c');
    vol(c, D('M8 66C6 30 34 10 62 10C90 10 118 30 116 66Q90 78 62 78Q34 78 8 66Z'), '#e8a66c', '#b26c3c', 5, -8, -9);
    c.fillStyle = '#ffe9cf'; for (const [x, y, a, b2] of [[36, 36, 11, 8], [74, 26, 10, 7], [94, 50, 8, 7], [58, 54, 9, 6], [22, 57, 6, 5]]) c.fill(E(x, y, a, b2, -.2)); face(c, ex, 92);
  } else if (id === 'chou') {
    const b = D('M62 26C94 24 110 52 107 82C104 114 86 131 62 131C38 131 20 114 17 82C14 52 30 24 62 26Z'); vol(c, b, '#6fdcf0', '#2b93b0');
    vol(c, D('M17 74C4 62 10 34 34 30C28 48 34 62 30 80C28 98 36 112 46 128C26 126 14 104 17 74Z'), '#8fe9f7', '#3aa6c2', 4.5, -3, -5); vol(c, D('M107 74C120 62 114 34 90 30C96 48 90 62 94 80C96 98 88 112 78 128C98 126 110 104 107 74Z'), '#5ccbe2', '#2b8ca8', 4.5, -3, -5);
    vol(c, D('M34 40Q38 16 62 18Q86 16 90 40Q76 32 62 42Q48 32 34 40Z'), '#a6f1fb', '#4bb4cd', 4.5, -3, -4); c.strokeStyle = '#3aa6c2'; c.lineWidth = 3; c.stroke(D('M62 24V38M22 60Q26 84 24 100M102 60Q98 84 100 100')); face(c, ex, 82);
  } else {
    const b = D('M36 62C38 92 26 116 38 130H86C98 116 86 92 88 62Z');
    vol(c, b, '#c4ea7c', '#86bd4a');
    const f = [[24, 56, 19], [100, 56, 19], [40, 34, 22], [84, 34, 22], [62, 24, 22], [62, 48, 21], [40, 58, 14], [84, 58, 14]];
    c.fillStyle = INK; for (const [x, y, r] of f) c.fill(E(x, y, r + 4.5, r + 4.5));
    c.fillStyle = '#1f8a4a'; for (const [x, y, r] of f) c.fill(E(x, y, r, r));
    c.fillStyle = '#39b862'; for (const [x, y, r] of f) c.fill(E(x - 3, y - 4, r * .76, r * .74));
    c.fillStyle = '#7fe08c'; for (const [x, y] of [[34, 24], [58, 13], [80, 24], [18, 47], [94, 47], [56, 40], [70, 28], [46, 34]]) c.fill(E(x, y, 4, 3, -.5));
    face(c, ex, 88);
  }
}
const HATS = [{ id: '', name: 'Aucun' }, { id: 'casquette', name: 'Casquette' }, { id: 'couronne', name: 'Couronne' }, { id: 'pirate', name: 'Pirate' }, { id: 'viking', name: 'Viking' }, { id: 'toque', name: 'Toque' }, { id: 'noel', name: 'Bonnet' }, { id: 'lunettes', name: 'Lunettes' }, { id: 'noeud', name: 'Nœud' }];
/** Accessoire, posé en (0, 0) sur une tête de 60 de large. Les lunettes sont centrées sur les yeux. */
function hat(c, h) {
  const v = (d, a, b, w = 4.5, x = -4, y = -5) => vol(c, D(d), a, b, w, x, y);
  if (h === 'casquette') { v('M-31 2Q-33 -30 0 -31Q33 -30 31 2Z', '#3f8bff', '#1f57c4'); v('M4 -6Q40 -12 58 2Q52 11 30 8Q14 3 4 4Z', '#2f6fe0', '#1a479e', 4.5, -2, -4); v('M-6 -31Q0 -38 6 -31Z', '#ffd23c', '#e09a1c', 3); c.fillStyle = '#fff'; c.fill(E(-3, -15, 8, 8)); c.fillStyle = '#ff4b45'; c.fill(E(-3, -15, 4.500, 4.500)); }
  else if (h === 'couronne') { v('M-29 4L-33 -27L-15 -13L0 -36L15 -13L33 -27L29 4Q0 10 -29 4Z', '#ffd23c', '#e0951c'); for (const [x, y, q] of [[-33, -28, '#ff4f86'], [0, -37, '#3cc4e6'], [33, -28, '#ff4f86']]) { c.fillStyle = INK; c.fill(E(x, y, 6.500, 6.500)); c.fillStyle = q; c.fill(E(x, y, 4, 4)); } c.fillStyle = '#ff4b45'; c.fill(E(0, -4, 5, 5)); c.fillStyle = '#39c46a'; c.fill(E(-16, -3, 3.500, 3.500)); c.fill(E(16, -3, 3.500, 3.500)); }
  else if (h === 'pirate') { v('M-50 0Q-46 -20 -24 -24Q-14 -44 0 -44Q14 -44 24 -24Q46 -20 50 0Q26 -11 0 -9Q-26 -11 -50 0Z', '#3a3350', '#1d1830'); c.strokeStyle = '#ffd23c'; c.lineWidth = 3; c.lineCap = 'round'; c.stroke(D('M-43 -5Q-22 -16 0 -14Q22 -16 43 -5')); c.fillStyle = '#fff'; c.fill(E(0, -29, 8, 7.500)); c.fillRect(-4, -25, 8, 7); c.fillStyle = '#1d1830'; c.fill(E(-3, -29, 2, 2.400)); c.fill(E(3, -29, 2, 2.400)); }
  else if (h === 'viking') { v('M-28 -6Q-56 -8 -52 -42Q-42 -24 -26 -20Z', '#fff3dc', '#d8bd94'); v('M28 -6Q56 -8 52 -42Q42 -24 26 -20Z', '#fff3dc', '#d8bd94'); v('M-32 2Q-32 -34 0 -35Q32 -34 32 2Z', '#b9c4d6', '#7f8aa4'); v('M-35 6V-6Q0 -14 35 -6V6Q0 -2 -35 6Z', '#e0a13c', '#a5691c', 4); c.fillStyle = '#e0a13c'; c.fillRect(-3, -34, 6, 26); }
  else if (h === 'toque') { v('M-28 -12C-50 -18 -44 -46 -24 -42C-20 -58 20 -58 24 -42C44 -46 50 -18 28 -12Z', '#fff', '#cfd6e6'); v('M-28 4V-16Q0 -22 28 -16V4Q0 9 -28 4Z', '#fff', '#dbe1ee'); c.strokeStyle = '#cfd6e6'; c.lineWidth = 3; c.stroke(D('M-14 -30V-22M0 -34V-24M14 -30V-22')); }
  else if (h === 'noel') { v('M-30 -4Q-26 -42 8 -44Q34 -44 48 -18Q36 -26 26 -22Q30 -12 30 -4Z', '#ff4b45', '#b81f2e'); v('M-35 6Q-38 -9 -24 -10Q0 -15 24 -10Q38 -9 35 6Q0 11 -35 6Z', '#fff', '#d3dcee', 4); vol(c, E(49, -14, 9.500, 9.500), '#fff', '#d3dcee', 4, -3, -3); }
  else if (h === 'lunettes') { c.strokeStyle = INK; c.lineWidth = 5; c.stroke(D('M-34 -3H34')); for (const x of [-14.500, 14.500]) { const q = D(`M${x - 14} -9H${x + 14}V1Q${x + 12} 12 ${x} 12Q${x - 12} 12 ${x - 14} 1Z`); vol(c, q, '#3a3350', '#1d1830', 4.5, -4, -4); c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 3; c.stroke(D(`M${x - 8} 3L${x - 2} -5M${x - 2} 5L${x + 3} -2`)); } }
  else if (h === 'noeud') { v('M0 -10Q-26 -34 -30 -12Q-32 8 0 -6Z', '#ff5f9e', '#c42a6c', 4); v('M0 -10Q26 -34 30 -12Q32 8 0 -6Z', '#ff5f9e', '#c42a6c', 4); vol(c, E(0, -9, 7.500, 7.500), '#ff8fbe', '#d8427f', 4, -2, -2); }
}
/** Personnage complet dans une boîte 124 x 178 : le corps est décalé de 32 vers le bas pour laisser la place au chapeau. */
function look(c, k, ex) {
  const V = VEG.find(v => v.id === k.id) || VEG[0]; c.save(); c.translate(0, 32); veg(c, V.id, ex);
  if (k.hat) { const [x, y, w] = V.top; if (k.hat === 'lunettes') c.translate(62, jouets.naturalWidth ? [78,78,85,88,77,58,94,73][VEG.indexOf(V)] : V.eye); else if (k.hat === 'noeud') { c.translate(x + w * .3, y - 1); c.rotate(.25); } else { c.translate(x, y); c.scale(w / 60, Math.min(1, w / 60)); } hat(c, k.hat); }
  c.restore();
}
/** Trois points : ce bot ne jouera pas de carte. */
function wait(c){c.fillStyle='#fff';for(const x of [15,32,49])c.fill(E(x,32,5.5,5.5));}
/** Arme dans une boîte 64 x 64. */
function weapon(c, w) {
  const star = (x, y, r, a, b) => { let d = ''; for (let i = 0; i < 10; i++) { const q = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * .42 : r; d += (i ? 'L' : 'M') + (x + Math.cos(q) * k) + ' ' + (y + Math.sin(q) * k * .7); } vol(c, D(d + 'Z'), a, b, 3, -1, -1); };
  if (w === 'tomate') { vol(c, E(32, 36, 23, 21), '#ff4a37', '#b81f2e', 4, -5, -5); shine(c, 21, 29, 6, 4, -.6); star(32, 17, 15, '#6cc648', '#3b8f3b'); }
  else if (w === 'citrouille') {
    vol(c, D('M29 18Q27 8 36 5L41 9Q36 12 37 19Z'), '#6cb04a', '#3b7f3b', 3, -1, -1);
    vol(c, E(32, 37, 27, 20), '#ff9226', '#c9520f', 4, -5, -5);
    c.strokeStyle = '#c9520f'; c.lineWidth = 3; c.stroke(D('M22 20Q12 37 22 54M42 20Q52 37 42 54M32 18V56')); shine(c, 16, 29, 5, 3, -.7);
    c.strokeStyle = INK; c.lineWidth = 4; c.stroke(E(32, 37, 27, 20));
    c.fillStyle = INK; c.fill(D('M17 32l10 4l-8 4zM47 32l-10 4l8 4zM20 46q12 7 24 0q-12 3 -24 0'));
  } else if (w === 'pois') {
    vol(c, D('M4 40Q14 14 46 13Q58 12 61 18Q60 48 30 53Q10 54 4 40Z'), '#5cc04a', '#2f8a3a', 4, -4, -5);
    for (const [x, y] of [[20, 38], [33, 33], [46, 26]]) { vol(c, E(x, y, 8, 8), '#c0f062', '#7cc23c', 3, -2, -2); shine(c, x - 2, y - 3, 2.2, 1.6, -.5, .8); }
  } else if (w === 'pepin') vol(c, D('M10 32Q24 14 54 32Q24 50 10 32Z'), '#4a3350', '#1f1026', 4, -3, -5);
  else if (w === 'pea') { vol(c, E(32, 32, 24, 24), '#b4ec55', '#6fb636', 5, -6, -6); shine(c, 23, 22, 7, 5, -.6, .8); }
  else if (w === 'carotte') {
    vol(c, D('M20 30Q4 24 2 12Q12 12 18 20Q14 32 2 34Q4 48 20 36Z'), '#6cc648', '#3b8f3b', 3, -2, -3);
    const b = D('M16 32C15 18 28 15 40 22Q56 29 63 33Q56 38 40 44C28 50 15 46 16 32Z'); vol(c, b, '#ff8b2e', '#cf4f12', 4, -3, -6);
    c.save(); c.clip(b); c.strokeStyle = '#cf4f12'; c.lineWidth = 3; c.stroke(D('M26 14Q34 32 26 50M37 16Q43 32 37 48M48 20Q52 32 48 44')); c.restore();
  } else if (w === 'pasteque') {
    const b = E(32, 34, 26, 24); vol(c, b, '#4fb558', '#1f7040', 4, -5, -5); c.save(); c.clip(b); c.strokeStyle = '#1b5f38'; c.lineWidth = 4.5; c.stroke(D('M16 8Q2 34 16 60l3 0M27 8q-5 8 -1 14t-1 14t2 14t-1 12M40 8q5 8 1 14t1 14t-2 14t1 12M50 8Q64 34 50 60')); c.restore(); shine(c, 20, 23, 7, 4, -.7);
  } else if (w === 'artichaut') {
    c.strokeStyle = INK; c.lineWidth = 4; c.lineCap = 'round'; c.stroke(D('M32 12Q34 3 44 5')); c.fillStyle = '#ffd23c'; c.fill(E(47, 6, 5, 5)); c.fillStyle = '#fff'; c.fill(E(47, 6, 2, 2));
    vol(c, D('M32 10C50 14 60 32 52 50Q44 60 32 60Q20 60 12 50C4 32 14 14 32 10Z'), '#8bcf5c', '#4b9448', 4, -4, -5);
    c.strokeStyle = INK; c.lineWidth = 3; for (const y of [24, 36, 48]) c.stroke(D(`M${y > 40 ? 12 : 11} ${y}q10.5 -13 21 0q10.5 -13 21 0`)); c.stroke(D('M21 18q11 -10 22 0'));
  } else if (w === 'asperge') { // fusée, pointe à droite
    vol(c, D('M4 22L16 28V38L4 46Q9 34 4 22Z'), '#ff8f4a', '#d6452a', 3, -2, -2);
    const b = D('M12 26H42Q58 26 62 33Q58 41 42 41H12Q8 33 12 26Z'); vol(c, b, '#9bd65a', '#4f9440', 4, -3, -5); c.save(); c.clip(b); c.fillStyle = '#c79be8'; c.fill(D('M44 20H66V46H44Q50 33 44 20Z')); c.restore();
    c.strokeStyle = INK; c.lineWidth = 2.5; c.lineCap = 'round'; c.stroke(D('M46 27Q51 33 46 40M53 29Q57 33 53 38M22 28L28 34M32 27L37 33')); c.lineWidth = 4; c.stroke(b); shine(c, 26, 30, 7, 2, 0, .7);
  } else if (w === 'banane') {
    vol(c, D('M12 9Q19 5 21 12Q24 36 52 42Q62 44 58 51Q44 62 26 52Q8 40 12 9Z'), '#ffd93b', '#e09a1c', 4, -4, -5); c.strokeStyle = '#c98717'; c.lineWidth = 2.5; c.lineCap = 'round'; c.stroke(D('M17 16Q20 42 48 49'));
    c.fillStyle = INK; c.fill(D('M11 11Q14 3 21 8L20 14Q15 11 12 16ZM55 42Q63 44 58 52L53 53Q57 48 53 43Z'));
  } else if (w === 'mais') {
    const b = E(33, 28, 14, 24); vol(c, b, '#ffd83a', '#e39a12', 4, -4, -5); c.save(); c.clip(b); c.strokeStyle = '#c97f10'; c.lineWidth = 2.2; for (let i = 0; i < 6; i++) c.stroke(D(`M16 ${10 + i * 8}Q33 ${15 + i * 8} 50 ${10 + i * 8}`)); c.stroke(D('M26 2V54M33 2V54M40 2V54')); c.restore();
    vol(c, D('M32 61Q8 56 9 27Q20 32 25 44Q29 52 32 61Z'), '#7cca4c', '#3d8d3e', 3.5, -2, -4); vol(c, D('M32 61Q56 56 57 27Q46 32 41 44Q35 52 32 61Z'), '#6cbc46', '#357f3a', 3.5, -2, -4);
  } else if (w === 'popcorn') { vol(c, D('M18 40Q4 36 10 24Q12 14 24 16Q30 4 42 12Q58 12 55 28Q62 42 48 48Q38 60 28 50Q16 52 18 40Z'), '#fffaf0', '#f0cf8a', 5, -4, -5); c.fillStyle = '#f0a83a'; c.fill(E(33, 33, 7, 6)); }
  else if (w === 'noix') {
    const b = E(32, 34, 26, 25); vol(c, b, '#a8703f', '#66381e', 4, -5, -6); c.save(); c.clip(b); c.strokeStyle = '#7d4a28'; c.lineWidth = 2.5; c.lineCap = 'round'; c.stroke(D('M8 26q8 -3 12 2M12 46q9 -4 14 1M40 54q6 -6 14 -4M46 18q6 2 9 8M24 14q6 -4 12 -1')); c.restore();
    c.fillStyle = INK; for (const [x, y] of [[27, 27], [40, 27], [33.5, 37]]) c.fill(E(x, y, 3.6, 4.2)); shine(c, 18, 22, 5, 3.500, -.7, .6);
  } else if (w === 'ail') {
    vol(c, D('M32 3Q38 15 47 22Q61 32 55 48Q50 60 32 60Q14 60 9 48Q3 32 17 22Q26 15 32 3Z'), '#fffaf4', '#cdb3d8', 4, -4, -5); c.strokeStyle = '#b58cc6'; c.lineWidth = 3; c.lineCap = 'round'; c.stroke(D('M32 14Q19 34 24 56M32 14Q45 34 40 56')); shine(c, 17, 34, 4, 7, .3, .9);
  } else if (w === 'haricot') {
    c.strokeStyle = INK; c.lineCap = 'round'; for (const [x, y] of [[14, 45], [32, 50], [50, 45]]) { c.lineWidth = 7; c.stroke(D(`M${x} ${y}v10`)); c.strokeStyle = '#ffd23c'; c.lineWidth = 3; c.stroke(D(`M${x} ${y}v10`)); c.strokeStyle = INK; }
    vol(c, D('M6 24Q10 6 26 10Q32 13 38 10Q54 6 58 24Q59 38 45 38Q37 38 32 33Q27 38 19 38Q5 38 6 24Z'), '#e2574c', '#97243a', 4, -4, -5); shine(c, 17, 18, 5, 3, -.6, .8); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(D('M40 22q6 -3 11 2'));
  } else if (w === 'grain') vol(c, D('M20 8Q38 2 44 18Q46 26 40 32Q36 38 42 46Q46 58 32 60Q14 58 13 34Q12 14 20 8Z'), '#e2574c', '#97243a', 5, -4, -5);
  else if (w === 'saut') {
    c.lineCap = c.lineJoin = 'round'; const p = D('M8 52Q14 16 42 20M32 8L46 21L31 33'); c.strokeStyle = INK; c.lineWidth = 15; c.stroke(p); c.strokeStyle = '#fff'; c.lineWidth = 8; c.stroke(p);
  } else if (w === 'ressort') {
    c.lineCap = c.lineJoin = 'round'; const p = D('M15 54L49 46L15 38L49 30L15 22L49 14'); c.strokeStyle = INK; c.lineWidth = 11; c.stroke(p); c.strokeStyle = '#9fb7d6'; c.lineWidth = 5.500; c.stroke(p); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(D('M17 52L47 45M17 36L47 29M17 20L47 13'));
    vol(c, D('M8 53H56V62H8Z'), '#ff5b4a', '#b8242f', 3.500, -2, -2); vol(c, D('M8 3H56V12H8Z'), '#ff5b4a', '#b8242f', 3.500, -2, -2);
  } else if (w === 'grappin') {
    c.lineCap = c.lineJoin = 'round'; for (const [k, w2] of [[INK, 10], ['#d9a35c', 4.500]]) { c.strokeStyle = k; c.lineWidth = w2; c.stroke(D('M6 60Q22 58 18 46Q14 34 30 34L36 28')); }
    for (const [k, w2] of [[INK, 13], ['#c3cede', 6.500]]) { c.strokeStyle = k; c.lineWidth = w2; c.stroke(D('M35 29L48 16M27 14Q36 2 50 14Q62 28 50 37M27 14L25 22M50 37L42 39')); }
  } else if (w === 'tonneau') {
    const barrel=D('M12 7Q31 1 52 7Q61 32 52 57Q31 63 12 57Q3 32 12 7Z');
    const g=c.createLinearGradient(7,0,57,4);
    for(const [t,col] of [[0,'#892339'],[.27,'#ff8b67'],[.53,'#ee402c'],[1,'#851631']])g.addColorStop(t,col);
    c.fillStyle=g;c.strokeStyle=INK;c.lineWidth=4;c.fill(barrel);c.stroke(barrel); c.strokeStyle = INK; c.lineWidth = 6; c.stroke(D('M8 19H56M8 47H56')); c.strokeStyle = '#ffd05a'; c.lineWidth = 2.5; c.stroke(D('M9 19H55M9 47H55'));
    c.fillStyle = '#ffd23c'; c.strokeStyle = INK; c.lineWidth = 2.5; const f = D('M32 22Q41 29 40 36Q38 43 32 43Q24 43 24 35Q24 31 28 30Q29 26 32 22Z'); c.fill(f); c.stroke(f); shine(c, 17, 13, 5, 2.5, 0, .7);
  } else if (w === 'tremplin') {
    c.lineCap = c.lineJoin = 'round'; for (const [k, l] of [[INK, 9], ['#9fb7d6', 4]]) { c.strokeStyle = k; c.lineWidth = l; c.stroke(D('M14 60L24 50L14 42M50 60L40 50L50 42M27 60L37 50L27 42')); }
    vol(c, D('M3 32Q32 26 61 32V42Q32 38 3 42Z'), '#4ad0e8', '#1f7fb0', 4, -3, -3); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(D('M10 34Q32 30 54 34')); vol(c, D('M8 58H56V65H8Z'), '#ff8fbe', '#c2437e', 3, -2, -2);
  } else if (w === 'meteore') {
    vol(c, D('M20 6L42 4L58 18L61 38L48 58L26 61L7 48L4 26Z'), '#8a6a78', '#472f42', 4.500, -5, -6); c.fillStyle = '#ff9a2a'; for (const [x, y, r] of [[24, 22, 6], [42, 30, 8], [26, 44, 7]]) { c.fillStyle = INK; c.fill(E(x, y, r + 2, r + 1)); c.fillStyle = '#ff9a2a'; c.fill(E(x, y + 1, r, r - 1)); }
  } else if (w === 'fantome') {
    vol(c, D('M8 60V28Q9 6 32 6Q55 6 56 28V60L48 53L40 61L32 53L24 61L16 53Z'), '#ffffff', '#b9c8ee', 4, -4, -5); c.fillStyle = INK; for (const x of [24, 41]) c.fill(E(x, 28, 4.500, 6)); c.fill(E(32.5, 42, 5, 6)); c.fillStyle = 'rgba(255,120,150,.6)'; c.fill(E(15, 37, 4, 3)); c.fill(E(50, 37, 4, 3));
  } else if (w === 'enclume') {
    vol(c, D('M2 16Q14 14 20 12H60V26Q46 28 42 38L44 44H52V58H14V44H22L24 38Q20 30 2 16Z'), '#8b94b8', '#454a6e', 4, -4, -5); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3.5; c.lineCap = 'round'; c.stroke(D('M24 17H54M20 49H44'));
  } else if (w === 'bombe' || w === 'petard') {
    c.lineCap = 'round'; for (const [k, l] of [[INK, 9], ['#e2ac62', 4]]) { c.strokeStyle = k; c.lineWidth = l; c.stroke(D('M38 18Q42 6 52 9')); }
    vol(c, E(29, 39, 23, 22), '#5a5478', '#26203f', 4, -5, -6); vol(c, D('M29 17L41 13L46 22L35 27Z'), '#9aa3c4', '#565c80', 3, -1, -1); shine(c, 20, 30, 6, 4, -.6, .85); star(53, 10, 11, '#ffe25a', '#ff8a2a');
  } else if (w === 'fusee') {
    c.save(); c.translate(32, 32); c.rotate(.7); vol(c, D('M-7 18Q0 38 7 18Z'), '#ffd23c', '#ff6a2a', 3.500, -1, -2); vol(c, D('M-12 4L-22 18L-20 24L-8 17ZM12 4L22 18L20 24L8 17Z'), '#ff5b4a', '#b8242f', 3.500, -2, -2); vol(c, D('M0 -33Q18 -12 11 18H-11Q-18 -12 0 -33Z'), '#ffffff', '#b9c8ee', 4, -4, -3); c.save(); c.clip(D('M0 -33Q18 -12 11 18H-11Q-18 -12 0 -33Z')); c.fillStyle = '#ff5b4a'; c.fillRect(-20, -34, 40, 15); c.restore(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(D('M0 -33Q18 -12 11 18H-11Q-18 -12 0 -33Z')); c.fillStyle = INK; c.fill(E(0, -6, 7.500, 7.500)); c.fillStyle = '#6cc8f5'; c.fill(E(0, -6, 4.500, 4.500)); c.restore();
  } else if (w === 'ballon') {
    c.strokeStyle = INK; c.lineWidth = 3.500; c.lineCap = 'round'; c.stroke(D('M32 47Q26 53 33 57Q38 60 34 65')); vol(c, D('M27 50L32 43L37 50Z'), '#ff5470', '#bf1f48', 3, -1, -1); vol(c, D('M32 3Q55 4 54 25Q51 41 32 46Q13 41 10 25Q9 4 32 3Z'), '#ff5470', '#c01f4c', 4, -5, -6); shine(c, 22, 16, 6, 5, -.6, .9);
  } else if (w === 'geant') {
    vol(c, D('M10 60Q0 22 18 9Q32 -1 46 9Q64 22 54 60Z'), '#ffc12e', '#cf7f12', 4, -5, -6); shine(c, 20, 18, 6, 4, -.6, .8); c.fillStyle = '#fff'; c.fill(E(25, 27, 6.500, 8)); c.fill(E(40, 27, 6.500, 8)); c.fillStyle = INK; c.fill(E(26, 30, 3.500, 4.500)); c.fill(E(39, 30, 3.500, 4.500)); c.strokeStyle = INK; c.lineWidth = 4; c.lineCap = 'round'; c.stroke(D('M16 16L27 20M49 16L38 20M24 43Q32 49 41 43')); vol(c, E(32, 58, 7, 6), '#ff4f86', '#b81f57', 3, -1, -1);
  } else if (w === 'aimant') {
    c.lineCap = 'butt'; const a = 'M14 14V34Q14 51 32 51Q50 51 50 34V14'; c.strokeStyle = INK; c.lineWidth = 23; c.stroke(D('M14 8V34Q14 51 32 51Q50 51 50 34V8')); c.strokeStyle = '#ff4b45'; c.lineWidth = 14.500; c.stroke(D(a)); c.strokeStyle = '#ff9a86'; c.lineWidth = 3; c.stroke(D('M10 26V34Q11 50 25 53')); c.strokeStyle = '#eef3ff'; c.lineWidth = 14.500; c.stroke(D('M14 12V24M50 12V24')); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(D('M5 24H23M41 24H59'));
  } else if (w === 'echange') {
    c.lineJoin = 'round'; vol(c, D('M6 18H36V7L59 23L36 39V29H6Z'), '#6cc8f5', '#2a72b8', 4, -3, -3); vol(c, D('M58 41H28V31L5 46L28 62V52H58Z'), '#ffb03a', '#d2661a', 4, -3, -3);
  } else if (w === 'or') {
    c.save(); c.translate(32, 33); c.rotate(-.12); vol(c, D('M-19 -28H19Q23 -28 23 -24V24Q23 28 19 28H-19Q-23 28 -23 24V-24Q-23 -28 -19 -28Z'), '#ffe27a', '#e8981c', 4, -4, -5); c.restore(); star(32, 34, 21, '#ffffff', '#ffd23c');
  } else if (w === 'soin') { vol(c, D('M32 57C2 38 4 10 20 10Q29 10 32 19Q35 10 44 10C60 10 62 38 32 57Z'), '#ff5470', '#bf1f48', 4, -4, -5); shine(c, 18, 22, 5, 4, -.6, .7); }
}
function crate(c) { // 64 x 96 : parachute puis cagette
  c.strokeStyle = INK; c.lineWidth = 2; c.stroke(D('M6 30L18 62M58 30L46 62M32 30V62'));
  vol(c, D('M3 32C4 -4 60 -4 61 32Q54 25 47 32Q40 25 32 32Q24 25 17 32Q10 25 3 32Z'), '#fff', '#c9d3ea', 3.5, -4, -4);
  c.fillStyle = '#ff4f5e'; c.fill(D('M17 31C17 10 24 5 31 4.500C25 10 24 20 25 28Q20 28 17 31ZM47 31C47 10 40 5 33 4.500C39 10 40 20 39 28Q44 28 47 31Z'));
}
function box(c) {
  vol(c, D('M4 6H60V58H4Z'), '#e0a45c', '#a9683a', 4, -5, -5); c.fillStyle = '#7b4527'; c.fill(D('M7 21H57V24H7ZM7 39H57V42H7Z'));
  vol(c, D('M4 4H15V60H4ZM49 4H60V60H49Z'), '#f0bd77', '#b9773f', 3.5, -3, -3);
  c.fillStyle = INK; for (const x of [9.5, 54.500]) for (const y of [13, 32, 51]) c.fill(E(x, y, 1.8, 1.8));
}

// ---------- terrain ----------
/** Dessine tout le terrain. k = pixels par unité, rich = détails pour PC. */
// Pâte modelée. Le relief est cuit dans les tuiles une fois à la création du terrain.
function pellet(c,x,y,rx,ry,hi,mid,lo,angle=0){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(rx,ry);
  const g=c.createRadialGradient(-.36,-.5,.04,0,0,1.08);
  g.addColorStop(0,hi);g.addColorStop(.54,mid);g.addColorStop(.91,lo);g.addColorStop(1,'#371838');
  c.fillStyle='#280e3155';c.fill(E(.1,.22,1.03,1));
  c.fillStyle=g;c.fill(E(0,0,1,1));c.restore();
}
function model(c,sim,B,r,rich){
  const w=B.world,ice=w==='banquise',sweet=w==='bonbons',hot=w==='volcan',garden=w==='potager';
  c.lineCap=c.lineJoin='round';
  for(const l of sim.lands){
    const n=l.top.length;
    c.save();c.clip(l.path);
    const grain=Patatrac.rng(sim.seed^Math.floor(l.x0+l.y*317));
    for(let i=35;i<n-15;i+=80+Math.floor(grain()*90)){
      const thick=l.bot[i]-l.top[i];
      if(thick>26)thumbprint(c,l.x0+i,l.top[i]+thick*.6,.8+grain()*.65,grain()*4);
    }
    // Bourrelets d'argile aplatis et éclairés par le haut.
    for(let d=38;d<Math.max(...l.bot)-Math.min(...l.top);d+=sweet?30:42){
      const curve=new Path2D();
      for(let j=0;j<n;j+=3)curve.lineTo(l.x0+j,l.top[j]+d+5*Math.sin(j/29+d));
      for(const [size,col,dy] of [[sweet?17:8,'#20082640',3],[sweet?14:6,sweet?B.strata||'#ffe4a3':'#ffb87025',0],[2,'#fffae43a',-3]]){
        c.save();c.translate(0,dy);c.lineWidth=size;c.strokeStyle=col;c.stroke(curve);c.restore();
      }
    }
    for(let i=8;i<n-6;i+=Math.floor(25+26*r())){
      const x=l.x0+i,y=l.top[i],h=l.bot[i]-y;
      if(h<25)continue;
      if(garden && r()<.53){
        const root=new Path2D();
        root.moveTo(x,y+8);root.bezierCurveTo(x-7,y+24,x+9,y+29,x-3,y+50);
        root.moveTo(x+1,y+31);root.quadraticCurveTo(x+7,y+29,x+11,y+38);
        for(const [a,b] of [[5,'#4e231b99'],[3,'#f1ba79'],[1,'#fff0bc']]){c.lineWidth=a;c.strokeStyle=b;c.stroke(root);}
      }
      if(ice){
        const k=16+23*r(),q=new Path2D();
        q.moveTo(x-8,y+7);q.lineTo(x,y+k);q.lineTo(x+8,y+10);
        c.fillStyle='#c4faffaa';c.fill(q);c.lineWidth=2;c.strokeStyle='#ffffffaa';c.stroke(q);
      }
      if(h>42){
        const d=24+r()*(h-35),size=3+r()*7;
        if(hot){
          pellet(c,x,y+d,1.65*size,size,'#ab7282',B.dirt,B.edge,r());
          if(i%3===0){c.strokeStyle='#ff7035';c.lineWidth=4;c.stroke(D(`M${x} ${y+15}l5 8 -6 5 5 9`));}
        }else if(w==='lune' || ice){
          const p=D(`M${x-8} ${y+d}l3 -13 7 -6 5 8 -3 13Z`);
          vol(c,p,ice?'#65dfff':'#c791ff',ice?'#3071ca':'#7541c7',1.8,-3,-5);
          c.fillStyle='#ffffffaa';c.fill(D(`M${x-6} ${y+d-2}l2 -10 6 -6 -5 16Z`));
        }else if(garden){
          pellet(c,x,y+d,size*1.3,size,'#ffcc91',B.dirtHi,B.dirtLo,r()*2);
          if(i%4===0){
            c.strokeStyle='#ffdcaa';c.lineWidth=2;c.stroke(D(`M${x} ${y+d}q5 -4 5 1q-2 7 -8 2q-6 -9 6 -11`));
          }
        }
      }
      // Empreintes du pouce dans la matière.
      if(rich && r()<.5){
        c.save();c.translate(x,y+25+r()*38);c.rotate(r()*3);c.scale(1,.74);
        for(let j=3;j<=18;j+=3){c.beginPath();c.arc(0,0,j,-1.3,1.3);c.strokeStyle='#170f3b26';c.lineWidth=1.5;c.stroke();
          c.translate(-.65,-.65);c.strokeStyle='#ffefd521';c.stroke();c.translate(.65,.65);}
        c.restore();
      }
    }
    const base=new Path2D();
    for(let i=0;i<n;i++)base.lineTo(l.x0+i,l.top[i]+3);
    const thick=ice?24:hot?16:sweet?26:21;
    for(const [dy,width,col] of [[9,thick+2,'#260f3859'],[5,thick+3,B.grassLo],[2,thick,B.grass],[-1,thick*.6,B.grassHi]]){
      c.save();c.translate(0,dy);c.lineWidth=width;c.strokeStyle=col;c.stroke(base);c.restore();
    }
    for(let j=8;j<n-6;j+=Math.round(11+r()*12)){
      const x=l.x0+j,y=l.top[j],rad=7+r()*6;
      if(sweet && j%3===0)pellet(c,x,y+14,6,9+r()*12,B.grassHi,B.grass,B.grassLo);
      if(garden || ice || sweet){
        pellet(c,x,y+6,rad+3,rad*.71,B.grassHi,B.grass,B.grassLo,r()*.48-.24);
        if(sweet){
          c.strokeStyle=['#fff5b4','#fa367a','#56f2ff'][j%3];c.lineWidth=3.7;
          c.stroke(D(`M${x-4} ${y+7}l7 ${r()>.5?-5:5}`));
        }
      }else if(!hot)pellet(c,x,y+4,rad,rad*.49,B.grassHi,B.grass,B.grassLo);
    }
    c.restore();
  }
}
// Biseau et grain: normales approximées par la distance au bord du masque.
function knead(out,k,sim){
  const c=out.x,w=out.width,h=out.height,im=c.getImageData(0,0,w,h),a=im.data;
  const stride=sim.W,H=sim.H,field=new Uint8Array(stride*H),m=sim.mask;
  for(let i=0;i<m.length;i++)if(m[i])field[i]=Math.min(26,(field[i-1]||0)+1,(field[i-stride]||0)+1);
  for(let i=m.length-1;i>=0;i--)if(m[i])field[i]=Math.min(field[i],(field[i+1]||0)+1,(field[i+stride]||0)+1);
  let seed=sim.seed|0;
  for(let y=0;y<h;y++){
    const row=(y/k|0)*stride;
    for(let x=0,i=y*w*4;x<w;x++,i+=4){
      if(a[i+3]<8)continue;
      seed=(Math.imul(seed,1664525)+1013904223)|0;
      const j=row+(x/k|0),d=field[j],noise=(seed>>>24)*.04-5;
      let v=1;
      if(d && d<25){
        // Lisser la normale sur plusieurs cellules du masque de collisions.
        const h=stride*3;
        const xx=((field[j+3]||0)-(field[j-3]||0))*.5+
          ((field[j+3+stride]||0)+(field[j+3-stride]||0)-(field[j-3+stride]||0)-(field[j-3-stride]||0))*.25;
        const yy=((field[j+h]||0)-(field[j-h]||0))*.5+
          ((field[j+h+1]||0)+(field[j+h-1]||0)-(field[j-h+1]||0)-(field[j-h-1]||0))*.25;
        v+=(xx*.035+yy*.061-.115)*(1-d/25);
      }
      a[i]=a[i]*v+noise;a[i+1]=a[i+1]*v+noise;a[i+2]=a[i+2]*(.2+.8*v)+noise;
    }
  }
  c.putImageData(im,0,0);
}

function terrain(sim, B, k, rich) {
  const { W, H } = sim, W0 = B.world, r = Patatrac.rng(sim.seed ^ 0x5bd1), out = cv(W * k, H * k), c = out.x;
  c.scale(k, k);
  const shape = new Path2D();
  for (const l of sim.lands) {
    const p = new Path2D(); p.moveTo(l.x0, l.top[0]);
    for (let i = 0; i < l.top.length; i += 3) p.lineTo(l.x0 + i, l.top[i]);
    p.lineTo(l.x1, l.top[l.top.length - 1]);
    for (let i = l.bot.length - 1; i >= 0; i -= 3) p.lineTo(l.x0 + i, l.bot[i]);
    p.closePath(); l.path = p; shape.addPath(p);
  }
  c.save(); c.clip(shape);
  for (const l of sim.lands) {
    const a = Math.min(...l.top), b = Math.min(H, Math.max(...l.bot)), g = c.createLinearGradient(0, a, 0, b);
    g.addColorStop(0, B.dirtHi); g.addColorStop(.32, B.dirt); g.addColorStop(1, B.dirtLo); c.fillStyle = g; c.fill(l.path);
  }
  // couches, cailloux, trésors enterrés
  c.lineWidth = B.strata ? 13 : 7; c.globalAlpha = B.strata ? .9 : .16; c.strokeStyle = B.strata || B.edge;
  for (const l of sim.lands) for (let d = B.strata ? 52 : 46; d < 460; d += B.strata ? 58 : 44) { c.beginPath(); for (let i = 0; i < l.top.length; i += 8) c.lineTo(l.x0 + i, l.top[i] + d + Math.sin(i * .03 + d) * 7); c.stroke(); }
  c.globalAlpha = 1;
  const inside = (x, y, m) => sim.solid(x - m, y) && sim.solid(x + m, y) && sim.solid(x, y - m * 2) && sim.solid(x, y + m);
  for (let i = 0, n = W * H / (rich ? 900 : 1900); i < n; i++) {
    const x = r() * W, y = r() * H, q = 2 + r() * r() * 9; if (!inside(x, y, q + 5)) continue;
    if (W0 === 'bonbons') { c.globalAlpha = 1; c.save(); c.translate(x, y); c.rotate(r() * 6); c.lineCap = 'round'; c.lineWidth = 4; c.strokeStyle = ['#ff5f8f', '#6fd0f5', '#ffd23c', '#8be06a', '#fff'][i % 5]; c.stroke(D('M-4 0H4')); c.restore(); continue; }
    if (W0 === 'lune' && q > 4) { c.globalAlpha = .5; c.fillStyle = B.dirtLo; c.fill(E(x, y, q * 1.7, q * 1.3)); c.globalAlpha = .8; c.fillStyle = B.dirtHi; c.fill(E(x + 1.5, y + 2, q * 1.35, q)); c.fillStyle = B.dirt; c.fill(E(x + 1, y + 1, q * 1.2, q * .85)); continue; }
    if (W0 === 'banquise' && q > 4) { c.globalAlpha = .35; c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineCap = 'round'; c.stroke(D(`M${x} ${y}l${q * 2.4} ${-q * 2.4}M${x + q} ${y + q * .5}l${q * 1.3} ${-q * 1.3}`)); continue; }
    c.fillStyle = B.edge; c.globalAlpha = .28; c.fill(E(x + 1.5, y + 2, q * 1.2, q * .85, r()));
    c.globalAlpha = .9; c.fillStyle = r() < .6 ? B.dirtHi : B.dirtLo; c.fill(E(x, y, q * 1.2, q * .85, r()));
    if (q > 5) { c.globalAlpha = .35; c.fillStyle = '#fff'; c.fill(E(x - q * .3, y - q * .3, q * .4, q * .2, -.3)); }
  }
  c.globalAlpha = 1;
  if (B.lava) for (let i = 0, n = W * H / (rich ? 9000 : 15000); i < n; i++) { // veines de lave
    let x = r() * W, y = r() * H; if (!inside(x, y, 20)) continue; const p = new Path2D(); p.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - .5) * 40; y += 8 + r() * 16; if (!inside(x, y, 12)) break; p.lineTo(x, y); }
    c.lineCap = 'round'; for (const [w, col, a] of [[9, B.grassLo, .3], [4, B.grassLo, 1], [1.6, B.soupHi, 1]]) { c.globalAlpha = a; c.lineWidth = w; c.strokeStyle = col; c.stroke(p); }
  }
  c.globalAlpha = 1;
  if (W0 === 'potager') for (let i = 0; i < 26; i++) {
    const x = r() * W, y = r() * H; if (!inside(x, y, 24)) continue;
    c.save(); c.translate(x, y); c.rotate(r() * 6); c.globalAlpha = .85;
    if (r() < .5) { c.strokeStyle = '#efe3cf'; c.fillStyle = '#efe3cf'; c.lineWidth = 6; c.lineCap = 'round'; c.stroke(D('M-10 0H10')); for (const s of [-1, 1]) for (const t of [-1, 1]) c.fill(E(s * 12, t * 3.5, 4.500, 4)); }
    else { c.scale(.45, .45); c.translate(-32, -32); weapon(c, r() < .6 ? 'carotte' : 'pea'); }
    c.restore();
  }
  // Grain et éclats de matière, une seule fois à la construction du terrain.
  const grain=Patatrac.rng(B.seed ^ 32517);
  for(let i=0;i<W*H/(rich?50:145);i++){
    const x=grain()*W, y=grain()*H;
    if(!sim.solid(x,y)) continue;
    c.fillStyle=i%3?'#230f3422':'#fff9cf42';
    c.fill(E(x,y,grain()*2.2+.4,grain()*1.5+.4,grain()*3));
  }
  // bord intérieur ombré
  c.strokeStyle = B.edge; for (const [w, a] of rich ? [[46, .07], [32, .09], [20, .12], [11, .2]] : [[34, .12], [16, .2]]) { c.lineWidth = w; c.globalAlpha = a; c.stroke(shape); }
  c.globalAlpha = 1;
  model(c,sim,B,r,rich);
  // Double cordon roulé à la main. Un seul éclairage pour les cinq univers.
  for(const l of sim.lands){
    const path=new Path2D();
    for(let j=0;j<l.top.length;j+=2)path.lineTo(l.x0+j,l.top[j]+6+1.6*Math.sin(j/9));
    c.save();c.clip(l.path);c.lineJoin=c.lineCap='round';
    for(const [dy,w,col] of [[6,17,'#2c103849'],[2,17,B.grassLo],[0,13,B.grass],[-3,5,B.grassHi],[-4,1.8,'#fffac798']]){
      c.save();c.translate(0,dy);c.strokeStyle=col||B.dirtHi;c.lineWidth=w;c.stroke(path);c.restore();
    }
    for(let j=8;j<l.top.length-6;j+=13+Math.floor(grain()*15)){
      const x=l.x0+j,y=l.top[j]+8;
      pellet(c,x,y,6+grain()*8,3+grain()*4,B.grassHi||B.dirtHi,B.grass||B.dirt,B.grassLo||B.edge,(grain()-.5)*.8);
    }
    c.restore();
  }
  c.restore();
  c.globalCompositeOperation = 'destination-over'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = B.edge; c.stroke(shape);
  c.globalCompositeOperation = 'source-over';
  if(sim.elan || W<1600)knead(out,k,sim);
  for (const h of sim.cuts || []) crater(c, B, E(h.x, h.y, h.rx, h.ry), m => E(h.x, h.y, h.rx + m, h.ry + m)); // grottes et arches
  return out;
}
/** Cratère : liseré sombre puis trou. path en unités du monde. */
function crater(c, B, path, grow) {
  c.globalCompositeOperation = 'source-atop'; c.save();
  for(const [r,color,alpha,dy] of [[13,B.dirtHi,.53,1],[10,B.dirtLo,.93,-1],[6,B.edge,.75,-2],[3,B.edge,1,0]]){
    c.globalAlpha=alpha;c.fillStyle=color;c.translate(0,dy);c.fill(grow(r));c.translate(0,-dy);
  }
  c.restore();
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fill(path); c.globalCompositeOperation = 'source-over';
}
function tuft(c, B, i) { // 40 x 40, pied en (20, 38) ; 0 courant, 1 et 2 plus rares
  c.lineCap = 'round'; const W0 = B.world;
  const gem = (d, a, b) => vol(c, D(d), a, b, 3, -3, -2);
  if(W0==='banquise'){
    if(i===1){
      pellet(c,20,30,4,8,'#e1a071','#94534c','#542937');
      for(const j of [0,1,2]){
        pellet(c,20+j%2,28-j*8,15-j*3,7,'#aad8e8','#378585','#164458');
        pellet(c,19+j%2,24-j*8,14-j*3,6,'#ffffff','#e6fbff','#8eb7ea');
      }
    }else{
      pellet(c,17,32,14,5,'#fff','#e1faff','#72b2ed');
      pellet(c,25,29,8,7,'#fff','#e1faff','#75a9ef');
      if(i===2){
        pellet(c,18,18,9,10,'#fff','#eef9ff','#80bfea');
        c.fillStyle=INK;for(const x of [15,22])c.fill(E(x,16,1.8,2));
        pellet(c,21,21,5,2.4,'#ffe178','#ff8222','#c94b22');
      }
    }
    return;
  }
  if(W0==='volcan'){
    pellet(c,15,30,11,7,'#bb869a',B.grass,B.dirtLo);
    pellet(c,25,31,9,6,'#b76780','#7e3d59',B.dirtLo);
    if(i){
      pellet(c,21,25,11,7,'#ffb13e','#ff5220','#7e1841');
      pellet(c,18,19,7,9,'#fffe9f','#ffaa21','#fb412c',-.3);
      if(i===2)pellet(c,26,8,4,4,'#ffff94','#ff7a0c','#eb4225');
    }
    return;
  }
  if (W0 === 'lune') { if (i === 0) { gem('M7 38Q8 28 17 28Q28 27 31 38Z', B.grass, B.grassLo); } else if (i === 1) { c.strokeStyle = INK; c.lineWidth = 3.5; c.stroke(D('M13 38V6')); gem('M14 6H35L30 12L35 19H14Z', '#ff5470', '#bf1f48'); } else gem('M9 38L13 20L18 28L23 7L29 26L32 38Z', B.soupHi, B.soup); return; }
  if (W0 === 'bonbons') { if (i === 0) { gem('M8 38Q8 20 20 20Q32 20 32 38Z', B.soup, B.soupLo); shine(c, 15, 27, 4, 3, -.6, .7); } else if (i === 1) { c.strokeStyle = INK; c.lineWidth = 6; c.stroke(D('M20 38V20')); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(D('M20 38V20')); vol(c, E(20, 13, 11, 11), '#ffd23c', '#f08a2a', 3, -3, -3); c.strokeStyle = '#ff5f8f'; c.lineWidth = 2.6; c.stroke(D('M20 13q4 -2 2 3q-5 4 -8 -2q-1 -8 7 -8q8 2 6 10')); } else { c.lineWidth = 10; c.strokeStyle = INK; c.stroke(D('M17 38V15Q17 7 25 8Q31 9 30 17')); c.lineWidth = 5.5; c.strokeStyle = '#fff'; c.stroke(D('M17 38V15Q17 7 25 8Q31 9 30 17')); c.setLineDash([4, 5]); c.lineCap = 'butt'; c.strokeStyle = '#ff4b6e'; c.stroke(D('M17 38V15Q17 7 25 8Q31 9 30 17')); c.setLineDash([]); } return; }
  if(W0==='potager'){
    for(let j=-1;j<=1;j++)pellet(c,20+j*8,29,5.4,11-j*j*3,B.grassHi,B.grass,B.grassLo,j*.67);
    if(i===2){
      pellet(c,21,24,4,11,'#ffffff','#ffdfb6','#916045');
      pellet(c,21,15,12,8,'#ffd392','#f44426','#9c2331');
      for(const [x,y] of [[16,13],[25,15],[22,10]])shine(c,x,y,2,2,0,.91);
    }else if(i===1){
      for(let j=0;j<5;j++)pellet(c,20+Math.cos(j*TAU/5)*7,14+Math.sin(j*TAU/5)*7,5,5,'#ffffff','#fff0e2','#f189bb');
      pellet(c,20,14,5,5,'#fff294','#ffbb30','#dc5a26');
    }
    return;
  }
}

// ---------- décor de fond : 4 plans, différents à chaque partie ----------
function sky(w, h, B) {
  const o = cv(w, h), c = o.x, r = Patatrac.rng(B.seed), g = c.createLinearGradient(0, 0, 0, h * .85); B.sky.forEach((s, i) => g.addColorStop(i / 2, s)); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const m = Math.min(w, h), x = w * B.sx, y = h * B.sy;
  if (B.night) for (let i = 0; i < 130; i++) { const q = (.4 + r() * r() * 2) * m / 520; c.globalAlpha = .3 + r() * .7; c.fillStyle = '#fff'; c.fill(E(r() * w, r() * h * .62, q, q)); }
  c.globalAlpha = 1;
  if (B.aurora) for (let k = 0; k < 3; k++) { const y0 = h * (.12 + k * .08), a = r() * 6, q = c.createLinearGradient(0, y0 - h * .1, 0, y0 + h * .12); q.addColorStop(0, '#7dffcf00'); q.addColorStop(.6, ['#6dffc4', '#7de0ff', '#c09aff'][k] + '66'); q.addColorStop(1, '#7dffcf00'); c.strokeStyle = q; c.lineWidth = h * .13; c.beginPath(); for (let i = 0; i <= w; i += 12) c.lineTo(i, y0 + Math.sin(i / w * 7 + a) * h * .035); c.stroke(); }
  if (B.planet) { const px = w * (B.sx > .5 ? .24 : .78), py = h * .22, q = m * (.1 + r() * .05), [a, b] = B.planet; c.save(); c.beginPath(); c.arc(px, py, q, 0, TAU); c.clip(); c.fillStyle = a; c.fillRect(px - q, py - q, 2 * q, 2 * q); c.fillStyle = b; for (let i = 0; i < 6; i++) c.fill(E(px + (r() - .5) * 2 * q, py + (r() - .5) * 2 * q, q * (.15 + r() * .35), q * (.1 + r() * .2), r() * 3)); c.fillStyle = 'rgba(10,5,40,.4)'; const k = new Path2D(); k.rect(px - 2 * q, py - 2 * q, 4 * q, 4 * q); k.arc(px - q * .3, py - q * .25, q * 1.05, 0, TAU); c.fill(k, 'evenodd'); c.restore(); }
  const q = c.createRadialGradient(x, y, 0, x, y, m * .75), k = B.world === 'lune' ? .4 : 1; q.addColorStop(0, B.sun + 'dd'); q.addColorStop(.18 * k, B.sun + '66'); q.addColorStop(k, B.sun + '00'); c.fillStyle = q; c.fillRect(0, 0, w, h);
  c.fillStyle = B.sun; c.fill(E(x, y, m * .085 * (k < 1 ? .7 : 1), m * .085 * (k < 1 ? .7 : 1)));
  return o;
}
/** Un « arbre » de l'univers, pied en (x, y), taille s. */
function plant(c, W0, x, y, s, a, b, r) {
  const at = (d, col) => { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col; c.fill(D(d)); c.restore(); };
  if (W0 === 'banquise') { at('M-.12 0V-.4H.12V0ZM0 -3L.55 -2H.3L.8 -1.15H.45L1 -.3H-1L-.45 -1.15H-.8L-.3 -2H-.55Z', b); at('M0 -3L.55 -2Q0 -2.250 -.55 -2ZM-.3 -2H.3L.8 -1.15Q0 -1.6 -.8 -1.15Z', '#ffffffaa'); }
  else if (W0 === 'volcan') { at(`M-.9 .2L-.5 -${1 + r()}L-.1 -.9L.25 -${1.8 + r()}L.9 .2Z`, b); at('M.25 -1.8L.9 .2H.3Z', a); }
  else if (W0 === 'lune') { at('M-1.2 .1Q-1 -.8 0 -.8Q1 -.8 1.2 .1Z', b); at('M-.7 -.35Q0 -.75 .7 -.35Q0 -.2 -.7 -.35Z', a); }
  else if (W0 === 'bonbons') { c.fillStyle = '#fff'; c.fillRect(x - s * .1, y - s * 1.8, s * .2, s * 1.9); c.fillStyle = b; c.fill(E(x, y - s * 2.2, s * .95, s * .95)); c.strokeStyle = a; c.lineWidth = s * .26; c.beginPath(); for (let t = 0; t < 13; t += .4) c.lineTo(x + Math.cos(t) * t * s * .065, y - s * 2.2 + Math.sin(t) * t * s * .065); c.stroke(); }
  else { c.fillStyle = b; c.fillRect(x - s * .12, y - s * 1.1, s * .24, s * 1.4); const f = (l, col) => { c.fillStyle = col; for (const [i, j, q] of l) c.fill(E(x + i * s, y - s * 1.5 + j * s, q * s, q * s)); }; f([[0, 0, 1], [-.8, .35, .7], [.8, .35, .7]], b); f([[-.12, -.15, .82], [-.85, .22, .5], [.68, .2, .5]], a); }
}
function landmark(c, B, x, y, s) { // grange, igloo, volcan, fusée ou maison en pain d'épices
  const f = (d, col, al = 1) => { c.globalAlpha = al; c.fillStyle = col; c.fill(D(d)); }; c.save(); c.translate(x, y); c.scale(s, s);
  if (B.world === 'banquise') { f('M-52 4Q-50 -46 0 -46Q50 -46 52 4Z', B.mark); f('M12 -45Q50 -40 52 4H26Q30 -26 12 -45Z', '#2c5a96', .22); c.strokeStyle = '#2c5a96'; c.globalAlpha = .35; c.lineWidth = 2.5; c.stroke(D('M-48 -14H48M-38 -30H38M-20 -30V-14M14 -30V-14M-34 -14V2M2 -45V-30M34 -14V2')); f('M-19 4V-10Q-17 -24 -2 -24Q13 -24 15 -10V4Z', '#1f3f74'); }
  else if (B.world === 'volcan') { f('M-190 30Q-80 -30 -42 -150H38Q84 -30 190 30Z', B.mark); f('M12 -150H38Q84 -30 190 30H70Q24 -60 12 -150Z', '#000', .2); f('M-42 -150Q-2 -134 38 -150Q36 -120 24 -116Q22 -60 8 -62Q0 -64 0 -100Q-8 -100 -10 -84Q-22 -84 -22 -116Q-36 -122 -42 -150Z', B.soup); f('M-34 -149Q-2 -138 30 -149Q-2 -160 -34 -149Z', B.soupHi); f('M-30 -158Q-70 -190 -30 -212Q-34 -250 14 -240Q62 -250 50 -210Q82 -186 34 -164Q0 -152 -30 -158Z', B.far[0], .75); }
  else if (B.world === 'lune') { f('M-22 0L-34 14V-22L-18 -44ZM22 0L34 14V-22L18 -44Z', '#ff5470'); f('M-20 4Q-28 -70 0 -112Q28 -70 20 4Z', B.mark); f('M4 -106Q28 -70 20 4H6Q14 -60 4 -106Z', '#3a2a70', .25); f('M-15 -86Q-8 -102 0 -112Q8 -102 15 -86Z', '#ff5470'); c.globalAlpha = 1; c.fillStyle = '#2c1730'; c.fill(E(0, -58, 10, 10)); c.fillStyle = '#7fd8ff'; c.fill(E(0, -58, 7, 7)); }
  else if (B.world === 'bonbons') { f('M-44 4V-44H44V4Z', B.mark); f('M10 4V-44H44V4Z', '#5a2340', .18); f('M-58 -40L0 -92L58 -40Q50 -28 42 -40Q32 -28 22 -40Q11 -28 0 -40Q-11 -28 -22 -40Q-32 -28 -42 -40Q-50 -28 -58 -40Z', '#fff'); f('M-12 4V-22Q0 -34 12 -22V4Z', '#ff5f8f'); c.globalAlpha = 1; [[-28, -20, '#6fd0f5'], [28, -20, '#ffd23c'], [0, -58, '#8be06a'], [-24, -50, '#ff5f8f'], [24, -50, '#6fd0f5']].forEach(([a, b, q]) => { c.fillStyle = q; c.fill(E(a, b, 6, 6)); }); }
  else { f('M-46 0V-50L0 -84L46 -50V0Z', B.mark); f('M10 0V-77L46 -50V0Z', '#1e0a28', .22); f('M-54 -46L0 -90L54 -46L48 -39L0 -77L-48 -39Z', '#fff', .85); f('M-19 -36H19V-33H-16V0H-19ZM16 -33H19V0H16Z', '#fff', .85); c.fillStyle = '#fff'; c.fill(E(0, -56, 7, 7)); }
  c.restore();
}
function hills(w, h, B, n, rich) {
  const o = cv(w, h), c = o.x, W0 = B.world, r = Patatrac.rng(B.seed + 77 + n * 13), u = Math.max(h / 700, w / 1500), col = [B.far, B.mid, B.near][n], y0 = h * ([.46, .58, .73][n] + (r() - .5) * .05), a = r() * 9, b = r() * 9, jag = (W0 === 'banquise' || W0 === 'volcan') && n < 2;
  const pk = Array.from({ length: Math.ceil(w / u / 70) + 3 }, (_, i) => (i % 2 ? -1 : 1) * (24 + r() * 58)), jf = x => { const q = x / u / 70, i = Math.floor(q); return pk[i] + (pk[i + 1] - pk[i]) * (q - i); };
  const f = x => y0 + (jag ? jf(x) * u * (n ? .6 : 1) : W0 === 'bonbons' ? 30 * u - Math.abs(Math.sin(x / u * [.011, .008, .006][n] + a)) * 78 * u : Math.sin(x / u * [.006, .008, .0055][n] + a) * 34 * u + Math.sin(x / u * .017 + b) * 10 * u);
  const p = new Path2D(); p.moveTo(0, h); for (let x = 0; x <= w + 6; x += 5) p.lineTo(x, f(x)); p.lineTo(w, h);
  if (n === 1) landmark(c, B, w * (r() < .5 ? .14 + r() * .2 : .66 + r() * .2), y0 + 18 * u, u * 1.05);
  const trees = w / u / [46, 80, 130][n] * (jag ? .25 : W0 === 'bonbons' ? .6 : 1);
  for (let i = 0; i < trees; i++) { const x = r() * w, s = u * (n === 0 ? 9 : n === 1 ? 17 : 26) * (.7 + r() * .7); plant(c, W0, x, f(x) + 3 * u, s, col[0], col[1], r); }
  const g = c.createLinearGradient(0, y0 - 40 * u, 0, h); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]); c.fillStyle = g; c.fill(p);
  c.save(); c.clip(p);
  if (jag) for (let i = 0; i < pk.length - 1; i++) if (pk[i] < 0) { // versants éclairés et sommets
    const x = i * 70 * u, y = f(x); c.globalAlpha = .28; c.fillStyle = col[1]; c.fill(D(`M${x} ${y}L${x + 70 * u} ${y + 130 * u}L${x + 8 * u} ${y + 130 * u}Z`)); if (W0 === 'banquise') { c.globalAlpha = .8; c.fillStyle = '#fff'; c.fill(D(`M${x - 40 * u} ${y + 40 * u}L${x} ${y - 4 * u}L${x + 40 * u} ${y + 40 * u}L${x + 16 * u} ${y + 26 * u}L${x} ${y + 42 * u}L${x - 14 * u} ${y + 24 * u}Z`)); }
  } else if (W0 === 'lune') for (let i = 0; i < 16; i++) { const x = r() * w, y = f(x) + (10 + r() * 190) * u, q = (8 + r() * 26) * u; c.globalAlpha = .55; c.fillStyle = col[1]; c.fill(E(x, y, q, q * .34)); c.globalAlpha = .5; c.fillStyle = col[0]; c.fill(E(x, y + q * .12, q * .8, q * .22)); }
  else if (W0 === 'bonbons') { c.globalAlpha = .3; c.strokeStyle = '#fff'; c.lineWidth = 9 * u; for (const d of [30, 74, 118]) { c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, f(x) + d * u); c.stroke(); } }
  else { c.strokeStyle = col[1]; c.globalAlpha = .5; c.lineWidth = [3, 6, 11][n] * u; if (W0 === 'potager') for (let i = -14; i < 15; i++) { c.beginPath(); c.moveTo(w * .5 + i * 26 * u * (n + 1), y0 - 60 * u); c.quadraticCurveTo(w * .5 + i * 60 * u * (n + 1), y0 + 60 * u, w * .5 + i * 170 * u * (n + 1), h); c.stroke(); } }
  c.restore();
  if (n === 2 && W0 === 'potager') { // clôture
    c.lineJoin = 'round';
    for (const [dx, q] of [[2.5, col[1]], [0, B.sky[2]]]) { c.globalAlpha = dx ? 1 : .55; c.fillStyle = q; for (let x = 10 * u; x < w; x += 44 * u) { const y = f(x) + 18 * u + dx * u; c.fill(D(`M${x + dx * u} ${y}V${y - 42 * u}l${6 * u} ${-7 * u}l${6 * u} ${7 * u}V${y}Z`)); } c.lineWidth = 6 * u; c.strokeStyle = q; for (const z of [8, 26]) { c.beginPath(); for (let x = 0; x <= w; x += 10) c.lineTo(x, f(x) - z * u + 10 * u + dx * u); c.stroke(); } }
  }
  if (rich && n < 2) { const b = cv(w, h); b.x.filter = `blur(${(n ? 1.1 : 2.4) * u}px)`; b.x.drawImage(o, 0, 0); return b; }
  return o;
}
function cloud(c) { // 220 x 90
  const f = [[50, 58, 26], [88, 42, 34], [132, 46, 30], [168, 60, 23], [110, 64, 24]];
  c.fillStyle = '#c9def0'; for (const [x, y, r] of f) c.fill(E(x + 3, y + 5, r, r * .86)); c.fillStyle = '#fff'; for (const [x, y, r] of f) c.fill(E(x, y - 2, r, r * .84));
}
function puff(c) { // 64 x 64, à teinter
  const f = [[24, 26, 15], [40, 24, 15], [44, 40, 14], [26, 42, 15], [33, 33, 16]];
  c.fillStyle = '#8c8c9c'; for (const [x, y, r] of f) c.fill(E(x, y, r + 2.500, r + 2.500)); c.fillStyle = '#d2d2de'; for (const [x, y, r] of f) c.fill(E(x, y, r, r)); c.fillStyle = '#fff'; for (const [x, y, r] of f) c.fill(E(x - 2, y - 3, r * .8, r * .78));
}
function glow(c, s) { const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, s, s); }

window.Art = { loot, panorama, ready, power, INK, VEG, HATS, look, hat, cv, E, D, veg, weapon, wait, crate, box, terrain, crater, tuft, sky, hills, cloud, puff, glow };
})();
