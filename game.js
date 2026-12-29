/* Patatrac : rendu Phaser, commandes tactiles, déroulement des parties. */
{
'use strict';
const $ = i => document.getElementById(i), P = Patatrac, { Sim, WEAPONS, ARSENAL, MOVES, TRIPS, R, DT, clamp } = P, { VEG, HATS, INK } = Art, UNI = Univers;
const hex = s => parseInt(s.slice(1), 16), rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- préférences ----------
const set = { intents: 0, uni: 'hasard', local: 1, bots: 3, lvl: 1, time: 20, q: 'auto', snd: 1, fps: 0, tut: 0, recent: [], name: '', swap: 0, aim: 'cible', full: 0, cut: 0, mus: 1, mode: '', games: -1, essai: 0, vu: 0, cat: 0, skins: [{ v: 'patate', h: '' }, { v: 'aubergine', h: '' }, { v: 'radis', h: '' }, { v: 'brocoli', h: '' }] };
try { Object.assign(set, JSON.parse(localStorage.getItem('patatrac-2') || '{}')); } catch (e) { /* stockage indisponible */ }
if (set.games < 0) set.games = set.tut >= 2 || set.recent.length ? 9 : 0; // qui a déjà joué garde tout son arsenal, sans tutoriel
if (!set.mode || set.release!==22) set.mode='catapulte';
set.release=22;
// Les decks sauvegardés suivent les mêmes règles qu’en début de partie.
if(!Elan.valid(set.deck))set.deck=[...Elan.DECKS.Destructeur];
set.savedDecks=Array.from({length:3},(_,i)=>Elan.valid(set.savedDecks?.[i])?set.savedDecks[i]:null);
const cookingLabels=['Cru','Al dente','Bien cuit','Purée'];
const heat=['#49ce82','#ffc934','#ff8339','#ff344e'];
const DEBUT = ['tomate', 'citrouille', 'carotte', 'pois', 'asperge', 'noix', 'saut', 'ressort', 'grappin'], ECOLE = ['tomate', 'citrouille', 'carotte', 'saut'];
const save = () => { try { localStorage.setItem('patatrac-2', JSON.stringify(set)); } catch (e) { /* idem */ } };

// ---------- qualité graphique ----------
// La baisse de qualité est temporaire. Supprimer d'abord les effets, puis le suréchantillonnage.
const phone = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600;
const Q = { cut:0, get lv(){return set.q==='auto'?(phone?1:2):+set.q;} };
function look(){
  const hi=Q.lv===2,c=Q.cut,real=window.devicePixelRatio||1;
  const pixels=innerWidth*innerHeight;
  const budget=hi?4350000:2500000;
  const maxRatio=Math.min(4096/Math.max(innerWidth,innerHeight),Math.sqrt(budget/pixels));
  const preferred=hi?Math.max(real,2):Math.max(real,1.75);
  const ceiling=(hi?[2.5,2.5,2,1.5,1.25]:[3,3,2.5,2,1.5])[c];
  const dpr=Math.max(1,Math.floor(Math.min(preferred,ceiling,maxRatio)*8)/8);
  return {hi,rich:hi||c<2,post:c===0,dpr,
    fx:(hi?[1,.8,.55,.42,.3]:[.75,.65,.45,.32,.2])[c],
    amb:(hi?[66,46,24,10,0]:[30,22,12,6,0])[c]};
}
let L = look();

// ---------- sons ----------
const Snd = {
  on() { if (!this.c) try { this.c = new (window.AudioContext || window.webkitAudioContext)(); this.o = this.c.createDynamicsCompressor(); this.o.connect(this.c.destination); const n = this.c.sampleRate, b = this.c.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this.b = b; } catch (e) { return; } if (this.c.state === 'suspended') this.c.resume().catch(() => {}); },
  tone(a, b, d, type = 'sine', v = .2, w = 0) { if (!this.c || !+set.snd) return; const t = this.c.currentTime + w, o = this.c.createOscillator(), g = this.c.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, b), t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(this.o); o.start(t); o.stop(t + d); },
  noise(d, f, v = .4, f2 = 80) { if (!this.c || !+set.snd) return; const t = this.c.currentTime, s = this.c.createBufferSource(), g = this.c.createGain(), l = this.c.createBiquadFilter(); s.buffer = this.b; s.loop = true; l.type = 'lowpass'; l.frequency.setValueAtTime(f, t); l.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(l).connect(g).connect(this.o); s.start(t, rnd(.5)); s.stop(t + d); },
  boom(r) { this.noise(.25 + r / 260, 900 + r * 14, clamp(r / 110, .18, .75)); this.tone(170 - r * .4, 34, .2 + r / 380, 'sine', clamp(r / 120, .15, .6)); },
  jump() { this.tone(230, 620, .17, 'sine', .16); }, shoot() { this.tone(520, 130, .12, 'square', .07); this.noise(.09, 2600, .16); }, land() { this.tone(150, 70, .09, 'sine', .2); },
  bounce() { this.tone(330, 190, .08, 'triangle', .16); }, splash() { this.noise(.45, 1500, .32, 260); this.tone(420, 90, .3, 'sine', .12); }, ouch() { this.tone(rnd(620, 820), 330, .16, 'triangle', .13); },
  rope() { this.noise(.22, 3200, .2, 900); this.tone(240, 760, .3, 'triangle', .1); }, spring() { this.tone(170, 900, .24, 'triangle', .2); this.tone(340, 1200, .2, 'sine', .1, .08); }, pop() { [0, .05, .09, .15, .19].forEach(w => this.tone(rnd(500, 900), 200, .06, 'square', .07, w)); },
  feat(n) { [523, 659, 784, 988, 1175].slice(0, 2 + n).forEach((f, i) => { this.tone(f, f, .16, 'square', .06, i * .055); this.tone(f * 2, f * 2, .12, 'triangle', .1, i * .055); }); }, fatal() { this.tone(90, 40, 1.1, 'sine', .4); this.noise(.9, 300, .25, 2400); }, freeze() { this.tone(900, 60, .5, 'sine', .25); this.tone(1800, 1750, .7, 'sine', .05, .05); this.noise(.35, 5000, .16, 200); }, whoosh() { this.noise(1.1, 400, .28, 2600); },
  tick() { this.tone(880, 880, .06, 'square', .05); }, tap() { this.tone(500, 720, .06, 'triangle', .12); }, pick() { [520, 660, 880].forEach((f, i) => this.tone(f, f, .11, 'triangle', .15, i * .07)); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, f, .2, 'triangle', .2, i * .12)); }, lose() { [392, 330, 262].forEach((f, i) => this.tone(f, f * .95, .28, 'triangle', .18, i * .2)); }
};

// ---------- effets plein écran, PC seulement ----------
const FRAG = `
#define SHADER_NAME PATATRAC
precision highp float;
@DEF
uniform sampler2D uMainSampler; uniform vec2 uRes; uniform float uT, uSoup, uZ, uRay; uniform vec4 uW[4]; uniform vec2 uSun; uniform vec3 uSunC;
varying vec2 outTexCoord;
vec3 at(vec2 p){ p=clamp(p,vec2(1.),uRes-1.); return texture2D(uMainSampler,vec2(p.x,uRes.y-p.y)/uRes).rgb; }
void main(){
  vec2 p=vec2(outTexCoord.x,1.-outTexCoord.y)*uRes, q=p; float ca=0.;
  for(int i=0;i<4;i++){ vec2 v=p-uW[i].xy; float d=length(v)+.01, k=(d-uW[i].z)/(uZ*24.), f=exp(-k*k)*uW[i].w; q-=v/d*f*uZ; ca+=f; }
  float dep=(q.y-uSoup)/uZ; vec3 c;
  if(dep>3.){
    float x=q.x/uZ, w=sin(dep*.33-uT*2.1+sin(x*.02+uT)*2.)*(1.5+dep*.05)*uZ;
    c=at(q+vec2(w*.5,0.));
    vec3 r=at(vec2(q.x+w*1.3,uSoup-(q.y-uSoup)*1.1-4.*uZ));
    c+=uSunC*exp(-dep/9.)*.16;
    c=mix(c,r,.46*exp(-dep/110.));
    float s=sin(x*.07+uT*1.2+sin(dep*.1+uT)*2.)*sin(dep*.2-uT*1.6+x*.03);
    c+=uSunC*smoothstep(.8,1.,s)*.3*exp(-dep/130.);
  } else { c=at(q);
#ifdef PC
    vec3 b=vec3(0.); for(int i=0;i<8;i++){ float g=float(i)*.785; vec3 t=at(q+vec2(cos(g),sin(g))*(4.+mod(float(i),2.)*5.)*uZ); b+=max(t-.74,0.); } c+=b*.2;
#endif
    if(ca>.4){ vec2 o=vec2(min(ca,9.)*.45*uZ,0.); c.r=at(q+o).r; c.b=at(q-o).b; } }
  vec2 v=p-uSun; float a=atan(v.y,v.x), l=length(v)/uRes.y;
  float ray=(.5+.5*sin(a*23.+uT*.13))*(.5+.5*sin(a*11.-uT*.09));
  c+=uSunC*uRay*(ray*.24*exp(-l*1.7)+.10*exp(-l*4.));
  vec2 e=outTexCoord-.5; c*=1.06-dot(e,e)*.5; float lu=dot(c,vec3(.3,.59,.11)); c=mix(vec3(lu),c,1.1);
  gl_FragColor=vec4(c,1.);
}`;
const waves = Array.from({ length: 4 }, () => ({ x: 0, y: 0, r: 0, f: 0, v: 0 }));
let Post = null;
if (window.Phaser) Post = class extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  constructor(game) { super({ game, renderTarget: true, fragShader: FRAG.replace('@DEF', L.hi ? '#define PC' : '') }); }
  onPreRender() {
    const w = this.renderer.width, h = this.renderer.height, z = V.z * L.dpr, B = G.B;
    this.set2f('uRes', w, h); this.set1f('uT', V.t); this.set1f('uSoup', (V.soup - V.y) * z); this.set1f('uZ', z);
    this.set4fv('uW', waves.flatMap(o => [(o.x - V.x) * z, (o.y - V.y) * z, o.r * z, o.f]));
    this.set2f('uSun', w * (B.sx * 1.16 - .08 * (1 + V.sh * .1)), h * (B.sy * 1.16 - .08)); const c = hex(B.sun); this.set3f('uSunC', (c >> 16) / 255, (c >> 8 & 255) / 255, (c & 255) / 255); this.set1f('uRay', B.night ? .35 : 1);
  }
};

// ---------- état ----------
const V = { t: 0, z: 1, x: 0, y: 0, w: 1, h: 1, soup: 0, mx: 0 }; // vue : coin et taille en unités du monde
const G = { mode: 'menu', sim: null, B: null, step: 1, who: [], plans: [], wins: {}, speed: 1, slow: 0, acc: 0, wait: 0, paused: false };
let S = null, K = 1, gSoup, gAim, gBar, gTalk, gDim, ghost, hand, lens, mark, nums = []; // scène Phaser

// ---------- atlas : tous les sprites dans une seule texture ----------
function buildAtlas() {
  // Un atlas de puissance de deux active le filtrage trilinéaire en WebGL 1.
  // Les marges transparentes isolent les images jusque dans les niveaux réduits.
  K=1.5;
  const c=Art.cv(2048,2048),x=c.x,fr={};
  let px=4,py=4,rowH=0;
  const put=(n,w,h,draw)=>{
    if(px+w+4>2048/K){px=4;py+=rowH;rowH=0;}
    if(py+h+4>2048/K)throw Error('Atlas plein · '+n);
    x.save();x.scale(K,K);x.translate(px,py);draw(x);x.restore();
    fr[n]=[px,py,w,h];px+=w+8;rowH=Math.max(rowH,h+8);
  };
  for (const q of G.sim.chars) for (const e of ['idle', 'air', 'hurt', 'win', 'blink','charge','panic','flap']) put('p' + q.id + e, 124, 178, c => Art.look(c, q.veg, e));
  for (const w of [...ARSENAL, 'pea', 'pepin', 'popcorn', 'grain', 'soin', 'ressort', 'grappin', 'tonneau', 'tremplin', 'meteore', 'fantome', 'petard', 'or', ...Object.keys(CARTES).filter(k => k !== 'ressort')]) put(w, 64, 66, c => CARTES[w] && w!=='ressort' ? Art.power(c,w) : Art.weapon(c,w));
  for(const kind of Object.keys(Elan.LOOT))put('loot-'+kind,64,64,c=>Art.loot(c,kind));
  put('i-attend',64,64,Art.wait);
  put('box', 64, 64, Art.box); put('chute', 64, 66, Art.crate); put('puff', 66, 64, Art.puff); put('glow', 64, 64, c => Art.glow(c, 64));
  put('cloud', 220, 92, Art.cloud); for (let i = 0; i < 3; i++) put('tuft' + i, 42, 40, c => Art.tuft(c, G.B, i));
  put('ring', 128, 128, c => { c.strokeStyle = '#fff'; c.lineWidth = 9; c.beginPath(); c.arc(64, 64, 56, 0, 7); c.stroke(); });
  put('dot', 16, 16, c => { c.fillStyle = '#fff'; c.fill(Art.E(8, 8, 7, 7)); });
  put('drop', 20, 20, c => { c.fillStyle = INK; c.fill(Art.E(10, 10, 9, 9)); c.fillStyle = '#fff'; c.fill(Art.E(10, 10, 6.500, 6.500)); });
  put('clod', 24, 24, c => { c.lineWidth = 4; c.strokeStyle = INK; c.lineJoin = 'round'; const p = Art.D('M4 9L12 3L20 8L19 18L9 21L4 16Z'); c.stroke(p); c.fillStyle = '#fff'; c.fill(p); });
  put('spark35',46,44,c=>{
    c.lineWidth=3;c.strokeStyle='#782243';c.fillStyle='#ffed60';
    const p=Art.D('M23 1L28 15L44 20L30 26L26 42L18 29L2 25L16 17Z');c.fill(p);c.stroke(p);
  });
  put('bolt35',44,92,c=>{
    c.lineWidth=4;c.lineJoin='round';c.strokeStyle='#7d3816';c.fillStyle='#ffed45';
    const p=Art.D('M18 3L40 4L24 35L41 33L6 89L17 48L3 50Z');c.stroke(p);c.fill(p);
    c.fillStyle='#fff9bb';c.fill(Art.D('M20 6L34 7L13 34Z'));
  });
  put('chunk',44,40,c=>{
    const p=Art.D('M3 9Q14 2 34 6Q43 8 39 22Q29 42 13 34Q4 32 3 9');
    const g=c.createLinearGradient(0,6,6,34);
    g.addColorStop(0,G.B.dirtHi);g.addColorStop(1,G.B.dirtLo);
    c.fillStyle=g;c.fill(p);c.strokeStyle=G.B.edge;c.lineWidth=2;c.stroke(p);
    c.fillStyle=G.B.grass;c.fill(Art.E(21,9,19,6));c.fillStyle=G.B.grassHi;c.fill(Art.E(17,7,10,2));
  });
  put('leaf', 20, 14, c => { c.fillStyle = '#fff'; c.fill(Art.D('M1 7Q10 -4 19 7Q10 18 1 7Z')); });
  put('main', 64, 70, c => { c.lineWidth = 5; c.strokeStyle = INK; c.lineJoin = 'round'; const p = Art.D('M22 6Q29 3 31 11V30Q37 25 41 32Q47 28 50 35Q58 33 58 42V50Q57 66 40 66H32Q22 66 17 56L6 40Q6 33 13 35L20 41V11Q20 7 22 6Z'); c.fillStyle = '#fff'; c.fill(p); c.stroke(p); c.lineWidth = 3; c.stroke(Art.D('M31 30V42M41 33V43M50 37V44')); });
  put('shade', 64, 20, c => { c.fillStyle = 'rgba(30,10,40,.35)'; c.fill(Art.E(32, 10, 30, 8)); });
  for (const o of [...live, ...free]) (o.im || o).destroy(); live.length = free.length = 0; // particules liées à l'ancien atlas
  if (S.textures.exists('atl')) S.textures.remove('atl');
  const t = S.textures.addCanvas('atl', c); for (const n in fr) { const [a, b, w, h] = fr[n]; t.add(n, 0, a * K, b * K, w * K, h * K); }
  if (ghost) { ghost.setTexture('atl', 'p0idle'); mark.box.setTexture('atl', 'box'); mark.ic.setTexture('atl', 'soin'); hand.setTexture('atl', 'main'); }
}
const spr = (n, x, y, d) => S.add.image(x, y, 'atl', n).setScale(1 / K).setDepth(d);
const urls = {}; // vignettes HTML
/** Vignette d'un personnage habillé. */
const face = (k, ex) => { const n = 'look' + k.id + (k.hat || '') + ex; return urls[n] || (urls[n] = (() => { const c = Art.cv(248, 356); c.x.scale(2, 2); Art.look(c.x, k, ex); return c.toDataURL(); })()); };
const thumb = (kind, id, ex) => urls[kind + id + ex] || (urls[kind + id + ex] = (() => { const c = kind === 'veg' ? Art.cv(248, 292) : Art.cv(128, 132); c.x.scale(2, 2); kind === 'veg' ? Art.veg(c.x, id, ex) : kind==='power' ? Art.power(c.x,id) : kind==='loot'?Art.loot(c.x,id):Art.weapon(c.x, id); return c.toDataURL(); })());

// ---------- tracés légers ----------
// Phaser trace chaque rond avec cent points puis le découpe en triangles, à chaque image. Ici, juste assez de côtés pour sa taille à l'écran.
const COTES = [];
const tour = r => { const n = clamp(Math.round(10 + 3.8 * Math.sqrt(Math.abs(r) * V.z * L.dpr)), 10, 64); return COTES[n] || (COTES[n] = Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.283185), Math.sin(i / n * 6.283185)])); };
function light(g) {
  // Un tracé continu évite les coutures entre triangles en mode Canvas.
  if(S.game.renderer.type===Phaser.CANVAS)return g;
  const fan = p => { for (let i = 2; i < p.length; i++) g.fillTriangle(p[0][0], p[0][1], p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]); return g; };
  g.fillCircle = (x, y, r) => fan(tour(r).map(([a, b]) => [x + a * r, y + b * r]));
  g.strokeCircle = (x, y, r) => { const t = tour(r); g.beginPath(); g.moveTo(x + r, y); for (let i = 1; i < t.length; i++) g.lineTo(x + t[i][0] * r, y + t[i][1] * r); g.closePath(); g.strokePath(); return g; };
  g.fillRoundedRect = (x, y, w, h, r) => {
    r = Math.min(r, w / 2, h / 2); const p = [];
    for (const [cx, cy, a] of [[x + w - r, y + r, -1], [x + w - r, y + h - r, 0], [x + r, y + h - r, 1], [x + r, y + r, 2]]) for (let k = 0; k <= 4; k++) { const q = (a + k / 4) * Math.PI / 2; p.push([cx + Math.cos(q) * r, cy + Math.sin(q) * r]); }
    return fan(p);
  };
  return g;
}

