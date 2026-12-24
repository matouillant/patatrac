/* Patatrac : rendu Phaser, commandes tactiles, déroulement des parties. */
{
'use strict';
const $ = i => document.getElementById(i), P = Patatrac, { Sim, WEAPONS, ARSENAL, R, DT, JUMP_MAX, SHOT_MAX, clamp } = P, { VEG, BIOMES, INK } = Art;
const hex = s => parseInt(s.slice(1), 16), rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- préférences ----------
const set = { slots: ['j', 'bot', 'bot', 'bot'], lvl: 1, time: 10, q: 'auto', snd: 1, fps: 0, seen: 0 };
try { Object.assign(set, JSON.parse(localStorage.getItem('patatrac-1') || '{}')); } catch (e) { /* stockage indisponible */ }
const save = () => { try { localStorage.setItem('patatrac-1', JSON.stringify(set)); } catch (e) { /* idem */ } };

// ---------- qualité graphique ----------
// 1 = téléphone (45 FPS plancher), 2 = PC. "cut" monte tout seul si le rythme baisse.
const phone = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600;
const Q = { cut: 0, get lv() { return set.q === 'auto' ? (phone ? 1 : 2) : +set.q; } };
const look = () => {
  const hi = Q.lv === 2, c = Q.cut, real = window.devicePixelRatio || 1;
  return { hi, post: hi && c < 1, dpr: Math.min(real, hi ? [2, 1.5, 1.25, 1][c] : [2, 1.6, 1.3, 1][c]), atlas: hi ? 3 : 1.6, fx: hi ? [1, .8, .5, .35][c] : [.45, .35, .25, .18][c], amb: hi ? [70, 50, 24, 0][c] : [12, 8, 0, 0][c] };
};
let L = look();

// ---------- sons ----------
const Snd = {
  on() { if (!this.c) try { this.c = new (window.AudioContext || window.webkitAudioContext)(); this.o = this.c.createDynamicsCompressor(); this.o.connect(this.c.destination); const n = this.c.sampleRate, b = this.c.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this.b = b; } catch (e) { return; } if (this.c.state === 'suspended') this.c.resume().catch(() => {}); },
  tone(a, b, d, type = 'sine', v = .2, w = 0) { if (!this.c || !+set.snd) return; const t = this.c.currentTime + w, o = this.c.createOscillator(), g = this.c.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, b), t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(this.o); o.start(t); o.stop(t + d); },
  noise(d, f, v = .4, f2 = 80) { if (!this.c || !+set.snd) return; const t = this.c.currentTime, s = this.c.createBufferSource(), g = this.c.createGain(), l = this.c.createBiquadFilter(); s.buffer = this.b; s.loop = true; l.type = 'lowpass'; l.frequency.setValueAtTime(f, t); l.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(l).connect(g).connect(this.o); s.start(t, rnd(.5)); s.stop(t + d); },
  boom(r) { this.noise(.25 + r / 260, 900 + r * 14, clamp(r / 110, .18, .75)); this.tone(170 - r * .4, 34, .2 + r / 380, 'sine', clamp(r / 120, .15, .6)); },
  jump() { this.tone(230, 620, .17, 'sine', .16); }, shoot() { this.tone(520, 130, .12, 'square', .07); this.noise(.09, 2600, .16); }, land() { this.tone(150, 70, .09, 'sine', .2); },
  bounce() { this.tone(330, 190, .08, 'triangle', .16); }, splash() { this.noise(.45, 1500, .32, 260); this.tone(420, 90, .3, 'sine', .12); }, ouch() { this.tone(rnd(620, 820), 330, .16, 'triangle', .13); },
  tick() { this.tone(880, 880, .06, 'square', .05); }, tap() { this.tone(500, 720, .06, 'triangle', .12); }, pick() { [520, 660, 880].forEach((f, i) => this.tone(f, f, .11, 'triangle', .15, i * .07)); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, f, .2, 'triangle', .2, i * .12)); }, lose() { [392, 330, 262].forEach((f, i) => this.tone(f, f * .95, .28, 'triangle', .18, i * .2)); }
};

// ---------- effets plein écran, PC seulement ----------
const FRAG = `
#define SHADER_NAME PATATRAC
precision highp float;
uniform sampler2D uMainSampler; uniform vec2 uRes; uniform float uT, uSoup, uZ; uniform vec4 uW[4]; uniform vec2 uSun; uniform vec3 uSunC;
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
    c=mix(c,r,.46*exp(-dep/110.));
    float s=sin(x*.07+uT*1.2+sin(dep*.1+uT)*2.)*sin(dep*.2-uT*1.6+x*.03);
    c+=uSunC*smoothstep(.8,1.,s)*.3*exp(-dep/130.);
  } else { c=at(q); if(ca>.4){ vec2 o=vec2(min(ca,9.)*.45*uZ,0.); c.r=at(q+o).r; c.b=at(q-o).b; } }
  vec2 v=p-uSun; float a=atan(v.y,v.x), l=length(v)/uRes.y;
  float ray=(.5+.5*sin(a*23.+uT*.13))*(.5+.5*sin(a*11.-uT*.09));
  c+=uSunC*(ray*.24*exp(-l*1.7)+.10*exp(-l*4.));
  vec2 e=outTexCoord-.5; c*=1.06-dot(e,e)*.5;
  gl_FragColor=vec4(c,1.);
}`;
const waves = Array.from({ length: 4 }, () => ({ x: 0, y: 0, r: 0, f: 0, v: 0 }));
let Post = null;
if (window.Phaser) Post = class extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  constructor(game) { super({ game, renderTarget: true, fragShader: FRAG }); }
  onPreRender() {
    const w = this.renderer.width, h = this.renderer.height, z = V.z * L.dpr, B = G.B;
    this.set2f('uRes', w, h); this.set1f('uT', V.t); this.set1f('uSoup', (V.soup - V.y) * z); this.set1f('uZ', z);
    this.set4fv('uW', waves.flatMap(o => [(o.x - V.x) * z, (o.y - V.y) * z, o.r * z, o.f]));
    this.set2f('uSun', w * .786, h * .17); const c = hex(B.sun); this.set3f('uSunC', (c >> 16) / 255, (c >> 8 & 255) / 255, (c & 255) / 255);
  }
};

// ---------- état ----------
const V = { t: 0, z: 1, x: 0, y: 0, w: 1, h: 1, soup: 0, mx: 0 }; // vue : coin et taille en unités du monde
const G = { mode: 'menu', sim: null, B: BIOMES[0], who: [], plans: [], wins: {}, speed: 1, slow: 0, acc: 0, wait: 0, paused: false };
let S = null, K = 1, gSoup, gAim, gBar, ghost, lens, mark; // scène Phaser

