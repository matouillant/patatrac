/* Patatrac : mode Catapulte (à l'essai). Le légume est le projectile.
   Temps 1 : tout le monde s'élance. Arrêt sur image en plein vol. Temps 2 : chacun joue une des quatre cartes de sa main.
   Une carte jouée est aussitôt remplacée. Deux cartes identiques fusionnent en une carte dorée, bien plus forte. Un K.O. ou un colis dore aussi une carte.
   Pas de points de vie : les chocs ramollissent, et plus on est mou, plus on vole loin. Encore ferme, un légume rebondit sur la soupe ; trop mou, il coule. */
(function (root) {
'use strict';
const P = root.Patatrac || (typeof require === 'function' ? require('./sim.js').Patatrac : null), { Sim, WEAPONS, R, DT, rng, clamp } = P;
const ELAN = 900, GEL = .72, VIES = 1, COULE = 22, BAIN = 20, FUSION = .36;
/** Les cartes, dans l'ordre où on les découvre. or = effet de la version dorée. */
const CARTES = {
  enclume: { name: 'Enclume', fem: 1, info: 'Je tombe, tout tremble',      or: 'Séisme géant' },
  bombe:   { name: 'Bombe', fem: 1,   info: 'J’explose sur place',         or: 'Explosion géante' },
  fusee:   { name: 'Fusée', fem: 1,   info: 'Je file tout droit',          or: 'Je traverse la terre' },
  ballon:  { name: 'Ballon',  info: 'Je monte et je me sauve',     or: 'Je lâche trois bombes' },
  ressort: { name: 'Ressort', info: 'Je rebondis partout',         or: 'Chaque rebond explose' },
  geant:   { name: 'Géant',   info: 'Je grossis et j’écrase',      or: 'Je deviens énorme' },
  aimant:  { name: 'Aimant',  info: 'J’attire tout le monde', or: 'J’attire toute l’arène' },
  echange: { name: 'Échange', info: 'Je prends sa place', or: 'Et une bombe pour lui' }
};
const KINDS = Object.keys(CARTES), FUITE = ['ballon', 'fusee', 'ressort', 'echange'];
/** Carte fétiche de chaque légume, toujours dans sa première main. */
const FAVORI = { patate: 'enclume', piment: 'bombe', radis: 'fusee', brocoli: 'ballon', champignon: 'ressort', aubergine: 'geant', avocat: 'aimant', chou: 'echange' };
const ATTIRE = [340, 900], TAILLE = [1.9, 2.9];
Object.assign(WEAPONS, {
  enclume: { name: 'Enclume', ammo: 0, r: 118, dmg: 9, push: 270, hole: 30 }, seisme: { name: 'Séisme', ammo: 0, r: 225, dmg: 15, push: 430, hole: 46 },
  dynamite: { name: 'Bombe', ammo: 0, r: 150, dmg: 11, push: 390, hole: 38 }, mega: { name: 'Mégabombe', ammo: 0, r: 255, dmg: 20, push: 620, hole: 74 },
  petard: { name: 'Pétard', ammo: 0, r: 108, dmg: 11, push: 360, hole: 30 }, choc: { name: 'Choc', ammo: 0, r: 92, dmg: 7, push: 300, hole: 1 }, pas: { name: 'Pas de géant', ammo: 0, r: 105, dmg: 7, push: 280, hole: 14 }, pasor: { name: 'Pas de géant', ammo: 0, r: 165, dmg: 12, push: 400, hole: 26 }
});
const MIENS = new Set(['enclume', 'seisme', 'dynamite', 'mega', 'petard', 'choc', 'pas', 'pasor']); // n'atteignent pas leur auteur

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
    this.elan = true; this.soupRound = 5; this.vMax = ELAN * (this.slow < 1 ? this.slow * 1.08 : 1); this.gel = GEL / this.slow; this.clock = 0; this.last = {}; this.beat = 0;
    this.jeu = [...new Set([...(o.fav && KINDS.includes(o.fav) ? [o.fav] : []), ...KINDS])].slice(0, clamp(o.cartes || 8, 4, 8)); // cartes en circulation : quatre au début, puis toutes
    if (!this.jeu.some(k => FUITE.includes(k))) this.jeu[3] = 'fusee';
    for (const c of this.chars) { c.lives = VIES; this.rest(c); c.fav = FAVORI[c.veg.id] || 'enclume'; this.deal(c); }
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
  rest(c) { Object.assign(c, { anvil: 0, drill: 0, boing: 0, ux: 0, uy: 0, hook: null, hops: 0, fly: null, dash: 0, big: 1, bigT: 0, bal: 0, glide: false, eggs: 0, mag: 0, pull: 0, or: false, k: '', tic: 0 }); }
  get rise() { return Math.round(this.H * .06); }

  // ---------- main ----------
  pickOf(a) { return a[Math.floor(this.rand() * a.length)]; }
  deal(c) {
    const own = this.jeu.includes(c.fav) ? [c.fav] : [], rest = this.jeu.filter(k => !own.includes(k)); while (own.length < 4 && rest.length) own.push(rest.splice(Math.floor(this.rand() * rest.length), 1)[0]);
    if (!own.some(k => FUITE.includes(k))) own[3] = this.pickOf(this.jeu.filter(k => FUITE.includes(k))); c.hand = own.map(k => ({ k, or: false, n: 0, m: 0 }));
  }
  /** La carte de la case i vient d'être jouée : une nouvelle la remplace. Si elle double une carte de la main, les deux fusionnent et on repioche. */
  draw(c, i, again) {
    const rest = c.hand.filter((_, j) => j !== i), plain = rest.filter(q => !q.or), n = this.round + 1; let k;
    if (!again && plain.length && this.rand() < FUSION) { const q = this.pickOf(plain); q.or = q.f = true; q.m = n; this.events.push({ t: 'fusion', id: c.id, k: q.k, i: c.hand.indexOf(q) }); return this.draw(c, i, true); }
    let pool = this.jeu.filter(q => !rest.some(r => r.k === q)); if (!pool.length) pool = this.jeu.filter(q => !plain.some(r => r.k === q)); if (!rest.some(q => FUITE.includes(q.k)) && pool.some(q => FUITE.includes(q))) pool = pool.filter(q => FUITE.includes(q)); // toujours une carte pour se sauver
    c.hand[i] = { k: this.pickOf(pool), or: false, n, m: 0 };
  }
  /** Dore une carte de la main (K.O. ou colis). */
  gild(id, why) { const c = this.chars[id]; if (!c || !c.alive || this.essai) return; const q = this.pickOf(c.hand.filter(k => !k.or)); if (!q) return; q.or = true; q.m = this.phase === 'plan' ? this.round : this.round + 1; this.events.push({ t: 'gild', id, k: q.k, why, x: c.x, y: c.y }); }

  // ---------- déroulement ----------
  /** plans[i] = { v } au premier temps (élan), { i, u } au second (case de la main et direction, vecteur unité). null = ne rien faire. */
  play(plans) {
    if (this.phase === 'freeze') {
      this.beat = 2; this.phase = 'act'; this.t = 0; this.events.push({ t: 'beat', n: 2 });
      const go = this.chars.filter(c => c.alive && plans[c.id] && plans[c.id].u && c.hand[plans[c.id].i]).map(c => { const p = plans[c.id], q = c.hand[p.i]; return [c, { k: q.k, or: q.or, u: p.u, i: p.i }]; }); // les échanges d'abord : c'est l'image figée qui compte
      for (const [c, p] of go.sort((a, b) => (b[1].k === 'echange') - (a[1].k === 'echange'))) { this.unleash(c, p); if (!this.essai) this.draw(c, p.i); } return;
    }
    this.round++; this.log[this.round] = []; this.beat = 1; this.phase = 'act'; this.t = 0; this.events.push({ t: 'beat', n: 1 });
    if (this.nextCrate) { const k = this.nextCrate; this.nextCrate = null; this.crates.push({ x: k.x, y: Math.max(-30, k.y - 430), ground: false, kind: k.kind }); }
    for (const c of this.chars) { c.lastHit = -1; this.rest(c); const p = c.alive && plans[c.id]; if (!p || !p.v) continue; const z = Math.hypot(p.v.x, p.v.y) || 1, k = Math.min(1, this.vMax / z); this.leave(c, { x: p.v.x * k, y: p.v.y * k }); this.events.push({ t: 'jump', id: c.id, m: 'saut', ok: true, x: c.x, y: c.y }); }
  }
  /** Le rival le plus proche de la direction visée : il y en a toujours un. */
  prey(c, u) { let best = null, bs = 1e9; for (const o of this.chars) { if (o.id === c.id || !o.alive || o.fly) continue; const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy) || 1, s = (1 - (dx * u.x + dy * u.y) / d) * 900 + d * .15; if (s < bs) { bs = s; best = o; } } return best; }
  unleash(c, { k, or = false, u = { x: 0, y: -1 } }, ghost) {
    const w = this.slow, go = v => { c.vx = u.x * v * w; c.vy = u.y * v * w; }; c.ground = false; c.rub = 0; c.y -= 1; c.ux = u.x; c.uy = u.y; c.or = or; c.k = k;
    if (!ghost) this.events.push({ t: 'power', id: c.id, k, or, x: c.x, y: c.y, u });
    if (k === 'enclume') { c.anvil = 1; go(1000); }
    else if (k === 'fusee') { if (or) { c.drill = .62; c.vx = u.x * 1050; c.vy = u.y * 1050; } else { c.dash = .46; go(1040); } }
    else if (k === 'bombe') { go(or ? 900 : 780); if (!ghost) this.explode(or ? 'mega' : 'dynamite', c.x, c.y, c.id); }
    else if (k === 'ballon') { c.bal = 1.35; c.glide = true; c.eggs = or ? 3 : 0; c.vx *= .3; c.vy = Math.min(c.vy * .3, -120 * w); }
    else if (k === 'ressort') { c.boing = or ? 2 : 1.6; go(880); }
    else if (k === 'geant') { c.big = TAILLE[+or]; c.bigT = 2; go(700); }
    else if (k === 'aimant') { c.mag = .7; c.took = 0; c.pull = ATTIRE[+or]; go(330); }
    else if (k === 'echange' && !ghost) {
      const o = this.prey(c, u); if (!o) return; const a = { x: c.x, y: c.y + 1, vx: c.vx, vy: c.vy, ground: false }, b = { x: o.x, y: o.y, vx: 0, vy: 0, ground: o.ground }; Object.assign(c, b); Object.assign(o, a); o.rub = 0; o.lastHit = c.id;
      this.events.push({ t: 'swap', by: c.id, to: o.id, x: a.x, y: a.y, x1: b.x, y1: b.y }); if (or) this.explode('petard', o.x + (o.x < this.W / 2 ? 30 : -30), o.y - 12, c.id); // la bombe le pousse vers le bord
    }
  }
  /** Avance un corps avec son pouvoir. ghost = prévision, sans toucher au monde. */
  drive(c, ghost) {
    c.hit = 0;
    if (c.fly) { // éjecté par la soupe : un grand bond jusqu'à la terre ferme, sans rien heurter
      const f = c.fly, u = Math.min(1, (f.t += DT) / f.T), top = Math.max(0, f.y - f.y1) * .25 + 150; const x = f.x + (f.x1 - f.x) * u, y = f.y + (f.y1 - f.y) * u - 4 * top * u * (1 - u); c.vx = (x - c.x) / DT; c.vy = (y - c.y) / DT; c.x = x; c.y = y;
      if (u >= 1) { c.fly = null; c.vx = 0; c.vy = 60; c.ground = false; } return;
    }
    if (c.dash > 0) { c.dash -= DT; c.vy -= this.G * DT * .9; if (c.dash <= 0) { c.vx *= .7; c.vy *= .7; } }
    if (c.anvil) c.vy += this.G * 1.1 * DT;
    if (c.bigT > 0) { c.vy += this.G * .5 * DT; if ((c.bigT -= DT) <= 0) c.big = 1; }
    if (c.glide) { const f = Math.min(1, DT * 5); c.bal -= DT; c.vy -= this.G * DT; if (c.bal > 0) { c.vx += (c.ux * 330 - c.vx) * f; c.vy += ((-250 + c.uy * 130) * this.slow - c.vy) * f; } else { c.vx += (c.ux * 150 - c.vx) * f * .5; c.vy += (285 * this.slow - c.vy) * f * .6; } if (c.eggs && c.bal < .3 * c.eggs + .1) { c.eggs--; if (!ghost) this.projs.push({ w: 'petard', x: c.x, y: c.y + 22, vx: c.vx * .4, vy: 60, r: 8, age: 0, owner: c.id }); } if (c.ground) c.glide = false; }
    if (c.mag > 0) { c.mag -= DT; c.vy -= this.G * DT * .8; if (!ghost) for (const o of this.chars) { if (o === c || !o.alive || o.fly) continue; const dx = c.x - o.x, dy = c.y - o.y, d = Math.hypot(dx, dy) || 1; if (d > c.pull) continue; const f = Math.min(1, DT * 7), v = (430 + d * .5) * this.slow * (.8 + .2 * this.soft(o)); if (d > 2 * R + 12) { o.vx += (dx / d * v - o.vx) * f; o.vy += (dy / d * v - o.vy) * f - this.G * DT * .8; } if (o.ground) { o.ground = false; o.y -= 2; } o.rub = 0; if (!(c.took & 1 << o.id)) { c.took |= 1 << o.id; this.hurt(o, 5, c.id); } o.lastHit = c.id; } }
    if (c.drill > 0) { c.drill -= DT; c.vx = c.ux * 1050; c.vy = c.uy * 1050; if (ghost) { c.x += c.vx * DT; c.y += c.vy * DT; } else { if (this.touch(c.x + c.ux * 18, c.y + c.uy * 18, R + 3)) this.carve(c.x + c.ux * 16, c.y + c.uy * 16, R + 6); c.vy -= this.G * DT; } if (c.drill <= 0) { c.vx *= .42; c.vy *= .42; } if (ghost) { c.solo = true; return; } }
    const b = this.bounce, s = this.slide; if (c.boing > 0) { c.boing -= DT; if (c.boing <= 0) { c.vx *= .4; c.vy *= .4; } this.bounce = .97; this.slide = 1; } this.stepBody(c); this.bounce = b; this.slide = s;
    if (c.glide && c.ground) c.glide = false; if (c.tic > 0) c.tic -= DT;
    if (c.boing > 0 && c.or && c.hit > 160 && !(c.tic > 0) && !ghost) { c.tic = .16; this.explode('choc', c.x, c.y + R * .5, c.id); }
    if (c.bigT > 0 && c.hit > 220 && !(c.tic > 0)) { c.tic = .3; if (!ghost) this.explode(c.or ? 'pasor' : 'pas', c.x, c.y + R * .6, c.id); else c.solo = true; }
    if (c.anvil && (c.hit > 0 || c.ground)) { c.anvil = 0; if (!ghost) { this.explode(c.or ? 'seisme' : 'enclume', c.x, c.y + R * .6, c.id); c.vx *= .1; c.vy = 0; } else c.ground = c.solo = true; }
  }
  calm() { return this.chars.every(c => !c.alive || c.ground); }
  step() {
    if (this.phase !== 'act' && this.phase !== 'after') return; this.t += DT; this.clock += DT;
    const live = this.chars.filter(c => c.alive);
    for (const c of live) { const air = !c.ground; this.drive(c); if (air && c.hit > 160 && !c.boing) this.events.push({ t: 'land', id: c.id, x: c.x, y: c.y + R, v: c.hit }); else if (c.boing > 0 && c.hit > 160) this.events.push({ t: 'bounce', x: c.x, y: c.y }); if (!c.fly && c.y > this.soup - 2) { if (c.boing > 0) { c.y = this.soup - 4; c.vy = -Math.max(620, Math.abs(c.vy)) * .95; this.events.push({ t: 'splash', x: c.x, y: this.soup, big: true }); } else this.scald(c); } } // le champignon ricoche même sur la soupe
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) this.bump(live[i], live[j]);
    const ne = this.events.length; this.stepCrates(); for (const e of this.events.slice(ne)) if (e.t === 'pick') this.gild(e.id, 'colis'); this.stepEggs(); this.stepProps(); const still = !this.projs.length && this.crates.every(k => k.ground) && this.props.every(o => o.ground && !o.fuse);
    if (this.phase === 'act') {
      if (this.beat === 1) { if (this.t >= this.gel) { this.phase = 'freeze'; this.events.push({ t: 'freeze' }); if (this.chars.filter(c => c.alive).length < 2 && this.over()) this.finish(); } }
      else if ((this.t > .5 && this.calm() && still) || this.t > 7) { this.phase = 'after'; this.t = 0; if (this.essai) return; this.sweep(); if (!this.over()) { if (this.round >= this.soupRound - 1) { this.soup -= this.rise; this.events.push({ t: 'rise' }); } else if (this.round === this.soupRound - 2) this.events.push({ t: 'warn' }); if (this.crates.length < 2) this.planCrate(); } }
    } else if ((this.t > .45 && this.calm() && still) || this.t > 5) this.finish();
  }
  /** Les bombes lâchées du ballon. */
  stepEggs() { for (const p of this.projs) { p.age += DT; p.vy = Math.min(p.vy + this.G * DT, 900); p.x += p.vx * DT; p.y += p.vy * DT; if (p.y > this.soup) { p.dead = true; this.events.push({ t: 'splash', x: p.x, y: this.soup }); } else if (this.touch(p.x, p.y, 9) || this.chars.some(c => c.alive && c.id !== p.owner && Math.hypot(c.x - p.x, c.y - p.y) < R + 9)) { p.dead = true; this.explode('petard', p.x, p.y, p.owner); } } if (this.projs.some(p => p.dead)) this.projs = this.projs.filter(p => !p.dead); }
  planCrate() { super.planCrate(); if (this.nextCrate) this.nextCrate.kind = 'or'; }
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
    if (!a.alive || !b.alive || a.fly || b.fly || (a.ground && b.ground && a.big + b.big < 2.1)) return; const ra = R * a.big, rb = R * b.big, dx = b.x - a.x, dy = (b.y - rb) - (a.y - ra), d = Math.hypot(dx, dy) || 1; if (d > ra + rb + 5) return; // un géant grandit vers le haut
    const nx = dx / d, ny = dy / d, push = Math.max(0, Math.min(2 * R, ra + rb - d) / 2), place = (c, s) => { const x = c.x + nx * push * s, y = c.y + ny * push * s; if (!this.touch(x, y, R - 2)) { c.x = x; c.y = y; } }; if (b.big <= a.big) place(b, 1); if (a.big <= b.big) place(a, -1);
    const close = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny, key = a.id * 4 + b.id; if (close < 40 || this.clock - (this.last[key] ?? -9) < .16) return; this.last[key] = this.clock;
    const m = c => c.big > 2 ? 6 : c.big > 1 ? 3.6 : c.dash > 0 ? 2 : c.anvil ? 2.6 : c.drill > 0 ? 3.2 : c.boing > 0 ? 2.4 : 1, ma = m(a), mb = m(b), sa = Math.max(0, a.vx * nx + a.vy * ny), sb = Math.max(0, -(b.vx * nx + b.vy * ny)), J = close * .9 / (ma + mb); // chacun repart selon la masse de l'autre et sa propre mollesse
    const ja = J * mb * this.soft(a) * (sa > sb ? .5 : 1), jb = J * ma * this.soft(b) * (sb > sa ? .5 : 1),
      cap = c => { const v = Math.hypot(c.vx, c.vy); if (v > 1500) { c.vx *= 1500 / v; c.vy *= 1500 / v; } };
    if (!a.anvil) { a.vx -= nx * ja; a.vy -= ny * ja + ja * .22; } if (!b.anvil) { b.vx += nx * jb; b.vy += ny * jb - jb * .3; } cap(a); cap(b); a.ground = b.ground = false; a.rub = b.rub = 0; a.dash = b.dash = 0; a.glide = b.glide = false; a.eggs = b.eggs = 0; if (a.drill > .1) a.drill = .1; if (b.drill > .1) b.drill = .1;
    const by = sa > sb ? a : b, to = by === a ? b : a; this.events.push({ t: 'smash', by: by.id, to: to.id, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - (ra + rb) / 2 + R, v: close, big: by.big > 1 }); this.hurt(b, Math.min(30, sa / 85 * Math.sqrt(ma)), a.id); this.hurt(a, Math.min(30, sb / 85 * Math.sqrt(mb)), b.id);
  }
  explode(w, x, y, owner) {
    const K = WEAPONS[w], own = MIENS.has(w), ev = { t: 'boom', w, x, y, r: K.r, owner, hits: [] }; this.events.push(ev); this.carve(x, y, K.hole || K.r * .6);
    for (const c of this.chars) {
      if (!c.alive || c.fly || own && c.id === owner) continue; const f = this.reach(w, x, y, c) / (c.big > 1 ? 2.2 : 1); if (!f) continue; const d = Math.hypot(c.x - x, c.y - y) || 1, k = K.push * f * this.slow * this.soft(c);
      if (!c.ground) ev.air = true; ev.hits.push(c.id); c.vx += (c.x - x) / d * k; c.vy += (c.y - y) / d * k * .7 - k * .5; c.ground = false; c.rub = 0; c.glide = false; this.hurt(c, K.dmg * f, owner);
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
    const by = c.lastHit; c.lives--; c.fell = this.clock; c.alive = false; c.round = this.round; this.rest(c); c.vx = c.vy = 0; if (by >= 0 && by !== c.id) { this.chars[by].kills++; this.gild(by, 'ko'); }
    this.events.push({ t: 'splash', x: c.x, y: this.soup, big: true }, { t: 'die', id: c.id, how: 'soup', by, x: c.x, y: this.soup, last: c.lives < 1 });
  }

  // ---------- prévisions ----------
  clone() { const log = [...this.log]; log[this.round] = [...log[this.round]]; const o = Object.assign(Object.create(Elan.prototype), this, { mask: this.mask.slice(), chars: this.chars.map(c => ({ ...c, ammo: {}, hand: c.hand.map(q => ({ ...q })), fly: c.fly && { ...c.fly }, hook: c.hook && { ...c.hook } })), crates: this.crates.map(k => ({ ...k })), props: this.props.map(k => ({ ...k })), projs: this.projs.map(p => ({ ...p })), events: [], last: { ...this.last }, log, rand: rng(0) }); o.rand.load(this.rand.state()); return o; }
  /** Trajet d'un élan (v) ou d'une carte (k, u) : points tous les 3 pas. */
  path(c, { v, k, or, u }, T = 1.6) {
    const b = { ...c, id: undefined }, pts = []; if (v) this.leave(b, v); else if (k) { if (k === 'echange') return [[c.x, c.y]]; this.unleash(b, { k, or, u }, true); }
    for (let i = 0; i < T * 60 / this.slow; i++) { this.drive(b, true); if (i % 3 === 0) pts.push([b.x, b.y]); if (b.boing > 0 && b.y > this.soup - 4) { b.y = this.soup - 5; b.vy = -Math.max(620, Math.abs(b.vy)) * .95; } if (b.y > this.soup - 4 || (b.ground && i > 2) || (k && b.solo && !(b.drill > 0))) { pts.push([b.x, b.y]); break; } } return pts;
  }
  /** Ce que fera la carte si les autres ne changent rien : trajet, zone touchée, rivaux concernés et sens dans lequel ils partiront. vel[id] = où chacun est en train d'aller. */
  vise(c, q, vel = {}) {
    const pts = this.path(c, q, q.k === 'ballon' ? 3 : 1.6), end = pts[pts.length - 1], out = { pts, zone: null, foes: [] }, at = (o, i) => { const v = vel[o.id]; return v ? v[Math.min(i, v.length - 1)] : [o.x, o.y]; }, n = pts.length - 1, land = n < 32 / this.slow && end[1] < this.soup - 6;
    if (q.k === 'enclume' && land) out.zone = { w: q.or ? 'seisme' : 'enclume', x: end[0], y: end[1] + R * .6, i: n }; if (q.k === 'geant' && land) out.zone = { w: q.or ? 'pasor' : 'pas', x: end[0], y: end[1] + R * .6, i: n }; if (q.k === 'bombe') out.zone = { w: q.or ? 'mega' : 'dynamite', x: c.x, y: c.y, i: 0 }; if (q.k === 'aimant') out.zone = { x: c.x, y: c.y, r: ATTIRE[+!!q.or], i: 0 };
    if (out.zone && out.zone.w) out.zone.r = WEAPONS[out.zone.w].r;
    if (q.k === 'echange') { const o = this.prey(c, q.u); if (o) out.foes.push({ id: o.id, x: o.x, y: o.y, swap: true }); return out; }
    const near = R * (q.k === 'geant' ? TAILLE[+!!q.or] : 1) + R + 12;
    for (const o of this.chars) { if (o === c || o.id === c.id || !o.alive || o.fly) continue; const z = out.zone;
      if (z) { const [x, y] = at(o, z.i), f = z.w ? this.reach(z.w, z.x, z.y, { ...o, x, y }) : Math.hypot(x - z.x, y - z.y) < z.r ? .6 : 0; if (f) { const d = Math.hypot(x - z.x, y - z.y) || 1, s = z.w ? 1 : -1, dx = (x - z.x) / d * s, dy = (y - z.y) / d * s * (z.w ? .7 : 1) - (z.w ? .5 : 0), l = Math.hypot(dx, dy) || 1; out.foes.push({ id: o.id, x, y, dx: dx / l, dy: dy / l, f: Math.min(1, f * this.soft(o) * .6) }); continue; } }
      for (let i = 1; i <= n; i++) { const [x, y] = at(o, i); if (Math.hypot(pts[i][0] - x, pts[i][1] - y) < near) { const a = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]); out.foes.push({ id: o.id, x, y, dx: Math.cos(a), dy: Math.sin(a), f: Math.min(1, .4 * this.soft(o)) }); break; } }
    } return out;
  }
  finale(plans) { if (this.phase !== 'freeze') return null; const o = this.clone(); let last = null; o.play(plans); for (let i = 0; i < 1500 && !['plan', 'over'].includes(o.phase); i++) { o.step(); for (const e of o.events) if (e.t === 'die') last = { i, x: e.x, y: e.y, id: e.id }; o.events.length = 0; } return o.phase === 'over' ? last : null; }

  // ---------- bots : ils essaient quelques gestes sur une copie du monde et gardent le meilleur ----------
  * thinking(i, lvl, rand = Math.random) {
    const me0 = this, me = this.chars[i]; if (!me.alive) return null; const S = [{ n: 7, err: .42, pow: .3 }, { n: 15, err: .15, pow: .12 }, { n: 32, err: .03, pow: .03 }][lvl], two = this.phase === 'freeze', foes = this.chars.filter(c => c.alive && c.id !== i), all = [null], rivals = this.chars.map(c => { if (!c.alive || c.id === i || !two) return null; const t = this.chars.filter(o => o.alive && o !== c).sort((p, q) => Math.hypot(p.x - c.x, p.y - c.y) - Math.hypot(q.x - c.x, q.y - c.y))[0]; if (!t || rand() > .72) return null; const d = Math.hypot(t.x - c.x, t.y - c.y) || 1; return { i: Math.floor(rand() * 4), u: { x: (t.x - c.x) / d, y: (t.y - c.y) / d } }; }); // ce que les autres feront sans doute
    const rate = function* (plan) { const o = me0.clone(); o.essai = true; const hp = o.chars.map(c => c.hp), lf = o.chars.map(c => c.lives), plans = two && lvl ? rivals.slice() : o.chars.map(() => null); plans[i] = plan; o.play(plans); let near = 1e9;
      for (let k = 0; k < (two ? 105 : 130); k++) { o.step(); if (o.phase === 'freeze') o.play([]); const m = o.chars[i]; for (const c of o.chars) if (c.id !== i && c.alive && m.alive) near = Math.min(near, Math.hypot(c.x - m.x, c.y - m.y)); o.events.length = 0; if (o.phase !== 'act') break; if (k % 12 === 11) yield; }
      let s = rand() * 6 - Math.min(near, 400) * .03; o.chars.forEach((c, k) => { const fall = lf[k] > c.lives, lost = hp[k] - c.hp, risk = !fall && c.y > o.soup - 130 && !c.ground ? 14 : 0; s += k === i ? -(fall ? 95 : 0) - lost * .6 - risk * 1.6 : (fall ? 80 : 0) + lost + risk; }); if (!plan) s -= 7; if (two && plan && me.hand[plan.i].or) s -= 7; return s; };
    if (two) for (let k = 0; k < S.n; k++) { const f = foes[k % Math.max(1, foes.length)], a = k < S.n * .5 && f ? Math.atan2(f.y + f.vy * .22 - me.y, f.x + f.vx * .22 - me.x) + (rand() - .5) * .5 : rand() * 6.283; all.push({ i: k % 4, u: { x: Math.cos(a), y: Math.sin(a) } }); }
    else for (let k = 0; k < S.n; k++) { const f = foes[k % Math.max(1, foes.length)], v = f && k < S.n * .75 && this.lob(me, { x: f.x + (rand() - .5) * 60, y: f.y - 10 }, .1 + rand() * 1.05, this.vMax), a = -Math.PI * (.08 + .84 * rand()), z = this.vMax * (.4 + .6 * rand()); all.push({ v: v || { x: Math.cos(a) * z, y: Math.sin(a) * z } }); }
    let best = null, bs = -1e9; for (const p of all) { const s = yield* rate(p); if (s > bs) { bs = s; best = p; } yield; }
    if (!best) return null; const g = () => rand() + rand() - 1, q = best.v || best.u, a = g() * S.err, m = best.v ? 1 + g() * S.pow : 1, w = { x: (q.x * Math.cos(a) - q.y * Math.sin(a)) * m, y: (q.x * Math.sin(a) + q.y * Math.cos(a)) * m }; return best.v ? { v: w } : { i: best.i, u: w };
  }
}
root.Elan = Elan; root.CARTES = CARTES; root.FAVORI = FAVORI; Elan.KINDS = KINDS; Elan.ARENES = ARENES; Elan.VIES = VIES; Elan.TAILLE = TAILLE;
})(typeof window === 'undefined' ? module.exports : window);