// ---------- monde ----------
const T = 252; let tiles = [], TS = 1, dirty = new Set(), tufts = [], actors = [], shots = new Map(), boxes = new Map(), props = new Map(), bg = [], clouds = [], floats = [], motes = [];
function region() { // zone libre à l'écran, en px CSS
  const w = innerWidth, h = innerHeight;
  if (G.mode === 'menu') { const a = $('menu').querySelector('header').getBoundingClientRect(), b = $('menu').querySelector('.sheet').getBoundingClientRect(); return b.left > a.right - 4 ? { x: 0, y: a.bottom, w: b.left, h: h - a.bottom } : { x: 0, y: a.bottom, w, h: Math.max(60, b.top - a.bottom + 6) }; }
  const a = $('hud').getBoundingClientRect().bottom, p = $('panel').offsetHeight, row = h > 480 ? 46 : 0; return { x: 0, y: a + row, w, h: h - a - row - p + 14 }; // sous la rangée de boutons, sauf en paysage
}
/** Fiche d'un niveau : tout ce qu'il faut pour le recréer à l'identique sur un autre appareil. */
/** Grande carte, en hauteur si quelqu'un joue en portrait, un peu plus petite à deux ou trois. a = hauteur / largeur de l'écran. */
function worldSize(a, n = 4, fast = false) { const f = ([1, 1, .82, .92, 1][n] || 1) * (fast ? .77 : 1); return a >= .95 ? [Math.round(1160 * f), Math.round(clamp(1160 * a, 1350, 1620) * f)] : [Math.round(2100 * f), Math.round(1050 * f)]; }
function newSpec(menu, players = 4, net = false) {
  const r = region(); let W, H;
  if (menu) { H = 260; W = Math.round(clamp(260 * r.w / r.h, 420, 1600)); } else [W, H] = worldSize(r.h / r.w, players, set.mode === 'eclair');
  const elan = !menu && !net && set.mode === 'catapulte'; if (elan) [W, H] = r.h / r.w >= .95 ? [742, Math.round(clamp(742 * r.h / r.w, 860, 1040))] : [1344, 690]; // petite arène : tout le monde est à portée
  const u = set.uni === 'hasard' ? pick(UNI.filter(x => x.id !== G.lastU)).id : set.uni; if (!menu) G.lastU = u;
  return { seed: Math.floor(Math.random() * 2 ** 31), uni: u, pal: rnd() < .6 ? 0 : 1, W, H, avoid: set.recent, fast: !menu && set.mode === 'eclair', elan, ...(elan && { selection:[...set.deck] }) };
}
/** Habille les joueurs. list[i] = { v, h } choisi, ou null pour un bot : il prend un légume encore libre et parfois un accessoire. Chacun a sa couleur. */
function dress(list, seed) {
  const q = P.rng(seed ^ 0x51c3), any = a => a[Math.floor(q() * a.length)], used = new Set(list.filter(Boolean).map(k => k.v)), cols = new Set();
  return list.map(k => { if (!k) { const v = any(VEG.filter(v => !used.has(v.id))).id; used.add(v); k = { v, h: q() < .55 ? any(HATS.slice(1)).id : '' }; } return cleanSkin(k); }).map(k => {
    const v = VEG.find(x => x.id === k.v), free = cols.has(v.col) ? VEG.find(x => !cols.has(x.col) && !used.has(x.id)) || VEG.find(x => !cols.has(x.col)) : v; cols.add(free.col); return { ...v, col: free.col, deep: free.deep, hat: k.h };
  });
}
const cleanSkin = k => ({ v: VEG.some(v => v.id === (k && k.v)) ? k.v : 'patate', h: HATS.some(h => h.id === (k && k.h)) ? k.h : '' });
const crowd = () => dress([0, 1, 2, 3].map(i => i < set.local ? set.skins[i] : null), 11).map(veg => ({ veg }));
function newWorld(menu, players, spec = newSpec(menu, players.length)) {
  const u = UNI.find(x => x.id === spec.uni), q = P.rng(spec.seed ^ 0x2f1), pal = u.pal[spec.pal];
  G.U = u; G.B = { mote: u.mote, ...pal, world: u.id, alt:spec.pal, seed: spec.seed % 1e6, sx: q() < .5 ? .14 + q() * .22 : .64 + q() * .22, sy: .13 + q() * .13 };
  G.level = `${u.lieu[Math.floor(q() * u.lieu.length)]} ${u.de[Math.floor(q() * u.de.length)]}`;
  G.sim = new (spec.elan ? Elan : Sim)({ ...spec, uni: u.phys, players, menu });
  Musique.joue(u.id); if (!menu && !spec.tuto) { set.recent = [G.sim.layout, ...spec.avoid].slice(0, 3); save(); }
  V.soup = G.sim.soup; G.holes = [];
  buildAtlas(); layout(true); buildTerrain(); buildActors();
}
function layout(full) {
  if (!G.sim) return;
  L=look();
  S.scale.setZoom(1 / L.dpr); S.scale.resize(Math.round(innerWidth * L.dpr), Math.round(innerHeight * L.dpr));
  if(S.game.renderer.type===Phaser.CANVAS){
    const ctx=S.game.canvas.getContext('2d');
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium';
  }
  const r = V.r = region(), { W, H } = G.sim; V.pan = $('panel').offsetHeight; V.fit = Math.min(r.w / W, r.h / H); V.near = G.mode === 'menu' ? V.fit : clamp(Math.min(r.w / 660, r.h / 520), V.fit, 1.3); // vue d'ensemble, vue rapprochée
  if (full || !C.z) { C.x = W / 2; C.y = H / 2; C.z = V.fit; C.rh = r.h; } S.cameras.main.setOrigin(0, 0); lookAt(); if (full) buildSky(); else placeSky();
}
// ---------- caméra : C = centre visé et zoom, V = rectangle visible du monde ----------
const C = { x: 0, y: 0, z: 0, rh: 0 };
function lookAt() {
  const r = V.r, { W, H } = G.sim, z = V.z = C.z, hw = r.w / z / 2, hh = C.rh / z / 2, edge = 70 / z;
  if(G.sim.elan && ['plan','ready','resolve'].includes(G.mode) && G.view==='auto') {
    V.x=C.x-hw; V.y=C.y-hh-r.y/z;
  } else if (G.mode === 'menu') { V.x = -(r.x + (r.w - W * z) / 2) / z; V.y = -(r.y + r.h - H * z) / z; }
  else { C.x = hw * 2 >= W + 2 * edge ? W / 2 : clamp(C.x, hw - edge, W - hw + edge); C.y = Math.min(Math.max(C.y, hh - 260), H - hh + (G.mode === 'plan' ? 58 : 8) / z); V.x = C.x - hw - r.x / z; V.y = C.y - hh - r.y / z; }
  V.w = innerWidth / z; V.h = innerHeight / z; const c = S.cameras.main; c.setZoom(z * L.dpr); c.setScroll(V.x, V.y); V.big = G.mode === 'menu' ? 1 : clamp((G.sim.elan ? 34 : 30) / (56 * z), 1, 2.25); // de loin, les légumes sont grossis pour rester lisibles
}
const hot = []; // explosions récentes, que la caméra garde dans le cadre
/** Cadre qui contient les points, avec une marge. */
function frameOn(pts, pad, zMax = V.near) {
  if (!pts.length) return null; const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: clamp(Math.min(V.r.w / (x1 - x0), C.rh / (y1 - y0)), V.fit, zMax) };
}
function goal() {
  const s = G.sim, all = { x: s.W / 2, y: s.H / 2, z: V.fit }, alive = s.chars.filter(c => c.alive), at = o => [o.x, o.y];
  if (G.mode === 'menu') return null; const d = G.mode === 'plan' && G.drag;
  if (d && d.on && d.t) { // le doigt tient la poignée : le cadre reste fixe et ne suit que si le viseur approche du bord
    const hw = V.r.w / C.z / 2, hh = C.rh / C.z / 2, m = .74, ox = d.t.x - C.x, oy = d.t.y - C.y; return { x: C.x + Math.sign(ox) * Math.max(0, Math.abs(ox) - hw * m), y: C.y + Math.sign(oy) * Math.max(0, Math.abs(oy) - hh * m), z: C.z };
  }
  if (d && !['pan','elan'].includes(d.kind)) return null; if (G.view === 'free') return G.look || null; if (G.view === 'all') return all;
  if (s.elan && ['plan', 'ready', 'resolve'].includes(G.mode)) {
    if (fatal()) return { x: G.fin.x, y: Math.min(G.fin.y, s.soup) - 60, z: Math.min(1.7, V.near * 1.3) }; const pts=alive.map(at), p=G.plan;
    if(G.mode==='plan' && (calm || s.phase!=='freeze') && !p?.path && s.chars[G.cur]?.ring<0)for(const r of s.rings)pts.push([r.x,r.y]);
    if (G.mode==='plan' && p?.path && !CARTES[p.k]?.inertia) {
      const stop=Math.min(p.path.length-1,p.stop??99);
      for(let i=0;i<=stop;i+=3) pts.push(p.path[i]);
      pts.push(p.path[stop]);
    }
    if(G.mode==='plan' && p?.vise?.zone)pts.push(at(p.vise.zone));
    if(s.phase==='freeze' && (!p?.path || CARTES[p.k]?.inertia)) for(const v of G.vel||[]) pts.push(...v.pts);
    if(!calm && G.mode==='plan' && s.phase==='freeze'){
      // Garder les joueurs et le point d'impact ensemble, sans suivre chaque pixel du geste.
      if(s.fracture)pts.push([s.fracture.x0,s.fracture.y0],[s.fracture.x1,s.fracture.y0]);
      const f=frameOn(pts,108,V.fit*1.52);
      if(f && f.z>V.fit*1.04)return f;
    }
    // En visée, garder visibles les ouvertures des deux côtés.
    if(G.mode==='plan')pts.push([0,Math.min(s.railParts[0].top,s.soup)],[s.W,s.soup-45]);
    pts.push([s.W/2,s.soup-45]);
    const f=frameOn(pts,100);
    // Inclure aussi les excursions en dehors des bords de l'arène.
    const ys=pts.map(q=>q[1]), xs=pts.map(q=>q[0]);
    f.z=Math.min(f.z,V.r.w/(Math.max(...xs)-Math.min(...xs)+150),C.rh/(Math.max(...ys)-Math.min(...ys)+240));
    return f;
  }
  if (G.mode === 'plan' && G.plan.ghost) return all;
  if (G.mode === 'plan') {
    const c = s.chars[G.cur], p = G.plan, foes = alive.filter(q => q !== c).map(at);
    if (G.step === 1) { const q = [[c.x, c.y - 30]]; if (p.jump) q.push([p.land.x, p.land.y]); return p.m === 'saut' ? { x: c.x, y: c.y - 30, z: V.near } : frameOn([...q, [c.x - 200, c.y], [c.x + 200, c.y - 260], ...(G.reach || []).map(at)], 70); } // on voit tout ce qui est à portée
    const o = spot(), pts = [[o.x, o.y]]; if (!p.shot) return frameOn([...pts, ...foes], 120); // tout le monde est visible : il suffit de toucher sa cible
    for (let i = 0; i < p.path.length; i += 4) pts.push(p.path[i]); if (p.at) pts.push([p.at.x, p.at.y]); pts.push(p.hit || p.path[p.path.length - 1]);
    for (const q of pts) q[1] = Math.max(q[1], -160); return frameOn(pts, 120);
  }
  if (fatal()) return { x: G.fin.x, y: Math.min(G.fin.y, s.soup) - 30, z: Math.min(1.7, V.near * 1.35) }; // gros plan sur le coup décisif
  if (G.mode === 'resolve') {
    const pts = [...s.projs.map(p => [p.x, Math.max(p.y, -160)]), ...alive.filter(c => !c.ground).map(at), ...hot.map(at)]; return pts.length && s.t > .25 ? frameOn(pts, 190, V.near * .92) : frameOn(alive.map(at), 130);
  }
  if (G.mode === 'over') { const w = s.chars[s.winner]; return w ? { x: w.x, y: w.y - 20, z: V.near } : all; }
  return G.mode === 'intro' || G.mode === 'ready' ? all : null;
}
/** Sommes-nous juste avant ou juste après le coup qui termine la partie ? */
const fatal = () => G.mode === 'resolve' && G.fin && G.n > G.fin.i - 40 && G.n < G.fin.i + 26 && G.view === 'auto';
function moveCam(dt) {
  const down = $('panel').classList.contains('down'); C.rh += ((V.r.h + (down ? V.pan - 40 : 0)) - C.rh) * Math.min(1, dt * 4); for (let i = hot.length - 1; i >= 0; i--) if ((hot[i].t -= dt) <= 0) hot.splice(i, 1);
  const g = goal(); if (g) { const k = G.snapView ? 1 : 1 - Math.exp(-dt * (G.plan?.pull ? 12 : G.view === 'free' ? 7 : G.mode === 'plan' && G.step === 2 ? 3 : fatal() ? 9 : 4)); C.x += (g.x - C.x) * k; C.y += (g.y - C.y) * k; C.z *= Math.exp(Math.log(g.z / C.z) * k); }
  G.snapView=false;lookAt();
}
/** Retour à la caméra automatique. */
function autoView() { G.view = 'auto'; G.look = null; $('view').textContent = 'Arène'; }
function zoomAt(sx, sy, z) { const wx = V.x + sx / C.z, wy = V.y + sy / C.z; G.view = 'free'; G.look = null; C.z = clamp(z, V.fit * .7, 1.8); C.x = wx - sx / C.z + (V.r.w / 2 + V.r.x) / C.z; C.y = wy - sy / C.z + (C.rh / 2 + V.r.y) / C.z; $('view').textContent = 'Recentrer'; }
function panBy(dx, dy) { G.view = 'free'; G.look = null; C.x -= dx / C.z; C.y -= dy / C.z; $('view').textContent = 'Recentrer'; }
function buildSky() {
  bg.forEach(b => b.im.destroy()); clouds.forEach(c => c.destroy()); motes.forEach(m => m.im.destroy());
  const m = L.rich ? .08 : .05, k = Math.min(L.dpr,L.hi?2:2.25,3936/Math.max(innerWidth,innerHeight)), w = innerWidth * (1 + 2 * m), h = innerHeight * (1 + 2 * m), B = G.B;
  const scene=Art.panorama(w*k,h*k,B);
  let list = scene ? [scene] : [Art.sky(w * k, h * k, B), Art.hills(w * k, h * k, B, 0, L.rich), Art.hills(w * k, h * k, B, 1, L.rich), Art.hills(w * k, h * k, B, 2, L.rich)];
  if (!L.rich) { const o = list[0]; for (const q of list.slice(1)) o.x.drawImage(q, 0, 0); list = [o]; } // un seul calque sur téléphone
  // Un seul plan peu coûteux pour détacher les figurines pendant le ralenti.
  if(S.textures.exists('clayKO'))S.textures.remove('clayKO');
  if(!calm){
    const matte=Art.cv(Math.ceil(w*.62),Math.ceil(h*.62));
    matte.x.filter='grayscale(86%) brightness(.77)';
    for(const layer of list)matte.x.drawImage(layer,0,0,matte.width,matte.height);
    S.textures.addCanvas('clayKO',matte);
  }
  bg = list.map((c, i) => { const n = 'bg' + i; if (S.textures.exists(n)) S.textures.remove(n); S.textures.addCanvas(n, c); return { im: S.add.image(0, 0, n).setOrigin(0).setDepth(i * 2), par: scene?.7:i * .3 + .1, m }; });
  if(!calm)bg.push({im:S.add.image(0,0,'clayKO').setOrigin(0).setDepth(7).setAlpha(0),par:scene?.7:.45,m,ko:true});
  clouds = Array.from({ length: scene || G.B.world === 'lune' ? 0 : L.hi ? 7 : L.rich ? 5 : 3 }, (_, i) => { const im = spr('cloud', 0, 0, 1).setAlpha(G.B.world === 'volcan' ? .45 : G.B.night ? .4 : G.B.sky[1] === '#f5786a' ? .5 : .92).setTint({ volcan: 0x6a4058, bonbons: 0xffd0ea }[G.B.world] || 0xffffff), k = rnd(.5, 1.1) * innerHeight / 760; return { im, k, u: rnd(), v: rnd(.05, .4), sp: (4 * k + i) / innerWidth, destroy() { im.destroy(); } }; });
  const M = { neige: ['dot', .45, .9], feuille: ['leaf', .8, .9], pollen: ['glow', .22, .7], braise: ['glow', .2, 1], poussiere: ['glow', .14, .8], sucre: ['dot', .3, .9] }[B.mote];
  motes = Array.from({ length: L.amb }, (_, i) => { const im = spr(M[0], 0, 0, rnd() < .3 ? 33 : 9), s = rnd(.4, 1); im.setTint(B.mote === 'sucre' ? [0xff8fbe, 0x8fdcff, 0xffe27a, 0xffffff][i % 4] : hex(B.leaf)).setAlpha(M[2]); if (B.mote === 'braise') im.setBlendMode(1); return { im, s, k: M[1] * s, u: rnd(), v: rnd(), p: rnd(6) }; });
  placeSky();
}
/** Le décor reste calé sur l'écran et glisse un peu avec la caméra, chaque plan à sa vitesse. */
function placeSky() {
  const f = G.sim ? clamp((C.x / G.sim.W - .5) * 1.5 + V.mx * .22, -.95, .95) : 0; V.sh = f;
  for (const b of bg) b.im.setPosition(V.x - V.w * b.m * (1 + f * b.par), V.y - V.h * b.m).setDisplaySize(V.w * (1 + 2 * b.m), V.h * (1 + 2 * b.m));
}
function buildTerrain() {
  tiles.forEach(t => { t.shadow?.destroy();t.im.destroy(); S.textures.remove(t.n); }); tufts.forEach(t => t.im.destroy());
  const {W,H}=G.sim;
  // Tuiles de 256 ou 512 pixels avec débord de chaque côté, même après un cratère.
  TS=(W*H<1500000 && (L.rich || V.near*L.dpr>1.12))?2:1;
  const pad=2*TS;
  const master = Art.terrain(G.sim, G.B, TS, L.rich), n = T * TS; tiles = []; dirty.clear();
  for (let j = 0; j * T < H; j++) for (let i = 0; i * T < W; i++) {
    let any = false; for (let y = j * T; y < Math.min(H, (j + 1) * T) && !any; y += 6) for (let x = i * T; x < Math.min(W, (i + 1) * T); x += 6) if (G.sim.mask[y * W + x]) { any = true; break; } if (!any) continue; // rien à dessiner ici
    const c = Art.cv(n+2*pad,n+2*pad,true), name = `t${i}-${j}`; c.x.drawImage(master,pad-i*n,pad-j*n);
    if (S.textures.exists(name)) S.textures.remove(name);
    const tx = S.textures.addCanvas(name, c); tx.add('t',0,pad,pad,n,n);
    const shadow=L.rich && S.game.renderer.type===Phaser.WEBGL?S.add.image(i*T+5,j*T+12,name,'t').setOrigin(0).setScale(1/TS).setDepth(9).setTintFill(0x26143f).setAlpha(.25):null;
    tiles.push({ shadow,n: name, tx, x: c.x, i, j, im: S.add.image(i * T, j * T, name, 't').setOrigin(0).setScale(1 / TS).setDepth(10) });
  }
  tufts = []; const r = P.rng(G.sim.seed), W0 = G.B.world, gap = (L.hi ? 17 : L.rich ? 24 : 44) * { potager: 1, banquise: 1.7, volcan: 1.7, lune: 2.4, bonbons: 2 }[W0];
  for (const l of G.sim.lands) for (let k = 12; k < l.top.length - 12; k += gap * (.6 + r() * .8) | 0) {
    const x = l.x0 + k, y = l.top[k], im = spr(r() < .2 ? 'tuft1' : r() < .15 ? 'tuft2' : 'tuft0', x, y + 5, r() < .3 ? 23 : 11).setOrigin(.5, .95); if (!G.sim.solid(x, y + 3)) { im.destroy(); continue; } const s = (W0 === 'potager' ? .5 : .42) + r() * .4; im.setScale(s / K); tufts.push({ im, x, y, p: r() * 6 });
  }
}
function crater(x0, y0, x1, y1, path, grow, replay) {
  if (!replay) G.holes.push([x0, y0, x1, y1, path, grow]);
  for (const t of tiles) {
    if (x1 + 14 < t.i * T || x0 - 14 > (t.i + 1) * T || y1 + 14 < t.j * T || y0 - 14 > (t.j + 1) * T) continue;
    t.x.setTransform(TS, 0, 0, TS, (2-t.i*T)*TS,(2-t.j*T)*TS); Art.crater(t.x, G.B, path, grow); dirty.add(t);
  }
  tufts = tufts.filter(u => { if (G.sim.solid(u.x, u.y + 3)) return true; u.im.destroy(); return false; });
}
function crumb(runs) { // efface une miette, contour compris
  for (const t of tiles) for (const [x, y, w] of runs) if (x < (t.i + 1) * T + 6 && x + w > t.i * T - 6 && y > t.j * T - 6 && y < (t.j + 1) * T + 6) { t.x.setTransform(TS, 0, 0, TS, (2-t.i*T)*TS,(2-t.j*T)*TS); t.x.clearRect(x - 4.5, y - 4.5, w + 9, 10); dirty.add(t); }
}
function buildActors() {
  actors.forEach(a => { a.tag?.destroy();a.im.destroy(); a.sh.destroy(); a.wp.destroy(); a.kt.destroy(); a.it.destroy(); a.ed.destroy(); if (a.nm) a.nm.destroy(); }); shots.forEach(o => o.destroy()); shots.clear(); boxes.forEach(o => { o.b.destroy(); o.c.destroy(); }); boxes.clear(); floats.forEach(f => f.im.destroy());
  props.forEach(o => o.im.destroy()); props.clear();
  actors.forEach(a => { if (a.talk) a.talk.destroy(); a.gh.destroy(); }); actors = G.sim.chars.map(c => ({ c, gx: c.x, gh: spr('fantome', 0, 0, 25).setVisible(false), sh: spr('shade', c.x, c.y, 19), im: spr('p' + c.id + 'idle', c.x, c.y, 21).setOrigin(.5, 114 / 178), wp: spr('tomate', c.x, c.y, 22).setVisible(false), kt: spr('enclume', 0, 0, 23).setVisible(false), it: spr('i-attend', 0, 0, 49).setVisible(false), big: 1, ed: spr('p' + c.id + 'idle', 0, 0, 47).setOrigin(.5, 104 / 178).setVisible(false), sq: 0, sv: 0, hurt: 0, blink: rnd(1, 4), dir: c.x > G.sim.W / 2 ? -1 : 1, rot: 0, frame: '', p: rnd(6), nm: G.names && G.mode !== 'menu' && S.add.text(0, 0, G.names[c.id], { fontFamily: 'Nunito, sans-serif', fontStyle: '900', fontSize: '30px', color: '#ffffff', stroke: INK, strokeThickness: 8 }).setOrigin(.5, 1).setScale(.5).setDepth(25) }));
  const deep = Array.from({ length: L.hi ? 26 : L.rich ? 18 : 12 }, (_, i) => ({ im: spr(['carotte', 'pea', 'pea', 'tomate', 'artichaut'][i % 5], 0, 0, 40.5).setTint(hex(G.B.soup)).setAlpha(.34), x: G.sim.W * (1.5 * (i + rnd()) / (L.hi ? 26 : L.rich ? 18 : 12) - .25), s: rnd(.5, 1.15), p: rnd(6), deep: rnd(48, 190) }));
  floats = Array.from({ length: L.hi ? 18 : L.rich ? 12 : 8 }, () => { const im = spr(pick(['pea', 'pea', 'carotte', 'tomate']), 0, 0, 41); return { im, x: rnd(-200, G.sim.W + 200), s: rnd(.22, .42), p: rnd(6) }; }).concat(deep);
}