// ---------- atlas : tous les sprites dans une seule texture ----------
function buildAtlas() {
  K = L.atlas; const c = Art.cv(640 * K, 1010 * K), x = c.x, fr = {}; let px = 0, py = 0, rowH = 0;
  const put = (n, w, h, draw) => { if (px + w > 640) { px = 0; py += rowH; rowH = 0; } x.save(); x.scale(K, K); x.translate(px, py); draw(x); x.restore(); fr[n] = [px, py, w, h]; px += w + 2; rowH = Math.max(rowH, h + 2); };
  for (const v of VEG) for (const e of ['idle', 'air', 'hurt', 'win', 'blink']) put(v.id + e, 124, 146, c => Art.veg(c, v.id, e));
  for (const w of [...ARSENAL, 'pea', 'pepin', 'soin']) put(w, 64, 66, c => Art.weapon(c, w));
  put('box', 64, 64, Art.box); put('chute', 64, 66, Art.crate); put('puff', 66, 64, Art.puff); put('glow', 64, 64, c => Art.glow(c, 64));
  put('cloud', 220, 92, Art.cloud); for (let i = 0; i < 3; i++) put('tuft' + i, 42, 40, c => Art.tuft(c, G.B, i));
  put('ring', 128, 128, c => { c.strokeStyle = '#fff'; c.lineWidth = 9; c.beginPath(); c.arc(64, 64, 56, 0, 7); c.stroke(); });
  put('dot', 16, 16, c => { c.fillStyle = '#fff'; c.fill(Art.E(8, 8, 7, 7)); });
  put('drop', 20, 20, c => { c.fillStyle = INK; c.fill(Art.E(10, 10, 9, 9)); c.fillStyle = '#fff'; c.fill(Art.E(10, 10, 6.500, 6.500)); });
  put('clod', 24, 24, c => { c.lineWidth = 4; c.strokeStyle = INK; c.lineJoin = 'round'; const p = Art.D('M4 9L12 3L20 8L19 18L9 21L4 16Z'); c.stroke(p); c.fillStyle = '#fff'; c.fill(p); });
  put('leaf', 20, 14, c => { c.fillStyle = '#fff'; c.fill(Art.D('M1 7Q10 -4 19 7Q10 18 1 7Z')); });
  put('shade', 64, 20, c => { c.fillStyle = 'rgba(30,10,40,.35)'; c.fill(Art.E(32, 10, 30, 8)); });
  for (const o of [...live, ...free]) (o.im || o).destroy(); live.length = free.length = 0; // particules liées à l'ancien atlas
  if (S.textures.exists('atl')) S.textures.remove('atl');
  const t = S.textures.addCanvas('atl', c); for (const n in fr) { const [a, b, w, h] = fr[n]; t.add(n, 0, a * K, b * K, w * K, h * K); }
  if (ghost) { ghost.setTexture('atl', 'patateidle'); mark.box.setTexture('atl', 'box'); mark.ic.setTexture('atl', 'soin'); }
}
const spr = (n, x, y, d) => S.add.image(x, y, 'atl', n).setScale(1 / K).setDepth(d);
const urls = {}; // vignettes HTML
const thumb = (kind, id, ex) => urls[kind + id + ex] || (urls[kind + id + ex] = (() => { const c = kind === 'veg' ? Art.cv(248, 292) : Art.cv(128, 132); c.x.scale(2, 2); kind === 'veg' ? Art.veg(c.x, id, ex) : Art.weapon(c.x, id); return c.toDataURL(); })());

// ---------- monde ----------
const T = 160; let tiles = [], TS = 1, dirty = new Set(), tufts = [], actors = [], shots = new Map(), boxes = new Map(), bg = [], clouds = [], floats = [], motes = [];
function region() { // zone libre à l'écran, en px CSS
  const w = innerWidth, h = innerHeight;
  if (G.mode === 'menu') { const a = $('menu').querySelector('header').getBoundingClientRect(), b = $('menu').querySelector('.sheet').getBoundingClientRect(); return b.left > a.right - 4 ? { x: 0, y: a.bottom, w: b.left, h: h - a.bottom } : { x: 0, y: a.bottom, w, h: Math.max(60, b.top - a.bottom + 6) }; }
  const a = $('hud').getBoundingClientRect().bottom, p = $('panel').offsetHeight; return { x: 0, y: a, w, h: h - a - p + 14 };
}
function newWorld(menu, players) {
  G.B = menu && G.sim ? G.B : pick(BIOMES);
  const r = region(), a = r.h / r.w; let W, H;
  if (menu) { H = 260; W = Math.round(clamp(260 / a, 420, 1600)); }
  else if (a >= .95) { W = 580; H = Math.round(clamp(580 * a, 700, 1060)); }
  else { H = 620; W = Math.round(clamp(620 / a, 760, 1560)); }
  G.sim = new Sim({ seed: Math.floor(Math.random() * 1e9), W, H, players, menu });
  V.soup = G.sim.soup; G.holes = [];
  buildAtlas(); layout(true); buildTerrain(); buildActors();
}
function layout(full) {
  if (!G.sim) return;
  const w = innerWidth, h = innerHeight, r = region(), { W, H } = G.sim;
  S.scale.setZoom(1 / L.dpr); S.scale.resize(Math.round(w * L.dpr), Math.round(h * L.dpr));
  V.z = Math.min(r.w / W, r.h / H); V.x = -(r.x + (r.w - W * V.z) / 2) / V.z; V.y = -(r.y + r.h - H * V.z) / V.z; V.w = w / V.z; V.h = h / V.z;
  const c = S.cameras.main; c.setOrigin(0, 0); c.setZoom(V.z * L.dpr); c.setScroll(V.x, V.y);
  if (full) buildSky(); else placeSky();
}
function buildSky() {
  bg.forEach(b => b.im.destroy()); clouds.forEach(c => c.destroy()); motes.forEach(m => m.im.destroy());
  const m = L.hi ? .05 : 0, k = L.hi ? L.dpr : Math.min(L.dpr, 1.3), w = innerWidth * (1 + 2 * m), h = innerHeight * (1 + 2 * m), B = G.B;
  let list = [Art.sky(w * k, h * k, B), Art.hills(w * k, h * k, B, 0, L.hi), Art.hills(w * k, h * k, B, 1, L.hi), Art.hills(w * k, h * k, B, 2, L.hi)];
  if (!L.hi) { const o = list[0]; for (const q of list.slice(1)) o.x.drawImage(q, 0, 0); list = [o]; } // un seul calque sur téléphone
  bg = list.map((c, i) => { const n = 'bg' + i; if (S.textures.exists(n)) S.textures.remove(n); S.textures.addCanvas(n, c); return { im: S.add.image(0, 0, n).setOrigin(0).setDepth(i * 2), par: i * .3 + .1, m }; });
  clouds = Array.from({ length: L.hi ? 7 : 3 }, (_, i) => { const c = spr('cloud', V.x + rnd(V.w), V.y + V.h * rnd(.05, .34), 1).setAlpha(G.B.id === 'automne' ? .5 : .92); c.k = rnd(.5, 1.1) * V.h / 760; c.setScale(c.k / K); c.v = 6 * c.k + i; return c; });
  motes = Array.from({ length: L.amb }, () => { const im = spr(B.id === 'hiver' ? 'dot' : B.id === 'automne' ? 'leaf' : 'glow', V.x + rnd(V.w), V.y + rnd(V.h), rnd() < .3 ? 33 : 9); const s = rnd(.4, 1); im.setTint(hex(B.leaf)); im.setScale((B.id === 'automne' ? .8 : B.id === 'hiver' ? .45 : .22) * s / K); im.setAlpha(B.id === 'potager' ? .7 : .9); return { im, s, p: rnd(6) }; });
  placeSky();
}
function placeSky() { for (const b of bg) b.im.setPosition(V.x - V.w * b.m - V.mx * b.par * V.w * .04, V.y - V.h * b.m).setDisplaySize(V.w * (1 + 2 * b.m), V.h * (1 + 2 * b.m)); }
function buildTerrain() {
  tiles.forEach(t => { t.im.destroy(); S.textures.remove(t.n); }); tufts.forEach(t => t.im.destroy());
  const { W, H } = G.sim, want = V.z * L.dpr; TS = L.hi ? clamp(Math.ceil(want * 2) / 2, 1, 2.5) : want > 1.12 ? 1.25 : 1;
  const master = Art.terrain(G.sim, G.B, TS, L.hi), n = T * TS; tiles = []; dirty.clear();
  for (let j = 0; j * T < H; j++) for (let i = 0; i * T < W; i++) {
    const c = Art.cv(n + 2, n + 2, true), name = `t${i}-${j}`; c.x.drawImage(master, 1 - i * n, 1 - j * n);
    if (S.textures.exists(name)) S.textures.remove(name);
    const tx = S.textures.addCanvas(name, c); tx.add('t', 0, 1, 1, n, n);
    tiles.push({ n: name, tx, x: c.x, i, j, im: S.add.image(i * T, j * T, name, 't').setOrigin(0).setScale(1 / TS).setDepth(10) });
  }
  tufts = []; const r = P.rng(G.sim.seed), gap = L.hi ? 17 : 44;
  for (const l of G.sim.lands) for (let k = 12; k < l.top.length - 12; k += gap * (.6 + r() * .8) | 0) {
    const x = l.x0 + k, y = l.top[k], im = spr(r() < .2 ? 'tuft1' : r() < .15 ? 'tuft2' : 'tuft0', x, y + 5, r() < .3 ? 23 : 11).setOrigin(.5, .95); const s = (G.B.id === 'hiver' ? .32 : .5) + r() * .4; im.setScale(s / K); tufts.push({ im, x, y, p: r() * 6 });
  }
}
function crater(x0, y0, x1, y1, path, grow, replay) {
  if (!replay) G.holes.push([x0, y0, x1, y1, path, grow]);
  for (const t of tiles) {
    if (x1 + 14 < t.i * T || x0 - 14 > (t.i + 1) * T || y1 + 14 < t.j * T || y0 - 14 > (t.j + 1) * T) continue;
    t.x.setTransform(TS, 0, 0, TS, 1 - t.i * T * TS, 1 - t.j * T * TS); Art.crater(t.x, G.B, path, grow); dirty.add(t);
  }
  tufts = tufts.filter(u => { if (G.sim.solid(u.x, u.y + 3)) return true; u.im.destroy(); return false; });
}
function crumb(runs) { // efface une miette, contour compris
  for (const t of tiles) for (const [x, y, w] of runs) if (x < (t.i + 1) * T + 6 && x + w > t.i * T - 6 && y > t.j * T - 6 && y < (t.j + 1) * T + 6) { t.x.setTransform(TS, 0, 0, TS, 1 - t.i * T * TS, 1 - t.j * T * TS); t.x.clearRect(x - 4.5, y - 4.5, w + 9, 10); dirty.add(t); }
}
function buildActors() {
  actors.forEach(a => { a.im.destroy(); a.sh.destroy(); a.wp.destroy(); }); shots.forEach(o => o.destroy()); shots.clear(); boxes.forEach(o => { o.b.destroy(); o.c.destroy(); }); boxes.clear(); floats.forEach(f => f.im.destroy());
  actors = G.sim.chars.map(c => ({ c, sh: spr('shade', c.x, c.y, 19), im: spr(c.veg.id + 'idle', c.x, c.y, 21).setOrigin(.5, 82 / 146), wp: spr('tomate', c.x, c.y, 22).setVisible(false), sq: 0, sv: 0, hurt: 0, blink: rnd(1, 4), dir: c.x > G.sim.W / 2 ? -1 : 1, rot: 0, frame: '', p: rnd(6) }));
  const deep = Array.from({ length: L.hi ? 14 : 7 }, (_, i) => ({ im: spr(['carotte', 'pea', 'pea', 'tomate', 'artichaut'][i % 5], 0, 0, 40.5).setTint(hex(G.B.soup)).setAlpha(.34), x: V.x + V.w * ((i + .5) / (L.hi ? 14 : 7) + rnd(-.05, .05)), s: rnd(.5, 1.15), p: rnd(6), deep: rnd(48, 190) }));
  floats = Array.from({ length: L.hi ? 9 : 4 }, () => { const im = spr(pick(['pea', 'pea', 'carotte', 'tomate']), 0, 0, 41); return { im, x: V.x + rnd(V.w), s: rnd(.22, .42), p: rnd(6) }; }).concat(deep);
}

