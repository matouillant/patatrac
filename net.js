/* Patatrac : jeu en ligne. L'hôte fait foi : il reçoit les plans, calcule la manche et envoie plans + résultat.
   Transport : relais MQTT publics, messages chiffrés avec le code de la partie. Rien n'est stocké. */
{
'use strict';
const $ = i => document.getElementById(i), { G, set, save, say, V } = Jeu, { ARSENAL, MOVES, clamp } = Patatrac, VERSION = 5, now = () => Date.now();
// Le premier passe par le port web standard (443), le moins souvent bloqué. « public » est son accès ouvert à tous.
const RELAIS = window.__relais || ['wss://public:public@public.cloud.shiftr.io/', 'wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const ABC = 'BCDFGHJKLMNPQRSTVWXZ', enc = new TextEncoder(), dec = new TextDecoder();

// ---------- client MQTT 3.1.1 minimal (publier et s'abonner, sans accusé) ----------
class Relais {
  constructor(url, topic, onMsg, onState) { const u = new URL(url); this.auth = u.username ? [u.username, u.password] : null; u.username = u.password = ''; Object.assign(this, { url: u.href, topic, onMsg, onState, up: false, dead: false, tries: 0 }); this.open(); }
  open() {
    if (this.dead) return; let ws; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch (e) { return this.again(); }
    ws.binaryType = 'arraybuffer'; this.buf = new Uint8Array(0); const kill = setTimeout(() => ws.close(), 7000);
    ws.onopen = () => this.send(0x10, [...this.str('MQTT'), 4, this.auth ? 0xC2 : 2, 0, 40, ...this.str('pt' + Math.random().toString(36).slice(2, 14)), ...(this.auth || []).flatMap(s => this.str(s))]);
    ws.onmessage = e => { const a = new Uint8Array(this.buf.length + e.data.byteLength); a.set(this.buf); a.set(new Uint8Array(e.data), this.buf.length); this.buf = a; this.parse(() => clearTimeout(kill)); };
    ws.onclose = () => { clearTimeout(kill); clearInterval(this.ping); const was = this.up; this.up = false; if (was) this.onState(false); this.again(); };
  }
  again() { if (!this.dead) { clearTimeout(this.re); this.re = setTimeout(() => this.open(), Math.min(5000, 600 * ++this.tries)); } }
  str(s) { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  send(type, body) { if (!this.ws || this.ws.readyState !== 1) return false; const head = [type]; let n = body.length; do { let d = n % 128; n = n >> 7; head.push(n ? d | 128 : d); } while (n); const a = new Uint8Array(head.length + body.length); a.set(head); a.set(body, head.length); this.ws.send(a); return true; }
  parse(ok) {
    for (;;) {
      const b = this.buf; let i = 1, n = 0, k = 0; if (b.length < 2) return; for (;;) { if (i >= b.length) return; const d = b[i++]; n += (d & 127) << k; k += 7; if (!(d & 128)) break; } if (b.length < i + n) return;
      const type = b[0] >> 4, body = b.subarray(i, i + n); this.buf = b.slice(i + n);
      if (type === 2) { if (body[1]) return this.ws.close(); ok(); this.up = true; this.tries = 0; this.send(0x82, [0, 1, ...this.str(this.topic), 0]); this.ping = setInterval(() => this.send(0xC0, []), 20000); this.onState(true); }
      else if (type === 3) { const t = (body[0] << 8) + body[1]; this.onMsg(body.slice(2 + t)); }
    }
  }
  publish(topic, data) { const t = this.str(topic), a = new Uint8Array(t.length + data.length); a.set(t); a.set(data, t.length); return this.send(0x30, a); }
  close() { this.dead = true; clearTimeout(this.re); clearInterval(this.ping); try { this.ws.close(); } catch (e) { /* déjà fermé */ } }
}

const Net = window.Net = { on: false, host: false, players: [], me: '' };
try { Net.me = sessionStorage.getItem('patatrac-id') || ''; } catch (e) { /* sans mémoire */ }
if (!Net.me) { Net.me = Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('patatrac-id', Net.me); } catch (e) { /* sans mémoire */ } }
const hash = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function connect(code) {
  Net.code = code; Net.key = await crypto.subtle.importKey('raw', await hash('patatrac:' + code), 'AES-GCM', false, ['encrypt', 'decrypt']);
  Net.topic = 'patatrac/' + [...(await hash('sujet:' + code)).slice(0, 10)].map(b => b.toString(16).padStart(2, '0')).join('');
  const url = RELAIS[ABC.indexOf(code[0]) % RELAIS.length]; let line = Promise.resolve();
  return new Promise((ok, ko) => {
    const late = setTimeout(() => { ko(new Error('relais')); }, 9000);
    Net.relay = new Relais(url, Net.topic + (Net.host ? '/h' : '/g'), raw => { line = line.then(async () => { try { const m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, Net.key, raw.slice(12)))); if (Net.on && (!m.to || m.to === Net.me)) (Net.host ? fromGuest : fromHost)(m); } catch (e) { if (e.name !== 'OperationError') console.error(e); } }); }, up => { if (up) { clearTimeout(late); ok(); if (!Net.host) hi(); } room(); });
  });
}
let out = Promise.resolve();
function send(m) { const relay = Net.relay, key = Net.key, topic = Net.topic + (Net.host ? '/g' : '/h'); if (!relay) return; out = out.then(async () => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(m)))), a = new Uint8Array(12 + c.length); a.set(iv); a.set(c, 12); relay.publish(topic, a); }).catch(() => {}); }