// ---------- particules ----------
const live = [], free = [];
function fx(n, x, y, o) {
  if (live.length > (L.hi ? 900 : L.rich ? 380 : 170)) return;
  const im = free.pop() || S.add.image(0, 0, 'atl', n); im.setTexture('atl', n).setActive(true).setVisible(true).setPosition(x, y).setDepth(o.d || 30).setRotation(o.r || 0).setAlpha(o.a ?? 1);
  im.setTint(o.c === undefined ? 0xffffff : o.c).setBlendMode(o.add ? 1 : 0).setScale((o.s ?? 1) / K);
  live.push({ im, vx: 0, vy: 0, g: 0, s: 1, e: o.s ?? 1, l: .5, t: 0, a: 1, vr: 0, dr: 0, ...o });
}
function stepFx(dt) {
  for (let i = live.length - 1; i >= 0; i--) {
    const p = live[i]; p.t += dt; const u = p.t / p.l;
    if (u >= 1) { p.im.setVisible(false).setActive(false); free.push(p.im); live[i] = live[live.length - 1]; live.pop(); continue; }
    if (u < 0) { p.im.setVisible(false); continue; }
    p.vy += p.g * dt; if (p.dr) { const k = Math.exp(-p.dr * dt); p.vx *= k; p.vy *= k; }
    const m = p.im; m.visible = true; m.x += p.vx * dt; m.y += p.vy * dt; m.rotation += p.vr * dt; const o = 1 - (1 - u) * (1 - u); m.setScale((p.s + (p.e - p.s) * o) / K); m.alpha = p.a * (u > .6 ? (1 - u) / .4 : 1);
    if(p.d===31 && m.y>V.soup+4){
      p.t=p.l;
      if(p.chunk){
        kickSoup(m.x,5);
        for(const vx of [-64,64])fx('drop',m.x,V.soup,{vx,vy:-180,g:800,s:.42,e:.1,l:.42,c:hex(G.B.soupHi),d:42});
      }
    }
  }
}
const JUICE = { tomate: 0xff4a37, citrouille: 0xff9a2a, pois: 0xa6e84a, pepin: 0xff5d7a, carotte: 0xff8b2e, pasteque: 0xff5170, artichaut: 0x9be060, asperge: 0xb7e86a, banane: 0xffdf4a, mais: 0xffd23c, popcorn: 0xfff0c0, noix: 0xe9d3b0, ail: 0xe3b8ff, haricot: 0xff6a5a, grain: 0xff6a5a, tonneau: 0xff8a3a, meteore: 0xff7a2a, fantome: 0xcfe0ff, enclume: 0xffc12e, seisme: 0xffc12e, dynamite: 0xff5a2a, tnt: 0xff4a3a, vortex: 0xc77dff, mega: 0xff3a5a, petard: 0xff8a3a, choc: 0xffe9c0, pas: 0xffc86a, pasor: 0xffc12e };
const WORDS = { tomate: ['SPLOTCH !', 'PAF !'], citrouille: ['BADABOUM !', 'BOUM !'], carotte: ['KRAC !', 'BROUM !'], pasteque: ['SPLASH !'], artichaut: ['ZBOUM !'], asperge: ['FCHHH… BAM !'], banane: ['BANG !'], noix: ['TCHOC !'], ail: ['SLUUURP !'], tonneau: ['KABOUM !'], meteore: ['CRAAAC !'], enclume: ['BOUM !', 'SPLATCH !'], dynamite: ['KABOUM !'], tnt: ['MÉGA KABOUM !'], vortex: ['VRAOUM !'], seisme: ['BRRRAOUM !'], mega: ['MÉGA BOUM !'], petard: ['BANG !'], pas: ['POUM !'], pasor: ['BADOUM !'] };
const N = n => Math.max(1, Math.round(n * L.fx));
function word(t, x, y, c, size = 34, life = .8) {
  const o = S.add.text(x, y, t, { fontFamily: '"Lilita One", sans-serif', fontSize: size * 2 + 'px', color: c, stroke: INK, strokeThickness: size * .36 }).setOrigin(.5).setDepth(46).setScale(.1 * V.big).setRotation(rnd(-.14, .14));
  const hw = o.width * .25 * V.big + 6; if (x > V.x && x < V.x + V.w) o.x = clamp(x, V.x + hw, V.x + V.w - hw);
  S.tweens.add({ targets: o, scale: .5 * V.big, duration: 160, ease: 'Back.Out' }); S.tweens.add({ targets: o, y: y - 46 * V.big, alpha: { from: 1, to: 0 }, delay: life * 500, duration: life * 700, ease: 'Quad.In', onComplete: () => o.destroy() });
}
function boom(e) {
  kickSoup(e.x,clamp((e.r*3+80-Math.abs(V.soup-e.y))*.085,0,17));
  hot.push({ x: e.x, y: e.y, t: e.r > 45 ? 1.1 : .6 });
  const { x, y, w } = e, r = w === 'artichaut' ? 95 : { ail: 70, dynamite: 84, tnt: 130, vortex: 110, enclume: 60, seisme: 112, mega: 138, petard: 62, choc: 44, pas: 52, pasor: 80 }[w] || e.r, col = JUICE[w], big = r > 45;
  Snd.boom(w === 'artichaut' ? 130 : r); if (!calm) S.cameras.main.shake(120 + r * 2.4, Math.min(.016, r * .00012)); if (phone && big) try { navigator.vibrate && navigator.vibrate(r * .5); } catch (_) { /* sans vibreur */ }
  fx('glow', x, y, { s: r * .075, e: r * .02, l: .28, c: 0xfff0a0, add: true, d: 36 }); fx('dot', x, y, { s: r * .11, e: r * .15, l: .09, d: 35 }); fx('ring', x, y, { s: r * .004, e: r * .027, l: .34, a: .9, c: col, d: 34 });
  if (w === 'artichaut') for (let i = 1; i <= 6; i++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { fx('puff', x + a * i * 30, y + b * i * 30, { t: -i * .018, s: .5, e: 1.3, l: .5, c: i % 2 ? 0xfff2a8 : col, vr: rnd(-2, 2), r: rnd(6), vx: a * 60, vy: b * 60, d: 33 }); if (L.hi) fx('glow', x + a * i * 30, y + b * i * 30, { t: -i * .018, s: 2, e: .6, l: .5, c: 0xffd060, add: true, d: 36 }); }
  for (let i = 0, n = N(r * .3 + 6); i < n; i++) { const a = rnd(6.283), q = rnd(.2, 1); fx('puff', x + Math.cos(a) * r * .3 * q, y + Math.sin(a) * r * .3 * q, { vx: Math.cos(a) * r * 4.2 * q, vy: Math.sin(a) * r * 4.2 * q - 30, dr: 5, s: r * .007, e: r * .019 * rnd(.6, 1), l: rnd(.4, .8), c: pick([0xffffff, 0xffe08a, col, col]), r: rnd(6), vr: rnd(-3, 3), d: 32 }); }
  for (let i = 0, n = N(r * .45 + 4); i < n; i++) { const a = -Math.PI / 2 + rnd(-1.4, 1.4), q = rnd(2, 6.5) * (r + 25); fx('clod', x, y, { vx: Math.cos(a) * q, vy: Math.sin(a) * q, g: 1150, s: rnd(.25, .8), e: .2, l: rnd(.7, 1.3), c: hex(pick([G.B.dirt, G.B.dirtHi, G.B.grass])), vr: rnd(-12, 12), d: 31 }); }
  for (let i = 0, n = N(r * .4 + 5); i < n; i++) { const a = rnd(6.283), q = rnd(2, 7) * (r + 15); fx('drop', x, y, { vx: Math.cos(a) * q, vy: Math.sin(a) * q - 90, g: 900, s: rnd(.25, .75), e: .1, l: rnd(.5, 1), c: col, d: 31 }); }
  if (L.rich) {
    for (let i = 0, n = N(r * .5); i < n; i++) { const a = rnd(6.283), q = rnd(1, 9) * r; fx('glow', x, y, { vx: Math.cos(a) * q, vy: Math.sin(a) * q, dr: 3, g: -60, s: rnd(.12, .34), e: .02, l: rnd(.5, 1.5), c: pick([0xffc040, 0xff7a30, 0xfff2b0]), add: true, d: 37 }); } // braises
    for (let i = 0, n = N(r * .12); i < n; i++) fx('glow', x + rnd(-r, r) * .5, y + rnd(-r, r) * .3, { t: -rnd(.3), vy: rnd(-70, -25), vx: rnd(-20, 20), s: Math.min(r, 76) * .03, e: Math.min(r, 76) * .06, l: rnd(1.2, 2.4), a: .42, c: 0x5b4a62, d: 32 }); // fumée
    fx('glow', x, y, { s: r * .16, e: r * .12, l: .7, a: .5, c: 0xffa040, add: true, d: 36 });
  }
  if (big || L.post) { const o = waves.reduce((a, b) => b.f < a.f ? b : a); Object.assign(o, { x, y, r: 6, f: clamp(r * .13, 2, 13), v: 520 + r * 2 }); }
  if (w === 'ail') for (let i = 0, n = N(54); i < n; i++) { const a = rnd(6.283), q = rnd(110, 210); fx(i % 3 ? 'drop' : 'puff', x + Math.cos(a) * q, y + Math.sin(a) * q, { vx: -Math.cos(a) * q * 2.4, vy: -Math.sin(a) * q * 2.4, s: rnd(.4, .9), e: .1, l: .42, c: pick([0xffffff, 0xe3b8ff, 0xc28be8]), d: 35 }); } // tout est aspiré
  if (w === 'noix') for (let i = 0; i < 3; i++) fx('ring', x, y, { t: -i * .07, s: .1, e: 2.6 - i * .4, l: .45, a: .9, c: 0xffffff, d: 35 });
  if (big && WORDS[w] && !e.mute) word(pick(WORDS[w]), x, y - r - 26, w === 'artichaut' ? '#d9ff8a' : '#ffe25a', 26 + r * .16);
}
/** Un beau coup : grand mot, éclat et petite fanfare. On garde le meilleur pour l'écran de fin. */
function feat(t, x, y, n, by) {
  if (V.t - (G.featT || -9) < .5 && n <= (G.featN || 0)) return; G.featT = V.t; G.featN = n; Snd.feat(n); word(t, x, y - 74 * V.big, ['#ffffff', '#ffe25a', '#ffb03a', '#ff7ad0'][Math.min(3, n)], 34 + n * 6, 1.25);
  for (let i = 0, k = N(14 + n * 8); i < k; i++) { const a = i / k * 6.283; fx('drop', x, y, { vx: Math.cos(a) * (260 + n * 60), vy: Math.sin(a) * (260 + n * 60), dr: 3, s: .7, e: .1, l: .7, c: pick([0xffe25a, 0xffffff, 0xff7ad0]), d: 45 }); } fx('ring', x, y, { s: .3, e: 2.2 + n * .4, l: .5, a: .9, c: 0xffe25a, d: 45 });
  if (by >= 0 && (!G.best || n > G.best.n)) G.best = { n, t, by };
}
/** Bulle de parole au-dessus d'un légume, ou de son fantôme. */
function talk(i, t, life = 1.7) { const a = actors[i]; if (!a) return; if (!a.talk) a.talk = S.add.text(0, 0, '', { fontFamily: '"Lilita One", sans-serif', fontSize: '36px', color: INK }).setOrigin(.5).setDepth(49); a.talk.setText(t); a.tt = life; a.tl = life; }
const boast = ['Haha !', 'Et paf !', 'Trop facile !', 'Oups… pardon !', 'Bon appétit !'], whine = ['Aïe…', 'Tu vas voir !', 'Hé, doucement !', 'Même pas mal !'];
function splash(x, y, big) {
  kickSoup(x,big?17:8);
  Snd.splash(); const c = [hex(G.B.soup), hex(G.B.soupHi)];
  for (let i = 0, n = N(big ? 46 : 16); i < n; i++) { const a = -Math.PI / 2 + rnd(-.7, .7), q = rnd(140, big ? 620 : 330); fx('drop', x + rnd(-14, 14), y - 2, { vx: Math.cos(a) * q, vy: Math.sin(a) * q, g: 1100, s: rnd(.3, big ? 1.1 : .6), e: .15, l: rnd(.5, 1.1), c: pick(c), d: 42 }); }
  for (let i = 0; i < N(big ? 12 : 4); i++) fx('puff', x + rnd(-30, 30), y - 8, { vy: rnd(-110, -40), s: .4, e: 1.2, l: rnd(.6, 1.2), a: .6, vr: rnd(-2, 2), d: 43 });
}

// ---------- événements de la simulation ----------
const ouch = ['Aïe !', 'Ouille !', 'Ma pelure !', 'Hé !', 'Non mais !'];
function handle(e) {
  const a = actors[e.id];
  switch (e.t) {
    case 'carve': { const p = Art.E(e.x, e.y, e.r, e.r); crater(e.x - e.r, e.y - e.r, e.x + e.r, e.y + e.r, p, m => Art.E(e.x, e.y, e.r + m, e.r + m)); if (e.r < 20) fx('clod', e.x, e.y, { vx: rnd(-160, 160), vy: rnd(-260, -60), g: 900, s: rnd(.3, .6), l: .6, c: hex(G.B.dirtHi), vr: 9, d: 31 }); break; }
    case 'carveRect': { const q = m => { const p = new Path2D(); p.roundRect(e.x0 - m, e.y0 - m, e.x1 - e.x0 + 2 * m, e.y1 - e.y0 + 2 * m, 4 + m); return p; }; crater(e.x0, e.y0, e.x1, e.y1, q(0), q); break; }
    case 'crumb': G.holes.push([e.runs]); crumb(e.runs); fx('clod', e.runs[0][0], e.runs[0][1], { vy: -60, g: 900, s: .5, l: .7, c: hex(G.B.dirt), vr: 6, d: 31 }); break;
    case 'boom': { const by = e.owner, foes = e.hits.filter(i => i !== by); e.mute = foes.length > 1; boom(e); if (e.w === 'tonneau') { G.kegs++; if (G.kegs === 2) feat('RÉACTION EN CHAÎNE !', e.x, e.y, 2, by); }
      if (by < 0) break; const shooter = G.sim.chars[by], far = Math.hypot(shooter.x - e.x, shooter.y - e.y), v = foes.length === 1 && G.sim.chars[foes[0]];
      if (foes.length > 2) feat('TRIPLE TOUCHE !', e.x, e.y, 3, by); else if (foes.length > 1) feat('DOUBLE TOUCHE !', e.x, e.y, 2, by);
      else if (G.sim.elan) break; else if (v && e.air && WEAPONS[e.w].r > 45) feat('AU VOL !', e.x, e.y, 1, by); else if (v && far > 760) feat('TIR DU SIÈCLE !', e.x, e.y, 2, by); else if (v && WEAPONS[e.w].dmg > 38 && Math.hypot(v.x - e.x, v.y - 5 - e.y) < 44) feat('EN PLEINE POIRE !', e.x, e.y, 0, by);
      else if (!foes.length && e.hits.includes(by) && e.w !== 'tonneau') word('Auto-purée !', e.x, e.y - 70, '#ffffff', 26); break; }
    case 'jump': if (!e.ok) { word('Raté !', e.x, e.y - 50, '#ffffff', 24); break; }
      if (e.m === 'grappin') { Snd.rope(); a.sv = -4; break; } if (e.m === 'ressort') { Snd.spring(); word('BOING !', e.x, e.y - 60, '#9fe0ff', 28); fx('ressort', e.x, e.y + R, { s: .5, e: .9, vy: 60, g: 500, vr: 5, l: .8, d: 22 }); } else Snd.jump(); Voix.dit('hop', a.c.veg.id, .12); a.sv = -7; for (let i = 0; i < N(8); i++) fx('puff', e.x + rnd(-12, 12), e.y + R, { vx: rnd(-90, 90), vy: rnd(-30, 0), dr: 4, s: .2, e: .5, l: .4, a: .8, d: 20 }); break;
    case 'land': a.sv = clamp(e.v / 55, 2, 9); if (e.v > 260) { Snd.land(); for (let i = 0; i < N(8); i++) fx('puff', e.x, e.y, { vx: rnd(-130, 130), vy: rnd(-40, 0), dr: 5, s: .15, e: .45, l: .35, a: .8, d: 20 }); } break;
    case 'shoot': { Snd.shoot(); a.sv = 5; a.dir = e.v.x < 0 ? -1 : 1; const q = Math.atan2(e.v.y, e.v.x); for (let i = 0; i < N(9); i++) fx('puff', e.x + Math.cos(q) * 34, e.y + Math.sin(q) * 34, { vx: Math.cos(q + rnd(-.6, .6)) * rnd(60, 240), vy: Math.sin(q + rnd(-.6, .6)) * rnd(60, 240), dr: 5, s: .15, e: .5, l: .35, d: 24 }); break; }
    case 'pop': Snd.pop(); word('POP !', e.x, e.y - 30, '#ffe25a', 30); for (let i = 0; i < N(22); i++) { const q = rnd(6.283), z = rnd(60, 320); fx('puff', e.x, e.y, { vx: Math.cos(q) * z, vy: Math.sin(q) * z, dr: 4, s: .2, e: .6, l: .5, c: pick([0xffffff, 0xffe9a0]), d: 33 }); } break;
    case 'ring': ringBurst(e); break;
    case 'boing': { Snd.spring(); word('BOING !', e.x, e.y - 60, '#9fe0ff', 28); a.sv = -9; const o = props.get(G.sim.props[e.i]); if (o) o.sq = 1; Voix.dit('youpi', a.c.veg.id, .12); break; }
    case 'recharge':
      if(e.attack && e.gain && G.who[e.id]==='j')word('Attaque ! +'+e.gain+' ϟ',e.x,e.y-86,'#fff093',21);
      break;
    case 'chain':
      feat('CHAÎNE ×'+e.count,e.x,e.y-74,2,e.id);
      if(!calm)for(const side of [-1,1])fx('bolt35',e.x+side*35,e.y-16,{r:side*.8,vx:side*130,vy:-105,vr:side,s:.9,e:.35,l:.36,d:39});
      if(!calm)for(let i=0;i<6;i++)fx('spark35',e.x,e.y,{r:i*1.047,vx:260*Math.cos(i*1.047),vy:260*Math.sin(i*1.047),s:1.15,l:.45,d:39});
      break;
    case 'counter':
      Snd.feat(1);word(e.gain?'Contre ! +1 ϟ':'Contre !',e.x,e.y-86,'#75ffdb',26);hud();break;
    case 'combo':
      word(e.name+' !',e.x,e.y-86,'#ffec82',23);Snd.spring();break;
    case 'collapse':
      if(e.owner>=0)word('Fracture !',e.x,e.y-70,'#ffd75a',25);
      Snd.boom(54);
      if(!calm){
        S.cameras.main.shake(130,.004);
        for(let i=8;i<e.top.length;i+=L.rich?22:34){
          fx('chunk',e.x0+i,e.top[i]+11,{chunk:true,vx:rnd(-65,65),vy:rnd(-120,65),g:960,vr:rnd(-5,5),s:rnd(.76,1.1),l:1.65,d:31});
        }
        for(let i=0;i<e.top.length;i+=L.rich?7:13)fx('clod',e.x0+i,e.top[i]+10,{vx:rnd(-120,120),vy:rnd(-180,50),g:950,vr:rnd(-9,9),s:rnd(.5,1.3),l:.8,c:hex(G.B.dirt),d:19});
      }
      break;
    case 'parade': word('Paré !',e.x,e.y-70,'#9bffcc',23); Snd.spring(); break;
    case 'warp': for(const [x,y] of [[e.x,e.y],[e.x1,e.y1]]) fx('ring',x,y,{s:.1,e:1.4,l:.42,c:0xe389ff,d:42}); break;
    case 'freeze': Snd.freeze(); $('msg').textContent=''; G.flash = 1; for (const o of G.sim.chars) if (o.alive && !o.ground) fx('ring', o.x, o.y, { s: .2, e: 1.1, l: .4, c: 0xffffff, d: 45 }); break;
    case 'power': { const k = TEINTE[e.k], b = V.big; word(CARTES[e.k].name + ' !', e.x, e.y - 58, e.or ? '#ffe25a' : '#ffffff', e.or ? 34 : 25); a.sv = -8; Voix.dit(e.k === 'enclume' || e.k === 'geant' ? 'ha' : 'youpi', a.c.veg.id, .18); if (e.or) { Snd.feat(1); fx('ring', e.x, e.y, { s: .2, e: 1.6, l: .4, c: 0xffe25a, d: 45 }); }
      if (e.k === 'ressort') Snd.spring(); else if (e.k === 'geant') Snd.tone(140, 420, .35, 'square', .1); else if (e.k === 'aimant') Snd.tone(520, 180, .5, 'sawtooth', .07); else if (e.k === 'ballon') Snd.tone(300, 760, .3, 'sine', .2); else if (e.k === 'fusee') Snd.whoosh(); else if (e.k !== 'bombe') Snd.shoot(); if (e.k === 'fusee' && e.or) Snd.noise(.5, 900, .3, 400);
      for (let i = 0; i < N(16); i++) { const q = CARTES[e.k].direct||CARTES[e.k].inertia ? rnd(6.283) : Math.atan2(-e.u.y, -e.u.x) + rnd(-.7, .7), z = rnd(80, 380); fx('puff', e.x, e.y, { vx: Math.cos(q) * z, vy: Math.sin(q) * z, dr: 4, s: .25, e: .7, l: .5, c: pick([k, 0xffffff]), d: 20 }); } break; }
    case 'swap': { Snd.pop(); Snd.tone(700, 260, .16, 'sine', .2); word('Hop, à ma place !', e.x1, e.y1 - 84, '#9fe0ff', 26); for (const [x, y] of [[e.x, e.y], [e.x1, e.y1]]) { fx('ring', x, y, { s: 1.2, e: .1, l: .35, c: 0x9fe0ff, d: 45 }); for (let i = 0; i < N(12); i++) { const q = rnd(6.283), z = rnd(60, 260); fx('puff', x, y, { vx: Math.cos(q) * z, vy: Math.sin(q) * z, dr: 4, s: .2, e: .6, l: .4, c: pick([0x9fe0ff, 0xffffff]), d: 35 }); } } for (const id of [e.by, e.to]) { const o = G.sim.chars[id]; o.px = o.x; o.py = o.y; } break; }
    case 'smash': { const f = clamp(e.v / 1200, .15, 1.2); G.stop=calm?0:Math.max(G.stop||0,f>.48?.06:.018);
      if(!calm && f<=.48)for(const vx of [-135,0,135])fx('spark35',e.x,e.y-8,{vx,vy:-175,g:600,vr:vx*.05,s:.57,e:.08,l:.38,d:36});
      Snd.boom(18 + f * 50); if (!calm) S.cameras.main.shake(90 + f * 160, .003 + f * .008); if (phone && f > .4) try { navigator.vibrate && navigator.vibrate(12 + f * 30); } catch (_) { /* sans vibreur */ }
      fx('ring', e.x, e.y, { s: .15, e: .7 + f * 1.3, l: .3, c: 0xffffff, d: 36 }); fx('glow', e.x, e.y, { s: 1.5 + f * 3, e: .4, l: .22, c: 0xfff0a0, add: true, d: 36 }); for (let i = 0, n = N(8 + f * 22); i < n; i++) { const q = rnd(6.283), z = rnd(120, 300 + f * 420); fx(i % 3 ? 'drop' : 'puff', e.x, e.y, { vx: Math.cos(q) * z, vy: Math.sin(q) * z, g: i % 3 ? 700 : 0, dr: 2, s: rnd(.3, .8), e: .1, l: rnd(.35, .7), c: pick([hex(G.sim.chars[e.by].veg.col), hex(G.sim.chars[e.to].veg.col), 0xffffff]), d: 35 }); }
      actors[e.by].sv = 8; actors[e.to].sv = -8; if (e.big) word('ÉCRASÉ !', e.x, e.y - 50, '#ffe25a', 28); else if (f > .85) feat('CARTON !', e.x, e.y, 1, e.by); else if (f > .4) word(pick(['SBAM !', 'POC !', 'BIM !']), e.x, e.y - 46, '#ffffff', 26); break; }
    case 'meteors': Snd.whoosh(); word('Météorites !', V.x + V.w / 2, V.y + V.h * .28, '#ffb03a', 34); break;
    case 'haunt': a.gx = e.x; talk(e.id, 'Bouh !', 1); Voix.dit('bouh', a.c.veg.id, .2); break;
    case 'bounce': case 'thud': Snd.bounce(); break;
    case 'bump': Snd.bounce(); word('Pousse-toi !', e.x, e.y - 50, '#ffffff', 20, .5); break;
    case 'clash': word('Collision !', e.x, e.y - 60, '#ffffff', 24); break;
    case 'dig': Snd.noise(.45, 500, .3, 300); break;
    case 'shatter': {
      const d=e.x===0?1:-1;
      Snd.noise(.17,1600,.18,350);
      for(let i=0;i<N(14);i++)fx('drop',e.x,e.y+rnd(-.5,.5)*e.h,{
        vx:d*rnd(35,240),vy:rnd(-230,80),g:780,l:rnd(.28,.65),s:rnd(.34,.8),e:.06,
        c:pick([0x4eefff,0xffffff,0xffcb43]),d:36});
      word('CRAC !',e.x+d*62,e.y-16,'#ffe273',22,.68);
      break;
    }
    case 'rail':
      if(G.who[e.id]==='j')Snd.bounce();
      fx('ring',e.x,e.y,{s:.16,e:1.02,l:.28,c:0x91ffff,d:35});
      break;
    case 'rescue':
      Snd.rope();hud();kickSoup(e.x,12);
      if(!calm)for(const r of [0,1,2])fx('ring',e.x,V.soup-8-r*9,{d:44,s:.26,e:1.04-r*.2,t:-r*.085,l:.38,c:0xfffddc});

      word('Grappin de secours !',e.x,e.y-74,'#70ffe1',25,1.1);
      break;
    case 'splash': splash(e.x, e.y, e.big); if (e.id !== undefined) word('Chaud !', e.x, e.y - 90, '#ffd05a', 28); break;
    case 'hurt':
      if(G.sim.elan && Elan.cooking(a.c.damage)!==a.cook){
        a.cook=Elan.cooking(a.c.damage);
        if(a.cook>0) word(cookingLabels[a.cook]+' !',e.x,e.y-110,heat[a.cook],26);
      }
      a.hurt = .48; Snd.ouch(); if (V.t - (G.cry || 0) > .16) { G.cry = V.t; Voix.dit(e.n > 25 ? 'aie' : 'oh', a.c.veg.id, .22); } word(G.sim.elan?'+'+e.n+'%':'-'+e.n, e.x, e.y - 48, '#ff6b5e', 20 + Math.min(18, e.n * .4)); if (e.n > 25 && rnd() < .4) word(pick(ouch), e.x, e.y + 44, '#ffffff', 19); hud(); break;
    case 'die': {
      if(e.chain)feat('K.O. EN CHAÎNE !',e.x,e.y-108,3,e.by);
      if(G.sim.elan && !calm && G.fin?.id===e.id){
        G.flash=.65;
        for(const col of [0xffffff,hex(a.c.veg.col)])fx('ring',e.x,e.y-16,{s:.1,e:col===0xffffff?2.1:1.55,l:.48,c:col,d:44});
      }
      if(G.who[e.id]==='j')G.fellAt=V.t; if (e.how !== 'soup' && !G.fin) G.slow = .45; hud(); const d = G.sim.chars[e.id], v = d.veg; a.gx = clamp(e.x, 60, G.sim.W - 60); Voix.dit('chute', v.id, .26);
      G.dead.push(V.t);
      if(!calm && G.dead.length>1 && V.t-G.dead[G.dead.length-2]<2.2){
        for(let j=0;j<12;j++){
          const a=j*Math.PI/6,dx=Math.sin(a),dy=-Math.cos(a);
          fx(j%2?'bolt35':'spark35',e.x+dx*43,e.y-72+dy*43,{vx:dx*225,vy:dy*225,r:a,s:1,e:.22,l:.52,d:43});
        }
      }
      if (G.dead.length > 1 && V.t - G.dead[G.dead.length - 2] < 2.2) feat(G.dead.length > 2 ? 'TRIPLE K.O. !' : 'DOUBLE K.O. !', e.x, e.y - 40, 3, e.by); else if (e.how === 'soup' && e.by >= 0 && e.by !== e.id) feat('BON BAIN !', e.x, e.y - 40, 1, e.by);
      if (e.by >= 0 && e.by !== e.id && G.who[e.by] === 'bot') setTimeout(() => talk(e.by, pick(boast)), 500); say(e.how === 'soup' ? `${called(d)} finit dans la soupe !` : `${called(d)} est en purée !`, 1500); for (let i = 0; i < N(30); i++) { const q = rnd(6.283), z = rnd(100, 520); fx('drop', e.x, e.y, { vx: Math.cos(q) * z, vy: Math.sin(q) * z - 200, g: 900, s: rnd(.4, 1), e: .2, l: rnd(.7, 1.3), c: hex(v.col), d: 31 }); } break; }
    case 'beat': if (!G.sim.elan && (G.game && !G.sim.fast || e.n === 2)) say(e.n === 1 ? '1er temps' : '2e temps', 700); break;
    case 'warn': say('Attention, la soupe va monter !', 1400); break;
    case 'steal':
      hud();
      if(!e.gain){word('Aucune énergie',a.c.x,a.c.y-64,'#fff6b8',20);break;}
      word('−'+e.gain+' ϟ',e.x,e.y-64,'#ffd957',23);
      word('+'+e.gain+' ϟ',a.c.x,a.c.y-64,'#70ffff',23);break;
    case 'pick': Snd.pick();
      if(G.sim.elan){
        const label=e.armed?'Grappin prêt !':e.card?(e.kind==='or'?dore(e.card):CARTES[e.card].name+' !'):e.gain?'+'+e.gain+' énergie'+(e.gain>1?'s':''):'Énergie max';
        word(label,e.x,e.y-65,Elan.LOOT[e.kind].color,24,1.3);
        fx('glow',e.x,e.y,{s:2,e:.3,l:.45,c:hex(Elan.LOOT[e.kind].color),add:true,d:36});
        hud();break;
      }
      if(e.armed && G.who[e.id]==='j')word('Grappin prêt !',e.x,e.y-136,'#70ffe1',25,1.25);
       if (e.kind !== 'or') word(e.kind === 'soin' ? '+35 PV' : '+1 ' + (WEAPONS[e.kind] || MOVES[e.kind]).name, e.x, e.y - 40, '#b9ff6b', 24); fx('glow', e.x, e.y, { s: 2, e: .3, l: .4, c: 0xb9ff6b, add: true, d: 36 }); hud(); break;
    case 'cool': word('−'+e.gain+'%',e.x,e.y-60,'#8df3ff',23); fx('ring',e.x,e.y,{s:.9,e:.2,l:.35,c:0x9df6ff,d:42}); hud(); break;
    case 'gild':
      fx('glow',e.x,e.y,{s:2.4,e:.3,l:.5,c:0xffe25a,add:true,d:36});
      if(G.who[e.id]==='j'){Snd.feat(1);word(dore(e.k)+' !',e.x,e.y-104,'#ffe25a',28,1.4);}else word('Carte dorée',e.x,e.y-96,'#ffe25a',19);
      break;
    case 'duel': suddenDeath(e.ids); break;
    case 'rise': say('La soupe monte !', 1200); break;
  }
}

/** Personne n'a survécu : nouvelle île, et les derniers tombés rejouent. */
function suddenDeath(ids){
  ripples.length=0;
  G.holes=[];G.dead=[];buildTerrain();applyPost();V.soup=G.sim.soup;G.snapView=true;if(ids.some(i=>G.who[i]==='j'))G.fellAt=undefined;
  for(const i of ids){const a=actors[i];a.cook=Elan.cooking(a.c.damage);a.fx=a.gy=undefined;fx('ring',a.c.x,a.c.y,{s:.2,e:1.5,l:.5,c:0xffe25a,d:45});}
  Snd.fatal();hud();
  G.duelSay=ids.some(i=>G.who[i]==='j')?'Tu es encore en jeu ! 150 % · '+(G.sim.duelEnd-G.sim.duelStart===1?'dernier tour':'2 tours maxi'):'Les derniers tombés se départagent';
  say('Mort subite !',2600,G.duelSay);
}
// ---------- solo : la fin sans toi, en très accéléré ----------
const solo=()=>G.humans===1 && !G.net && !G.tuto;
/** Vrai dès que le seul joueur est éliminé, une fois sa chute montrée. */
const rush=()=>solo() && G.sim && !['menu','over','intro'].includes(G.mode) && G.fellAt!==undefined && V.t-G.fellAt>.9 && !G.sim.chars[G.who.indexOf('j')].alive;
/** Temps de calcul par image. Un appareil lent en reçoit plus, pour que l'attente reste courte partout. */
const rushTime=()=>V.t-G.rushAt>2.5?40:clamp(G.dt*650,11,40);
const RUSHED=new Set(['carve','carveRect','crumb','duel']);
/** Une tranche de la fin accélérée : règles seules, sans bruit ni effets. */
function hurry(){
  const sim=G.sim,end=performance.now()+rushTime();
  G.stop=G.slow=0;G.fin=null;
  while(G.mode==='resolve' && sim===G.sim && performance.now()<end){
    for(let k=0;k<6;k++){
      sim.step();const ev=sim.events;sim.events=[];
      for(const e of ev)if(RUSHED.has(e.t))handle(e);
      if(sim.phase==='plan' || sim.phase==='over'){endRound();break;}
      if(sim.phase==='freeze'){frozen();break;}
    }
  }
  for(const o of [...sim.chars,...sim.projs,...sim.crates,...sim.props])o.px=o.py=undefined;
  hud();
}

// ---------- image par image ----------
const ripples=[];
let steamAt=0;
function kickSoup(x,size){
  if(calm || !size)return;
  if(ripples.length>=6)ripples.shift();
  ripples.push({x,size,time:V.t});
}
function wave(x,k){
  let y=Math.sin(x*.021+V.t*1.7+k)*4+Math.sin(x*.047-V.t*2.3+k*2)*2.2;
  for(const w of ripples){
    const t=V.t-w.time,d=(Math.abs(x-w.x)-360*t)/27;
    if(Math.abs(d)<4)y-=w.size*(1-t/1.2)*Math.cos(d*1.9)/(1+d*d);
  }
  return clamp(y,-19,12);
}
function drawSoup() {
  while(ripples.length && V.t-ripples[0].time>1.2)ripples.shift();
  const g = gSoup, B = G.B, s = V.w / (L.hi ? 170 : L.rich ? 84 : 48), x0 = V.x - 20, x1 = V.x + V.w + 20, bot = V.y + V.h + 30; g.clear();
  for (const [dy, col, k] of [[-9, B.soupLo, 2], [0, B.soup, 0]]) { // bandes de triangles : bien moins cher qu'un grand polygone à découper
    g.fillStyle(hex(col), 1); let y = V.soup + dy + wave(x0, k);
    if(S.game.renderer.type===Phaser.CANVAS){
      g.beginPath().moveTo(x0,bot).lineTo(x0,y);
      for(let x=x0+s;x<=x1;x+=s)g.lineTo(x,V.soup+dy+wave(x,k));
      g.lineTo(x1,V.soup+dy+wave(x1,k)).lineTo(x1,bot).closePath().fillPath();
      continue;
    }
    for (let x = x0; x < x1; x += s) { const n = x + s, q = V.soup + dy + wave(n, k); g.fillTriangle(x, y, n, q, x, bot).fillTriangle(n, q, n, bot, x, bot); y = q; }
  }
  const a = hex(B.soup), b = hex(B.soupLo), y = V.soup + 14; if(S.game.renderer.type===Phaser.WEBGL) g.fillGradientStyle(a,a,b,b,1).fillRect(x0,y,x1-x0,150);
  else for(let j=0;j<32;j++){
    const t=(j+1)/32, blend=i=>Math.round(((a>>i)&255)*(1-t)+((b>>i)&255)*t);
    g.fillStyle(blend(16)<<16|blend(8)<<8|blend(0),1).fillRect(x0,y+j*4.68,x1-x0,7);
  }
  for(let j=0;j<(L.rich?25:10);j++) {
    const x=x0+(x1-x0)*((j*.618+V.t*.009)%1), t=(j*.32+V.t*.48)%1;
    g.lineStyle(2,hex(B.soupHi),.65*(1-t)).strokeEllipse(x,V.soup+9+Math.sin(j)*4,4+24*t,3+9*t);
  }
  g.fillStyle(b, 1); g.fillRect(x0, y + 149, x1 - x0, Math.max(1, bot - y - 149));
  for (const [dy, w, col, al, k] of [[0, 5, B.soupHi, 1, 0], [15, 3, B.soupHi, .45, 1.2]]) { g.lineStyle(w, hex(col), al); g.beginPath(); for (let x = x0; x <= x1; x += s) { const q = V.soup + dy + wave(x, k); x === x0 ? g.moveTo(x, q) : g.lineTo(x, q); } g.strokePath(); }
  if(!calm && V.t>=steamAt && !G.paused){
    steamAt=V.t+(L.rich?.19:.45);
    fx('puff',rnd(x0,x1),V.soup-5,{vx:rnd(-15,15),vy:-53,vr:.65,s:.19,e:1.25,a:.18,l:1.45,d:42,c:0xfff6de});
  }
  for(let j=0;j<(L.rich?16:8);j++){
    const x=x0+(x1-x0)*((.317+.618*j)%1),t=(.37*j+(calm?0:V.t)*(.45+.06*(j%4)))%1;
    const h=V.soup+wave(x,0)+5,r=(5+j%6)*Math.min(1,t*1.6);
    if(t<.78){
      g.fillStyle(b,.85).fillCircle(x,h-r*.6,r+1.3);
      g.fillStyle(hex(B.soupHi),.9).fillCircle(x,h-r*.75,r);
      g.fillStyle(a,.88).fillCircle(x+r*.16,h-r*.56,.82*r);
      g.fillStyle(0xfffbe6,.96).fillCircle(x-r*.32,h-r*1.13,r*.26);
    }else{
      const u=(t-.78)/.22;
      g.lineStyle(2,hex(B.soupHi),1-u).strokeEllipse(x,h,(2+3*u)*r,(.8+u)*r);
      for(const i of [-1,1])g.fillStyle(0xfff4bd,1-u).fillCircle(x+i*r*(.4+u),h-r*(1+3*u),2.3*(1-u));
    }
  }
  for (const f of floats) { f.im.setPosition(f.x, V.soup + (f.deep || 5 + wave(f.x, 0)) + (f.deep ? 4 : 1) * Math.sin(V.t * 1.3 + f.p) * 2).setRotation(Math.sin(V.t + f.p) * .35).setScale(f.s / K); }
}
/** Corde du grappin, de la main jusqu'à l'accroche. t = part déjà déroulée. */
function rope(g, x, y, h, t = 1) {
  const x1 = x + (h.x - x) * t, y1 = y + (h.y - y) * t; g.lineStyle(7, hex(INK), 1).lineBetween(x, y, x1, y1); g.lineStyle(3.5, 0xe2ac62, 1).lineBetween(x, y, x1, y1);
  g.fillStyle(hex(INK), 1).fillCircle(x1, y1, 9); g.fillStyle(0xc3cede, 1).fillCircle(x1, y1, 5.5);
}
const mixTint = c => { const m = v => v + (255 - v) * .55 | 0; return m(c >> 16) << 16 | m(c >> 8 & 255) << 8 | m(c & 255); };
const mix = (o, k) => o['p' + k] === undefined ? o[k] : o['p' + k] + (o[k] - o['p' + k]) * G.al;
// Un pictogramme propre à chaque arène, visible même sans les couleurs.
const RINGS={
  potager:{name:'Rosée',note:'Enlève jusqu’à 18 points de dégâts. À 0 %, tu gagnes un bouclier.',hint:'−18 % de dégâts',light:0x68ffbe,dark:0x087d69},
  banquise:{name:'Bourrasque',note:'Le vent te propulse dans le sens des flèches.',hint:'Accélération',light:0x83edff,dark:0x1362c6},
  volcan:{name:'Geyser',note:'Le jet te relance vers le haut et ralentit ta course horizontale.',hint:'Propulsion verticale',light:0xffcf48,dark:0xd33818},
  lune:{name:'Trou de ver',note:'Entre dans un anneau pour ressortir par l’autre avec la même vitesse.',hint:'Téléportation',light:0xdba0ff,dark:0x6432c8},
  bonbons:{name:'Dragée',note:'Récupère 1 énergie, jusqu’à 6.',hint:'+1 énergie',light:0xff9adc,dark:0xc53583}
};
function ringEffect(kind,c,r){
  if(kind==='potager' && c.damage===0)return 'Bouclier';
  if(kind==='banquise')return r.dir<0?'Vers la gauche':'Vers la droite';
  if(kind==='bonbons' && c.energy===Elan.MAX_ENERGY)return 'Énergie max';
  return RINGS[kind].hint;
}
function drawRings(g){
  const sim=G.sim,kind=sim.arenaKind,style=RINGS[kind];
  if(!style || !sim.rings.length)return;
  const time=calm?0:V.t,plan=G.mode==='plan'?G.plan:null;
  const chosen=plan?.beat===1 && plan.path?.contact>Math.ceil(sim.gel/DT)?undefined:plan?.path?.ring;
  const spent=plan && sim.chars[G.cur]?.ring>=0;
  const ink=0x291937,white=0xfff9df;
  for(let i=0;i<sim.rings.length;i++){
    const r=sim.rings[i],{x,y}=r,on=i===chosen;
    if(sim.chars.some(c=>c.alive && Math.hypot(c.x-x,c.y-y)<38*V.big+30/V.z)){
      g.lineStyle(2/V.z,style.light,.55).strokeCircle(x,y,30/V.z);
      continue;
    }
    const a=spent ? .38 : 1,z=clamp(1/V.z,.78,1.58),t=time*2+i*Math.PI;
    const {light,dark}=style;
    const line=(w,col,x1,y1,x2,y2)=>g.lineStyle(w*z,col,a).lineBetween(x+x1*z,y+y1*z,x+x2*z,y+y2*z);
    const disc=(col,dx,dy,k)=>g.fillStyle(col,a).fillCircle(x+dx*z,y+dy*z,k*z);
    const tri=(col,x1,y1,x2,y2,x3,y3)=>g.fillStyle(col,a).fillTriangle(x+x1*z,y+y1*z,x+x2*z,y+y2*z,x+x3*z,y+y3*z);
    const rad=30*z;
    g.fillStyle(light,.16*a).fillCircle(x,y,rad*1.25);
    g.lineStyle((on?5:3)*z,on?white:light,a*.65).strokeCircle(x,y,rad+(on?6:2)*z);
    disc(ink,0,2,27);disc(white,0,0,24);disc(light,0,0,22);disc(dark,0,1,18);
    g.fillStyle(ink,.3*a).fillCircle(x,y+3*z,15*z);
    if(kind==='potager'){
      tri(white,-10,2,0,-15,10,2);disc(white,0,4,10);
      line(4,dark,-6,4,6,4);line(4,dark,0,-2,0,10);
    }else if(kind==='volcan'||kind==='banquise'){
      for(const h of [-6,5]){
        const d=h+2*Math.sin(t*2),col=h===5?white:light;
        for(const m of [-1,1]){
          if(kind==='volcan')line(5,col,0,-d-4,m*10,-d+3);
          else line(5,col,r.dir*(d+4),0,r.dir*(d-3),m*10);
        }
      }
    }else if(kind==='bonbons'){
      for(const m of [-1,1])tri(light,m*6,0,m*14,-8,m*14,8);
      disc(white,0,0,9);disc(0xffc326,0,0,7);disc(white,-2,-3,2.4);
    }else{
      disc(ink,0,0,13);
      for(let j=0;j<3;j++){
        const angle=t+j*2.0944;
        for(let l=0;l<6;l++){
          const d=6+l*1.55,u=angle+l*.22;
          disc(l<2?white:light,Math.cos(u)*d,Math.sin(u)*d,2.4-l*.23);
        }
      }
    }
    for(let j=0;j<3;j++){
      const u=t+j*2.0944,m=on?36:31;
      disc(j===0?white:light,Math.cos(u)*m,Math.sin(u)*m,3);
    }
    if(on || (kind==='lune' && chosen!==undefined)){
      g.lineStyle(2*z,white,.85).strokeCircle(x,y,(39+Math.cos(t*3)*3)*z);
    }
  }
}
function ringBurst(e){
  const style=RINGS[e.kind],c=G.sim.chars[e.id];
  if(e.kind==='potager'){actors[e.id].cook=Elan.cooking(c.damage);hud();}
  const label=e.kind==='potager'?(e.gain?'−'+e.gain+'%':'Bouclier !'):style.name+' !';
  if(G.who[e.id]==='j'){
    if(e.kind==='volcan')Snd.spring();
    else if(e.kind!=='bonbons')Snd.tone(330,910,.23,'sine',.13);
  }
  word(e.kind==='bonbons'?(e.gain?'+1 énergie':'Énergie max'):label,e.x,e.y-50,'#fff5b5',26);
  for(const r of e.kind==='lune'?[e,c]:[e]){
    fx('ring',r.x,r.y,{s:.35,e:1.75,l:.38,c:style.light,d:37});
    if(!calm)for(let j=0;j<(L.hi?12:6);j++){
      const a=j*2.4;
      fx('glow',r.x,r.y,{vx:Math.cos(a)*150,vy:Math.sin(a)*150,s:.52,e:.06,l:.42,c:style.light,d:37});
    }
  }
}
function ringAssist(index){
  const p=G.plan,c=G.sim.chars[G.cur],sim=G.sim;
  if(G.mode!=='plan'||G.paused||!p.elan||p.beat!==1||hold)return;
  const routes=sim.routes[G.cur];
  const i=index??routes.findIndex(Boolean), v=routes[i];
  Snd.tap();
  if(p.assist===i){
    pull(0,0); $('hint').textContent=launchHint();return;
  }
  if(!v){pull(0,0); $('hint').textContent='Anneau hors de portée';return;}
  pull(v.x*PULL/sim.vMax,v.y*PULL/sim.vMax);
  p.assist=i;
  $('hold').textContent='Partir';
  $('discard').textContent='Annuler';
  $('discard').classList.add('active');
  $('hint').textContent=fallsBeforeChoice(p)?waterRisk(c):ringEffect(sim.arenaKind,c,sim.rings[i])+' · Confirme avec Partir';
}

// Géométrie partagée avec les collisions. Le tracé orange annonce une casse pendant la visée.
function drawRails(g){
  const sim=G.sim;
  if(G.mode==='menu')return;
  const z=clamp(1/V.z,.78,1.8);
  const plan=G.mode==='plan' && !G.paused && G.plan;
  const path=plan?.path;
  const planned=path && (plan.beat===2 || path.firstBreak<=Math.ceil(sim.gel/DT)) ? path.breaks : 0;
  for(const p of sim.railParts){
    const {x,top}=p,bottom=sim.railEnd(p),d=x===0?1:-1;
    if((sim.brokenRails&p.bit)||bottom<=top||x<V.x-30||x>V.x+V.w+30)continue;
    const warning=planned&p.bit;
    g.lineStyle(10*z,0x211c42,.9).lineBetween(x,top,x,bottom);
    g.lineStyle(6*z,warning?0xff653b:0x23aecc,1).lineBetween(x,top,x,bottom);
    g.lineStyle(2*z,warning?0xffda73:0xbaffff,1).lineBetween(x+2*d*z,top,x+2*d*z,bottom);
    const y=(top+bottom)/2;
    if(bottom-top>28*z){
      for(const [w,col] of [[6,0x211c42],[3,warning?0xffcf56:0xbbffff]]){
        g.lineStyle(w*z,col,1);
        for(const m of [-1,1])g.lineBetween(x,y+7*m*z,x+8*d*z,y);
      }
    }
    for(const ty of [top,bottom]){
      g.fillStyle(0x211c42,1).fillCircle(x,ty,6*z);
      g.fillStyle(warning?0xff653b:0xffcb43,1).fillCircle(x,ty,3.8*z);
    }
  }
}
function safetyBadge(g,x,y,z){
  g.fillStyle(0x211c42,1).fillCircle(x,y,12*z);
  g.fillStyle(0x68ffdc,1).fillCircle(x,y,10*z);
  g.lineStyle(2.5*z,0x211c42,1).lineBetween(x,y-6*z,x,y+2*z);
  g.beginPath();g.arc(x-3*z,y+2*z,3*z,0,Math.PI);g.strokePath();
  g.lineStyle(2*z,0x211c42,1).strokeCircle(x,y-5*z,2*z);
}

function drawFault(g,f){
  if(!f)return;
  const pulse=calm ? .7 : .65+.25*Math.cos(5*V.t), z=1/V.z;
  for(let i=0;i<f.top.length;i+=6){
    const x=f.x0+i, y=f.top[i];
    if(!G.sim.solid(x,y+5))continue;
    g.fillStyle(0xff4821,pulse*.46).fillRect(x,y,6,f.bot[i]-y);
    g.fillStyle(0xffda49,pulse).fillRect(x,y-2*z,6,4*z);
    if(i%36===12){
      const h=f.bot[i]-y;
      for(const [w,col] of [[5,0x62142c],[2,0xffcb65]]){
        g.lineStyle(w*z,col,1).beginPath().moveTo(x,y).lineTo(x+8,y+h*.34)
          .lineTo(x-3,y+h*.49).lineTo(x+6,y+h*.88).strokePath();
      }
    }
  }
}
function streak(a,x,y){
  const c=a.c, speed=Math.hypot(c.vx,c.vy);
  if(calm || G.mode!=='resolve' || c.ground || speed<470 || c.fly){a.tail=null;return;}
  const t=a.tail??=[], last=t[t.length-1];
  if(last && Math.hypot(last.x-x,last.y-y)>90)t.length=0;
  if(!last || !t.length || Math.hypot(last.x-x,last.y-y)>2)t.push({x,y});
  if(t.length>(L.rich?9:5))t.shift();
  if(c.damage>=80){
    const dx=c.vx/speed,dy=c.vy/speed;
    for(const side of [-1,1]){
      const d=side*20*V.big,len=clamp(speed*.105,59,135);
      gBar.lineStyle(3*V.big,side>0?0xff492b:0xffeee0,.88).lineBetween(x-dy*d-dx*14,y+dx*d-dy*14,x-dy*d-dx*len,y+dx*d-dy*len);
    }
  }
  const col=c.damage>=80?0xff532d:hex(c.veg.col);
  for(let i=1;i<t.length;i++){
    const u=i/t.length, p=t[i-1], q=t[i];
    if(Math.hypot(x-p.x,y-p.y)<24)continue;
    gBar.lineStyle((7+17*u)*V.big,col,.73*u).lineBetween(p.x,p.y,q.x,q.y);
    gBar.lineStyle((2+6*u)*V.big,0xfff8b4,.95*u).lineBetween(p.x,p.y,q.x,q.y);
  }
}
function drawActors(dt) {
  gBar.clear(); gTalk.clear(); drawRails(gBar);
  if(G.sim.elan){
    for(const l of G.sim.links)netLine(gBar,l);
    drawFault(gBar,G.sim.fracture);
    drawRings(gBar);
    const hole=G.sim.vortex;
    if(hole){
      gBar.fillStyle(0x291537,.85).fillCircle(hole.x,hole.y,38);
      for(let j=0;j<3;j++){
        const a=V.t*7+j*2.094;
        gBar.lineStyle(7,0xdd98ff,.85).beginPath().arc(hole.x,hole.y,45+12*j,a,a+3).strokePath();
      }
    }
    if(G.sim.reverse>0)for(let x=50;x<G.sim.W;x+=98){
      const y=(V.t*250+x)%G.sim.H;
      gBar.fillStyle(0xd38aff,.7).fillTriangle(x,y-20,x-12,y,x+12,y);
    }
    for(const ice of G.sim.ices) iceBar(gBar,ice,1);
    for(const g of G.sim.gates) for(const [x,y] of [[g.x,g.y],[g.x1,g.y1]]) portal(gBar,x,y);
  }
  for (const a of actors) { // fantômes des éliminés, et bulles
    const c = a.c, on = !c.alive && G.mode !== 'menu', b = V.big, me = G.mode === 'plan' && G.cur === c.id; a.gh.visible = on; let x = c.x, y = c.y - 74 * b;
    if (on) { const tx = me && G.plan.at ? G.plan.at.x : a.gx; a.gy = a.gy || c.y; a.fx = (a.fx ?? c.x) + (tx - (a.fx ?? c.x)) * Math.min(1, dt * 5); a.gy += (Math.max(V.y + (V.r.y + 34) / V.z, -10) + Math.sin(V.t * 2 + a.p) * 7 - a.gy) * Math.min(1, dt * 2.2); x = a.fx; y = a.gy + 46 * b; a.gh.setPosition(x, a.gy).setScale((me ? .72 : .56) * b / K).setAlpha(me ? .95 : .68).setTint(mixTint(hex(c.veg.col))).setRotation(Math.sin(V.t * 1.7 + a.p) * .12); }
    if (!a.talk) continue; a.tt -= dt; const t = a.talk; t.visible = a.tt > 0; if (a.tt <= 0) continue; const u = Math.min(1, (a.tl - a.tt) * 8, a.tt * 6), z = .5 * Math.max(b, .55 / V.z) * u, w = t.width * z / 2 + 11 * z * 2, h = 26 * z * 1.25, yy = on ? y + 10 : y - h; x = clamp(x, V.x + w + 6, V.x + V.w - w - 6);
    t.setPosition(x, yy).setScale(z); const k = on ? -1 : 1; gTalk.fillStyle(hex(INK), 1).fillRoundedRect(x - w - 4, yy - h - 4, 2 * w + 8, 2 * h + 8, h * .8).fillTriangle(x - 13, yy + k * h * .8, x + 13, yy + k * h * .8, x, yy + k * (h + 19)); gTalk.fillStyle(0xffffff, 1).fillRoundedRect(x - w, yy - h, 2 * w, 2 * h, h * .7).fillTriangle(x - 8, yy + k * h * .8, x + 8, yy + k * h * .8, x, yy + k * (h + 11));
  }
  for (const a of actors) {
    const c = a.c, on = c.alive; if(a.tag)a.tag.visible=false; a.im.visible = a.sh.visible = on; a.wp.visible = a.kt.visible = false; if (a.nm) a.nm.visible = on; if (!on) continue;
    const x = mix(c, 'x'), y = mix(c, 'y'), air = !c.ground, won = G.mode === 'over' && G.sim.winner === c.id, b = V.big, foot = y + R;
    for (let q = dt; q > 0; q -= .012) { const h = Math.min(q, .012); a.sv += (-a.sq * 260 - a.sv * 13) * h; a.sq = clamp(a.sq + a.sv * h, -.25, .3); } a.hurt -= dt; a.blink -= dt; if (a.blink < -.12) a.blink = rnd(2, 5);
    if (air && Math.abs(c.vx) > 30 && G.mode === 'resolve') a.dir = c.vx < 0 ? -1 : 1;
    const aiming=G.mode==='plan' && G.cur===c.id && G.plan?.path;
    const charge=aiming && G.plan.beat===1;
    if(aiming){
      const target=G.plan.vise?.foes[0];
      const dx=target?target.x-x:G.plan.dx;
      if(Math.abs(dx)>.01)a.dir=Math.sign(dx);
    }
    const flail=air && !calm && G.mode==='resolve' && Math.sin(V.t*23+a.p)>0;
    const f = won ? 'win' : a.hurt > 0 || c.dying ? 'hurt' : charge?'charge':air && c.vy>0 && c.y>G.sim.soup-125?'panic':air ? flail?'flap':'air' : G.mode === 'menu' && c.id === 1 ? 'win' : a.blink < 0 ? 'blink' : 'idle'; if (f !== a.frame) { a.frame = f; a.im.setFrame('p' + c.id + f); }
    const cook=c.hand?Elan.cooking(c.damage):0;
    const personality={patate:3,piment:6,champignon:4.7,brocoli:5.8,avocat:2,radis:4,chou:2.7,aubergine:2.2}[c.veg.id];
    const br = Math.sin(V.t * personality + a.p) * (calm?.01:.032), hop = won || G.mode === 'menu' || (!calm && !air && c.veg.id==='champignon') ? Math.abs(Math.sin(V.t * (won ? 4+personality*.6 : 2.2) + a.p)) * (won ? 26 : 5) : 0, z = .56 * (a.big += ((c.big || 1) - a.big) * Math.min(1, dt * 14)) * b / K;
    a.rot += ((air ? clamp(c.vx * .0011, -.6, .6) : 0) - a.rot) * Math.min(1, dt * 12);
    a.im.setTint([0xffffff,0xffedc4,0xffb892,0xff7769][cook]);
    if(!calm && cook>=2 && (a.steam=(a.steam||0)-dt)<=0){a.steam=cook===3?.16:.36;fx('puff',x+18*b,y-35*b,{vx:rnd(-12,12),vy:-65,s:.18*b,e:.5*b,l:.7,c:0xfff9df,a:.7,d:25});}
    if(G.sim.elan)streak(a,x,y-6*b);
    if(G.sim.elan && G.mode!=='menu' && G.mode!=='over'){
      const tone=[0xfffdf1,0xffdb55,0xff8734,0xff3845][cook];
      gBar.lineStyle(2.6/V.z,tone,cook?.93:.45).strokeEllipse(x,y-10*b,69*b*a.big,73*b*a.big);
      if(G.mode==='plan' && !G.paused){
        if(!a.tag)a.tag=S.add.text(0,0,'',{fontFamily:'"Lilita One",sans-serif',fontSize:'32px',stroke:INK,strokeThickness:8}).setOrigin(.5,1).setDepth(47);
        const label=c.damage+'%';
        if(label!==a.tag.text)a.tag.setText(label).setColor(['#ffffff','#ffdf61','#ffac49','#ff686c'][cook]);
        a.tag.setPosition(x,y-59*b*a.big).setScale((phone?.42:.49)/V.z).setVisible(true);
      }
    }
    if(G.sim.elan && G.who[c.id]==='j') {
      gBar.lineStyle(6/V.z,0x291537,.86).strokeCircle(x,y-9*b,40*b);
      gBar.lineStyle(3.2/V.z,0x66fffc,1).strokeCircle(x,y-9*b,40*b);
      for(let j=0;j<3;j++){
        const angle=(calm?0:V.t*1.55)+j*2.094;
        gBar.lineStyle(3.2/V.z,0xffffff,1).beginPath().arc(x,y-9*b,40*b,angle,angle+.69).strokePath();
      }
    }
    const squash=a.sq+(charge?.19*G.plan.q:0), dance=won&&!calm?Math.sin(personality*V.t+a.p)*.29:0;
    a.im.setPosition(x, foot - 31 * b * a.big - hop + squash * 23 * b).setScale(z * (1 + squash * .8 - br), z * (1 - squash + br)).setRotation(a.rot + dance + (!calm&&a.hurt>0?Math.sin(V.t*68)*a.hurt*.18:0) + (!calm && (cook===3 || c.veg.id==='brocoli' && y>G.sim.soup-150) ? Math.sin(V.t*38)*.06:0) + (c.dying ? Math.sin(V.t * 50) * .12 : 0) + (c.drill > 0 ? Math.atan2(c.uy, c.ux) - Math.PI / 2 : c.boing > 0 ? V.t * 13 : 0)).setFlipX(a.dir < 0); if (G.sim.elan) kit(a, c, x, y, b);
    if (G.mode === 'resolve' && (c.anvil || c.drill > 0 || c.boing > 0 || c.fly || G.sim.elan && air && Math.hypot(c.vx, c.vy) > 520)) { const k = c.drill > 0 ? 0xffb0d0 : c.anvil ? 0xffd05a : c.boing > 0 ? 0xffffff : hex(c.veg.col); if (rnd() < (L.rich ? .9 : .45)) fx('puff', x + rnd(-8, 8), y + rnd(-8, 8), { s: .42 * b, e: .1, l: .38, a: .7, c: k, d: 19 }); if (L.rich) fx('glow', x, y, { s: 1.5 * b, e: .3, l: .22, a: .5, c: k, add: true, d: 19 }); }
    if(c.fly)rope(gBar,x,y-8,{x:c.fly.x1,y:c.fly.y1+R},Math.min(1,c.fly.t/.08));
    if(c.rescue)safetyBadge(gBar,x+36*b,foot-80*b*(.3+.7*a.big),b);
    if (c.hook && c.hook.x !== undefined) { rope(gBar, x, y - 8, c.hook, Math.min(1, c.hook.t / .12)); if (Math.abs(c.hook.x - x) > 8) a.dir = c.hook.x < x ? -1 : 1; }
    if (a.nm) a.nm.setPosition(x, foot - 86 * b).setScale(.5 * b); a.sh.visible = !air; if (!air) a.sh.setPosition(x, y + R - 1).setScale(.8 * b / K);
    if(!c.hand && G.mode!=='menu' && G.mode!=='over'){
      const w=46*b,yy=foot-84*b;
      gBar.fillStyle(hex(INK),1).fillRoundedRect(x-w/2-3*b,yy-3*b,w+6*b,13*b,5*b);
      if(c.hp>0)gBar.fillStyle(hex(c.veg.col),1).fillRoundedRect(x-w/2,yy,Math.max(7*b,w*c.hp/100),7*b,3*b);
    }
    if (G.mode === 'plan' && G.cur === c.id && !G.plan.jump) { const q = foot - (a.nm ? 120 : c.hand ? 123 : 102) * b + Math.sin(V.t * 6) * 4; gBar.fillStyle(hex(INK), 1).fillTriangle(x - 15, q - 17, x + 15, q - 17, x, q + 6); gBar.fillStyle(c.hand?0x66fffc:0xffffff, 1).fillTriangle(x - 9, q - 13, x + 9, q - 13, x, q + 1); }
  }
}
function iceBar(g,o,alpha) {
  g.fillStyle(0x224c85,alpha).fillRoundedRect(o.x-o.w,o.y,2*o.w,16,6);
  g.fillStyle(0x5cdafa,alpha).fillRoundedRect(o.x-o.w,o.y,2*o.w,11,5);
  g.fillStyle(0xf7ffff,alpha).fillRoundedRect(o.x-o.w,o.y,2*o.w,5,3);
}
function portal(g,x,y) {
  g.fillStyle(0x421056,.65).fillEllipse(x,y,46,87);
  g.lineStyle(6,0xc578ff,1).strokeEllipse(x,y,46,87);
  g.lineStyle(3,0xffdaff,.9).strokeEllipse(x,y,27+7*Math.sin(V.t*9),68);
}
const TEINTE = { ricochet:0xffa43a,piment:0xff441e,filet:0x50fbd9, ...Object.fromEntries(Elan.LEGENDS.map(k=>[k,0xd990ff])), bouclier:0x48ffdf,ancre:0x4bd4ff,tornade:0x5afffa,glace:0x82eaff,portail:0xe594ff,gant:0xff5252,retour:0xffcc48,essaim:0xffd21e, enclume: 0xffc12e, bombe: 0xff5a2a, fusee: 0xff8a5a, ballon: 0xff7a9a, ressort: 0xffe9c0, geant: 0xffd05a, aimant: 0xff6a6a, echange: 0x9fe0ff };
/** Ce que porte un légume pendant sa carte : enclume, fusée, ballon ou aimant. */
function kit(a, c, x, y, b) {
  if(c.spice){
    gBar.lineStyle(3*b,0xff673a,.84).strokeCircle(x,y-11*b,47*b);
    if(!calm && (a.fire=(a.fire||0)-G.dt)<=0){
      a.fire=.056;
      fx('glow',x+rnd(-24,24)*b,y,{vy:-110,s:1.2*b,e:.15,l:.45,c:0xff4725,add:true,d:20});
    }
  }
  if(c.ric)gBar.lineStyle(4*b,0xffcd48,.8).strokeEllipse(x,y,70*b,28*b);
  if(c.shield || c.frozen>0) {
    gBar.fillStyle(0x66eeff,.16).fillCircle(x,y-12*b,44*b);
    gBar.lineStyle(4*b,c.or?0xffdb55:0x65feff,.95).strokeCircle(x,y-12*b,44*b);
  }
  for(const bee of c.bees){
    gBar.fillStyle(0x261333,1).fillCircle(bee.x,bee.y,14);
    gBar.fillStyle(0xffcf26,1).fillCircle(bee.x,bee.y,10);
    gBar.fillStyle(0xffffff,.9).fillCircle(bee.x-7,bee.y-12,7).fillCircle(bee.x+7,bee.y-12,7);
    gBar.lineStyle(5,0x241938).lineBetween(bee.x,bee.y-9,bee.x,bee.y+9);
  }
  if(c.whirl>0) for(let j=0;j<4;j++) gBar.lineStyle(6,0x83fffb,.8).strokeEllipse(x,y-18*j,70+38*j+10*Math.sin(V.t*20+j),26);
  const k = c.anchor>0?'ancre':c.boomer?'retour':c.k==='gant' && G.sim.t<.4?'gant':c.anvil ? 'enclume' : c.dash > 0 || c.drill > 0 ? 'fusee' : c.glide ? 'ballon' : c.mag > 0 ? 'aimant' : '', im = a.kt; im.visible = !!k; if (!k) return; im.setFrame(k); const z = (c.or ? 1.35 : 1) * b, q = Math.atan2(c.uy, c.ux);
  if(k==='ancre' || k==='gant' || k==='retour') im.setPosition(x+(k==='gant'?c.ux*43*z:0),y+(k==='gant'?c.uy*43:27)*z).setRotation(k==='retour'?V.t*12:k==='gant'?q+1:0).setScale(.84*z/K);
  else if (k === 'ballon') { im.setPosition(x + Math.sin(V.t * 5 + a.p) * 3, y - 66 * z).setRotation(Math.sin(V.t * 4 + a.p) * .12).setScale(1.05 * z / K); gBar.lineStyle(4, hex(INK), 1).lineBetween(x, y - 26 * b, im.x, y - 46 * z); }
  else if (k === 'enclume') im.setPosition(x, y + 20 * b).setRotation(0).setScale(.85 * z / K);
  else if (k === 'fusee') { im.setPosition(x - c.ux * 6, y - c.uy * 6 - 4).setRotation(q + Math.PI / 2 - .7).setScale(1.05 * z / K); fx('glow', x - c.ux * 40, y - c.uy * 40, { vx: -c.ux * 200 + rnd(-40, 40), vy: -c.uy * 200 + rnd(-40, 40), s: 1 * z, e: .1, l: .25, c: pick([0xffc040, 0xff7a30]), add: true, d: 20 }); }
  else { im.setPosition(x, y - 58 * z).setRotation(Math.PI + Math.sin(V.t * 30) * .06).setScale(.8 * z / K); const u = V.t * 2.4 % 1, r = Math.min(c.pull, 460); for (let i = 0; i < 3; i++) { const t = 1 - (u + i / 3) % 1; gBar.lineStyle(5, 0xff6a6a, .75 * (1 - t)).strokeCircle(x, y, 26 + r * t); } }
}
function drawShots() {
  const sim = G.sim, seen = new Set(sim.projs);
  shots.forEach((im, p) => { if (!seen.has(p)) { im.destroy(); shots.delete(p); } });
  for (const p of sim.projs) {
    let im = shots.get(p); const w = p.w === 'pois' ? 'pea' : p.w, zs = { pea: .26, pepin: .32, popcorn: .36, grain: .34, meteore: .95, fantome: .5, petard: .5 }[w] || .56; if (!im) { im = spr(w === 'fantome' ? 'tomate' : w==='tnt'?'mine':w, p.x, p.y, 26); im.setScale(zs / K); shots.set(p, im); p.tr = []; }
    const x = mix(p, 'x'), y = mix(p, 'y'); im.setScale(zs * V.big / K).setPosition(x, y).setRotation(p.w === 'carotte' || p.w === 'asperge' ? Math.atan2(p.vy, p.vx) : p.stuck ? 0 : V.t * (p.vx < 0 ? -9 : 9));
    if (WEAPONS[p.w].fuse && WEAPONS[p.w].fuse - p.age < .7) im.setScale((.56 + Math.sin(V.t * 34) * .09) * V.big / K);
    p.tr.push(x, y); if (p.tr.length > 26) p.tr.splice(0, 2);
    const col = p.owner < 0 ? 0xff8a2a : p.w === 'fantome' ? 0xe6eeff : hex(sim.chars[p.owner].veg.col), n = p.tr.length / 2, k = (p.r > 12 ? 2 : p.r > 6 ? 1 : .55) * V.big; if (p.owner < 0 && rnd() < .6) fx('glow', x + rnd(-8, 8), y + rnd(-8, 8), { vx: rnd(-40, 40), vy: rnd(-90, -10), s: rnd(.5, 1.1), e: .1, l: rnd(.3, .7), c: pick([0xff7a20, 0xffd050]), add: true, d: 25 }); // traînée à la couleur du tireur
    for (let i = 1; i < n; i++) { gBar.lineStyle(12 * k * i / n + 1, col, .75 * i / n); gBar.lineBetween(p.tr[i * 2 - 2], p.tr[i * 2 - 1], p.tr[i * 2], p.tr[i * 2 + 1]); }
    if (rnd() < (L.hi ? .8 : L.rich ? .45 : .16)) fx('puff', x, y, { s: .22 * k, e: .5 * k, l: .5, a: .55, vr: 2, r: rnd(6), d: 24 }); if (L.rich) fx('glow', x, y, { s: .9 * k, e: .1, l: .25, c: col, add: true, a: .5, d: 25 });
  }
  const now = new Set(sim.crates); boxes.forEach((o, k) => { if (!now.has(k)) { o.b.destroy(); o.c.destroy(); boxes.delete(k); } });
  for (const k of sim.crates) { let o = boxes.get(k); if (!o) boxes.set(k, o = { c: spr('chute', 0, 0, 17), b: spr(sim.elan?'loot-'+k.kind:'box', 0, 0, 18) }); const y = mix(k, 'y'); o.b.setPosition(k.x, y + 18 - 18 * V.big).setScale((sim.elan?.79:.56) * V.big / K); o.c.setPosition(k.x, y + 18 - 52 * V.big).setScale(.85 * V.big / K).setVisible(!k.ground); }
}
/** Tonneaux et trampolines. */
function drawProps(dt) {
  const now = new Set(G.sim.props); props.forEach((o, k) => { if (!now.has(k)) { o.im.destroy(); props.delete(k); } });
  for (const k of G.sim.props) {
    let o = props.get(k); if (!o) props.set(k, o = { im: spr(k.k, 0, 0, k.k === 'tremplin' ? 16 : 18).setOrigin(.5, 1), sq: 0, p: rnd(6) }); o.sq = Math.max(0, o.sq - dt * 2.4); const b = 1 + (V.big - 1) * .7, y = mix(k, 'y') + 17;
    if (k.k === 'tremplin') { const q = o.sq ? Math.sin(o.sq * 18) * o.sq * .35 : 0; o.im.setPosition(k.x, y).setScale(.86 * b / K * (1 - q * .4), .5 * b / K * (1 + q)); }
    else { const h = k.fuse ? .12 : 0; o.im.setPosition(k.x + (h ? rnd(-3, 3) : 0), y).setScale((.62 + h + Math.sin(V.t * 2.4 + o.p) * .008) * b / K).setTint(h && V.t * 20 % 2 < 1 ? 0xffb0a0 : 0xffffff); }
  }
}
/** Ce qui arrive : colis de la prochaine manche et niveau futur de la soupe. */
function drawSoon() {
  const sim = G.sim, on = !G.paused && (G.mode === 'plan' || G.mode === 'ready'), k = on && sim.nextCrate; mark.box.setVisible(!!k); mark.ic.setVisible(!!k);
  if (k) {
    if(sim.elan){
      gAim.fillStyle(0x241038,.38).fillEllipse(k.x,k.y+18,60,13);
      gAim.lineStyle(2/V.z,hex(Elan.LOOT[k.kind].color),.88).strokeEllipse(k.x,k.y+18,60,13);
    }
    const u = V.t * 1.1 % 1, b = Math.sin(V.t * 4) * 3; gAim.lineStyle(3, 0xffffff, .8 * (1 - u)).strokeCircle(k.x, k.y + 4, 18 + u * 26);
    gAim.fillStyle(0xffffff, .5); for (let y = k.y - 100; y < k.y - 58; y += 14) gAim.fillTriangle(k.x - 8, y + V.t * 30 % 14, k.x + 8, y + V.t * 30 % 14, k.x, y + 8 + V.t * 30 % 14);
    mark.box.setPosition(k.x, k.y + 22 - 17 * V.big).setScale(.5 * V.big / K).setAlpha(.6); mark.ic.setFrame(sim.elan?'loot-'+k.kind:k.kind).setPosition(k.x, k.y + 22 - 54 * V.big + b).setScale(.5 * V.big / K);
  }
  if (G.mode === 'plan' || G.mode === 'ready' || G.mode === 'resolve') for (const m of sim.meteors) { // points de chute annoncés
    const u = V.t * 1.4 % 1, r = 78, z = 1 / V.z; gAim.fillStyle(0xff3b2a, .16 + .08 * Math.sin(V.t * 7)).fillCircle(m.x, m.y, r); gAim.lineStyle(4 * z, 0xff4b45, .95).strokeCircle(m.x, m.y, r); gAim.lineStyle(3 * z, 0xffd05a, .9 * (1 - u)).strokeCircle(m.x, m.y, r * (1 - u) + 6);
    for (let k = 0; k < 7; k++) { const t = (k + u) / 7, x = m.x + m.from * 210 * (1 - t) * .5, y = m.y - 210 * (1 - t); gAim.fillStyle(0xff7a2a, t * .9).fillCircle(x, y, 5 * t + 2); }
    const s = 1.1 * Math.max(1, .5 * z); gAim.fillStyle(hex(INK), 1).fillTriangle(m.x - 19 * s, m.y + 14 * s, m.x + 19 * s, m.y + 14 * s, m.x, m.y - 20 * s); gAim.fillStyle(0xffc12e, 1).fillTriangle(m.x - 12 * s, m.y + 10 * s, m.x + 12 * s, m.y + 10 * s, m.x, m.y - 12 * s); gAim.fillStyle(hex(INK), 1).fillRect(m.x - 1.6 * s, m.y - 4 * s, 3.2 * s, 8 * s).fillCircle(m.x, m.y + 7 * s, 1.9 * s);
  }
  if (on && sim.nextSoup < sim.soup) for (let x = V.x - 20 + V.t * 14 % 30; x < V.x + V.w; x += 30) { gAim.lineStyle(8, hex(INK), .8).lineBetween(x, sim.nextSoup, x + 15, sim.nextSoup); gAim.lineStyle(4, 0xff4b45, 1).lineBetween(x, sim.nextSoup, x + 15, sim.nextSoup); }
}
/** Loupe : une seconde caméra, active seulement pendant que le doigt vise. */
function drawLens() {
  const p = G.plan, t = G.mode === 'plan' && !G.paused && G.drag && G.drag.on && G.drag.touch && (G.step === 1 ? p.jump && [p.land.x, p.land.y] : p.path && p.path.length && (G.drag.kind === 'cible' ? [p.at.x, p.at.y] : p.hit || p.path[p.path.length - 1]));
  lens.setVisible(!!t); const el = $('lens'); if (el.hidden === !!t) el.hidden = !t; if (!t) return;
  const s = innerHeight < 480 ? 96 : 124, top = $('hud').offsetHeight + 34, low = innerHeight - $('panel').offsetHeight - s - 8, me = spot();
  // le coin qui ne cache ni la cible, ni le tireur, ni les autres ; on n'en change que s'il devient gênant
  const pts = [[t[0], t[1], 9], [me.x, me.y, 5], ...G.sim.chars.filter(c => c.alive).map(c => [c.x, c.y, 2])].map(([a, b, w]) => [(a - V.x) * V.z, (b - V.y) * V.z, w]);
  const cost = ([a, b]) => pts.reduce((n, [u, v, w]) => n + (u > a - 22 && u < a + s + 22 && v > b - 26 && v < b + s + 40 ? w : 0), 0);
  const spots = [[10, top], [innerWidth - s - 10, top + 82], [10, low], [innerWidth - s - 10, low]]; let q = spots[G.lk || 0]; if (cost(q)) { G.lk = spots.reduce((m, o, n) => cost(o) < cost(spots[m]) ? n : m, G.lk || 0); q = spots[G.lk]; }
  const [x, y] = q; if (el.dataset.p !== x + ',' + y + s) { el.dataset.p = x + ',' + y + s; el.style.cssText = `left:${x}px;top:${y}px;width:${s}px;height:${s}px`; }
  const d = L.dpr; lens.setPosition(Math.round((x + 3) * d), Math.round((y + 3) * d)).setSize(Math.round((s - 6) * d), Math.round((s - 6) * d)); lens.setZoom(Math.min(Math.max(V.near * 1.35, V.z * 1.6), V.z * 2.3) * d); lens.centerOn(t[0], t[1]);
}
/** Adversaires hors de l'écran : une vignette au bord, à toucher pour aller les voir. */
function drawEdges() {
  G.edge = []; const on = G.mode === 'plan' && !G.paused, r = V.r, z = 1 / V.z;
  for (const a of actors) {
    const c = a.c;
    if(G.mode==='plan' && G.plan?.k==='echange' && G.plan.path && !G.paused &&
       (G.cur===c.id || G.plan.vise?.foes.some(f=>f.id===c.id)))continue;
    a.ed.setAlpha(1).setFrame('p'+c.id+'idle'); a.ed.visible = false; if (!on || !c.alive || c.id === G.cur && G.view === 'auto') continue; const sx = (c.x - V.x) * V.z, sy = (c.y - V.y) * V.z; if (sx > 6 && sx < r.w - 6 && sy > r.y + 4 && sy < r.y + r.h - 20) continue;
    const x = clamp(sx, 25, r.w - 25), y = clamp(sy, r.y + (innerHeight > 480 ? 30 : 74), r.y + r.h - 66), q = Math.atan2(sy - y, sx - x), wx = V.x + x * z, wy = V.y + y * z, p = (d, t) => [wx + Math.cos(q + t) * d * z, wy + Math.sin(q + t) * d * z];
    const [ax, ay] = p(28, 0), [bx, by] = p(17, .8), [cx, cy] = p(17, -.8); gAim.fillStyle(hex(INK), 1).fillTriangle(ax, ay, bx, by, cx, cy).fillCircle(wx, wy, 20 * z); gAim.fillStyle(hex(c.veg.col), 1).fillCircle(wx, wy, 17 * z);
    a.ed.setVisible(true).setPosition(wx, wy - 1 * z).setScale(.2 * z / K); G.edge.push({ c, x, y });
  }
}
function drawAim() {
  gAim.clear(); ghost.setVisible(false); hand.setVisible(false); for (const t of nums) t.setVisible(false); drawSoon(); drawLens(); if (G.sim.elan) { drawVel(); drawIntents(); } if (G.mode !== 'plan' || G.paused) return;
  const p = G.plan, c = G.sim.chars[G.cur], col = hex(c.veg.col), a = actors[G.cur]; if (p.elan) return drawElan(p, c, col, a);
  if (G.step === 1 && G.reach) { // là où l'on peut sauter
    const b = .85 + Math.sin(V.t * 5) * .15, low = G.sim.nextSoup - R;
    if (G.dotsOf !== G.reach || G.dotsN !== G.reach.length) { G.dotsOf = G.reach; G.dotsN = G.reach.length; G.dots = []; for (const q of G.reach) if (G.dots.every(o => Math.abs(o.x - q.x) + Math.abs(o.y - q.y) > 24)) G.dots.push(q); }
    for (const q of G.dots) { gAim.fillStyle(hex(INK), .9).fillCircle(q.x, q.y + R - 2, 7.5); gAim.fillStyle(q.y > low ? 0xff4b45 : 0xffffff, b).fillCircle(q.x, q.y + R - 2, 5); }
  }
  if (!p.ghost) coach(c); else hand.setVisible(false);
  const dot = (x, y, r, k, al = 1) => { r *= Math.min(1.7, V.big); gAim.fillStyle(hex(INK), al).fillCircle(x, y, r + 2.6); gAim.fillStyle(k, al).fillCircle(x, y, r); };
  if (p.jump) { const l = p.land; if (p.m === 'grappin' && l.hook) rope(gAim, c.x, c.y - 8, l.hook); for (let i = 1 + (V.t * 5 % 2 | 0); i < l.pts.length; i += 2) dot(l.pts[i][0], l.pts[i][1], 2.6, 0xffffff); ghost.setVisible(true).setFrame('p' + c.id + (l.soup ? 'hurt' : 'air')).setPosition(l.x, Math.min(l.y, V.soup) + R - 31 * V.big).setScale(.56 * V.big / K).setAlpha(.62 + Math.sin(V.t * 6) * .12).setFlipX(a.dir < 0).setTint(l.soup ? 0xff6a5a : 0xffffff); }
  if (!p.ghost) tags(p, c, col); if (p.shot) {
    const pts = p.path; for (let i = 0; i < pts.length; i++) dot(pts[i][0], pts[i][1], 5 - i * 3 / pts.length, col, 1 - i / pts.length * .55);
    if (p.at && (!p.ghost || p.hit)) reticle(p, col); else if (p.hit) { gAim.lineStyle(7, hex(INK), 1).strokeCircle(p.hit[0], p.hit[1], 13); gAim.lineStyle(3.5, 0xffffff, 1).strokeCircle(p.hit[0], p.hit[1], 13); }
    if (p.ghost) { drawGrip(col); return; } const o = spot(), q = Math.atan2(p.shot.y, p.shot.x); a.wp.setVisible(true).setFrame(p.w).setPosition(o.x + Math.cos(q) * 30 * V.big, o.y - 4 + Math.sin(q) * 30 * V.big).setScale(.5 * V.big / K).setRotation(p.w === 'carotte' ? q : 0); a.dir = p.shot.x < 0 ? -1 : 1;
  }
  drawGrip(col);
  const s = G.step === 2 && G.knob; if (s && (p.shot || G.drag)) {
    const x0 = V.x + s.x0 / V.z, y0 = V.y + s.y0 / V.z, x1 = V.x + s.x1 / V.z, y1 = V.y + s.y1 / V.z, k = s.k, on = !!G.drag, z = 1 / V.z;
    gAim.lineStyle(6 * z, hex(INK), .5).lineBetween(x0, y0, x1, y1); gAim.lineStyle(3 * z, k > .97 ? 0xff4b45 : 0xffffff, .95).lineBetween(x0, y0, x1, y1); gAim.fillStyle(hex(INK), .5).fillCircle(x0, y0, 7 * z);
    if (!on) gAim.lineStyle(3 * z, 0xffffff, .5 + .4 * Math.sin(V.t * 5)).strokeCircle(x1, y1, (24 + Math.sin(V.t * 5) * 3) * z);
    gAim.fillStyle(hex(INK), .9).fillCircle(x1, y1, 19 * z); gAim.fillStyle(0xffffff, 1).fillCircle(x1, y1, 16 * z); gAim.fillStyle(col, 1).fillCircle(x1, y1, 12 * z * (.35 + .65 * k));
  }
}
/** Pendant l'arrêt sur image : où chacun est en train de partir. */
function drawVel() {
  if (G.sim.phase !== 'freeze' || !G.vel || G.paused) return; for (const v of G.vel) { const c = G.sim.chars[v.id], col = hex(c.veg.col), n = v.pts.length; if (G.mode === 'plan' && v.id === G.cur && G.plan.path && !CARTES[G.plan.k]?.inertia) continue;
    const z = Math.min(1.5, V.big), u = V.t * 9 % 1; for (let i = 0; i < n - 1; i++) { const [x0, y0] = v.pts[i], [x1, y1] = v.pts[i + 1], x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u, r = (2.4 + 2.6 * i / n) * z; if(Math.hypot(x-c.x,y-c.y)<30*z)continue;gAim.fillStyle(hex(INK), .85).fillCircle(x, y, r + 2.4); gAim.fillStyle(col, 1).fillCircle(x, y, r); }
    if (n > 2) { const [x, y] = v.pts[n - 1], [x0, y0] = v.pts[n - 3], q = Math.atan2(y - y0, x - x0); for (const [e, k] of [[5, hex(INK)], [0, col]]) { const l = (15 + e) * z, w = (11 + e) * z, X = Math.cos(q), Y = Math.sin(q); gAim.fillStyle(k, 1).fillTriangle(x + X * l, y + Y * l, x - Y * w - X * e * .6, y + X * w - Y * e * .6, x + Y * w - X * e * .6, y - X * w - Y * e * .6); } } }
}
/** Le geste en cours : la trajectoire jusqu'à l'arrêt sur image, ou celle du pouvoir. */
function drawElan(p, c, col, a) {
  const z = 1 / V.z, b = V.big; if (p.wait > 0) { const u = p.wait / p.wait0; gAim.lineStyle(9 * z, hex(INK), 1).strokeCircle(c.x, c.y, 34 * b); gAim.lineStyle(5 * z, 0xffffff, 1).beginPath(); gAim.arc(c.x, c.y, 34 * b, -Math.PI / 2, -Math.PI / 2 + u * 6.283); gAim.strokePath(); }
  if (!p.path) { const t = V.t * 1.2 % 1; gAim.lineStyle(4 * z, 0xffffff, .8 * (1 - t)).strokeCircle(c.x, c.y, (26 + t * 26) * b); return; }
  if(p.beat===2 && (CARTES[p.k].direct || CARTES[p.k].inertia)){
    drawCard(p,c,col);
    if(p.k==='bouclier'){
      gAim.fillStyle(0x54f7ff,.2).fillCircle(c.x,c.y-8*b,46*b);
      gAim.lineStyle(4*z,0x83fffb,1).strokeCircle(c.x,c.y-8*b,46*b);
    }
    if(fallsBeforeChoice(p)){
      const [x,y]=p.path[p.path.length-1];
      gAim.lineStyle(4*z,c.rescue?0x68ffdc:0xff3559,1).strokeCircle(x,y,20*z);
    }
    return;
  }
  const pts = p.path, stop = Math.min(p.stop || 99, pts.length - 1), dx = p.dx, dy = p.dy; a.dir = dx < 0 ? -1 : 1;
  let lx = 1e9, ly = 0; for (let i = 1; i < pts.length; i++) { if (p.beat === 2) {
    if(p.vise.foes.some(f=>f.contact && Math.hypot(pts[i][0]-f.x,pts[i][1]-f.y)<43*b))continue;
    if (Math.hypot(pts[i][0] - lx, pts[i][1] - ly) < 17) continue; [lx, ly] = pts[i]; } const late = i > stop, k = late ? .35 * (1 - (i - stop) / (pts.length - stop)) : 1, r = (late ? 2.6 : 5 - 2 * i / (stop || 1)) * Math.min(1.6, b); if (k < .04) continue; gAim.fillStyle(hex(INK), k).fillCircle(pts[i][0], pts[i][1], r + 2.6); gAim.fillStyle(late ? 0xffffff : col, k).fillCircle(pts[i][0], pts[i][1], r); }
  if(fallsBeforeChoice(p)){
    const [tx,ty]=pts[pts.length-1];
    gAim.lineStyle(4*z,c.rescue?0x68ffdc:0xff3559,1).strokeCircle(tx,ty,21*z);
    for(const d of [-1,1])gAim.lineBetween(tx-10*z,ty+d*10*z,tx+10*z,ty-d*10*z);
  }
  if(p.beat===2){
    drawCard(p,c,col);
    // À courte portée, la flèche blanche recouvrirait le repère sur le rival.
    if(p.k==='echange' || p.vise.foes.some(f=>f.contact && Math.hypot(f.x-c.x,f.y-c.y)<175*b))return;
  }
  const q = 34 * b, len = (26 + 46 * p.q) * b, x0 = c.x + dx * q, y0 = c.y + dy * q, x1 = x0 + dx * len, y1 = y0 + dy * len, w = 13 * b; // flèche de puissance
  for (const [e, k] of [[4.5 * b, hex(INK)], [0, p.q > .97 ? 0xff4b45 : 0xffffff]]) { gAim.lineStyle(9 * b + e * 2, k, 1).lineBetween(x0, y0, x1, y1); gAim.fillStyle(k, 1).fillTriangle(x1 + dx * (16 * b + e * 1.4), y1 + dy * (16 * b + e * 1.4), x1 - dy * (w + e), y1 + dx * (w + e), x1 + dy * (w + e), y1 - dx * (w + e)); }
  const [gx, gy] = pts[stop]; if (p.beat === 1) { ghost.setVisible(true).setFrame('p' + c.id + 'air').setPosition(gx, gy + R - 31 * b).setScale(.56 * b / K).setAlpha(.7).setFlipX(dx < 0).setTint(gy > G.sim.soup - 30 ? 0xff6a5a : 0xffffff); }
}
/** L'effet exact de la carte sur le terrain : zone touchée, rivaux concernés, et de quel côté ils partiront. */
function netLine(g,l){
  const a=G.sim.chars[l.a],b=G.sim.chars[l.b];
  if(!a.alive||!b.alive)return;
  const d=Math.hypot(a.x-b.x,a.y-b.y)||1,pad=Math.min(.46,30*V.big/d);
  const slack=clamp(l.len-d,0,80)*.45,col=l.or?0xffdb41:0x5cfacc;
  for(const [w,tint] of [[5,0x331638],[2.5,col]]){
    g.lineStyle(w/V.z,tint,.97).beginPath();
    for(let i=0;i<=16;i++){
      const u=i/16,t=pad+(1-2*pad)*u;
      const x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t+4*slack*u*(1-u);
      if(i)g.lineTo(x,y);else g.moveTo(x,y);
    }
    g.strokePath();
    for(const o of [a,b])g.strokeEllipse(o.x,o.y-7*V.big,75*V.big,82*V.big);
  }
}
function drawCard(p, c, col) {
  const v=p.vise;if(!v)return;
  const z=1/V.z,b=V.big,k=TEINTE[p.k],o=v.zone;
  if(v.link)netLine(gAim,v.link);
  if(p.k==='ancre'||p.k==='piment'){
    gAim.lineStyle(4*z,k,1).strokeCircle(c.x,c.y-8*b,46*b);
    if(p.k==='ancre')gAim.lineBetween(c.x-22*b,c.y+R,c.x+22*b,c.y+R);
  }
  if(p.k==='echange' && v.foes[0]){
    const target=G.sim.chars[v.foes[0].id];
    for(const [src,dest] of [[c,target],[target,c]]){
      const im=actors[src.id].ed;
      im.setFrame('p'+src.id+'air').setVisible(true).setPosition(dest.x,dest.y-59*b).setScale(.43*b/K).setAlpha(.72);
    }
  }
  if(p.k==='tsunami')gAim.lineStyle(5*z,0xec5099,.95).lineBetween(0,G.sim.soup-G.sim.H*Elan.VAGUE,G.sim.W,G.sim.soup-G.sim.H*Elan.VAGUE);
  if(v.ice) iceBar(gAim,v.ice,.8);
  if(v.portal) portal(gAim,v.portal.x1,v.portal.y1);
  if(o?.w && WEAPONS[o.w]?.hole) gAim.lineStyle(2*z,0xfff8ec,.9).strokeCircle(o.x,o.y,WEAPONS[o.w].hole);
  if (o) { gAim.fillStyle(k, .2 + Math.sin(V.t * 6) * .05).fillCircle(o.x, o.y, o.r); gAim.lineStyle(8 * z, hex(INK), .9).strokeCircle(o.x, o.y, o.r); gAim.lineStyle(4 * z, k, 1).strokeCircle(o.x, o.y, o.r); }
  if (p.k === 'geant') { const [x, y] = v.pts[v.pts.length - 1], g = Elan.TAILLE[+p.or]; ghost.setVisible(true).setFrame('p' + c.id + 'air').setPosition(x, y + R - 31 * b * g).setScale(.56 * g * b / K).setAlpha(.6).setFlipX(p.dx < 0).setTint(0xffffff); }
  for (const f of v.foes) {
    const r=42*b,a=G.sim.chars[f.id];
    if(v.link)continue;
    gAim.lineStyle(6*z,hex(INK),.86).strokeCircle(f.x,f.y-8*b,r);
    gAim.lineStyle(3*z,f.blocked?0x65feff:0xff5945,1).strokeCircle(f.x,f.y-8*b,r);
    if(f.contact){
      // Repère posé sur le pourtour du légume, à l'opposé de la poussée.
      const hx=f.x-f.dx*r,hy=f.y-8*b-f.dy*r;
      gAim.fillStyle(hex(INK),1).fillCircle(hx,hy,7*z);
      gAim.fillStyle(0xffda30,1).fillCircle(hx,hy,5*z);
      gAim.fillStyle(0xffffff,1).fillCircle(hx-z,hy-z,2.1*z);
    }
    if(!f.f && !f.swap)continue;
    if (f.swap) { for (const s of [1, -1]) { const x0 = s > 0 ? c.x : f.x, y0 = (s > 0 ? c.y : f.y) - 4, x1 = s > 0 ? f.x : c.x, y1 = (s > 0 ? f.y : c.y) - 4, d = Math.hypot(x1 - x0, y1 - y0) || 1, X = (x1 - x0) / d, Y = (y1 - y0) / d, w = 26 * b, pt = t => [x0 + X * d * t - Y * w * Math.sin(t * Math.PI), y0 + Y * d * t + X * w * Math.sin(t * Math.PI)], n = Math.max(3, Math.round(d / 26)); for (let i = 0; i < n; i++) { const t = ((i + V.t * 3 % 1) / n) * (1 - 60 * b / d) + 30 * b / d, [x, y] = pt(clamp(t, 0, 1)); gAim.fillStyle(hex(INK), 1).fillCircle(x, y, 7); gAim.fillStyle(s > 0 ? col : hex(a.veg.col), 1).fillCircle(x, y, 4.6); } } continue; }
    const len = (22 + 58 * f.f) * b, x0 = f.x + f.dx * (r + 6 * b), y0 = f.y - 8*b + f.dy * (r + 6 * b), x1 = x0 + f.dx * len, y1 = y0 + f.dy * len, w = 13 * b;
    for (const [e, q] of [[4 * b, hex(INK)], [0, 0xff4b45]]) { gAim.lineStyle(8 * b + e * 2, q, 1).lineBetween(x0, y0, x1, y1); gAim.fillStyle(q, 1).fillTriangle(x1 + f.dx * (15 * b + e * 1.4), y1 + f.dy * (15 * b + e * 1.4), x1 - f.dy * (w + e), y1 + f.dx * (w + e), x1 + f.dy * (w + e), y1 - f.dx * (w + e)); }
  }
}
/** Le viseur, posé sur la cible. Il rougit quand le tir ne peut pas l'atteindre. */
function reticle(p, col) {
  const { x, y } = p.at, z = 1 / V.z, bad = p.miss > 46, r = (17 + Math.sin(V.t * 6) * 1.5) * z, k = bad ? 0xff4b45 : 0xffffff;
  for (const [w, c] of [[7, hex(INK)], [3.5, k]]) { gAim.lineStyle(w * z, c, 1).strokeCircle(x, y, r); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) gAim.lineBetween(x + a * r * .62, y + b * r * .62, x + a * r * 1.5, y + b * r * 1.5); }
  gAim.fillStyle(k, 1).fillCircle(x, y, 2.6 * z);
  if (p.hit && Math.hypot(p.hit[0] - x, p.hit[1] - y) > 40) { gAim.lineStyle(6 * z, hex(INK), 1); const [a, b] = p.hit, q = 8 * z; for (const [w, c] of [[7, hex(INK)], [3.5, col]]) { gAim.lineStyle(w * z, c, 1); gAim.lineBetween(a - q, b - q, a + q, b + q); gAim.lineBetween(a - q, b + q, a + q, b - q); } } // là où il éclatera vraiment
}
/** La poignée du viseur, posée dessous pour que le doigt ne cache rien : c'est elle qu'on attrape pour ajuster. Position à l'écran, ou null. */
function grip() {
  if (G.mode !== 'plan' || G.step === 2 && !cible()) return null; const p = G.plan, d = G.drag, on = d && d.on && d.t, t = G.step === 1 ? p.jump && (on ? d.t : p.land) : p.at; if (!t) return null;
  const x = (t.x - V.x) * V.z, y = (Math.min(t.y, V.soup) - V.y) * V.z, low = V.r.y + V.r.h - 18, s = y + 62 > low && !(on && d.side > 0) || on && d.side < 0 ? -1 : 1; return { x, y, s, gx: x, gy: y + 62 * s };
}
function drawGrip(col) {
  const g = grip(); if (!g) return; const z = 1 / V.z, x = V.x + g.gx * z, y = V.y + g.gy * z, y0 = V.y + (g.y + 24 * g.s) * z, on = G.drag && G.drag.on && G.drag.t, r = (on ? 21 : 17 + Math.sin(V.t * 5) * 1.2) * z;
  gAim.lineStyle(7 * z, hex(INK), 1).lineBetween(x, y0, x, y); gAim.lineStyle(3 * z, 0xffffff, 1).lineBetween(x, y0, x, y);
  gAim.fillStyle(hex(INK), 1).fillCircle(x, y, r + 3 * z); gAim.fillStyle(on ? col : 0xffffff, 1).fillCircle(x, y, r); gAim.fillStyle(hex(INK), 1);
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = 13 * z, v = 6.5 * z, w = 4.5 * z; gAim.fillTriangle(x + a * u, y + b * u, x + a * v - b * w, y + b * v + a * w, x + a * v + b * w, y + b * v - a * w); }
}
/** Pastilles 1 et 2 posées sur le saut et sur le tir. */
function tags(p, c, col) {
  const z = 1 / V.z, o = spot(), put = (t, n, x, y) => { gAim.fillStyle(hex(INK), 1).fillCircle(x, y, 14 * z); gAim.fillStyle(col, 1).fillCircle(x, y, 11 * z); t.setVisible(true).setText(n).setPosition(x, y).setScale(.5 * z); };
  if (p.jump) put(nums[0], p.first === 'jump' ? 1 : 2, p.land.x, Math.min(p.land.y, V.soup) + R - 92 * V.big);
  if (p.shot) { const q = Math.atan2(p.shot.y, p.shot.x); put(nums[1], p.first === 'shot' ? 1 : 2, o.x + Math.cos(q) * 66 * V.big, o.y - 4 + Math.sin(q) * 66 * V.big); }
}
/** Démonstration : une main montre le geste, au premier tour de la première partie. */
function coach(c) {
  const p = G.plan, on = set.tut < 2 && !G.drag && (G.step === 1 ? G.reach && G.reach.length && !p.jump : !p.shot); hand.setVisible(!!on); if (!on) return;
  const u = V.t * .55 % 1, e = clamp((u - .2) / .45, 0, 1), k = e * e * (3 - 2 * e), z = 1 / V.z;
  if (G.step === 1) {
    if (!G.demo || G.demoR !== G.reach) { G.demoR = G.reach; G.demo = G.tuto && [...G.reach].sort((a, b) => a.y - b.y)[0] || [...G.reach].filter(q => q.y < G.sim.nextSoup - 40).sort((a, b) => Math.abs(Math.hypot(a.x - c.x, a.y - c.y) - 150) - Math.abs(Math.hypot(b.x - c.x, b.y - c.y) - 150))[0] || G.reach[0]; }
    const q = G.demo, tap = u > .65 ? (u - .65) / .35 : 0; if (tap) gAim.lineStyle(4 * z, 0xffffff, 1 - tap).strokeCircle(q.x, q.y + R, (10 + tap * 34) * z); hand.setPosition(c.x + (q.x - c.x) * k + 8 * z, c.y + (q.y + R - c.y) * k + 26 * z).setAlpha(u > .92 ? (1 - u) / .08 : 1);
  } else if (cible()) {
    const f = G.sim.chars.filter(q => q.alive && q !== c).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0], tap = u > .65 ? (u - .65) / .35 : 0; if (!f) return; const x0 = V.x + V.w * .5, y0 = V.y + V.h * .6;
    if (tap) gAim.lineStyle(4 * z, 0xffffff, 1 - tap).strokeCircle(f.x, f.y, (10 + tap * 34) * z); hand.setPosition(x0 + (f.x - x0) * k + 8 * z, y0 + (f.y - y0) * k + 26 * z).setAlpha(u > .92 ? (1 - u) / .08 : 1);
  } else { const x0 = V.x + innerWidth * .55 * z, y0 = V.y + innerHeight * .42 * z, x1 = x0 - 74 * z * k, y1 = y0 + 62 * z * k; gAim.lineStyle(5 * z, 0xffffff, .9).lineBetween(x0, y0, x1, y1); gAim.fillStyle(hex(INK), .6).fillCircle(x0, y0, 7 * z); hand.setPosition(x1 + 8 * z, y1 + 26 * z).setAlpha(1); }
  hand.setScale(.72 * z / K);
}
const fpsM = { n: 0, t: 0, bad: 0, good: 0, shown: 0 };
function meter(d) {
  if (d > 250 || document.hidden) return; fpsM.n++; fpsM.t += d; if (fpsM.t < 1000) return;
  const f = fpsM.n / fpsM.t * 1000; fpsM.n = fpsM.t = 0; fpsM.last = f; if (+set.fps) $('fps').textContent = G.mode === 'menu' ? '' : `${Math.round(f)} FPS · ${L.hi ? 'PC' : 'mobile'}${Q.cut ? ' -' + Q.cut : ''}`;
  if(window.__fixe || G.paused || G.mode==='menu')return;
  fpsM.bad=f<45?fpsM.bad+1:0;
  fpsM.good=f>56?fpsM.good+1:0;
  const change=fpsM.bad>=3 && Q.cut<4?1:fpsM.good>=9 && Q.cut>0?-1:0;
  if(change){
    fpsM.bad=fpsM.good=0;
    Q.cut+=change;
    const prev=L;L=look();
    if(prev.dpr!==L.dpr)layout(false);
    if(prev.post!==L.post)applyPost();
  }
}
function applyPost() { const c = S.cameras.main; c.resetPostPipeline(); if (L.post && S.game.renderer.type === Phaser.WEBGL) c.setPostPipeline('Patatrac'); }