// ---------- particules ----------
const live = [], free = [];
function fx(n, x, y, o) {
  if (live.length > (L.hi ? 900 : 170)) return;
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
    if (p.d === 31 && m.y > V.soup + 4) p.t = p.l;
  }
}
const JUICE = { tomate: 0xff4a37, citrouille: 0xff9a2a, pois: 0xa6e84a, pepin: 0xff5d7a, carotte: 0xff8b2e, pasteque: 0xff5170, artichaut: 0x9be060 };
const WORDS = { tomate: ['SPLOTCH !', 'PAF !'], citrouille: ['BADABOUM !', 'BOUM !'], carotte: ['KRAC !', 'BROUM !'], pasteque: ['SPLASH !'], artichaut: ['ZBOUM !'] };
const N = n => Math.max(1, Math.round(n * L.fx));
function word(t, x, y, c, size = 34, life = .8) {
  const o = S.add.text(x, y, t, { fontFamily: '"Lilita One", sans-serif', fontSize: size * 2 + 'px', color: c, stroke: INK, strokeThickness: size * .36 }).setOrigin(.5).setDepth(46).setScale(.1).setRotation(rnd(-.14, .14));
  o.x = clamp(x, V.x + o.width * .25 + 6, V.x + V.w - o.width * .25 - 6);
  S.tweens.add({ targets: o, scale: .5, duration: 160, ease: 'Back.Out' }); S.tweens.add({ targets: o, y: y - 46, alpha: { from: 1, to: 0 }, delay: life * 500, duration: life * 700, ease: 'Quad.In', onComplete: () => o.destroy() });
}
function boom(e) {
  const { x, y, w } = e, r = w === 'artichaut' ? 95 : e.r, col = JUICE[w], big = r > 45;
  Snd.boom(w === 'artichaut' ? 130 : r); if (!calm) S.cameras.main.shake(120 + r * 2.4, Math.min(.016, r * .00012)); if (phone && big) try { navigator.vibrate && navigator.vibrate(r * .5); } catch (_) { /* sans vibreur */ }
  fx('glow', x, y, { s: r * .075, e: r * .02, l: .28, c: 0xfff0a0, add: true, d: 36 }); fx('dot', x, y, { s: r * .11, e: r * .15, l: .09, d: 35 }); fx('ring', x, y, { s: r * .004, e: r * .027, l: .34, a: .9, c: col, d: 34 });
  if (w === 'artichaut') for (let i = 1; i <= 6; i++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { fx('puff', x + a * i * 30, y + b * i * 30, { t: -i * .018, s: .5, e: 1.3, l: .5, c: i % 2 ? 0xfff2a8 : col, vr: rnd(-2, 2), r: rnd(6), vx: a * 60, vy: b * 60, d: 33 }); if (L.hi) fx('glow', x + a * i * 30, y + b * i * 30, { t: -i * .018, s: 2, e: .6, l: .5, c: 0xffd060, add: true, d: 36 }); }
  for (let i = 0, n = N(r * .3 + 6); i < n; i++) { const a = rnd(6.283), q = rnd(.2, 1); fx('puff', x + Math.cos(a) * r * .3 * q, y + Math.sin(a) * r * .3 * q, { vx: Math.cos(a) * r * 4.2 * q, vy: Math.sin(a) * r * 4.2 * q - 30, dr: 5, s: r * .007, e: r * .019 * rnd(.6, 1), l: rnd(.4, .8), c: pick([0xffffff, 0xffe08a, col, col]), r: rnd(6), vr: rnd(-3, 3), d: 32 }); }
  for (let i = 0, n = N(r * .45 + 4); i < n; i++) { const a = -Math.PI / 2 + rnd(-1.4, 1.4), q = rnd(2, 6.5) * (r + 25); fx('clod', x, y, { vx: Math.cos(a) * q, vy: Math.sin(a) * q, g: 1150, s: rnd(.25, .8), e: .2, l: rnd(.7, 1.3), c: hex(pick([G.B.dirt, G.B.dirtHi, G.B.grass])), vr: rnd(-12, 12), d: 31 }); }
  for (let i = 0, n = N(r * .4 + 5); i < n; i++) { const a = rnd(6.283), q = rnd(2, 7) * (r + 15); fx('drop', x, y, { vx: Math.cos(a) * q, vy: Math.sin(a) * q - 90, g: 900, s: rnd(.25, .75), e: .1, l: rnd(.5, 1), c: col, d: 31 }); }
  if (L.hi) {
    for (let i = 0, n = N(r * .5); i < n; i++) { const a = rnd(6.283), q = rnd(1, 9) * r; fx('glow', x, y, { vx: Math.cos(a) * q, vy: Math.sin(a) * q, dr: 3, g: -60, s: rnd(.12, .34), e: .02, l: rnd(.5, 1.5), c: pick([0xffc040, 0xff7a30, 0xfff2b0]), add: true, d: 37 }); } // braises
    for (let i = 0, n = N(r * .12); i < n; i++) fx('glow', x + rnd(-r, r) * .5, y + rnd(-r, r) * .3, { t: -rnd(.3), vy: rnd(-70, -25), vx: rnd(-20, 20), s: r * .03, e: r * .06, l: rnd(1.2, 2.4), a: .42, c: 0x5b4a62, d: 32 }); // fumée
    fx('glow', x, y, { s: r * .16, e: r * .12, l: .7, a: .5, c: 0xffa040, add: true, d: 36 });
  }
  if (big || L.hi) { const o = waves.reduce((a, b) => b.f < a.f ? b : a); Object.assign(o, { x, y, r: 6, f: clamp(r * .13, 2, 13), v: 520 + r * 2 }); }
  if (big && WORDS[w]) word(pick(WORDS[w]), x, y - r - 26, w === 'artichaut' ? '#d9ff8a' : '#ffe25a', 26 + r * .16);
}
function splash(x, y, big) {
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
    case 'boom': boom(e); break;
    case 'jump': Snd.jump(); a.sv = -7; for (let i = 0; i < N(8); i++) fx('puff', e.x + rnd(-12, 12), e.y + R, { vx: rnd(-90, 90), vy: rnd(-30, 0), dr: 4, s: .2, e: .5, l: .4, a: .8, d: 20 }); break;
    case 'land': a.sv = clamp(e.v / 55, 2, 9); if (e.v > 260) { Snd.land(); for (let i = 0; i < N(8); i++) fx('puff', e.x, e.y, { vx: rnd(-130, 130), vy: rnd(-40, 0), dr: 5, s: .15, e: .45, l: .35, a: .8, d: 20 }); } break;
    case 'shoot': { Snd.shoot(); a.sv = 5; a.dir = e.v.x < 0 ? -1 : 1; const q = Math.atan2(e.v.y, e.v.x); for (let i = 0; i < N(9); i++) fx('puff', e.x + Math.cos(q) * 34, e.y + Math.sin(q) * 34, { vx: Math.cos(q + rnd(-.6, .6)) * rnd(60, 240), vy: Math.sin(q + rnd(-.6, .6)) * rnd(60, 240), dr: 5, s: .15, e: .5, l: .35, d: 24 }); break; }
    case 'bounce': case 'thud': Snd.bounce(); break;
    case 'bump': Snd.bounce(); word('Pousse-toi !', e.x, e.y - 50, '#ffffff', 20, .5); break;
    case 'clash': word('Collision !', e.x, e.y - 60, '#ffffff', 24); break;
    case 'dig': Snd.noise(.45, 500, .3, 300); break;
    case 'splash': splash(e.x, e.y, e.big); if (e.id !== undefined) word('Chaud !', e.x, e.y - 90, '#ffd05a', 28); break;
    case 'hurt': a.hurt = .8; Snd.ouch(); word('-' + e.n, e.x, e.y - 48, '#ff6b5e', 20 + Math.min(18, e.n * .4)); if (e.n > 25 && rnd() < .4) word(pick(ouch), e.x, e.y + 44, '#ffffff', 19); hud(); break;
    case 'die': { G.slow = .55; hud(); const v = G.sim.chars[e.id].veg; say(e.how === 'soup' ? `${v.le} finit dans la soupe !` : `${v.le} est en purée !`, 1500); for (let i = 0; i < N(30); i++) { const q = rnd(6.283), z = rnd(100, 520); fx('drop', e.x, e.y, { vx: Math.cos(q) * z, vy: Math.sin(q) * z - 200, g: 900, s: rnd(.4, 1), e: .2, l: rnd(.7, 1.3), c: hex(v.col), d: 31 }); } break; }
    case 'warn': say('Attention, la soupe va monter !', 1400); break;
    case 'pick': Snd.pick(); word(e.kind === 'soin' ? '+35 PV' : '+1 ' + WEAPONS[e.kind].name, e.x, e.y - 40, '#b9ff6b', 24); fx('glow', e.x, e.y, { s: 2, e: .3, l: .4, c: 0xb9ff6b, add: true, d: 36 }); hud(); break;
    case 'rise': say('La soupe monte !', 1200); break;
  }
}

