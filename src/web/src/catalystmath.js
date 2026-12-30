// SHORTCUT (Catalyst): the only source of the science shown on screen. No rendering here; pure functions of model time, so
// a frame looks the same whether it is reached by playing, seeking or in another render chunk. Tests: tests/catalyst.
//
// Two separate teaching models (both illustrative, neither measured):
//  1. Kinetics: reversible first-order A <-> B with kf = 3, kr = 2 (per model time unit). The catalyst multiplies BOTH by 4.
//  2. Energy profile: a schematic potential-energy curve. The catalysed route A + C -> AC -> B + C has two lower barriers.
//     The drawn barrier drop is not to scale with the factor 4 (at 298 K a factor 4 is only RT ln 4 = 3.4 kJ/mol).
export const MODEL = { kf: 3, kr: 2, gain: 4, a0: 1, R: 8.314e-3, T: 298.15, dH: -20 };

// ---------- kinetics ----------
export function rates(cat) { const g = cat ? MODEL.gain : 1; return { kf: MODEL.kf * g, kr: MODEL.kr * g }; }
export function keq(cat) { const { kf, kr } = rates(cat); return kf / kr; }
export function equilibrium(cat) { const { kf, kr } = rates(cat); return { A: kr / (kf + kr), B: kf / (kf + kr) }; }
export function composition(tau, cat, a0 = MODEL.a0) {
  const { kf, kr } = rates(cat), e = equilibrium(cat), A = e.A + (a0 - e.A) * Math.exp(-(kf + kr) * Math.max(0, tau));
  return { A, B: 1 - A };
}
export function flux(tau, cat, a0) { const { kf, kr } = rates(cat), c = composition(tau, cat, a0); return { forward: kf * c.A, reverse: kr * c.B }; }
// time to cover the fraction p of the way to equilibrium
export function approachTime(p, cat) { const { kf, kr } = rates(cat); return -Math.log(1 - p) / (kf + kr); }

// ---------- energy profile (schematic, kJ/mol-like units relative to the reactants) ----------
const cosine = (a, b, u) => a + (b - a) * (0.5 - 0.5 * Math.cos(Math.PI * u));
export const LEVELS = { reactant: 0, product: MODEL.dH, plain: [[0.0, 0], [0.14, 0], [0.5, 78], [0.86, MODEL.dH], [1, MODEL.dH]], cat: [[0.0, 0], [0.14, 0], [0.34, 34], [0.5, 8], [0.66, 26], [0.86, MODEL.dH], [1, MODEL.dH]] };
export function energyAt(x, cat) {
  const P = cat ? LEVELS.cat : LEVELS.plain; x = Math.max(0, Math.min(1, x));
  for (let i = 1; i < P.length; i++) if (x <= P[i][0]) return cosine(P[i - 1][1], P[i][1], (x - P[i - 1][0]) / (P[i][0] - P[i - 1][0]));
  return P[P.length - 1][1];
}
// highest point above the reactants (forward) or above the products (reverse)
export function barrier(cat, dir = 'forward') { const top = Math.max(...(cat ? LEVELS.cat : LEVELS.plain).map((p) => p[1])); return top - (dir === 'forward' ? LEVELS.reactant : LEVELS.product); }
export function peakX(cat) { return (cat ? LEVELS.cat : LEVELS.plain).reduce((m, p) => (p[1] > m[1] ? p : m))[0]; }

// ---------- thermodynamics: state functions. `cat` is accepted to show that the result does not depend on it ----------
export function deltaH(cat) { return energyAt(1, cat) - energyAt(0, cat); }
export function deltaG0(cat) { return -MODEL.R * MODEL.T * Math.log(keq(cat)); }
export function deltaS0(cat) { return (deltaH(cat) - deltaG0(cat)) / MODEL.T; }
export function yieldEq(cat) { return equilibrium(cat).B; }