// ---------- salon ----------
const clean = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12), ratio = () => { const w = innerWidth, h = innerHeight; return (h - 230) / w; };
const names = ['Tête de chou', 'Cornichon', 'Pois chiche', 'Topinambour', 'Poireau', 'Rutabaga', 'Fenouil', 'Navet'];
function open() {
  for (const b of ['netA', 'netB']) $(b).hidden = b !== 'netA'; $('netErr').textContent = ''; $('net').hidden = false; $('netName').value = set.name || (set.name = names[Math.floor(Math.random() * names.length)]);
  const blocked = !window.isSecureContext || !crypto.subtle || /claude/.test(location.hostname + document.referrer) && !window.__relais; $('netForm').hidden = blocked; $('netWeb').hidden = !blocked;
}
const fail = t => { leave(true); open(); $('netErr').textContent = t; };
const takeName = () => { set.name = clean($('netName').value) || names[0]; save(); };
/** Essaie tous les relais à la fois. Renvoie ceux qui répondent, le premier de la liste d'abord s'il ne traîne pas. */
function answering() {
  return new Promise(done => {
    const up = [], all = RELAIS.map((url, k) => new Relais(url, 'patatrac/essai', () => {}, on => { if (!on || up.includes(k)) return; up.push(k); if (up.includes(0) || up.length === RELAIS.length) end(); else if (up.length === 1) setTimeout(end, 1500); }));
    const end = () => { clearTimeout(late); all.forEach(r => r.close()); done(up.sort((a, b) => (a !== 0) - (b !== 0))); }, late = setTimeout(end, 8000);
  });
}
const busy = on => { for (const b of ['netNew', 'netJoin']) $(b).disabled = on; };
async function create() {
  takeName(); leave(true); busy(true); $('netErr').textContent = 'Connexion…';
  for (const k of await answering()) { // le premier caractère du code dit quel relais utiliser
    const first = [...ABC].filter((_, i) => i % RELAIS.length === k), r = a => a[Math.floor(Math.random() * a.length)], code = r(first) + Array.from({ length: 4 }, () => r(ABC)).join('');
    Object.assign(Net, { on: true, host: true, live: false, game: 0, players: [{ id: Net.me, name: set.name, skin: Jeu.cleanSkin(set.skins[0]), on: true, seen: Infinity }] });
    try { await connect(code); busy(false); room(); return; } catch (e) { leave(true); }
  }
  busy(false); $('netErr').textContent = 'Aucun relais ne répond. Vérifie ta connexion, ou passe du Wi-Fi à la 4G, puis réessaie.';
}
async function join(code) {
  code = String(code).toUpperCase().replace(/[^A-Z]/g, ''); if (code.length !== 5 || [...code].some(c => !ABC.includes(c))) { $('netErr').textContent = 'Un code contient 5 lettres, sans voyelle.'; return; }
  takeName(); leave(true); busy(true); $('netErr').textContent = 'Connexion…'; Object.assign(Net, { on: true, host: false, live: false, game: 0, players: [], heard: 0, since: now() });
  try { await connect(code); } catch (e) { busy(false); return fail('Le relais ne répond pas. Vérifie ta connexion, ou passe du Wi-Fi à la 4G, puis réessaie.'); } busy(false); room();
}
function leave(quiet) { if (Net.on && Net.relay) { send(Net.host ? { t: 'bye' } : { t: 'out', id: Net.me }); const r = Net.relay; setTimeout(() => r.close(), 400); } Object.assign(Net, { on: false, relay: null, live: false, go: null, last: null }); G.net = false; $('emo').hidden = $('emos').hidden = true; wait(''); if (!quiet) $('net').hidden = true; }
function room() {
  if (!Net.on || !Net.relay || G.net) return; $('net').hidden = false; $('netA').hidden = true; $('netB').hidden = false; $('netCode').textContent = Net.code;
  const list = $('netList'); list.textContent = ''; const bots = Net.host ? Math.min(set.bots, 4 - Net.players.length) : Net.bots || 0, looks = Jeu.dress([0, 1, 2, 3].map(i => Net.players[i] ? Net.players[i].skin : null), 11);
  for (let i = 0; i < 4; i++) { const p = Net.players[i], li = document.createElement('li'), im = new Image(), s = document.createElement('span'), bot = !p && i < Net.players.length + bots; im.alt = ''; im.src = Jeu.face(looks[i], p ? 'win' : 'idle'); s.textContent = p ? p.name + (p.id === Net.me ? ' (toi)' : '') : bot ? 'Bot' : 'Place libre'; li.style.setProperty('--c', p || bot ? looks[i].col : '#d8c4a4'); if (!p) li.className = bot ? 'bot' : 'free'; if (p && !p.on) li.className = 'gone'; li.append(im, s); list.append(li); }
  const n = Net.players.length + bots; $('netGo').hidden = !Net.host; $('netGo').disabled = n < 2; $('netBots').hidden = !Net.host; $('nBots2').textContent = `${bots} bot${bots > 1 ? 's' : ''}`;
  $('netInfo').textContent = !Net.relay.up ? 'Reconnexion…' : Net.host ? (n < 2 ? 'Envoie le code à tes amis, ou ajoute un bot.' : `${set.mode === 'eclair' ? 'Éclair' : 'Classique'}, univers : ${set.uni === 'hasard' ? 'au hasard' : Jeu.UNI.find(u => u.id === set.uni).name.toLowerCase()}`) : Net.heard ? (Net.live ? 'Une partie est en cours, tu joueras la prochaine.' : 'L’hôte va lancer la partie.') : 'On cherche la partie…';
}
const lobby = () => send({ t: 'lobby', v: VERSION, p: Net.players.map(({ id, name, on, skin }) => ({ id, name, on, skin })), bots: Math.min(set.bots, 4 - Net.players.length), live: Net.live });
const wait = t => { $('wait').textContent = t; $('wait').hidden = !t; };
const link = () => location.href.split('#')[0] + '#' + Net.code;

