// Geometry, blocking and reward transitions: node --test tests/maze
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Maze, edgeKey } from '../../src/web/src/mazemath.js';
import { planTravel, footState, lowerGait, commit } from '../../src/web/src/gait.js';
import { ownerAt, contactWeight } from '../../src/web/src/ownership.js';
const DIR = new URL('../../songs/00-reinforcementlearning-beyond-the-maze/', import.meta.url);
const M = new Maze(JSON.parse(fs.readFileSync(new URL('maze.json', DIR)))), m = M.m;
const SB = JSON.parse(fs.readFileSync(new URL('storyboard.json', DIR)));
const T = m.terrace, onTerrace = ([x, z]) => { const [a, b] = M.cellAt(x, z); return a >= T.from[0] && a <= T.to[0] && b >= T.from[1] && b <= T.to[1]; };
const off = ([x]) => x > 50; // parked off set
const Pcur = (at, yaw) => ({ cur: { pos: at.slice(), yaw, L: [at[0] + Math.cos(yaw) * 0.09, at[1] - Math.sin(yaw) * 0.09], R: [at[0] - Math.cos(yaw) * 0.09, at[1] + Math.sin(yaw) * 0.09] }, events: [] });
// root of a member at time t, replayed from the storyboard with the renderer's own gait planner
const tracks = Object.fromEntries(Object.entries(SB.choreo).map(([who, segs]) => {
  let P = null; return [who, segs.map((s) => { if (s.at) P = Pcur(s.at, s.yaw ?? 0); if (s.move === 'travel') { const g = planTravel(s, P, 0.09, 0.418); commit(g, P); P.cur.yaw = g.endYaw; return { s, at: (t) => g.root(t), g }; } const p = P.cur.pos.slice(); return { s, at: () => p }; })];
}));
const root = (who, t) => { const q = tracks[who].find((k) => t >= k.s.t0 && t < k.s.t1) || tracks[who][tracks[who].length - 1]; return q.at(t); };

test('every illustrated action exists in its state and its route follows open corridors', () => {
  for (const [s, acts] of Object.entries(m.actions)) for (const [a, e] of Object.entries(acts)) {
    assert.deepEqual(e.via[0], m.states[s].cell, `${s}.${a} starts in its state`); assert.deepEqual(e.via.at(-1), m.states[e.to].cell);
    for (let i = 1; i < e.via.length; i++) assert.ok(M.graphOpen.has(edgeKey(e.via[i - 1], e.via[i])), `${s}.${a}: ${e.via[i - 1]} -> ${e.via[i]} is a wall`);
  }
});
test('the dead end has exactly one opening and no action', () => {
  const [x, y] = m.states.DC.cell, n = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => M.open.has(edgeKey([x, y], [x + a, y + b])));
  assert.equal(n.length, 1); assert.equal(m.actions.DC, undefined); assert.ok(m.states.DC.terminal);
});
test('filler labyrinth never connects to the state graph (no secret shortcut)', () => { for (const e of M.open) if (!M.graphOpen.has(e)) for (const c of e.split('|')) assert.ok(!M.used.has(c), e); });
test('nobody walks through walls, jambs, closed doors or each other', () => {
  const doorOpen = (id, t) => SB.swev.filter((e) => e.type === 'door' && e.id === id && e.t0 <= t).reduce((v, e) => (e.t1 && t < e.t1 && e.t1 - e.t0 > 0.01 ? Math.max(v, (e.open ?? 1) * (t - e.t0) / (e.t1 - e.t0)) : e.open ?? 1), 0);
  let min = 9; const prev = {};
  for (let n = 0; n < 1426; n++) { const t = n / 30, p = {};
    for (const who of ['haeon', 'yul']) { const q = (p[who] = root(who, t)); if (off(q) || onTerrace(q)) { prev[who] = null; continue; }
      assert.equal(M.hit(q[0], q[1], 0.2), null, `${who} at ${t.toFixed(2)}s is inside a wall (${q.map((v) => v.toFixed(2))})`);
      const o = prev[who]; if (o && Math.hypot(q[0] - o[0], q[1] - o[1]) < 0.3) for (const d of m.doors.filter((k) => k.kind !== 'arch')) { const a = M.xz(d.edge[0]), b = M.xz(d.edge[1]), ns = a[0] === b[0], c = ns ? (a[1] + b[1]) / 2 : (a[0] + b[0]) / 2, u = ns ? 1 : 0; if ((o[u] - c) * (q[u] - c) < 0 && Math.abs(q[1 - u] - a[1 - u]) < 1.6) assert.ok(doorOpen(d.id, t) > 0.5, `${who} passes ${d.id} at ${t.toFixed(2)}s while it is closed`); }
      prev[who] = q; }
    if (!off(p.haeon) && !off(p.yul)) min = Math.min(min, Math.hypot(p.haeon[0] - p.yul[0], p.haeon[1] - p.yul[1])); }
  assert.ok(min > 0.5, `closest distance ${min}`);
});
test('walking pace is human and planted feet do not slide', () => {
  for (const who in tracks) for (const { s, g } of tracks[who]) { if (!g) continue; assert.ok(g.speed < 1.75, `${who} ${s.t0}s: ${g.speed.toFixed(2)} m/s`); assert.ok(g.stride < 0.8, `${who} ${s.t0}s stride ${g.stride.toFixed(2)}`);
    for (const f of ['L', 'R']) { let p = null; for (let t = s.t0; t < s.t1 - 0.01; t += 1 / 60) { const q = footState(g, f, t); if (p && p.swing < 0 && q.swing < 0 && t > s.t0 + 0.02) assert.ok(Math.hypot(q.p[0] - p.p[0], q.p[1] - p.p[1]) < 1e-6, `${who} ${f} slides at ${t}`); p = q; } } }
});
test('gait is a pure function of time (seek equals playback)', () => { for (const who in tracks) for (const { s, g } of tracks[who]) if (g) { const t = (s.t0 + s.t1) / 2, a = JSON.stringify(lowerGait(g, t, 0.85)); lowerGait(g, s.t1 - 0.01, 0.85); lowerGait(g, s.t0, 0.85); assert.equal(JSON.stringify(lowerGait(g, t, 0.85)), a); } });