// ---------- image par image ----------
const wave = (x, k) => Math.sin(x * .021 + V.t * 1.7 + k) * 4 + Math.sin(x * .047 - V.t * 2.3 + k * 2) * 2.2;
function drawSoup() {
  const g = gSoup, B = G.B, s = L.hi ? 9 : 18, x0 = V.x - 20, x1 = V.x + V.w + 20, bot = V.y + V.h + 30; g.clear();
  for (const [dy, col, al, k] of [[-9, B.soupLo, 1, 2], [0, B.soup, 1, 0]]) { g.fillStyle(hex(col), al); g.beginPath(); g.moveTo(x0, bot); for (let x = x0; x <= x1; x += s) g.lineTo(x, V.soup + dy + wave(x, k)); g.lineTo(x1, bot); g.closePath(); g.fillPath(); }
  const a = hex(B.soup), b = hex(B.soupLo), y = V.soup + 14; g.fillGradientStyle(a, a, b, b, 1); g.fillRect(x0, y, x1 - x0, 150); g.fillStyle(b, 1); g.fillRect(x0, y + 149, x1 - x0, Math.max(1, bot - y - 149));
  for (const [dy, w, col, al, k] of [[0, 5, B.soupHi, 1, 0], [15, 3, B.soupHi, .45, 1.2]]) { g.lineStyle(w, hex(col), al); g.beginPath(); for (let x = x0; x <= x1; x += s) { const q = V.soup + dy + wave(x, k); x === x0 ? g.moveTo(x, q) : g.lineTo(x, q); } g.strokePath(); }
  for (const f of floats) { f.im.setPosition(f.x, V.soup + (f.deep || 5 + wave(f.x, 0)) + (f.deep ? 4 : 1) * Math.sin(V.t * 1.3 + f.p) * 2).setRotation(Math.sin(V.t + f.p) * .35).setScale(f.s / K); }
}
const mix = (o, k) => o['p' + k] === undefined ? o[k] : o['p' + k] + (o[k] - o['p' + k]) * G.al;
function drawActors(dt) {
  gBar.clear();
  for (const a of actors) {
    const c = a.c, on = c.alive; a.im.visible = a.sh.visible = on; a.wp.visible = false; if (!on) continue;
    const x = mix(c, 'x'), y = mix(c, 'y'), air = !c.ground, won = G.mode === 'over' && G.sim.winner === c.id;
    for (let q = dt; q > 0; q -= .012) { const h = Math.min(q, .012); a.sv += (-a.sq * 260 - a.sv * 13) * h; a.sq = clamp(a.sq + a.sv * h, -.25, .3); } a.hurt -= dt; a.blink -= dt; if (a.blink < -.12) a.blink = rnd(2, 5);
    if (air && Math.abs(c.vx) > 30 && G.mode === 'resolve') a.dir = c.vx < 0 ? -1 : 1;
    const f = won ? 'win' : a.hurt > 0 || c.dying ? 'hurt' : air ? 'air' : G.mode === 'menu' && c.id === 1 ? 'win' : a.blink < 0 ? 'blink' : 'idle'; if (f !== a.frame) { a.frame = f; a.im.setFrame(c.veg.id + f); }
    const br = Math.sin(V.t * 3 + a.p) * .018, hop = won || G.mode === 'menu' ? Math.abs(Math.sin(V.t * (won ? 6 : 2.2) + a.p)) * (won ? 26 : 5) : 0, z = .56 / K;
    a.rot += ((air ? clamp(c.vx * .0011, -.6, .6) : 0) - a.rot) * Math.min(1, dt * 12);
    a.im.setPosition(x, y - 9 - hop + a.sq * 14).setScale(z * (1 + a.sq * .8 - br), z * (1 - a.sq + br)).setRotation(a.rot + (c.dying ? Math.sin(V.t * 50) * .12 : 0)).setFlipX(a.dir < 0);
    a.sh.visible = !air; if (!air) a.sh.setPosition(x, y + R - 1).setScale(.8 / K);
    if (G.mode !== 'menu' && G.mode !== 'over') { const w = 46, yy = y - 62; gBar.fillStyle(hex(INK), 1).fillRoundedRect(x - w / 2 - 3, yy - 3, w + 6, 13, 5); if (c.hp > 0) gBar.fillStyle(hex(c.veg.col), 1).fillRoundedRect(x - w / 2, yy, Math.max(7, w * c.hp / 100), 7, 3); }
    if (G.mode === 'plan' && G.cur === c.id && !G.plan.jump) { const b = y - 80 + Math.sin(V.t * 6) * 4; gBar.fillStyle(hex(INK), 1).fillTriangle(x - 15, b - 17, x + 15, b - 17, x, b + 6); gBar.fillStyle(0xffffff, 1).fillTriangle(x - 9, b - 13, x + 9, b - 13, x, b + 1); }
  }
}
function drawShots() {
  const sim = G.sim, seen = new Set(sim.projs);
  shots.forEach((im, p) => { if (!seen.has(p)) { im.destroy(); shots.delete(p); } });
  for (const p of sim.projs) {
    let im = shots.get(p); const w = p.w === 'pois' ? 'pea' : p.w; if (!im) { im = spr(w, p.x, p.y, 26); im.setScale((w === 'pea' ? .26 : w === 'pepin' ? .32 : .56) / K); shots.set(p, im); p.tr = []; }
    const x = mix(p, 'x'), y = mix(p, 'y'); im.setPosition(x, y).setRotation(p.w === 'carotte' ? Math.atan2(p.vy, p.vx) : p.stuck ? 0 : V.t * (p.vx < 0 ? -9 : 9));
    if (WEAPONS[p.w].fuse && WEAPONS[p.w].fuse - p.age < .7) im.setScale((.56 + Math.sin(V.t * 34) * .09) / K);
    p.tr.push(x, y); if (p.tr.length > 26) p.tr.splice(0, 2);
    const col = hex(sim.chars[p.owner].veg.col), n = p.tr.length / 2, k = p.r > 6 ? 1 : .55; // traînée à la couleur du tireur
    for (let i = 1; i < n; i++) { gBar.lineStyle(12 * k * i / n + 1, col, .75 * i / n); gBar.lineBetween(p.tr[i * 2 - 2], p.tr[i * 2 - 1], p.tr[i * 2], p.tr[i * 2 + 1]); }
    if (rnd() < (L.hi ? .8 : .16)) fx('puff', x, y, { s: .22 * k, e: .5 * k, l: .5, a: .55, vr: 2, r: rnd(6), d: 24 }); if (L.hi) fx('glow', x, y, { s: .9 * k, e: .1, l: .25, c: col, add: true, a: .5, d: 25 });
  }
  const now = new Set(sim.crates); boxes.forEach((o, k) => { if (!now.has(k)) { o.b.destroy(); o.c.destroy(); boxes.delete(k); } });
  for (const k of sim.crates) { let o = boxes.get(k); if (!o) boxes.set(k, o = { c: spr('chute', 0, 0, 17), b: spr('box', 0, 0, 18) }); const y = mix(k, 'y'); o.b.setPosition(k.x, y).setScale(.56 / K); o.c.setPosition(k.x, y - 34).setScale(.85 / K).setVisible(!k.ground); }
}
/** Ce qui arrive : colis de la prochaine manche et niveau futur de la soupe. */
function drawSoon() {
  const sim = G.sim, on = !G.paused && (G.mode === 'plan' || G.mode === 'ready'), k = on && sim.nextCrate; mark.box.setVisible(!!k); mark.ic.setVisible(!!k);
  if (k) {
    const u = V.t * 1.1 % 1, b = Math.sin(V.t * 4) * 3; gAim.lineStyle(3, 0xffffff, .8 * (1 - u)).strokeCircle(k.x, k.y + 4, 18 + u * 26);
    gAim.fillStyle(0xffffff, .5); for (let y = k.y - 100; y < k.y - 58; y += 14) gAim.fillTriangle(k.x - 8, y + V.t * 30 % 14, k.x + 8, y + V.t * 30 % 14, k.x, y + 8 + V.t * 30 % 14);
    mark.box.setPosition(k.x, k.y + 5).setScale(.5 / K).setAlpha(.6); mark.ic.setFrame(k.kind).setPosition(k.x, k.y - 32 + b).setScale(.5 / K);
  }
  if (on && sim.nextSoup < sim.soup) for (let x = V.x - 20 + V.t * 14 % 30; x < V.x + V.w; x += 30) { gAim.lineStyle(8, hex(INK), .8).lineBetween(x, sim.nextSoup, x + 15, sim.nextSoup); gAim.lineStyle(4, 0xff4b45, 1).lineBetween(x, sim.nextSoup, x + 15, sim.nextSoup); }
}
/** Loupe : une seconde caméra, active seulement pendant que le doigt vise. */
function drawLens() {
  const p = G.plan, t = G.mode === 'plan' && !G.paused && G.drag && G.drag.moved && (G.tool === 'jump' ? p.jump && [p.land.x, Math.min(p.land.y, V.soup)] : p.path && p.path.length && (p.hit || p.path[p.path.length - 1]));
  lens.setVisible(!!t); const el = $('lens'); if (el.hidden === !!t) el.hidden = !t; if (!t) return;
  const s = innerHeight < 480 ? 96 : 124, top = $('hud').offsetHeight + 34, low = innerHeight - $('panel').offsetHeight - s - 8, me = spot();
  // le coin qui ne cache ni la cible, ni le tireur, ni les autres ; on n'en change que s'il devient gênant
  const pts = [[t[0], t[1], 9], [me.x, me.y, 5], ...G.sim.chars.filter(c => c.alive).map(c => [c.x, c.y, 2])].map(([a, b, w]) => [(a - V.x) * V.z, (b - V.y) * V.z, w]);
  const cost = ([a, b]) => pts.reduce((n, [u, v, w]) => n + (u > a - 22 && u < a + s + 22 && v > b - 26 && v < b + s + 40 ? w : 0), 0);
  const spots = [[10, top], [innerWidth - s - 10, top + 26], [10, low], [innerWidth - s - 10, low]]; let q = spots[G.lk || 0]; if (cost(q)) { G.lk = spots.reduce((m, o, n) => cost(o) < cost(spots[m]) ? n : m, G.lk || 0); q = spots[G.lk]; }
  const [x, y] = q; if (el.dataset.p !== x + ',' + y + s) { el.dataset.p = x + ',' + y + s; el.style.cssText = `left:${x}px;top:${y}px;width:${s}px;height:${s}px`; }
  const d = L.dpr; lens.setPosition(Math.round((x + 3) * d), Math.round((y + 3) * d)).setSize(Math.round((s - 6) * d), Math.round((s - 6) * d)); lens.setZoom(V.z * d * 2.1); lens.centerOn(t[0], t[1]);
}
function drawAim() {
  gAim.clear(); ghost.setVisible(false); drawSoon(); drawLens(); if (G.mode !== 'plan' || G.paused) return;
  const p = G.plan, c = G.sim.chars[G.cur], col = hex(c.veg.col), a = actors[G.cur];
  const dot = (x, y, r, k, al = 1) => { gAim.fillStyle(hex(INK), al).fillCircle(x, y, r + 2.6); gAim.fillStyle(k, al).fillCircle(x, y, r); };
  if (p.jump) { const l = p.land; for (let i = 1 + (V.t * 5 % 2 | 0); i < l.pts.length; i += 2) dot(l.pts[i][0], l.pts[i][1], 2.6, 0xffffff); ghost.setVisible(true).setFrame(c.veg.id + (l.soup ? 'hurt' : 'air')).setPosition(l.x, Math.min(l.y, V.soup) - 9).setScale(.56 / K).setAlpha(.62 + Math.sin(V.t * 6) * .12).setFlipX(a.dir < 0).setTint(l.soup ? 0xff6a5a : 0xffffff); }
  if (p.shot) {
    const pts = p.path; for (let i = 0; i < pts.length; i++) dot(pts[i][0], pts[i][1], 5 - i * 3 / pts.length, col, 1 - i / pts.length * .55);
    if (p.hit) { gAim.lineStyle(7, hex(INK), 1).strokeCircle(p.hit[0], p.hit[1], 13); gAim.lineStyle(3.5, 0xffffff, 1).strokeCircle(p.hit[0], p.hit[1], 13); }
    const o = spot(), q = Math.atan2(p.shot.y, p.shot.x); a.wp.setVisible(true).setFrame(p.w).setPosition(o.x + Math.cos(q) * 30, o.y - 4 + Math.sin(q) * 30).setScale(.5 / K).setRotation(p.w === 'carotte' ? q : 0); a.dir = p.shot.x < 0 ? -1 : 1;
  }
  if (G.drag && G.drag.v) { const s = G.drag, x0 = V.x + s.x0 / V.z, y0 = V.y + s.y0 / V.z, x1 = V.x + s.x1 / V.z, y1 = V.y + s.y1 / V.z, k = s.k; gAim.lineStyle(9 / V.z * .6, hex(INK), .55).lineBetween(x0, y0, x1, y1); gAim.lineStyle(5 / V.z * .6, k > .97 ? 0xff4b45 : 0xffffff, .95).lineBetween(x0, y0, x1, y1); gAim.fillStyle(hex(INK), .5).fillCircle(x0, y0, 7 / V.z); gAim.fillStyle(0xffffff, .9).fillCircle(x1, y1, 13 / V.z); gAim.fillStyle(col, 1).fillCircle(x1, y1, 9 / V.z * (.3 + .7 * k)); }
}
const fpsM = { n: 0, t: 0, bad: 0, shown: 0 };
function meter(d) {
  if (d > 250 || document.hidden) return; fpsM.n++; fpsM.t += d; if (fpsM.t < 1000) return;
  const f = fpsM.n / fpsM.t * 1000; fpsM.n = fpsM.t = 0; fpsM.last = f; if (+set.fps) $('fps').textContent = G.mode === 'menu' ? '' : `${Math.round(f)} FPS · ${L.hi ? 'PC' : 'mobile'}${Q.cut ? ' -' + Q.cut : ''}`;
  fpsM.bad = f < 52 ? fpsM.bad + 1 : 0; // on réagit dès 52 pour ne pas passer sous 45
  if (fpsM.bad >= 2 && Q.cut < 3 && !window.__fixe) { fpsM.bad = -2; Q.cut++; const amb = L.amb; L = look(); applyPost(); layout(false); if (L.amb < amb) motes.splice(L.amb).forEach(m => m.im.destroy()); }
}
function applyPost() { const c = S.cameras.main; c.resetPostPipeline(); if (L.post && S.game.renderer.type === Phaser.WEBGL) c.setPostPipeline('Patatrac'); }