function frame(time, delta) {
  if (!G.sim || G.mode==='menu') return; meter(delta);
  const dt = Math.min(delta / 1000, .1); V.t += dt; G.dt = dt; const sim = G.sim; moveCam(dt);
  if (!G.paused) flow(dt); Musique.tension(G.mode === 'menu' || G.mode === 'over' ? 0 : G.mode === 'resolve' ? 2 : 1); const cut = fatal(); if (cut !== G.cine) { G.cine = cut; $('cine').classList.toggle('on', cut); if (cut) Snd.fatal(); }
  const fast=rush();
  if(fast!==!!G.rushing){
    G.rushing=fast;G.rushAt=V.t;show('rush',fast);
    if(fast){$('panel').classList.add('down');$('hint').textContent='';$('msg').textContent='';}
  }
  if(G.mode==='resolve' && !G.paused && fast){hurry();G.acc=0;G.al=1;}
  else if (G.mode === 'resolve' && !G.paused) {
    const up = sim.chars.filter(c => c.alive && !c.ground), bath = up.length && !sim.projs.length && up.every(c => c.burns); if (G.slow > 0) G.slow -= dt; if (G.stop > 0) G.stop -= dt; else G.acc += dt * (cut ? (sim.elan && Math.abs(G.n-G.fin.i)<11 ? .21 : .32) : G.slow > 0 ? .4 : bath ? 1.8 : 1) * G.speed;
    for (let n = 0; G.acc >= DT && n < 9 && G.mode === 'resolve'; n++) {
      G.acc -= DT; for (const o of sim.chars) { o.px = o.x; o.py = o.y; } for (const o of sim.projs) { o.px = o.x; o.py = o.y; } for (const o of sim.crates) o.py = o.y; for (const o of sim.props) o.py = o.y;
      sim.step(); G.n++; const ev = sim.events; sim.events = []; ev.forEach(handle);
      if (sim.phase === 'plan' || sim.phase === 'over') endRound(); else if (sim.phase === 'freeze') { frozen(); break; }
      if (rush()) break;
      if (G.stop > 0) break; // un instant suspendu à chaque gros choc
    }
    G.al = clamp(G.acc / DT, 0, 1);
  } else G.al = 1;
  G.fz = (G.fz || 0) + ((sim.phase === 'freeze' && G.mode !== 'menu' ? 1 : 0) - (G.fz || 0)) * Math.min(1, dt * 9); G.flash = Math.max(0, (G.flash || 0) - dt * 3); gDim.clear(); if (G.fz > .01) gDim.fillStyle(0x1b1450, .46 * G.fz).fillRect(V.x - 20, V.y - 20, V.w + 40, V.h + 40); if (G.flash > 0 && !calm) gDim.fillStyle(0xffffff, .55 * G.flash).fillRect(V.x - 20, V.y - 20, V.w + 40, V.h + 40);
  V.soup += (sim.soup - V.soup) * Math.min(1, dt * 2.2);
  for (const w of waves) if (w.f > .05) { w.r += w.v * dt; w.f *= Math.exp(-dt * 5); } else w.f = 0;
  const matte=bg[bg.length-1];
  if(matte?.ko)matte.im.setAlpha(Phaser.Math.Linear(matte.im.alpha,cut?1:0,Math.min(1,dt*12)));
  drawSoup(); drawActors(dt); drawProps(dt); drawShots(); drawAim(); drawEdges(); stepFx(dt);
  for (const t of dirty) t.tx.refresh(); dirty.clear();
  for (const c of clouds) { c.u += c.sp * dt; if (c.u > 1.2) c.u = -.2; c.im.setPosition(V.x + (c.u - V.sh * .03) * V.w, V.y + c.v * V.h).setScale(c.k / V.z / K); }
  V.mx += (V.mt || 0) * dt * 3 - V.mx * dt * 3; placeSky(); const vis = (x, y, m) => x > V.x - m && x < V.x + V.w + m && y > V.y - m && y < V.y + V.h + m;
  for (const t of tiles) t.im.visible = t.im.x < V.x + V.w && t.im.x + T > V.x && t.im.y < V.y + V.h && t.im.y + T > V.y; // seul ce qui est à l'écran est dessiné
  const sway = L.rich && G.B.world === 'potager'; for (const t of tufts) { const on = t.im.visible = vis(t.x, t.y, 40); if (on && sway) t.im.rotation = Math.sin(V.t * 1.6 + t.x * .02 + t.p * .3) * .13; }
  const mt = G.B.mote; let shown=0; for (const m of motes) {
    m.im.visible=shown++<L.amb;
    if(!m.im.visible)continue;
    m.u += sim.wind * .55 * dt / innerWidth;
    const i = m.im, w = Math.sin(V.t * (mt === 'braise' ? 1.4 : .6) + m.p), px = dt / innerWidth, py = dt / innerHeight;
    if (mt === 'neige' || mt === 'feuille' || mt === 'sucre') { m.u += (w * 18 - (mt === 'sucre' ? 0 : 11)) * px; m.v += (mt === 'neige' ? 36 : mt === 'sucre' ? 17 : 27) * m.s * py; if (mt === 'feuille') i.rotation += dt * (1 + m.s); }
    else { m.u += w * (mt === 'braise' ? 20 : 7) * px; m.v -= (mt === 'braise' ? 46 : mt === 'poussiere' ? 3 : 7) * m.s * py; i.alpha = .4 + .4 * Math.sin(V.t * (mt === 'braise' ? 5 : 2) + m.p); }
    m.u -= Math.floor(m.u); m.v -= Math.floor(m.v); const y = V.y + m.v * V.h; i.setPosition(V.x + m.u * V.w, y).setScale(m.k / V.z * .8 / K); i.visible = y < V.soup;
  }
  if (rnd() < dt * (L.hi ? 9 : L.rich ? 5 : 2)) { const x = V.x + rnd(V.w); if (rnd() < .5) fx('glow', x, V.soup - 4, { vy: rnd(-52, -20), vx: rnd(-9, 9), s: .8, e: L.hi ? 3.4 : 2, l: rnd(1.3, 2.8), a: .38, d: 39 }); else fx('ring', x, V.soup + rnd(6, 40), { s: .02, e: .13, l: .7, c: hex(G.B.soupHi), d: 41 }); }
  if (G.mode === 'over' && rnd() < dt * 40 * L.fx) fx('leaf', V.x + rnd(V.w), V.y, { vx: rnd(-40, 40), vy: rnd(90, 190), s: rnd(.6, 1.2), e: .8, l: 3.5, c: pick([0xffc12e, 0xff4f86, 0x39c46a, 0xa45cf0, 0xffffff]), vr: rnd(-7, 7), d: 45 });
}

