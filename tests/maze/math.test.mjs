// RL quantities on screen: node --test tests/maze
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Maze, discountRow, epsGreedy, ret, num } from '../../src/web/src/mazemath.js';
const DIR = new URL('../../songs/00-reinforcementlearning-beyond-the-maze/', import.meta.url);
const M = new Maze(JSON.parse(fs.readFileSync(new URL('maze.json', DIR))));
const SB = JSON.parse(fs.readFileSync(new URL('storyboard.json', DIR)));
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('returns: route A = 3, route B = 7.1, dead end = 0', () => {
  const A = M.rollout('S0', ['A']), Bb = M.rollout('S0', ['B', 'go', 'go']), C = M.rollout('S0', ['C']);
  assert.deepEqual(A.rewards, [3]); near(A.G, 3);
  assert.deepEqual(Bb.rewards, [-1, 0, 10]); near(Bb.G, 7.1); near(-1 + 0.9 * 0 + 0.81 * 10, 7.1);
  near(C.G, 0); assert.equal(Bb.end, 'TB');
});
test('discounts 10, 9, 8.1, 7.29, and the ghost crystal labels show them', () => {
  const D = discountRow(10, M.g); [10, 9, 8.1, 7.29].forEach((v, i) => near(D[i], v));
  assert.deepEqual(SB.swev.filter((e) => e.type === 'ghost' && e.label !== '?').map((e) => +e.label), [10, 9, 8.1, 7.29]);
});
test('V* equals the value of the explicitly stated greedy policy', () => {
  near(M.V.S0, 7.1); near(M.V.S1, 9); near(M.V.S2, 10);
  assert.deepEqual(M.pi, { S0: 'B', S1: 'go', S2: 'go' });
  const V = M.valueOf(M.pi); for (const s of ['S0', 'S1', 'S2']) near(V[s], M.V[s]);
  near(M.valueOf({ S0: 'A', S1: 'go', S2: 'go' }).S0, 3); // another policy has another value
});
test('Q belongs to state-action pairs', () => {
  near(M.Q.S0.A, 3); near(M.Q.S0.B, 7.1); near(M.Q.S0.C, 0); near(M.Q.S1.go, 9); near(M.Q.S1.side, 0); near(M.Q.S2.go, 10); near(M.Q.S2.side, 0);
  assert.equal(M.Q.S1.A, undefined);
});
test('Bellman: -1 + 0.9 x 9 = 7.1, and optimality holds everywhere', () => {
  const b = M.bellman('S0', 'B'); near(b.r, -1); near(b.max, 9); near(b.q, 7.1);
  for (const s in M.Q) for (const a in M.Q[s]) near(M.bellman(s, a).q, M.Q[s][a]);
});
test('epsilon-greedy: explore is uniform over every action, the greedy one included', () => {
  const q = M.Q.S0, eps = M.m.epsilon, n = 300, c = { A: 0, B: 0, C: 0 }, ex = { A: 0, B: 0, C: 0 };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const r = epsGreedy(q, eps, (i + 0.5) / n, (j + 0.5) / n); c[r.a]++; if (r.mode === 'explore') ex[r.a]++; else assert.equal(r.a, 'B'); }
  const N = n * n; for (const a of 'ABC') assert.ok(Math.abs(ex[a] / N - eps / 3) < 1e-3);
  assert.ok(Math.abs(c.B / N - (1 - eps + eps / 3)) < 1e-3);
});
test('the epsilon pointer lands in the explore part, matching the action taken', () => { const o = SB.overlays.find((k) => k.kind === 'eps'); assert.ok(o.land > 1 - M.m.epsilon && o.land < 1); });
test('on-screen value texts name existing quantities; numbers format exactly', () => {
  for (const e of SB.swev.filter((k) => k.type === 'text' && /^[VQ]\./.test(k.text))) { const q = e.text.split('.'); assert.ok(Number.isFinite(q[0] === 'V' ? M.V[q[1]] : M.Q[q[1]][q[2]]), e.text); }
  assert.equal(num(M.V.S0), '7.1'); assert.equal(num(-1), '−1'); assert.equal(num(ret([-1, 0, 10], 0.9)), '7.1');
});
