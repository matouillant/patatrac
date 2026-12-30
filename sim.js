/* Patatrac : règles et physique du jeu, sans aucun affichage.
   Une manche = les plans de tous les joueurs + une graine. Le résultat est
   reproductible, donc en ligne il suffira d'échanger les plans. */
(function (root) {
'use strict';

const R = 22, G = 900, DT = 1 / 60, JUMP_MAX = 680, SHOT_MAX = 1080, SOUP_ROUND = 5, WATER = 2;

const WEAPONS = {
  tomate:    { name: 'Tomate',     ammo: Infinity, r: 56, dmg: 40, info: 'Explose au contact' },
  citrouille:{ name: 'Citrouille', ammo: 2, r: 88, dmg: 58, fuse: 2.4, info: 'Rebondit puis explose' },
  pois:      { name: 'Petits pois',ammo: 3, r: 27, dmg: 15, push: 150, info: 'Rafale de cinq' },
  carotte:   { name: 'Carotte',    ammo: 2, r: 66, dmg: 50, info: 'Perce la terre' },
  pasteque:  { name: 'Pastèque',   ammo: 1, r: 60, dmg: 34, info: 'Éclate en pépins' },
  artichaut: { name: 'Artichaut',  ammo: 1, r: 190, dmg: 52, fuse: 1.3, info: 'Explosion en croix' },
  asperge:   { name: 'Asperge',    ammo: 2, r: 58, dmg: 44, grav: 0, speed: 940, info: 'Fusée, file tout droit' },
  banane:    { name: 'Banane',     ammo: 2, r: 64, dmg: 46, turn: 640, info: 'Revient en boomerang' },
  mais:      { name: 'Maïs',       ammo: 1, r: 34, dmg: 15, info: 'Éclate en pop-corn dans le ciel' },
  noix:      { name: 'Noix de coco', ammo: 2, r: 78, dmg: 16, push: 1150, hole: 30, info: 'Peu de dégâts, pousse très fort' },
  ail:       { name: 'Ail',        ammo: 1, r: 200, dmg: 14, push: -720, hole: 26, info: 'Aspire tout le monde vers lui' },
  haricot:   { name: 'Haricots',   ammo: 1, r: 30, dmg: 8, push: 150, info: 'Fait pleuvoir du ciel' },
  pepin:     { name: 'Pépin',      ammo: 0, r: 32, dmg: 16, push: 150 },
  popcorn:   { name: 'Pop-corn',   ammo: 0, r: 36, dmg: 15, push: 170 },
  grain:     { name: 'Haricot',    ammo: 0, r: 40, dmg: 15, push: 170 },
  tonneau:   { name: 'Tonneau',    ammo: 0, r: 92, dmg: 34, push: 460 },
  meteore:   { name: 'Météorite',  ammo: 0, r: 78, dmg: 34, push: 420 },
  fantome:   { name: 'Fantôme',    ammo: 0, r: 54, dmg: 20, push: 300 },
  // zones touchées, pour les bots seulement
  gerbe:     { ammo: 0, r: 105, dmg: 40 }, pluie: { ammo: 0, r: 115, dmg: 40 }
};
const ARSENAL = ['tomate', 'citrouille', 'pois', 'carotte', 'pasteque', 'artichaut', 'asperge', 'banane', 'mais', 'noix', 'ail', 'haricot'];
/** Façons de se déplacer. k = élan par rapport au saut simple, len = longueur de corde. */
const MOVES = {
  saut:    { name: 'Saut',     ammo: Infinity, k: 1, info: 'Le saut simple' },
  ressort: { name: 'Ressort',  ammo: 2, k: 1.45, info: 'Saute deux fois plus haut' },
  grappin: { name: 'Grappin',  ammo: 3, len: 760, info: 'Une corde te hisse là-haut' }
};
const TRIPS = Object.keys(MOVES), STOCK = [...ARSENAL, 'ressort', 'grappin'], TINY = { pois: 5, pepin: 5, popcorn: 6, grain: 6 }, ZONE = { mais: 'gerbe', haricot: 'pluie' };
const ARM = 24; // demi-largeur des bras de l'artichaut

function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.state = () => a; f.load = v => { a = v | 0; }; return f;
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const CIRC = Array.from({ length: 24 }, (_, i) => [Math.cos(i * Math.PI / 12), Math.sin(i * Math.PI / 12)]);

// ---------- huit façons de bâtir un niveau ; tout le reste est tiré au hasard ----------
const LAYOUTS = {
  collines(s, tall) { s.land(s.W * .015, s.W * .985, s.H * s.between(.79, .85), tall ? 58 : 66, null); s.scatter(tall ? 13 : 15, .14, .7, 62, tall ? 135 : 165); },
  archipel(s, tall) {
    const k = tall ? 3 : 5; for (let i = 0; i < k; i++) { const a = s.W * (i + s.between(.025, .09)) / k, b = s.W * (i + s.between(.84, .97)) / k; s.land(a, b, s.H * s.between(.8, .88), 18, null); }
    s.scatter(tall ? 19 : 22, .13, .73, 50, tall ? 112 : 135);
  },
  canyon(s, tall) {
    const a = s.between(.2, .3), b = s.between(.7, .8); s.land(s.W * .01, s.W * a, s.H * s.between(.42, .6), 20, null); s.land(s.W * b, s.W * .99, s.H * s.between(.42, .6), 20, null);
    s.land(s.W * (a - .02), s.W * (b + .02), s.H * s.between(.82, .87), 34, null); s.scatter(tall ? 13 : 14, .13, .72, 54, tall ? 110 : 140);
  },
  colonnes(s, tall) {
    const k = tall ? 5 : s.rand() < .5 ? 8 : 9; let last = .6; for (let i = 0; i < k; i++) { const c = (i + .5) / k, w = s.between(.38, .45) / k; let y; do y = s.between(.46, .84); while (Math.abs(y - last) < .07 || Math.abs(y - last) > .24); last = y; s.land(s.W * (c - w), s.W * (c + w), s.H * y, 12, null); }
    s.scatter(tall ? 10 : 11, .13, .56, 54, tall ? 105 : 135);
  },
  montagne(s, tall) {
    const c = s.between(.3, .7), h = s.H * s.between(.3, .4), w = tall ? s.between(.28, .36) : s.between(.2, .28), step = s.between(76, 104);
    s.land(s.W * .015, s.W * .985, s.H * .87, 14, null, u => { const v = h * Math.exp(-(((u - c) / w) ** 2)) / step, q = Math.floor(v), t = v - q; return -(q + (t > .72 ? (t - .72) / .28 : 0)) * step; });
    s.scatter(tall ? 13 : 14, .12, .74, 54, tall ? 108 : 135);
  },
  escalier(s, tall) {
    const k = tall ? 6 : 9, up = s.rand() < .5, d = s.H * s.between(.06, .08);
    for (let i = 0; i < k; i++) { const j = up ? i : k - 1 - i; s.land(s.W * (i / k + .005) - (i ? 6 : 0), s.W * ((i + 1) / k - .005) + 6, s.H * .88 - j * d, 8, null); }
    s.scatter(tall ? 12 : 13, .12, .74, 54, tall ? 108 : 135);
  },
  gruyere(s, tall) {
    s.land(s.W * .03, s.W * .97, s.H * s.between(.38, .46), tall ? 30 : 36, null); const done = [], n = tall ? 17 : 20;
    for (let t = 0; t < 400 && done.length < n; t++) { const rx = s.between(74, 138), ry = s.between(50, 74), x = s.between(.04, .96) * s.W, y = s.between(.55, .88) * s.H; if (done.every(o => ((o.x - x) / (o.rx + rx + 4)) ** 2 + ((o.y - y) / (o.ry + ry + 14)) ** 2 > 1)) { done.push({ x, y, rx, ry }); s.hole(x, y, rx, ry); } }
    s.scatter(tall ? 7 : 8, .12, .3, 60, tall ? 120 : 145);
  },
  arche(s, tall) {
    s.land(s.W * .02, s.W * .98, s.H * s.between(.54, .62), tall ? 34 : 42, null);
    const k = tall ? 2 : 3; for (let i = 0; i < k; i++) s.hole(s.W * ((i + .5) / k + s.between(-.04, .04)), s.H * s.between(.95, 1.02), s.W * s.between(.3, .38) / k, s.H * s.between(.22, .29));
    s.scatter(tall ? 11 : 13, .12, .5, 56, tall ? 115 : 145);
  }
};

class Sim {
  /** uni : { g, slide, bounce, soupRound, style, decor }, voir univers.js. fast : mode Éclair. arms : arsenal réduit des premières parties. avoid : reliefs récents, à ne pas refaire tout de suite. */
  constructor({ seed, W, H, players, menu, lesson=0, uni = {}, avoid = [], fast = false, arms = null, tuto = false }) {
    Object.assign(this, { W, H, lesson, menu: !!menu, seed, avoid });
    this.style = uni.style || 'doux'; this.G = uni.g || G; this.slide = uni.slide || .8; this.bounce = uni.bounce || .26; this.soupRound = fast ? 2 : uni.soupRound || SOUP_ROUND; this.fast = fast; this.power = fast ? 1.2 : 1; this.arms = arms;
    this.decor = { tonneaux: 0, tremplins: 0, vent: 0, meteores: 0, ...(menu ? {} : uni.decor) }; if (fast && !menu) this.decor.meteores = Math.max(1, this.decor.meteores); this.tuto = tuto; if (tuto) { this.soupRound = 99; this.decor = { tonneaux: 0, tremplins: 0, vent: 0, meteores: 0 }; } this.props = []; this.wind = 0; this.meteors = [];
    const k = this.slow = Math.sqrt(this.G / G); this.jumpMax = JUMP_MAX * (k < 1 ? k * 1.12 : 1); this.shotMax = SHOT_MAX * (k < 1 ? k * 1.05 : 1);
    this.rand = rng(seed);
    this.mask = new Uint8Array(W * H);
    this.lands = [];
    this.soup = H - (menu ? 34 : 70);
    this.brokenRails=0;
    this.railParts=[0,W].flatMap((x,side)=>[.18,.53].map((t,j)=>({
      x,top:t*this.soup,bottom:(t+.17)*this.soup,bit:1<<(2*side+j)
    })));
    this.nextCrate = null; this.round = 0; this.phase = 'plan'; this.t = 0;
    this.projs = []; this.crates = []; this.events = []; this.log = [[]];
    const spots = this.makeLevel(players.length);
    this.chars = players.map((p, i) => ({
      id: i, veg: p.veg, x: spots[i].x, y: spots[i].y, vx: 0, vy: 0, ground: true, rub: 0,
      hp: 100, rescue: false, fly: null, alive: true, dying: 0, dealt: 0, kills: 0, lastHit: -1,
      hook: null, ammo: Object.fromEntries([...ARSENAL.map(w => [w, WEAPONS[w].ammo]), ...TRIPS.map(m => [m, MOVES[m].ammo])])
    }));
    if (arms) for (const c of this.chars) for (const k of STOCK) if (!arms.includes(k)) c.ammo[k] = 0;
    if (tuto) { const x = Math.round(W * .93); let y = 60; while (!this.touch(x, y + 1, 15) && y < H) y++; this.props.push({ k: 'tonneau', x, y, ground: true, fuse: 0, by: -1 }); }
    else if (!menu) { this.furnish(); this.planCrate(); this.planSky(); }
  }
  /** Pose les tonneaux et les trampolines, loin des départs. */
  furnish() {
    const free = this.surfaces().filter(q => { const t = this.touch(q.x, q.y + 2, R); return q.y < this.soup - 60 && t && t[1] < -.9; });
    const put = (k, n, far) => { for (let t = 0; t < 60 && n > 0; t++) { const q = free[Math.floor(this.rand() * free.length)]; if (!q || this.chars.some(c => Math.hypot(c.x - q.x, c.y - q.y) < far) || this.props.some(o => Math.hypot(o.x - q.x, o.y - q.y) < 130)) continue; let y = q.y; while (!this.touch(q.x, y + 1, 15) && y < q.y + 14) y++; this.props.push({ k, x: q.x, y, ground: true, fuse: 0, by: -1 }); n--; } };
    put('tremplin', this.decor.tremplins, 90); put('tonneau', this.decor.tonneaux, 185);
  }
  /** Le ciel de la manche suivante, connu d'avance : vent et points de chute des météorites. */
  planSky() {
    const D = this.decor, live = this.chars.filter(c => c.alive); this.wind = D.vent ? Math.round((this.rand() * 2 - 1) * D.vent / 20) * 20 : 0; this.meteors = [];
    const count = !this.round ? 0 : D.meteores + (this.round >= 4 ? 1 : 0), sky = count && this.surfaces().filter(q => q.sky && q.y < this.nextSoup - 20); if (!sky || !sky.length) return;
    for (let i = 0; i < count; i++) { // assez près de quelqu'un pour l'obliger à choisir
      const c = live[Math.floor(this.rand() * live.length)]; let best = null, bs = 1e9;
      for (let k = 0; k < 14; k++) { const q = sky[Math.floor(this.rand() * sky.length)], s = Math.abs(Math.hypot(q.x - c.x, q.y - c.y) - 130) + this.meteors.reduce((t, m) => t + Math.max(0, 220 - Math.abs(m.x - q.x)), 0); if (s < bs) { bs = s; best = q; } }
      this.meteors.push({ x: best.x, y: best.y, from: this.rand() < .5 ? -1 : 1 });
    }
  }

  // ---------- terrain ----------
  /** Tire des niveaux jusqu'à en trouver un où tout le monde a de la place. */
  makeLevel(n) {
    if (this.menu) { this.land(this.W * .03, this.W * .97, this.H * .66, 9, null); return this.spawns(n); }
    if (this.tuto) { // terrain d'école : un sol calme, une marche à gauche, l'adversaire à droite
      const { W, H } = this; this.cuts = []; this.layout = 'ecole'; this.land(W * .03, W * .97, H * .74, 10, null); this.land(W * .3, W * .56, H * .56, 5, 44);
      return [.17, .83].slice(0, n).map(u => { const x = Math.round(W * u); let y = Math.round(H * .6); while (!this.touch(x, y + 1, R)) y++; return { x, y }; });
    }
    const names = Object.keys(LAYOUTS).filter(k => !this.avoid.includes(k)); let best = null;
    for (let t = 0; t < 12; t++) {
      if (t % 4 === 0) this.layout = names[Math.floor(this.rand() * names.length)]; // quatre essais par relief, pour qu'ils sortent tous aussi souvent
      this.mask.fill(0); this.lands = []; this.cuts = [];
      LAYOUTS[this.layout](this, this.H > this.W);
      const sf = this.surfaces().filter(q => q.y < this.soup - 46); if (sf.length < 60) continue;
      const spots = this.spawns(n); if (!spots) continue;
      let d = 1e9; spots.forEach((a, i) => spots.slice(i + 1).forEach(b => d = Math.min(d, Math.hypot(a.x - b.x, a.y - b.y))));
      const span = (Math.max(...sf.map(q => q.x)) - Math.min(...sf.map(q => q.x))) / this.W, free = Math.min(...spots.map(q => this.reachable(q.x, q.y, 5).length)), score = Math.min(d, 460) + span * 100 + Math.min(free, 8) * 25;
      if (!best || score > best.score) best = { score, spots, mask: this.mask.slice(), lands: this.lands, cuts: this.cuts, layout: this.layout };
      if (d > 330 && span > .8 && free >= 4) break;
    }
    Object.assign(this, { mask: best.mask, lands: best.lands, cuts: best.cuts, layout: best.layout }); return best.spots;
  }
  between(a, b) { return a + this.rand() * (b - a); }
  /** Relief d'un sol, selon l'univers. Renvoie une fonction de x (en unités). */
  relief(len, amp) {
    const rd = () => this.rand(), st = this.style;
    const nodes = (gap, a) => { const v = Array.from({ length: Math.ceil(len / gap) + 2 }, () => (rd() - .5) * 2 * a); return x => { const i = Math.floor(x / gap), u = x / gap - i; return v[i] + (v[i + 1] - v[i]) * u; }; };
    const w = [1, 2.3, 4.1].map((f, k) => [f * (.8 + rd() * .5) * 6.283 / 520, rd() * 6.3, amp / (k + 1.2)]), soft = x => w.reduce((t, [f, p, a]) => t + Math.sin(x * f + p) * a, 0);
    if (st === 'anguleux') { const f = nodes(46 + rd() * 30, amp * .8); return x => f(x); }
    if (st === 'roche') { const f = nodes(24, amp * .28), g = nodes(70, amp * .7); return x => f(x) + g(x); }
    if (st === 'plat') return x => soft(x) * .3;
    if (st === 'crateres') { const c = Array.from({ length: Math.ceil(len / 130) }, () => [rd() * len, 26 + rd() * 22]); return x => soft(x) * .6 + c.reduce((t, [a, q]) => { const d = Math.abs(x - a) / q; return t + (d < 1 ? (1 - d * d) * q * .42 : d < 1.35 ? -(1.35 - d) * 12 : 0); }, 0); }
    return soft;
  }
  /** Bloc de terrain. under = null (plonge dans la soupe) ou épaisseur (île flottante). form(u) décale le dessus. */
  land(x0, x1, y, amp, under, form) {
    const { W, H } = this; x0 = Math.max(2, Math.round(x0)); x1 = Math.min(W - 3, Math.round(x1)); if (x1 - x0 < 50) return;
    const f = this.relief(x1 - x0, amp), g = this.relief(x1 - x0, 8), top = [], bot = [], sharp = this.style === 'anguleux' || this.style === 'roche', k = under ? (this.style === 'plat' ? 9 : 5) : Math.max(6, (x1 - x0) / 60);
    for (let x = x0; x <= x1; x++) {
      const u = (x - x0) / (x1 - x0), e = Math.pow(Math.abs(2 * u - 1), k), t = clamp(Math.round(y + f(x - x0) + e * e * (under ? 24 : 80) + (form ? form(u) : 0)), 4, H);
      const m = 1 - Math.abs(2 * u - 1), b = !under ? H : y + 28 + g(x - x0) + under * (this.style === 'plat' ? Math.min(1, m * 7) * .7 : sharp ? Math.pow(m, .8) * 1.25 : Math.sqrt(1 - (2 * u - 1) ** 2));
      const q = clamp(Math.round(b), t + 1, H); top.push(t); bot.push(q); for (let j = t; j < q; j++) this.mask[j * W + x] = 1;
    }
    this.lands.push({ x0, x1, top, bot, y, isle: !!under });
  }
  /** Îles flottantes placées au hasard, sans se gêner ni coller au sol. */
  scatter(n, y0, y1, w0, w1) {
    const { W, H } = this, gap = 116;
    for (let t = 0, k = 0; t < 420 && k < n; t++) {
      const hw = this.between(w0, w1) * 1.09, cx = this.between(hw + W * .02, W * .98 - hw), cy = this.between(y0, y1) * H;
      const bad = this.lands.some(l => l.isle ? cx + hw + 26 > l.x0 && cx - hw - 26 < l.x1 && Math.abs(l.y - cy) < gap : (() => { for (let x = Math.max(l.x0, cx - hw - 12) | 0; x < Math.min(l.x1, cx + hw + 12); x += 8) if (l.top[x - l.x0] < cy + gap + 14) return true; return false; })());
      if (!bad) { this.land(cx - hw, cx + hw, cy, 9, this.between(36, 66)); k++; }
    }
  }
  hole(x, y, rx, ry) {
    const { W, H, mask } = this; this.cuts.push({ x, y, rx, ry });
    for (let j = Math.max(0, Math.ceil(y - ry)); j < Math.min(H, y + ry); j++) { const w = rx * Math.sqrt(Math.max(0, 1 - ((j - y) / ry) ** 2)), a = Math.max(0, Math.ceil(x - w)), b = Math.min(W - 1, Math.floor(x + w)); if (b >= a) mask.fill(0, j * W + a, j * W + b + 1); }
  }
  solid(x, y) {
    x |= 0; y |= 0;
    return x >= 0 && y >= 0 && x < this.W && y < this.H && this.mask[y * this.W + x] === 1;
  }
  carve(x, y, r) {
    const { W, H, mask } = this;
    for (let j = Math.max(0, Math.ceil(y - r)); j <= Math.min(H - 1, y + r); j++) {
      const w = Math.sqrt(Math.max(0, r * r - (j - y) ** 2));
      const a = Math.max(0, Math.ceil(x - w)), b = Math.min(W - 1, Math.floor(x + w));
      if (b >= a) mask.fill(0, j * W + a, j * W + b + 1);
    }
    this.events.push({ t: 'carve', x, y, r }); this.log[this.round].push([x, y, r]);
  }
  carveRect(x0, y0, x1, y1) {
    const { W, H, mask } = this;
    x0 = clamp(Math.round(x0), 0, W); x1 = clamp(Math.round(x1), 0, W);
    for (let j = clamp(Math.round(y0), 0, H); j < clamp(Math.round(y1), 0, H); j++) if (x1 > x0) mask.fill(0, j * W + x0, j * W + x1);
    this.events.push({ t: 'carveRect', x0, y0, x1, y1 }); this.log[this.round].push([x0, y0, x1, y1]);
  }
  spawns(n, clearance = 52) {
    if (this.menu) return Array.from({ length: n }, (_, i) => {
      const x = Math.round(this.W * (.5 + (i - (n - 1) / 2) * Math.min(.21, 96 / this.W)));
      let y = 40; while (!this.touch(x, y, R) && y < this.H) y++;
      return { x, y: y - 1 };
    });
    const c = this.surfaces().filter(q => { const t = this.touch(q.x, q.y + 2, R); return q.y < this.soup - clearance && q.y > 70 && t && t[1] < -.93; }); if (c.length < n) return null;
    // Laisser un peu de sol de chaque côté des points de départ.
    const stable = c.filter(q => q.x>60 && q.x<this.W-60 &&
      [-1,1].every(d=>this.solid(q.x+38*d,q.y+R+13)));
    const spots=stable.length>=n*4 ? stable : c;
    const out = [spots[Math.floor(this.rand() * spots.length)]];
    while (out.length < n) {
      let best = null, bs = -1;
      for (const p of spots) { const s = Math.min(...out.map(o => Math.hypot(o.x - p.x, o.y - p.y))) * (.75 + this.rand() * .25); if (s > bs) { bs = s; best = p; } }
      out.push(best);
    }
    for (let i = n - 1; i > 0; i--) { const k = Math.floor(this.rand() * (i + 1)); [out[i], out[k]] = [out[k], out[i]]; }
    return out.map(q => ({ x: q.x, y: q.y }));
  }

  /** Endroits qu'un saut permet d'atteindre depuis (x, y), avec l'élan à donner. skip = une surface sur n. */
  reachable(x, y, skip = 1) { const g = this.reaching(x, y, skip); let r; do r = g.next(); while (!r.done); return r.value; }
  * reaching(x, y, skip = 1, m = 'saut') {
    const out = [], seen = new Set(), top = this.jumpMax * (MOVES[m].k || 1), far = top ** 2 / this.G * 1.15; let n = 0;
    if (m === 'grappin') { // une corde par degré
      for (let a = -10; a <= 190; a++) {
        const v = this.rope(x, y, Math.cos(a * Math.PI / 180), -Math.sin(a * Math.PI / 180)); if (!v) continue;
        const l = this.landing(x, y, v, m); if (++n % 4 === 0) yield out; if (!l.ok || l.soup || Math.hypot(l.x - x, l.y - y) < 40) continue;
        const k = Math.round(l.x / 12) + ':' + Math.round(l.y / 16); if (!seen.has(k)) { seen.add(k); out.push({ x: l.x, y: l.y, v, land: l }); }
      }
      return out;
    }
    for (const [i, q] of this.surfaces().sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)).entries()) { // les plus proches d'abord
      if (i % skip || Math.abs(q.x - x) > far) continue;
      for (const up of [1.15, .9, 1.36, .62]) {
        const v = this.lob({ x, y }, q, up, top); if (!v) continue;
        const l = this.landing(x, y, v); if (++n % 4 === 0) yield out;
        if (!l.ok || l.soup) continue;
        const k = Math.round(l.x / 9) + ':' + Math.round(l.y / 16); if (!seen.has(k)) { seen.add(k); out.push({ x: l.x, y: l.y, v, land: l }); }
        if (Math.abs(l.x - q.x) < 16 && Math.abs(l.y - q.y) < 20) break;
      }
    }
    return out;
  }

  // ---------- corps ----------
  touch(x, y, r) { // normale du terrain touché, ou null
    let nx = 0, ny = 0, k = 0;
    for (const [c, s] of CIRC) if (this.solid(x + c * r, y + s * r)) { nx -= c; ny -= s; k++; }
    if (!k) return null;
    const d = Math.hypot(nx, ny);
    return d < .01 ? [0, -1] : [nx / d, ny / d];
  }
  /** Corde tirée depuis (x, y) dans une direction : écart jusqu'au point d'accroche, ou null. */
  rope(x, y, ux, uy, len = MOVES.grappin.len) { for (let d = R + 6; d <= len; d += 4) if (this.solid(x + ux * d, y + uy * d)) return d < R + 34 ? null : { x: ux * d, y: uy * d }; return null; }
  /** Donne l'élan d'un déplacement. Renvoie faux si la corde ne trouve rien à accrocher. */
  leave(b, v, m) {
    b.y -= 1; b.ground = false; b.rub = 0; b.hook = null;
    if (m !== 'grappin') { b.vx = v.x; b.vy = v.y; return true; }
    const d = Math.hypot(v.x, v.y) || 1, q = this.rope(b.x, b.y, v.x / d, v.y / d, d + 40); if (!q) return false;
    b.vx = b.vy = 0; b.hook = { x: b.x + q.x, y: b.y + q.y, t: 0, best: 1e9, stall: 0 }; return true;
  }
  /** Accroché sous une plateforme ou contre une paroi : de quel côté est le rebord le plus proche ? 0 = on est déjà dessus, ou c'est trop loin. */
  edge(b) {
    const up = this.solid(b.x, b.y - R - 5) || this.solid(b.x - 9, b.y - R - 3) || this.solid(b.x + 9, b.y - R - 3), l = this.solid(b.x - R - 5, b.y), r = this.solid(b.x + R + 5, b.y); if (!up) return l && !r ? 1 : r && !l ? -1 : 0;
    const open = x => { for (let y = b.y; y > b.y - 170; y -= 5) if (this.solid(x, y)) return false; return x > 10 && x < this.W - 10; };
    for (let k = 4; k < 250; k += 6) for (const d of [1, -1]) if (open(b.x + d * k)) return d; return 0;
  }
  /** Le sol est-il juste sous les pieds dans cette colonne, avec de la place au-dessus ? */
  lip(x, y) { for (let q = y - R - 40; q < y + R - 2; q += 4) if (this.solid(x, q)) return false; for (let q = y + R - 2; q < y + R + 34; q += 3) if (this.solid(x, q)) return true; return false; }
  /** Le long de la corde : on file vers l'accroche, puis un petit élan permet de passer le rebord. */
  haul(b) {
    const h = b.hook; h.t += DT;
    if (h.t < .12) return; // le temps que la corde se tende
    if (h.dir) { // on contourne le rebord et on se hisse dessus
      for (let i = 0; i < 3; i++) {
        const free = (x, y) => !this.touch(x, y, R - 1), d = h.dir; h.n++;
        if (h.up > 8 && this.lip(b.x - d * (R + 10), b.y)) { b.hook = null; b.vx = -d * 190 * this.slow; b.vy = -Math.sqrt(2 * this.G * 34); b.rub = 0; return; }
        if (free(b.x, b.y - 4)) { b.y -= 4; h.up += 4; } else if (free(b.x + d * 4, b.y)) b.x += d * 4; else if (free(b.x + d * 4, b.y + 4)) { b.x += d * 4; b.y += 4; } else h.n = 999;
        if (h.n > 110) { b.hook = null; b.vx = d * 60; b.vy = 0; b.rub = 0; return; }
      }
      return;
    }
    for (let i = 0; i < 4; i++) {
      const dx = h.x - b.x, dy = h.y - b.y, d = Math.hypot(dx, dy) || 1;
      if (d < h.best - 1) { h.best = d; h.stall = 0; } else h.stall++;
      if (d < R + 9 || h.stall > 14 || h.t > 1.6) {
        const edge = this.edge(b); if (edge) { Object.assign(h, { dir: edge, n: 0, up: 0 }); return; }
        b.hook = null; b.vx = dx / d * 250 * this.slow; b.vy = -Math.sqrt(2 * this.G * 135); b.rub = 0; return; }
      b.x += dx / d * 4; b.y += dy / d * 4;
      let n = this.touch(b.x, b.y, R); for (let q = 0; q < 8 && n; q++) { b.x += n[0]; b.y += n[1]; n = this.touch(b.x, b.y, R); }
    }
  }
  // Chaque tronçon reste à sa place quand la soupe monte. Une brèche dure toute la partie.
  railEnd(part){return Math.min(part.bottom,this.soup-12);}
  railAt(x,y,r,broken=this.brokenRails){
    if(x>r && x<this.W-r)return;
    for(const p of this.railParts){
      if(!(broken&p.bit) && Math.abs(x-p.x)<=r && y>=p.top && y<=this.railEnd(p))return p;
    }
  }
  railsInBlast(x,y,r){
    let mask=0;
    for(const p of this.railParts){
      const end=this.railEnd(p);
      if(end>p.top && Math.hypot(x-p.x,y-clamp(y,p.top,end))<=r) mask|=p.bit;
    }
    return mask & ~this.brokenRails;
  }
  breakRails(mask){
    for(const p of this.railParts){
      if(!(mask&p.bit) || (this.brokenRails&p.bit))continue;
      this.brokenRails|=p.bit;
      this.events.push({t:'shatter',x:p.x,y:(p.top+this.railEnd(p))/2,h:this.railEnd(p)-p.top});
    }
  }
  rails(b,prevX){
    if(b.hook || (b.x>R && b.x<this.W-R))return;
    // Un légume déjà sorti par une ouverture ne peut pas rebondir de l'extérieur.
    const dir=b.x<=R && prevX>=R && b.vx<0?1:b.x>=this.W-R && prevX<=this.W-R && b.vx>0?-1:0;
    if(!dir)return;
    const p=this.railAt(dir>0?0:this.W,b.y,0,b.previewBroken);
    if(!p)return;
    b.x=dir>0?R:this.W-R;
    b.vx=dir*clamp(Math.abs(b.vx)*.62,180,740);
    if(b.drill>0){b.drill=0;b.ux=-b.ux;}
    if(b.id===undefined){
      b.previewBroken=(b.previewBroken??this.brokenRails)|p.bit;
    }else{
      this.events.push({t:'rail',x:b.x,y:b.y,id:b.id});
      this.breakRails(p.bit);
    }
  }
  stepBody(b) {
    if (b.hook) return this.haul(b);
    if (b.ground) {
      const n = this.touch(b.x, b.y + 2, R);
      if (n && n[1] < -.05) return;
      b.ground = false; b.rub = 0;
    }
    b.vy = Math.min(b.vy + this.G * DT, 1100);
    const k = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy) * DT / 4));
    for (let i = 0; i < k; i++) {
      const prevX=b.x;
      b.x += b.vx * DT / k; b.y += b.vy * DT / k;
      this.rails(b,prevX);
      let n = this.touch(b.x, b.y, R);
      if (!n) continue;
      const [nx, ny] = n;
      for (let q = 0; q < R && n; q++) { b.x += n[0]; b.y += n[1]; n = this.touch(b.x, b.y, R); }
      const vn = b.vx * nx + b.vy * ny;
      // Une impulsion par légume et par tour, y compris dans la prévision.
      // Au retour, le tapis amortit la chute sans neutraliser les cartes de rebond.
      const pad = vn < 0 && ny < -.5 && this.props.find(o => o.k === 'tremplin' && o.ground &&
        Math.abs(o.x - b.x) < 34 && Math.abs(o.y + 15 - b.y - R) < 20);
      if (pad && !b.hops && b.vy > 140 * this.slow) {
        b.hops = 1;
        const speed = Math.min(640 * this.slow, 360 * this.slow + .42 * b.vy);
        b.vy = -Math.min(speed, Math.sqrt(2 * this.G * Math.max(0, b.y - R - 12)));
        b.vx *= .96; b.rub = 0;
        if (b.id !== undefined) this.events.push({ t:'boing', id:b.id, x:pad.x, y:pad.y, i:this.props.indexOf(pad) });
        break;
      }
      b.hit = -vn; b.rub++;
      if (vn < 0) {
        const tx = b.vx - vn * nx, ty = b.vy - vn * ny;
        const e = pad && !(b.boing > 0 || b.ric) ? .06 : -vn < 120 ? .2 : this.bounce; b.vx = tx * this.slide - vn * e * nx; b.vy = ty * this.slide - vn * e * ny;
      }
      const sp = Math.hypot(b.vx, b.vy);
      if ((ny < -.5 && sp < 80) || (b.rub > 70 && sp < 140 && ny < -.05) || b.rub > 110) // coincé dans un creux : il s'y pose
        { b.ground = true; b.vx = b.vy = 0; b.rub = 0; }
      break;
    }
  }
  /** Où un saut atterrit, si personne ne gêne. pts = trajectoire. */
  landing(x, y, v, m) {
    const b = { x, y, vx: 0, vy: 0, ground: false, rub: 0 }, pts = []; if (!this.leave(b, v, m)) return { x, y, pts, soup: false, ok: false }; const hook = b.hook;
    for (let i = 0; i < 340; i++) {
      this.stepBody(b);
      if (i % 4 === 0) pts.push([b.x, b.y]);
      if (this.inSoup(b)) return { x: b.x, y: b.y, pts, soup: true, hook };
      if (b.ground) break;
    }
    return { x: b.x, y: b.y, pts, soup: false, ok: b.ground, hook };
  }

  /** Endroits où un légume tient debout en ce moment, grottes comprises. sky = à ciel ouvert. */
  surfaces() {
    const out = [], { W, mask } = this, end = Math.min(this.H - 1, Math.floor(this.soup - 30));
    for (let x = 14; x < W - 14; x += 10) {
      let air = 0, sky = true;
      for (let y = 0; y < end; y++) {
        if (!mask[y * W + x]) { air++; continue; }
        if (air >= 60 && y > 50) { let by = y - R, up = 0; while (up < 24 && this.touch(x, by, R)) { by--; up++; } if (up < 24 && !this.solid(x, by - R - 12)) { const t = this.touch(x, by + 2, R); if (t && t[1] < -.55) out.push({ x, y: by, sky }); } }
        air = 0; sky = false;
      }
    }
    return out;
  }
  /** Niveau de la soupe à la manche suivante. */
  get rise() { return Math.round(this.H * (this.fast ? .085 : .055)); }
  get nextSoup() { return this.round + 1 >= this.soupRound - 1 ? this.soup - this.rise : this.soup; }

  // ---------- projectiles ----------
  launch(w, x, y, v, owner) {
    const s = Math.hypot(v.x, v.y) || 1, ux = v.x / s, uy = v.y / s, W = WEAPONS[w], q = W.speed ? W.speed / s : 1;
    return { w, owner, x: x + ux * (R + 8), y: y + uy * (R + 8), vx: v.x * q, vy: v.y * q, ax: W.turn ? (v.x < 0 ? W.turn : -W.turn) : 0, age: 0, r: TINY[w] || 9, dig: 0, stuck: false };
  }
  /** Avance un projectile. Renvoie 'boom', 'soup' ou null. ghost = sans effet sur le monde. */
  flight(p, chars, ghost) {
    const W = WEAPONS[p.w];
    p.age += DT;
    if (W.fuse && p.age >= W.fuse) return 'boom';
    if (p.stuck) { if (this.touch(p.x, p.y + 2, p.r)) return null; p.stuck = false; }
    if (!p.digging) p.vy += this.G * (W.grav ?? 1) * DT;
    if (p.ax) p.vx = clamp(p.vx + p.ax * DT, -1100, 1100);
    if (this.wind && !p.digging && !p.free && !W.speed) p.vx += this.wind * DT;
    if (W.speed && p.age > 2.6) return 'gone';
    if (p.w === 'mais' && p.age > .16 && p.vy >= -20) { if (!ghost) return 'pop'; p.w = 'popcorn'; } // en prévision, on suit le grain du milieu
    const k = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vy) * DT / 6));
    for (let i = 0; i < k; i++) {
      p.x += p.vx * DT / k; p.y += p.vy * DT / k;
      if (p.y > this.soup + 6) return 'soup';
      if(this.railAt(p.x,p.y,p.r))return 'boom';
      if (!W.fuse) for (const c of chars) {
        if (c.id === p.owner && p.age < .3) continue;
        if ((c.x - p.x) ** 2 + (c.y - 5 - p.y) ** 2 < (R + p.r) ** 2) return 'boom';
      }
      if (!W.fuse) for (const o of this.props) if (o.k === 'tonneau' && (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < (17 + p.r) ** 2) return 'boom';
      const n = this.touch(p.x, p.y, p.r);
      if (p.w === 'carotte') {
        if (n || this.solid(p.x, p.y)) {
          if (!p.digging) { p.digging = true; const s = Math.hypot(p.vx, p.vy) || 1; p.vx *= 340 / s; p.vy *= 340 / s; if (!ghost) this.events.push({ t: 'dig', x: p.x, y: p.y }); }
          p.dig += DT / k;
          if (p.dig > .42) return 'boom';
        } else if (p.digging && p.dig > .05) p.digging = false;
        continue;
      }
      if (!n) continue;
      if (!W.fuse) return 'boom';
      let q = n; for (let z = 0; z < 14 && q; z++) { p.x += q[0]; p.y += q[1]; q = this.touch(p.x, p.y, p.r); }
      if (p.w === 'artichaut') { p.stuck = true; p.vx = p.vy = 0; if (!ghost) this.events.push({ t: 'thud', x: p.x, y: p.y }); return null; }
      const vn = p.vx * n[0] + p.vy * n[1];
      if (vn < 0) {
        const tx = p.vx - vn * n[0], ty = p.vy - vn * n[1];
        p.vx = tx * .84 - vn * .52 * n[0]; p.vy = ty * .84 - vn * .52 * n[1];
        if (!ghost && vn < -90) this.events.push({ t: 'bounce', x: p.x, y: p.y });
      }
      break;
    }
    if (p.digging && !ghost) this.carve(p.x, p.y, 13);
    return null;
  }
  trace(w, x, y, v, owner, chars, max = 5) {
    const p = this.launch(w, x, y, v, owner), pts = [];
    for (let i = 0; i < max * 60; i++) {
      const r = this.flight(p, chars, true);
      if (i % 3 === 0) pts.push([p.x, p.y]);
      if (r) return { end: r, x: p.x, y: p.y, pts };
    }
    return { end: null, x: p.x, y: p.y, pts };
  }
  /** Où tombe la tomate d'un fantôme lâchée en x : { x, y, end }. */
  fall(x) { for (let y = -40; y < this.soup; y += 4) { if (this.chars.some(c => c.alive && (c.x - x) ** 2 + (c.y - 5 - y) ** 2 < (R + 10) ** 2) || this.props.some(o => o.k === 'tonneau' && (o.x - x) ** 2 + (o.y - y) ** 2 < 27 ** 2) || this.touch(x, y, 10)) return { x, y, end: 'boom' }; } return { x, y: this.soup, end: 'soup' }; }
  // Normale dirigée du point de contact vers le centre du corps.
  // Une explosion exactement centrée n'a pas de direction privilégiée.
  static impact(x,y){
    const d=Math.hypot(x,y);
    return d<1e-6 ? {dx:0,dy:-1} : {dx:x/d,dy:y/d};
  }
  reach(w, x, y, c) { // part des dégâts reçue par un corps en c (0 à 1)
    if (w === 'artichaut') {
      const dx = Math.abs(c.x - x), dy = Math.abs(c.y - y), L = WEAPONS.artichaut.r;
      if ((dx < ARM + R * .7 && dy < L) || (dy < ARM + R * .7 && dx < L)) return 1 - .35 * Math.max(dx, dy) / L;
      return 0;
    }
    const f = 1 - Math.max(0, Math.hypot(c.x - x, c.y - y) - R * .8) / WEAPONS[w].r;
    return f <= 0 ? 0 : .35 + .65 * f;
  }
  explode(w, x, y, owner, scale = 1) {
    const K = WEAPONS[w], ev = { t: 'boom', w, x, y, r: K.r * scale, owner, hits: [] };
    this.events.push(ev);
    this.breakRails(this.railsInBlast(x,y,ev.r));
    if (w === 'artichaut') {
      this.carveRect(x - K.r, y - ARM, x + K.r, y + ARM);
      this.carveRect(x - ARM, y - K.r, x + ARM, y + K.r);
    } else this.carve(x, y, (K.hole || K.r * .82) * scale);
    for (const c of this.chars) {
      if (!c.alive || c.fly) continue;
      const f = this.reach(w, x, y, c), air = !c.ground;
      if (!f) continue;
      const {dx,dy}=Sim.impact(c.x-x,c.y-y);
      const kick=(K.push || 380)*f*this.slow;
      c.vx+=dx*kick; c.vy+=dy*kick; c.ground = false; c.rub = 0; c.hook = null;
      if (!c.dying) { ev.hits.push(c.id); if (air && c.id !== owner) ev.air = true; } this.hurt(c, Math.round(K.dmg * f * scale * this.power), owner);
    }
    let n = 0; for (const o of this.props) if (o.k === 'tonneau' && !o.fuse && this.reach(w, x, y, o)) { o.fuse = .13 + .06 * n++; o.by = owner; } // réaction en chaîne
    if (w === 'pasteque') for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * .36 + (this.rand() - .5) * .16, s = 330 + this.rand() * 130;
      this.projs.push({ w: 'pepin', owner, x, y: y - 6, vx: Math.cos(a) * s, vy: Math.sin(a) * s, age: 0, r: 5, dig: 0, stuck: false });
    }
    if (w === 'haricot') for (let i = 0; i < 7; i++) this.projs.push({ w: 'grain', owner, x: x + (i - 3) * 31, y: -50 - ((i * 3) % 7) * 75, vx: 0, vy: 640, age: 0, r: 6, dig: 0, stuck: false });
  }
  hurt(c, n, owner) {
    if (n <= 0 || c.dying) return;
    const real = Math.min(n, c.hp);
    c.hp -= real; c.lastHit = owner;
    if (owner >= 0 && owner !== c.id) this.chars[owner].dealt += real;
    this.events.push({ t: 'hurt', id: c.id, n, x: c.x, y: c.y });
    if (c.hp <= 0) c.dying = .5;
  }
  checkSoup(){
    for(const c of this.chars)if(c.alive && this.inSoup(c))this.scald(c);
  }
  inSoup(c){ return !c.fly && c.y >= this.soup-WATER; }
  // Le grappin de secours est indépendant du grappin de déplacement.
  rescueSpot(c){
    let best=null,score=Infinity;
    for(const q of this.surfaces()){
      if(q.y>this.soup-48)continue;
      const t=this.touch(q.x,q.y+2,R);
      if(!t || t[1]>-.75)continue;
      const edge=[-1,1].some(d=>!this.solid(q.x+28*d,q.y+R+12));
      const busy=this.chars.some(o=>o!==c && o.alive && Math.hypot(o.x-q.x,o.y-q.y)<82);
      const cost=Math.hypot(q.x-c.x,(q.y-c.y)*.65)+(edge?145:0)+(busy?200:0);
      if(cost<score){score=cost;best=q;}
    }
    return best;
  }
  tryRescue(c){
    if(!c.rescue || c.dying)return false;
    const dest=this.rescueSpot(c);
    if(!dest)return false;
    c.rescue=false;
    if(this.elan)this.rest(c);
    c.x=clamp(c.x,20,this.W-20);c.y=this.soup-14;
    c.hook=null;c.rub=0;c.ground=false;c.vx=c.vy=0;
    c.fly={x:c.x,y:c.y,x1:dest.x,y1:dest.y,t:0,T:.6+Math.min(.55,Math.hypot(dest.x-c.x,dest.y-c.y)*.0006)};
    this.events.push({t:'splash',x:c.x,y:this.soup,big:true},{t:'rescue',id:c.id,x:c.x,y:this.soup});
    return true;
  }
  retrieve(c){
    const f=c.fly,u=Math.min(1,(f.t+=DT)/f.T);
    c.x=f.x+(f.x1-f.x)*u;
    c.y=f.y+(f.y1-f.y)*u-4*(70+(f.y-f.y1)*.16)*u*(1-u);
    if(u<1)return;
    // Le terrain a pu être détruit pendant le trajet.
    if(this.touch(c.x,c.y,R) || !this.touch(c.x,c.y+2,R) || c.y>=this.soup-2){
      const p=this.rescueSpot(c);
      if(p){c.x=p.x;c.y=p.y;}
    }
    c.fly=null;c.vx=0;c.vy=0;c.ground=!!this.touch(c.x,c.y+2,R);
  }
  scald(c) {
    if(!c.alive || c.fly || this.tryRescue(c))return;
    c.hook=null;c.dying=0;
    this.events.push({t:'splash',x:c.x,y:this.soup,big:true});
    this.die(c,'soup');
  }
  die(c, how) {
    if (!c.alive) return;
    c.alive = false; c.hp = 0; c.round = this.round;
    const by = c.lastHit;
    if (by >= 0 && by !== c.id) this.chars[by].kills++;
    this.events.push({ t: 'die', id: c.id, how, by, x: c.x, y: Math.min(c.y, this.soup) });
    if (how === 'boom') this.explode('tomate', c.x, c.y, by, .7);
  }

  // ---------- déroulement d'une manche ----------
  /** Un tour se joue en deux temps. plans[i] = { first: 'jump' | 'shot', m: 'saut' | 'ressort' | 'grappin', jump: {x,y} | null, w, shot: {x,y} | null }.
      Au premier temps chacun fait son action « first », au second l'autre. Une action absente = on ne fait rien. */
  play(plans) {
    this.round++; this.log[this.round] = []; this.plans = plans;
    if (this.nextCrate) { const k = this.nextCrate; this.nextCrate = null; this.crates.push({ x: k.x, y: Math.max(-30, k.y - 430), ground: false, kind: k.kind }); }
    for (const c of this.chars) { c.lastHit = -1; c.hook = null; c.hops = 0; }
    this.startBeat(1);
  }
  startBeat(n) {
    this.beat = n; this.phase = 'act'; this.t = 0; this.events.push({ t: 'beat', n });
    if (n === 2) { for (const m of this.meteors) { const T = 1.05, x0 = m.x + m.from * 210; this.projs.push({ w: 'meteore', owner: -1, free: true, x: x0, y: -70, vx: (m.x - x0) / T, vy: (m.y + 70) / T - this.G * T / 2, age: 0, r: 15, dig: 0, stuck: false }); } if (this.meteors.length) this.events.push({ t: 'meteors' }); this.meteors = []; }
    for (const c of this.chars) {
      const p = !c.dying && !c.fly && this.plans[c.id]; c.hops = 0; if (!p) continue;
      const act = (p.first === 'shot') === (n === 1) ? 'shot' : 'jump';
      if (!c.alive) { // un éliminé hante la partie : une tomate par tour, lâchée du ciel
        if (act === 'shot' && p.drop) { const x = clamp(p.drop.x, 10, this.W - 10); this.projs.push({ w: 'fantome', owner: c.id, free: true, x, y: -40, vx: 0, vy: 420, age: 0, r: 10, dig: 0, stuck: false }); this.events.push({ t: 'haunt', id: c.id, x }); }
        continue;
      }
      if (p.drop) continue;
      if (act === 'jump' && p.jump) {
        const m = c.ammo[p.m] > 0 ? p.m : 'saut', far = this.jumpMax * (MOVES[m].k || 1), z = Math.hypot(p.jump.x, p.jump.y), v = m !== 'grappin' && z > far + 1 ? { x: p.jump.x * far / z, y: p.jump.y * far / z } : p.jump;
        c.ammo[m]--; const ok = this.leave(c, v, m); this.events.push({ t: 'jump', id: c.id, m, ok, x: c.x, y: c.y });
      }
      else if (act === 'shot' && p.shot) this.fire(c, p);
    }
  }
  calm() { return this.chars.every(c => !c.alive || (c.ground && !c.dying)); }
  step() {
    if (this.phase === 'plan' || this.phase === 'over') return;
    this.t += DT;
    this.checkSoup();
    const live = this.chars.filter(c => c.alive);
    for (const c of live) {
      c.hit = 0; const air = !c.ground;
      if(c.fly)this.retrieve(c);else this.stepBody(c);
      if (air && c.hit > 160) this.events.push({ t: 'land', id: c.id, x: c.x, y: c.y + R, v: c.hit });
      if (this.inSoup(c)) this.scald(c);
      else if (c.dying && (c.dying -= DT) <= 0) { c.dying = 0; this.die(c, 'boom'); }
    }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) this.bump(live[i], live[j]);
    this.checkSoup();
    this.stepCrates(); this.stepProps();
    if (this.phase === 'act') {
      this.stepProjs();
      const quiet = !this.projs.length && this.calm() && this.crates.every(k => k.ground) && this.props.every(o => o.ground && !o.fuse);
      if ((quiet && this.t > .4) || this.t > 14) {
        this.projs = []; this.t = 0;
        if (this.beat === 1 && this.chars.filter(c => c.alive).length > 1) this.phase = 'gap'; else { this.phase = 'after'; this.after(); }
      }
    } else if (this.phase === 'gap') {
      if (this.t > .5) this.startBeat(2);
    } else if (this.phase === 'after') {
      if ((this.t > .5 && this.calm() && this.crates.every(c => c.ground) && this.props.every(o => o.ground && !o.fuse)) || this.t > 7) this.finish();
    }
  }
  bump(a, b) {
    if (a.fly || b.fly || (a.ground && b.ground) || !a.alive || !b.alive) return;
    let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 2 * R - 4) return;
    if (Math.abs(dx) < 4) { dx = a.id % 2 ? 4 : -4; d = Math.hypot(dx, dy) || 4; }
    const nx = dx / d, ny = dy / d, push = (2 * R - 4 - d) / 2;
    const place = (c, s) => { const x = c.x + nx * push * s, y = c.y + ny * push * s; if (!this.touch(x, y, R - 2)) { c.x = x; c.y = y; } };
    place(a, -1); place(b, 1);
    const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (rel < 0) {
      const im = -.85 * rel;
      a.vx -= im * nx; a.vy -= im * ny; b.vx += im * nx; b.vy += im * ny;
      if (im > 90) { a.ground = b.ground = false; a.rub = b.rub = 0; this.events.push({ t: 'bump', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); }
    }
  }
  fire(c, p) {
    if (!(c.ammo[p.w] > 0)) return;
    c.ammo[p.w]--;
    this.events.push({ t: 'shoot', id: c.id, w: p.w, x: c.x, y: c.y, v: p.shot });
    const n = p.w === 'pois' ? 5 : 1;
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * .062, k = 1 + (n > 1 ? (this.rand() - .5) * .08 : 0);
      this.projs.push(this.launch(p.w, c.x, c.y, { x: (p.shot.x * Math.cos(a) - p.shot.y * Math.sin(a)) * k, y: (p.shot.x * Math.sin(a) + p.shot.y * Math.cos(a)) * k }, c.id));
    }
  }
  stepProjs() {
    const live = this.chars.filter(c => c.alive), now = this.projs; this.projs = [];
    const done = new Map();
    for (const p of now) { const r = this.flight(p, live, false); if (r) done.set(p, r); }
    for (let i = 0; i < now.length; i++) for (let j = i + 1; j < now.length; j++) {
      const a = now[i], b = now[j]; // deux tirs qui se croisent explosent en l'air
      if (a.owner !== b.owner && a.age > .08 && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 4) {
        if (!done.has(a)) done.set(a, 'boom'); if (!done.has(b)) done.set(b, 'boom');
        this.events.push({ t: 'clash', x: a.x, y: a.y });
      }
    }
    for (const p of now) {
      const r = done.get(p);
      if (!r) this.projs.push(p);
      else if (r === 'gone') continue;
      else if (r === 'pop') { this.events.push({ t: 'pop', x: p.x, y: p.y }); for (let i = 0; i < 7; i++) this.projs.push({ w: 'popcorn', owner: p.owner, x: p.x + (i - 3) * 9, y: p.y, vx: p.vx + (i - 3) * 52, vy: -70 - this.rand() * 90, age: 0, r: 6, dig: 0, stuck: false }); }
      else if (r === 'soup') this.events.push({ t: 'splash', x: p.x, y: this.soup });
      else this.explode(p.w, p.x, p.y, p.owner);
    }
  }
  /** Retire les miettes de terrain qui flottent après les explosions. */
  sweep() {
    const { W, H, mask } = this, seen = new Uint8Array(W * H), MAX = 520; // on ne regarde que le bord des trous de la manche
    const from = (x, y) => {
      x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (!mask[i] || seen[i]) return;
      const cells = [i]; seen[i] = 1; let big = false;
      for (let k = 0; k < cells.length && !big; k++) {
        const p = cells[k], a = p % W;
        for (const q of [a > 0 ? p - 1 : -1, a < W - 1 ? p + 1 : -1, p - W, p + W]) { if (q < 0 || q >= mask.length || !mask[q]) continue; if (seen[q] === 2) { big = true; break; } if (!seen[q]) { seen[q] = 1; cells.push(q); } }
        if (cells.length > MAX) big = true;
      }
      if (big) { for (const p of cells) seen[p] = 2; return; }
      const runs = []; cells.sort((a, b) => a - b);
      for (const p of cells) { mask[p] = 0; const r = runs[runs.length - 1], x = p % W, y = (p / W) | 0; if (r && r[1] === y && r[0] + r[2] === x) r[2]++; else runs.push([x, y, 1]); }
      this.events.push({ t: 'crumb', runs });
    };
    for (const c of this.log[this.round]) {
      if (c.length === 3) { const [x, y, r] = c, n = Math.ceil(r * 8); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, u = Math.cos(a), v = Math.sin(a); from(x + u * (r + .8), y + v * (r + .8)); from(x + u * (r + 1.7), y + v * (r + 1.7)); } }
      else { const [x0, y0, x1, y1] = c; for (let x = x0 - 1; x <= x1; x++) { from(x, y0 - 1); from(x, y1); } for (let y = y0 - 1; y <= y1; y++) { from(x0 - 1, y); from(x1, y); } }
    }
  }
  after() {
    this.sweep();
    if (this.chars.filter(c => c.alive).length < 2) return;
    if (this.round >= this.soupRound - 1) { this.soup -= this.rise; this.events.push({ t: 'rise' }); this.checkSoup(); }
    else if (this.round === this.soupRound - 2) this.events.push({ t: 'warn' });
    if (this.tuto || this.chars.filter(c=>c.alive).length<2) return; if (this.crates.length < 3) this.planCrate(); this.planSky();
  }
  /** Choisit le prochain colis : visible dès maintenant, il tombe au début de la manche suivante. */
  planCrate() {
    const live = this.chars.filter(c => c.alive), soup = this.nextSoup;
    const near = q => live.map(c => Math.hypot(c.x - q.x, c.y - q.y)).sort((a, b) => a - b);
    const free = this.surfaces().filter(q => q.sky && q.y < soup - 40 && near(q)[0] > 75 && this.crates.every(k => Math.abs(k.x - q.x) > 60));
    if (!free.length) return;
    let best = null, bs = 1e9; // de préférence entre deux joueurs, pour qu'il se dispute
    for (let i = 0; i < 24; i++) { const q = free[Math.floor(this.rand() * free.length)], n = near(q), s = (n[1] || 0) + Math.max(0, n[0] - 300) * 3; if (s < bs) { bs = s; best = q; } }
    const pool = ['soin', 'soin', 'soin', 'soin', 'soin', 'citrouille', 'carotte', 'pasteque', 'artichaut', 'asperge', 'banane', 'mais', 'noix', 'ail', 'haricot', 'ressort', 'grappin'].filter(k => k === 'soin' || !this.arms || this.arms.includes(k));
    this.nextCrate = { x: best.x, y: best.y, kind: pool[Math.floor(this.rand() * pool.length)] };
  }
  collect(c,k){
    if(k.kind==='soin')c.hp=Math.min(100,c.hp+35);else c.ammo[k.kind]++;
    const armed=!c.rescue;
    c.rescue=true;
    this.events.push({t:'pick',armed,id:c.id,kind:k.kind,x:k.x,y:k.y});
  }
  stepCrates() {
    for (const k of this.crates) {
      if (k.ground && !this.touch(k.x, k.y + 2, 15)) k.ground = false;
      if (!k.ground && !k.moving) for (let i = 0; i < 6; i++) { k.y += 1; if (this.touch(k.x, k.y + 1, 15)) { k.ground = true; break; } }
      if (k.y > this.soup) { k.gone = true; this.events.push({ t: 'splash', x: k.x, y: this.soup }); continue; }
      for (const c of [...this.chars].sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y))) if (!k.gone && c.alive && !c.fly && !c.dying && Math.hypot(c.x - k.x, c.y - k.y) < R + 19) {
        k.gone = true;
        this.collect(c,k);
      }
    }
    this.crates = this.crates.filter(k => !k.gone);
  }
  stepProps() {
    for (const o of this.props) {
      if (o.ground && !this.touch(o.x, o.y + 2, 15)) { o.ground = false; o.v = 0; }
      if (!o.ground) { o.v = Math.min((o.v || 0) + this.G * DT, 700); for (let i = 0, k = Math.ceil(o.v * DT); i < k; i++) { o.y += 1; if (this.touch(o.x, o.y + 1, 15)) { o.ground = true; break; } } }
      if (o.y > this.soup) { o.gone = true; this.events.push({ t: 'splash', x: o.x, y: this.soup }); }
      else if (o.fuse && (o.fuse -= DT) <= 0) { o.gone = true; }
    }
    const out = this.props.filter(o => o.gone); if (!out.length) return; this.props = this.props.filter(o => !o.gone);
    for (const o of out) if (o.y <= this.soup) this.explode('tonneau', o.x, o.y, o.by);
  }
  finish() {
    const live = this.chars.filter(c => c.alive);
    if (live.length < 2) { this.phase = 'over'; this.winner = live[0] ? live[0].id : -1; }
    else this.phase = 'plan';
  }

  // ---------- jeu en ligne ----------
  /** Joue la manche d'avance sur une copie et renvoie l'état final. */
  forecast(plans, spy) {
    const o = Object.assign(Object.create(Sim.prototype), this, { mask: this.mask.slice(), chars: this.chars.map(c => ({ ...c, fly:c.fly && {...c.fly}, ammo: { ...c.ammo } })), crates: this.crates.map(k => ({ ...k })), props: this.props.map(k => ({ ...k })), projs: [], events: [], log: [...this.log], rand: rng(0) });
    o.rand.load(this.rand.state()); o.play(plans); for (let i = 0; i < 4000 && o.phase !== 'plan' && o.phase !== 'over'; i++) { o.step(); if (spy) spy(o, i); o.events.length = 0; } return o.state();
  }
  /** Le coup fatal de cette manche, s'il y en a un : { i: numéro du pas, x, y, id }. Sert au ralenti. */
  finale(plans) { let last = null; const st = this.forecast(plans, (o, i) => { for (const e of o.events) if (e.t === 'die') last = { i, x: e.x, y: e.y, id: e.id }; }); return st.p === 'over' ? last : null; }
  state() {
    return { rails:this.brokenRails, r: this.round, p: this.phase, w: this.winner ?? -1, s: this.soup, n: this.nextCrate, q: this.rand.state(), cuts: this.log[this.round], k: this.crates.map(k => ({ ...k })), o: this.props.map(({ k, x, y, ground }) => ({ k, x, y, ground, fuse: 0, by: -1 })), v: this.wind, m: this.meteors,
      c: this.chars.map(c => ({ x: c.x, y: c.y, hp: c.hp, rescue:c.rescue, fly:c.fly && {...c.fly}, alive: c.alive, ground: c.ground, dealt: c.dealt, kills: c.kills, round: c.round, ammo: STOCK.map(w => c.ammo[w] === Infinity ? -1 : c.ammo[w]) })) };
  }
  /** Deux navigateurs peuvent différer d'un cheveu : le terrain n'est refait que si l'écart se voit. */
  same(st) { const a = this.log[this.round], b = st.cuts; return this.round === st.r && a.length === b.length && a.every((u, i) => u.length === b[i].length && u.every((v, j) => Math.abs(v - b[i][j]) < .6)); }
  load(st) {
    Object.assign(this, { brokenRails:st.rails||0, round: st.r, phase: st.p, winner: st.w, soup: st.s, nextCrate: st.n, crates: st.k.map(k => ({ ...k })), props: st.o.map(k => ({ ...k })), wind: st.v, meteors: st.m, projs: [] }); this.rand.load(st.q);
    st.c.forEach((q, i) => { const c = this.chars[i], { ammo, ...rest } = q; Object.assign(c, rest, { vx: 0, vy: 0, dying: 0, hook: null }); STOCK.forEach((w, k) => { c.ammo[w] = ammo[k] < 0 ? Infinity : ammo[k]; }); });
  }
  /** Refait le terrain depuis le début, à partir des trous de chaque manche. */
  replay(log) { this.mask = this.base.slice(); this.log = [[]]; this.events = []; const r = this.round; log.forEach((cuts, i) => { this.round = i + 1; this.log[i + 1] = []; for (const q of cuts) q.length === 3 ? this.carve(...q) : this.carveRect(...q); this.sweep(); }); this.round = r; }

  // ---------- visée ----------
  /** Le tir qui passe par la cible. high = en cloche. Renvoie { shot, miss, t } : miss = distance manquée, t = trajectoire. */
  aim(w, o, to, high, owner = -1, deep = false) {
    const W = WEAPONS[w], dx = to.x - o.x, dy = to.y - o.y, max = this.shotMax, all = [];
    const near = pts => { let m = 1e9; for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1] || pts[i], u = bx - ax, v = by - ay, k = clamp(((to.x - ax) * u + (to.y - ay) * v) / (u * u + v * v || 1), 0, 1); m = Math.min(m, Math.hypot(ax + u * k - to.x, ay + v * k - to.y)); } return m; };
    const test = (v, T) => { const t = this.trace(w, o.x, o.y, v, owner, [], 4 / this.slow); if (t.end) t.pts.push([t.x, t.y]); all.push({ shot: v, t, T, miss: near(t.pts) }); };
    if (W.speed) { const d = Math.hypot(dx, dy) || 1; test({ x: dx / d * max, y: dy / d * max }, 1); }
    else for (const k of [.3, .4, .52, .66, .82, 1, 1.2, 1.42, 1.66, 1.92, 2.2, 2.5]) {
      const T = k / this.slow, s = dx < 0 ? -1 : 1, ax = (W.turn ? -W.turn * s : 0) + this.wind, v = { x: dx / T - ax * T / 2, y: dy / T - this.G * T / 2 }, z = Math.hypot(v.x, v.y);
      if (z < 60) continue; if (z > max) { v.x *= max / z; v.y *= max / z; } test(v, T);
    }
    if (!all.length) test({ x: 0, y: -200 }, 1);
    if (deep && !W.speed && all.every(q => q.miss > 46)) { // aucune courbe directe : on cherche tout autour ce qui éclate le plus près, en contournant l'obstacle
      const end = (a, z) => { const v = { x: Math.cos(a) * z, y: Math.sin(a) * z }, t = this.trace(w, o.x, o.y, v, owner, [], 4 / this.slow); if (t.end) t.pts.push([t.x, t.y]); return { shot: v, t, T: 1, a, z, miss: t.end === 'boom' ? Math.hypot(t.x - to.x, t.y - to.y) : 1e4 }; };
      let b = all[0]; b = { ...b, miss: Math.min(...all.filter(q => q.t.end === 'boom').map(q => Math.hypot(q.t.x - to.x, q.t.y - to.y)), 1e4) }; const keep = q => { if (q.miss < b.miss) b = q; };
      for (let a = -Math.PI * 1.15; a < Math.PI * .16; a += .13) for (const z of [.18, .32, .5, .72, 1]) keep(end(a, max * z));
      if (b.z) for (let k = 0, da = .06, dz = max * .09; k < 5; k++, da *= .55, dz *= .55) { const { a, z } = b; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) keep(end(a + i * da, clamp(z + j * dz, 80, max))); }
      if (b.z) return b;
    }
    const m = Math.min(...all.map(q => q.miss)), ok = all.filter(q => q.miss < Math.max(m + 9, 16)).sort((a, b) => a.T - b.T); return ok[high ? ok.length - 1 : 0];
  }
  /** Un tir plausible vers b, pour les bots. up = angle au hasard. */
  toss(w, a, b, up) {
    const W = WEAPONS[w]; if (W.speed) { const d = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / d * 800, y: (b.y - a.y) / d * 800 }; }
    if (!W.turn) { const v = this.lob(a, b, up, this.shotMax); if (v && this.wind) v.x -= this.wind * Math.min(3, Math.abs((b.x - a.x) / (v.x || 1))) / 2; return v; }
    const T = (.5 + (up + .35) * .9) / this.slow, dx = b.x - a.x, s = dx < 0 ? -1 : 1, v = { x: dx / T + (W.turn * s - this.wind) * T / 2, y: (b.y - a.y) / T - this.G * T / 2 }; return Math.hypot(v.x, v.y) > this.shotMax ? null : v;
  }

  // ---------- bots ----------
  /** Vitesse pour aller de a à b avec l'angle donné (radians au-dessus de l'horizontale), ou null. */
  lob(a, b, up, max) {
    const dx = Math.abs(b.x - a.x) || 1, den = 2 * Math.cos(up) ** 2 * (dx * Math.tan(up) - (a.y - b.y));
    if (den <= 0) return null;
    const v = Math.sqrt(this.G * dx * dx / den);
    return v > max || v < 90 ? null : { x: Math.cos(up) * v * (b.x < a.x ? -1 : 1), y: -Math.sin(up) * v };
  }
  think(i, lvl, rand = Math.random) { const g = this.thinking(i, lvl, rand); let r; do r = g.next(); while (!r.done); return r.value; }
  /** Plan d'un bot, calculé par petits morceaux pour ne pas faire saccader l'affichage.
      0 mou : vise au jugé. 1 normal : vise bien, là où sont les autres.
      2 dur : prévoit où les autres vont sauter, reste loin des bords et pousse vers la soupe. */
  * thinking(i, lvl, rand = Math.random) {
    const me = this.chars[i], foes = this.chars.filter(c => c.alive && c.id !== i), soup = this.nextSoup;
    if (!me.alive) { const f = foes[Math.floor(rand() * foes.length)]; return { first: rand() < .5 ? 'shot' : 'jump', m: 'saut', jump: null, w: 'tomate', shot: null, drop: f ? { x: f.x + (rand() + rand() - 1) * [170, 90, 45][lvl] } : null }; }
    const kegs = this.props.filter(o => o.k === 'tonneau');
    const S = [{ err: .34, pow: .25, spots: 2, ang: 3 }, { err: .13, pow: .1, spots: 4, ang: 6 }, { err: .012, pow: .01, spots: 20, ang: 16 }][lvl];
    const leap = (c, tries) => { // un saut plausible, qui ne finit pas dans la soupe
      for (let k = 0; k < tries; k++) {
        const a = -Math.PI / 2 + (rand() - .5) * 2, v = this.jumpMax * (.5 + .5 * rand()), j = { x: Math.cos(a) * v, y: Math.sin(a) * v }, l = this.landing(c.x, c.y, j);
        if (l.ok && !l.soup) return { jump: j, x: l.x, y: l.y };
      }
      return null;
    };
    const worth = q => {
      let s = q.jump ? rand() * 5 : -12;
      if (q.y > soup - R - 12) s -= 75; else if (q.y > soup - R - 70) s -= 12;
      if (foes.some(f => Math.hypot(f.x - q.x, f.y - q.y) < 80)) s -= 14;
      if (lvl) { for (const m of this.meteors) if (Math.hypot(m.x - q.x, m.y - q.y) < 112) s -= 26; for (const o of kegs) if (Math.hypot(o.x - q.x, o.y - q.y) < 100) s -= 9; }
      const k = lvl && this.nextCrate; if (k && Math.hypot(k.x - q.x, k.y - q.y) < R + 16) s += k.kind === 'soin' ? (100 - me.hp) * .4 + 4 : 18;
      if (lvl === 2) for (const o of [me, ...foes]) s -= Math.max(0, 150 - Math.hypot(q.x - o.x, q.y - o.y)) * (o === me ? .2 : .13); // les tirs tombent surtout là où chacun se trouve maintenant
      if (lvl === 2) for (const d of [-1, 1]) if (this.landing(q.x, q.y, { x: d * 300, y: -240 }).soup) s -= 9; // trop près du bord
      return s;
    };
    const spots = [{ jump: null, x: me.x, y: me.y }]; spots[0].s = worth(spots[0]); yield;
    for (const k of lvl ? [this.nextCrate, ...this.crates] : []) if (k) for (const up of [.8, 1.05, 1.3]) {
      const j = this.lob(me, k, up, this.jumpMax); if (!j) continue;
      const l = this.landing(me.x, me.y, j); if (l.ok && !l.soup && Math.hypot(l.x - k.x, l.y - k.y) < R + 16) { const q = { jump: j, x: l.x, y: l.y }; q.s = worth(q) + (k === this.nextCrate ? 0 : 12); spots.push(q); break; }
    }
    yield;
    for (let k = 0; k < S.spots; k++) { const q = leap(me, 4); if (q) { q.s = worth(q); spots.push(q); } yield; }
    if (lvl) for (const m of ['ressort', 'grappin']) if (me.ammo[m] > 0) for (let k = 0; k < (lvl === 2 ? 6 : 2); k++) { // ressort et corde, un peu plus chers qu'un saut
      let v; if (m === 'grappin') { const a = -Math.PI * rand(); v = this.rope(me.x, me.y, Math.cos(a), Math.sin(a)); } else { const a = -Math.PI / 2 + (rand() - .5) * 1.7, z = this.jumpMax * (1 + .45 * rand()); v = { x: Math.cos(a) * z, y: Math.sin(a) * z }; }
      const l = v && this.landing(me.x, me.y, v, m); if (l && l.ok && !l.soup) { const q = { jump: v, m, x: l.x, y: l.y }; q.s = worth(q) - 3 + (me.y > soup - R - 70 && l.y < me.y - 120 ? 10 : 0); spots.push(q); } yield;
    }
    const safe = spots.filter(q => q.jump).sort((a, b) => b.s - a.s)[0];
    if (lvl === 2) { spots.sort((a, b) => b.s - a.s); spots.length = Math.min(spots.length, 6); }
    if (safe && (lvl || rand() < .3)) spots.push({ first: 'shot', jump: safe.jump, m: safe.m, x: me.x, y: me.y, s: safe.s - 1 }); // tirer d'ici, puis filer à l'abri
    // où seront les autres au moment du tir ?
    const guess = new Map();
    for (const f of foes) {
      const g = [{ x: f.x, y: f.y, p: 1 }];
      if (lvl === 2) { for (let k = 0; k < 22; k++) { const q = leap(f, 1); if (q) g.push({ x: q.x, y: q.y, p: q.y > soup - R - 12 ? .2 : 1 }); if (k % 6 === 5) yield; }
        for (const c of [this.nextCrate, ...this.crates]) if (c) for (const up of [.8, 1.05, 1.3]) { const j = this.lob(f, c, up, this.jumpMax), l = j && this.landing(f.x, f.y, j); if (l && l.ok && !l.soup) { g.push({ x: l.x, y: l.y, p: 7 }); break; } } // un colis attire
        g[0].p = 1.5; const t = g.reduce((a, q) => a + q.p, 0); g.forEach(q => q.p /= t); yield; }
      guess.set(f, g);
    }
    const bag = ARSENAL.filter(w => me.ammo[w] > 0);
    let best = { score: -1e9, first: 'jump', m: 'saut', jump: null, w: 'tomate', shot: null };
    for (const sp of spots) {
      const danger = (w, t) => lvl < 2 ? this.reach(w, t.x, t.y, sp) // le bot dur garde une marge, au cas où il serait bousculé
        : Math.max(...[[0, 0], [38, 0], [-38, 0], [0, 38], [0, -38]].map(([a, b]) => this.reach(w, t.x + a, t.y + b, sp)));
      const self = { id: i, x: sp.x, y: sp.y }, bodies = lvl === 2 ? [self] : [...foes, self];
      if (sp.s > best.score) best = { score: sp.s, first: sp.first || 'jump', m: sp.m || 'saut', jump: sp.jump, w: 'tomate', shot: null };
      for (const f of foes) {
        const g = guess.get(f);
        for (let k = 0; k < S.ang; k++) {
          const w = k % 2 || !lvl && rand() < .5 ? 'tomate' : bag[Math.floor(rand() * bag.length)], shot = this.toss(w, sp, g[k % g.length], -.35 + 1.75 * rand()), zone = ZONE[w] || w;
          if (!shot) continue;
          const t = this.trace(w, sp.x, sp.y, shot, i, bodies, 4); if (t.end !== 'boom') continue;
          const K = { pois: 50, pasteque: 52, mais: 42, haricot: 44 }[w] || WEAPONS[w].dmg, push = WEAPONS[w].push || 380;
          let s = sp.s - (w === 'tomate' ? 0 : 4) - (lvl === 2 ? 2.4 : 1.5) * K * danger(zone, t);
          if (lvl) for (const o of kegs) if (this.reach(zone, t.x, t.y, o)) { s -= 70 * this.reach('tonneau', o.x, o.y, sp); for (const e of foes) for (const q of guess.get(e)) s += q.p * 40 * this.reach('tonneau', o.x, o.y, q); }
          for (const e of foes) for (const q of guess.get(e)) {
            let h = this.reach(zone, t.x, t.y, q);
            if (lvl === 2 && !WEAPONS[w].fuse) { // s'il se trouve sur la trajectoire, le tir éclate sur lui
              const hit = t.pts.find(([x, y], n) => n > 0 && (x - q.x) ** 2 + (y - q.y + 5) ** 2 < 30 ** 2);
              if (hit) { h = 1; s -= q.p * 2.4 * K * this.reach(zone, hit[0], hit[1], sp); }
            }
            if (!h) continue;
            const d = K * h; s += q.p * (Math.min(d, e.hp + 10) + (d >= e.hp ? 25 : 0));
            if (lvl === 2 && s > best.score - 30) { // ce souffle l'enverrait-il dans la soupe ?
              const z = Math.hypot(q.x - t.x, q.y - t.y) || 1, v = (zone === w ? push : 170) * h * this.slow, l = this.landing(q.x, q.y, { x: (q.x - t.x) / z * v, y: (q.y - t.y) / z * v * .8 - v * .5 });
              if (l.soup) s += q.p * (!e.rescue || e.hp <= d ? 55 : 15);
            }
          }
          if (s > best.score || !best.shot && s > best.score - 10) best = { score: s, first: sp.first || 'jump', m: sp.m || 'saut', jump: sp.jump, w, shot };
          if (lvl === 2 && k % 3 === 2) yield;
        }
        yield;
      }
    }
    if (!lvl && rand() < .3) best.shot = null; // le bot mou oublie parfois de tirer
    if (!best.shot || !best.jump) best.first = rand() < .5 ? 'jump' : 'shot'; // une seule action : au temps de son choix
    if (best.shot) {
      const g = () => rand() + rand() - 1, a = g() * S.err, m = 1 + g() * S.pow, { x, y } = best.shot;
      best.shot = { x: (x * Math.cos(a) - y * Math.sin(a)) * m, y: (x * Math.sin(a) + y * Math.cos(a)) * m };
    }
    return best;
  }
}

root.Patatrac = { Sim, WEAPONS, ARSENAL, MOVES, TRIPS, STOCK, LAYOUTS, R, DT, JUMP_MAX, SHOT_MAX, SOUP_ROUND, ARM, rng, clamp };
})(typeof window === 'undefined' ? module.exports : window);