// ---------- côté hôte ----------
function launch() {
  const ids = Net.players.filter(p => p.on).slice(0, 4), bots = Math.min(set.bots, 4 - ids.length); if (ids.length + bots < 2) return;
  const who = [...ids.map(p => ({ id: p.id, name: p.name, skin: p.skin })), ...Array.from({ length: bots }, () => ({ name: 'Bot' }))], tall = ids.map(p => p.id === Net.me ? ratio() : p.a || 1).filter(a => a >= .95), spec = Jeu.newSpec(false, ids.length + bots, true);
  [spec.W, spec.H] = Jeu.worldSize(tall.length ? Math.min(...tall) : .5, who.length, spec.fast);
  Net.live = true; Net.game = Math.floor(Math.random() * 1e9) + 1; Net.start = { t: 'start', g: Net.game, spec, who, time: spec.fast ? 8 : +set.time || 60 }; Net.go = null; Net.last = null; Net.plans = {}; enter(Net.start); Net.start.sum = sum(G.sim); send(Net.start); lobby();
}
function fromGuest(m) {
  const p = Net.players.find(q => q.id === m.id);
  if (m.t === 'hi') {
    if (m.v !== VERSION) return send({ t: 'old', to: m.id });
    if (!p) { if (Net.players.length >= 4) return send({ t: 'full', to: m.id }); Net.players.push({ id: m.id, name: clean(m.name), a: +m.a || 1, skin: Jeu.cleanSkin(m.k), on: true, seen: now() }); Snd2(); lobby(); return room(); }
    const k = Jeu.cleanSkin(m.k), back = !p.on || k.v !== p.skin.v || k.h !== p.skin.h; Object.assign(p, { seen: now(), on: true, a: +m.a || 1, name: clean(m.name), skin: k }); if (back) { room(); lobby(); }
    if (Net.live && Net.start.who.some(w => w.id === m.id)) { if (m.g !== Net.game) send({ ...Net.start, to: m.id, resume: Net.last }); else if (Net.go && m.r < Net.go.r) send({ ...Net.go, to: m.id }); }
  } else if (m.t === 'plan' && p && Net.live && m.g === Net.game) {
    p.seen = now(); const slot = Net.start.who.findIndex(w => w.id === m.id); if (slot < 0 || m.r !== G.sim.round || Net.go && Net.go.r > m.r) return;
    const got = Net.plans[m.r] = Net.plans[m.r] || {}; if (!got[slot]) { got[slot] = check(m.plan, slot); ready(); }
  } else if (m.t === 'bad' && Net.live && m.g === Net.game && !G.sim.round) launch(); // terrain différent d'un navigateur à l'autre : on en tire un autre
  else if (m.t === 'emo' && p && Net.live) { const i = Net.start.who.findIndex(w => w.id === m.id); if (i >= 0 && now() - (p.emo || 0) > 900) { p.emo = now(); emote(i, m.e); send({ t: 'emo', i, e: m.e | 0 }); } }
  else if (m.t === 'out' && p) { if (Net.live) p.on = false; else Net.players = Net.players.filter(q => q !== p); lobby(); room(); }
}
function check(q, slot) { // un plan reçu n'est jamais cru sur parole
  const s = G.sim, v = (o, max) => { if (!o || !Number.isFinite(o.x) || !Number.isFinite(o.y)) return null; const l = Math.hypot(o.x, o.y), k = l > max ? max / l : 1; return { x: o.x * k, y: o.y * k }; };
  q = q || {}; if (!s.chars[slot].alive) return { first: q.first === 'shot' ? 'shot' : 'jump', m: 'saut', jump: null, shot: null, w: 'tomate', drop: q.drop && Number.isFinite(q.drop.x) ? { x: q.drop.x } : null };
  const m = MOVES[q.m] && s.chars[slot].ammo[q.m] > 0 ? q.m : 'saut'; return { first: q.first === 'shot' ? 'shot' : 'jump', m, jump: v(q.jump, m === 'grappin' ? MOVES.grappin.len + 20 : s.jumpMax * MOVES[m].k), shot: v(q.shot, s.shotMax), w: ARSENAL.includes(q.w) && s.chars[slot].ammo[q.w] > 0 ? q.w : 'tomate' };
}
const alive = i => G.sim.chars[i].alive, isNet = i => Net.start.who[i].id && Net.start.who[i].id !== Net.me;
function ready() { const got = Net.plans[G.sim.round] || {}, s = Net.start.who.map((_, i) => i).filter(i => isNet(i) ? got[i] : G.plans[i]); marks(s); send({ t: 'got', g: Net.game, r: G.sim.round, s }); }
function hostTurn() {
  const r = G.sim.round, got = Net.plans[r] = Net.plans[r] || {}; if (Net.go && Net.go.r > r) return;
  const miss = [], over = now() > Net.dead;
  Net.start.who.forEach((w, i) => { if (!isNet(i) || got[i]) return; const p = Net.players.find(q => q.id === w.id); if (!alive(i)) { if (p && p.on && now() - Net.t0 < 9500) miss.push(w.name); return; } if (!p || !p.on || over) { if (!Net.sub.has(i)) { Net.sub.add(i); G.think.push(i); say(`Un bot joue pour ${w.name}`, 1300); } } else miss.push(w.name); });
  if (G.mode !== 'await') return; wait(miss.length ? `On attend ${miss.join(' et ')}` : ''); if (miss.length || G.gen || G.think.length) return;
  const plans = Net.start.who.map((_, i) => got[i] || G.plans[i] || (alive(i) ? { jump: null, shot: null, w: 'tomate' } : null)), end = G.sim.forecast(plans);
  Net.go = { t: 'go', g: Net.game, r: r + 1, plans, st: end }; Net.log = [...(Net.log || []), end.cuts]; Net.last = { st: end, log: Net.log }; send(Net.go); fire(Net.go);
}

