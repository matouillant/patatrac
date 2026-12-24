/* Patatrac : tous les dessins (personnages, armes, décor), en Canvas 2D. Lumière en haut à gauche. */
(function () {
'use strict';
const INK = '#2c1730', TAU = Math.PI * 2;
const VEG = [
  { id: 'patate',    name: 'Patate',    le: 'La patate',    col: '#ffc12e', deep: '#c97a12' },
  { id: 'aubergine', name: 'Aubergine', le: "L'aubergine",  col: '#a45cf0', deep: '#5b2a9e' },
  { id: 'radis',     name: 'Radis',     le: 'Le radis',     col: '#ff4f86', deep: '#b81f57' },
  { id: 'brocoli',   name: 'Brocoli',   le: 'Le brocoli',   col: '#39c46a', deep: '#14753f' }
];
const BIOMES = [
  { id: 'potager', soupName: 'potiron', sky: ['#3fb4ee', '#a8e4f2', '#fdf3c4'], sun: '#fff6c9', far: ['#8fd3c8', '#6dbfa9'], mid: ['#74c47c', '#4c9f63'], near: ['#4ea457', '#2f7d49'],
    grass: '#7ed13f', grassHi: '#c8f26a', grassLo: '#3c9a36', dirt: '#b06a3a', dirtLo: '#6d3a2a', dirtHi: '#d08d52', edge: '#3a1c26', soup: '#ff9a26', soupHi: '#ffd05a', soupLo: '#c4490f', barn: '#e2553d', leaf: '#ffffff' },
  { id: 'automne', soupName: 'betterave', sky: ['#6a4fa8', '#f5786a', '#ffd27a'], sun: '#fff0b0', far: ['#c06a8c', '#a4527e'], mid: ['#9a4a6b', '#7a3560'], near: ['#6d2f55', '#4b2047'],
    grass: '#f2a130', grassHi: '#ffdf73', grassLo: '#c05a1f', dirt: '#7c4460', dirtLo: '#4a2546', dirtHi: '#a5627a', edge: '#2a1230', soup: '#d62c62', soupHi: '#ff7d9b', soupLo: '#7d0f40', barn: '#5a2850', leaf: '#ff9a3d' },
  { id: 'hiver', soupName: 'poireau', sky: ['#4b86d8', '#a9d3f7', '#fff1e6'], sun: '#fffaf0', far: ['#b9d6f2', '#9cc0e6'], mid: ['#8fb4df', '#6f98cc'], near: ['#6d93c8', '#4d73ad'],
    grass: '#f4fbff', grassHi: '#ffffff', grassLo: '#a9cdea', dirt: '#7577ae', dirtLo: '#444678', dirtHi: '#9a9ccd', edge: '#26244f', soup: '#6cc04a', soupHi: '#c4ee7c', soupLo: '#2c7a3a', barn: '#c4494f', leaf: '#ffffff' }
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
    if (dizzy) { c.strokeStyle = INK; c.lineWidth = 5; c.stroke(D(`M${x - 7} ${y - 7}l14 14m0-14l-14 14`)); continue; }
    if (blink || win) { c.strokeStyle = INK; c.lineWidth = 4.5; c.stroke(D(win ? `M${x - 8} ${y + 3}q8 -12 16 0` : `M${x - 8} ${y}q8 6 16 0`)); continue; }
    const e = E(x, y, air ? 12.5 : 11, air ? 14.5 : 12.5);
    c.fillStyle = '#fff'; c.fill(e); c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke(e);
    const px = x + (air ? 0 : 3.5), py = y + (air ? 0 : 1);
    c.fillStyle = INK; c.fill(E(px, py, air ? 3.8 : 5.6, air ? 4.2 : 6.6)); c.fillStyle = '#fff'; c.fill(E(px + 1.8, py - 2.4, 1.9, 2.1));
  }
  c.strokeStyle = INK; c.lineWidth = 4.5;
  if (!dizzy && !blink && !win) c.stroke(D(air ? `M42 ${y - 21}q7 -6 14 -2M82 ${y - 21}q-7 -6 -14 -2` : `M40 ${y - 17}l17 5M84 ${y - 17}l-17 5`));
  if (air || win) { const m = air ? E(63, y + 25, 7, 9) : D(`M48 ${y + 14}q15 6 30 0q-2 20 -15 20q-13 0 -15 -20z`); c.fillStyle = '#7a1630'; c.fill(m); c.save(); c.clip(m); c.fillStyle = '#ff7b8e'; c.fill(E(63, y + 33, 9, 6)); c.restore(); c.lineWidth = 3.5; c.stroke(m); }
  else if (dizzy) c.stroke(D(`M50 ${y + 22}q4 -7 8 0t8 0t8 0`));
  else c.stroke(D(`M54 ${y + 19}q11 7 19 -4`));
}
/** Boîte 124 x 144, centre du corps en (62, 82). */
function veg(c, id, ex) {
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
function terrain(sim, B, k, rich) {
  const { W, H } = sim, r = Patatrac.rng(sim.seed ^ 0x5bd1), out = cv(W * k, H * k), c = out.x;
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
  c.lineWidth = 7; c.globalAlpha = .16; c.strokeStyle = B.edge;
  for (const l of sim.lands) for (let d = 46; d < 260; d += 44) { c.beginPath(); for (let i = 0; i < l.top.length; i += 8) c.lineTo(l.x0 + i, l.top[i] + d + Math.sin(i * .03 + d) * 7); c.stroke(); }
  c.globalAlpha = 1;
  const inside = (x, y, m) => sim.solid(x - m, y) && sim.solid(x + m, y) && sim.solid(x, y - m * 2) && sim.solid(x, y + m);
  for (let i = 0, n = W * H / (rich ? 900 : 1900); i < n; i++) {
    const x = r() * W, y = r() * H, q = 2 + r() * r() * 9; if (!inside(x, y, q + 5)) continue;
    c.fillStyle = B.edge; c.globalAlpha = .28; c.fill(E(x + 1.5, y + 2, q * 1.2, q * .85, r()));
    c.globalAlpha = .9; c.fillStyle = r() < .6 ? B.dirtHi : B.dirtLo; c.fill(E(x, y, q * 1.2, q * .85, r()));
    if (q > 5) { c.globalAlpha = .35; c.fillStyle = '#fff'; c.fill(E(x - q * .3, y - q * .3, q * .4, q * .2, -.3)); }
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 26; i++) {
    const x = r() * W, y = r() * H; if (!inside(x, y, 24)) continue;
    c.save(); c.translate(x, y); c.rotate(r() * 6); c.globalAlpha = .85;
    if (r() < .5) { c.strokeStyle = '#efe3cf'; c.fillStyle = '#efe3cf'; c.lineWidth = 6; c.lineCap = 'round'; c.stroke(D('M-10 0H10')); for (const s of [-1, 1]) for (const t of [-1, 1]) c.fill(E(s * 12, t * 3.5, 4.500, 4)); }
    else { c.scale(.45, .45); c.translate(-32, -32); weapon(c, r() < .6 ? 'carotte' : 'pea'); }
    c.restore();
  }
  // bord intérieur ombré
  c.strokeStyle = B.edge; for (const [w, a] of rich ? [[46, .07], [32, .09], [20, .12], [11, .2]] : [[34, .12], [16, .2]]) { c.lineWidth = w; c.globalAlpha = a; c.stroke(shape); }
  c.globalAlpha = 1;
  // herbe
  const strip = (th, col, sc, off) => {
    c.fillStyle = col;
    for (const l of sim.lands) { c.beginPath(); c.moveTo(l.x0 - 5, l.top[0] - 20); for (let i = 0; i < l.top.length; i += 2) c.lineTo(l.x0 + i, l.top[i] + off + th + Math.abs(Math.sin((i + l.x0) * sc)) * th * .75); c.lineTo(l.x1 + 5, l.top[l.top.length - 1] - 20); for (let i = l.top.length - 1; i >= 0; i -= 6) c.lineTo(l.x0 + i, l.top[i] - 20); c.fill(); }
  };
  c.globalAlpha = .35; strip(13, B.edge, .16, 5); c.globalAlpha = 1;
  strip(12, B.grassLo, .16, 1); strip(9, B.grass, .16, 0); strip(3, B.grassHi, .23, 0);
  c.restore();
  c.globalCompositeOperation = 'destination-over'; c.lineWidth = 7; c.lineJoin = 'round'; c.strokeStyle = B.edge; c.stroke(shape);
  c.globalCompositeOperation = 'source-over';
  return out;
}
/** Cratère : liseré sombre puis trou. path en unités du monde. */
function crater(c, B, path, grow) {
  c.globalCompositeOperation = 'source-atop'; c.fillStyle = B.dirtLo; c.globalAlpha = .55; c.fill(grow(11)); c.globalAlpha = 1; c.fillStyle = B.edge; c.fill(grow(4.500));
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fill(path); c.globalCompositeOperation = 'source-over';
}
function tuft(c, B, i) { // 40 x 40, pied en (20, 38)
  c.lineCap = 'round';
  const bl = [[-9, -14], [-4, -21], [1, -26], [6, -19], [11, -12]];
  for (const [w, col] of [[8.5, B.edge], [5, B.grass]]) { c.strokeStyle = col; c.lineWidth = w; for (const [x, y] of bl) c.stroke(D(`M20 38Q${20 + x * .3} ${38 + y * .7} ${20 + x} ${38 + y}`)); }
  c.strokeStyle = B.grassHi; c.lineWidth = 2; for (const [x, y] of bl) c.stroke(D(`M19 34Q${19 + x * .3} ${38 + y * .7} ${19 + x} ${38 + y}`));
  if (i && B.id !== 'hiver') { const f = i === 1 ? '#fff' : '#ff7eb0'; for (let q = 0; q < 5; q++) { const a = q * TAU / 5; c.fillStyle = INK; c.fill(E(21 + Math.cos(a) * 5, 9 + Math.sin(a) * 5, 5, 5)); } for (let q = 0; q < 5; q++) { const a = q * TAU / 5; c.fillStyle = f; c.fill(E(21 + Math.cos(a) * 5, 9 + Math.sin(a) * 5, 3.4, 3.4)); } c.fillStyle = '#ffc12e'; c.fill(E(21, 9, 3, 3)); }
}

// ---------- décor de fond : 4 plans ----------
function sky(w, h, B) {
  const o = cv(w, h), c = o.x, g = c.createLinearGradient(0, 0, 0, h * .85); B.sky.forEach((s, i) => g.addColorStop(i / 2, s)); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const m = Math.min(w, h), x = w * .76, y = h * .2, q = c.createRadialGradient(x, y, 0, x, y, m * .75); q.addColorStop(0, B.sun + 'dd'); q.addColorStop(.18, B.sun + '66'); q.addColorStop(1, B.sun + '00'); c.fillStyle = q; c.fillRect(0, 0, w, h);
  c.fillStyle = B.sun; c.fill(E(x, y, m * .085, m * .085));
  return o;
}
function hills(w, h, B, n, rich) {
  const o = cv(w, h), c = o.x, r = Patatrac.rng(77 + n * 13), u = Math.max(h / 700, w / 1500), col = [B.far, B.mid, B.near][n], y0 = h * [.46, .58, .73][n];
  const f = x => y0 + Math.sin(x / u * [.006, .008, .0055][n] + n * 2.1) * 34 * u + Math.sin(x / u * .017 + n) * 10 * u;
  const p = new Path2D(); p.moveTo(0, h); for (let x = 0; x <= w + 6; x += 6) p.lineTo(x, f(x)); p.lineTo(w, h);
  const puff = (x, y, s, a, b) => { c.fillStyle = b; for (const [i, j, q] of [[0, 0, 1], [-.8, .35, .7], [.8, .35, .7]]) c.fill(E(x + i * s, y + j * s, q * s, q * s)); c.fillStyle = a; for (const [i, j, q] of [[-.12, -.15, .82], [-.85, .22, .5], [.68, .2, .5]]) c.fill(E(x + i * s, y + j * s, q * s, q * s)); };
  for (let i = 0; i < w / u / [46, 80, 130][n]; i++) { const x = r() * w, s = u * (n === 0 ? 9 : n === 1 ? 17 : 26) * (.7 + r() * .7); c.fillStyle = col[1]; c.fillRect(x - s * .12, f(x) - s * 1.1, s * .24, s * 1.4); puff(x, f(x) - s * 1.5, s, col[0], col[1]); }
  if (n === 1) { // la grange et l'épouvantail
    const x = w * .24, s = u * 1.05, y = f(x) + 8 * u; c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = B.barn; c.fill(D('M-46 0V-50L0 -84L46 -50V0Z')); c.fillStyle = 'rgba(30,10,40,.22)'; c.fill(D('M10 0V-77L46 -50V0Z')); c.fillStyle = '#fff'; c.globalAlpha = .85; c.fill(D('M-54 -46L0 -90L54 -46L48 -39L0 -77L-48 -39Z')); c.fillRect(-19, -36, 38, 3); c.fillRect(-19, -36, 3, 36); c.fillRect(16, -36, 3, 36); c.fill(E(0, -56, 7, 7)); c.restore();
  }
  const g = c.createLinearGradient(0, y0 - 40 * u, 0, h); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]); c.fillStyle = g; c.fill(p);
  c.save(); c.clip(p); c.strokeStyle = col[1]; c.globalAlpha = .5; c.lineWidth = [3, 6, 11][n] * u; // sillons
  for (let i = -14; i < 15; i++) { c.beginPath(); c.moveTo(w * .5 + i * 26 * u * (n + 1), y0 - 60 * u); c.quadraticCurveTo(w * .5 + i * 60 * u * (n + 1), y0 + 60 * u, w * .5 + i * 170 * u * (n + 1), h); c.stroke(); }
  c.restore();
  if (n === 2) { // clôture
    c.lineJoin = 'round';
    for (const [dx, a] of [[2.5, col[1]], [0, B.sky[2]]]) { c.globalAlpha = dx ? 1 : .55; c.fillStyle = a; for (let x = 10 * u; x < w; x += 44 * u) { const y = f(x) + 18 * u + dx * u; c.fill(D(`M${x + dx * u} ${y}V${y - 42 * u}l${6 * u} ${-7 * u}l${6 * u} ${7 * u}V${y}Z`)); } c.lineWidth = 6 * u; c.strokeStyle = a; for (const q of [8, 26]) { c.beginPath(); for (let x = 0; x <= w; x += 10) c.lineTo(x, f(x) - q * u + 10 * u + dx * u); c.stroke(); } }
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

window.Art = { INK, VEG, BIOMES, cv, E, D, veg, weapon, crate, box, terrain, crater, tuft, sky, hills, cloud, puff, glow };
})();