// ---------- déroulement ----------
let msgT = 0;
function say(t, ms = 1000, sub = '') { const m = $('msg'); m.textContent = t; if (sub) { const e = document.createElement('small'); e.textContent = sub; m.append(e); } m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop'); clearTimeout(msgT); msgT = setTimeout(() => m.textContent = '', ms); }
const show = (id, on) => $(id).hidden = !on;
function hud() {
  const cs = G.sim.chars, el = $('hud'); $('play-ui').classList.toggle('cat',!!G.sim.elan);
  if (el.dataset.k !== String(G.game)) {
    el.dataset.k = String(G.game); const h = cs.map(c => `<div class="who" style="--c:${c.veg.col}"><img alt="${c.veg.name}" src="${face(c.veg, 'idle')}"><em class="hookBadge" hidden title="Grappin de secours prêt" aria-label="Grappin de secours prêt"></em><div><b></b><i></i>${c.hand?'<small></small>':''}</div></div>`);
    const n = Math.ceil(cs.length / 2), pad = '<span></span>'; el.innerHTML = (cs.length < 3 ? pad : '') + h.slice(0, n).join('') + '<div id="clock" class="fat"></div>' + h.slice(n).join('');
  }
  el.querySelectorAll('.who').forEach((w, i) => { const c = cs[i]; if(c.hand) {
      const state=Elan.cooking(c.damage);
      w.classList.toggle('human',G.who[i]==='j');
      w.style.setProperty('--heat',heat[state]);
      w.classList.toggle('critical',state===3 && c.alive);
      const factor='×'+Elan.knockback(c.damage).toFixed(1).replace('.',',');
      w.querySelector('small').hidden=true;
      w.title=c.veg.name+' · '+c.damage+' % de dégâts · Projection '+factor;
      w.setAttribute('aria-label',c.alive?w.title:c.veg.name+' K.O.');
    }
    w.querySelector('.hookBadge').hidden=!(c.rescue && c.alive);
    w.style.setProperty('--hp',(c.hand?Math.min(100,c.damage):c.hp)+'%');
    w.querySelector('b').textContent=c.alive?(c.hand?c.damage+'%':c.hp):'K.O.'; w.classList.toggle('dead', !c.alive); w.classList.toggle('on', G.mode === 'plan' && G.cur === i); });
}
/** Le vent de la manche : une à trois flèches. */
function breeze() { const w = G.sim.wind, n = Math.min(3, Math.ceil(Math.abs(w) / 100)), on = !!w && G.mode !== 'menu' && G.mode !== 'over'; show('vent', on); if (on) $('vent').textContent = 'Vent ' + (w > 0 ? '→' : '←').repeat(n); }
function clock() {
  const b = G.mode === 'plan' && G.left !== Infinity ? clamp(G.left / (G.full || +set.time || 1), 0, 1) : 1, z = Math.round(b * 200); if (z !== G.bz) { G.bz = z; $('bar').style.transform = `scaleX(${b})`; $('bar').style.background = b < .3 ? 'var(--red)' : ''; }
  const t = G.mode === 'plan' && G.left !== Infinity ? String(Math.max(0, Math.ceil(G.left))) : G.mode === 'plan' ? '∞' : String(G.sim.round + (G.mode === 'resolve' || G.mode === 'over' ? 0 : 1)); const e = $('clock'); if (!e || e.textContent === t) return; e.textContent = t; const hot = G.mode === 'plan' && G.left <= 3; e.classList.toggle('hot', hot); if (hot && G.left > 0) Snd.tick(); }
function toMenu() { G.fellAt = undefined; G.rushing = false; show('rush', false); G.fore = null; G.think = []; G.gen = null; if (G.tuto && !set.games) { set.games = 1; save(); } G.tuto = false; G.mode = 'menu'; Musique.tension(0); show('vent', false); $('cine').classList.remove('on'); $('panel').classList.remove('ghost'); G.paused = false; for (const i of ['play-ui', 'end', 'opts', 'pass']) show(i, false); show('menu', true); $('msg').textContent = ''; newWorld(true, crowd()); }
/** Première leçon : un terrain calme, un adversaire qui ne bouge pas, trois armes. */
function lesson() {
  Snd.on(); if (G.busy) return; const r = region(), tall = innerHeight > innerWidth; set.tut = 0; begin(['j', 'bot'], { seed: 7, uni: 'potager', pal: 0, W: tall ? 760 : 1000, H: tall ? 900 : 620, avoid: [], tuto: true, arms: ECOLE });
}
/** Mode Catapulte : seul contre des bots pour l'instant. */
function launchElan() { if (set.vu !== 360) return powerHelp(); if (G.busy) return; G.busy = true; say('Nouvelle arène…', 9000); setTimeout(() => { G.busy = false; begin(['j', ...Array(clamp(set.bots, 1, 3)).fill('bot')]); }, 60); }
function start() { if (set.mode === 'catapulte') { Snd.on(); return launchElan(); } if (!set.games && set.local === 1) return lesson(); Snd.on(); const who = [...Array(set.local).fill('j'), ...Array(set.bots).fill('bot')].slice(0, 4); if (who.length < 2 || G.busy) return; G.busy = true; say('Nouveau niveau…', 9000); setTimeout(() => { G.busy = false; begin(who); }, 60); } // laisse le message s'afficher avant le calcul
/** who[i] : 'j' joue sur cet appareil, 'bot', ou 'net' joue ailleurs. */
function begin(who, spec, names, skins) {
  const sig = who.join() + (names || ''); if (sig !== G.sig) { G.sig = sig; G.wins = {}; } let mine = 0; const list = skins || who.map(k => k === 'j' ? set.skins[mine++] : null);
  G.names = names || null; G.result = null; G.best = G.fin = null; G.dead = []; G.kegs = 0; G.n = 0;
  ripples.length=0;
  G.game = (G.game || 0) + 1; G.fellAt = undefined; G.fore = null; G.think = []; G.gen = null; G.intents = []; G.rushing = false; show('rush', false); G.who = who; G.humans = who.filter(k => k === 'j').length; G.paused = false; G.lastW = {}; G.lastF = {}; G.plan = null; G.view = 'auto'; G.look = null; hot.length = 0;
  for (const i of ['menu', 'end', 'pass', 'opts']) show(i, false); show('play-ui', true); $('hud').innerHTML = '<div class="who"></div>'; $('hud').dataset.k = ''; arms({ ammo: {} }); $('panel').classList.add('down'); $('panel').classList.toggle('elan', spec ? !!spec.elan : set.mode === 'catapulte' && !G.net); G.mode = 'intro'; G.fz = G.stop = 0; G.vel = null;
  spec = spec || newSpec(false, who.length); if (!G.net && !spec.tuto && G.humans === 1 && set.games < 3) spec.arms = DEBUT; /* mesuré une fois l'interface de jeu affichée */ newWorld(false, dress(list, spec.seed).map(veg => ({ veg })), spec); if (G.net) G.sim.base = G.sim.mask.slice(); $('hud').innerHTML = ''; hud(); layout(false); applyPost(); $('msg').textContent = ''; G.tuto = !!spec.tuto; breeze(); G.tuto ? say('Première leçon', 1600) : spec.elan ? say(G.level, 1500, 'Anneaux · '+RINGS[G.sim.arenaKind].name) : say(G.level, spec.fast ? 1500 : 2100, spec.arms || set.games !== 3 || G.net ? `${G.U.note} · soupe de ${G.B.soupName}` : 'Tout l’arsenal est débloqué !'); if (!spec.elan && !spec.arms && set.games === 3) { set.games = 4; save(); } G.wait = spec.elan ? 1.2 : spec.fast ? 1.4 : 1.9; G.mode = 'intro';
}
function newRound() {
  const cs = G.sim.chars; G.plans = cs.map(() => null); G.fore = null; G.decided = []; G.intents = []; G.gen = null; G.dead = []; G.kegs = 0; G.fin = null; breeze(); G.think = G.tuto ? [] : cs.filter(c => G.who[c.id] === 'bot' && (!G.net || Net.host)).map(c => c.id); if (G.net) { Net.round(); document.querySelectorAll('#hud .ok').forEach(e => e.classList.remove('ok')); } G.queue = cs.filter(c => G.who[c.id] === 'j' && (c.alive || !G.sim.elan && !solo())).sort((a, b) => b.alive - a.alive).map(c => c.id); G.many = G.humans > 1 && G.queue.length > 0 && !G.sim.elan;
  autoView(); G.speed = G.queue.length || G.net ? 1 : 1.5; next();
}
const botsAt=sim=>sim.chars.filter(c=>c.alive && !c.fly && G.who[c.id]==='bot').map(c=>c.id);
/** Pendant l'élan, les bots réfléchissent déjà au second temps : l'arrêt sur image est calculable d'avance. */
function foresee(){
  G.fore=null;if(!G.sim.elan || G.sim.phase!=='plan' || rush())return;
  const o=G.sim.clone();let last=null;o.play(G.plans);
  for(let k=0;k<200 && o.phase==='act';k++){
    o.step();
    if(!calm)for(const e of o.events)if(e.t==='die')last={i:k,x:e.x,y:e.y,id:e.id};
    o.events.length=0;
  }
  if(o.phase==='over')G.fin=last;
  if(o.phase!=='freeze')return;
  o.events=[];G.fore=o;G.ahead=o.chars.map(()=>null);G.decided=[];G.gen=null;G.think=botsAt(o);
}
/** Arrêt sur image : chacun choisit la direction de son pouvoir en voyant où sont les autres. */
function frozen() {
  G.snapView=calm; C.rh=V.r.h;
  const me=G.sim.chars[0]; if(me.fly && me.alive) word('Sauvé !',me.x,me.y-78,'#70ffe1',23);
  const cs = G.sim.chars; G.intents = [];
  if(G.fore)G.plans=G.ahead;
  else { G.plans=cs.map(()=>null);G.decided=[];G.gen=null;G.think=botsAt(G.sim); }
  G.queue = cs.filter(c => c.alive && !c.fly && G.who[c.id] === 'j').map(c => c.id); G.vel = cs.filter(c => c.alive && !c.ground).map(c => ({ id: c.id, pts: G.sim.path(c, {}, .5) })); G.velOf = {}; for (const c of cs) if (c.alive && !c.ground) G.velOf[c.id] = G.sim.path(c, {}, 1.6,true); autoView(); next();
}
/** Traduit les plans des bots en intentions, dès qu'ils sont prêts. */
function readIntents(){
  if(!+set.intents)return;
  const sim=G.sim;let fresh=false;
  for(const c of sim.chars)if(G.who[c.id]==='bot' && c.alive && G.decided[c.id] && !G.intents[c.id]){
    G.intents[c.id]=sim.intent(c,G.plans[c.id],G.velOf);fresh=true;
  }
  if(fresh && G.mode==='plan' && !G.plan?.k && ($('hint').textContent===playTip || G.threat))$('hint').textContent=threatTip();
}
function threatTip(){
  if(!+set.intents)return playTip;
  const by=G.sim.chars.filter(c=>c.alive && G.intents[c.id]?.kind==='attaque' && G.intents[c.id].to?.includes(G.cur));
  G.threat=by.length>0;
  if(by.length===1 && G.intents[by[0].id].to.length>1)return CARTES[G.intents[by[0].id].k].name+' · Tu es dans la zone !';
  return by.length>1?by.length+' rivaux te visent !':by.length?`${by[0].veg.le} te vise : ${CARTES[G.intents[by[0].id].k].name} !`:playTip;
}
const INTENTS={attaque:0xff3f4a,defense:0x16b98a,fuite:0x2f93f5,attend:0x8b7da6};
/** Au-dessus de chaque rival : sa carte, cerclée de rouge (attaque), de vert (défense) ou de bleu (fuite). Un trait rouge va jusqu'à sa cible. */
function drawIntents(){
  const sim=G.sim,on=!!+set.intents && sim.elan && sim.phase==='freeze' && ['plan','ready'].includes(G.mode) && !G.paused,z=1/V.z,b=V.big,busy=G.mode==='plan' && !!G.plan?.path,placed=[];
  for(const a of actors){
    const c=a.c,n=on && c.alive && G.who[c.id]==='bot' && (G.intents[c.id]||(G.mode==='plan'?{}:null));
    a.it.visible=!!(n && n.kind);if(!n)continue;
    const r=17*z;let x=c.x,y=c.y-86*b-r;
    for(const q of placed)if(Math.hypot(q[0]-x,q[1]-y)<2*r)x=q[0]+(x<q[0]?-1:1)*2.1*r;
    x=clamp(x,V.x+r+4*z,V.x+V.w-r-4*z);y=Math.max(y,V.y+(V.r.y+6)*z+r);placed.push([x,y]);
    if(!n.kind){for(let i=0;i<3;i++)gAim.fillStyle(0xffffff,.4+.5*Math.sin(V.t*8-i)).fillCircle(x+(i-1)*8*z,y+6*z,2.6*z);continue;}
    const me=n.to?.includes(G.cur) && G.mode==='plan',k=INTENTS[n.kind],pulse=me?1+.12*Math.sin(V.t*11):1;
    const to=n.kind==='attaque' && n.to.length?sim.chars[me?G.cur:n.to[0]]:null;
    if(to){ // des tirets avancent vers la cible
      const dx=to.x-c.x,dy=to.y-c.y,d=Math.hypot(dx,dy)||1,ux=dx/d,uy=dy/d,s0=34*b,s1=d-34*b,al=(me?1:.72)*(busy&&!me?.45:1),step=17*z,w=(me?5:3.4)*z;
      if(s1>s0){
        for(let t=s0+V.t*60*z%step;t<s1-6*z;t+=step){const e=Math.min(t+9*z,s1);gAim.lineStyle(w+3.4*z,hex(INK),al).lineBetween(c.x+ux*t,c.y+uy*t,c.x+ux*e,c.y+uy*e);gAim.lineStyle(w,k,al).lineBetween(c.x+ux*t,c.y+uy*t,c.x+ux*e,c.y+uy*e);}
        const X=c.x+ux*s1,Y=c.y+uy*s1;for(const [e,col] of [[3*z,hex(INK)],[0,k]]){const l=10*z+e,q=7.5*z+e;gAim.fillStyle(col,al).fillTriangle(X+ux*l,Y+uy*l,X-uy*q-ux*e,Y+ux*q-uy*e,X+uy*q-ux*e,Y-ux*q-uy*e);}
      }
    }
    gTalk.fillStyle(hex(INK),1).fillCircle(x,y,(r+3*z)*pulse).fillTriangle(x-6*z,y+r,x+6*z,y+r,x,y+r+9*z);
    if(n.kind==='fuite' && !CARTES[n.k]?.direct && !CARTES[n.k]?.inertia)for(const [e,col] of [[3*z,hex(INK)],[0,k]]){ // une pointe sur le bord montre où il part
      const X=n.u.x,Y=n.u.y,l=r+11*z+e,q=8*z+e,m=r-2*z;
      gTalk.fillStyle(col,1).fillTriangle(x+X*l,y+Y*l,x+X*m-Y*q,y+Y*m+X*q,x+X*m+Y*q,y+Y*m-X*q);
    }
    gTalk.fillStyle(k,1).fillCircle(x,y,r*pulse).fillStyle(n.k?0xfffaf0:k,1).fillCircle(x,y,(r-4*z)*pulse);
    a.it.setFrame(n.k||'i-attend').setPosition(x,y).setScale(2*(r-(n.k?4.5:7)*z)*pulse/64/K);
  }
}
function planElan() {
  const c = G.sim.chars[G.cur], two = G.sim.phase === 'freeze'; hold=padMove=null;pad.classList.remove('on'); G.plan = { elan: true, beat: two ? 2 : 1, first: 'jump', m: 'saut', wait: 0 }; G.mode = 'plan'; G.step = 1; G.drag = G.knob = null; G.gens = {}; G.reach = null;
  $('pad').classList.add('fixed');
  G.left = G.full = set.essai < 3 ? Infinity : (two?13:10); $('panel').classList.remove('down', 'ghost'); $('pad').dataset.b = two ? 2 : 1; $('pad').classList.remove('busy'); $('hold').textContent = 'Rester'; if(two)showHand(c); draft(c); pull(0, 0);
  G.threat=false; $('hint').textContent = two ? threatTip() : launchHint(); hud();
}
const dore = k => `${CARTES[k].name} doré${CARTES[k].fem ? 'e' : ''}`;
const pic = q => thumb('power', q.k, '');
const launchHint=()=>G.sim.rings?.length?'Vise le terrain ou touche un anneau':'Vise le terrain';
const playTip='● Touche   ➤ Glisse pour viser';
const rulesCard={
  ricochet:['Vise une paroi. Tu accélères à chacun des trois premiers rebonds.', 'Chaque rebond accélère davantage.'],
  piment:['Ta prochaine collision offensive frappe plus fort. La charge reste active si tu rates.', 'La poussée et les dégâts augmentent encore.'],
  filet:['Relie ta cible au rival le plus proche. En duel, le lien te relie à ta cible. Il dure ce tour.', 'Le lien est plus court et tire plus fort.'],
  enclume:['Traverse un sol mince, brise les fissures et éjecte les rivaux à l’impact.', 'Le séisme à l’arrivée frappe plus fort et plus loin.'],
  bombe:['Tu exploses sur place et conserves ton élan.', 'Ton explosion est bien plus large.'],
  fusee:['Tu files droit dans la direction visée. Évite de pointer vers la soupe.', 'Tu perces aussi le terrain sur ton passage.'],
  ballon:['Tu remontes puis tu planes, et tu perds 18 points de dégâts. Vise du côté où tu veux atterrir.', 'En plus de planer, tu lâches trois bombes sous toi.'],
  ressort:['Rebondis sur le sol. Percute un rival en vol pour le projeter plus fort.', 'Tes rebonds durent plus longtemps et provoquent des explosions.'],
  geant:['Tu grossis pendant deux secondes. Bouscule un rival ou écrase un sol mince.', 'Tu deviens encore plus grand et tes chocs sont plus puissants.'],
  aimant:['Attire les rivaux, les caisses et les tonneaux. Les tonneaux explosent près de toi.', 'L’attraction atteint même les rivaux éloignés.'],
  echange:['Vise un rival pour prendre sa place. Il récupère la tienne et ton élan.', 'Une explosion repousse aussi le rival après l’échange.'],
  bouclier:['Tu gardes ton élan et bloques un choc. Un contre réussi te donne 1 énergie.', 'Tu renvoies le choc à ton adversaire.'],
  ancre:['Tu t’immobilises jusqu’à la fin du tour et bloques Échange. Un contre réussi te donne 1 énergie.', 'Tu immobilises aussi les rivaux autour de toi.'],
  tornade:['Tu attires brièvement les rivaux avant de les éjecter.', 'Tu attires les rivaux avant de les éjecter plus fort.'],
  glace:['Tu crées une plateforme de glace jusqu’au tour suivant et tu perds 25 points de dégâts.', 'La glace forme un pont plus large au-dessus de la soupe.'],
  portail:['Tu te téléportes du côté visé, même derrière un mur, et tu bouscules les rivaux proches de la sortie.', 'Tu laisses un passage entre ton départ et ton arrivée.'],
  gant:['Vise le bas pour soulever, le haut pour rabattre. Contre un mur, +16 dégâts.', 'Tu donnes un deuxième coup juste après le premier.'],
  retour:['Tu pars dans la direction visée puis tu reviens au point de départ.', 'Tu frappes beaucoup plus fort sur le trajet du retour.'],
  essaim:['Vise un rival. Un insecte le poursuit pour le piquer.', 'Un deuxième insecte poursuit un autre rival s’il y en a un.']
};
const purpose={
  ricochet:'3 rebonds',piment:'Choc renforcé',filet:'Relie 2 rivaux',
  enclume:'Frappe au sol',bombe:'Explose ici',fusee:'Fonce tout droit',ballon:'Plane et refroidit',
  ressort:'Rebondis au sol',geant:'Fonce et écrase',aimant:'Attire les rivaux',echange:'Prends sa place',
  bouclier:'Bloque un choc',ancre:'Reste sur place',tornade:'Repousse autour',glace:'Sol et −25 %',
  portail:'Surgis et pousse',gant:'Frappe devant',retour:'Fais demi-tour',essaim:'Vise un rival'
};
const cardName=q=>q.or?dore(q.k):CARTES[q.k].name;
function draft(c) {
  const b=$('discard'), two=G.plan.beat===2;
  b.classList.remove('active');b.hidden=two;
  if(!two){
    b.disabled=!G.sim.routes[c.id]?.some(Boolean);
    b.textContent=b.disabled?'Élan libre':'Viser l’anneau';
  }
  const turn=G.sim.round+(two?0:1);
  $('nextCard').textContent=G.sim.duel?'Mort subite '+(turn-G.sim.duelStart)+'/'+(G.sim.duelEnd-G.sim.duelStart):'Tour '+turn+(two?' · 1 action':'');
  $('energy').innerHTML='<span>ϟ '+c.energy+'/6</span><div>'+Array.from({length:6},(_,i)=>'<i class="'+(i<c.energy?'lit':'')+'"></i>').join('')+'</div>';
  $('energy').setAttribute('aria-label',c.energy+' énergies sur 6. Recharge de 1 et bonus de 1 si tu infliges des dégâts.');
}
const sheet=$('cardSheet');
function charged(c,q){return q.k==='piment' && c.spice>0;}
function unavailable(c,i){return charged(c,c.hand[i])?'Piment déjà actif · Choisis une autre carte':'Énergie insuffisante · Choisis une autre carte';}
function inspectCard(i){
  if(G.mode!=='plan'||G.paused||G.plan.beat!==2||hold||G.drag||G.plan.wait)return;
  const c=G.sim.chars[G.cur],q=c.hand[i],d=CARTES[q.k],missing=d.cost-c.energy;
  G.paused=true;
  $('sheetKind').textContent=(q.once?'Légendaire · Usage unique':d.cost?'Coût · '+d.cost+' énergie'+(d.cost>1?'s':''):'Gratuit')+' · Temps en pause';
  $('sheetTitle').textContent=cardName(q);
  $('sheetBody').innerHTML=`<div class="previewCard${q.or?' golden':''}" data-family="${d.famille}">${deckPic(q.k)}<div>${d.detail||rulesCard[q.k][0]}</div></div>`+
    (q.or?'<div class="goldEffect">★ '+rulesCard[q.k][1]+'</div>':'')+
    (charged(c,q)?'<p>Déjà actif. Garde ton énergie pour un autre pouvoir.</p>':missing>0?`<p>Il te manque ${missing} énergie${missing>1?'s':''}. Tu en regagnes 1, ou 2 si tu infliges des dégâts.</p>`:d.direct?'<p>Un appui bref suffit. Tu n’as pas besoin de viser.</p>':'<p>Glisse depuis cette carte vers la cible, puis relâche.</p>')+
    '<div class="afterPlay">'+(q.once?'Carte de caisse gratuite. Elle disparaît après usage.':q.or?'Le bonus doré disparaît après usage. Tu gardes la carte.':d.cost?'Tu gardes cette carte. Tu paies uniquement quand tu la joues.':'Tu peux utiliser ce pouvoir même à zéro énergie.')+'</div>';
  sheet.showModal();sheet.scrollTop=0;
}
function closeSheet(){sheet.close();G.paused=false;$('hint').textContent=threatTip();}
sheet.oncancel=e=>{e.preventDefault();closeSheet();};
$('sheetBack').onclick=closeSheet;
$('cartes').onkeydown=e=>{
  if(e.target.matches('.carte') && (e.key==='Enter'||e.key===' ')){
    e.preventDefault();
    const i=+e.target.dataset.i;
    if(e.key==='Enter' && e.target.classList.contains('direct') && G.mode==='plan' && !G.paused && G.plan.beat===2 && Elan.usable(G.sim.chars[G.cur],i)){
      card(i);pull(0,-PULL);release();
    }else inspectCard(i);
  }
};
$('discard').onclick=()=>{
  const p=G.plan;
  if(G.mode==='plan'&&!G.paused&&!hold&&!G.drag&&p.elan&&p.beat===1&&!p.wait)ringAssist(p.assist);
};
function showHand(c){
  const pane=$('cartes');
  pane.style.setProperty('--count',c.hand.length);
  const slot=(q,i)=>{
    const d=CARTES[q.k],cost=d.cost,locked=cost>c.energy || charged(c,q);
    const label=charged(c,q)?'Actif':q.once?'Unique':cost?'ϟ '+cost:'Gratuit';
    return `<div data-family="${d.famille}" class="carte ${q.k}${d.direct?' direct':''}${q.or?' or':''}${locked?' locked':''}" role="button" tabindex="0" data-i="${i}" data-k="${q.k}" aria-label="${cardName(q)}, ${d.direct?'appui direct':'glisser pour viser'}, ${label}${locked && !charged(c,q)?', énergie insuffisante':''}" aria-pressed="false">
      <em>${charged(c,q)?'Actif':locked?'Manque '+(cost-c.energy)+' ϟ':(d.direct?'● ':'➤ ')+label}</em>${deckPic(q.k)}<b>${d.name}</b><span>${q.or?d.or:purpose[q.k]||d.info}</span></div>`;
  };
  const group=base=>c.hand.map((q,i)=>(i<2||!!q.once)===base?slot(q,i):'').join('');
  pane.innerHTML='<div class="freeSkills">'+group(true)+'</div><div class="paidSkills">'+group(false)+'</div>';
  pane.classList.toggle('noPaid',!c.hand.some(q=>CARTES[q.k].cost));
}
function card(i) { const p = G.plan, q = G.sim.chars[G.cur].hand[i]; p.i = i; p.k = q.k; p.or = q.or; for (const e of $('cartes').querySelectorAll('.carte')) e.setAttribute('aria-pressed', +e.dataset.i === i); }
const cardInfo = () => { const p = G.plan; return p.k ? `${p.or ? dore(p.k) : CARTES[p.k].name} : ${(p.or ? CARTES[p.k].or : CARTES[p.k].info).toLowerCase()}` : playTip; };
const PULL = 105;
/** Glissement en cours, en pixels depuis le point de départ. */
function pull(dx, dy) {
  const p = G.plan, c = G.sim.chars[G.cur], l = Math.hypot(dx, dy);
  if(p.assist!==undefined){
    delete p.assist; $('hold').textContent='Rester'; draft(c);
  }
  p.wait = 0; if (l < 12) { p.v = p.u = p.path = p.vise = null; return; }
  const q = Math.min(1, l / PULL), x = dx / l, y = dy / l, k = G.sim.vMax * q; Object.assign(p, { dx: x, dy: y, q: p.beat === 1 ? q : .8 }); if (p.beat === 1) { p.v = { x: x * k, y: y * k }; p.path = G.sim.path(c, { v: p.v }); p.stop = Math.round(G.sim.gel * 20); } else {
    if (!p.k)return;
    if (!Elan.usable(c,p.i)){
      p.u=p.path=p.vise=null;
      $('hint').textContent=unavailable(c,p.i);
      return;
    }
    p.u = CARTES[p.k].direct?{x:0,y:-1}:{x,y}; p.vise = G.sim.vise(c, { k: p.k, or: p.or, u: p.u }, G.velOf); p.path = p.vise.pts; p.stop = 99;
    const danger=!!p.path.fall, low=!danger && G.sim.nextSoup<G.sim.soup && p.path.length>1 && p.path[p.path.length-1][1]>=G.sim.nextSoup-8;
    const n=p.vise.foes.length,first=p.vise.foes[0];
    let hint=p.or?CARTES[p.k].or:CARTES[p.k].info;
    if(danger)hint=c.rescue?'Grappin utilisé si chute':'Chute fatale !';
    else if(low)hint='La soupe va monter ici !';
    else if(n===1 && first.blocked)hint='Cible protégée';
    else if(n===1 && first.contact)hint=first.dy<-.22?'Soulève la cible':first.dy>.22?'Rabat la cible':'Pousse de côté';
    else if(n)hint=n>1?n+' cibles possibles':'1 cible possible';
    $('hint').textContent=CARTES[p.k].name+' · '+hint; }
  const i=p.path.ring, kind=G.sim.arenaKind;
  if(i!==undefined && (p.beat===2 || p.path.contact<=Math.ceil(G.sim.gel/DT))){
    const warn=p.beat===2 && p.path.fall?(c.rescue?' · Grappin':' · Chute fatale !'):'';
    $('hint').textContent=RINGS[kind].name+' · '+ringEffect(kind,c,G.sim.rings[i])+warn;
  }else if(p.beat===1)$('hint').textContent='Élan · '+Math.round(q*100)+' %';
  if(p.path.breaks && (p.beat===2 || p.path.firstBreak<=Math.ceil(G.sim.gel/DT)))$('hint').textContent='Barre orange · Elle va casser !';
  if(fallsBeforeChoice(p))$('hint').textContent=waterRisk(c);

}
/** Doigt levé : on part après un court instant, sauf si on retouche. */
const fallsBeforeChoice=p=>p.path?.fall && (p.beat===2 || p.path.fall<=Math.ceil(G.sim.gel/DT));
const waterRisk=c=>c.rescue?'Chute · Grappin de secours':'Chute fatale !';
function release() { const p = G.plan; p.pull = false; if (!p.path) {
    $('hint').textContent=p.beat===1?launchHint():!Elan.usable(G.sim.chars[G.cur],p.i)?unavailable(G.sim.chars[G.cur],p.i):cardInfo();return;
  } p.wait = p.wait0 = set.essai < 3 ? 1.1 : .7; $('hint').textContent = fallsBeforeChoice(p)?waterRisk(G.sim.chars[G.cur])+' · Retouche !':'Ça part ! Retouche pour corriger'; }
function next() {
  if (!G.queue.length && G.net) { G.mode = 'await'; $('panel').classList.add('down'); hud(); Net.mine(G.plans[Net.slot]); return; }
  if (!G.queue.length && G.sim.elan) { G.mode = 'ready'; G.wait = .12; hud(); return; }
  if (!G.queue.length) { G.mode = 'ready'; G.wait = G.many ? .7 : G.speed > 1 ? .5 : .15; if (G.many) say('Tout le monde regarde !', 900); $('panel').classList.add('down'); hud(); return; }
  G.cur = G.queue.shift(); const v = G.sim.chars[G.cur].veg;
  if (G.many) { G.mode = 'pass'; $('panel').classList.add('down'); $('pass').style.setProperty('--c', v.col); $('passImg').src = face(v, 'win'); $('passName').textContent = G.sim.chars[G.cur].alive ? `${v.le} joue` : `Fantôme : ${v.name.toLowerCase()}`; show('pass', true); } else plan();
}
function plan() {
  if (G.sim.elan) return planElan();
  show('pass', false); const c = G.sim.chars[G.cur];
  if (!c.alive) { // éliminé, mais pas parti : une tomate à lâcher du ciel
    G.plan = { ghost: true, first: 'jump', m: 'saut', jump: null, shot: null, w: 'tomate', at: null }; G.mode = 'plan'; G.drag = G.knob = null; G.gens = {}; G.reach = []; G.left = G.full = G.net ? Math.min(8, Net.limit()) : +set.time || G.sim.fast ? 8 : Infinity; $('panel').classList.remove('down'); $('panel').classList.add('ghost'); step(2); hud(); return;
  }
  $('panel').classList.remove('ghost'); let w = G.lastW[G.cur] || 'tomate'; if (!(c.ammo[w] > 0)) w = 'tomate';
  G.plan = { first: G.lastF[G.cur] || 'jump', m: 'saut', jump: null, shot: null, w, at: null, high: false }; G.mode = 'plan'; G.drag = G.knob = null; G.gens = {}; travel('saut'); G.left = G.full = G.net ? Net.limit() : G.tuto ? Infinity : G.sim.fast ? (G.sim.round ? 8 : 16) : G.sim.round === 0 || !+set.time ? Infinity : +set.time; $('panel').classList.remove('down'); step(G.plan.first === 'jump' ? 1 : 2); hud(); if (G.tuto) { if (G.sim.round) say(G.sim.round === 1 ? 'Bien joué !' : 'Encore un coup !', 1100, 'Essaie une autre arme'); } else if (G.sim.round) say(`Manche ${G.sim.round + 1}`, 900);
}
function commit() { if (G.mode !== 'plan') return; const p = G.plan; if (p.elan) { hold=padMove=G.drag=null; pad.classList.remove('on'); G.plans[G.cur] = p.v ? { v: p.v } : p.u ? { i: p.i, u: p.u } : null; if (p.beat === 2 && set.essai < 9) { set.essai++; save(); } $('hint').textContent = ''; $('pad').classList.add('busy'); G.mode = 'wait'; return next(); } if (p.ghost) { G.plans[G.cur] = { first: p.first, m: 'saut', jump: null, shot: null, w: 'tomate', drop: p.shot ? { x: p.at.x } : null }; G.drag = null; G.mode = 'wait'; return next(); } G.plans[G.cur] = { first: p.first, m: p.m, jump: p.jump, shot: p.shot, w: p.w }; G.lastF[G.cur] = p.first; G.lastW[G.cur] = p.w; G.drag = null; if (set.tut < 2 && p.shot) { set.tut++; save(); } G.mode = 'wait'; next(); }
/** En ligne : tous les plans sont connus, on lance la manche. */
function fireNow() { if (G.mode === 'plan') { G.drag = null; $('panel').classList.add('down'); } G.mode = 'ready'; G.gen = null; G.think = []; G.wait = .25; }
function flow(dt) {
  if (G.net && (G.mode === 'await' || G.mode === 'plan')) Net.tick();
  if (G.mode === 'plan' && G.plan.elan && G.plan.wait > 0 && (G.plan.wait -= dt) <= 0) return commit();
  if (G.mode === 'plan') { G.left -= dt; if (G.left <= 0) { say('Temps écoulé !', 700); commit(); } }
  const rg = G.mode === 'plan' && G.gens[G.plan.m];
  if (rg && !rg.done) { // les endroits atteignables, du plus proche au plus lointain
    const end = performance.now() + 5; let q; do q = rg.it.next(); while (!q.done && performance.now() < end); if (q.value) G.reach = rg.out = q.value;
    if (q.done) { rg.done = true; const p = G.plan; if (p.jt && p.jump) { goTo(p.jt.x, p.jt.y); beats(); } else if (G.step === 1) hint(); } return;
  }
  if (G.think && (G.gen || G.think.length) && (['plan','pass','ready','await'].includes(G.mode) || G.mode==='resolve' && G.fore && G.sim.beat===1)) { // les bots réfléchissent par tranches de quelques ms, pour ne pas faire saccader l'image
    const quick=rush(), brain=G.fore||G.sim, to=G.fore?G.ahead:G.plans;
    const end = performance.now() + (quick ? rushTime() : G.mode==='resolve' ? 5 : G.mode === 'ready' || G.mode === 'await' ? 9 : G.fore ? 8 : L.hi ? 5 : 3);
    do { if (!G.gen) { if (!G.think.length) break; G.genI = G.think.shift(); G.gen = brain.thinking(G.genI, quick ? 0 : +set.lvl, Math.random); } const r = G.gen.next(); if (r.done) { to[G.genI] = r.value; G.decided[G.genI] = true; G.gen = null; } } while (performance.now() < end);
    if (G.mode === 'ready' && (G.gen || G.think.length)) return;
  }
  if(G.sim.elan && G.sim.phase==='freeze' && G.mode==='plan')readIntents();
  if(G.wait>0 && rush())G.wait=Math.min(G.wait,.001);
  if (G.wait > 0 && (G.wait -= dt) <= 0) {
    if (G.mode === 'intro') newRound();
    else if (G.mode === 'ready') { G.mode = 'resolve'; autoView(); hot.length = 0; G.acc = 0; G.n = 0; G.fin = G.tuto || calm || rush() || (G.sim.elan && G.sim.phase==='plan') ? null : G.sim.finale(G.plans); foresee(); G.sim.play(G.plans); }
    else if (G.mode === 'over') ending();
  }
  if (G.mode !== 'menu') clock();
}
function endRound() {
  if (G.net && G.result) { const st = G.result; G.result = null; if (!G.sim.same(st)) { const log = [...G.sim.log.slice(1, -1), st.cuts]; G.sim.load(st); redraw(log); } else G.sim.load(st); hud(); }
  if (G.sim.phase === 'over') { const late=rush(); G.mode = 'over'; G.wait = late ? .5 : 1.7; $('msg').textContent = ''; show('vent', false); if (!G.net && !G.sim.elan && set.games < 3) { set.games++; save(); } if (G.sim.winner >= 0) Voix.dit('youpi', G.sim.chars[G.sim.winner].veg.id, .3, .25); const w = G.sim.winner; if (w >= 0) { G.wins[w] = (G.wins[w] || 0) + 1; } w >= 0 && (G.who[w] === 'j' || !G.humans) ? Snd.win() : Snd.lose(); hud(); }
  else { G.mode = 'between'; newRound(); }
}
/** Remet le terrain et son dessin d'accord avec l'hôte. */
function redraw(log) {
  G.sim.replay(log); G.holes = []; const ev = G.sim.events; G.sim.events = []; buildTerrain();
  for (const e of ev) if (e.t === 'carve') crater(e.x - e.r, e.y - e.r, e.x + e.r, e.y + e.r, Art.E(e.x, e.y, e.r, e.r), m => Art.E(e.x, e.y, e.r + m, e.r + m)); else if (e.t === 'carveRect') { const q = m => { const p = new Path2D(); p.roundRect(e.x0 - m, e.y0 - m, e.x1 - e.x0 + 2 * m, e.y1 - e.y0 + 2 * m, 4 + m); return p; }; crater(e.x0, e.y0, e.x1, e.y1, q(0), q); } else if (e.t === 'crumb') { G.holes.push([e.runs]); crumb(e.runs); }
}
/** Retour en cours de partie, après une coupure ou un rechargement. */
function restore({ st, log }) { G.sim.load(st); redraw(log); G.sim.load(st); V.soup = st.s; hud(); G.wait = 0; if (st.p === 'over') { G.mode = 'over'; G.wait = .6; } else newRound(); }
/** Le prénom en ligne, sinon le légume. */
function called(c) { return G.names && G.names[c.id] !== 'Bot' ? G.names[c.id] : c.veg.le; }
function ending() {
  $('endS').hidden = G.tuto; $('best').hidden = true; if (G.tuto) { $('endT').textContent = 'Tu sais jouer !'; $('endImg').src = face(G.sim.chars[0].veg, 'win'); $('again').hidden = false; $('again').textContent = 'Vraie partie'; $('toMenu').textContent = 'Menu'; return show('end', true); } $('again').textContent = 'Revanche';
  if (G.best && G.best.by >= 0) { $('best').hidden = false; $('best').textContent = `Plus beau coup : ${G.best.t.replace(' !', '').toLowerCase().replace('k.o.', 'K.O.')} (${G.names ? G.names[G.best.by] : G.sim.chars[G.best.by].veg.name})`; }
  const w = G.sim.winner, cs = [...G.sim.chars].sort((a, b) => (b.id === w) - (a.id === w) || (b.round || 99) - (a.round || 99) || (b.fell || 0) - (a.fell || 0) || b.dealt - a.dealt);
  $('endT').textContent = w >= 0 ? `${called(cs[0])} gagne${G.sim.onPoints?' aux points':''} !` : 'Tout le monde en purée !'; $('endImg').src = face(cs[0].veg, w >= 0 ? 'win' : 'hurt');
  if(solo() && w>=0){ // la place du joueur, surtout quand la fin s'est jouée sans lui
    const me=G.who.indexOf('j'),rank=cs.findIndex(c=>c.id===me)+1,el=document.createElement('small');
    if(rank>1){el.textContent=`Tu finis ${rank}e sur ${cs.length}`;$('endT').append(el);}
  }
  $('endS').innerHTML = '<tr><th>Légume</th><th>Dégâts</th><th>K.O.</th><th>Victoires</th></tr>' + cs.map(c => `<tr${c.id === w ? ' class="win"' : ''}><td>${G.names ? G.names[c.id] : c.veg.name}</td><td>${c.dealt}</td><td>${c.kills}</td><td>${G.wins[c.id] || 0}</td></tr>`).join(''); $('again').hidden = false; $('toMenu').textContent = 'Menu'; if (G.net) { Net.over(); Net.endButtons(); } show('end', true);
}

// ---------- commandes ----------
/** Viser en touchant la cible (un fantôme n'a que ce geste). */
function cible() { return set.aim === 'cible' || !!(G.plan && G.plan.ghost); }
const spot = () => G.plan.jump && G.plan.first === 'jump' ? // d'où partira le tir
  { x: G.plan.land.x, y: G.plan.land.y } : G.sim.chars[G.cur];
function hint(t) {
  if (G.plan.ghost) { const p = G.plan; $('hint').textContent = !p.shot ? 'Touche là où lâcher ta tomate' : p.miss ? 'Elle tomberait dans la soupe' : 'Tire la poignée pour ajuster'; return beats(); }
  if (G.tuto && !t) { const p = G.plan, r = G.sim.round; t = G.step === 1 ? p.jump ? 'Bien ! Touche « Suivant »' : r ? 'Étape 1 : change de place si tu veux' : 'Étape 1 : touche où tu veux sauter' : !p.shot ? r ? 'Étape 2 : choisis une arme et vise' : 'Étape 2 : touche ton adversaire' : p.miss > 46 ? 'Cible cachée : choisis une autre arme' : 'Parfait ! Touche « Prêt ! »'; }
  const p = G.plan, g = G.gens[p.m], none = g && g.done && !g.out.length;
  $('hint').textContent = t || (G.step === 1 ? none ? p.m === 'grappin' ? 'Rien à accrocher d’ici' : 'Aucun endroit sûr d’ici' : p.jump ? p.land?.soup ? waterRisk(G.sim.chars[G.cur]) : 'Tire la poignée pour ajuster' : p.m === 'grappin' ? 'Touche là où tu veux grimper' : 'Touche là où tu veux aller'
    : !cible() ? p.shot ? 'Attrape la poignée pour affiner' : 'Glisse en arrière pour viser' : !p.shot ? 'Touche ta cible' : p.miss > 46 ? G.sim.chars[G.cur].ammo.carotte && p.w!=='carotte' ? 'Obstacle · la carotte perce la terre' : WEAPONS[p.w].speed ? 'Un obstacle gêne le tir' : 'Obstacle : essaie une autre arme' : 'Tire la poignée pour ajuster'); beats();
}
/** Choisit une façon de se déplacer et cherche où elle mène. */
function travel(m) { G.plan.m = m; const c = G.sim.chars[G.cur]; if (!G.gens[m]) G.gens[m] = { it: G.sim.reaching(c.x, c.y, m === 'ressort' ? 2 : 1, m), out: [], done: false }; G.reach = G.gens[m].out; }
const beatOf = n => (G.plan.first === 'shot') === (n === 1) ? 2 : 1, last = () => beatOf(2) === G.step; // étape (1 = saut, 2 = tir) jouée au temps n
/** Les deux temps du tour : ce qu'on fait d'abord, ce qu'on fait ensuite. */
function beats() {
  const p = G.plan; if (p.ghost) {
    for (const n of [1, 2]) { const el = $('beat' + n), on = (p.first === 'shot') === (n === 1); el.dataset.act = 'shot'; el.classList.toggle('set', true); el.classList.toggle('now', on); el.lastElementChild.hidden = true; el.firstElementChild.innerHTML = `<b>${n === 1 ? '1er' : '2e'} temps</b>`; el.firstElementChild.setAttribute('aria-label', `Lâcher au ${n === 1 ? 'premier' : 'deuxième'} temps`); }
    $('ready').textContent = p.shot ? 'Lâcher !' : 'Passer'; $('ready').classList.toggle('go', !!p.shot); $('arc').hidden = true; return;
  } for (const n of [1, 2]) {
    const act = (p.first === 'shot') === (n === 1) ? 'shot' : 'jump', el = $('beat' + n), on = !!p[act]; el.dataset.act = act; el.classList.toggle('set', on); el.classList.toggle('now', G.step === (act === 'jump' ? 1 : 2));
    el.firstElementChild.innerHTML = `<i>${n}</i>${on ? `<img alt="" src="${thumb('w', act === 'jump' ? p.m : p.w, '')}">` : `<b>${act === 'jump' ? 'Saut' : 'Tir'}</b>`}`;
 el.firstElementChild.setAttribute('aria-label', `${n === 1 ? 'Premier' : 'Deuxième'} temps : ${act === 'jump' ? 'saut' : 'tir'}, ${on ? 'prêt' : 'rien de prévu'}`); el.lastElementChild.hidden = !on;
  }
  const act = G.step === 1 ? p.jump : p.shot, any = p.jump || p.shot, r = $('ready'), t = last() ? any ? 'Prêt !' : 'Passer' : act ? 'Suivant' : 'Passer'; if (r.textContent !== t) r.textContent = t; r.classList.toggle('go', !!(last() ? any : act));
  const arc = $('arc'), on = G.step === 2 && cible() && !!p.shot && !WEAPONS[p.w].speed; arc.hidden = !on; arc.setAttribute('aria-pressed', !!p.high); arc.lastElementChild.textContent = p.high ? 'Cloche' : 'Tendu';
}
function step(n) { G.step = n; if (G.view !== 'all') autoView(); // la vue d'ensemble, elle, reste d'une étape à l'autre
  $('panel').dataset.step = n; arms(G.sim.chars[G.cur]); hint(); }
/** Choix de l'étape : les façons de se déplacer, ou les armes. */
function arms(c) {
  if (G.plan && G.plan.ghost) { $('arms').className = 'note'; $('arms').innerHTML = `<img alt="" src="${thumb('w', 'fantome', '')}"><p>Tu es éliminé, mais tu hantes la partie : une tomate par tour.</p>`; return; }
  const groups=[['tomate','pois','asperge'],['citrouille','carotte','artichaut'],['pasteque','mais','haricot'],['banane','noix','ail']];
  const go = G.plan && G.step === 1, n = k => c.ammo[k] === Infinity ? '∞' : c.ammo[k] || 0; $('arms').className = go ? 'moves' : G.sim && G.sim.arms ? 'few' : ''; $('arms').style.setProperty('--n', G.sim && G.sim.arms ? G.sim.arms.filter(k => (go ? MOVES : WEAPONS)[k]).length : go ? 3 : 6);
  $('arms').innerHTML = (go ? TRIPS : groups.flat()).filter(k => !G.sim || !G.sim.arms || G.sim.arms.includes(k)).map(k => `<button data-group="${groups.findIndex(g=>g.includes(k))}" data-k="${k}" title="${(MOVES[k] || WEAPONS[k]).info}" aria-label="${(MOVES[k] || WEAPONS[k]).name}" aria-pressed="${!!G.plan && (go ? G.plan.m : G.plan.w) === k}" ${c.ammo[k] > 0 ? '' : 'disabled'}><img alt="" src="${thumb('w', k, '')}">${go ? `<b>${MOVES[k].name}</b>` : ''}<span>${n(k)}</span></button>`).join('');
}
/** Refait la trajectoire. En mode « cible », le tir est recalculé pour passer par le viseur, même si le point de départ a changé. */
function aimPath() {
  const p = G.plan, o = spot();
  if (p.ghost) { if (!p.at) { p.shot = p.path = p.hit = null; return; } const q = G.sim.fall(p.at.x); p.at.y = q.y; p.shot = { x: 0, y: 1 }; p.path = []; for (let y = Math.max(-40, V.y); y < q.y; y += 42) p.path.push([p.at.x, y]); p.path.push([q.x, q.y]); p.hit = q.end === 'boom' ? [q.x, q.y] : null; p.miss = q.end === 'boom' ? 0 : 99; return; }
  if (cible()) { if (!p.at) { p.shot = p.path = p.hit = null; p.miss = 0; return; } const q = G.sim.aim(p.w, o, p.at, p.high, G.cur, !(G.drag && G.drag.on)); p.shot = q.shot; p.path = q.t.pts; p.miss = q.miss; p.hit = q.t.end === 'boom' ? [q.t.x, q.t.y] : null; return; }
  p.at = null; p.miss = 0; if (!p.shot) { p.path = null; return; } const t = G.sim.trace(p.w, o.x, o.y, p.shot, G.cur, [], 1 / G.sim.slow); p.path = t.pts; p.hit = t.end === 'boom' ? [t.x, t.y] : null;
}
const pullMax = () => clamp(Math.min(innerWidth, innerHeight) * .42, 130, 230);
/** Étape du saut : l'endroit atteignable le plus proche du point (x, y) du monde. Toucher son légume annule. */
function goTo(x, y) {
  const p = G.plan, c = G.sim.chars[G.cur]; p.jt = { x, y }; let best = null, bd = 1e9;
  if (Math.hypot(c.x - x, c.y - y) > 26) for (const q of G.reach || []) { const z = Math.hypot(q.x - x, (q.y + R * .6 - y) * .85); if (z < bd) { bd = z; best = q; } }
  if (p.jump !== (best && best.v)) { p.jump = best && best.v; p.land = best && best.land; if (best) actors[G.cur].dir = best.x < c.x ? -1 : 1; if (p.first === 'jump' && p.shot && !(G.drag && G.drag.on)) aimPath(); }
}
/** Étape du tir : pose le viseur, aimanté par les adversaires. */
function aimTo(x, y, pull) {
  const p = G.plan, f = [...G.sim.chars.filter(c => c.alive && c.id !== G.cur), ...G.sim.props.filter(o => o.k === 'tonneau')].map(c => ({ c, d: Math.hypot(c.x - x, c.y - 6 - y) * V.z })).sort((a, b) => a.d - b.d)[0];
  p.at = f && f.d < pull ? { x: f.c.x, y: f.c.y - 5 } : { x: clamp(x, -60, G.sim.W + 60), y: clamp(y, -100, G.sim.soup) }; aimPath();
}
function drag(e) {
  const d = G.drag, p = G.plan, x = e.clientX, y = e.clientY;
  if (d.kind === 'elan') { if (G.mode === 'plan') { d.on = true; pull(x - d.x, y - d.y); } return; }
  if (d.kind === 'pan') { const mx = x - d.lx, my = y - d.ly; if (!d.on && Math.hypot(x - d.x, y - d.y) < 9) return; d.on = true; d.lx = x; d.ly = y; panBy(mx, my); return; }
  if (G.mode !== 'plan') return;
  if (d.kind === 'cible') { // la poignée avance d'autant que le doigt
    if (!d.on) { if (Math.hypot(x - d.x, y - d.y) < 4) return; d.on = true; const t = G.step === 1 ? p.land : p.at; d.t = { x: t.x, y: t.y }; }
    const v = Math.hypot(x - d.lx, y - d.ly), f = (d.touch ? v < 2.5 ? .55 : v > 14 ? 1.35 : 1 : 1) / V.z; d.t.x += (x - d.lx) * f; d.t.y += (y - d.ly) * f; d.lx = x; d.ly = y; // lent = précis, rapide = loin
    d.t.x = clamp(d.t.x, -40, G.sim.W + 40); d.t.y = clamp(d.t.y, -90, G.sim.soup);
    G.step === 1 ? goTo(d.t.x, d.t.y) : aimTo(d.t.x, d.t.y, 13); return;
  }
  const max = pullMax(), top = G.sim.shotMax, k = G.knob;
  if (d.kind === 'fine') { // poignée : même geste, trois fois plus précis
    const f = top / max * .33; let vx = d.base.x - (x - d.x) * f, vy = d.base.y - (y - d.y) * f; const q = Math.hypot(vx, vy) || 1; if (q > top) { vx *= top / q; vy *= top / q; }
    p.shot = { x: vx, y: vy }; k.x1 = x; k.y1 = y; k.k = Math.min(1, q / top); d.on = true; aimPath(); return;
  }
  const dx = d.x - x, dy = d.y - y, l = Math.hypot(dx, dy); if (l < 14) { if (d.on) { p.shot = null; aimPath(); } return; }
  const q = Math.min(1, l / max); G.knob = { x0: d.x, y0: d.y, x1: d.x - dx / l * q * max, y1: d.y - dy / l * q * max, k: q }; p.shot = { x: dx / l * q * top, y: dy / l * q * top }; d.on = true; aimPath();
}
const st = $('stage');
const fingers = new Map(); let pinch = null;
const canPan = () => G.sim && G.mode !== 'menu' && G.mode !== 'pass' && !G.paused;
st.addEventListener('pointerdown', e => {
  Snd.on(); if (!canPan()) return; e.preventDefault(); try { st.setPointerCapture(e.pointerId); } catch (_) { /* pointeur déjà levé */ }
  const x = e.clientX, y = e.clientY; fingers.set(e.pointerId, { x, y });
  if (fingers.size === 2) { // deux doigts : zoomer et déplacer. Une visée commencée par le premier doigt est annulée.
    if (G.drag && G.drag.on && (G.drag.kind === 'aim' || G.drag.kind === 'fine')) { G.plan.shot = G.drag.before; G.knob = G.drag.knob; aimPath(); hint(); } G.drag = null; const [a, b] = fingers.values(); pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: C.z, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return;
  }
  if (G.drag || fingers.size > 2) return; const ed = (G.edge || []).find(q => Math.hypot(q.x - x, q.y - y) < 25);
  if (ed && G.mode === 'plan') { fingers.delete(e.pointerId); Snd.tap(); if (G.step === 2 && cible()) { aimTo(ed.c.x, ed.c.y, 30); if (G.view === 'free') autoView(); hint(); return; } G.view = 'free'; G.look = { x: ed.c.x, y: ed.c.y, z: Math.max(C.z, V.near * .8) }; $('view').textContent = 'Recentrer'; return; }
  // Sur petit écran, privilégier la cible la plus proche du doigt au début du geste.
  const dist=o=>Math.hypot((o.x-V.x)*V.z-x,(o.y-V.y)*V.z-y);
  const cat=G.mode==='plan' && G.plan.elan && e.button!==2;
  const mineDist=cat?dist(G.sim.chars[G.cur]):Infinity;
  const target=cat && G.plan.beat===1?G.sim.rings.findIndex(r=>dist(r)<Math.min(34,mineDist)):-1;
  const k = G.knob, mine = target<0 && mineDist<48, point = G.mode === 'plan' && !G.plan.elan && e.button !== 2 && (G.step === 1 || cible()), g = point && grip(), hold = g && (Math.hypot(g.gx - x, g.gy - y) < 34 || Math.hypot(g.x - x, g.y - y) < 26), plan2 = G.mode === 'plan' && G.step === 2 && e.button !== 2 && !point, fine = plan2 && G.plan.shot && k && Math.hypot(k.x1 - x, k.y1 - y) < 42;
  G.drag = { target, id: e.pointerId, touch: e.pointerType !== 'mouse', tap: point, side: g ? g.s : 0, kind: mine ? 'elan' : hold ? 'cible' : !plan2 ? 'pan' : fine ? 'fine' : 'aim', x, y, lx: x, ly: y, base: fine && { ...G.plan.shot }, before: plan2 ? G.plan.shot : null, knob: k && { ...k } }; if (mine) { G.plan.pull = true; pull(0, 0); }
});
st.addEventListener('contextmenu', e => e.preventDefault());
st.addEventListener('wheel', e => { if (!canPan()) return; e.preventDefault(); zoomAt(e.clientX, e.clientY, C.z * Math.exp(-e.deltaY * .0013)); }, { passive: false });
let moved = null; // un seul calcul par image, même avec un écran à 240 Hz
st.addEventListener('pointermove', e => {
  V.mt = e.clientX / innerWidth * 2 - 1; const f = fingers.get(e.pointerId); if (f) { f.x = e.clientX; f.y = e.clientY; }
  if (pinch && fingers.size === 2) { const [a, b] = fingers.values(), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; panBy(x - pinch.x, y - pinch.y); pinch.x = x; pinch.y = y; lookAt(); zoomAt(x, y, pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d); lookAt(); return; }
  if (!G.drag || e.pointerId !== G.drag.id) return; if (!moved) requestAnimationFrame(() => { const m = moved; moved = null; if (m && G.drag) drag(m); }); moved = { clientX: e.clientX, clientY: e.clientY };
});
const up = e => {
  fingers.delete(e.pointerId); if (pinch && fingers.size < 2) pinch = null;
  const d = G.drag; if (!d || e.pointerId !== d.id) return; if (G.mode === 'plan') {
    if (moved) { drag(moved); moved = null; } if (d.kind === 'elan') { G.drag = null; if(e.type==='pointercancel') pull(0,0); return release(); }
    if(!d.on && d.kind==='pan' && e.type==='pointerup' && G.plan.elan && G.plan.beat===1){
      const idx=d.target;
      if(idx>=0){ G.drag=null; return ringAssist(idx); }
    }
    if (d.tap && !d.on && d.kind === 'pan' && e.type === 'pointerup') { // simple toucher : c'est là qu'on va, ou qu'on tire
      const x = V.x + d.x / V.z, y = V.y + d.y / V.z; G.drag = null; G.step === 1 ? goTo(x, y) : aimTo(x, y, 36); if (G.step === 1 && G.plan.first === 'jump' && G.plan.at) aimPath(); Snd.tap(); hint();
    } else if (d.kind === 'cible') { G.drag = null; if (d.on && G.plan.at) aimPath(); hint();
    } else if (d.kind !== 'pan') { if (d.on) Snd.tap(); const p = G.plan, k = G.knob; if (p.shot && k) { const q = Math.hypot(p.shot.x, p.shot.y) || 1, m = pullMax() * q / G.sim.shotMax; k.x1 = clamp(k.x0 - p.shot.x / q * m, 26, innerWidth - 26); k.y1 = clamp(k.y0 - p.shot.y / q * m, 26, innerHeight - $('panel').offsetHeight - 26); } hint(); }
  } G.drag = null;
};
st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
// zone du pouce : même geste que sur le légume, sans rien cacher du terrain
const pad = $('pad'); let hold = null, readTap = null;
pad.addEventListener('pointerdown', e => { if (G.paused || e.button!==0 || e.target.closest('button') || G.mode !== 'plan' || !G.plan.elan || hold) return; e.preventDefault();
  readTap=null;
  const bounds=e.target.closest('.carte')?.getBoundingClientRect();
  if (G.plan.beat === 2) { const k = e.target.closest('.carte'); if (!k) return; card(+k.dataset.i); $('hint').textContent = cardInfo(); Snd.tap(); } Snd.on(); pad.setPointerCapture(e.pointerId); const r = pad.getBoundingClientRect(); hold = { at:performance.now(), id: e.pointerId, x: e.clientX, y: e.clientY, l: r.left, t: r.top, p: G.plan }; G.plan.pull = true;
  if(G.plan.beat===2){
    hold.bounds=bounds;
    const c=G.sim.chars[G.cur],nearest=G.sim.near(c,Infinity).sort((a,b)=>Math.hypot(a.x-c.x,a.y-c.y)-Math.hypot(b.x-c.x,b.y-c.y))[0];
    const dx=nearest?nearest.x-c.x:0,dy=nearest?nearest.y-c.y:-1,scale=PULL/(Math.hypot(dx,dy)||1);
    pull(dx*scale,dy*scale);
  }else pull(0,0);
  knobAt(0, 0); });
function knobAt(dx, dy) { const l = Math.hypot(dx, dy) || 1, k = Math.min(1, PULL / l); pad.classList.toggle('on', !!hold && !CARTES[G.plan?.k]?.direct); if (!hold) return; pad.style.setProperty('--x', hold.x - hold.l - 3 + 'px'); pad.style.setProperty('--y', hold.y - hold.t - 3 + 'px'); pad.style.setProperty('--dx', dx * k + 'px'); pad.style.setProperty('--dy', dy * k + 'px'); }
function returned(h,x,y){
  const r=h.bounds;
  if(!r || !h.moved)return false;
  const inside=x>=r.left && x<=r.right && y>=r.top && y<=r.bottom;
  // Un glissement court sur une grande carte PC vise aussi. Annuler seulement au retour.
  return inside && (h.outside || Math.hypot(x-h.x,y-h.y)<12);
}
let padMove = null; pad.addEventListener('pointermove', e => { if (!hold || e.pointerId !== hold.id) return; if(Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>=12)hold.moved=true; const b=hold.bounds;
  if(b && (e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom))hold.outside=true;
  if (!padMove) requestAnimationFrame(() => { const m = padMove; padMove = null; if (!m || !hold || hold.p !== G.plan || G.mode !== 'plan') return; if(returned(hold,hold.x+m[0],hold.y+m[1])){
    pull(0,0);$('hint').textContent='Relâche pour annuler';
  }else if(!hold.bounds || hold.moved)pull(m[0],m[1]);
  knobAt(m[0], m[1]); }); padMove = [e.clientX - hold.x, e.clientY - hold.y]; });
const padUp = e => {
  if(!hold || e.pointerId!==hold.id)return;
  const same=hold.p===G.plan && G.mode==='plan', d=[e.clientX-hold.x,e.clientY-hold.y];
  const tap=e.type==='pointerup' && !hold.moved && Math.hypot(...d)<12;
  const cancel=e.type!=='pointerup'||returned(hold,e.clientX,e.clientY);
  const quick=performance.now()-hold.at<420;
  hold=padMove=null;knobAt(0,0);
  if(!same || G.paused)return;
  if(cancel && G.plan.beat===2){
    pull(0,0);G.plan.pull=false;G.plan.k=null;
    for(const el of $('cartes').children)for(const card of el.children)card.setAttribute('aria-pressed','false');
    $('hint').textContent=threatTip();return;
  }
  if(tap && quick && G.plan.beat===2 && CARTES[G.plan.k].direct && Elan.usable(G.sim.chars[G.cur],G.plan.i)){
    pull(0,-PULL);release();return;
  }
  if(e.type==='pointerup' && !tap)pull(...d);else pull(0,0);
  release();
  if(tap && G.plan.beat===2)readTap=G.plan;
};
// Attendre le clic tactile. Sur les petits écrans, ouvrir dès pointerup
// enverrait ce même clic au bouton de fermeture sous le doigt.
pad.addEventListener('click',()=>{
  const plan=readTap;
  readTap=null;
  if(plan && plan===G.plan)inspectCard(plan.i);
});
pad.addEventListener('pointerup', padUp); pad.addEventListener('pointercancel', padUp);
$('hold').onclick = () => { if (G.mode !== 'plan' || !G.plan.elan) return; Snd.tap(); if(G.plan.assist===undefined) G.plan.v = G.plan.u = null; commit(); };
$('elanGo').onclick = () => { Snd.on(); Snd.tap(); set.essai = Math.max(1,set.essai); set.vu = 360; save(); show('elanHelp', false); launchElan(); };
$('arms').onclick = e => {
  const b = e.target.closest('button'); if (!b || G.mode !== 'plan') return; Snd.tap(); const k = b.dataset.k, p = G.plan; for (const o of $('arms').children) o.setAttribute('aria-pressed', o === b);
  if (G.step === 1) { if (p.m !== k) { p.jump = p.jt = null; travel(k); if (p.at) aimPath(); } hint(p.jump ? '' : MOVES[k].info); } else { p.w = k; aimPath(); hint(`${WEAPONS[k].name} : ${WEAPONS[k].info.toLowerCase()}`); }
};
$('arc').onclick = () => { if (G.mode !== 'plan') return; Snd.tap(); G.plan.high = !G.plan.high; aimPath(); hint(); };
const zoomStep = f => { if (!canPan()) return; Snd.tap(); const z = G.look ? G.look.z : C.z; G.view = 'free'; G.look = { x: G.look ? G.look.x : C.x, y: G.look ? G.look.y : C.y, z: clamp(z * f, V.fit * .7, 1.8) }; $('view').textContent = 'Recentrer'; };
$('zoomOut').onclick = () => zoomStep(1 / 1.45); $('zoomIn').onclick = () => zoomStep(1.45);
$('view').onclick = () => { Snd.tap(); if (G.view === 'auto') { G.view = 'all'; $('view').textContent = 'Recentrer'; } else autoView(); };
for (const n of [1, 2]) $('beat' + n).onclick = e => {
  const b = e.target.closest('button'); if (!b || G.mode !== 'plan') return; Snd.tap(); if (G.plan.ghost) { G.plan.first = n === 1 ? 'shot' : 'jump'; return beats(); } const act = $('beat' + n).dataset.act;
  if (b.classList.contains('x')) { G.plan[act] = null; if (act === 'shot') G.knob = G.plan.at = null; else G.plan.jt = null; aimPath(); } step(act === 'jump' ? 1 : 2);
};
$('swap').onclick = () => { if (G.mode !== 'plan' || G.plan.ghost) return; Snd.jump(); const p = G.plan; p.first = p.first === 'jump' ? 'shot' : 'jump'; if (!set.swap) { set.swap = 1; save(); } $('turn').classList.remove('flip'); void $('turn').offsetWidth; $('turn').classList.add('flip'); aimPath(); if (!p.jump && !p.shot) step(beatOf(1)); hint(p.first === 'jump' ? 'Tu sautes, puis tu tires' : 'Tu tires, puis tu sautes'); };
$('ready').onclick = () => { if (G.mode !== 'plan') return; Snd.tap(); if (G.plan.ghost || last()) commit(); else step(beatOf(2)); }; $('passOk').onclick = () => { Snd.on(); Snd.tap(); plan(); };

// ---------- menus ----------
function counts() {
  const cat=set.mode==='catapulte';
  show('collection',cat);show('online',!cat);
  document.querySelector('.who2').classList.toggle('solo',cat);
  $('nLocal').textContent = set.local; $('nBots').textContent = set.bots; $('tLocal').textContent = set.local > 1 ? 'joueurs' : 'joueur'; $('tBots').textContent = set.bots > 1 ? 'bots' : 'bot';
  const n = set.local + set.bots; for (const b of document.querySelectorAll('[data-n]')) { const [k, d] = b.dataset.n.split(','), v = set[k] + +d; b.disabled = v < (k === 'local' ? 1 : 0) || v > (k === 'local' ? 4 : 3); }
  $('sum').textContent = set.mode === 'catapulte' ? `${set.uni === 'hasard' ? 'Univers surprise' : UNI.find(u => u.id === set.uni).name} · ${clamp(set.bots, 1, 3)} bot${set.bots > 1 ? 's' : ''}` : `${set.uni === 'hasard' ? 'Univers surprise' : UNI.find(u => u.id === set.uni).name} · ${set.local > 1 ? set.local + ' joueurs' : ''}${set.local > 1 && set.bots ? ' et ' : ''}${set.bots ? `${set.bots} bot${set.bots > 1 ? 's' : ''} ${['mous', 'normaux', 'durs'][set.lvl].slice(0, set.bots > 1 ? 9 : -1).replace('normau', set.bots > 1 ? 'normau' : 'normal')}` : ''}`; $('play').disabled = n < 2; $('play').textContent = n < 2 ? 'Ajoute un bot' : 'Jouer'; $('lvlRow').hidden = !set.bots && !cat;
  if (cat) {
    $('nBots').textContent=clamp(set.bots,1,3);
    document.querySelector('[data-n="bots,-1"]').disabled=set.bots<=1;
    $('play').disabled=false; $('play').textContent='Jouer à Catapulte';
  } else $('play').textContent=n<2?'Ajoute un bot':set.mode==='eclair'?'Jouer en Éclair':'Jouer en Classique';
}
for (const b of document.querySelectorAll('[data-n]')) b.onclick = () => { const [k, d] = b.dataset.n.split(','), o = k === 'local' ? 'bots' : 'local'; if(set.mode==='catapulte' && k==='bots')set.bots=clamp(set.bots,1,3); set[k] += +d; if (set.local + set.bots > 4) set[o]--; if (set.local < 1) { set.local = 1; set.bots = 3; } save(); counts(); Snd.on(); Snd.tap(); if (k === 'local') newWorld(true, crowd()); };
function worlds() {
  $('worlds').innerHTML = [{ id: 'hasard', name: 'Surprise' }, ...UNI].map(u => `<button data-u="${u.id}" aria-pressed="${set.uni === u.id}">${u.pal ? `<img alt="" src="${postcard(u)}">` : '<b class="fat">?</b>'}<span>${u.name}</span></button>`).join('');
  if(set.mode==='catapulte'){
    const a=RINGS[set.uni];
    $('uNote').textContent=a?a.name+' · '+a.note:'Chaque univers a ses propres anneaux.';
    return;
  }
  $('uNote').textContent = set.uni === 'hasard' ? 'Un univers surprise à chaque partie' : UNI.find(u => u.id === set.uni).note;
}
function postcard(u) { // petite vue de l'univers, avec un bout de vrai terrain
  if (urls['u' + u.id]) return urls['u' + u.id]; const B = { ...u.pal[0], world: u.id, seed: 5, sx: .76, sy: .24 }, w = 220, h = 132, c = Art.cv(w, h); const scene=Art.panorama(w,h,B);c.x.drawImage(scene||Art.sky(w, h, B), 0, 0); if(!scene) for (const n of [0, 1]) c.x.drawImage(Art.hills(w, h, B, n, false), 0, -h * .06 * (n + 1));
  const s = new Sim({ seed: 9, W: 440, H: 264, uni: u.phys, menu: true, players: [{ veg: VEG[0] }] }); c.x.drawImage(Art.terrain(s, B, 1, false), 0, -16, w, h); c.x.fillStyle = B.soup; c.x.fillRect(0, h * .84, w, h); c.x.fillStyle = B.soupHi; c.x.fillRect(0, h * .84, w, 3); return urls['u' + u.id] = c.toDataURL();
}
$('worlds').onclick = e => { const b = e.target.closest('button'); if (!b) return; Snd.on(); Snd.tap(); set.uni = b.dataset.u; save(); worlds(); counts(); newWorld(true, crowd()); };
const segs = [];
function seg(id, key, fn) { const el = $(id), draw = () => { for (const b of el.children) b.setAttribute('aria-pressed', b.dataset.v === String(set[key])); }; el.onclick = e => { const b = e.target.closest('button'); if (!b) return; set[key] = b.dataset.v; save(); draw(); Snd.on(); Snd.tap(); fn && fn(); }; segs.push(draw); draw(); }
seg('oLvl', 'lvl', counts); seg('oMode', 'mode', () => { modeNote(); counts(); }); seg('oMus', 'mus'); seg('oTime', 'time'); seg('oSnd', 'snd'); seg('oFps', 'fps', () => { show('fps', !!+set.fps); $('fps').textContent = '…'; });
seg('oIntent','intents',()=>{
  G.intents=[];G.threat=false;
  if(G.mode==='plan' && G.plan?.elan && G.plan.beat===2){
    if(!G.plan.wait)$('hint').textContent=playTip;
    readIntents();
  }
});
seg('oAim', 'aim'); seg('oQ', 'q', () => { Q.cut=0; save(); L = look(); requality(); });
/** Bouton de l'accueil : coupe bruitages et musique ensemble, puis rend les réglages d'avant. */
const muted=()=>!+set.snd && !+set.mus;
function soundButton(){
  const off=muted(),b=$('mute');b.classList.toggle('off',off);b.setAttribute('aria-pressed',off);b.setAttribute('aria-label',off?'Remettre le son':'Couper le son');
}
$('mute').onclick=()=>{
  if(muted()){const [a,b]=set.son||[1,1];set.snd=a;set.mus=b;}
  else{set.son=[+set.snd,+set.mus];set.snd=set.mus=0;}
  save();segs.forEach(d=>d());Snd.on();Snd.tap();
};
segs.push(soundButton);soundButton();
for(const id of ['oSnd','oMus'])$(id).addEventListener('click',soundButton);
function requality() { // change de rendu en gardant la partie en cours
  const done = G.sim; buildAtlas(); layout(true);
  buildTerrain(); for (const h of G.holes) h.length > 1 ? crater(...h, true) : crumb(h[0]); // on rejoue tous les trous sur le nouveau dessin
  tufts = tufts.filter(u => { if (done.solid(u.x, u.y + 3)) return true; u.im.destroy(); return false; }); buildActors(); applyPost();
}
const modeNote = () => { $('modeNote').textContent = set.mode === 'catapulte' ? 'Solo contre les bots · Tu es le projectile !' : set.mode === 'eclair' ? 'Environ 90 secondes, 8 s par tour' : 'Grandes cartes, on prend son temps'; }; modeNote();
$('custom').onclick = () => { Snd.on(); Snd.tap(); show('perso', true); }; $('persoOk').onclick = () => { Snd.tap(); show('perso', false); }; $('school').onclick = () => { Snd.tap(); show('rules', false); lesson(); };
show('fps', !!+set.fps); $('fps').textContent = '…';
$('rulesList').innerHTML = [['veg', 'radis', 'air', 'Chaque tour a deux temps : saut puis tir, ou l’inverse avec ⇄. Tu peux aussi n’en jouer qu’un.'], ['w', 'grappin', '', 'Pour bouger, touche l’endroit voulu. Le ressort et le grappin montent bien plus haut que le saut.'], ['w', 'tomate', '', 'Pour tirer, touche ta cible. Tire la poignée pour ajuster, et change la courbe s’il y a un obstacle.'], ['w', 'soin', '', 'Un colis est annoncé à chaque tour : saute dessus pour l’attraper.'], ['veg', 'patate', 'hurt', 'La soupe élimine au premier contact. Chaque colis donne un grappin de secours automatique à usage unique. Les bandes bleues te renvoient vers le terrain.'], ['w', 'tonneau', '', 'Les tonneaux explosent en chaîne, les trampolines font bondir, et les cercles rouges annoncent une météorite.'], ['w', 'fantome', '', 'À plusieurs, un joueur éliminé devient un fantôme : il lâche une tomate du ciel à chaque tour.'], ['w', 'saut', '', 'Glisse pour déplacer la carte à tout moment. Zoome avec − et +, ou en pinçant.']].map(([k, i, e, t]) => `<dt><img alt="" src="${k === 'w' ? thumb(k, i, e) : face({ id: i, hat: '' }, e)}"></dt><dd>${t}</dd>`).join('');
// ---------- vestiaire ----------
let who = 0; const drawn = {};
const mini = (id, fn) => drawn[id] || (drawn[id] = (() => { const c = Art.cv(150, 130); c.x.scale(1.25, 1.25); fn(c.x); return c.toDataURL(); })());
function wardrobe() {
  const k = set.skins[who] = cleanSkin(set.skins[who]), v = VEG.find(x => x.id === k.v); $('look').src = face({ id: k.v, hat: k.h }, 'win'); $('dress').style.setProperty('--c', v.col);
  $('lookName').textContent = v.name + (k.h ? ` · ${HATS.find(h => h.id === k.h).name.toLowerCase()}` : ''); const many = set.local > 1 && set.mode!=='catapulte' && !Net.on; $('tabs').hidden = !many;
  $('tabs').innerHTML = Array.from({ length: set.local }, (_, i) => `<button data-i="${i}" aria-pressed="${i === who}">Joueur ${i + 1}</button>`).join('');
  $('lookPow').hidden=true;
  $('vegs').innerHTML = VEG.map(x => `<button data-v="${x.id}" aria-pressed="${x.id === k.v}" aria-label="${x.name}" style="--c:${x.col}"><img alt="" src="${face({ id: x.id, hat: '' }, 'idle')}"></button>`).join('');
  $('hats').innerHTML = HATS.map(h => `<button data-h="${h.id}" aria-pressed="${h.id === k.h}" aria-label="${h.name}">${h.id ? `<img alt="" src="${mini(h.id, c => { c.translate(60, h.id === 'lunettes' || h.id === 'noeud' ? 58 : 76); c.scale(1.05, 1.05); Art.hat(c, h.id); })}">` : '<b>Rien</b>'}</button>`).join('');
}
$('dress').onclick = e => { const b = e.target.closest('button'); if (!b || !b.closest('#tabs,#vegs,#hats')) return; Snd.tap(); if (b.dataset.i) who = +b.dataset.i; else if (b.dataset.v) set.skins[who].v = b.dataset.v; else set.skins[who].h = b.dataset.h; save(); wardrobe(); };
const openDress = () => { Snd.on(); Snd.tap(); who = 0; wardrobe(); show('dress', true); }; $('skin').onclick = openDress;
$('lucky').onclick = () => { Snd.pick(); set.skins[who] = { v: pick(VEG).id, h: pick(HATS).id }; save(); wardrobe(); };
$('dressOk').onclick = () => { Snd.tap(); show('dress', false); if (G.mode === 'menu') newWorld(true, crowd()); if (Net.on) Net.skin(); };
$('help').onclick = () => { Snd.on(); Snd.tap(); if(set.mode==='catapulte')powerHelp();else show('rules',true); }; $('rulesOk').onclick = () => show('rules', false);
$('elanBack').onclick=()=>show('elanHelp',false);
function powerHelp(){
  show('intentHelp',!!+set.intents);
  $('lootHelp').innerHTML=lootGuide();
  show('elanHelp',true);
}
function lootGuide(){
  return Object.entries(Elan.LOOT).map(([k,l])=>`<div><img src="${thumb('loot',k,'')}" alt=""><span><b>${l.name}</b>${l.info}</span></div>`).join('');
}
let draftDeck=[],deckStart=false;
const deckKeys=Object.keys(Elan.DECKS);
const energyIcon=n=>`<i class="bolt" aria-hidden="true">ϟ</i>${n}`;
const energyLabel=n=>n+' énergie'+(n>1?'s':'');
const deckPic=k=>`<img alt="" src="${pic({k})}">`;
function deckOptions(){
  $('deckList').innerHTML='<option disabled value="">Personnalisé</option>'+
    '<optgroup label="Prêts à jouer">'+deckKeys.map(n=>`<option value="${n}">${n}</option>`).join('')+'</optgroup>'+
    '<optgroup label="Mes decks">'+[0,1,2].filter(i=>Elan.valid(set.savedDecks[i])).map(i=>`<option value="${i}">Mon deck ${i+1}</option>`).join('')+'</optgroup>';
}
function showDeck(startGame){
  Snd.on();Snd.tap();deckStart=startGame;
  draftDeck=[...set.deck];
  $('albumOk').textContent=startGame?'Combattre':'Valider';
  $('saveSlots').hidden=true;
  deckOptions();
  $('always').innerHTML=Elan.BASE.map(k=>`<button data-k="${k}" aria-haspopup="dialog">${deckPic(k)}${CARTES[k].name}</button>`).join('')+'<b>Gratuits</b>';
  $('pool').innerHTML=Elan.KINDS.filter(k=>!Elan.BASE.includes(k)).sort((a,b)=>CARTES[a].cost-CARTES[b].cost).map(k=>{
    const q=CARTES[k];
    return `<button data-k="${k}" data-family="${q.famille}" aria-haspopup="dialog" aria-label="${q.name}, ${energyLabel(q.cost)} par utilisation">
      <span class="energyCost">${energyIcon(q.cost)}</span>${deckPic(k)}<b>${q.name}</b><small>${purpose[k]}</small></button>`;
  }).join('');
  refreshDeck();
  show('album',true);$('album').scrollTop=0;
}
function refreshDeck(message){
  $('slotCount').textContent=draftDeck.length+' / '+Elan.MAX_CARDS+' cartes';
  $('slots').innerHTML=Array.from({length:Elan.MAX_CARDS},(_,i)=>{
    const k=draftDeck[i];
    return k?`<button data-k="${k}" aria-haspopup="dialog" aria-label="Voir ${CARTES[k].name}">${deckPic(k)}<b>${CARTES[k].name}</b></button>`:'<div>+</div>';
  }).join('');
  $('clearDeck').disabled=!draftDeck.length;
  for(const b of $('pool').children){
    const used=draftDeck.includes(b.dataset.k);
    b.setAttribute('aria-pressed',used);
    b.title=rulesCard[b.dataset.k][0];
  }
  $('deckTip').innerHTML=message || (draftDeck.length
    ? '<b>1 carte par tour</b> · '+Elan.START_ENERGY+' énergies au départ. +1 par tour et +1 si tu infliges des dégâts.'
    : 'Choisis jusqu’à 4 cartes. Tu dépenses de l’énergie uniquement en combat.');
  const same=a=>a && a.join()===draftDeck.join();
  const slot=set.savedDecks.findIndex(same);
  $('deckList').value=slot>=0?String(slot):deckKeys.find(n=>same(Elan.DECKS[n]))||'';
}
// Lire une carte ne change rien au deck. Le seul geste de validation est le bouton de la fiche.
const reader=$('deckCard');
const families={vol:'Déplacement',attaque:'Attaque',ruse:'Ruse',defense:'Défense'};
let readKey,replaceKey;
function readDeckCard(k){
  readKey=k;replaceKey=null;
  const q=CARTES[k],base=Elan.BASE.includes(k),used=draftDeck.includes(k);
  const swap=!base && !used && draftDeck.length===Elan.MAX_CARDS;
  reader.dataset.family=q.famille;
  $('readStatus').textContent=families[q.famille]+' · '+(base?'Toujours disponible':used?'Dans ton deck':'Hors du deck');
  $('readName').textContent=q.name;
  $('readPic').innerHTML=deckPic(k);
  $('readEnergy').innerHTML=base?'Gratuit à chaque tour':
    '<span>'+energyIcon(energyLabel(q.cost))+' par utilisation</span>';
  $('readEffect').textContent=(q.direct?'Appui direct. ':'Glisse pour viser. ')+rulesCard[k][0];
  $('readGold').innerHTML='<b>★ Si cette carte est dorée</b> '+rulesCard[k][1];
  $('readOptions').innerHTML='';
  $('readChange').hidden=!swap;
  const apply=$('readApply');
  apply.disabled=swap;
  apply.classList.toggle('remove',used);
  apply.textContent=base?'Compris':used?'Retirer du deck':swap?'Remplacer une carte':'Ajouter au deck';
  if(swap){
    $('readReason').textContent='Deck plein. Quelle carte remplacer ?';
    $('readOptions').innerHTML=draftDeck.map(t=>
      '<button data-k="'+t+'" aria-pressed="false">'+deckPic(t)+'<span>'+CARTES[t].name+'</span></button>').join('');
  }
  if(!reader.open)reader.showModal();
  reader.scrollTop=0;
}
$('readOptions').onclick=e=>{
  const b=e.target.closest('button');
  if(!b||b.disabled)return;
  replaceKey=b.dataset.k;
  for(const candidate of $('readOptions').children)candidate.setAttribute('aria-pressed',candidate===b);
  $('readReason').textContent=CARTES[readKey].name+' remplacera '+CARTES[replaceKey].name+'.';
  $('readApply').textContent='Remplacer '+CARTES[replaceKey].name;
  $('readApply').disabled=false;
};
$('readApply').onclick=()=>{
  if(Elan.BASE.includes(readKey)){reader.close();return;}
  const used=draftDeck.includes(readKey);
  const next=used?draftDeck.filter(t=>t!==readKey):replaceKey?
    draftDeck.map(t=>t===replaceKey?readKey:t):[...draftDeck,readKey];
  if(!Elan.valid(next))return;
  draftDeck=next;
  reader.close();Snd.tap();
  const name=CARTES[readKey].name;
  refreshDeck(replaceKey?name+' remplace '+CARTES[replaceKey].name+'.':used?'Carte retirée · '+name:'Carte ajoutée · '+name);
};
function openReader(e){
  const k=e.target.closest('button')?.dataset.k;
  if(k)readDeckCard(k);
}
$('pool').onclick=$('slots').onclick=$('always').onclick=openReader;
$('readClose').onclick=()=>reader.close();
reader.onclick=e=>{
  if(e.target!==reader)return;
  const r=reader.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)reader.close();
};
function browseCard(step){
  const keys=[...$('pool').children].map(b=>b.dataset.k).concat(Elan.BASE);
  readDeckCard(keys[(keys.indexOf(readKey)+step+keys.length)%keys.length]);
}
$('readPrev').onclick=()=>browseCard(-1);
$('readNext').onclick=()=>browseCard(1);
reader.onkeydown=e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();browseCard(e.key==='ArrowRight'?1:-1);}
};
let swipeStart;
$('readFace').onpointerdown=e=>{
  swipeStart=e.isPrimary&&!e.target.closest('button')?{x:e.clientX,y:e.clientY}:null;
};
$('readFace').onpointerup=e=>{
  if(!swipeStart||!e.isPrimary)return;
  const dx=e.clientX-swipeStart.x,dy=e.clientY-swipeStart.y;swipeStart=null;
  if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.5)browseCard(dx<0?1:-1);
};
$('readFace').onpointercancel=()=>{swipeStart=null;};
$('clearDeck').onclick=()=>{draftDeck=[];refreshDeck();};
$('deckList').onchange=e=>{
  const id=e.target.value;
  draftDeck=[...(Elan.DECKS[id]||set.savedDecks[id])];refreshDeck();
  $('deckList').value=id;
};
$('saveDeck').onclick=()=>{
  const area=$('saveSlots');area.hidden=!area.hidden;
  area.innerHTML=[0,1,2].map(i=>`<button data-i="${i}">${set.savedDecks[i]?'Remplacer':'Créer'} n°${i+1}</button>`).join('');
};
$('saveSlots').onclick=e=>{
  const i=e.target.closest('button')?.dataset.i;if(i===undefined)return;
  set.savedDecks[i]=[...draftDeck];save();$('saveSlots').hidden=true;
  deckOptions();refreshDeck('Deck n°'+(+i+1)+' sauvegardé sur cet appareil.');
  $('deckList').value=i;Snd.pick();
};
$('albumBack').onclick=()=>show('album',false);
$('collection').onclick=()=>showDeck(false);
$('albumOk').onclick=()=>{
  if(!Elan.valid(draftDeck))return;
  set.deck=[...draftDeck];save();show('album',false);
  if(deckStart)start();
};
$('play').onclick=()=>{if(set.mode==='catapulte')showDeck(true);else{Snd.tap();start();}};
const options = game => {
  show('intentSetting',game?!!G.sim.elan:set.mode==='catapulte');
  const ring=game && G.sim.elan && RINGS[G.sim.arenaKind];
  show('ringNote',!!ring);
  if(ring)$('ringNote').textContent=ring.name+' · '+ring.note+' Un passage par manche et par légume.';
  show('waterNote',!!game);
  show('lootPause',!!game && G.sim.elan);
  if(game && G.sim.elan)$('lootPause').innerHTML=lootGuide();
  if(game)$('waterNote').textContent=(G.sim.chars[G.cur]?.rescue?'Grappin prêt pour une chute. ':G.sim.elan?'Chute fatale sans grappin. ':'Un colis donne un grappin de secours. ')+(G.sim.elan?'À 50 % de dégâts, la poussée double. À 100 %, elle triple. Les fissures orange cèdent en fin de tour. ':'')+'Chaque barre bleue casse après un rebond ou une explosion.';
  G.paused = !(game && G.net); $('optsT').textContent = game ? 'Pause' : 'Réglages'; $('optsOk').textContent = game ? 'Reprendre' : 'Fermer'; $('opts').classList.toggle('game', !!game); show('quit', game); show('redo', game && !(G.net && !Net.host)); show('opts', true); };