// ---------- côté invité ----------
const hi = () => send({ t: 'hi', id: Net.me, name: set.name, k: set.skins[0], v: VERSION, a: +ratio().toFixed(3), g: G.net ? Net.game : 0, r: Net.go ? Net.go.r : G.net ? G.sim.round : 0 });
function fromHost(m) {
  Net.heard = now();
  if (m.t === 'lobby') { Net.players = (m.p || []).slice(0, 4).map(p => ({ id: String(p.id), name: clean(p.name), on: !!p.on, skin: Jeu.cleanSkin(p.skin) })); Net.bots = m.bots | 0; Net.live = m.live; room(); }
  else if (m.t === 'start' && m.g !== Net.game) { Net.game = m.g; Net.start = m; Net.go = null; enter(m); if (m.sum && !m.resume && sum(G.sim) !== m.sum) send({ t: 'bad', id: Net.me, g: m.g }); if (m.resume) { Jeu.restore(m.resume); } }
  else if (m.t === 'go' && m.g === Net.game && (!Net.go || m.r > Net.go.r)) { Net.go = m; }
  else if (m.t === 'got' && m.g === Net.game && m.r === G.sim.round) marks(m.s);
  else if (m.t === 'emo' && G.net) { if (m.i !== Net.slot) emote(m.i, m.e); }
  else if (m.t === 'bye') { const live = G.net; leave(true); if (live) Jeu.toMenu(); open(); $('netErr').textContent = 'L’hôte a fermé la partie.'; }
  else if (m.t === 'full') fail('Cette partie est déjà complète.'); else if (m.t === 'old') fail('Vos versions du jeu diffèrent. Rechargez tous la page.');
}
function guestTurn() {
  const g = Net.go, r = G.sim.round;
  if (g && g.r === r + 1 && ['await', 'plan'].includes(G.mode)) { wait(''); return fire(g); }
  if (G.mode === 'await') { const quiet = now() - Net.heard > 9000; wait(quiet ? 'L’hôte ne répond plus…' : 'On attend les autres'); }
}