function frame(time, delta) {
  if (!G.sim) return; meter(delta);
  const dt = Math.min(delta / 1000, .1); V.t += dt; const sim = G.sim;
  if (!G.paused) flow(dt);
  if (G.mode === 'resolve' && !G.paused) {
    if (G.slow > 0) G.slow -= dt; G.acc += dt * (G.slow > 0 ? .4 : 1) * G.speed;
    for (let n = 0; G.acc >= DT && n < 9 && G.mode === 'resolve'; n++) {
      G.acc -= DT; for (const o of sim.chars) { o.px = o.x; o.py = o.y; } for (const o of sim.projs) { o.px = o.x; o.py = o.y; } for (const o of sim.crates) o.py = o.y;
      sim.step(); const ev = sim.events; sim.events = []; ev.forEach(handle);
      if (sim.phase === 'plan' || sim.phase === 'over') endRound();
    }
    G.al = clamp(G.acc / DT, 0, 1);
  } else G.al = 1;
  V.soup += (sim.soup - V.soup) * Math.min(1, dt * 2.2);
  for (const w of waves) if (w.f > .05) { w.r += w.v * dt; w.f *= Math.exp(-dt * 5); } else w.f = 0;
  drawSoup(); drawActors(dt); drawShots(); drawAim(); stepFx(dt);
  for (const t of dirty) t.tx.refresh(); dirty.clear();
  for (const c of clouds) { c.x += c.v * dt; if (c.x > V.x + V.w + 140) c.x = V.x - 140; }
  if (L.hi) { V.mx += (V.mt || 0) * dt * 3 - V.mx * dt * 3; placeSky(); for (const t of tufts) t.im.rotation = Math.sin(V.t * 1.6 + t.x * .02 + t.p * .3) * .13; }
  for (const m of motes) { const B = G.B.id, i = m.im; if (B === 'potager') { i.x += Math.sin(V.t * .5 + m.p) * 9 * dt; i.y -= 9 * m.s * dt; i.alpha = .35 + .35 * Math.sin(V.t * 2 + m.p); } else { i.x += (Math.sin(V.t + m.p) * 24 - 14) * dt; i.y += (B === 'hiver' ? 46 : 34) * m.s * dt; if (B === 'automne') i.rotation += dt * (1 + m.s); } if (i.y > V.soup) { i.y = V.y - 8; i.x = V.x + rnd(V.w); } if (i.y < V.y - 9) i.y = V.soup - 5; if (i.x < V.x - 9) i.x = V.x + V.w; }
  if (rnd() < dt * (L.hi ? 9 : 2)) { const x = V.x + rnd(V.w); if (rnd() < .5) fx('glow', x, V.soup - 4, { vy: rnd(-52, -20), vx: rnd(-9, 9), s: .8, e: L.hi ? 3.4 : 2, l: rnd(1.3, 2.8), a: .38, d: 39 }); else fx('ring', x, V.soup + rnd(6, 40), { s: .02, e: .13, l: .7, c: hex(G.B.soupHi), d: 41 }); }
  if (G.mode === 'over' && rnd() < dt * 40 * L.fx) fx('leaf', V.x + rnd(V.w), V.y, { vx: rnd(-40, 40), vy: rnd(90, 190), s: rnd(.6, 1.2), e: .8, l: 3.5, c: pick([0xffc12e, 0xff4f86, 0x39c46a, 0xa45cf0, 0xffffff]), vr: rnd(-7, 7), d: 45 });
}