$('redo').onclick = () => { Snd.tap(); G.paused = false; show('opts', false); G.net ? Net.again() : G.tuto ? lesson() : start(); };
$('cfg').onclick = () => { Snd.on(); options(false); }; $('pause').onclick = () => options(true); $('optsOk').onclick = () => { G.paused = false; show('opts', false); }; $('quit').onclick = () => { if (G.net) Net.leave(); toMenu(); }; $('toMenu').onclick = () => G.net ? Net.toRoom() : toMenu(); $('again').onclick = () => G.net ? Net.again() : start();
counts(); worlds();

// ---------- plein écran ----------
const doc = document.documentElement, canFull = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled), isFull = () => document.fullscreenElement || document.webkitFullscreenElement;
function goFull(on) { try { const p = on ? (doc.requestFullscreen || doc.webkitRequestFullscreen).call(doc, { navigationUI: 'hide' }) : (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (p && p.catch) p.catch(() => {}); } catch (e) { /* refusé par le navigateur */ } }
const fullIcon = () => { const on = !!isFull(); $('full').innerHTML = `<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"><path d="${on ? 'M8 2v6H2M14 2v6h6M8 20v-6H2M14 20v-6h6' : 'M2 8V2h6M14 2h6v6M20 14v6h-6M8 20H2v-6'}"/></svg>`; $('full').setAttribute('aria-label', on ? 'Quitter le plein écran' : 'Plein écran'); };
show('full', canFull); fullIcon(); $('full').onclick = () => { Snd.on(); Snd.tap(); const on = !isFull(); set.full = on ? 1 : 0; save(); goFull(on); };
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, fullIcon);
$('play').addEventListener('click', () => { if (canFull && +set.full && !isFull()) goFull(true); }); // choisi une fois, repris à chaque partie