// ---------- commun ----------
const sum = s => { let h = 7; for (let i = 0; i < s.mask.length; i += 3) h = (h * 31 + s.mask[i]) | 0; return h; };
function enter(m) {
  Net.sub = new Set(); Net.plans = {}; Net.log = []; Net.slot = m.who.findIndex(w => w.id === Net.me); G.net = true; $('net').hidden = true; $('emo').hidden = false; $('emos').hidden = true; wait('');
  Jeu.begin(m.who.map((w, i) => i === Net.slot ? 'j' : w.id ? 'net' : 'bot'), m.spec, m.who.map(w => clean(w.name)), m.who.map(w => w.id ? Jeu.cleanSkin(w.skin) : null));
}
function fire(g) { G.plans = g.plans; G.result = g.st; Jeu.fire(); }
const marks = s => document.querySelectorAll('#hud .who').forEach((e, i) => e.classList.toggle('ok', s.includes(i)));
let Snd2 = () => Jeu.Snd.pick();
/** Appelé par le jeu. */
Net.limit = () => G.sim.round === 0 ? (G.sim.fast ? 16 : Math.max(40, Net.start.time)) : Net.start.time;
Net.round = () => { Net.sub = new Set(); Net.t0 = now(); Net.dead = now() + (Net.limit() + 14) * 1000; };
Net.mine = plan => { if (Net.host) { ready(); } else if (plan) { Net.sent = { t: 'plan', id: Net.me, g: Net.game, r: G.sim.round, plan }; send(Net.sent); } };
Net.tick = () => { Net.host ? hostTurn() : guestTurn(); };
Net.over = () => { if (Net.host) { Net.live = false; Net.players = Net.players.filter(p => p.on); lobby(); } };
Net.leave = leave;
Net.skin = () => { if (Net.host) { Net.players[0].skin = Jeu.cleanSkin(set.skins[0]); lobby(); } else if (Net.relay) hi(); room(); };
setInterval(() => {
  if (!Net.on || !Net.relay || !Net.relay.up) return;
  if (Net.host) { let ch = false; for (const p of Net.players) if (p.on && now() - p.seen > 13000) { p.on = false; ch = true; } if (ch && !Net.live) Net.players = Net.players.filter(p => p.on); if (ch) room(); lobby(); }
  else { hi(); if (G.net && G.mode === 'await' && Net.sent && Net.sent.r === G.sim.round && !(Net.go && Net.go.r > Net.sent.r)) send(Net.sent); if (!Net.heard && now() - Net.since > 14000) fail('Aucune partie avec ce code. Vérifie les lettres et que l’hôte a gardé le jeu ouvert.'); }
}, 2000);