// ---------- discrete particles that follow the same curve ----------
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0; let x = s; x ^= x >>> 16; x = Math.imul(x, 0x45d9f3b) >>> 0; x ^= x >>> 16; return (x >>> 0) / 4294967296; }; }
// events: [tau, particle, +1 (A -> B) | -1 (B -> A)]. Forward and reverse events are spaced by the integrated fluxes, so the
// number of B particles follows N * B(tau) within one particle and both directions keep running at equilibrium.
export function particleEvents(N, cat, tauMax, seed = 7) {
  const r = rng(seed), sp = Array(N).fill('A'), last = Array(N).fill(-9), ev = [], h = 1e-3; let F = 0, B = 0, nf = 0, nr = 0;
  for (let k = 0; k * h < tauMax; k++) {
    const tau = k * h, x = flux(tau + h / 2, cat); F += x.forward * h * N; B += x.reverse * h * N;
    for (const [need, done, from, to, d] of [[F, nf, 'A', 'B', 1], [B, nr, 'B', 'A', -1]]) if (need - done >= 0.5) {
      const pool = sp.map((s, i) => i).filter((i) => sp[i] === from); if (!pool.length) continue;
      pool.sort((a, b) => last[a] - last[b] || a - b); const i = pool[Math.floor(r() * Math.min(pool.length, Math.max(1, Math.ceil(pool.length / 2))))]; // the longest-waiting half
      sp[i] = to; last[i] = tau; ev.push([tau, i, d]); if (d > 0) nf++; else nr++;
    }
  }
  return ev;
}
export function particlesAt(events, N, tau) { // -> [{ species, since }]
  const out = Array.from({ length: N }, () => ({ species: 'A', since: 9 }));
  for (const [te, i, d] of events) { if (te > tau) break; out[i] = { species: d > 0 ? 'B' : 'A', since: tau - te }; }
  return out;
}

// ---------- catalytic cycle A + C -> AC -> B + C ----------
export const STAGES = [['approach', 0], ['bind', 0.26], ['transform', 0.42], ['release', 0.62], ['recover', 0.82]];
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// u in 0..1. Positions are in units of the drawing (catalyst rests at 0,0). The catalyst is one object with one id for ever.
export function cycleAt(u) {
  u = Math.max(0, Math.min(1, u)); let stage = STAGES[0][0]; for (const [n, a] of STAGES) if (u >= a) stage = n;
  const inn = smooth(u / 0.26), out = smooth((u - 0.62) / 0.3), turn = smooth((u - 0.42) / 0.2), bound = u >= 0.26 && u < 0.62;
  const x = u < 0.62 ? -3 + (3 - 0.62) * inn : 0.62 + (3 - 0.62) * out, X = u >= 0.42 && u < 0.62 ? -0.62 + 1.24 * turn : x;
  return { stage, bound, turn, substrate: { id: 'S1', species: turn < 0.5 ? 'A' : 'B', x: X, y: bound ? 0.62 * Math.sin(Math.PI * turn) : 0 },
    catalyst: { id: 'C1', species: 'C', x: 0, y: 0 }, text: stage === 'approach' ? 'A + C' : bound ? 'AC' : 'B + C' };
}
export function inventory(s) { return { substrate: 1, catalyst: s.catalyst.id === 'C1' ? 1 : 0, free: s.bound ? 0 : 1, complex: s.bound ? 1 : 0 }; }

export const INVARIANTS = ['dH', 'K', 'yield', 'dG', 'cat'];
export function invariant(key, cat) { return { dH: deltaH, K: keq, yield: yieldEq, dG: deltaG0, cat: () => inventory(cycleAt(cat ? 1 : 0)).catalyst }[key](cat); }
export const fmt = { dH: (v) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(0)}`, K: (v) => v.toFixed(1), yield: (v) => `${Math.round(v * 100)}%`, dG: (v) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1)}`, pct: (v) => `${Math.round(v * 100)}%` };