// ---------- démarrage ----------
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!S || !G.sim) return; if (G.mode === 'menu') return newWorld(true, crowd()); const k = C.z / V.near, c = { ...C }; layout(true); Object.assign(C, c, { z: V.near * k }); }, 160); });
$('play').disabled=true;
if (!window.Phaser) say('Le jeu n’a pas pu se charger. Vérifie ta connexion.', 1e8);
else Promise.all([Art.ready,Promise.race([document.fonts ? document.fonts.load('40px "Lilita One"') : 0, new Promise(r => setTimeout(r, 1800))])]).catch(() => 0).then(() => new Phaser.Game({
  type: Phaser.AUTO, parent: 'stage', backgroundColor: '#7fd0ee', banner: false, audio: { noAudio: true }, input: { mouse: false, touch: false, keyboard: false, gamepad: false }, disableContextMenu: true,
  scale: { mode: Phaser.Scale.NONE, width: Math.round(innerWidth * L.dpr), height: Math.round(innerHeight * L.dpr), zoom: 1 / L.dpr }, render: { antialias:true,antialiasGL:true,pixelArt:false,roundPixels:false,mipmapFilter:'LINEAR_MIPMAP_LINEAR',powerPreference: 'high-performance', desynchronized: false }, fps: { smoothStep: false },
  scene: { create() { S = this; if (S.game.renderer.type === Phaser.WEBGL) S.game.renderer.pipelines.addPostPipeline('Patatrac', Post); gSoup = light(S.add.graphics().setDepth(40)); gBar = light(S.add.graphics().setDepth(24)); gAim = light(S.add.graphics().setDepth(44)); gTalk = light(S.add.graphics().setDepth(48.5)); gDim = S.add.graphics().setDepth(15); mark = null; lens = S.cameras.add(0, 0, 8, 8).setVisible(false); toMenu(); counts(); mark = { box: spr('box', 0, 0, 17).setVisible(false), ic: spr('soin', 0, 0, 45).setVisible(false) }; nums = [0, 1].map(() => S.add.text(0, 0, '', { fontFamily: '"Lilita One", sans-serif', fontSize: '34px', color: INK }).setOrigin(.5).setDepth(49).setVisible(false)); hand = spr('main', 0, 0, 48).setOrigin(.4, .1).setVisible(false); ghost = spr('p0idle', 0, 0, 43).setOrigin(.5, 114 / 178).setVisible(false); applyPost(); }, update: (t, d) => ghost && frame(t, d) }
}));
window.Jeu = { face, dress, cleanSkin, openDress, G, V, C, worldSize, set, save, say, begin, toMenu, newSpec, restore, counts, thumb, Snd, VEG, UNI, fire: fireNow, talk };
Musique.init(Snd, set);
window.PatatracDebug = { C, pull, release, commit, lesson, newRound, talk, feat, ending, get props() { return props; }, get actors() { return actors; }, start, begin, newWorld, get S() { return S; }, G, V, Q, set, fpsM, look: () => L };
}