// ---------- déroulement ----------
let msgT = 0;
function say(t, ms = 1000) { const m = $('msg'); m.textContent = t; m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop'); clearTimeout(msgT); msgT = setTimeout(() => m.textContent = '', ms); }
const show = (id, on) => $(id).hidden = !on;
function hud() {
  const cs = G.sim.chars, el = $('hud');
  if (el.dataset.k !== cs.map(c => c.veg.id).join() + G.game) {
    el.dataset.k = cs.map(c => c.veg.id).join() + G.game; const h = cs.map(c => `<div class="who" style="--c:${c.veg.col}"><img alt="${c.veg.name}" src="${thumb('veg', c.veg.id, 'idle')}"><div><b></b><i></i></div></div>`);
    const n = Math.ceil(cs.length / 2), pad = '<span></span>'; el.innerHTML = (cs.length < 3 ? pad : '') + h.slice(0, n).join('') + '<div id="clock" class="fat"></div>' + h.slice(n).join('');
  }
  el.querySelectorAll('.who').forEach((w, i) => { const c = cs[i]; w.style.setProperty('--hp', c.hp + '%'); w.querySelector('b').textContent = c.alive ? c.hp : 'K.O.'; w.classList.toggle('dead', !c.alive); w.classList.toggle('on', G.mode === 'plan' && G.cur === i); });
}
function clock() { const t = G.mode === 'plan' && G.left !== Infinity ? String(Math.max(0, Math.ceil(G.left))) : G.mode === 'plan' ? '∞' : String(G.sim.round); const e = $('clock'); if (!e || e.textContent === t) return; e.textContent = t; const hot = G.mode === 'plan' && G.left <= 3; e.classList.toggle('hot', hot); if (hot && G.left > 0) Snd.tick(); }
function toMenu() { G.mode = 'menu'; G.paused = false; for (const i of ['play-ui', 'end', 'opts', 'pass']) show(i, false); show('menu', true); $('msg').textContent = ''; newWorld(true, VEG.map(veg => ({ veg }))); }
function start() {
  Snd.on(); const who = set.slots.map((k, i) => ({ k, veg: VEG[i] })).filter(o => o.k !== 'off'); if (who.length < 2) return;
  G.game = (G.game || 0) + 1; G.who = who.map(o => o.k); G.humans = who.filter(o => o.k === 'j').length; G.paused = false; G.lastW = {};
  for (const i of ['menu', 'end', 'pass']) show(i, false); show('play-ui', true); $('hud').innerHTML = '<div class="who"></div>'; $('hud').dataset.k = ''; arms(who[0].veg && { ammo: {} }); $('panel').classList.add('down'); G.mode = 'intro';
  newWorld(false, who); $('hud').innerHTML = ''; hud(); layout(false); applyPost(); say(`Soupe du jour : ${G.B.soupName}`, 1300); G.wait = 1.1; G.mode = 'intro';
}
function newRound() {
  const cs = G.sim.chars; G.plans = cs.map(() => null); G.gen = null; G.think = cs.filter(c => c.alive && G.who[c.id] === 'bot').map(c => c.id); G.queue = cs.filter(c => c.alive && G.who[c.id] === 'j').map(c => c.id); G.many = G.humans > 1 && G.queue.length > 0;
  G.speed = G.queue.length ? 1 : 1.5; next();
}
function next() {
  if (!G.queue.length) { G.mode = 'ready'; G.wait = G.many ? .7 : G.speed > 1 ? .5 : .15; if (G.many) say('Tout le monde regarde !', 900); $('panel').classList.add('down'); hud(); return; }
  G.cur = G.queue.shift(); const v = G.sim.chars[G.cur].veg;
  if (G.many) { G.mode = 'pass'; $('panel').classList.add('down'); $('pass').style.setProperty('--c', v.col); $('passImg').src = thumb('veg', v.id, 'win'); $('passName').textContent = `${v.le} joue`; show('pass', true); } else plan();
}
function plan() {
  show('pass', false); const c = G.sim.chars[G.cur]; let w = G.lastW[G.cur] || 'tomate'; if (!(c.ammo[w] > 0)) w = 'tomate';
  G.plan = { jump: null, shot: null, w }; G.mode = 'plan'; G.drag = null; G.left = G.sim.round === 0 || !+set.time ? Infinity : +set.time; $('panel').classList.remove('down'); arms(c); tool('jump'); hud(); say(G.sim.round ? `Manche ${G.sim.round + 1}` : 'Première manche : prends ton temps', 1100);
}
function commit() { if (G.mode !== 'plan') return; const p = G.plan; G.plans[G.cur] = { jump: p.jump, shot: p.shot, w: p.w }; G.lastW[G.cur] = p.w; G.drag = null; G.mode = 'wait'; next(); }
function flow(dt) {
  if (G.mode === 'plan') { G.left -= dt; if (G.left <= 0) { say('Temps écoulé !', 700); commit(); } }
  if (G.think && (G.gen || G.think.length) && (G.mode === 'plan' || G.mode === 'pass' || G.mode === 'ready')) { // les bots réfléchissent par tranches de quelques ms, pour ne pas faire saccader l'image
    const end = performance.now() + (G.mode === 'ready' ? 9 : L.hi ? 5 : 3);
    do { if (!G.gen) { if (!G.think.length) break; G.genI = G.think.shift(); G.gen = G.sim.thinking(G.genI, +set.lvl); } const r = G.gen.next(); if (r.done) { G.plans[G.genI] = r.value; G.gen = null; } } while (performance.now() < end);
    if (G.mode === 'ready' && (G.gen || G.think.length)) return;
  }
  if (G.wait > 0 && (G.wait -= dt) <= 0) {
    if (G.mode === 'intro') newRound();
    else if (G.mode === 'ready') { G.mode = 'resolve'; G.acc = 0; G.sim.play(G.plans); if (G.speed === 1) say('Patatrac !', 700); }
    else if (G.mode === 'over') ending();
  }
  if (G.mode !== 'menu') clock();
}
function endRound() {
  if (G.sim.phase === 'over') { G.mode = 'over'; G.wait = 1.7; $('msg').textContent = ''; const w = G.sim.winner; if (w >= 0) { G.wins[G.sim.chars[w].veg.id] = (G.wins[G.sim.chars[w].veg.id] || 0) + 1; } w >= 0 && (G.who[w] === 'j' || !G.humans) ? Snd.win() : Snd.lose(); hud(); }
  else { G.mode = 'between'; newRound(); }
}
function ending() {
  const w = G.sim.winner, cs = [...G.sim.chars].sort((a, b) => (b.id === w) - (a.id === w) || (b.round || 99) - (a.round || 99) || b.dealt - a.dealt);
  $('endT').textContent = w >= 0 ? `${cs[0].veg.le} gagne !` : 'Tout le monde en purée !'; $('endImg').src = thumb('veg', cs[0].veg.id, w >= 0 ? 'win' : 'hurt');
  $('endS').innerHTML = '<tr><th>Légume</th><th>Dégâts</th><th>K.O.</th><th>Victoires</th></tr>' + cs.map(c => `<tr${c.id === w ? ' class="win"' : ''}><td>${c.veg.name}</td><td>${c.dealt}</td><td>${c.kills}</td><td>${G.wins[c.veg.id] || 0}</td></tr>`).join(''); show('end', true);
}

// ---------- commandes ----------
const spot = () => G.plan.jump ? { x: G.plan.land.x, y: G.plan.land.y } : G.sim.chars[G.cur];
const HELP = { jump: ['Glisse le doigt en arrière pour sauter', 'Glisse pour ajuster, touche pour annuler'] };
function hint() {
  const p = G.plan; let t; if (G.tool === 'jump') t = p.jump ? (p.land.soup ? 'Attention, tu finis dans la soupe !' : HELP.jump[1]) : HELP.jump[0]; else t = p.shot ? 'Glisse pour affiner, touche pour recommencer' : `${WEAPONS[p.w].name} : ${WEAPONS[p.w].info.toLowerCase()}`;
  $('hint').textContent = t; $('ready').textContent = p.shot ? 'Prêt !' : 'Sans tirer';
}
function tool(v) { G.tool = v; for (const b of $('tool').children) b.setAttribute('aria-pressed', b.dataset.v === v); hint(); }
function arms(c) { $('arms').innerHTML = ARSENAL.map(w => `<button data-w="${w}" aria-label="${WEAPONS[w].name}" aria-pressed="${!!G.plan && G.plan.w === w}" ${c.ammo[w] > 0 ? '' : 'disabled'}><img alt="" src="${thumb('w', w, '')}"><span>${c.ammo[w] === Infinity ? '∞' : c.ammo[w] || 0}</span></button>`).join(''); }
function aimPath() { const p = G.plan; if (!p.shot) { p.path = null; return; } const o = spot(), t = G.sim.trace(p.w, o.x, o.y, p.shot, G.cur, [], 1); p.path = t.pts; p.hit = t.end === 'boom' ? [t.x, t.y] : null; }
function drag(e) {
  const d = G.drag; d.x1 = e.clientX; d.y1 = e.clientY; const dx = d.x0 - d.x1, dy = d.y0 - d.y1, l = Math.hypot(dx, dy), max = clamp(Math.min(innerWidth, innerHeight) * .36, 110, 210), p = G.plan;
  if (d.base) { // réglage fin : on corrige la visée déjà posée, cinq fois plus doucement
    if (l < 6 && !d.moved) return; d.moved = true;
    const top = G.tool === 'jump' ? JUMP_MAX : SHOT_MAX, f = top / max / 5; let x = d.base.x + dx * f, y = d.base.y + dy * f; const q = Math.hypot(x, y) || 1; if (q > top) { x *= top / q; y *= top / q; }
    d.k = Math.min(1, q / top); d.v = { x, y }; p[G.tool] = d.v; aimed(d); return;
  }
  if (l < 14) { d.v = null; if (d.moved) { p[G.tool] = null; aimPath(); } return; } d.moved = true;
  d.k = Math.min(1, l / max); if (l > max) { d.x1 = d.x0 - dx / l * max; d.y1 = d.y0 - dy / l * max; }
  const v = d.k * (G.tool === 'jump' ? JUMP_MAX : SHOT_MAX); d.v = { x: dx / l * v, y: dy / l * v }; p[G.tool] = d.v; aimed(d);
}
function aimed(d) {
  const p = G.plan;
  if (G.tool === 'jump') { const c = G.sim.chars[G.cur]; p.land = G.sim.landing(c.x, c.y, d.v); actors[G.cur].dir = d.v.x < 0 ? -1 : 1; } aimPath();
}
const st = $('stage');
st.addEventListener('pointerdown', e => { Snd.on(); if (G.mode !== 'plan' || G.paused || G.drag) return; e.preventDefault(); try { st.setPointerCapture(e.pointerId); } catch (_) { /* pointeur déjà levé */ } G.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY, base: G.plan[G.tool] && !(G.tool === 'jump' && G.plan.land.soup) && { ...G.plan[G.tool] } }; });
let moved = null; // un seul calcul de trajectoire par image, même avec un écran à 240 Hz
st.addEventListener('pointermove', e => { V.mt = e.clientX / innerWidth * 2 - 1; if (!G.drag || e.pointerId !== G.drag.id || G.mode !== 'plan') return; if (!moved) requestAnimationFrame(() => { const m = moved; moved = null; if (m && G.drag && G.mode === 'plan') { drag(m); } }); moved = { clientX: e.clientX, clientY: e.clientY }; });
const up = e => { const d = G.drag; if (!d || e.pointerId !== d.id) return; if (G.mode === 'plan') { if (moved) { drag(moved); moved = null; } if (!d.moved) { if (G.plan[G.tool]) { G.plan[G.tool] = null; aimPath(); } hint(); } else if (d.v) { Snd.tap(); if (G.tool === 'jump') { if (G.plan.land.soup || d.base) hint(); else tool('shot'); } else hint(); } else hint(); } G.drag = null; };
st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
$('tool').onclick = e => { const b = e.target.closest('button'); if (b) { Snd.tap(); tool(b.dataset.v); } };
$('arms').onclick = e => { const b = e.target.closest('button'); if (!b || G.mode !== 'plan') return; Snd.tap(); G.plan.w = b.dataset.w; for (const o of $('arms').children) o.setAttribute('aria-pressed', o === b); aimPath(); tool('shot'); };
$('ready').onclick = () => { Snd.tap(); commit(); }; $('passOk').onclick = () => { Snd.on(); Snd.tap(); plan(); };

