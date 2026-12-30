// Quiet original music beds, synthesised (no samples, nothing to license). bed(name, seconds, seed) -> [left, right] at 48 kHz.
import { SR } from '../../quiz/audio/sound.mjs'; import { rng, hash } from '../engine/core.js';
const TAU = Math.PI * 2, hz = (m) => 440 * 2 ** ((m - 69) / 12);
const BED = {
  // chords as midi notes; bass = root an octave or two lower; pattern strings are 16ths: x hit, o soft, . rest
  lofi: { bpm: 82, swing: 0.16, chords: [[57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65], [60, 64, 67, 71]], keys: 'x.......o.....x.', bass: 'x.....x...x.....', kick: 'x.....o...x.....', snare: '....x.......x...', hat: 'x.o.x.o.x.o.x.oo', tone: 'ep' },
  bounce: { bpm: 112, swing: 0.1, chords: [[60, 64, 67], [57, 60, 64], [62, 65, 69], [55, 59, 62]], keys: '..x...x...x...x.', bass: 'x...x...x...x.x.', kick: 'x.......x.......', snare: '....x.......x..o', hat: 'o.x.o.x.o.x.o.x.', tone: 'pluck' },
  sneaky: { bpm: 96, swing: 0.08, chords: [[57, 60, 64], [57, 60, 63], [57, 60, 62], [56, 59, 64]], keys: 'x..x..x...x.....', bass: 'x...x...x...x...', kick: '................', snare: '................', hat: '....o.......o...', tone: 'pluck' },
  quiz: { bpm: 120, swing: 0, chords: [[60, 63, 67], [58, 62, 65], [56, 60, 63], [55, 59, 62]], keys: 'x..x..x.x..x..x.', bass: 'x.x.x.x.x.x.x.x.', kick: 'x...x...x...x...', snare: '....o.......o...', hat: '..x...x...x...x.', tone: 'square' },
  walk: { bpm: 100, swing: 0.12, chords: [[65, 69, 72], [62, 65, 69], [58, 62, 65], [60, 64, 67]], keys: 'x...o...x...o...', bass: 'x...x...x...x...', kick: 'x.......x.......', snare: '........o.......', hat: '..o...o...o...o.', tone: 'ep' },
};
export const BED_NAMES = Object.keys(BED);
export function bed(name, sec) {
  const B = BED[name]; if (!B) throw new Error(`unknown music bed "${name}"`); const N = Math.round(sec * SR), L = new Float32Array(N), R = new Float32Array(N), st = 60 / B.bpm / 4, rand = rng(hash(name));
  const add = (t, dur, pan, g, f) => { const a = Math.round(t * SR), n = Math.round(dur * SR); for (let i = 0; i < n && a + i < N; i++) { const x = g * f(i / SR) * Math.min(1, (n - i) / 400); L[a + i] += x * (1 - pan); R[a + i] += x * (1 + pan); } };
  const TONE = { ep: (m) => (t) => { const w = TAU * hz(m) * t; return Math.min(1, t / 0.006) * Math.exp(-t / 0.7) * (Math.sin(w) + 0.25 * Math.exp(-t / 0.12) * Math.sin(2 * w) + 0.08 * Math.exp(-t / 0.05) * Math.sin(7 * w)); }, pluck: (m) => (t) => { const w = TAU * hz(m) * t; return Math.min(1, t / 0.002) * Math.exp(-t / 0.13) * (Math.sin(w) + 0.4 * Math.sin(2 * w) * Math.exp(-t / 0.05) + 0.2 * Math.sin(3 * w) * Math.exp(-t / 0.03)); }, square: (m) => (t) => { const w = TAU * hz(m) * t; return Math.min(1, t / 0.002) * Math.exp(-t / 0.09) * (Math.sin(w) + Math.sin(3 * w) / 3 + Math.sin(5 * w) / 6); } };
  for (let n = 0; n * st < sec; n++) {
    const bar = Math.floor(n / 16), s = n % 16, C = B.chords[bar % 4], t = n * st + (s % 2 ? B.swing * st : 0), v = (k) => ({ x: 1, o: 0.45 }[B[k][s]] || 0); let g;
    if ((g = v('keys'))) C.forEach((m, i) => add(t + i * 0.004, B.tone === 'ep' ? 1.8 : 0.5, (i - 1) * 0.22, 0.085 * g, TONE[B.tone](m)));
    if ((g = v('bass'))) { const m = C[0] - (C[0] > 58 ? 24 : 12) + (s === 10 && B.tone !== 'square' ? 7 : 0); add(t, 0.42, 0, 0.17 * g, (x) => Math.min(1, x / 0.004) * Math.exp(-x / 0.22) * (Math.sin(TAU * hz(m) * x) + 0.18 * Math.sin(2 * TAU * hz(m) * x))); }
    if ((g = v('kick'))) add(t, 0.25, 0, 0.26 * g, (x) => Math.exp(-x / 0.07) * Math.sin(TAU * (46 * x + 2.2 * (1 - Math.exp(-x / 0.025)))));
    if ((g = v('snare'))) { let q = 0; add(t, 0.16, 0.05, 0.075 * g, (x) => { const r = rand() * 2 - 1; q += 0.5 * (r - q); return Math.exp(-x / 0.045) * (q + 0.35 * Math.sin(TAU * 190 * x)); }); }
    if ((g = v('hat'))) { let q = 0; add(t, 0.05, -0.2, 0.03 * g, (x) => { const r = rand() * 2 - 1, y = r - q; q = r; return Math.exp(-x / 0.012) * y; }); }
  }
  return [L, R];
}
