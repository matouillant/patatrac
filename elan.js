/* Patatrac : mode Catapulte (à l'essai). Le légume est le projectile.
   Temps 1 : tout le monde s'élance. Arrêt sur image en plein vol. Temps 2 : chacun déclenche son pouvoir.
   Pas de points de vie : les chocs ramollissent, et plus on est mou, plus on vole loin. Encore ferme, un légume rebondit sur la soupe ; trop mou, il coule. */
(function (root) {
'use strict';
const P = root.Patatrac || (typeof require === 'function' ? require('./sim.js').Patatrac : null), { Sim, WEAPONS, R, DT, rng, clamp } = P;
const ELAN = 900, GEL = .72, VIES = 1, COULE = 28, BAIN = 26;
/** Pouvoirs : un par légume. */
const POWERS = {
  patate:     { name: 'Enclume',  info: 'Plonge et fait trembler le sol' },
  piment:     { name: 'Dynamite', info: 'Explose sur place et te propulse' },
  champignon: { name: 'Ricochet', info: 'Rebondit partout, même sur la soupe' },
  radis:      { name: 'Perceuse', info: 'File droit à travers la terre' }
};
Object.assign(WEAPONS, { enclume: { name: 'Enclume', ammo: 0, r: 112, dmg: 9, push: 270, hole: 30 }, dynamite: { name: 'Dynamite', ammo: 0, r: 172, dmg: 16, push: 460, hole: 40 } });

// ---------- arènes : des îles, du vide, et la soupe dessous ----------
const ARENES = {
  plateau(s) { s.ile(.5, .64, .32, 62, 16); s.ile(.2, .4, .1, 34); s.ile(.8, .4, .1, 34); s.ile(.5, .27, .11, 34); },
  duel(s) { s.ile(.24, .62, .19, 58, 14); s.ile(.76, .62, .19, 58, 14); s.ile(.5, .43, .1, 34); s.ile(.5, .8, .08, 28); s.ile(.5, .2, .09, 30); },
  couronne(s) { s.ile(.5, .5, .13, 44); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .52; s.ile(.5 + Math.cos(a) * .35, .5 + Math.sin(a) * .27, .115, 36); } },
  marches(s) { const m = s.rand() < .5 ? 1 : -1; for (let i = 0; i < 4; i++) s.ile(.5 + m * (i - 1.5) * .24, .76 - i * .13, .125, 44); s.ile(.5 - m * .3, .3, .1, 34); s.ile(.5 + m * .34, .78, .09, 30); },
  piliers(s) { for (let i = 0; i < 4; i++) s.land(s.W * (.05 + i * .24), s.W * (.05 + i * .24 + s.between(.13, .17)), s.H * s.between(.5, .74), 10, null); s.ile(.36, .32, .1, 34); s.ile(.66, .3, .1, 34); },
  pont(s) { s.ile(.5, .66, .41, 24, 9); s.ile(.22, .42, .11, 34); s.ile(.78, .42, .11, 34); s.ile(.5, .26, .12, 34); }
};

class Elan extends Sim {
  constructor(o) {
    const d = o.uni && o.uni.decor || {}; super({ ...o, arms: [], uni: { ...o.uni, decor: { tonneaux: 2, tremplins: d.tremplins ? 2 : 1 } } });
    this.elan = true; this.soupRound = 4; this.vMax = ELAN * (this.slow < 1 ? this.slow * 1.08 : 1); this.gel = GEL / this.slow; this.clock = 0; this.last = {}; this.beat = 0;
    for (const c of this.chars) { c.lives = VIES; this.rest(c); if (!POWERS[c.veg.id]) c.power = 'patate'; else c.power = c.veg.id; }
  }
  ile(x, y, w, under, amp = 7) { w *= 1.16; const j = () => (this.rand() - .5) * .05, cx = clamp(x + j(), w + .015, .985 - w) * this.W; this.land(cx - w * this.W, cx + w * this.W, (y + j()) * this.H, amp, under * this.between(.85, 1.2)); }
  makeLevel(n) {
    if (this.menu) return super.makeLevel(n); const names = Object.keys(ARENES).filter(k => !this.avoid.includes(k)); let best = null;
    for (let t = 0; t < 12; t++) {
      this.mask.fill(0); this.lands = []; this.cuts = []; if (t % 4 === 0) this.layout = names[Math.floor(this.rand() * names.length)]; ARENES[this.layout](this); const spots = this.spawns(n); if (!spots) continue;
      let d = 1e9; spots.forEach((a, i) => spots.slice(i + 1).forEach(b => d = Math.min(d, Math.hypot(a.x - b.x, a.y - b.y)))); if (!best || d > best.d) best = { d, spots, mask: this.mask.slice(), lands: this.lands, cuts: this.cuts, layout: this.layout }; if (d > 190) break;
    }
    Object.assign(this, { mask: best.mask, lands: best.lands, cuts: best.cuts, layout: best.layout }); return best.spots;
  }
  rest(c) { Object.assign(c, { anvil: false, drill: 0, boing: 0, ux: 0, uy: 0, hook: null, hops: 0, fly: null }); }
  get rise() { return Math.round(this.H * .06); }

  // ---------- déroulement ----------
  /** plans[i] = { v } au premier temps (élan), { u } au second (direction du pouvoir, vecteur unité). null = ne rien faire. */
  play(plans) {
    if (this.phase === 'freeze') {
      this.beat = 2; this.phase = 'act'; this.t = 0; this.events.push({ t: 'beat', n: 2 });
      for (const c of this.chars) { const p = c.alive && plans[c.id]; if (p && p.u) this.unleash(c, p.u); } return;
    }
    this.round++; this.log[this.round] = []; this.beat = 1; this.phase = 'act'; this.t = 0; this.events.push({ t: 'beat', n: 1 });
    if (this.nextCrate) { const k = this.nextCrate; this.nextCrate = null; this.crates.push({ x: k.x, y: Math.max(-30, k.y - 430), ground: false, kind: k.kind }); }
    for (const c of this.chars) { c.lastHit = -1; this.rest(c); const p = c.alive && plans[c.id]; if (!p || !p.v) continue; const z = Math.hypot(p.v.x, p.v.y) || 1, k = Math.min(1, this.vMax / z); this.leave(c, { x: p.v.x * k, y: p.v.y * k }); this.events.push({ t: 'jump', id: c.id, m: 'saut', ok: true, x: c.x, y: c.y }); }
  }
  unleash(c, u, ghost) {
    const k = this.slow; c.ground = false; c.rub = 0; c.ux = u.x; c.uy = u.y; c.y -= 1; if (!ghost) this.events.push({ t: 'power', id: c.id, k: c.power, x: c.x, y: c.y, u });
    if (c.power === 'patate') { c.anvil = true; c.vx = u.x * 1000 * k; c.vy = u.y * 1000 * k; }
    else if (c.power === 'piment') { c.vx = u.x * 820 * k; c.vy = u.y * 820 * k; if (!ghost) this.explode('dynamite', c.x, c.y, c.id); }
    else if (c.power === 'champignon') { c.boing = 1.5; c.vx = u.x * 860 * k; c.vy = u.y * 860 * k; }
    else { c.drill = .5; c.vx = u.x * 1000; c.vy = u.y * 1000; }
  }
  /** Avance un corps avec son pouvoir. ghost = prévision, sans toucher au monde. */
  drive(c, ghost) {
    c.hit = 0;
    if (c.fly) { // éjecté par la soupe : un grand bond jusqu'à la terre ferme, sans rien heurter
      const f = c.fly, u = Math.min(1, (f.t += DT) / f.T), top = Math.max(0, f.y - f.y1) * .25 + 150; const x = f.x + (f.x1 - f.x) * u, y = f.y + (f.y1 - f.y) * u - 4 * top * u * (1 - u); c.vx = (x - c.x) / DT; c.vy = (y - c.y) / DT; c.x = x; c.y = y;
      if (u >= 1) { c.fly = null; c.vx = 0; c.vy = 60; c.ground = false; } return;
    }
    if (c.anvil) c.vy += this.G * 1.1 * DT;
    if (c.drill > 0) { c.drill -= DT; c.vx = c.ux * 1000; c.vy = c.uy * 1000; if (ghost) { c.x += c.vx * DT; c.y += c.vy * DT; } else { if (this.touch(c.x + c.ux * 18, c.y + c.uy * 18, R + 3)) this.carve(c.x + c.ux * 16, c.y + c.uy * 16, R + 6); c.vy -= this.G * DT; } if (c.drill <= 0) { c.vx *= .42; c.vy *= .42; } if (ghost) return; }
    const b = this.bounce, s = this.slide; if (c.boing > 0) { c.boing -= DT; if (c.boing <= 0) { c.vx *= .4; c.vy *= .4; } this.bounce = .97; this.slide = 1; } this.stepBody(c); this.bounce = b; this.slide = s;
    if (c.anvil && (c.hit > 0 || c.ground)) { c.anvil = false; if (!ghost) { this.explode('enclume', c.x, c.y + R * .6, c.id); c.vx *= .1; c.vy = 0; } else c.ground = true; }
  }
  calm() { return this.chars.every(c => !c.alive || c.ground); }
  step() {
    if (this.phase !== 'act' && this.phase !== 'after') return; this.t += DT; this.clock += DT;
    const live = this.chars.filter(c => c.alive);
    for (const c of live) { const air = !c.ground; this.drive(c); if (air && c.hit > 160 && !c.boing) this.events.push({ t: 'land', id: c.id, x: c.x, y: c.y + R, v: c.hit }); else if (c.boing > 0 && c.hit > 160) this.events.push({ t: 'bounce', x: c.x, y: c.y }); if (!c.fly && c.y > this.soup - 2) { if (c.boing > 0) { c.y = this.soup - 4; c.vy = -Math.max(620, Math.abs(c.vy)) * .95; this.events.push({ t: 'splash', x: c.x, y: this.soup, big: true }); } else this.scald(c); } } // le champignon ricoche même sur la soupe
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) this.bump(live[i], live[j]);
    this.stepCrates(); this.stepProps(); const still = this.crates.every(k => k.ground) && this.props.every(o => o.ground && !o.fuse);
    if (this.phase === 'act') {
      if (this.beat === 1) { if (this.t >= this.gel) { this.phase = 'freeze'; this.events.push({ t: 'freeze' }); if (this.chars.filter(c => c.alive).length < 2 && this.over()) this.finish(); } }
      else if ((this.t > .5 && this.calm() && still) || this.t > 7) { this.phase = 'after'; this.t = 0; if (this.essai) return; this.sweep(); if (!this.over()) { if (this.round >= this.soupRound - 1) { this.soup -= this.rise; this.events.push({ t: 'rise' }); } else if (this.round === this.soupRound - 2) this.events.push({ t: 'warn' }); if (this.crates.length < 2) this.planCrate(); } }
    } else if ((this.t > .45 && this.calm() && still) || this.t > 5) this.finish();
  }
  over() { return this.chars.filter(c => c.lives > 0).length < 2; }
  finish() {
    const rest = this.chars.filter(c => c.lives > 0); if (rest.length > 1) for (const c of rest) if (!c.alive) { // on revient tout frais, loin des autres
      const live = this.chars.filter(o => o.alive), far = this.surfaces().filter(q => { const t = this.touch(q.x, q.y + 2, R); return q.y < this.nextSoup - 46 && t && t[1] < -.9; }).map(q => ({ q, d: Math.min(420, ...live.map(o => Math.hypot(o.x - q.x, o.y - q.y))) + this.rand() * 60 })).sort((a, b) => b.d - a.d)[0];
      if (!far) { c.lives = 0; continue; } this.rest(c); Object.assign(c, { x: far.q.x, y: far.q.y, vx: 0, vy: 0, ground: true, alive: true, hp: 100, rub: 0, burns: 0 }); this.events.push({ t: 'back', id: c.id, x: c.x, y: c.y });
    }
    const end = this.chars.filter(c => c.lives > 0); if (end.length < 2) { this.phase = 'over'; this.winner = (end[0] || [...this.chars].sort((a, b) => (b.fell || 0) - (a.fell || 0))[0]).id; // tous tombés : le dernier à toucher la soupe l'emporte
      } else this.phase = 'plan';
  }

  // ---------- chocs ----------
  soft(c) { return 1 + 2 * (1 - c.hp / 100); }
  hurt(c, n, owner) { if (owner >= 0) c.lastHit = owner; n = Math.round(n); if (n <= 0) return; const real = Math.min(n, c.hp); c.hp -= real; if (owner >= 0 && owner !== c.id) this.chars[owner].dealt += n; this.events.push({ t: 'hurt', id: c.id, n, x: c.x, y: c.y }); }
  bump(a, b) {
    if (!a.alive || !b.alive || a.fly || b.fly || (a.ground && b.ground)) return; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; if (d > 2 * R + 5) return;
    const nx = dx / d, ny = dy / d, push = Math.max(0, (2 * R - d) / 2), place = (c, s) => { const x = c.x + nx * push * s, y = c.y + ny * push * s; if (!this.touch(x, y, R - 2)) { c.x = x; c.y = y; } }; place(a, -1); place(b, 1);
    const close = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny, key = a.id * 4 + b.id; if (close < 40 || this.clock - (this.last[key] ?? -9) < .16) return; this.last[key] = this.clock;
    const m = c => c.anvil ? 2.6 : c.drill > 0 ? 2.4 : c.boing > 0 ? 2.4 : 1, ma = m(a), mb = m(b), sa = Math.max(0, a.vx * nx + a.vy * ny), sb = Math.max(0, -(b.vx * nx + b.vy * ny)), J = close * .9 / (ma + mb); // chacun repart selon la masse de l'autre et sa propre mollesse
    const ja = J * mb * this.soft(a) * (sa > sb ? .5 : 1), jb = J * ma * this.soft(b) * (sb > sa ? .5 : 1), cap = c => { const v = Math.hypot(c.vx, c.vy); if (v > 1500) { c.vx *= 1500 / v; c.vy *= 1500 / v; } };
    if (!a.anvil) { a.vx -= nx * ja; a.vy -= ny * ja + ja * .22; } if (!b.anvil) { b.vx += nx * jb; b.vy += ny * jb - jb * .3; } cap(a); cap(b); a.ground = b.ground = false; a.rub = b.rub = 0; if (a.drill > .1) a.drill = .1; if (b.drill > .1) b.drill = .1;
    const by = sa > sb ? a : b, to = by === a ? b : a; this.events.push({ t: 'smash', by: by.id, to: to.id, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: close }); this.hurt(b, Math.min(45, sa / 48 * Math.sqrt(ma)), a.id); this.hurt(a, Math.min(45, sb / 48 * Math.sqrt(mb)), b.id);
  }
  explode(w, x, y, owner) {
    const K = WEAPONS[w], own = w === 'enclume' || w === 'dynamite', ev = { t: 'boom', w, x, y, r: K.r, owner, hits: [] }; this.events.push(ev); this.carve(x, y, K.hole || K.r * .6);
    for (const c of this.chars) {
      if (!c.alive || c.fly || own && c.id === owner) continue; const f = this.reach(w, x, y, c); if (!f) continue; const d = Math.hypot(c.x - x, c.y - y) || 1, k = K.push * f * this.slow * this.soft(c);
      if (!c.ground) ev.air = true; ev.hits.push(c.id); c.vx += (c.x - x) / d * k; c.vy += (c.y - y) / d * k * .7 - k * .5; c.ground = false; c.rub = 0; this.hurt(c, K.dmg * f, owner);
    }
    let n = 0; for (const o of this.props) if (o.k === 'tonneau' && !o.fuse && this.reach(w, x, y, o)) { o.fuse = .13 + .06 * n++; o.by = owner; }
  }
  scald(c) {
    if (c.hp > COULE) { // assez ferme : la soupe le renvoie vers la terre la plus proche, un peu plus cuit
      this.events.push({ t: 'splash', x: c.x, y: this.soup, big: true, id: c.id }); this.hurt(c, BAIN, -1); c.y = this.soup - 14; this.rest(c); c.rub = 0; c.ground = false; c.x = clamp(c.x, 20, this.W - 20);
      if (this.essai) { c.vx = 0; c.vy = -760 * this.slow; return; } // essai d'un bot : inutile de chercher où il retombe
      const land = this.surfaces().filter(q => { const t = this.touch(q.x, q.y + 2, R); return q.y < this.soup - 50 && t && t[1] < -.85; }).map(q => ({ q, d: Math.hypot(q.x - c.x, (q.y - c.y) * .6) + (this.chars.some(o => o !== c && o.alive && Math.hypot(o.x - q.x, o.y - q.y) < 90) ? 200 : 0) })).sort((a, b) => a.d - b.d)[0];
      if (land) { c.vx = c.vy = 0; c.fly = { x: c.x, y: c.y, x1: land.q.x, y1: land.q.y, t: 0, T: .8 + land.d * .0006 }; return; }
    }
    const by = c.lastHit; c.lives--; c.fell = this.clock; c.alive = false; c.round = this.round; this.rest(c); c.vx = c.vy = 0; if (by >= 0 && by !== c.id) this.chars[by].kills++;
    this.events.push({ t: 'splash', x: c.x, y: this.soup, big: true }, { t: 'die', id: c.id, how: 'soup', by, x: c.x, y: this.soup, last: c.lives < 1 });
  }

  // ---------- prévisions ----------
  clone() { const log = [...this.log]; log[this.round] = [...log[this.round]]; const o = Object.assign(Object.create(Elan.prototype), this, { mask: this.mask.slice(), chars: this.chars.map(c => ({ ...c, ammo: {}, fly: c.fly && { ...c.fly } })), crates: this.crates.map(k => ({ ...k })), props: this.props.map(k => ({ ...k })), projs: [], events: [], last: { ...this.last }, log, rand: rng(0) }); o.rand.load(this.rand.state()); return o; }
  /** Trajet d'un élan (v) ou d'un pouvoir (u) : points tous les 3 pas. */
  path(c, { v, u }, T = 1.6) {
    const b = { ...c, id: undefined }, pts = []; if (v) this.leave(b, v); else this.unleash(b, u, true);
    for (let i = 0; i < T * 60 / this.slow; i++) { this.drive(b, true); if (i % 3 === 0) pts.push([b.x, b.y]); if (b.boing > 0 && b.y > this.soup - 4) { b.y = this.soup - 5; b.vy = -Math.max(620, Math.abs(b.vy)) * .95; } if (b.y > this.soup - 4 || (b.ground && i > 2)) { pts.push([b.x, b.y]); break; } if (u && c.power === 'radis' && b.drill <= 0) break; } return pts;
  }
  finale(plans) { if (this.phase !== 'freeze') return null; const o = this.clone(); let last = null; o.play(plans); for (let i = 0; i < 1500 && !['plan', 'over'].includes(o.phase); i++) { o.step(); for (const e of o.events) if (e.t === 'die') last = { i, x: e.x, y: e.y, id: e.id }; o.events.length = 0; } return o.phase === 'over' ? last : null; }

  // ---------- bots : ils essaient quelques gestes sur une copie du monde et gardent le meilleur ----------
  * thinking(i, lvl, rand = Math.random) {
    const me0 = this, me = this.chars[i]; if (!me.alive) return null; const S = [{ n: 5, err: .42, pow: .3 }, { n: 11, err: .15, pow: .12 }, { n: 24, err: .03, pow: .03 }][lvl], two = this.phase === 'freeze', foes = this.chars.filter(c => c.alive && c.id !== i), all = [null];
    const rate = function* (plan) { const o = me0.clone(); o.essai = true; const hp = o.chars.map(c => c.hp), lf = o.chars.map(c => c.lives), plans = o.chars.map(() => null); plans[i] = plan; o.play(plans); let near = 1e9;
      for (let k = 0; k < (two ? 105 : 130); k++) { o.step(); if (o.phase === 'freeze') o.play([]); const m = o.chars[i]; for (const c of o.chars) if (c.id !== i && c.alive && m.alive) near = Math.min(near, Math.hypot(c.x - m.x, c.y - m.y)); o.events.length = 0; if (o.phase !== 'act') break; if (k % 26 === 25) yield; }
      let s = rand() * 6 - Math.min(near, 400) * .03; o.chars.forEach((c, k) => { const fall = lf[k] > c.lives, lost = hp[k] - c.hp, risk = !fall && c.y > o.soup - 130 && !c.ground ? 14 : 0; s += k === i ? -(fall ? 95 : 0) - lost * .6 - risk * 1.6 : (fall ? 80 : 0) + lost + risk; }); if (!plan) s -= 7; return s; };
    if (two) for (let k = 0; k < S.n; k++) { const f = foes[k % Math.max(1, foes.length)], a = k < S.n * .5 && f ? Math.atan2(f.y + f.vy * .22 - me.y, f.x + f.vx * .22 - me.x) + (rand() - .5) * .5 : rand() * 6.283; all.push({ u: { x: Math.cos(a), y: Math.sin(a) } }); }
    else for (let k = 0; k < S.n; k++) { const f = foes[k % Math.max(1, foes.length)], v = f && k < S.n * .75 && this.lob(me, { x: f.x + (rand() - .5) * 60, y: f.y - 10 }, .1 + rand() * 1.05, this.vMax), a = -Math.PI * (.08 + .84 * rand()), z = this.vMax * (.4 + .6 * rand()); all.push({ v: v || { x: Math.cos(a) * z, y: Math.sin(a) * z } }); }
    let best = null, bs = -1e9; for (const p of all) { const s = yield* rate(p); if (s > bs) { bs = s; best = p; } yield; }
    if (!best) return null; const g = () => rand() + rand() - 1, q = best.v || best.u, a = g() * S.err, m = best.v ? 1 + g() * S.pow : 1, w = { x: (q.x * Math.cos(a) - q.y * Math.sin(a)) * m, y: (q.x * Math.sin(a) + q.y * Math.cos(a)) * m }; return best.v ? { v: w } : { u: w };
  }
}
root.Elan = Elan; root.POWERS = POWERS; Elan.ARENES = ARENES; Elan.VIES = VIES;
})(typeof window === 'undefined' ? module.exports : window);