// ---------- menus ----------
const KIND = { j: 'Joueur', bot: 'Bot', off: 'Vide' };
function slots() { $('slots').innerHTML = VEG.map((v, i) => `<button data-i="${i}" class="${set.slots[i] === 'off' ? 'off' : ''}" style="--c:${v.col}" aria-label="${v.name} : ${KIND[set.slots[i]]}"><img alt="" src="${thumb('veg', v.id, set.slots[i] === 'j' ? 'win' : 'idle')}"><b>${KIND[set.slots[i]]}</b></button>`).join(''); const n = set.slots.filter(k => k !== 'off').length; $('play').textContent = n < 2 ? 'Il faut être 2' : 'Jouer'; $('play').disabled = n < 2; }
$('slots').onclick = e => { const b = e.target.closest('button'); if (!b) return; Snd.on(); Snd.tap(); const i = +b.dataset.i; set.slots[i] = { j: 'bot', bot: 'off', off: 'j' }[set.slots[i]]; save(); slots(); };
function seg(id, key, fn) { const el = $(id), draw = () => { for (const b of el.children) b.setAttribute('aria-pressed', b.dataset.v === String(set[key])); }; el.onclick = e => { const b = e.target.closest('button'); if (!b) return; set[key] = b.dataset.v; save(); draw(); Snd.on(); Snd.tap(); fn && fn(); }; draw(); }
seg('oLvl', 'lvl'); seg('oTime', 'time'); seg('oSnd', 'snd'); seg('oFps', 'fps', () => { show('fps', !!+set.fps); $('fps').textContent = '…'; });
seg('oQ', 'q', () => { Q.cut = 0; L = look(); requality(); });
function requality() { // change de rendu en gardant la partie en cours
  const done = G.sim; buildAtlas(); layout(true);
  buildTerrain(); for (const h of G.holes) h.length > 1 ? crater(...h, true) : crumb(h[0]); // on rejoue tous les trous sur le nouveau dessin
  tufts = tufts.filter(u => { if (done.solid(u.x, u.y + 3)) return true; u.im.destroy(); return false; }); buildActors(); applyPost();
}
show('fps', !!+set.fps); $('fps').textContent = '…';
$('rulesList').innerHTML = [['veg', 'radis', 'air', 'Glisse le doigt en arrière pour sauter, puis pour tirer. Glisse encore pour affiner.'], ['w', 'tomate', '', 'Quand tout le monde est prêt, tous sautent, puis tous tirent en même temps.'], ['w', 'citrouille', '', 'Chaque arme a son caractère. La tomate est illimitée, les autres sont comptées.'], ['w', 'soin', '', 'Un colis est annoncé à chaque manche : soin ou munitions pour qui saute dessus.'], ['veg', 'patate', 'hurt', 'La soupe brûle, et elle monte dès la manche 5. Le dernier légume debout gagne.']].map(([k, i, e, t]) => `<dt><img alt="" src="${thumb(k, i, e)}"></dt><dd>${t}</dd>`).join('');
$('help').onclick = () => { Snd.on(); Snd.tap(); show('rules', true); }; $('rulesOk').onclick = () => { show('rules', false); if (!set.seen) { set.seen = 1; save(); if (G.want) { G.want = 0; start(); } } };
$('play').onclick = () => { Snd.on(); Snd.tap(); if (!set.seen) { G.want = 1; show('rules', true); } else start(); };
const options = game => { G.paused = true; $('optsT').textContent = game ? 'Pause' : 'Réglages'; $('optsOk').textContent = game ? 'Reprendre' : 'Fermer'; show('quit', game); show('opts', true); };
$('cfg').onclick = () => { Snd.on(); options(false); }; $('pause').onclick = () => options(true); $('optsOk').onclick = () => { G.paused = false; show('opts', false); }; $('quit').onclick = toMenu; $('toMenu').onclick = toMenu; $('again').onclick = start;
slots();