const hand = (c) => SB.props.find((p) => p.id === c.prop);
test('handoffs: one owner at any time, transfer at tr, giver and taker both on the object', () => {
  const H = SB.contacts.filter((c) => c.kind === 'handoff'); assert.equal(H.length, 4);
  for (const c of H) { const p = hand(c); assert.ok(p.t0 <= c.tm && p.t1 > c.tr); assert.equal(ownerAt(p, SB.contacts, c.tr - 1e-4).owner, c.giver); assert.equal(ownerAt(p, SB.contacts, c.tr).owner, c.taker);
    for (const t of [c.tm, (c.tm + c.tr) / 2, c.tr]) for (const r of ['giver', 'taker']) assert.ok(contactWeight(c, r, t) > 0.999, `${c.prop} ${r} ${t}`); }
  assert.throws(() => ownerAt({ id: 'x', owner: 'a:R' }, [{ kind: 'handoff', prop: 'x', giver: 'b:R', taker: 'c:R', tr: 1 }], 2));
});
test('YUL rewards HAEON three times; in the separate episode HAEON rewards YUL', () => {
  assert.deepEqual(SB.contacts.filter((c) => c.kind === 'handoff').map((c) => [c.giver.split(':')[0], hand(c).value]), [['yul', 3], ['yul', 3], ['haeon', 10], ['yul', 10]]);
  const [a, b] = ['r10y', 'goal'].map((id) => SB.props.find((p) => p.id === id)); assert.ok(a.t1 <= b.t0); // never two role assignments in one episode
});
test('rewards are paid at the transition they belong to', () => {
  const at = (c) => M.cellAt(c.at[0], c.at[2]).join();
  for (const c of SB.contacts.filter((k) => k.kind === 'handoff')) assert.ok(hand(c).value === 3 ? at(c) === m.states.TA.cell.join() : ['6,1', '6,0'].includes(at(c)), `${c.prop} at ${at(c)}`);
  const pay = SB.contacts.find((c) => c.kind === 'place'), gate = SB.swev.find((e) => e.type === 'door' && e.id === 'gate'), led = SB.overlays.filter((o) => o.kind === 'ledger');
  assert.ok(gate.t0 >= pay.tr && led[0].t0 >= pay.tm); assert.deepEqual(led[0].rewards, [-1]); assert.deepEqual(led[1].rewards, [-1, 0]); assert.equal(m.actions.S0.B.r, -1);
});
test('cast, timing and shot list', () => {
  assert.deepEqual(Object.keys(SB.choreo).sort(), ['haeon', 'yul']);
  for (const L of [SB.shots, SB.shotsPortrait]) { assert.equal(L[0].t0, 0); for (let i = 1; i < L.length; i++) assert.equal(L[i].t0, L[i - 1].t1); assert.ok(L.at(-1).t1 >= 47.52); }
  assert.ok(SB.shotsPortrait.some((s, i) => JSON.stringify(s.cam) !== JSON.stringify(SB.shots[i].cam)));
});
test('cuts and teleports fall between frames, and nobody on camera is parked off set', () => {
  const cuts = SB.shots.slice(1).map((s) => s.t0), frac = (t) => { const f = t * 30; return f - Math.floor(f); };
  for (const t of [...cuts, ...Object.values(SB.choreo).flat().filter((s) => s.at && s.t0 > 0).map((s) => s.t0)]) assert.ok(frac(t) > 0.5 && frac(t) < 0.9, `${t} is too close to a frame`);
  for (const L of [SB.shots, SB.shotsPortrait]) for (const s of L) for (const who of ['haeon', 'yul']) if ((s.see || []).includes(who)) for (const t of [s.t0 + 0.012, s.t1 - 0.025]) assert.ok(!off(root(who, t)), `${who} is missing at ${t}`);
});