// ---------- bulles ----------
const MOTS = ['Haha !', 'Bien joué !', 'Aïe…', 'Oups !', 'Grrr !', 'Revanche !'], CRI = ['rire', 'youpi', 'aie', 'oh', 'bouh', 'ha'];
function emote(i, e) { if (!MOTS[e] || !G.sim || !G.sim.chars[i]) return; Jeu.talk(i, MOTS[e], 2.4); Voix.dit(CRI[e], G.sim.chars[i].veg.id, .24); }
$('emos').innerHTML = MOTS.map((m, i) => `<button data-e="${i}">${m}</button>`).join(''); let lastEmo = 0;
$('emo').onclick = () => { Jeu.Snd.tap(); $('emos').hidden = !$('emos').hidden; };
$('emos').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('emos').hidden = true; if (now() - lastEmo < 1000 || !G.net) return; lastEmo = now(); const k = +b.dataset.e; emote(Net.slot, k); send(Net.host ? { t: 'emo', i: Net.slot, e: k } : { t: 'emo', id: Net.me, e: k }); };

// ---------- boutons ----------
$('online').onclick = () => { Jeu.Snd.on(); Jeu.Snd.tap(); open(); }; $('netX').onclick = () => leave(); $('netQuit').onclick = () => { leave(true); open(); };
$('netNew').onclick = create; $('netJoin').onclick = () => join($('netIn').value); $('netIn').onkeydown = e => { if (e.key === 'Enter') join($('netIn').value); }; $('netGo').onclick = () => { Jeu.Snd.tap(); launch(); };
$('botLess').onclick = () => { set.bots = Math.max(0, Math.min(set.bots, 4 - Net.players.length) - 1); save(); Jeu.counts(); room(); lobby(); }; $('botMore').onclick = () => { set.bots = Math.min(3, 4 - Net.players.length, set.bots + 1); save(); Jeu.counts(); room(); lobby(); };
$('netSkin').onclick = () => Jeu.openDress();
$('netShare').onclick = async () => { const text = `Rejoins ma partie de Patatrac ! Code : ${Net.code}`; try { if (navigator.share) return await navigator.share({ title: 'Patatrac', text, url: link() }); await navigator.clipboard.writeText(`${text}\n${link()}`); $('netShare').textContent = 'Lien copié'; setTimeout(() => $('netShare').textContent = 'Inviter', 1800); } catch (e) { /* partage annulé */ } };
Net.endButtons = () => { $('again').hidden = !Net.host; $('toMenu').textContent = 'Salon'; if (!Net.host) $('endT').append(Object.assign(document.createElement('small'), { textContent: 'L’hôte peut lancer la revanche' })); };
Net.toRoom = () => { G.net = false; $('emo').hidden = $('emos').hidden = true; Jeu.toMenu(); room(); }; Net.again = launch;
const code = location.hash.slice(1).toUpperCase(); if (/^[A-Z]{5}$/.test(code)) { open(); $('netIn').value = code; $('netErr').textContent = 'Choisis ton nom, puis touche « Rejoindre ».'; }
}