// ---------- démarrage ----------
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (S && G.sim) G.mode === 'menu' ? newWorld(true, VEG.map(veg => ({ veg }))) : layout(true); }, 160); });
if (!window.Phaser) say('Le jeu n’a pas pu se charger. Vérifie ta connexion.', 1e8);
else Promise.race([document.fonts ? document.fonts.load('40px "Lilita One"') : 0, new Promise(r => setTimeout(r, 1800))]).catch(() => 0).then(() => new Phaser.Game({
  type: Phaser.AUTO, parent: 'stage', backgroundColor: '#7fd0ee', banner: false, audio: { noAudio: true }, input: { mouse: false, touch: false, keyboard: false, gamepad: false }, disableContextMenu: true,
  scale: { mode: Phaser.Scale.NONE, width: Math.round(innerWidth * L.dpr), height: Math.round(innerHeight * L.dpr), zoom: 1 / L.dpr }, render: { antialias: true, powerPreference: 'high-performance', desynchronized: false }, fps: { smoothStep: false },
  scene: { create() { S = this; if (S.game.renderer.type === Phaser.WEBGL) S.game.renderer.pipelines.addPostPipeline('Patatrac', Post); gSoup = S.add.graphics().setDepth(40); gBar = S.add.graphics().setDepth(24); gAim = S.add.graphics().setDepth(44); mark = null; lens = S.cameras.add(0, 0, 8, 8).setVisible(false); toMenu(); mark = { box: spr('box', 0, 0, 17).setVisible(false), ic: spr('soin', 0, 0, 45).setVisible(false) }; ghost = spr('patateidle', 0, 0, 43).setOrigin(.5, 82 / 146).setVisible(false); applyPost(); }, update: (t, d) => ghost && frame(t, d) }
}));
window.PatatracDebug = { start, get S() { return S; }, G, V, Q, set, fpsM, look: () => L };
}
