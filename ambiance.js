/* Patatrac : musique et voix, entièrement synthétisées. Un thème par univers, des légumes qui râlent. */
(function (root) {
'use strict';
// Gammes en demi-tons. Les mélodies sont écrites en degrés de la gamme, « . » = silence.
const GAMMES = { majeur: [0, 2, 4, 5, 7, 9, 11], mineur: [0, 2, 3, 5, 7, 8, 10], lydien: [0, 2, 4, 6, 7, 9, 11], dorien: [0, 2, 3, 5, 7, 9, 10], orient: [0, 1, 4, 5, 7, 8, 11] };
const lire = s => s.trim().split(/\s+/).map(x => x === '.' ? null : +x);
/** bpm, note de base, gamme, accords (degré par mesure), mélodie A et B (8 croches par mesure), basse, timbres. */
const THEMES = {
  potager: { bpm: 118, base: 60, g: 'majeur', acc: [0, 4, 5, 3], swing: .16, chant: ['triangle', .16], tapis: 'banjo', basse: ['triangle', .22], bat: 'x.o.x.o.',
    a: '4 . 4 5 4 2 0 . 1 . 1 2 1 -1 -3 . 0 . 0 2 4 . 5 4 3 . 2 . 1 . . .', b: '7 . 6 5 4 . 5 . 4 . 3 2 1 . 2 . 2 3 4 5 4 . 2 . 3 2 1 0 0 . . .' },
  banquise: { bpm: 100, base: 62, g: 'dorien', acc: [0, 3, 6, 4], swing: 0, chant: ['cloche', .15], tapis: 'arpege', basse: ['sine', .24], bat: 'x...o...',
    a: '7 . . 4 . . 2 . 5 . . 3 . . 1 . 6 . . 4 . 3 . 1 4 . . . . . 6 .', b: '9 . 7 . 4 . 7 . 8 . 7 . 5 . 3 . 6 . 8 . 6 . 4 . 7 . . . 4 . . .' },
  volcan: { bpm: 132, base: 57, g: 'orient', acc: [0, 0, 1, 4], swing: 0, chant: ['sawtooth', .07], tapis: 'braise', basse: ['sawtooth', .13], bat: 'xx.xo.xx',
    a: '0 . 1 2 1 0 . . 2 3 4 . 3 2 1 . 1 . 2 3 2 1 . 0 -1 . 0 . 0 . . .', b: '4 . 4 5 4 3 2 . 4 5 6 . 5 4 3 . 5 4 3 2 1 2 3 . 4 . 2 . 0 . . .' },
  lune: { bpm: 84, base: 60, g: 'lydien', acc: [0, 1, 4, 1], swing: 0, chant: ['sine', .15], tapis: 'nappe', basse: ['sine', .25], bat: 'x.......',
    a: '4 . . . 3 . . . 6 . . . . . 4 . 7 . . . 6 . 4 . 3 . . . . . . .', b: '9 . . . 7 . . 6 7 . . . 4 . . . 6 . . 4 3 . . 1 2 . . . . . . .' },
  bonbons: { bpm: 140, base: 65, g: 'majeur', acc: [0, 5, 3, 4], swing: 0, chant: ['square', .055], tapis: 'boite', basse: ['triangle', .22], bat: 'x.ox.xo.',
    a: '0 2 4 7 . 4 7 . 5 4 2 0 . 2 0 . 3 5 7 9 . 7 5 . 4 2 1 2 4 . . .', b: '7 7 . 9 7 . 4 . 5 5 . 7 5 . 2 . 3 . 5 . 7 . 5 3 4 6 8 6 4 . . .' }
};
const M = root.Musique = {
  son: null, set: null, id: null, force: 0,
  /** son = l'objet Snd du jeu (contexte audio et bruit blanc), set = réglages. */
  init(son, set) { M.son = son; M.set = set; setInterval(M.tic, 50); addEventListener('visibilitychange', () => { const c = son.c; if (!c) return; document.hidden ? c.suspend() : c.resume().catch(() => {}); }); },
  joue(id) { if (id === M.id) return; M.id = id; M.pas = 0; M.quand = 0; if (M.bus) { const g = M.bus.gain, t = M.son.c.currentTime; g.setTargetAtTime(0, t, .12); M.bus = null; } },
  /** 0 menu, 1 préparation, 2 action : la batterie et la basse se réveillent. */
  tension(n) { M.force = n; },
  tic() {
    const c = M.son && M.son.c, T = THEMES[M.id]; if (!c || !T || c.state !== 'running') return;
    if (!M.bus) { M.bus = c.createGain(); M.bus.gain.value = 0; M.bus.connect(M.son.o); M.quand = c.currentTime + .1; M.pas = 0; }
    M.bus.gain.setTargetAtTime(+M.set.mus ? [.42, .42, .6][M.force] : 0, c.currentTime, .25); if (!+M.set.mus) { M.quand = Math.max(M.quand, c.currentTime + .1); return; }
    if (M.quand < c.currentTime - .3) M.quand = c.currentTime + .05; const d = 30 / T.bpm; // une croche
    while (M.quand < c.currentTime + .18) { M.croche(T, M.pas, M.quand + (M.pas % 2 ? d * T.swing : 0), d); M.pas++; M.quand += d; }
  },
  note(f, t, d, type, v, fin = 0) {
    const c = M.son.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (fin) o.frequency.exponentialRampToValueAtTime(fin, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(M.bus); o.start(t); o.stop(t + d + .02);
  },
  souffle(t, d, v, f, type = 'highpass') { const c = M.son.c, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = M.son.b; l.type = type; l.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(l).connect(g).connect(M.bus); s.start(t, Math.random() * .8); s.stop(t + d); },
  croche(T, n, t, d) {
    const S = GAMMES[T.g], hz = (deg, oct = 0) => { const k = Math.floor(deg / 7); return 440 * 2 ** ((T.base + S[deg - k * 7] + 12 * (k + oct) - 69) / 12); };
    const mes = Math.floor(n / 8), i = n % 8, acc = T.acc[mes % 4], tour = Math.floor(n / 32) % 4, L = T.lus || (T.lus = { a: lire(T.a), b: lire(T.b) });
    // chant : A A B, puis une respiration
    const m = tour === 3 && !M.force ? null : (tour === 2 ? L.b : L.a)[n % 32];
    if (m !== null) { const [w, v] = T.chant; if (w === 'cloche') { M.note(hz(m, 1), t, .9, 'sine', v); M.note(hz(m, 1) * 2.76, t, .35, 'sine', v * .3); } else { M.note(hz(m, w === 'sawtooth' ? 0 : 1), t, d * 1.7, w, v); if (w === 'sine') M.note(hz(m, 1) * 1.005, t, d * 3, 'sine', v * .5); } }
    const [bw, bv] = T.basse; if (i === 0 || i === 4 || M.force > 1 && (i === 3 || i === 6)) M.note(hz(acc + (i === 4 ? 4 : 0), -2), t, d * (i ? 1.3 : 2.2), bw, bv);
    const tr = [0, 2, 4];
    if (T.tapis === 'banjo' && i % 2) M.note(hz(acc + tr[(i >> 1) % 3]), t, .16, 'triangle', .09);
    if (T.tapis === 'arpege') M.note(hz(acc + [0, 2, 4, 7, 4, 2, 4, 2][i], 1), t, .3, 'sine', .045);
    if (T.tapis === 'braise' && (i === 2 || i === 6)) for (const k of tr) M.note(hz(acc + k), t, .12, 'square', .028);
    if (T.tapis === 'boite' && i % 2) for (const k of tr) M.note(hz(acc + k), t, .07, 'square', .024);
    if (T.tapis === 'nappe' && i === 0) for (const k of [0, 2, 4, 6]) M.note(hz(acc + k), t, d * 8, 'sine', .05);
    const b = M.force || tour > 0 ? T.bat[i] : '.'; if (b === 'x') M.note(130, t, .16, 'sine', M.force > 1 ? .42 : .26, 42); if (b === 'o') { M.souffle(t, .12, M.force > 1 ? .2 : .1, 1800, 'bandpass'); M.note(210, t, .08, 'triangle', .1, 120); }
    if (M.force > 1) M.souffle(t, .035, i % 2 ? .07 : .04, 7000);
  }
};

// ---------- voix : une source riche passée dans deux formants, comme une bouche ----------
const BOUCHE = { a: [800, 1250], e: [500, 1900], i: [310, 2250], o: [460, 850], u: [330, 720] };
const CRIS = { // suite de [voyelle, durée], hauteur de début et de fin
  hop: ['ui', .16, 1, 1.7], aie: ['ai', .26, 1.7, 1], oh: ['ou', .24, 1.2, .8], ha: ['a', .12, 1.2, 1.4], chute: ['oaou', .75, 1.8, .55], youpi: ['ouiia', .5, 1, 1.9], bouh: ['ouu', .6, .8, .65], rire: ['aaaa', .5, 1.3, 1.1] };
const TON = { patate: 165, aubergine: 135, radis: 300, brocoli: 190, piment: 345, avocat: 150, champignon: 260, chou: 210 };
root.Voix = {
  dit(cri, qui, v = .3, dans = 0) {
    const s = M.son, c = s && s.c, k = CRIS[cri]; if (!c || !k || !+M.set.snd || c.state !== 'running') return;
    const [mots, d, a, b] = k, f = (TON[qui] || 200) * (.94 + Math.random() * .12), t = c.currentTime + dans, o = c.createOscillator(), vib = c.createOscillator(), vg = c.createGain(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f * a, t); o.frequency.exponentialRampToValueAtTime(f * b, t + d); vib.frequency.value = cri === 'chute' || cri === 'bouh' ? 9 : 6; vg.gain.value = f * .03; vib.connect(vg).connect(o.frequency);
    g.gain.setValueAtTime(0, t); v *= 1.4; g.gain.linearRampToValueAtTime(v, t + .015); if (cri === 'rire') for (let i = 0; i < 4; i++) { g.gain.setValueAtTime(v, t + i * d / 4 + .02); g.gain.linearRampToValueAtTime(.01, t + (i + .8) * d / 4); } g.gain.setValueAtTime(v * .9, t + d * .7); g.gain.exponentialRampToValueAtTime(.001, t + d + .03);
    for (const n of [0, 1]) { const q = c.createBiquadFilter(), h = c.createGain(); q.type = 'bandpass'; q.Q.value = 6; h.gain.value = n ? .7 : 1.3; const pas = d / mots.length; [...mots].forEach((m, i) => q.frequency[i ? 'linearRampToValueAtTime' : 'setValueAtTime']((BOUCHE[m] || BOUCHE.a)[n] * (f > 240 ? 1.18 : 1), t + i * pas + (i ? pas * .4 : 0))); o.connect(q).connect(h).connect(g); }
    g.connect(s.o); for (const x of [o, vib]) { x.start(t); x.stop(t + d + .05); }
  }
};
})(window);
