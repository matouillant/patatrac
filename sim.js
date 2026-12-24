/* Patatrac : règles et physique du jeu, sans aucun affichage.
   Une manche = les plans de tous les joueurs + une graine. Le résultat est
   reproductible, donc en ligne il suffira d'échanger les plans. */
(function (root) {
'use strict';

const R = 22, G = 900, DT = 1 / 60, JUMP_MAX = 610, SHOT_MAX = 1080, SOUP_ROUND = 5, SCALD = 35;

const WEAPONS = {
  tomate:    { name: 'Tomate',     ammo: Infinity, r: 56, dmg: 40, info: 'Explose au contact' },
  citrouille:{ name: 'Citrouille', ammo: 2, r: 88, dmg: 58, fuse: 2.4, info: 'Rebondit puis explose' },
  pois:      { name: 'Petits pois',ammo: 3, r: 27, dmg: 15, info: 'Rafale de cinq' },
  carotte:   { name: 'Carotte',    ammo: 2, r: 66, dmg: 50, info: 'Perce la terre' },
  pasteque:  { name: 'Pastèque',   ammo: 1, r: 60, dmg: 34, info: 'Éclate en pépins' },
  artichaut: { name: 'Artichaut',  ammo: 1, r: 190, dmg: 52, fuse: 1.3, info: 'Explosion en croix' },
  pepin:     { name: 'Pépin',      ammo: 0, r: 32, dmg: 16 }
};
const ARSENAL = ['tomate', 'citrouille', 'pois', 'carotte', 'pasteque', 'artichaut'];
const ARM = 24; // demi-largeur des bras de l'artichaut

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const CIRC = Array.from({ length: 24 }, (_, i) => [Math.cos(i * Math.PI / 12), Math.sin(i * Math.PI / 12)]);

class Sim {
  constructor({ seed, W, H, players, menu }) {
    Object.assign(this, { W, H, menu: !!menu, seed });
    this.rand = rng(seed);
    this.mask = new Uint8Array(W * H);
    this.lands = [];
    this.soup = H - (menu ? 34 : 70);
    this.nextCrate = null; this.round = 0; this.phase = 'plan'; this.t = 0;
    this.projs = []; this.crates = []; this.events = [];
    this.makeLand();
    const spots = this.spawns(players.length);
    this.chars = players.map((p, i) => ({
      id: i, veg: p.veg, x: spots[i].x, y: spots[i].y, vx: 0, vy: 0, ground: true, rub: 0,
      hp: 100, alive: true, dying: 0, dealt: 0, kills: 0, lastHit: -1,
      ammo: Object.fromEntries(ARSENAL.map(w => [w, WEAPONS[w].ammo]))
    }));
    if (!menu) this.planCrate();
  }

  // ---------- terrain ----------
  makeLand() {
    const { W, H, rand } = this;
    const wave = amp => {
      const s = [1, 2.3, 4.1].map((f, k) => [f * (0.8 + rand() * .5), rand() * 6.3, amp / (k + 1.2)]);
      return u => s.reduce((v, [f, p, a]) => v + Math.sin(u * f * 6.283 + p) * a, 0);
    };
    const add = (x0, x1, topF, botF) => {
      x0 = Math.max(2, Math.round(x0)); x1 = Math.min(W - 3, Math.round(x1));
      const top = [], bot = [];
      for (let x = x0; x <= x1; x++) {
        const u = (x - x0) / (x1 - x0), t = clamp(Math.round(topF(u)), 4, H), b = clamp(Math.round(botF(u)), t + 1, H);
        top.push(t); bot.push(b);
        for (let y = t; y < b; y++) this.mask[y * W + x] = 1;
      }
      this.lands.push({ x0, x1, top, bot });
    };
    const round = (u, k) => 1 - Math.pow(Math.abs(2 * u - 1), k); // 0 aux bords, 1 au centre
    const ground = (x0, x1, base, amp) => {
      const n = wave(amp);
      add(x0, x1, u => base + n(u) + Math.pow(1 - round(u, 6), 2) * 90, () => H);
    };
    const island = (cx, cy, hw) => {
      const n = wave(9), m = wave(7), th = 44 + rand() * 26;
      add(cx - hw, cx + hw, u => cy + n(u) + Math.pow(1 - round(u, 5), 2) * 26,
        u => cy + 30 + Math.sqrt(Math.max(0, round(u, 2))) * th + m(u));
    };
    if (this.menu) { ground(W * .03, W * .97, H * .66, 9); return; }
    const tall = H > W, base = H * (tall ? .8 : .77);
    if (rand() < (tall ? .35 : .5)) {
      const c = .38 + rand() * .24, g = (tall ? 34 : 60) + rand() * 20;
      ground(W * .02, W * c - g, base + rand() * 20, tall ? 16 : 30);
      ground(W * c + g, W * .98, base + rand() * 20, tall ? 16 : 30);
    } else ground(W * .03, W * .97, base, tall ? 34 : 44);
    const j = k => (rand() - .5) * k;
    if (tall) {
      const flip = rand() < .5 ? 1 : 0, rows = flip ? [[.5], [.2, .8], [.5]] : [[.24, .76], [.5], [.18, .82]];
      const ys = [.27, .445, .615];
      rows.forEach((r, k) => r.forEach(cx => island(W * (cx + j(.07)), H * (ys[k] + j(.035)), W * (r.length > 1 ? .145 : .2) * (1 + j(.3)))));
    } else {
      [[.16, .3], [.5, .26], [.84, .3], [.33, .52], [.67, .52]].forEach(([cx, cy]) => {
        if (rand() < .9) island(W * (cx + j(.06)), H * (cy + j(.08)), W * .085 * (1 + j(.35)));
      });
    }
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
    this.events.push({ t: 'carve', x, y, r });
  }
  carveRect(x0, y0, x1, y1) {
    const { W, H, mask } = this;
    x0 = clamp(Math.round(x0), 0, W); x1 = clamp(Math.round(x1), 0, W);
    for (let j = clamp(Math.round(y0), 0, H); j < clamp(Math.round(y1), 0, H); j++) if (x1 > x0) mask.fill(0, j * W + x0, j * W + x1);
    this.events.push({ t: 'carveRect', x0, y0, x1, y1 });
  }
  spawns(n) {
    const c = [];
    for (const l of this.lands) for (let x = l.x0 + 34; x < l.x1 - 34; x += 9) {
      const k = x - l.x0, t = l.top[k];
      if (Math.abs(l.top[k - 14] - l.top[k + 14]) > 26 || t > this.soup - 46 || t < 90) continue;
      let y = t - R; while (this.touch(x, y, R) && y > t - R - 30) y--;
      let free = true;
      for (let h = 0; h < 64 && free; h += 8) if (this.solid(x, y - R - h) || this.solid(x - 18, y - h) || this.solid(x + 18, y - h)) free = false;
      if (free) c.push({ x, y });
    }
    if (this.menu) return Array.from({ length: n }, (_, i) => {
      const x = Math.round(this.W * (.5 + (i - (n - 1) / 2) * Math.min(.21, 96 / this.W)));
      let y = 40; while (!this.touch(x, y, R) && y < this.H) y++;
      return { x, y: y - 1 };
    });
    const out = [c[Math.floor(this.rand() * c.length)]];
    while (out.length < n) {
      let best = null, bs = -1;
      for (const p of c) {
        const s = Math.min(...out.map(o => Math.hypot(o.x - p.x, o.y - p.y))) * (.75 + this.rand() * .25);
        if (s > bs) { bs = s; best = p; }
      }
      out.push(best);
    }
    for (let i = n - 1; i > 0; i--) { const k = Math.floor(this.rand() * (i + 1)); [out[i], out[k]] = [out[k], out[i]]; }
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
  stepBody(b) {
    if (b.ground) {
      const n = this.touch(b.x, b.y + 2, R);
      if (n && n[1] < -.05) return;
      b.ground = false; b.rub = 0;
    }
    b.vy = Math.min(b.vy + G * DT, 1100);
    const k = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy) * DT / 4));
    for (let i = 0; i < k; i++) {
      b.x += b.vx * DT / k; b.y += b.vy * DT / k;
      let n = this.touch(b.x, b.y, R);
      if (!n) continue;
      const [nx, ny] = n;
      for (let q = 0; q < R && n; q++) { b.x += n[0]; b.y += n[1]; n = this.touch(b.x, b.y, R); }
      const vn = b.vx * nx + b.vy * ny;
      b.hit = -vn; b.rub++;
      if (vn < 0) {
        const tx = b.vx - vn * nx, ty = b.vy - vn * ny;
        b.vx = tx * .8 - vn * .26 * nx; b.vy = ty * .8 - vn * .26 * ny;
      }
      const sp = Math.hypot(b.vx, b.vy);
      if ((ny < -.5 && sp < 80) || (b.rub > 70 && sp < 140 && ny < -.05)) { b.ground = true; b.vx = b.vy = 0; b.rub = 0; }
      break;
    }
  }
  /** Où un saut atterrit, si personne ne gêne. pts = trajectoire. */
  landing(x, y, v) {
    const b = { x, y: y - 1, vx: v.x, vy: v.y, ground: false, rub: 0 }, pts = [];
    for (let i = 0; i < 260; i++) {
      this.stepBody(b);
      if (i % 4 === 0) pts.push([b.x, b.y]);
      if (b.y > this.soup - 6) return { x: b.x, y: b.y, pts, soup: true };
      if (b.ground) break;
    }
    return { x: b.x, y: b.y, pts, soup: false, ok: b.ground };
  }

  /** Endroits où un légume tient debout en ce moment. */
  surfaces() {
    const out = [];
    for (const l of this.lands) for (let k = 22; k < l.top.length - 22; k += 11) {
      const x = l.x0 + k; let y = l.top[k];
      while (y < l.bot[k] && !this.solid(x, y)) y += 2;
      if (y >= l.bot[k] || y > this.soup - 34) continue;
      let by = y - R, up = 0; while (up < 26 && this.touch(x, by, R)) { by--; up++; }
      if (up < 26 && !this.solid(x, by - R - 18)) out.push({ x, y: by });
    }
    return out;
  }
  /** Niveau de la soupe à la manche suivante. */
  get rise() { return this.H > this.W ? 46 : 36; }
  get nextSoup() { return this.round + 1 >= SOUP_ROUND - 1 ? this.soup - this.rise : this.soup; }

  // ---------- projectiles ----------
  launch(w, x, y, v, owner) {
    const s = Math.hypot(v.x, v.y) || 1, ux = v.x / s, uy = v.y / s;
    return { w, owner, x: x + ux * (R + 8), y: y + uy * (R + 8), vx: v.x, vy: v.y, age: 0, r: w === 'pois' || w === 'pepin' ? 5 : 9, dig: 0, stuck: false };
  }
  /** Avance un projectile. Renvoie 'boom', 'soup' ou null. ghost = sans effet sur le monde. */
  flight(p, chars, ghost) {
    const W = WEAPONS[p.w];
    p.age += DT;
    if (W.fuse && p.age >= W.fuse) return 'boom';
    if (p.stuck) { if (this.touch(p.x, p.y + 2, p.r)) return null; p.stuck = false; }
    if (!p.digging) p.vy += G * DT;
    const k = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vy) * DT / 6));
    for (let i = 0; i < k; i++) {
      p.x += p.vx * DT / k; p.y += p.vy * DT / k;
      if (p.y > this.soup + 6) return 'soup';
      if (!W.fuse) for (const c of chars) {
        if (c.id === p.owner && p.age < .3) continue;
        if ((c.x - p.x) ** 2 + (c.y - 5 - p.y) ** 2 < (R + p.r) ** 2) return 'boom';
      }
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
    const K = WEAPONS[w];
    this.events.push({ t: 'boom', w, x, y, r: K.r * scale, owner });
    if (w === 'artichaut') {
      this.carveRect(x - K.r, y - ARM, x + K.r, y + ARM);
      this.carveRect(x - ARM, y - K.r, x + ARM, y + K.r);
    } else this.carve(x, y, K.r * .82 * scale);
    for (const c of this.chars) {
      if (!c.alive) continue;
      const f = this.reach(w, x, y, c);
      if (!f) continue;
      const d = Math.hypot(c.x - x, c.y - y) || 1, dx = d < 3 ? 0 : (c.x - x) / d, dy = d < 3 ? -1 : (c.y - y) / d;
      const kick = (w === 'pois' || w === 'pepin' ? 150 : 380) * f;
      c.vx += dx * kick; c.vy += dy * kick * .8 - kick * .5; c.ground = false; c.rub = 0;
      this.hurt(c, Math.round(K.dmg * f * scale), owner);
    }
    if (w === 'pasteque') for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * .36 + (this.rand() - .5) * .16, s = 330 + this.rand() * 130;
      this.projs.push({ w: 'pepin', owner, x, y: y - 6, vx: Math.cos(a) * s, vy: Math.sin(a) * s, age: 0, r: 5, dig: 0, stuck: false });
    }
  }
  hurt(c, n, owner) {
    if (n <= 0 || c.dying) return;
    const real = Math.min(n, c.hp);
    c.hp -= real; c.lastHit = owner;
    if (owner >= 0 && owner !== c.id) this.chars[owner].dealt += real;
    this.events.push({ t: 'hurt', id: c.id, n, x: c.x, y: c.y });
    if (c.hp <= 0) c.dying = .7;
  }
  /** La soupe brûle une seule fois par manche, puis renvoie sur la terre ferme la plus proche. */
  scald(c) {
    const first = !c.burns; c.burns = (c.burns || 0) + 1;
    this.events.push({ t: 'splash', x: c.x, y: this.soup, big: true, id: first ? c.id : undefined });
    c.y = this.soup - 12; c.ground = false; c.rub = 0;
    const land = this.surfaces().map(q => ({ ...q, d: Math.abs(q.x - c.x) + Math.max(0, c.y - q.y - 230) })).sort((a, b) => a.d - b.d);
    if (c.dying || (first && c.hp <= SCALD) || !land.length || c.burns > 6) { c.hp = 0; c.dying = 0; this.die(c, 'soup'); return; }
    if (first) this.hurt(c, SCALD, c.lastHit);
    for (let i = 0; i < land.length && i < 40; i += i < 8 ? 1 : 3) for (const T of [1, 1.25, 1.55, 1.85]) {
      const v = { x: (land[i].x - c.x) / T, y: (land[i].y - c.y) / T - G * T / 2 };
      if (Math.abs(v.x) > 560 || v.y < -1050) continue;
      const l = this.landing(c.x, c.y, v);
      if (l.ok && !l.soup) { c.vx = v.x; c.vy = v.y; return; }
    }
    c.vy = -760; c.vx = clamp((land[0].x - c.x) / 1.4, -430, 430);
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
  /** plans[i] = { jump:{x,y}|null, w, shot:{x,y}|null } */
  play(plans) {
    this.round++; this.plans = plans; this.phase = 'jump'; this.t = 0;
    if (this.nextCrate) { const k = this.nextCrate; this.nextCrate = null; this.crates.push({ x: k.x, y: Math.max(-30, k.y - 430), ground: false, kind: k.kind }); }
    for (const c of this.chars) {
      const j = c.alive && plans[c.id] && plans[c.id].jump;
      c.lastHit = -1; c.burns = 0;
      if (j) { c.vx = j.x; c.vy = j.y; c.y -= 1; c.ground = false; c.rub = 0; this.events.push({ t: 'jump', id: c.id, x: c.x, y: c.y }); }
    }
  }
  calm() { return this.chars.every(c => !c.alive || (c.ground && !c.dying)); }
  step() {
    if (this.phase === 'plan' || this.phase === 'over') return;
    this.t += DT;
    const live = this.chars.filter(c => c.alive);
    for (const c of live) {
      c.hit = 0; const air = !c.ground;
      this.stepBody(c);
      if (air && c.hit > 160) this.events.push({ t: 'land', id: c.id, x: c.x, y: c.y + R, v: c.hit });
      if (c.y > this.soup - 2) this.scald(c);
      else if (c.dying && (c.dying -= DT) <= 0) { c.dying = 0; this.die(c, 'boom'); }
    }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) this.bump(live[i], live[j]);
    this.stepCrates();
    if (this.phase === 'jump') {
      if ((this.t > .3 && this.calm() && this.crates.every(k => k.ground)) || this.t > 4.5) { this.phase = 'aim'; this.t = 0; }
    } else if (this.phase === 'aim') {
      if (this.t > .45) { this.phase = 'fire'; this.t = 0; this.fire(); }
    } else if (this.phase === 'fire') {
      this.stepProjs();
      if ((!this.projs.length && this.t > .5 && this.calm()) || this.t > 14) { this.projs = []; this.phase = 'after'; this.t = 0; this.after(); }
    } else if (this.phase === 'after') {
      if ((this.t > .5 && this.calm() && this.crates.every(c => c.ground)) || this.t > 7) this.finish();
    }
  }
  bump(a, b) {
    if ((a.ground && b.ground) || !a.alive || !b.alive) return;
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
  fire() {
    for (const c of this.chars) {
      const p = c.alive && !c.dying && this.plans[c.id];
      if (!p || !p.shot || !(c.ammo[p.w] > 0)) continue;
      c.ammo[p.w]--;
      this.events.push({ t: 'shoot', id: c.id, w: p.w, x: c.x, y: c.y, v: p.shot });
      const n = p.w === 'pois' ? 5 : 1;
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * .062, k = 1 + (n > 1 ? (this.rand() - .5) * .08 : 0);
        this.projs.push(this.launch(p.w, c.x, c.y, {
          x: (p.shot.x * Math.cos(a) - p.shot.y * Math.sin(a)) * k, y: (p.shot.x * Math.sin(a) + p.shot.y * Math.cos(a)) * k
        }, c.id));
      }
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
      else if (r === 'soup') this.events.push({ t: 'splash', x: p.x, y: this.soup });
      else this.explode(p.w, p.x, p.y, p.owner);
    }
  }
  /** Retire les miettes de terrain qui flottent après les explosions. */
  sweep() {
    const { W, H, mask } = this, seen = new Uint8Array(W * H), stack = new Int32Array(W * H);
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i] || seen[i]) continue;
      let n = 0, top = 0; stack[top++] = i; seen[i] = 1; const cells = [];
      while (top) {
        const p = stack[--top], x = p % W; n++; if (n <= 520) cells.push(p);
        if (x > 0 && mask[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack[top++] = p - 1; }
        if (x < W - 1 && mask[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack[top++] = p + 1; }
        if (p >= W && mask[p - W] && !seen[p - W]) { seen[p - W] = 1; stack[top++] = p - W; }
        if (p < W * (H - 1) && mask[p + W] && !seen[p + W]) { seen[p + W] = 1; stack[top++] = p + W; }
      }
      if (n > 520) continue;
      const runs = []; cells.sort((a, b) => a - b);
      for (const p of cells) { mask[p] = 0; const r = runs[runs.length - 1], x = p % W, y = (p / W) | 0; if (r && r[1] === y && r[0] + r[2] === x) r[2]++; else runs.push([x, y, 1]); }
      this.events.push({ t: 'crumb', runs });
    }
  }
  after() {
    this.sweep();
    if (this.chars.filter(c => c.alive).length < 2) return;
    if (this.round >= SOUP_ROUND - 1) { this.soup -= this.rise; this.events.push({ t: 'rise' }); }
    else if (this.round === SOUP_ROUND - 2) this.events.push({ t: 'warn' });
    if (this.crates.length < 3) this.planCrate();
  }
  /** Choisit le prochain colis : visible dès maintenant, il tombe au début de la manche suivante. */
  planCrate() {
    const live = this.chars.filter(c => c.alive), soup = this.nextSoup;
    const near = q => live.map(c => Math.hypot(c.x - q.x, c.y - q.y)).sort((a, b) => a - b);
    const free = this.surfaces().filter(q => q.y < soup - 40 && near(q)[0] > 75 && this.crates.every(k => Math.abs(k.x - q.x) > 60));
    if (!free.length) return;
    let best = null, bs = 1e9; // de préférence entre deux joueurs, pour qu'il se dispute
    for (let i = 0; i < 7; i++) { const q = free[Math.floor(this.rand() * free.length)], s = near(q)[1] || 0; if (s < bs) { bs = s; best = q; } }
    const pool = ['soin', 'soin', 'soin', 'citrouille', 'carotte', 'pasteque', 'artichaut'];
    this.nextCrate = { x: best.x, y: best.y, kind: pool[Math.floor(this.rand() * pool.length)] };
  }
  stepCrates() {
    for (const k of this.crates) {
      if (k.ground && !this.touch(k.x, k.y + 2, 15)) k.ground = false;
      if (!k.ground) for (let i = 0; i < 6; i++) { k.y += 1; if (this.touch(k.x, k.y + 1, 15)) { k.ground = true; break; } }
      if (k.y > this.soup) { k.gone = true; this.events.push({ t: 'splash', x: k.x, y: this.soup }); continue; }
      for (const c of [...this.chars].sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y))) if (!k.gone && c.alive && !c.dying && Math.hypot(c.x - k.x, c.y - k.y) < R + 19) {
        k.gone = true;
        if (k.kind === 'soin') c.hp = Math.min(100, c.hp + 35); else c.ammo[k.kind]++;
        this.events.push({ t: 'pick', id: c.id, kind: k.kind, x: k.x, y: k.y });
      }
    }
    this.crates = this.crates.filter(k => !k.gone);
  }
  finish() {
    const live = this.chars.filter(c => c.alive);
    if (live.length < 2) { this.phase = 'over'; this.winner = live[0] ? live[0].id : -1; }
    else this.phase = 'plan';
  }

  // ---------- bots ----------
  /** Vitesse pour aller de a à b avec l'angle donné (radians au-dessus de l'horizontale), ou null. */
  static lob(a, b, up, max) {
    const dx = Math.abs(b.x - a.x) || 1, den = 2 * Math.cos(up) ** 2 * (dx * Math.tan(up) - (a.y - b.y));
    if (den <= 0) return null;
    const v = Math.sqrt(G * dx * dx / den);
    return v > max || v < 90 ? null : { x: Math.cos(up) * v * (b.x < a.x ? -1 : 1), y: -Math.sin(up) * v };
  }
  think(i, lvl, rand = Math.random) { const g = this.thinking(i, lvl, rand); let r; do r = g.next(); while (!r.done); return r.value; }
  /** Plan d'un bot, calculé par petits morceaux pour ne pas faire saccader l'affichage.
      0 mou : vise au jugé. 1 normal : vise bien, là où sont les autres.
      2 dur : prévoit où les autres vont sauter, reste loin des bords et pousse vers la soupe. */
  * thinking(i, lvl, rand = Math.random) {
    const me = this.chars[i], foes = this.chars.filter(c => c.alive && c.id !== i), soup = this.nextSoup;
    const S = [{ err: .34, pow: .25, spots: 2, ang: 3 }, { err: .13, pow: .1, spots: 4, ang: 6 }, { err: .012, pow: .01, spots: 20, ang: 16 }][lvl];
    const leap = (c, tries) => { // un saut plausible, qui ne finit pas dans la soupe
      for (let k = 0; k < tries; k++) {
        const a = -Math.PI / 2 + (rand() - .5) * 2, v = JUMP_MAX * (.5 + .5 * rand()), j = { x: Math.cos(a) * v, y: Math.sin(a) * v }, l = this.landing(c.x, c.y, j);
        if (l.ok && !l.soup) return { jump: j, x: l.x, y: l.y };
      }
      return null;
    };
    const worth = q => {
      let s = q.jump ? rand() * 5 : -12;
      if (q.y > soup - R - 12) s -= 75; else if (q.y > soup - R - 70) s -= 12;
      if (foes.some(f => Math.hypot(f.x - q.x, f.y - q.y) < 80)) s -= 14;
      const k = lvl && this.nextCrate; if (k && Math.hypot(k.x - q.x, k.y - q.y) < R + 16) s += k.kind === 'soin' ? (100 - me.hp) * .4 + 4 : 18;
      if (lvl === 2) for (const o of [me, ...foes]) s -= Math.max(0, 150 - Math.hypot(q.x - o.x, q.y - o.y)) * (o === me ? .2 : .13); // les tirs tombent surtout là où chacun se trouve maintenant
      if (lvl === 2) for (const d of [-1, 1]) if (this.landing(q.x, q.y, { x: d * 300, y: -240 }).soup) s -= 9; // trop près du bord
      return s;
    };
    const spots = [{ jump: null, x: me.x, y: me.y }]; spots[0].s = worth(spots[0]); yield;
    for (const k of lvl ? [this.nextCrate, ...this.crates] : []) if (k) for (const up of [.8, 1.05, 1.3]) {
      const j = Sim.lob(me, k, up, JUMP_MAX); if (!j) continue;
      const l = this.landing(me.x, me.y, j); if (l.ok && !l.soup && Math.hypot(l.x - k.x, l.y - k.y) < R + 16) { const q = { jump: j, x: l.x, y: l.y }; q.s = worth(q) + (k === this.nextCrate ? 0 : 12); spots.push(q); break; }
    }
    yield;
    for (let k = 0; k < S.spots; k++) { const q = leap(me, 4); if (q) { q.s = worth(q); spots.push(q); } yield; }
    if (lvl === 2) { spots.sort((a, b) => b.s - a.s); spots.length = Math.min(spots.length, 6); }
    // où seront les autres au moment du tir ?
    const guess = new Map();
    for (const f of foes) {
      const g = [{ x: f.x, y: f.y, p: 1 }];
      if (lvl === 2) { for (let k = 0; k < 22; k++) { const q = leap(f, 1); if (q) g.push({ x: q.x, y: q.y, p: q.y > soup - R - 12 ? .2 : 1 }); if (k % 6 === 5) yield; }
        for (const c of [this.nextCrate, ...this.crates]) if (c) for (const up of [.8, 1.05, 1.3]) { const j = Sim.lob(f, c, up, JUMP_MAX), l = j && this.landing(f.x, f.y, j); if (l && l.ok && !l.soup) { g.push({ x: l.x, y: l.y, p: 7 }); break; } } // un colis attire
        g[0].p = 1.5; const t = g.reduce((a, q) => a + q.p, 0); g.forEach(q => q.p /= t); yield; }
      guess.set(f, g);
    }
    const bag = ARSENAL.filter(w => me.ammo[w] > 0);
    let best = { score: -1e9, jump: null, w: 'tomate', shot: null };
    for (const sp of spots) {
      const danger = (w, t) => lvl < 2 ? this.reach(w, t.x, t.y, sp) // le bot dur garde une marge, au cas où il serait bousculé
        : Math.max(...[[0, 0], [38, 0], [-38, 0], [0, 38], [0, -38]].map(([a, b]) => this.reach(w, t.x + a, t.y + b, sp)));
      const self = { id: i, x: sp.x, y: sp.y }, bodies = lvl === 2 ? [self] : [...foes, self];
      if (sp.s > best.score) best = { score: sp.s, jump: sp.jump, w: 'tomate', shot: null };
      for (const f of foes) {
        const g = guess.get(f);
        for (let k = 0; k < S.ang; k++) {
          const w = k % 2 || !lvl && rand() < .5 ? 'tomate' : bag[Math.floor(rand() * bag.length)], shot = Sim.lob(sp, g[k % g.length], -.35 + 1.75 * rand(), SHOT_MAX);
          if (!shot) continue;
          const t = this.trace(w, sp.x, sp.y, shot, i, bodies, 4); if (t.end !== 'boom') continue;
          const K = w === 'pois' ? 50 : w === 'pasteque' ? 52 : WEAPONS[w].dmg;
          let s = sp.s - (w === 'tomate' ? 0 : 4) - (lvl === 2 ? 2.4 : 1.5) * K * danger(w, t);
          for (const e of foes) for (const q of guess.get(e)) {
            let h = this.reach(w, t.x, t.y, q);
            if (lvl === 2 && !WEAPONS[w].fuse) { // s'il se trouve sur la trajectoire, le tir éclate sur lui
              const hit = t.pts.find(([x, y], n) => n > 0 && (x - q.x) ** 2 + (y - q.y + 5) ** 2 < 30 ** 2);
              if (hit) { h = 1; s -= q.p * 2.4 * K * this.reach(w, hit[0], hit[1], sp); }
            }
            if (!h) continue;
            const d = K * h; s += q.p * (Math.min(d, e.hp + 10) + (d >= e.hp ? 25 : 0));
            if (lvl === 2 && s > best.score - 30) { // ce souffle l'enverrait-il dans la soupe ?
              const z = Math.hypot(q.x - t.x, q.y - t.y) || 1, v = 380 * h, l = this.landing(q.x, q.y, { x: (q.x - t.x) / z * v, y: (q.y - t.y) / z * v * .8 - v * .5 });
              if (l.soup) s += q.p * (e.hp <= d + SCALD ? 45 : 30);
            }
          }
          if (s > best.score || !best.shot && s > best.score - 10) best = { score: s, jump: sp.jump, w, shot };
          if (lvl === 2 && k % 3 === 2) yield;
        }
        yield;
      }
    }
    if (!lvl && rand() < .3) best.shot = null; // le bot mou oublie parfois de tirer
    if (best.shot) {
      const g = () => rand() + rand() - 1, a = g() * S.err, m = 1 + g() * S.pow, { x, y } = best.shot;
      best.shot = { x: (x * Math.cos(a) - y * Math.sin(a)) * m, y: (x * Math.sin(a) + y * Math.cos(a)) * m };
    }
    return best;
  }
}

root.Patatrac = { Sim, WEAPONS, ARSENAL, R, DT, JUMP_MAX, SHOT_MAX, SOUP_ROUND, ARM, rng, clamp };
})(typeof window === 'undefined' ? module.exports : window);
