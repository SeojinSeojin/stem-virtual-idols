import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../src/web/src/catalystmath.js';
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);

test('1 both pathways share the reactant and product energies', () => { for (const x of [0, 0.1, 0.9, 1]) near(M.energyAt(x, true), M.energyAt(x, false)); near(M.energyAt(0, false), M.LEVELS.reactant); near(M.energyAt(1, true), M.LEVELS.product); });
test('2 the catalysed pathway has the lower barrier in both directions', () => {
  for (const d of ['forward', 'reverse']) assert.ok(M.barrier(true, d) < M.barrier(false, d));
  near(M.barrier(false) - M.barrier(true), M.barrier(false, 'reverse') - M.barrier(true, 'reverse'));
  let top = -1e9; for (let x = 0; x <= 1; x += 1e-3) top = Math.max(top, M.energyAt(x, true)); near(top, M.barrier(true), 0.01);
});
test('2b the catalysed pathway has a real intermediate between two barriers', () => { const e = [0.34, 0.5, 0.66].map((x) => M.energyAt(x, true)); assert.ok(e[1] < e[0] && e[1] < e[2]); });
test('3 same start, same equilibrium (40 / 60)', () => { near(M.composition(0, true).A, M.composition(0, false).A); for (const c of [true, false]) { near(M.composition(50, c).B, 0.6); near(M.equilibrium(c).A, 0.4); } });
test('3b closed form agrees with direct integration of the rate law', () => { for (const c of [false, true]) { const k = M.rates(c); let A = 1; const h = 1e-5; for (let i = 0; i < 30000; i++) { const f = (a) => -k.kf * a + k.kr * (1 - a); A += h * f(A + (h / 2) * f(A)); } near(A, M.composition(0.3, c).A, 1e-6); } });
test('4 the catalyst speeds up the approach, by the stated factor', () => { near(M.approachTime(0.99, false) / M.approachTime(0.99, true), M.MODEL.gain); for (const t of [0.02, 0.1, 0.3]) assert.ok(M.composition(t, true).B > M.composition(t, false).B); });
test('4b the catalysed run never exceeds the equilibrium yield', () => { for (let t = 0; t < 3; t += 0.01) assert.ok(M.composition(t, true).B <= 0.6 + 1e-12); });
test('5 kf and kr are scaled together', () => { const a = M.rates(false), b = M.rates(true); near(b.kf / a.kf, b.kr / a.kr); });
test('5b forward and reverse rates differ before equilibrium, then are equal and not zero', () => { for (const c of [false, true]) { const s = M.flux(0.01, c), e = M.flux(50, c); assert.ok(s.forward > 2 * s.reverse); near(e.forward, e.reverse); assert.ok(e.forward > 1); } });
test('6-9 dH, K, yield and dG0 do not depend on the catalyst', () => { for (const k of ['dH', 'K', 'yield', 'dG']) near(M.invariant(k, true), M.invariant(k, false)); near(M.keq(false), 1.5); near(M.deltaG0(false), -1.005, 0.001); });
test('9b dG0 = dH - T dS0 and K = exp(-dG0/RT)', () => { near(M.deltaG0(true), M.deltaH(true) - M.MODEL.T * M.deltaS0(true)); near(Math.exp(-M.deltaG0(true) / (M.MODEL.R * M.MODEL.T)), M.keq(true)); });
test('10 the catalyst binds, and comes back as the same object', () => {
  const s = Array.from({ length: 201 }, (_, i) => M.cycleAt(i / 200)); assert.deepEqual([...new Set(s.map((q) => q.stage))], ['approach', 'bind', 'transform', 'release', 'recover']);
  assert.ok(s.some((q) => q.bound)); assert.ok(!s[0].bound && !s[200].bound); assert.ok(s.every((q) => q.catalyst.id === 'C1' && q.catalyst.species === 'C'));
  assert.equal(s[0].substrate.species, 'A'); assert.equal(s[200].substrate.species, 'B');
});
test('11 nothing is created or lost', () => {
  for (let i = 0; i <= 100; i++) { const q = M.inventory(M.cycleAt(i / 100)); assert.equal(q.substrate, 1); assert.equal(q.catalyst, 1); assert.equal(q.free + q.complex, 1); }
  let x = M.cycleAt(0).substrate.x; for (let i = 1; i <= 1000; i++) { const y = M.cycleAt(i / 1000).substrate.x; assert.ok(Math.abs(y - x) < 0.03, `jump at ${i / 1000}`); x = y; }
});
test('11b particles follow the curve within one, and keep exchanging at equilibrium', () => {
  for (const cat of [false, true]) for (const N of [10, 20, 30]) { const ev = M.particleEvents(N, cat, 1.6, 7);
    for (let t = 0; t < 1.6; t += 0.02) { const p = M.particlesAt(ev, N, t); assert.equal(p.length, N); const b = p.filter((q) => q.species === 'B').length; assert.ok(Math.abs(b - N * M.composition(t, cat).B) <= 1.01, `${cat} ${N} ${t}: ${b}`); }
    const late = ev.filter((e) => e[0] > 1.0); assert.ok(late.some((e) => e[2] > 0) && late.some((e) => e[2] < 0)); }
});
test('12 the same time gives the same picture in any order (seek and chunk safe)', () => {
  const ts = Array.from({ length: 60 }, (_, i) => i / 40), run = (t) => JSON.stringify([M.particlesAt(M.particleEvents(20, true, 1.6, 7), 20, t), M.cycleAt(t / 1.5), M.composition(t, true)]);
  const fwd = ts.map(run), back = [...ts].reverse().map(run).reverse(); assert.deepEqual(fwd, back);
});
